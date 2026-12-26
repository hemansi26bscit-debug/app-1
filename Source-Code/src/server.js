'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const { loadConfig, validateProductionConfig } = require('./config');
const { openDatabase } = require('./db');
const { createAuthService } = require('./authService');
const { createProfileService } = require('./profileService');
const { createNotificationService } = require('./notificationService');
const { createMessagingService } = require('./messagingService');
const { createAdminService } = require('./adminService');
const { createJobService } = require('./jobService');
const {
  hasPermission,
  getEffectivePermissions,
  getRbacMatrix,
  createAuditLogger,
} = require('./rbac');
const {
  applySecurityHeaders,
  evaluateCors,
  createRateLimiter,
  readJsonBody,
} = require('./security');
const { extractBearerToken, verifyJwt } = require('./jwt');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function sendJson(res, statusCode, body) {
  const payload = JSON.stringify(body);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'Cache-Control': 'no-store',
  });
  res.end(payload);
}

function getClientIp(req) {
  return req.socket?.remoteAddress || 'unknown';
}

const FORBIDDEN_STATIC_PATTERN = /(?:^|\/)\.|(?:\.(?:sqlite|db|env|log|bak|key|pem|map))$/i;

function serveStatic(res, publicDir, requestPathname) {
  const decoded = (() => {
    try {
      return decodeURIComponent(requestPathname);
    } catch {
      return null;
    }
  })();

  if (decoded === null || decoded.includes('\0')) {
    sendJson(res, 400, { error: 'Invalid request path.' });
    return;
  }

  if (FORBIDDEN_STATIC_PATTERN.test(decoded)) {
    sendJson(res, 403, { error: 'Forbidden.' });
    return;
  }

  const relativePath = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
  const resolvedRoot = path.resolve(publicDir);
  const filePath = path.resolve(resolvedRoot, relativePath);

  if (!filePath.startsWith(resolvedRoot + path.sep) && filePath !== resolvedRoot) {
    sendJson(res, 403, { error: 'Forbidden.' });
    return;
  }

  fs.stat(filePath, (statErr, stats) => {
    if (statErr || !stats.isFile()) {
      sendJson(res, 404, { error: 'Not found.' });
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stats.size,
      'Cache-Control': ext === '.html' ? 'no-store' : 'public, max-age=300',
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

function createApp(overrides = {}) {
  const config = loadConfig(overrides);
  const db = openDatabase(config.dbPath);
  const jwtConfig = {
    secret: config.jwtSecret,
    expiresInSec: config.jwtExpiresInSec,
    issuer: config.jwtIssuer,
    audience: config.jwtAudience,
  };
  const authService = createAuthService(db, jwtConfig, {
    maxFailedLogins: config.maxFailedLogins,
    lockoutDurationMs: config.lockoutDurationMs,
    resetTokenTtlSec: config.resetTokenTtlSec,
    exposeResetToken: config.exposeResetToken,
  });
  const profileService = createProfileService(db);
  const notificationService = createNotificationService(db);
  const messagingService = createMessagingService(db, notificationService);
  const adminService = createAdminService(db);
  const jobService = createJobService(db, notificationService);
  const auditLogger = createAuditLogger(db);

  const adminSeedReady = config.adminSeed
    ? adminService.seedAdminAccount(config.adminSeed)
    : Promise.resolve(false);
  const checkApiRateLimit = createRateLimiter({
    max: config.apiRateLimitMax,
    windowMs: config.apiRateLimitWindowMs,
  });
  const checkRegisterRateLimit = createRateLimiter({
    max: config.rateLimitMax,
    windowMs: config.rateLimitWindowMs,
  });
  const checkLoginRateLimit = createRateLimiter({
    max: config.rateLimitMax,
    windowMs: config.rateLimitWindowMs,
  });
  const checkResetRateLimit = createRateLimiter({
    max: config.rateLimitMax,
    windowMs: config.rateLimitWindowMs,
  });

  function authenticateRequest(req, res) {
    const extracted = extractBearerToken(req.headers.authorization);
    if (!extracted.ok) {
      res.setHeader('WWW-Authenticate', 'Bearer');
      sendJson(res, 401, { error: extracted.error, code: 'MISSING_TOKEN' });
      return null;
    }

    const verification = verifyJwt(extracted.token, jwtConfig.secret, {
      issuer: jwtConfig.issuer,
      audience: jwtConfig.audience,
    });
    if (!verification.valid) {
      res.setHeader('WWW-Authenticate', 'Bearer error="invalid_token"');
      sendJson(res, 401, {
        error: verification.error,
        code: verification.code,
      });
      return null;
    }

    if (authService.isTokenRevoked(verification.payload.jti)) {
      res.setHeader('WWW-Authenticate', 'Bearer error="invalid_token"');
      sendJson(res, 401, {
        error: 'Session has been logged out. Please sign in again.',
        code: 'TOKEN_REVOKED',
      });
      return null;
    }

    const user = authService.getUserById(verification.payload.sub);
    if (!user) {
      res.setHeader('WWW-Authenticate', 'Bearer error="invalid_token"');
      sendJson(res, 401, {
        error: 'Account no longer exists.',
        code: 'USER_NOT_FOUND',
      });
      return null;
    }

    if (
      verification.payload.ver !== undefined &&
      Number(verification.payload.ver) !== Number(user.tokenVersion || 0)
    ) {
      res.setHeader('WWW-Authenticate', 'Bearer error="invalid_token"');
      sendJson(res, 401, {
        error: 'Session is no longer valid. Please sign in again.',
        code: 'TOKEN_REVOKED',
      });
      return null;
    }

    if (user.isSuspended) {
      auditLogger.record({
        actorUserId: user.id,
        actorRole: user.role,
        action: `${req.method} ${req.url || ''}`,
        outcome: 'DENIED',
        details: 'Account suspended',
      });
      sendJson(res, 403, {
        error: 'Your account has been suspended. Contact an administrator.',
        code: 'ACCOUNT_SUSPENDED',
      });
      return null;
    }

    return {
      user,
      tokenPayload: verification.payload,
      tokenExpiresAt: new Date(verification.payload.exp * 1000).toISOString(),
    };
  }

  function requirePermission(req, res, permission, resourceType = '', resourceId = '') {
    const auth = authenticateRequest(req, res);
    if (!auth) return null;
    if (!hasPermission(auth.user, permission)) {
      auditLogger.record({
        actorUserId: auth.user.id,
        actorRole: auth.user.role,
        action: permission,
        resourceType,
        resourceId,
        outcome: 'DENIED',
        details: `Role "${auth.user.role}" lacks permission "${permission}"`,
      });
      sendJson(res, 403, {
        error:
          permission.startsWith('admin:')
            ? 'Administrator permission required.'
            : `Your role (${auth.user.role}) does not have permission to perform this action.`,
        code: permission.startsWith('admin:') ? 'ADMIN_REQUIRED' : 'PERMISSION_DENIED',
        requiredPermission: permission,
      });
      return null;
    }
    return auth;
  }

  function recordIfDenied(auth, action, resourceType, resourceId, result) {
    if (result && result.status === 403) {
      auditLogger.record({
        actorUserId: auth?.user?.id ?? null,
        actorRole: auth?.user?.role ?? 'anonymous',
        action,
        resourceType,
        resourceId,
        outcome: 'DENIED',
        details: result.error || 'Forbidden',
      });
    }
  }

  const server = http.createServer(async (req, res) => {
    const requestId = crypto.randomUUID();
    applySecurityHeaders(res, requestId);

    try {
      const cors = evaluateCors(req, res, config.allowedOrigins);
      if (!cors.allowed) {
        sendJson(res, 403, {
          error: 'Origin not allowed by CORS policy.',
          code: 'CORS_FORBIDDEN',
          requestId,
        });
        return;
      }
      if (cors.isPreflight) {
        res.writeHead(204);
        res.end();
        return;
      }

      let url;
      try {
        url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      } catch {
        sendJson(res, 400, { error: 'Malformed URL.', requestId });
        return;
      }

      if (url.pathname.startsWith('/api/') && url.pathname !== '/api/health') {
        const apiLimit = checkApiRateLimit(getClientIp(req));
        if (!apiLimit.allowed) {
          res.setHeader('Retry-After', String(apiLimit.retryAfterSec));
          sendJson(res, 429, {
            error: 'Rate limit exceeded. Please slow down and try again shortly.',
            code: 'RATE_LIMITED',
            requestId,
          });
          return;
        }
      }

    if (req.method === 'GET' && url.pathname === '/api/health') {
      sendJson(res, 200, { status: 'ok', service: 'jobora-api', version: config.version });
      return;
    }

    if (url.pathname === '/api/auth/register') {
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      const limit = checkRegisterRateLimit(getClientIp(req));
      if (!limit.allowed) {
        res.setHeader('Retry-After', String(limit.retryAfterSec));
        sendJson(res, 429, {
          error: 'Too many registration attempts. Please try again later.',
        });
        return;
      }

      let body;
      try {
        body = await readJsonBody(req, config.maxBodyBytes);
      } catch (err) {
        if (err.statusCode === 413) {
          res.setHeader('Connection', 'close');
        }
        sendJson(res, err.statusCode || 400, { error: err.message });
        return;
      }

      try {
        const result = await authService.registerUser(body);
        if (!result.ok) {
          sendJson(res, result.status, {
            error: result.error,
            fields: result.fields,
          });
          return;
        }
        sendJson(res, 201, {
          message: 'Account created successfully.',
          user: result.user,
        });
        auditLogger.record({
          actorUserId: result.user.id,
          actorRole: result.user.role,
          action: 'auth:register',
          resourceType: 'user',
          resourceId: result.user.id,
          outcome: 'ALLOWED',
          details: 'New user registered',
        });
      } catch (err) {
        console.error('[jobora] registration error:', err.message);
        sendJson(res, 500, { error: 'Internal server error.' });
      }
      return;
    }

    if (url.pathname === '/api/auth/login') {
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      const limit = checkLoginRateLimit(getClientIp(req));
      if (!limit.allowed) {
        res.setHeader('Retry-After', String(limit.retryAfterSec));
        sendJson(res, 429, {
          error: 'Too many login attempts. Please try again later.',
        });
        return;
      }

      let body;
      try {
        body = await readJsonBody(req, config.maxBodyBytes);
      } catch (err) {
        if (err.statusCode === 413) {
          res.setHeader('Connection', 'close');
        }
        sendJson(res, err.statusCode || 400, { error: err.message });
        return;
      }

      try {
        const result = await authService.loginUser(body);
        if (!result.ok) {
          if (result.status === 423) {
            res.setHeader('Retry-After', String(result.retryAfterSec || 900));
            auditLogger.record({
              actorUserId: result.userId ?? null,
              actorRole: 'anonymous',
              action: 'auth:login_locked',
              resourceType: 'auth',
              outcome: 'DENIED',
              details: 'Account locked due to repeated failed login attempts',
            });
          } else if (result.status === 401 || result.status === 403) {
            auditLogger.record({
              actorUserId: result.userId ?? null,
              actorRole: 'anonymous',
              action: 'auth:login_failed',
              resourceType: 'auth',
              outcome: 'DENIED',
              details: result.error,
            });
          }
          const responseBody = result.fields
            ? { error: result.error, fields: result.fields }
            : { error: result.error, ...(result.code ? { code: result.code } : {}) };
          sendJson(res, result.status, responseBody);
          return;
        }
        auditLogger.record({
          actorUserId: result.user.id,
          actorRole: result.user.role,
          action: 'auth:login_success',
          resourceType: 'auth',
          outcome: 'ALLOWED',
          details: 'User logged in',
        });
        sendJson(res, 200, {
          message: 'Login successful.',
          token: result.token,
          tokenType: result.tokenType,
          expiresIn: result.expiresIn,
          expiresAt: result.expiresAt,
          user: result.user,
        });
      } catch (err) {
        console.error('[jobora] login error:', err.message);
        sendJson(res, 500, { error: 'Internal server error.' });
      }
      return;
    }

    if (url.pathname === '/api/auth/me') {
      if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      const auth = authenticateRequest(req, res);
      if (!auth) return;

      sendJson(res, 200, {
        user: auth.user,
        permissions: getEffectivePermissions(auth.user.role),
        tokenExpiresAt: auth.tokenExpiresAt,
      });
      return;
    }

    if (url.pathname === '/api/auth/logout') {
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      const auth = authenticateRequest(req, res);
      if (!auth) return;

      authService.logoutSession(auth.user.id, auth.tokenPayload.jti, auth.tokenPayload.exp);
      auditLogger.record({
        actorUserId: auth.user.id,
        actorRole: auth.user.role,
        action: 'auth:logout',
        resourceType: 'auth',
        outcome: 'ALLOWED',
        details: 'Session token revoked',
      });
      sendJson(res, 200, { message: 'Signed out securely.' });
      return;
    }

    if (url.pathname === '/api/auth/logout-all') {
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      const auth = authenticateRequest(req, res);
      if (!auth) return;

      authService.logoutAllSessions(auth.user.id);
      auditLogger.record({
        actorUserId: auth.user.id,
        actorRole: auth.user.role,
        action: 'auth:logout_all',
        resourceType: 'auth',
        outcome: 'ALLOWED',
        details: 'All active sessions revoked',
      });
      sendJson(res, 200, { message: 'All sessions have been signed out.' });
      return;
    }

    if (url.pathname === '/api/auth/forgot-password') {
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      const limit = checkResetRateLimit(getClientIp(req));
      if (!limit.allowed) {
        res.setHeader('Retry-After', String(limit.retryAfterSec));
        sendJson(res, 429, {
          error: 'Too many password recovery attempts. Please try again later.',
        });
        return;
      }

      let body;
      try {
        body = await readJsonBody(req, config.maxBodyBytes);
      } catch (err) {
        if (err.statusCode === 413) res.setHeader('Connection', 'close');
        sendJson(res, err.statusCode || 400, { error: err.message });
        return;
      }

      const result = authService.requestPasswordReset(body);
      if (result.ok) {
        auditLogger.record({
          actorUserId: result.userId ?? null,
          actorRole: 'anonymous',
          action: 'auth:password_reset_requested',
          resourceType: 'auth',
          outcome: 'ALLOWED',
          details: 'Password recovery requested',
        });
        const responseBody = { message: result.message };
        if (result.recoveryToken) {
          responseBody.recoveryToken = result.recoveryToken;
          responseBody.expiresAt = result.expiresAt;
        }
        sendJson(res, 200, responseBody);
        return;
      }
      sendJson(res, result.status, { error: result.error, fields: result.fields });
      return;
    }

    if (url.pathname === '/api/auth/reset-password') {
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      const limit = checkResetRateLimit(getClientIp(req));
      if (!limit.allowed) {
        res.setHeader('Retry-After', String(limit.retryAfterSec));
        sendJson(res, 429, {
          error: 'Too many password reset attempts. Please try again later.',
        });
        return;
      }

      let body;
      try {
        body = await readJsonBody(req, config.maxBodyBytes);
      } catch (err) {
        if (err.statusCode === 413) res.setHeader('Connection', 'close');
        sendJson(res, err.statusCode || 400, { error: err.message });
        return;
      }

      const result = await authService.resetPassword(body);
      if (result.ok) {
        auditLogger.record({
          actorUserId: result.userId ?? null,
          actorRole: 'user',
          action: 'auth:password_reset_completed',
          resourceType: 'auth',
          outcome: 'ALLOWED',
          details: 'Password reset completed and prior sessions revoked',
        });
        sendJson(res, 200, { message: result.message });
        return;
      }
      sendJson(res, result.status, { error: result.error, fields: result.fields });
      return;
    }

    if (url.pathname === '/api/auth/account') {
      if (req.method !== 'DELETE') {
        res.setHeader('Allow', 'DELETE');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      const auth = authenticateRequest(req, res);
      if (!auth) return;

      let body;
      try {
        body = await readJsonBody(req, config.maxBodyBytes);
      } catch (err) {
        if (err.statusCode === 413) res.setHeader('Connection', 'close');
        sendJson(res, err.statusCode || 400, { error: err.message });
        return;
      }

      const result = await authService.deleteAccount(auth.user.id, body);
      if (result.ok) {
        auditLogger.record({
          actorUserId: null,
          actorRole: auth.user.role,
          action: 'auth:account_deleted',
          resourceType: 'user',
          outcome: 'ALLOWED',
          details: 'User deleted their account and associated records',
        });
        sendJson(res, 200, { message: result.message });
        return;
      }
      sendJson(res, result.status, { error: result.error, fields: result.fields });
      return;
    }

    if (url.pathname === '/api/auth/permissions') {
      if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      const auth = authenticateRequest(req, res);
      if (!auth) return;

      sendJson(res, 200, {
        role: auth.user.role,
        permissions: getEffectivePermissions(auth.user.role),
      });
      return;
    }

    if (url.pathname === '/api/profile') {
      if (!['GET', 'PUT', 'PATCH'].includes(req.method)) {
        res.setHeader('Allow', 'GET, PUT, PATCH');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      const auth = authenticateRequest(req, res);
      if (!auth) return;

      if (req.method === 'GET') {
        const result = profileService.getProfile(auth.user.id, auth.user.id);
        sendJson(res, result.status, result.ok ? { profile: result.profile, isOwner: true } : { error: result.error });
        return;
      }

      let body;
      try {
        body = await readJsonBody(req, config.maxBodyBytes);
      } catch (err) {
        if (err.statusCode === 413) res.setHeader('Connection', 'close');
        sendJson(res, err.statusCode || 400, { error: err.message });
        return;
      }

      const result = profileService.updateProfile(auth.user.id, auth.user.id, body);
      sendJson(
        res,
        result.status,
        result.ok
          ? { message: 'Profile updated successfully.', profile: result.profile }
          : { error: result.error, fields: result.fields }
      );
      return;
    }

    const userProfileMatch = url.pathname.match(/^\/api\/users\/([^/]+)\/profile$/);
    if (userProfileMatch) {
      if (!['GET', 'PUT', 'PATCH'].includes(req.method)) {
        res.setHeader('Allow', 'GET, PUT, PATCH');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      const auth = authenticateRequest(req, res);
      if (!auth) return;

      const targetId = userProfileMatch[1];
      if (req.method === 'GET') {
        const result = profileService.getProfile(targetId, auth.user.id, auth.user.role);
        sendJson(
          res,
          result.status,
          result.ok ? { profile: result.profile, isOwner: result.isOwner } : { error: result.error }
        );
        return;
      }

      let body;
      try {
        body = await readJsonBody(req, config.maxBodyBytes);
      } catch (err) {
        if (err.statusCode === 413) res.setHeader('Connection', 'close');
        sendJson(res, err.statusCode || 400, { error: err.message });
        return;
      }

      const result = profileService.updateProfile(auth.user.id, targetId, body);
      recordIfDenied(auth, 'profile:update', 'user', targetId, result);
      sendJson(
        res,
        result.status,
        result.ok
          ? { message: 'Profile updated successfully.', profile: result.profile }
          : { error: result.error, fields: result.fields }
      );
      return;
    }

    if (url.pathname === '/api/messages') {
      if (!['GET', 'POST'].includes(req.method)) {
        res.setHeader('Allow', 'GET, POST');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      const auth = authenticateRequest(req, res);
      if (!auth) return;

      if (req.method === 'GET') {
        sendJson(res, 200, { messages: profileService.listMessages(auth.user.id) });
        return;
      }

      let body;
      try {
        body = await readJsonBody(req, config.maxBodyBytes);
      } catch (err) {
        if (err.statusCode === 413) res.setHeader('Connection', 'close');
        sendJson(res, err.statusCode || 400, { error: err.message });
        return;
      }

      const result = profileService.createMessage(auth.user.id, body);
      sendJson(
        res,
        result.status,
        result.ok
          ? { message: 'Message posted successfully.', item: result.message }
          : { error: result.error, fields: result.fields }
      );
      return;
    }

    const messageItemMatch = url.pathname.match(/^\/api\/messages\/([^/]+)$/);
    if (messageItemMatch) {
      if (!['PUT', 'PATCH', 'DELETE'].includes(req.method)) {
        res.setHeader('Allow', 'PUT, PATCH, DELETE');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      const auth = authenticateRequest(req, res);
      if (!auth) return;

      const messageId = messageItemMatch[1];
      if (req.method === 'DELETE') {
        const result = profileService.deleteMessage(auth.user.id, messageId);
        recordIfDenied(auth, 'message:delete', 'message', messageId, result);
        sendJson(
          res,
          result.status,
          result.ok ? { message: 'Message deleted successfully.' } : { error: result.error }
        );
        return;
      }

      let body;
      try {
        body = await readJsonBody(req, config.maxBodyBytes);
      } catch (err) {
        if (err.statusCode === 413) res.setHeader('Connection', 'close');
        sendJson(res, err.statusCode || 400, { error: err.message });
        return;
      }

      const result = profileService.updateMessage(auth.user.id, messageId, body);
      recordIfDenied(auth, 'message:update', 'message', messageId, result);
      sendJson(
        res,
        result.status,
        result.ok
          ? { message: 'Message updated successfully.', item: result.message }
          : { error: result.error, fields: result.fields }
      );
      return;
    }

    if (url.pathname === '/api/dashboard') {
      if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      const auth = authenticateRequest(req, res);
      if (!auth) return;

      const category = url.searchParams.get('category') || '';
      const location = url.searchParams.get('location') || '';
      const query = url.searchParams.get('q') || '';
      const dashboard = jobService.getDashboardData({ category, location, query }, auth.user.id);
      sendJson(res, 200, dashboard);
      return;
    }

    if (url.pathname === '/api/jobs') {
      if (!['GET', 'POST'].includes(req.method)) {
        res.setHeader('Allow', 'GET, POST');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      const auth = requirePermission(req, res, req.method === 'GET' ? 'job:read' : 'job:create', 'jobs');
      if (!auth) return;

      if (req.method === 'GET') {
        const category = url.searchParams.get('category') || '';
        const location = url.searchParams.get('location') || '';
        const query = url.searchParams.get('q') || '';
        const jobs = jobService.listJobs({ category, location, query }, auth.user.id);
        sendJson(res, 200, {
          jobs,
          categories: jobService.listCategories(),
          locations: jobService.listLocations(),
        });
        return;
      }

      let body;
      try {
        body = await readJsonBody(req, config.maxBodyBytes);
      } catch (err) {
        if (err.statusCode === 413) res.setHeader('Connection', 'close');
        sendJson(res, err.statusCode || 400, { error: err.message });
        return;
      }

      const result = jobService.createJob(auth.user, body);
      if (result.ok) {
        auditLogger.record({
          actorUserId: auth.user.id,
          actorRole: auth.user.role,
          action: 'job:created',
          resourceType: 'job',
          resourceId: result.job.id,
          outcome: 'ALLOWED',
          details: `Created job "${result.job.title}" (${result.job.category})`,
        });
      }
      sendJson(
        res,
        result.status,
        result.ok
          ? { message: 'Job posted successfully.', job: result.job }
          : { error: result.error, fields: result.fields }
      );
      return;
    }

    if (url.pathname === '/api/my-jobs') {
      if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      const auth = requirePermission(req, res, 'poster:jobs:read', 'jobs');
      if (!auth) return;

      const result = jobService.listMyJobs(auth.user.id);
      sendJson(res, 200, result);
      return;
    }

    const jobStatusMatch = url.pathname.match(/^\/api\/jobs\/([^/]+)\/status$/);
    if (jobStatusMatch) {
      if (!['PATCH', 'PUT'].includes(req.method)) {
        res.setHeader('Allow', 'PATCH, PUT');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      const auth = requirePermission(req, res, 'job:manage_own', 'job', jobStatusMatch[1]);
      if (!auth) return;

      let body;
      try {
        body = await readJsonBody(req, config.maxBodyBytes);
      } catch (err) {
        if (err.statusCode === 413) res.setHeader('Connection', 'close');
        sendJson(res, err.statusCode || 400, { error: err.message });
        return;
      }

      const result = jobService.updateJobStatus(auth.user.id, jobStatusMatch[1], body);
      recordIfDenied(auth, 'job:status_update', 'job', jobStatusMatch[1], result);
      if (result.ok) {
        auditLogger.record({
          actorUserId: auth.user.id,
          actorRole: auth.user.role,
          action: 'job:status_updated',
          resourceType: 'job',
          resourceId: jobStatusMatch[1],
          outcome: 'ALLOWED',
          details: `Updated job status to ${result.job.status}`,
        });
      }
      sendJson(
        res,
        result.status,
        result.ok
          ? { message: 'Job status updated.', job: result.job }
          : { error: result.error, fields: result.fields }
      );
      return;
    }

    const jobItemMatch = url.pathname.match(/^\/api\/jobs\/([^/]+)$/);
    if (jobItemMatch) {
      if (!['GET', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
        res.setHeader('Allow', 'GET, PUT, PATCH, DELETE');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      const neededPerm = req.method === 'GET' ? 'job:read' : 'job:manage_own';
      const auth = requirePermission(req, res, neededPerm, 'job', jobItemMatch[1]);
      if (!auth) return;

      if (req.method === 'DELETE') {
        const result = jobService.deleteJob(auth.user.id, jobItemMatch[1]);
        recordIfDenied(auth, 'job:delete', 'job', jobItemMatch[1], result);
        sendJson(
          res,
          result.status,
          result.ok ? { message: 'Job deleted successfully.' } : { error: result.error }
        );
        return;
      }

      if (req.method === 'PUT' || req.method === 'PATCH') {
        let body;
        try {
          body = await readJsonBody(req, config.maxBodyBytes);
        } catch (err) {
          if (err.statusCode === 413) res.setHeader('Connection', 'close');
          sendJson(res, err.statusCode || 400, { error: err.message });
          return;
        }

        const result = jobService.updateJob(auth.user.id, jobItemMatch[1], body);
        recordIfDenied(auth, 'job:update', 'job', jobItemMatch[1], result);
        if (result.ok) {
          auditLogger.record({
            actorUserId: auth.user.id,
            actorRole: auth.user.role,
            action: 'job:updated',
            resourceType: 'job',
            resourceId: jobItemMatch[1],
            outcome: 'ALLOWED',
            details: `Updated job "${result.job.title}"`,
          });
        }
        sendJson(
          res,
          result.status,
          result.ok
            ? { message: 'Job updated successfully.', job: result.job }
            : { error: result.error, fields: result.fields }
        );
        return;
      }

      const result = jobService.getJobById(jobItemMatch[1], auth.user.id);
      sendJson(
        res,
        result.status,
        result.ok ? { job: result.job } : { error: result.error }
      );
      return;
    }

    const jobApplyMatch = url.pathname.match(/^\/api\/jobs\/([^/]+)\/apply$/);
    if (jobApplyMatch) {
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      const auth = requirePermission(req, res, 'application:create', 'job', jobApplyMatch[1]);
      if (!auth) return;

      let body = {};
      if (req.headers['content-type']) {
        try {
          body = await readJsonBody(req, config.maxBodyBytes);
        } catch (err) {
          if (err.statusCode === 413) res.setHeader('Connection', 'close');
          sendJson(res, err.statusCode || 400, { error: err.message });
          return;
        }
      }

      const result = jobService.applyToJob(auth.user.id, jobApplyMatch[1], body);
      if (result.ok) {
        auditLogger.record({
          actorUserId: auth.user.id,
          actorRole: auth.user.role,
          action: 'application:submitted',
          resourceType: 'application',
          resourceId: result.application.id,
          outcome: 'ALLOWED',
          details: `Applied to job #${jobApplyMatch[1]}`,
        });
      }
      sendJson(
        res,
        result.status,
        result.ok
          ? {
              message: 'Application submitted successfully.',
              application: result.application,
              job: result.job,
            }
          : { error: result.error, fields: result.fields }
      );
      return;
    }

    const jobApplicantsMatch = url.pathname.match(/^\/api\/jobs\/([^/]+)\/applications$/);
    if (jobApplicantsMatch) {
      if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      const auth = requirePermission(req, res, 'poster:applications:read', 'job', jobApplicantsMatch[1]);
      if (!auth) return;

      const result = jobService.listJobApplicants(auth.user.id, jobApplicantsMatch[1]);
      recordIfDenied(auth, 'poster:applications:read', 'job', jobApplicantsMatch[1], result);
      sendJson(
        res,
        result.status,
        result.ok ? { applicants: result.applicants } : { error: result.error }
      );
      return;
    }

    if (url.pathname === '/api/poster/applications') {
      if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      const auth = requirePermission(req, res, 'poster:applications:read', 'applications');
      if (!auth) return;

      const status = url.searchParams.get('status') || '';
      const jobId = url.searchParams.get('jobId') || '';
      const result = jobService.listPosterApplications(auth.user.id, { status, jobId });
      sendJson(res, 200, result);
      return;
    }

    if (url.pathname === '/api/applications') {
      if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      const auth = requirePermission(req, res, 'application:read_own', 'applications');
      if (!auth) return;

      sendJson(res, 200, { applications: jobService.listUserApplications(auth.user.id) });
      return;
    }

    const appStatusMatch = url.pathname.match(/^\/api\/applications\/([^/]+)\/status$/);
    if (appStatusMatch) {
      if (!['PATCH', 'PUT'].includes(req.method)) {
        res.setHeader('Allow', 'PATCH, PUT');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      const auth = authenticateRequest(req, res);
      if (!auth) return;

      let body;
      try {
        body = await readJsonBody(req, config.maxBodyBytes);
      } catch (err) {
        if (err.statusCode === 413) res.setHeader('Connection', 'close');
        sendJson(res, err.statusCode || 400, { error: err.message });
        return;
      }

      const result = jobService.updateApplicationStatus(auth.user.id, appStatusMatch[1], body);
      recordIfDenied(auth, 'application:status_update', 'application', appStatusMatch[1], result);
      if (result.ok) {
        auditLogger.record({
          actorUserId: auth.user.id,
          actorRole: auth.user.role,
          action:
            result.application.status === 'Withdrawn'
              ? 'application:withdrawn'
              : 'application:status_updated',
          resourceType: 'application',
          resourceId: appStatusMatch[1],
          outcome: 'ALLOWED',
          details: `Application status changed to ${result.application.status}`,
        });
      }
      sendJson(
        res,
        result.status,
        result.ok
          ? { message: 'Application status updated.', application: result.application }
          : { error: result.error, fields: result.fields }
      );
      return;
    }

    if (url.pathname === '/api/notifications') {
      if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      const auth = authenticateRequest(req, res);
      if (!auth) return;

      const unreadOnly = url.searchParams.get('unreadOnly') === 'true';
      sendJson(res, 200, notificationService.listNotifications(auth.user.id, { unreadOnly }));
      return;
    }

    if (url.pathname === '/api/notifications/read-all') {
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      const auth = authenticateRequest(req, res);
      if (!auth) return;

      const result = notificationService.markAllAsRead(auth.user.id);
      sendJson(res, result.status, {
        message: 'All notifications marked as read.',
        unreadCount: result.unreadCount,
      });
      return;
    }

    const notifReadMatch = url.pathname.match(/^\/api\/notifications\/([^/]+)\/read$/);
    if (notifReadMatch) {
      if (req.method !== 'PATCH' && req.method !== 'POST') {
        res.setHeader('Allow', 'PATCH, POST');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      const auth = authenticateRequest(req, res);
      if (!auth) return;

      const result = notificationService.markAsRead(auth.user.id, notifReadMatch[1]);
      sendJson(
        res,
        result.status,
        result.ok
          ? { notification: result.notification, unreadCount: result.unreadCount }
          : { error: result.error }
      );
      return;
    }

    const notifItemMatch = url.pathname.match(/^\/api\/notifications\/([^/]+)$/);
    if (notifItemMatch) {
      if (req.method !== 'DELETE') {
        res.setHeader('Allow', 'DELETE');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      const auth = authenticateRequest(req, res);
      if (!auth) return;

      const result = notificationService.deleteNotification(auth.user.id, notifItemMatch[1]);
      sendJson(
        res,
        result.status,
        result.ok
          ? { message: 'Notification deleted.', unreadCount: result.unreadCount }
          : { error: result.error }
      );
      return;
    }

    const appConvMatch = url.pathname.match(/^\/api\/applications\/([^/]+)\/conversation$/);
    if (appConvMatch) {
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      const auth = authenticateRequest(req, res);
      if (!auth) return;

      const result = messagingService.getOrCreateConversationForApplication(
        auth.user.id,
        appConvMatch[1]
      );
      recordIfDenied(auth, 'conversation:create', 'application', appConvMatch[1], result);
      sendJson(
        res,
        result.status,
        result.ok ? { conversation: result.conversation } : { error: result.error }
      );
      return;
    }

    if (url.pathname === '/api/conversations') {
      if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      const auth = authenticateRequest(req, res);
      if (!auth) return;

      sendJson(res, 200, messagingService.listConversations(auth.user.id));
      return;
    }

    const convMessagesMatch = url.pathname.match(/^\/api\/conversations\/([^/]+)\/messages$/);
    if (convMessagesMatch) {
      if (!['GET', 'POST'].includes(req.method)) {
        res.setHeader('Allow', 'GET, POST');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      const auth = authenticateRequest(req, res);
      if (!auth) return;

      const convId = convMessagesMatch[1];
      if (req.method === 'GET') {
        const result = messagingService.getConversationMessages(auth.user.id, convId);
        recordIfDenied(auth, 'conversation:read', 'conversation', convId, result);
        sendJson(
          res,
          result.status,
          result.ok
            ? { conversation: result.conversation, messages: result.messages }
            : { error: result.error }
        );
        return;
      }

      let body;
      try {
        body = await readJsonBody(req, config.maxBodyBytes);
      } catch (err) {
        if (err.statusCode === 413) res.setHeader('Connection', 'close');
        sendJson(res, err.statusCode || 400, { error: err.message });
        return;
      }

      const result = messagingService.sendDirectMessage(auth.user, convId, body);
      recordIfDenied(auth, 'conversation:send', 'conversation', convId, result);
      sendJson(
        res,
        result.status,
        result.ok
          ? { message: 'Message sent.', item: result.message }
          : { error: result.error, fields: result.fields }
      );
      return;
    }

    const dmItemMatch = url.pathname.match(/^\/api\/direct-messages\/([^/]+)$/);
    if (dmItemMatch) {
      if (req.method !== 'DELETE') {
        res.setHeader('Allow', 'DELETE');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      const auth = authenticateRequest(req, res);
      if (!auth) return;

      const result = messagingService.deleteDirectMessage(auth.user.id, dmItemMatch[1]);
      sendJson(
        res,
        result.status,
        result.ok ? { message: 'Message deleted.' } : { error: result.error }
      );
      return;
    }

    if (url.pathname === '/api/reports') {
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      const auth = requirePermission(req, res, 'report:create', 'reports');
      if (!auth) return;

      let body;
      try {
        body = await readJsonBody(req, config.maxBodyBytes);
      } catch (err) {
        if (err.statusCode === 413) res.setHeader('Connection', 'close');
        sendJson(res, err.statusCode || 400, { error: err.message });
        return;
      }

      const result = adminService.createReport(auth.user.id, body);
      sendJson(
        res,
        result.status,
        result.ok
          ? { message: 'Report submitted for admin review.', report: result.report }
          : { error: result.error, fields: result.fields }
      );
      return;
    }

    if (url.pathname === '/api/admin/activity-logs') {
      if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }
      if (!requirePermission(req, res, 'admin:rbac:read', 'activity_logs')) return;
      const outcome = url.searchParams.get('outcome') || 'all';
      const action = url.searchParams.get('action') || 'all';
      const limit = Number(url.searchParams.get('limit') || 50);
      sendJson(res, 200, {
        logs: auditLogger.listRecent({ limit, outcome, action }),
      });
      return;
    }

    if (url.pathname === '/api/admin/rbac') {
      if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }
      if (!requirePermission(req, res, 'admin:rbac:read', 'rbac')) return;
      sendJson(res, 200, {
        matrix: getRbacMatrix(),
        auditLogs: auditLogger.listRecent(50),
      });
      return;
    }

    if (url.pathname === '/api/admin/overview') {
      if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }
      if (!requirePermission(req, res, 'admin:overview', 'admin')) return;
      sendJson(res, 200, adminService.getOverview());
      return;
    }

    if (url.pathname === '/api/admin/users') {
      if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }
      if (!requirePermission(req, res, 'admin:users:read', 'users')) return;
      sendJson(res, 200, { users: adminService.listUsers() });
      return;
    }

    const adminUserMatch = url.pathname.match(/^\/api\/admin\/users\/([^/]+)$/);
    if (adminUserMatch) {
      if (!['PATCH', 'PUT'].includes(req.method)) {
        res.setHeader('Allow', 'PATCH, PUT');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }
      const auth = requirePermission(req, res, 'admin:users:write', 'user', adminUserMatch[1]);
      if (!auth) return;

      let body;
      try {
        body = await readJsonBody(req, config.maxBodyBytes);
      } catch (err) {
        if (err.statusCode === 413) res.setHeader('Connection', 'close');
        sendJson(res, err.statusCode || 400, { error: err.message });
        return;
      }

      const result = adminService.updateUser(auth.user.id, adminUserMatch[1], body);
      if (result.ok) {
        auditLogger.record({
          actorUserId: auth.user.id,
          actorRole: auth.user.role,
          action: 'admin:users:write',
          resourceType: 'user',
          resourceId: adminUserMatch[1],
          outcome: 'ALLOWED',
          details: `Updated user role=${result.user.role}, isSuspended=${result.user.isSuspended}`,
        });
      }
      sendJson(
        res,
        result.status,
        result.ok ? { message: 'User updated.', user: result.user } : { error: result.error, fields: result.fields }
      );
      return;
    }

    if (url.pathname === '/api/admin/jobs') {
      if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }
      if (!requirePermission(req, res, 'admin:jobs:read', 'jobs')) return;
      sendJson(res, 200, { jobs: adminService.listJobs() });
      return;
    }

    const adminJobMatch = url.pathname.match(/^\/api\/admin\/jobs\/([^/]+)$/);
    if (adminJobMatch) {
      if (!['PATCH', 'PUT', 'DELETE'].includes(req.method)) {
        res.setHeader('Allow', 'PATCH, PUT, DELETE');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }
      const perm = req.method === 'DELETE' ? 'admin:jobs:delete' : 'admin:jobs:moderate';
      const auth = requirePermission(req, res, perm, 'job', adminJobMatch[1]);
      if (!auth) return;

      if (req.method === 'DELETE') {
        const result = adminService.deleteJob(adminJobMatch[1]);
        if (result.ok) {
          auditLogger.record({
            actorUserId: auth.user.id,
            actorRole: auth.user.role,
            action: 'admin:jobs:delete',
            resourceType: 'job',
            resourceId: adminJobMatch[1],
            outcome: 'ALLOWED',
            details: 'Deleted job via admin dashboard',
          });
        }
        sendJson(
          res,
          result.status,
          result.ok ? { message: 'Job removed by admin.' } : { error: result.error }
        );
        return;
      }

      let body;
      try {
        body = await readJsonBody(req, config.maxBodyBytes);
      } catch (err) {
        if (err.statusCode === 413) res.setHeader('Connection', 'close');
        sendJson(res, err.statusCode || 400, { error: err.message });
        return;
      }

      const result = adminService.moderateJob(adminJobMatch[1], body);
      if (result.ok) {
        auditLogger.record({
          actorUserId: auth.user.id,
          actorRole: auth.user.role,
          action: 'admin:jobs:moderate',
          resourceType: 'job',
          resourceId: adminJobMatch[1],
          outcome: 'ALLOWED',
          details: `Moderated job status=${result.job.status}, isActive=${result.job.isActive}`,
        });
      }
      sendJson(
        res,
        result.status,
        result.ok ? { message: 'Job moderated.', job: result.job } : { error: result.error, fields: result.fields }
      );
      return;
    }

    if (url.pathname === '/api/admin/reports') {
      if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }
      if (!requirePermission(req, res, 'admin:reports:read', 'reports')) return;
      const status = url.searchParams.get('status') || '';
      sendJson(res, 200, { reports: adminService.listReports({ status }) });
      return;
    }

    const adminReportMatch = url.pathname.match(/^\/api\/admin\/reports\/([^/]+)$/);
    if (adminReportMatch) {
      if (!['PATCH', 'PUT'].includes(req.method)) {
        res.setHeader('Allow', 'PATCH, PUT');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }
      const auth = requirePermission(req, res, 'admin:reports:write', 'report', adminReportMatch[1]);
      if (!auth) return;

      let body;
      try {
        body = await readJsonBody(req, config.maxBodyBytes);
      } catch (err) {
        if (err.statusCode === 413) res.setHeader('Connection', 'close');
        sendJson(res, err.statusCode || 400, { error: err.message });
        return;
      }

      const result = adminService.updateReport(auth.user.id, adminReportMatch[1], body);
      if (result.ok) {
        auditLogger.record({
          actorUserId: auth.user.id,
          actorRole: auth.user.role,
          action: 'admin:reports:write',
          resourceType: 'report',
          resourceId: adminReportMatch[1],
          outcome: 'ALLOWED',
          details: `Updated report status=${result.report.status}`,
        });
      }
      sendJson(
        res,
        result.status,
        result.ok ? { message: 'Report updated.', report: result.report } : { error: result.error, fields: result.fields }
      );
      return;
    }

    if (url.pathname.startsWith('/api/')) {
      sendJson(res, 404, { error: 'API endpoint not found.' });
      return;
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.setHeader('Allow', 'GET, HEAD');
      sendJson(res, 405, { error: 'Method not allowed.' });
      return;
    }

    const rawPath = String(req.url || '/').split('?')[0];
    if (/(?:^|\/)(?:\.\.|%2e%2e)(?:\/|$)/i.test(rawPath) || rawPath.includes('\\')) {
      sendJson(res, 403, { error: 'Forbidden.' });
      return;
    }

    serveStatic(res, config.publicDir, url.pathname);
    } catch (err) {
      console.error('[jobora] unhandled server error:', requestId, err && err.message ? err.message : err);
      if (!res.headersSent) {
        sendJson(res, 500, {
          error: 'An unexpected server error occurred. Please try again.',
          code: 'INTERNAL_ERROR',
          requestId,
        });
      } else {
        res.end();
      }
    }
  });

  function close() {
    return new Promise((resolve, reject) => {
      if (typeof server.closeAllConnections === 'function') {
        server.closeAllConnections();
      }
      server.close((err) => {
        try {
          db.close();
        } catch {
          // ignore close errors during teardown
        }
        if (err) reject(err);
        else resolve();
      });
    });
  }

  return { server, db, config, adminSeedReady, close };
}

if (require.main === module) {
  const { server, config, adminSeedReady, close } = createApp();
  if (config.nodeEnv === 'production') {
    const prodIssues = validateProductionConfig(config);
    if (prodIssues.length > 0) {
      console.error('[jobora] Production configuration error(s):\n- ' + prodIssues.join('\n- '));
      process.exit(1);
    }
  } else if (config.jwtSecretIsEphemeral) {
    console.warn(
      '[jobora] JWT_SECRET is not set (or shorter than 32 chars); using a random ephemeral secret. Set JWT_SECRET in production.'
    );
  }
  adminSeedReady
    .then(() => {
      server.listen(config.port, config.host, () => {
        console.log(`Jobora server running at http://${config.host}:${config.port}`);
      });
    })
    .catch((err) => {
      console.error('[jobora] startup error:', err.message);
      process.exit(1);
    });

  const shutdown = () => {
    close().finally(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

module.exports = { createApp };
