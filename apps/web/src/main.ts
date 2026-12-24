import { updateCountdownDom } from '@shared/utils/countdownShared';
import type { NoticesPageDeps } from './ui/noticesPage';
import type { NotesTabDeps } from './ui/notesTab';
import type { RevisionTabDeps } from './ui/revisionTab';
import type { TestsTabDeps } from './ui/testsTab';
import type { CbtExamDeps } from './ui/cbtExam';
import type { PrintExportsDeps } from './ui/printExports';
import type { SettingsModalsDeps } from './ui/settingsModals';
import type { StudentProfileModalsDeps } from './ui/studentProfileModals';
import type { RoleFrontPageDeps } from './ui/roleFrontPage';
import type { BottomSheetPickerDeps } from './ui/bottomSheetPicker';
import type { HistoryAnalyticsModalDeps } from './ui/historyAnalyticsModal';
import type { StudyToolModalsDeps } from './ui/studyToolModals';
import type { CommunityAndStatsModalsDeps } from './ui/communityAndStatsModals';
import type { TopicRecallGateDeps } from './ui/topicRecallGate';
import type { NotesContentBuildersDeps } from './ui/notesContentBuilders';
import * as focusTrackerMod from './ui/focusTracker';
import * as chapterQuizMod from './ui/chapterQuiz';
import * as speechPodcastMod from './ui/speechPodcast';
import * as revisionBuildersMod from './ui/revisionBuilders';
import type { QrFlashcard } from './ui/revisionBuilders';
import * as nativeBridgeMod from './services/nativeBridge';
import type { NativeAndroidBridge } from './services/nativeBridge';
import * as vaultAndAuthSyncMod from './services/vaultAndAuthSync';
import * as dashboardTabMod from './ui/dashboardTab';
import * as cbtVoiceMod from './ui/cbtVoice';
import * as examLockShieldMod from './ui/examLockShield';
import * as cbtSessionBuilderMod from './ui/cbtSessionBuilder';
import * as cbtGradingMod from './ui/cbtGrading';
import * as shellModalsMod from './ui/shellModals';
import * as onboardingWizardModalMod from './ui/onboardingWizardModal';
import * as authGateMod from './ui/authGate';
import * as firebaseCloudEventsMod from './ui/firebaseCloudEvents';
import { bindShellAndNavEvents } from './ui/events/bindShellAndNavEvents';
import { bindProfileAndSettingsEvents } from './ui/events/bindProfileAndSettingsEvents';
import { bindNotesAndToolsEvents } from './ui/events/bindNotesAndToolsEvents';
import { bindRevisionEvents } from './ui/events/bindRevisionEvents';
import { bindTestsAndCbtEvents } from './ui/events/bindTestsAndCbtEvents';
import {
  buildTopicRecallQuestions,
  type ChapterTopicSection,
} from './ui/topicRecallHelpers';
import {
  type CbtTileStatus,
  computeEntryCapStats,
  countAnswerWords,
  ensureCbtSessionMetaPure,
  formatDurationShort,
  formatHalfMark,
  formatHistoryTimestampPure,
  formatTimer,
  getCbtSectionAttemptedCountPure,
  getCbtSectionCap,
  getCbtSectionCountsPure,
  getCbtSectionTotal,
  getCbtTileStatusPure,
  getScoreTierMetaPure,
  isCbtQuestionAnsweredPure,
  isLiveHistoryEntry,
} from './ui/cbtHelpers';
import {
  GITHUB_RELEASES_WEB_URL,
  fetchLatestGithubRelease,
  triggerBrowserApkDownload,
} from './services/appDownloadService';
import {
  syncThemeWithNativeAndroid,
  applyDocumentTheme,
  applyCbtExamThemeInPlace as applyCbtExamThemeInPlaceCore,
} from './ui/themeManager';
import {
  type TopBarSheetId,
  type OverlayAccessDeps,
  hideViewAsMenu,
  closeAllOverlays as closeAllOverlaysCore,
  openExclusiveOverlay as openExclusiveOverlayCore,
  closeActiveOverlay as closeActiveOverlayCore,
  syncOverlayScrollLockAndFocus as syncOverlayScrollLockAndFocusCore,
  bindBackdropClose,
  renderModalHeadHtml as renderModalHeadHtmlCore,
  renderBottomSheetShellHtml as renderBottomSheetShellHtmlCore,
  renderEmptyStateHtml,
  openModal as openModalCore,
  getRealPrivilegedRole as getRealPrivilegedRoleCore,
  readViewAsPerspectiveId,
  applyViewAsPerspective as applyViewAsPerspectiveCore,
  rehydrateViewAsRoleFromStorage as rehydrateViewAsRoleFromStorageCore,
  renderViewAsPillHtml as renderViewAsPillHtmlCore,
  startOwnUninstallLockListener as startOwnUninstallLockListenerCore,
  startAdminUninstallQueueListener as startAdminUninstallQueueListenerCore,
  renderUninstallReleasePopupHtml as renderUninstallReleasePopupHtmlCore,
  bootstrapPublicAppConfigOnce as bootstrapPublicAppConfigOnceCore,
  startAuthSettingsListener as startAuthSettingsListenerCore,
  startCustomRolesListener as startCustomRolesListenerCore,
  getActiveStudentProfileScope as getActiveStudentProfileScopeCore,
  isFeatureActive as isFeatureActiveCore,
  getAllowedThemesResolution as getAllowedThemesResolutionCore,
  enforceAllowedThemeIfNeeded as enforceAllowedThemeIfNeededCore,
  isNoticeAutofetchActive as isNoticeAutofetchActiveCore,
  renderFeatureRestrictedCardHtml as renderFeatureRestrictedCardHtmlCore,
  startFeatureControlsListener as startFeatureControlsListenerCore,
  startUpdateRouterListener as startUpdateRouterListenerCore,
  stopAuthenticatedCloudListeners,
  renderOemStoreUpdateButtonHtml as renderOemStoreUpdateButtonHtmlCore,
  openStudentProfileModal as openStudentProfileModalCore,
} from './ui/overlayAndAccessController';
import {
  type BottomSheetControllerDeps,
  openBottomSheet as openBottomSheetCore,
  openNotesHierarchySheet as openNotesHierarchySheetCore,
  openQrHierarchySheet as openQrHierarchySheetCore,
  openTestsHierarchySheet as openTestsHierarchySheetCore,
  applyBottomSheetSingleChoice as applyBottomSheetSingleChoiceCore,
} from './ui/bottomSheetController';
import { createInitialAppState } from './state/initialState';
import {
  ATTEMPT_HISTORY_KEY,
  ANALYTICS_KEY,
  PREFS_KEY,
  EYE_SHIELD_KEY,
  BOOKMARKS_KEY,
  COMPLETED_CHAPTERS_KEY,
  ACTIVE_DATES_KEY,
  SEEN_NOTICES_KEY,
  DL_EBOOKS_KEY,
  SEEN_HISTORY_KEY,
  SAVED_QUESTIONS_KEY,
  CUSTOM_FLASHCARDS_KEY,
  PRINT_PREFS_KEY,
  DAILY_TARGET_PLAN_KEY,
  loadAttempts,
  recordAttempts,
  getWeakestChapterGroups,
  loadExamDates,
  loadSystemLiveEventsArchive,
  recordSystemLiveEventArchive,
  loadSeenHistory,
  saveSeenHistory,
  getTodayIsoLocal,
  loadActiveStudyDates,
  persistActiveStudyDates,
  loadSeenNoticeIds,
  saveSeenNoticeIds,
  loadDownloadedEbooks,
  saveDownloadedEbooks,
  loadSavedQuestions,
  saveSavedQuestions,
  questionBookmarkKey,
  loadBookmarks,
  persistBookmarksToStorage,
  chapterCompletionKey,
  loadCompletedChapters,
  persistCompletedChaptersToStorage,
  containsUrduScript,
  loadCustomSnapFlashcards,
  saveCustomSnapFlashcards,
  sanitizeEnabledSubjects,
  loadSettings,
  saveSettings,
  isEyeShieldOn,
  applyEyeShield,
  loadDailyTargetPlan,
  saveDailyTargetPlan,
  loadSavedPrintState,
  savePrintState,
  defaultAnalytics,
  loadAnalytics,
  persistAnalyticsToStorage,
} from './services/localStorageService';
import {
  type FirebaseCloudControllerDeps,
  computeDualProgressSummary as computeDualProgressSummaryCore,
  buildCurrentVaultPushPayload as buildCurrentVaultPushPayloadCore,
  queueFirebaseVaultSync as queueFirebaseVaultSyncCore,
  absorbRemoteVaultSnapshotIntoAppState as absorbRemoteVaultSnapshotIntoAppStateCore,
  mountStudentVaultForProfile as mountStudentVaultForProfileCore,
  buildFirebaseUiCtx as buildFirebaseUiCtxCore,
  handleGoogleMasterSignIn as handleGoogleMasterSignInCore,
  clearUserLocalDataOnSignOut as clearUserLocalDataOnSignOutCore,
  handleGoogleMasterSignOut as handleGoogleMasterSignOutCore,
  cancelBackgroundContentPrefetch,
  scheduleBackgroundContentPrefetch as scheduleBackgroundContentPrefetchCore,
  schedulePostAuthDeferredWarmup as schedulePostAuthDeferredWarmupCore,
  startMasterFirebaseAuthListener as startMasterFirebaseAuthListenerCore,
  openTopperLoungeModal as openTopperLoungeModalCore,
  refreshTopperLeaderboard as refreshTopperLeaderboardCore,
  openMentorHubModal as openMentorHubModalCore,
  refreshMentorDistrictRoster as refreshMentorDistrictRosterCore,
  closeVaultInspectorCleanly as closeVaultInspectorCleanlyCore,
  loadAdminCrashReports as loadAdminCrashReportsCore,
  loadAdminAuditLogs as loadAdminAuditLogsCore,
  loadAdminDeletionRequests as loadAdminDeletionRequestsCore,
  loadAdminTeamRooms as loadAdminTeamRoomsCore,
  openAdminDashboardModal as openAdminDashboardModalCore,
  loadAdminUsersPageAt as loadAdminUsersPageAtCore,
} from './services/firebaseCloudController';
import {
  type PracticeLaunchersDeps,
  retryWrongQuestionsFromHistory as retryWrongQuestionsFromHistoryCore,
  practiceWeakChaptersFromAnalytics as practiceWeakChaptersFromAnalyticsCore,
  launchCommunityTestEvent as launchCommunityTestEventCore,
  formatLiveWindowRemaining as formatLiveWindowRemainingCore,
  launchLayeredTargetPractice as launchLayeredTargetPracticeCore,
} from './ui/practiceLaunchers';
import {
  type ReaderAndChartHelpersDeps,
  mountDashboardD3Charts as mountDashboardD3ChartsCore,
  clearWebChapterSearchMarks,
  applyWebChapterSearch as applyWebChapterSearchCore,
  triggerDirectNotesPdfDownload as triggerDirectNotesPdfDownloadCore,
  triggerShareNotesPdf as triggerShareNotesPdfCore,
  triggerPrintExport as triggerPrintExportCore,
} from './ui/readerAndChartHelpers';
import {
  type CommunityControllerDeps,
  computeWebStudyXp as computeWebStudyXpCore,
  syncMyStudyXpWeb as syncMyStudyXpWebCore,
  dismissLiveTestPopup as dismissLiveTestPopupCore,
  maybeTriggerLiveTestPopup as maybeTriggerLiveTestPopupCore,
  requestLeaderboardRefresh as requestLeaderboardRefreshCore,
  isAnyModalOrInteractiveOverlayOpen as isAnyModalOrInteractiveOverlayOpenCore,
  requestCommunityStateRefresh as requestCommunityStateRefreshCore,
  openLeaderboardModal as openLeaderboardModalCore,
} from './services/communityController';
import {
  resolveActiveExamYear,
  getExamTimetableForSession,
  type BsebOfficialNotice,
  type OfficialEbooksCatalog,
  syncStreakFreezeShield,
  type StreakFreezeSyncResult,
  type SubjectiveRubricResult,
} from '@shared/data/examCalendarData';
import {
  noticeSyncManager,
  normalizeNoticeCategory,
  filterNoticesForStudentProfile,
  type NoticeCategoryFilter,
} from '@shared/data/noticeSyncManager';
import {
  isOfficialNoticeAutofetchEligible,
} from '@shared/utils/profileBuilderShared';
import type { FeatureGrantMap } from '@shared/utils/featureEntitlementsShared';
import {
  renderInfoPagesModalHtml,
  type InfoPageId,
} from '@shared/utils/courseAndInfoShared';
import {
  loadLocalLeaderboardConfig,
  listenLeaderboardConfig,
  type LeaderboardDisplayConfig,
} from './services/leaderboardConfigService';
import {
  readCachedFeatureControls,
  type AppFeatureId,
  type FeatureControlsConfig,
} from './services/featureControlService';
import type { AdminQuestionType, CompactSubjectSummary, SyncedAdminQuestion } from './services/adminQuestionSyncService';
import {
  getOrCreateLocalDeviceUuid,
  getLocalStudentDistrict,
  loadCachedCommunityState,
  onCommunitySyncEvent,
  type LeaderboardScope,
  type LeaderboardSnapshot,
  type LiveCommunityState,
  type StudyXpBreakdown,
} from '@shared/data/communitySync';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  createExamRoom,
  fetchExamRoom,
  updateExamRoom,
  submitExamRoomResult,
  type DataDeletionRequestDoc,
  type MasterUserProfile,
  type UserRole,
} from './services/masterFirebase';
import {
  disconnectStudentVault,
  getActiveStudentVaultSnapshot,
  type StudentVaultSnapshot,
} from './services/studentVaultService';
import {
  fetchEdgeContentJson,
  getContentCdnConfigSync,
  subscribeContentCdnConfig,
  type ContentCdnConfig,
} from '@content-client/cloudflareContentService';
import type {
  TopperShowcaseEntry,
  TopperStrategyNote,
  MentorDistrictStudent,
} from './services/topperService';
import type { InspectedStudentVaultData } from './services/adminInspectorService';
import {
  installGlobalCrashCapture,
  clearPendingNativeCrashOnDevice,
  type CapturedCrashDraft,
  type CrashReportRecord,
} from './services/crashReporterService';
import {
  renderViewAsRoleBannerHtml,
  type FirebaseUiContext,
} from './ui/firebaseCloudPanels';
import type { JeeOfficialFeed, AttemptRecord, DualProgressSummary, TeamTransport, QuestionReport, QuestionReportStatus, TeamRoom, WeakChapterGroup, ExamDateKey, ExamPackBindCallbacks } from '@shared/utils/examPackUiShared';

let firebaseCloudModalsCache: typeof import('./ui/firebaseCloudModals') | null = null;
async function ensureFirebaseCloudModals(): Promise<typeof import('./ui/firebaseCloudModals')> {
  if (!firebaseCloudModalsCache) {
    firebaseCloudModalsCache = await import('./ui/firebaseCloudModals');
  }
  return firebaseCloudModalsCache;
}

// Exam-pack UI (exam cards, team-test hub, dual dashboard, question-report
// modal) is a heavy shared module (~1.08 MB raw / ~187 KB gzip) that no boot
// path needs synchronously. It loads on first demand and the shell re-renders
// once it arrives, mirroring the notesTab / noticesPage lazy pattern.
let examPackUiModule: typeof import('@shared/utils/examPackUiShared') | null = null;
let examPackUiLoading: Promise<typeof import('@shared/utils/examPackUiShared')> | null = null;
function ensureExamPackUiLoaded(): Promise<typeof import('@shared/utils/examPackUiShared')> {
  if (examPackUiModule) return Promise.resolve(examPackUiModule);
  if (!examPackUiLoading) {
    examPackUiLoading = import('@shared/utils/examPackUiShared')
      .then((mod) => {
        examPackUiModule = mod;
        bindExamPackDocEvents();
        return mod;
      })
      .finally(() => {
        examPackUiLoading = null;
        // Only re-render on success; a failed import retries on the next render
        // instead of looping render → import-fail → render forever.
        if (examPackUiModule) renderApp();
      });
  }
  return examPackUiLoading;
}
// Sync accessor for the synchronous HTML builders: returns the cached module
// (null until loaded) and kicks off the lazy load on first need, so loading
// placeholders resolve on the next render. The load is async and happens after
// first paint; the auth gate never renders these sections, so it never fetches
// the chunk.
function getExamPackUiModule(): typeof import('@shared/utils/examPackUiShared') | null {
  if (!examPackUiModule) void ensureExamPackUiLoaded().catch(() => undefined);
  return examPackUiModule;
}
function renderExamPackUiLoadingHtml(): string {
  return `<div class="portal-wrap"><div class="panel-card">⏳ ${ui('Loading exam-pack UI…', 'एक्ज़ाम-पैक UI लोड हो रहा है…')}</div></div>`;
}
// bindExamPackEvents(document, …) binds delegated listeners on the document
// root; it needs the lazily imported module. Register the callbacks and bind
// as soon as the module arrives (never kick off the chunk load here).
let examPackDocBindCallbacks: ExamPackBindCallbacks | null = null;
let examPackDocBindCallbacksBound = false;
function bindExamPackDocEvents(): void {
  if (examPackDocBindCallbacksBound || !examPackDocBindCallbacks || !examPackUiModule) return;
  examPackUiModule.bindExamPackEvents(document, examPackDocBindCallbacks);
  examPackDocBindCallbacksBound = true;
}
function requestExamPackDocBind(callbacks: ExamPackBindCallbacks): void {
  examPackDocBindCallbacks = callbacks;
  bindExamPackDocEvents();
}

// Storage helpers live in ./services/localStorageService.ts
import {
  renderAbhyasOsLogoHtml,
  loadSelectedTrackId,
} from './ui/abhyasBrand';
import {
  isSpacedCardDue,
  getLocalDateKey,
  type DiagramLabMode,
} from '@shared/data/examMasteryTools';
import { QUICK_REV_KEY, loadQuickRevState, saveQuickRevState, stopQrSprintTimer } from './ui/revisionPage';
import { CBT_EXAM_THEME_KEY, loadCbtExamTheme } from './ui/cbtPage';
import {
  isOnboardingDone,
  IN_PROGRESS_NOTES_KEY,
  IN_PROGRESS_REV_KEY,
  loadInProgressNotes,
  saveInProgressNotes,
  loadInProgressRevision,
} from './ui/settingsPage';
import type {
  TopicTaxonomyMap,
} from '@shared/data/topicTaxonomyTools';
import {
  captureHorizontalScrolls,
  restoreHorizontalScrolls,
} from '@shared/utils/revisionUiShared';
import type {
  SubjectSummary,
  McqItem,
  PracticeExtraSubjectBank,
  PracticeCategory,
  DifficultyMode,
  PracticeMode,
  StudyMedium,
  ActiveLanguageSubject,
  RapidSprintSession,
  PracticeCatalogItem,
  SubjectiveItem,
  ChapterModel,
  SubjectFull,
  ModelPaper,
  ActiveTestSession,
  TestHistoryEntry,
  LiveSystemEventArchiveItem,
  ExamEnvironmentStatus,
  AnalyticsState,
  PrintState,
  ActiveTab,
  ExportScope,
  ThemeMode,
  QrMode,
  SubTopicRouteMeta,
  ChapterQuizSession,
  ChapterQuizScoreRecord,
  FocusTrackerStore,
  NotesViewMode,
  BottomSheetOption,
  BottomSheetState,
  MatchRoundState,
  WebReleaseInfo,
  AppVersionInfo,
  SavedQuestionBookmark,
  ChapterBookmark,
  StoredSettings,
  CustomSnapFlashcard,
  DailyTargetPlan,
  InProgressNoteEntry,
  InProgressRevisionEntry,
} from '@shared/types/appTypes';
import { computeDashboardStats } from './ui/dashboardPage';
import {
  esc,
  escMath,
  sanitizeHttpUrl,
} from '@shared/utils/mathSanitizer';
import {
  ALL_SUBJECT_IDS,
  DEFAULT_ENABLED_SUBJECTS,
  subjectClassLevelOf,
  classSubjectSuffix,
  normalizeClassLevel,
  isUrduSubjectId,
  isSubjectEnabledForScope,
} from '@shared/utils/subjectScopeShared';
import {
  classifyMcqLayer,
  baseSubjectIdOf,
  isHundredMarkSubject,
  getBoardBlueprint,
  supportsMediumToggle,
  hashStr,
  seededShuffle,
  normalizeSubjectsIndex,
} from '@shared/utils/bsebBlueprint';
import {
  THEME_PRESETS,
  normalizeThemeMode,
  resolveEffectiveThemeId,
  getThemePresetMeta,
} from '@shared/utils/themeRegistry';
import {
  renderCookieConsentBannerHtml as renderCookieConsentBannerHtmlUi,
} from './ui/cookieConsentBanner';
import {
  renderSubjectIndicatorBadgeHtml,
} from './ui/studentAvatars';

// Anti-repetition, live system archive, and storage helpers live in localStorageService.ts

function recordSeenItem(scopeKey: string, itemId: string): void {
  if (!itemId) return;
  const fullKey = `${scopeKey}::${itemId}`;
  state.seenHistory[fullKey] = Date.now();
  saveSeenHistory(state.seenHistory);
}

function recordSeenBatch(scopeKey: string, itemIds: string[]): void {
  if (!itemIds.length) return;
  const now = Date.now();
  itemIds.forEach((id, idx) => {
    if (id) state.seenHistory[`${scopeKey}::${id}`] = now + idx;
  });
  saveSeenHistory(state.seenHistory);
}

function getSeenTimestamp(scopeKey: string, itemId: string): number {
  return Number(state.seenHistory[`${scopeKey}::${itemId}`] || 0);
}

function sortByAntiRepetition<T>(
  items: T[],
  scopeKey: string,
  getId: (_item: T) => string,
  shuffleSeed = 0,
): { ordered: T[]; unseenCount: number } {
  const unseen: T[] = [];
  const seen: Array<{ item: T; ts: number }> = [];
  items.forEach((item) => {
    const ts = getSeenTimestamp(scopeKey, getId(item));
    if (ts === 0) unseen.push(item);
    else seen.push({ item, ts });
  });
  const orderedUnseen = shuffleSeed > 0 ? seededShuffle(unseen, shuffleSeed) : unseen;
  // Oldest seen first so items never repeat back-to-back
  seen.sort((a, b) => a.ts - b.ts);
  return {
    ordered: [...orderedUnseen, ...seen.map((s) => s.item)],
    unseenCount: unseen.length,
  };
}

function resetSeenHistoryForScope(scopePrefix: string): void {
  Object.keys(state.seenHistory).forEach((k) => {
    if (k.startsWith(scopePrefix)) delete state.seenHistory[k];
  });
  saveSeenHistory(state.seenHistory);
}

function recordTodayStudyActivity(): void {
  const today = getTodayIsoLocal();
  if (!state.activeStudyDates.includes(today)) {
    state.activeStudyDates.push(today);
    state.activeStudyDates = state.activeStudyDates.slice(-45);
  }
  persistActiveStudyDates(state.activeStudyDates);
}

function saveBookmarks(list: ChapterBookmark[]): void {
  persistBookmarksToStorage(list);
  queueFirebaseVaultSync();
}

function saveCompletedChapters(map: Record<string, number>): void {
  persistCompletedChaptersToStorage(map);
  queueFirebaseVaultSync();
}

function isChapterCompleted(subjectId: string, chapterId: number): boolean {
  return Boolean(state.completedChapters[chapterCompletionKey(subjectId, chapterId)]);
}

function setChapterCompleted(subjectId: string, chapterId: number, done: boolean): boolean {
  const already = isChapterCompleted(subjectId, chapterId);
  if (already === done) return already;
  return toggleChapterCompleted(subjectId, chapterId);
}

function toggleChapterCompleted(subjectId: string, chapterId: number): boolean {
  const key = chapterCompletionKey(subjectId, chapterId);
  const next = { ...state.completedChapters };
  let completed = false;
  if (next[key]) {
    delete next[key];
    completed = false;
  } else {
    next[key] = Date.now();
    completed = true;
    const todayKey = getLocalDateKey();
    if (!state.quickRev.dailyProgress || state.quickRev.dailyProgress.date !== todayKey) {
      state.quickRev.dailyProgress = { date: todayKey, chaptersDone: [], cardsReviewed: 0, testsDone: 0 };
    }
    if (!state.quickRev.dailyProgress.chaptersDone.includes(key)) {
      state.quickRev.dailyProgress.chaptersDone.push(key);
    }
    saveQuickRevState(state.quickRev);
    recordTodayStudyActivity();
  }
  state.completedChapters = next;
  saveCompletedChapters(next);
  if (completed) {
    clearInProgressNote(subjectId, chapterId);
    void syncMyStudyXpWeb();
  }
  return completed;
}

function getDailyProgressToday(): { chaptersDone: string[]; cardsReviewed: number; testsDone: number } {
  const todayKey = getLocalDateKey();
  if (!state.quickRev.dailyProgress || state.quickRev.dailyProgress.date !== todayKey) {
    state.quickRev.dailyProgress = { date: todayKey, chaptersDone: [], cardsReviewed: 0, testsDone: 0 };
  }
  return state.quickRev.dailyProgress;
}

interface DueReviewItem {
  id: string;
  kind: 'card' | 'mistake';
  subjectId: string;
  chapterId: number;
  tag: string;
  front: string;
  back: string;
  topic?: string;
  intervalDays: number;
}

