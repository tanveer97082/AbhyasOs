# AbhyasOS — Complete PHP Portal Parity Plan (Oracle Cloud Free Tier)

> **Scope:** Make `apps/php/` match the **live Cloudflare website (`apps/web/`)** in data, features, UI/UX, and behavior — **excluding the Admin Panel (`views/admin.php`)**.
>
> **Audited commit:** `f1560c9` (`origin/main`), local branch `php-sync`, PHP CLI `8.5.13`.

---

## 1. Reality Check — Verified Gaps Summary

| Area | Live Cloudflare Site (`apps/web/`) | Current PHP Portal (`apps/php/`) | Gap Severity |
| --- | --- | --- | --- |
| **Content Data (`notes_data/`)** | Full **1,183 files / 164.1 MB** via R2 (`bundles/index.json`, 12 bundles) | Only **9 JSON files** (7 core + `physics/ch01.json`, `physics/ch02.json`); **1,108 / 1,110** indexed chapters missing | **P0 (Blocker)** |
| **Question Banks & Model Papers** | `practice_bank/`, `neet_jee_bank/`, 116 full `model_papers/*.json` | Only `model_papers/index.json` metadata; zero full paper/bank JSONs locally | **P0 (Blocker)** |
| **Notes Reader** | Renders `fullNotesHtml` / `fullNotesHtmlEn`, `shortQuestions`, `longQuestions`, `definitions`, `importantFacts`, `table`/`tableEn`, `secondaryTable`, SVG `diagram`, `expected2027`, topic-by-topic recall | `app.js::renderChapter()` renders **only** `overview`, `keyPointGroups`, `mcqs` (0 refs to `fullNotesHtml`, `shortQuestions`, `longQuestions`, `definitions`, `importantFacts`, `diagram`, `expected2027`) | **P0 (Blocker)** |
| **Chapter Dropdown** | Driven by `subjects_index.json` (works for all 79 subjects / 1,110 chapters) | `app.js:398` reads `topic_taxonomy.json` only — gets stuck on `Chapter 1` for subjects missing taxonomy | **P0 (Bug)** |
| **Model Papers Launch** | Launches full timed CBT mock from paper pack | `features.js:529-550` only calls `/api/papers/get` and prints a status text message | **P1 (Broken)** |
| **Class / Subject Consistency** | Full Class 6–12 BSEB, 11–12 CBSE, Arts, Languages, NEET/JEE | `class11cbse` missing in `layout.php` & `features.js`; `neet_jee` unhandled in `NotesController.php::matchesClassFilter()` (dumps all 79 subjects); `team.php` has only 4 subjects & Classes 10–12 | **P1 (Bug)** |
| **Portal Settings Integration** | Live feature flags, maintenance mode, countdown banner | `site_settings` saved by Admin DB are **never read/applied** by `PageController.php` / `layout.php` | **P1 (Gap)** |
| **Student Features** | Exam track packs, competitive/JNVST/under-10 PYQs, exam calendar & countdown, BSEB blueprint, syllabus scope, settings/profile/avatars/Bihar districts, print studio/PDF viewer, cookie consent, topper leaderboard, Android download card, OTP/password reset | Not yet ported to `apps/php/` | **P2 (Parity)** |
| **Design System & Mobile UX** | 12 CSS modules (`apps/web/src/styles/00..11-*.css`), full theme registry, study layout, bottom mobile nav | Single 343-line generic `apps/php/public/assets/css/app.css` | **P2 (UX)** |
| **Nginx / Deploy** | Ready for Oracle Ubuntu 24.04 + Cloudflare SSL | `nginx-abhyasos.conf` hardcodes `server_name api.abhyasos.dpdns.org` and `php8.2-fpm.sock` (Ubuntu 24.04 ships PHP 8.3 by default); `setup-notes-data.sh` has no R2 download step | **P1 (Deploy)** |

### Uncommitted Local Cleanup Needed First
- Revert the uncommitted edit in `apps/php/views/dashboard.php` (it removed `class11cbse` and added `neet_jee` before `NotesController.php` supported `neet_jee`), then apply the proper end-to-end fix in Phase 1 below.

---

## 2. Phase-by-Phase Execution Plan

### Phase 0 — Clean Baseline & Real Data Sync (P0)
**Goal:** Get all 1,183 real JSON files (164.1 MB) into `apps/php/data/notes_data/` on the Oracle VM (and a testable subset locally if desired).

