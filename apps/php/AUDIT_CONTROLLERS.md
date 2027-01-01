# AbhyasOS PHP — Controller Security & Bug Audit

**Scope:** All controller files under `apps/php/src/Controllers/` (including `V1/` subdirectory and traits).
**Files audited:** 34 controller files (28 in `Controllers/`, 6 in `Controllers/V1/`).
**Constraint:** Read-only audit. No code was modified.

---

## Executive Summary

| Category | Findings | Critical | High | Medium | Low |
|---|---|---:|---:|---:|---:|
| SQL Injection | 0 | 0 | 0 | 0 | 0 |
| XSS | 0 (JSON-only output) | 0 | 0 | 0 | 0 |
| Path Traversal / LFI | 0 (confined via NotesRepository) | 0 | 0 | 0 | 0 |
| Missing Authorization | 4 | 0 | 1 | 3 | 0 |
| Broken Method Calls | 1 | 1 | 0 | 0 | 0 |
| Undefined Var / Array Key | 3 | 0 | 0 | 2 | 1 |
| Missing Input Validation | 3 | 0 | 0 | 1 | 2 |
| Silent Catch (empty / no logging) | 10 | 0 | 0 | 6 | 4 |
| Inconsistent Return Types | 0 | 0 | 0 | 0 | 0 |
| Deprecated PHP Functions | 0 | 0 | 0 | 0 | 0 |
| **Total** | **25** | **1** | **1** | **12** | **11** |

**Top risks:**
1. **CRITICAL** — `AdminController::adminExamDelete()` calls `$pdo->executeStatement()`, which does not exist on native `PDO` → fatal error on every delete.
2. **HIGH** — `OnlineClassController::opencodeChat()` has no authentication check; it is a public AI-relay endpoint open to abuse.

---

## Per-File Findings

### 1. `src/Controllers/AuthController.php`

No issues found in the following categories: SQL injection, XSS, path traversal, broken calls, inconsistent return types, deprecated functions.

- **Line 141–144** — Silent catch (ALREADY FIXED — has logging). `catch (\Throwable $e)` in `recordLoginEvent` logs via `RequestLogger::log`. Type: Silent catch. Severity: Low (resolved). Fix: None — already logged.
- **Line 524–528** — Silent catch (ALREADY FIXED — has logging). `catch (\Throwable $e)` in `firebaseLogin` logs via `RequestLogger::log`. Type: Silent catch. Severity: Low (resolved).
- **Line 785–788** — Silent catch (ALREADY FIXED — has logging). `catch (\Throwable $e)` in `recordLoginEvent` logs via `RequestLogger::log`. Type: Silent catch. Severity: Low (resolved).

**Notes:** All SQL uses PDO prepared statements. `password_hash`/`password_verify` used correctly. Input validated via `filter_var`, `mb_strlen`, `preg_match`. `declare(strict_types=1)` throughout.

---

### 2. `src/Controllers/NotesController.php`

No issues found.

**Notes:** All file access goes through `NotesRepository::resolveSafeFilePath()` / `resolveDataFilePath()`, which perform realpath confinement (reject `..`, null bytes; verify `str_starts_with($targetReal, $rootReal . DIRECTORY_SEPARATOR)`). No SQL is used (file-based). All array accesses use `??` / `is_array()` guards. `: never` methods all terminate via `Http::json()`/`Http::error()`.

---

### 3. `src/Controllers/AdminController.php`

- **Line 408** — **CRITICAL — Broken method call.** `$pdo->executeStatement("DELETE FROM exams WHERE id = ?", [$id])`. `Database::pdo()` returns a native `PDO` (confirmed in `src/Config/Database.php:27`), and `PDO` has no `executeStatement()` method. Calling `adminExamDelete()` produces a fatal error: `Call to undefined method PDO::executeStatement()`. Type: Broken call. Severity: Critical. Fix: Replace with `$pdo->prepare('DELETE FROM exams WHERE id = ?')->execute([$id]);`.

- **Line 90–92** — Silent catch, NO logging. `catch (\Throwable) { $noticesCount = 0; }` in `overview()` swallows exceptions from `readSafeJson` silently. Type: Silent catch. Severity: Medium. Fix: Add `\App\Support\RequestLogger::log([], true, $e->getMessage());`.

