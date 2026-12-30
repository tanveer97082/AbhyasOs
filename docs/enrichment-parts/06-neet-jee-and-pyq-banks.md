# Part 06 — NEET/JEE Banks, Practice Bank, Model Papers & Under-10/Olympiad PYQs

**Attach with:** `00-master-prompt-and-schema.md` + **1 small batch** (10–25 questions max per AI Studio response to avoid truncation).
**Scope:** Competitive question banks, model papers, practice banks, Under-10/JNVST/Olympiad/NTSE PYQs, and `exam_track_packs.json`.

---

## 1. Live Dataset Status & Exact v2 Paths

| Dataset (v2 path under `apps/php/data/`) | Legacy Alias | Files / Sets | Live Items | DupID | `year` Cov. | Status / Remaining Gap |
|------------------------------------------|--------------|--------------|------------|-------|-------------|------------------------|
| `pyq_data/competitive/neet/{biology,chemistry,physics}/{class11,class12}/` | `neet_jee_bank/neet-*` | 92 data files (+6 `index.json`, 47.6 MB) | combined w/ JEE: **39,789** | 0 | 93.7% | ⬜ Audit ≥90% explanations, raise `year` → 100%, check `difficulty`/`source` |
| `pyq_data/competitive/jee/{chemistry,mathematics,physics}/{class11,class12}/` | `neet_jee_bank/jee-*` | 84 data files (+6 `index.json`, 43.2 MB) | combined w/ NEET: **39,789** | 0 | 93.7% | ⬜ Audit ≥90% explanations, raise `year` → 100%, check `difficulty`/`source` |
| `pyq_data/practice_bank/{subject}.json` | `practice_bank/*.json` | 79 files (19.9 MB) | **14,853** | 0 | **79.9%** | ⬜ Raise `year` 79.9% → 100% + EN/explanation audit |
| `model_papers/bseb/` + `model_papers/cbse/` | `model_papers/*.json` | 30 files (23 BSEB + 7 CBSE) | **9,860** | 0 | 100.0% | ⬜ Verify EN fields & 0 template stems |
| `pyq_data/under10/index.json` + `class{6,7,8}/` | `under10_pyq_sets.json` | 12 split ch / 13 sets | **121** MCQs, 37 SQs, 25 LQs | 0 | 100.0% | ⬜ Expand MCQs/set from ~10 → ≥25 across Classes 6–8 |
| `pyq_data/under10/jnvst/index.json` + `class{6,9}/` | `jnvst_pyq_sets.json` | 10 split ch / 31 sets | **1,201** MCQs, 301 SQs, 150 LQs | 0 | 100.0% | ✅ Meets ≥31 sets baseline (audit stem quality) |
| `pyq_data/competitive/olympiad_ntse/index.json` + `physics/` | `competitive_pyq_sets.json` | 5 split ch / 6 sets | **52** MCQs, 16 SQs, 11 LQs | 0 | 100.0% | ⬜ Expand beyond Class 11 Physics → ≥30 MCQs/set + Math/Bio/Chem |
| `exam_data/exams/exam_track_packs.json` | `exam_track_packs.json` | 11 tracks | Board/NEET/JEE packs | — | — | ⬜ Deduplicate duplicate `id: "track-phy-board-class12"` (lines 16 & 100) |

> **All above datasets already have 100.0% coverage** on `topicId`, `subTopicId`, `topicCode`, `marks`, `difficulty`, `layer`, and `tags` (0 unknown tags, 0 duplicate IDs).

---

## 2. Target Counts & Gaps (Under-10 / Competitive PYQ Packs)

| Pack | Target Sets | Target Questions / Set | Current Live | Gap |
|------|-------------|------------------------|--------------|-----|
| `pyq_data/under10/` | ≥3 sets per Class 6–8 core subject | ≥25 MCQs | 13 sets (121 MCQs) | Expand MCQs/set ~10 → ≥25 |
| `pyq_data/under10/jnvst/` | ≥31 sets | ≥40 MCQs | 31 sets (1,201 MCQs) | ✅ Target met |
| `pyq_data/competitive/olympiad_ntse/` | ≥3 sets per unit | ≥30 MCQs | 6 sets (52 MCQs) | Expand MCQs/set + add Math/Bio/Chem |
| `pyq_data/practice_bank/` | 79 subject files | Existing + enriched | 14,853 items | Raise `year` (79.9% → 100%) + EN fields |
| `model_papers/` | 30 files (BSEB + CBSE) | 50–100 MCQs / 10–30 SQs / 4–8 LQs | 9,860 items | Audit EN fields & 0 template stems |
| `exam_track_packs.json` | 10+ unique tracks | All subjects covered | 11 entries (1 dup ID) | Deduplicate `track-phy-board-class12` |

---

## 3. Aggregate Pack JSON Schema Reference

