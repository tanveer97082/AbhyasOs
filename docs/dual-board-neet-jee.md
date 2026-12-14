# Board + NEET/JEE (Dual) — Appearing Students ke liye Merged Dashboard

Track id: `board_neet_jee` ("Board + NEET/JEE (Dual)", category: Competitive Entrances).
Renderer: `renderDualDashboardHtml` + `initDualSyllabus` (`src/utils/examPackUiShared.ts`),
web (`src/main.ts`) aur Android portal (`src/portal/portalRuntime.js`) dono mein.

## Kya milta hai dashboard par

1. **Common NCERT progress** — Class 11+12 ke Physics/Chemistry/Maths/Biology
   chapters (app ke completed-chapters data se, subject-wise bars ke saath:
   Physics/Chemistry = Board+NEET+JEE, Biology = Board+NEET, Maths = Board+JEE).
   Uske neeche **per-exam progress rings**: Board % (116 chapters), NEET %
   (80 current-syllabus chapters), JEE % (75 current-syllabus chapters) —
   har ring sirf usi exam ke current chapters par calculate hota hai
   (deleted chapters us exam ke denominator se bahar), completed chapters
   wahi existing completion data se gine jate hain (`classifySyllabusScope`).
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

## Daily dual targets (#4)

Dual dashboard par **Today's Dual Targets** checklist hai (live daily progress
se: aaj ke completed PCMB chapters, aaj ke tests/mocks, aaj ke revision cards
vs `targetPlan.cardsGoal`). Web aur portal dono compute karte hain.

## Chapter-wise practice speed (#5)

NEET/JEE chapter-wise section ab **lazy per-subject** load karta hai:
subjects index pehle, subject select karne par sirf us subject ki 2 bank
files fetch hoti hain (`loadAbhyasSubject` cache; full load sirf mock start
par hota hai). Pehle saari 6 files (~40MB) ek saath load hoti thi.

## Time-per-question analysis (#6)

- Chapter-wise practice: har answer ka samay record hota hai — score ke
  neeche live **avg/fastest/slowest** line.
- Timed mock result: avg time/question (ideal ke saath), aur Abhyas-style
  categories — **Correct in-time / Correct overtime / Wrong in-time /
  Wrong overtime / Skipped** (overtime = ideal time ke 1.5× se zyada).

## Notices unread badge (#7)

🔔 tab/entry par total unread = Board unseen + JEE feed unseen + NEET feed
unseen. Feed notices dekhne par seen mark ho jate hain (localStorage set).
Web topbar/menu badge bhi yahi total use karta hai; portal dashboard entry
button par bridge board-count + feed count mila kar badge dikhta hai.

## Revision section bhi dual-enabled hai

Existing **Quick Revision (fast revision) tab** mein Dual track par ek banner
aata hai: Class 11 + Class 12 ke Physics/Chemistry/Maths/Biology subject chips
(ek click mein subject switch) aur current chapter ke **Board ✓ · NEET ✓/✗ ·
JEE ✓/✗** tags. Isse appearing student ek hi revision system se board +
entrance dono ki taiyari karta hai — alag revision system nahi banaya gaya.
(Android portal revision view mein bhi yahi banner/chips hain.)

## Performance Analysis (saare methods, teeno jagah)

Shared renderer `renderAnalysisDashboardHtml` + attempt store
(`loadAttempts`/`recordAttempts`, localStorage `abhyasos_attempt_history_v1`,
last 800 attempts) — chapter-wise practice, timed mocks aur board tests
(teeno) se attempts record hote hain (sahi/galat, samay, chapter, batch).

Dashboard par dikhai dene wale methods:

1. **Chapter mastery heatmap** — subject·chapter wise accuracy chips
   (lal <50% · peela 50–70% · hara ≥70%), chip click → us chapter ke Notes.
2. **Weakest chapters** — accuracy ascending (min 3 attempts), Notes/Revise buttons.
3. **Weakest topics** — topicCode/topic-wise galatiyon ki ginti.
4. **Speed vs accuracy quadrant** (per subject): Strong / Careless /
   Time-pressure / Concept gap (avg time vs overall avg time × accuracy ≥70%).
5. **Error patterns** — galat answers: Careless (<10s) · Concept gap ·
   Time-pressure (>120s).
6. **Mock score trend** — batch-wise score% ki line (2+ mocks par).
7. **False-completion alerts** — chapter "done" mark hai lekin ≥5 attempts
   mein accuracy <50% hai, to warning + Revise button.

Placements: Dual dashboard (scope: all), NEET/JEE official cards
(scope: exam-wise), aur **board Tests page** (scope: board) — web aur
Android portal dono mein. Board test submit par counted MCQs automatically
attempts mein judte hain.

