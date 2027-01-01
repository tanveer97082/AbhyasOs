# AbhyasOS PHP — Front Controller / Router Security & Bug Audit

**File audited:** `apps/php/public/index.php` (576 lines)
**Scope:** The front controller / router only. Related files inspected for verification:
`src/Support/Http.php`, `src/Middleware/CorsMiddleware.php`, `src/Middleware/AuthMiddleware.php`,
`src/Middleware/RoleMiddleware.php`, `src/Support/SessionService.php`,
`src/Controllers/NotesController.php`, `src/Support/NotesRepository.php` (`resolveSafeFilePath`),
and every controller referenced by a route (method-existence / auth-guard verification via reflection).

**Verdict:** No Critical data-loss / LFI / CORS-wildcard / production stack-trace leaks were found.
The router is generally well-structured (`match (true)` with exhaustive defaults, `: never` handlers that
`exit`, realpath-confined file serving, allowlist CORS). The genuine issues are **missing authentication
guards on three state-changing quiz routes** (High) and a **maintenance-mode bypass that includes
`/api/admin/*`** (Medium), plus a set of Low hygiene issues.

---

## Severity summary

| Severity | Count | Category |
|----------|-------|----------|
| Critical | 0 | — |
| High | 3 | Missing auth guards on state-changing routes |
| Medium | 1 | Maintenance-mode bypass covers `/api/admin/*` (state-changing admin mutations not blocked during maintenance) |
| Low | 6 | Redundant route alias, dev-only error leakage, wildcard CORS on public endpoints, unsanitized `$_GET['team']` trigger, auth fully delegated to controllers (architectural), guest-state-changing CSRF reliance |

---

## Detailed findings

### 1. Duplicate / unreachable route matches — `/api/reports/mine` vs `/api/reports/my`

**Lines:** 353 and 355
**Category:** Redundancy (not broken / not unreachable)
**Severity:** Low

**Finding:** The user's premise is slightly off. Line 353 binds `GET /api/reports/mine` and line 355 binds `GET /api/reports/my` — they are **different paths**, not an exact duplicate. Both resolve to `(new AdminController())->myReports()` which calls `AuthMiddleware::requireUser()` (verified in `AdminOperationsTrait::myReports`, line 441). Both paths are reachable; neither shadows the other. It is a redundant alias pair, not a dead route.

**Recommended fix:** Keep one canonical path (`/api/reports/mine`) and either 301/404 the other, or document the alias. No security impact.

---

### 2. Route ordering — general-before-specific shadowing

**Lines:** 249–255 (and 157–169 for v1)
**Category:** Logic bug check
**Severity:** None (safe)

**Finding:** Specific routes are correctly ordered before general ones in both `match (true)` blocks:
- `GET /api/content/health` (249) before `GET /api/content/(.+)` catch-all (250).
- `GET /api/exams/([^/]+)/chapter` (254) before `GET /api/exams/([^/]+)` (255), so `/api/exams/math/chapter` matches the specific arm.

No route is shadowed by an earlier general pattern. The `/api/v1/*` block (114) and legacy `/api/*` block (176) are two separate `if`s (not `elseif`), and `/api/v1/x` also matches `str_starts_with($path, '/api/')`. However `AdminApiController::dispatch()` is declared `: never` (always terminates/exits), so `/api/v1/*` paths never leak into the legacy router. No double-processing.

**Recommended fix:** None.

---

### 3. Missing authorization guards on state-changing routes  ★ HIGH ★

**Lines:** QuizController `generate()` 27–30, `generateFromPaper()` 185–188, `localize()` 625–627
**Category:** Security hole (missing auth)
**Severity:** High

**Finding:** The router itself performs **zero** authorization for any route. It only enforces same-origin + session-CSRF (lines 128–136, 196–213); `AuthMiddleware::requireUser()` / `RoleMiddleware::requireCan()/requireStaff()` are **never called in `index.php`** — auth is fully delegated to each controller. Verified via reflection that most state-changing controllers DO guard themselves (AdminController traits, CmsController, SecuritySettingsController, AiController, StaffProtectionController, AccessReviewController, TeamController, ProgressController, HomeworkController, TimetableController, EmailController, etc.).

