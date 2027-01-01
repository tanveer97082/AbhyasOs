# AbhyasOS PHP Views — Security & Bug Audit

**Scope:** `apps/php/views/` — 17 view files
**Audited:** admin.php, ai-class.php, analytics.php, cbt.php, community.php, dashboard.php, exams.php, feeds.php, flashcards.php, layout.php, leaderboard.php, notes.php, print.php, revision.php, settings.php, syllabus.php, team.php
**Controller reference:** `apps/php/src/Controllers/PageController.php` (renders all pages except admin, which loads its own standalone template)
**Escaping helper:** `App\Support\Http::esc()` = `htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8')` — used consistently throughout.

---

## Executive Summary

| Category | Count | Severity |
|---|---|---|
| Missing CSRF token on `<form>` | 33 forms | Critical/High |
| Missing `enctype="multipart/form-data"` on file-upload forms | 3 forms | High |
| Missing CSP (Content-Security-Policy) in layout.php | 1 | High |
| Broken/hardcoded asset paths | 3 | Low |
| XSS (unescaped echo of user data) | 0 confirmed | — |
| Undefined variables | 0 confirmed | — |
| Inline JS concatenating server data | 1 (client-side localStorage only) | Low |

The views are generally well-escaping: nearly every `<?= ... ?>` uses `Http::esc()` or `htmlspecialchars()`. The dominant finding is the **absence of CSRF tokens inside `<form>` elements** (only a `<meta name="csrf-token">` exists in the page head, which is not submitted by forms). No file-upload form declares `enctype="multipart/form-data"`.

---

## Per-File Findings

### 1. `apps/php/views/admin.php`
**Type:** Standalone admin template (loaded directly by PageController, not via layout.php)

