# AbhyasOS Android App — Feature Audit & UI/UX Fix Plan

**Goal:** Audit ALL Android app features, fix bugs/issues, upgrade where needed, as Senior UI/UX Developer — one feature area at a time via subagents.

**Scope:** `apps/android/app/src/main/` (native Kotlin/Java + WebView portal assets). PHP portal is out of scope for this plan (separate).

## Feature Areas (audit order)

| # | Feature Area | Files | Priority | Status |
|---|--------------|-------|----------|--------|
| 1 | Dashboard + 5-tab bottom nav + top bar | `MainActivity.kt`, `main/MainActivityNavDrawer.kt`, `main/MainActivityTopBarAndVoice.kt`, `activity_main.xml`, `include_main_top_bar.xml`, `bottom_nav_menu.xml` | P0 (core entry) | Pending |
| 2 | Notes & E-Books (subjects → units → reader, e-books, PDF viewer, print studio) | `main/MainActivityNotesBrowser.kt`, `main/MainActivityChapterAndPdfPicker.kt`, `main/MainActivityEbooksAndPdf.kt`, `main/MainActivityPdfViewer.kt`, `main/MainActivityPrintStudio.kt`, `main/MainActivityReaderNavigation.kt` | P0 | Pending |
| 3 | Quick Revision (6 modes) + Tests & Sets (CBT, model papers, team test) | `main/MainActivityExamLock.kt`, `portal-mode-revision.js`, `portal-mode-tests.js` | P0 | Pending |
| 4 | Community Chat (chat bubbles, image upload, safety filter, replies, edit/delete/report, slow mode) | `FirebaseCommunityStore.kt`, `BridgeProfileFocusAndCommunity.kt`, `portal/community.html` | P1 | Pending |
| 5 | AI Tutor + OCR + TTS (Floating AI explainer, ML Kit/Tesseract, MediaPipe, Urdu OCR) | `FloatingAiTutorService.kt`, `MlKitOcrHelper.kt`, `UrduOcrHelper.kt`, `OfflineAiTutorEngine.kt`, `OfflineTtsManager.kt`, `OnlineAiClassActivity.kt` | P1 | Pending |
| 6 | Focus Shield + Exam Lock + Digital Wellbeing | `FocusShieldTileService.kt`, `DigitalWellbeingAnalyzer.kt`, `main/MainActivityExamLock.kt` | P1 | Pending |
| 7 | Exam Countdown Widget | `ExamCountdownWidgetProvider.kt`, `widget_exam_countdown.xml` | P2 | Pending |
| 8 | Admin Panel (Home/Users/Content/System tabs, staff access, privacy/security) | `AdminPanel*.kt`, `SettingsOwnerPanel*.kt`, `AdminPanelManager.kt` | P1 | Pending |
| 9 | Settings (appearance, AI/focus, study, backup/updates, profile, theme/localization) | `SettingsActivity.kt`, `settings/*.kt`, `include_settings_*.xml` | P1 | Pending |
| 10 | Auth & Onboarding (Google sign-in, email/password, OTP, guest, 6-step profile) | `GoogleSignInManager.kt`, `EncryptedAuthPrefs.kt`, `StudentProfileActivity.kt`, `BuilderActivity.kt` | P1 | Pending |
| 11 | Updates & APK download + Crash reporting | `GitHubUpdater.kt`, `DownloadApkActivity.kt`, `CrashLog.kt`, `CrashReportActivity.kt` | P2 | Pending |
| 12 | Notifications & quiet hours + preferences persistence | `AppPreferences*.kt`, `settings/SettingsStudySection.kt` | P2 | Pending |

## Cross-cutting UI/Upgrades (applied across all areas)
- Theme system: 8 native themes + custom accent, synced with WebView CSS tokens (`NativeThemePalette.kt`)
- RTL Urdu support (`values-ur/`, `NotoNastaliqUrdu.woff2`)
- Accessibility: contentDescriptions, focus-visible rings, contrast 4.6:1 AA, talkback
- Empty states, loading skeletons, pull-to-retry, offline UX (7-day TTL cache)
- Touch targets ≥48dp, notch-safe padding, keyboard adjustResize
- Text-size scaling, high-contrast Cyber theme

## Execution Rule
One feature area per subagent. Subagent: audit → list issues → fix (code + XML + assets) → verify (lint/build if possible) → report. I review each subagent's output before moving to the next.
