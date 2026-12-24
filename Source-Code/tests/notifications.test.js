'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const { createApp } = require('../src/server');

const TEST_SECRET = 'test-secret-key-for-jobora-notifications-32+chars';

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

test('Jobora notifications — new jobs, applications, and status updates', async (t) => {
  let app;
  let baseUrl;
  let posterToken;
  let applicantToken;
  let observerToken;
  let jobId;
  let applicationId;
  let applicantNotifId;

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
        name: 'Vikram Poster',
        email: 'vikram@jobora.example',
        phone: '+91 98400 10001',
        password: 'VikramPassword!1',
      },
      {
        name: 'Ananya Applicant',
        email: 'ananya@jobora.example',
        phone: '+91 98400 10002',
        password: 'AnanyaPassword!1',
      },
      {
        name: 'Kabir Observer',
        email: 'kabir@jobora.example',
        phone: '+91 98400 10003',
        password: 'KabirPassword!1',
      },
    ]) {
      assert.equal((await requestJson(`${baseUrl}/api/auth/register`, 'POST', user)).status, 201);
    }

    posterToken = (
      await (
        await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
          email: 'vikram@jobora.example',
          password: 'VikramPassword!1',
        })
      ).json()
    ).token;

    applicantToken = (
      await (
        await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
          email: 'ananya@jobora.example',
          password: 'AnanyaPassword!1',
        })
      ).json()
    ).token;

    observerToken = (
      await (
        await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
          email: 'kabir@jobora.example',
          password: 'KabirPassword!1',
        })
      ).json()
    ).token;
  });

  after(async () => {
    await app.close();
  });

  await t.test('requires authentication on all notification endpoints', async () => {
    for (const [method, path] of [
      ['GET', '/api/notifications'],
      ['POST', '/api/notifications/read-all'],
      ['PATCH', '/api/notifications/1/read'],
      ['DELETE', '/api/notifications/1'],
    ]) {
      assert.equal((await requestJson(`${baseUrl}${path}`, method)).status, 401);
    }
  });

  await t.test('posting a new job notifies other users with NEW_JOB (not the poster)', async () => {
    const postRes = await requestJson(
      `${baseUrl}/api/jobs`,
      'POST',
      {
        title: 'Security Analyst',
        company: 'CyberGuard',
        category: 'Engineering',
        location: 'Hyderabad, India',
        salary: 'INR 14L - 19L',
        contactEmail: 'jobs@cyberguard.example',
        description: 'Monitor security alerts and lead incident response drills.',
      },
      posterToken
    );
    assert.equal(postRes.status, 201);
    jobId = (await postRes.json()).job.id;

    const posterNotifs = await (
      await requestJson(`${baseUrl}/api/notifications`, 'GET', undefined, posterToken)
    ).json();
    assert.equal(posterNotifs.notifications.length, 0);

    const applicantNotifs = await (
      await requestJson(`${baseUrl}/api/notifications`, 'GET', undefined, applicantToken)
    ).json();
    assert.equal(applicantNotifs.unreadCount, 1);
    assert.equal(applicantNotifs.notifications[0].type, 'NEW_JOB');
    assert.equal(applicantNotifs.notifications[0].relatedJobId, jobId);

    const observerNotifs = await (
      await requestJson(`${baseUrl}/api/notifications`, 'GET', undefined, observerToken)
    ).json();
    assert.equal(observerNotifs.unreadCount, 1);
    assert.equal(observerNotifs.notifications[0].type, 'NEW_JOB');
  });

  await t.test('applying to a job sends NEW_APPLICATION only to the poster', async () => {
    const applyRes = await requestJson(
      `${baseUrl}/api/jobs/${jobId}/apply`,
      'POST',
      { coverNote: 'Passionate about AppSec!' },
      applicantToken
    );
    assert.equal(applyRes.status, 201);
    applicationId = (await applyRes.json()).application.id;

    const posterNotifs = await (
      await requestJson(`${baseUrl}/api/notifications`, 'GET', undefined, posterToken)
    ).json();
    assert.equal(posterNotifs.unreadCount, 1);
    assert.equal(posterNotifs.notifications[0].type, 'NEW_APPLICATION');
    assert.equal(posterNotifs.notifications[0].relatedApplicationId, applicationId);

    // Observer did NOT get NEW_APPLICATION
    const observerNotifs = await (
      await requestJson(`${baseUrl}/api/notifications`, 'GET', undefined, observerToken)
    ).json();
    assert.equal(observerNotifs.notifications.length, 1);
  });

  await t.test('status updates notify applicant and withdrawals notify poster', async () => {
    const updateRes = await requestJson(
      `${baseUrl}/api/applications/${applicationId}/status`,
      'PATCH',
      { status: 'Shortlisted', reviewNote: 'Strong resume — interview next week.' },
      posterToken
    );
    assert.equal(updateRes.status, 200);

    const applicantNotifs = await (
      await requestJson(`${baseUrl}/api/notifications`, 'GET', undefined, applicantToken)
    ).json();
    assert.equal(applicantNotifs.unreadCount, 2);
    assert.equal(applicantNotifs.notifications[0].type, 'APPLICATION_STATUS');
    assert.match(applicantNotifs.notifications[0].body, /Shortlisted/);
    assert.match(applicantNotifs.notifications[0].body, /Strong resume/);
    applicantNotifId = applicantNotifs.notifications[0].id;

    const withdrawRes = await requestJson(
      `${baseUrl}/api/applications/${applicationId}/status`,
      'PATCH',
      { status: 'Withdrawn' },
      applicantToken
    );
    assert.equal(withdrawRes.status, 200);

    const posterNotifs = await (
      await requestJson(`${baseUrl}/api/notifications`, 'GET', undefined, posterToken)
    ).json();
    assert.equal(posterNotifs.unreadCount, 2);
    assert.equal(posterNotifs.notifications[0].type, 'APPLICATION_STATUS');
    assert.match(posterNotifs.notifications[0].title, /withdrawn/i);
  });

  await t.test('enforces ownership, unreadOnly filtering, mark read, read-all, and delete', async () => {
    // Observer cannot mark-read or delete applicant's notification
    assert.equal(
      (
        await requestJson(
          `${baseUrl}/api/notifications/${applicantNotifId}/read`,
          'PATCH',
          undefined,
          observerToken
        )
      ).status,
      403
    );
    assert.equal(
      (
        await requestJson(
          `${baseUrl}/api/notifications/${applicantNotifId}`,
          'DELETE',
          undefined,
          observerToken
        )
      ).status,
      403
    );

    // Applicant marks one notification read
    const readRes = await requestJson(
      `${baseUrl}/api/notifications/${applicantNotifId}/read`,
      'PATCH',
      undefined,
      applicantToken
    );
    assert.equal(readRes.status, 200);
    assert.equal((await readRes.json()).unreadCount, 1);

    const unreadOnly = await (
      await requestJson(
        `${baseUrl}/api/notifications?unreadOnly=true`,
        'GET',
        undefined,
        applicantToken
      )
    ).json();
    assert.equal(unreadOnly.notifications.length, 1);

    // Mark all read
    const readAll = await requestJson(
      `${baseUrl}/api/notifications/read-all`,
      'POST',
      undefined,
      applicantToken
    );
    assert.equal(readAll.status, 200);
    assert.equal((await readAll.json()).unreadCount, 0);

    // Delete own notification
    const delRes = await requestJson(
      `${baseUrl}/api/notifications/${applicantNotifId}`,
      'DELETE',
      undefined,
      applicantToken
    );
    assert.equal(delRes.status, 200);
  });

  await t.test('serves UI with Notifications header button, badge, and panel', async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /id="notifications-btn"/);
    assert.match(html, /id="notifications-badge"/);
    assert.match(html, /id="notifications-view"/);
    assert.match(html, /id="notifications-list"/);
  });
});