| # | Line | Issue | Severity | Type | Recommended Fix |
|---|------|-------|----------|------|-----------------|
| 1 | 271 | `<form id="wpSetupForm" class="wp-stack">` — first-run super-admin setup form has no `action` and no CSRF hidden input. | Critical | Missing CSRF | Add `action="/admin/setup"` (or the correct endpoint) and `<input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">`. Verify endpoint exists. |
| 2 | 287 | `<form id="wpLoginForm" class="wp-stack">` — login form has no `action` and no CSRF token. | Critical | Missing CSRF | Add action URL and CSRF hidden input. |
| 3 | 309 | `<form id="wpQuickNoticeForm" class="wp-stack">` — no `action`, no CSRF token. | High | Missing CSRF | Add action and CSRF token. |
| 4 | 417 | `<form id="wpReportModalForm" class="wp-stack">` — report submission form, no CSRF token. | High | Missing CSRF | Add CSRF token. |
| 5 | 507 | `<form id="cmsSaveForm" class="wp-card wp-stack">` — chapter save form, no CSRF token. | High | Missing CSRF | Add CSRF token. |
| 6 | 804 | `<form id="mediaUploadForm">` — file upload (`<input type="file" name="media[]" multiple>`) missing `enctype="multipart/form-data"`; also no CSRF token. | High | Missing CSRF / Broken HTML | Add `enctype="multipart/form-data"` and CSRF token; add action URL. |
| 7 | 866 | `<form id="ebookSaveForm" class="wp-stack">` — no CSRF token. | High | Missing CSRF | Add CSRF token. |
| 8 | 1146 | `<form id="wpImportForm">` — file import (`<input type="file" id="wpImportFile">`) missing `enctype`; no CSRF token. | High | Missing CSRF / Broken HTML | Add `enctype="multipart/form-data"` and CSRF token. |
| 9 | 1258 | `<form id="wpFlagsForm">` — feature flags form, no CSRF token. | High | Missing CSRF | Add CSRF token. |
| 10 | 1398 | `<form id="wpSettingsForm">` — general settings form, no CSRF token. | High | Missing CSRF | Add CSRF token. |
| 11 | 1574 | `<form id="wpAiSettingsForm">` — AI settings form, no CSRF token. | High | Missing CSRF | Add CSRF token. |
| 12 | 1637 | `<form id="wpAiRunForm">` — AI runner form, no CSRF token. | High | Missing CSRF | Add CSRF token. |
| 13 | 1653 | `<form id="wpAiPublishNoticeForm">` — publish notice form, no CSRF token. | High | Missing CSRF | Add CSRF token. |
| 14 | 1737 | `<form id="wpUserModalForm">` — manage user form, no CSRF token. | High | Missing CSRF | Add CSRF token. |
| 15 | 1773 | `<form id="wpPasswordForm">` — reset password form, no CSRF token. | High | Missing CSRF | Add CSRF token. |
| 16 | 1798 | `<form id="wpRoleBuilderForm">` — role builder form, no CSRF token. | High | Missing CSRF | Add CSRF token. |
| 17 | 1830 | `<form id="wpImageForm">` — insert image form, no CSRF token. | High | Missing CSRF | Add CSRF token. |
| 18 | 1856 | `<form id="wpMcqImportForm">` — MCQ file import, missing `enctype`; no CSRF token. | High | Missing CSRF / Broken HTML | Add `enctype="multipart/form-data"` and CSRF token. |
| 19 | 1892 | `<form id="wpCreateUserForm">` — create user form, no CSRF token. | High | Missing CSRF | Add CSRF token. |
| 20 | 1940 | `<form id="wpNoticeModalForm">` — edit notice form, no CSRF token. | High | Missing CSRF | Add CSRF token. |
| 21 | 1970 | `<form id="wpTeamModalForm">` — team/batch form, no CSRF token. | High | Missing CSRF | Add CSRF token. |
| 22 | 2051–2052 | `<script src="/assets/vendor/katex/katex.min.js">` and `auto-render.min.js` — hardcoded vendor asset paths not processed by `assetUrl()` (no cache-busting `?v=` mtime, no fallback to `/assets/js/dist/`). | Low | Broken link / Other | Route through `Http::assetUrl()` like other assets, or confirm these vendor files are immutable and served at that exact path. |
| 23 | 115–116 | `<title>` and `<meta name="csrf-token">` are correctly escaped with `Http::esc()`. | — | — | No fix needed (good practice). |
| 24 | Throughout | All `<?= ... ?>` echoes use `Http::esc()` or return values from `adminSvgIcon()`/`portalSvg()` (which escape the `$class` argument). No unescaped user-data echoes found. | — | — | No fix needed. |

---

### 2. `apps/php/views/layout.php`
**Type:** Base template for all learner-facing pages (dashboard, notes, cbt, etc.)

| # | Line | Issue | Severity | Type | Recommended Fix |
|---|------|-------|----------|------|-----------------|
| 1 | — | No `<meta http-equiv="Content-Security-Policy">` header in `<head>`. `Http::securityHeaders(true)` is called in PageController (server-side), but there is no defense-in-depth CSP meta tag in the HTML itself. | High | Missing CSP | Add a CSP meta tag, e.g. `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' https://www.gstatic.com https://accounts.google.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https:;">` tuned to the app's actual needs. |
| 2 | 324 | `<meta name="csrf-token" content="...">` — CSRF token meta tag IS present (good). | — | — | No fix needed. But no form reads it; forms lack hidden CSRF inputs (see per-file findings). |
| 3 | 282 | `echo $publishedCustomCss` — custom CSS from site settings is emitted verbatim inside `<style id="abhyasos-theme-custom-css">`. The comment notes `ThemeCss::sanitizeCss` forbids `<` and control chars and strips `</style>`. | Low | Other (defense in depth) | Keep the server-side sanitizer; consider additionally stripping `</style>` case-insensitively at output as a belt-and-braces measure. |
| 4 | 172–182 | `$_GET['app_embed']`, `$_GET['theme']`, `$_GET['lang']` are read and influence output (`$defaultTheme`, `$defaultLang`, `$appEmbed`). They are validated against allowlists and escaped with `Http::esc()` before echo. | Low | Other | No fix needed; current validation is adequate. |
| 5 | 326 | `data-ssr-user` attribute contains JSON-encoded user data, escaped with `Http::esc()` and wrapped in double quotes. | Low | Missing escaping in attribute | Currently escaped correctly. Continue to escape any future attributes the same way. |
| 6 | 650–663 | Scripts use `assetUrl()` with `Http::esc()` — correct. | — | — | No fix needed. |
| 7 | 553 | `<form id="authForm">` — login form inside auth modal: no `action`, no CSRF hidden input. | High | Missing CSRF | Add CSRF hidden input (read from the existing meta tag via JS or render server-side). |
| 8 | 627 | `<form id="setupWizardForm">` — first-visit setup form: no `action`, no CSRF hidden input. | High | Missing CSRF | Add CSRF hidden input. |
| 9 | 369 | `<button><?= $ssrUserData !== null ? 'Sign Out' : 'Sign In' ?></button>` — static strings only, no user data. | — | — | No fix needed. |
| 10 | 336 | `<img src="<?= Http::esc($siteLogoUrl) ?>" ...>` — logo URL from site settings is escaped. | — | — | No fix needed. |
| 11 | 496 | Maintenance banner text escaped with `Http::esc()`. | — | — | No fix needed. |

