# AbhyasOS Handoff — consolidated prompt

Single source of truth for remaining work. Supersedes:
- `docs/HANDOFF-CURRENT-ERRORS-PROMPT.md` (deleted)
- `docs/HANDOFF-HYDROGEN-PROMPT-ROUND17.md` (deleted)
- `docs/HANDOFF-INSPECTION-FIX-PROMPT.md` (deleted)

Verified state at consolidation (originating sessions 2026-12-16 / 2026-12-17): HEAD `b474723`.
Web side is green locally (`tsc` pass, eslint 0 errors). Android still does NOT compile cleanly.
Do NOT commit unless stated — stage with `git add` and report.

---

## Status snapshot

- `npm run verify` = 9/9 gates green; `tsc --noEmit` exits 0.
- eslint: 0 errors, 151 warnings (all `no-unused-vars`).
- Android Kotlin compilation FAILS — exactly **1 Kotlin error** remains (the 4 errors from the earlier inspection are fixed).
- `ota_manifest.json` regenerated/signed (v2026.12.20-1, 1190 entries) after the JEE feed update.
- Environment blockers are NOT code failures and are documented in `docs/VERIFICATION-ROUND5.md`:
  - Firestore emulator needs JDK 21+ (machine has OpenJDK 17).
  - Playwright e2e fails with "Unsupported platform: android".
  - AppLaunchSmokeTest conscrypt JNI aarch64 error is environment-only.

---

## P0. ANDROID KOTLIN COMPILE ERROR (blocker — fix first)

`cd android && ./gradlew :app:compileDebugKotlin --offline` fails with:
`AdminPanelManager.kt:623:58 Unresolved reference 'adminUid'`

Cause: in the same function, line ~602 destructures the token pair as
`val (_, token) = requireAdminToken(context)` (discarding the uid), then
line 623 passes `adminUid` to `writeAdminAuditEntry(...)`.
`requireAdminToken()` (line 77) returns `Pair<String /*uid*/, String /*token*/>`,
and other call sites in the same file (lines 259, 349) correctly use
`val (adminUid, token) = requireAdminToken(context)`.

Fix: use `val (adminUid, token) = requireAdminToken(context)` here too.
Proof: `./gradlew :app:compileDebugKotlin --offline --console=plain` passes,
then `./gradlew testDebugUnitTest --offline` compiles and runs (the
AppLaunchSmokeTest may still fail on this machine with the environment-only
conscrypt JNI error — report it as environment, not code).

Context: the 4 original Kotlin errors (Locale import, StudyMedium comparison,
getGoogleEmail/getFreshIdToken calls) plus one sibling
(`runCatching { suspendCall }` in `fetchAppConfigPublic`) are fixed in the
working tree and statically verified; final proof is the next CI Gradle run.

---

## P1. CI NEVER RUNS THE TYPE CHECK

`.github/workflows/build-apk.yml` runs `npx eslint src` and `npm run build`,
but never `npm run lint` (`tsc --noEmit`). A previous round had 2 real tsc
errors (`writeAdminAuditLog` missing `callerProfile`) that CI could not catch.

Fix: add `npm run lint` to the web/asset/security job before the build step.
Proof: show the added step in the workflow diff.

Related: `jee-official-sync.yml` now runs `node scripts/sync-and-manifest.mjs`
after the feed fetch and commits the manifest copies alongside the feed, so
every schedule run re-signs `ota_manifest.json` instead of leaving it stale
(which made `npm run build` red).

---

## P2. TWO TEST SCRIPTS ARE NOT WIRED ANYWHERE

`scripts/test-content-prefetch.mjs` and `scripts/test-feature-entitlements.mjs`
exist and pass manually, but are referenced by neither `package.json` nor
`scripts/verify-local.mjs`, so they never run in `npm run verify` or CI.

Fix: add npm scripts for both and include both in `verify-local.mjs`
(gate count 9 -> 11; update any "ALL 9 LOCAL GATES" text accordingly).
Proof: `npm run verify` prints 11/11 PASSED.

---

## P3. ESLINT: 151 no-unused-vars WARNINGS

`eslint src` reports 0 errors but exactly 151 warnings, all `no-unused-vars`.

Fix: remove unused imports/variables/parameters (prefix intentionally-unused
params with `_` only where the eslint config allows). Before deleting any
symbol, grep the whole repo: some names are referenced only from strings,
the WebView bridge, or dynamic templates and must stay. Target 0 warnings;
for any true false positive, justify it in the report instead of disabling
the rule file-wide.
Proof: paste the eslint summary (errors 0, warnings 151 -> after).

---

## P4. src/main.ts IS ~33,000 LINES (1.6 MB)

