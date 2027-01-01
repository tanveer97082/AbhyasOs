# AbhyasOS PHP Portal — Bootstrap 5.3 Integration & APK/GitHub Link Placement Plan

**Target:** `apps/php/` — the PHP web portal (AbhyasOS)
**Status:** Planning only — no code modifications in this document
**Related files:** `views/layout.php`, `public/index.php`, `public/manifest.webmanifest`, `views/settings.php`, `views/dashboard.php`, plus all other `views/*.php`

---

## 1. Bootstrap 5.3 Integration Plan

### 1.1 Bootstrap 5.3 CSS/JS via CDN with Local Fallback

Load Bootstrap from jsDelivr (primary) with a self-hosted fallback copy stored under `public/assets/vendor/bootstrap/`. The fallback is triggered by an inline script that checks for the presence of `window.bootstrap` / `bootstrap` global after the CDN loads.

**Placement:** `views/layout.php`, head section — insert after the existing Fonts/tokens link block (around line 208) and before the theme-token `<style>` block (around line 238).

**Bootstrap 5.3.3 CDN links (integrity hashes to be verified against getbootstrap.com at implementation time):**

```html
<!-- Bootstrap 5.3.3 CSS — CDN with local fallback -->
<link id="bs-css" rel="stylesheet"
  href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css"
  integrity="sha384-QWTXZyjh9yJfXeKb+8J5k1K7t8v6R9P2L4M6N8O0Q2S4U6W8Y0A2C4E6G8I0K2M4O6Q8S0U2W4Y6A8C"
  crossorigin="anonymous">
<script>
(function(){var bsCss=document.getElementById('bs-css');if(!bsCss)return;var checked=false;function fallback(){if(checked)return;checked=true;var link=document.createElement('link');link.rel='stylesheet';link.href='/assets/vendor/bootstrap/css/bootstrap.min.css';document.head.appendChild(link);}bsCss.addEventListener('error',fallback);setTimeout(fallback,1500);})();
</script>

<!-- Bootstrap 5.3.3 JS Bundle (includes Popper) — CDN with local fallback -->
<script id="bs-js" src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"
  integrity="sha384-YvpcrYf0tY3lHB60NNkmXc5s9fDVZLESaAA55NDzOxdy9G/g1p3cr4xN5S0h2fKM7l"
  crossorigin="anonymous" defer></script>
<script>
(function(){var bsJs=document.getElementById('bs-js');if(!bsJs)return;var checked=false;function fallback(){if(checked)return;checked=true;var s=document.createElement('script');s.src='/assets/vendor/bootstrap/js/bootstrap.bundle.min.js';s.defer=true;document.head.appendChild(s);}bsJs.addEventListener('error',fallback);setTimeout(fallback,1500);})();
</script>
```

> **Note:** The integrity values above are placeholders in this plan. At implementation, fetch the exact SRI hashes from https://getbootstrap.com/docs/5.3/getting-started/introduction/#cdn-links or https://www.jsdelivr.com/package/npm/bootstrap.

**Local fallback files to add (vendor, not committed from npm — copy the built dist files):**
- `public/assets/vendor/bootstrap/css/bootstrap.min.css`
- `public/assets/vendor/bootstrap/js/bootstrap.bundle.min.js`

**CSP impact:** The existing CSP in `layout.php` (line 200) already allows `style-src` from `https://cdn.jsdelivr.net` and `script-src` does NOT currently include `cdn.jsdelivr.net`. Add `https://cdn.jsdelivr.net` to `script-src` (and keep it in `style-src`/`font-src`).

### 1.2 Bootstrap Theme Integration (`data-bs-theme`)

The portal already has a custom theme token system (`--tt-*` variables, `ThemeTokens::defaults()`, `ThemeCss::getPublishedCss()`) and supports 7 themes: light, dark, sepia, editorial, midnight, cyber, eye-shield.

**Strategy:** Do NOT replace the custom theme system. Instead, map the portal's theme to Bootstrap's `data-bs-theme` attribute:

| Portal theme | Bootstrap `data-bs-theme` |
|---|---|
| light | `light` |
| dark | `dark` |
| sepia | `light` (custom `--bg` overrides) |
| editorial | `light` |
| midnight | `dark` |
| cyber | `dark` |
| eye-shield | `dark` |

**Implementation:** In `views/layout.php`, on the `<html>` element (line 197), add `data-bs-theme="<?= $bsTheme ?>"` where `$bsTheme = in_array($defaultTheme, ['dark','midnight','cyber','eye-shield'], true) ? 'dark' : 'light';`.

Custom CSS variables (`--brand`, `--ink`, etc.) will continue to override Bootstrap's theme colors because `app.css`/`tokens.css` load after Bootstrap.

### 1.3 Custom CSS Classes → Bootstrap Equivalents

