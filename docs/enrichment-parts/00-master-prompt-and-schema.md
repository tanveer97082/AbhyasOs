# Part 00 — Master Prompt, v2 JSON Schema & Canonical Tags

**Purpose:** Always attach/paste this file FIRST in Google AI Studio alongside **1 part file** (`01`–`09`) and **1 target JSON file**.
**Schema Version:** `2.0.0` | **Repo Root Data:** `apps/php/data/`

---

## 1. Ready-to-Paste System Instruction (Google AI Studio)

Copy everything inside the code block below into **System Instructions** in Google AI Studio:

```text
You are an expert bilingual (Hindi + English) textbook author and curriculum JSON engineer for AbhyasOS v2 (Bihar Board BSEB, CBSE, ICSE/ISC, NEET/JEE, Under-10/JNVST/Sainik/RMS/RIMC/EMRS/KVS, AMU/JMI, Islamic Studies, and Bihar Madarsa Board).

STRICT OUTPUT RULES:
1. Return ONLY valid UTF-8 JSON (no markdown commentary outside JSON, no trailing commas, no comments, no truncated output).
2. Preserve existing immutable identifiers exactly: id, unitId, titleHindi, titleEnglish, board, tags, chapterId, subjectId, examId, topicId, subTopicId, topicCode.
3. Bilingual parity (HI + EN): Fill both Hindi and English fields cleanly. For Urdu/Sanskrit/Arabic subjects, preserve authentic original script alongside clear Hindi/English explanations (and Urdu explanations where already present).
4. Zero template questions: Never emit banned generic stems (see Section 5). Every MCQ/SQ/LQ must test a concrete fact, formula, rule, quote, date, example, or derivation from the chapter.
5. Valid taxonomy & tags ONLY: Use only tags from the 25 canonical tags in Section 3. Do NOT invent new tags.
6. Safe HTML, SVG & KaTeX:
   - In fullNotesHtml / fullNotesHtmlEn use clean semantic HTML only: <h3>, <h4>, <p>, <ul>, <ol>, <li>, <table>, <thead>, <tbody>, <tr>, <th>, <td>, <strong>, <em>, <code>, <blockquote>, and inline <svg> diagrams.
   - NO <script>, NO inline event handlers (onclick/onerror), NO external image URLs.
   - Any inline <svg> must include viewBox, explicit readable labels, and neutral/high-contrast strokes.
   - Escape backslashes properly inside JSON strings when writing LaTeX/KaTeX (e.g. "\\frac{a}{b}", "\\sqrt{x}").
7. NO fabricated PDF URLs: If an official PDF URL is not verified in the input, keep URL fields empty "" and set "mappingStatus": "needs-source".
8. Preserve JSON validity: Escape double quotes (\") and newlines (\n) inside HTML strings. Never truncate arrays mid-object.
```

---

## 2. Exact v2 Board Chapter JSON Schema

Path pattern: `apps/php/data/notes_data/boards/{bseb|cbse}/class{6..12}/{subject}/chXX.json`

Use **exact camelCase repo field names** (do not rename keys or wrap inside extra objects):

