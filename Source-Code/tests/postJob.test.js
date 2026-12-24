'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const { createApp } = require('../src/server');

const TEST_SECRET = 'test-secret-key-for-jobora-post-job-tests-32chars';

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

test('Jobora job posting & ownership', async (t) => {
  let app;
  let baseUrl;
  let aliceToken;
  let bobToken;
  let createdJobId;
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

    await requestJson(`${baseUrl}/api/auth/register`, 'POST', {
      name: 'Alice Recruiter',
      email: 'alice.hr@jobora.example',
      phone: '+91 98100 11111',
      password: 'AlicePassword!1',
    });
    await requestJson(`${baseUrl}/api/auth/register`, 'POST', {
      name: 'Bob Recruiter',
      email: 'bob.hr@jobora.example',
      phone: '+91 98100 22222',
      password: 'BobPassword!2',
    });

    aliceToken = (
      await (
        await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
          email: 'alice.hr@jobora.example',
          password: 'AlicePassword!1',
        })
      ).json()
    ).token;

    bobToken = (
      await (
        await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
          email: 'bob.hr@jobora.example',
          password: 'BobPassword!2',
        })
      ).json()
    ).token;

    const dash = await (
      await requestJson(`${baseUrl}/api/dashboard`, 'GET', undefined, aliceToken)
    ).json();
    seededJobId = dash.availableJobs[0].id;
  });

  after(async () => {
    await app.close();
  });

  await t.test('requires authentication to post or delete jobs', async () => {
    const r1 = await requestJson(`${baseUrl}/api/jobs`, 'POST', { title: 'Test Job' });
    assert.equal(r1.status, 401);

    const r2 = await requestJson(`${baseUrl}/api/jobs/${seededJobId}`, 'DELETE');
    assert.equal(r2.status, 401);
  });

  await t.test('posts a valid job and exposes it in dashboard and job details', async () => {
    const res = await requestJson(
      `${baseUrl}/api/jobs`,
      'POST',
      {
        title: 'Security Engineer',
        company: 'ShieldCorp',
        category: 'Engineering',
        location: 'Bengaluru, India',
        salary: 'INR 16L - 22L',
        workMode: 'Remote',
        employmentType: 'Full-time',
        experienceLevel: '2-4 years',
        skills: 'AppSec, Node.js, Threat Modeling',
        contactEmail: 'JOBS@ShieldCorp.Example',
        contactPhone: '+91 (98765) 12345',
        description:
          'Protect Jobora APIs, run security reviews, and harden authentication and authorization pipelines.',
      },
      aliceToken
    );

    assert.equal(res.status, 201);
    const body = await res.json();
    assert.equal(body.job.title, 'Security Engineer');
    assert.equal(body.job.company, 'ShieldCorp');
    assert.equal(body.job.contactEmail, 'jobs@shieldcorp.example');
    assert.equal(body.job.contactPhone, '+919876512345');
    assert.equal(body.job.isOwner, true);
    createdJobId = body.job.id;

    const dash = await (
      await requestJson(`${baseUrl}/api/dashboard`, 'GET', undefined, aliceToken)
    ).json();
    assert.equal(dash.summary.totalJobs, 11);
    assert.equal(dash.recentJobs[0].id, createdJobId);

    const detail = await (
      await requestJson(`${baseUrl}/api/jobs/${createdJobId}`, 'GET', undefined, bobToken)
    ).json();
    assert.equal(detail.job.contactEmail, 'jobs@shieldcorp.example');
    assert.equal(detail.job.contactPhone, '+919876512345');
    assert.equal(detail.job.isOwner, false);
  });

  await t.test('rejects invalid or missing job fields with 400 and field errors', async () => {
    const res = await requestJson(
      `${baseUrl}/api/jobs`,
      'POST',
      {
        title: 'Hi',
        category: 'InvalidCat',
        location: '',
        salary: 'x',
        contactEmail: 'not-an-email',
        contactPhone: '123',
        description: 'Too short',
      },
      aliceToken
    );

    assert.equal(res.status, 400);
    const body = await res.json();
    assert.ok(body.fields.title);
    assert.ok(body.fields.category);
    assert.ok(body.fields.location);
    assert.ok(body.fields.salary);
    assert.ok(body.fields.contactEmail);
    assert.ok(body.fields.contactPhone);
    assert.ok(body.fields.description);
  });

  await t.test('rejects duplicate (title, company) job listing with 409', async () => {
    const res = await requestJson(
      `${baseUrl}/api/jobs`,
      'POST',
      {
        title: 'Security Engineer',
        company: 'ShieldCorp',
        category: 'Engineering',
        location: 'Bengaluru, India',
        salary: 'INR 16L - 22L',
        contactEmail: 'jobs@shieldcorp.example',
        description:
          'Duplicate job listing attempting to reuse the same title and company.',
      },
      bobToken
    );
    assert.equal(res.status, 409);
    assert.ok((await res.json()).fields.title);
  });

  await t.test('prevents non-owners and regular users from deleting others or seeded jobs', async () => {
    const bobDeleteAlice = await requestJson(
      `${baseUrl}/api/jobs/${createdJobId}`,
      'DELETE',
      undefined,
      bobToken
    );
    assert.equal(bobDeleteAlice.status, 403);

    const aliceDeleteSeeded = await requestJson(
      `${baseUrl}/api/jobs/${seededJobId}`,
      'DELETE',
      undefined,
      aliceToken
    );
    assert.equal(aliceDeleteSeeded.status, 403);

    const aliceDeleteOwn = await requestJson(
      `${baseUrl}/api/jobs/${createdJobId}`,
      'DELETE',
      undefined,
      aliceToken
    );
    assert.equal(aliceDeleteOwn.status, 200);

    const checkGone = await requestJson(
      `${baseUrl}/api/jobs/${createdJobId}`,
      'GET',
      undefined,
      aliceToken
    );
    assert.equal(checkGone.status, 404);
  });

  await t.test('serves UI containing Post a Job tab and form', async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /id="tab-post-job"/);
    assert.match(html, /id="post-job-form"/);
    assert.match(html, /id="job-contact-email"/);
  });
});
