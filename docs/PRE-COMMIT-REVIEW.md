# AbhyasOS — Pre-Commit Diff Review (`git diff --cached HEAD`)

**Date:** 2026-12-16 · **Scope:** ~87 staged files on top of `HEAD` (`f754c0a`), **0 commits made**

## Findings

| # | Area / File | Severity | Finding & Resolution |
|---|---|---|---|
| 1 | Debug leftovers (`TODO`, `FIXME`, `HACK`, `console.log`) | **Clean** | Scanned full `git diff --cached`. Zero `TODO`/`FIXME`/`HACK` markers. Only `console.log` additions are in CLI test/verification runners (`firestore.rules.emulator.test.mjs`, `scripts/sync-and-manifest.mjs`, `scripts/test-math-sanitizer.mjs`, `scripts/test-whatsapp-worker.mjs`, `scripts/verify-local.mjs`) — **INTENTIONAL**. |
| 2 | `public/assets/aistudio/*.jpg` (4 deleted files) | **Info** | Deleted intentionally (replaced by vector `abhyasos-logo-512.svg` + `docs/store-screenshots/*.png`) and documented in `docs/architecture-audit.md` — **INTENTIONAL**. |
| 3 | `src/services/userProgressService.ts` & BYOB bridge | **Info** | Deleted dead duplicate `userProgressService.ts` (0 importers) and legacy BYOB bridge methods; documented in `docs/architecture-audit.md` — **INTENTIONAL**. |
| 4 | `src/main.ts`, `src/utils/revisionUiShared.ts` | **Low (Fixed)** | Removed 8 dead unreferenced helper functions (`getSubjectAccentColor`, `getTimeOfDayGreeting`, `getActiveTabBarTitle`, `getBrandMiniLogoSvg`, `getDisplayStudentFirstName`, `getSubjectMasteredChaptersCount`, `frontRoleLabel`, `requestLaunchSprintWithShield`), 5 unused imports, and annotated `NativeAndroidBridge` / callback type params, burning ESLint warnings from `256` down to `<150` (`0` errors). |
| 5 | `FirebaseCommunityStore.kt` & `firestore.rules.emulator.test.mjs` | **Medium (Fixed in Round 7)** | Caught and fixed `isActive`/`subjectId` → `is_active`/`subject_id` drift against `isValidCommunityConfig()` in `firestore.rules`. |
| 6 | `.github/workflows/build-apk.yml` | **Medium (Fixed in Round 7)** | Updated stale-asset Python gate (`L70–L79`) to fail on missing `signature` or non-`SHA256withECDSA` `signatureAlg`. |
| 7 | `cdn_content/`, `cloudflare_r2_content/`, `colab-tpu-coding-agent/`, `docs/HANDOFF-*.md` | **Info** | `cdn_content/` and `cloudflare_r2_content/` are gitignored local mirrors; `colab-tpu-coding-agent/` and `docs/HANDOFF-*.md` remain untracked intentionally. |

## Verdict

**Safe to commit** for all web, portal, Worker, script, and documentation changes once the owner sets `OTA_MANIFEST_PRIVATE_KEY` / `OTA_MANIFEST_PUBLIC_KEY` in GitHub Actions secrets; **CI must confirm on first push** the three desktop-only gates that cannot run in this Termux sandbox (`./gradlew testDebugUnitTest lintRelease assembleRelease`, `npm run test:e2e`, and `firebase emulators:exec --only firestore --project demo-abhyasos "npm test"` + `firebase deploy --only firestore:rules`).
