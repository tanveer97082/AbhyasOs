// Native bridge helpers and window.* callback registration extracted from
// src/main.ts (main.ts module split 2.3, docs/MAIN-TS-MODULE-SPLIT-PLAN.md).
// Function bodies are moved verbatim; every shell dependency arrives through
// NativeBridgeDeps. Eager import on purpose: registerNativeAiCallbacks() runs
// from init() and syncNativeAppVersionInfo(), so nothing here may be lazy.
// The offline AI explainer + OCR helpers live in ./aiTutor.ts.

import type { ActiveLanguageSubject, ChapterBookmark, DifficultyMode, ExamEnvironmentStatus, PracticeMode, StudyMedium, ThemeMode } from '@shared/types/appTypes';
import type { LeaderboardSnapshot, LiveCommunityState } from '@shared/data/communitySync';
import { getLocalStudentDistrict, saveCachedCommunityState, saveStudentIdentity } from '@shared/data/communitySync';
import { normalizeProfileBoard, normalizeProfileClassLevel, normalizeProfileGoalCategory, normalizeProfileStream } from '@shared/utils/profileBuilderShared';
import { isUrduSubjectId } from '@shared/utils/subjectScopeShared';
import { normalizeThemeMode } from '@shared/utils/themeRegistry';
import { openInAppPdfViewerShared, renderInAppPdfModalHtmlShared } from '@shared/utils/pdfViewerShared';
import { saveSelectedTrackId } from '../ui/abhyasBrand';
import { containsUrduScript, sanitizeEnabledSubjects, saveSettings } from './storage/settingsStore';
import { loadAnalytics } from './storage/analyticsStore';
import { loadBookmarks, loadCompletedChapters, saveDownloadedEbooks } from './storage/progressStore';
import { applyDocumentTheme } from './themeApply';
import { writeCachedFeatureControls } from './featureControlService';
import type { FeatureControlsConfig } from './featureControlService';
import type { AppState, NativeAndroidBridge, NativeBridgeShellFns } from '../main';

export type NativeBridgeState = Pick<
  AppState,
  | 'activeLiveEventId'
  | 'activeSubjectId'
  | 'activeTest'
  | 'activeTrackId'
  | 'analytics'
  | 'appVersion'
  | 'bookmarks'
  | 'cbtChoiceNotice'
  | 'cbtPaletteOpen'
  | 'cbtSubmitConfirmOpen'
  | 'cbtVoiceActiveKey'
  | 'cbtVoiceInterim'
  | 'cbtVoiceStatus'
  | 'chapterPodcast'
  | 'communityState'
  | 'completedChapters'
  | 'downloadedEbookIds'
  | 'downloadingEbookIds'
  | 'examEnvStatus'
  | 'fb'
  | 'featureControls'
  | 'formulaSheetModalOpen'
  | 'formulaSheetRevealed'
  | 'formulaSheetSubjectId'
  | 'formulaSheetUnitId'
  | 'inAppPdfViewer'
  | 'leaderboardData'
  | 'leaderboardLoading'
  | 'leaderboardModalOpen'
  | 'livePopupOpen'
  | 'navDrawerOpen'
  | 'omrDrawerOpen'
  | 'otaChecking'
  | 'otaProgress'
  | 'otaStatusText'
  | 'pendingExamSession'
  | 'pendingSprintLaunch'
  | 'practiceSetsCatalogCache'
  | 'profileToastText'
  | 'qrCardFlipped'
  | 'qrCardIdx'
  | 'qrChapterId'
  | 'qrMatch'
  | 'qrSelectedChapters'
  | 'qrSelectedTopic'
  | 'qrSubjectId'
  | 'reviewingHistoryId'
  | 'settings'
  | 'settingsModalOpen'
  | 'settingsToastText'
  | 'snapFlashcardBack'
  | 'snapFlashcardFront'
  | 'snapFlashcardModalOpen'
  | 'snapFlashcardStatus'
  | 'subjectCache'
  | 'tab'
  | 'testHistoryHubOpen'
  | 'testHubSubjectId'
  | 'ttsActiveSource'
  | 'ttsPlaying'
  | 'uninstallDialogOpen'
>;

export interface NativeBridgeDeps extends NativeBridgeShellFns {
  state: NativeBridgeState;
}

export function getNativeBridge(): NativeAndroidBridge | undefined {
  const win = window as unknown as {
    AndroidBridge?: NativeAndroidBridge;
    NativeBridge?: NativeAndroidBridge;
  };
  return win.AndroidBridge || win.NativeBridge;
}

export function triggerNativeOrBrowserPrint(jobTitle = 'AbhyasOS_Report'): void {
  const bridge = getNativeBridge();
  if (bridge) {
    try {
      if (typeof bridge.exportPdfReport === 'function') {
        bridge.exportPdfReport(jobTitle);
        return;
      }
      if (typeof bridge.printActiveWebView === 'function') {
        bridge.printActiveWebView(jobTitle);
        return;
      }
    } catch {
      // fall through to window.print()
    }
  }
  window.print();
}