```json
{
  "id": "ch01",
  "unitId": "unit1",
  "unitLabel": "इकाई 1: ...",
  "unitLabelEn": "Unit 1: ...",
  "titleHindi": "अध्याय का शीर्षक",
  "titleEnglish": "Chapter Title",
  "bsebMarksRange": "4-6",
  "overview": "हिंदी में अध्याय का स्पष्ट सारांश...",
  "overviewEn": "Clear chapter overview in English...",
  "keyPointGroups": [
    {
      "heading": "मुख्य उप-विषय 1",
      "points": ["सटीक बिंदु 1", "सटीक बिंदु 2"]
    }
  ],
  "keyPointGroupsEn": [
    {
      "heading": "Core Sub-topic 1",
      "points": ["Accurate point 1", "Accurate point 2"]
    }
  ],
  "definitions": [
    {
      "term": "पारिभाषिक शब्द",
      "englishTerm": "Technical Term",
      "definition": "हिंदी परिभाषा...",
      "definitionEn": "English definition..."
    }
  ],
  "table": {
    "title": "तुलनात्मक सारणी",
    "headers": ["आधार", "प्रकार A", "प्रकार B"],
    "rows": [["...", "...", "..."]]
  },
  "tableEn": {
    "title": "Comparison Table",
    "headers": ["Basis", "Type A", "Type B"],
    "rows": [["...", "...", "..."]]
  },
  "importantFacts": ["परीक्षा उपयोगी तथ्य 1"],
  "importantFactsEn": ["Exam-useful fact 1"],
  "fullNotesHtml": "<h3>...</h3><p>...</p><ul><li>...</li></ul><svg viewBox='0 0 420 180'>...</svg>",
  "fullNotesHtmlEn": "<h3>...</h3><p>...</p><ul><li>...</li></ul><svg viewBox='0 0 420 180'>...</svg>",
  "ncertTopics": ["Topic 1", "Topic 2"],
  "mcqs": [
    {
      "id": "existing-or-unique-mcq-id",
      "chapterId": "ch01",
      "chapterTitle": "अध्याय का शीर्षक",
      "chapterTitleEn": "Chapter Title",
      "topicId": "existing-topic-id",
      "subTopicId": "existing-subtopic-id",
      "topicCode": "1.1.1",
      "questionType": "mcq",
      "marks": 1,
      "year": 2025,
      "difficulty": "medium",
      "layer": 2,
      "source": "pyq",
      "board": "BSEB",
      "tags": ["mcq", "concept", "pyq"],
      "question": "सटीक विषय-आधारित प्रश्न?",
      "questionEn": "Specific content-grounded question?",
      "options": ["विकल्प A", "विकल्प B", "विकल्प C", "विकल्प D"],
      "optionsEn": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "सही उत्तर का स्पष्ट कारण...",
      "explanationEn": "Clear rationale for the correct option..."
    }
  ],
  "shortQuestions": [
    {
      "id": "existing-or-unique-sq-id",
      "year": 2025,
      "marks": 2,
      "topicId": "existing-topic-id",
      "subTopicId": "existing-subtopic-id",
      "topicCode": "1.1.1",
      "questionType": "short",
      "difficulty": "medium",
      "layer": 2,
      "source": "ncert",
      "board": "BSEB",
      "tags": ["2-marks", "concept"],
      "question": "विशिष्ट लघु उत्तरीय प्रश्न?",
      "questionEn": "Specific short-answer question?",
      "answerPoints": ["बिंदु 1", "बिंदु 2", "उदाहरण/सूत्र"],
      "answerPointsEn": ["Point 1", "Point 2", "Example/formula"]
    }
  ],
  "longQuestions": [
    {
      "id": "existing-or-unique-lq-id",
      "year": 2025,
      "marks": 5,
      "topicId": "existing-topic-id",
      "subTopicId": "existing-subtopic-id",
      "topicCode": "1.1.1",
      "questionType": "long",
      "difficulty": "hard",
      "layer": 2,
      "source": "board_official",
      "board": "BSEB",
      "tags": ["5-marks", "high-yield"],
      "question": "विस्तृत दीर्घ उत्तरीय प्रश्न?",
      "questionEn": "Detailed long-answer question?",
      "answerPoints": ["परिचय", "मुख्य सिद्धांत/चरण", "उदाहरण/आरेख वर्णन", "निष्कर्ष"],
      "answerPointsEn": ["Introduction", "Core principle/steps", "Example/diagram notes", "Conclusion"]
    }
  ],
  "expected2027": [
    {
      "type": "mcq",
      "question": "...",
      "questionEn": "...",
      "hint": "...",
      "hintEn": "..."
    }
  ],
  "board": "BSEB",
  "tags": ["ncert", "revision", "important"]
}
```

> **Note:** Preserve any existing `expected2027` shape if already present in the target JSON. Always include `expected2027` (non-empty) when enriching so `audit-content-quality.mjs` records 0 missing `expected2027`.

---

## 3. Exact 25 Canonical Tags & Controlled Vocabulary

Source of truth: `apps/php/data/_meta/tags_registry.json` (`schemaVersion: "2.0.0"`).

### All 25 Canonical Tags (USE ONLY THESE)
1. `high-yield`
2. `pyq`
3. `revision`
4. `expected-2027`
5. `important`
6. `diagram`
7. `numerical`
8. `formula`
9. `definition`
10. `derivation`
11. `ncert`
12. `ncert-exemplar`
13. `board-official`
14. `foundation`
15. `jnvst`
16. `neet`
17. `jee-main`
18. `jee-adv`
19. `olympiad`
20. `2-marks`
21. `5-marks`
22. `mcq`
23. `concept`
24. `application`
25. `memory-based`

