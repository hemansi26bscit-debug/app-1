'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const { createApp } = require('../src/server');

const TEST_SECRET = 'test-secret-key-for-jobora-find-jobs-tests-32chars';

test('Jobora Find Jobs — search, category, and location filters', async (t) => {
  let app;
  let baseUrl;
  let token;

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
        name: 'Meera Iyer',
        email: 'meera@jobora.example',
        phone: '+91 98333 44455',
        password: 'MeeraPassword!1',
      }),
    });

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'meera@jobora.example',
        password: 'MeeraPassword!1',
      }),
    });
    token = (await loginRes.json()).token;
  });

  after(async () => {
    await app.close();
  });

  await t.test('returns location counts summing to total jobs', async () => {
    const res = await fetch(`${baseUrl}/api/jobs`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.ok(Array.isArray(body.locations));
    assert.ok(body.locations.length >= 5);

    const locSum = body.locations.reduce((acc, loc) => acc + loc.count, 0);
    assert.equal(locSum, body.jobs.length);
  });

  await t.test('filters jobs by location (case-insensitive)', async () => {
    const res = await fetch(
      `${baseUrl}/api/jobs?location=${encodeURIComponent('bengaluru, india')}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.jobs.length, 2);
    for (const job of body.jobs) {
      assert.equal(job.location, 'Bengaluru, India');
    }
  });

  await t.test('combines search query, category filter, and location filter', async () => {
    const res = await fetch(
      `${baseUrl}/api/dashboard?category=Engineering&location=${encodeURIComponent('Bengaluru, India')}&q=Frontend`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.summary.matchingJobsCount, 1);
    assert.equal(body.availableJobs[0].title, 'Frontend Developer');
    assert.equal(body.summary.locationsCount, body.locations.length);
  });

  await t.test('handles unknown location and SQL injection-like location safely', async () => {
    const unknown = await fetch(
      `${baseUrl}/api/jobs?location=${encodeURIComponent('Atlantis')}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    assert.equal(unknown.status, 200);
    assert.equal((await unknown.json()).jobs.length, 0);

    const sqli = await fetch(
      `${baseUrl}/api/jobs?location=${encodeURIComponent("' OR '1'='1")}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    assert.equal(sqli.status, 200);
    assert.equal((await sqli.json()).jobs.length, 0);
  });

  await t.test('newly posted job adds its new location dynamically to filter list', async () => {
    const postRes = await fetch(`${baseUrl}/api/jobs`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: 'Cloud Architect',
        company: 'DesertCloud',
        category: 'Engineering',
        location: 'Jaipur, India',
        salary: 'INR 20L - 28L',
        contactEmail: 'hiring@desertcloud.example',
        description:
          'Architect resilient multi-region cloud infrastructure and mentor backend teams.',
      }),
    });
    assert.equal(postRes.status, 201);

    const res = await fetch(
      `${baseUrl}/api/jobs?location=${encodeURIComponent('Jaipur, India')}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.jobs.length, 1);
    assert.equal(body.jobs[0].title, 'Cloud Architect');
    assert.ok(body.locations.some((loc) => loc.name === 'Jaipur, India' && loc.count === 1));
  });

  await t.test('serves UI with Find Jobs tab, category filter, and location filter', async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /id="tab-find-jobs"/);
    assert.match(html, /id="job-search-input"/);
    assert.match(html, /id="job-category-filter"/);
    assert.match(html, /id="job-location-filter"/);
  });
});
