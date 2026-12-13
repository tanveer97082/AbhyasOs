# AbhyasOS — BSEB Notes Studio

<p align="center">
  <img src="abhyasos-logo-512.png" width="140" alt="AbhyasOS logo" />
</p>

**AbhyasOS (BSEB Notes Studio)** (`com.abhyasos.prep`) is an offline-first study, practice, and exam-preparation platform for **Class 6–12 Boards (CBSE, ICSE, BSEB & State Boards), foundation entrances (JNVST, Simultala, AMU, JMI, Sainik School), and NEET / JEE / IISER / Olympiads** — starting with Bihar Board Class 12 PCMB. It combines structured chapter notes, A4 Print/PDF Studio, 6-mode Quick Revision, timed CBT model exams, on-device OCR & AI Tutor, native Android Focus Mode sync, and optional Firebase community sync in a native Android app with a Vite/TypeScript web preview.

## Screenshots

<p align="center">
  <img src="docs/store-screenshots/AbhyasOS_1_Dashboard.png" width="200" alt="Master Science & Entrances — student dashboard with exam countdown, syllabus ring and daily goal" />
  <img src="docs/store-screenshots/AbhyasOS_2_CBT_OMR.png" width="200" alt="Real CBT & OMR Practice — live MCQ test with timer and question palette" />
  <img src="docs/store-screenshots/AbhyasOS_3_Night_Reader.png" width="200" alt="Eye-Safe Night PDF Reader — offline NCERT notes with diagram-preserving dark mode" />
  <img src="docs/store-screenshots/AbhyasOS_4_Tracks_Languages.png" width="200" alt="Switch Tracks in One Tap — multi-track and Hindi/English medium selector" />
  <img src="docs/store-screenshots/AbhyasOS_5_Scorecard.png" width="200" alt="Track Accuracy & Focus — instant scorecard, streak shield and Android Focus Mode sync" />
</p>

Full-size 1080×1920 store PNGs live in [`docs/store-screenshots/`](docs/store-screenshots/). You can regenerate or re-download them anytime from the standalone [Store Screenshot Generator](public/store_screenshots.html) — open the page and use **Download PNG (1080×1920)** under each card, or **Download All 5 Screenshots**.

**Privacy Policy:** [public/privacy-policy.html](public/privacy-policy.html) · Developer contact: admin.abhyasos@gmail.com


## Subjects

The app supports **7 BSEB Class 12 subjects** (with Hindi/English medium toggle for Science & Math):

- **Biology** (जीव विज्ञान)
- **Physics** (भौतिकी)
- **Chemistry** (रसायन विज्ञान)
- **Mathematics** (गणित)
- **Hindi** (हिंदी)
- **English** (अंग्रेजी)
- **Urdu** (اردو) — including full RTL layout and bundled Nastaliq font (`NotoNastaliqUrdu.ttf`)

Study content is packaged in modular JSON assets (`notes_data/`) separated by subject, model papers, practice banks, and NCERT topic taxonomy so material loads on demand offline.

## Key Features

- **Test Dashboard & Exam Countdown:** Board readiness tracker, chapter mastery, D3 analytics, 7-day study streak, daily 3-step targets, and subject-wise BSEB 2027 countdown.
- **A4 Notes & Pure-White Print Studio:** Chapter, unit, or full-book A4 notes with configurable columns (1/2/3), portrait/landscape orientation, physical millimeter rulers, typography/margins, ink modes, and Android print/silent-PDF export (always `#FFFFFF` pure white).
- **NCERT / BSEB E-Books:** In-app chapter PDF catalog, verified download manager, and native `PdfRenderer` viewer.
- **6-Mode Quick Revision & Diagram Lab:** Spaced flashcards, due-today queue, weak-topic drills, rapid sprints, match pairs, true/false, and interactive SVG diagram quizzes.
- **Live CBT Test Engine & OMR Mode:** Fullscreen exam mode with optional screen-pinning & DND lock, 50% BSEB choice-cap enforcement (35/70 & 50/100), subjective rubric/AI grading, and printable A4 scorecards.
- **On-Device AI Tutor & OCR:** Optional downloadable MediaPipe small AI model, floating AI tutor bubble, ML Kit (Latin + Devanagari) + Tesseract (Urdu) camera/gallery/screen-crop OCR, and offline TTS.
- **Native Focus Mode Sync & Home Widget:** One-tap launch of Android's built-in Digital Wellbeing Focus panel (the custom Reels/Shorts accessibility blocker was removed), phone-focus gate, quick tile, and home-screen countdown widget.
- **Zero-Login Leaderboard & Firebase Cloud:** Optional Bihar district/All-Bihar leaderboard, Live Mega Tests, and Bring-Your-Own-Backend (BYOB) personal Firebase vault.
- **Live OTA & GitHub Releases:** Silent OTA bundle sync (`ota_manifest.json`) and signed GitHub Release APK updates.

