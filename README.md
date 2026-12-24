# AbhyasOS — Bilingual Study & Exam-Prep Platform

<p align="center">
  <img src="abhyasos-logo-512.png" width="140" alt="AbhyasOS logo" />
</p>

**AbhyasOS** (`com.abhyasos.prep`) is an offline-first study, practice, and exam-preparation platform for **Class 6–12 Boards (BSEB, CBSE & State Boards), Humanities, Under-10th National Competitions (JNVST, Sainik School, RMS CET, NMMS, Olympiads), and NEET / JEE**.

The monorepo contains **three deployables** sharing one content catalog:
- **Web App (`apps/web/`):** Vite + TypeScript SPA on Cloudflare Pages (`https://abhyasos.dpdns.org`)
- **Android App (`apps/android/` + `apps/portal/`):** Native Kotlin/Java app (`minSdk 24`, `targetSdk 35`) with WebView study portal, on-device OCR/AI Tutor, Focus Mode sync & offline Class Bundle downloads
- **PHP Portal & API (`apps/php/`):** Zero-dependency PSR-4 PHP 8.2/8.3+ SSR portal & REST API for Oracle Cloud Free Tier

> **Single Source of Truth:** Project overview + living Master Plan + Reference are all merged into this file (`README.md`).

## Screenshots

<p align="center">
  <img src="docs/store-screenshots/AbhyasOS_1_Dashboard.png" width="200" alt="Master Science & Entrances — student dashboard with exam countdown, syllabus ring and daily goal" />
  <img src="docs/store-screenshots/AbhyasOS_2_CBT_OMR.png" width="200" alt="Real CBT & OMR Practice — live MCQ test with timer and question palette" />
  <img src="docs/store-screenshots/AbhyasOS_3_Night_Reader.png" width="200" alt="Eye-Safe Night PDF Reader — offline NCERT notes with diagram-preserving dark mode" />
  <img src="docs/store-screenshots/AbhyasOS_4_Tracks_Languages.png" width="200" alt="Switch Tracks in One Tap — multi-track and Hindi/English medium selector" />
  <img src="docs/store-screenshots/AbhyasOS_5_Scorecard.png" width="200" alt="Track Accuracy & Focus — instant scorecard, streak shield and Android Focus Mode sync" />
</p>

