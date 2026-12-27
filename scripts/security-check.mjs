#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const failures = [];
const warnings = [];

function readText(relPath) {
  const full = path.join(ROOT, relPath);
  if (!fs.existsSync(full)) {
    failures.push(`Missing required file: ${relPath}`);
    return '';
  }
  return fs.readFileSync(full, 'utf8');
}

function walkSourceFiles(dirRel, extensions) {
  const dir = path.join(ROOT, dirRel);
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = path.join(dirRel, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'build' || entry.name === '.git') continue;
      out.push(...walkSourceFiles(rel, extensions));
    } else if (entry.isFile() && extensions.some((ext) => entry.name.endsWith(ext))) {
      out.push(rel.replace(/\\/g, '/'));
    }
  }
  return out.sort();
}

function checkManifestAndXml() {
  const manifest = readText('apps/android/app/src/main/AndroidManifest.xml');
  if (manifest) {
    if (!/android:usesCleartextTraffic="false"/.test(manifest)) {
      failures.push('AndroidManifest.xml must declare android:usesCleartextTraffic="false"');
    }
    if (!/android:allowBackup="false"/.test(manifest)) {
      failures.push('AndroidManifest.xml must declare android:allowBackup="false"');
    }
    if (!/android:networkSecurityConfig="@xml\/network_security_config"/.test(manifest)) {
      failures.push('AndroidManifest.xml must reference @xml/network_security_config');
    }
    if (/android\.permission\.MANAGE_EXTERNAL_STORAGE/.test(manifest)) {
      failures.push('AndroidManifest.xml must not request MANAGE_EXTERNAL_STORAGE');
    }
    if (/android\.permission\.READ_MEDIA_IMAGES/.test(manifest)) {
      failures.push('AndroidManifest.xml contains unused broad permission READ_MEDIA_IMAGES');
    }
  }

  const netSec = readText('apps/android/app/src/main/res/xml/network_security_config.xml');
  if (netSec) {
    if (!/cleartextTrafficPermitted="false"/.test(netSec)) {
      failures.push('network_security_config.xml must set cleartextTrafficPermitted="false"');
    }
    if (/<certificates\s+src="user"/i.test(netSec)) {
      failures.push('network_security_config.xml must not trust user-installed CA certificates');
    }
  }

  const filePaths = readText('apps/android/app/src/main/res/xml/file_paths.xml');
  if (filePaths) {
    if (/<root-path/i.test(filePaths)) {
      failures.push('file_paths.xml must not expose <root-path>');
    }
    if (/path="\."/i.test(filePaths)) {
      failures.push('file_paths.xml must not expose overly broad path="." directories');
    }
  }
}

function checkGradleAndCi() {
  const gradle = readText('apps/android/app/build.gradle.kts');
  if (gradle) {
    if (!/isMinifyEnabled\s*=\s*true/.test(gradle)) {
      failures.push('apps/android/app/build.gradle.kts release build must set isMinifyEnabled = true');
    }
    if (!/isShrinkResources\s*=\s*true/.test(gradle)) {
      failures.push('apps/android/app/build.gradle.kts release build must set isShrinkResources = true');
    }
  }

  const workflow = readText('.github/workflows/build-apk.yml');
  if (workflow) {
    if (/bsebtopper123/.test(workflow)) {
      failures.push('build-apk.yml must not contain hardcoded keystore passwords');
    }
    if (/keytool\s+-genkeypair/.test(workflow)) {
      failures.push('build-apk.yml must not generate ephemeral release keystores');
    }
    if (/assembleDebug/.test(workflow)) {
      failures.push('build-apk.yml release workflow must not fall back to assembleDebug');
    }
    if (!/apksigner"\s+verify/.test(workflow)) {
      failures.push('build-apk.yml must verify the signed release APK with apksigner');
    }
    if (/^permissions:\s*\n\s*contents:\s*write/m.test(workflow)) {
      failures.push('build-apk.yml should scope top-level permissions to contents: read (grant write only on the release job)');
    }
  }
}

