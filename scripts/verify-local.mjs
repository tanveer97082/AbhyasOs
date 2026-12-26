#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

// Post-split (Phase 7) paths: source lives in apps/ + packages/, not src/.
// Playwright is opt-in because browsers are not runnable in every local sandbox;
// CI runs it separately via `npm run test:e2e`.
const steps = [
  ['tsc --noEmit', ['node_modules/typescript/bin/tsc', '--noEmit']],
  ['eslint apps packages', ['node_modules/eslint/bin/eslint.js', 'apps', 'packages', '--quiet']],
  ['build-portal', ['scripts/build-portal.mjs']],
  ['vite build apps/web', ['node_modules/vite/bin/vite.js', 'build', 'apps/web']],
  ['sync-and-manifest --check', ['scripts/sync-and-manifest.mjs', '--check']],
  ['test:portal', ['scripts/test-portal-boot.mjs']],
  ['security:check', ['scripts/security-check.mjs']],
  ['check-kotlin-hygiene', ['scripts/check-kotlin-hygiene.mjs']],
  ['test-math-sanitizer', ['scripts/test-math-sanitizer.mjs']],
  ['test-topic-recall-dedup', ['scripts/test-topic-recall-dedup.mjs']],
  ['test-whatsapp-worker', ['scripts/test-whatsapp-worker.mjs']],
  ['test-content-prefetch', ['scripts/test-content-prefetch.mjs']],
  ['test-feature-entitlements', ['scripts/test-feature-entitlements.mjs']],
  ['test-exam-scoring', ['scripts/test-exam-scoring.mjs']],
];

if (process.env.VERIFY_E2E === '1') {
  steps.push(['test:e2e (Playwright)', ['node_modules/@playwright/test/cli.js', 'test']]);
}

const total = steps.length;
for (const [index, [label, args]] of steps.entries()) {
  console.log(`\n[verify] === ${index + 1}/${total} ${label} ===`);
  const res = spawnSync(process.execPath, args, {
    cwd: ROOT,
    env: process.env,
    stdio: 'inherit',
  });
  if (res.status !== 0) {
    console.error(`[verify] FAILED at step: ${label} (exit ${res.status ?? 1})`);
    process.exit(res.status ?? 1);
  }
}

// Lazy UI chunks must stay split out of the main bundle (behavioural proof for
// the modals whose e2e can only run in a signed-in shell).
const distAssets = path.join(ROOT, 'apps', 'web', 'dist', 'assets');
const requiredLazyChunks = [
  'printStudioModal',
  'noticesDrawerModal',
  'dashboardCharts',
  'notesTab',
  'revisionTab',
  'testsTab',
  'cbtExam',
  'printExports',
  'settingsModals',
  'studentProfileModals',
  'roleFrontPage',
  'bottomSheetPicker',
];
for (const chunk of requiredLazyChunks) {
  const found = fs.existsSync(distAssets) && fs.readdirSync(distAssets).some((f) => f.startsWith(chunk) && f.endsWith('.js'));
  if (!found) {
    console.error(`[verify] FAILED: lazy chunk "${chunk}" missing from dist/assets (it was inlined or not emitted).`);
    process.exit(1);
  }
}
console.log('[verify] lazy chunks present: ' + requiredLazyChunks.join(', '));

if (process.env.VERIFY_E2E !== '1') {
  console.log('[verify] e2e skipped (set VERIFY_E2E=1 npm run verify to include Playwright)');
}

// Lightweight PHP portal checks (always syntax-check JS; run php -l when PHP CLI is available)
const phpJsDir = path.join(ROOT, 'apps', 'php', 'public', 'assets', 'js');
if (fs.existsSync(phpJsDir)) {
  const jsTargets = [];
  for (const sub of ['', 'core', 'admin', 'dist']) {
    const dir = sub ? path.join(phpJsDir, sub) : phpJsDir;
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.js')).sort()) {
      jsTargets.push(path.join(dir, f));
    }
  }
  for (const target of jsTargets) {
    const chk = spawnSync(process.execPath, ['--check', target], { cwd: ROOT, stdio: 'inherit' });
    if (chk.status !== 0) {
      console.error(`[verify] FAILED: PHP JS syntax check failed for ${path.relative(ROOT, target)}`);
      process.exit(chk.status ?? 1);
    }
  }
  console.log(`[verify] php JS syntax checks passed (${jsTargets.length} files)`);
}
const hasPhp = spawnSync('php', ['-v'], { stdio: 'ignore' }).status === 0;
if (hasPhp) {
  const phpVerify = spawnSync('php', ['scripts/verify-php-data.php'], { cwd: ROOT, stdio: 'inherit' });
  if (phpVerify.status !== 0) {
    console.error('[verify] FAILED: scripts/verify-php-data.php returned non-zero');
    process.exit(phpVerify.status ?? 1);
  }
} else {
  console.log('[verify] php CLI not installed; skipping verify-php-data.php');
}
console.log(`\n[verify] ALL ${total} LOCAL GATES PASSED`);
