#!/usr/bin/env node
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getMimeType, isPathInside, resolveRequestCandidates } from './dev-server-core.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE_ROOT = path.resolve(__dirname, '..');
const WORKSPACE_REAL_ROOT = fs.realpathSync(WORKSPACE_ROOT);

const CONFIG = {
  workspaceRoot: WORKSPACE_ROOT,
  primaryRoot: path.join(WORKSPACE_ROOT, 'dashboard-original'),
  notesFallbackRoots: [
    path.join(WORKSPACE_ROOT, 'apps', 'android', 'app', 'src', 'main', 'assets', 'notes_data'),
    path.join(WORKSPACE_ROOT, 'tests', 'fixtures', 'notes_data'),
    path.join(WORKSPACE_ROOT, 'apps', 'php', 'data', 'notes_data'),
  ],
};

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

const server = http.createServer((req, res) => {
  const method = (req.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  const resolved = resolveRequestCandidates(req.url || '/', CONFIG);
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
});

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

server.listen(PORT, HOST, () => {
  console.log(`[dev-server] AbhyasOS portal preview listening on http://${HOST}:${PORT}`);
});
