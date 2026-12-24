# AbhyasOS — Bundle Code-Splitting Plan (2026-12-22)

Goal: cut first-load cost of the web SPA without a big-bang rewrite of
`apps/web/src/main.ts` (28,242 lines after the extractions below). Every step lands as its own commit,
gated by a fresh build. Numbers below were measured from a real
`vite build apps/web` on 2026-12-22, not estimated.

## 0. Verified current state

| Chunk | Raw | Gzip | Loaded |
|---|---|---|---|
| `assets/index-*.js` (entry: main.ts graph) | 2,364 kB | 534 kB | eagerly, blocks first paint |
| `assets/vendor-firebase-*.js` | 933 kB | 230 kB | **eagerly — `<link rel=modulepreload>` in index.html** |
| `assets/vendor-d3-*.js` | 57 kB | 18 kB | lazy (dashboard charts) |
| `assets/firebaseCloudModals-*.js` | 164 kB | 36 kB | lazy (`ensureFirebaseCloudModals()`) |
| 15 service/modal chunks (admin, OTP, print studio, AI tutor, notices drawer…) | 0.7–14 kB each | — | lazy via dynamic `import()` |

So "everything is in the initial chunk" is only half true anymore: d3, admin
services, print studio, AI tutor and the notices drawer are already split.
What is **not** split:

1. **`vendor-firebase` (933 kB) downloads and evaluates before first paint**,
   because the entry statically reaches the Firebase SDK through 8 edges:
   `services/masterFirebase` (direct, main.ts), `studentVaultService`,
   `crashReporterService`, `leaderboardConfigService`,
   `featureControlService`, `topperService`, `@shared/data/communitySync`,
   `@content-client/cloudflareContentService` (direct `firebase/firestore`
   import — note: other services import only `{ masterAuth, masterDb }`).
   Vite itself warns: *"masterFirebase is dynamically imported by main.ts but
   also statically imported by … dynamic import will not move module into
   another chunk."* The existing `await import('./services/masterFirebase')`
   sites in auth handlers therefore save nothing today.
2. **`main.ts` tab code**: `renderNotesTabHtml` (line 3558, ~28 kB source to
   next top-level fn), `renderRevisionTabHtml` (5436, ~80 kB),
   `renderDashboardTabHtml` (7328, ~37 kB), `renderTestsTabHtml` (9881,
   ~42 kB + CBT renders from 10573). Tab event handling lives in delegated
   handlers/`renderApp()` (24124), all sharing the one global `state` object.

Boot constraint that shapes Phase 1: `init()` renders the signed-out gate
immediately, fetches `subjects_index.json`, then calls
`startMasterFirebaseAuthListener()` (resolve redirect result + subscribe auth
state). `state.fb.authReady` is only set inside those callbacks, and the auth
gate waits on it. Any lazy-Firebase design must preserve: loader failure ⇒
`authReady = true` + visible error + `renderApp()` (same shape as the existing
redirect-failure catch), never a stuck gate.

## Phase 1 — Lazy Firebase init ✅ DONE (2026-12-22)

Implemented as designed below (Option B: the SDK boundary lives inside
`masterFirebase.ts`, so zero main.ts call sites changed):

- `masterFirebase.ts`: all `firebase/*` imports are now `import type`-only;
  the SDK is loaded by a cached `ensureMasterFirebaseReady()` (dynamic
  `import('firebase/app'|'auth'|'firestore'|'app-check')`), `masterApp/
  masterAuth/masterDb` are live `let` bindings, and every exported async
  cloud function awaits the loader first. Top-level connection/persistence
  side effects moved into the loader.
- `subscribeMasterAuth` keeps its sync signature (defers the subscription
  until the SDK is ready); `initResilientFirestore` has no external callers.
- The 6 direct `firebase/firestore` importers were rewritten to
  `await import('firebase/firestore')` inside their async cloud paths
  (leaderboardConfig, featureControl, crashReporter, topper,
  `@shared/data/communitySync`, `@content-client/cloudflareContentService`).
  Sync/local exports stay static; listeners attach after the SDK is ready.
- `studentVaultService.getActiveStudentVaultDb()` is now async (awaits the
  loader); its only caller (topperService) awaits it.

Verified (2026-12-22, Termux): `tsc --noEmit` clean; `eslint apps packages`
0 errors; static-import graph from the entry has **0 firebase importers**;
`vite build apps/web` → `index.html` has **no vendor-firebase
modulepreload** (only the entry script), vendor-firebase is now a deferred
988 kB / 242 kB gzip chunk loaded on first cloud need; portal build + boot
test 5/5 PASS; `sync-and-manifest --check` PASSED; prefetch and
feature-entitlements tests PASS.

