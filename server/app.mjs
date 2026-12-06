// Local server: static files of the site and the /api the browser uses (web/backend.js).
import { createServer as createHttpServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.mjs';
import { createLimits } from './limits.mjs';
import { accounts } from './accounts.mjs';
import { works } from './works.mjs';
import { gallery } from './gallery.mjs';
import { verify } from './verify.mjs';
import { Reply } from './http.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json',
  '.mjs': 'text/javascript; charset=utf-8', '.wasm': 'application/wasm', '.tflite': 'application/octet-stream'
};
// Only the site itself is served — never server code, data or tests.
const publicPaths = /^\/(?:index\.html|styles\.css|(?:web|shared|assets)\/[\w./-]+)$/;
const securityHeaders = { 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer' };

export function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...securityHeaders });
  res.end(JSON.stringify(body ?? {}));
}

async function serveStatic(req, res, pathname) {
  const path = pathname === '/' ? '/index.html' : pathname;
  const file = resolve(root, '.' + path);
  if (!publicPaths.test(path) || path.includes('..') || !file.startsWith(root.replace(/[\\/]$/, '') + sep)) {
    res.writeHead(404); res.end(); return;
  }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache', ...securityHeaders });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch {
    res.writeHead(404); res.end();
  }
}

const passwordGate = new Set(['GET /api/session', 'POST /api/logout', 'POST /api/student/password']);
// '/api/classes/:id' → regex with named groups
const compile = path => new RegExp('^' + path.replace(/:(\w+)/g, '(?<$1>[\\w-]+)') + '$');

export function createServer({ db: location = ':memory:', admins = [] } = {}) {
  const db = openDb(location);
  const limits = createLimits();
  const ctx = { db, admins, limits };
  const people = accounts(ctx);
  ctx.people = people;
  const modules = [people, works(ctx), gallery(ctx), verify(ctx)];
  const routes = modules.flatMap(m => m.routes).map(([method, path, handler]) => [method, compile(path), handler]);

  routes.push(['DELETE', compile('/api/account'), ({ req, res, user }) => {
    people.signedIn(user);
    if (user.role === 'student') return ctx.deleteStudent(req, res, user);
    return people.deleteStaff(req, res, user);
  }]);

  const server = createHttpServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    try {
      if (url.pathname.startsWith('/api/')) {
        const user = people.currentUser(req);
        let allowed = false;
        for (const [method, pattern, handler] of routes) {
          const match = pattern.exec(url.pathname);
          if (!match) continue;
          allowed = true;
          if (method !== req.method) continue;
          // After a teacher reset, nothing but choosing a new password until the child does it.
          if (user?.mustChange && !passwordGate.has(method + ' ' + url.pathname)) return json(res, 403, { error: 'passwordChange' });
          const result = await handler({ req, res, url, user, params: match.groups || {} });
          if (res.writableEnded) return;
          return result instanceof Reply ? json(res, result.code, result.body) : json(res, 200, result);
        }
        return json(res, allowed ? 405 : 404, { error: allowed ? 'method' : 'missing' });
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'method' });
      await serveStatic(req, res, url.pathname);
    } catch (error) {
      if (error.status) return json(res, error.status, { error: error.key });
      console.error(error);
      if (!res.headersSent) json(res, 500, { error: 'error' });
    }
  });
  server.db = db;
  return server;
}
