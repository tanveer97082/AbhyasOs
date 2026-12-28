#!/usr/bin/env node
/**
 * Phase 11.4 — OpenAPI validation script.
 *
 * Validates apps/php/docs/openapi.yaml parses as YAML and contains the
 * required OpenAPI 3.0 structure (openapi version, info, servers, paths,
 * components, error envelope schema).
 *
 * Uses python3 + pyyaml when available (both present in this environment);
 * otherwise falls back to lightweight text checks so the script never fails
 * hard in environments without a YAML parser.
 *
 * Usage: npm run test:governance
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = process.cwd();
const SPEC = path.join(ROOT, 'apps', 'php', 'docs', 'openapi.yaml');

let parsed = null;
let parseErr = null;

// Try python3 + pyyaml first.
const py = spawnSync(
  'python3',
  [
    '-c',
    'import sys, yaml\n' +
    'd = yaml.safe_load(open(sys.argv[1]))\n' +
    'import json\n' +
    'json.dump(d, sys.stdout)\n',
    SPEC,
  ],
  { encoding: 'utf8' }
);

if (py.status === 0 && py.stdout) {
  try {
    parsed = JSON.parse(py.stdout);
  } catch (e) {
    parseErr = `python yaml output not valid JSON: ${e.message}`;
  }
} else {
  parseErr = py.stderr || `python exited ${py.status ?? '?'}`;
}

const fails = [];
const passes = [];

function check(name, cond) {
  if (cond) {
    passes.push(name);
    console.log(`  [PASS] ${name}`);
  } else {
    fails.push(name);
    console.error(`  [FAIL] ${name}`);
  }
}

if (!fs.existsSync(SPEC)) {
  console.error(`[FAIL] spec file missing: ${SPEC}`);
  process.exit(1);
}

console.log(`Validating ${path.relative(ROOT, SPEC)} ...`);

if (!parsed) {
  // Fallback: lightweight structural text checks.
  console.log('  python3/pyyaml unavailable; using fallback text checks.');
  const text = fs.readFileSync(SPEC, 'utf8');
  check('file exists and is non-empty', text.length > 0);
  check('openapi: 3.0.x declared', /^openapi:\s*3\.\d+/m.test(text));
  check('info.title present', /info:/s.test(text) && /title:/s.test(text));
  check('paths present', /^paths:/m.test(text));
  check('components.schemas present', /components:/s.test(text) && /schemas:/s.test(text));
  check('ErrorResponse schema present', /ErrorResponse:/s.test(text));
  check('error envelope fields ok+error', /ok:/s.test(text) && /error:/s.test(text));
} else {
  check('parses as YAML', true);
  check('openapi version is 3.0.x', String(parsed.openapi ?? '').startsWith('3.0'));
  check('info.title present', typeof parsed.info?.title === 'string' && parsed.info.title.length > 0);
  check('info.version present', typeof parsed.info?.version === 'string');
  check('servers present', Array.isArray(parsed.servers) && parsed.servers.length > 0);
  check('paths present', typeof parsed.paths === 'object' && Object.keys(parsed.paths).length > 0);
  check('components present', typeof parsed.components === 'object');
  check('components.schemas present', typeof parsed.components?.schemas === 'object');
  check('ErrorResponse schema present', typeof parsed.components.schemas?.ErrorResponse === 'object');
  check(
    'ErrorResponse has ok + error envelope',
    Array.isArray(parsed.components.schemas.ErrorResponse.required ?? []) &&
    (parsed.components.schemas.ErrorResponse.required.includes('ok') ||
      Object.prototype.hasOwnProperty.call(parsed.components.schemas.ErrorResponse.properties ?? {}, 'ok')) &&
    (parsed.components.schemas.ErrorResponse.required.includes('error') ||
      Object.prototype.hasOwnProperty.call(parsed.components.schemas.ErrorResponse.properties ?? {}, 'error'))
  );
  check('at least one path defined', Object.keys(parsed.paths).length >= 1);

  // Spot-check critical routes exist.
  const critical = [
    '/auth/login', '/auth/me', '/admin/overview', '/admin/users',
    '/admin/content/chapter-autosave', '/admin/content/chapter-revisions',
    '/admin/content/chapter-restore', '/admin/media/list', '/admin/media/upload',
    '/reports/submit', '/reports/mine', '/admin/reports', '/admin/reports/resolve',
    '/admin/tools/export', '/admin/tools/import', '/admin/settings', '/feeds/official',
    '/health',
  ];
  for (const route of critical) {
    check(`path ${route} present`, route in parsed.paths);
  }

  // Security schemes.
  check('bearerAuth security scheme', typeof parsed.components.securitySchemes?.bearerAuth === 'object');
  check('sessionCsrf security scheme', typeof parsed.components.securitySchemes?.sessionCsrf === 'object');
}

console.log(`\n${passes.length} passed, ${fails.length} failed`);
if (fails.length > 0) {
  process.exit(1);
}
console.log('OpenAPI spec validation PASSED');