function buildDueTodayQueue(): DueReviewItem[] {
  const now = Date.now();
  const out: DueReviewItem[] = [];
  const seen = new Set<string>();

  // 1. Cards due for spaced repetition (status === 'revise' OR nextReviewAt <= now)
  Object.entries(state.quickRev.cardMastery || {}).forEach(([cid, entry]) => {
    if (!isSpacedCardDue(entry, now)) return;
    if (seen.has(cid)) return;
    seen.add(cid);
    if (entry.front && entry.back) {
      out.push({
        id: cid,
        kind: 'card',
        subjectId: entry.subjectId || state.qrSubjectId || 'biology',
        chapterId: entry.chapterId || 1,
        tag: entry.tag || `Spaced Recall (${entry.intervalDays || 1}d)`,
        front: entry.front,
        back: entry.back,
        topic: entry.topic,
        intervalDays: entry.intervalDays || 0,
      });
    }
  });

  // 2. Test mistakes automatically enter Due Today until mastered
  (state.quickRev.mistakes || []).forEach((mk) => {
    const id = `mk_${mk.id}`;
    if (seen.has(id)) return;
    seen.add(id);
    const useEnM = useEnglishFor(mk.subjectId);
    const opts = useEnM && mk.optionsEn?.length ? mk.optionsEn : mk.options;
    const qTxt = useEnM && mk.questionEn ? mk.questionEn : mk.question;
    const eTxt = useEnM && mk.explanationEn ? mk.explanationEn : mk.explanation || '';
    const ansText = opts[mk.correctIndex] || '';
    out.push({
      id: mk.id,
      kind: 'mistake',
      subjectId: mk.subjectId,
      chapterId: mk.chapterId || 1,
      tag: ui(`Missed in Test · Ch ${mk.chapterId || 1}`, `टेस्ट में गलत · Ch ${mk.chapterId || 1}`),
      front: qTxt,
      back: `✓ ${ansText}${eTxt ? ` — ${eTxt}` : ''}`,
      intervalDays: 0,
    });
  });

  return out;
}

function getSubjectCompletedChaptersCount(subjectId: string): number {
  const summary = state.subjectsIndex.find((s) => s.id === subjectId);
  if (!summary) return 0;
  return summary.chapterSummaries.filter((ch) => isChapterCompleted(subjectId, ch.id)).length;
}

function getOverallChapterCompletionProgress(enabledIds?: string[]): { completed: number; total: number; pct: number } {
  const subs = Array.isArray(enabledIds)
    ? state.subjectsIndex.filter((s) => enabledIds.includes(s.id))
    : getVisibleSubjects();
  let total = 0;
  let completed = 0;
  subs.forEach((s) => {
    total += s.chapterSummaries.length;
    completed += s.chapterSummaries.filter((ch) => isChapterCompleted(s.id, ch.id)).length;
  });
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
  return { completed, total, pct };
}



// Custom flashcards, settings, eye shield, and daily target plan helpers live in localStorageService.ts



function recordInProgressNote(subjectId: string, chapterId: number, subjectName: string, chapterTitle: string): void {
  if (!subjectId || !chapterId || isChapterCompleted(subjectId, chapterId)) return;
  const filtered = state.inProgressNotes.filter((it) => !(it.subjectId === subjectId && it.chapterId === chapterId));
  const next: InProgressNoteEntry[] = [
    { subjectId, chapterId, subjectName, chapterTitle, updatedAt: Date.now() },
    ...filtered,
  ].slice(0, 4);
  state.inProgressNotes = next;
  saveInProgressNotes(next);
}

function clearInProgressNote(subjectId: string, chapterId: number): void {
  const next = state.inProgressNotes.filter((it) => !(it.subjectId === subjectId && it.chapterId === chapterId));
  if (next.length !== state.inProgressNotes.length) {
    state.inProgressNotes = next;
    saveInProgressNotes(next);
  }
}

function recordInProgressRevision(entry: InProgressRevisionEntry): void {
  state.inProgressRevision = entry;
  try {
    localStorage.setItem(IN_PROGRESS_REV_KEY, JSON.stringify(entry));
  } catch {
    // ignore
  }
}

function clearInProgressRevision(): void {
  if (!state.inProgressRevision) return;
  state.inProgressRevision = null;
  try {
    localStorage.removeItem(IN_PROGRESS_REV_KEY);
  } catch {
    // ignore
  }
}

function getAutoShuffledTargetSubject(subs: SubjectSummary[]): SubjectSummary | undefined {
  if (!subs.length) return undefined;
  const withUnread = subs.filter((s) => s.chapterSummaries.some((c) => !isChapterCompleted(s.id, c.id)));
  const pool = withUnread.length > 0 ? withUnread : subs;
  const todayStr = getLocalDateKey();
  let hash = 0;
  for (let i = 0; i < todayStr.length; i++) {
    hash = (hash * 31 + todayStr.charCodeAt(i)) >>> 0;
  }
  const dp = getDailyProgressToday();
  const shuffleIdx = (hash + dp.chaptersDone.length + dp.testsDone) % pool.length;
  return pool[shuffleIdx] || pool[0];
}

function applyCbtExamThemeInPlace(mode: 'light' | 'dark', notifyNative = true): void {
  applyCbtExamThemeInPlaceCore(mode, ui, notifyNative);
}

const initialSettings = loadSettings();
applyDocumentTheme(initialSettings.themeMode, initialSettings.accentColor, initialSettings.uiScale);

const state = createInitialAppState(initialSettings);

function syncNativeCompletedTestsCount(): void {
  try {
    getNativeBridge()?.syncCompletedTestsCount?.(state.analytics.history.length);
  } catch {
    // ignore bridge errors in web preview
  }
}

function persistAnalytics(): void {
  persistAnalyticsToStorage(state.analytics);
  syncNativeCompletedTestsCount();
  queueFirebaseVaultSync();
}

function ui(en: string, hi: string): string {
  return state.settings.studyMedium === 'en' ? en : hi;
}

function formatSubjectDisplayName(s: SubjectSummary): string {
  if (isUrduSubjectId(s.id)) return state.settings.studyMedium === 'en' ? 'Urdu' : 'उर्दू';
  return state.settings.studyMedium === 'en' ? s.nameEnglish : s.nameHindi;
}

function formatSubjectOptionLabel(s: SubjectSummary): string {
  if (isUrduSubjectId(s.id)) {
    return state.settings.studyMedium === 'en' ? 'Urdu' : 'उर्दू';
  }
  return state.settings.studyMedium === 'en'
    ? `${s.nameEnglish} (${s.nameHindi})`
    : `${s.nameHindi} (${s.nameEnglish})`;
}

function useEnglishFor(subjectId: string): boolean {
  return state.settings.studyMedium === 'en' && supportsMediumToggle(subjectId);
}

function resolveSubjQuestion(s: SubjectiveItem, useEn: boolean): string {
  return useEn && s.questionEn && s.questionEn.trim() ? s.questionEn : s.question;
}

function resolveSubjPoints(s: SubjectiveItem, useEn: boolean): string[] {
  if (useEn) {
    if (Array.isArray(s.answerPointsEn) && s.answerPointsEn.length > 0) return s.answerPointsEn;
    if (typeof s.answerEn === 'string' && s.answerEn.trim()) {
      return s.answerEn
        .split(/\r?\n+/)
        .map((x) => x.trim())
        .filter(Boolean);
    }
  }
  if (Array.isArray(s.answerPoints) && s.answerPoints.length > 0) return s.answerPoints;
  if (typeof s.answer === 'string' && s.answer.trim()) {
    return s.answer
      .split(/\r?\n+/)
      .map((x) => x.trim())
      .filter(Boolean);
  }
  return [];
}

async function fetchJson<T>(url: string, timeoutMs = 10000): Promise<T> {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? window.setTimeout(() => ctrl.abort(), timeoutMs) : null;
  let res: Response;
  try {
    res = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
  } finally {
    if (timer !== null) window.clearTimeout(timer);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const text = await res.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    const contentType = res.headers.get('content-type') || '';
    throw new Error(`Invalid JSON payload at ${url} (${contentType || 'unknown'})`);
  }
}

const subjectInFlight = new Map<string, Promise<SubjectFull>>();
let modelPapersInFlight: Promise<ModelPaper[]> | null = null;
const modelPaperBankInFlight = new Map<string, Promise<ModelPaper[]>>();
const practiceExtraBankInFlight = new Map<string, Promise<PracticeExtraSubjectBank>>();
let ebooksCatalogLoaded = false;
let ebooksCatalogInFlight: Promise<OfficialEbooksCatalog | null> | null = null;
let topicTaxonomyLoaded = false;
let topicTaxonomyInFlight: Promise<TopicTaxonomyMap> | null = null;
let appVersionManifestLoaded = false;
let appVersionInfoInFlight: Promise<void> | null = null;

async function ensureTopicTaxonomyLoaded(): Promise<TopicTaxonomyMap> {
  if (topicTaxonomyLoaded) return state.topicTaxonomy;
  if (topicTaxonomyInFlight) return topicTaxonomyInFlight;
  topicTaxonomyInFlight = (async () => {
    try {
      const tax = await fetchJson<TopicTaxonomyMap>('./notes_data/topic_taxonomy.json');
      state.topicTaxonomy = tax || {};
      topicTaxonomyLoaded = true;
      return state.topicTaxonomy;
    } catch {
      state.topicTaxonomy = {};
      return state.topicTaxonomy;
    } finally {
      topicTaxonomyInFlight = null;
    }
  })();
  return topicTaxonomyInFlight;
}

function warmTopicTaxonomyIfNeeded(): void {
  if (topicTaxonomyLoaded) return;
  void ensureTopicTaxonomyLoaded().then(() => {
    if (state.sheetPicker) {
      rerenderPreservingScroll('.bs-list');
    } else if (
      (state.tab === 'notes' || state.tab === 'revision' || state.tab === 'tests') &&
      (!state.activeTest || state.activeTest.submitted)
    ) {
      renderApp();
    }
  });
}

function warmRevisionAssets(subjectId: string): void {
  warmTopicTaxonomyIfNeeded();
  if (!state.practiceExtraBank[subjectId]) {
    void ensurePracticeExtraBankLoaded(subjectId)
      .then(() => {
        if (state.tab === 'revision') renderApp();
      })
      .catch(() => undefined);
  }
}

async function ensureSubjectLoaded(subjectId: string): Promise<SubjectFull> {
  const cached = state.subjectCache.get(subjectId);
  if (cached) return cached;
  const inFlight = subjectInFlight.get(subjectId);
  if (inFlight) return inFlight;
  const summary = state.subjectsIndex.find((subject) => subject.id === subjectId);
  if (!summary) throw new Error(`Subject '${subjectId}' is missing from the offline notes index.`);
  const promise = (async () => {
    try {
      const chapters = await Promise.all(
        summary.chapterSummaries.map((chapter) =>
          fetchEdgeContentJson<ChapterModel>(
            `${chapter.file || `${subjectId}/ch${String(chapter.id).padStart(2, '0')}.json`}`,
          ),
        ),
      );
      const data: SubjectFull = { ...summary, chapters };
      state.subjectCache.set(subjectId, data);
      return data;
    } finally {
      subjectInFlight.delete(subjectId);
    }
  })();
  subjectInFlight.set(subjectId, promise);
  return promise;
}

async function ensureModelPapersLoaded(): Promise<ModelPaper[]> {
  if (state.modelPapers.length > 0) return state.modelPapers;
  if (modelPapersInFlight) return modelPapersInFlight;
  modelPapersInFlight = (async () => {
    try {
      state.modelPapers = await fetchEdgeContentJson<ModelPaper[]>('model_papers/index.json');
      state.practiceSetsCatalogCache = null;
      return state.modelPapers;
    } finally {
      modelPapersInFlight = null;
    }
  })();
  return modelPapersInFlight;
}

async function ensureModelPaperLoaded(subjectId: string, paperId: string): Promise<ModelPaper> {
  let papers = state.modelPaperBanks.get(subjectId);
  if (!papers) {
    let inFlight = modelPaperBankInFlight.get(subjectId);
    if (!inFlight) {
      inFlight = (async () => {
        try {
          const loaded = await fetchEdgeContentJson<ModelPaper[]>(`model_papers/${subjectId}.json`);
          state.modelPaperBanks.set(subjectId, loaded);
          return loaded;
        } finally {
          modelPaperBankInFlight.delete(subjectId);
        }
      })();
      modelPaperBankInFlight.set(subjectId, inFlight);
    }
    papers = await inFlight;
  }
  const paper = papers.find((item) => item.id === paperId);
  if (!paper) throw new Error(`Model paper '${paperId}' was not found in the ${subjectId} asset.`);
  return paper;
}

async function ensurePracticeExtraBankLoaded(
  subjectId: string,
): Promise<PracticeExtraSubjectBank> {
  const cached = state.practiceExtraBank[subjectId];
  if (cached) return cached;
  const inFlight = practiceExtraBankInFlight.get(subjectId);
  if (inFlight) return inFlight;
  const promise = (async () => {
    try {
      const bank = await fetchEdgeContentJson<PracticeExtraSubjectBank>(
        `practice_bank/${subjectId}.json`,
      );
      state.practiceExtraBank[subjectId] = bank;
      return bank;
    } finally {
      practiceExtraBankInFlight.delete(subjectId);
    }
  })();
  practiceExtraBankInFlight.set(subjectId, promise);
  return promise;
}

function getSelectedChapters(sub: SubjectFull): ChapterModel[] {
  if (state.activeScope === 'book') return sub.chapters;
  if (state.activeScope === 'custom' && state.activeSelectedChapterIds.size > 0) {
    const picked = sub.chapters.filter((ch) => state.activeSelectedChapterIds.has(ch.id));
    if (picked.length > 0) return picked;
  }
  if (state.activeScope === 'unit') {
    const unit = sub.units.find((u) => u.id === state.activeUnitId);
    if (unit) return sub.chapters.filter((ch) => unit.chapterIds.includes(ch.id));
    return sub.chapters;
  }
  const single = sub.chapters.filter((ch) => ch.id === state.activeChapterId);
  return single.length ? single : sub.chapters.slice(0, 1);
}

// A4 Notes Content Builders (buildInteractiveMcqQuizHtml, buildChapterPyqFlowHtml,
// buildExpected2027Html, buildStructuredNotesHtml) moved to ./ui/notesContentBuilders.ts.


function isSubjectEnabled(subjectId: string): boolean {
  return isSubjectEnabledForScope(subjectId, {
    classLevel: state.settings.classLevel || '12',
    board11: state.settings.board11 || 'CBSE',
    board12: state.settings.board12 || 'BSEB',
    enabledSubjects: state.settings.enabledSubjects,
    activeLanguageSubject: state.settings.activeLanguageSubject,
  });
}

function getVisibleSubjects(): SubjectSummary[] {
  return state.subjectsIndex.filter((s) => isSubjectEnabled(s.id));
}

function uiCount(count: number, enSingular: string, enPlural: string, hiLabel: string): string {
  return `${count} ${ui(count === 1 ? enSingular : enPlural, hiLabel)}`;
}

function formatUnitHeading(
  u: { roman: string; titleHindi: string; titleEnglish?: string },
  isUrdu: boolean,
  useEn: boolean,
): string {
  const rawPrefix = String(u.roman || '').trim();
  const title = isUrdu ? u.titleHindi : useEn ? u.titleEnglish || u.titleHindi : u.titleHindi;
  if (!rawPrefix) return title;
  const hasExplicitUnitWord = /^(?:unit|section|part|module|chapter|इकाई|भाग|खंड|حصہ|باب|یونٹ)(?=\s|[:\-–—]|$)/i;
  if (isUrdu) {
    return hasExplicitUnitWord.test(rawPrefix) ? `${rawPrefix}: ${title}` : `حصہ ${rawPrefix}: ${title}`;
  }
  if (useEn) {
    if (/^इकाई\s+/i.test(rawPrefix)) {
      return `${rawPrefix.replace(/^इकाई\s+/i, 'Unit ')}: ${title}`;
    }
    if (hasExplicitUnitWord.test(rawPrefix)) {
      return `${rawPrefix}: ${title}`;
    }
    return `Unit ${rawPrefix}: ${title}`;
  }
  if (/^unit\s+/i.test(rawPrefix)) {
    return `${rawPrefix.replace(/^unit\s+/i, 'इकाई ')}: ${title}`;
  }
  if (hasExplicitUnitWord.test(rawPrefix)) {
    return `${rawPrefix}: ${title}`;
  }
  return `इकाई ${rawPrefix}: ${title}`;
}

// extractChapterTopics moved to ./ui/notesContentBuilders.ts.

// Pure active-recall helpers live in ./ui/topicRecallHelpers.ts.
function stopTopicRecallTimer(): void {
  if (state.topicRecallTimerHandle !== null) {
    window.clearInterval(state.topicRecallTimerHandle);
    state.topicRecallTimerHandle = null;
  }
}

function logTopicRecallOutcome(
  subjectId: string,
  chapterId: number,
  topicTitle: string,
  mcq: McqItem,
  isCorrect: boolean,
): void {
  const subSummary = state.subjectsIndex.find((s) => s.id === subjectId);
  const chSummary = subSummary?.chapterSummaries.find((c) => c.id === chapterId);
  const key = `${subjectId}_${chapterId}`;
  const existing = state.analytics.chapterStats[key] || {
    subjectId,
    subjectHindi: subSummary?.nameHindi || subjectId,
    chapterId,
    chapterTitle: chSummary?.titleHindi || `Ch ${chapterId}`,
    correct: 0,
    total: 0,
  };
  existing.total += 1;
  if (isCorrect) existing.correct += 1;
  state.analytics.chapterStats[key] = existing;
  persistAnalytics();

  if (!isCorrect) {
    recordQuickRevMistake(subjectId, chapterId, mcq, {
      subTopicLabel: topicTitle,
    });
  }
}

function startTopicRecallCountdown(): void {
  stopTopicRecallTimer();
  state.topicRecallTimerHandle = window.setInterval(() => {
    const gate = state.topicRecallGate;
    if (!gate || gate.finished || gate.selectedOpt !== null || gate.timedOut) {
      stopTopicRecallTimer();
      return;
    }
    gate.remainingSec = Math.max(0, gate.remainingSec - 1);
    const curQ = gate.questions[gate.currentIndex];
    const totalSec = curQ?.timeLimitSec || 20;
    const pct = Math.max(0, Math.min(100, Math.round((gate.remainingSec / totalSec) * 100)));

    // Update circular ring & urgency bar smoothly in DOM without full re-render
    const secEl = document.getElementById('recallTimerSec');
    const ringEl = document.getElementById('recallTimerRingFg') as SVGCircleElement | null;
    const barEl = document.getElementById('recallTimerBarFill');
    const urgency = pct <= 20 ? 'danger' : pct <= 40 ? 'warn' : 'ok';
    if (secEl) secEl.textContent = `${gate.remainingSec}s`;
    if (ringEl) {
      const circ = 2 * Math.PI * 22;
      ringEl.style.strokeDashoffset = String(circ * (1 - gate.remainingSec / totalSec));
      ringEl.setAttribute('data-urgency', urgency);
    }
    if (barEl) {
      barEl.style.width = `${pct}%`;
      barEl.setAttribute('data-urgency', urgency);
    }

    if (gate.remainingSec <= 0) {
      stopTopicRecallTimer();
      gate.timedOut = true;
      gate.missedCount += 1;
      if (curQ) {
        logTopicRecallOutcome(gate.subjectId, gate.chapterId, gate.topicTitle, curQ.mcq, false);
      }
      renderApp();
    }
  }, 1000);
}

function openTopicRecallGate(
  sub: SubjectFull,
  ch: ChapterModel,
  topic: ChapterTopicSection,
  totalTopics: number,
): void {
  const useEn = useEnglishFor(sub.id);
  const questions = buildTopicRecallQuestions(sub, ch, topic, useEn);
  const isFinalTopic = topic.index >= totalTopics - 1;
  if (questions.length === 0) {
    // No recall items available -> advance smoothly
    state.notesPassedTopicKeys.add(`${sub.id}:${ch.id}:${topic.index}`);
    if (!isFinalTopic) {
      state.notesActiveTopicIdx = Math.min(totalTopics - 1, topic.index + 1);
    } else {
      setChapterCompleted(sub.id, ch.id, true);
    }
    renderApp();
    document.getElementById('mainViewport')?.scrollTo(0, 0);
    return;
  }

  state.topicRecallGate = {
    subjectId: sub.id,
    chapterId: ch.id,
    topicIdx: topic.index,
    totalTopics,
    topicTitle: topic.title,
    isFinalTopic,
    questions,
    currentIndex: 0,
    remainingSec: questions[0].timeLimitSec,
    selectedOpt: null,
    timedOut: false,
    correctCount: 0,
    missedCount: 0,
    finished: false,
  };
  renderApp();
  startTopicRecallCountdown();
}

function completeTopicRecallAndAdvance(): void {
  const gate = state.topicRecallGate;
  stopTopicRecallTimer();
  if (!gate) return;
  state.notesPassedTopicKeys.add(`${gate.subjectId}:${gate.chapterId}:${gate.topicIdx}`);
  if (gate.isFinalTopic) {
    setChapterCompleted(gate.subjectId, gate.chapterId, true);
  } else {
    state.notesActiveTopicIdx = Math.min(gate.totalTopics - 1, gate.topicIdx + 1);
  }
  state.topicRecallGate = null;
  renderApp();
  document.getElementById('mainViewport')?.scrollTo(0, 0);
}

export type TopicRecallGateShellFns = {
  formatSubjectDisplayName: typeof formatSubjectDisplayName;
  ui: typeof ui;
  useEnglishFor: typeof useEnglishFor;
};

function topicRecallGateDeps(): TopicRecallGateDeps {
  return {
    formatSubjectDisplayName,
    state,
    ui,
    useEnglishFor,
  };
}

let topicRecallGateModule: typeof import('./ui/topicRecallGate') | null = null;
let topicRecallGateLoading: Promise<void> | null = null;

function getTopicRecallGateModule(): typeof import('./ui/topicRecallGate') | null {
  if (!topicRecallGateModule && !topicRecallGateLoading) {
    topicRecallGateLoading = import('./ui/topicRecallGate')
      .then((m) => { topicRecallGateModule = m; })
      .catch(() => {})
      .finally(() => {
        topicRecallGateLoading = null;
        if (topicRecallGateModule) renderApp();
      });
  }
  return topicRecallGateModule;
}

function renderTopicRecallGateModalHtml(): string {
  if (!state.topicRecallGate) return '';
  const mod = getTopicRecallGateModule();
  return mod ? mod.renderTopicRecallGateModalHtml(topicRecallGateDeps()) : '';
}

// buildNotesReaderBarHtml, buildEbookId & isOfficialEbookAvailableOffline moved to ./ui/notesContentBuilders.ts.

let completionPopTimer: number | null = null;
let completionPopRemoveTimer: number | null = null;

function triggerCompletionPop(label: string): void {
  if (typeof document === 'undefined') return;
  if (completionPopTimer !== null) {
    window.clearTimeout(completionPopTimer);
    completionPopTimer = null;
  }
  if (completionPopRemoveTimer !== null) {
    window.clearTimeout(completionPopRemoveTimer);
    completionPopRemoveTimer = null;
  }
  document.querySelectorAll('.completion-pop-toast').forEach((el) => el.remove());

  const toast = document.createElement('div');
  toast.className = 'completion-pop-toast no-print';
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');
  toast.innerHTML = `
    <span class="completion-pop-icon" aria-hidden="true">
      <span class="completion-pop-ring"></span>
      <span class="completion-pop-circle">
        <svg class="completion-pop-svg" viewBox="0 0 24 24">
          <path class="completion-pop-path" d="M5 13l4.2 4.2L19 7.5"></path>
        </svg>
      </span>
    </span>
    <span>${esc(label)}</span>
  `;
  document.body.appendChild(toast);

  completionPopTimer = window.setTimeout(() => {
    toast.classList.add('exiting');
    completionPopRemoveTimer = window.setTimeout(() => {
      toast.remove();
    }, 240);
  }, 1050);
}

function cycleStudyReadingTheme(): void {
  if (!isFeatureActive('theme_picker')) return;
  const themeRes = getAllowedThemesResolution();
  const allowedPresets = THEME_PRESETS.filter((p) => themeRes.allowedThemes.includes(p.id));
  if (allowedPresets.length === 0) return;
  const resolved = resolveEffectiveThemeId(state.settings.themeMode);
  const idx = allowedPresets.findIndex((p) => p.id === resolved);
  const nextPreset = allowedPresets[(idx + 1) % allowedPresets.length];
  const next: ThemeMode = nextPreset.id;
  state.settings.themeMode = next;
  saveSettings(state.settings);
  applyDocumentTheme(next, state.settings.accentColor, state.settings.uiScale, true);
  triggerCompletionPop(`${nextPreset.icon} ${state.settings.studyMedium === 'en' ? nextPreset.labelEn : nextPreset.labelHi}`);
  renderApp();
}

function getDisplayStudentName(): string {
  const clean = String(state.settings.studentName || '').trim();
  return clean || 'Student';
}

// renderEbooksSubpageHtml moved to ./ui/notesContentBuilders.ts.

// Notes tab renders lazily (bundle split Phase 2, docs/BUNDLE-SPLIT-PLAN.md):
// the module loads on first open and the tab re-renders once it arrives. The
// view itself lives in ./ui/notesTab.ts; deps are passed explicitly.
export type AppState = typeof state;

export type NotesTabShellFns = {
  ui: typeof ui;
  uiCount: typeof uiCount;
  getVisibleSubjects: typeof getVisibleSubjects;
  renderFeatureRestrictedCardHtml: typeof renderFeatureRestrictedCardHtml;
  formatSubjectDisplayName: typeof formatSubjectDisplayName;
  useEnglishFor: typeof useEnglishFor;
  getSubjectCompletedChaptersCount: typeof getSubjectCompletedChaptersCount;
  formatUnitHeading: typeof formatUnitHeading;
  getNativeBridge: typeof getNativeBridge;
  isChapterCompleted: typeof isChapterCompleted;
  getChapterFocusStat: typeof getChapterFocusStat;
  getSelectedChapters: typeof getSelectedChapters;
  resolveSubjPoints: typeof resolveSubjPoints;
  resolveSubjQuestion: typeof resolveSubjQuestion;
  recordInProgressNote: typeof recordInProgressNote;
  isFeatureActive: typeof isFeatureActive;
  isSubjectEnabled: typeof isSubjectEnabled;
};