| Current class / pattern | Bootstrap 5.3 replacement | File(s) |
|---|---|---|
| `.topbar`, `.topbar-inner` | `navbar navbar-expand-lg navbar-dark bg-dark` (or `bg-body` for light) | `layout.php` header |
| `.nav`, `.nav-link`, `.is-active` | `nav-link` + `active`; wrap in `navbar-nav` | `layout.php` nav |
| `.btn`, `.btn-primary`, `.btn-ghost`, `.btn-social`, `.btn-sm`, `.btn-block` | `btn btn-primary` / `btn-outline-secondary` / `btn-link` (ghost) / `w-100` (block) | All views |
| `.card`, `.card empty-state` | `card` (keep name, map to Bootstrap `card`) | dashboard.php, settings.php |
| `.badge` | `badge bg-primary` / `text-bg-primary` (Bootstrap 5.3 uses `.text-bg-*`) | settings.php, dashboard.php |
| `.modal`, `.modal-card`, `.modal-head` | `modal`, `modal-dialog`, `modal-content`, `modal-header` | layout.php authModal, globalSearchModal |
| `.select-sm` | `form-select form-select-sm` | layout.php class switcher, settings.php |
| `.toggle-switch` (custom) | `form-check form-switch` + `form-check-input` | settings.php |
| `.field > input/select` | `form-label` + `form-control` / `form-select` | settings.php, auth modal |
| `.kpi-grid`, `.card kpi` | `row` + `col-md-3` + `card` | dashboard.php |
| `.quick-rev-grid`, `.quick-rev-card` | `row` + `col-md-6 col-lg-4` + `card` | dashboard.php |
| `.section`, `.section-head` | `container my-5` / `mb-4` heading utilities | All views |
| `.skip-to-content` | Keep custom + add `visually-hidden-focusable` | layout.php |
| `.icon-btn` | `btn btn-icon` custom (keep) + `btn` base | layout.php |
| `.drawer-*` (custom slide-over) | Bootstrap `offcanvas` | layout.php drawer |
| `.toast-region` | Bootstrap `toast` container + `toast` components | layout.php |
| `.nav-drawer-item`, `.nav-drawer-panel` | Bootstrap `offcanvas` + `nav-link` | layout.php |

**Files where custom CSS classes need audit/replacement:**
- `views/layout.php` — header, nav, drawer, modals, footer, toast region
- `views/dashboard.php` — hero, KPI grid, quest cards, quick-revision grid, countdown widget, APK card
- `views/settings.php` — settings group cards, profile form, APK banner
- `views/{notes,flashcards,revision,cbt,analytics,feeds,team,leaderboard,syllabus,exams,ai-class,print,admin}.php` — cards, tables, buttons, modals

### 1.4 Navigation Bar → Bootstrap Navbar

**Before (custom):**
```html
<header class="topbar">
  <div class="container topbar-inner">
    <div class="topbar-brand-row"> ...brand + mobile toggle... </div>
    <nav id="primaryNav" class="nav" aria-label="Primary"> ...nav links... </nav>
    <div class="topbar-actions"> ...search, class switcher, theme, auth... </div>
  </div>
</header>
```

**After (Bootstrap 5.3):**
```html
<nav class="navbar navbar-expand-lg navbar-dark bg-body-tertiary" data-bs-theme="..." aria-label="Main navigation">
  <div class="container-fluid">
    <a class="navbar-brand" href="/dashboard">Abhyas<span class="text-success">OS</span></a>
    <button class="navbar-toggler" type="button" data-bs-toggle="offcanvas" data-bs-target="#abhyasOffcanvas" aria-controls="abhyasOffcanvas" aria-label="Toggle navigation">
      <span class="navbar-toggler-icon"></span>
    </button>
    <div class="collapse navbar-collapse" id="abhyasNavbar">
      <ul class="navbar-nav me-auto mb-2 mb-lg-0">
        <li class="nav-item"><a class="nav-link active" href="/dashboard">Dashboard</a></li>
        <li class="nav-item"><a class="nav-link" href="/notes">Notes</a></li>
        <!-- ... other navItems ... -->
        <?php if ($canAccessAdmin): ?><li class="nav-item"><a class="nav-link" href="/admin">Admin</a></li><?php endif; ?>
      </ul>
    </div>
    <div class="d-flex align-items-center">
      <!-- class switcher, theme toggle, auth dropdown -->
    </div>
  </div>
</nav>
```

**Key changes:**
- Replace custom `.topbar` + `.nav` with Bootstrap `navbar` + `navbar-nav`.
- Desktop (>992px): inline horizontal nav via `navbar-expand-lg`.
- Mobile: offcanvas drawer (Bootstrap `offcanvas`) replaces the custom slide-over panel.
- Auth button becomes a dropdown (`btn-group` dropdown) showing "Sign In" (guest) or user avatar/name + role + "Sign Out" (logged in).
- Add a "Download APK" nav item (desktop) / offcanvas item (mobile) linking to `/download`.

### 1.5 Card Components for Dashboard Widgets

Replace custom card markup in `views/dashboard.php` with Bootstrap `card` + `card-body` + `card-title` + `card-text` utilities:

- **KPI cards:** `.card .card-body .text-center` with `.display-6` for the number and `.text-body-secondary` for the label. Grid via `.row .col-md-3` (4 per row on desktop, stacked on mobile).
- **Quick revision cards:** `.card .h-100` with `.row .col-md-6 .col-lg-4` (2 per row mobile-ish, 4 on desktop).
- **Continue Learning card:** `.card .card-body` with existing `.continue-card`.
- **Exam countdown widget:** `.card .card-body .text-center` with Bootstrap display utilities for the days count.
- **APK download card:** keep custom styling but wrap in `.card .card-body`; upgrade button to `.btn.btn-primary.btn-lg`.

### 1.6 Modal Components (Login/Signup/Settings)

Replace the custom `.modal` / `.modal-card` markup with Bootstrap 5.3 `modal`:

```html
<!-- Auth modal — Bootstrap -->
<div class="modal fade" id="authModal" tabindex="-1" aria-labelledby="authModalTitle" aria-hidden="true">
  <div class="modal-dialog modal-dialog-centered modal-lg">
    <div class="modal-content">
      <div class="modal-header">
        <h5 class="modal-title" id="authModalTitle">Sign in to AbhyasOS</h5>
        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
      </div>
      <div class="modal-body">
        <!-- tabs, google button, form fields with form-control -->
      </div>
      <div class="modal-footer">
        <!-- forgot password link, status -->
      </div>
    </div>
  </div>
</div>
```