**Concrete unauthenticated state-changing routes found:**
- `POST /api/quiz/generate` → `QuizController::generate()` uses `AuthMiddleware::optionalUser()` (line 30) — **no `requireUser()`**. Guests can trigger quiz generation (AI/resource consumption + creates quiz state).
- `POST /api/quiz/generate-from-paper` → `QuizController::generateFromPaper()` uses `optionalUser()` (line 188) — same gap.
- `POST /api/quiz/localize` → `QuizController::localize()` (line 625) has **no auth call at all** — only `RateLimitMiddleware::check('quiz_localize', 60)` (line 627). Fully unauthenticated POST endpoint that reads quiz-question pools.

By contrast `POST /api/quiz/submit` correctly calls `requireUser()` (line 352). Also correctly guarded: `submitReport`/`myReports` (`requireUser`, trait lines 352/441), all AdminController mutation traits (`requireCan`), all CmsController/SecuritySettingsController/StaffProtectionController mutations.

**Recommended fix:** Add `AuthMiddleware::requireUser()` (or `requireCan`/`requireStaff` where role-scoped) as the first statement in `QuizController::generate()`, `generateFromPaper()`, and `localize()`. Consider adding router-level auth enforcement for `/api/admin/*` as defense-in-depth so a future route cannot be added unauthenticated by mistake.

---

### 4. Path traversal / LFI / RFI

**4a. `GET /api/content/<path>` → `NotesController::contentFile()`** — **Lines 250 (route), 198–220 (controller), 950–987 (repository)**
**Category:** Path-traversal check
**Severity:** Low (defense adequate)

**Finding:** The route passes `rawurldecode($m[1])` (user-supplied) to `contentFile()`. The controller performs segment-based validation before any filesystem access: rejects empty segments, `..`, null bytes, segments starting with `.` or `_`, and requires a `.json` suffix (198–220). `NotesRepository::resolveSafeFilePath()` then re-validates (rejects `..` / NUL, 952–955) and uses `realpath()` confined to `baseDir` with a `str_starts_with` check (958–964). LFI via `..` traversal is blocked by two layers. No `include`/`require` of user input anywhere.

**Recommended fix:** Defense-in-depth — keep the realpath confinement (already present) and consider an explicit `realpath()` re-check on the final resolved path in the controller as well. No code change required for the audit.

**4b. `GET /uploads/*`** — **Lines 482–522**
**Category:** Path-traversal check
**Severity:** None (safe)

**Finding:** Uses `realpath($uploadDir . DIRECTORY_SEPARATOR . $requested)` and confines with `str_starts_with($target, $uploadDir . DIRECTORY_SEPARATOR)` (485–492). Properly confined; non-files or escapes 404. Safe.

**4c. CLI static-file block** — **Lines 7–21**
**Category:** Path-traversal check
**Severity:** None (safe)

**Finding:** `realpath`-based confinement with `str_starts_with($realFile, $realPublic . DIRECTORY_SEPARATOR)` before `return false`. Safe.

**4d. `/privacy` page** — **Line 547**
**Category:** LFI check
**Severity:** None (safe)

**Finding:** Hardcoded `dirname(__DIR__) . '/public/privacy-policy.html'` — no user input. Safe.

---

### 5. Missing CSRF protection on mutations

**Lines:** 128–136 (`/api/v1/*`), 196–213 (`/api/*`)
**Category:** Security check
**Severity:** Low / none

**Finding:** Both API blocks enforce CSRF globally for all non-GET methods:
- `verifyOriginForMutation()` always (same-origin via Origin/Referer).
- `verifyCsrfForMutation()` when `SessionService::userId() > 0` (except exempt auth paths: login/register/firebase/mfa/password-reset/claim-admin, lines 200–208).

