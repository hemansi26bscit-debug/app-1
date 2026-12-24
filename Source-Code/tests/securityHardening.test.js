'use strict';

const path = require('node:path');
const http = require('node:http');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const { createApp } = require('../src/server');
const { openDatabase } = require('../src/db');
const { hashPasswordLegacyScrypt, verifyPassword } = require('../src/security');

const TEST_SECRET = 'test-secret-key-for-jobora-hardening-32+chars!!';
const ADMIN_SEED = {
  name: 'Sec Admin',
  email: 'sec.admin@jobora.example',
  phone: '+91 90000 00077',
  password: 'AdminPassword!1',
};

function requestJson(url, method, body, token, extraHeaders = {}) {
  const headers = { ...extraHeaders };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return fetch(url, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

test('Jobora Security Hardening — Argon2id, reset, CORS, DB, activity logs & error handling', async (t) => {
  let app;
  let baseUrl;
  let adminToken;
  let userToken;

  before(async () => {
    app = createApp({
      dbPath: ':memory:',
      port: 0,
      rateLimitMax: 50,
      apiRateLimitMax: 100,
      allowedOrigins: ['https://trusted.jobora.example'],
      exposeResetToken: true,
      jwtSecret: TEST_SECRET,
      jwtExpiresInSec: 3600,
      adminSeed: ADMIN_SEED,
    });
    await app.adminSeedReady;
    await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${app.server.address().port}`;

    adminToken = (
      await (
        await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
          email: ADMIN_SEED.email,
          password: ADMIN_SEED.password,
        })
      ).json()
    ).token;
  });

  after(async () => {
    await app.close();
  });

  await t.test('transparently upgrades legacy scrypt password hash to Argon2id on login', async () => {
    const legacyHash = await hashPasswordLegacyScrypt('LegacyPass!1');
    assert.ok(legacyHash.startsWith('scrypt$'));
    app.db
      .prepare('INSERT INTO users (full_name, email, phone, password_hash) VALUES (?, ?, ?, ?)')
      .run('Legacy User', 'legacy@jobora.example', '+91 98800 10001', legacyHash);

    const loginRes = await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
      email: 'legacy@jobora.example',
      password: 'LegacyPass!1',
    });
    assert.equal(loginRes.status, 200);
    userToken = (await loginRes.json()).token;

    const updatedRow = app.db
      .prepare('SELECT password_hash FROM users WHERE email = ?')
      .get('legacy@jobora.example');
    assert.ok(updatedRow.password_hash.startsWith('argon2id$'));
    assert.equal(await verifyPassword('LegacyPass!1', updatedRow.password_hash), true);
  });

  await t.test('password reset uses SHA-256 hashed single-use tokens and revokes old sessions', async () => {
    // Unknown email gets identical generic 200 without token (prevents enumeration)
    const unknownRes = await requestJson(`${baseUrl}/api/auth/forgot-password`, 'POST', {
      email: 'nobody@jobora.example',
    });
    assert.equal(unknownRes.status, 200);
    const unknownBody = await unknownRes.json();
    assert.equal(unknownBody.recoveryToken, undefined);

    // Real user gets recovery token (only because exposeResetToken is enabled in test config)
    const forgotRes = await requestJson(`${baseUrl}/api/auth/forgot-password`, 'POST', {
      email: 'legacy@jobora.example',
    });
    assert.equal(forgotRes.status, 200);
    const { recoveryToken } = await forgotRes.json();
    assert.ok(recoveryToken);

    // Stored token in DB MUST be hashed, never plaintext
    const storedToken = app.db.prepare('SELECT token_hash FROM password_reset_tokens LIMIT 1').get();
    assert.notEqual(storedToken.token_hash, recoveryToken);

    // Weak password rejected
    const weakRes = await requestJson(`${baseUrl}/api/auth/reset-password`, 'POST', {
      token: recoveryToken,
      newPassword: 'weak',
    });
    assert.equal(weakRes.status, 400);

    // Valid reset succeeds and revokes old JWT
    const resetRes = await requestJson(`${baseUrl}/api/auth/reset-password`, 'POST', {
      token: recoveryToken,
      newPassword: 'NewStrongPassword!9',
    });
    assert.equal(resetRes.status, 200);

    // Old JWT is immediately revoked
    const oldJwtRes = await requestJson(`${baseUrl}/api/auth/me`, 'GET', undefined, userToken);
    assert.equal(oldJwtRes.status, 401);
    assert.equal((await oldJwtRes.json()).code, 'TOKEN_REVOKED');

    // Token cannot be reused
    const reuseRes = await requestJson(`${baseUrl}/api/auth/reset-password`, 'POST', {
      token: recoveryToken,
      newPassword: 'AnotherPassword!8',
    });
    assert.equal(reuseRes.status, 400);

    // New password logs in cleanly
    const reLogin = await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
      email: 'legacy@jobora.example',
      password: 'NewStrongPassword!9',
    });
    assert.equal(reLogin.status, 200);
    userToken = (await reLogin.json()).token;
  });

  await t.test('enforces CORS allowlist, security headers, and X-Request-Id', async () => {
    const allowedPreflight = await fetch(`${baseUrl}/api/health`, {
      method: 'OPTIONS',
      headers: { Origin: 'https://trusted.jobora.example' },
    });
    assert.equal(allowedPreflight.status, 204);
    assert.equal(
      allowedPreflight.headers.get('access-control-allow-origin'),
      'https://trusted.jobora.example'
    );
    assert.equal(allowedPreflight.headers.get('cross-origin-resource-policy'), 'same-origin');
    assert.equal(allowedPreflight.headers.get('cross-origin-opener-policy'), 'same-origin');
    assert.ok(allowedPreflight.headers.get('x-request-id'));

    const blockedCors = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'https://evil.attacker.example' },
    });
    assert.equal(blockedCors.status, 403);
    assert.equal((await blockedCors.json()).code, 'CORS_FORBIDDEN');
  });

  await t.test('enforces global API rate limit (429)', async () => {
    const tightApp = createApp({
      dbPath: ':memory:',
      port: 0,
      apiRateLimitMax: 2,
      apiRateLimitWindowMs: 60000,
      jwtSecret: TEST_SECRET,
    });
    await new Promise((resolve) => tightApp.server.listen(0, '127.0.0.1', resolve));
    const url = `http://127.0.0.1:${tightApp.server.address().port}/api/auth/me`;
    try {
      assert.equal((await fetch(url)).status, 401);
      assert.equal((await fetch(url)).status, 401);
      const r3 = await fetch(url);
      assert.equal(r3.status, 429);
      assert.ok(r3.headers.get('retry-after'));
    } finally {
      await tightApp.close();
    }
  });

  await t.test('enforces database path isolation, hardened PRAGMAs, and blocks sensitive static files', async () => {
    const unsafeDbPath = path.join(__dirname, '..', 'public', 'leak.sqlite');
    assert.throws(() => openDatabase(unsafeDbPath), /public webroot/i);

    const secureDelete = app.db.prepare('PRAGMA secure_delete').get();
    const trustedSchema = app.db.prepare('PRAGMA trusted_schema').get();
    assert.equal(Number(Object.values(secureDelete)[0]), 1);
    assert.equal(Number(Object.values(trustedSchema)[0]), 0);

    for (const badPath of ['/.env', '/jobora.sqlite', '/app.db', '/debug.log']) {
      const status = await new Promise((resolve, reject) => {
        const addr = app.server.address();
        const req = http.get(
          { hostname: '127.0.0.1', port: addr.port, path: badPath },
          (res) => {
            res.resume();
            resolve(res.statusCode);
          }
        );
        req.on('error', reject);
      });
      assert.equal(status, 403, `${badPath} should be blocked with 403`);
    }
  });

  await t.test('activity logs capture auth/job/admin events and never leak passwords or secrets', async () => {
    const logsRes = await requestJson(
      `${baseUrl}/api/admin/activity-logs?action=auth:&limit=50`,
      'GET',
      undefined,
      adminToken
    );
    assert.equal(logsRes.status, 200);
    const { logs } = await logsRes.json();
    assert.ok(logs.length >= 3);
    assert.ok(logs.some((l) => l.action === 'auth:password_reset_completed'));

    const serialized = JSON.stringify(logs);
    assert.ok(!serialized.includes('NewStrongPassword!9'));
    assert.ok(!serialized.includes('LegacyPass!1'));
    assert.ok(!serialized.includes('AdminPassword!1'));
    assert.ok(!serialized.includes('argon2id$'));
    assert.ok(!serialized.includes('scrypt$'));

    // Non-admin blocked from activity logs
    assert.equal(
      (await requestJson(`${baseUrl}/api/admin/activity-logs`, 'GET', undefined, userToken)).status,
      403
    );
  });

  await t.test('serves UI with loading indicator, password recovery, and activity log filters', async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /id="global-loader"/);
    assert.match(html, /id="recovery-panel"/);
    assert.match(html, /id="forgot-form"/);
    assert.match(html, /id="reset-form"/);
    assert.match(html, /id="admin-audit-outcome-filter"/);
    assert.match(html, /id="admin-audit-action-filter"/);
  });
});
