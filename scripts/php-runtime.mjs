import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import crypto from 'node:crypto';
import { createNodeFsMountHandler, loadNodeRuntime } from '@php-wasm/node';
import { PHP, PHPRequestHandler } from '@php-wasm/universal';

const PHP_MOUNT_POINT = '/app/php';
const PHP_PUBLIC_MOUNT = `${PHP_MOUNT_POINT}/public`;
const MERGED_NOTES_MOUNT = '/app/notes_merged';
const MAX_BODY_BYTES = 10 * 1024 * 1024; // 10 MiB

const PHP_PAGE_PREFIXES = [
  '/dashboard',
  '/community',
  '/notes',
  '/flashcards',
  '/revision',
  '/cbt',
  '/analytics',
  '/feeds',
  '/team',
  '/settings',
  '/ai-class',
  '/exams',
  '/leaderboard',
  '/syllabus',
  '/print',
  '/privacy',
  '/admin',
  '/uploads',
  '/api/v1',
];

const PHP_STATIC_FILES = new Set([
  '/favicon.svg',
  '/manifest.webmanifest',
  '/privacy-policy.html',
]);

const PHP_STATIC_PREFIXES = [
  '/assets/',
  '/icons/',
];

const ANDROID_INDEX_FILES = [
  'subjects_index.json',
  'topic_taxonomy.json',
  'official_ebooks.json',
  'bseb_2027_notices.json',
  'jee_official_feed.json',
  'neet_official_feed.json',
  'model_papers/index.json',
];

export function isPhpStaticPath(urlPath) {
  if (PHP_STATIC_FILES.has(urlPath)) return true;
  return PHP_STATIC_PREFIXES.some((prefix) => urlPath.startsWith(prefix));
}

export function isPhpRoutePath(urlPath) {
  if (urlPath === '/api/local-chapters') return false;
  if (urlPath === '/api' || urlPath.startsWith('/api/')) return true;
  return PHP_PAGE_PREFIXES.some((p) => urlPath === p || urlPath.startsWith(`${p}/`));
}

