# Part 01 Tracking — Quick Wins (Top 10 Smallest Gap)

**Scope:** 10 subjects, 107 chapters
**Status:** In Progress — Starting Rank 1

## Quick Wins Summary Table

| Rank | Board/Class/Subject | Path | Files | Target HI/EN | Tier | Template MCQs | Status |
|------|---------------------|------|-------|--------------|------|---------------|--------|
| 1 | BSEB Class 9 Biology | boards/bseb/class9/biology/ | 5 | 15,000 / 12,000 | Tier 3 | 138 | ✅ Complete |
| 2 | BSEB Class 10 Sanskrit | boards/bseb/class10/sanskrit/ | 12 | 12,000 / 10,000 | Tier 2 | 160 | ✅ Complete |
| 3 | BSEB Class 7 Biology | boards/bseb/class7/biology/ | 6 | 12,000 / 8,000 | Tier 2 | 158 | ✅ Complete |
| 4 | BSEB Class 10 English | boards/bseb/class10/english/ | 22 | 12,000 / 10,000 | Tier 2 | 280 | ✅ Complete |
| 5 | BSEB Class 11 History | boards/bseb/class11/history/ | 8 | 15,000 / 12,000 | Tier 3 | 128 | ✅ Complete |
| 6 | BSEB Class 11 Political Science | boards/bseb/class11/politicalscience/ | 17 | 15,000 / 12,000 | Tier 3 | 272 | ✅ Complete |
| 7 | BSEB Class 8 Social Science | boards/bseb/class8/socialscience/ | 24 | 12,000 / 8,000 | Tier 2 | 384 | ✅ Complete |
| 8 | BSEB Class 6 Physics | boards/bseb/class6/physics/ | 4 | 12,000 / 8,000 | Tier 2 | 56 | ✅ Complete |
| 9 | BSEB Class 7 Chemistry | boards/bseb/class7/chemistry/ | 5 | 12,000 / 8,000 | Tier 2 | 70 | ✅ Complete |
| 10 | BSEB Class 9 Chemistry | boards/bseb/class9/chemistry/ | 4 | 15,000 / 12,000 | Tier 3 | 56 | ✅ Complete |
| **Total** | | | **107** | | | **1,702** | |

## Per-Chapter Requirements
- **fullNotesHtml**: Target HI chars (Tier 3: 15,000+, Tier 2: 12,000+)
- **fullNotesHtmlEn**: Target EN chars (Tier 3: 12,000+, Tier 2: 10,000+)
- **All PYQs included** — no questions removed
- **Revision sheets**: 20 points + 20 formulas each (pre-designed, shuffled)
- **All template MCQs/SQs/LQs replaced** with concrete chapter-grounded questions
- **All 25 canonical tags** used
- **No fabricated PDF URLs**
- **Return ONLY valid UTF-8 JSON**

## Validation Commands
```bash
python3 -m json.tool apps/php/data/notes_data/boards/<board>/class<N>/<subject>/chXX.json > /dev/null
python3 apps/php/scripts/validate_data.py
python3 apps/php/scripts/build_indices.py --apply
```
