# AbhyasOS PHP — Frontend JavaScript Audit Report

**Scope:** PHP website frontend JS under `apps/php/public/assets/js/` (core bundle, features bundle, route bundles, core/ and features/ submodules, admin bundle) plus the Android WebView portal JS under `apps/android/portal-src/js/`. Also reviewed `apps/php/public/sw.js`, `apps/php/public/manifest.webmanifest`, and `apps/php/views/layout.php` (script/PWA wiring).

**Reviewed files (PHP):**

| File | Size |
|---|---|
| `apps/php/public/assets/js/core.js` (generated from `core/01–07`) | ~170 KB |
| `apps/php/public/assets/js/features.js` (generated from `features/01–07, 99`) | ~185 KB |
| `apps/php/public/assets/js/admin.js` (generated from `admin/*.js`) | ~482 KB |
| `apps/php/public/assets/js/cbt-engine.js` | ~91 KB |
| `apps/php/public/assets/js/notes-reader.js` | ~69 KB |
| `apps/php/public/assets/js/exams.js` | ~32 KB |
| `apps/php/public/assets/js/print.js` | ~19 KB |
| `apps/php/public/assets/js/topic-recall.js` | ~20 KB |
| `apps/php/public/assets/js/legacy-banner.js` | ~0.7 KB |
| `apps/php/public/sw.js` | ~13.6 KB |
| `apps/php/public/manifest.webmanifest` | ~2.3 KB |

**Reviewed files (Android WebView portal):** `00-themes-and-utils.js`, `14-context-and-base-state.js`, `15-core-helpers.js`, `34-theme-native-bridge.js`, `35-floating-ai-and-boot.js`, `99-boot-wiring.js` (plus a pattern scan of the whole `portal-src/js/` tree).

**Severity definitions:** High = likely crash, data loss, security exposure, or broken core flow. Medium = degraded reliability/performance or debugging-blindness. Low = polish, minor leak, or best-practice deviation. Info = observation / positive finding.

---

## 1. High severity

### 1.1 Core `api()` has no timeout and no retry — `apps/php/public/assets/js/core.js` line 582 (source `core/03-chrome-auth.js` line 179)

**Type:** API / JS bug

The shared fetch wrapper `api(path, options)` calls `fetch(path, {...})` with no `AbortController` timeout, no retry on transient network failure, and no circuit breaking. A non-responsive endpoint (or captive portal) can leave a promise pending forever. Every page-level feature built on `api()` (search, subjects, notes, team, dashboard, auth) inherits this weakness.

**Recommended fix:** Add an optional `timeoutMs` backed by `AbortController` (pattern already exists in `admin/01e-api-catalog-boot.js` lines 26–70) and optional retry-with-backoff for idempotent GETs. Surface timeouts as errors so callers can show UI feedback.

### 1.2 Exams page `fetchJson()` has no timeout/retry — `apps/php/public/assets/js/exams.js` lines 167–174

**Type:** API / JS bug

`fetchJson()` performs a raw `fetch(url)` with no timeout, no retry, and no abort signal. `/api/exams` and `/api/exams/:id` hangs stall the entire Exams drawer flow with no fallback UI.

**Recommended fix:** Wrap in `AbortController` with timeout (e.g., 15s), add a single retry, and throw a descriptive error that `loadExams()`/`openExamDrawer()` already renders via `setStatus(..., 'error')`.

### 1.3 Topic-recall fetch has no timeout — `apps/php/public/assets/js/topic-recall.js` lines 139–158

**Type:** API / JS bug

`fetchData()` calls `fetch(\`${API_BASE}?${params}\`)` with no timeout/abort, then `await res.json()` without first checking `res.ok`. Non-JSON error responses throw into the catch (rendered as UI error — acceptable), but a hanging fetch leaves the modal stuck in "Loading…" forever. There is also a recursive `return fetchData()` (line 149) when no topic code is selected; it is guarded by `state.topics.length`, but it is a fragile pattern.

**Recommended fix:** Add timeout/abort, check `res.ok` before `res.json()`, and replace the recursion with a loop or a direct follow-up call.

---

## 2. Medium severity

### 2.1 Admin network-poller interval never cleared — `apps/php/public/assets/js/admin/01c-state-network-cache.js` line 95 (bundle `admin.js` line 903)

