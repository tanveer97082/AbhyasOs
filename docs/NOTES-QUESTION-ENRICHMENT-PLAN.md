# AbhyasOS — Notes & Question Enrichment Plan

Audit date: **2026-12-24** · Audited source: `$TMPDIR/notes-publish` (full 1,185-file R2 staging tree) vs `$TMPDIR/notes-raw` & repo (`bundles/index.json`, `scripts/publish-r2.mjs`, `docs/DATA-OWNERSHIP.md`, `docs/PHASE-10-MISSING-ITEMS.md`).

> [!IMPORTANT]
> **Architecture guardrail (`docs/DATA-OWNERSHIP.md`):** R2 (`/api/content/*`) canonical content store hai; `apps/web/public/notes_data/` core-only (APK seed-shrink) rahega. Enrichment `$TMPDIR`/staging tree me hokar `scripts/publish-r2.mjs` se R2 par publish hoga — 164 MB wapas APK/repo me nahi dalenge.

---

## 1. Baseline Audit (Real Numbers)

### A. Notes Coverage & Depth

| Group | Files | Avg `fullNotesHtml` | Avg `fullNotesHtmlEn` | Missing HTML | Missing Diagram | Missing `expected2027` |
|---|---:|---:|---:|---:|---:|---:|
| `root` Bio / Phys / Chem / Math | 60 | 23.4k – 42.4k chars | 22.2k – 43.6k chars | 0 | 0 | 0 |
| `class12cbse` Bio / Phys / Chem / Math | 51 | 25.6k – 46.1k chars | — | 0 | 0 | 0 |
| `root` English / Hindi / Urdu | **84** | **0** | **0** | **84** | **84** | 0 |
| `class6` – `class12` (all subjects) | **815** | **3.0k – 3.6k chars** | **3.4k – 3.9k chars** | 0 | **815** | **815** |
| `class12cbse` Eng / Hin / Urdu | **44** | **2.7k – 3.6k chars** | — | 0 | **44** | **44** |

- **Dec 24 enrichment status:** `$TMPDIR/notes-publish` me saare **910 class JSONs** (`class6–12` + `class12cbse`) `$TMPDIR/notes-raw` se updated hain (`changed: 910, same: 0`).
- **Repo status (updated Dec 24 pass):** `bundles/index.json` is repo me **`v2026.12.25-3`** (`1,183` files, `188.35 MB`) par synced hai. Tooling (`scripts/audit-content-quality.mjs` + topic-integrity checks, `scripts/normalize-content-schema.mjs`, `scripts/retag-question-topics.mjs`, live SHA-256 `scripts/verify-content-index.mjs --live`, strict `scripts/test-topic-recall-dedup.mjs`) ready aur verified hai. Web/Android/PHP/Portal notes readers ab strict topic-matched questions dikhate hain (zero random/round-robin/score-0 padding). Repo ke `apps/php/data/notes_data/physics/ch01.json` & `ch02.json` me **125/125** Qs accurate NCERT topics par re-tag aur **80** MCQs par `questionType` add ho chuka hai (`invalidTag=0`, `chaptersWithTopicDump=0`, `lowConfSkipped=0`). Remaining live R2 batch ke liye external `$TMPDIR/notes-publish` tree + admin `FIREBASE_ID_TOKEN` required hai:
  1. `node scripts/retag-question-topics.mjs --dir "$TMPDIR/notes-publish" --dry-run --report /tmp/retag-r2.json` (then apply without `--dry-run`)
  2. `node scripts/normalize-content-schema.mjs --dir "$TMPDIR/notes-publish"`
  3. `node scripts/audit-content-quality.mjs --dir "$TMPDIR/notes-publish" --out /tmp/audit-r2-after.json`
  4. `BUNDLE_SOURCE_DIR="$TMPDIR/notes-publish" node scripts/build-bundle-index.mjs` -> `PUBLISH_SOURCE_DIR="$TMPDIR/notes-publish" node scripts/publish-r2.mjs` -> `node scripts/verify-content-index.mjs --live`


### B. Question Quality & Gaps

