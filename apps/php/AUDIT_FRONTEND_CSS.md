# AbhyasOS PHP — Frontend CSS / UI-UX Audit Report

**Audited files**
- `apps/php/public/assets/css/tokens.css` (386 lines) — design tokens, 7 themes
- `apps/php/public/assets/css/app.css` (1,828 lines) — learner portal styles
- `apps/php/public/assets/css/admin.css` (1,670 lines) — admin console styles
- `apps/php/public/assets/css/dist/*.css` (minified copies served by `assetUrl()` when newer than source)
- `apps/php/views/layout.php` (668 lines) — base template
- Sampled views: `exams.php`, `settings.php`, `dashboard.php`, `analytics.php`, `print.php`, `flashcards.php`, `feeds.php`, `notes.php`, `admin.php`

**Scope:** CSS bugs, responsive design, theme system, accessibility, performance, design-token consistency, reset, vendor CSS, RTL, print styles.

**No code was modified.** This report only documents findings.

---

## Summary

| Severity | Count |
|----------|-------|
| Critical | 1 |
| High     | 3 |
| Medium   | 8 |
| Low      | 10 |

**Key finding:** a Critical responsive bug hides the entire topbar (including the mobile menu toggle) on every non-dashboard mobile page, making the navigation drawer unreachable. The theme system, focus handling, reduced-motion/reduced-transparency support, and print styles are generally well implemented.

---

## Detailed Issues

### Critical

#### C-1. Mobile topbar hidden on most pages → navigation drawer unreachable
- **File:** `apps/php/public/assets/css/app.css`
- **Lines:** 68–75
- **Type:** Responsive / CSS bug
- **Severity:** Critical
- **Description:**
  ```css
  @media (max-width: 768px) {
    body:not([data-page="dashboard"]):not([data-page="home"]) .topbar { display: none; }
    ...
  }
  ```
  On any viewport ≤768 px, the whole `.topbar` is hidden on every page except `dashboard` (and `home`, which does not exist in the navigation). That removes `#mobileNavToggle` (the drawer opener), `#themeToggle`, global search, class switcher, and auth button on notes, CBT, exams, flashcards, feeds, analytics, team, settings, AI class, print, and admin. The bottom-nav only covers 5 tabs, so most of the portal has no way to open the drawer on mobile.
- **Recommended fix:** Do not `display: none` the entire topbar. Keep `.topbar` (at least the brand + `mobileNavToggle` + theme toggle) visible on mobile and hide only secondary chunks, or restructure so the hamburger toggle lives outside the topbar and is always visible at ≤768 px.

---

### High

#### H-1. Invalid `translatex()` breaks RTL sidebar transform (admin)
- **File:** `apps/php/public/assets/css/admin.css`
- **Lines:** 1518–1519
- **Type:** CSS bug / RTL
- **Severity:** High
- **Description:**
  ```css
  [dir="rtl"] #wpSidebar { transform: translatex(100%); }   /* invalid */
  [dir="rtl"] #wpSidebar.is-open { transform: translatex(0); } /* invalid */
  ```
  CSS transform functions are case-sensitive: `translatex()` is not a valid function, so both declarations are ignored. In RTL mode the admin sidebar (`position: fixed`, already translated off-screen at default) can never be visually hidden or shown via the `is-open` class — the RTL sidebar is effectively broken.
- **Recommended fix:** Change `translatex(` to `translateX(` in both rules.

#### H-2. OMR bubble is a 26×26 px touch target
- **File:** `apps/php/public/assets/css/app.css`
- **Lines:** 1762–1776 (`.cbt-omr-bubble`)
- **Type:** Responsive / Accessibility (touch target)
- **Severity:** High
- **Description:** `.cbt-omr-bubble` is a clickable bubble with fixed `width: 26px; height: 26px;` and no compensating padding. It is not included in the `(pointer: coarse)` touch-target enlargement block (lines 1071–1125), so on touch devices it remains well below the 44×44 px minimum (tokens.css defines `--touch-target: 48px`). This is a bubble-sheet control used during timed tests, where precision matters.
- **Recommended fix:** Increase the bubble to at least 44×44 px, or keep the visual bubble at 26 px and add `padding`/an absolute `::after` inset target area (pattern already used at lines 1100–1124), and add `.cbt-omr-bubble` to the coarse-pointer selector list.

