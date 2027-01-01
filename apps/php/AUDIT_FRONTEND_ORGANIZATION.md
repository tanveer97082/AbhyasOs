# AbhyasOS PHP — Comprehensive Frontend Audit Report

**Audited directory:** `apps/php`  
**Scope:** All view files, CSS assets, `public/index.php` route definitions, `public/sw.js`, `public/manifest.webmanifest`  
**Status:** Read-only audit — no code was modified.  
**Date:** Fri Jan 01 2027

---

## Executive Summary

The AbhyasOS PHP portal is a substantial, custom-CSS frontend with strong accessibility foundations (skip links, `data-i18n` attributes, ARIA roles, focus-visible rings, theme system with 7 themes, service worker with offline shell, and a web manifest). The main frontend-organization concerns are:

1. **Navigation fragmentation** — three separate nav arrays (`$navItems`, `$drawerStudyItems`, `$drawerPortalItems`, `$bottomTabs`) that are inconsistent with each other; several pages exist in the route table but are missing from top nav, drawer, and bottom tabs.
2. **Tab pattern inconsistency** — tab widgets use at least three different markup patterns (`.tabs`/`.tabs-4`/`.tabs-5` CSS classes, segmented pill strips, custom `<details>` sections in settings) with no shared tab component or consistent keyboard/ARIA behavior.
3. **No dedicated pre-login pages** — login/signup live entirely inside a modal injected into `layout.php`; there is no standalone `/login` or `/signup` route, no session-expiry warning, and no post-logout confirmation page.
4. **APK/GitHub links are buried** — APK download appears only inside dashboard and settings cards; there is no GitHub link in header/footer/nav, and release notes are reachable only via the APK card sublink.
5. **No Bootstrap** — the project uses fully custom CSS (`tokens.css` + `app.css` + `admin.css`); Bootstrap integration would be additive rather than replacement, and would benefit nav, cards, modals, forms, and tables most.

Detailed findings follow, grouped by audit area. Each entry includes file path, line numbers, severity, type, description, and a recommended fix with concrete code suggestions.

---

## 1. Navigation Structure Audit

### 1.1 Three independent, inconsistent navigation arrays

**File:** `apps/php/views/layout.php`  
**Lines:** 127–169 (`$navItems`, `$drawerStudyItems`, `$drawerPortalItems`, `$bottomTabs`)  
**Severity:** High  
**Type:** Navigation

The portal maintains four separate nav definitions:

```php
$navItems = [           // top horizontal nav (desktop header)
    'dashboard', 'notes', 'flashcards', 'revision', 'cbt',
    'community', 'analytics', 'feeds', 'team', 'admin',
];
$drawerStudyItems = [   // drawer "Study Workspace" grid
    'dashboard', 'notes', 'flashcards', 'revision', 'cbt', 'analytics',
];
$drawerPortalItems = [  // drawer "Portal & Tools" list
    'exams', 'syllabus', 'leaderboard', 'feeds', 'bookmarks', 'community',
    'team', 'ai-class', 'print', 'settings', 'admin',
];
$bottomTabs = [         // mobile bottom nav (5 tabs)
    'dashboard', 'notes', 'revision', 'cbt', 'community',
];
```

**Problems:**
- `analytics` is in top nav and drawer study but **absent from bottom tabs**.
- `exams`, `syllabus`, `settings`, `ai-class`, `print` are in the drawer portal list but **absent from top nav and bottom tabs**.
- `bookmarks` links to a fragment (`/revision#bookmarks`) rather than a real page.
- `admin` appears in **three** arrays (top nav, drawer portal items) with `canAccessAdmin` guards repeated inline at lines 351 and 410.
- `settings` is reachable from the drawer but not from the top header nav.
- No single source of truth for which pages are "registered" in the app shell.

**Recommended fix:** Consolidate into a single canonical navigation registry used by top nav, drawer, and bottom tabs, with per-context visibility flags. Example:

