#!/usr/bin/env node
/**
 * publish-r2.mjs — Content Database (Cloudflare R2) publish pipeline.
 *
 * Source of truth : apps/web/public/notes_data/ (core-only local copy after seed-shrink).
 * Full chapter updates: restore changed file(s) from git history into
 * apps/web/public/notes_data/, publish with --file/--only, then remove restored files
 * and re-run npm run sync:android. Or set PUBLISH_SOURCE_DIR to a restored tree.
 * Target          : R2 bucket `abhyasos-content` via the Worker publish API
 *                   PUT https://abhyasos.dpdns.org/api/content/publish?path=<key>
 *                   (Firebase ID token of an admin required — Worker verifies
 *                    RS256 + admin allowlist / Firestore role, fail-closed.)
 *
 * Modes:
 *   node scripts/publish-r2.mjs --dry-run                 # list only, no upload
 *   node scripts/publish-r2.mjs --only physics            # one subject test
 *   node scripts/publish-r2.mjs --file physics/ch01.json  # single file
 *   node scripts/publish-r2.mjs --full                    # everything (notes + manifests + bundles/index.json)
 *
 * Env:
 *   CONTENT_API_BASE   default https://abhyasos.dpdns.org/api/content
 *   FIREBASE_ID_TOKEN  admin Firebase ID token (from signed-in admin session)
 *                      — alternatively pass --token <jwt>
 *
 * Safety: this script NEVER deletes local source files. R2 keys that no
 * longer exist locally are reported (not deleted) so an admin can review.
 * Idempotent: re-running uploads everything again; Worker publish is a
 * straight PUT (overwrite) guarded by sha256 in the manifest.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const NOTES_DIR = process.env.PUBLISH_SOURCE_DIR
  ? path.resolve(process.env.PUBLISH_SOURCE_DIR)
  : path.join(ROOT, 'apps', 'web', 'public', 'notes_data');
const MANIFESTS = [
  // ota_manifest.json yahan se hata diya gaya (B5a, 2026-12-21): app OTA sync band hai
  // (B4 flag); web apna local ./ota_manifest.json dist se padhta hai, R2 se nahi.
  { local: path.join(ROOT, 'update_router.json'), key: 'update_router.json' },
  // Class-bundle catalog (docs/CLASS-BUNDLE-DESIGN.md) — app fetches this
  // index from the Worker and downloads only the bundles the student picks.
  // Guarded by existsSync in --full mode, so a missing file never breaks publish.
  { local: path.join(ROOT, 'bundles', 'index.json'), key: 'bundles/index.json' },
];

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const full = args.includes('--full');
const onlyIdx = args.indexOf('--only');
const only = onlyIdx >= 0 ? args[onlyIdx + 1] : null;
const fileIdx = args.indexOf('--file');
const onlyFile = fileIdx >= 0 ? args[fileIdx + 1] : null;
const tokenIdx = args.indexOf('--token');
const token =
  (tokenIdx >= 0 ? args[tokenIdx + 1] : '') || process.env.FIREBASE_ID_TOKEN || '';
const apiBase = (process.env.CONTENT_API_BASE || 'https://abhyasos.dpdns.org/api/content').replace(
  /\/+$/,
  ''
);

function fail(msg) {
  console.error(`[publish-r2] ERROR: ${msg}`);
  process.exit(1);
}

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function walk(dir, base = dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, base, out);
    else if (e.isFile()) out.push(path.relative(base, full).replace(/\\/g, '/'));
  }
  return out.sort();
}

function contentTypeFor(key) {
  if (key.endsWith('.json')) return 'application/json';
  if (key.endsWith('.pdf')) return 'application/pdf';
  if (key.endsWith('.png')) return 'image/png';
  if (key.endsWith('.jpg') || key.endsWith('.jpeg')) return 'image/jpeg';
  if (key.endsWith('.webp')) return 'image/webp';
  if (key.endsWith('.svg')) return 'image/svg+xml';
  if (key.endsWith('.txt')) return 'text/plain';
  return 'application/octet-stream';
}

async function publishOne(key, buf) {
  const url = `${apiBase}/publish?path=${encodeURIComponent(key)}`;
  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      'Content-Type': contentTypeFor(key),
      Authorization: `Bearer ${token}`,
    },
    body: buf,
  });
  const text = await res.text().catch(() => '');
  if (!res.ok) {
    throw new Error(`PUT ${key} -> HTTP ${res.status}: ${text.slice(0, 300)}`);
  }
  return text;
}

async function main() {
  if (!fs.existsSync(NOTES_DIR)) fail(`notes_data not found at ${NOTES_DIR}`);

  let files = walk(NOTES_DIR).map((rel) => ({ key: `notes_data/${rel}`, local: path.join(NOTES_DIR, rel) }));
  if (only) files = files.filter((f) => f.key.includes(`/${only}/`) || f.key === `notes_data/${only}.json`);
  if (onlyFile) files = files.filter((f) => f.key === `notes_data/${onlyFile}` || f.key === onlyFile);
  if (full) {
    for (const m of MANIFESTS) {
      if (fs.existsSync(m.local)) files.push({ key: m.key, local: m.local });
    }
  }

  if (files.length === 0) fail('No files matched. Nothing to publish.');

  console.log(`[publish-r2] ${dryRun ? 'DRY RUN' : 'PUBLISH'} — ${files.length} file(s) to ${apiBase}`);
  console.log(`[publish-r2] source: ${NOTES_DIR}`);

  if (!dryRun && !token) {
    fail(
      'FIREBASE_ID_TOKEN not set (admin token required by Worker). ' +
        'Get it from a signed-in admin session (masterAuth.currentUser.getIdToken()) ' +
        'or FIREBASE_ID_TOKEN env / --token.'
    );
  }

  let ok = 0;
  let failed = 0;
  for (const f of files) {
    const buf = fs.readFileSync(f.local);
    const hash = sha256(buf).slice(0, 12);
    if (dryRun) {
      console.log(`  [dry] ${f.key}  ${buf.length}B  sha256:${hash}`);
      ok++;
      continue;
    }
    try {
      await publishOne(f.key, buf);
      console.log(`  [ok]  ${f.key}  ${buf.length}B  sha256:${hash}`);
      ok++;
    } catch (err) {
      console.error(`  [fail] ${f.key}: ${err.message}`);
      failed++;
    }
  }

  console.log(`[publish-r2] done: ${ok} ok, ${failed} failed of ${files.length}`);
  if (failed > 0) process.exit(1);
  console.log('[publish-r2] NOTE: R2 keys present remotely but absent locally are NOT deleted (review manually).');
}

main().catch((err) => fail(err.message || String(err)));
