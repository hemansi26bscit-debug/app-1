'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const { createApp } = require('../src/server');

const TEST_SECRET = 'test-secret-key-for-jobora-my-jobs-tests-32+chars';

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

test('Jobora My Jobs — view, edit, close/reopen, delete own job posts', async (t) => {
  let app;
  let baseUrl;
  let aliceToken;
  let bobToken;
  let aliceJobId;
  let bobJobId;
  let seededJobId;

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
        name: 'Alice Poster',
        email: 'alice.poster@jobora.example',
        phone: '+91 98700 10001',
        password: 'AlicePassword!1',
      },
      {
        name: 'Bob Poster',
        email: 'bob.poster@jobora.example',
        phone: '+91 98700 10002',
        password: 'BobPassword!1',
      },
    ]) {
      assert.equal((await requestJson(`${baseUrl}/api/auth/register`, 'POST', user)).status, 201);
    }

    aliceToken = (
      await (
        await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
          email: 'alice.poster@jobora.example',
          password: 'AlicePassword!1',
        })
      ).json()
    ).token;

    bobToken = (
      await (
        await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
          email: 'bob.poster@jobora.example',
          password: 'BobPassword!1',
        })
      ).json()
    ).token;

    const dash = await (
      await requestJson(`${baseUrl}/api/dashboard`, 'GET', undefined, aliceToken)
    ).json();
    seededJobId = dash.availableJobs[0].id;

    aliceJobId = (
      await (
        await requestJson(
          `${baseUrl}/api/jobs`,
          'POST',
          {
            title: 'Alice Backend Lead',
            company: 'AliceCorp',
            category: 'Engineering',
            location: 'Bengaluru, India',
            salary: 'INR 20L - 28L',
            contactEmail: 'jobs@alicecorp.example',
            description: 'Lead backend architecture and API security initiatives.',
          },
          aliceToken
        )
      ).json()
    ).job.id;

    bobJobId = (
      await (
        await requestJson(
          `${baseUrl}/api/jobs`,
          'POST',
          {
            title: 'Bob Design Lead',
            company: 'BobStudio',
            category: 'Design',
            location: 'Mumbai, India',
            salary: 'INR 14L - 19L',
            contactEmail: 'jobs@bobstudio.example',
            description: 'Lead UI/UX product design and design system strategy.',
          },
          bobToken
        )
      ).json()
    ).job.id;
  });

  after(async () => {
    await app.close();
  });

  await t.test('requires authentication on GET /api/my-jobs and PUT /api/jobs/:id', async () => {
    assert.equal((await requestJson(`${baseUrl}/api/my-jobs`, 'GET')).status, 401);
    assert.equal(
      (await requestJson(`${baseUrl}/api/jobs/${aliceJobId}`, 'PUT', { title: 'Nope' })).status,
      401
    );
  });

  await t.test('GET /api/my-jobs returns only the authenticated poster own jobs', async () => {
    const res = await requestJson(`${baseUrl}/api/my-jobs`, 'GET', undefined, aliceToken);
    assert.equal(res.status, 200);
    const { jobs } = await res.json();
    assert.equal(jobs.length, 1);
    assert.equal(jobs[0].id, aliceJobId);
    assert.equal(jobs[0].isOwner, true);
    assert.equal(jobs[0].isActive, true);
  });

  await t.test('poster can edit their own job post', async () => {
    const res = await requestJson(
      `${baseUrl}/api/jobs/${aliceJobId}`,
      'PUT',
      {
        title: 'Alice Staff Backend Engineer',
        salary: 'INR 24L - 32L',
        location: 'Remote',
      },
      aliceToken
    );
    assert.equal(res.status, 200);
    const { job } = await res.json();
    assert.equal(job.title, 'Alice Staff Backend Engineer');
    assert.equal(job.salaryRange, 'INR 24L - 32L');
    assert.equal(job.location, 'Remote');
    assert.equal(job.company, 'AliceCorp');
  });

  await t.test('blocks editing another user job or seeded job (403)', async () => {
    const bobEditAlice = await requestJson(
      `${baseUrl}/api/jobs/${aliceJobId}`,
      'PUT',
      { title: 'Hijacked Job' },
      bobToken
    );
    assert.equal(bobEditAlice.status, 403);

    const aliceEditSeeded = await requestJson(
      `${baseUrl}/api/jobs/${seededJobId}`,
      'PATCH',
      { salary: 'INR 99L' },
      aliceToken
    );
    assert.equal(aliceEditSeeded.status, 403);
  });

  await t.test('rejects duplicate (title, company) when editing a job (409)', async () => {
    const res = await requestJson(
      `${baseUrl}/api/jobs/${aliceJobId}`,
      'PATCH',
      { title: 'Bob Design Lead', company: 'BobStudio' },
      aliceToken
    );
    assert.equal(res.status, 409);
  });

  await t.test('poster can close and reopen their own job; closed jobs block new applications', async () => {
    // Bob applies while open? First close it.
    const closeRes = await requestJson(
      `${baseUrl}/api/jobs/${aliceJobId}`,
      'PATCH',
      { isActive: false },
      aliceToken
    );
    assert.equal(closeRes.status, 200);
    assert.equal((await closeRes.json()).job.isActive, false);

    // Closed job disappears from public listings and dashboard.
    const publicJobs = await (
      await requestJson(`${baseUrl}/api/jobs`, 'GET', undefined, bobToken)
    ).json();
    assert.equal(
      publicJobs.jobs.some((j) => j.id === aliceJobId),
      false
    );

    // Other users get 404 on closed job details, while poster still sees it.
    assert.equal(
      (await requestJson(`${baseUrl}/api/jobs/${aliceJobId}`, 'GET', undefined, bobToken)).status,
      404
    );
    assert.equal(
      (await requestJson(`${baseUrl}/api/jobs/${aliceJobId}`, 'GET', undefined, aliceToken)).status,
      200
    );

    // Applying to a closed job is rejected with 400.
    const applyClosed = await requestJson(
      `${baseUrl}/api/jobs/${aliceJobId}/apply`,
      'POST',
      { coverNote: 'Late apply' },
      bobToken
    );
    assert.equal(applyClosed.status, 400);
    assert.match((await applyClosed.json()).error, /closed/i);

    // Still appears in Alice's My Jobs.
    const myJobs = await (
      await requestJson(`${baseUrl}/api/my-jobs`, 'GET', undefined, aliceToken)
    ).json();
    assert.equal(myJobs.jobs[0].isActive, false);

    // Reopen it.
    const reopenRes = await requestJson(
      `${baseUrl}/api/jobs/${aliceJobId}`,
      'PATCH',
      { isActive: true },
      aliceToken
    );
    assert.equal(reopenRes.status, 200);
    assert.equal((await reopenRes.json()).job.isActive, true);

    const applyOpen = await requestJson(
      `${baseUrl}/api/jobs/${aliceJobId}/apply`,
      'POST',
      { coverNote: 'Applying now that it is open!' },
      bobToken
    );
    assert.equal(applyOpen.status, 201);

    // Poster can still view applicants even after closing again.
    await requestJson(`${baseUrl}/api/jobs/${aliceJobId}`, 'PATCH', { isActive: false }, aliceToken);
    const appsRes = await requestJson(
      `${baseUrl}/api/jobs/${aliceJobId}/applications`,
      'GET',
      undefined,
      aliceToken
    );
    assert.equal(appsRes.status, 200);
    assert.equal((await appsRes.json()).applicants.length, 1);

    // Poster can delete their closed job.
    assert.equal(
      (await requestJson(`${baseUrl}/api/jobs/${aliceJobId}`, 'DELETE', undefined, aliceToken)).status,
      200
    );
  });

  await t.test('serves UI containing My Jobs tab and edit job form', async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /id="tab-my-jobs"/);
    assert.match(html, /id="my-jobs-view"/);
    assert.match(html, /id="edit-job-form"/);
    assert.match(html, /id="my-jobs-list"/);
  });
});
