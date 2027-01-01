# AbhyasOS PHP Frontend HTML Audit

**Scope:** 17 view files under `apps/php/views/` plus `apps/php/public/manifest.webmanifest` and `apps/php/public/sw.js`.
**Files audited:** admin.php, ai-class.php, analytics.php, cbt.php, community.php, dashboard.php, exams.php, feeds.php, flashcards.php, layout.php, leaderboard.php, notes.php, print.php, revision.php, settings.php, syllabus.php, team.php
**Constraint:** Read-only audit. No code was modified.

---

## Summary

| Category | Issues found | Severity distribution |
|---|---|---|
| Broken HTML | 2 (16 self-closing non-void tags) | Medium |
| Missing attributes | 4 | Medium / Low |
| Broken links | 0 | — |
| Form issues | 33 forms × 2 missing attributes | High |
| Template variables | 3 | High / Medium / Low |
| Duplicate IDs | 0 | — |
| RTL / lang / dir | 2 | High |
| Meta tags | 1 | Medium |
| Script/link ordering | 0 | — |
| Manifest / PWA | 3 | Critical / High / Low |

**Top critical findings:**
1. `sw.js` exists but is **never registered** in any template (no `navigator.serviceWorker.register`).
2. All **33 forms** are missing both `method` and `action` (they default to GET; CSRF tokens are present on all 33, so that prior gap is closed).
3. `layout.php` (the shell for all learner pages) has **no `dir` attribute**, and `admin.php` hardcodes `dir="ltr"` — Urdu RTL is never conditionally applied.
4. `admin.php` is a standalone HTML page but omits `<link rel="manifest">` and `<meta name="description">`.

---

## 1. Broken HTML

| # | File | Line | Severity | Description | Recommended fix |
|---|------|------|----------|-------------|-----------------|
| 1 | `apps/php/views/ai-class.php` | 118–125 | Medium | Eight `<option>` elements inside datalist `ocModelSuggestions` are self-closed (`<option value="..." />`). `<option>` is not a void element; self-closing is invalid HTML (browsers recover, but it breaks strict parsing and tooling). | Change `<option value="..." />` to `<option value="..."></option>` |
| 2 | `apps/php/views/settings.php` | 193–200 | Medium | Same: eight `<option>` elements inside datalist `webOcModelsList` are self-closed. | Change `<option value="..." />` to `<option value="..."></option>` |

No unclosed/mismatched tags were found elsewhere. All `<img>`, `<input>`, `<hr>`, `<br>` are void elements used correctly.

---

## 2. Missing attributes

| # | File | Line | Severity | Description | Recommended fix |
|---|------|------|----------|-------------|-----------------|
| 3 | `apps/php/views/layout.php` | 337 | Medium | `<img src=... alt="" ...>` — the site logo image has an empty `alt`. If decorative it should be `aria-hidden`; if meaningful it needs descriptive alt text. | Add meaningful `alt="AbhyasOS"` or `alt=""` + `aria-hidden="true"` if purely decorative |
| 4 | `apps/php/views/community.php` | 31 | Low | `<select id="newGroupClass" aria-label="Class">` inside `createGroupForm` has no `name` attribute, so the value is never submitted with the form. | Add `name="class"` |
| 5 | `apps/php/views/community.php` | 38 | Low | `<input type="text" id="newGroupSubject" ...>` inside `createGroupForm` has no `name` attribute. | Add `name="subject"` |
| 6 | `apps/php/views/community.php` | 39 | Low | `<select id="newGroupTier" aria-label="Tier">` inside `createGroupForm` has no `name` attribute. | Add `name="tier"` |

Label association: all other inputs are either wrapped implicitly in `<label>` (valid) or use an explicit `for` (e.g. `layout.php:580`, `admin.php:811`). No missing `type` on buttons — every `<button>` in the codebase carries `type="button"`/`type="submit"`.

---

## 3. Broken links

**None found.**

