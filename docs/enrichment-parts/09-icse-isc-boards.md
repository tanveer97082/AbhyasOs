# Part 09 — ICSE & ISC Board Exams (3 Exams — CISCE Curriculum)

**Attach with:** `00-master-prompt-and-schema.md` + **1 subject slice** (1–2 chapters/turn) from `apps/php/data/exam_data/exams/by_exam/{examId}.json`.
**Exams Covered (3):** `icse-class10`, `isc-class11`, `isc-class12`.

> [!WARNING]
> **CISCE SAFETY RULE (`mappingStatus: "needs-source"`):**
> ICSE & ISC follow the **CISCE curriculum (NOT NCERT)**.
> - Keep all `officialPdfUrl` / PDF link fields **empty (`""`)** with `"mappingStatus": "needs-source"` until verified directly from `cisce.org`.
> - **NEVER fabricate CISCE PDF URLs** or copy NCERT textbook links blindly into ICSE/ISC records.
>
> **CRITICAL SYNC WARNING:** `build_indices.py --apply` overwrites `by_exam/*.json` from `competitive_exams.json`! Sync edits back into `competitive_exams.json` before running `build_indices.py --apply`.

---

## 1. Exam Configs Registry (3 Exams)

| `examId` | Exam Date | Class | Tier | Marks / Min | File (`apps/php/data/exam_data/exams/`) | Size | Live Notes | PYQ / Test / Rev Sets |
|----------|-----------|-------|------|-------------|-----------------------------------------|------|------------|-----------------------|
| `icse-class10` | 2027-02-15 | 10 | board | 100 / 120m | `by_exam/icse-class10.json` | 862 KB | 78 | 11 / 11 / 11 |
| `isc-class11` | 2027-02-20 | 11 | board | 100 / 120m | `by_exam/isc-class11.json` | 822 KB | 94 | 9 / 9 / 9 |
| `isc-class12` | 2027-02-22 | 12 | board | 100 / 120m | `by_exam/isc-class12.json` | 822 KB | 94 | 9 / 9 / 9 |

*(Live note baseline: ~650 HI / ~690 EN chars vs 10k–12k HI / 8k–10k EN targets. Starter revision sheets: 2 points + 2 formulas each. PYQ/test MCQs already have 0 templates & full EN/explanations.)*

---

## 2. ICSE Class 10 — 11 Subjects (`icse-class10`, 78 Chapters)

| Subject | Ch | Notes Target HI / EN | Target PYQ / Test MCQs | Target Rev Pts | Topics/ch |
|---------|----|----------------------|------------------------|----------------|-----------|
| English Language | 8 | 10k / 8k | 40 / 25 | 15 | 4 |
| English Literature | 6 | 10k / 8k | 30 / 20 | 10 | 4 |
| Hindi | 6 | 10k / 8k | 30 / 20 | 10 | 4 |
| Math | 10 | 12k / 10k | 50 / 30 | 15 | 5 |
| Physics | 8 | 12k / 10k | 40 / 25 | 15 | 4 |
| Chemistry | 8 | 12k / 10k | 40 / 25 | 15 | 4 |
| Biology | 8 | 12k / 10k | 40 / 25 | 15 | 4 |
| History | 6 | 10k / 8k | 30 / 20 | 10 | 4 |
| Geography | 6 | 10k / 8k | 30 / 20 | 10 | 4 |
| Economics | 6 | 10k / 8k | 30 / 20 | 10 | 4 |
| Computer Applications | 6 | 10k / 8k | 30 / 20 | 10 | 4 |

---

## 3. ISC Class 11 & Class 12 — 9 Subjects Each (`isc-class11`, `isc-class12`, 94 Chapters Each)

| Subject | Ch | Notes Target HI / EN | Focus |
|---------|----|----------------------|-------|
| Math | 12 | 12k / 10k (Tier 3) | Derivations, worked numericals, KaTeX-safe steps |
| Physics | 12 | 12k / 10k (Tier 3) | Formulas, derivations, inline `<svg>` diagrams |
| Chemistry | 12 | 12k / 10k (Tier 3) | Balanced equations, mechanisms, numericals |
| Biology | 12 | 12k / 10k (Tier 3) | Labeled `<svg>` diagrams, comparative tables |
| English Language | 10 | 10k / 8k | Composition, comprehension, grammar rules |
| English Literature | 8 | 10k / 8k | Prose/poetry/drama analysis, themes, quotes |
| Hindi | 8 | 10k / 8k | Summary, vyakhya, grammar, exam pointers |
| Economics | 10 | 10k / 8k | Graphs/tables, definitions, numerical examples |
| Computer Science | 10 | 10k / 8k | Java/Boolean logic/data structures with `<code>` blocks |

---

## 4. Checklist & Batch Prompt

### Checklist (1–2 chapters/turn for Tier 3 12k/10k depth)
- [ ] `icse-class10`: 11 subjects (78 notes + 11 revision sheets)
  - [ ] Core STEM: Math (10), Physics (8), Chemistry (8), Biology (8)
  - [ ] Languages & Humanities: Eng Lang (8), Eng Lit (6), Hindi (6), History (6), Geography (6), Economics (6), Computer Applications (6)
- [ ] `isc-class11`: 9 subjects (94 notes + 9 revision sheets)
  - [ ] Core STEM: Math (12), Physics (12), Chemistry (12), Biology (12)
  - [ ] Remaining: Eng Lang (10), Eng Lit (8), Hindi (8), Economics (10), Computer Science (10)
- [ ] `isc-class12`: 9 subjects (94 notes + 9 revision sheets)
  - [ ] Core STEM: Math (12), Physics (12), Chemistry (12), Biology (12)
  - [ ] Remaining: Eng Lang (10), Eng Lit (8), Hindi (8), Economics (10), Computer Science (10)
- [ ] Official CISCE URLs verified from `cisce.org` **OR** explicitly retained as `mappingStatus: "needs-source"`.

### Copy-Paste Add-on for Prompt `(c)` in Part 00
```text
CISCE / ICSE / ISC mode: Align strictly with CISCE syllabus depth (NOT NCERT-only shortcuts). Keep officialPdfUrl empty ("") and "mappingStatus": "needs-source" — NEVER fabricate cisce.org URLs. For Computer Applications/Science include clean <code> snippets; for Math/Physics/Chemistry/Biology include derivations, balanced equations, and labeled inline <svg> diagrams.
```
