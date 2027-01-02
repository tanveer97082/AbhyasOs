# Frontend Performance Audit — AbhyasOS PHP Portal

**Audited paths:**
- `apps/php/public/assets/` (CSS, JS, fonts, vendor)
- `apps/php/views/layout.php` (asset loading)
- `apps/php/public/sw.js` (service worker)
- `apps/php/public/manifest.webmanifest` (PWA manifest)
- `apps/php/public/index.php` (entry / asset URL helper)
- `apps/android/portal-src/` (Android WebView portal — 41 JS + 13 CSS source files)

**Severity key:** Critical = blocks first paint / major byte waste · High = noticeable on slow networks · Medium = optimisation opportunity · Low = minor

---

## Executive Summary

The PHP portal has solid foundations (defer on scripts, `display=swap` on Google Fonts, preconnect to font origins, a service worker, and a PWA manifest), but several issues significantly hurt load performance:

1. **The service worker is never registered** — `sw.js` exists but no `navigator.serviceWorker.register()` call exists in any view, so offline caching and precaching never activate.
2. **Render-blocking CSS with no critical CSS** — `tokens.css` + `app.css` block first paint; nothing is inlined or preloaded.
3. **Multiple bundles over 200KB** — `admin.js` (482KB) and `katex.min.js` (275KB) exceed the 200KB single-bundle threshold.
4. **Unoptimised images** — root logos were reduced to `abhyasos-logo-512.svg` (1.9 KB) and WebP fallbacks; no `loading="lazy"`/`srcset` on remaining PNGs.
5. **No `<link rel=preload>`** for critical CSS, fonts, or JS anywhere.
6. **Android WebView portal** ships 41 JS source modules + 13 CSS files (built into multi-hundred-KB bundles), loaded sequentially with `async = false` in `portal_loader.js`.

---

## Detailed Findings

### 1. Bundle Size

| # | File | Size | Severity | Type | Description | Recommended Fix |
|---|------|------|----------|------|-------------|-----------------|
| 1.1 | `apps/php/public/assets/js/admin.js` | 482 KB | High | Bundle size | Single JS bundle over 200KB. Loaded on admin routes; contains constants, i18n, MCQ editor, media, reports, settings, theme, AI console, security, builder, command palette. | Split into route-specific chunks (e.g. admin-core, admin-mcq, admin-reports, admin-theme) and lazy-load non-critical modules via dynamic `import()`. |
| 1.2 | `apps/php/public/assets/js/dist/admin.js` | 305 KB | High | Bundle size | Minified dist copy still over 200KB. | Same as 1.1 — apply splitting at build time so dist reflects it. |
| 1.3 | `apps/php/public/assets/vendor/katex/katex.min.js` | 275 KB | High | Bundle size | KaTeX math rendering engine, over 200KB, loaded on every page via vendor. | Load KaTeX only on pages that render math (CBT, notes, revision) via dynamic import, or use a smaller subset. |
| 1.4 | `apps/php/public/assets/js/features.js` | 185 KB | Medium | Bundle size | Large default route bundle (flashcards, revision, analytics, feeds, syllabus, community). | Split into per-feature chunks and load per route; currently `features.js` is the catch-all for the `default` route in layout.php. |
| 1.5 | `apps/php/public/assets/js/core.js` | 170 KB | Medium | Bundle size | Core shell JS loaded on every page. | Audit for dead code; consider splitting auth/PWA-boot logic out of the core path. |
| 1.6 | `apps/android/app/src/main/assets/portal/portal_core.js` | ~888 KB | Critical | Bundle size | Built Android portal core bundle, far over 200KB. | Split the 41 source modules into mode-specific chunks instead of one monolith. |
| 1.7 | `apps/android/app/src/main/assets/portal/portal_comm_admin.js` | ~384 KB | High | Bundle size | Built Android comm/admin bundle. | Split community and admin code into separate loads. |
| 1.8 | `apps/android/app/src/main/assets/portal/portal_mode_tests.js` | ~240 KB | High | Bundle size | Built Android test-mode bundle over 200KB. | Lazy-load test/CBT code only when the user enters test mode. |
| 1.9 | `apps/android/app/src/main/assets/portal/exam_portal.css` | ~412 KB | High | Bundle size | Single monolithic CSS for the Android portal (built from 13 source files). | Split into critical above-the-fold CSS + deferred mode-specific CSS. |

**Totals (PHP public assets):** CSS ≈ 335 KB, JS ≈ 2.7 MB, vendor ≈ 607 KB, fonts ≈ 268 KB.