1. **Revert bad uncommitted edit:**
   - Restore `apps/php/views/dashboard.php` to clean `HEAD` state.
2. **Upgrade `apps/php/deploy/setup-notes-data.sh`:**
   - Add an R2/CDN download mode (`--from-r2` or `R2_BASE_URL=https://abhyasos.dpdns.org/api/content` reading `bundles/index.json` and verifying `sha256` per file).
   - Keep local directory copy fallback (`setup-notes-data.sh /path/to/full/notes_data`).
   - Verify expected counts after sync:
     - `79` subjects, `1,110` chapter JSONs
     - `practice_bank/*.json`
     - `neet_jee_bank/*.json`
     - `model_papers/*.json` (116 full sets matching `model_papers/index.json`)
3. **Add `scripts/verify-php-data.php` (or CLI flag):**
   - Reports exact count of present vs missing chapters, banks, and model papers against `subjects_index.json` and `model_papers/index.json`.

**Done criteria:**
- Every chapter referenced in `subjects_index.json` exists on disk on Oracle (0 missing) and passes SHA-256 verification against `bundles/index.json`.

---

### Phase 1 — Fix Core Bugs & API Consistency (P0 / P1)
**Goal:** Every class, subject, chapter, topic, and tier filter works accurately across all pages and APIs.

1. **Single Source of Truth for Class & Subject Lists (`apps/php/src/Support/Catalog.php` or shared helper):**
   - Standardize classes everywhere (`layout.php`, `dashboard.php`, `notes.php`, `cbt.php`, `flashcards.php`, `team.php`, `features.js`, `NotesController.php`):
     - `class6`, `class7`, `class8`, `class9`, `class10`, `class11`, `class11cbse`, `class12`, `class12cbse`, `neet_jee`.
   - Fix `NotesController.php::matchesClassFilter()`:
     - Explicitly handle `neet_jee` (return Physics, Chemistry, Biology, Mathematics for Class 11 + 12 rather than falling into `default => true` and dumping all 79 subjects).
   - Fix `team.php`:
     - Populate Class dropdown with all 10 tracks and Subject dropdown dynamically from `/api/subjects?class=...` (instead of hardcoded 4 subjects).
2. **Fix Chapter Dropdown (`apps/php/public/assets/js/app.js`):**
   - Populate `#notesChapter` and `#cbtChapter` directly from `/api/subjects?class=...` (`subject.c` array in `subjects_index.json`), showing chapter number + Hindi/English title (`h` / `e`).
   - Only use `/api/taxonomy` to populate `#notesTopic` (never to decide the chapter list).
3. **Dynamic Subjects Dropdown on Notes / CBT / Flashcards:**
   - Replace hardcoded 7-subject `<select>` elements with dynamic options from `/api/subjects?class=...` so Social Science, Sanskrit, History, Political Science, Economics, etc. are selectable.
4. **Apply `site_settings` in Public Portal (`PageController.php`, `layout.php`):**
   - Load `site_settings` once per page render (safe read with default fallbacks).
   - Actually enforce `maintenance_mode`, `guest_access_enabled`, `site_title`, `countdown_banner_enabled`, and `countdown_banner_text` on non-admin routes.
5. **Fix `TeamController.php` & Team Invite Card:**
   - Ensure `INVITE_BASE_URL` uses the live Oracle/custom domain in `.env` (fallback `https://abhyasos.pages.dev`).
   - Add one-click **Copy Invite Link**, **WhatsApp Share**, and **Code Display** card matching `packages/shared/utils/examPackUiShared.ts`.

**Done criteria:**
- Selecting any class (including `class11cbse` and `neet_jee`) returns the exact right subjects and chapters on Dashboard, Notes, CBT, Flashcards, and Team Hub.
- Changing class in `quickClassSwitcher` stays synchronized everywhere with zero 79-subject dumps or stuck `Chapter 1` dropdowns.

---

### Phase 2 — Full Notes Reader Parity (P0)
**Goal:** Render 100% of chapter data stored in AbhyasOS chapter JSONs, matching `apps/web/src/ui/notesTab.ts`.

