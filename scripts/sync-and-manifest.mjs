#!/usr/bin/env node
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = process.cwd();
const DIST_DIR = path.join(ROOT, 'dist');
const ASSETS_DIR = path.join(ROOT, 'android', 'app', 'src', 'main', 'assets');
const ANDROID_NOTES_DIR = path.join(ASSETS_DIR, 'notes_data');
const CDN_NOTES_DIR = path.join(ROOT, 'cdn_content', 'notes_data');
const PUBLIC_NOTES_DIR = path.join(ROOT, 'public', 'notes_data');
const MANIFEST_PATH = path.join(ROOT, 'ota_manifest.json');
const PUBLIC_MANIFEST_PATH = path.join(ROOT, 'public', 'ota_manifest.json');
const ANDROID_MANIFEST_PATH = path.join(ASSETS_DIR, 'ota_manifest.json');
const UPDATE_ROUTER_PATH = path.join(ROOT, 'update_router.json');
const PUBLIC_UPDATE_ROUTER_PATH = path.join(ROOT, 'public', 'update_router.json');
const ANDROID_UPDATE_ROUTER_PATH = path.join(ASSETS_DIR, 'update_router.json');
const CHECK_ONLY = process.argv.includes('--check');

const SUBJECT_IDS = ['biology', 'physics', 'chemistry', 'mathematics', 'hindi', 'english', 'urdu'];
const HUNDRED_MARK_SUBJECTS = new Set(['mathematics', 'hindi', 'english', 'urdu']);
const OTA_ALLOWED_EXT = new Set(['.json', '.html', '.js', '.css', '.woff2', '.ttf']);

function sha256File(filePath) {
  const buf = fs.readFileSync(filePath);
  return {
    sha256: crypto.createHash('sha256').update(buf).digest('hex'),
    size: buf.length,
  };
}

function walkFiles(dir, baseDir = dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, baseDir, out);
    } else if (entry.isFile()) {
      out.push(path.relative(baseDir, full).replace(/\\/g, '/'));
    }
  }
  return out.sort();
}

function fail(msg) {
  console.error(`[sync-and-manifest] ERROR: ${msg}`);
  process.exit(1);
}