```php
// views/layout.php — replace lines 127-169 with one registry
$portalNav = [
    ['id' => 'dashboard',      'href' => '/dashboard',      'label' => 'Dashboard',          'contexts' => ['top','drawer','bottom']],
    ['id' => 'notes',          'href' => '/notes',          'label' => 'Notes',              'contexts' => ['top','drawer','bottom']],
    ['id' => 'flashcards',     'href' => '/flashcards',     'label' => 'Flashcards',         'contexts' => ['top','drawer']],
    ['id' => 'revision',       'href' => '/revision',       'label' => 'Revision',           'contexts' => ['top','drawer','bottom']],
    ['id' => 'cbt',            'href' => '/cbt',            'label' => 'CBT',                'contexts' => ['top','drawer','bottom']],
    ['id' => 'community',      'href' => '/community',      'label' => 'Community',          'contexts' => ['top','drawer','bottom']],
    ['id' => 'analytics',      'href' => '/analytics',      'label' => 'Analytics',          'contexts' => ['top','drawer','bottom']],
    ['id' => 'feeds',          'href' => '/feeds',          'label' => 'Feeds',              'contexts' => ['top','drawer']],
    ['id' => 'team',           'href' => '/team',           'label' => 'Team',               'contexts' => ['top','drawer']],
    ['id' => 'exams',          'href' => '/exams',          'label' => 'Entrance & Board Exams','contexts' => ['drawer']],
    ['id' => 'syllabus',       'href' => '/syllabus',       'label' => 'Syllabus & Calendar', 'contexts' => ['drawer']],
    ['id' => 'leaderboard',    'href' => '/leaderboard',    'label' => 'Leaderboard',        'contexts' => ['drawer']],
    ['id' => 'bookmarks',      'href' => '/revision#bookmarks','label' => 'Saved Bookmarks',  'contexts' => ['drawer']],
    ['id' => 'ai-class',       'href' => '/ai-class',       'label' => 'AI Online Class',    'contexts' => ['drawer']],
    ['id' => 'print',          'href' => '/print',          'label' => 'Print Studio',       'contexts' => ['drawer']],
    ['id' => 'settings',       'href' => '/settings',       'label' => 'Settings & Profile', 'contexts' => ['drawer']],
    ['id' => 'admin',          'href' => '/admin',          'label' => 'Admin Console',      'contexts' => ['top','drawer'], 'capability' => 'admin'],
];
```

Then render each context by filtering `$portalNav` on `contexts` and `capability`. This eliminates the duplicated `admin` guard and guarantees consistency.

---

### 1.2 Missing pages from all navigation (APK download, GitHub, privacy, help)

**File:** `apps/php/views/layout.php` (nav/drawer/footer)  
**File:** `apps/php/views/dashboard.php` (APK card at lines 516–548)  
**File:** `apps/php/views/settings.php` (APK card at lines 429–459)  
**Severity:** Medium  
**Type:** Navigation / APK-GitHub Links

The following pages/resources exist or are linked but are **not reachable from primary navigation**:
- APK download page — only inside dashboard and settings cards (not in nav/drawer/footer).
- GitHub repository link (`https://github.com/abhyasos/abhyasos`) — appears only as a sublink inside APK cards; not in header, footer, drawer, or bottom tabs.
- Privacy policy — linked only from the cookie banner (`/privacy`, line 481 of layout.php); not in footer or nav.
- Help / support / documentation — no link anywhere.
- Release notes / changelog — reachable only via "All releases ↗" sublink inside APK cards.

**Recommended fix:** Add a footer secondary-nav block in `layout.php` (lines 515–520) with APK, GitHub, Privacy, Terms, and Help links, plus an "APK Download" entry in the drawer portal items (or a persistent footer). Example footer addition:

```php
<footer class="footer">
  <div class="container footer-inner">
    <span id="footerCopy">AbhyasOS</span>
    <span id="sessionIndicator" class="muted">Guest session</span>
    <nav class="footer-links" aria-label="Footer links">
      <a href="https://github.com/abhyasos/abhyasos/releases/latest" target="_blank" rel="noopener noreferrer">Download APK</a>
      <a href="https://github.com/abhyasos/abhyasos" target="_blank" rel="noopener noreferrer">GitHub</a>
      <a href="/privacy">Privacy</a>
      <a href="/settings#resetRequestForm">Help</a>
    </nav>
  </div>
</footer>
```

And add corresponding CSS for `.footer-links` (gap, font-size, muted color) in `app.css`.

---

### 1.3 Active-state handling is fragile (string equality only)

**File:** `apps/php/views/layout.php`  
**Lines:** 354, 401, 413, 527  
**Severity:** Medium  
**Type:** Navigation

Active state is computed with strict string equality:
```php
$activePage === $item['id']
```

**Problems:**
- Fragment links (`/revision#bookmarks`) never match because `$activePage` is `revision` but the item `id` is `bookmarks` — bookmarks is never highlighted.
- Nested/child routes (e.g. settings sub-sections) have no active highlighting.
- The drawer `bookmarks` item points at `/revision#bookmarks` but uses `id => 'bookmarks'`, so `is-active` never triggers on the revision page.
- No visual indicator on mobile bottom tabs for the currently-open modal (auth/setup) — tabs remain in their last state.

**Recommended fix:** Add an optional `activeMatch` callback or a `highlightWhen` hint per item, and special-case bookmarks:

```php
// In drawer rendering, treat bookmarks as active when on revision page:
$isActive = ($activePage === $item['id'])
    || ($item['id'] === 'bookmarks' && $activePage === 'revision');
```

Or add an `activeHints` field to the registry item.

---

### 1.4 Mobile vs desktop navigation inconsistency

**File:** `apps/php/views/layout.php`  
**Lines:** 349–359 (top nav), 379–456 (drawer), 523–532 (bottom tabs)  
**File:** `apps/php/public/assets/css/app.css`  
**Lines:** 790–890 (responsive nav breakpoints)  
**Severity:** Medium  
**Type:** Navigation

**Problems:**
- Desktop top nav shows up to 10 links (horizontally scrollable, `.nav { overflow-x: auto }`) — long labels can overflow and there is no wrap.
- Mobile bottom tabs show exactly 5 items; drawer is the only place to reach exams, syllabus, settings, ai-class, print — requiring two taps (menu → drawer → item) versus one tap on desktop for items present in top nav.
- `analytics` missing from mobile bottom tabs despite being a top-level desktop nav item.
- The mobile menu toggle (`#mobileNavToggle`) opens a slide-over drawer, but the drawer is the *only* mobile path to many pages; no visual badge indicates which drawer section an item belongs to.

**Recommended fix:** Align bottom tabs with the top nav's most-used 5 (keep dashboard, notes, revision, cbt, community) but add a "More" tab that opens the drawer, or surface `analytics` and `settings` via a "More" overflow. At minimum, ensure every top-nav item is reachable within one drawer tap on mobile (already true) and document the intent.

---

### 1.5 Role-based nav (student vs admin vs guest) — partially implemented

**File:** `apps/php/views/layout.php`  
**Lines:** 351, 410 (`!$canAccessAdmin` guard)  
**Lines:** 387–389 (drawer staff badge)  
**File:** `apps/php/public/index.php`  
**Lines:** 555–573 (`/admin` route guard)  
**Severity:** Medium  
**Type:** Navigation / Pre-Post Login

**Findings:**
- `$canAccessAdmin` is referenced in layout.php but **not defined** within layout.php itself — it must be injected by the calling controller/page. If undefined, the PHP `continue`/`if` will emit a warning (or silently skip depending on error reporting), potentially leaking the admin link to non-staff users or hiding it incorrectly.
- Guest users see the same nav as students (no guest-specific restriction beyond `$guestAccessEnabled` banner at line 504).
- Admin console (`views/admin.php`) has its own separate sidebar menu (`$menuItems` at lines 72–98) with no visual relationship to the student portal nav — inconsistent branding/UX between portal and admin.
- No "Visitor / Guest" limited nav mode; guests see everything except what controllers block.

