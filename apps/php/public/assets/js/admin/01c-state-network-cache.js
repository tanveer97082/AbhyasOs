// In-memory state (login persists via HttpOnly PHP session cookie; zero tokens in web storage)
let authToken = null;
let csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || null;
let currentUser = null;
let allowedTabs = [];
let currentCaps = [];
let currentCan = {};
let allRoles = [];
let allCapabilities = [];
let activeTab = 'dashboard';
let uiLang = 'en';

// ---- Admin UI language (persisted in sessionStorage) ----
// Selects ADMIN_I18N[lang] with ADMIN_I18N.en fallback, updates <html lang|dir>,
// re-runs applyAdminLang(), and persists the choice in sessionStorage.
function getAdminLang() { return uiLang; }

function setAdminLang(lang) {
  const requested = String(lang || '');
  uiLang = requested in ADMIN_I18N ? requested : 'en';
  document.documentElement.lang = uiLang;
  document.documentElement.dir = uiLang === 'ur' ? 'rtl' : 'ltr';
  try { sessionStorage.setItem('admin:uiLang', uiLang); } catch { /* ignore storage errors */ }
  applyAdminLang();
}

// Restore the persisted admin language so it is applied when applyAdminLang()
// first runs at boot. applyAdminLang() itself is defined in a later module.
try {
  const saved = sessionStorage.getItem('admin:uiLang');
  if (saved && saved in ADMIN_I18N) uiLang = saved;
} catch { /* ignore storage errors */ }

// Wire the admin language selector rendered in admin.php top bar.
document.getElementById('wpAdminLangSelect')?.addEventListener('change', (e) => {
  setAdminLang(e.target.value);
});

// ---- Missing-string reporting (Phase 8.3) ----
// Tracks keys that had no translation in the current language nor in English fallback.
const _missingI18nKeys = new Set();
function registerMissingI18nKey(key) { _missingI18nKeys.add(key); }
function getMissingI18nKeys() { return [..._missingI18nKeys].sort(); }
function reportMissingI18nStrings() {
  const missing = getMissingI18nKeys();
  if (missing.length) {
    console.warn('[Admin i18n] Missing translations for keys:', missing.join(', '));
    try { toast('Missing translations: ' + missing.length + ' keys (see console)', 'warn'); } catch { /* ignore */ }
  }
  return missing;
}

// ---- Network state (slow / offline / online) ----
// Tracks connectivity so the UI can show slow/offline indicators and serve
// cached responses when the network is unavailable.
let networkState = 'online'; // 'online' | 'slow' | 'offline' | 'error'
let connectionInfo = null;   // { effectiveType, rtt, downlink, saveData }
const SLOW_RTT_MS = 400;            // effectiveType/RTT above this => slow
const RETRY_MAX_ATTEMPTS = 3;
const RETRY_BASE_MS = 800;
const OFFLINE_CACHE_PREFIX = 'abhyas:offline:get:';
const OFFLINE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days — matches content disk TTL

function readConnectionInfo() {
  const c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (!c) return null;
  return {
    effectiveType: String(c.effectiveType || ''),
    rtt: Number(c.rtt || 0),
    downlink: Number(c.downlink || 0),
    saveData: !!c.saveData,
  };
}

function classifyNetworkState() {
  if (typeof navigator === 'undefined' || !navigator.onLine) return 'offline';
  const ci = readConnectionInfo();
  connectionInfo = ci;
  if (ci) {
    if (
      ci.saveData
      || ci.effectiveType === 'slow-2g'
      || ci.effectiveType === '2g'
      || (ci.rtt && ci.rtt > SLOW_RTT_MS)
    ) {
      return 'slow';
    }
  }
  return 'online';
}

function showNetworkIndicator() {
  const state = classifyNetworkState();
  networkState = state;
  const dict = ADMIN_I18N.en;
  if (state === 'offline') {
    toast(dict.offline_indicator || 'Offline mode', 'warn');
  } else if (state === 'slow') {
    toast(dict.slow_network || 'Slow network', 'warn');
  }
  return state;
}

