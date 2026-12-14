# Board + NEET/JEE (Dual) — Appearing Students ke liye Merged Dashboard

Track id: `board_neet_jee` ("Board + NEET/JEE (Dual)", category: Competitive Entrances).
Renderer: `renderDualDashboardHtml` + `initDualSyllabus` (`src/utils/examPackUiShared.ts`),
web (`src/main.ts`) aur Android portal (`src/portal/portalRuntime.js`) dono mein.

## Kya milta hai dashboard par

1. **Common NCERT progress** — Class 11+12 ke Physics/Chemistry/Maths/Biology
   chapters (app ke completed-chapters data se, subject-wise bars ke saath:
   Physics/Chemistry = Board+NEET+JEE, Biology = Board+NEET, Maths = Board+JEE).
2. **Quick actions** — Notes, Quick Revision, Tests/PYQ tabs.
3. **Dual revision plan** — Board chapter ke saath usi chapter ki PYQ/revision
   ka simple weekly rhythm (static guidance, personalised plan nahi).
4. **Merged Syllabus table** — subject-wise chapters with ticks:
   `Board ✓ · NEET ✓/✗ · JEE ✓/✗`. Ticks `syllabusScope.ts` classifier se
   aate hain (NEET: NMC rationalised; JEE: NTA rationalised deleted lists).
   Deleted chapters (extra-syllabus) rows default **hide** hain — counter +
   toggle se dikhaye ja sakte hain (data delete nahi hota).

## Notes linking (point 2/3)

Merged syllabus app ke **existing Class 11 (CBSE) + Class 12 notes** se banta hai
(`subjects_index.json`: `physicscb11`…`mathematicscb11` + `physics`…`mathematics`),
isliye koi naya notes content duplicate nahi kiya gaya. Har chapter row par:

- **📚 Notes** button → usi subject/chapter ka existing Notes reader khulta hai
  (web: `ensureSubjectLoaded` + reader mode; Android: `openChapterNotes` bridge).
  Reader mein pehle se maujood topic/subtopic sections aur official NCERT
  diagrams/diagram-lab content jaisa hai waisa hi milta hai.
- **🔁 Revise** button → us subject ki Quick Revision (`qrSubjectId` set karke;
  Android: `openRevisionTab` bridge).

## Flow (appearing student)

1. Onboarding/Settings mein track **Board + NEET/JEE (Dual)** chunein.
2. Dashboard par common progress + merged syllabus dekhein.
3. Chapter row se Notes padhein → wahi chapter Revision tab mein revise karein
   → NEET/JEE track par PYQ practice (current-syllabus filter ke saath).
4. Board exam pattern ke liye existing Board tracks/model papers waise hi
   available hain; Dual dashboard common base par nazar rakhta hai.

## Revision section bhi dual-enabled hai

Existing **Quick Revision (fast revision) tab** mein Dual track par ek banner
aata hai: Class 11 + Class 12 ke Physics/Chemistry/Maths/Biology subject chips
(ek click mein subject switch) aur current chapter ke **Board ✓ · NEET ✓/✗ ·
JEE ✓/✗** tags. Isse appearing student ek hi revision system se board +
entrance dono ki taiyari karta hai — alag revision system nahi banaya gaya.
(Android portal revision view mein bhi yahi banner/chips hain.)

## Notifications page (apna page, dual-enabled)

Bottom nav mein alag **🔔 Notices** tab/page hai (drawer ke alawa):

- **Teeno sources ek page par:** Board (BSEB/feed sync) + JEE feed + NEET feed,
  filter chips: All / Board / JEE / NEET.
- Har notice card mein **poori detail**: category, circular no., date, title,
  summary, aur dusri bhasha mein poori jankari `<details>` mein.
- Card ke **neeche source line**: `📄 Source (Official PDF): <poora PDF link>`
  — link par tap karke official PDF khulta hai.
- **Auto-update:** page khulte hi feeds auto-fetch hote hain (pehle GitHub par
  daily auto-sync hua latest feed, phir bundled feed fallback).
- **Manual fetch:** page par **🔄 Refresh / Fetch Now** button hai — admin
  ke bina koi bhi student tab karke abhi fresh fetch kar sakta hai.
  (Board notices ka admin publish flow pehle se admin workspace mein hai;
  yeh page usi sync ko sabke liye manual refresh ke saath dikhata hai.)
- Android portal mein bhi `mode=notices` page hai (JEE/NEET feeds + board
  notices drawer kholne ka button); Kotlin `safeMode` whitelist mein
  `"notices"` add kiya gaya hai.