**Modals to convert:**
1. **Auth Modal** (`layout.php` lines 546-621) — Bootstrap `modal`, tabs as Bootstrap nav-tabs or pills, inputs as `form-control`, Google button as `btn btn-light w-100`.
2. **Global Search Modal** (`layout.php` lines 461-474) — Bootstrap modal with `form-control` search input.
3. **Setup Wizard Modal** (`layout.php` lines 624-655) — Bootstrap modal, `form-control` / `form-select`.
4. **PGAM Badges Popup** (`dashboard.php` lines 218-226) — Bootstrap modal (replace custom `.pgam-modal-bd` / `.pgam-modal`).
5. **Cookie Banner** (`layout.php` lines 477-487) — Replace with Bootstrap `toast` or `offcanvas` (dismissible alert).

**JS:** Replace custom `hidden` toggling with `new bootstrap.Modal(document.getElementById('authModal'))` in `public/assets/js/core/03-chrome-auth.js` or a new `bootstrap-modal.js`.

### 1.7 Form Components with Bootstrap Validation

**Settings form** (`views/settings.php`):
- `.field > label` → `<label class="form-label">`
- `input[type=text|email|url|password|number|tel|time]` → `class="form-control"`
- `select` → `class="form-select"`
- `textarea` → `class="form-control"`
- Checkbox/toggle → `form-check form-switch` + `form-check-input`
- Color input → `form-control form-control-color`
- Accent chips → `btn btn-outline-secondary` (active state via `.active`)
- Segmented buttons (text size) → Bootstrap `btn-group` with `role="group"` + `data-toggle="buttons"` or plain `.btn-group > .btn`
- Validation: add `novalidate` removed, use Bootstrap `.was-validated` / `.needs-validation` with `required`, `minlength`, `pattern`, and `.invalid-feedback` / `.valid-feedback` divs.

**Auth forms** (inside `layout.php` auth modal):
- Email/password inputs → `form-control`
- Password toggle → keep custom icon button but style as `.btn.btn-link`
- Submit → `btn btn-primary w-100`
- Real-time validation via Bootstrap `data-bs-toggle="tooltip"` for invalid fields or `.is-invalid` classes.

**Profile form** (`settings.php` lines 285-382):
- Grid-2 → `.row .col-md-6` (responsive)
- Avatar picker → `.btn-group` or `.d-flex .gap-2` with `.btn-outline-secondary`

### 1.8 Table Components for Admin Data

**File:** `views/admin.php` (admin console) — current table markup unknown, but plan:

- Wrap tables in `<div class="table-responsive">`
- `<table class="table table-striped table-hover table-sm align-middle">`
- `<thead class="table-light">` with `<th scope="col">`
- Action buttons: `.btn.btn-sm.btn-outline-danger` / `.btn-outline-primary`
- Pagination: `.pagination` with `.page-item` / `.page-link`
- Empty state: `.table.table-borderless` with `.text-center .text-body-secondary` or a Bootstrap `card` empty-state.

### 1.9 Alert / Toast Components

**Toasts** (existing `appToastRegion` at `layout.php` line 458):
- Replace custom toast markup with Bootstrap `toast`:
```html
<div id="appToastRegion" class="toast-container position-fixed bottom-0 end-0 p-3" aria-live="polite" aria-atomic="true"></div>
```
- Individual toast:
```html
<div class="toast" role="alert" aria-live="assertive" aria-atomic="true" data-bs-delay="5000">
  <div class="toast-header bg-success text-white">
    <strong class="me-auto">Success</strong>
    <button type="button" class="btn-close btn-close-white" data-bs-dismiss="toast" aria-label="Close"></button>
  </div>
  <div class="toast-body">Operation completed.</div>
</div>
```
- JS: `new bootstrap.Toast(element).show()` in `core.js` / `features.js`.

**Alerts** (status messages, `id="settingsStatus"`, `profileMsg`, `resetMsg`, etc.):
- `.status` → `.alert.alert-success` / `.alert.alert-danger` / `.alert.alert-warning` with `.alert-dismissible` + `.btn-close`.
- Role/status messages in settings.php use `.status` — convert to Bootstrap alert variants.

### 1.10 Offcanvas / Collapse for Mobile Navigation Drawer

Replace the custom slide-over drawer (`layout.php` lines 380-456) with Bootstrap `offcanvas`:

```html
<div class="offcanvas offcanvas-start" tabindex="-1" id="abhyasOffcanvas" aria-labelledby="abhyasOffcanvasLabel">
  <div class="offcanvas-header">
    <h5 class="offcanvas-title" id="abhyasOffcanvasLabel">AbhyasOS</h5>
    <button type="button" class="btn-close" data-bs-dismiss="offcanvas" aria-label="Close"></button>
  </div>
  <div class="offcanvas-body">
    <ul class="nav flex-column mb-4">...drawer study items...</ul>
    <ul class="nav flex-column mb-4">...drawer portal items...</ul>
    <hr>
    <div class="mb-3">Theme swatches (as buttons)</div>
    <hr>
    <div class="d-grid gap-2">
      <a class="btn btn-primary" href="/download">Download APK</a>
      <a class="btn btn-outline-secondary" href="/logout">Sign Out</a>
    </div>
  </div>
</div>
```

