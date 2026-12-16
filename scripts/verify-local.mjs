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
  ['1/9 tsc --noEmit', ['node_modules/typescript/bin/tsc', '--noEmit'], process.env],
  ['2/9 eslint src', ['node_modules/eslint/bin/eslint.js', 'src', '--quiet'], process.env],
  ['3/9 build-portal', ['scripts/build-portal.mjs'], process.env],
  ['4/9 vite build', ['node_modules/vite/bin/vite.js', 'build'], process.env],
  ['5/9 sync-and-manifest --check', ['scripts/sync-and-manifest.mjs', '--check'], envWithPub],
  ['6/9 test:portal', ['scripts/test-portal-boot.mjs'], process.env],
  ['7/9 security:check', ['scripts/security-check.mjs'], process.env],
  ['8/9 test-math-sanitizer', ['scripts/test-math-sanitizer.mjs'], process.env],
  ['9/9 test-whatsapp-worker', ['scripts/test-whatsapp-worker.mjs'], process.env],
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

console.log('\n[verify] ALL 9 LOCAL GATES PASSED');
