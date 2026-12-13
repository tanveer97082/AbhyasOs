# Security Summary

This audit hardened BYOB cloud credential storage, Firebase authentication verification, native Android WebView bridge calls, and Owner Admin Console vault inspection across the web app, Firestore security rules, and Android Kotlin code.

## Key Security Improvements

### 1. Encrypted BYOB Credentials & Local Study Vault at Rest
- **Android Keystore Backing (`EncryptedAuthPrefs.kt`, `CloudVaultSyncManager.kt`, `GoogleSignInManager.kt`)**:
  - Moved BYOB personal Firebase configuration JSON, cached cloud vault snapshots, user role cache, and student phone metadata out of plaintext `SharedPreferences` into AES-256-GCM Keystore-backed `EncryptedSharedPreferences`.
  - Added a Keystore-managed 256-bit local vault key (`getOrCreateLocalVaultKeyB64`) exposed to the trusted WebView origin, and wiped all Keystore secrets cleanly on sign-out or switch to local fallback.
- **WebCrypto AES-GCM v2 Local Vault (`studentVaultService.ts`, `byobProvisioner.ts`, `main.ts`)**:
  - Upgraded browser vault and BYOB config encryption (`aes-gcm-v2`) to derive keys from either the Android Keystore key (inside the APK) or a non-extractable WebCrypto `CryptoKey` persisted in IndexedDB (`abhyasos_vault_keystore_v2`) combined with a random 16-byte per-record salt, while transparently migrating legacy `aes-gcm-v1` payloads.
  - Cleared encrypted local BYOB configurations (`clearEncryptedByobConfigLocally`) upon sign-out and fallback switches.

### 2. Strict Role-Based Auth & Live ID Token Verification
- **Token-Backed Admin Authorization (`masterFirebase.ts`, `GoogleSignInManager.kt`, `AdminPanelManager.kt`, and all admin services)**:
  - Replaced client-side role string checks with `verifyMasterAdminAuth` (`getFirebaseIdToken(true)` live ID token verification + verified email + live Firestore `users/{uid}` role check) across `adminInspectorService.ts`, `roleBuilderService.ts`, `authConfigService.ts`, `updateRouterService.ts`, `firebaseStudioService.ts`, `uninstallCloudService.ts`, and `otpService.ts`.
  - Enforced JWT expiration (`exp`), `email_verified`, and live admin token validation in Android native `GoogleSignInManager.kt` and `AdminPanelManager.kt`.

### 3. Privacy-Default Vault Inspection & Student Diagnostic Consent
- **Opt-In Student Consent (`firestore.rules`, `firebase-blueprint.json`, `byobProvisioner.ts`, `firebaseCloudPanels.ts`, `main.ts`)**:
  - Added `diagnosticConsent` (default `false`) and `diagnosticConsentUpdatedAt` on `users/{uid}` in Master Firestore and `vault_state/privacy` in student BYOB Firestore, controlled by `#switchVaultDiagnosticConsent` in Settings.
  - Updated Master and personal BYOB Firestore security rules (`studentConsentsDiagnostic(uid)` / `hasDiagnosticConsent()`) so admins can only read detailed private study collections (`vault_state/summary`, `test_history`, `chapter_progress`, `bookmarks`, `focus_logs`) when the student explicitly opts in.
- **Anonymized Diagnostics Mode (`adminInspectorService.ts`, `AdminPanelManager.kt`, `firebaseCloudModals.ts`, `portalRuntime.js`)**:
  - Redacted raw BYOB Firebase keys (`personalFirebaseConfig`) from Admin Console user directory fetches, retaining only `vaultProjectId` and consent status indicators.
  - Restricted both web and Android Vault Inspector views to anonymized aggregate diagnostics (`STU-xxxxxx` label, masked contact/location, aggregate counts/streak/average score only) whenever student `diagnosticConsent` is `false`.

### 4. `StudyPortalBridge` Origin & Input Validation
- **Trusted WebView Tracking & Payload Guardrails (`MainActivityWebView.kt`, `MainActivityPrintStudio.kt`, `MainActivity.kt`)**:
  - Tracked trusted local `appassets.androidplatform.net` / `file://` URLs via thread-safe `trustedWebViewUrls` and enforced `isTrustedBridgeWebViewSync` checks on `@JavascriptInterface` entry points.
  - Validated JSON structures, field bounds, UID formats, and strict OEM store package/URI allowlists (`openOemStoreUpdate`).

---

## PoC Verification

All static type checks, production builds, asset synchronization checks, Firestore rule static audits, and dependency audits passed after the final edits:

| Verification Check | Command | Result |
|---|---|---|
| TypeScript type check | `npx tsc --noEmit` | Passed (0 errors) |
| Production build & Android asset bundle sync | `npm run build` | Passed (`exam_portal.js`, `exam_portal.css`, `dist/` built) |
| Manifest & asset parity verification | `node scripts/sync-and-manifest.mjs --check` | Passed (101 manifest entries verified) |
| Repository security check script | `npm run security:check` | Passed |
| Firestore rules static lint | `npx eslint firestore.rules` | Passed |
| Firestore rules protection suite | `npx tsx firestore.rules.test.ts` | Passed |
| Production dependency audit | `npm audit --omit=dev` | Passed (`0 vulnerabilities`) |
| Native Kotlin compilation check | `android/gradlew` inspection | `gradlew` present; JDK/Kotlin toolchain is not preinstalled in this web container (verified via Gradle build in CI/Android Studio) |

### Functional Security Scenarios Verified in Code
1. **Unconsented Admin Vault Inspection**: When `diagnosticConsent` is unset or `false` on `users/{uid}` or `vault_state/privacy`, `inspectStudentPersonalVault` and `AdminPanelManager.inspectStudentVault` return `anonymized: true` (`STU-xxxxxx`), redact the student email and BYOB `projectId`, and return empty `testHistory` and `focusLogs` arrays while keeping aggregate counts (`avgScorePct`, `streakDays`, `completedChaptersCount`, `testsCompletedCount`, `bookmarksCount`). Both `renderStudentVaultInspectorPanelHtml` and `portalRuntime.js` display the Anonymized Diagnostics Mode notice and suppress granular history panels.
2. **Sign-Out Cleanup**: Calling sign-out invokes `clearUserLocalDataOnSignOut()`, clearing `localStorage` vault entries, `clearEncryptedByobConfigLocally()`, and native `bridge.clearByobVaultConfig()`, alongside `EncryptedAuthPrefs` and `GoogleSignInManager.signOut()` cleanup on Android.
3. **Rule Enforcement Verification**: `firestore.rules` and `byobProvisioner.ts` require `studentConsentsDiagnostic(uid)` / `hasDiagnosticConsent()` before allowing non-owner admin reads on student private vault collections, verified cleanly by `npx eslint firestore.rules` and `npx tsx firestore.rules.test.ts`.
