# AbhyasOS Content Enrichment Plan — Master Hub (v2)

**Layout Version:** `2.0.0` (`apps/php/data/`) | **Last Audited:** 2026-12-30
**Format:** Split into **11 Google AI Studio-ready small parts** under [`docs/enrichment-parts/`](enrichment-parts/) so each upload fits cleanly in context with **zero truncation, zero schema drift, and zero lost details**.

---

## 1. 5-Step Google AI Studio Quick Start

1. **Set System Instruction:** Open [`00-master-prompt-and-schema.md`](enrichment-parts/00-master-prompt-and-schema.md) and paste Section 1 into Google AI Studio **System Instructions**.
2. **Upload Context (3 small files max):** Attach `00-master-prompt-and-schema.md` + **1 part file** (`01`–`09`) + **1 target JSON file** (e.g., `apps/php/data/notes_data/boards/bseb/class9/biology/ch01.json` or a 2-chapter slice from `by_exam/`).
3. **Paste Batch Prompt:** Copy Prompt `(a)` (board chapter), `(b)` (PYQ/model paper), or `(c)` (`by_exam/` exam note + revision sheet) from `00-master-prompt-and-schema.md`.
4. **Save Valid JSON Back:** Replace the target file with the returned UTF-8 JSON (keep `id`, `unitId`, `board`, `tags`, `topicId`, `subTopicId`, `topicCode` intact; never fabricate PDF URLs).
5. **Validate & Sync:** Run `python3 apps/php/scripts/validate_data.py` and the checks in [`10-validation-and-sync-checklist.md`](enrichment-parts/10-validation-and-sync-checklist.md).

---

## 2. Practical Google AI Studio Tips

- **1 chapter per response** for Tier 3/4 deep notes (≥15k HI / ≥12k EN) to prevent mid-JSON truncation.
- **JSON-only mode:** Enable JSON output (or keep the strict "Return ONLY valid UTF-8 JSON" rule) and double-check trailing commas / escaped `\"` / LaTeX `\\frac`.
- **Safe mid-JSON resume:** If generation stops mid-object, reply: `Continue EXACTLY from the last character emitted without repeating any prior text. Close all open strings, arrays, and objects validly.` Verify with `python3 -m json.tool <file> > /dev/null`.
- **Recommended batch sizes:**
  - Board Tier 3/4 STEM/SST: **1 ch/turn** (2 ch/session)
  - Board Tier 2 Languages / Class 6–8: **1 ch/turn** (2–3 ch/session)
  - PYQ / NEET / JEE / Practice Bank: **10–20 Qs/turn**
  - `by_exam/` notes + revision sheet: **2 ch/turn** (note: sync back into `competitive_exams.json` before running `build_indices.py --apply`!)
- **Skip completed chapters:** 175 board chapters (Class 10 core + Class 12 STEM) already exceed targets with **0 templates** — skip lists live inside Parts `04` and `05`.

---

## 3. Enrichment Parts Table

| Part | File | Scope | Recommended Batch | Status |
|------|------|-------|-------------------|--------|
| **00** | [`00-master-prompt-and-schema.md`](enrichment-parts/00-master-prompt-and-schema.md) | System Instruction, v2 JSON schema, **25 canonical tags**, depth tiers, banned template regexes, 3 batch prompt templates | Always attach | `[x]` Ready |
| **01** | [`01-quick-wins-p1.md`](enrichment-parts/01-quick-wins-p1.md) | Top 10 Quick Wins (107 ch, 1,702 template MCQs) — start here! | 2 ch/session (1/turn) | `[ ]` Pending |
| **02** | [`02-classes-6-to-8-languages.md`](enrichment-parts/02-classes-6-to-8-languages.md) | BSEB Classes 6–8 Hindi, English, Sanskrit, Urdu (12 dirs, 173 ch) | 3 ch/session (1/turn) | `[ ]` Pending |
| **03** | [`03-classes-6-to-8-stem-and-sst.md`](enrichment-parts/03-classes-6-to-8-stem-and-sst.md) | BSEB Classes 6–8 Bio, Chem, Phy, Math, SST incl. **Class 7 SST 25 ch** (15 dirs, 152 ch) | 2–3 ch/session | `[ ]` Pending |
| **04** | [`04-class-9-and-10-remaining.md`](enrichment-parts/04-class-9-and-10-remaining.md) | Class 9 all subjects (118 ch) + Class 10 languages (54 ch) + Class 10 core skip list (64 ch ✅) | 2 ch/session (1/turn) | `[ ]` Pending |
| **05** | [`05-class-11-and-12-remaining.md`](enrichment-parts/05-class-11-and-12-remaining.md) | Class 11 BSEB/CBSE/shared STEM (218 ch) + Class 12 non-STEM/lang (164 ch) + Class 12 STEM skip list (111 ch ✅) | 2 ch/session (1/turn) | `[ ]` Pending |
| **06** | [`06-neet-jee-and-pyq-banks.md`](enrichment-parts/06-neet-jee-and-pyq-banks.md) | NEET (92), JEE (84), Practice Bank (79), Model Papers (30), Under-10/JNVST, Olympiad/NTSE, `exam_track_packs.json` | 10–20 Qs/turn | `[ ]` Pending |
| **07** | [`07-under10-exams-sainik-jnvst-rms.md`](enrichment-parts/07-under10-exams-sainik-jnvst-rms.md) | 12 exams: `jnvst`, `sainik` (6/9 + full topic tables), `simutala` (6/9), `rms` (6/9), `rimc`, `emrs`, `kvs`, `ntse`, `olympiad` | 2 ch/turn + rev sheet | `[ ]` Pending |
| **08** | [`08-amu-jmi-islamic-madarsa.md`](enrichment-parts/08-amu-jmi-islamic-madarsa.md) | 11 exams: `amu` (6/9/11), `jmi` (6/9/11), `islamic` (full 8×4 topic tables), `madarsa-{munshi,maulvi,alim,kamil}` | 2 ch/turn + rev sheet | `[ ]` Pending |
| **09** | [`09-icse-isc-boards.md`](enrichment-parts/09-icse-isc-boards.md) | 3 CISCE exams: `icse-class10`, `isc-class11`, `isc-class12` (`mappingStatus: "needs-source"` safe) | 1–2 ch/turn + rev sheet | `[ ]` Pending |
| **10** | [`10-validation-and-sync-checklist.md`](enrichment-parts/10-validation-and-sync-checklist.md) | Post-paste CLI commands, `revision_data/` rebuild, `competitive_exams.json` warning, 26-timer registry, cleanup items | After every wave | `[ ]` Ongoing |

