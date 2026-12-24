'use strict';

const {
  validateRegistrationInput,
  validateLoginInput,
  validateForgotPasswordInput,
  validateResetPasswordInput,
  validateDeleteAccountInput,
} = require('./validation');
const {
  hashPassword,
  isLegacyPasswordHash,
  verifyPassword,
  generateOpaqueToken,
  hashOpaqueToken,
} = require('./security');
const { signJwt } = require('./jwt');

// Precomputed fallback hash used when an email does not exist so timing matches real logins.
const DUMMY_PASSWORD_HASH_PROMISE = hashPassword('Jobora!TimingDefense0');

function createAuthService(db, jwtConfig = {}, securityOptions = {}) {
  const maxFailedLogins = Number(securityOptions.maxFailedLogins ?? 5);
  const lockoutDurationMs = Number(securityOptions.lockoutDurationMs ?? 15 * 60 * 1000);
  const resetTokenTtlSec = Number(securityOptions.resetTokenTtlSec ?? 15 * 60);
  const exposeResetToken = Boolean(securityOptions.exposeResetToken);

  const findDuplicatesStmt = db.prepare(`
    SELECT email, phone
    FROM users
    WHERE email = ? OR phone = ?
    LIMIT 2
  `);

  const insertUserStmt = db.prepare(`
    INSERT INTO users (full_name, email, phone, password_hash)
    VALUES (?, ?, ?, ?)
  `);

  const findPublicUserByIdStmt = db.prepare(`
    SELECT id, full_name, email, phone, role, is_suspended, token_version, created_at
    FROM users
    WHERE id = ?
  `);

  const findUserForLoginStmt = db.prepare(`
    SELECT id, full_name, email, phone, role, is_suspended, token_version,
           failed_login_attempts, locked_until, password_hash, created_at
    FROM users
    WHERE email = ?
    LIMIT 1
  `);

  const findUserByEmailStmt = db.prepare(`
    SELECT id, full_name, email, is_suspended
    FROM users
    WHERE email = ?
    LIMIT 1
  `);

  const recordFailedLoginStmt = db.prepare(`
    UPDATE users
    SET failed_login_attempts = ?,
        locked_until = ?,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE id = ?
  `);

  const clearFailedLoginStmt = db.prepare(`
    UPDATE users
    SET failed_login_attempts = 0,
        locked_until = NULL,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE id = ?
  `);

  const upgradePasswordHashStmt = db.prepare(`
    UPDATE users
    SET password_hash = ?,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE id = ?
  `);

  const bumpTokenVersionStmt = db.prepare(`
    UPDATE users
    SET token_version = token_version + 1,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE id = ?
  `);

  const insertRevokedTokenStmt = db.prepare(`
    INSERT OR IGNORE INTO revoked_tokens (jti, user_id, expires_at)
    VALUES (?, ?, ?)
  `);

  const findRevokedTokenStmt = db.prepare(`
    SELECT jti FROM revoked_tokens WHERE jti = ? LIMIT 1
  `);

  const cleanupRevokedTokensStmt = db.prepare(`
    DELETE FROM revoked_tokens WHERE expires_at <= strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  `);

  const invalidateUserResetTokensStmt = db.prepare(`
    UPDATE password_reset_tokens
    SET used_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE user_id = ? AND used_at IS NULL
  `);

  const insertResetTokenStmt = db.prepare(`
    INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
    VALUES (?, ?, ?)
  `);

  const findResetTokenStmt = db.prepare(`
    SELECT id, user_id, token_hash, expires_at, used_at
    FROM password_reset_tokens
    WHERE token_hash = ?
    LIMIT 1
  `);

  const markResetTokenUsedStmt = db.prepare(`
    UPDATE password_reset_tokens
    SET used_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE id = ?
  `);

  const deleteUserStmt = db.prepare(`
    DELETE FROM users WHERE id = ?
  `);

  function mapPublicUser(row) {
    return {
      id: row.id,
      name: row.full_name,
      email: row.email,
      phone: row.phone,
      role: row.role || 'user',
      isSuspended: Boolean(row.is_suspended),
      tokenVersion: Number(row.token_version || 0),
      createdAt: row.created_at,
    };
  }

  function buildDuplicateErrors(rows, email, phone) {
    const errors = {};
    for (const row of rows) {
      if (row.email.toLowerCase() === email) {
        errors.email = 'An account with this email address already exists.';
      }
      if (row.phone === phone) {
        errors.phone = 'An account with this phone number already exists.';
      }
    }
    return errors;
  }

  async function registerUser(payload) {
    const validation = validateRegistrationInput(payload);
    if (!validation.valid) {
      return {
        ok: false,
        status: 400,
        error: 'Validation failed.',
        fields: validation.errors,
      };
    }

    const { name, email, phone, password } = validation.data;

    const existing = findDuplicatesStmt.all(email, phone);
    if (existing.length > 0) {
      return {
        ok: false,
        status: 409,
        error: 'An account with those details already exists.',
        fields: buildDuplicateErrors(existing, email, phone),
      };
    }

    const passwordHash = await hashPassword(password);

    try {
      const result = insertUserStmt.run(name, email, phone, passwordHash);
      const user = findPublicUserByIdStmt.get(result.lastInsertRowid);
      return {
        ok: true,
        status: 201,
        user: mapPublicUser(user),
      };
    } catch (err) {
      const msg = String(err && err.message ? err.message : '');
      if (msg.includes('UNIQUE constraint failed')) {
        const refreshed = findDuplicatesStmt.all(email, phone);
        const fields = buildDuplicateErrors(refreshed, email, phone);
        if (Object.keys(fields).length === 0) {
          if (msg.includes('users.email')) {
            fields.email = 'An account with this email address already exists.';
          } else if (msg.includes('users.phone')) {
            fields.phone = 'An account with this phone number already exists.';
          } else {
            fields.form = 'An account with those details already exists.';
          }
        }
        return {
          ok: false,
          status: 409,
          error: 'An account with those details already exists.',
          fields,
        };
      }
      throw err;
    }
  }

  async function loginUser(payload) {
    const validation = validateLoginInput(payload);
    if (!validation.valid) {
      return {
        ok: false,
        status: 400,
        error: 'Validation failed.',
        fields: validation.errors,
      };
    }

    const { email, password } = validation.data;
    const row = findUserForLoginStmt.get(email);

    if (!row) {
      const dummyHash = await DUMMY_PASSWORD_HASH_PROMISE;
      await verifyPassword(password, dummyHash);
      return {
        ok: false,
        status: 401,
        error: 'Invalid email or password.',
      };
    }

    if (row.locked_until) {
      const lockedMs = Date.parse(row.locked_until);
      if (Number.isFinite(lockedMs) && lockedMs > Date.now()) {
        const retryAfterSec = Math.max(1, Math.ceil((lockedMs - Date.now()) / 1000));
        return {
          ok: false,
          status: 423,
          code: 'ACCOUNT_LOCKED',
          retryAfterSec,
          userId: row.id,
          error: `Account temporarily locked due to too many failed attempts. Try again in ${Math.ceil(retryAfterSec / 60)} minute(s).`,
        };
      }
    }

    const passwordMatches = await verifyPassword(password, row.password_hash);
    if (!passwordMatches) {
      const nextAttempts = Number(row.failed_login_attempts || 0) + 1;
      let lockedUntil = null;
      if (nextAttempts >= maxFailedLogins) {
        lockedUntil = new Date(Date.now() + lockoutDurationMs).toISOString();
      }
      recordFailedLoginStmt.run(nextAttempts, lockedUntil, row.id);

      if (lockedUntil) {
        const retryAfterSec = Math.max(1, Math.ceil(lockoutDurationMs / 1000));
        return {
          ok: false,
          status: 423,
          code: 'ACCOUNT_LOCKED',
          retryAfterSec,
          userId: row.id,
          error: 'Account temporarily locked due to too many failed login attempts. Please try again later.',
        };
      }

      return {
        ok: false,
        status: 401,
        userId: row.id,
        error: 'Invalid email or password.',
      };
    }

    if (row.is_suspended) {
      return {
        ok: false,
        status: 403,
        userId: row.id,
        error: 'Your account has been suspended. Contact an administrator.',
      };
    }

    if (Number(row.failed_login_attempts || 0) > 0 || row.locked_until) {
      clearFailedLoginStmt.run(row.id);
    }

    // Transparently upgrade legacy scrypt$ hashes to Argon2id on successful login.
    if (isLegacyPasswordHash(row.password_hash)) {
      const upgradedHash = await hashPassword(password);
      upgradePasswordHashStmt.run(upgradedHash, row.id);
    }

    const freshUser = findPublicUserByIdStmt.get(row.id);
    const signed = signJwt(
      {
        sub: String(freshUser.id),
        email: freshUser.email,
        role: freshUser.role || 'user',
        ver: Number(freshUser.token_version || 0),
      },
      jwtConfig.secret,
      {
        expiresInSec: jwtConfig.expiresInSec,
        issuer: jwtConfig.issuer,
        audience: jwtConfig.audience,
      }
    );

    return {
      ok: true,
      status: 200,
      token: signed.token,
      tokenType: 'Bearer',
      expiresIn: signed.expiresIn,
      expiresAt: signed.expiresAt,
      user: mapPublicUser(freshUser),
    };
  }

  function logoutSession(userId, jti, expSec) {
    cleanupRevokedTokensStmt.run();
    if (!jti) return { ok: true, status: 200 };
    const expiresAt = expSec
      ? new Date(Number(expSec) * 1000).toISOString()
      : new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    insertRevokedTokenStmt.run(String(jti), Number(userId), expiresAt);
    return { ok: true, status: 200 };
  }

  function logoutAllSessions(userId) {
    bumpTokenVersionStmt.run(Number(userId));
    return { ok: true, status: 200 };
  }

  function isTokenRevoked(jti) {
    if (!jti) return false;
    return Boolean(findRevokedTokenStmt.get(String(jti)));
  }

  function requestPasswordReset(payload) {
    const validation = validateForgotPasswordInput(payload);
    if (!validation.valid) {
      return { ok: false, status: 400, error: 'Validation failed.', fields: validation.errors };
    }

    const genericResponse = {
      ok: true,
      status: 200,
      message: 'If an account exists for that email, recovery instructions have been prepared.',
    };

    const user = findUserByEmailStmt.get(validation.data.email);
    if (!user || user.is_suspended) {
      return genericResponse;
    }

    invalidateUserResetTokensStmt.run(user.id);
    const rawToken = generateOpaqueToken(32);
    const tokenHash = hashOpaqueToken(rawToken);
    const expiresAt = new Date(Date.now() + resetTokenTtlSec * 1000).toISOString();
    insertResetTokenStmt.run(user.id, tokenHash, expiresAt);

    if (exposeResetToken) {
      return {
        ...genericResponse,
        userId: user.id,
        recoveryToken: rawToken,
        expiresAt,
      };
    }

    return { ...genericResponse, userId: user.id };
  }

  async function resetPassword(payload) {
    const validation = validateResetPasswordInput(payload);
    if (!validation.valid) {
      return { ok: false, status: 400, error: 'Validation failed.', fields: validation.errors };
    }

    const tokenHash = hashOpaqueToken(validation.data.token);
    const tokenRow = findResetTokenStmt.get(tokenHash);
    if (!tokenRow || tokenRow.used_at) {
      return {
        ok: false,
        status: 400,
        error: 'Invalid or already used password recovery token.',
      };
    }

    const expiresMs = Date.parse(tokenRow.expires_at);
    if (!Number.isFinite(expiresMs) || expiresMs <= Date.now()) {
      return {
        ok: false,
        status: 400,
        error: 'Password recovery token has expired. Request a new one.',
      };
    }

    const newHash = await hashPassword(validation.data.newPassword);
    upgradePasswordHashStmt.run(newHash, tokenRow.user_id);
    clearFailedLoginStmt.run(tokenRow.user_id);
    bumpTokenVersionStmt.run(tokenRow.user_id);
    markResetTokenUsedStmt.run(tokenRow.id);
    invalidateUserResetTokensStmt.run(tokenRow.user_id);

    return {
      ok: true,
      status: 200,
      userId: tokenRow.user_id,
      message: 'Password reset successful. Please sign in with your new password.',
    };
  }

  async function deleteAccount(userId, payload) {
    const validation = validateDeleteAccountInput(payload);
    if (!validation.valid) {
      return { ok: false, status: 400, error: 'Validation failed.', fields: validation.errors };
    }

    const userRow = findPublicUserByIdStmt.get(Number(userId));
    if (!userRow) {
      return { ok: false, status: 404, error: 'Account not found.' };
    }

    const authRow = findUserForLoginStmt.get(userRow.email);
    const matches = authRow ? await verifyPassword(validation.data.password, authRow.password_hash) : false;
    if (!matches) {
      return {
        ok: false,
        status: 401,
        error: 'Incorrect password. Account deletion cancelled.',
      };
    }

    deleteUserStmt.run(Number(userId));
    return { ok: true, status: 200, message: 'Your account and associated data have been permanently deleted.' };
  }

  function getUserById(id) {
    const numericId = Number(id);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      return null;
    }
    const row = findPublicUserByIdStmt.get(numericId);
    return row ? mapPublicUser(row) : null;
  }

  return {
    registerUser,
    loginUser,
    logoutSession,
    logoutAllSessions,
    isTokenRevoked,
    requestPasswordReset,
    resetPassword,
    deleteAccount,
    getUserById,
  };
}

module.exports = { createAuthService };
