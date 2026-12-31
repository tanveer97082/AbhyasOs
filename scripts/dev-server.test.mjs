import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { getMimeType, isPathInside, normalizeUrlPath, resolveRequestCandidates } from './dev-server-core.mjs';

const MOCK_CONFIG = {
  workspaceRoot: '/repo',
  primaryRoot: '/repo/preview',
  indexFile: '/index.html',
  assetFallbackRoots: ['/repo/apps/android/app/src/main/assets'],
  notesFallbackRoots: [
    '/repo/apps/android/app/src/main/assets/notes_data',
    '/repo/tests/fixtures/notes_data',
  ],
};

test('getMimeType maps web and font assets properly', () => {
  assert.equal(getMimeType('/index.html'), 'text/html; charset=utf-8');
  assert.equal(getMimeType('/portal/portal_core.js'), 'application/javascript; charset=utf-8');
  assert.equal(getMimeType('/portal/exam_portal.css'), 'text/css; charset=utf-8');
  assert.equal(getMimeType('/notes_data/subjects_index.json'), 'application/json; charset=utf-8');
  assert.equal(getMimeType('/fonts/NotoNastaliqUrdu.woff2'), 'font/woff2');
  assert.equal(getMimeType('/fonts/Kalam-Regular.ttf'), 'font/ttf');
});

test('normalizeUrlPath rejects directory traversal and malformed encoding', () => {
  assert.equal(normalizeUrlPath('/../etc/passwd'), null);
  assert.equal(normalizeUrlPath('/portal/../../secret'), null);
  assert.equal(normalizeUrlPath('/%E0%A4%A'), null);
  assert.equal(normalizeUrlPath('/foo\\bar'), null);
  assert.equal(normalizeUrlPath('/?mode=dashboard&autostart=1'), '/');
  assert.equal(normalizeUrlPath('/portal/portal_core.js?v=1'), '/portal/portal_core.js');
});

test('isPathInside enforces strict directory prefix containment', () => {
  assert.equal(isPathInside('/repo/preview', '/repo/preview/index.html'), true);
  assert.equal(isPathInside('/repo/preview', '/repo/preview-evil/index.html'), false);
  assert.equal(isPathInside('/repo/preview', '/repo/package.json'), false);
});

test('resolveRequestCandidates maps root, portal assets, favicon, and notes fallbacks', () => {
  const rootRes = resolveRequestCandidates('/', MOCK_CONFIG);
  assert.equal(rootRes.status, 200);
  assert.deepEqual(rootRes.candidates, [path.resolve('/repo/preview/index.html')]);

  const portalRes = resolveRequestCandidates('/portal/portal_core.js', MOCK_CONFIG);
  assert.equal(portalRes.status, 200);
  assert.deepEqual(portalRes.candidates, [
    path.resolve('/repo/preview/portal/portal_core.js'),
    path.resolve('/repo/apps/android/app/src/main/assets/portal/portal_core.js'),
  ]);

  const favRes = resolveRequestCandidates('/favicon.ico', MOCK_CONFIG);
  assert.equal(favRes.status, 204);

  const notesRes = resolveRequestCandidates('/notes_data/class10/biology/ch01.json', MOCK_CONFIG);
  assert.equal(notesRes.status, 200);
  assert.deepEqual(notesRes.candidates, [
    path.resolve('/repo/preview/notes_data/class10/biology/ch01.json'),
    path.resolve('/repo/apps/android/app/src/main/assets/notes_data/class10/biology/ch01.json'),
    path.resolve('/repo/tests/fixtures/notes_data/class10/biology/ch01.json'),
  ]);

  const badRes = resolveRequestCandidates('/%2e%2e/package.json', MOCK_CONFIG);
  assert.equal(badRes.status, 400);
  assert.deepEqual(badRes.candidates, []);
});
