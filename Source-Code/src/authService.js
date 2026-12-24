'use strict';

const { validateRegistrationInput } = require('./validation');
const { hashPassword } = require('./security');

function createAuthService(db) {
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
    SELECT id, full_name, email, phone, created_at
    FROM users
    WHERE id = ?
  `);

  function mapPublicUser(row) {
    return {
      id: row.id,
      name: row.full_name,
      email: row.email,
      phone: row.phone,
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

  return { registerUser };
}

module.exports = { createAuthService };
