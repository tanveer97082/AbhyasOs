# `@JavascriptInterface` Audit — AbhyasOS Android WebView Portal

**Scope:** `apps/android/app/src/main/java/com.abhyasos.prep/MainActivity.kt` (bridge sections incl. `NotesReaderBridge`, `StudyPortalBridge`, `TestsPortalBridge`, `WebAppBridge`), plus `main/bridge/BridgeAdminAndTeam.kt`, `main/bridge/BridgeDeviceAndAdminHelpers.kt`, and the dispatch/helper files in `main/` (`MainActivityWebView.kt`, `MainActivityBridgeDispatch.kt`, `MainActivityBridgeAccountAndAdmin.kt`, `BridgeExamOcrAndAi.kt`, `BridgeProfileFocusAndCommunity.kt`).

**Task:** Do NOT modify code — audit only. Identify sensitive native commands exposed to WebView portal JS and recommend guards.

---

## 1. Guard model (what protects the bridge)

| Guard | Where defined | What it checks | XSS resilience |
|---|---|---|---|
| `isTrustedBridgeWebViewSync(webView, requiredTabId?)` | `MainActivityWebView.kt:172` | WebView's current URL is a registered local/portal URL (file:// assets or `https://abhyasos.dpdns.org` allowed paths) + optional active-tab match. Recorded via `recordTrustedWebViewUrl`. | **None.** It is origin/URL trust, not user intent. If portal JS has XSS, the attacker's code runs inside the portal's own trusted origin, so this check PASSES. |
| `confirmSensitiveBridgeAction(...)` | `MainActivityWebView.kt:201` | Trust re-check + native `MaterialAlertDialog` with positive/cancel buttons. | Mitigates silent XSS-driven action, but an attacker who can script the WebView can still trigger the dialog and, depending on dialog design, may be able to dismiss/auto-accept it. |
| `bridgeRunVerifiedAdminAction(...)` | `BridgeDeviceAndAdminHelpers.kt:342` | Trust + `GoogleSignInManager.isAdmin` (ID-token email allowlist or cached `admin`/`super_admin` role) + native confirmation dialog, re-checking admin status inside the positive button. | Strongest guard: role check + confirmation. |

**Key takeaway:** the dominant guard across the bridge surface is `isTrustedBridgeWebViewSync`, which stops calls from random/untrusted WebViews but does **not** stop XSS inside the portal itself. Methods that write data, touch hardware (camera/mic/screen), touch device settings, or mutate admin state need defense in depth beyond URL trust.

---

## 2. Full inventory of `@JavascriptInterface` entry points

Bridge classes: `NotesReaderBridge` (3 methods), `StudyPortalBridge` (~136 methods), `TestsPortalBridge` (14, inherits StudyPortalBridge), `WebAppBridge` (~45, inherits TestsPortalBridge). Total ≈ 198 `@JavascriptInterface` methods across 4 bridge classes.

Below is the inventory of **security-relevant** methods (mutations, hardware, settings, credentials, admin). Read-only getters that are guarded and return only preferences/content are summarized as SAFE (section 3).

### StudyPortalBridge — sensitive/mutating entry points