- **Line 115–117** — Silent catch, NO logging. `catch (\Throwable) { $reportedCommunityCount = 0; }` in `overview()` swallows exceptions silently. Type: Silent catch. Severity: Medium. Fix: Add logging.

- **Line 140–143** — Silent catch (ALREADY FIXED — has logging). Logs via `RequestLogger::log`. Severity: Low (resolved).
- **Line 162–164, 183–185** — Silent catch (ALREADY FIXED — has logging). Severity: Low (resolved).

**Notes:** Authorization is present on all mutating endpoints (`adminExamCreate/Update/Delete` use `requireCan('exams.manage')`). All SQL uses prepared statements. No raw SQL interpolation of user input (only driver-determined `NOW()`/`datetime('now')` expressions).

---

### 4. `src/Controllers/CmsController.php`

- **Line 154–157** — Silent catch, NO logging. `catch (\Exception $e)` in `saveChapterNotes()` contains only a comment; revision-recording failures are swallowed silently. Type: Silent catch. Severity: Medium. Fix: Add `\App\Support\RequestLogger::log([], true, $e->getMessage());`.
- **Line 250–252** — Silent catch, NO logging. Same pattern in `chapterAutosave()`. Type: Silent catch. Severity: Medium. Fix: Add logging.
- **Line 526–528** — Silent catch, NO logging. Same pattern in `chapterReview()`. Type: Silent catch. Severity: Medium. Fix: Add logging.
- **Line 170 / Line 540** — `exit;` called after `Http::json()` in conflict responses. Not a bug per se, but `Http::error()`/`Http::json()` are declared `: never`; the `exit` is redundant. Severity: Low. Fix: Remove redundant `exit;` (cosmetic).

**Notes:** Authorization present on all mutating endpoints (`requireCan('chapters.save_notes')`, `requireCan('mcqs.bulk_tag')`, etc.). HTML stored via `HtmlSanitizer::sanitize()`. File access confined via `NotesRepository`. All SQL is absent (file-based via NotesRepository).

---

### 5. `src/Controllers/CommunityController.php`

- **Lines 727–730** (`telegramMedia`) — **Missing authorization.** `public function telegramMedia(string $botId, string $fileId): never` calls `TelegramMediaStorage::streamMedia()` with no `AuthMiddleware`/`RoleMiddleware` check. Any caller can stream media by botId/fileId. Type: Missing auth. Severity: Medium. Fix: Add `$actor = AuthMiddleware::requireUser();` (or `requireStaff()`) at the start.

- **Line 789–792** — Silent catch (ALREADY FIXED — has logging). `ensureDefaultGroups()` logs via `RequestLogger::log`. Severity: Low (resolved).

**Notes:** All SQL uses prepared statements with bound parameters. Mutating endpoints (`createGroup`, `updateGroup`, `postMessage`, `reportMessage`, `deleteMessage`, `uploadImage`) all have `requireUser`/`requireStaff`. `sanitizeImageUrl()` confines image URLs.

---

### 6. `src/Controllers/QuizController.php`

- **Lines 625–686** (`localize`) — **Missing authorization.** This POST endpoint has no `AuthMiddleware`/`RoleMiddleware` call. It refetches localized question/option text (data that is already public, but the endpoint itself is unauthenticated). Type: Missing auth. Severity: Medium. Fix: Add `$user = AuthMiddleware::requireUser();` (or `optionalUser()` if public-by-design) at the start.

**Notes:** All SQL uses prepared statements. `submit()` enforces ownership (`WHERE id = :id AND user_id = :uid`). `generate()`/`submit()` validate tier, count, chapterIds, topicIds. No XSS (JSON output).

---

### 7. `src/Controllers/TeamController.php`

No issues found.

**Notes:** Mutating endpoints (`create`, `join`) use `requireUser()`. All SQL prepared. Team code validated via regex + length. No issues.

---

### 8. `src/Controllers/ExamsController.php`

