#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const ROOT = process.cwd();
const USE_PROD_DIST = process.env.CI_STATIC_USE_PROD_DIST === '1';
const DIST_DIR = path.resolve(ROOT, 'apps', 'web', USE_PROD_DIST ? 'dist' : '.dist-e2e');
const ASSETS_DIR = path.resolve(ROOT, 'apps', 'android', 'app', 'src', 'main', 'assets');
const PORT = Number(process.env.CI_TEST_PORT || 4173);

if (!USE_PROD_DIST) {
  const viteBin = path.resolve(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
  const buildEnv = { ...process.env, VITE_USE_AUTH_EMULATOR: '1' };
  delete buildEnv.NODE_OPTIONS;
  const buildRes = spawnSync(
    process.execPath,
    [viteBin, 'build', 'apps/web', '--outDir', '.dist-e2e'],
    {
      cwd: ROOT,
      env: buildEnv,
      stdio: 'inherit',
    },
  );
  if (buildRes.status !== 0) {
    process.exit(buildRes.status ?? 1);
  }
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

function safeResolve(baseDir, relPath) {
  const cleanRel = relPath.replace(/^\/+/, '');
  const resolved = path.resolve(baseDir, cleanRel);
  if (resolved !== baseDir && !resolved.startsWith(baseDir + path.sep)) {
    return null;
  }
  return resolved;
}

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  let baseDir = DIST_DIR;
  let relPath = urlPath;

  if (urlPath.startsWith('/android-portal/')) {
    baseDir = ASSETS_DIR;
    relPath = urlPath.slice('/android-portal/'.length) || 'exam_portal.html';
  } else if (urlPath === '/' || urlPath === '') {
    relPath = 'index.html';
  }

  let filePath = safeResolve(baseDir, relPath);
  if (!filePath || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    if (baseDir === DIST_DIR && !path.extname(relPath)) {
      filePath = path.join(DIST_DIR, 'index.html');
    } else {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Cache-Control': 'no-store',
  });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[ci-static-server] Listening at http://127.0.0.1:${PORT}/`);
});