1. **Render all chapter sections in `apps/php/public/assets/js/app.js` (or split into `notes-reader.js`):**
   - **Header:** Chapter badge (`subjectId`, `chapterId`, `bsebMarksRange`, `unitLabel` / `unitLabelEn`), bilingual title, overview.
   - **Section Tabs / Jump Nav:** `Full Notes` | `Key Points` | `Definitions & Tables` | `Diagrams` | `Short (2M) & Long (5M)` | `Expected 2027` | `MCQs`.
   - **Full HTML Notes (`fullNotesHtml` / `fullNotesHtmlEn`):**
     - Render safely (server-side sanitize allowlist OR DOMPurify-equivalent allowlist stripping `<script>`, `on*`, `javascript:` URLs while keeping headings, tables, `<details>`, formulas, and `.ncert-exercise-card` markup).
   - **Structured Reference Blocks:**
     - `definitions`, `importantFacts` / `importantFactsEn`, `table` / `tableEn`, `secondaryTable` / `secondaryTableEn`.
   - **Diagrams:**
     - Safely render `diagram.svgMarkup` (sanitized SVG allowlist), `diagram.title`, and `diagram.caption`.
   - **Subjective Questions:**
     - `shortQuestions` (2M) and `longQuestions` (5M) with collapsible model answers.
   - **Expected 2027 Pack:**
     - `expected2027.mcqs`, `expected2027.shortQuestions`, `expected2027.longQuestions`.
2. **Topic-Scoped Recall & Zero Random Questions:**
   - Keep strict `topicId` + `tier` (`foundation`, `board`, `neet`, `jee`) filtering in `NotesRepository::filterMcqs()`.
   - When a chapter has `ncertTopics` or `topic_taxonomy.json` entries, show a topic sidebar/stepper (`Prev Topic` / `Next Topic`) with inline tier-tagged MCQs for **that exact topic only**.
   - Show clear empty state if a topic has 0 MCQs for a selected tier (never silently inject random chapter questions).
   - Note: For chapters whose JSONs still lack `topicId`/`tier` tags on R2, display an explicit `"Untagged (chapter-level)"` badge instead of mixing them silently.
3. **Bilingual Instant Switch (`HI / EN`):**
   - Switching `globalLangToggle` or `#langToggleBtn` must update **all** rendered sections (Full Notes, Tables, Definitions, Short/Long Qs, MCQs, Explanations, Chapter Dropdown titles).

**Done criteria:**
- Opening `Class 12 BSEB -> Physics -> Chapter 1` renders all 49 KB Hindi / 44 KB English full notes, diagram SVG, tables, definitions, important facts, 14 short Qs, 7 long Qs, `expected2027`, and 38 topic/tier-filtered MCQs.

---

### Phase 3 — Complete CBT Exam & Model Paper Execution (P1)
**Goal:** Model papers and competitive banks actually launch and run full timed CBT sessions.

1. **Wire Model Paper Launch (`features.js` + `QuizController.php`):**
   - Add `POST /api/quiz/generate-from-paper` accepting `{ paperId, teamCode? }`.
   - Load full `model_papers/{id}.json` or `neet_jee_bank/{id}.json` server-side; fallback to blueprint-matched `practice_bank` pool if full set is missing (with clear banner).
   - Respect BSEB/NEET/JEE pattern rules (`totalMarks`, `durationMinutes`, `mcqChoiceCap`, marking scheme `+1/0` vs `+4/-1`).
2. **Upgrade CBT UI (`views/cbt.php`):**
   - Add **Mark for Review**, **Answered / Marked / Not Visited / Skipped** legend counts in Question Palette.
   - Add **Pause / Resume confirmation** and **Auto-save in-progress answers** (`localStorage` keyed by `attemptId`) so page refresh doesn't lose a live test.
   - Add **Detailed Post-Test Review** (filter: All / Correct / Wrong / Skipped, chapter-wise diagnostic bars matching `apps/web/src/ui/cbtExam.ts`).
   - Include **Subjective Paper View** for model paper `shortQuestions` & `longQuestions` (printable).
3. **Expose Competitive & School PYQ Packs:**
   - Port/serve data for `competitivePyqSets`, `jnvstPyqSets`, `under10PyqSets`, `examTrackPacks` via JSON endpoints under `/api/papers/*` (or exported static JSON packs in `data/notes_data/`).

**Done criteria:**
- Clicking any model paper card launches a live timed CBT session (or opens its full paper preview with short/long questions) and saves scored history to `/api/analytics/history`.

---

### Phase 4 — Remaining Live-Site Student Features (P2)
**Goal:** Match every user-facing feature currently live on Cloudflare (excluding Admin Panel).