- **Lines 819–821** (`computeCountdownStats`) — Silent catch, NO logging (intentional graceful degradation). `catch (\Throwable) { return ['daysRemaining' => null, 'isUpcoming' => false]; }`. Type: Silent catch. Severity: Low. Fix: Add `\App\Support\RequestLogger::log([], true, $e->getMessage());` for observability.

**Notes:** File-based only (NotesRepository). All file paths realpath-confined. Input validated (`validateExamId`, `parseClassNumber`, `normalizeClassSlug`). No SQL. Public CORS headers set correctly (`header_remove('Access-Control-Allow-Credentials')`).

---

### 9. `src/Controllers/ProfileController.php`

- **Line 149** (`getProfile` / `updateProfile`) — Undefined variable / array key. The re-fetch `$row = $stmt->fetch(); $profile = $row->fetch();` can return `false` if the user row vanished between requests; then `Http::json(['ok' => true, 'profile' => $profile, ...])` returns `profile: false` instead of 404. Type: Undefined var. Severity: Low. Fix: Add `if (!is_array($profile)) { Http::error('Profile not found.', 404); }`.

- **Line 49** — `unset($profile['password_hash'])` is safe (guarded by `is_array` check at line 46).

**Notes:** `getProfile`/`updateProfile` use `requireUser()`. All SQL prepared. Password reset endpoints are public but rate-limited and do not reveal email existence. `dailyGoal` clamped to 0–600.

---

### 10. `src/Controllers/AiController.php`

- **Lines 354–355** (`callOpenAiCompatible`) — Undefined array key. `$data = json_decode($raw, true); $content = $data['choices'][0]['message']['content'] ?? null;`. If `$raw` is valid JSON but not an object (e.g. a string/number), `$data` is not an array and `$data['choices']` triggers an "Cannot access offset" warning. Type: Undefined var / array key. Severity: Medium. Fix: Add `if (!is_array($data)) { return [null, 'Invalid AI response.']; }` before accessing `$data['choices']`.
- **Lines 392–393** (`callGemini`) — Same issue. `$data['candidates'][0]['content']['parts'][0]['text']` without `is_array($data)` guard. Type: Undefined var / array key. Severity: Medium. Fix: Add `is_array($data)` guard.

**Notes:** All mutating endpoints require auth (`requireAuth`/`requireSuperAdmin`). All SQL uses prepared statements. API keys masked in responses (`maskConfig()`). `triggerCron()` uses `escapeshellarg()` for the shell command (safe). `runTask()` enforces scope (`global` only for super_admin). No deprecated functions.

---

### 11. `src/Controllers/EmailController.php`

No issues found.

**Notes:** `send`/`welcome` use `requireUser()`; `contact`/`passwordReset` are public but rate-limited. `saveSettings()` restricts to admin roles + `requireReauth()` and validates against an allowlist (`ALLOWED_SETTINGS`-adjacent check) plus email validation. All SQL prepared.

---

### 12. `src/Controllers/FirebaseController.php`

No issues found.

**Notes:** `send()` uses `requireCan('settings.save')`; `subscribe`/`unsubscribe` use `requireUser()`. No SQL. No file operations.

---

### 13. `src/Controllers/OnlineClassController.php`

- **Lines 36–183** (`opencodeChat`) — **HIGH — Missing authorization.** No `AuthMiddleware`/`RoleMiddleware` check anywhere in this POST endpoint. It is a public AI-relay that accepts a user-supplied API key and forwards requests to an allowlisted provider. Any unauthenticated caller can abuse it for outbound AI requests (cost abuse, potential proxy abuse). Although SSRF is mitigated by a strict host allowlist + DNS IP filtering, the lack of auth is the primary defect. Type: Missing auth. Severity: High. Fix: Add `$user = AuthMiddleware::requireUser();` (or a capability check) at the top of `opencodeChat()`.

**Notes:** SSRF hardening is robust (allowlist of hosts, port 443 only, HTTPS only, no userinfo, DNS resolution blocked for private/reserved ranges). Input validated (message count capped at 16, content truncated to 6000 chars, temperature/maxTokens clamped). API key not logged/stored. No SQL. The `preg_replace('#...#i', ...)` at line 174 is valid (strips `think` blocks).

---

