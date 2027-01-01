# AbhyasOS — Offline-First Study & Exam-Prep Platform

<p align="center">
  <img src="abhyasos-logo-512.png" width="128" alt="AbhyasOS logo" />
</p>

<p align="center">
  <strong>Class 6–12 Boards (BSEB, CBSE &amp; State Boards) · Humanities &amp; Commerce · Under-10th Competitions (JNVST, Sainik, RMS, NMMS, Olympiads) · NEET &amp; JEE</strong>
</p>

<p align="center">
  <a href="https://abhyasos.dpdns.org">Live Web Portal</a> ·
  <a href="https://github.com/tanveer97082/AbhyasOs/releases/latest">Latest Android APK</a> ·
  <a href="apps/php/public/privacy-policy.html">Privacy Policy</a> ·
  <a href="mailto:admin.abhyasos@gmail.com">Contact</a>
</p>

The monorepo contains **two synced deployables** sharing one unified catalog and design language:
- **Android App (`apps/android/`):** Native Kotlin/Java app (`com.abhyasos.prep`, `minSdk 24`, `targetSdk 35`) with bundled WebView study portal, on-device OCR/AI Tutor, Focus Shield sync, home-screen countdown widget, and offline study.
- **PHP Portal & REST API (`apps/php/`):** Zero-dependency PSR-4 PHP 8.2/8.3+ SSR portal & REST API hosted on Oracle Cloud (`https://abhyasos.dpdns.org`).

---

## Screenshots

### Android App
<p align="center">
  <img src="docs/store-screenshots/AbhyasOS_1_Dashboard.png" width="180" alt="Android Dashboard — exam countdown, syllabus ring, and daily goal" />
  <img src="docs/store-screenshots/AbhyasOS_2_CBT_OMR.png" width="180" alt="Android CBT & OMR Practice — live MCQ exam with timer and question palette" />
  <img src="docs/store-screenshots/AbhyasOS_3_Night_Reader.png" width="180" alt="Android Night PDF Reader — offline notes with diagram-preserving dark mode" />
  <img src="docs/store-screenshots/AbhyasOS_4_Tracks_Languages.png" width="180" alt="Android Tracks & Medium — multi-board track and subject medium selector" />
  <img src="docs/store-screenshots/AbhyasOS_5_Scorecard.png" width="180" alt="Android Scorecard — instant analytics, streak shield, and focus sync" />
</p>

### Web Portal (`https://abhyasos.dpdns.org`)
<p align="center">
  <img src="docs/store-screenshots/AbhyasOS_Web_Dashboard.png" width="420" alt="Web Portal Dashboard — XP Hub, streaks, badges, and quests" />
  <img src="docs/store-screenshots/AbhyasOS_Web_Notes.png" width="420" alt="Web Portal Notes Reader — Fast Recall topic hierarchy and bilingual reader" />
</p>
<p align="center">
  <img src="docs/store-screenshots/AbhyasOS_Web_Exams.png" width="420" alt="Web Portal Entrance & Board Exams — live countdowns and exam tracks" />
  <img src="docs/store-screenshots/AbhyasOS_Web_Mobile.png" width="180" alt="Web Portal Mobile View — responsive synced navigation" />
</p>

---

## Key Features

- **Unified English UI + Multilingual Study Content:** App and website chrome (menus, buttons, modals, auth, admin, analytics, errors) stay cleanly in English, while **Notes, Questions, and Revision content** respect the student's selected medium (English / Hindi / Urdu RTL).
- **Synced Navigation Across App & Web:**
  - **Student 5-tab bar:** `Dashboard` · `Notes & E-Books` · `Revision` · `Tests & Sets` · `Community`
  - **Admin 4-tab mobile bar:** `Home` · `Users` · `Content` · `System`
  - Clean mobile experience with top header bar on Dashboard/Home only and notch-safe padding on secondary tabs.
- **Universal Question IDs & 4-Level Tag Hierarchy:** `1,412` question files (`114,438` instances / `77,969` unique IDs) standardized to `{CLASS}-{SUBJ}-{TYPE}-{SUBTYPE}-{LEVEL}-{SEQ}` with `unit → chapter → topic → subTopic → superSubTopic` hierarchy and cross-board `pyq.byExam` sync.
- **Topic-Scoped Notes Reader & Fast Recall:** Strict topic-matched recall, Class 11–12 PCM/PCB Universal Chapters Map (`116` chapters / `1,276` topics), SVG diagrams, formulas, A4 Print/PDF Studio, and NCERT/BSEB e-books.
- **6-Mode Quick Revision & Live CBT Engine:** Spaced flashcards, due-today mistake book, weak-topic drills, timed mocks (`+4/-1` & BSEB choice caps), OMR mode, and Team Test rooms.
- **Gamified XP Hub & Community Chat:** Daily check-in, spin wheel, quests, scholar badges, Telegram-style compact chat bubbles with image upload + on-device safety filter, threaded replies, edit/delete/report moderation, slow-mode, daily photo limits, and optional **Multi-Bot Telegram Channel Media Pool**.
- **On-Device AI Tutor, OCR & Security:** Optional MediaPipe offline AI, ML Kit + Tesseract OCR, AES-GCM Keystore vault on Android, HttpOnly session cookies + CSRF + RBAC on PHP, and Zero-PII leaderboards.

