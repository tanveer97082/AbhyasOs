# Part 07 — Under-10 & Military/Scholarship Exams (12 Exams)

**Attach with:** `00-master-prompt-and-schema.md` + **1 subject slice** (2–3 chapters/turn) from `apps/php/data/exam_data/exams/by_exam/{examId}.json`.
**Exams Covered (12):** `jnvst`, `sainik`, `sainik-class9`, `simutala`, `simutala-class9`, `rms`, `rms-class9`, `rimc`, `emrs`, `kvs`, `ntse`, `olympiad`.

> **Live Baseline (verified):** All 12 `by_exam/*.json` files have **0 template MCQs** and **0 missing EN/explanation fields** in `pyqSets`/`testSets`.
> **Main Gap:** Chapter `fullNotesHtml`/`fullNotesHtmlEn` currently average **~650 HI / ~690 EN chars** (range 585–715) vs **6k–10k HI / 4k–8k EN** targets (~10×–15× expansion). Each `revisionSheets` entry currently has **2 placeholder points + 2 placeholder formulas** — expand to **10–15 revision points + 8–12 formulas/rules**.
>
> **CRITICAL SYNC WARNING:** `apps/php/scripts/build_indices.py --apply` regenerates `by_exam/*.json` **from** `exam_data/exams/competitive_exams.json`! Sync any edited `by_exam/{examId}.json` back into `competitive_exams.json` before running `build_indices.py --apply` (see [10-validation-and-sync-checklist.md](10-validation-and-sync-checklist.md)).

---

## 1. Exam Configs Registry (12 Exams)

| `examId` | Exam Date | Classes | Tier | Marks / Min | File Size | Live Notes | PYQ / Test / Rev Sets |
|----------|-----------|---------|------|-------------|-----------|------------|-----------------------|
| `jnvst` | 2027-04-15 | 6, 9 | foundation | 100 / 120m | 304 KB | 30 | 4 (160) / 4 (120) / 4 |
| `sainik` | 2027-01-15 | 6 | competitive | 150 / 150m | 365 KB | 38 | 5 (200) / 5 (150) / 5 |
| `sainik-class9` | 2027-01-17 | 9 | competitive | 150 / 150m | 370 KB | 38 | 5 / 5 / 5 |
| `simutala` | 2027-02-20 | 6 | competitive | 100 / 120m | 428 KB | 44 | 6 / 6 / 6 |
| `simutala-class9` | 2027-02-22 | 9 | competitive | 100 / 120m | 434 KB | 44 | 6 (240) / 6 (180) / 6 |
| `rms` | 2027-02-10 | 6, 9* | competitive | 150 / 150m | 427 KB | 44 | 6 (240) / 6 (180) / 6 |
| `rms-class9` | 2027-02-12 | 9 | competitive | 150 / 150m | 434 KB | 44 | 6 (240) / 6 (180) / 6 |
| `rimc` | 2027-03-05 | 8 | competitive | 100 / 120m | 295 KB | 32 | 4 (160) / 4 (120) / 4 |
| `emrs` | 2027-03-20 | 6 | competitive | 100 / 120m | 365 KB | 40 | 5 (200) / 5 (150) / 5 |
| `kvs` | 2027-04-01 | 1, 6, 9 | foundation | 100 / 90m | 267 KB | 26 | 4 (160) / 4 (120) / 4 |
| `ntse` | 2027-11-05 | 10 | competitive | 100 / 120m | 323 KB | 38 | 4 / 4 / 4 |
| `olympiad` | 2027-12-01 | 1–10 | foundation | 50 / 60m | 214 KB | 22 | 3 / 3 / 3 |

*\*Data cleanup flag: `rms` lists `classes: [6]` in `countdown_timers.json` vs `targetClasses: [6, 9]` in `exam_data/exams/index.json`.*

---

## 2. Subject-Level Targets by Exam

### `jnvst` (30 notes)
| Subject (`subjectId`) | Ch | Notes Target HI/EN | Target PYQ / Test MCQs | Rev Pts | Topics/ch |
|-----------------------|----|--------------------|------------------------|---------|-----------|
| Mental Ability (`mental-ability`) | 10 | 8k / 6k | 50 / 30 | 20 | 5 |
| Arithmetic (`arithmetic`) | 8 | 8k / 6k | 40 / 25 | 15 | 5 |
| Language Hindi (`language-hindi`) | 6 | 10k / 8k | 30 / 20 | 10 | 4 |
| Language English (`language-english`) | 6 | 10k / 8k | 30 / 20 | 10 | 4 |