- No `href=""` or `href="#"` placeholder links exist in any view.
- Every internal `href` (`/dashboard`, `/notes`, `/flashcards`, `/revision`, `/cbt`, `/community`, `/analytics`, `/feeds`, `/team`, `/admin`, `/exams`, `/syllabus`, `/leaderboard`, `/ai-class`, `/print`, `/settings`, `/privacy`) corresponds to an existing view file.
- The admin navigation links to `/admin` are guarded by `<?php if ($item['id'] === 'admin' && !$canAccessAdmin) continue; ?>` in `layout.php:347` and `layout.php:406`, so they are not rendered without the admin-access check (see Template Variables below for the caveat that `$canAccessAdmin` itself may be undefined).

External links (GitHub releases) point outside the audited surface and were not verified.

---

## 4. Form issues

All **33 forms** carry a CSRF token (`<input type="hidden" name="csrf_token" ...>`), closing the gap noted from the previous audit. However, **every one of the 33 forms is missing both `method` and `action`**. Without `method`, forms default to `GET`, which is incorrect for state-changing actions (login, create, upload, save, reset, publish, etc.). Without `action`, the submission target is implicit (current URL) — works in most cases but is not explicit and can break on routed/PWA URLs.

| # | File | Line | Form id | Severity | Missing | Recommended fix |
|---|------|------|---------|----------|---------|-----------------|
| 7 | `apps/php/views/admin.php` | 271 | wpSetupForm | High | method, action | `method="post" action="/admin/setup"` (or appropriate route) |
| 8 | `apps/php/views/admin.php` | 288 | wpLoginForm | High | method, action | `method="post" action="/admin/login"` |
| 9 | `apps/php/views/admin.php` | 311 | wpQuickNoticeForm | High | method, action | `method="post"` |
| 10 | `apps/php/views/admin.php` | 420 | wpReportModalForm | High | method, action | `method="post"` |
| 11 | `apps/php/views/admin.php` | 511 | cmsSaveForm | High | method, action | `method="post"` |
| 12 | `apps/php/views/admin.php` | 809 | mediaUploadForm | High | method, action | `method="post"` (already has `enctype="multipart/form-data"`) |
| 13 | `apps/php/views/admin.php` | 872 | ebookSaveForm | High | method, action | `method="post"` |
| 14 | `apps/php/views/admin.php` | 1153 | wpImportForm | High | method, action | `method="post"` (already has `enctype="multipart/form-data"`) |
| 15 | `apps/php/views/admin.php` | 1266 | wpFlagsForm | High | method, action | `method="post"` |
| 16 | `apps/php/views/admin.php` | 1407 | wpSettingsForm | High | method, action | `method="post"` |
| 17 | `apps/php/views/admin.php` | 1584 | wpAiSettingsForm | High | method, action | `method="post"` |
| 18 | `apps/php/views/admin.php` | 1648 | wpAiRunForm | High | method, action | `method="post"` |
| 19 | `apps/php/views/admin.php` | 1665 | wpAiPublishNoticeForm | High | method, action | `method="post"` |
| 20 | `apps/php/views/admin.php` | 1750 | wpUserModalForm | High | method, action | `method="post"` |
| 21 | `apps/php/views/admin.php` | 1787 | wpPasswordForm | High | method, action | `method="post"` |
| 22 | `apps/php/views/admin.php` | 1813 | wpRoleBuilderForm | High | method, action | `method="post"` |
| 23 | `apps/php/views/admin.php` | 1846 | wpImageForm | High | method, action | `method="post"` |
| 24 | `apps/php/views/admin.php` | 1873 | wpMcqImportForm | High | method, action | `method="post"` (already has `enctype="multipart/form-data"`) |
| 25 | `apps/php/views/admin.php` | 1910 | wpCreateUserForm | High | method, action | `method="post"` |
| 26 | `apps/php/views/admin.php` | 1959 | wpNoticeModalForm | High | method, action | `method="post"` |
| 27 | `apps/php/views/admin.php` | 1990 | wpTeamModalForm | High | method, action | `method="post"` |
| 28 | `apps/php/views/ai-class.php` | 79 | aiClassComposerForm | High | method, action | `method="post"` |
| 29 | `apps/php/views/cbt.php` | 36 | cbtSetupForm | High | method, action | `method="post"` |
| 30 | `apps/php/views/community.php` | 26 | createGroupForm | High | method, action | `method="post"` |
| 31 | `apps/php/views/layout.php` | 554 | authForm | High | method, action | `method="post"` |
| 32 | `apps/php/views/layout.php` | 629 | setupWizardForm | High | method, action | `method="post"` |
| 33 | `apps/php/views/print.php` | 19 | printStudioForm | High | method, action | `method="post"` |
| 34 | `apps/php/views/revision.php` | 228 | pinTopicForm | High | method, action | `method="post"` |
| 35 | `apps/php/views/settings.php` | 285 | profileForm | High | method, action | `method="post"` |
| 36 | `apps/php/views/settings.php` | 399 | resetRequestForm | High | method, action | `method="post"` |
| 37 | `apps/php/views/settings.php` | 409 | resetForm | High | method, action | `method="post"` |
| 38 | `apps/php/views/team.php` | 20 | teamCreateForm | High | method, action | `method="post"` |
| 39 | `apps/php/views/team.php` | 68 | teamJoinForm | High | method, action | `method="post"` |

