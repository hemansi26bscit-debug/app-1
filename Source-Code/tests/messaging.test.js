'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const { createApp } = require('../src/server');

const TEST_SECRET = 'test-secret-key-for-jobora-messaging-tests-32chars';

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

test('Jobora secure messaging — poster/applicant threads & privacy controls', async (t) => {
  let app;
  let baseUrl;
  let posterToken;
  let applicantToken;
  let outsiderToken;
  let applicationId;
  let seededJobId;
  let conversationId;
  let applicantMessageId;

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

    for (const user of [
      {
        name: 'Maya Poster',
        email: 'maya.poster@jobora.example',
        phone: '+91 98500 10001',
        password: 'MayaPassword!1',
      },
      {
        name: 'Dev Applicant',
        email: 'dev.applicant@jobora.example',
        phone: '+91 98500 10002',
        password: 'DevPassword!1',
      },
      {
        name: 'Eve Outsider',
        email: 'eve.outsider@jobora.example',
        phone: '+91 98500 10003',
        password: 'EvePassword!1',
      },
    ]) {
      assert.equal((await requestJson(`${baseUrl}/api/auth/register`, 'POST', user)).status, 201);
    }

    posterToken = (
      await (
        await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
          email: 'maya.poster@jobora.example',
          password: 'MayaPassword!1',
        })
      ).json()
    ).token;

    applicantToken = (
      await (
        await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
          email: 'dev.applicant@jobora.example',
          password: 'DevPassword!1',
        })
      ).json()
    ).token;

    outsiderToken = (
      await (
        await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
          email: 'eve.outsider@jobora.example',
          password: 'EvePassword!1',
        })
      ).json()
    ).token;

    const dash = await (
      await requestJson(`${baseUrl}/api/dashboard`, 'GET', undefined, applicantToken)
    ).json();
    seededJobId = dash.availableJobs[0].id;

    const jobId = (
      await (
        await requestJson(
          `${baseUrl}/api/jobs`,
          'POST',
          {
            title: 'Platform Security Lead',
            company: 'SecureGrid',
            category: 'Engineering',
            location: 'Bengaluru, India',
            salary: 'INR 28L - 36L',
            contactEmail: 'jobs@securegrid.example',
            description: 'Lead platform security, privacy controls, and architecture reviews.',
          },
          posterToken
        )
      ).json()
    ).job.id;

    applicationId = (
      await (
        await requestJson(
          `${baseUrl}/api/jobs/${jobId}/apply`,
          'POST',
          { coverNote: 'Security-focused backend engineer' },
          applicantToken
        )
      ).json()
    ).application.id;
  });

  after(async () => {
    await app.close();
  });

  await t.test('requires authentication on all messaging endpoints', async () => {
    for (const [method, path] of [
      ['POST', `/api/applications/${applicationId}/conversation`],
      ['GET', '/api/conversations'],
      ['GET', '/api/conversations/1/messages'],
      ['POST', '/api/conversations/1/messages'],
      ['DELETE', '/api/direct-messages/1'],
    ]) {
      assert.equal((await requestJson(`${baseUrl}${path}`, method)).status, 401);
    }
  });

  await t.test('blocks conversation creation on seeded jobs without registered poster', async () => {
    const seededAppId = (
      await (
        await requestJson(
          `${baseUrl}/api/jobs/${seededJobId}/apply`,
          'POST',
          { coverNote: 'Seeded job apply' },
          applicantToken
        )
      ).json()
    ).application.id;

    const res = await requestJson(
      `${baseUrl}/api/applications/${seededAppId}/conversation`,
      'POST',
      undefined,
      applicantToken
    );
    assert.equal(res.status, 400);
  });

  await t.test('applicant opens private conversation without exposing email or phone', async () => {
    const res = await requestJson(
      `${baseUrl}/api/applications/${applicationId}/conversation`,
      'POST',
      undefined,
      applicantToken
    );
    assert.equal(res.status, 201);
    const { conversation } = await res.json();
    assert.equal(conversation.counterpart.name, 'Maya Poster');
    assert.equal(conversation.counterpart.role, 'Job Poster');
    assert.equal(conversation.counterpart.email, undefined);
    assert.equal(conversation.counterpart.phone, undefined);
    conversationId = conversation.id;

    // Re-opening returns the same conversation (200)
    const again = await requestJson(
      `${baseUrl}/api/applications/${applicationId}/conversation`,
      'POST',
      undefined,
      posterToken
    );
    assert.equal(again.status, 200);
    assert.equal((await again.json()).conversation.id, conversationId);
  });

  await t.test('blocks unrelated third party from creating, reading, listing, or sending (403)', async () => {
    assert.equal(
      (
        await requestJson(
          `${baseUrl}/api/applications/${applicationId}/conversation`,
          'POST',
          undefined,
          outsiderToken
        )
      ).status,
      403
    );

    const outsiderList = await (
      await requestJson(`${baseUrl}/api/conversations`, 'GET', undefined, outsiderToken)
    ).json();
    assert.equal(outsiderList.conversations.length, 0);

    assert.equal(
      (
        await requestJson(
          `${baseUrl}/api/conversations/${conversationId}/messages`,
          'GET',
          undefined,
          outsiderToken
        )
      ).status,
      403
    );

    assert.equal(
      (
        await requestJson(
          `${baseUrl}/api/conversations/${conversationId}/messages`,
          'POST',
          { body: 'Sneaky message' },
          outsiderToken
        )
      ).status,
      403
    );
  });

  await t.test('validates message body, sends privacy-safe notifications, and marks messages read', async () => {
    assert.equal(
      (
        await requestJson(
          `${baseUrl}/api/conversations/${conversationId}/messages`,
          'POST',
          { body: '   ' },
          applicantToken
        )
      ).status,
      400
    );

    assert.equal(
      (
        await requestJson(
          `${baseUrl}/api/conversations/${conversationId}/messages`,
          'POST',
          { body: 'x'.repeat(1001) },
          applicantToken
        )
      ).status,
      400
    );

    const secretText = 'Confidential salary expectation: INR 32L';
    const sendRes = await requestJson(
      `${baseUrl}/api/conversations/${conversationId}/messages`,
      'POST',
      { body: secretText },
      applicantToken
    );
    assert.equal(sendRes.status, 201);
    applicantMessageId = (await sendRes.json()).item.id;

    // Poster receives a DIRECT_MESSAGE notification WITHOUT leaking secretText
    const posterNotifs = await (
      await requestJson(`${baseUrl}/api/notifications`, 'GET', undefined, posterToken)
    ).json();
    const dmNotif = posterNotifs.notifications.find((n) => n.type === 'DIRECT_MESSAGE');
    assert.ok(dmNotif);
    assert.ok(!dmNotif.body.includes('INR 32L'));

    // Poster sees 1 unread before reading
    const beforeRead = await (
      await requestJson(`${baseUrl}/api/conversations`, 'GET', undefined, posterToken)
    ).json();
    assert.equal(beforeRead.totalUnread, 1);

    // Poster reads messages -> unread becomes 0
    const thread = await (
      await requestJson(
        `${baseUrl}/api/conversations/${conversationId}/messages`,
        'GET',
        undefined,
        posterToken
      )
    ).json();
    assert.equal(thread.messages.length, 1);
    assert.equal(thread.messages[0].body, secretText);
    assert.equal(thread.messages[0].isSelf, false);
    assert.equal(thread.conversation.unreadCount, 0);
  });

  await t.test('enforces sender-only deletion on direct messages', async () => {
    assert.equal(
      (
        await requestJson(
          `${baseUrl}/api/direct-messages/${applicantMessageId}`,
          'DELETE',
          undefined,
          posterToken
        )
      ).status,
      403
    );

    assert.equal(
      (
        await requestJson(
          `${baseUrl}/api/direct-messages/${applicantMessageId}`,
          'DELETE',
          undefined,
          applicantToken
        )
      ).status,
      200
    );
  });

  await t.test('serves UI containing Private Job Conversations controls', async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /id="conversations-list"/);
    assert.match(html, /id="conversation-thread"/);
    assert.match(html, /id="dm-form"/);
    assert.match(html, /id="dm-input"/);
  });
});
