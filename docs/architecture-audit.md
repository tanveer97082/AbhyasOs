# AbhyasOS — Architecture Audit (2026-12-16)

Whole-codebase audit: structure, web↔portal sync contract, bugs found & fixed,
upgrades applied, and the remaining backlog. Verified by running the gates
below, not by reading alone.

## 1. System map

```
                         ┌────────────────────────────────────────────┐
                         │  Shared TypeScript (single source)          │
                         │  src/utils/examPackUiShared.ts (team test,  │
                         │  reports, dual dashboard, analysis,         │
                         │  attempts) · profileBuilderShared ·         │
                         │  revisionUiShared · pdfViewerShared ·       │
                         │  examUiShared · mathSanitizer ·             │
                         │  themeRegistry · src/data/*                 │
                         └──────────────┬───────────────┬─────────────┘
                                        │               │
                          Web (Vite SPA)│               │ Portal (Android WebView)
                    src/main.ts (32.4k lines)   src/portal/index.ts (DI shim, ~85 deps)
                    + src/services/*            → src/portal/portalRuntime.js (19.5k lines JS)
                    + src/ui/*                  → compiled assets portal/exam_portal.js|.css
                                        │               │
                    dist/ (web build)   │               │ Android native (Kotlin)
                                        │               │ MainActivity + AndroidBridge +
                                        │               │ team bridge (Firestore merge set)
                                        └───────┬───────┘
                                                │
                    notes_data/ (802 files, ~138MB): android assets are the
                    source of truth → scripts/sync-and-manifest.mjs copies
                    android → public/, regenerates ota_manifest.json (sha256
                    per file, 809 entries incl. fonts/*, ECDSA-signed when
                    OTA_MANIFEST_PRIVATE_KEY is set) and verifies dist/ parity.
                    (Gitignored cdn_content/ & cloudflare_r2_content/ hold
                    optional local R2 mirrors for cloudflare-worker/.)
                                                │
                    Firebase: master project (auth, exam_rooms,
                    question_reports, district_roster, crash_reports,
                    app_config…) + local AES-GCM encrypted vault with
                    lightweight Master Firebase sync (src/services/studentVaultService.ts;
                    legacy BYOB provisioner removed — legacy BYOB users re-sync
                    lightweight progress on sign-in).
```

- **Asset cleanup (2026-12-16, executed 2026-12-22):** The 4 legacy `public/assets/aistudio/*.jpg` screenshots were intentionally removed (replaced by `abhyasos-logo-512.svg` and the `docs/store-screenshots/*.png` gallery). Note: the 2026-12-16 entry predated the actual deletion — the files stayed git-tracked and kept copying into `dist/` until 2026-12-22, when they were deleted and a fresh build verified `assets/aistudio/` is gone.

## 2. Sync contract (how drift is prevented)

- **Code**: shared features live in `src/utils/*Shared.ts` / `src/data/*` and
  are compiled into BOTH runtimes. `scripts/sync-and-manifest.mjs`
  `verifyPortalParity()` asserts needles in (a) shared source, (b) compiled
  portal bundle, (c) web `main.ts` imports for: auth gate, wizard, themes,
  callbacks, Team Test hub, question reports, dual dashboard, analysis,
  attempt history, notices page. CI (`build-apk.yml`) also fails if committed
  Android assets differ from a fresh `npm run build`.
- **Data**: `sync-and-manifest --check` fails on any hash mismatch between
  android assets, `public/notes_data`, `dist/notes_data` and the OTA manifest.
- **Modes**: portal deep-links are `exam_portal.html?mode=dashboard|tests|
  revision|notices` (OtaBundleManager maps the same names). Boot-tested.
- **Storage keys**: shared keys (`abhyasos_attempt_history_v1`,
  `abhyasos_question_reports_v1`, `abhyasos_exam_dates_v1`,
  `abhyasos_team_uid`, `abhyasos_feed_notices_seen_v1`,
  `abhyasos_tutor_custom_qs_v1`, `abhyasos_view_as_role_v1`) are defined once
  in shared code; platform-only keys (vault keystore on web; demo/bridge
  state on portal) stay local by design.

## 3. Bugs found & fixed in this audit