Reduce the risk mechanically, behaviour-preserving only. Phase 1: move 2-3
cohesive low-risk domains (e.g. cookie-consent banner, pure HTML render
helpers, storage/theme helpers) into focused modules under `src/ui/` or
`src/utils/`, re-importing exactly the same exports. No behaviour change, no
renaming of public functions, no duplicated code. If a domain is too
entangled to move safely, leave it and say why.
Proof: tsc + eslint 0 errors, `npm run build`, portal boot green; report
lines moved and the new main.ts line count.

---

## P5. GITLEAKS CONFIG EXISTS BUT NOTHING RUNS IT

`.gitleaks.toml` is committed, but no workflow, package.json script, or
`scripts/security-check.mjs` step runs it (grep: zero hits).

Fix: either add a pinned gitleaks step to CI, or extend
`scripts/security-check.mjs` with an equivalent known-prefix/high-entropy
secret scan over tracked files. State which option you chose and why.
Proof: run it locally (or show the CI step) and paste the output.

---

## P6. ROUND-17 ADDITIONS (verification, accessibility, readiness)

### P6-a. Accessibility: alt text
Web content images currently have almost no alt attributes (`src/main.ts`: 3,
`pdfViewerShared.ts`: 1). Audit every `` produced by notes/ebook/diagram
renderers in `src/main.ts`, `src/utils/pdfViewerShared.ts`,
`src/utils/examPackUiShared.ts` and portal equivalents:
- Content images (diagrams, ebook covers, question figures): meaningful alt from
  the nearest heading/caption/data-alt if present, else a concise label.
- Decorative images/icons inside buttons: `alt=""` (the button already has a label).
- Never break the sanitizer allowlist (alt is already an allowed attribute —
  verify in `mathSanitizer.ts` and add only if missing).
- Portal mirror: same HTML producers in `portalRuntime.js` get the same alt logic.
Report alt= counts per file before/after. CSS and layout must not change.

### P6-b. Execution proof attempts + receipts
Run what your environment supports; write outputs (or exact blockers) to
`docs/VERIFICATION-ROUND5.md` as a Round-17 addendum:
- `npm run verify` (must be 9/9; 11/11 after P2).
- `firebase emulators:exec --only firestore --project demo-abhyasos "npm test"`
  — if JDK < 21, paste `java -version` + the firebase-tools error as the blocker.
- `npx playwright install --with-deps chromium && npm run test:e2e`
  — if unsupported, paste the exact error.
- `cd android && ./gradlew testDebugUnitTest lintRelease assembleRelease`
  — if SDK absent, paste the exact error. This is the ONLY way the P0 compile
  fixes get proven; if blocked, say so plainly.

If `firestore.rules` changed this round: redeploy with
`node <firebase-cli> deploy --only firestore:rules --project gen-lang-client-03527469-7aaf8`
and paste the result. (Rules were deployed 2026-12-17 incl. feature_grants;
redeploy only your delta.)

### P6-c. Staging++
Stage everything intended (`git add` tracked paths). Confirm
`git diff --name-only` is empty. Append to the addendum: staged file count,
suggested commit split, and the final owner checklist (commit+push → CI;
GitHub OTA secrets present; rules redeploy output if any; Worker secrets+deploy;
OTA private-key backup location). Do NOT commit unless the owner says so.

---

## Verify (run all, paste real output)

```
npm run verify                     # must be 11/11 after P2
node scripts/test-content-prefetch.mjs
node scripts/test-feature-entitlements.mjs
cd android && ./gradlew :app:compileDebugKotlin --offline --console=plain   # must pass
cd android && ./gradlew testDebugUnitTest --offline --console=plain         # must compile & run
node scripts/sync-and-manifest.mjs --check   # must stay green
```

Report per item DONE / CLOSED-with-evidence / DEFERRED-with-exact-blocker,
with file:line evidence, gate outputs verbatim, and a final `git status`
summary (all staged, nothing committed unless told otherwise). List every
intentionally excluded untracked path (`colab-tpu-coding-agent/`,
`cdn_content/`, `cloudflare_r2_content/`).

---

## Originating-session notes (for the owner)

- Remaining errors were re-verified live on 2026-12-17: exactly 1 Kotlin compile
  error (`AdminPanelManager.kt:623 adminUid`), CI missing tsc, 2 test scripts
  unwired, 151 eslint warnings, `main.ts` at ~33,000 lines, gitleaks unused.
- Already fixed since the first inspection: the 4 original Kotlin errors
  (Locale import, StudyMedium comparison, getGoogleEmail/getFreshIdToken calls)
  and the 2 tsc errors in `adminInspectorService.ts`.
- Round-16's per-feature admin control (`allowedThemes`, new feature ids,
  native gates) is present in the tree; Round 17 asks Hydrogen to audit it
  rather than assume it, and to close the last small item (alt text).
- After Round 17, no code rounds should remain: commit → CI proof → owner deploys.