**Recommended fix:** Define `$canAccessAdmin` with a safe default at the top of layout.php (or pass it explicitly from every page controller):
```php
$canAccessAdmin = (bool) ($canAccessAdmin ?? false);
```
And add a guest-mode nav subset (read-only pages only) gated by `$guestAccessEnabled`.

---

## 2. Tab Organization Audit

### 2.1 Inconsistent tab markup patterns across view files

**Severity:** High  
**Type:** Tab Organization

The codebase uses **at least four different tab patterns** with no shared component:

| Pattern | Files | Lines | Notes |
|---------|-------|-------|-------|
| `.tabs` / `.tabs-4` / `.tabs-5` (CSS grid) | `feeds.php`, `cbt.php`, `exams.php` (drawer), `leaderboard.php` (no, table) | feeds 11–17, cbt 228–233, exams 297–302 | CSS classes `.tabs`, `.tabs-4`, `.tabs-5` defined in `app.css` lines 669–678 |
| Auth modal tabs (Sign In / Create Account) | `layout.php` | 554–557 | Uses `.tabs` with `role="tablist"` but custom JS not visible in views |
| Revision mode strip (13 segmented buttons) | `revision.php` | 63–103 | Custom `.rev-mode-strip` / `.rev-mode-btn`, not using `.tabs` CSS |
| Dashboard gamification segments (Daily/Weekly/Monthly/Milestones) | `dashboard.php` | 209–214 | Inline `.pgam-seg` / `.pgam-seg-btn`, not using `.tabs` CSS |
| Settings categories (no tabs — `<details>` sections) | `settings.php` | 16–425 | Five category blocks with `<details>` collapsibles, no tab widget |
| Exams category pills (inline style block) | `exams.php` | 4–27, 239 | `.exams-cat-rail` / `.exams-cat-pill`, custom inline `<style>` |

**Problems:**
- No reusable tab component → inconsistent keyboard navigation (some use `tabindex="0"/"-1"`, `aria-selected`, `role="tab"`; others do not).
- `.tabs-5` at `feeds.php` line 11 overflows on small screens; `app.css` line 797 converts `.tabs-5` to a horizontal scroll at `max-width: 960px`, but no scroll indicator.
- Revision's 13-mode strip has no scroll affordance visible in CSS and may overflow on narrow phones.
- Settings uses `<details>` instead of tabs — fine for categories but inconsistent with the rest of the app.

**Recommended fix:** Create a single tab component partial (e.g. `views/partials/tabs.php`) accepting an array of `{id, label, active}` and rendering consistent markup with `role="tablist"`, `role="tab"`, `aria-selected`, `tabindex`, and `data-i18n`. Refactor `feeds.php`, `cbt.php`, `exams.php` drawer tabs, and auth modal to use it. Keep revision's mode strip as a distinct "mode" widget but align its styling with the tab token variables.

Example shared tab partial:
```php
// views/partials/tabs.php
<?php /** @var string $activeId @var array $tabs */ ?>
<div class="tabs<?= isset($extraClass) ? ' ' . $extraClass : '' ?>" role="tablist" aria-label="<?= $ariaLabel ?? 'Tabs' ?>">
  <?php foreach ($tabs as $tab): ?>
    <button type="button" class="tab<?= $tab['id'] === $activeId ? ' is-active' : '' ?>"
            role="tab" aria-selected="<?= $tab['id'] === $activeId ? 'true' : 'false' ?>"
            tabindex="<?= $tab['id'] === $activeId ? '0' : '-1' ?>"
            data-<?= $dataAttr ?? 'tab' ?>="<?= Http::esc($tab['id']) ?>"
            data-i18n="<?= Http::esc($tab['i18n'] ?? '') ?>"><?= Http::esc($tab['label']) ?></button>
  <?php endforeach; ?>
</div>
```

---

### 2.2 Settings tab organization — no tabs, five collapsible categories

