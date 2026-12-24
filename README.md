# AbhyasOS — Bilingual Study & Exam-Prep Platform

<p align="center">
  <img src="abhyasos-logo-512.png" width="140" alt="AbhyasOS logo" />
</p>

**AbhyasOS** (`com.abhyasos.prep`) is an offline-first study, practice, and exam-preparation platform for **Class 6–12 Boards (BSEB, CBSE & State Boards), Humanities, Under-10th National Competitions (JNVST, Sainik School, RMS CET, NMMS, Olympiads), and NEET / JEE**.

The monorepo contains **three deployables** sharing one content catalog:
- **Web App (`apps/web/`):** Vite + TypeScript SPA on Cloudflare Pages (`https://abhyasos.dpdns.org`)
- **Android App (`apps/android/` + `apps/portal/`):** Native Kotlin/Java app (`minSdk 24`, `targetSdk 35`) with WebView study portal, on-device OCR/AI Tutor, Focus Mode sync & offline Class Bundle downloads
- **PHP Portal & API (`apps/php/`):** Zero-dependency PSR-4 PHP 8.2/8.3+ SSR portal & REST API for Oracle Cloud Free Tier

> **Master Plan, Roadmap & Architecture Reference:** See [docs/MASTER-PLAN.md](docs/MASTER-PLAN.md) (living plan — completed items are deleted directly from the plan as implemented).

## Screenshots

<p align="center">
  <img src="docs/store-screenshots/AbhyasOS_1_Dashboard.png" width="200" alt="Master Science & Entrances — student dashboard with exam countdown, syllabus ring and daily goal" />
  <img src="docs/store-screenshots/AbhyasOS_2_CBT_OMR.png" width="200" alt="Real CBT & OMR Practice — live MCQ test with timer and question palette" />
  <img src="docs/store-screenshots/AbhyasOS_3_Night_Reader.png" width="200" alt="Eye-Safe Night PDF Reader — offline NCERT notes with diagram-preserving dark mode" />
  <img src="docs/store-screenshots/AbhyasOS_4_Tracks_Languages.png" width="200" alt="Switch Tracks in One Tap — multi-track and Hindi/English medium selector" />
  <img src="docs/store-screenshots/AbhyasOS_5_Scorecard.png" width="200" alt="Track Accuracy & Focus — instant scorecard, streak shield and Android Focus Mode sync" />
</p>