function notesContentBuildersDeps(): NotesContentBuildersDeps {
  return {
    state,
    formatSubjectDisplayName,
    formatUnitHeading,
    getNativeBridge,
    getVisibleSubjects,
    isFeatureActive,
    resolveSubjPoints,
    resolveSubjQuestion,
    ui,
    uiCount,
    useEnglishFor,
  };
}

function notesTabDeps(): NotesTabDeps {
  return {
    state,
    ui,
    uiCount,
    getVisibleSubjects,
    renderFeatureRestrictedCardHtml,
    formatSubjectDisplayName,
    useEnglishFor,
    getSubjectCompletedChaptersCount,
    formatUnitHeading,
    getNativeBridge,
    isChapterCompleted,
    getChapterFocusStat,
    getSelectedChapters,
    resolveSubjPoints,
    resolveSubjQuestion,
    recordInProgressNote,
    isFeatureActive,
    isSubjectEnabled,
  };
}

let notesTabModule: typeof import('./ui/notesTab') | null = null;
let notesTabModuleLoading = false;

function getNotesTabModule(): typeof import('./ui/notesTab') | null {
  if (!notesTabModule && !notesTabModuleLoading) {
    notesTabModuleLoading = true;
    void import('./ui/notesTab')
      .then((mod) => {
        notesTabModule = mod;
      })
      .catch(() => undefined)
      .finally(() => {
        notesTabModuleLoading = false;
        if (state.tab === 'notes') renderApp();
      });
  }
  return notesTabModule;
}

function renderNotesTabLoadingHtml(): string {
  return `<div class="portal-wrap"><div class="panel-card">⏳ ${ui('Loading notes…', 'नोट्स लोड हो रहे हैं…')}</div></div>`;
}


// ==================== DASHBOARD TAB RENDERER ====================
// computeDashboardStats() moved to src/ui/dashboardPage.ts

// ==================== SMART QUICK REVISION STUDIO (WEB) ====================
// stopQrSprintTimer() moved to src/ui/revisionPage.ts

function revisionBuildersDeps(): revisionBuildersMod.RevisionBuildersDeps {
  return {
    state,
    containsUrduScript,
    ensureSubjectLoaded,
    exitExamLockShield,
    getSeenTimestamp,
    renderApp,
    sortByAntiRepetition,
    ui,
    useEnglishFor,
  };
}

function speechPodcastDeps(): speechPodcastMod.SpeechPodcastDeps {
  return {
    state,
    containsUrduScript,
    getNativeBridge,
    isFeatureActive,
    renderApp,
    saveSettings,
    triggerCompletionPop,
    ui,
    useEnglishFor,
  };
}

const resolveQuestionSubTopic = (
  subjectId: string,
  chapterId: number,
  questionText: string,
  useEn: boolean,
) => revisionBuildersMod.resolveQuestionSubTopic(state, subjectId, chapterId, questionText, useEn);

const recordQuickRevMistake = (
  subjectId: string,
  chapterId: number,
  m: McqItem,
  meta?: SubTopicRouteMeta,
) => revisionBuildersMod.recordQuickRevMistake(revisionBuildersDeps(), subjectId, chapterId, m, meta);

const recordSubjectiveMistake = (
  subjectId: string,
  chapterId: number,
  q: SubjectiveItem,
  kind: 'short' | 'long',
  graded: SubjectiveRubricResult,
  meta?: SubTopicRouteMeta,
) => revisionBuildersMod.recordSubjectiveMistake(revisionBuildersDeps(), subjectId, chapterId, q, kind, graded, meta);

const clearQuickRevMistake = (id: string) => revisionBuildersMod.clearQuickRevMistake(state, id);

const getQrActiveChapters = (fullSub?: SubjectFull) => revisionBuildersMod.getQrActiveChapters(state, fullSub);

const getDiagramEntriesForCurrentScope = (useEn: boolean) =>
  revisionBuildersMod.getDiagramEntriesForCurrentScope(state, useEn);

const getChapterTopicList = (chapter: ChapterModel, useEn: boolean, subjectIdOverride?: string) =>
  revisionBuildersMod.getChapterTopicList(state, chapter, useEn, subjectIdOverride);

const inferTopicForText = (
  chapter: ChapterModel,
  text: string,
  useEn: boolean,
  fallbackIdx = 0,
  subjectIdOverride?: string,
) => revisionBuildersMod.inferTopicForText(state, chapter, text, useEn, fallbackIdx, subjectIdOverride);

const topicStatKey = revisionBuildersMod.topicStatKey;

const recordTopicAttempt = (
  subjectId: string,
  chapterId: number,
  topic: string,
  isCorrect: boolean,
  meta?: SubTopicRouteMeta & { lastSource?: 'mcq' | 'short' | 'long' | 'rev' },
) => revisionBuildersMod.recordTopicAttempt(state, subjectId, chapterId, topic, isCorrect, meta);

const buildWebMultiChapterFlashcards = (subjectId: string, chapters: ChapterModel[], topicFilter = '') =>
  revisionBuildersMod.buildWebMultiChapterFlashcards(revisionBuildersDeps(), subjectId, chapters, topicFilter);

const buildWebTrueFalseItems = (subjectId: string, chapters: ChapterModel[], topicFilter = '') =>
  revisionBuildersMod.buildWebTrueFalseItems(revisionBuildersDeps(), subjectId, chapters, topicFilter);

const buildWebFillBlankItems = (subjectId: string, chapters: ChapterModel[], topicFilter = '') =>
  revisionBuildersMod.buildWebFillBlankItems(revisionBuildersDeps(), subjectId, chapters, topicFilter);

const finishWebRapidFireSprint = () => revisionBuildersMod.finishWebRapidFireSprint(revisionBuildersDeps());

const startWebRapidFireSprint = (subjectId: string, chapterIds: number[]) =>
  revisionBuildersMod.startWebRapidFireSprint(revisionBuildersDeps(), subjectId, chapterIds);

const buildWebOneLiners = (subjectId: string, chapters: ChapterModel[]) =>
  revisionBuildersMod.buildWebOneLiners(revisionBuildersDeps(), subjectId, chapters);

const ensureWebMatchRound = (subjectId: string, chapters: ChapterModel[], forceNew = false) =>
  revisionBuildersMod.ensureWebMatchRound(revisionBuildersDeps(), subjectId, chapters, forceNew);

const renderWebQrFlashcardDeckHtml = (
  cards: QrFlashcard[],
  knownCount: number,
  dueTodayCount: number,
  isUrQr: boolean,
) => revisionBuildersMod.renderWebQrFlashcardDeckHtml(revisionBuildersDeps(), cards, knownCount, dueTodayCount, isUrQr);

const stopSpeechReadAloud = (skipRender = false) => speechPodcastMod.stopSpeechReadAloud(speechPodcastDeps(), skipRender);

const setTtsSpeechRate = (rate: number) => speechPodcastMod.setTtsSpeechRate(speechPodcastDeps(), rate);

const speakTextOffline = (rawText: string, langHint = '', sourceId = 'general') =>
  speechPodcastMod.speakTextOffline(speechPodcastDeps(), rawText, langHint, sourceId);

const playChapterPodcastAt = (index: number) => speechPodcastMod.playChapterPodcastAt(speechPodcastDeps(), index);

const advanceChapterPodcastItem = () => speechPodcastMod.advanceChapterPodcastItem(speechPodcastDeps());

const stopChapterPodcast = (skipRender = false) => speechPodcastMod.stopChapterPodcast(speechPodcastDeps(), skipRender);

const toggleChapterPodcast = (subjectId: string, ch: ChapterModel | undefined) =>
  speechPodcastMod.toggleChapterPodcast(speechPodcastDeps(), subjectId, ch);

const setChapterPodcastSpeed = (rate: 1.0 | 1.25 | 1.5) =>
  speechPodcastMod.setChapterPodcastSpeed(speechPodcastDeps(), rate);

const renderChapterPodcastCardHtml = (subjectId: string, ch: ChapterModel | undefined) =>
  speechPodcastMod.renderChapterPodcastCardHtml(speechPodcastDeps(), subjectId, ch);

const buildActiveChapterNotesSpeechText = () =>
  speechPodcastMod.buildActiveChapterNotesSpeechText(speechPodcastDeps());

const speakAutoPlayItem = (item?: { lead: string; detail: string }) =>
  speechPodcastMod.speakAutoPlayItem(speechPodcastDeps(), item);

const stopQrAutoPlay = () => speechPodcastMod.stopQrAutoPlay(speechPodcastDeps());

const startQrAutoPlay = (stream: Array<{ tag: string; lead: string; detail: string }>) =>
  speechPodcastMod.startQrAutoPlay(speechPodcastDeps(), stream);

// Revision tab renders lazily (bundle split Phase 2, docs/BUNDLE-SPLIT-PLAN.md):
// the module loads on first open and the tab re-renders once it arrives. The
// view itself lives in ./ui/revisionTab.ts; deps are passed explicitly.
export type RevisionTabShellFns = {
  buildChapter10QuestionQuiz: typeof buildChapter10QuestionQuiz;
  buildDueTodayQueue: typeof buildDueTodayQueue;
  buildWebFillBlankItems: typeof buildWebFillBlankItems;
  buildWebMultiChapterFlashcards: typeof buildWebMultiChapterFlashcards;
  buildWebOneLiners: typeof buildWebOneLiners;
  buildWebTrueFalseItems: typeof buildWebTrueFalseItems;
  clearInProgressRevision: typeof clearInProgressRevision;
  containsUrduScript: typeof containsUrduScript;
  ensureWebMatchRound: typeof ensureWebMatchRound;
  formatSubjectDisplayName: typeof formatSubjectDisplayName;
  formatSubjectOptionLabel: typeof formatSubjectOptionLabel;
  formatTimer: typeof formatTimer;
  getChapterTopicList: typeof getChapterTopicList;
  getDiagramEntriesForCurrentScope: typeof getDiagramEntriesForCurrentScope;
  getQrActiveChapters: typeof getQrActiveChapters;
  getVisibleSubjects: typeof getVisibleSubjects;
  isFeatureActive: typeof isFeatureActive;
  isSubjectEnabled: typeof isSubjectEnabled;
  recordInProgressRevision: typeof recordInProgressRevision;
  renderChapterFocusBarHtml: typeof renderChapterFocusBarHtml;
  renderChapterPodcastCardHtml: typeof renderChapterPodcastCardHtml;
  renderChapterQuizBodyHtml: typeof renderChapterQuizBodyHtml;
  renderFeatureRestrictedCardHtml: typeof renderFeatureRestrictedCardHtml;
  renderWebQrFlashcardDeckHtml: typeof renderWebQrFlashcardDeckHtml;
  resolveSubjQuestion: typeof resolveSubjQuestion;
  topicStatKey: typeof topicStatKey;
  ui: typeof ui;
  useEnglishFor: typeof useEnglishFor;
};

function revisionTabDeps(): RevisionTabDeps {
  return {
    buildChapter10QuestionQuiz,
    buildDueTodayQueue,
    buildWebFillBlankItems,
    buildWebMultiChapterFlashcards,
    buildWebOneLiners,
    buildWebTrueFalseItems,
    clearInProgressRevision,
    containsUrduScript,
    ensureWebMatchRound,
    formatSubjectDisplayName,
    formatSubjectOptionLabel,
    formatTimer,
    getChapterTopicList,
    getDiagramEntriesForCurrentScope,
    getQrActiveChapters,
    getVisibleSubjects,
    isFeatureActive,
    isSubjectEnabled,
    recordInProgressRevision,
    renderChapterFocusBarHtml,
    renderChapterPodcastCardHtml,
    renderChapterQuizBodyHtml,
    renderFeatureRestrictedCardHtml,
    renderWebQrFlashcardDeckHtml,
    resolveSubjQuestion,
    state,
    topicStatKey,
    ui,
    useEnglishFor,
  };
}

let revisionTabModule: typeof import('./ui/revisionTab') | null = null;
let revisionTabModuleLoading = false;

function getRevisionTabModule(): typeof import('./ui/revisionTab') | null {
  if (!revisionTabModule && !revisionTabModuleLoading) {
    revisionTabModuleLoading = true;
    void import('./ui/revisionTab')
      .then((mod) => {
        revisionTabModule = mod;
      })
      .catch(() => undefined)
      .finally(() => {
        revisionTabModuleLoading = false;
        if (state.tab === 'revision') renderApp();
      });
  }
  return revisionTabModule;
}

function renderRevisionTabLoadingHtml(): string {
  return `<div class="portal-wrap"><div class="panel-card">⏳ ${ui('Loading revision…', 'रिविज़न लोड हो रहा है…')}</div></div>`;
}

function dashboardTabDeps(): dashboardTabMod.DashboardTabDeps {
  return {
    state,
    ui,
    useEnglishFor,
    formatSubjectDisplayName,
    getVisibleSubjects,
    isSubjectEnabled,
    isFeatureActive,
    renderFeatureRestrictedCardHtml,
    getDailyProgressToday,
    getAutoShuffledTargetSubject,
    getSubjectCompletedChaptersCount,
    getOverallChapterCompletionProgress,
    isChapterCompleted,
    getDisplayStudentName,
    renderCommunityLiveBannersHtml,
    renderRoleFrontPageHtml,
    getExamPackUiModule,
    renderExamPackUiLoadingHtml,
    getJeeOfficialFeedCache: () => jeeOfficialFeedCache,
    getNeetOfficialFeedCache: () => neetOfficialFeedCache,
    loadAttempts,
    loadExamDates,
    getNativeBridge,
    formatFileBytes,
    renderApp,
  };
}

function getTodayTargetStatus(): {
  step1Done: boolean;
  step2Done: boolean;
  step3Done: boolean;
  stepsDoneCount: number;
  chaptersDone: number;
  cardsReviewed: number;
  testsDone: number;
  plan: DailyTargetPlan;
} {
  return dashboardTabMod.getTodayTargetStatus({ state, getDailyProgressToday });
}

function getTargetLayerLabel(layer: 0 | 1 | 2 | 3 | 4): string {
  return dashboardTabMod.getTargetLayerLabel(ui, layer);
}

function renderTargetSetupWizardControlsHtml(subs: SubjectSummary[]): string {
  return dashboardTabMod.renderTargetSetupWizardControlsHtml(
    { state, ui, getAutoShuffledTargetSubject, formatSubjectDisplayName },
    subs,
  );
}

function isOwnerFrontProfile(): boolean {
  return dashboardTabMod.isOwnerFrontProfile(state);
}

function getFrontPageRole(): string {
  return dashboardTabMod.getFrontPageRole(state);
}

function readImportedBankCountBySubject(): Record<string, number> {
  return dashboardTabMod.readImportedBankCountBySubject();
}

function renderDemoStudentBuilderHtml(): string {
  return dashboardTabMod.renderDemoStudentBuilderHtml(state, ui);
}

function renderDashKpiCellHtml(
  val: string,
  lbl: string,
  opts?: { variant?: 'brand' | 'ok' | 'warn' | 'info' | 'muted'; badge?: string; skeleton?: boolean; buttonId?: string },
): string {
  return dashboardTabMod.renderDashKpiCellHtml(ui, val, lbl, opts);
}

function renderDashKpiGridHtml(cells: string[], variant: 'role' | 'dash' = 'dash'): string {
  return dashboardTabMod.renderDashKpiGridHtml(cells, variant);
}

function renderRoleActionCardHtml(title: string, bodyHtml: string, actionsHtml = ''): string {
  return dashboardTabMod.renderRoleActionCardHtml(title, bodyHtml, actionsHtml);
}

function renderViewAsSwitcherCardHtml(): string {
  return dashboardTabMod.renderViewAsSwitcherCardHtml(ui);
}

function renderDashSvgChartWrapHtml(
  title: string,
  metaHtml: string,
  svgBodyHtml: string,
  extraStyle = '',
): string {
  return dashboardTabMod.renderDashSvgChartWrapHtml(title, metaHtml, svgBodyHtml, extraStyle);
}

// Role front page renders lazily (bundle split Part 2,
// docs/BUNDLE-SPLIT-PLAN.md): the view lives in ./ui/roleFrontPage.ts. Its
// only call site is the renderDashboardTabHtml guard for non-student /
// non-topper front roles, so the default student dashboard first paint
// never triggers this chunk. While loading, a placeholder shows and the
// shell re-renders once the chunk arrives; a failed import is retried on
// the next render (the loading flag resets in finally).
export type RoleFrontPageShellFns = {
  loadAdminUsersPageAt: typeof loadAdminUsersPageAt;
  readImportedBankCountBySubject: typeof readImportedBankCountBySubject;
  refreshMentorDistrictRoster: typeof refreshMentorDistrictRoster;
  renderDashKpiCellHtml: typeof renderDashKpiCellHtml;
  renderDashKpiGridHtml: typeof renderDashKpiGridHtml;
  renderDemoStudentBuilderHtml: typeof renderDemoStudentBuilderHtml;
  renderRoleActionCardHtml: typeof renderRoleActionCardHtml;
  renderViewAsSwitcherCardHtml: typeof renderViewAsSwitcherCardHtml;
  ui: typeof ui;
};

function roleFrontPageDeps(): RoleFrontPageDeps {
  return {
    loadAdminUsersPageAt,
    readImportedBankCountBySubject,
    refreshMentorDistrictRoster,
    renderDashKpiCellHtml,
    renderDashKpiGridHtml,
    renderDemoStudentBuilderHtml,
    renderRoleActionCardHtml,
    renderViewAsSwitcherCardHtml,
    state,
    ui,
  };
}

let roleFrontPageModule: typeof import('./ui/roleFrontPage') | null = null;
let roleFrontPageModuleLoading = false;

function getRoleFrontPageModule(): typeof import('./ui/roleFrontPage') | null {
  if (!roleFrontPageModule && !roleFrontPageModuleLoading) {
    roleFrontPageModuleLoading = true;
    void import('./ui/roleFrontPage')
      .then((mod) => {
        roleFrontPageModule = mod;
      })
      .catch(() => undefined)
      .finally(() => {
        roleFrontPageModuleLoading = false;
        if (roleFrontPageModule && getFrontPageRole() !== 'student' && getFrontPageRole() !== 'topper') renderApp();
      });
  }
  return roleFrontPageModule;
}

function renderRoleFrontPageLoadingHtml(): string {
  return `<div class="portal-wrap"><div class="panel-card">⏳ ${ui('Loading dashboard…', 'डैशबोर्ड लोड हो रहा है…')}</div></div>`;
}

function renderRoleFrontPageHtml(role: string): string {
  return getRoleFrontPageModule()?.renderRoleFrontPageHtml(roleFrontPageDeps(), role) ?? renderRoleFrontPageLoadingHtml();
}

let jeeOfficialFeedCache: JeeOfficialFeed | null = null;
let neetOfficialFeedCache: JeeOfficialFeed | null = null;

function ensureLatestReleaseLoadedSilent(): void {
  dashboardTabMod.ensureLatestReleaseLoadedSilent({ state, getNativeBridge, renderApp });
}

// eslint-disable-next-line no-unused-vars -- retained for legacy APK download card callers
function renderGetAndroidAppCardHtml(): string {
  return dashboardTabMod.renderGetAndroidAppCardHtml({ state, getNativeBridge, renderApp, formatFileBytes, ui });
}

function renderDashboardTabHtml(): string {
  return dashboardTabMod.renderDashboardTabHtml(dashboardTabDeps());
}

// ==================== TESTS & LIVE CBT TAB RENDERER ====================
function stopCbtTimer(): void {
  if (state.timerHandle !== null) {
    window.clearInterval(state.timerHandle);
    state.timerHandle = null;
  }
}

function ensureCbtSessionMeta(t: ActiveTestSession): void {
  state.activeSection = ensureCbtSessionMetaPure(t, state.activeSection);
}

function isCbtQuestionAnswered(t: ActiveTestSession, sec: 'A' | 'B' | 'C', idx: number): boolean {
  return isCbtQuestionAnsweredPure(t, sec, idx, state.webOcrPreviews);
}

function getCbtSectionAttemptedCount(t: ActiveTestSession, sec: 'A' | 'B' | 'C'): number {
  return getCbtSectionAttemptedCountPure(t, sec, state.webOcrPreviews);
}

function getCbtTileStatus(t: ActiveTestSession, sec: 'A' | 'B' | 'C', idx: number): CbtTileStatus {
  return getCbtTileStatusPure(t, sec, idx, state.activeSection, state.webOcrPreviews);
}

function getCbtSectionCounts(t: ActiveTestSession, sec: 'A' | 'B' | 'C'): {
  total: number;
  answered: number;
  notAnswered: number;
  marked: number;
  answeredMarked: number;
  notVisited: number;
} {
  return getCbtSectionCountsPure(t, sec, state.activeSection, state.webOcrPreviews);
}

let lastSyncedNativeExamMode: boolean | null = null;

function cbtVoiceDeps(): cbtVoiceMod.CbtVoiceDeps {
  return {
    state,
    getEffectiveCbtLang,
    containsUrduScript,
    persistAnalytics,
    renderApp,
    ui,
    getNativeBridge,
  };
}

// eslint-disable-next-line no-unused-vars -- retained for Step 3 delegate clarity
function resolveCbtVoiceLangCode(subjectId: string): string {
  return cbtVoiceMod.resolveCbtVoiceLangCode(cbtVoiceDeps(), subjectId);
}

function appendDictatedTranscriptToDraft(cbId: string, transcript: string): void {
  cbtVoiceMod.appendDictatedTranscriptToDraft(cbtVoiceDeps(), cbId, transcript);
}

function stopCbtVoiceDictation(silent = false): void {
  cbtVoiceMod.stopCbtVoiceDictation(cbtVoiceDeps(), silent);
}

function startCbtVoiceDictation(cbId: string): void {
  cbtVoiceMod.startCbtVoiceDictation(cbtVoiceDeps(), cbId);
}

function cbtSessionBuilderDeps(): cbtSessionBuilderMod.CbtSessionBuilderDeps {
  return {
    state,
    stopCbtTimer,
    ensureCbtSessionMeta,
    persistAnalytics,
    submitActiveTest,
    ensureSubjectLoaded,
    ensurePracticeExtraBankLoaded,
    ensureTopicTaxonomyLoaded,
    ensureModelPapersLoaded,
    ensureModelPaperLoaded,
    fetchEdgeContentJson,
    sortByAntiRepetition,
    recordSeenBatch,
    requestLaunchExamSession,
    getVisibleSubjects,
    isFeatureActive,
    isSubjectEnabled,
  };
}

function examLockShieldDeps(): examLockShieldMod.ExamLockShieldDeps {
  return {
    state,
    getNativeBridge,
    ui,
    triggerCompletionPop,
    submitActiveTest,
    persistAnalytics,
    renderApp,
    startWebRapidFireSprint,
    stopCbtVoiceDictation,
    ensureCbtSessionMeta,
    startCbtTimer,
    prewarmCbtExam,
    prewarmPrintExports,
  };
}

function startCbtTimer(): void {
  cbtSessionBuilderMod.startCbtTimer(cbtSessionBuilderDeps());
}

async function buildQuestionPoolSession(
  subjectId: string,
  chapterIds: number[],
  mcqLimit: number,
  shortLimit: number,
  longLimit: number,
  durationMin: number,
  officialPattern: boolean,
  difficultyFilter: DifficultyMode = 'board',
  practiceMode: PracticeMode = 'timed',
  customTitle?: string,
  seedVal?: number,
  selectedTopicIds: string[] = [],
  selectedSubTopicIds: string[] = [],
): Promise<ActiveTestSession> {
  return cbtSessionBuilderMod.buildQuestionPoolSession(
    cbtSessionBuilderDeps(),
    subjectId,
    chapterIds,
    mcqLimit,
    shortLimit,
    longLimit,
    durationMin,
    officialPattern,
    difficultyFilter,
    practiceMode,
    customTitle,
    seedVal,
    selectedTopicIds,
    selectedSubTopicIds,
  );
}

function markTemporaryExamPickerPause(durationMs = 20000): void {
  examLockShieldMod.markTemporaryExamPickerPause(durationMs);
}

function readExamEnvironmentStatus(): ExamEnvironmentStatus {
  return examLockShieldMod.readExamEnvironmentStatus(getNativeBridge);
}

function enterExamLockShield(enablePinning: boolean, enableDnd: boolean, enableImmersive = true): void {
  examLockShieldMod.enterExamLockShield(getNativeBridge, enablePinning, enableDnd, enableImmersive);
}

function exitExamLockShield(): void {
  examLockShieldMod.exitExamLockShield(getNativeBridge);
}

function recordExamFocusViolation(reason = 'focus_lost'): void {
  examLockShieldMod.recordExamFocusViolation(examLockShieldDeps(), reason);
}

function requestLaunchExamSession(session: ActiveTestSession, bypassPreCheck = false): void {
  examLockShieldMod.requestLaunchExamSession(examLockShieldDeps(), session, bypassPreCheck);
}

function confirmLaunchPendingExam(withLock = true): void {
  examLockShieldMod.confirmLaunchPendingExam(examLockShieldDeps(), withLock);
}

function launchSession(session: ActiveTestSession): void {
  examLockShieldMod.launchSession(examLockShieldDeps(), session);
}

async function startCustomTest(
  subjectId: string,
  chapterIds: number[],
  mcqLimit: number,
  shortLimit: number,
  longLimit: number,
  durationMin: number,
  officialPattern: boolean,
  customTitle?: string,
  difficultyFilter: DifficultyMode = 'board',
  practiceMode: PracticeMode = 'timed',
  selectedTopicIds: string[] = [],
  selectedSubTopicIds: string[] = [],
): Promise<void> {
  return cbtSessionBuilderMod.startCustomTest(
    cbtSessionBuilderDeps(),
    subjectId,
    chapterIds,
    mcqLimit,
    shortLimit,
    longLimit,
    durationMin,
    officialPattern,
    customTitle,
    difficultyFilter,
    practiceMode,
    selectedTopicIds,
    selectedSubTopicIds,
  );
}

