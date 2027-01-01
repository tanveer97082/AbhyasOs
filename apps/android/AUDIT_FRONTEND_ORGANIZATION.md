# AbhyasOS Android — Complete Frontend Audit & Fix Plan

**Audited directory:** `apps/android/app/src/main/` (Java/Kotlin + res + assets)  
**Scope:** Navigation (bottom tabs, top bar, nav drawer), Settings, Pre-login vs Post-login organization, Logout/session pages, APK download & GitHub linking  
**Status:** Audit complete — fixes to be applied by subagents (one domain at a time, audit+fix together)  
**Date:** Fri Jan 01 2027  
**App:** AbhyasOS (Bihar Board Notes Pro) — WebView-based hybrid Android app  
**Entry point:** `MainActivity` (singleTop, launcher), 4 WebView tabs + Community  

---

## 1. Executive Summary

AbhyasOS Android is a Material3 WebView hybrid app. `MainActivity` hosts 4 lazy WebView tabs (Dashboard, Notes & E-Books, Revision, Tests & Sets) plus a Community tab in the bottom nav. Settings is a separate `SettingsActivity`. Auth (Google / email-password / phone) lives inside the WebView portal via `@JavascriptInterface` bridges (`StudyPortalBridge` → `MainActivityBridgeAccountAndAdmin.kt`). APK updates come from GitHub Releases via `GitHubUpdater.kt` (repo `tanveer97082/AbhyasOs`).

**Key problems found:**

| Area | Severity | Problem |
|------|----------|---------|
| Navigation | High | No single nav registry; bottom tab titles hardcoded in `applyMediumLocalizationToChrome()`; nav drawer is a custom Dialog with duplicated item builder logic; Settings/APK/GitHub not reachable from primary nav |
| Tabs | High | 4 WebView tabs + Community are inconsistently wired (`switchTab()` + `evaluateJavascript`); no active-state sync between bottom nav and portal; Community tab has no dedicated container |
| Pre-login / Post-login | High | `isPreLoginGateActive` / `isPortalGuestMode` flags exist but no dedicated native login screen; login/logout flows entirely inside WebView modal; no post-login profile nav unification |
| Logout / session | Medium | Sign-out shows a confirmation dialog in top bar only; nav drawer guest header has Login/SignUp but no post-logout redirect or session-expiry handling in native layer |
| APK download | Medium | APK update check + install is scattered (Settings row, update banner, `shareInstalledApkFromMain()`); no dedicated download page; no GitHub repo link anywhere in UI |
| GitHub linking | Medium | GitHub repo hardcoded only in `GitHubUpdater.kt` (network layer); no "View on GitHub", "Report issue", or "All releases" link in settings/nav/footer |

---

## 2. Navigation Audit (bottom tabs, top bar, nav drawer)

### 2.1 Bottom navigation — 5 tabs, hardcoded titles
**Files:** `res/menu/bottom_nav_menu.xml`, `MainActivity.kt` (`setupBottomNavigation()`, `applyMediumLocalizationToChrome()` lines 449–453)

- 5 items: `nav_dashboard`, `nav_notes`, `nav_revision`, `nav_tests`, `nav_community`
- Titles are **reset to hardcoded English strings** on every localization pass (`applyMediumLocalizationToChrome()`) — ignores user's selected language/medium
- No tab for **Settings**, **Profile**, or **APK Download** — these live only in the nav drawer or SettingsActivity
- No active-state synchronization with the WebView portal (tab selected natively but portal may show a different section)

### 2.2 Top bar — crowded, admin-heavy, visibility logic scattered
**File:** `res/layout/include_main_top_bar.xml`, `MainActivityTopBarAndVoice.kt` (`setupTopBar()`)

- 12+ buttons crammed into a 56dp bar: nav drawer, notice bell, admin search, notices, demo, refresh, sign out, theme toggle, floating AI, Google auth, target, streak, XP, leaderboard, settings
- Admin buttons (`btnAdminTop*`) are `visibility="gone"` by default and shown conditionally — no single role-gating helper; visibility logic spread across `setupTopBar()` and `updateTopBarVisibility()`
- `btnTopBarGoogleAuth` shows `G` / `✓` / `👑` / `🔑` chip but tapping it just opens the WebView account modal — no native account menu
- No "Download APK" or "GitHub" action in the top bar

