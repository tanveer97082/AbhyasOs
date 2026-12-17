# Social Science + Sanskrit — Class 6–10 (implemented 2026-12-17)

New subjects added for Classes 6–10, following the exact pipeline of the
existing Class 6–9 science/languages data (`scripts/generate-classes-6to9.mjs`
pattern, fact format `[termHi, termEn, defHi, defEn]`).

## Subjects (10 new index entries, 66 total)

| Subject ID | Class | Content |
|---|---|---|
| `socialscience6` | 6 | NCERT *Exploring Society: India and Beyond* (NCF-SE 2023) — 14 chapters in 5 themes |
| `socialscience7` | 7 | Our Pasts-II (Hist. 9 retained) + Our Environment (Geo. 7) + Social & Political Life-II (Civics 9) = 25 |
| `socialscience8` | 8 | Our Pasts-III (Hist. 8 retained) + Resources & Development (Geo. 6) + Social & Political Life-III (Civics 10) = 24 |
| `socialscience9` | 9 | India & Contemporary World-I (5) + Contemporary India-I (6) + Democratic Politics-I (5) + Economics (4) = 20 |
| `socialscience10` | 10 | India & Contemporary World-II (5) + Contemporary India-II (7) + Democratic Politics-II retained (5) + Understanding Economic Development (5) = 22 |
| `sanskrit6` | 6 | Ruchira Bhag 1 — 15 lessons (Shabdaparichaya, Vidyalayah, Vrikshah …) |
| `sanskrit7` | 7 | Ruchira themes + grammar (shabdarup, dhaturup, sandhi, karaka intro) — 12 chapters |
| `sanskrit8` | 8 | Ruchira-III core lessons (Gitasugita, Digi Bharatam, Manjulamanjusha…) + grammar — 12 |
| `sanskrit9` | 9 | Shemushi-I lessons (Bharativasantagitih … Vangmanahpranasvarupam) + grammar — 12 |
| `sanskrit10` | 10 | Shemushi-II lessons (Mangalam … Anyoktayah) + grammar — 12 |

168 chapters total. Per chapter: bilingual notes (overview, key-point
groups, definitions, term table, full-notes HTML), 16 MCQs (2 per fact),
3 short + 2 long subjective. Practice banks add 4 MCQs per chapter
(672) => ~3,360 new MCQs. No model papers for the new subjects (sync gate
model-paper checks stay scoped to the Class 12 seven).

## Files

- Authored data: `scripts/lib/class{6..10}-sst.mjs`,
  `scripts/lib/class{6..10}-sanskrit.mjs`
- Generator: `scripts/generate-sst-sanskrit.mjs`
  (`node scripts/generate-sst-sanskrit.mjs`, then `npm run sync:android`)
- Generated (android assets = source of truth, mirrored to `public/` by sync):
  `notes_data/class{6..10}/socialscience|sanscrit/chNN.json`,
  `notes_data/practice_bank/socialscience{6..10}.json`,
  `notes_data/practice_bank/sanskrit{6..10}.json`,
  entries appended in `subjects_index.json` + `official_ebooks.json`
  (best-effort NCERT codes, same convention as the 6to9 generator)

## App integration

- `src/utils/subjectScopeShared.ts`: CLASS6–10 subject ID lists extended
  (single source used by both web and portal shells).
- `src/utils/bsebBlueprint.ts`: `baseSubjectIdOf` regex extended with
  `socialscience|sanskrit`.
- Android `AppPreferences.kt`: `CORE_SUBJECT_IDS` extended per class;
  Social Science joins `MEDIUM_SWITCHABLE_SUBJECTS` (Hindi/English medium);
  `baseSubjectIdOf` regex extended. Sanskrit stays single-medium like
  Hindi/Urdu.
- Admin Questions sync picks the new practice banks up automatically
  (it iterates `subjects_index`).
- Note: the matching one-line regex in `profileBuilderShared.ts`
  (`baseSubjectOfId`) is intentionally left to ride with the parallel
  feature-entitlements batch that also touches that file — it is already
  present as an unstaged change in the working tree.
