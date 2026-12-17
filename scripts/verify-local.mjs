#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const TMP_PUB = process.env.TMPDIR
  ? path.join(process.env.TMPDIR, 'ota_manifest_public.pem')
  : '';

const envWithPub =
  !process.env.OTA_MANIFEST_PUBLIC_KEY && TMP_PUB && fs.existsSync(TMP_PUB)
    ? { ...process.env, OTA_MANIFEST_PUBLIC_KEY: TMP_PUB }
    : process.env;

const steps = [
  ['1/11 tsc --noEmit', ['node_modules/typescript/bin/tsc', '--noEmit'], process.env],
  ['2/11 eslint src', ['node_modules/eslint/bin/eslint.js', 'src', '--quiet'], process.env],
  ['3/11 build-portal', ['scripts/build-portal.mjs'], process.env],
  ['4/11 vite build', ['node_modules/vite/bin/vite.js', 'build'], process.env],
  ['5/11 sync-and-manifest --check', ['scripts/sync-and-manifest.mjs', '--check'], envWithPub],
  ['6/11 test:portal', ['scripts/test-portal-boot.mjs'], process.env],
  ['7/11 security:check', ['scripts/security-check.mjs'], process.env],
  ['8/11 test-math-sanitizer', ['scripts/test-math-sanitizer.mjs'], process.env],
  ['9/11 test-whatsapp-worker', ['scripts/test-whatsapp-worker.mjs'], process.env],
  ['10/11 test-content-prefetch', ['scripts/test-content-prefetch.mjs'], process.env],
  ['11/11 test-feature-entitlements', ['scripts/test-feature-entitlements.mjs'], process.env],
];

for (const [label, args, env] of steps) {
  console.log(`\n[verify] === ${label} ===`);
  const res = spawnSync(process.execPath, args, {
    cwd: ROOT,
    env,
    stdio: 'inherit',
  });
  if (res.status !== 0) {
    console.error(`[verify] FAILED at step: ${label} (exit ${res.status ?? 1})`);
    process.exit(res.status ?? 1);
  }
}

// Lazy UI chunks must stay split out of the main bundle (behavioural proof for
// the modals whose e2e can only run in a signed-in shell).
const distAssets = path.join(ROOT, 'dist', 'assets');
const requiredLazyChunks = ['printStudioModal', 'floatingAiTutorModal', 'noticesDrawerModal'];
for (const chunk of requiredLazyChunks) {
  const found = fs.existsSync(distAssets) && fs.readdirSync(distAssets).some((f) => f.startsWith(chunk) && f.endsWith('.js'));
  if (!found) {
    console.error(`[verify] FAILED: lazy chunk "${chunk}" missing from dist/assets (it was inlined or not emitted).`);
    process.exit(1);
  }
}
console.log('[verify] lazy chunks present: ' + requiredLazyChunks.join(', '));

console.log('\n[verify] ALL 11 LOCAL GATES PASSED');
