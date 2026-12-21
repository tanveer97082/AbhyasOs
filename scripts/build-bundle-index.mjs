#!/usr/bin/env node
/**
 * build-bundle-index.mjs — Class bundle catalog generator.
 *
 * Replaces the content OTA channel (see docs/CLASS-BUNDLE-DESIGN.md):
 * instead of silently syncing the whole ota_manifest from GitHub, the app
 * fetches this small index from Cloudflare and the student downloads only
 * the class bundle(s) they need, on demand.
 *
 * Source of truth : public/notes_data/ by default (core-only after seed-shrink;
 *                   full regen needs a restored full tree via BUNDLE_SOURCE_DIR —
 *                   see the small-source guard in buildIndex()).
 * Output          : bundles/index.json  (committed; publish-r2 --full uploads
 *                   it to R2 as key `bundles/index.json`)
 * Version         : ota_manifest.json bundleVersion by default, so the
 *                   bundle catalog and the legacy OTA manifest stay in
 *                   lockstep during the dual-run migration. Override with
 *                   --version <v> once OTA is retired.
 *
 * Modes:
 *   node scripts/build-bundle-index.mjs           write bundles/index.json
 *   node scripts/build-bundle-index.mjs --check   verify committed index
 *                                                 matches the source tree
 *
 * Grouping is by folder prefix. Top-level subject folders (physics/,
 * biology/, ...) are Class 12 BSEB content — subjects_index.json chapter
 * paths confirm it ("physics/ch01.json", units I-IX, 70 marks = Inter 2nd
 * year). Every notes_data file must belong to exactly one bundle; uncovered
 * files are reported loudly so taxonomy drift cannot slip through.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const NOTES_DIR = process.env.BUNDLE_SOURCE_DIR
  ? path.resolve(process.env.BUNDLE_SOURCE_DIR)
  : path.join(ROOT, 'public', 'notes_data');
const OUT_PATH = path.join(ROOT, 'bundles', 'index.json');
const OTA_MANIFEST_PATH = path.join(ROOT, 'ota_manifest.json');
const checkOnly = process.argv.includes('--check');
const versionIdx = process.argv.indexOf('--version');

let version = versionIdx >= 0 ? String(process.argv[versionIdx + 1] || '') : '';
if (!version) {
  try {
    version = JSON.parse(fs.readFileSync(OTA_MANIFEST_PATH, 'utf8')).bundleVersion || '';
  } catch {
    // fall through to date-based version
  }
}
if (!version) version = new Date().toISOString().slice(0, 10);

const BUNDLES = [
  {
    id: 'core',
    title: 'Core Index',
    titleHi: 'कोर इंडेक्स',
    kind: 'core',
    prefixes: [
      'notes_data/subjects_index.json',
      'notes_data/topic_taxonomy.json',
      'notes_data/jee_official_feed.json',
      'notes_data/neet_official_feed.json',
      'notes_data/bseb_2027_notices.json',
      'notes_data/official_ebooks.json',
    ],
  },
  { id: 'class6', title: 'Class 6', titleHi: 'कक्षा 6', kind: 'class', prefixes: ['notes_data/class6/'] },
  { id: 'class7', title: 'Class 7', titleHi: 'कक्षा 7', kind: 'class', prefixes: ['notes_data/class7/'] },
  { id: 'class8', title: 'Class 8', titleHi: 'कक्षा 8', kind: 'class', prefixes: ['notes_data/class8/'] },
  { id: 'class9', title: 'Class 9', titleHi: 'कक्षा 9', kind: 'class', prefixes: ['notes_data/class9/'] },
  { id: 'class10', title: 'Class 10', titleHi: 'कक्षा 10', kind: 'class', prefixes: ['notes_data/class10/'] },
  { id: 'class11', title: 'Class 11', titleHi: 'कक्षा 11', kind: 'class', prefixes: ['notes_data/class11/'] },
  {
    id: 'class12',
    title: 'Class 12 (BSEB Inter)',
    titleHi: 'कक्षा 12',
    kind: 'class',
    prefixes: [
      'notes_data/class12/',
      'notes_data/biology/',
      'notes_data/chemistry/',
      'notes_data/physics/',
      'notes_data/mathematics/',
      'notes_data/english/',
      'notes_data/hindi/',
      'notes_data/urdu/',
      'notes_data/subject_physics.json',
    ],
  },
  { id: 'class12cbse', title: 'Class 12 CBSE', titleHi: 'कक्षा 12 CBSE', kind: 'class', prefixes: ['notes_data/class12cbse/'] },
  { id: 'practice-bank', title: 'Practice Bank (MCQ)', titleHi: 'प्रैक्टिस बैंक', kind: 'addon', prefixes: ['notes_data/practice_bank/'] },
  { id: 'model-papers', title: 'Model Papers', titleHi: 'मॉडल पेपर', kind: 'addon', prefixes: ['notes_data/model_papers/'] },
  { id: 'neet-jee-bank', title: 'NEET / JEE Question Bank', titleHi: 'NEET/JEE बैंक', kind: 'addon', prefixes: ['notes_data/neet_jee_bank/'] },
];

function fail(msg) {
  console.error(`[build-bundle-index] ERROR: ${msg}`);
  process.exit(1);
}

function walk(dir, base = dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, base, out);
    else if (entry.isFile()) out.push(path.relative(base, full).replace(/\\/g, '/'));
  }
  return out;
}

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function bundleOf(key) {
  for (const def of BUNDLES) {
    if (def.prefixes.some((p) => key.startsWith(p))) return def.id;
  }
  return null;
}

function buildIndex() {
  if (!fs.existsSync(NOTES_DIR)) fail(`notes_data not found at ${NOTES_DIR}`);
  const relFiles = walk(NOTES_DIR);
  if (relFiles.length < 500 && !checkOnly) {
    fail(`source tree has only ${relFiles.length} files — local copies are core-only after seed-shrink. To regenerate the catalog, restore the full notes_data tree from git history into a temp dir and set BUNDLE_SOURCE_DIR=<dir>. The committed bundles/index.json remains authoritative for downloads.`);
  }
  const byBundle = new Map(BUNDLES.map((d) => [d.id, []]));
  const uncovered = [];
  for (const rel of relFiles) {
    const key = `notes_data/${rel}`;
    const id = bundleOf(key);
    if (!id) {
      uncovered.push(key);
      continue;
    }
    const buf = fs.readFileSync(path.join(NOTES_DIR, rel));
    byBundle.get(id).push({ path: key, sha256: sha256(buf), bytes: buf.length });
  }
  const bundles = BUNDLES.map((def) => {
    const files = byBundle.get(def.id).sort((a, b) => a.path.localeCompare(b.path));
    return {
      id: def.id,
      title: def.title,
      titleHi: def.titleHi,
      kind: def.kind,
      prefixes: def.prefixes,
      fileCount: files.length,
      totalBytes: files.reduce((s, f) => s + f.bytes, 0),
      files,
    };
  });
  return {
    schema: 1,
    version,
    generatedAt: new Date().toISOString(),
    source: process.env.BUNDLE_SOURCE_DIR ? path.relative(ROOT, NOTES_DIR) : 'public/notes_data',
    totalFiles: bundles.reduce((s, b) => s + b.fileCount, 0),
    totalBytes: bundles.reduce((s, b) => s + b.totalBytes, 0),
    uncoveredFiles: uncovered,
    bundles,
  };
}

function fmtMB(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const index = buildIndex();

if (checkOnly) {
  if (!fs.existsSync(OUT_PATH)) fail(`missing ${path.relative(ROOT, OUT_PATH)} — run: node scripts/build-bundle-index.mjs`);
  const committed = JSON.parse(fs.readFileSync(OUT_PATH, 'utf8'));
  if (index.totalFiles < 500) {
    // Core-only local source (post-seed-shrink): validate committed catalog
    // structure only; full regeneration requires a restored source tree.
    const probs = [];
    if (!Array.isArray(committed.bundles) || committed.bundles.length === 0) probs.push('catalog has no bundles');
    let sum = 0;
    for (const b of committed.bundles || []) {
      sum += b.fileCount || 0;
      const expected = (b.files || []).length;
      if (b.fileCount !== expected) probs.push(`bundle ${b.id}: fileCount ${b.fileCount} != files ${expected}`);
      for (const f of b.files || []) {
        if (!f.path || !/^[0-9a-f]{64}$/.test(f.sha256 || '') || !(f.bytes > 0)) probs.push(`bundle ${b.id}: bad file entry ${f.path}`);
      }
    }
    if (committed.totalFiles !== sum) probs.push(`totalFiles ${committed.totalFiles} != bundle sum ${sum}`);
    if ((committed.uncoveredFiles || []).length) probs.push(`uncovered files present: ${committed.uncoveredFiles.join(', ')}`);
    if (probs.length) {
      console.error('[build-bundle-index] CHECK FAILED (catalog structure):');
      for (const p of probs) console.error(`  - ${p}`);
      process.exit(1);
    }
    console.log(`[build-bundle-index] CHECK PASSED (committed catalog structure; core-only local source, ${index.totalFiles} files) | version ${committed.version} | ${committed.totalFiles} files | ${fmtMB(committed.totalBytes)}`);
    process.exit(0);
  }
  const probs = [];
  if (committed.version !== index.version) probs.push(`version: committed ${committed.version} != generated ${index.version}`);
  const committedById = new Map((committed.bundles || []).map((b) => [b.id, b]));
  for (const b of index.bundles) {
    const c = committedById.get(b.id);
    if (!c) {
      probs.push(`bundle ${b.id} missing in committed index`);
      continue;
    }
    if (JSON.stringify(c.files) !== JSON.stringify(b.files)) probs.push(`bundle ${b.id}: file list/hashes differ (regenerate index)`);
    if (c.totalBytes !== b.totalBytes || c.fileCount !== b.fileCount) probs.push(`bundle ${b.id}: totals differ`);
  }
  if (index.uncoveredFiles.length) probs.push(`uncovered files (no bundle owns them): ${index.uncoveredFiles.join(', ')}`);
  if (probs.length) {
    console.error('[build-bundle-index] CHECK FAILED:');
    for (const p of probs) console.error(`  - ${p}`);
    process.exit(1);
  }
  console.log(`[build-bundle-index] CHECK PASSED | version ${index.version} | ${index.totalFiles} files | ${fmtMB(index.totalBytes)}`);
  process.exit(0);
}

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
fs.writeFileSync(OUT_PATH, `${JSON.stringify(index, null, 2)}\n`);

console.log(`[build-bundle-index] wrote ${path.relative(ROOT, OUT_PATH)} | version ${index.version}`);
for (const b of index.bundles) {
  console.log(`  ${b.id.padEnd(14)} ${String(b.fileCount).padStart(5)} files  ${fmtMB(b.totalBytes).padStart(9)}  (${b.kind})`);
}
console.log(`  ${'TOTAL'.padEnd(14)} ${String(index.totalFiles).padStart(5)} files  ${fmtMB(index.totalBytes).padStart(9)}`);
if (index.uncoveredFiles.length) {
  console.error(`[build-bundle-index] WARNING ${index.uncoveredFiles.length} uncovered file(s) — assign them to a bundle in BUNDLES:`);
  for (const f of index.uncoveredFiles) console.error(`  - ${f}`);
} else {
  console.log('[build-bundle-index] all notes_data files assigned to a bundle');
}