Authenticated state-changing mutations are CSRF-protected at the router level. **No authenticated mutation lacks `verifyCsrfForMutation()`.**

Residual caveat: guest state-changing endpoints (quiz `localize`/`generate`, referral `validate`, email `contact`) only get the origin check — no CSRF token, because guests have no session cookie. `verifyOriginForMutation()` returns `true` for non-browser clients that omit both Origin and Referer (SessionService lines 230–232). This is not a hole given the guest model, but it means those unauthenticated endpoints rely solely on the origin header — another reason to authenticate them first (see Finding 3).

**Recommended fix:** None required for CSRF specifically; resolve by applying `requireUser()` to the unauthenticated state-changing quiz routes (Finding 3).

---

### 6. Error handling that leaks stack traces / sensitive info

**Lines:** 82–92 (`set_exception_handler`)
**Category:** Info-leak check
**Severity:** Low (dev-only)

**Finding:** In production (`APP_ENV === 'production'`, the default), the handler returns a **generic** `'Internal server error.'` — `$e->getMessage()` is **not** echoed or included in the JSON payload (lines 84, 90). `$e->getMessage()` is only surfaced when `APP_ENV` is non-production (dev). `Http::json`/`Http::error` are `: never` and call `exit`, so there is no double-response or header corruption for API errors.

**Recommended fix:** None for production. Ensure `APP_ENV=production` in deployment; if it is ever set to a dev value in production, exception messages (which may contain SQL/file details) would leak to clients.

---

### 7. Maintenance mode bypass correctness

**Lines:** 138–152 (`/api/v1/*`), 219–233 (`/api/*`)
**Category:** Logic / security
**Severity:** Medium

**Finding:** The maintenance check (`site_settings.maintenance_mode === '1'`) is correctly applied to all non-bypass routes within both API blocks, and the DB-query failure is safely swallowed (fresh-install table-missing case).

**Issue:** The legacy `/api/*` bypass list (219–223) includes `str_starts_with($path, '/api/admin/')`. Therefore **during maintenance, ALL admin routes remain reachable — including state-changing mutations** (`/api/admin/users/ban`, `/api/admin/exams` POST/PUT/DELETE, `/api/admin/settings`, `/api/admin/security/*`, backup import, role save/delete, etc.). Maintenance mode does not block admin mutations. The v1 bypass (138–141) correctly covers only health/version/auth, so `/api/v1` mutations are blocked during maintenance.

Also, maintenance mode does **not** apply to page routes or `/uploads` (frontend stays up during API-only maintenance) — confirm whether that is intended.

**Recommended fix:** Decide if admin mutations should be blocked during maintenance. If maintenance should freeze all writes, remove `/api/admin/*` from the legacy bypass list (line 222) and instead add a narrow admin-emergency bypass only if required. Document the frontend-stays-up behavior if intentional.

---

### 8. CORS headers — `Access-Control-Allow-Origin: *`

**Lines:** 223 (`NotesController::contentFile`), 751 (`ExamsController::sendPublicCorsHeaders`)
**Category:** Security check
**Severity:** Low

**Finding:** `CorsMiddleware::handle()` (used by `/api/*` and `/api/v1/*`) uses an allowlist + dynamic same-origin reflection and explicitly rejects `*` (line 46: `if ($trimmed !== '' && $trimmed !== '*')`). It never emits `Access-Control-Allow-Origin: *`. Safe.

However, two public read-only endpoints emit an unconditional wildcard themselves:
- `NotesController::contentFile()` line 223: `header('Access-Control-Allow-Origin: *')` on `GET /api/content/<path>` (public JSON, no credentials).
- `ExamsController::sendPublicCorsHeaders()` line 751: `header('Access-Control-Allow-Origin: *')` on public meta/tags-style endpoints.

These are public, credential-free endpoints, so the wildcard is low-risk, but it overrides the allowlist middleware and would be a problem if either endpoint ever becomes authenticated.