#### H-3. No global responsive image rule
- **File:** `apps/php/public/assets/css/app.css`
- **Lines:** N/A (missing rule)
- **Type:** Responsive
- **Severity:** High
- **Description:** There is no global `img { max-width: 100%; height: auto; display: block; }`. Individual components opt in (`.msg-image` line 1577, `.rev-diagram-card img` line 1447, `.diagram-wrap svg` line 1004, `.notes-prose svg` line 464), but `` inside `.notes-prose` and other user/content areas can overflow narrow screens and break layout. Note `.abhyas-logo-svg` is intentionally fixed 32×32 px.
- **Recommended fix:** Add a global rule:
  ```css
  img { max-width: 100%; height: auto; display: block; }
  svg { max-width: 100%; height: auto; display: block; }
  ```
  scoped so fixed-size UI icons (`.ui-svg`, `.abhyas-logo-svg`) are not affected (they already set explicit widths).

---

### Medium

#### M-1. CSS references an ID that does not exist in any view (`#globalLangToggle`)
- **File:** `apps/php/public/assets/css/app.css`
- **Lines:** 807–813, 876
- **Type:** CSS bug
- **Severity:** Medium
- **Description:** The `(max-width: 640px)` block styles `#globalLangToggle` (min-width, padding, hides inner icons), but no element with `id="globalLangToggle"` exists in `layout.php` or any other view. Dead CSS that suggests a missing language-toggle UI or a renamed/removed element.
- **Recommended fix:** Either add the `#globalLangToggle` button to the topbar (settings.php already has a language concept) or remove the dead rules.

#### M-2. Multiple touch targets below 44 px not covered by the coarse-pointer rule
- **File:** `apps/php/public/assets/css/app.css`
- **Lines:** 273; 1295; 1347; 1452; 1466; 1517; 78 (icon-btn 36×36 px default)
- **Type:** Responsive / Accessibility (touch target)
- **Severity:** Medium
- **Description:** The `(pointer: coarse)` block (lines 1071–1125) enlarges `.icon-btn`, `.btn`, `.tab-btn`, `.tab`, `.tier-seg-btn`, `.topic-pill-btn`, `.pal-btn`, `.opt-btn` to `--touch-target` (48 px). The following interactive elements are **not** covered:
  - `.class-selector-pill` — `min-height: 36px` (line 1295)
  - `.rev-mode-btn` — `min-height: 36px` (line 1347)
  - `.seg-btn` — `min-height: 28px` (line 1452)
  - `.rev-fc-filter-btn` — `min-height: 32px` (line 1466)
  - `.rev-fb-input` — `min-height: 40px` (line 1517)
  - `input[type="checkbox"]`, `input[type="radio"]` — `18×18 px` (line 273)
  - `.icon-btn` — `36×36 px` default remains on fine-pointer devices that also support touch
- **Recommended fix:** Extend the coarse-pointer selector list to include these, and enforce a minimum 44×44 px target (use the existing `::after` inset pattern from lines 1100–1124 for small visual controls).

#### M-3. Touch-target token is reduced on the smallest screens
- **File:** `apps/php/public/assets/css/app.css`
- **Lines:** 386–387
- **Type:** Responsive / Accessibility
- **Severity:** Medium
- **Description:** `@media (max-width: 380px) { :root { --touch-target: 44px; } }` lowers the touch-target token precisely on the smallest devices where accurate tapping is hardest. This contradicts the 48 px token and the 44 px accessibility minimum.
- **Recommended fix:** Remove the reduction; keep `--touch-target: 48px` at all breakpoints.

#### M-4. No skip-to-content link
- **File:** `apps/php/views/layout.php`
- **Lines:** 327 onward (first focusable element is `#mobileNavToggle` inside `.topbar`)
- **Type:** Accessibility
- **Severity:** Medium
- **Description:** Keyboard users must tab through the topbar, brand, nav links, actions, and drawer on every page before reaching `<main>`. There is no visually hidden "Skip to content" link (admin.css defines `.wp-sr-only` at line 60, proving the pattern is known in the codebase, but layout.php does not use it).
- **Recommended fix:** Add a skip link as the first focusable element inside `<body>`:
  ```html
  <a href="#main-content" class="wp-sr-only focusable-skip">Skip to content</a>
  ```
  and add `id="main-content"` to `<main>`, plus a `:focus` style for the skip link.

