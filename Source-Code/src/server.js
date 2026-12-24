'use strict';

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const { loadConfig } = require('./config');
const { openDatabase } = require('./db');
const { createAuthService } = require('./authService');
const { applySecurityHeaders, createRateLimiter, readJsonBody } = require('./security');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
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
  const authService = createAuthService(db);
  const checkRegisterRateLimit = createRateLimiter({
    max: config.rateLimitMax,
    windowMs: config.rateLimitWindowMs,
  });

  const server = http.createServer(async (req, res) => {
    applySecurityHeaders(res);

    let url;
    try {
      url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    } catch {
      sendJson(res, 400, { error: 'Malformed URL.' });
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/health') {
      sendJson(res, 200, { status: 'ok', service: 'jobora-api' });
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
      } catch (err) {
        console.error('[jobora] registration error:', err.message);
        sendJson(res, 500, { error: 'Internal server error.' });
      }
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
  });

  function close() {
    return new Promise((resolve, reject) => {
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

  return { server, db, config, close };
}

if (require.main === module) {
  const { server, config, close } = createApp();
  server.listen(config.port, config.host, () => {
    console.log(`Jobora server running at http://${config.host}:${config.port}`);
  });

  const shutdown = () => {
    close().finally(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

module.exports = { createApp };