**File:** `apps/php/views/settings.php`  
**Lines:** 16–460  
**Severity:** Medium  
**Type:** Tab Organization

Settings is organized as five `<p class="settings-cat-label">` category headings, each inside a `.card .settings-group-card`, with `<details>` collapsibles for profile and password:

1. APPEARANCE & THEME (lines 30–116)
2. STUDY & OFFLINE LIBRARY (lines 119–162)
3. AI TUTOR & OPENCODE (lines 165–240)
4. EXPERIENCE, PROFILE & SECURITY (lines 243–425)
5. ABHYASOS ANDROID APP (lines 428–459)

**Problems:**
- No tab strip or quick-jump to categories; users must scroll through all five sections.
- The APK download card (category 5) duplicates the dashboard APK card (dashboard.php lines 516–548).
- Password reset is a nested `<details>` inside category 4, with a two-form flow (request → reset) that is also linked from the auth modal (`/settings#resetRequestForm`, layout.php line 617).
- No visual progress/completion indicator for profile setup.

**Recommended fix:** Add a category anchor/sticky rail at the top of settings (or convert categories to tabs using the shared tab partial), and add "Jump to section" links. De-duplicate the APK card by rendering it once (dashboard) and linking to it from settings (`href="/dashboard#apk-section"` or a shared partial).

---

### 2.3 Missing tab categories

**Severity:** Low  
**Type:** Tab Organization

- **Analytics** (`analytics.php`) has no tabs or sub-sections despite containing KPIs, chapter-wise accuracy, weak areas, tag intelligence, and past attempts — candidates for tabbed sub-views.
- **Community** (`community.php`) has left/right panels but no tabbed group filter.
- **Leaderboard** (`leaderboard.php`) has filters but no tabs for "Global / Class / Subject" views — filters are used instead.
- **Dashboard** gamification has inline segments (daily/weekly/monthly/milestones) but no tab for "Overview / XP / Badges".

---

## 3. Pre-Login vs Post-Login Page Organization

### 3.1 No dedicated login/signup page — auth lives in a modal

**File:** `apps/php/views/layout.php`  
**Lines:** 534–621 (auth modal)  
**File:** `apps/php/public/index.php`  
**Lines:** 529–574 (route definitions — no `/login` or `/signup` route)  
**Severity:** High  
**Type:** Pre-Post Login

**Findings:**
- There is **no `/login` or `/signup` route** in `public/index.php`. Authentication is handled entirely by the `#authModal` injected into every page via `layout.php` (lines 546–621).
- The auth modal contains both Sign In and Create Account tabs (lines 554–557), posts to `/api/auth/login` and `/api/auth/register` (lines 558, 633), and includes Google One Tap, email/password, MFA, name/class, and forgot-password (`/settings#resetRequestForm`).
- Unauthenticated users can still access all public pages; controllers enforce auth server-side (e.g. revision, analytics gates), but there is no centralized "guest gate" redirect page — the guest gate is an inline banner (`#guestGateBanner`, layout.php lines 504–510) hidden by default.

**Recommended fix:** Add dedicated `/login` and `/signup` routes in `public/index.php` that render `layout.php` with `$contentView` set to a new `views/auth-login.php` / `views/auth-signup.php` (extracted from the auth modal markup), keeping the modal as a secondary inline trigger. This improves deep-linking, OAuth redirect URIs, and SEO for auth pages.

---

### 3.2 Guest access handling

**File:** `apps/php/views/layout.php`  
**Lines:** 15 (`$guestAccessEnabled`), 327 (`data-guest-access`), 504–510 (`#guestGateBanner`)  
**File:** `apps/php/views/revision.php`  
**Lines:** 18–29 (`#revAuthGate`), 68 (`$isSsrAuthed`), 225–227 (`pinFormGuestNote`)  
**File:** `apps/php/views/analytics.php`  
**Lines:** 14–25 (`#anaGuestBanner`)  
**Severity:** Medium  
**Type:** Pre-Post Login