| Dataset | Scale | Real Issue Found |
|---|---|---|
| **Class Notes MCQs** (`class6–12` + `12cbse`) | 13,870 MCQs | **11,647 / 13,870 (84.0%)** sirf 2 definition-swap templates hain (`"X" से क्या तात्पर्य है?`: 5,857; `कौन-सा पद निम्नलिखित परिभाषा से मेल खाता है?`: 5,790) |
| **Class Notes SQs** | 2,997 SQs | **2,487 / 2,997 (83.0%)** template: `"X" क्या है? संक्षेप में स्पष्ट कीजिए।` |
| **Class Notes LQs** | 1,919 LQs | **496 / 1,919 (25.8%)** template: `"X" अध्याय के मुख्य बिंदुओं/सूत्रों का विस्तृत वर्णन कीजिए।` |
| **Root Class 12 Languages** (`english`, `hindi`, `urdu`) | 84 ch, 175 MCQs | **175 / 175 MCQs** missing `explanation` & `questionEn`; `sq/lq` bhi English-less (95/95 SQ, 85/85 LQ); `root_phys` me minor gap (28 MCQ, 6 SQ, 3 LQ missing English) |
| **`practice_bank`** | 79 files, 12,905 Qs | **15 thin files (<30 Qs):** `biology6–10`, `chemistry6–10`, `physics6–10` (16–24 Qs each). Schema drift: `difficulty` mixes `ncert/easy/vvi/hard` vs `Easy/Medium/Hard`; `source` mixes `vvi/board` vs `Board High-Yield/BSEB PYQ Bank`; **7,789** Qs missing `year` |
| **`neet_jee_bank`** | 12 files, 39,584 Qs | **30,417 (76.8%)** `NCERT line-by-line (all-types bank)` se hain. Exact duplicates nahi (e.g., `jee-chemistry11.json`: 0/3,688 exact dup), par **combinatorial stem repetition** bahut high hai (1,353/3,688 same first 120 chars for Assertion-Reason / Multi-Statement!). Sirf 2,600 real numericals (`Chemistry numericals`). **6,215** missing `year` |
| **`model_papers`** | 30 files, 116 papers (7,250 MCQ, 2,030 SQ, 580 LQ) | **1,012 MCQs** aur **302 SQs** missing English (`questionEn`); `lq` field split (`answer` vs `answerPoints`) |

---

## 2. Target Quality Bar (Definition of "Enriched")

Har enriched chapter aur question bank file ye minimum standards meet karegi:

1. **Notes (`fullNotesHtml` + `fullNotesHtmlEn`):**
   - Priority A (Class 10 & 12 boards): **12k–20k chars/lang**, formulas/equations, 2–4 worked examples, comparison table, common mistakes, `expected2027` weightage block, 1 clean inline SVG diagram (where conceptual/visual).
   - Priority B (Class 9 & 11): **8k–15k chars/lang**, worked examples, key distinctions, exam pointers, diagram for Science/Math/Geo.
   - Priority C (Class 6–8): **5k–10k chars/lang**, crisp examples, everyday analogies, recap box, glossary.
   - Language/literature chapters (`hindi`, `english`, `urdu`, `sanskrit`): author/poet bio, central theme, stanza/prose summary, literary devices, grammar rules, comprehension/writing format (formula-style sections force nahi karenge).
2. **Questions (Chapter + Practice + NEET/JEE):**
   - **Zero template-inversion spam:** har chapter ke MCQs me mix ho: conceptual, application/numerical, assertion-reason, case/source-based, tricky board trap.
   - **Har MCQ:** Hindi + English (`question`/`questionEn`, `options`/`optionsEn`), non-generic `explanation`/`explanationEn`, normalized `difficulty` (`easy` | `medium` | `hard` | `vvi` | `ncert`), `questionType` (`mcq` | `numerical` | `assertion-reason` | `statement` | `case-based`), `topicId`, `source`.
   - **Har SQ/LQ:** chapter-specific board-style prompt + structured marking-scheme `answerPoints`/`answerPointsEn` (normalized — no `answer` vs `answerPoints` split).

---

## 3. Phased Execution Roadmap

```mermaid
flowchart LR
    P0["Phase 0: Lock Dec 24<br/>+ Validator & Baseline"] --> P1["Phase 1: Broken & Stub<br/>Content Fixes"]
    P1 --> P2["Phase 2: De-Template<br/>Class 10 & 12 Qs + Notes"]
    P2 --> P3["Phase 3: Practice Bank<br/>+ Thin File Fill"]
    P3 --> P4["Phase 4: Class 9/11<br/>& Class 6-8 Depth"]
    P4 --> P5["Phase 5: NEET/JEE Real<br/>Numericals & Dedupe Cap"]
    P5 --> P6["Phase 6: Rebuild Index<br/>+ Publish R2 + Verify"]
```

### Phase 0 — Lock Current Work & Build Automated QA Gate *(P0, ~0.5 day)*
1. **Verify & publish Dec 24 enriched batch first** (avoid losing work):
   - Mint fresh `FIREBASE_ID_TOKEN` via `scripts/get-firebase-id-token.mjs`.
   - Re-run `scripts/build-bundle-index.mjs` against `$TMPDIR/notes-publish` so `bundles/index.json` updates from `v2026.12.21-3` → new version cleanly.
   - Dry-run & live publish `$TMPDIR/notes-publish` via `PUBLISH_SOURCE_DIR="$TMPDIR/notes-publish" node scripts/publish-r2.mjs --full`.
