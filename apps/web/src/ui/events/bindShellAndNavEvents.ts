import type { AppState, TopBarSheetId } from '../../main';
import type { NativeAndroidBridge } from '../../services/nativeBridge';
import type {
  ActiveLanguageSubject,
  ActiveTab,
  DifficultyMode,
  ExamEnvironmentStatus,
  PracticeMode,
  StoredSettings,
  SubjectFull,
  SubjectSummary,
  ThemeMode,
} from '@shared/types/appTypes';
import type { OfficialEbooksCatalog } from '@shared/data/examCalendarData';
import type { LeaderboardScope } from '@shared/data/communitySync';
import type { InfoPageId } from '@shared/utils/courseAndInfoShared';
import * as examLockShieldMod from '../examLockShield';
import * as authGateMod from '../authGate';
import { clearRevisionResetTimers } from './bindRevisionEvents';
import { fetchEdgeContentJson } from '@content-client/cloudflareContentService';
import { fetchLatestGithubRelease } from '../../services/appDownloadService';
import { getTrackMetaById, saveSelectedTrackId } from '../abhyasBrand';
import {
  closeActiveLiveEventRemote,
  getLocalStudentDistrict,
  loadCachedCommunityState,
  saveStudentIdentity,
} from '@shared/data/communitySync';
import { noticeSyncManager } from '@shared/data/noticeSyncManager';
import {
  inferStreamFromSubjects,
  normalizeProfileBoard,
  normalizeProfileClassLevel,
  normalizeProfileGoalCategory,
  normalizeProfileStream,
  pickDefaultTrackForProfile,
  resolveSubjectsForStream,
} from '@shared/utils/profileBuilderShared';
import { COOKIE_CONSENT_KEY } from '../cookieConsentBanner';
import { bindImeSafeSearchInput } from '@shared/utils/revisionUiShared';
import {
  compactHierarchySelectionForApply,
  expandHierarchyDraftSelection,
  toggleHierarchyNodeSelection,
} from '@shared/data/topicTaxonomyTools';
import { stopQrSprintTimer } from '../revisionPage';
import { getThemePresetMeta, normalizeThemeMode } from '@shared/utils/themeRegistry';
import { isHundredMarkSubject } from '@shared/utils/bsebBlueprint';
import { markOnboardingDone } from '../settingsPage';

let globalOverlayKeyAndClickBound = false;

export interface ShellAndNavEventsDeps {
  state: AppState;
  ui: (_en: string, _hi: string) => string;
  renderApp: () => void;
  rerenderPreservingScroll: (_selector: string) => void;
  closeActiveOverlay: () => boolean;
  hideViewAsMenu: () => void;
  openExclusiveOverlay: (_openFn: () => void) => void;
  openStudentProfileModal: () => void;
  bindBackdropClose: (_backdropId: string, _onClose: () => void) => void;
  loadOfficialNotices: (_force?: boolean) => Promise<void>;
  openLeaderboardModal: (_scope?: LeaderboardScope, _eventId?: string) => void;
  exitExamLockShield: () => void;
  readExamEnvironmentStatus: () => ExamEnvironmentStatus;
  getNativeBridge: () => NativeAndroidBridge | undefined;
  confirmLaunchPendingExam: (_withLock: boolean) => void;
  triggerCompletionPop: (_label: string) => void;
  retryWrongQuestionsFromHistory: (_historyId: string) => void;
  exportHistoryScorecardPdf: (_historyId: string) => void;
  practiceWeakChaptersFromAnalytics: () => Promise<void>;
  openFormulaPocketSheet: (_subjectId: string, _unitId?: string) => Promise<void>;
  ensureSubjectLoaded: (_subjectId: string) => Promise<SubjectFull>;
  applyDocumentTheme: (_mode: ThemeMode, _accentColor: string, _uiScale: number, _animate?: boolean) => void;
  openTopperLoungeModal: (_tab?: 'leaderboard' | 'hard_mock' | 'notes') => Promise<void>;
  closeAllTopBarSheets: () => void;
  stopQrAutoPlay: () => void;
  stopSpeechReadAloud: (_skipRender?: boolean) => void;
  warmTopicTaxonomyIfNeeded: () => void;
  isEbooksCatalogLoaded: () => boolean;
  loadOfficialEbooksCatalog: () => Promise<OfficialEbooksCatalog | null>;
  warmRevisionAssets: (_subjectId: string) => void;
  ensureModelPapersLoaded: () => Promise<unknown>;
  prewarmBottomSheetPicker: () => void;
  openBottomSheet: (_target: string) => void;
  applyBottomSheetSingleChoice: (_target: string, _optionId: string) => Promise<void>;
  ensurePracticeExtraBankLoaded: (_subjectId: string) => Promise<unknown>;
  openModal: (_modalId: TopBarSheetId) => void;
  formatSubjectDisplayName: (_sub: SubjectSummary) => string;
  launchCommunityTestEvent: (_opts: {
    eventId?: string;
    title: string;
    subjectId: string;
    chaptersCsv?: string;
    pattern?: string;
    questionCount?: number;
    durationMinutes: number;
    isLiveMega: boolean;
  }) => Promise<void>;
  openAdminDashboardModal: () => Promise<void>;
  syncMyStudyXpWeb: (_force?: boolean) => Promise<void>;
  requestLeaderboardRefresh: () => void;
  dismissLiveTestPopup: (_eventId: string) => void;
  bindFirebaseCloudEvents: () => void;
  launchLayeredTargetPractice: (
    _subjectId: string,
    _chapterIds: number[],
    _topicIds?: string[],
    _subTopicIds?: string[],
  ) => Promise<void>;
  sanitizeEnabledSubjects: (
    _raw: unknown,
    _activeLang: ActiveLanguageSubject,
    _classLevel?: string,
    _board?: string,
  ) => string[];
  isSubjectEnabled: (_subjectId: string) => boolean;
  getVisibleSubjects: () => SubjectSummary[];
  isNoticeAutofetchActive: () => boolean;
  runSilentPostSetupOtaSync: () => Promise<void>;
  getTodayIsoLocal: () => string;
  saveDailyTargetPlan: (_plan: AppState['targetPlan']) => void;
  saveSettings: (_s: StoredSettings) => void;
  startCustomTest: (
    _subjectId: string,
    _chapterIds: number[],
    _mcqCount: number,
    _shortCount: number,
    _longCount: number,
    _durationMinutes: number,
    _officialPattern: boolean,
    _customTitle?: string,
    _difficulty?: DifficultyMode,
    _practiceMode?: PracticeMode,
    _topicIds?: string[],
    _subTopicIds?: string[],
  ) => Promise<void>;
}

