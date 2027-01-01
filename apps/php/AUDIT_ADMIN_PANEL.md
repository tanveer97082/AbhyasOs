# AbhyasOS PHP Admin Panel — Security Audit Report

**Scope:** `apps/php/src/` — admin panel controllers, V1 API, support classes, and config  
**Audit type:** Comprehensive security audit (read-only, no code modifications)  
**Date:** 2027-01-01  
**Files reviewed:** 33 PHP source files (~16,000 lines)

---

## Executive Summary

The admin panel codebase demonstrates strong defensive coding in several areas: all database queries use native prepared statements (`PDO::ATTR_EMULATE_PREPARES => false`), input validation is extensive, HTML sanitization is defense-in-depth, upload security is well-designed, and audit logging is centralized with sensitive-key redaction. However, **Critical** gaps exist: **no CSRF protection on any cookie-authenticated mutation endpoint**, **path traversal in media bulk operations**, and **missing rate limiting** on sensitive endpoints. These are exploitable in the default deployment configuration.

---

## Issue Index

| ID | Severity | Type | File(s) |
|----|----------|------|---------|
| A1 | Critical | Missing CSRF protection | All state-changing endpoints (25+ methods) |
| A2 | High | Path traversal / LFI | `src/Support/BulkActions.php` |
| A3 | High | Missing rate limiting | Multiple sensitive endpoints |
| A4 | Medium | Race condition (read-modify-write) | `ThemeCss.php`, `AdminApiThemePresetsTrait.php`, `AdminApiBuilderTrait.php`, `IdempotencyHelper.php` |
| A5 | Medium | Error handling leaks stack traces | `SecuritySettingsController.php` |
| A6 | Medium | Silent failure / swallowed write error | `src/Support/Revisions.php` |
| A7 | Medium | Missing cache headers on sensitive data | `AdminApiContentTrait.php`, `AdminApiContractTrait.php`, `PrivacyController.php` |
| A8 | Low | Dead code / unused variable | `SecuritySettingsController.php` |
| A9 | Low | Missing datetime input validation | `AccessReviewController.php` |
| A10 | Low | Non-functional feature (history never written) | `AdminApiOperationsTrait.php` |
| A11 | Low | Security class defined but unused | `src/Support/UploadSecurity.php` |
| — | — | SQL injection | **None found** (all queries use prepared statements) |
| — | — | Broken NOW() / SQLite syntax | **None found** (driver-specific dates handled correctly) |
| — | — | XSS via unescaped output | **None found** (JSON output + `htmlspecialchars` in HTML render) |
| — | — | Empty catch blocks | **None found** |
| — | — | Hardcoded secrets | **None found** |

---

## Detailed Findings

### A1 — Critical: Missing CSRF Protection on Cookie-Authenticated Mutation Endpoints

**Severity:** Critical  
**Type:** Missing CSRF Protection  
**Files:** All state-changing controller methods (see list below)

**Description:**
The admin panel authenticates via PHP session cookies. Every state-changing endpoint (POST/PUT) accepts cookie-authenticated requests without validating a CSRF token. An attacker who can trick an authenticated admin into visiting a malicious page can perform arbitrary actions on their behalf (role changes, settings modification, credential revocation, backup import, theme changes, etc.). This is a classic Cross-Site Request Forgery (CSRF) vulnerability.

The codebase acknowledges CSRF in documentation (e.g., `StaffProtectionController.php` docblock line 17: "CSRF on mutations", `AdminApiContractTrait.php` line 31: "CSRF on mutations") but **no CSRF token generation, validation, or middleware exists anywhere in the codebase.**

**Affected endpoints (all mutate state without CSRF):**

