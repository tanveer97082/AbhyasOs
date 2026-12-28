#!/usr/bin/env node
/**
 * Phase 11.2 — Contract and compatibility tests (Admin Upgradation Plan)
 *
 * "PHP, Android, web, API, and content schemas ke contract tests with
 * old-schema migration fixtures add karein."
 *
 * Covers:
 *   1. PHP compatibility: `php -l` on every PHP file under apps/php/src,
 *      apps/php/public and scripts/.
 *   2. Controller method existence: every controller-backed route declared in
 *      apps/php/public/index.php maps to a real class + method (reflection,
 *      no DB).
 *   3. API contract tests: critical /api and /api/v1 endpoints exist, respond
 *      with expected status codes, return the {ok, ...} success envelope and
 *      the {ok:false, error} error envelope, and enforce auth scopes (401
 *      unauthenticated / 403 forbidden where required).
 *   4. Content schema contract tests: sample chapter JSONs from
 *      apps/php/data/notes_data/ are validated against the canonical chapter
 *      schema; missing / extra / type-error fields are reported.
 *   5. Old-schema migration: an old-schema chapter fixture
 *      (apps/php/data/notes_data/_fixtures/old-schema-chapter.json) is mapped
 *      to the new schema via scripts/migrate-old-schema.mjs and the output is
 *      asserted schema-valid.
 *   6. Android contract test approach: designed/documented only (no Android
 *      SDK compilation), per the Phase 11.2 constraint.
 *
 * Strategy: PHP lint + reflection + schema + migration tests need no server.
 * API contract tests boot PHP's built-in server against a fresh isolated
 * SQLite DB (so `claim-admin` can create a super_admin), then hit endpoints
 * over plain HTTP carrying a session cookie + CSRF token + Bearer JWT.
 *
 * Chale: (Hinglish) Ye script PHP files ki syntax, controller route-method
 * mapping, API contracts, content schema validation aur purane schema ke
 * migration ki jaanch karti hai. Har check ka alag PASS/FAIL hota hai.
 *
 * Limitations:
 *   - Needs PHP CLI + a writable apps/php/database + data/notes_data.
 *   - Android-side coverage is designed/documented only (no SDK build).
 *   - /api/v1/health and /api/v1/backup are feature-flag gated (default off),
 *     so they are intentionally not asserted as 200 here.
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

import {
  migrateChapter,
  validateChapter,
  NEW_CHAPTER_SCHEMA,
} from './migrate-old-schema.mjs';

const ROOT = process.cwd();
const PHP_DIR = path.join(ROOT, 'apps', 'php');
const PUBLIC_DIR = path.join(PHP_DIR, 'public');
const SCRIPTS_DIR = path.join(ROOT, 'scripts');
const NOTES_DATA_DIR = path.join(PHP_DIR, 'data', 'notes_data');

// Fresh isolated DB (fresh schema, no pre-existing admin -> claim-admin works).
const TEST_DB = path.join(PHP_DIR, 'database', 'test-contracts.sqlite');
const SESSION_DIR = path.join(PHP_DIR, 'data', 'sessions-contracts');

const PHP_PORT = 8155;
const BASE = `http://127.0.0.1:${PHP_PORT}`;

const ADMIN_PASSWORD = 'AbhyasOs.Contract.2027!Admin'; // >= 10 chars
const STUDENT_PASSWORD = 'ContractStudent.2027!'; // >= 10 chars

// Canonical sample chapters (current new-schema shape) for content contract tests.
const SAMPLE_CHAPTERS = [
  path.join(NOTES_DATA_DIR, 'mathematics', 'ch01.json'),
  path.join(NOTES_DATA_DIR, 'urdu', 'ch01.json'),
  path.join(NOTES_DATA_DIR, 'physics', 'ch02.json'),
];
const OLD_FIXTURE = path.join(
  NOTES_DATA_DIR,
  '_fixtures',
  'old-schema-chapter.json',
);

let phpServer = null;
// Session + CSRF state carried across requests (cookie-gated mutations need both).
let cookieHeader = '';
let csrfToken = '';
let adminToken = '';
let studentToken = '';

let passes = 0;
let fails = 0;
const results = [];

function ok(name, cond, detail = '') {
  if (cond) {
    passes++;
    console.log(`  [PASS] ${name}${detail ? ` — ${detail}` : ''}`);
    results.push({ name, pass: true });
  } else {
    fails++;
    console.error(`  [FAIL] ${name}${detail ? ` — ${detail}` : ''}`);
    results.push({ name, pass: false });
  }
}

function http(method, url, body, extraHeaders = {}) {
  const headers = { ...extraHeaders };
  if (cookieHeader) headers.Cookie = cookieHeader;
  if (csrfToken && !['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    headers['X-CSRF-Token'] = csrfToken;
  }
  const init = { method, headers };
  if (body !== undefined && !['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    if (typeof body === 'string' || body instanceof FormData) {
      init.body = body;
    } else {
      headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(body);
    }
  }
  return fetch(url, init).then(async (res) => {
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      // non-JSON body
    }
    return { status: res.status, statusText: res.statusText, body: text, json, headers: res.headers };
  });
}

/** Capture Set-Cookie (abhyasos_sid) so later requests reuse the same PHP session. */
const sessionCookies = new Map();
function extractSession(res) {
  const setCookie = res.headers.get('set-cookie') || res.headers.get('Set-Cookie');
  if (setCookie) {
    const list = Array.isArray(setCookie) ? setCookie : [setCookie];
    for (const c of list) {
      const m = c.match(/^\s*([^=]+)=([^;]*);?/);
      if (m) {
        const name = m[1], value = m[2];
        if (name === 'abhyasos_sid' || name === 'PHPSESSID') {
          if (value === '') sessionCookies.delete(name);
          else sessionCookies.set(name, value);
        }
      }
    }
  }
  cookieHeader = [...sessionCookies.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
}

/**
 * Same as http() but carries no session cookie: represents a fully unauthenticated
 * (guest) request. Needed because claim-admin leaves an admin session cookie in
 * cookieHeader that would otherwise authenticate subsequent requests.
 */
async function httpGuest(method, url, body) {
  const savedCookie = cookieHeader;
  cookieHeader = '';
  try {
    return await http(method, url, body);
  } finally {
    cookieHeader = savedCookie;
  }
}

async function waitForServer() {
  for (let i = 0; i < 80; i++) {
    await new Promise((r) => setTimeout(r, 250));
    try {
      await http('GET', `${BASE}/api/health`);
      return true;
    } catch {
      // not up yet
    }
  }
  return false;
}

async function flow(name, fn) {
  console.log(`\n== ${name} ==`);
  try {
    await fn();
  } catch (err) {
    fails++;
    console.error(`  [FAIL] ${name} — threw: ${err.message}`);
    results.push({ name, pass: false });
  }
}

/** Assert the standard success envelope {ok: true, ...} for a 200 response. */
function assertOkResponse(label, res) {
  ok(`${label} HTTP 200`, res.status === 200, `got ${res.status}`);
  const j = res.json;
  ok(`${label} ok=true`, j && j.ok === true, `body=${res.body.slice(0, 120)}`);
  return j;
}

/** Assert the standard error envelope {ok:false, error: string} for 4xx/5xx. */
function assertErrorEnvelope(label, res, expectedStatus) {
  ok(`${label} HTTP ${expectedStatus}`, res.status === expectedStatus, `got ${res.status}`);
  const j = res.json;
  ok(`${label} ok=false`, j && j.ok === false, `body=${res.body.slice(0, 120)}`);
  ok(`${label} error string`, typeof j?.error === 'string');
}

/** Recursively list every .php file under a directory. */
function listPhpFiles(dir) {
  const out = [];
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...listPhpFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.php')) {
      out.push(full);
    }
  }
  return out;
}

