# ABHYASOS — Comparison & Upgradation Plan

**Date:** 26 December 2026  
**Scope:** Side-by-side comparison of **PHP localhost:8000** vs **TypeScript server SPA localhost:5173**, plus a unified 3-phase upgradation plan for the SPA.

---

## 1. Side-by-Side Comparison

| # | Area | PHP (8000) | SPA (5173) |
|---|------|------------|------------|
| 1 | UI & Dark Mode | Basic dark/light theme; cookie banner and modals overlap. | Modern, fast SPA UI + Eye Protection mode; but **TEAM TEST** and **ANALYSIS** cards render white (#fff) in dark mode. |
| 2 | Print / PDF Studio | Not available. | Custom A4 PDF Studio (theory, formula, SVG, PYQs, 1/2 col layout). |
| 3 | Quick Revision | Basic Flip Flashcards (generic #1 titles). | 13 Revision Modes, Pomodoro (15m–60m), VVI Audio Podcast (1.0x–1.5x), Physics Ch 1 has 36 flashcards. |
| 4 | CBT / Quiz | 116 Model Papers; custom generator; dropdown text cut off. | 6 subjects x 26 offline sets, marks/pattern details, BSEB Exam Day Checklist (0/6). |
| 5 | Team Test | Not available. | Live + offline code Team Test UI; but Subject/Pattern dropdown empty (0 options). |
| 6 | URL Routing | Proper paths (/notes, /cbt, /feeds, /leaderboard). | Every section stays on http://localhost:5173/. |
| 7 | Class / Track Coverage | Class 6–12, 79 indexed subjects, Notices/Ebooks, Leaderboard. | Class 12 main 6 subjects (122 chapters) strongly integrated. |
| 8 | Language Consistency | Too much Hindi/English mix. | Better Hindi coverage, but Hinglish mix and bottom nav (Home, Notes) in English. |
| 9 | Guest Session UX | Quick Setup forced (no Skip button); leaked "Welcome, Tanveer". | Clean "Welcome, Student"; but closing Sign In modal (X) leaves user stuck on public landing page. |

---

## 2. Bugs & Gaps on localhost:5173

- **Dark Mode CSS Bug:** On Home, the TEAM TEST card and on CBT page the ANALYSIS / बोर्ड टेस्ट विश्लेषण card show white background; Team Test select/input controls are unstyled.
- **Empty Dropdown:** TEAM TEST Subject/Pattern dropdown shows 0 options (on both Competition and Board).
- **Sign In Modal Trap:** Opening Sign In from Guest dashboard and closing it (X) leaves the user stuck on the public landing page — no direct button to return to dashboard.
- **Consent Checkbox:** Login modal's "18+ / अभिभावक की अनुमति" checkbox is pre-checked.
- **Missing URL Routing:** URL does not update when opening CBT, Quick Revision, Library/Notes.
- **Side Menu Footer:** Shows "AbhyasOS v2026.12.x · Build —" (build number missing) and an unnecessary robots.txt link.
- **Grid Issue:** Quick Revision 13-mode grid — "मिस्टेक (0)" wraps alone to the 3rd row (orphan item).

---

## 3. Unified Upgradation Plan

### Phase 1: Critical Fixes (Turant Fix Karein)

**1. Dark Mode & Team Test Fix (5173):**
- Style TEAM TEST and ANALYSIS cards using dark theme CSS variables.
- Dynamically populate Subject/Pattern dropdown based on selected Exam + Class.

**2. Auth & Navigation Flow (5173 + 8000):**
- On 5173, closing the Sign In modal should return the user to the previous view/dashboard.
- Keep the 18+ consent checkbox unchecked by default.
- Verify Admin Panel auth guard and working Log Out endpoint on PHP (8000) backend/auth if being reused.

**3. Client-Side Routing (5173):**
- Add React Router (or history routing) so /notes, /cbt, /revision, /library get real URLs and the browser Back button works correctly.

### Phase 2: Feature Merge (Best of Both Worlds)

**1. Bring PHP's missing modules into 5173:**
- Notices & Official Ebooks (/feeds) with correct official URLs (nta.ac.in, navodaya.gov.in).
- Syllabus & Exam Calendar — "days" unit, readable dates (20 Jan 2027), and class-synced countdown.
- Topper Leaderboard with proper Hindi-localized headers.

**2. Avoid repeating PHP data/rendering bugs in 5173:**
- Strict `dir="rtl"` and proper Nastaliq font styling for Urdu Literature.
- Remove wrong JEE tags from Class 10 Biology; replace generic flashcard titles (#1, #2) with real topic names.

### Phase 3: Polish & i18n Cleanup

**1. Single i18n Dictionary:**
- Move bottom nav (Home, Notes → होम, नोट्स), "1d · दिन की स्ट्रीक", and Team Test/Analysis Hinglish text under a clean Hindi/English toggle.

**2. Layout & Build Polish:**
- Balance the Quick Revision 13-mode grid so "मिस्टेक (0)" does not orphan.
- Remove the robots.txt link from the side menu footer and inject the real build version.

---
