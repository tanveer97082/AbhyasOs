# Inspection Fix Prompt — one consolidated round (cleanup + Android compile)

Copy everything inside the block below into Antigravity/Hydrogen as the task prompt.
Verified state at prompt-writing (originating session, 2026-12-17): HEAD `8305f74`,
working tree has staged Round-13/14/15 work. `npm run verify` is **9/9 green** on
this tree. Android **does not compile** (4 Kotlin errors). Firestore emulator and
Playwright e2e cannot run on this machine (Java 17 only; Playwright "Unsupported
platform: android").

---

```
You are working in the AbhyasOS repo. Do NOT commit — stage with git add and report.
Minimal diffs. Keep `npm run verify` 9/9 green, tsc/eslint at 0 errors, portal
classic-IIFE, offline file:// behaviour, and the Android app compiling.
No new dependencies. Do not edit chapter JSON contents. Do not touch the
data_deletion / feature-grants behaviour delivered in earlier rounds except
where a task below says so.

Context (verified by a full inspection on 2026-12-17):
- Web gates: tsc, eslint, build-portal, vite build, sync-and-manifest --check,
  portal boot, security-check, math-sanitizer (28/28), whatsapp-worker (4/4) all pass.
- ota_manifest: notes_data=802 files, 809 entries, copied=0, removed=0 (no drift).
- 1613 JSON files parse; the 3 ota_manifest copies and 2 update_router copies are identical.
- No committed secrets; no TODO/FIXME, eval() or new Function() in src.
- Android Kotlin compilation FAILS. Firestore emulator tests are blocked locally
  (firebase-tools requires JDK 21+, machine has OpenJDK 17); Playwright e2e is
  blocked locally ("Unsupported platform: android"). CI covers both.

=== P0. ANDROID KOTLIN COMPILE ERRORS (blocker) ===
1. Fix these 4 errors from `cd android && ./gradlew testDebugUnitTest --offline`:
   - AdminPanelManager.kt:897:40  Unresolved reference 'getGoogleEmail'
   - AdminPanelManager.kt:971:35  Unresolved reference 'Locale'
   - AdminPanelManager.kt:1056:45 Unresolved reference 'getFreshIdToken'
   - SettingsBackupAndUpdatesSection.kt:436:28 Operator '==' cannot be applied
     to 'StudyMedium' and 'String'
   Resolve them against the real APIs already used elsewhere in the codebase
   (grep the helper names first; add the correct import for Locale; compare the
   enum properly, e.g. StudyMedium.X == value or value == StudyMedium.X.name
   depending on the actual type). Do not stub or delete functionality.
   Proof: `cd android && ./gradlew testDebugUnitTest --offline --console=plain`
   must compile and the unit test task must run (the AppLaunchSmokeTest may still
   fail on this machine with the environment-only conscrypt JNI aarch64 error;
   report that separately as environment, not code).

=== P1. CI GAP: tsc IS NOT RUN IN CI ===
2. .github/workflows/build-apk.yml runs eslint and `npm run build` but never
   `npm run lint` (tsc --noEmit). Add the type check to the web/asset/security
   job before the build step. This round already saw 2 transient tsc errors
   (adminInspectorService.ts writeAdminAuditLog missing callerProfile) that CI
   could not have caught.
   Proof: show the added step in the workflow diff.

=== P2. NEW TESTS ARE NOT WIRED ===
3. scripts/test-content-prefetch.mjs and scripts/test-feature-entitlements.mjs
   are not referenced by package.json or scripts/verify-local.mjs (both pass
   manually). Add them as npm scripts and include them in verify-local.mjs so
   the gate count becomes 11/11, updating any "ALL 9 LOCAL GATES" text.
   Proof: `npm run verify` prints 11/11 PASSED.

=== P3. ESLINT CLEANUP (151 warnings, 0 errors) ===
4. `eslint src` reports 151 no-unused-vars warnings. Remove unused imports /
   variables / parameters (prefix intentionally-unused params with _ where the
   eslint config allows). Do not delete code that is only referenced from
   strings, the WebView bridge, or dynamic templates: grep each symbol before
   removal. Target 0 warnings; if a warning is a true false positive, justify it
   in the report instead of silencing the whole rule.
   Proof: paste the eslint summary (errors 0, warnings N before -> after).

=== P4. main.ts SIZE (32,857 lines / 1.6 MB) ===
5. Reduce src/main.ts risk with mechanical, behaviour-preserving extraction.
   Phase 1 only: pick 2-3 cohesive low-risk domains (e.g. cookie-consent banner,
   pure HTML render helpers, storage/theme helpers) and move them into focused
   modules under src/ui/ or src/utils/, re-importing exactly the same exports.
   No behaviour change, no renaming of public functions, no duplicated code.
   If a domain is too entangled to move safely, leave it and say why.
   Proof: tsc + eslint 0 errors, vite build, portal boot, and `npm run build`
   all green; report lines moved and the new main.ts line count.

=== P5. GITLEAKS CONFIG IS UNUSED IN CI ===
6. .gitleaks.toml exists but no workflow runs it. Either add a gitleaks step to
   CI (pinned action/image) or extend scripts/security-check.mjs with an
   equivalent high-entropy/known-prefix secret scan over tracked files. State
   which option you chose and why.
   Proof: run it locally (or show the CI step) and paste the output.

=== P6. RECORD THE ENVIRONMENT BLOCKERS ===
7. Append a short addendum to docs/VERIFICATION-ROUND5.md with the real outputs:
   - `java -version` (OpenJDK 17) => firebase-tools emulator refuses: JDK 21+ required.
   - `node node_modules/playwright/cli.js install chromium` => Unsupported platform: android.
   - AppLaunchSmokeTest conscrypt_openjdk_jni-linux-aarch_64 UnsatisfiedLinkError
     is environment-only (aarch64 JVM unit-test host), unreproducible fix not required.
   Do not mark these as code failures.

=== VERIFY (run all, paste real output) ===
  npm run verify                     # must be 11/11 after P2
  node scripts/test-content-prefetch.mjs
  node scripts/test-feature-entitlements.mjs
  cd android && ./gradlew testDebugUnitTest --offline --console=plain   # must compile
  node scripts/sync-and-manifest.mjs --check   # must stay 802 files / 809 entries

Report per item DONE / CLOSED-with-evidence / DEFERRED-with-exact-blocker,
with file:line evidence, gate outputs verbatim, and a final `git status`
summary (all staged, nothing committed). List every intentionally excluded
untracked path (colab-tpu-coding-agent/, docs/HANDOFF-*.md, cdn_content/,
cloudflare_r2_content/).
```

---

## Originating-session notes (for the owner)

- This prompt was generated from a full inspection on 2026-12-17: web gates 9/9
  green, Android Kotlin compile failing, CI missing tsc, two new test scripts not
  wired, 151 eslint warnings, main.ts at 32,857 lines, gitleaks config unused.
- Environment blockers (not code): Firestore emulator needs JDK 21+ (machine has
  17), Playwright does not support Android, conscrypt JNI aarch64 unit-test error.
- The working tree was being updated by another session during the inspection, so
  re-run `npm run verify` and the gradle compile before trusting any count.