**Type:** Memory leak

`registerNetworkListeners()` calls `setInterval(refresh, 30000)` and stores no handle. The interval lives for the entire lifetime of the admin page. Because `refresh()` can trigger `toast()` and DOM updates, it also keeps closures and UI state alive long after they are needed.

**Recommended fix:** Store the timer id and expose a `deregisterNetworkListeners()` that calls `clearInterval()`; invoke it on admin teardown/navigation away (or at least document that admin is a single lifetime page so the leak is bounded to the session).

### 2.2 Exams search has no debounce — `apps/php/public/assets/js/exams.js` lines 730–733

**Type:** Performance

The `input` listener on `dom.searchInput` calls `renderExamGrid()` on every keystroke with no debounce/throttle. Each render rebuilds the whole grid (category tabs + cards) synchronously, causing repeated layout work while the user types.

**Recommended fix:** Debounce the search input (~150–200 ms, matching `core/06-search-pwa-boot.js` line 234) and only re-render when the search term actually changes.

### 2.3 Busy-wait polling in Firebase boot — `apps/php/public/assets/js/core.js` lines 827–837 (`waitForFirebaseAuth`) and lines 925–933 (`initGoogleOneTap`)

**Type:** Performance

`waitForFirebaseAuth()` polls every 150 ms for up to 3 s; `initGoogleOneTap()` polls `window.google.accounts.id` every 200 ms for up to 25 attempts (~5 s). These are timer wakeups on every page load even when Firebase/Google is not configured.

**Recommended fix:** Replace polling with an event/listener-driven approach or cap the total wait time lower; bail early when `dataset.googleOneTap !== '1'` or Firebase config is absent (already partially done, but the retry loop still runs while `gsi` is undefined).

### 2.4 Silent failures in empty `catch` blocks — multiple files

**Type:** Error handling

Several `catch` clauses swallow errors with no user feedback and no logging:
- `core.js` `readInitialTheme()` / `readInitialUser()` (lines 168–185): `/* ignore */` — failures silently fall back to defaults (acceptable for defaults, but masks config bugs).
- `print.js` `refreshSubjects()` (line 105): `} catch { /* keep existing options */ }` — subject load failure is invisible to the user; stale options remain.
- `core/06-search-pwa-boot.js` `runSearch()` (line 120): `return;` on error — search simply stops with no UI indication.
- `core.js` `bootApp()` `api('/api/auth/me')` catch (line 518): silently treats auth check failure as guest session (intentional, but worth a debug log in non-production).

**Recommended fix:** In production, route expected-but-unexpected failures through `toast(..., 'error')` or a status element; keep at least a debug-log path for non-production. Do not leave silent catches in user-facing flows such as print subject loading.

### 2.5 `innerHTML` with assembled HTML in Android portal — `apps/android/portal-src/js/15-core-helpers.js` line 61

**Type:** DOM / XSS review

`setPortalAppHtml()` does `root.innerHTML = nextHtml`. The function appears to be used for full-page view swaps. If `nextHtml` ever contains content derived from user input or bridge-supplied data without prior sanitization, this is a DOM XSS sink. Other Android files (`12-team-test-hub.js`, `22-community-events.js`, `24-revision-studio-view.js`, `25-content-bundles-notices.js`, `31a-cbt-timer-lock-history.js`, `35-floating-ai-and-boot.js`) also use `innerHTML` extensively; most interpolate through `esc()`/`escAttr()` helpers, which is good, but the pattern should be audited per call site.

**Recommended fix:** Treat `root.innerHTML = nextHtml` as a review gate: ensure `nextHtml` is produced only from server-trusted templates or an allowlist serializer; prefer `sanitizeHtmlToFragment`-style sanitization (already available in the PHP core bundle) for any user/bridge-derived content.

### 2.6 Android native bridge global exposure — `apps/android/portal-src/js/34-theme-native-bridge.js` lines 48–120

**Type:** JS bug (bridge attack surface)

Functions such as `window.openStreakBreakdownModal`, `window.startConfiguredTest`, `window.refreshDashboard`, etc. are exposed globally so the Android WebView's JavaScript bridge can invoke them. `startConfiguredTest` (line 96) validates `JSON.parse(jsonStr)` output, which is good, but other callbacks set `state.*` values directly from native-supplied arguments with little validation. If the bridge is reachable from untrusted web content within the same WebView, state can be forced.