#### M-5. RTL support is admin-only; learner portal has no base RTL rules
- **Files:** `apps/php/public/assets/css/app.css` (535–537), `apps/php/public/assets/css/admin.css` (1469–1526), `apps/php/views/layout.php` (197)
- **Type:** RTL / Theme
- **Severity:** Medium
- **Description:**
  - `layout.php` emits `<html lang="...">` but never sets `dir="rtl"`, even though the locale can be switched (`lang=hi` etc.; Urdu would require RTL).
  - `app.css` only has utility classes `.rtl-urdu` / `.urdu-text` (lines 535–537) with no `[dir="rtl"]` base mirroring (margins, flex direction, scrollbar, sidebar, modals).
  - Full RTL (`[dir="rtl"]` rules) exists only in `admin.css` (Phase 8.3, lines 1469–1526).
- **Recommended fix:** When an RTL language is active, emit `dir="rtl"` on `<html>` in `layout.php`, and add base `[dir="rtl"]` mirroring rules to `app.css` (flex row-reverse, text-align flip, padding-inline-start/end swap) mirroring the admin.css Phase 8.3 approach.

#### M-6. Theme token overlay only maps tokens for the default theme
- **File:** `apps/php/views/layout.php`
- **Lines:** 246–279 (`<style id="abhyasos-theme-token-map">`)
- **Type:** Theme system
- **Severity:** Medium
- **Description:** The published `--tt-*` token map is emitted inside `html[data-theme="<defaultTheme>"]` only (e.g. `html[data-theme="light"]`). If a user switches to dark/midnight/etc., published custom token overrides (`--tt-color-bg`, etc.) will not apply to that theme; the bundled `tokens.css` values win. The comment block (lines 209–237) describes a shared published theme across portal/builder/Android, so multi-theme token mapping is expected.
- **Recommended fix:** Emit the `--tt-*` mapping for every supported theme selector (or scope `html[data-theme="*"]` per theme) so published tokens apply regardless of the active theme. Verify `ThemeTokens::emitCssVars()` output covers all themes.

#### M-7. Design text-scale does not actually scale body text
- **Files:** `apps/php/public/assets/css/tokens.css` (14–16), `apps/php/public/assets/css/app.css` (4–16)
- **Type:** Design token / Accessibility
- **Severity:** Medium
- **Description:** `html { font-size: calc(16px * var(--abhyas-text-scale)); }` is intended to scale rem-based text (0.9/1/1.125/1.25), but `body { font-size: 14.5px; }` overrides it with a fixed px value, so body text never scales with `--abhyas-text-scale`. Mixing `px` (body) with `rem` (components using `rem`) creates an inconsistent type scale.
- **Recommended fix:** Express body text in `rem` (e.g. `font-size: 0.90625rem` ≈ 14.5 px at 16 px root) so the root scaling applies, or document that text-scale only affects rem-based components.

#### M-8. Unused design tokens defined in every theme
- **File:** `apps/php/public/assets/css/tokens.css`
- **Lines:** 7 (`--radius-control`); 29/88/139/190/242/293/344 (`--text-primary`); 34/93/144/195/247/298/349 (`--accent-spark`); 35/94/145/196/248/299/350 (`--badge-bg`); 36/95/146/197/249/300/351 (`--shadow-card`)
- **Type:** Design token
- **Severity:** Medium
- **Description:** These tokens are defined in all 7 themes but are never referenced by any rule in `app.css` or `admin.css` (verified by search). `--text-primary` is effectively duplicated by `--ink`/`--text-primary` aliasing with identical values in every theme. Dead tokens inflate the token surface and risk drift during theme edits.
- **Recommended fix:** Remove unused tokens or start consuming them (e.g. replace hardcoded `rgba(6, 182, 212, 0.14)` in `.badge-spark` at line 222 with `--accent-spark` / `--badge-bg`).

---

### Low

#### L-1. Dead utility: `.print-only` never used in HTML
- **File:** `apps/php/public/assets/css/app.css`
- **Line:** 1225
- **Type:** Performance (unused CSS)
- **Severity:** Low
- **Description:** `.print-only { display: block !important; }` is declared inside `@media print` but no view uses `class="print-only"`. The inverse `.no-print` is used widely (layout.php, exams.php, print.php).
- **Recommended fix:** Remove `.print-only` or adopt it in print views.

#### L-2. Render-blocking, unpartitioned CSS in `<head>`
- **File:** `apps/php/views/layout.php`
- **Lines:** 207–208
- **Type:** Performance
- **Severity:** Low
- **Description:** `tokens.css` and `app.css` are regular render-blocking `<link rel="stylesheet">` in `<head>`. The large `@media print` block (app.css 1131–1268) blocks first paint even though it is only needed when printing. `app.css` is ~1.8k lines.
- **Recommended fix:** Split print styles into a separate stylesheet loaded with `media="print"` (or `media="print" onload="this.media='all'"`) so the critical path is smaller. Keep tokens.css blocking to prevent theme FOUC.

