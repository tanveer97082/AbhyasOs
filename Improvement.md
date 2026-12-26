# AbhyasOS — Remaining Improvement Plan (`Improvement.md`)

**Updated:** December 26, 2026  
**Scope:** Remaining items for `apps/php/` after completing & verifying Phase 1 (P0 security/auth/skeleton/URLs), Phase 2 (Urdu RTL, Class 10 Biology/Flashcards, Class/Countdown sync, Admin Math Preview), Phase 3 (Portal/Dashboard/Auth/CBT/Leaderboard/Feeds/Syllabus/Admin-Chrome i18n), and Phase 4 (Admin Editor upgrades, Admin CRUD/Import features, and Student/Guest UX polish).

> **Living Plan Rule:** Completed and verified items have been removed. Only genuinely remaining code work and interactive owner checks are listed below.

---

## Remaining Work

### 1. Deep Admin Panel Body i18n (Phase 3 Residual — P2)
- **Current state:** Admin topbar (`New`, `Ready`, `Sign In`/`Log Out`, `Visit Portal`), sidebar group headers (`Overview`, `Content`, `Community`, `System`), section titles, breadcrumbs (`Admin /` ↔ `एडमिन /`), and error states switch between English and Hindi via `#wpLangToggle`.
- **Remaining:** Translate inner panel form labels, KPI card labels (`wpGlanceGrid`), table headers, filter dropdowns, and modal body copy inside `apps/php/views/admin.php` and `apps/php/public/assets/js/admin/*.js` when Hindi mode is active.

### 2. Source Chapter LaTeX Delimiter Normalization (Phase 2.1 Follow-up — P2)
- **Current state:** `admin/03-chapters-cms.js` applies a client-side bare-LaTeX auto-delimiter pre-pass (`wrapBareLatexInString` / `wrapBareLatexInDom`) before KaTeX rendering in both **Math Preview** and **Sandboxed HTML**.
- **Remaining:** Optionally normalize legacy undelimited TeX commands (e.g., `1\text{ C} = 3 \times 10^9\text{ e.s.u.}` in `physics/ch01.json` `fullNotesHtml`) into explicit `$ ... $` / `\( ... \)` delimiters at the source JSON level so Web/Android/PHP all share clean source markup.

### 3. Optional CodeMirror Syntax-Highlighting Upgrade (Phase 4.1 — P3)
- **Current state:** Admin Notes Editor now includes side-by-side split (`>860px`), single-row scrollable toolbar, sticky `Save Chapter Notes` bar, `Format HTML` action, synced line-number gutter, and an interactive visual Topic Taxonomy editor (`#cmsTaxVisual`).
- **Remaining:** If richer syntax highlighting / bracket matching / search-replace is desired beyond the zero-dependency line-numbered code editor, integrate a local CodeMirror bundle in `apps/php/public/assets/vendor/`.

### 4. Interactive Browser & Live Environment Checks (Manual Owner QA)
1. **Firebase Google OAuth Popup:** Test `Continue with Google` end-to-end on localhost / production origin (`abhyasos.dpdns.org`) to confirm Firebase Console authorized domains and `FIREBASE_API_KEY` verification via `/api/auth/firebase-login`.
2. **Urdu RTL & Nastaliq Visual Check:** Open `/notes?class=class11&subject=cb-urdu` and `class10/urdu` in Hindi/Urdu mode and verify Nastaliq readability (`1.2rem`, `line-height: 2.15`), RTL MCQ options, flipped Prev/Next arrows, and hidden `NEET`/`JEE` tabs.
3. **Admin CRUD Interactive Check:** Log in to `/admin` as `super_admin` and manually test **Chapters** (`Math Preview` + `Sandboxed HTML` + visual taxonomy), **Media & Ebooks** (`official_ebooks.json` edit), **Feeds & Notices** (search/edit/delete), **Teams & Batches** (create/edit/delete), **Users** (`+ Add User`), and **Tools** (`Restore / Import JSON`).