export function bindShellAndNavEvents(deps: ShellAndNavEventsDeps): void {
  const {
    state,
    ui,
    renderApp,
    rerenderPreservingScroll,
    closeActiveOverlay,
    hideViewAsMenu,
    openExclusiveOverlay,
    openStudentProfileModal,
    bindBackdropClose,
    loadOfficialNotices,
    openLeaderboardModal,
    exitExamLockShield,
    readExamEnvironmentStatus,
    getNativeBridge,
    confirmLaunchPendingExam,
    triggerCompletionPop,
    retryWrongQuestionsFromHistory,
    exportHistoryScorecardPdf,
    practiceWeakChaptersFromAnalytics,
    openFormulaPocketSheet,
    ensureSubjectLoaded,
    applyDocumentTheme,
    openTopperLoungeModal,
    closeAllTopBarSheets,
    stopQrAutoPlay,
    stopSpeechReadAloud,
    warmTopicTaxonomyIfNeeded,
    isEbooksCatalogLoaded,
    loadOfficialEbooksCatalog,
    warmRevisionAssets,
    ensureModelPapersLoaded,
    prewarmBottomSheetPicker,
    openBottomSheet,
    applyBottomSheetSingleChoice,
    ensurePracticeExtraBankLoaded,
    openModal,
    formatSubjectDisplayName,
    launchCommunityTestEvent,
    openAdminDashboardModal,
    syncMyStudyXpWeb,
    requestLeaderboardRefresh,
    dismissLiveTestPopup,
    bindFirebaseCloudEvents,
    launchLayeredTargetPractice,
    sanitizeEnabledSubjects,
    isSubjectEnabled,
    getVisibleSubjects,
    isNoticeAutofetchActive,
    runSilentPostSetupOtaSync,
    getTodayIsoLocal,
    saveDailyTargetPlan,
    saveSettings,
  } = deps;

  // Global Escape-key close & View-As menu outside-click dismissal (bound once)
  if (!globalOverlayKeyAndClickBound) {
    globalOverlayKeyAndClickBound = true;
    window.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Escape') return;
      if (state.chapterFlashcardsOpen) return; // handled by flashcard key listener
      if (closeActiveOverlay()) {
        ev.preventDefault();
      }
    });
    document.addEventListener('click', (ev) => {
      const target = ev.target as HTMLElement | null;
      if (!target?.closest('#viewAsPillWrap')) {
        hideViewAsMenu();
      }
    });
  }

  // Personalized ☰ Navigation Drawer & Quick Actions
  const openNavDrawer = () => {
    openExclusiveOverlay(() => {
      state.navDrawerOpen = true;
    });
  };
  const closeNavDrawer = () => {
    if (!state.navDrawerOpen) return;
    state.navDrawerOpen = false;
    renderApp();
  };
  document.getElementById('btnOpenNavDrawer')?.addEventListener('click', openNavDrawer);
  document.getElementById('btnNavDrawerProfileCard')?.addEventListener('click', openStudentProfileModal);
  document.getElementById('btnNavDrawerProfile')?.addEventListener('click', openStudentProfileModal);
  document.getElementById('btnSettingsOpenProfile')?.addEventListener('click', openStudentProfileModal);
  document.querySelectorAll<HTMLButtonElement>('[data-quick-open-drawer]').forEach((btn) => {
    btn.addEventListener('click', openNavDrawer);
  });
  document.getElementById('btnCloseNavDrawer')?.addEventListener('click', closeNavDrawer);
  bindBackdropClose('navDrawerBackdrop', closeNavDrawer);
  document.getElementById('btnNavDrawerNotices')?.addEventListener('click', () => {
    openExclusiveOverlay(() => {
      state.noticesDrawerOpen = true;
    });
    void loadOfficialNotices(false);
  });
  document.getElementById('btnTopBarNotices')?.addEventListener('click', () => {
    openExclusiveOverlay(() => {
      state.noticesDrawerOpen = true;
    });
    void loadOfficialNotices(false);
  });
  document.getElementById('btnNavDrawerTestHistory')?.addEventListener('click', () => {
    state.navDrawerOpen = false;
    state.reviewingHistoryId = null;
    state.testHistoryTab = 'history';
    state.testHistoryHubOpen = true;
    renderApp();
  });
  document.getElementById('btnTestsOpenHistoryHub')?.addEventListener('click', () => {
    state.reviewingHistoryId = null;
    state.testHistoryTab = 'history';
    state.testHistorySubjectFilter = 'all';
    state.testHistoryHubOpen = true;
    renderApp();
  });
  document.getElementById('btnTestsViewAllLiveHistory')?.addEventListener('click', () => {
    state.reviewingHistoryId = null;
    state.testHistoryTab = 'history';
    state.testHistorySubjectFilter = 'live';
    state.testHistoryHubOpen = true;
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-live-hist-review]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const histId = btn.dataset.liveHistReview || '';
      if (!histId) return;
      state.testHistoryTab = 'history';
      state.testHistorySubjectFilter = 'live';
      state.reviewingHistoryId = histId;
      state.testHistoryHubOpen = true;
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-live-hist-rank]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const evId = btn.dataset.liveHistRank || '';
      openLeaderboardModal(evId ? 'mega' : 'all', evId);
    });
  });
  document.getElementById('btnTestsLiveSyllabus')?.addEventListener('click', () => {
    state.liveTestSyllabusModalOpen = true;
    renderApp();
  });

  // Pre-Exam Protection & Lock Shield Dialog
  const closePreExamModal = () => {
    state.pendingExamSession = null;
    state.pendingSprintLaunch = null;
    state.examOfflineHelpVisible = false;
    if (!state.activeTest && !state.qrSprint && examLockShieldMod.isExamLockEntered()) {
      exitExamLockShield();
    }
    renderApp();
  };
  document.getElementById('btnClosePreExamCheck')?.addEventListener('click', closePreExamModal);
  document.getElementById('examPreCheckBackdrop')?.addEventListener('click', (ev) => {
    if (ev.target === ev.currentTarget) closePreExamModal();
  });
  document.getElementById('btnPreExamRecheckNet')?.addEventListener('click', () => {
    state.examEnvStatus = readExamEnvironmentStatus();
    renderApp();
  });
  document.getElementById('btnPreExamTileOffline')?.addEventListener('click', () => {
    const bridge = getNativeBridge();
    if (state.examEnvStatus.isOnline) {
      if (bridge && typeof bridge.openInternetConnectivityPanel === 'function') {
        try {
          bridge.openInternetConnectivityPanel();
          return;
        } catch {
          // fallback below
        }
      }
      if (bridge && typeof bridge.openAirplaneModeSettings === 'function') {
        try {
          bridge.openAirplaneModeSettings();
          return;
        } catch {
          // fallback below
        }
      }
      state.examOfflineHelpVisible = !state.examOfflineHelpVisible;
    } else {
      state.examOfflineHelpVisible = false;
    }
    state.examEnvStatus = readExamEnvironmentStatus();
    renderApp();
  });
  document.getElementById('btnPreExamTileDnd')?.addEventListener('click', () => {
    const bridge = getNativeBridge();
    const env = state.examEnvStatus;
    if (env.isNativeAndroid) {
      if (!env.dndActive && (!env.dndGranted || !state.examLockDnd)) {
        state.examLockDnd = true;
        if (bridge && typeof bridge.enableDndNow === 'function') {
          try {
            bridge.enableDndNow();
            state.examEnvStatus = readExamEnvironmentStatus();
            renderApp();
            return;
          } catch {
            // fallback below
          }
        }
        if (bridge && typeof bridge.openDndPermissionSettings === 'function') {
          try {
            bridge.openDndPermissionSettings();
            return;
          } catch {
            // fallback below
          }
        }
      } else {
        state.examLockDnd = !state.examLockDnd;
      }
    } else {
      state.examLockDnd = !state.examLockDnd;
    }
    renderApp();
  });
  document.getElementById('btnPreExamTilePin')?.addEventListener('click', () => {
    const bridge = getNativeBridge();
    const nextPin = !state.examLockPinning;
    state.examLockPinning = nextPin;
    if (bridge?.enterExamLockMode) {
      try {
        if (nextPin) {
          bridge.enterExamLockMode(true, state.examLockDnd);
          examLockShieldMod.setExamLockEntered(true);
        } else if (state.examEnvStatus.screenPinned) {
          bridge.exitExamLockMode?.();
          examLockShieldMod.setExamLockEntered(false);
        }
      } catch {
        // ignore
      }
      state.examEnvStatus = readExamEnvironmentStatus();
    }
    renderApp();
  });
  document.getElementById('btnPreExamTileImmersive')?.addEventListener('click', () => {
    const bridge = getNativeBridge();
    const nextImm = !state.examLockImmersive;
    state.examLockImmersive = nextImm;
    if (bridge?.enterExamLockMode) {
      try {
        if (nextImm) {
          bridge.enterExamLockMode(state.examLockPinning, state.examLockDnd);
          examLockShieldMod.setExamLockEntered(true);
        } else if (state.examEnvStatus.fullscreenActive) {
          bridge.exitExamLockMode?.();
          examLockShieldMod.setExamLockEntered(false);
        }
      } catch {
        // ignore
      }
      state.examEnvStatus = readExamEnvironmentStatus();
    } else {
      try {
        if (nextImm && document.documentElement?.requestFullscreen && !document.fullscreenElement) {
          void document.documentElement.requestFullscreen().then(() => {
            state.examEnvStatus = readExamEnvironmentStatus();
            renderApp();
          }).catch(() => {});
        } else if (!nextImm && document.fullscreenElement && document.exitFullscreen) {
          void document.exitFullscreen().then(() => {
            state.examEnvStatus = readExamEnvironmentStatus();
            renderApp();
          }).catch(() => {});
        }
      } catch {
        // ignore
      }
    }
    renderApp();
  });
  document.getElementById('chkPreExamAck')?.addEventListener('change', (ev) => {
    const checked = (ev.target as HTMLInputElement).checked;
    state.examInstructionsAck = checked;
    const ackRow = (ev.target as HTMLInputElement).closest('.precheck-ack-row');
    if (ackRow) ackRow.classList.toggle('is-checked', checked);
    const btnLocked = document.getElementById('btnStartLockedExam') as HTMLButtonElement | null;
    const btnNoLock = document.getElementById('btnStartWithoutLock') as HTMLButtonElement | null;
    if (btnLocked) btnLocked.disabled = !checked;
    if (btnNoLock) btnNoLock.disabled = !checked;
  });
  document.getElementById('btnStartLockedExam')?.addEventListener('click', () => {
    if (!state.examInstructionsAck) return;
    confirmLaunchPendingExam(true);
  });
  document.getElementById('btnStartWithoutLock')?.addEventListener('click', () => {
    if (!state.examInstructionsAck) return;
    confirmLaunchPendingExam(false);
  });

  // Test History & Performance Analytics Fullscreen Page
  const closeTestHistoryHub = () => {
    state.testHistoryHubOpen = false;
    state.reviewingHistoryId = null;
    renderApp();
  };
  document.getElementById('btnCloseTestHistoryHub')?.addEventListener('click', closeTestHistoryHub);
  document.getElementById('btnThExportBackup')?.addEventListener('click', () => {
    try {
      const payload = {
        exportedAt: new Date().toISOString(),
        app: 'AbhyasOS',
        analytics: state.analytics,
        bookmarks: state.bookmarks,
        completedChapters: state.completedChapters,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `AbhyasOS_Test_History_${getTodayIsoLocal()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      triggerCompletionPop(ui('💾 Test History backup exported!', '💾 टेस्ट इतिहास बैकअप एक्सपोर्ट हो गया!'));
    } catch {
      triggerCompletionPop(ui('Could not export backup.', 'बैकअप एक्सपोर्ट नहीं हो सका।'));
    }
  });
  document.querySelectorAll<HTMLButtonElement>('[data-th-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.testHistoryTab = (btn.dataset.thTab as 'history' | 'analytics') || 'history';
      state.reviewingHistoryId = null;
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-th-sub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.testHistorySubjectFilter = btn.dataset.thSub || 'all';
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-th-sort]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.testHistorySort = (btn.dataset.thSort as 'latest' | 'highest' | 'review') || 'latest';
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-th-review]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.thReview || '';
      if (!id) return;
      state.reviewingHistoryId = id;
      state.historyReviewFilter = 'all';
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-th-rev-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.historyReviewFilter = (btn.dataset.thRevFilter as typeof state.historyReviewFilter) || 'all';
      renderApp();
    });
  });
  document.getElementById('btnBackToHistoryList')?.addEventListener('click', () => {
    state.reviewingHistoryId = null;
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-th-retry]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.thRetry || '';
      if (id) retryWrongQuestionsFromHistory(id);
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-th-pdf]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.thPdf || '';
      if (id) exportHistoryScorecardPdf(id);
    });
  });
  document.getElementById('btnThPracticeWeakChapters')?.addEventListener('click', () => {
    void practiceWeakChaptersFromAnalytics();
  });
  document.getElementById('btnThStartFirstTest')?.addEventListener('click', () => {
    state.testHistoryHubOpen = false;
    state.tab = 'tests';
    renderApp();
  });

  document.getElementById('btnNavDrawerFormulaSheet')?.addEventListener('click', () => {
    state.navDrawerOpen = false;
    const candidate = state.tab === 'revision' ? state.qrSubjectId : state.activeSubjectId;
    const targetSub = ['physics', 'chemistry', 'biology', 'mathematics'].includes(candidate) ? candidate : 'physics';
    void openFormulaPocketSheet(targetSub, 'all');
  });
  document.getElementById('btnNavDrawerToggleBookmarks')?.addEventListener('click', () => {
    state.navDrawerBookmarksOpen = !state.navDrawerBookmarksOpen;
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-nav-bm-sub]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const subId = btn.dataset.navBmSub || 'biology';
      const chId = Number(btn.dataset.navBmCh || 1);
      state.navDrawerOpen = false;
      state.tab = 'notes';
      state.notesTopMode = 'notes';
      state.activeSubjectId = subId;
      state.activeScope = 'single';
      state.activeChapterId = chId;
      state.activeSelectedChapterIds = new Set([chId]);
      const loaded = await ensureSubjectLoaded(subId);
      const foundCh = loaded.chapters.find((c) => c.id === chId);
      if (foundCh) state.activeUnitId = foundCh.unitId;
      state.notesViewMode = 'reader';
      renderApp();
      document.getElementById('mainViewport')?.scrollTo(0, 0);
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-drawer-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextMode = normalizeThemeMode(btn.dataset.drawerTheme);
      state.settings.themeMode = nextMode;
      saveSettings(state.settings);
      applyDocumentTheme(nextMode, state.settings.accentColor, state.settings.uiScale, true);
      const preset = getThemePresetMeta(nextMode);
      triggerCompletionPop(`${preset.icon} ${state.settings.studyMedium === 'en' ? preset.labelEn : preset.labelHi}`);
      renderApp();
    });
  });
  document.getElementById('btnNavDrawerLeaderboard')?.addEventListener('click', () => {
    closeAllTopBarSheets();
    void openTopperLoungeModal('leaderboard');
  });
  document.querySelectorAll<HTMLButtonElement>('[data-open-info-page]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeAllTopBarSheets();
      state.infoPageActive = (btn.dataset.openInfoPage as InfoPageId) || 'privacy';
      state.infoPagesModalOpen = true;
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-info-page-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.infoPageActive = (btn.dataset.infoPageTab as InfoPageId) || 'privacy';
      renderApp();
    });
  });
  document.getElementById('btnCloseInfoPagesModal')?.addEventListener('click', () => {
    state.infoPagesModalOpen = false;
    renderApp();
  });
  document.getElementById('infoPagesModalBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      state.infoPagesModalOpen = false;
      renderApp();
    }
  });
  document.getElementById('btnAcceptCookieConsent')?.addEventListener('click', () => {
    try {
      localStorage.setItem(COOKIE_CONSENT_KEY, '1');
    } catch {
      /* ignore */
    }
    document.getElementById('cookieConsentBanner')?.remove();
  });
  document.getElementById('btnOpenCookiePolicy')?.addEventListener('click', () => {
    state.infoPageActive = 'cookies';
    state.infoPagesModalOpen = true;
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-course-toggle-all]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.courseChangerShowAll = !state.courseChangerShowAll;
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-course-pick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cls = btn.dataset.courseClass;
      const brd = btn.dataset.courseBoard;
      const goal = btn.dataset.courseGoal;
      const track = btn.dataset.courseTrack;
      const stream = btn.dataset.courseStream;
      const med = btn.dataset.courseMedium;
      const lang = btn.dataset.courseLang;
      if (med === 'en' || med === 'hi') state.profileDraft.studyMedium = med;
      if (lang === 'urdu' || lang === 'hindi') state.profileDraft.activeLanguageSubject = lang;
      if (cls) state.profileDraft.classLevel = normalizeProfileClassLevel(cls);
      if (brd) {
        const nb = normalizeProfileBoard(brd);
        state.profileDraft.board = nb;
        state.profileDraft.board11 = nb === 'BSEB' ? 'BSEB' : 'CBSE';
      }
      if (goal) state.profileDraft.goalCategory = normalizeProfileGoalCategory(goal);
      if (stream) state.profileDraft.stream = normalizeProfileStream(stream);
      if (track) state.profileDraft.targetTrackId = track;
      state.profileDraft.enabledSubjects = resolveSubjectsForStream({
        classLevel: state.profileDraft.classLevel,
        board: state.profileDraft.board,
        stream: normalizeProfileStream(state.profileDraft.stream),
        activeLanguage: state.profileDraft.activeLanguageSubject,
        customSubjects: state.profileDraft.enabledSubjects,
      });
      renderApp();
    });
  });
  document.getElementById('btnNavDrawerSettings')?.addEventListener('click', () => {
    closeAllTopBarSheets();
    state.settingsModalOpen = true;
    renderApp();
  });

  // Live OTA & GitHub Release Update Center
  const triggerLiveOtaSync = async (): Promise<void> => {
    if (state.otaChecking) return;
    state.otaChecking = true;
    state.otaProgress = 25;
    state.otaStatusText = ui('Checking live content catalog...', 'लाइव कंटेंट कैटलॉग जांचा जा रहा है...');
    renderApp();
    const bridge = getNativeBridge();
    if (bridge && typeof bridge.applyOtaUpdate === 'function') {
      try {
        bridge.applyOtaUpdate();
        return;
      } catch {
        // fallback to web manifest fetch below
      }
    }
    try {
      const catalog = await fetchEdgeContentJson<{
        version?: string;
        generatedAt?: string;
        totalFiles?: number;
      }>('bundles/index.json');
      state.otaProgress = 100;
      const ver = String(catalog?.version || 'latest');
      const cnt = Number(catalog?.totalFiles || 0);
      state.appVersion.otaBundleVersion = ver;
      if (cnt > 0) state.appVersion.otaFileCount = cnt;
      if (catalog?.generatedAt) state.appVersion.otaGeneratedAt = catalog.generatedAt;
      state.otaStatusText = ui(
        `✓ Content catalog live (Bundle ${ver} · ${cnt} files on server).`,
        `✓ कंटेंट कैटलॉग लाइव (बंडल ${ver} · ${cnt} फ़ाइलें सर्वर पर)।`,
      );
    } catch {
      state.otaProgress = 0;
      state.otaStatusText = ui('Offline mode active — bundled study data is up to date.', 'ऑफ़लाइन मोड सक्रिय — स्थानीय अध्ययन डेटा तैयार है।');
    } finally {
      state.otaChecking = false;
      renderApp();
    }
  };

  const triggerGitHubReleaseCheck = async (): Promise<void> => {
    if (state.updateChecking) return;
    state.updateChecking = true;
    state.latestRelease = null;
    state.updateStatusText = ui(
      'Checking github.com/tanveer97082/AbhyasOs...',
      'GitHub रिलीज़ जांचा जा रहा है...',
    );
    renderApp();
    try {
      const result = await fetchLatestGithubRelease();
      if (!result.ok) {
        state.updateStatusText = result.message;
      } else {
        state.latestRelease = result.rel;
        state.updateStatusText = `Release ${result.rel.tagName} found on GitHub Releases.`;
        state.settingsModalOpen = false;
        state.unifiedUpdateModalOpen = true;
      }
    } catch (err) {
      state.updateStatusText = `Unable to reach GitHub API: ${String(err)}`;
    } finally {
      state.updateChecking = false;
      renderApp();
    }
  };

  document.getElementById('btnWebOtaCheck')?.addEventListener('click', () => {
    void triggerLiveOtaSync();
  });
  document.getElementById('btnNoticesCheckOta')?.addEventListener('click', () => {
    void triggerLiveOtaSync();
  });

  // Unified App Update Center (APK + Live OTA) with explicit Hide button + persistent Install Update Ready banner
  const hideUnifiedPopup = () => {
    state.unifiedUpdateModalOpen = false;
    renderApp();
  };
  document.getElementById('btnOpenUnifiedUpdatePopup')?.addEventListener('click', () => {
    state.settingsModalOpen = false;
    state.unifiedUpdateModalOpen = true;
    renderApp();
    if (!state.latestRelease && !state.updateChecking) {
      void triggerGitHubReleaseCheck();
    }
  });
  document.getElementById('btnHideUnifiedUpdateModal')?.addEventListener('click', hideUnifiedPopup);
  document.getElementById('btnPopupHideBtn')?.addEventListener('click', hideUnifiedPopup);
  document.getElementById('unifiedUpdateModalBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) hideUnifiedPopup();
  });
  document.getElementById('btnPopupSyncOta')?.addEventListener('click', () => {
    void triggerLiveOtaSync();
  });
  document.getElementById('btnPopupCheckRelease')?.addEventListener('click', () => {
    void triggerGitHubReleaseCheck();
  });

  // 4-Tab Bottom Navigation
  document.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const target = btn.dataset.tab as ActiveTab;
      state.navDrawerOpen = false;
      if (btn.hasAttribute('data-diagram-shortcut')) state.qrMode = 'diagram_quiz';
      if (state.tab !== target) {
        stopQrAutoPlay();
        state.qrSprintHandle = stopQrSprintTimer(state.qrSprintHandle);
        stopSpeechReadAloud(true);
        if (state.topicRecallTimerHandle !== null) {
          window.clearInterval(state.topicRecallTimerHandle);
          state.topicRecallTimerHandle = null;
        }
        clearRevisionResetTimers();
      }
      if (target !== 'notes') {
        state.notesFullScreen = false;
      }
      const tabChanged = state.tab !== target;
      state.tab = target;
      state.sheetPicker = null;
      // Guest preview: every tab hop gets a history entry so Back stays in-app.
      if (tabChanged && state.guestPreview && !state.fb.profile) authGateMod.pushGuestTabHistory(target);
      try {
        if (target === 'notes') {
          warmTopicTaxonomyIfNeeded();
          if (state.notesTopMode === 'ebooks' && !isEbooksCatalogLoaded()) {
            void loadOfficialEbooksCatalog().then(() => {
              if (state.tab === 'notes' && state.notesTopMode === 'ebooks') renderApp();
            });
          }
          if (state.notesViewMode === 'reader') {
            await ensureSubjectLoaded(state.activeSubjectId);
          }
        }
        if (target === 'revision') {
          warmRevisionAssets(state.qrSubjectId);
          await ensureSubjectLoaded(state.qrSubjectId);
        }
        if (target === 'tests') {
          warmTopicTaxonomyIfNeeded();
          await ensureModelPapersLoaded();
        }
      } catch {
        // Gracefully keep UI responsive even if offline asset failed to load
      }
      renderApp();
    });
  });

  // Theme-Aware Bottom-Sheet Picker Events (Single & Subject -> Unit -> Multi-Chapter Hierarchy)
  document.querySelectorAll<HTMLButtonElement>('[data-open-sheet]').forEach((btn) => {
    btn.addEventListener('pointerdown', () => prewarmBottomSheetPicker());
    btn.addEventListener('click', () => {
      const target = btn.dataset.openSheet || '';
      if (target) openBottomSheet(target);
    });
  });
  const closeBs = () => {
    state.sheetPicker = null;
    renderApp();
  };
  document.getElementById('btnCloseBs')?.addEventListener('click', closeBs);
  bindBackdropClose('bsBackdrop', closeBs);
  const bsSearchEl = document.getElementById('bsSearchInput') as HTMLInputElement | null;
  if (bsSearchEl && state.sheetPicker) {
    bindImeSafeSearchInput(bsSearchEl, (val) => {
      if (!state.sheetPicker) return;
      const pos = bsSearchEl.selectionStart ?? val.length;
      state.sheetPicker.searchQuery = val;
      rerenderPreservingScroll('.bs-list');
      const refreshed = document.getElementById('bsSearchInput') as HTMLInputElement | null;
      if (refreshed) {
        refreshed.focus({ preventScroll: true });
        try {
          refreshed.setSelectionRange(pos, pos);
        } catch {
          // ignore on unsupported input types
        }
      }
    });
  }
  document.querySelectorAll<HTMLButtonElement>('[data-bs-option]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!state.sheetPicker) return;
      void applyBottomSheetSingleChoice(state.sheetPicker.target, btn.dataset.bsOption || '');
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-bs-sub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!state.sheetPicker || state.sheetPicker.mode !== 'hierarchy' || state.sheetPicker.lockedSubject) return;
      const nextSubId = btn.dataset.bsSub || 'biology';
      const subSum = state.subjectsIndex.find((s) => s.id === nextSubId);
      state.sheetPicker.subjectId = nextSubId;
      state.sheetPicker.selectedChapterIds = [];
      state.sheetPicker.selectedTopicIds = [];
      state.sheetPicker.selectedSubTopicIds = [];
      state.sheetPicker.expandedUnitIds = subSum?.units.slice(0, 1).map((u) => u.id) || [];
      state.sheetPicker.expandedChapterIds = [];
      state.sheetPicker.expandedTopicIds = [];
      state.sheetPicker.searchQuery = '';
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-bs-toggle-unit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!state.sheetPicker || state.sheetPicker.mode !== 'hierarchy') return;
      const uid = btn.dataset.bsToggleUnit || '';
      const set = new Set<string>(state.sheetPicker.expandedUnitIds || []);
      if (set.has(uid)) set.delete(uid);
      else set.add(uid);
      state.sheetPicker.expandedUnitIds = Array.from(set);
      rerenderPreservingScroll('.bs-list');
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-bs-toggle-ch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!state.sheetPicker || state.sheetPicker.mode !== 'hierarchy') return;
      const cid = Number(btn.dataset.bsToggleCh || 0);
      const set = new Set<number>(state.sheetPicker.expandedChapterIds || []);
      if (set.has(cid)) set.delete(cid);
      else set.add(cid);
      state.sheetPicker.expandedChapterIds = Array.from(set);
      rerenderPreservingScroll('.bs-list');
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-bs-toggle-topic]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!state.sheetPicker || state.sheetPicker.mode !== 'hierarchy') return;
      const tid = btn.dataset.bsToggleTopic || '';
      const set = new Set<string>(state.sheetPicker.expandedTopicIds || []);
      if (set.has(tid)) set.delete(tid);
      else set.add(tid);
      state.sheetPicker.expandedTopicIds = Array.from(set);
      rerenderPreservingScroll('.bs-list');
    });
  });
  document.querySelectorAll<HTMLInputElement>('[data-bs-unit-check]').forEach((cb) => {
    cb.addEventListener('change', () => {
      if (!state.sheetPicker || state.sheetPicker.mode !== 'hierarchy') return;
      const uid = cb.dataset.bsUnitCheck || '';
      const subId = state.sheetPicker.subjectId || state.activeSubjectId;
      const subSum = state.subjectsIndex.find((s) => s.id === subId);
      const next = toggleHierarchyNodeSelection(
        state.topicTaxonomy,
        subId,
        subSum?.units || [],
        {
          selectedChapterIds: state.sheetPicker.selectedChapterIds || [],
          selectedTopicIds: state.sheetPicker.selectedTopicIds || [],
          selectedSubTopicIds: state.sheetPicker.selectedSubTopicIds || [],
        },
        { kind: 'unit', unitId: uid, checked: cb.checked },
      );
      state.sheetPicker.selectedChapterIds = next.selectedChapterIds;
      state.sheetPicker.selectedTopicIds = next.selectedTopicIds;
      state.sheetPicker.selectedSubTopicIds = next.selectedSubTopicIds;
      rerenderPreservingScroll('.bs-list');
    });
  });
  document.querySelectorAll<HTMLInputElement>('[data-bs-ch-check]').forEach((cb) => {
    cb.addEventListener('change', () => {
      if (!state.sheetPicker || state.sheetPicker.mode !== 'hierarchy') return;
      const cid = Number(cb.dataset.bsChCheck || 0);
      const subId = state.sheetPicker.subjectId || state.activeSubjectId;
      const subSum = state.subjectsIndex.find((s) => s.id === subId);
      const next = toggleHierarchyNodeSelection(
        state.topicTaxonomy,
        subId,
        subSum?.units || [],
        {
          selectedChapterIds: state.sheetPicker.selectedChapterIds || [],
          selectedTopicIds: state.sheetPicker.selectedTopicIds || [],
          selectedSubTopicIds: state.sheetPicker.selectedSubTopicIds || [],
        },
        { kind: 'chapter', chapterId: cid, checked: cb.checked },
      );
      state.sheetPicker.selectedChapterIds = next.selectedChapterIds;
      state.sheetPicker.selectedTopicIds = next.selectedTopicIds;
      state.sheetPicker.selectedSubTopicIds = next.selectedSubTopicIds;
      rerenderPreservingScroll('.bs-list');
    });
  });
  document.querySelectorAll<HTMLInputElement>('[data-bs-topic-check]').forEach((cb) => {
    cb.addEventListener('change', () => {
      if (!state.sheetPicker || state.sheetPicker.mode !== 'hierarchy') return;
      const tid = cb.dataset.bsTopicCheck || '';
      const cid = Number(cb.dataset.bsTopicCh || 0);
      const subId = state.sheetPicker.subjectId || state.activeSubjectId;
      const subSum = state.subjectsIndex.find((s) => s.id === subId);
      const next = toggleHierarchyNodeSelection(
        state.topicTaxonomy,
        subId,
        subSum?.units || [],
        {
          selectedChapterIds: state.sheetPicker.selectedChapterIds || [],
          selectedTopicIds: state.sheetPicker.selectedTopicIds || [],
          selectedSubTopicIds: state.sheetPicker.selectedSubTopicIds || [],
        },
        { kind: 'topic', chapterId: cid, topicId: tid, checked: cb.checked },
      );
      state.sheetPicker.selectedChapterIds = next.selectedChapterIds;
      state.sheetPicker.selectedTopicIds = next.selectedTopicIds;
      state.sheetPicker.selectedSubTopicIds = next.selectedSubTopicIds;
      rerenderPreservingScroll('.bs-list');
    });
  });
  document.querySelectorAll<HTMLInputElement>('[data-bs-subtopic-check]').forEach((cb) => {
    cb.addEventListener('change', () => {
      if (!state.sheetPicker || state.sheetPicker.mode !== 'hierarchy') return;
      const sid = cb.dataset.bsSubtopicCheck || '';
      const tid = cb.dataset.bsSubtopicTopic || '';
      const cid = Number(cb.dataset.bsSubtopicCh || 0);
      const subId = state.sheetPicker.subjectId || state.activeSubjectId;
      const subSum = state.subjectsIndex.find((s) => s.id === subId);
      const next = toggleHierarchyNodeSelection(
        state.topicTaxonomy,
        subId,
        subSum?.units || [],
        {
          selectedChapterIds: state.sheetPicker.selectedChapterIds || [],
          selectedTopicIds: state.sheetPicker.selectedTopicIds || [],
          selectedSubTopicIds: state.sheetPicker.selectedSubTopicIds || [],
        },
        { kind: 'subtopic', chapterId: cid, topicId: tid, subTopicId: sid, checked: cb.checked },
      );
      state.sheetPicker.selectedChapterIds = next.selectedChapterIds;
      state.sheetPicker.selectedTopicIds = next.selectedTopicIds;
      state.sheetPicker.selectedSubTopicIds = next.selectedSubTopicIds;
      rerenderPreservingScroll('.bs-list');
    });
  });
  document.getElementById('btnBsHierarchyAll')?.addEventListener('click', () => {
    if (!state.sheetPicker || state.sheetPicker.mode !== 'hierarchy') return;
    const subId = state.sheetPicker.subjectId || state.activeSubjectId;
    const subSum = state.subjectsIndex.find((s) => s.id === subId);
    const allExpanded = expandHierarchyDraftSelection(
      state.topicTaxonomy,
      subId,
      (subSum?.chapterSummaries || []).map((c) => c.id),
      [],
      [],
    );
    state.sheetPicker.selectedChapterIds = allExpanded.selectedChapterIds;
    state.sheetPicker.selectedTopicIds = allExpanded.selectedTopicIds;
    state.sheetPicker.selectedSubTopicIds = allExpanded.selectedSubTopicIds;
    rerenderPreservingScroll('.bs-list');
  });
  document.getElementById('btnBsHierarchyClear')?.addEventListener('click', () => {
    if (!state.sheetPicker || state.sheetPicker.mode !== 'hierarchy') return;
    state.sheetPicker.selectedChapterIds = [];
    state.sheetPicker.selectedTopicIds = [];
    state.sheetPicker.selectedSubTopicIds = [];
    rerenderPreservingScroll('.bs-list');
  });
  document.getElementById('btnBsHierarchyApply')?.addEventListener('click', async () => {
    const sp = state.sheetPicker;
    if (!sp || sp.mode !== 'hierarchy') return;
    const subId =
      sp.subjectId ||
      (sp.target === 'qrHierarchy'
        ? state.qrSubjectId
        : sp.target === 'testsHierarchy'
          ? state.testHubSubjectId || state.activeSubjectId
          : state.activeSubjectId);
    const compacted = compactHierarchySelectionForApply(state.topicTaxonomy, subId, {
      selectedChapterIds: sp.selectedChapterIds || [],
      selectedTopicIds: sp.selectedTopicIds || [],
      selectedSubTopicIds: sp.selectedSubTopicIds || [],
    });
    const picked = compacted.selectedChapterIds;
    const pickedTopics = compacted.selectedTopicIds;
    const pickedSubTopics = compacted.selectedSubTopicIds;
    if (picked.length === 0 && sp.target !== 'testsHierarchy') return;
    state.sheetPicker = null;
    if (sp.target === 'testsHierarchy') {
      state.testHubSubjectId = subId;
      state.testHubSelectedChapters = new Set(picked);
      state.testHubSelectedTopicIds = new Set(pickedTopics);
      state.testHubSelectedSubTopicIds = new Set(pickedSubTopics);
      await Promise.all([ensureSubjectLoaded(subId), ensurePracticeExtraBankLoaded(subId)]);
      renderApp();
      return;
    }
    if (sp.target === 'qrHierarchy') {
      stopQrAutoPlay();
      state.qrSprintHandle = stopQrSprintTimer(state.qrSprintHandle);
      state.qrSubjectId = subId;
      await ensureSubjectLoaded(subId);
      state.qrSelectedChapters = new Set(picked);
      state.qrSelectedTopicIds = new Set(pickedTopics);
      state.qrSelectedSubTopicIds = new Set(pickedSubTopics);
      state.qrChapterId = picked[0];
      state.qrSelectedTopic = '';
      state.qrCardIdx = 0;
      state.qrCardFlipped = false;
      state.qrTfIdx = 0;
      state.qrFbIdx = 0;
      state.qrAutoPlayIdx = 0;
      state.qrSprint = null;
      state.qrMatch = null;
      renderApp();
      return;
    }
    state.activeSubjectId = subId;
    const loaded = await ensureSubjectLoaded(subId);
    state.activeSelectedTopicIds = new Set(pickedTopics);
    state.activeSelectedSubTopicIds = new Set(pickedSubTopics);
    if (picked.length === loaded.chapters.length && pickedTopics.length === 0 && pickedSubTopics.length === 0) {
      state.activeScope = 'book';
      state.activeSelectedChapterIds = new Set(picked);
    } else if (picked.length === 1) {
      state.activeScope = 'single';
      state.activeChapterId = picked[0];
      const foundCh = loaded.chapters.find((c) => c.id === picked[0]);
      if (foundCh) state.activeUnitId = foundCh.unitId;
      state.activeSelectedChapterIds = new Set(picked);
    } else {
      state.activeScope = 'custom';
      state.activeChapterId = picked[0];
      state.activeSelectedChapterIds = new Set(picked);
    }
    if (sp.returnToPdfBuilder) {
      state.pdfBuilderScope = 'custom';
      state.printModalOpen = true;
      renderApp();
      return;
    }
    state.notesTopicMode = true;
    state.notesActiveTopicIdx = 0;
    state.notesPrintFriendly = false;
    state.chapterSearchOpen = false;
    state.notesViewMode = 'reader';
    renderApp();
    document.getElementById('mainViewport')?.scrollTo(0, 0);
  });

  // Top-Right Target Button & Setup Wizard Modal + Inline Target Setup Wizard
  document.getElementById('btnTopBarTarget')?.addEventListener('click', () => {
    openModal('daily-goal');
  });
  document.getElementById('btnKpiOpenTargetModal')?.addEventListener('click', () => {
    openModal('daily-goal');
  });
  document.getElementById('btnCloseTargetModal')?.addEventListener('click', () => {
    state.targetModalOpen = false;
    renderApp();
  });
  document.getElementById('targetModalBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      state.targetModalOpen = false;
      renderApp();
    }
  });
  document.getElementById('btnToggleInlineTargetWizard')?.addEventListener('click', () => {
    state.targetWizardOpen = !state.targetWizardOpen;
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-tw-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = btn.dataset.twPreset as 'sprint' | 'standard' | 'topper';
      if (p === 'sprint') {
        state.targetPlan = { ...state.targetPlan, pacePreset: 'sprint', chaptersGoal: 1, cardsGoal: 10, questionsGoal: 15 };
      } else if (p === 'topper') {
        state.targetPlan = { ...state.targetPlan, pacePreset: 'topper', chaptersGoal: 2, cardsGoal: 30, questionsGoal: 40 };
      } else {
        state.targetPlan = { ...state.targetPlan, pacePreset: 'standard', chaptersGoal: 1, cardsGoal: 20, questionsGoal: 25 };
      }
      saveDailyTargetPlan(state.targetPlan);
      state.settings.dailyTargetGoal = state.targetPlan.questionsGoal;
      state.targetDailyGoal = state.targetPlan.questionsGoal;
      saveSettings(state.settings);
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-tw-sub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.targetPlan = { ...state.targetPlan, focusSubjectId: btn.dataset.twSub || 'auto' };
      saveDailyTargetPlan(state.targetPlan);
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-tw-ch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const n = Number(btn.dataset.twCh || 1) as 1 | 2 | 3;
      state.targetPlan = { ...state.targetPlan, chaptersGoal: n };
      saveDailyTargetPlan(state.targetPlan);
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-tw-cards]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const n = Number(btn.dataset.twCards || 10) as 10 | 20 | 30;
      state.targetPlan = { ...state.targetPlan, cardsGoal: n };
      saveDailyTargetPlan(state.targetPlan);
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-tw-qs]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const n = Number(btn.dataset.twQs || 25) as 15 | 25 | 40 | 60;
      state.targetPlan = { ...state.targetPlan, questionsGoal: n };
      saveDailyTargetPlan(state.targetPlan);
      state.settings.dailyTargetGoal = n;
      state.targetDailyGoal = n;
      saveSettings(state.settings);
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-tw-layer]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const l = Number(btn.dataset.twLayer ?? 3) as 0 | 1 | 2 | 3 | 4;
      state.targetPlan = { ...state.targetPlan, practiceLayer: l };
      saveDailyTargetPlan(state.targetPlan);
      if (l === 0) {
        state.targetLayerMode = 'blend';
      } else {
        state.targetLayerMode = 'progressive';
        state.targetActiveLayer = l;
      }
      renderApp();
    });
  });
  document.getElementById('btnSaveTargetWizard')?.addEventListener('click', () => {
    state.targetPlan = { ...state.targetPlan, focusSubjectId: 'auto' };
    saveDailyTargetPlan(state.targetPlan);
    state.settings.dailyTargetGoal = state.targetPlan.questionsGoal;
    state.targetDailyGoal = state.targetPlan.questionsGoal;
    saveSettings(state.settings);
    state.settingsDropdownOpen = null;
    state.settingsToastText = ui('Daily Target settings saved (Auto-Shuffle active)!', 'दैनिक लक्ष्य सेटिंग सहेजी गई (ऑटो-शफ़ल सक्रिय)!');
    renderApp();
  });
  const openLiveTestSyllabusModal = () => {
    state.liveTestSyllabusModalOpen = true;
    renderApp();
  };
  document.getElementById('btnDashLiveOpenSyllabus')?.addEventListener('click', openLiveTestSyllabusModal);
  document.getElementById('btnLiveMegaOpenSyllabus')?.addEventListener('click', openLiveTestSyllabusModal);
  document.getElementById('btnCloseLiveTestSyllabus')?.addEventListener('click', () => {
    state.liveTestSyllabusModalOpen = false;
    renderApp();
  });
  document.getElementById('btnCancelLiveTestSyllabus')?.addEventListener('click', () => {
    state.liveTestSyllabusModalOpen = false;
    renderApp();
  });
  document.getElementById('liveTestSyllabusBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      state.liveTestSyllabusModalOpen = false;
      renderApp();
    }
  });
  document.querySelectorAll<HTMLButtonElement>('[data-live-syl-read-sub]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const subId = btn.dataset.liveSylReadSub || state.countdownSubjectId || state.activeSubjectId || 'biology';
      const chId = Number(btn.dataset.liveSylReadCh || 1);
      state.liveTestSyllabusModalOpen = false;
      state.activeSubjectId = subId;
      state.activeChapterId = chId;
      state.activeScope = 'single';
      state.notesViewMode = 'reader';
      state.notesFullScreen = false;
      const loaded = await ensureSubjectLoaded(subId);
      const foundCh = loaded.chapters.find((c) => c.id === chId);
      if (foundCh) state.activeUnitId = foundCh.unitId;
      state.tab = 'notes';
      renderApp();
    });
  });
  const startLiveTestFromDash = () => {
    state.liveTestSyllabusModalOpen = false;
    const ev = state.communityState.activeLiveEvent;
    if (ev && ev.is_active) {
      void launchCommunityTestEvent({
        eventId: ev.id,
        title: ev.title,
        subjectId: ev.subject_id,
        chaptersCsv: ev.chapters_csv,
        pattern: ev.pattern,
        durationMinutes: ev.duration_minutes,
        isLiveMega: true,
      });
      return;
    }
    const subId = state.countdownSubjectId || state.activeSubjectId || 'biology';
    const subObj = state.subjectsIndex.find((s) => s.id === subId);
    const subLbl = subObj ? formatSubjectDisplayName(subObj) : subId.toUpperCase();
    const is100 = isHundredMarkSubject(subId);
    void launchCommunityTestEvent({
      eventId: `live-${subId}-${Date.now()}`,
      title: `${subLbl} Live Mock Test`,
      subjectId: subId,
      pattern: is100 ? '100m' : '70m',
      durationMinutes: 195,
      isLiveMega: true,
    });
  };
  document.getElementById('btnDashQuickLiveTest')?.addEventListener('click', startLiveTestFromDash);
  document.getElementById('btnStartLiveFromSyllabusModal')?.addEventListener('click', startLiveTestFromDash);
  document.getElementById('btnTestsStartLiveQuick')?.addEventListener('click', startLiveTestFromDash);
  document.getElementById('btnTestsJoinLiveNow')?.addEventListener('click', startLiveTestFromDash);
  document.getElementById('btnTestsJoinLiveRow')?.addEventListener('click', startLiveTestFromDash);

  document.getElementById('btnCbtOpenLeaderboard')?.addEventListener('click', () => {
    openLeaderboardModal(state.activeLiveEventId ? 'mega' : 'all', state.activeLiveEventId || '');
  });
  document.getElementById('btnTopBarLeaderboard')?.addEventListener('click', () => {
    openLeaderboardModal(state.activeLiveEventId ? 'mega' : 'all', state.activeLiveEventId || '');
  });
  document.getElementById('btnTopBarAdminConsole')?.addEventListener('click', () => {
    void openAdminDashboardModal();
  });
  document.getElementById('btnTopBarXp')?.addEventListener('click', () => {
    openModal('xp');
  });
  document.getElementById('btnCloseXpModal')?.addEventListener('click', () => {
    state.xpBreakdownModalOpen = false;
    renderApp();
  });
  document.getElementById('xpModalBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      state.xpBreakdownModalOpen = false;
      renderApp();
    }
  });
  document.getElementById('btnXpSyncNow')?.addEventListener('click', () => {
    void syncMyStudyXpWeb(true);
    triggerCompletionPop(ui('Study XP synced!', 'स्टडी XP सिंक हो गया!'));
    renderApp();
  });
  document.getElementById('btnXpOpenLeaderboard')?.addEventListener('click', () => {
    state.xpBreakdownModalOpen = false;
    openLeaderboardModal('all', '');
  });
  document.getElementById('btnCloseLeaderboardModal')?.addEventListener('click', () => {
    state.leaderboardModalOpen = false;
    renderApp();
  });
  document.getElementById('leaderboardModalBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      state.leaderboardModalOpen = false;
      renderApp();
    }
  });
  document.getElementById('btnRefreshLeaderboard')?.addEventListener('click', () => {
    void syncMyStudyXpWeb(true);
    requestLeaderboardRefresh();
    renderApp();
  });
  document.getElementById('btnSyncMyXpLeaderboard')?.addEventListener('click', () => {
    void syncMyStudyXpWeb(true);
    requestLeaderboardRefresh();
    triggerCompletionPop(ui('Study XP synced to leaderboard!', 'स्टडी XP लीडरबोर्ड में सिंक हो गया!'));
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-lb-scope]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sc = (btn.dataset.lbScope || 'all') as LeaderboardScope;
      state.leaderboardScope = sc;
      requestLeaderboardRefresh();
      renderApp();
    });
  });
  document.getElementById('selectLbDistrict')?.addEventListener('change', (e) => {
    state.leaderboardDistrict = (e.target as HTMLSelectElement).value || 'all';
    requestLeaderboardRefresh();
    renderApp();
  });
  document.getElementById('btnJoinLiveMegaTest')?.addEventListener('click', () => {
    const ev = state.communityState.activeLiveEvent;
    if (!ev) return;
    void launchCommunityTestEvent({
      eventId: ev.id,
      title: ev.title,
      subjectId: ev.subject_id,
      chaptersCsv: ev.chapters_csv,
      pattern: ev.pattern,
      durationMinutes: ev.duration_minutes,
      isLiveMega: true,
    });
  });
  document.getElementById('btnLiveMegaLeaderboard')?.addEventListener('click', () => {
    const ev = state.communityState.activeLiveEvent;
    openLeaderboardModal('mega', ev?.id || '');
  });
  document.getElementById('btnLivePopupJoin')?.addEventListener('click', () => {
    const ev = state.communityState.activeLiveEvent;
    if (!ev) return;
    void launchCommunityTestEvent({
      eventId: ev.id,
      title: ev.title,
      subjectId: ev.subject_id,
      chaptersCsv: ev.chapters_csv,
      pattern: ev.pattern,
      durationMinutes: ev.duration_minutes,
      isLiveMega: true,
    });
  });
  document.getElementById('btnLivePopupLater')?.addEventListener('click', () => {
    const ev = state.communityState.activeLiveEvent;
    dismissLiveTestPopup(ev?.id || '');
    renderApp();
  });
  document.getElementById('liveTestPopupBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      const ev = state.communityState.activeLiveEvent;
      dismissLiveTestPopup(ev?.id || '');
      renderApp();
    }
  });
  const handleCloseLiveEvent = async () => {
    state.livePopupOpen = false;
    await closeActiveLiveEventRemote();
    state.communityState = loadCachedCommunityState();
    triggerCompletionPop(ui('Live test closed.', 'लाइव टेस्ट बंद कर दिया गया।'));
    renderApp();
  };
  document.getElementById('btnLivePopupCloseEvent')?.addEventListener('click', () => {
    void handleCloseLiveEvent();
  });
  document.getElementById('btnEndLiveMegaBanner')?.addEventListener('click', () => {
    void handleCloseLiveEvent();
  });
  document.getElementById('btnReopenLivePopupBanner')?.addEventListener('click', () => {
    if (state.communityState.activeLiveEvent?.is_active) {
      state.livePopupOpen = true;
      renderApp();
    }
  });
  bindFirebaseCloudEvents();
  document.querySelectorAll<HTMLButtonElement>('[data-launch-modular-test]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.launchModularTest || '';
      const mod = (state.communityState.modularTests || []).find((m) => m.id === id);
      if (!mod) return;
      void launchCommunityTestEvent({
        eventId: mod.id,
        title: mod.title,
        subjectId: mod.subject_id,
        chaptersCsv: mod.chapters_csv,
        questionCount: mod.question_count,
        durationMinutes: mod.duration_minutes,
        isLiveMega: false,
      });
    });
  });
  document.getElementById('btnTrendStartFirstTest')?.addEventListener('click', () => {
    const subId = state.countdownSubjectId || state.activeSubjectId || 'biology';
    state.testHubSubjectId = subId;
    state.testHubPanel = 'practice';
    state.tab = 'tests';
    void launchLayeredTargetPractice(subId, []);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-weak-practice-sub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sid = btn.dataset.weakPracticeSub || 'biology';
      const cid = Number(btn.dataset.weakPracticeCh || 0);
      state.testHubSubjectId = sid;
      state.testHubPanel = 'practice';
      state.tab = 'tests';
      void launchLayeredTargetPractice(sid, cid > 0 ? [cid] : []);
    });
  });

  // Top-Right Streak Badge & Breakdown Modal
  document.getElementById('btnTopBarStreak')?.addEventListener('click', () => {
    openModal('streak');
  });
  document.getElementById('btnDashHeroStreak')?.addEventListener('click', () => {
    openModal('streak');
  });
  document.getElementById('btnCloseStreakModal')?.addEventListener('click', () => {
    state.streakModalOpen = false;
    renderApp();
  });
  document.getElementById('streakModalBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      state.streakModalOpen = false;
      renderApp();
    }
  });
  document.getElementById('btnStreakJumpTarget')?.addEventListener('click', () => {
    openModal('daily-goal');
  });

  // Dashboard 4-Method Interactive Analytics Tabs & Expandable Subject Units
  document.querySelectorAll<HTMLButtonElement>('[data-dash-analytics-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = btn.dataset.dashAnalyticsTab as 'mastery' | 'topics' | 'trend' | 'focus';
      if (t) {
        state.dashAnalyticsTab = t;
        renderApp();
      }
    });
  });
  document.querySelectorAll<HTMLElement>('[data-toggle-mastery-sub]').forEach((row) => {
    row.addEventListener('click', (e) => {
      if ((e.target as HTMLElement | null)?.closest('button, a, select')) return;
      const sid = row.dataset.toggleMasterySub || '';
      state.dashExpandedMasterySub = state.dashExpandedMasterySub === sid ? '' : sid;
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-dash-unit-study-sub]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const sid = btn.dataset.dashUnitStudySub || 'biology';
      const cid = Number(btn.dataset.dashUnitCh || 1);
      const uid = btn.dataset.dashUnitId || '';
      state.activeSubjectId = sid;
      state.activeChapterId = cid;
      state.activeScope = 'single';
      state.notesViewMode = 'reader';
      state.notesFullScreen = false;
      const loaded = await ensureSubjectLoaded(sid);
      const foundCh = loaded.chapters.find((c) => c.id === cid);
      if (uid) state.activeUnitId = uid;
      else if (foundCh) state.activeUnitId = foundCh.unitId;
      state.tab = 'notes';
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-dash-unit-quiz-sub]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const sid = btn.dataset.dashUnitQuizSub || 'biology';
      const chIds = (btn.dataset.dashUnitChs || '')
        .split(',')
        .map((x) => Number(x.trim()))
        .filter((n) => Number.isFinite(n) && n > 0);
      state.testHubSubjectId = sid;
      state.testHubPanel = 'practice';
      state.tab = 'tests';
      void launchLayeredTargetPractice(sid, chIds);
    });
  });

  // Hero Glowing Streak Pill & Subject Glass Tile Practice CTA
  document.getElementById('btnHeroStreakPill')?.addEventListener('click', () => {
    state.streakModalOpen = true;
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-dash-sub-practice]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sid = btn.dataset.dashSubPractice || 'biology';
      state.testHubSubjectId = sid;
      state.testHubPanel = 'practice';
      state.tab = 'tests';
      void launchLayeredTargetPractice(sid, []);
    });
  });

  // 3-Step First-Time Onboarding Wizard (Profile & Medium + Goal/Board/Class/Subjects + Daily Starter Target)
  document.getElementById('btnRelaunchOnboardingWizard')?.addEventListener('click', () => {
    state.settingsModalOpen = false;
    state.onboardingStep = 1;
    state.onboardingStepDir = 'next';
    state.onboardingDraft = {
      studentName: state.settings.studentName || '',
      studentDistrict: getLocalStudentDistrict(),
      studentAvatar: state.settings.studentAvatar || 'scholar',
      studyMedium: state.settings.studyMedium,
      activeLanguageSubject: (state.settings.activeLanguageSubject || 'hindi') as ActiveLanguageSubject,
      targetTrackId: state.settings.targetTrackId || state.activeTrackId,
      enabledSubjects: [...state.settings.enabledSubjects],
      themeMode: (state.settings.themeMode || 'abhyas-dark') as ThemeMode,
      dailyTargetGoal: state.settings.dailyTargetGoal || 10,
      cardsGoal: state.targetPlan.cardsGoal || 5,
      chaptersGoal: state.targetPlan.chaptersGoal || 1,
      goalCategory: normalizeProfileGoalCategory(state.settings.goalCategory),
      board: normalizeProfileBoard(state.settings.board || 'BSEB'),
      classLevel: state.settings.classLevel || '12',
      stream: normalizeProfileStream(state.settings.stream || inferStreamFromSubjects(state.settings.enabledSubjects)),
      targetBoardScore: state.settings.targetBoardScore || 90,
    };
    state.onboardingOpen = true;
    renderApp();
  });
  const obDistSelect = document.getElementById('selectOnboardingDistrict') as HTMLSelectElement | null;
  if (obDistSelect) {
    obDistSelect.addEventListener('change', () => {
      state.onboardingDraft.studentDistrict = obDistSelect.value || 'Patna';
    });
  }
  const obNameInput = document.getElementById('inputOnboardingName') as HTMLInputElement | null;
  if (obNameInput) {
    obNameInput.addEventListener('input', () => {
      state.onboardingDraft.studentName = obNameInput.value.slice(0, 48);
    });
  }
  document.querySelectorAll<HTMLButtonElement>('[data-ob-avatar]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const avId = btn.dataset.obAvatar || 'scholar';
      state.onboardingDraft.studentAvatar = avId;
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-ob-medium]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.onboardingDraft.studyMedium = btn.dataset.obMedium === 'en' ? 'en' : 'hi';
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-ob-track]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tid = btn.dataset.obTrack || '';
      if (!tid) return;
      state.onboardingDraft.targetTrackId = saveSelectedTrackId(tid);
      const trackMeta = getTrackMetaById(state.onboardingDraft.targetTrackId);
      state.onboardingDraft.enabledSubjects = [...trackMeta.recommendedSubjects];
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-ob-sub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sid = btn.dataset.obSub || '';
      if (!sid) return;
      const cur = new Set(state.onboardingDraft.enabledSubjects);
      if (cur.has(sid)) {
        if (cur.size > 1) cur.delete(sid);
      } else {
        cur.add(sid);
      }
      state.onboardingDraft.enabledSubjects = Array.from(cur);
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-ob-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tm = btn.dataset.obTheme as ThemeMode;
      if (tm) {
        state.onboardingDraft.themeMode = tm;
        applyDocumentTheme(tm, state.settings.accentColor, state.settings.uiScale);
        renderApp();
      }
    });
  });
  const syncObSliderPreview = () => {
    const isEnDraft = state.onboardingDraft.studyMedium === 'en';
    const qVal = Math.max(10, Math.min(60, state.onboardingDraft.dailyTargetGoal || 25));
    const cVal = Math.max(10, Math.min(40, state.onboardingDraft.cardsGoal || 5));
    const chVal = Math.max(1, Math.min(3, state.onboardingDraft.chaptersGoal || 1));
    const estMins = Math.round(qVal * 1.1 + cVal * 0.5 + chVal * 15);
    const tierLbl =
      qVal >= 50
        ? isEnDraft ? '🏆 Rank-1 Sprint' : '🏆 रैंक-1 स्प्रिंट'
        : qVal >= 35
          ? isEnDraft ? '🔥 Topper 90%+' : '🔥 टॉपर 90%+'
          : qVal >= 20
            ? isEnDraft ? '🎯 Board 85%+' : '🎯 बोर्ड 85%+'
            : isEnDraft ? '⚡ Steady Starter' : '⚡ संतुलित शुरुआत';
    const elQ = document.getElementById('obValQuestions');
    const elC = document.getElementById('obValCards');
    const elCh = document.getElementById('obValChapters');
    const elTier = document.getElementById('obTierLabel');
    const elEst = document.getElementById('obEstTime');
    if (elQ) elQ.textContent = `${qVal} Qs`;
    if (elC) elC.textContent = `${cVal} ${isEnDraft ? 'cards' : 'कार्ड'}`;
    if (elCh) elCh.textContent = `${chVal} Ch`;
    if (elTier) elTier.textContent = tierLbl;
    if (elEst) elEst.textContent = `⏱ ~${estMins} ${isEnDraft ? 'min / day' : 'मिनट / दिन'}`;
  };
  const slQ = document.getElementById('sliderObQuestions') as HTMLInputElement | null;
  if (slQ) {
    slQ.addEventListener('input', () => {
      state.onboardingDraft.dailyTargetGoal = Number(slQ.value || 25);
      syncObSliderPreview();
    });
  }
  const slC = document.getElementById('sliderObCards') as HTMLInputElement | null;
  if (slC) {
    slC.addEventListener('input', () => {
      state.onboardingDraft.cardsGoal = Number(slC.value || 5);
      syncObSliderPreview();
    });
  }
  const slCh = document.getElementById('sliderObChapters') as HTMLInputElement | null;
  if (slCh) {
    slCh.addEventListener('input', () => {
      state.onboardingDraft.chaptersGoal = Number(slCh.value || 1);
      syncObSliderPreview();
    });
  }

  document.getElementById('btnOnboardingPrev')?.addEventListener('click', () => {
    if (state.onboardingStep > 1) {
      state.onboardingStepDir = 'prev';
      state.onboardingStep = (state.onboardingStep - 1) as 1 | 2 | 3;
      renderApp();
    }
  });
  document.getElementById('btnOnboardingNext')?.addEventListener('click', () => {
    if (state.onboardingStep < 3) {
      state.onboardingStepDir = 'next';
      state.onboardingStep = (state.onboardingStep + 1) as 1 | 2 | 3;
      renderApp();
    }
  });
  document.getElementById('btnOnboardingSkip')?.addEventListener('click', () => {
    markOnboardingDone();
    state.onboardingOpen = false;
    renderApp();
    void runSilentPostSetupOtaSync();
  });
  const finishOnboardingSetup = () => {
    const d = state.onboardingDraft;
    const cleanName = d.studentName.trim().slice(0, 48) || 'Student';
    const normCls = normalizeProfileClassLevel(d.classLevel);
    const normBrd = normalizeProfileBoard(d.board);
    const normGoal = normalizeProfileGoalCategory(d.goalCategory);
    const normStream = normalizeProfileStream(d.stream);
    const langSub: ActiveLanguageSubject = d.activeLanguageSubject === 'urdu' ? 'urdu' : 'hindi';
    state.settings.classLevel = normCls;
    state.settings.board = normBrd;
    state.settings.board11 = normBrd === 'BSEB' ? 'BSEB' : 'CBSE';
    state.settings.board12 = normBrd === 'CBSE' ? 'CBSE' : 'BSEB';
    state.settings.goalCategory = normGoal;
    state.settings.stream = normStream;
    state.settings.targetTrackId = d.targetTrackId || state.activeTrackId;
    const mappedSubjects = resolveSubjectsForStream({
      classLevel: normCls,
      board: normBrd,
      stream: normStream,
      activeLanguage: langSub,
      customSubjects: d.enabledSubjects,
    });
    const enabled = sanitizeEnabledSubjects(mappedSubjects, langSub, normCls, state.settings.board11);
    state.activeTrackId = saveSelectedTrackId(state.settings.targetTrackId);
    state.settings.studentName = cleanName;
    state.settings.studentAvatar = d.studentAvatar || 'scholar';
    state.settings.studyMedium = d.studyMedium;
    state.settings.activeLanguageSubject = langSub;
    state.settings.enabledSubjects = enabled;
    state.settings.targetBoardScore = d.targetBoardScore || 90;
    state.settings.themeMode =
      d.themeMode && d.themeMode !== 'system'
        ? d.themeMode
        : state.settings.themeMode && state.settings.themeMode !== 'system'
          ? state.settings.themeMode
          : 'abhyas-dark';
    state.settings.dailyTargetGoal = d.dailyTargetGoal;
    state.targetDailyGoal = d.dailyTargetGoal;
    try {
      localStorage.setItem(
        'abhyasos.onboardingBoardClass.v1',
        JSON.stringify({
          goalCategory: normGoal,
          board: normBrd,
          classLevel: normCls,
          stream: normStream,
          targetTrackId: state.activeTrackId,
        }),
      );
    } catch {
      // storage unavailable — track selection still saved above
    }
    const snappedQ = (d.dailyTargetGoal >= 50 ? 60 : d.dailyTargetGoal >= 33 ? 40 : d.dailyTargetGoal >= 20 ? 25 : d.dailyTargetGoal >= 12 ? 15 : 10) as 10 | 15 | 25 | 40 | 60;
    const snappedCards = (d.cardsGoal >= 25 ? 30 : d.cardsGoal >= 12 ? 20 : d.cardsGoal >= 7 ? 10 : 5) as 5 | 10 | 20 | 30;
    const snappedCh = Math.max(1, Math.min(3, d.chaptersGoal || 1)) as 1 | 2 | 3;
    state.targetPlan = {
      ...state.targetPlan,
      chaptersGoal: snappedCh,
      cardsGoal: snappedCards,
      questionsGoal: snappedQ,
      pacePreset: snappedQ >= 40 ? 'topper' : snappedQ <= 15 ? 'sprint' : 'standard',
    };
    saveDailyTargetPlan(state.targetPlan);
    if (!isSubjectEnabled(state.activeSubjectId)) {
      const firstVisible = getVisibleSubjects()[0]?.id;
      state.activeSubjectId = firstVisible || enabled[0] || 'physics';
      state.qrSubjectId = state.activeSubjectId;
      state.boardSubId = state.activeSubjectId;
    }
    saveSettings(state.settings);
    saveStudentIdentity(cleanName, d.studentDistrict || getLocalStudentDistrict());
    try {
      const bridge = getNativeBridge();
      bridge?.setStudentName?.(cleanName);
      bridge?.applyOnboardingWizardJson?.(
        JSON.stringify({
          studentName: cleanName,
          studentDistrict: d.studentDistrict || getLocalStudentDistrict(),
          studentAvatar: state.settings.studentAvatar,
          studyMedium: state.settings.studyMedium,
          activeLanguageSubject: langSub,
          goalCategory: normGoal,
          board: normBrd,
          classLevel: normCls,
          stream: normStream,
          targetTrackId: state.activeTrackId,
          targetBoardScore: state.settings.targetBoardScore,
          dailyTargetGoal: state.settings.dailyTargetGoal,
          enabledSubjects: enabled,
        }),
      );
    } catch {
      // ignore bridge error
    }
    applyDocumentTheme(state.settings.themeMode, state.settings.accentColor, state.settings.uiScale);
    markOnboardingDone();
    state.onboardingOpen = false;
    if (isNoticeAutofetchActive()) {
      void loadOfficialNotices(false);
    } else {
      state.notices = [];
      noticeSyncManager.stopBackgroundPolling();
    }
    triggerCompletionPop(ui(`Welcome to AbhyasOS, ${cleanName}!`, `AbhyasOS में स्वागत है, ${cleanName}!`));
    renderApp();
    void runSilentPostSetupOtaSync();
  };
  document.getElementById('btnOnboardingFinish')?.addEventListener('click', finishOnboardingSetup);
  document.querySelectorAll<HTMLButtonElement>('[data-ob-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const lang: ActiveLanguageSubject = btn.dataset.obLang === 'urdu' ? 'urdu' : 'hindi';
      state.onboardingDraft.activeLanguageSubject = lang;
      state.onboardingDraft.enabledSubjects = resolveSubjectsForStream({
        classLevel: state.onboardingDraft.classLevel,
        board: state.onboardingDraft.board,
        stream: normalizeProfileStream(state.onboardingDraft.stream),
        activeLanguage: lang,
        customSubjects: state.onboardingDraft.enabledSubjects,
      });
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-ob-score]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sc = Number(btn.dataset.obScore || 90);
      if ([75, 85, 90, 95].includes(sc)) {
        state.onboardingDraft.targetBoardScore = sc;
        renderApp();
      }
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-ob-goal-category]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const category = normalizeProfileGoalCategory(btn.dataset.obGoalCategory);
      state.onboardingDraft.goalCategory = category;
      state.onboardingDraft.targetTrackId = pickDefaultTrackForProfile(
        category,
        normalizeProfileBoard(state.onboardingDraft.board),
        normalizeProfileClassLevel(state.onboardingDraft.classLevel),
      );
      renderApp();
    });
  });
  document.getElementById('selObBoard')?.addEventListener('change', (ev) => {
    const nextBoard = normalizeProfileBoard((ev.currentTarget as HTMLSelectElement).value);
    state.onboardingDraft.board = nextBoard;
    state.onboardingDraft.enabledSubjects = resolveSubjectsForStream({
      classLevel: state.onboardingDraft.classLevel,
      board: nextBoard,
      stream: normalizeProfileStream(state.onboardingDraft.stream),
      activeLanguage: state.onboardingDraft.activeLanguageSubject,
      customSubjects: state.onboardingDraft.enabledSubjects,
    });
    if (state.onboardingDraft.goalCategory === 'board') {
      state.onboardingDraft.targetTrackId = pickDefaultTrackForProfile(
        'board',
        nextBoard,
        normalizeProfileClassLevel(state.onboardingDraft.classLevel),
      );
    }
    renderApp();
  });
  document.getElementById('selObClass')?.addEventListener('change', (ev) => {
    const nextClass = normalizeProfileClassLevel((ev.currentTarget as HTMLSelectElement).value);
    state.onboardingDraft.classLevel = nextClass;
    state.onboardingDraft.enabledSubjects = resolveSubjectsForStream({
      classLevel: nextClass,
      board: state.onboardingDraft.board,
      stream: 'custom',
      activeLanguage: state.onboardingDraft.activeLanguageSubject,
      customSubjects: state.onboardingDraft.enabledSubjects,
    });
    renderApp();
  });
  document.getElementById('selObStream')?.addEventListener('change', (ev) => {
    const st = normalizeProfileStream((ev.currentTarget as HTMLSelectElement).value);
    state.onboardingDraft.stream = st;
    state.onboardingDraft.enabledSubjects = resolveSubjectsForStream({
      classLevel: state.onboardingDraft.classLevel,
      board: state.onboardingDraft.board,
      stream: st,
      activeLanguage: state.onboardingDraft.activeLanguageSubject,
      customSubjects: state.onboardingDraft.enabledSubjects,
    });
    renderApp();
  });
  document.getElementById('selObTrack')?.addEventListener('change', (ev) => {
    state.onboardingDraft.targetTrackId = (ev.currentTarget as HTMLSelectElement).value || 'bseb_science';
    renderApp();
  });
  document.getElementById('btnOnboardingAiSkipFinish')?.addEventListener('click', finishOnboardingSetup);
}