export function callNativeOpenInternetPanel(): boolean {
  const bridge = getNativeBridge();
  if (!bridge) return false;
  try {
    if (typeof bridge.openInternetPanel === 'function') {
      bridge.openInternetPanel();
      return true;
    }
    if (typeof bridge.openInternetConnectivityPanel === 'function') {
      bridge.openInternetConnectivityPanel();
      return true;
    }
    if (typeof bridge.openAirplaneModeSettings === 'function') {
      bridge.openAirplaneModeSettings();
      return true;
    }
  } catch {
    // fallback handled by caller
  }
  return false;
}

export function callNativeToggleDnd(): boolean {
  const bridge = getNativeBridge();
  if (!bridge) return false;
  try {
    if (typeof bridge.toggleDndMode === 'function') {
      bridge.toggleDndMode();
      return true;
    }
    if (typeof bridge.enableDndNow === 'function') {
      bridge.enableDndNow();
      return true;
    }
    if (typeof bridge.openDndPermissionSettings === 'function') {
      bridge.openDndPermissionSettings();
      return true;
    }
  } catch {
    // fallback handled by caller
  }
  return false;
}

export function callNativePinCountdownWidget(): string {
  const bridge = getNativeBridge();
  if (!bridge) return '';
  try {
    if (typeof bridge.pinCountdownWidget === 'function') {
      return bridge.pinCountdownWidget() || '';
    }
    if (typeof bridge.pinExamCountdownWidget === 'function') {
      return bridge.pinExamCountdownWidget() || '';
    }
  } catch {
    // ignore
  }
  return '';
}

export function callNativeSyncCountdownWidget(payload: {
  stepsDone: number;
  targetBoardScore?: number;
  studyMedium?: string;
}): void {
  const bridge = getNativeBridge();
  if (!bridge) return;
  try {
    if (typeof bridge.syncCountdownWidget === 'function') {
      bridge.syncCountdownWidget(JSON.stringify(payload));
      return;
    }
    if (typeof bridge.syncWidgetTargetProgress === 'function') {
      bridge.syncWidgetTargetProgress(payload.stepsDone);
    }
  } catch {
    // ignore
  }
}

export async function openInAppPdfViewer(deps: NativeBridgeDeps, ebookId: string, title: string, url: string): Promise<void> {
  const { webPdfViewerAdapter } = deps;
  await openInAppPdfViewerShared(webPdfViewerAdapter, ebookId, title, url);
}

export function renderInAppPdfModalHtml(deps: NativeBridgeDeps): string {
  const { state, ui } = deps;
  return renderInAppPdfModalHtmlShared(state.inAppPdfViewer, (en, hi) => ui(en, hi));
}

export function triggerPinCountdownWidget(deps: NativeBridgeDeps, targetToast: 'profile' | 'settings'): void {
  const { renderApp, state, ui } = deps;
  const res = callNativePinCountdownWidget();
  let msg = '';
  if (res === 'pin_requested' || res === 'pinned') {
    msg = ui(
      '📌 Home Screen Widget prompt opened! Tap "Add" to pin your AbhyasOS Countdown Widget.',
      '📌 होम स्क्रीन विजेट प्रॉम्प्ट खुल गया है! AbhyasOS काउंटडाउन विजेट जोड़ने के लिए "Add" दबाएँ।',
    );
  } else if (res) {
    msg = ui(
      'Long-press your Android Home Screen → Widgets → choose "AbhyasOS Countdown".',
      'अपने Android होम स्क्रीन पर लॉन्ग-प्रेस करें → Widgets → "AbhyasOS Countdown" चुनें।',
    );
  } else {
    msg = ui(
      'On Android APK: Tap here or long-press Home Screen → Widgets → "AbhyasOS Countdown" (shows live exam countdown + Today\'s X/3 Target).',
      'Android APK में: यहाँ टैप करें या होम स्क्रीन पर लॉन्ग-प्रेस → Widgets → "AbhyasOS Countdown" जोड़ें।',
    );
  }
  if (targetToast === 'profile') state.profileToastText = msg;
  else state.settingsToastText = msg;
  renderApp();
}

export async function openFormulaPocketSheet(deps: NativeBridgeDeps, subjectId?: string, unitId = 'all'): Promise<void> {
  const {
    ensureSubjectLoaded,
    getFormulaAndFlashcardModalsModule,
    getFormulaPocketModule,
    renderApp,
    state,
  } = deps;
  getFormulaAndFlashcardModalsModule();
  getFormulaPocketModule();
  const candidate = subjectId || state.qrSubjectId || state.activeSubjectId || 'physics';
  const resolvedSub = ['physics', 'chemistry', 'biology', 'mathematics'].includes(candidate)
    ? candidate
    : 'physics';
  state.formulaSheetSubjectId = resolvedSub;
  state.formulaSheetUnitId = unitId || 'all';
  state.formulaSheetRevealed = {};
  state.formulaSheetModalOpen = true;
  renderApp();
  if (!state.subjectCache.has(resolvedSub)) {
    try {
      await ensureSubjectLoaded(resolvedSub);
      renderApp();
    } catch {
      // Curated formulas remain fully available even offline
    }
  }
}

let aiCallbacksRegistered = false;