| File | Method | Line | Route |
|------|--------|------|-------|
| `RolesAndSettingsController.php` | `saveRole()` | 70 | `POST /api/admin/roles/save` |
| `RolesAndSettingsController.php` | `deleteRole()` | 128 | `POST /api/admin/roles/delete` |
| `RolesAndSettingsController.php` | `saveSettings()` | 175 | `POST /api/admin/settings` |
| `RolesAndSettingsController.php` | `importBackup()` | 433 | `POST /api/admin/tools/import` |
| `PrivacyController.php` | `saveInventory()` | 54 | `POST /api/admin/privacy/inventory` |
| `PrivacyController.php` | `createRequest()` | 147 | `POST /api/admin/privacy/requests` |
| `PrivacyController.php` | `resolveRequest()` | 184 | `POST /api/admin/privacy/requests/{id}/resolve` |
| `PrivacyController.php` | `saveConsent()` | 252 | `POST /api/admin/privacy/consent` |
| `SecuritySettingsController.php` | `rotateSecret()` | 53 | `POST /api/admin/security/secrets` |
| `SecuritySettingsController.php` | `saveHeader()` | 163 | `POST /api/admin/security/headers` |
| `SecuritySettingsController.php` | `saveIncident()` | 239 | `POST /api/admin/security/incidents` |
| `SecuritySettingsController.php` | `revokeCredential()` | 329 | `POST /api/admin/security/credential-revoke` |
| `SecuritySettingsController.php` | `saveAuditRetention()` | 396 | `POST /api/admin/security/audit-retention` |
| `StaffProtectionController.php` | `revokeSession()` | 62 | `POST /api/admin/staff/sessions/revoke` |
| `StaffProtectionController.php` | `mfaToggle()` | 120 | `POST /api/admin/staff/mfa/toggle` |
| `StaffProtectionController.php` | `ackAlert()` | 213 | `POST /api/admin/staff/alerts/ack` |
| `StaffProtectionController.php` | `reauth()` | 250 | `POST /api/admin/staff/reauth` |
| `AccessReviewController.php` | `applyPreset()` | 67 | `POST /api/admin/access/presets/apply` |
| `AccessReviewController.php` | `setGrantExpiry()` | 198 | `POST /api/admin/access/grants/expiry` |
| `AccessReviewController.php` | `createReview()` | 277 | `POST /api/admin/access/reviews` |
| `AccessReviewController.php` | `recordDecision()` | 375 | `POST /api/admin/access/reviews/{id}/decision` |
| `AccessReviewController.php` | `completeReview()` | 459 | `POST /api/admin/access/reviews/{id}/complete` |
| `AdminApiBuilderTrait.php` | `builder_save()` | 74 | `POST|PUT /api/v1/builder` |
| `AdminApiBuilderTrait.php` | `builderRestore()` | 279 | `POST /api/v1/builder/restore` |
| `AdminApiBuilderTrait.php` | `builderTemplateSave()` | 358 | `POST /api/v1/builder/template/save` |
| `AdminApiBuilderTrait.php` | `builderTemplateDelete()` | 439 | `POST /api/v1/builder/template/delete` |
| `AdminApiThemePresetsTrait.php` | `themePresetsSave()` | 125 | `POST|PUT /api/v1/theme/presets` |
| `AdminApiThemePresetsTrait.php` | `themePresetsPublish()` | 186 | `POST|PUT /api/v1/theme/presets/publish` |
| `AdminApiThemePresetsTrait.php` | `themePresetsImport()` | 298 | `POST|PUT /api/v1/theme/presets/import` |
| `AdminApiThemePresetsTrait.php` | `themePresetsResetDraft()` | 459 | `POST|PUT /api/v1/theme/presets/reset-draft` |
| `AdminApiThemeTokensTrait.php` | `themeTokensSave()` | 76 | `POST|PUT /api/v1/theme/tokens` |
| `AdminApiThemeTokensTrait.php` | `themeTokensPublish()` | 122 | `POST|PUT /api/v1/theme/tokens/publish` |
| `AdminApiThemeTokensTrait.php` | `themeTokensResetDraft()` | 222 | `POST|PUT /api/v1/theme/tokens/reset-draft` |
| `AdminApiThemeTokensTrait.php` | `themeTokenRestoreRevision()` | 248 | `POST|PUT /api/v1/theme/tokens/restore-revision` |
| `AdminApiThemeTokensTrait.php` | `themeCssSave()` | 332 | `POST|PUT /api/v1/theme/css` |
| `AdminApiThemeTokensTrait.php` | `themeCssPublish()` | 377 | `POST|PUT /api/v1/theme/css/publish` |
| `AdminApiThemeTokensTrait.php` | `themeCssRestoreRevision()` | 413 | `POST|PUT /api/v1/theme/css/restore-revision` |
| `AdminApiThemeTokensTrait.php` | `themeLayoutSave()` | 572 | `POST|PUT /api/v1/theme/layout` |
| `AdminApiThemeTokensTrait.php` | `themeLayoutPublish()` | 603 | `POST|PUT /api/v1/theme/layout/{group}/publish` |
| `AdminApiThemeTokensTrait.php` | `themeLayoutResetDraft()` | 634 | `POST|PUT /api/v1/theme/layout/{group}/reset-draft` |
| `AdminApiOperationsTrait.php` | `deployRollback()` | 336 | `POST /api/v1/deploy/rollback` |
| `AdminApiOperationsTrait.php` | `backupTrigger()` | 115 | `POST /api/v1/backup/trigger` |
| `AdminApiContractTrait.php` | `adminAccountLinkCreate()` | 173 | `POST /api/v1/admin/account-links` |

