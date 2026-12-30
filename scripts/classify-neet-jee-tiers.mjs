#!/usr/bin/env node
/**
 * classify-neet-jee-tiers.mjs — Phase 5 structural deduplication & quality tiering.
 *
 * Reads all 12 `neet_jee_bank/*.json` files under `--dir <notes_data-root>`
 * (default `$NOTES_DATA_DIR` or `apps/php/data/notes_data`), computes a
 * deterministic `stemClusterId` from the normalized 120-char primary stem
 * prefix (Hindi/English) + per-file cluster size, and assigns an additive
 * `qualityTier` ("high_yield" | "core" | "drill") without deleting any
 * existing fields.
 *
 * Usage:
 *   node scripts/classify-neet-jee-tiers.mjs --dir "$TMPDIR/notes-publish" [--dry-run]
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

function argValue(name) {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : '';
}

const dryRun = process.argv.includes('--dry-run');
const baseDir = path.resolve(
  argValue('--dir') ||
    process.env.NOTES_DATA_DIR ||
    path.join(process.cwd(), 'apps', 'php', 'data', 'notes_data'),
);
const bankDir = path.join(baseDir, 'neet_jee_bank');

if (!fs.existsSync(bankDir)) {
  console.error(`[classify-neet-jee-tiers] ERROR: neet_jee_bank not found at ${bankDir}`);
  process.exit(1);
}

const CURATED_SOURCES = new Set([
  'vvi',
  'ncert-exemplar',
  'board',
  'ncert',
  'Chemistry numericals (NEET/JEE level-up)',
]);

function normalizeStemPrefix(q) {
  const raw = String(q.question || q.questionEn || '');
  const clean = raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  if (clean) return clean.slice(0, 120);
  const en = String(q.questionEn || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  return en.slice(0, 120);
}

function isNumerical(q) {
  return q.questionType === 'numerical' || q.qtype === 'numerical';
}

function hasVerifiedYear(q) {
  const yr = String(q.year || '').trim();
  return /\b(19|20)\d{2}\b/.test(yr);
}

function isConceptualType(q) {
  return (
    q.questionType === 'assertion-reason' ||
    q.questionType === 'statement' ||
    q.qtype === 'assertion-reason' ||
    q.qtype === 'statement'
  );
}

function repScore(q) {
  let score = 0;
  if (isNumerical(q)) score += 100;
  if (hasVerifiedYear(q)) score += 80;
  if (CURATED_SOURCES.has(String(q.source || '').trim())) score += 50;
  if (q.level === 'hard') score += 20;
  else if (q.level === 'normal') score += 10;
  if (isConceptualType(q)) score += 8;
  const expHi = String(q.explanation || '').trim();
  const expEn = String(q.explanationEn || '').trim();
  if (expHi.length >= 30 && expEn.length >= 30) score += 4;
  return score;
}

function discoverPacks(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  const packs = [];
  for (const e of entries) {
    if (e.isFile() && e.name.endsWith('.json')) {
      packs.push({ packId: e.name.replace(/\.json$/, ''), filePaths: [path.join(dir, e.name)] });
    } else if (e.isDirectory()) {
      const subDir = path.join(dir, e.name);
      const subFiles = fs
        .readdirSync(subDir)
        .filter((f) => f.endsWith('.json') && f !== 'index.json')
        .sort()
        .map((f) => path.join(subDir, f));
      if (subFiles.length > 0) {
        packs.push({ packId: e.name, filePaths: subFiles });
      }
    }
  }
  return packs;
}

const packs = discoverPacks(bankDir);

if (packs.length === 0) {
  console.error(`[classify-neet-jee-tiers] ERROR: no JSON packs found in ${bankDir}`);
  process.exit(1);
}

const grand = { total: 0, clustersGt1: 0, inClustersGt1: 0, high_yield: 0, core: 0, drill: 0 };

for (const pack of packs) {
  const loadedFiles = pack.filePaths.map((fullPath) => {
    const rawText = fs.readFileSync(fullPath, 'utf8');
    const data = JSON.parse(rawText);
    return { fullPath, rawText, data, mcqs: Array.isArray(data.mcqs) ? data.mcqs : [] };
  });

  // Cluster across ALL chapters in the pack so cross-chapter duplicates match legacy flat-file behavior.
  const clusters = new Map();
  let globalIdx = 0;
  let totalMcqs = 0;
  for (const lf of loadedFiles) {
    for (const q of lf.mcqs) {
      const prefix = normalizeStemPrefix(q);
      if (!clusters.has(prefix)) clusters.set(prefix, []);
      clusters.get(prefix).push({ q, idx: globalIdx++ });
      totalMcqs += 1;
    }
  }

  const fileCounts = { total: totalMcqs, clustersGt1: 0, inClustersGt1: 0, high_yield: 0, core: 0, drill: 0 };

  for (const [prefix, members] of clusters.entries()) {
    const clusterSize = members.length;
    if (clusterSize > 1) {
      fileCounts.clustersGt1 += 1;
      fileCounts.inClustersGt1 += clusterSize;
    }
    const hash10 = crypto.createHash('sha256').update(prefix, 'utf8').digest('hex').slice(0, 10);
    const stemClusterId = `sc_${hash10}_n${clusterSize}`;

    members.sort((a, b) => repScore(b.q) - repScore(a.q) || a.idx - b.idx);

    members.forEach(({ q }, rank) => {
      const num = isNumerical(q);
      const yr = hasVerifiedYear(q);
      const curated = CURATED_SOURCES.has(String(q.source || '').trim());
      const conceptual = isConceptualType(q);
      const isTfFill = q.qtype === 'true-false' || q.qtype === 'fill-blank';

      let qualityTier;
      if (num || yr) {
        qualityTier = 'high_yield';
      } else if (clusterSize >= 3 && rank >= 1) {
        qualityTier = 'drill';
      } else if (isTfFill && clusterSize >= 2 && rank >= 1) {
        qualityTier = 'drill';
      } else if (curated && clusterSize <= 2) {
        qualityTier = 'high_yield';
      } else if (conceptual && clusterSize === 1) {
        qualityTier = 'high_yield';
      } else {
        qualityTier = 'core';
      }

      q.stemClusterId = stemClusterId;
      q.qualityTier = qualityTier;
      fileCounts[qualityTier] += 1;
    });
  }

  if (!dryRun) {
    for (const lf of loadedFiles) {
      const usesNewlines = lf.rawText.slice(0, 200).includes('\n');
      const serialized = usesNewlines ? `${JSON.stringify(lf.data, null, 2)}\n` : JSON.stringify(lf.data);
      fs.writeFileSync(lf.fullPath, serialized, 'utf8');
    }
  }

  grand.total += fileCounts.total;
  grand.clustersGt1 += fileCounts.clustersGt1;
  grand.inClustersGt1 += fileCounts.inClustersGt1;
  grand.high_yield += fileCounts.high_yield;
  grand.core += fileCounts.core;
  grand.drill += fileCounts.drill;

  console.log(
    `${pack.packId.padEnd(23)} files=${String(loadedFiles.length).padStart(2)}  total=${String(fileCounts.total).padStart(4)}  clusters>1=${String(fileCounts.clustersGt1).padStart(3)}  inClusters=${String(fileCounts.inClustersGt1).padStart(4)}  high_yield=${String(fileCounts.high_yield).padStart(4)}  core=${String(fileCounts.core).padStart(4)}  drill=${String(fileCounts.drill).padStart(4)}`,
  );
}

console.log(
  `TOTAL`.padEnd(23) +
    `            total=${String(grand.total).padStart(4)}  clusters>1=${String(grand.clustersGt1).padStart(3)}  inClusters=${String(grand.inClustersGt1).padStart(4)}  high_yield=${String(grand.high_yield).padStart(4)}  core=${String(grand.core).padStart(4)}  drill=${String(grand.drill).padStart(4)}`,
);
