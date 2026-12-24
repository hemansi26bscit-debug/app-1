'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const { createApp } = require('../src/server');

const TEST_SECRET = 'test-secret-key-for-jobora-applications-32+chars';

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

test('Jobora job details, applications, duplicate prevention & status tracking', async (t) => {
  let app;
  let baseUrl;
  let posterToken;
  let applicantToken;
  let outsiderToken;
  let postedJobId;
  let applicationId;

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
        name: 'Sonia Kapoor',
        email: 'sonia@jobora.example',
        phone: '+91 98111 10001',
        password: 'SoniaPassword!1',
      },
      {
        name: 'Rohan Das',
        email: 'rohan@jobora.example',
        phone: '+91 98111 10002',
        password: 'RohanPassword!1',
      },
      {
        name: 'Neha Roy',
        email: 'neha@jobora.example',
        phone: '+91 98111 10003',
        password: 'NehaPassword!1',
      },
    ]) {
      const reg = await requestJson(`${baseUrl}/api/auth/register`, 'POST', user);
      assert.equal(reg.status, 201);
    }

    posterToken = (
      await (
        await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
          email: 'sonia@jobora.example',
          password: 'SoniaPassword!1',
        })
      ).json()
    ).token;

    applicantToken = (
      await (
        await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
          email: 'rohan@jobora.example',
          password: 'RohanPassword!1',
        })
      ).json()
    ).token;

    outsiderToken = (
      await (
        await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
          email: 'neha@jobora.example',
          password: 'NehaPassword!1',
        })
      ).json()
    ).token;

    // Give poster a headline so job details displays it.
    await requestJson(
      `${baseUrl}/api/profile`,
      'PATCH',
      { headline: 'Engineering Manager' },
      posterToken
    );

    const postJob = await requestJson(
      `${baseUrl}/api/jobs`,
      'POST',
      {
        title: 'API Platform Engineer',
        company: 'ScaleGrid',
        category: 'Engineering',
        location: 'Bengaluru, India',
        salary: 'INR 18L - 25L',
        workMode: 'Hybrid',
        employmentType: 'Full-time',
        skills: 'Node.js, SQL, JWT',
        contactEmail: 'talent@scalegrid.example',
        contactPhone: '+91 98111 99999',
        description:
          'Build and maintain secure high-availability REST APIs for Jobora enterprise customers.',
      },
      posterToken
    );
    assert.equal(postJob.status, 201);
    postedJobId = (await postJob.json()).job.id;
  });

  after(async () => {
    await app.close();
  });

  await t.test('requires auth for apply, applications list, applicants, and status update', async () => {
    for (const [method, path] of [
      ['POST', `/api/jobs/${postedJobId}/apply`],
      ['GET', `/api/jobs/${postedJobId}/applications`],
      ['GET', '/api/applications'],
      ['PATCH', '/api/applications/1/status'],
    ]) {
      const res = await requestJson(`${baseUrl}${path}`, method);
      assert.equal(res.status, 401, `${method} ${path} should require auth`);
    }
  });

  await t.test('GET /api/jobs/:id returns full job details and poster information', async () => {
    const res = await requestJson(
      `${baseUrl}/api/jobs/${postedJobId}`,
      'GET',
      undefined,
      applicantToken
    );
    assert.equal(res.status, 200);
    const { job } = await res.json();
    assert.equal(job.title, 'API Platform Engineer');
    assert.equal(job.salaryRange, 'INR 18L - 25L');
    assert.equal(job.location, 'Bengaluru, India');
    assert.equal(job.poster.name, 'Sonia Kapoor');
    assert.equal(job.poster.headline, 'Engineering Manager');
    assert.equal(job.contactEmail, 'talent@scalegrid.example');
    assert.equal(job.contactPhone, '+919811199999');
    assert.equal(job.applicationsCount, 0);
    assert.equal(job.hasApplied, false);
    assert.equal(job.isOwner, false);
  });

  await t.test('blocks job poster from applying to their own listing (400)', async () => {
    const res = await requestJson(
      `${baseUrl}/api/jobs/${postedJobId}/apply`,
      'POST',
      { coverNote: 'Self apply attempt' },
      posterToken
    );
    assert.equal(res.status, 400);
    assert.match((await res.json()).error, /own job/i);
  });

  await t.test('rejects invalid cover note length with 400', async () => {
    const res = await requestJson(
      `${baseUrl}/api/jobs/${postedJobId}/apply`,
      'POST',
      { coverNote: 'x'.repeat(1001) },
      applicantToken
    );
    assert.equal(res.status, 400);
    assert.ok((await res.json()).fields.coverNote);
  });

  await t.test('applies cleanly and updates hasApplied and applicationsCount', async () => {
    const res = await requestJson(
      `${baseUrl}/api/jobs/${postedJobId}/apply`,
      'POST',
      { coverNote: 'Excited to contribute my Node.js and SQL experience!' },
      applicantToken
    );
    assert.equal(res.status, 201);
    const body = await res.json();
    assert.equal(body.application.status, 'Submitted');
    assert.equal(body.job.hasApplied, true);
    assert.equal(body.job.applicationsCount, 1);
    applicationId = body.application.id;
  });

  await t.test('prevents duplicate application to the same job (409 Conflict)', async () => {
    const dup = await requestJson(
      `${baseUrl}/api/jobs/${postedJobId}/apply`,
      'POST',
      { coverNote: 'Trying again' },
      applicantToken
    );
    assert.equal(dup.status, 409);
    assert.match((await dup.json()).error, /already applied/i);
  });

  await t.test('restricts applicants list to job poster only (403 for others)', async () => {
    const outsiderRes = await requestJson(
      `${baseUrl}/api/jobs/${postedJobId}/applications`,
      'GET',
      undefined,
      outsiderToken
    );
    assert.equal(outsiderRes.status, 403);

    const applicantRes = await requestJson(
      `${baseUrl}/api/jobs/${postedJobId}/applications`,
      'GET',
      undefined,
      applicantToken
    );
    assert.equal(applicantRes.status, 403);

    const posterRes = await requestJson(
      `${baseUrl}/api/jobs/${postedJobId}/applications`,
      'GET',
      undefined,
      posterToken
    );
    assert.equal(posterRes.status, 200);
    const body = await posterRes.json();
    assert.equal(body.applicants.length, 1);
    assert.equal(body.applicants[0].name, 'Rohan Das');
    assert.equal(body.applicants[0].status, 'Submitted');
  });

  await t.test('enforces role checks on application status tracking', async () => {
    // Applicant cannot self-accept.
    const selfAccept = await requestJson(
      `${baseUrl}/api/applications/${applicationId}/status`,
      'PATCH',
      { status: 'Accepted' },
      applicantToken
    );
    assert.equal(selfAccept.status, 403);

    // Outsider cannot modify status.
    const outsiderEdit = await requestJson(
      `${baseUrl}/api/applications/${applicationId}/status`,
      'PATCH',
      { status: 'Rejected' },
      outsiderToken
    );
    assert.equal(outsiderEdit.status, 403);

    // Invalid status rejected.
    const badStatus = await requestJson(
      `${baseUrl}/api/applications/${applicationId}/status`,
      'PATCH',
      { status: 'HiredForever' },
      posterToken
    );
    assert.equal(badStatus.status, 400);

    // Poster advances status to Interview.
    const advance = await requestJson(
      `${baseUrl}/api/applications/${applicationId}/status`,
      'PATCH',
      { status: 'Interview' },
      posterToken
    );
    assert.equal(advance.status, 200);
    assert.equal((await advance.json()).application.status, 'Interview');

    // Applicant sees updated status in My Applications.
    const myApps = await (
      await requestJson(`${baseUrl}/api/applications`, 'GET', undefined, applicantToken)
    ).json();
    assert.equal(myApps.applications.length, 1);
    assert.equal(myApps.applications[0].status, 'Interview');

    // Applicant can withdraw their own application.
    const withdraw = await requestJson(
      `${baseUrl}/api/applications/${applicationId}/status`,
      'PATCH',
      { status: 'Withdrawn' },
      applicantToken
    );
    assert.equal(withdraw.status, 200);
    assert.equal((await withdraw.json()).application.status, 'Withdrawn');

    // Poster cannot withdraw on behalf of applicant.
    const posterWithdraw = await requestJson(
      `${baseUrl}/api/applications/${applicationId}/status`,
      'PATCH',
      { status: 'Withdrawn' },
      posterToken
    );
    assert.equal(posterWithdraw.status, 403);
  });

  await t.test('serves UI containing Job Details page, Apply form, and Applications tab', async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /id="job-detail-view"/);
    assert.match(html, /id="detail-job-poster"/);
    assert.match(html, /id="apply-form"/);
    assert.match(html, /id="tab-applications"/);
    assert.match(html, /id="applications-view"/);
    assert.match(html, /id="job-applicants-section"/);
  });
});
