# Class 11 Complete Syllabus — Board-wise Sets (CBSE11 + BSEB11)

Class 11 now has **two separate subject sets**:

- **CBSE11** — IDs `physicscb11`, `chemistrycb11`, `mathematicscb11`, `biologycb11`, `englishcb11`, `hindicb11`, `urducb11`
- **BSEB11** — IDs `physicsbseb11`, `chemistrybseb11`, `mathematicsbseb11`, `biologybseb11`, `englishbseb11`, `hindibseb11`, `urdubseb11`

Switching: **Profile → Class 11 → CBSE / BSEB** (web app) or onboarding
**Class + Board** (web + exam portal). Stored as `settings.classLevel='11'` +
`settings.board11` (`'CBSE' | 'BSEB'`, default CBSE). Legacy single-set IDs
(`physics11` …) are migrated to the CBSE set on load. Class 10 and Class 12
selection is unaffected.

PCMB chapter files are **shared** between the two sets (both boards prescribe the
same NCERT rationalised books for Science/Maths), while Hindi, English and Urdu
use board-specific books. Practice banks are generated per subject ID, so each
board set has its own bank.

## Chapters per set

| Board | Physics | Chemistry | Maths | Biology | Hindi | English | Urdu |
|---|---|---|---|---|---|---|---|
| CBSE11 | 14 | 9 | 14 | 19 | 20 (Aaroh 16 + Vitan 4) | 17 (Hornbill 11 + Snapshots 5 + Writing 1) | 18 (Nai Awaz, NCERT Urdu Core — deleted chapters excluded) |
| BSEB11 | 14 | 9 | 14 | 19 | 27 (Digant-1: Gadya 12 + Padya 12 + Pratipurti 3) | 32 (Rainbow-1: Prose 12 + Poetry 10 + Read-Think-Enjoy 9 + Story of English 1) | 12 (BSEB Urdu lessons) |

Unique chapter files on disk: 182. Every chapter contains bilingual notes
(overview, key points, definitions, table, important facts, NCERT topic map),
MCQs, 2M short and 5M long questions.

## Questions

- Per board set: CBSE11 = 1,518 chapter MCQs + 444 practice MCQs; BSEB11 = 1,188 + 568.
  Combined Class 11 MCQs across both sets: **3,718** (PCMB counted in both sets).
- Physics/Chemistry/Maths include verified numeric MCQs (74 unique).
- **PYQ honesty note:** Class 11 has no central BSEB/CBSE board examination
  (school-level exam), so there are no authentic board PYQs to tag. Questions are
  labelled `NCERT` / `NCERT Exemplar` instead of fabricated board years.

## NCERT / board PDFs (official_ebooks.json)

- PCMB (both sets): official NCERT chapter PDFs (`ke*` English, `kh*` Hindi medium) — all verified `application/pdf`.
- CBSE Hindi: Aaroh `khar101–116`, Vitan `khvt101–104`. CBSE English: Hornbill `kehb101–106/111`, Snapshots `kesp101–105`. CBSE Urdu: Nai Awaz `kuna101–120` (18 files, deleted chapters skipped) — all verified.
- BSEB Urdu: BSEB e-LOTS chapter PDFs (`bepclots.bihar.gov.in`).
- BSEB Hindi (Digant/Antar) and BSEB English (Rainbow): no verified public static PDF URLs were found (BSTBPC serves downloads dynamically), so these two subjects intentionally have **no ebook entries** — notes/MCQs are complete, only the E-Books tab entry is absent.

## Regenerating

Source data:

- `scripts/lib/class11-science.mjs` + `class11-biology.mjs` (PCMB, shared)
- `scripts/lib/class11-languages.mjs` (CBSE Hindi/English, BSEB Urdu raw)
- `scripts/lib/class11-bseb-languages.mjs` (BSEB Hindi Digant, BSEB English Rainbow)
- `scripts/lib/class11-cbse-urdu.mjs` (CBSE Urdu Nai Awaz)

```bash
node scripts/generate-class11.mjs
node scripts/sync-and-manifest.mjs
npm run build
```

## Integration points

- Web (`src/main.ts`): `board11` setting, board-aware `isSubjectEnabled`
  (`subjectBoardOf11`), profile CBSE/BSEB selector for Class 11, onboarding
  board-derived subject suffixes.
- Shared (`src/utils/bsebBlueprint.ts`): `baseSubjectIdOf` / `subjectBoardOf` /
  `board11SuffixOf` handle `*10`, `*cb11`, `*bseb11`, legacy `*11`.
- Portal (`src/portal/portalRuntime.js`): board derived from enabled-subject set;
  onboarding subject options follow Class + Board.
- Android (`AppPreferences.kt` etc.): `CORE_SUBJECT_IDS` includes both Class 11
  board sets; legacy `*11` enabled IDs migrate to `*cb11` on read.