/**
 * 1. PHP compatibility: `php -l` on every PHP file.
 */
async function phpCompatibilityFlow() {
  const phpFiles = [
    ...listPhpFiles(path.join(PHP_DIR, 'src')),
    ...listPhpFiles(PUBLIC_DIR),
    ...fs.readdirSync(SCRIPTS_DIR)
      .filter((f) => f.endsWith('.php'))
      .map((f) => path.join(SCRIPTS_DIR, f)),
  ];
  phpFiles.sort();
  let linted = 0;
  let lintFails = 0;
  const lintFailures = [];
  for (const file of phpFiles) {
    const res = await new Promise((resolve) => {
      const proc = spawn('php', ['-l', file], { stdio: ['ignore', 'pipe', 'pipe'] });
      let stdout = '';
      proc.stdout.on('data', (d) => (stdout += d.toString()));
      proc.on('close', (code) => resolve({ code, stdout, file }));
    });
    linted++;
    if (res.code === 0) {
      // Only print the one-line summary per file to keep output readable.
      const line = res.stdout.trim().split('\n').pop();
      console.log(`  [php -l] ${path.relative(ROOT, res.file)} — ${line}`);
    } else {
      lintFails++;
      lintFailures.push(`${res.file}: ${res.stdout.trim().slice(0, 200)}`);
      console.error(`  [php -l] ${path.relative(ROOT, res.file)} — SYNTAX ERROR`);
    }
  }
  ok(`PHP syntax checked ${linted} files`, lintFails === 0, lintFails ? lintFailures.join(' | ') : 'all pass');
}