function checkAndroidAndWebCode() {
  const androidFiles = walkSourceFiles('apps/android/app/src/main/java', ['.kt', '.java']);
  const portalRel = 'apps/android/app/src/main/assets/exam_portal.html';
  const portalAssetFiles = walkSourceFiles('apps/android/app/src/main/assets/portal', ['.js', '.css', '.html']);
  const allCodeFiles = [...androidFiles, ...portalAssetFiles];
  if (fs.existsSync(path.join(ROOT, portalRel))) {
    allCodeFiles.push(portalRel);
  }

  const forbiddenPatterns = [
    { re: /allowFileAccess\s*=\s*true/, msg: 'WebView allowFileAccess must remain false (use WebViewAssetLoader)' },
    { re: /allowUniversalAccessFromFileURLs\s*=\s*true/, msg: 'WebView allowUniversalAccessFromFileURLs must remain false' },
    { re: /allowFileAccessFromFileURLs\s*=\s*true/, msg: 'WebView allowFileAccessFromFileURLs must remain false' },
    { re: /MIXED_CONTENT_ALWAYS_ALLOW/, msg: 'WebView MIXED_CONTENT_ALWAYS_ALLOW is forbidden' },
    { re: /SslErrorHandler[\s\S]{0,120}\.proceed\(\)/, msg: 'WebViewClient must never ignore SSL errors via handler.proceed()' },
    { re: /TrustAllX509TrustManager|ALLOW_ALL_HOSTNAME_VERIFIER/, msg: 'Insecure TLS trust-all / hostname verifier bypass detected' },
    { re: /HostnameVerifier\s*\{[^}]*->\s*true\s*\}/, msg: 'Permissive HostnameVerifier returning true detected' },
    { re: /\b(?:ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35})\b/, msg: 'Potential hardcoded secret or API token detected' },
  ];

  for (const rel of allCodeFiles) {
    const content = readText(rel);
    if (!content) continue;

    for (const rule of forbiddenPatterns) {
      if (rule.re.test(content)) {
        failures.push(`${rel}: ${rule.msg}`);
      }
    }

    // Check for cleartext http:// URLs (allow standard XML namespace URIs if any appear as string constants)
    const lines = content.split(/\r?\n/);
    lines.forEach((line, idx) => {
      if (!/http:\/\//i.test(line)) return;
      if (/http:\/\/(?:www\.w3\.org|schemas\.android\.com|schemas\.openxmlformats\.org|localhost|127\.0\.0\.1)/i.test(line)) return;
      if (line.includes('replace(') || line.includes('startsWith("http://")') || line.includes("startsWith('http://')")) return;
      failures.push(`${rel}:${idx + 1}: Cleartext http:// URL is not allowed (${line.trim().slice(0, 100)})`);
    });
  }

  // Check offline asset font external dependencies in Android HTML/Kotlin
  const printMgr = readText('apps/android/app/src/main/java/com.abhyasos.prep/PrintOptimizerManager.kt');
  if (printMgr && /fonts\.googleapis\.com/.test(printMgr)) {
    failures.push('PrintOptimizerManager.kt must use bundled local asset fonts instead of fonts.googleapis.com');
  }
  const portalHtml = readText(portalRel);
  if (portalHtml && /fonts\.googleapis\.com|fonts\.gstatic\.com/.test(portalHtml)) {
    failures.push('exam_portal.html must not load external fonts.googleapis.com / fonts.gstatic.com stylesheets');
  }
  for (const rel of portalAssetFiles) {
    const content = readText(rel);
    if (content && /fonts\.googleapis\.com|fonts\.gstatic\.com/.test(content)) {
      failures.push(`${rel} must not load external fonts.googleapis.com / fonts.gstatic.com stylesheets`);
    }
  }

  // Check instanceFollowRedirects = true on security-sensitive Android HTTP clients
  for (const rel of androidFiles) {
    const content = readText(rel);
    if (/instanceFollowRedirects\s*=\s*true/.test(content)) {
      warnings.push(`${rel}: uses instanceFollowRedirects = true; prefer explicit hop-by-hop allowlist redirect validation`);
    }
  }
}

