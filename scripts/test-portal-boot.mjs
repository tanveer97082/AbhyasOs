#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = process.cwd();
const ASSETS_DIR = path.join(ROOT, 'apps', 'android', 'app', 'src', 'main', 'assets');
const PORTAL_DIR = path.join(ASSETS_DIR, 'portal');
const SUBJECTS_INDEX_PATH = path.join(ASSETS_DIR, 'notes_data', 'subjects_index.json');

function fail(msg) {
  console.error(`[test-portal-boot] FAIL: ${msg}`);
  process.exit(1);
}

const REQUIRED_PORTAL_JS = [
  'portal_loader.js',
  'portal_core.js',
  'portal_comm_admin.js',
  'portal_mode_dashboard.js',
  'portal_mode_revision.js',
  'portal_mode_tests.js',
];
for (const file of REQUIRED_PORTAL_JS) {
  const full = path.join(PORTAL_DIR, file);
  if (!fs.existsSync(full)) {
    fail(`Missing compiled portal bundle: ${full}. Run 'npm run build:portal'.`);
  }
}
if (!fs.existsSync(SUBJECTS_INDEX_PATH)) {
  fail(`Missing subjects_index.json: ${SUBJECTS_INDEX_PATH}`);
}

const portalBundles = Object.fromEntries(
  REQUIRED_PORTAL_JS.map((f) => [f, fs.readFileSync(path.join(PORTAL_DIR, f), 'utf8')])
);
const idxJson = fs.readFileSync(SUBJECTS_INDEX_PATH, 'utf8');
const idx = JSON.parse(idxJson);
if (!Array.isArray(idx) || idx.length < 7) {
  fail(`Expected at least 7 subjects in subjects_index.json, got ${Array.isArray(idx) ? idx.length : typeof idx}`);
}

const makeEl = () => ({
  innerHTML: '',
  textContent: '',
  value: '',
  checked: false,
  disabled: false,
  style: { setProperty() {}, removeProperty() {} },
  className: '',
  classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
  setAttribute() {},
  getAttribute() { return ''; },
  removeAttribute() {},
  addEventListener() {},
  removeEventListener() {},
  querySelector() { return null; },
  querySelectorAll() { return []; },
  appendChild() {},
  insertBefore() {},
  remove() {},
  scrollTo() {},
  scrollIntoView() {},
  scrollLeft: 0,
  scrollTop: 0,
  scrollWidth: 0,
  clientWidth: 412,
  dataset: {},
  focus() {},
  blur() {},
  closest() { return null; },
  matches() { return false; },
});

const savedAnalyticsFixture = {
  history: [
    {
      id: 'smoke_test_1',
      subjectId: 'biology',
      subjectHindi: 'जीव विज्ञान',
      subjectEnglish: 'Biology',
      score: 56,
      maxMarks: 70,
      accuracyPct: 80,
      durationSec: 420,
      createdAt: new Date().toISOString(),
    },
  ],
  subjectStats: {
    biology: { attempts: 1, bestPct: 80, totalScore: 56, totalMarks: 70 },
  },
  chapterStats: {},
};

