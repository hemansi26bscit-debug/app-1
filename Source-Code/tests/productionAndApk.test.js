'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const { createApp } = require('../src/server');
const { loadConfig, validateProductionConfig } = require('../src/config');

const ROOT = path.resolve(__dirname, '..');

test('Jobora production config & Android APK readiness', async (t) => {
  let app;
  let baseUrl;

  before(async () => {
    app = createApp({
      dbPath: ':memory:',
      port: 0,
      jwtSecret: 'prod-ready-test-secret-for-jobora-32+characters!!',
      adminSeed: null,
    });
    await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${app.server.address().port}`;
  });

  after(async () => {
    await app.close();
  });

  await t.test('GET /api/health reports ok and version 1.0.0', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.service, 'jobora-api');
    assert.equal(body.version, '1.0.0');
  });

  await t.test('serves web manifest with proper MIME type', async () => {
    const res = await fetch(`${baseUrl}/manifest.webmanifest`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') || '', /application\/manifest\+json/i);
    const manifest = await res.json();
    assert.equal(manifest.name, 'Jobora');
    assert.equal(manifest.start_url, '/');
  });

  await t.test('validateProductionConfig catches insecure production settings', () => {
    const badCfg = loadConfig({
      nodeEnv: 'production',
      dbPath: ':memory:',
      jwtSecret: 'short',
      exposeResetToken: true,
      allowedOrigins: ['*'],
    });
    const issues = validateProductionConfig(badCfg);
    assert.ok(issues.some((i) => /JWT_SECRET/.test(i)));
    assert.ok(issues.some((i) => /DEV_EXPOSE_RESET_TOKEN/.test(i)));
    assert.ok(issues.some((i) => /DB_PATH/.test(i)));
    assert.ok(issues.some((i) => /ALLOWED_ORIGINS/.test(i)));

    const goodCfg = loadConfig({
      nodeEnv: 'production',
      dbPath: path.join(ROOT, 'data', 'jobora.sqlite'),
      jwtSecret: 'a-very-strong-production-secret-at-least-32-chars',
      exposeResetToken: false,
      allowedOrigins: ['https://jobora.example'],
    });
    assert.equal(validateProductionConfig(goodCfg).length, 0);
  });

  await t.test('Android manifest and network security config enforce HTTPS and disable backup', () => {
    const manifest = fs.readFileSync(
      path.join(ROOT, 'android', 'app', 'src', 'main', 'AndroidManifest.xml'),
      'utf8'
    );
    assert.match(manifest, /package="com\.jobora\.app"/);
    assert.match(manifest, /android:allowBackup="false"/);
    assert.match(manifest, /android:usesCleartextTraffic="false"/);
    assert.match(manifest, /android:networkSecurityConfig="@xml\/network_security_config"/);

    const netConfig = fs.readFileSync(
      path.join(ROOT, 'android', 'app', 'src', 'main', 'res', 'xml', 'network_security_config.xml'),
      'utf8'
    );
    assert.match(netConfig, /base-config cleartextTrafficPermitted="false"/);
    assert.match(netConfig, /10\.0\.2\.2/);

    const mainJava = fs.readFileSync(
      path.join(ROOT, 'android', 'app', 'src', 'main', 'java', 'com', 'jobora', 'app', 'MainActivity.java'),
      'utf8'
    );
    assert.match(mainJava, /setAllowFileAccess\(false\)/);
    assert.match(mainJava, /setAllowUniversalAccessFromFileURLs\(false\)/);
    assert.match(mainJava, /MIXED_CONTENT_NEVER_ALLOW/);
    assert.match(mainJava, /setWebContentsDebuggingEnabled\(false\)/);
  });
});