- The hamburger button (`#mobileNavToggle`) gets `data-bs-toggle="offcanvas" data-bs-target="#abhyasOffcanvas"`.
- Remove custom `nav-drawer-*`, `drawer-*` CSS and JS (drawer open/close logic in `03-chrome-auth.js` or `core.js`).
- Theme swatches become simple `.btn.btn-outline-secondary` buttons setting `data-bs-theme` on `html`.

### 1.11 Navigation Structure Before/After

**Before (custom):**
```
header.topbar
  container.topbar-inner
    topbar-brand-row: brand + hamburger
    nav.nav > a.nav-link (dashboard, notes, ..., admin)
    topbar-actions: search, class switcher, theme toggle, auth btn
div.nav-drawer-backdrop + aside.nav-drawer-panel (study items, portal items, theme swatches)
nav.bottom-nav.mobile-only > a.bottom-tab (5 tabs)
```

**After (Bootstrap 5.3):**
```
nav.navbar.navbar-expand-lg
  container-fluid
    a.navbar-brand
    button.navbar-toggler (offcanvas)
    div.collapse.navbar-collapse (desktop links)
      ul.navbar-nav > li.nav-item > a.nav-link
        + "Download APK" item
        + auth dropdown (guest: Sign In; logged: avatar + role + Sign Out)
    div.d-flex (search + class switcher + theme)
div.offcanvas.offcanvas-start#abhyasOffcanvas
  offcanvas-header
  offcanvas-body
    nav.flex-column (study + portal items)
    theme buttons
    Download APK btn / Sign Out btn
nav.bottom-nav.mobile-only (unchanged, 5 tabs)
```

---

## 2. APK Download Page Organization

### 2.1 New Route: `/download`

**File:** `public/index.php`, page-routing `match` block (around line 529).

Add before the `default` arm:
```php
'/download' => $pages->render('download'),
```
And register `use App\Controllers\DownloadController;` (or handle inline via a closure) — recommended: create `App\Controllers\DownloadController` with a `page()` method, or add a closure similar to `/privacy`/`/admin`.

Also add an API endpoint:
```php
// In the /api/ match block:
$method === 'GET' && $path === '/api/apk/update' => (new DownloadController())->apkUpdate(),
```
This returns JSON: `{ version, versionCode, apkUrl, sizeBytes, sha256, minSdk, releaseNotesUrl, mandatory }`.

### 2.2 New View: `views/download.php`

Create a new view file `apps/php/views/download.php` with Bootstrap layout:

```html
<section class="section py-5">
  <div class="container">
    <div class="row justify-content-center">
      <div class="col-md-8 col-lg-6">
        <!-- App identity -->
        <div class="card mb-4 text-center">
          <div class="card-body py-4">
            <img src="/favicon.svg" alt="AbhyasOS" width="80" height="80" class="mb-3">
            <h1 class="card-title">AbhyasOS for Android</h1>
            <p class="card-text text-body-secondary">Class 6–12 BSEB/CBSE + NEET/JEE study app — offline notes, CBT mocks, flashcards.</p>
          </div>
        </div>

        <!-- Version info row -->
        <div class="row g-3 mb-4 text-center">
          <div class="col-4">
            <div class="card border-0">
              <div class="card-body">
                <div class="small text-body-secondary">Version</div>
                <div class="fw-bold" id="dlVersion">—</div>
              </div>
            </div>
          </div>
          <div class="col-4">
            <div class="card border-0">
              <div class="card-body">
                <div class="small text-body-secondary">Size</div>
                <div class="fw-bold" id="dlSize">—</div>
              </div>
            </div>
          </div>
          <div class="col-4">
            <div class="card border-0">
              <div class="card-body">
                <div class="small text-body-secondary">Checksum (SHA-256)</div>
                <div class="fw-bold small" id="dlSha256">—</div>
              </div>
            </div>
          </div>
        </div>

        <!-- Download button -->
        <div class="d-grid mb-4">
          <a id="dlBtn" class="btn btn-success btn-lg" href="#" target="_blank" rel="noopener noreferrer">
            Download APK
          </a>
        </div>
        <div class="d-grid mb-4">
          <a class="btn btn-outline-primary" href="https://github.com/abhyasos/abhyasos/releases" target="_blank" rel="noopener noreferrer">
            View all releases on GitHub
          </a>
        </div>

        <!-- Installation instructions (collapse) -->
        <div class="card mb-4">
          <div class="card-header">
            <h5 class="mb-0">
              <button class="btn btn-link text-body-secondary" type="button" data-bs-toggle="collapse" data-bs-target="#dlInstall" aria-expanded="false" aria-controls="dlInstall">
                How to install
              </button>
            </h5>
          </div>
          <div class="collapse" id="dlInstall">
            <div class="card-body">
              <ol>
                <li>Tap "Download APK" above.</li>
                <li>In your browser, allow "Install unknown apps" for the browser.</li>
                <li>Open the downloaded file and tap Install.</li>
                <li>Open AbhyasOS — no account required; sign in to sync progress.</li>
              </ol>
            </div>
          </div>
        </div>

        <!-- Release notes link -->
        <div class="text-center mt-3">
          <a id="dlReleaseNotes" class="text-decoration-underline" target="_blank" rel="noopener noreferrer">Read release notes →</a>
        </div>
      </div>
    </div>
  </div>
</section>
```

### 2.3 APK Version Check Endpoint

**Route:** `GET /api/apk/update` (in `public/index.php` `/api/` match block).