2. **Create `scripts/audit-content-quality.mjs`** (read-only gate, runnable on any `PUBLISH_SOURCE_DIR`):
   - Checks schema integrity, empty HTML/EN, missing `explanation`/`questionEn`/`optionsEn`, template-MCQ/SQ/LQ ratio, normalized `difficulty`/`source`, thin bank counts (<30 Qs), exact & stem-prefix duplicate rates.
   - Saves baseline JSON snapshot to compare before/after every batch.
3. **Create `scripts/verify-content-index.mjs`** (aligns with Phase 10B in `docs/PHASE-10-MISSING-ITEMS.md`) to compare `bundles/index.json` SHA-256 against R2 (`--live`).

### Phase 1 — Close Broken/Stub Gaps *(P0, ~1–2 days)*
1. **Root Class 12 BSEB Languages (84 files):**
   - `english/` (31 ch), `hindi/` (31 ch), `urdu/` (22 ch): add rich `fullNotesHtml` + `fullNotesHtmlEn` (bilingual where applicable), `ncertTopics`, summary tables, literary devices / grammar highlights.
   - Fill **175/175 missing MCQ `explanation` + `questionEn`/`optionsEn`**, plus `answerPointsEn` on all SQ/LQ.
   - Expand chapter MCQs from 1.1–3.5/ch → **12–15/ch**.
2. **`root_phys` minor parity fix (15 ch):** fill 28 MCQ, 6 SQ, 3 LQ missing English fields.
3. **`model_papers` bilingual & schema pass (30 files, 116 papers):**
   - Fill **1,012 missing MCQ `questionEn`/`optionsEn`/`explanationEn`** and **302 missing SQ `questionEn`/`answerPointsEn`**.
   - Normalize `longQuestions` so all 580 consistently use `answerPoints`/`answerPointsEn`.
4. **Schema normalization across `practice_bank` & `neet_jee_bank`:**
   - Standardize `difficulty` casing (`Easy/Medium/Hard` → `easy/medium/hard`), normalize `source` labels, backfill explicit `questionType` tag (detected from stem: `assertion-reason`, `statement`, `numerical`, `case-based`, `mcq`).

> [!WARNING]
> **Explicit non-guess rule (`docs/PHASE-10-MISSING-ITEMS.md`):** `hindibseb11` / `englishbseb11` official PDF maps aur CBSE Class 11 **Urdu Elective (003)** rationalised chapter list jab tak verified source na mile, fabricate nahi karenge.

### Phase 2 — De-Template High-Stakes Board Classes: 10 & 12 *(P0, ~3–4 days)*
Priority order: **Class 10 (118 ch)** → **Class 12 BSEB Arts (36 ch)** → **Class 12 CBSE Languages (44 ch)**.
1. **Notes deepening:** upgrade from ~3 KB → **12k–20k chars/lang** with step-by-step derivations/worked numericals (Math/Science), timeline/case tables (SST/History/PolSci/Econ), inline SVG diagrams (target: 100% conceptual chapters), and `expected2027` weightage block.
2. **Replace templated questions (zero loss of chapter IDs):**
   - Replace the 84% definition-swap MCQs with **15–20 real board-style MCQs/ch** (mix of conceptual, calculation, assertion-reason, case-based, diagram-based).
   - Replace the 83% `"X" क्या है?` SQs with **5–6 real 2-mark board questions/ch** (give-reason, differentiate-between, solve-short, map/diagram label).
   - Replace the 25.8% generic LQs with **3–4 structured 5-mark questions/ch** with marking-scheme `answerPoints`.

### Phase 3 — Practice Bank Expansion *(P1, ~1.5–2 days)*
1. **Expand 15 thin files (<30 Qs → 60–80 Qs each):**
   - `physics6–10`, `chemistry6–10`, `biology6–10` (+650–900 high-quality bilingual MCQs with real explanations & varied types).
2. **Fill missing `year`/tag metadata** accurately (do NOT fake PYQ years — tag non-PYQ items as `practice`/`exemplar`/`expected` cleanly so UI PYQ filters remain honest).
3. **Add `questionType` distribution report** per subject so students can filter Numerical / Assertion-Reason / Concept / PYQ separately.

### Phase 4 — Scale Depth to Class 11, 9, and 6–8 *(P1, ~4–6 days, batched)*
- **Wave A — Class 11 Science/Math (`physics`, `chemistry`, `biology`, `mathematics`: 56 ch):** high JEE/NEET foundation value → deepen notes to 10k–16k chars/lang + replace templated MCQs/SQs/LQs + add numericals & SVG diagrams.
- **Wave B — Class 11 Arts & Languages (162 ch):** literature/humanities tailored notes + real comprehension/analysis questions.
- **Wave C — Class 9 (118 ch):** board foundation → 8k–12k chars/lang + de-template Qs + diagrams.
- **Wave D — Class 6–8 (325 ch):** 5k–8k chars/lang, everyday-example explanations, visual tables/diagrams, de-template Qs (Olympiad/NMMS-ready hints optional).

