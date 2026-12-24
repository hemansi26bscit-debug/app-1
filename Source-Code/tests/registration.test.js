'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const { createApp } = require('../src/server');
const { verifyPassword } = require('../src/security');

async function postJson(url, body, headers = {}) {
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

test('Jobora user registration API & security', async (t) => {
  let app;
  let baseUrl;

  before(async () => {
    app = createApp({ dbPath: ':memory:', port: 0, rateLimitMax: 100 });
    await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
    const addr = app.server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await app.close();
  });

  await t.test('GET /api/health returns ok with security headers', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.ok(res.headers.get('content-security-policy'));
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.service, 'jobora-api');
  });

  await t.test('registers a valid user, normalizes fields, and hashes password with argon2id', async () => {
    const res = await postJson(`${baseUrl}/api/auth/register`, {
      name: '  Aarav   Sharma  ',
      email: '  Aarav.Sharma@Example.COM ',
      phone: '+91 (98765)-43210',
      password: 'StrongPassword!1',
    });

    assert.equal(res.status, 201);
    const body = await res.json();
    assert.equal(body.message, 'Account created successfully.');
    assert.equal(body.user.name, 'Aarav Sharma');
    assert.equal(body.user.email, 'aarav.sharma@example.com');
    assert.equal(body.user.phone, '+919876543210');
    assert.equal(body.user.password, undefined);
    assert.equal(body.user.password_hash, undefined);

    const row = app.db
      .prepare('SELECT password_hash FROM users WHERE email = ?')
      .get('aarav.sharma@example.com');
    assert.ok(row.password_hash.startsWith('argon2id$'));
    assert.notEqual(row.password_hash, 'StrongPassword!1');
    assert.equal(await verifyPassword('StrongPassword!1', row.password_hash), true);
    assert.equal(await verifyPassword('WrongPassword!1', row.password_hash), false);
  });

  await t.test('prevents duplicate email regardless of casing', async () => {
    const res = await postJson(`${baseUrl}/api/auth/register`, {
      name: 'Different User',
      email: 'AARAV.SHARMA@example.com',
      phone: '+91 90000 11111',
      password: 'AnotherPassword!2',
    });

    assert.equal(res.status, 409);
    const body = await res.json();
    assert.ok(body.fields.email);
    assert.equal(body.fields.phone, undefined);
  });

  await t.test('prevents duplicate phone regardless of formatting', async () => {
    const res = await postJson(`${baseUrl}/api/auth/register`, {
      name: 'Another Person',
      email: 'another.person@example.com',
      phone: '+919876543210',
      password: 'AnotherPassword!2',
    });

    assert.equal(res.status, 409);
    const body = await res.json();
    assert.ok(body.fields.phone);
    assert.equal(body.fields.email, undefined);
  });

  await t.test('returns both field errors when both email and phone are duplicated', async () => {
    const res = await postJson(`${baseUrl}/api/auth/register`, {
      name: 'Duplicate Both',
      email: 'aarav.sharma@example.com',
      phone: '+91 98765 43210',
      password: 'AnotherPassword!2',
    });

    assert.equal(res.status, 409);
    const body = await res.json();
    assert.ok(body.fields.email);
    assert.ok(body.fields.phone);
  });

  await t.test('rejects invalid name, email, phone, and weak password with field errors', async () => {
    const res = await postJson(`${baseUrl}/api/auth/register`, {
      name: 'A<script>',
      email: 'not-an-email',
      phone: '12345',
      password: 'weak',
    });

    assert.equal(res.status, 400);
    const body = await res.json();
    assert.ok(body.fields.name);
    assert.ok(body.fields.email);
    assert.ok(body.fields.phone);
    assert.ok(body.fields.password);
  });

  await t.test('rejects malformed JSON and wrong content type', async () => {
    const badJson = await postJson(`${baseUrl}/api/auth/register`, '{bad-json');
    assert.equal(badJson.status, 400);

    const badType = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: 'hello',
    });
    assert.equal(badType.status, 415);
  });

  await t.test('rejects oversized payload with 413', async () => {
    const huge = JSON.stringify({
      name: 'Aarav',
      email: 'big@example.com',
      phone: '9876543210',
      password: 'A'.repeat(20 * 1024),
    });
    const res = await postJson(`${baseUrl}/api/auth/register`, huge);
    assert.equal(res.status, 413);
  });

  await t.test('rejects non-POST methods on registration endpoint', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`);
    assert.equal(res.status, 405);
    assert.equal(res.headers.get('allow'), 'POST');
  });

  await t.test('serves registration UI and blocks path traversal', async () => {
    const uiRes = await fetch(`${baseUrl}/`);
    assert.equal(uiRes.status, 200);
    const html = await uiRes.text();
    assert.match(html, /Jobora/);
    assert.match(html, /register-form/);

    const traversalStatus = await new Promise((resolve, reject) => {
      const addr = app.server.address();
      const req = http.get(
        { hostname: '127.0.0.1', port: addr.port, path: '/%2e%2e/package.json' },
        (res) => {
          res.resume();
          resolve(res.statusCode);
        }
      );
      req.on('error', reject);
    });
    assert.equal(traversalStatus, 403);
  });

  await t.test('SQL injection-like strings are safely rejected or parameterized', async () => {
    const res = await postJson(`${baseUrl}/api/auth/register`, {
      name: "O'Brien",
      email: "obrien@example.com",
      phone: '9876501234',
      password: "Safe'Password!1",
    });
    assert.equal(res.status, 201);

    const sqli = await postJson(`${baseUrl}/api/auth/register`, {
      name: 'Test User',
      email: "' OR '1'='1",
      phone: '9876509999',
      password: 'StrongPassword!1',
    });
    assert.equal(sqli.status, 400);
  });

  await t.test('rate limits repeated registration attempts with 429', async () => {
    const limitedApp = createApp({ dbPath: ':memory:', port: 0, rateLimitMax: 2 });
    await new Promise((resolve) => limitedApp.server.listen(0, '127.0.0.1', resolve));
    const port = limitedApp.server.address().port;
    const url = `http://127.0.0.1:${port}/api/auth/register`;

    try {
      const r1 = await postJson(url, { name: 'a' });
      const r2 = await postJson(url, { name: 'a' });
      const r3 = await postJson(url, { name: 'a' });
      assert.equal(r1.status, 400);
      assert.equal(r2.status, 400);
      assert.equal(r3.status, 429);
      assert.ok(r3.headers.get('retry-after'));
    } finally {
      await limitedApp.close();
    }
  });
});
