'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const { createApp } = require('../src/server');

const TEST_SECRET = 'test-secret-key-for-jobora-rbac-tests-32+chars!!';
const ADMIN_SEED = {
  name: 'RBAC Admin',
  email: 'rbac.admin@jobora.example',
  phone: '+91 90000 00099',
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

test('Jobora Role-Based Access Control (users, posters, jobs, admins)', async (t) => {
  let app;
  let baseUrl;
  let adminToken;
  let userToken;
  let posterToken;
  let secondPosterToken;
  let posterUser;
  let secondPosterUser;
  let posterJobId;
  let seededJobId;
  let applicationId;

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

    adminToken = (
      await (
        await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
          email: ADMIN_SEED.email,
          password: ADMIN_SEED.password,
        })
      ).json()
    ).token;

    // Self-registration attempts for admin/poster MUST always default to 'user'.
    const regUser = await requestJson(`${baseUrl}/api/auth/register`, 'POST', {
      name: 'Seeker User',
      email: 'seeker@jobora.example',
      phone: '+91 98711 10001',
      password: 'UserPassword!1',
      role: 'admin',
    });
    assert.equal(regUser.status, 201);
    assert.equal((await regUser.json()).user.role, 'user');

    const regPoster = await requestJson(`${baseUrl}/api/auth/register`, 'POST', {
      name: 'Primary Poster',
      email: 'poster1@jobora.example',
      phone: '+91 98711 10002',
      password: 'PosterPassword!1',
      role: 'poster',
    });
    assert.equal(regPoster.status, 201);
    posterUser = (await regPoster.json()).user;
    assert.equal(posterUser.role, 'user');

    const regPoster2 = await requestJson(`${baseUrl}/api/auth/register`, 'POST', {
      name: 'Second Poster',
      email: 'poster2@jobora.example',
      phone: '+91 98711 10003',
      password: 'PosterPassword!2',
    });
    assert.equal(regPoster2.status, 201);
    secondPosterUser = (await regPoster2.json()).user;

    // Admin promotes both poster accounts to 'poster' role.
    assert.equal(
      (
        await requestJson(
          `${baseUrl}/api/admin/users/${posterUser.id}`,
          'PATCH',
          { role: 'poster' },
          adminToken
        )
      ).status,
      200
    );
    assert.equal(
      (
        await requestJson(
          `${baseUrl}/api/admin/users/${secondPosterUser.id}`,
          'PATCH',
          { role: 'poster' },
          adminToken
        )
      ).status,
      200
    );

    userToken = (
      await (
        await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
          email: 'seeker@jobora.example',
          password: 'UserPassword!1',
        })
      ).json()
    ).token;

    posterToken = (
      await (
        await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
          email: 'poster1@jobora.example',
          password: 'PosterPassword!1',
        })
      ).json()
    ).token;

    secondPosterToken = (
      await (
        await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
          email: 'poster2@jobora.example',
          password: 'PosterPassword!2',
        })
      ).json()
    ).token;

    const dash = await (
      await requestJson(`${baseUrl}/api/dashboard`, 'GET', undefined, userToken)
    ).json();
    seededJobId = dash.availableJobs[0].id;
  });

  after(async () => {
    await app.close();
  });

  await t.test('GET /api/auth/permissions returns server-enforced permissions per role', async () => {
    assert.equal((await requestJson(`${baseUrl}/api/auth/permissions`, 'GET')).status, 401);

    const userPerms = await (
      await requestJson(`${baseUrl}/api/auth/permissions`, 'GET', undefined, userToken)
    ).json();
    assert.equal(userPerms.role, 'user');
    assert.ok(userPerms.permissions.includes('application:create'));
    assert.ok(!userPerms.permissions.includes('admin:overview'));

    const posterPerms = await (
      await requestJson(`${baseUrl}/api/auth/permissions`, 'GET', undefined, posterToken)
    ).json();
    assert.equal(posterPerms.role, 'poster');
    assert.ok(posterPerms.permissions.includes('job:create'));
    assert.ok(posterPerms.permissions.includes('poster:applications:read'));
    assert.ok(!posterPerms.permissions.includes('application:create'));
    assert.ok(!posterPerms.permissions.includes('admin:overview'));

    const adminPerms = await (
      await requestJson(`${baseUrl}/api/auth/permissions`, 'GET', undefined, adminToken)
    ).json();
    assert.equal(adminPerms.role, 'admin');
    assert.ok(adminPerms.permissions.includes('admin:rbac:read'));
    assert.ok(adminPerms.permissions.includes('admin:users:write'));
  });

  await t.test('dedicated poster role can manage own jobs but cannot apply or access admin APIs', async () => {
    const createRes = await requestJson(
      `${baseUrl}/api/jobs`,
      'POST',
      {
        title: 'RBAC Backend Specialist',
        company: 'PolicyCorp',
        category: 'Engineering',
        location: 'Bengaluru, India',
        salary: 'INR 20L - 30L',
        contactEmail: 'jobs@policycorp.example',
        description: 'Implement granular role-based access control and audit trails.',
      },
      posterToken
    );
    assert.equal(createRes.status, 201);
    posterJobId = (await createRes.json()).job.id;

    // Poster CANNOT submit job applications (role separation).
    const applyAttempt = await requestJson(
      `${baseUrl}/api/jobs/${seededJobId}/apply`,
      'POST',
      { coverNote: 'Poster trying to apply' },
      posterToken
    );
    assert.equal(applyAttempt.status, 403);
    const applyBody = await applyAttempt.json();
    assert.equal(applyBody.code, 'PERMISSION_DENIED');
    assert.equal(applyBody.requiredPermission, 'application:create');

    // Poster CANNOT access seeker-only /api/applications.
    assert.equal(
      (await requestJson(`${baseUrl}/api/applications`, 'GET', undefined, posterToken)).status,
      403
    );

    // Poster CANNOT access admin routes.
    assert.equal(
      (await requestJson(`${baseUrl}/api/admin/overview`, 'GET', undefined, posterToken)).status,
      403
    );
    assert.equal(
      (await requestJson(`${baseUrl}/api/admin/rbac`, 'GET', undefined, posterToken)).status,
      403
    );
  });

  await t.test('enforces cross-poster job ownership isolation (403)', async () => {
    assert.equal(
      (
        await requestJson(
          `${baseUrl}/api/jobs/${posterJobId}`,
          'PUT',
          { title: 'Tampered Title' },
          secondPosterToken
        )
      ).status,
      403
    );
    assert.equal(
      (
        await requestJson(
          `${baseUrl}/api/jobs/${posterJobId}/status`,
          'PATCH',
          { status: 'Assigned' },
          secondPosterToken
        )
      ).status,
      403
    );
    assert.equal(
      (
        await requestJson(
          `${baseUrl}/api/jobs/${posterJobId}`,
          'DELETE',
          undefined,
          secondPosterToken
        )
      ).status,
      403
    );
    assert.equal(
      (
        await requestJson(
          `${baseUrl}/api/jobs/${posterJobId}/applications`,
          'GET',
          undefined,
          secondPosterToken
        )
      ).status,
      403
    );
  });

  await t.test('user applies, poster reviews, admin audits RBAC matrix and denied attempts', async () => {
    const applyRes = await requestJson(
      `${baseUrl}/api/jobs/${posterJobId}/apply`,
      'POST',
      { coverNote: 'Strong RBAC experience' },
      userToken
    );
    assert.equal(applyRes.status, 201);
    applicationId = (await applyRes.json()).application.id;

    // Second poster cannot tamper with primary poster's applicant status.
    assert.equal(
      (
        await requestJson(
          `${baseUrl}/api/applications/${applicationId}/status`,
          'PATCH',
          { status: 'Rejected' },
          secondPosterToken
        )
      ).status,
      403
    );

    // Admin overview tracks exact counts including posters.
    const overview = await (
      await requestJson(`${baseUrl}/api/admin/overview`, 'GET', undefined, adminToken)
    ).json();
    assert.equal(overview.users.total, 4);
    assert.equal(overview.users.standard, 1);
    assert.equal(overview.users.posters, 2);
    assert.equal(overview.users.admins, 1);

    // Non-admins blocked from /api/admin/rbac.
    assert.equal((await requestJson(`${baseUrl}/api/admin/rbac`, 'GET')).status, 401);
    assert.equal(
      (await requestJson(`${baseUrl}/api/admin/rbac`, 'GET', undefined, userToken)).status,
      403
    );

    // Admin reads RBAC matrix & security audit logs capturing denied 403s and role promotions.
    const rbacRes = await requestJson(`${baseUrl}/api/admin/rbac`, 'GET', undefined, adminToken);
    assert.equal(rbacRes.status, 200);
    const rbacBody = await rbacRes.json();
    assert.deepEqual(rbacBody.matrix.roles, ['user', 'poster', 'admin']);
    assert.ok(rbacBody.auditLogs.length > 0);
    assert.ok(rbacBody.auditLogs.some((l) => l.outcome === 'DENIED' && l.action === 'application:create'));
    assert.ok(rbacBody.auditLogs.some((l) => l.outcome === 'ALLOWED' && l.action === 'admin:users:write'));
  });

  await t.test('serves UI containing RBAC policy & audit logs section', async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /id="admin-rbac-matrix"/);
    assert.match(html, /id="admin-audit-logs"/);
    assert.match(html, /id="admin-role-breakdown"/);
  });
});