Runtime coverage: `tests/e2e-lazy-firebase.spec.mjs` (CI Playwright) asserts
(a) the HTML shell never references vendor-firebase while the lazy path
still fetches it after boot, and (b) the shell renders with no unhandled
errors when the SDK chunk is blocked. The existing dashboard→notes e2e spec
runs against the same build. Sign-in popup/redirect, session restore and
device flows still need a real browser/device run. A transient SDK load
failure is retried on the next call (the loader memo clears on failure)
instead of disabling cloud features until reload.

## Phase 1 design (as executed)

Defer the 933 kB vendor-firebase download/eval until first actual need
(auth listener start after first paint). Signed-out/guest first paint then
needs only index + CSS.

- **1.1 Loader shim in main.ts.** Add cached `ensureMasterFirebase()` mirroring
  the existing `ensureFirebaseCloudModals()` pattern (main.ts ~line 198).
  Convert `startMasterFirebaseAuthListener()` to `await` it before
  `resolveGoogleRedirectResult`/`subscribeMasterAuth`, with the failure path
  above. Kick the import off right after the first `renderApp()` in `init()`
  (not at module top level) so first paint precedes the fetch. Sign-in
  handlers (`signInWithGoogleMaster` call sites) await the same cached loader.
- **1.2 Break the transitive static edges one service at a time**, in this
  order (lowest risk first). For each: keep purely local/sync exports static
  (localStorage caches, constants/catalogs), move cloud calls behind dynamic
  import inside the already-async functions, and convert main.ts call sites
  that run at boot to fire-and-forget dynamic imports:
  1. `leaderboardConfigService` — `listenLeaderboardConfig` at boot becomes
     lazy-after-auth; local cached reads used by render stay sync.
  2. `featureControlService` — catalog/constants/`readCachedFeatureControls`
     stay static; the `onSnapshot` listener starts after auth.
  3. `crashReporterService` — `installGlobalCrashCapture` at boot must keep
     working with zero Firebase loaded; cloud submit dynamic-imports on first
     crash/sign-in.
  4. `topperService` — all cloud reads already happen in async modal
     handlers; call sites just `await import(...)`.
  5. `studentVaultService` — `connectStudentVault` runs post-auth
     (`mountStudentVaultForProfile`), so dynamic-import there;
     `scheduleVaultProgressPush` internals dynamic-import fire-and-forget.
  6. `@shared/data/communitySync` — local-cache exports
     (`loadCachedCommunityState`, XP calc) stay static; remote fetch/listen
     dynamic. **Verify portal parity** (`verifyPortalParity` needles +
     `build-portal` + `test-portal-boot`) in the same commit — this file is
     shared with the Android WebView runtime.
  7. `@content-client/cloudflareContentService` — **last**: it directly
     imports `firebase/firestore` and is under active owner WIP. Split the
     CDN-config `onSnapshot` listener out; keep `fetchEdgeContentJson`
     (IDB/cache-backed) static.
- **1.3 Acceptance gate (all must hold):**
  - Fresh build `index.html` no longer modulepreloads `vendor-firebase`;
    entry gzip stays ≈534 kB, ~230 kB gzip moves to a deferred chunk.
  - `tsc --noEmit` clean, `eslint apps packages` clean.
  - `build-portal` + portal boot test pass; sync-and-manifest parity clean.
  - Playwright CI: auth-gate, guest-picker and lazy-chunk specs pass.
  - Manual (device/browser): signed-out gate paints before Firebase loads;
    Google popup + redirect-result sign-in still work; reload keeps session;
    guest preview + offline work with Firebase never loaded.

Sequencing: land the current uncommitted WIP first (main.ts,
cloudflareContentService.ts, vite.config.ts, styles) — Phase 1 touches the
same files.

## Phase 2 — Tab-wise lazy chunks (incremental, one tab per commit)

Dependency-injection pattern already proven by the portal shim
(`src/portal/index.ts`, ~85 deps): each tab becomes a module under
`src/ui/tabs/<tab>.ts` exporting `render<Name>TabHtml(deps)` + its delegated
event binder, where `deps` carries `{ state, ui, esc, renderApp, … }`
getters/callbacks instead of closure access to main.ts globals. main.ts keeps
a small registry: `ensureNotesTab()` etc. (same cached-loader pattern),
`renderApp()` awaits the active tab's module.

