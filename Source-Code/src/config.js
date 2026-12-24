'use strict';

const crypto = require('node:crypto');
const path = require('node:path');

const ROOT_DIR = path.resolve(__dirname, '..');

function loadConfig(overrides = {}) {
  const port = Number(overrides.port ?? process.env.PORT ?? 3000);
  const host = overrides.host ?? process.env.HOST ?? '127.0.0.1';
  const dbPath =
    overrides.dbPath ??
    process.env.DB_PATH ??
    path.join(ROOT_DIR, 'data', 'jobora.sqlite');
  const maxBodyBytes = Number(overrides.maxBodyBytes ?? 16 * 1024);
  const rateLimitMax = Number(overrides.rateLimitMax ?? process.env.RATE_LIMIT_MAX ?? 20);
  const rateLimitWindowMs = Number(
    overrides.rateLimitWindowMs ?? process.env.RATE_LIMIT_WINDOW_MS ?? 15 * 60 * 1000
  );
  const envJwtSecret = overrides.jwtSecret ?? process.env.JWT_SECRET;
  const jwtSecret =
    envJwtSecret && envJwtSecret.length >= 32
      ? envJwtSecret
      : crypto.randomBytes(32).toString('hex');
  const jwtSecretIsEphemeral = !(envJwtSecret && envJwtSecret.length >= 32);
  const jwtExpiresInSec = Number(
    overrides.jwtExpiresInSec ?? process.env.JWT_EXPIRES_IN_SEC ?? 3600
  );
  const jwtIssuer = overrides.jwtIssuer ?? process.env.JWT_ISSUER ?? 'jobora-api';
  const jwtAudience = overrides.jwtAudience ?? process.env.JWT_AUDIENCE ?? 'jobora-client';

  const adminSeed =
    overrides.adminSeed ??
    (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD
      ? {
          name: process.env.ADMIN_NAME || 'Jobora Admin',
          email: process.env.ADMIN_EMAIL,
          phone: process.env.ADMIN_PHONE || '+91 90000 00000',
          password: process.env.ADMIN_PASSWORD,
        }
      : null);

  return {
    port,
    host,
    dbPath,
    publicDir: path.join(ROOT_DIR, 'public'),
    maxBodyBytes,
    rateLimitMax,
    rateLimitWindowMs,
    jwtSecret,
    jwtSecretIsEphemeral,
    jwtExpiresInSec,
    jwtIssuer,
    jwtAudience,
    adminSeed,
  };
}

module.exports = { loadConfig };