| Method | Operation | Guard at entry point | Role check? | Confirmation? | Category |
|---|---|---|---|---|---|
| `setThemeMode(mode)` | Writes theme preference + applies live theme | Delegates to `bridgeSetThemeMode` (has `isTrustedBridgeWebViewSync`) | No | No | SAFE (preference, guarded) |
| `syncRoleChrome(effectiveRole, demoStudentActive)` | Sets `portalStudentChromeOverride` UI chrome | Delegates to `bridgeSyncRoleChrome` (guarded) | No | No | SAFE (UI chrome only; does **not** affect `isAdmin`) |
| `saveQuickRevisionJson(json)` | Writes quick-revision preference (2 MB) | Helper guarded | No | No | SAFE (preference, guarded) |
| `teamRoomUpsert(code, payloadJson, callbackId)` | Firestore write to `exam_rooms` / `question_reports` | `isTrustedBridgeWebViewSync` | No | No | **NEEDS_ROLE_GUARD** (team-doc write; helper restricts collections but any portal user can write) |
| `teamDocUpsert(collectionName, docId, payloadJson, callbackId)` | Firestore write (helper limits to `exam_rooms`/`question_reports`) | `isTrustedBridgeWebViewSync` | No | No | **NEEDS_ROLE_GUARD** |
| `printCustomHtmlDocument(html, jobName)` | Print arbitrary HTML | `isTrustedBridgeWebViewSync` | No | No | NEEDS_CONFIRMATION (print job; info-leak/paper waste) |
| `saveAnalyticsJson(json)` | Writes analytics preference | Helper guarded | No | No | SAFE (guarded) |
| `removeBookmark(subjectId, chapterId)` | Removes bookmark | Helper guarded | No | No | SAFE (guarded) |
| `saveCompletedChaptersJson(json)` | Writes progress preference | Helper guarded | No | No | SAFE (guarded; progress-cheat surface only) |
| `saveSavedQuestionsJson(json)` | Writes saved-questions preference | Helper guarded | No | No | SAFE (guarded) |
| `openSettingsFromWeb()` / `openSettings()` | Opens Android Settings screen | Helper guarded | No | No | SAFE (UI intent) |
| `exportPdfReport()` / `printActiveWebView(title)` | Print/export current WebView to PDF | `isTrustedBridgeWebView` (in helper) | No | No | NEEDS_CONFIRMATION (PDF export of screen contents) |
| `downloadA4PdfFromWeb()` | Triggers A4 PDF save/export | `isTrustedBridgeWebView` (in helper) | No | No | NEEDS_CONFIRMATION (file write) |
| `shareA4PdfFromWeb()` | Export + share notes PDF | `confirmSensitiveBridgeAction` dialog | No | **Yes** | SAFE (confirmed) |
| `saveSilentPdf(fileName)` | Silent write of PDF to storage | `isTrustedBridgeWebView` (in helper) | No | No | **NEEDS_CONFIRMATION** (silent file write, no dialog) |
| `saveSilentPdf(html, fileName)` | Silent write of arbitrary HTML to storage | `isTrustedBridgeWebView` (in helper) | No | No | **NEEDS_CONFIRMATION** (silent arbitrary-file write) |
| `sharePdfFile(fileName)` | Share a PDF file | `confirmSensitiveBridgeAction` dialog | No | **Yes** | SAFE (confirmed) |
| `captureAndRecognizeAnswer(callbackId)` | Camera + ML Kit OCR of answer | `isTrustedBridgeWebView` (in helper) | No | No | NEEDS_CONFIRMATION (camera access; core feature — confirm or separate) |
| `captureScreenAreaOcr(left, top, width, height)` | Capture screen region + OCR | `isTrustedBridgeWebView` (in helper) | No | No | **SEPARATE_FROM_PORTAL** (screen scraping; XSS exfiltrates screen content) |
| `startVoiceDictation(callbackId, langCode)` | Microphone + voice dictation | `isTrustedBridgeWebView` (in helper) | No | No | NEEDS_CONFIRMATION (mic access; core feature — confirm or separate) |
| `stopVoiceDictation()` | Stops dictation/TTS | **None** (helper only checks `isFinishing`/`isDestroyed`) | No | No | SAFE (harmless stop; no guard needed) |
| `enableUninstallProtection(adminPinHash)` | Stores admin PIN hash + approval UID in encrypted prefs (device uninstall lock) | `isTrustedBridgeWebViewSync` (in helper) + PIN-hash format validation | **No** | **No** | **SEPARATE_FROM_PORTAL** (device security toggle; XSS can lock the user out) |
| `releaseUninstallProtectionNatively()` | Releases uninstall lock after server approval | `isTrustedBridgeWebViewSync` + `verifyServerUninstallApproval` (signed-in user + Firestore `uninstall_lock` status) | Implicit (requires signed-in user with approved lock) | No | **SEPARATE_FROM_PORTAL** (device security; keep server-approved, remove from JS or add native re-auth) |
| `getDigitalWellbeingReport()` / `getNativeFocusReport()` | Read blocking/DND state | Guarded | No | No | SAFE (read) |
| `openPhoneFocusSettings()` | Launches Android wellbeing/zen settings intents | `isTrustedBridgeWebViewSync` | No | No | NEEDS_CONFIRMATION (system-settings intent) |
| `getFirebaseIdToken()` | Returns cached/Firebase Google ID token to JS | `isTrustedBridgeWebViewSync` (in helper) | No | No | **SEPARATE_FROM_PORTAL** (credential exfiltration via XSS) |
| `getFirebaseIdTokenAsync(callbackId)` | Async ID token resolver | `isTrustedBridgeWebViewSync` (in helper) | No | No | **SEPARATE_FROM_PORTAL** (same credential concern) |
| `setFeatureControlsJson(payloadJson)` | Writes feature-control flags | Helper guarded | No | No | **NEEDS_ROLE_GUARD** (flags can gate security/exam features) |
| `requestGoogleSignIn()` | Starts Google sign-in | Guard in helper (`isTrustedBridgeWebView`) | No | No | SAFE (auth flow, origin-bound) |
| `requestGoogleSignOut()` | Signs out Google account | `confirmSensitiveBridgeAction` | No | **Yes** | SAFE (confirmed) |
| `requestEmailPasswordSignIn/SignUp(...)` | Email/password auth | Guard in helper | No | No | SAFE (auth flow) |
| `requestPhoneSendCode/VerifyCode(...)` | Phone auth | Guard in helper | No | No | SAFE (auth flow) |
| `setPreLoginGateActive(active)` | Toggles pre-login gate | Guard in helper | No | No | SAFE (guarded) |
| `setGuestModeActive(active)` | Guest mode (helper requires no current user) | Guard in helper | No | No | SAFE (guarded) |
| `sendPasswordResetEmail(email)` | Password reset | Guard in helper | No | No | SAFE (auth flow) |
| `linkEmailPassword(email, password)` | Link credentials | Guard in helper | No | No | SAFE (auth flow) |
| `updatePassword(newPassword)` | Change password | `confirmSensitiveBridgeAction` | No | **Yes** | SAFE (confirmed) |
| `sendPhoneLinkCode/VerifyPhoneLinkCode(...)` | Phone linking | Guard in helper | No | No | SAFE (auth flow) |
| `unlinkProvider(providerId)` | Unlink sign-in provider | `confirmSensitiveBridgeAction` | No | **Yes** | SAFE (confirmed) |
| `syncCloudVault(localPayloadJson)` | Cloud vault progress sync (write) | `isTrustedBridgeWebView` (in helper) | No | No | **NEEDS_ROLE_GUARD** (cloud data write) |
| `syncCompletedTestsCount(count)` | Local cached counter | `isTrustedBridgeWebViewSync` | No | No | SAFE (local cache only) |
| `syncWidgetTargetProgress(doneCount)` | Widget progress | `isTrustedBridgeWebViewSync` | No | No | SAFE |
| `submitUninstallRequest(reason)` | Submits own uninstall request to Firestore | `isTrustedBridgeWebViewSync` | No | No | **NEEDS_CONFIRMATION** (triggers admin review flow) |
| `fetchOwnUninstallLockJson()` / `fetchAppConfigJson(docId, callbackId)` | Reads own lock / public config | Guarded | No | No | SAFE (reads) |