Order by coupling, easiest first:

1. **Notices** ✅ DONE (2026-12-22) — already extracted to
   `src/ui/noticesPage.ts`; now behind a cached loader
   (`getNoticesPageModule()` + loading placeholder + re-render on arrival,
   same pattern as the notices drawer). Measured: `noticesPage` is its own
   7.46 kB / 2.61 kB gzip chunk; entry 2,370 → 2,362 kB (535 → 533 kB gzip).
   Gates: tsc clean, eslint 0 errors, portal boot PASS, parity CHECK PASSED.
2. ~~**Dashboard**~~ **SKIPPED** (2026-12-22) — dashboard is the default tab,
   needed on first paint: lazy-loading it adds a roundtrip instead of saving
   one. Its d3 charts are already a separate lazy chunk.
3. **Notes** ✅ DONE (2026-12-22) — moved verbatim to `src/ui/notesTab.ts`
   (verified byte-identical, 492/492 body lines vs HEAD) behind the same
   cached loader. DI contract: `NotesTabDeps extends NotesTabShellFns`
   (`typeof` the real shell fns, so strict tsc rejects any signature drift)
   plus `state: Pick<AppState, …>` (only the 20 fields the view touches;
   `AppState = typeof state`, type-only imports are erased at build time).
   Measured: `notesTab` chunk 21.64 kB / 6.08 kB gzip; entry 2,362 →
   2,342 kB (533 → 528 kB gzip). Gates: tsc clean, eslint 0 errors, portal
   boot PASS, parity CHECK PASSED. Runtime covered by the existing
   dashboard→notes Playwright spec in CI.
4. **Revision** ✅ DONE (2026-12-22) — moved verbatim to
   `src/ui/revisionTab.ts` (verified byte-identical, 1,315/1,315 body lines
   vs HEAD). Same DI contract (`RevisionTabShellFns` typeof-derived +
   `state: Pick<AppState, 44 fields>`); 18 shared imports moved with it and
   the now-unused main.ts import names were pruned. Measured:
   `revisionTab` chunk 61.00 kB / 16.37 kB gzip; entry 2,342 → 2,283 kB
   (528 → 514 kB gzip). Gates: tsc clean, eslint 0 errors, portal boot
   PASS, parity CHECK PASSED.
5. **Tests** ✅ DONE (2026-12-22) — `renderTestsTabHtml` (683 lines) moved
   verbatim to `src/ui/testsTab.ts` (verified byte-identical, 681/681 body
   lines vs HEAD). Deliberately scoped: the live CBT exam chain
   (`renderLiveCbtHtml`/`renderActiveCbtFullscreenHtml`/palette/submit/
   analytics, ~890 lines) stays in main.ts eagerly because it is the most
   critical runtime path and only runs during an active exam; the tests tab
   receives `renderLiveCbtHtml` as a dep. Measured: `testsTab` chunk
   35.52 kB / 9.46 kB gzip; entry 2,283 → 2,249 kB (514 → 506 kB gzip).
   Gates: tsc clean, eslint 0 errors, portal boot PASS, parity PASSED.

6. **Live CBT exam chain** ✅ DONE (2026-12-22) — the fullscreen question
   view, palette drawer, submit-confirm modal and post-submit analytics
   (`renderLiveCbtHtml` → end of `renderPostSubmitAnalyticsHtml`, 899 lines)
   moved verbatim to `src/ui/cbtExam.ts` behind a cached loader with a
   loading placeholder + re-render on arrival. `CbtExamDeps` is
   `CbtExamShellFns` (typeof-derived) plus `state: Pick<AppState, 13 fields>`.
   Pre-warmed when the Tests tab opens and on every test launch
   (`launchSession`), so an active exam never waits on the chunk; the Tests
   tab keeps receiving the same synchronous `renderLiveCbtHtml(t)` wrapper
   signature. Measured: `cbtExam` chunk 41.41 kB / 11.29 kB gzip; entry
   2,249 → 2,209 kB (506 → 494 kB gzip). All 11 local gates PASSED.