1. **Exam Calendar, Countdown & Syllabus Tracker:**
   - Port `examCalendarData`, `countdownShared`, `bsebBlueprint`, and `syllabusScope` into PHP/JS widgets on `/dashboard` and a dedicated `/syllabus` (or tab in `/notes`).
2. **Student Profile, Settings & Avatars (`views/settings.php` + `/api/profile`):**
   - Replace `localStorage`-only onboarding profile with DB-backed profile sync (Name, Class, Medium, Target Exam, Bihar District from `biharDistricts`, Avatar from `studentAvatars`, Daily Goal).
   - Keep guest `localStorage` fallback working identically when signed out.
   - Add **Self-Service Password Reset** flow (token/OTP via configured provider or email).
3. **Print Studio & PDF Export (`/print` or modal in Notes/CBT):**
   - Clean `@media print` stylesheet + print view for Chapter Notes, Formula Sheet, Model Papers, and Test Scorecards (matching `printExports.ts` / `printStudioModal.ts`).
4. **Global Topper Leaderboard & Android Download Card:**
   - Add `/leaderboard` (public aggregate rankings, no PII) backed by `quiz_attempts`.
   - Add Android APK download card / latest release link on `/dashboard` & `/settings`.
5. **Cookie / Privacy Consent Banner:**
   - Add lightweight dismissible consent banner matching `cookieConsentBanner.ts` (if analytics/external fonts are enabled).
6. **PWA / Offline-Friendly Manifest (optional bonus):**
   - Add `manifest.webmanifest`, `favicon.svg` (copied from `apps/web/public/favicon.svg`), and basic service worker caching shell assets.

**Done criteria:**
- Side-by-side checklist of every student-facing route on Cloudflare vs Oracle shows zero missing user-facing workflows.

---

### Phase 5 — Visual & Design System Parity (P2)
**Goal:** Make `apps/php/` look and feel indistinguishable from the live Cloudflare site (`apps/web/`).

1. **Port Design Tokens & Core Components:**
   - Extract color, spacing, radius, shadow, typography, and Light/Dark/Sepia theme tokens from `apps/web/src/styles/00-tokens-and-themes.css` and `01-theme-and-base-shell.css` into `apps/php/public/assets/css/tokens.css`.
   - Align fonts (`Plus Jakarta Sans`, `Noto Sans Devanagari`, `JetBrains Mono`, optional Urdu font if Urdu subject selected).
   - Port study layout, `.ncert-exercise-card`, `.ncert-sol-toggle`, formula callout boxes, tables, and CBT palette styles from `02-dashboard-notes-and-print.css`, `05-mobile-responsive-and-reader.css`, `06-diagram-lab-and-cbt-exam.css`, `07-cbt-themes-history-and-firebase.css`, and `10-study-layout.css`.
2. **Navigation & Mobile Ergonomics:**
   - Match the cleaned-up navigation structure from `apps/web/` (no clutter items like Print Studio / Diagram Lab / Guest Topper clutter in drawer).
   - Add sticky **Mobile Bottom Navigation Bar** (`Home`, `Notes`, `CBT`, `Revision`, `More`) for screens `< 768px`.
   - Add **Global Search** (chapters, topics, formulas, notices).
3. **Split Oversized JS:**
   - Keep `apps/php/public/assets/js/` modular (`core.js`, `notes-reader.js`, `cbt-engine.js`, `features.js`, `print.js`) instead of growing `app.js` into another monolith.

**Done criteria:**
- Visual comparison on mobile (390px) and desktop (1280px) in Light, Dark, and Sepia modes matches the live Cloudflare site closely across all pages.

---

### Phase 6 — Oracle Cloud Free Tier Deployment & Cutover (P1)
**Goal:** Safe, fast, zero-downtime migration from Cloudflare Pages to Oracle Cloud (keeping Cloudflare for DNS + SSL + DDoS proxy).

1. **Fix `apps/php/deploy/nginx-abhyasos.conf`:**
   - Parameterize/update `server_name` for the actual production domain (e.g., `abhyasos.dpdns.org` / custom domain).
   - Auto-detect or parameterize PHP-FPM socket (`php8.2-fpm.sock` vs `php8.3-fpm.sock` on Ubuntu 24.04).
   - Add Cloudflare real-IP restoration (`CF-Connecting-IP`) so rate limiting tracks real users instead of Cloudflare edge IPs.
   - Add security headers (`X-Frame-Options`, `Content-Security-Policy` compatible with fonts/SVG) and proper cache headers for `/assets/` and `/api/feeds/*`.