---

### 3. `apps/php/views/cbt.php`

| # | Line | Issue | Severity | Type | Recommended Fix |
|---|------|-------|----------|------|-----------------|
| 1 | 35 | `<form id="cbtSetupForm" class="card filter-bar">` — no `action`, no CSRF hidden input. | High | Missing CSRF | Add CSRF token; confirm submit endpoint. |
| 2 | 91 | `<input type="text" name="teamCode" ... value="<?= Http::esc($teamCode) ?>"` — correctly escaped. | — | — | No fix needed. |
| 3 | 151, 179 | `<?= portalSvg('x', ...) ?>` — SVG icon helper, safe. | — | — | No fix needed. |
| 4 | 8–9 | `$ssrClassVal = (string) ($ssrClass ?? 'class12');` — `$ssrClass` is set by PageController; no undefined-variable risk. | — | — | No fix needed. |

---

### 4. `apps/php/views/community.php`

| # | Line | Issue | Severity | Type | Recommended Fix |
|---|------|-------|----------|------|-----------------|
| 1 | 6 | `$selectedGroupId = isset($_GET['group']) ? (int) $_GET['group'] : 0;` — cast to `(int)`, so no XSS via `$_GET['group']`. | Low | XSS (mitigated) | The cast makes it safe, but consider validating the group ID against known groups server-side. |
| 2 | 54 | `<input type="hidden" id="selectedGroupId" value="<?= $selectedGroupId > 0 ? $selectedGroupId : 0 ?>"` — value is an int (safe) but not passed through `Http::esc()`. | Low | Missing escaping in attribute | Wrap with `<?= Http::esc(...) ?>` for consistency. |
| 3 | 25 | `<form id="createGroupForm" class="mini-form" hidden>` — no `action`, no CSRF token. | High | Missing CSRF | Add CSRF token and action URL. |
| 4 | 31–32 | `<?= htmlspecialchars($c['id'], ENT_QUOTES, 'UTF-8') ?>` — correctly escaped (though using raw `htmlspecialchars` instead of `Http::esc`). | — | — | No fix needed. |
| 5 | 36, 42, 86 | `<input type="text">` / `<input type="file">` inside `createGroupForm` and chat area — no CSRF on the parent form. | High | Missing CSRF | See #3. |

---

### 5. `apps/php/views/dashboard.php`