7. **Print/PDF exports** ✅ DONE (2026-12-22) — `printTestSessionAsA4Paper`
   and `exportHistoryScorecardPdf` moved verbatim to
   `src/ui/printExports.ts` (`PrintExportsDeps` = typeof-derived shell fns +
   `state: Pick<AppState, 'analytics' | 'settings'>`). Wrappers keep the
   original sync `void` signatures and queue the action on the cached import
   promise (retry on failure); pre-warmed from the Tests tab / test-history
   hub and `launchSession()`, never from dashboard first paint. Measured:
   `printExports` chunk 23.86 kB / 6.31 kB gzip; entry 2,210 → 2,188 kB
   (497 → 492 kB gzip). All 11 local gates PASSED.

Per tab, same gates as 1.3 plus Playwright tab-navigation specs, and update
`sync-and-manifest` parity needles in the same commit when a shared import
moves (notices page is currently a needle).

## Phase 3 — DECIDED: deferred (2026-12-22)

Measurement after Phases 1–2: entry 506 kB gzip; `vendor-firebase` is one
deferred chunk (988 kB / 242 kB gzip) fetched on first cloud need. Splitting
it per SDK entry (auth vs firestore vs app-check) has no user-facing win
today: the loader initializes auth and Firestore together, and any signed-in
flow touches Firestore immediately (`ensureMasterUserProfile` does a
`getDoc`). An auth-only download split would only help the signed-out gate →
sign-in moment, which is followed by Firestore use anyway. Revisit only if
Firestore init itself is deferred behind a getter (deeper `masterDb`
refactor), which is out of scope here.

**UPDATE (2026-12-22, later the same day): implemented.** `masterFirebase.ts`
now exposes `ensureFirebaseAuth()` (app + auth, env-gated app-check) and
`ensureFirebaseDb()` (Firestore, after auth), each with its own
retry-clearing memo; `subscribeSignedInMasterDb()` attaches boot listeners
only while signed in. `vite.config.ts` emits `vendor-firebase-auth`
(260.52 kB / 52.90 kB gzip), `vendor-firebase-firestore` (692.31 kB /
180.93 kB gzip) and `vendor-firebase-appcheck` (35.20 kB / 8.81 kB gzip)
instead of one 988 kB chunk. `updateRouterService`/`authConfigService` lost
their static `firebase/firestore` imports (lazy SDK + signed-in-only remote
reads with cached fallback), so a signed-out boot or guest session downloads
only the auth chunk — verified in a real Chromium run on this device (auth at
~2.4 s, Firestore never requested until an actual signed-in cloud read).
`tests/e2e-lazy-firebase.spec.mjs` asserts the signed-out boot never requests
the Firestore chunk. All 11 local gates PASSED after each commit.

## Phase 4 — renderApp() targeting (incremental, 2026-12-22)

`renderApp()` is a full innerHTML teardown + re-bind; it is called from 600+
sites. Replace only the hottest triggers, one patch per commit:

1. **CBT MCQ option pick** ✅ DONE (2026-12-22) — the exam's hottest
   interaction now calls `syncCbtMcqSelectionUi()` instead of `renderApp()`:
   it patches the option buttons of that question (selected/aria-checked, OMR
   bubble glyph + lock tag + locked-dim), the Section A attempt badge and the
   palette counter. Full re-render is kept for the rare cases (palette drawer
   open, clearing a visible choice-limit notice). Timer ticks were already
   targeted (`#webLiveTimer` textContent). Entry 2,209 → 2,210 kB raw
   (494 → 495 kB gzip). All 11 local gates PASSED.
2. **CBT bookmark toggle (`[data-save-cbt-q]`)** ✅ DONE (2026-12-23) — the
   click handler no longer full-renders the live exam screen. It toggles only
   the clicked button's `saved` class, `aria-pressed`, `aria-label`, `title`
   and icon textContent (★/🔖) via `isQuestionSaved()`, keeping state local
   through `toggleSavedQuestion()` → localStorage. Full `renderApp()` remains
   the fallback path (early-return if there is no active test session).
   Prevents scroll jump & flicker during exams.
3. **Dead `dashChSearch` search binder** ✅ REMOVED (2026-12-23) — `#dashChSearch`
   is never rendered in any template, so its `bindImeSafeSearchInput` handler
   (which called `renderApp()` on every keystroke, then re-focused and restored
   caret) was dead code. Removed; `bindImeSafeSearchInput` stays in use by the
   live bottom-sheet (`.bs-list`) and flashcard (`#qrFcDeckArea`) search inputs,
   which already do targeted container re-renders via `rerenderPreservingScroll`.
4. Remaining audit notes: bottom-sheet search and flashcard search already do
   targeted container re-renders (`rerenderPreservingScroll`, `.bs-list`,
   `#qrFcDeckArea`); modal open/close still full-renders but is a single-tap
   action, not a typing path.

