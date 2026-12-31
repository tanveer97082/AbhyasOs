#!/usr/bin/env node
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getMimeType, isPathInside, normalizeUrlPath, resolveRequestCandidates } from './dev-server-core.mjs';
import { createPhpRuntime, isPhpRoutePath, isPhpStaticPath } from './php-runtime.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE_ROOT = path.resolve(__dirname, '..');
const WORKSPACE_REAL_ROOT = fs.realpathSync(WORKSPACE_ROOT);

const ANDROID_ASSETS_ROOT = path.join(WORKSPACE_ROOT, 'apps', 'android', 'app', 'src', 'main', 'assets');
const PHP_ROOT = path.join(WORKSPACE_ROOT, 'apps', 'php');
const PHP_PUBLIC_ROOT = path.join(PHP_ROOT, 'public');
const PHP_NOTES_ROOT = path.join(PHP_ROOT, 'data', 'notes_data');

const phpRuntime = createPhpRuntime(PHP_ROOT, path.join(ANDROID_ASSETS_ROOT, 'notes_data'));

const CONFIG = {
  workspaceRoot: WORKSPACE_ROOT,
  primaryRoot: path.join(WORKSPACE_ROOT, 'preview'),
  indexFile: '/index.html',
  assetFallbackRoots: [ANDROID_ASSETS_ROOT],
  notesFallbackRoots: [
    path.join(ANDROID_ASSETS_ROOT, 'notes_data'),
    path.join(WORKSPACE_ROOT, 'tests', 'fixtures', 'notes_data'),
    PHP_NOTES_ROOT,
  ],
};

let cachedLocalChapters = null;
function listLocalChapters() {
  if (cachedLocalChapters) return cachedLocalChapters;
  const results = [];
  function walk(dir, relPrefix) {
    if (!fs.existsSync(dir)) return;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      const rel = relPrefix ? `${relPrefix}/${ent.name}` : ent.name;
      if (ent.isDirectory()) {
        if (ent.name === 'model_papers' || ent.name === 'neet_jee_bank') continue;
        walk(full, rel);
      } else if (ent.isFile() && /^ch\d+\.json$/i.test(ent.name)) {
        results.push(rel);
      }
    }
  }
  walk(PHP_NOTES_ROOT, '');
  cachedLocalChapters = results.sort();
  return cachedLocalChapters;
}

function findExistingFile(candidates) {
  for (const candidate of candidates) {
    try {
      if (!fs.existsSync(candidate)) continue;
      let target = candidate;
      const stat = fs.statSync(target);
      if (stat.isDirectory()) {
        target = path.join(target, 'index.html');
        if (!fs.existsSync(target) || !fs.statSync(target).isFile()) continue;
      } else if (!stat.isFile()) {
        continue;
      }
      const realTarget = fs.realpathSync(target);
      if (!isPathInside(WORKSPACE_REAL_ROOT, realTarget)) continue;
      return realTarget;
    } catch {
      // Try next candidate
    }
  }
  return null;
}

function serveFile(res, method, filePath) {
  const mimeType = getMimeType(filePath);
  res.writeHead(200, {
    'Content-Type': mimeType,
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    'X-Content-Type-Options': 'nosniff',
  });
  if (method === 'HEAD') {
    res.end();
    return;
  }
  const stream = fs.createReadStream(filePath);
  stream.on('error', () => {
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    }
    res.end('Internal Server Error');
  });
  stream.pipe(res);
}

const server = http.createServer(async (req, res) => {
  const method = (req.method || 'GET').toUpperCase();
  const rawUrl = req.url || '/';
  const rawPathOnly = rawUrl.split('?')[0] || '/';
  const urlPath = normalizeUrlPath(rawUrl);

  if (urlPath === null) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  // Convenience redirect for PHP web portal
  if ((method === 'GET' || method === 'HEAD') && (urlPath === '/php' || urlPath === '/php/')) {
    res.writeHead(302, { Location: '/dashboard' });
    res.end();
    return;
  }

  // Preview-only passwordless "View as Admin" session entry (never part of apps/php/ production code)
  if (rawPathOnly === '/__preview/view-as-admin' && (method === 'GET' || method === 'HEAD' || method === 'POST')) {
    await phpRuntime.enterPreviewAdmin(req, res);
    return;
  }

  // Prevent stale service worker caches from colliding between Android (/) and PHP (/dashboard)
  if ((method === 'GET' || method === 'HEAD') && urlPath === '/sw.js') {
    const swBody =
      "self.addEventListener('install',()=>self.skipWaiting());" +
      "self.addEventListener('activate',(e)=>e.waitUntil(caches.keys().then((ks)=>Promise.all(ks.map((k)=>caches.delete(k)))).then(()=>self.clients.claim())));";
    res.writeHead(200, {
      'Content-Type': 'application/javascript; charset=utf-8',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
    });
    res.end(method === 'HEAD' ? undefined : swBody);
    return;
  }

  // Local Android chapters index endpoint
  if ((method === 'GET' || method === 'HEAD') && rawPathOnly === '/api/local-chapters') {
    const payload = JSON.stringify({ chapters: listLocalChapters() });
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(method === 'HEAD' ? undefined : payload);
    return;
  }

  // Real PHP static assets (/assets/*, /icons/*, /favicon.svg, /manifest.webmanifest)
  if ((method === 'GET' || method === 'HEAD') && isPhpStaticPath(urlPath)) {
    const candidate = path.join(PHP_PUBLIC_ROOT, urlPath.slice(1));
    const found = findExistingFile([candidate]);
    if (found) {
      serveFile(res, method, found);
      return;
    }
  }

  // Real PHP 8.5 WebAssembly pages and API routes (/dashboard, /notes, /cbt, /api/*, etc.)
  if (isPhpRoutePath(urlPath)) {
    try {
      await phpRuntime.handleRequest(req, res);
    } catch (err) {
      console.error('[dev-server] PHP runtime error:', err);
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      }
      res.end('PHP preview runtime error');
    }
    return;
  }

  if (method !== 'GET' && method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  const resolved = resolveRequestCandidates(rawUrl, CONFIG);
  if (resolved.status === 400) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }
  if (resolved.status === 204) {
    res.writeHead(204);
    res.end();
    return;
  }

  const filePath = findExistingFile(resolved.candidates);
  if (!filePath) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }

  serveFile(res, method, filePath);
});

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

server.listen(PORT, HOST, () => {
  console.log(`[dev-server] AbhyasOS Android + PHP preview listening on http://${HOST}:${PORT}`);
});