## Repository Layout

```text
├── android/app/src/main/
│   ├── java/com/bseb/revisionnotes/
│   │   ├── MainActivity.kt              # App lifecycle & thin @JavascriptInterface bridge facade
│   │   ├── SettingsActivity.kt          # Modular settings host activity
│   │   ├── AppPreferences.kt            # SharedPreferences core + prefs/ extensions
│   │   ├── PrintOptimizerManager.kt     # A4 document builder + print/ builders
│   │   ├── main/                        # Feature extensions (notes, ebooks, OCR, notices, updates)
│   │   │   └── bridge/                  # WebAppBridge implementation handlers
│   │   ├── settings/                    # Per-card settings controllers
│   │   ├── prefs/                       # Study/Backup & Focus/Cloud preference extensions
│   │   ├── print/                       # PrintCssBuilder, PrintScriptBuilder, PrintMathSanitizer
│   │   └── theme/                       # Unified NativeThemePaletteResolver
│   ├── res/layout/                      # Modular XML layouts using <include> branches
│   └── assets/
│       ├── exam_portal.html             # Offline WebView shell
│       ├── portal/                      # Modular exam_portal.css & exam_portal.js
│       └── notes_data/                  # Offline subject JSONs, model papers & practice banks
├── src/
│   ├── main.ts                          # Web preview entry & portal controller
│   ├── style.css & src/styles/          # Modular CSS entry + 8 ordered domain partials
│   ├── services/                        # Firebase Master, BYOB Vault, Topper, Admin & Crash services
│   ├── ui/                              # Brand & Firebase cloud UI panels/modals
│   ├── data/                            # Timetables, community sync, taxonomy & mastery tools
│   ├── types/                           # Shared TypeScript interfaces
│   └── utils/                           # Math sanitizer, safe storage, blueprint & theme helpers
├── public/
│   └── store_screenshots.html           # 1080×1920 store screenshot generator (5 promo cards)
├── docs/store-screenshots/              # Pre-rendered 1080×1920 store PNGs (README gallery)
├── abhyasos-logo-512.svg / .png         # 1:1 AbhyasOS logo (SVG source + PNG exports) + abhyasos-logo-1x1.html viewer
├── scripts/
│   ├── sync-and-manifest.mjs            # Syncs notes_data to public/ and updates ota_manifest.json
│   └── security-check.mjs               # Manifest, FileProvider, R8, CI & code security checks
└── .github/workflows/build-apk.yml      # CI security checks, lint, signed release APK & GitHub Release
```

## Build the Android App

Requirements:

- JDK 21
- Android SDK Platform 35 and Android Build Tools 35.0.0
- Android SDK licenses accepted

Build a debug APK:

```bash
cd android
./gradlew assembleDebug
```

The APK is written to:

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

For a signed release build, configure the signing values consumed by `android/app/build.gradle.kts` (`KEYSTORE_FILE`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, and `KEY_PASSWORD`, or their `ANDROID_*` equivalents) and run:

```bash
cd android
./gradlew assembleRelease
```

Do not commit keystores or signing passwords.

## Web Preview

The root web preview uses Node.js and npm scripts:

```bash
npm install
npm run dev
```

Verification & build scripts:

```bash
npm run lint
npm run build
node scripts/sync-and-manifest.mjs --check
npm run security:check
```

## GitHub Actions Releases

Pushing to `main` or manually starting **Build AbhyasOS Android APK** runs `.github/workflows/build-apk.yml`. The workflow runs web/asset/security gates, builds and verifies the signed release APK (`com.abhyasos.prep`), uploads it as an artifact, and publishes a GitHub Release.

The published asset follows the improved naming scheme **`AbhyasOS-v<VERSION_NAME>-android-universal-release.apk`** (e.g. `AbhyasOS-v2026.12.13.190501-android-universal-release.apk`), matching the release tag `v<VERSION_NAME>-<run number>`. It is a single universal APK for real phones (`arm64-v8a` + `armeabi-v7a` together; no x86/emulator payloads, no per-ABI splits).

Configure these repository Actions secrets for signed releases:

- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`
