#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const ROOT = process.cwd();
const sharedPath = path.join(ROOT, 'packages', 'shared', 'utils', 'examPack', 'shared.ts');
const src = fs.readFileSync(sharedPath, 'utf8');

// Extract pure functions qualityTierRank + prioritizeByQualityTier without browser/DOM imports
const startIdx = src.indexOf('export function qualityTierRank');
const endIdx = src.indexOf('export function competitiveQuestionHtml');
assert.ok(startIdx >= 0 && endIdx > startIdx, 'Could not locate qualityTier helpers in shared.ts');

const sliceTs = src.slice(startIdx, endIdx);
const compiled = ts.transpileModule(sliceTs, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;

const mod = { exports: {} };
new Function('exports', 'module', compiled)(mod.exports, mod);
const { qualityTierRank, prioritizeByQualityTier } = mod.exports;

assert.equal(qualityTierRank('high_yield'), 0);
assert.equal(qualityTierRank('core'), 1);
assert.equal(qualityTierRank(undefined), 1);
assert.equal(qualityTierRank('drill'), 2);

const sample = [
  { id: 'd1', qualityTier: 'drill' },
  { id: 'c1', qualityTier: 'core' },
  { id: 'h1', qualityTier: 'high_yield' },
  { id: 'u1' },
  { id: 'd2', qualityTier: 'drill' },
  { id: 'h2', qualityTier: 'high_yield' },
];

const ordered = prioritizeByQualityTier(sample, (x) => x.qualityTier);
assert.deepEqual(
  ordered.map((x) => x.id),
  ['h1', 'h2', 'c1', 'u1', 'd1', 'd2'],
  'high_yield must precede core/untagged, which must precede drill',
);

// Small limit picks only high_yield + core
assert.deepEqual(
  ordered.slice(0, 4).map((x) => x.id),
  ['h1', 'h2', 'c1', 'u1'],
);

// Large limit never drops drills when needed to fill count
assert.equal(ordered.slice(0, 6).length, 6);
assert.deepEqual(
  ordered.slice(0, 6).map((x) => x.id),
  ['h1', 'h2', 'c1', 'u1', 'd1', 'd2'],
);

// Custom bucket orderer (e.g. seeded reverse) only reorders within each tier
const reversed = prioritizeByQualityTier(
  sample,
  (x) => x.qualityTier,
  (b) => [...b].reverse(),
);
assert.deepEqual(
  reversed.map((x) => x.id),
  ['h2', 'h1', 'u1', 'c1', 'd2', 'd1'],
);

console.log('[test-quality-tier-demotion] PASS: tier ranking, soft-demotion, and drill fallback verified.');
