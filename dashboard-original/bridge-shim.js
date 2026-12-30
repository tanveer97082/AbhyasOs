/* DEMO HARNESS ONLY — not part of the app.
   In the real Android app this role is played by MainActivity's WebAppBridge
   (window.AndroidBridge). Here we stub the same bridge in the browser so the
   ORIGINAL exam_portal.js runs unmodified. Fresh session = onboarding not
   done, no saved profile/analytics, so the setup wizard opens first —
   exactly like a first app launch. */
(function () {
  "use strict";

  var FRESH_KEY = "abhyasos_demo_fresh_v1";
  var DEMO_PROFILE_KEY = "abhyasos_demo_profile_v1";
  var FRESH_KEYS = [
    "bseb_onboarding_done",
    "bseb_onboarding_profile_v1",
    "bseb_notes_studio_analytics_v2",
    "bseb_notes_studio_completed_chapters_v1",
    "abhyasos.portalGuestMode.v1"
  ];
  /* ?wizard=1 (harness "Exact App Wizard" button) wipes the saved demo
     profile once, so the ORIGINAL onboarding wizard opens exactly like a
     first app launch. The param is stripped right away so a later manual
     reload does not wipe a freshly finished wizard. */
  var forceWizard = false;
  try { forceWizard = new URLSearchParams(location.search).get("wizard") === "1"; } catch (e) {}
  try {
    if (forceWizard) {
      [DEMO_PROFILE_KEY].concat(FRESH_KEYS).forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
      sessionStorage.removeItem(FRESH_KEY);
      try {
        var cleanUrl = new URL(location.href);
        cleanUrl.searchParams.delete("wizard");
        history.replaceState(null, "", cleanUrl.toString());
      } catch (e) {}
    } else if (!sessionStorage.getItem(FRESH_KEY)) {
      /* Keep a harness-saved Class/Subject profile across sessions: only a
         truly fresh visitor (no demo profile yet) gets the clean slate. */
      if (!localStorage.getItem(DEMO_PROFILE_KEY)) {
        FRESH_KEYS.forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
      }
      sessionStorage.setItem(FRESH_KEY, "1");
    }
  } catch (e) {}
  window.__abhyasDemoForceWizard = forceWizard;

  function loadText(url) {
    try {
      var x = new XMLHttpRequest();
      x.open("GET", url, false);
      x.send(null);
      return x.status === 200 && x.responseText ? x.responseText : null;
    } catch (e) { return null; }
  }

  var cache = { subjects: null, taxonomy: null, papers: null, subjectsArr: null };
  function subjectsText() {
    if (cache.subjects == null) cache.subjects = loadText("./notes_data/subjects_index.json") || "[]";
    return cache.subjects;
  }
  function subjectsArr() {
    if (!cache.subjectsArr) {
      try { cache.subjectsArr = JSON.parse(subjectsText()); } catch (e) { cache.subjectsArr = []; }
    }
    return cache.subjectsArr;
  }
  function taxonomyText() {
    if (cache.taxonomy == null) cache.taxonomy = loadText("./notes_data/topic_taxonomy.json") || "{}";
    return cache.taxonomy;
  }
  function papersText() {
    if (cache.papers == null) cache.papers = loadText("./notes_data/model_papers/index.json") || "[]";
    return cache.papers;
  }
  /* Async fallback: if sync XHR is blocked in the host iframe, fetch the same
     files async and refresh the portal once they land. */
  function preloadAsync(url, slot, fallback) {
    if (cache[slot] != null) return;
    try {
      fetch(url).then(function (r) { return r.ok ? r.text() : null; }).then(function (txt) {
        if (txt) {
          cache[slot] = txt;
          if (slot === "subjects") cache.subjectsArr = null;
          if (typeof window.refreshDashboard === "function") {
            try { window.refreshDashboard(); } catch (e) {}
          }
        } else if (cache[slot] == null) {
          cache[slot] = fallback;
        }
      }).catch(function () { if (cache[slot] == null) cache[slot] = fallback; });
    } catch (e) { if (cache[slot] == null) cache[slot] = fallback; }
  }
  preloadAsync("./notes_data/subjects_index.json", "subjects", "[]");
  preloadAsync("./notes_data/topic_taxonomy.json", "taxonomy", "{}");
  preloadAsync("./notes_data/model_papers/index.json", "papers", "[]");

  var store = {
    analytics: "{}",
    quickRevision: "{}",
    bookmarks: "[]",
    completed: "{}",
    savedQuestions: "[]",
    customFlashcards: "[]",
    enabledSubjects: ["biology", "physics", "chemistry", "mathematics", "english", "hindi"],
    studentName: "",
    studentAvatar: "scholar",
    dailyTargetGoal: 10,
    studyMedium: "hi",
    activeLanguageSubject: "hindi",
    themeMode: "abhyas-dark",
    onboardingDone: false,
    lastDraft: null
  };

  /* --- stateful demo auth (drives the portal's REAL sign-in/sign-up gate) ---
     The real app reports Google/email/phone auth through getGoogleAuthStateJson
     and window.onNativeGoogleAuthResult. In the browser harness we simulate the
     same protocol so the unmodified portal auth UI (welcome / email / sign-up /
     OTP / guest) works end to end. The shell (index.html) listens for gate
     changes via postMessage to show/hide its native-style top bar + bottom nav. */
  var AUTH_KEY = "abhyasos_demo_auth_state_v1";
  function freshAuthState() {
    return {
      configured: true, signedIn: false, isAdmin: false, role: "student",
      guestMode: false, uid: "", email: "", displayName: "", provider: "",
      phoneNumber: "", recentEmail: "", recentName: "", recentProvider: ""
    };
  }
  var authState = freshAuthState();
  try {
    var savedAuth = sessionStorage.getItem(AUTH_KEY);
    if (savedAuth) {
      var parsedAuth = JSON.parse(savedAuth);
      if (parsedAuth && typeof parsedAuth === "object") authState = Object.assign(freshAuthState(), parsedAuth);
    }
  } catch (e) {}
  function saveAuthState() { try { sessionStorage.setItem(AUTH_KEY, JSON.stringify(authState)); } catch (e) {} }
  function notifyGate(active) {
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({
          source: "abhyas-demo-harness", type: "gate",
          locked: active === true, signedIn: !!authState.signedIn, guest: !!authState.guestMode
        }, "*");
      }
    } catch (e) {}
  }
  function emitAuthResult(extra) {
    try {
      var payload = Object.assign({}, authState, extra || {});
      if (typeof window.onNativeGoogleAuthResult === "function") {
        window.onNativeGoogleAuthResult(JSON.stringify(payload));
      }
    } catch (e) {}
  }
  function demoNameFromEmail(em) {
    var base = String(em || "").split("@")[0].replace(/[._-]+/g, " ").trim();
    if (!base) return "Student";
    return base.replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }
  function simulateSignIn(extra) {
    authState.signedIn = true;
    authState.guestMode = false;
    authState.isAdmin = false;
    authState.role = "student";
    Object.assign(authState, extra || {});
    saveAuthState();
    setTimeout(function () { emitAuthResult(); notifyGate(false); }, 650);
  }
  function simulateSignOut() {
    authState = freshAuthState();
    saveAuthState();
    setTimeout(function () { emitAuthResult({ signedIn: false }); notifyGate(true); }, 300);
  }

  /* DEMO harness profile: the Class/Subject selection saved by
     class-subject-harness.js (or persisted below whenever the real wizard
     finishes and calls applyOnboardingWizardJson). Restoring it here means
     the ORIGINAL portal boots straight onto the dashboard for that class —
     the portal reads enabledSubjects/class from this bridge at boot
     (getEnabledSubjectsJson / getStudentProfileJson), exactly like native.
     First-ever visit (no saved profile, no wizard profile) seeds the
     wizard's own Class 10 · BSEB subject set so the dashboard is visible
     immediately; ?wizard=1 skips seeding so the exact-app wizard opens. */
  function persistDemoProfile() {
    try {
      localStorage.setItem(DEMO_PROFILE_KEY, JSON.stringify({
        enabledSubjects: store.enabledSubjects,
        onboardingDone: store.onboardingDone,
        studentName: store.studentName,
        studyMedium: store.studyMedium,
        draft: store.lastDraft || {}
      }));
    } catch (e) {}
  }
  window.__abhyasDemoPersistProfile = persistDemoProfile;
  (function restoreOrSeedDemoProfile() {
    if (window.__abhyasDemoForceWizard) return;
    try {
      var saved = JSON.parse(localStorage.getItem(DEMO_PROFILE_KEY) || "null");
      if (saved && Array.isArray(saved.enabledSubjects) && saved.enabledSubjects.length) {
        store.enabledSubjects = saved.enabledSubjects.slice();
        store.onboardingDone = saved.onboardingDone !== false;
        if (saved.draft && typeof saved.draft === "object") store.lastDraft = saved.draft;
        if (saved.studentName) store.studentName = String(saved.studentName);
        if (saved.studyMedium) store.studyMedium = saved.studyMedium === "en" ? "en" : "hi";
        return;
      }
      if (localStorage.getItem("bseb_onboarding_profile_v1")) return;
      /* Seed = buildPortalObBiharSubjects() for 10th (physics, chemistry,
         biology, mathematics, socialscience, english + hindi + sanskrit). */
      store.enabledSubjects = ["physics10", "chemistry10", "biology10", "mathematics10", "socialscience10", "english10", "hindi10", "sanskrit10"];
      store.onboardingDone = true;
      store.studentName = "Student";
      store.lastDraft = {
        studentName: "Student", classLevel: "10th", board: "BSEB",
        goalCategory: "board", stream: "pcmb", targetTrackId: "bseb_matric",
        studentDistrict: "Patna", studentState: "Bihar",
        studyMedium: "hi", dailyTargetGoal: 10,
        enabledSubjects: store.enabledSubjects.slice()
      };
      localStorage.setItem("bseb_onboarding_profile_v1", JSON.stringify({
        goalCategory: "board", board: "BSEB", classLevel: "10th", stream: "pcmb",
        targetTrackId: "bseb_matric", district: "Patna", studentState: "Bihar",
        comingSoonSubjects: []
      }));
      localStorage.setItem("bseb_onboarding_done", "1");
      persistDemoProfile();
    } catch (e) {}
  })();

  function resolveCb(cbId, json) {
    try {
      if (cbId && typeof window.__resolveBridgePromise === "function") {
        window.__resolveBridgePromise(String(cbId), json);
      }
    } catch (e) {}
  }
  function lastStringArg(args) {
    for (var i = args.length - 1; i >= 0; i--) if (typeof args[i] === "string" && args[i]) return args[i];
    return null;
  }
  function defaultJsonFor(name) {
    if (/SubjectsIndex/i.test(name)) return subjectsText();
    if (/TopicTaxonomy/i.test(name)) return taxonomyText();
    if (/ModelPapers/i.test(name)) return papersText();
    if (/Notices/i.test(name)) return "[]";
    if (/PracticeBank|SubjectJson/i.test(name)) return "{}";
    if (/Bookmark|SavedQuestions|Flashcards/i.test(name)) return "[]";
    return "{}";
  }
  function generic(name, args) {
    if (name.endsWith("Async")) { resolveCb(lastStringArg(args), defaultJsonFor(name)); return undefined; }
    if (name.indexOf("admin") === 0) { resolveCb(lastStringArg(args), "{}"); return undefined; }
    if (/^is[A-Z]|^has[A-Z]/.test(name)) return false;
    if (name.indexOf("get") === 0 && /Json$/.test(name)) return "{}";
    if (name.indexOf("get") === 0 && /Count$/.test(name)) return 0;
    if (name.indexOf("get") === 0) return "";
    return undefined;
  }

  function subjectJson(sid, chapterIdsJson) {
    var sub = null;
    var arr = subjectsArr();
    for (var i = 0; i < arr.length; i++) { if ((arr[i].id || arr[i].i) === sid) { sub = arr[i]; break; } }
    if (!sub) return "{}";
    var ids = [];
    try { ids = JSON.parse(chapterIdsJson || "[]"); } catch (e) { ids = []; }
    var idSet = {};
    (ids || []).forEach(function (id) { idSet[id] = true; });
    var chapters = (sub.c || []).filter(function (c) { return !ids.length || idSet[c.i]; });
    return JSON.stringify({ id: sid, nameHindi: sub.h, nameEnglish: sub.e, chapters: chapters });
  }

  function demoToast(msg) {
    var el = document.getElementById("demoBridgeToast");
    if (!el) return;
    el.textContent = msg;
    el.style.opacity = "1";
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.style.opacity = "0"; }, 2600);
  }

  var target = {
    /* --- onboarding / profile (setup wizard) --- */
    isOnboardingDone: function () { return store.onboardingDone === true; },
    setOnboardingDone: function (done) { store.onboardingDone = done === true; persistDemoProfile(); },
    getStudentName: function () { return store.studentName; },
    getStudentAvatar: function () { return store.studentAvatar || "scholar"; },
    getStudentProfileJson: function () {
      var d = store.lastDraft || {};
      return JSON.stringify({
        studentName: store.studentName || "Student",
        district: d.studentDistrict || "Patna",
        studentState: d.studentState || "",
        classLevel: d.classLevel || "12th",
        board: d.board || "BSEB",
        goalCategory: d.goalCategory || "board",
        stream: d.stream || "pcmb",
        targetTrackId: d.targetTrackId || "",
        dailyTargetGoal: store.dailyTargetGoal
      });
    },
    getStudentIdentityJson: function () { return "{}"; },
    setStudentIdentity: function () {},
    applyOnboardingWizardJson: function (json) {
      try {
        var d = JSON.parse(json || "{}");
        store.lastDraft = d;
        if (d.studentName) store.studentName = String(d.studentName);
        if (d.studentAvatar) store.studentAvatar = String(d.studentAvatar);
        if (d.studyMedium) store.studyMedium = d.studyMedium === "en" ? "en" : "hi";
        if (d.activeLanguageSubject) store.activeLanguageSubject = d.activeLanguageSubject === "urdu" ? "urdu" : "hindi";
        if (d.themeMode) store.themeMode = String(d.themeMode);
        if (d.dailyTargetGoal) store.dailyTargetGoal = Number(d.dailyTargetGoal) || 10;
        if (Array.isArray(d.enabledSubjects) && d.enabledSubjects.length) {
          store.enabledSubjects = d.enabledSubjects.slice();
        }
        /* Persist so a finished wizard's Class/Subjects survive reloads
           (native SharedPreferences plays this role in the real app). */
        persistDemoProfile();
      } catch (e) {}
    },
    getDailyTargetGoal: function () { return store.dailyTargetGoal; },
    setDailyTargetGoal: function (goal) { store.dailyTargetGoal = Number(goal) || 10; },

    /* --- auth: stateful demo user (Google / email / sign-up / OTP / guest) ---
       Mirrors native getGoogleAuthStateJson so the portal's real auth gate
       (isPortalAuthGateRequired) and welcome screen work end to end. */
    getGoogleAuthStateJson: function () {
      var a = authState;
      return JSON.stringify({
        configured: a.configured, signedIn: a.signedIn, isAdmin: a.isAdmin,
        role: a.role, guestMode: a.guestMode, uid: a.uid, email: a.email,
        displayName: a.displayName, provider: a.provider,
        phoneNumber: a.phoneNumber,
        recentEmail: a.recentEmail, recentName: a.recentName, recentProvider: a.recentProvider
      });
    },
    requestGoogleSignIn: function () {
      simulateSignIn({
        uid: "demo-uid-google", email: "aarav.kumar@gmail.com",
        displayName: "Aarav Kumar", provider: "google"
      });
      demoToast("Google se sign-in ho gaya.");
    },
    requestGoogleSignOut: function () { simulateSignOut(); demoToast("Signed out."); },
    setGuestModeActive: function (active) {
      authState.signedIn = false;
      authState.guestMode = active === true;
      saveAuthState();
      notifyGate(!authState.guestMode);
    },
    setPreLoginGateActive: function (active) {
      notifyGate(active === true);
    },
    triggerAutoGoogleOneTap: function () {},
    dismissRecentLoginHint: function () {},

    /* --- study state --- */
    getStudyMedium: function () { return store.studyMedium; },
    setStudyMedium: function (m) { store.studyMedium = m === "en" ? "en" : "hi"; },
    getActiveLanguageSubject: function () { return store.activeLanguageSubject; },
    setActiveLanguageSubject: function (s) { store.activeLanguageSubject = s === "urdu" ? "urdu" : "hindi"; },
    getEnabledSubjectsJson: function () { return JSON.stringify(store.enabledSubjects); },
    getDefaultPracticeMode: function () { return "timed"; },
    getThemeMode: function () { return store.themeMode; },
    setThemeMode: function (m) { store.themeMode = String(m || store.themeMode); return store.themeMode; },
    syncAppTheme: function (themeId) { if (themeId) store.themeMode = String(themeId); return store.themeMode; },
    isDarkThemeActive: function () { return ["abhyas-dark", "amoled", "midnight", "cyber", "eye-shield"].indexOf(store.themeMode) !== -1; },
    getCustomAccentHex: function () { return ""; },
    getAiModelTier: function () { return "lite"; },
    getFeatureControlsJson: function () { return "{}"; },
    setFeatureControlsJson: function () {},
    getFeatureGrantsJson: function () { return "{}"; },
    setFeatureGrantJson: function () {},
    isFloatingAiBubbleEnabled: function () { return false; },
    isNetworkMetered: function () { return false; },

    /* --- content (real asset files via symlink) --- */
    getSubjectsIndexJson: function () { return subjectsText(); },
    getSubjectsIndexJsonAsync: function (cb) { resolveCb(cb, subjectsText()); },
    getSubjectJson: function (sid, ch) { return subjectJson(String(sid || ""), ch); },
    getSubjectJsonAsync: function (sid, ch, cb) { resolveCb(cb, subjectJson(String(sid || ""), ch)); },
    getTopicTaxonomyJson: function () { return taxonomyText(); },
    getTopicTaxonomyJsonAsync: function (cb) { resolveCb(cb, taxonomyText()); },
    getModelPapersJson: function () { return papersText(); },
    getModelPapersJsonAsync: function (cb) { resolveCb(cb, papersText()); },
    getModelPaperJson: function () { return "{}"; },
    getModelPaperJsonAsync: function (id, cb) { resolveCb(cb, "{}"); },
    getPracticeBankJson: function () { return "[]"; },
    getPracticeBankJsonAsync: function (sid, cb) { resolveCb(cb, "[]"); },
    getQuestionOverridesJson: function () { return "{}"; },

    /* --- persisted study data (in-memory demo store) --- */
    getAnalyticsJson: function () { return store.analytics; },
    saveAnalyticsJson: function (j) { if (typeof j === "string" && j) store.analytics = j; },
    getQuickRevisionJson: function () { return store.quickRevision; },
    saveQuickRevisionJson: function (j) { if (typeof j === "string" && j) store.quickRevision = j; },
    getBookmarksJson: function () { return store.bookmarks; },
    removeBookmark: function () {},
    getCompletedChaptersJson: function () { return store.completed; },
    saveCompletedChaptersJson: function (j) { if (typeof j === "string" && j) store.completed = j; },
    getSavedQuestionsJson: function () { return store.savedQuestions; },
    saveSavedQuestionsJson: function (j) { if (typeof j === "string" && j) store.savedQuestions = j; },
    getCustomFlashcardsJson: function () { return store.customFlashcards; },
    saveCustomFlashcardsJson: function (j) { if (typeof j === "string" && j) store.customFlashcards = j; },
    syncCompletedTestsCount: function () {},

    /* --- notices --- */
    getUnreadNoticesCount: function () { return 0; },
    fetchOfficialBsebNotices: function () { return "[]"; },
    fetchOfficialBsebNoticesAsync: function (cb) {
      if (typeof window.onNativeOfficialBsebNoticesResult === "function") {
        window.onNativeOfficialBsebNoticesResult(cb, "[]");
      }
      resolveCb(cb, "[]");
    },
    openNotices: function () { demoToast("Demo: Notices drawer asal app me native se khulta hai"); },

    /* ---misc getters portal may call--- */
    getOfflineAiModelStatus: function () {
      return '{"state":"RULE_BASED_ACTIVE","statusLabel":"Ready · Rule-Based Active","progress":0}';
    },
    getPhoneFocusState: function () { return "{}"; },
    getDigitalWellbeingReport: function () { return "{}"; },
    getNativeFocusReport: function () { return "{}"; },
    getDeviceOemInfo: function () { return "{}"; },
    getAppVersionInfo: function () { return "{}"; },
    getUpdateRouterConfigJson: function () { return "{}"; },
    getExamEnvironmentStatusJson: function () { return "{}"; },
    getOtaStatusJson: function () { return "{}"; },
    getTargetBoardScore: function () { return 90; },
    getCommunityStateJson: function () { return "{}"; },

    /* --- async callbacks (portal __resolveBridgePromise protocol) --- */
    getFirebaseIdTokenAsync: function (cb) { resolveCb(cb, "demo-id-token"); },
    fetchLeaderboard: function (cb) { resolveCb(cb, '{"ok":true,"entries":[]}'); },
    fetchLiveCommunityState: function (cb) { resolveCb(cb, "{}"); },
    fetchCommunityGroups: function (cb) { resolveCb(cb, "[]"); },
    fetchCommunityMessages: function (cb) { resolveCb(cb, "[]"); },
    submitLeaderboardResult: function () { resolveCb(lastStringArg(Array.prototype.slice.call(arguments)), "{}"); },
    explainInAasanBhasha: function () { resolveCb(lastStringArg(Array.prototype.slice.call(arguments)), "{}"); },
    evaluateSubjectiveAnswer: function () { resolveCb(lastStringArg(Array.prototype.slice.call(arguments)), "{}"); },

    /* --- no-op native actions --- */
    syncRoleChrome: function () {},
    setFocusTimerActive: function () {},
    setPolicyConsentAccepted: function () {},
    updateTopBarTargetBadge: function () {},
    updateTopBarStreakBadge: function () {},
    updateTopBarXpBadge: function () {},
    syncWidgetTargetProgress: function () {},
    syncCountdownWidget: function () {},
    syncCloudVault: function () {},
    performOptionHapticFeedback: function () {},
    reportWebError: function (m) { console.warn("[demo-bridge] web error:", m); },
    openSettings: function () { demoToast("Demo: Settings screen asal app me native Activity hai"); },
    openSettingsFromWeb: function () { demoToast("Demo: Settings screen asal app me native Activity hai"); },
    openNavigationDrawer: function () { demoToast("Demo: Nav drawer asal app me native hai"); },
    openChapterNotes: function () { demoToast("Demo: Notes reader — dashboard ke baad Fix list se jodenge"); },
    openRevisionTab: function () { demoToast("Demo: Revision tab dashboard-fix ke baad"); },
    launchTestFromDashboard: function () { demoToast("Demo: Test engine dashboard-fix ke baad"); },
    returnToDashboardFromDirectTest: function () {},
    speakText: function () {},
    stopSpeaking: function () {},
    startVoiceDictation: function () {},
    stopVoiceDictation: function () {},
    captureAndRecognizeAnswer: function () { demoToast("Demo: OCR native ML Kit se aata hai"); },
    captureScreenAreaOcr: function () { demoToast("Demo: Screen OCR native se aata hai"); },
    printCustomHtmlDocument: function () { demoToast("Demo: Print native Android se aata hai"); },
    exportPdfReport: function () { demoToast("Demo: PDF export native Android se aata hai"); },
    saveSilentPdf: function () { demoToast("Demo: PDF save native Android se aata hai"); },
    sharePdfFile: function () {},
    openOemStoreUpdate: function () {},
    openPhoneFocusSettings: function () {},
    openInternetConnectivityPanel: function () {},
    openAirplaneModeSettings: function () {},
    openDndPermissionSettings: function () {},
    enableDndNow: function () {},
    enterExamLockMode: function () {},
    exitExamLockMode: function () {},
    setExamMode: function () {}
  };

  var bridge = new Proxy(target, {
    get: function (t, prop) {
      if (typeof prop !== "string") return undefined;
      if (prop === "then" || prop === "toJSON") return undefined;
      if (prop in t) return t[prop];
      return function () { return generic(prop, Array.prototype.slice.call(arguments)); };
    }
  });
  window.AndroidBridge = bridge;
  window.NativeBridge = bridge;

  /* tiny demo harness chrome (outside the original portal) */
  function mountDemoChrome() {
    if (document.getElementById("demoBridgeBar")) return;
    var bar = document.createElement("div");
    bar.id = "demoBridgeBar";
    bar.innerHTML =
      '<span style="font-weight:800">DEMO · original portal</span>' +
      '<button type="button" id="demoResetWizard" style="margin-left:8px;border:1px solid #475569;background:#1e293b;color:#e2e8f0;border-radius:999px;padding:4px 10px;font-size:11px;font-weight:800;cursor:pointer">↺ Wizard dobara</button>';
    bar.style.cssText = "position:fixed;top:8px;right:8px;z-index:999999;background:rgba(8,15,30,.88);color:#7dd3fc;border:1px solid #1e3a5f;border-radius:999px;padding:5px 10px;font-size:11px;font-family:system-ui,sans-serif";
    document.body.appendChild(bar);
    var toastEl = document.createElement("div");
    toastEl.id = "demoBridgeToast";
    toastEl.style.cssText = "position:fixed;bottom:14px;left:50%;transform:translateX(-50%);z-index:999999;background:#082f3a;color:#a5f3fc;border:1px solid #155e75;border-radius:12px;padding:10px 14px;font-size:12.5px;font-weight:700;font-family:system-ui,sans-serif;opacity:0;transition:opacity .25s;max-width:88vw;text-align:center;pointer-events:none";
    document.body.appendChild(toastEl);
    document.getElementById("demoResetWizard").addEventListener("click", function () {
      try { localStorage.removeItem(DEMO_PROFILE_KEY); } catch (e) {}
      location.href = location.pathname + "?wizard=1" + location.hash;
    });
  }
  /* Touch-scroll fallback for the wizard modal: if the host chat list tries
     to capture the drag, scroll the modal ourselves by finger delta. */
  var modalTouch = null;
  document.addEventListener("touchstart", function (e) {
    var m = document.querySelector(".onboarding-modal");
    if (m && e.target && m.contains(e.target) && e.touches && e.touches.length === 1) {
      modalTouch = { y: e.touches[0].clientY, top: m.scrollTop, el: m, moved: false };
    } else {
      modalTouch = null;
    }
  }, { passive: true });
  document.addEventListener("touchmove", function (e) {
    if (!modalTouch || !e.touches || e.touches.length !== 1) return;
    var m = modalTouch.el;
    var dy = modalTouch.y - e.touches[0].clientY;
    var max = m.scrollHeight - m.clientHeight;
    if (max > 0 && Math.abs(dy) > 8) {
      modalTouch.moved = true;
      if (e.cancelable) e.preventDefault();
      m.scrollTop = Math.max(0, Math.min(max, modalTouch.top + dy));
    }
  }, { passive: false });
  document.addEventListener("touchend", function () { modalTouch = null; }, { passive: true });
  document.addEventListener("touchcancel", function () { modalTouch = null; }, { passive: true });

  /* Draggable side scrollbar (demo only): the host chat captures page
     drags, and Android WebViews hide overlay scrollbars, so give the demo
     a visible grabbable thumb on the right edge. It drives whichever is
     scrollable: the wizard modal first, else the document. */
  function mountScrollBar() {
    if (document.getElementById("demoVBar")) return;
    if (!document.body) {
      document.addEventListener("DOMContentLoaded", mountScrollBar);
      return;
    }
    var style = document.createElement("style");
    style.textContent =
      "#demoVBar{position:fixed;right:8px;top:50%;transform:translateY(-50%);width:24px;height:58vh;z-index:999998;touch-action:none;user-select:none;-webkit-user-select:none}" +
      "#demoVBarTrack{position:absolute;inset:0;background:rgba(148,163,184,.22);border:1px solid rgba(148,163,184,.5);border-radius:999px}" +
      "#demoVBarThumb{position:absolute;left:50%;transform:translateX(-50%);width:13px;min-height:36px;background:#38bdf8;border:1.5px solid #bae6fd;border-radius:999px;cursor:grab;box-shadow:0 2px 10px rgba(0,0,0,.55)}" +
      "#demoVBarThumb:active{cursor:grabbing;background:#7dd3fc}" +
      "#demoVBarLabel{position:absolute;left:50%;transform:translateX(-64%);bottom:-20px;font-size:9px;font-weight:800;letter-spacing:.12em;color:#7dd3fc;white-space:nowrap;font-family:system-ui,sans-serif}";
    document.head.appendChild(style);

    var bar = document.createElement("div");
    bar.id = "demoVBar";
    bar.title = "Drag karke upar-neeche scroll karo";
    bar.innerHTML = '<div id="demoVBarTrack"></div><div id="demoVBarThumb"></div><div id="demoVBarLabel">SCROLL</div>';
    document.body.appendChild(bar);
    var track = bar.querySelector("#demoVBarTrack");
    var thumb = bar.querySelector("#demoVBarThumb");
    window.__demoVBarEl = bar;

    function scrollTarget() {
      var m = document.querySelector(".onboarding-modal");
      if (m && m.scrollHeight > m.clientHeight + 4) return m;
      var d = document.scrollingElement || document.documentElement;
      if (d && d.scrollHeight > d.clientHeight + 4) return d;
      return null;
    }
    function syncBar() {
      var t = scrollTarget();
      if (!t) { bar.style.display = "none"; return; }
      bar.style.display = "";
      var max = t.scrollHeight - t.clientHeight;
      var thumbPct = Math.max(10, (t.clientHeight / t.scrollHeight) * 100);
      thumb.style.height = thumbPct + "%";
      var pos = max > 0 ? t.scrollTop / max : 0;
      thumb.style.top = (pos * (100 - thumbPct)) + "%";
    }
    window.__demoSyncScrollBar = syncBar;

    var drag = null;
    bar.addEventListener("pointerdown", function (e) {
      var t = scrollTarget();
      if (!t) return;
      try { bar.setPointerCapture(e.pointerId); } catch (err) {}
      var rect = track.getBoundingClientRect();
      if (e.target === track) {
        var ratio = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
        t.scrollTop = ratio * (t.scrollHeight - t.clientHeight);
      }
      drag = { y: e.clientY, top: t.scrollTop, el: t, trackH: rect.height, thumbH: thumb.offsetHeight };
      if (e.cancelable) e.preventDefault();
      syncBar();
    });
    bar.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var dy = e.clientY - drag.y;
      var max = drag.el.scrollHeight - drag.el.clientHeight;
      var travel = Math.max(1, drag.trackH - drag.thumbH);
      drag.el.scrollTop = Math.max(0, Math.min(max, drag.top + dy * (max / travel)));
    });
    function endDrag() { drag = null; }
    bar.addEventListener("pointerup", endDrag);
    bar.addEventListener("pointercancel", endDrag);

    document.addEventListener("scroll", syncBar, { capture: true, passive: true });
    window.addEventListener("resize", syncBar);
    var appEl = document.getElementById("app");
    if (appEl && window.MutationObserver) {
      new MutationObserver(function () { syncBar(); }).observe(appEl, { childList: true, subtree: false });
    }
    setInterval(syncBar, 700);
    syncBar();
  }
  mountScrollBar();

  if (document.body) mountDemoChrome();
  else document.addEventListener("DOMContentLoaded", mountDemoChrome);
})();