function verifyCoreAssets() {
  const portalPath = path.join(ASSETS_DIR, 'exam_portal.html');
  if (!fs.existsSync(portalPath) || fs.statSync(portalPath).size < 512) {
    fail('Missing or empty android/app/src/main/assets/exam_portal.html');
  }
  const portalCssPath = path.join(ASSETS_DIR, 'portal', 'exam_portal.css');
  if (!fs.existsSync(portalCssPath) || fs.statSync(portalCssPath).size < 1024) {
    fail('Missing or empty android/app/src/main/assets/portal/exam_portal.css. Run: npm run build');
  }
  const portalJsPath = path.join(ASSETS_DIR, 'portal', 'exam_portal.js');
  if (!fs.existsSync(portalJsPath) || fs.statSync(portalJsPath).size < 1024) {
    fail('Missing or empty android/app/src/main/assets/portal/exam_portal.js. Run: npm run build');
  }
  const urduFontPath = path.join(ASSETS_DIR, 'fonts', 'NotoNastaliqUrdu.ttf');
  if (!fs.existsSync(urduFontPath) || fs.statSync(urduFontPath).size < 1024) {
    fail('Missing or empty android/app/src/main/assets/fonts/NotoNastaliqUrdu.ttf');
  }

  // Verify all asset references in exam_portal.html resolve cleanly offline (no module scripts or remote CDNs)
  const portalHtml = fs.readFileSync(portalPath, 'utf8');
  if (/<script[^>]+type\s*=\s*["']module["']/i.test(portalHtml)) {
    fail('exam_portal.html must use classic <script src="..."> rather than type="module" for file:// WebView compatibility');
  }
  const htmlRefs = [
    ...[...portalHtml.matchAll(/<link[^>]+href\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]),
    ...[...portalHtml.matchAll(/<script[^>]+src\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]),
  ];
  for (const ref of htmlRefs) {
    const cleanRef = ref.split(/[?#]/)[0].trim();
    if (!cleanRef) continue;
    if (/^(?:https?:)?\/\//i.test(cleanRef)) {
      fail(`exam_portal.html contains non-local external asset URL: ${cleanRef}`);
    }
    const resolved = path.resolve(ASSETS_DIR, cleanRef);
    if (!resolved.startsWith(ASSETS_DIR + path.sep) || !fs.existsSync(resolved)) {
      fail(`exam_portal.html references missing local asset: ${cleanRef}`);
    }
  }

  // Verify every url(...) inside compiled portal/exam_portal.css resolves to a valid local asset
  const portalCss = fs.readFileSync(portalCssPath, 'utf8');
  for (const match of portalCss.matchAll(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi)) {
    const rawUrl = match[2].trim();
    if (!rawUrl || rawUrl.startsWith('data:') || rawUrl.startsWith('#')) continue;
    if (/^(?:https?:)?\/\//i.test(rawUrl)) {
      fail(`portal/exam_portal.css contains external network URL: ${rawUrl}`);
    }
    let resolvedAsset = null;
    if (rawUrl.startsWith('file:///android_asset/')) {
      const relAsset = rawUrl.slice('file:///android_asset/'.length).split(/[?#]/)[0];
      resolvedAsset = path.resolve(ASSETS_DIR, relAsset);
    } else if (!rawUrl.startsWith('/')) {
      resolvedAsset = path.resolve(path.dirname(portalCssPath), rawUrl.split(/[?#]/)[0]);
    } else {
      fail(`portal/exam_portal.css uses root-relative URL "${rawUrl}" which breaks under file:// WebView`);
    }
    if (!resolvedAsset.startsWith(ASSETS_DIR + path.sep) || !fs.existsSync(resolvedAsset)) {
      fail(`portal/exam_portal.css references missing asset: ${rawUrl}`);
    }
  }

  const subjectsIndexPath = path.join(ANDROID_NOTES_DIR, 'subjects_index.json');
  if (!fs.existsSync(subjectsIndexPath)) {
    fail('Missing notes_data/subjects_index.json');
  }
  const idx = JSON.parse(fs.readFileSync(subjectsIndexPath, 'utf8'));
  const subjectsArr = Array.isArray(idx) ? idx : idx.subjects || [];
  const foundIds = new Set(subjectsArr.map((s) => s.id || s.i));

  // Validate every chapter ref (c[].f) in subjects_index.json exists in shipped locations
  const missingChapters = [];
  for (const subj of subjectsArr) {
    const sid = subj.id || subj.i;
    if (!sid) fail('Subject entry missing id/i in subjects_index.json');
    const bankPath = path.join(ANDROID_NOTES_DIR, 'practice_bank', `${sid}.json`);
    if (!fs.existsSync(bankPath)) {
      fail(`Missing shipped practice_bank/${sid}.json`);
    }
    try {
      const bankData = JSON.parse(fs.readFileSync(bankPath, 'utf8'));
      const qCount = Array.isArray(bankData)
        ? bankData.length
        : Array.isArray(bankData?.mcqs)
          ? bankData.mcqs.length
          : Array.isArray(bankData?.questions)
            ? bankData.questions.length
            : 0;
      if (qCount === 0) {
        fail(`Empty practice_bank/${sid}.json`);
      }
    } catch (err) {
      fail(`Invalid JSON in practice_bank/${sid}.json: ${err?.message || err}`);
    }
    for (const ch of subj.c || []) {
      const rel = ch && ch.f;
      if (!rel || typeof rel !== 'string') {
        fail(`Subject '${sid}' has chapter entry missing 'f' path in subjects_index.json`);
      }
      const androidChapter = path.join(ANDROID_NOTES_DIR, rel);
      if (!fs.existsSync(androidChapter)) {
        missingChapters.push(`android:${rel}`);
      } else if (CHECK_ONLY && !fs.existsSync(path.join(PUBLIC_NOTES_DIR, rel))) {
        missingChapters.push(`public:${rel}`);
      }
    }
  }
  if (missingChapters.length > 0) {
    const sample = missingChapters.slice(0, 5).join(', ');
    fail(`Missing ${missingChapters.length} shipped chapter file(s) referenced by subjects_index.json (e.g. ${sample})`);
  }

  for (const sid of SUBJECT_IDS) {
    if (!foundIds.has(sid)) fail(`Subject '${sid}' missing from subjects_index.json`);
    const modelPath = path.join(ANDROID_NOTES_DIR, 'model_papers', `${sid}.json`);
    if (!fs.existsSync(modelPath)) fail(`Missing model_papers/${sid}.json`);

    const papers = JSON.parse(fs.readFileSync(modelPath, 'utf8'));
    if (!Array.isArray(papers) || papers.length < 9) {
      fail(`model_papers/${sid}.json expected >= 9 papers, found ${Array.isArray(papers) ? papers.length : 0}`);
    }
    const is100 = HUNDRED_MARK_SUBJECTS.has(sid);
    const expMcq = is100 ? 100 : 70;
    const expShort = is100 ? 30 : 20;
    const expLong = is100 ? 8 : 6;
    const expCap = is100 ? 50 : 35;
    for (const p of papers) {
      if ((p.mcqs || []).length !== expMcq) {
        fail(`${p.id}: expected ${expMcq} MCQs, found ${(p.mcqs || []).length}`);
      }
      if ((p.shortQuestions || []).length !== expShort) {
        fail(`${p.id}: expected ${expShort} 2M shorts, found ${(p.shortQuestions || []).length}`);
      }
      if ((p.longQuestions || []).length !== expLong) {
        fail(`${p.id}: expected ${expLong} 5M longs, found ${(p.longQuestions || []).length}`);
      }
      if (p.mcqChoiceCap !== expCap || p.durationMinutes !== 195) {
        fail(`${p.id}: invalid choice cap (${p.mcqChoiceCap}) or duration (${p.durationMinutes})`);
      }
    }
  }

  // Enforce < 5 MB core UI/portal assets budget (excluding bundled notes_data) and < 185 MB total.
  // Total budget covers deliberate bundled-content growth (Class 6-10 SST/Sanskrit,
  // Class 12 CBSE set, Humanities 11-12) and is raised only together with real content.
  let totalAssetBytes = 0;
  let coreNonNotesBytes = 0;
  for (const rel of walkFiles(ASSETS_DIR)) {
    const size = fs.statSync(path.join(ASSETS_DIR, rel)).size;
    totalAssetBytes += size;
    if (!rel.startsWith('notes_data/')) {
      coreNonNotesBytes += size;
    }
  }
  const maxCoreBytes = 5 * 1024 * 1024;
  if (coreNonNotesBytes > maxCoreBytes) {
    fail(`Core non-notes android assets size ${(coreNonNotesBytes / (1024 * 1024)).toFixed(2)} MB exceeds 5.00 MB budget.`);
  }
  const maxTotalBytes = 185 * 1024 * 1024;
  if (totalAssetBytes > maxTotalBytes) {
    fail(`Total android assets size ${(totalAssetBytes / (1024 * 1024)).toFixed(2)} MB exceeds 185.00 MB budget.`);
  }
}

// Single-source-of-truth parity guard between Web (/src/) and Android Portal build outputs.
function verifyPortalParity() {
  const portalJsPath = path.join(ASSETS_DIR, 'portal', 'exam_portal.js');
  const portalCssPath = path.join(ASSETS_DIR, 'portal', 'exam_portal.css');
  const portalSrcEntry = path.join(ROOT, 'src', 'portal', 'index.ts');
  const portalSrcRuntime = path.join(ROOT, 'src', 'portal', 'portalRuntime.js');
  const tokensCssPath = path.join(ROOT, 'src', 'styles', '00-tokens-and-themes.css');
  if (!fs.existsSync(portalSrcEntry) || !fs.existsSync(portalSrcRuntime) || !fs.existsSync(tokensCssPath)) {
    fail('Missing unified src/portal/ or src/styles/00-tokens-and-themes.css source files.');
  }

  const portalJs = fs.readFileSync(portalJsPath, 'utf8');
  const portalCss = fs.readFileSync(portalCssPath, 'utf8');
  const srcMain = fs.readFileSync(path.join(ROOT, 'src', 'main.ts'), 'utf8');
  const styleFiles = fs.readdirSync(path.join(ROOT, 'src', 'styles'))
    .filter((f) => f.endsWith('.css'))
    .map((f) => fs.readFileSync(path.join(ROOT, 'src', 'styles', f), 'utf8'))
    .join('\n');

  const webCssClasses = new Set((styleFiles.match(/\.[a-zA-Z_-][a-zA-Z0-9_-]*/g) || []).map((c) => c.slice(1)));
  const portalCssClasses = new Set((portalCss.match(/\.[a-zA-Z_-][a-zA-Z0-9_-]*/g) || []).map((c) => c.slice(1)));
  const webClassCount = webCssClasses.size;
  const portalClassCount = portalCssClasses.size;
  const webThemeOverrides = (styleFiles.match(/data-theme="/g) || []).length;
  const portalThemeOverrides = (portalCss.match(/data-theme="/g) || []).length;

  // Shared-renderer CSS parity: every class emitted by *Shared.ts or src/data/*.ts
  // that is styled on one shell must exist in BOTH web CSS and portal CSS.
  const sharedRendererFiles = [
    ...fs.readdirSync(path.join(ROOT, 'src', 'utils')).filter((f) => f.endsWith('Shared.ts')).map((f) => path.join(ROOT, 'src', 'utils', f)),
    ...fs.readdirSync(path.join(ROOT, 'src', 'data')).filter((f) => f.endsWith('.ts')).map((f) => path.join(ROOT, 'src', 'data', f)),
  ];
  const sharedRenderedClasses = new Set();
  for (const sf of sharedRendererFiles) {
    const code = fs.readFileSync(sf, 'utf8');
    const re = /class\s*=\s*["'`]([^"'`$]+)["'`]/g;
    let m;
    while ((m = re.exec(code)) !== null) {
      for (const tok of m[1].split(/\s+/)) {
        const clean = tok.trim();
        if (clean && /^[a-zA-Z_-][a-zA-Z0-9_-]*$/.test(clean)) sharedRenderedClasses.add(clean);
      }
    }
  }
  const missingInPortal = [...sharedRenderedClasses].filter((c) => webCssClasses.has(c) && !portalCssClasses.has(c)).sort();
  const missingInWeb = [...sharedRenderedClasses].filter((c) => portalCssClasses.has(c) && !webCssClasses.has(c)).sort();
  if (missingInPortal.length > 0 || missingInWeb.length > 0) {
    fail(
      `Shared-renderer CSS parity drift detected! missingInPortal=[${missingInPortal.join(', ')}] missingInWeb=[${missingInWeb.join(', ')}]`,
    );
  }

  if (CHECK_ONLY) {
    const webOnlyClasses = [...webCssClasses].filter((c) => !portalCssClasses.has(c));
    const portalOnlyClasses = [...portalCssClasses].filter((c) => !webCssClasses.has(c));
    console.log(
      `[sync-and-manifest] CSS PARITY | classes web=${webClassCount} portal=${portalClassCount} | theme-overrides web=${webThemeOverrides} portal=${portalThemeOverrides} | shared-renderer=${sharedRenderedClasses.size} (0 drift)`,
    );
    console.log(
      `[sync-and-manifest] CSS PLATFORM-ONLY | web-only=${webOnlyClasses.length} (admin-workspace/print-studio/floating-ai/notes-browser) | portal-only=${portalOnlyClasses.length} (portal-shell/webview-compact)`,
    );
    const countThemeMap = (css) => {
      const m = css.match(/data-theme="([^"]+)"/g) || [];
      const out = {};
      for (const hit of m) {
        const k = hit.slice(12, -1);
        out[k] = (out[k] || 0) + 1;
      }
      return out;
    };
    const wtMap = countThemeMap(styleFiles);
    const ptMap = countThemeMap(portalCss);
    const themeSummary = [...new Set([...Object.keys(wtMap), ...Object.keys(ptMap)])]
      .sort()
      .map((k) => `${k}=${wtMap[k] || 0}/${ptMap[k] || 0}`)
      .join(' ');
    console.log(`[sync-and-manifest] CSS THEME-DELTAS (web/portal; deltas are web-only admin/print/floating-ai/notes-browser) | ${themeSummary}`);
    const maPath = path.join(ROOT, 'android', 'app', 'src', 'main', 'java', 'com', 'bseb', 'revisionnotes', 'MainActivity.kt');
    if (fs.existsSync(maPath)) {
      const maLines = fs.readFileSync(maPath, 'utf8').split('\n');
      const bridgeNames = new Set();
      const declLines = new Set();
      for (let i = 0; i < maLines.length; i++) {
        if (maLines[i].includes('@JavascriptInterface')) {
          for (let j = i + 1; j < Math.min(i + 4, maLines.length); j++) {
            const fm = maLines[j].match(/fun\s+([A-Za-z0-9_]+)\s*\(/);
            if (fm) {
              bridgeNames.add(fm[1]);
              declLines.add(j);
              break;
            }
          }
        }
      }
      const collectExt = (dir, exts) => {
        const out = [];
        if (!fs.existsSync(dir)) return out;
        for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
          const p = path.join(dir, ent.name);
          if (ent.isDirectory()) out.push(...collectExt(p, exts));
          else if (exts.some((e) => ent.name.endsWith(e))) out.push(p);
        }
        return out;
      };
      const bridgeStart = maLines.findIndex((l) => l.includes('inner class NotesReaderBridge'));
      const printScriptPath = path.join(ROOT, 'android', 'app', 'src', 'main', 'java', 'com', 'bseb', 'revisionnotes', 'print', 'PrintScriptBuilder.kt');
      const jsCorpus = [
        srcMain,
        portalJs,
        fs.readFileSync(path.join(ROOT, 'src', 'portal', 'portalRuntime.js'), 'utf8'),
        fs.existsSync(printScriptPath) ? fs.readFileSync(printScriptPath, 'utf8') : '',
        ...collectExt(path.join(ROOT, 'src', 'utils'), ['.ts']).map((f) => fs.readFileSync(f, 'utf8')),
        ...collectExt(path.join(ROOT, 'src', 'ui'), ['.ts']).map((f) => fs.readFileSync(f, 'utf8')),
        ...collectExt(path.join(ROOT, 'src', 'services'), ['.ts']).map((f) => fs.readFileSync(f, 'utf8')),
        ...collectExt(path.join(ROOT, 'src', 'data'), ['.ts']).map((f) => fs.readFileSync(f, 'utf8')),
      ].join('\n');
      // Only sibling calls inside bridge inner classes count as alive-native-only
      // (same-named functions in AppPreferences/OfflineTtsManager/SettingsActivity do not).
      const NATIVE_ONLY_ALLOWLIST = new Set();
      const calledJs = [];
      const aliveNative = [];
      const trulyDead = [];
      for (const name of [...bridgeNames].sort()) {
        const jsCallRe = new RegExp(`(?:\\.|\\?\\.)\\s*${name}(?:!|\\?\\.)?\\s*\\(|\\[\\s*["']${name}["']\\s*\\]`);
        if (jsCallRe.test(jsCorpus)) {
          calledJs.push(name);
          continue;
        }
        let siblingUsed = false;
        const bareCallRe = new RegExp(`(?<!\\.)\\b${name}\\s*\\(`);
        for (let i = Math.max(0, bridgeStart); i < maLines.length; i++) {
          if (declLines.has(i)) continue;
          if (bareCallRe.test(maLines[i])) { siblingUsed = true; break; }
        }
        if (siblingUsed || NATIVE_ONLY_ALLOWLIST.has(name)) aliveNative.push(name);
        else trulyDead.push(name);
      }
      console.log(
        `[sync-and-manifest] BRIDGE AUDIT | total=${bridgeNames.size} | called-from-JS=${calledJs.length} | alive-native-only=${aliveNative.length} [${aliveNative.join(', ')}] | truly-dead=${trulyDead.length}${trulyDead.length ? ` [${trulyDead.join(', ')}]` : ''}`,
      );
      if (trulyDead.length > 0) {
        fail(`BRIDGE AUDIT failed: ${trulyDead.length} truly-dead @JavascriptInterface method(s): ${trulyDead.join(', ')}`);
      }
    }
  }

  // Verify compiled portal JS is valid classic JS (no ESM import/export) and parses cleanly
  if (/^\s*(?:import|export)\s/m.test(portalJs)) {
    fail('portal/exam_portal.js contains top-level ESM import/export; rebuild via npm run build');
  }
  try {
    new vm.Script(portalJs, { filename: 'portal/exam_portal.js' });
  } catch (err) {
    fail(`portal/exam_portal.js failed JS syntax check: ${err && err.message ? err.message : err}`);
  }

  const requireIn = (label, text, needle) => {
    if (!text.includes(needle)) {
      fail(`Parity: ${label} is missing "${needle}". Run npm run build and keep Web/Portal sources aligned.`);
    }
  };
  const forbidIn = (label, text, needle) => {
    if (text.includes(needle)) {
      fail(`Parity: ${label} still contains removed "${needle}".`);
    }
  };

  // 1. Full-screen isolated auth: Forgot Password + gate, no hardcoded name.
  requireIn('portal/exam_portal.js', portalJs, 'Forgot Password');
  requireIn('portal/exam_portal.js', portalJs, 'btnPortalAuthForgot');
  requireIn('portal/exam_portal.js', portalJs, 'isPortalAuthGateRequired');
  requireIn('src/main.ts', srcMain, 'Forgot Password');
  requireIn('src/main.ts', srcMain, 'renderAuthGateHtml');
  forbidIn('portal/exam_portal.js', portalJs, 'Tanveer');
  forbidIn('src/main.ts', srcMain, 'Tanveer');

  // 2. Setup wizard: 3 steps, no avatar picker, no theme picker, no AI download.
  requireIn('portal/exam_portal.js', portalJs, 'const totalSteps = 3');
  requireIn('src/main.ts', srcMain, 'const totalSteps = 3');
  forbidIn('portal/exam_portal.js', portalJs, 'data-p-ob-avatar');
  forbidIn('portal/exam_portal.js', portalJs, 'data-p-ob-theme');
  forbidIn('portal/exam_portal.js', portalJs, 'data-p-ob-ai-tier');
  forbidIn('portal/exam_portal.js', portalJs, 'btnPortalObAiStart');

  // 3. Role front-pages, and no profile card on Home.
  requireIn('portal/exam_portal.js', portalJs, 'renderPortalRoleFrontPageHtml');
  requireIn('src/main.ts', srcMain, 'renderRoleFrontPageHtml');
  forbidIn('portal/exam_portal.js', portalJs, 'renderPortalGoogleAuthCardHtml');

  // 4. Native Android Focus Panel launch button.
  requireIn('portal/exam_portal.js', portalJs, 'btnPortalOpenPhoneFocusPanel');
  requireIn('portal/exam_portal.js', portalJs, 'openPhoneFocusSettings');
  requireIn('src/main.ts', srcMain, 'btnOpenPhoneFocusPanelMain');

  // 5. Diagram-safe luminance PDF night mode in unified tokens & compiled CSS.
  requireIn('portal/exam_portal.css', portalCss, 'hue-rotate(180deg)');
  requireIn('src/styles/*.css', styleFiles, 'hue-rotate(180deg)');

  // 6. All 7 AbhyasOS themes present identically in unified tokens, portal CSS, and compiled portal JS.
  const themePairs = [
    ['abhyas-dark', '#09090b'],
    ['abhyas-light', '#f8fafc'],
    ['cyber', '#050505'],
    ['eye-shield', '#080705'],
    ['editorial', '#faf8f5'],
    ['sepia', '#f4ecd8'],
    ['midnight', '#0b1120'],
  ];
  for (const [themeId, bgHex] of themePairs) {
    requireIn('portal/exam_portal.css', portalCss, `html[data-theme="${themeId}"]`);
    requireIn('src/styles/*.css', styleFiles, `html[data-theme="${themeId}"]`);
    if (!portalCss.toLowerCase().includes(bgHex)) {
      fail(`Theme parity: portal/exam_portal.css is missing ${themeId} background token ${bgHex}`);
    }
    if (!styleFiles.toLowerCase().includes(bgHex)) {
      fail(`Theme parity: src/styles/ is missing ${themeId} background token ${bgHex}`);
    }
    if (!portalJs.includes(`"${themeId}"`) && !portalJs.includes(`'${themeId}'`)) {
      fail(`Theme parity: portal/exam_portal.js is missing normalized theme preset "${themeId}"`);
    }
  }

  // 7. OEM store router + DeviceAdmin uninstall guard in both portal and src.
  requireIn('portal/exam_portal.js', portalJs, 'openOemStoreUpdate');
  requireIn('src/main.ts', srcMain, 'openOemStoreUpdate');
  requireIn('portal/exam_portal.js', portalJs, 'enableUninstallProtection');
  requireIn('src/main.ts', srcMain, 'enableUninstallProtection');

  // 8. Required Kotlin WebView global callbacks, minimalist PDF viewer, podcast, roles, and hybrid auth.
  const requiredCallbacks = [
    'refreshDashboard',
    'openRevisionContext',
    'startConfiguredTest',
    'setAppTheme',
    'syncFromNative',
    'onNativeGoogleAuthResult',
    'completeEmailLinkSignIn',
    'onNativeCloudVaultSynced',
    'openPortalAccountModal',
    'openUninstallApprovalDialog',
    'openTestHistoryHub',
    'openFormulaPocketSheet',
    'onNativeBridgeEvent',
  ];
  for (const cb of requiredCallbacks) {
    requireIn('portal/exam_portal.js', portalJs, `window.${cb}`);
  }
  requireIn('src/main.ts', srcMain, 'openUninstallApprovalDialog');
  requireIn('src/main.ts', srcMain, 'openPortalAccountModal');
  requireIn('portal/exam_portal.js', portalJs, 'inapp-pdf-bottom-pill');
  requireIn('portal/exam_portal.js', portalJs, 'podcast-player-card');
  requireIn('portal/exam_portal.js', portalJs, 'viewas-pill');
  requireIn('portal/exam_portal.js', portalJs, 'auth_settings');

  // 9. Shared exam-pack features compiled into BOTH runtimes from
  // src/utils/examPackUiShared.ts (Team Test online rooms, question reports,
  // dual dashboard, performance analysis, attempt history/sync). Guard the
  // shared source, the compiled portal bundle and the web-side imports so a
  // one-sided edit to src/main.ts or src/portal/portalRuntime.js fails here
  // instead of silently shipping on only one platform.
  const sharedSrc = fs.readFileSync(path.join(ROOT, 'src', 'utils', 'examPackUiShared.ts'), 'utf8');
  requireIn('src/utils/examPackUiShared.ts', sharedSrc, 'renderTeamTestHubHtml');
  requireIn('src/utils/examPackUiShared.ts', sharedSrc, 'abhyasos_attempt_history_v1');
  requireIn('src/utils/examPackUiShared.ts', sharedSrc, 'abhyasos_question_reports_v1');
  requireIn('src/utils/examPackUiShared.ts', sharedSrc, 'hostUid');
  requireIn('portal/exam_portal.js', portalJs, 'data-team-host-end');
  requireIn('portal/exam_portal.js', portalJs, 'hostUid');
  requireIn('portal/exam_portal.js', portalJs, 'abhyasos_attempt_history_v1');
  requireIn('portal/exam_portal.js', portalJs, 'renderDualDashboardHtml');
  requireIn('portal/exam_portal.js', portalJs, 'renderAnalysisDashboardHtml');
  requireIn('portal/exam_portal.js', portalJs, 'question_reports');
  requireIn('src/main.ts', srcMain, 'renderTeamTestHubHtml');
  requireIn('src/main.ts', srcMain, 'renderDualDashboardHtml');
  requireIn('src/main.ts', srcMain, 'renderAnalysisDashboardHtml');
  requireIn('src/main.ts', srcMain, 'createExamRoom');

  // 10. Notices own page (Board + JEE + NEET, full details + PDF source link)
  // exists as a first-class mode in both runtimes, not just a dropdown.
  requireIn('portal/exam_portal.js', portalJs, 'btnPortalNoticesRefresh');
  requireIn('src/main.ts', srcMain, 'renderNoticesPageListHtml');
}

function syncOrCheckPublicNotes() {
  const androidFiles = walkFiles(ANDROID_NOTES_DIR);
  const androidSet = new Set(androidFiles);
  let copied = 0;
  let removed = 0;

  if (!CHECK_ONLY && !fs.existsSync(PUBLIC_NOTES_DIR)) {
    fs.mkdirSync(PUBLIC_NOTES_DIR, { recursive: true });
  }

  for (const rel of androidFiles) {
    const src = path.join(ANDROID_NOTES_DIR, rel);
    const dst = path.join(PUBLIC_NOTES_DIR, rel);
    const srcInfo = sha256File(src);
    if (!fs.existsSync(dst) || sha256File(dst).sha256 !== srcInfo.sha256) {
      if (CHECK_ONLY) {
        fail(`public/notes_data/${rel} is out of sync with android assets. Run: npm run sync:android`);
      }
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.copyFileSync(src, dst);
      copied++;
    }
  }

  const publicFiles = walkFiles(PUBLIC_NOTES_DIR);
  for (const rel of publicFiles) {
    if (!androidSet.has(rel)) {
      if (CHECK_ONLY) {
        fail(`Stale file public/notes_data/${rel} not present in android assets. Run: npm run sync:android`);
      }
      fs.unlinkSync(path.join(PUBLIC_NOTES_DIR, rel));
      removed++;
    }
  }

  // Ensure portal/ contains only expected compiled bundle files (no stale/orphaned files)
  const portalFiles = walkFiles(path.join(ASSETS_DIR, 'portal'));
  const expectedPortalFiles = new Set(['exam_portal.css', 'exam_portal.js']);
  for (const rel of portalFiles) {
    if (!expectedPortalFiles.has(rel)) {
      if (CHECK_ONLY) {
        fail(`Stale file android/app/src/main/assets/portal/${rel}. Run: npm run build`);
      }
      fs.unlinkSync(path.join(ASSETS_DIR, 'portal', rel));
    }
  }

  return { total: androidFiles.length, copied, removed };
}

function syncOrCheckUpdateRouter() {
  if (!fs.existsSync(UPDATE_ROUTER_PATH)) {
    if (CHECK_ONLY) fail('Missing update_router.json');
    fs.writeFileSync(UPDATE_ROUTER_PATH, `${JSON.stringify(DEFAULT_UPDATE_ROUTER, null, 2)}\n`, 'utf8');
  }
  const rootSha = sha256File(UPDATE_ROUTER_PATH).sha256;
  for (const [label, targetPath] of [
    ['public/update_router.json', PUBLIC_UPDATE_ROUTER_PATH],
    ['android/app/src/main/assets/update_router.json', ANDROID_UPDATE_ROUTER_PATH],
  ]) {
    if (!fs.existsSync(targetPath) || sha256File(targetPath).sha256 !== rootSha) {
      if (CHECK_ONLY) {
        fail(`${label} is missing or out of sync with update_router.json. Run: npm run sync:android`);
      }
      fs.mkdirSync(path.dirname(targetPath), { recursive: true });
      fs.copyFileSync(UPDATE_ROUTER_PATH, targetPath);
    }
  }
}

function buildManifestFiles() {
  const candidates = ['exam_portal.html'];
  if (fs.existsSync(ANDROID_UPDATE_ROUTER_PATH)) {
    candidates.push('update_router.json');
  }
  for (const rel of walkFiles(path.join(ASSETS_DIR, 'portal'))) {
    candidates.push(`portal/${rel}`);
  }
  for (const rel of walkFiles(path.join(ASSETS_DIR, 'fonts'))) {
    candidates.push(`fonts/${rel}`);
  }
  for (const rel of walkFiles(ANDROID_NOTES_DIR)) {
    candidates.push(`notes_data/${rel}`);
  }
  const files = [];
  for (const relPath of candidates.sort()) {
    const ext = path.extname(relPath).toLowerCase();
    if (!OTA_ALLOWED_EXT.has(ext)) continue;
    const full = path.join(ASSETS_DIR, relPath);
    const { sha256, size } = sha256File(full);
    files.push({
      path: relPath,
      sourcePath: `android/app/src/main/assets/${relPath}`,
      sha256,
      size,
    });
  }
  return files;
}

const DEFAULT_UPDATE_ROUTER = {
  globalOemRouterEnabled: false,
  stores: {
    vivo: { published: false, url: 'market://details?id=com.abhyasos.prep', packageName: 'com.bbk.appstore' },
    xiaomi: { published: false, url: 'market://details?id=com.abhyasos.prep', packageName: 'com.xiaomi.mipicks' },
    samsung: { published: false, url: 'https://galaxystore.samsung.com/detail/com.abhyasos.prep', packageName: 'com.sec.android.app.samsungapps' },
    oppo_realme_oneplus: { published: false, url: 'market://details?id=com.abhyasos.prep', packageName: 'com.heytap.market' },
    indus: { published: false, url: 'https://www.indusappstore.com/apps/com.abhyasos.prep/', packageName: 'com.indus.appstore' },
  },
};

function loadUpdateRouterMirror() {
  try {
    if (fs.existsSync(UPDATE_ROUTER_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(UPDATE_ROUTER_PATH, 'utf8'));
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // fall through to hidden-by-default router config
  }
  return JSON.parse(JSON.stringify(DEFAULT_UPDATE_ROUTER));
}

function canonicalManifestPayload(bundleVersion, files) {
  const lines = files
    .slice()
    .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
    .map((f) => `${f.path}:${String(f.sha256).toLowerCase()}`);
  return `v1|${bundleVersion}|${files.length}|${lines.join('\n')}`;
}

function signManifestIfConfigured(bundleVersion, files) {
  const rawKey = (process.env.OTA_MANIFEST_PRIVATE_KEY || '').trim();
  if (!rawKey) return null;
  const pem = rawKey.includes('BEGIN ') ? rawKey : fs.readFileSync(rawKey, 'utf8');
  const payload = canonicalManifestPayload(bundleVersion, files);
  const sig = crypto.sign('sha256', Buffer.from(payload, 'utf8'), pem);
  return { signatureAlg: 'SHA256withECDSA', signature: sig.toString('base64') };
}

function hasEmbeddedOtaPubKey() {
  const ktPath = path.join(ROOT, 'android', 'app', 'src', 'main', 'java', 'com', 'bseb', 'revisionnotes', 'OtaBundleManager.kt');
  if (!fs.existsSync(ktPath)) return false;
  const src = fs.readFileSync(ktPath, 'utf8');
  const m = src.match(/OTA_MANIFEST_PUBLIC_KEY_B64\s*=\s*"([^"]*)"/);
  return Boolean(m && m[1].trim().length > 0);
}

function verifyManifestSignatureIfPresent(manifest) {
  const rawPub = (process.env.OTA_MANIFEST_PUBLIC_KEY || '').trim();
  const hasPrivKey = Boolean((process.env.OTA_MANIFEST_PRIVATE_KEY || '').trim());
  const forceRequired = (process.env.OTA_REQUIRE_SIGNATURE || '').trim() === 'true';
  const requireSigned = Boolean(rawPub) || hasPrivKey || forceRequired;
  if (!requireSigned) {
    // No signing context (e.g. web/Pages CI build): do not require a signature.
    return;
  }
  if (!manifest.signature || manifest.signatureAlg !== 'SHA256withECDSA') {
    fail('ota_manifest.json is missing a valid SHA256withECDSA signature (signing context was enabled).');
  }
  if (!rawPub) return;
  const pem = rawPub.includes('BEGIN ') ? rawPub : fs.readFileSync(rawPub, 'utf8');
  const payload = canonicalManifestPayload(manifest.bundleVersion, manifest.files || []);
  const ok = crypto.verify(
    'sha256',
    Buffer.from(payload, 'utf8'),
    pem,
    Buffer.from(String(manifest.signature), 'base64'),
  );
  if (!ok) {
    fail('ota_manifest.json signature verification failed.');
  }
}

function syncOrCheckOtaManifest() {
  const freshFiles = buildManifestFiles();
  let existing = null;
  if (fs.existsSync(MANIFEST_PATH)) {
    try {
      existing = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
    } catch {
      existing = null;
    }
  }

  if (CHECK_ONLY) {
    if (!existing || !Array.isArray(existing.files)) {
      fail('ota_manifest.json is missing or invalid. Run: npm run sync:android');
    }
    if (existing.files.length !== freshFiles.length) {
      fail(`ota_manifest.json fileCount mismatch (${existing.files.length} vs ${freshFiles.length}). Run: npm run sync:android`);
    }
    const existingByPath = new Map(existing.files.map((f) => [f.path, f]));
    for (const f of freshFiles) {
      const prev = existingByPath.get(f.path);
      if (!prev || prev.sha256 !== f.sha256 || prev.size !== f.size) {
        fail(`ota_manifest.json out of date for ${f.path}. Run: npm run sync:android`);
      }
    }
    if (JSON.stringify(existing.updateRouter || null) !== JSON.stringify(loadUpdateRouterMirror())) {
      fail('ota_manifest.json updateRouter mirror out of date. Run: npm run sync:android');
    }
    if (!fs.existsSync(PUBLIC_MANIFEST_PATH) || sha256File(PUBLIC_MANIFEST_PATH).sha256 !== sha256File(MANIFEST_PATH).sha256) {
      fail('public/ota_manifest.json is missing or out of sync with ota_manifest.json. Run: npm run sync:android');
    }
    if (!fs.existsSync(ANDROID_MANIFEST_PATH) || sha256File(ANDROID_MANIFEST_PATH).sha256 !== sha256File(MANIFEST_PATH).sha256) {
      fail('android/app/src/main/assets/ota_manifest.json is missing or out of sync with ota_manifest.json. Run: npm run sync:android');
    }
    verifyManifestSignatureIfPresent(existing);
    return { bundleVersion: existing.bundleVersion, fileCount: freshFiles.length, changed: false };
  }

  // Determine whether file hashes or updateRouter mirror changed relative to existing manifest
  const nextRouterMirror = loadUpdateRouterMirror();
  let changed =
    !existing ||
    !Array.isArray(existing.files) ||
    existing.files.length !== freshFiles.length ||
    JSON.stringify(existing.updateRouter || null) !== JSON.stringify(nextRouterMirror);
  if (!changed) {
    const prevMap = new Map(existing.files.map((f) => [f.path, f.sha256]));
    for (const f of freshFiles) {
      if (prevMap.get(f.path) !== f.sha256) {
        changed = true;
        break;
      }
    }
  }

  let nextVersion = existing?.bundleVersion || '2026.12.07-1';
  if (changed) {
    const m = /^(\d{4}\.\d{2}\.\d{2})-(\d+)$/.exec(String(existing?.bundleVersion || ''));
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '.');
    if (m && m[1] === today) {
      nextVersion = `${today}-${Number(m[2]) + 1}`;
    } else {
      nextVersion = `${today}-1`;
    }
  }

  // Byte-stable no-op when nothing changed: rewriting generatedAt here
  // would churn ota_manifest.json on every standalone sync and instantly
  // stale the dist/ copy produced by the preceding `vite build`.
  const hasPrivKey = Boolean((process.env.OTA_MANIFEST_PRIVATE_KEY || '').trim());
  if (!changed && existing && Array.isArray(existing.files) && existing.bundleVersion && (!hasPrivKey || existing.signature)) {
    const rootManifestSha = sha256File(MANIFEST_PATH).sha256;
    for (const targetPath of [PUBLIC_MANIFEST_PATH, ANDROID_MANIFEST_PATH]) {
      if (!fs.existsSync(targetPath) || sha256File(targetPath).sha256 !== rootManifestSha) {
        fs.mkdirSync(path.dirname(targetPath), { recursive: true });
        fs.copyFileSync(MANIFEST_PATH, targetPath);
      }
    }
    return { bundleVersion: existing.bundleVersion, fileCount: freshFiles.length, changed: false };
  }

  const sigInfo = signManifestIfConfigured(nextVersion, freshFiles);
  const manifest = {
    appName: 'AbhyasOS',
    tagline: 'Science & Entrance Operating System',
    bundleVersion: nextVersion,
    generatedAt: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
    repo: 'tanveer97082/AbhyasOs',
    branch: 'main',
    fileCount: freshFiles.length,
    ...(sigInfo ? sigInfo : {}),
    updateRouter: nextRouterMirror,
    files: freshFiles,
  };

  const serialized = `${JSON.stringify(manifest, null, 2)}\n`;
  fs.writeFileSync(MANIFEST_PATH, serialized, 'utf8');
  fs.mkdirSync(path.dirname(PUBLIC_MANIFEST_PATH), { recursive: true });
  fs.writeFileSync(PUBLIC_MANIFEST_PATH, serialized, 'utf8');
  fs.mkdirSync(path.dirname(ANDROID_MANIFEST_PATH), { recursive: true });
  fs.writeFileSync(ANDROID_MANIFEST_PATH, serialized, 'utf8');
  return { bundleVersion: nextVersion, fileCount: freshFiles.length, changed };
}

// Web-preview parity guard (check mode only): dist/ must carry the exact
// ota_manifest.json, update_router.json, compiled JS/CSS assets, and notes_data/
// that were just synced into public/.
function verifyDistParity() {
  const distIndexPath = path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(distIndexPath)) {
    fail('dist/index.html is missing. Run: npm run build');
  }
  const distIndexHtml = fs.readFileSync(distIndexPath, 'utf8');
  const distRefs = [
    ...[...distIndexHtml.matchAll(/<link[^>]+href\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]),
    ...[...distIndexHtml.matchAll(/<script[^>]+src\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]),
  ];
  let hasJsBundle = false;
  let hasCssBundle = false;
  for (const ref of distRefs) {
    const cleanRef = ref.split(/[?#]/)[0].trim().replace(/^\.\//, '');
    if (!cleanRef || /^(?:https?:)?\/\//i.test(cleanRef)) continue;
    const resolved = path.resolve(DIST_DIR, cleanRef);
    if (!resolved.startsWith(DIST_DIR + path.sep) || !fs.existsSync(resolved)) {
      fail(`dist/index.html references missing asset: ${ref}`);
    }
    if (cleanRef.endsWith('.js')) hasJsBundle = true;
    if (cleanRef.endsWith('.css')) hasCssBundle = true;
  }
  if (!hasJsBundle || !hasCssBundle) {
    fail('dist/index.html is missing compiled JS or CSS asset references. Run: npm run build');
  }
  const distManifestPath = path.join(DIST_DIR, 'ota_manifest.json');
  if (!fs.existsSync(distManifestPath) || sha256File(distManifestPath).sha256 !== sha256File(MANIFEST_PATH).sha256) {
    fail('dist/ota_manifest.json is stale vs ota_manifest.json. Run: npm run build');
  }
  const distRouterPath = path.join(DIST_DIR, 'update_router.json');
  if (!fs.existsSync(distRouterPath) || sha256File(distRouterPath).sha256 !== sha256File(UPDATE_ROUTER_PATH).sha256) {
    fail('dist/update_router.json is missing or stale vs update_router.json. Run: npm run build');
  }
  const distNotesDir = path.join(DIST_DIR, 'notes_data');
  const publicFiles = walkFiles(PUBLIC_NOTES_DIR);
  const distFiles = walkFiles(distNotesDir);
  if (distFiles.length !== publicFiles.length) {
    fail(`dist/notes_data is stale (${distFiles.length} files vs ${publicFiles.length} in public/notes_data). Run: npm run build`);
  }
  for (const rel of publicFiles) {
    const distFile = path.join(distNotesDir, rel);
    if (!fs.existsSync(distFile) || sha256File(distFile).sha256 !== sha256File(path.join(PUBLIC_NOTES_DIR, rel)).sha256) {
      fail(`dist/notes_data/${rel} is stale vs public/notes_data. Run: npm run build`);
    }
  }
}

function verifyFeatureCatalogRulesParity() {
  const rulesSrc = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');
  const sharedSrc = fs.readFileSync(path.join(ROOT, 'src/utils/profileBuilderShared.ts'), 'utf8');
  const rulesMatch = rulesSrc.match(/function\s+isValidFeatureId\s*\(\s*featureId\s*\)\s*\{[\s\S]*?return\s+featureId\s+in\s+\[([\s\S]*?)\]\s*;/);
  if (!rulesMatch) {
    fail('firestore.rules is missing isValidFeatureId(featureId) feature list');
  }
  const rulesIds = Array.from(rulesMatch[1].matchAll(/'([a-z0-9_]+)'/g)).map((m) => m[1]).sort();
  const catalogBlock = sharedSrc.match(/export\s+const\s+APP_FEATURES_CATALOG\s*:[\s\S]*?=\s*\[([\s\S]*?)\];/);
  if (!catalogBlock) {
    fail('src/utils/profileBuilderShared.ts is missing APP_FEATURES_CATALOG');
  }
  const catalogIds = Array.from(catalogBlock[1].matchAll(/id:\s*'([a-z0-9_]+)'/g)).map((m) => m[1]).sort();
  if (JSON.stringify(rulesIds) !== JSON.stringify(catalogIds)) {
    fail(`Feature ID mismatch between firestore.rules (${rulesIds.join(',')}) and APP_FEATURES_CATALOG (${catalogIds.join(',')})`);
  }
}

verifyCoreAssets();
verifyPortalParity();
verifyFeatureCatalogRulesParity();
syncOrCheckUpdateRouter();
const syncStats = syncOrCheckPublicNotes();
const manifestStats = syncOrCheckOtaManifest();
if (CHECK_ONLY) verifyDistParity();

console.log(
  `[sync-and-manifest] ${CHECK_ONLY ? 'CHECK PASSED' : 'SYNC COMPLETE'} | notes_data=${syncStats.total} files (copied=${syncStats.copied}, removed=${syncStats.removed}) | ota_manifest v${manifestStats.bundleVersion} (${manifestStats.fileCount} entries)`
);
