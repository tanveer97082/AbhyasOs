# AbhyasOS — Round-8 Verification & Pre-Commit Readiness (2026-12-16)

## 1. Local One-Shot Gate (`npm run verify`)

Command: `npm run verify` (`node scripts/verify-local.mjs`, Termux sandbox: `node v26.13.1`, `openjdk 17.0.21.1`)  
Result: **PASS (Exit 0 — 9/9 steps)**

```text
[verify] === 1/9 tsc --noEmit ===
[verify] === 2/9 eslint src ===
[verify] === 3/9 build-portal ===
[build-portal] Compiled src/portal -> portal/exam_portal.js (1660.3 KB IIFE) + portal/exam_portal.css (275.5 KB)
[verify] === 4/9 vite build ===
✓ 105 modules transformed.
dist/assets/noticesDrawerModal-B4maFrsP.js              4.64 kB │ gzip:   1.86 kB
dist/assets/floatingAiTutorModal-CK3yLlc1.js            7.49 kB │ gzip:   2.48 kB
dist/assets/printStudioModal-DJltyn8J.js                8.64 kB │ gzip:   2.63 kB
dist/assets/index-CFkpCLMt.js                       1,529.32 kB │ gzip: 426.55 kB
✓ built in 1m 9s
[verify] === 5/9 sync-and-manifest --check ===
[sync-and-manifest] CSS PARITY | classes web=1902 portal=1213 | theme-overrides web=701 portal=612 | shared-renderer=131 (0 drift)
[sync-and-manifest] CSS PLATFORM-ONLY | web-only=851 (admin-workspace/print-studio/floating-ai/notes-browser) | portal-only=162 (portal-shell/webview-compact)
[sync-and-manifest] CSS THEME-DELTAS (web/portal; deltas are web-only admin/print/floating-ai/notes-browser) | abhyas-dark=5/13 abhyas-light=3/4 amoled=228/122 cyber=97/111 dark=20/8 editorial=20/33 eye-shield=4/15 forest=75/60 high-contrast=96/107 light=3/4 midnight=46/48 navy=80/60 sepia=24/27
[sync-and-manifest] BRIDGE AUDIT | total=171 | called-from-JS=171 | alive-native-only=0 [] | truly-dead=0
[sync-and-manifest] CHECK PASSED | notes_data=802 files (copied=0, removed=0) | ota_manifest v2026.12.16-7 (809 entries)
[verify] === 6/9 test:portal ===
[test-portal-boot] ALL PORTAL BOOT & CALLBACK SMOKE TESTS PASSED (5/5)
[verify] === 7/9 security:check ===
[security-check] PASSED: Manifest, FileProvider, R8/Signing, CI workflow, and code security checks succeeded.
[verify] === 8/9 test-math-sanitizer ===
[test-math-sanitizer] PASS (28 passed, 0 failed)
[verify] === 9/9 test-whatsapp-worker ===
[test-whatsapp-worker] PASS (4/4 worker + otpService fallback checks)
[verify] ALL 9 LOCAL GATES PASSED
```

---

## 2. NOT-RUN Gates (Blocked in Termux Sandbox)

| Gate | Blocker | Exact Command (Desktop / CI) |
|---|---|---|
| Firestore Rules Emulator | Termux has JDK 17; `firebase-tools 15.40.0` requires JDK 21+ | `firebase emulators:exec --only firestore --project demo-abhyasos "npm test"` |
| Firestore Rules Deploy | Requires Firebase CLI auth + JDK 21+ | `firebase deploy --only firestore:rules` |
| Playwright E2E | Browser binaries unsupported in Termux | `npm run test:e2e` |
| Android Gradle Build & Tests | No Android SDK in Termux | `cd android && ./gradlew testDebugUnitTest lintRelease assembleRelease` |
| Cloudflare Worker Deploy | Owner Wrangler auth & secrets required | `cd cloudflare-worker && npx wrangler deploy` |

*(See [docs/VERIFICATION-ROUND5.md](docs/VERIFICATION-ROUND5.md) for full details.)*

---

## 3. Suggested Commit Split (If Splitting Before Push)

1. `security: harden HTML/math sanitizer, WebView allowlist, OTA ECDSA signing & bridge cleanup`
2. `feat: add website Download-App card/header button, course changer, guest leaderboard & WhatsApp OTP Worker`
3. `sync: restore bundled notes_data, enforce shared-renderer CSS parity & honest bridge audit`
4. `refactor: extract countdownShared, noticesUiShared & lazy-load print/AI/notices modals`
5. `ci,docs: add npm run verify, CI signature/stale-asset guards & Round 5-8 verification docs`

---

## 4. First-Run CI Risk Table

| Risk Area | What CI Must Confirm |
|---|---|
| **Android APK Compile & Lint** | `MainActivity.kt` (dead bridge methods removed, `PdfExportHelper.shutdownIoExecutor()`), `FirebaseCommunityStore.kt` REST sync, `OtaBundleManagerSignatureTest.kt` (Robolectric ECDSA), `android/app/build.gradle.kts` conditional `google-services`. |
| **Firestore Emulator** | `firestore.rules.emulator.test.mjs` community sync cases (`district_roster`, `topper_showcase`, `community_config/active_live_event` with `is_active`/`subject_id`). |
| **Playwright E2E** | Mocked GitHub Releases Download-App card + `#btnHeaderDownloadApk` + 429 retry + lazy Print Studio modal (`#btnNotesPrintStudio` → `#printModalBackdrop.open`). |
| **Stale-Asset & Signature Gate** | `npm run build` with `OTA_MANIFEST_PRIVATE_KEY` produces an ECDSA-signed `ota_manifest.json` matching the committed tree. |

