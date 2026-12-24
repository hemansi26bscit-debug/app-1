'use strict';

const { validateRegistrationInput, validateLoginInput } = require('./validation');
const { hashPassword, verifyPassword } = require('./security');
const { signJwt } = require('./jwt');

// Precomputed fallback hash used when an email does not exist so timing matches real logins.
const DUMMY_PASSWORD_HASH_PROMISE = hashPassword('Jobora!TimingDefense0');

function createAuthService(db, jwtConfig = {}) {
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
    SELECT id, full_name, email, phone, role, is_suspended, created_at
    FROM users
    WHERE id = ?
  `);

  const findUserForLoginStmt = db.prepare(`
    SELECT id, full_name, email, phone, role, is_suspended, password_hash, created_at
    FROM users
    WHERE email = ?
    LIMIT 1
  `);

  function mapPublicUser(row) {
    return {
      id: row.id,
      name: row.full_name,
      email: row.email,
      phone: row.phone,
      role: row.role || 'user',
      isSuspended: Boolean(row.is_suspended),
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

    const passwordMatches = await verifyPassword(password, row.password_hash);
    if (!passwordMatches) {
      return {
        ok: false,
        status: 401,
        error: 'Invalid email or password.',
      };
    }

    if (row.is_suspended) {
      return {
        ok: false,
        status: 403,
        error: 'Your account has been suspended. Contact an administrator.',
      };
    }

    const signed = signJwt(
      { sub: String(row.id), email: row.email, role: row.role || 'user' },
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
      user: mapPublicUser(row),
    };
  }

  function getUserById(id) {
    const numericId = Number(id);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      return null;
    }
    const row = findPublicUserByIdStmt.get(numericId);
    return row ? mapPublicUser(row) : null;
  }

  return { registerUser, loginUser, getUserById };
}

module.exports = { createAuthService };
