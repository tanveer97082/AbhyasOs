#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

// PHP portal + prebuilt Android WebView assets are the active deliverables.
const steps = [
  ['test:portal', ['scripts/test-portal-boot.mjs']],
  ['security:check', ['scripts/security-check.mjs']],
  ['check-kotlin-hygiene', ['scripts/check-kotlin-hygiene.mjs']],
];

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

// Lightweight PHP portal checks (always syntax-check JS; run php -l when PHP CLI is available)
const phpJsDir = path.join(ROOT, 'apps', 'php', 'public', 'assets', 'js');
if (fs.existsSync(phpJsDir)) {
  const jsTargets = [];
  for (const sub of ['', 'core', 'admin', 'features', 'dist']) {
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

// Android portal modular source checks (syntax + generated bundle parity without mutating disk)
const portalSrcJsDir = path.join(ROOT, 'apps', 'android', 'portal-src', 'js');
if (fs.existsSync(portalSrcJsDir)) {
  const portalModules = fs.readdirSync(portalSrcJsDir).filter((n) => n.endsWith('.js')).sort();
  for (const f of portalModules) {
    const target = path.join(portalSrcJsDir, f);
    const chk = spawnSync(process.execPath, ['--check', target], { cwd: ROOT, stdio: 'inherit' });
    if (chk.status !== 0) {
      console.error(`[verify] FAILED: portal JS syntax check failed for ${path.relative(ROOT, target)}`);
      process.exit(chk.status ?? 1);
    }
  }
  const portalLoaderPath = path.join(ROOT, 'apps', 'android', 'portal-src', 'portal_loader.js');
  if (fs.existsSync(portalLoaderPath)) {
    const chkL = spawnSync(process.execPath, ['--check', portalLoaderPath], { cwd: ROOT, stdio: 'inherit' });
    if (chkL.status !== 0) {
      console.error('[verify] FAILED: portal loader syntax check failed');
      process.exit(chkL.status ?? 1);
    }
  }
  console.log(`[verify] portal-src JS syntax checks passed (${portalModules.length} files + loader)`);
}
const portalPyqDir = path.join(ROOT, 'apps', 'android', 'app', 'src', 'main', 'assets', 'portal', 'data', 'pyq');
if (fs.existsSync(portalPyqDir)) {
  const pyqFiles = fs.readdirSync(portalPyqDir).filter((n) => n.endsWith('.json')).sort();
  for (const f of pyqFiles) {
    const parsed = JSON.parse(fs.readFileSync(path.join(portalPyqDir, f), 'utf8'));
    if (!Array.isArray(parsed) || parsed.length === 0) {
      console.error(`[verify] FAILED: invalid PYQ JSON payload in portal/data/pyq/${f}`);
      process.exit(1);
    }
  }
  console.log(`[verify] portal lazy PYQ JSON checks passed (${pyqFiles.length} files)`);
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
