# Security Audit Report — AbhyasOS / Bihar Board Notes Pro

Date: 2026-12-11
Scope: Android app (Kotlin + WebView portal), web app (TypeScript/Vite, `src/`), Firestore security rules, GitHub Actions workflows, OTA/update mechanisms.
Method: Evidence-based code review against `javascript-general-web-frontend-security.md` (skill reference) for the web/portal JS, and Android platform best practices for the native app (no Kotlin/Android reference exists in the skill). Every finding cites file + line/function.

## Executive summary

No remotely exploitable critical vulnerability was confirmed. The codebase already has strong controls in several places (Firestore default-deny rules with PII isolation, OTA SHA-256 + host allowlist + path confinement, WebView URL interception that blocks remote pages from reaching the JS bridge, in-app updater signing-cert verification, `allowBackup=false`, cleartext disabled).

Three concrete issues were found and patched in this change set (repo side):
1. `topper_showcase` documents were readable by any verified user even when not published as a topper badge (minors' name/district/score exposure) — rules tightened (**you must re-publish `firestore.rules` in Firebase Console**).
2. OTA silent sync could falsely report "up to date" when a bundle file was missing locally (count-only check) — existence check added.
3. Portal background sync re-render could wipe the open login sheet's typed email/password/OTP inputs — render guards added.

Remaining items are hardening/console actions (API key restrictions, CSP, token storage encryption, one unused repo secret), listed with exact steps below.

---

## High

### SEC-01 — Topper showcase PII readable by any signed-in user (DATA LEAKAGE) — PATCHED (repo), console re-publish required
- Location: `firestore.rules`, `match /topper_showcase/{uid}` (was line 261)
- Evidence (before):
  ```
  allow get: if isVerified() && isValidId(uid);
  allow list: if isVerified() && resource.data.badgeUnlocked == true;
  ```
- Impact: Any verified account (e.g. a student with a free Gmail login) could read any student's showcase document by uid — name, district, state, avgScore, streak — even for students who never unlocked the topper badge. List was badge-gated, single-doc get was not (enumerable if uids leak via leaderboard/other surfaces).
- Fix applied: `allow get: if isVerified() && isValidId(uid) && (isOwner(uid) || isAdmin() || resource.data.badgeUnlocked == true);`
- User action: **Re-publish `firestore.rules`** in Firebase Console (Firestore → Rules → paste repo file → Publish). Repo change alone does nothing until published.

## Medium

### SEC-02 — Firebase session tokens stored in plaintext SharedPreferences — PATCHED (repo), CI verifies on push
- Location: `GoogleSignInManager.kt` + `AppPreferences.kt` keys `google_auth_id_token_v1`, `google_auth_refresh_token_v1`, `google_auth_uid_v1`, `google_auth_email_v1`, `google_auth_display_name_v1`, `google_auth_photo_url_v1`, `google_auth_expiry_ms_v1` (were via `AppPreferences.prefs()`, MODE_PRIVATE).
- Impact: Tokens are sandbox-protected and `android:allowBackup="false"` (AndroidManifest.xml:27) blocks adb backup extraction, but a rooted/compromised device or malware with root can read prefs and reuse the refresh token from anywhere until revoked.
- Fix applied: New file `EncryptedAuthPrefs.kt` wraps `EncryptedSharedPreferences` (androidx.security:security-crypto:1.0.0) with an AES256_GCM `MasterKey` in the Android Keystore. All 7 auth keys now read/write through EncryptedAuthPrefs only.
- Migration (transparent — existing users are NOT signed out): on first read of a key missing from the encrypted store, the value is copied from the legacy plaintext prefs into the encrypted store and the plaintext key is deleted. All new writes go to encrypted storage and purge the plaintext copy. `signOut()` clears both stores (`EncryptedAuthPrefs.clearAuthKeys()`). `ensureFreshIdToken()` reads encrypted prefs.
- minSdk = 24 >= API 23 requirement, so EncryptedSharedPreferences is supported on all devices. Application context is used to avoid Activity-context leaks.
- Dependency added: `implementation("androidx.security:security-crypto:1.0.0")` in `android/app/build.gradle.kts`.
- Note: Kotlin cannot be compiled locally (no JDK); CI will compile on push and catch syntax errors.

## Medium (continued)

### SEC-03 — No Content Security Policy (web + portal) — DOCUMENTED (no code change)
- Location: `index.html` (no CSP meta/header), `android/app/src/main/assets/exam_portal.html` (no CSP meta).
- Rule: JS-CSP-001. Impact: No defense-in-depth if an XSS sink is ever fed attacker data (current portal/web escaping is good, see Verified Controls).
- Status: Documented only. `index.html` and `exam_portal.html` are intentionally NOT edited here — confirm with the product owner before adding CSP, since a restrictive CSP can break Firebase popup auth, Identity Toolkit redirects, and Firestore websockets.
- Recommended CSP:

  **Web (index.html, delivered over HTTPS via hosting header or `<meta http-equiv="Content-Security-Policy">`):**
  ```
  script-src 'self' https://apis.google.com https://www.gstatic.com https://*.googleapis.com;
  connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com wss://*.googleapis.com;
  frame-src https://*.firebaseapp.com https://accounts.google.com;
  object-src 'none'; base-uri 'self'; frame-ancestors 'none';
  ```
  Rationale: Google Sign-In / Identity Toolkit scripts from `apis.google.com`/`www.gstatic.com`; Firebase REST + Firestore + Realtime Database over `*.googleapis.com`/`*.firebaseio.com` and Firestore websockets (`wss://*.googleapis.com`); Firebase auth popups/iframes and Google account consent under `*.firebaseapp.com`/`accounts.google.com`.

  **Portal (exam_portal.html, file:// URL inside the app WebView):**
  ```
  <meta http-equiv="Content-Security-Policy" content="script-src 'self'; object-src 'none'; base-uri 'self';">
  ```
  Rationale: `file://` portal loads all scripts from `android_asset/`/local assets, so `script-src 'self'` is safe and blocks any injected remote script. `object-src 'none'` blocks plugins; `base-uri 'self'` blocks base-uri hijacking. Because the portal is local, `connect-src`/`frame-src` for Firebase/Google are not required by the portal itself (the native WebView bridge handles network; remote pages are intercepted and kicked to the external browser). If the portal ever embeds Firebase SDK or Google popups, extend `script-src`/`connect-src`/`frame-src` to match the web values above and retest.

- Verification step after adding CSP: sign in with Google + email/password, refresh a token, open Firestore websocket, and confirm no CSP violations in logcat / DevTools.


### SEC-04 — OTA-supplied portal code is fully trusted (supply-chain trust surface)
- Location: `OtaBundleManager.kt` (`resolveExamPortalUrl`, `checkAndSyncOtaBundle`), `MainActivityWebView.kt:155-156` bridge injection.
- Evidence: Portal JS/HTML is downloaded from GitHub raw and executed in a WebView that has the full `AndroidBridge` (80+ methods incl. printing, downloads, OTA sync, leaderboard publish). SHA-256 pinning in `ota_manifest.json` + host allowlist + staging verification are present and strong, so the residual risk is repo-commit compromise = device code execution. This is inherent to the OTA design.
- Mitigation present: manifest hashes, HTTPS host allowlist, canonical path confinement, JSON/HTML validation, atomic promotion. Keep repo write access limited to trusted accounts; consider signing manifests (e.g. minisign) as future hardening.

### SEC-05 — Firebase API keys in repo rely on console restrictions
- Locations: `firebase-applet-config.json` (web key), `android/app/google-services.json` (Android key).
- Impact: Both keys are client keys by design (not server secrets), but if unrestricted, anyone can abuse quota / call Identity Toolkit/Firestore endpoints as the project (Firestore rules still gate data; Auth abuse = SMS/email quota burn).
- User action (console): Google Cloud → APIs & Services → Credentials → restrict **Web key** to browser referrers (your domains) and **Android key** to application `com.abhyasos.prep` + SHA-1 `8D:99:58:44:...`. Verify after restricting that login still works.

## Low

### SEC-06 — Unused `SYNC_PAT` secret still present in repo settings
- Evidence: `gh secret list` shows `SYNC_PAT`; `grep -rn SYNC_PAT .github/ scripts/` returns no usage.
- Fix: Delete it in GitHub → Settings → Secrets if truly unused (fewer long-lived tokens = smaller leak surface). Not deleted automatically.

### SEC-07 — Web vault localStorage plaintext fallback
- Location: `src/services/studentVaultService.ts:616` — AES-GCM encrypted normally (line 606), plaintext JSON only if WebCrypto unavailable.
- Impact: On very old browsers the snapshot (incl. student's own BYOB project config) sits plaintext in localStorage. Low (own-device data, publishable keys).

### SEC-08 — Debug builds skip updater cert comparison
- Location: `GitHubUpdater.kt` `verifyApkIntegrity` — cert-match skipped when installed app is debuggable. Release builds unaffected. No action (debug-only convenience).

### SEC-09 — Legacy storage permissions still declared
- Location: `AndroidManifest.xml:35` `requestLegacyExternalStorage="true"`, `READ/WRITE_EXTERNAL_STORAGE` (maxSdk-gated, accepted practice). Modern Android ignores legacy mode; remove when minSdk-era devices no longer matter.

### SEC-10 — Crash reports can contain free-text notes/stack traces
- Location: `firestore.rules` `crash_reports` validation (size-limited, admin-only read — good). Residual: a user could paste PII into `userNote`. Admin-only read keeps exposure minimal; ensure crash uploads only happen with user action (current flow: pending draft → user-initiated).

## Bugs found (functional)

### BUG-01 — OTA silent sync false "up to date" — PATCHED
- Location: `OtaBundleManager.kt` `checkAndSyncOtaBundle` short-circuit (was: version + hash-count only).
- Impact: Deleted/corrupted bundle file with intact hash index → sync reports up-to-date, broken notes file never repaired until version bump or manual force refresh.
- Fix: Short-circuit now also verifies every manifest file exists on disk (`allLocalFilesPresent`).

### BUG-02 — Login sheet inputs wiped by background re-render — PATCHED
- Location: `exam_portal.js` `window.onNativeCommunityStateResult` (and leaderboard callback) called `renderDashboard()` unconditionally.
- Impact: Native community poll (45s) re-rendered the dashboard while the auth modal was open, clearing typed email/password/OTP.
- Fix: Both callbacks skip dashboard re-render while `portalAuthModalOpen` is true (state still updates).

### BUG-03 — Phone OTP session is memory-only (known limitation)
- Location: `GoogleSignInManager.kt` `pendingPhoneVerificationId` (in-memory).
- Impact: Process death / app kill between "Send OTP" and "Verify" loses the verification session; user must resend. Mitigated by in-app Resend button. Persisting verificationId is possible but tokens-in-prefs trade-off (see SEC-02) — leave as is.

### BUG-04 — Native leaderboard/community is local-only (functional gap, not a vuln)
- Location: `FirebaseCommunityStore.kt` (no network endpoints; submit/fetch operate on local cache — cloud sync was designed to happen via WebView JS, but portal JS has no Firestore sync either).
- Impact: APK leaderboard/live state does not actually sync between devices today. This is the pending "progress cloud sync" task; until then there is also no cloud PII accumulation from the APK (privacy-positive side effect).

## Verified controls (already good — no action)

- Firestore rules: default deny (line 5-7), `users` PII isolated to owner/admin (209-257), role immutable for owners with diff-based update tiers, verified-email required everywhere, `community_config` writes admin-only, `crash_reports` admin-only read.
- OTA: HTTPS host allowlist re-validated on redirects, SHA-256 per file, JSON/HTML validation in staging, canonical path confinement, 15 MB/file cap, 500-entry manifest cap.
- WebView (`MainActivityWebView.kt:119-211`): remote subresource interception (only `android_asset/` + OTA bundle + inline images allowed), https navigations kicked to external browser, `javascript:`/`data:`/`http:` blocked in-WebView, `allowFileAccessFromFileURLs=false`, mixed content never, savePassword/FormData off.
- In-app updater (`GitHubUpdater.kt`): release SHA-256 digest check + package-name + signing-cert match against installed app before install prompt; URL host allowlist incl. per-redirect re-validation.
- Portal/Web escaping: leaderboard student names/districts rendered via `esc()` (`exam_portal.js` leaderboard rows); native top-bar/dashboard text via TextViews.
- Secrets hygiene: no `.env`/keystore tracked in git (only `.env.example` placeholders + by-design client configs); signing secrets only in GitHub Secrets; CI `security-check.mjs` gates manifest/backup/cleartext on every build.
- AndroidManifest: `allowBackup=false` (line 27), `usesCleartextTraffic=false`, FileProvider `exported=false` with narrow paths (`file_paths.xml`), sliding-dangerous permissions are user-granted flows (overlay/accessibility for Focus Shield with system binding permissions).

## User-action checklist (console side)
1. **Re-publish `firestore.rules`** (SEC-01 fix takes effect only after this).
2. Restrict both Firebase API keys in Google Cloud Console (SEC-05).
3. Delete unused `SYNC_PAT` secret if confirmed unused (SEC-06).
4. Confirm Auth providers enabled: Google, Email/Password, Email Link, Phone; test phone number added for OTP testing.
5. After any rules publish: quick smoke test — sign in, submit a test, check Firestore Data tab that documents appear.

---

## Addendum (2026-12-11, later commits + Android deep-dive)

Update since the main report: commits `588acce` (FirebaseAuth SDK unification, first-run Google
setup, cloud vault sync, email/phone linking), `a05f376` (Admin Panel), `e88239b`, `6ba6b02`
landed after this audit started — BUG-04's "no native cloud sync" gap is now implemented
(`CloudVaultSyncManager.kt`, `AdminPanelManager.kt`). The findings below are from a full
read-only pass over all 53 Kotlin/Java files in the current tree.

### SEC-11 — Release logs can leak UIDs/paths in logcat and crash payloads (Medium-Low)
- `android/app/proguard-rules.pro:52-56` strips only `Log.v`/`Log.d`; `Log.i/w/e` ship in release.
- `CloudVaultSyncManager.kt` logs failing Firestore doc URLs (path contains UID/doc IDs).
- `CrashLog.kt` persists message/stack/device model locally; `CrashReportActivity` can copy/share it; bridge `reportWebError` logs JS-supplied stacks (`MainActivity.kt`).
- No tokens/passwords were observed in logs (headers only). Fix: strip `Log.*` for sensitive classes in release or redact UID/URL segments; gate verbose logs behind `BuildConfig.DEBUG`.

### SEC-12 — Single powerful JS bridge on every WebView (least-privilege gap) (Medium)
- `MainActivityWebView.kt:155-156` registers the same `WebAppBridge` (~100 methods, `MainActivity.kt` WebAppBridge section) on dashboard/notes/revision/tests WebViews.
- Mitigations verified: URL interception confines the bridge to local portal/OTA content; remote pages cannot reach it. Residual risk is the chain XSS-in-portal/OTA-content → native actions (share/install intents, downloads, account/cloud actions).
- Fix plan: split bridge per WebView (only needed methods), add native confirmation for high-risk actions (APK install, file share, sign-in/cloud/admin), keep OTA signature verification (see SEC-04).

### SEC-13 — DownloadManager local URI copied without re-validation (Low)
- `MainActivityEbooksAndPdf.kt` `copyDownloadedEbookUriToPrivate` copies bytes from `COLUMN_LOCAL_URI` to the confined ebook path without re-checking scheme/location/MIME before copy (destination confinement + allowlisted source URL + PDF validity at use-time already exist).
- Fix: verify content/file scheme under expected dirs + size/PDF header before promotion; ignore unexpected URIs.

### SEC-14 — Updater SHA-256 digest check is fail-open (Low / informational)
- `GitHubUpdater.kt` download flow: digest mismatch is rejected, but a missing digest in release metadata skips that check. Signing-cert match against the installed app (strongest control) is always enforced in release builds, so no patch applied — fail-closed would risk bricking in-app updates if GitHub ever omits the digest.

### Verified additionally in deep-dive
- Print/export WebViews: JavaScript disabled, file/content access disabled, URL interception restricted to `android_asset/` + safe image data URLs (`BridgeStudyAndPrint.kt`, `MainActivityWebView.kt` print sections) — good containment.
- Exported components are permission-bound where required (accessibility `BIND_ACCESSIBILITY_SERVICE`, QS tile `BIND_QUICK_SETTINGS_TILE`); FileProvider non-exported with narrow paths.
- No insecure custom crypto/random, no cleartext (lint `warningsAsErrors` includes cleartext/SSL categories in `build.gradle.kts`).

---

## Addendum 2 (2026-12-11, spec + web/portal audits)

Audited against `security_spec.md` (6 invariants) and the full web/portal surface.

### SEC-15 — `topper_showcase.publicNotesConfig` exposes students' personal Firebase configs (HIGH, decision needed)
- `firestore.rules` showcase schema allows `publicNotesConfig` (a copy of the student's `personalFirebaseConfig`: projectId/apiKey/appId of their BYOB project, `masterFirebase.ts` topper showcase sync writes it), and showcase docs are listable by any verified user with `badgeUnlocked`.
- Violates spec invariant #1 (personal config owner/admin-only). The config itself is a publishable client config, but it exposes each topper's BYOB project endpoints/keys to every signed-in user (quota/abuse surface on *students'* projects) and contradicts the PII-isolation design.
- Fix options: (a) remove `publicNotesConfig` from showcase schema + client writes (breaks public-notes discovery feature), or (b) formally amend the spec invariant and accept the trade-off. **Not patched blindly — owner decision.** If keeping the feature, at minimum ensure BYOB project API keys are restricted in the student's console and `public_notes` rules stay owner-write-only.

### SEC-16 — Mentor district boundary was self-bypassable — PATCHED (repo)
- `callerDistrict()` reads the mentor's own `users` doc, but owners could edit their own `district`, so a mentor could reassign themselves to any district and list its roster.
- Fix applied in `firestore.rules`: owner updates can no longer change `district` once set (users + roster Tier-2 both), roster create must match `callerDistrict()`, and admins gained district/state correction in their tier. **Re-publish rules in console for this to take effect.**

### SEC-17 — BYOB personal-vault generated rules lack schema/temporal bounds (HIGH, planned)
- `src/services/byobProvisioner.ts` `buildPersonalVaultSecurityRules` allows owner write with no field/schema/size/`request.time`/doc-ID validation, and `public_notes` is world-readable (`read: if true`).
- Violates spec invariants #5/#6 for vault collections. Impact is confined to each student's own vault project (owner can already write anything there), but unbounded writes = storage/billing abuse of the student's own project and no integrity guarantees. Fix requires per-collection validators mirroring master style — do with the vault-sync owners, then re-provision affects new vaults (existing vaults keep old rules until re-deployed).

### SEC-18 — Missing `createdAt == request.time` on 3 master collections (MEDIUM, client change required)
- `topper_showcase`, `district_roster`, `community_config` schemas have no `createdAt`. Adding it rules-side first would deny current clients. Fix sequence: clients send `createdAt` on create → then enforce in rules. Tracked here; not patched blindly.

### SEC-19 — Firestore errors logged/thrown PII — PATCHED
- `src/services/masterFirebase.ts` `handleFirestoreError` logged and threw JSON containing email, full UID and provider emails (surfaces in console, toasts, and potentially crash reports).
- Fix: emails/provider-emails nulled, UID masked to last 4 chars, uid scrubbed from path before logging/throwing.

### SEC-20 — Sign-out cleanup incomplete in web app (MEDIUM, pending in the other working copy)
- The in-progress web sign-out cleanup (`src/main.ts`, uncommitted in the other session's working tree at audit time) clears only a subset of user-scoped `localStorage` keys and in-memory slices (focus store, quiz scores, pins, checklist, in-progress notes/revision, seen-history, encrypted vault snapshot key, crash queue, etc. remain).
- Not patched here to avoid clobbering that in-flight work. The finishing session should centralize one `clearUserLocalDataOnSignOut()` covering all user-scoped keys/state and then verify no stale profile data survives sign-out on a shared device.

### SEC-21 — Pending crash queue plaintext in localStorage (LOW)
- `src/services/crashReporterService.ts` stores unsent crash drafts (stack, device info, user note) as plain JSON, unlike the AES-GCM vault. Encrypt at rest or store a redacted minimal payload; include the key in sign-out cleanup (SEC-20).

### SEC-22 — Rules test is a static regex smoke check, not an execution test (MEDIUM, process)
- `firestore.rules.test.ts` asserts regex presence only (no emulator/requests), is not wired into `package.json` scripts, and case #7 checks only `createdAt` while claiming uid+email+createdAt immutability.
- Fix: add `@firebase/rules-unit-testing` emulator tests for the Dirty Dozen payloads in `security_spec.md` (allow/deny per request), keep the static check as a smoke gate only.

### SEC-23 — Crash report `userEmail` was spoofable — PATCHED (repo)
- `crash_reports` create now requires `userEmail` to be empty or match the verified auth token email. Re-publish rules with SEC-16.
