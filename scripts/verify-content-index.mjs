#!/usr/bin/env node
/**
 * verify-content-index.mjs — bundles/index.json integrity check (Phase 10B).
 * Disk mode (offline): recompute SHA-256 for every index entry
 * ({path:'notes_data/<rel>', sha256, bytes} per build-bundle-index.mjs)
 * vs a notes_data tree; report per-bundle ok/missing/mismatched(stale)/
 * extra; exit 1 if missing/mismatched/extra/malformed > 0.
 * --live mode: fetches each index entry from $CONTENT_API_BASE/<key>
 * (default https://abhyasos.dpdns.org/api/content, public GET per DATA-OWNERSHIP.md)
 * with bounded concurrency (--concurrency N, default 6), recomputes SHA-256 and
 * byte size, reports per-bundle ok/missing/mismatched(stale), and exits 1 on any
 * discrepancy or malformed entry.
 * Dir resolution mirrors publish-r2/build-bundle-index:
 * --dir > $PUBLISH_SOURCE_DIR > $BUNDLE_SOURCE_DIR > apps/web/public/notes_data
 * (--dir is the notes_data root, e.g. $TMPDIR/notes-publish).
 * Usage: node scripts/verify-content-index.mjs [--dir "$TMPDIR/notes-publish"] [--index <path>] [--live] [--concurrency 6]
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

function argValue(name) {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : '';
}
function fail(msg, code = 1) {
  console.error(`[verify-content-index] ERROR: ${msg}`);
  process.exit(code);
}
if (process.argv.includes('--help') || process.argv.includes('-h')) {
  console.log('Usage: node scripts/verify-content-index.mjs [--dir <notes_data-root>] [--index <bundles/index.json>] [--live] [--concurrency <N>]');
  process.exit(0);
}

const isLive = process.argv.includes('--live');
const INDEX = path.resolve(argValue('--index') || path.join(ROOT, 'bundles', 'index.json'));
if (!fs.existsSync(INDEX)) fail(`index not found at ${INDEX}`);

let index;
try {
  index = JSON.parse(fs.readFileSync(INDEX, 'utf8'));
} catch (err) {
  fail(`cannot parse ${INDEX}: ${err.message}`);
}
if (!Array.isArray(index.bundles)) fail(`malformed index at ${INDEX}: no bundles array`);

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

async function runLive() {
  const apiBase = (process.env.CONTENT_API_BASE || 'https://abhyasos.dpdns.org/api/content').replace(/\/+$/, '');
  const concurrency = Math.max(1, Math.min(20, parseInt(argValue('--concurrency') || '6', 10) || 6));
  const perBundle = new Map();
  const tasks = [];
  const badEntries = [];

  for (const b of index.bundles) {
    perBundle.set(b.id, { ok: 0, missing: 0, mismatched: 0, extra: 0 });
    for (const f of b.files || []) {
      if (!f.path || !/^[0-9a-f]{64}$/.test(f.sha256 || '') || !(f.bytes > 0)) {
        badEntries.push(`${b.id}: ${f.path || '(no path)'}`);
        continue;
      }
      tasks.push({ bundleId: b.id, file: f });
    }
  }

  const totals = { ok: 0, missing: 0, mismatched: 0 };
  const missingList = [];
  const mismatchedList = [];
  const errorsList = [];
  let cursor = 0;

  async function worker() {
    while (cursor < tasks.length) {
      const idx = cursor++;
      const { bundleId, file } = tasks[idx];
      const st = perBundle.get(bundleId);
      const url = `${apiBase}/${file.path.replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/')}`;
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
        if (res.status === 404) {
          st.missing++;
          totals.missing++;
          if (missingList.length < 1000) missingList.push(file.path);
          continue;
        }
        if (!res.ok) {
          st.mismatched++;
          totals.mismatched++;
          if (errorsList.length < 1000) errorsList.push(`${file.path} (HTTP ${res.status})`);
          continue;
        }
        const buf = Buffer.from(await res.arrayBuffer());
        const hash = sha256(buf);
        if (buf.length !== file.bytes || hash !== file.sha256) {
          st.mismatched++;
          totals.mismatched++;
          if (mismatchedList.length < 1000) {
            mismatchedList.push(`${file.path} (index ${file.bytes}B sha ${file.sha256.slice(0, 12)}.. vs live ${buf.length}B sha ${hash.slice(0, 12)}..)`);
          }
        } else {
          st.ok++;
          totals.ok++;
        }
      } catch (err) {
        st.mismatched++;
        totals.mismatched++;
        if (errorsList.length < 1000) errorsList.push(`${file.path} (${err && err.message ? err.message : String(err)})`);
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(1, tasks.length)) }, worker));

  const pad = (v, n) => String(v).padStart(n);
  const lpad = (v, n) => String(v).padEnd(n);
  console.log(`[verify-content-index] index=${INDEX} version=${index.version || '(none)'} generatedAt=${index.generatedAt || '(none)'}`);
  console.log(`[verify-content-index] live=${apiBase} (concurrency=${concurrency}, entries=${tasks.length})`);
  if (badEntries.length) console.log(`[verify-content-index] WARNING ${badEntries.length} malformed index entr${badEntries.length === 1 ? 'y' : 'ies'}: ${badEntries.slice(0, 5).join('; ')}`);
  console.log(`\n${lpad('bundle', 16)} ${pad('ok', 7)} ${pad('missing', 8)} ${pad('mismatch', 9)}`);
  for (const b of index.bundles) {
    const s = perBundle.get(b.id) || { ok: 0, missing: 0, mismatched: 0 };
    console.log(`${lpad(b.id, 16)} ${pad(s.ok, 7)} ${pad(s.missing, 8)} ${pad(s.mismatched, 9)}`);
  }
  console.log(`\n[verify-content-index] ok=${totals.ok} missing=${totals.missing} stale(mismatched)=${totals.mismatched}`);
  if (missingList.length) {
    console.log(`missing (first ${Math.min(missingList.length, 20)}):`);
    for (const p of missingList.slice(0, 20)) console.log(`  - ${p}`);
  }
  if (mismatchedList.length) {
    console.log(`mismatched/stale (first ${Math.min(mismatchedList.length, 20)}):`);
    for (const p of mismatchedList.slice(0, 20)) console.log(`  - ${p}`);
  }
  if (errorsList.length) {
    console.log(`fetch errors (first ${Math.min(errorsList.length, 20)}):`);
    for (const p of errorsList.slice(0, 20)) console.log(`  - ${p}`);
  }
  if (totals.missing || totals.mismatched || badEntries.length) {
    console.error('[verify-content-index] FAIL: live content does not match bundles/index.json.');
    process.exit(1);
  }
  console.log('[verify-content-index] PASS: live R2 content matches index SHA-256 entries.');
}

if (isLive) {
  runLive().catch((err) => fail(`live verification aborted: ${err && err.message ? err.message : String(err)}`));
} else {
const DIR = path.resolve(
  argValue('--dir') || process.env.PUBLISH_SOURCE_DIR || process.env.BUNDLE_SOURCE_DIR ||
    path.join(ROOT, 'apps', 'web', 'public', 'notes_data')
);
if (!fs.existsSync(DIR)) fail(`notes_data dir not found at ${DIR}`);
function walk(dir, base = dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, base, out);
    else if (e.isFile()) out.push(path.relative(base, full).replace(/\\/g, '/'));
  }
  return out;
}

const prefixOf = (p) => (p.startsWith('notes_data/') ? p.slice('notes_data/'.length) : p);
function bundleOfKey(key, bundles) {
  for (const b of bundles) {
    if ((b.prefixes || []).some((pre) => key.startsWith(pre))) return b.id;
  }
  return '(uncovered)';
}

const diskFiles = new Set(walk(DIR));
const indexedRels = new Set();
const totals = { ok: 0, missing: 0, mismatched: 0 };
const perBundle = new Map();
const missingList = [];
const mismatchedList = [];
const badEntries = [];

for (const b of index.bundles) {
  const st = { ok: 0, missing: 0, mismatched: 0, extra: 0 };
  perBundle.set(b.id, st);
  for (const f of b.files || []) {
    if (!f.path || !/^[0-9a-f]{64}$/.test(f.sha256 || '') || !(f.bytes > 0)) {
      badEntries.push(`${b.id}: ${f.path || '(no path)'}`);
      continue;
    }
    const rel = prefixOf(f.path);
    indexedRels.add(rel);
    const local = path.join(DIR, rel);
    if (!diskFiles.has(rel) || !fs.existsSync(local)) {
      st.missing++; totals.missing++;
      if (missingList.length < 1000) missingList.push(f.path);
      continue;
    }
    const buf = fs.readFileSync(local);
    if (buf.length !== f.bytes || sha256(buf) !== f.sha256) {
      st.mismatched++; totals.mismatched++;
      if (mismatchedList.length < 1000) mismatchedList.push(`${f.path} (index ${f.bytes}B sha ${f.sha256.slice(0, 12)}.. vs disk ${buf.length}B)`);
    } else {
      st.ok++; totals.ok++;
    }
  }
}

const extraList = [];
for (const rel of diskFiles) {
  if (indexedRels.has(rel)) continue;
  extraList.push(rel);
  const id = bundleOfKey(`notes_data/${rel}`, index.bundles);
  if (!perBundle.has(id)) perBundle.set(id, { ok: 0, missing: 0, mismatched: 0, extra: 0 });
  perBundle.get(id).extra++;
}
extraList.sort();

const pad = (v, n) => String(v).padStart(n);
const lpad = (v, n) => String(v).padEnd(n);
console.log(`[verify-content-index] index=${INDEX} version=${index.version || '(none)'} generatedAt=${index.generatedAt || '(none)'}`);
console.log(`[verify-content-index] dir=${DIR} (disk mode, offline)`);
console.log(`[verify-content-index] indexEntries=${index.totalFiles} diskFiles=${diskFiles.size} uncoveredInIndex=${(index.uncoveredFiles || []).length}`);
if (badEntries.length) console.log(`[verify-content-index] WARNING ${badEntries.length} malformed index entr${badEntries.length === 1 ? 'y' : 'ies'}: ${badEntries.slice(0, 5).join('; ')}`);
console.log(`\n${lpad('bundle', 16)} ${pad('ok', 7)} ${pad('missing', 8)} ${pad('mismatch', 9)} ${pad('extra', 7)}`);
for (const b of index.bundles) {
  const s = perBundle.get(b.id) || { ok: 0, missing: 0, mismatched: 0, extra: 0 };
  console.log(`${lpad(b.id, 16)} ${pad(s.ok, 7)} ${pad(s.missing, 8)} ${pad(s.mismatched, 9)} ${pad(s.extra, 7)}`);
}
if (perBundle.has('(uncovered)')) {
  const s = perBundle.get('(uncovered)');
  console.log(`${lpad('(uncovered)', 16)} ${pad(s.ok, 7)} ${pad(s.missing, 8)} ${pad(s.mismatched, 9)} ${pad(s.extra, 7)}`);
}
console.log(`\n[verify-content-index] ok=${totals.ok} missing=${totals.missing} stale(mismatched)=${totals.mismatched} extraOnDisk=${extraList.length}`);
if (missingList.length) {
  console.log(`missing (first ${Math.min(missingList.length, 20)}):`);
  for (const p of missingList.slice(0, 20)) console.log(`  - ${p}`);
}
if (mismatchedList.length) {
  console.log(`mismatched/stale (first ${Math.min(mismatchedList.length, 20)}):`);
  for (const p of mismatchedList.slice(0, 20)) console.log(`  - ${p}`);
}
if (extraList.length) {
  console.log(`extra on disk, not in index (first ${Math.min(extraList.length, 20)}):`);
  for (const p of extraList.slice(0, 20)) console.log(`  - notes_data/${p}`);
}
if (totals.missing || totals.mismatched || extraList.length || badEntries.length) {
  console.error('[verify-content-index] FAIL: index does not match disk tree (regenerate with BUNDLE_SOURCE_DIR=<dir> node scripts/build-bundle-index.mjs, then publish).');
  process.exit(1);
}
console.log('[verify-content-index] PASS: index SHA-256 entries match disk tree.');
}
