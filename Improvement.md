# AbhyasOS — Remaining Improvement Plan (`Improvement.md`)

**Updated:** December 26, 2026  
**Scope:** Remaining items for `apps/php/` after completing & verifying Phase 1 (P0 security/auth/skeleton/URLs), Phase 2 (Urdu RTL, Class 10 Biology/Flashcards, Class/Countdown sync, Admin Math Preview), Phase 3 (Portal/Dashboard/Auth/CBT/Leaderboard/Feeds/Syllabus/Admin-Chrome i18n), and Phase 4 (Admin Editor upgrades, Admin CRUD/Import features, and Student/Guest UX polish).

> **Living Plan Rule:** Completed and verified items have been removed. Only genuinely remaining code work and interactive owner checks are listed below.

---

## Remaining Work

### 1. Optional CodeMirror Syntax-Highlighting Upgrade (Phase 4.1 — P3)
- **Current state:** Admin Notes Editor now includes side-by-side split (`>860px`), single-row scrollable toolbar, sticky `Save Chapter Notes` bar, `Format HTML` action, synced line-number gutter, and an interactive visual Topic Taxonomy editor (`#cmsTaxVisual`). Sub-agent investigation confirmed `apps/php/public/assets/vendor/` contains only KaTeX — no CodeMirror files present anywhere in the repo. CodeMirror 6 dist files (core + `lang-html` + optional `lang-json` + search/bracket extensions) are not installed and not in `node_modules`.
- **Remaining:** If richer syntax highlighting / bracket matching / search-replace is desired beyond the zero-dependency line-numbered code editor, integrate a local CodeMirror bundle in `apps/php/public/assets/vendor/codemirror/`. Requires a one-time download step (offline-first environment — no internet on this machine), then edits to `apps/php/views/admin.php` (vendor CSS/JS links + editor pane) and `apps/php/public/assets/js/admin/03-chapters-cms.js` (CodeMirror init replacing textareas), followed by `node scripts/build-php-assets.mjs` rebuild.
- **Concrete plan:** Sub-agent report (session `ses_d4e5c09faffeqB5rXvaSV6SaCp`) has exact file paths, line numbers, and implementation steps.

### 2. Interactive Browser & Live Environment Checks (Manual Owner QA)
These are manual checks that cannot be automated from this environment:
1. **Firebase Google OAuth Popup:** Test `Continue with Google` end-to-end on localhost / production origin (`abhyasos.dpdns.org`) to confirm Firebase Console authorized domains and `FIREBASE_API_KEY` verification via `/api/auth/firebase-login`.
2. **Urdu RTL & Nastaliq Visual Check:** Open `/notes?class=class11&subject=cb-urdu` and `class10/urdu` in Hindi/Urdu mode and verify Nastaliq readability (`1.2rem`, `line-height: 2.15`), RTL MCQ options, flipped Prev/Next arrows, and hidden `NEET`/`JEE` tabs.
3. **Admin CRUD Interactive Check:** Log in to `/admin` as `super_admin` and manually test **Chapters** (`Math Preview` + `Sandboxed HTML` + visual taxonomy), **Media & Ebooks** (`official_ebooks.json` edit), **Feeds & Notices** (search/edit/delete), **Teams & Batches** (create/edit/delete), **Users** (`+ Add User`), and **Tools** (`Restore / Import JSON`).

---

## Completed & Removed (this session)

- **Admin Panel Body i18n (Phase 3 Residual — P2):** `apps/php/views/admin.php` — 241 `data-i18n` attributes added (198 unique keys, verified present in both EN and HI dictionaries); `apps/php/public/assets/js/admin/01-state-helpers.js` — `ADMIN_I18N` dictionary expanded to 283 keys per locale with `t(key)` helper; `admin/02`–`07` source modules — 163 `t()` call sites; `admin.js` + `dist/admin.js` regenerated. Verified: `php -l` clean, `node --check` clean.
- **Source Chapter LaTeX Delimiter Normalization (Phase 2.1 Follow-up — P2):** 33 JSON files normalized (6,672 `\(...\)` inline-math delimiter pairs added). Verified: all JSON files valid, TypeScript check passed (exit 0), idempotent re-run added zero changes.