for (const mode of ['dashboard', 'revision', 'tests', 'notices', 'notices-sync-fallback']) {
  const effectiveMode = mode === 'notices-sync-fallback' ? 'notices' : mode;
  const appEl = makeEl();
  const noticesListEl = makeEl();
  const docEl = makeEl();
  const doc = {
    documentElement: docEl,
    head: makeEl(),
    body: makeEl(),
    activeElement: null,
    getElementById: (id) => (id === 'app' ? appEl : makeEl()),
    querySelector: (sel) => (sel === '[data-portal-notices-list]' ? noticesListEl : null),
    querySelectorAll: () => [],
    createElement: () => makeEl(),
    addEventListener: () => {},
    removeEventListener: () => {},
  };

  const ls = new Map();
  ls.set('bseb_onboarding_done', '1'); // existing user: setup wizard must not block dashboard
  const runtimeErrors = [];
  const roleChromeCalls = [];
  let savedAnalyticsCallCount = 0;
  let mockAuthState = { configured: true, signedIn: false, isAdmin: false, role: 'student' };

  const win = {
    location: {
      search: `?mode=${effectiveMode}`,
      href: `https://appassets.androidplatform.net/assets/exam_portal.html?mode=${effectiveMode}`,
    },
    localStorage: {
      getItem: (k) => (ls.has(k) ? ls.get(k) : null),
      setItem: (k, v) => ls.set(k, String(v)),
      removeItem: (k) => ls.delete(k),
    },
    AndroidBridge: {
      getStudyMedium: () => 'hi',
      getActiveLanguageSubject: () => 'hindi',
      getEnabledSubjectsJson: () =>
        JSON.stringify(['biology', 'physics', 'chemistry', 'mathematics', 'hindi', 'english', 'urdu']),
      getDefaultPracticeMode: () => 'timed',
      getSubjectsIndexJson: () => idxJson,
      getSubjectJson: (sid, chJson) => {
        const sub = idx.find((s) => (s.id || s.i) === sid);
        if (!sub) return '{}';
        let ids = [];
        try {
          ids = JSON.parse(chJson || '[]');
        } catch {
          ids = [];
        }
        const idSet = new Set(Array.isArray(ids) ? ids : []);
        const chList = Array.isArray(sub.c) ? sub.c : [];
        const chapters = chList
          .filter((c) => idSet.size === 0 || idSet.has(c.i))
          .slice(0, 3)
          .map((c) => {
            try {
              return JSON.parse(fs.readFileSync(path.join(ASSETS_DIR, 'notes_data', c.f), 'utf8'));
            } catch {
              // Post-seed-shrink: chapter bodies ship via bundles/live Worker,
              // not APK assets — missing locally is expected, skip silently.
              return null;
            }
          })
          .filter(Boolean);
        return JSON.stringify({
          id: sid,
          nameHindi: sub.h,
          nameEnglish: sub.e,
          chapters,
        });
      },
      getPracticeBankJson: (sid) => {
        try {
          return fs.readFileSync(path.join(ASSETS_DIR, 'notes_data', 'practice_bank', `${sid}.json`), 'utf8');
        } catch {
          // Post-seed-shrink: practice banks ship via bundles/live Worker, not APK assets.
          return '[]';
        }
      },
      getModelPapersJson: () =>
        fs.readFileSync(path.join(ASSETS_DIR, 'notes_data', 'model_papers', 'index.json'), 'utf8'),
      getTopicTaxonomyJson: () =>
        fs.readFileSync(path.join(ASSETS_DIR, 'notes_data', 'topic_taxonomy.json'), 'utf8'),
      getTopicTaxonomyJsonAsync: (cbId) => {
        const json = fs.readFileSync(path.join(ASSETS_DIR, 'notes_data', 'topic_taxonomy.json'), 'utf8');
        Promise.resolve().then(() => {
          if (typeof ctx.window.__resolveBridgePromise === 'function') {
            ctx.window.__resolveBridgePromise(cbId, json);
          }
        });
      },
      getSubjectsIndexJsonAsync: (cbId) => {
        const json = fs.readFileSync(path.join(ASSETS_DIR, 'notes_data', 'subjects_index.json'), 'utf8');
        Promise.resolve().then(() => {
          if (typeof ctx.window.__resolveBridgePromise === 'function') {
            ctx.window.__resolveBridgePromise(cbId, json);
          }
        });
      },
      getSubjectJsonAsync: (_subjectId, _chIds, cbId) => {
        Promise.resolve().then(() => {
          if (typeof ctx.window.__resolveBridgePromise === 'function') {
            ctx.window.__resolveBridgePromise(cbId, '{}');
          }
        });
      },
      getModelPapersJsonAsync: (cbId) => {
        const json = fs.readFileSync(path.join(ASSETS_DIR, 'notes_data', 'model_papers', 'index.json'), 'utf8');
        Promise.resolve().then(() => {
          if (typeof ctx.window.__resolveBridgePromise === 'function') {
            ctx.window.__resolveBridgePromise(cbId, json);
          }
        });
      },
      getModelPaperJsonAsync: (_paperId, cbId) => {
        Promise.resolve().then(() => {
          if (typeof ctx.window.__resolveBridgePromise === 'function') {
            ctx.window.__resolveBridgePromise(cbId, '{}');
          }
        });
      },
      getPracticeBankJsonAsync: (_subjectId, cbId) => {
        Promise.resolve().then(() => {
          if (typeof ctx.window.__resolveBridgePromise === 'function') {
            ctx.window.__resolveBridgePromise(cbId, '{}');
          }
        });
      },
      getFirebaseIdTokenAsync: (cbId) => {
        Promise.resolve().then(() => {
          if (typeof ctx.window.__resolveBridgePromise === 'function') {
            ctx.window.__resolveBridgePromise(cbId, 'mock-firebase-id-token');
          }
        });
      },
      isNetworkMetered: () => false,
      getAnalyticsJson: () => JSON.stringify(savedAnalyticsFixture),
      saveAnalyticsJson: () => { savedAnalyticsCallCount += 1; },
      getThemeMode: () => 'abhyas-dark',
      getGoogleAuthStateJson: () => JSON.stringify(mockAuthState),
      syncRoleChrome: (effRole, demoActive) => { roleChromeCalls.push([String(effRole || ''), Boolean(demoActive)]); },
      getStudentProfileJson: () =>
        JSON.stringify({ studentName: 'Student', district: 'Patna', dailyTargetGoal: 3 }),
      getExamEnvironmentStatusJson: () => JSON.stringify({}),
      getOfflineAiModelStatusJson: () => JSON.stringify({ ready: false }),
      getOtaStatusJson: () => JSON.stringify({ bundleVersion: '2026.12.07-124' }),
      getQuickRevisionJson: () => '{}',
      getBookmarksJson: () => '[]',
      getCompletedChaptersJson: () => '{}',
      getSavedQuestionsJson: () => '[]',
      syncCompletedTestsCount: () => {},
      getCommunityStateJson: () => '{}',
      ...(mode === 'notices'
        ? {
            fetchOfficialBsebNoticesAsync: (cbId) => {
              queueMicrotask(() => {
                if (typeof ctx.window.onNativeOfficialBsebNoticesResult === 'function') {
                  ctx.window.onNativeOfficialBsebNoticesResult(
                    cbId,
                    JSON.stringify([{ titleEn: 'BSEB Async Circular 2027' }]),
                  );
                }
              });
            },
          }
        : {}),
      fetchOfficialBsebNotices: () => JSON.stringify([{ titleEn: 'BSEB Sync Fallback 2027' }]),
    },
    addEventListener: () => {},
    removeEventListener: () => {},
    setTimeout: () => 1,
    clearTimeout: () => {},
    setInterval: () => 1,
    clearInterval: () => {},
    requestAnimationFrame: () => 1,
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    URLSearchParams,
    CustomEvent: function () {},
    dispatchEvent: () => {},
    innerWidth: 412,
    innerHeight: 892,
  };
  win.window = win;
  win.self = win;
  win.document = doc;
  win.navigator = { userAgent: 'AndroidWebView', onLine: false };
  win.fetch = () => Promise.reject(new Error('offline'));

  const ctx = vm.createContext({
    ...win,
    console: {
      log() {},
      warn: (...args) => runtimeErrors.push(`WARN: ${args.map(String).join(' ')}`),
      error: (...args) => runtimeErrors.push(`ERROR: ${args.map(String).join(' ')}`),
    },
    JSON,
    Math,
    Date,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    Error,
    Map,
    Set,
    Promise,
    URL,
    URLSearchParams,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    encodeURIComponent,
    decodeURIComponent,
    Intl,
  });

  const modeBundleList = ['portal_core.js'];
  if (effectiveMode === 'dashboard') {
    modeBundleList.push('portal_comm_admin.js', 'portal_mode_dashboard.js');
  } else if (effectiveMode === 'revision') {
    modeBundleList.push('portal_mode_revision.js');
  } else if (effectiveMode === 'tests') {
    modeBundleList.push('portal_mode_tests.js');
  }
  for (const bundleFile of modeBundleList) {
    vm.runInContext(portalBundles[bundleFile], ctx, { filename: bundleFile });
  }
  if (!ctx.window.__AbhyasPortal || typeof ctx.window.__AbhyasPortal.boot !== 'function') {
    fail(`Mode "${mode}" did not register window.__AbhyasPortal.boot`);
  }
  ctx.window.__AbhyasPortal.boot();

  if (runtimeErrors.length > 0) {
    fail(`Mode "${mode}" logged runtime errors:\n  ${runtimeErrors.join('\n  ')}`);
  }
  if (!appEl.innerHTML || appEl.innerHTML.length < 1000) {
    fail(`Mode "${mode}" rendered insufficient HTML (${appEl.innerHTML.length} chars)`);
  }
  if (mode === 'dashboard') {
    if (typeof ctx.window.refreshDashboard !== 'function') {
      fail('window.refreshDashboard missing after dashboard boot');
    }
    if (typeof ctx.window.openPortalAccountModal !== 'function') {
      fail('window.openPortalAccountModal missing after dashboard boot');
    }
    if (typeof ctx.window.syncFromNative !== 'function') {
      fail('window.syncFromNative missing after dashboard boot');
    }
    ctx.window.syncFromNative(JSON.stringify({
      dark: false,
      themeMode: 'editorial',
      studyMedium: 'en',
      activeLanguageSubject: 'urdu',
      enabledSubjects: ['biology', 'physics', 'chemistry', 'mathematics', 'english', 'urdu'],
    }));
    ctx.window.refreshDashboard();
    ctx.window.openPortalAccountModal();
    if (typeof ctx.window.__resolveBridgePromise !== 'function') {
      fail('window.__resolveBridgePromise missing after dashboard boot');
    }
    await new Promise((r) => setTimeout(r, 0));
    if (typeof ctx.window.onNativeGoogleAuthResult === 'function') {
      mockAuthState = {
        configured: true,
        signedIn: true,
        isAdmin: true,
        role: 'admin',
        uid: 'admin_test_uid',
        email: 'tanveer25022@gmail.com',
        displayName: 'Tanveer Alam',
      };
      ctx.window.onNativeGoogleAuthResult(JSON.stringify(mockAuthState));
      if (!appEl.innerHTML.includes('adm-cmd-shell') || !appEl.innerHTML.includes('data-adm-home-tab="home"')) {
        fail('Admin Command shell (adm-cmd-shell) did not render for admin role');
      }
      const lastCall = roleChromeCalls[roleChromeCalls.length - 1];
      if (!lastCall || lastCall[0] !== 'admin' || lastCall[1] !== false) {
        fail(`Expected syncRoleChrome('admin', false), got ${JSON.stringify(lastCall)}`);
      }

      // Audit invariant (3.4): rendered admin output must not leak plaintext
      // passwords, tokens, or secrets — audit summaries must stay redacted.
      const renderedHtml = appEl.innerHTML;
      const secretPatterns = [/password\s*[:=]\s*['"][^'"]{4,}['"]/i, /token\s*[:=]\s*['"][A-Za-z0-9\-_.]{20,}['"]/i, /sk-[A-Za-z0-9]{20,}/];
      for (const pat of secretPatterns) {
        if (pat.test(renderedHtml)) {
          fail('Admin dashboard rendered HTML contains a plaintext secret/token pattern (audit redaction invariant violated)');
        }
      }
    }
    if (runtimeErrors.length > 0) {
      fail(`Post-boot callbacks logged runtime errors:\n  ${runtimeErrors.join('\n  ')}`);
    }
  }
  if (effectiveMode === 'notices' && !appEl.innerHTML.includes('btnPortalNoticesRefresh')) {
    fail('Notices mode did not render the notices page (refresh button missing)');
  }
  if (mode === 'notices') {
    await new Promise((r) => setTimeout(r, 20));
    if (!noticesListEl.innerHTML.includes('BSEB Async Circular 2027')) {
      fail('Notices mode did not render async board notice callback payload');
    }
  }
  if (mode === 'notices-sync-fallback') {
    await new Promise((r) => setTimeout(r, 20));
    if (!noticesListEl.innerHTML.includes('BSEB Sync Fallback 2027')) {
      fail('Notices mode did not render sync fallback board notice payload');
    }
  }
  console.log(`[test-portal-boot] PASS mode=${mode} (html=${appEl.innerHTML.length} chars, callbacks=${savedAnalyticsCallCount})`);
}

console.log('[test-portal-boot] ALL PORTAL BOOT & CALLBACK SMOKE TESTS PASSED');

// ============================================================================
// Phase 10.5 — Staging smoke checks: boot PHP front controller and hit key
// /api/v1 endpoints. Runs as a preflight before deploy.
// ============================================================================

import os from 'node:os';
import { spawn } from 'node:child_process';

const PHP_PORT = 8123;
const PHP_BASE = `http://127.0.0.1:${PHP_PORT}`;
// Assert exact contract on a fresh isolated DB: public endpoints return 200/ok:true,
// feature-flagged v1 endpoints fail closed (404/ok:false) when flags default off,
// and authenticated v1 endpoints reject anonymous requests (401/ok:false).
const SMOKE_ENDPOINTS = [
  { path: '/api/health', expectedStatus: 200, expectedOk: true },
  { path: '/api/v1/deploy/version', expectedStatus: 200, expectedOk: true },
  { path: '/api/v1/health', expectedStatus: 404, expectedOk: false },
  { path: '/api/v1/backup', expectedStatus: 404, expectedOk: false },
  { path: '/api/v1/jobs', expectedStatus: 401, expectedOk: false },
  { path: '/api/v1/notes', expectedStatus: 401, expectedOk: false },
];

async function httpGet(url) {
  const res = await fetch(url);
  const body = await res.text();
  return { status: res.status, body };
}

async function runPhpSmokeChecks() {
  // Boot the PHP front controller against an isolated temp SQLite DB so defaults
  // are deterministic and the repository DB is not dirtied.
  const publicDir = path.join(ROOT, 'apps', 'php', 'public');
  const tmpDb = path.join(os.tmpdir(), `abhyasos-smoke-${process.pid}.sqlite`);
  const phpServer = spawn('php', ['-S', `127.0.0.1:${PHP_PORT}`, '-t', publicDir, 'index.php'], {
    cwd: publicDir,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, APP_ENV: 'testing', DB_DRIVER: 'sqlite', DB_SQLITE_PATH: tmpDb },
  });

  let phpStderr = '';
  phpServer.stderr.on('data', (d) => { phpStderr += d.toString(); });

  const cleanup = () => {
    try { phpServer.kill(); } catch { /* ignore */ }
    for (const suffix of ['', '-wal', '-shm']) {
      try { fs.rmSync(tmpDb + suffix, { force: true }); } catch { /* ignore */ }
    }
  };

  // Wait for the server to accept connections.
  let serverReady = false;
  for (let i = 0; i < 50; i++) {
    await new Promise((r) => setTimeout(r, 200));
    try {
      const r = await httpGet(`${PHP_BASE}/api/v1/deploy/version`);
      if (r.status === 200 || r.status === 404 || r.status === 500) {
        serverReady = true;
        break;
      }
    } catch {
      // Not up yet.
    }
  }

  if (!serverReady) {
    cleanup();
    fail(`PHP CLI server did not become ready on port ${PHP_PORT}: ${phpStderr.slice(-500)}`);
  }

  let allPassed = true;
  try {
    for (const ep of SMOKE_ENDPOINTS) {
      try {
        const res = await httpGet(`${PHP_BASE}${ep.path}`);
        let parsed;
        try {
          parsed = JSON.parse(res.body);
        } catch {
          parsed = null;
        }

        const ok =
          res.status === ep.expectedStatus
          && parsed !== null
          && (ep.expectedOk ? parsed.ok === true : parsed.ok === false);
        console.log(
          `[test-portal-boot] PHP smoke ${ep.path} -> ${res.status} (expected ${ep.expectedStatus}) ${ok ? 'PASS' : 'FAIL'}`,
        );
        if (!ok) {
          allPassed = false;
          console.error(`  body: ${res.body.slice(0, 300)}`);
        }
      } catch (err) {
        allPassed = false;
        console.error(`[test-portal-boot] PHP smoke ${ep.path} -> ERROR: ${err.message}`);
      }
    }
  } finally {
    cleanup();
  }

  if (!allPassed) {
    fail('PHP staging smoke checks failed — see failures above.');
  }
  console.log('[test-portal-boot] PHP STAGING SMOKE CHECKS PASSED');
}

runPhpSmokeChecks();