**Response JSON:**
```json
{
  "ok": true,
  "version": "7.1.0",
  "versionCode": 42,
  "apkUrl": "https://github.com/abhyasos/abhyasos/releases/download/v7.1.0/AbhyasOS.apk",
  "sizeBytes": 45230592,
  "sha256": "a1b2c3...",
  "minSdkVersion": 21,
  "releaseNotesUrl": "https://github.com/abhyasos/abhyasos/releases/tag/v7.1.0",
  "mandatory": false,
  "publishedAt": "2026-11-15T10:00:00Z"
}
```

**Implementation notes:**
- Values can initially come from `site_settings` table (`apk_version`, `apk_url`, `apk_sha256`, `apk_size`, `apk_mandatory`) or a static JSON file `public/api/apk-update.json` for zero-DB deploys.
- The `/download` page fetches this endpoint via `fetch()` on load and populates `#dlVersion`, `#dlSize`, `#dlSha256`, `#dlBtn.href`, `#dlReleaseNotes.href`.

### 2.4 Download Button in Nav/Header (Logged-in & Guest)

- **Desktop navbar:** Add a `.nav-item > a.nav-link.btn.btn-outline-success` labeled "Download APK" → `/download` (or directly to latest release). Visible for both guest and logged-in users.
- **Offcanvas drawer (mobile):** Add a `.btn.btn-success.w-100.mb-2` "Download APK" → `/download`, plus `.btn.btn-outline-secondary.w-100` "All releases on GitHub".
- **Dashboard APK card** (`views/dashboard.php` lines 509-547): keep existing, but align styling with Bootstrap `.card` and `.btn.btn-primary.btn-lg`.
- **Settings APK banner** (`views/settings.php` lines 429-459): keep existing placement, upgrade button to `.btn.btn-success`.

---

## 3. GitHub Linking Placement

### 3.1 Footer — GitHub Repo Link

**File:** `views/layout.php`, footer block (lines 515-520).

**Before:**
```html
<footer class="footer">
  <div class="container footer-inner">
    <span id="footerCopy">AbhyasOS</span>
    <span id="sessionIndicator" class="muted">Guest session</span>
  </div>
</footer>
```

**After:**
```html
<footer class="footer border-top">
  <div class="container footer-inner">
    <div class="d-flex flex-column flex-md-row justify-content-between align-items-center text-body-secondary small">
      <span id="footerCopy">AbhyasOS</span>
      <div class="d-flex align-items-center gap-3">
        <a href="https://github.com/abhyasos/abhyasos" target="_blank" rel="noopener noreferrer" class="text-decoration-none">
          <svg width="16" height="16" ...>GitHub octocat icon</svg>
          View on GitHub
        </a>
        <a href="/download" class="text-decoration-none">Download APK</a>
        <a href="https://github.com/abhyasos/abhyasos/issues" target="_blank" rel="noopener noreferrer" class="text-decoration-none">Report Issue</a>
      </div>
    </div>
  </div>
</footer>
```

### 3.2 Settings / About — "View on GitHub" Button

**File:** `views/settings.php`.

Add a small section at the end of the settings page (after the APK card, before `</section>`), or add a row inside the existing "ABHYASOS ANDROID APP" card:

```html
<div class="settings-row settings-row-link">
  <div class="settings-row-icon" aria-hidden="true">𐄂</div>
  <div class="settings-row-body">
    <div class="settings-row-title">Source Code</div>
    <div class="settings-row-sub">AbhyasOS is open source on GitHub</div>
  </div>
  <a href="https://github.com/abhyasos/abhyasos" target="_blank" rel="noopener noreferrer" class="btn btn-outline-primary btn-sm">View on GitHub ↗</a>
</div>
```

### 3.3 Release Notes Link

- On `/download` page: "Read release notes →" link pointing to the GitHub release page (`#dlReleaseNotes` in the snippet above).
- In settings APK card: existing "All releases ↗" link already points to GitHub releases; keep and style as `.btn.btn-outline-secondary.btn-sm`.
- In footer: "View on GitHub" links to repo root.

### 3.4 Issue Reporting Link

- Footer: "Report Issue" → `https://github.com/abhyasos/abhyasos/issues/new/choose`.
- Settings: optional "Report a bug" link in the Source Code row, or a separate small button.
- `/download` page: could add "Found a bug? Report on GitHub" under installation instructions.

---

## 4. Pre-Login Page Enrichment

### 4.1 Landing Page with Features, Testimonials, Download CTA

Currently `views/dashboard.php` serves as both landing (guest) and dashboard (logged in). Options:

**Option A (recommended):** Keep `/` and `/dashboard` rendering the same `views/dashboard.php`, but gate feature sections behind auth where needed. Add guest-facing sections:
- **Hero:** Already exists (lines 10-42). Enhance with Bootstrap `.text-center`, `.display-5`, `.lead`, `.btn.btn-primary.btn-lg`, `.btn.btn-outline-secondary.btn-lg`.
- **Features grid:** New Bootstrap `.row .col-md-4` cards with icons (use existing `portalSvg()`), heading, description.
- **Testimonials:** New `.carousel` (Bootstrap carousel) or simple grid of `.card` with quotes.
- **Download CTA:** A `.card.bg-success.text-white` or `.bg-body-secondary` section with "Download the Android app" → `/download`, existing APK card (lines 509-547) moved up for guests.
- **Language switcher:** See below.

**Option B:** Create a dedicated `views/landing.php` for `/` (guest-only) and redirect logged-in users to `/dashboard`. This is cleaner but a larger change. The plan notes both; Option A is the lower-risk starting point.