### 2.3 Nav drawer — custom Dialog, duplicated builders, mixed concerns
**File:** `MainActivityNavDrawer.kt` (`showNavigationDrawerDialog()`, 948 lines)

- Built imperatively (no layout XML) — hard to maintain, hard to theme consistently
- Guest header: "Login / Sign Up" + "Profile ›" buttons → `openAccountAuthFlow()`
- Logged-in header: "Profile & Account ›" → `openStudentProfileScreen()`; admin header → `openAdminProfileScreen()`
- Admin sections (hardcoded `DrawerAdminNavItem` lists) + student sections (AI Tutor, Test History, Bookmarks, Settings, Syllabus, Feeds, Leaderboard, Community, Team Hub) all in one monolithic function
- **No APK Download item**, **no GitHub link**, **no Sign Out item** for students in the drawer
- Admin drawer opened via `forceMode="admin"` — role split is inline, not data-driven

### 2.4 Recommended target structure
A single source-of-truth nav registry (data class list) used by bottom nav, top bar actions, and nav drawer, with:
- Per-item visibility flags: `guest`, `student`, `staff`, `admin`
- Consistent labels (from `strings.xml`, not hardcoded)
- Active-state sync between bottom nav and portal WebView

---

## 3. Tab Organization Audit

### 3.1 Four WebView tabs + Community — inconsistent containers
**File:** `activity_main.xml` (`tabContentContainer`)

- Tab 1 Dashboard: `dashboardWebViewContainer` (WebView)
- Tab 2 Notes & E-Books: `notesTabContainer` (vertical LinearLayout with mode switch bar + subject/unit/reader/ebook includes)
- Tab 3 Revision: `revisionWebViewContainer` (WebView)
- Tab 4 Tests & Sets: `testsWebViewContainer` (WebView)
- Community (`nav_community`): **no dedicated container** — `switchTab(R.id.nav_community)` is called from nav drawer but there is no `communityTabContainer` in `activity_main.xml`

### 3.2 Tab switching logic
**File:** `MainActivity.kt` (`switchTab()`, `activeTabId`)

- `switchTab()` toggles container visibilities; `activeTabId` tracks the native tab
- Portal WebViews are lazily loaded (`loadDashboardPortal()` etc.)
- No `onTabReselected` handling, no "More" overflow for settings/profile

### 3.3 Recommended target structure
- Add `communityTabContainer` (or route Community through the dashboard portal modal)
- Add tab selection listener that syncs `activeTabId` with portal state
- Consider a "More" tab or move Settings/Profile into the nav drawer consistently (not both bottom nav and drawer)

---

## 4. Settings Organization Audit

### 4.1 Settings activity — 6 categories, no tabs, scroll-only
**Files:** `activity_settings.xml`, `include_settings_appearance.xml`, `include_settings_study.xml`, `include_settings_ai_tutor.xml`, `include_settings_reading.xml`, `include_settings_updates.xml`, `include_settings_admin.xml`, `SettingsActivity.kt`

Categories (in order):
1. APPEARANCE (theme, accent, text scale)
2. ADMIN CONTROLS & SYSTEM (gone by default, staff only)
3. STUDY & OFFLINE LIBRARY (class/board/subjects, medium, evaluator, offline pack)
4. AI TUTOR & OPENCODE (offline AI, online class, floating bubble, API key)
5. EXPERIENCE & FOCUS (screen awake, haptics, notifications, quiet hours, focus shield)
6. ACCOUNT & APP (Google auth, share APK, APK update, OEM store) — labeled `settings_cat_account` but physically the updates section