## Phase 5 — CSS audit (2026-12-22)

- **190 verified-dead rules removed** across 8 files (28.0 kB source) plus one
  duplicate `@keyframes precheckSheetIn`. Evidence: every selector required a
  class with zero literal references across 567 source files (web TS, portal
  runtime, shared package, Android Kotlin/assets, content JSON, scripts),
  separately checked against dynamic class composition (`st-${status}`,
  `theme-${name}`, id templates). 46 repeated-selector groups with differing
  declarations were kept (cascade is intentional).
- **Admin-workspace CSS lazy split:** 245 lines moved verbatim to
  `11-admin-workspace.css`, imported by the lazy `firebaseCloudModals` chunk.
  No FOUC: the admin HTML is only produced by that chunk and Vite loads a
  dynamic chunk's CSS before executing it; topbar/pill/overlay styles stayed
  in the initial sheet.
- Measured: index CSS **411.60 → 383.86 kB raw** (64.68 → 60.85 kB gzip,
  −6.7% / −5.9%); the admin chunk gains 3.86 kB / 1.24 kB gzip of lazy CSS.
  Portal CSS unchanged (00-tokens was never edited).
- Reported, not changed: remaining `backdrop-filter` on overlays and in-app
  PDF bars; 466 `!important` declarations and zero `@layer`. The infinite
  streak `box-shadow` animation and the permanent `will-change` rules were
  fixed on `main` on 2026-12-23 (see the paint/GPU follow-up below).

### Paint/GPU follow-up (2026-12-23)

The CSS hunks of `8c98096` (`perf/web-paint-churn`) are now on `main`; its
`dashChSearch` removal had already landed separately as `a48142a` (Phase 4).

- **Topbar streak aura:** infinite `box-shadow` keyframes (repaint every frame
  on an always-visible button) replaced by a `::after` ring animated with
  `opacity`/`transform` only (compositor-friendly), same 2.8 s cadence and
  amber glow, disabled under `prefers-reduced-motion: reduce`.
- **`will-change` scoped to active states:** nav drawer panel only while
  `.nav-drawer-backdrop.open`; swipeable flashcard shells only for
  `.is-dragging` / `.fly-right` / `.fly-left`. Closed/hidden elements no
  longer hold compositor layers.
- **Reduced-motion coverage completed** for the remaining infinite
  animations: `liveMegaPulse`, `liveHistPulse` and `fb-skel-shimmer`.
  `streakAuraPulse`, `diagPulseAnim`, `cbtMicPulse` and `abhyasKpiShimmer`
  were already covered.
- Measured on `main` (local `gzip -c`): index CSS 383,756 → 384,305 B raw
  (60,703 → 60,737 B gzip); lazy `firebaseCloudModals` CSS 3,858 → 3,950 B raw
  (1,273 → 1,310 B gzip). All 11 local gates PASSED.

## Phase 5b / Part 4 — `!important` audit + `@layer` assessment (2026-12-23)

### Where `!important` is concentrated (466 → 456)

| File | Before | After | What it defends |
|---|---|---|---|
| `01-theme-and-base-shell.css` | 161 | 160 | ~130 are Urdu/RTL typography (Nastaliq font, `line-height: 2.2`, `word-spacing`, `direction`, padding for `.a4-sheet.rtl-urdu` / `.urdu-text`); the rest are print-sheet toggles (`.hide-*`), `bw-mode`, `overlay-scroll-lock` |
| `02-dashboard-notes-and-print.css` | 145 | 144 | print pipelines: `@media print` blocks, `.notes-print-friendly`, `.print-paper-only`, `body.printing-test-paper`; plus theme-token overrides for the A4 sheet |
| `06-diagram-lab-and-cbt-exam.css` | 98 | 96 | diagram-lab / quiz state colors (`.is-selected`, `.is-matched`, `.is-wrong-shake`, `.correct`, `.wrong`) that must beat later theme-specific selectors |
| `05-mobile-responsive-and-reader.css` | 32 | 27 | mobile A4 fit (`:not(.real-1to1)`), progressive topic sheet, `@media print` |
| `03-math-settings-ai-and-notices.css` | 10 | 9 | extra q-card, formula pills |
| `04`, `07`, `08` | 7 / 7 / 5 | unchanged | reduced-motion, CBT voice, gold button |
| `10-study-layout.css` | 1 | 1 | `@media screen` collapsed settings card |
| `00`, `09`, `11` | 0 | 0 | — |