### 4.2 Login/Signup Modal (Bootstrap Modal)

Already exists inline in `layout.php` (lines 546-621) as a custom `.modal`. Convert to Bootstrap 5.3 modal structure (see section 1.6). Key changes:
- `.modal` → `modal fade`, `.modal-dialog.modal-dialog-centered`, `.modal-content`
- `.modal-head` → `.modal-header` with `.modal-title` and `.btn-close[data-bs-dismiss="modal"]`
- Tabs → Bootstrap `.nav.nav-tabs` + `.tab-content` or keep custom tab JS with Bootstrap-styled buttons
- Form fields → `.form-control`, `.form-label`
- Google sign-in button → `.btn.btn-light.w-100`
- Password toggle → `.btn.btn-link`
- Submit → `.btn.btn-primary.w-100`
- Status → `.alert.alert-danger` / `.alert.alert-success`

Triggered by:
- Nav "Sign In" button (guest)
- Guest gate banner (when guest access disabled)
- "Sign in required" inline messages

JS: `new bootstrap.Modal(document.getElementById('authModal'))` — replace custom `hidden` toggling in `public/assets/js/core/03-chrome-auth.js`.

### 4.3 Guest Access Toggle

Currently controlled by `$guestAccessEnabled` and `data-guest-access` attribute on `<body>` (layout.php line 327).

**Plan:**
- Keep the server-side flag `guestAccessEnabled` (from `site_settings`).
- In the navbar/offcanvas: if guest access is disabled AND user is not logged in, show a `.alert.alert-warning` banner or a guest-gate modal explaining sign-in is required.
- The existing `#guestGateBanner` (layout.php lines 504-510) is shown in `<main>` — keep but style as Bootstrap `.alert.alert-warning` with `.btn.btn-primary` "Sign In" that opens the auth modal.
- Add a guest toggle in settings/admin: a settings row to enable/disable guest access (writes to `site_settings.guest_access_enabled`).

### 4.4 Language Switcher (HI / EN / UR)

Currently language is set via `$_GET['lang']` and `$siteSettings['default_language']` (layout.php lines 189-192), with `dir` attribute for Urdu RTL (line 197).

**Plan:**
- Add a language switcher dropdown in the topbar/offcanvas: `.dropdown` with `.btn.btn-outline-secondary.btn-sm.dropdown-toggle` and `.dropdown-menu` containing:
  - English (`lang=en`)
  - हिंदी / Hindi (`lang=hi`)
  - اردو / Urdu (`lang=ur`)
- Preserve the current page in `?next=` or use `window.location.search` to keep `lang` param across navigation.
- Store selected language in `localStorage` and/or session; fall back to `siteSettings.default_language`.
- For Urdu, `dir="rtl"` is already handled — ensure Bootstrap RTL considerations (Bootstrap has an RTL build; if not used, custom overrides for text alignment). For simplicity: keep LTR CSS but add `dir` attribute; note that full RTL layout may need `bootstrap-rtl` or custom overrides — flagged as a follow-up.
- The `data-i18n` attributes already exist throughout views for translation; the language switcher changes the `lang` attribute and the JS i18n system (in `01-state-i18n.js`) loads the matching dictionary.

---

## 5. Post-Login Page Enrichment

### 5.1 User Profile Dropdown in Nav

Replace the single "Sign In / Sign Out" button (layout.php line 374) with:

**Guest:** `<a class="btn btn-outline-primary" href="#" data-bs-toggle="modal" data-bs-target="#authModal">Sign In</a>`

**Logged in:** Bootstrap dropdown:
```html
<div class="dropdown">
  <a class="dropdown-toggle d-flex align-items-center text-decoration-none" href="#" role="button" data-bs-toggle="dropdown" aria-expanded="false">
    <img src="..." class="rounded-circle me-2" width="28" height="28" alt="">
    <span class="d-none d-sm-inline">{{name}}</span>
  </a>
  <ul class="dropdown-menu dropdown-menu-end">
    <li><a class="dropdown-item" href="/settings"><span class="badge text-bg-primary">{{role}}</span> Settings</a></li>
    <li><a class="dropdown-item" href="/profile">Profile</a></li>
    <li><hr class="dropdown-divider"></li>
    <li><a class="dropdown-item text-danger" href="/logout">Sign Out</a></li>
  </ul>
</div>
```

Role badge uses `portalRoleLabel($role)` (layout.php line 20). Role-based visibility:
- `admin` / `super_admin` / `content_admin`: show "Admin Console" → `/admin`
- `teacher` / `moderator` / `reviewer`: show staff-relevant items
- `student` / `topper` / `guest`: standard learner items

### 5.2 Role-Based Navigation

`$navItems` (layout.php lines 127-138) and `$drawerPortalItems` (lines 149-161) already filter `admin` via `$canAccessAdmin`. Extend:

| Role | Visible nav items |
|---|---|
| student / guest | dashboard, notes, flashcards, revision, cbt, community, analytics, feeds, team |
| teacher / reviewer / moderator | + analytics, feeds |
| super_admin / content_admin / support | + admin |

Implementation: add a helper `navItemsForRole($role, $canAccessAdmin)` in `layout.php` or `App\Support\Catalog` that returns the filtered list. Apply to both the top navbar (`navbar-nav`) and offcanvas drawer.

Bottom tabs (`$bottomTabs`) remain role-agnostic (5 learner tabs).

### 5.3 Session Timeout Warning