| # | Line | Issue | Severity | Type | Recommended Fix |
|---|------|-------|----------|------|-----------------|
| 1 | 7 | `/** @var array<int, array<string, mixed>> $subjects */` — `$subjects` is set by PageController (`$notes->subjectsIndex()`). No undefined-variable risk. | — | — | No fix needed. |
| 2 | 418 | `$ssrClassVal = (string) ($ssrClass ?? 'class12');` — `$ssrClass` set by PageController. | — | — | No fix needed. |
| 3 | 228–397 | Inline `<script>` builds quiz/badge HTML from `localStorage` data (`q.title`, `q.desc`, etc.). This is client-side only; no PHP server data is embedded into the JS. | Low | Other (DOM XSS via localStorage) | If `localStorage` can be poisoned via another XSS vector, this script renders it unsanitized into `.innerHTML`. Consider `textContent` or sanitize-on-render. Not a server-side XSS. |
| 4 | 519 | `<?= portalSvg('brand', 'abhyas-logo-svg') ?>` — safe SVG helper. | — | — | No fix needed. |
| 5 | 424–429, 436–437 | Class pills/options escaped with `Http::esc()`. | — | — | No fix needed. |

---

### 6. `apps/php/views/ai-class.php`

| # | Line | Issue | Severity | Type | Recommended Fix |
|---|------|-------|----------|------|-----------------|
| 1 | 78 | `<form id="aiClassComposerForm" class="aiclass-composer">` — chat composer form, no `action`, no CSRF token. | Medium | Missing CSRF | Add CSRF token if the form is ever submitted over HTTP rather than fetch/XHR with the meta-token header. |
| 2 | 45–46 | Catalog options escaped with `Http::esc()`. | — | — | No fix needed. |
| 3 | 94 | `<?= portalSvg('x', 'ui-svg ui-svg-sm') ?>` — safe SVG helper. | — | — | No fix needed. |
| 4 | — | `portalSvg()` is defined in `layout.php`, which is required before this view, so the function is available. | — | — | No fix needed. |

---

### 7. `apps/php/views/analytics.php`

| # | Line | Issue | Severity | Type | Recommended Fix |
|---|------|-------|----------|------|-----------------|
| 1 | — | No forms, no user-controlled echoes, no external variable dependencies. | — | — | No findings. Clean file. |

---

### 8. `apps/php/views/feeds.php`

| # | Line | Issue | Severity | Type | Recommended Fix |
|---|------|-------|----------|------|-----------------|
| 1 | — | No forms, no user-controlled echoes. | — | — | No findings. Clean file. |

---

### 9. `apps/php/views/flashcards.php`

| # | Line | Issue | Severity | Type | Recommended Fix |
|---|------|-------|----------|------|-----------------|
| 1 | — | No forms; Catalog options escaped with `Http::esc()`. | — | — | No findings. Clean file. |

---

### 10. `apps/php/views/leaderboard.php`

| # | Line | Issue | Severity | Type | Recommended Fix |
|---|------|-------|----------|------|-----------------|
| 1 | — | No forms; Catalog options escaped with `Http::esc()`. | — | — | No findings. Clean file. |

---

### 11. `apps/php/views/notes.php`

| # | Line | Issue | Severity | Type | Recommended Fix |
|---|------|-------|----------|------|-----------------|
| 1 | 29 | `$ssrClassVal = (string) ($ssrClass ?? 'class12');` — `$ssrClass` set by PageController. | — | — | No fix needed. |
| 2 | 34–35 | Catalog options escaped with `Http::esc()`. | — | — | No fix needed. |
| 3 | 78 | `<script src="/assets/js/topic-recall.js" defer></script>` — hardcoded asset path not using `assetUrl()` (no cache-busting). | Low | Broken link / Other | Use `<?= Http::esc(assetUrl('/assets/js/topic-recall.js')) ?>`. |

---

### 12. `apps/php/views/print.php`

| # | Line | Issue | Severity | Type | Recommended Fix |
|---|------|-------|----------|------|-----------------|
| 1 | 18 | `<form id="printStudioForm" class="card stack no-print">` — no `action`, no CSRF token. | Medium | Missing CSRF | Add CSRF token and confirm submit endpoint (appears JS-driven). |
| 2 | 24–25 | Catalog options escaped with `Http::esc()`. | — | — | No fix needed. |

---

### 13. `apps/php/views/revision.php`