function getPracticeSetsCatalog(): PracticeCatalogItem[] {
  return cbtSessionBuilderMod.getPracticeSetsCatalog(cbtSessionBuilderDeps());
}

async function buildSessionFromCatalogItem(
  item: PracticeCatalogItem,
  modeOverride?: PracticeMode,
): Promise<ActiveTestSession> {
  return cbtSessionBuilderMod.buildSessionFromCatalogItem(cbtSessionBuilderDeps(), item, modeOverride);
}

async function startModelPaper(paperId: string): Promise<void> {
  return cbtSessionBuilderMod.startModelPaper(cbtSessionBuilderDeps(), paperId);
}

function getEffectiveCbtLang(subjectId: string): 'hi' | 'en' | 'both' {
  if (isUrduSubjectId(subjectId) || subjectId === 'hindi') return 'hi';
  if (subjectId === 'english') return 'en';
  if (state.cbtLangMode === 'auto') return useEnglishFor(subjectId) ? 'en' : 'hi';
  return state.cbtLangMode;
}

function isQuestionSaved(subjectId: string, kind: 'mcq' | 'short' | 'long', questionText: string): boolean {
  const key = questionBookmarkKey(subjectId, kind, questionText);
  return state.savedQuestions.some((q) => q.key === key);
}

function toggleSavedQuestion(item: SavedQuestionBookmark): void {
  const exists = state.savedQuestions.some((q) => q.key === item.key);
  if (exists) {
    state.savedQuestions = state.savedQuestions.filter((q) => q.key !== item.key);
  } else {
    state.savedQuestions.unshift(item);
  }
  saveSavedQuestions(state.savedQuestions);
}

// Print/PDF exports load lazily (bundle split, docs/BUNDLE-SPLIT-PLAN.md): the
// A4 paper renderer and the history scorecard PDF live in ./ui/printExports.ts.
// The module is pre-warmed when the Tests tab, the live CBT exam or the
// test-history hub opens; the wrappers keep their original sync signatures and
// run the action as soon as the chunk arrives.
export type PrintExportsShellFns = {
  computeEntryCapStats: typeof computeEntryCapStats;
  formatDurationShort: typeof formatDurationShort;
  formatHalfMark: typeof formatHalfMark;
  formatHistoryTimestamp: typeof formatHistoryTimestamp;
  getDisplayStudentName: typeof getDisplayStudentName;
  getEffectiveCbtLang: typeof getEffectiveCbtLang;
  getNativeBridge: typeof getNativeBridge;
  getScoreTierMeta: typeof getScoreTierMeta;
  resolveSubjPoints: typeof resolveSubjPoints;
  resolveSubjQuestion: typeof resolveSubjQuestion;
  triggerCompletionPop: typeof triggerCompletionPop;
  triggerNativeOrBrowserPrint: typeof triggerNativeOrBrowserPrint;
  ui: typeof ui;
  useEnglishFor: typeof useEnglishFor;
};

function printExportsDeps(): PrintExportsDeps {
  return {
    computeEntryCapStats,
    formatDurationShort,
    formatHalfMark,
    formatHistoryTimestamp,
    getDisplayStudentName,
    getEffectiveCbtLang,
    getNativeBridge,
    getScoreTierMeta,
    resolveSubjPoints,
    resolveSubjQuestion,
    state,
    triggerCompletionPop,
    triggerNativeOrBrowserPrint,
    ui,
    useEnglishFor,
  };
}

let printExportsModule: typeof import('./ui/printExports') | null = null;
let printExportsModuleLoading: Promise<typeof import('./ui/printExports')> | null = null;

function importPrintExportsModule(): Promise<typeof import('./ui/printExports')> {
  if (!printExportsModuleLoading) {
    printExportsModuleLoading = import('./ui/printExports')
      .then((mod) => {
        printExportsModule = mod;
        return mod;
      })
      .finally(() => {
        printExportsModuleLoading = null;
      });
  }
  return printExportsModuleLoading;
}

function getPrintExportsModule(): typeof import('./ui/printExports') | null {
  if (!printExportsModule) void importPrintExportsModule().catch(() => undefined);
  return printExportsModule;
}

function prewarmPrintExports(): void {
  getPrintExportsModule();
}

function printTestSessionAsA4Paper(session: ActiveTestSession): void {
  void importPrintExportsModule()
    .then((mod) => mod.printTestSessionAsA4Paper(printExportsDeps(), session))
    .catch(() => undefined);
}

function exportHistoryScorecardPdf(entryId: string): void {
  void importPrintExportsModule()
    .then((mod) => mod.exportHistoryScorecardPdf(printExportsDeps(), entryId))
    .catch(() => undefined);
}

function cbtGradingDeps(): cbtGradingMod.CbtGradingDeps {
  return {
    state,
    ui,
    getEffectiveCbtLang,
    resolveSubjPoints,
    resolveSubjQuestion,
    resolveQuestionSubTopic,
    recordTopicAttempt,
    recordSubjectiveMistake,
    recordQuickRevMistake,
    clearQuickRevMistake,
    isFeatureActive,
    persistAnalytics,
    renderApp,
    stopCbtTimer,
    stopCbtVoiceDictation,
    ensureCbtSessionMeta,
    recordAttempts,
    recordTodayStudyActivity,
    recordSystemLiveEventArchive,
    syncMyStudyXpWeb,
    exitExamLockShield,
    triggerCompletionPop,
  };
}

function evaluateSingleSubjectiveQuestion(
  t: ActiveTestSession,
  kind: 'short' | 'long',
  idx: number,
  useEnSubj: boolean,
  autoRouteWeak: boolean,
  respectManualScore = false,
): {
  graded: SubjectiveRubricResult;
  subTopic: ReturnType<typeof resolveQuestionSubTopic>;
  weakTagged: boolean;
} | null {
  return cbtGradingMod.evaluateSingleSubjectiveQuestion(
    cbtGradingDeps(),
    t,
    kind,
    idx,
    useEnSubj,
    autoRouteWeak,
    respectManualScore,
  );
}

function recalculateSubmittedSummary(t: ActiveTestSession): void {
  cbtGradingMod.recalculateSubmittedSummary(t);
}

function renderAutoGradeCardHtml(cbId: string): string {
  return cbtGradingMod.renderAutoGradeCardHtml(state, ui, cbId);
}

function triggerWebImageOcrFallback(cbId: string): void {
  cbtGradingMod.triggerWebImageOcrFallback(cbtGradingDeps(), cbId);
}

function submitActiveTest(): void {
  cbtGradingMod.submitActiveTest(cbtGradingDeps());
}

function getSubjectChapterProgress(sub: SubjectSummary): {
  completedCount: number;
  totalChapters: number;
  pct: number;
  avgAccuracy: number;
  byChapter: Record<number, { correct: number; total: number; pct: number }>;
} {
  const totalChapters = Math.max(1, sub.chapterSummaries.length);
  const byChapter: Record<number, { correct: number; total: number; pct: number }> = {};
  let sumCorrect = 0;
  let sumTotal = 0;

  Object.values(state.analytics.chapterStats || {}).forEach((st) => {
    if (st.subjectId === sub.id && st.total > 0) {
      const chPct = Math.round((st.correct / Math.max(1, st.total)) * 100);
      byChapter[st.chapterId] = { correct: st.correct, total: st.total, pct: chPct };
      sumCorrect += st.correct;
      sumTotal += st.total;
    }
  });

  const completedCount = sub.chapterSummaries.filter((c) => Boolean(byChapter[c.id])).length;
  const pct = Math.min(100, Math.round((completedCount / totalChapters) * 100));
  const avgAccuracy = sumTotal > 0 ? Math.round((sumCorrect / sumTotal) * 100) : 0;
  return { completedCount, totalChapters, pct, avgAccuracy, byChapter };
}

// Tests tab renders lazily (bundle split Phase 2, docs/BUNDLE-SPLIT-PLAN.md):
// the module loads on first open and the tab re-renders once it arrives. The
// view lives in ./ui/testsTab.ts; the live CBT exam chain stays here eagerly.
export type TestsTabShellFns = {
  formatLiveWindowRemaining: typeof formatLiveWindowRemaining;
  formatSubjectDisplayName: typeof formatSubjectDisplayName;
  getPracticeSetsCatalog: typeof getPracticeSetsCatalog;
  getSeenTimestamp: typeof getSeenTimestamp;
  getSubjectChapterProgress: typeof getSubjectChapterProgress;
  getVisibleSubjects: typeof getVisibleSubjects;
  isFeatureActive: typeof isFeatureActive;
  isLiveHistoryEntry: typeof isLiveHistoryEntry;
  isSubjectEnabled: typeof isSubjectEnabled;
  loadSystemLiveEventsArchive: typeof loadSystemLiveEventsArchive;
  renderExamDayChecklistCardHtml: typeof renderExamDayChecklistCardHtml;
  renderFeatureRestrictedCardHtml: typeof renderFeatureRestrictedCardHtml;
  renderLiveCbtHtml: typeof renderLiveCbtHtml;
  ui: typeof ui;
  uiCount: typeof uiCount;
  useEnglishFor: typeof useEnglishFor;
};

function testsTabDeps(): TestsTabDeps {
  return {
    formatLiveWindowRemaining,
    formatSubjectDisplayName,
    getPracticeSetsCatalog,
    getSeenTimestamp,
    getSubjectChapterProgress,
    getVisibleSubjects,
    isFeatureActive,
    isLiveHistoryEntry,
    isSubjectEnabled,
    loadSystemLiveEventsArchive,
    renderExamDayChecklistCardHtml,
    renderFeatureRestrictedCardHtml,
    renderLiveCbtHtml,
    state,
    ui,
    uiCount,
    useEnglishFor,
  };
}

let testsTabModule: typeof import('./ui/testsTab') | null = null;
let testsTabModuleLoading = false;

function getTestsTabModule(): typeof import('./ui/testsTab') | null {
  if (!testsTabModule && !testsTabModuleLoading) {
    testsTabModuleLoading = true;
    void import('./ui/testsTab')
      .then((mod) => {
        testsTabModule = mod;
      })
      .catch(() => undefined)
      .finally(() => {
        testsTabModuleLoading = false;
        if (state.tab === 'tests') renderApp();
      });
  }
  return testsTabModule;
}

function renderTestsTabLoadingHtml(): string {
  return `<div class="portal-wrap"><div class="panel-card">⏳ ${ui('Loading tests…', 'टेस्ट लोड हो रहे हैं…')}</div></div>`;
}

function renderCbtBookmarkBtnHtml(kind: 'mcq' | 'short' | 'long', idx: number, saved: boolean): string {
  const ariaLabel = saved
    ? ui(`Remove bookmark for Question ${idx + 1}`, `प्रश्न ${idx + 1} का बुकमार्क हटाएँ`)
    : ui(`Bookmark Question ${idx + 1}`, `प्रश्न ${idx + 1} बुकमार्क करें`);
  const title = saved ? ui('Remove bookmark', 'बुकमार्क हटाएँ') : ui('Bookmark question', 'प्रश्न बुकमार्क करें');
  return `<button type="button" class="btn-save-q ${saved ? 'saved' : ''}" data-save-cbt-q="${kind}" data-q-idx="${idx}" aria-label="${esc(ariaLabel)}" aria-pressed="${saved ? 'true' : 'false'}" title="${esc(title)}">${saved ? '★' : '🔖'}</button>`;
}


// Live CBT exam renders lazily (bundle split, docs/BUNDLE-SPLIT-PLAN.md): the
// chain (fullscreen question view, palette, submit confirm, post-submit
// analytics) lives in ./ui/cbtExam.ts. It is pre-warmed when the Tests tab
// opens or a test launches, so an active exam never waits on the chunk.
export type CbtExamShellFns = {
  containsUrduScript: typeof containsUrduScript;
  countAnswerWords: typeof countAnswerWords;
  ensureCbtSessionMeta: typeof ensureCbtSessionMeta;
  formatDurationShort: typeof formatDurationShort;
  formatHalfMark: typeof formatHalfMark;
  formatTimer: typeof formatTimer;
  getCbtSectionAttemptedCount: typeof getCbtSectionAttemptedCount;
  getCbtSectionCap: typeof getCbtSectionCap;
  getCbtSectionCounts: typeof getCbtSectionCounts;
  getCbtSectionTotal: typeof getCbtSectionTotal;
  getCbtTileStatus: typeof getCbtTileStatus;
  getEffectiveCbtLang: typeof getEffectiveCbtLang;
  isCbtQuestionAnswered: typeof isCbtQuestionAnswered;
  isFeatureActive: typeof isFeatureActive;
  isQuestionSaved: typeof isQuestionSaved;
  renderAutoGradeCardHtml: typeof renderAutoGradeCardHtml;
  renderCbtBookmarkBtnHtml: typeof renderCbtBookmarkBtnHtml;
  resolveQuestionSubTopic: typeof resolveQuestionSubTopic;
  resolveSubjPoints: typeof resolveSubjPoints;
  resolveSubjQuestion: typeof resolveSubjQuestion;
  ui: typeof ui;
  useEnglishFor: typeof useEnglishFor;
};

function cbtExamDeps(): CbtExamDeps {
  return {
    containsUrduScript,
    countAnswerWords,
    ensureCbtSessionMeta,
    formatDurationShort,
    formatHalfMark,
    formatTimer,
    getCbtSectionAttemptedCount,
    getCbtSectionCap,
    getCbtSectionCounts,
    getCbtSectionTotal,
    getCbtTileStatus,
    getEffectiveCbtLang,
    isCbtQuestionAnswered,
    isFeatureActive,
    isQuestionSaved,
    renderAutoGradeCardHtml,
    renderCbtBookmarkBtnHtml,
    resolveQuestionSubTopic,
    resolveSubjPoints,
    resolveSubjQuestion,
    state,
    ui,
    useEnglishFor,
  };
}

let cbtExamModule: typeof import('./ui/cbtExam') | null = null;
let cbtExamModuleLoading = false;

function getCbtExamModule(): typeof import('./ui/cbtExam') | null {
  if (!cbtExamModule && !cbtExamModuleLoading) {
    cbtExamModuleLoading = true;
    void import('./ui/cbtExam')
      .then((mod) => {
        cbtExamModule = mod;
      })
      .catch(() => undefined)
      .finally(() => {
        cbtExamModuleLoading = false;
        if (state.activeTest) renderApp();
      });
  }
  return cbtExamModule;
}

function prewarmCbtExam(): void {
  getCbtExamModule();
}

function renderCbtExamLoadingHtml(): string {
  return `<div class="cbt-exam-shell"><div class="portal-wrap"><div class="panel-card">⏳ ${ui('Loading exam…', 'परीक्षा लोड हो रही है…')}</div></div></div>`;
}

function renderLiveCbtHtml(t: ActiveTestSession): string {
  ensureCbtSessionMeta(t);
  return getCbtExamModule()?.renderLiveCbtHtml(cbtExamDeps(), t) ?? renderCbtExamLoadingHtml();
}

/**
 * Targeted DOM patch for an MCQ option pick inside the live exam: updates only
 * the option buttons of that question (selected/aria-checked/OMR bubble state),
 * the Section A attempt badge and the palette counter. Avoids the full
 * renderApp() innerHTML teardown (scroll/focus loss, full re-bind) on the
 * hottest exam interaction. Callers fall back to renderApp() for the rare
 * cases this does not cover (palette drawer open, visible choice notice).
 */
function syncCbtMcqSelectionUi(t: ActiveTestSession, qi: number): void {
  const picked = t.mcqAnswers[qi];
  const isOmrMode = t.omrBubbleMode ?? state.cbtOmrMode;
  const isOmrLocked = Boolean(isOmrMode && t.omrLockedMcqs?.[qi] && picked !== undefined);
  const isUrdu = isUrduSubjectId(t.subjectId);
  const labels = isUrdu ? ['الف', 'ب', 'ج', 'د'] : ['A', 'B', 'C', 'D'];
  const omrCircles = isUrdu ? ['الف', 'ب', 'ج', 'د'] : ['Ⓐ', 'Ⓑ', 'Ⓒ', 'Ⓓ'];

  document.querySelectorAll<HTMLButtonElement>(`[data-mcq-q="${qi}"]`).forEach((btn) => {
    const oi = Number(btn.dataset.mcqO);
    const isSelected = picked === oi;
    btn.classList.toggle('selected', isSelected);
    btn.setAttribute('aria-checked', isSelected ? 'true' : 'false');
    if (!isOmrMode) return;
    btn.classList.toggle('locked-dim', isOmrLocked && !isSelected);
    const circle = btn.querySelector<HTMLElement>('.omr-bubble-circle');
    if (circle) {
      circle.classList.toggle('filled', isSelected);
      circle.textContent = isSelected ? '●' : (omrCircles[oi] || labels[oi] || String.fromCharCode(65 + oi));
    }
    const lockTag = btn.querySelector('.omr-opt-lock-tag');
    if (isSelected && isOmrLocked && !lockTag) {
      const tag = document.createElement('span');
      tag.className = 'omr-opt-lock-tag';
      tag.setAttribute('aria-hidden', 'true');
      tag.textContent = '🔒';
      btn.appendChild(tag);
    } else if ((!isSelected || !isOmrLocked) && lockTag) {
      lockTag.remove();
    }
  });

  const badgeEl = document.querySelector<HTMLElement>('[data-sec-badge="A"]');
  if (badgeEl) {
    const att = getCbtSectionAttemptedCount(t, 'A');
    badgeEl.textContent = `${ui('Attempted', 'हल')}: ${att} / ${t.mcqChoiceCap} max`;
    badgeEl.classList.toggle('at-cap', att >= t.mcqChoiceCap);
  }
  const palCountEl = document.querySelector<HTMLElement>('.cbt-palette-count');
  if (palCountEl) {
    const totalAtt =
      getCbtSectionAttemptedCount(t, 'A') +
      getCbtSectionAttemptedCount(t, 'B') +
      getCbtSectionAttemptedCount(t, 'C');
    const totalAll = t.mcqs.length + t.shortQuestions.length + t.longQuestions.length;
    palCountEl.textContent = `${totalAtt}/${totalAll}`;
  }
}

