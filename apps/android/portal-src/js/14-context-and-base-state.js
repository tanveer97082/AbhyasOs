  function createPortalContext(shared, mode) {
    const state = {};
    const fn = {};
    return {
      shared,
      MODE: mode,
      state,
      fn,
      bindState(descriptorsObj) {
        Object.defineProperties(state, Object.getOwnPropertyDescriptors(descriptorsObj));
      },
      registerFn(fnMap) {
        Object.assign(fn, fnMap);
      }
    };
  }
  function initBasePortalState(ctx) {
    const { shared, state, MODE } = ctx;
    const {
      THEME_PRESETS: _SHARED_THEME_PRESETS,
      resolveActiveExamYear: _sharedResolveActiveExamYear,
      DEFAULT_FEATURE_CONTROLS: _SHARED_DEFAULT_FEATURE_CONTROLS
    } = shared;
    const STORAGE_KEY = "bseb_notes_studio_analytics_v2";
    const COMPLETED_CHAPTERS_STORAGE_KEY = "bseb_notes_studio_completed_chapters_v1";
    const configuredPracticeMode = window.AndroidBridge && window.AndroidBridge.getDefaultPracticeMode ? window.AndroidBridge.getDefaultPracticeMode() : "timed";
    let portalExamPackTrackId = "navodaya_jnvst";
    try {
      const savedEp = window.localStorage.getItem("abhyasos_exam_pack_track_v1");
      if (savedEp) portalExamPackTrackId = savedEp;
    } catch (_e) {
    }
    let enabledSubjectsSet = null;
    try {
      if (window.AndroidBridge && window.AndroidBridge.getEnabledSubjectsJson) {
        const parsedSubs = JSON.parse(window.AndroidBridge.getEnabledSubjectsJson() || "[]");
        if (Array.isArray(parsedSubs) && parsedSubs.length > 0) enabledSubjectsSet = new Set(parsedSubs);
      }
    } catch (_e) {
    }
    const portalTtsRate = (function() {
      try {
        const saved = Number(localStorage.getItem("bseb_portal_tts_rate"));
        if (saved === 0.85 || saved === 1 || saved === 1.25 || saved === 1.5) return saved;
      } catch (_e) {
      }
      return 1;
    })();
    const targetDailyGoal = (function() {
      try {
        const raw = window.AndroidBridge && window.AndroidBridge.getDailyTargetGoal ? Number(window.AndroidBridge.getDailyTargetGoal()) : Number(localStorage.getItem("bseb_daily_target_goal_v1") || 10);
        return Number.isFinite(raw) && raw >= 10 && raw <= 70 ? raw : 10;
      } catch (_e) {
        return 10;
      }
    })();
    const portalTargetPlan = (function() {
      const def = { focusSubjectId: "auto", chaptersGoal: 1, cardsGoal: 5, questionsGoal: targetDailyGoal || 10, practiceLayer: 3, pacePreset: "standard" };
      try {
        const raw = localStorage.getItem("bseb_daily_target_plan_v1");
        if (!raw) return def;
        const p = JSON.parse(raw);
        const qVal = Number(p && p.questionsGoal);
        const cVal = Number(p && p.cardsGoal);
        return {
          focusSubjectId: "auto",
          chaptersGoal: [1, 2, 3].includes(Number(p && p.chaptersGoal)) ? Number(p && p.chaptersGoal) : 1,
          cardsGoal: Number.isFinite(cVal) && cVal >= 5 && cVal <= 40 ? cVal : 5,
          questionsGoal: Number.isFinite(qVal) && qVal >= 10 && qVal <= 60 ? qVal : targetDailyGoal || 10,
          practiceLayer: [0, 1, 2, 3, 4].includes(Number(p && p.practiceLayer)) ? Number(p && p.practiceLayer) : 3,
          pacePreset: p && (p.pacePreset === "sprint" || p.pacePreset === "topper") ? p.pacePreset : "standard"
        };
      } catch (_e) {
        return def;
      }
    })();
    const portalOnboardingOpen = (function() {
      if (MODE !== "dashboard") return false;
      try {
        const bridgeDone = !!(window.AndroidBridge && window.AndroidBridge.isOnboardingDone && window.AndroidBridge.isOnboardingDone());
        const localDone = localStorage.getItem("bseb_onboarding_done") === "1";
        if (bridgeDone || localDone) return false;
        try {
          if (window.AndroidBridge && typeof window.AndroidBridge.getGoogleAuthStateJson === "function") {
            const auth = JSON.parse(window.AndroidBridge.getGoogleAuthStateJson() || "{}") || {};
            const r = String(auth.role || "").trim().toLowerCase();
            if (auth.signedIn && (auth.isAdmin === true || auth.isOwner === true || ["admin", "owner", "super_admin", "tutor", "mentor", "tester"].includes(r))) {
              try {
                localStorage.setItem("bseb_onboarding_done", "1");
                if (window.AndroidBridge.setOnboardingDone) window.AndroidBridge.setOnboardingDone(true);
              } catch (_e4) {
              }
              return false;
            }
          }
        } catch (_eAuth) {
        }
        let isExistingStudent = !!localStorage.getItem("bseb_onboarding_profile_v1");
        if (!isExistingStudent && window.AndroidBridge && window.AndroidBridge.getStudentName) {
          const savedName = String(window.AndroidBridge.getStudentName() || "").trim();
          isExistingStudent = !!savedName && savedName.toLowerCase() !== "student";
        }
        if (!isExistingStudent) {
          try {
            const rawAnalytics = localStorage.getItem("bseb_notes_studio_analytics_v2");
            const savedAnalytics = rawAnalytics ? JSON.parse(rawAnalytics) : null;
            const completedRaw = localStorage.getItem("bseb_notes_studio_completed_chapters_v1");
            isExistingStudent = !!(
              (savedAnalytics && Array.isArray(savedAnalytics.history) && savedAnalytics.history.length > 0) ||
              (completedRaw && completedRaw !== "{}" && completedRaw !== "[]")
            );
          } catch (_e2) {
          }
        }
        if (isExistingStudent) {
          try {
            localStorage.setItem("bseb_onboarding_done", "1");
          } catch (_e3) {
          }
          return false;
        }
        return true;
      } catch (_e) {
        return false;
      }
    })();
    const portalStudentAvatar = (function() {
      try {
        if (window.AndroidBridge && window.AndroidBridge.getStudentAvatar) {
          return window.AndroidBridge.getStudentAvatar() || "scholar";
        }
        return localStorage.getItem("bseb_student_avatar_v1") || "scholar";
      } catch (_e) {
        return "scholar";
      }
    })();
    const portalRoleViewAs = (function() {
      try {
        const own = localStorage.getItem("abhyasos_view_as_role_v1");
        if (own) return own;
        const spaRaw = localStorage.getItem("abhyasos.viewAsPerspective.v1");
        if (spaRaw) {
          const parsed = JSON.parse(spaRaw);
          if (parsed && typeof parsed.id === "string") return parsed.id;
        }
        return "";
      } catch (_e) {
        return "";
      }
    })();
    const portalDemoStudent = (function() {
      try {
        const raw = localStorage.getItem("abhyasos_demo_student_v1");
        const p = raw ? JSON.parse(raw) : null;
        return p && typeof p === "object" && p.active ? p : null;
      } catch (_e) {
        return null;
      }
    })();
    const portalRequirePhoneFocus = (function() {
      try {
        return localStorage.getItem("bseb_portal_require_phone_focus_v1") === "1";
      } catch (_e) {
        return false;
      }
    })();
    const portalDownloadedEbooks = (function() {
      try {
        const raw = localStorage.getItem("bseb_downloaded_ebooks_v1");
        const p = raw ? JSON.parse(raw) : {};
        return p && typeof p === "object" ? p : {};
      } catch (_e) {
        return {};
      }
    })();
    const portalFeatureControls = (function() {
      try {
        if (window.AndroidBridge && typeof window.AndroidBridge.getFeatureControlsJson === "function") {
          const raw = window.AndroidBridge.getFeatureControlsJson();
          if (raw && raw.trim().startsWith("{")) return JSON.parse(raw);
        }
        const lsRaw = localStorage.getItem("abhyasos.featureControls.v1");
        if (lsRaw) return JSON.parse(lsRaw);
      } catch (_e) {
      }
      return _SHARED_DEFAULT_FEATURE_CONTROLS || { version: 1, updatedAtIso: "", restrictionMessageEn: "", restrictionMessageHi: "", scopes: {} };
    })();
    const portalLeaderboardConfig = (function() {
      try {
        const raw = localStorage.getItem("abhyasos.leaderboardConfig.v1");
        if (raw) return Object.assign({ enabled: true, allowGuestView: true, showRank: true, showScore: true, showLocation: true, showStreak: true, showNotesButton: true, maxEntries: 25, headline: "Verified Gold Toppers across India (Zero-PII Showcase)" }, JSON.parse(raw) || {});
      } catch (_e) {
      }
      return { enabled: true, allowGuestView: true, showRank: true, showScore: true, showLocation: true, showStreak: true, showNotesButton: true, maxEntries: 25, headline: "Verified Gold Toppers across India (Zero-PII Showcase)" };
    })();
    const portalDismissedLivePopupId = (function() {
      try {
        return sessionStorage.getItem("bseb_portal_dismissed_live_popup_id") || "";
      } catch (_e) {
        return "";
      }
    })();
    const PORTAL_THEME_META = _SHARED_THEME_PRESETS.reduce((acc, preset) => {
      acc[preset.id] = { statusBarHex: preset.statusBarHex, isLight: preset.isLight };
      return acc;
    }, {});
    const PORTAL_GUEST_MODE_KEY = "abhyasos.portalGuestMode.v1";
    const initialPortalGuestMode = (function() {
      try {
        if (window.AndroidBridge && typeof window.AndroidBridge.getGoogleAuthStateJson === "function") {
          const parsed = JSON.parse(window.AndroidBridge.getGoogleAuthStateJson() || "{}");
          if (parsed && parsed.signedIn) {
            try {
              localStorage.removeItem(PORTAL_GUEST_MODE_KEY);
            } catch (_e) {
            }
            return false;
          }
          if (parsed && parsed.guestMode === true) {
            try {
              localStorage.setItem(PORTAL_GUEST_MODE_KEY, "1");
            } catch (_e) {
            }
            return true;
          }
          if (parsed && parsed.guestMode === false) {
            try {
              localStorage.removeItem(PORTAL_GUEST_MODE_KEY);
            } catch (_e) {
            }
            return false;
          }
        }
        return localStorage.getItem(PORTAL_GUEST_MODE_KEY) === "1";
      } catch (_e) {
        return false;
      }
    })();
    Object.assign(state, {
      STORAGE_KEY,
      COMPLETED_CHAPTERS_STORAGE_KEY,
      PORTAL_GUEST_MODE_KEY,
      PORTAL_THEME_META,
      configuredPracticeMode,
      rawSubjectsIndex: [],
      subjectsIndex: [],
      modelPapers: [],
      practiceExtraBank: /* @__PURE__ */ new Map(),
      subjectChapterCache: /* @__PURE__ */ new Map(),
      practiceSetsCatalogCache: null,
      portalExamPackTrackId,
      portalJeeFeedCache: null,
      portalNeetFeedCache: null,
      portalNoticesFilter: "all",
      studyMedium: window.AndroidBridge && window.AndroidBridge.getStudyMedium && window.AndroidBridge.getStudyMedium() === "hi" ? "hi" : "en",
      activeLanguageSubject: window.AndroidBridge && window.AndroidBridge.getActiveLanguageSubject && window.AndroidBridge.getActiveLanguageSubject() === "urdu" ? "urdu" : "hindi",
      enabledSubjectsSet,
      countdownExamYear: Math.max(2027, _sharedResolveActiveExamYear()),
      countdownSubjectId: "biology",
      qrDiagramIdx: 0,
      qrDiagramMode: "explore",
      qrDiagramRevealed: {},
      qrDiagramActivePin: {},
      qrDiagramMatchSelectedPin: {},
      qrDiagramMatchSelectedLabel: {},
      qrDiagramMatchLastMatched: {},
      qrDiagramMatchMatched: {},
      qrDiagramMatchWrong: {},
      qrDiagramMatchMistakes: {},
      qrDiagramQuizState: {},
      portalDiagWrongTimer: null,
      portalMatchWrongTimer: null,
      qrDueIdx: 0,
      qrDueFlipped: false,
      autoGradeFeedback: {},
      autoGradeDetails: {},
      webOcrPreviews: {},
      analytics: null,
      savedQuestions: [],
      cbtExamThemePortal: "light",
      quickRev: null,
      qrMode: "flashcards",
      qrSubjectId: "biology",
      qrChapterId: 1,
      qrSelectedChapters: /* @__PURE__ */ new Set(),
      qrSelectedTopicIds: /* @__PURE__ */ new Set(),
      qrSelectedSubTopicIds: /* @__PURE__ */ new Set(),
      qrExpandedUnits: /* @__PURE__ */ new Set(),
      qrExpandedChapters: /* @__PURE__ */ new Set(),
      qrExpandedTopics: /* @__PURE__ */ new Set(),
      qrTopicFilter: "",
      qrCardIdx: 0,
      qrCardFlipped: false,
      qrLoading: false,
      qrDrillRevealed: {},
      qrSprint: null,
      qrAutoPlayIdx: 0,
      qrAutoPlayRunning: false,
      qrAutoPlayAudio: false,
      qrAutoPlaySpeedMs: 4e3,
      qrAutoPlayTimer: null,
      qrMatch: null,
      qrTfIdx: 0,
      qrTfAnswers: {},
      qrFillIdx: 0,
      qrFillAnswers: {},
      qrFillRevealed: {},
      qrFillGraded: {},
      sheetPicker: null,
      portalTtsRate,
      portalTtsPlaying: false,
      portalTtsSource: "",
      portalChapterPodcast: {
        subjectId: "",
        chapterId: 0,
        items: [],
        index: 0,
        playing: false,
        paused: false,
        rate: portalTtsRate === 1.25 || portalTtsRate === 1.5 ? portalTtsRate : 1
      },
      snapModalOpen: false,
      snapSubjectId: "",
      snapChapterId: 1,
      snapFront: "",
      snapBack: "",
      snapStatus: "",
      portalChapterQuiz: null,
      portalFocusStore: { byChapter: {}, history: [] },
      qrBioDefsOnly: false,
      qrFcSearch: "",
      qrFcFilter: "all",
      qrFcShuffleSeed: 0,
      targetLayerMode: "progressive",
      targetActiveLayer: 1,
      targetDailyGoal,
      testHubScopeOpen: false,
      testBuilderPreset: "",
      testBuilderFormat: "mcq",
      testBuilderGrading: "instant",
      testBuilderTimer: "auto",
      portalTargetPlan,
      dashAnalyticsTab: "mastery",
      portalSubjectDetailId: "",
      portalLiveSyllabusModalOpen: false,
      portalStreakModalOpen: false,
      portalTargetModalOpen: false,
      portalTargetWizardOpen: false,
      portalOnboardingOpen,
      portalStudentAvatar,
      portalOnboardingStep: 1,
      portalOnboardingStepDir: "next",
      portalCommunityState: { activeLiveEvent: null, modularTests: [], broadcastNotice: null, firebaseConfigured: true },
      portalLeaderboardOpen: false,
      portalLeaderboardPageOpen: false,
      portalLeaderboardReturnTo: "dashboard",
      portalLbProfileEntry: null,
      portalXpModalOpen: false,
      portalXpBadgeDetailOpen: false,
      portalXpBadgeDetailId: "",
      portalXpBuffSheetOpen: false,
      portalXpBuffSheetKind: "",
      portalXpHubTab: "daily",
      portalXpCalOpen: false,
      portalXpLedgerOpen: false,
      portalXpLevelsOpen: true,
      portalXpCelebrateTs: 0,
      portalSpinModalOpen: false,
      portalSpinResult: null,
      portalSpinRolling: false,
      portalSpinWheelDeg: 0,
      portalLeaderboardScope: "all",
      portalLeaderboardDistrict: "all",
      portalLeaderboardEventId: "",
      portalLeaderboardLoading: false,
      portalLeaderboardData: { source: "offline_cache", pendingQueueCount: 0, entries: [], myRank: -1, myEntry: null, myName: "Student", myDistrict: "Patna" },
      portalGoogleAuth: { configured: false, signedIn: false, isAdmin: false, role: "student", uid: "", email: "", displayName: "", photoUrl: "" },
      portalGuestMode: initialPortalGuestMode,
      portalAuthModalOpen: false,
      portalAuthGateAutoOpened: false,
      portalAuthGateJustSignedIn: false,
      portalAuthMode: "signin",
      portalAuthStep: "welcome",
      portalAuthBusy: false,
      portalAuthError: "",
      portalAuthNameVal: "",
      portalAuthEmailVal: "",
      portalAuthPasswordVal: "",
      portalPhoneStage: "enter",
      portalPhoneNumberVal: "",
      portalAuthNotice: "",
      portalConsentHighlight: false,
      portalConsentDirty: false,
      portalAutoOneTapDone: false,
      portalUninstallModalOpen: false,
      portalUninstallStatus: "",
      portalLastUninstallMarker: "",
      portalRoleViewAs,
      portalViewAsMenuOpen: false,
      portalMinimizeFaiDrawer: null,
      portalIsFaiExpanded: null,
      portalDemoBuilderOpen: false,
      portalDemoStudent,
      portalCreateDemoOpen: false,
      portalCreateDemoBusy: false,
      portalCreateDemoError: "",
      portalCreatedDemoAccount: null,
      portalTutorBuilderOpen: false,
      portalTutorDraftStatus: "",
      portalMentorBroadcastStatus: "",
      portalTesterFlagMsg: "",
      portalDualOtpTab: "email",
      portalAuthSignInTab: "email",
      portalDualOtpEmailVal: "",
      portalDualOtpPhoneVal: "",
      portalDualOtpStatus: "",
      portalDualOtpExpiresAt: 0,
      portalRequirePhoneFocus,
      portalEbooksModalOpen: false,
      portalDownloadingEbooks: /* @__PURE__ */ new Set(),
      portalDownloadedEbooks,
      portalAdminModalOpen: false,
      portalAdminTab: "users",
      portalAdminLoading: false,
      portalAdminAttempted: false,
      portalAdminError: "",
      portalAdminData: { users: [], crashReports: [], liveTests: [], uninstallRequests: [], auditLogs: [], deletionRequests: [] },
      portalAdminHealth: { ok: false, checks: [], loading: false, error: '' },
      portalAdminJobs: { ok: false, jobs: [], loading: false, error: '' },
      portalGuardianConsentChecked: false,
      portalDeletionRequestStatus: "",
      portalDeletionRequestBusy: false,
      portalAdminDeletionBusyUid: "",
      portalAdminDeletionStatus: "",
      portalAdminSearch: "",
      portalAdminVault: null,
      portalAdminQSub: "biology",
      portalAdminNJCache: {},
      portalAdminQClass: "all",
      portalAdminQUnit: "all",
      portalAdminQCh: "all",
      portalAdminQTopic: "all",
      portalAdminQSearch: "",
      portalAdminQPage: 0,
      portalAdminEditQ: null,
      portalAdminNotesClass: "class12",
      portalAdminNotesSubject: "physics",
      portalAdminNotesChapterId: 1,
      portalAdminNotesLang: "hi",
      portalAdminNotesView: "split",
      portalAdminNotesBusy: false,
      portalAdminNotesStatus: "",
      portalAdminNotesChapter: null,
      portalFeatureControls,
      portalAdminFeatureScopeId: "class_6",
      portalAdminFeatureStatus: "",
      portalCourseChangerOpen: false,
      portalCourseChangerShowAll: false,
      portalInfoPagesOpen: false,
      portalInfoPageActive: "privacy",
      portalAdminLbStatus: "",
      portalLeaderboardConfig,
      portalStudioCollection: "users",
      portalStudioDocs: [],
      portalStudioSearch: "",
      portalStudioDocId: "",
      portalStudioDocJson: "",
      portalStudioStatus: "",
      portalStudioLoading: false,
      portalStudioRulesText: "",
      portalStudioRulesNote: "",
      portalRoleEditSlug: "",
      portalRoleBuilderStatus: "",
      portalPolicyStatus: "",
      portalAdminAuthStatus: "",
      portalAdminWaCloudStatus: "",
      portalAdminRouterStatus: "",
      portalAdminUninstallStatus: "",
      portalPhoneLinkStage: "enter",
      portalActiveLiveEventId: "",
      portalLastSubmittedEventId: "",
      portalLivePopupOpen: false,
      directExamActivePortal: false,
      portalDismissedLivePopupId,
      portalAuthSettings: {},
      portalViewAsPolicy: {},
      portalCustomRoles: [],
      portalWaCloudConfig: {},
      portalOnboardingDraft: null,
      dashTab: "board",
      dashTrendSubject: "all",
      builderExpanded: false,
      boardSubId: "biology",
      boardModelYear: "2027",
      cbtChoiceNotice: "",
      builderSubjectId: "biology",
      builderSelectedChapters: /* @__PURE__ */ new Set(),
      builderChapterSearch: "",
      builderDifficulty: "board",
      builderPracticeMode: configuredPracticeMode === "instant" ? "instant" : "timed",
      builderMcqCount: 70,
      builderShortCount: 20,
      builderLongCount: 6,
      builderDurationMin: 195,
      testHubSubjectId: null,
      testHubPanel: "practice",
      testHubSubTab: "setup2027",
      testHubExpandedUnits: /* @__PURE__ */ new Set(),
      testHubSelectedChapters: /* @__PURE__ */ new Set(),
      testHubSelectedTopicIds: /* @__PURE__ */ new Set(),
      testHubSelectedSubTopicIds: /* @__PURE__ */ new Set(),
      cbtLangMode: "both",
      activeCategory: "all",
      filterSubject: "all",
      filterYear: "all",
      launchPracticeMode: configuredPracticeMode === "instant" ? "instant" : "timed",
      pyqSubjectId: "biology",
      pyqChapterMode: "full",
      pyqSelectedChapters: /* @__PURE__ */ new Set(),
      pyqTimerMin: 60,
      activeTest: null,
      activeSection: "A",
      timerInterval: null,
      analyticsWarningShown: false,
      cbtPaletteOpen: false,
      cbtPaletteSec: "A",
      cbtSubmitConfirmOpen: false,
      cbtReviewFilter: "all",
      cbtVoiceActiveKey: null,
      cbtVoiceInterim: "",
      cbtVoiceStatus: "",
      cbtVoiceLang: "auto",
      pendingExamPortal: null,
      examLockPinningPortal: true,
      examLockImmersivePortal: true,
      examLockDndPortal: true,
      examOfflineHelpPortal: false,
      examInstructionsAckPortal: true,
      examEnvPortal: {
        isOnline: navigator.onLine !== false,
        networkType: navigator.onLine !== false ? "Wi-Fi / Mobile Data" : "Offline",
        dndGranted: false,
        dndActive: false,
        screenPinned: false,
        fullscreenActive: false,
        isLocked: false,
        isNativeAndroid: Boolean(window.AndroidBridge && window.AndroidBridge.enterExamLockMode)
      },
      lastExamFocusViolationPortalMs: 0,
      examLockEnteredPortal: false,
      testHistoryHubOpenPortal: false,
      testHistoryTabPortal: "history",
      testHistorySubFilterPortal: "all",
      testHistorySortPortal: "latest",
      reviewingHistoryIdPortal: null,
      historyReviewFilterPortal: "all",
      pendingSprintPortal: null,
      teamTestModal: {
        open: false,
        step: "choose",
        busy: false,
        error: "",
        draft: {
          title: "",
          exam: "board",
          classLevel: "12",
          subjectValue: "biology",
          subjectScopeMode: "all",
          chapterIds: [],
          level: "all",
          countMode: "30",
          durationMin: "auto",
          marking: "auto",
          teamSize: 4
        },
        joinCode: "",
        ctx: null,
        pool: [],
        currentIdx: 0,
        answers: {},
        qTimes: {},
        qShownAt: 0,
        remainingSec: 0,
        timerId: null,
        pollId: null,
        lastPollKey: "",
        submitted: false,
        resultSummary: null,
        offlineResults: [],
        offlineResultInput: "",
        offlineResultError: "",
        copiedTag: ""
      }
    });
  }
  function hydrateOverlayConfigState(ctx) {
    const { state, fn } = ctx;
    state.portalAuthSettings = (function() {
      try {
        const raw = localStorage.getItem(fn.PORTAL_AUTH_SETTINGS_CACHE_KEY);
        return raw ? fn.normalizePortalAuthSettings(JSON.parse(raw)) : Object.assign({}, fn.DEFAULT_PORTAL_AUTH_SETTINGS);
      } catch (_e) {
        return Object.assign({}, fn.DEFAULT_PORTAL_AUTH_SETTINGS);
      }
    })();
    state.portalViewAsPolicy = (function() {
      try {
        const raw = localStorage.getItem(fn.PORTAL_VIEW_AS_POLICY_CACHE_KEY);
        return raw ? fn.normalizePortalViewAsPolicy(JSON.parse(raw)) : fn.normalizePortalViewAsPolicy(null);
      } catch (_e) {
        return fn.normalizePortalViewAsPolicy(null);
      }
    })();
    state.portalCustomRoles = (function() {
      try {
        const raw = localStorage.getItem(fn.PORTAL_CUSTOM_ROLES_CACHE_KEY);
        const arr = raw ? JSON.parse(raw) : [];
        return Array.isArray(arr) ? arr : [];
      } catch (_e) {
        return [];
      }
    })();
    state.portalWaCloudConfig = (function() {
      try {
        const raw = localStorage.getItem(fn.PORTAL_WA_CLOUD_CACHE_KEY);
        const p = raw ? JSON.parse(raw) : {};
        return {
          enabled: Boolean(p.enabled),
          phoneNumberId: String(p.phoneNumberId || ""),
          whatsappBusinessAccountId: String(p.whatsappBusinessAccountId || ""),
          accessToken: String(p.accessToken || ""),
          templateName: String(p.templateName || "abhyasos_otp"),
          languageCode: String(p.languageCode || "en_US")
        };
      } catch (_e) {
        return { enabled: false, phoneNumberId: "", whatsappBusinessAccountId: "", accessToken: "", templateName: "abhyasos_otp", languageCode: "en_US" };
      }
    })();
  }
  function initPortalOnboardingDraft(ctx) {
    const { state, fn } = ctx;
    state.portalOnboardingDraft = {
      studentName: (function() {
        try {
          if (fn && typeof fn.refreshPortalGoogleAuthSync === "function") fn.refreshPortalGoogleAuthSync();
        } catch (_e) {
        }
        const authNow = state.portalGoogleAuth || {};
        const authName = String(authNow.displayName || authNow.recentName || "").trim();
        try {
          if (window.AndroidBridge && window.AndroidBridge.getStudentName) {
            const savedName = String(window.AndroidBridge.getStudentName() || "").trim();
            if (savedName && savedName.toLowerCase() !== "student") return savedName;
          }
        } catch (_e) {
        }
        return authName && authName.toLowerCase() !== "student" ? authName : "Student";
      })(),
      studentDistrict: (function() {
        try {
          const savedProfile = JSON.parse(localStorage.getItem("bseb_onboarding_profile_v1") || "{}");
          if (savedProfile && savedProfile.district) return String(savedProfile.district);
        } catch (_e) {
        }
        return "";
      })(),
      studentState: (function() {
        try {
          const savedProfile = JSON.parse(localStorage.getItem("bseb_onboarding_profile_v1") || "{}");
          if (savedProfile && savedProfile.studentState) return String(savedProfile.studentState);
        } catch (_e) {
        }
        return "";
      })(),
      comingSoonSubjects: (function() {
        try {
          const savedProfile = JSON.parse(localStorage.getItem("bseb_onboarding_profile_v1") || "{}");
          if (savedProfile && Array.isArray(savedProfile.comingSoonSubjects)) return savedProfile.comingSoonSubjects.slice();
        } catch (_e) {
        }
        return [];
      })(),
      studentAvatar: state.portalStudentAvatar,
      studyMedium: state.studyMedium === "hi" ? "hi" : "en",
      enabledSubjects: ["biology", "physics", "chemistry", "mathematics", "english", "hindi"],
      themeMode: (function() {
        try {
          if (window.AndroidBridge && typeof window.AndroidBridge.getThemeMode === "function") {
            return fn.normalizePortalThemeId(window.AndroidBridge.getThemeMode());
          }
        } catch (_e) {
        }
        return "abhyas-dark";
      })(),
      dailyTargetGoal: state.targetDailyGoal || 10,
      cardsGoal: state.portalTargetPlan.cardsGoal || 5,
      chaptersGoal: state.portalTargetPlan.chaptersGoal || 1,
      goalCategory: (function() {
        try {
          if (window.AndroidBridge && window.AndroidBridge.getStudentIdentityJson) {
            const parsed = JSON.parse(window.AndroidBridge.getStudentIdentityJson());
            return parsed.goalCategory || "board";
          }
        } catch (_e) {
        }
        return "board";
      })(),
      board: (function() {
        try {
          if (window.AndroidBridge && window.AndroidBridge.getStudentIdentityJson) {
            const parsed = JSON.parse(window.AndroidBridge.getStudentIdentityJson());
            return parsed.board || "BSEB";
          }
        } catch (_e) {
        }
        return "BSEB";
      })(),
      classLevel: (function() {
        try {
          if (window.AndroidBridge && window.AndroidBridge.getStudentIdentityJson) {
            const parsed = JSON.parse(window.AndroidBridge.getStudentIdentityJson());
            return parsed.classLevel || "12th";
          }
        } catch (_e) {
        }
        return "12th";
      })(),
      stream: (function() {
        try {
          if (window.AndroidBridge && window.AndroidBridge.getStudentIdentityJson) {
            const parsed = JSON.parse(window.AndroidBridge.getStudentIdentityJson());
            return parsed.stream || "pcmb";
          }
        } catch (_e) {
        }
        return "pcmb";
      })(),
      targetTrackId: (function() {
        try {
          if (window.AndroidBridge && window.AndroidBridge.getStudentIdentityJson) {
            const parsed = JSON.parse(window.AndroidBridge.getStudentIdentityJson());
            return parsed.targetTrackId || "";
          }
        } catch (_e) {
        }
        return "";
      })(),
      languageSubject: state.activeLanguageSubject === "urdu" ? "urdu" : "hindi",
      aiModelTier: fn.portalAiModelStatus.modelTier
    };
    fn.refreshPortalAiModelStatusFromBridge();
  }
