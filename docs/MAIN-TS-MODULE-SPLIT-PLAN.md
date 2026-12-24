# main.ts → Feature Modules: Step-by-Step Split Plan

Status: PAUSED (2026-12-24) waiting for a concurrent session in the same checkout to finish. Done so far: 2.7 as `531f242` (testHistoryModals lazy chunk, entry −6,700 B gzip) and 2.8 as `fdc98a6` + `48e8a71` (formulaAndFlashcardModals lazy chunk, entry 297,572 → 284,441 B gzip total for 2.7+2.8; main.ts 27,246 → 26,284). Next step on resume: 2.10 chapter quiz engine (lazy). Note: gate 5 (`sync-and-manifest --check`) is currently red because untracked android assets (`apps/android/app/src/main/assets/portal-data/` 876K + `fonts/NotoNastaliqUrdu.woff2` 264K) push the non-notes budget to 5.47 MB > 5.00 MB; tracked content alone is ~4.33 MB.
Owner file: `apps/web/src/main.ts` — **27,200 lines** (measured 2026-12-23)
Related: `docs/BUNDLE-SPLIT-PLAN.md` (lazy-chunk strategy + DI pattern that this plan reuses),
`docs/ARCHITECTURE-CONTRACT.md`, `docs/REPO-STRUCTURE.md`.

> Goal: `main.ts` ko ek composition root (~2–3k lines) banana. Baaki sab cohesive
> feature modules under `apps/web/src/ui/`, `apps/web/src/services/`, `apps/web/src/bindings/`.
> Har step ek chhota, verbatim, revert-able commit. Koi big-bang rewrite nahi.

---

## 1. Baseline (aaj kya already ho chuka hai)

- 12 lazy view chunks already split out (see `verify-local.mjs` `requiredLazyChunks`):
  `printStudioModal`, `noticesDrawerModal`, `dashboardCharts`, `notesTab`, `revisionTab`,
  `testsTab`, `cbtExam`, `printExports`, `settingsModals`, `studentProfileModals`,
  `roleFrontPage`, `bottomSheetPicker`.
- Services already extracted: `masterFirebase`, `studentVaultService`, `topperService`,
  `featureControlService`, `roleBuilderService`, `adminQuestionSyncService`, `crashReporterService`,
  `cloudflareContentService`, `byobProvisioner`, etc. (`apps/web/src/services/`, ~40k lines total
  including CSS).
- Latest measured entry bundle (docs, 2026-12-23): **2,116.22 kB raw / 474.03 kB gzip**.
- Working tree has uncommitted WIP in `main.ts` — Step 0.0 = pehle current WIP land karo,
  tabhi byte-identical checks ka clean base milega.

### main.ts ke current blocks (line ranges, verified 2026-12-23)