So 87% (404/466) sit in three files, and nearly all of those are deliberate
RTL/Urdu, print, or post-theme state-color overrides where a same-property rule
exists later or with equal specificity.

### Method

A postcss audit parsed all 12 files as one cascade and checked every
`!important` declaration against **every** same-property declaration of the
same shorthand family: a candidate must overlap on the rightmost simple
selector, be in a compatible media context, and be able to win (later-or-equal
specificity after it, or higher specificity anywhere). Only declarations with
zero possible competitors were touched.

### Removed (10 declarations, 5 files) — each provably redundant

- `01:1948` `.a4-sheet.rtl-urdu .notes-quiz-opt { text-align }` — `05:2381`
  repeats the same selector later in the cascade with the same value.
- `02:324` `.bottom-nav { grid-template-columns }` — the only other
  declaration is `01:520`, earlier and lower specificity.
- `03:1110` `.q-card.q-card-extra { border-style }` — the only competing rule
  is the `01:1289` `.q-card` shorthand, earlier and lower specificity.
- `05:1714-1715` progressive-sheet `column-count` / `columns` and
  `05:1811-1813` mobile `column-count` / `columns` / `column-rule` — the only
  multicol rules are `01:1488-1496`, earlier and lower specificity.
- `06:619-620` `.diag-pin-chip.active-inspect .diag-pin-badge`
  `background` / `color` — the same selector appears earlier at `06:174`.

Kept on purpose: everything in RTL/Urdu blocks, print blocks,
`prefers-reduced-motion` (accessibility), and the diagram/CBT state colors.
`00-tokens-and-themes.css` was not touched (it feeds `exam_portal.css`).

### `@layer` migration plan (proposed, NOT applied)

Why not now: `@layer` changes precedence globally, and **unlayered rules beat
layered ones**. Wrapping only part of the 11 files would invert today's
order-dependent cascade in ways only per-theme visual regression can catch
(15 themes × web + portal). Zero-regression is not provable here today.

Minimal safe order, one step per commit, each gated by the 11 local gates and
portal parity:

1. Declare the order once at the top of `style.css`:
   `@layer base, components, state, a11y;` (tokens stay unlayered).
2. `@layer a11y` for the `prefers-reduced-motion` blocks, last in the order
   (they must always win; provable by definition).
3. `@layer base` for `01-theme-and-base-shell.css` only after a per-theme
   screenshot diff (auth gate, dashboard, notes A4, CBT, print preview).
4. Move the `02` print blocks into `@layer print` last, so print still wins.
5. Never layer `00-tokens-and-themes.css` (shared with the portal).

Do not do a global rewrite of all 11 files in one shot.

### dist/assets check (2026-12-23)

32 files in `apps/web/dist/assets`: every JS/CSS chunk is reachable from
`index.html` (no orphans, no exact-duplicate files). The three top-level page
assets (`page-theme.js`, `pages.css`, `theme-palette.css`) are not referenced
by the SPA but are entry assets of the standalone public pages
(`about-us.html`, `terms.html`, …), so they are not dead.

## Final before → after (baseline 2026-12-22 → 2026-12-23)

Measured with `vite build apps/web` on the final tree (2026-12-23).

| Metric | Original baseline | Final |
|---|---|---|
| Entry JS `assets/index-*.js` | 2,364 kB / 534 kB gz | **2,116.22 kB / 474.03 kB gz** |
| Firebase eager before first paint | 933 kB / 230 kB gz (`modulepreload`) | **0 kB eager**; `vendor-firebase-auth` 260.52 / 52.90 kB gz after first paint; `vendor-firebase-firestore` 692.31 / 180.93 kB gz only on signed-in cloud use; `vendor-firebase-appcheck` 35.20 / 8.81 kB gz only when configured |
| Index CSS | 411.60 kB / 64.68 kB gz | **383.76 kB / 60.84 kB gz** (+ lazy admin CSS 3.86 / 1.24 kB gz) |
| `!important` (web styles) | 466 | **456** |
| `@layer` (web styles) | 0 | 0 (migration plan above) |

Lazy chunks now emitted (asserted by `verify-local`): printStudioModal,
noticesDrawerModal, dashboardCharts, notesTab, revisionTab, testsTab, cbtExam,
printExports, settingsModals, studentProfileModals, roleFrontPage,
bottomSheetPicker.