// ==================== SETTINGS & PURE WHITE PRINT MODAL ====================
function formatFileBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return 'Unknown size';
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(2)} MB` : `${Math.round(bytes / 1024)} KB`;
}

// Settings / Share-APK / crash-reporter modals render lazily (bundle split
// Part 2, docs/BUNDLE-SPLIT-PLAN.md): the views live in
// ./ui/settingsModals.ts. The wrappers keep the original sync signatures and
// only trigger the import while the matching modal/banner is visible, so the
// default dashboard first paint never loads the chunk; a loading placeholder
// shows meanwhile and the shell re-renders once the chunk arrives. A failed
// import is retried on the next render (the loading flag resets in finally).
export type SettingsModalsShellFns = {
  buildFirebaseUiCtx: typeof buildFirebaseUiCtx;
  formatFileBytes: typeof formatFileBytes;
  formatVersionMetaLine: typeof formatVersionMetaLine;
  getAllowedThemesResolution: typeof getAllowedThemesResolution;
  getDisplayStudentName: typeof getDisplayStudentName;
  getVisibleSubjects: typeof getVisibleSubjects;
  renderOemStoreUpdateButtonHtml: typeof renderOemStoreUpdateButtonHtml;
  renderTargetSetupWizardControlsHtml: typeof renderTargetSetupWizardControlsHtml;
  ui: typeof ui;
};

function settingsModalsDeps(): SettingsModalsDeps {
  return {
    buildFirebaseUiCtx,
    formatFileBytes,
    formatVersionMetaLine,
    getAllowedThemesResolution,
    getDisplayStudentName,
    getVisibleSubjects,
    renderOemStoreUpdateButtonHtml,
    renderTargetSetupWizardControlsHtml,
    state,
    ui,
  };
}

let settingsModalsModule: typeof import('./ui/settingsModals') | null = null;
let settingsModalsModuleLoading = false;
let settingsModalsModuleError = false;

function getSettingsModalsModule(): typeof import('./ui/settingsModals') | null {
  if (!settingsModalsModule && !settingsModalsModuleLoading && !settingsModalsModuleError) {
    settingsModalsModuleLoading = true;
    void import('./ui/settingsModals')
      .then((mod) => {
        settingsModalsModule = mod;
      })
      .catch(() => {
        settingsModalsModuleError = true;
      })
      .finally(() => {
        settingsModalsModuleLoading = false;
        if ((settingsModalsModule || settingsModalsModuleError) && (state.settingsModalOpen || state.shareApkModalOpen || state.crashModalOpen || state.crashBannerDraft)) renderApp();
      });
  }
  return settingsModalsModule;
}

/** Close every overlay served by the settings-modals chunk and clear its load error. */
function closeSettingsModalsLoading(): void {
  if (state.crashBannerDraft?.source === 'android_native') clearPendingNativeCrashOnDevice();
  state.settingsModalOpen = false;
  state.shareApkModalOpen = false;
  state.crashModalOpen = false;
  state.crashBannerDraft = null;
  settingsModalsModuleError = false;
  renderApp();
}

/** Retry the failed settings-modals chunk import. */
function retrySettingsModalsModule(): void {
  settingsModalsModuleError = false;
  renderApp();
}

function renderSettingsModalsLoadingHtml(): string {
  const failed = settingsModalsModuleError;
  const title = failed ? `⚠ ${ui('Could not load this panel', 'यह पैनल लोड नहीं हो सका')}` : `⚙ ${ui('Loading settings…', 'सेटिंग्स लोड हो रही हैं…')}`;
  const body = failed
    ? `${ui('Check your connection and try again.', 'कनेक्शन जाँचें और फिर कोशिश करें।')} <button type="button" class="btn btn-primary btn-sm" id="btnRetrySettingsModalsModule">🔄 ${ui('Retry', 'फिर कोशिश करें')}</button>`
    : `⏳ ${ui('Loading…', 'लोड हो रहा है…')}`;
  return `<div class="modal-backdrop open no-print" id="settingsModalsLoadingBackdrop"><div class="settings-modal" role="dialog" aria-modal="true" aria-label="${title}"><div class="modal-head" style="margin-bottom:8px;"><div class="modal-title">${title}</div><button type="button" class="modal-close" id="btnCloseSettingsModalsLoading" aria-label="${ui('Close', 'बंद करें')}">✕</button></div><div class="panel-card">${body}</div></div></div>`;
}

function renderCrashReporterLoadingHtml(): string {
  if (state.crashBannerDraft && !state.crashModalOpen) {
    return `<div class="crash-alert-banner no-print" role="alert"><div class="crash-alert-left"><span class="crash-alert-ico" aria-hidden="true">🐞</span><div class="crash-alert-title">${ui('Loading…', 'लोड हो रहा है…')}</div></div></div>`;
  }
  return renderSettingsModalsLoadingHtml();
}

function renderShareApkModalHtml(): string {
  if (!state.shareApkModalOpen && !settingsModalsModule) return '';
  return getSettingsModalsModule()?.renderShareApkModalHtml(settingsModalsDeps()) ?? renderSettingsModalsLoadingHtml();
}

function renderSettingsModalHtml(): string {
  if (!state.settingsModalOpen && !settingsModalsModule) return '';
  return getSettingsModalsModule()?.renderSettingsModalHtml(settingsModalsDeps()) ?? renderSettingsModalsLoadingHtml();
}

function renderCrashReporterUiHtml(): string {
  if (!state.crashModalOpen && !state.crashBannerDraft && !settingsModalsModule) return '';
  return getSettingsModalsModule()?.renderCrashReporterUiHtml(settingsModalsDeps()) ?? renderCrashReporterLoadingHtml();
}

export type { TopBarSheetId };

function overlayAccessDeps(): OverlayAccessDeps {
  return {
    state,
    ui,
    renderApp,
    getNativeBridge,
    isOwnerFrontProfile,
    saveSettings,
    applyDocumentTheme,
    onResetModalChunkErrors: () => {
      settingsModalsModuleError = false;
      studentProfileModalsModuleError = false;
    },
  };
}

const closeAllOverlays = (): void => closeAllOverlaysCore(overlayAccessDeps());
const closeAllTopBarSheets = (): void => closeAllOverlays();
const openExclusiveOverlay = (applyOpen: () => void, shouldRender = true): void =>
  openExclusiveOverlayCore(overlayAccessDeps(), applyOpen, shouldRender);
const closeActiveOverlay = (): boolean => closeActiveOverlayCore(overlayAccessDeps());
const syncOverlayScrollLockAndFocus = (): void => syncOverlayScrollLockAndFocusCore(state);
const renderModalHeadHtml = (
  titleHtml: string,
  closeBtnId: string,
  subtitleHtml = '',
  extraClass = '',
): string => renderModalHeadHtmlCore(ui, titleHtml, closeBtnId, subtitleHtml, extraClass);
const renderBottomSheetShellHtml = (title: string, bodyHtml: string): string =>
  renderBottomSheetShellHtmlCore(ui, title, bodyHtml);
const openModal = (id: TopBarSheetId): void => openModalCore(overlayAccessDeps(), id);
const getRealPrivilegedRole = (): UserRole | null => getRealPrivilegedRoleCore(state);
const applyViewAsPerspective = (id: string): void => applyViewAsPerspectiveCore(overlayAccessDeps(), id);
const rehydrateViewAsRoleFromStorage = (): void => rehydrateViewAsRoleFromStorageCore(state);
const renderViewAsPillHtml = (placement: 'inline' | 'floating' = 'floating'): string =>
  renderViewAsPillHtmlCore({ state, ui, isOwnerFrontProfile }, placement);
const startOwnUninstallLockListener = (): Promise<void> =>
  startOwnUninstallLockListenerCore(overlayAccessDeps());
const startAdminUninstallQueueListener = (): Promise<void> =>
  startAdminUninstallQueueListenerCore(overlayAccessDeps());
const renderUninstallReleasePopupHtml = (): string => renderUninstallReleasePopupHtmlCore(state, ui);
const bootstrapPublicAppConfigOnce = (): Promise<void> => bootstrapPublicAppConfigOnceCore(overlayAccessDeps());
const startAuthSettingsListener = (): Promise<void> => startAuthSettingsListenerCore(overlayAccessDeps());
const startCustomRolesListener = (): Promise<void> => startCustomRolesListenerCore(overlayAccessDeps());
const getActiveStudentProfileScope = () => getActiveStudentProfileScopeCore(state);
const isFeatureActive = (featureId: AppFeatureId): boolean => isFeatureActiveCore(state, featureId);
const getAllowedThemesResolution = () => getAllowedThemesResolutionCore(state);
const enforceAllowedThemeIfNeeded = (): void => enforceAllowedThemeIfNeededCore(overlayAccessDeps());
const isNoticeAutofetchActive = (): boolean => isNoticeAutofetchActiveCore(state);
const renderFeatureRestrictedCardHtml = (featureId: AppFeatureId): string =>
  renderFeatureRestrictedCardHtmlCore(state, featureId);
const startFeatureControlsListener = (): Promise<void> => startFeatureControlsListenerCore(overlayAccessDeps());
const startUpdateRouterListener = (): Promise<void> => startUpdateRouterListenerCore(overlayAccessDeps());
const renderOemStoreUpdateButtonHtml = (): string => renderOemStoreUpdateButtonHtmlCore(state, ui);
const openStudentProfileModal = (): void => openStudentProfileModalCore(overlayAccessDeps());

// Student profile modal & saved-bookmarks drawer render lazily (bundle split
// Part 2, docs/BUNDLE-SPLIT-PLAN.md): the views live in
// ./ui/studentProfileModals.ts. The wrappers keep the original sync
// signatures and only trigger the import while the matching modal/drawer is
// open, so the default dashboard first paint never loads the chunk; a
// loading placeholder shows meanwhile and the shell re-renders once the
// chunk arrives. A failed import is retried on the next render (the loading
// flag resets in finally).
export type StudentProfileModalsShellFns = {
  formatSubjectDisplayName: typeof formatSubjectDisplayName;
  getOverallChapterCompletionProgress: typeof getOverallChapterCompletionProgress;
  isSubjectEnabled: typeof isSubjectEnabled;
  renderEmptyStateHtml: typeof renderEmptyStateHtml;
  renderModalHeadHtml: typeof renderModalHeadHtml;
  ui: typeof ui;
};

function studentProfileModalsDeps(): StudentProfileModalsDeps {
  return {
    formatSubjectDisplayName,
    getOverallChapterCompletionProgress,
    isSubjectEnabled,
    renderEmptyStateHtml,
    renderModalHeadHtml,
    state,
    ui,
  };
}

let studentProfileModalsModule: typeof import('./ui/studentProfileModals') | null = null;
let studentProfileModalsModuleLoading = false;
let studentProfileModalsModuleError = false;

function getStudentProfileModalsModule(): typeof import('./ui/studentProfileModals') | null {
  if (!studentProfileModalsModule && !studentProfileModalsModuleLoading && !studentProfileModalsModuleError) {
    studentProfileModalsModuleLoading = true;
    void import('./ui/studentProfileModals')
      .then((mod) => {
        studentProfileModalsModule = mod;
      })
      .catch(() => {
        studentProfileModalsModuleError = true;
      })
      .finally(() => {
        studentProfileModalsModuleLoading = false;
        if ((studentProfileModalsModule || studentProfileModalsModuleError) && (state.profileModalOpen || state.bookmarksDrawerOpen)) renderApp();
      });
  }
  return studentProfileModalsModule;
}

/** Close the profile modal / bookmarks drawer and clear the chunk load error. */
function closeStudentProfileModalsLoading(): void {
  state.profileModalOpen = false;
  state.bookmarksDrawerOpen = false;
  studentProfileModalsModuleError = false;
  renderApp();
}

/** Retry the failed student-profile-modals chunk import. */
function retryStudentProfileModalsModule(): void {
  studentProfileModalsModuleError = false;
  renderApp();
}

function renderStudentProfileModalsLoadingHtml(): string {
  const failed = studentProfileModalsModuleError;
  const title = failed ? `⚠ ${ui('Could not load this panel', 'यह पैनल लोड नहीं हो सका')}` : `👤 ${ui('Loading profile…', 'प्रोफ़ाइल लोड हो रही है…')}`;
  const body = failed
    ? `${ui('Check your connection and try again.', 'कनेक्शन जाँचें और फिर कोशिश करें।')} <button type="button" class="btn btn-primary btn-sm" id="btnRetryStudentProfileModalsModule">🔄 ${ui('Retry', 'फिर कोशिश करें')}</button>`
    : `⏳ ${ui('Loading…', 'लोड हो रहा है…')}`;
  return `<div class="modal-backdrop open no-print" id="studentProfileModalsLoadingBackdrop"><div class="settings-modal" role="dialog" aria-modal="true" aria-label="${title}"><div class="modal-head" style="margin-bottom:8px;"><div class="modal-title">${title}</div><button type="button" class="modal-close" id="btnCloseStudentProfileModalsLoading" aria-label="${ui('Close', 'बंद करें')}">✕</button></div><div class="panel-card">${body}</div></div></div>`;
}

function renderStudentProfileModalHtml(): string {
  if (!state.profileModalOpen && !studentProfileModalsModule) return '';
  return getStudentProfileModalsModule()?.renderStudentProfileModalHtml(studentProfileModalsDeps()) ?? renderStudentProfileModalsLoadingHtml();
}

function renderSavedBookmarksDrawerHtml(): string {
  if (!state.bookmarksDrawerOpen && !studentProfileModalsModule) return '';
  return getStudentProfileModalsModule()?.renderSavedBookmarksDrawerHtml(studentProfileModalsDeps()) ?? renderStudentProfileModalsLoadingHtml();
}

let printStudioModalModule: typeof import('./ui/printStudioModal') | null = null;
let printStudioModalLoading = false;

function renderPrintStudioModalHtml(): string {
  if (!state.printModalOpen) return '';
  if (!printStudioModalModule) {
    if (!printStudioModalLoading) {
      printStudioModalLoading = true;
      void import('./ui/printStudioModal')
        .then((mod) => {
          printStudioModalModule = mod;
        })
        .finally(() => {
          printStudioModalLoading = false;
          if (state.printModalOpen) renderApp();
        });
    }
    return `<div class="modal-backdrop open" id="printModalBackdrop"><div class="print-modal pdf-builder-drawer" role="dialog" aria-label="${ui('Custom A4 PDF Builder', 'कस्टम A4 PDF स्टूडियो')}"><div class="pdf-builder-header"><div class="modal-title">📄 ${ui('Loading Print Studio…', 'प्रिंट स्टूडियो लोड हो रहा है…')}</div><button type="button" class="modal-close" id="btnClosePrintModal" aria-label="${ui('Close', 'बंद करें')}">✕</button></div></div></div>`;
  }
  const subs = getVisibleSubjects();
  const subSummary = subs.find((s) => s.id === state.activeSubjectId) || subs[0];
  const isUrdu = subSummary ? isUrduSubjectId(subSummary.id) : false;
  const useEn = subSummary ? useEnglishFor(subSummary.id) : false;
  const subLabel = subSummary ? subSummary.nameHindi : ui('Subject', 'विषय');
  return printStudioModalModule.renderPrintStudioModalHtml({
    print: state.print,
    printModalOpen: state.printModalOpen,
    pdfBuilderScope: state.pdfBuilderScope || 'book',
    pdfBuilderUnitIds: state.pdfBuilderUnitIds,
    activeSelectedChapterIds: state.activeSelectedChapterIds,
    activeScope: state.activeScope,
    activeSelectedTopicIds: state.activeSelectedTopicIds,
    subSummary,
    isUrdu,
    useEn,
    subLabel,
    ui,
    uiCount,
    formatUnitHeading,
    renderSubjectIndicatorBadgeHtml,
  });
}

// ==================== THEME-AWARE CUSTOM BOTTOM-SHEET PICKER ====================
function bottomSheetControllerDeps(): BottomSheetControllerDeps {
  return {
    state,
    ui,
    uiCount,
    renderApp,
    rerenderPreservingScroll,
    closeAllOverlays,
    getVisibleSubjects,
    formatSubjectOptionLabel,
    useEnglishFor,
    warmTopicTaxonomyIfNeeded,
    ensureSubjectLoaded,
    stopQrAutoPlay,
    warmRevisionAssets,
  };
}

const openBottomSheet = (target: string): void => openBottomSheetCore(bottomSheetControllerDeps(), target);
const openNotesHierarchySheet = (opts?: { lockedSubject?: boolean; returnToPdfBuilder?: boolean }): void =>
  openNotesHierarchySheetCore(bottomSheetControllerDeps(), opts);
const openQrHierarchySheet = (): void => openQrHierarchySheetCore(bottomSheetControllerDeps());
const openTestsHierarchySheet = (): void => openTestsHierarchySheetCore(bottomSheetControllerDeps());
const applyBottomSheetSingleChoice = (target: string, val: string): Promise<void> =>
  applyBottomSheetSingleChoiceCore(bottomSheetControllerDeps(), target, val);

// Bottom-sheet picker renders lazily (bundle split Part 2,
// docs/BUNDLE-SPLIT-PLAN.md): the view lives in ./ui/bottomSheetPicker.ts.
// The wrapper keeps the original sync signature and only triggers the
// import while a sheet is open; the [data-open-sheet] binder pre-warms the
// chunk on pointerdown so a sheet open does not wait on it. While loading,
// the real bottom-sheet shell shows a loading body (its close/backdrop
// controls are bound by renderApp as usual) and the shell re-renders once
// the chunk arrives. A failed import is retried on the next render (the
// loading flag resets in finally).
export type BottomSheetPickerShellFns = {
  formatUnitHeading: typeof formatUnitHeading;
  getVisibleSubjects: typeof getVisibleSubjects;
  renderBottomSheetShellHtml: typeof renderBottomSheetShellHtml;
  renderEmptyStateHtml: typeof renderEmptyStateHtml;
  ui: typeof ui;
  uiCount: typeof uiCount;
  useEnglishFor: typeof useEnglishFor;
};

function bottomSheetPickerDeps(): BottomSheetPickerDeps {
  return {
    formatUnitHeading,
    getVisibleSubjects,
    renderBottomSheetShellHtml,
    renderEmptyStateHtml,
    state,
    ui,
    uiCount,
    useEnglishFor,
  };
}

let bottomSheetPickerModule: typeof import('./ui/bottomSheetPicker') | null = null;
let bottomSheetPickerModuleLoading = false;

function getBottomSheetPickerModule(): typeof import('./ui/bottomSheetPicker') | null {
  if (!bottomSheetPickerModule && !bottomSheetPickerModuleLoading) {
    bottomSheetPickerModuleLoading = true;
    void import('./ui/bottomSheetPicker')
      .then((mod) => {
        bottomSheetPickerModule = mod;
      })
      .catch(() => undefined)
      .finally(() => {
        bottomSheetPickerModuleLoading = false;
        if (bottomSheetPickerModule && state.sheetPicker) renderApp();
      });
  }
  return bottomSheetPickerModule;
}

function prewarmBottomSheetPicker(): void {
  getBottomSheetPickerModule();
}

function renderBottomSheetPickerHtml(): string {
  if (!state.sheetPicker && !bottomSheetPickerModule) return '';
  return getBottomSheetPickerModule()?.renderBottomSheetPickerHtml(bottomSheetPickerDeps()) ?? renderBottomSheetShellHtml(ui('Select', 'चुनें'), `<div class="panel-card">⏳ ${ui('Loading…', 'लोड हो रहा है…')}</div>`);
}

function renderExamDayChecklistCardHtml(): string {
  return shellModalsMod.renderExamDayChecklistCardHtml(state, ui);
}

// renderSavedBookmarksDrawerHtml() moved to ./ui/studentProfileModals.ts
// (bundle split Part 2); its shell wrapper sits with the student profile modal.

// renderCrashReporterUiHtml() moved to ./ui/settingsModals.ts (bundle split
// Part 2); its shell wrapper sits with the settings modals in main.ts.

function formatVersionMetaLine(): string {
  return shellModalsMod.formatVersionMetaLine(state, ui);
}

function renderUnifiedUpdateModalHtml(): string {
  return shellModalsMod.renderUnifiedUpdateModalHtml({
    state,
    ui,
    renderOemStoreUpdateButtonHtml,
    formatFileBytes,
  });
}

// ==================== FLOATING AI EXPLAINER + OCR + NATIVE BRIDGE ====================
function getNativeBridge(): NativeAndroidBridge | undefined {
  return nativeBridgeMod.getNativeBridge();
}

function triggerNativeOrBrowserPrint(jobTitle = 'AbhyasOS_Report'): void {
  nativeBridgeMod.triggerNativeOrBrowserPrint(jobTitle);
}

// eslint-disable-next-line no-unused-vars -- retained for bridge-audit invocation coverage of openInternetPanel
function callNativeOpenInternetPanel(): boolean {
  return nativeBridgeMod.callNativeOpenInternetPanel();
}

// eslint-disable-next-line no-unused-vars -- retained for bridge-audit invocation coverage of toggleDndMode
function callNativeToggleDnd(): boolean {
  return nativeBridgeMod.callNativeToggleDnd();
}

function callNativePinCountdownWidget(): string {
  return nativeBridgeMod.callNativePinCountdownWidget();
}

function callNativeSyncCountdownWidget(payload: {
  stepsDone: number;
  targetBoardScore?: number;
  studyMedium?: string;
}): void {
  nativeBridgeMod.callNativeSyncCountdownWidget(payload);
}

let lastSyncedWidgetTargetCount = -1;

const webPdfViewerAdapter = nativeBridgeMod.createWebPdfViewerAdapter({
  state,
  renderApp,
  ui,
});

async function openInAppPdfViewer(ebookId: string, title: string, url: string): Promise<void> {
  await nativeBridgeMod.openInAppPdfViewer(webPdfViewerAdapter, ebookId, title, url);
}

function renderInAppPdfModalHtml(): string {
  return nativeBridgeMod.renderInAppPdfModalHtml(state, ui);
}

function triggerPinCountdownWidget(targetToast: 'profile' | 'settings'): void {
  nativeBridgeMod.triggerPinCountdownWidget(state, targetToast, ui, renderApp);
}

function explainConceptOfflineAasanBhasha(rawText: string, medium: StudyMedium): string {
  return nativeBridgeMod.explainConceptOfflineAasanBhasha(rawText, medium, containsUrduScript);
}

async function openFormulaPocketSheet(subjectId?: string, unitId = 'all'): Promise<void> {
  await nativeBridgeMod.openFormulaPocketSheet({ state, renderApp, ensureSubjectLoaded }, subjectId, unitId);
}

function nativeAiCallbacksDeps(): nativeBridgeMod.NativeAiCallbacksDeps {
  return {
    state,
    renderApp,
    ui,
    openModal,
    openLeaderboardModal,
    openFormulaPocketSheet,
    loadCompletedChapters,
    saveBookmarks,
    loadBookmarks,
    loadAnalytics,
    persistAnalytics,
    closeAllTopBarSheets,
    warmRevisionAssets,
    ensureSubjectLoaded,
    getPracticeSetsCatalog,
    buildSessionFromCatalogItem,
    buildQuestionPoolSession,
    requestLaunchExamSession,
    saveSettings,
    applyDocumentTheme,
    isUrduSubjectId,
    sanitizeEnabledSubjects,
    stopCbtTimer,
    stopCbtVoiceDictation,
    exitExamLockShield,
    handleGoogleMasterSignOut,
    maybeTriggerLiveTestPopup,
    requestLeaderboardRefresh,
    recordExamFocusViolation,
    advanceChapterPodcastItem,
    saveDownloadedEbooks,
    appendDictatedTranscriptToDraft,
    containsUrduScript,
    getEffectiveCbtLang,
    evaluateSingleSubjectiveQuestion,
    recalculateSubmittedSummary,
  };
}

function registerNativeAiCallbacks(): void {
  nativeBridgeMod.registerNativeAiCallbacks(nativeAiCallbacksDeps());
}

function createNativeNoticeFetcher(bridge: NativeAndroidBridge | null | undefined): (() => Promise<string>) | undefined {
  return nativeBridgeMod.createNativeNoticeFetcher(bridge);
}

async function loadOfficialNotices(forceSync = false): Promise<void> {
  const scope = getActiveStudentProfileScope();
  if (!isNoticeAutofetchActive()) {
    state.notices = [];
    state.noticesLoading = false;
    noticeSyncManager.stopBackgroundPolling();
    if (state.noticesDrawerOpen) renderApp();
    return;
  }
  state.noticesLoading = true;
  if (forceSync) renderApp();
  const bridge = getNativeBridge();
  const nativeFetcher = createNativeNoticeFetcher(bridge);

  const res = await noticeSyncManager.syncNotices({
    forceRemote: forceSync,
    nativeFetcher,
    eligibilityProfile: scope,
  });

  state.notices = filterNoticesForStudentProfile(res.notices, scope);
  state.noticesSyncSource = res.source;
  state.noticesLastSynced = res.syncedAtIso;
  state.noticesLoading = false;
  if (forceSync || state.noticesDrawerOpen || state.tab === 'dashboard' || state.tab === 'notices') {
    renderApp();
  }
}

async function loadOfficialEbooksCatalog(): Promise<OfficialEbooksCatalog | null> {
  if (ebooksCatalogLoaded && state.ebooksCatalog) return state.ebooksCatalog;
  if (ebooksCatalogInFlight) return ebooksCatalogInFlight;
  ebooksCatalogInFlight = (async () => {
    try {
      const catalog = await fetchJson<OfficialEbooksCatalog>('./notes_data/official_ebooks.json');
      state.ebooksCatalog = catalog;
      ebooksCatalogLoaded = true;
      return catalog;
    } catch {
      state.ebooksCatalog = null;
      return null;
    } finally {
      ebooksCatalogInFlight = null;
    }
  })();
  return ebooksCatalogInFlight;
}

const FEED_NOTICES_SEEN_KEY = 'abhyasos_feed_notices_seen_v1';

function loadFeedNoticesSeen(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(FEED_NOTICES_SEEN_KEY) || '[]') as string[]);
  } catch {
    return new Set();
  }
}

function saveFeedNoticesSeen(seen: Set<string>): void {
  try {
    localStorage.setItem(FEED_NOTICES_SEEN_KEY, JSON.stringify([...seen].slice(-500)));
  } catch {
    // ignore storage errors
  }
}

function getTotalUnreadNoticesCount(): number {
  let total = getUnreadNoticesCount();
  const seen = loadFeedNoticesSeen();
  for (const feed of [jeeOfficialFeedCache, neetOfficialFeedCache]) {
    for (const n of feed?.notifications || []) {
      if (!seen.has(n.url)) total += 1;
    }
  }
  return total;
}

function getUnreadNoticesCount(): number {
  if (!isNoticeAutofetchActive()) return 0;
  const seen = new Set(state.noticesSeenIds);
  return state.notices.filter((n) => !seen.has(n.id)).length;
}

const mainTeamTransport: TeamTransport = {
  userName: () => state.fb.profile?.name || 'Student',
  userClass: () => String((state.onboardingDraft?.classLevel as string | undefined) || ((state.fb.profile as { classLevel?: string } | undefined)?.classLevel) || ''),
  userId: () => {
    const uid = state.fb.profile?.uid || '';
    if (uid) return uid;
    try {
      let id = localStorage.getItem('abhyasos_team_uid') || '';
      if (!id) {
        id = `u-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
        localStorage.setItem('abhyasos_team_uid', id);
      }
      return id;
    } catch {
      return `u-${Math.floor(Math.random() * 1e9)}`;
    }
  },
  createRoom: async (room) => {
    try { return await createExamRoom(room); } catch { return false; }
  },
  fetchRoom: async (code) => {
    try { return await fetchExamRoom(code); } catch { return null; }
  },
  updateRoom: async (code, partial) => {
    try { return await updateExamRoom(code, partial as never); } catch { return false; }
  },
  submitResult: async (code, uid, result) => {
    try { return await submitExamRoomResult(code, uid, result); } catch { return false; }
  },
};

async function fetchOfficialFeedJson(kind: 'JEE' | 'NEET'): Promise<JeeOfficialFeed> {
  const file = kind === 'NEET' ? 'neet_official_feed.json' : 'jee_official_feed.json';
  const remoteUrl = `https://raw.githubusercontent.com/tanveer97082/AbhyasOs/main/public/notes_data/${file}`;
  try {
    const remoteRes = await fetch(remoteUrl);
    if (remoteRes.ok) return (await remoteRes.json()) as JeeOfficialFeed;
  } catch {
    // fall through to bundled feed
  }
  const res = await fetch(`./notes_data/${file}`);
  if (!res.ok) throw new Error(`${kind} feed ${res.status}`);
  return (await res.json()) as JeeOfficialFeed;
}

function shellModalsDeps(): shellModalsMod.ShellModalsDeps {
  return {
    state,
    ui,
    isSubjectEnabled,
    isFeatureActive,
    isNoticeAutofetchActive,
    getTotalUnreadNoticesCount,
    getDisplayStudentName,
    renderOemStoreUpdateButtonHtml,
    formatFileBytes,
    getExamPackUiModule,
    renderExamPackUiLoadingHtml,
    loadAttempts,
    buildFirebaseUiCtx,
  };
}

function renderBoardAnalysisHtml(): string {
  return shellModalsMod.renderBoardAnalysisHtml(shellModalsDeps());
}

// Notices page renders lazily (bundle split Phase 2): the module loads on
// first open and the tab re-renders once it arrives, mirroring
// renderNoticeDrawerHtml's pattern. Callers get null until it is ready.
let noticesPageModule: typeof import('./ui/noticesPage') | null = null;
let noticesPageModuleLoading = false;

function getNoticesPageModule(): typeof import('./ui/noticesPage') | null {
  if (!noticesPageModule && !noticesPageModuleLoading) {
    noticesPageModuleLoading = true;
    void import('./ui/noticesPage')
      .then((mod) => {
        noticesPageModule = mod;
      })
      .catch(() => undefined)
      .finally(() => {
        noticesPageModuleLoading = false;
        if (state.tab === 'notices') renderApp();
      });
  }
  return noticesPageModule;
}

function renderNoticesPageLoadingHtml(): string {
  const isEn = state.settings.studyMedium === 'en';
  return `<div class="portal-wrap">
    <div class="subhdr-sticky">
      <div class="subhdr-title-wrap">
        <div class="subhdr-title">🔔 ${isEn ? 'Official Notices' : 'आधिकारिक सूचनाएँ'}</div>
      </div>
    </div>
    <div style="padding:18px;text-align:center;color:#64748b">⏳ ${isEn ? 'Loading notices…' : 'सूचनाएँ लोड हो रही हैं…'}</div>
  </div>`;
}

function noticesPageDeps(): NoticesPageDeps {
  return {
    isEn: state.settings.studyMedium === 'en',
    filter: state.noticesPageFilter,
    boardNotices: state.notices,
    seenIds: state.noticesSeenIds,
    jeeItems: Array.isArray(jeeOfficialFeedCache?.notifications) ? jeeOfficialFeedCache.notifications : [],
    neetItems: Array.isArray(neetOfficialFeedCache?.notifications) ? neetOfficialFeedCache.notifications : [],
    syncedLabel: state.noticesLastSynced ? state.noticesLastSynced.slice(0, 16).replace('T', ' ') : '',
    loading: Boolean(state.noticesLoading),
    noticesCount: state.notices.length,
    featureActive: isFeatureActive('official_notices'),
    renderRestricted: () => renderFeatureRestrictedCardHtml('official_notices'),
  };
}

let noticeDrawerModalModule: typeof import('./ui/noticesDrawerModal') | null = null;
let noticeDrawerModalLoading = false;

function renderNoticeDrawerHtml(): string {
  if (!state.noticesDrawerOpen) return '';
  if (!noticeDrawerModalModule) {
    if (!noticeDrawerModalLoading) {
      noticeDrawerModalLoading = true;
      void import('./ui/noticesDrawerModal')
        .then((mod) => {
          noticeDrawerModalModule = mod;
        })
        .finally(() => {
          noticeDrawerModalLoading = false;
          if (state.noticesDrawerOpen) renderApp();
        });
    }
    return `<div class="notice-drawer-backdrop no-print" id="noticeDrawerBackdrop"><div class="notice-drawer-card" role="dialog" aria-modal="true" aria-label="${ui('Official Board & Exam Notices', 'आधिकारिक बोर्ड व परीक्षा सूचनाएँ')}"><div class="notice-drawer-head"><div class="notice-drawer-title">🔔 ${ui('Loading Notices…', 'सूचनाएँ लोड हो रही हैं…')}</div><button type="button" class="modal-close" id="btnCloseNoticeDrawer" aria-label="${ui('Close', 'बंद करें')}">✕</button></div></div></div>`;
  }
  const scope = getActiveStudentProfileScope();
  return noticeDrawerModalModule.renderNoticeDrawerModalHtml({
    isEn: state.settings.studyMedium === 'en',
    classLevel: scope.classLevel,
    board: scope.board,
    sessionYear: resolveActiveExamYear(),
    syncedLabel: state.noticesLastSynced ? state.noticesLastSynced.slice(0, 10) : '2026-12-09',
    autofetchEligible: isOfficialNoticeAutofetchEligible(scope),
    featureAllowed: isFeatureActive('official_notices'),
    noticesLoading: state.noticesLoading,
    noticesCategoryFilter: state.noticesCategoryFilter,
    notices: state.notices,
    seenIds: state.noticesSeenIds,
    normalizeNoticeCategory,
    ui,
  });
}