| Lines | Block | ~Lines |
|---|---|---:|
| 1–260 | imports, lazy-loader shims, exam-pack loaders | 260 |
| 261–1311 | localStorage mirrors (attempts, exam dates, seen history, bookmarks, completed chapters, settings, print state, daily target, in-progress) | 1,051 |
| 1312–1415 | theme apply (`applyDocumentTheme`, `applyCbtExamThemeInPlace`, native sync) | 104 |
| 1416–2017 | `const state = {…}` (single source of truth) | 602 |
| 2018–2073 | analytics store | 56 |
| 2074–2296 | `ui()`, subject formatting, `fetchJson`, topic/model/ebook loaders | 223 |
| 2297–3776 | A4 notes renderer (quiz HTML, PYQ flow, expected 2027, structured notes, topic recall gate, ebooks subpage, `notesTabDeps`) | 1,480 |
| 3777–5246 | Quick Revision studio helpers (flashcards, rapid fire, TTS/podcast/speech, match pairs, auto-play, `revisionTabDeps`) | 1,470 |
| 5247–6244 | Dashboard helpers + `renderDashboardTabHtml` | 998 |
| 6245–8302 | Tests & live CBT chain (timer, section meta, voice dictation, question pool, exam shield, launch, practice catalog, grading, submit, test-history helper, `testsTabDeps`/`cbtExamDeps`) | 2,058 |
| 8303–9287 | overlay registry, View-As perspectives, uninstall/feature/auth/update listeners, OEM store, modal deps | 985 |
| 9288–9736 | bottom-sheet wrapper/deps | 449 |
| 9737–9884 | exam-day checklist + unified update modal | 148 |
| 9885–10865 | native bridge, AI explainer, OCR, `registerNativeAiCallbacks` | 981 |
| 10866–11130 | notices/feed controller | 265 |
| 11131–11648 | AI markdown formatters, OCR rect extract, nav drawer, pre-exam integrity modal | 520 |
| 11649–12342 | test history review/analytics modals | 694 |
| 12343–13031 | snap flashcard, formula pocket, terminology/chapter flashcards, formula sheet modals | 689 |
| 13032–13288 | chapter focus timer / session tracker | 257 |
| 13289–13812 | chapter quiz engine + modal | 524 |
| 13813–13997 | Study XP + community live popups helpers | 185 |
| 13998–15008 | Firebase auth / BYOB vault / RBAC controller | 1,011 |
| 15009–15202 | Topper/Mentor/Admin modal openers + admin loaders | 194 |
| 15203–17794 | `bindFirebaseCloudEvents()` (single function!) | 2,592 |
| 17795–18418 | community modals (leaderboard, live test popup/syllabus, streak/XP breakdown, target setup) | 624 |
| 18419–19223 | auth gate HTML + `bindAuthGateEvents` + guardian consent + cookie banner | 805 |
| 19224–19447 | onboarding wizard modal | 224 |
| 19448–19692 | `launchLayeredTargetPractice` | 245 |
| 19693–20056 | `rerenderPreservingScroll`, `renderApp`, `renderAppInner` | 364 |
| 20057–20161 | `mountDashboardD3Charts` | 105 |
| 20162–20370 | chapter search marks, direct notes PDF, print export, APK download wrappers | 209 |
| 20371–26869 | `bindEvents()` (single function!) | 6,499 |
| 26870–27200 | silent OTA check, version info, `init()` | 331 |

---

## 2. Rules (non-negotiables)

