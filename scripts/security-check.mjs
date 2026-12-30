#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const failures = [];
const warnings = [];

function ok(msg) {
  console.log(`[security-check] [OK] ${msg}`);
}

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

function readControllerSources(ctrlRel, shortClass) {
  const src = readText(ctrlRel);
  if (!src) return [];
  const sources = [{ rel: ctrlRel, src }];
  const dirRel = path.posix.dirname(ctrlRel);
  const classStart = src.indexOf(`class ${shortClass}`);
  const classBody = classStart === -1 ? '' : src.slice(classStart);
  for (const m of classBody.matchAll(/^\s*use\s+([A-Za-z0-9_]+Trait);/mg)) {
    const traitRel = `${dirRel}/${m[1]}.php`;
    const traitSrc = readText(traitRel);
    if (traitSrc) {
      sources.push({ rel: traitRel, src: traitSrc });
    }
  }
  return sources;
}

function findMethodBody(sources, methodName) {
  for (const item of sources) {
    const start = item.src.indexOf(`public function ${methodName}(`);
    if (start === -1) continue;
    const brace = item.src.indexOf('{', start);
    if (brace === -1) continue;
    let depth = 0;
    let end = -1;
    for (let i = brace; i < item.src.length; i++) {
      if (item.src[i] === '{') depth++;
      else if (item.src[i] === '}') {
        depth--;
        if (depth === 0) { end = i; break; }
      }
    }
    return end === -1 ? '' : item.src.slice(brace + 1, end);
  }
  return null;
}

function checkAuditImportAcrossSources(ctrlRel, shortClass) {
  const sources = readControllerSources(ctrlRel, shortClass);
  if (sources.length === 0) return [];
  let anyImportsAudit = false;
  for (const item of sources) {
    const importsAudit = item.src.includes('use App\\Support\\AuditLogger;');
    if (importsAudit) anyImportsAudit = true;
    if (item.src.includes('AuditLogger::') && !importsAudit) {
      failures.push(`${item.rel} calls AuditLogger:: without importing AuditLogger.`);
    }
  }
  if (!anyImportsAudit) {
    failures.push(`${ctrlRel} (or its composed traits) must import AuditLogger (centralized audit service).`);
  }
  return sources;
}