### Other Controlled Vocabularies
- **`boards`:** `BSEB`, `CBSE`, `ALL`
- **`questionTypes`:** `mcq`, `short`, `long`, `numerical`, `assertion_reason`, `case_study`, `fill_blank`, `true_false`, `match`
- **`marks`:** `1`, `2`, `3`, `4`, `5`
- **`difficulties`:** `easy`, `medium`, `hard`, `ncert`
- **`layers`:** `1` (`foundation`), `2` (`board`), `3` (`competitive`)
- **`exams`:** `BSEB`, `CBSE`, `NEET`, `JEE_MAIN`, `JEE_ADV`, `JNVST`, `NTSE`, `OLYMPIAD`, `CUET`, `NDA`, `UNDER10`
- **`releaseSources`:** `board_official`, `predicted`, `sample`, `pyq`, `ncert`, `ncert_exemplar`

---

## 4. Depth Tiers (Topic-Driven)

### Board Notes (Classes 6–12)
| Tier | Hindi `fullNotesHtml` chars | English `fullNotesHtmlEn` chars | When to Apply |
|------|-----------------------------|---------------------------------|---------------|
| **Tier 1 (min)** | ≥8,000 | ≥8,000 | Simple grammar/vocabulary chapters |
| **Tier 2 (target)** | ≥12,000 | ≥10,000 | Standard theory, history, prose, poetry |
| **Tier 3 (deep)** | ≥15,000–20,000 | ≥12,000–18,000 | Complex science, SST, multi-concept math |
| **Tier 4 (extended)** | ≥20,000+ | ≥15,000+ | Chapters with diagrams, historical analysis, comparative study |

**Per-subject focus:**
- **Language (Hindi/English/Urdu/Sanskrit):** Full text/summary + key points + solved grammar examples + exam pointers (Tier 2–3).
- **Science/Biology:** Inline `<svg>` or clear diagram descriptions, experiment outcomes, real-world applications (Tier 2–3).
- **Mathematics:** Derivations, step-by-step worked examples, real-world connections (Tier 2–3).
- **Social Science:** Causes, effects, maps/timelines, multiple perspectives (Tier 3).
- **NEET/JEE Banks:** ≥90% per-question explanations, valid `year`, `source`, `difficulty`.

### Competitive & Entrance Exams (`by_exam/*.json`)
| Tier | Hindi chars/ch | English chars/ch | When to Apply |
|------|----------------|------------------|---------------|
| **Exam Tier 1 (min)** | ≥6,000 | ≥4,000 | Simple GK/language chapters |
| **Exam Tier 2 (target)** | ≥8,000 | ≥6,000 | MAT, Arithmetic, Math, Science, Reasoning chapters |
| **Exam Tier 3 (deep)** | ≥10,000 | ≥8,000 | Complex reasoning, science, ICSE/ISC/Alim/Kamil core chapters |

---

## 5. Banned Template Stems (`scripts/audit-content-quality.mjs`)

Any question matching these **exact substring/regex checks** fails the quality gate and MUST be rewritten:

- **MCQ T1:** `/से क्या तात्पर्य है/` (`से क्या तात्पर्य है`)
- **MCQ T2:** `/कौन-सा पद निम्नलिखित परिभाषा से मेल खाता है/` (`कौन-सा पद निम्नलिखित परिभाषा से मेल खाता है`)
- **SQ (Hindi):** `/क्या है\?\s*संक्षेप में/` (exact substring: `क्या है? संक्षेप में`)
- **SQ (English):** `/Explain briefly/` (exact substring: `Explain briefly`)
- **SQ (Urdu):** `/مختصر وضاحت کریں/` (exact substring: `مختصر وضاحت کریں`)
- **LQ (Broad):** Both `मुख्य बिंदुओं` **AND** `विस्तृत वर्णन` present (`/मुख्य बिंदुओं[\s\S]*विस्तृत वर्णन|विस्तृत वर्णन[\s\S]*मुख्य बिंदुओं/`)
- **LQ (Narrow):** `/मुख्य बिंदुओं\/सूत्रों का विस्तृत वर्णन/` (`मुख्य बिंदुओं/सूत्रों का विस्तृत वर्णन`)

