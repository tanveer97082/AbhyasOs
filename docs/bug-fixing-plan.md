# AbhyasOS UI/UX & Engineering Improvement Plan

**Version Reviewed:** v2026.12.29.191436 (Build 100346)

---

## Phase 1: Critical Fixes (P0 - Turant)

1. **Admin Session & Auth Error (HTTP 401):** Fresh login ke baad Background Jobs mein jo HTTP 401 error aata hai, uska token refresh/lifecycle logic fix karein. Admin endpoints ke liye auth interceptor aur silent retry add karein.

2. **Admin Panel Button Routing:** Admin Command Dashboard par Admin Panel button ko sahi Admin Panel route se map karein (abhi ye Vidyarthi Profile khol raha hai).

3. **White-on-White Contrast Bug (Student Dashboard):** Notification card (Soochna page kholein) par white background aur white heading text ka contrast mismatch fix karein. Dark theme tokens use karein.

4. **Security & Server Info Exposure:** Production build mein Admin Dashboard se PHP 8.3.6 version string aur internal server metadata hata dein.

---

## Phase 2: Navigation, Layout & State Polish (P1 - 1 se 2 Hafte)

1. **Navigation Trap Fix:** Test va Pariksha Set screen par top bar (back/hamburger button) aur bottom navigation bar restore karein taaki user screen par na phase.

2. **Smart Revision Screen Layout:** Bottom ke Pichhla aur Agla buttons ko safe-area padding aur bottom nav offset dein taaki wo navigation bar ke peeche na katein. Smart Anti-Repeat badge ka icon overlap fix karein. Loading skeleton add karein taaki 2 second ki black screen na dikhe.

3. **Floating Pill & Sticky CTA Overlap:** Student Dashboard par floating View: Student pill ko draggable banayein ya bottom corner se hata kar top bar mein integrate karein. Vidyarthi Profile par sticky Profile Sahejein button ke neeche proper scroll padding dein.

4. **Horizontal Clipping Fixes:** Dashboard countdown pills, Test Itihas subject filters, Jeev Vigyan test tabs, aur Revision mode tabs mein proper right padding, edge fade gradient, aur snap-scrolling lagayein.

5. **Login & Onboarding UX:** Login screen ka white IME/keyboard bar dark theme ke saath match karein. Policies modal ke close (X) button ka touch target minimum 48x48dp rakhein aur back karne par form inputs preserve karein. Onboarding mein real user name (Tanveer Alam) pre-fill karein.

6. **CTA Hierarchy & Empty States:** Account modal mein Email OTP aur Send OTP buttons ko alag visual hierarchy (Primary vs Secondary) dein. 0 test par 100% progress bar dikhane ke bajay clean empty state illustration aur Call-to-Action dikhayein.

---

## Phase 3: Design System & Consistent Localization (P2 - 2 se 3 Hafte)

1. **Single Language Strategy (DECIDED):** Poori app ke liye **clean Hinglish** ek consistent language rule ke taake decide kiya gaya — kyunki codebase aur existing i18n strings (fn.t() system) zyadatar Hinglish mein hain. Devanagari pure Hindi ya Hinglish mein se Hinglish chuna gaya hai taake existing strings aur user familiarity bani rahe. Central i18n string file pehle se bani hui hai (exam_portal.js mein fn.t() system + fn.t(en, hi) pairs).

2. **Untranslated Screens Fix:** Bottom nav ka Community tab, poori Community Chat screen, Admin Command Dashboard, Aasan Bhasha Tutor, Model Paper descriptions, aur login/welcome toasts ko localize karein.

3. **Microcopy & Grammar Bugs:** Settings mein double title aur signed-in hone par galat Sign in label fix karein. 1 checks jaise pluralization bugs ko sahi karein.

4. **Visual Consistency:** Dark mode color palette, typography scale, spacing grid (8dp system), aur button states (default, pressed, disabled, loading) standardize karein.

---

## Deep Interactive Testing Update (Phase 4: Crash, Exam & Flow Fixes)

### 1. Critical App Crashes (P0)

- Admin Command Dashboard par Student View button dabane par app pehli koshish mein crash hokar Android home screen par band ho gayi.
- Admin Command Dashboard par top-left Hamburger Menu dabane par app crash ho gayi (aur ek attempt mein drawer ki jagah Student Profile/Admin Console khul gaya). Inka null-check aur route handling turant fix karein.

### 2. Smart Revision Deep Flow Bugs (P1)

- Flashcard body (`palatne hetu tap`) directly tap karne par flip nahi hota; sirf Uttar button se flip hota hai. Gesture/tap listener fix karein.
- Kathin / Theek / Aasan ratings se card aage badhta hai (`Theek`: 1->2, `Aasan`: 2->4), lekin `Yaad: 0 / Dohrayein: 0` aur `22/22 naye card baki` counters update nahi hote. State persistence fix karein.
- Rikt Sthan mein neeche ka feedback banner nav bar ke peeche kat raha hai, aur Milan Karein mein lambe options `...` se truncate ho rahe hain.
- Mistake (`Sutra evam Talika Abhyas`) mein `Titli (Butterfly)` ke answer mein `Ghoda (Horse)` ka data merge ho raha hai — data mapping saaf karein.

### 3. Notes & E-book Reader Issues (P1)

- Chapter A4 note reader khulne par 3-4 second tak blank white screen dikhti hai — skeleton loader lagayein.
- Topic pills (`1. 1.1 Jeevankal...`) bina ellipsis ke truncate ho rahe hain.
- In-app `<` back button respond nahi karta, aur hardware back chapter list skip karke seedha Subjects screen par le jaata hai.

### 4. Live Exam / Test Flow Issues (P0/P1)

- Live 70M Board Exam ke dauran bhi bottom navigation bar dikhta rehta hai, jo Option D (`Haemoglobin`) ko overlap/clip kar raha hai. Exam mode mein full-screen (immersive) layout use karein aur bottom bar hide karein.
- Exam Security modal mein `70 ank · koi -v...` aur live exam mein `Khand C: 5M` right edge par clip ho raha hai.
- `2018-2027 Model va Board Paper` mein `35 setup, model va set-up sets` wording ko natural banayein.

### 5. Admin Console & Readability Fixes (P2)

- Top tab bar mein `Leaderb...` clip ho raha hai.
- Firestore Security Rules box mein `rules_version` overlap ho raha hai aur bottom line kat rahi hai.
- Collection Explorer hint mein List likha hai jabki button ka naam Load hai.
- Bright green buttons par white text aur dark red/green badges par dark text ka contrast improve karein (WCAG AA standard).
