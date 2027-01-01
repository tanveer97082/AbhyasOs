/* AbhyasOS Android Shell Controller (Browser Preview)
   Wires the 5-tab navigation shell, real WebView portal frames, Navigation Drawer,
   A4 Notes & Print Studio, NCERT/BSEB E-Books, Community Chat, Settings (all 5 categories),
   Focus Shield, Exam Countdown Widget, Student Profile, and Official Board Notices. */
(function () {
  "use strict";

  var STATE_KEY = "abhyasos.android.state.v1";
  var COMM_KEY = "abhyasos.community.v1";
  var CRASH_KEY = "abhyasos.crashlog.v1";

  var DEFAULT_SUBJECTS = [
    "physics10", "chemistry10", "biology10", "mathematics10",
    "socialscience10", "english10", "hindi10", "sanskrit10"
  ];

  var THEMES = [
    { id: "abhyas-dark", name: "Abhyas Dark", bg: "#09090B", top: "#0F4C5C", accent: "#10B981" },
    { id: "amoled", name: "Pure AMOLED", bg: "#000000", top: "#000000", accent: "#10B981" },
    { id: "abhyas-light", name: "Abhyas Light", bg: "#F4F6F8", top: "#0F4C5C", accent: "#059669" },
    { id: "editorial", name: "Editorial", bg: "#FAF8F5", top: "#1E3A5F", accent: "#2563EB" },
    { id: "sepia", name: "Sepia Paper", bg: "#F4ECD8", top: "#4A3828", accent: "#1D4ED8" },
    { id: "midnight", name: "Midnight Blue", bg: "#0B1120", top: "#0F1E3A", accent: "#3B82F6" },
    { id: "cyber", name: "Cyber Contrast", bg: "#050505", top: "#0D0D10", accent: "#FACC15" },
    { id: "eye-shield", name: "Eye Shield", bg: "#080705", top: "#2A1E12", accent: "#D97706" }
  ];

  var ACCENT_PRESETS = [
    { hex: "", label: "Default" },
    { hex: "#10B981", label: "Emerald" },
    { hex: "#0F4C5C", label: "Teal" },
    { hex: "#2563EB", label: "Royal Blue" },
    { hex: "#D97706", label: "Amber" },
    { hex: "#DC2626", label: "Crimson" },
    { hex: "#7C3AED", label: "Indigo" }
  ];

  var COMMUNITY_GROUPS = [
    { id: "bseb-12", title: "Class 12 · BSEB Board", meta: "Physics, Chemistry, Bio, Math, Arts & Commerce" },
    { id: "bseb-11", title: "Class 11 · BSEB Board", meta: "Foundation & Inter 1st Year doubts" },
    { id: "bseb-10", title: "Class 10 · Matric 2027", meta: "Science, Math, SST, Hindi, Sanskrit, Urdu" },
    { id: "bseb-9", title: "Class 9 · BSEB", meta: "Core NCERT concepts & homework help" },
    { id: "bseb-8", title: "Class 8 · BSEB", meta: "Middle school study group" },
    { id: "bseb-7", title: "Class 7 · BSEB", meta: "Daily chapter questions & notes" },
    { id: "bseb-6", title: "Class 6 · BSEB", meta: "Foundation doubts & exercises" },
    { id: "neet-ug", title: "NEET UG · Aspirants", meta: "Biology NCERT line-by-line & PYQs" },
    { id: "jee-main", title: "JEE Main · Aspirants", meta: "Physics, Chemistry & Math problem solving" }
  ];

  function $(id) { return document.getElementById(id); }

  function esc(val) {
    return String(val == null ? "" : val)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeHref(url) {
    var s = String(url || "").trim();
    if (/^https?:\/\//i.test(s)) return s;
    return "";
  }

  function sanitizeSvg(markup) {
    var raw = String(markup || "").trim();
    if (!raw || raw.indexOf("<svg") === -1) return "";
    try {
      var parser = new DOMParser();
      var doc = parser.parseFromString(raw, "image/svg+xml");
      if (doc.querySelector("parsererror")) return "";
      var svg = doc.documentElement;
      if (!svg || svg.tagName.toLowerCase() !== "svg") return "";
      var blocked = svg.querySelectorAll("script, foreignObject, iframe, object, embed, link, meta");
      for (var i = 0; i < blocked.length; i++) {
        blocked[i].parentNode.removeChild(blocked[i]);
      }
      var all = svg.querySelectorAll("*");
      var els = [svg];
      for (var j = 0; j < all.length; j++) els.push(all[j]);
      for (var k = 0; k < els.length; k++) {
        var attrs = els[k].attributes;
        for (var a = attrs.length - 1; a >= 0; a--) {
          var name = attrs[a].name.toLowerCase();
          var val = String(attrs[a].value || "");
          if (name.indexOf("on") === 0) {
            els[k].removeAttribute(attrs[a].name);
          } else if ((name === "href" || name === "xlink:href") && !/^#/.test(val.trim())) {
            els[k].removeAttribute(attrs[a].name);
          } else if (/javascript:|data:/i.test(val)) {
            els[k].removeAttribute(attrs[a].name);
          }
        }
      }
      svg.style.maxWidth = "100%";
      svg.style.height = "auto";
      svg.style.display = "block";
      return svg.outerHTML;
    } catch (_e) {
      return "";
    }
  }

  function defaultState() {
    return {
      onboardingDone: false,
      studentName: "Student",
      studentAvatar: "scholar",
      district: "Patna",
      studentState: "Bihar",
      classLevel: "10th",
      board: "BSEB",
      goalCategory: "board",
      stream: "pcmb",
      targetTrackId: "bseb_matric",
      dailyTargetGoal: 3,
      studyMedium: "hi",
      activeLanguageSubject: "hindi",
      themeMode: "abhyas-dark",
      accentHex: "",
      uiScale: 100,
      evaluatorMode: "rubric",
      aiModelTier: "lite",
      floatingAiBubble: true,
      keepScreenAwake: true,
      hapticFeedback: false,
      remindersEnabled: false,
      quietStart: "22:00",
      quietEnd: "06:30",
      openCodeEndpoint: "https://opencode.ai/zen/v1",
      openCodeModel: "qwen3-coder",
      openCodeApiKey: "",
      focusShield: {
        master: false,
        instaReels: true,
        ytShorts: true,
        ytEntertainment: false,
        autoTimer: false,
        pin: "2027"
      },
      enabledSubjects: DEFAULT_SUBJECTS.slice(),
      analytics: "{}",
      quickRevision: "{}",
      bookmarks: "[]",
      completed: "{}",
      savedQuestions: "[]",
      customFlashcards: "[]",
      readNotices: [],
      auth: {
        configured: true,
        signedIn: false,
        isAdmin: false,
        role: "student",
        guestMode: false,
        uid: "",
        email: "",
        displayName: "",
        provider: "",
        phoneNumber: "",
        recentEmail: "",
        recentName: "",
        recentProvider: ""
      }
    };
  }

  /* Force initial restoration of authentic Sign-In & Setup Wizard gate */
  var FORCE_GATE_FLAG = "abhyasos_auth_wizard_restored_v2";
  try {
    if (localStorage.getItem(FORCE_GATE_FLAG) !== "1") {
      localStorage.removeItem("bseb_onboarding_done");
      localStorage.removeItem("bseb_onboarding_profile_v1");
      localStorage.removeItem("abhyasos.portalGuestMode.v1");
      localStorage.removeItem("bseb_notes_studio_analytics_v2");
      localStorage.removeItem("bseb_notes_studio_completed_chapters_v1");
      localStorage.setItem(FORCE_GATE_FLAG, "1");
    }
  } catch (_e) {}

  function loadState() {
    var base = defaultState();
    try {
      var raw = localStorage.getItem(STATE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          base = Object.assign(base, parsed);
          base.auth = Object.assign(defaultState().auth, parsed.auth || {});
          base.focusShield = Object.assign(defaultState().focusShield, parsed.focusShield || {});
          if (!Array.isArray(base.enabledSubjects) || !base.enabledSubjects.length) {
            base.enabledSubjects = DEFAULT_SUBJECTS.slice();
          }
          if (!Array.isArray(base.readNotices)) base.readNotices = [];
        }
      }
    } catch (_e) {}
    if (localStorage.getItem("bseb_onboarding_done") !== "1") {
      base.onboardingDone = false;
    }
    if (!base.auth.signedIn && localStorage.getItem("abhyasos.portalGuestMode.v1") !== "1") {
      base.auth.guestMode = false;
    }
    return base;
  }

  var state = loadState();

  function saveState(syncPortals) {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(state));
      if (state.onboardingDone && localStorage.getItem("bseb_onboarding_done") === "1") {
        localStorage.setItem("bseb_onboarding_profile_v1", JSON.stringify({
          goalCategory: state.goalCategory || "board",
          board: state.board || "BSEB",
          classLevel: state.classLevel || "10th",
          stream: state.stream || "pcmb",
          targetTrackId: state.targetTrackId || "bseb_matric",
          district: state.district || "Patna",
          studentState: state.studentState || "Bihar",
          comingSoonSubjects: []
        }));
        localStorage.setItem("bseb_onboarding_done", "1");
      } else {
        localStorage.removeItem("bseb_onboarding_done");
        localStorage.removeItem("bseb_onboarding_profile_v1");
      }
      if (state.auth && state.auth.guestMode) {
        localStorage.setItem("abhyasos.portalGuestMode.v1", "1");
      } else if (!state.auth || !state.auth.signedIn) {
        localStorage.removeItem("abhyasos.portalGuestMode.v1");
      }
    } catch (_e) {}
    if (syncPortals) {
      broadcastToPortals({ type: "refresh" });
    }
  }

  function parseJsonSafe(str, fallback) {
    try {
      var v = JSON.parse(str || "");
      return v && typeof v === "object" ? v : fallback;
    } catch (_e) {
      return fallback;
    }
  }

  /* Toast */
  var toastTimer = null;
  function toast(msg) {
    var el = $("toast");
    if (!el) return;
    el.textContent = String(msg || "");
    el.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2600);
  }

  /* Crash log recorder */
  function recordDiagLog(level, msg) {
    try {
      var list = JSON.parse(localStorage.getItem(CRASH_KEY) || "[]");
      if (!Array.isArray(list)) list = [];
      list.unshift({ ts: new Date().toISOString(), level: level, message: String(msg || "").slice(0, 300) });
      localStorage.setItem(CRASH_KEY, JSON.stringify(list.slice(0, 25)));
    } catch (_e) {}
  }
  window.addEventListener("error", function (e) {
    recordDiagLog("ERROR", (e && e.message) || "Runtime error");
  });

  /* Runtime Data Cache */
  var runtime = {
    activeTab: "dashboard",
    subjects: [],
    subjectMap: {},
    ebooks: {},
    localChapters: [],
    localChapterSet: {},
    localByKey: {},
    notices: [],
    updateRouter: null,
    dataReady: false,
    notesMode: "a4",
    notesClassFilter: "",
    notesSearch: "",
    ebooksSearch: "",
    activeSubject: null,
    activeChapterMeta: null,
    activeChapterData: null,
    activeEbookId: null,
    readerFontSize: 14,
    readerKalam: false,
    readerLang: state.studyMedium === "en" ? "en" : "hi",
    readerCols: 1,
    readerInkBw: false,
    readerHideAnswers: false,
    readerSearch: "",
    activeCommGroup: null,
    commScope: "all",
    loadedFrames: { dashboard: true, revision: false, tests: false },
    preLoginGate: !!(state.auth && state.auth.configured !== false && !state.auth.signedIn && !state.auth.guestMode),
    authFullscreen: false,
    onboardingActive: false,
    examMode: false,
    xpFullscreen: false,
    lbPageOpen: false,
    adminPanelOpen: false,
    studentChrome: true,
    adminHomeTab: "home",
    portalOverlayOpen: false,
    pendingModal: null,
    openSettingsSection: "",
    analyticsActiveTab: "records",
    analyticsSubFilter: "all",
    analyticsSort: "latest",
    syllabusActiveTab: "syllabus",
    syllabusActiveSub: "mathematics"
  };

  /* Theme & Display Scale */
  function applyThemeAndScale() {
    var t = String(state.themeMode || "abhyas-dark").toLowerCase();
    document.documentElement.setAttribute("data-theme", t);
    if (state.accentHex && /^#[0-9a-f]{6}$/i.test(state.accentHex)) {
      document.documentElement.style.setProperty("--brand", state.accentHex);
      document.documentElement.style.setProperty("--brand-dark", state.accentHex);
    } else {
      document.documentElement.style.removeProperty("--brand");
      document.documentElement.style.removeProperty("--brand-dark");
    }
    var scale = Number(state.uiScale) || 100;
    document.documentElement.style.fontSize = (scale / 100 * 16).toFixed(2) + "px";
  }

  function getPortalFrames() {
    return [$("frameDashboard"), $("frameRevision"), $("frameTests")].filter(Boolean);
  }

  function broadcastToPortals(payload) {
    var msg = Object.assign({ source: "abhyas-android-shell" }, payload || {});
    getPortalFrames().forEach(function (f) {
      if (f && f.contentWindow && f.getAttribute("src")) {
        try { f.contentWindow.postMessage(msg, "*"); } catch (_e) {}
      }
    });
  }

  function invokePortalModal(fnName, preferredTab) {
    var targetTab = preferredTab || (runtime.activeTab === "revision" ? "revision" : runtime.activeTab === "tests" ? "tests" : "dashboard");
    if (preferredTab && runtime.activeTab !== preferredTab) {
      switchTab(preferredTab);
    } else if (runtime.activeTab === "notes" || runtime.activeTab === "community") {
      targetTab = "dashboard";
      switchTab("dashboard");
    }
    var frameId = targetTab === "revision" ? "frameRevision" : targetTab === "tests" ? "frameTests" : "frameDashboard";
    var frame = $(frameId);
    if (frame && frame.contentWindow && frame.getAttribute("src")) {
      setTimeout(function () {
        try {
          frame.contentWindow.postMessage({
            source: "abhyas-android-shell",
            type: "invokeModal",
            fn: fnName
          }, "*");
        } catch (_e) {}
      }, 120);
    }
  }

  /* Top Bar & Drawer Sync */
  function unreadNoticesCount() {
    var readSet = {};
    (state.readNotices || []).forEach(function (id) { readSet[id] = true; });
    return runtime.notices.filter(function (n) { return !readSet[n.id]; }).length;
  }

  function getBookmarksList() {
    var list = parseJsonSafe(state.bookmarks, []);
    return Array.isArray(list) ? list : [];
  }

  function getCompletedMap() {
    var map = parseJsonSafe(state.completed, {});
    return map && typeof map === "object" && !Array.isArray(map) ? map : {};
  }

  function updateChrome() {
    var name = state.studentName || "Student";
    var titleEl = $("tvTopBarTitle");
    if (titleEl) {
      if (runtime.activeTab === "dashboard") {
        if (!runtime.studentChrome) {
          titleEl.textContent = "Admin Console";
        } else {
          var hr = new Date().getHours();
          var greet = hr < 12 ? "Good Morning" : (hr < 17 ? "Good Afternoon" : "Good Evening");
          var first = String(name).trim().split(/\s+/)[0] || "Student";
          titleEl.textContent = greet + ", " + first;
        }
      } else if (runtime.activeTab === "notes") {
        titleEl.textContent = runtime.notesMode === "ebooks" ? "NCERT / BSEB E-Books" : "A4 Notes & PDF Studio";
      } else if (runtime.activeTab === "revision") {
        titleEl.textContent = "Quick Revision";
      } else if (runtime.activeTab === "tests") {
        titleEl.textContent = "Tests & Sets";
      } else if (runtime.activeTab === "community") {
        titleEl.textContent = "Community";
      }
    }

    var unread = unreadNoticesCount();
    var badge = $("tvNoticeBadge");
    if (badge) {
      badge.textContent = String(unread);
      badge.hidden = unread <= 0;
    }
    var admBadge = $("tvAdminAlertBadge");
    if (admBadge) {
      var crashCnt = 0;
      try { var cl = JSON.parse(localStorage.getItem(CRASH_KEY) || "[]"); crashCnt = Array.isArray(cl) ? cl.length : 0; } catch (_e) {}
      var totalAdmAlerts = unread + crashCnt;
      admBadge.textContent = String(totalAdmAlerts);
      admBadge.hidden = totalAdmAlerts <= 0;
    }
    var nSub = $("drawerNoticesSub");
    if (nSub) {
      nSub.textContent = unread > 0 ? unread + " unread board updates" : "BSEB & entrance updates";
    }

    var dName = $("drawerName");
    var dAvatar = $("drawerAvatar");
    var dMeta = $("drawerProfileMeta");
    var dProfileTap = $("drawerProfileTap");
    var dGuestClassWrap = $("drawerGuestClassWrap");
    var dClassSelect = $("drawerClassSelect");
    var dActions = $("drawerHeadActions");
    var dLogout = $("btnDrawerLogout");
    var isSignedIn = !!(state.auth && state.auth.signedIn);
    if (dProfileTap) dProfileTap.hidden = !isSignedIn;
    if (dGuestClassWrap) dGuestClassWrap.hidden = isSignedIn;
    if (dClassSelect) dClassSelect.value = state.classLevel || "10th";
    if (dName) dName.textContent = name;
    if (dAvatar) dAvatar.textContent = name.charAt(0).toUpperCase() || "S";
    if (dMeta) {
      var streamKey = String(state.stream || "science").toLowerCase();
      var streamLabels = { pcmb: "Science (PCMB)", science: "Science", arts: "Arts", commerce: "Commerce" };
      var subjLabel = streamLabels[streamKey] || (state.stream ? state.stream : "Science");
      dMeta.textContent = subjLabel + " · " + (state.board || "BSEB");
    }
    if (dActions) dActions.hidden = isSignedIn;
    if (dLogout) dLogout.hidden = !isSignedIn;
    var isAdminUser = !!(state.auth && state.auth.signedIn && state.auth.isAdmin);
    var dSwitch = $("drawerModeSwitch");
    if (dSwitch) dSwitch.hidden = !isAdminUser;
    if (!isAdminUser && runtime.drawerMode === "admin") {
      runtime.drawerMode = "student";
    }
    if (typeof window.__applyDrawerNavMode === "function") {
      window.__applyDrawerNavMode(runtime.drawerMode || "student");
    }
    var aiSw = $("drawerAiSwitch");
    if (aiSw) aiSw.checked = state.floatingAiBubble === true;
    var aiFab = $("aiTutorFab");
    if (aiFab) aiFab.hidden = state.floatingAiBubble !== true;
    syncShellChromeVisibility();
    var syncSub = $("drawerSyncSub");
    if (syncSub) {
      syncSub.textContent = (state.auth && state.auth.signedIn)
        ? "Signed in · tap to sync with PHP SQLite"
        : "Sign in to sync bookmarks, done & XP";
    }

    var langBadge = $("drawerLangBadge");
    if (langBadge) {
      langBadge.textContent = state.studyMedium === "en" ? "English" : "हिन्दी";
    }
    var themeBadge = $("drawerThemeBadge");
    var themeIcon = $("drawerThemeIcon");
    var curTh = String(state.themeMode || "abhyas-dark").toLowerCase();
    var isThLight = curTh.indexOf("light") !== -1 || curTh === "sepia" || curTh === "editorial";
    if (themeBadge) {
      themeBadge.textContent = isThLight ? "Light ☀️" : "Dark 🌙";
    }
    if (themeIcon) {
      themeIcon.innerHTML = isThLight
        ? '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>'
        : '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
    }

    var bms = getBookmarksList();
    var bmTitle = $("drawerBookmarkTitle");
    if (bmTitle) bmTitle.textContent = "Bookmarks (" + bms.length + ")";
    renderDrawerBookmarks(bms);
  }

  function renderDrawerBookmarks(bms) {
    var box = $("drawerBookmarksList");
    if (!box) return;
    if (!bms.length) {
      box.innerHTML = '<div style="padding:8px 12px;font-size:12px;color:var(--muted);">No saved chapters yet. Bookmark any chapter from the A4 Reader.</div>';
      return;
    }
    box.innerHTML = bms.map(function (b, idx) {
      return '<button type="button" class="drawer-row" data-bm-idx="' + idx + '" style="min-height:42px;padding:8px 10px;">' +
        '<div class="drawer-row-main">' +
        '<div class="drawer-row-title" style="font-size:12.5px;">' + esc(b.title || ("Chapter " + b.chapterId)) + '</div>' +
        '<div class="drawer-row-sub">' + esc(b.subjectName || b.subjectId) + ' · Ch ' + esc(b.chapterId) + '</div>' +
        '</div>' +
        '<span class="chevron">›</span></button>';
    }).join("");
    box.querySelectorAll("[data-bm-idx]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var bm = bms[Number(btn.getAttribute("data-bm-idx"))];
        if (!bm) return;
        closeDrawer();
        openChapterByIds(bm.subjectId, bm.chapterId);
      });
    });
  }

  /* Drawer */
  function openDrawer(forceMode) {
    if (forceMode === "admin" || forceMode === "student") {
      runtime.drawerMode = forceMode;
    } else if ((!runtime.studentChrome || runtime.adminPanelOpen) && state.auth && state.auth.isAdmin) {
      runtime.drawerMode = "admin";
    }
    updateChrome();
    document.documentElement.setAttribute("data-drawer-open", "1");
    var bd = $("drawerBackdrop");
    if (bd) {
      bd.classList.add("open");
      bd.setAttribute("aria-hidden", "false");
    }
  }
  function closeDrawer() {
    document.documentElement.removeAttribute("data-drawer-open");
    var bd = $("drawerBackdrop");
    if (bd) {
      bd.classList.remove("open");
      bd.setAttribute("aria-hidden", "true");
    }
  }

  /* Hide outer shell chrome (top bar, bottom nav, floating FABs, drawer)
     whenever a fullscreen portal view (Sign-In, Setup Wizard, Live Exam, XP Hub,
     Leaderboard) is active so no background shell UI leaks around it. */
  function isShellFullscreenActive() {
    if (runtime.preLoginGate || runtime.authFullscreen || runtime.onboardingActive || runtime.examMode || runtime.adminPanelOpen) {
      return true;
    }
    if (!runtime.studentChrome && runtime.adminHomeTab && runtime.adminHomeTab !== "home") {
      return true;
    }
    if (runtime.activeTab === "dashboard" && (runtime.xpFullscreen || runtime.lbPageOpen)) {
      return true;
    }
    return false;
  }

  function syncShellChromeVisibility() {
    var rootEl = document.documentElement;
    var fs = isShellFullscreenActive();
    var hideBottom = fs || !runtime.studentChrome;
    var isAdminSubtab = !runtime.studentChrome && runtime.adminHomeTab && runtime.adminHomeTab !== "home";
    var ov = !!runtime.portalOverlayOpen && (runtime.activeTab === "dashboard" || runtime.activeTab === "revision" || runtime.activeTab === "tests");
    if (fs) {
      rootEl.setAttribute("data-shell-fullscreen", "1");
      if (!runtime.adminPanelOpen) closeDrawer();
    } else {
      rootEl.removeAttribute("data-shell-fullscreen");
    }
    if (hideBottom) {
      rootEl.setAttribute("data-hide-bottom-nav", "1");
    } else {
      rootEl.removeAttribute("data-hide-bottom-nav");
    }
    if (!runtime.studentChrome) {
      rootEl.setAttribute("data-admin-role", "1");
    } else {
      rootEl.removeAttribute("data-admin-role");
    }
    if (isAdminSubtab) {
      rootEl.setAttribute("data-admin-subtab", "1");
    } else {
      rootEl.removeAttribute("data-admin-subtab");
    }
    if (ov) {
      rootEl.setAttribute("data-shell-overlay", "1");
    } else {
      rootEl.removeAttribute("data-shell-overlay");
    }
    var bottomNav = $("bottomNav");
    if (bottomNav) bottomNav.style.display = hideBottom ? "none" : "";
    var topBar = $("topAppBar");
    if (topBar) topBar.style.display = (fs || runtime.activeTab !== "dashboard") ? "none" : "";
    if (runtime.activeTab === "community" && runtime.activeCommGroup) {
      rootEl.setAttribute("data-comm-chat", "1");
    } else {
      rootEl.removeAttribute("data-comm-chat");
    }
    var aiFab = $("aiTutorFab");
    if (aiFab) {
      aiFab.style.display = (fs || ov) ? "none" : "";
    }
    var adminFab = $("adminTestFab");
    if (adminFab) {
      adminFab.style.display = (fs || ov) ? "none" : "";
    }
    updateGlobalBack();
  }

  /* Admin Top Bar Alerts Modal (Bugs, System Notices & Queue) */
  function openAdminAlertsModal() {
    var crashes = [];
    try { crashes = JSON.parse(localStorage.getItem(CRASH_KEY) || "[]"); } catch (_e) { crashes = []; }
    if (!Array.isArray(crashes)) crashes = [];
    var unread = runtime.notices.filter(function (n) { return (state.readNotices || []).indexOf(n.id) === -1; });
    var activeTab = "bugs";
    function buildBody() {
      var listHtml = "";
      if (activeTab === "bugs") {
        listHtml = crashes.length
          ? crashes.slice(0, 12).map(function (c) {
              return '<div class="adm-pop-row"><span class="adm-pop-ico is-rose">🐞</span><div class="adm-pop-copy"><strong>' + esc(c.level || "ERROR") + '</strong><small>' + esc(c.message || "Unknown error") + '</small><span class="adm-pop-meta">' + esc(String(c.ts || "").replace("T", " ").slice(0, 16)) + '</span></div></div>';
            }).join("")
          : '<div class="adm-pop-empty">✅ No crash logs recorded. App is running smoothly.</div>';
      } else if (activeTab === "notices") {
        listHtml = unread.length
          ? unread.slice(0, 10).map(function (n) {
              return '<div class="adm-pop-row"><span class="adm-pop-ico is-amber">📢</span><div class="adm-pop-copy"><strong>' + esc(n.title || n.titleEn || "Notice") + '</strong><small>' + esc((n.date || "") + (n.summary ? " · " + n.summary : "")) + '</small></div></div>';
            }).join("")
          : '<div class="adm-pop-empty">📭 All board &amp; system notices are read.</div>';
      } else {
        listHtml = '<div class="adm-pop-row"><span class="adm-pop-ico is-emerald">🛡️</span><div class="adm-pop-copy"><strong>Preview Admin Session Active</strong><small>Connected to local dev server &amp; PHP SQLite runtime.</small></div></div>' +
          '<div class="adm-pop-row"><span class="adm-pop-ico is-blue">🔄</span><div class="adm-pop-copy"><strong>Background Jobs</strong><small>No pending scheduled tasks in preview mode.</small></div></div>';
      }
      return '<div class="seg-row" style="display:flex;width:100%;margin-bottom:10px;gap:4px;">' +
        '<button type="button" class="seg-btn' + (activeTab === "bugs" ? " active" : "") + '" data-adm-alert-tab="bugs" style="flex:1;">Bugs (' + crashes.length + ')</button>' +
        '<button type="button" class="seg-btn' + (activeTab === "notices" ? " active" : "") + '" data-adm-alert-tab="notices" style="flex:1;">Notices (' + unread.length + ')</button>' +
        '<button type="button" class="seg-btn' + (activeTab === "system" ? " active" : "") + '" data-adm-alert-tab="system" style="flex:1;">System</button>' +
      '</div><div class="adm-pop-list">' + listHtml + '</div>' +
      (activeTab === "bugs" ? '<button type="button" class="btn btn-sm btn-primary" id="btnAdmOpenCrashesTab" style="width:100%;margin-top:10px;">Open Full Crash Reports →</button>' : '');
    }
    openModal("Admin Notices & Bugs", buildBody(), function (body) {
      function bindPop() {
        body.querySelectorAll("[data-adm-alert-tab]").forEach(function (b) {
          b.addEventListener("click", function () {
            activeTab = b.getAttribute("data-adm-alert-tab") || "bugs";
            body.innerHTML = buildBody();
            bindPop();
          });
        });
        var goCr = body.querySelector("#btnAdmOpenCrashesTab");
        if (goCr) goCr.addEventListener("click", function () {
          closeModal();
          var frame = $("frameDashboard");
          if (frame && frame.contentWindow) {
            try { frame.contentWindow.postMessage({ source: "abhyas-android-shell", type: "openAdminTab", tab: "crashes" }, "*"); } catch (_e) {}
          }
        });
      }
      bindPop();
    });
  }

  /* Modal Sheet */
  function openModal(title, html, onBind) {
    $("modalTitle").textContent = title;
    $("modalBody").innerHTML = html;
    $("modalBackdrop").hidden = false;
    if (typeof onBind === "function") onBind($("modalBody"));
  }
  function closeModal() {
    $("modalBackdrop").hidden = true;
    $("modalBody").innerHTML = "";
    if (authModalActive) {
      authModalActive = false;
      broadcastToPortals({ type: "authResult" });
    }
  }

  /* Tab Switching */
  function shellTopOverlay() {
    var ids = ["screenSettings", "screenProfile", "screenNotices", "screenAnalytics", "screenSyllabus"];
    for (var i = 0; i < ids.length; i++) {
      var el = $(ids[i]);
      if (el && !el.hidden) return el;
    }
    return null;
  }
  function updateGlobalBack() {
    var btn = $("btnGlobalBackFab");
    if (!btn) return;
    var portalHandled = !!(runtime.xpFullscreen || runtime.lbPageOpen || runtime.preLoginGate || runtime.authFullscreen || runtime.onboardingActive || runtime.examMode);
    var show = false;
    if (!portalHandled) {
      var reader = $("viewNotesReader"), units = $("viewNotesUnits"), ebooks = $("viewEbooksSubpage");
      if (shellTopOverlay()) show = true;
      else if ($("modalBackdrop") && !$("modalBackdrop").hidden) show = true;
      else if (reader && !reader.hidden) show = true;
      else if (ebooks && !ebooks.hidden) show = true;
      else if (units && !units.hidden) show = true;
      else if (runtime.activeTab && runtime.activeTab !== "dashboard") show = true;
    }
    btn.hidden = !show;
  }
  var _gbObserver = null, _gbTimer = null;
  function watchGlobalBack() {
    if (_gbObserver || !document.body) return;
    _gbObserver = new MutationObserver(function () {
      clearTimeout(_gbTimer);
      _gbTimer = setTimeout(updateGlobalBack, 30);
    });
    _gbObserver.observe(document.body, { attributes: true, subtree: true, attributeFilter: ["hidden", "class", "style"] });
  }
  function bindGlobalBack() {
    var btn = $("btnGlobalBackFab");
    if (btn && !btn._gbBound) {
      btn._gbBound = true;
      btn.addEventListener("click", function () {
        var modal = $("modalBackdrop");
        if (modal && !modal.hidden) {
          var mc = $("btnModalClose");
          if (mc) mc.click(); else modal.hidden = true;
          return;
        }
        var ov = shellTopOverlay();
        if (ov) {
          var backBtn = ov.querySelector(".topbar-icon-btn");
          if (backBtn) backBtn.click(); else ov.hidden = true;
          return;
        }
        var reader2 = $("viewNotesReader");
        if (reader2 && !reader2.hidden) { var bu = $("btnBackToUnits"); if (bu) bu.click(); return; }
        var eb2 = $("viewEbooksSubpage");
        if (eb2 && !eb2.hidden) { var be = $("btnBackToEbooks"); if (be) be.click(); return; }
        var un2 = $("viewNotesUnits");
        if (un2 && !un2.hidden) { var bs = $("btnBackToSubjects"); if (bs) bs.click(); return; }
        var stack = runtime.tabStack || [];
        var dest = stack.length ? stack.pop() : "dashboard";
        if (runtime.activeTab !== dest) { runtime._gbSkipPush = true; switchTab(dest); runtime._gbSkipPush = false; }
        updateGlobalBack();
      });
    }
    document.addEventListener("click", function (ev) {
      var a = ev.target && ev.target.closest ? ev.target.closest('a[href^="/admin"]') : null;
      if (!a) return;
      var isAdminUser = !!(state.auth && state.auth.signedIn && state.auth.isAdmin);
      if (!isAdminUser) {
        ev.preventDefault();
        toast("Sign in as an admin to open the Admin Panel");
        invokePortalModal("openPortalAccountModal", "dashboard");
      }
    }, true);
    watchGlobalBack();
    updateGlobalBack();
  }

  function switchTab(tab) {
    if (runtime.preLoginGate && tab !== "dashboard") {
      tab = "dashboard";
    }
    if (runtime.activeTab && runtime.activeTab !== tab && !runtime._gbSkipPush) {
      runtime.tabStack = runtime.tabStack || [];
      runtime.tabStack.push(runtime.activeTab);
    }
    runtime.activeTab = tab;
    document.querySelectorAll(".tab-pane").forEach(function (p) { p.classList.remove("active"); });
    var map = {
      dashboard: "tabDashboard",
      notes: "tabNotes",
      revision: "tabRevision",
      tests: "tabTests",
      community: "tabCommunity"
    };
    var pane = $(map[tab] || "tabDashboard");
    if (pane) pane.classList.add("active");

    document.querySelectorAll("#bottomNav .nav-item").forEach(function (btn) {
      var active = btn.getAttribute("data-tab") === tab;
      btn.classList.toggle("active", active);
      if (active) btn.setAttribute("aria-current", "page");
      else btn.removeAttribute("aria-current");
    });

    if (tab === "revision" && !runtime.loadedFrames.revision) {
      runtime.loadedFrames.revision = true;
      $("frameRevision").setAttribute("src", "./portal-frame.html?mode=revision");
    }
    if (tab === "tests" && !runtime.loadedFrames.tests) {
      runtime.loadedFrames.tests = true;
      $("frameTests").setAttribute("src", "./portal-frame.html?mode=tests");
    }
    if (tab === "notes") {
      renderNotesView();
    }
    if (tab === "community") {
      renderCommunity();
    }
    updateChrome();
    updateGlobalBack();
  }

  /* Subject Metadata Parser & Local Chapter Matcher */
  function parseSubjectInfo(s) {
    var id = String(s.i || s.id || "");
    var cls = "12";
    var board = "BSEB";
    var base = id;
    var m = id.match(/^([a-z]+?)(bseb|cb)?(6|7|8|9|10|11|12)$/);
    if (m) {
      base = m[1];
      if (m[2] === "cb") board = "CBSE";
      cls = m[3];
    } else if (/bseb$/i.test(id)) {
      base = id.replace(/bseb$/i, "");
    }
    return { id: id, base: base, cls: cls, board: board };
  }

  function normalizeRel(rel) {
    return String(rel || "").replace(/^\/+/, "").replace(/\\/g, "/");
  }

  function indexLocalChapters(list) {
    runtime.localChapters = Array.isArray(list) ? list : [];
    runtime.localChapterSet = {};
    runtime.localByKey = {};
    runtime.localChapters.forEach(function (rel) {
      var clean = normalizeRel(rel);
      runtime.localChapterSet[clean] = true;
      var m = clean.match(/^(?:boards\/([a-z0-9]+)\/)?(?:class(\d+)\/)?([a-z0-9]+)\/ch0*(\d+)\.json$/i);
      if (m) {
        var brd = (m[1] || "bseb").toLowerCase();
        var cls = m[2] || "12";
        var sub = m[3].toLowerCase();
        var chn = Number(m[4]);
        runtime.localByKey[brd + "|" + cls + "|" + sub + "|" + chn] = clean;
      }
    });
  }

  function resolveChapterRelPath(subjectObj, chMeta) {
    if (!subjectObj || !chMeta) return null;
    var f = normalizeRel(chMeta.f);
    if (f && runtime.localChapterSet[f]) return f;
    if (f && runtime.localChapterSet["boards/bseb/" + f]) return "boards/bseb/" + f;
    if (f && runtime.localChapterSet["boards/bseb/class12/" + f]) return "boards/bseb/class12/" + f;
    var info = parseSubjectInfo(subjectObj);
    var brd = info.board.toLowerCase();
    var chn = Number(chMeta.i || 0);
    var k1 = brd + "|" + info.cls + "|" + info.base + "|" + chn;
    if (runtime.localByKey[k1]) return runtime.localByKey[k1];
    var k2 = "bseb|" + info.cls + "|" + info.base + "|" + chn;
    if (runtime.localByKey[k2]) return runtime.localByKey[k2];
    return null;
  }

  function countLocalChaptersForSubject(subjectObj) {
    var list = subjectObj.c || [];
    var count = 0;
    for (var i = 0; i < list.length; i++) {
      if (resolveChapterRelPath(subjectObj, list[i])) count++;
    }
    return count;
  }

  /* Notes & E-Books Views */
  function showNotesSubView(viewName) {
    $("viewNotesSubjects").hidden = viewName !== "subjects";
    $("viewNotesUnits").hidden = viewName !== "units";
    $("viewNotesReader").hidden = viewName !== "reader";
    $("viewEbooksSubjects").hidden = viewName !== "ebooks";
    $("viewEbooksSubpage").hidden = viewName !== "ebooksSub";
    $("notesModeBar").hidden = viewName === "reader";
  }

  function renderNotesView() {
    if (runtime.notesMode === "ebooks") {
      if (runtime.activeEbookId) {
        renderEbookSubpage(runtime.activeEbookId);
      } else {
        showNotesSubView("ebooks");
        renderEbooksSubjects();
      }
    } else if (runtime.activeChapterMeta && runtime.activeSubject) {
      showNotesSubView("reader");
    } else if (runtime.activeSubject) {
      showNotesSubView("units");
      renderSubjectUnits(runtime.activeSubject);
    } else {
      showNotesSubView("subjects");
      renderNotesSubjects();
    }
  }

  function renderNotesSubjects() {
    var grid = $("notesSubjectsGrid");
    var meta = $("notesSubjectsMeta");
    if (!grid) return;
    var q = runtime.notesSearch.trim().toLowerCase();
    var profileCls = String(state.classLevel || "10").replace(/\D/g, "") || "10";
    var profileBoard = /cbse/i.test(String(state.board || "")) ? "CBSE" : "BSEB";
    var cls = runtime.notesClassFilter && runtime.notesClassFilter !== "all" ? runtime.notesClassFilter : profileCls;
    runtime.notesClassFilter = cls;
    var fWrap = $("notesClassFilter");
    if (fWrap) {
      fWrap.querySelectorAll("[data-cls]").forEach(function (x) {
        x.classList.toggle("active", x.getAttribute("data-cls") === cls);
      });
    }

    var clsAll = runtime.subjects.filter(function (s) {
      return parseSubjectInfo(s).cls === cls;
    });
    var boardMatches = clsAll.filter(function (s) {
      return parseSubjectInfo(s).board === profileBoard;
    });
    // Use student's selected board strictly when subjects exist for that class+board;
    // otherwise keep available class subjects (e.g., Class 6–10 BSEB-only or Class 11 CBSE fallback).
    var pool = boardMatches.length ? boardMatches : clsAll;
    // If CBSE Class 11 is selected, keep BSEB Class 11 PCM/PCB available alongside CBSE languages
    if (profileBoard === "CBSE" && cls === "11" && boardMatches.length > 0 && boardMatches.length < clsAll.length) {
      var cbseBases = {};
      boardMatches.forEach(function (s) { cbseBases[parseSubjectInfo(s).base] = true; });
      clsAll.forEach(function (s) {
        if (!cbseBases[parseSubjectInfo(s).base]) pool.push(s);
      });
    }

    var filtered = pool.filter(function (s) {
      var info = parseSubjectInfo(s);
      if (q) {
        var hay = (s.e + " " + s.h + " " + s.i + " class " + info.cls + " " + info.board).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    var shownBoardLabel = boardMatches.length ? profileBoard : "BSEB";
    // Class 6–10: unify Physics + Chemistry + Biology into ONE NCERT Science card
    // and drop the empty `science10` stub (0 readable chapters).
    var cards = [];
    if (Number(cls) <= 10) {
      var sciParts = [];
      filtered.forEach(function (s) {
        var info = parseSubjectInfo(s);
        if (info.base === "physics" || info.base === "chemistry" || info.base === "biology") {
          sciParts.push(s);
        } else if (info.base === "science" && countLocalChaptersForSubject(s) === 0) {
          return; // drop stale empty stub
        } else {
          cards.push(s);
        }
      });
      if (sciParts.length) {
        var orderMap = { physics: 1, chemistry: 2, biology: 3 };
        sciParts.sort(function (a, b) {
          return (orderMap[parseSubjectInfo(a).base] || 9) - (orderMap[parseSubjectInfo(b).base] || 9);
        });
        var totalSciCh = 0, localSciCh = 0;
        sciParts.forEach(function (p) {
          totalSciCh += (p.c || []).length;
          localSciCh += countLocalChaptersForSubject(p);
        });
        var unifiedSci = {
          i: "__unified_science_" + cls + "_" + profileBoard.toLowerCase(),
          e: "Science",
          h: "विज्ञान (NCERT Science)",
          s: "Sci",
          _isUnifiedScience: true,
          _cls: cls,
          _board: shownBoardLabel,
          _parts: sciParts,
          _totalChapters: totalSciCh,
          _localChapters: localSciCh,
          c: []
        };
        runtime.subjectMap[unifiedSci.i] = unifiedSci;
        cards.unshift(unifiedSci);
      }
    } else {
      cards = filtered;
    }

    var scopedLocalCount = 0;
    cards.forEach(function (s) {
      scopedLocalCount += s._isUnifiedScience ? s._localChapters : countLocalChaptersForSubject(s);
    });
    if (meta) {
      meta.textContent = "Class " + cls + " · " + shownBoardLabel + " · " + cards.length + " subjects · " + scopedLocalCount + " readable chapters";
    }

    if (!cards.length) {
      grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1;">No matching subjects found.</div>';
      return;
    }

    grid.innerHTML = cards.map(function (s) {
      if (s._isUnifiedScience) {
        var sciMeta = ["Class " + s._cls, s._board, s._totalChapters + " chapters"];
        if (s._localChapters > 0) sciMeta.push(s._localChapters + " readable");
        sciMeta.push("Physics · Chemistry · Biology");
        return '<button type="button" class="list-card" data-sub-id="' + esc(s.i) + '">' +
          '<div class="sub-code">Sci</div>' +
          '<div class="card-main">' +
          '<div class="card-title">Science</div>' +
          '<div class="card-meta">' + esc(sciMeta.join(" · ")) + '</div>' +
          '</div>' +
          '<span class="chevron">›</span></button>';
      }
      var info = parseSubjectInfo(s);
      var total = (s.c || []).length;
      var local = countLocalChaptersForSubject(s);
      var cleanTitle = String(s.e || s.h || "").replace(/\s*\(Class\s*\d+[^)]*\)\s*/ig, "").trim();
      var shortCode = String(s.s || info.base.slice(0, 3)).replace(/\d+$/g, "").slice(0, 4);
      var metaParts = ["Class " + info.cls, info.board, total + " chapters"];
      if (local > 0) metaParts.push(local + " readable");
      return '<button type="button" class="list-card" data-sub-id="' + esc(s.i) + '">' +
        '<div class="sub-code">' + esc(shortCode) + '</div>' +
        '<div class="card-main">' +
        '<div class="card-title">' + esc(cleanTitle) + '</div>' +
        '<div class="card-meta">' + esc(metaParts.join(" · ")) + '</div>' +
        '</div>' +
        '<span class="chevron">›</span></button>';
    }).join("");

    grid.querySelectorAll("[data-sub-id]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var sid = btn.getAttribute("data-sub-id");
        var sub = runtime.subjectMap[sid];
        if (!sub) return;
        runtime.activeSubject = sub;
        runtime.activeChapterMeta = null;
        showNotesSubView("units");
        renderSubjectUnits(sub);
      });
    });
  }

  function renderSubjectUnits(sub) {
    var titleEl = $("tvUnitsTitle");
    var cont = $("notesUnitsContainer");
    if (!cont || !sub) return;
    var doneMap = getCompletedMap();

    if (sub._isUnifiedScience) {
      if (titleEl) titleEl.textContent = "Science · Class " + sub._cls + " " + sub._board;
      var sciHtml = "";
      (sub._parts || []).forEach(function (partSub) {
        var pInfo = parseSubjectInfo(partSub);
        var pChs = partSub.c || [];
        var pLabel = pInfo.base === "physics" ? "Physics" : pInfo.base === "chemistry" ? "Chemistry" : pInfo.base === "biology" ? "Biology" : (partSub.e || partSub.h);
        sciHtml += '<div class="unit-group"><div class="unit-heading">' + esc(pLabel + " (" + pChs.length + ")") + '</div><div class="row-list">';
        pChs.forEach(function (c) {
          sciHtml += renderChapterRow(partSub, c, doneMap).replace('data-ch-id="', 'data-part-sub-id="' + esc(partSub.i) + '" data-ch-id="');
        });
        sciHtml += '</div></div>';
      });
      cont.innerHTML = sciHtml || '<div class="empty-state">No chapters indexed for Science.</div>';
      cont.querySelectorAll("[data-ch-id]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var pSid = btn.getAttribute("data-part-sub-id");
          var targetSub = (pSid && runtime.subjectMap[pSid]) || sub;
          var cid = Number(btn.getAttribute("data-ch-id"));
          openChapterReader(targetSub, cid);
        });
      });
      return;
    }

    var info = parseSubjectInfo(sub);
    if (titleEl) titleEl.textContent = (sub.e || sub.h).replace(/\s*\(Class\s*\d+[^)]*\)\s*/ig, "") + " · Class " + info.cls + " " + info.board;
    var chapters = sub.c || [];
    var chById = {};
    chapters.forEach(function (c) { chById[c.i] = c; });

    var html = "";
    var units = Array.isArray(sub.r) && sub.r.length ? sub.r : null;

    if (units) {
      units.forEach(function (u) {
        var unitLabel = [u[1], u[3] || u[2], u[4]].filter(Boolean).join(" · ");
        var ids = Array.isArray(u[5]) ? u[5] : [];
        var items = ids.map(function (id) { return chById[id]; }).filter(Boolean);
        if (!items.length) return;
        html += '<div class="unit-group"><div class="unit-heading">' + esc(unitLabel) + '</div><div class="row-list">';
        items.forEach(function (c) { html += renderChapterRow(sub, c, doneMap); });
        html += '</div></div>';
      });
    } else {
      html += '<div class="unit-group"><div class="unit-heading">Chapters (' + chapters.length + ')</div><div class="row-list">';
      chapters.forEach(function (c) { html += renderChapterRow(sub, c, doneMap); });
      html += '</div></div>';
    }

    cont.innerHTML = html || '<div class="empty-state">No chapters indexed for this subject.</div>';
    cont.querySelectorAll("[data-ch-id]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var cid = Number(btn.getAttribute("data-ch-id"));
        openChapterReader(sub, cid);
      });
    });
  }

  function renderChapterRow(sub, c, doneMap) {
    var done = !!doneMap[sub.i + ":" + c.i];
    var localPath = resolveChapterRelPath(sub, c);
    var parts = [];
    if (c.h && c.h !== c.e) parts.push(c.h);
    if (c.m) parts.push(c.m);
    parts.push(localPath ? "Ready offline" : "Syllabus entry");
    return '<button type="button" class="list-row" data-ch-id="' + esc(c.i) + '">' +
      '<div class="ch-num' + (done ? " done" : "") + '">' + (done ? "✓" : esc(c.i)) + '</div>' +
      '<div class="card-main">' +
      '<div class="card-title">' + esc(c.e || c.h || ("Chapter " + c.i)) + '</div>' +
      '<div class="card-meta">' + esc(parts.join(" · ")) + '</div>' +
      '</div>' +
      '<span class="chevron">›</span></button>';
  }

  function openChapterByIds(subjectId, chapterId) {
    var sub = runtime.subjectMap[subjectId];
    if (!sub) {
      toast("Subject not found in index");
      return;
    }
    runtime.notesMode = "a4";
    $("btnModeA4").classList.add("active");
    $("btnModeEbooks").classList.remove("active");
    runtime.activeSubject = sub;
    switchTab("notes");
    openChapterReader(sub, Number(chapterId));
  }

  function openChapterReader(sub, chapterId) {
    var chMeta = (sub.c || []).find(function (c) { return Number(c.i) === Number(chapterId); });
    if (!chMeta) {
      toast("Chapter metadata unavailable");
      return;
    }
    runtime.activeSubject = sub;
    runtime.activeChapterMeta = chMeta;
    runtime.activeChapterData = null;
    runtime.readerSearch = "";
    $("inputReaderSearch").value = "";
    $("readerSearchBar").hidden = true;
    showNotesSubView("reader");

    $("tvReaderTitle").textContent = "Ch " + chMeta.i + " · " + (chMeta.e || chMeta.h);
    updateReaderActionButtons();

    var paper = $("readerPaper");
    var relPath = resolveChapterRelPath(sub, chMeta);
    if (!relPath) {
      var info = parseSubjectInfo(sub);
      var eb = runtime.ebooks[sub.i];
      var ebCh = eb && Array.isArray(eb.chapters)
        ? eb.chapters.find(function (x) { return Number(x.ch) === Number(chMeta.i); })
        : null;
      var pdfLinks = "";
      if (ebCh) {
        var uHi = safeHref(ebCh.urlHi);
        var uEn = safeHref(ebCh.urlEn);
        if (uHi || uEn) {
          pdfLinks = '<div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:16px;">' +
            (uHi ? '<a class="btn btn-primary" href="' + esc(uHi) + '" target="_blank" rel="noopener noreferrer">Open Hindi PDF</a>' : '') +
            (uEn ? '<a class="btn" href="' + esc(uEn) + '" target="_blank" rel="noopener noreferrer">Open English PDF</a>' : '') +
            '</div>';
        }
      }
      paper.className = "a4-paper";
      paper.innerHTML = '<div class="empty-state">' +
        '<h3 style="margin:0 0 8px;color:var(--ink);">' + esc(chMeta.e || chMeta.h) + '</h3>' +
        '<p style="margin:0;">Class ' + esc(info.cls) + ' · ' + esc(info.board) + ' · ' + esc(chMeta.m || "Syllabus chapter") + '</p>' +
        '<p style="margin:10px 0 0;">This chapter\'s full A4 JSON note is not bundled in the local browser snapshot.</p>' +
        pdfLinks +
        '</div>';
      return;
    }

    paper.innerHTML = '<div class="empty-state">Loading chapter notes...</div>';
    fetch("./notes_data/" + relPath)
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (data) {
        runtime.activeChapterData = data;
        renderChapterPaper();
      })
      .catch(function (err) {
        recordDiagLog("WARN", "Chapter fetch failed: " + relPath + " (" + err.message + ")");
        paper.innerHTML = '<div class="empty-state">Unable to load chapter file (' + esc(relPath) + ').</div>';
      });
  }

  function updateReaderActionButtons() {
    if (!runtime.activeSubject || !runtime.activeChapterMeta) return;
    var sid = runtime.activeSubject.i;
    var cid = Number(runtime.activeChapterMeta.i);
    var isBm = getBookmarksList().some(function (b) { return b.subjectId === sid && Number(b.chapterId) === cid; });
    var isDone = !!getCompletedMap()[sid + ":" + cid];
    $("btnReaderBookmark").textContent = isBm ? "Bookmarked" : "Bookmark";
    $("btnReaderBookmark").classList.toggle("btn-primary", isBm);
    $("btnReaderComplete").textContent = isDone ? "Completed" : "Mark Done";
    $("btnReaderFontStyle").textContent = runtime.readerKalam ? "Kalam" : "Textbook";
    $("btnReaderLang").textContent = runtime.readerLang === "en" ? "EN" : "HI";
    var phpLink = $("linkReaderPhp");
    if (phpLink) {
      var clsNum = String(state.classLevel || "10th").replace(/\D/g, "") || "10";
      var cleanSub = String(sid || "science").replace(/\d+$/, "");
      phpLink.href = "/notes?class=class" + encodeURIComponent(clsNum) + "&subject=" + encodeURIComponent(cleanSub) + "&chapter=" + encodeURIComponent(cid);
    }
  }

  function highlightIfMatch(text, query) {
    var safe = esc(text);
    if (!query) return safe;
    var qEsc = esc(query).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    try {
      return safe.replace(new RegExp("(" + qEsc + ")", "gi"), '<mark style="background:#FACC15;color:#050505;padding:0 2px;border-radius:3px;">$1</mark>');
    } catch (_e) {
      return safe;
    }
  }

  function renderChapterPaper() {
    var paper = $("readerPaper");
    var data = runtime.activeChapterData;
    var sub = runtime.activeSubject;
    if (!paper || !data || !sub) return;

    var info = parseSubjectInfo(sub);
    var isUrdu = info.base === "urdu";
    var isEn = runtime.readerLang === "en";
    var q = runtime.readerSearch.trim();

    paper.style.setProperty("--reader-font-size", runtime.readerFontSize + "px");
    var classes = ["a4-paper"];
    if (runtime.readerKalam) classes.push("kalam");
    if (runtime.readerCols === 2) classes.push("cols-2");
    if (runtime.readerCols === 3) classes.push("cols-3");
    if (runtime.readerInkBw) classes.push("ink-bw");
    if (runtime.readerHideAnswers) classes.push("hide-answers");
    if (isUrdu && !isEn) classes.push("urdu-rtl");
    paper.className = classes.join(" ");

    var title = (isEn ? data.titleEnglish : data.titleHindi) || data.titleHindi || data.titleEnglish || "Chapter";
    var unitLbl = (isEn ? data.unitLabelEn : data.unitLabel) || data.unitLabel || "";
    var overview = (isEn ? data.overviewEn : data.overview) || data.overview || data.overviewEn || "";
    var html = '<h1 class="reader-title">' + highlightIfMatch(title, q) + '</h1>';
    html += '<div class="reader-meta">' + esc([unitLbl, data.bsebMarksRange, sub.e, "Class " + info.cls].filter(Boolean).join(" · ")) + '</div>';
    if (overview) {
      html += '<p style="margin:0 0 12px;">' + highlightIfMatch(overview, q) + '</p>';
    }

    var groups = (isEn && Array.isArray(data.keyPointGroupsEn) && data.keyPointGroupsEn.length)
      ? data.keyPointGroupsEn
      : (Array.isArray(data.keyPointGroups) ? data.keyPointGroups : []);
    if (groups.length) {
      html += '<section class="reader-section"><h3>' + (isEn ? "Key Revision Points" : "मुख्य बिंदु") + '</h3>';
      groups.forEach(function (g) {
        if (g.heading) html += '<div style="font-weight:700;margin:10px 0 4px;">' + highlightIfMatch(g.heading, q) + '</div>';
        if (Array.isArray(g.points)) {
          html += '<ul>' + g.points.map(function (pt) { return '<li>' + highlightIfMatch(pt, q) + '</li>'; }).join("") + '</ul>';
        }
      });
      html += '</section>';
    }

    var defs = Array.isArray(data.definitions) ? data.definitions : [];
    if (defs.length) {
      html += '<section class="reader-section"><h3>' + (isEn ? "Important Definitions" : "महत्वपूर्ण परिभाषाएँ") + '</h3>';
      defs.forEach(function (d) {
        var defText = (isEn && d.definitionEn) ? d.definitionEn : (d.definition || d.definitionEn || "");
        html += '<div class="qa-item"><div class="qa-q">' + highlightIfMatch(d.term || "", q) + '</div>' +
          '<div class="qa-a">' + highlightIfMatch(defText, q) + '</div></div>';
      });
      html += '</section>';
    }

    function renderTable(tbl) {
      if (!tbl || !Array.isArray(tbl.headers) || !Array.isArray(tbl.rows)) return "";
      var out = '<section class="reader-section">';
      if (tbl.title) out += '<h3>' + highlightIfMatch(tbl.title, q) + '</h3>';
      out += '<div style="overflow-x:auto;"><table class="reader-table"><thead><tr>' +
        tbl.headers.map(function (h) { return '<th>' + highlightIfMatch(h, q) + '</th>'; }).join("") +
        '</tr></thead><tbody>' +
        tbl.rows.map(function (row) {
          return '<tr>' + (Array.isArray(row) ? row : []).map(function (cell) {
            return '<td>' + highlightIfMatch(cell, q) + '</td>';
          }).join("") + '</tr>';
        }).join("") +
        '</tbody></table></div></section>';
      return out;
    }
    html += renderTable((isEn && data.tableEn) ? data.tableEn : data.table);
    html += renderTable((isEn && data.secondaryTableEn) ? data.secondaryTableEn : data.secondaryTable);

    var facts = (isEn && Array.isArray(data.importantFactsEn) && data.importantFactsEn.length)
      ? data.importantFactsEn
      : (Array.isArray(data.importantFacts) ? data.importantFacts : []);
    if (facts.length) {
      html += '<section class="reader-section"><h3>' + (isEn ? "Important Exam Facts" : "परीक्षा उपयोगी तथ्य") + '</h3><ul>' +
        facts.map(function (f) { return '<li>' + highlightIfMatch(f, q) + '</li>'; }).join("") + '</ul></section>';
    }

    if (data.diagram && data.diagram.svgMarkup) {
      var cleanSvg = sanitizeSvg(data.diagram.svgMarkup);
      if (cleanSvg) {
        html += '<section class="reader-section"><h3>' + esc(data.diagram.title || "Diagram") + '</h3>' +
          '<div class="reader-svg-box">' + cleanSvg + '</div>' +
          (data.diagram.caption ? '<div class="reader-meta">' + esc(data.diagram.caption) + '</div>' : '') +
          '</section>';
      }
    }

    var mcqs = Array.isArray(data.mcqs) ? data.mcqs : [];
    if (mcqs.length) {
      html += '<section class="reader-section"><h3>' + (isEn ? "Objective MCQs" : "वस्तुनिष्ठ प्रश्न (MCQ)") + ' (' + mcqs.length + ')</h3>';
      mcqs.forEach(function (m, idx) {
        var qt = (isEn && m.questionEn) ? m.questionEn : (m.question || m.questionEn || "");
        var opts = (isEn && Array.isArray(m.optionsEn) && m.optionsEn.length) ? m.optionsEn : (m.options || []);
        var exp = (isEn && m.explanationEn) ? m.explanationEn : (m.explanation || m.explanationEn || "");
        var ansText = typeof m.correctIndex === "number" && opts[m.correctIndex] ? opts[m.correctIndex] : "";
        html += '<div class="qa-item"><div class="qa-q">' + (idx + 1) + '. ' + highlightIfMatch(qt, q) +
          (m.year ? ' <span class="reader-meta">(' + esc(m.year) + ')</span>' : '') + '</div>' +
          (opts.length ? '<ol type="A" style="margin:4px 0 6px;padding-left:22px;">' +
            opts.map(function (o) { return '<li>' + highlightIfMatch(o, q) + '</li>'; }).join("") + '</ol>' : '') +
          '<div class="qa-a answer-text"><strong>Ans:</strong> ' + highlightIfMatch(ansText, q) +
          (exp ? ' — ' + highlightIfMatch(exp, q) : '') + '</div></div>';
      });
      html += '</section>';
    }

    function renderSubjective(arr, heading) {
      if (!Array.isArray(arr) || !arr.length) return "";
      var out = '<section class="reader-section"><h3>' + heading + ' (' + arr.length + ')</h3>';
      arr.forEach(function (item, idx) {
        var qt = (isEn && item.questionEn) ? item.questionEn : (item.question || item.questionEn || "");
        var pts = (isEn && Array.isArray(item.answerPointsEn) && item.answerPointsEn.length)
          ? item.answerPointsEn
          : (Array.isArray(item.answerPoints) ? item.answerPoints : []);
        out += '<div class="qa-item"><div class="qa-q">' + (idx + 1) + '. ' + highlightIfMatch(qt, q) +
          (item.year ? ' <span class="reader-meta">(' + esc(item.year) + ')</span>' : '') + '</div>' +
          (pts.length ? '<ul class="answer-text">' + pts.map(function (p) { return '<li>' + highlightIfMatch(p, q) + '</li>'; }).join("") + '</ul>' : '') +
          '</div>';
      });
      return out + '</section>';
    }
    html += renderSubjective(data.shortQuestions, isEn ? "Short Answer Questions (2M)" : "लघु उत्तरीय प्रश्न (2 अंक)");
    html += renderSubjective(data.longQuestions, isEn ? "Long Answer Questions (5M)" : "दीर्घ उत्तरीय प्रश्न (5 अंक)");

    if (data.expected2027 && Array.isArray(data.expected2027.mcqs) && data.expected2027.mcqs.length) {
      html += '<section class="reader-section"><h3>' + (isEn ? "Expected 2027 MCQs" : "संभावित 2027 वस्तुनिष्ठ प्रश्न") + '</h3>';
      data.expected2027.mcqs.forEach(function (m, idx) {
        var qt = (isEn && m.questionEn) ? m.questionEn : (m.question || "");
        var opts = (isEn && Array.isArray(m.optionsEn) && m.optionsEn.length) ? m.optionsEn : (m.options || []);
        var ans = typeof m.correctIndex === "number" && opts[m.correctIndex] ? opts[m.correctIndex] : "";
        html += '<div class="qa-item"><div class="qa-q">' + (idx + 1) + '. ' + highlightIfMatch(qt, q) + '</div>' +
          '<div class="qa-a answer-text"><strong>Ans:</strong> ' + highlightIfMatch(ans, q) + '</div></div>';
      });
      html += '</section>';
    }

    paper.innerHTML = html;
  }

  /* Print Studio Modal */
  function openPrintStudioModal() {
    var html = '' +
      '<div class="field"><label>Font Preset</label><div class="seg-row" style="width:100%;display:flex;">' +
      '<button type="button" class="seg-btn' + (runtime.readerFontSize <= 12 ? " active" : "") + '" data-ps-size="11.5" style="flex:1;">Pocket</button>' +
      '<button type="button" class="seg-btn' + (runtime.readerFontSize > 12 && runtime.readerFontSize <= 15 ? " active" : "") + '" data-ps-size="14" style="flex:1;">Exam</button>' +
      '<button type="button" class="seg-btn' + (runtime.readerFontSize > 15 ? " active" : "") + '" data-ps-size="17" style="flex:1;">Large</button>' +
      '</div></div>' +
      '<div class="field"><label>A4 Columns</label><div class="seg-row" style="width:100%;display:flex;">' +
      '<button type="button" class="seg-btn' + (runtime.readerCols === 1 ? " active" : "") + '" data-ps-col="1" style="flex:1;">1 Column</button>' +
      '<button type="button" class="seg-btn' + (runtime.readerCols === 2 ? " active" : "") + '" data-ps-col="2" style="flex:1;">2 Columns</button>' +
      '<button type="button" class="seg-btn' + (runtime.readerCols === 3 ? " active" : "") + '" data-ps-col="3" style="flex:1;">3 Columns</button>' +
      '</div></div>' +
      '<div class="settings-card" style="margin-bottom:14px;">' +
      '<label class="setting-row"><div class="drawer-row-main"><div class="drawer-row-title">Pure B&amp;W Print Mode</div><div class="drawer-row-sub">High contrast ink-saving paper output</div></div>' +
      '<span class="toggle"><input type="checkbox" id="psInkBw"' + (runtime.readerInkBw ? " checked" : "") + ' /><span class="toggle-track"></span></span></label>' +
      '<label class="setting-row"><div class="drawer-row-main"><div class="drawer-row-title">Hide Answers (Worksheet Mode)</div><div class="drawer-row-sub">Mask answers for self-testing prints</div></div>' +
      '<span class="toggle"><input type="checkbox" id="psHideAns"' + (runtime.readerHideAnswers ? " checked" : "") + ' /><span class="toggle-track"></span></span></label>' +
      '</div>' +
      '<button type="button" class="btn btn-primary" id="btnPsPrint" style="width:100%;">Print / Save as PDF</button>';

    openModal("A4 Print Studio", html, function (body) {
      body.querySelectorAll("[data-ps-size]").forEach(function (b) {
        b.addEventListener("click", function () {
          runtime.readerFontSize = Number(b.getAttribute("data-ps-size")) || 14;
          body.querySelectorAll("[data-ps-size]").forEach(function (x) { x.classList.toggle("active", x === b); });
          renderChapterPaper();
        });
      });
      body.querySelectorAll("[data-ps-col]").forEach(function (b) {
        b.addEventListener("click", function () {
          runtime.readerCols = Number(b.getAttribute("data-ps-col")) || 1;
          body.querySelectorAll("[data-ps-col]").forEach(function (x) { x.classList.toggle("active", x === b); });
          renderChapterPaper();
        });
      });
      body.querySelector("#psInkBw").addEventListener("change", function (e) {
        runtime.readerInkBw = e.target.checked;
        renderChapterPaper();
      });
      body.querySelector("#psHideAns").addEventListener("change", function (e) {
        runtime.readerHideAnswers = e.target.checked;
        renderChapterPaper();
      });
      body.querySelector("#btnPsPrint").addEventListener("click", function () {
        if (!runtime.activeChapterData) {
          toast("Open a readable chapter first to print");
          return;
        }
        closeModal();
        setTimeout(function () { window.print(); }, 180);
      });
    });
  }

  /* Custom Study Chapter Picker */
  function openCustomStudyPicker(sub) {
    if (!sub) return;
    var chapters = sub.c || [];
    var html = '<p class="page-sub" style="margin-top:0;">Pick a chapter from ' + esc(sub.e || sub.h) + ' to jump directly into the A4 Reader.</p>' +
      '<div class="row-list">' +
      chapters.map(function (c) {
        var ready = !!resolveChapterRelPath(sub, c);
        return '<button type="button" class="list-row" data-pick-ch="' + esc(c.i) + '">' +
          '<div class="ch-num">' + esc(c.i) + '</div>' +
          '<div class="card-main"><div class="card-title">' + esc(c.e || c.h) + '</div>' +
          '<div class="card-meta">' + (ready ? "Readable offline" : "Syllabus only") + '</div></div>' +
          '<span class="chevron">›</span></button>';
      }).join("") + '</div>';
    openModal("Custom Study Picker", html, function (body) {
      body.querySelectorAll("[data-pick-ch]").forEach(function (b) {
        b.addEventListener("click", function () {
          var cid = Number(b.getAttribute("data-pick-ch"));
          closeModal();
          openChapterReader(sub, cid);
        });
      });
    });
  }

  /* NCERT / BSEB E-Books Views */
  function renderEbooksSubjects() {
    var grid = $("ebooksSubjectsGrid");
    if (!grid) return;
    var profileCls = String(state.classLevel || "10").replace(/\D/g, "") || "10";
    var profileBoard = /cbse/i.test(String(state.board || "")) ? "CBSE" : "BSEB";
    var q = runtime.ebooksSearch.trim().toLowerCase();

    var allIds = Object.keys(runtime.ebooks).filter(function (id) {
      var book = runtime.ebooks[id] || {};
      var info = parseSubjectInfo({ i: id });
      var titleClsMatch = String(book.bookTitleEn || "").match(/Class\s*(\d+)/i);
      var bookCls = titleClsMatch ? titleClsMatch[1] : info.cls;
      if (bookCls !== profileCls) return false;
      if (q) {
        var hay = (id + " " + (book.bookTitleEn || "") + " " + (book.bookTitleHi || "")).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
    // Prefer matching board when class has separate BSEB/CBSE books (Classes 11–12)
    var boardIds = allIds.filter(function (id) {
      var info = parseSubjectInfo({ i: id });
      return info.board === profileBoard;
    });
    var keys = boardIds.length ? boardIds : allIds;

    if (!keys.length) {
      grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1;">No e-books found for Class ' + esc(profileCls) + ' ' + esc(profileBoard) + '.</div>';
      return;
    }

    grid.innerHTML = keys.map(function (id) {
      var book = runtime.ebooks[id];
      var sub = runtime.subjectMap[id];
      var count = Array.isArray(book.chapters) ? book.chapters.length : 0;
      var shortCode = String((sub && sub.s) || id.slice(0, 3)).replace(/\d+$/g, "").slice(0, 4).toUpperCase();
      return '<button type="button" class="list-card" data-eb-id="' + esc(id) + '">' +
        '<div class="sub-code">' + esc(shortCode) + '</div>' +
        '<div class="card-main">' +
        '<div class="card-title">' + esc(book.bookTitleEn || book.bookTitleHi || id) + '</div>' +
        '<div class="card-meta">' + esc(count + " official chapters · Class " + profileCls + " " + profileBoard) + '</div>' +
        '</div><span class="chevron">›</span></button>';
    }).join("");

    grid.querySelectorAll("[data-eb-id]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        runtime.activeEbookId = btn.getAttribute("data-eb-id");
        showNotesSubView("ebooksSub");
        renderEbookSubpage(runtime.activeEbookId);
      });
    });
  }

  function renderEbookSubpage(id) {
    var book = runtime.ebooks[id];
    var cont = $("ebooksChaptersContainer");
    if (!book || !cont) return;
    $("tvEbooksSubTitle").textContent = book.bookTitleEn || book.bookTitleHi || id;
    var chapters = Array.isArray(book.chapters) ? book.chapters : [];
    cont.innerHTML = '<div class="row-list">' + chapters.map(function (c) {
      var uHi = safeHref(c.urlHi);
      var uEn = safeHref(c.urlEn);
      return '<div class="list-row" style="cursor:default;flex-wrap:wrap;">' +
        '<div class="ch-num">' + esc(c.ch) + '</div>' +
        '<div class="card-main">' +
        '<div class="card-title">' + esc(c.titleEn || c.titleHi) + '</div>' +
        '<div class="card-meta">' + esc([c.titleHi, c.bsebRationalized ? "BSEB Rationalized" : "Full Chapter"].filter(Boolean).join(" · ")) + '</div>' +
        '</div>' +
        '<div style="display:flex;gap:6px;flex-shrink:0;">' +
        (uHi ? '<a class="btn btn-sm btn-primary" href="' + esc(uHi) + '" target="_blank" rel="noopener noreferrer">HI PDF</a>' : '') +
        (uEn ? '<a class="btn btn-sm" href="' + esc(uEn) + '" target="_blank" rel="noopener noreferrer">EN PDF</a>' : '') +
        '</div></div>';
    }).join("") + '</div>';
  }

  /* Community Tab (connected to live PHP /api/v1/community/* SQLite backend) */
  function phpHeaders(isJson) {
    var h = { "X-Requested-With": "XMLHttpRequest" };
    if (isJson) h["Content-Type"] = "application/json";
    if (state.auth && state.auth.csrfToken) h["X-CSRF-Token"] = state.auth.csrfToken;
    return h;
  }

  function ensureSignedIn(actionLabel) {
    if (state.auth && state.auth.signedIn) return true;
    toast("Sign in to " + (actionLabel || "continue"));
    openAuthModal();
    return false;
  }

  function loadCommunity() {
    try {
      var raw = localStorage.getItem(COMM_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") return parsed;
      }
    } catch (_e) {}
    return {};
  }
  function saveCommunity(data) {
    try { localStorage.setItem(COMM_KEY, JSON.stringify(data)); } catch (_e) {}
  }

  function readLocalChannelMsgs(channelKey) {
    try {
      var map = JSON.parse(localStorage.getItem("bseb_comm_subject_channels_v1") || "{}");
      return Array.isArray(map[channelKey]) ? map[channelKey] : [];
    } catch (_e) { return []; }
  }
  function saveLocalChannelMsgs(channelKey, list) {
    try {
      var map = JSON.parse(localStorage.getItem("bseb_comm_subject_channels_v1") || "{}");
      map[channelKey] = list;
      localStorage.setItem("bseb_comm_subject_channels_v1", JSON.stringify(map));
    } catch (_e) {}
  }
  function buildSubjectCommunityChannels(apiGroups) {
    var profileCls = String(state.classLevel || "10").replace(/\D/g, "") || "10";
    var profileBoard = /cbse/i.test(String(state.board || "")) ? "CBSE" : "BSEB";
    var clsKey = "class" + profileCls;
    var clsAll = (runtime.subjects || []).filter(function (s) { return parseSubjectInfo(s).cls === profileCls; });
    var boardMatches = clsAll.filter(function (s) { return parseSubjectInfo(s).board === profileBoard; });
    var pool = boardMatches.length ? boardMatches.slice() : clsAll.slice();
    if (profileBoard === "CBSE" && profileCls === "11" && boardMatches.length > 0 && boardMatches.length < clsAll.length) {
      var cbseBases = {};
      boardMatches.forEach(function (s) { cbseBases[parseSubjectInfo(s).base] = true; });
      clsAll.forEach(function (s) { if (!cbseBases[parseSubjectInfo(s).base]) pool.push(s); });
    }
    var seenBase = {};
    var channels = [];
    if (Number(profileCls) <= 10) {
      var hasSci = pool.some(function (s) {
        var b = parseSubjectInfo(s).base;
        return b === "physics" || b === "chemistry" || b === "biology" || b === "science";
      });
      if (hasSci) {
        seenBase.science = true;
        seenBase.physics = true;
        seenBase.chemistry = true;
        seenBase.biology = true;
        var sciKey = "subj_" + clsKey + "_" + profileBoard.toLowerCase() + "_science";
        var sciApi = (apiGroups || []).find(function (g) {
          return String(g.classId || "").toLowerCase() === clsKey && /science/i.test(String(g.subjectId || g.name || ""));
        });
        channels.push(sciApi ? Object.assign({}, sciApi, { name: "Science", description: "Class " + profileCls + " " + profileBoard + " · Physics, Chemistry & Biology doubts", _subjBadge: "SCI", _isSubjectChannel: true }) : {
          id: sciKey,
          name: "Science",
          description: "Class " + profileCls + " " + profileBoard + " · Physics, Chemistry & Biology doubts",
          classId: clsKey,
          subjectId: "science",
          _subjBadge: "SCI",
          _isSubjectChannel: true,
          _isLocalChannel: true,
          messageCount: readLocalChannelMsgs(sciKey).length
        });
      }
    }
    pool.forEach(function (s) {
      var info = parseSubjectInfo(s);
      if (seenBase[info.base]) return;
      if (Number(profileCls) <= 10 && info.base === "science") return;
      seenBase[info.base] = true;
      var cleanTitle = String(s.e || s.h || info.base).replace(/\s*\(Class\s*\d+[^)]*\)\s*/ig, "").trim();
      var shortCode = String(s.s || info.base.slice(0, 3)).replace(/\d+$/g, "").slice(0, 4).toUpperCase();
      var chKey = "subj_" + clsKey + "_" + profileBoard.toLowerCase() + "_" + info.base;
      var apiMatch = (apiGroups || []).find(function (g) {
        return String(g.classId || "").toLowerCase() === clsKey && String(g.subjectId || "").toLowerCase() === info.base;
      });
      channels.push(apiMatch ? Object.assign({}, apiMatch, { _subjBadge: shortCode, _isSubjectChannel: true }) : {
        id: chKey,
        name: cleanTitle,
        description: "Class " + profileCls + " " + profileBoard + " · " + cleanTitle + " doubts & notes",
        classId: clsKey,
        subjectId: info.base,
        _subjBadge: shortCode,
        _isSubjectChannel: true,
        _isLocalChannel: true,
        messageCount: readLocalChannelMsgs(chKey).length
      });
    });
    return { cls: profileCls, board: profileBoard, channels: channels };
  }

  function checkClientTextSafety(text) {
    var raw = String(text || "").toLowerCase();
    if (/(?:(?:\+?91[\s\-]?)?[6-9]\d{9})\b/.test(raw)) {
      return "Privacy rule: phone numbers are not allowed in anonymous chat.";
    }
    if (/(chat\.whatsapp\.com|wa\.me\/|t\.me\/|telegram\.me\/|bit\.ly\/|tinyurl\.com\/)/i.test(raw)) {
      return "External invite or shortened spam links are blocked.";
    }
    var norm = raw.replace(/0/g, "o").replace(/1/g, "i").replace(/3/g, "e").replace(/4/g, "a").replace(/@/g, "a").replace(/\$/g, "s").replace(/!/g, "i")
      .replace(/[^a-z\u0900-\u097F\s]/g, "");
    var compact = norm.replace(/\s+/g, "");
    var blockedEn = ["fuck","bitch","asshole","bastard","slut","whore","porn","nude","nudity","sexchat","madarchod","bhenchod","behenchod","chutiya","bhosdike","harami","kamina","gandu","randi","lauda","lund"];
    for (var i = 0; i < blockedEn.length; i++) {
      var w = blockedEn[i];
      if (new RegExp("\\b" + w + "\\w*\\b").test(norm) || (w.length >= 5 && compact.indexOf(w) >= 0)) {
        return "Blocked by safety filter: inappropriate language is not allowed.";
      }
    }
    var blockedHi = ["मादरचोद","बहनचोद","चूतिया","भोसड़ी","रंडी","गांडू","हरामी","कमीना"];
    for (var j = 0; j < blockedHi.length; j++) {
      if (raw.indexOf(blockedHi[j]) >= 0) {
        return "Blocked by safety filter: inappropriate language is not allowed.";
      }
    }
    return null;
  }

  function openCommLightbox(url) {
    if (!url) return;
    var old = document.getElementById("commLightbox");
    if (old) old.remove();
    var ov = document.createElement("div");
    ov.id = "commLightbox";
    ov.className = "comm-lightbox";
    var im = document.createElement("img");
    im.src = url;
    im.alt = "Doubt attachment";
    ov.appendChild(im);
    ov.addEventListener("click", function () { ov.remove(); });
    document.body.appendChild(ov);
  }

  function getCommConfig() {
    var def = {
      allowImages: true,
      maxPhotosPerDay: 5,
      msgTimerHours: 24,
      cooldownSec: 5,
      editWindowMin: 15,
      maxReportHide: 2,
      skinFilterEnabled: true,
      allowEditDelete: true,
      readOnlyMode: false
    };
    try {
      var saved = JSON.parse(localStorage.getItem("abhyasos.communityConfig.v1") || "{}");
      return Object.assign({}, def, saved && typeof saved === "object" ? saved : {});
    } catch (_e) { return def; }
  }
  function getTodayKey() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function getPhotoQuotaUsed() {
    try {
      var q = JSON.parse(localStorage.getItem("abhyasos.commPhotoQuota.v1") || "{}");
      return q.date === getTodayKey() ? Number(q.count || 0) : 0;
    } catch (_e) { return 0; }
  }
  function consumePhotoQuota() {
    try {
      var used = getPhotoQuotaUsed();
      localStorage.setItem("abhyasos.commPhotoQuota.v1", JSON.stringify({ date: getTodayKey(), count: used + 1 }));
    } catch (_e) {}
  }
  function formatRelTime(iso) {
    var ts = Date.parse(String(iso || ""));
    if (!Number.isFinite(ts)) return "";
    var diff = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diff < 60) return "just now";
    if (diff < 3600) return Math.floor(diff / 60) + "m ago";
    if (diff < 86400) return Math.floor(diff / 3600) + "h ago";
    return Math.floor(diff / 86400) + "d ago";
  }
  function formatExpiryLeft(expiresAt) {
    if (!expiresAt) return "";
    var ms = Number(expiresAt) - Date.now();
    if (ms <= 0) return "";
    var min = Math.floor(ms / 60000);
    if (min < 60) return min + "m left";
    var hr = Math.floor(min / 60);
    if (hr < 48) return hr + "h left";
    return Math.floor(hr / 24) + "d left";
  }
  function updateCommAttachBadge() {
    var btn = $("btnCommAttachImg");
    var cfg = getCommConfig();
    if (!btn) return;
    if (!cfg.allowImages || Number(cfg.maxPhotosPerDay) === 0 || cfg.readOnlyMode) {
      btn.hidden = true;
      return;
    }
    btn.hidden = false;
    var left = Math.max(0, Number(cfg.maxPhotosPerDay || 5) - getPhotoQuotaUsed());
    var badge = btn.querySelector(".comm-quota-tag");
    if (!badge) {
      badge = document.createElement("span");
      badge.className = "comm-quota-tag";
      btn.appendChild(badge);
    }
    badge.textContent = String(left);
    badge.style.background = left > 0 ? "#10b981" : "#ef4444";
    badge.style.color = left > 0 ? "#052e1e" : "#fff";
    btn.title = "Attach photo (" + left + "/" + cfg.maxPhotosPerDay + " left today)";
  }

  function inspectAndCompressImage(file) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\/(jpeg|png|webp)$/i.test(file.type || "")) {
        return reject(new Error("Only JPG, PNG, or WebP images are allowed."));
      }
      if (file.size > 5 * 1024 * 1024) {
        return reject(new Error("Image must be under 5 MB."));
      }
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        // 1. Compress into <= 1200px JPEG for fast upload & local preview
        var maxDim = 1200;
        var w = img.naturalWidth || img.width || 600;
        var h = img.naturalHeight || img.height || 600;
        var scale = Math.min(1, maxDim / Math.max(w, h));
        var cw = Math.max(1, Math.round(w * scale));
        var ch = Math.max(1, Math.round(h * scale));
        var c = document.createElement("canvas");
        c.width = cw;
        c.height = ch;
        var ctx2 = c.getContext("2d");
        ctx2.drawImage(img, 0, 0, cw, ch);

        // 2. Fast YCbCr skin-tone heuristic on 160x160 sample (catches likely nudity / close-up face/body)
        var sw = 160, sh = 160;
        var sc = document.createElement("canvas");
        sc.width = sw; sc.height = sh;
        var sctx = sc.getContext("2d");
        sctx.drawImage(img, 0, 0, sw, sh);
        var data = sctx.getImageData(0, 0, sw, sh).data;
        var skinAll = 0, totalAll = sw * sh, skinCenter = 0, totalCenter = 0;
        for (var y = 0; y < sh; y++) {
          for (var x = 0; x < sw; x++) {
            var idx = (y * sw + x) * 4;
            var r = data[idx], g = data[idx + 1], b = data[idx + 2];
            var cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
            var cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
            var lum = 0.299 * r + 0.587 * g + 0.114 * b;
            var isSkin = lum > 55 && lum < 235 && cb >= 77 && cb <= 127 && cr >= 133 && cr <= 173 && r > g && r > b;
            if (isSkin) skinAll++;
            if (x >= 32 && x < 128 && y >= 32 && y < 128) {
              totalCenter++;
              if (isSkin) skinCenter++;
            }
          }
        }
        var skinRatio = skinAll / totalAll;
        var centerRatio = skinCenter / Math.max(1, totalCenter);
        var cfgNow = getCommConfig();
        if (cfgNow.skinFilterEnabled !== false && (skinRatio > 0.34 || centerRatio > 0.46)) {
          return reject(new Error("Image blocked: only textbook/notebook/diagram photos allowed (no selfies or body photos)."));
        }

        // 3. Native FaceDetector API check (when supported by Android Chrome / WebView)
        var finishOk = function () {
          var dataUrl = c.toDataURL("image/jpeg", 0.80);
          c.toBlob(function (blob) {
            resolve({ dataUrl: dataUrl, blob: blob || file, skinPct: Math.round(skinRatio * 100), name: file.name || "doubt.jpg" });
          }, "image/jpeg", 0.80);
        };
        if (cfgNow.skinFilterEnabled !== false && typeof window.FaceDetector === "function") {
          try {
            var fd = new window.FaceDetector({ fastMode: true, maxDetectedFaces: 2 });
            fd.detect(sc).then(function (faces) {
              if (faces && faces.length > 0) {
                return reject(new Error("Face detected! For student privacy, selfies/faces are blocked. Upload only question/notes images."));
              }
              finishOk();
            }).catch(finishOk);
            return;
          } catch (_e) {}
        }
        finishOk();
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error("Could not read this image file."));
      };
      img.src = url;
    });
  }

  function clearPendingCommImage() {
    runtime.pendingCommImage = null;
    var bar = $("commImgPreviewBar");
    var inp = $("commImageInput");
    var im = $("commImgPreviewEl");
    if (bar) bar.hidden = true;
    if (inp) inp.value = "";
    if (im) im.removeAttribute("src");
  }

  function bindCommImages(root) {
    root.querySelectorAll(".comm-msg-img").forEach(function (im) {
      im.addEventListener("click", function () { openCommLightbox(im.getAttribute("src")); });
    });
  }

  function renderCommunity() {
    var cont = $("communityContainer");
    var back = $("btnCommBack");
    var scopeBar = $("commScopeBar");
    var composer = $("commComposer");
    var newRoomBtn = $("btnCommNewRoom");
    var titleEl = $("tvCommTitle");
    var subBar = $("communitySubBar");
    if (!cont) return;
    if (newRoomBtn) newRoomBtn.hidden = true;

    if (!runtime.activeCommGroup) {
      document.documentElement.removeAttribute("data-comm-chat");
      clearPendingCommImage();
      if (subBar) subBar.hidden = true;
      back.hidden = true;
      scopeBar.hidden = true;
      composer.hidden = true;
      titleEl.textContent = "Community";

      var paintList = function (apiGroups) {
        var built = buildSubjectCommunityChannels(apiGroups || []);
        var cardHtml = function (g) {
          var badge = g._subjBadge || String(g.tier || g.classId || "ROOM").toUpperCase();
          var meta = (g.description || g.classId || "") + " · " + (g.messageCount || 0) + " posts";
          return '<button type="button" class="list-card" data-grp-id="' + esc(g.id) + '">' +
            '<div class="sub-code">' + esc(badge.slice(0, 5)) + '</div>' +
            '<div class="card-main">' +
            '<div class="card-title">' + esc(g.name) + '</div>' +
            '<div class="card-meta">' + esc(meta) + '</div>' +
            '</div><span class="chevron">›</span></button>';
        };

        var allChannels = built.channels;
        cont.innerHTML = '<div class="unit-group"><div class="unit-heading">Subject Channels · Class ' + esc(built.cls) + ' ' + esc(built.board) + '</div>' +
          '<div class="cards-grid">' + allChannels.map(cardHtml).join("") + '</div></div>';
        cont.querySelectorAll("[data-grp-id]").forEach(function (b) {
          b.addEventListener("click", function () {
            var gid = b.getAttribute("data-grp-id");
            runtime.activeCommGroup = allChannels.find(function (x) { return String(x.id) === String(gid); }) || null;
            runtime.activeReplyParentId = null;
            renderCommunity();
          });
        });
      };

      // Render subject channels immediately (zero flash), then enrich with live API rooms
      paintList(runtime.commApiGroups || []);
      fetch("/api/v1/community/groups", { credentials: "same-origin" })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (data) {
          var apiGroups = data && Array.isArray(data.groups) ? data.groups : [];
          runtime.commApiGroups = apiGroups;
          if (!runtime.activeCommGroup) paintList(apiGroups);
        })
        .catch(function () {});
      return;
    }

    document.documentElement.setAttribute("data-comm-chat", "1");
    if (subBar) subBar.hidden = false;
    back.hidden = false;
    scopeBar.hidden = !!runtime.activeCommGroup._isLocalChannel;
    composer.hidden = false;
    var gActive = runtime.activeCommGroup;
    titleEl.textContent = gActive.name || gActive.title || "Channel";
    scopeBar.querySelectorAll("[data-scope]").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-scope") === runtime.commScope);
    });
    $("commInput").placeholder = runtime.activeReplyParentId
      ? "Write a reply in this thread..."
      : "Ask a doubt in " + (gActive.name || "channel") + "...";

    if (gActive._isLocalChannel) {
      var cfg = getCommConfig();
      updateCommAttachBadge();
      var inpEl = $("commInput");
      var sendBtn = composer.querySelector('button[type="submit"]');
      if (inpEl) inpEl.disabled = !!cfg.readOnlyMode;
      if (sendBtn) sendBtn.disabled = !!cfg.readOnlyMode;
      if (inpEl && cfg.readOnlyMode) inpEl.placeholder = "Chat is locked (read-only mode by admin)";

      // Auto-purge expired disappearing messages
      var rawList = readLocalChannelMsgs(gActive.id);
      var nowMs = Date.now();
      var keptList = rawList.filter(function (m) { return !m.expiresAt || Number(m.expiresAt) > nowMs; });
      if (keptList.length !== rawList.length) saveLocalChannelMsgs(gActive.id, keptList);

      var allLocal = keptList.filter(function (m) { return !m.hidden; });
      var topLocal = allLocal.filter(function (m) { return !m.parentId; });
      var quotaLeft = Math.max(0, Number(cfg.maxPhotosPerDay || 0) - getPhotoQuotaUsed());
      var statusStrip = '<div class="comm-status-strip">' +
        '<span>' + (cfg.msgTimerHours > 0 ? '⏳ Auto-delete: <strong>' + esc(cfg.msgTimerHours) + 'h</strong>' : '⏳ Timer: <strong>Off</strong>') + '</span>' +
        '<span>' + (cfg.allowImages && cfg.maxPhotosPerDay > 0 ? '📷 Photos left: <strong>' + quotaLeft + '/' + esc(cfg.maxPhotosPerDay) + '</strong>' : '📷 Photos: <strong>Off</strong>') + '</span>' +
        (cfg.cooldownSec > 0 ? '<span>⏱ Slow: <strong>' + esc(cfg.cooldownSec) + 's</strong></span>' : '') +
        (cfg.readOnlyMode ? '<span style="color:#fca5a5;">🔒 Read-Only</span>' : '') +
        '</div>';

      if (!topLocal.length) {
        cont.innerHTML = statusStrip + '<div class="empty-state">No doubts yet in <strong>' + esc(gActive.name) + '</strong>. Ask your first question or attach a notebook photo below!</div>';
        return;
      }
      var myAuthor = (state.auth && state.auth.signedIn && state.studentName) ? state.studentName : "Anonymous Student";
      runtime.commOpenThreads = runtime.commOpenThreads || {};
      var canEditNow = function (m) {
        if (!cfg.allowEditDelete || cfg.readOnlyMode) return false;
        if (m.author !== myAuthor && !m.isMine) return false;
        var winMin = Number(cfg.editWindowMin || 0);
        if (winMin <= 0) return true;
        var createdTs = Date.parse(String(m.createdAt || ""));
        return Number.isFinite(createdTs) && (Date.now() - createdTs) <= winMin * 60000;
      };
      var replyBanner = runtime.activeReplyParentId
        ? '<div class="comm-status-strip" style="border-color:#10b981;">' +
          '<span>↩ Replying in thread</span>' +
          '<button type="button" class="comm-act-btn" id="btnCancelReply">Cancel ✕</button></div>'
        : '';

      cont.innerHTML = statusStrip + replyBanner + '<div class="tg-stream">' + topLocal.map(function (m) {
        var rel = formatRelTime(m.createdAt);
        var exp = formatExpiryLeft(m.expiresAt);
        var isMine = !!(m.isMine || m.author === myAuthor);
        var reps = allLocal.filter(function (r) { return String(r.parentId) === String(m.id); });
        var threadOpen = !!runtime.commOpenThreads[String(m.id)];
        var isEditing = String(runtime.editingCommMsgId || "") === String(m.id);
        var likes = Number(m.likes || 0);
        var editable = canEditNow(m);
        return '<div class="tg-msg' + (isMine ? ' is-mine' : '') + '">' +
          '<div class="tg-bubble">' +
            (!isMine ? '<div class="tg-author">' + esc(m.author || "Anonymous") + '</div>' : '') +
            (m.imageUrl ? '<img class="comm-msg-img" src="' + esc(m.imageUrl) + '" alt="Doubt photo" loading="lazy" />' : '') +
            (isEditing
              ? '<div class="comm-inline-edit-wrap"><input type="text" id="commEditInput" value="' + esc(m.content || "") + '" maxlength="1000" />' +
                '<button type="button" class="tg-act is-active" id="btnCommSaveEdit" data-id="' + esc(m.id) + '">Save</button>' +
                '<button type="button" class="tg-act" id="btnCommCancelEdit">✕</button></div>'
              : '<div class="tg-text-row">' + (m.content ? '<span class="tg-text">' + esc(m.content) + '</span>' : '') +
                '<span class="tg-time">' + (m.edited ? 'edited · ' : '') + (exp ? '⏳ ' + esc(exp) + ' · ' : '') + esc(rel) + '</span></div>') +
          '</div>' +
          '<div class="tg-actions">' +
            '<button type="button" class="tg-act" data-lreply-id="' + esc(m.id) + '">↩' + (reps.length ? ' ' + reps.length : '') + '</button>' +
            (reps.length ? '<button type="button" class="tg-act" data-ltoggle-thread="' + esc(m.id) + '">' + (threadOpen ? 'Hide' : reps.length + ' replies') + '</button>' : '') +
            '<button type="button" class="tg-act' + (m.likedByMe ? ' is-active' : '') + '" data-llike-id="' + esc(m.id) + '">👍' + (likes ? ' ' + likes : '') + '</button>' +
            (m.content ? '<button type="button" class="tg-act" data-lcopy-txt="' + esc(m.content) + '">⧉</button>' : '') +
            (editable ? '<button type="button" class="tg-act" data-ledit-id="' + esc(m.id) + '">✎</button>' : '') +
            (editable ? '<button type="button" class="tg-act is-danger" data-ldel-id="' + esc(m.id) + '">🗑</button>' : '') +
            '<button type="button" class="tg-act is-danger" data-lreport-id="' + esc(m.id) + '">⚑</button>' +
          '</div>' +
          (reps.length && threadOpen ? '<div class="tg-replies">' + reps.map(function (rm) {
            var rEditable = canEditNow(rm);
            var rLikes = Number(rm.likes || 0);
            return '<div class="tg-reply-bub">' +
              '<div style="display:flex;justify-content:space-between;gap:6px;"><strong>' + esc(rm.author || "Student") + (rm.edited ? ' (edited)' : '') + '</strong>' +
              '<span class="tg-time">' + esc(formatRelTime(rm.createdAt)) + '</span></div>' +
              (rm.content ? '<div>' + esc(rm.content) + '</div>' : '') +
              (rm.imageUrl ? '<img class="comm-msg-img" src="' + esc(rm.imageUrl) + '" alt="Reply photo" loading="lazy" />' : '') +
              '<div class="tg-actions">' +
                '<button type="button" class="tg-act' + (rm.likedByMe ? ' is-active' : '') + '" data-llike-id="' + esc(rm.id) + '">👍' + (rLikes ? ' ' + rLikes : '') + '</button>' +
                (rEditable ? '<button type="button" class="tg-act is-danger" data-ldel-id="' + esc(rm.id) + '">🗑</button>' : '') +
                '<button type="button" class="tg-act is-danger" data-lreport-id="' + esc(rm.id) + '">⚑</button>' +
              '</div></div>';
          }).join("") + '</div>' : '') +
          '</div>';
      }).join("") + '</div>';
      bindCommImages(cont);
      var cnl = cont.querySelector("#btnCancelReply");
      if (cnl) cnl.addEventListener("click", function () { runtime.activeReplyParentId = null; renderCommunity(); });
      var cEdSave = cont.querySelector("#btnCommSaveEdit");
      if (cEdSave) {
        cEdSave.addEventListener("click", function () {
          var eid = cEdSave.getAttribute("data-id");
          var nTxt = (cont.querySelector("#commEditInput") ? cont.querySelector("#commEditInput").value : "").trim();
          if (!nTxt) return;
          var err = checkClientTextSafety(nTxt);
          if (err) { toast(err); return; }
          var list = readLocalChannelMsgs(gActive.id);
          var hit = list.find(function (x) { return String(x.id) === String(eid); });
          if (hit) { hit.content = nTxt; hit.edited = true; saveLocalChannelMsgs(gActive.id, list); }
          runtime.editingCommMsgId = null;
          toast("Message updated");
          renderCommunity();
        });
      }
      var cEdCnl = cont.querySelector("#btnCommCancelEdit");
      if (cEdCnl) cEdCnl.addEventListener("click", function () { runtime.editingCommMsgId = null; renderCommunity(); });
      cont.querySelectorAll("[data-lreply-id]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          if (cfg.readOnlyMode) { toast("Chat is read-only right now."); return; }
          runtime.activeReplyParentId = btn.getAttribute("data-lreply-id");
          runtime.commOpenThreads[String(runtime.activeReplyParentId)] = true;
          renderCommunity();
          $("commInput").focus();
        });
      });
      cont.querySelectorAll("[data-ltoggle-thread]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var tid = String(btn.getAttribute("data-ltoggle-thread"));
          runtime.commOpenThreads[tid] = !runtime.commOpenThreads[tid];
          renderCommunity();
        });
      });
      cont.querySelectorAll("[data-llike-id]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var mid = btn.getAttribute("data-llike-id");
          var list = readLocalChannelMsgs(gActive.id);
          var hit = list.find(function (x) { return String(x.id) === String(mid); });
          if (!hit) return;
          hit.likedByMe = !hit.likedByMe;
          hit.likes = Math.max(0, Number(hit.likes || 0) + (hit.likedByMe ? 1 : -1));
          saveLocalChannelMsgs(gActive.id, list);
          renderCommunity();
        });
      });
      cont.querySelectorAll("[data-lcopy-txt]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          try { navigator.clipboard && navigator.clipboard.writeText(btn.getAttribute("data-lcopy-txt") || ""); } catch (_e) {}
          toast("Copied text");
        });
      });
      cont.querySelectorAll("[data-ledit-id]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          runtime.editingCommMsgId = btn.getAttribute("data-ledit-id");
          renderCommunity();
          var ei = cont.querySelector("#commEditInput"); if (ei) ei.focus();
        });
      });
      cont.querySelectorAll("[data-ldel-id]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var mid = btn.getAttribute("data-ldel-id");
          var list = readLocalChannelMsgs(gActive.id).filter(function (x) {
            return String(x.id) !== String(mid) && String(x.parentId) !== String(mid);
          });
          saveLocalChannelMsgs(gActive.id, list);
          toast("Message deleted");
          renderCommunity();
        });
      });
      cont.querySelectorAll("[data-lreport-id]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var mid = btn.getAttribute("data-lreport-id");
          var thr = Math.max(1, Number(cfg.maxReportHide || 2));
          var list = readLocalChannelMsgs(gActive.id);
          var hit = list.find(function (x) { return String(x.id) === String(mid); });
          if (!hit) return;
          hit.reports = Number(hit.reports || 0) + 1;
          if (hit.reports >= thr) {
            hit.hidden = true;
            toast("Message hidden after " + thr + " reports.");
          } else {
            toast("Reported (" + hit.reports + "/" + thr + " to auto-hide).");
          }
          saveLocalChannelMsgs(gActive.id, list);
          renderCommunity();
        });
      });
      return;
    }

    cont.innerHTML = '<div class="empty-state">Loading doubts…</div>';
    fetch("/api/v1/community/messages?group=" + encodeURIComponent(gActive.id) + "&limit=60", { credentials: "same-origin" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        var msgs = data && Array.isArray(data.messages) ? data.messages : [];
        updateCommAttachBadge();
        if (!msgs.length) {
          cont.innerHTML = '<div class="empty-state">No messages yet in ' + esc(gActive.name || gActive.title) + '. Ask your first doubt or attach a question photo below.</div>';
          return;
        }
        cont.innerHTML = (runtime.activeReplyParentId
          ? '<div class="comm-status-strip" style="border-color:#10b981;">' +
            '<span>↩ Replying to #' + esc(runtime.activeReplyParentId) + '</span>' +
            '<button type="button" class="tg-act" id="btnCancelReply">Cancel ✕</button></div>'
          : '') +
          '<div class="tg-stream">' + msgs.map(function (m) {
            var shortT = "";
            try { shortT = new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); } catch (_e) {}
            return '<div class="tg-msg' + (m.isMine ? ' is-mine' : '') + '">' +
              '<div class="tg-bubble">' +
                (!m.isMine ? '<div class="tg-author">Anonymous #' + esc(m.id) + '</div>' : '') +
                (m.imageUrl ? '<img class="comm-msg-img" src="' + esc(m.imageUrl) + '" alt="Doubt image" loading="lazy" />' : '') +
                '<div class="tg-text-row">' + (m.content ? '<span class="tg-text">' + esc(m.content) + '</span>' : '') +
                  '<span class="tg-time">' + esc(shortT) + '</span></div>' +
              '</div>' +
              '<div class="tg-actions">' +
                '<button type="button" class="tg-act" data-reply-id="' + esc(m.id) + '">↩' + (m.replyCount ? ' ' + m.replyCount : '') + '</button>' +
                (m.replyCount ? '<button type="button" class="tg-act" data-view-replies="' + esc(m.id) + '">' + esc(m.replyCount) + ' replies</button>' : '') +
                (m.content ? '<button type="button" class="tg-act" data-api-copy="' + esc(m.content) + '">⧉</button>' : '') +
                (m.isMine ? '<button type="button" class="tg-act is-danger" data-api-del-id="' + esc(m.id) + '" title="Delete message">🗑</button>' : '') +
                '<button type="button" class="tg-act is-danger" data-report-id="' + esc(m.id) + '" title="Report">⚑</button>' +
              '</div>' +
              '<div id="repliesBox_' + esc(m.id) + '" class="tg-replies" hidden></div>' +
              '</div>';
          }).join("") + '</div>';
        cont.querySelectorAll("[data-api-del-id]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (!ensureSignedIn("delete a message")) return;
            var mid = Number(btn.getAttribute("data-api-del-id"));
            btn.disabled = true;
            fetch("/api/v1/community/messages/" + mid, {
              method: "DELETE",
              credentials: "same-origin",
              headers: phpHeaders(false)
            })
              .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
              .then(function (res) {
                if (!res.ok) { toast((res.data && res.data.error) || "Could not delete"); return; }
                toast("Message deleted");
                renderCommunity();
              })
              .catch(function () { toast("Delete failed"); })
              .finally(function () { btn.disabled = false; });
          });
        });
        cont.querySelectorAll("[data-api-copy]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            try { navigator.clipboard && navigator.clipboard.writeText(btn.getAttribute("data-api-copy") || ""); } catch (_e) {}
            toast("Copied text");
          });
        });
        updateCommAttachBadge();
        bindCommImages(cont);

        var cancelRep = cont.querySelector("#btnCancelReply");
        if (cancelRep) {
          cancelRep.addEventListener("click", function () {
            runtime.activeReplyParentId = null;
            renderCommunity();
          });
        }
        cont.querySelectorAll("[data-reply-id]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (!ensureSignedIn("reply to a doubt")) return;
            runtime.activeReplyParentId = Number(btn.getAttribute("data-reply-id"));
            renderCommunity();
            $("commInput").focus();
          });
        });
        cont.querySelectorAll("[data-view-replies]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var mid = Number(btn.getAttribute("data-view-replies"));
            var box = cont.querySelector("#repliesBox_" + mid);
            if (!box) return;
            if (!box.hidden) { box.hidden = true; return; }
            box.hidden = false;
            box.innerHTML = '<div style="font-size:12px;color:var(--muted);">Loading replies…</div>';
            fetch("/api/v1/community/messages?group=" + encodeURIComponent(gActive.id) + "&parent=" + mid + "&limit=40", { credentials: "same-origin" })
              .then(function (r) { return r.ok ? r.json() : null; })
              .then(function (rd) {
                var rList = rd && Array.isArray(rd.messages) ? rd.messages : [];
                box.innerHTML = rList.length
                  ? rList.map(function (rm) {
                      return '<div class="tg-reply-bub">' +
                        '<strong>#' + esc(rm.id) + ':</strong> ' + esc(rm.content || "") +
                        (rm.imageUrl ? '<img class="comm-msg-img" src="' + esc(rm.imageUrl) + '" alt="Reply image" loading="lazy" />' : '') +
                        '</div>';
                    }).join("")
                  : '<div style="font-size:12px;color:var(--muted);">No replies yet.</div>';
                bindCommImages(box);
              })
              .catch(function () { box.innerHTML = '<div style="font-size:12px;color:var(--danger);">Failed to load replies.</div>'; });
          });
        });
        cont.querySelectorAll("[data-report-id]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            if (!ensureSignedIn("report a message")) return;
            var mid = Number(btn.getAttribute("data-report-id"));
            btn.disabled = true;
            fetch("/api/v1/community/messages/" + mid + "/report", {
              method: "POST",
              credentials: "same-origin",
              headers: phpHeaders(true),
              body: JSON.stringify({ reason: "Inappropriate or spam content" })
            })
              .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
              .then(function (res) {
                if (res.ok && res.data && res.data.autoHidden) {
                  toast("Reported & auto-hidden for moderator review.");
                  renderCommunity();
                } else {
                  toast(res.ok ? "Reported for moderation" : ((res.data && res.data.error) || "Could not report"));
                }
              })
              .catch(function () { toast("Report failed"); })
              .finally(function () { btn.disabled = false; });
          });
        });
      })
      .catch(function () {
        cont.innerHTML = '<div class="empty-state">Could not load room messages.</div>';
      });
  }

  function openNewCommunityRoomModal() {
    if (!ensureSignedIn("create a doubt room")) return;
    var clsVal = "class" + (String(state.classLevel || "10th").replace(/\D/g, "") || "10");
    var html = '<form id="newCommRoomForm">' +
      '<div class="field"><label for="ncrName">Room Name</label><input type="text" id="ncrName" required maxlength="100" placeholder="e.g. BSEB Class 10 Maths Revision" /></div>' +
      '<div class="field"><label for="ncrDesc">Description</label><input type="text" id="ncrDesc" maxlength="200" placeholder="Chapter doubts, PYQs & tips" /></div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' +
      '<div class="field"><label for="ncrClass">Class</label><select id="ncrClass"><option value="class10">Class 10</option><option value="class11">Class 11</option><option value="class12">Class 12</option><option value="class9">Class 9</option><option value="class8">Class 8</option></select></div>' +
      '<div class="field"><label for="ncrTier">Tier</label><select id="ncrTier"><option value="board">Board</option><option value="neet">NEET</option><option value="jee">JEE</option><option value="foundation">Foundation</option></select></div>' +
      '</div>' +
      '<div id="ncrErr" style="color:var(--danger);font-size:12.5px;margin-bottom:8px;" hidden></div>' +
      '<button type="submit" class="btn btn-primary" style="width:100%;">Create Room</button></form>';
    openModal("Create Community Room", html, function (body) {
      body.querySelector("#ncrClass").value = clsVal;
      body.querySelector("#newCommRoomForm").addEventListener("submit", function (e) {
        e.preventDefault();
        var errEl = body.querySelector("#ncrErr");
        errEl.hidden = true;
        fetch("/api/v1/community/groups", {
          method: "POST",
          credentials: "same-origin",
          headers: phpHeaders(true),
          body: JSON.stringify({
            name: body.querySelector("#ncrName").value.trim(),
            description: body.querySelector("#ncrDesc").value.trim(),
            classId: body.querySelector("#ncrClass").value,
            subjectId: "general",
            tier: body.querySelector("#ncrTier").value
          })
        })
          .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
          .then(function (res) {
            if (!res.ok || !res.data || !res.data.group) {
              throw new Error((res.data && res.data.error) || "Could not create room.");
            }
            closeModal();
            toast("Room created: " + res.data.group.name);
            runtime.activeCommGroup = null;
      runtime.activeEbookId = null;
            renderCommunity();
          })
          .catch(function (err) {
            errEl.textContent = err.message || "Failed to create room.";
            errEl.hidden = false;
          });
      });
    });
  }

  /* Real Cloud Progress Sync (PHP SQLite /api/progress + /api/progress/sync) */
  function syncProgressWithPhp(mode, silent) {
    if (!state.auth || !state.auth.signedIn) {
      if (!silent) ensureSignedIn("sync your progress");
      return Promise.resolve(false);
    }
    var doPull = function () {
      return fetch("/api/progress", { credentials: "same-origin" })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (!d || !d.ok) return false;
          var bmList = getBookmarksList();
          var bmKeys = {};
          bmList.forEach(function (b) { bmKeys[b.subjectId + ":" + Number(b.chapterId)] = true; });
          (d.bookmarks || []).forEach(function (sb) {
            var k = sb.subject_id + ":" + Number(sb.chapter_id);
            if (!bmKeys[k]) {
              bmList.push({
                subjectId: sb.subject_id,
                subjectName: (runtime.subjectMap[sb.subject_id] && (runtime.subjectMap[sb.subject_id].e || runtime.subjectMap[sb.subject_id].h)) || sb.subject_id,
                chapterId: Number(sb.chapter_id),
                title: sb.title || ("Chapter " + sb.chapter_id)
              });
              bmKeys[k] = true;
            }
          });
          var comp = getCompletedMap();
          (d.mastery || []).forEach(function (m) {
            if (Number(m.mastery_score) >= 80 && Number(m.chapter_id) > 0) {
              comp[m.subject_id + ":" + Number(m.chapter_id)] = true;
            }
          });
          state.bookmarks = JSON.stringify(bmList);
          state.completed = JSON.stringify(comp);
          saveState(true);
          updateChrome();
          if (runtime.activeSubject && runtime.activeChapterMeta) updateReaderActionButtons();
          if (!silent) {
            var sum = d.summary || {};
            toast("Synced: " + (sum.topicsTracked || 0) + " topics · " + (sum.bookmarksCount || 0) + " bookmarks · " + (sum.testsCompleted || 0) + " tests");
          }
          return true;
        });
    };
    var doPush = function (removedKeys) {
      var clsId = "class" + (String(state.classLevel || "10th").replace(/\D/g, "") || "10");
      var bmPayload = getBookmarksList().map(function (b) {
        return {
          itemKey: b.subjectId + ":" + Number(b.chapterId),
          classId: clsId,
          subjectId: b.subjectId,
          chapterId: Number(b.chapterId) || 0,
          title: b.title || ("Chapter " + b.chapterId)
        };
      });
      var compMap = getCompletedMap();
      var masteryPayload = Object.keys(compMap).filter(function (k) { return compMap[k]; }).map(function (k) {
        var parts = k.split(":");
        return {
          topicId: "ch:" + k,
          classId: clsId,
          subjectId: parts[0] || "science",
          chapterId: Number(parts[1]) || 0,
          masteryScore: 100,
          attemptsCount: 1,
          correctCount: 1,
          isBookmarked: bmPayload.some(function (b) { return b.itemKey === k; })
        };
      });
      return fetch("/api/progress/sync", {
        method: "POST",
        credentials: "same-origin",
        headers: phpHeaders(true),
        body: JSON.stringify({
          mastery: masteryPayload,
          bookmarks: bmPayload,
          removeBookmarks: Array.isArray(removedKeys) ? removedKeys : []
        })
      })
        .then(function (r) { return r.ok ? r.json() : null; })
        .catch(function () { return null; });
    };

    if (mode === "pull") return doPull().catch(function () { return false; });
    if (mode && typeof mode === "object" && mode.removeBookmarks) {
      return doPush(mode.removeBookmarks).then(function (res) {
        if (!silent && res && res.ok) toast("Progress synced to PHP");
        return !!(res && res.ok);
      });
    }
    return doPush([]).then(doPull).catch(function () { return false; });
  }

  /* Live Team Test Rooms Modal (backed by PHP /api/team/*) */
  function openTeamsModal() {
    var html = '<p class="page-sub" style="margin-top:0;">Create or join a live Team Test room synced with the PHP Web Portal.</p>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;">' +
      '<button type="button" class="btn btn-primary" id="btnTeamShowCreate">Create Room</button>' +
      '<button type="button" class="btn" id="btnTeamShowJoin">Join by Code</button>' +
      '</div>' +
      '<div id="teamFormArea" hidden></div>' +
      '<div id="teamListArea"><div class="empty-state">Loading your team rooms…</div></div>';
    openModal("Team Test Rooms", html, function (body) {
      var formArea = body.querySelector("#teamFormArea");
      var listArea = body.querySelector("#teamListArea");

      function loadMyTeams() {
        if (!state.auth || !state.auth.signedIn) {
          listArea.innerHTML = '<div class="empty-state">Sign in to create or view your Team Test rooms. <br><button type="button" class="btn btn-sm btn-primary" id="btnTeamSignIn" style="margin-top:10px;">Sign In</button></div>';
          var si = listArea.querySelector("#btnTeamSignIn");
          if (si) si.addEventListener("click", openAuthModal);
          return;
        }
        fetch("/api/team/my", { credentials: "same-origin" })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (d) {
            var teams = d && Array.isArray(d.teams) ? d.teams : [];
            if (!teams.length) {
              listArea.innerHTML = '<div class="empty-state">No rooms yet. Tap <strong>Create Room</strong> or enter an invite code.</div>';
              return;
            }
            listArea.innerHTML = teams.map(function (t) {
              return '<div class="msg-card">' +
                '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">' +
                '<div><div style="font-weight:700;font-size:14px;">' + esc(t.name) + '</div>' +
                '<div style="font-size:12px;color:var(--muted);">' + esc((t.classId || "") + " · " + (t.subjectId || "") + " · " + (t.memberCount || 1) + " members") + '</div></div>' +
                '<span class="team-code-badge">' + esc(t.code) + '</span></div>' +
                '<div class="comm-actions"><button type="button" class="btn btn-sm" data-team-view="' + esc(t.code) + '">Leaderboard</button>' +
                '<a class="btn btn-sm btn-primary" href="/team?code=' + encodeURIComponent(t.code) + '" style="text-decoration:none;">Open in PHP</a></div></div>';
            }).join("");
            listArea.querySelectorAll("[data-team-view]").forEach(function (b) {
              b.addEventListener("click", function () {
                var code = b.getAttribute("data-team-view");
                fetch("/api/team/" + encodeURIComponent(code), { credentials: "same-origin" })
                  .then(function (r) { return r.ok ? r.json() : null; })
                  .then(function (td) {
                    if (!td || !td.team) { toast("Could not load room details"); return; }
                    var members = td.leaderboard || td.members || [];
                    listArea.innerHTML = '<div class="msg-card"><strong>' + esc(td.team.name) + '</strong> <span class="team-code-badge">' + esc(code) + '</span>' +
                      '<div style="margin-top:8px;">' + (members.length ? members.map(function (m, i) {
                        return '<div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid var(--border);font-size:13px;">' +
                          '<span>#' + (i + 1) + ' ' + esc(m.name || m.user_name || "Member") + '</span>' +
                          '<strong>' + esc(m.avgAccuracy != null ? m.avgAccuracy + "%" : (m.role || "member")) + '</strong></div>';
                      }).join("") : '<div style="font-size:12px;color:var(--muted);">No test attempts yet.</div>') +
                      '</div><button type="button" class="btn btn-sm" id="btnTeamBackList" style="margin-top:10px;">Back to Rooms</button></div>';
                    listArea.querySelector("#btnTeamBackList").addEventListener("click", loadMyTeams);
                  });
              });
            });
          })
          .catch(function () {
            listArea.innerHTML = '<div class="empty-state">Could not load teams.</div>';
          });
      }

      body.querySelector("#btnTeamShowCreate").addEventListener("click", function () {
        if (!ensureSignedIn("create a team room")) return;
        formArea.hidden = false;
        formArea.innerHTML = '<form id="teamCreateForm" class="msg-card">' +
          '<div class="field"><label for="tcName">Team Name</label><input type="text" id="tcName" required maxlength="80" placeholder="e.g. Patna Matric Toppers" /></div>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' +
          '<div class="field"><label for="tcSubject">Subject</label><input type="text" id="tcSubject" value="science" /></div>' +
          '<div class="field"><label for="tcTier">Tier</label><select id="tcTier"><option value="board">Board</option><option value="neet">NEET</option><option value="jee">JEE</option></select></div></div>' +
          '<button type="submit" class="btn btn-primary" style="width:100%;">Create Room</button></form>';
        formArea.querySelector("#teamCreateForm").addEventListener("submit", function (e) {
          e.preventDefault();
          var clsId = "class" + (String(state.classLevel || "10th").replace(/\D/g, "") || "10");
          fetch("/api/team/create", {
            method: "POST",
            credentials: "same-origin",
            headers: phpHeaders(true),
            body: JSON.stringify({
              name: formArea.querySelector("#tcName").value.trim(),
              classId: clsId,
              subjectId: formArea.querySelector("#tcSubject").value.trim() || "science",
              tier: formArea.querySelector("#tcTier").value
            })
          })
            .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
            .then(function (res) {
              if (!res.ok || !res.data || !res.data.team) { toast((res.data && res.data.error) || "Create failed"); return; }
              toast("Team created · Code " + res.data.team.code);
              formArea.hidden = true;
              loadMyTeams();
            });
        });
      });

      body.querySelector("#btnTeamShowJoin").addEventListener("click", function () {
        if (!ensureSignedIn("join a team room")) return;
        formArea.hidden = false;
        formArea.innerHTML = '<form id="teamJoinForm" class="msg-card">' +
          '<div class="field"><label for="tjCode">Invite Code</label><input type="text" id="tjCode" required maxlength="12" placeholder="e.g. AB12CD" style="text-transform:uppercase;" /></div>' +
          '<button type="submit" class="btn btn-primary" style="width:100%;">Join Room</button></form>';
        formArea.querySelector("#teamJoinForm").addEventListener("submit", function (e) {
          e.preventDefault();
          fetch("/api/team/join", {
            method: "POST",
            credentials: "same-origin",
            headers: phpHeaders(true),
            body: JSON.stringify({ code: formArea.querySelector("#tjCode").value.trim().toUpperCase() })
          })
            .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
            .then(function (res) {
              if (!res.ok) { toast((res.data && res.data.error) || "Join failed"); return; }
              toast("Joined room " + (res.data.team ? res.data.team.code : ""));
              formArea.hidden = true;
              loadMyTeams();
            });
        });
      });

      loadMyTeams();
    });
  }

  /* AI Tutor & Smart Study Coach (Live OpenCode/BYO relay + Offline Chapter Coach) */
  function buildLocalCoachReply(prompt) {
    var lang = runtime.readerLang || state.studyMedium || "hi";
    var q = String(prompt || "").toLowerCase();
    var ch = runtime.activeChapterData;
    var chTitle = runtime.activeChapterMeta
      ? (runtime.activeChapterMeta.e || runtime.activeChapterMeta.h || ("Chapter " + runtime.activeChapterMeta.i))
      : "";
    var subTitle = runtime.activeSubject ? (runtime.activeSubject.e || runtime.activeSubject.h) : "your syllabus";
    var clsLabel = "Class " + (String(state.classLevel || "10th").replace(/\D/g, "") || "10");

    if (ch && typeof ch === "object") {
      var sections = Array.isArray(ch.sections) ? ch.sections : (Array.isArray(ch.topics) ? ch.topics : []);
      var mcqs = Array.isArray(ch.mcqs) ? ch.mcqs : (Array.isArray(ch.questions) ? ch.questions : []);
      var formulas = Array.isArray(ch.formulas) ? ch.formulas : [];

      if (/mcq|question|quiz|test|प्रशन|प्रश्न/.test(q) && mcqs.length) {
        var picks = mcqs.slice(0, 3).map(function (m, idx) {
          var qt = (lang === "hi" ? (m.qHi || m.q || m.questionHi || m.question) : (m.qEn || m.q || m.question)) || "";
          var ans = (m.ans !== undefined ? m.ans : m.answer);
          var opts = Array.isArray(m.options) ? m.options : (Array.isArray(m.opts) ? m.opts : []);
          var ansTxt = (typeof ans === "number" && opts[ans] != null) ? String(opts[ans]) : String(ans || "");
          return (idx + 1) + ". " + qt + (ansTxt ? "\n   Answer: " + ansTxt : "");
        }).join("\n\n");
        return "Practice MCQs from " + chTitle + " (" + subTitle + "):\n\n" + picks;
      }
      if (/formula|सूत्र|equation|law/.test(q) && formulas.length) {
        var fList = formulas.slice(0, 6).map(function (f) {
          if (typeof f === "string") return "• " + f;
          return "• " + (f.name || f.title || "Formula") + ": " + (f.formula || f.expr || f.value || "");
        }).join("\n");
        return "Key Formulas — " + chTitle + ":\n\n" + fList;
      }
      if (sections.length) {
        var bullets = sections.slice(0, 5).map(function (s, idx) {
          var t = s.titleEn || s.titleHi || s.title || ("Topic " + (idx + 1));
          var body = (lang === "hi" ? (s.contentHi || s.summaryHi || s.bodyHi) : (s.contentEn || s.summaryEn || s.bodyEn)) || s.summary || s.content || "";
          return (idx + 1) + ". " + t + (body ? " — " + String(body).replace(/<[^>]+>/g, "").slice(0, 140) : "");
        }).join("\n");
        return "Quick Study Summary — " + chTitle + " (" + subTitle + "):\n\n" + bullets + "\n\nTip: Mark this chapter Done after practicing 5 MCQs in Quick Revision!";
      }
    }

    if (/plan|revision|schedule|timetable|रिवीजन/.test(q)) {
      return clsLabel + " " + (state.board || "BSEB") + " 7-Day Smart Revision Plan:\n\n" +
        "Day 1–2: High-weightage chapter A4 Notes + highlight formulas.\n" +
        "Day 3–4: Quick Revision flashcards & mistake book review.\n" +
        "Day 5: 1 timed CBT / OMR mock test (strict timer).\n" +
        "Day 6: Re-solve only wrong & skipped questions.\n" +
        "Day 7: Rapid sprint + Team Room challenge with friends.\n\n" +
        "Tip: Add an API key in Settings → AI Tutor to switch to live Gemini/OpenRouter responses!";
    }
    if (/mcq|question|quiz|test/.test(q)) {
      return "Open any chapter inside Notes & E-Books first so I can pull real MCQs from that chapter JSON — or jump straight to the Tests & Sets tab for a timed " + (state.board || "BSEB") + " mock test!";
    }
    return "Study Coach (" + clsLabel + " · " + (state.board || "BSEB") + "):\n\n" +
      "I received: \"" + String(prompt).slice(0, 120) + "\"\n\n" +
      "• Open any chapter in Notes & E-Books and tap \"Ask AI\" for chapter-scoped summaries, formulas, and MCQs.\n" +
      "• Or configure an OpenCode / Gemini / OpenRouter / Groq API key in Settings → AI Tutor to unlock live LLM tutoring via PHP relay.";
  }

  function openAiTutorModal(initialPrompt) {
    if (!Array.isArray(runtime.aiChatHistory)) {
      runtime.aiChatHistory = [{
        role: "bot",
        text: "Namaste! I am your AbhyasOS Study Coach (" + (state.board || "BSEB") + " Class " + (String(state.classLevel || "10th").replace(/\D/g, "") || "10") + "). Ask any doubt or tap a quick preset below."
      }];
    }
    var ctxLabel = runtime.activeChapterMeta
      ? "Context: " + (runtime.activeChapterMeta.e || runtime.activeChapterMeta.h)
      : "Tip: Open any chapter for topic-scoped answers";
    var modeLabel = state.openCodeApiKey ? ("Live AI (" + (state.openCodeModel || "custom") + ")") : "Offline Study Coach (Add key in Settings for live LLM)";

    var html = '<div style="font-size:11.5px;color:var(--muted);margin-bottom:8px;">' + esc(modeLabel) + ' · ' + esc(ctxLabel) + '</div>' +
      '<div class="ai-presets">' +
      '<button type="button" class="btn btn-sm" data-ai-preset="Explain this chapter simply">Explain Chapter</button>' +
      '<button type="button" class="btn btn-sm" data-ai-preset="Give me 3 board exam MCQs">3 Board MCQs</button>' +
      '<button type="button" class="btn btn-sm" data-ai-preset="List key formulas and laws">Key Formulas</button>' +
      '<button type="button" class="btn btn-sm" data-ai-preset="Make a 7-day revision plan">7-Day Plan</button>' +
      '</div>' +
      '<div class="ai-chat-log" id="aiChatLog"></div>' +
      '<form id="aiChatForm" style="display:flex;gap:8px;">' +
      '<input type="text" id="aiChatInput" maxlength="600" placeholder="Ask a Hindi or English doubt..." style="flex:1;min-height:42px;border-radius:10px;border:1px solid var(--border);background:var(--surface-2);color:var(--ink);padding:0 12px;font:inherit;font-size:13px;" />' +
      '<button type="submit" class="btn btn-primary" id="btnAiSend">Ask</button>' +
      '</form>' +
      '<div style="display:flex;gap:8px;margin-top:10px;justify-content:space-between;align-items:center;">' +
      '<a class="btn btn-sm" href="/ai-class" style="text-decoration:none;">Open Full AI Class (PHP)</a>' +
      '<button type="button" class="btn btn-sm" id="btnAiClear">Clear Chat</button></div>';

    openModal("AI Tutor & Study Coach", html, function (body) {
      var logEl = body.querySelector("#aiChatLog");
      var inp = body.querySelector("#aiChatInput");
      var sendBtn = body.querySelector("#btnAiSend");

      function drawLog() {
        logEl.innerHTML = runtime.aiChatHistory.map(function (m) {
          return '<div class="ai-msg ' + (m.role === "user" ? "user" : "bot") + '">' + esc(m.text) + '</div>';
        }).join("");
        logEl.scrollTop = logEl.scrollHeight;
      }

      function sendPrompt(rawText) {
        var text = String(rawText || "").trim();
        if (!text) return;
        runtime.aiChatHistory.push({ role: "user", text: text });
        inp.value = "";
        sendBtn.disabled = true;
        drawLog();

        var finish = function (reply) {
          runtime.aiChatHistory.push({ role: "bot", text: reply });
          drawLog();
          sendBtn.disabled = false;
        };

        if (state.openCodeApiKey && /^https:\/\//i.test(state.openCodeEndpoint || "")) {
          var sysPrompt = "You are AbhyasOS Study Coach for " + (state.board || "BSEB") + " Class " +
            (String(state.classLevel || "10th").replace(/\D/g, "") || "10") +
            " students. Reply concisely in clear bilingual Hindi/English." +
            (runtime.activeChapterMeta ? " Current chapter: " + (runtime.activeChapterMeta.e || runtime.activeChapterMeta.h) : "");
          fetch("/api/ai/opencode-chat", {
            method: "POST",
            credentials: "same-origin",
            headers: phpHeaders(true),
            body: JSON.stringify({
              baseUrl: state.openCodeEndpoint,
              model: state.openCodeModel || "qwen3-coder",
              apiKey: state.openCodeApiKey,
              messages: [{ role: "system", content: sysPrompt }].concat(
                runtime.aiChatHistory.slice(-8).map(function (m) {
                  return { role: m.role === "user" ? "user" : "assistant", content: m.text };
                })
              )
            })
          })
            .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
            .then(function (res) {
              var out = res.ok && res.data && (res.data.choices && res.data.choices[0] && res.data.choices[0].message && res.data.choices[0].message.content);
              finish(out ? String(out).trim() : (buildLocalCoachReply(text) + "\n\n(Live AI fallback: " + ((res.data && res.data.error) || "check API key/model in Settings") + ")"));
            })
            .catch(function () { finish(buildLocalCoachReply(text)); });
        } else {
          setTimeout(function () { finish(buildLocalCoachReply(text)); }, 120);
        }
      }

      drawLog();
      body.querySelector("#aiChatForm").addEventListener("submit", function (e) {
        e.preventDefault();
        sendPrompt(inp.value);
      });
      body.querySelectorAll("[data-ai-preset]").forEach(function (b) {
        b.addEventListener("click", function () { sendPrompt(b.getAttribute("data-ai-preset")); });
      });
      body.querySelector("#btnAiClear").addEventListener("click", function () {
        runtime.aiChatHistory = [];
        drawLog();
      });
      if (initialPrompt) sendPrompt(initialPrompt);
    });
  }

  /* Live Read Aloud (Web Speech API) */
  function toggleReaderSpeak() {
    var btn = $("btnReaderSpeak");
    if (!("speechSynthesis" in window)) {
      toast("Read Aloud is not supported in this browser");
      return;
    }
    if (window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
      if (btn) btn.textContent = "Read Aloud";
      return;
    }
    var paper = $("readerPaper");
    var txt = paper ? String(paper.innerText || paper.textContent || "").trim().slice(0, 3500) : "";
    if (!txt) { toast("Open a chapter first"); return; }
    var utt = new SpeechSynthesisUtterance(txt);
    utt.lang = runtime.readerLang === "en" ? "en-IN" : "hi-IN";
    utt.rate = 0.96;
    utt.onend = function () { if (btn) btn.textContent = "Read Aloud"; };
    utt.onerror = function () { if (btn) btn.textContent = "Read Aloud"; };
    if (btn) btn.textContent = "Stop Audio";
    window.speechSynthesis.speak(utt);
  }

  /* Focus Shield Modal (include_settings_focus_shield.xml) */
  function openFocusShieldModal() {
    var fs = state.focusShield;
    var html = '' +
      '<p class="page-sub" style="margin-top:0;">Block distracting reels and shorts while studying. On Android, these switches drive the native Accessibility blocker; here preferences save locally.</p>' +
      '<div class="settings-card">' +
      '<label class="setting-row"><div class="drawer-row-main"><div class="drawer-row-title">Focus Shield Master</div><div class="drawer-row-sub">Enable distraction protection</div></div>' +
      '<span class="toggle"><input type="checkbox" id="fsMaster"' + (fs.master ? " checked" : "") + ' /><span class="toggle-track"></span></span></label>' +
      '<label class="setting-row"><div class="drawer-row-main"><div class="drawer-row-title">Block Instagram Reels</div><div class="drawer-row-sub">Keep DMs open, block Reels feed</div></div>' +
      '<span class="toggle"><input type="checkbox" id="fsInsta"' + (fs.instaReels ? " checked" : "") + ' /><span class="toggle-track"></span></span></label>' +
      '<label class="setting-row"><div class="drawer-row-main"><div class="drawer-row-title">Block YouTube Shorts</div><div class="drawer-row-sub">Keep lecture videos accessible</div></div>' +
      '<span class="toggle"><input type="checkbox" id="fsShorts"' + (fs.ytShorts ? " checked" : "") + ' /><span class="toggle-track"></span></span></label>' +
      '<label class="setting-row"><div class="drawer-row-main"><div class="drawer-row-title">Block YouTube Entertainment</div><div class="drawer-row-sub">Filter non-study video categories</div></div>' +
      '<span class="toggle"><input type="checkbox" id="fsEnt"' + (fs.ytEntertainment ? " checked" : "") + ' /><span class="toggle-track"></span></span></label>' +
      '<label class="setting-row"><div class="drawer-row-main"><div class="drawer-row-title">Auto-Enable During Timer</div><div class="drawer-row-sub">Activate shield during Pomodoro focus</div></div>' +
      '<span class="toggle"><input type="checkbox" id="fsAuto"' + (fs.autoTimer ? " checked" : "") + ' /><span class="toggle-track"></span></span></label>' +
      '</div>' +
      '<div class="field" style="margin-top:12px;"><label for="fsPin">Guardian / Exit PIN (4 digits)</label>' +
      '<input type="text" id="fsPin" inputmode="numeric" maxlength="6" value="' + esc(fs.pin || "2027") + '" /></div>' +
      '<div style="display:flex;gap:8px;">' +
      '<button type="button" class="btn" id="btnFsWidget" style="flex:1;">Countdown Widget</button>' +
      '<button type="button" class="btn btn-primary" id="btnFsSave" style="flex:1;">Save Shield</button></div>';

    openModal("Focus Shield", html, function (body) {
      body.querySelector("#btnFsWidget").addEventListener("click", openCountdownWidgetModal);
      body.querySelector("#btnFsSave").addEventListener("click", function () {
        var pin = body.querySelector("#fsPin").value.trim().replace(/\D/g, "");
        if (pin.length < 4) {
          toast("Enter a 4 to 6 digit numeric PIN");
          return;
        }
        state.focusShield = {
          master: body.querySelector("#fsMaster").checked,
          instaReels: body.querySelector("#fsInsta").checked,
          ytShorts: body.querySelector("#fsShorts").checked,
          ytEntertainment: body.querySelector("#fsEnt").checked,
          autoTimer: body.querySelector("#fsAuto").checked,
          pin: pin
        };
        saveState(true);
        closeModal();
        toast("Focus Shield preferences saved");
      });
    });
  }

  /* Exam Countdown Widget Modal (widget_exam_countdown.xml) */
  function openCountdownWidgetModal() {
    var cls = String(state.classLevel || "10th").replace(/th$/i, "");
    var targetDate = cls === "12" ? new Date("2027-02-02T09:30:00+05:30") : new Date("2027-02-17T09:30:00+05:30");
    var now = Date.now();
    var diff = Math.max(0, targetDate.getTime() - now);
    var days = Math.floor(diff / 86400000);
    var hrs = Math.floor((diff % 86400000) / 3600000);
    var mins = Math.floor((diff % 3600000) / 60000);
    var label = cls === "12" ? "BSEB Inter 2027 · 2 Feb" : "BSEB Matric 2027 · 17 Feb";
    var doneCount = Object.keys(getCompletedMap()).filter(function (k) { return getCompletedMap()[k]; }).length;
    var html = '<div class="widget-card">' +
      '<div style="font-size:11px;letter-spacing:0.08em;opacity:0.85;text-transform:uppercase;">' + esc(label) + '</div>' +
      '<div style="font-size:18px;font-weight:700;margin-top:4px;">' + esc(state.studentName || "Student") + ' · Class ' + esc(cls) + '</div>' +
      '<div class="widget-grid">' +
      '<div class="widget-tile"><div class="widget-num">' + days + '</div><div class="widget-lbl">DAYS</div></div>' +
      '<div class="widget-tile"><div class="widget-num">' + hrs + '</div><div class="widget-lbl">HOURS</div></div>' +
      '<div class="widget-tile"><div class="widget-num">' + mins + '</div><div class="widget-lbl">MINS</div></div>' +
      '</div>' +
      '<div style="font-size:12px;opacity:0.9;">Daily Target: ' + esc(state.dailyTargetGoal) + ' steps · Completed Chapters: ' + doneCount + '</div>' +
      '</div>' +
      '<p class="page-sub" style="margin:12px 0 0;">Live preview of the Android home screen widget.</p>';
    openModal("Exam Countdown Widget", html);
  }

  /* Auth Modal (connected to real AbhyasOS PHP/SQLite auth API) */
  var authModalActive = false;

  function openAuthModal() {
    authModalActive = true;
    var signedIn = !!(state.auth && state.auth.signedIn);
    if (signedIn) {
      var htmlOut = '<p class="page-sub" style="margin-top:0;">Signed in as <strong>' + esc(state.auth.displayName || state.auth.email || state.studentName) + '</strong> (' + esc(state.auth.email || "session") + ').</p>' +
        '<button type="button" class="btn btn-danger" id="btnConfirmSignOut" style="width:100%;">Sign Out</button>';
      openModal("Account Session", htmlOut, function (body) {
        body.querySelector("#btnConfirmSignOut").addEventListener("click", function () {
          var csrf = (state.auth && state.auth.csrfToken) || "";
          var doLogout = function (tok) {
            var hdrs = { "X-Requested-With": "XMLHttpRequest" };
            if (tok) hdrs["X-CSRF-Token"] = tok;
            return fetch("/api/auth/logout", {
              method: "POST",
              credentials: "same-origin",
              headers: hdrs
            }).catch(function () {});
          };
          var req = csrf
            ? doLogout(csrf)
            : fetch("/api/auth/me", { credentials: "same-origin" })
                .then(function (r) { return r.ok ? r.json() : null; })
                .then(function (d) { return doLogout(d && d.csrfToken ? d.csrfToken : ""); })
                .catch(function () {});
          req.finally(function () {
            state.auth = defaultState().auth;
            state.auth.guestMode = true;
            saveState(false);
            authModalActive = false;
            broadcastToPortals({ type: "authResult" });
            updateChrome();
            closeModal();
            toast("Signed out");
          });
        });
      });
      return;
    }

    var mode = "login";
    var html = '' +
      '<div class="seg-row" style="width:100%;display:flex;margin-bottom:12px;">' +
      '<button type="button" class="seg-btn active" data-am="login" style="flex:1;">Sign In</button>' +
      '<button type="button" class="seg-btn" data-am="register" style="flex:1;">Create Account</button>' +
      '</div>' +
      '<p class="page-sub" style="margin-top:0;">Uses the same AbhyasOS account as the PHP Web Portal.</p>' +
      '<form id="authLocalForm">' +
      '<div class="field" id="authNameWrap" hidden><label for="authName">Full Name</label><input type="text" id="authName" value="' + esc(state.studentName || "") + '" maxlength="80" /></div>' +
      '<div class="field"><label for="authEmail">Email</label><input type="email" id="authEmail" placeholder="student@example.com" required maxlength="120" autocomplete="username" /></div>' +
      '<div class="field"><label for="authPassword">Password</label><input type="password" id="authPassword" placeholder="Minimum 8 characters" required maxlength="128" autocomplete="current-password" /></div>' +
      '<div id="authErr" style="color:var(--danger);font-size:12.5px;margin-bottom:10px;" hidden></div>' +
      '<button type="submit" class="btn btn-primary" id="btnAuthSubmit" style="width:100%;">Sign In</button>' +
      '</form>';

    openModal("Sign In", html, function (body) {
      var nameWrap = body.querySelector("#authNameWrap");
      var nameInput = body.querySelector("#authName");
      var emailInput = body.querySelector("#authEmail");
      var pwInput = body.querySelector("#authPassword");
      var errEl = body.querySelector("#authErr");
      var submitBtn = body.querySelector("#btnAuthSubmit");

      body.querySelectorAll("[data-am]").forEach(function (tab) {
        tab.addEventListener("click", function () {
          mode = tab.getAttribute("data-am") === "register" ? "register" : "login";
          body.querySelectorAll("[data-am]").forEach(function (x) { x.classList.toggle("active", x === tab); });
          var isReg = mode === "register";
          nameWrap.hidden = !isReg;
          nameInput.required = isReg;
          pwInput.setAttribute("autocomplete", isReg ? "new-password" : "current-password");
          submitBtn.textContent = isReg ? "Create Account" : "Sign In";
          errEl.hidden = true;
        });
      });

      body.querySelector("#authLocalForm").addEventListener("submit", function (e) {
        e.preventDefault();
        errEl.hidden = true;
        submitBtn.disabled = true;
        var em = emailInput.value.trim();
        var pw = pwInput.value;
        var nm = nameInput.value.trim() || "Student";
        var endpoint = mode === "register" ? "/api/auth/register" : "/api/auth/login";
        var payload = mode === "register"
          ? { name: nm, email: em, password: pw, class: state.classLevel ? ("class" + String(state.classLevel).replace(/\D/g, "")) : "class10", board: String(state.board || "bseb").toLowerCase(), medium: state.studyMedium || "hi" }
          : { email: em, password: pw };

        fetch(endpoint, {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
          body: JSON.stringify(payload)
        })
          .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
          .then(function (res) {
            if (!res.ok || !res.data || !res.data.user) {
              throw new Error((res.data && res.data.error) || "Sign in failed. Please try again.");
            }
            var u = res.data.user;
            state.studentName = u.name || nm;
            state.auth = {
              configured: true,
              signedIn: true,
              consentAccepted: true,
              isAdmin: ["super_admin", "content_admin", "moderator", "teacher"].indexOf(String(u.role || "").toLowerCase()) !== -1,
              role: u.role || "student",
              guestMode: false,
              uid: String(u.id || ""),
              email: u.email || em,
              displayName: u.name || nm,
              provider: "password",
              phoneNumber: "",
              recentEmail: u.email || em,
              recentName: u.name || nm,
              recentProvider: "password",
              csrfToken: res.data.csrfToken || ""
            };
            saveState(true);
            authModalActive = false;
            broadcastToPortals({ type: "authResult" });
            updateChrome();
            closeModal();
            syncProgressWithPhp("both", true);
            toast("Signed in as " + state.studentName);
          })
          .catch(function (err) {
            errEl.textContent = err.message || "Unable to sign in.";
            errEl.hidden = false;
          })
          .finally(function () {
            submitBtn.disabled = false;
          });
      });
    });
  }

  /* Subject Selector Modal (Settings) */
  function openSubjectsPickerModal() {
    var enabled = {};
    (state.enabledSubjects || []).forEach(function (id) { enabled[id] = true; });
    var html = '<p class="page-sub" style="margin-top:0;">Select the subjects shown across your Dashboard and Quick Revision.</p>' +
      '<div class="field"><input type="search" id="subPickSearch" placeholder="Filter subjects..." /></div>' +
      '<div class="settings-card" id="subPickList" style="max-height:320px;overflow-y:auto;"></div>' +
      '<button type="button" class="btn btn-primary" id="btnSaveSubPick" style="width:100%;margin-top:12px;">Save Subjects</button>';

    openModal("Manage Subjects (" + runtime.subjects.length + ")", html, function (body) {
      var listEl = body.querySelector("#subPickList");
      var searchEl = body.querySelector("#subPickSearch");
      function draw() {
        var q = searchEl.value.trim().toLowerCase();
        var items = runtime.subjects.filter(function (s) {
          if (!q) return true;
          return (s.e + " " + s.h + " " + s.i).toLowerCase().indexOf(q) !== -1;
        });
        listEl.innerHTML = items.map(function (s) {
          var info = parseSubjectInfo(s);
          return '<label class="setting-row"><div class="drawer-row-main"><div class="drawer-row-title">' + esc(s.e || s.h) + '</div>' +
            '<div class="drawer-row-sub">Class ' + esc(info.cls) + ' · ' + esc(info.board) + '</div></div>' +
            '<span class="toggle"><input type="checkbox" data-pick-sid="' + esc(s.i) + '"' + (enabled[s.i] ? " checked" : "") + ' /><span class="toggle-track"></span></span></label>';
        }).join("");
        listEl.querySelectorAll("[data-pick-sid]").forEach(function (cb) {
          cb.addEventListener("change", function () {
            enabled[cb.getAttribute("data-pick-sid")] = cb.checked;
          });
        });
      }
      searchEl.addEventListener("input", draw);
      draw();
      body.querySelector("#btnSaveSubPick").addEventListener("click", function () {
        var picked = Object.keys(enabled).filter(function (k) { return enabled[k]; });
        if (!picked.length) {
          toast("Keep at least 1 subject enabled");
          return;
        }
        state.enabledSubjects = picked;
        saveState(true);
        closeModal();
        renderSettings();
        toast(picked.length + " subjects saved");
      });
    });
  }

  /* Crash Diagnostics Log Modal */
  function openCrashLogModal() {
    var list = [];
    try { list = JSON.parse(localStorage.getItem(CRASH_KEY) || "[]"); } catch (_e) {}
    var html = !list.length
      ? '<div class="empty-state">No runtime errors recorded in this session.</div>'
      : '<div class="row-list">' + list.map(function (item) {
          return '<div class="list-row" style="cursor:default;display:block;">' +
            '<div class="card-meta">' + esc(item.level + " · " + item.ts) + '</div>' +
            '<div style="font-size:12.5px;margin-top:3px;word-break:break-word;">' + esc(item.message) + '</div></div>';
        }).join("") + '</div>' +
        '<button type="button" class="btn btn-danger" id="btnClearCrashLog" style="width:100%;margin-top:12px;">Clear Diagnostics Log</button>';
    openModal("Crash Diagnostics Log", html, function (body) {
      var btn = body.querySelector("#btnClearCrashLog");
      if (btn) {
        btn.addEventListener("click", function () {
          localStorage.removeItem(CRASH_KEY);
          closeModal();
          toast("Diagnostics log cleared");
        });
      }
    });
  }

  /* ==================== PRE-LOGIN GATE & SESSION (before sign-in / after sign-in / logout) ==================== */

  function applyGateLang() {
    var isHi = state.studyMedium !== "en";
    var title = $("gateTopBarTitle");
    if (title) title.textContent = isHi ? "AbhyasOS — साइन इन करें" : "AbhyasOS — Sign in";
    var lead = $("gateLead");
    if (lead) lead.textContent = isHi ? "कक्षा 6–12 · बोर्ड और प्रतियोगी परीक्षा · ऑफलाइन नोट्स" : "Class 6–12 · Board &amp; Entrance Prep · Offline notes";
    var labels = {
      gateBtnGoogleLabel: isHi ? "Google से जारी रखें" : "Continue with Google",
      gateDividerLabel: isHi ? "या ईमेल से जारी रखें" : "Or continue with email",
      gateBtnSubmit: isHi ? "साइन इन करें" : "Sign in",
      gateBtnCreate: isHi ? "खाता बनाएँ" : "Create account",
      gateBtnForgot: isHi ? "पासवर्ड भूल गए?" : "Forgot password?",
      gateOtpLabel: isHi ? "WhatsApp OTP से जारी रखें" : "Continue with WhatsApp OTP",
      gateBtnSendOtp: isHi ? "OTP भेजें" : "Send OTP",
      gateBtnVerifyOtp: isHi ? "सत्यापित करें" : "Verify",
      gateBtnGuest: isHi ? "📖 गेस्ट के रूप में देखें (बिना साइन-इन)" : "📖 Browse as guest (no sign-in)",
      gateConsentLabel: isHi ? "क्लाउड सिंक और रैंक सूची के लिए सहमति दें (18+ या अभिभावक की अनुमति)" : "Consent to cloud sync and rank list (18+ or guardian's permission)",
      gateNamePlaceholder: isHi ? "आपका पूरा नाम" : "Your full name",
      gateEmailPlaceholder: isHi ? "you@example.com" : "you@example.com",
      gatePasswordPlaceholder: isHi ? "कम से कम 6 अक्षर" : "At least 6 characters",
      gateModeSignin: isHi ? "साइन इन" : "Sign in",
      gateModeSignup: isHi ? "खाता बनाएँ" : "Create account"
    };
    Object.keys(labels).forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.textContent = labels[id];
    });
    var pwEye = $("gatePwEye");
    if (pwEye) pwEye.textContent = ($("gatePassword") && $("gatePassword").type === "password") ? (isHi ? "दिखाएँ" : "Show") : (isHi ? "छिपाएँ" : "Hide");
    var pwInput = $("gatePassword");
    if (pwInput) pwInput.placeholder = isHi ? "कम से कम 6 अक्षर" : "At least 6 characters";
    var emailInput = $("gateEmail");
    if (emailInput) emailInput.placeholder = isHi ? "you@example.com" : "you@example.com";
    var nameInput = $("gateName");
    if (nameInput) nameInput.placeholder = isHi ? "आपका पूरा नाम" : "Your full name";
    var s1 = $("gateModeSignin"); var s2 = $("gateModeSignup");
    if (s1) s1.setAttribute("aria-selected", modeGate === "signin" ? "true" : "false");
    if (s2) s2.setAttribute("aria-selected", modeGate === "signup" ? "true" : "false");
  }
  var modeGate = "signin";

  function showPreLoginGate() {
    runtime.preLoginGate = true;
    var el = $("screenPreLogin");
    if (el) el.hidden = false;
    var tabVp = $("tabViewport");
    if (tabVp) tabVp.style.display = "none";
    var bottomNav = $("bottomNav");
    if (bottomNav) bottomNav.style.display = "none";
    var topBar = $("topAppBar");
    if (topBar) topBar.style.display = "none";
    var aiFab = $("aiTutorFab");
    if (aiFab) aiFab.style.display = "none";
    var qf = $("globalQuickFabs");
    if (qf) qf.style.display = "none";
    document.documentElement.setAttribute("data-prelogin-gate", "1");
    applyGateLang();
    bindGateEvents();
  }
  function hidePreLoginGate() {
    runtime.preLoginGate = false;
    var el = $("screenPreLogin");
    if (el) el.hidden = true;
    var tabVp = $("tabViewport");
    if (tabVp) tabVp.style.display = "flex";
    var bottomNav = $("bottomNav");
    if (bottomNav) bottomNav.style.display = "";
    var topBar = $("topAppBar");
    if (topBar) topBar.style.display = "";
    var aiFab = $("aiTutorFab");
    if (aiFab) aiFab.style.display = state.floatingAiBubble === true ? "" : "none";
    var qf = $("globalQuickFabs");
    if (qf) qf.style.display = "";
    document.documentElement.removeAttribute("data-prelogin-gate");
    syncShellChromeVisibility();
    updateChrome();
  }

  function bindGateEvents() {
    if ($("screenPreLogin")._gateBound) return;
    $("screenPreLogin")._gateBound = true;

    var form = $("gateAuthForm");
    var nameWrap = $("gateNameWrap");
    var nameInput = $("gateName");
    var emailInput = $("gateEmail");
    var pwInput = $("gatePassword");
    var pwEye = $("gatePwEye");
    var errEl = $("gateErr");
    var submitBtn = $("gateBtnSubmit");
    var consent = $("gateConsent");
    var googleBtn = $("gateBtnGoogle");
    var status = $("gateStatus");

    function setPending(el, p) { if (el) { el.disabled = p; el.classList.toggle("pending", p); } }
    function setStatus(msg, isError) {
      if (!status) return;
      status.textContent = msg || "";
      status.className = "status" + (msg ? (isError ? " is-error" : " is-ok") : "");
    }
    function consentEnabled() { return !!consent && consent.checked; }
    function togglePending() {
      var ok = consentEnabled();
      [googleBtn, submitBtn, $("gateBtnCreate"), $("gateBtnSendOtp"), $("gateBtnVerifyOtp")].forEach(function (b) { if (b) b.disabled = !ok; });
    }
    if (consent) consent.addEventListener("change", function () { togglePending(); applyGateLang(); });
    togglePending();

    $("gateModeSignin").addEventListener("click", function () {
      modeGate = "signin";
      if (nameWrap) nameWrap.hidden = true;
      if (pwInput) pwInput.setAttribute("autocomplete", "current-password");
      applyGateLang();
    });
    $("gateModeSignup").addEventListener("click", function () {
      modeGate = "signup";
      if (nameWrap) nameWrap.hidden = false;
      if (nameInput) nameInput.required = true;
      if (pwInput) pwInput.setAttribute("autocomplete", "new-password");
      applyGateLang();
    });
    if (pwEye && pwInput) {
      pwEye.addEventListener("click", function () {
        var show = pwInput.type === "password";
        pwInput.type = show ? "text" : "password";
        pwEye.textContent = show ? (state.studyMedium !== "en" ? "छिपाएँ" : "Hide") : (state.studyMedium !== "en" ? "दिखाएँ" : "Show");
        pwEye.setAttribute("aria-label", show ? (state.studyMedium !== "en" ? "पासवर्ड छिपाएँ" : "Hide password") : (state.studyMedium !== "en" ? "पासवर्ड दिखाएँ" : "Show password"));
      });
    }
    [emailInput, pwInput, nameInput].forEach(function (inp) {
      if (!inp) return;
      inp.addEventListener("input", function () { if (errEl) errEl.hidden = true; });
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!consentEnabled()) { setStatus("सहमति बॉक्स टिक करें — क्लाउड सिंक के लिए ज़रूरी है। / Please tick the consent box first.", true); if (consent) consent.focus(); return; }
      var em = emailInput.value.trim();
      var pw = pwInput.value;
      var nm = (nameInput && nameInput.value.trim()) || state.studentName || "Student";
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { setStatus("मान्य ईमेल पता डालें। / Enter a valid email address.", true); emailInput.focus(); return; }
      if (pw.length < 6) { setStatus("पासवर्ड कम से कम 6 अक्षर का हो। / Password must be at least 6 characters.", true); pwInput.focus(); return; }
      setPending(submitBtn, true);
      setStatus("साइन इन किया जा रहा है… / Signing in…", false);
      var endpoint = modeGate === "signup" ? "/api/auth/register" : "/api/auth/login";
      var payload = modeGate === "signup"
        ? { name: nm, email: em, password: pw, class: (state.classLevel || "10th").replace(/\D/g, ""), board: String(state.board || "bseb").toLowerCase(), medium: state.studyMedium || "hi" }
        : { email: em, password: pw };
      fetch(endpoint, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
        body: JSON.stringify(payload)
      })
        .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
        .then(function (res) {
          if (!res.ok || !res.data || !res.data.user) {
            throw new Error((res.data && res.data.error) || "Sign in failed. Please try again.");
          }
          var u = res.data.user;
          state.studentName = u.name || nm;
          state.auth = {
            configured: true,
            signedIn: true,
            consentAccepted: true,
            isAdmin: ["super_admin", "content_admin", "moderator", "teacher"].indexOf(String(u.role || "").toLowerCase()) !== -1,
            role: u.role || "student",
            guestMode: false,
            uid: String(u.id || ""),
            email: u.email || em,
            displayName: u.name || nm,
            provider: "password",
            phoneNumber: "",
            recentEmail: u.email || em,
            recentName: u.name || nm,
            recentProvider: "password",
            csrfToken: res.data.csrfToken || ""
          };
          saveState(true);
          broadcastToPortals({ type: "authResult" });
          updateChrome();
          setStatus("साइन इन सफल — ऐप खुल रहा है… / Signed in — opening app…", false);
          setTimeout(function () { hidePreLoginGate(); toast("Signed in as " + state.studentName); syncProgressWithPhp("pull", true); }, 700);
        })
        .catch(function (err) {
          setPending(submitBtn, false);
          setStatus(err.message || "Unable to sign in.", true);
        })
        .finally(function () { setPending(submitBtn, false); });
    });

    if (googleBtn) googleBtn.addEventListener("click", function () {
      if (!consentEnabled()) return;
      setStatus("डेमो: Google साइन-इन यहां खुलेगा (Firebase पॉपअप)। / Demo: Google sign-in opens here (Firebase popup).", false);
    });
    $("gateBtnCreate").addEventListener("click", function () {
      $("gateModeSignup").click();
      form.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    $("gateBtnForgot").addEventListener("click", function () {
      var em = emailInput.value.trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { setStatus("पहले ईमेल पता डालें। / Type your email first.", true); return; }
      setStatus("डेमो: पासवर्ड-रीसेट ईमेल भेजा गया " + em + " पर। / Demo: password-reset email sent to " + em + ".", false);
    });

    /* WhatsApp OTP */
    var otpOpen = false;
    var otpTimer = null;
    $("gateOtpToggle").addEventListener("click", function () {
      otpOpen = !otpOpen;
      $("gateWaPanel").hidden = !otpOpen;
      $("gateOtpToggle").setAttribute("aria-expanded", String(otpOpen));
    });
    if ($("gatePhone")) $("gatePhone").addEventListener("input", function () {
      $("gateBtnSendOtp").disabled = !consentEnabled() || $("gatePhone").value.replace(/\D/g, "").length !== 10;
    });
    if ($("gateOtpCode")) $("gateOtpCode").addEventListener("input", function () {
      $("gateBtnVerifyOtp").disabled = !consentEnabled() || $("gateOtpCode").value.trim().length !== 6;
    });
    $("gateBtnSendOtp").addEventListener("click", function () {
      var ph = $("gatePhone").value.replace(/\D/g, "");
      if (ph.length !== 10) { setStatus("10-अंकों का मोबाइल नंबर डालें। / Enter a 10-digit mobile number.", true); return; }
      setStatus("डेमो OTP भेजा गया +91 " + ph + " — कोड 123456 डालें। / Demo OTP sent — use code 123456.", false);
      var btn = $("gateBtnSendOtp"), left = 30;
      btn.disabled = true;
      clearInterval(otpTimer);
      otpTimer = setInterval(function () {
        left--;
        if (left <= 0) { clearInterval(otpTimer); btn.disabled = !consentEnabled(); btn.textContent = state.studyMedium !== "en" ? "OTP भेजें" : "Send OTP"; } else btn.textContent = left + "s";
      }, 1000);
    });
    $("gateBtnVerifyOtp").addEventListener("click", function () {
      if ($("gateOtpCode").value.trim() !== "123456") { setStatus("OTP मेल नहीं खाता (डेमो कोड 123456)। / OTP does not match (demo code 123456).", true); return; }
      setStatus("WhatsApp सत्यापित हुआ (डेमो)। / WhatsApp verified (demo).", false);
      state.studentName = state.studentName || "Student";
      state.auth = Object.assign(defaultState().auth, { configured: true, signedIn: true, consentAccepted: true, guestMode: false, displayName: state.studentName, provider: "whatsapp", recentName: state.studentName });
      saveState(true);
      broadcastToPortals({ type: "authResult" });
      updateChrome();
      setTimeout(function () { hidePreLoginGate(); toast("Signed in via WhatsApp OTP"); }, 600);
    });

    /* Guest browse */
    $("gateBtnGuest").addEventListener("click", function () {
      state.auth = Object.assign(defaultState().auth, { configured: true, signedIn: false, guestMode: true, provider: "", displayName: "Guest Student" });
      saveState(true);
      broadcastToPortals({ type: "authResult" });
      updateChrome();
      hidePreLoginGate();
      toast("Browsing as guest — sign in anytime from Settings.");
    });

    /* Theme / Lang on gate */
    $("gateBtnTheme").addEventListener("click", function () {
      var cur = String(state.themeMode || "abhyas-dark").toLowerCase();
      var isLight = cur.indexOf("light") !== -1 || cur === "sepia" || cur === "editorial";
      state.themeMode = isLight ? "abhyas-dark" : "abhyas-light";
      applyThemeAndScale();
      saveState(false);
      broadcastToPortals({ type: "applyTheme", themeMode: state.themeMode });
      applyGateLang();
    });
    $("gateBtnLang").addEventListener("click", function () {
      state.studyMedium = state.studyMedium === "en" ? "hi" : "en";
      saveState(false);
      applyGateLang();
      broadcastToPortals({ type: "syncFromNative", studyMedium: state.studyMedium });
      if (window.AndroidBridge && typeof window.AndroidBridge.setStudyMedium === "function") {
        try { window.AndroidBridge.setStudyMedium(state.studyMedium); } catch (_e) {}
      }
    });

    /* Download APK + GitHub links from gate */
    $("gateBtnDownloadApk").addEventListener("click", function () {
      openModal("Download Android App (APK)",
        '<div style="display:flex;flex-direction:column;gap:12px;">' +
        '<div class="msg-card"><div style="font-weight:700;margin-bottom:6px;">Latest release via GitHub</div>' +
        '<div style="font-size:12.5px;color:var(--muted);margin-bottom:8px;">AbhyasOS APK is published on GitHub Releases (tanveer97082/AbhyasOs).</div>' +
        '<a class="btn btn-primary" href="https://github.com/tanveer97082/AbhyasOs/releases/latest" target="_blank" rel="noopener noreferrer" style="text-decoration:none;display:inline-flex;align-items:center;justify-content:center;width:100%;">⬇ Download Latest APK</a>' +
        '<div class="page-sub" style="font-size:12px;margin-top:6px;">In the Android app, open Settings → Account &amp; App → "Check for App Updates" to check and install updates in-app.</div></div>' +
        '<a class="btn btn-sm" href="https://github.com/tanveer97082/AbhyasOs" target="_blank" rel="noopener noreferrer" style="text-decoration:none;display:inline-flex;align-items:center;gap:6px;">GitHub Repository ↗</a>' +
        '</div>');
    });
  }

  /* ==================== SESSION / LOGOUT SCREEN ==================== */
  function renderSessionScreen() {
    var cont = $("sessionContainer");
    if (!cont) return;
    var signedIn = !!(state.auth && state.auth.signedIn);
    var html = '';
    if (!signedIn) {
      html = '<div class="empty-state">No active session. Sign in from the gate or Settings → Account.</div>' +
        '<button type="button" class="btn btn-primary" id="sessionBtnSignIn" style="width:100%;margin-top:14px;">Sign In</button>';
      cont.innerHTML = html;
      var si = cont.querySelector("#sessionBtnSignIn");
      if (si) si.addEventListener("click", function () { $("screenSession").hidden = true; openAuthModal(); });
      return;
    }
    html += '<div class="msg-card"><div style="font-size:11px;font-weight:800;letter-spacing:.06em;color:var(--muted);text-transform:uppercase;margin-bottom:10px;">Active Session</div>' +
      '<div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">' +
      '<div class="avatar" style="width:40px;height:40px;font-size:15px;">' + esc((state.auth.displayName || state.studentName || "S").charAt(0).toUpperCase()) + '</div>' +
      '<div><div style="font-weight:700;">' + esc(state.auth.displayName || state.studentName || "Student") + '</div>' +
      '<div style="font-size:12px;color:var(--muted);">' + esc(state.auth.email || "session") + ' · ' + esc(state.auth.provider || "password") + '</div></div></div>' +
      '<div style="font-size:12.5px;color:var(--ink);margin-bottom:8px;">Role: <strong>' + esc(state.auth.role || "student") + '</strong>' + (state.auth.isAdmin ? ' (admin)' : '') + '</div>' +
      '<div style="font-size:12.5px;color:var(--ink);">UID: <strong>' + esc(state.auth.uid || "—") + '</strong></div>' +
      '<div style="font-size:12.5px;color:var(--ink);margin-top:6px;">Guest mode: <strong>' + (state.auth.guestMode ? "Yes" : "No") + '</strong></div>' +
      '</div>';
    html += '<div class="settings-card"><div class="settings-cat">SESSION ACTIONS</div>' +
      '<button type="button" class="setting-row" id="sessionBtnSync"><div class="drawer-row-main"><div class="drawer-row-title">Sync Progress with Cloud</div><div class="drawer-row-sub">Bookmarks, completed chapters &amp; test history</div></div><span class="chevron">›</span></button>' +
      '<button type="button" class="setting-row" id="sessionBtnExport"><div class="drawer-row-main"><div class="drawer-row-title">Export My Vault (JSON)</div><div class="drawer-row-sub">Download profile &amp; progress backup</div></div><span class="chevron">›</span></button>' +
      '<button type="button" class="setting-row" id="sessionBtnSignOut" style="color:var(--danger);"><div class="drawer-row-main"><div class="drawer-row-title">Sign Out</div><div class="drawer-row-sub">End session and return to sign-in gate</div></div><span class="chevron">›</span></button>' +
      '</div>';
    cont.innerHTML = html;
    cont.querySelector("#sessionBtnSync").addEventListener("click", function () {
      syncProgressWithPhp("both", false);
      $("screenSession").hidden = true;
    });
    cont.querySelector("#sessionBtnExport").addEventListener("click", function () {
      var blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url; a.download = "abhyasos-session-vault.json";
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      toast("Session vault exported");
    });
    cont.querySelector("#sessionBtnSignOut").addEventListener("click", function () {
      if (!confirm("साइन आउट करना चाहते हैं? आपकी लोकल प्रगति सुरक्षित रहेगी, साइन-इन गेट पर लौटेंगे। / Sign out? Your local progress stays saved; return to the sign-in gate.")) return;
      var csrf = (state.auth && state.auth.csrfToken) || "";
      var hdrs = { "X-Requested-With": "XMLHttpRequest" };
      if (csrf) hdrs["X-CSRF-Token"] = csrf;
      fetch("/api/auth/logout", { method: "POST", credentials: "same-origin", headers: hdrs }).catch(function () {});
      state.auth = defaultState().auth;
      state.auth.guestMode = true;
      saveState(true);
      broadcastToPortals({ type: "authResult" });
      updateChrome();
      $("screenSession").hidden = true;
      showPreLoginGate();
      toast("Signed out");
    });
  }

  /* Settings Screen (All 5 Android Categories) */
  function calcStorageKb() {
    var bytes = 0;
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        bytes += (k.length + (localStorage.getItem(k) || "").length) * 2;
      }
    } catch (_e) {}
    return (bytes / 1024).toFixed(1);
  }

  function renderSettings() {
    var cont = $("settingsContainer");
    if (!cont) return;
    var sec = runtime.openSettingsSection;
    var themeName = (THEMES.find(function (t) { return t.id === state.themeMode; }) || THEMES[0]).name;
    var storageKb = calcStorageKb();
    var fsActive = state.focusShield && state.focusShield.master;

    function row(key, title, sub, rightText) {
      return '<button type="button" class="setting-row" data-set-toggle="' + key + '">' +
        '<div class="drawer-row-main"><div class="drawer-row-title">' + esc(title) + '</div>' +
        '<div class="drawer-row-sub">' + esc(sub) + '</div></div>' +
        (rightText ? '<span class="card-meta" style="margin:0;">' + esc(rightText) + '</span>' : '') +
        '<span class="chevron">›</span></button>';
    }

    var html = '';
    /* 1. APPEARANCE */
    html += '<div class="settings-cat">APPEARANCE</div><div class="settings-card">';
    html += row("theme", "App Theme", "8 native Android reading themes", themeName);
    if (sec === "theme") {
      html += '<div class="setting-detail"><div class="swatch-grid">' +
        THEMES.map(function (t) {
          return '<button type="button" class="swatch-btn' + (state.themeMode === t.id ? " active" : "") + '" data-pick-theme="' + t.id + '">' +
            '<span class="swatch-dot" style="background:' + t.bg + ';box-shadow:inset 0 0 0 4px ' + t.accent + ';"></span>' +
            '<span>' + esc(t.name) + '</span></button>';
        }).join("") + '</div></div>';
    }
    html += row("accent", "Accent Color", "Highlight buttons and active borders", state.accentHex || "Default");
    if (sec === "accent") {
      html += '<div class="setting-detail"><div class="swatch-grid" style="margin-bottom:10px;">' +
        ACCENT_PRESETS.map(function (p) {
          return '<button type="button" class="swatch-btn' + ((state.accentHex || "") === p.hex ? " active" : "") + '" data-pick-accent="' + p.hex + '">' +
            '<span class="swatch-dot" style="background:' + (p.hex || "#10B981") + ';"></span><span>' + esc(p.label) + '</span></button>';
        }).join("") + '</div>' +
        '<div style="display:flex;gap:8px;align-items:center;">' +
        '<input type="color" id="setAccentPicker" value="' + esc(state.accentHex || "#10B981") + '" style="width:44px;height:40px;border:0;background:transparent;cursor:pointer;" />' +
        '<span class="card-meta" style="margin:0;">Custom accent hex</span></div></div>';
    }
    html += row("scale", "Text Size & Display Scale", "Adjust readability across app", state.uiScale + "%");
    if (sec === "scale") {
      html += '<div class="setting-detail"><div class="seg-row" style="width:100%;display:flex;">' +
        [90, 100, 112, 125].map(function (v) {
          return '<button type="button" class="seg-btn' + (Number(state.uiScale) === v ? " active" : "") + '" data-pick-scale="' + v + '" style="flex:1;">' + v + '%</button>';
        }).join("") + '</div></div>';
    }
    html += '</div>';

    /* 2. STUDY & OFFLINE LIBRARY */
    html += '<div class="settings-cat">STUDY &amp; OFFLINE LIBRARY</div><div class="settings-card">';
    html += '<button type="button" class="setting-row" id="setOpenSubjects"><div class="drawer-row-main"><div class="drawer-row-title">Class, Board &amp; Subjects</div>' +
      '<div class="drawer-row-sub">Class ' + esc(String(state.classLevel || "10th").replace(/th$/i, "")) + ' · ' + esc(state.board || "BSEB") + ' · ' + state.enabledSubjects.length + ' enabled</div></div><span class="chevron">›</span></button>';
    html += row("medium", "Study Medium", "Default language for notes & tests", state.studyMedium === "en" ? "English" : "हिंदी");
    if (sec === "medium") {
      html += '<div class="setting-detail"><div class="seg-row" style="width:100%;display:flex;">' +
        '<button type="button" class="seg-btn' + (state.studyMedium === "hi" ? " active" : "") + '" data-pick-med="hi" style="flex:1;">हिंदी माध्यम</button>' +
        '<button type="button" class="seg-btn' + (state.studyMedium === "en" ? " active" : "") + '" data-pick-med="en" style="flex:1;">English Medium</button>' +
        '</div></div>';
    }
    html += row("eval", "2M/5M Answer Evaluator", "Grading mode for subjective practice", state.evaluatorMode);
    if (sec === "eval") {
      html += '<div class="setting-detail"><div style="display:flex;flex-direction:column;gap:6px;">' +
        [["rubric", "NCERT Rubric (0 MB)"], ["local", "On-Device Small AI"], ["online", "Online AI"]].map(function (o) {
          return '<button type="button" class="swatch-btn' + (state.evaluatorMode === o[0] ? " active" : "") + '" data-pick-eval="' + o[0] + '">' + esc(o[1]) + '</button>';
        }).join("") + '</div></div>';
    }
    html += row("pack", "Offline Study Pack", "Bundled chapters & index stats", runtime.localChapters.length + " chapters");
    if (sec === "pack") {
      html += '<div class="setting-detail">Indexed Subjects: <strong>' + runtime.subjects.length + '</strong> · E-Books: <strong>' + Object.keys(runtime.ebooks).length + '</strong> · Local A4 Chapter JSONs: <strong>' + runtime.localChapters.length + '</strong>.</div>';
    }
    html += row("storage", "Storage Management", "Browser-local saved state & cache", storageKb + " KB");
    if (sec === "storage") {
      html += '<div class="setting-detail"><p style="margin:0 0 10px;">Local storage used: <strong>' + storageKb + ' KB</strong></p>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
        '<button type="button" class="btn btn-sm" id="btnClearCache">Clear Cache</button>' +
        '<button type="button" class="btn btn-sm btn-danger" id="btnResetStats">Reset Study Stats</button></div>' +
        '<div id="resetConfirmArea" hidden style="margin-top:10px;padding:10px;border:1px solid var(--danger);border-radius:10px;">' +
        '<div style="font-size:12px;margin-bottom:8px;">Clear analytics, completed chapters, and quick revision history?</div>' +
        '<div style="display:flex;gap:8px;"><button type="button" class="btn btn-sm btn-danger" id="btnConfirmReset">Yes, Reset</button>' +
        '<button type="button" class="btn btn-sm" id="btnCancelReset">Cancel</button></div></div></div>';
    }
    html += '</div>';

    /* 3. AI TUTOR & OPENCODE */
    html += '<div class="settings-cat">AI TUTOR &amp; OPENCODE</div><div class="settings-card">';
    html += row("opencode", "OpenCode Online AI", "Custom endpoint & model preference", state.openCodeEndpoint ? "Configured" : "Not set");
    if (sec === "opencode") {
      html += '<div class="setting-detail">' +
        '<div class="field"><label for="ocUrl">Endpoint URL (OpenCode / Gemini / OpenRouter / Groq)</label><input type="url" id="ocUrl" value="' + esc(state.openCodeEndpoint || "https://opencode.ai/zen/v1") + '" placeholder="https://opencode.ai/zen/v1" /></div>' +
        '<div class="field"><label for="ocModel">Model ID</label><input type="text" id="ocModel" value="' + esc(state.openCodeModel || "qwen3-coder") + '" /></div>' +
        '<div class="field"><label for="ocKey">API Key (optional, saved locally for live AI relay)</label><input type="password" id="ocKey" value="' + esc(state.openCodeApiKey || "") + '" placeholder="Paste key or leave blank for offline Study Coach" /></div>' +
        '<button type="button" class="btn btn-sm btn-primary" id="btnSaveOc">Save Preference</button></div>';
    }
    html += '<label class="setting-row"><div class="drawer-row-main"><div class="drawer-row-title">Floating AI Tutor Bubble</div><div class="drawer-row-sub">Show quick-explain toggle over study screens</div></div>' +
      '<span class="toggle"><input type="checkbox" id="setAiBubble"' + (state.floatingAiBubble ? " checked" : "") + ' /><span class="toggle-track"></span></span></label>';
    html += row("aitier", "Offline AI Model Tier", "On-device model size preference", state.aiModelTier === "standard" ? "Standard ~350 MB" : "Lite ~180 MB");
    if (sec === "aitier") {
      html += '<div class="setting-detail"><div class="seg-row" style="width:100%;display:flex;">' +
        '<button type="button" class="seg-btn' + (state.aiModelTier !== "standard" ? " active" : "") + '" data-pick-tier="lite" style="flex:1;">Lite (~180 MB)</button>' +
        '<button type="button" class="seg-btn' + (state.aiModelTier === "standard" ? " active" : "") + '" data-pick-tier="standard" style="flex:1;">Standard (~350 MB)</button>' +
        '</div></div>';
    }
    html += '</div>';

    /* 4. EXPERIENCE & FOCUS */
    html += '<div class="settings-cat">EXPERIENCE &amp; FOCUS</div><div class="settings-card">';
    html += '<label class="setting-row"><div class="drawer-row-main"><div class="drawer-row-title">Keep Screen Awake</div><div class="drawer-row-sub">Prevent sleep while reading A4 notes</div></div>' +
      '<span class="toggle"><input type="checkbox" id="setAwake"' + (state.keepScreenAwake ? " checked" : "") + ' /><span class="toggle-track"></span></span></label>';
    html += '<label class="setting-row"><div class="drawer-row-main"><div class="drawer-row-title">Haptic Feedback</div><div class="drawer-row-sub">Subtle vibration on MCQ option taps</div></div>' +
      '<span class="toggle"><input type="checkbox" id="setHaptic"' + (state.hapticFeedback ? " checked" : "") + ' /><span class="toggle-track"></span></span></label>';
    html += row("remind", "Study Reminders & Quiet Hours", state.quietStart + " – " + state.quietEnd, state.remindersEnabled ? "On" : "Off");
    if (sec === "remind") {
      html += '<div class="setting-detail">' +
        '<label style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;"><span>Daily Study Reminders</span>' +
        '<span class="toggle"><input type="checkbox" id="setRemOn"' + (state.remindersEnabled ? " checked" : "") + ' /><span class="toggle-track"></span></span></label>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">' +
        '<div class="field" style="margin:0;"><label for="setQuietS">Quiet Start</label><input type="time" id="setQuietS" value="' + esc(state.quietStart) + '" /></div>' +
        '<div class="field" style="margin:0;"><label for="setQuietE">Quiet End</label><input type="time" id="setQuietE" value="' + esc(state.quietEnd) + '" /></div></div>' +
        '<button type="button" class="btn btn-sm btn-primary" id="btnSaveRem">Save Schedule</button></div>';
    }
    html += '<button type="button" class="setting-row" id="setOpenFocus"><div class="drawer-row-main"><div class="drawer-row-title">Focus Shield</div>' +
      '<div class="drawer-row-sub">Reels &amp; Shorts blocker · Guardian PIN</div></div><span class="card-meta" style="margin:0;">' + (fsActive ? "Active" : "Off") + '</span><span class="chevron">›</span></button>';
    html += '</div>';

    /* 5. ACCOUNT & APP */
    html += '<div class="settings-cat">ACCOUNT &amp; APP</div><div class="settings-card">';
    html += '<button type="button" class="setting-row" id="setOpenAuth"><div class="drawer-row-main"><div class="drawer-row-title">' + (state.auth && state.auth.signedIn ? "Account (" + esc(state.auth.displayName || state.auth.email) + ")" : "Google Sign-In") + '</div>' +
      '<div class="drawer-row-sub">' + (state.auth && state.auth.signedIn ? "Manage local preview session" : "Sign in to sync profile") + '</div></div><span class="chevron">›</span></button>';
    html += '<button type="button" class="setting-row" id="setExportVault"><div class="drawer-row-main"><div class="drawer-row-title">Export Personal Vault (JSON)</div><div class="drawer-row-sub">Download profile, bookmarks &amp; progress</div></div><span class="chevron">›</span></button>';
    html += '<button type="button" class="setting-row" id="setImportVault"><div class="drawer-row-main"><div class="drawer-row-title">Restore Vault from JSON</div><div class="drawer-row-sub">Import a previously exported backup</div></div><span class="chevron">›</span></button>';
    html += '<button type="button" class="setting-row" id="setCheckUpdate"><div class="drawer-row-main"><div class="drawer-row-title">Check for App Updates</div><div class="drawer-row-sub">Reads update_router.json store config</div></div><span class="card-meta" style="margin:0;">v1.0</span><span class="chevron">›</span></button>';
    html += '<button type="button" class="setting-row" id="setCrashLog"><div class="drawer-row-main"><div class="drawer-row-title">Crash Diagnostics Log</div><div class="drawer-row-sub">Inspect browser session errors</div></div><span class="chevron">›</span></button>';
    html += '</div>';

    cont.innerHTML = html;

    cont.querySelectorAll("[data-set-toggle]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var key = btn.getAttribute("data-set-toggle");
        runtime.openSettingsSection = runtime.openSettingsSection === key ? "" : key;
        renderSettings();
      });
    });
    cont.querySelectorAll("[data-pick-theme]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.themeMode = btn.getAttribute("data-pick-theme");
        applyThemeAndScale();
        saveState(false);
        broadcastToPortals({ type: "applyTheme", themeMode: state.themeMode });
        renderSettings();
        toast("Theme updated");
      });
    });
    cont.querySelectorAll("[data-pick-accent]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.accentHex = btn.getAttribute("data-pick-accent");
        applyThemeAndScale();
        saveState(false);
        broadcastToPortals({ type: "applyTheme", themeMode: state.themeMode });
        renderSettings();
      });
    });
    var accPick = cont.querySelector("#setAccentPicker");
    if (accPick) {
      accPick.addEventListener("change", function () {
        state.accentHex = accPick.value;
        applyThemeAndScale();
        saveState(false);
        broadcastToPortals({ type: "applyTheme", themeMode: state.themeMode });
        renderSettings();
      });
    }
    cont.querySelectorAll("[data-pick-scale]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.uiScale = Number(btn.getAttribute("data-pick-scale")) || 100;
        applyThemeAndScale();
        saveState(false);
        renderSettings();
      });
    });
    cont.querySelectorAll("[data-pick-med]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.studyMedium = btn.getAttribute("data-pick-med") === "en" ? "en" : "hi";
        runtime.readerLang = state.studyMedium;
        saveState(true);
        renderSettings();
        toast("Study medium updated");
      });
    });
    cont.querySelectorAll("[data-pick-eval]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.evaluatorMode = btn.getAttribute("data-pick-eval");
        saveState(false);
        renderSettings();
      });
    });
    cont.querySelectorAll("[data-pick-tier]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.aiModelTier = btn.getAttribute("data-pick-tier");
        saveState(false);
        renderSettings();
      });
    });
    var saveOc = cont.querySelector("#btnSaveOc");
    if (saveOc) {
      saveOc.addEventListener("click", function () {
        state.openCodeEndpoint = cont.querySelector("#ocUrl").value.trim();
        state.openCodeModel = cont.querySelector("#ocModel").value.trim() || "qwen3-coder";
        var keyEl = cont.querySelector("#ocKey");
        if (keyEl) state.openCodeApiKey = keyEl.value.trim();
        saveState(false);
        renderSettings();
        toast("AI Tutor configuration saved");
      });
    }
    var saveRem = cont.querySelector("#btnSaveRem");
    if (saveRem) {
      saveRem.addEventListener("click", function () {
        state.remindersEnabled = cont.querySelector("#setRemOn").checked;
        state.quietStart = cont.querySelector("#setQuietS").value || "22:00";
        state.quietEnd = cont.querySelector("#setQuietE").value || "06:30";
        saveState(false);
        renderSettings();
        toast("Reminder schedule saved");
      });
    }
    cont.querySelector("#setOpenSubjects").addEventListener("click", openSubjectsPickerModal);
    cont.querySelector("#setAiBubble").addEventListener("change", function (e) {
      state.floatingAiBubble = e.target.checked;
      saveState(false);
      updateChrome();
    });
    cont.querySelector("#setAwake").addEventListener("change", function (e) {
      state.keepScreenAwake = e.target.checked;
      saveState(false);
    });
    cont.querySelector("#setHaptic").addEventListener("change", function (e) {
      state.hapticFeedback = e.target.checked;
      saveState(false);
    });
    cont.querySelector("#setOpenFocus").addEventListener("click", openFocusShieldModal);
    cont.querySelector("#setOpenAuth").addEventListener("click", openAuthModal);
    cont.querySelector("#setCrashLog").addEventListener("click", openCrashLogModal);

    var clearCacheBtn = cont.querySelector("#btnClearCache");
    if (clearCacheBtn) {
      clearCacheBtn.addEventListener("click", function () {
        runtime.activeChapterData = null;
        toast("Temporary reader cache cleared");
      });
    }
    var resetBtn = cont.querySelector("#btnResetStats");
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        cont.querySelector("#resetConfirmArea").hidden = false;
      });
    }
    var confirmReset = cont.querySelector("#btnConfirmReset");
    if (confirmReset) {
      confirmReset.addEventListener("click", function () {
        state.analytics = "{}";
        state.quickRevision = "{}";
        state.completed = "{}";
        saveState(true);
        renderSettings();
        toast("Study stats reset");
      });
    }
    var cancelReset = cont.querySelector("#btnCancelReset");
    if (cancelReset) {
      cancelReset.addEventListener("click", function () {
        cont.querySelector("#resetConfirmArea").hidden = true;
      });
    }

    cont.querySelector("#setExportVault").addEventListener("click", function () {
      var blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "abhyasos-vault-backup.json";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      toast("Vault backup downloaded");
    });
    cont.querySelector("#setImportVault").addEventListener("click", function () {
      $("restoreFileInput").click();
    });
    cont.querySelector("#setCheckUpdate").addEventListener("click", function () {
      fetch("./update_router.json")
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (cfg) {
          var stores = cfg && cfg.stores ? Object.keys(cfg.stores) : [];
          openModal("App Update Check",
            '<p style="margin:0 0 8px;">Installed preview version: <strong>v1.0 (web-preview)</strong></p>' +
            '<p class="page-sub" style="margin:0;">Router enabled: <strong>' + esc(cfg && cfg.globalOemRouterEnabled ? "Yes" : "No") + '</strong> · Configured stores: ' + esc(stores.join(", ") || "Standard APK") + '</p>');
        })
        .catch(function () { toast("Could not reach update_router.json"); });
    });
  }

  /* Student Profile Screen */
  function openProfileScreen() {
    $("profName").value = state.studentName || "Student";
    $("profClass").value = state.classLevel || "10th";
    $("profBoard").value = state.board || "BSEB";
    $("profStream").value = state.stream || "pcmb";
    $("profDistrict").value = state.district || "Patna";
    $("profState").value = state.studentState || "Bihar";
    $("profGoal").value = Number(state.dailyTargetGoal) || 3;
    $("screenProfile").hidden = false;
  }

  /* Official Notices Screen */
  function renderNotices() {
    var cont = $("noticesContainer");
    if (!cont) return;
    var readSet = {};
    (state.readNotices || []).forEach(function (id) { readSet[id] = true; });
    if (!runtime.notices.length) {
      cont.innerHTML = '<div class="empty-state">No official board notices loaded.</div>';
      return;
    }
    var html = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;gap:8px;flex-wrap:wrap;">' +
      '<div class="card-meta" style="margin:0;">' + runtime.notices.length + ' official notices · ' + unreadNoticesCount() + ' unread</div>' +
      '<button type="button" class="btn btn-sm" id="btnMarkAllNoticesRead">Mark All Read</button></div>';

    html += runtime.notices.map(function (n) {
      var isRead = !!readSet[n.id];
      var title = (state.studyMedium === "en" && n.titleEn) ? n.titleEn : (n.titleHi || n.titleEn || n.id);
      var meta = [n.circularNo, n.issuedDate, n.category, n.officialSource].filter(Boolean).join(" · ");
      return '<div class="msg-card">' +
        '<div class="msg-meta"><span style="font-weight:700;color:' + (isRead ? "var(--muted)" : "var(--brand)") + ';">' + (isRead ? "Read" : "Unread") + '</span><span>' + esc(n.issuedDate || "") + '</span></div>' +
        '<div style="font-size:14px;font-weight:700;margin-bottom:4px;line-height:1.4;">' + esc(title) + '</div>' +
        '<div class="card-meta" style="white-space:normal;margin-bottom:10px;">' + esc(meta) + '</div>' +
        (isRead ? '' : '<button type="button" class="btn btn-sm" data-read-nid="' + esc(n.id) + '">Mark Read</button>') +
        '</div>';
    }).join("");
    cont.innerHTML = html;

    var markAll = cont.querySelector("#btnMarkAllNoticesRead");
    if (markAll) {
      markAll.addEventListener("click", function () {
        state.readNotices = runtime.notices.map(function (n) { return n.id; });
        saveState(false);
        updateChrome();
        renderNotices();
        toast("All notices marked read");
      });
    }
    cont.querySelectorAll("[data-read-nid]").forEach(function (b) {
      b.addEventListener("click", function () {
        var nid = b.getAttribute("data-read-nid");
        if (state.readNotices.indexOf(nid) === -1) state.readNotices.push(nid);
        saveState(false);
        updateChrome();
        renderNotices();
      });
    });
  }

  /* Dedicated Test History & Analytics Engine */
  function getSubjectMetaInfo(subjectId) {
    var sid = String(subjectId || "").toLowerCase();
    var map = {
      mathematics: { name: "Mathematics", hindi: "गणित", icon: "📐", color: "#3B82F6" },
      physics: { name: "Physics", hindi: "भौतिक विज्ञान", icon: "⚡", color: "#8B5CF6" },
      chemistry: { name: "Chemistry", hindi: "रसायन विज्ञान", icon: "🧪", color: "#EC4899" },
      biology: { name: "Biology", hindi: "जीव विज्ञान", icon: "🧬", color: "#10B981" },
      hindi: { name: "Hindi", hindi: "हिंदी", icon: "📖", color: "#F59E0B" },
      english: { name: "English", hindi: "अंग्रेजी", icon: "🔤", color: "#06B6D4" },
      urdu: { name: "Urdu", hindi: "उर्दू", icon: "📜", color: "#14B8A6" },
      socialscience: { name: "Social Science", hindi: "सामाजिक विज्ञान", icon: "🌍", color: "#F97316" },
      sanskrit: { name: "Sanskrit", hindi: "संस्कृत", icon: "🕉️", color: "#A855F7" }
    };
    for (var k in map) {
      if (sid.indexOf(k) !== -1) return map[k];
    }
    return { name: sid ? (sid.charAt(0).toUpperCase() + sid.slice(1)) : "General", hindi: sid, icon: "📝", color: "#10B981" };
  }

  function loadTestHistoryData() {
    var list = [];
    var seen = {};

    var tryParseArr = function (raw) {
      if (!raw) return [];
      try {
        var obj = typeof raw === "string" ? JSON.parse(raw) : raw;
        if (Array.isArray(obj)) return obj;
        if (obj && Array.isArray(obj.history)) return obj.history;
        if (obj && Array.isArray(obj.tests)) return obj.tests;
      } catch (_e) {}
      return [];
    };

    var sources = [
      tryParseArr(localStorage.getItem("bseb_notes_studio_analytics_v2")),
      tryParseArr(localStorage.getItem("bseb_notes_studio_analytics_v1")),
      tryParseArr(localStorage.getItem("abhyasos_attempt_history_v1")),
      tryParseArr(state.analytics)
    ];

    sources.forEach(function (src) {
      src.forEach(function (item) {
        if (!item || typeof item !== "object") return;
        var id = String(item.id || item.timestampIso || item.date || Math.random());
        if (seen[id]) return;
        seen[id] = true;

        var subId = String(item.subjectId || item.subject_id || "mathematics").toLowerCase();
        var subInfo = getSubjectMetaInfo(subId);
        var earned = item.totalEarned != null ? Number(item.totalEarned) : (item.score != null ? Number(item.score) : 0);
        var maxM = item.totalMax != null ? Number(item.totalMax) : (item.maxMarks || item.maxScore || 50);
        var pct = item.percentage != null ? Math.round(Number(item.percentage)) : (maxM > 0 ? Math.round(earned / maxM * 100) : 0);
        pct = Math.max(0, Math.min(100, isNaN(pct) ? 0 : pct));

        var timeNum = 0;
        if (item.timestampIso) timeNum = Date.parse(item.timestampIso) || 0;
        else if (item.date) timeNum = Date.parse(item.date) || 0;
        else if (item.timestamp) timeNum = Number(item.timestamp) || 0;

        var dateStr = item.date || "";
        if (!dateStr && timeNum) {
          try {
            var d = new Date(timeNum);
            dateStr = d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
          } catch (_e) { dateStr = "Recent"; }
        }

        var qCount = item.questionCount || (item.mcqMax ? (item.mcqMax + (item.subjMax ? 5 : 0)) : 35);

        list.push({
          id: id,
          title: item.title || item.testTitle || (subInfo.name + " " + (item.modeLabel || "Practice Test")),
          subjectId: subId,
          subjectName: subInfo.name,
          subjectHindi: subInfo.hindi,
          icon: subInfo.icon,
          color: subInfo.color,
          date: dateStr || "Recent Attempt",
          timestamp: timeNum,
          earned: earned,
          max: maxM,
          percentage: pct,
          durationMin: item.durationMin || item.duration || 45,
          mode: item.modeLabel || item.modeTag || "Practice Test",
          qCount: qCount,
          raw: item
        });
      });
    });

    if (!list.length && !runtime.analyticsExplicitlyCleared) {
      seedDemoTestHistory(true);
      return loadTestHistoryData();
    }

    return list;
  }

  function seedDemoTestHistory(silent) {
    runtime.analyticsExplicitlyCleared = false;
    var now = Date.now();
    var day = 86400000;
    var demoRecords = [
      {
        id: "demo_test_1",
        title: "Mathematics · Full Mock Test (Board Pattern 2027)",
        subjectId: "mathematics",
        date: new Date(now - 1 * day).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }),
        timestampIso: new Date(now - 1 * day).toISOString(),
        totalEarned: 44,
        totalMax: 50,
        percentage: 88,
        durationMin: 45,
        modeLabel: "Official Mock",
        questionCount: 40
      },
      {
        id: "demo_test_2",
        title: "Biology · Genetics & Reproduction Specimen Test",
        subjectId: "biology",
        date: new Date(now - 2 * day).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }),
        timestampIso: new Date(now - 2 * day).toISOString(),
        totalEarned: 46,
        totalMax: 50,
        percentage: 92,
        durationMin: 40,
        modeLabel: "Unit Drill",
        questionCount: 35
      },
      {
        id: "demo_test_3",
        title: "Chemistry · Organic Reactions & Solutions Practice",
        subjectId: "chemistry",
        date: new Date(now - 4 * day).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }),
        timestampIso: new Date(now - 4 * day).toISOString(),
        totalEarned: 39,
        totalMax: 50,
        percentage: 78,
        durationMin: 35,
        modeLabel: "Practice Set",
        questionCount: 35
      },
      {
        id: "demo_test_4",
        title: "Physics · Ray Optics & Current Electricity Sprint",
        subjectId: "physics",
        date: new Date(now - 6 * day).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }),
        timestampIso: new Date(now - 6 * day).toISOString(),
        totalEarned: 34,
        totalMax: 50,
        percentage: 68,
        durationMin: 30,
        modeLabel: "Speed Drill",
        questionCount: 30
      },
      {
        id: "demo_test_5",
        title: "Hindi · Grammar, Essay & Literature Model Paper",
        subjectId: "hindi",
        date: new Date(now - 8 * day).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }),
        timestampIso: new Date(now - 8 * day).toISOString(),
        totalEarned: 42,
        totalMax: 50,
        percentage: 84,
        durationMin: 40,
        modeLabel: "Model Paper",
        questionCount: 40
      }
    ];

    try {
      var current = {};
      try { current = JSON.parse(localStorage.getItem("bseb_notes_studio_analytics_v2") || "{}"); } catch (_e) {}
      if (!Array.isArray(current.history)) current.history = [];
      current.history = demoRecords.concat(current.history);
      localStorage.setItem("bseb_notes_studio_analytics_v2", JSON.stringify(current));
    } catch (_e) {}

    if (!silent) {
      toast("Sample test history loaded");
      renderAnalyticsScreen();
    }
  }

  function clearTestHistory() {
    runtime.analyticsExplicitlyCleared = true;
    try {
      var current = {};
      try { current = JSON.parse(localStorage.getItem("bseb_notes_studio_analytics_v2") || "{}"); } catch (_e) {}
      current.history = [];
      localStorage.setItem("bseb_notes_studio_analytics_v2", JSON.stringify(current));
      localStorage.removeItem("abhyasos_attempt_history_v1");
      if (state.analytics && state.analytics !== "{}") {
        try {
          var sa = JSON.parse(state.analytics);
          sa.history = [];
          state.analytics = JSON.stringify(sa);
          saveState(false);
        } catch (_e) {}
      }
    } catch (_e) {}
    toast("Test history reset");
    renderAnalyticsScreen();
  }

  function renderAnalyticsScreen() {
    var cont = $("analyticsContainer");
    if (!cont) return;

    var allRecords = loadTestHistoryData();
    var totalTests = allRecords.length;
    var avgAccuracy = totalTests > 0 ? Math.round(allRecords.reduce(function (sum, r) { return sum + r.percentage; }, 0) / totalTests) : 0;
    var totalQuestions = allRecords.reduce(function (sum, r) { return sum + (r.qCount || 35); }, 0);
    var bestRecord = allRecords.slice().sort(function (a, b) { return b.percentage - a.percentage; })[0];
    var bestScore = bestRecord ? (bestRecord.percentage + "% · " + bestRecord.subjectName) : "—";

    var activeTab = runtime.analyticsActiveTab || "records";
    var subFilter = runtime.analyticsSubFilter || "all";
    var sortOrder = runtime.analyticsSort || "latest";

    var html = '';

    /* 1. Header Hero Banner */
    html += '<div class="analytics-hero-banner">' +
      '<div class="analytics-hero-left">' +
        '<div class="analytics-hero-title">📊 Performance Analytics</div>' +
        '<div class="analytics-hero-sub">Mock test scores, accuracy trends &amp; subject mastery at a glance.</div>' +
      '</div>' +
      '<div class="analytics-hero-actions">' +
        (totalTests > 0 ? '<button type="button" class="btn btn-sm" id="btnAnalyticsReset" title="Reset test history">Reset</button>' : '<button type="button" class="btn btn-sm" id="btnAnalyticsLoadDemo">Load Demo</button>') +
        '<button type="button" class="btn btn-sm btn-primary" id="btnAnalyticsNewTest">+ Start Test</button>' +
      '</div>' +
    '</div>';

    /* 2. Top KPI Summary Grid */
    html += '<div class="kpi-grid">' +
      '<div class="kpi-card">' +
        '<div class="kpi-label">Tests Completed</div>' +
        '<div class="kpi-value">' + totalTests + '</div>' +
        '<div class="kpi-sub">' + (totalTests > 0 ? 'Full mocks & drills' : 'No tests taken yet') + '</div>' +
      '</div>' +
      '<div class="kpi-card kpi-blue">' +
        '<div class="kpi-label">Avg. Accuracy</div>' +
        '<div class="kpi-value" style="color:' + (avgAccuracy >= 75 ? 'var(--brand)' : avgAccuracy >= 50 ? 'var(--warn)' : 'var(--danger)') + ';">' + (totalTests > 0 ? (avgAccuracy + '%') : '—') + '</div>' +
        '<div class="kpi-sub">' + (totalTests > 0 ? (avgAccuracy >= 75 ? '🌟 High Mastery' : '⚡ Developing') : 'Based on attempts') + '</div>' +
      '</div>' +
      '<div class="kpi-card kpi-amber">' +
        '<div class="kpi-label">Questions Solved</div>' +
        '<div class="kpi-value">' + (totalTests > 0 ? totalQuestions : '0') + '</div>' +
        '<div class="kpi-sub">MCQs &amp; subjective drills</div>' +
      '</div>' +
      '<div class="kpi-card kpi-purple">' +
        '<div class="kpi-label">Top Performance</div>' +
        '<div class="kpi-value" style="font-size:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(bestScore) + '</div>' +
        '<div class="kpi-sub">' + (bestRecord ? 'Best recorded score' : 'Benchmark your score') + '</div>' +
      '</div>' +
    '</div>';

    /* 3. Sub-Tabs */
    html += '<div class="analytics-nav-tabs" role="tablist">' +
      '<button type="button" class="analytics-tab-btn' + (activeTab === "records" ? " active" : "") + '" data-tab-id="records">📝 Records (' + totalTests + ')</button>' +
      '<button type="button" class="analytics-tab-btn' + (activeTab === "subjects" ? " active" : "") + '" data-tab-id="subjects">📊 Subjects</button>' +
      '<button type="button" class="analytics-tab-btn' + (activeTab === "insights" ? " active" : "") + '" data-tab-id="insights">🎯 Focus Tips</button>' +
    '</div>';

    /* Tab Content */
    if (activeTab === "records") {
      /* Filter Chips + Sort Row */
      var filterSubjects = [
        { id: "all", label: "All Subjects" },
        { id: "mathematics", label: "Maths" },
        { id: "physics", label: "Physics" },
        { id: "chemistry", label: "Chemistry" },
        { id: "biology", label: "Biology" },
        { id: "hindi", label: "Hindi" },
        { id: "english", label: "English" },
        { id: "urdu", label: "Urdu" }
      ];

      html += '<div class="analytics-filter-row">' +
        '<div class="sub-chips-wrap">' +
          filterSubjects.map(function (fs) {
            return '<button type="button" class="sub-chip' + (subFilter === fs.id ? ' active' : '') + '" data-filter-sub="' + esc(fs.id) + '">' + esc(fs.label) + '</button>';
          }).join('') +
        '</div>' +
        '<div class="analytics-sort-bar">' +
          '<span class="analytics-count-lbl">' + allRecords.filter(function (r) { return subFilter === "all" || r.subjectId.indexOf(subFilter) !== -1; }).length + ' tests</span>' +
          '<div style="display:flex;align-items:center;gap:6px;">' +
            '<span style="font-size:11px;color:var(--muted);font-weight:700;">Sort:</span>' +
            '<select id="selectAnalyticsSort" class="drawer-class-select" style="padding:4px 8px;font-size:11.5px;border-radius:8px;">' +
              '<option value="latest"' + (sortOrder === "latest" ? " selected" : "") + '>Latest</option>' +
              '<option value="highest"' + (sortOrder === "highest" ? " selected" : "") + '>Highest %</option>' +
              '<option value="lowest"' + (sortOrder === "lowest" ? " selected" : "") + '>Lowest %</option>' +
            '</select>' +
          '</div>' +
        '</div>' +
      '</div>';

      /* Filtered records */
      var displayRecords = allRecords.filter(function (r) {
        if (subFilter === "all") return true;
        return r.subjectId.indexOf(subFilter) !== -1;
      });

      if (sortOrder === "highest") {
        displayRecords.sort(function (a, b) { return b.percentage - a.percentage; });
      } else if (sortOrder === "lowest") {
        displayRecords.sort(function (a, b) { return a.percentage - b.percentage; });
      } else {
        displayRecords.sort(function (a, b) { return (b.timestamp || 0) - (a.timestamp || 0); });
      }

      if (!displayRecords.length) {
        if (!totalTests) {
          html += '<div class="empty-state" style="padding:32px 16px;text-align:center;background:var(--surface);border:1px solid var(--border);border-radius:14px;">' +
            '<div style="font-size:40px;margin-bottom:10px;">🎯</div>' +
            '<div style="font-weight:800;font-size:16px;color:var(--ink);margin-bottom:6px;">No Test Records Yet</div>' +
            '<p style="color:var(--muted);font-size:13px;max-width:440px;margin:0 auto 16px auto;line-height:1.45;">' +
              'Attempt mock tests and practice sets in the Tests &amp; Sets section to see your detailed score analytics, speed breakdown, and accuracy metrics here.' +
            '</p>' +
            '<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">' +
              '<button type="button" class="btn btn-primary" id="btnAnalyticsGoToTests">Start Practice Test</button>' +
              '<button type="button" class="btn" id="btnAnalyticsLoadDemo">Load Sample Data</button>' +
            '</div>' +
          '</div>';
        } else {
          html += '<div class="empty-state" style="padding:24px 16px;text-align:center;background:var(--surface);border:1px solid var(--border);border-radius:14px;">' +
            '<div style="font-weight:700;font-size:14px;color:var(--ink);margin-bottom:4px;">No tests found for ' + esc(subFilter) + '</div>' +
            '<p style="color:var(--muted);font-size:12.5px;margin-bottom:12px;">Try switching to "All Subjects" or take a new test.</p>' +
            '<button type="button" class="btn btn-sm btn-primary" data-action="practice-sub" data-sub="' + esc(subFilter) + '">Practice ' + esc(subFilter) + ' Now</button>' +
          '</div>';
        }
      } else {
        html += '<div class="test-cards-list">';
        displayRecords.forEach(function (rec) {
          var accClass = rec.percentage >= 75 ? "high" : rec.percentage >= 50 ? "mid" : "low";
          var barColor = rec.percentage >= 75 ? "var(--brand)" : rec.percentage >= 50 ? "var(--warn)" : "var(--danger)";
          html += '<div class="test-record-card acc-' + accClass + '">' +
            '<div class="test-record-head">' +
              '<div class="test-sub-tag">' +
                '<span class="test-sub-icon-badge">' + rec.icon + '</span>' +
                '<span>' + esc(rec.subjectName) + '</span>' +
              '</div>' +
              '<div class="test-meta-unboxed">' +
                '<span>' + esc(rec.mode) + '</span>' +
                '<span aria-hidden="true">·</span>' +
                '<span>' + esc(rec.date) + '</span>' +
              '</div>' +
            '</div>' +
            '<div class="test-record-title">' + esc(rec.title) + '</div>' +
            '<div class="test-score-row">' +
              '<div class="test-score-display">' +
                '<span class="test-score-num">' + rec.earned + '</span>' +
                '<span class="test-score-denom">/ ' + rec.max + ' Marks</span>' +
              '</div>' +
              '<span class="test-accuracy-text ' + accClass + '">' + rec.percentage + '%</span>' +
            '</div>' +
            '<div class="test-progress-bar-wrap">' +
              '<div class="test-progress-bar-fill" style="width:' + rec.percentage + '%;background:' + barColor + ';"></div>' +
            '</div>' +
            '<div class="test-record-foot">' +
              '<div class="test-foot-meta">' +
                '<span>⏱ ' + rec.durationMin + 'm</span>' +
                '<span>📝 ' + rec.qCount + ' Qs</span>' +
              '</div>' +
              '<button type="button" class="btn btn-sm btn-primary" data-action="practice-sub" data-sub="' + esc(rec.subjectId) + '">Retake →</button>' +
            '</div>' +
          '</div>';
        });
        html += '</div>';
      }
    } else if (activeTab === "subjects") {
      /* Tab 2: Subject Breakdown */
      var keySubjects = [
        { id: "mathematics", name: "Mathematics", hindi: "गणित", icon: "📐" },
        { id: "physics", name: "Physics", hindi: "भौतिक विज्ञान", icon: "⚡" },
        { id: "chemistry", name: "Chemistry", hindi: "रसायन विज्ञान", icon: "🧪" },
        { id: "biology", name: "Biology", hindi: "जीव विज्ञान", icon: "🧬" },
        { id: "hindi", name: "Hindi", hindi: "हिंदी", icon: "📖" },
        { id: "english", name: "English", hindi: "अंग्रेजी", icon: "🔤" },
        { id: "urdu", name: "Urdu", hindi: "उर्दू", icon: "📜" },
        { id: "socialscience", name: "Social Science", hindi: "सामाजिक विज्ञान", icon: "🌍" }
      ];

      html += '<div class="subject-perf-grid">';
      keySubjects.forEach(function (ks) {
        var subAttempts = allRecords.filter(function (r) { return r.subjectId.indexOf(ks.id) !== -1; });
        var count = subAttempts.length;
        var avg = count > 0 ? Math.round(subAttempts.reduce(function (s, r) { return s + r.percentage; }, 0) / count) : 0;
        var tag = count === 0 ? "unattempted" : avg >= 80 ? "mastered" : avg >= 60 ? "developing" : "focus";
        var tagLabel = count === 0 ? "Unattempted" : avg >= 80 ? "Mastered (Strong)" : avg >= 60 ? "Developing" : "Needs Revision";
        var barColor = count === 0 ? "var(--border)" : avg >= 80 ? "var(--brand)" : avg >= 60 ? "var(--warn)" : "var(--danger)";

        html += '<div class="subject-perf-card">' +
          '<div class="subject-perf-head">' +
            '<div class="subject-perf-title"><span>' + ks.icon + '</span><span>' + esc(ks.name) + '</span></div>' +
            '<span class="subject-mastery-tag ' + tag + '">' + tagLabel + '</span>' +
          '</div>' +
          '<div style="font-size:12px;color:var(--muted);">' + esc(ks.hindi) + '</div>' +
          '<div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:2px;">' +
            '<span style="font-size:12.5px;color:var(--muted);">' + count + ' test' + (count === 1 ? '' : 's') + ' attempted</span>' +
            '<span style="font-size:15px;font-weight:800;color:var(--ink);">' + (count > 0 ? (avg + '% Avg') : '—') + '</span>' +
          '</div>' +
          '<div class="test-progress-bar-wrap">' +
            '<div class="test-progress-bar-fill" style="width:' + (count > 0 ? avg : 0) + '%;background:' + barColor + ';"></div>' +
          '</div>' +
          '<button type="button" class="btn btn-sm" style="margin-top:4px;" data-action="practice-sub" data-sub="' + esc(ks.id) + '">Practice ' + esc(ks.name) + ' →</button>' +
        '</div>';
      });
      html += '</div>';
    } else if (activeTab === "insights") {
      /* Tab 3: Strengths & Focus */
      var masteredSubs = [];
      var focusSubs = [];
      var checkedMap = {};

      allRecords.forEach(function (r) {
        if (!checkedMap[r.subjectId]) {
          checkedMap[r.subjectId] = { name: r.subjectName, icon: r.icon, total: 0, sum: 0 };
        }
        checkedMap[r.subjectId].total++;
        checkedMap[r.subjectId].sum += r.percentage;
      });

      for (var sid in checkedMap) {
        var item = checkedMap[sid];
        var sAvg = Math.round(item.sum / item.total);
        if (sAvg >= 75) masteredSubs.push({ name: item.name, icon: item.icon, avg: sAvg });
        else focusSubs.push({ name: item.name, icon: item.icon, avg: sAvg });
      }

      html += '<div class="insights-card">' +
        '<div class="insights-head" style="color:var(--brand);">' +
          '<span>🌟</span><span>Identified Strengths &amp; High Accuracy</span>' +
        '</div>' +
        (masteredSubs.length ? masteredSubs.map(function (ms) {
          return '<div class="insights-item">' +
            '<span style="font-size:18px;">' + ms.icon + '</span>' +
            '<div>' +
              '<div style="font-weight:700;color:var(--ink);">' + esc(ms.name) + ' · ' + ms.avg + '% Accuracy</div>' +
              '<div style="font-size:12px;color:var(--muted);">Consistent speed and strong conceptual grasp. Maintain periodic revision.</div>' +
            '</div>' +
          '</div>';
        }).join('') : '<div style="font-size:13px;color:var(--muted);padding:8px 0;">Complete tests with &ge; 75% accuracy to unlock strength highlights.</div>') +
      '</div>';

      html += '<div class="insights-card">' +
        '<div class="insights-head" style="color:var(--warn);">' +
          '<span>🎯</span><span>Priority Focus &amp; Revision Recommendations</span>' +
        '</div>' +
        (focusSubs.length ? focusSubs.map(function (fs) {
          return '<div class="insights-item">' +
            '<span style="font-size:18px;">' + fs.icon + '</span>' +
            '<div>' +
              '<div style="font-weight:700;color:var(--ink);">' + esc(fs.name) + ' · ' + fs.avg + '% Score</div>' +
              '<div style="font-size:12px;color:var(--muted);">Focus on Section A objective MCQs, review chapter formula sheets, and take a 10-question sprint.</div>' +
            '</div>' +
          '</div>';
        }).join('') : '<div style="font-size:13px;color:var(--muted);padding:8px 0;">No critical weak areas identified! Continue daily practice sets.</div>') +
      '</div>';

      html += '<div class="insights-card">' +
        '<div class="insights-head" style="color:var(--ink);">' +
          '<span>💡</span><span>Board Examination Strategy Tips</span>' +
        '</div>' +
        '<div class="insights-item">' +
          '<span style="font-size:16px;">⏱️</span>' +
          '<div>' +
            '<div style="font-weight:700;color:var(--ink);">Master 40-Second Elimination</div>' +
            '<div style="font-size:12px;color:var(--muted);">BSEB Section A provides choice in MCQs (e.g., 50 to answer out of 100). Skip uncertain questions immediately to secure 100% in familiar topics.</div>' +
          '</div>' +
        '</div>' +
        '<div class="insights-item">' +
          '<span style="font-size:16px;">📚</span>' +
          '<div>' +
            '<div style="font-weight:700;color:var(--ink);">Review A4 Chapter Notes Before Mock Tests</div>' +
            '<div style="font-size:12px;color:var(--muted);">Skim through key definitions, SI units, and chemical equations in the Notes tab before beginning timed tests.</div>' +
          '</div>' +
        '</div>' +
        '<div class="insights-item">' +
          '<span style="font-size:16px;">🔥</span>' +
          '<div>' +
            '<div style="font-weight:700;color:var(--ink);">Daily Consistency Beats Last-Minute Cramming</div>' +
            '<div style="font-size:12px;color:var(--muted);">Solving just 1 test or sprint per day keeps your study streak active and builds examination stamina.</div>' +
          '</div>' +
        '</div>' +
      '</div>';
    }

    cont.innerHTML = html;

    /* Attach Events */
    var btnNewTest = cont.querySelector("#btnAnalyticsNewTest");
    if (btnNewTest) {
      btnNewTest.addEventListener("click", function () {
        $("screenAnalytics").hidden = true;
        switchTab("tests");
      });
    }

    var btnGoToTests = cont.querySelector("#btnAnalyticsGoToTests");
    if (btnGoToTests) {
      btnGoToTests.addEventListener("click", function () {
        $("screenAnalytics").hidden = true;
        switchTab("tests");
      });
    }

    var btnLoadDemo = cont.querySelector("#btnAnalyticsLoadDemo");
    if (btnLoadDemo) {
      btnLoadDemo.addEventListener("click", seedDemoTestHistory);
    }

    var btnReset = cont.querySelector("#btnAnalyticsReset");
    if (btnReset) {
      btnReset.addEventListener("click", function () {
        if (confirm("Are you sure you want to reset your test history records?")) {
          clearTestHistory();
        }
      });
    }

    cont.querySelectorAll(".analytics-tab-btn").forEach(function (tb) {
      tb.addEventListener("click", function () {
        runtime.analyticsActiveTab = tb.getAttribute("data-tab-id") || "records";
        renderAnalyticsScreen();
      });
    });

    cont.querySelectorAll(".sub-chip").forEach(function (sc) {
      sc.addEventListener("click", function () {
        runtime.analyticsSubFilter = sc.getAttribute("data-filter-sub") || "all";
        renderAnalyticsScreen();
      });
    });

    var selSort = cont.querySelector("#selectAnalyticsSort");
    if (selSort) {
      selSort.addEventListener("change", function () {
        runtime.analyticsSort = selSort.value || "latest";
        renderAnalyticsScreen();
      });
    }

    cont.querySelectorAll("[data-action='practice-sub']").forEach(function (btn) {
      btn.addEventListener("click", function () {
        $("screenAnalytics").hidden = true;
        switchTab("tests");
      });
    });
  }

  /* Dedicated Official Syllabus & Examination Calendar Engine */
  var OFFICIAL_SYLLABUS_MAP = {
    mathematics: {
      name: "Mathematics",
      hindi: "गणित",
      code: "110",
      icon: "📐",
      fullMarks: 100,
      theoryMarks: 100,
      practicalMarks: 0,
      secA: "100 MCQs (Answer 50) · 50 Marks",
      secB: "30 Short Qs (Answer 15) · 30 Marks",
      secC: "8 Long Qs (Answer 4) · 20 Marks",
      units: [
        { name: "Unit 1: Relations & Functions (संबंध एवं फलन)", marks: 10, chapters: ["Relations & Functions", "Inverse Trigonometric Functions"] },
        { name: "Unit 2: Algebra (बीजगणित)", marks: 13, chapters: ["Matrices", "Determinants"] },
        { name: "Unit 3: Calculus (कलन)", marks: 44, chapters: ["Continuity & Differentiability", "Application of Derivatives", "Integrals", "Application of Integrals", "Differential Equations"] },
        { name: "Unit 4: Vectors & 3D Geometry (सदिश एवं त्रिविमीय ज्यामिति)", marks: 17, chapters: ["Vector Algebra", "Three Dimensional Geometry"] },
        { name: "Unit 5: Linear Programming (रैखिक प्रोग्रामन)", marks: 6, chapters: ["Linear Programming Problems"] },
        { name: "Unit 6: Probability (प्रायिकता)", marks: 10, chapters: ["Probability & Bayes Theorem"] }
      ]
    },
    physics: {
      name: "Physics",
      hindi: "भौतिक विज्ञान",
      code: "117",
      icon: "⚡",
      fullMarks: 100,
      theoryMarks: 70,
      practicalMarks: 30,
      secA: "70 MCQs (Answer 35) · 35 Marks",
      secB: "20 Short Qs (Answer 10) · 20 Marks",
      secC: "6 Long Qs (Answer 3) · 15 Marks",
      units: [
        { name: "Unit 1: Electrostatics (स्थिर वैद्युतिकी)", marks: 8, chapters: ["Electric Charges and Fields", "Electrostatic Potential and Capacitance"] },
        { name: "Unit 2: Current Electricity (धारा विद्युत)", marks: 7, chapters: ["Current Electricity & Ohm's Law"] },
        { name: "Unit 3: Magnetic Effects & Magnetism (धारा का चुंबकीय प्रभाव)", marks: 8, chapters: ["Moving Charges and Magnetism", "Magnetism and Matter"] },
        { name: "Unit 4: EMI & Alternating Currents (विद्युत चुंबकीय प्रेरण व प्रत्यावर्ती धारा)", marks: 8, chapters: ["Electromagnetic Induction", "Alternating Current"] },
        { name: "Unit 5: EM Waves & Optics (विद्युत चुंबकीय तरंगें एवं प्रकाशिकी)", marks: 14, chapters: ["Electromagnetic Waves", "Ray Optics and Optical Instruments", "Wave Optics"] },
        { name: "Unit 6: Dual Nature of Radiation & Matter (विकिरण तथा द्रव्य की द्वैत प्रकृति)", marks: 4, chapters: ["Dual Nature of Radiation and Matter"] },
        { name: "Unit 7: Atoms & Nuclei (परमाणु एवं नाभिक)", marks: 6, chapters: ["Atoms", "Nuclei"] },
        { name: "Unit 8: Electronic Devices & Semiconductors (अर्धचालक इलेक्ट्रॉनिकी)", marks: 7, chapters: ["Semiconductor Electronics: Materials, Devices and Simple Circuits"] },
        { name: "Unit 9: Communication Systems (संचार तंत्र)", marks: 6, chapters: ["Communication Systems & Modulation"] }
      ]
    },
    chemistry: {
      name: "Chemistry",
      hindi: "रसायन विज्ञान",
      code: "118",
      icon: "🧪",
      fullMarks: 100,
      theoryMarks: 70,
      practicalMarks: 30,
      secA: "70 MCQs (Answer 35) · 35 Marks",
      secB: "20 Short Qs (Answer 10) · 20 Marks",
      secC: "6 Long Qs (Answer 3) · 15 Marks",
      units: [
        { name: "Unit 1: Physical Chemistry (भौतिक रसायन)", marks: 23, chapters: ["Solutions (विलयन)", "Electrochemistry (वैद्युतरसायन)", "Chemical Kinetics (रासायनिक बलगतिकी)"] },
        { name: "Unit 2: Inorganic Chemistry (अकार्बनिक रसायन)", marks: 19, chapters: ["The d- and f-Block Elements", "Coordination Compounds (उपसहसंयोजन यौगिक)"] },
        { name: "Unit 3: Organic Chemistry I (कार्बनिक रसायन I)", marks: 15, chapters: ["Haloalkanes and Haloarenes", "Alcohols, Phenols and Ethers"] },
        { name: "Unit 4: Organic Chemistry II (कार्बनिक रसायन II)", marks: 13, chapters: ["Aldehydes, Ketones and Carboxylic Acids", "Amines (नाइट्रोजनयुक्त कार्बनिक यौगिक)", "Biomolecules (जैव-अणु)"] }
      ]
    },
    biology: {
      name: "Biology",
      hindi: "जीव विज्ञान",
      code: "119",
      icon: "🧬",
      fullMarks: 100,
      theoryMarks: 70,
      practicalMarks: 30,
      secA: "70 MCQs (Answer 35) · 35 Marks",
      secB: "20 Short Qs (Answer 10) · 20 Marks",
      secC: "6 Long Qs (Answer 3) · 15 Marks",
      units: [
        { name: "Unit 1: Reproduction in Organisms (जीवों में जनन)", marks: 14, chapters: ["Sexual Reproduction in Flowering Plants", "Human Reproduction", "Reproductive Health"] },
        { name: "Unit 2: Genetics & Evolution (आनुवंशिकी तथा विकास)", marks: 18, chapters: ["Principles of Inheritance and Variation", "Molecular Basis of Inheritance", "Evolution"] },
        { name: "Unit 3: Biology in Human Welfare (मानव कल्याण में जीव विज्ञान)", marks: 14, chapters: ["Human Health and Disease", "Microbes in Human Welfare"] },
        { name: "Unit 4: Biotechnology (जैव प्रौद्योगिकी)", marks: 10, chapters: ["Biotechnology: Principles and Processes", "Biotechnology and its Applications"] },
        { name: "Unit 5: Ecology & Environment (पारिस्थितिकी एवं पर्यावरण)", marks: 14, chapters: ["Organisms and Populations", "Ecosystem", "Biodiversity and Conservation"] }
      ]
    },
    hindi: {
      name: "Hindi (100 Marks)",
      hindi: "हिंदी (100 अंक)",
      code: "105",
      icon: "📖",
      fullMarks: 100,
      theoryMarks: 100,
      practicalMarks: 0,
      secA: "100 MCQs (Answer 50) · 50 Marks",
      secB: "Subjective Questions (Digant 2) · 30 Marks",
      secC: "Essay (निबंध), Letter (पत्र) & Precis · 20 Marks",
      units: [
        { name: "खंड क: गद्य खंड (दिगंत भाग 2)", marks: 25, chapters: ["बातचीत (बालकृष्ण भट्ट)", "उसने कहा था (चंद्रधर शर्मा गुलेरी)", "संपूर्ण क्रांति (जयप्रकाश नारायण)", "अर्धनारीश्वर (रामधारी सिंह दिनकर)", "रोज (अज्ञेय)", "एक लेख और एक पत्र (भगत सिंह)", "ओ सदानीरा (जगदीशचंद्र माथुर)"] },
        { name: "खंड ख: काव्य खंड (दिगंत भाग 2)", marks: 25, chapters: ["कड़बक (मलिक मोहम्मद जायसी)", "पद (सूरदास)", "पद (तुलसीदास)", "छप्पय (नाभादास)", "कवित्त (भूषण)", "तुमुल कोलाहल कलह में", "पुत्र वियोग (सुभद्रा कुमारी चौहान)"] },
        { name: "खंड ग: हिंदी व्याकरण एवं रचना", marks: 50, chapters: ["संधि, समास, उपसर्ग, प्रत्यय", "पर्यायवाची, विलोम, अनेक शब्दों के लिए एक शब्द", "मुहावरे एवं लोकोक्तियां", "निबंध लेखन (8 अंक), पत्र लेखन (5 अंक), संक्षेपण (4 अंक)"] }
      ]
    },
    english: {
      name: "English (100 Marks)",
      hindi: "अंग्रेजी (100 अंक)",
      code: "106",
      icon: "🔤",
      fullMarks: 100,
      theoryMarks: 100,
      practicalMarks: 0,
      secA: "100 MCQs (Answer 50) · 50 Marks",
      secB: "Subjective Questions (Rainbow Part 2) · 30 Marks",
      secC: "Essay, Letter & Precis Writing · 20 Marks",
      units: [
        { name: "Part A: Prose Literature (Rainbow Part 2)", marks: 25, chapters: ["Indian Civilization & Culture", "Bharat is My Home", "A Pinch of Snuff", "I Have a Dream", "Ideas that have Helped Mankind", "The Artist", "A Child is Born"] },
        { name: "Part B: Poetry (Rainbow Part 2)", marks: 25, chapters: ["Sweetest Love I Do Not Goe", "Song of Myself", "Now the Leaves are Falling Fast", "Ode to Autumn", "An Epitaph", "The Soldier", "Macavity: The Mystery Cat"] },
        { name: "Part C: Grammar & Composition", marks: 50, chapters: ["Tenses, Voice & Narration", "Prepositions, Articles & Modal Auxiliaries", "Subject-Verb Agreement & Spelling Correction", "Essay Writing (8 Marks), Letter/Application (5 Marks), Summary & Precis (15 Marks)"] }
      ]
    },
    urdu: {
      name: "Urdu (100 Marks)",
      hindi: "उर्दू (100 अंक)",
      code: "107",
      icon: "📜",
      fullMarks: 100,
      theoryMarks: 100,
      practicalMarks: 0,
      secA: "100 MCQs (Answer 50) · 50 Marks",
      secB: "Mukhtasar & Taweel Sawalaat · 30 Marks",
      secC: "Mazmoon, Khatoot & Talkhees · 20 Marks",
      units: [
        { name: "Hissa-e-Nasr (نثر): Kehkashan", marks: 30, chapters: ["Mitti Ka Tel (Khwaja Hasan Nizami)", "Nazir Ahmad Ki Kahani (Farhatullah Baig)", "Baagh-o-Bahaar (Mir Amman)", "Ghubar-e-Khatir (Maulana Azad)"] },
        { name: "Hissa-e-Nazm-o-Ghazal (نظم و غزل)", marks: 25, chapters: ["Ghalib, Meer Taqi Meer, Atish, Dagh Dehlvi", "Kheti (Amiq Hanfi), Barq-e-Kalisa (Akbar Allahabadi)"] },
        { name: "Urdu Qawaid & Mazmoon Nigari (قواعد)", marks: 45, chapters: ["Ism, Zameer, Sifat, Tazkeer-o-Tanees, Wahid-Jama", "Muhawrat, Mutazad Alfaz", "Mazmoon Nigari (Essay), Khat/Darkhwast, Talkhees"] }
      ]
    }
  };

  var OFFICIAL_EXAM_TIMETABLE = [
    {
      date: "01 Feb 2027",
      day: "Monday / सोमवार",
      shift1: { time: "09:30 AM – 12:45 PM", sub: "Mathematics (गणित) · Code 110", stream: "I.Sc / I.A" },
      shift2: { time: "01:45 PM – 05:00 PM", sub: "Hindi (हिंदी) · Code 105", stream: "I.Sc / I.Com / I.A" }
    },
    {
      date: "02 Feb 2027",
      day: "Tuesday / मंगलवार",
      shift1: { time: "09:30 AM – 12:45 PM", sub: "Physics (भौतिक विज्ञान) · Code 117", stream: "I.Sc" },
      shift2: { time: "01:45 PM – 05:00 PM", sub: "English (अंग्रेजी) · Code 106", stream: "I.Sc / I.Com / I.A" }
    },
    {
      date: "03 Feb 2027",
      day: "Wednesday / बुधवार",
      shift1: { time: "09:30 AM – 12:45 PM", sub: "Chemistry (रसायन विज्ञान) · Code 118", stream: "I.Sc" },
      shift2: { time: "01:45 PM – 05:00 PM", sub: "Geography (भूगोल) · Code 323 / Foundation", stream: "I.A / Vocational" }
    },
    {
      date: "04 Feb 2027",
      day: "Thursday / गुरुवार",
      shift1: { time: "09:30 AM – 12:45 PM", sub: "English (Literature Core) · Code 105", stream: "I.Sc / I.Com" },
      shift2: { time: "01:45 PM – 05:00 PM", sub: "History (इतिहास) · Code 321", stream: "I.A" }
    },
    {
      date: "05 Feb 2027",
      day: "Friday / शुक्रवार",
      shift1: { time: "09:30 AM – 12:45 PM", sub: "Biology (जीव विज्ञान) · Code 119", stream: "I.Sc" },
      shift2: { time: "01:45 PM – 05:00 PM", sub: "Political Science (राजनीति विज्ञान) · Code 322", stream: "I.A" }
    },
    {
      date: "06 Feb 2027",
      day: "Saturday / शनिवार",
      shift1: { time: "09:30 AM – 12:45 PM", sub: "Hindi (Arts Elective) / Economics · Code 219", stream: "I.A / I.Com" },
      shift2: { time: "01:45 PM – 05:00 PM", sub: "Psychology / Sociology / Entrepreneurship", stream: "I.A / I.Com" }
    },
    {
      date: "08 Feb 2027",
      day: "Monday / सोमवार",
      shift1: { time: "09:30 AM – 12:45 PM", sub: "Urdu (उर्दू) / Maithili / Sanskrit (Language II)", stream: "All Streams" },
      shift2: { time: "01:45 PM – 05:00 PM", sub: "Music / Home Science / Additional Electives", stream: "I.A" }
    }
  ];

  function renderSyllabusScreen() {
    var cont = $("syllabusContainer");
    if (!cont) return;

    var activeTab = runtime.syllabusActiveTab || "syllabus";
    var activeSub = runtime.syllabusActiveSub || "mathematics";
    var subData = OFFICIAL_SYLLABUS_MAP[activeSub] || OFFICIAL_SYLLABUS_MAP.mathematics;

    var html = '';

    /* 1. Hero Banner */
    html += '<div class="analytics-hero-banner">' +
      '<div class="analytics-hero-left">' +
        '<div class="analytics-hero-title">📋 Official Syllabus &amp; Exam Calendar 2027</div>' +
        '<div class="analytics-hero-sub">Official Board blueprint, marking pattern, unit weightage, and day-by-day exam timetable for Class 10th &amp; 12th.</div>' +
      '</div>' +
      '<div class="analytics-hero-actions">' +
        '<button type="button" class="btn btn-sm btn-primary" id="btnSyllabusGoNotes">Open A4 Notes</button>' +
      '</div>' +
    '</div>';

    /* 2. Sub-Tabs */
    html += '<div class="analytics-nav-tabs" role="tablist">' +
      '<button type="button" class="analytics-tab-btn' + (activeTab === "syllabus" ? " active" : "") + '" data-syl-tab="syllabus">📘 Subject Syllabus &amp; Blueprints</button>' +
      '<button type="button" class="analytics-tab-btn' + (activeTab === "calendar" ? " active" : "") + '" data-syl-tab="calendar">📅 Board Exam Timetable 2027</button>' +
    '</div>';

    if (activeTab === "syllabus") {
      /* Subject chips */
      var subKeys = Object.keys(OFFICIAL_SYLLABUS_MAP);
      html += '<div class="sub-chips-wrap" style="margin-bottom:16px;">' +
        subKeys.map(function (k) {
          var s = OFFICIAL_SYLLABUS_MAP[k];
          return '<button type="button" class="sub-chip' + (activeSub === k ? ' active' : '') + '" data-syl-sub="' + k + '">' + s.icon + ' ' + esc(s.name) + '</button>';
        }).join('') +
      '</div>';

      /* Blueprint Card */
      html += '<div class="blueprint-card">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">' +
          '<div>' +
            '<div style="font-size:17px;font-weight:800;color:var(--ink);">' + subData.icon + ' ' + esc(subData.name) + ' (' + esc(subData.hindi) + ')</div>' +
            '<div style="font-size:12px;color:var(--muted);margin-top:2px;">Official Examination Code: <strong>' + esc(subData.code) + '</strong> · Total: <strong>' + subData.fullMarks + ' Marks</strong></div>' +
          '</div>' +
          '<div style="font-size:12px;font-weight:700;color:var(--brand);background:rgba(16, 185, 129, 0.12);padding:4px 10px;border-radius:20px;">' +
            (subData.practicalMarks > 0 ? ('Theory: ' + subData.theoryMarks + 'M + Practical: ' + subData.practicalMarks + 'M') : '100% Theory Paper') +
          '</div>' +
        '</div>' +
        '<div class="blueprint-grid">' +
          '<div class="blueprint-item">' +
            '<div class="blueprint-item-val">' + (subData.practicalMarks > 0 ? '70 / 35' : '100 / 50') + '</div>' +
            '<div class="blueprint-item-lbl">Sec A: MCQs (1M Each)</div>' +
            '<div style="font-size:11.5px;color:var(--ink);font-weight:600;margin-top:2px;">' + esc(subData.secA) + '</div>' +
          '</div>' +
          '<div class="blueprint-item">' +
            '<div class="blueprint-item-val">' + (subData.practicalMarks > 0 ? '20 / 10' : '30 / 15') + '</div>' +
            '<div class="blueprint-item-lbl">Sec B: Short Qs (2M Each)</div>' +
            '<div style="font-size:11.5px;color:var(--ink);font-weight:600;margin-top:2px;">' + esc(subData.secB) + '</div>' +
          '</div>' +
          '<div class="blueprint-item">' +
            '<div class="blueprint-item-val">' + (subData.practicalMarks > 0 ? '6 / 3' : '8 / 4') + '</div>' +
            '<div class="blueprint-item-lbl">Sec C: Long Qs (5M Each)</div>' +
            '<div style="font-size:11.5px;color:var(--ink);font-weight:600;margin-top:2px;">' + esc(subData.secC) + '</div>' +
          '</div>' +
          '<div class="blueprint-item">' +
            '<div class="blueprint-item-val">' + (subData.practicalMarks > 0 ? '30 M' : '3h 15m') + '</div>' +
            '<div class="blueprint-item-lbl">' + (subData.practicalMarks > 0 ? 'Internal Practical' : 'Exam Duration') + '</div>' +
            '<div style="font-size:11.5px;color:var(--ink);font-weight:600;margin-top:2px;">' + (subData.practicalMarks > 0 ? 'Lab &amp; Viva Voce' : 'Includes 15m reading') + '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

      /* Unit List */
      html += '<div style="font-size:14px;font-weight:800;color:var(--ink);margin-bottom:12px;display:flex;align-items:center;gap:6px;">' +
        '<span>📑</span><span>Official Units &amp; Marks Weightage</span>' +
      '</div>';

      subData.units.forEach(function (u) {
        html += '<div class="unit-card">' +
          '<div class="unit-head">' +
            '<div class="unit-title-text">' + esc(u.name) + '</div>' +
            '<span class="unit-weightage-pill">⚡ ' + u.marks + ' Marks</span>' +
          '</div>' +
          '<div class="chapter-sub-list">';
        u.chapters.forEach(function (chName, cIdx) {
          html += '<div class="chapter-sub-item">' +
            '<div class="chapter-sub-info">' +
              '<span class="chapter-num-badge">' + (cIdx + 1) + '</span>' +
              '<span class="chapter-name-title">' + esc(chName) + '</span>' +
            '</div>' +
            '<button type="button" class="btn btn-sm" data-syl-goto-sub="' + activeSub + '">Study Notes →</button>' +
          '</div>';
        });
        html += '</div></div>';
      });

    } else if (activeTab === "calendar") {
      /* Tab 2: Calendar */
      html += '<div class="timetable-list">';

      /* Top Exam Date Banner */
      html += '<div class="insights-card" style="background:linear-gradient(135deg, rgba(245, 158, 11, 0.12) 0%, rgba(239, 68, 68, 0.08) 100%);border-color:rgba(245, 158, 11, 0.28);">' +
        '<div class="insights-head" style="color:var(--warn);">' +
          '<span>🚨</span><span>Official Annual Board Examination 2027 Schedule</span>' +
        '</div>' +
        '<div style="font-size:13px;color:var(--ink);line-height:1.5;">' +
          'The Bihar School Examination Board (BSEB) Inter (Class 12) examinations commence from <strong>01 February 2027</strong>. Two daily shifts: Shift 1 (Morning: 09:30 AM to 12:45 PM) and Shift 2 (Afternoon: 01:45 PM to 05:00 PM).' +
        '</div>' +
      '</div>';

      /* Timetable Cards */
      OFFICIAL_EXAM_TIMETABLE.forEach(function (t) {
        html += '<div class="timetable-card">' +
          '<div class="timetable-date-row">' +
            '<div class="timetable-date-badge">' +
              '<span>📅</span><span>' + esc(t.date) + '</span>' +
            '</div>' +
            '<span class="timetable-day-lbl">' + esc(t.day) + '</span>' +
          '</div>' +
          '<div class="timetable-shifts-grid">' +
            '<div class="timetable-shift-box">' +
              '<div class="timetable-shift-title"><span>Shift 1 (Morning)</span><span>' + esc(t.shift1.time) + '</span></div>' +
              '<div class="timetable-sub-name">' + esc(t.shift1.sub) + '</div>' +
              '<div class="timetable-stream-tag">Streams: <strong>' + esc(t.shift1.stream) + '</strong></div>' +
            '</div>' +
            '<div class="timetable-shift-box">' +
              '<div class="timetable-shift-title"><span>Shift 2 (Afternoon)</span><span>' + esc(t.shift2.time) + '</span></div>' +
              '<div class="timetable-sub-name">' + esc(t.shift2.sub) + '</div>' +
              '<div class="timetable-stream-tag">Streams: <strong>' + esc(t.shift2.stream) + '</strong></div>' +
            '</div>' +
          '</div>' +
        '</div>';
      });

      /* Practical Exams Info Card */
      html += '<div class="insights-card">' +
        '<div class="insights-head" style="color:var(--brand);">' +
          '<span>🧪</span><span>Practical Examinations Schedule 2027</span>' +
        '</div>' +
        '<div class="insights-item">' +
          '<span style="font-size:16px;">🔬</span>' +
          '<div>' +
            '<div style="font-weight:700;color:var(--ink);">Dates: 10 January 2027 to 20 January 2027</div>' +
            '<div style="font-size:12px;color:var(--muted);">Held at home/allotted institutions for Physics, Chemistry, Biology, Agriculture, and Computer Science (30 Marks each).</div>' +
          '</div>' +
        '</div>' +
      '</div>';

      /* Exam Instructions Card */
      html += '<div class="insights-card">' +
        '<div class="insights-head" style="color:var(--ink);">' +
          '<span>📌</span><span>Important Examination Day Instructions</span>' +
        '</div>' +
        '<div class="insights-item">' +
          '<span style="font-size:16px;">⏰</span>' +
          '<div>' +
            '<div style="font-weight:700;color:var(--ink);">15-Minute "Cool-off" Reading Time</div>' +
            '<div style="font-size:12px;color:var(--muted);">Students receive an additional 15 minutes before writing commences to read through questions and strategize Section A choices.</div>' +
          '</div>' +
        '</div>' +
        '<div class="insights-item">' +
          '<span style="font-size:16px;">🖊️</span>' +
          '<div>' +
            '<div style="font-weight:700;color:var(--ink);">OMR Sheet Timing &amp; Pen Requirements</div>' +
            '<div style="font-size:12px;color:var(--muted);">Only blue or black ballpoint pen is permitted for bubbling OMR sheets. Section A OMR sheets are collected after 1 hour 30 minutes.</div>' +
          '</div>' +
        '</div>' +
        '<div class="insights-item">' +
          '<span style="font-size:16px;">🚪</span>' +
          '<div>' +
            '<div style="font-weight:700;color:var(--ink);">Entry Cut-Off Time</div>' +
            '<div style="font-size:12px;color:var(--muted);">Centre gates close 30 minutes prior to exam commencement (09:00 AM for Shift 1; 01:15 PM for Shift 2). Late entry is strictly prohibited by BSEB.</div>' +
          '</div>' +
        '</div>' +
      '</div>';

      html += '</div>';
    }

    cont.innerHTML = html;

    /* Attach Events */
    var btnGoNotes = cont.querySelector("#btnSyllabusGoNotes");
    if (btnGoNotes) {
      btnGoNotes.addEventListener("click", function () {
        $("screenSyllabus").hidden = true;
        switchTab("notes");
      });
    }

    cont.querySelectorAll("[data-syl-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        runtime.syllabusActiveTab = btn.getAttribute("data-syl-tab") || "syllabus";
        renderSyllabusScreen();
      });
    });

    cont.querySelectorAll("[data-syl-sub]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        runtime.syllabusActiveSub = btn.getAttribute("data-syl-sub") || "mathematics";
        renderSyllabusScreen();
      });
    });

    cont.querySelectorAll("[data-syl-goto-sub]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        $("screenSyllabus").hidden = true;
        switchTab("notes");
      });
    });
  }

  /* Bind DOM Events */
  function bindEvents() {
    /* Top Bar (Student Greeting + Stat Pills) */
    $("btnOpenDrawer").addEventListener("click", openDrawer);
    var btnTgt = $("btnTopBarTarget");
    if (btnTgt) btnTgt.addEventListener("click", function () { invokePortalModal("openTargetSetupModal", "dashboard"); });
    var btnStr = $("btnTopBarStreak");
    if (btnStr) btnStr.addEventListener("click", function () { invokePortalModal("openStreakBreakdownModal", "dashboard"); });
    var btnXp = $("btnTopBarXp");
    if (btnXp) btnXp.addEventListener("click", function () { invokePortalModal("openXpBreakdownModal", "dashboard"); });
    var btnLb = $("btnTopBarLeaderboard");
    if (btnLb) btnLb.addEventListener("click", function () { invokePortalModal("openLeaderboardModal", "dashboard"); });
    var btnAdmSync = $("btnAdminTopSync");
    if (btnAdmSync) btnAdmSync.addEventListener("click", function () {
      var frame = $("frameDashboard");
      if (frame && frame.contentWindow) {
        try { frame.contentWindow.postMessage({ source: "abhyas-android-shell", type: "adminSync" }, "*"); } catch (_e) {}
      }
      toast("Syncing admin data…");
    });
    var btnAdmAlerts = $("btnAdminTopAlerts");
    if (btnAdmAlerts) btnAdmAlerts.addEventListener("click", openAdminAlertsModal);
    var btnAdmSignOut = $("btnAdminTopSignOut");
    if (btnAdmSignOut) btnAdmSignOut.addEventListener("click", function () {
      var dl = $("btnDrawerLogout");
      if (dl) dl.click();
    });
    bindGlobalBack();

    /* Bottom Nav */
    document.querySelectorAll("#bottomNav .nav-item").forEach(function (btn) {
      btn.addEventListener("click", function () {
        switchTab(btn.getAttribute("data-tab"));
      });
    });

    /* Notes Mode Switch */
    $("btnModeA4").addEventListener("click", function () {
      runtime.notesMode = "a4";
      $("btnModeA4").classList.add("active");
      $("btnModeEbooks").classList.remove("active");
      renderNotesView();
      updateChrome();
    });
    $("btnModeEbooks").addEventListener("click", function () {
      runtime.notesMode = "ebooks";
      $("btnModeEbooks").classList.add("active");
      $("btnModeA4").classList.remove("active");
      renderNotesView();
      updateChrome();
    });

    /* Notes Filters & Navigation */
    $("inputNotesSearch").addEventListener("input", function (e) {
      runtime.notesSearch = e.target.value;
      renderNotesSubjects();
    });
    $("notesClassFilter").querySelectorAll("[data-cls]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        runtime.notesClassFilter = btn.getAttribute("data-cls");
        $("notesClassFilter").querySelectorAll("[data-cls]").forEach(function (x) { x.classList.toggle("active", x === btn); });
        renderNotesSubjects();
      });
    });
    $("btnBackToSubjects").addEventListener("click", function () {
      runtime.activeSubject = null;
      runtime.activeChapterMeta = null;
      showNotesSubView("subjects");
      renderNotesSubjects();
    });
    $("btnOpenPickerFromUnits").addEventListener("click", function () { openCustomStudyPicker(runtime.activeSubject); });
    $("btnOpenPrintFromUnits").addEventListener("click", openPrintStudioModal);

    /* Reader Actions */
    $("btnBackToUnits").addEventListener("click", function () {
      runtime.activeChapterMeta = null;
      runtime.activeChapterData = null;
      showNotesSubView("units");
      renderSubjectUnits(runtime.activeSubject);
    });
    $("btnReaderFontDown").addEventListener("click", function () {
      runtime.readerFontSize = Math.max(11, runtime.readerFontSize - 1);
      renderChapterPaper();
    });
    $("btnReaderFontUp").addEventListener("click", function () {
      runtime.readerFontSize = Math.min(22, runtime.readerFontSize + 1);
      renderChapterPaper();
    });
    $("btnReaderFontStyle").addEventListener("click", function () {
      runtime.readerKalam = !runtime.readerKalam;
      updateReaderActionButtons();
      renderChapterPaper();
    });
    $("btnReaderLang").addEventListener("click", function () {
      runtime.readerLang = runtime.readerLang === "en" ? "hi" : "en";
      updateReaderActionButtons();
      renderChapterPaper();
    });
    $("btnReaderSearchToggle").addEventListener("click", function () {
      var bar = $("readerSearchBar");
      bar.hidden = !bar.hidden;
      if (!bar.hidden) $("inputReaderSearch").focus();
      else {
        runtime.readerSearch = "";
        $("inputReaderSearch").value = "";
        renderChapterPaper();
      }
    });
    $("inputReaderSearch").addEventListener("input", function (e) {
      runtime.readerSearch = e.target.value;
      renderChapterPaper();
    });
    $("btnOpenPrintStudio").addEventListener("click", openPrintStudioModal);
    $("btnReaderSpeak").addEventListener("click", toggleReaderSpeak);
    $("btnReaderAiAsk").addEventListener("click", function () {
      var chTitle = runtime.activeChapterMeta ? (runtime.activeChapterMeta.e || runtime.activeChapterMeta.h) : "this chapter";
      openAiTutorModal("Explain " + chTitle + " simply for board exam revision");
    });
    var btnFastRecall = $("btnReaderFastRecall");
    if (btnFastRecall) {
      btnFastRecall.addEventListener("click", function () {
        if (!window.AbhyasTopicRecall || typeof window.AbhyasTopicRecall.open !== "function") {
          toast("Fast Recall module not loaded yet.");
          return;
        }
        var sid = runtime.activeSubject ? String(runtime.activeSubject.i || "") : "";
        var clsNum = Number(String(state.classLevel || "12").replace(/\D+/g, "")) || 12;
        var board = (/cbse/i.test(String(state.board || "")) || /cb\d*$/i.test(sid)) ? "CBSE" : "BSEB";
        var subject = sid.toLowerCase().replace(/(bseb|cb)?\d+$/i, "").trim();
        var chapter = runtime.activeChapterMeta ? (Number(runtime.activeChapterMeta.i) || 1) : 1;
        if (window.AbhyasTopicRecall.isSupported && !window.AbhyasTopicRecall.isSupported(clsNum, subject)) {
          toast("Fast Recall is active for Class 11–12 Physics, Chemistry, Maths & Biology.");
          return;
        }
        window.AbhyasTopicRecall.open({ clsNum: clsNum, subject: subject, chapter: chapter, board: board }, "", "");
      });
    }
    $("btnReaderBookmark").addEventListener("click", function () {
      if (!runtime.activeSubject || !runtime.activeChapterMeta) return;
      var sid = runtime.activeSubject.i;
      var cid = Number(runtime.activeChapterMeta.i);
      var list = getBookmarksList();
      var exists = list.some(function (b) { return b.subjectId === sid && Number(b.chapterId) === cid; });
      if (exists) {
        list = list.filter(function (b) { return !(b.subjectId === sid && Number(b.chapterId) === cid); });
        toast("Bookmark removed");
      } else {
        list.unshift({
          subjectId: sid,
          subjectName: runtime.activeSubject.e || runtime.activeSubject.h,
          chapterId: cid,
          title: runtime.activeChapterMeta.e || runtime.activeChapterMeta.h
        });
        toast("Chapter bookmarked");
      }
      state.bookmarks = JSON.stringify(list);
      saveState(true);
      updateReaderActionButtons();
      updateChrome();
      if (state.auth && state.auth.signedIn) {
        syncProgressWithPhp(exists ? { removeBookmarks: [sid + ":" + cid] } : "push", true);
      }
    });
    $("btnReaderComplete").addEventListener("click", function () {
      if (!runtime.activeSubject || !runtime.activeChapterMeta) return;
      var key = runtime.activeSubject.i + ":" + runtime.activeChapterMeta.i;
      var map = getCompletedMap();
      if (map[key]) {
        delete map[key];
        toast("Marked incomplete");
      } else {
        map[key] = true;
        toast("Chapter marked completed");
      }
      state.completed = JSON.stringify(map);
      saveState(true);
      updateReaderActionButtons();
      if (state.auth && state.auth.signedIn) syncProgressWithPhp("push", true);
    });

    /* E-Books */
    $("inputEbooksSearch").addEventListener("input", function (e) {
      runtime.ebooksSearch = e.target.value;
      renderEbooksSubjects();
    });
    $("btnBackToEbooks").addEventListener("click", function () {
      runtime.activeEbookId = null;
      showNotesSubView("ebooks");
      renderEbooksSubjects();
    });

    /* Community */
    $("btnCommNewRoom").addEventListener("click", openNewCommunityRoomModal);
    $("btnCommBack").addEventListener("click", function () {
      runtime.activeCommGroup = null;
      runtime.activeEbookId = null;
      runtime.activeReplyParentId = null;
      renderCommunity();
    });
    $("commScopeBar").querySelectorAll("[data-scope]").forEach(function (b) {
      b.addEventListener("click", function () {
        runtime.commScope = b.getAttribute("data-scope");
        renderCommunity();
      });
    });
    var btnAttachImg = $("btnCommAttachImg");
    var inpCommImg = $("commImageInput");
    var btnClearImg = $("btnCommClearImg");
    if (btnAttachImg && inpCommImg) {
      btnAttachImg.addEventListener("click", function () {
        var cfg = getCommConfig();
        if (!cfg.allowImages || Number(cfg.maxPhotosPerDay) === 0) { toast("Photo uploads are disabled by Admin."); return; }
        if (cfg.readOnlyMode) { toast("Chat is read-only right now."); return; }
        var left = Number(cfg.maxPhotosPerDay) - getPhotoQuotaUsed();
        if (left <= 0) { toast("Daily photo limit reached (" + cfg.maxPhotosPerDay + "/day)."); return; }
        inpCommImg.click();
      });
      inpCommImg.addEventListener("change", function () {
        var f = inpCommImg.files && inpCommImg.files[0];
        if (!f) return;
        toast("Scanning image safety…");
        inspectAndCompressImage(f)
          .then(function (res) {
            runtime.pendingCommImage = res;
            var bar = $("commImgPreviewBar");
            var im = $("commImgPreviewEl");
            var lbl = $("commImgPreviewLabel");
            var badge = $("commImgSafetyBadge");
            if (im) im.src = res.dataUrl;
            if (lbl) lbl.textContent = res.name;
            if (badge) badge.textContent = getCommConfig().skinFilterEnabled !== false ? ("✓ Safe check passed (skin " + res.skinPct + "%)") : "✓ Ready to send";
            if (bar) bar.hidden = false;
            toast("Image verified & ready to send!");
          })
          .catch(function (err) {
            clearPendingCommImage();
            toast(err.message || "Image blocked by safety filter.");
          });
      });
    }
    if (btnClearImg) btnClearImg.addEventListener("click", clearPendingCommImage);

    $("commComposer").addEventListener("submit", function (e) {
      e.preventDefault();
      if (!runtime.activeCommGroup) return;
      var cfg = getCommConfig();
      if (cfg.readOnlyMode) { toast("Chat is locked by Admin (read-only)."); return; }
      var txt = $("commInput").value.trim();
      var pendingImg = runtime.pendingCommImage;
      if (!txt && !pendingImg) return;
      if (cfg.cooldownSec > 0) {
        var waitMs = (Number(runtime.commLastSendTs || 0) + Number(cfg.cooldownSec) * 1000) - Date.now();
        if (waitMs > 0) { toast("Slow mode: wait " + Math.ceil(waitMs / 1000) + "s before sending."); return; }
      }
      if (pendingImg && Number(cfg.maxPhotosPerDay) > 0 && getPhotoQuotaUsed() >= Number(cfg.maxPhotosPerDay)) {
        toast("Daily photo limit reached (" + cfg.maxPhotosPerDay + "/day).");
        clearPendingCommImage();
        return;
      }
      if (txt) {
        var safetyErr = checkClientTextSafety(txt);
        if (safetyErr) { toast(safetyErr); return; }
      }
      if (runtime.activeCommGroup._isLocalChannel) {
        var chId = runtime.activeCommGroup.id;
        var list = readLocalChannelMsgs(chId);
        var expAt = Number(cfg.msgTimerHours) > 0 ? Date.now() + Number(cfg.msgTimerHours) * 3600000 : null;
        list.push({
          id: Date.now(),
          parentId: runtime.activeReplyParentId || null,
          author: (state.auth && state.auth.signedIn && state.studentName) ? state.studentName : "Anonymous Student",
          isMine: true,
          content: txt,
          imageUrl: pendingImg ? pendingImg.dataUrl : "",
          likes: 0,
          reports: 0,
          expiresAt: expAt,
          createdAt: new Date().toISOString()
        });
        saveLocalChannelMsgs(chId, list);
        if (pendingImg) consumePhotoQuota();
        runtime.commLastSendTs = Date.now();
        runtime.activeCommGroup.messageCount = list.filter(function (x) { return !x.parentId && !x.hidden; }).length;
        $("commInput").value = "";
        clearPendingCommImage();
        var wasReply = !!runtime.activeReplyParentId;
        if (wasReply) {
          runtime.commOpenThreads = runtime.commOpenThreads || {};
          runtime.commOpenThreads[String(runtime.activeReplyParentId)] = true;
        }
        runtime.activeReplyParentId = null;
        toast(wasReply ? "Reply added to thread" : "Doubt posted in " + runtime.activeCommGroup.name);
        renderCommunity();
        return;
      }
      if (!ensureSignedIn("post a doubt")) return;
      var gId = runtime.activeCommGroup.id;
      var parentId = runtime.activeReplyParentId;
      var url = parentId
        ? ("/api/v1/community/messages/" + encodeURIComponent(parentId) + "/reply")
        : "/api/v1/community/messages";
      var sendMessage = function (uploadedUrl) {
        var payload = { groupId: gId, content: txt };
        if (uploadedUrl) payload.imageUrl = uploadedUrl;
        return fetch(url, {
          method: "POST",
          credentials: "same-origin",
          headers: phpHeaders(true),
          body: JSON.stringify(payload)
        })
          .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
          .then(function (res) {
            if (!res.ok) {
              toast((res.data && res.data.error) || "Could not send message");
              return;
            }
            $("commInput").value = "";
            if (uploadedUrl) consumePhotoQuota();
            runtime.commLastSendTs = Date.now();
            clearPendingCommImage();
            runtime.activeReplyParentId = null;
            toast(parentId ? "Reply posted" : "Doubt posted anonymously");
            renderCommunity();
          })
          .catch(function () { toast("Failed to post message"); });
      };
      if (pendingImg && pendingImg.blob) {
        var fd = new FormData();
        fd.append("file", pendingImg.blob, pendingImg.name || "doubt.jpg");
        fetch("/api/v1/uploads", { method: "POST", credentials: "same-origin", headers: phpHeaders(false), body: fd })
          .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
          .then(function (u) {
            if (!u.ok || !u.data || !u.data.url) {
              toast((u.data && u.data.error) || "Image upload failed");
              return;
            }
            return sendMessage(u.data.url);
          })
          .catch(function () { toast("Image upload failed"); });
      } else {
        sendMessage("");
      }
    });

    /* Floating AI Tutor Bubble */
    $("aiTutorFab").addEventListener("click", function () { openAiTutorModal(); });

    /* Drawer */
    $("btnCloseDrawer").addEventListener("click", closeDrawer);
    $("drawerBackdrop").addEventListener("click", function (e) {
      if (e.target === $("drawerBackdrop")) closeDrawer();
    });
    var dProfileTap = $("drawerProfileTap");
    if (dProfileTap) {
      dProfileTap.addEventListener("click", function () { closeDrawer(); openProfileScreen(); });
      dProfileTap.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); closeDrawer(); openProfileScreen(); }
      });
    }
    var dClassSel = $("drawerClassSelect");
    if (dClassSel) {
      dClassSel.addEventListener("change", function () {
        var nextCls = dClassSel.value || "10th";
        state.classLevel = nextCls;
        runtime.notesClassFilter = "";
        runtime.activeSubject = null;
        runtime.activeChapterMeta = null;
        runtime.activeCommGroup = null;
      runtime.activeEbookId = null;
        saveState(true);
        updateChrome();
        if (runtime.activeTab === "notes") { renderNotesSubjects(); renderEbooksSubjects(); }
        if (runtime.activeTab === "community") renderCommunity();
        toast("Class " + nextCls.replace(/\D/g, "") + " selected");
      });
    }
    var dAuthBtn = $("btnDrawerAuth");
    if (dAuthBtn) dAuthBtn.addEventListener("click", function () { closeDrawer(); invokePortalModal("openPortalAccountModal", "dashboard"); });
    var dLogoutBtn = $("btnDrawerLogout");
    if (dLogoutBtn) {
      dLogoutBtn.addEventListener("click", function () {
        var csrf = (state.auth && state.auth.csrfToken) || "";
        var hdrs = { "X-Requested-With": "XMLHttpRequest" };
        if (csrf) hdrs["X-CSRF-Token"] = csrf;
        fetch("/api/auth/logout", { method: "POST", credentials: "same-origin", headers: hdrs }).catch(function () {});
        state.auth = defaultState().auth;
        state.auth.guestMode = true;
        runtime.drawerMode = "student";
        saveState(true);
        broadcastToPortals({ type: "authResult" });
        updateChrome();
        closeDrawer();
        toast("Signed out");
      });
    }
    var dAppAdmin = $("btnDrawerAppAdmin");
    document.querySelectorAll("[data-app-admin-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var tab = btn.getAttribute("data-app-admin-tab") || "users";
        closeDrawer();
        if (runtime.activeTab !== "dashboard") switchTab("dashboard");
        var frame = $("frameDashboard");
        if (frame && frame.contentWindow) {
          try {
            frame.contentWindow.postMessage({ source: "abhyas-android-shell", type: "openAdminTab", tab: tab }, "*");
          } catch (_e) {}
        }
      });
    });
    if (dAppAdmin) {
      dAppAdmin.addEventListener("click", function () {
        var isAdminUser = !!(state.auth && state.auth.signedIn && state.auth.isAdmin);
        if (!isAdminUser) {
          closeDrawer();
          toast("Sign in as an admin to open the Admin Panel");
          invokePortalModal("openPortalAccountModal", "dashboard");
          return;
        }
        closeDrawer();
        switchTab("dashboard");
        setTimeout(function () {
          invokePortalModal("openPortalAdminPanel", "dashboard");
        }, 220);
      });
    }
    var bindDrawerClick = function (id, fn) {
      var el = $(id);
      if (el) el.addEventListener("click", function () { closeDrawer(); fn(); });
    };
    bindDrawerClick("btnDrawerHomeDash", function () { switchTab("dashboard"); });
    bindDrawerClick("btnDrawerHomeNotes", function () {
      runtime.notesMode = "a4";
      var btnA4 = $("btnModeA4"); var btnEb = $("btnModeEbooks");
      if (btnA4) btnA4.classList.add("active");
      if (btnEb) btnEb.classList.remove("active");
      switchTab("notes");
      renderNotesView();
      updateChrome();
    });
    bindDrawerClick("btnDrawerHomeEbooks", function () {
      runtime.notesMode = "ebooks";
      var btnA4 = $("btnModeA4"); var btnEb = $("btnModeEbooks");
      if (btnA4) btnA4.classList.remove("active");
      if (btnEb) btnEb.classList.add("active");
      switchTab("notes");
      renderNotesView();
      updateChrome();
    });
    bindDrawerClick("btnDrawerHomeAnalytics", function () {
      renderAnalyticsScreen();
      $("screenAnalytics").hidden = false;
    });
    bindDrawerClick("btnDrawerHomeRevision", function () { switchTab("revision"); });
    bindDrawerClick("btnDrawerHomeTests", function () { switchTab("tests"); });
    bindDrawerClick("btnDrawerHomeCommunity", function () { switchTab("community"); });
    bindDrawerClick("btnDrawerHomeTeams", function () { openTeamsModal(); });
    bindDrawerClick("btnDrawerHomeSyllabus", function () {
      renderSyllabusScreen();
      $("screenSyllabus").hidden = false;
    });
    bindDrawerClick("btnDrawerHomeNotices", function () { renderNotices(); $("screenNotices").hidden = false; });
    bindDrawerClick("btnDrawerAdmSync", function () {
      var frame = $("frameDashboard");
      if (frame && frame.contentWindow) {
        try { frame.contentWindow.postMessage({ source: "abhyas-android-shell", type: "adminSync" }, "*"); } catch (_e) {}
      }
      toast("Syncing admin data…");
    });
    bindDrawerClick("btnDrawerAdmAlerts", function () { openAdminAlertsModal(); });
    bindDrawerClick("btnDrawerAdmBoardNotices", function () { renderNotices(); $("screenNotices").hidden = false; });
    bindDrawerClick("btnDrawerAdmExport", function () {
      try {
        var snap = {
          exportedAt: new Date().toISOString(),
          liveTests: JSON.parse(localStorage.getItem("abhyasos.adminLiveTests.v1") || "[]"),
          questionFlags: JSON.parse(localStorage.getItem("abhyasos.questionFlags.v1") || "{}"),
          featureControls: JSON.parse(localStorage.getItem("abhyasos.featureControls.v1") || "{}"),
          leaderboardConfig: JSON.parse(localStorage.getItem("abhyasos.leaderboardConfig.v1") || "{}")
        };
        var blob = new Blob([JSON.stringify(snap, null, 2)], { type: "application/json" });
        var a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "abhyasos-admin-snapshot.json";
        a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
        toast("Admin snapshot exported!");
      } catch (_e) { toast("Export failed"); }
    });
    bindDrawerClick("btnDrawerAdmStudentMode", function () {
      var btn = $("btnDrawerModeStudent");
      if (btn) btn.click();
      switchTab("dashboard");
    });
    bindDrawerClick("btnDrawerHomeAiClass", function () {
      var fab = $("aiTutorFab");
      if (fab) fab.click();
      else window.location.href = "/ai-class";
    });
    bindDrawerClick("btnDrawerFocusShield", function () { openFocusShieldModal(); });
    bindDrawerClick("btnDrawerCountdown", function () { openCountdownWidgetModal(); });
    bindDrawerClick("btnDrawerLangToggle", function () {
      state.studyMedium = state.studyMedium === "en" ? "hi" : "en";
      runtime.readerLang = state.studyMedium;
      saveState(false);
      broadcastToPortals({ type: "syncFromNative", studyMedium: state.studyMedium });
      if (window.AndroidBridge && typeof window.AndroidBridge.setStudyMedium === "function") {
        try { window.AndroidBridge.setStudyMedium(state.studyMedium); } catch (_e) {}
      }
      updateChrome();
      if (runtime.activeTab === "notes") renderNotesView();
    });
    bindDrawerClick("btnDrawerThemeToggle", function () {
      var cur = String(state.themeMode || "abhyas-dark").toLowerCase();
      var isLight = cur.indexOf("light") !== -1 || cur === "sepia" || cur === "editorial";
      state.themeMode = isLight ? "abhyas-dark" : "abhyas-light";
      applyThemeAndScale();
      saveState(false);
      broadcastToPortals({ type: "applyTheme", themeMode: state.themeMode });
      if (window.AndroidBridge && typeof window.AndroidBridge.syncAppTheme === "function") {
        try { window.AndroidBridge.syncAppTheme(state.themeMode, state.themeMode === "abhyas-light" ? "#ffffff" : "#0d1117", state.themeMode === "abhyas-light"); } catch (_e) {}
      }
      updateChrome();
    });
    bindDrawerClick("btnDrawerSettings", function () {
      renderSettings();
      $("screenSettings").hidden = false;
    });

    function applyDrawerNavMode(mode) {
      var isAdminUser = !!(state.auth && state.auth.signedIn && state.auth.isAdmin);
      var target = (mode === "admin" && isAdminUser) ? "admin" : "student";
      runtime.drawerMode = target;
      var sNav = $("drawerStudentNav");
      var aNav = $("drawerAdminNav");
      if (sNav) sNav.hidden = target !== "student";
      if (aNav) aNav.hidden = target !== "admin";
      var bS = $("btnDrawerModeStudent");
      var bA = $("btnDrawerModeAdmin");
      if (bS) {
        bS.classList.toggle("active", target === "student");
        bS.setAttribute("aria-selected", target === "student" ? "true" : "false");
      }
      if (bA) {
        bA.classList.toggle("active", target === "admin");
        bA.setAttribute("aria-selected", target === "admin" ? "true" : "false");
      }
      var foot = $("drawerFootText");
      if (foot) foot.textContent = target === "admin" ? "AbhyasOS · Admin Navigation" : "AbhyasOS · Student Navigation";
    }
    window.__applyDrawerNavMode = applyDrawerNavMode;

    var btnMS = $("btnDrawerModeStudent");
    if (btnMS) btnMS.addEventListener("click", function () { applyDrawerNavMode("student"); });
    var btnMA = $("btnDrawerModeAdmin");
    if (btnMA) btnMA.addEventListener("click", function () { applyDrawerNavMode("admin"); });

    applyDrawerNavMode(runtime.drawerMode || "student");

    /* Overlays */
    $("btnSettingsBack").addEventListener("click", function () { $("screenSettings").hidden = true; updateChrome(); });
    $("btnProfileBack").addEventListener("click", function () { $("screenProfile").hidden = true; });
    $("btnNoticesBack").addEventListener("click", function () { $("screenNotices").hidden = true; updateChrome(); });
    $("btnAnalyticsBack").addEventListener("click", function () { $("screenAnalytics").hidden = true; updateChrome(); });
    $("btnSyllabusBack").addEventListener("click", function () { $("screenSyllabus").hidden = true; updateChrome(); });
    $("btnModalClose").addEventListener("click", closeModal);
    $("modalBackdrop").addEventListener("click", function (e) {
      if (e.target === $("modalBackdrop")) closeModal();
    });

    /* Profile Save */
    $("profileForm").addEventListener("submit", function (e) {
      e.preventDefault();
      state.studentName = $("profName").value.trim() || "Student";
      state.classLevel = $("profClass").value || "10th";
      state.board = $("profBoard").value || "BSEB";
      state.stream = $("profStream").value || "pcmb";
      runtime.notesClassFilter = "";
      runtime.activeSubject = null;
      runtime.activeChapterMeta = null;
      runtime.activeCommGroup = null;
      runtime.activeEbookId = null;
      state.district = $("profDistrict").value.trim() || "Patna";
      state.studentState = $("profState").value.trim() || "Bihar";
      state.dailyTargetGoal = Math.max(1, Math.min(20, Number($("profGoal").value) || 3));
      saveState(true);
      updateChrome();
      $("screenProfile").hidden = true;
      if (state.auth && state.auth.signedIn) {
        var clsId = "class" + (String(state.classLevel || "10th").replace(/\D/g, "") || "10");
        fetch("/api/profile", {
          method: "PUT",
          credentials: "same-origin",
          headers: phpHeaders(true),
          body: JSON.stringify({
            name: state.studentName,
            studentClass: clsId,
            board: String(state.board || "bseb").toLowerCase(),
            medium: state.studyMedium || "hi",
            biharDistrict: state.district,
            city: state.studentState,
            dailyGoal: state.dailyTargetGoal
          })
        }).catch(function () {});
        toast("Profile saved & synced to PHP");
      } else {
        toast("Profile saved");
      }
    });

    /* Vault Import */
    $("restoreFileInput").addEventListener("change", function (e) {
      var file = e.target.files && e.target.files[0];
      e.target.value = "";
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var parsed = JSON.parse(String(reader.result || "{}"));
          if (!parsed || typeof parsed !== "object") throw new Error("Invalid backup JSON");
          state = Object.assign(defaultState(), parsed);
          state.auth = Object.assign(defaultState().auth, parsed.auth || {});
          state.focusShield = Object.assign(defaultState().focusShield, parsed.focusShield || {});
          saveState(true);
          applyThemeAndScale();
          updateChrome();
          renderSettings();
          broadcastToPortals({ type: "applyTheme", themeMode: state.themeMode });
          toast("Vault backup restored");
        } catch (_err) {
          toast("Invalid JSON backup file");
        }
      };
      reader.readAsText(file);
    });

    /* Escape closes overlays/drawer/modal */
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      if (!$("modalBackdrop").hidden) closeModal();
      else if ($("drawerBackdrop").classList.contains("open")) closeDrawer();
      else if (!$("screenSettings").hidden) $("screenSettings").hidden = true;
      else if (!$("screenProfile").hidden) $("screenProfile").hidden = true;
      else if (!$("screenNotices").hidden) $("screenNotices").hidden = true;
      else if (!$("screenAnalytics").hidden) $("screenAnalytics").hidden = true;
      else if (!$("screenSyllabus").hidden) $("screenSyllabus").hidden = true;
    });

    /* Listen to Portal iframe Bridge Messages */
    window.addEventListener("message", function (e) {
      if (!e.data || e.data.source !== "abhyas-portal-frame") return;
      var msg = e.data;
      var dashFrame = $("frameDashboard");
      var isDashFrame = !!(dashFrame && dashFrame.contentWindow && e.source === dashFrame.contentWindow);
      var activeFrameId = runtime.activeTab === "revision" ? "frameRevision" : (runtime.activeTab === "tests" ? "frameTests" : "frameDashboard");
      var activeFrame = $(activeFrameId);
      var isActiveFrame = !!(activeFrame && activeFrame.contentWindow && e.source === activeFrame.contentWindow);
      var cleanBadge = function (s) { return String(s || "").replace(/^[^\w\d]+/, "").trim() || String(s || ""); };
      if (msg.type === "badgeTarget" && msg.text) {
        var bTgt = $("tvTopBarTargetVal") || $("btnTopBarTarget");
        if (bTgt) bTgt.textContent = cleanBadge(msg.text);
      } else if (msg.type === "badgeStreak" && msg.text) {
        var bStr = $("tvTopBarStreakVal") || $("btnTopBarStreak");
        if (bStr) bStr.textContent = cleanBadge(msg.text);
      } else if (msg.type === "badgeXp" && msg.text) {
        var bXp = $("tvTopBarXpVal") || $("btnTopBarXp");
        if (bXp) bXp.textContent = cleanBadge(msg.text);
      } else if (msg.type === "preLoginGate") {
        if (!isDashFrame) return;
        var nextGate = !!msg.active;
        runtime.preLoginGate = nextGate;
        if (nextGate && runtime.activeTab !== "dashboard") {
          runtime._gbSkipPush = true;
          switchTab("dashboard");
          runtime._gbSkipPush = false;
        }
        syncShellChromeVisibility();
      } else if (msg.type === "authFullscreen") {
        if (!isActiveFrame && !isDashFrame) return;
        runtime.authFullscreen = !!msg.active;
        syncShellChromeVisibility();
      } else if (msg.type === "onboardingActive") {
        if (!isDashFrame) return;
        runtime.onboardingActive = !!msg.active;
        syncShellChromeVisibility();
      } else if (msg.type === "examMode") {
        if (!isActiveFrame) return;
        runtime.examMode = !!msg.active;
        syncShellChromeVisibility();
      } else if (msg.type === "portalOverlayOpen") {
        if (!isActiveFrame) return;
        runtime.portalOverlayOpen = !!msg.active;
        syncShellChromeVisibility();
      } else if (msg.type === "leaderboardPage") {
        if (!isDashFrame) return;
        runtime.lbPageOpen = !!msg.active;
        document.querySelectorAll("#bottomNav .nav-item").forEach(function (it) {
          var on = !msg.active && it.getAttribute("data-tab") === runtime.activeTab;
          it.classList.toggle("active", on);
          if (on) it.setAttribute("aria-current", "page"); else it.removeAttribute("aria-current");
        });
        syncShellChromeVisibility();
      } else if (msg.type === "xpHubFullscreen") {
        if (!isDashFrame) return;
        runtime.xpFullscreen = !!msg.active;
        syncShellChromeVisibility();
      } else if (msg.type === "adminPanelOpen") {
        if (!isActiveFrame && !isDashFrame) return;
        runtime.adminPanelOpen = !!msg.active;
        syncShellChromeVisibility();
      } else if (msg.type === "roleChrome") {
        if (!isDashFrame) return;
        runtime.studentChrome = msg.showStudent !== false;
        if (runtime.studentChrome) runtime.adminHomeTab = "home";
        updateChrome();
      } else if (msg.type === "adminHomeTab") {
        if (!isDashFrame) return;
        runtime.adminHomeTab = String(msg.tab || "home");
        syncShellChromeVisibility();
      }
      else if (msg.type === "openDrawer") {
        if (runtime.preLoginGate || runtime.authFullscreen || runtime.onboardingActive || runtime.examMode) return;
        openDrawer(msg.mode || ((!runtime.studentChrome || runtime.adminPanelOpen) ? "admin" : ""));
      }
      else if (msg.type === "openSettings") { renderSettings(); $("screenSettings").hidden = false; }
      else if (msg.type === "openNotices") { renderNotices(); $("screenNotices").hidden = false; }
      else if (msg.type === "openTestHistoryHub" || msg.type === "openAnalytics") { renderAnalyticsScreen(); $("screenAnalytics").hidden = false; }
      else if (msg.type === "openSyllabus" || msg.type === "openPortalSyllabusModal") { renderSyllabusScreen(); $("screenSyllabus").hidden = false; }
      else if (msg.type === "openFocusShield") openFocusShieldModal();
      else if (msg.type === "openAuthPrompt") openAuthModal();
      else if (msg.type === "openChapterNotes" && msg.subjectId) openChapterByIds(msg.subjectId, msg.chapterId);
      else if (msg.type === "switchTab" && msg.tab) switchTab(msg.tab);
      else if (msg.type === "themeChanged") {
        state = loadState();
        applyThemeAndScale();
        broadcastToPortals({ type: "applyTheme", themeMode: state.themeMode });
      } else if (msg.type === "stateChanged" || msg.type === "profileUpdated" || msg.type === "authUpdated") {
        state = loadState();
        if (msg.type === "authUpdated") {
          runtime.preLoginGate = !!(state.auth && state.auth.configured !== false && !state.auth.signedIn && !state.auth.guestMode);
        }
        applyThemeAndScale();
        updateChrome();
      }
    });
  }

  /* Initial Real Data Fetch */
  function loadInitialData() {
    Promise.all([
      fetch("./notes_data/subjects_index.json").then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }),
      fetch("./notes_data/official_ebooks.json").then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; }),
      fetch("./notes_data/bseb_2027_notices.json").then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }),
      fetch("/api/local-chapters").then(function (r) { return r.ok ? r.json() : { chapters: [] }; }).catch(function () { return { chapters: [] }; })
    ]).then(function (res) {
      runtime.subjects = Array.isArray(res[0]) ? res[0] : [];
      runtime.subjectMap = {};
      runtime.subjects.forEach(function (s) { runtime.subjectMap[s.i] = s; });
      runtime.ebooks = (res[1] && res[1].subjects) ? res[1].subjects : {};
      runtime.notices = Array.isArray(res[2]) ? res[2] : [];
      indexLocalChapters(res[3] && res[3].chapters);
      runtime.dataReady = true;
      updateChrome();
      if (runtime.activeTab === "notes") renderNotesView();
    });
    syncAuthFromPhp();
  }

  function ensureAuthGate() {
    var signedIn = !!(state.auth && state.auth.signedIn);
    var guest = !!(state.auth && state.auth.guestMode);
    if (signedIn || guest) {
      hidePreLoginGate();
    } else {
      showPreLoginGate();
    }
  }

  function syncAuthFromPhp() {
    fetch("/api/auth/me", { credentials: "same-origin" })
      .then(function (r) {
        if (r.status === 401) {
          if (state.auth && state.auth.signedIn && state.auth.provider === "password") {
            state.auth = defaultState().auth;
            state.auth.guestMode = true;
            saveState(false);
            broadcastToPortals({ type: "authResult" });
            updateChrome();
          }
          ensureAuthGate();
          return null;
        }
        return r.ok ? r.json() : null;
      })
      .then(function (d) {
        if (!d || !d.user) {
          ensureAuthGate();
          return;
        }
        var u = d.user;
        state.studentName = u.name || state.studentName;
        state.auth = {
          configured: true,
          signedIn: true,
          consentAccepted: true,
          isAdmin: ["super_admin", "content_admin", "moderator", "teacher"].indexOf(String(u.role || "").toLowerCase()) !== -1,
          role: u.role || "student",
          guestMode: false,
          uid: String(u.id || ""),
          email: u.email || "",
          displayName: u.name || "Student",
          provider: "password",
          phoneNumber: "",
          recentEmail: u.email || "",
          recentName: u.name || "Student",
          recentProvider: "password",
          csrfToken: d.csrfToken || ""
        };
        saveState(false);
        runtime.preLoginGate = false;
        broadcastToPortals({ type: "authResult" });
        updateChrome();
        ensureAuthGate();
        syncProgressWithPhp("pull", true);
      })
      .catch(function () {
        ensureAuthGate();
      });
  }

  // Automatic background progress sync every minute
  setInterval(function () {
    if (state.auth && state.auth.signedIn) {
      syncProgressWithPhp("both", true);
    }
  }, 60000);

  applyThemeAndScale();
  bindEvents();
  updateChrome();
  loadInitialData();
})();
