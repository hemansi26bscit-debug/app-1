'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const { createApp } = require('../src/server');

const TEST_SECRET = 'test-secret-key-for-jobora-app-mgmt-32+characters';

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

test('Jobora application management — poster dashboard, review notes, transition guards', async (t) => {
  let app;
  let baseUrl;
  let aliceToken;
  let bobToken;
  let charlieToken;
  let aliceJob1Id;
  let aliceJob2Id;
  let bobJobId;
  let app1Id;
  let app2Id;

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
        name: 'Alice Manager',
        email: 'alice.mgr@jobora.example',
        phone: '+91 98200 10001',
        password: 'AlicePassword!1',
      },
      {
        name: 'Bob Applicant',
        email: 'bob.app@jobora.example',
        phone: '+91 98200 10002',
        password: 'BobPassword!1',
      },
      {
        name: 'Charlie Candidate',
        email: 'charlie.c@jobora.example',
        phone: '+91 98200 10003',
        password: 'CharliePassword!1',
      },
    ]) {
      assert.equal((await requestJson(`${baseUrl}/api/auth/register`, 'POST', user)).status, 201);
    }

    aliceToken = (
      await (
        await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
          email: 'alice.mgr@jobora.example',
          password: 'AlicePassword!1',
        })
      ).json()
    ).token;

    bobToken = (
      await (
        await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
          email: 'bob.app@jobora.example',
          password: 'BobPassword!1',
        })
      ).json()
    ).token;

    charlieToken = (
      await (
        await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
          email: 'charlie.c@jobora.example',
          password: 'CharliePassword!1',
        })
      ).json()
    ).token;

    aliceJob1Id = (
      await (
        await requestJson(
          `${baseUrl}/api/jobs`,
          'POST',
          {
            title: 'Frontend Architect',
            company: 'AliceTech',
            category: 'Engineering',
            location: 'Bengaluru, India',
            salary: 'INR 25L - 35L',
            contactEmail: 'jobs@alicetech.example',
            description: 'Lead frontend architecture and web performance standards.',
          },
          aliceToken
        )
      ).json()
    ).job.id;

    aliceJob2Id = (
      await (
        await requestJson(
          `${baseUrl}/api/jobs`,
          'POST',
          {
            title: 'Product Analyst',
            company: 'AliceTech',
            category: 'Data & Analytics',
            location: 'Remote',
            salary: 'INR 12L - 16L',
            contactEmail: 'jobs@alicetech.example',
            description: 'Analyze hiring funnels and report weekly KPIs to leadership.',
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
            title: 'Brand Manager',
            company: 'BobMedia',
            category: 'Marketing',
            location: 'Mumbai, India',
            salary: 'INR 10L - 14L',
            contactEmail: 'jobs@bobmedia.example',
            description: 'Own brand voice, campaigns, and partnership launches.',
          },
          bobToken
        )
      ).json()
    ).job.id;

    app1Id = (
      await (
        await requestJson(
          `${baseUrl}/api/jobs/${aliceJob1Id}/apply`,
          'POST',
          { coverNote: '10 years JS experience' },
          bobToken
        )
      ).json()
    ).application.id;

    app2Id = (
      await (
        await requestJson(
          `${baseUrl}/api/jobs/${aliceJob2Id}/apply`,
          'POST',
          { coverNote: 'Strong SQL and BI skills' },
          charlieToken
        )
      ).json()
    ).application.id;

    await requestJson(
      `${baseUrl}/api/jobs/${bobJobId}/apply`,
      'POST',
      { coverNote: 'Love marketing' },
      charlieToken
    );
  });

  after(async () => {
    await app.close();
  });

  await t.test('requires auth on GET /api/poster/applications', async () => {
    assert.equal((await requestJson(`${baseUrl}/api/poster/applications`, 'GET')).status, 401);
  });

  await t.test('GET /api/poster/applications returns only applications for the poster own jobs', async () => {
    const res = await requestJson(`${baseUrl}/api/poster/applications`, 'GET', undefined, aliceToken);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.applications.length, 2);
    assert.equal(body.statusCounts.total, 2);
    assert.equal(body.statusCounts.Submitted, 2);
    assert.ok(body.applications.every((a) => a.jobCompany === 'AliceTech'));
  });

  await t.test('poster updates status with reviewNote and filters by status and jobId', async () => {
    const badNote = await requestJson(
      `${baseUrl}/api/applications/${app1Id}/status`,
      'PATCH',
      { status: 'Shortlisted', reviewNote: 'n'.repeat(501) },
      aliceToken
    );
    assert.equal(badNote.status, 400);
    assert.ok((await badNote.json()).fields.reviewNote);

    const updateRes = await requestJson(
      `${baseUrl}/api/applications/${app1Id}/status`,
      'PATCH',
      { status: 'Accepted', reviewNote: 'Welcome aboard! Offer email sent.' },
      aliceToken
    );
    assert.equal(updateRes.status, 200);
    const updated = (await updateRes.json()).application;
    assert.equal(updated.status, 'Accepted');
    assert.equal(updated.reviewNote, 'Welcome aboard! Offer email sent.');
    assert.ok(updated.statusUpdatedAt);

    // Applicant sees status and employer review note.
    const bobApps = await (
      await requestJson(`${baseUrl}/api/applications`, 'GET', undefined, bobToken)
    ).json();
    assert.equal(bobApps.applications[0].status, 'Accepted');
    assert.equal(bobApps.applications[0].reviewNote, 'Welcome aboard! Offer email sent.');

    // Filter by status=Accepted
    const acceptedOnly = await (
      await requestJson(
        `${baseUrl}/api/poster/applications?status=Accepted`,
        'GET',
        undefined,
        aliceToken
      )
    ).json();
    assert.equal(acceptedOnly.applications.length, 1);
    assert.equal(acceptedOnly.applications[0].id, app1Id);

    // Filter by jobId=aliceJob2Id
    const job2Only = await (
      await requestJson(
        `${baseUrl}/api/poster/applications?jobId=${aliceJob2Id}`,
        'GET',
        undefined,
        aliceToken
      )
    ).json();
    assert.equal(job2Only.applications.length, 1);
    assert.equal(job2Only.applications[0].id, app2Id);
  });

  await t.test('enforces terminal state transition guards', async () => {
    // Bob cannot withdraw an already Accepted application.
    const withdrawAccepted = await requestJson(
      `${baseUrl}/api/applications/${app1Id}/status`,
      'PATCH',
      { status: 'Withdrawn' },
      bobToken
    );
    assert.equal(withdrawAccepted.status, 400);

    // Charlie withdraws their Submitted application.
    const withdrawSubmitted = await requestJson(
      `${baseUrl}/api/applications/${app2Id}/status`,
      'PATCH',
      { status: 'Withdrawn' },
      charlieToken
    );
    assert.equal(withdrawSubmitted.status, 200);

    // Poster cannot overwrite a Withdrawn application.
    const overwriteWithdrawn = await requestJson(
      `${baseUrl}/api/applications/${app2Id}/status`,
      'PATCH',
      { status: 'Interview', reviewNote: 'Should fail' },
      aliceToken
    );
    assert.equal(overwriteWithdrawn.status, 400);
    assert.match((await overwriteWithdrawn.json()).error, /withdrawn/i);
  });

  await t.test('serves UI containing Manage Applicants panel and filters', async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /id="poster-applications-section"/);
    assert.match(html, /id="poster-app-status-filter"/);
    assert.match(html, /id="poster-app-job-filter"/);
    assert.match(html, /id="poster-applications-list"/);
  });
});
