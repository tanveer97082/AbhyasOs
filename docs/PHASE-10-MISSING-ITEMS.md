# Phase 10 — Missing Items Closure Plan

Status: **10A DONE** (2026-12-22) · 10B–10G pending  
Depends on: Phase 9 release rehearsal (commit `8465e57`) + last green Android CI run `50756839290`.  
Rule: **pehle verify, phir code** — koi bhi chapter, PDF code ya Urdu book mapping guess se nahi banayenge.

---

## 0. Gap register

| ID | Gap | Current state | Input / blocker | Priority |
|---|---|---|---|---|
| G0 | Release + local gate hygiene | ~~Local HEAD `0ba205a` … `npm run verify` local par stale hai.~~ **DONE**: `verify-local.mjs` post-split paths (`eslint apps packages`, `vite build apps/web`, opt-in `VERIFY_E2E=1`); `test-math-sanitizer.mjs` path bhi fix; full `npm run verify` 11/11 green; pushed + CI green (`50839345856`, `50850155883`). | — | P0 |
| G1 | Seed-shrink content availability | Source `notes_data/class*/` core-only hai; full 1183 files R2 + git history (`115cd8d^`) me. `tests/fixtures/notes_data` me sirf 229 files hain (2 chapters/subject + practice banks). Koi single gate nahi jo `bundles/index.json` SHA ko R2 se compare kare. | Decision: R2 canonical rahega ya source restore | P0 |
| G2 | Class 11 ebook maps missing | `official_ebooks.json` me 77 subjects hain; `hindibseb11` aur `englishbseb11` ke maps nahi hain. Chapter files aur practice bank maujood hain. | Official BSEB Class 11 Hindi/English book chapter list ya PDF | P1 |
| G3 | Urdu Elective (003) + Class 11 CBSE Urdu mapping | `class11/cb-urdu` + `urducb11` list hai; CBSE rationalisation ke hisaab se kaunsa hissa retained/deleted hai wo verify nahi. | Official CBSE Class 11 Urdu Elective 003 syllabus + in-book list | P1 |
| G4 | Level 3 realism partial | Net Marks (`-0.25/wrong`) display hai chapter quiz aur exam-pack me. Strict section timers, enforced negative-mark engine, deep analytics nahi. | None — pure implementation | P1 |
| G5 | 2 Playwright `fixme` tests | `tests/e2e-glitch-scan.spec.mjs` lines 537, 570 — signed-in shell nahi hai. Firebase Auth emulator/mock nahi. Playwright CI me chalta hai, local sandbox me browsers nahi. | Emulator config + test-only flag | P2 |

---

## Phase 10A — Gate repair + baseline (P0, ~0.5 day) ✅ DONE

1. `0ba205a` ko push karo ya `origin/main` se rebase karo; GitHub Actions Build APK green confirm karo.
2. `scripts/verify-local.mjs` paths fix karo:
   - `tsc --noEmit` → unchanged
   - `eslint src` → `eslint apps packages`
   - `vite build` → `vite build apps/web`
   - `build-portal`, `sync-and-manifest --check`, `test:portal`, `security:check` unchanged
   - steps count 11 → 12 me `npm run test:e2e` optional (CI-only) add karo, local me skip flag ke saath.
3. Baseline capture karo: `npm run lint`, `npm run build`, `npm run sync:android --check`, `npm run security:check` — sab green before any content change.

**Exit criteria:** `npm run verify` poori tarah green; `main === origin/main`; CI green.

---

## Phase 10B — Seed-shrink integrity close-out (P0, ~1 day)

**Decision (recommended):** source tree core-only rahe; **R2 `/api/content/*` canonical** rahe; `bundles/index.json` catalog hai; git history cold backup hai. APK me 164 MB wapas nahi lana.

1. `docs/DATA-OWNERSHIP.md` + `docs/CLASS-BUNDLE-DESIGN.md` me ye decision explicitly likho.
2. Naya script `scripts/verify-content-index.mjs`:
   - `bundles/index.json` ke 1183 entries par loop.
   - Har entry ke liye SHA-256 compare: local fixtures → R2 (`/api/content/<key>` ya `/r2/<key>`).
   - `--live` flag: network call kare; bina flag ke sirf local fixtures check kare (offline-safe).
   - Output: `ok=1183 missing=0 stale=0` ya failing keys ki list.
3. `package.json` me `"verify:content": "node scripts/verify-content-index.mjs"` add karo.
4. CI me non-blocking report pehle, phir blocking once R2 stable ho.
5. `tests/fixtures/notes_data` ko sirf un files tak expand karo jo hermetic e2e actually use karte hain (repo size budget < 30 MB).

**Exit criteria:** `npm run verify:content -- --live` → `missing=0 stale=0`; local offline mode green; APK size budh na badhe.

---

## Phase 10C — Class 11 missing ebook maps (P1, ~0.5 day after input)

1. Source verify karo: BSEB Class 11 Hindi aur English ke official book chapter lists / PDF links. Real PDF ke bina codes guess mat karo.
2. Agar source milta hai:
   - `official_ebooks.json` → `subjects.hindibseb11`, `subjects.englishbseb11` add karo with `bookTitleHi/En`, `chapters[]`, `urlEn/urlHi`.
   - `docs/class-11-syllabus.md` me source note.
