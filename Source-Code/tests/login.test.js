'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const { createApp } = require('../src/server');
const { signJwt, verifyJwt } = require('../src/jwt');

const TEST_SECRET = 'test-secret-key-for-jobora-jwt-at-least-32-chars';

function postJson(url, body, headers = {}) {
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

test('Jobora user login & JWT authentication', async (t) => {
  let app;
  let baseUrl;
  let issuedToken;

  before(async () => {
    app = createApp({
      dbPath: ':memory:',
      port: 0,
      rateLimitMax: 100,
      jwtSecret: TEST_SECRET,
      jwtExpiresInSec: 120,
    });
    await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${app.server.address().port}`;

    const regRes = await postJson(`${baseUrl}/api/auth/register`, {
      name: 'Priya Nair',
      email: 'priya@jobora.example',
      phone: '+91 98765 00112',
      password: 'SecureLogin!9',
    });
    assert.equal(regRes.status, 201);
  });

  after(async () => {
    await app.close();
  });

  await t.test('logs in with valid credentials (case-insensitive email) and returns valid HS256 JWT', async () => {
    const res = await postJson(`${baseUrl}/api/auth/login`, {
      email: '  PRIYA@Jobora.Example ',
      password: 'SecureLogin!9',
    });

    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.message, 'Login successful.');
    assert.equal(body.tokenType, 'Bearer');
    assert.equal(body.expiresIn, 120);
    assert.ok(body.expiresAt);
    assert.equal(body.user.email, 'priya@jobora.example');
    assert.equal(body.user.password, undefined);
    assert.equal(body.user.password_hash, undefined);

    const verified = verifyJwt(body.token, TEST_SECRET, {
      issuer: 'jobora-api',
      audience: 'jobora-client',
    });
    assert.equal(verified.valid, true);
    assert.equal(verified.payload.email, 'priya@jobora.example');
    assert.equal(verified.payload.exp - verified.payload.iat, 120);

    issuedToken = body.token;
  });

  await t.test('GET /api/auth/me returns user for valid Bearer token', async () => {
    const res = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${issuedToken}` },
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.user.name, 'Priya Nair');
    assert.equal(body.user.email, 'priya@jobora.example');
    assert.ok(body.tokenExpiresAt);
  });

  await t.test('rejects wrong password and unknown email with identical generic 401 message', async () => {
    const wrongPw = await postJson(`${baseUrl}/api/auth/login`, {
      email: 'priya@jobora.example',
      password: 'WrongPassword!9',
    });
    const unknownEmail = await postJson(`${baseUrl}/api/auth/login`, {
      email: 'nobody@jobora.example',
      password: 'WrongPassword!9',
    });

    assert.equal(wrongPw.status, 401);
    assert.equal(unknownEmail.status, 401);

    const wrongBody = await wrongPw.json();
    const unknownBody = await unknownEmail.json();
    assert.equal(wrongBody.error, 'Invalid email or password.');
    assert.equal(unknownBody.error, wrongBody.error);
  });

  await t.test('rejects missing or invalid login inputs with 400 and field errors', async () => {
    const res = await postJson(`${baseUrl}/api/auth/login`, {
      email: 'bad-email',
      password: '',
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.ok(body.fields.email);
    assert.ok(body.fields.password);
  });

  await t.test('rejects missing, malformed, and tampered tokens on GET /api/auth/me', async () => {
    const missing = await fetch(`${baseUrl}/api/auth/me`);
    assert.equal(missing.status, 401);
    assert.equal((await missing.json()).code, 'MISSING_TOKEN');

    const badScheme = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Basic ${issuedToken}` },
    });
    assert.equal(badScheme.status, 401);

    const [h, p, s] = issuedToken.split('.');
    const flipped = s[0] === 'A' ? 'B' : 'A';
    const tampered = `${h}.${p}.${flipped}${s.slice(1)}`;
    const tamperedRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${tampered}` },
    });
    assert.equal(tamperedRes.status, 401);
    assert.equal((await tamperedRes.json()).code, 'INVALID_SIGNATURE');
  });

  await t.test('rejects alg=none unsigned JWT forgery', async () => {
    const b64 = (obj) =>
      Buffer.from(JSON.stringify(obj))
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/g, '');
    const fakeHeader = b64({ alg: 'none', typ: 'JWT' });
    const fakePayload = b64({
      sub: '1',
      email: 'priya@jobora.example',
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 3600,
      iss: 'jobora-api',
      aud: 'jobora-client',
    });
    const fakeToken = `${fakeHeader}.${fakePayload}.sig`;

    const res = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${fakeToken}` },
    });
    assert.equal(res.status, 401);
    assert.equal((await res.json()).code, 'INVALID_ALGORITHM');
  });

  await t.test('rejects expired JWT with 401 TOKEN_EXPIRED', async () => {
    const signed = signJwt(
      { sub: '1', email: 'priya@jobora.example' },
      TEST_SECRET,
      { expiresInSec: 1, issuer: 'jobora-api', audience: 'jobora-client' }
    );
    await new Promise((resolve) => setTimeout(resolve, 1150));

    const res = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${signed.token}` },
    });
    assert.equal(res.status, 401);
    const body = await res.json();
    assert.equal(body.code, 'TOKEN_EXPIRED');
    assert.match(body.error, /expired/i);
  });

  await t.test('rejects JWT signed with a different secret or wrong issuer/audience', async () => {
    const otherSecret = crypto.randomBytes(32).toString('hex');
    const wrongSig = signJwt(
      { sub: '1', email: 'priya@jobora.example' },
      otherSecret,
      { expiresInSec: 60, issuer: 'jobora-api', audience: 'jobora-client' }
    );
    const r1 = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${wrongSig.token}` },
    });
    assert.equal(r1.status, 401);
    assert.equal((await r1.json()).code, 'INVALID_SIGNATURE');

    const wrongIss = signJwt(
      { sub: '1', email: 'priya@jobora.example' },
      TEST_SECRET,
      { expiresInSec: 60, issuer: 'other-issuer', audience: 'jobora-client' }
    );
    const r2 = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${wrongIss.token}` },
    });
    assert.equal(r2.status, 401);
    assert.equal((await r2.json()).code, 'INVALID_ISSUER');
  });

  await t.test('rate limits repeated login attempts with 429', async () => {
    const limitedApp = createApp({
      dbPath: ':memory:',
      port: 0,
      rateLimitMax: 2,
      jwtSecret: TEST_SECRET,
    });
    await new Promise((resolve) => limitedApp.server.listen(0, '127.0.0.1', resolve));
    const url = `http://127.0.0.1:${limitedApp.server.address().port}/api/auth/login`;

    try {
      const r1 = await postJson(url, { email: 'a@b.co', password: 'x' });
      const r2 = await postJson(url, { email: 'a@b.co', password: 'x' });
      const r3 = await postJson(url, { email: 'a@b.co', password: 'x' });
      assert.equal(r1.status, 401);
      assert.equal(r2.status, 401);
      assert.equal(r3.status, 429);
      assert.ok(r3.headers.get('retry-after'));
    } finally {
      await limitedApp.close();
    }
  });

  await t.test('rejects non-POST on /api/auth/login and non-GET on /api/auth/me', async () => {
    const r1 = await fetch(`${baseUrl}/api/auth/login`);
    assert.equal(r1.status, 405);
    assert.equal(r1.headers.get('allow'), 'POST');

    const r2 = await postJson(`${baseUrl}/api/auth/me`, {});
    assert.equal(r2.status, 405);
    assert.equal(r2.headers.get('allow'), 'GET');
  });

  await t.test('serves updated UI containing both login and register forms', async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /id="login-form"/);
    assert.match(html, /id="register-form"/);
  });
});