#### L-3. No CSS containment
- **File:** `apps/php/public/assets/css/app.css`
- **Lines:** 1017–1025 (uses `content-visibility: auto` only)
- **Type:** Performance
- **Severity:** Low
- **Description:** Long lists (MCQs, flashcards, notices, feeds) use `content-visibility: auto` with `contain-intrinsic-size`, which is good, but there is no `contain: layout style paint` on isolated widgets (modals, drawer, cards), so style recalc can leak across subtrees.
- **Recommended fix:** Add `contain: content` (or `strict` where safe) to `.modal-card`, `.nav-drawer-panel`, `.card` variants that are independent widgets.

#### L-4. Vendor KaTeX CSS loads late / hardcoded without cache busting
- **Files:** `apps/php/public/assets/js/core/02-dom-math.js` (133–137), `apps/php/views/admin.php` (120), `apps/php/public/assets/css/app.css` (465–469)
- **Type:** Vendor CSS / Performance
- **Severity:** Low
- **Description:** `katex.min.css` exists locally (`/assets/vendor/katex/katex.min.css`, also precached in `sw.js`). The learner portal injects it via JS only when math is detected (good: not render-blocking), which can cause math FOUC. `admin.php` hardcodes `/assets/vendor/katex/katex.min.css` without `?v=` cache busting and without routing through `assetUrl()`, so it bypasses the dist/mtime fallback and can be served stale (also noted in `AUDIT_VIEWS.md`).
- **Recommended fix:** Route admin.php's KaTeX link through `assetUrl()`/Http::assetUrl for cache busting; consider preloading `katex.min.css` where math is common.

#### L-5. Partial CSS reset
- **File:** `apps/php/public/assets/css/app.css`
- **Lines:** 1–16
- **Type:** Missing CSS reset
- **Severity:** Low
- **Description:** Only `box-sizing: border-box`, `[hidden]`, and `body { margin: 0 }` are reset. Heading margins, list padding, fieldset/margin defaults are browser-default, causing cross-browser spacing drift (especially on iOS Safari vs Chrome).
- **Recommended fix:** Add a minimal reset for headings, lists, fieldset, button margin/font inheritance, or document reliance on browser defaults.

#### L-6. Hidden-scrollbar pattern removes scroll affordance
- **File:** `apps/php/public/assets/css/app.css`
- **Lines:** 51–52 (`.nav`), plus similar `::-webkit-scrollbar { display: none }` in `exams-cat-rail`/tabs contexts
- **Type:** Responsive
- **Severity:** Low
- **Description:** `.nav { overflow-x: auto; scrollbar-width: none; }` plus `-webkit-scrollbar { display: none }` hides scroll indicators on a horizontally scrollable navigation. Users may not realize more nav items exist off-screen (no scroll shadow/hint either).
- **Recommended fix:** Keep scrollbars visible on coarse-pointer devices, or add a persistent "scrollable" hint (fading gradient mask already used for rails at lines 1037–1038 — reuse that pattern).

#### L-7. Duplicate responsive rules in admin.css (maintenance risk)
- **File:** `apps/php/public/assets/css/admin.css`
- **Lines:** 957–963 and 1116–1118 (`.wp-code-wrap` / `.wp-editor-area` / `.wp-preview` / `.wp-katex-preview` heights); 965–967 and 1116 (grid columns)
- **Type:** CSS bug (duplicate declarations)
- **Severity:** Low
- **Description:** Identical overrides are repeated under both `@media (max-width: 900px)`/`@media (max-width: 860px)` and `@media (max-width: 600px)`. Values are currently consistent, but future edits can diverge silently.
- **Recommended fix:** Consolidate into a single mobile breakpoint block.

#### L-8. Admin sidebar uses `vh` instead of `dvh`
- **File:** `apps/php/public/assets/css/admin.css`
- **Line:** 178 (`.wp-sidebar { height: calc(100vh - var(--wp-topbar-h)); }`)
- **Type:** Responsive
- **Severity:** Low
- **Description:** Uses `100vh` which can overflow/be clipped by mobile browser address bars; learner CSS correctly uses `100dvh` in many places (e.g. app.css line 7, 441).
- **Recommended fix:** Use `dvh` with `vh` fallback.