**Recommended fix:** Validate all arguments in bridge-exposed callbacks (type/range checks), prefer a namespaced `window.AbhyasPortalBridge` object over polluting `window` with top-level functions, and never render bridge-derived strings into the DOM without escaping.

---

## 3. Low severity

### 3.1 Event listener never removed — `apps/php/public/assets/js/exams.js` line 755

**Type:** Memory leak

`document.addEventListener('keydown', ...)` for Escape-to-close-drawer is added in `bindEvents()` and never removed. Since this is a traditional multi-page app (scripts load per page with `defer`), the listener dies on navigation; however, if the Exams module is ever reused in an SPA-style partial render, duplicate listeners accumulate.

**Recommended fix:** Keep a reference and remove it in a `closeExamDrawer()`/teardown path, or gate with a `bound` flag (pattern used in `notes-reader.js` `dataset.notesBound`).

### 3.2 `cbt-engine.js` modal cleanup is good; page-level listeners persist for page life — `apps/php/public/assets/js/core.js` line 1049

**Type:** Memory leak (informational)

`initChrome()` adds a permanent `document.addEventListener('keydown', ...)` focus-trap handler and `cbt-engine.js` adds `window.addEventListener('abhyas:paper-session', ...)` (line 429). These live for the page lifetime. Acceptable for MPM, but duplicates could arise if `initCbt()`/`initChrome()` are reinvoked without teardown. `initCbt` guards re-init via `setupForm.dataset.cbtBound === '1'` (line 3) — good.

**Recommended fix:** Document that core bundles are single-boot per page load; add idempotency guards consistent with `cbt-engine.js`/`notes-reader.js` if partial-page hydration is introduced.

### 3.3 Layout thrashing risk in focus-trap — `apps/php/public/assets/js/core.js` line 731

**Type:** Performance

`getFocusableElements()` calls `window.getComputedStyle(node)` for every focusable element inside a dialog on every `activateFocusTrap()` call. With many focusable nodes this forces style/layout reads; combined with subsequent `.focus()` writes it can thrash. Only triggered on dialog open, so impact is minor.

**Recommended fix:** Cache focusable queries per dialog or limit `getComputedStyle` to nodes that need it; acceptable as-is for current dialog sizes.

### 3.4 Full-DOM scans on language change — `apps/php/public/assets/js/core.js` lines 500–523

**Type:** Performance

`applyGlobalLang()` runs `document.querySelectorAll('[data-i18n]')`, `[data-i18n-placeholder]`, `[data-nav-key]`, `[data-bottom-key]` on every language switch. These are O(DOM size) scans; acceptable for infrequent user actions, but runs on boot and theme/lang toggles.

**Recommended fix:** No change required; consider scoping to a container root if the DOM grows significantly.

### 3.5 Monolithic bundles, no code splitting — `core.js` (~170 KB), `features.js` (~185 KB), `admin.js` (~482 KB), `cbt-engine.js` (~91 KB), `notes-reader.js` (~69 KB)

**Type:** Performance

Layout `index.php`/`layout.php` loads `core.js` + `features.js` on every route (default), plus route-specific bundles. All scripts use `defer` (good — not parser-blocking), but there is no lazy loading/code splitting: a dashboard visit pays for CBT, notes-reader, print, and topic-recall code it may not use.

**Recommended fix:** Keep the current build but consider splitting route bundles (e.g., load `cbt-engine.js` only on `/cbt`) as traffic grows. Total transferred JS is the main performance lever here.

### 3.6 Console statements in admin code — `admin/01c-state-network-cache.js` line 21, `admin/09-theme-tokens.js` line 607, `admin/05-media-feeds-users.js` line 1032 (bundle `admin.js` lines 829, 4946, 9190)

**Type:** Console errors (production noise)

`console.warn`/`console.error` calls remain in the admin bundle (missing i18n keys, theme token load failure, search failure). Not user-facing harmful, but noisy in production consoles and potentially leaking internal key names.

**Recommended fix:** Guard behind a debug flag or strip at build time for production builds.