function formatAiInlineMarkdown(raw: string): string {
  // Convert vector notations (\vec{E}, E⃗, F⃗, etc.) before escaping
  const withVecTokens = raw
    .replace(/\\vec\{([A-Za-z0-9_']+)\}/g, '@@VEC_START@@$1@@VEC_END@@')
    .replace(/([A-Za-z])\u20D7/g, '@@VEC_START@@$1@@VEC_END@@');
  let html = escMath(withVecTokens);
  html = html.replace(/@@VEC_START@@(.*?)@@VEC_END@@/g, '<span class="math-vec">$1</span>');
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  return html;
}

function formatAiChatMarkdownHtml(rawText: string): string {
  const lines = String(rawText || '').replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let inUl = false;
  let inOl = false;
  const closeLists = () => {
    if (inUl) {
      out.push('</ul>');
      inUl = false;
    }
    if (inOl) {
      out.push('</ol>');
      inOl = false;
    }
  };
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      closeLists();
      continue;
    }
    if (/^#{1,4}\s+/.test(line)) {
      closeLists();
      out.push(`<h4>${formatAiInlineMarkdown(line.replace(/^#{1,4}\s+/, ''))}</h4>`);
      continue;
    }
    if (/^[-•*]\s+/.test(line)) {
      if (inOl) {
        out.push('</ol>');
        inOl = false;
      }
      if (!inUl) {
        out.push('<ul>');
        inUl = true;
      }
      out.push(`<li>${formatAiInlineMarkdown(line.replace(/^[-•*]\s+/, ''))}</li>`);
      continue;
    }
    if (/^\d+[.)]\s+/.test(line)) {
      if (inUl) {
        out.push('</ul>');
        inUl = false;
      }
      if (!inOl) {
        out.push('<ol>');
        inOl = true;
      }
      out.push(`<li>${formatAiInlineMarkdown(line.replace(/^\d+[.)]\s+/, ''))}</li>`);
      continue;
    }
    closeLists();
    out.push(`<p>${formatAiInlineMarkdown(line)}</p>`);
  }
  closeLists();
  return out.join('') || `<p>${escMath(rawText)}</p>`;
}









function extractTextInsideScreenRect(crop: { x: number; y: number; w: number; h: number }): string {
  const left = crop.x;
  const top = crop.y;
  const right = crop.x + crop.w;
  const bottom = crop.y + crop.h;

  const rectIntersects = (r: DOMRect): boolean => {
    if (r.width <= 0 || r.height <= 0) return false;
    const overlapW = Math.min(right, r.right) - Math.max(left, r.left);
    const overlapH = Math.min(bottom, r.bottom) - Math.max(top, r.top);
    if (overlapW <= 0 || overlapH <= 0) return false;
    const minArea = Math.max(1, Math.min(r.width * r.height, crop.w * crop.h));
    return overlapW * overlapH >= minArea * 0.25 || (overlapW >= 6 && overlapH >= 6);
  };

  interface Fragment {
    text: string;
    top: number;
    left: number;
  }
  const fragments: Fragment[] = [];
  const rootEl = document.getElementById('mainViewport') || document.body;
  const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
  const range = document.createRange();

  let node: Node | null = walker.nextNode();
  while (node) {
    const raw = node.textContent || '';
    if (raw.trim()) {
      const parent = node.parentElement;
      if (
        parent &&
        !parent.closest('.screen-crop-overlay, .floating-ai-panel, .floating-ai-bubble, .nav-drawer-backdrop, script, style, noscript')
      ) {
        const style = window.getComputedStyle(parent);
        if (style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity || '1') > 0) {
          range.selectNodeContents(node);
          const fullRect = range.getBoundingClientRect();
          if (rectIntersects(fullRect)) {
            const fullyInside =
              fullRect.left >= left - 4 &&
              fullRect.right <= right + 4 &&
              fullRect.top >= top - 4 &&
              fullRect.bottom <= bottom + 4;
            if (fullyInside) {
              fragments.push({ text: raw.replace(/\s+/g, ' ').trim(), top: fullRect.top, left: fullRect.left });
            } else {
              // Extract strictly the words inside the crop rectangle
              const tokenRegex = /\S+/g;
              let m: RegExpExecArray | null = tokenRegex.exec(raw);
              const matchedWords: string[] = [];
              let firstTop = fullRect.top;
              let firstLeft = fullRect.left;
              while (m) {
                range.setStart(node, m.index);
                range.setEnd(node, m.index + m[0].length);
                const wRect = range.getBoundingClientRect();
                if (rectIntersects(wRect)) {
                  if (matchedWords.length === 0) {
                    firstTop = wRect.top;
                    firstLeft = wRect.left;
                  }
                  matchedWords.push(m[0]);
                }
                m = tokenRegex.exec(raw);
              }
              if (matchedWords.length > 0) {
                fragments.push({ text: matchedWords.join(' '), top: firstTop, left: firstLeft });
              }
            }
          }
        }
      }
    }
    node = walker.nextNode();
  }

  // Also check form textareas/inputs or labeled diagrams strictly inside the selection
  rootEl.querySelectorAll<HTMLTextAreaElement | HTMLInputElement>('textarea, input[type="text"]').forEach((field) => {
    if (field.closest('.floating-ai-panel, .screen-crop-overlay')) return;
    const val = field.value.trim();
    if (!val) return;
    const r = field.getBoundingClientRect();
    if (rectIntersects(r)) {
      fragments.push({ text: val, top: r.top, left: r.left });
    }
  });

  if (fragments.length === 0) return '';

  const isUrduSample = containsUrduScript(fragments.map((f) => f.text).join(' '));
  fragments.sort((a, b) => {
    if (Math.abs(a.top - b.top) > 10) return a.top - b.top;
    return isUrduSample ? b.left - a.left : a.left - b.left;
  });

  const lines: string[] = [];
  let curLine: string[] = [];
  let lastTop = fragments[0].top;
  for (const frag of fragments) {
    if (Math.abs(frag.top - lastTop) > 12) {
      if (curLine.length) lines.push(curLine.join(' '));
      curLine = [frag.text];
      lastTop = frag.top;
    } else {
      curLine.push(frag.text);
    }
  }
  if (curLine.length) lines.push(curLine.join(' '));
  return lines.join('\n').trim().slice(0, 1400);
}




function renderCleanAiIconSvg(size = 18): string {
  return `<svg class="ai-clean-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 2.4L14.42 9.08L21.1 11.5L14.42 13.92L12 20.6L9.58 13.92L2.9 11.5L9.58 9.08L12 2.4Z" fill="currentColor"/><path d="M18.9 3.4L19.78 5.62L22 6.5L19.78 7.38L18.9 9.6L18.02 7.38L15.8 6.5L18.02 5.62L18.9 3.4Z" fill="currentColor" opacity="0.88"/></svg>`;
}

function renderNavDrawerHtml(): string {
  return shellModalsMod.renderNavDrawerHtml(shellModalsDeps());
}

function renderPreExamIntegrityModalHtml(): string {
  return shellModalsMod.renderPreExamIntegrityModalHtml(state, ui);
}

function getScoreTierMeta(pct: number): { cls: 'high' | 'mid' | 'low'; label: string } {
  return getScoreTierMetaPure(pct, ui);
}

function formatHistoryTimestamp(entry: TestHistoryEntry): string {
  return formatHistoryTimestampPure(entry, state.settings.studyMedium);
}

function practiceLaunchersDeps(): PracticeLaunchersDeps {
  return {
    state,
    ui,
    triggerCompletionPop,
    requestLaunchExamSession,
    isSubjectEnabled,
    startCustomTest,
    ensureSubjectLoaded,
    ensurePracticeExtraBankLoaded,
    ensureTopicTaxonomyLoaded,
    buildQuestionPoolSession,
    getSeenTimestamp,
    sortByAntiRepetition,
    recordSeenBatch,
    recordTodayStudyActivity,
  };
}

const retryWrongQuestionsFromHistory = (entryId: string): void =>
  retryWrongQuestionsFromHistoryCore(practiceLaunchersDeps(), entryId);
const practiceWeakChaptersFromAnalytics = (): Promise<void> =>
  practiceWeakChaptersFromAnalyticsCore(practiceLaunchersDeps());

// Test History & Analytics Modal lazy loader (./ui/historyAnalyticsModal.ts)
export type HistoryAnalyticsModalShellFns = {
  getVisibleSubjects: typeof getVisibleSubjects;
  isSubjectEnabled: typeof isSubjectEnabled;
  resolveSubjPoints: typeof resolveSubjPoints;
  resolveSubjQuestion: typeof resolveSubjQuestion;
  ui: typeof ui;
  useEnglishFor: typeof useEnglishFor;
};

function historyAnalyticsModalDeps(): HistoryAnalyticsModalDeps {
  return {
    getVisibleSubjects,
    isSubjectEnabled,
    resolveSubjPoints,
    resolveSubjQuestion,
    state,
    ui,
    useEnglishFor,
  };
}

let historyAnalyticsModalModule: typeof import('./ui/historyAnalyticsModal') | null = null;
let historyAnalyticsModalLoading: Promise<void> | null = null;

function getHistoryAnalyticsModalModule(): typeof import('./ui/historyAnalyticsModal') | null {
  if (!historyAnalyticsModalModule && !historyAnalyticsModalLoading) {
    historyAnalyticsModalLoading = import('./ui/historyAnalyticsModal')
      .then((m) => { historyAnalyticsModalModule = m; })
      .catch(() => {})
      .finally(() => {
        historyAnalyticsModalLoading = null;
        if (historyAnalyticsModalModule) renderApp();
      });
  }
  return historyAnalyticsModalModule;
}

function prewarmHistoryAnalyticsModal(): void {
  if (!historyAnalyticsModalModule && !historyAnalyticsModalLoading) {
    historyAnalyticsModalLoading = import('./ui/historyAnalyticsModal')
      .then((m) => { historyAnalyticsModalModule = m; })
      .catch(() => {})
      .finally(() => { historyAnalyticsModalLoading = null; });
  }
}

function renderTestHistoryAnalyticsModalHtml(): string {
  if (!state.testHistoryHubOpen) return '';
  const mod = getHistoryAnalyticsModalModule();
  if (!mod) {
    return `<div class="th-fullscreen-page no-print" id="testHistoryHubPage"><div class="panel-card" style="margin:24px;">⏳ ${ui('Loading Test History & Analytics…', 'टेस्ट इतिहास व विश्लेषण लोड हो रहा है…')}</div></div>`;
  }
  return mod.renderTestHistoryAnalyticsModalHtml(historyAnalyticsModalDeps());
}

// Study Tool Modals (Snap-to-Flashcard, Chapter Terminology Flashcards,
// Formula Pocket Sheet) lazy loader (./ui/studyToolModals.ts)
export type StudyToolModalsShellFns = {
  containsUrduScript: typeof containsUrduScript;
  formatSubjectDisplayName: typeof formatSubjectDisplayName;
  formatSubjectOptionLabel: typeof formatSubjectOptionLabel;
  getVisibleSubjects: typeof getVisibleSubjects;
  ui: typeof ui;
  uiCount: typeof uiCount;
  useEnglishFor: typeof useEnglishFor;
};

function studyToolModalsDeps(): StudyToolModalsDeps {
  return {
    containsUrduScript,
    formatSubjectDisplayName,
    formatSubjectOptionLabel,
    getVisibleSubjects,
    state,
    ui,
    uiCount,
    useEnglishFor,
  };
}

let studyToolModalsModule: typeof import('./ui/studyToolModals') | null = null;
let studyToolModalsLoading: Promise<void> | null = null;

function getStudyToolModalsModule(): typeof import('./ui/studyToolModals') | null {
  if (!studyToolModalsModule && !studyToolModalsLoading) {
    studyToolModalsLoading = import('./ui/studyToolModals')
      .then((m) => { studyToolModalsModule = m; })
      .catch(() => {})
      .finally(() => {
        studyToolModalsLoading = null;
        if (studyToolModalsModule) renderApp();
      });
  }
  return studyToolModalsModule;
}

function renderSnapFlashcardModalHtml(): string {
  if (!state.snapFlashcardModalOpen) return '';
  const mod = getStudyToolModalsModule();
  return mod ? mod.renderSnapFlashcardModalHtml(studyToolModalsDeps()) : '';
}

function renderChapterFlashcardsModalHtml(): string {
  if (!state.chapterFlashcardsOpen) return '';
  const mod = getStudyToolModalsModule();
  return mod ? mod.renderChapterFlashcardsModalHtml(studyToolModalsDeps()) : '';
}

function renderFormulaPocketSheetModalHtml(): string {
  if (!state.formulaSheetModalOpen) return '';
  const mod = getStudyToolModalsModule();
  if (!mod) {
    return `<div class="modal-backdrop no-print" id="formulaSheetBackdrop"><div class="modal-panel" style="max-width:420px;"><div style="padding:20px;text-align:center;">⏳ ${ui('Loading Formula Pocket Sheet…', 'फ़ॉर्मूला पॉकेट शीट लोड हो रही है…')}</div></div></div>`;
  }
  return mod.renderFormulaPocketSheetModalHtml(studyToolModalsDeps());
}

// ==================== CHAPTER FOCUS TRACKER & 10-Q QUIZ DELEGATES ====================
function focusTrackerDeps(): focusTrackerMod.FocusTrackerDeps {
  return {
    state,
    ui,
    getNativeBridge,
    queueFirebaseVaultSync,
    recordTodayStudyActivity,
    syncMyStudyXpWeb,
    triggerCompletionPop,
    renderApp,
  };
}

const persistFocusTrackerStore = () => focusTrackerMod.persistFocusTrackerStore(focusTrackerDeps());
const getChapterFocusStat = (subjectId: string, chapterId: number) =>
  focusTrackerMod.getChapterFocusStat(state, subjectId, chapterId);
const stopFocusTimerInterval = () => focusTrackerMod.stopFocusTimerInterval(focusTrackerDeps());
const logChapterFocusSession = (autoCompleted: boolean) =>
  focusTrackerMod.logChapterFocusSession(focusTrackerDeps(), autoCompleted);
const startFocusCountdown = (subjectId: string, chapterId: number, chapterTitle: string) =>
  focusTrackerMod.startFocusCountdown(focusTrackerDeps(), subjectId, chapterId, chapterTitle);
const renderChapterFocusBarHtml = (subjectId: string, chapterId: number, chapterTitle: string) =>
  focusTrackerMod.renderChapterFocusBarHtml(focusTrackerDeps(), subjectId, chapterId, chapterTitle);

function chapterQuizDeps(): chapterQuizMod.ChapterQuizDeps {
  return {
    state,
    ui,
    useEnglishFor,
    resolveQuestionSubTopic,
    recordTopicAttempt,
    clearQuickRevMistake,
    recordQuickRevMistake,
    recordTodayStudyActivity,
    syncMyStudyXpWeb,
    triggerCompletionPop,
    ensureSubjectLoaded,
    warmRevisionAssets,
    renderApp,
  };
}

const buildChapter10QuestionQuiz = (subjectId: string, chapter: ChapterModel) =>
  chapterQuizMod.buildChapter10QuestionQuiz(chapterQuizDeps(), subjectId, chapter);
const evaluateChapterQuizPick = (session: ChapterQuizSession, qIdx: number, optIdx: number) =>
  chapterQuizMod.evaluateChapterQuizPick(chapterQuizDeps(), session, qIdx, optIdx);
const finalizeChapterQuizSession = (session: ChapterQuizSession) =>
  chapterQuizMod.finalizeChapterQuizSession(chapterQuizDeps(), session);
const renderChapterQuizBodyHtml = (session: ChapterQuizSession, isModal: boolean) =>
  chapterQuizMod.renderChapterQuizBodyHtml(chapterQuizDeps(), session, isModal);
const openChapterQuiz = (subjectId: string, chapterId: number, asModal: boolean) =>
  chapterQuizMod.openChapterQuiz(chapterQuizDeps(), subjectId, chapterId, asModal);
const renderChapterQuizModalHtml = () => chapterQuizMod.renderChapterQuizModalHtml(chapterQuizDeps());

function communityControllerDeps(): CommunityControllerDeps {
  return {
    state,
    renderApp,
    getNativeBridge,
    closeAllTopBarSheets,
  };
}

const computeWebStudyXp = (): StudyXpBreakdown => computeWebStudyXpCore(state);
const syncMyStudyXpWeb = (force = false): Promise<void> => syncMyStudyXpWebCore(state, force);
const dismissLiveTestPopup = (eventId: string): void => dismissLiveTestPopupCore(state, eventId);
const maybeTriggerLiveTestPopup = (comm: LiveCommunityState, forceOpen = false): void =>
  maybeTriggerLiveTestPopupCore(state, comm, forceOpen);
const requestLeaderboardRefresh = (): void => requestLeaderboardRefreshCore(communityControllerDeps());
const isAnyModalOrInteractiveOverlayOpen = (): boolean => isAnyModalOrInteractiveOverlayOpenCore(state);
const requestCommunityStateRefresh = (forcePopup = false): void =>
  requestCommunityStateRefreshCore(communityControllerDeps(), forcePopup);

// ==================== PURE FIREBASE DISTRIBUTED AUTH, BYOB VAULT & RBAC CONTROLLER ====================
function firebaseCloudControllerDeps(): FirebaseCloudControllerDeps {
  return {
    state,
    ui,
    renderApp,
    getNativeBridge,
    isChapterCompleted,
    isAnyModalOrInteractiveOverlayOpen,
    saveSettings,
    applyDocumentTheme,
    stopFocusTimerInterval,
    loadAppVersionInfo,
    getFrontPageRole,
    loadOfficialNotices,
    runSilentPostSetupOtaSync,
    createNativeNoticeFetcher,
    isNoticeAutofetchActive,
    getActiveStudentProfileScope,
    requestCommunityStateRefresh,
    getVisibleSubjects,
    ensureFirebaseCloudModals,
    closeAllTopBarSheets,
    rehydrateViewAsRoleFromStorage,
    readViewAsPerspectiveId,
    startOwnUninstallLockListener,
    startAuthSettingsListener,
    startCustomRolesListener,
    startUpdateRouterListener,
    startFeatureControlsListener,
    startAdminUninstallQueueListener,
  };
}

const computeDualProgressSummary = (): DualProgressSummary =>
  computeDualProgressSummaryCore(firebaseCloudControllerDeps());
const buildCurrentVaultPushPayload = () =>
  buildCurrentVaultPushPayloadCore(firebaseCloudControllerDeps());
const queueFirebaseVaultSync = (): void => queueFirebaseVaultSyncCore(firebaseCloudControllerDeps());
const absorbRemoteVaultSnapshotIntoAppState = (snap: StudentVaultSnapshot): void =>
  absorbRemoteVaultSnapshotIntoAppStateCore(firebaseCloudControllerDeps(), snap);
const buildFirebaseUiCtx = (): FirebaseUiContext =>
  buildFirebaseUiCtxCore(firebaseCloudControllerDeps());
const handleGoogleMasterSignIn = (): Promise<void> =>
  handleGoogleMasterSignInCore(firebaseCloudControllerDeps());
const handleGoogleMasterSignOut = (): Promise<void> =>
  handleGoogleMasterSignOutCore(firebaseCloudControllerDeps());
const scheduleBackgroundContentPrefetch = (uid: string): void =>
  scheduleBackgroundContentPrefetchCore(firebaseCloudControllerDeps(), uid);
const startMasterFirebaseAuthListener = (): void =>
  startMasterFirebaseAuthListenerCore(firebaseCloudControllerDeps(), stopAuthenticatedCloudListeners);
const openTopperLoungeModal = (
  initialTab: 'leaderboard' | 'hard_mock' | 'notes' = 'leaderboard',
): Promise<void> => openTopperLoungeModalCore(firebaseCloudControllerDeps(), initialTab);
const refreshTopperLeaderboard = (): Promise<void> =>
  refreshTopperLeaderboardCore(firebaseCloudControllerDeps());
const openMentorHubModal = (): Promise<void> => openMentorHubModalCore(firebaseCloudControllerDeps());
const refreshMentorDistrictRoster = (): Promise<void> =>
  refreshMentorDistrictRosterCore(firebaseCloudControllerDeps());
const closeVaultInspectorCleanly = (): Promise<void> =>
  closeVaultInspectorCleanlyCore(firebaseCloudControllerDeps());
const loadAdminCrashReports = (): Promise<void> =>
  loadAdminCrashReportsCore(firebaseCloudControllerDeps());
const loadAdminAuditLogs = (): Promise<void> =>
  loadAdminAuditLogsCore(firebaseCloudControllerDeps());
const loadAdminDeletionRequests = (): Promise<void> =>
  loadAdminDeletionRequestsCore(firebaseCloudControllerDeps());
const loadAdminTeamRooms = (): Promise<void> => loadAdminTeamRoomsCore(firebaseCloudControllerDeps());
const openAdminDashboardModal = (): Promise<void> =>
  openAdminDashboardModalCore(firebaseCloudControllerDeps());
const loadAdminUsersPageAt = (pageIdx: number): Promise<void> =>
  loadAdminUsersPageAtCore(firebaseCloudControllerDeps(), pageIdx);

function bindFirebaseCloudEvents(): void {
  firebaseCloudEventsMod.bindFirebaseCloudEvents({
    state,
    ui,
    renderApp,
    handleGoogleMasterSignIn,
    handleGoogleMasterSignOut,
    openTopperLoungeModal,
    openMentorHubModal,
    openAdminDashboardModal,
    applyViewAsPerspective,
    bootstrapPublicAppConfigOnce,
    loadAdminUsersPageAt,
    loadAdminCrashReports,
    rehydrateViewAsRoleFromStorage,
    scheduleBackgroundContentPrefetch,
    getNativeBridge,
    openModal,
    openChapterQuiz,
    refreshMentorDistrictRoster,
    triggerCompletionPop,
    ensureSubjectLoaded,
    recordQuickRevMistake,
    mainTeamTransport,
    requestExamPackDocBind,
    ensureExamPackUiLoaded,
    getExamPackUiModule: () => examPackUiModule,
    getJeeOfficialFeedCache: () => jeeOfficialFeedCache,
    setJeeOfficialFeedCache: (feed) => { jeeOfficialFeedCache = feed; },
    getNeetOfficialFeedCache: () => neetOfficialFeedCache,
    setNeetOfficialFeedCache: (feed) => { neetOfficialFeedCache = feed; },
    fetchOfficialFeedJson,
    loadAttempts,
    loadExamDates,
    getNoticesPageModule,
    noticesPageDeps,
    loadFeedNoticesSeen,
    saveFeedNoticesSeen,
    saveSeenNoticeIds,
    loadAdminTeamRooms,
    loadOfficialNotices,
    refreshTopperLeaderboard,
    launchCommunityTestEvent,
    closeVaultInspectorCleanly,
    loadAdminDeletionRequests,
    loadAdminAuditLogs,
    buildCurrentVaultPushPayload,
    enforceAllowedThemeIfNeeded,
    absorbRemoteVaultSnapshotIntoAppState,
    queueFirebaseVaultSync,
  });
}

const openLeaderboardModal = (scope?: LeaderboardScope, eventId = ''): void =>
  openLeaderboardModalCore(communityControllerDeps(), scope, eventId);
const launchCommunityTestEvent = (opts: {
  eventId?: string;
  title: string;
  subjectId: string;
  chaptersCsv?: string;
  pattern?: string;
  questionCount?: number;
  durationMinutes: number;
  isLiveMega: boolean;
}): Promise<void> => launchCommunityTestEventCore(practiceLaunchersDeps(), opts);
const formatLiveWindowRemaining = (endsAtIso: string): string => formatLiveWindowRemainingCore(ui, endsAtIso);

// Lazy loader for Community, Leaderboard, Streak, XP & Target Setup modals (./ui/communityAndStatsModals.ts)
export type CommunityAndStatsModalsShellFns = {
  buildDueTodayQueue: typeof buildDueTodayQueue;
  computeWebStudyXp: typeof computeWebStudyXp;
  formatLiveWindowRemaining: typeof formatLiveWindowRemaining;
  formatSubjectDisplayName: typeof formatSubjectDisplayName;
  getAutoShuffledTargetSubject: typeof getAutoShuffledTargetSubject;
  getDailyProgressToday: typeof getDailyProgressToday;
  getTargetLayerLabel: typeof getTargetLayerLabel;
  getTodayTargetStatus: typeof getTodayTargetStatus;
  getVisibleSubjects: typeof getVisibleSubjects;
  isChapterCompleted: typeof isChapterCompleted;
  ui: typeof ui;
  useEnglishFor: typeof useEnglishFor;
};

function communityAndStatsModalsDeps(): CommunityAndStatsModalsDeps {
  return {
    buildDueTodayQueue,
    computeWebStudyXp,
    formatLiveWindowRemaining,
    formatSubjectDisplayName,
    getAutoShuffledTargetSubject,
    getDailyProgressToday,
    getTargetLayerLabel,
    getTodayTargetStatus,
    getVisibleSubjects,
    isChapterCompleted,
    state,
    ui,
    useEnglishFor,
  };
}

let communityAndStatsModalsModule: typeof import('./ui/communityAndStatsModals') | null = null;
let communityAndStatsModalsLoading: Promise<void> | null = null;

function getCommunityAndStatsModalsModule(): typeof import('./ui/communityAndStatsModals') | null {
  if (!communityAndStatsModalsModule && !communityAndStatsModalsLoading) {
    communityAndStatsModalsLoading = import('./ui/communityAndStatsModals')
      .then((m) => { communityAndStatsModalsModule = m; })
      .catch(() => {})
      .finally(() => {
        communityAndStatsModalsLoading = null;
        if (communityAndStatsModalsModule) renderApp();
      });
  }
  return communityAndStatsModalsModule;
}

function renderLiveTestPopupModalHtml(): string {
  if (!state.livePopupOpen) return '';
  const mod = getCommunityAndStatsModalsModule();
  return mod ? mod.renderLiveTestPopupModalHtml(communityAndStatsModalsDeps()) : '';
}

