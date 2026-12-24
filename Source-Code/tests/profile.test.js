'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const { createApp } = require('../src/server');

const TEST_SECRET = 'test-secret-key-for-jobora-profile-tests-32+chars';

function requestJson(url, method, body, token) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return fetch(url, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

test('Jobora user profile & message ownership enforcement', async (t) => {
  let app;
  let baseUrl;
  let alice;
  let bob;
  let aliceToken;
  let bobToken;
  let aliceMessageId;

  before(async () => {
    app = createApp({
      dbPath: ':memory:',
      port: 0,
      rateLimitMax: 100,
      jwtSecret: TEST_SECRET,
      jwtExpiresInSec: 3600,
    });
    await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${app.server.address().port}`;

    const regAlice = await requestJson(`${baseUrl}/api/auth/register`, 'POST', {
      name: 'Alice Verma',
      email: 'alice@jobora.example',
      phone: '+91 98111 22233',
      password: 'AlicePassword!1',
    });
    assert.equal(regAlice.status, 201);
    alice = (await regAlice.json()).user;

    const regBob = await requestJson(`${baseUrl}/api/auth/register`, 'POST', {
      name: 'Bob Mehta',
      email: 'bob@jobora.example',
      phone: '+91 98444 55566',
      password: 'BobPassword!2',
    });
    assert.equal(regBob.status, 201);
    bob = (await regBob.json()).user;

    const loginAlice = await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
      email: alice.email,
      password: 'AlicePassword!1',
    });
    aliceToken = (await loginAlice.json()).token;

    const loginBob = await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
      email: bob.email,
      password: 'BobPassword!2',
    });
    bobToken = (await loginBob.json()).token;
  });

  after(async () => {
    await app.close();
  });

  await t.test('requires authentication on all profile and message endpoints', async () => {
    for (const [method, path] of [
      ['GET', '/api/profile'],
      ['PUT', '/api/profile'],
      ['GET', `/api/users/${alice.id}/profile`],
      ['PUT', `/api/users/${alice.id}/profile`],
      ['GET', '/api/messages'],
      ['POST', '/api/messages'],
      ['PUT', '/api/messages/1'],
      ['DELETE', '/api/messages/1'],
    ]) {
      const res = await requestJson(`${baseUrl}${path}`, method);
      assert.equal(res.status, 401, `${method} ${path} should return 401`);
    }
  });

  await t.test('allows user to view and edit their own profile', async () => {
    const viewRes = await requestJson(`${baseUrl}/api/profile`, 'GET', undefined, aliceToken);
    assert.equal(viewRes.status, 200);
    const viewBody = await viewRes.json();
    assert.equal(viewBody.isOwner, true);
    assert.equal(viewBody.profile.email, alice.email);
    assert.equal(viewBody.profile.phone, alice.phone);

    const updateRes = await requestJson(
      `${baseUrl}/api/profile`,
      'PUT',
      {
        name: 'Alice K. Verma',
        phone: '+91 98111-22233',
        headline: 'Full-Stack Developer',
        location: 'Bengaluru',
        skills: 'Node.js, SQLite, JavaScript',
        bio: 'Building secure web apps.',
      },
      aliceToken
    );
    assert.equal(updateRes.status, 200);
    const updated = (await updateRes.json()).profile;
    assert.equal(updated.name, 'Alice K. Verma');
    assert.equal(updated.phone, '+919811122233');
    assert.equal(updated.headline, 'Full-Stack Developer');
    assert.equal(updated.location, 'Bengaluru');
    assert.equal(updated.skills, 'Node.js, SQLite, JavaScript');
    assert.equal(updated.bio, 'Building secure web apps.');
    assert.equal(updated.email, alice.email);
  });

  await t.test('hides private email/phone when another user views profile', async () => {
    const res = await requestJson(
      `${baseUrl}/api/users/${alice.id}/profile`,
      'GET',
      undefined,
      bobToken
    );
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.isOwner, false);
    assert.equal(body.profile.name, 'Alice K. Verma');
    assert.equal(body.profile.headline, 'Full-Stack Developer');
    assert.equal(body.profile.email, undefined);
    assert.equal(body.profile.phone, undefined);
  });

  await t.test('prevents editing another user profile with 403 Forbidden', async () => {
    const res = await requestJson(
      `${baseUrl}/api/users/${alice.id}/profile`,
      'PUT',
      { headline: 'Hacked Profile' },
      bobToken
    );
    assert.equal(res.status, 403);
    const body = await res.json();
    assert.match(body.error, /own profile/i);

    const checkRes = await requestJson(`${baseUrl}/api/profile`, 'GET', undefined, aliceToken);
    assert.equal((await checkRes.json()).profile.headline, 'Full-Stack Developer');
  });

  await t.test('rejects duplicate phone number on profile update with 409', async () => {
    const res = await requestJson(
      `${baseUrl}/api/profile`,
      'PATCH',
      { phone: bob.phone },
      aliceToken
    );
    assert.equal(res.status, 409);
    const body = await res.json();
    assert.ok(body.fields.phone);
  });

  await t.test('rejects invalid or empty profile updates with 400', async () => {
    const emptyRes = await requestJson(`${baseUrl}/api/profile`, 'PATCH', {}, aliceToken);
    assert.equal(emptyRes.status, 400);

    const badRes = await requestJson(
      `${baseUrl}/api/profile`,
      'PUT',
      { name: 'X', bio: 'a'.repeat(501) },
      aliceToken
    );
    assert.equal(badRes.status, 400);
    const body = await badRes.json();
    assert.ok(body.fields.name);
    assert.ok(body.fields.bio);
  });

  await t.test('owner can create and edit their own message', async () => {
    const createRes = await requestJson(
      `${baseUrl}/api/messages`,
      'POST',
      { content: 'Open for backend roles!' },
      aliceToken
    );
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()).item;
    assert.equal(created.isOwner, true);
    assert.equal(created.content, 'Open for backend roles!');
    aliceMessageId = created.id;

    const editRes = await requestJson(
      `${baseUrl}/api/messages/${aliceMessageId}`,
      'PUT',
      { content: 'Open for full-stack roles! <script>alert(1)</script>' },
      aliceToken
    );
    assert.equal(editRes.status, 200);
    const edited = (await editRes.json()).item;
    assert.equal(edited.content, 'Open for full-stack roles! <script>alert(1)</script>');
  });

  await t.test('blocks another user from editing or deleting someone else message (403)', async () => {
    const listRes = await requestJson(`${baseUrl}/api/messages`, 'GET', undefined, bobToken);
    assert.equal(listRes.status, 200);
    const listBody = await listRes.json();
    const target = listBody.messages.find((m) => m.id === aliceMessageId);
    assert.ok(target);
    assert.equal(target.isOwner, false);

    const editRes = await requestJson(
      `${baseUrl}/api/messages/${aliceMessageId}`,
      'PUT',
      { content: 'Tampered message' },
      bobToken
    );
    assert.equal(editRes.status, 403);
    assert.match((await editRes.json()).error, /own messages/i);

    const deleteRes = await requestJson(
      `${baseUrl}/api/messages/${aliceMessageId}`,
      'DELETE',
      undefined,
      bobToken
    );
    assert.equal(deleteRes.status, 403);
    assert.match((await deleteRes.json()).error, /own messages/i);
  });

  await t.test('owner can delete their own message and missing/invalid IDs return 404/400', async () => {
    const badId = await requestJson(`${baseUrl}/api/messages/abc`, 'PUT', { content: 'hi' }, aliceToken);
    assert.equal(badId.status, 400);

    const notFound = await requestJson(`${baseUrl}/api/messages/99999`, 'PUT', { content: 'hi' }, aliceToken);
    assert.equal(notFound.status, 404);

    const deleteRes = await requestJson(
      `${baseUrl}/api/messages/${aliceMessageId}`,
      'DELETE',
      undefined,
      aliceToken
    );
    assert.equal(deleteRes.status, 200);

    const deleteAgain = await requestJson(
      `${baseUrl}/api/messages/${aliceMessageId}`,
      'DELETE',
      undefined,
      aliceToken
    );
    assert.equal(deleteAgain.status, 404);
  });

  await t.test('rejects empty or overly long message content with 400', async () => {
    const empty = await requestJson(`${baseUrl}/api/messages`, 'POST', { content: '   ' }, bobToken);
    assert.equal(empty.status, 400);

    const tooLong = await requestJson(
      `${baseUrl}/api/messages`,
      'POST',
      { content: 'm'.repeat(501) },
      bobToken
    );
    assert.equal(tooLong.status, 400);
  });
});