### 3.7 `decodeHtmlEntities` uses `textarea.innerHTML` — `apps/php/public/assets/js/core/02-dom-math.js` line 63–68 (bundle `core.js` line 261–267)

**Type:** DOM (low risk)

`ta.innerHTML = raw` followed by `ta.value` is a safe entity-decode trick (scripts inside `<textarea>` do not execute), but the pattern can be misread/copied into element `innerHTML` sinks later.

**Recommended fix:** Keep as-is but add a comment noting it is intentionally limited to `<textarea>` and must not be used for element HTML injection.

---

## 4. Service Worker

### 4.1 SW registration and strategy — `apps/php/public/assets/js/core.js` lines 324–351 (`registerServiceWorker`) + `apps/php/public/sw.js`

**Type:** Service Worker (mostly sound)

**Positive:**
- Registration at `/sw.js` with `scope: '/'`, gated to `https://` or localhost (line 326) — correct security boundary.
- `install` precaches shell assets and seeds `/__offline__` fallback; `activate` deletes stale caches and calls `clients.claim()` (sw.js lines 345–364).
- `controllerchange` triggers reload, and an update toast ("New update ready — Refresh") posts `SKIP_WAITING` (core.js lines 277–350, sw.js lines 367–371) — a sound update flow.
- API routing distinguishes sensitive APIs (network-only, offline JSON 503) from public read-only APIs (cache-first with bounded LRU, 40 entries) — sw.js lines 61–316. Well designed.
- Pages: network-first with 2.5 s timeout, then cache, then offline fallback (sw.js lines 318–342).

**Watch items:**
- `handleSsrPage()` imposes a 2.5 s network timeout on every navigation before serving cached HTML. On slow/flaky networks this delays page display by up to 2.5 s even when a cache hit exists. Consider checking cache first for repeat visits, or shortening the timeout.
- `skipWaiting()` in install is conditional on `!self.registration.active` (sw.js line 351) — slightly unusual but not harmful.
- `offlineJsonResponse()` returns HTTP 503 for failed API fetches; callers must handle non-200 responses from what looks like a successful API call (core `api()` will throw on non-ok).

**Recommended fix:** Tune/consider cache-first-for-repeat-visits in `handleSsrPage`; document that API consumers must treat 503/`{offline:true}` as offline errors.

---

## 5. PWA

### 5.1 Manifest linkage — `apps/php/views/layout.php` line 286

**Type:** PWA

**Positive:** `<link rel="manifest" href="/manifest.webmanifest" />` is present, plus `apple-mobile-web-app-capable`, `theme-color`, and apple-touch-icon.

### 5.2 Manifest content — `apps/php/public/manifest.webmanifest`

**Type:** PWA

**Findings:**
- `display: "standalone"`, `scope: "/"`, `start_url: "/dashboard"`, theme/background colors set, maskable icon present — all good.
- `screenshots: []` is empty (line 95). Chrome may withhold the "Install" prompt / show a warning in some contexts when screenshots are missing for standalone apps.
- No `related_applications` / `prefer_related_applications` for the Android native app, so the PWA and the Android portal are not formally linked.

**Recommended fix:** Add at least one screenshot entry (1280×720 and/or mobile aspect), consider `related_applications` pointing to the Android app if appropriate; validate with Lighthouse PWA audit.

---

## 6. Positive findings (what is done well)

- **Sanitization:** `sanitizeHtmlToFragment()` in `core/02-dom-math.js` (bundle `core.js` line 269) implements an allowlist/blocklist DOMParser approach; used by `print.js`, `notes-reader.js`, `exams.js` — no raw `innerHTML` of user data found in the PHP bundles.
- **Admin escaping:** `escapeHtml()` in `admin/08-builder-foundation.js` line 551 is applied consistently to all `innerHTML` widget renders (e.g., lines 152, 156, 159, 228).
- **AbortController usage:** `print.js` `refreshSubjects`/`buildPreview` and `core/06-search-pwa-boot.js` `runSearch` correctly abort stale requests before firing new ones.
- **Debounced search:** Global search in `core/06-search-pwa-boot.js` line 234 uses a 180 ms debounce with abort.
- **Focus-trap:** `activateFocusTrap`/`deactivateFocusTrap` with `activeDialogStack` (core.js lines 724–772) is a solid, reusable accessible-dialog primitive.
- **Modal listener cleanup:** `cbt-engine.js` lines 215–218 and admin `01d-dom-ui-modals.js` lines 277, 355–356 correctly remove event listeners on modal teardown.
- **Retry logic:** Admin `api()` wrapper (`admin/01e-api-catalog-boot.js` lines 2–86) has 15 s timeout, 3 retries with exponential backoff, offline-cache fallback, and slow-network detection — a model the core `api()` should mirror.
- **Topic-recall XSS hygiene:** `topic-recall.js` escapes all interpolated values with `esc()` before `innerHTML` — a good example for the rest of the codebase.
- **legacy-banner.js:** Self-invoking, try/catch wrapped, `textContent`-only — no issues.