### Final verification record (2026-12-23)

- `npm run verify` → **all 11 local gates PASSED**.
- Playwright on this device (system Chromium 159 through the Playwright
  shim): **13 passed, 2 skipped** (pre-existing skips: content-prefetch
  warm-cache and feature_controls gating), including
  `tests/e2e-lazy-firebase.spec.mjs` (no SDK preload; signed-out boot never
  requests the Firestore chunk; shell survives a blocked SDK) and the CBT
  attempt/submit spec.
- Runtime flow checks on the built SPA in guest mode: signed-out auth gate,
  guest preview, Dashboard/Notes tabs, Tests tab, Live CBT start → MCQ toggle
  (`aria-checked=true`, palette `0/20 → 1/20` through the targeted update) →
  bookmark (`aria-pressed=true`) → submit → analytics render, **zero page
  errors**. Notices is not reachable in the guest shell (covered by the
  portal boot tests).
- Mobile-throttled capture (Slow 4G, 4× CPU, 390×844, Chromium 159):

  | Scenario | FCP | LCP | CLS | TBT (5 s after FCP) | INP proxy | JS/CSS before first paint |
  |---|---|---|---|---|---|---|
  | Signed-out auth gate | ~15.5 s | ~15.8 s | 0 | ~100 ms | ~0.5 s | 2,066.9 kB JS / 375.1 kB CSS |
  | Guest preview | ~15.1 s | ~15.5 s | 0 | ~1.62 s | ~0.87 s | 2,066.9 kB JS / 375.1 kB CSS |

  The auth SDK chunk (254.7 kB) lands **after** first paint (~16 s in the
  trace) in both scenarios, and the Firestore chunk is never requested.
  Absolute times are pessimistic because of the phone + 4× CPU throttle;
  compare them only relatively.

**Not runtime-verified here:** the signed-in dashboard (no real Google
sign-in is possible in this sandbox, so the demo-student shell stays on the
auth gate until `authReady`), and the Revision tab in the *web* guest shell
(it is only in the signed-in bottom nav; the portal boot test renders it).
The `!important` removals were verified by cascade analysis plus the full
gate set, not by pixel-diffing every theme.

Environment note: system Chromium auto-requests `/favicon.ico`, which the
static test server does not serve; that single 404 was the only cause of two
e2e failures in the first run, and both specs pass against a server that
answers it. The CI headless shell does not request it.

## Phase 6 — Secondary modals & views (Part 2, 2026-12-23)

Baseline before Part 2: entry `index-*.js` 2,188.74 kB raw / 491.99 kB gzip;
`main.ts` 28,244 lines. Same typed-DI pattern as Phases 1–2: `*ShellFns`
derived via `typeof` + `state: Pick<AppState, …>` + cached dynamic loader
with retry on failure + loading placeholder + re-render on arrival. Wrappers
keep the original synchronous signatures and only trigger the import while
the view is actually visible, so the default student dashboard first paint
never loads these chunks.

1. **Settings, Share-APK & crash-reporter modals** ✅ DONE (2026-12-23) —
   `renderShareApkModalHtml`, `renderSettingsModalHtml` and
   `renderCrashReporterUiHtml` moved verbatim to
   `src/ui/settingsModals.ts` (528 body lines). The settings/share wrappers
   return `''` until first open (and trigger the import only while
   `settingsModalOpen`/`shareApkModalOpen` is set); the crash wrapper also
   triggers on a pending crash banner. Measured: `settingsModals` chunk
   33.63 kB / 8.91 kB gzip; entry 2,188.74 → 2,157.07 kB raw
   (491.99 → 484.23 kB gzip). All 11 local gates PASSED.
2. **Student profile modal & saved-bookmarks drawer** ✅ DONE (2026-12-23) —
   `renderStudentProfileModalHtml` and `renderSavedBookmarksDrawerHtml` moved
   verbatim to `src/ui/studentProfileModals.ts` (434 body lines). Wrappers
   trigger the import only while `profileModalOpen`/`bookmarksDrawerOpen`
   is set. Measured: `studentProfileModals` chunk 22.99 kB / 6.47 kB gzip;
   entry 2,157.07 → 2,135.58 kB raw (484.23 → 479.37 kB gzip). All 11 local
   gates PASSED.
