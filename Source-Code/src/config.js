'use strict';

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

  return {
    port,
    host,
    dbPath,
    publicDir: path.join(ROOT_DIR, 'public'),
    maxBodyBytes,
    rateLimitMax,
    rateLimitWindowMs,
  };
}

module.exports = { loadConfig };
