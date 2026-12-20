# Hydrogen Prompt — Round 17 (finish remaining: verification, accessibility, readiness)

Copy everything inside the block below into Antigravity/Hydrogen as the task prompt.
Verified state at prompt-writing (originating session, 2026-12-17): HEAD `b474723`
pushed; CI green through the emulator step; Round-16 admin-every-feature work is in
the working tree (allowedThemes, theme_picker + quick_pdf_export + ebook_download +
ocr_tools + ai_model_download ids, native gates). This session also fixed 5 Kotlin
compile errors locally (AdminPanelManager getGoogleEmail via currentUser().email,
Locale import, ensureFreshIdToken name, suspend runCatching in fetchAppConfigPublic,
StudyMedium == String compare) — re-verify them. Remaining: accessibility alt text,
execution-proof receipts, and final pre-commit staging. Do NOT commit.

---

```
You are working in the AbhyasOS repo. Do NOT commit — stage with git add and report.
Do not edit chapter JSON contents. Minimal diffs; keep tsc/eslint at 0 errors,
portal classic-IIFE, offline file:// behaviour, `npm run verify` 9/9 green.
No new dependencies. Same Termux-class sandbox limits apply: never claim
emulator/Playwright/Gradle runs you did not execute.

=== P0. VERIFY THE COMPILE FIXES + ROUND-16 SURFACES (static, here) ===
1. Confirm these fixes are correct and complete (originating session applied them;
   re-verify, do not blindly trust):
   a. AdminPanelManager.kt — getGoogleEmail does not exist; the correct source is
      GoogleSignInManager.currentUser(context)?.email. Locale import added.
      getFreshIdToken does not exist; the suspend API is ensureFreshIdToken.
   b. SettingsBackupAndUpdatesSection.kt — getStudyMedium returns enum StudyMedium;
      compare == StudyMedium.ENGLISH, never a String.
   c. Explore for siblings: grep for `.lowercase(Locale`, `== "en"`/`== "hi"` against
      getStudyMedium, AppPreferences.get*/save* calls with no matching definition in
      AppPreferences.kt or prefs/*.kt, and ensureFreshIdToken calls NOT inside a
      suspend/withContext/runBlocking context anywhere in Kotlin.
   d. For each hit: fix minimally and list file:line. For clean results: state the
      exact grep patterns you ran so the check is reproducible.
2. Round-16 enforcement spot-check (read code, do not assume):
   - allowedThemes resolution exists in featureEntitlementsShared.ts and is used by
     web picker, portal picker, and native Settings appearance. If any shell still
     lists all THEME_PRESETS unconditionally, fix it (fallback to first allowed).
   - theme_picker=false hides the picker on all three shells.
   - New feature ids (quick_pdf_export, ebook_download, ocr_tools, ai_model_download)
     are enforced at their entry points on web AND portal; native gates for
     ai_tutor (FloatingAiTutorService start blocked when resolved off) exist.
   - firestore.rules feature-id list matches APP_FEATURES_CATALOG (sync guard).
   Report a per-feature matrix: id -> enforced in web/portal/native (yes/no + evidence).

=== P1. ACCESSIBILITY: ALT TEXT ===
3. Web content images currently have almost no alt attributes (src/main.ts: 3,
   pdfViewerShared.ts: 1). Audit every <img> produced by notes/ebook/diagram
   renderers in src/main.ts, src/utils/pdfViewerShared.ts, src/utils/examPackUiShared.ts
   and portal equivalents:
   - Content images (diagrams, ebook covers, question figures): meaningful alt from
     the nearest heading/caption/data-alt if present, else a concise label.
   - Decorative images/icons inside buttons: alt="" (the button already has a label).
   - Never break the sanitizer allowlist (alt is already an allowed attribute —
     verify in mathSanitizer.ts and add only if missing).
   - Portal mirror: same HTML producers in portalRuntime.js get the same alt logic.
   Report alt= counts per file before/after. CSS and layout must not change.

=== P2. EXECUTION PROOF ATTEMPTS + RECEIPTS ===
4. Run what your environment supports; write outputs (or exact blockers) to
   docs/VERIFICATION-ROUND5.md as a Round-17 addendum:
   a. npm run verify (must be 9/9)
   b. firebase emulators:exec --only firestore --project demo-abhyasos "npm test"
      — if JDK < 21, paste `java -version` + the firebase-tools error as the blocker.
   c. npx playwright install --with-deps chromium && npm run test:e2e
      — if unsupported, paste the exact error.
   d. cd android && ./gradlew testDebugUnitTest lintRelease assembleRelease
      — if SDK absent, paste the exact error. This is the ONLY way the 5 compile
      fixes in P0 get proven; if blocked, say so plainly.
5. If firestore.rules changed this round: redeploy with
     node <firebase-cli> deploy --only firestore:rules --project gen-lang-client-03527469-7aaf8
   and paste the result. (Rules were deployed 2026-12-17 incl. feature_grants;
   redeploy only your delta.)

=== P3. STAGING++
6. Stage everything intended (git add tracked paths; colab-tpu-coding-agent/ was
   MOVED OUT of the repo by the owner and docs/HANDOFF-*.md were DELETED by the
   owner — do not recreate them, do not stage anything under those paths).
   Confirm `git diff --name-only` is empty. Append to the addendum: staged file
   count, suggested commit split, and the final owner checklist (commit+push → CI;
   GitHub OTA secrets present; rules redeploy output if any; Worker secrets+deploy;
   OTA private-key backup location). Do NOT commit.

=== VERIFY ===
  npm run verify
Report: per-item done/deferred with file:line evidence, the P0 grep patterns and
their results, per-feature enforcement matrix, alt counts before/after, gate
outputs verbatim, deploy results or blockers with exact owner commands, git status
summary (all staged, uncommitted), and an explicit unverified list.
```

---

## Originating-session notes (for the owner)

- The 4 reported compile errors plus one sibling (`runCatching { suspendCall }` in
  `fetchAppConfigPublic`) are fixed in the working tree and statically verified;
  final proof is the next CI Gradle run.
- Round-16's per-feature admin control (allowedThemes, new feature ids, native
  gates) is present in the tree; Round 17 asks Hydrogen to audit it rather than
  assume it, and to close the last small item (alt text).
- After Round 17, no code rounds should remain: commit → CI proof → owner deploys.
