'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const { createApp } = require('../src/server');

const TEST_SECRET = 'test-secret-key-for-jobora-admin-tests-32+chars!';
const ADMIN_SEED = {
  name: 'Root Admin',
  email: 'admin@jobora.example',
  phone: '+91 90000 00001',
  password: 'AdminPassword!1',
};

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

test('Jobora Admin Dashboard — RBAC, user/job/report management', async (t) => {
  let app;
  let baseUrl;
  let adminToken;
  let adminUserId;
  let userToken;
  let regularUser;
  let userJobId;
  let reportId;

  before(async () => {
    app = createApp({
      dbPath: ':memory:',
      port: 0,
      rateLimitMax: 100,
      jwtSecret: TEST_SECRET,
      jwtExpiresInSec: 3600,
      adminSeed: ADMIN_SEED,
    });
    await app.adminSeedReady;
    await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${app.server.address().port}`;

    const adminLogin = await (
      await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
        email: ADMIN_SEED.email,
        password: ADMIN_SEED.password,
      })
    ).json();
    adminToken = adminLogin.token;
    adminUserId = adminLogin.user.id;
    assert.equal(adminLogin.user.role, 'admin');

    // Attempt privilege escalation during registration.
    const reg = await requestJson(`${baseUrl}/api/auth/register`, 'POST', {
      name: 'Regular User',
      email: 'user@jobora.example',
      phone: '+91 98600 10001',
      password: 'UserPassword!1',
      role: 'admin',
    });
    assert.equal(reg.status, 201);
    regularUser = (await reg.json()).user;
    assert.equal(regularUser.role, 'user');

    userToken = (
      await (
        await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
          email: regularUser.email,
          password: 'UserPassword!1',
        })
      ).json()
    ).token;

    userJobId = (
      await (
        await requestJson(
          `${baseUrl}/api/jobs`,
          'POST',
          {
            title: 'Suspicious Listing',
            company: 'TestCorp',
            category: 'Other',
            location: 'Remote',
            salary: 'INR 5L - 8L',
            contactEmail: 'jobs@testcorp.example',
            description: 'Job listing created to test reporting and admin moderation.',
          },
          userToken
        )
      ).json()
    ).job.id;
  });

  after(async () => {
    await app.close();
  });

  await t.test('blocks unauthenticated (401) and non-admin users (403) from all admin endpoints', async () => {
    for (const [method, path] of [
      ['GET', '/api/admin/overview'],
      ['GET', '/api/admin/users'],
      ['PATCH', `/api/admin/users/${regularUser.id}`],
      ['GET', '/api/admin/jobs'],
      ['PATCH', `/api/admin/jobs/${userJobId}`],
      ['DELETE', `/api/admin/jobs/${userJobId}`],
      ['GET', '/api/admin/reports'],
      ['PATCH', '/api/admin/reports/1'],
    ]) {
      assert.equal((await requestJson(`${baseUrl}${path}`, method)).status, 401);
      assert.equal(
        (await requestJson(`${baseUrl}${path}`, method, undefined, userToken)).status,
        403,
        `Regular user must receive 403 on ${method} ${path}`
      );
    }
  });

  await t.test('admin views overview and users list without leaking password hashes', async () => {
    const ov = await (
      await requestJson(`${baseUrl}/api/admin/overview`, 'GET', undefined, adminToken)
    ).json();
    assert.equal(ov.users.total, 2);
    assert.equal(ov.users.admins, 1);
    assert.equal(ov.jobs.total, 11);

    const users = await (
      await requestJson(`${baseUrl}/api/admin/users`, 'GET', undefined, adminToken)
    ).json();
    assert.equal(users.users.length, 2);
    for (const u of users.users) {
      assert.equal(u.password_hash, undefined);
      assert.equal(u.password, undefined);
    }
  });

  await t.test('prevents admin self-suspension and self-demotion (400)', async () => {
    assert.equal(
      (
        await requestJson(
          `${baseUrl}/api/admin/users/${adminUserId}`,
          'PATCH',
          { isSuspended: true },
          adminToken
        )
      ).status,
      400
    );
    assert.equal(
      (
        await requestJson(
          `${baseUrl}/api/admin/users/${adminUserId}`,
          'PATCH',
          { role: 'user' },
          adminToken
        )
      ).status,
      400
    );
  });

  await t.test('suspending a user immediately blocks active JWT and new login (403)', async () => {
    const suspendRes = await requestJson(
      `${baseUrl}/api/admin/users/${regularUser.id}`,
      'PATCH',
      { isSuspended: true },
      adminToken
    );
    assert.equal(suspendRes.status, 200);
    assert.equal((await suspendRes.json()).user.isSuspended, true);

    assert.equal(
      (await requestJson(`${baseUrl}/api/auth/me`, 'GET', undefined, userToken)).status,
      403
    );
    assert.equal(
      (
        await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
          email: regularUser.email,
          password: 'UserPassword!1',
        })
      ).status,
      403
    );

    // Unsuspend restores access
    const unsuspendRes = await requestJson(
      `${baseUrl}/api/admin/users/${regularUser.id}`,
      'PATCH',
      { isSuspended: false },
      adminToken
    );
    assert.equal(unsuspendRes.status, 200);
    assert.equal(
      (await requestJson(`${baseUrl}/api/auth/me`, 'GET', undefined, userToken)).status,
      200
    );
  });

  await t.test('demoting an admin immediately revokes admin access even with existing JWT', async () => {
    // Promote regularUser to admin
    assert.equal(
      (
        await requestJson(
          `${baseUrl}/api/admin/users/${regularUser.id}`,
          'PATCH',
          { role: 'admin' },
          adminToken
        )
      ).status,
      200
    );
    assert.equal(
      (await requestJson(`${baseUrl}/api/admin/overview`, 'GET', undefined, userToken)).status,
      200
    );

    // Demote back to user -> immediate 403
    assert.equal(
      (
        await requestJson(
          `${baseUrl}/api/admin/users/${regularUser.id}`,
          'PATCH',
          { role: 'user' },
          adminToken
        )
      ).status,
      200
    );
    assert.equal(
      (await requestJson(`${baseUrl}/api/admin/overview`, 'GET', undefined, userToken)).status,
      403
    );
  });

  await t.test('regular user reports a job and admin reviews/resolves it and moderates the job', async () => {
    const reportRes = await requestJson(
      `${baseUrl}/api/reports`,
      'POST',
      {
        targetType: 'job',
        targetId: userJobId,
        reason: 'This listing looks like spam and lacks clear duties.',
      },
      userToken
    );
    assert.equal(reportRes.status, 201);
    reportId = (await reportRes.json()).report.id;

    const listRes = await (
      await requestJson(`${baseUrl}/api/admin/reports?status=Open`, 'GET', undefined, adminToken)
    ).json();
    assert.equal(listRes.reports.length, 1);
    assert.equal(listRes.reports[0].id, reportId);

    const resolveRes = await requestJson(
      `${baseUrl}/api/admin/reports/${reportId}`,
      'PATCH',
      { status: 'Resolved', resolutionNote: 'Listing removed after review.' },
      adminToken
    );
    assert.equal(resolveRes.status, 200);
    assert.equal((await resolveRes.json()).report.status, 'Resolved');

    // Admin moderates & deletes the reported job
    const modRes = await requestJson(
      `${baseUrl}/api/admin/jobs/${userJobId}`,
      'PATCH',
      { status: 'Completed' },
      adminToken
    );
    assert.equal(modRes.status, 200);
    assert.equal((await modRes.json()).job.status, 'Completed');

    const delRes = await requestJson(
      `${baseUrl}/api/admin/jobs/${userJobId}`,
      'DELETE',
      undefined,
      adminToken
    );
    assert.equal(delRes.status, 200);
  });

  await t.test('serves UI containing Admin button, Admin Dashboard, and Report job button', async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /id="admin-btn"/);
    assert.match(html, /id="admin-view"/);
    assert.match(html, /id="admin-users-list"/);
    assert.match(html, /id="admin-jobs-list"/);
    assert.match(html, /id="admin-reports-list"/);
    assert.match(html, /id="report-job-btn"/);
  });
});
