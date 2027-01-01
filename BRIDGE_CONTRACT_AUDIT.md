# AbhyasOS JS <-> Kotlin <-> PHP Contract Audit (READ-ONLY, as-is on disk)

Scope: portal JS callers vs Kotlin `@JavascriptInterface` methods vs PHP routes / response shapes.
Evidence taken from the working tree AS-IS (uncommitted changes included), including the shipped build assets under
`apps/android/app/build/intermediates/assets/debug/mergeDebugAssets/portal/` (that is what actually runs on the device).
Prior doc `apps/android/JAVASCRIPT_INTERFACE_AUDIT.md` was skimmed; findings it made that are still present are re-reported
below (they are NOT fixed), fixed ones are not repeated.

Ranked findings (max 25). Severity = exploit/bug impact × confidence. Paths are repo-relative.

---

## 1. HIGH — JS calls `AndroidBridge.openDashboard()` but Kotlin never implements it

- Caller: `apps/android/app/build/intermediates/assets/debug/mergeDebugAssets/portal/portal_core.js` (minified; originates at
  `apps/android/portal-src/js/25-content-bundles-notices.js:362`) — the notices view back-button falls back to
  `window.AndroidBridge.openDashboard()` when `renderDashboard` is unavailable.
- Callee: **absent** — no `openDashboard` in any `@JavascriptInterface` class (checked all of `MainActivity.kt` bridges,
  `BridgeAdminAndTeam.kt`, `BridgeDeviceAndAdminHelpers.kt`, `BridgeProfileFocusAndCommunity.kt`, `BridgeExamOcrAndAi.kt`).
- Effect: notices-page "Back" button is a silent no-op on real devices (the call is `typeof`-guarded, so no crash, but no
  navigation). Preview implements it via `notifyShell("switchTab",…)` (preview/android-bridge.js:917), so the preview lies
  about device behaviour.
- Fix: add `openDashboard()` to a WebAppBridge (reveal/reuse the dashboard WebView or post a navigation event), or remove the
  JS fallback so the back-button uses `window.location.href="./exam_portal.html?mode=dashboard"` unconditionally.
- Confidence: HIGH (both sides verified).

## 2. HIGH — Admin-dashboard response-shape mismatch between Kotlin bridge and portal consumer

- Callee (Kotlin): `MainActivity.kt:904` `adminFetchDashboard()` → `bridgeAdminFetchDashboard()` at
  `apps/android/app/src/main/java/com.abhyasos.prep/main/bridge/BridgeAdminAndTeam.kt:144-163`, which broadcasts
  `window.onNativeAdminData(<payload>)`. Payload shape built in `AdminPanelManager.kt:163-184` (`fetchDashboardData`) and sends
  top-level keys: `users`, `crashReports`, `liveTests`, `broadcastNotice`, `activeLiveEvent`, `questionOverrides`,
  `authSettings`, `viewAsPolicy`, `featureControls`, `updateRouter`, `auditLogs`, `deletionRequests`, plus counts.
- Caller/consumer (JS): portal `window.onNativeAdminData` (shipped `portal_core.js`; source around
  `apps/android/portal-src/js/19-roles-entitlements-vault.js:215`) reads `s.broadcasts`, `s.feedback`, `s.overview`:
  ```
  users: s.users, crashReports: s.crashReports, liveTests: s.liveTests,
  broadcasts: Array.isArray(s.broadcasts)?s.broadcasts:[],
  feedback: ..., auditLogs: s.auditLogs, overview: ov.kpis||ov.stats||ov
  ```
- Mismatch: Kotlin sends `broadcastNotice` (a single doc) but portal reads `broadcasts` (array) → broadcast notice always
  empty from the native admin dashboard. Kotlin sends no `feedback` (maps from /api/admin/reports in the preview only) and no
  `overview` metrics object → `overview` key is missing, so KPI cells built on `overview.metrics` silently show nothing on the
  native admin panel (preview works because it assembles the payload itself from PHP).
- Fix: align the Kotlin payload to the JS contract — emit `broadcasts` (from `broadcastNotice`), `feedback` (from
  `content_reports`), and an `overview` metrics object; or update the portal consumer to read `broadcastNotice`/`activeLiveEvent`.
