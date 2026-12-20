# Current Errors Prompt — fix everything still broken (one round)

Copy everything inside the block below into Antigravity/Hydrogen as the task prompt.
Verified state at prompt-writing (originating session, 2026-12-17): HEAD `b474723`
includes Round 13/14/15 features. Web side is green locally (tsc pass, eslint
0 errors). Android still does NOT compile — exactly **1 Kotlin error** remains
(the 4 errors from the earlier inspection are fixed). Working tree has 28
modified/untracked entries and may still be moving; re-verify before trusting
any line number below.

---

```
You are working in the AbhyasOS repo. Do NOT commit — stage with git add and report.
Minimal diffs. Keep tsc/eslint at 0 errors, portal classic-IIFE, offline
file:// behaviour, and notes_data / ota_manifest contents unchanged
(802 notes files, 809 manifest entries). No new dependencies. Do not change
the Round 13/14/15 feature behaviour (content prefetch, per-user feature
grants, admin audit, age-consent gate, data deletion) except where a task
below says so.

Context (verified by a full inspection + re-check on 2026-12-17):
- `npm run verify` = 9/9 gates green; `tsc --noEmit` exits 0.
- eslint: 0 errors, 151 warnings (all no-unused-vars).
- Android Kotlin compilation FAILS with exactly 1 error (see P0).
- Environment blockers are NOT code failures and are already documented in
  docs/VERIFICATION-ROUND5.md: Firestore emulator needs JDK 21+ (machine has
  OpenJDK 17), Playwright e2e fails with "Unsupported platform: android",
  AppLaunchSmokeTest conscrypt JNI aarch64 error is environment-only.
  Do not chase these.

=== P0. ANDROID KOTLIN COMPILE ERROR (blocker — fix first) ===
1. `cd android && ./gradlew :app:compileDebugKotlin --offline` fails with:
   AdminPanelManager.kt:623:58 Unresolved reference 'adminUid'
   Cause: in the same function, line ~602 destructures the token pair as
   `val (_, token) = requireAdminToken(context)` (discarding the uid), then
   line 623 passes `adminUid` to writeAdminAuditEntry(...).
   requireAdminToken() (line 77) returns Pair<String /*uid*/, String /*token*/>,
   and other call sites in the same file (lines 259, 349) correctly use
   `val (adminUid, token) = requireAdminToken(context)`.
   Fix: use `val (adminUid, token) = requireAdminToken(context)` here too.
   Proof: `./gradlew :app:compileDebugKotlin --offline --console=plain` passes,
   then `./gradlew testDebugUnitTest --offline` compiles and runs (the
   AppLaunchSmokeTest may still fail on this machine with the environment-only
   conscrypt JNI error — report it as environment, not code).

=== P1. CI NEVER RUNS THE TYPE CHECK ===
2. .github/workflows/build-apk.yml runs `npx eslint src` (line 52) and
   `npm run build`, but never `npm run lint` (tsc --noEmit). A previous round
   had 2 real tsc errors (writeAdminAuditLog missing callerProfile) that CI
   could not catch.
   Fix: add `npm run lint` to the web/asset/security job before the build step.
   Proof: show the added step in the workflow diff.

=== P2. TWO TEST SCRIPTS ARE NOT WIRED ANYWHERE ===
3. scripts/test-content-prefetch.mjs and scripts/test-feature-entitlements.mjs
   exist and pass manually, but are referenced by neither package.json nor
   scripts/verify-local.mjs, so they never run in `npm run verify` or CI.
   Fix: add npm scripts for both and include both in verify-local.mjs
   (gate count 9 -> 11; update any "ALL 9 LOCAL GATES" text accordingly).
   Proof: `npm run verify` prints 11/11 PASSED.

=== P3. ESLINT: 151 no-unused-vars WARNINGS ===
4. `eslint src` reports 0 errors but exactly 151 warnings, all no-unused-vars.
   Fix: remove unused imports/variables/parameters (prefix intentionally-unused
   params with _ only where the eslint config allows). Before deleting any
   symbol, grep the whole repo: some names are referenced only from strings,
   the WebView bridge, or dynamic templates and must stay. Target 0 warnings;
   for any true false positive, justify it in the report instead of disabling
   the rule file-wide.
   Proof: paste the eslint summary (errors 0, warnings 151 -> after).

=== P4. src/main.ts IS 33,006 LINES (1.6 MB) ===
5. Reduce the risk mechanically, behaviour-preserving only. Phase 1: move 2-3
   cohesive low-risk domains (e.g. cookie-consent banner, pure HTML render
   helpers, storage/theme helpers) into focused modules under src/ui/ or
   src/utils/, re-importing exactly the same exports. No behaviour change, no
   renaming of public functions, no duplicated code. If a domain is too
   entangled to move safely, leave it and say why.
   Proof: tsc + eslint 0 errors, `npm run build`, portal boot green; report
   lines moved and the new main.ts line count.

=== P5. GITLEAKS CONFIG EXISTS BUT NOTHING RUNS IT ===
6. .gitleaks.toml is committed, but no workflow, package.json script, or
   scripts/security-check.mjs step runs it (grep: zero hits).
   Fix: either add a pinned gitleaks step to CI, or extend
   scripts/security-check.mjs with an equivalent known-prefix/high-entropy
   secret scan over tracked files. State which option you chose and why.
   Proof: run it locally (or show the CI step) and paste the output.

=== VERIFY (run all, paste real output) ===
  npm run verify                     # must be 11/11 after P2
  node scripts/test-content-prefetch.mjs
  node scripts/test-feature-entitlements.mjs
  cd android && ./gradlew :app:compileDebugKotlin --offline --console=plain   # must pass
  cd android && ./gradlew testDebugUnitTest --offline --console=plain         # must compile & run
  node scripts/sync-and-manifest.mjs --check   # must stay 802 files / 809 entries

Report per item DONE / CLOSED-with-evidence / DEFERRED-with-exact-blocker,
with file:line evidence, gate outputs verbatim, and a final `git status`
summary (all staged, nothing committed). List every intentionally excluded
untracked path (colab-tpu-coding-agent/, docs/HANDOFF-*.md, cdn_content/,
cloudflare_r2_content/).
```

---

## Originating-session notes (for the owner)

- Remaining errors were re-verified live on 2026-12-17: exactly 1 Kotlin compile
  error (`AdminPanelManager.kt:623 adminUid`), CI missing tsc, 2 test scripts
  unwired, 151 eslint warnings, `main.ts` at 33,006 lines, gitleaks unused.
- Already fixed since the first inspection: the 4 original Kotlin errors
  (Locale import, StudyMedium comparison, getGoogleEmail/getFreshIdToken calls)
  and the 2 tsc errors in `adminInspectorService.ts`.
- Environment blockers (JDK 17 vs 21+, Playwright on Android, conscrypt JNI)
  are documented in `docs/VERIFICATION-ROUND5.md` and are not part of this round.
- The older `docs/HANDOFF-INSPECTION-FIX-PROMPT.md` is superseded by this file;
  keep only one as the active prompt to avoid acting on stale line numbers.
