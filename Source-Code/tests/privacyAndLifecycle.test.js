'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const { createApp } = require('../src/server');
const { maskEmail, maskPhone, sanitizeForLog } = require('../src/privacy');

const TEST_SECRET = 'test-secret-key-for-jobora-privacy-life-32+chars';
const ADMIN_SEED = {
  name: 'Privacy Admin',
  email: 'priv.admin@jobora.example',
  phone: '+91 90000 00088',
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

test('Jobora Privacy Protection & Account Security Lifecycle', async (t) => {
  let app;
  let baseUrl;
  let adminToken;
  let seeker;
  let seekerToken;
  let poster;
  let posterToken;
  let otherUserToken;
  let jobId;

  before(async () => {
    app = createApp({
      dbPath: ':memory:',
      port: 0,
      rateLimitMax: 100,
      apiRateLimitMax: 200,
      maxFailedLogins: 3,
      lockoutDurationMs: 60 * 1000,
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

    seeker = (
      await (
        await requestJson(`${baseUrl}/api/auth/register`, 'POST', {
          name: 'Private Seeker',
          email: 'private.seeker@jobora.example',
          phone: '+91 98900 11122',
          password: 'SeekerPassword!1',
        })
      ).json()
    ).user;

    poster = (
      await (
        await requestJson(`${baseUrl}/api/auth/register`, 'POST', {
          name: 'Hiring Poster',
          email: 'hiring.poster@jobora.example',
          phone: '+91 98900 33344',
          password: 'PosterPassword!1',
        })
      ).json()
    ).user;

    await requestJson(`${baseUrl}/api/auth/register`, 'POST', {
      name: 'Other Viewer',
      email: 'other.viewer@jobora.example',
      phone: '+91 98900 55566',
      password: 'OtherPassword!1',
    });

    await requestJson(
      `${baseUrl}/api/admin/users/${poster.id}`,
      'PATCH',
      { role: 'poster' },
      adminToken
    );

    seekerToken = (
      await (
        await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
          email: seeker.email,
          password: 'SeekerPassword!1',
        })
      ).json()
    ).token;

    posterToken = (
      await (
        await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
          email: poster.email,
          password: 'PosterPassword!1',
        })
      ).json()
    ).token;

    otherUserToken = (
      await (
        await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
          email: 'other.viewer@jobora.example',
          password: 'OtherPassword!1',
        })
      ).json()
    ).token;

    jobId = (
      await (
        await requestJson(
          `${baseUrl}/api/jobs`,
          'POST',
          {
            title: 'Privacy Engineer',
            company: 'SafeData',
            category: 'Engineering',
            location: 'Remote',
            salary: 'INR 18L - 24L',
            contactEmail: 'jobs@safedata.example',
            description: 'Build strong privacy controls and data masking across services.',
          },
          posterToken
        )
      ).json()
    ).job.id;
  });

  after(async () => {
    await app.close();
  });

  await t.test('masking helpers and log sanitizer protect sensitive fields', () => {
    assert.equal(maskEmail('private.seeker@jobora.example'), 'pr***@jobora.example');
    assert.equal(maskPhone('+919890011122'), '+••••••••1122');

    const cleaned = sanitizeForLog({
      user: 'alice',
      password: 'SecretPassword!1',
      authorization: 'Bearer abc.def.ghi',
      note: 'token=supersecret123',
    });
    assert.equal(cleaned.password, '[REDACTED]');
    assert.equal(cleaned.authorization, '[REDACTED]');
    assert.equal(cleaned.note, 'token=[REDACTED]');
  });

  await t.test('enforces profileVisibility (employers/private) and shareContactOnApply masking', async () => {
    // Set profile to employers-only and disable sharing contact info on apply
    const upd = await requestJson(
      `${baseUrl}/api/profile`,
      'PATCH',
      {
        bio: 'Confidential bio',
        profileVisibility: 'employers',
        shareContactOnApply: false,
      },
      seekerToken
    );
    assert.equal(upd.status, 200);

    // Other regular user sees restricted profile (no bio, email, or phone)
    const otherView = await (
      await requestJson(`${baseUrl}/api/users/${seeker.id}/profile`, 'GET', undefined, otherUserToken)
    ).json();
    assert.equal(otherView.profile.isRestricted, true);
    assert.equal(otherView.profile.bio, undefined);
    assert.equal(otherView.profile.email, undefined);
    assert.equal(otherView.profile.phone, undefined);

    // Poster (employer role) sees bio but STILL never sees private email/phone
    const posterView = await (
      await requestJson(`${baseUrl}/api/users/${seeker.id}/profile`, 'GET', undefined, posterToken)
    ).json();
    assert.equal(posterView.profile.isRestricted, undefined);
    assert.equal(posterView.profile.bio, 'Confidential bio');
    assert.equal(posterView.profile.email, undefined);
    assert.equal(posterView.profile.phone, undefined);

    // Seeker applies to job -> poster sees masked email/phone with contactMasked=true
    assert.equal(
      (
        await requestJson(
          `${baseUrl}/api/jobs/${jobId}/apply`,
          'POST',
          { coverNote: 'Applying privately' },
          seekerToken
        )
      ).status,
      201
    );

    const applicants = await (
      await requestJson(`${baseUrl}/api/jobs/${jobId}/applications`, 'GET', undefined, posterToken)
    ).json();
    assert.equal(applicants.applicants[0].contactMasked, true);
    assert.match(applicants.applicants[0].email, /\*\*\*/);
    assert.match(applicants.applicants[0].phone, /•/);
    assert.ok(!applicants.applicants[0].email.includes('private.seeker'));

    // Same masking enforced in GET /api/poster/applications
    const posterApps = await (
      await requestJson(`${baseUrl}/api/poster/applications`, 'GET', undefined, posterToken)
    ).json();
    assert.equal(posterApps.applications[0].contactMasked, true);
    assert.match(posterApps.applications[0].email, /\*\*\*/);
  });

  await t.test('secure logout immediately revokes the logged-out JWT', async () => {
    const logoutRes = await requestJson(`${baseUrl}/api/auth/logout`, 'POST', undefined, otherUserToken);
    assert.equal(logoutRes.status, 200);

    const afterLogout = await requestJson(`${baseUrl}/api/auth/me`, 'GET', undefined, otherUserToken);
    assert.equal(afterLogout.status, 401);
    assert.equal((await afterLogout.json()).code, 'TOKEN_REVOKED');
  });

  await t.test('logout-all revokes every active session for the user', async () => {
    const secondLogin = await (
      await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
        email: 'other.viewer@jobora.example',
        password: 'OtherPassword!1',
      })
    ).json();
    const thirdLogin = await (
      await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
        email: 'other.viewer@jobora.example',
        password: 'OtherPassword!1',
      })
    ).json();

    assert.equal(
      (await requestJson(`${baseUrl}/api/auth/logout-all`, 'POST', undefined, secondLogin.token))
        .status,
      200
    );

    assert.equal(
      (await requestJson(`${baseUrl}/api/auth/me`, 'GET', undefined, secondLogin.token)).status,
      401
    );
    assert.equal(
      (await requestJson(`${baseUrl}/api/auth/me`, 'GET', undefined, thirdLogin.token)).status,
      401
    );
  });

  await t.test('locks account after repeated failed logins (423 Locked)', async () => {
    const email = 'other.viewer@jobora.example';
    const r1 = await requestJson(`${baseUrl}/api/auth/login`, 'POST', { email, password: 'Wrong!1' });
    const r2 = await requestJson(`${baseUrl}/api/auth/login`, 'POST', { email, password: 'Wrong!2' });
    const r3 = await requestJson(`${baseUrl}/api/auth/login`, 'POST', { email, password: 'Wrong!3' });
    assert.equal(r1.status, 401);
    assert.equal(r2.status, 401);
    assert.equal(r3.status, 423);
    assert.ok(r3.headers.get('retry-after'));

    // Even the right password is blocked while locked
    const lockedGood = await requestJson(`${baseUrl}/api/auth/login`, 'POST', {
      email,
      password: 'OtherPassword!1',
    });
    assert.equal(lockedGood.status, 423);
  });

  await t.test('account deletion requires valid password and cascades user data', async () => {
    const wrongPw = await requestJson(
      `${baseUrl}/api/auth/account`,
      'DELETE',
      { password: 'WrongPassword!1' },
      seekerToken
    );
    assert.equal(wrongPw.status, 401);

    const delRes = await requestJson(
      `${baseUrl}/api/auth/account`,
      'DELETE',
      { password: 'SeekerPassword!1' },
      seekerToken
    );
    assert.equal(delRes.status, 200);

    // Deleted user's JWT fails immediately
    assert.equal(
      (await requestJson(`${baseUrl}/api/auth/me`, 'GET', undefined, seekerToken)).status,
      401
    );
  });

  await t.test('serves UI with privacy controls, logout-all, and delete account form', async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /id="profile-visibility"/);
    assert.match(html, /id="profile-share-contact"/);
    assert.match(html, /id="logout-all-btn"/);
    assert.match(html, /id="delete-account-form"/);
  });
});