---

### 2. Asset Loading

| # | File | Line | Severity | Type | Description | Recommended Fix |
|---|------|------|----------|------|-------------|-----------------|
| 2.1 | `apps/php/views/layout.php` | 207 | High | Asset loading | `<link rel="stylesheet" href=".../tokens.css">` is render-blocking — no `media`, no `preload`, no `async` equivalent for CSS. | Inline critical CSS (tokens + above-the-fold app rules) in a `<style>` block, load the rest as preloaded/asynchronous stylesheets. |
| 2.2 | `apps/php/views/layout.php` | 208 | High | Asset loading | `<link rel="stylesheet" href=".../app.css">` is render-blocking (82 KB). Same as 2.1. | Same as 2.1 — extract critical CSS, defer the remainder. |
| 2.3 | `apps/php/views/layout.php` | 207–208 | Medium | Asset loading | Two separate external stylesheets instead of one combined critical + deferred load. | Combine into a single critical inline block + one deferred external stylesheet. |
| 2.4 | `apps/php/views/layout.php` | 318–319 | Low | Asset loading | Firebase compat SDKs (`firebase-app-compat.js`, `firebase-auth-compat.js`) use `defer` — good — but are fetched from `www.gstatic.com` with no `preconnect`. | Add `<link rel="preconnect" href="https://www.gstatic.com" crossorigin />`. |
| 2.5 | `apps/php/views/layout.php` | 321 | Low | Asset loading | Google One Tap (`accounts.google.com/gsi/client`) uses `async defer` — good — but no `preconnect` to `accounts.google.com`. | Add `<link rel="preconnect" href="https://accounts.google.com" crossorigin />`. |
| 2.6 | `apps/php/views/layout.php` | 653–666 | Low | Asset loading | Local scripts use `defer` correctly; no `async` where it would help (e.g. legacy banner). No `<link rel=preload>` for `core.js` or route scripts. | Add `rel="preload" as="script"` for `core.js` (used on every page) so it fetches in parallel with HTML parsing. |
| 2.7 | `apps/android/portal-src/portal_loader.js` | 36 | Critical | Asset loading | `script.async = false` — scripts are injected and executed **sequentially and blocking** in the WebView. | Use `async = true` where order doesn't matter, or concatenate into fewer bundles; consider ES modules with dynamic imports. |
| 2.8 | `apps/android/portal-src/portal_loader.js` | 6–13 | High | Asset loading | Loads `./portal/portal_core.js` plus mode-specific files sequentially — waterfall of blocking requests. | Bundle by mode into a single entry per mode, or load in parallel with `Promise.all`-style script injection. |

---

### 3. Image Optimization

| # | File | Line | Severity | Type | Description | Recommended Fix |
|---|------|------|----------|------|-------------|-----------------|
| 3.1 | `/abhyasos-logo-512.svg` | N/A | Low | Image | 1.9 KB SVG logo at repo root; root 1024/2048 PNGs deleted, WebP (22 KB) fallback exists. | Already resolved — SVG (1.9 KB) and WebP (22 KB) fallbacks exist; root 1024/2048 PNGs deleted. |
| 3.2 | `/abhyasos-logo-2048.png` | N/A | Low | Image | Deleted — 1.8 MB root PNG logo no longer exists; SVG (1.9 KB) and WebP (22 KB) fallbacks exist. | Resolved — file deleted; use `abhyasos-logo-512.svg` or WebP fallback instead. |
| 3.3 | `/abhyasos-logo-512.png` | N/A | High | Image | 173 KB PNG logo. | Convert to WebP or use the existing SVG. |
| 3.4 | `apps/php/public/icons/icon-512.png` | N/A | Medium | Image | 173 KB PWA icon (PNG). | Add WebP/AVIF variants. |
| 3.5 | `apps/php/public/icons/icon-maskable-512.png` | N/A | Medium | Image | 148 KB maskable icon (PNG). | Add WebP variant. |
| 3.6 | `apps/php/views/layout.php` | 337 | Medium | Image | `<img src="...siteLogoUrl...>"` (when a custom logo is set) has no `loading="lazy"`, no `srcset`, no `sizes`, no `fetchPriority`. | Add `loading="lazy"` for below-the-fold logos, `srcset`/`sizes` for responsive delivery, and `fetchPriority="high"` for the above-the-fold brand logo. |
| 3.7 | `apps/php/views/layout.php` | 380 | Low | Image | Drawer avatar uses inline SVG or user-uploaded image with no lazy attributes. | Add `loading="lazy"` to user avatars. |
| 3.8 | `apps/php/views/layout.php` | 204 | Low | Image | `favicon.svg` is used (good — SVG), but no WebP/PNG fallback declared. | Favicon is fine as SVG; ensure `sizes` attribute on apple-touch-icon. |