---

## Content & Catalog

- **79 indexed web subjects / 97 Android catalog entries** across Class 6–12 (BSEB & CBSE Science, Commerce, Humanities, unified Class 10 Science, Social Science, Sanskrit, Hindi, English, Urdu RTL) + `under10/` (`foundation/` & `jnvst/`), `model_papers`, and `neet_jee_bank`.
- **Canonical storage:** Oracle Server 1 PHP `NOTES_DATA_DIR` (`apps/php/data/notes_data/`), served at `https://abhyasos.dpdns.org/api/content/<path>`.
- **APK seed-shrink:** `apps/android/app/src/main/assets/notes_data/` ships compact index files; full chapters and banks fetch on demand from `/api/content/`.

---

## Repository Layout

```text
├── apps/
│   ├── android/            # Native Kotlin/Java app (com.abhyasos.prep) + portal-src/
│   └── php/                # Zero-dependency PHP 8.2/8.3+ SSR portal, Admin console & REST API
├── docs/                   # Store/web screenshots & architecture notes
├── scripts/                # Asset builders, data standardization, verification & security checks
├── services/firebase/      # firestore.rules, firebase.json & emulator tests
└── .github/workflows/      # APK release build, Android checks, PHP CI, Oracle deploy, gitleaks & feed sync
```

---

## Common Commands

```bash
npm install
npm run build:php        # Build/minify PHP portal JS & CSS with esbuild
npm run build:portal     # Build/minify Android WebView portal bundles from apps/android/portal-src/
npm run test:portal      # Headless portal boot & PHP staging smoke tests
npm run security:check   # Manifest, FileProvider, R8/signing, CI & RBAC checks
node scripts/check-kotlin-hygiene.mjs
npm run verify:php       # Verify apps/php/data/notes_data/ completeness
npm test                 # Firestore security rules emulator tests
```

---

## Build the Android App

Requirements: **JDK 17/21**, **Android SDK Platform 35**, **Build Tools 35.0.0**.

```bash
cd apps/android
./gradlew assembleDebug
# Signed Release (requires KEYSTORE_FILE, KEYSTORE_PASSWORD, KEY_ALIAS, KEY_PASSWORD or ANDROID_* equivalents)
./gradlew assembleRelease
```

---

## PHP Portal Deploy (`apps/php/` — Oracle Cloud Ubuntu 24.04)

```bash
sudo apt update && sudo apt install -y nginx php8.3-fpm php8.3-sqlite3 php8.3-mysql php8.3-mbstring php8.3-xml php8.3-curl sqlite3
sudo mkdir -p /var/www/abhyasos
sudo rsync -av apps/php/ /var/www/abhyasos/
sudo chown -R www-data:www-data /var/www/abhyasos/database /var/www/abhyasos/data
cp /var/www/abhyasos/.env.example /var/www/abhyasos/.env
openssl rand -hex 32   # paste into JWT_SECRET=
```

- **SQLite** (default): auto-creates tables via `database/schema.sqlite.sql`. **MySQL 8.0+**: set `DB_DRIVER=mysql` and load `database/schema.sql`.
- **Optional Multi-Bot Telegram Media Storage:** configure `TELEGRAM_MEDIA_BOTS` in server `.env` (never commit tokens) to offload community chat photos via `/api/v1/media/tg/{botId}/{fileId}`.
- **First-Run Admin:** open `/admin` once to claim the owner account (set `ADMIN_SETUP_TOKEN` in `.env` if desired); locks automatically after setup.
- **Content API:** `GET /api/content/health` · `GET /api/content/<path>` (JSON only, realpath-confined).

---

## GitHub Actions & Secrets

Pushing to `main` automatically runs:
- **Deploy PHP to Oracle Cloud** (`.github/workflows/deploy-oracle-php.yml`)
- **PHP Portal & Content API Checks** (`.github/workflows/php-ci.yml`)
- **Android Build** & **Android PR Checks (Unit Tests & Lint)**
- **Build AbhyasOS Android APK** (`.github/workflows/build-apk.yml` — publishes signed APK to GitHub Releases)
- **Secret Scan (gitleaks)** & daily **JEE+NEET Official Feed Sync**

Required repository secrets:
- Android signing: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`
- Firebase/Android config: `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_GOOGLE_OAUTH_CLIENT_ID`, `VITE_ADMIN_EMAIL`
- Oracle Cloud deploy: `ORACLE_HOST`, `ORACLE_USER`, `ORACLE_SSH_KEY`
