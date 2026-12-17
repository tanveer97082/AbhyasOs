# Class 12 CBSE Variant + Class 11–12 Humanities (implemented 2026-12-17)

## Class 12 CBSE (`*cb12`)

| Subject ID | Source | Chapters |
|---|---|---|
| `physicscb12` | Filtered copy of BSEB Class 12 NCERT chapters (excl. Semiconductor Electronics, Communication Systems) | 13 |
| `chemistrycb12` | Filtered copy (excl. Solid State, Surface Chemistry, Polymers, Chemistry in Everyday Life) | 12 |
| `mathematicscb12` | Copy of all 13 BSEB12 chapters (CBSE retained set identical) | 13 |
| `biologycb12` | Filtered copy (excl. Reproduction in Organisms, Strategies for Enhancement in Food Production, Environmental Issues) | 13 |
| `hindicb12` | Authored: Aroh Bhag-2 rationalised (prose 4 + poetry 9, excl. deleted Charlie Chaplin/Namak/Muktibodh/Raghuvira Sahaya) + Vitan-2 (3) | 16 |
| `englishcb12` | Authored: Flamingo prose 7 + poetry 5 + Vistas 3 | 15 |

Urdu CBSE 12 (`urducb12`, 13 chapters): Nai Awaaz (NCERT) rationalised to
the 11 retained lessons (CBSE-deleted: Japan, Bade Bol ka Sar Neecha, Ek
Gadhe ki Sarguzasht, Rubaiyan, Phool Mala) + 2 Urdu Qawaid grammar chapters.
Titles keep Urdu script; explanatory text is Hindi/English.
PCMB practice banks are filtered copies (3,673 MCQs total);
Hindi/English banks are authored-format banks (4 MCQs/chapter + shorts).
Generator: `scripts/generate-class12-cbse.mjs` (id/topic rewriting to
`*cb12` forms; ebooks filtered from the BSEB12 catalog entries).
Folders: `notes_data/class12cbse/<base>/chNN.json`.

Board selection: `SubjectScopeContext.board12` in
`src/utils/subjectScopeShared.ts` — `'CBSE'` shows the cb12 set, anything
else/unset shows the historic default BSEB set. It deliberately does **not**
reuse `board11` (whose CBSE default would hide BSEB Class 12 subjects).
Explicitly enabled subjects (settings toggles) always win. UI wiring for a
Class-12 board toggle rides with the parallel feature batch that owns
`main.ts`/`portalRuntime.js`/`profileBuilderShared.ts`.

## Humanities Class 11–12

New board-neutral subjects (same NCERT books for CBSE/BSEB), ids
`history11`, `politicalscience11`, `economics11`, `history12`,
`politicalscience12`, `economics12` (`notes_data/class11|12/<base>/`):

- **History 11** — Themes in World History, rationalised retained 8
  (excl. deleted *Central Islamic Lands*, *Confrontation of Cultures*)
- **History 12** — Themes in Indian History I–III retained 12
  (Part I: 7 themes; Part II: Colonialism and the Countryside, Rebels and
  the Raj, Mahatma Gandhi and the Nationalist Movement; Part III: Framing
  the Constitution, Understanding Partition; excl. deleted *Kings and
  Chronicles: The Mughal Courts* and *Colonialism and Indian Towns*)
- **Political Science 11** — Indian Constitution at Work 9 retained
  (excl. Local Governments from syllabus) + Political Theory 8 retained
  (excl. deleted Citizenship, Nationalism, Secularism) = 17
- **Political Science 12** — Contemporary World Politics 6 retained
  (excl. deleted Cold War Era, Security in Contemporary World, Environment
  and Natural Resources) + Politics in India Since Independence 8 retained
  (excl. deleted Social and New Social Movements) = 14
- **Economics 11** — Statistics for Economics 5 + Indian Economic
  Development 6 = 11
- **Economics 12** — Introductory Macroeconomics 5 + Indian Economic
  Development 5 = 10

72 chapters, authored in the standard fact format
(`scripts/lib/class{11,12}-{history,politicalscience,economics}.mjs`),
2 MCQs per fact + practice banks (4/chapter). Generator:
`scripts/generate-humanities.mjs`.

## Integration

- `src/utils/subjectScopeShared.ts`: `CLASS12_CBSE_IDS`,
  `HUMANITIES11_IDS`, `HUMANITIES12_IDS`; humanities are board-neutral in
  `isSubjectEnabledForScope`; Class-12 set selection via `board12` (above).
- `src/utils/bsebBlueprint.ts`: base regexes extended
  (`history|politicalscience|economics`, suffix `1[12]`); `subjectBoardOf`
  recognises `cb12`.
- Android `AppPreferences.kt`: `CORE_SUBJECT_IDS` +12 ids;
  `MEDIUM_SWITCHABLE_SUBJECTS` += cb12 sciences + all humanities;
  `baseSubjectIdOf` regex extended; `classSuffixOf` gains `cb12`/`12` cases.
- Admin Questions sync includes the new banks automatically via
  `subjects_index` iteration. Model papers for the new subjects are out of
  scope (sync model-paper gate stays scoped to the Class 12 BSEB seven).
- `profileBuilderShared.ts` suffix mapping for cb12/humanities custom
  subjects rides with the parallel batch that owns that file (its SST
  regex hunk is already unstaged in the tree).