---

## 7. Summary table

| ID | File | Line(s) | Severity | Type | Issue |
|---|---|---|---|---|---|
| A | `apps/php/public/assets/js/core.js` (`core/03-chrome-auth.js`) | 582 | High | API | `api()`: no timeout, no retry; fetch can hang forever |
| B | `apps/php/public/assets/js/exams.js` | 167–174 | High | API | `fetchJson()`: no timeout/retry |
| C | `apps/php/public/assets/js/topic-recall.js` | 139–158 | High | API | `fetchData()`: no timeout; recursive call pattern |
| D | `apps/php/public/assets/js/admin/01c-state-network-cache.js` (`admin.js`) | 95 | Medium | Memory leak | `setInterval(refresh, 30000)` never cleared |
| E | `apps/php/public/assets/js/exams.js` | 730–733 | Medium | Performance | Search input re-renders grid on every keystroke, no debounce |
| F | `apps/php/public/assets/js/core.js` | 827–837, 925–933 | Medium | Performance | Busy-wait polling for Firebase / Google One Tap |
| G | `apps/php/public/assets/js/print.js`; `core.js`; `06-search-pwa-boot.js` | 105; 168–185; 120 | Medium | Error handling | Silent empty `catch` blocks, no user feedback |
| H | `apps/android/portal-src/js/15-core-helpers.js` | 61 | Medium | DOM | `root.innerHTML = nextHtml` — XSS review gate |
| I | `apps/android/portal-src/js/34-theme-native-bridge.js` | 48–120 | Medium | JS bug | Global bridge callbacks, limited argument validation |
| J | `apps/php/public/assets/js/exams.js` | 755 | Low | Memory leak | `document` keydown listener never removed |
| K | `apps/php/public/assets/js/core.js` | 731 | Low | Performance | `getComputedStyle` per focusable node in focus trap |
| L | `apps/php/public/assets/js/core.js` | 500–523 | Low | Performance | Full-DOM `[data-i18n]` scans on every lang change |
| M | `apps/php/public/assets/js/*.js` (bundles) | — | Low | Performance | Monolithic bundles, no code splitting (482 KB admin.js) |
| N | `admin/*.js` (`console.warn/error`) | 21, 607, 1032 | Low | Console errors | Dev logs left in production admin bundle |
| O | `apps/php/public/assets/js/core/02-dom-math.js` | 63–68 | Low | DOM | `textarea.innerHTML` entity-decode pattern (safe but risky if copied) |
| P | `apps/php/public/sw.js` | 318–342 | Info | Service Worker | 2.5 s network timeout delays navigation before cache check |
| Q | `apps/php/public/manifest.webmanifest` | 95 | Info | PWA | `screenshots: []` empty; no `related_applications` |
| R | `apps/php/views/layout.php` | 286, 653–666 | Info | PWA | Manifest linked; scripts use `defer`; SW registered via `bootApp()` |

---

## 8. Recommended priority order

1. **High:** Add timeout + retry to core `api()` and `exams.js fetchJson()`; fix `topic-recall.js` fetch timeout/recursion.
2. **Medium:** Clear the admin network-poller interval; debounce exams search; remove silent catches in user-facing flows (especially print subjects); audit Android `innerHTML` call sites and bridge argument validation.
3. **Low:** Remove admin `console.*` from production builds; document single-boot lifetime assumptions; add PWA screenshots.
4. **Info:** Tune SW page-navigation timeout; validate PWA installability with Lighthouse.

**Note:** This report is read-only — no source files were modified.