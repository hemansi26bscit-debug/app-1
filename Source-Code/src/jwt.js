'use strict';

const crypto = require('node:crypto');

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function base64UrlDecode(str) {
  if (typeof str !== 'string' || !/^[A-Za-z0-9\-_]+$/.test(str)) {
    return null;
  }
  const padded = str.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

function signHmacSha256(signingInput, secret) {
  return base64UrlEncode(
    crypto.createHmac('sha256', secret).update(signingInput).digest()
  );
}

function signJwt(payload, secret, options = {}) {
  if (typeof secret !== 'string' || secret.length < 32) {
    throw new Error('JWT secret must be a string of at least 32 characters.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const expiresInSec = Number(options.expiresInSec ?? 3600);
  if (!Number.isFinite(expiresInSec) || expiresInSec <= 0) {
    throw new Error('JWT expiresInSec must be a positive number.');
  }

  const header = { alg: 'HS256', typ: 'JWT' };
  const claims = {
    ...payload,
    iat: nowSec,
    exp: nowSec + Math.floor(expiresInSec),
    jti: crypto.randomUUID(),
  };

  if (options.issuer) claims.iss = options.issuer;
  if (options.audience) claims.aud = options.audience;

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(claims));
  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const signature = signHmacSha256(signingInput, secret);

  return {
    token: `${signingInput}.${signature}`,
    expiresIn: Math.floor(expiresInSec),
    expiresAt: new Date(claims.exp * 1000).toISOString(),
    payload: claims,
  };
}

function verifyJwt(token, secret, options = {}) {
  if (typeof token !== 'string' || !token.trim()) {
    return { valid: false, code: 'MISSING_TOKEN', error: 'Authentication token is required.' };
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    return { valid: false, code: 'MALFORMED_TOKEN', error: 'Invalid authentication token format.' };
  }

  const [encodedHeader, encodedPayload, encodedSignature] = parts;
  const headerBuf = base64UrlDecode(encodedHeader);
  const payloadBuf = base64UrlDecode(encodedPayload);
  const providedSigBuf = base64UrlDecode(encodedSignature);

  if (
    !headerBuf ||
    !payloadBuf ||
    !providedSigBuf ||
    base64UrlEncode(providedSigBuf) !== encodedSignature
  ) {
    return { valid: false, code: 'MALFORMED_TOKEN', error: 'Invalid authentication token encoding.' };
  }

  let header;
  let payload;
  try {
    header = JSON.parse(headerBuf.toString('utf8'));
    payload = JSON.parse(payloadBuf.toString('utf8'));
  } catch {
    return { valid: false, code: 'MALFORMED_TOKEN', error: 'Invalid authentication token payload.' };
  }

  if (!header || header.alg !== 'HS256' || header.typ !== 'JWT') {
    return { valid: false, code: 'INVALID_ALGORITHM', error: 'Unsupported authentication token algorithm.' };
  }

  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const expectedSigBuf = crypto.createHmac('sha256', secret).update(signingInput).digest();
  if (
    providedSigBuf.length !== expectedSigBuf.length ||
    !crypto.timingSafeEqual(providedSigBuf, expectedSigBuf)
  ) {
    return { valid: false, code: 'INVALID_SIGNATURE', error: 'Invalid authentication token.' };
  }

  if (!payload || typeof payload !== 'object' || typeof payload.exp !== 'number') {
    return { valid: false, code: 'INVALID_CLAIMS', error: 'Invalid authentication token claims.' };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.exp <= nowSec) {
    return { valid: false, code: 'TOKEN_EXPIRED', error: 'Session expired. Please log in again.' };
  }

  if (options.issuer && payload.iss !== options.issuer) {
    return { valid: false, code: 'INVALID_ISSUER', error: 'Invalid authentication token issuer.' };
  }

  if (options.audience && payload.aud !== options.audience) {
    return { valid: false, code: 'INVALID_AUDIENCE', error: 'Invalid authentication token audience.' };
  }

  if (!payload.sub) {
    return { valid: false, code: 'INVALID_CLAIMS', error: 'Invalid authentication token subject.' };
  }

  return { valid: true, payload };
}

function extractBearerToken(authorizationHeader) {
  if (typeof authorizationHeader !== 'string' || !authorizationHeader.trim()) {
    return { ok: false, error: 'Authorization header is required.' };
  }
  const match = authorizationHeader.match(/^Bearer\s+(.+)$/i);
  if (!match || !match[1].trim()) {
    return { ok: false, error: 'Authorization header must use Bearer scheme.' };
  }
  return { ok: true, token: match[1].trim() };
}

module.exports = {
  signJwt,
  verifyJwt,
  extractBearerToken,
};
