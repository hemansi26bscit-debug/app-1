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
  const apiRateLimitMax = Number(
    overrides.apiRateLimitMax ?? process.env.API_RATE_LIMIT_MAX ?? 120
  );
  const apiRateLimitWindowMs = Number(
    overrides.apiRateLimitWindowMs ?? process.env.API_RATE_LIMIT_WINDOW_MS ?? 60 * 1000
  );
  const allowedOriginsRaw = overrides.allowedOrigins ?? process.env.ALLOWED_ORIGINS ?? '';
  const allowedOrigins = Array.isArray(allowedOriginsRaw)
    ? allowedOriginsRaw.map((o) => String(o).trim()).filter(Boolean)
    : String(allowedOriginsRaw)
        .split(',')
        .map((o) => o.trim())
        .filter(Boolean);
  const maxFailedLogins = Number(overrides.maxFailedLogins ?? process.env.MAX_FAILED_LOGINS ?? 5);
  const lockoutDurationMs = Number(
    overrides.lockoutDurationMs ?? process.env.LOCKOUT_DURATION_MS ?? 15 * 60 * 1000
  );
  const resetTokenTtlSec = Number(
    overrides.resetTokenTtlSec ?? process.env.RESET_TOKEN_TTL_SEC ?? 15 * 60
  );
  const exposeResetToken = Boolean(
    overrides.exposeResetToken ?? process.env.DEV_EXPOSE_RESET_TOKEN === 'true'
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

  const nodeEnv = overrides.nodeEnv ?? process.env.NODE_ENV ?? 'development';

  return {
    nodeEnv,
    version: '1.0.0',
    port,
    host,
    dbPath,
    publicDir: path.join(ROOT_DIR, 'public'),
    maxBodyBytes,
    rateLimitMax,
    rateLimitWindowMs,
    apiRateLimitMax,
    apiRateLimitWindowMs,
    allowedOrigins,
    maxFailedLogins,
    lockoutDurationMs,
    resetTokenTtlSec,
    exposeResetToken,
    jwtSecret,
    jwtSecretIsEphemeral,
    jwtExpiresInSec,
    jwtIssuer,
    jwtAudience,
    adminSeed,
  };
}

function validateProductionConfig(config) {
  const issues = [];
  if (config.jwtSecretIsEphemeral) {
    issues.push('JWT_SECRET must be set to a strong secret of at least 32 characters in production.');
  }
  if (config.exposeResetToken) {
    issues.push('DEV_EXPOSE_RESET_TOKEN must be false in production.');
  }
  if (config.dbPath === ':memory:') {
    issues.push('DB_PATH must point to a persistent file outside public/ in production.');
  }
  if (config.allowedOrigins.includes('*')) {
    issues.push('ALLOWED_ORIGINS must not contain wildcard "*" in production.');
  }
  return issues;
}

module.exports = { loadConfig, validateProductionConfig };