function isSlowNetwork() {
  return networkState === 'slow' || networkState === 'offline';
}

let networkPollTimer = null;

function stopNetworkPolling() {
  if (networkPollTimer) {
    clearInterval(networkPollTimer);
    networkPollTimer = null;
  }
}

// Stop polling when the page is hidden or unloaded so the interval is not left
// running after navigating away from the admin screens.
if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('pagehide', stopNetworkPolling, { passive: true });
  window.addEventListener('beforeunload', stopNetworkPolling, { passive: true });
}

function registerNetworkListeners() {
  if (typeof window === 'undefined' || !window.addEventListener) return;
  let lastState = null;
  const refresh = () => {
    const s = classifyNetworkState();
    if (s !== lastState) {
      lastState = s;
      showNetworkIndicator();
    }
  };
  window.addEventListener('online', refresh, { passive: true });
  window.addEventListener('offline', refresh, { passive: true });
  // Re-check periodically so effectiveType / saveData changes are picked up.
  stopNetworkPolling();
  networkPollTimer = setInterval(refresh, 30000);
}

// ---- Offline GET cache (localStorage, bounded by TTL) ----
// Lets recently-read admin content (chapter notes, taxonomy, lists) open
// offline. The `api()` wrapper writes successful GET responses here and reads
// them back when the network is down or a request fails.
function offlineCacheKey(path) {
  return OFFLINE_CACHE_PREFIX + encodeURIComponent(path);
}

function cacheGetResponse(path, data) {
  try {
    const entry = { data, storedAt: Date.now() };
    localStorage.setItem(offlineCacheKey(path), JSON.stringify(entry));
  } catch { /* ignore storage errors / quota */ }
}

function getCachedGetResponse(path) {
  try {
    const raw = localStorage.getItem(offlineCacheKey(path));
    if (!raw) return null;
    const entry = JSON.parse(raw);
    if (!entry || entry.data === undefined || typeof entry.storedAt !== 'number') return null;
    if (Date.now() - entry.storedAt > OFFLINE_TTL_MS) {
      localStorage.removeItem(offlineCacheKey(path));
      return null;
    }
    return entry.data;
  } catch {
    return null;
  }
}

function clearOfflineCache() {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && String(k).startsWith(OFFLINE_CACHE_PREFIX)) localStorage.removeItem(k);
    }
  } catch { /* ignore */ }
}

function t(key) { const v = ADMIN_I18N.en[key] ?? key; if (v === key && !(ADMIN_I18N.en[key] ?? null)) registerMissingI18nKey(key); return v; }

// Client-side mirror of the server `can(...)` action rules exposed via
// /api/admin/overview (`overview.can`). UI hide/show for individual actions
// should derive from this same set, never from a client-guessed role.
function can(action) {
  return !!currentCan[action];
}

// ---- Dashboard panel & KPI role config (sub-phase 1.5) ----
// Canonical dashboard panel ids. Default order here; admins may override via sessionStorage.
const DASHBOARD_PANELS = [
  { id: 'quick-notice', labelKey: 'dashboard_panel_quick_notice', cap: 'manage_options' },
  { id: 'recent-activity', labelKey: 'dashboard_panel_recent_activity', cap: null },   // visible to all staff
  { id: 'pending-reports', labelKey: 'dashboard_panel_pending_reports', cap: 'moderate_reports' },
];

// Canonical KPI strip cards. cap: capability required to show the card (null = always show).
const DASHBOARD_KPIS = [
  { key: 'users', labelKey: 'kpi_total_students', cap: 'manage_users' },
  { key: 'notices', labelKey: 'kpi_notices', cap: 'publish_chapters' },
  { key: 'activeTeachers', labelKey: 'kpi_active_teachers', cap: 'manage_users' },
  { key: 'indexedChapters', labelKey: 'kpi_indexed_chapters', cap: 'edit_chapters' },
  { key: 'pendingReports', labelKey: 'kpi_pending_reports', cap: 'moderate_reports' },
  { key: 'teams', labelKey: 'kpi_active_teams', cap: 'manage_teams' },
  { key: 'todayQuizzes', labelKey: 'kpi_today_quizzes', cap: 'view_analytics' },
  { key: 'avgAccuracyPct', labelKey: 'kpi_avg_accuracy', cap: 'view_analytics', pct: true },
];