#### L-9. Hardcoded color in `.badge-spark`
- **File:** `apps/php/public/assets/css/app.css`
- **Line:** 222
- **Type:** Design token
- **Severity:** Low
- **Description:** `.badge-spark { background: rgba(6, 182, 212, 0.14); color: var(--accent-spark); }` hardcodes `rgba(6, 182, 212, 0.14)` instead of using `--badge-bg`/`--accent-spark` tokens, so the badge does not recolor across the 7 themes.
- **Recommended fix:** Use `background: var(--badge-bg);` (theme-defined) so it follows the active theme.

#### L-10. `:focus` used instead of `:focus-visible` in one place
- **File:** `apps/php/public/assets/css/app.css`
- **Line:** 1522 (`.rev-fb-input:focus`)
- **Type:** Accessibility
- **Severity:** Low
- **Description:** Always-visible outline on focus (including mouse users), while the rest of the codebase correctly uses `:focus-visible` (line 286–288, admin.css line 327–350).
- **Recommended fix:** Change to `.rev-fb-input:focus-visible`.

#### L-11. Build-drift risk between `src` and `dist/` CSS
- **Files:** `apps/php/public/assets/css/dist/*`, `apps/php/views/layout.php` (56–70)
- **Type:** Performance / Build
- **Severity:** Low
- **Description:** `assetUrl()` serves `dist/` when its mtime ≥ source mtime. Currently dist files are newer than source (e.g. `dist/app.css` 22:42 vs `app.css` 18:02), so dist is what is actually shipped. Any future edit to `src/*.css` that is not rebuilt into `dist/` will be silently ignored in production.
- **Recommended fix:** Document that `dist/` must be regenerated alongside source edits, or stop preferring dist and serve source with cache-busting queries.

---

## What is done well (positives)

- Full reset foundation: `box-sizing: border-box` globally and `[hidden] { display: none !important }`.
- Robust focus management: `:focus-visible` rings with `var(--ring)` token on inputs/buttons/links (app.css 286–288; admin.css 327–350 with 3 px ring + offset).
- Respects `prefers-reduced-motion` (app.css 1127–1129; admin.css 1170–1172) and `prefers-reduced-transparency` (app.css 387–393).
- Coarse-pointer touch-target enlargement to `--touch-target` (48 px) for the main control set (app.css 1071–1125).
- Extensive `@media print` coverage including B&W ink-saver mode (`body.print-bw`), OMR sheet mode (`body.print-omr-mode`), subjective-paper isolation, `@page` margins, URL underlines for links, and break control (app.css 1131–1268, 1795–1828).
- 7-theme token system in `tokens.css` with consistent dark-mode palettes; `data-theme` on `<html>`; theme switching via JS updates `data-theme` + `meta[name="theme-color"]` (core.js `applyTheme`).
- Safe-area notch handling via `env(safe-area-inset-*)` throughout topbar/drawer/bottom nav/toasts.
- RTL fully implemented in admin.css Phase 8.3 (Noto Nastaliq Urdu font-face, `[dir="rtl"]` mirroring).
- Layout uses logical widths (`min(1220px, 100% - 32px)`), `minmax(0, 1fr)` grids to prevent blowouts, and `overflow-wrap: anywhere` for long words.

---

## Recommended fix priority order

1. **Critical** — keep the mobile topbar (and `#mobileNavToggle`) visible on all pages (app.css 68–75).
2. **High** — fix `translateX` in admin.css RTL rules (1518–1519).
3. **High** — enlarge `.cbt-omr-bubble` to a 44 px touch target (app.css 1762–1776).
4. **High** — add global `img/svg { max-width: 100% }` responsive rule (app.css).
5. **Medium** — remove/cover `#globalLangToggle` dead CSS (app.css 807–813, 876).
6. **Medium** — extend 44 px touch targets to `.class-selector-pill`, `.rev-mode-btn`, `.seg-btn`, `.rev-fc-filter-btn`, `.rev-fb-input`, checkboxes/radio (app.css).
7. **Medium** — remove `--touch-target: 44px` reduction at 380 px (app.css 386–387).
8. **Medium** — add skip-to-content link in layout.php.
9. **Medium** — extend RTL (`dir="rtl"`) to learner app.css + layout.php html attribute.
10. **Medium** — map `--tt-*` tokens for all themes, not just the default (layout.php 246–279).