**Recommended fix:**
Implement CSRF protection for all cookie-authenticated mutation endpoints:
1. Generate a CSRF token on session creation/login and store it in the session.
2. Require the token (e.g., via `X-CSRF-Token` header or `csrf_token` body field) on every POST/PUT/DELETE endpoint that accepts cookie authentication.
3. Validate the token using `hash_equals()` to prevent timing attacks.
4. Exclude Bearer JWT / Firebase-authenticated requests from CSRF (they use a different auth model).
5. Consider adding `SameSite=Strict` or `SameSite=Lax` to session cookies as defense-in-depth.

---

### A2 — High: Path Traversal / LFI in Bulk Media Operations

**Severity:** High  
**Type:** Path Traversal / Arbitrary File Write  
**File:** `src/Support/BulkActions.php`  
**Lines:** 239, 252-263

**Description:**
`BulkActions::bulkMoveMedia()` accepts a comma-separated `$filenameList` from user input (line 239) and constructs filesystem paths without any validation (lines 252-263):

```php
$filenames = array_map('trim', explode(',', $filenameList));
// ...
$filePath = $uploadDir . DIRECTORY_SEPARATOR . $filename;
// ...
$metaPath = $uploadDir . DIRECTORY_SEPARATOR . $filename . '.meta.json';
file_put_contents($metaPath, $metaEncoded, LOCK_EX);
```

An attacker can pass filenames like `../../../etc/passwd` or `../../../var/www/html/shell.php` to write arbitrary files outside the upload directory, leading to local file inclusion or remote code execution. There is no check for `..`, path separators, or filename safety.