- Confidence: HIGH (shipped payload builder vs consumer both read).

## 3. HIGH — `getFirebaseIdToken()` / `getFirebaseIdTokenAsync()` return the Google ID token to WebView JS (still unfixed)

- Caller: shipped `portal_core.js` `getPortalFirebaseIdToken()` / `getPortalFirebaseIdTokenAsync()` (source
  `apps/android/portal-src/js/18-overlays-pdf-wellbeing.js:611-642`) — calls `bridge.getFirebaseIdToken()` and
  `bridge.getFirebaseIdTokenAsync(cbId)` and returns the raw token string to portal code.
- Callee: `apps/android/app/src/main/java/com.abhyasos.prep/MainActivity.kt:713` `getFirebaseIdToken()` and
  `MainActivity.kt:715` `getFirebaseIdTokenAsync(callbackId)` — both return the cached/Firebase Google ID token; guarded only by
  `isTrustedBridgeWebViewSync` (origin trust, no XSS protection, per prior audit).
- Effect: prior audit flagged this as the #2 most sensitive method; it is still present and still called. Portal XSS → ID-token
  exfiltration → account takeover / cloud data access until expiry.
- Fix: remove both methods from the JS bridge surface, or return only a short-lived scoped token obtained through a native
  re-auth flow.
- Confidence: HIGH.

## 4. MEDIUM — `enableUninstallProtection(adminPinHash)` exposed to portal JS and actually called

- Caller: shipped `portal_core.js` (source `apps/android/portal-src/js/18-overlays-pdf-wellbeing.js:1018`) checks
  `typeof bridge.enableUninstallProtection !== "function"` and the uninstall-lock flow invokes it.
- Callee: `MainActivity.kt:593` (1-arg) and `MainActivity.kt:595` (2-arg) `enableUninstallProtection(adminPinHash, approvalUid)`
  → `bridgeEnableUninstallProtection`; guarded only by URL trust, no confirmation, no role check.
- Effect: portal XSS can enable the device-level uninstall lock with an attacker-controlled PIN hash, locking the legitimate
  user out (DoS / social-engineering surface). Prior audit listed this as #4 most sensitive; still present.
- Fix: remove from the JS bridge or move behind native biometric/PIN re-auth with a confirmation dialog.
- Confidence: HIGH.

## 5. MEDIUM — Bridge methods referenced by portal source but missing from Kotlin: `setLeaderboardPage`, `setXpHubFullscreen`, `openFocusShield`

- Caller: `apps/android/portal-src/js/29-dashboard-view.js:118-122` (and `js/18-overlays-pdf-wellbeing.js:195-196` for
  `setLeaderboardPage(false)`) — calls `window.AndroidBridge.setLeaderboardPage(bool)`, `setXpHubFullscreen(bool)`,
  `openFocusShield()` with `typeof` guards.
- Callee: **absent** from Kotlin — none of the three exist as `@JavascriptInterface` methods. (Note: these calls do not appear
  in the shipped build assets, so they are dead source references today; the preview implements all three via `notifyShell` at
  preview/android-bridge.js:904-906.)
- Effect: silent no-op on device; preview behaves differently from the real app (divergence).
- Fix: implement the three methods in Kotlin (or route them through existing helpers), or remove the source calls to keep
  source and bridge in sync.
- Confidence: MEDIUM (verified absent in Kotlin; verified present only in source, not shipped assets).

## 6. MEDIUM — Large exposed-but-unused bridge attack surface (~60 @JavascriptInterface methods not referenced in shipped assets)

- Evidence: cross-check of all 128 unique `@JavascriptInterface` names against the shipped `portal/` assets found ~60 names
  never invoked, including sensitive/mutating ones: `adminCreateDemoAccount` (account creation!), `adminUpdateContentStatus`,
  `adminTriggerBackup`, `adminFetchBackupStatus`, `adminFetchContentStatus`, `clearPendingNativeCrash`, `renderEbookPdfPage`,
  `sharePdfFile`, `getAppVersionInfo`, `setThemeMode`, `openStudentProfile`, `pickDiagramImage/Photo`, `setEffectiveRole`,
  `setPreLoginGateActive`, `toggleDndMode`, `requestEmailPasswordSignIn/Up`.