### 14. `src/Controllers/HomeworkController.php`

- **Line 35** (`assign`) — Missing input validation. `$dueDate = trim((string) ($body['dueDate'] ?? ''));` is only checked for non-empty; it is never validated as a valid date/datetime format. An invalid date string is stored as-is. Type: Missing validation. Severity: Medium. Fix: Validate `dueDate` with `DateTime::createFromFormat` or `strtotime`.
- **Lines 153–170** (`grade`) — Missing input validation. `$marks = (int) ($body['marksObtained'] ?? 0);` is checked `>= 0` but never capped against the homework's `max_marks`, so a grade can exceed the maximum. Type: Missing validation. Severity: Low. Fix: Fetch the homework's `max_marks` and reject `$marks > $maxMarks`.

**Notes:** Mutating endpoints use `requireStaff()`/`requireUser()`. All SQL prepared. `submit()` prevents duplicate submissions.

---

### 15. `src/Controllers/TimetableController.php`

- **Lines 32–43** (`create`) — Missing input validation. `dayOfWeek`, `startTime`, `endTime` are checked for non-empty but not validated for format (e.g. `startTime`/`endTime` should be `HH:MM`; `dayOfWeek` should be a weekday name). Invalid values are stored as-is. Type: Missing validation. Severity: Low. Fix: Validate `dayOfWeek` against an allowlist and `startTime`/`endTime` with a regex like `/^([01]\d|2[0-3]):[0-5]\d$/`.

**Notes:** `create`/`delete` use `requireStaff()`. `list`/`mySchedule` use `requireUser()`. All SQL prepared. Conflict check on `(class_id, day_of_week, period_number)`. `attachSubjectNames()` catches and logs (ALREADY FIXED).

---

### 16. `src/Controllers/ReferralController.php`

No issues found.

**Notes:** `code`/`status` use `requireUser()`. `validate` is public but rate-limited (by design). `adminList` uses `requireCan('users.list')`. All SQL prepared. Referral code generation uses `random_int()` + uniqueness loop.

---

### 17. `src/Controllers/RevisionController.php`

No issues found.

**Notes:** Mutating endpoints (`toggleMastered`, `bookmark`) use `requireUser()`. All SQL prepared (MySQL/SQLite branching with `ON DUPLICATE KEY` / `ON CONFLICT`). Flashcard extraction reads only file-based chapter data.

---

### 18. `src/Controllers/ProgressController.php`

No issues found.

**Notes:** `index`/`sync` use `requireUser()`. All SQL prepared. `sync()` slices input arrays (`array_slice(..., 0, 200)`) to bound mass updates. `removeBookmarks` iterates with validation.

---

### 19. `src/Controllers/PrivacyController.php`

- **Lines 361–364** — Silent catch (ALREADY FIXED — has logging). `recordAccess()` logs via `RequestLogger::log`. Severity: Low (resolved).

**Notes:** All mutating endpoints use `requireCan`/`requireStaff` + `requireReauth()` where appropriate. All SQL prepared (MySQL/SQLite branching). DSAR request types validated against allowlist. `recordAccess()` is a static helper used by other controllers to audit PII access.

---

### 20. `src/Controllers/SecuritySettingsController.php`

- **Line 274–275** (`saveIncident`) — Dead / unused variable. `$resolvedAt = (...) ? $now : 'NULL';` and `$resolvedAtSql = (...) ? $now : 'resolved_at';` — `$resolvedAt` is unused (the `CASE WHEN` uses `$now` directly); `$resolvedAtSql` is never used. Type: Other (dead code). Severity: Low. Fix: Remove the unused variables.

**Notes:** All mutating endpoints use `requireCan` + `requireReauth()`. All SQL prepared. Secret rotation uses driver-determined SQL expressions (`NOW()`/`datetime('now')`, `DATE_ADD`/`datetime(..., '+90 days')`) — not user-controlled. No issues found for SQL injection, XSS, path traversal.

---

### 21. `src/Controllers/StaffProtectionController.php`

No issues found.

**Notes:** All endpoints use `requireStaff()`. Sessions are scoped to the actor's own `user_id`. MFA secret generated with `random_bytes(16)`. All SQL prepared. `revokeSession()` verifies ownership (`(int) $row['user_id'] !== $userId`). `reauth()` verifies password hash and sets a short-lived session window.

