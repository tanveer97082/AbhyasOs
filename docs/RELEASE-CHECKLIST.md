# AbhyasOS — Final Release Checklist (Pre-Commit & First CI Run)

**Generated:** 2026-12-16 · **Base:** `HEAD f754c0a` (`main`) · **Status:** Staged uncommitted (awaiting owner confirmation)

> **Important:** Nothing has been committed yet. Do not run `git commit` until you are ready to push and trigger `.github/workflows/build-apk.yml`.

---

## 1. Exact Git Commands for the Pending Commit

All tracked edits and new deliverables are staged (`git status` has 0 unstaged tracked changes). Choose either a **single commit** or the **suggested 2-commit split**:

### Option A — Single Commit (all Rounds 1–11 staged together)
```bash
git status --short
git commit -m "chore(release): complete security, OTA signing, notes reader, and shared-slice hardening"
```

### Option B — Suggested Split (Slice Commit + Round-10/11 App-Fix Commit)
```bash
# Unstage index while keeping working tree intact
git reset

# Commit 1: Shared slices (topicInferenceShared, countdownShared, noticesUiShared, subjectScopeShared) + web/portal/verify gates
git add \
  src/utils/topicInferenceShared.ts \
  src/utils/countdownShared.ts \
  src/utils/noticesUiShared.ts \
  src/utils/subjectScopeShared.ts \
  src/main.ts \
  src/portal/index.ts \
  src/portal/portalRuntime.js \
  portal/ \
  public/portal/ \
  android/app/src/main/assets/portal/ \
  ota_manifest.json \
  public/ota_manifest.json \
  android/app/src/main/assets/ota_manifest.json \
  scripts/ \
  tests/ \
  docs/
git commit -m "refactor(shared): extract topic inference, notices, countdown, and verify gates"

# Commit 2: Round-10/11 Android Notes Reader, Recall Gate, Lazy Unit Browser, and remaining native/rules/worker fixes
git add \
  android/app/src/main/java/ \
  firestore.rules \
  firestore.rules.emulator.test.mjs \
  cloudflare-worker/ \
  src/services/ \
  src/ui/ \
  src/data/ \
  src/styles/ \
  public/ \
  package.json \
  .github/workflows/build-apk.yml \
  README.md
git commit -m "fix(android,security): harden notes reader, recall gate dedup, lazy unit browser, and OTA/rules"
```

---

## 2. First-CI-Run Expectations (`.github/workflows/build-apk.yml`)

1. **Job `security_and_quality_checks` (`Security & Asset Parity Checks`)**
   - Node 24 + `npm ci`
   - `npx tsc --noEmit`, `npx eslint src`, `npm run build` (`build-portal` -> `sync` -> `vite` -> `sync --check`), `npm run test:portal`, `npm run security:check`, `node scripts/test-math-sanitizer.mjs`, `node scripts/test-whatsapp-worker.mjs`, `node scripts/test-topic-recall-dedup.mjs`
   - **Stale-asset gate:** `git diff` over `portal/`, `public/portal/`, `android/app/src/main/assets/`, and `ota_manifest.json` must be clean, and `ota_manifest.json` must carry a valid `signature`
   - **Playwright (`npm run test:e2e`):** full Chromium glitch scan + Download-App card/header button/429-retry, print-studio lazy modal, and notices specs
   - **Firestore Emulator (`firebase emulators:exec --only firestore --project demo-abhyasos "npm test"`):** `firestore.rules.emulator.test.mjs`
2. **Job `build_native_android_apk` (`Lint & Build Signed Release APK`)**
   - Hard-fails before build if `OTA_MANIFEST_PRIVATE_KEY` or `OTA_MANIFEST_PUBLIC_KEY` secret is empty
   - Rebuilds WebView portal assets & signs `ota_manifest.json`
   - `./gradlew testDebugUnitTest lintRelease assembleRelease` (includes `OtaBundleManagerSignatureTest`)
   - Uploads signed APK + signed `ota_manifest.json` artifacts
3. **Job `publish_release` (`Publish GitHub Release`)**
   - Publishes GitHub Release (`v<version_name>-<run_number>`) with downloadable APK and `ota_manifest.json`

---

## 3. Secrets & Deploy Checklist (Owner Actions)

- [ ] **GitHub Actions Secrets** (`Settings → Secrets and variables → Actions`):
  - `OTA_MANIFEST_PRIVATE_KEY` — EC P-256 private key PEM (matches embedded pubkey in `OtaBundleManager.kt`)
  - `OTA_MANIFEST_PUBLIC_KEY` — EC P-256 public key PEM
  - Android release keystore secrets (`KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`)