/**
 * 2. Controller method existence: reflect on controllers, no DB.
 */
async function controllerMethodFlow() {
  const proc = spawn('php', [path.join(SCRIPTS_DIR, 'php-contract-lint.php')], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stdout = '';
  let stderr = '';
  proc.stdout.on('data', (d) => (stdout += d.toString()));
  proc.stderr.on('data', (d) => (stderr += d.toString()));
  const code = await new Promise((r) => proc.on('close', r));
  let summary = null;
  try {
    const lastLine = stdout.trim().split('\n').pop();
    summary = JSON.parse(lastLine);
  } catch {
    summary = { passed: false, total: 0, failed: 1, reason: `unparseable output: ${stdout.slice(0, 200)} ${stderr.slice(0, 200)}` };
  }
  ok(
    `Controller method existence: ${summary.total ?? 0} route-method checks`,
    summary.passed === true && (summary.failed ?? 0) === 0,
    summary.failed ? `failed=${summary.failed}` : 'all controllers/methods exist',
  );
  if (!summary.passed && Array.isArray(summary.checks)) {
    for (const c of summary.checks) {
      if (!c.ok) {
        console.error(`    ${c.method} ${c.path} → ${c.class}::${c.controllerMethod}() : ${c.reason}`);
      }
    }
  }
}

/**
 * 3 & 5. Content schema contract tests + old-schema migration tests.
 * These need no server; they validate JSON files in memory.
 */
async function contentSchemaFlow() {
  // 3a. Current (new-shape) chapter samples should validate cleanly.
  for (const file of SAMPLE_CHAPTERS) {
    let data;
    try {
      data = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (err) {
      ok(`Content schema: ${path.relative(ROOT, file)} loads`, false, err.message);
      continue;
    }
    ok(`Content schema: ${path.relative(ROOT, file)} loads as JSON`, typeof data === 'object' && data !== null);
    const report = validateChapter(data);
    ok(
      `Content schema: ${path.relative(ROOT, file)} valid (required fields)`,
      report.valid,
      `missing=${JSON.stringify(report.missing)} typeErrors=${JSON.stringify(report.typeErrors)}`,
    );
    if (report.recommendedMissing.length) {
      console.log(
        `    [info] ${path.relative(ROOT, file)} recommended missing: ${JSON.stringify(report.recommendedMissing)}`,
      );
    }
    if (report.extra.length) {
      console.log(`    [info] ${path.relative(ROOT, file)} extra fields: ${JSON.stringify(report.extra)}`);
    }
  }

  // 3b. The old-schema fixture should be INVALID pre-migration (demonstrates the report).
  let oldFixture;
  try {
    oldFixture = JSON.parse(fs.readFileSync(OLD_FIXTURE, 'utf8'));
  } catch (err) {
    ok(`Old-schema fixture: ${path.relative(ROOT, OLD_FIXTURE)} loads`, false, err.message);
    return;
  }
  ok(`Old-schema fixture: ${path.relative(ROOT, OLD_FIXTURE)} loads`, typeof oldFixture === 'object' && oldFixture !== null);
  const before = validateChapter(oldFixture);
  ok(
    'Old-schema fixture reports missing fields pre-migration',
    before.missing.length > 0,
    `missing=${JSON.stringify(before.missing)} extra=${JSON.stringify(before.extra)}`,
  );
  ok(
    'Old-schema fixture uses renamed field names (title/body/status)',
    'title' in oldFixture && 'body' in oldFixture && 'status' in oldFixture,
  );
}

/**
 * 5. Old-schema migration: map fixture -> new schema, assert output matches.
 */
async function migrationFlow() {
  const oldFixture = JSON.parse(fs.readFileSync(OLD_FIXTURE, 'utf8'));
  const migrated = migrateChapter(oldFixture);
  const after = validateChapter(migrated);
  ok('Migration output is schema-valid', after.valid, `missing=${JSON.stringify(after.missing)} typeErrors=${JSON.stringify(after.typeErrors)}`);
  ok('Old renamed fields removed from top level', !('title' in migrated) && !('body' in migrated) && !('status' in migrated));
  ok('id preserved', migrated.id === oldFixture.id);
  ok('title -> titleEnglish mapped', migrated.titleEnglish === oldFixture.title);
  ok('body -> overview mapped', migrated.overview === oldFixture.body);
  ok('status -> publishStatus mapped', migrated.publishStatus === oldFixture.status);
  ok('publishStatus is a valid enum', ['draft','published','archived','scheduled'].includes(migrated.publishStatus));
  ok('language is a valid enum', ['en','hi','ur'].includes(migrated.language));
  ok('Defaults fill missing required fields', Array.isArray(migrated.keyPointGroups) && Array.isArray(migrated.definitions));
  ok('migratedFrom provenance recorded', typeof migrated.migratedFrom === 'object' && Array.isArray(migrated.migratedFrom.renamedFields));
}

/**
 * Boot the PHP built-in server on an isolated port + fresh test DB.
 * Returns the child process or null if it never became ready.
 */
async function bootPhpServer() {
  fs.mkdirSync(SESSION_DIR, { recursive: true });
  if (fs.existsSync(TEST_DB)) fs.rmSync(TEST_DB, { force: true });
  for (const ext of ['-wal', '-shm']) {
    if (fs.existsSync(TEST_DB + ext)) fs.rmSync(TEST_DB + ext, { force: true });
  }

  phpServer = spawn('php', [
    '-d', 'memory_limit=512M',
    '-d', `session.save_path=${SESSION_DIR}`,
    '-S', `127.0.0.1:${PHP_PORT}`,
    '-t', PUBLIC_DIR,
    'index.php',
  ], {
    cwd: PUBLIC_DIR,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: {
      ...process.env,
      APP_ENV: 'testing',
      DB_DRIVER: 'sqlite',
      DB_SQLITE_PATH: TEST_DB,
      NOTES_DATA_DIR: NOTES_DATA_DIR,
    },
  });

  let phpStderr = '';
  phpServer.stderr.on('data', (d) => { phpStderr += d.toString(); });

  const ready = await waitForServer();
  if (!ready) {
    try { phpServer.kill(); } catch { /* ignore */ }
    phpServer = null;
    console.error(`  [info] PHP CLI server did not become ready on port ${PHP_PORT}: ${phpStderr.slice(-500)}`);
    return null;
  }
  return phpServer;
}

async function cleanupServer() {
  try {
    if (phpServer) phpServer.kill();
  } catch { /* ignore */ }
  phpServer = null;
  if (fs.existsSync(TEST_DB)) fs.rmSync(TEST_DB, { force: true });
  for (const ext of ['-wal', '-shm']) {
    if (fs.existsSync(TEST_DB + ext)) fs.rmSync(TEST_DB + ext, { force: true });
  }
  if (fs.existsSync(SESSION_DIR)) fs.rmSync(SESSION_DIR, { recursive: true, force: true });
}

/**
 * 4. API contract tests: /api and /api/v1 endpoints, status codes, response
 * shape, auth scopes (401/403). Requires the booted server + auth tokens.
 */
async function apiContractFlows() {
  // --- Auth setup: claim-admin (super_admin), then register + login student.
  await flow('API auth: claim-admin creates super_admin (fresh DB)', async () => {
    const res = await http('POST', `${BASE}/api/auth/claim-admin`, {
      name: 'Contract Test Admin',
      email: 'contract-admin@abhyasos.local',
      password: ADMIN_PASSWORD,
    });
    extractSession(res);
    const j = res.json;
    ok('claim-admin HTTP 201', res.status === 201, `got ${res.status}`);
    ok('claim-admin ok=true', j?.ok === true);
    ok('claim-admin token present', typeof j?.token === 'string' && j.token.length > 0);
    ok('claim-admin csrf present', typeof j?.csrfToken === 'string' && j.csrfToken.length > 0);
    ok('claim-admin role super_admin', j?.user?.role === 'super_admin');
    adminToken = j?.token ?? '';
    csrfToken = j?.csrfToken ?? csrfToken;
  });

  await flow('API auth: register + login as student', async () => {
    const email = `contract_student_${Date.now()}@abhyasos.test`;
    const reg = await http('POST', `${BASE}/api/auth/register`, {
      name: 'Contract Test Student', email, password: STUDENT_PASSWORD,
    });
    extractSession(reg);
    csrfToken = reg.json?.csrfToken ?? csrfToken;
    ok('register HTTP 201', reg.status === 201, `got ${reg.status}`);
    ok('register ok=true', reg.json?.ok === true);
    ok('register role student', reg.json?.user?.role === 'student');

    const login = await http('POST', `${BASE}/api/auth/login`, {
      email, password: STUDENT_PASSWORD,
    });
    extractSession(login);
    csrfToken = login.json?.csrfToken ?? csrfToken;
    studentToken = login.json?.token ?? '';
    ok('student login HTTP 200', login.status === 200, `got ${login.status}`);
    ok('student login ok=true', login.json?.ok === true);
    ok('student login role student', login.json?.user?.role === 'student');
  });

  // --- Public /api endpoints (no auth) + response shape.
  await flow('API: GET /api/health public', async () => {
    const res = await http('GET', `${BASE}/api/health`);
    assertOkResponse('/api/health', res);
  });

  await flow('API: GET /api/content/health public', async () => {
    const res = await http('GET', `${BASE}/api/content/health`);
    assertOkResponse('/api/content/health', res);
  });

  await flow('API: GET /api/subjects public', async () => {
    const res = await http('GET', `${BASE}/api/subjects`);
    const j = assertOkResponse('/api/subjects', res);
    ok('/api/subjects subjects is array', Array.isArray(j?.subjects));
  });

  await flow('API: GET /api/taxonomy public', async () => {
    const res = await http('GET', `${BASE}/api/taxonomy`);
    assertOkResponse('/api/taxonomy', res);
  });

  await flow('API: GET /api/feeds/official?type=notices public', async () => {
    const res = await http('GET', `${BASE}/api/feeds/official?type=notices`);
    const j = assertOkResponse('/api/feeds/official', res);
    ok('/api/feeds/official data is array', Array.isArray(j?.data));
  });

  // --- Public /api/v1 discovery + contract endpoints.
  await flow('API: GET /api/v1 discovery', async () => {
    const res = await http('GET', `${BASE}/api/v1`);
    const j = assertOkResponse('/api/v1', res);
    ok('/api/v1 version=v1', j?.version === 'v1');
    ok('/api/v1 resources is array', Array.isArray(j?.resources));
  });

  await flow('API: GET /api/v1/admin/contract public', async () => {
    const res = await http('GET', `${BASE}/api/v1/admin/contract`);
    assertOkResponse('/api/v1/admin/contract', res);
  });

  // --- Auth-scoped /api/v1 endpoints.
  await flow('API: GET /api/v1/notes without auth -> 401', async () => {
    const res = await httpGuest('GET', `${BASE}/api/v1/notes`);
    assertErrorEnvelope('/api/v1/notes (no auth)', res, 401);
  });

  await flow('API: GET /api/v1/notes with student token -> 200', async () => {
    const res = await http('GET', `${BASE}/api/v1/notes`, null, {
      Authorization: `Bearer ${studentToken}`,
    });
    const j = assertOkResponse('/api/v1/notes (student)', res);
    ok('/api/v1/notes items is array', Array.isArray(j?.items));
  });

  await flow('API: GET /api/v1/users with student token -> 403 (no users.list)', async () => {
    const res = await http('GET', `${BASE}/api/v1/users`, null, {
      Authorization: `Bearer ${studentToken}`,
    });
    assertErrorEnvelope('/api/v1/users (student)', res, 403);
  });

  await flow('API: GET /api/v1/users with admin token -> 200', async () => {
    const res = await http('GET', `${BASE}/api/v1/users`, null, {
      Authorization: `Bearer ${adminToken}`,
    });
    const j = assertOkResponse('/api/v1/users (admin)', res);
    ok('/api/v1/users items is array', Array.isArray(j?.items));
  });

  await flow('API: GET /api/v1/jobs without auth -> 401', async () => {
    const res = await httpGuest('GET', `${BASE}/api/v1/jobs`);
    assertErrorEnvelope('/api/v1/jobs (no auth)', res, 401);
  });

  await flow('API: GET /api/v1/jobs with student token -> 403 (not staff)', async () => {
    const res = await http('GET', `${BASE}/api/v1/jobs`, null, {
      Authorization: `Bearer ${studentToken}`,
    });
    assertErrorEnvelope('/api/v1/jobs (student)', res, 403);
  });

  // --- 404 for unknown endpoint + error envelope.
  await flow('API: GET /api/v1/no-such-endpoint -> 404', async () => {
    const res = await http('GET', `${BASE}/api/v1/no-such-endpoint`);
    assertErrorEnvelope('/api/v1/no-such-endpoint', res, 404);
  });

  // --- Legacy /api shaped response with auth.
  await flow('API: GET /api/auth/me with admin token -> 200', async () => {
    const res = await http('GET', `${BASE}/api/auth/me`, null, {
      Authorization: `Bearer ${adminToken}`,
    });
    const j = assertOkResponse('/api/auth/me (admin)', res);
    ok('/api/auth/me user present', typeof j?.user?.id === 'number' && j.user.id > 0);
  });
}

/**
 * 6. Android contract test approach (designed/documented only).
 * No Android SDK compilation/build is attempted here.
 */
function printAndroidContractDesign() {
  console.log('\n== Android contract test approach (design only, no SDK build) ==');
  const lines = [
    'Scope: Android contract tests mirror the PHP API/content contracts on the',
    'Android side, without attempting Gradle compilation in this repo.',
    '',
    'Where they would live: apps/android/app/src/androidTest/java/com/abhyasos/contract/',
    '',
    '1) API contract (MockWebServer, instrumented on emulator/device):',
    '   - Assert base URL + /api/v1/* paths resolve and return HTTP 200/401/403/404.',
    '   - Assert response envelope {ok, ...} on 200 and {ok:false, error} on errors.',
    '   - Assert auth scopes: requests without a Firebase ID token get 401;',
    '     non-staff tokens on admin endpoints (/api/v1/users) get 403.',
    '   - Use OkHttp3 MockWebServer with canned JSON; run with connectedAndroidTest.',
    '',
    '2) Content schema contract (Robolectric/JVM unit tests, no device):',
    '   - Load sample chapter JSON from assets (notes_data/<subject>/chNN.json).',
    '   - Assert required fields present & typed (id, unitId, unitLabel, titleHindi,',
    '     titleEnglish, bsebMarksRange, overview, keyPointGroups[], definitions[]).',
    '   - Report missing/extra fields (same report shape as the PHP contract test).',
    '',
    '3) Old-schema migration contract:',
    '   - Ship the same migration logic as scripts/migrate-old-schema.mjs (port to',
    '     Kotlin) and assert old fixture -> new schema output is valid and no old',
    '     field names (title/body/status) remain at top level.',
    '',
    '4) Web contract: covered by Phase 11.1 critical-flow checks + this script’s',
    '   PHP/API tests; the PHP portal boot test (test-portal-boot.mjs) validates',
    '   the Android WebView portal renders for each mode.',
    '',
    'Not attempted here: Gradle/Android SDK compilation (device/emulator not',
    'available in this environment). Enable with `./gradlew connectedAndroidTest`',
    'on a machine with an Android SDK + emulator.',
  ];
  for (const line of lines) {
    console.log(line);
  }
}

async function main() {
  // ---- Non-server tests (no PHP server needed) ----
  await flow('PHP: php -l on all PHP files', phpCompatibilityFlow);
  await flow('PHP: controller method existence for key routes', controllerMethodFlow);
  await flow('Content schema: validate sample chapter JSONs', contentSchemaFlow);
  await flow('Old-schema migration: fixture -> new schema', migrationFlow);

  // ---- Server-based API contract tests ----
  const server = await bootPhpServer();
  if (server) {
    phpServer = server;
    try {
      await flow('API: /api and /api/v1 endpoints, status, shape, auth scopes', apiContractFlows);
    } finally {
      await cleanupServer();
    }
  } else {
    console.log('\n== API: /api and /api/v1 endpoints (SKIPPED — PHP server not ready) ==');
    const skipped = [
      'API: GET /api/health public',
      'API: GET /api/content/health public',
      'API: GET /api/subjects public',
      'API: GET /api/taxonomy public',
      'API: GET /api/feeds/official?type=notices public',
      'API: GET /api/v1 discovery',
      'API: GET /api/v1/admin/contract public',
      'API: GET /api/v1/notes without auth -> 401',
      'API: GET /api/v1/notes with student token -> 200',
      'API: GET /api/v1/users with student token -> 403 (no users.list)',
      'API: GET /api/v1/users with admin token -> 200',
      'API: GET /api/v1/jobs without auth -> 401',
      'API: GET /api/v1/jobs with student token -> 403 (not staff)',
      'API: GET /api/v1/no-such-endpoint -> 404',
      'API: GET /api/auth/me with admin token -> 200',
      'API auth: claim-admin creates super_admin (fresh DB)',
      'API auth: register + login as student',
    ];
    for (const name of skipped) {
      fails++;
      console.error(`  [FAIL] ${name} — PHP server not available`);
      results.push({ name, pass: false });
    }
  }

  // ---- Android contract design (documentation only) ----
  printAndroidContractDesign();

  // ---- Summary ----
  console.log(`\n=======================================================================`);
  console.log(`[test-contracts] ${passes} passed, ${fails} failed`);
  if (fails > 0) {
    console.log('Failures:');
    for (const r of results) {
      if (!r.pass) console.log(`  - ${r.name}`);
    }
  }
  console.log('=======================================================================');
  process.exit(fails > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(`[test-contracts] fatal: ${err.message}`);
  console.error(err.stack);
  process.exit(1);
});
