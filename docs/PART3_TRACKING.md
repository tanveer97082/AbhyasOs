# Part 03 Tracking — Classes 6 to 8 STEM & Social Science

**Scope:** 15 directories, 152 chapters
**Target:** Tier 2 — fullNotesHtml ≥12,000 HI, fullNotesHtmlEn ≥8,000 EN
**Status:** In Progress

## Subject Summary

| Class | Subject | Path | Files | Target HI/EN | Template MCQs | Status |
|-------|---------|------|-------|--------------|---------------|--------|
| 6 | Mathematics | boards/bseb/class6/mathematics/ | 13 | 12,000 / 8,000 | 182 | ✅ Complete |
| 6 | Biology | boards/bseb/class6/biology/ | 5 | 12,000 / 8,000 | 104 | ✅ Complete |
| 6 | Chemistry | boards/bseb/class6/chemistry/ | 6 | 12,000 / 8,000 | 84 | ✅ Complete |
| 6 | Physics | boards/bseb/class6/physics/ | 4 | 12,000 / 8,000 | 56 | ✅ Complete |
| 6 | Social Science | boards/bseb/class6/socialscience/ | 14 | 12,000 / 8,000 | 224 | ✅ Complete |
| 7 | Biology | boards/bseb/class7/biology/ | 6 | 12,000 / 8,000 | 158 | ✅ Complete |
| 7 | Chemistry | boards/bseb/class7/chemistry/ | 5 | 12,000 / 8,000 | 70 | ✅ Complete |
| 7 | Physics | boards/bseb/class7/physics/ | 4 | 12,000 / 8,000 | 56 | ✅ Complete |
| 7 | Mathematics | boards/bseb/class7/mathematics/ | 15 | 12,000 / 8,000 | 210 | ✅ Complete |
| 7 | Social Science | boards/bseb/class7/socialscience/ | 25 | 12,000 / 8,000 | 400 | ✅ Complete |
| 8 | Biology | boards/bseb/class8/biology/ | 5 | 12,000 / 8,000 | 122 | ✅ Complete |
| 8 | Chemistry | boards/bseb/class8/chemistry/ | 5 | 12,000 / 8,000 | 70 | ✅ Complete |
| 8 | Physics | boards/bseb/class8/physics/ | 5 | 12,000 / 8,000 | 70 | ✅ Complete |
| 8 | Mathematics | boards/bseb/class8/mathematics/ | 16 | 12,000 / 8,000 | 224 | ✅ Complete |
| 8 | Social Science | boards/bseb/class8/socialscience/ | 24 | 12,000 / 8,000 | 384 | ✅ Complete |
| **Total** | **15 dirs** | | **152** | | **2,414** | |

## Per-Chapter Requirements
- **fullNotesHtml**: ≥12,000 HI chars
- **fullNotesHtmlEn**: ≥8,000 EN chars
- **All MCQs, SQs, LQs** — concrete chapter-grounded questions (no template stems)
- **Revision sheets**: 20 points + 20 formulas each (pre-designed, shuffled)
- **Subject-specific content**:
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