File-upload forms that already have `enctype="multipart/form-data"`: `admin.php:809` (mediaUploadForm), `admin.php:1153` (wpImportForm), `admin.php:1873` (wpMcqImportForm). No other form uploads files, so no other `enctype` is required.

---

## 5. Template variable issues

| # | File | Line | Severity | Description | Recommended fix |
|---|------|------|----------|-------------|-----------------|
| 40 | `apps/php/views/layout.php` | 347, 406 | High | `$canAccessAdmin` is used in `<?php if ($item['id'] === 'admin' && !$canAccessAdmin) continue; ?>` but is never defined inside `layout.php`. If the controller does not pass it, PHP emits an undefined-variable warning and the admin link may render or break unpredictably. | Define `$canAccessAdmin` (default `false`) in the controller or at the top of `layout.php` before the nav loops |
| 41 | `apps/php/views/community.php` | 33 | Low | `<?= htmlspecialchars($c['id'], ENT_QUOTES, 'UTF-8') ?>` uses `htmlspecialchars()` instead of the project's `Http::esc()` helper. Functionally equivalent escaping, but inconsistent with the rest of the codebase. | Replace with `Http::esc($c['id'])` (and same for `$c['label']` on line 34) |
| 42 | `apps/php/views/admin.php` | 115 | Medium | `<?= Http::esc($pageTitle) ?>` — `$pageTitle` is only declared in a docblock (`/** @var string $pageTitle */`, line 7). If the controller omits it, this is an undefined variable. | Confirm controller always passes `$pageTitle`; add a default fallback `<?= Http::esc($pageTitle ?? 'AbhyasOS Admin') ?>` |

Other variables are safely handled: `$ssrClass ?? 'class12'` null-coalescing in cbt/team/notes/revision; `empty($ssrUser)` in revision (suppresses undefined notice); `SessionService::csrfToken()` everywhere it is used.

---

## 6. Duplicate IDs

**None found.**

- No `id` is duplicated within any single file.
- No `id` is shared between `layout.php` and any section view (important because sections are embedded inside `layout.php`, producing one DOM).
- admin.php is a standalone page with no internal duplicates.

---

## 7. Missing lang / dir attributes (Urdu RTL)

| # | File | Line | Severity | Description | Recommended fix |
|---|------|------|----------|-------------|-----------------|
| 43 | `apps/php/views/layout.php` | 197 | High | `<html lang="…" data-theme="…">` has **no `dir` attribute at all**. There is no conditional `dir="rtl"` for Urdu (`hi`/Urdu locales), despite the service worker precaching `NotoNastaliqUrdu.woff2` (`sw.js:39`), which signals Urdu support is intended. | Compute `$dir = ($defaultLang === 'ur' || $defaultLang === 'hi') ? 'rtl' : 'ltr'` (or per-site setting) and emit `dir="<?= Http::esc($dir) ?>"`. Also mirror it in admin.php |
| 44 | `apps/php/views/admin.php` | 111 | High | `<html lang="en" dir="ltr">` hardcodes `dir="ltr"` and `lang="en"` with no conditional for RTL or the selected language. | Make `lang` and `dir` dynamic based on the active language/theme |

No other view sets `dir`. RTL text (Urdu/Hindi) will render left-to-right in all pages today.

---

## 8. Meta tags

