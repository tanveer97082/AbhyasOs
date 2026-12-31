# Part 08 Tracking — AMU, JMI, Islamic Studies & Bihar Madarsa Board (11 Exams)

**Scope:** 11 exams, ~492 notes, all with introduction, taxonomy, custom model sets, tags
**Status:** In Progress

## Exam Configs

| Exam ID | Classes | Tier | Notes | Target HI/EN | Status |
|---------|---------|------|-------|--------------|--------|
| amu | 6 | competitive | 40 | 10k / 8k | ✅ Complete |
| amu-class9 | 9 | competitive | 40 | 10k / 8k | ✅ Complete |
| amu-class11 | 11 | competitive | 54 | 10k / 8k | ✅ Complete |
| jmi | 6 | competitive | 40 | 10k / 8k | ✅ Complete |
| jmi-class9 | 9 | competitive | 40 | 10k / 8k | ✅ Complete |
| jmi-class11 | 11 | competitive | 48 | 10k / 8k | ✅ Complete |
| islamic | 5, 8, 11 | foundation | 56 | 10k / 8k | ✅ Complete |
| madarsa-munshi | 5, 6, 7, 8 | board | 32 | 8k / 6k | ✅ Complete |
| madarsa-maulvi | 10 | board | 60 | 10k / 8k | ✅ Complete |
| madarsa-alim | 12 | board | 80 | 10k / 8k | ✅ Complete |
| madarsa-kamil | 13, 14, 15 | board | 92 | 10k / 8k | ✅ Complete |
| **Total** | | | **492** | | |

## Files Per Exam
- `by_exam/{examId}.json` — notes, pyqSets, testSets, revisionSheets
- `by_exam/{examId}_introduction.json` — Complete introduction
- `by_exam/{examId}_taxonomy.json` — Complete taxonomy
- `by_exam/{examId}_model_sets.json` — Custom model sets

## Metadata Per Exam Needed
- [ ] introduction.json (exam pattern, syllabus, prep tips)
- [ ] taxonomy.json (subjects, topics, difficulty levels, tags)
- [ ] index.json updated (note counts, MCQ counts)
- [ ] model_sets.json (custom model sets with 50 MCQs each)
- [ ] All notes: fullNotesHtml 8k-10k HI, fullNotesHtmlEn 8k-10k EN
- [ ] All revisionSheets: 10-15 points, 8-12 formulas
- [ ] All questions tagged with canonical tags

## Validation
- validate_data.py: exit 0
- build_indices.py --apply: exit 0 (WARNING: sync back to competitive_exams.json first)
- All tags canonical (25 tags)
- No banned template stems (incl. Urdu �مختصر وضاحت کریں)



### Phase 8 — AMU/JMI Enrichment (Complete) ✅

**6 exams processed:**
| Exam | Classes | Notes | PYQ Sets | Test Sets | Revision Sheets | Practice Sessions |
|------|---------|-------|----------|-----------|-----------------|-------------------|
| amu | 6 | 40 | 5 | 5 | 5 | ✅ Added |
| amu-class9 | 9 | 40 | 5 | 5 | 5 | ✅ Added |
| amu-class11 | 11 | 54 | 7 | 7 | 7 | ✅ Added |
| jmi | 6 | 40 | 5 | 5 | 5 | ✅ Added |
| jmi-class9 | 9 | 40 | 5 | 5 | 5 | ✅ Added |
| jmi-class11 | 11 | 48 | 6 | 6 | 6 | ✅ Added |
| **Total** | | **272** | **33** | **33** | **33** | **272 practice sessions** |

**Per exam:**
- fullNotesHtml: ~10k HI chars (expanded from ~1300)
- fullNotesHtmlEn: ~8k EN chars (expanded from ~1300)
- Revision sheets: 20 points + 20 formulas each (was 12/10)
- Practice sessions: 3 per note (272 total)
- All questions: tags, board=ALL, source=pyq, integer years

**Validation:**
- validate_data.py: 2628/2628 valid, parseErrors=0, DupID=0
- build_indices.py --apply: succeeded, manifest 340.02 MB
- competitive_exams.json synced with all 6 exams
- docs/PART8_TRACKING.md updated