---

### 4. Caching

| # | File | Line | Severity | Type | Description | Recommended Fix |
|---|------|------|----------|------|-------------|-----------------|
| 4.1 | `apps/php/views/layout.php` | — | Critical | Caching | **Service worker `sw.js` is never registered.** No `navigator.serviceWorker.register('/sw.js')` exists in `layout.php`, `index.php`, or any view. Offline/precaching code in `sw.js` is dead code. | Add registration in `layout.php` (or a page-level script): `if ('serviceWorker' in navigator) { navigator.serviceWorker.register('/sw.js'); }`. |
| 4.2 | `apps/php/public/sw.js` | 16–40 | High | Caching | `SHELL_URLS` references `/assets/css/tokens.css`, `/assets/css/app.css`, `/assets/js/core.js`, etc. — but `assetUrl()` in layout.php rewrites these to `/assets/css/dist/...` and `/assets/js/dist/...` with `?v=` cache-busting. The SW will never match the dist URLs, so precache install fails for the actual served assets. | Update `SHELL_URLS` to use the dist paths (or make `assetUrl()` not rewrite for SW-matched paths), and include the `?v=` versioned URLs. |
| 4.3 | `apps/php/public/sw.js` | 39 | High | Caching | `NotoNastaliqUrdu.woff2` (268 KB) is in `SHELL_URLS` but no other fonts; Google Fonts are not cached. | Add font preloading/caching for self-hosted Urdu font; rely on browser cache for Google Fonts. |
| 4.4 | `apps/php/public/index.php` | — | Medium | Caching | No `Cache-Control` headers are set on static asset responses in PHP (delegated to server/nginx config). | Configure `Cache-Control: public, max-age=31536000, immutable` for versioned assets (`?v=` mtime-busted URLs) in nginx (`deploy/nginx-abhyasos.conf`). |
| 4.5 | `apps/php/public/sw.js` | 361–362 | Medium | Caching | Activate handler deletes stale caches not in `ACTIVE_CACHES` — good. But no cache versioning strategy for asset content changes beyond the `v3` constant. | Bump `SHELL_CACHE`/`PAGES_CACHE` version when assets change; the `assetUrl()` mtime helps browser caching but SW cache keys are path-only for unversioned assets. |
| 4.6 | `apps/android/app/src/main/assets/exam_portal.html` | 6–8 | Low | Caching | `<meta http-equiv="Cache-Control" content="no-cache, no-store, must-revalidate">` — forces revalidation on every WebView load, defeating local asset caching. | Remove no-store for the portal shell; rely on WebViewAssetLoader serving local assets directly from the APK. |

---

### 5. Font Loading

