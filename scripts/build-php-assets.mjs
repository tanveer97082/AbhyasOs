#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const esbuildBin = join(rootDir, 'node_modules', '.bin', 'esbuild');
const jsDir = join(rootDir, 'apps', 'php', 'public', 'assets', 'js');
const cssDir = join(rootDir, 'apps', 'php', 'public', 'assets', 'css');
const jsDistDir = join(jsDir, 'dist');
const cssDistDir = join(cssDir, 'dist');

mkdirSync(jsDistDir, { recursive: true });
mkdirSync(cssDistDir, { recursive: true });

const jsFiles = readdirSync(jsDir).filter((f) => f.endsWith('.js')).sort();
for (const file of jsFiles) {
  const src = join(jsDir, file);
  const out = join(jsDistDir, file);
  const targetFlag = file === 'legacy-banner.js'
    ? '--target=es5'
    : '--target=es2018,chrome67,ios12,firefox68';
  execFileSync(esbuildBin, [src, targetFlag, '--minify', `--outfile=${out}`], { stdio: 'inherit' });
  const inSz = statSync(src).size;
  const outSz = statSync(out).size;
  console.log(`JS  ${file}: ${inSz} B -> ${outSz} B (${targetFlag})`);
}

const cssFiles = readdirSync(cssDir).filter((f) => f.endsWith('.css')).sort();
for (const file of cssFiles) {
  const src = join(cssDir, file);
  const out = join(cssDistDir, file);
  execFileSync(
    esbuildBin,
    [src, '--target=chrome67,ios12,firefox68', '--minify', `--outfile=${out}`],
    { stdio: 'inherit' }
  );
  const inSz = statSync(src).size;
  const outSz = statSync(out).size;
  console.log(`CSS ${file}: ${inSz} B -> ${outSz} B`);
}