| # | File | Line | Severity | Description | Recommended fix |
|---|------|------|----------|-------------|-----------------|
| 45 | `apps/php/views/admin.php` | — | Medium | The standalone admin page has `<meta charset>` (113) and `<meta name="viewport">` (114), but **no `<meta name="description">`**. | Add `<meta name="description" content="AbhyasOS Admin Console — content, users, exams, and settings management.">` |
| 46 | `apps/php/views/layout.php` | 199–203 | — (OK) | charset, viewport, and description are all present. | — |

Section views (ai-class.php, analytics.php, etc.) have no `<head>` because they are embedded inside `layout.php`, which is correct. No missing viewport/charset issues in the shell.

---

## 9. Script / link ordering

**No issues found.**

- `layout.php`: CSS (`tokens.css`, `app.css`, theme token `<style>` block) is in `<head>`; scripts (`legacy-banner.js`, `core.js`, route-specific scripts) are at the end of `<body>` with `defer`. CSS-before-JS ordering is correct.
- `admin.php`: CSS (`katex.min.css`, `admin.css`) in `<head>`; scripts (`katex.min.js`, `auto-render.min.js`, `admin.js`) at end of `<body>` with `defer`. Correct.
- `notes.php:78`: `<script src="/assets/js/topic-recall.js" defer>` is placed at the end of the section inline; acceptable as it is embedded before the shell's own scripts.
- All module scripts use `defer`; no `async` scripts that could race dependencies.

---

## 10. Manifest / PWA

| # | File | Line | Severity | Description | Recommended fix |
|---|------|------|----------|-------------|-----------------|
| 47 | All views | — | Critical | `apps/php/public/sw.js` exists and is well-formed (offline shell, page cache, API strategies, offline fallback), but **`navigator.serviceWorker.register('/sw.js')` is not called in any template**. The PWA will never go offline. | Add service-worker registration in `layout.php` (and `admin.php`) before `</body>`: <br>`<script>if('serviceWorker' in navigator){navigator.serviceWorker.register('/sw.js').catch(()=>{})}</script>` |
| 48 | `apps/php/views/admin.php` | — | High | The admin page is a standalone HTML document but does **not** link `<link rel="manifest" href="/manifest.webmanifest">`, so it cannot be installed as part of the PWA. | Add `<link rel="manifest" href="/manifest.webmanifest" />` to `admin.php` `<head>` |
| 49 | `apps/php/public/manifest.webmanifest` | — | Low | Manifest is valid and complete (name, short_name, description, start_url, display, scope, icons incl. maskable, shortcuts, categories, `lang:"en"`, `dir:"ltr"`). `screenshots` is an empty array (not blocking). `dir` is hardcoded `ltr` — no RTL manifest variant. | Consider adding `screenshots` and, if Urdu support ships, a `dir:"rtl"` manifest variant per locale |

The manifest is linked correctly in `layout.php:286` (`<link rel="manifest" href="/manifest.webmanifest" />`), so all learner pages benefit once the service worker is registered.

---

## Files with no findings

- `analytics.php`, `exams.php`, `feeds.php`, `flashcards.php`, `leaderboard.php`, `syllabus.php`: section-only views embedded in `layout.php`; no head/meta/link/script issues at this level. `exams.php` contains only inline `<style>` plus semantic section markup.
- Duplicate IDs: clean across the entire surface.

---

## Recommended fix order

1. **Register sw.js** in `layout.php` and `admin.php` (Critical — PWA offline).
2. **Add `method` and `action`** to all 33 forms (High — data integrity).
3. **Add conditional `dir`** (and dynamic `lang`) to `<html>` in `layout.php` and `admin.php` (High — Urdu RTL/i18n).
4. **Define `$canAccessAdmin`** before use in `layout.php` (High — avoids undefined-variable and potential admin-link exposure).
5. **Add `<meta name="description">` and `<link rel="manifest">`** to `admin.php` (Medium — SEO/PWA).
6. **Fix self-closing `<option />`** in `ai-class.php` and `settings.php` (Medium — valid HTML).
7. **Fix empty/missing `alt`/`name`** on `layout.php:337` image and `community.php:31,38,39` form controls (Medium/Low — accessibility).