---

## 4. Live v2 Audit Baseline (Concise Snapshot)

- **Files & Aliases:** **2,559/2,559** valid JSON (`parseErrors=0`, 252.6 MB); 39 prefix + 44 file aliases in `_meta/path_aliases.json`.
- **Questions Indexed:** **89,813** total (`chapter_notes`: 23,397; `competitive_bank`: 39,789; `practice_bank`: 14,853; `model_papers`: 9,860; `under10_jnvst`: 1,835; `olympiad_ntse`: 79).
- **Tags & Taxonomy:** **100.0%** coverage on `topicId`, `subTopicId`, `topicCode`, `marks`, `difficulty`, `layer`, `tags` (25 canonical tags, 19 active, 0 dup IDs).
- **Open `year` Gaps:** `practice_bank` 79.9%, `chapter_notes.mcqs` & `competitive_bank` 93.7%, `longQuestions` 96.7%, `shortQuestions` 97.7%.
- **Board Chapters (`notes_data/boards/`):** **1,054** total — **175 at target (0 templates)** | **879 below target** (10,506 template MCQs, 2,376 template SQs, 712 template LQs).
- **Revision Extracts (`revision_data/`):** 1,054/1,054 generated (15.7 MB vs 78.5 MB, 0.20× ratio) — regenerate after note edits.
- **26 Competitive/Entrance/Board Exams (`by_exam/`):** **26/26** split JSONs (12.22 MB) + **26/26** active 2027 timers; 1,288 notes (~650 HI / ~690 EN chars vs 6k–12k targets), 163 PYQ sets (6,520 MCQs, 0 templates), 163 test sets (4,890 MCQs, 0 templates), 163 starter revision sheets (2 pts + 2 formulas).
- **Safety Flags:** Keep `mappingStatus: "needs-source"` on `official_ebooks.json` (`hindibseb11`, `englishbseb11`) and CISCE ICSE/ISC links; deduplicate `track-phy-board-class12` in `exam_track_packs.json`; align `rms` classes (`[6]` vs `[6, 9]`).

---

## 5. PHP & Android Integration Summary (Implemented)

The `/exams` web hub, v2 API endpoints, and native Android integration are already wired in the repo:

- **PHP Backend & UI (`apps/php/`):**
  - [`src/Controllers/ExamsController.php`](../apps/php/src/Controllers/ExamsController.php) — `/api/exams`, `/api/exams/{id}`, `/api/exams/{id}/chapter`, `/api/countdowns`, `/api/revision*`, `/api/pyq/under10*`, `/api/meta/tags`
  - [`src/Support/NotesRepository.php`](../apps/php/src/Support/NotesRepository.php) & [`src/Controllers/PageController.php`](../apps/php/src/Controllers/PageController.php) & [`public/index.php`](../apps/php/public/index.php) — `/exams` route & v2 data helpers
  - [`views/exams.php`](../apps/php/views/exams.php) & [`public/assets/js/exams.js`](../apps/php/public/assets/js/exams.js) — unified exams hub & live countdown UI
- **Android Native (`apps/android/app/src/main/java/com.abhyasos.prep/`):**
  - [`NotesRepository.kt`](../apps/android/app/src/main/java/com.abhyasos.prep/NotesRepository.kt) — v2 API caching & offline fallback
  - [`CompetitiveExamsActivity.kt`](../apps/android/app/src/main/java/com.abhyasos.prep/CompetitiveExamsActivity.kt) — native 26-exam browser, reader, PYQ/test & revision viewer
  - [`main/MainActivityNavDrawer.kt`](../apps/android/app/src/main/java/com.abhyasos.prep/main/MainActivityNavDrawer.kt) & [`main/MainActivityWebView.kt`](../apps/android/app/src/main/java/com.abhyasos.prep/main/MainActivityWebView.kt) — drawer entry & HTTPS allowlist
  - [`ExamCountdownWidgetProvider.kt`](../apps/android/app/src/main/java/com.abhyasos.prep/ExamCountdownWidgetProvider.kt) — synced 2027 countdown widget