---

### 22. `src/Controllers/AccessReviewController.php`

No issues found.

**Notes:** All mutating endpoints use `requireSuperAdmin()` or `requireCan()`. Role preset application validates preset key and blocks applying to super_admin. All SQL prepared. `seedReviewDecisions()` uses `INSERT IGNORE`/`INSERT OR IGNORE` with bound params.

---

### 23. `src/Controllers/RolesAndSettingsController.php`

- **Lines 1008–1013** (`restoreTheme`) — Dead validation branches. Inside the `foreach ($themeKeys ...)` loop where `$themeKeys = ['default_theme','site_logo','site_favicon','site_title','default_language']`, the code checks `$k === 'invite_base_url'` and `in_array($k, ['EMAIL_FROM','EMAIL_ADMIN_NOTIFY'], true)` — these can never be true since `invite_base_url`, `EMAIL_FROM`, `EMAIL_ADMIN_NOTIFY` are not in `$themeKeys`. Type: Other (dead code). Severity: Low. Fix: Remove the unreachable branches.
- **Line 1029** (`restoreNotesContent`) — Path traversal guard present (`str_contains($file, '..')` + `.json` suffix check) before `writeSafeJson()`. Safe.

**Notes:** All mutating endpoints use `requireCan()` + `requireReauth()`. `saveSettings()`/`importBackup()` validate against `ALLOWED_SETTINGS` allowlist and URL-validate `site_logo`/`site_favicon`/`invite_base_url`. All SQL prepared. `exportBackup()` excludes password hashes and exits after streaming.

---

### 24. `src/Controllers/FeedsController.php`

- **Lines 327–329** (`examCalendar`) — Silent catch, NO logging. `catch (\Throwable) { $exam['daysFromNow'] = null; }` swallows `DateTime` parse errors silently. Type: Silent catch. Severity: Low. Fix: Add `\App\Support\RequestLogger::log([], true, $e->getMessage());`.

**Notes:** All endpoints are public read-only (by design). All file access via `NotesRepository::resolveSafeFilePath()` (realpath-confined). No SQL. `notifications()` decodes HTML entities and filters stale items. `appRelease()` uses GitHub API with fallback and `@`-suppressed file ops.

---

### 25. `src/Controllers/AnalyticsController.php`

- **Lines 102–104** — Silent catch, NO logging. `catch (\Throwable) { $idx = []; }` in `history()` swallows exceptions from `collectQuizPool()` silently. Type: Silent catch. Severity: Medium. Fix: Add `\App\Support\RequestLogger::log([], true, $e->getMessage());`.

**Notes:** `history`/`attemptDetail` use `requireUser()` and enforce ownership (`WHERE user_id = :uid`). `leaderboard` is public but pseudonymous (MD5-based handle, no PII). All SQL prepared.

---

### 26. `src/Controllers/PageController.php`

- **Lines 112–115** (`render`) — **Missing authorization.** When `$activePage === 'admin'`, the controller `require`s `views/admin.php` and exits with no `RoleMiddleware`/`AuthMiddleware` check. Any visitor can render the admin console UI (the underlying API endpoints are separately gated, but the admin page itself is exposed). Type: Missing auth. Severity: Medium. Fix: Add a capability check (e.g. `RoleMiddleware::requireCan('dashboard.view')`) before rendering `admin.php`.
- **Lines 157–159** (`loadSiteSettings`) — Silent catch, NO logging (intentional graceful degradation for fresh installs where `site_settings` may not exist). `catch (\Throwable $e) { // comment }`. Type: Silent catch. Severity: Low. Fix: Add `\App\Support\RequestLogger::log([], true, $e->getMessage());` (optional, since degradation is intentional).

**Notes:** `render()` validates `$page` against an allowlist. `loadSiteSettings()` falls back to defaults. All SQL prepared (or absent). `declare(strict_types=1)`.

---

### 27. `src/Controllers/V1/AdminApiController.php`

No issues found.