const DASHBOARD_ORDER_KEY = 'admin:dashboard:panelOrder';

function loadDashboardPanelOrder() {
  try {
    const raw = sessionStorage.getItem(DASHBOARD_ORDER_KEY);
    const ids = raw ? JSON.parse(raw) : null;
    if (Array.isArray(ids) && ids.length) {
      const known = new Set(DASHBOARD_PANELS.map((p) => p.id));
      const filtered = ids.filter((id) => known.has(id));
      // Append any known panels missing from the saved order (end, default relative order).
      for (const p of DASHBOARD_PANELS) {
        if (!filtered.includes(p.id)) filtered.push(p.id);
      }
      return filtered;
    }
  } catch {
    /* ignore storage errors */
  }
  return DASHBOARD_PANELS.map((p) => p.id);
}

function persistDashboardPanelOrder(ids) {
  try {
    sessionStorage.setItem(DASHBOARD_ORDER_KEY, JSON.stringify(ids));
  } catch {
    /* ignore storage errors */
  }
}

// Catalog state for cascading Class -> Subject -> Chapter selectors
const subjectsCache = {};
let cmsChaptersList = [];
let mcqChaptersList = [];
let cmsActiveLang = 'hi';
let cmsPreviewMode = 'katex';
let cmsChapterObj = null;
let cmsTaxSubjectKey = 'physics';
let previewTimer = null;
let ebooksCache = { subjects: {}, subjectIndex: [] };
let loadedMediaFiles = [];
let mediaTotalBytes = 0;
let mediaPage = 1;
const MEDIA_PER_PAGE = 50;
let loadedNotices = [];
let loadedTeams = [];

// MCQ editor state
let mcqChapterObj = null;
let loadedMcqs = [];
let mcqTopicsList = [];
let mcqTierFilter = '';
let mcqSearchQuery = '';
let mcqPage = 1;
const MCQ_PER_PAGE = 10;
const mcqSelectedIds = new Set();

// Users pagination & filter state
let allUsersLoaded = [];
let userRoleFilter = '';
let userStatusFilter = '';
let userPage = 1;
const USERS_PER_PAGE = 12;
let userSearchTimer = null;

// ---- Persistent List State (sessionStorage) ----
// Preserves search, filters, sorting, and pagination per panel across refresh
// and back navigation. Keyed by panel id, e.g. admin:list:users.
const LIST_STATE_PREFIX = 'admin:list:';

const ListState = {
  key(panelId) {
    return LIST_STATE_PREFIX + panelId;
  },
  save(panelId, patch) {
    try {
      const existing = this.load(panelId) || {};
      const merged = { ...existing, ...patch, updatedAt: Date.now() };
      sessionStorage.setItem(this.key(panelId), JSON.stringify(merged));
    } catch {
      /* ignore storage errors */
    }
  },
  load(panelId) {
    try {
      const raw = sessionStorage.getItem(this.key(panelId));
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  clear(panelId) {
    try {
      sessionStorage.removeItem(this.key(panelId));
    } catch {
      /* ignore */
    }
  },
  clearAll() {
    try {
      for (let i = 0; i < sessionStorage.length; i++) {
        const k = sessionStorage.key(i);
        if (k && String(k).startsWith(LIST_STATE_PREFIX)) {
          sessionStorage.removeItem(k);
        }
      }
    } catch {
      /* ignore */
    }
  },
};

// Pending restored list state applied before a panel's load function runs.
// Keyed by panel id; holds { search, filter, tier, page, ... }.
const listRestorePending = {};

function restoreListState(panelId) {
  const saved = ListState.load(panelId);
  if (!saved) return null;
  listRestorePending[panelId] = saved;
  return saved;
}

// Modal state
let confirmCallback = null;
let lastFocusedEl = null;
let modalTrapHandler = null;
let fieldErrorUid = 0;
