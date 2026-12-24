#!/usr/bin/env node
/**
 * verify-content-index.mjs — bundles/index.json integrity check (Phase 10B).
 * Disk mode (offline): recompute SHA-256 for every index entry
 * ({path:'notes_data/<rel>', sha256, bytes} per build-bundle-index.mjs)
 * vs a notes_data tree; report per-bundle ok/missing/mismatched(stale)/
 * extra; exit 1 if missing/mismatched/extra/malformed > 0.
 * --live is a stub: NO network call is made; it reports the required
 * $CONTENT_API_BASE (default https://abhyasos.dpdns.org/api/content,
 * public GET per DATA-OWNERSHIP.md) and exits 2.
 * Dir resolution mirrors publish-r2/build-bundle-index:
 * --dir > $PUBLISH_SOURCE_DIR > $BUNDLE_SOURCE_DIR > apps/web/public/notes_data
 * (--dir is the notes_data root, e.g. $TMPDIR/notes-publish).
 * Usage: node scripts/verify-content-index.mjs --dir "$TMPDIR/notes-publish" [--index <path>] [--live]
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
  console.log('Usage: node scripts/verify-content-index.mjs [--dir <notes_data-root>] [--index <bundles/index.json>] [--live]');
  process.exit(0);
}

if (process.argv.includes('--live')) {
  const apiBase = (process.env.CONTENT_API_BASE || 'https://abhyasos.dpdns.org/api/content').replace(/\/+$/, '');
  console.error('[verify-content-index] --live NOT IMPLEMENTED in this offline build (no network call made).');
  console.error(`[verify-content-index] Live mode requires network access to ${apiBase} (public GET /api/content/<key> per docs/DATA-OWNERSHIP.md; no FIREBASE_ID_TOKEN needed for reads).`);
  console.error('[verify-content-index] Implement: for each bundles/index.json entry, GET the R2 key, SHA-256 the body, compare to index sha256/bytes; report missing/stale. Until then run disk mode: node scripts/verify-content-index.mjs --dir "$TMPDIR/notes-publish"');
  process.exit(2);
}

const INDEX = path.resolve(argValue('--index') || path.join(ROOT, 'bundles', 'index.json'));
const DIR = path.resolve(
  argValue('--dir') || process.env.PUBLISH_SOURCE_DIR || process.env.BUNDLE_SOURCE_DIR ||
    path.join(ROOT, 'apps', 'web', 'public', 'notes_data')
);
if (!fs.existsSync(INDEX)) fail(`index not found at ${INDEX}`);
if (!fs.existsSync(DIR)) fail(`notes_data dir not found at ${DIR}`);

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
