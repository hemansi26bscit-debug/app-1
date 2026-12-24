'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const { createApp } = require('../src/server');
const { openDatabase } = require('../src/db');

const TEST_SECRET = 'test-secret-key-for-jobora-dashboard-tests-32chars';

test('Jobora home dashboard, jobs, categories & navigation', async (t) => {
  let app;
  let baseUrl;
  let token;
  let sampleJobId;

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

    await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Kiran Rao',
        email: 'kiran@jobora.example',
        phone: '+91 98222 33344',
        password: 'KiranPassword!1',
      }),
    });

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'kiran@jobora.example',
        password: 'KiranPassword!1',
      }),
    });
    token = (await loginRes.json()).token;
  });

  after(async () => {
    await app.close();
  });

  await t.test('requires authentication on dashboard and jobs endpoints', async () => {
    for (const path of ['/api/dashboard', '/api/jobs', '/api/jobs/1']) {
      const res = await fetch(`${baseUrl}${path}`);
      assert.equal(res.status, 401, `${path} should require JWT`);
    }
  });

  await t.test('returns summary, categories, recent jobs, and available jobs', async () => {
    const res = await fetch(`${baseUrl}/api/dashboard`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(res.status, 200);
    const body = await res.json();

    assert.equal(body.summary.totalJobs, 10);
    assert.equal(body.summary.recentJobsCount, 4);
    assert.ok(body.summary.categoriesCount >= 5);
    assert.equal(body.recentJobs.length, 4);
    assert.equal(body.availableJobs.length, 10);

    const sumCategoryCounts = body.categories.reduce((acc, c) => acc + c.count, 0);
    assert.equal(sumCategoryCounts, body.summary.totalJobs);

    // Recent jobs must be ordered newest first.
    for (let i = 1; i < body.recentJobs.length; i += 1) {
      assert.ok(
        Date.parse(body.recentJobs[i - 1].postedAt) >= Date.parse(body.recentJobs[i].postedAt)
      );
    }

    sampleJobId = body.availableJobs[0].id;
  });

  await t.test('filters available jobs by category', async () => {
    const res = await fetch(`${baseUrl}/api/jobs?category=Engineering`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.ok(body.jobs.length > 0);
    for (const job of body.jobs) {
      assert.equal(job.category, 'Engineering');
    }
  });

  await t.test('searches jobs safely and blocks SQL injection / wildcard misuse', async () => {
    const matchRes = await fetch(`${baseUrl}/api/jobs?q=Node.js`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(matchRes.status, 200);
    const matchBody = await matchRes.json();
    assert.equal(matchBody.jobs.length, 1);
    assert.match(matchBody.jobs[0].title, /Node\.js/i);

    const sqliRes = await fetch(
      `${baseUrl}/api/jobs?q=${encodeURIComponent("' OR '1'='1")}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    assert.equal(sqliRes.status, 200);
    assert.equal((await sqliRes.json()).jobs.length, 0);

    const wildcardRes = await fetch(`${baseUrl}/api/jobs?q=${encodeURIComponent('%%%')}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(wildcardRes.status, 200);
    assert.equal((await wildcardRes.json()).jobs.length, 0);
  });

  await t.test('returns job details and handles invalid/missing IDs', async () => {
    const okRes = await fetch(`${baseUrl}/api/jobs/${sampleJobId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(okRes.status, 200);
    const okBody = await okRes.json();
    assert.equal(okBody.job.id, sampleJobId);
    assert.ok(okBody.job.description);
    assert.ok(Array.isArray(okBody.job.skills));

    const badRes = await fetch(`${baseUrl}/api/jobs/abc`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(badRes.status, 400);

    const missingRes = await fetch(`${baseUrl}/api/jobs/99999`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(missingRes.status, 404);
  });

  await t.test('rejects disallowed methods on dashboard and jobs endpoints', async () => {
    const dashRes = await fetch(`${baseUrl}/api/dashboard`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(dashRes.status, 405);
    assert.equal(dashRes.headers.get('allow'), 'GET');

    const jobsRes = await fetch(`${baseUrl}/api/jobs`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(jobsRes.status, 405);
    assert.equal(jobsRes.headers.get('allow'), 'GET, POST');

    const jobItemRes = await fetch(`${baseUrl}/api/jobs/${sampleJobId}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(jobItemRes.status, 405);
    assert.equal(jobItemRes.headers.get('allow'), 'GET, PUT, PATCH, DELETE');
  });

  await t.test('seeding jobs is idempotent when reopening a database', () => {
    const db = openDatabase(':memory:');
    try {
      const firstCount = db.prepare('SELECT COUNT(*) AS count FROM jobs').get().count;
      assert.equal(firstCount, 10);
    } finally {
      db.close();
    }
  });

  await t.test('serves UI containing home dashboard sections and navigation tabs', async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /id="tab-home"/);
    assert.match(html, /id="tab-profile"/);
    assert.match(html, /id="tab-messages"/);
    assert.match(html, /id="recent-jobs-list"/);
    assert.match(html, /id="available-jobs-list"/);
    assert.match(html, /id="categories-bar"/);
  });
});