- Caveat: some calls go through alias variables (`bridge`, `U`) so the count is approximate; `getFirebaseIdToken`,
  `enableUninstallProtection`, `releaseUninstallProtectionNatively`, `teamRoom*` were verified live via alias calls. Prior audit
  flagged `adminCreateDemoAccount` as the #1 most sensitive method (no role check, no confirmation) — it is exposed but not
  currently invoked in shipped assets.
- Fix: remove unused `@JavascriptInterface` methods; for the remaining sensitive ones add role guards / confirmations as the
  prior audit recommended.
- Confidence: MEDIUM (alias-induced false positives possible; individually verify before deletion).

## 7. MEDIUM — `saveSilentPdf(html, fileName)` — silent arbitrary-file write from JS, no confirmation

- Caller: shipped `portal_core.js` (source `apps/android/portal-src/js/31a-cbt-timer-lock-history.js:488`) calls
  `window.AndroidBridge.saveSilentPdf(docHtml, fileName)` with 2 args.
- Callee: `MainActivity.kt:551` `saveSilentPdf(html: String, fileName: String)` → `bridgeHandleSaveCustomSilentPdf`; guarded only
  by URL trust.
- Effect: portal XSS can silently write arbitrary HTML to device storage (paper-waste / info-leak surface). Prior audit flagged
  both `saveSilentPdf` overloads as NEEDS_CONFIRMATION; still unconfirmed.
- Fix: add a native confirmation dialog (or drop the HTML overload).
- Confidence: HIGH.

## 8. LOW (preview-only) — `syncAppTheme` arity divergence: preview takes 1 arg, Kotlin takes 3

- Caller: `preview/app-shell.js:4818` `window.AndroidBridge.syncAppTheme(state.themeMode, statusBarHex, isLight)` (3 args).
- Callee (preview): `preview/android-bridge.js:668` `syncAppTheme(themeId)` — only reads `themeId`; ignores `statusBarHex` and
  `isLight`, so the status-bar colour is never synced in the preview.
- Callee (Kotlin): `MainActivity.kt:419` `syncAppTheme(themeId, statusBarHex, isLightTheme)` applies all three.
- Effect: preview diverges from the real bridge (theme applies but status bar colour is dropped).
- Fix: make preview's `syncAppTheme` accept and apply the status-bar/light-theme args, or document the preview limitation.
- Confidence: HIGH.

## 9. LOW (preview-only) — `getFirebaseIdTokenAsync` resolves empty string instead of a token

- Callee: `preview/android-bridge.js:836` `getFirebaseIdTokenAsync: function (cb) { resolveCb(cb, ""); }` — always returns `""`.
- Kotlin equivalent: `MainActivity.kt:715` returns the real ID token.
- Effect: preview auth flow silently gets no token; any preview code path that depends on a non-empty token degrades
  silently (fallback to `state.portalGoogleAuth.idToken` masks it).
- Fix: align preview stub to return a simulated token, or document it as preview-only behaviour.
- Confidence: HIGH.

## 10. LOW (preview-only) — `GET /api/local-chapters` has no PHP route

- Caller: `preview/app-shell.js:5051` `fetch("/api/local-chapters")`.
- Callee: no route for `/api/local-chapters` in `apps/php/public/index.php` (only `/api/content/…`, `/api/subjects`, etc.).
- Effect: request 404s; the catch block returns `{chapters: []}` so it degrades gracefully — not a crash, but a documented
  contract gap in the preview dev server.
- Fix: add the route or remove the fetch (the preview already falls back to `./notes_data/subjects_index.json`).
- Confidence: HIGH.

---

### Argument-count re-check (all resolved — no mismatches)

