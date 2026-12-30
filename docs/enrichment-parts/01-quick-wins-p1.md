# Part 01 — Quick Wins (P1–P2, Top 10 Smallest Gap)

**Attach with:** `00-master-prompt-and-schema.md` + **1 target `chXX.json`** (or 2 small chapters max for Tier 2).
**Goal:** Close the 10 smallest-gap board subjects first to raise 12k HI / 8k EN baseline fastest.
**Live Baseline Audited:** 2026-12-30 (`apps/php/data/notes_data/boards/`). Combined gap is measured against **12,000 HI + 8,000 EN = 20,000 chars**.

---

## 1. Quick Wins Summary Table (Ranks 1–10)

| Rank | Board / Class / Subject | Exact v2 Directory Path | Files | Avg HI | Avg EN | Combined Gap | Template MCQs | Priority |
|------|-------------------------|-------------------------|-------|--------|--------|--------------|---------------|----------|
| 1 | BSEB Class 9 Biology | `apps/php/data/notes_data/boards/bseb/class9/biology/` | 5 (`ch01`–`ch05`) | 5,395 | 5,780 | ~8,825 | 138 | 🔴 P1 |
| 2 | BSEB Class 10 Sanskrit | `apps/php/data/notes_data/boards/bseb/class10/sanskrit/` | 12 (`ch01`–`ch12`) | 5,195 | 5,342 | ~9,463 | 160 | 🔴 P1 |
| 3 | BSEB Class 7 Biology | `apps/php/data/notes_data/boards/bseb/class7/biology/` | 6 (`ch01`–`ch06`) | 4,384 | 4,803 | ~10,813 | 158 | 🔴 P1 |
| 4 | BSEB Class 10 English | `apps/php/data/notes_data/boards/bseb/class10/english/` | 22 (`ch01`–`ch22`) | 4,373 | 4,280 | ~11,347 | 280 | 🟠 P2 |
| 5 | BSEB Class 11 History | `apps/php/data/notes_data/boards/bseb/class11/history/` | 8 (`ch01`–`ch08`) | 3,941 | 4,272 | ~11,787 | 128 | 🟠 P2 |
| 6 | BSEB Class 11 Political Science | `apps/php/data/notes_data/boards/bseb/class11/politicalscience/` | 17 (`ch01`–`ch17`) | 3,931 | 4,271 | ~11,798 | 272 | 🟠 P2 |
| 7 | BSEB Class 8 Social Science | `apps/php/data/notes_data/boards/bseb/class8/socialscience/` | 24 (`ch01`–`ch24`) | 3,963 | 4,216 | ~11,821 | 384 | 🟠 P2 |
| 8 | BSEB Class 6 Physics | `apps/php/data/notes_data/boards/bseb/class6/physics/` | 4 (`ch01`–`ch04`) | 3,844 | 4,106 | ~12,050 | 56 | 🟠 P2 |
| 9 | BSEB Class 7 Chemistry | `apps/php/data/notes_data/boards/bseb/class7/chemistry/` | 5 (`ch01`–`ch05`) | 3,756 | 3,953 | ~12,291 | 70 | 🟠 P2 |
| 10 | BSEB Class 9 Chemistry | `apps/php/data/notes_data/boards/bseb/class9/chemistry/` | 4 (`ch01`–`ch04`) | 3,668 | 4,005 | ~12,327 | 56 | 🟠 P2 |

> **Audit correction note:** Earlier drafts estimated 158 template MCQs for Class 9 Biology and 456 for Class 8 SST. Live v2 audit counts are **138** (Class 9 Bio) and **384** (Class 8 SST). Total across all 10 Quick Wins: **107 chapters**, **1,702 template MCQs**.

### Template SQ / LQ Counts (for Tracking)
| Rank | Subject | Target HI / EN (Tier) | Template SQs | Template LQs |
|------|---------|-----------------------|--------------|--------------|
| 1 | Class 9 Biology | 15,000+ / 12,000+ (Tier 3) | 15 | 5 |
| 2 | Class 10 Sanskrit | 12,000+ / 10,000+ (Tier 2) | 30 | 10 |
| 3 | Class 7 Biology | 12,000+ / 8,000+ (Tier 2) | 18 | 6 |
| 4 | Class 10 English | 12,000+ / 10,000+ (Tier 2) | 60 | 20 |
| 5 | Class 11 History | 15,000+ / 12,000+ (Tier 3) | 24 | 8 |
| 6 | Class 11 Political Science | 15,000+ / 12,000+ (Tier 3) | 51 | 17 |
| 7 | Class 8 Social Science | 12,000+ / 8,000+ (Tier 2) | 72 | 24 |
| 8 | Class 6 Physics | 12,000+ / 8,000+ (Tier 2) | 12 | 4 |
| 9 | Class 7 Chemistry | 12,000+ / 8,000+ (Tier 2) | 15 | 5 |
| 10 | Class 9 Chemistry | 15,000+ / 12,000+ (Tier 3) | 12 | 4 |

---

## 2. Recommended 2-Chapter Batch Checklist

Generate **1 chapter per AI Studio response** when hitting Tier 3 (15k/12k) so output never truncates mid-JSON. Process 2 chapters per work session:

### Rank 1 — BSEB Class 9 Biology (`bseb/class9/biology/`, Tier 3: 15k/12k)
- [ ] Batch 1: `ch01.json`, `ch02.json`
- [ ] Batch 2: `ch03.json`, `ch04.json`
- [ ] Batch 3: `ch05.json` *(add inline `<svg>` cell/tissue diagrams)*

### Rank 2 — BSEB Class 10 Sanskrit (`bseb/class10/sanskrit/`, Tier 2: 12k/10k)
- [ ] Batch 1: `ch01.json`, `ch02.json`
- [ ] Batch 2: `ch03.json`, `ch04.json`
- [ ] Batch 3: `ch05.json`, `ch06.json`
- [ ] Batch 4: `ch07.json`, `ch08.json`
- [ ] Batch 5: `ch09.json`, `ch10.json`
- [ ] Batch 6: `ch11.json`, `ch12.json` *(preserve Devanagari shlokas + Hindi/English anvaya & grammar)*

### Rank 3 — BSEB Class 7 Biology (`bseb/class7/biology/`, Tier 2: 12k/8k)
- [ ] Batch 1: `ch01.json`, `ch02.json`
- [ ] Batch 2: `ch03.json`, `ch04.json`
- [ ] Batch 3: `ch05.json`, `ch06.json`

### Rank 4 — BSEB Class 10 English (`bseb/class10/english/`, Tier 2: 12k/10k)
- [ ] Batch 1: `ch01.json`, `ch02.json`
- [ ] Batch 2: `ch03.json`, `ch04.json`
- [ ] Batch 3: `ch05.json`, `ch06.json`
- [ ] Batch 4: `ch07.json`, `ch08.json`
- [ ] Batch 5: `ch09.json`, `ch10.json`
- [ ] Batch 6: `ch11.json`, `ch12.json`
- [ ] Batch 7: `ch13.json`, `ch14.json`
- [ ] Batch 8: `ch15.json`, `ch16.json`
- [ ] Batch 9: `ch17.json`, `ch18.json`
- [ ] Batch 10: `ch19.json`, `ch20.json`
- [ ] Batch 11: `ch21.json`, `ch22.json`

### Rank 5 — BSEB Class 11 History (`bseb/class11/history/`, Tier 3: 15k/12k)
- [ ] Batch 1: `ch01.json`, `ch02.json`
- [ ] Batch 2: `ch03.json`, `ch04.json`
- [ ] Batch 3: `ch05.json`, `ch06.json`
- [ ] Batch 4: `ch07.json`, `ch08.json`

### Rank 6 — BSEB Class 11 Political Science (`bseb/class11/politicalscience/`, Tier 3: 15k/12k)
- [ ] Batch 1: `ch01.json`, `ch02.json`
- [ ] Batch 2: `ch03.json`, `ch04.json`
- [ ] Batch 3: `ch05.json`, `ch06.json`
- [ ] Batch 4: `ch07.json`, `ch08.json`
- [ ] Batch 5: `ch09.json`, `ch10.json`
- [ ] Batch 6: `ch11.json`, `ch12.json`
- [ ] Batch 7: `ch13.json`, `ch14.json`
- [ ] Batch 8: `ch15.json`, `ch16.json`
- [ ] Batch 9: `ch17.json`

### Rank 7 — BSEB Class 8 Social Science (`bseb/class8/socialscience/`, Tier 2: 12k/8k)
- [ ] Batch 1: `ch01.json`, `ch02.json`
- [ ] Batch 2: `ch03.json`, `ch04.json`
- [ ] Batch 3: `ch05.json`, `ch06.json`
- [ ] Batch 4: `ch07.json`, `ch08.json`
- [ ] Batch 5: `ch09.json`, `ch10.json`
- [ ] Batch 6: `ch11.json`, `ch12.json`
- [ ] Batch 7: `ch13.json`, `ch14.json`
- [ ] Batch 8: `ch15.json`, `ch16.json`
- [ ] Batch 9: `ch17.json`, `ch18.json`
- [ ] Batch 10: `ch19.json`, `ch20.json`
- [ ] Batch 11: `ch21.json`, `ch22.json`
- [ ] Batch 12: `ch23.json`, `ch24.json`

### Rank 8 — BSEB Class 6 Physics (`bseb/class6/physics/`, Tier 2: 12k/8k)
- [ ] Batch 1: `ch01.json`, `ch02.json`
- [ ] Batch 2: `ch03.json`, `ch04.json`

### Rank 9 — BSEB Class 7 Chemistry (`bseb/class7/chemistry/`, Tier 2: 12k/8k)
- [ ] Batch 1: `ch01.json`, `ch02.json`
- [ ] Batch 2: `ch03.json`, `ch04.json`
- [ ] Batch 3: `ch05.json`

### Rank 10 — BSEB Class 9 Chemistry (`bseb/class9/chemistry/`, Tier 3: 15k/12k)
- [ ] Batch 1: `ch01.json`, `ch02.json`
- [ ] Batch 2: `ch03.json`, `ch04.json`

---

## 3. After Every Wave
Run from repo root (see [10-validation-and-sync-checklist.md](10-validation-and-sync-checklist.md)):
```bash
python3 apps/php/scripts/validate_data.py
node scripts/audit-content-quality.mjs --dir apps/php/data/notes_data --fail-on-regression
```