| # | File | Line | Severity | Type | Description | Recommended Fix |
|---|------|------|----------|------|-------------|-----------------|
| 5.1 | `apps/php/views/layout.php` | 206 | Low | Font | Google Fonts loaded with `display=swap` in the URL — good — but **no `<link rel=preload>`** for the critical font (Plus Jakarta Sans / Noto Sans Devanagari used in UI text). | Add `<link rel="preload" as="font" type="font/woff2" crossorigin href="...">` for the critical font, or self-host the font subset and preload it. |
| 5.2 | `apps/php/views/layout.php` | 204–205 | Low | Font | `preconnect` to `fonts.googleapis.com` and `fonts.gstatic.com` present — good. | Keep; add `rel=preload` as above. |
| 5.3 | `apps/php/public/assets/fonts/NotoNastaliqUrdu.woff2` | N/A | High | Font | 268 KB self-hosted Urdu font, no `preload`, no `font-display` control in CSS (it's referenced in `tokens.css`/`app.css`). | Add `font-display: swap` in the `@font-face` and `<link rel="preload" as="font">` in `<head>`. |

---

### 6. Critical CSS

| # | File | Line | Severity | Type | Description | Recommended Fix |
|---|------|------|----------|------|-------------|-----------------|
| 6.1 | `apps/php/views/layout.php` | 207–208 | Critical | Critical CSS | **No critical CSS is inlined.** Both `tokens.css` (10 KB) and `app.css` (82 KB) are external, render-blocking stylesheets. First paint is delayed until both load. | Inline above-the-fold/critical CSS (tokens, layout, typography, colors) in a `<style>` block in `<head>`, then load the full `app.css` asynchronously (e.g. `media="print" onload="this.media='all'"` pattern or `rel="preload"` + `onload`). |

---

### 7. HTTP Requests

| # | File | Line | Severity | Type | Description | Recommended Fix |
|---|------|------|----------|------|-------------|-----------------|
| 7.1 | `apps/php/views/layout.php` | 207–208, 318–322, 653–666 | Medium | Requests | Multiple separate resources (2 CSS + Firebase x2 + One Tap + core.js + route script) — each a separate connection. With HTTP/2 this is less critical, but still adds round-trips. | Combine non-critical JS into fewer bundles; keep route-level splitting but reduce the per-page request count. |
| 7.2 | `apps/android/portal-src/js/` | — | Critical | Requests | **41 separate JS source modules** (`00-themes-and-utils.js` … `99-boot-wiring.js`) plus `portal_loader.js`. Even though they are built into 5 bundles (`portal_core.js`, `portal_comm_admin.js`, `portal_mode_*.js`), the source structure encourages per-file loading and the built bundles are still very large. | Consolidate into mode-specific entry points; lazy-load community/admin/test code. |
| 7.3 | `apps/android/portal-src/css/` | — | High | Requests | **13 separate CSS source files** built into one `exam_portal.css` (412 KB). | Keep the single build output but split critical vs. deferred CSS within it. |
| 7.4 | `apps/php/public/assets/vendor/katex/fonts/` | — | Medium | Requests | 18 individual KaTeX `.woff2` font files, each a separate request. | Subset fonts to glyphs actually used, or serve as a single base64-encoded stack for the most common glyphs. |

---

### 8. Service Worker

| # | File | Line | Severity | Type | Description | Recommended Fix |
|---|------|------|----------|------|-------------|-----------------|
| 8.1 | `apps/php/views/layout.php` | — | Critical | Service Worker | `sw.js` exists (v3) but is **never registered** anywhere in the PHP views. | Register it in `layout.php` (see 4.1). |
| 8.2 | `apps/php/public/sw.js` | 16–40 | High | Service Worker | Precached `SHELL_URLS` point at `/assets/css/tokens.css`, `/assets/js/core.js`, etc., but the live site serves `/assets/css/dist/...` and `/assets/js/dist/...` via `assetUrl()`. Precaching will miss/mismatch. | Align `SHELL_URLS` with dist paths and versioned query strings. |
| 8.3 | `apps/php/public/sw.js` | 29 | High | Service Worker | `skipWaiting()` only called `if (!self.registration || !self.registration.active)` — on install, meaning an updated SW may not activate immediately; no user-facing "refresh to update" trigger is wired from the page (message listener exists at line 367 but no page-side code posts `SKIP_WAITING`). | Add page-side code to post `SKIP_WAITING` when a new SW is waiting, and show an update toast. |
| 8.4 | `apps/php/public/sw.js` | 42–59 | Medium | Service Worker | `SSR_PAGES` cache set is populated on install for `/`, `/dashboard`, `/notes` but other pages (`/cbt`, `/exams`, `/settings`, …) are network-first with a 2.5 s timeout — acceptable. | Consider precaching `/cbt` and `/notes` too since they are high-traffic learner pages. |
| 8.5 | `apps/php/public/sw.js` | — | Low | Service Worker | No stale-cache corruption detected; `ACTIVE_CACHES` cleanup in `activate` is correct. | Keep current behavior. |

---

### 9. Android Portal (WebView)

| # | File | Line | Severity | Type | Description | Recommended Fix |
|---|------|------|----------|------|-------------|-----------------|
| 9.1 | `apps/android/portal-src/portal_loader.js` | 25–43 | Critical | Requests / Service Worker | `loadSequential()` injects scripts one at a time with `async = false`, blocking WebView execution until each loads. | Load in parallel or bundle into one entry per mode. |
| 9.2 | `apps/android/portal-src/js/99-boot-wiring.js` | 46–95 | High | Bundle size | `bootPortalRuntime()` eagerly initialises every subsystem (charts, PDF, audio, CBT, community, admin, AI tutor) regardless of mode. | Lazy-initialise subsystems on first use; split `sharedDeps` so unused modules aren't parsed. |
| 9.3 | `apps/android/app/src/main/assets/exam_portal.html` | 22 | High | Asset loading | Single `exam_portal.css` (412 KB) blocks rendering in the WebView. | Inline critical CSS, defer the rest. |
| 9.4 | `apps/android/app/src/main/assets/exam_portal.html` | 6–8 | Low | Caching | `no-cache, no-store, must-revalidate` meta disables browser caching for the shell. | Remove; assets are local via WebViewAssetLoader anyway. |
| 9.5 | `apps/android/portal-src/js/05-pdf-viewer-shared.js` | — | Medium | Bundle size | PDF viewer code is in the core bundle even for non-PDF users. | Code-split PDF viewer behind dynamic import. |

---

### 10. Preconnect / Preload

| # | File | Line | Severity | Type | Description | Recommended Fix |
|---|------|------|----------|------|-------------|-----------------|
| 10.1 | `apps/php/views/layout.php` | 204–205 | Low | Preconnect | `preconnect` to `fonts.googleapis.com` and `fonts.gstatic.com` present — good. | Keep. |
| 10.2 | `apps/php/views/layout.php` | — | Medium | Preconnect | **Missing `preconnect` for `accounts.google.com`** (Google One Tap SDK, line 321) and **`www.gstatic.com`** (Firebase SDK, lines 318–319). | Add `<link rel="preconnect" href="https://accounts.google.com" crossorigin />` and `<link rel="preconnect" href="https://www.gstatic.com" crossorigin />`. |
| 10.3 | `apps/php/views/layout.php` | — | Medium | Preconnect | Firebase project domain `gen-lang-client-03527469-7aaf8.firebaseapp.com` and `firebasestorage.app` used in config; no preconnect. | Add preconnect for Firebase domains if used at page load. |
| 10.4 | `apps/php/views/layout.php` | 207–208 | High | Preload | **No `<link rel="preload">`** for `tokens.css`, `app.css`, `core.js`, or the self-hosted Urdu font. | Add `rel="preload" as="style"` for critical CSS and `rel="preload" as="script"` for `core.js`; add `rel="preload" as="font"` for `NotoNastaliqUrdu.woff2`. |

---

### 11. PWA / Manifest

| # | File | Line | Severity | Type | Description | Recommended Fix |
|---|------|------|----------|------|-------------|-----------------|
| 11.1 | `apps/php/public/manifest.webmanifest` | 95 | Low | PWA | `"screenshots": []` — empty screenshots array; Chrome may show a less compelling install prompt. | Add screenshot images (1280×720 and mobile) to the manifest. |
| 11.2 | `apps/php/public/manifest.webmanifest` | 16–38 | Low | PWA | Icons are PNG only; no WebP/AVIF icon variants declared. | Add WebP icon objects in `icons[]`. |
| 11.3 | `apps/php/views/layout.php` | 286 | Low | PWA | Manifest linked correctly. | Keep. |
| 11.4 | `apps/php/views/layout.php` | — | Low | PWA | No `beforeinstallprompt` handling or install UI; relies on browser's default install prompt. | Add custom install prompt for better PWA adoption. |

---

## Quick Reference — Issues by Type

**Bundle size:** 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 9.2, 9.5  
**Asset loading:** 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8  
**Image:** 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8  
**Caching:** 4.1, 4.2, 4.3, 4.4, 4.5, 4.6  
**Font:** 5.1, 5.2, 5.3  
**Critical CSS:** 6.1  
**Requests:** 7.1, 7.2, 7.3, 7.4  
**Service Worker:** 8.1, 8.2, 8.3, 8.4, 8.5  
**Android portal:** 9.1, 9.2, 9.3, 9.4, 9.5  
**Preconnect/preload:** 10.1, 10.2, 10.3, 10.4  
**PWA:** 11.1, 11.2, 11.3, 11.4

---

## Top Priority Fixes (Highest Impact)

1. **Register the service worker** in `layout.php` (Critical — offline support currently does nothing).
2. **Align SW precache URLs with dist paths** in `sw.js` (High — precaching misses actual assets).
3. **Inline critical CSS** and defer `app.css` (Critical — first paint blocked by 82 KB external CSS).
4. **Split `admin.js` (482 KB) and `katex.min.js` (275 KB)** — load KaTeX only on math pages (High — over 200KB bundles).
5. **Resolved** — `abhyasos-logo-1024.png` (553 KB) deleted; replaced by `abhyasos-logo-512.svg` (1.9 KB) and WebP fallback (no longer a current problem).
6. **Add `<link rel=preload>`** for critical CSS, `core.js`, and the Urdu font (High).
7. **Add `preconnect` for `accounts.google.com` and `www.gstatic.com`** (Medium).
8. **Android portal:** parallelise/lazy-load the 41 JS modules and split the 412 KB monolithic CSS (Critical for WebView startup).