### TestsPortalBridge (inherits StudyPortalBridge; adds)

| Method | Operation | Guard | Role check? | Confirmation? | Category |
|---|---|---|---|---|---|
| `setExamMode(active)` | Exam-mode UI | Guarded | No | No | SAFE |
| `enterExamLockMode(...)` | Screen pinning + DND exam lock | Guarded | No | No | NEEDS_CONFIRMATION (device lock-down) |
| `exitExamLockMode()` | Exits exam lock / screen pinning | **None** (helper only checks `isFinishing`/`isDestroyed`) | No | No | **SEPARATE_FROM_PORTAL** or NEEDS_CONFIRMATION (lets XSS escape exam restrictions) |
| `openAirplaneModeSettings()` / `openDndPermissionSettings()` | Launches system settings | Guarded | No | No | NEEDS_CONFIRMATION (system intents) |
| `toggleDndMode()` / `enableDndNow()` | Toggles/enables system DND | Guarded | No | No | NEEDS_CONFIRMATION (system setting) |
| `publishSectionLiveTest(payloadJson)` | Publishes live test to all students (Firestore) | `isTrustedBridgeWebViewSync` only (via `bridgeDispatchPublishSectionLiveTest`) | **No** | **No** | **NEEDS_ROLE_GUARD** (admin broadcast mutation with no role check) |