1. **Firestore `exam_rooms` authorization (security)** — previously *any*
   signed-in user could **list every room** (`allow read` included list) and
   update any room (flip status, rewrite seed/results). Now: `get` by code
   for signed-in participants, `list` admin-only, validated `create` with
   `hostUid == uid`, and `update` split into host (lifecycle/config),
   member (`roomMemberUpdateOk()`: join-once + own result only, membership
   and results may each grow by at most the caller's own key) and legacy
   pre-`hostUid` rooms (24h TTL, lifecycle only). `code/seed/createdAt/
   expiresAt/v` are immutable for everyone except delete (admin).
2. **Firestore `question_reports` validation (security)** — create was
   shape-free. Now `isValidQuestionReport()`: required fields, key allowlist,
   reason enum, size caps, `id == docId`, `createdAt` timestamp-or-absent
   (web sends `serverTimestamp()`, portal bridge sends neither).
3. **`submitExamRoomResult` stub-room bug** — dot-path `updateDoc` failure
   fell back to creating a `{results}`-only stub room. Fallback now merge-
   writes `members.<uid>.result` + `results.<uid>`; a missing room is a
   create and is rejected by rules validation instead of leaving stub data.
4. **Portal `mode=notices` dead deep-link** — the initial dispatch handled
   `tests`/`revision` and defaulted everything else to dashboard, so
   `?mode=notices` (native OtaBundleManager maps it) opened the dashboard.
   Fixed in all three dispatch sites (boot, question-overrides callback,
   `refreshDashboard`). The boot smoke test only covered 3 modes, which is
   why this survived — it now covers `notices` too.
5. **Dead dependencies** — `react`, `react-dom`, `lucide-react`, `jspdf`,
   `html2canvas-pro`, `@capacitor/*` (×3), `@types/react(-dom)` had **zero**
   imports anywhere in `src/`, `scripts/`, tests or HTML. Removed 35
   packages (verified: 0 version changes for every kept package). Cleaned
   the stale `vendor-pdf`/`vendor-ui` manualChunks and tsconfig `jsx`.
   `npm audit` is now clean (0 vulnerabilities).
6. **Weak parity guard** — the sync script only asserted ~14 legacy needles,
   so Team Test/reports/dual/analysis could drift silently between web and
   portal. Added sections 9–10 (shared source + compiled bundle + web
   imports). CI now fails on one-sided feature edits.
7. **No rules tests for new collections** — `exam_rooms`/`question_reports`
   had zero emulator coverage. Added 31 checks mirroring the real client
   flows (web setDoc create, merge-partial join/start/finish, dot-path
   result submit, portal merge upserts, fake-member/forged-result denial,
   legacy-room transitions, admin-only list/delete).

## 4. Upgrades applied

- `TeamRoom.hostUid` recorded at creation in the shared hub (web: Firebase
  uid; portal: Google uid when signed in — in both cases equal to the auth
  uid that actually writes), plus `results` in the shared type.
- Portal boot test: 3 → 4 modes (`notices` added with a render assertion).
- Lockfile pruned to the real dependency graph; install size and audit
  surface reduced.

## 5. Verification (2026-12-16 — Termux sandbox unless noted)

| Gate | Result |
|---|---|
| `tsc --noEmit` (strict) | ✅ 0 errors |
| `eslint src --quiet` (core error rules, CI-gated) | ✅ 0 errors |
| `vite build` | ✅ 105 modules, `index` `1,528.21 kB` (`426.23 kB` gzip); lazy `noticesDrawerModal` (`2.19 kB` gzip) + `floatingAiTutorModal` (`2.48 kB` gzip) + `printStudioModal` (`2.64 kB` gzip) |
| `build-portal` + `test-portal-boot` (5 cases: dashboard/revision/tests/notices/notices-sync-fallback) | ✅ `1658.8 KB` IIFE + `274.3 KB` CSS; 5/5 PASS |
| `sync-and-manifest` + `--check` | ✅ 802 `notes_data` files, 809 OTA entries (`v2026.12.16-7`), `shared-renderer=131` (0 drift), `BRIDGE AUDIT total=171 \| called-from-JS=171 \| alive-native-only=0 \| truly-dead=0` |
| `security:check` | ✅ PASSED |
| `test-math-sanitizer.mjs` | ✅ 28 passed, 0 failed |
| `test-whatsapp-worker.mjs` | ✅ 4/4 passed (health flag, 503 unconfigured, `wa.me` fallback) |
| Firestore rules emulator + deploy | ⏳ CI / desktop only (Termux has JDK 17; `firebase-tools` requires JDK 21+) |
| Playwright e2e (`npm run test:e2e`) | ⏳ CI / desktop only (no browser binaries in Termux; Download-App + header + 429 retry + lazy Print Studio specs added) |
| Android Gradle (`testDebugUnitTest lintRelease assembleRelease`) | ⏳ CI / desktop only (no Android SDK in Termux; `OtaBundleManagerSignatureTest` added) |

## 6. Remaining backlog (honest list, in priority order)

1. **God files**: `src/main.ts` (32,407 lines) and
   `src/portal/portalRuntime.js` (19,482 lines, plain JS in one boot
   closure) are the main drift/merge risk. Extract incrementally into
   shared TS modules (the DI-shim pattern in `src/portal/index.ts` already
   shows the way); do not big-bang rewrite.
2. **E2E coverage for cached-profile features**: two Playwright tests
   (content prefetch, feature-controls gating) are `test.fixme` because the
   web auth gate blocks them hermetically; they need a Firebase Auth
   mock/emulator or an authenticated shell fixture. The missing
   `seedCachedStudentProfile` helper was restored meanwhile.
3. **Data weight**: `notes_data` (~138MB) is committed twice in git
   (`public/` + android assets). Consider LFS/object storage; OTA manifest
   hashing already supports external hosting.
3. **Web bundle**: index chunk ~1.5MB (420KB gzip). Admin/cloud code and
   now d3 dashboard charts are lazy-imported; push more (AI tutor, print
   studio) behind dynamic imports incrementally. Superseded 2026-12-22 by
   `docs/BUNDLE-SPLIT-PLAN.md` (measured plan: lazy Firebase init first —
   vendor-firebase 933 kB is still modulepreloaded — then tab-wise chunks).

Done in the follow-up round (same day): ESLint wired for `src/**/*.ts`
(parser + core error rules, CI step added, intentional Indic/emoji/control
regexes carry targeted disables); `crash_reports` create hardened to
own-uid + `isValidCrashReport` after verifying every writer (web submit
is signed-in-only with sanitized shape, portal native drafts flow through
the same path); updated rules deployed to the master project twice.