3. **Role front page** ✅ DONE (2026-12-23) — `renderRoleFrontPageHtml`
   moved verbatim to `src/ui/roleFrontPage.ts` (287 body lines). Its only
   call site is the `renderDashboardTabHtml` guard for non-student /
   non-topper front roles, so the default student dashboard first paint
   never triggers the chunk (verified by that guard remaining the sole
   caller). The KPI/card helpers stay in main.ts (the student dashboard
   uses them too) and arrive via deps. Measured: `roleFrontPage` chunk
   10.92 kB / 4.09 kB gzip; entry 2,135.58 → 2,125.66 kB raw
   (479.37 → 476.33 kB gzip). All 11 local gates PASSED.
4. **Bottom-sheet picker** ✅ DONE (2026-12-23) — `renderBottomSheetPickerHtml`
   moved verbatim to `src/ui/bottomSheetPicker.ts` (315 body lines). Low
   coupling (7 shell fns) and a single open entry point
   (`openBottomSheet()` via `[data-open-sheet]`), so the chunk extracts
   cleanly; the existing binder pre-warms it on `pointerdown` of any sheet
   button, and the wrapper triggers the import only while a sheet is open,
   showing the real sheet shell with a loading body meanwhile. Measured:
   `bottomSheetPicker` chunk 10.66 kB / 3.18 kB gzip; entry
   2,125.66 → 2,115.86 kB raw (476.33 → 473.91 kB gzip). All 11 local
   gates PASSED.

Part 2 totals: entry 2,188.74 → 2,115.86 kB raw (−72.88 kB, −3.3%) and
491.99 → 473.91 kB gzip (−18.08 kB, −3.7%); `main.ts` 28,244 → 26,946 lines
(−1,298). New lazy chunks: `settingsModals` 33.63/8.91, `studentProfileModals`
22.99/6.47, `roleFrontPage` 10.92/4.09, `bottomSheetPicker` 10.66/3.18 kB
raw/gzip. `scripts/verify-local.mjs` now asserts all Part 1 + Part 2 lazy
chunks stay split. The default student dashboard (`renderDashboardTabHtml`)
is unchanged and still eager.

### Part 3 (2026-12-24) — following docs/MAIN-TS-MODULE-SPLIT-PLAN.md

1. **Test-history analytics modal** ✅ DONE (`531f242`) — `retryWrongQuestionsFromHistory`,
   `practiceWeakChaptersFromAnalytics`, `renderHistoryAttemptReviewHtml`,
   `renderScoreTrendSvg`, `renderTestHistoryAnalyticsModalHtml` moved verbatim to
   `src/ui/testHistoryModals.ts` (632/639 body lines identical; the 7 changed lines are
   deps wiring). `getScoreTierMeta`, `formatHistoryTimestamp`, `computeEntryCapStats` stayed
   in main.ts (also used by `printExportsDeps()`) and arrive via deps
   (15 typeof-derived shell fns + `state: Pick<AppState, 7 fields>`). Wrapper imports the
   chunk only while `state.testHistoryHubOpen`; retry/weak-chapter actions import on click.
   Measured: `testHistoryModals` chunk 25,648 B / 8,026 B gzip; entry 1,064,907 →
   1,038,059 B raw (297,572 → 290,872 B gzip, −6,700 B gzip); `main.ts` 27,246 → 26,729.
   `npm run verify` 11/11 PASSED.

## Non-goals

- No big-bang rewrite/split of main.ts in one change (audit backlog #1:
  extract incrementally, DI-shim style).
- No portal (`portalRuntime.js`) changes except parity-gated shared files.
- No CSS redesign: only verified-dead rule removal, the measured
  admin-workspace lazy split, and provably redundant `!important` removal
  (Phase 5b) above.

## Done alongside this plan (2026-12-22)

- Deleted the 4 dead `apps/web/public/assets/aistudio/Screenshot_20261210_*.jpg`
  (1.6 MB, zero code references; replaced by `docs/store-screenshots/*.png`).
  Verified: fresh `vite build` output no longer contains `assets/aistudio/`.
  (docs/architecture-audit.md had claimed this removal since 2026-12-16; the
  files were in fact still git-tracked until now.)

## Expected impact (honest bounds)

- Phase 1: first paint no longer waits on 933 kB raw / 230 kB gzip of SDK;
  total bytes for signed-in users unchanged, just deferred. Guest/offline
  sessions may never download it.
- Phase 2: entry chunk shrinks by each tab's extracted share (measure per
  commit from the build report; render-fn source sizes above are lower
  bounds, since binders/helpers move too). First load on dashboard — the
  default tab — benefits least; notes/revision/tests benefit most.
