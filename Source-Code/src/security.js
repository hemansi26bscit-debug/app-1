'use strict';

const crypto = require('node:crypto');

// OWASP Argon2id baseline parameters (native Node.js crypto.argon2)
const ARGON2_MEMORY = 19456; // 19 MiB
const ARGON2_PASSES = 2;
const ARGON2_PARALLELISM = 1;
const ARGON2_TAG_LENGTH = 32;
const SALT_BYTES = 16;

// Legacy scrypt defaults (used only for verifying/upgrading older hashes)
const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;

function hashPasswordLegacyScrypt(password) {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(SALT_BYTES).toString('hex');
    crypto.scrypt(
      password,
      salt,
      SCRYPT_KEYLEN,
      { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P },
      (err, derivedKey) => {
        if (err) return reject(err);
        resolve(
          `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt}$${derivedKey.toString('hex')}`
        );
      }
    );
  });
}

function hashPassword(password) {
  if (typeof crypto.argon2 !== 'function') {
    return hashPasswordLegacyScrypt(password);
  }
  return new Promise((resolve, reject) => {
    const nonce = crypto.randomBytes(SALT_BYTES);
    crypto.argon2(
      'argon2id',
      {
        message: password,
        nonce,
        parallelism: ARGON2_PARALLELISM,
        tagLength: ARGON2_TAG_LENGTH,
        memory: ARGON2_MEMORY,
        passes: ARGON2_PASSES,
      },
      (err, derivedKey) => {
        if (err) return reject(err);
        resolve(
          `argon2id$m=${ARGON2_MEMORY},t=${ARGON2_PASSES},p=${ARGON2_PARALLELISM}$${nonce.toString('hex')}$${derivedKey.toString('hex')}`
        );
      }
    );
  });
}

function isLegacyPasswordHash(storedHash) {
  return typeof storedHash === 'string' && storedHash.startsWith('scrypt$');
}

function verifyArgon2id(password, parts) {
  return new Promise((resolve) => {
    if (parts.length !== 4 || typeof crypto.argon2 !== 'function') {
      return resolve(false);
    }
    const paramPairs = Object.fromEntries(
      parts[1].split(',').map((pair) => {
        const [k, v] = pair.split('=');
        return [k, Number(v)];
      })
    );
    const memory = paramPairs.m;
    const passes = paramPairs.t;
    const parallelism = paramPairs.p;
    const nonceHex = parts[2];
    const expectedHex = parts[3];

    if (!memory || !passes || !parallelism || !nonceHex || !expectedHex) {
      return resolve(false);
    }

    const nonce = Buffer.from(nonceHex, 'hex');
    const expected = Buffer.from(expectedHex, 'hex');
    crypto.argon2(
      'argon2id',
      {
        message: password,
        nonce,
        parallelism,
        tagLength: expected.length,
        memory,
        passes,
      },
      (err, derivedKey) => {
        if (err || derivedKey.length !== expected.length) {
          return resolve(false);
        }
        resolve(crypto.timingSafeEqual(derivedKey, expected));
      }
    );
  });
}

function verifyScrypt(password, parts) {
  return new Promise((resolve) => {
    if (parts.length !== 6) return resolve(false);
    const n = Number(parts[1]);
    const r = Number(parts[2]);
    const p = Number(parts[3]);
    const salt = parts[4];
    const expectedHex = parts[5];
    if (!n || !r || !p || !salt || !expectedHex) {
      return resolve(false);
    }

    const expected = Buffer.from(expectedHex, 'hex');
    crypto.scrypt(password, salt, expected.length, { N: n, r, p }, (err, derivedKey) => {
      if (err || derivedKey.length !== expected.length) {
        return resolve(false);
      }
      resolve(crypto.timingSafeEqual(derivedKey, expected));
    });
  });
}

function verifyPassword(password, storedHash) {
  if (typeof password !== 'string' || typeof storedHash !== 'string') {
    return Promise.resolve(false);
  }
  const parts = storedHash.split('$');
  if (parts[0] === 'argon2id') {
    return verifyArgon2id(password, parts);
  }
  if (parts[0] === 'scrypt') {
    return verifyScrypt(password, parts);
  }
  return Promise.resolve(false);
}

function generateOpaqueToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('base64url');
}

function hashOpaqueToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

function applySecurityHeaders(res, requestId = '') {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
  );
  if (requestId) {
    res.setHeader('X-Request-Id', requestId);
  }
}

function evaluateCors(req, res, allowedOrigins = []) {
  const origin = req.headers.origin;
  if (!origin) return { allowed: true, isPreflight: false };

  const host = req.headers.host || '';
  const sameOriginHttp = host ? `http://${host}` : '';
  const sameOriginHttps = host ? `https://${host}` : '';
  const allowSet = new Set(allowedOrigins.map((o) => o.trim()).filter(Boolean));
  const isAllowed =
    origin === sameOriginHttp || origin === sameOriginHttps || allowSet.has(origin);

  res.setHeader('Vary', 'Origin');

  if (!isAllowed) {
    return { allowed: false, isPreflight: req.method === 'OPTIONS' };
  }

  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Max-Age', '600');
  return { allowed: true, isPreflight: req.method === 'OPTIONS' };
}

function createRateLimiter({ max, windowMs }) {
  const buckets = new Map();

  return function checkRateLimit(key) {
    const now = Date.now();
    const record = buckets.get(key);

    if (!record || now >= record.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      return { allowed: true, retryAfterSec: 0 };
    }

    if (record.count >= max) {
      const retryAfterSec = Math.max(1, Math.ceil((record.resetAt - now) / 1000));
      return { allowed: false, retryAfterSec };
    }

    record.count += 1;
    return { allowed: true, retryAfterSec: 0 };
  };
}

function readJsonBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const contentType = String(req.headers['content-type'] || '').toLowerCase();
    if (!contentType.startsWith('application/json')) {
      const err = new Error('Content-Type must be application/json.');
      err.statusCode = 415;
      return reject(err);
    }

    let size = 0;
    const chunks = [];
    let aborted = false;

    req.on('data', (chunk) => {
      if (aborted) return;
      size += chunk.length;
      if (size > maxBytes) {
        aborted = true;
        chunks.length = 0;
        req.resume();
        const err = new Error('Request payload exceeds maximum allowed size.');
        err.statusCode = 413;
        reject(err);
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (aborted) return;
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw.trim()) {
        const err = new Error('Request body cannot be empty.');
        err.statusCode = 400;
        return reject(err);
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        const err = new Error('Invalid JSON payload.');
        err.statusCode = 400;
        reject(err);
      }
    });

    req.on('error', () => {
      if (aborted) return;
      const err = new Error('Failed to read request body.');
      err.statusCode = 400;
      reject(err);
    });
  });
}

module.exports = {
  hashPassword,
  hashPasswordLegacyScrypt,
  isLegacyPasswordHash,
  verifyPassword,
  generateOpaqueToken,
  hashOpaqueToken,
  applySecurityHeaders,
  evaluateCors,
  createRateLimiter,
  readJsonBody,
};
