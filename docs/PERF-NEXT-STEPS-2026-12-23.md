# Perf Next Steps — 2026-12-23 (Round 2) — RESULTS

Round 1: entry halved via `vendor-exam-pack-ui` split (wire-flat, sync import),
2 unused Kalam TTFs deleted (−888 KB), renderApp coalescing guard; async-CSS
Patch A reverted (breaks Vite CSS bundling).

## Step 1 ✅ Exam-pack UI truly lazy (main.ts)
- `apps/web/src/main.ts:201` now imports TYPES ONLY from examPackUiShared;
  added `ensureExamPackUiLoaded()` (`main.ts:217-236`) following the
  notesTab/noticesPage lazy pattern (cached module + loading promise + one
  re-render on success, no render loop on failure).
- All 11 value call-sites guarded: dashboard team-hub / exam-pack / JEE+NEET
  official cards / dual dashboard (`main.ts:5569-5687`), board analysis
  (`main.ts:10911`), `bindExamPackEvents` (`main.ts:15463`), official-feed card
  hydration (`main.ts:15535/15538`), CBT report modal (`main.ts:15662`), report
  modal markup (`main.ts:19864`).
- Tiny sync storage helpers (loadAttempts/recordAttempts/mergeAttempts/
  loadExamDates/getWeakestChapterGroups) moved to the eager mirror
  `apps/web/src/services/examPackStorage.ts` (same localStorage keys as the
  shared source) so boot paths never need the lazy chunk.
- `apps/web/vite.config.ts`: REMOVED the Round-1 manualChunks rule. It was
  counterproductive: Rollup pulled the shared deps (bsebBlueprint,
  examTrackPacks, mathSanitizer, …) into the exam-pack chunk, making the entry
  import it statically → `<link modulepreload>` of a ~1MB chunk at boot.
- Verified (built output): no modulepreload links at all; exam-pack chunk
  `examPackUiShared-3Py0RQv2.js` 110.01 kB / 32.46 gzip is fetched 0 times on
  the signed-out gate load (boot-network check, system Chromium); gate renders,
  no page errors. Entry `index-CUM5p2UP.js` 1,995.97 kB / 439.23 gzip.

## Step 2 ✅ Urdu font WOFF2
- NotoNastaliqUrdu.ttf 690,304 B → NotoNastaliqUrdu.woff2 268,644 B
  (−421,660 B raw, −61.1%; gzip wire −96,473 B vs gzipped TTF).
- `apps/web/src/styles/01-theme-and-base-shell.css:1736` @font-face now
  `url('/fonts/NotoNastaliqUrdu.woff2') format('woff2')` (font-display swap +
  unicode-range unchanged). Web TTF removed; Android keeps its own TTF copy
  (verified untouched). `/fonts/*` cache rule in `_headers` already covers it.
- Fonttools installed only in a TMPDIR venv (fonttools 4.69.1 + brotli 1.2.1).

## Step 3 ✅ Deploy compression/cache audit
- Deploy path is Cloudflare Pages (static) + Worker→R2 for content.
  `_headers` IS honored by Cloudflare Pages; edge Brotli compression works
  (client-dependent). No repo-side compression needed.
- Applied safe `_headers` patch: no-store for `/store_screenshots.html` and the
  extension-less HTML shell URLs (`/about-us`, `/contact`, `/terms`,
  `/privacy-policy`, `/store_screenshots`) which were served `must-revalidate`.
- Owner-check (dashboard, not repo): confirm Cloudflare zone/Pages Compression
  setting (Brotli + Gzip) stays enabled.

## Step 4 ✅ Long-task breakdown (read-only profiling)
- First layout of the gate ≈ 928 ms of a ~1.4 s long task (~66%); CSS presence
  accounts for ~593 ms of it (CSS-abort A/B); `content-visibility:auto` on
  below-fold gate sections cut ~524 ms (−34%) in A/B.
- Ranked fixes: (1) critical gate CSS split (high effort/medium risk),
  (2) `content-visibility:auto` on below-fold gate sections (low effort/risk,
  best next win), (3) lazy exam-pack (done in Step 1), (4) stop full gate
  re-renders on async boot updates, (5) move subjects_index.json (308 KB) off
  the boot path.
- Host caveat: Android/Termux Chromium, no throttling, single-run A/B deltas
  are directional only.

## Step 4b ✅ content-visibility applied (08-focus-shield-pdf-audio-and-brand.css)
- `.auth-gate-section-band, .auth-gate-footer { content-visibility: auto;
  contain-intrinsic-size: auto 640px; }` added next to the band rule.
- Verified in system Chromium @390px: all 3 bands render with text when scrolled
  into view, #courses anchor nav works, 0 horizontal overflow, 0 page errors.
- Runtime (5 runs after vs 3 before, noisy Android host): max long task median
  1,396 → 1,119 ms (−20%), consistent ≤1.16 s; LCP median 2,344 → 2,656 ms
  (noise range overlaps, not claimed as a regression or win); DCL median
  1,038 → 815 ms. Directional only.

## Final verification
- `npm run build` PASS (sync-and-manifest CHECK PASSED), `tsc --noEmit` PASS,
  eslint 0 errors (17 pre-existing warnings).
- Runtime LCP/TBT on this host stays noisy (longTasks 1–4, max 527–1588 ms
  across runs) → no reliable runtime delta claimed; structural wins verified by
  preload/network checks.