**Per-chapter minimums (Board):**
- **MCQ:** ≥3 (small ch ≥1) — all with `questionEn`, `optionsEn` (4 items), `explanation`, `explanationEn`, `year` (if known), `topicId`, `subTopicId`, `topicCode`, `marks`, `difficulty`, `layer`, `source`, `board`, `tags`.
- **SQ:** ≥2 — all with `questionEn`, `answerPoints`, `answerPointsEn`, `marks` (typically 2), `year`, `difficulty`, `layer`, `source`, `board`, `tags`.
- **LQ:** ≥1 — all with `questionEn`, `answerPoints`, `answerPointsEn`, `marks` (typically 5), `year`, `difficulty`, `layer`, `source`, `board`, `tags`.

---

## 6. Copy-Paste Batch Prompt Templates

### (a) 1 Board Chapter Enrichment Prompt
```text
Enrich the attached AbhyasOS v2 chapter JSON to [TIER 2 / TIER 3] depth.
Target path: [paste exact path, e.g. apps/php/data/notes_data/boards/bseb/class9/biology/ch01.json]
Targets:
- fullNotesHtml: >= [12000 or 15000] chars (Hindi, structured <h3>/<p>/<ul>/<table> + 1 clean inline <svg> if Science/Math/SST)
- fullNotesHtmlEn: >= [10000 or 12000] chars (English parity, NOT a 1-line summary)
- Expand overview/overviewEn, keyPointGroups/En, definitions, table/tableEn, importantFacts/En, expected2027.
- Replace EVERY template MCQ/SQ/LQ matching Section 5 banned stems with concrete, exam-grade chapter questions.
- Preserve existing id, unitId, titleHindi, titleEnglish, board, tags, topicId, subTopicId, topicCode.
- Keep ONLY the 25 canonical tags from Section 3.
- Do NOT invent PDF URLs (leave empty + "mappingStatus": "needs-source" if absent).
Return ONLY the complete valid JSON object for this single chapter.
```

### (b) PYQ / Model Paper Tagging & Explanations Prompt
```text
Upgrade the attached PYQ / Practice Bank / Model Paper JSON batch (keep ALL existing question IDs and correctIndex intact).
For EVERY item in mcqs/shortQuestions/longQuestions:
1. Ensure questionEn, optionsEn (4 items), explanation, explanationEn (or answerPoints/answerPointsEn for SQ/LQ).
2. Add/verify valid year (integer, e.g. 2024/2025 — never guess if truly unknown; flag with "source": "sample" or "ncert" only if applicable), difficulty ("easy"|"medium"|"hard"|"ncert"), source ("pyq"|"board_official"|"ncert"|"ncert_exemplar"|"sample"|"predicted"), layer (1|2|3), marks, board, topicId, subTopicId, topicCode, and tags (ONLY from the 25 canonical tags).
3. Rewrite any item matching the Section 5 banned template stems.
Return ONLY the valid JSON array/object matching the input schema.
```

### (c) `by_exam/` Competitive Chapter Notes + Revision Sheet Prompt
```text
Enrich the attached slice from apps/php/data/exam_data/exams/by_exam/[examId].json (subjectId: "[subjectId]", chapterIds: [e.g. 1, 2]).
Targets:
- For each note object: expand fullNotesHtml to >= [8000 or 10000] chars and fullNotesHtmlEn to >= [6000 or 8000] chars.
- Expand keyPointGroups/keyPointGroupsEn, definitions, importantFacts/importantFactsEn, and ncertTopics.
- For the subject's revisionSheets entry: expand points/pointsEn to 10-15 crisp revision bullets and formulas/formulasEn to 8-12 key formulas/rules/terms (replacing starter placeholders like "रिवीजन बिंदु 1" / "Formula 1").
- Preserve exact keys: subjectId, chapterId, titleHindi, titleEnglish, fullNotesHtml, fullNotesHtmlEn, keyPointGroups, keyPointGroupsEn, definitions, importantFacts, importantFactsEn, mcqs, shortQuestions, longQuestions, ncertTopics.
- [Optional rule: Preserve authentic Arabic/Sanskrit/Urdu terminology with HI/EN explanations. Never fabricate cisce.org PDF URLs.]
Return ONLY valid JSON containing the updated "notes" items and "revisionSheet" object.
```