- [ ] **OTA Private-Key Offline Backup**:
  - Back up `$TMPDIR/ota_manifest_private.pem` to a secure password manager / offline vault (if lost, rotate keypair, embed new X509 pubkey in `OtaBundleManager.kt`, re-sign `ota_manifest.json`, and ship an APK update).
- [ ] **Firestore Security Rules Deploy**:
  ```bash
  firebase deploy --only firestore:rules
  ```
- [ ] **Cloudflare Worker Secrets & Deploy** (`cloudflare-worker/`):
  ```bash
  cd cloudflare-worker
  npx wrangler secret put META_WHATSAPP_TOKEN
  npx wrangler secret put META_WHATSAPP_PHONE_ID
  npx wrangler deploy
  ```

---

## 4. Known NOT-VERIFIED in Sandbox (Termux)

| Gate / Target | Reason Blocked in Sandbox | Owner / CI Verification Command |
|---|---|---|
| **Firestore Emulator Suite** | Termux has OpenJDK 17; `firebase-tools` requires JDK 21+ | `firebase emulators:exec --only firestore --project demo-abhyasos "npm test"` |
| **Playwright E2E** | Headless Chromium unsupported in Termux | `npm run test:e2e` |
| **Android Kotlin Compile / Lint / APK** | No Android SDK / Gradle toolchain in Termux | `cd android && ./gradlew testDebugUnitTest lintRelease assembleRelease` |
| **Live Cloudflare Worker / R2** | No production `wrangler` auth / Meta secrets in sandbox | `cd cloudflare-worker && npx wrangler deploy` |
| **Deployed `firestore.rules`** | No Firebase CLI auth / live project deploy from sandbox | `firebase deploy --only firestore:rules` |

---

## 5. Latest `npm run verify` Output (2026-12-16)

Command: `OTA_MANIFEST_PUBLIC_KEY="$TMPDIR/ota_manifest_public.pem" npm run verify` (Exit 0, 9/9 local gates passed)

```text
dist/assets/index-CuY9x6qp.js                       1,530.75 kB │ gzip: 426.96 kB
✓ built in 44.94s

[verify] === 5/9 sync-and-manifest --check ===
[sync-and-manifest] CSS PARITY | classes web=1902 portal=1213 | theme-overrides web=701 portal=612 | shared-renderer=131 (0 drift)
[sync-and-manifest] CSS PLATFORM-ONLY | web-only=851 (admin-workspace/print-studio/floating-ai/notes-browser) | portal-only=162 (portal-shell/webview-compact)
[sync-and-manifest] CSS THEME-DELTAS (web/portal; deltas are web-only admin/print/floating-ai/notes-browser) | abhyas-dark=5/13 abhyas-light=3/4 amoled=228/122 cyber=97/111 dark=20/8 editorial=20/33 eye-shield=4/15 forest=75/60 high-contrast=96/107 light=3/4 midnight=46/48 navy=80/60 sepia=24/27
[sync-and-manifest] BRIDGE AUDIT | total=171 | called-from-JS=171 | alive-native-only=0 [] | truly-dead=0
[sync-and-manifest] CHECK PASSED | notes_data=802 files (copied=0, removed=0) | ota_manifest v2026.12.16-10 (809 entries)

[verify] === 6/9 test:portal ===
[test-portal-boot] PASS mode=dashboard (html=1932 chars, callbacks=0)
[test-portal-boot] PASS mode=revision (html=11866 chars, callbacks=0)
[test-portal-boot] PASS mode=tests (html=14741 chars, callbacks=0)
[test-portal-boot] PASS mode=notices (html=1387 chars, callbacks=0)
[test-portal-boot] PASS mode=notices-sync-fallback (html=1387 chars, callbacks=0)
[test-portal-boot] ALL PORTAL BOOT & CALLBACK SMOKE TESTS PASSED

[verify] === 7/9 security:check ===
[security-check] PASSED: Manifest, FileProvider, R8/Signing, CI workflow, and code security checks succeeded.

[verify] === 8/9 test-math-sanitizer ===
[test-math-sanitizer] PASS (28 passed, 0 failed)

[verify] === 9/9 test-whatsapp-worker ===
[test-whatsapp-worker] PASS (4/4 worker + otpService fallback checks)

[verify] ALL 9 LOCAL GATES PASSED
```
