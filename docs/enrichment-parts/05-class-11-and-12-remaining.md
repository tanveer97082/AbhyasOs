# Part 05 — Class 11 (BSEB + CBSE) & Class 12 Non-STEM/Languages

**Attach with:** `00-master-prompt-and-schema.md` + **1 target `chXX.json`**.
**Scope:** Class 11 (218 ch, 13 rows) + Class 12 below-target non-STEM & languages (164 ch, 9 rows) = **382 chapters**.
**Shared Class 11 STEM Rule:** `physicscb11`, `chemistrycb11`, `mathematicscb11`, and `biologycb11` **share identical chapter JSON files** under `apps/php/data/notes_data/boards/bseb/class11/` — enrich them **once**, and both BSEB & CBSE benefit! CBSE Class 11 **languages** live separately under `boards/cbse/class11/`.
**Overlap note:** `BSEB Class 11 History` and `Political Science` also appear in [01-quick-wins-p1.md](01-quick-wins-p1.md).

---

## 1. Class 11 Below-Target Table (BSEB + CBSE — 218 Chapters)

| Board | Subject | Exact v2 Path | Ch | Avg HI | Avg EN | Template MCQs | Template SQs | Template LQs | Target HI / EN | Gap (HI / EN) | Priority |
|-------|---------|---------------|----|--------|--------|---------------|--------------|--------------|----------------|---------------|----------|
| CBSE | Hindi | `cbse/class11/hindi/` | 20 | 3,118 | 3,434 | 240 | 60 | 20 | 12,000+ / 10,000+ | +8,882 / +6,566 | P3 |
| CBSE | English | `cbse/class11/english/` | 17 | 3,117 | 3,257 | 0 | 51 | 0 | 12,000+ / 10,000+ | +8,883 / +6,743 | P3 |
| CBSE | Urdu | `cbse/class11/urdu/` | 18 | 2,749 | 3,307 | 0 | 54 | 0 | 12,000+ / 8,000+ | +9,251 / +4,693 | P3 |
| BSEB | Hindi | `bseb/class11/hindi/` | 27 | 2,683 | 3,020 | 324 | 81 | 27 | 12,000+ / 8,000+ | +9,317 / +4,980 | P3 |
| BSEB | English | `bseb/class11/english/` | 32 | 3,464 | 3,656 | 0 | 96 | 0 | 12,000+ / 8,000+ | +8,536 / +4,344 | P3 |
| BSEB | Urdu | `bseb/class11/urdu/` | 12 | 2,656 | 3,022 | 0 | 36 | 0 | 12,000+ / 8,000+ | +9,344 / +4,978 | P3 |
| BSEB* | Chemistry | `bseb/class11/chemistry/` | 9 | 3,250 | 3,412 | 126 | 27 | 9 | 12,000+ / 10,000+ | +8,750 / +6,588 | P3 |
| BSEB* | Physics | `bseb/class11/physics/` | 14 | 3,030 | 3,263 | 196 | 42 | 14 | 12,000+ / 10,000+ | +8,970 / +6,737 | P3 |
| BSEB* | Mathematics | `bseb/class11/mathematics/` | 14 | 2,799 | 2,992 | 196 | 42 | 14 | 12,000+ / 10,000+ | +9,201 / +7,008 | P3 |
| BSEB* | Biology | `bseb/class11/biology/` | 19 | 3,557 | 3,715 | 266 | 57 | 19 | 12,000+ / 10,000+ | +8,443 / +6,285 | P3 |
| BSEB | Economics | `bseb/class11/economics/` | 11 | 2,787 | 3,114 | 176 | 33 | 11 | 12,000+ / 10,000+ | +9,213 / +6,886 | P3 |
| BSEB | History | `bseb/class11/history/` | 8 | 3,941 | 4,272 | 128 | 24 | 8 | 15,000+ / 12,000+ | +11,059 / +7,728 | P3 ⭐ |
| BSEB | Political Science | `bseb/class11/politicalscience/` | 17 | 3,931 | 4,271 | 272 | 51 | 17 | 15,000+ / 12,000+ | +11,069 / +7,729 | P3 ⭐ |
| **Total** | **13 rows** | — | **218** | — | — | **1,924** | **654** | **139** | — | — | — |

*\*Shared with CBSE Class 11 STEM (`physicscb11`, `chemistrycb11`, `mathematicscb11`, `biologycb11`).*

> **Notice `official_ebooks.json`:** `hindibseb11` and `englishbseb11` are currently flagged `mappingStatus: "needs-source"` — keep PDF URLs empty until verified.

---

## 2. Class 12 Below-Target Table (Non-STEM & Languages — 164 Chapters)