### `sainik` & `sainik-class9` (38 notes each)
| Subject (`subjectId`) | Ch | Notes Target HI/EN | Target PYQ / Test MCQs | Rev Pts | Topics/ch |
|-----------------------|----|--------------------|------------------------|---------|-----------|
| Math (`math`) | 10 | 10k / 8k | 50 / 30 | 15 | 5 |
| English (`english`) | 6 | 10k / 8k | 40 / 25 | 10 | 4 |
| GK (`gk`) | 8 | 8k / 6k | 40 / 25 | 10 | 4 |
| Reasoning (`reasoning`) | 8 | 8k / 6k | 40 / 25 | 15 | 5 |
| Intelligence Test (`intelligence`) | 6 | 8k / 6k | 30 / 20 | 10 | 4 |

### `simutala` & `simutala-class9` (44 notes each)
`math` (10 ch, 10k/8k), `science` (10 ch, 10k/8k), `english` (6 ch, 10k/8k), `hindi` (6 ch, 10k/8k), `reasoning` (6 ch, 8k/6k, rev 15), `gk` (6 ch, 8k/6k). Live PYQ/Test: 40/30 per subject. *(Curr avg on `simutala-class9`: Math 665/718, Sci 672/695, Eng 648/704, Hin 633/692, Reasoning 703/721, GK 631/666.)*

### `rms` & `rms-class9` (44 notes each)
`math` (10 ch, 10k/8k), `english` (6 ch, 10k/8k), `hindi` (6 ch, 10k/8k), `gk` (8 ch, 8k/6k), `reasoning` (8 ch, 8k/6k, rev 15), `intelligence` (6 ch, 8k/6k; curr avg 711/699). Live PYQ/Test: 40/30 per subject.

### `rimc` (32 notes) | `emrs` (40 notes) | `kvs` (26 notes)
- **`rimc`:** `math` (10 ch, 10k/8k), `english` (6 ch, 10k/8k), `gk` (8 ch, 8k/6k), `reasoning` (8 ch, 8k/6k).
- **`emrs`:** `math` (10 ch, 10k/8k), `science` (10 ch, 10k/8k), `english` (6 ch, 10k/8k), `hindi` (6 ch, 10k/8k), `gk` (8 ch, 8k/6k).
- **`kvs`:** `math` (8 ch, 8k/6k), `english` (6 ch, 10k/8k), `hindi` (6 ch, 10k/8k), `gk` (6 ch, 8k/6k).

### `ntse` (38 notes) | `olympiad` (22 notes)
- **`ntse`:** `mental-ability` (10 ch, 8k/6k, 40/25 MCQs), `science` (10 ch, 10k/8k, 40/25), `math` (10 ch, 10k/8k, 40/25), `socialscience` (8 ch, 8k/6k, 30/20).
- **`olympiad`:** `math` (8 ch, 8k/6k, 40/25), `science` (8 ch, 8k/6k, 40/25), `english` (6 ch, 10k/8k, 30/20).

---

## 3. Complete Sainik Topic Breakdowns (Preserved Verbatim)

### 3.1 Sainik Math — 10 Chapters × 5 Topics
| Ch | Topic 1 | Topic 2 | Topic 3 | Topic 4 | Topic 5 | MCQs/ch |
|----|---------|---------|---------|---------|---------|---------|
| 1 | Number System | LCM & HCF | Fractions | Decimals | BODMAS | 5 |
| 2 | Ratio & Proportion | Percentage | Profit-Loss | Simple Interest | Compound Interest | 5 |
| 3 | Time & Work | Pipes & Cisterns | Time & Distance | Boats & Streams | Average | 5 |
| 4 | Area & Perimeter | Volume | Mensuration | Data Interpretation | Simplification | 5 |
| 5 | Approximation | Number Series | Quadratic Equations | Linear Equations | Inequalities | 5 |
| 6 | Probability | Permutation & Combination | Set Theory | Calendar | Clocks | 5 |
| 7 | Unitary Method | Chain Rule | Partnership | Mixture & Alligation | Age Problems | 5 |
| 8 | Speed & Distance | Train Problems | Work-Wages | Discount | Tax | 5 |
| 9 | Algebra | Polynomials | Factorization | Exponents | Roots | 5 |
| 10 | Geometry | Triangles | Circles | Quadrilaterals | Coordinate Geometry | 5 |