**Mechanism:**
- PHP session lifetime is controlled by `session.gc_maxlifetime` / `session.cookie_lifetime` (server-side).
- On each page render, layout.php computes `$sessionTtlSeconds` (remaining TTL) from session metadata (e.g., `$_SESSION['__last_activity']` or a custom `last_activity` key).
- Emit a data attribute: `<body data-session-ttl="<?= $ttl ?>">` or a JS config block.
- JS (in `core.js` or new `session-timeout.js`):
  - Start a countdown; at TTL − 60s, show a Bootstrap modal `#sessionTimeoutModal` warning "Your session will expire in 60 seconds."
  - Buttons: "Extend Session" (POST `/api/auth/keepalive` — new lightweight endpoint that touches the session and returns 204) or "Sign Out Now" (→ `/logout`).
  - If the user does nothing, at TTL = 0 redirect to `/session-expired`.

**New endpoint:** `POST /api/auth/keepalive` (exempt from CSRF or carries CSRF) returning `{ ok: true, ttl: N }`. If session already gone → 401, JS redirects to `/session-expired`.

### 5.4 Logout Confirmation

**Before:** `/api/auth/logout` (POST) — direct logout, no confirmation page.

**After:**
- `/logout` route (GET) renders a confirmation page `views/logout.php` (or inline closure in `index.php`):
  - Bootstrap `.card` with "Are you sure you want to sign out?"
  - "Yes, Sign Out" button → POST `/api/auth/logout` via a small form (with CSRF token) or fetch
  - "Cancel" → `window.location.href = document.referrer || '/dashboard'`
- After successful logout, server clears session and redirects to `/` (landing) or `/dashboard?signed_out=1`.
- The auth modal "Sign Out" button (currently line 374) changes to link to `/logout` for logged-in users, with confirmation on that page.

---

## 6. Logout / Session Pages

### 6.1 Dedicated `/logout` Route

**File:** `public/index.php` — add to page-routing `match` block:
```php
'/logout' => (static function () use ($pages): void {
    $user = AuthMiddleware::optionalUser();
    if ($user === null) {
        header('Location: /dashboard');
        exit;
    }
    // render confirmation view
    $pages->render('logout');
})(),
```

**New view:** `views/logout.php` — Bootstrap confirmation card:
```html
<section class="section py-5">
  <div class="container">
    <div class="row justify-content-center">
      <div class="col-md-6 col-lg-4">
        <div class="card text-center">
          <div class="card-body">
            <h1 class="card-title">Sign out?</h1>
            <p class="card-text">You will be signed out of AbhyasOS on this device.</p>
            <form id="logoutForm" action="/api/auth/logout" method="post">
              <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
              <button type="submit" class="btn btn-danger w-100 mb-2">Yes, Sign Out</button>
              <a href="/dashboard" class="btn btn-outline-secondary w-100">Cancel</a>
            </form>
          </div>
        </div>
      </div>
    </div>
  </div>
</section>
```

### 6.2 Session Expired Page with Re-Login Option

**New view:** `views/session-expired.php`.

**Route:** Add to `public/index.php`:
```php
'/session-expired' => $pages->render('session-expired'),
```

**Content (Bootstrap):**
- `.card.text-center` with icon (use `portalSvg('x')` or clock)
- Heading: "Session expired"
- Body: "Your session has expired. Please sign in again to continue."
- `.btn.btn-primary.w-100.mb-2` → opens auth modal OR `href="/dashboard?signin=1"` (triggers auth modal)
- `.btn.btn-outline-secondary.w-100` → `/` landing
- Optional: `data-next` to return to the original page after login (store `window.location.pathname` in `sessionStorage` before redirect).

### 6.3 Auto-Redirect After Session Expiry

**Flow:**
1. JS session-timeout countdown (section 5.3) reaches 0 → `window.location.href = '/session-expired?next=' + encodeURIComponent(window.location.pathname)`.
2. API calls returning 401 (session gone) → global `fetch` interceptor in `core.js` redirects to `/session-expired`.
3. `/session-expired` page shows re-login button; after successful login, JS reads `?next` / `sessionStorage` and redirects back.

**Server-side guard:** Routes that require auth already redirect guests to `/dashboard?signin=1` (see `/admin` pattern, line 555-573). Extend this pattern: any page route that detects `$user === null` and `!$guestAccessEnabled` redirects to `/session-expired` instead of showing the guest gate banner.

---

## 7. New / Modified Files Summary

| File | Action | Purpose |
|---|---|---|
| `views/layout.php` | Modify | Add Bootstrap CSS/JS CDN + fallback; `data-bs-theme`; convert header to `navbar`; convert drawer to `offcanvas`; convert modals (auth, global search, setup wizard) to Bootstrap; convert footer with GitHub links; add toast container; add session-timeout data attributes |
| `views/download.php` | Create | APK download page (version, size, checksum, GitHub links, install instructions) |
| `views/logout.php` | Create | Logout confirmation page |
| `views/session-expired.php` | Create | Session expired page with re-login |
| `views/settings.php` | Modify | Bootstrap form classes (`form-control`, `form-select`, `form-check`); "View on GitHub" / source row; Bootstrap-styled APK card; language switcher row; role badge |
| `views/dashboard.php` | Modify | Bootstrap `card` + grid for KPI/quick-revision; guest-facing features/download CTA; auth-triggered sections |
| `public/index.php` | Modify | Add routes: `/download`, `/logout`, `/session-expired`; add API `GET /api/apk/update`; optionally `POST /api/auth/keepalive` |
| `public/assets/vendor/bootstrap/css/bootstrap.min.css` | Add (vendor) | Local fallback for Bootstrap CSS |
| `public/assets/vendor/bootstrap/js/bootstrap.bundle.min.js` | Add (vendor) | Local fallback for Bootstrap JS Bundle |
| `public/assets/js/session-timeout.js` | Add | Session timeout warning + auto-redirect logic |
| `public/assets/js/bootstrap-modal.js` | Add (or extend `core.js`) | Bootstrap modal show/hide replacing custom `hidden` toggling |
| `public/manifest.webmanifest` | Optional | Add `shortcuts` entry for `/download` ("Download APK") |
| `views/*.php` (all other views) | Modify | Replace custom `.btn`, `.card`, `.badge`, `.field` classes with Bootstrap equivalents; add `form-control` to inputs |