**Problems:**
- No category tabs / quick-jump; user must scroll through all sections
- "ACCOUNT & APP" label is mismatched with content (it's updates + APK)
- APK download (share + update) and GitHub linking are buried in row 2–3 of updates card
- No dedicated "Account" section with profile, sign-out, session management
- `tvInstalledVersion` shows "Loading…" until set asynchronously — no initial value

### 4.2 Recommended target structure
Split into clear categories with sticky/anchor navigation:
1. **Profile & Account** (name, class/board, Google auth status, Sign Out)
2. **Appearance** (theme, accent, text scale)
3. **Study & Offline** (class/board/subjects, medium, offline pack, storage)
4. **AI Tutor** (offline model, online class, floating bubble, API key)
5. **Experience & Focus** (screen awake, haptics, notifications, focus shield)
6. **App & Updates** (installed version, Check for APK Update, Share APK, Download APK, OEM store, GitHub link)
7. **Admin Controls** (staff only, collapsed/hidden for guests)

---

## 5. Pre-Login vs Post-Login Page Organization

### 5.1 Auth lives entirely in the WebView portal
**Files:** `MainActivity.kt` (`isPreLoginGateActive`, `isPortalGuestMode`, `openAccountAuthFlow()`), `MainActivityBridgeAccountAndAdmin.kt` (Google sign in/out, email/password, phone), `MainActivityNavDrawer.kt` (guest header Login/SignUp)

- `isPreLoginGateActive = !isPortalGuestMode && GoogleSignInManager.isConfigured() && signedInUser == null`
- `isPortalGuestMode = signedInUser == null && AppPreferences.isPortalGuestModeActive(this)`
- When pre-login gate is active, nav drawer and several flows are gated (`if (isPreLoginGateActive || isFinishing || isDestroyed) return`)
- Login triggers `window.openPortalAccountModal()` in the dashboard WebView — no native login screen
- No `/login` / `/signup` equivalent route in native layer

### 5.2 Guest mode
- Guest users see the same nav as students; guest gate is an inline flag only
- No "Continue as guest" vs "Sign in" choice point on first visit
- `setGuestModeActive()` bridge toggles `portalGuestMode` preference

### 5.3 Target structure — FIXED (subagent 3)
- `MainActivity.kt`: added `refreshLoginGateState()` which recomputes `isPortalGuestMode` / `isPreLoginGateActive` from `GoogleSignInManager.currentUser()` + `AppPreferences` guest-mode preference, and refreshes the top bar chip/action visibility/chrome/WebView state when something changed. Called at end of `onCreate`, in `onResume()`, and inside `performSignOut()`.
- `MainActivity.kt`: `openAccountAuthFlow()` enriched — already signed in → "Already signed in" toast + student profile; not signed in → existing portal account modal behaviour with `pendingOpenAuthModalInDashboard` guard intact. (Implemented as a member fun in `MainActivity.kt`; Kotlin member preference makes all existing callers — nav drawer, top bar, profile dialog — use it. The extension declaration in `MainActivityTopBarAndVoice.kt` was intentionally left untouched.)
- `res/values/strings.xml`: added `already_signed_in` and the logout/session strings (see §6).
- Files NOT modified: `MainActivityTopBarAndVoice.kt`, `MainActivityNavDrawer.kt`, `@JavascriptInterface` signatures, bridge methods.

---

## 6. Logout / Session Pages

### 6.1 Logout mechanism
**Files:** `MainActivityTopBarAndVoice.kt` (`setupTopBar()` lines 54–63: admin sign-out confirmation dialog → `bridgeRequestGoogleSignOut()`), `MainActivityBridgeAccountAndAdmin.kt` (`bridgeConfirmGoogleSignOut()` → confirm dialog → `bridgeRequestGoogleSignOut()`)

- Admin top bar sign-out: `MaterialAlertDialogBuilder` "Sign Out?" → `bridgeRequestGoogleSignOut()`
- WebView sign-out (`requestGoogleSignOut`): `confirmSensitiveBridgeAction` dialog → `bridgeRequestGoogleSignOut()`
- **No native logout page** — no `/logout` route equivalent
- **No session-expiry handling** in native layer (all WebView/portal side)
- **No "Sign out of all sessions"**, no revoke, no post-logout confirmation screen

### 6.2 Target structure — FIXED (subagent 3)
- `MainActivity.kt`: added native `performSignOut()` — `MaterialAlertDialogBuilder` confirmation (`logout_confirm_title`/`message`, `logout_confirm_yes`/`no`) → `bridgeRequestGoogleSignOut()` (existing helper: Firebase sign out, clears WebView storage, broadcasts `onNativeSignedOut`) → clears guest mode, marks sign-out user-initiated → `refreshGoogleAuthTopBarChip()` + `refreshTopBarActionVisibility()` → `switchTab(R.id.nav_dashboard)` + `loadDashboardPortal()` reload → "Signed out" toast (`toast_signed_out`).
- `MainActivity.kt`: added `handleSessionExpired()` — native "Session expired" dialog ("Sign in" → opens the account auth modal on the dashboard; "OK" → dismiss), shown at most once per session. Wired into `onResume()`: when `isPreLoginGateActive` becomes true while the user was previously signed in, the prompt shows once. Also exposed `onSessionExpiredFromWeb()` for WebView/evaluateJavascript result handling without changing any `@JavascriptInterface` signature.
- `res/values/strings.xml`: added `logout_confirm_title`, `logout_confirm_message`, `logout_confirm_yes`, `logout_confirm_no`, `toast_signed_out`, `session_expired_title`, `session_expired_message`, `session_expired_sign_in`, `session_expired_ok`.
- No native logout page / `/logout` route added (out of scope — WebView portal owns the auth UI; native layer now drives sign-out and session-expiry consistently).

---

## 7. APK Download & GitHub Linking — FIXED (subagent 4)

### 7.1 Before (audit findings)
- APK update/download was scattered: update check in settings, update ready banner in `MainActivity`, share APK in settings — no single dedicated download page.
- GitHub repo `tanveer97082/AbhyasOs` was referenced **only** in `GitHubUpdater.kt` network code (`LATEST_RELEASE_API`, `ALLOWED_APK_HOSTS`) — no "View on GitHub", "Report Issue", or "All releases" link in any Android UI.
- No page showed installed version, latest version, size, SHA-256, release notes, and a download button in one place.

### 7.2 After (implemented)
**New files:**
- `app/src/main/java/com.abhyasos.prep/DownloadApkActivity.kt` — dedicated `AppCompatActivity` (view binding, `lifecycleScope` coroutines):
  - `onCreate` reads the installed version immediately via `Context.getInstalledAppVersion()`, then calls `GitHubUpdater.checkLatestRelease()` on `Dispatchers.IO` → `Main` and populates version / size / SHA-256 / release notes.
  - "Download APK" button streams the release asset via `GitHubUpdater.downloadApk(...)` with a determinate progress bar ("Downloading… %d%%"); on success shows "Download complete" and reveals the "Install APK" button; on failure shows "Download failed" toast + status.
  - "Install APK" button calls `GitHubUpdater.installApk(...)` and handles `InstallerLaunched` (toast), `NeedsUnknownSourcesPermission` (toast + launches `settingsIntent`), `Error` (toast).
  - "View on GitHub" / "Report Issue" / "All releases" open `Intent.ACTION_VIEW` to `https://github.com/tanveer97082/AbhyasOs`, `/issues`, `/releases` (repo URLs hardcoded here, matching `GitHubUpdater.kt`'s repo).
  - Uses `MaterialCardView` + `MaterialButton`, theme-aware via `NativeThemePaletteResolver`, edge-to-edge via `SystemBarInsets`, and `android:configChanges="orientation|screenSize|keyboardHidden|uiMode"` keeps in-flight downloads alive across rotations (jobs cancelled in `onDestroy`).
- `app/src/main/res/layout/activity_apk_download.xml` — download page: 56dp top bar ("Download APK"), version card (installed / latest / size / SHA-256), release notes card, primary download button, three outlined GitHub link buttons, status text + progress bar, install button. Content description `cd_apk_download_page`.
- `app/src/main/res/values/strings.xml` — added English default strings: `apk_section_version`, `apk_download_title`, `apk_download_sub`, `apk_installed_version`, `apk_latest_version`, `apk_size`, `apk_sha256`, `apk_sha256_none`, `apk_btn_download`, `apk_btn_install`, `apk_btn_view_github`, `apk_btn_report_issue`, `apk_btn_all_releases`, `apk_release_notes`, `apk_up_to_date`, `apk_update_available`, `apk_checking`, `apk_downloading`, `apk_download_done`, `apk_download_failed`, `apk_unknown_sources`, `apk_no_apk_in_release`, `cd_apk_download_page`.

**Modified files:**
- `app/src/main/AndroidManifest.xml` — registered `<activity android:name=".DownloadApkActivity" android:exported="false" android:parentActivityName=".MainActivity" android:configChanges="orientation|screenSize|keyboardHidden|uiMode" android:theme="@style/Theme.BSEBNotesStudio" />`.
- `app/src/main/res/values/strings.xml` — see above.

**Not modified (owned by subagents 1–3):** `GitHubUpdater.kt`, `MainActivity.kt`, `MainActivityTopBarAndVoice.kt`, `MainActivityNavDrawer.kt`, `SettingsActivity.kt`, `include_settings_*.xml` — the existing top-bar/settings "Download APK" buttons keep their current behavior; `DownloadApkActivity` is an additional standalone destination reachable via a direct launch intent (`com.abhyasos.prep.DownloadApkActivity`).

**Unchanged context:** `ApkShareHelper.kt` share flow, FileProvider paths (`external-files-path name="apk_updates" path="Download/updates/"` covers GitHubUpdater's download location), and `REQUEST_INSTALL_PACKAGES` permission remain as-is.

---

## 8. Bootstrap / Material3 Consistency

- App uses Material3 components (`MaterialButton`, `MaterialCardView`, `BottomNavigationView`, `SwitchMaterial`) but **inconsistently**:
  - Top bar: custom LinearLayout with individual buttons (not Material3 Toolbar/TopAppBar)
  - Nav drawer: custom imperative Dialog (not Material3 NavigationView/DrawerLayout)
  - Settings: custom LinearLayout cards (not Material3 Preference or List)
- No theme `values-night` consistency check — `values-night/colors.xml` is untracked (new, not committed)

---

## 9. Prioritized Fix Action Plan

| Priority | Area | Fix |
|----------|------|-----|
| 1 | Navigation | Single nav registry; bottom tab titles from strings.xml; add Settings/APK download items; active-state sync |
| 2 | Tabs | Add community container; consistent tab switching; "More" for settings/profile |
| 3 | Settings | Reorganize into 7 categories; add Account section with Sign Out; add APK download + GitHub rows |
| 4 | Pre/Post-login | Enrich guest vs signed-in nav; native login entry point; consistent `openAccountAuthFlow()` |
| 5 | Logout/session | Native logout confirmation; post-logout redirect; session-expiry dialog |
| 6 | APK download | Dedicated download section/page; version/size/SHA display; consistent placement |
| 7 | GitHub linking | "View on GitHub", "Report Issue", "All releases" in settings + drawer + top bar |

---

## 10. Files to modify (expected)

- `res/values/strings.xml` — add nav/settings/logout/APK/GitHub strings
- `res/menu/bottom_nav_menu.xml` — tab registry updates
- `res/layout/include_main_top_bar.xml` — top bar action reorganization
- `MainActivityNavDrawer.kt` — data-driven drawer with guest/staff sections + APK/GitHub/Sign Out
- `MainActivityTopBarAndVoice.kt` — role-gated visibility, auth chip state
- `MainActivity.kt` — `switchTab()` sync, `openAccountAuthFlow()`, logout flow
- `activity_settings.xml` + `include_settings_*.xml` — category reorganization
- `SettingsActivity.kt` — account section, sign-out, APK download page/section
- `GitHubUpdater.kt` — expose repo URL for UI linking (optional)
- New: APK download page/section layout + logic

---

**End of audit.** No source files were modified during this audit. Subagents should now apply fixes one domain at a time (audit + fix together).