**Findings:**
- `$guestAccessEnabled` defaults to `true` (line 15, `?? true`) and is exposed as `data-guest-access` on `<body>`.
- Guest gates appear as inline banners/cards on revision and analytics (sign-in required to sync mistake book / analytics).
- No consistent "guest mode" UI — some pages degrade gracefully (revision shows `0` badges when unauthed), others show a gated card.
- No "Continue as guest" vs "Sign in" choice point on first visit; the setup wizard (`#setupWizardModal`, layout.php lines 624–655) is offered but skippable.

**Recommended fix:** Standardize guest gates into a reusable partial (`views/partials/guest-gate.php`) with a consistent heading, description, and Sign In button, used by revision, analytics, and any other auth-gated page.

---

### 3.3 Redirect logic after login/logout — not visible in views

**File:** `apps/php/public/index.php`  
**Lines:** 263–267 (auth routes), 555–561 (`/admin` redirect to `/dashboard?signin=1&next=%2Fadmin`)  
**Severity:** Medium  
**Type:** Pre-Post Login

**Findings:**
- Login/logout are API endpoints (`/api/auth/login`, `/api/auth/logout`); views contain no redirect logic.
- The `/admin` route redirects guests to `/dashboard?signin=1&next=%2Fadmin` (line 560) — a `next` param pattern, but it is **only** used for admin, not for other gated pages.
- No `next`/return-to handling in the auth modal (layout.php lines 558–619) — after sign-in there is no visible return-to-original-page behavior in the frontend.
- No post-logout confirmation page; signing out via the auth button (`Sign Out`, line 374) presumably hits `/api/auth/logout` via JS (in `core.js`/`features.js`, not audited here).

**Recommended fix:** Add a `next` parameter to the auth modal's sign-in flow and honor it on success; add a simple `/logout-confirmed` or inline toast + redirect to `/dashboard` after logout.

---

## 4. Logout / Session Pages

### 4.1 Logout mechanism

**File:** `apps/php/views/layout.php`  
**Line:** 374 (`authBtn` — "Sign Out" when authenticated)  
**File:** `apps/php/public/index.php`  
**Line:** 265 (`POST /api/auth/logout` → `AuthController->logout()`)  
**File:** `apps/php/views/admin.php`  
**Lines:** 192–195 (`wpAuthBtn` with logout icon)  
**Severity:** Medium  
**Type:** Logout Session

