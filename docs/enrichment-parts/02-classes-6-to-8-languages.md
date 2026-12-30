# Part 02 — Classes 6 to 8 Languages (Hindi, English, Sanskrit, Urdu)

**Attach with:** `00-master-prompt-and-schema.md` + **1 target `chXX.json`** (3 chapters per work session; 1 response per chapter for Tier 2 completeness).
**Scope:** 12 subject directories | **173 chapters** | BSEB Phase A (P1).
**Depth Target:** Tier 2 — `fullNotesHtml` ≥12,000 HI chars, `fullNotesHtmlEn` ≥8,000 EN chars.

> **Language-subject guidelines:**
> - **Hindi/English:** Full chapter summary + character/theme analysis + vocabulary/idioms + solved grammar examples + exam pointers.
> - **Sanskrit:** Preserve Devanagari shlokas/sutras + word-by-word *padachchheda*/*anvaya* + Hindi & English translations + sandhi/vibhakti notes.
> - **Urdu:** Preserve authentic Nastaliq Urdu script in chapter content/questions alongside clear Hindi & English translations (do NOT emit `مختصر وضاحت کریں`).

---

## 1. Live Audit Table (`apps/php/data/notes_data/boards/bseb/`)

| Class | Subject | Exact v2 Path | Ch | Avg HI | Avg EN | Template MCQs | Template SQs | Template LQs | Target HI / EN | Gap (HI / EN) | Priority |
|-------|---------|---------------|----|--------|--------|---------------|--------------|--------------|----------------|---------------|----------|
| 6 | Hindi | `bseb/class6/hindi/` | 18 | 2,725 | 3,084 | 252 | 54 | 18 | 12,000+ / 8,000+ | +9,275 / +4,916 | P1 |
| 6 | English | `bseb/class6/english/` | 17 | 2,737 | 3,123 | 238 | 51 | 17 | 12,000+ / 8,000+ | +9,263 / +4,877 | P1 |
| 6 | Sanskrit | `bseb/class6/sanskrit/` | 15 | 3,202 | 3,480 | 240 | 45 | 15 | 12,000+ / 8,000+ | +8,798 / +4,520 | P1 |
| 6 | Urdu | `bseb/class6/urdu/` | 10 | 2,949 | 3,558 | 140 | 30 | 10 | 12,000+ / 8,000+ | +9,051 / +4,442 | P1 |
| 7 | Hindi | `bseb/class7/hindi/` | 16 | 3,295 | 3,568 | 224 | 48 | 16 | 12,000+ / 8,000+ | +8,705 / +4,432 | P1 |
| 7 | English | `bseb/class7/english/` | 18 | 2,826 | 3,118 | 252 | 54 | 18 | 12,000+ / 8,000+ | +9,174 / +4,882 | P1 |
| 7 | Sanskrit | `bseb/class7/sanskrit/` | 12 | 2,484 | 2,811 | 192 | 36 | 12 | 12,000+ / 8,000+ | +9,516 / +5,189 | P1 |
| 7 | Urdu | `bseb/class7/urdu/` | 10 | 3,000 | 3,669 | 140 | 30 | 10 | 12,000+ / 8,000+ | +9,000 / +4,331 | P1 |
| 8 | Hindi | `bseb/class8/hindi/` | 17 | 3,029 | 3,314 | 238 | 51 | 17 | 12,000+ / 8,000+ | +8,971 / +4,686 | P1 |
| 8 | English | `bseb/class8/english/` | 18 | 3,308 | 3,628 | 252 | 54 | 18 | 12,000+ / 8,000+ | +8,692 / +4,372 | P1 |
| 8 | Sanskrit | `bseb/class8/sanskrit/` | 12 | 3,203 | 3,579 | 192 | 36 | 12 | 12,000+ / 8,000+ | +8,797 / +4,421 | P1 |
| 8 | Urdu | `bseb/class8/urdu/` | 10 | 3,412 | 4,005 | 140 | 30 | 10 | 12,000+ / 8,000+ | +8,588 / +3,995 | P1 |
| **Total** | **12 dirs** | — | **173** | — | — | **2,500** | **519** | **173** | — | — | — |

> **Big-gap note:** `Class 7 Sanskrit` (~14,705 combined gap), `Class 6 Hindi` (~14,191), and `Class 6 English` (~14,140) are among the largest gaps in the entire repo — tackle after Part 01 Quick Wins if prioritizing fastest coverage.

---

## 2. Recommended 3-Chapter Batch Checklist

### Class 6 Hindi (`bseb/class6/hindi/`, `ch01`–`ch18`)
- [ ] Batch 1: `ch01`, `ch02`, `ch03`
- [ ] Batch 2: `ch04`, `ch05`, `ch06`
- [ ] Batch 3: `ch07`, `ch08`, `ch09`
- [ ] Batch 4: `ch10`, `ch11`, `ch12`
- [ ] Batch 5: `ch13`, `ch14`, `ch15`
- [ ] Batch 6: `ch16`, `ch17`, `ch18`

### Class 6 English (`bseb/class6/english/`, `ch01`–`ch17`)
- [ ] Batch 1: `ch01`, `ch02`, `ch03`
- [ ] Batch 2: `ch04`, `ch05`, `ch06`
- [ ] Batch 3: `ch07`, `ch08`, `ch09`
- [ ] Batch 4: `ch10`, `ch11`, `ch12`
- [ ] Batch 5: `ch13`, `ch14`, `ch15`
- [ ] Batch 6: `ch16`, `ch17`

### Class 6 Sanskrit (`bseb/class6/sanskrit/`, `ch01`–`ch15`)
- [ ] Batch 1: `ch01`, `ch02`, `ch03`
- [ ] Batch 2: `ch04`, `ch05`, `ch06`
- [ ] Batch 3: `ch07`, `ch08`, `ch09`
- [ ] Batch 4: `ch10`, `ch11`, `ch12`
- [ ] Batch 5: `ch13`, `ch14`, `ch15`

### Class 6 Urdu (`bseb/class6/urdu/`, `ch01`–`ch10`)
- [ ] Batch 1: `ch01`, `ch02`, `ch03`
- [ ] Batch 2: `ch04`, `ch05`, `ch06`
- [ ] Batch 3: `ch07`, `ch08`, `ch09`
- [ ] Batch 4: `ch10`

### Class 7 Hindi (`bseb/class7/hindi/`, `ch01`–`ch16`)
- [ ] Batch 1: `ch01`, `ch02`, `ch03`
- [ ] Batch 2: `ch04`, `ch05`, `ch06`
- [ ] Batch 3: `ch07`, `ch08`, `ch09`
- [ ] Batch 4: `ch10`, `ch11`, `ch12`
- [ ] Batch 5: `ch13`, `ch14`, `ch15`
- [ ] Batch 6: `ch16`

### Class 7 English (`bseb/class7/english/`, `ch01`–`ch18`)
- [ ] Batch 1: `ch01`, `ch02`, `ch03`
- [ ] Batch 2: `ch04`, `ch05`, `ch06`
- [ ] Batch 3: `ch07`, `ch08`, `ch09`
- [ ] Batch 4: `ch10`, `ch11`, `ch12`
- [ ] Batch 5: `ch13`, `ch14`, `ch15`
- [ ] Batch 6: `ch16`, `ch17`, `ch18`

### Class 7 Sanskrit (`bseb/class7/sanskrit/`, `ch01`–`ch12`)
- [ ] Batch 1: `ch01`, `ch02`, `ch03`
- [ ] Batch 2: `ch04`, `ch05`, `ch06`
- [ ] Batch 3: `ch07`, `ch08`, `ch09`
- [ ] Batch 4: `ch10`, `ch11`, `ch12`

### Class 7 Urdu (`bseb/class7/urdu/`, `ch01`–`ch10`)
- [ ] Batch 1: `ch01`, `ch02`, `ch03`
- [ ] Batch 2: `ch04`, `ch05`, `ch06`
- [ ] Batch 3: `ch07`, `ch08`, `ch09`
- [ ] Batch 4: `ch10`

### Class 8 Hindi (`bseb/class8/hindi/`, `ch01`–`ch17`)
- [ ] Batch 1: `ch01`, `ch02`, `ch03`
- [ ] Batch 2: `ch04`, `ch05`, `ch06`
- [ ] Batch 3: `ch07`, `ch08`, `ch09`
- [ ] Batch 4: `ch10`, `ch11`, `ch12`
- [ ] Batch 5: `ch13`, `ch14`, `ch15`
- [ ] Batch 6: `ch16`, `ch17`

### Class 8 English (`bseb/class8/english/`, `ch01`–`ch18`)
- [ ] Batch 1: `ch01`, `ch02`, `ch03`
- [ ] Batch 2: `ch04`, `ch05`, `ch06`
- [ ] Batch 3: `ch07`, `ch08`, `ch09`
- [ ] Batch 4: `ch10`, `ch11`, `ch12`
- [ ] Batch 5: `ch13`, `ch14`, `ch15`
- [ ] Batch 6: `ch16`, `ch17`, `ch18`

### Class 8 Sanskrit (`bseb/class8/sanskrit/`, `ch01`–`ch12`)
- [ ] Batch 1: `ch01`, `ch02`, `ch03`
- [ ] Batch 2: `ch04`, `ch05`, `ch06`
- [ ] Batch 3: `ch07`, `ch08`, `ch09`
- [ ] Batch 4: `ch10`, `ch11`, `ch12`

### Class 8 Urdu (`bseb/class8/urdu/`, `ch01`–`ch10`)
- [ ] Batch 1: `ch01`, `ch02`, `ch03`
- [ ] Batch 2: `ch04`, `ch05`, `ch06`
- [ ] Batch 3: `ch07`, `ch08`, `ch09`
- [ ] Batch 4: `ch10`

---

## 3. Copy-Paste Mini Prompt Add-on
Append this line to Prompt `(a)` from `00-master-prompt-and-schema.md`:
```text
Language chapter mode: Include full summary, thematic/character analysis, glossary (word meanings), at least 5 solved grammar examples, and exam pointers. Keep 0 banned template stems (including Urdu "مختصر وضاحت کریں").
```
