/* Browser adapter for AbhyasOS Android's window.AndroidBridge.
   Connects the unmodified bundled portal JS (portal_core.js, portal_mode_*.js)
   to real notes_data JSON files and persists user state in localStorage. */
(function () {
  "use strict";

  var STORAGE_KEY = "abhyasos.android.state.v1";
  var DEFAULT_SUBJECTS = [
    "physics10", "chemistry10", "biology10", "mathematics10",
    "socialscience10", "english10", "hindi10", "sanskrit10"
  ];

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
      floatingAiBubble: false,
      keepScreenAwake: true,
      hapticFeedback: false,
      remindersEnabled: false,
      quietStart: "22:00",
      quietEnd: "06:30",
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
      var raw = localStorage.getItem(STORAGE_KEY);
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

  function saveState(st) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(st));
    } catch (_e) {}
  }

  var state = loadState();

  /* Only maintain onboarding / guest keys if genuinely completed */
  try {
    if (state.onboardingDone && localStorage.getItem("bseb_onboarding_done") === "1") {
      if (!localStorage.getItem("bseb_onboarding_profile_v1")) {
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
      }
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

  /* Apply saved theme immediately */
  function applyDocumentTheme(themeId, accentHex) {
    var t = String(themeId || "abhyas-dark").trim().toLowerCase();
    document.documentElement.setAttribute("data-theme", t);
    if (accentHex && /^#[0-9a-f]{6}$/i.test(accentHex)) {
      document.documentElement.style.setProperty("--brand", accentHex);
      document.documentElement.style.setProperty("--brand-dark", accentHex);
    } else {
      document.documentElement.style.removeProperty("--brand");
      document.documentElement.style.removeProperty("--brand-dark");
    }
  }
  applyDocumentTheme(state.themeMode, state.accentHex);

  function notifyShell(type, payload) {
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(Object.assign({
          source: "abhyas-portal-frame",
          type: type
        }, payload || {}), "*");
      }
    } catch (_e) {}
  }

  /* Sync local data files (real JSON from apps/android/app/src/main/assets/notes_data) */
  function loadTextSync(url) {
    try {
      var xhr = new XMLHttpRequest();
      xhr.open("GET", url, false);
      xhr.send(null);
      return xhr.status === 200 && xhr.responseText ? xhr.responseText : null;
    } catch (_e) {
      return null;
    }
  }

  var cache = {
    subjects: null,
    subjectsArr: null,
    taxonomy: null,
    papers: null,
    notices: null,
    chapters: {}
  };

  function getSubjectsText() {
    if (cache.subjects === null) {
      cache.subjects = loadTextSync("./notes_data/subjects_index.json") || "[]";
    }
    return cache.subjects;
  }

  function getSubjectsArr() {
    if (!cache.subjectsArr) {
      try {
        cache.subjectsArr = JSON.parse(getSubjectsText());
      } catch (_e) {
        cache.subjectsArr = [];
      }
    }
    return cache.subjectsArr;
  }

  function getTaxonomyText() {
    if (cache.taxonomy === null) {
      cache.taxonomy = loadTextSync("./notes_data/topic_taxonomy.json") || "{}";
    }
    return cache.taxonomy;
  }

  function getPapersText() {
    if (cache.papers === null) {
      cache.papers = loadTextSync("./notes_data/model_papers/index.json") || "[]";
    }
    return cache.papers;
  }

  function getNoticesText() {
    if (cache.notices === null) {
      cache.notices = loadTextSync("./notes_data/bseb_2027_notices.json") || "[]";
    }
    return cache.notices;
  }

  function loadChapterJsonSync(sid, chMeta) {
    var chNum = Math.max(1, Number((chMeta && (chMeta.i || chMeta.id)) || 1));
    var key = sid + ":" + chNum;
    if (Object.prototype.hasOwnProperty.call(cache.chapters, key)) return cache.chapters[key];
    var lowSid = String(sid || "").toLowerCase();
    var isCbse = lowSid.indexOf("cb") !== -1;
    var clsMatch = lowSid.match(/(1[012]|[6-9])/);
    var clsNum = clsMatch ? clsMatch[1] : "12";
    var baseSub = lowSid.replace(/(bseb|cb)?(1[012]|[6-9])$/, "");
    var pad = chNum < 10 ? "0" + chNum : String(chNum);
    var candidates = [];
    candidates.push("./notes_data/boards/" + (isCbse ? "cbse" : "bseb") + "/class" + clsNum + "/" + baseSub + "/ch" + pad + ".json");
    if (chMeta && chMeta.f) candidates.push("./notes_data/" + chMeta.f);
    candidates.push("./notes_data/boards/" + (isCbse ? "bseb" : "cbse") + "/class" + clsNum + "/" + baseSub + "/ch" + pad + ".json");
    var parsed = null;
    for (var k = 0; k < candidates.length; k++) {
      var txt = loadTextSync(candidates[k]);
      if (txt && txt.charAt(0) === "{") {
        try {
          var obj = JSON.parse(txt);
          if (obj && typeof obj === "object") {
            obj.id = Number(obj.id || chNum);
            if (!obj.titleHindi && chMeta && chMeta.h) obj.titleHindi = chMeta.h;
            if (!obj.titleEnglish && chMeta && chMeta.e) obj.titleEnglish = chMeta.e;
            parsed = obj;
            break;
          }
        } catch (_e) {}
      }
    }
    cache.chapters[key] = parsed;
    return parsed;
  }

  function buildSubjectJson(sid, chapterIdsJson) {
    var arr = getSubjectsArr();
    var sub = null;
    for (var i = 0; i < arr.length; i++) {
      if ((arr[i].id || arr[i].i) === sid) {
        sub = arr[i];
        break;
      }
    }
    if (!sub) return "{}";
    var ids = [];
    try { ids = JSON.parse(chapterIdsJson || "[]"); } catch (_e) { ids = []; }
    var idSet = {};
    if (Array.isArray(ids)) {
      ids.forEach(function (id) { idSet[Number(id)] = true; });
    }
    var chMetas = (sub.c || []).filter(function (c) {
      return !ids.length || idSet[Number(c.i || c.id)];
    });
    var chapters = [];
    for (var j = 0; j < chMetas.length; j++) {
      var full = loadChapterJsonSync(sid, chMetas[j]);
      if (full) {
        chapters.push(full);
      } else {
        chapters.push({
          id: Number(chMetas[j].i || chMetas[j].id || (j + 1)),
          unitId: chMetas[j].u || "",
          unitLabel: chMetas[j].l || "",
          titleHindi: chMetas[j].h || "",
          titleEnglish: chMetas[j].e || "",
          mcqs: [],
          shortQuestions: [],
          longQuestions: []
        });
      }
    }
    return JSON.stringify({
      id: sid,
      nameHindi: sub.h,
      nameEnglish: sub.e,
      chapters: chapters
    });
  }

  function resolveCb(cbId, json) {
    try {
      if (cbId && typeof window.__resolveBridgePromise === "function") {
        window.__resolveBridgePromise(String(cbId), json);
      }
    } catch (_e) {}
  }

  function lastStringArg(args) {
    for (var i = args.length - 1; i >= 0; i--) {
      if (typeof args[i] === "string" && args[i]) return args[i];
    }
    return null;
  }

  function defaultAsyncJson(name) {
    if (/SubjectsIndex/i.test(name)) return getSubjectsText();
    if (/TopicTaxonomy/i.test(name)) return getTaxonomyText();
    if (/ModelPapers/i.test(name)) return getPapersText();
    if (/Notices/i.test(name)) return getNoticesText();
    if (/PracticeBank|Bookmark|SavedQuestions|Flashcards/i.test(name)) return "[]";
    return "{}";
  }

  function refreshFromStorage() {
    state = loadState();
    applyDocumentTheme(state.themeMode, state.accentHex);
  }

  var target = {
    /* Onboarding & Profile */
    isOnboardingDone: function () {
      return state.onboardingDone === true && localStorage.getItem("bseb_onboarding_done") === "1";
    },
    setOnboardingDone: function (done) {
      state.onboardingDone = done === true;
      try {
        if (state.onboardingDone) {
          localStorage.setItem("bseb_onboarding_done", "1");
        } else {
          localStorage.removeItem("bseb_onboarding_done");
          localStorage.removeItem("bseb_onboarding_profile_v1");
        }
      } catch (_e) {}
      saveState(state);
      notifyShell("stateChanged");
    },
    getStudentName: function () { return state.studentName || "Student"; },
    getStudentAvatar: function () { return state.studentAvatar || "scholar"; },
    getStudentProfileJson: function () {
      return JSON.stringify({
        studentName: state.studentName || "Student",
        district: state.district || "Patna",
        studentState: state.studentState || "Bihar",
        classLevel: state.classLevel || "10th",
        board: state.board || "BSEB",
        goalCategory: state.goalCategory || "board",
        stream: state.stream || "pcmb",
        targetTrackId: state.targetTrackId || "bseb_matric",
        dailyTargetGoal: state.dailyTargetGoal || 3
      });
    },
    getStudentIdentityJson: function () { return "{}"; },
    setStudentIdentity: function () {},
    applyOnboardingWizardJson: function (json) {
      try {
        var d = JSON.parse(json || "{}");
        if (d.studentName) state.studentName = String(d.studentName);
        if (d.studentAvatar) state.studentAvatar = String(d.studentAvatar);
        if (d.studentDistrict) state.district = String(d.studentDistrict);
        if (d.studentState) state.studentState = String(d.studentState);
        if (d.classLevel) state.classLevel = String(d.classLevel);
        if (d.board) state.board = String(d.board);
        if (d.goalCategory) state.goalCategory = String(d.goalCategory);
        if (d.stream) state.stream = String(d.stream);
        if (d.targetTrackId) state.targetTrackId = String(d.targetTrackId);
        if (d.studyMedium) state.studyMedium = d.studyMedium === "en" ? "en" : "hi";
        if (d.activeLanguageSubject) state.activeLanguageSubject = d.activeLanguageSubject === "urdu" ? "urdu" : "hindi";
        if (d.themeMode) state.themeMode = String(d.themeMode);
        if (d.dailyTargetGoal) state.dailyTargetGoal = Number(d.dailyTargetGoal) || 3;
        if (Array.isArray(d.enabledSubjects) && d.enabledSubjects.length) {
          state.enabledSubjects = d.enabledSubjects.slice();
        }
        state.onboardingDone = true;
        try {
          localStorage.setItem("bseb_onboarding_done", "1");
        } catch (_e) {}
        saveState(state);
        applyDocumentTheme(state.themeMode, state.accentHex);
        notifyShell("onboardingComplete", { studentName: state.studentName, themeMode: state.themeMode });
        notifyShell("profileUpdated", { studentName: state.studentName, themeMode: state.themeMode });
      } catch (_e) {}
    },
    relaunchSetupWizard: function () {
      state.onboardingDone = false;
      state.auth.guestMode = false;
      try {
        localStorage.removeItem("bseb_onboarding_done");
        localStorage.removeItem("bseb_onboarding_profile_v1");
        localStorage.removeItem("abhyasos.portalGuestMode.v1");
      } catch (_e) {}
      saveState(state);
      notifyShell("relaunchWizard");
    },
    getDailyTargetGoal: function () { return Number(state.dailyTargetGoal) || 3; },
    setDailyTargetGoal: function (goal) {
      state.dailyTargetGoal = Number(goal) || 3;
      saveState(state);
      notifyShell("stateChanged");
    },

    /* Auth (integrated with real PHP/SQLite auth and Google simulation) */
    getGoogleAuthStateJson: function () {
      return JSON.stringify(state.auth);
    },
    requestGoogleSignIn: function () {
      var email = "student.demo@abhyasos.edu";
      var name = state.studentName && state.studentName !== "Student" ? state.studentName : "Abhyas Student";
      fetch("/api/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
        body: JSON.stringify({ email: email, password: "password123" })
      }).then(function (r) {
        if (r.ok) return r.json();
        return fetch("/api/auth/register", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
          body: JSON.stringify({ name: name, email: email, password: "password123", class: "class10", board: "bseb", medium: "hi" })
        }).then(function (rr) { return rr.json(); });
      }).then(function (data) {
        var u = (data && data.user) || { id: "std_google_1", name: name, email: email, role: "student" };
        state.studentName = u.name || name;
        state.auth = {
          configured: true,
          signedIn: true,
          consentAccepted: true,
          isAdmin: false,
          role: u.role || "student",
          guestMode: false,
          uid: String(u.id || "std_google_1"),
          email: u.email || email,
          displayName: u.name || name,
          provider: "google",
          phoneNumber: "",
          recentEmail: u.email || email,
          recentName: u.name || name,
          recentProvider: "google",
          csrfToken: (data && data.csrfToken) || ""
        };
        try { localStorage.removeItem("abhyasos.portalGuestMode.v1"); } catch (_e) {}
        saveState(state);
        if (typeof window.onNativeGoogleAuthResult === "function") {
          window.onNativeGoogleAuthResult(JSON.stringify(state.auth));
        }
        notifyShell("authUpdated", { auth: state.auth });
      }).catch(function () {
        state.auth = {
          configured: true,
          signedIn: true,
          consentAccepted: true,
          isAdmin: false,
          role: "student",
          guestMode: false,
          uid: "std_google_demo",
          email: email,
          displayName: name,
          provider: "google",
          phoneNumber: "",
          recentEmail: email,
          recentName: name,
          recentProvider: "google"
        };
        try { localStorage.removeItem("abhyasos.portalGuestMode.v1"); } catch (_e) {}
        saveState(state);
        if (typeof window.onNativeGoogleAuthResult === "function") {
          window.onNativeGoogleAuthResult(JSON.stringify(state.auth));
        }
        notifyShell("authUpdated", { auth: state.auth });
      });
    },
    requestEmailPasswordSignIn: function (email, password) {
      var em = String(email || "").trim();
      var pw = String(password || "");
      fetch("/api/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
        body: JSON.stringify({ email: em, password: pw })
      }).then(function (r) {
        return r.json().then(function (d) { return { ok: r.ok, data: d }; });
      }).then(function (res) {
        if (!res.ok || !res.data || !res.data.user) {
          var errMsg = (res.data && res.data.error) || "Invalid email or password.";
          if (typeof window.onNativeGoogleAuthResult === "function") {
            window.onNativeGoogleAuthResult(JSON.stringify({ error: errMsg, signedIn: false }));
          }
          return;
        }
        var u = res.data.user;
        state.studentName = u.name || state.studentName;
        state.auth = {
          configured: true,
          signedIn: true,
          consentAccepted: true,
          isAdmin: ["super_admin", "content_admin", "moderator", "teacher"].indexOf(String(u.role || "").toLowerCase()) !== -1,
          role: u.role || "student",
          guestMode: false,
          uid: String(u.id || ""),
          email: u.email || em,
          displayName: u.name || state.studentName,
          provider: "password",
          phoneNumber: "",
          recentEmail: u.email || em,
          recentName: u.name || state.studentName,
          recentProvider: "password",
          csrfToken: res.data.csrfToken || ""
        };
        try { localStorage.removeItem("abhyasos.portalGuestMode.v1"); } catch (_e) {}
        saveState(state);
        if (typeof window.onNativeGoogleAuthResult === "function") {
          window.onNativeGoogleAuthResult(JSON.stringify(state.auth));
        }
        notifyShell("authUpdated", { auth: state.auth });
      }).catch(function (err) {
        if (typeof window.onNativeGoogleAuthResult === "function") {
          window.onNativeGoogleAuthResult(JSON.stringify({ error: err.message || "Unable to sign in.", signedIn: false }));
        }
      });
    },
    requestEmailPasswordSignUp: function (email, password) {
      var em = String(email || "").trim();
      var pw = String(password || "");
      var nm = state.studentName && state.studentName !== "Student" ? state.studentName : (em.split("@")[0] || "Student");
      fetch("/api/auth/register", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
        body: JSON.stringify({
          name: nm,
          email: em,
          password: pw,
          class: state.classLevel ? ("class" + String(state.classLevel).replace(/\D/g, "")) : "class10",
          board: String(state.board || "bseb").toLowerCase(),
          medium: state.studyMedium || "hi"
        })
      }).then(function (r) {
        return r.json().then(function (d) { return { ok: r.ok, data: d }; });
      }).then(function (res) {
        if (!res.ok || !res.data || !res.data.user) {
          var errMsg = (res.data && res.data.error) || "Unable to create account.";
          if (typeof window.onNativeGoogleAuthResult === "function") {
            window.onNativeGoogleAuthResult(JSON.stringify({ error: errMsg, signedIn: false }));
          }
          return;
        }
        var u = res.data.user;
        state.studentName = u.name || nm;
        state.auth = {
          configured: true,
          signedIn: true,
          consentAccepted: true,
          isAdmin: false,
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
        try { localStorage.removeItem("abhyasos.portalGuestMode.v1"); } catch (_e) {}
        saveState(state);
        if (typeof window.onNativeGoogleAuthResult === "function") {
          window.onNativeGoogleAuthResult(JSON.stringify(state.auth));
        }
        notifyShell("authUpdated", { auth: state.auth });
      }).catch(function (err) {
        if (typeof window.onNativeGoogleAuthResult === "function") {
          window.onNativeGoogleAuthResult(JSON.stringify({ error: err.message || "Unable to register.", signedIn: false }));
        }
      });
    },
    requestPasswordReset: function (email) {
      if (typeof window.showPortalToast === "function") {
        window.showPortalToast("Password reset instructions sent to " + email, "ok");
      }
    },
    requestGoogleSignOut: function () {
      var prevCsrf = (state.auth && state.auth.csrfToken) || "";
      var headers = { "X-Requested-With": "XMLHttpRequest" };
      if (prevCsrf) headers["X-CSRF-Token"] = prevCsrf;
      fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
        headers: headers
      }).catch(function () {});
      state.auth = defaultState().auth;
      state.auth.guestMode = false;
      state.onboardingDone = false;
      try {
        localStorage.removeItem("bseb_onboarding_done");
        localStorage.removeItem("bseb_onboarding_profile_v1");
        localStorage.removeItem("abhyasos.portalGuestMode.v1");
      } catch (_e) {}
      saveState(state);
      if (typeof window.onNativeGoogleAuthResult === "function") {
        window.onNativeGoogleAuthResult(JSON.stringify(state.auth));
      }
      notifyShell("authUpdated", { auth: state.auth });
      notifyShell("relaunchWizard");
    },
    setGuestModeActive: function (active) {
      state.auth.guestMode = active === true;
      if (active) {
        state.auth.signedIn = false;
        try { localStorage.setItem("abhyasos.portalGuestMode.v1", "1"); } catch (_e) {}
      } else {
        try { localStorage.removeItem("abhyasos.portalGuestMode.v1"); } catch (_e) {}
      }
      saveState(state);
      notifyShell("authUpdated", { auth: state.auth });
    },
    setPreLoginGateActive: function (active) {
      notifyShell("preLoginGate", { active: !!active });
    },
    triggerAutoGoogleOneTap: function () {},
    dismissRecentLoginHint: function () {},

    /* Study Preferences */
    getStudyMedium: function () { return state.studyMedium || "hi"; },
    setStudyMedium: function (m) {
      state.studyMedium = m === "en" ? "en" : "hi";
      saveState(state);
      notifyShell("stateChanged");
    },
    getActiveLanguageSubject: function () { return state.activeLanguageSubject || "hindi"; },
    setActiveLanguageSubject: function (s) {
      state.activeLanguageSubject = s === "urdu" ? "urdu" : "hindi";
      saveState(state);
    },
    getEnabledSubjectsJson: function () {
      return JSON.stringify(state.enabledSubjects || DEFAULT_SUBJECTS);
    },
    getDefaultPracticeMode: function () { return "timed"; },
    getThemeMode: function () { return state.themeMode || "abhyas-dark"; },
    setThemeMode: function (m) {
      state.themeMode = String(m || "abhyas-dark");
      saveState(state);
      applyDocumentTheme(state.themeMode, state.accentHex);
      notifyShell("themeChanged", { themeMode: state.themeMode, accentHex: state.accentHex });
      return state.themeMode;
    },
    syncAppTheme: function (themeId) {
      if (themeId) {
        state.themeMode = String(themeId);
        saveState(state);
        applyDocumentTheme(state.themeMode, state.accentHex);
        notifyShell("themeChanged", { themeMode: state.themeMode, accentHex: state.accentHex });
      }
      return state.themeMode;
    },
    isDarkThemeActive: function () {
      return ["abhyas-dark", "amoled", "midnight", "cyber", "eye-shield"].indexOf(state.themeMode) !== -1;
    },
    getCustomAccentHex: function () { return state.accentHex || ""; },
    getAiModelTier: function () { return state.aiModelTier || "lite"; },
    getFeatureControlsJson: function () { return "{}"; },
    setFeatureControlsJson: function () {},
    getFeatureGrantsJson: function () { return "{}"; },
    setFeatureGrantJson: function () {},
    isFloatingAiBubbleEnabled: function () { return state.floatingAiBubble === true; },
    isNetworkMetered: function () { return false; },

    /* Real Content Indexes */
    getSubjectsIndexJson: function () { return getSubjectsText(); },
    getSubjectsIndexJsonAsync: function (cb) { resolveCb(cb, getSubjectsText()); },
    getSubjectJson: function (sid, ch) { return buildSubjectJson(String(sid || ""), ch); },
    getSubjectJsonAsync: function (sid, ch, cb) { resolveCb(cb, buildSubjectJson(String(sid || ""), ch)); },
    getTopicTaxonomyJson: function () { return getTaxonomyText(); },
    getTopicTaxonomyJsonAsync: function (cb) { resolveCb(cb, getTaxonomyText()); },
    getModelPapersJson: function () { return getPapersText(); },
    getModelPapersJsonAsync: function (cb) { resolveCb(cb, getPapersText()); },
    getModelPaperJson: function () { return "{}"; },
    getModelPaperJsonAsync: function (_id, cb) { resolveCb(cb, "{}"); },
    getPracticeBankJson: function () { return "[]"; },
    getPracticeBankJsonAsync: function (_sid, cb) { resolveCb(cb, "[]"); },
    getQuestionOverridesJson: function () { return "{}"; },

    /* Persisted Study Data */
    getAnalyticsJson: function () { return state.analytics || "{}"; },
    saveAnalyticsJson: function (j) {
      if (typeof j === "string" && j) {
        state.analytics = j;
        saveState(state);
      }
    },
    getQuickRevisionJson: function () { return state.quickRevision || "{}"; },
    saveQuickRevisionJson: function (j) {
      if (typeof j === "string" && j) {
        state.quickRevision = j;
        saveState(state);
      }
    },
    getBookmarksJson: function () { return state.bookmarks || "[]"; },
    removeBookmark: function (subjectId, chapterId) {
      try {
        var list = JSON.parse(state.bookmarks || "[]");
        var next = list.filter(function (b) {
          return !(b.subjectId === subjectId && Number(b.chapterId) === Number(chapterId));
        });
        state.bookmarks = JSON.stringify(next);
        saveState(state);
        notifyShell("stateChanged");
      } catch (_e) {}
    },
    getCompletedChaptersJson: function () { return state.completed || "{}"; },
    saveCompletedChaptersJson: function (j) {
      if (typeof j === "string" && j) {
        state.completed = j;
        saveState(state);
        notifyShell("stateChanged");
      }
    },
    getSavedQuestionsJson: function () { return state.savedQuestions || "[]"; },
    saveSavedQuestionsJson: function (j) {
      if (typeof j === "string" && j) {
        state.savedQuestions = j;
        saveState(state);
      }
    },
    getCustomFlashcardsJson: function () { return state.customFlashcards || "[]"; },
    saveCustomFlashcardsJson: function (j) {
      if (typeof j === "string" && j) {
        state.customFlashcards = j;
        saveState(state);
      }
    },
    syncCompletedTestsCount: function () {},

    /* Official Notices */
    getUnreadNoticesCount: function () {
      try {
        var notices = JSON.parse(getNoticesText());
        var readSet = {};
        (state.readNotices || []).forEach(function (id) { readSet[id] = true; });
        return notices.filter(function (n) { return !readSet[n.id]; }).length;
      } catch (_e) {
        return 0;
      }
    },
    fetchOfficialBsebNotices: function () { return getNoticesText(); },
    fetchOfficialBsebNoticesAsync: function (cb) {
      var baseJson = getNoticesText();
      var baseArr = [];
      try { baseArr = JSON.parse(baseJson); if (!Array.isArray(baseArr)) baseArr = []; } catch (_e) { baseArr = []; }
      fetch("/api/feeds/notifications", { credentials: "same-origin" })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          var liveItems = (d && Array.isArray(d.items)) ? d.items : [];
          var seen = {};
          var merged = [];
          liveItems.forEach(function (it) {
            if (!it || !it.title) return;
            var id = String(it.id || it.title);
            if (seen[id]) return;
            seen[id] = true;
            merged.push({
              id: id,
              title: it.title,
              titleEn: it.title,
              titleHi: it.titleHi || it.title,
              summary: it.summary || "",
              summaryEn: it.summary || "",
              category: it.category || "Broadcast",
              issuedDate: String(it.created_at || "").slice(0, 10) || new Date().toISOString().slice(0, 10),
              url: it.url || "/feeds",
              priority: it.priority || "high",
              source: it.source || "AbhyasOS Admin"
            });
          });
          baseArr.forEach(function (b) {
            var bid = String((b && b.id) || "");
            if (bid && seen[bid]) return;
            merged.push(b);
          });
          var json = JSON.stringify(merged);
          if (typeof window.onNativeOfficialBsebNoticesResult === "function") {
            window.onNativeOfficialBsebNoticesResult(cb, json);
          }
          resolveCb(cb, json);
        })
        .catch(function () {
          if (typeof window.onNativeOfficialBsebNoticesResult === "function") {
            window.onNativeOfficialBsebNoticesResult(cb, baseJson);
          }
          resolveCb(cb, baseJson);
        });
    },
    openNotices: function () { notifyShell("openNotices"); },

    /* Status & Misc */
    getOfflineAiModelStatus: function () {
      return '{"state":"RULE_BASED_ACTIVE","statusLabel":"Ready · Rule-Based Active","progress":0}';
    },
    getPhoneFocusState: function () { return JSON.stringify(state.focusShield || {}); },
    getDigitalWellbeingReport: function () { return "{}"; },
    getNativeFocusReport: function () { return "{}"; },
    getDeviceOemInfo: function () { return "{}"; },
    getAppVersionInfo: function () {
      return JSON.stringify({ versionName: "1.0", versionCode: 1, buildType: "web-preview" });
    },
    getUpdateRouterConfigJson: function () {
      return loadTextSync("./update_router.json") || "{}";
    },
    getExamEnvironmentStatusJson: function () { return "{}"; },
    getOtaStatusJson: function () { return "{}"; },
    getTargetBoardScore: function () { return 90; },
    getCommunityStateJson: function () { return "{}"; },

    /* Async Native Callbacks */
    getFirebaseIdTokenAsync: function (cb) { resolveCb(cb, ""); },
    fetchLeaderboard: function (cb) {
      var payload = JSON.stringify({ ok: true, entries: [] });
      if (typeof window.onNativeLeaderboardResult === "function") {
        window.onNativeLeaderboardResult(cb, payload);
      }
      resolveCb(cb, payload);
    },
    fetchLiveCommunityState: function (cb) { resolveCb(cb, "{}"); },
    adminFetchChapterNotes: function (cls, sub, chId, cb) {
      var cleanCls = String(cls || "class12").replace(/[^a-z0-9]/gi, "");
      var cleanSub = String(sub || "physics").toLowerCase().replace(/[^a-z0-9_]/gi, "");
      var chNum = Math.max(1, Number(chId || 1));
      var chPad = chNum < 10 ? "0" + chNum : String(chNum);
      var urlBseb = "./notes_data/boards/bseb/" + cleanCls + "/" + cleanSub + "/ch" + chPad + ".json";
      var urlCbse = "./notes_data/boards/cbse/" + cleanCls + "/" + cleanSub + "/ch" + chPad + ".json";
      fetch(urlBseb)
        .then(function (r) { return r.ok ? r.json() : fetch(urlCbse).then(function (r2) { return r2.ok ? r2.json() : null; }); })
        .then(function (data) {
          var payload;
          if (data) {
            var chObj = (data.chapters && data.chapters[0]) ? data.chapters[0] : data;
            payload = JSON.stringify({
              ok: true,
              op: "fetch",
              titleEnglish: chObj.titleEnglish || chObj.title || ("Chapter " + chNum),
              titleHindi: chObj.titleHindi || chObj.titleEnglish || ("अध्याय " + chNum),
              overview: chObj.overview || chObj.summary || "",
              overviewEn: chObj.overviewEn || chObj.overview || "",
              fullNotesHtml: chObj.fullNotesHtml || "",
              fullNotesHtmlEn: chObj.fullNotesHtmlEn || "",
              status: chObj.status || "published",
              version: chObj.version || 1
            });
          } else {
            payload = JSON.stringify({ ok: false, error: "Chapter JSON not found (" + cleanCls + "/" + cleanSub + "/ch" + chPad + ")" });
          }
          if (typeof window.onNativeAdminChapterNotesResult === "function") {
            window.onNativeAdminChapterNotesResult(cb || "admin_chapter_notes", payload);
          }
        })
        .catch(function () {
          var errPayload = JSON.stringify({ ok: false, error: "Unable to load chapter notes locally." });
          if (typeof window.onNativeAdminChapterNotesResult === "function") {
            window.onNativeAdminChapterNotesResult(cb || "admin_chapter_notes", errPayload);
          }
        });
    },
    submitLeaderboardResult: function () { resolveCb(lastStringArg(Array.prototype.slice.call(arguments)), "{}"); },
    explainInAasanBhasha: function () { resolveCb(lastStringArg(Array.prototype.slice.call(arguments)), "{}"); },
    evaluateSubjectiveAnswer: function () { resolveCb(lastStringArg(Array.prototype.slice.call(arguments)), "{}"); },

    /* Native Navigation & Top Bar Sync -> delegated to parent Android shell */
    updateTopBarTargetBadge: function (text) { notifyShell("badgeTarget", { text: String(text || "") }); },
    updateTopBarStreakBadge: function (text) { notifyShell("badgeStreak", { text: String(text || "") }); },
    updateTopBarXpBadge: function (text) { notifyShell("badgeXp", { text: String(text || "") }); },
    syncWidgetTargetProgress: function () { notifyShell("stateChanged"); },
    syncCountdownWidget: function () {},
    syncCloudVault: function () {},
    syncRoleChrome: function (effectiveRole, demoStudentActive) {
      var cleanRole = String(effectiveRole || "").trim().toLowerCase();
      var showStudent = !!demoStudentActive || cleanRole === "student" || cleanRole === "topper" || cleanRole === "";
      notifyShell("roleChrome", { role: cleanRole, showStudent: showStudent });
    },
    setAdminHomeTab: function (tab) {
      notifyShell("adminHomeTab", { tab: String(tab || "home") });
    },
    setFocusTimerActive: function (active) { notifyShell("focusTimer", { active: !!active }); },
    setExamMode: function (active) { notifyShell("examMode", { active: !!active }); },
    setXpHubFullscreen: function (active) { notifyShell("xpHubFullscreen", { active: !!active }); },
    setLeaderboardPage: function (active) { notifyShell("leaderboardPage", { active: !!active }); },
    setPolicyConsentAccepted: function () {},
    performOptionHapticFeedback: function () {
      if (state.hapticFeedback && navigator.vibrate) {
        try { navigator.vibrate(14); } catch (_e) {}
      }
    },
    reportWebError: function (m) { console.warn("[AbhyasOS bridge]", m); },
    openSettings: function () { notifyShell("openSettings"); },
    openSettingsFromWeb: function () { notifyShell("openSettings"); },
    openNavigationDrawer: function () { notifyShell("openDrawer"); },
    openDashboard: function () { notifyShell("switchTab", { tab: "dashboard" }); },
    openChapterNotes: function (subjectId, chapterId) {
      notifyShell("openChapterNotes", { subjectId: String(subjectId || ""), chapterId: Number(chapterId || 1) });
    },
    openRevisionTab: function (mode, subjectId, chapterId) {
      notifyShell("switchTab", { tab: "revision", mode: mode || "", subjectId: subjectId || "", chapterId: chapterId || 0 });
    },
    launchTestFromDashboard: function (subjectId, chapterId, paperId) {
      notifyShell("switchTab", { tab: "tests", subjectId: subjectId || "", chapterId: chapterId || 0, paperId: paperId || "" });
    },
    returnToDashboardFromDirectTest: function () { notifyShell("switchTab", { tab: "dashboard" }); },
    openPhoneFocusSettings: function () { notifyShell("openFocusShield"); },
    openOemStoreUpdate: function () { notifyShell("openSettings"); },
    printCustomHtmlDocument: function () { window.print(); },
    exportPdfReport: function () { window.print(); },
    saveSilentPdf: function () { window.print(); },
    speakText: function (txt) {
      try {
        if ("speechSynthesis" in window && txt) {
          window.speechSynthesis.cancel();
          var u = new SpeechSynthesisUtterance(String(txt));
          u.lang = state.studyMedium === "en" ? "en-IN" : "hi-IN";
          window.speechSynthesis.speak(u);
        }
      } catch (_e) {}
    },
    stopSpeaking: function () {
      try { if ("speechSynthesis" in window) window.speechSynthesis.cancel(); } catch (_e) {}
    },
    adminFetchDashboard: function () {
      Promise.all([
        fetch("/api/admin/overview", { credentials: "same-origin" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
        fetch("/api/admin/users?limit=50", { credentials: "same-origin" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
        fetch("/api/admin/reports?limit=50", { credentials: "same-origin" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
        fetch("/api/admin/audit-logs?limit=30", { credentials: "same-origin" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
      ]).then(function (res) {
        var ov = res[0] || {};
        var users = (res[1] && Array.isArray(res[1].users)) ? res[1].users : [];
        var reports = (res[2] && Array.isArray(res[2].reports)) ? res[2].reports : [];
        var logs = (res[3] && Array.isArray(res[3].logs)) ? res[3].logs : [];
        var payload = ov.ok === false
          ? { error: ov.error || "Sign in as an admin to load real data." }
          : {
              users: users.map(function (u) {
                return { uid: String(u.id), displayName: u.name || u.email, email: u.email, role: u.role || "student", classLevel: u.student_class || "", board: u.board || "", banned: !!u.is_banned };
              }),
              crashReports: [],
              liveTests: [],
              broadcasts: [],
              feedback: reports.map(function (r) {
                return { id: String(r.id), message: r.reason || r.details || r.message || "", status: r.status || "open", createdAt: r.created_at || "" };
              }),
              auditLogs: logs,
              overview: ov.kpis || ov.stats || ov
            };
        if (typeof window.onNativeAdminData === "function") {
          try { window.onNativeAdminData(JSON.stringify(payload)); } catch (_e) {}
        }
      }).catch(function () {
        if (typeof window.onNativeAdminData === "function") {
          try { window.onNativeAdminData(JSON.stringify({ error: "Could not reach PHP admin API." })); } catch (_e) {}
        }
      });
    },
    adminFetchSystemHealth: function () {
      fetch("/api/admin/overview", { credentials: "same-origin" })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (typeof window.onNativeAdminSystemHealthResult === "function") {
            window.onNativeAdminSystemHealthResult(JSON.stringify(d || { status: "ok" }));
          }
        }).catch(function () {});
    },
    adminFetchJobStatus: function () {
      if (typeof window.onNativeAdminJobStatusResult === "function") {
        try { window.onNativeAdminJobStatusResult(JSON.stringify({ jobs: [] })); } catch (_e) {}
      }
    },
    adminListCollection: function (colName) {
      var ep = String(colName || "").indexOf("report") !== -1 ? "/api/admin/reports" : "/api/admin/users?limit=50";
      fetch(ep, { credentials: "same-origin" })
        .then(function (r) { return r.ok ? r.json() : { error: "Unauthorized" }; })
        .then(function (d) {
          var arr = (d && (d.users || d.reports)) || [];
          if (typeof window.onNativeAdminCollectionResult === "function") {
            window.onNativeAdminCollectionResult(String(colName || ""), "", JSON.stringify(arr));
          }
        }).catch(function () {});
    },
    adminUpdateUserRole: function (uid, role, cb) {
      var csrf = (state.auth && state.auth.csrfToken) || "";
      fetch("/api/admin/users/role", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf },
        body: JSON.stringify({ userId: Number(uid), role: String(role || "student") })
      }).then(function (r) { return r.json().catch(function () { return { ok: r.ok }; }); })
        .then(function (d) { resolveCb(cb, JSON.stringify(d)); })
        .catch(function () { resolveCb(cb, JSON.stringify({ ok: false, error: "Role update failed" })); });
    },
    adminPublishBroadcast: function (payloadJson, cb) {
      var csrf = (state.auth && state.auth.csrfToken) || "";
      var p = {};
      try { p = typeof payloadJson === "string" ? JSON.parse(payloadJson) : (payloadJson || {}); } catch (_e) { p = {}; }
      fetch("/api/admin/feeds/update", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf },
        body: JSON.stringify({
          type: "notices",
          item: {
            titleEn: p.title || p.titleEn || "Admin Broadcast",
            titleHi: p.titleHi || p.title || "Admin Broadcast",
            category: p.category || "Broadcast",
            summaryEn: p.message || p.summary || p.summaryEn || "",
            url: p.url || "/feeds"
          }
        })
      }).then(function (r) { return r.json().catch(function () { return { ok: r.ok }; }); })
        .then(function (d) { resolveCb(cb, JSON.stringify(d)); })
        .catch(function () { resolveCb(cb, JSON.stringify({ ok: false, error: "Broadcast failed" })); });
    },
    adminFetchChapterNotes: function (subjectId, chapterId, cb) {
      var cls = String(subjectId || "").indexOf("10") !== -1 ? "class10" : "class12";
      fetch("/api/admin/content/chapter-full?class=" + encodeURIComponent(cls) + "&subject=" + encodeURIComponent(String(subjectId || "")) + "&chapterId=" + encodeURIComponent(String(chapterId || 1)), {
        credentials: "same-origin"
      }).then(function (r) { return r.json().catch(function () { return { ok: false }; }); })
        .then(function (d) { resolveCb(cb, JSON.stringify(d)); })
        .catch(function () { resolveCb(cb, JSON.stringify({ ok: false })); });
    },
    adminSaveChapterNotes: function (payloadJson, cb) {
      var csrf = (state.auth && state.auth.csrfToken) || "";
      var body = typeof payloadJson === "string" ? payloadJson : JSON.stringify(payloadJson || {});
      fetch("/api/admin/content/chapter-notes", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf },
        body: body
      }).then(function (r) { return r.json().catch(function () { return { ok: r.ok }; }); })
        .then(function (d) { resolveCb(cb, JSON.stringify(d)); })
        .catch(function () { resolveCb(cb, JSON.stringify({ ok: false })); });
    },
    adminInspectStudent: function (uid, cb) {
      fetch("/api/admin/users?limit=100", { credentials: "same-origin" })
        .then(function (r) { return r.ok ? r.json() : { users: [] }; })
        .then(function (d) {
          var found = (d.users || []).find(function (u) { return String(u.id) === String(uid); }) || null;
          resolveCb(cb, JSON.stringify({ ok: !!found, user: found }));
        }).catch(function () { resolveCb(cb, JSON.stringify({ ok: false })); });
    }
  };

  var bridge = new Proxy(target, {
    get: function (t, prop) {
      if (typeof prop !== "string" || prop === "then" || prop === "toJSON") return undefined;
      if (prop in t) return t[prop];
      return function () {
        var args = Array.prototype.slice.call(arguments);
        if (prop.endsWith("Async")) {
          resolveCb(lastStringArg(args), defaultAsyncJson(prop));
          return undefined;
        }
        if (prop.indexOf("admin") === 0) {
          resolveCb(lastStringArg(args), "{}");
          return undefined;
        }
        if (/^is[A-Z]|^has[A-Z]/.test(prop)) return false;
        if (prop.indexOf("get") === 0 && /Json$/.test(prop)) return "{}";
        if (prop.indexOf("get") === 0 && /Count$/.test(prop)) return 0;
        if (prop.indexOf("get") === 0) return "";
        return undefined;
      };
    }
  });

  window.AndroidBridge = bridge;
  window.NativeBridge = bridge;

  /* Listen for commands sent by the outer Android shell */
  window.addEventListener("message", function (e) {
    if (!e.data || e.data.source !== "abhyas-android-shell") return;
    var msg = e.data;
    if (msg.type === "applyTheme") {
      refreshFromStorage();
      if (typeof window.setAppTheme === "function") {
        try { window.setAppTheme(msg.themeMode || state.themeMode); } catch (_e) {}
      }
    } else if (msg.type === "refresh") {
      refreshFromStorage();
      if (typeof window.refreshDashboard === "function") {
        try { window.refreshDashboard(); } catch (_e) {}
      }
    } else if (msg.type === "invokeModal") {
      var fnName = msg.fn;
      if (fnName === "openPortalAdminPanel") {
        refreshFromStorage();
        if (typeof window.onNativeGoogleAuthResult === "function") {
          try { window.onNativeGoogleAuthResult(JSON.stringify(state.auth)); } catch (_e) {}
        }
        setTimeout(function () {
          var btn = document.getElementById("btnPortalOpenAdmin");
          if (btn) btn.click();
        }, 120);
      } else if (fnName && typeof window[fnName] === "function") {
        try { window[fnName](); } catch (_e) {}
      }
    } else if (msg.type === "adminSync") {
      var refBtn = document.getElementById("btnPortalRoleRefreshAdmin") || document.getElementById("btnPortalAdminRefresh");
      if (refBtn) refBtn.click();
      else if (typeof window.refreshDashboard === "function") {
        try { window.refreshDashboard(); } catch (_e) {}
      }
    } else if (msg.type === "openAdminTab") {
      if (typeof window.__AbhyasOpenAdminTab === "function") {
        try { window.__AbhyasOpenAdminTab(String(msg.tab || "users")); } catch (_e) {}
      } else {
        refreshFromStorage();
        var el = document.querySelector('[data-portal-role-admin-tab="' + String(msg.tab || "users") + '"]') ||
          document.querySelector('[data-adm-console-go="' + String(msg.tab || "users") + '"]');
        if (el) el.click();
      }
    } else if (msg.type === "authResult") {
      refreshFromStorage();
      if (typeof window.onNativeGoogleAuthResult === "function") {
        try { window.onNativeGoogleAuthResult(JSON.stringify(state.auth)); } catch (_e) {}
      }
    }
  });

  /* Watch portal DOM for fullscreen/overlay views (auth gate, setup wizard, XP hub,
     leaderboard, and modal backdrops) so the outer simulator shell hides background
     bars and floating FABs cleanly across every screen. */
  var lastShellSync = { auth: null, ob: null, adm: null, ov: null };
  function syncPortalScreenStateToShell() {
    var authOpen = !!document.querySelector(".portal-auth-fullscreen, #portalAuthBackdrop");
    var obOpen = !!document.getElementById("portalOnboardingBackdrop");
    var admOpen = !!document.getElementById("portalAdminBackdrop");
    var ovOpen = !!document.querySelector(".onboarding-backdrop, .bs-backdrop, .portal-pdf-backdrop, .portal-modal-backdrop");
    if (authOpen !== lastShellSync.auth) {
      lastShellSync.auth = authOpen;
      notifyShell("authFullscreen", { active: authOpen });
    }
    if (obOpen !== lastShellSync.ob) {
      lastShellSync.ob = obOpen;
      notifyShell("onboardingActive", { active: obOpen });
    }
    if (admOpen !== lastShellSync.adm) {
      lastShellSync.adm = admOpen;
      notifyShell("adminPanelOpen", { active: admOpen });
    }
    if (ovOpen !== lastShellSync.ov) {
      lastShellSync.ov = ovOpen;
      notifyShell("portalOverlayOpen", { active: ovOpen });
    }
  }
  function startPortalScreenObserver() {
    if (!document.body || typeof MutationObserver !== "function") return;
    syncPortalScreenStateToShell();
    var rafPending = false;
    var observer = new MutationObserver(function () {
      if (rafPending) return;
      rafPending = true;
      var run = function () {
        rafPending = false;
        syncPortalScreenStateToShell();
      };
      if (typeof queueMicrotask === "function") queueMicrotask(run);
      else setTimeout(run, 0);
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startPortalScreenObserver);
  } else {
    startPortalScreenObserver();
  }
})();