**Findings:**
- The topbar `authBtn` toggles between "Sign In" and "Sign Out" (line 374) but the click handler is in JS (`core.js`/`features.js`, not part of this audit's file list).
- Admin logout uses `adminSvgIcon('logout')` on `wpAuthBtn` (line 193) with label "Sign In" (line 194) — the label does not update to "Sign Out" when signed in (inconsistent with portal topbar).
- No logout confirmation dialog, no "Sign out of all sessions" option, and no dedicated `/logout` page.
- Session expiry handling is not visible in any view — no expiry warning banner, no idle-timeout notice on the portal (staff idle timeout exists only in admin API at `/api/admin/staff/idle-timeout`, index.php line 427).

**Recommended fix:** Add a logout confirmation (inline toast or small modal), update the admin `wpAuthBtn` label to reflect sign-in state, and add a session-expiry warning banner (e.g. "Your session will expire in 5 minutes") rendered from session TTL data.

---

### 4.2 Session expiry / recovery pages — missing

**Severity:** Low  
**Type:** Logout Session

No views exist for:
- Session-expired interstitial
- "Your session has expired, please sign in again" page
- Account recovery beyond password reset (`/settings#resetRequestForm`)

**Recommended fix:** Add a lightweight `views/session-expired.php` rendered when a 401/403 is returned from an API call, with a "Sign in again" button that opens the auth modal and returns to the previous URL via `next`.

---

## 5. APK Download & GitHub Linking

### 5.1 APK download link placement

**File:** `apps/php/views/dashboard.php`  
**Lines:** 516–548 (APK card section)  
**File:** `apps/php/views/settings.php`  
**Lines:** 429–459 (duplicate APK card)  
**Severity:** Medium  
**Type:** APK-GitHub Links

**Findings:**
- APK download appears in **two places** (dashboard and settings) with nearly identical markup — duplication risk for future updates.
- Link target: `https://github.com/abhyasos/abhyasos/releases/latest` (external, target="_blank").
- No APK link in header nav, drawer, footer, or bottom tabs.
- The APK version pill is static (`Android 7.0+`) — no dynamic version from `app-release` feed (`/api/feeds/app-release`, index.php line 341).
- No direct APK file URL (`.apk`) — only the GitHub releases page.

**Recommended fix:** Extract the APK card into a shared partial (`views/partials/apk-banner.php`) and include it once on dashboard (and link to it from settings). Add a footer APK link and optionally fetch the latest version via `/api/feeds/app-release`.

---

### 5.2 GitHub repository linking

**File:** `apps/php/views/dashboard.php`  
**Line:** 543 (`<a href="https://github.com/abhyasos/abhyasos/releases">`)  
**File:** `apps/php/views/settings.php`  
**Line:** 456 (same)  
**Severity:** Medium  
**Type:** APK-GitHub Links

**Findings:**
- GitHub links appear **only** as APK sublinks ("All releases ↗").
- No GitHub repo link in header brand, footer, drawer, or about page.
- No "View source", "Report issue", or "Contribute" links anywhere.

**Recommended fix:** Add GitHub repo + "Report issue" links to the footer nav block (see 1.2) and to the drawer portal items.

---

### 5.3 Release notes / changelog accessibility

**File:** `apps/php/views/dashboard.php`  
**Lines:** 535–544 (install help + "All releases" link)  
**File:** `apps/php/public/sw.js`  
**Lines:** 1–404 (service worker v3, no update-toast UI in views)  
**Severity:** Low  
**Type:** APK-GitHub Links

**Findings:**
- Release notes are only reachable via GitHub releases link inside APK cards.
- No in-app changelog modal or "What's new" section.
- Service worker version (`abhyasos-shell-v3`) exists but no user-facing update notification is wired in the views (the SW listens for `SKIP_WAITING` messages at line 368, but no view sends it).

**Recommended fix:** Add a small "What's new" changelog link next to the APK version pill, and wire a service-worker update toast in `core.js`/`features.js`.

---

## 6. Bootstrap Framework Assessment

### 6.1 Current CSS framework status — custom CSS only

**Severity:** Informational (context for recommendation)  
**Type:** Bootstrap Integration

**Files:**
- `apps/php/public/assets/css/tokens.css` (386 lines) — 7-theme design token system (light, dark, sepia, editorial, midnight, cyber, eye-shield) with CSS variables (`--bg`, `--surface`, `--brand`, etc.).
- `apps/php/public/assets/css/app.css` (1,068+ lines) — component styles for nav, drawer, bottom tabs, cards, buttons, forms, modals, tabs, CBT, flashcards, print, APK banner, footer, etc.
- `apps/php/public/assets/css/admin.css` (1,158+ lines) — separate admin console theme (`--wp-*` variables).

**Findings:**
- No Bootstrap, no Tailwind, no UI framework — entirely custom CSS.
- The token system is well-organized and themable; `layout.php` emits `--tt-*` variables from published theme tokens (lines 238–284) plus a custom-CSS overlay (lines 281–284).
- Components are hand-rolled: nav links (lines 73–83), drawer (106–159), bottom tabs (162–182), cards (193–199), buttons (261–275), forms (277–309), modals (655–678), tabs (669–678), tables (625–629).
- Accessibility features are present: skip-to-content (32–49), focus-visible rings (306–308), `data-i18n` throughout, ARIA on drawer/modal, `prefers-reduced-transparency` (407), iOS 16px font-size guard (772–774).

### 6.2 Bootstrap integration feasibility

**Severity:** Low (additive, not replacement)  
**Type:** Bootstrap Integration

**Feasibility:** High — Bootstrap can be layered alongside the existing token system without removing custom CSS. The portal already uses CSS custom properties for theming; Bootstrap 5 uses Sass variables and CSS variables, so `--brand`, `--surface`, etc. can map to Bootstrap's `$primary`, `$body-bg`, etc.

**Components that would benefit most from Bootstrap:**

| Component | Current state | Bootstrap equivalent | Benefit |
|-----------|---------------|---------------------|---------|
| Nav / drawer | Hand-rolled flexbox nav (lines 71–83) + slide-over drawer (106–159) | Navbar + Offcanvas | Built-in mobile collapse, aria, keyboard handling, responsive breakpoints |
| Bottom tabs | Custom `.bottom-nav` (162–182) | Navs / Tabs + fixed-bottom | Consistent active states, mobile touch targets |
| Cards | `.card` (193–199) | Card | Consistent padding/shadow/border utilities already mostly present |
| Modals | `.modal` / `.modal-card` (655–678) | Modal | Built-in backdrop, focus trap, scroll handling, sizing variants |
| Forms | `.field` / `.btn` (277–309) | Form Controls | Validation states, input groups, floating labels, grid-based form layout |
| Tables | `table` / `.table-wrap` (625–629) | Table | Striped rows, hover, responsive wrap, accessibility |
| Tabs | `.tabs`/`.tabs-4`/`.tabs-5` (669–678) + custom strips | Navs & Tabs | Unified keyboard/ARIA, consistent active styling |

**Recommended fix:** Do **not** replace the custom token system. Instead, add Bootstrap 5 (CSS only, via CDN or local asset) as a utility/component layer and map Bootstrap variables to the existing `--tt-*` tokens:

```css
/* In tokens.css or a new bootstrap-overrides.css */
:root {
  --bs-primary: var(--brand);
  --bs-body-bg: var(--bg);
  --bs-body-color: var(--ink);
  --bs-border-color: var(--border);
  --bs-card-bg: var(--surface);
  --bs-success: var(--ok);
  --bs-danger: var(--danger);
  --bs-warning: var(--warn);
  --bs-info: var(--brand);
}
```

Then selectively adopt Bootstrap classes for new components (nav, modals, forms) while keeping existing hand-rolled components for backward compatibility. This is an additive, opt-in migration — no changes required to existing views.

---

## Severity Summary

| Severity | Count | Areas |
|----------|-------|-------|
| High | 3 | Nav array inconsistency, no dedicated login page, tab pattern fragmentation |
| Medium | 7 | Missing nav pages (APK/GitHub/privacy), fragile active state, mobile/desktop nav gap, role-based nav `$canAccessAdmin` undefined, settings organization, guest gate inconsistency, logout mechanism |
| Low | 5 | Missing tab categories, session expiry pages, release notes accessibility, Bootstrap feasibility, duplicate APK card |

---

## Recommended Prioritized Action Plan

1. **Critical/High — Navigation:** Consolidate `$navItems`, `$drawerStudyItems`, `$drawerPortalItems`, `$bottomTabs` into a single registry in `layout.php` with per-context visibility and capability guards. Add footer links for APK, GitHub, Privacy, Help.
2. **High — Auth:** Add dedicated `/login` and `/signup` routes in `public/index.php`; keep the modal as a secondary trigger; add `next`/return-to handling.
3. **Medium — Tabs:** Create a shared tab partial (`views/partials/tabs.php`) and refactor `feeds.php`, `cbt.php`, `exams.php`, and the auth modal to use it.
4. **Medium — Logout:** Add logout confirmation, update admin `wpAuthBtn` label state, add session-expiry warning.
5. **Low — APK/GitHub:** Extract APK card to a partial; add GitHub repo and issue links to footer/drawer; add changelog link.
6. **Low — Bootstrap:** Add Bootstrap 5 CSS as an optional utility/component layer mapped to existing tokens; adopt for new nav/modal/form components only.

---

**End of report.** No source files were modified during this audit.