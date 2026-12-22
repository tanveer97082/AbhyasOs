# AbhyasOS Web — Complete Analysis + Pre-Login Rebuild Plan

Date: 2026-12-22 · Scope: web version (`apps/web`) · Status: **Integrated into production** (2026-12-22, see §7) — prototype kept at `index.html` in this folder for reference.

## 1. Project map (web version)

| Area | Location | Notes |
|---|---|---|
| Entry | `apps/web/index.html` | `#app` div + module script; default `data-theme="abhyas-dark"` |
| App controller | `apps/web/src/main.ts` | 31,196 lines — render + state + all bindings (dashboard, notes, CBT, revision, auth gate, onboarding) |
| Styles | `apps/web/src/style.css` → `styles/00…10-*.css` | 00 tokens/themes, 01 base shell, 02 dashboard/notes/print, 03 math/settings/AI/notices, 04 headers/quiz/wizard, 05 mobile/reader, 06 diagram lab/CBT, 07 CBT themes/history/Firebase, 08 focus shield/PDF/audio/**brand + auth gate**, 09 admin workspace, 10 study layout |
| UI modules | `apps/web/src/ui/` | `abhyasBrand.ts` (logo + 20 tracks), `dashboardPage`, `cbtPage`, `revisionPage`, `settingsPage` (onboarding storage keys), `firebaseCloudModals/Panels`, `printStudioModal`, `notices*`, `studentAvatars`, `cookieConsentBanner` |
| Services | `apps/web/src/services/` | `masterFirebase` (Google/email auth), `studentVaultService` (AES-GCM vault), `topperService`, `otpService`/`otpVerificationService` (WhatsApp), `appDownloadService`, entitlements/feature control, crash reporter, update router |
| Brand | `ui/abhyasBrand.ts` | Emblem: “A” whose base opens into a book + waves, star sparkle. Colors `#09090B / #2563EB / #10B981 / #06B6D4` |
| Portal (Android WebView) | `apps/portal/` | `portalRuntime.js` (20,970 lines) + `portal.css` share the same `theme-palette.css` |
| Static pages | `apps/web/public/` | `about-us.html`, `contact.html`, `privacy-policy.html`, `terms.html`, `pages.css`, `page-theme.js`, `theme-palette.css` |
| Build | root `package.json` | `npm run dev` (Vite :3000), `npm run build` (portal + sync manifest + vite build), `npm run lint` (tsc) |

Product surface after login: Dashboard · Library (A4 notes + NCERT/BSEB e-books) · CBT/Quiz · Quick Revision (+ Diagram Lab) · Notices · Settings · Leaderboard/Topper lounge · Print Studio · AI tutor/OCR.

## 2. Entry flow (what a visitor actually sees)

```
index.html ──► renderAuthCheckingSplashHtml()      (session check splash, #09090B)
            │
            ├─ authReady && !profile && !guest ──► renderAuthGateHtml()   ◄── PRE-LOGIN PAGE
            │     • topbar (logo, Courses / How It Works / About / Contact, EN/HI toggle, Sign In)
            │     • hero: badge → headline → lead → Try Mock / Preview Notes → 4 stats
            │     • sign-in card: guardian consent → Google → email/password →
            │       Sign In / Create Account / Forgot → optional WhatsApp OTP → Guest browse → legal
            │     • below: 4 features · Android app card · Courses (4) · How it works (3) · trust items
            │
            ├─ profile fetch failed (signed in) ──► renderAuthProfileRetryHtml()
            │
            └─ signed in / guest ──► Dashboard shell
                    └─ first run (!isOnboardingDone) ──► 3-step Onboarding Wizard
                          Step 1 name + district + medium/language + avatar
                          Step 2 goal category + board/class/stream + track + subjects
                          Step 3 target score + daily-goal sliders (tier banner)
```

Bindings that **must not be renamed** on integration: `btnAuthGateGoogle`, `btnGateSignIn`, `btnGateSignUp`, `btnGateForgot`, `btnGateGuestBrowse`, `btnGateLangToggle`, `btnGateTryMock`, `btnGatePreviewNotes`, `btnGateSendWa`, `btnGateVerifyWa`, `inpGateEmail`, `inpGatePassword`, `inpGatePhone`, `inpGateWaCode`, `chkGateGuardianConsent`, `gateAuthStatus` (`bindAuthGateEvents`, main.ts:23179). Consent logic: buttons get `.auth-gate-btn-pending` until `state.fb.guardianConsentChecked` (main.ts:22849).

## 3. Theme / colour-palette system

Single source of truth: `apps/web/public/theme-palette.css` (imported by `00-tokens-and-themes.css`, shared with the Android portal). 7 palettes, token names `--bg-app/--bg-card/--bg-elevated/--text-primary/--text-secondary/--border-subtle/--accent-primary/--accent-secondary/--accent-spark/--brand/--brand-dark/--brand-soft/--brand-ink/--ok/--warn/--danger` (+ `-ink/-soft` variants):

| Palette | `--bg` | Card | Brand | Accent 2 | Accent 3 | Character |
|---|---|---|---|---|---|---|
| **Obsidian Dark** (default) | `#09090B` | `#111318` | `#2563EB` cobalt | `#10B981` emerald | `#06B6D4` cyan | night study, logo-matched |
| Studio Light | `#F8FAFC` | `#FFFFFF` | `#2563EB` | `#059669` | `#0891B2` | crisp day |
| Cyber | `#050505` | `#0D0D10` | `#FACC15` yellow | `#22D3EE` | `#F43F5E` crimson | high-contrast black |
| Eye-Shield | `#080705` | `#12100C` | `#D97706` amber | `#F59E0B` | `#F59E0B` | zero-blue-light night |
| Editorial | `#FAF8F5` | `#FFFFFF` | `#2563EB` | `#059669` | `#0891B2` | ivory paper, serif headings |
| Sepia | `#F4ECD8` | `#FBF6EA` | `#1D4ED8` | `#059669` | `#0E7490` | parchment comfort |
| Midnight Slate | `#0B1120` | `#131C31` | `#3B82F6` | `#10B981` | `#06B6D4` | navy glass |

Status colours are per-palette too (`--ok/--warn/--danger` + soft/ink variants), so a palette switch re-skins buttons, errors, badges and the onboarding wizard at once.

### Theme Designer output (AntiGem)

Created + applied custom theme **“AbhyasOS Obsidian”** (`custom_abhyasos_obsidian`, readability: ok) mapping Abhyas tokens → AntiGem seeds:
background `#09090B`, surface/card `#111318`, surface_variant `#181B22`, on_background `#F8FAFC`, on_surface_variant `#94A3B8`, primary `#2563EB` (derived container `#192B50`, on-primary white), secondary `#10B981`, tertiary `#06B6D4`, success `#10B981`, warning `#F59E0B`, danger `#EF4444`, info `#38BDF8`, code_bg `#0B0E14` + syntax set (keyword `#7DD3FC`, string `#6EE7B7`, number `#FCA5A5`, function `#C4B5FD`, type `#FBBF24`, comment `#94A3B8`).

## 4. Pre-login (Auth Gate) audit

**Strengths**
- Real hierarchy: value proposition (headline/lead/stats) before the form; Guest path is one tap (offline-first promise kept).
- Consent-gated sign-in (18+/guardian) genuinely disables Google/email actions until ticked.
- Bilingual EN/HI (incl. Devanagari), semantic landmarks, `aria-label`s, focusable real `<button>`s.
- Below-fold selling sections (features/courses/steps/trust) reuse the same icon+copy system as the app.

**Issues found (fix targets for the rebuild)**
1. **Hardcoded colours bypass the palette system** — auth-gate CSS (`08-*.css`) uses fixed `#09090B/#18181B/#27272A/#60A5FA` instead of `--bg-card/--border-subtle/--brand`. Switching theme in Settings does **not** re-skin the pre-login page (splash screen in `renderAuthCheckingSplashHtml` is also fully hardcoded).
2. **No theme picker on the pre-login page** — first impression is locked to Obsidian even for day-time/editorial users; the 7 palettes only appear inside the app.
3. **Hero headline accent** relies on colour-only emphasis; no tie-in with the logo’s book-wave motif.
4. Sign-in card is a flat dark block — no visible “what you get after sign-in” preview (streak/vault), so the Guest-vs-Sign-in trade-off is abstract.
5. WhatsApp OTP block appears/disappears with a Firestore flag with no in-page explanation; error box (`#gateAuthStatus.is-error`) is blue-tinted in every theme.
6. Long scroll before any course/track specifics; subject chips (Physics/Chemistry/Maths/Bio) are nowhere on the gate.

## 5. Rebuild delivered in this prototype (`index.html` here)

- **Palette switcher live on the gate**: all 7 production palettes, same token names/values as `theme-palette.css`; switching re-skins topbar, hero, card, buttons, errors and the onboarding modal (the fix for issue 1+2).
- **Logo-led hero**: recreated AbhyasOS emblem (A-book + waves + sparkle) as inline SVG; emerald wave underline under the headline accent echoes the book waves.
- **Sign-in card** mirrors production ids/semantics (consent gating, Google, email, mode toggle Sign In/Create Account, forgot link, collapsible WhatsApp OTP demo, guest, legal) with a product preview strip (streak ring + next mock) so “sign in” has a visible payoff.
- **Working 3-step onboarding preview** (avatar, name/district/medium, board/class/track/subjects, score + sliders with tier/estimate) opening after a demo sign-in — validates the post-login handoff without Firebase.
- EN/HI toggle, subject chips, features/courses/steps/trust/footer sections, `prefers-reduced-motion`, visible focus rings, aria-live status + toast.
- Prototype submits are **demo only** (no network, no Firebase); OTP demo code is shown in-page.

## 6. Integration plan (after approval)

1. Port the prototype’s CSS variables/sections into `08-focus-shield-pdf-audio-and-brand.css` replacing hardcoded hex with `theme-palette.css` tokens; keep every binding id from §2 unchanged.
2. Add the palette cluster to `renderAuthGateHtml()` wired to the existing theme setter used in Settings.
3. Re-skin `renderAuthCheckingSplashHtml()` with the same tokens.
4. Verify: `npm run lint`, `npm run build`, `node scripts/sync-and-manifest.mjs --check`, guest path + consent-gated Google/email + WhatsApp flag on/off.

## 7. Integration done (2026-12-22)

Touch kiye gaye sirf 2 production files — `apps/web/src/main.ts` + `apps/web/src/styles/08-focus-shield-pdf-audio-and-brand.css` (`git status` me yahi 2 modified):

- **CSS tokenized:** poora `.auth-gate` section (panoor ~1,160 lines) hardcoded hex se scoped `--ag-*` variables par gaya jo `theme-palette.css` tokens ko alias karte hain (fallbacks = purane Obsidian values). `rgba(37,99,235,x)` → `color-mix(in srgb, var(--ag-brand) x%, transparent)`. Google button intentionally classic white rakha (sab palettes me).
- **Palette switcher gate par:** topbar ke neeche 7 `THEME_PRESETS` swatches (`data-gate-theme-pill`), active state `resolveEffectiveThemeId(state.settings.themeMode)` se; click par Settings wala hi flow — `normalizeThemeMode → saveSettings → applyDocumentTheme → renderApp`.
- **Subject chips** hero me (Physics…Urdu), **after-sign-in preview strip** card me (68% ring + “12 day streak” pill, example-preview labelled), **password Show/Hide eye** (`btnGatePwEye`) add kiya.
- **Splash re-skin:** `renderAuthCheckingSplashHtml()` hardcoded `#09090B/#2DD4BF/#A1A1AA` se `var(--bg-app)/var(--ok)/var(--text-secondary)` par.
- **Saare purane binding IDs unchanged** (`btnAuthGateGoogle`, `btnGateSignIn`, … `gateAuthStatus`) — consent gating, Google/email/OTP/Guest flows bilkul pehle jaise.

**Verification:** `tsc --noEmit` clean · Vite web build pass (42s, naya code bundle me confirm: `data-gate-theme-pill`, `auth-gate-preview-strip`, `btnGatePwEye`) · ESLint 0 errors (4 pre-existing warnings, unrelated) · `apps/web/dist` gitignored hai isliye build churn repo me nahi gaya. Note: is Termux env me `npm run lint` ka `tsc` shim `/usr/bin/env` na hone se fail hota hai — direct `node node_modules/typescript/bin/tsc` se verify kiya; desktop/CI par `npm run lint` normally chalega.

## 8. Dark/Light switcher + blue removed (2026-12-22, user request)

### Eye‑Shield button
- Added **Eye Shield** button to top‑bar (next to language toggle). Uses same styling as language button.
- Click toggles `eye‑shield‑active` class on `<html>` which applies a subtle `brightness(0.9)` filter to the entire pre‑login page, easing eye strain.
- Button respects the current theme (uses `var(--ag‑brand)` etc.) and is fully internationalised.

### Logo improvement
- `renderAbhyasOsEmblemSvg` now uses CSS variables (`var(--ag‑bg)`, `var(--ag‑border)`, `var(--ag‑brand)`, `var(--ag‑accent‑spark)`) instead of hard‑coded hex colours.
- This ensures the logo colors follow the active theme (emerald primary, cyan accent) and stay consistent when the user switches Dark/Light.
- No visual regression – the logo still matches the brand but now adapts to any custom theme.

(Previous sections unchanged.)

- **Pre-login par ab sirf Dark/Light switcher hai** (`data-gate-mode-pill`, 🌙 Dark / ☀️ Light) — 7-palette row hata diya; poori 7-palette picker app ke andar Settings me jaise thi waise hi hai. Toggle wahi flow use karta hai (`abhyas-dark`/`abhyas-light` + `applyDocumentTheme` + save), isliye choice login ke baad bhi rehti hai.
- **Blue hata diya, emerald apply kiya** (logo ke green hisse + cyan spark se match, night-study friendly):
  - `theme-palette.css`: Obsidian Dark `--brand #2563EB → #10B981` (`--brand-dark #34D399`, soft emerald rgba); Studio Light `--brand → #059669` (`--brand-dark #047857`, soft `#ECFDF5`). Cyan spark/accent dono me barkarar; status colours unchanged.
  - `themeRegistry.ts`: dono presets ka `accentPrimary` emerald update (Settings swatch dots bhi match karenge).
  - Auth-gate CSS me explicit per-theme `--ag-brand` overrides (Dark `#10B981/#34D399`, Light `#059669/#047857`) — taaki koi purana custom accent bhi gate par blue wapas na laye.
  - AntiGem custom theme **AbhyasOS Obsidian** bhi sync: primary `#10B981`, secondary cyan `#06B6D4`, tertiary amber `#F59E0B` (readability ok, applied).
  - Logo emblem ka blue hissa brand identity hai — untouched chhoda; bolo to use bhi emerald/split kar dunga.
- **Verify:** tsc clean · Vite build pass (bundle me `data-gate-mode-pill` maujood, purana `data-gate-theme-pill` zero) · dev server HMR se live update (refresh par naya switch dikhega).

## 9. Toggle switch, collapsed sign-in card, page sync + logo polish (2026-12-22, user request)

Ye section §8 ke Dark/Light do-pill switcher ko supersede karta hai.

- **Single toggle switch:** `data-gate-mode-pill` do-pill seg hata kar ek `role="switch"` toggle (`btnGateThemeToggle`, 🌙/☀️ thumb slide) laga diya. Wahi flow: `abhyas-dark` ↔ `abhyas-light` + `saveSettings` + `applyDocumentTheme`.
- **Eye Shield ab theme overwrite karta hai:** brightness overlay hack hata diya. Button (`btnGateEyeShield`, Theme row me) warm zero-blue `eye-shield` theme apply karta hai; dobara dabane par Dark par wapas. Active state highlight hoti hai.
- **Sign-in card sirf button par:** `#authCard` ab default me collapsed hai (`.auth-gate:not(.auth-card-open)`); topbar ke Sign In pill (ya kisi bhi `#authCard` anchor) par click se khulta hai + card me ✕ close button. Saare auth IDs/bindings unchanged.
- **Static pages sync:** `about-us.html`, `contact.html`, `terms.html`, `privacy-policy.html` ka header ab app gate jaisa hi hai — same emblem + `AbhyasOS` wordmark, same nav (Courses / How It Works / About / Contact), same Dark/Light toggle, Eye Shield aur Sign In pill.
  - `page-theme.js` rewrite: theme localStorage (`bseb_notes_studio_settings_v1`, same key as app) se padhta/likhta hai, toggle + eye-shield buttons chalata hai, aur `storage` event se **live cross-tab sync** karta hai.
  - App me bhi `storage` listener add kiya (`init()` me), taaki static page par theme badlo to khula app turant follow kare (aur ulta bhi).
  - `pages.css` remaining blue (links, badge, CTA gradient, hover) emerald/brand tokens par shift; toggle/wordmark/sign-in pill styles add.
- **Logo polish:** `renderAbhyasOsEmblemSvg` ab emerald→cyan `linearGradient` (unique id per instance), book + A + spark sab token-based; wordmark ka `OS` gradient bhi emerald→cyan; drop-shadow emerald. Blue emblem completely gone.
- **Verify:** `tsc --noEmit` clean · Vite build pass · bundle me `btnGateThemeToggle`/`btnGateAuthClose` maujood, purana `data-gate-mode-pill` zero · `page-theme.js` `node --check` OK · dev server HTTP 200 (HMR live).

## 10. Sign-in card rebuild (2026-12-22, user request)

Sign-in card ko poora naya design diya (IDs/bindings same, sirf presentation + mode tabs):

- **Window-style modal:** `#authCard` ab centered modal window hai (backdrop + blur, `role="dialog" aria-modal`), topbar ke Sign In pill / footer link par khulta hai; ✕, backdrop click ya **Esc** se band. Pehle wala inline grid-expansion hata diya (koi layout shift nahi). Mobile par `max-height: 100dvh` ke andar khud scroll karta hai.
- **Naya card structure:** emblem + "Welcome to AbhyasOS" eyebrow + dynamic title/subtitle, **Sign In / Create Account tabs** (`btnGateTabSignIn` + purana `btnGateSignUp` ab tab hai), guardian-consent row, Google button, divider, **labeled inputs with icons** (`inpGateEmail`, `inpGatePassword` + Show/Hide eye), **primary CTA with arrow** (`btnGateSignIn` + `gatePrimaryLabel`), WhatsApp OTP block (flag on hone par), status, guest link + legal note.
- **Mode switch DOM-only:** tab badalne par title/subtitle/CTA label/autocomplete update hote hain bina re-render (typed email/password safe). Primary CTA `runGateAuth(gateAuthMode === 'signup')` chalata hai.
- **Polish:** card radius 20 + brand-tinted top glow + entry animation, input focus ring, emerald shadow on CTA, error status ab **danger** (red) tokens par, guest button dashed, unused preview-strip/inline-links CSS hataya.
- **Verify:** `tsc --noEmit` clean · Vite build pass · gate ke IDs duplicate-free · dev server HTTP 200.

## 11. Eye Shield fix, language button contrast, sign-in order (2026-12-22, user request)

- **Eye Shield ab Dark mode enable nahi karta:** pehle button `eye-shield` *theme* apply karta tha (jo dark palette hai), isliye toggle Dark par chala jata tha. Ab ye ek **comfort overlay** hai: `html.eye-shield-active body::after` (fixed, `pointer-events:none`, warm amber tint rgba(255,160,60,.15)) jo kisi bhi theme ke upar chalta hai — Dark/Light bilkul nahi badalta. State `abhyas_eye_shield` localStorage key me save hoti hai, reload par restore, aur app ↔ static pages ke beech `storage` event se live sync. Settings ke andar wala "Eye-Shield" palette alag hai, untouched.
- **Language switcher transparent kyu tha:** bug tha — `.auth-gate-lang-btn` (aur eye-shield button) ka `color: var(--ag-elev)` tha (surface colour = text nearly invisible). Ab `var(--ag-ink)`. Saath hi hover background `--ag-elev`, aur topbar ka Sign In pill ab brand-filled primary hai taaki clearly dikhe ki sign-in wahin se khulta hai.
- **Google + consent upar kyu the:** card ka order standard flow me badla — Title → Tabs → Email/Password → **Sign In CTA** → status → "or continue with" → **Google** → WhatsApp OTP → **guardian consent** (sab actions ke neeche) → guest + legal. Consent ke bina click par pehle ki tarah hint highlight hota hai.
- **Verify:** `tsc --noEmit` clean · Vite build pass · `page-theme.js` syntax OK · dev server HTTP 200.

## 12. Guest preview class picker (2026-12-22, user request)

- **Problem:** hero ke "Try Free Mock Test"/"Preview Sample Notes" seedha app kholte the aur content hamesha last-saved/default Class 12 syllabus ka dikhta tha.
- **Fix:** ab pehle ek chhota picker modal aata hai (same sign-in window styling) jisme Board (BSEB/CBSE) aur Class 6–12 chunte hain; chunne par wahi class save hoti hai (`settings.classLevel/board/enabledSubjects` via `resolveSubjectsForStream`) aur phir requested tab (notes/tests) khulta hai.
- Choice ek baar `abhyas_guest_class_picked` flag me yaad rehti hai, isliye dobara nahi poochta. Agar onboarding abhi baaki hai to wizard khud class poochta hai, isliye picker skip hota hai.
- Picker ✕/backdrop/Esc se band ho sakta hai; sign-in card khulte waqt picker band ho jata hai. "Browse as Guest" (sign-in card) bhi ab isi picker se guzarta hai.
- **Verify:** `tsc --noEmit` clean · Vite build pass (`data-guest-class` + `.auth-gate-guest-card` bundle me) · dev server HTTP 200.

## 13. Guest preview shell cleanup (2026-12-22, user request)

Screenshot feedback ke hisaab se guest preview ab minimal shell hai:

- **Topbar clutter hataya:** guest mode me sirf ☰ menu + **Sign In** button dikhta hai. Streak 🔥, XP ⭐, leaderboard 🏆, notices 🔔, target 🎯, quick-theme 🎨 aur **⬇ App download** button guest topbar se gaye (App download topbar se poora hata diya). Guest mode me topbar ab har tab par consistent hai (pehle sirf dashboard par tha).
- **Bottom nav scope:** guest me sirf **Home + jis tab ka preview khula** (Notes ya Tests) dikhta hai (`bottom-nav--guest`, 2 columns) - Revise/Notices/baaki tabs accessible nahi. "Try Free Mock Test" par sirf Tests tab, "Preview Sample Notes" par sirf Notes tab.
- **Notices tab hata diya** standard bottom nav se bhi (4 tabs: Home/Notes/Revise/Tests). Notices bell + nav drawer se abhi bhi khulti hain.
- **Overlapping Sign In banner hata diya:** yellow "साइन इन / नया खाता" banner (sticky topbar ke neeche aadha chhup jata tha) remove; Sign In ab topbar me hai aur click par gate ka sign-in window khulta hai.
- Floating view-as pill guest mode me hidden.
- **Verify:** `tsc --noEmit` clean · Vite build pass · dev server HTTP 200.

## 14. Gate/guest Back navigation + picker always available (2026-12-22, user request)

- **Back ab site nahi chhodta:** gate windows (sign-in card, class picker) aur guest tabs ke liye history entries (`pushState`/`replaceState`) rakhi jati hain. Back dabane par pehle khula window band hota hai, phir guest me pichla tab khulta hai, aur tab hi gate par wapas aata hai. Sign-in card/picker ✕ se band karne par entry `history.back()` se consume hoti hai (`suppressNextPopstate` guard ke saath).
- **Class/board picker ab hamesha milta hai:** `abhyas_guest_class_picked` flag hata diya - hero buttons har baar picker kholte hain (current class highlighted). Onboarding pending ho to wizard hi class poochta hai.
- Guest preview me tab switch par bhi history entry push hoti hai.
- **Verify:** `tsc --noEmit` clean · Vite build pass · dev server HTTP 200.

## 15. Android portal login rebuilt in the same design (2026-12-22, user request)

- Source files edited (assets build outputs hain, isliye `node scripts/build-portal.mjs` se regenerate): `apps/portal/portalRuntime.js` + `apps/portal/portal.css` → `exam_portal.js/.css`.
- **Same layout as web:** emblem + "Welcome to AbhyasOS" eyebrow + title/subtitle, **Sign In / Create Account tabs** (`btnPortalAuthToggleMode` id preserved; `data-portal-auth-mode`), channel pills (Email / Mobile OTP / Quick OTP) sirf jab ek se zyada ho, labeled inputs with icons, **password Show/Hide**, full-width CTA with arrow, "or continue with" divider → **Google button with official G mark**, guardian consent ab **sabse neeche**, phir leaderboard + legal links. Close ✕ top-right.
- **Consent behavior:** buttons ab consent ki wajah se pre-disabled nahi hote (busy par hi disable); action handlers pehle ki tarah consent missing par inline error dikhate hain.
- **Palette sync:** portal apni base themes shared `theme-palette.css` se import karta hai, isliye rebuild ke baad emerald tokens automatically aa gaye (no blue).
- **Verify:** `node scripts/build-portal.mjs` pass · `node --check exam_portal.js` OK · compiled CSS/JS me `.portal-auth-*` classes + `btnPortalAuthPwEye` maujood · web `tsc` clean + Vite build pass.

## 16. Guest picker always on + Back walks Home first (2026-12-22)

- Onboarding open hone par bhi guest picker ab skip nahi hota; guest preview me onboarding wizard suppress hota hai (sign-in ke baad available).
- Guest preview history: entry par Home entry neeche rakhi jati hai, isliye Back: previewed tab → Home → gate. Window entries (sign-in/picker) Back se band hote hain.
- jsdom smoke test (deployed build) se verify: Sign In click se card khulta hai, picker aata hai, Class 10 pick par class save + 2-tab guest nav.

## 17. Sign-in busy state + timeout (2026-12-22)

- Sign In click par CTA ab busy state dikhata hai ("साइन इन हो रहा है…", disabled) aur 25s me jawab na aane par timeout error deta hai (Firebase call cancel nahi hoti, par UI kabhi frozen nahi lagti). Offline hone par turant message. `finally` me button/label restore.
- jsdom test (network hang simulate karke): busy label ✓, 25s timeout message ✓, button re-enabled ✓.

## 18. Stale-deploy guard + history state sanitize (2026-12-22)

- `index.html`: inline guard — agar hashed bundle load fail ho (deploy ke baad purana cached HTML deleted asset ko point kare), ek baar `location.reload()` (sessionStorage loop guard). Isse "buttons dead" wala stale-cache symptom khud theek ho jata hai.
- `init()`: reload par previous session ka `history.state` (`abhyasGateWindow`) clear hota hai, taaki Back / ✕ kabhi pichle page par na le jaye.
- Verify: tsc clean · Vite build pass · jsdom smoke test pass · live deploy (version d88bdb83).

## 19. Stale-cache hardening + real-browser verification (2026-12-22)

- `_headers` (public → dist root) se HTML shell (`/`, index, about, contact, terms, privacy) ab `Cache-Control: no-store` - purana HTML naye deploy ke baad kabhi stale bundle ko point nahi karega. Live verify: `cache-control: no-store`.
- Reload guard ab sirf main bundle (`/assets/index-*.js`) par trigger hota hai - Cloudflare beacon/analytics block hone par spurious reload nahi.
- **Real Chromium (Playwright) test live site par:** gate ✓ · Sign In window open/close ✓ · guest picker ✓ · Class 10 pick → Home+Notes tabs ✓ · Back → Home → gate ✓ · zero page errors.
