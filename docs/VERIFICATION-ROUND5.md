# AbhyasOS — Verification Report (Round 5, 2026-12-16)

## Environment Versions (Termux Sandbox)
- **Node.js:** `v26.13.1`
- **firebase-tools:** `15.40.0`
- **Java:** `openjdk version "17.0.21.1" 2026-11-17`
- **Android SDK / Gradle:** Not installed in Termux sandbox
- **Playwright Browsers:** Unsupported in Termux sandbox

---

## Executed Gates (2026-12-16, Exit Code `0`)

| Gate | Command | Result |
|---|---|---|
| TypeScript | `node node_modules/typescript/bin/tsc --noEmit` | ✅ Exit `0` (0 errors) |
| ESLint | `node node_modules/eslint/bin/eslint.js src --quiet` | ✅ Exit `0` (0 errors) |
| Portal Build | `node scripts/build-portal.mjs` | ✅ `portal/exam_portal.js` (`1658.8 KB` IIFE) + `portal/exam_portal.css` (`274.3 KB`) |
| Sync & Sign | `OTA_MANIFEST_PRIVATE_KEY="$TMPDIR/ota_manifest_private.pem" node scripts/sync-and-manifest.mjs` | ✅ `notes_data=802 files`, `ota_manifest v2026.12.16-6` (`809 entries`) |
| Vite Build | `node node_modules/vite/bin/vite.js build` | ✅ `105 modules`, `index-D-rNqgW1.js` `1,528.21 kB` (`426.23 kB` gzip) + lazy `noticesDrawerModal` (`2.19 kB` gzip), `floatingAiTutorModal` (`2.48 kB` gzip), `printStudioModal` (`2.64 kB` gzip) |
| Sync Check | `OTA_MANIFEST_PUBLIC_KEY="$TMPDIR/ota_manifest_public.pem" node scripts/sync-and-manifest.mjs --check` | ✅ `shared-renderer=125 (0 drift)`, `BRIDGE AUDIT total=177 | called-from-JS=171 | alive-native-only=6 | truly-dead=0` |
| Portal Boot | `node scripts/test-portal-boot.mjs` | ✅ 5/5 passed (`dashboard`, `revision`, `tests`, `notices` async, `notices-sync-fallback`) |
| Security Check | `node scripts/security-check.mjs` | ✅ `PASSED` |
| Math Sanitizer | `node scripts/test-math-sanitizer.mjs` | ✅ `PASS (28 passed, 0 failed)` |
| WhatsApp Worker | `node scripts/test-whatsapp-worker.mjs` | ✅ `PASS (4/4 worker + otpService fallback checks)` |

### Verbatim Gate Output Excerpt
```text
[build-portal] Compiled src/portal -> portal/exam_portal.js (1658.8 KB IIFE) + portal/exam_portal.css (274.3 KB)
[sync-and-manifest] SYNC COMPLETE | notes_data=802 files (copied=0, removed=0) | ota_manifest v2026.12.16-6 (809 entries)
✓ 105 modules transformed.
dist/assets/noticesDrawerModal-BdhR2zMn.js              5.89 kB │ gzip:   2.19 kB
dist/assets/floatingAiTutorModal-C_N6tFiB.js            7.49 kB │ gzip:   2.48 kB
dist/assets/printStudioModal-C9qZXdtn.js                8.64 kB │ gzip:   2.64 kB
dist/assets/index-D-rNqgW1.js                       1,528.21 kB │ gzip: 426.23 kB
[sync-and-manifest] CSS PARITY | classes web=1902 portal=1205 | theme-overrides web=701 portal=612 | shared-renderer=125 (0 drift)
[sync-and-manifest] CSS PLATFORM-ONLY | web-only=859 (admin-workspace/print-studio/floating-ai/notes-browser) | portal-only=162 (portal-shell/webview-compact)
[sync-and-manifest] CSS THEME-DELTAS (web/portal) | abhyas-dark=5/13 abhyas-light=3/4 amoled=228/122 cyber=97/111 dark=20/8 editorial=20/33 eye-shield=4/15 forest=75/60 high-contrast=96/107 light=3/4 midnight=46/48 navy=80/60 sepia=24/27
[sync-and-manifest] BRIDGE AUDIT | total=177 | called-from-JS=171 | alive-native-only=6 [hasFocusShieldPin, isOfficialNoticeAutofetchEligible, isSpeaking, openTestHistoryHub, setStudentAvatar, shareInstalledApk] | truly-dead=0
[sync-and-manifest] CHECK PASSED | notes_data=802 files (copied=0, removed=0) | ota_manifest v2026.12.16-6 (809 entries)
[test-portal-boot] PASS mode=dashboard (html=1932 chars, callbacks=0)
[test-portal-boot] PASS mode=revision (html=11866 chars, callbacks=0)
[test-portal-boot] PASS mode=tests (html=14741 chars, callbacks=0)
[test-portal-boot] PASS mode=notices (html=1387 chars, callbacks=0)
[test-portal-boot] PASS mode=notices-sync-fallback (html=1387 chars, callbacks=0)
[test-portal-boot] ALL PORTAL BOOT & CALLBACK SMOKE TESTS PASSED
[security-check] PASSED: Manifest, FileProvider, R8/Signing, CI workflow, and code security checks succeeded.
[test-math-sanitizer] PASS (28 passed, 0 failed)
[test-whatsapp-worker] PASS (4/4 worker + otpService fallback checks)
```

