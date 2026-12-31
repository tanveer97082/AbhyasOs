# Part 02 Tracking — Classes 6 to 8 Languages (Hindi, English, Sanskrit, Urdu)

**Scope:** 12 directories, 173 chapters
**Target:** Tier 2 — fullNotesHtml ≥12,000 HI, fullNotesHtmlEn ≥8,000 EN
**Status:** In Progress

## Subject Summary

| Class | Subject | Path | Files | Target HI/EN | Template MCQs | Status |
|-------|---------|------|-------|--------------|---------------|--------|
| 6 | Hindi | boards/bseb/class6/hindi/ | 18 | 12,000 / 8,000 | 252 | ✅ Complete |
| 6 | English | boards/bseb/class6/english/ | 17 | 12,000 / 8,000 | 238 | ✅ Complete |
| 6 | Sanskrit | boards/bseb/class6/sanskrit/ | 15 | 12,000 / 8,000 | 240 | ✅ Complete |
| 6 | Urdu | boards/bseb/class6/urdu/ | 10 | 12,000 / 8,000 | 140 | ✅ Complete |
| 7 | Hindi | boards/bseb/class7/hindi/ | 16 | 12,000 / 8,000 | 224 | ✅ Complete |
| 7 | English | boards/bseb/class7/english/ | 18 | 12,000 / 8,000 | 252 | ✅ Complete |
| 7 | Sanskrit | boards/bseb/class7/sanskrit/ | 12 | 12,000 / 8,000 | 192 | ✅ Complete |
| 7 | Urdu | boards/bseb/class7/urdu/ | 10 | 12,000 / 8,000 | 140 | ✅ Complete |
| 8 | Hindi | boards/bseb/class8/hindi/ | 17 | 12,000 / 8,000 | 238 | ✅ Complete |
| 8 | English | boards/bseb/class8/english/ | 18 | 12,000 / 8,000 | 252 | ✅ Complete |
| 8 | Sanskrit | boards/bseb/class8/sanskrit/ | 12 | 12,000 / 8,000 | 192 | ✅ Complete |
| 8 | Urdu | boards/bseb/class8/urdu/ | 10 | 12,000 / 8,000 | 140 | ✅ Complete |
| **Total** | **12 dirs** | | **173** | | **2,500** | |

## Per-Chapter Requirements
- **fullNotesHtml**: ≥12,000 HI chars
- **fullNotesHtmlEn**: ≥8,000 EN chars
- **All 100 MCQs, 20 SQs, 10 LQs** — concrete chapter-grounded questions (no template stems)
- **Revision sheets**: 20 points + 20 formulas each (pre-designed, shuffled)
- **Language-specific content**:
  - Hindi/English: Summary, character/theme analysis, vocabulary/idioms, grammar examples, exam pointers
  - Sanskrit: Devanagari shlokas/sutras, padachchheda/anvaya, Hindi & English translations, sandhi/vibhakti notes
  - Urdu: Nastaliq Urdu script, Hindi & English translations (no "مختصر وضاحت کریں")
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