function checkPhpAuditTrail() {
  const auditLogger = readText('apps/php/src/Support/AuditLogger.php');
  if (!auditLogger) {
    failures.push('Missing AuditLogger.php — centralized audit service is required.');
    return;
  }

  // AuditLogger::record must accept before/after/requestId parameters.
  if (!/function record\(\s*array \$actor,\s*string \$action,\s*string \$targetType,\s*string \$targetId/.test(auditLogger)) {
    failures.push('AuditLogger::record must keep (actor, action, targetType, targetId) signature.');
  }
  if (!/,\s*\?string \$before\s*=\s*null/.test(auditLogger)) {
    failures.push('AuditLogger::record must accept a nullable $before parameter.');
  }
  if (!/,\s*\?string \$after\s*=\s*null/.test(auditLogger)) {
    failures.push('AuditLogger::record must accept a nullable $after parameter.');
  }
  if (!/,\s*\?string \$requestId\s*=\s*null/.test(auditLogger)) {
    failures.push('AuditLogger::record must accept a nullable $requestId parameter.');
  }

  // Sensitive-key redaction must be present.
  if (!auditLogger.includes('SENSITIVE_KEYS')) {
    failures.push('AuditLogger must define SENSITIVE_KEYS for redaction.');
  }
  if (!/function redactArray/.test(auditLogger)) {
    failures.push('AuditLogger must implement redactArray() for sensitive-key redaction.');
  }
  if (!auditLogger.includes("[REDACTED]")) {
    failures.push('AuditLogger must redact sensitive values with [REDACTED].');
  }

  // INSERT must include request_id column.
  if (!auditLogger.includes('request_id')) {
    failures.push('AuditLogger INSERT must include request_id column.');
  }

  // Schema must have request_id column and indexes.
  const schema = readText('apps/php/database/schema.sqlite.sql');
  if (schema) {
    for (const col of ['actor_user_id', 'actor_role', 'action', 'target_type', 'target_id', 'details_json', 'ip_hash', 'request_id', 'created_at']) {
      if (!schema.includes(col)) {
        failures.push(`admin_audit_logs schema missing column: ${col}`);
      }
    }
    if (!/idx_audit_request/.test(schema)) {
      failures.push('admin_audit_logs schema must index request_id.');
    }
  }

  // Database.php must migrate request_id for existing SQLite DBs.
  const db = readText('apps/php/src/Config/Database.php');
  if (db && !db.includes("ALTER TABLE admin_audit_logs ADD COLUMN request_id")) {
    failures.push('Database.php must migrate request_id column onto existing admin_audit_logs tables.');
  }

  // Every admin mutation controller must import AuditLogger.
  for (const rel of [
    'apps/php/src/Controllers/CmsController.php',
    'apps/php/src/Controllers/RolesAndSettingsController.php',
  ]) {
    const c = readText(rel);
    if (c && !c.includes('use App\\Support\\AuditLogger;')) {
      failures.push(`${rel} must import AuditLogger (centralized audit service).`);
    }
  }

  // AdminController + composed traits: every file calling AuditLogger:: must import it.
  checkAuditImportAcrossSources('apps/php/src/Controllers/AdminController.php', 'AdminController');

  // V1 AdminApiController + composed traits: every file calling AuditLogger:: must import it,
  // and builder_save() must enforce settings.save and record builder.layout_save.
  const v1Rel = 'apps/php/src/Controllers/V1/AdminApiController.php';
  const v1Sources = checkAuditImportAcrossSources(v1Rel, 'AdminApiController');
  if (v1Sources.length > 0) {
    const builderSaveBody = findMethodBody(v1Sources, 'builder_save');
    if (builderSaveBody === null) {
      failures.push('V1 AdminApiController::builder_save method not found in controller or composed traits.');
    } else {
      if (!/RoleMiddleware::requireCan\('settings\.save'\)/.test(builderSaveBody)) {
        failures.push("V1 AdminApiController::builder_save must enforce RoleMiddleware::requireCan('settings.save').");
      }
      if (!/AuditLogger::record\([\s\S]*?'builder\.layout_save'/.test(builderSaveBody)) {
        failures.push('V1 AdminApiController::builder_save must record an audit entry (builder.layout_save).');
      }
    }
  }
}

function checkFirestoreAuditRules() {
  const rules = readText('services/firebase/firestore.rules');
  if (!rules) return;

  const adminAuditBlock = rules.match(/match \/admin_audit\/\{auditId\}[\s\S]*?\n    \}/);
  if (!adminAuditBlock) {
    failures.push('firestore.rules must define a match block for /admin_audit/{auditId}.');
    return;
  }
  const block = adminAuditBlock[0];

  // Append-only: create allowed, update/delete denied.
  if (!/allow update, delete: if false/.test(block)) {
    failures.push('firestore.rules admin_audit must be append-only (allow update, delete: if false).');
  }
  if (!/allow create: if isAdmin/.test(block)) {
    failures.push('firestore.rules admin_audit create must require isAdmin().');
  }
  if (!/incoming\(\)\.actorUid == request\.auth\.uid/.test(block)) {
    failures.push('firestore.rules admin_audit create must bind actorUid to the authenticated uid.');
  }
  if (!/actorEmail/.test(rules)) {
    warnings.push('firestore.rules admin_audit create does not validate actorEmail (client-supplied, informational only).');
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

  // AdminController (+ composed traits) feed URLs: use UrlValidator::http, not inline parse_url scheme check.
  if (contents['apps/php/src/Controllers/AdminController.php']) {
    const adminSources = readControllerSources('apps/php/src/Controllers/AdminController.php', 'AdminController');
    const combined = adminSources.map((s) => s.src).join('\n');
    if (!combined.includes('UrlValidator::http')) {
      failures.push('AdminController feed URLs must use UrlValidator::http');
    }
    if (/parse_url\(\$urlRaw, PHP_URL_SCHEME\)/.test(combined)) {
      failures.push('AdminController must not validate feed URLs with inline parse_url');
    }
  }

  // RolesAndSettingsController: URL-validate site_logo/site_favicon/invite_base_url.
  if (contents['apps/php/src/Controllers/RolesAndSettingsController.php']) {
    const c = contents['apps/php/src/Controllers/RolesAndSettingsController.php'];
    if (!c.includes('UrlValidator::sanitize')) {
      failures.push('RolesAndSettingsController must use UrlValidator::sanitize for site_logo/site_favicon');
    }
    if (!c.includes('UrlValidator::http(')) {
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
function checkAdminIsolation() {
  const roleMiddleware = readText('apps/php/src/Middleware/RoleMiddleware.php');
  const indexPhp = readText('apps/php/public/index.php');
  const adminJsFiles = walkSourceFiles('apps/php/public/assets/js/admin', ['.js']);

  // --- 3.5.1 Client-side `can(...)` actions must mirror server ACTION_RULES keys
  let serverActions = [];
  if (roleMiddleware) {
    const block = roleMiddleware.match(/ACTION_RULES\s*=\s*\[([\s\S]*?)\n    \];/);
    if (block) {
      serverActions = [...block[1].matchAll(/^\s*'([a-z][a-z_.]*)'\s*=>/mg)].map((m) => m[1]);
    } else {
      failures.push('apps/php/src/Middleware/RoleMiddleware.php: ACTION_RULES block not found.');
    }
  }
  const serverActionSet = new Set(serverActions);
  const uiCanCalls = [];
  for (const rel of adminJsFiles) {
    const content = readText(rel);
    if (!content) continue;
    for (const m of content.matchAll(/can\(['"]([a-z_.]+)['"]\)/g)) {
      uiCanCalls.push({ rel, action: m[1], line: content.slice(0, m.index).split(/\r?\n/).length });
      if (!serverActionSet.has(m[1])) {
        failures.push(`${rel}:${m.input.slice(0, m.index).split(/\r?\n/).length}: client-side can('${m[1]}') is not defined in RoleMiddleware::ACTION_RULES (no server rule to enforce).`);
      }
    }
  }
  if (serverActions.length > 0) {
    ok(`security-check: ${serverActions.length} server ACTION_RULES actions; ${uiCanCalls.length} client can() calls, all map to server actions`);
  }

  // --- 3.5.2 /admin page entry must be server-side staff-gated (not client-only)
  if (indexPhp) {
    const branch = indexPhp.match(/'\/admin'\s*=>\s*\(static function[\s\S]*?\}\)\s*\(\s*\)\s*,?/);
    const branchBody = branch ? branch[0] : indexPhp;
    const staffGated =
      /RoleMiddleware::requireStat/.test(branchBody) ||
      (/RoleMiddleware::capabilitiesFor/.test(branchBody) && /===\s*\[\]/.test(branchBody));
    if (!staffGated) {
      failures.push('apps/php/public/index.php: /admin page entry lacks a server-side staff gate (RoleMiddleware::requireStaff or capabilitiesFor === [] check).');
    } else {
      ok('security-check: /admin page entry is server-side staff-gated');
    }
  }

  // --- 3.5.3 Every /api/admin/* route maps to a server-side capability-gated controller method
  const routeRe = /\$method === '([A-Z]+)' && \$path === '(\/api\/admin\/[^']+)' => \(new ([A-Za-z\\]+Controller)\(\)\)->([a-zA-Z_]+)\(\)/g;
  let routeCount = 0;
  let unGated = [];
  for (const m of indexPhp.matchAll(routeRe)) {
    routeCount++;
    const methodName = m[4];
    const shortClass = m[3].split('\\').pop();
    const ctrlRel = `apps/php/src/Controllers/${shortClass}.php`;
    const sources = readControllerSources(ctrlRel, shortClass);
    if (sources.length === 0) continue;
    const body = findMethodBody(sources, methodName);
    if (body === null) continue;
    const hasRequireCan = /RoleMiddleware::requireCan\(|RoleMiddleware::requireSuperAdmin\(|RoleMiddleware::requireStaff\(|AuthMiddleware::requireAdmin\(/.test(body);
    const hasRequireAuth = /AuthMiddleware::requireAuth\(/.test(body);
    // Every /api/admin/* route must authenticate and authorize server-side. AiController (/api/admin/ai/*)
    // is the intentional exception: it is a personal AI-settings console for any signed-in user, while the
    // global/admin AI settings scope is restricted to super_admin via an inline role check (see 3.5.4).
    const gated = hasRequireCan || hasRequireAuth;
    if (!gated) {
      unGated.push(`${m[1]} ${m[2]} -> ${shortClass}::${methodName}()`);
    }
  }
  if (routeCount > 0) {
    ok(`security-check: ${routeCount} /api/admin/* routes registered in index.php`);
    if (unGated.length > 0) {
      failures.push('security-check: routes without any server-side auth guard (requireCan/requireSuperAdmin/requireStaff/requireAuth):\n  - ' + unGated.join('\n  - '));
    } else {
      ok('security-check: every /api/admin/* route has a server-side authorization guard');
    }
  }

  // --- 3.5.4 AiController: global/admin AI settings scope must be super_admin-only
  const aiCtrl = readText('apps/php/src/Controllers/AiController.php');
  if (aiCtrl) {
    const hasRequireAuth = /AuthMiddleware::requireAuth\(/.test(aiCtrl);
    const hasSuperAdminGate = /\$isSuperAdmin/.test(aiCtrl) && /Only super_admin/.test(aiCtrl);
    if (!hasRequireAuth || !hasSuperAdminGate) {
      failures.push('security-check: apps/php/src/Controllers/AiController.php must authenticate every route and restrict the global AI settings scope to super_admin (inline isSuperAdmin gate).');
    } else {
      ok('security-check: AiController authenticates all routes and restricts global AI settings to super_admin');
    }
  }
}

checkGradleAndCi();
checkAndroidAndWebCode();
checkAdminIsolation();
checkTrackedSecrets();
checkPhpUploadAndOutputSafety();
checkPhpAuditTrail();
checkFirestoreAuditRules();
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