export function createPhpRuntime(phpRootDir, androidNotesDir) {
  let handlerPromise = null;
  let phpInstance = null;
  let previewAdminReady = false;
  const previewAdminEmail = 'preview.admin@abhyasos.local';
  const previewAdminSecret = crypto.randomBytes(24).toString('hex');
  let queue = Promise.resolve();

  function runExclusive(fn) {
    const next = queue.then(fn, fn);
    queue = next.catch(() => {});
    return next;
  }

  async function ensureHandler() {
    if (handlerPromise) return handlerPromise;
    handlerPromise = (async () => {
      const resolvedRoot = path.resolve(phpRootDir);
      const resolvedAndroidNotes = androidNotesDir
        ? path.resolve(androidNotesDir)
        : path.resolve(resolvedRoot, '..', 'android', 'app', 'src', 'main', 'assets', 'notes_data');

      if (!fs.existsSync(path.join(resolvedRoot, 'public', 'index.php'))) {
        throw new Error(`PHP entrypoint not found under ${resolvedRoot}`);
      }

      // Write a tiny boot prepend file in OS temp dir (outside repo) so
      // Env::get('NOTES_DATA_DIR') resolves to our in-memory merged mount
      // without editing any file in apps/php/.
      const previewTmpDir = path.join(os.tmpdir(), 'abhyasos-php-preview');
      fs.mkdirSync(previewTmpDir, { recursive: true });
      const sqliteDir = path.join(previewTmpDir, 'db');
      fs.mkdirSync(sqliteDir, { recursive: true });

      const runtimeId = await loadNodeRuntime('8.5', {
        emscriptenOptions: {
          processId: process.pid,
          ENV: {
            NOTES_DATA_DIR: MERGED_NOTES_MOUNT,
            DB_DRIVER: 'sqlite',
            DB_SQLITE_PATH: '/app/preview_db/abhyasos.sqlite',
            APP_ENV: 'local',
          },
        },
      });
      const php = new PHP(runtimeId);
      phpInstance = php;

      // Mount real PHP app directly from disk (no copies)
      php.mkdir(PHP_MOUNT_POINT);
      await php.mount(PHP_MOUNT_POINT, createNodeFsMountHandler(resolvedRoot));

      // Keep preview SQLite DB in temp dir so we don't mutate repo files
      php.mkdir('/app/preview_db');
      await php.mount('/app/preview_db', createNodeFsMountHandler(sqliteDir));

      // Build in-memory merged NOTES_DATA_DIR combining canonical Android JSON
      // indexes with direct read-through mounts of apps/php/data/notes_data/*
      php.mkdir(MERGED_NOTES_MOUNT);
      php.mkdir(`${MERGED_NOTES_MOUNT}/model_papers`);

      for (const rel of ANDROID_INDEX_FILES) {
        const src = path.join(resolvedAndroidNotes, rel);
        if (fs.existsSync(src)) {
          php.writeFile(`${MERGED_NOTES_MOUNT}/${rel}`, fs.readFileSync(src));
        }
      }

      // Populate exam_calendar.json, exam_data/, and _meta/ indexes in memory
      // so /api/exams, /api/countdowns, /api/feeds/exam-calendar, and /api/meta/tags
      // serve real BSEB/CBSE/NEET/JEE catalog data instead of 404.
      const defaultExams = [
        {
          id: 'bseb_10', examId: 'bseb_10', title: 'BSEB Class 10 Matric Board 2027',
          titleHi: 'बिहार बोर्ड कक्षा 10 मैट्रिक परीक्षा 2027', tier: 'board',
          board: 'BSEB', targetClasses: [10], classes: ['class10'],
          date: '2027-02-17', examDate: '2027-02-17', active: true,
          subjects: ['science', 'mathematics', 'socialscience', 'hindi', 'english', 'sanskrit'],
        },
        {
          id: 'bseb_12', examId: 'bseb_12', title: 'BSEB Class 12 Inter Board 2027',
          titleHi: 'बिहार बोर्ड कक्षा 12 इंटर परीक्षा 2027', tier: 'board',
          board: 'BSEB', targetClasses: [12], classes: ['class12'],
          date: '2027-02-02', examDate: '2027-02-02', active: true,
          subjects: ['physics', 'chemistry', 'biology', 'mathematics', 'hindi', 'english', 'history', 'politicalscience'],
        },
        {
          id: 'cbse_10', examId: 'cbse_10', title: 'CBSE Class 10 Board 2027',
          titleHi: 'CBSE कक्षा 10 बोर्ड परीक्षा 2027', tier: 'board',
          board: 'CBSE', targetClasses: [10], classes: ['class10'],
          date: '2027-02-15', examDate: '2027-02-15', active: true,
          subjects: ['science', 'mathematics', 'socialscience', 'hindi', 'english'],
        },
        {
          id: 'cbse_12', examId: 'cbse_12', title: 'CBSE Class 12 Board 2027',
          titleHi: 'CBSE कक्षा 12 बोर्ड परीक्षा 2027', tier: 'board',
          board: 'CBSE', targetClasses: [12], classes: ['class12'],
          date: '2027-02-15', examDate: '2027-02-15', active: true,
          subjects: ['physics', 'chemistry', 'biology', 'mathematics', 'english'],
        },
        {
          id: 'jee_main', examId: 'jee_main', title: 'JEE Main 2027 (Session 1)',
          titleHi: 'JEE Main 2027 (सत्र 1)', tier: 'competitive',
          board: 'NTA', targetClasses: [11, 12], classes: ['class11', 'class12'],
          date: '2027-01-22', examDate: '2027-01-22', active: true,
          subjects: ['physics', 'chemistry', 'mathematics'],
        },
        {
          id: 'neet_ug', examId: 'neet_ug', title: 'NEET UG 2027',
          titleHi: 'NEET UG 2027', tier: 'competitive',
          board: 'NTA', targetClasses: [11, 12], classes: ['class11', 'class12'],
          date: '2027-05-02', examDate: '2027-05-02', active: true,
          subjects: ['physics', 'chemistry', 'biology'],
        },
        {
          id: 'jnvst', examId: 'jnvst', title: 'JNVST Navodaya Entrance 2027',
          titleHi: 'नवोदय विद्यालय प्रवेश परीक्षा 2027', tier: 'foundation',
          board: 'NVS', targetClasses: [6, 9], classes: ['class6', 'class9'],
          date: '2027-01-18', examDate: '2027-01-18', active: true,
          subjects: ['mathematics', 'science', 'hindi', 'english'],
        },
        {
          id: 'nmms', examId: 'nmms', title: 'NMMS Scholarship Exam 2027',
          titleHi: 'NMMS छात्रवृत्ति परीक्षा 2027', tier: 'foundation',
          board: 'SCERT', targetClasses: [8], classes: ['class8'],
          date: '2027-01-24', examDate: '2027-01-24', active: true,
          subjects: ['mathematics', 'science', 'socialscience'],
        },
      ];
      const ensurePhpDir = (dir) => { try { php.mkdir(dir); } catch {} };
      ensurePhpDir('/app/exam_data');
      ensurePhpDir('/app/exam_data/exams');
      ensurePhpDir('/app/exam_data/calendar');
      ensurePhpDir('/app/_meta');

      php.writeFile(
        `${MERGED_NOTES_MOUNT}/exam_calendar.json`,
        Buffer.from(JSON.stringify({ updatedAt: '2026-12-30', exams: defaultExams }, null, 2)),
      );
      php.writeFile(
        '/app/exam_data/exams/index.json',
        Buffer.from(JSON.stringify({ version: 2, exams: defaultExams }, null, 2)),
      );
      php.writeFile(
        '/app/exam_data/calendar/countdown_timers.json',
        Buffer.from(JSON.stringify({
          timers: defaultExams.map((ex) => ({
            id: ex.examId,
            examId: ex.examId,
            title: ex.title,
            titleHi: ex.titleHi,
            targetDate: ex.examDate,
            examDate: ex.examDate,
            tier: ex.tier,
            targetClasses: ex.targetClasses,
            active: true,
          })),
        }, null, 2)),
      );
      php.writeFile(
        '/app/_meta/tags_registry.json',
        Buffer.from(JSON.stringify({
          tags: [
            { id: 'board-bseb', label: 'BSEB Board', category: 'board' },
            { id: 'board-cbse', label: 'CBSE Board', category: 'board' },
            { id: 'high-yield', label: 'High-Yield', category: 'priority' },
            { id: 'pyq', label: 'Previous Year', category: 'source' },
            { id: 'numerical', label: 'Numerical', category: 'type' },
            { id: 'diagram', label: 'Diagram', category: 'type' },
            { id: 'formula', label: 'Formula', category: 'type' },
          ],
        }, null, 2)),
      );
      php.writeFile(
        '/app/_meta/tags_index.json',
        Buffer.from(JSON.stringify({ counts: {}, totalTagged: 0 }, null, 2)),
      );
      for (const metaFile of ['universal_chapters_map.json', 'universal_topic_recall_index.json', 'tags_catalog_v3.json']) {
        const metaSrc = path.join(resolvedRoot, 'data', '_meta', metaFile);
        if (fs.existsSync(metaSrc)) {
          php.writeFile('/app/_meta/' + metaFile, fs.readFileSync(metaSrc));
        }
      }

      const phpNotesDir = path.join(resolvedRoot, 'data', 'notes_data');
      if (fs.existsSync(phpNotesDir)) {
        for (const ent of fs.readdirSync(phpNotesDir, { withFileTypes: true })) {
          if (!ent.isDirectory() || ent.name === 'model_papers') continue;
          const mountPath = `${MERGED_NOTES_MOUNT}/${ent.name}`;
          php.mkdir(mountPath);
          await php.mount(mountPath, createNodeFsMountHandler(path.join(phpNotesDir, ent.name)));
        }
      }

      // Also expose parent data siblings (pyq_data, revision_data) if present
      const phpDataDir = path.join(resolvedRoot, 'data');
      for (const sub of ['pyq_data', 'revision_data']) {
        const full = path.join(phpDataDir, sub);
        if (fs.existsSync(full)) {
          const mp = `/app/${sub}`;
          php.mkdir(mp);
          await php.mount(mp, createNodeFsMountHandler(full));
        }
      }

      php.chdir(PHP_PUBLIC_MOUNT);

      return new PHPRequestHandler({
        php,
        documentRoot: PHP_PUBLIC_MOUNT,
        absoluteUrl: 'http://127.0.0.1:3000',
        maxPhpInstances: 1,
        rewriteRules: [
          {
            match: /^\/(?!assets\/|icons\/|favicon\.svg$|manifest\.webmanifest$).*/,
            replacement: '/index.php',
          },
        ],
      });
    })().catch((err) => {
      handlerPromise = null;
      throw err;
    });
    return handlerPromise;
  }

  async function readRequestBody(req) {
    const method = (req.method || 'GET').toUpperCase();
    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
      return undefined;
    }
    return new Promise((resolve, reject) => {
      const chunks = [];
      let total = 0;
      req.on('data', (chunk) => {
        total += chunk.length;
        if (total > MAX_BODY_BYTES) {
          reject(new Error('PAYLOAD_TOO_LARGE'));
          req.destroy();
          return;
        }
        chunks.push(chunk);
      });
      req.on('end', () => {
        resolve(chunks.length ? new Uint8Array(Buffer.concat(chunks)) : undefined);
      });
      req.on('error', reject);
    });
  }

  function injectSwitcherLink(htmlBuffer) {
    const html = htmlBuffer.toString('utf8');
    if (!html.includes('</body>')) return htmlBuffer;
    const switcher =
      '<div style="position:fixed;right:14px;bottom:calc(74px + env(safe-area-inset-bottom,0px));z-index:9999;display:flex;flex-direction:column;align-items:flex-end;gap:8px;">' +
      '<a href="/__preview/view-as-admin?next=/admin" style="display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:10px;' +
      'background:#B45309;color:#FFFFFF;font:700 12px/1 system-ui,-apple-system,sans-serif;' +
      'text-decoration:none;border:1px solid rgba(250,204,21,0.55);' +
      'box-shadow:0 8px 22px rgba(180,83,9,0.38);">View as Admin</a>' +
      '<a href="/?view=android" style="display:inline-flex;align-items:center;gap:6px;padding:9px 14px;border-radius:10px;' +
      'background:#0F4C5C;color:#FFFFFF;font:600 12px/1 system-ui,-apple-system,sans-serif;' +
      'text-decoration:none;border:1px solid rgba(255,255,255,0.28);' +
      'box-shadow:0 8px 24px rgba(0,0,0,0.28);">← Android App</a>' +
      '</div>';
    return Buffer.from(html.replace('</body>', `${switcher}</body>`), 'utf8');
  }

  function detectHttps(req) {
    const h = req.headers || {};
    const xfProto = String(h['x-forwarded-proto'] || '').toLowerCase();
    const xfScheme = String(h['x-forwarded-scheme'] || '').toLowerCase();
    if (xfProto === 'https' || xfScheme === 'https') return true;
    const reqHost = h.host ? String(h.host).trim().toLowerCase() : '';
    const candidate = String(h.origin || h.referer || '');
    if (reqHost && candidate) {
      try {
        const parsed = new URL(candidate);
        const reqHostname = reqHost.split(':')[0];
        if (parsed.protocol === 'https:' && (parsed.host.toLowerCase() === reqHost || parsed.hostname.toLowerCase() === reqHostname)) {
          return true;
        }
      } catch {
        // Ignore malformed Origin/Referer
      }
    }
    return false;
  }

  /**
   * Preview-ONLY helper (never present in production apps/php/).
   * Issues a real local SQLite super_admin session cookie so the tester can click
   * "View as Admin" inside this preview without typing a password.
   */
  async function enterPreviewAdmin(req, res) {
    const isHttps = detectHttps(req);
    const method = (req.method || 'GET').toUpperCase();
    const parsedUrl = new URL(req.url || '/__preview/view-as-admin', 'http://127.0.0.1');
    const rawNext = parsedUrl.searchParams.get('next') || '/admin';
    const safeNext = (rawNext.startsWith('/') && !rawNext.startsWith('//') && !rawNext.includes('\\')) ? rawNext : '/admin';

    try {
      const loginRes = await runExclusive(async () => {
        const handler = await ensureHandler();
        const php = phpInstance;
        if (!php) throw new Error('PHP runtime not initialized');

        if (!previewAdminReady) {
          const emailPhp = JSON.stringify(previewAdminEmail);
          const pwPhp = JSON.stringify(previewAdminSecret);
          const code = `<?php
require_once '/app/php/autoload.php';
use App\\Config\\Database;
use App\\Config\\Env;
Env::load('/app/php/.env');
$pdo = Database::pdo();
$email = ${emailPhp};
$hash = password_hash(${pwPhp}, PASSWORD_DEFAULT);
$stmt = $pdo->prepare('SELECT id FROM users WHERE email = :email LIMIT 1');
$stmt->execute([':email' => $email]);
$id = $stmt->fetchColumn();
if ($id === false) {
    $ins = $pdo->prepare('INSERT INTO users (name, email, password_hash, role, student_class, board, medium) VALUES (:name, :email, :hash, :role, :class, :board, :medium)');
    $ins->execute([
        ':name' => 'Preview Admin',
        ':email' => $email,
        ':hash' => $hash,
        ':role' => 'super_admin',
        ':class' => 'class12',
        ':board' => 'bseb',
        ':medium' => 'en',
    ]);
} else {
    $upd = $pdo->prepare('UPDATE users SET role = :role, password_hash = :hash, is_banned = 0 WHERE id = :id');
    $upd->execute([':role' => 'super_admin', ':hash' => $hash, ':id' => (int) $id]);
}
echo 'OK';
`;
          await php.run({ code });
          previewAdminReady = true;
        }

        const reqHost = req.headers.host ? String(req.headers.host).trim().toLowerCase() : '127.0.0.1:3000';
        const fwdHeaders = {
          host: reqHost,
          'content-type': 'application/json',
          'x-requested-with': 'XMLHttpRequest',
        };
        if (isHttps) fwdHeaders['x-forwarded-proto'] = 'https';
        const bodyBytes = new Uint8Array(
          Buffer.from(JSON.stringify({ email: previewAdminEmail, password: previewAdminSecret }), 'utf8'),
        );
        return handler.request({
          url: '/api/auth/login',
          method: 'POST',
          headers: fwdHeaders,
          body: bodyBytes,
        });
      });

      const bodyText = Buffer.from(loginRes.bytes || []).toString('utf8');
      const data = JSON.parse(bodyText);
      if (loginRes.httpStatusCode !== 200 || !data || !data.ok) {
        throw new Error(data?.error || `Login failed with HTTP ${loginRes.httpStatusCode}`);
      }

      let rawCookies = [];
      for (const [k, v] of Object.entries(loginRes.headers || {})) {
        if (k.toLowerCase() === 'set-cookie') {
          rawCookies = Array.isArray(v) ? v : [String(v)];
        }
      }

      // Complete real staff re-authentication using the ephemeral preview secret
      // (keeps apps/php/ auth & reauth middleware 100% untouched for production).
      try {
        const cookieHeader = rawCookies.map((c) => String(c).split(';')[0]).filter(Boolean).join('; ');
        if (cookieHeader && data.csrfToken) {
          await runExclusive(async () => {
            const handler = await ensureHandler();
            const reqHost = req.headers.host ? String(req.headers.host).trim().toLowerCase() : '127.0.0.1:3000';
            const reauthHeaders = {
              host: reqHost,
              'content-type': 'application/json',
              'x-requested-with': 'XMLHttpRequest',
              'x-csrf-token': String(data.csrfToken),
              cookie: cookieHeader,
            };
            if (isHttps) reauthHeaders['x-forwarded-proto'] = 'https';
            await handler.request({
              url: '/api/admin/staff/reauth',
              method: 'POST',
              headers: reauthHeaders,
              body: new Uint8Array(Buffer.from(JSON.stringify({ password: previewAdminSecret }), 'utf8')),
            });
          });
        }
      } catch (_reauthErr) {
        // Non-fatal; preview admin still stays signed in.
      }

      const cookies = isHttps
        ? rawCookies.map((c) => {
            let next = String(c).replace(/;\s*SameSite=Lax/gi, '; SameSite=None');
            if (!/;\s*SameSite=/i.test(next)) next += '; SameSite=None';
            if (!/;\s*Secure\b/i.test(next)) next += '; Secure';
            return next;
          })
        : rawCookies;

      if (method === 'GET' || method === 'HEAD') {
        const out = { Location: safeNext, 'Cache-Control': 'no-store' };
        if (cookies.length) out['Set-Cookie'] = cookies;
        res.writeHead(302, out);
        res.end();
        return;
      }

      const out = {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      };
      if (cookies.length) out['Set-Cookie'] = cookies;
      res.writeHead(200, out);
      res.end(JSON.stringify({
        ok: true,
        csrfToken: data.csrfToken,
        user: data.user,
      }));
    } catch (err) {
      console.error('[php-runtime] enterPreviewAdmin error:', err);
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'Could not start preview admin session.' }));
    }
  }

  async function handleRequest(req, res) {
    const method = (req.method || 'GET').toUpperCase();
    const rawUrl = req.url || '/dashboard';
    let body;
    try {
      body = await readRequestBody(req);
    } catch (err) {
      if (err && err.message === 'PAYLOAD_TOO_LARGE') {
        res.writeHead(413, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Request body too large.' }));
        return;
      }
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad Request');
      return;
    }

    const fwdHeaders = {};
    for (const [key, val] of Object.entries(req.headers || {})) {
      if (val == null) continue;
      const lower = key.toLowerCase();
      if (lower === 'host' || lower === 'connection' || lower === 'content-length') continue;
      fwdHeaders[lower] = Array.isArray(val) ? val.join(', ') : String(val);
    }
    const reqHost = req.headers.host ? String(req.headers.host).trim().toLowerCase() : '';
    if (reqHost) {
      fwdHeaders.host = reqHost;
    }

    // Detect HTTPS behind preview reverse proxies that omit X-Forwarded-Proto,
    // strictly only when Origin/Referer matches the request Host (never widens CORS/CSRF).
    let isHttpsRequest = String(fwdHeaders['x-forwarded-proto'] || '').toLowerCase() === 'https'
      || String(fwdHeaders['x-forwarded-scheme'] || '').toLowerCase() === 'https';
    if (!isHttpsRequest && reqHost) {
      const candidate = fwdHeaders.origin || fwdHeaders.referer || '';
      if (candidate) {
        try {
          const parsed = new URL(candidate);
          const candidateHost = parsed.host.toLowerCase();
          const reqHostname = reqHost.split(':')[0];
          if (parsed.protocol === 'https:' && (candidateHost === reqHost || parsed.hostname.toLowerCase() === reqHostname)) {
            isHttpsRequest = true;
            fwdHeaders['x-forwarded-proto'] = 'https';
          }
        } catch {
          // Ignore malformed Origin/Referer; PHP origin check will reject it.
        }
      }
    }

    const phpRes = await runExclusive(async () => {
      const handler = await ensureHandler();
      return handler.request({
        url: rawUrl,
        method,
        headers: fwdHeaders,
        body,
      });
    });

    const outHeaders = {};
    let contentType = '';
    for (const [key, values] of Object.entries(phpRes.headers || {})) {
      const lower = key.toLowerCase();
      if (
        lower === 'x-frame-options' ||
        lower === 'content-length' ||
        lower === 'transfer-encoding' ||
        lower === 'content-encoding' ||
        lower === 'x-powered-by'
      ) {
        continue;
      }
      if (lower === 'content-type') {
        contentType = Array.isArray(values) ? values[0] : String(values);
      }
      if (lower === 'set-cookie') {
        const list = Array.isArray(values) ? values : [String(values)];
        outHeaders['Set-Cookie'] = isHttpsRequest
          ? list.map((c) => {
              let next = String(c).replace(/;\s*SameSite=Lax/gi, '; SameSite=None');
              if (!/;\s*SameSite=/i.test(next)) next += '; SameSite=None';
              if (!/;\s*Secure\b/i.test(next)) next += '; Secure';
              return next;
            })
          : list;
      } else {
        outHeaders[key] = Array.isArray(values) ? values.join(', ') : String(values);
      }
    }

    let outBody = Buffer.from(phpRes.bytes || []);
    if (
      method !== 'HEAD' &&
      contentType.toLowerCase().includes('text/html') &&
      phpRes.httpStatusCode >= 200 &&
      phpRes.httpStatusCode < 400
    ) {
      outBody = injectSwitcherLink(outBody);
    }

    res.writeHead(phpRes.httpStatusCode || 200, outHeaders);
    res.end(method === 'HEAD' ? undefined : outBody);
  }

  return {
    handleRequest,
    ensureHandler,
    enterPreviewAdmin,
  };
}