| Board | Subject | Exact v2 Path | Ch | Avg HI | Avg EN | Template MCQs | Template SQs | Template LQs | Target HI / EN | Gap (HI / EN) | Priority |
|-------|---------|---------------|----|--------|--------|---------------|--------------|--------------|----------------|---------------|----------|
| BSEB | Economics | `bseb/class12/economics/` | 10 | 3,053 | 3,062 | 160 | 30 | 10 | 12,000+ / 10,000+ | +8,947 / +6,938 | P3 |
| BSEB | History | `bseb/class12/history/` | 12 | 4,204 | 4,206 | 192 | 36 | 12 | 15,000+ / 12,000+ | +10,796 / +7,794 | P3 |
| BSEB | Political Science | `bseb/class12/politicalscience/` | 14 | 4,227 | 4,322 | 224 | 42 | 14 | 15,000+ / 12,000+ | +10,773 / +7,678 | P3 |
| BSEB | English | `bseb/class12/english/` | 31 | 5,217 | 5,500 | 0 | 0 | 0 | 12,000+ / 10,000+ | +6,783 / +4,500 | P3 |
| BSEB | Hindi | `bseb/class12/hindi/` | 31 | 4,616 | 4,355 | 0 | 0 | 0 | 12,000+ / 10,000+ | +7,384 / +5,645 | P3 |
| BSEB | Urdu | `bseb/class12/urdu/` | 22 | 4,487 | 5,111 | 0 | 0 | 0 | 12,000+ / 8,000+ | +7,513 / +2,889 | P3 |
| CBSE | English | `cbse/class12/english/` | 15 | 3,091 | 2,983 | 240 | 45 | 15 | 12,000+ / 10,000+ | +8,909 / +7,017 | P3 |
| CBSE | Hindi | `cbse/class12/hindi/` | 16 | 3,028 | 3,082 | 256 | 48 | 16 | 12,000+ / 10,000+ | +8,972 / +6,918 | P3 |
| CBSE | Urdu | `cbse/class12/urdu/` | 13 | 3,904 | 3,955 | 206 | 39 | 13 | 12,000+ / 8,000+ | +8,096 / +4,045 | P3 |
| **Total** | **9 rows** | — | **164** | — | — | **1,278** | **240** | **98** | — | — | — |

---

## 3. Skip List — Class 12 STEM ALREADY DEEP ENRICHED (✅ 111 Chapters, 0 Templates)

Do **NOT** re-enrich these chapters — they are already at Tier 4 depth with 0 templates:

| Board | Subject | Exact v2 Path | Ch | Avg HI | Avg EN | Status |
|-------|---------|---------------|----|--------|--------|--------|
| BSEB | Biology | `bseb/class12/biology/` | 16 | 42,403 | 43,622 | ✅ Deep Enriched |
| BSEB | Chemistry | `bseb/class12/chemistry/` | 16 | 26,974 | 25,672 | ✅ Deep Enriched |
| BSEB | Mathematics | `bseb/class12/mathematics/` | 13 | 23,373 | 22,201 | ✅ Deep Enriched |
| BSEB | Physics | `bseb/class12/physics/` | 15 | 39,497 | 36,113 | ✅ Deep Enriched |
| CBSE | Biology | `cbse/class12/biology/` | 13 | 46,127 | 47,265 | ✅ Deep Enriched |
| CBSE | Chemistry | `cbse/class12/chemistry/` | 12 | 28,959 | 27,755 | ✅ Deep Enriched |
| CBSE | Mathematics | `cbse/class12/mathematics/` | 13 | 25,597 | 24,492 | ✅ Deep Enriched |
| CBSE | Physics | `cbse/class12/physics/` | 13 | 42,226 | 38,589 | ✅ Deep Enriched |

---

## 4. Big-Gap Reminder (Tackle Last)
Among Class 11 subjects, `BSEB Class 11 Urdu` (~14,322 gap), `BSEB Class 11 Hindi` (~14,297 gap), and `Class 11 Mathematics` (~14,209 gap) have the largest gaps — schedule them after Quick Wins & Class 12 languages.

## 5. High-Level Batch Checklist (2 Chapters / Session, 1 Ch / AI Studio Turn)

### Class 11 Shared STEM (Highest ROI — serves BSEB + CBSE!)
- [ ] `bseb/class11/chemistry/` (`ch01`–`ch09`: 5 batches)
- [ ] `bseb/class11/physics/` (`ch01`–`ch14`: 7 batches)
- [ ] `bseb/class11/mathematics/` (`ch01`–`ch14`: 7 batches)
- [ ] `bseb/class11/biology/` (`ch01`–`ch19`: 10 batches)

### Class 11 Humanities & Languages
- [ ] `bseb/class11/history/` (`ch01`–`ch08` ⭐ Part 01)
- [ ] `bseb/class11/politicalscience/` (`ch01`–`ch17` ⭐ Part 01)
- [ ] `bseb/class11/economics/` (`ch01`–`ch11`: 6 batches)
- [ ] `cbse/class11/hindi/` (`ch01`–`ch20`: 10 batches)
- [ ] `cbse/class11/english/` (`ch01`–`ch17`: 9 batches — 0 template MCQs, replace 51 SQs!)
- [ ] `cbse/class11/urdu/` (`ch01`–`ch18`: 9 batches — 0 template MCQs, replace 54 SQs!)
- [ ] `bseb/class11/hindi/` (`ch01`–`ch27`: 14 batches)
- [ ] `bseb/class11/english/` (`ch01`–`ch32`: 16 batches — 0 template MCQs, replace 96 SQs!)
- [ ] `bseb/class11/urdu/` (`ch01`–`ch12`: 6 batches — 0 template MCQs, replace 36 SQs!)

### Class 12 Non-STEM & Languages
- [ ] `bseb/class12/economics/` (`ch01`–`ch10`: 5 batches)
- [ ] `bseb/class12/history/` (`ch01`–`ch12`: 6 batches)
- [ ] `bseb/class12/politicalscience/` (`ch01`–`ch14`: 7 batches)
- [ ] `bseb/class12/english/` (`ch01`–`ch31`: 16 batches — 0 templates, expand depth only!)
- [ ] `bseb/class12/hindi/` (`ch01`–`ch31`: 16 batches — 0 templates, expand depth only!)
- [ ] `bseb/class12/urdu/` (`ch01`–`ch22`: 11 batches — 0 templates, expand depth only!)
- [ ] `cbse/class12/english/` (`ch01`–`ch15`: 8 batches)
- [ ] `cbse/class12/hindi/` (`ch01`–`ch16`: 8 batches)
- [ ] `cbse/class12/urdu/` (`ch01`–`ch13`: 7 batches)
