#!/usr/bin/env node
/**
 * review-docs.mjs — Phase 11.5 docs review helper.
 *
 * Checks that all Phase 11.5 deliverables exist and that the 11.5 checkbox
 * in docs/upgradation-plan.md is marked [x]. Run with:
 *   npm run docs:review
 */

import { readFileSync } from 'node:fs';

const ROOT = new URL('..', import.meta.url).pathname;
const DOCS = [
  'docs/widget-interface-spec.md',
  'docs/extension-allowlists.md',
  'docs/in-context-help.md',
  'docs/release-notes-template.md',
  'docs/operator-runbook.md',
];

let ok = true;

for (const doc of DOCS) {
  try {
    readFileSync(`${ROOT}/${doc}`, 'utf8');
    console.log(`✓ ${doc} exists`);
  } catch {
    console.error(`✗ ${doc} MISSING`);
    ok = false;
  }
}

const plan = readFileSync(`${ROOT}/docs/upgradation-plan.md`, 'utf8');
const m = plan.match(/- \[(x| )\] \*\*11\.5 Extension boundaries and help/);
if (m && m[1] === 'x') {
  console.log('✓ docs/upgradation-plan.md — 11.5 marked [x]');
} else {
  console.error('✗ docs/upgradation-plan.md — 11.5 NOT marked [x] (edit the checkbox)');
  ok = false;
}

console.log(
  ok
    ? '\nAll Phase 11.5 deliverables present and 11.5 marked complete.'
    : '\nReview FAILED — fix the items above.',
);
process.exit(ok ? 0 : 1);