function renderCommunityLiveBannersHtml(): string {
  const comm = state.communityState;
  const bc = comm.broadcastNotice;
  const ev = comm.activeLiveEvent;
  const mods = comm.modularTests || [];
  let out = '';

  if (bc && bc.is_active && (bc.title || bc.message)) {
    out += `
      <section class="community-broadcast-banner" role="status">
        <div class="community-bc-icon">📢</div>
        <div style="flex:1;min-width:0;">
          <div class="community-bc-title">${esc(bc.title || ui('Announcement', 'सूचना'))}</div>
          ${bc.message ? `<div class="community-bc-msg">${esc(bc.message)}</div>` : ''}
        </div>
      </section>
    `;
  }

  if (ev && ev.is_active) {
    const rem = formatLiveWindowRemaining(ev.ends_at);
    const evSubId = ev.subject_id || 'biology';
    const evSubObj = state.subjectsIndex.find((s) => s.id === evSubId);
    const evSubLbl = evSubObj ? formatSubjectDisplayName(evSubObj) : evSubId.toUpperCase();
    const rawEvChs = (ev.chapters_csv || '').split(',').map((s) => Number(s.trim())).filter((n) => Number.isFinite(n) && n > 0);
    const evTotChs = rawEvChs.length > 0 ? rawEvChs.length : (evSubObj?.chapterSummaries || []).length;
    out += `
      <section class="live-mega-banner" aria-label="${ui('Live Test', 'लाइव टेस्ट')}">
        <div class="live-mega-head">
          <span class="live-mega-pulse">🔴 ${ui('LIVE TEST NOW', 'अभी लाइव टेस्ट चालू')}</span>
          ${rem ? `<span class="live-mega-timer">⏱ ${esc(rem)} ${ui('left', 'शेष')}</span>` : ''}
        </div>
        <div class="live-mega-title">${esc(ev.title)}</div>
        <div class="live-mega-meta">${esc(evSubLbl)} · ${evTotChs} ${ui('Ch', 'अध्याय')} · ${ev.duration_minutes} ${ui('min', 'मिनट')} · ${ui('All-Bihar Live Ranking', 'अखिल बिहार लाइव रैंक')}</div>
        <div class="live-mega-actions">
          <button type="button" class="btn btn-primary btn-sm" id="btnJoinLiveMegaTest">🚀 ${ui('Join Live Test Now', 'अभी लाइव टेस्ट शुरू करें')}</button>
          <button type="button" class="btn btn-sm" id="btnLiveMegaOpenSyllabus">📋 ${ui('Test Syllabus', 'टेस्ट सिलेबस')}</button>
          <button type="button" class="btn btn-sm sb-live-btn" id="btnReopenLivePopupBanner">🔔 ${ui('Live Alert', 'लाइव अलर्ट')}</button>
          <button type="button" class="btn btn-sm" id="btnEndLiveMegaBanner" title="${ui('End live test alert', 'लाइव टेस्ट समाप्त करें')}">⏹ ${ui('End', 'रोकें')}</button>
        </div>
      </section>
    `;
  }

  if (mods.length > 0) {
    out += `
      <section class="modular-tests-strip">
        <div class="modular-tests-head">📅 ${ui('Upcoming & Live Subject Tests', 'आगामी और लाइव विषय टेस्ट')} (${mods.length})</div>
        <div class="modular-tests-list" style="display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:6px;-webkit-overflow-scrolling:touch;">
          ${mods.map((m) => `
            <div class="modular-test-card" style="flex:0 0 260px;scroll-snap-align:start;">
              <div style="min-width:0;flex:1;">
                <div style="font-weight:800;font-size:12.6px;color:var(--ink);">${esc(m.title)}</div>
                <div style="font-size:11px;color:var(--muted);">${esc(m.subject_id.toUpperCase())} · ${m.question_count} Qs · ${m.duration_minutes} min</div>
              </div>
              <button type="button" class="btn btn-sm btn-primary" data-launch-modular-test="${esc(m.id)}">▶ ${ui('Start', 'शुरू')}</button>
            </div>
          `).join('')}
        </div>
      </section>
    `;
  }

  return out;
}

function renderLiveTestSyllabusModalHtml(): string {
  if (!state.liveTestSyllabusModalOpen) return '';
  const mod = getCommunityAndStatsModalsModule();
  return mod ? mod.renderLiveTestSyllabusModalHtml(communityAndStatsModalsDeps()) : '';
}

function renderLeaderboardModalHtml(): string {
  if (!state.leaderboardModalOpen) return '';
  const mod = getCommunityAndStatsModalsModule();
  return mod ? mod.renderLeaderboardModalHtml(communityAndStatsModalsDeps()) : '';
}

function renderStreakBreakdownModalHtml(): string {
  if (!state.streakModalOpen) return '';
  const mod = getCommunityAndStatsModalsModule();
  return mod ? mod.renderStreakBreakdownModalHtml(communityAndStatsModalsDeps()) : '';
}

function renderXpBreakdownModalHtml(): string {
  if (!state.xpBreakdownModalOpen) return '';
  const mod = getCommunityAndStatsModalsModule();
  return mod ? mod.renderXpBreakdownModalHtml(communityAndStatsModalsDeps()) : '';
}

function renderTargetSetupModalHtml(): string {
  if (!state.targetModalOpen) return '';
  const mod = getCommunityAndStatsModalsModule();
  return mod ? mod.renderTargetSetupModalHtml(communityAndStatsModalsDeps()) : '';
}

function isAuthGateRequired(): boolean {
  return state.fb.authReady && !state.fb.profile && !state.fb.authProfileFetchFailed && !state.guestPreview;
}

function authGateDeps(): authGateMod.AuthGateDeps {
  return {
    state,
    ui,
    renderApp,
    renderGetAndroidAppCardHtml,
    isEyeShieldOn,
    applyEyeShield,
    saveSettings,
    applyDocumentTheme,
    getVisibleSubjects,
    isSubjectEnabled,
    handleGoogleMasterSignIn,
  };
}

function renderAuthProfileRetryHtml(): string {
  return authGateMod.renderAuthProfileRetryHtml({ state, ui });
}

function renderAuthGateHtml(): string {
  return authGateMod.renderAuthGateHtml({
    state,
    ui,
    isEyeShieldOn,
    renderGetAndroidAppCardHtml,
  });
}

function renderCookieConsentBannerHtml(): string {
  return renderCookieConsentBannerHtmlUi(ui);
}

function renderGuardianConsentPromptModalHtml(): string {
  return onboardingWizardModalMod.renderGuardianConsentPromptModalHtml(state, ui);
}

function bindAuthGateEvents(): void {
  authGateMod.bindAuthGateEvents(authGateDeps());
}

function renderOnboardingWizardModalHtml(): string {
  return onboardingWizardModalMod.renderOnboardingWizardModalHtml(state);
}

const launchLayeredTargetPractice = (
  subjectId: string,
  chapterIds: number[],
  topicIds: string[] = [],
  subTopicIds: string[] = [],
): Promise<void> => launchLayeredTargetPracticeCore(practiceLaunchersDeps(), subjectId, chapterIds, topicIds, subTopicIds);

function rerenderPreservingScroll(selector: string): void {
  const prevScrollTop = document.querySelector<HTMLElement>(selector)?.scrollTop ?? 0;
  renderApp();
  const nextEl = document.querySelector<HTMLElement>(selector);
  if (nextEl && prevScrollTop > 0) {
    nextEl.scrollTop = prevScrollTop;
  }
}

// ---------------------------------------------------------------------------
// renderApp re-entrancy coalescing guard
// A single event path can trigger renderApp() several times synchronously.
// Instead of tearing the DOM down and re-binding N times, a nested call is
// coalesced into ONE trailing re-render (queued, never dropped, so the final
// DOM always reflects the latest state). No render is lost.
// ---------------------------------------------------------------------------
let renderAppInFlight = false;
let renderAppQueued = false;
// Last XP value pushed to the native top-bar badge; guards the JNI bridge call
// so it only fires when the value actually changes (not on every dashboard render).
let lastSyncedTopBarXp: number | null = null;

function renderApp(): void {
  if (renderAppInFlight) {
    renderAppQueued = true;
    return;
  }
  renderAppInFlight = true;
  try {
    renderAppInner();
  } finally {
    renderAppInFlight = false;
  }
  if (renderAppQueued) {
    renderAppQueued = false;
    renderApp();
  }
}

function renderAppInner(): void {
  const root = document.getElementById('app');
  if (!root) return;

  // Preserve viewport & open modal scroll positions so re-renders never jump back to top
  const prevMainScrollTop = document.getElementById('mainViewport')?.scrollTop ?? 0;
  const prevSettingsScrollTop = document.querySelector<HTMLElement>('.settings-modal .modal-body')?.scrollTop ?? 0;
  const prevDrawerScrollTop = document.querySelector<HTMLElement>('.nav-drawer-body')?.scrollTop ?? 0;
  const prevHorizontalRails = captureHorizontalScrolls(root);

  const frontRoleHeader = getFrontPageRole();
  const isStudentFacingHeader = frontRoleHeader === 'student' || frontRoleHeader === 'topper';
  if (!isStudentFacingHeader && state.tab !== 'dashboard') {
    state.tab = 'dashboard';
  }

  const isDirectExam = Boolean(state.activeTest?.directFromDashboard);
  const isLiveExamActive =
    Boolean(state.activeTest && !state.activeTest.submitted) && (state.tab === 'tests' || isDirectExam);
  // Guest preview keeps the shell minimal: no streak/XP/leaderboard clutter and
  // only the tab the visitor asked to preview (plus Home).
  const isGuestMode = state.guestPreview && !state.fb.profile;
  if (lastSyncedNativeExamMode !== isLiveExamActive) {
    lastSyncedNativeExamMode = isLiveExamActive;
    if (!isLiveExamActive) {
      exitExamLockShield();
    }
    try {
      getNativeBridge()?.setExamMode?.(isLiveExamActive);
    } catch {
      // ignore web preview
    }
  }

  // No blocking "Checking session…" splash: the gate renders instantly and the
  // Firebase session resolves in the background (signed-in users land on the
  // dashboard as soon as the profile arrives, same as before but without the spinner).
  if (!state.fb.authReady && !state.guestPreview) {
    root.innerHTML = renderAuthGateHtml();
    bindAuthGateEvents();
    return;
  }

  if (isAuthGateRequired()) {
    root.innerHTML = renderAuthGateHtml();
    bindAuthGateEvents();
    return;
  }

  if (state.fb.authReady && !state.fb.profile && state.fb.authProfileFetchFailed && state.fb.signedInUid && !state.guestPreview) {
    root.innerHTML = renderAuthProfileRetryHtml();
    document.getElementById('btnRetryAuthProfile')?.addEventListener('click', () => {
      state.fb.authProfileFetchFailed = false;
      state.fb.authError = '';
      state.fb.authReady = false;
      vaultAndAuthSyncMod.stopMasterFirebaseAuthListener();
      renderApp();
      startMasterFirebaseAuthListener();
    });
    document.getElementById('btnRetryAuthGuest')?.addEventListener('click', () => {
      state.guestPreview = true;
      state.tab = 'notes';
      renderApp();
    });
    document.getElementById('btnRetryAuthSignOut')?.addEventListener('click', () => {
      state.fb.authProfileFetchFailed = false;
      void handleGoogleMasterSignOut();
    });
    return;
  }

  if (state.tab === 'tests') prewarmCbtExam();
  if (state.tab === 'tests' || state.testHistoryHubOpen) {
    prewarmPrintExports();
    prewarmHistoryAnalyticsModal();
  }

  const viewportHtml =
    state.activeTest && (state.tab === 'tests' || isDirectExam)
      ? renderLiveCbtHtml(state.activeTest)
      : state.tab === 'dashboard'
        ? renderDashboardTabHtml()
        : state.tab === 'notes'
          ? (getNotesTabModule()?.renderNotesTabHtml(notesTabDeps()) ?? renderNotesTabLoadingHtml())
          : state.tab === 'revision'
            ? (getRevisionTabModule()?.renderRevisionTabHtml(revisionTabDeps()) ?? renderRevisionTabLoadingHtml())
            : state.tab === 'notices'
              ? (getNoticesPageModule()?.renderNoticesPageHtml(noticesPageDeps()) ?? renderNoticesPageLoadingHtml())
              : `${renderBoardAnalysisHtml()}${getTestsTabModule()?.renderTestsTabHtml(testsTabDeps()) ?? renderTestsTabLoadingHtml()}`;

  const fullScreenCls = state.tab === 'notes' && state.notesViewMode === 'reader' && state.notesFullScreen ? ' notes-fullscreen' : '';
  const printFriendlyCls = state.tab === 'notes' && state.notesViewMode === 'reader' && state.notesPrintFriendly ? ' notes-print-friendly' : '';
  const examFullscreenCls = isLiveExamActive ? ' cbt-fullscreen-exam' : '';
  if (isLiveExamActive) {
    document.body.setAttribute('data-exam-theme', state.cbtExamTheme);
    applyCbtExamThemeInPlace(state.cbtExamTheme, true);
  } else {
    const hadExamTheme = document.body.hasAttribute('data-exam-theme');
    document.body.removeAttribute('data-exam-theme');
    if (hadExamTheme) {
      applyDocumentTheme(state.settings.themeMode, state.settings.accentColor, state.settings.uiScale, true);
    }
  }
  const unreadNotices = getUnreadNoticesCount();

  // Top Header Rule: Shown ONLY on main Dashboard (or Guest mode) and NEVER during active CBT Exam or direct post-submit review
  const showTopBar = !isLiveExamActive && (state.tab === 'dashboard' || isGuestMode) && !(isDirectExam && state.activeTest);
  const needsHeaderMetrics = showTopBar && !isGuestMode && isStudentFacingHeader;
  const dashKpiForHeader = needsHeaderMetrics
    ? computeDashboardStats({
        history: state.analytics.history || [],
        chapterStats: state.analytics.chapterStats || {},
        streakDays: state.analytics.streakDays || 1,
        effectiveStreakDays: state.streakFreezeInfo?.effectiveStreakDays || 1,
      })
    : null;
  const streakCountHeader = dashKpiForHeader ? Math.max(1, dashKpiForHeader.streak || 1) : 1;
  const topBarXp = needsHeaderMetrics ? computeWebStudyXp() : { totalXp: 0 };
  const targetHeaderStatus = needsHeaderMetrics ? getTodayTargetStatus() : { stepsDoneCount: 0 };
  if (needsHeaderMetrics) {
    if (targetHeaderStatus.stepsDoneCount !== lastSyncedWidgetTargetCount) {
      lastSyncedWidgetTargetCount = targetHeaderStatus.stepsDoneCount;
      callNativeSyncCountdownWidget({
        stepsDone: targetHeaderStatus.stepsDoneCount,
        targetBoardScore: state.settings.targetBoardScore || 90,
        studyMedium: state.settings.studyMedium,
      });
    }
    if (topBarXp.totalXp !== lastSyncedTopBarXp) {
      lastSyncedTopBarXp = topBarXp.totalXp;
      try {
        getNativeBridge()?.updateTopBarXpBadge?.(topBarXp.totalXp);
      } catch {
        // ignore native top bar XP sync errors
      }
    }
  }

  const showRoleTopBarInlineViewAs =
    !isLiveExamActive &&
    state.tab === 'dashboard' &&
    !(isDirectExam && state.activeTest) &&
    !isStudentFacingHeader;
  const topBarHtml =
    showTopBar
      ? `
      <header class="top-bar no-print">
        <div class="top-bar-left" style="display:flex;align-items:center;gap:9px;min-width:0;flex:1;">
          <button type="button" class="topbar-menu-btn" id="btnOpenNavDrawer" aria-label="${ui('Open Navigation Menu', 'नेविगेशन मेन्यू खोलें')}" title="${ui('Menu, Notices & Settings', 'मेन्यू, सूचनाएँ और सेटिंग्स')}">
            ☰${unreadNotices > 0 ? `<span class="topbar-badge">${unreadNotices > 9 ? '9+' : unreadNotices}</span>` : ''}
          </button>
          ${frontRoleHeader === 'student' || frontRoleHeader === 'topper' ? '' : renderAbhyasOsLogoHtml({ size: 28, showWordmark: true, compact: true })}
        </div>
        <div class="topbar-right-actions">
          ${isGuestMode ? `
          <button type="button" class="topbar-guest-signin" id="btnGuestTopSignIn">${ui('Sign In', 'साइन इन')}</button>
          ` : `
          ${frontRoleHeader === 'student' || frontRoleHeader === 'topper' ? `
          <button type="button" class="topbar-target-btn ${targetHeaderStatus.stepsDoneCount === 3 ? 'complete' : ''}" id="btnTopBarTarget" aria-label="${ui("Today's Target & Setup Wizard", 'आज का लक्ष्य व सेटअप विज़ार्ड')}" title="${ui("Tap to view or setup Today's 3-Step Target", 'आज का 3-चरणीय लक्ष्य देखने या सेटअप करने के लिए टैप करें')}">
            <span>🎯</span><span>${targetHeaderStatus.stepsDoneCount === 3 ? '✓' : `${targetHeaderStatus.stepsDoneCount}/3`}</span>
          </button>
          ${isFeatureActive('theme_picker') ? `<button type="button" class="topbar-xp-btn" data-quick-cycle-theme aria-label="${ui('Switch theme', 'थीम बदलें')}" title="${ui('Switch theme', 'थीम बदलें')}">🎨</button>` : ''}
          <button type="button" class="topbar-xp-btn" id="btnTopBarNotices" aria-label="${ui('Notices', 'सूचनाएँ')}" title="${ui('Notices', 'सूचनाएँ')}">🔔${unreadNotices > 0 ? `<span class="topbar-badge">${unreadNotices > 9 ? '9+' : unreadNotices}</span>` : ''}</button>
          <button type="button" class="topbar-streak-btn" id="btnTopBarStreak" aria-label="${ui('Study Streak & Daily Goal Breakdown', 'अध्ययन स्ट्रीक और दैनिक लक्ष्य विवरण')}" title="${ui('Tap for Streak, Freeze Shield & Daily Goal', 'स्ट्रीक, फ़्रीज़ शील्ड व दैनिक लक्ष्य देखने के लिए टैप करें')}">
            <span>🔥</span><span>${streakCountHeader}d</span>${(state.streakFreezeInfo?.state.freezesAvailable || 0) > 0 ? `<span class="topbar-freeze-dot" aria-hidden="true">❄️</span>` : ''}
          </button>
          <button type="button" class="topbar-xp-btn" id="btnTopBarXp" aria-label="${ui('Study XP Points Breakdown', 'स्टडी XP पॉइंट्स विवरण')}" title="${ui('Tap to see exact Study XP breakdown by source', 'किस हिस्से से कितने XP मिले देखने के लिए टैप करें')}">
            <span>⭐</span><span>${topBarXp.totalXp} XP</span>
          </button>
          ${isFeatureActive('leaderboard') ? `<button type="button" class="topbar-leaderboard-btn" id="btnTopBarLeaderboard" aria-label="${ui('All-India Leaderboard', 'ऑल-इंडिया लीडरबोर्ड')}" title="${ui('AbhyasOS Topper Leaderboard', 'AbhyasOS टॉपर लीडरबोर्ड')}">
            <span>🏆</span>
          </button>` : ''}` : renderViewAsPillHtml('inline')}
          ${state.fb.profile?.role === 'admin' ? `<button type="button" class="topbar-admin-btn" id="btnTopBarAdminConsole" aria-label="${ui('Admin Console', 'एडमिन कंसोल')}" title="${ui('Admin Console', 'एडमिन कंसोल')}">🛡️</button>` : ''}
          `}
        </div>
      </header>
      `
      : '';

  const viewAsBannerHtml = isLiveExamActive ? '' : renderViewAsRoleBannerHtml(buildFirebaseUiCtx());

  // Bottom navigation: respects the guest preview scope and drops the Notices
  // tab (notices stay reachable from the top-bar bell / nav drawer).
  const guestTabTarget = authGateMod.getGuestPickerTargetTab();
  const bottomNavTabs: Array<{ id: ActiveTab; ico: string; label: string }> = isGuestMode
    ? [
        { id: 'dashboard', ico: '📊', label: 'Home' },
        {
          id: guestTabTarget,
          ico: guestTabTarget === 'tests' ? '📝' : '📖',
          label: guestTabTarget === 'tests' ? 'Tests' : 'Notes',
        },
      ]
    : [
        { id: 'dashboard', ico: '📊', label: 'Home' },
        { id: 'notes', ico: '📖', label: 'Notes' },
        { id: 'revision', ico: '⚡', label: 'Revise' },
        { id: 'tests', ico: '📝', label: 'Tests' },
      ];

  root.innerHTML = `
    <div class="app-shell${fullScreenCls}${printFriendlyCls}${examFullscreenCls}">
      ${topBarHtml}
      ${viewAsBannerHtml}
      ${isLiveExamActive || isGuestMode || showRoleTopBarInlineViewAs || Boolean(viewAsBannerHtml) ? '' : renderViewAsPillHtml('floating')}
      ${renderUninstallReleasePopupHtml()}

      ${
        !isLiveExamActive && state.updateReadyBannerTag
          ? `<div class="update-ready-banner no-print" id="updateReadyBanner">
               <span>📦 ${ui(`Install Update Ready (${state.updateReadyBannerTag})`, `इंस्टॉल अपडेट तैयार (${state.updateReadyBannerTag})`)}</span>
               <a href="${esc(sanitizeHttpUrl(state.updateReadyBannerUrl, GITHUB_RELEASES_WEB_URL))}" download class="btn btn-sm" style="background:#ffffff;color:#0f4c5c;border:none;font-weight:800;text-decoration:none;padding:4px 12px;">${ui('Install', 'इंस्टॉल')}</a>
             </div>`
          : ''
      }

      <main class="main-viewport" id="mainViewport">
        ${viewportHtml}
      </main>

      ${
        isLiveExamActive || !isStudentFacingHeader
          ? ''
          : `<nav class="bottom-nav no-print${isGuestMode ? ' bottom-nav--guest' : ''}" aria-label="Primary Tabs">
              ${bottomNavTabs
                .map(
                  (bt) => `<button type="button" class="bottom-tab ${state.tab === bt.id ? 'active' : ''}" data-tab="${bt.id}">
                <span class="tab-ico">${bt.ico}</span>
                <span>${bt.label}</span>
              </button>`,
                )
                .join('')}
            </nav>`
      }

      ${isLiveExamActive ? '' : renderNavDrawerHtml()}
      ${isLiveExamActive ? '' : renderPreExamIntegrityModalHtml()}
      ${isLiveExamActive ? '' : renderTestHistoryAnalyticsModalHtml()}
      ${isLiveExamActive || !isFeatureActive('print_export') ? '' : renderPrintStudioModalHtml()}
      ${isLiveExamActive ? '' : renderSettingsModalHtml()}
      ${isLiveExamActive ? '' : renderStudentProfileModalHtml()}
      ${
        state.infoPagesModalOpen
          ? `<div class="modal-backdrop open no-print" id="infoPagesModalBackdrop">
              <div class="settings-modal" role="dialog" aria-modal="true" aria-label="AbhyasOS Info &amp; Legal Pages">
                <div class="modal-head">
                  <div class="modal-title">ℹ️ ${ui('AbhyasOS — Pages & Policies', 'AbhyasOS — पेज व नीतियाँ')}</div>
                  <button type="button" class="modal-close" id="btnCloseInfoPagesModal" aria-label="Close">✕</button>
                </div>
                ${renderInfoPagesModalHtml(state.infoPageActive, state.settings.studyMedium === 'en')}
              </div>
            </div>`
          : ''
      }
      ${isLiveExamActive ? '' : renderShareApkModalHtml()}
      ${isLiveExamActive ? '' : renderUnifiedUpdateModalHtml()}
      ${isLiveExamActive ? '' : renderBottomSheetPickerHtml()}
      ${isLiveExamActive ? '' : renderNoticeDrawerHtml()}
      ${isLiveExamActive ? '' : (examPackUiModule ? examPackUiModule.renderQuestionReportModalHtml(state.settings.studyMedium === 'en') : '')}
      ${isLiveExamActive || !isFeatureActive('bookmarks_notes') ? '' : renderSnapFlashcardModalHtml()}
      ${isLiveExamActive || !isFeatureActive('formula_sheet') ? '' : renderFormulaPocketSheetModalHtml()}
      ${isLiveExamActive || !isFeatureActive('revision_flashcards') ? '' : renderChapterFlashcardsModalHtml()}
      ${isLiveExamActive || !isFeatureActive('practice_tests') ? '' : renderChapterQuizModalHtml()}
      ${isLiveExamActive ? '' : renderTopicRecallGateModalHtml()}
      ${isLiveExamActive ? '' : renderStreakBreakdownModalHtml()}
      ${isLiveExamActive ? '' : renderXpBreakdownModalHtml()}
      ${isLiveExamActive || !isFeatureActive('leaderboard') ? '' : renderLeaderboardModalHtml()}
      ${isLiveExamActive || !isFeatureActive('live_mega_test') ? '' : renderLiveTestPopupModalHtml()}
      ${isLiveExamActive || !isFeatureActive('live_mega_test') ? '' : renderLiveTestSyllabusModalHtml()}
      ${isLiveExamActive ? '' : renderTargetSetupModalHtml()}
      ${isLiveExamActive ? '' : renderOnboardingWizardModalHtml()}
      ${isLiveExamActive || !firebaseCloudModalsCache ? '' : firebaseCloudModalsCache.renderTopperLoungeModalHtml(buildFirebaseUiCtx())}
      ${isLiveExamActive || !firebaseCloudModalsCache ? '' : firebaseCloudModalsCache.renderMentorHubModalHtml(buildFirebaseUiCtx())}
      ${isLiveExamActive || !firebaseCloudModalsCache ? '' : firebaseCloudModalsCache.renderAdminDashboardModalHtml(buildFirebaseUiCtx())}
      ${isLiveExamActive ? '' : renderCookieConsentBannerHtml()}
      ${isLiveExamActive ? '' : renderGuardianConsentPromptModalHtml()}
      ${isLiveExamActive || !isFeatureActive('ebooks_pdf') ? '' : renderInAppPdfModalHtml()}
      ${isLiveExamActive || !isFeatureActive('bookmarks_notes') ? '' : renderSavedBookmarksDrawerHtml()}
      ${renderCrashReporterUiHtml()}
      <input type="file" id="hiddenDiagramPicker" accept="image/*" style="display:none;" />
    </div>
    <div class="print-paper-only" id="printPaperHost"></div>
  `;

  // Restore scroll positions seamlessly
  const nextMainViewport = document.getElementById('mainViewport');
  if (nextMainViewport && prevMainScrollTop > 0) {
    nextMainViewport.scrollTop = prevMainScrollTop;
  }
  const nextSettingsBody = document.querySelector<HTMLElement>('.settings-modal .modal-body');
  if (nextSettingsBody && prevSettingsScrollTop > 0) {
    nextSettingsBody.scrollTop = prevSettingsScrollTop;
  }
  const nextDrawerBody = document.querySelector<HTMLElement>('.nav-drawer-body');
  if (nextDrawerBody && prevDrawerScrollTop > 0) {
    nextDrawerBody.scrollTop = prevDrawerScrollTop;
  }
  restoreHorizontalScrolls(prevHorizontalRails, root);

  document.getElementById('btnGuestTopSignIn')?.addEventListener('click', () => {
    state.guestPreview = false;
    authGateMod.setGateAuthCardOpen(true);
    try {
      window.history.replaceState({ abhyasGateWindow: 'auth' }, '');
    } catch {
      // history unavailable
    }
    renderApp();
  });


  document.querySelectorAll<HTMLInputElement>('input[type="checkbox"][data-indeterminate="true"]').forEach((cb) => {
    cb.indeterminate = true;
  });
  bindEvents();
  syncOverlayScrollLockAndFocus();
  if (!isLiveExamActive && state.tab === 'dashboard') {
    mountDashboardD3Charts();
  }
  if (!isLiveExamActive && state.tab === 'notes' && state.chapterSearchOpen && state.chapterSearchQuery.trim()) {
    applyWebChapterSearch(state.chapterSearchQuery, 0);
  }
}