**Notes:** `dispatch()` routes by resource/method and returns 405 for disallowed methods. Auth is enforced in individual handlers. `readSiteSettingsMap()` uses `IN (?)` placeholders bound via `execute($keys)` — safe. `upsertSiteSetting()` uses prepared statements. No SQL injection.

---

### 28. `src/Controllers/V1/AdminApiContentTrait.php`

No issues found.

**Notes:** `notes()`/`mcqs()`/`notices()`/`media()` use `requireUser()`. `users()`/`reports()` use `requireCan()`. Pagination bounds `limit` to `MAX_LIMIT = 100`. All SQL prepared. File access via `resolveSafeFilePath()` (confined).

---

### 29. `src/Controllers/V1/AdminApiOperationsTrait.php`

No issues found.

**Notes:** `health()`/`jobs()`/`backupStatus()`/`backupTrigger()` are feature-flag gated (`ff_health_endpoint`, `ff_backup_endpoint` default off). `jobs()`/`backup*` require staff/admin capabilities. `backupTrigger()` uses `escapeshellarg()` + `flock` concurrency guard. All SQL prepared. `check()` wrapper catches exceptions and returns `down` status with detail (intentional, not silent).

---

### 30. `src/Controllers/V1/AdminApiBuilderTrait.php`

No issues found.

**Notes:** `builder_save()`/`builderTemplateSave()` validate layout via `BuilderSchema::validate()` and sanitize via `BuilderSchema::sanitize()`. Optimistic concurrency via `expectedVersion`. Revision history capped at 20. `renderWidget()` escapes all output via `htmlspecialchars` (`$esc` closure) — no XSS. All SQL via `upsertSiteSetting()` (prepared).

---

### 31. `src/Controllers/V1/AdminApiThemePresetsTrait.php`

No issues found.

**Notes:** Presets validated/sanitized/migrated via `ThemePresets`. `themePresetsPublish()` merges tokens with defaults and validates via `ThemeTokens::validate()`. `themePresetsExport()` streams a file download. All SQL via `upsertSiteSetting()`/`DELETE` (prepared).

---

### 32. `src/Controllers/V1/AdminApiThemeTokensTrait.php`

No issues found.

**Notes:** Tokens validated/sanitized via `ThemeTokens`. Idempotency via `IdempotencyHelper`. Custom CSS validated/sanitized via `ThemeCss` (rejects `@import`, `javascript:`, `expression()`, `-moz-binding`, strips `!important`). `promoteCustomCssDraft()` drops unsafe drafts. All SQL via `upsertSiteSetting()`/`DELETE` (prepared).

---

### 33. `src/Controllers/V1/AdminApiContractTrait.php`

No issues found.

**Notes:** `adminAudit()` uses `SharedAuth::requireSharedCan('audit.logs')`. Dynamic SQL fragments are built only from hardcoded strings plus validated `:action`/`:source` params (source checked against allowlist `['php','android','shared']`). `adminAccountLinkCreate()` verifies Firebase ID token via `SharedAuth::verifyFirebaseIdToken()` and never merges identities by email. All SQL prepared.

---

### 34. `src/Controllers/AdminContentImportTrait.php`

- **Lines 233–236** — Silent catch (ALREADY FIXED — has logging). `contentImport()` logs via `RequestLogger::log`. Severity: Low (resolved).

**Notes:** `contentImport()`/`contentImportRollback()`/`contentImportDryRun()`/`contentProvenance()` all use `requireCan('content.import*')`. Rollback snapshot stored outside `public/`. Import validates `snapshotId` with regex `/^import_[A-Za-z0-9_\-]+$/`. `restoreNotesContent()` guards against `..` and non-`.json` files. All SQL prepared.

---

### 35. `src/Controllers/AdminContentQaTrait.php`

No issues found.

**Notes:** `contentBilingualReport()`/`contentMcqQaReport()` use `requireCan()`. `contentMcqQaAction()` validates `mcqId`/`action` and uses `break 2` correctly. All file access via NotesRepository (confined). No SQL.

---

### 36. `src/Controllers/AdminContentSearchTrait.php`

No issues found.