After manually verifying the shipped assets, every JS↔Kotlin call pair matches arity:
`fetchLeaderboard(4)` = Kotlin `MainActivity.kt:691` (4 params); `fetchAppConfigJson(2)` = kt:781 (2); `adminFetchCustomRoles(1)` =
kt:962 (1); `adminListCollection(2)` = kt:953 (2); `teamRoomUpsert(3)`/`teamRoomFetch(2)`/`teamDocUpsert(4)` match kt:446/450/454;
`sendCommunityMessage(5)`/`fetchCommunityMessages(5)` match kt:706/702; `evaluateSubjectiveAnswer(5)` = kt:816 (5);
`captureScreenAreaOcr(4)` = kt:563; `captureAndRecognizeAnswer(0/1)` = kt:559/561; `startVoiceDictation(2)` matches the 2-param
overload; `explainInAasanBhasha(3)` = kt:587; `openChapterNotes(2)`/`openRevisionTab(2)` = kt:525/527;
`launchTestFromDashboard(1)` = kt:847; `setStudentIdentity(2)` = kt:895; `adminUpsertDoc(3)` = kt:956;
`adminResolveUninstallRequest(3)` = kt:959; `adminUpdateUserRole(2)` = kt:920; `saveSilentPdf(html,file)(2)` = kt:551;
`exportPdfReport(title)(1)` = kt:539. No argument-count mismatches remain.

### PHP routing re-check (all routed)

Endpoints initially flagged by a naive matcher are all actually routed: `/api/team/{code}` (GET show), `/api/feeds/syllabus-scope`
(exact path + query string), `/api/v1/community/messages/{id}` DELETE/PATCH/POST reply/report, `/api/v1/theme/layout{,/schema}`,
`/api/v1/theme/tokens/revisions`, `/api/v1/theme/css/revisions`, Kotlin `/api/admin/access/reviews/…`, `/api/admin/privacy/…`,
`/api/admin/security/…`, `/api/admin/staff/…`, `/api/admin/roles/…` all exist in `apps/php/public/index.php` legacy `/api/*`
block or `/api/v1/*` dispatch. The only genuinely unrouted call is preview-only `/api/local-chapters` (Finding 10).

---

## Flows traced clean (no contract drift)

1. **Auth login:** JS `POST /api/auth/login` `{email,password}` (preview android-bridge.js:495; portal auth) → PHP
   `AuthController::login()` returns `{ok, token, csrfToken, user:{id,name,email,role,is_banned,student_class,board,…}}`
   (AuthController.php:181-185). JS reads `data.user` + `data.csrfToken` — consistent.
2. **Official notices:** JS `GET /api/feeds/notifications` → PHP `FeedsController::notifications()` returns
   `{ok, items:[{title,url,summary,source,…}]}` (FeedsController.php:706). Portal maps `id/title/titleHi/summary/url/priority/
   created_at/source` — consistent.
3. **Admin PHP endpoints:** `GET /api/admin/users` → `{ok,count,users[{id,name,email,role,is_banned,student_class,board,…}]}`
   (AdminUsersTrait.php:55); `GET /api/admin/reports` → `{ok,count,reports[{id,reason,message,status,created_at,…}]}`
   (AdminOperationsTrait.php:473); `GET /api/admin/audit-logs` → `{ok,count,logs[…]}` (AdminOperationsTrait.php:503). The
   preview admin dashboard maps these correctly — consistent.
4. **Content files:** JS `GET /api/content/{path}.json` → PHP `NotesController::contentFile()` returns raw JSON with
   `Access-Control-Allow-Origin: *` (NotesController.php:198-223); portal `JSON.parse`s directly — consistent.
5. **Kotlin `fetchLeaderboard` 4-arg** signature matches the 4-arg JS call site (verified above) — consistent.

---

## Verification note re prior doc

`apps/android/JAVASCRIPT_INTERFACE_AUDIT.md` remains accurate for the sensitive surface it inventoried (`getFirebaseIdToken`,
`enableUninstallProtection`, `adminCreateDemoAccount`, admin mutations without role guards, silent PDF writes). None of those
guards were added in the current tree; `getFirebaseIdToken`/`enableUninstallProtection` are still exposed and still called
(Findings 3 and 4). Nothing in the prior doc was found to be already-fixed.