2. **Database & Backups:**
   - Use **MySQL 8.0+** (recommended for concurrent multi-user writes) or SQLite with WAL mode enabled.
   - Set up daily cron backup (`mysqldump` or `sqlite3 .backup`) to a separate path.
3. **Production `.env` Checklist:**
   - `APP_ENV=production`
   - Strong random `JWT_SECRET`
   - `INVITE_BASE_URL=https://<your-live-domain>`
   - `CORS_ALLOWED_ORIGINS=https://<your-live-domain>,https://localhost,capacitor://localhost` (if Android connects to Oracle API)
   - `NOTES_DATA_DIR=data/notes_data`
4. **Cloudflare Cutover:**
   - Point DNS `A` record to Oracle VM IP (Orange Cloud ON), SSL mode **Full (Strict)** with Cloudflare Origin Certificate installed on Nginx.
   - Verify HTTPS, `/api/health`, login/logout session cookie (`Secure; HttpOnly; SameSite=Lax`), CSRF, chapter load, CBT submit, and team invite link.
   - Decide Android (`apps/android/`) strategy:
     - **Option A (Recommended):** Keep `apps/web/dist/` offline inside Capacitor APK and point its API base URL to Oracle PHP `/api/*`.
     - **Option B:** Point Capacitor WebView directly to Oracle domain (simpler, requires internet).

---

## 3. Execution Order & Effort Summary

| Order | Phase | Priority | Main Files Touched |
| --- | --- | --- | --- |
| 1 | Phase 0 — Revert `dashboard.php` + R2 data sync script | P0 | `views/dashboard.php`, `deploy/setup-notes-data.sh` |
| 2 | Phase 1 — Core bugs, catalog helper, settings integration | P0/P1 | `src/Support/Catalog.php`, `NotesController.php`, `PageController.php`, `views/*.php`, `public/assets/js/app.js` |
| 3 | Phase 2 — Full Notes Reader (HTML, Qs, tables, SVG, topic recall) | P0 | `public/assets/js/notes-reader.js`, `views/notes.php`, `NotesRepository.php` |
| 4 | Phase 3 — Model Paper CBT launch + palette/review + PYQ banks | P1 | `QuizController.php`, `views/cbt.php`, `public/assets/js/cbt-engine.js`, `features.js` |
| 5 | Phase 4 — Calendar, Profile/Settings, Print, Leaderboard, PWA | P2 | `views/settings.php`, `views/print.php`, `ProfileController.php`, `public/manifest.webmanifest` |
| 6 | Phase 5 — AbhyasOS design system tokens + mobile bottom nav | P2 | `public/assets/css/tokens.css`, `app.css`, `views/layout.php` |
| 7 | Phase 6 — Oracle Nginx + CF Real-IP + Full (Strict) SSL cutover | P1 | `deploy/nginx-abhyasos.conf`, `.env`, Cloudflare DNS |

---

## 4. Verification Checklist (Before Calling It "Complete")
- [ ] All PHP files pass `php -l` with 0 errors.
- [ ] Automated smoke test (`php -S` + curl/Playwright):
  - `/api/health` returns `ok: true`.
  - `/api/subjects?class=<cls>` returns exact right subjects for all 10 tracks (including `class11cbse` and `neet_jee`).
  - `/api/chapter?class=class12&subject=physics&id=1` returns full HTML notes, definitions, facts, tables, diagram, short/long Qs, `expected2027`, and `mcqs`.
  - `/api/chapter?...&topicId=physics-1-t2&tier=board` returns only matching topic/tier MCQs (never random chapter MCQs).
  - Model paper launches a scored CBT session end-to-end and records history.
  - Team invite returns the production `INVITE_BASE_URL/?team=CODE`.
  - Guest & signed-in flows work on both desktop (1280px) and mobile (390px) in Light/Dark/Sepia + HI/EN.
- [ ] Data completeness check confirms **1,110 / 1,110** chapters + `practice_bank` + `neet_jee_bank` + `model_papers` present on Oracle VM.
- [ ] XSS safety verified for rendered `fullNotesHtml` / `diagram.svgMarkup` (no raw `<script>` / `on*` handlers).