function readerAndChartHelpersDeps(): ReaderAndChartHelpersDeps {
  return {
    state,
    ui,
    renderApp,
    getVisibleSubjects,
    getOverallChapterCompletionProgress,
    getSubjectCompletedChaptersCount,
    formatSubjectDisplayName,
    isSubjectEnabled,
    ensureSubjectLoaded,
    getNativeBridge,
    triggerNativeOrBrowserPrint,
  };
}

const mountDashboardD3Charts = (): void => mountDashboardD3ChartsCore(readerAndChartHelpersDeps());
const applyWebChapterSearch = (rawQuery: string, stepDir: number): void =>
  applyWebChapterSearchCore(state, rawQuery, stepDir);
const triggerDirectNotesPdfDownload = (): void =>
  triggerDirectNotesPdfDownloadCore(readerAndChartHelpersDeps());
const triggerShareNotesPdf = (): Promise<void> =>
  triggerShareNotesPdfCore(readerAndChartHelpersDeps());
const triggerPrintExport = (): void => triggerPrintExportCore(readerAndChartHelpersDeps());

const activateBackgroundApkReady = (): void => {
  const rel = state.latestRelease;
  if (!rel) return;
  // On the plain website (no Android bridge) "download" must be a real
  // browser download — the in-app banner only helps inside the app.
  if (!getNativeBridge()) {
    state.unifiedUpdateModalOpen = false;
    state.settingsModalOpen = false;
    triggerBrowserApkDownload(rel);
    renderApp();
    return;
  }
  state.unifiedUpdateModalOpen = false;
  state.settingsModalOpen = false;
  state.updateReadyBannerTag = rel.tagName;
  state.updateReadyBannerUrl = rel.apkDownloadUrl;
  renderApp();
};

const handleWebApkDownloadClick = async (): Promise<void> => {
  if (getNativeBridge()) {
    activateBackgroundApkReady();
    return;
  }
  let rel = state.latestRelease;
  if (!rel) {
    try {
      const result = await fetchLatestGithubRelease();
      if (result.ok) {
        rel = result.rel;
        state.latestRelease = rel;
      } else {
        state.updateStatusText = result.message;
      }
    } catch (err) {
      state.updateStatusText = `Unable to reach GitHub API: ${String(err)}`;
    }
  }
  if (rel) {
    triggerBrowserApkDownload(rel);
  } else {
    renderApp();
    window.open(GITHUB_RELEASES_WEB_URL, '_blank', 'noopener');
  }
};

// Delegated ONCE at module scope: these buttons live in HTML that is re-rendered
// constantly (auth gate, dashboard header, update modals), so per-element
// binding inside bindEvents silently detaches after any re-render.
document.addEventListener('click', (ev) => {
  const target = ev.target instanceof Element
    ? ev.target.closest('#btnWebDownloadApk, #btnHeaderDownloadApk, #btnPopupDownloadApkBg, #btnDownloadApkBgSettings')
    : null;
  if (!target) return;
  ev.preventDefault();
  if (target.id === 'btnPopupDownloadApkBg' || target.id === 'btnDownloadApkBgSettings') {
    activateBackgroundApkReady();
  } else {
    void handleWebApkDownloadClick();
  }
});

function bindEvents(): void {
  bindShellAndNavEvents({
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
    isEbooksCatalogLoaded: () => ebooksCatalogLoaded,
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
    startCustomTest,
  });

  bindProfileAndSettingsEvents({
    state,
    ui,
    renderApp,
    openModal,
    openExclusiveOverlay,
    closeAllTopBarSheets,
    bindBackdropClose,
    closeStudentProfileModalsLoading,
    retryStudentProfileModalsModule,
    closeSettingsModalsLoading,
    retrySettingsModalsModule,
    triggerPinCountdownWidget,
    sanitizeEnabledSubjects,
    isSubjectEnabled,
    getVisibleSubjects,
    getNativeBridge,
    isNoticeAutofetchActive,
    loadOfficialNotices,
    triggerCompletionPop,
    applyDocumentTheme,
    cycleStudyReadingTheme,
    ensureSubjectLoaded,
    useEnglishFor,
    queueFirebaseVaultSync,
    saveSeenNoticeIds,
    isFeatureActive,
    isEbooksCatalogLoaded: () => ebooksCatalogLoaded,
    loadOfficialEbooksCatalog,
    openInAppPdfViewer,
    webPdfViewerAdapter,
    getOverallChapterCompletionProgress,
    saveDailyTargetPlan,
    saveDownloadedEbooks,
    saveSettings,
  });

  bindNotesAndToolsEvents({
    state,
    ui,
    renderApp,
    rerenderPreservingScroll,
    ensureSubjectLoaded,
    getSelectedChapters,
    isUrduSubjectId,
    useEnglishFor,
    notesContentBuildersDeps,
    setChapterCompleted,
    toggleChapterCompleted,
    stopTopicRecallTimer,
    openTopicRecallGate,
    logTopicRecallOutcome,
    startTopicRecallCountdown,
    completeTopicRecallAndAdvance,
    openNotesHierarchySheet,
    isFeatureActive,
    triggerNativeOrBrowserPrint,
    triggerDirectNotesPdfDownload,
    triggerShareNotesPdf,
    getStudyToolModalsModule,
    studyToolModalsDeps,
    recordSeenItem,
    buildActiveChapterNotesSpeechText,
    speakTextOffline,
    stopSpeechReadAloud,
    setTtsSpeechRate,
    stopFocusTimerInterval,
    startFocusCountdown,
    logChapterFocusSession,
    persistFocusTrackerStore,
    openChapterQuiz,
    openFormulaPocketSheet,
    getNativeBridge,
    containsUrduScript,
    triggerCompletionPop,
    buildWebMultiChapterFlashcards,
    getQrActiveChapters,
    toggleChapterPodcast,
    playChapterPodcastAt,
    stopChapterPodcast,
    setChapterPodcastSpeed,
    recordQuickRevMistake,
    clearWebChapterSearchMarks,
    applyWebChapterSearch,
    clearInProgressNote,
    warmRevisionAssets,
    clearInProgressRevision,
    launchLayeredTargetPractice,
    startCustomTest,
    buildQuestionPoolSession,
    printTestSessionAsA4Paper,
    getDailyProgressToday,
    recordTodayStudyActivity,
    saveBookmarks,
    saveCustomSnapFlashcards,
    savePrintState,
    saveSettings,
  });

  bindRevisionEvents({
    state,
    ui,
    renderApp,
    openQrHierarchySheet,
    ensureSubjectLoaded,
    warmRevisionAssets,
    useEnglishFor,
    triggerCompletionPop,
    recordTopicAttempt,
    buildWebMultiChapterFlashcards,
    getQrActiveChapters,
    buildWebOneLiners,
    getDiagramEntriesForCurrentScope,
    ensureWebMatchRound,
    buildWebTrueFalseItems,
    buildWebFillBlankItems,
    evaluateChapterQuizPick,
    finalizeChapterQuizSession,
    buildChapter10QuestionQuiz,
    openChapterQuiz,
    stopSpeechReadAloud,
    speakTextOffline,
    setTtsSpeechRate,
    exitExamLockShield,
    startWebRapidFireSprint,
    finishWebRapidFireSprint,
    inferTopicForText,
    recordQuickRevMistake,
    clearQuickRevMistake,
    recordSeenItem,
    resetSeenHistoryForScope,
    buildDueTodayQueue,
    stopQrAutoPlay,
    startQrAutoPlay,
    speakAutoPlayItem,
    renderWebQrFlashcardDeckHtml,
    formatSubjectDisplayName,
    getNativeBridge,
    triggerNativeOrBrowserPrint,
    startCustomTest,
    buildQuestionPoolSession,
    printTestSessionAsA4Paper,
    ensureModelPapersLoaded,
    startModelPaper,
    startCbtTimer,
    persistAnalytics,
    getDailyProgressToday,
    recordTodayStudyActivity,
    saveCustomSnapFlashcards,
    saveSettings,
  });

  bindTestsAndCbtEvents({
    state,
    ui,
    renderApp,
    rerenderPreservingScroll,
    ensureSubjectLoaded,
    ensureModelPapersLoaded,
    ensurePracticeExtraBankLoaded,
    ensureTopicTaxonomyLoaded,
    openTestsHierarchySheet,
    startCbtTimer,
    stopCbtTimer,
    startCustomTest,
    launchLayeredTargetPractice,
    formatSubjectDisplayName,
    triggerCompletionPop,
    buildQuestionPoolSession,
    printTestSessionAsA4Paper,
    isSubjectEnabled,
    requestLaunchExamSession,
    getPracticeSetsCatalog,
    buildSessionFromCatalogItem,
    isFeatureActive,
    stopCbtVoiceDictation,
    startCbtVoiceDictation,
    toggleSavedQuestion,
    isQuestionSaved,
    questionBookmarkKey,
    ensureCbtSessionMeta,
    persistAnalytics,
    applyCbtExamThemeInPlace,
    submitActiveTest,
    getNativeBridge,
    markTemporaryExamPickerPause,
    triggerWebImageOcrFallback,
    warmRevisionAssets,
    exitExamLockShield,
    syncCbtMcqSelectionUi,
    containsUrduScript,
    getCbtSectionAttemptedCount,
    saveSavedQuestions,
    saveSettings,
  });
}

/**
 * Silent Background Content Catalog Check (Post-Setup Only):
 * Runs silently ONCE after initial onboarding completes, with ZERO page reloads and ZERO UI interruption.
 * Content now comes from the live R2 bundle catalog (bundles/index.json),
 * not the retired GitHub OTA manifest.
 */
async function runSilentPostSetupOtaSync(): Promise<void> {
  if (state.silentOtaSyncedOnce || !isOnboardingDone() || state.onboardingOpen) return;
  state.silentOtaSyncedOnce = true;
  try {
    const catalog = await fetchEdgeContentJson<{
      version?: string;
      generatedAt?: string;
      totalFiles?: number;
    }>('bundles/index.json');
    const ver = String(catalog?.version || '').trim();
    if (ver) {
      state.appVersion.otaBundleVersion = ver;
      state.appVersion.otaLastSyncedMs = Date.now();
    }
    if (catalog?.generatedAt) state.appVersion.otaGeneratedAt = catalog.generatedAt;
    if (typeof catalog?.totalFiles === 'number' && catalog.totalFiles > 0) {
      state.appVersion.otaFileCount = catalog.totalFiles;
    }
  } catch {
    // Silent offline fallback — never interrupt study session
  }
}

function syncNativeAppVersionInfo(): void {
  registerNativeAiCallbacks();
  try {
    const bridge = getNativeBridge();
    if (bridge && typeof bridge.getTargetBoardScore === 'function') {
      const sc = Number(bridge.getTargetBoardScore());
      if ([75, 85, 90, 95].includes(sc)) state.settings.targetBoardScore = sc;
    }
    if (bridge && typeof bridge.getAppVersionInfo === 'function') {
      const parsed = JSON.parse(bridge.getAppVersionInfo() || '{}') as Partial<AppVersionInfo>;
      if (parsed.versionName) state.appVersion.versionName = String(parsed.versionName);
      if (typeof parsed.versionCode === 'number') state.appVersion.versionCode = parsed.versionCode;
      if (parsed.otaBundleVersion) state.appVersion.otaBundleVersion = String(parsed.otaBundleVersion);
      if (typeof parsed.otaLastSyncedMs === 'number') state.appVersion.otaLastSyncedMs = parsed.otaLastSyncedMs;
      if (parsed.readyApkTag) {
        state.appVersion.readyApkTag = String(parsed.readyApkTag);
        if (!state.updateReadyBannerTag) state.updateReadyBannerTag = String(parsed.readyApkTag);
      }
      state.appVersion.isAndroidApp = Boolean(parsed.isAndroidApp);
    }
  } catch {
    // ignore AndroidBridge errors on web preview
  }
}

async function loadAppVersionInfo(): Promise<void> {
  syncNativeAppVersionInfo();
  if (appVersionManifestLoaded) return;
  if (appVersionInfoInFlight) return appVersionInfoInFlight;
  appVersionInfoInFlight = (async () => {
    try {
      const catalog = await fetchEdgeContentJson<{
        version?: string;
        generatedAt?: string;
        totalFiles?: number;
      }>('bundles/index.json').catch(() => null);
      if (catalog) {
        const ver = String(catalog.version || '');
        if (ver && !state.appVersion.otaBundleVersion) state.appVersion.otaBundleVersion = ver;
        if (catalog.generatedAt) state.appVersion.otaGeneratedAt = catalog.generatedAt;
        if (typeof catalog.totalFiles === 'number') state.appVersion.otaFileCount = catalog.totalFiles;
        appVersionManifestLoaded = true;
      }
    } catch {
      // ignore offline manifest fetch failure
    } finally {
      appVersionInfoInFlight = null;
    }
  })();
  return appVersionInfoInFlight;
}

async function init(): Promise<void> {
  // No blocking "Loading AbhyasOS…" screen: the signed-out gate needs none of the
  // startup data, so render it immediately and refresh once init finishes.
  renderApp();
  try {
    state.subjectsIndex = normalizeSubjectsIndex(
      await fetchJson<unknown>('./notes_data/subjects_index.json'),
    );
    const validSub = state.subjectsIndex.some(
      (s) => s.id === state.activeSubjectId && isSubjectEnabled(s.id),
    )
      ? state.activeSubjectId
      : (state.subjectsIndex.find((s) => isSubjectEnabled(s.id))?.id || 'biology');
    state.activeSubjectId = validSub;
    state.builderSubjectId = validSub;
    state.qrSubjectId = validSub;
    state.boardSubId = validSub;
    state.pyqSubjectId = validSub;
    if (window.matchMedia) {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
        if (state.settings.themeMode === 'system') {
          applyDocumentTheme('system', state.settings.accentColor, state.settings.uiScale, true);
        }
      });
    }
    syncNativeAppVersionInfo();
    // Keyboard shortcuts for Flashcard 3D flip (Space) & swipe/navigation (ArrowLeft / ArrowRight / Escape)
    window.addEventListener('keydown', (e) => {
      const tag = ((e.target as HTMLElement | null)?.tagName || '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (state.chapterFlashcardsOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          state.chapterFlashcardsOpen = false;
          renderApp();
        } else if (e.code === 'Space') {
          e.preventDefault();
          state.chapterFlashcardsFlipped = !state.chapterFlashcardsFlipped;
          document.getElementById('chFcFlipCard')?.classList.toggle('flipped', state.chapterFlashcardsFlipped);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          document.getElementById('btnChFcMarkKnown')?.click();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          document.getElementById('btnChFcMarkRevise')?.click();
        }
        return;
      }
      if (state.tab !== 'revision' || state.qrMode !== 'flashcards' || state.onboardingOpen || state.settingsModalOpen) return;
      if (e.code === 'Space') {
        e.preventDefault();
        state.qrCardFlipped = !state.qrCardFlipped;
        const cardEl = document.getElementById('webQrFlipCard');
        if (cardEl) {
          cardEl.classList.toggle('flipped', state.qrCardFlipped);
          const cid = cardEl.dataset.cardId || '';
          if (cid && state.qrCardFlipped) recordSeenItem(`fc_${state.qrSubjectId}`, cid);
        }
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const sub = state.subjectCache.get(state.qrSubjectId);
        const total = Math.max(1, buildWebMultiChapterFlashcards(state.qrSubjectId, getQrActiveChapters(sub), state.qrSelectedTopic).length);
        const delta = e.key === 'ArrowRight' ? 1 : -1;
        state.qrCardIdx = (state.qrCardIdx + delta + total) % total;
        state.qrCardFlipped = false;
        renderApp();
      }
    });
    recordTodayStudyActivity();
    registerNativeAiCallbacks();
    syncNativeCompletedTestsCount();
    getOrCreateLocalDeviceUuid();
    startMasterFirebaseAuthListener();
    subscribeContentCdnConfig(() => {});
    listenLeaderboardConfig((cfg) => {
      state.fb.leaderboardConfig = cfg;
    });
    // Global delegated click & submit guard: zero accidental page reloads or hash jumps
    document.addEventListener(
      'click',
      (ev) => {
        const targetNode = ev.target as HTMLElement | null;
        const viewMenu = document.getElementById('viewAsPillMenu');
        if (viewMenu && !viewMenu.hidden && !targetNode?.closest?.('#viewAsPillWrap')) {
          viewMenu.hidden = true;
          document.getElementById('btnViewAsPill')?.setAttribute('aria-expanded', 'false');
        }
        const el = targetNode?.closest?.('button, a[href="#"]') as HTMLElement | null;
        if (!el) return;
        if (el.tagName === 'BUTTON') {
          const t = (el.getAttribute('type') || '').toLowerCase();
          if (t !== 'submit') ev.preventDefault();
        } else if (el.tagName === 'A' && el.getAttribute('href') === '#') {
          ev.preventDefault();
        }
      },
      false,
    );
    document.addEventListener(
      'submit',
      (ev) => {
        ev.preventDefault();
      },
      false,
    );
    (window as unknown as { openInAppPdfReader?: (_id: string, _title?: string, _url?: string) => void }).openInAppPdfReader = (
      id: string,
      title = '',
      url = '',
    ) => {
      void openInAppPdfViewer(id, title, url);
    };

    const unsubCommunitySync = onCommunitySyncEvent((reason) => {
      if (reason === 'leaderboard_submit' && state.leaderboardModalOpen) {
        requestLeaderboardRefresh();
        return;
      }
      state.communityState = loadCachedCommunityState();
      maybeTriggerLiveTestPopup(state.communityState, reason === 'section_live');
      if (isAnyModalOrInteractiveOverlayOpen() && reason !== 'section_live') return;
      if (state.tab === 'dashboard' || state.livePopupOpen) renderApp();
    });

    // Anti-Cheat Focus Proctoring & Live Connectivity Listeners
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        recordExamFocusViolation('tab_hidden');
      } else {
        if (state.pendingExamSession || state.pendingSprintLaunch) {
          state.examEnvStatus = readExamEnvironmentStatus();
          renderApp();
        }
        if (!state.activeTest && state.tab === 'dashboard' && !isAnyModalOrInteractiveOverlayOpen()) {
          requestCommunityStateRefresh(false);
        }
      }
    });
    window.addEventListener('blur', () => {
      recordExamFocusViolation('window_blur');
    });
    const refreshEnvOnNetChange = () => {
      state.examEnvStatus = readExamEnvironmentStatus();
      if (state.pendingExamSession || state.pendingSprintLaunch) renderApp();
    };
    window.addEventListener('online', refreshEnvOnNetChange);
    window.addEventListener('offline', refreshEnvOnNetChange);
    installGlobalCrashCapture({
      getActiveScreen: () => `${state.tab}/${state.activeSubjectId || 'home'}`,
      onCrashCaptured: (draft) => {
        state.crashBannerDraft = draft;
        renderApp();
      },
    });
    // A reload restores history.state from the previous session's gate window;
    // clear it so Back / close behave predictably in this session.
    try {
      const savedHist = window.history.state as { abhyasGateWindow?: string } | null;
      if (savedHist?.abhyasGateWindow) window.history.replaceState(null, '');
    } catch {
      // history unavailable
    }
    // Browser/Android Back: close gate windows, walk guest tabs, or leave only
    // when there is nothing left to go back to.
    window.addEventListener('popstate', (ev) => {
      if (authGateMod.consumeSuppressNextPopstate()) {
        return;
      }
      if (authGateMod.isGateAuthCardOpen() || authGateMod.isGuestPickerOpen()) {
        authGateMod.setGateAuthCardOpen(false);
        authGateMod.setGuestPickerOpen(false);
        renderApp();
        return;
      }
      if (!state.guestPreview || state.fb.profile) return;
      const hist = ev.state as { abhyasGuestTab?: ActiveTab; abhyasGateWindow?: string } | null;
      if (hist?.abhyasGuestTab) {
        state.tab = hist.abhyasGuestTab;
        renderApp();
      } else if (!hist?.abhyasGateWindow) {
        state.guestPreview = false;
        renderApp();
      }
    });
    // Restore the Eye Shield comfort layer (independent of the Dark/Light theme).
    document.documentElement.classList.toggle('eye-shield-active', isEyeShieldOn());
    // Live sync: the static pages (about/contact/terms/privacy) write the same
    // appearance preferences, so follow changes made in another tab.
    window.addEventListener('storage', (ev) => {
      if (ev.key === EYE_SHIELD_KEY) {
        const on = ev.newValue === '1';
        document.documentElement.classList.toggle('eye-shield-active', on);
        const eyeBtn = document.getElementById('btnGateEyeShield');
        if (eyeBtn) {
          eyeBtn.classList.toggle('active', on);
          eyeBtn.setAttribute('aria-pressed', String(on));
        }
        return;
      }
      if (ev.key !== null && ev.key !== PREFS_KEY) return;
      const next = loadSettings();
      state.settings.themeMode = next.themeMode;
      state.settings.accentColor = next.accentColor;
      state.settings.uiScale = next.uiScale;
      applyDocumentTheme(next.themeMode, next.accentColor, next.uiScale, false);
      renderApp();
    });
    // Avoid tearing down and re-binding the signed-out auth gate unnecessarily
    // (it already rendered immediately above and doesn't depend on subjectsIndex).
    if (state.guestPreview || (!isAuthGateRequired() && state.fb.authReady)) {
      renderApp();
    }
    const communityPollHandle = window.setInterval(() => {
      if (document.hidden || state.activeTest || !state.fb.profile || isAnyModalOrInteractiveOverlayOpen()) return;
      if (state.tab === 'dashboard') requestCommunityStateRefresh(false);
    }, 45000);
    // Decoupled 1-second Exam Countdown Timer: updates ONLY text nodes via textContent (ZERO renderApp() calls)
    const examCountdownHandle = window.setInterval(() => {
      if (document.hidden || state.tab !== 'dashboard') return;
      const activeCalSlots = getExamTimetableForSession(state.countdownExamYear);
      const slot = activeCalSlots.find((x) => x.subjectId === state.countdownSubjectId) || activeCalSlots[0];
      if (!slot) return;
      updateCountdownDom(slot.examIso, 'cdDays', 'cdHours', 'cdMins', 'cd-days', 'cd-hours', 'cd-mins');
    }, 1000);
    window.addEventListener('pagehide', () => {
      unsubCommunitySync();
      vaultAndAuthSyncMod.stopMasterFirebaseAuthListener();
      void disconnectStudentVault();
      if (state.fb.inspectorOpen || vaultAndAuthSyncMod.getActiveVaultInspectorCleanup()) {
        void import('./services/adminInspectorService').then((m) => m.closeActiveStudentVaultInspector()).catch(() => undefined);
      }
      window.clearInterval(communityPollHandle);
      window.clearInterval(examCountdownHandle);
      stopQrAutoPlay();
      state.qrSprintHandle = stopQrSprintTimer(state.qrSprintHandle);
      stopFocusTimerInterval();
      stopSpeechReadAloud(true);
      if (state.topicRecallTimerHandle !== null) {
        window.clearInterval(state.topicRecallTimerHandle);
        state.topicRecallTimerHandle = null;
      }
      if (state.timerHandle !== null) {
        window.clearInterval(state.timerHandle);
        state.timerHandle = null;
      }
    });
  } catch (err) {
    const root = document.getElementById('app');
    if (root) {
      root.innerHTML = `<div style="padding:24px;font-family:sans-serif;"><h2>AbhyasOS</h2><p>Unable to load offline study assets: ${esc(err)}</p></div>`;
    }
  }
}

init();