1. **One module per commit.** Move verbatim (function bodies unchanged); verify body lines
   against `git show HEAD:apps/web/src/main.ts` (existing plan's "byte-identical" check).
2. **No big-bang.** `main.ts` is always shippable at every commit. No renames of exported or
   `window.*` functions, no behaviour change, no CSS edits, no new deps.
3. **Same DI pattern as existing chunks** (`ui/notesTab.ts`, `ui/cbtExam.ts`):
   - Module exports pure functions + `XxxDeps` interface = `XxxShellFns` (typeof-derived from
     real shell fns) + `state: Pick<AppState, …>` for only what the view touches.
   - `main.ts` keeps the original wrapper/name/signature, so **zero call sites change**.
   - Child modules may `import type` from `../main`; they must **never** runtime-import from
     `main.ts` (no cycles). Pass runtime deps through the deps object.
4. **Lazy only for action-triggered views** (cached loader + retry + loading placeholder +
   re-render on arrival, like `getSettingsModalsModule()`). First-paint paths
   (auth gate, dashboard, notes reader core, shell) stay **eager** — moving them out of
   `main.ts` is fine, lazy-loading them is not.
5. **`state` stays in `main.ts`** as the single source of truth (unless a slice is truly
   self-contained, e.g. focus tracker); don't create shadow copies of state in modules.
6. **localStorage keys must stay byte-identical** (moving the constant string is fine; the
   literal value must not change or users lose progress).
7. **Parity needles:** `scripts/sync-and-manifest.mjs` greps `apps/web/src/main.ts` for
   `Forgot Password`, `renderAuthGateHtml`, `const totalSteps = 3`, `renderRoleFrontPageHtml`,
   `btnOpenPhoneFocusPanelMain`, `openOemStoreUpdate`, `enableUninstallProtection`,
   `openUninstallApprovalDialog`, `openPortalAccountModal`, `renderTeamTestHubHtml`,
   `renderDualDashboardHtml`, `renderAnalysisDashboardHtml`, `createExamRoom`,
   `renderNoticesPageListHtml`. Step 0.1 makes the checker scan all `apps/web/src/**/*.ts`
   so later moves don't break it.
8. **Gates per step** (same as repo standard, see `package.json`):
   `tsc --noEmit`, `eslint apps packages --quiet`, `build-portal`, `vite build apps/web`,
   `sync-and-manifest --check`, `test:portal`, `security:check`, `test-math-sanitizer`,
   `test-whatsapp-worker`, `test-content-prefetch`, `test-feature-entitlements`
   (= `npm run verify`), plus relevant Playwright spec on the final commit of each phase:
   - notes/revision/dashboard → `tests/e2e-dashboard-notes.spec.mjs`
   - CBT/tests → `tests/e2e-cbt-attempt.spec.mjs`
   - shell/auth/lazy → `tests/e2e-glitch-scan.spec.mjs`, `tests/e2e-lazy-firebase.spec.mjs`
   (`VERIFY_E2E=1 npm run verify`, or `npm run test:e2e`).
9. **Measure** `wc -l apps/web/src/main.ts` and the entry chunk (`index-*.js` raw + gzip) in
   every commit message. Entry first-paint JS must not grow; lazy chunks only if intended
   (then add to `requiredLazyChunks` in `verify-local.mjs`).
10. If a domain is too entangled (direct closure access to many `state` fields/timers),
    leave it in `main.ts` and note why — don't force it.

---

## 3. Target structure

```
apps/web/src/main.ts                  # composition root: imports, state, renderApp, bindEvents coordinator, init
apps/web/src/types/shell.ts           # (optional, late) AppState alias + *ShellFns types
apps/web/src/services/
  storage/settingsStore.ts            # settings, print state, eye-shield, daily target, in-progress
  storage/progressStore.ts            # attempts, exam dates, seen history, study dates, bookmarks, chapters, ebooks, saved questions
  storage/analyticsStore.ts
  contentLoaders.ts                   # fetchJson, topic/model/ebook/extra-bank loaders, ui()
  themeApply.ts
  speechTts.ts                        # speakTextOffline, podcast, TTS speed
  revisionStudio.ts                   # flashcard/rapid-fire/match/auto-play builders
  nativeBridge.ts                     # native callbacks, print/pin/dnd/pdf helpers
  aiTutor.ts                          # Aasan Bhasha explainer, OCR crop
  focusTracker.ts
  cbtSessionEngine.ts                 # pure CBT/pool/practice helpers
  cbtVoiceDictation.ts
  examLauncher.ts
  cbtGrading.ts
  vaultController.ts
  masterAuthController.ts
  adminDashboards.ts
  targetPracticeLauncher.ts
  appBootstrap.ts                     # OTA/version sync helpers
apps/web/src/ui/
  notesRenderer.ts (+ notesTopicRecall.ts)
  dashboardTab.ts                     # eager, not lazy
  chapterQuiz.ts                      # lazy when chapterQuizOpen
  testHistoryModals.ts                # lazy
  formulaAndFlashcardModals.ts        # lazy
  communityModals.ts                  # lazy
  updateModals.ts
  noticesFeedController.ts
  aiChatFormat.ts
  navDrawer.ts
  preExamIntegrityModal.ts
  authGate.ts                         # eager (first paint / signed-out)
  onboardingWizard.ts                 # eager (first paint)
  bindings/
    firebase/*.ts                     # bindFirebaseCloudEvents split (~8 binders)
    events/*.ts                       # bindEvents split (~12 binders)
```

Existing files stay where they are; no folder reshuffle of `ui/*.ts` or `services/*.ts`.

---

## 4. Step-by-step plan

### Phase 0 — Prep (no behaviour change)

- **0.0** Land the current uncommitted WIP (`main.ts`, `index.html`, `examPackUiShared.ts`,
  favicon/lock files) after `npm run verify`; record baseline (`wc -l`, entry kB raw/gzip).
- **0.1** `scripts/sync-and-manifest.mjs`: web-side `requireIn`/`forbidIn` needles ko
  `apps/web/src/main.ts` ki jagah poora `apps/web/src/**/*.ts` scan karwao (keep labels).
  Gate: `npm run verify`.
- **0.2** Add an optional small script `scripts/check-main-verbatim.mjs` (or a documented
  one-liner) that compares a moved range's body lines against `HEAD:apps/web/src/main.ts`
  and prints `moved N/N body lines` — same proof style as `BUNDLE-SPLIT-PLAN.md`.

### Phase 1 — Storage & pure services (eager, zero DOM; ~1,600 lines out)

Lowest risk, biggest mechanical win. No lazy chunks; main.ts statically imports and re-exports.

| Step | Move (source lines) | New file | Notes |
|---|---|---|---|
| 1.1 | 261–1311 storage mirrors: key constants + load/save/merge/sanitize helpers; due-today queue; settings load/save; print state; eye shield; daily target; in-progress notes/revision | `services/storage/settingsStore.ts`, `services/storage/progressStore.ts` | Keys unchanged. `initialSettings = loadSettings()` (1413) stays in main as init call, or exported from settingsStore. Move `initialSettings`-dependent init order carefully: storage modules must be side-effect free. |
| 1.2 | 2018–2073 analytics load/persist + native count sync | `services/storage/analyticsStore.ts` | `state.analytics` stays in `state`. |
| 1.3 | 1312–1415 theme apply (`syncThemeWithNativeAndroid`, `applyDocumentTheme`, `applyCbtExamThemeInPlace`) | `services/themeApply.ts` | Keep top-level `applyDocumentTheme(initialSettings…)` call in main.ts at the same position. |
| 1.4 | 2074–2296 `ui()`, subject label helpers, `fetchJson`, `ensureTopicTaxonomyLoaded`, `warm*`, `ensureSubjectLoaded`, model-paper/ebook/extra-bank loaders, `getSelectedChapters` | `services/contentLoaders.ts` | In-flight promise vars move with the functions. `ensureSubjectLoaded` uses cloudflareContentService; no import from main. |

Phase gate: `npm run verify`, `test:content-prefetch` (already in verify), manual offline/guest
dashboard+notes check.

### Phase 2 — Feature helpers & modals (~7,100 lines out)

Mostly existing views' helper halves. Keep eager unless noted; lazy only for modals behind a flag.

| Step | Move (source lines) | New file | Loader | Risk / gate |
|---|---|---|---|---|
| 2.1 | 2297–3776 A4 notes renderer: `buildInteractiveMcqQuizHtml`, `buildChapterPyqFlowHtml`, `buildExpected2027Html`, `buildStructuredNotesHtml`, topic extraction/recall (2920–3471), `buildNotesReaderBarHtml`, ebooks subpage, completion pop | `ui/notesRenderer.ts` (+ `ui/notesTopicRecall.ts`) | eager (used by notesTab deps & notes quiz) | Medium: uses `state.topicRecallGate`, timers, `renderApp`. Pass `state` pick + callbacks; move timer handles with recall or keep in state. Gate: `e2e-dashboard-notes`. |
| 2.2 | 3777–5246 Quick Revision studio: mistake recording, flashcard/true-false/fill-blank/match builders, rapid-fire sprint, auto-play, podcast/chapter audio | `services/revisionStudio.ts` + `services/speechTts.ts` | eager (called from bindings + revisionTab deps) | Medium: global speech/timer handles — move owning handles into module or keep in `state`; never duplicate. Gate: `e2e-dashboard-notes`. |
| 2.3 | 9885–10865 native bridge + AI explainer + OCR: `getNativeBridge`, print/pin/dnd/pdf helpers, `explainConceptOfflineAasanBhasha`, `openFormulaPocketSheet`, `registerNativeAiCallbacks`, crop text | `services/nativeBridge.ts`, `services/aiTutor.ts` | eager | High care: `registerNativeAiCallbacks` assigns `window.*` callbacks — call stays in `init()`/main. Gate: `e2e-glitch-scan`, portal boot. |
| 2.4 | 5247–6244 dashboard helpers (`getTodayTargetStatus`, wizard controls, demo builder, KPI/card wrappers, Android app card, `renderDashboardTabHtml`) | `ui/dashboardTab.ts` | **eager** (default tab; see BUNDLE-SPLIT-PLAN) | Medium: dashboard is first paint; verbatim move + deps only. `renderDashboardTabHtml` stays exported via main wrapper for `roleFrontPage` deps. Gate: `e2e-dashboard-notes`. |
| 2.5 | 10866–11130 notices/feed controller (`loadOfficialNotices`, ebooks catalog, feed seen, unread counts, `noticesPageDeps`, `getNoticesPageModule` wrapper stays) | `ui/noticesFeedController.ts` | eager | Low: `noticesPage` is already lazy. Gate: portal boot. |
| 2.6 | 11131–11648 AI markdown formatters, OCR rect extract, nav drawer HTML, pre-exam integrity modal HTML | `ui/aiChatFormat.ts`, `ui/navDrawer.ts`, `ui/preExamIntegrityModal.ts` | eager | Low–Medium: `renderNavDrawerHtml` runs every renderApp; pure HTML. |
| 2.7 | 11649–12342 test-history review/analytics modal (`renderHistoryAttemptReviewHtml`, score trend SVG, analytics modal, retry wrong / weak-chapters actions) | `ui/testHistoryModals.ts` | **lazy** when `state.testHistoryHubOpen` / `reviewingHistoryId` (placeholder + re-render) | Medium: wrapper is called inside renderAppInner; trigger import only when flag set. Add chunk to `requiredLazyChunks`. Gate: `e2e-dashboard-notes`. |
| 2.8 | 12343–13031 snap flashcard modal, formula pocket sections/A4 print, chapter terminology cards, chapter flashcards modal, formula sheet data/modal | `ui/formulaAndFlashcardModals.ts` | **lazy** by `chapterFlashcardsOpen` / formula/snap flags | Medium: multiple entry flags; keep each wrapper's sync signature. Gate: `e2e-dashboard-notes`. |
| 2.9 | 13032–13288 focus tracker (stat persistence, timer tick, chime, log session, start/render bar) | `services/focusTracker.ts` | eager | Low–Medium: move timer handle + interval ownership together. |
| 2.10 | 13289–13812 chapter quiz (`saveChapterQuizScoreRecord`, shuffle, build 10-Q quiz, evaluate/finalize, body HTML, `openChapterQuiz`, modal HTML) | `ui/chapterQuiz.ts` | **lazy** when `state.chapterQuizOpen` (prewarm on `cq-*` / quiz open click) | Medium: uses `state.chapterQuizScores`; delegated `#app` click listener stays in main (Phase 4). Gate: `e2e-dashboard-notes`. |
| 2.11 | 9737–9884 exam-day checklist card + unified update modal HTML | `ui/updateModals.ts` | eager | Low: checklist renders on dashboard. |
| 2.12 | 13813–13997 Study XP compute/sync, live-test popup helpers, community refresh/request logic | `services/studyXpCommunity.ts` | eager | Low–Medium. |

Phase gate: full 11 gates + Playwright (`e2e-dashboard-notes`, `e2e-glitch-scan`), measure entry chunk.

### Phase 3 — Exam runtime & cloud controllers (~4,500 lines out)

Highest behavioural risk; move in small sub-steps, each with its own commit.

| Step | Move (source lines) | New file | Notes / gate |
|---|---|---|---|
| 3.1a | 6245–6380 + 6359–6380 helpers, 6560–6851 timer/pool/practice catalog pure parts (`formatTimer`, `CbtTileStatus`, section math, `buildQuestionPoolSession`, practice sets catalog/getter) | `services/cbtSessionEngine.ts` | Pure + state params. Keep `cbtExam` lazy module deps intact (`CbtExamShellFns` still satisfied by wrappers in main). |
| 3.1b | 6380–6559 CBT voice dictation (`start/stopCbtVoiceDictation`, transcript append, speech lang) | `services/cbtVoiceDictation.ts` | Move `activeWebSpeechRec` with it. |
| 3.1c | 6852–7328 exam shield + launching (environment status, `enterExamLockShield`, focus violation, `launchSession`, `startCustomTest`, `buildSessionFromCatalogItem`, `startModelPaper`) | `services/examLauncher.ts` | Critical path; keep wrapper names. Gate: `e2e-cbt-attempt`. |
| 3.1d | 7431–8053 subjective evaluator, summary recalc, auto-grade card, OCR fallback, `submitActiveTest` | `services/cbtGrading.ts` | Critical path; verbatim + deps. Gate: `e2e-cbt-attempt`, `test:portal`. |
| 3.1e | 8054–8302 `getSubjectChapterProgress`, `testsTabDeps`/`cbtExamDeps` getters | keep thin in main or `ui/testsDeps.ts` | These glue getters can stay in main (small, prevents churn). |
| 3.2 | 13998–15008 Firebase auth/vault/RBAC: vault payload/snapshot absorb, mount, UI ctx, Google sign-in/out, local wipe, background prefetch, feature grants, auth listener | `services/vaultController.ts`, `services/masterAuthController.ts` | Do not change auth semantics; gate: `e2e-lazy-firebase`, `test:portal`, `security:check`. |
| 3.3 | 15009–15202 Topper/Mentor/Admin openers + admin loaders (crash/audit/deletion/team/users) | `services/adminDashboards.ts` | Admin-only; low first-paint impact. |
| 3.4 | 18419–19223 auth gate (`renderAuthGateHtml`, `bindAuthGateEvents`, retry, guest history, guardian consent) + cookie banner | `ui/authGate.ts` | **Eager** (signed-out first paint!). Gate: `e2e-lazy-firebase`, portal boot, `sync-and-manifest` (now scans all web src). |
| 3.5 | 19224–19447 onboarding wizard HTML (`renderOnboardingWizardModalHtml`) | `ui/onboardingWizard.ts` | **Eager** (first paint for new users; `const totalSteps = 3`). |
| 3.6 | 19448–19692 `launchLayeredTargetPractice` | `services/targetPracticeLauncher.ts` | Low. |
| 3.7 | 26870–27200 silent OTA check, native version sync, version manifest load (keep `init()` in main) | `services/appBootstrap.ts` | `init()` stays the orchestrator in main. |

Phase gate: full gates + Playwright (`e2e-cbt-attempt`, `e2e-lazy-firebase`, `e2e-glitch-scan`).

### Phase 4 — Event bindings (~9,100 lines out, hardest)

Do AFTER helpers/views moved so binders call small modules and deps stay readable.

**4.1 `bindFirebaseCloudEvents()` (15203–17794, 2,592 lines)** → coordinator in main +
binders under `src/ui/bindings/firebase/`. Split by existing `//` section markers, one commit each:
- `bindAuthCloudEvents.ts` (Google sign-in/out, topper/mentor openers, View-As role switcher)
- `bindExamPackCloudEvents.ts` (bindExamPackEvents handoff, notices auto-fetch/refresh, OEM update)
- `bindAdminConsoleCloudEvents.ts` (Firebase Studio rules/DB/health, role architect, uninstall queue/OTP, auth gateway)  ← largest (~1,300 lines); split into two commits if needed
- `bindAdminWorkspaceCloudEvents.ts` (questions/mega test/alerts/AI generator, tab switcher, question sync, feature matrix, CDN controls)
Keep registration order and one-time guards; coordinator called from same site as today.

**4.2 `bindEvents()` (20371–26869, 6,499 lines)** → coordinator in main + binders under
`src/ui/bindings/events/`. Suggested order (leaf/non-delegated first, delegated/revision last):
1. `bindShellNavEvents.ts` — global Escape/outside-click, nav drawer, top-bar quick actions (~20374–20467)
2. `bindPreExamEvents.ts` — pre-exam protection/lock shield dialog (~20468–20618)
3. `bindProfileAndOtpEvents.ts` — profile modal events (~20831–20859) + OTP verification (~20860–21327)
4. `bindShareApkSettingsEvents.ts` — share-APK modal (~21328–21374) + settings modal (~21375–21512)
5. `bindCrashBookmarksEvents.ts` — crash/glitch reporter, quick topic pin, bookmarks/pinned drawer, exam-day checklist (~21513–21899)
6. `bindBookmarksPdfUninstallUpdateEvents.ts` — in-app PDF reader, uninstall prevention, unified update center (~21900–22173)
7. `bindBottomSheetEvents.ts` — bottom-sheet single/hierarchy picker (~22174–22460)
8. `bindNotesEvents.ts` — progressive A4 notes nav, swipe helper, flashcard/term events, print bar, audio/podcast/quiz/TTS, MCQ quiz cards, continue/resume, today target shortcuts, print studio, notes diagram/ruler (~22461–23901) ← big; split into 2 commits (notes reading vs revision/print/audio)
9. `bindTestHubEvents.ts` — test history/analytics page, test hub, smart builder (~20619–20830 + 25088–25561)
10. `bindCbtEvents.ts` — live CBT events, OMR toggle, palette drawer, submit confirm, photo/scan answer, post-submit review, subjective editor (~25562–26102)
11. `bindRevisionDelegatedEvents.ts` — unified delegated `#app` click/keydown listener for revision modes/diagram lab/chapter quiz/match/true-false/fill-blank/sprint/flashcards/due/weak/mistakes/auto-play + flashcard search (~23984–25087, ~2,100 lines) ← keep as one function; move last, it depends on most helpers
12. `bindDashboardTargetEvents.ts` — target setup modal/wizard, streak badge/breakdown, dashboard analytics tabs, hero streak pill, onboarding listeners tail, dashboard custom test builder/collapsible (~26103–26869 + 23902–23983)

Each binder signature: `bindXxxEvents(deps: XxxEventDeps): void` with `state`, `renderApp`,
and the specific functions it calls; move code verbatim inside. `bindEvents()` in main
becomes ~40 lines calling them in the original order. Don't reorder groups that share
one-time guards or the delegated listener.

### Phase 5 — Shell cleanup & end state (~1,000 lines out)

- **5.1** Move `rerenderPreservingScroll`, search-mark/apply, direct notes PDF, print export,
  APK handlers, dashboard D3 mount helper into `ui/shellActions.ts` / thin services (keep
  `renderApp`, `renderAppInner` and `bindEvents` in main as composition root).
- **5.2** Optional: move `AppState` + `*ShellFns` type aliases to `src/types/shell.ts` and
  update `import type` lines (type-only, no runtime change). Keep re-export from main until
  all imports are migrated.
- **5.3** Final pass: delete dead code only after grep (portal/Android string references
  count), add a note in `docs/REPO-STRUCTURE.md`, update `BUNDLE-SPLIT-PLAN.md` status table,
  and confirm `main.ts` is ~2–3k lines.

### End-state acceptance

- `main.ts`: imports + `state` + lazy loader wrappers + `renderApp`/`renderAppInner` +
  `bindEvents` coordinator + `init()` + `window.*` bridge registrations (~2–3k lines).
- All new modules have a single cohesive purpose; no runtime import from `main.ts`.
- `npm run verify` 11/11 green after every commit; `VERIFY_E2E=1 npm run verify` green at
  end of each phase.
- Entry first-paint JS didn't grow; new lazy chunks (if any) listed in
  `verify-local.mjs` and emitted in `dist/assets`.
- No change to storage keys, auth flows, offline fallback, or user-visible copy.

---

## 5. Order summary (commits)

| Phase | Commits | Lines moved out (approx) | Risk |
|---|---:|---:|---|
| 0 Prep | 2–3 | — | none |
| 1 Storage/pure services | 4–5 | ~1,600 | low |
| 2 Feature helpers/modals | 12–14 | ~7,100 | medium |
| 3 Exam/cloud controllers | 8–10 | ~4,500 | high (gated) |
| 4 Event binders | 12–16 | ~9,100 | high, mechanical |
| 5 Shell cleanup | 2–3 | ~1,000 | low |
| **Total** | **~40 small commits** | **~23,000** | main.ts 27.2k → ~2–3k |

Har commit: 1 module, verbatim move, same wrapper name, gates green, size recorded.
Rollback = `git revert <commit>` (koi shared state migration nahi, isliye revert safe hai).

## 6. Non-goals / traps

- No big-bang rewrite; no renames; no CSS; no new runtime deps; no moving `state` out of main
  (except truly self-contained slices like focus tracker).
- Do not lazy-load first-paint paths (auth gate, onboarding for new users, dashboard, notes
  reader core, shell).
- Beware module init order: `loadSettings()` → `applyDocumentTheme()` → `state = {…}` happens
  at module top in main.ts; moved stores must be side-effect free.
- Timers/global handles (`topicRecallTimerHandle`, `activeWebSpeechRec`, `cbtTimer`,
  focus timer, QR timers, `completionPopTimer`) must have exactly one owner after the move.
- `window.*` callbacks (`setAppTheme`, `syncFromNative`, `onNativeGoogleAuthResult`,
  `completeEmailLinkSignIn`, `openPortalAccountModal`, `openUninstallApprovalDialog`,
  `openTestHistoryHub`, `openFormulaPocketSheet`, `onNativeBridgeEvent`, etc.) must remain
  registered the same way, from the same lifecycle point.
- `sync-and-manifest.mjs` needles: fixed once in 0.1 by scanning all web src files.
- Shared package `packages/shared` untouched unless a module is genuinely needed by both
  web and portal (then portal parity check applies).