Full-size 1080×1920 PNGs live in [`docs/store-screenshots/`](docs/store-screenshots/).  
**Privacy Policy:** [apps/web/public/privacy-policy.html](apps/web/public/privacy-policy.html) · **Incident SOP:** [6.3 Incident SOP](#63-incident--breach-response-sop-72-hour) · **Contact:** `admin.abhyasos@gmail.com`

## Content & Subjects

- **79 subjects / 1,110 chapters** across Class 6–12 (Science, Maths, Social Science, Sanskrit, Hindi, English, Urdu RTL, and Class 11–12 Humanities) + `practice_bank`, `model_papers` (116 sets), and `neet_jee_bank` (12 exam-level banks).
- **Canonical storage:** Cloudflare R2 bucket `abhyasos-content` served via `services/content-api/` (`/api/content/*` & `/r2/*`) and indexed in `bundles/index.json` (**12 disjoint class/addon bundles**, `v2026.12.25-3`, per-file SHA-256).
- **APK/Web seed-shrink:** `apps/web/public/notes_data/` and `apps/android/app/src/main/assets/notes_data/` keep core-only index files (~1.3 MB); full class bundles download on demand via `ClassBundleManager` on Android.

## Key Features

- **Dashboard, Dual Board + NEET/JEE & Exam Countdown:** Board/NEET/JEE progress rings, NMC/NTA rationalised syllabus toggle, D3 analytics, 7-day study streak, daily targets, and live exam countdown.
- **Topic-Scoped Notes Reader & A4 Print Studio:** Strict topic-matched recall (zero random padding), bilingual Hindi/English/Urdu switching, SVG diagrams, formulas/tables, pure-white A4 Print/PDF export, and NCERT/BSEB e-book catalog.
- **6-Mode Quick Revision & Diagram Lab:** Spaced flashcards, due-today mistake book, weak-topic drills, rapid sprints, match pairs, true/false, and SVG diagram quizzes.
- **Live CBT Engine, OMR Mode & Team Tests:** Fullscreen timed mocks (`+4/-1` & BSEB 50% choice caps), Question Reports, and online/offline Team Test rooms (`exam_rooms`).
- **On-Device AI Tutor, OCR & Focus Sync:** Optional MediaPipe small AI model, ML Kit (Latin + Devanagari) + Tesseract (Urdu) OCR, offline TTS, Digital Wellbeing Focus panel, quick tile, and home-screen countdown widget.
- **Lazy Firebase & Encrypted Vault:** Deferred Auth/Firestore/App Check chunks on web, AES-GCM Keystore-backed credentials on Android, Zero-PII leaderboard, and admin feature controls.

## Repository Layout

```text
├── apps/
│   ├── web/                # Vite + TypeScript SPA (modular src/main.ts + src/ui/ + src/services/)
│   ├── portal/             # Shared WebView portal source compiled into Android assets
│   ├── android/            # Native Kotlin/Java Android app (com.bseb.revisionnotes / com.abhyasos.prep)
│   └── php/                # Zero-dependency PHP 8.2/8.3+ SSR portal & REST API (see apps/php/README.md)
├── packages/
│   ├── shared/             # Shared TypeScript modules compiled into web & portal
│   └── content-client/     # Worker/R2 fetch & edge cache client
├── services/
│   ├── content-api/        # Cloudflare Worker R2 API + WhatsApp OTP (see services/content-api/README.md)
│   └── firebase/           # firestore.rules, firebase.json & emulator tests
├── bundles/index.json      # Canonical SHA-256 catalog for 12 R2 class/addon bundles
├── scripts/                # Build, sync, audit, retag, R2 publish, PHP build & verify scripts
├── tests/                  # Playwright E2E specs & fixtures
└── .github/workflows/      # APK CI, secret scan (gitleaks) & daily JEE/NEET feed sync
```

## Common Commands

```bash
npm install
npm run dev              # Start web dev server (Vite :3000)
npm run build            # Build portal + sync core assets + Vite web build + parity check
npm run lint             # TypeScript type check (tsc --noEmit)
npm run lint:eslint      # ESLint across apps/ and packages/
npm run verify           # Run all local gates (TS, ESLint, build, parity, security, PHP JS/data)
npm run verify:content   # Verify bundles/index.json SHA-256 (pass -- --live for R2 check)
npm run verify:php       # Verify apps/php/data/notes_data/ completeness (1,110 chapters + 116 papers)
npm run build:php        # Minify apps/php/public/assets/{js,css} with esbuild
npm run security:check   # Manifest, FileProvider, R8/signing, CI & code security checks
npm run test:e2e         # Playwright E2E (CI / Chromium)
npm run cf:dev           # Local Cloudflare Worker dev (services/content-api/)
npm run cf:deploy        # Deploy Cloudflare Worker
```

## Build the Android App

Requirements: **JDK 21**, **Android SDK Platform 35**, **Build Tools 35.0.0**.

```bash
cd apps/android
./gradlew assembleDebug
# Release (requires KEYSTORE_FILE, KEYSTORE_PASSWORD, KEY_ALIAS, KEY_PASSWORD or ANDROID_* equivalents)
./gradlew assembleRelease
```

Release builds use `PlayIntegrityAppCheckProviderFactory` only (`firebase-appcheck-debug-testing` is `debugImplementation` via `src/debug/.../AppCheckInstaller.kt`). Never commit keystores or secrets.

## GitHub Actions Releases & Secrets

Pushing to `main` or triggering **Build AbhyasOS Android APK** runs `.github/workflows/build-apk.yml` (security/parity checks, Gradle lint & tests, signed release APK, and GitHub Release `AbhyasOS-v<VERSION_NAME>-android-universal-release.apk`).

Configure repository secrets:
- `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`
- Worker secrets (in `services/content-api/` via `wrangler secret put`): `META_WHATSAPP_TOKEN`, `META_WHATSAPP_PHONE_ID`

---

# Master Plan, Roadmap & Reference

> **Living Plan Rule (MANDATORY):**  
> Jab bhi is file ka koi plan item, improvement, ya feature **implement aur verify** ho jaye, usey yahan **checked-off mark karke mat chhodo — seedha is file se DELETE kar do**. Is file ke planning sections (Parts 1–5) me **sirf pending / remaining kaam** rahega. Part 6 permanent reference hai (tabhi update karein jab architecture/contract badle).

**Synced Base:** Branch `php-sync` fast-forwarded to `origin/main` (`29e2c89`, tag `v2026.12.25.023234-303`) · **Last pruned:** 2026-12-25

---

## Table of Contents

- [Part 1 — Immediate Sync, CI & Repo Hygiene (Pending)](#part-1--immediate-sync-ci--repo-hygiene-pending)
- [Part 2 — Android App (`apps/android/`) Improvement Plan (Level-by-Level)](#part-2--android-app-appsandroid-improvement-plan-level-by-level)
- [Part 3 — Web (`apps/web/`) & Portal (`apps/portal/`) Improvement Plan](#part-3--web-appsweb--portal-appsportal-improvement-plan)
- [Part 4 — PHP Portal (`apps/php/`) Verification & Deployment](#part-4--php-portal-appsphp-verification--deployment)
- [Part 5 — Content Enrichment & Phase 10 Missing Items](#part-5--content-enrichment--phase-10-missing-items)
- [Part 6 — Permanent Reference](#part-6--permanent-reference)
  - [6.1 Architecture Contract & Class Bundles](#61-architecture-contract--class-bundles)
  - [6.2 Data Ownership & Firestore Security Invariants](#62-data-ownership--firestore-security-invariants)
  - [6.3 Incident & Breach Response SOP (72-Hour)](#63-incident--breach-response-sop-72-hour)
  - [6.4 Repo Structure (Post-Split Source-of-Truth vs Generated)](#64-repo-structure-post-split-source-of-truth-vs-generated)
  - [6.5 Design Grammar & Active Theme Palettes](#65-design-grammar--active-theme-palettes)
  - [6.6 Syllabus, Content Catalog & Exam Feed Reference](#66-syllabus-content-catalog--exam-feed-reference)
  - [6.7 Open Owner Checks, Environment Blockers & Non-Goals](#67-open-owner-checks-environment-blockers--non-goals)

---

## Part 1 — Immediate Sync, CI & Repo Hygiene (Pending)

1. **Merge `php-sync` → `main` & confirm CI green:**
   - Confirm `.github/workflows/build-apk.yml` passes (especially Android Gradle compile/lint for the new `src/debug` & `src/release` `AppCheckInstaller.kt` files).
2. **Add GitHub Actions CI job for `apps/php/` & `services/content-api/`:**
   - Currently `verify-local.mjs` runs PHP JS syntax + `verify-php-data.php` locally, but `.github/workflows/build-apk.yml` (or a new `.github/workflows/php-ci.yml`) has **zero** `php -l` sweep across `apps/php/**/*.php` and zero `services/content-api/` type/smoke check.
3. **Clean up unused root helper file if obsolete:**
   - Verify whether `abhyasos-logo-1x1.html` is still needed or can be deleted (keep `abhyasos-logo-512.png`/`.svg` used by `README.md`).

---

## Part 2 — Android App (`apps/android/`) Improvement Plan (Level-by-Level)

*Scope:* `apps/android/` (56 main Kotlin/Java files, ~37.7k lines, 3 unit test files).  
*Note:* Android SDK/Gradle is not installed in Termux — every Kotlin/Gradle change must be confirmed by `.github/workflows/build-apk.yml`.

### Level 1 — Security & Origin Hardening (P0)
1. **Migrate WebViews to `WebViewAssetLoader` & disable `allowFileAccess` (`MainActivityWebView.kt:239`):**
   - All 4 WebViews currently set `ws.allowFileAccess = true` and load `file:///android_asset/`.
   - Serve assets through `androidx.webkit.WebViewAssetLoader` (`https://appassets.androidplatform.net/assets/...`), then set `ws.allowFileAccess = false` for stronger origin isolation and standards-compliant `fetch`/CORS.
2. **Verify Play Integrity App Check enforcement in Firebase Console:**
   - Release APKs now install only `PlayIntegrityAppCheckProviderFactory` (via `src/release/.../AppCheckInstaller.kt`). Confirm release keystore SHA-256 fingerprints are registered before enabling enforcement.
3. **Update `MainActivity.kt` stale AppCheck comment (`L479–485`)** to match `AppCheckInstaller` source-set split.
4. **Tighten ProGuard keep rules (`proguard-rules.pro`):**
   - Replace blanket `-keep class ... { *; }` rules (`OfflineAiTutorEngine`, `MlKitOcrHelper`, `UrduOcrHelper`, `PdfExportHelper`, `FloatingAiTutorService`, `FirebaseCommunityStore`, `autovalue.shaded.**`) with minimal entry-point / `@JavascriptInterface` keeps, verified by release R8 + runtime smoke test.

### Level 2 — Memory, Startup & APK Size (P1 — Low-End 2–3 GB RAM Phones)
1. **Eliminate 4 simultaneous live WebViews (`MainActivityWebView.kt:337–356`):**
   - `dashboardWebView`, `notesWebView`, `revisionWebView`, and `testsWebView` each load the **2.9 MB `portal/` bundle** (`exam_portal.js` 1.7 MB + `exam_portal.css` 275 KB) and each attach **2 bridge interfaces (`AndroidBridge` + `NativeBridge`)**.
   - Step A: Lazy-create tab WebViews on first visit instead of booting all 4 in `onCreate()`.
   - Step B: Add `onTrimMemory(level)` / `onLowMemory()` to `BsebNotesApplication.kt` and `MainActivity.kt` to release inactive tab WebViews, pause TTS/timers, and drop Tesseract/MediaPipe caches under memory pressure.
   - Step C: Long-term evaluate consolidating into a single WebView with client-side tab switching; remove duplicate `NativeBridge` alias once portal JS references only `AndroidBridge`.
2. **Remove `runBlocking` from JS bridge & community paths (ANR risk):**
   - Migrate `MainActivity.kt:1419,1831`, `FirebaseCommunityStore.kt:38`, and `BridgeStudyAndPrint.kt:39,58,66,75,85,93` (`runBlocking(Dispatchers.IO)`) to async callback/Promise bridge methods (`evaluateJavascript` / `WebMessageListener`). Keep synchronous `@JavascriptInterface` strictly for fast in-memory/pref reads.
3. **Shrink download size (ABI splits / AAB + WOFF2 Urdu font):**
   - Currently ships a fat universal APK (`arm64-v8a` + `armeabi-v7a`) containing Tesseract4Android (`4.7.0`) and MediaPipe GenAI (`0.10.22`) native libs. Emit **per-ABI APKs** (GitHub Releases) and/or **AAB** (Play Store).
   - Switch bundled `assets/fonts/NotoNastaliqUrdu.ttf` (~690 KB, checked in `build.gradle.kts:285`) to `NotoNastaliqUrdu.woff2` (~268 KB, matching web & PHP — saves ~420 KB).
   - Add `androidx.profileinstaller:profileinstaller` + Baseline Profile for faster cold start on budget ARM phones.
4. **Add free disk-space check before Class Bundle download (`ClassBundleManager.kt`):**
   - Path-traversal & SHA-256 checks are already present; add `File.usableSpace` / `StatFs` guard (with friendly low-storage message + Wi-Fi warning for the 78 MB `neet-jee-bank` addon) and resume support check.

### Level 3 — Android 15/16 Readiness & UX (P1)
1. **Verify edge-to-edge consistency (`targetSdk = 35` → prep `36`):**
   - Audit `MainActivity`, `SettingsActivity`, and `CrashReportActivity` with `enableEdgeToEdge()` across Light/Dark themes, landscape cutouts, and 3-button vs gesture nav bars.
2. **Enable predictive back (`android:enableOnBackInvokedCallback="true"`):**
   - Only after verifying every `OnBackPressedCallback` flow (`MainActivityThemeAndChrome.kt:900`) and WebView back stack works smoothly with Android 14+ predictive back animations.
3. **Harden `FloatingAiTutorService.kt` (923 lines):**
   - Handle `POST_NOTIFICATIONS` denial gracefully, `SYSTEM_ALERT_WINDOW` revocation mid-session, and FGS `specialUse` timeouts cleanly on Android 14/15+.

### Level 4 — Modularization, Hygiene & Test Coverage (P2)
1. **Split largest Kotlin files incrementally:**
   - `MainActivity.kt` (2,706 lines), `MainActivityEbooksAndPdf.kt` (1,500), `MainActivityNotesBrowser.kt` (1,352), `PrintCssBuilder.kt` (1,301), `GoogleSignInManager.kt` (1,289), `AdminPanelManager.kt` (1,286), `MainActivityChapterAndPdfPicker.kt` (1,189), `BridgeProfileFocusAndCommunity.kt` (1,111), `MainActivityThemeAndChrome.kt` (1,103), `MainActivityNotices.kt` (1,101).
2. **Strip duplicated imports across `MainActivity*.kt` extension files & add `ktlint`/`detekt` to CI:**
   - Almost every `MainActivity*.kt` repeats ~100 lines of unused imports (`runBlocking`, `OnBackPressedCallback`, `WindowInsetsCompat`, etc.).
3. **Expand Android unit tests (currently only 3 files):**
   - Add pure-JVM unit tests (run cleanly even without Robolectric native libs!) for:
     - `ClassBundleManager` SHA-256 verification, corrupt file rejection, and path-traversal rejection.
     - `PrintScriptBuilder` topic-recall stopwords & strict topic filtering parity with web/PHP.
     - `AppPreferences` migrations (`*11` → `*cb11`) and `EncryptedAuthPrefs` fallback behavior.
     - `GitHubUpdater` APK version comparison & signature verification.
     - `OfflineAiTutorEngine` empty-model & malformed-output safety.

### Level 5 — Dependency & Namespace Modernization (P3)
1. **Incremental dependency bumps (CI-gated, one group per PR):**
   - `firebase-bom:33.1.2`, `androidx.activity-ktx:1.9.3`, `kotlinx-coroutines-android:1.8.1`, `androidx.credentials:1.3.0`, `com.google.mediapipe:tasks-genai:0.10.22`.
2. **Cosmetic namespace mismatch (hold unless major release):**
   - Kotlin namespace `com.bseb.revisionnotes` vs `applicationId = "com.abhyasos.prep"`. Do NOT rename `applicationId` casually on existing installs (Play Store / update signing break).

---

## Part 3 — Web (`apps/web/`) & Portal (`apps/portal/`) Improvement Plan

1. **Modularize `apps/portal/portalRuntime.js` (21,012 lines + `portal.css` 5,477 lines):**
   - Mirror the exact modular split completed on `apps/web/src/main.ts` (33k → 4,978 lines): extract UI builders, CBT grading/session helpers, notes reader helpers, and event binders into ES modules compiled by `scripts/build-portal.mjs`. Gate each step with `sync-and-manifest.mjs --check` + `test-portal-boot.mjs`.
2. **Break down remaining oversized TypeScript / CSS files:**
   - `packages/shared/utils/examPackUiShared.ts` (3,232 lines), `apps/web/src/ui/firebaseCloudEvents.ts` (2,747 lines), and `apps/web/src/styles/04..08-*.css` (2,500–3,200 lines each).
3. **ESLint warning burn-down (post-ignore fix):**
   - Audit and fix remaining `no-unused-vars` warnings across `apps/` and `packages/` so warnings stay near 0.
4. **Optional CSS `@layer` migration (deferred):**
   - Use `@layer base, components, state, a11y;` (keep `00-tokens-and-themes.css` unlayered so portal CSS stays identical). Gate strictly on automated per-theme screenshot diffs (15 themes × web + portal).
5. **Boot performance follow-up (web SPA):**
   - Consider moving `subjects_index.json` (308 KB) off critical signed-out boot path and trimming unnecessary gate re-renders on async boot updates.

---

## Part 4 — PHP Portal (`apps/php/`) Verification & Deployment

*Local Phases 0–5 parity and Phases 0–3 device optimization are implemented (including rebuilt `dist/` and passing `verify-php-data.php` 4/4). Remaining:*

1. **Run Multi-Viewport Device Verification Suite (Playwright + Chromium against `php -S`):**
   - `320×568`: zero horizontal overflow on all 14 routes; topbar fits; modals scrollable; KaTeX/tables scroll inside cards.
   - `360×800` & `390×844` (`hasTouch: true`): inputs `font-size >= 16px` (no iOS zoom); touch targets `>= 44px`; CBT setup collapses & mobile palette drawer works.
   - `844×390` (landscape phone): `.bottom-nav` hidden, compact topbar preserves content height.
   - `768×1024` & `1024×768`: balanced 2-col grids & nav transitions.
   - `1280×800` & `1600×900`: `.notes-prose <= 960px`, `.all-mcqs-grid` 2 columns.
   - Slow 3G + 4× CPU + Offline check: `/dashboard` does NOT fetch `notes-reader.js`/`cbt-engine.js`/`katex.min.js`; opened chapter renders offline; `/api/auth/me` NOT cached in SW.
   - `media: 'print'`: CBT result `<h2>` visible, no clipped `.card` blocks, `body.print-bw` without `filter: grayscale()`.
2. **Oracle Cloud Free Tier Deployment & Cutover (Phase 6):**
   - Set production `server_name`, PHP-FPM socket (`php8.3-fpm.sock` on Ubuntu 24.04), `application/manifest+json` gzip type, Cloudflare `set_real_ip_from` + `CF-Connecting-IP` in `deploy/nginx-abhyasos.conf`.
   - Production `.env`: `APP_ENV=production`, strong `JWT_SECRET`, `INVITE_BASE_URL`, `CORS_ALLOWED_ORIGINS`, `TRUST_CF_HEADER=0`, `PASSWORD_RESET_DEV_RETURN_TOKEN=0`.
   - Enable daily backup cron (`deploy/backup-db.sh`), Cloudflare DNS proxied `A` record, SSL **Full (Strict)** Origin Certificate.
   - Live smoke test: `/api/health`, login/logout (`Secure; HttpOnly; SameSite=Lax`), CSRF, chapter load, CBT submit, team invite, and Android API integration decision (offline APK assets → Oracle `/api/*` recommended).
3. **Optional modular split of `apps/php/public/assets/js/admin.js` (2,112 lines) and `core.js` (1,979 lines)** as PHP features expand.

---

## Part 5 — Content Enrichment & Phase 10 Missing Items

### 5.1 Notes & Question Enrichment Remaining Work
*Guardrail: R2 (`/api/content/*`) is canonical; `apps/web/public/notes_data/` and `apps/android/.../assets/notes_data/` stay core-only (1.3 MB).*

- **Immediate Live R2 Batch** (requires `$TMPDIR/notes-publish` + admin `FIREBASE_ID_TOKEN`):
  1. `node scripts/retag-question-topics.mjs --dir "$TMPDIR/notes-publish" --dry-run --report /tmp/retag-r2.json` (then apply without `--dry-run`)
  2. `node scripts/normalize-content-schema.mjs --dir "$TMPDIR/notes-publish"`
  3. `node scripts/audit-content-quality.mjs --dir "$TMPDIR/notes-publish" --out /tmp/audit-r2-after.json`
  4. `BUNDLE_SOURCE_DIR="$TMPDIR/notes-publish" node scripts/build-bundle-index.mjs` → `PUBLISH_SOURCE_DIR="$TMPDIR/notes-publish" node scripts/publish-r2.mjs` → `npm run verify:content -- --live`
- **Phase 1 remaining gaps:** Root Class 12 BSEB languages (`english/` 31, `hindi/` 31, `urdu/` 22 — 84 files missing `fullNotesHtml`, 175/175 MCQs missing `explanation`/`questionEn`); `root_phys` (28 MCQ, 6 SQ, 3 LQ missing EN); `model_papers` (1,012 MCQ, 302 SQ missing EN; normalize `lq` `answer` → `answerPoints`).
- **Phase 2 (Class 10 & 12 boards):** Deepen notes from ~3 KB → **12k–20k chars/lang** + replace **84% templated MCQs** (11,647/13,870) and **83% templated SQs** (2,487/2,997) with real board-style questions, diagrams, and `expected2027`.
- **Phase 3 (`practice_bank`):** Expand **15 thin files (<30 Qs):** `physics6–10`, `chemistry6–10`, `biology6–10` → 60–80 Qs each; honest non-PYQ `year`/tag metadata.
- **Phase 4 (Class 11, 9, 6–8):** Wave A (Class 11 Science/Math 56 ch, 10k–16k), Wave B (Class 11 Arts/Lang 162 ch), Wave C (Class 9 118 ch, 8k–12k), Wave D (Class 6–8 325 ch, 5k–8k).
- **Phase 5 (`neet_jee_bank`):** 39,584 Qs (76.8% combinatorial stems) → add `stemClusterId`/`qualityTier` (soft-demote drills), add **Physics (1,200+)** & **Math (1,200+)** solved numericals + **Biology (800+)** NCERT exception traps + optional `solutionSteps`.
- **Safety rules:** Additive backward-compatible keys only; **zero fabricated PYQ years**; XSS-safe sanitized HTML/SVG; keep clean `$TMPDIR/notes-raw` backup; publish in isolated waves.

### 5.2 Phase 10 Missing Items (Pending Only)

| Phase | Item | Status / Action |
|---|---|---|
| **10B** | Seed-shrink integrity live check | Run `npm run verify:content -- --live` and confirm `missing=0 stale=0`; keep `tests/fixtures/notes_data` < 30 MB |
| **10C** | Class 11 missing ebook maps (`hindibseb11`, `englishbseb11`) | ⏳ Blocked on official BSEB PDFs/chapter lists (never guess — use `{ "mappingStatus": "needs-source", "chapters": [] }` if unverified) |
| **10D** | CBSE Class 11 **Urdu Elective (003)** | ⏳ Blocked on official rationalised syllabus/chapter list (never fabricate chapters) |
| **10E** | Level 3 strict exam engine + analytics | Build `TestRules` (`negativeMark`, `sectionTimers`, `choiceCap`, `showAnalytics`), shared `scoreExamAttempt()` (BSEB choice cap → wrong penalty → never penalize skipped), per-section auto-submit timers, review screen, `scripts/test-exam-scoring.mjs`, + 1 e2e test |
| **10F** | Playwright auth emulator (remove 2 `test.fixme`) | Add `emulators.auth` (9099) + `firestore` (8080) to `services/firebase/firebase.json`, test-only `VITE_USE_AUTH_EMULATOR=1`, seed `ci_student_1`/`ci_admin_1`, un-fixme `tests/e2e-glitch-scan.spec.mjs:537,570` |
| **10G** | Full release rehearsal | Run `npm run verify`, `npm run verify:content -- --live`, `npm run test:e2e`, and CI APK/Release |

---

## Part 6 — Permanent Reference

### 6.1 Architecture Contract & Class Bundles

- **Production Endpoints:**
  - `GET https://abhyasos.dpdns.org/api/content/<key>` — Notes JSON, `bundles/index.json`
  - `GET https://abhyasos.dpdns.org/r2/<key>` — PDFs / ebooks (same bucket `abhyasos-content`)
  - `PUT https://abhyasos.dpdns.org/api/content/publish?path=<key>` — Admin publish (RS256 Firebase ID token + admin allowlist/role, fail-closed)
  - `POST https://abhyasos.dpdns.org/api/content/otp/whatsapp` — WhatsApp OTP (Meta token = Worker secret)
  - `GET https://abhyasos.dpdns.org/api/content/health` — `{ok:true,...}` JSON
- **Config Precedence:** `VITE_CONTENT_API_URL` / `VITE_R2_PUBLIC_URL` → Firestore `app_config/content_cdn` → hardcoded defaults above (mirrored literally in `examPackUiShared.ts`, `portalRuntime.js`, `MainActivityWebView.kt`).
- **Fetch Order (offline-safe):** Installed bundle / edge cache (fresh < TTL) → Worker `/api/content/<key>` → R2 `/r2/<key>` → bundled assets → stale cache fallback.
- **Cache TTL:** Default **168 h (7 days)**, clamped `1–720 h`. Web: IDB (`abhyasos_edge_content_v1`) + CacheStorage (`abhyasos-edge-cdn-v1`). Portal: native `filesDir/class_bundles/<bundleId>/` (`.hashes.json` record via `ClassBundleManager`) + CacheStorage fallback (`abhyasos-edge-content-v1`).
- **Class Bundles (12 disjoint bundles, OTA retired 2026-12-21):**
  `core` (6 files, 0.8 MB), `class6` (102), `class7` (111), `class8` (112), `class9` (118), `class10` (118), `class11` (218), `class12` (181), `class12cbse` (95), `practice-bank` (79), `model-papers` (31), `neet-jee-bank` (12, ~78 MB Wi-Fi confirm).
  - Generator: `node scripts/build-bundle-index.mjs` → `bundles/index.json` (per-file SHA-256).
  - Publish: `node scripts/publish-r2.mjs` (`--dry-run`, `--only <subj>`, `--file <path>`, `--full`).
  - App-update channel (`update_router.json`) stays separate from content bundles.

### 6.2 Data Ownership & Firestore Security Invariants

- **Content DB → Cloudflare R2 (`abhyasos-content`):** Stateless, public-read, admin-PUT notes/banks/model papers/ebooks/bundles. **User data NEVER goes to R2.**
- **User DB → Firebase Firestore (LOCKED; D1 migration out of scope):** `users/{uid}` (+ `vault_state`, `test_history`, `chapter_progress`, `bookmarks`, `focus_logs`, `feature_grants`), `topper_showcase`, `district_roster`, `exam_rooms`, `app_config`, `system_config`, `question_bank`, `question_overrides`, `crash_reports`, `admin_audit`, `data_deletion_requests`, `uninstall_requests`, `custom_roles`, `community_config`, `public_notes`.
- **On-Device Only:** Local AES-GCM/Keystore vault (`EncryptedAuthPrefs`), downloaded notes/bundle cache, OCR/AI models (`filesDir/ai_models/`, `tessdata/`), local crash logs.
- **6 Core Firestore Invariants:**
  1. Strict PII isolation (`users/{uid}` readable only by owner or verified `isAdmin()`).
  2. Zero self-role escalation (`role == "student"` on create; immutable `role/uid/email/createdAt` on update).
  3. Verified email gate (`email_verified == true`).
  4. Strict mentor district boundary on `district_roster/{uid}`.
  5. Temporal integrity (`createdAt`/`updatedAt == request.time`).
  6. Schema/size bounds (`hasOnly(...)` / `affectedKeys().hasOnly(...)`).

### 6.3 Incident & Breach Response SOP (72-Hour)

**Owner / Security Contact:** `admin.abhyasos@gmail.com`  
**Scope:** Web (`apps/web/`), Android (`com.abhyasos.prep`), Firebase Auth/Firestore, Cloudflare Worker/R2 (`services/content-api/`), PHP Portal (`apps/php/`).

1. **Detection Sources:** Firestore `crash_reports`, quota/rules `permission-denied` spikes, anomalous `users`/`admin_audit`/`data_deletion_requests`, Cloudflare Worker 4xx/5xx surges, GitHub secret-scanning/Dependabot alerts.
2. **Immediate Containment:**
   - Rotate compromised Firebase credentials / revoke refresh tokens; rotate `META_WHATSAPP_TOKEN` & `META_WHATSAPP_PHONE_ID` via `wrangler secret put`; rotate `JWT_SECRET` / DB creds on PHP host.
   - Disable impacted surfaces immediately via `app_config/feature_controls` or `app_config/auth_settings`.
   - Roll back bad R2 bundle/index & purge Cloudflare edge cache.
   - Snapshot `admin_audit`, `crash_reports`, `data_deletion_requests`, Worker logs, and CI run logs **before** mutating state.
3. **Notification Timeline:**
   - **T + 0–24h:** Internal triage, scope confirmation, containment.
   - **T <= 72h:** Notify affected users (parents/guardians for minors) + **Data Protection Board of India (DPDP Act)**.
   - **CERT-In:** Report qualifying cyber security incidents within the statutory window (**6 hours**).
4. **Post-Incident Review Fields:** Incident ID/Date, Detected at, Contained at, Notified at, Root Cause, Affected Data/Users, Containment Actions, Preventive Controls Added.

### 6.4 Repo Structure (Post-Split Source-of-Truth vs Generated)

| Source of Truth (edit by hand) | Purpose |
|---|---|
| `apps/web/` | Vite SPA (HTML/TS/CSS; `main.ts` + modular `src/ui/`, `src/services/`, `src/styles/`) |
| `apps/portal/` | Android WebView portal source (`portalRuntime.js`, `portal.css`, `index.ts`) |
| `apps/android/` | Native Kotlin/Java Android app (`com.bseb.revisionnotes` namespace / `com.abhyasos.prep` appId) |
| `apps/php/` | Zero-dependency PHP SSR + REST portal (Oracle Free Tier target) |
| `packages/shared/` | Shared TS logic/data/types compiled into web & portal |
| `packages/content-client/` | Worker/R2 fetch & caching client |
| `services/content-api/` | Cloudflare Worker (R2 API + WhatsApp OTP) |
| `services/firebase/` | `firestore.rules`, `firebase.json`, emulator tests |
| `scripts/` | Build, sync, audit, publish, verify, security scripts |
| `bundles/index.json` | Canonical R2 class-bundle catalog (`v2026.12.25-3`) |
| `update_router.json` | OEM app-update router config |

**Generated (do NOT hand-edit):** `apps/web/dist/`, `apps/web/public/notes_data/` (core-only mirror), `apps/android/app/src/main/assets/notes_data/` (core-only mirror), `apps/android/app/src/main/assets/portal/exam_portal.{js,css}`, `apps/php/public/assets/{js,css}/dist/`.

### 6.5 Design Grammar & Active Theme Palettes

- **Layout:** Spacing `4/8/12/16/24/32 dp`; radii: cards/sheets `16dp`, modals `20dp`, buttons `10dp`, pills `999dp`; topbar `56dp`; touch targets `>= 44–48dp`; max readable width `720dp` (phone) / `960dp` (tablet+); breakpoints: phone `<= 430`, tablet `431–960`, desktop `> 960`.
- **Single Source Palette Tokens (`theme-palette.css`):** `--bg-app`, `--bg-card`, `--bg-elevated`, `--text-primary`, `--text-secondary`, `--border-subtle`, `--brand` (`#10B981` emerald on dark, `#059669` on light), `--accent-spark` (`#06B6D4` cyan), `--ok`, `--warn`, `--danger` + `-soft/-ink` variants.
- **7 Active Palettes:** Obsidian Dark (`abhyas-dark`), Studio Light (`abhyas-light`), Cyber (`cyber`), Eye-Shield (`eye-shield`), Editorial (`editorial`), Sepia (`sepia`), Midnight Slate (`midnight`/`navy`).

### 6.6 Syllabus, Content Catalog & Exam Feed Reference

- **Class 6–10 SST & Sanskrit:** `socialscience6–10` & `sanskrit6–10` (10 subjects, 168 chapters, ~3,360 MCQs; generators `scripts/generate-sst-sanskrit.mjs`, `scripts/generate-classes-6to9.mjs`).
- **Class 11 Dual-Board Sets:**
  - `CBSE11`: `*cb11` (PCMB shared NCERT + Aaroh/Vitan Hindi, Hornbill/Snapshots English, Nai Awaz Urdu 18 ch).
  - `BSEB11`: `*bseb11` (PCMB shared + Digant-1 Hindi 27 ch, Rainbow-1 English 32 ch, BSEB Urdu 12 ch).
  - Note: No authentic board PYQs for Class 11 (labelled `NCERT` / `NCERT Exemplar`). `hindibseb11` & `englishbseb11` lack public static PDF URLs.
- **Class 12 CBSE (`*cb12`) & Humanities (`history/politicalscience/economics` 11–12):**
  - Filtered rationalised NCERT sets for PCMB + authored `hindicb12` (16), `englishcb12` (15), `urducb12` (13). Humanities: 72 chapters across 6 board-neutral IDs (`scripts/generate-class12-cbse.mjs`, `scripts/generate-humanities.mjs`).
- **Under-10th India Competition Tracks (11 Exam Packs):**
  - Top Level (6): `navodaya_jnvst`, `sainik_school`, `rms_cet`, `nmms_scholarship`, `junior_olympiads` (NSEJS→IJSO), `ioqm_imo`.
  - Foundation/State (4): `simultala`, `amu_entrance`, `jmi_entrance`, `emrs_selection`. Private: `private_school_olympiads` (SOF/SilverZone/Unified/Kangaroo/Bebras). (Note: NTSE on-hold post-2021; KVPY discontinued 2022.)
- **Dual Board + NEET/JEE (`board_neet_jee`):** Common NCERT progress + per-exam rings (Board 116 / NEET 80 / JEE 75 current chapters), NMC/NTA rationalised deleted-chapter filter (`syllabusScope.ts`, display-only toggle), timed mock (`NEET 180Q` / `JEE 75Q` `+4/-1`, lazy per-subject load), Mistake Book loop, time-per-question analysis, heatmap/weak-chapters/quadrant/false-completion alerts, Team Test (`exam_rooms` online + offline seed code), Question Reports (`question_reports`), and unified Notices page.
- **Official Feeds Auto-Sync (`.github/workflows/jee-official-sync.yml`, daily):**
  - `scripts/fetch-jee-official.mjs` → `jee_official_feed.json` (JEE Adv 2007–present, JEE Main NTA).
  - `scripts/fetch-neet-official.mjs` → `neet_official_feed.json` (NEET 2020 archive + latest notices). Failed fetch never wipes previous data.
- **PCMB All-Types Bank (`neet_jee_bank/`, 12 files, ≥3,000 Qs/file):** Exam-specific difficulty weights (`easy/normal/hard`) + `scripts/add-chemistry-numericals.mjs` (≥500 numericals per Chemistry file: 628–686 each).

### 6.7 Open Owner Checks, Environment Blockers & Non-Goals

- **Manual Owner Checks:**
  1. Confirm Cloudflare Worker secrets `META_WHATSAPP_TOKEN` & `META_WHATSAPP_PHONE_ID` (`wrangler secret list`) if WhatsApp OTP is used.
  2. Run 1 manual browser TTL test for expired IDB/CacheStorage refetching from Worker/R2.
  3. Confirm Cloudflare Pages Compression (Brotli + Gzip) stays enabled in dashboard.
  4. Provide official PDFs/chapter lists for `hindibseb11`, `englishbseb11`, and CBSE Class 11 `Urdu Elective (003)` (if available).
- **Termux Sandbox Blockers (must run on desktop/CI):** Firestore emulator (needs JDK 21+; Termux has JDK 17), Android Gradle compile/lint/APK/Robolectric tests (no Android SDK; Robolectric native runtime lacks aarch64), Cloudflare `wrangler` deploy (`workerd` unsupported on Android).
- **Explicit Non-Goals:** Re-bundling 164–188 MB `notes_data` into APK/repo; fabricating PYQ years or unverified Urdu/BSEB chapters; Firestore → D1 migration; re-enabling retired content OTA signing; hardcoded test auth tokens in production.