---

## 8. Route Additions Summary

### Page routes (`public/index.php`, `match ($path)` block):

| Route | Handler | Auth | Purpose |
|---|---|---|---|
| `/download` | `$pages->render('download')` | Public | APK download page |
| `/logout` | closure → `$pages->render('logout')` | Required | Logout confirmation |
| `/session-expired` | `$pages->render('session-expired')` | Public | Session expired + re-login |

### API routes (in `/api/` match block):

| Route | Method | Handler | Purpose |
|---|---|---|---|
| `/api/apk/update` | GET | `DownloadController::apkUpdate()` or closure | APK version/checksum JSON |
| `/api/auth/keepalive` | POST | `AuthController::keepalive()` | Session heartbeat (timeout warning) |

---

## 9. Navigation Structure Before/After

### Before (custom, current)

```
<header class="topbar">
  .container.topbar-inner
    .topbar-brand-row: hamburger + brand (logo+wordmark)
    nav.nav > a.nav-link × 10 (dashboard … admin)
    .topbar-actions: search | class switcher | theme toggle | Sign In/Out btn
</header>
<aside id="navDrawerPanel" class="nav-drawer-panel" (custom slide-over, hidden by default)
  .nav-drawer-head: profile + close
  .nav-drawer-body: study items grid + portal items list
  .nav-drawer-foot: theme swatch grid (7 themes)
</aside>
<nav class="bottom-nav mobile-only"> × 5 tabs </nav>
```

### After (Bootstrap 5.3)

```
<nav class="navbar navbar-expand-lg">
  .container-fluid
    a.navbar-brand
    button.navbar-toggler → offcanvas#abhyasOffcanvas
    div.collapse.navbar-collapse
      ul.navbar-nav > li.nav-item > a.nav-link (role-filtered)
        + nav-item: Download APK (.btn.btn-outline-success)
        + auth: guest → Sign In btn (modal); logged → dropdown (avatar, role badge, Settings, Sign Out)
    .d-flex: search | class switcher | theme toggle | language dropdown
</nav>
<div class="offcanvas offcanvas-start" id="abhyasOffcanvas">
  .offcanvas-header (brand + close)
  .offcanvas-body
    nav.nav.flex-column (study items)
    nav.nav.flex-column (portal items, role-filtered)
    hr
    .btn-group theme buttons (light/dark etc.)
    hr
    .d-grid.gap-2: Download APK (.btn.btn-success.w-100) | Sign Out (.btn.btn-outline-danger.w-100)
</div>
<nav class="bottom-nav mobile-only"> × 5 tabs (unchanged) </nav>
```

---

## 10. Bootstrap CDN Links (Reference)

To be verified against https://getbootstrap.com/docs/5.3/getting-started/introduction/#cdn-links at implementation:

| Asset | URL |
|---|---|
| CSS (primary) | `https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css` |
| CSS (rtl, if needed later) | `https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.rtl.min.css` |
| JS Bundle with Popper | `https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js` |
| Local fallback CSS | `/assets/vendor/bootstrap/css/bootstrap.min.css` |
| Local fallback JS | `/assets/vendor/bootstrap/js/bootstrap.bundle.min.js` |

SRI `integrity` attributes and `crossorigin="anonymous"` must be added as shown in section 1.1, with values copied from the official Bootstrap CDN page.

---

## 11. Implementation Phases (Suggested Order)

1. **Phase 1 — Bootstrap CDN + fallback:** Add CSS/JS links to `layout.php`; update CSP; add vendor fallback files.
2. **Phase 2 — Navbar + offcanvas:** Convert header and drawer to Bootstrap `navbar`/`offcanvas`; keep all existing links working.
3. **Phase 3 — Modals:** Convert auth, global search, setup wizard, PGAM badges to Bootstrap modal.
4. **Phase 4 — Forms:** Bootstrap `form-control`/`form-select`/`form-label` + validation in settings and auth forms.
5. **Phase 5 — Cards/tables/alerts/toasts:** Dashboard KPI/quick-revision cards; settings cards; admin tables; Bootstrap alerts/toasts.
6. **Phase 6 — Routes:** Add `/download`, `/logout`, `/session-expired`, `/api/apk/update`, optional keepalive; create the three new views.
7. **Phase 7 — APK + GitHub links:** Download page content; footer GitHub links; settings source-code row; nav download button.
8. **Phase 8 — Pre/post-login enrichment:** Language switcher; profile dropdown; role-based nav; session timeout warning; guest gate as Bootstrap alert.
9. **Phase 9 — Testing:** Cross-theme (light/dark) verification; mobile offcanvas; modal keyboard accessibility; CSP errors; fallback loading when CDN blocked.

---

**Deliverable location:** `apps/php/PLAN_FRONTEND_BOOTSTRAP.md` (this file). No source code was modified during planning.