**Notes:** `contentSearch()` uses `requireCan('search.perform')`. `typeFilter` validated against allowlist. All scoring/snippet functions are pure string operations. File access via NotesRepository (confined). No SQL. `search()` is an alias for `contentSearch()`.

---

### 37. `src/Controllers/AdminContentChecksTrait.php`

- **Lines 154–157, 250–252, 526–528** — Already covered under CmsController? No — these are actually in CmsController. For this trait: no silent catches found.

**Notes:** `listChapters()`/`contentChecks()`/`updateChapter()` use `requireCan()`. `updateChapter()` gates `requireReauth()` when `publishStatus` changes. `checksScanHtml()` detects `<script>`, `on*` handlers, `javascript:/data:/vbscript:` URLs. All file access via NotesRepository (confined). No SQL.

---

### 38. `src/Controllers/AdminOperationsTrait.php`

- **Lines 524–526** (`reportedCommunity`) — Silent catch, NO logging. `catch (\Throwable) { $rows = []; }` swallows exceptions from the community reported-messages query silently. Type: Silent catch. Severity: Low. Fix: Add `\App\Support\RequestLogger::log([], true, $e->getMessage());`.

**Notes:** Mutating endpoints (`updateFeed`, `deleteFeedItem`, `saveTeam`, `deleteTeam`, `submitReport`, `resolveReport`, `moderateCommunity`) use `requireCan()`/`requireAuth()` + `requireReauth()` where appropriate. `submitReport()` rate-limited and has 24h deduplication. `mirrorBroadcastNotification()` logs errors (ALREADY FIXED). All SQL prepared.

---

### 39. `src/Controllers/AdminUsersTrait.php`

- **Lines 251–254** — Silent catch (ALREADY FIXED — has logging). `createUser()` logs via `RequestLogger::log`. Severity: Low (resolved).

**Notes:** Mutating endpoints use `requireCan()` + `requireReauth()`. `updateUserRole()` blocks self-demotion of the last super_admin. `toggleUserBan()` prevents self-suspension. `resetUserPassword()` never logs plaintext. `createUser()` validates email/password/role and checks email uniqueness. All SQL prepared.

---

## Cross-Cutting Observations

### SQL Injection — None found
`Database::pdo()` returns a native `PDO` with `PDO::ATTR_EMULATE_PREPARES => false` and `ERRMODE_EXCEPTION`. Every query that incorporates user input uses `prepare()` + `execute([...])` with named or positional placeholders. The only SQL text interpolated into query strings is driver-determined expressions (`NOW()`, `datetime('now')`, `DATE_ADD(...)`, `CURRENT_TIMESTAMP`) which are not user-controlled. `LIKE` clauses use bound `:q` params with `%` concatenated in PHP, not in SQL.

### XSS — None exploitable via controllers
All controller output is JSON via `Http::json()`/`Http::error()` — no direct HTML echo. The only HTML rendering is `PageController::render()` which loads `views/*.php` (views are out of scope for this controller-only audit). Where HTML is stored or rendered, it is sanitized: `CmsController` uses `HtmlSanitizer::sanitize()`; `AdminApiBuilderTrait::renderWidget()` escapes via `htmlspecialchars` (`ENT_QUOTES | ENT_SUBSTITUTE, UTF-8`); `AdminApiThemeTokensTrait` custom CSS is sanitized by `ThemeCss`.

### Path Traversal / LFI — None found
All file operations go through `NotesRepository::resolveSafeFilePath()` / `resolveDataFilePath()`, which:
1. Reject empty paths, `..` segments, and null bytes;
2. Call `realpath()` and verify `str_starts_with($targetReal, $rootReal . DIRECTORY_SEPARATOR)`;
3. Require `is_file()`.

Files with direct path handling (`contentFile`, `restoreNotesContent`, `importSnapshotDir`) also validate suffixes (`.json`) and `..`.

### Missing Authorization — 4 findings (see per-file above)
- `OnlineClassController::opencodeChat()` — no auth (High).
- `CommunityController::telegramMedia()` — no auth (Medium).
- `QuizController::localize()` — no auth (Medium).
- `PageController::render('admin')` — no auth on admin page render (Medium).