let nativeSignOutInFlight = false;

export function registerNativeAiCallbacks(deps: NativeBridgeDeps): void {
  const {
    advanceChapterPodcastItem,
    appendDictatedTranscriptToDraft,
    buildQuestionPoolSession,
    buildSessionFromCatalogItem,
    closeAllTopBarSheets,
    ensureSubjectLoaded,
    evaluateSingleSubjectiveQuestion,
    exitExamLockShield,
    getEffectiveCbtLang,
    getPracticeSetsCatalog,
    handleGoogleMasterSignOut,
    maybeTriggerLiveTestPopup,
    openLeaderboardModal,
    openModal,
    persistAnalytics,
    recalculateSubmittedSummary,
    recordExamFocusViolation,
    renderApp,
    requestLaunchExamSession,
    requestLeaderboardRefresh,
    saveBookmarks,
    state,
    stopCbtTimer,
    stopCbtVoiceDictation,
    ui,
    warmRevisionAssets,
  } = deps;
  if (aiCallbacksRegistered) return;
  aiCallbacksRegistered = true;
  const win = window as unknown as {
    onNativeOcrResult?: (_callbackId: string, _recognizedText: string) => void;
    onNativeVoiceDictationState?: (_callbackId: string, _status: string, _detail?: string) => void;
    onNativeVoiceDictationResult?: (_callbackId: string, _transcript: string, _isFinal?: boolean) => void;
    onNativeExamBackPressed?: () => void;
    onNativeTestsBackPressed?: () => boolean;
    onNativeDirectExamExit?: () => void;
    onNativeExamFocusLost?: (_reason?: string) => void;
    onNativeExamEnvStatus?: (_payloadJson: string) => void;
    onNativeBridgeEvent?: (_eventType: string, _payloadJson?: string) => void;
    onNativeSignedOut?: () => void;
    onNativeGoogleAuthResult?: (_payloadJson: string) => void;
    completeEmailLinkSignIn?: (_url: string) => void;
    openTestHistoryHub?: () => void;
    openLeaderboardModal?: () => void;
    openXpBreakdownModal?: () => void;
    openPortalAccountModal?: () => void;
    openTargetSetupModal?: () => void;
    openStreakBreakdownModal?: () => void;
    openFormulaPocketSheet?: (_subjectId?: string, _unitId?: string) => void;
    refreshDashboard?: () => void;
    openRevisionContext?: (_subjectId: string, _chapterId?: number) => void;
    startConfiguredTest?: (_configJson: string | Record<string, unknown>) => void;
    syncFromNative?: (_payloadJson: string | Record<string, unknown>) => void;
    setAppTheme?: (_darkOrTheme: boolean | string) => void;
    setStudyMedium?: (_mediumCode: string) => void;
    setActiveLanguageSubject?: (_langCode: string) => void;
    onOfficialEbookStatus?: (_ebookId: string, _status: string, _detail?: string) => void;
    onNativeOtaResult?: (_payload: string) => void;
    onNativeTtsState?: (_speaking: boolean, _status?: string) => void;
    onNativeLeaderboardResult?: (_callbackId: string, _payloadJson: string) => void;
    onNativeCommunityStateResult?: (_callbackId: string, _payloadJson: string) => void;
    onNativeLeaderboardSynced?: (_payloadJson: string) => void;
  };
  const prevOcr = win.onNativeOcrResult;
  win.openLeaderboardModal = () => {
    openLeaderboardModal(state.activeLiveEventId ? 'mega' : 'all', state.activeLiveEventId || '');
  };
  win.openXpBreakdownModal = () => {
    openModal('xp');
  };
  win.openPortalAccountModal = () => {
    openModal('account');
  };
  win.openTargetSetupModal = () => {
    openModal('daily-goal');
  };
  win.openStreakBreakdownModal = () => {
    openModal('streak');
  };
  win.openFormulaPocketSheet = (subjectId?: string, unitId = 'all') => {
    void openFormulaPocketSheet(deps, subjectId, unitId);
  };
  win.refreshDashboard = () => {
    state.completedChapters = loadCompletedChapters();
    const bridge = getNativeBridge();
    if (bridge && typeof bridge.getBookmarksJson === 'function') {
      try {
        const rawBm = bridge.getBookmarksJson();
        if (rawBm) {
          const parsedBm = JSON.parse(rawBm) as unknown;
          if (Array.isArray(parsedBm)) {
            state.bookmarks = parsedBm as ChapterBookmark[];
            saveBookmarks(state.bookmarks);
          }
        }
      } catch {
        // ignore malformed native bookmarks payload
      }
    } else {
      state.bookmarks = loadBookmarks();
    }
    state.analytics = loadAnalytics();
    if (!state.activeTest || state.activeTest.submitted) {
      renderApp();
    }
  };
  win.openRevisionContext = (subjectId: string, chapterId?: number) => {
    const cleanSub = String(subjectId || '').trim() || state.qrSubjectId || state.activeSubjectId || 'biology';
    const chId = Number(chapterId);
    closeAllTopBarSheets();
    state.navDrawerOpen = false;
    state.tab = 'revision';
    state.qrSubjectId = cleanSub;
    if (Number.isFinite(chId) && chId > 0) {
      state.qrChapterId = chId;
      state.qrSelectedChapters = new Set([chId]);
    } else {
      state.qrSelectedChapters.clear();
    }
    state.qrCardIdx = 0;
    state.qrCardFlipped = false;
    state.qrSelectedTopic = '';
    state.qrMatch = null;
    renderApp();
    warmRevisionAssets(cleanSub);
    if (!state.subjectCache.has(cleanSub)) {
      void ensureSubjectLoaded(cleanSub).then(() => renderApp()).catch(() => undefined);
    }
  };
  win.startConfiguredTest = (configJson: string | Record<string, unknown>) => {
    void (async () => {
      try {
        const cfg = (
          typeof configJson === 'string' ? JSON.parse(configJson || '{}') : configJson || {}
        ) as Record<string, unknown>;
        const practiceMode: PracticeMode = cfg.practiceMode === 'instant' ? 'instant' : 'timed';
        const directExam = Boolean(cfg.directExam || cfg.returnToDashboard);
        const bypassPreCheck = Boolean(cfg.bypassPreCheck);
        const catalogId = String(cfg.catalogId || cfg.paperId || cfg.id || '').trim();
        closeAllTopBarSheets();
        state.navDrawerOpen = false;
        if (!directExam) {
          state.tab = 'tests';
        }
        if (catalogId && (cfg.type === 'catalog' || cfg.type === 'model' || !cfg.type)) {
          const item = getPracticeSetsCatalog().find((c) => c.id === catalogId);
          if (item) {
            const session = await buildSessionFromCatalogItem(item, practiceMode);
            if (directExam) {
              session.directFromDashboard = true;
              session.returnToTab = 'dashboard';
            }
            requestLaunchExamSession(session, bypassPreCheck);
            return;
          }
        }
        const subjectId =
          String(cfg.subjectId || '').trim() ||
          state.testHubSubjectId ||
          state.activeSubjectId ||
          'biology';
        const chapterIds = Array.isArray(cfg.chapterIds)
          ? cfg.chapterIds.map(Number).filter((n) => Number.isFinite(n) && n > 0)
          : [];
        const mcqCount = Number.isFinite(Number(cfg.mcqCount)) ? Math.max(0, Number(cfg.mcqCount)) : 10;
        const shortCount = Number.isFinite(Number(cfg.shortCount)) ? Math.max(0, Number(cfg.shortCount)) : 0;
        const longCount = Number.isFinite(Number(cfg.longCount)) ? Math.max(0, Number(cfg.longCount)) : 0;
        const durationMin =
          Number.isFinite(Number(cfg.durationMin)) && Number(cfg.durationMin) > 0
            ? Number(cfg.durationMin)
            : 15;
        const rawDiff = String(cfg.difficulty || 'board');
        const difficulty: DifficultyMode =
          rawDiff === 'ncert' || rawDiff === 'vvi' ? rawDiff : 'board';
        const title = typeof cfg.title === 'string' && cfg.title.trim() ? cfg.title.trim() : undefined;
        const session = await buildQuestionPoolSession(
          subjectId,
          chapterIds,
          mcqCount,
          shortCount,
          longCount,
          durationMin,
          Boolean(cfg.officialPattern),
          difficulty,
          practiceMode,
          title,
        );
        if (directExam) {
          session.directFromDashboard = true;
          session.returnToTab = 'dashboard';
        }
        requestLaunchExamSession(session, bypassPreCheck);
      } catch {
        // ignore malformed test launch payload
      }
    })();
  };
  win.setAppTheme = (darkOrTheme: boolean | string) => {
    const nextMode: ThemeMode =
      typeof darkOrTheme === 'boolean'
        ? darkOrTheme
          ? 'abhyas-dark'
          : 'abhyas-light'
        : normalizeThemeMode(darkOrTheme);
    state.settings.themeMode = nextMode;
    saveSettings(state.settings);
    applyDocumentTheme(nextMode, state.settings.accentColor, state.settings.uiScale, false);
    if (!state.activeTest || state.activeTest.submitted) {
      renderApp();
    }
  };
  win.setStudyMedium = (mediumCode: string) => {
    const clean = String(mediumCode || '').trim().toLowerCase();
    const nextMedium: StudyMedium = clean === 'en' || clean === 'english' ? 'en' : 'hi';
    if (state.settings.studyMedium === nextMedium) return;
    state.settings.studyMedium = nextMedium;
    state.qrMatch = null;
    state.practiceSetsCatalogCache = null;
    saveSettings(state.settings);
    if (!state.activeTest || state.activeTest.submitted) {
      renderApp();
    }
  };
  win.setActiveLanguageSubject = (langCode: string) => {
    const clean = String(langCode || '').trim().toLowerCase();
    const nextLang: ActiveLanguageSubject = clean === 'ur' || isUrduSubjectId(clean) ? 'urdu' : 'hindi';
    if (state.settings.activeLanguageSubject === nextLang) return;
    state.settings.activeLanguageSubject = nextLang;
    state.practiceSetsCatalogCache = null;
    saveSettings(state.settings);
    if (!state.activeTest || state.activeTest.submitted) {
      renderApp();
    }
  };
  win.syncFromNative = (payloadJson: string | Record<string, unknown>) => {
    try {
      const payload = (
        typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : payloadJson || {}
      ) as Record<string, unknown>;
      const rawTheme = payload.themeMode ?? payload.theme;
      if (typeof rawTheme === 'string' && rawTheme.trim()) {
        state.settings.themeMode = normalizeThemeMode(rawTheme);
      } else if (typeof payload.dark === 'boolean') {
        state.settings.themeMode = payload.dark ? 'abhyas-dark' : 'abhyas-light';
      }
      if (typeof payload.accentColor === 'string') {
        state.settings.accentColor = payload.accentColor;
      }
      const rawScale = Number(payload.uiScale);
      if (Number.isFinite(rawScale) && [0.9, 1, 1.12, 1.25].includes(rawScale)) {
        state.settings.uiScale = rawScale;
      }
      if (typeof payload.studyMedium === 'string' && payload.studyMedium.trim()) {
        const m = payload.studyMedium.trim().toLowerCase();
        state.settings.studyMedium = m === 'en' || m === 'english' ? 'en' : 'hi';
        state.qrMatch = null;
        state.practiceSetsCatalogCache = null;
      }
      if (typeof payload.activeLanguageSubject === 'string' && payload.activeLanguageSubject.trim()) {
        const l = payload.activeLanguageSubject.trim().toLowerCase();
        state.settings.activeLanguageSubject = l === 'ur' || isUrduSubjectId(l) ? 'urdu' : 'hindi';
        state.practiceSetsCatalogCache = null;
      }
      if (Array.isArray(payload.enabledSubjects)) {
        const clsLvl = normalizeProfileClassLevel(payload.classLevel || state.settings.classLevel);
        const brd = normalizeProfileBoard(payload.board || state.settings.board || state.settings.board11);
        state.settings.classLevel = clsLvl;
        state.settings.board = brd;
        state.settings.board11 = brd === 'BSEB' ? 'BSEB' : 'CBSE';
        state.settings.enabledSubjects = sanitizeEnabledSubjects(payload.enabledSubjects, state.settings.activeLanguageSubject, clsLvl, state.settings.board11);
      }
      if (typeof payload.goalCategory === 'string') {
        state.settings.goalCategory = normalizeProfileGoalCategory(payload.goalCategory);
      }
      if (typeof payload.board === 'string' && payload.board.trim()) {
        const brd = normalizeProfileBoard(payload.board);
        state.settings.board = brd;
        state.settings.board11 = brd === 'BSEB' ? 'BSEB' : 'CBSE';
      }
      if (typeof payload.classLevel === 'string' && payload.classLevel.trim()) {
        state.settings.classLevel = normalizeProfileClassLevel(payload.classLevel);
      }
      if (typeof payload.stream === 'string' && payload.stream.trim()) {
        state.settings.stream = normalizeProfileStream(payload.stream);
      }
      if (typeof payload.targetTrackId === 'string' && payload.targetTrackId.trim()) {
        state.settings.targetTrackId = payload.targetTrackId.trim();
        state.activeTrackId = saveSelectedTrackId(payload.targetTrackId.trim());
      }
      if (typeof payload.targetBoardScore === 'number' && [75, 85, 90, 95].includes(payload.targetBoardScore)) {
        state.settings.targetBoardScore = payload.targetBoardScore;
      }
      if (typeof payload.dailyTargetGoal === 'number' && payload.dailyTargetGoal >= 10) {
        state.settings.dailyTargetGoal = payload.dailyTargetGoal;
      }
      if (typeof payload.featureControlsJson === 'string' && payload.featureControlsJson.trim().startsWith('{')) {
        try {
          const parsedFc = JSON.parse(payload.featureControlsJson) as FeatureControlsConfig;
          state.featureControls = parsedFc;
          state.fb.adminFeatureControls = parsedFc;
          writeCachedFeatureControls(parsedFc);
        } catch {
          // ignore malformed featureControlsJson
        }
      }
      const rawRate = Number(payload.ttsSpeechRate);
      if (Number.isFinite(rawRate) && rawRate >= 0.75 && rawRate <= 1.75) {
        state.settings.ttsSpeechRate = rawRate;
      }
      const nativeName = typeof payload.studentName === 'string' ? payload.studentName.trim() : '';
      const nativeDistrict = typeof payload.studentDistrict === 'string' ? payload.studentDistrict.trim() : '';
      if (nativeName) {
        state.settings.studentName = nativeName.slice(0, 48);
      }
      if (nativeName || nativeDistrict) {
        saveStudentIdentity(nativeName || state.settings.studentName || 'Student', nativeDistrict || getLocalStudentDistrict());
      }
      saveSettings(state.settings);
      applyDocumentTheme(state.settings.themeMode, state.settings.accentColor, state.settings.uiScale, false);
      if (!state.activeTest || state.activeTest.submitted) {
        renderApp();
      }
    } catch {
      // ignore malformed native sync payload
    }
  };
  win.onNativeDirectExamExit = () => {
    stopCbtTimer();
    stopCbtVoiceDictation(true);
    exitExamLockShield();
    state.cbtPaletteOpen = false;
    state.cbtSubmitConfirmOpen = false;
    state.omrDrawerOpen = false;
    state.pendingExamSession = null;
    state.pendingSprintLaunch = null;
    if (state.activeTest) {
      if (!state.activeTest.submitted) {
        state.analytics.resumableTest = state.activeTest;
        persistAnalytics();
      }
      const retTab = state.activeTest.returnToTab;
      if (!state.activeTest.directFromDashboard) {
        state.testHubSubjectId = state.activeTest.subjectId;
      }
      state.activeTest = null;
      state.cbtChoiceNotice = '';
      state.tab = retTab || 'dashboard';
    } else {
      state.tab = 'dashboard';
    }
    renderApp();
  };
  win.onNativeSignedOut = () => {
    if (nativeSignOutInFlight) return;
    nativeSignOutInFlight = true;
    void handleGoogleMasterSignOut().finally(() => {
      nativeSignOutInFlight = false;
    });
  };
  win.onNativeGoogleAuthResult = (payloadJson: string) => {
    try {
      const parsed = JSON.parse(String(payloadJson || '{}')) as { signedIn?: boolean; error?: string };
      if (parsed?.signedIn) {
        state.settingsModalOpen = false;
        renderApp();
      } else if (parsed?.error) {
        openModal('account');
      }
    } catch {
      // ignore malformed auth payload
    }
  };
  win.completeEmailLinkSignIn = (url: string) => {
    const cleanUrl = String(url || '').trim();
    if (!cleanUrl) return;
    try {
      const bridge = getNativeBridge();
      const rawAuth = bridge?.getGoogleAuthStateJson?.();
      if (rawAuth) {
        const parsed = JSON.parse(rawAuth) as { signedIn?: boolean };
        if (parsed?.signedIn) {
          state.settingsModalOpen = false;
          renderApp();
          return;
        }
      }
    } catch {
      // fall through to auth modal
    }
    openModal('account');
  };
  win.onNativeBridgeEvent = (eventType: string, payloadJson?: string) => {
    const type = String(eventType || '').trim().toUpperCase();
    let parsed: Record<string, unknown> = {};
    if (payloadJson) {
      try {
        const obj = JSON.parse(String(payloadJson));
        if (obj && typeof obj === 'object') parsed = obj as Record<string, unknown>;
      } catch {
        parsed = { raw: String(payloadJson) };
      }
    }
    switch (type) {
      case 'VOICE_RESULT':
        win.onNativeVoiceDictationResult?.(
          String(parsed.callbackId || state.cbtVoiceActiveKey || 'voice_subj'),
          String(parsed.transcript || parsed.text || ''),
          true,
        );
        break;
      case 'VOICE_PARTIAL':
        win.onNativeVoiceDictationResult?.(
          String(parsed.callbackId || state.cbtVoiceActiveKey || 'voice_subj'),
          String(parsed.transcript || parsed.text || ''),
          false,
        );
        break;
      case 'OCR_RESULT':
        win.onNativeOcrResult?.(
          String(parsed.callbackId || 'floating_tutor'),
          String(parsed.text || parsed.recognizedText || ''),
        );
        break;
      case 'EXAM_FOCUS_LOST':
        win.onNativeExamFocusLost?.(String(parsed.reason || 'app_switched'));
        break;
      case 'PROTECTION_STATE_CHANGED':
        win.onNativeExamEnvStatus?.(typeof payloadJson === 'string' ? payloadJson : JSON.stringify(parsed));
        break;
      case 'OTA_UPDATE_RESULT':
        win.onNativeOtaResult?.(typeof payloadJson === 'string' ? payloadJson : JSON.stringify(parsed));
        break;
      default:
        break;
    }
  };
  win.onNativeLeaderboardResult = (_cbId: string, payloadJson: string) => {
    try {
      const parsed = JSON.parse(String(payloadJson || '{}')) as LeaderboardSnapshot;
      state.leaderboardData = parsed;
      state.leaderboardLoading = false;
      if (state.leaderboardModalOpen) renderApp();
    } catch {
      state.leaderboardLoading = false;
    }
  };
  win.onNativeCommunityStateResult = (_cbId: string, payloadJson: string) => {
    try {
      const parsed = JSON.parse(String(payloadJson || '{}')) as LiveCommunityState;
      state.communityState = parsed;
      saveCachedCommunityState(parsed);
      maybeTriggerLiveTestPopup(parsed, _cbId === 'section_live');
      if (state.tab === 'dashboard' || state.livePopupOpen) renderApp();
    } catch {
      // ignore malformed payload
    }
  };
  win.onNativeLeaderboardSynced = () => {
    if (state.leaderboardModalOpen) requestLeaderboardRefresh();
  };
  win.onNativeExamFocusLost = (reason?: string) => {
    recordExamFocusViolation(reason || 'app_switched');
  };
  win.onNativeExamEnvStatus = (payloadJson: string) => {
    try {
      const parsed = JSON.parse(String(payloadJson || '{}')) as Partial<ExamEnvironmentStatus>;
      state.examEnvStatus = {
        ...state.examEnvStatus,
        isOnline: typeof parsed.isOnline === 'boolean' ? parsed.isOnline : state.examEnvStatus.isOnline,
        networkType: parsed.networkType ? String(parsed.networkType) : state.examEnvStatus.networkType,
        dndGranted: typeof parsed.dndGranted === 'boolean' ? parsed.dndGranted : state.examEnvStatus.dndGranted,
        dndActive: typeof parsed.dndActive === 'boolean' ? parsed.dndActive : state.examEnvStatus.dndActive,
        screenPinned: typeof parsed.screenPinned === 'boolean' ? parsed.screenPinned : state.examEnvStatus.screenPinned,
        fullscreenActive: typeof parsed.fullscreenActive === 'boolean' ? parsed.fullscreenActive : state.examEnvStatus.fullscreenActive,
        isLocked: typeof parsed.isLocked === 'boolean' ? parsed.isLocked : state.examEnvStatus.isLocked,
        isNativeAndroid: true,
      };
      if (state.pendingExamSession || state.pendingSprintLaunch) renderApp();
    } catch {
      // ignore malformed payload
    }
  };
  win.openTestHistoryHub = () => {
    if (state.activeTest && !state.activeTest.submitted) return;
    state.navDrawerOpen = false;
    state.reviewingHistoryId = null;
    state.testHistoryHubOpen = true;
    renderApp();
  };
  win.onNativeTtsState = (speaking: boolean) => {
    const wasPodcast = state.ttsActiveSource === 'chapter_podcast';
    state.ttsPlaying = Boolean(speaking);
    if (!speaking) {
      if (wasPodcast && state.chapterPodcast.playing && !state.chapterPodcast.paused) {
        advanceChapterPodcastItem();
        return;
      }
      state.ttsActiveSource = '';
    }
    renderApp();
  };
  win.onNativeOtaResult = (payload: string) => {
    try {
      const data = (typeof payload === 'string' ? JSON.parse(payload) : payload) as {
        status?: string;
        message?: string;
        bundleVersion?: string;
        updatedFileCount?: number;
      };
      if (data?.bundleVersion) state.appVersion.otaBundleVersion = data.bundleVersion;
      state.otaStatusText = data?.message || ui('✓ Live OTA check completed.', '✓ लाइव OTA जांच पूर्ण।');
      state.otaProgress = 100;
    } catch {
      state.otaStatusText = ui('✓ Live OTA check completed.', '✓ लाइव OTA जांच पूर्ण।');
    }
    state.otaChecking = false;
    renderApp();
  };
  win.onOfficialEbookStatus = (ebookId: string, status: string) => {
    if (!ebookId) return;
    if (status === 'downloaded' || status === 'ready') {
      state.downloadingEbookIds.delete(ebookId);
      state.downloadedEbookIds[ebookId] = true;
      saveDownloadedEbooks(state.downloadedEbookIds);
      renderApp();
    } else if (status === 'error' || status === 'cancelled') {
      state.downloadingEbookIds.delete(ebookId);
      renderApp();
    }
  };
  win.onNativeVoiceDictationState = (callbackId: string, status: string, detail?: string) => {
    if (status === 'listening') {
      state.cbtVoiceActiveKey = callbackId || state.cbtVoiceActiveKey;
      state.cbtVoiceStatus = ui('Listening… tap again to stop', 'सुन रहे हैं… रोकने के लिए फिर टैप करें');
    } else if (status === 'stopped') {
      state.cbtVoiceActiveKey = '';
      state.cbtVoiceInterim = '';
      state.cbtVoiceStatus = '';
    } else if (status === 'error') {
      state.cbtVoiceActiveKey = '';
      state.cbtVoiceInterim = '';
      state.cbtVoiceStatus = detail || ui('Voice input paused — tap mic to retry.', 'वॉइस इनपुट रुका — पुनः प्रयास करने के लिए माइक दबाएँ।');
    }
    renderApp();
  };
  win.onNativeVoiceDictationResult = (callbackId: string, transcript: string, isFinal?: boolean) => {
    const text = String(transcript || '').trim();
    if (!text) return;
    if (isFinal) {
      state.cbtVoiceInterim = '';
      appendDictatedTranscriptToDraft(callbackId || state.cbtVoiceActiveKey, text);
      renderApp();
    } else {
      state.cbtVoiceInterim = text;
      const interimEl = document.getElementById('cbtVoiceInterimBox');
      if (interimEl) interimEl.textContent = `🎙️ ${text}`;
    }
  };
  win.onNativeExamBackPressed = () => {
    if (state.activeTest && !state.activeTest.submitted) {
      if (state.cbtPaletteOpen) {
        state.cbtPaletteOpen = false;
      } else {
        state.cbtSubmitConfirmOpen = !state.cbtSubmitConfirmOpen;
      }
      renderApp();
    } else {
      getNativeBridge()?.setExamMode?.(false);
    }
  };
  win.onNativeTestsBackPressed = () => {
    if (state.reviewingHistoryId) {
      state.reviewingHistoryId = null;
      renderApp();
      return true;
    }
    if (state.testHistoryHubOpen) {
      state.testHistoryHubOpen = false;
      renderApp();
      return true;
    }
    if (state.pendingExamSession) {
      const wasDirect = Boolean(state.pendingExamSession.returnToTab === 'dashboard');
      state.pendingExamSession = null;
      renderApp();
      return !wasDirect;
    }
    return false;
  };
  win.onNativeOcrResult = (callbackId: string, recognizedText: string) => {
    const cleaned = String(recognizedText || '').trim();
    if (callbackId === 'snap_flashcard') {
      state.snapFlashcardModalOpen = true;
      if (cleaned) {
        const lines = cleaned.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        if (!state.snapFlashcardFront.trim() && lines.length >= 2) {
          state.snapFlashcardFront = lines[0].slice(0, 140);
          state.snapFlashcardBack = lines.slice(1).join('\n');
        } else {
          state.snapFlashcardBack = state.snapFlashcardBack.trim()
            ? `${state.snapFlashcardBack.trim()}\n${cleaned}`
            : cleaned;
        }
        state.snapFlashcardStatus = containsUrduScript(cleaned)
          ? ui('✓ Urdu (RTL) OCR scanned! Edit & save flashcard.', '✓ उर्दू (RTL) OCR स्कैन पूरा! संपादित कर सहेजें।')
          : ui('✓ Photo OCR scanned! Edit & save flashcard.', '✓ फ़ोटो OCR स्कैन पूरा! संपादित कर सहेजें।');
      } else {
        state.snapFlashcardStatus = ui('No text detected — try clearer lighting.', 'टेक्स्ट नहीं मिला — कृपया स्पष्ट फ़ोटो लें।');
      }
      renderApp();
      return;
    }
    if (callbackId && (callbackId.startsWith('short_') || callbackId.startsWith('long_')) && state.activeTest) {
      const t = state.activeTest;
      const isShort = callbackId.startsWith('short_');
      const idx = Number(callbackId.slice(isShort ? 6 : 5));
      const arr = isShort ? t.shortQuestions : t.longQuestions;
      if (Number.isFinite(idx) && arr[idx]) {
        const drafts = isShort ? t.shortDrafts : t.longDrafts;
        if (cleaned) {
          drafts[idx] = drafts[idx] ? `${drafts[idx]}\n${cleaned}` : cleaned;
          state.cbtVoiceStatus = containsUrduScript(cleaned)
            ? ui('✓ Urdu handwritten answer scanned into editor!', '✓ उर्दू हस्तलिखित उत्तर स्कैन हो गया!')
            : ui('✓ Handwritten answer scanned into editor!', '✓ हस्तलिखित उत्तर स्कैन हो गया!');
        } else {
          state.cbtVoiceStatus = ui('No text detected — try clearer lighting.', 'टेक्स्ट नहीं मिला — कृपया स्पष्ट फ़ोटो लें।');
        }
        // Only grade if exam is already submitted — NEVER leak rubric/grades during active exam!
        if (t.submitted && cleaned) {
          const useEnSubj = getEffectiveCbtLang(t.subjectId) === 'en';
          evaluateSingleSubjectiveQuestion(t, isShort ? 'short' : 'long', idx, useEnSubj, false, false);
          recalculateSubmittedSummary(t);
        }
        state.analytics.resumableTest = t;
        persistAnalytics();
        renderApp();
        return;
      }
    }
    if (typeof prevOcr === 'function') prevOcr(callbackId, recognizedText);
  };
  (window as unknown as { openUninstallApprovalDialog?: () => void }).openUninstallApprovalDialog =
    () => {
      state.uninstallDialogOpen = true;
      renderApp();
    };
}

