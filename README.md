# AbhyasOS — Bilingual Study & Exam-Prep Platform

<p align="center">
  <img src="abhyasos-logo-512.png" width="140" alt="AbhyasOS logo" />
</p>

**AbhyasOS** (`com.abhyasos.prep`) is an offline-first study, practice, and exam-preparation platform for **Class 6–12 Boards (BSEB, CBSE & State Boards), Humanities, Under-10th National Competitions (JNVST, Sainik School, RMS CET, NMMS, Olympiads), and NEET / JEE**.

The monorepo contains **two deployables** sharing one content catalog:
- **Android App (`apps/android/`):** Native Kotlin/Java app (`minSdk 24`, `targetSdk 35`) with bundled WebView study portal, on-device OCR/AI Tutor, Focus Mode sync and offline study
- **PHP Portal & API (`apps/php/`):** Zero-dependency PSR-4 PHP 8.2/8.3+ SSR portal & REST API on Oracle Cloud Free Tier (`https://abhyasos.dpdns.org`)

## Screenshots

<p align="center">
  <img src="docs/store-screenshots/AbhyasOS_1_Dashboard.png" width="200" alt="Master Science & Entrances — student dashboard with exam countdown, syllabus ring and daily goal" />
  <img src="docs/store-screenshots/AbhyasOS_2_CBT_OMR.png" width="200" alt="Real CBT & OMR Practice — live MCQ test with timer and question palette" />
  <img src="docs/store-screenshots/AbhyasOS_3_Night_Reader.png" width="200" alt="Eye-Safe Night PDF Reader — offline NCERT notes with diagram-preserving dark mode" />
  <img src="docs/store-screenshots/AbhyasOS_4_Tracks_Languages.png" width="200" alt="Switch Tracks in One Tap — multi-track and Hindi/English medium selector" />
  <img src="docs/store-screenshots/AbhyasOS_5_Scorecard.png" width="200" alt="Track Accuracy & Focus — instant scorecard, streak shield and Android Focus Mode sync" />
</p>

Full-size 1080×1920 PNGs live in [`docs/store-screenshots/`](docs/store-screenshots/).  
**Privacy Policy:** [apps/php/public/privacy-policy.html](apps/php/public/privacy-policy.html) · **Contact:** `admin.abhyasos@gmail.com`

## Content & Subjects

- **79 subjects / 1,110 chapters** across Class 6–12 (Science, Maths, Social Science, Sanskrit, Hindi, English, Urdu RTL, and Class 11–12 Humanities) + `practice_bank`, `model_papers` (116 sets), and `neet_jee_bank` (12 exam-level banks).
- **Canonical storage:** PHP `NOTES_DATA_DIR` (`apps/php/data/notes_data/`), served by the PHP server at `https://abhyasos.dpdns.org/api/content/<path>`.
- **APK seed-shrink:** `apps/android/app/src/main/assets/notes_data/` keeps core-only index files; full chapters and banks are fetched from `/api/content/` on demand.

## Key Features

- **Dashboard, Dual Board + NEET/JEE & Exam Countdown:** Board/NEET/JEE progress rings, NMC/NTA rationalised syllabus toggle, D3 analytics, 7-day study streak, daily targets, and live exam countdown.
- **Topic-Scoped Notes Reader & A4 Print Studio:** Strict topic-matched recall (zero random padding), bilingual Hindi/English/Urdu switching, SVG diagrams, formulas/tables, pure-white A4 Print/PDF export, and NCERT/BSEB e-book catalog.
- **6-Mode Quick Revision & Diagram Lab:** Spaced flashcards, due-today mistake book, weak-topic drills, rapid sprints, match pairs, true/false, and SVG diagram quizzes.
- **Live CBT Engine, OMR Mode & Team Tests:** Fullscreen timed mocks (`+4/-1` & BSEB 50% choice caps), Question Reports, and online/offline Team Test rooms (`exam_rooms`).
- **On-Device AI Tutor, OCR & Focus Sync:** Optional MediaPipe small AI model, ML Kit (Latin + Devanagari) + Tesseract (Urdu) OCR, offline TTS, Digital Wellbeing Focus panel, quick tile, and home-screen countdown widget.
- **Lazy Firebase & Encrypted Vault:** AES-GCM Keystore-backed credentials on Android, Zero-PII leaderboard, and admin feature controls.

## Repository Layout

```text
├── apps/
│   ├── android/            # Native Kotlin/Java Android app (com.abhyasos.prep)
│   └── php/                # Zero-dependency PHP 8.2/8.3+ SSR portal & REST API
├── scripts/                # Content maintenance, PHP build/verify & security checks
├── services/firebase/      # firestore.rules, firebase.json & emulator tests
└── .github/workflows/      # APK CI, PHP CI, secret scan & daily JEE/NEET feed sync
```

## Common Commands

```bash
npm install
npm run build            # Build/minify PHP portal JS & CSS with esbuild (alias: build:php)
npm run verify           # Local gates: portal boot, security check, Kotlin hygiene, PHP JS syntax/data
npm run verify:php       # Verify apps/php/data/notes_data/ completeness (1,110 chapters + 116 papers)
npm run security:check   # Manifest, FileProvider, R8/signing, CI & code security checks
npm run test:portal      # Headless portal boot & callback smoke test
npm run sync:jee         # Refresh official JEE feed (Android asset)
npm run sync:neet        # Refresh official NEET feed (Android asset)
npm test                 # Firestore security rules emulator tests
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
  # Optional: copy a local notes_data tree into apps/php/data/notes_data/
  bash apps/php/deploy/setup-notes-data.sh --from-local /path/to/notes_data
  # From repo root:
  npm run build:php && npm run verify:php
  ```
- **Nginx + Cloudflare Full (Strict) SSL:** Save Origin Cert/Key to `/etc/ssl/cloudflare/abhyasos.{pem,key}`, enable `listen 443 ssl http2;` in `deploy/nginx-abhyasos.conf`, reload Nginx, and schedule daily DB backups via `deploy/backup-db.sh` (`0 3 * * *`).
- **First-Run Admin:** Visit `/admin` once to claim the first admin account (set `ADMIN_SETUP_TOKEN` in `.env` if desired); locks automatically after setup.
- **Key Endpoints:** `GET /api/health`, `/api/subjects`, `/api/taxonomy`, `/api/chapter`, `/api/feeds/app-release`, `POST /api/auth/register|login`, `GET /api/auth/me`, `/api/progress`, `POST /api/progress/sync`, `/api/quiz/generate|generate-from-paper|submit`, `/api/team/create|join`, `GET /api/team/{code}`, `/api/admin/overview`.

## PHP Content API

The PHP server serves study JSON directly from `NOTES_DATA_DIR`:
- `GET /api/content/health` — Public health JSON (`{ "ok": true, "service": "abhyasos-php-content" }`)
- `GET /api/content/<path>` — Public read for `notes_data` JSON files (accepts `class10/biology/ch02.json` or `notes_data/class10/biology/ch02.json`; JSON only, realpath-confined)

## GitHub Actions Releases & Secrets

Pushing to `main` or triggering **Build AbhyasOS Android APK** runs `.github/workflows/build-apk.yml` (security/quality checks, Firestore emulator tests, Gradle lint & tests, signed release APK, and GitHub Release `AbhyasOS-v<VERSION_NAME>-android-universal-release.apk`).

Required repository secrets:
- `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`
- Firebase/Android build config: `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_GOOGLE_OAUTH_CLIENT_ID`, `VITE_ADMIN_EMAIL`
- Daily feed sync requires only the default `GITHUB_TOKEN` (no external API keys)
