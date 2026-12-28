#!/usr/bin/env node
/**
 * review-docs.mjs — Operational & interface docs review helper.
 *
 * Checks that all deliverable docs exist. Run with:
 *   pnpm run docs:review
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

console.log(
  ok
    ? `\nAll ${DOCS.length} deliverable docs present.`
    : '\nReview FAILED — fix the items above.',
);
process.exit(ok ? 0 : 1);
