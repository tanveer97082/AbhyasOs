# NEET + JEE PYQ — Current Syllabus Filter (extra syllabus hide)

## Kya hai

- **NEET (UG) track** (`neet_ug`) aur **JEE track** (`jee_main_adv`) dono mein ab:
  1. Official notifications (auto-fetched feed se, section upar)
  2. Saal-wise official PYQ paper PDFs (official links)
  3. **PYQ Practice section** — chapter-tagged questions, **current syllabus only by default**
- Extra-syllabus (deleted chapter/topic) questions data mein rehte hain lekin
  **default hide** hote hain. Card par counter dikhta hai
  ("13 current dikh rahe · 4 extra hide") aur **"Show extra-syllabus PYQs"**
  toggle se user unhe dekh sakta hai. Data delete nahi hota — filter display-only hai.

Code: `src/data/syllabusScope.ts` (deleted lists + classifier),
`src/data/competitivePyqSets.ts` (NEET 17 / JEE 16 tagged questions),
`renderCompetitivePyqHtml` + toggle binder `src/utils/examPackUiShared.ts`.

## Deleted lists ka basis (verified)

### NEET (UG) — NMC rationalised syllabus 2024/25
Deleted **chapters**: Chemistry — States of Matter, Hydrogen, s-Block,
Environmental Chemistry, Solid State, Surface Chemistry, General Principles &
Processes of Isolation of Elements, Polymers, Chemistry in Everyday Life.
Biology — Transport in Plants, Mineral Nutrition, Digestion and Absorption,
Reproduction in Organisms, Strategies for Enhancement in Food Production,
Environmental Issues. Physics mein koi chapter deleted nahi, sirf topics
(Doppler effect, heat engines/refrigerators, forced/damped oscillations,
Reynolds number, geostationary satellites, potentiometer applications,
cyclotron, transistor topics, aadi).

### JEE (Main) — NTA reduced/rationalised syllabus 2024 onwards
Deleted **chapters**: Physics — Communication Systems.
Chemistry — States of Matter, Surface Chemistry, Hydrogen, s-Block,
Environmental Chemistry, Polymers, Chemistry in Everyday Life,
General Principles & Processes of Isolation of Metals.
Mathematics — Mathematical Induction, Mathematical Reasoning.
Plus deleted sub-topics (Doppler, Carnot engine efficiency, potentiometer,
transistor, Rolle/Lagrange theorems, binomial distribution in Probability, aadi).

## History / archive coverage

- **NEET lineage:** AIPMT (CBSE, late 1980s–2015) → NEET-UG first held **2013**
  (CBSE 2013–2018, except 2014–15 AIPMT) → **NTA from 2019**.
  Official online archive (fetched by `scripts/fetch-neet-official.mjs`):
  NTA archive QP sets **2020** (75 sets) + latest notices/keys (2025–26).
  Pre-2019 CBSE/AIPMT papers have no official online archive.
- **JEE lineage:** AIEEE 2002–2012 → JEE Main 2013; IIT-JEE 1961 → JEE Advanced 2013.
  Official online: Advanced archive **2007–present**, Main papers currently published by NTA.

## Chapter-wise Practice (Abhyas pattern) — app ke andar

NEET aur JEE dono cards mein **Chapter-wise Practice** section hai (NTA Abhyas
ke chapter-test pattern par, bina koi external link jode):

- Subject choose karo (NEET: Physics/Chemistry/Biology; JEE: Physics/Chemistry/Maths)
- Us subject ke chapters dikhenge (Class 11 + Class 12, app ke practice bank se —
  Class 11 cb11 banks + Class 12 banks, chapter titles `subjects_index.json` se)
- Chapter select karte hi us chapter ke MCQ questions khulte hain
  (sahi/galat turant + explanation + score; ek chapter mein pehle 25 questions)
- **Current-syllabus filter yahan bhi hai:** purane Class 12 chapters jo
  rationalised syllabus mein deleted hain (jaise Chemistry ke Polymers,
  Surface Chemistry; Physics ka Communication Systems; Biology ke
  Transport in Plants, Digestion and Absorption) unke chapter chips
  default **hide** rehte hain — counter + toggle se dikhaye ja sakte hain.

Note: NTA Abhyas ke asal questions uske official app/portal ke andar sign-in
ke baad milte hain, isliye unhe copy nahi kiya gaya. Upar wala chapter-wise
practice is app ke apne verified practice bank se hai, Abhyas pattern par —
bina koi link jode.

## Timed Mock + Mistake Book loop (NEET/JEE)

NEET aur JEE cards mein chapter-wise practice ke neeche **Timed Mock Test**
section hai (`renderTimedMockSectionHtml` + `initTimedMockSection`):

- **Full Mock:** NEET 180Q (Physics 45 · Chemistry 45 · Biology 90) / JEE 75Q
  (25 per subject), 3 hours, +4/−1. **Quick Test:** 45Q, 45 minutes.
- Ek question ek time par, Prev/Next + palette (answered/current colour),
  live timer (khatam hone par auto-submit), result mein total + subject-wise
  score/correct/wrong/skipped.
- Pool sirf **current-syllabus chapters** se banta hai (`neet_jee_bank` files,
  classified chapters), extra-syllabus chapters mock mein nahi aate.
- **Mistake loop:** mock mein galat hue questions — aur chapter-wise practice
  mein galat hue questions (ek baar per question) — automatically existing
  **Revision Mistake Book** (`recordQuickRevMistake` web /
  `recordMistakeMcq` portal) mein jud jate hain, wahan se Due-Today spaced
  revision mein aate hain. Callback: `onQuestionMistakes` in
  `examPackUiShared.ts`.

## Auto-fetch

- JEE: `node scripts/fetch-jee-official.mjs` → `jee_official_feed.json`
- NEET: `node scripts/fetch-neet-official.mjs` → `neet_official_feed.json`
- Daily GitHub workflow: `.github/workflows/jee-official-sync.yml` (runs both)
