'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const { createApp } = require('../src/server');

const TEST_SECRET = 'test-secret-key-for-jobora-job-status-tests-32chars';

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

test('Jobora job status workflow — Open, Assigned, Completed', async (t) => {
  let app;
  let baseUrl;
  let ownerToken;
  let applicantToken;
  let jobId;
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
        name: 'Divya Poster',
        email: 'divya@jobora.example',
        phone: '+91 98300 10001',
        password: 'DivyaPassword!1',
      },
      {
        name: 'Arjun Seeker',
        email: 'arjun@jobora.example',
        phone: '+91 98300 10002',
        password: 'ArjunPassword!1',
      },
    ]) {
      assert.equal((await requestJson(`${baseUrl}/api/auth/register`, 'POST', user)).status, 201);
    }

    ownerToken = (
      await (
        await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
          email: 'divya@jobora.example',
          password: 'DivyaPassword!1',
        })
      ).json()
    ).token;

    applicantToken = (
      await (
        await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
          email: 'arjun@jobora.example',
          password: 'ArjunPassword!1',
        })
      ).json()
    ).token;

    const dash = await (
      await requestJson(`${baseUrl}/api/dashboard`, 'GET', undefined, ownerToken)
    ).json();
    seededJobId = dash.availableJobs[0].id;

    const created = await (
      await requestJson(
        `${baseUrl}/api/jobs`,
        'POST',
        {
          title: 'DevOps Engineer',
          company: 'OpsCore',
          category: 'Engineering',
          location: 'Remote',
          salary: 'INR 18L - 26L',
          contactEmail: 'jobs@opscore.example',
          description: 'Build reliable CI/CD pipelines and manage cloud deployments.',
        },
        ownerToken
      )
    ).json();
    jobId = created.job.id;
    assert.equal(created.job.status, 'Open');
    assert.equal(created.job.isActive, true);
  });

  after(async () => {
    await app.close();
  });

  await t.test('requires auth and valid HTTP methods on /api/jobs/:id/status', async () => {
    assert.equal(
      (await requestJson(`${baseUrl}/api/jobs/${jobId}/status`, 'PATCH', { status: 'Assigned' }))
        .status,
      401
    );
    const badMethod = await requestJson(
      `${baseUrl}/api/jobs/${jobId}/status`,
      'GET',
      undefined,
      ownerToken
    );
    assert.equal(badMethod.status, 405);
    assert.equal(badMethod.headers.get('allow'), 'PATCH, PUT');
  });

  await t.test('rejects invalid status values and non-owner/seeded updates', async () => {
    const invalid = await requestJson(
      `${baseUrl}/api/jobs/${jobId}/status`,
      'PATCH',
      { status: 'Archived' },
      ownerToken
    );
    assert.equal(invalid.status, 400);
    assert.ok((await invalid.json()).fields.status);

    const nonOwner = await requestJson(
      `${baseUrl}/api/jobs/${jobId}/status`,
      'PATCH',
      { status: 'Assigned' },
      applicantToken
    );
    assert.equal(nonOwner.status, 403);

    const seeded = await requestJson(
      `${baseUrl}/api/jobs/${seededJobId}/status`,
      'PATCH',
      { status: 'Completed' },
      ownerToken
    );
    assert.equal(seeded.status, 403);
  });

  await t.test('transitions Open -> Assigned -> Open -> Completed with proper visibility and guards', async () => {
    // Open -> Assigned
    const assignRes = await requestJson(
      `${baseUrl}/api/jobs/${jobId}/status`,
      'PATCH',
      { status: 'assigned' },
      ownerToken
    );
    assert.equal(assignRes.status, 200);
    const assignedJob = (await assignRes.json()).job;
    assert.equal(assignedJob.status, 'Assigned');
    assert.equal(assignedJob.isActive, false);

    // Hidden from public feed & rejects applications
    const publicList = await (
      await requestJson(`${baseUrl}/api/jobs`, 'GET', undefined, applicantToken)
    ).json();
    assert.equal(
      publicList.jobs.some((j) => j.id === jobId),
      false
    );
    const applyAssigned = await requestJson(
      `${baseUrl}/api/jobs/${jobId}/apply`,
      'POST',
      { coverNote: 'Trying on assigned job' },
      applicantToken
    );
    assert.equal(applyAssigned.status, 400);
    assert.match((await applyAssigned.json()).error, /Assigned/i);

    // Assigned -> Open
    const reopenRes = await requestJson(
      `${baseUrl}/api/jobs/${jobId}/status`,
      'PUT',
      { status: 'Open' },
      ownerToken
    );
    assert.equal(reopenRes.status, 200);
    assert.equal((await reopenRes.json()).job.isActive, true);

    // Accepts application while Open
    const applyOpen = await requestJson(
      `${baseUrl}/api/jobs/${jobId}/apply`,
      'POST',
      { coverNote: 'Ready to contribute!' },
      applicantToken
    );
    assert.equal(applyOpen.status, 201);

    // Open -> Completed (terminal state)
    const completeRes = await requestJson(
      `${baseUrl}/api/jobs/${jobId}/status`,
      'PATCH',
      { status: 'Completed' },
      ownerToken
    );
    assert.equal(completeRes.status, 200);
    const completedJob = (await completeRes.json()).job;
    assert.equal(completedJob.status, 'Completed');
    assert.equal(completedJob.isActive, false);

    // Verify status counts in GET /api/my-jobs
    const myJobs = await (
      await requestJson(`${baseUrl}/api/my-jobs`, 'GET', undefined, ownerToken)
    ).json();
    assert.equal(myJobs.statusCounts.total, 1);
    assert.equal(myJobs.statusCounts.Completed, 1);
    assert.equal(myJobs.statusCounts.Open, 0);
    assert.equal(myJobs.statusCounts.Assigned, 0);

    // Terminal state guards: Completed cannot revert to Open, Assigned, or isActive: true
    assert.equal(
      (
        await requestJson(
          `${baseUrl}/api/jobs/${jobId}/status`,
          'PATCH',
          { status: 'Open' },
          ownerToken
        )
      ).status,
      400
    );
    assert.equal(
      (
        await requestJson(
          `${baseUrl}/api/jobs/${jobId}/status`,
          'PATCH',
          { status: 'Assigned' },
          ownerToken
        )
      ).status,
      400
    );
    assert.equal(
      (await requestJson(`${baseUrl}/api/jobs/${jobId}`, 'PATCH', { isActive: true }, ownerToken))
        .status,
      400
    );
  });

  await t.test('serves UI containing job status badge and My Jobs status summary', async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /id="detail-job-status"/);
    assert.match(html, /id="my-jobs-stats"/);
  });
});