---

## Clean-Clone Proof
- Cloned staged tree into `$TMPDIR/abhyasos_clean_proof` (`--no-hardlinks`), applied `git diff --cached --binary`, linked `node_modules`, and passed `tsc`, `eslint`, `build-portal`, `sync-and-manifest`, `vite build`, `sync-and-manifest --check`, `test-portal-boot`, `security-check`, and `test-math-sanitizer`.
- `UNSTAGED_TRACKED=0`; `colab-tpu-coding-agent/` and `docs/HANDOFF-*.md` remain untracked intentionally.

---

## Desktop / CI-Only Gates (Not Runnable in Termux Sandbox)

Run these on a desktop/CI machine with JDK 21+, Android SDK 35, Playwright browsers, and Firebase/Cloudflare credentials:

1. **Firestore Emulator & Rules Deploy** (Termux has JDK 17; `firebase-tools 15.40.0` requires JDK 21+):
   ```bash
   firebase emulators:exec --only firestore --project demo-abhyasos "npm test"
   firebase deploy --only firestore:rules
   ```
2. **Playwright E2E** (includes Download-App card + `#btnHeaderDownloadApk` + 429 retry + lazy Print Studio modal):
   ```bash
   npm run test:e2e
   ```
3. **Android Unit Tests (incl. `OtaBundleManagerSignatureTest`), Lint & Release APK**:
   ```bash
   cd android && ./gradlew testDebugUnitTest lintRelease assembleRelease
   ```
4. **Cloudflare Worker Secrets & Deploy**:
   ```bash
   cd cloudflare-worker
   npx wrangler secret put META_WHATSAPP_TOKEN
   npx wrangler secret put META_WHATSAPP_PHONE_ID
   npx wrangler deploy
   ```

---

## Round-7 Addendum: Static CI-Readiness Audit & Community Test Cross-Check (2026-12-16)

### CI-Readiness Audit (`.github/workflows/build-apk.yml`)