## Daily targets, countdowns, mentor access aur attempt sync

- **Daily dual targets (#4):** dashboard checklist — Board chapter (Notes) ·
  Entrance practice (test/mock) · Revision cards — live daily progress se.
- **Exam countdowns (#3):** Board/NEET/JEE ke liye apni tareekh set karein
  (date input, device par save); dashboard par "din bache" chips dikhte hain,
  NEET/JEE cards par bhi us exam ki countdown chip aati hai.
- **Mentor auto-access (#4-modified):** student ka dual progress
  (Board/NEET/JEE % rings + sabse kamzor 3 chapters) har vault sync par
  automatically `district_roster` summary mein jud jata hai — mentor ko
  kuch bhejna nahi padta; Mentor Hub ki roster table mein har student ke
  neeche 🎯 Board/NEET/JEE % aur sabse kamzor chapter dikhta hai.
- **Attempt sync (#5-optional):** attempt history (last 300) student vault
  payload mein sync hoti hai aur dusre device par merge ho jati hai
  (dedupe by id). Android portal mein attempts quickRev JSON ke saath
  piggyback sync hote hain (`attemptHistory` field, load par merge).
- **Score prediction (analysis ke andar):** mock batches se mean ± spread
  range, ya practice accuracy ±10 — hamesha "estimate only" disclaimer ke saath.

## Team Test (group exam) — dashboard/tests ke top par

Team Test koi gehra menu nahi hai: **Dashboard ke top par prominent hub card**
(countdown ke just baad, har track par) aur **Tests tab ke landing par**
dikhai deta hai. NEET/JEE cards ke mock section se bhi wahi hub milta hai.
Ek hi merged design hai (alag phases nahi):

- **Online mode (web):** host room banata hai → unique 6-char code
  (`12N-XXXXXX` format: Class + Exam letter + random) Firestore `exam_rooms`
  doc mein save hota hai (code collision par naya code banta hai) → dost code
  daal kar lobby mein aata hai (app **standard verify** karta hai: room ki
  class/exam uski profile class se match na ho to join block; seat full ya
  room expire (24h) ho to bhi block) → host Start dabata hai to sabka
  timer synced (`startAt`) → submit par scores room mein, team total auto.
- **Offline mode (net nahi / Android portal abhi):** lamba code (config +
  seed + checksum) banta hai — WhatsApp par text ki tarah bhejo, dost app
  mein paste kare to checksum + standard verify karke wahin se test ban
  jata hai (banks bundled hain, seed same = questions same). Result code
  se host team total jodta hai. Net wapas aaye to pending results room mein
  sync ho sakte hain.
- Android portal mein bhi online mode hai: naya native bridge
  (`teamRoomUpsert`/`teamRoomFetch`/`teamDocUpsert` Kotlin, Firestore SDK
  direct — koi admin gate/confirm dialog nahi; sirf signed-in student apna
  room bana/join kar sakta hai). Bridge na ho purane APK mein to wahi
  offline code fallback automatic hai. Web aur Android dono ek hi
  `exam_rooms` collection use karte hain, isliye web-hosted room Android
  se join ho sakta hai aur ulta bhi. (Team methods StudyPortalBridge par
  hain, isliye dashboard ke saath-saath Tests WebView mein bhi online
  team chalti hai; member ki pehchan Firebase googleUid se hoti hai
  jab available ho, warna device id — offline fallback har case mein
  automatic hai.)

- **Admin workspace:** Admin Dashboard mein saare questions bina skip
  dikhte hain — chapter MCQs + expected2027 + practice banks +
  `neet_jee_bank` (12 exam files) + competitive PYQ sets + imported/cloud
  (dedup key ab source-scoped `uid` hai, isliye NEET/JEE same-id
  questions bhi alag dikhte hain). Portal admin mein bhi wahi saare
  sources (practice bank bridge se, NEET/JEE banks fetch se, PYQ sets
  shared data se) subject list mein milte hain. Naya **Team Rooms tab**
  bhi hai jisme live/lobby rooms, members aur unke scores dikhte hain
  aur admin room delete kar sakta hai.

## Question Report (har question par 🚩)

Har question card par **🚩 Report** button hai — chapter-wise practice,
PYQ sets, timed mocks, **board CBT tests** aur **flashcards** sab mein.
Report form mein: sawal ka snapshot, **reason select** (wrong answer /
wrong question / out-of-syllabus / typo / diagram / level / other),
**detail likhne ka box**, sahi jawab kya hona chahiye (optional), naam
(optional). Report device par queue hoti hai aur Firebase
`question_reports` mein jati hai; admin dashboard ke Crash & Glitch
section ke neeche **Question Reports list** mein dikhti hai.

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