**Recommended fix:**
Validate each `$filename` before use:
- Reject names containing `/`, `\`, `..`, or null bytes.
- Restrict to a safe charset (e.g., `^[A-Za-z0-9._-]+$`).
- Use `realpath()` confinement: resolve `$uploadDir . '/' . $filename` and verify it starts with `$uploadDir`.
- Reuse `NotesRepository`-style path confinement logic.

---

### A3 — High: Missing Rate Limiting on Sensitive Endpoints

**Severity:** High  
**Type:** Missing Rate Limiting  
**Files:** Multiple controller files

**Description:**
The database schema includes a `rate_limits` table (created in `Database.php` line 359), but **no code ever uses it**. Sensitive endpoints that should be rate-limited have no protection against brute-force or abuse:

| File | Method | Line | Endpoint | Risk without rate limit |
|------|--------|------|----------|------------------------|
| `SecuritySettingsController.php` | `revokeCredential()` | 329 | Credential revocation | Brute-force credential revocation for any user |
| `StaffProtectionController.php` | `reauth()` | 250 | Password re-authentication | Password brute-force against staff accounts |
| `SecuritySettingsController.php` | `rotateSecret()` | 53 | Secret rotation | Secret rotation abuse / DoS |
| `AdminApiOperationsTrait.php` | `backupTrigger()` | 115 | Backup trigger | Disk exhaustion via repeated backup triggers (has flock but no rate limit) |
| `AdminApiThemePresetsTrait.php` | Various | — | Theme preset mutations | Settings abuse |

Note: `UploadSecurity.php` defines `rateMax` and `rateWindow` config (lines 57-58) but `enforceDirectoryLimits()` (line 159) never implements per-IP rate limiting — it only checks directory file/byte caps.

**Recommended fix:**
1. Implement rate limiting using the existing `rate_limits` table (token bucket or fixed-window counter keyed by IP + endpoint).
2. Apply rate limits to: `reauth()`, `revokeCredential()`, `rotateSecret()`, `backupTrigger()`, and all mutation endpoints.
3. Return `429 Too Many Requests` when limits are exceeded.
4. Complete the per-IP rate limiting in `UploadSecurity::enforceDirectoryLimits()`.

---

### A4 — Medium: Race Conditions in Read-Modify-Write Operations

**Severity:** Medium  
**Type:** Race Condition / TOCTOU  
**Files:**
- `src/Support/ThemeCss.php` — `createRevision()` lines 528-561
- `src/Controllers/V1/AdminApiThemePresetsTrait.php` — `themePresetsSave()` / `themePresetsImport()` lines 125-179, 298-385
- `src/Controllers/V1/AdminApiBuilderTrait.php` — `builderTemplateSave()` / `builderTemplateDelete()` lines 358-433, 439-470
- `src/Support/IdempotencyHelper.php` — `record()` lines 80-103

**Description:**
Several operations read a JSON blob from `site_settings`, modify it in PHP, and write it back without any locking or atomic compare-and-swap. Concurrent requests can overwrite each other's changes (lost update):

1. **ThemeCss::createRevision()** (lines 532-560): Reads all settings, extracts revisions, appends, writes back. Two concurrent publish requests can both read the same revision list and one will lose its revision entry.

2. **ThemePresets::save/import** (lines 340-372): Reads `theme_presets` blob, decodes, modifies array, re-encodes, upserts. Concurrent preset saves will lose one writer's changes.

3. **Builder template save/delete** (lines 405-421, 448-463): Same read-modify-write pattern on `builder_templates` blob.

4. **IdempotencyHelper::record()** (lines 80-103): Does `UPDATE` then checks `rowCount() === 0` to decide whether to `INSERT`. Two concurrent requests with the same idempotency key can both see `rowCount() === 0` and both execute the mutation (the INSERT OR IGNORE prevents duplicate rows but the action runs twice).

**Recommended fix:**
1. Use database transactions with `SELECT ... FOR UPDATE` or `INSERT ... ON CONFLICT` with the full payload as a condition.
2. For idempotency: use a single atomic `INSERT ... ON CONFLICT(setting_key) DO UPDATE` with a version/checksum column, or use `WHERE setting_key = :k AND setting_value = :expected` in the UPDATE.
3. For JSON blobs: consider storing each item as a separate row, or use application-level advisory locks (`pg_advisory_lock` / `GET_LOCK` equivalent).

---

### A5 — Medium: Error Handling Re-throws Exceptions (Potential Stack Trace Leak)

**Severity:** Medium  
**Type:** Error Handling / Information Disclosure  
**File:** `src/Controllers/SecuritySettingsController.php`  
**Lines:** 128-133, 317-322

**Description:**
`rotateSecret()` and `saveIncident()` catch `\Throwable`, roll back the transaction, and then **re-throw the exception** (`throw $e;`):

```php
} catch (\Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    throw $e;
}
```

If there is no global exception handler that converts exceptions to safe JSON error responses, the raw exception (including stack trace, file paths, and potentially database error details) will be output to the client. Database error messages can reveal schema information, table names, and column names.

**Recommended fix:**
Replace `throw $e;` with `Http::error('Operation failed.', 500)` (or a sanitized message), and log the exception internally via `RequestLogger::log()` with the stack trace only visible to administrators. Do not re-throw raw exceptions from controller methods.

---

### A6 — Medium: Silent Failure in Revisions::recordRevision()

**Severity:** Medium  
**Type:** Silent Failure / Swallowed Error  
**File:** `src/Support/Revisions.php`  
**Line:** 61

**Description:**
`Revisions::recordRevision()` calls `$repo->writeSafeJson($chapterRelativePath, $chapterWithRevisions)` at line 61 but does **not check the return value**. If the write fails (disk full, permissions, path confinement failure), the method still returns a success result to the caller, making it appear that a revision was recorded when it was not. This breaks the audit/revision trail silently.

**Recommended fix:**
Check the return value of `writeSafeJson()` and throw an exception or return an error if the write fails:

```php
$written = $repo->writeSafeJson($chapterRelativePath, $chapterWithRevisions);
if (!$written) {
    throw new \RuntimeException('Failed to write chapter revision.');
}
```

---

### A7 — Medium: Missing Cache-Control Headers on Sensitive Data Endpoints

**Severity:** Medium  
**Type:** Missing Security Headers / Data Leakage via Cache  
**Files:**
- `src/Controllers/V1/AdminApiContentTrait.php` — `users()` line 278, `reports()` line 334
- `src/Controllers/V1/AdminApiContractTrait.php` — `adminAudit()` line 93
- `src/Controllers/PrivacyController.php` — `consent()` line 219, `accessAudit()` line 296

**Description:**
Endpoints returning sensitive PII (user lists, moderation reports, audit logs, consent data, access audit) do not set `Cache-Control: no-store` or `Cache-Control: private`. Browser caches, CDNs, or shared proxies could store and serve this sensitive data to unauthorized users. Note that `exportBackup()` correctly sets `Cache-Control: no-store` (line 415), showing the pattern is known but not consistently applied.

**Recommended fix:**
Add `header('Cache-Control: no-store, private')` to all endpoints returning user data, audit logs, reports, consent, or access information. Alternatively, implement a global response middleware that sets `no-store` on all authenticated API responses unless explicitly opted into caching (as `builder()` and `theme()` do with `Http::cachedJson()`).

---

### A8 — Low: Dead Code / Unused Variable

**Severity:** Low  
**Type:** Dead Code  
**File:** `src/Controllers/SecuritySettingsController.php`  
**Line:** 275

**Description:**
In `saveIncident()`, line 275 sets `$resolvedAtSql` but it is never used:

```php
$resolvedAtSql = ($status === 'resolved' || $status === 'closed') ? $now : 'resolved_at';
```

This variable is dead code and should be removed. While not a security issue, it indicates incomplete refactoring and could confuse maintainers.

**Recommended fix:** Remove line 275.

---

### A9 — Low: Missing Datetime Input Validation

**Severity:** Low  
**Type:** Missing Input Validation  
**File:** `src/Controllers/AccessReviewController.php`  
**Lines:** 73, 204

**Description:**
`applyPreset()` accepts `$expiresAt` (line 73) and `setGrantExpiry()` accepts `$expiresAt` (line 204) as raw strings with no validation that they are valid datetime formats. These values are stored directly in the database (lines 132-134, 223-228). Invalid datetime strings could cause application errors when later compared with `strtotime()` (line 176: `strtotime($expires)`).

**Recommended fix:**
Validate `$expiresAt` as a valid datetime string (e.g., using `DateTime::createFromFormat('Y-m-d H:i:s', $expiresAt)` or `strtotime()`) before storing. Return `422` for invalid formats.

---

### A10 — Low: Non-Functional Feature (History Never Written)

**Severity:** Low  
**Type:** Logic Error / Dead Feature  
**File:** `src/Controllers/V1/AdminApiOperationsTrait.php`  
**Line:** 345

**Description:**
`deployRollback()` reads `deploy_version_history` from `site_settings` (line 345) to find previous versions for rollback. However, **no code anywhere writes to `deploy_version_history`**. The rollback feature will always find an empty history and fail with "No previous deployment version available for rollback." (line 382).

**Recommended fix:**
Either implement writing to `deploy_version_history` when deploy versions change, or remove the rollback feature and its endpoint.

---

### A11 — Low: UploadSecurity Class Defined but Unused

**Severity:** Low  
**Type:** Unused Security Control  
**File:** `src/Support/UploadSecurity.php`  
**Lines:** 1-210

**Description:**
`UploadSecurity` is a comprehensive upload security class with content-based MIME detection, extension allowlist, blocked extensions, safe filename generation, path confinement, and directory abuse limits. However, **no controller in the codebase uses it**. If any file upload endpoints exist (outside the files reviewed), they do not benefit from this centralized security control.

**Recommended fix:**
Identify all file upload handlers and route them through `UploadSecurity::validate()`. If no upload endpoints exist yet, document the class for future use.

---

## Issues NOT Found (Positive Findings)

The following categories were explicitly checked and **no issues were found**:

| Category | Finding |
|----------|---------|
| SQL Injection | All 100+ database queries use native prepared statements with bound parameters. No string concatenation of user input into SQL found. |
| Broken NOW() / SQLite | All driver-specific date expressions (`NOW()` vs `datetime('now')`, `CURRENT_TIMESTAMP`, `DATE_ADD`) are correctly handled per driver. |
| XSS via Unescaped Output | All API output is JSON. HTML rendering in `builderRender()` uses `htmlspecialchars()` with `ENT_QUOTES \| ENT_SUBSTITUTE`. |
| Empty Catch Blocks | All `catch` blocks either log, roll back, return degraded status, or re-throw — none are silently empty. |
| Hardcoded Secrets | No hardcoded passwords, API keys, or credentials. All configuration comes from `.env` via `Env::get()`. |
| Path Traversal in Notes | `NotesRepository::writeSafeJson()` and `resolveSafeFilePath()` properly confine paths with `..` and null-byte checks, plus `realpath()` confinement. |

---

## Recommendations Summary (Priority Order)

1. **Immediate (Critical):** Add CSRF protection to all cookie-authenticated mutation endpoints.
2. **Immediate (High):** Fix path traversal in `BulkActions::bulkMoveMedia()` by validating filenames.
3. **Immediate (High):** Implement rate limiting on sensitive endpoints using the existing `rate_limits` table.
4. **Short-term (Medium):** Fix race conditions in read-modify-write operations with atomic DB operations or advisory locks.
5. **Short-term (Medium):** Replace `throw $e;` with safe error responses in `SecuritySettingsController`.
6. **Short-term (Medium):** Check return value of `writeSafeJson()` in `Revisions::recordRevision()`.
7. **Short-term (Medium):** Add `Cache-Control: no-store` to endpoints returning sensitive PII.
8. **Low:** Remove dead code, validate datetime inputs, fix deploy_version_history, integrate UploadSecurity.

---

## Audit Methodology

- Read all 33 specified source files in full (~16,000 lines).
- Checked every database query for prepared statement usage.
- Traced all state-changing routes for authorization middleware.
- Examined file operations for path traversal patterns.
- Reviewed error handling for stack trace leakage.
- Verified driver-specific SQL (MySQL vs SQLite) compatibility.
- Confirmed output encoding for XSS prevention.