export function createNativeNoticeFetcher(bridge: NativeAndroidBridge | null | undefined): (() => Promise<string>) | undefined {
  if (!bridge) return undefined;
  if (typeof bridge.fetchOfficialBsebNoticesAsync === 'function') {
    return () =>
      new Promise<string>((resolve) => {
        const cbId = `bseb_notice_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const w = window as unknown as {
          onNativeOfficialBsebNoticesResult?: (_id: string, _json: string) => void;
        };
        const prev = w.onNativeOfficialBsebNoticesResult;
        const timer = window.setTimeout(() => {
          w.onNativeOfficialBsebNoticesResult = prev;
          resolve(typeof bridge.fetchOfficialBsebNotices === 'function' ? bridge.fetchOfficialBsebNotices() : '[]');
        }, 15_000);
        w.onNativeOfficialBsebNoticesResult = (id: string, json: string) => {
          if (id !== cbId) {
            prev?.(id, json);
            return;
          }
          window.clearTimeout(timer);
          w.onNativeOfficialBsebNoticesResult = prev;
          resolve(json || '[]');
        };
        bridge.fetchOfficialBsebNoticesAsync!(cbId);
      });
  }
  if (typeof bridge.fetchOfficialBsebNotices === 'function') {
    return async () => bridge.fetchOfficialBsebNotices!();
  }
  return undefined;
}