3. Agar source nahi milta:
   - Silent absence ke jagah explicit entry add karo: `{ "mappingStatus": "needs-source", "chapters": [] }`.
   - UI me "PDF mapping pending" message dikhaye, broken link nahi.
4. `npm run sync:android --check` + e2e fixture parity.

**Exit criteria:** 17/17 verified maps ya 15 verified + 2 explicit `needs-source` entries with owner sign-off.

---

## Phase 10D — Urdu Elective 003 / Class 11 CBSE Urdu (P1, ~1–2 days after PDF)

**Blocker input:** official CBSE Class 11 Urdu Elective (003) syllabus + rationalised in-book chapter list. Ye mile bina koi bhi story/poem chapter add nahi karenge.

1. `class11/cb-urdu/chNN.json` aur `urducb11` entries ko official list se match karo.
2. Retained vs deleted ka verified map banayo:
   - `packages/shared/data/syllabusScope.ts` me `URDU_ELECTIVE_003` scope add karo, ya naya `urduElectiveScope.ts` if separation clean ho.
   - Deleted chapters UI me default hide, counter + "show hidden" toggle (NEET/JEE pattern).
3. `model_papers/index.json` me 2 verified CBSE Urdu model sets add karo (only if official pattern confirmed).
4. `examTrackPacks.ts` / `revisionUiShared.ts` me notes + revision + test wiring.
5. Web aur Android portal dono par scope filter test karo.

**Exit criteria:** verified mapping committed; deleted chapters hidden; no fabricated content; parity + security gates green.

---

## Phase 10E — Level 3 strict engine + analytics (P1, ~2–3 days)

**Config model** (`packages/shared/types/appTypes.ts`):
```ts
interface TestRules {
  negativeMark: number;          // default 0 (legacy safe)
  sectionTimers?: { sectionId: string; minutes: number }[];
  choiceCap?: number;            // BSEB OMR rule, existing evaluateBsebChoiceRule
  showAnalytics?: boolean;
}
```

**Engine changes:**
- `packages/shared/utils/examPackUiShared.ts` + `apps/web/src/main.ts` me shared scorer `scoreExamAttempt()`:
  - pehle BSEB choice cap apply, phir wrong count, phir `net = correct − negativeMark × wrong`.
  - unattempted ko kabhi negative mat karo.
  - per-section attempted/correct/wrong/skipped/timeSpent aggregate.
- Section timer: har section ka apna countdown; expire par auto-submit + score lock (existing `createExamRoom` / exam-pack runner reuse).
- Review screen: wrong answers + explanation + penalty per question.
- Analytics: section accuracy, time-per-question, negative penalty total, strong/weak topic tags; local storage first, Firestore sync later.

**Tests:**
- `scripts/test-exam-scoring.mjs` — node assert cases: all correct, some wrong, all skipped, choice-cap overflow, section timer expiry.
- 1 e2e: timed section auto-submit aur net score UI.

**Exit criteria:** net score rule unit tests green; legacy packs (negativeMark=0) same score; timer auto-submit verified; analytics panel visible on web + portal.

---

## Phase 10F — Playwright auth mock / emulator (P2, ~1 day)

1. `firebase.json` add karo with `emulators.auth` (port 9099) aur `emulators.firestore` (port 8080), project `demo-abhyasos`.
2. Test-only flag `VITE_USE_AUTH_EMULATOR=1` / `window.__ABHYAS_TEST_AUTH__`; `connectAuthEmulator` sirf is flag ke saath call karo (production me zero change).
3. Seed users:
   - `ci_student_1` — role `student`
   - `ci_admin_1` — role `admin` + `feature_controls` claims
4. `tests/authEmulator.mjs` helper: sign-in + auth state inject; existing `seedCachedStudentProfile()` replaced/duplicate.
5. CI command: `firebase emulators:exec --only auth,firestore --project demo-abhyasos -- npm run test:e2e`.
6. Lines 537 aur 570 ke `test.fixme` → `test`; hermetic `routeEdgeContent(page)` rahe.

**Exit criteria:** `npm run test:e2e` green, `fixme=0`; production auth config unchanged; secret scan clean.

---

## Phase 10G — Release rehearsal (P0, ~0.5 day)

Final gate order:

```bash
npm run lint
npm run build
npm run sync:android --check
npm run security:check
npm run test:portal
npm run verify          # after 10A fix
npm run verify:content -- --live
npm run test:e2e        # CI / emulator ke saath
# GitHub Actions: Security & Asset Parity + Lint & Signed Release APK + Publish Release
```

Commit granularity: ek gap = ek commit. Rollback: har gap apne files tak isolated rahe; content-data changes `sync-and-manifest` se reversible.

---

## Inputs needed from owner

1. BSEB Class 11 **Hindi** + **English** official book chapter list / PDF links (G2).
2. CBSE Class 11 **Urdu Elective 003** syllabus + rationalised in-book chapter list (G3).
3. Final decision: R2 canonical content (recommended) ya full source restore (G1).
4. Emulator project id / CI approval for `firebase emulators:exec` (G5).

## Explicit non-goals

- 164 MB `notes_data` ko wapas APK me bundled karna.
- Urdu chapters ya PDF codes ka guess banana.
- Production auth bypass / hard-coded test tokens.
- OTA signing ya `ota_manifest.json` ko dobara zinda karna (B5b decision maintained).