### WebAppBridge (inherits TestsPortalBridge; adds)

| Method | Operation | Guard | Role check? | Confirmation? | Category |
|---|---|---|---|---|---|
| `setStudyMedium` / `setActiveLanguageSubject` | Writes language/medium pref | `isTrustedBridgeWebViewSync` + dashboard tab | No | No | SAFE |
| `downloadOfficialEbook(ebookId, url, title)` | Downloads file (URL allowlisted) | Guarded + dashboard tab + allowlist | No | No | SAFE (allowlisted download) |
| `applyOtaUpdate()` | OTA update trigger → `bridgeConfirmApplyOtaUpdate` dialog → `bridgeApplyOtaUpdate()` | Confirmation dialog + dashboard tab | No | **Yes** | SAFE (confirmed; note: B5b GitHub OTA removed — helper now returns `UP_TO_DATE` no-op) |
| `setStudentName(name)` / `setStudentIdentity(name, district)` | Writes profile identity | Guarded + dashboard tab | No | No | SAFE |
| `setOnboardingDone(done)` / `setTargetBoardScore(score)` | Writes onboarding/target prefs | Guarded + dashboard tab + clamped | No | No | SAFE |
| `pinCountdownWidget()` / `pinExamCountdownWidget()` | Pins home-screen widget | **None** at entry point | No | No | SAFE (widget pin, low impact) |
| `applyOnboardingWizardJson(payloadJson)` | Applies onboarding config JSON | Guarded + dashboard tab + JSON validation | No | No | SAFE (guarded) |
| `closeActiveLiveTest()` | Closes live test | `confirmSensitiveBridgeAction` + dashboard tab | No | **Yes** | SAFE (confirmed) |
| `adminFetchDashboard/SystemHealth/JobStatus/BackupStatus` | Reads admin data | `bridgeDispatchDashboardAdminCall` (trusted + dashboard tab only) | **No** | No | **NEEDS_ROLE_GUARD** (admin data read, no role check) |
| `adminTriggerBackup(callbackId)` | Triggers backup | `bridgeDispatchDashboardAdminCall` only | **No** | **No** | **NEEDS_ROLE_GUARD** + NEEDS_CONFIRMATION |
| `adminInspectStudent(uid)` | Reads student vault | `bridgeDispatchDashboardAdminCall` only | **No** | No | **NEEDS_ROLE_GUARD** (privacy: any student's data) |
| `adminUpdateUserRole(uid, role)` | Changes user role in Firestore | `bridgeConfirmAdminUpdateUserRole` → `bridgeRunVerifiedAdminAction` | **Yes** (`isAdmin`) | **Yes** | SAFE (role + confirmation) |
| `adminCreateDemoAccount(payloadJson)` | **Creates user accounts in Firestore** (name, email, password, role, class, board, medium) | `bridgeDispatchDashboardAdminCall` only — trusted + dashboard tab | **No** | **No** | **SEPARATE_FROM_PORTAL** (account creation with no role check or confirmation — highest-risk unguarded admin mutation) |
| `getFeatureGrantsJson(uid)` | Reads local feature grants | **None** at entry point | No | No | SAFE (local prefs read only) |
| `setFeatureGrantJson(uid, featureId, mode)` | Sets feature grant per user | `bridgeSetFeatureGrantJson` → `bridgeRunVerifiedAdminAction` | **Yes** | **Yes** | SAFE (role + confirmation) |
| `requestOwnDataDeletion(reason)` | Deletes own account data | Trusted + dashboard tab (in helper) | No (self) | No | NEEDS_CONFIRMATION (destructive self-service) |
| `adminProcessDeletionRequest(targetUid)` / `adminRejectDeletionRequest(targetUid)` | Processes/rejects user data deletion | `bridgeRunVerifiedAdminAction` | **Yes** | **Yes** | SAFE |
| `adminUpdateCrashStatus(reportId, status)` | Updates crash report status | `bridgeRunVerifiedAdminAction` | **Yes** | **Yes** | SAFE |
| `adminEndLiveTest(testId)` | Ends live test | `bridgeRunVerifiedAdminAction` | **Yes** | **Yes** | SAFE |
| `adminPublishLiveTest(payloadJson)` | Publishes live test | `bridgeRunVerifiedAdminAction` | **Yes** | **Yes** | SAFE |
| `adminPublishBroadcast(payloadJson)` | Sends/clears broadcast notice | `bridgeRunVerifiedAdminAction` | **Yes** | **Yes** | SAFE |
| `adminSaveQuestionOverride(payloadJson)` | Saves question override | `bridgeRunVerifiedAdminAction` | **Yes** | **Yes** | SAFE |
| `adminListCollection(collectionName, callbackId)` | Lists **any** Firestore collection | `bridgeDispatchDashboardAdminCall` only | **No** | No | **NEEDS_ROLE_GUARD** (arbitrary collection read) |
| `adminUpsertDoc(relDocPath, payloadJson, callbackId)` | Writes arbitrary Firestore doc path | `bridgeRunVerifiedAdminAction` | **Yes** | **Yes** | SAFE (role + confirmation; powerful primitive) |
| `adminResolveUninstallRequest(uid, approve, callbackId)` | Approves/rejects uninstall requests | `bridgeRunVerifiedAdminAction` | **Yes** | **Yes** | SAFE |
| `adminFetchCustomRoles/ChapterNotes/ContentStatus` | Reads admin content | `bridgeDispatchDashboardAdminCall` only | **No** | No | **NEEDS_ROLE_GUARD** (admin data reads) |
| `adminSaveChapterNotes(...)` | Saves chapter notes | `bridgeRunVerifiedAdminAction` | **Yes** | **Yes** | SAFE |
| `adminUpdateContentStatus(classId, subjectId, chapterId, newStatus, publishAt, callbackId)` | Updates content publish status | `bridgeDispatchDashboardAdminCall` only | **No** | **No** | **NEEDS_ROLE_GUARD** (content publication mutation) |

### NotesReaderBridge

| Method | Operation | Category |
|---|---|---|
| `pickDiagramImage(slotId)` / `pickDiagramPhoto(slotId)` | Image picker for diagram slot | SAFE (guard + scoped slot) |
| `reportWebError(...)` | Logs redacted web error | SAFE (guarded) |

### SAFE (read-only, already guarded)

All remaining entry points are read-only getters (`isDarkThemeActive`, `getThemeMode`, `getEnabledSubjectsJson`, `getStudyMedium`, `getActiveLanguageSubject`, `getQuickRevisionJson`, `getDefaultPracticeMode`, `getSubjectsIndexJson`, `getSubjectJson`, `getModelPapersJson`, `getModelPaperJson`, `getPracticeBankJson`, `getTopicTaxonomyJson`, `getBookmarksJson`, `getCompletedChaptersJson`, `getSavedQuestionsJson`, `getUnreadNoticesCount`, `getAiModelTier`, `getOfflineAiModelStatus`, `getCustomFlashcardsJson`, `getStudentName`, `isOnboardingDone`, `getDailyTargetGoal`, `getStudentAvatar`, `getTargetBoardScore`, `getAppVersionInfo`, `getStudentIdentityJson`, `getGoogleAuthStateJson`, `getQuestionOverridesJson`, `getFeatureControlsJson`, `getExamEnvironmentStatus`, `getDeviceProtectionStatus`, `getDeviceOemInfo`, `getPhoneFocusState`, `isFloatingAiBubbleEnabled`, `fetchLeaderboard`, `fetchLiveCommunityState`, `fetchCommunityGroups`, `fetchCommunityMessages`, `getUnreadNoticesCount`, `isEbookDownloaded`, `openDownloadedEbook`, `openEbookPdfSession`, `renderEbookPdfPage`, `getPendingNativeCrashJson`, `getUpdateRouterConfigJson`, `fetchOwnUninstallLockJson`, `fetchAppConfigJson`, plus stubs `isUninstallProtectionActive()` → `false` and `requestAdminUninstallApproval(...)` → `true`). Each either returns `""`/`{}`/`[]` when the trust check fails, or is a pure local-prefs read.

`setEffectiveRole(role)` / `setAdminHomeTab(tab)`: guarded; write only UI chrome fields (`portalEffectiveRole`, `portalAdminHomeTab`) used by nav drawer/profile/theme code — they do **not** feed `GoogleSignInManager.isAdmin`. SAFE for authz, but should never be used for authorization decisions.

---

## 3. Categorized summary

### SAFE — read-only or already guarded (role + confirmation where appropriate)

All preference/content getters above; admin mutations that route through `bridgeRunVerifiedAdminAction` (`adminUpdateUserRole`, `setFeatureGrantJson`, `adminProcessDeletionRequest`, `adminRejectDeletionRequest`, `adminUpdateCrashStatus`, `adminEndLiveTest`, `adminPublishLiveTest`, `adminPublishBroadcast`, `adminSaveQuestionOverride`, `adminUpsertDoc`, `adminResolveUninstallRequest`, `adminSaveChapterNotes`); user actions with native confirmation dialogs (`requestGoogleSignOut`, `updatePassword`, `unlinkProvider`, `shareA4PdfFromWeb`, `sharePdfFile(fileName)`, `closeActiveLiveTest`, `applyOtaUpdate`).

### NEEDS_ROLE_GUARD — sensitive mutation/write with only URL-trust guard, no server role check

1. `adminCreateDemoAccount(payloadJson)` — creates accounts (no role check, no confirmation)
2. `adminListCollection(collectionName)` — reads arbitrary Firestore collections
3. `adminInspectStudent(uid)` — reads any student vault (privacy)
4. `adminTriggerBackup(callbackId)` — triggers backup
5. `adminUpdateContentStatus(...)` — mutates content publish status
6. `publishSectionLiveTest(payloadJson)` (TestsPortalBridge) — publishes live test to all students
7. `syncCloudVault(localPayloadJson)` — cloud data write
8. `setFeatureControlsJson(payloadJson)` — feature flags (can gate security/exam behavior)
9. `teamRoomUpsert` / `teamDocUpsert` — team-room Firestore writes (helper restricts collections, but no role check)

### NEEDS_CONFIRMATION — destructive/sensitive action with trust guard but no user confirmation

1. `saveSilentPdf(fileName)` / `saveSilentPdf(html, fileName)` — silent arbitrary file writes
2. `toggleDndMode()` / `enableDndNow()` — system DND toggle
3. `openAirplaneModeSettings()` / `openDndPermissionSettings()` / `openPhoneFocusSettings()` — launches system settings
4. `exitExamLockMode()` — escapes exam lock (no guard at all)
5. `enterExamLockMode(...)` — device lock-down (pinning + DND)
6. `captureAndRecognizeAnswer(...)` / `startVoiceDictation(...)` — camera/mic access (core features; confirm or separate)
7. `printActiveWebView` / `downloadA4PdfFromWeb` — PDF export of screen contents
8. `submitUninstallRequest(reason)` — triggers uninstall approval flow
9. `requestOwnDataDeletion(reason)` — destructive self-service deletion

### SEPARATE_FROM_PORTAL — should not be exposed to WebView JS at all (or only via native UI with re-auth)

1. `getFirebaseIdToken()` / `getFirebaseIdTokenAsync(...)` — returns Google/Firebase ID token credential to JS; XSS = credential exfiltration and account takeover
2. `enableUninstallProtection(adminPinHash)` — enables device-level uninstall lock from JS; XSS can lock the legitimate user out of their own device
3. `releaseUninstallProtectionNatively()` — device security release; keep server-approved but remove from JS surface or gate behind native biometric/PIN re-auth
4. `captureScreenAreaOcr(...)` — screen capture + OCR; XSS can scrape screen content
5. `adminCreateDemoAccount(payloadJson)` — account creation with no role check/confirmation (if admin account creation must remain, move to a native admin screen, not the portal WebView)

---

## 4. Top 5 most sensitive methods

1. **`adminCreateDemoAccount(payloadJson)`** (WebAppBridge) — creates arbitrary user accounts (with passwords/roles) in Firestore. Exposed with only `isTrustedBridgeWebViewSync` + dashboard-tab check; **no role check, no confirmation**. Portal XSS → attacker-created accounts.
2. **`getFirebaseIdToken()`** (StudyPortalBridge) — returns the user's Google/Firebase ID token to JavaScript. Portal XSS → token exfiltration → account takeover / cloud data access until token expiry.
3. **`enableUninstallProtection(adminPinHash)`** (StudyPortalBridge) — toggles the device uninstall lock from JS with no confirmation. Portal XSS can lock the user out of their own device (denial of service) or, via social engineering, an attacker-controlled PIN.
4. **`captureScreenAreaOcr(left, top, width, height)`** (StudyPortalBridge) — captures a screen region and OCRs it. Portal XSS → silent screen-content scraping/exfiltration.
5. **`adminListCollection(collectionName)`** / **`adminInspectStudent(uid)`** (WebAppBridge) — read any Firestore collection / any student's vault with only URL trust, no admin role check. Portal XSS → mass student-data exposure.

Honorable mention: `setEffectiveRole(role)` — writes `portalEffectiveRole` used for UI chrome only (not for `isAdmin`), but it is a role-related setter reachable from JS; must never be wired into authorization.

---

## 5. Recommended next steps

1. **Remove credential exposure:** stop returning `getFirebaseIdToken()` / `getFirebaseIdTokenAsync()` to WebView. Provide signed, short-lived, scoped tokens only through a native UI flow, or drop the bridge methods entirely.
2. **Add `bridgeRunVerifiedAdminAction` (role + confirmation) to all admin mutations:** `adminCreateDemoAccount`, `adminTriggerBackup`, `adminInspectStudent`, `adminListCollection`, `adminUpdateContentStatus`, `publishSectionLiveTest`, `syncCloudVault`, `setFeatureControlsJson`, `teamDocUpsert`/`teamRoomUpsert`. At minimum, gate these on `GoogleSignInManager.isAdmin`.
3. **Add native confirmations for:** `saveSilentPdf(...)`, `toggleDndMode()`/`enableDndNow()`, `enterExamLockMode()`, `exitExamLockMode()`, system-settings intents, `printActiveWebView`/`downloadA4PdfFromWeb`, `submitUninstallRequest`, `requestOwnDataDeletion`.
4. **Separate device-security commands from the portal:** move `enableUninstallProtection` / `releaseUninstallProtectionNatively` and screen-capture/OCR commands out of `@JavascriptInterface` or gate them behind native biometric/PIN re-auth so portal XSS cannot silently invoke them.
5. **Treat `isTrustedBridgeWebViewSync` as origin trust, not XSS protection:** document that every bridge method reachable from the portal origin is reachable by XSS in that origin. Defense in depth (role checks, confirmations, credential removal) is the actual control boundary.
6. **Hardening (optional):** restrict `captureAndRecognizeAnswer`/`startVoiceDictation` to the dashboard tab (`requiredTabId = R.id.nav_dashboard`) like other sensitive setters, and add `requiredTabId` checks to team-room write methods.

---

**Files reviewed:** `MainActivity.kt` (bridge sections), `BridgeAdminAndTeam.kt`, `BridgeDeviceAndAdminHelpers.kt`, `MainActivityWebView.kt`, `MainActivityBridgeDispatch.kt`, `MainActivityBridgeAccountAndAdmin.kt`, `BridgeExamOcrAndAi.kt`, `BridgeProfileFocusAndCommunity.kt`, `GoogleSignInManager.kt`.

No code was modified.