### Phase 5 — NEET/JEE Bank Quality Upgrade *(P1, ~2–3 days)*
Abhi `neet_jee_bank` me quantity huge hai (39,584 Qs), par **76.8%** combinatorial stem templates hain:
1. **Quality-tag & cap repetition:** add `stemClusterId` / `qualityTier` (`core-pyq` | `numerical` | `conceptual` | `drill-generated`) so quiz UI prioritizes high-signal questions instead of showing 5 Assertion-Reason variants of the same line back-to-back.
2. **Physics & Math numerical expansion:** `Chemistry` already has 2,600 level-up numericals; add equivalent **Physics (1,200+)** and **Mathematics (1,200+)** step-by-step solved numericals with units/sign-convention traps + **Biology (800+)** NCERT-diagram/line-exception traps (Hindi + English).
3. **Add `solutionSteps` (optional additive field)** for numericals without breaking existing readers (`explanation` remains full text).

### Phase 6 — Validation, Bundle Index & R2 Rollout *(per wave)*
Har batch ke baad strict release loop (never batch everything blindly):
1. `node scripts/audit-content-quality.mjs --dir "$TMPDIR/notes-publish" --fail-on-regression`
2. App-level checks: `npm run lint`, `node scripts/test-math-sanitizer.mjs`, `node scripts/test-topic-recall-dedup.mjs`, `npm run security:check` (no XSS in newly added `fullNotesHtml` / inline SVG!).
3. Rebuild `bundles/index.json` + bump version (e.g. `v2026.12.25-1`), inspect changed-file count and byte delta.
4. Publish **changed subset only** (`--only` / `--file`) + updated `bundles/index.json` to R2 via `scripts/publish-r2.mjs`.
5. Run `node scripts/verify-content-index.mjs --live` → expect `missing=0 stale=0`.
6. Browser smoke test (web + portal) on 2–3 sampled chapters per wave (Hindi + English toggle, KaTeX/math rendering, SVG light/dark theme contrast, quiz scoring & explanation panel).

---

## 4. Safety & Consistency Rules

- **Backward-compatible schema:** existing keys (`id`, `mcqs`, `shortQuestions`, `longQuestions`, `fullNotesHtml`, `fullNotesHtmlEn`, `answerPoints`, `options`, `correctIndex`) never rename or remove. New keys (`questionType`, `qualityTier`, `stemClusterId`, `solutionSteps`) strictly additive & optional.
- **No fabricated citations/PYQs:** never invent fake exam years (`BSEB 2023`, `NEET 2021`) unless verified from actual PYQ source; use `source: "ncert" | "ncert-exemplar" | "vvi" | "practice"`.
- **XSS/SVG safety:** inline SVGs/HTML must pass sanitizer (no `<script>`, no `on*` handlers, no external `href`/fonts); use theme CSS variables or neutral colors legible in both light & dark mode.
- **Clean rollback:** keep pristine snapshot (`$TMPDIR/notes-raw` / dated backup) before every wave; publish in isolated waves (`class10`, `root-lang`, `practice_bank`, etc.).

---

## 5. Recommended First Sprint (Next 2–3 Sessions)

1. **Publish pending Dec 24 batch** (after fresh admin token) + lock `bundles/index.json` into git.
2. **Build `scripts/audit-content-quality.mjs`** to measure every batch objectively.
3. **Execute Phase 1** (`root` English/Hindi/Urdu 84 files + `root_phys` 28 Qs + `model_papers` EN gap + schema normalization).
4. **Pilot Phase 2** on **Class 10 Science + Math (30 chapters)** as the quality template before scaling to all 859 chapters.

---

## Open Decisions Before Starting

1. **Scope order:** Pehle **Dec 24 R2 publish + Phase 1 (root languages & `model_papers`)** se start karein, ya seedha **Class 10/12 de-template + deepening** pilot?
2. **NEET/JEE strategy:** Repeated combinatorial Assertion-Reason/Multi-Statement questions ko **soft-demote** (`qualityTier: "drill-generated"`, count preserved) karein ya **hard-prune** (chhota par cleaner bundle)?
3. **Source of truth for enriched files:** Enriched JSONs ko sirf **R2 + `bundles/index.json`** par rakhein (recommended, APK small) ya alag git branch/backup archive me bhi version karein?
4. **Class 11 missing verified sources** (`hindibseb11`, `englishbseb11`, CBSE `Urdu Elective 003`): kya inke official PDF/chapter lists available hain?