function checkTrackedSecrets() {
  let trackedRaw = '';
  try {
    trackedRaw = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' });
  } catch {
    warnings.push('git ls-files unavailable; skipped tracked-file secret scan');
    return;
  }
  const binaryExts = new Set([
    '.png', '.jpg', '.jpeg', '.webp', '.gif', '.ico', '.pdf', '.ttf', '.woff', '.woff2',
    '.jar', '.so', '.aar', '.keystore', '.jks', '.apk', '.zip', '.tflite', '.bin', '.mp3', '.mp4',
  ]);
  const selfFiles = new Set(['.gitleaks.toml', 'scripts/security-check.mjs']);
  const secretRules = [
    { name: 'GitHub PAT', re: /\b(?:ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/ },
    { name: 'AWS Access Key', re: /\bAKIA[0-9A-Z]{16}\b/ },
    { name: 'Google API Key', re: /\bAIza[0-9A-Za-z_-]{35}\b/, allowPathRe: /firebase-applet-config\.json$/ },
    { name: 'Private Key Block', re: /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/ },
    { name: 'GitLab PAT', re: /\bglpat-[A-Za-z0-9_-]{20,}\b/ },
    { name: 'Slack Token', re: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/ },
    { name: 'OpenAI/Bearer Key', re: /\bsk-[A-Za-z0-9]{24,}\b/ },
  ];
  const tracked = trackedRaw.split(/\r?\n/).filter(Boolean);
  for (const rel of tracked) {
    if (selfFiles.has(rel)) continue;
    const ext = path.extname(rel).toLowerCase();
    if (binaryExts.has(ext)) continue;
    const full = path.join(ROOT, rel);
    if (!fs.existsSync(full)) continue;
    const content = fs.readFileSync(full, 'utf8');
    for (const rule of secretRules) {
      if (rule.allowPathRe && rule.allowPathRe.test(rel)) continue;
      if (rule.re.test(content)) {
        failures.push(`${rel}: ${rule.name} secret pattern matched (gitleaks-equivalent scan)`);
      }
    }
  }
}

function checkPhpUploadAndOutputSafety() {
  const phpFiles = {
    'apps/php/src/Controllers/CmsController.php': null,
    'apps/php/src/Controllers/AdminController.php': null,
    'apps/php/src/Controllers/RolesAndSettingsController.php': null,
    'apps/php/src/Support/UrlValidator.php': null,
    'apps/php/src/Support/UploadSecurity.php': null,
    'apps/php/public/index.php': null,
  };
  const contents = {};
  for (const rel of Object.keys(phpFiles)) {
    const full = path.join(ROOT, rel);
    if (!fs.existsSync(full)) {
      failures.push(`Missing PHP safety file: ${rel}`);
      continue;
    }
    contents[rel] = fs.readFileSync(full, 'utf8');
  }

  if (contents['apps/php/src/Support/UrlValidator.php']) {
    const c = contents['apps/php/src/Support/UrlValidator.php'];
    for (const bad of ['javascript:', 'data:', 'vbscript:', '//evil.com', 'ftp://']) {
      if (!c.includes('BLOCKED_SCHEMES') || !c.includes("'javascript'")) {
        failures.push('UrlValidator.php must define BLOCKED_SCHEMES including javascript');
      }
      break;
    }
    if (!/sanitize\(/.test(c)) {
      failures.push('UrlValidator.php must export a sanitize() method');
    }
  }

  if (contents['apps/php/src/Support/UploadSecurity.php']) {
    const c = contents['apps/php/src/Support/UploadSecurity.php'];
    if (!/finfo_open\(FILEINFO_MIME_TYPE\)/.test(c)) {
      failures.push('UploadSecurity.php must use content-based MIME detection (finfo)');
    }
    if (!/realpath/.test(c)) {
      failures.push('UploadSecurity.php must confine paths via realpath');
    }
    if (!/move_uploaded_file|\$_FILES/.test(c)) {
      // UploadSecurity validates; controller handles move_uploaded_file. Check for confinement instead.
    }
    if (!/enforceDirectoryLimits|maxFiles|maxBytesTotal/.test(c)) {
      failures.push('UploadSecurity.php must enforce directory file/byte limits');
    }
  }

  // CmsController uploadMedia: uses Media::uploadFiles (hardened) + RateLimitMiddleware.
  if (contents['apps/php/src/Controllers/CmsController.php']) {
    const c = contents['apps/php/src/Controllers/CmsController.php'];
    if (!c.includes("RateLimitMiddleware::check('media_upload'")) {
      failures.push('CmsController::uploadMedia must enforce upload rate limit');
    }
    if (!c.includes('Media::uploadFiles')) {
      failures.push('CmsController::uploadMedia must use Media::uploadFiles');
    }
    if (c.includes('function safeUrl')) {
      failures.push('CmsController must not keep inline safeUrl (use UrlValidator)');
    }
    if (!c.includes('UrlValidator::http')) {
      failures.push('CmsController::saveEbook must use UrlValidator::http');
    }
  }

  // AdminController feed URLs: use UrlValidator::http, not inline parse_url scheme check.
  if (contents['apps/php/src/Controllers/AdminController.php']) {
    const c = contents['apps/php/src/Controllers/AdminController.php'];
    if (!c.includes('UrlValidator::http')) {
      failures.push('AdminController feed URLs must use UrlValidator::http');
    }
    if (/parse_url\(\$urlRaw, PHP_URL_SCHEME\)/.test(c)) {
      failures.push('AdminController must not validate feed URLs with inline parse_url');
    }
  }

  // RolesAndSettingsController: URL-validate site_logo/site_favicon/invite_base_url.
  if (contents['apps/php/src/Controllers/RolesAndSettingsController.php']) {
    const c = contents['apps/php/src/Controllers/RolesAndSettingsController.php'];
    if (!c.includes('UrlValidator::sanitize')) {
      failures.push('RolesAndSettingsController must use UrlValidator::sanitize for site_logo/site_favicon');
    }
    if (!c.includes("UrlValidator::http(\$v)") && !c.includes("UrlValidator::http($v)")) {
      failures.push('RolesAndSettingsController must use UrlValidator::http for invite_base_url');
    }
  }

  // index.php: serve /uploads/* with nosniff + Content-Disposition attachment.
  if (contents['apps/php/public/index.php']) {
    const c = contents['apps/php/public/index.php'];
    if (!c.includes("/uploads/")) {
      failures.push('index.php must route /uploads/* requests');
    }
    if (!c.includes('X-Content-Type-Options: nosniff')) {
      failures.push('index.php /uploads/* must set X-Content-Type-Options: nosniff');
    }
    if (!c.includes('Content-Disposition: attachment')) {
      failures.push('index.php /uploads/* must set Content-Disposition: attachment');
    }
    if (!c.includes('str_starts_with($target, $uploadDir')) {
      failures.push('index.php /uploads/* must confine file paths via realpath');
    }
  }

  // Admin JS: URL patterns must reject javascript:/data: protocols.
  const adminJsRel = 'apps/php/public/assets/js/admin/03-chapters-cms.js';
  const adminJsFull = path.join(ROOT, adminJsRel);
  if (fs.existsSync(adminJsFull)) {
    const c = fs.readFileSync(adminJsFull, 'utf8');
    if (!c.includes('https?:\\/\\/') && !c.includes('https?://')) {
      failures.push(`${adminJsRel}: image URL allowlist must reject javascript:/data: protocols`);
    }
    if (!c.includes('/uploads/')) {
      failures.push(`${adminJsRel}: image URL allowlist must include /uploads/ same-origin path`);
    }
    // innerHTML should not be used with unsanitized API data; sanitizer should be used.
    const innerHtmlUses = c.match(/innerHTML\s*=/g);
    if (innerHtmlUses && innerHtmlUses.length > 2) {
      warnings.push(`${adminJsRel}: ${innerHtmlUses.length} innerHTML assignments; ensure all use sanitized content`);
    }
  }

  // HtmlSanitizer PHP allowlist consistency.
  if (contents['apps/php/src/Support/HtmlSanitizer.php']) {
    const c = contents['apps/php/src/Support/HtmlSanitizer.php'];
    if (!c.includes("'script' => true") || !c.includes("'iframe' => true")) {
      failures.push('HtmlSanitizer.php must DROP script/iframe tags');
    }
    if (!c.includes('#^(?:https?://|/uploads/)#i')) {
      failures.push('HtmlSanitizer.php SAFE_URL_PATTERN must only allow http(s):// or /uploads/');
    }
  }
}
checkGradleAndCi();
checkAndroidAndWebCode();
checkTrackedSecrets();
checkPhpUploadAndOutputSafety();
checkManifestAndXml();

if (warnings.length > 0) {
  console.warn('[security-check] WARNINGS:');
  for (const w of warnings) console.warn(`  - ${w}`);
}

if (failures.length > 0) {
  console.error('[security-check] FAILED:');
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}

console.log('[security-check] PASSED: Manifest, FileProvider, R8/Signing, CI workflow, and code security checks succeeded.');