### Broken Method Calls — 1 finding (Critical)
- `AdminController::adminExamDelete()` line 408: `PDO::executeStatement()` does not exist.

### Undefined Variable / Array Key — 3 findings
- `AiController::callOpenAiCompatible()` line 354–355 — missing `is_array($data)` guard (Medium).
- `AiController::callGemini()` line 392–393 — missing `is_array($data)` guard (Medium).
- `ProfileController::getProfile()/updateProfile()` line 149 — re-fetch may return `false` (Low).

### Missing Input Validation — 3 findings
- `HomeworkController::assign()` line 35 — `dueDate` not validated as a date (Medium).
- `HomeworkController::grade()` lines 153–170 — `marks` not capped at `max_marks` (Low).
- `TimetableController::create()` lines 32–43 — `dayOfWeek`/`startTime`/`endTime` not format-validated (Low).

### Silent Catches — 10 findings (6 Medium remaining, 4 Low)
Already fixed (have `RequestLogger::log`):
- `AuthController::login()` 141–144
- `AuthController::firebaseLogin()` 524–528
- `AuthController::recordLoginEvent()` 785–788
- `AdminController::overview()` dailyCounts 140–143, studentActivity 162–164 / 183–185
- `CommunityController::ensureDefaultGroups()` 789–792
- `PrivacyController::recordAccess()` 361–364
- `AdminContentImportTrait::contentImport()` 233–236
- `AdminOperationsTrait::mirrorBroadcastNotification()` 593–596
- `AdminUsersTrait::createUser()` 251–254
- `TimetableController::attachSubjectNames()` 179–182
- `FeedsController::syllabusScope()` 378–381

Still empty / no logging:
- `AdminController::overview()` 90–92 (`$noticesCount = 0`) — Medium
- `AdminController::overview()` 115–117 (`$reportedCommunityCount = 0`) — Medium
- `CmsController::saveChapterNotes()` 154–157 — Medium
- `CmsController::chapterAutosave()` 250–252 — Medium
- `CmsController::chapterReview()` 526–528 — Medium
- `AnalyticsController::history()` 102–104 — Medium
- `FeedsController::examCalendar()` 327–329 — Low
- `AdminOperationsTrait::reportedCommunity()` 524–526 — Low
- `PageController::loadSiteSettings()` 157–159 — Low (intentional degradation)
- `ExamsController::computeCountdownStats()` 819–821 — Low (intentional degradation)

### Inconsistent Return Types — None found
Every method declared `: never` terminates via `Http::json()`, `Http::error()`, or `exit`. No method declared `: never` falls through to a normal return. No method declared with a return type returns a mismatched value.

### Deprecated / Removed PHP Functions — None found
Code uses modern PHP 8.1+ features (`match`, arrow functions, `enum`-like constants, `str_contains`/`str_starts_with`/`str_ends_with`, `random_bytes`, `hash_equals`, `password_hash`). No `create_function`, `each`, `ereg`, `split`, `mysql_*`, `mcrypt_*`, `utf8_encode`, `/e` modifier, etc.

---

## Recommendations (Priority Order)

1. **Fix Critical:** Replace `$pdo->executeStatement(...)` in `AdminController::adminExamDelete()` (line 408) with `prepare()->execute()`.
2. **Fix High:** Add `AuthMiddleware::requireUser()` (or appropriate capability) to `OnlineClassController::opencodeChat()`.
3. **Fix Medium missing-auth:** Add auth to `CommunityController::telegramMedia()`, `QuizController::localize()`, and `PageController::render('admin')`.
4. **Fix Medium silent-catches:** Add `RequestLogger::log` to the 6 empty catches listed above.
5. **Fix Medium array-key guards:** Add `is_array($data)` checks in `AiController::callOpenAiCompatible()` and `callGemini()`.
6. **Fix Medium validation:** Validate `dueDate` in `HomeworkController::assign()`.
7. **Fix Low items:** Cap `marks` in `HomeworkController::grade()`; validate `dayOfWeek`/`startTime`/`endTime` in `TimetableController::create()`; handle `false` re-fetch in `ProfileController`; remove dead variables/branches in `SecuritySettingsController` and `RolesAndSettingsController`.

---

**End of report.** No files were modified.