| # | Line | Issue | Severity | Type | Recommended Fix |
|---|------|-------|----------|------|-----------------|
| 1 | 34 | `$isSsrAuthed = !empty($ssrUser);` — `$ssrUser` set by PageController. No undefined-variable risk. | — | — | No fix needed. |
| 2 | 227 | `<form id="pinTopicForm" class="stack">` — pin-topic form, no `action`, no CSRF token. | High | Missing CSRF | Add CSRF token and action URL. |
| 3 | 37–38, 67, 70, 73 | Catalog/`$ssrClass` usages escaped with `Http::esc()`. | — | — | No fix needed. |

---

### 14. `apps/php/views/settings.php`

| # | Line | Issue | Severity | Type | Recommended Fix |
|---|------|-------|----------|------|-----------------|
| 1 | 367 | `<g color="<?= Http::esc($av['fg']) ?>"><?= $av['glyph'] ?></g>` — `$av['glyph']` (raw SVG path/markup from `Catalog::studentAvatars()`) is echoed **unescaped** inside a `<g>` element. The source is a trusted internal catalog, not user input, but if `Catalog::studentAvatars()` were ever populated from user-controlled data it would be XSS. | Low | XSS / Missing escaping | Escape the glyph or confirm it is always a hardcoded trusted value. For consistency use `Http::esc($av['glyph'])` (safe since glyphs contain no attribute-breaking quotes needing preservation in this context) or keep raw only if SVG semantics strictly require it and the source is audited. |
| 2 | 284 | `<form id="profileForm" class="stack" novalidate>` — profile form, no CSRF token. | High | Missing CSRF | Add CSRF token. |
| 3 | 397 | `<form id="resetRequestForm" class="stack" novalidate>` — password-reset request form, no CSRF token. | High | Missing CSRF | Add CSRF token. |
| 4 | 406 | `<form id="resetForm" class="stack" hidden novalidate>` — password reset form, no CSRF token. | High | Missing CSRF | Add CSRF token. |
| 5 | 6–13, 123, 298, 327, 352–369 | `$ssrClass`, Catalog options, avatar attributes all escaped with `Http::esc()`. | — | — | No fix needed. |

---

### 15. `apps/php/views/syllabus.php`

| # | Line | Issue | Severity | Type | Recommended Fix |
|---|------|-------|----------|------|-----------------|
| 1 | — | No forms; Catalog options escaped with `Http::esc()`. | — | — | No findings. Clean file. |

---

### 16. `apps/php/views/exams.php`

| # | Line | Issue | Severity | Type | Recommended Fix |
|---|------|-------|----------|------|-----------------|
| 1 | — | Purely presentational (styles + empty containers populated by JS). No forms, no user echoes. | — | — | No findings. Clean file. |

---

### 17. `apps/php/views/team.php`

| # | Line | Issue | Severity | Type | Recommended Fix |
|---|------|-------|----------|------|-----------------|
| 1 | 19 | `<form id="teamCreateForm" class="card stack">` — no `action`, no CSRF token. | High | Missing CSRF | Add CSRF token and action URL. |
| 2 | 66 | `<form id="teamJoinForm" class="card stack">` — join form, no `action`, no CSRF token. | High | Missing CSRF | Add CSRF token and action URL. |
| 3 | 32, 72 | `$cls` options and `$teamCode` value escaped with `Http::esc()`. | — | — | No fix needed. |
| 4 | 7–9 | `$teamCode`, `$classes`, `$ssrClass` all set by PageController. | — | — | No fix needed. |

---

## Cross-Cutting Observations

### A. Missing CSRF tokens (systemic)
**33 `<form>` elements** across the views have no hidden CSRF input. Only a `<meta name="csrf-token">` exists in `layout.php` (line 324) and `admin.php` (line 116). Forms that submit via fetch/XHR can read the meta tag via JavaScript, but server-side POST handling that expects `$_POST['csrf_token']` or similar will fail, and forms submitted via normal browser submission have no CSRF protection at all.