**Recommended fix:** Replace the wildcard with the same allowlist/same-origin reflection used by `CorsMiddleware`, or at minimum gate it behind `!isset($_COOKIE[session])` / no-credential verification. Low priority.

---

### 9. `match()` expression exhaustiveness — silent fall-through

**Lines:** 157–169 (`/api/v1/*`), 235–476 (`/api/*`), 530–576 (pages)
**Category:** Logic check
**Severity:** None (safe)

**Finding:** Both API `match (true)` blocks have a `default => Http::error('API endpoint not found.', 404)` arm (168, 475), so every `(method, path)` combination is handled — no `UnhandledMatchError` and no silent fall-through. Every route arm resolves to a `: never` controller method ending in `Http::json()`/`Http::error()` (which `exit`), so execution never continues past a matched arm into the `/uploads` block or page routing. Page routing (530–576) also has a `default => $pages->render('dashboard')`.

**Recommended fix:** None.

---

### 10. `$_REQUEST` / `$_GET` / `$_POST` without validation or sanitization

**Lines:** 95–96, 123, 233, 526 (router)
**Category:** Input-validation check
**Severity:** Low

**Finding:** No `$_REQUEST` usage anywhere in the router.
- `$_SERVER['REQUEST_URI']` (95–96) is parsed via `parse_url` and trimmed — safe for routing.
- `$_POST['_method']` (123) is validated (`is_string` + `trim`) before use.
- `$_GET['chapter']` in `contentFile` (233, via controller) is cast to `(int)` — safe.
- `$_GET['team']` (526) is checked for non-empty but its value is **not** used — `?team=anything` on `/` just renders the team page. Sloppy, but not an LFI (value never reaches `render()` as data).
- Controller-side: `$_GET['status']`, `$_GET['lang']`, etc. are validated/sanitized in their controllers.

**Recommended fix:** Remove or sanitize the unused `$_GET['team']` value at line 526 (it acts only as a boolean trigger). No other router-level input-validation issue.

---

### Controller method existence (typo check)

**Verified via reflection across all 190 route → controller bindings:** **Every referenced controller method exists. Zero typos.** Note one clarification: `GET /api/admin/telegram/status` (line 376) correctly calls `CommunityController::telegramStatus()` (exists at `CommunityController.php:733`) — **not** `AdminController::telegramStatus()` (which does not exist and is not called).

---

## Things verified safe (positive confirmations)

- `Http::json()` / `Http::error()` are `: never` and `exit` → no route-arm fall-through, no double responses.
- `set_exception_handler` genericizes messages in production → no stack-trace leakage.
- `CorsMiddleware` rejects `*`; uses allowlist + same-origin + `Vary: Origin`.
- `/uploads/` and CLI static serving use `realpath()` + `str_starts_with` confinement.
- `NotesController::contentFile` + `resolveSafeFilePath` double-defend against `..`/NUL/dotfile traversal and require `.json`.
- `submitReport()` / `myReports()` both call `requireUser()` (verified).
- All state-changing admin mutations in traits/controllers call `requireCan`/`requireStaff`/`requireSuperAdmin` (verified via grep).
- Route ordering puts specific patterns before general catches in both match blocks.

---

## Recommended priority order for fixes

1. **(High)** Add `AuthMiddleware::requireUser()` to `QuizController::generate()`, `generateFromPaper()`, and `localize()`.
2. **(Medium)** Review the maintenance-mode bypass: remove `/api/admin/*` from the legacy bypass list (line 222) if admin writes should be blocked during maintenance.
3. **(Low)** Replace the wildcard `Access-Control-Allow-Origin: *` in `NotesController::contentFile()` (223) and `ExamsController::sendPublicCorsHeaders()` (751) with the allowlist/same-origin reflection.
4. **(Low)** Sanitize/remove the unused `$_GET['team']` trigger at line 526.
5. **(Low)** Keep `APP_ENV=production` in deployments to avoid dev-mode exception-message leakage.
