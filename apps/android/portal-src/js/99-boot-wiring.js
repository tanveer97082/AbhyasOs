  const portalModules = {};
  let activeCtx = null;
  let commAdminBooted = false;
  let commAdminLoadPromise = null;

  function bootCommAdminIfReady(ctx) {
    if (commAdminBooted || !ctx) return false;
    const mod = portalModules.comm_admin;
    if (!mod) return false;
    commAdminBooted = true;
    mod.createCommunityAndAuthOtp(ctx);
    mod.createAdminModalsAndCommunityUi(ctx);
    mod.createPortalCommunityEvents(ctx);
    return true;
  }

  function ensureCommAdmin() {
    if (commAdminBooted) return Promise.resolve(true);
    if (portalModules.comm_admin && activeCtx) {
      bootCommAdminIfReady(activeCtx);
      return Promise.resolve(true);
    }
    if (commAdminLoadPromise) return commAdminLoadPromise;
    commAdminLoadPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "./portal/portal_comm_admin.js";
      script.async = false;
      script.onload = function() {
        try {
          if (activeCtx) bootCommAdminIfReady(activeCtx);
          resolve(true);
        } catch (err) {
          commAdminLoadPromise = null;
          reject(err);
        }
      };
      script.onerror = function() {
        commAdminLoadPromise = null;
        reject(new Error("Failed to load portal_comm_admin.js"));
      };
      document.head.appendChild(script);
    });
    return commAdminLoadPromise;
  }

  function bootPortalRuntime(shared) {
    const params = new URLSearchParams(window.location.search);
    const MODE = params.get("mode") || "dashboard";
    const ctx = createPortalContext(shared, MODE);
    activeCtx = ctx;
    initBasePortalState(ctx);
    createCoreHelpers(ctx);
    createQuickRevCoreAndAudio(ctx);
    ctx.state.quickRev = ctx.fn.loadQuickRev();
    createFocusTimerAndScope(ctx);
    ctx.state.portalFocusStore = ctx.fn.loadPortalFocusStore();
    createOverlaysPdfAndWellbeing(ctx);
    hydrateOverlayConfigState(ctx);
    const rolesEntitlementsAndVault = createRolesEntitlementsAndVault(ctx);
    ctx.state.portalStudioRulesText = rolesEntitlementsAndVault.PORTAL_STUDIO_RULES_TEMPLATES.strict;
    createSharedCrossModeHelpers(ctx);
    bootCommAdminIfReady(ctx);
    if (portalModules.revision) {
      portalModules.revision.createRevisionBuildersAndSheets(ctx);
      portalModules.revision.createRevisionStudioView(ctx);
    }
    createContentBundlesAndNotices(ctx);
    if (portalModules.revision) {
      portalModules.revision.createRevisionStudioEvents(ctx);
    }
    createCbtHelpersDataLoadersAndPool(ctx);
    ctx.state.analytics = ctx.fn.loadAnalytics();
    ctx.state.savedQuestions = ctx.fn.loadSavedQuestions();
    ctx.state.cbtExamThemePortal = ctx.fn.loadCbtExamThemePortal();
    if (portalModules.tests) {
      portalModules.tests.createPaperGeneratorAndPracticeSets(ctx);
    }
    if (portalModules.dashboard) {
      portalModules.dashboard.createDashboardView(ctx);
      portalModules.dashboard.createDashboardModalsAndEvents(ctx);
    }
    if (portalModules.tests) {
      portalModules.tests.createCbtTimerLockAndHistory(ctx);
      portalModules.tests.createTeamTestControllerAndView(ctx);
      portalModules.tests.createTeamTestModalEvents(ctx);
      portalModules.tests.createPortalFeatureOverlays(ctx);
      portalModules.tests.createCbtSubmissionTestsAndEvents(ctx);
      portalModules.tests.createCbtLiveExamAndEvents(ctx);
    }
    const themeAndBridge = createThemeAndNativeBridgeCallbacks(ctx);
    initPortalOnboardingDraft(ctx);
    const floatingAi = createFloatingAiTutorAndBoot(ctx);
    themeAndBridge.registerNativeBridgeWindowCallbacks();
    floatingAi.bootPortalRuntimeLifecycle();
  }
  const sharedDeps = {
    THEME_PRESETS,
    normalizeThemeMode,
    resolveEffectiveThemeId,
    getThemePresetMeta,
    esc,
    escAttr,
    escMath,
    sanitizeHttpUrl,
    sanitizeHtmlAllowlist,
    safeStorageGet,
    safeStorageSet,
    safeJsonParse,
    isHundredMarkSubject,
    getBoardBlueprint,
    seededShuffle,
    hashStr,
    BIHAR_DISTRICTS,
    getAvailableExamYears,
    resolveActiveExamYear,
    getExamTimetableForSession,
    getActiveExamCalendar,
    computeExamCountdown,
    autoGradeSubjectiveAnswer,
    evaluateBsebChoiceRule,
    scheduleSpacedCard,
    isSpacedCardDue,
    getLocalDateKey,
    CURATED_NCERT_DIAGRAMS,
    getDiagramPartNote,
    buildInteractiveDiagramSvg,
    buildLastHourSubjectDigest,
    buildLastHourA4PrintHtml,
    FORMULA_SUBJECT_TABS,
    CURATED_FORMULA_BANK,
    splitFormulaExpression,
    openInAppPdfViewerShared,
    closeInAppPdfViewerShared,
    renderNativePdfPageShared,
    renderInAppPdfModalHtmlShared,
    bindInAppPdfModalEventsShared,
    renderQrSubjectScopeRowHtml,
    renderRevisionModeStripHtml,
    renderFlashcardFilterBarHtml,
    renderFlashcardAntiRepeatBarHtml,
    renderCardPrevNextBarHtml,
    renderAutoPlayControlsHtml,
    attachSwipeableFlashcardShared,
    bindImeSafeSearchInput,
    captureHorizontalScrolls,
    restoreHorizontalScrolls,
    renderExamKpiGridHtml,
    renderQuestionStatusBadgeHtml,
    renderCbtPaletteLegendHtml,
    renderCbtSubmitSummaryTableHtml,
    renderHistoryAttemptCardHtml,
    EXAM_TRACK_PACKS,
    getExamTrackPackById,
    renderExamPackHtml,
    bindExamPackEvents,
    renderJeeOfficialCardHtml,
    renderDualDashboardHtml,
    renderAnalysisDashboardHtml,
    loadAttempts,
    recordAttempts,
    mergeAttempts,
    loadExamDates,
    getCompetitivePyqSet,
    makeTeamShortCode,
    encodeTeamCode,
    decodeTeamCode,
    encodeTeamResultCode,
    decodeTeamResultCode,
    encodeTeamChapterMask,
    parseTeamSubjectToken,
    parseTeamCountMode,
    teamSubjectOptions,
    buildTeamPool,
    formatMockClock,
    bankItemToMistake,
    ABHYAS_SUBJECT_BANKS,
    renderTeamTestHubHtml,
    renderQuestionReportModalHtml,
    bindQuestionReportEvents,
    classifySyllabusScope,
    ABHYAS_TRACKS,
    APP_FEATURES_CATALOG,
    FEATURE_CONTROL_SCOPES,
    DEFAULT_FEATURE_CONTROLS,
    PROFILE_BOARDS,
    PROFILE_CLASSES,
    getTracksForProfile,
    pickDefaultTrackForProfile,
    resolveSubjectsForStream,
    normalizeProfileBoard,
    normalizeProfileClassLevel,
    normalizeProfileGoalCategory,
    normalizeProfileStream,
    isOfficialNoticeAutofetchEligible,
    checkFeatureEnabledForProfile,
    renderCourseProfileChangerHtml,
    renderInfoPagesModalHtml,
    renderCountdownCardHtml,
    subjectClassLevelOf,
    subjectBoardOf11,
    isUrduSubjectId,
    isSubjectEnabledForScope,
    CLASS11_BSEB_IDS,
    CLASS11_CBSE_IDS,
    LEGACY_CLASS11_IDS,
    updateCountdownDom,
    renderBoardNoticeItemHtml,
    renderNoticeFeedCardHtml,
    renderNoticesFilterChipsHtml,
    matchExactNcertSubTopic,
    getChapterTopicListShared,
    inferTopicForTextShared,
    buildContentPrefetchPlan,
    KNOWN_THEME_IDS,
    resolveAllowedThemes,
    resolveFeatureAccess,
    sanitizeAllowedThemesList,
    sanitizeFeatureGrantsMap
  };
  window.__AbhyasPortal = {
    registerModule(name, factories) {
      portalModules[name] = factories;
    },
    boot() {
      bootPortalRuntime(sharedDeps);
    },
    ensureCommAdmin
  };