Full-size 1080×1920 PNGs live in [`docs/store-screenshots/`](docs/store-screenshots/).  
**Privacy Policy:** [apps/web/public/privacy-policy.html](apps/web/public/privacy-policy.html) · **Incident SOP:** [docs/MASTER-PLAN.md](docs/MASTER-PLAN.md#63-incident--breach-response-sop-72-hour) · **Contact:** `admin.abhyasos@gmail.com`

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
│   └── php/                # Zero-dependency PHP 8.2/8.3+ SSR portal & REST API
├── packages/
│   ├── shared/             # Shared TypeScript modules compiled into web & portal
│   └── content-client/     # Worker/R2 fetch & edge cache client
├── services/
│   ├── content-api/        # Cloudflare Worker R2 API + WhatsApp OTP
│   └── firebase/           # firestore.rules, firebase.json & emulator tests
├── bundles/index.json      # Canonical SHA-256 catalog for 12 R2 class/addon bundles
├── scripts/                # Build, sync, audit, retag, R2 publish, PHP build & verify scripts
├── tests/                  # Playwright E2E specs & fixtures
├── docs/MASTER-PLAN.md     # Living Master Plan + architecture/security/syllabus reference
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

## PHP Portal Deploy (`apps/php/` — Oracle Cloud Ubuntu 24.04)

```bash
sudo apt update && sudo apt install -y nginx php8.3-fpm php8.3-sqlite3 php8.3-mysql php8.3-mbstring php8.3-xml php8.3-curl sqlite3
# Ubuntu 22.04: substitute php8.2-* and php8.2-fpm.sock in deploy/nginx-abhyasos.conf.

sudo mkdir -p /var/www/abhyasos
sudo rsync -av apps/php/ /var/www/abhyasos/
sudo chown -R www-data:www-data /var/www/abhyasos/database /var/www/abhyasos/data
cp /var/www/abhyasos/.env.example /var/www/abhyasos/.env
openssl rand -hex 32   # paste into JWT_SECRET=
```

- Keep `TRUST_CF_HEADER=0` (when Nginx restores `CF-Connecting-IP`) and `PASSWORD_RESET_DEV_RETURN_TOKEN=0` in production.
- **SQLite** (default): auto-creates tables via `database/schema.sqlite.sql`. **MySQL 8.0+**: set `DB_DRIVER=mysql` and load `database/schema.sql`.
- **Sync notes data & verify:**
  ```bash
  cd /var/www/abhyasos && bash deploy/setup-notes-data.sh --from-r2
  # From repo root:
  npm run build:php && npm run verify:php
  ```
- **Nginx + Cloudflare Full (Strict) SSL:** Save Origin Cert/Key to `/etc/ssl/cloudflare/abhyasos.{pem,key}`, enable `listen 443 ssl http2;` in `deploy/nginx-abhyasos.conf`, reload Nginx, and schedule daily DB backups via `deploy/backup-db.sh` (`0 3 * * *`).
- **First-Run Admin:** Visit `/admin` once to claim the first admin account (set `ADMIN_SETUP_TOKEN` in `.env` if desired); locks automatically after setup.
- **Key Endpoints:** `GET /api/health`, `/api/subjects`, `/api/taxonomy`, `/api/chapter`, `/api/feeds/app-release`, `POST /api/auth/register|login`, `GET /api/auth/me`, `/api/progress`, `POST /api/progress/sync`, `/api/quiz/generate|generate-from-paper|submit`, `/api/team/create|join`, `GET /api/team/{code}`, `/api/admin/overview`.

## Cloudflare Worker Content API (`services/content-api/`)

Single Worker + single R2 bucket (`abhyasos-content`) serving all roles:
- `GET /api/content/health` — Public health JSON (`whatsappConfigured: true|false`)
- `GET /api/content/<key>` — Public read for notes JSON & `bundles/index.json` (accepts `biology/ch01.json` or `notes_data/biology/ch01.json`)
- `GET /r2/<key>` — Public read for PDFs / ebooks
- `PUT /api/content/publish?path=<key>` — **Admin only** (RS256 Firebase ID token + `ADMIN_EMAILS` or Firestore `role == "admin"`, fail-closed)
- `POST /api/content/otp/whatsapp` — WhatsApp OTP delivery (uses `META_WHATSAPP_TOKEN` + `META_WHATSAPP_PHONE_ID` secrets)

```bash
cd services/content-api
npx wrangler login
npx wrangler r2 bucket create abhyasos-content   # one-time
npx wrangler secret put META_WHATSAPP_TOKEN
npx wrangler secret put META_WHATSAPP_PHONE_ID
npx wrangler deploy
npx wrangler tail                                # live logs
```

Bulk content publish from repo root:
```bash
PUBLISH_SOURCE_DIR="$TMPDIR/notes-publish" node scripts/publish-r2.mjs --full
npm run verify:content -- --live
```
Keep the R2 bucket private (no `r2.dev` public URL) so admin guards stay enforced through the Worker. Never store Meta tokens or service-account keys in Firestore or client code.

## GitHub Actions Releases & Secrets

Pushing to `main` or triggering **Build AbhyasOS Android APK** runs `.github/workflows/build-apk.yml` (security/parity checks, Gradle lint & tests, signed release APK, and GitHub Release `AbhyasOS-v<VERSION_NAME>-android-universal-release.apk`).

Required repository secrets:
- `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`
- Worker secrets (via `wrangler secret put` in `services/content-api/`): `META_WHATSAPP_TOKEN`, `META_WHATSAPP_PHONE_ID`