Applies to `under10_pyq_sets.json`, `jnvst_pyq_sets.json`, and `competitive_pyq_sets.json`:

```json
{
  "packId": "under10_pyq_sets",
  "title": "Under-10 / Foundation PYQ Sets",
  "titleHi": "कक्षा 6-10 फाउंडेशन पीवाईक्यू सेट",
  "subjectId": "science",
  "classId": "class6to10",
  "tier": "foundation",
  "totalMarks": 50,
  "durationMinutes": 60,
  "mcqChoiceCap": 25,
  "updatedAt": "2026-12-30",
  "sets": [
    {
      "id": "under10-science-class6-set1",
      "subjectId": "science",
      "year": 2025,
      "source": "pyq",
      "board": "ALL",
      "exam": "UNDER10",
      "totalMarks": 50,
      "durationMinutes": 60,
      "mcqs": [
        {
          "id": "...",
          "topicId": "...",
          "subTopicId": "...",
          "topicCode": "1.1.1",
          "questionType": "mcq",
          "marks": 1,
          "year": 2025,
          "difficulty": "easy",
          "layer": 1,
          "source": "ncert",
          "board": "ALL",
          "tags": ["foundation", "mcq", "pyq"],
          "question": "...",
          "questionEn": "...",
          "options": ["...", "...", "...", "..."],
          "optionsEn": ["...", "...", "...", "..."],
          "correctIndex": 0,
          "explanation": "...",
          "explanationEn": "..."
        }
      ],
      "shortQuestions": [],
      "longQuestions": []
    }
  ]
}
```

**Practice bank (`pyq_data/practice_bank/{subject}.json`):** `subjectId`, `totalMcqs`, `mcqs[]`, `shortQuestions[]`, `longQuestions[]`.

---

## 4. Small-Batch Checklist & AI Studio Prompt

- [ ] **NEET Biology / Chemistry / Physics** (`pyq_data/competitive/neet/`) — 15–20 MCQs/batch: ensure ≥90% `explanation` + `explanationEn`, valid `year` (no fabricated years), check stem-prefix duplicates (120-char check in `audit-content-quality.mjs`).
- [ ] **JEE Chemistry / Mathematics / Physics** (`pyq_data/competitive/jee/`) — 15–20 MCQs/batch: step-by-step KaTeX-safe derivations in `explanation`/`explanationEn`.
- [ ] **Practice Bank** (`pyq_data/practice_bank/*.json`) — 79 files: close `year` gap (79.9% → 100%) and fill any missing `questionEn`/`optionsEn`/`explanation`/`explanationEn`.
- [ ] **Model Papers** (`model_papers/bseb/` 23 + `model_papers/cbse/` 7) — verify 0 template stems and EN parity.
- [ ] **Under-10 PYQs** (`pyq_data/under10/class{6,7,8}/{english,hindi,mathematics,science}/`) — expand each set to ≥25 MCQs (keep `under10_pyq_sets.json` in sync).
- [ ] **Olympiad / NTSE** (`pyq_data/competitive/olympiad_ntse/`) — expand Physics sets to ≥30 MCQs + add Math/Bio/Chem sets.
- [ ] **Cleanup** — deduplicate `track-phy-board-class12` in `exam_data/exams/exam_track_packs.json`.

### Copy-Paste Small-Batch MCQ/SQ/LQ Prompt
```text
Using 00-master-prompt-and-schema.md rules, upgrade the attached [10-20] question batch from [FILE_PATH].
- Keep all existing id, topicId, subTopicId, topicCode, correctIndex UNCHANGED unless a factual error is found (if fixed, add a brief comment only if asked — normally return JSON only).
- Ensure 100% of MCQs have: question, questionEn, options (4), optionsEn (4), explanation, explanationEn, marks, year, difficulty, source, layer, board, tags (ONLY 25 canonical tags).
- Ensure 100% of SQs/LQs have: question, questionEn, answerPoints, answerPointsEn, marks, year, difficulty, source, layer, board, tags.
- Rewrite any banned template stem (Section 5 of Part 00).
- Return ONLY valid JSON matching the input array/object structure.
```

---

## 5. Acceptance Criteria
- [ ] NEET/JEE banks: ≥90% explanations/explanationEn; `year` raised from 93.7% → 100%.
- [ ] `practice_bank`: `year` raised from 79.9% → 100%; 100% EN fields & explanations.
- [ ] `under10`: ≥3 sets × ≥25 MCQs; `jnvst`: ≥31 sets (≥1,200 MCQs, 0 templates); `olympiad_ntse`: ≥3 sets × ≥30 MCQs.
- [ ] `exam_track_packs.json`: 0 duplicate track IDs.
- [ ] `python3 apps/php/scripts/validate_data.py` & `audit-content-quality.mjs --fail-on-regression` exit 0.
