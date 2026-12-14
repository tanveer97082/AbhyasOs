# PCMB All-Types Question Bank — NEET/JEE only, exam-wise levels (≥3000/subject)

Generator: `scripts/generate-pcm-alltypes.mjs`

```bash
# NEET/JEE-only banks (>=3000 per subject-level, exam-wise levels) + restore board banks:
node scripts/generate-pcm-alltypes.mjs --neet-jee [--target-subject=3000] [--keep-board]
# Board banks only (>=105/chapter, previous behaviour):
node scripts/generate-pcm-alltypes.mjs [--reset]
```

## Scope

The large generated banks live **only inside NEET/JEE sections**
(`notes_data/neet_jee_bank/<neet|jee>-<subject><11|12>.json`, 12 files).
Shared board `practice_bank` files were restored to their original authored
sets (generated `-at-` items stripped), so board Fast Revision/tests are
unchanged. Physics/Chemistry now have **separate NEET and JEE files** because
their level differs by exam; Biology is NEET-only, Mathematics JEE-only.

## Level system (every question has `level` + `examLevel`)

- Generated questions are level-tagged by construction:
  direct term/definition & verbatim statements = **easy**,
  reverse definition→term / false-statement traps / word fill-blanks = **normal**,
  statement-combos with a false statement, Assertion–Reason (explains / R-false),
  Match, and "Which statement is NOT correct" twists = **hard**.
- JEE cycle intentionally weights hard generators (statement, AR, inverted,
  match) so JEE files are hard-heavy; NEET cycle weights direct NCERT recall
  so NEET files are normal-heavy. Legacy authored questions are mapped from
  their existing difficulty/layer fields (easy→easy, ncert→normal,
  vvi/layer3→normal for NEET / hard for JEE, hard/layer4→hard, numeric-option
  questions→normal/hard).
- Verified distributions (examples): `neet-physics11` easy 252 / normal 2077 /
  hard 751 · `jee-physics11` easy 250 / normal 892 / hard 1938.

## Verified counts (independent check)

All 12 files ≥3000 questions (3051–3117), every chapter ≥163 questions,
every file contains all types (mcq, true-false, fill-blank, statement,
assertion-reason, match). Board banks contain 0 generated items after the
`--neet-jee` run.

## Runtime

NEET/JEE chapter-wise section (`loadAbhyasChapterData` in
`src/utils/examPackUiShared.ts`) loads the exam-specific file first
(fallback: board practice bank), groups by chapter from `subjects_index`,
and filters by **level chips (All/Easy/Normal/Hard with counts)** plus the
existing current-syllabus (extra hidden) chapter filter. Each question shows
type + level tags. The small tagged PYQ sets in `competitivePyqSets.ts` also
carry `level` (easy/normal/hard) and show the same tags.

Facts come only from the app's own NCERT chapter notes. These are
pattern/topical drills generated from the app notes — not a copy of any
external question bank or official paper. Re-running `--neet-jee` is
deterministic/idempotent.

## Chemistry numericals (level-up)

`scripts/add-chemistry-numericals.mjs` (`npm run add:chem-num`, run after
`--neet-jee`) appends systematic calculation questions to the four chemistry
banks **per Physical Chemistry chapter**: mole↔mass, molarity (±),
dilution (±), % composition (Basic Concepts/Solutions); Bohr energy/radius/
transition, de Broglie, photoelectric threshold (Atomic Structure);
ΔG = ΔH − TΔS, ΔU = q + w, Hess sums (Thermodynamics); oxidation numbers
and n-factor equivalent mass (Redox); bond order (Bonding); pH/pOH
(Equilibrium); ΔTf/ΔTb, osmotic pressure, relative lowering (Solutions);
EMF and Faraday deposition/conductivity (Electrochemistry); half-life and
initial-rates order (Kinetics); Kp = Kc(RT)^Δn (Equilibrium/Kinetics).
NEET versions are direct-formula (mostly normal); JEE versions add
two-step mass→moles→molarity items (hard).

Verified totals after append (**≥500 numericals per chemistry file**):
neet-chemistry11 3656 (628 numericals across 6 physical chapters),
neet-chemistry12 3782 (680), jee-chemistry11 3688 (672),
jee-chemistry12 3786 (686) — every question carries
`qtype: "numerical"`, its `level`, and `examLevel`. (Earlier the count was
low because templates only covered Basic Concepts/Solutions/Electro/
Kinetics/Equilibrium chapters with a small set of value-tuples; systematic
enumeration over value combinations per physical chapter is the fix.)