### 3.2 Sainik Reasoning — 8 Chapters × 5 Topics
| Ch | Topic 1 | Topic 2 | Topic 3 | Topic 4 | Topic 5 | MCQs/ch |
|----|---------|---------|---------|---------|---------|---------|
| 1 | Series | Analogies | Classification | Coding-Decoding | Blood Relations | 5 |
| 2 | Direction Sense | Ranking | Sitting Arrangement | Puzzle Test | Venn Diagrams | 5 |
| 3 | Mirror & Water Images | Paper Folding | Figure Matrix | Embedded Figures | Counting Figures | 5 |
| 4 | Alphabet Test | Number Ranking | Mathematical Operations | Logical Venn Diagram | Syllogism | 5 |
| 5 | Statement-Conclusion | Statement-Argument | Cause-Effect | Assertion-Reason | Data Sufficiency | 5 |
| 6 | Non-Verbal Series | Analogy | Classification | Mirror Images | Water Images | 5 |
| 7 | Paper Cutting | Dot Situation | Figure Formation | Grouping | Series Completion | 5 |
| 8 | Number Series | Letter Series | Mixed Series | Missing Number | Wrong Number | 5 |

### 3.3 Sainik Intelligence Test — 6 Chapters × 4 Topics
| Ch | Topic 1 | Topic 2 | Topic 3 | Topic 4 | MCQs/ch |
|----|---------|---------|---------|---------|---------|
| 1 | Pattern Completion | Mirror Image | Water Image | Embedded Figure | 5 |
| 2 | Paper Folding | Paper Cutting | Dot Situation | Figure Matrix | 5 |
| 3 | Cubes & Dice | Counting Figures | Figure Formation | Grouping | 5 |
| 4 | Analogy | Classification | Series Completion | Missing Figure | 5 |
| 5 | Spotting Errors | Embedded Figures | Completion of Pattern | Figure Analogy | 5 |
| 6 | Logical Reasoning | Analytical Reasoning | Visual Reasoning | Spatial Reasoning | 5 |

### 3.4 Dedicated Cross-Exam Reasoning Subject
Reasoning is standalone (`reasoning`) in `sainik`, `sainik-class9`, `simutala`, `simutala-class9`, `rms`, `rms-class9`, and `rimc`, and paired with `mental-ability` in `jnvst` and `ntse`:

| Category | Topics | MCQs/topic |
|----------|--------|------------|
| Verbal Reasoning | Series, Analogies, Classification, Coding-Decoding, Blood Relations, Direction Sense, Ranking, Sitting Arrangement, Puzzle, Venn Diagram | 5 each |
| Non-Verbal Reasoning | Mirror Images, Water Images, Paper Folding, Paper Cutting, Figure Matrix, Embedded Figures, Counting Figures, Cubes & Dice | 5 each |
| Logical Reasoning | Syllogism, Statement-Conclusion, Cause-Effect, Assertion-Reason, Data Sufficiency, Logical Sequence | 5 each |
| Mathematical Reasoning | Number Series, Letter Series, Mathematical Operations, Ranking Test, Time Sequence | 5 each |

---

## 4. `by_exam/` Checklist & Batch Prompt

Note object keys: `subjectId`, `chapterId`, `titleHindi`, `titleEnglish`, `fullNotesHtml`, `fullNotesHtmlEn`, `keyPointGroups`, `keyPointGroupsEn`, `definitions`, `importantFacts`, `importantFactsEn`, `mcqs`, `shortQuestions`, `longQuestions`, `ncertTopics`.
Revision sheet keys: `subjectId`, `title`, `titleHi`, `points`, `pointsEn`, `formulas`, `formulasEn`.

- [ ] `jnvst` (30 notes + 4 rev sheets) | [ ] `sainik` (38 + 5) | [ ] `sainik-class9` (38 + 5)
- [ ] `simutala` (44 + 6) | [ ] `simutala-class9` (44 + 6) | [ ] `rms` (44 + 6) | [ ] `rms-class9` (44 + 6)
- [ ] `rimc` (32 + 4) | [ ] `emrs` (40 + 5) | [ ] `kvs` (26 + 4)
- [ ] `ntse` (38 + 4) | [ ] `olympiad` (22 + 3)

**Prompt:** Use Prompt `(c)` from [00-master-prompt-and-schema.md](00-master-prompt-and-schema.md) with 2 chapters per AI Studio turn + the topic table above. For non-verbal/pattern Reasoning & Intelligence notes, include simple labeled inline `<svg>` diagrams (`viewBox`).
