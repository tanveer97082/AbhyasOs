# Part 04 Tracking — Class 9 (All Subjects) & Class 10 Remaining Languages

**Scope:** 12 directories, 172 chapters
**Target:** Tier 2 — fullNotesHtml ≥12,000 HI, fullNotesHtmlEn ≥8,000 EN (Tier 3 for Class 9 STEM & SST: 15k/12k)
**Status:** In Progress

## Subject Summary

| Class | Subject | Path | Files | Target HI/EN | Tier | Template MCQs | Status |
|-------|---------|------|-------|--------------|------|---------------|--------|
| 9 | Hindi | boards/bseb/class9/hindi/ | 19 | 12,000 / 8,000 | Tier 2 | 228 | ✅ Complete |
| 9 | English | boards/bseb/class9/english/ | 26 | 12,000 / 8,000 | Tier 2 | 312 | ✅ Complete |
| 9 | Sanskrit | boards/bseb/class9/sanskrit/ | 12 | 12,000 / 8,000 | 192 | ✅ Complete |
| 9 | Urdu | boards/bseb/class9/urdu/ | 12 | 12,000 / 8,000 | 144 | ✅ Complete |
| 9 | Social Science | boards/bseb/class9/socialscience/ | 20 | 15,000 / 12,000 | Tier 3 | 320 | ✅ Complete |
| 9 | Biology | boards/bseb/class9/biology/ | 5 | 15,000 / 12,000 | Tier 3 | 138 | ✅ Complete |
| 9 | Chemistry | boards/bseb/class9/chemistry/ | 4 | 15,000 / 12,000 | Tier 3 | 56 | ✅ Complete |
| 9 | Physics | boards/bseb/class9/physics/ | 5 | 15,000 / 12,000 | Tier 3 | 70 | ✅ Complete |
| 9 | Mathematics | boards/bseb/class9/mathematics/ | 15 | 15,000 / 12,000 | Tier 3 | 210 | ✅ Complete |
| 10 | English | boards/bseb/class10/english/ | 22 | 12,000 / 10,000 | Tier 2 | 280 | ✅ Complete |
| 10 | Hindi | boards/bseb/class10/hindi/ | 20 | 12,000 / 10,000 | Tier 2 | 280 | ✅ Complete |
| 10 | Sanskrit | boards/bseb/class10/sanskrit/ | 12 | 12,000 / 10,000 | Tier 2 | 160 | ✅ Complete |
| **Total** | **12 dirs** | | **172** | | | **2,390** | |

## Per-Chapter Requirements
- **fullNotesHtml**: Target HI chars (Tier 2: 12k+, Tier 3: 15k+)
- **fullNotesHtmlEn**: Target EN chars (Tier 2: 8k-10k, Tier 3: 12k+)
- **All MCQs, SQs, LQs** — concrete chapter-grounded questions (no template stems)
- **Revision sheets**: 20 points + 20 formulas each (pre-designed, shuffled)
- **Subject-specific content**:
  - Languages: Full summary, character/theme analysis, vocabulary/idioms, grammar examples, exam pointers
  - Science: SVG diagram, experiment table, daily-life examples
  - Mathematics: Formula box, derivations, step-by-step solved numericals with KaTeX
  - Social Science: Causes/effects table, chronological timeline, multi-perspective analysis
- **All 25 canonical tags**, board: BSEB, source: pyq
- **Integer years** (2025/2026/2027)
- **questionEn + explanationEn** (English parity)
- **optionsEn** (4 options each)

## Validation Commands
```bash
python3 -m json.tool apps/php/data/notes_data/boards/bseb/class<N>/<subject>/chXX.json > /dev/null
python3 apps/php/scripts/validate_data.py
python3 apps/php/scripts/build_indices.py --apply
```