| Check | Status | Evidence / Fix |
|---|---|---|
| Emulator job Java vs `firebase-tools@13` vs `@firebase/rules-unit-testing@^6.0.0` | **PASS** | [build-apk.yml#L99-L104](file:///data/user/0/ai.antigem/files/home/AbhyasOs/.github/workflows/build-apk.yml#L99-L104): `java-version: '17'` + `firebase-tools@13` + `@firebase/rules-unit-testing@^6.0.0` (`initializeTestEnvironment`). |
| `npm test` script match | **PASS** | [package.json#L19](file:///data/user/0/ai.antigem/files/home/AbhyasOs/package.json#L19): `"test": "node firestore.rules.emulator.test.mjs"` matches `firebase emulators:exec --only firestore --project demo-abhyasos "npm test"`. |
| Playwright job, `ci-static-server.mjs`, `playwright.config.mjs`, fixtures | **PASS** | [build-apk.yml#L81](file:///data/user/0/ai.antigem/files/home/AbhyasOs/.github/workflows/build-apk.yml#L81), [playwright.config.mjs#L14-L22](file:///data/user/0/ai.antigem/files/home/AbhyasOs/playwright.config.mjs#L14-L22) (`127.0.0.1:4173`), [tests/ci-static-server.mjs#L9](file:///data/user/0/ai.antigem/files/home/AbhyasOs/tests/ci-static-server.mjs#L9); all 802 `notes_data` files present in `android/app/src/main/assets/notes_data/`. |
| Gradle 8.13 wrapper, conditional `google-services`, `BuildConfig.*` parity | **PASS** | [build-apk.yml#L160-L167](file:///data/user/0/ai.antigem/files/home/AbhyasOs/.github/workflows/build-apk.yml#L160-L167); every `BuildConfig.*` referenced in Java/Kotlin (`FIREBASE_PROJECT_ID`, `FIREBASE_API_KEY`, `GOOGLE_OAUTH_CLIENT_ID`, `MASTER_OWNER_PIN_HASH`, `ADMIN_EMAILS`, `DEBUG`, `VERSION_CODE`, `VERSION_NAME`) is declared in [android/app/build.gradle.kts#L88-L107](file:///data/user/0/ai.antigem/files/home/AbhyasOs/android/app/build.gradle.kts#L88-L107). |
| OTA signing hard-fail + stale-asset signature check | **FIXED → PASS** | [build-apk.yml#L41-L45](file:///data/user/0/ai.antigem/files/home/AbhyasOs/.github/workflows/build-apk.yml#L41-L45) & [L189-L193](file:///data/user/0/ai.antigem/files/home/AbhyasOs/.github/workflows/build-apk.yml#L189-L193) hard-fail on missing secrets; updated [build-apk.yml#L70-L79](file:///data/user/0/ai.antigem/files/home/AbhyasOs/.github/workflows/build-apk.yml#L70-L79) so the stale-asset Python gate also fails if `rebuilt.get("signature")` is empty or `signatureAlg != "SHA256withECDSA"`. |

### Community Integration Test & Field-Shape Drift Fix
- **Drift caught & fixed:** `isValidCommunityConfig()` in [firestore.rules#L190-L195](file:///data/user/0/ai.antigem/files/home/AbhyasOs/firestore.rules#L190-L195) requires `is_active` and `subject_id` (snake_case) via `hasOnly(...)`. Updated [FirebaseCommunityStore.kt](file:///data/user/0/ai.antigem/files/home/AbhyasOs/android/app/src/main/java/com/bseb/revisionnotes/FirebaseCommunityStore.kt) and [firestore.rules.emulator.test.mjs#L448-L460](file:///data/user/0/ai.antigem/files/home/AbhyasOs/firestore.rules.emulator.test.mjs#L448-L460) to use `is_active` and `subject_id` (removed invalid `isActive`/`subjectId` keys).
- **Status:** `node --check firestore.rules.emulator.test.mjs` → `SYNTAX_OK`. **NOT-RUN** in Termux (JDK 17 vs JDK 21+ required by `firebase-tools 15.40.0`); run via `firebase emulators:exec --only firestore --project demo-abhyasos "npm test"`.


---

## Round-8 Addendum: First Fully Green CI + Production Deploy (2026-12-17)

- **CI run 49890525229: ALL THREE JOBS PASSED** (Security & Asset Parity Checks ·
  Lint & Build Signed Release APK · Publish GitHub Release). This was the first
  complete green pipeline after the e2e/rules/Kotlin/Java fixes.
- **GitHub Release published:** `v2026.12.17.012806-221` with
  `AbhyasOS-v2026.12.17.012806-android-universal-release.apk` (50.4 MB) and the
  signed `ota_manifest.json`.
- **firestore.rules deployed to production** (project `gen-lang-client-03527469-7aaf8`)
  via `firebase deploy --only firestore:rules` on 2026-12-17. The first deploy
  surfaced a real bug: `isStr()` was called by the `public_notes` rule but never
  defined (compiler warning "Invalid function name"), so every public-notes write
  was denied. `isStr(v, minLen, maxLen)` was added and the rules redeployed cleanly.
- `.gitignore` now ignores `__pycache__/` and `*.pyc` (colab-tpu-coding-agent/).
- Android `getPracticeBankJson` untrusted-bridge fallback aligned from `"[]"` to
  `"{}"` (matches the error path and the practice-bank object schema).

---

## Round-15 Addendum: Compliance, Guardian Gate, In-App Deletion, Incident SOP & Error Mapping (2026-12-17)

### Summary of Changes
- **P0 Age / Parental Consent Gate:**
  - `src/main.ts` (`renderAuthGateHtml`, `bindAuthGateEvents`, `renderGuardianConsentPromptModalHtml`), `src/portal/portalRuntime.js` (`renderPortalAuthModalHtml`, `bindPortalAuthModalEvents`), and `android/.../GoogleSignInManager.kt` (`confirmGuardianConsent`, wired into `SettingsBackupAndUpdatesSection.kt` and `MainActivityNavDrawer.kt`): mandatory 18+ / parent-guardian checkbox disables cloud sign-in/sign-up actions until checked. Offline notes remain ungated; never shown in Android app reader or after consent is recorded.
  - `src/services/masterFirebase.ts` & `firestore.rules`: records `guardianConsentAt` (timestamp) + `consentMethod: 'self_attestation_v1'` on `users/{uid}` (new profiles + one-time prompt for existing signed-in users).
  - `public/privacy-policy.html` (§4) & `public/terms.html`: documented the mandatory attestation checkbox mechanism.
- **P1 In-App Data Deletion Flow:**
  - `firestore.rules`: added `match /data_deletion_requests/{uid}` (owner create with `status == 'requested'` & `requestedAt == request.time`; owner/admin read; admin-only status updates `requested` → `processing` → `completed`/`rejected` with `processedAt` + `processedBy`; `allow delete: if false`) and enabled admin `allow delete` on `users/{uid}` and its subcollections (`vault_state`, `test_history`, `chapter_progress`, `bookmarks`, `focus_logs`).
  - `src/main.ts` (`btnSettingsRequestDeletion`) & `src/portal/portalRuntime.js` (`btnPortalRequestDeletion` + `AndroidBridge.requestOwnDataDeletion`): student confirmation dialog + live status chip.
  - `src/services/adminInspectorService.ts` (`processDataDeletionRequest`), `src/ui/firebaseCloudModals.ts` (`deletions` tab), `src/portal/portalRuntime.js` (`deletions` tab), `android/.../AdminPanelManager.kt`, and `MainActivity.kt`: ordered deletion (`vault_state`, `test_history`, `chapter_progress`, `bookmarks`, `focus_logs`, `feature_grants`, `security_control` → `district_roster/{uid}` → `topper_showcase/{uid}` → `public_notes` where `authorUid == uid` → `uninstall_requests/{uid}` → `users/{uid}` → `admin_audit` → `completed`), leaving status in `processing` on partial failure.
  - `firestore.rules.emulator.test.mjs`: added guardian consent + `data_deletion_requests` rules tests (`node --check firestore.rules.emulator.test.mjs` passed).
- **P2 72-Hour Breach Response SOP:** Created `docs/INCIDENT-RESPONSE.md` and linked it from `public/privacy-policy.html` §5 and `README.md`.
- **P3 Admin Error Mapping:** Mapped `permission-denied`, `not-found`, `failed-precondition`, `unavailable`, `deadline-exceeded`, `already-exists` to friendly EN/HI messages in `src/services/masterFirebase.ts` (`formatFirestoreErrorForUser`), `src/main.ts` (fixed raw `err.message`/`String(err)` in role/crash handlers), `src/portal/portalRuntime.js` (`formatPortalFirestoreError`), `AdminPanelManager.kt` (`formatFirestoreErrorForUi`), and `BridgeProfileFocusAndCommunity.kt`.
- **P4 Accessibility (`<img>` alt audit):** Audited all 6 `<img>` elements in `src/` (`src/main.ts`, `src/utils/pdfViewerShared.ts`, `src/portal/portalRuntime.js`); 6/6 now carry descriptive `alt` text (enhanced `src/main.ts` NCERT diagram `alt` with chapter title + index).

### Gate Results (2026-12-17)
- `OTA_MANIFEST_PUBLIC_KEY="$TMPDIR/ota_manifest_public.pem" OTA_MANIFEST_PRIVATE_KEY="$TMPDIR/ota_manifest_private.pem" npm run verify` → **PASS (ALL 9 LOCAL GATES PASSED)**:
  - `tsc --noEmit`: 0 errors
  - `eslint src`: 0 errors
  - `build-portal`: `1710.0 KB IIFE` + `275.6 KB` CSS
  - `vite build`: `index` `1,563.24 kB | gzip: 435.85 kB`
  - `sync-and-manifest --check`: `shared-renderer=131 (0 drift)`, `BRIDGE AUDIT | total=176 | called-from-JS=176 | alive-native-only=0 [] | truly-dead=0`, `ota_manifest v2026.12.17-1 (809 entries)`
  - `test:portal`: 5/5 modes passed
  - `security:check`: PASSED
  - `test-math-sanitizer`: 28/28 passed
  - `test-whatsapp-worker`: 4/4 passed
- `node --check firestore.rules.emulator.test.mjs` → **PASS**
- **Firestore Rules Deploy:** `firebase deploy --only firestore:rules --project gen-lang-client-03527469-7aaf8` → **DEPLOYED** (`✔ cloud.firestore: rules file firestore.rules compiled successfully`, `✔ firestore: released rules firestore.rules to cloud.firestore`, `✔ Deploy complete!`).

### NOT-RUN Blockers in Termux Sandbox
1. **Firestore Emulator:** `firebase emulators:exec --only firestore --project demo-abhyasos "npm test"` — blocked in Termux (`java -version` = `openjdk version "17.0.21.1"`; `firebase-tools` requires JDK 21+).
2. **Playwright E2E:** `npx playwright install --with-deps chromium && npm run test:e2e` — blocked in Termux (Chromium unsupported on Android Termux).
3. **Android Gradle:** `cd android && ./gradlew testDebugUnitTest lintRelease assembleRelease` — blocked in Termux (no Android SDK installed).
4. **Cloudflare Worker Deploy:** `cd cloudflare-worker && npx wrangler whoami` failed with `Error: Unsupported platform: android arm64 LE` (`workerd/lib/main.js:60`). Owner desktop commands:
   ```bash
   cd cloudflare-worker
   npx wrangler secret put META_WHATSAPP_TOKEN
   npx wrangler secret put META_WHATSAPP_PHONE_ID
   npx wrangler deploy
   ```

### Pre-Commit & Owner Checklist
- **Intentionally Untracked:** `colab-tpu-coding-agent/`, `docs/HANDOFF-*.md` (plus gitignored `cdn_content/`, `cloudflare_r2_content/`).
- **Suggested Commit Split:**
  1. `feat(compliance): add DPDP guardian consent gate, in-app data deletion flow, and 72h incident SOP` (`firestore.rules`, `firestore.rules.emulator.test.mjs`, `public/*`, `docs/INCIDENT-RESPONSE.md`, `README.md`)
  2. `feat(app): wire guardian gate, deletion queue, admin error mapping, and img alt improvements` (`src/*`, `portal/*`, `android/*`, `docs/VERIFICATION-ROUND5.md`)
- **Owner Final Checklist:**
  - Commit & push to `main` → confirm `.github/workflows/build-apk.yml` all 3 jobs green.
  - Confirm GitHub Actions secrets `OTA_MANIFEST_PRIVATE_KEY` and `OTA_MANIFEST_PUBLIC_KEY` are set and OTA private-key backup location is secured.
  - Confirm Cloudflare Worker secrets (`META_WHATSAPP_TOKEN`, `META_WHATSAPP_PHONE_ID`) + `npx wrangler deploy` from desktop.

---

## Round-16 Addendum — Complete Feature Registry, Theme Allowlist & Cross-Shell Enforcement (2026-12-17)

- **Catalog additions (21 total IDs)**: Added `theme_picker`, `quick_pdf_export`, `ebook_download`, `ocr_tools`, `ai_model_download` to `APP_FEATURES_CATALOG` (`src/utils/profileBuilderShared.ts`) and `isValidFeatureId` (`firestore.rules`). Parity verified by `verifyFeatureCatalogRulesParity()` in `scripts/sync-and-manifest.mjs`.
- **Theme allowlist (`allowedThemes`)**: Added `allowedThemes?: string[]` (global + per-scope) to `FeatureControlsConfig`, `resolveAllowedThemes()` (`src/utils/featureEntitlementsShared.ts`), `isValidAllowedThemesList` (`firestore.rules`), and Admin UI multi-select + `"Themes: all allowed"` reset + `theme_allowlist` audit log across Web, Portal, and Native Owner Panel.
- **Firestore Rules Deploy**: `node /data/user/0/ai.antigem/files/usr/bin/firebase deploy --only firestore:rules --project gen-lang-client-03527469-7aaf8` -> **Deploy complete!**.
- **Unit Tests**: `node scripts/test-feature-entitlements.mjs` -> **PASS (11/11 resolution, sanitizer & theme allowlist checks)**.
- **Syntax Checks**: `node --check firestore.rules.emulator.test.mjs` -> exit 0; `node --check tests/e2e-glitch-scan.spec.mjs` -> exit 0.
- **Local `npm run verify` (with OTA signing keys)**: **ALL 9 LOCAL GATES PASSED** (`tsc` 0 errors, `eslint src` 0 errors, `build-portal` `1722.8 KB IIFE`, `vite build` `index 1,569.52 kB | gzip: 437.69 kB`, `sync --check` `shared-renderer=131 (0 drift)` & `BRIDGE AUDIT total=176 | called-from-JS=176 | alive-native-only=0 | truly-dead=0`, `test:portal` `5/5`, `security:check`, `test-math-sanitizer` `28/28`, `test-whatsapp-worker` `4/4`).
- **NOT-RUN in Termux (run on Desktop/CI)**:
  - `firebase emulators:exec --only firestore --project demo-abhyasos "npm test"` (blocked: Termux `openjdk 17.0.21.1` vs JDK 21+ required by `firebase-tools`)
  - `npx playwright install --with-deps chromium && npm run test:e2e` (blocked: Chromium unsupported in Termux)
  - `cd android && ./gradlew testDebugUnitTest lintRelease assembleRelease` (blocked: no Android SDK in Termux)

---

## Round-17 Addendum — Kotlin Compile/Lint Fixes, Alt-Text Audit & Execution Proofs (2026-12-17)

### P0. Kotlin Compile Fixes & Sibling Audit
- **Verified fixes**:
  - `AdminPanelManager.kt`: `import java.util.Locale` (`L15`, used at `L982`), `GoogleSignInManager.currentUser(context)?.email` (`L699, L1072`, 0 `getGoogleEmail` hits), `GoogleSignInManager.ensureFreshIdToken(context)` (`L84, L693, L722, L743, L1067`, 0 `getFreshIdToken` hits).
  - `SettingsBackupAndUpdatesSection.kt`: `AppPreferences.getStudyMedium(...) == StudyMedium.ENGLISH` (`L385, L436, L561, L630`).
- **Additional compile & lint bugs caught and fixed**:
  - `AdminPanelManager.kt:602,623`: `upsertDoc` destructured `val (_, token)` instead of `val (adminUid, token)`, causing `Unresolved reference 'adminUid'` at `L623`. Fixed destructuring to `val (adminUid, token) = requireAdminToken(context)`.
  - `AdminPanelManager.kt:1069,1116,1151,1187`: 4 `[NewApi]` lint errors from `java.time.Instant.now().toString()` (API 26 vs `minSdk` 24). Replaced with API-24-compatible `nowIso8601Utc()` (`SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US)` in `UTC`).
- **Sibling grep patterns (all clean)**:
  - `rg -n "getGoogleEmail|getFreshIdToken|ensureFreshIdToken|\.lowercase\(Locale" android/app/src/main/java/` -> 0 hits for `getGoogleEmail`/`getFreshIdToken`; all `ensureFreshIdToken` calls inside `suspend`/`withContext`/`runBlocking`; all `.lowercase(Locale.*)` files import `java.util.Locale`.
  - `rg -n "getStudyMedium" android/app/src/main/java/` and `rg -n 'getStudyMedium.*==\s*"|==\s*"(en|hi)"' android/app/src/main/java/` -> 0 string comparisons on `getStudyMedium` (only `MainActivityEbooksAndPdf.kt:965` compares regex group `med == "en"`).
  - `AppPreferences.(get|save)[A-Za-z0-9_]+` AST/regex check -> 77 definitions in `AppPreferences.kt` + `prefs/*.kt`, 0 missing calls.

### P1. Accessibility `alt=` Audit
- `src/utils/mathSanitizer.ts:208-209`: `alt` already allowed in `NOTES_TAG_ATTRS.img` and `NOTES_TAG_ATTRS.image`.
- `alt=` counts (before -> after, unchanged because all existing `<img>` tags already had `alt=`):
  - `src/main.ts`: 3/3 (`L2788`, `L11026`, `L11489`)
  - `src/utils/pdfViewerShared.ts`: 1/1 (`L299-304`)
  - `src/utils/examPackUiShared.ts`: 0/0 (no `<img>` tags)
  - `src/portal/portalRuntime.js`: 2/2 (`L18141`, `L18285`)
  - `public/notes_data/**/*.json`: 60/60 `<img>` tags have `alt=` (`noAlt: 0`)

### P2. Execution Proof Attempts & Receipts
- **Local `npm run verify` (with OTA signing keys)**: **9/9 PASSED** (`tsc` 0 errors, `eslint src` 0 errors, `build-portal` `1722.8 KB IIFE`, `vite build` `index 1,569.52 kB | gzip: 437.69 kB`, `sync --check` `shared-renderer=131 (0 drift)` & `BRIDGE AUDIT total=176 | called-from-JS=176 | alive-native-only=0 | truly-dead=0`, `test:portal` `5/5`, `security:check`, `test-math-sanitizer` `28/28`, `test-whatsapp-worker` `4/4`).
- **Android Gradle (`cd android && ./gradlew lintRelease assembleRelease --console=plain`)**: **BUILD SUCCESSFUL in 13m 31s** (exit 0; `compileReleaseKotlin`, `lintAnalyzeRelease`, `minifyReleaseWithR8`, `lintRelease`, `packageRelease`, `assembleRelease` all passed).
- **Android Unit Tests (`cd android && ./gradlew testDebugUnitTest --console=plain`)**: `compileDebugUnitTestKotlin` PASSED; runtime **BLOCKED** in Termux/aarch64 (`9 tests completed, 9 failed`: `java.lang.UnsatisfiedLinkError at ClassLoader.java:2434` / `AssertionError at DefaultNativeRuntimeLoader.java:159` — Robolectric native runtime lacks aarch64/Termux binary).
- **Firestore Emulator (`firebase emulators:exec --only firestore --project demo-abhyasos "npm test"`)**: **BLOCKED** in Termux (`openjdk version "17.0.21.1"`, `Error: firebase-tools no longer supports Java version before 21. Please install a JDK at version 25 or above to get a compatible runtime.`).
- **Playwright E2E (`npx playwright install --with-deps chromium && npm run test:e2e`)**: **BLOCKED** in Termux (`Error: Unsupported platform: android` at `playwright-core/.../computeDefaultCacheDirectory`).
- **Firestore Rules Deploy**: No `firestore.rules` changes in Round 17 (already deployed 2026-12-17 in Round 16).

### P3. Staging & Final Owner Checklist
- **Staged files**: All tracked modified files staged via `git add -u` (`git diff --name-only` is empty; `0` commits made; `docs/HANDOFF-*.md` left untracked).
- **Suggested commit split**:
  1. `feat(rules,tests): add 21-feature registry, allowedThemes validation, and emulator/e2e coverage` (`firestore.rules`, `firestore.rules.emulator.test.mjs`, `scripts/test-feature-entitlements.mjs`, `tests/e2e-glitch-scan.spec.mjs`)
  2. `feat(web,portal,android): enforce 21 features, allowedThemes allowlist, and fix Android compile/lint` (`src/*`, `portal/*`, `android/*`, `ota_manifest.json`, `public/ota_manifest.json`, `docs/VERIFICATION-ROUND5.md`)
- **Owner Final Checklist**:
  1. Review staged diff, commit in 1–2 commits, and `git push` to `main` → verify `.github/workflows/build-apk.yml` (Firestore emulator, Playwright E2E, Gradle `testDebugUnitTest lintRelease assembleRelease`).
  2. Confirm GitHub Actions secrets `OTA_MANIFEST_PRIVATE_KEY` and `OTA_MANIFEST_PUBLIC_KEY` are set, and OTA private-key backup outside repo (`$TMPDIR/ota_manifest_private.pem`) is safely archived.
  3. Confirm Cloudflare Worker secrets (`META_WHATSAPP_TOKEN`, `META_WHATSAPP_PHONE_ID`) + `cd cloudflare-worker && npx wrangler deploy` from desktop.
  4. `firestore.rules` already deployed to `gen-lang-client-03527469-7aaf8` (2026-12-17).