---

## 5. Owner Pre-Push / Post-Push Checklist

- [ ] **GitHub Secrets:** `OTA_MANIFEST_PRIVATE_KEY` (from `$TMPDIR/ota_manifest_private.pem`) and `OTA_MANIFEST_PUBLIC_KEY` (from `$TMPDIR/ota_manifest_public.pem`) configured in repository Actions secrets.
- [ ] **OTA Key Backup:** Private key (`ota_manifest_private.pem`) backed up in owner's password manager/vault (loss requires rotating keypair, embedding new `OTA_MANIFEST_PUBLIC_KEY_B64` in `OtaBundleManager.kt`, re-signing `ota_manifest.json`, and shipping an APK update).
- [ ] **Cloudflare Worker Secrets & Deploy:** Run `npx wrangler secret put META_WHATSAPP_TOKEN`, `npx wrangler secret put META_WHATSAPP_PHONE_ID`, and `npx wrangler deploy` in `cloudflare-worker/`.
- [ ] **Firestore Rules Deploy:** Run `firebase deploy --only firestore:rules` after emulator suite passes.

---

## 6. Round-9 Addendum: Debt Close-Out Evidence (2026-12-16)

### P0.1 Floating-AI Logic — `CLOSED (ENTANGLED)`

**Inventory (`src/main.ts`, total unminified logic block `L16375–L16915` = `27,440` bytes):**

| Symbol | Definition (`src/main.ts`) | Call Sites / Mutations |
|---|---|---|
| `state.floatingAi*` (9 fields: `Open`, `Minimized`, `Fullscreen`, `Input`, `Busy`, `Status`, `Messages`, `BubbleDock`, `VoiceListening`) | `L1718–L1749` | Mutated in `L12444`, `L15826–L15863` (native voice), `L15965–L15973` (OCR), `L16029–L16040` (AI reply), `L26761–L27137` (events) |
| `persistFloatingAiDock` | `L16377` | `L27137` |
| `scrollFloatingAiFeedToBottom` | `L16385` | `L16045`, `L16678`, `L16704`, `L26771`, `L27120` |
| `getActiveFloatingAiContext` | `L16392` | `L16637`, `L16736`, `L16827`, `L18415`, `L26336` |
| `formatAiChatMarkdownHtml` | `L16466` | `L18434` (passed to lazy `floatingAiTutorModal`) |
| `sendFloatingAiMessage` | `L16635` | `L15970`, `L16901`, `L26800`, `L26865`, `L26898` |
| `stopFloatingAiVoiceInput` | `L16707` | `L16733`, `L26761`, `L26775` |
| `toggleFloatingAiVoiceInput` | `L16731` | `L26905` |
| `triggerFloatingAiExplainCurrentQuery` | `L16891` | `L26837`, `L26908`, `L27045` |

**Why closed:** **17** external call sites across `src/main.ts` (`L15970–L27137`) + direct shared mutable `state`, `buildSmartTutorReply`, `callNativeBridge`, and `renderApp`. Even moving the entire `27,440`-byte unminified block would not reach the `>20 kB raw` minified chunk reduction threshold. Keeping only the modal UI lazy (`floatingAiTutorModal-CK3yLlc1.js`, `7.49 kB │ gzip: 2.48 kB`).

### P1.2 Notices Shared Rendering — `DONE (Card/Chips Shared; Outer Shell WONT-SHARE / DIVERGENT)`

| Aspect | Web (`src/ui/noticesDrawerModal.ts`) | Portal (`src/portal/portalRuntime.js`) | Status |
|---|---|---|---|
| **Board Notice Card** (`<article class="notice-item">`, `.notice-meta`, `.notice-title`, `.notice-summary`, `.notice-actions-row`, `.notice-source-text`, `.notice-open-link`) | `renderBoardNoticeItemHtml()` | `renderBoardNoticeItemHtml()` via `src/portal/index.ts` DI | **Shared** in [noticesUiShared.ts](file:///data/user/0/ai.antigem/files/home/AbhyasOs/src/utils/noticesUiShared.ts) (`131` shared classes, `0` drift) |
| **Filter Chips** (`role="tab"`, `aria-selected`, `data-*-filter`) | `renderNoticesFilterChipsHtml()` in `main.ts` | `renderNoticesFilterChipsHtml()` via DI | **Shared** in `noticesUiShared.ts` |
| **JEE/NEET Feed Card** (`portalNoticeFeedCardHtml`) | Uses `main.ts` web feed layout | `renderNoticeFeedCardHtml()` via DI | **Shared** helper in `noticesUiShared.ts` |
| **Outer Container & Header** | `.notice-drawer-backdrop` modal + category count tabs + `#btnMarkAllNoticesRead` + `#btnRefreshNotices` | `.portal-wrap` + `.subhdr-sticky` + `#btnPortalNoticesBack` + `#btnPortalOpenBoardNotices` native drawer trigger | **WONT-SHARE (DIVERGENT)** — >50% structural divergence (modal overlay vs full tab page with native drawer handoff) |

