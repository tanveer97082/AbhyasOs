#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { build } from 'vite';

const ROOT = process.cwd();
const PORTAL_ENTRY = path.resolve(ROOT, 'apps', 'portal', 'index.ts');
const PORTAL_OUT_DIR = path.resolve(ROOT, 'apps', 'android', 'app', 'src', 'main', 'assets', 'portal');
const PORTAL_JS_PATH = path.join(PORTAL_OUT_DIR, 'exam_portal.js');
const PORTAL_CSS_PATH = path.join(PORTAL_OUT_DIR, 'exam_portal.css');

async function buildPortalBundle() {
  if (!fs.existsSync(PORTAL_ENTRY)) {
    throw new Error(`Missing portal entry: ${PORTAL_ENTRY}`);
  }

  await build({
    configFile: false,
    root: ROOT,
    base: './',
    publicDir: false,
    logLevel: 'warn',
    resolve: {
      alias: {
        '@shared': path.resolve(ROOT, 'packages', 'shared'),
        '@content-client': path.resolve(ROOT, 'packages', 'content-client'),
        '@web': path.resolve(ROOT, 'apps', 'web', 'src'),
      },
    },
    build: {
      outDir: PORTAL_OUT_DIR,
      emptyOutDir: true,
      minify: false,
      sourcemap: false,
      cssCodeSplit: false,
      target: 'es2020',
      lib: {
        entry: PORTAL_ENTRY,
        name: 'AbhyasOSPortal',
        formats: ['iife'],
        fileName: () => 'exam_portal.js',
        cssFileName: 'exam_portal',
      },
      rollupOptions: {
        output: {
          inlineDynamicImports: true,
          assetFileNames: (assetInfo) => {
            if (assetInfo.names && assetInfo.names.some((n) => n.endsWith('.css'))) {
              return 'exam_portal.css';
            }
            return '[name][extname]';
          },
        },
      },
    },
  });

  if (!fs.existsSync(PORTAL_JS_PATH) || fs.statSync(PORTAL_JS_PATH).size < 1024) {
    throw new Error(`Compiled portal JS missing or empty: ${PORTAL_JS_PATH}`);
  }
  if (!fs.existsSync(PORTAL_CSS_PATH) || fs.statSync(PORTAL_CSS_PATH).size < 1024) {
    throw new Error(`Compiled portal CSS missing or empty: ${PORTAL_CSS_PATH}`);
  }

  const jsText = fs.readFileSync(PORTAL_JS_PATH, 'utf8');
  const cssText = fs.readFileSync(PORTAL_CSS_PATH, 'utf8');

  // Verify classic non-module IIFE JS (compatible with file:// WebView allowFileAccessFromFileURLs=false)
  if (/^\s*(?:import|export)\s/m.test(jsText)) {
    throw new Error('Compiled exam_portal.js contains top-level ESM import/export syntax; must be a classic IIFE.');
  }
  new vm.Script(jsText, { filename: 'exam_portal.js' });

  // Verify no unresolved CSS @import directives remain
  if (/@import\s+/i.test(cssText)) {
    throw new Error('Compiled exam_portal.css still contains unresolved @import statements.');
  }

  const jsKb = (Buffer.byteLength(jsText, 'utf8') / 1024).toFixed(1);
  const cssKb = (Buffer.byteLength(cssText, 'utf8') / 1024).toFixed(1);
  console.log(`[build-portal] Compiled apps/portal -> portal/exam_portal.js (${jsKb} KB IIFE) + portal/exam_portal.css (${cssKb} KB)`);
}

buildPortalBundle().catch((err) => {
  console.error('[build-portal] ERROR:', err && err.stack ? err.stack : err);
  process.exit(1);
});