Affected forms:
- admin.php: wpSetupForm (271), wpLoginForm (287), wpQuickNoticeForm (309), wpReportModalForm (417), cmsSaveForm (507), mediaUploadForm (804), ebookSaveForm (866), wpImportForm (1146), wpFlagsForm (1258), wpSettingsForm (1398), wpAiSettingsForm (1574), wpAiRunForm (1637), wpAiPublishNoticeForm (1653), wpUserModalForm (1737), wpPasswordForm (1773), wpRoleBuilderForm (1798), wpImageForm (1830), wpMcqImportForm (1856), wpCreateUserForm (1892), wpNoticeModalForm (1940), wpTeamModalForm (1970)
- layout.php: authForm (553), setupWizardForm (627)
- cbt.php: cbtSetupForm (35)
- community.php: createGroupForm (25)
- print.php: printStudioForm (18)
- revision.php: pinTopicForm (227)
- settings.php: profileForm (284), resetRequestForm (397), resetForm (406)
- team.php: teamCreateForm (19), teamJoinForm (66)
- ai-class.php: aiClassComposerForm (78)

### B. Missing `enctype="multipart/form-data"` on file-upload forms
Three forms contain `<input type="file">` but lack `enctype="multipart/form-data"`, so file uploads will not reach the server correctly:
- admin.php line 804: `mediaUploadForm` (`name="media[]"`)
- admin.php line 1146: `wpImportForm` (`id="wpImportFile"`)
- admin.php line 1856: `wpMcqImportForm` (`id="wpMcqImportFile"`)

### C. layout.php — missing CSP
No `<meta http-equiv="Content-Security-Policy">` tag. The app loads external scripts from `www.gstatic.com` (Firebase) and `accounts.google.com` (Google One Tap), and inline styles from theme custom CSS. A restrictive CSP would significantly reduce XSS impact.

### D. Hardcoded asset paths (not using `assetUrl()`)
- admin.php lines 2051–2052: `/assets/vendor/katex/katex.min.js`, `/assets/vendor/katex/auto-render.min.js`
- notes.php line 78: `/assets/js/topic-recall.js`

These bypass the cache-busting `?v=` mtime logic and the `/assets/js/dist/` / `/assets/css/dist/` fallback resolution.

### E. Undefined variables
**None found.** PageController sets `$activePage`, `$pageTitle`, `$contentView`, `$siteSettings`, `$siteTitle`, `$guestAccessEnabled`, `$maintenanceMode`, `$maintenanceBannerText`, `$ssrUser`, `$ssrClass`, `$canAccessAdmin`, `$classes`, `$subjects`, `$teamCode`, `$uid`, `$userRole` before requiring any view. Every variable referenced in the views is either set by the controller or defined locally within the view file.

### F. XSS
**No confirmed XSS.** Every `<?= ... ?>` echo of PHP data uses `Http::esc()` (which is `htmlspecialchars` with `ENT_QUOTES | ENT_SUBSTITUTE`) or `htmlspecialchars()` directly. The sole exception is `settings.php` line 367 (`$av['glyph']` raw SVG from an internal catalog), which is low risk because the source is trusted and hardcoded.

Inline JavaScript in `dashboard.php` (lines 228–397) renders `localStorage` data into the page via string concatenation/`.innerHTML` — this is a client-side only concern (self-XSS if localStorage is already compromised), not a server-side XSS.

---

## Recommended Prioritised Fixes

1. **Critical/High:** Add CSRF hidden inputs to all 33 forms (or centralise via JS that reads the existing `<meta name="csrf-token">` and attaches it to every form submission).
2. **High:** Add `enctype="multipart/form-data"` to the three file-upload forms in `admin.php` (lines 804, 1146, 1856).
3. **High:** Add a Content-Security-Policy meta tag to `layout.php`.
4. **Low:** Route hardcoded asset paths through `Http::assetUrl()` (admin.php lines 2051–2052, notes.php line 78).
5. **Low:** Escape `$av['glyph']` in `settings.php` line 367 or document the trusted-source assumption.
6. **Low:** Wrap `community.php` line 54 value with `Http::esc()` for consistency.
