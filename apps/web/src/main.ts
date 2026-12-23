import {
  renderCountdownCardHtml,
  updateCountdownDom,
} from '@shared/utils/countdownShared';
import type { NoticesPageDeps } from './ui/noticesPage';
import type { NotesTabDeps } from './ui/notesTab';
import type { RevisionTabDeps } from './ui/revisionTab';
import type { TestsTabDeps } from './ui/testsTab';
import type { CbtExamDeps } from './ui/cbtExam';
import type { PrintExportsDeps } from './ui/printExports';
import type { SettingsModalsDeps } from './ui/settingsModals';
import type { TestHistoryModalsDeps } from './ui/testHistoryModals';
import type { FormulaAndFlashcardModalsDeps } from './ui/formulaAndFlashcardModals';
import type { ChapterQuizDeps } from './ui/chapterQuiz';
import type { AuthGateDeps } from './ui/authGate';
import type { CommunityModalsDeps } from './ui/communityModals';
import {
  bindAuthGateEvents as authGateBindEvents,
  consumeSuppressNextPopstate,
  getGateAuthCardOpen,
  getGuestPickerOpen,
  getGuestPickerTargetTab,
  isAuthGateRequired as authGateIsRequired,
  pushGuestTabHistory as authGatePushGuestTabHistory,
  renderAuthGateHtml as authGateRenderHtml,
  renderAuthProfileRetryHtml as authGateRenderProfileRetryHtml,
  renderCookieConsentBannerHtml as authGateRenderCookieBanner,
  renderGuardianConsentPromptModalHtml as authGateRenderGuardianConsentPrompt,
  setGateAuthCardOpen,
  setGuestPickerOpen,
} from './ui/authGate';
import type { ChapterTopicSection, NotesRendererDeps } from './ui/notesRenderer';
import {
  buildChapterPyqFlowHtml as notesRendererBuildChapterPyqFlowHtml,
  buildExpected2027Html as notesRendererBuildExpected2027Html,
  buildNotesReaderBarHtml as notesRendererBuildNotesReaderBarHtml,
  buildStructuredNotesHtml as notesRendererBuildStructuredNotesHtml,
  cycleStudyReadingTheme as notesRendererCycleStudyReadingTheme,
  extractChapterTopics as notesRendererExtractChapterTopics,
  getDisplayStudentName as notesRendererGetDisplayStudentName,
  renderEbooksSubpageHtml as notesRendererRenderEbooksSubpageHtml,
  triggerCompletionPop,
} from './ui/notesRenderer';
import type { NotesTopicRecallDeps } from './ui/notesTopicRecall';
import {
  completeTopicRecallAndAdvance as notesTopicRecallCompleteAndAdvance,
  logTopicRecallOutcome as notesTopicRecallLogOutcome,
  openTopicRecallGate as notesTopicRecallOpenGate,
  renderTopicRecallGateModalHtml as notesTopicRecallRenderGateModal,
  startTopicRecallCountdown as notesTopicRecallStartCountdown,
  stopTopicRecallTimer as notesTopicRecallStopTimer,
} from './ui/notesTopicRecall';
import {
  formatLiveWindowRemaining as communityFormatLiveWindowRemaining,
  renderCommunityLiveBannersHtml as communityRenderBanners,
  renderLeaderboardModalHtml as communityRenderLeaderboard,
  renderLiveTestPopupModalHtml as communityRenderLiveTestPopup,
  renderLiveTestSyllabusModalHtml as communityRenderLiveTestSyllabus,
  renderStreakBreakdownModalHtml as communityRenderStreakBreakdown,
  renderTargetSetupModalHtml as communityRenderTargetSetup,
  renderXpBreakdownModalHtml as communityRenderXpBreakdown,
} from './ui/communityModals';
import type { StudentProfileModalsDeps } from './ui/studentProfileModals';
import type { RoleFrontPageDeps } from './ui/roleFrontPage';
import type { BottomSheetPickerDeps } from './ui/bottomSheetPicker';
import {
  GITHUB_RELEASES_WEB_URL,
  fetchLatestGithubRelease,
  triggerBrowserApkDownload,
} from './services/appDownloadService';
import {
  CUSTOM_FLASHCARDS_KEY,
  DAILY_TARGET_PLAN_KEY,
  EYE_SHIELD_KEY,
  PREFS_KEY,
  PRINT_PREFS_KEY,
  applyEyeShield,
  containsUrduScript,
  isEyeShieldOn,
  loadCustomSnapFlashcards,
  loadDailyTargetPlan,
  loadSavedPrintState,
  loadSettings,
  sanitizeEnabledSubjects,
  saveCustomSnapFlashcards,
  saveDailyTargetPlan,
  savePrintState,
  saveSettings,
} from './services/storage/settingsStore';
import {
  ACTIVE_DATES_KEY,
  BOOKMARKS_KEY,
  COMPLETED_CHAPTERS_KEY,
  DL_EBOOKS_KEY,
  SEEN_HISTORY_KEY,
  SEEN_NOTICES_KEY,
  SAVED_QUESTIONS_KEY,
  chapterCompletionKey,
  getTodayIsoLocal,
  getWeakestChapterGroups,
  isLiveHistoryEntry,
  loadActiveStudyDates,
  loadAttempts,
  loadBookmarks,
  loadCompletedChapters,
  loadDownloadedEbooks,
  loadExamDates,
  loadSavedQuestions,
  loadSeenHistory,
  loadSeenNoticeIds,
  loadSystemLiveEventsArchive,
  mergeAttempts,
  questionBookmarkKey,
  recordAttempts,
  recordSystemLiveEventArchive,
  saveBookmarks as saveBookmarksStored,
  saveCompletedChapters as saveCompletedChaptersStored,
  saveDownloadedEbooks,
  saveSavedQuestions,
  saveSeenHistory,
  saveSeenNoticeIds,
} from './services/storage/progressStore';
import {
  ANALYTICS_KEY,
  defaultAnalytics,
  loadAnalytics,
  persistAnalytics as persistAnalyticsStored,
  syncNativeCompletedTestsCount as syncNativeCompletedTestsCountStored,
} from './services/storage/analyticsStore';
import {
  applyCbtExamThemeInPlace as applyCbtExamThemeInPlaceStored,
  applyDocumentTheme,
} from './services/themeApply';

function applyCbtExamThemeInPlace(mode: 'light' | 'dark', notifyNative = true): void {
  applyCbtExamThemeInPlaceStored(mode, notifyNative, ui);
}

function syncNativeCompletedTestsCount(): void {
  syncNativeCompletedTestsCountStored(state.analytics, (count) => getNativeBridge()?.syncCompletedTestsCount?.(count));
}

function persistAnalytics(): void {
  persistAnalyticsStored(state.analytics, { syncNativeCompletedTestsCount, onSaved: queueFirebaseVaultSync });
}

// Vault-sync-coupled saves keep their original names/signatures in the
// shell; the store implementations receive the sync hook as a callback.
function saveBookmarks(list: ChapterBookmark[]): void {
  saveBookmarksStored(list, queueFirebaseVaultSync);
}

function saveCompletedChapters(map: Record<string, number>): void {
  saveCompletedChaptersStored(map, queueFirebaseVaultSync);
}
import type { DashboardChartsOptions } from '@shared/charts/dashboardCharts';
import {
  getAvailableExamYears,
  resolveActiveExamYear,
  getExamTimetableForSession,
  getActiveExamCalendar,
  type BsebOfficialNotice,
  type OfficialEbooksCatalog,
  getRollingSevenDayStreak,
  syncStreakFreezeShield,
  type StreakFreezeSyncResult,
  autoGradeSubjectiveAnswer,
  type SubjectiveRubricResult,
} from '@shared/data/examCalendarData';
import {
  noticeSyncManager,
  normalizeNoticeCategory,
  filterNoticesForStudentProfile,
  type NoticeCategoryFilter,
} from '@shared/data/noticeSyncManager';
import {
  PROFILE_CLASSES,
  normalizeProfileBoard,
  normalizeProfileClassLevel,
  normalizeProfileGoalCategory,
  normalizeProfileStream,
  resolveSubjectsForStream,
  pickDefaultTrackForProfile,
  inferStreamFromSubjects,
  isOfficialNoticeAutofetchEligible,
} from '@shared/utils/profileBuilderShared';
import {
  resolveAllowedThemes,
  resolveFeatureAccess,
  type FeatureGrantMap,
} from '@shared/utils/featureEntitlementsShared';
import {
  renderCourseProfileChangerHtml,
  renderInfoPagesModalHtml,
  type InfoPageId,
} from '@shared/utils/courseAndInfoShared';
import {
  loadLocalLeaderboardConfig,
  listenLeaderboardConfig,
  saveLeaderboardConfig,
  type LeaderboardDisplayConfig,
} from './services/leaderboardConfigService';
import {
  APP_FEATURES_CATALOG,
  FEATURE_CONTROL_SCOPES,
  DEFAULT_FEATURE_CONTROLS,
  readCachedFeatureControls,
  writeCachedFeatureControls,
  getFeatureRestrictionReason,
  listenFeatureControls,
  loadFeatureControls,
  saveFeatureControls,
  type AppFeatureId,
  type FeatureControlsConfig,
} from './services/featureControlService';
import type { AdminQuestionType, CompactSubjectSummary, SyncedAdminQuestion } from './services/adminQuestionSyncService';
import {
  BIHAR_DISTRICTS,
  getOrCreateLocalDeviceUuid,
  getLocalStudentDistrict,
  getStudentIdentity,
  saveStudentIdentity,
  submitLeaderboardScore,
  buildLocalLeaderboardSnapshot,
  fetchLeaderboardRemote,
  loadCachedCommunityState,
  saveCachedCommunityState,
  fetchLiveCommunityStateRemote,
  publishSectionLiveTestRemote,
  closeActiveLiveEventRemote,
  isFirebaseCommunityConfigured,
  onCommunitySyncEvent,
  computeStudyXpBreakdown,
  encodeStudyXpTag,
  parseStudyXpTag,
  type LeaderboardScope,
  type LeaderboardSnapshot,
  type LiveCommunityState,
  type StudyXpBreakdown,
} from '@shared/data/communitySync';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  subscribeMasterAuth,
  signInWithGoogleMaster,
  resolveGoogleRedirectResult,
  signOutMaster,
  ensureMasterUserProfile,
  isMasterAdminEmail,
  formatFirestoreErrorForUser,
  saveDiagnosticConsentToMaster,
  updateMasterTopperMilestone,
  createExamRoom,
  fetchExamRoom,
  updateExamRoom,
  submitExamRoomResult,
  addQuestionReport,
  fetchQuestionReports,
  updateQuestionReportStatus,
  deleteQuestionReport,
  fetchExamRooms,
  deleteExamRoom,
  hasLocalGuardianConsent,
  recordGuardianConsentOnProfile,
  fetchOwnDataDeletionRequest,
  submitDataDeletionRequest,
  getCachedMasterProfile,
  masterAuth,
  type DataDeletionRequestDoc,
  type MasterUserProfile,
  type UserRole,
} from './services/masterFirebase';
import {
  connectStudentVault,
  disconnectStudentVault,
  scheduleVaultProgressPush,
  pushVaultProgressNow,
  getActiveStudentVaultSnapshot,
  resetStudentVaultSnapshot,
  exportVaultBackupJson,
  parseVaultBackupJson,
  syncVaultDiagnosticConsent,
  type StudentVaultSnapshot,
  type VaultBookmarkEntry,
  type VaultFocusLogEntry,
  type VaultTestHistoryEntry,
} from './services/studentVaultService';
import {
  fetchEdgeContentJson,
  isEdgeContentCached,
  getContentCdnConfigSync,
  loadContentCdnConfig,
  subscribeContentCdnConfig,
  saveContentCdnConfig,
  testCloudflareCdnHealth,
  clearEdgeContentCache,
  publishContentToCloudflare,
  type ContentCdnConfig,
} from '@content-client/cloudflareContentService';
import {
  buildContentPrefetchPlan,
  formatBytesCompact,
  type PrefetchModelPaperEntry,
  type PrefetchSubjectEntry,
} from '@shared/utils/contentPrefetchShared';
import {
  computeRoadToTopperProgress,
  fetchAllIndiaTopperLeaderboard,
  publishTopperStrategyNote,
  fetchStrategyNotesFromTopper,
  getMyLocalTopperNotes,
  fetchMentorDistrictStudents,
  type TopperShowcaseEntry,
  type TopperStrategyNote,
  type MentorDistrictStudent,
} from './services/topperService';
import type { InspectedStudentVaultData } from './services/adminInspectorService';
import {
  installGlobalCrashCapture,
  buildManualGlitchDraft,
  submitCrashReportToMasterVault,
  clearPendingNativeCrashOnDevice,
  type CapturedCrashDraft,
  type CrashReportRecord,
} from './services/crashReporterService';
import {
  renderViewAsRoleBannerHtml,
  renderNavDrawerCloudSectionHtml,
  renderFirebaseVaultSettingsCardHtml,
  type FirebaseUiContext,
} from './ui/firebaseCloudPanels';
import {
  renderExamKpiGridHtml,
  renderQuestionStatusBadgeHtml,
  renderCbtPaletteLegendHtml,
  renderCbtSubmitSummaryTableHtml,
  renderHistoryAttemptCardHtml,
} from '@shared/utils/examUiShared';
import { classifySyllabusScope } from '@shared/data/syllabusScope';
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
      .then(async (mod) => {
        examPackUiModule = mod;
        // Heavy PYQ pools (jnvst + under-10, ~860 KB source) load as their own
        // lazy chunk and attach before the .finally re-render, so the first
        // exam-pack paint already carries its questions. Failure degrades to
        // notes/revision with empty PYQ sections instead of blocking the UI.
        try {
          const pyqMod = await import('@shared/data/examPackPyqData');
          mod.attachExamPackPyqData(pyqMod.getExamPackPyqDataBundle());
        } catch { /* pools unavailable: render notes/revision only */ }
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

import {
  renderAbhyasOsLogoHtml,
  ABHYAS_TRACK_CATEGORIES,
  ABHYAS_TRACKS,
  loadSelectedTrackId,
  saveSelectedTrackId,
  getTrackMetaById,
} from './ui/abhyasBrand';
import {
  evaluateBsebChoiceRule,
  scheduleSpacedCard,
  isSpacedCardDue,
  getNextReviewBadge,
  getLocalDateKey,
  extractChapterSvgDiagrams,
  buildInteractiveDiagramSvg,
  getDiagramPartNote,
  buildLastHourSubjectDigest,
  buildLastHourA4PrintHtml,
  type DiagramLabMode,
  type DiagramQuizEntry,
} from '@shared/data/examMasteryTools';
import { QUICK_REV_KEY, loadQuickRevState, saveQuickRevState, stopQrSprintTimer } from './ui/revisionPage';
import { CBT_EXAM_THEME_KEY, loadCbtExamTheme, saveCbtExamTheme } from './ui/cbtPage';
import {
  isOnboardingDone,
  markOnboardingDone,
  IN_PROGRESS_NOTES_KEY,
  IN_PROGRESS_REV_KEY,
  loadInProgressNotes,
  saveInProgressNotes,
  loadInProgressRevision,
} from './ui/settingsPage';
import {
  type TopicTaxonomyMap,
  getChapterNcertTopics,
  matchExactNcertSubTopic,
  filterItemsByTopicScope,
  prioritizeItemsByTopicScope,
  getSelectedTopicBadges,
  countSelectedHierarchy,
  expandHierarchyDraftSelection,
  computeTreeSelectionStates,
  toggleHierarchyNodeSelection,
  compactHierarchySelectionForApply,
} from '@shared/data/topicTaxonomyTools';
import {
  getChapterTopicListShared,
  inferTopicForTextShared,
} from '@shared/utils/topicInferenceShared';
import type { FormulaPocketEntry } from '@shared/data/formulaPocketSheet';
import {
  openInAppPdfViewerShared,
  renderInAppPdfModalHtmlShared,
  bindInAppPdfModalEventsShared,
  type InAppPdfViewerState,
  type PdfViewerHostAdapter,
} from '@shared/utils/pdfViewerShared';
import {
  renderCardPrevNextBarHtml,
  renderFlashcardAntiRepeatBarHtml,
  attachSwipeableFlashcardShared,
  bindImeSafeSearchInput,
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
  PyqFilterMode,
  RapidSprintSession,
  PracticeCatalogItem,
  SubjectiveItem,
  ChapterModel,
  SubjectFull,
  ModelPaper,
  TestResultSummary,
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
  ChapterQuizQuestion,
  ChapterQuizSession,
  ChapterQuizScoreRecord,
  ChapterFocusStat,
  FocusTrackerStore,
  NotesViewMode,
  BottomSheetOption,
  BottomSheetState,
  MatchPairItem,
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
  sanitizeMathText,
  sanitizeMathHtml,
  sanitizeHtmlAllowlist,
  esc,
  escMath,
  sanitizeHttpUrl,
} from '@shared/utils/mathSanitizer';
import {
  ALL_SUBJECT_IDS,
  DEFAULT_ENABLED_SUBJECTS,
  CLASS12_CBSE_IDS,
  HUMANITIES12_IDS,
  subjectClassLevelOf,
  subjectBoardOf11,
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
  matchesPyqFilter,
  resolveMcqQuestion,
  resolveMcqOptions,
  resolveMcqExplanation,
  buildAdvancedMcqHtml,
  hashStr,
  seededShuffle,
  normalizeSubjectsIndex,
} from '@shared/utils/bsebBlueprint';
import {
  hexToRgba,
  pickContrastInkForHex,
  THEME_PRESETS,
  normalizeThemeMode,
  resolveEffectiveThemeId,
  getThemePresetMeta,
} from '@shared/utils/themeRegistry';
import {
  COOKIE_CONSENT_KEY,
  renderCookieConsentBannerHtml as renderCookieConsentBannerHtmlUi,
} from './ui/cookieConsentBanner';
import {
  STUDENT_AVATARS,
  renderStudentAvatarSvg,
  renderSubjectIndicatorBadgeHtml,
} from './ui/studentAvatars';
import { renderAndroidAppDownloadCardHtml } from './ui/androidAppDownloadCard';


let qrDelegatedClickBound = false;
let qrDiagWrongResetTimer: number | null = null;
let qrMatchWrongResetTimer: number | null = null;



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

// isOnboardingDone() / markOnboardingDone() moved to src/ui/settingsPage.ts


function recordTodayStudyActivity(): void {
  const today = getTodayIsoLocal();
  if (!state.activeStudyDates.includes(today)) {
    state.activeStudyDates.push(today);
    state.activeStudyDates = state.activeStudyDates.slice(-45);
  }
  try {
    localStorage.setItem(ACTIVE_DATES_KEY, JSON.stringify(state.activeStudyDates));
  } catch {
    // ignore storage errors
  }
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




// loadInProgressNotes() / saveInProgressNotes() / loadInProgressRevision() moved to src/ui/settingsPage.ts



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



const ENCRYPTED_VAULT_PREFIX = 'bseb_encrypted_local_vault_v1_';

// loadCbtExamTheme() / saveCbtExamTheme() moved to src/ui/cbtPage.ts


const initialSettings = loadSettings();
applyDocumentTheme(initialSettings.themeMode, initialSettings.accentColor, initialSettings.uiScale);

const state = {
  tab: 'dashboard' as ActiveTab,
  printModalOpen: false,
  inlinePrintBarOpen: false,
  settingsModalOpen: false,
  profileModalOpen: false,
  courseChangerShowAll: false,
  infoPagesModalOpen: false,
  infoPageActive: 'privacy' as InfoPageId,
  guestPreview: false,
  forceStudentProfileView: false,
  profileToastText: '',
  profileDraft: {
    studentName: initialSettings.studentName || '',
    studentDistrict: getLocalStudentDistrict(),
    studentAvatar: initialSettings.studentAvatar || 'scholar',
    targetBoardScore: initialSettings.targetBoardScore || 90,
    studyMedium: initialSettings.studyMedium as StudyMedium,
    activeLanguageSubject: (initialSettings.activeLanguageSubject || 'hindi') as ActiveLanguageSubject,
    goalCategory: normalizeProfileGoalCategory(initialSettings.goalCategory),
    board: normalizeProfileBoard(initialSettings.board || (initialSettings.board11 === 'BSEB' ? 'BSEB' : 'BSEB')),
    classLevel: normalizeClassLevel(initialSettings.classLevel),
    board11: (initialSettings.board11 || 'CBSE') as 'CBSE' | 'BSEB',
    stream: normalizeProfileStream(initialSettings.stream || inferStreamFromSubjects(initialSettings.enabledSubjects)),
    targetTrackId: initialSettings.targetTrackId || loadSelectedTrackId(),
    enabledSubjects: [...initialSettings.enabledSubjects],
    dailyTargetGoal: initialSettings.dailyTargetGoal || 25,
  },
  settingsDropdownOpen: null as null | 'theme' | 'medium' | 'subjects' | 'evaluator' | 'target' | 'track',
  settingsToastText: '',
  crashBannerDraft: null as CapturedCrashDraft | null,
  crashModalOpen: false,
  crashModalDraft: null as CapturedCrashDraft | null,
  crashUserNote: '',
  crashSubmitting: false,
  crashSubmitFeedback: '',
  bookmarksDrawerOpen: false,
  pinnedTopics: (() => {
    try {
      const raw = localStorage.getItem('bseb_saarthi_pinned_topics_v1');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  })() as Array<{
    key: string;
    subjectId: string;
    subjectName: string;
    chapterId: number;
    chapterTitle: string;
    topicIdx: number;
    topicTitle: string;
    savedAt: number;
  }>,
  examDayChecklist: (() => {
    try {
      const raw = localStorage.getItem('bseb_saarthi_exam_day_checklist_v1');
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  })() as Record<string, boolean>,
  shareApkModalOpen: false,
  shareApkStatusText: '',
  chapterPickerOpen: false,
  chapterPickerSearch: '',
  chapterSearchOpen: false,
  chapterSearchQuery: '',
  chapterSearchMatchLabel: '',
  notesToolsDrawerOpen: false,
  notesTopicMode: true,
  notesActiveTopicIdx: 0,
  notesPassedTopicKeys: new Set<string>(),
  notesInteractiveQuizAnswers: {} as Record<string, number>,
  topicRecallGate: null as null | {
    subjectId: string;
    chapterId: number;
    topicIdx: number;
    totalTopics: number;
    topicTitle: string;
    isFinalTopic: boolean;
    questions: Array<{
      mcq: McqItem;
      level: 'easy' | 'moderate' | 'hard';
      levelLabel: string;
      timeLimitSec: number;
    }>;
    currentIndex: number;
    remainingSec: number;
    selectedOpt: number | null;
    timedOut: boolean;
    correctCount: number;
    missedCount: number;
    finished: boolean;
  },
  topicRecallTimerHandle: null as number | null,
  streakModalOpen: false,
  xpBreakdownModalOpen: false,
  targetModalOpen: false,
  targetWizardOpen: false,
  targetPlan: loadDailyTargetPlan(initialSettings.dailyTargetGoal || 25),
  inProgressNotes: loadInProgressNotes(),
  inProgressRevision: loadInProgressRevision(),
  dashAnalyticsTab: 'mastery' as 'mastery' | 'topics' | 'trend' | 'focus',
  dashExpandedMasterySub: '' as string,
  liveTestSyllabusModalOpen: false,
  activeTrackId: loadSelectedTrackId(),
  trackPickerExpanded: false,
  silentOtaSyncedOnce: false,
  onboardingOpen: !isOnboardingDone(),
  onboardingStep: 1 as 1 | 2 | 3,
  onboardingStepDir: 'next' as 'next' | 'prev',
  onboardingDraft: {
    studentName: initialSettings.studentName || '',
    studentDistrict: getLocalStudentDistrict(),
    studentAvatar: initialSettings.studentAvatar || 'scholar',
    studyMedium: initialSettings.studyMedium as StudyMedium,
    activeLanguageSubject: (initialSettings.activeLanguageSubject || 'hindi') as ActiveLanguageSubject,
    targetTrackId: initialSettings.targetTrackId || loadSelectedTrackId(),
    enabledSubjects: [...initialSettings.enabledSubjects],
    themeMode: initialSettings.themeMode as ThemeMode,
    dailyTargetGoal: initialSettings.dailyTargetGoal || 10,
    cardsGoal: 5,
    chaptersGoal: 1,
    goalCategory: normalizeProfileGoalCategory(initialSettings.goalCategory),
    board: normalizeProfileBoard(initialSettings.board || 'BSEB'),
    classLevel: (initialSettings.classLevel || '12') as string,
    stream: normalizeProfileStream(initialSettings.stream || inferStreamFromSubjects(initialSettings.enabledSubjects)),
    targetBoardScore: initialSettings.targetBoardScore || 90,
  },
  leaderboardModalOpen: false,
  leaderboardScope: 'all' as LeaderboardScope,
  leaderboardDistrict: 'all' as string,
  leaderboardEventId: '' as string,
  leaderboardLoading: false,
  leaderboardData: buildLocalLeaderboardSnapshot('all', 'all', '', initialSettings.studentName || 'Student') as LeaderboardSnapshot,
  communityState: loadCachedCommunityState() as LiveCommunityState,
  activeLiveEventId: '' as string,
  livePopupDismissedEventId: (() => {
    try {
      return window.sessionStorage.getItem('bseb_dismissed_live_popup_id') || '';
    } catch {
      return '';
    }
  })() as string,
  livePopupOpen: false,
  fb: {
    authReady: false,
    authBusy: false,
    authError: '',
    authProfileFetchFailed: false,
    signedInUid: '',
    profile: null as MasterUserProfile | null,
    emailVerified: false,
    viewAsRole: null as UserRole | null,
    lastOauthAccessToken: null as string | null,
    vaultSnapshot: getActiveStudentVaultSnapshot() as StudentVaultSnapshot,
    vaultSyncToast: '',
    contentCdnConfig: getContentCdnConfigSync() as ContentCdnConfig,
    contentCdnStatus: '',
    contentCdnBusy: false,
    contentCdnHealth: '',
    leaderboardConfig: loadLocalLeaderboardConfig() as LeaderboardDisplayConfig,
    leaderboardAdminStatus: '',
    topperModalOpen: false,
    topperTab: 'leaderboard' as 'leaderboard' | 'hard_mock' | 'notes',
    topperLoading: false,
    topperLeaderboard: [] as TopperShowcaseEntry[],
    selectedTopperAuthor: null as TopperShowcaseEntry | null,
    topperNotesLoading: false,
    topperNotes: getMyLocalTopperNotes() as TopperStrategyNote[],
    noteSubjectDraft: 'biology',
    noteTitleDraft: '',
    noteBodyDraft: '',
    noteTagsDraft: '',
    notePublishing: false,
    noteStatusToast: '',
    mentorModalOpen: false,
    mentorLoading: false,
    mentorStudentsLoaded: false,
    mentorStudentsAttempted: false,
    mentorDistrictFilter: 'all',
    mentorStudents: [] as MentorDistrictStudent[],
    mentorError: '',
    adminModalOpen: false,
    adminTab: 'users' as 'users' | 'questions' | 'features' | 'leaderboard' | 'megatest' | 'alerts' | 'aigen' | 'uninstall' | 'cloudotp' | 'studio' | 'roles' | 'crashes' | 'teamrooms' | 'contentcdn' | 'audit' | 'deletions',
    adminAuditLogs: [] as Array<{ id: string; actorUid: string; actorEmail: string; action: string; target: string; before: string; after: string; timestamp: string }>,
    adminAuditLoading: false,
    adminDeletionRequests: [] as DataDeletionRequestDoc[],
    adminDeletionLoading: false,
    adminDeletionBusyUid: '',
    adminDeletionStatus: '',
    guardianConsentChecked: false,
    guardianPromptSaving: false,
    guardianPromptError: '',
    ownDeletionRequest: null as DataDeletionRequestDoc | null,
    deletionRequestBusy: false,
    deletionRequestStatus: '',
    userFeatureGrants: {} as FeatureGrantMap,
    userFeatureGrantsUid: '',
    adminInspectGrants: {} as FeatureGrantMap,
    adminInspectGrantsDraft: {} as Partial<Record<AppFeatureId, 'default' | 'on' | 'off'>>,
    adminInspectGrantsBusy: false,
    adminInspectGrantsStatus: '',
    adminLoading: false,
    adminQSyncing: false,
    adminQSyncStatus: '',
    adminQSubjects: [] as CompactSubjectSummary[],
    adminQItems: [] as SyncedAdminQuestion[],
    adminQClassFilter: 'all',
    adminQSubjectFilter: 'all',
    adminQChapterFilter: 'all',
    adminQSourceFilter: 'all',
    adminQTypeFilter: 'all' as 'all' | 'mcq' | 'short' | 'long' | 'edited',
    adminQSearch: '',
    adminQPage: 0,
    adminQEditItem: null as {
      subjectId: string;
      bankKey?: string;
      id: string;
      chapterId: number;
      question: string;
      options: string[];
      correctIndex: number;
      explanation: string;
      qtype?: AdminQuestionType;
      isEdited?: boolean;
      isCustom: boolean;
    } | null,
    adminQCountsByClass: {} as Record<string, number>,
    adminFeatureControls: readCachedFeatureControls() as FeatureControlsConfig,
    adminFeatureScopeId: 'class_6',
    adminFeatureSaving: false,
    adminFeatureStatus: '',
    adminUsersLoaded: false,
    adminUsersAttempted: false,
    adminError: '',
    adminEmailFilter: '',
    adminDistrictFilter: 'all',
    adminRoleFilter: 'all' as UserRole | 'all',
    adminUsers: [] as MasterUserProfile[],
    uninstallRequests: [] as Array<Record<string, unknown>>,
    authSettings: null as import('./services/authConfigService').AuthSettings | null,
    deviceOemInfo: null as {
      manufacturer?: string;
      brand?: string;
      model?: string;
      oemKey?: string;
      storeName?: string;
      storePackage?: string;
      storeInstalled?: boolean;
      deepLink?: string;
    } | null,
    updateRouterConfig: null as import('./services/updateRouterService').UpdateRouterConfig | null,
    customRoles: [] as Array<Record<string, unknown>>,
    adminPageIndex: 0,
    adminCursorStack: [null] as Array<QueryDocumentSnapshot<DocumentData> | null>,
    adminNextCursor: null as QueryDocumentSnapshot<DocumentData> | null,
    adminHasMore: false,
    adminRoleSavingUid: '',
    adminToast: '',
    adminCrashReports: [] as CrashReportRecord[],
    adminCrashStatusFilter: 'all' as 'all' | 'open' | 'resolved',
    adminQuestionReports: [] as QuestionReport[],
    adminQuestionReportStatusFilter: 'all' as 'all' | QuestionReportStatus,
    adminQuestionReportBusyId: '',
    adminTeamRooms: [] as TeamRoom[],
    adminCrashLoading: false,
    adminCrashError: '',
    adminCrashExpandedId: '',
    adminCrashActionBusyId: '',
    inspectorOpen: false,
    inspectorLoading: false,
    inspectorData: null as InspectedStudentVaultData | null,
  },
  seenHistory: loadSeenHistory(),
  bookmarks: loadBookmarks(),
  completedChapters: loadCompletedChapters(),
  settings: initialSettings,
  updateChecking: false,
  updateStatusText: '',
  otaChecking: false,
  otaProgress: 0,
  otaStatusText: '',
  backupStatusText: '',
  inAppPdfViewer: null as null | {
    ebookId: string;
    title: string;
    url: string;
    mode: 'native' | 'web_blob' | 'web_iframe';
    pageCount: number;
    currentPage: number;
    zoom: number;
    nightMode: boolean;
    fitWidth: boolean;
    chromeVisible: boolean;
    loading: boolean;
    pageDataUrl: string;
    blobUrl: string;
    error: string;
  },
  latestRelease: null as WebReleaseInfo | null,
  unifiedUpdateModalOpen: false,
  updateReadyBannerTag: '',
  updateReadyBannerUrl: '',
  appVersion: {
    versionName: '',
    versionCode: 0,
    otaBundleVersion: '',
    otaGeneratedAt: '',
    otaFileCount: 0,
    otaLastSyncedMs: 0,
    readyApkTag: '',
    isAndroidApp: false,
  } as AppVersionInfo,
  pdfStatusToast: '',
  navDrawerOpen: false,
  navDrawerBookmarksOpen: false,
  ttsPlaying: false,
  ttsActiveSource: '' as string,
  notesAudioBarOpen: false,
  customFlashcards: loadCustomSnapFlashcards(),
  snapFlashcardModalOpen: false,
  snapFlashcardSubjectId: initialSettings.defaultSubjectId || 'biology',
  snapFlashcardChapterId: 1,
  snapFlashcardFront: '',
  snapFlashcardBack: '',
  snapFlashcardStatus: '',
  formulaSheetModalOpen: false,
  formulaSheetSubjectId: ['physics', 'chemistry', 'biology', 'mathematics'].includes(initialSettings.defaultSubjectId)
    ? initialSettings.defaultSubjectId
    : 'physics',
  formulaSheetUnitId: 'all',
  formulaSheetHideRhs: false,
  formulaSheetRevealed: {} as Record<string, boolean>,
  chapterFlashcardsOpen: false,
  chapterFlashcardsIdx: 0,
  chapterFlashcardsFlipped: false,
  chapterFlashcardsFilter: 'all' as 'all' | 'revise' | 'known',
  chapterFlashcardsShuffleSeed: 0,
  chapterFlashcardsSessionRatings: {} as Record<string, 'known' | 'revise'>,
  chapterQuizModalOpen: false,
  chapterQuiz: null as ChapterQuizSession | null,
  chapterQuizScores: (() => {
    try {
      const raw = localStorage.getItem('bseb_ncert_chapter_quiz_scores_v1');
      if (!raw) return {} as Record<string, ChapterQuizScoreRecord>;
      const parsed = JSON.parse(raw) as Record<string, ChapterQuizScoreRecord>;
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {} as Record<string, ChapterQuizScoreRecord>;
    }
  })(),
  focusStore: (() => {
    try {
      const raw = localStorage.getItem('bseb_chapter_focus_sessions_v1');
      if (!raw) return { byChapter: {}, history: [] } as FocusTrackerStore;
      const parsed = JSON.parse(raw) as Partial<FocusTrackerStore>;
      return {
        byChapter: parsed?.byChapter && typeof parsed.byChapter === 'object' ? parsed.byChapter : {},
        history: Array.isArray(parsed?.history) ? parsed.history.slice(0, 50) : [],
      } as FocusTrackerStore;
    } catch {
      return { byChapter: {}, history: [] } as FocusTrackerStore;
    }
  })(),
  focusTimer: {
    notesOpen: false,
    logOpen: false,
    subjectId: initialSettings.defaultSubjectId || 'biology',
    chapterId: 1,
    chapterTitle: '',
    durationMin: 25,
    remainingSec: 25 * 60,
    elapsedSec: 0,
    running: false,
    handle: null as number | null,
  },
  uninstallProtectionActive: null as boolean | null,
  uninstallDialogOpen: false,
  uninstallStatus: '',
  uninstallReleasePopup: null as { title: string; message: string; adminMessage?: string } | null,
  demoStudentMode: false,
  demoStudentProfile: null as { name: string; classLevel: string; trackId: string } | null,
  demoBuilderOpen: false,
  countdownExamYear: resolveActiveExamYear(),
  countdownSubjectId: initialSettings.defaultSubjectId || 'biology',
  activeStudyDates: loadActiveStudyDates(),
  streakFreezeInfo: syncStreakFreezeShield(loadActiveStudyDates()) as StreakFreezeSyncResult,
  notices: noticeSyncManager.loadCachedNotices() as BsebOfficialNotice[],
  noticesDrawerOpen: false,
  noticesCategoryFilter: 'all' as NoticeCategoryFilter,
  noticesPageFilter: 'all' as 'all' | 'board' | 'jee' | 'neet',
  featureControls: readCachedFeatureControls() as FeatureControlsConfig,
  noticesSeenIds: loadSeenNoticeIds(),
  noticesLoading: false,
  noticesLastSynced: '',
  noticesSyncSource: '' as string,
  notesTopMode: 'notes' as 'notes' | 'ebooks',
  ebooksCatalog: null as OfficialEbooksCatalog | null,
  ebookSelectedSubjectId: null as string | null,
  downloadedEbookIds: loadDownloadedEbooks(),
  downloadingEbookIds: new Set<string>(),
  omrDrawerOpen: false,
  omrFilter: 'all' as 'all' | 'marked' | 'unmarked' | 'extra',
  qrDiagramIdx: 0,
  qrDiagramMode: 'explore' as DiagramLabMode,
  qrDiagramRevealed: {} as Record<string, Record<number, boolean>>,
  qrDiagramActivePin: {} as Record<string, number>,
  qrDiagramMatchSelectedPin: {} as Record<string, number | null>,
  qrDiagramMatchSelectedLabel: {} as Record<string, number | null>,
  qrDiagramMatchMatched: {} as Record<string, Record<number, boolean>>,
  qrDiagramMatchWrong: {} as Record<string, { pin: number; labelNum: number } | null>,
  qrDiagramMatchMistakes: {} as Record<string, number>,
  qrDiagramMatchLastMatched: {} as Record<string, { pin: number; title: string; fn: string; examTip: string } | null>,
  qrDiagramQuizState: {} as Record<
    string,
    {
      order: number[];
      idx: number;
      results: Record<number, 'correct' | 'wrong'>;
      chosenOpt: number | null;
      score: number;
    }
  >,
  qrDiagramWholeSubject: false,
  qrDiagramLabelAssign: {} as Record<string, Record<number, number>>,
  qrDiagramLabelSelectedPin: {} as Record<string, number | null>,
  qrDiagramLabelChecked: {} as Record<string, boolean>,
  qrDueIdx: 0,
  qrDueFlipped: false,
  autoGradeFeedback: {} as Record<string, string>,
  autoGradeDetails: {} as Record<
    string,
    SubjectiveRubricResult & { engine: string; subTopicLabel?: string; weakTagged?: boolean }
  >,
  webOcrPreviews: {} as Record<string, string>,
  subjectsIndex: [] as SubjectSummary[],
  subjectCache: new Map<string, SubjectFull>(),
  modelPapers: [] as ModelPaper[],
  modelPaperBanks: new Map<string, ModelPaper[]>(),
  practiceExtraBank: {} as Record<string, PracticeExtraSubjectBank>,
  practiceSetsCatalogCache: null as PracticeCatalogItem[] | null,
  activeSubjectId: initialSettings.defaultSubjectId,
  activeScope: 'single' as ExportScope,
  activeUnitId: 'unit-1',
  activeChapterId: 1,
  activeSelectedChapterIds: new Set<number>(),
  activeSelectedTopicIds: new Set<string>(),
  activeSelectedSubTopicIds: new Set<string>(),
  topicTaxonomy: {} as TopicTaxonomyMap,
  notesViewMode: 'subjects' as NotesViewMode,
  notesExpandedUnits: new Set<string>(),
  notesFullScreen: false,
  notesPrintFriendly: false,
  customDiagramImages: new Map<string, string>(),
  sheetPicker: null as BottomSheetState | null,
  pdfBuilderScope: 'book' as 'book' | 'units' | 'custom',
  pdfBuilderUnitIds: new Set<string>(),

  print: loadSavedPrintState(initialSettings),

  // Dedicated Quick Revision Studio (6 modes) & Compact Dashboard UI state
  dashTab: 'board' as 'board' | 'custom',
  dashTrendSubject: 'all',
  qrModalOpen: false,
  builderExpanded: false,
  boardSubId: initialSettings.defaultSubjectId,
  boardModelYear: '2027',
  quickRev: loadQuickRevState(),
  qrMode: 'flashcards' as QrMode,
  qrSubjectId: initialSettings.defaultSubjectId,
  qrChapterId: 1,
  qrSelectedChapters: new Set<number>(),
  qrSelectedTopicIds: new Set<string>(),
  qrSelectedSubTopicIds: new Set<string>(),
  qrSelectedTopic: '',
  qrCardIdx: 0,
  qrCardFlipped: false,
  qrBioDefsOnly: false,
  qrFcSearch: '',
  qrFcFilter: 'all' as 'all' | 'unseen' | 'revise' | 'known',
  qrFcShuffleSeed: 0,
  qrDrillRevealed: {} as Record<string, boolean>,
  qrSprint: null as RapidSprintSession | null,
  qrSprintHandle: null as number | null,
  qrTfIdx: 0,
  qrTfAnswers: {} as Record<string, boolean>,
  qrFbIdx: 0,
  qrFbAnswers: {} as Record<string, string>,
  qrAutoPlayIdx: 0,
  qrAutoPlayRunning: false,
  qrAutoPlayVoice: false,
  qrAutoPlaySpeedMs: 4000,
  qrAutoPlayHandle: null as number | null,
  qrMatch: null as MatchRoundState | null,
  chapterPodcast: {
    playing: false,
    paused: false,
    subjectId: '',
    chapterId: 0,
    index: 0,
    rate: 1.0 as 1.0 | 1.25 | 1.5,
    items: [] as Array<{ label: string; text: string; lang: string }>,
  },

  // 4-Layer Multi-Layered Target Mode + Smart Test Builder
  targetLayerMode: 'progressive' as 'progressive' | 'blend',
  targetActiveLayer: 1 as 1 | 2 | 3 | 4,
  targetDailyGoal: [10, 20, 35, 50, 70].includes(initialSettings.dailyTargetGoal) ? initialSettings.dailyTargetGoal : 20,
  targetBlend: { l1: 25, l2: 30, l3: 30, l4: 15 },
  testHubScopeOpen: false,
  testBuilderPreset: '' as '' | 'weak' | 'unseen' | 'board_vvi' | 'blitz',
  testBuilderFormat: 'mcq' as 'mcq' | 'mcq_ar' | 'full_subj',
  testBuilderGrading: 'instant' as 'instant' | 'exam',
  testBuilderTimer: 'auto' as 'auto' | 'custom_15' | 'custom_30' | 'custom_60' | 'untimed',

  // Upgraded Mobile-First Custom Model Test Builder
  builderSubjectId: 'biology',
  builderSelectedChapters: new Set<number>(),
  builderChapterSearch: '',
  builderDifficulty: 'board' as DifficultyMode,
  builderPracticeMode: 'timed' as PracticeMode,
  builderMcqCount: 35,
  builderShortCount: 10,
  builderLongCount: 3,
  builderDurationMin: 90,

  // Subject-First Progressive Test Hub (mirroring Notes hierarchy)
  testHubSubjectId: null as string | null,
  testHubPanel: 'practice' as 'practice' | 'series',
  testHubSubTab: 'setup2027' as 'setup2027' | 'models' | 'sentup' | 'ncert' | 'vvi' | 'saved',
  testHubExpandedUnits: new Set<string>(),
  testHubSelectedChapters: new Set<number>(),
  testHubSelectedTopicIds: new Set<string>(),
  testHubSelectedSubTopicIds: new Set<string>(),
  testHubPracticeMode: 'instant' as PracticeMode,
  activeCategory: 'all' as PracticeCategory,
  filterSubject: 'all',
  filterYear: 'all',
  launchPracticeMode: 'timed' as PracticeMode,
  pyqSubjectId: 'biology',
  pyqChapterMode: 'full' as 'full' | 'specific',
  pyqSelectedChapters: new Set<number>(),
  pyqTimerMin: 60,

  // Live CBT + Bilingual Display Mode + Offline Question Bookmarks
  activeTest: null as ActiveTestSession | null,
  activeSection: 'A' as 'A' | 'B' | 'C',
  cbtLangMode: 'both' as 'auto' | 'hi' | 'en' | 'both',
  cbtChoiceNotice: '',
  cbtPaletteOpen: false,
  cbtPaletteSec: 'A' as 'A' | 'B' | 'C',
  cbtExamTheme: loadCbtExamTheme() as 'light' | 'dark',
  cbtOmrMode: (() => {
    try {
      return localStorage.getItem('bseb_saarthi_omr_mode_v1') === '1';
    } catch {
      return false;
    }
  })(),
  cbtSubmitConfirmOpen: false,
  cbtReviewFilter: 'all' as 'all' | 'wrong' | 'correct' | 'subjective' | 'unattempted',
  cbtVoiceActiveKey: '',
  cbtVoiceInterim: '',
  cbtVoiceStatus: '',
  cbtVoiceLang: 'auto' as 'auto' | 'hi-IN' | 'en-IN' | 'ur-PK',
  timerHandle: null as number | null,
  savedQuestions: loadSavedQuestions(),

  // Pre-Exam Integrity Check & Proctored Exam Lock Shield
  pendingExamSession: null as ActiveTestSession | null,
  pendingSprintLaunch: null as { subjectId: string; chapterIds: number[]; title: string } | null,
  examLockPinning: true,
  examLockImmersive: true,
  examLockDnd: true,
  examEnvStatus: {
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : false,
    networkType: typeof navigator !== 'undefined' && navigator.onLine ? 'Online' : 'Offline',
    dndGranted: false,
    dndActive: false,
    screenPinned: false,
    fullscreenActive: false,
    isLocked: false,
    isNativeAndroid: false,
  } as ExamEnvironmentStatus,
  examOfflineHelpVisible: false,
  examInstructionsAck: true,

  // Test History & Performance Analytics Hub
  testHistoryHubOpen: false,
  testHistoryTab: 'history' as 'history' | 'analytics',
  testHistorySubjectFilter: 'all',
  testHistorySort: 'latest' as 'latest' | 'highest' | 'review',
  reviewingHistoryId: null as string | null,
  historyReviewFilter: 'all' as 'all' | 'wrong' | 'correct' | 'subjective' | 'unattempted',

  analytics: loadAnalytics(),
};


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
let postAuthWarmupScheduled = false;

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

// ==================== A4 NOTES RENDERER ====================

// A4 notes renderer + topic-recall gate live in ./ui/notesRenderer.ts and
// ./ui/notesTopicRecall.ts (main.ts module split 2.1,
// docs/MAIN-TS-MODULE-SPLIT-PLAN.md). Eager imports on purpose: the notes tab
// and its reader/quiz paths use them on first notes render, so they are not
// lazy chunks. The wrappers keep the original names and signatures so no call
// site changed, and `state` stays in this file as the single source of truth.
export type NotesRendererShellFns = {
  formatSubjectDisplayName: typeof formatSubjectDisplayName;
  formatUnitHeading: typeof formatUnitHeading;
  getAllowedThemesResolution: typeof getAllowedThemesResolution;
  getNativeBridge: typeof getNativeBridge;
  getVisibleSubjects: typeof getVisibleSubjects;
  isFeatureActive: typeof isFeatureActive;
  renderApp: typeof renderApp;
  resolveSubjPoints: typeof resolveSubjPoints;
  resolveSubjQuestion: typeof resolveSubjQuestion;
  ui: typeof ui;
  uiCount: typeof uiCount;
  useEnglishFor: typeof useEnglishFor;
};

export type NotesTopicRecallShellFns = {
  formatSubjectDisplayName: typeof formatSubjectDisplayName;
  persistAnalytics: typeof persistAnalytics;
  recordQuickRevMistake: typeof recordQuickRevMistake;
  renderApp: typeof renderApp;
  setChapterCompleted: typeof setChapterCompleted;
  ui: typeof ui;
  useEnglishFor: typeof useEnglishFor;
};

function notesRendererDeps(): NotesRendererDeps {
  return {
    formatSubjectDisplayName,
    formatUnitHeading,
    getAllowedThemesResolution,
    getNativeBridge,
    getVisibleSubjects,
    isFeatureActive,
    renderApp,
    resolveSubjPoints,
    resolveSubjQuestion,
    state,
    ui,
    uiCount,
    useEnglishFor,
  };
}

function notesTopicRecallDeps(): NotesTopicRecallDeps {
  return {
    formatSubjectDisplayName,
    persistAnalytics,
    recordQuickRevMistake,
    renderApp,
    setChapterCompleted,
    state,
    ui,
    useEnglishFor,
  };
}

function buildChapterPyqFlowHtml(chapter: ChapterModel, isUrdu = false, useEn = false): string {
  return notesRendererBuildChapterPyqFlowHtml(notesRendererDeps(), chapter, isUrdu, useEn);
}

function buildExpected2027Html(chapter: ChapterModel, isUrdu = false, useEn = false): string {
  return notesRendererBuildExpected2027Html(notesRendererDeps(), chapter, isUrdu, useEn);
}

function buildStructuredNotesHtml(chapter: ChapterModel, isUrdu = false, useEn = false): string {
  return notesRendererBuildStructuredNotesHtml(notesRendererDeps(), chapter, isUrdu, useEn);
}

function extractChapterTopics(
  chapter: ChapterModel,
  isUrdu: boolean,
  useEn: boolean,
): ChapterTopicSection[] {
  return notesRendererExtractChapterTopics(notesRendererDeps(), chapter, isUrdu, useEn);
}

function buildNotesReaderBarHtml(
  sub: SubjectFull,
  topicMeta?: { currentIdx: number; total: number } | null,
): string {
  return notesRendererBuildNotesReaderBarHtml(notesRendererDeps(), sub, topicMeta);
}

function cycleStudyReadingTheme(): void {
  notesRendererCycleStudyReadingTheme(notesRendererDeps());
}

function getDisplayStudentName(): string {
  return notesRendererGetDisplayStudentName(notesRendererDeps());
}

function renderEbooksSubpageHtml(subjectId: string): string {
  return notesRendererRenderEbooksSubpageHtml(notesRendererDeps(), subjectId);
}

function stopTopicRecallTimer(): void {
  notesTopicRecallStopTimer(notesTopicRecallDeps());
}

function logTopicRecallOutcome(
  subjectId: string,
  chapterId: number,
  topicTitle: string,
  mcq: McqItem,
  isCorrect: boolean,
): void {
  notesTopicRecallLogOutcome(notesTopicRecallDeps(), subjectId, chapterId, topicTitle, mcq, isCorrect);
}

function startTopicRecallCountdown(): void {
  notesTopicRecallStartCountdown(notesTopicRecallDeps());
}

function openTopicRecallGate(
  sub: SubjectFull,
  ch: ChapterModel,
  topic: ChapterTopicSection,
  totalTopics: number,
): void {
  notesTopicRecallOpenGate(notesTopicRecallDeps(), sub, ch, topic, totalTopics);
}

function completeTopicRecallAndAdvance(): void {
  notesTopicRecallCompleteAndAdvance(notesTopicRecallDeps());
}

function renderTopicRecallGateModalHtml(): string {
  return notesTopicRecallRenderGateModal(notesTopicRecallDeps());
}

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

// Notes tab renders lazily (bundle split Phase 2, docs/BUNDLE-SPLIT-PLAN.md):
// the module loads on first open and the tab re-renders once it arrives. The
// view itself lives in ./ui/notesTab.ts; deps are passed explicitly.
export type AppState = typeof state;

export type NotesTabShellFns = {
  ui: typeof ui;
  uiCount: typeof uiCount;
  getVisibleSubjects: typeof getVisibleSubjects;
  renderFeatureRestrictedCardHtml: typeof renderFeatureRestrictedCardHtml;
  renderEbooksSubpageHtml: typeof renderEbooksSubpageHtml;
  formatSubjectDisplayName: typeof formatSubjectDisplayName;
  useEnglishFor: typeof useEnglishFor;
  getSubjectCompletedChaptersCount: typeof getSubjectCompletedChaptersCount;
  formatUnitHeading: typeof formatUnitHeading;
  isChapterCompleted: typeof isChapterCompleted;
  getChapterFocusStat: typeof getChapterFocusStat;
  getSelectedChapters: typeof getSelectedChapters;
  extractChapterTopics: typeof extractChapterTopics;
  buildStructuredNotesHtml: typeof buildStructuredNotesHtml;
  buildChapterPyqFlowHtml: typeof buildChapterPyqFlowHtml;
  buildExpected2027Html: typeof buildExpected2027Html;
  buildNotesReaderBarHtml: typeof buildNotesReaderBarHtml;
  recordInProgressNote: typeof recordInProgressNote;
  isFeatureActive: typeof isFeatureActive;
  isSubjectEnabled: typeof isSubjectEnabled;
};

function notesTabDeps(): NotesTabDeps {
  return {
    state,
    ui,
    uiCount,
    getVisibleSubjects,
    renderFeatureRestrictedCardHtml,
    renderEbooksSubpageHtml,
    formatSubjectDisplayName,
    useEnglishFor,
    getSubjectCompletedChaptersCount,
    formatUnitHeading,
    isChapterCompleted,
    getChapterFocusStat,
    getSelectedChapters,
    extractChapterTopics,
    buildStructuredNotesHtml,
    buildChapterPyqFlowHtml,
    buildExpected2027Html,
    buildNotesReaderBarHtml,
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

function resolveQuestionSubTopic(
  subjectId: string,
  chapterId: number,
  questionText: string,
  useEn: boolean,
): {
  subTopicId: string;
  subTopicCode: string;
  subTopicLabel: string;
  unitLabel: string;
  chapterTitle: string;
} {
  const cid = chapterId || 1;
  const subSummary = state.subjectsIndex.find((s) => s.id === subjectId);
  const chSummary = subSummary?.chapterSummaries.find((c) => c.id === cid);
  const fullSub = state.subjectCache.get(subjectId);
  const chObj = fullSub?.chapters.find((c) => c.id === cid);
  const unitLabel = chSummary?.unitLabel || chObj?.unitLabel || '';
  const chapterTitle =
    (useEn ? chSummary?.titleEnglish || chObj?.titleEnglish : chSummary?.titleHindi || chObj?.titleHindi) ||
    chSummary?.titleHindi ||
    `Chapter ${cid}`;
  const matched = matchExactNcertSubTopic(state.topicTaxonomy, subjectId, cid, questionText, useEn, chObj);
  if (matched) {
    return {
      subTopicId: matched.id,
      subTopicCode: matched.code,
      subTopicLabel: matched.label,
      unitLabel,
      chapterTitle,
    };
  }
  return {
    subTopicId: `${subjectId}_c${cid}_general`,
    subTopicCode: `${cid}.1`,
    subTopicLabel: `${cid}.1 ${chapterTitle}`,
    unitLabel,
    chapterTitle,
  };
}

function recordQuickRevMistake(
  subjectId: string,
  chapterId: number,
  m: McqItem,
  meta?: SubTopicRouteMeta,
): void {
  if (!m || !m.question) return;
  const cid = chapterId || m.chapterId || 1;
  const id = `${subjectId}_${cid}_${hashStr(m.question.slice(0, 80))}`;
  const resolved = meta?.subTopicLabel
    ? meta
    : resolveQuestionSubTopic(subjectId, cid, `${m.question} ${m.questionEn || ''}`, useEnglishFor(subjectId));
  state.quickRev.mistakes = state.quickRev.mistakes.filter((x) => x.id !== id);
  state.quickRev.mistakes.unshift({
    id,
    subjectId,
    chapterId: cid,
    kind: 'mcq',
    question: m.question,
    questionEn: m.questionEn,
    options: m.options || [],
    optionsEn: m.optionsEn,
    correctIndex: m.correctIndex,
    explanation: m.explanation,
    explanationEn: m.explanationEn,
    subTopicId: resolved.subTopicId,
    subTopicCode: resolved.subTopicCode,
    subTopicLabel: resolved.subTopicLabel,
    unitLabel: resolved.unitLabel,
    year: m.year,
    missedAt: Date.now(),
  });
  state.quickRev.mistakes = state.quickRev.mistakes.slice(0, 80);
  saveQuickRevState(state.quickRev);
}

function recordSubjectiveMistake(
  subjectId: string,
  chapterId: number,
  q: SubjectiveItem,
  kind: 'short' | 'long',
  graded: SubjectiveRubricResult,
  meta?: SubTopicRouteMeta,
): void {
  if (!q || !q.question) return;
  const cid = chapterId || q.chapterId || 1;
  const id = `subj_${kind}_${subjectId}_${cid}_${hashStr(q.question.slice(0, 80))}`;
  const resolved = meta?.subTopicLabel
    ? meta
    : resolveQuestionSubTopic(subjectId, cid, `${q.question} ${q.questionEn || ''}`, useEnglishFor(subjectId));
  state.quickRev.mistakes = state.quickRev.mistakes.filter((x) => x.id !== id);
  state.quickRev.mistakes.unshift({
    id,
    subjectId,
    chapterId: cid,
    kind,
    question: q.question,
    questionEn: q.questionEn,
    options: [],
    correctIndex: -1,
    modelPoints: q.answerPoints || (q.answer ? [q.answer] : []),
    modelPointsEn: q.answerPointsEn || (q.answerEn ? [q.answerEn] : undefined),
    missedPoints: graded.missedPoints.slice(0, 6),
    awardedScore: graded.score,
    maxMarks: graded.maxMarks,
    subTopicId: resolved.subTopicId,
    subTopicCode: resolved.subTopicCode,
    subTopicLabel: resolved.subTopicLabel,
    unitLabel: resolved.unitLabel,
    year: q.year,
    missedAt: Date.now(),
  });
  state.quickRev.mistakes = state.quickRev.mistakes.slice(0, 80);
  saveQuickRevState(state.quickRev);
}

function clearQuickRevMistake(id: string): void {
  const before = state.quickRev.mistakes.length;
  state.quickRev.mistakes = state.quickRev.mistakes.filter((x) => x.id !== id);
  if (state.quickRev.mistakes.length !== before) saveQuickRevState(state.quickRev);
}

interface QrFlashcard {
  id: string;
  tag: string;
  front: string;
  back: string;
  chapterId?: number;
  topic?: string;
  isBioDef?: boolean;
  subTopicCode?: string;
}

interface QrTrueFalseItem {
  id: string;
  chapterId: number;
  topic: string;
  statement: string;
  isTrue: boolean;
  explanation: string;
}

interface QrFillBlankItem {
  id: string;
  chapterId: number;
  topic: string;
  prompt: string;
  answer: string;
  choices: string[];
  hint: string;
}

function getQrActiveChapters(fullSub?: SubjectFull): ChapterModel[] {
  if (!fullSub || !fullSub.chapters.length) return [];
  if (state.qrSelectedChapters.size > 0) {
    const list = fullSub.chapters.filter((c) => state.qrSelectedChapters.has(c.id));
    if (list.length > 0) return list;
  }
  const single = fullSub.chapters.find((c) => c.id === state.qrChapterId) || fullSub.chapters[0];
  return single ? [single] : [];
}

const diagramEntriesCache = new Map<string, DiagramQuizEntry[]>();

/**
 * Diagram Lab scope: by default every chapter of the whole subject is included,
 * so all NCERT diagrams are browsable. An explicit chapter selection narrows it,
 * unless the "Whole Subject" chip is active.
 */
function getDiagramEntriesForCurrentScope(useEn: boolean): DiagramQuizEntry[] {
  const sub = state.subjectCache.get(state.qrSubjectId);
  if (!sub) return [];
  const selected =
    state.qrSelectedChapters.size > 0
      ? sub.chapters.filter((c) => state.qrSelectedChapters.has(c.id))
      : [];
  const chapters = state.qrDiagramWholeSubject || selected.length === 0 ? sub.chapters : selected;
  const cacheKey = `${state.qrSubjectId}|${useEn ? 'en' : 'hi'}|${chapters.map((c) => c.id).join(',')}`;
  const cached = diagramEntriesCache.get(cacheKey);
  if (cached) return cached;
  const entries = extractChapterSvgDiagrams(state.qrSubjectId, chapters, useEn);
  diagramEntriesCache.set(cacheKey, entries);
  return entries;
}

function getChapterTopicList(chapter: ChapterModel, useEn: boolean, subjectIdOverride?: string): string[] {
  const sid = subjectIdOverride || state.qrSubjectId;
  return getChapterTopicListShared(
    chapter,
    useEn,
    state.topicTaxonomy,
    sid,
    { sanitizeMathText },
    { includeCode: true, sanitizeHeadings: true },
  );
}

function inferTopicForText(
  chapter: ChapterModel,
  text: string,
  useEn: boolean,
  fallbackIdx = 0,
  subjectIdOverride?: string,
): string {
  const sid = subjectIdOverride || state.qrSubjectId;
  return inferTopicForTextShared(
    chapter,
    text,
    useEn,
    { topicTaxonomy: state.topicTaxonomy, subjectId: sid, fallbackIdx },
    { sanitizeMathText },
    { includeCode: true, sanitizeHeadings: true },
  );
}

function topicStatKey(subjectId: string, chapterId: number, topic: string): string {
  return `${subjectId}::${chapterId}::${topic.toLowerCase().trim()}`;
}

function recordTopicAttempt(
  subjectId: string,
  chapterId: number,
  topic: string,
  isCorrect: boolean,
  meta?: SubTopicRouteMeta & { lastSource?: 'mcq' | 'short' | 'long' | 'rev' },
): void {
  const cleanTopic = (topic || '').trim();
  if (!cleanTopic) return;
  const key = topicStatKey(subjectId, chapterId, cleanTopic);
  const prev = state.quickRev.topicStats[key] || {
    subjectId,
    chapterId,
    topic: cleanTopic,
    subTopicId: meta?.subTopicId,
    subTopicCode: meta?.subTopicCode,
    unitLabel: meta?.unitLabel,
    correct: 0,
    total: 0,
    errors: 0,
    lastSource: meta?.lastSource || 'rev',
    lastSeenMs: 0,
  };
  prev.total += 1;
  if (isCorrect) {
    prev.correct += 1;
  } else {
    prev.errors = (typeof prev.errors === 'number' ? prev.errors : Math.max(0, prev.total - 1 - prev.correct)) + 1;
  }
  if (meta?.subTopicId) prev.subTopicId = meta.subTopicId;
  if (meta?.subTopicCode) prev.subTopicCode = meta.subTopicCode;
  if (meta?.unitLabel) prev.unitLabel = meta.unitLabel;
  if (meta?.lastSource) prev.lastSource = meta.lastSource;
  prev.lastSeenMs = Date.now();
  state.quickRev.topicStats[key] = prev;
  saveQuickRevState(state.quickRev);
}

function buildWebMultiChapterFlashcards(subjectId: string, chapters: ChapterModel[], topicFilter = ''): QrFlashcard[] {
  const isUrdu = isUrduSubjectId(subjectId);
  const useEn = useEnglishFor(subjectId);
  const cards: QrFlashcard[] = [];
  const seenFronts = new Set<string>();
  const multi = chapters.length > 1;
  const defLimit = multi ? 8 : 20;
  const factLimit = multi ? 6 : 12;
  const e27Limit = multi ? 4 : 6;
  const mcqLimit = multi ? 6 : 12;

  const pushCard = (c: QrFlashcard) => {
    const key = `${c.chapterId || 0}::${c.front.trim().toLowerCase().slice(0, 72)}`;
    if (!c.front.trim() || !c.back.trim() || seenFronts.has(key)) return;
    seenFronts.add(key);
    cards.push(c);
  };

  const chIdSet = new Set(chapters.map((c) => c.id));
  const extraBank = state.practiceExtraBank[subjectId];

  // Dedicated Biology NCERT Definitions & Terms Deck (100% curated + chapter definitions)
  if (subjectId === 'biology' && state.qrBioDefsOnly) {
    const bioDefs = extraBank?.bioDefinitions || [];
    bioDefs.forEach((bd) => {
      if (chIdSet.size > 0 && bd.chapterId && !chIdSet.has(bd.chapterId)) return;
      const front = useEn && bd.frontEn ? bd.frontEn : bd.frontHi;
      const back = useEn && bd.backEn ? bd.backEn : bd.backHi;
      const topic = (useEn ? bd.topicEn : bd.topicHi) || bd.topicHi || '';
      pushCard({
        id: bd.id,
        tag: `🧬 ${useEn ? 'Bio NCERT Term' : 'जीव विज्ञान NCERT परिभाषा'}${bd.chapterId ? ` · Ch ${bd.chapterId}` : ''}${bd.topicCode ? ` (${bd.topicCode})` : ''}`,
        front,
        back,
        chapterId: bd.chapterId,
        topic,
        isBioDef: true,
        subTopicCode: bd.topicCode,
      });
    });
    chapters.forEach((chapter) => {
      (chapter.definitions || []).forEach((d, i) => {
        if (!d || !d.term || !d.definition) return;
        const topic = inferTopicForText(chapter, `${d.term} ${d.definition}`, useEn, i);
        pushCard({
          id: `bio_def_c${chapter.id}_${i}`,
          tag: `🧬 Ch ${chapter.id} · ${topic}`,
          front: useEn && d.englishTerm ? `${d.englishTerm} (${d.term})` : d.englishTerm ? `${d.term} (${d.englishTerm})` : d.term,
          back: d.definition,
          chapterId: chapter.id,
          topic,
          isBioDef: true,
        });
      });
    });
  } else {
    state.customFlashcards
      .filter((cf) => cf.subjectId === subjectId && (chIdSet.size === 0 || chIdSet.has(cf.chapterId)))
      .forEach((cf) => {
        pushCard({
          id: cf.id,
          tag: `📷 ${useEn ? 'Personal Snap Card' : 'मेरा स्नैप कार्ड'} · Ch ${cf.chapterId}`,
          front: cf.front,
          back: cf.back,
          chapterId: cf.chapterId,
          topic: 'Personal Snap Note',
        });
      });

    // Include expanded PCBM topic-mapped flashcards from practice_bank/*.json
    if (extraBank && Array.isArray(extraBank.flashcards)) {
      extraBank.flashcards.forEach((bf) => {
        if (chIdSet.size > 0 && bf.chapterId && !chIdSet.has(bf.chapterId)) return;
        const front = useEn && bf.frontEn ? bf.frontEn : bf.frontHi;
        const back = useEn && bf.backEn ? bf.backEn : bf.backHi;
        const topic = (useEn ? bf.topicEn : bf.topicHi) || bf.topicHi || '';
        const isDef = bf.kind === 'definition' || bf.kind === 'bio_definition';
        pushCard({
          id: bf.id,
          tag: `${bf.chapterId ? `Ch ${bf.chapterId} · ` : ''}${isDef ? (useEn ? 'NCERT Definition' : 'NCERT परिभाषा') : useEn ? 'NCERT Concept' : 'NCERT अवधारणा'}${bf.topicCode ? ` (${bf.topicCode})` : ''}`,
          front,
          back,
          chapterId: bf.chapterId,
          topic,
          isBioDef: subjectId === 'biology' && isDef,
          subTopicCode: bf.topicCode,
        });
      });
    }

    chapters.forEach((chapter) => {
      const chPrefix = multi ? `Ch ${chapter.id} · ` : '';
      if (Array.isArray(chapter.definitions)) {
        chapter.definitions.slice(0, defLimit).forEach((d, i) => {
          if (!d || !d.term || !d.definition) return;
          const topic = inferTopicForText(chapter, `${d.term} ${d.definition}`, useEn, i);
          pushCard({
            id: `${subjectId}_c${chapter.id}_def_${i}`,
            tag: `${chPrefix}${isUrdu ? 'اصطلاح' : useEn ? 'Definition' : 'परिभाषा'} · ${topic}`,
            front: useEn && d.englishTerm ? `${d.englishTerm} (${d.term})` : d.englishTerm ? `${d.term} (${d.englishTerm})` : d.term,
            back: d.definition,
            chapterId: chapter.id,
            topic,
            isBioDef: subjectId === 'biology',
          });
        });
      }

      const facts =
        useEn && chapter.importantFactsEn && chapter.importantFactsEn.length
          ? chapter.importantFactsEn
          : chapter.importantFacts || [];
      facts.slice(0, factLimit).forEach((f, i) => {
        const text = String(f || '').trim();
        if (!text) return;
        const colon = text.indexOf(':');
        const dash = text.indexOf('—');
        const sep = colon > 2 && colon < 65 ? colon : dash > 2 && dash < 65 ? dash : -1;
        const topic = inferTopicForText(chapter, text, useEn, i);
        pushCard({
          id: `${subjectId}_c${chapter.id}_fact_${i}`,
          tag: `${chPrefix}${isUrdu ? 'اہم نکتہ' : useEn ? 'Formula / Fact' : 'सूत्र / तथ्य'} · ${topic}`,
          front:
            sep > 0
              ? text.slice(0, sep).trim()
              : useEn
                ? `Key Concept #${i + 1} — ${chapter.titleEnglish || chapter.titleHindi}`
                : `मुख्य तथ्य #${i + 1} — ${chapter.titleHindi}`,
          back: sep > 0 ? text.slice(sep + 1).trim() : text,
          chapterId: chapter.id,
          topic,
        });
      });

      if (chapter.expected2027 && Array.isArray(chapter.expected2027.mcqs)) {
        chapter.expected2027.mcqs.slice(0, e27Limit).forEach((m, i) => {
          const opts = resolveMcqOptions(m, useEn);
          const ans = opts[m.correctIndex] || '';
          const expl = resolveMcqExplanation(m, useEn);
          const q = resolveMcqQuestion(m, useEn);
          const topic = inferTopicForText(chapter, `${q} ${ans}`, useEn, i);
          pushCard({
            id: `${subjectId}_c${chapter.id}_e27_${i}`,
            tag: `${chPrefix}${isUrdu ? '🎯 2027 متوقع' : useEn ? '🎯 2027 Expected' : '🎯 2027 संभावित'} · ${topic}`,
            front: q,
            back: ans + (expl ? ` — ${expl}` : ''),
            chapterId: chapter.id,
            topic,
          });
        });
      }

      (chapter.mcqs || []).slice(0, mcqLimit).forEach((m, i) => {
        const opts = resolveMcqOptions(m, useEn);
        const ans = opts[m.correctIndex] || '';
        const expl = resolveMcqExplanation(m, useEn);
        const q = resolveMcqQuestion(m, useEn);
        const topic = inferTopicForText(chapter, `${q} ${ans}`, useEn, i);
        pushCard({
          id: `${subjectId}_c${chapter.id}_mcq_${i}`,
          tag: `${chPrefix}${m.year ? `[${m.year}] ` : ''}${topic}`,
          front: q,
          back: ans + (expl ? ` — ${expl}` : ''),
          chapterId: chapter.id,
          topic,
        });
      });
    });
  }

  let scopedCards = cards;
  if (state.qrSelectedTopicIds.size > 0 || state.qrSelectedSubTopicIds.size > 0) {
    scopedCards = filterItemsByTopicScope(
      cards,
      (c) => `${c.tag} ${c.front} ${c.back} ${c.topic || ''}`,
      (c) => c.chapterId,
      state.topicTaxonomy,
      subjectId,
      state.qrSelectedTopicIds,
      state.qrSelectedSubTopicIds,
      3,
    );
  }
  const topicFiltered = topicFilter
    ? scopedCards.filter((c) => (c.topic || '').toLowerCase() === topicFilter.toLowerCase())
    : scopedCards;
  let finalList = topicFiltered.length > 0 ? topicFiltered : scopedCards;

  // Search filter
  const q = state.qrFcSearch.trim().toLowerCase();
  if (q) {
    finalList = finalList.filter(
      (c) =>
        c.front.toLowerCase().includes(q) ||
        c.back.toLowerCase().includes(q) ||
        c.tag.toLowerCase().includes(q) ||
        (c.topic || '').toLowerCase().includes(q),
    );
  }

  // Mastery / Unseen filter
  const fcScopeKey = `fc_${subjectId}`;
  if (state.qrFcFilter === 'unseen') {
    finalList = finalList.filter((c) => getSeenTimestamp(fcScopeKey, c.id) === 0 && !state.quickRev.cardMastery[c.id]);
  } else if (state.qrFcFilter === 'revise') {
    finalList = finalList.filter((c) => state.quickRev.cardMastery[c.id]?.status === 'revise');
  } else if (state.qrFcFilter === 'known') {
    finalList = finalList.filter((c) => state.quickRev.cardMastery[c.id]?.status === 'known');
  }

  // Smart Anti-Repetition ordering (Revise-due & Unseen first, then oldest seen)
  const { ordered } = sortByAntiRepetition(finalList, fcScopeKey, (c) => c.id, state.qrFcShuffleSeed);
  const prio = (c: QrFlashcard) => {
    const st = state.quickRev.cardMastery[c.id];
    const seenTs = getSeenTimestamp(fcScopeKey, c.id);
    if (st?.status === 'revise') return 0;
    if (seenTs === 0 && !st) return 1;
    if (!st) return 2;
    return 3;
  };
  return ordered.sort((a, b) => prio(a) - prio(b));
}

function buildWebTrueFalseItems(subjectId: string, chapters: ChapterModel[], topicFilter = ''): QrTrueFalseItem[] {
  const useEn = useEnglishFor(subjectId);
  const items: QrTrueFalseItem[] = [];
  const chIdSet = new Set(chapters.map((c) => c.id));
  const extraBank = state.practiceExtraBank[subjectId];

  // Merge expanded PCBM True/False items from practice_bank
  if (extraBank && Array.isArray(extraBank.trueFalse)) {
    extraBank.trueFalse.forEach((tf) => {
      if (chIdSet.size > 0 && tf.chapterId && !chIdSet.has(tf.chapterId)) return;
      const statement = useEn && tf.statementEn ? tf.statementEn : tf.statementHi;
      const expl = (useEn && tf.explanationEn ? tf.explanationEn : tf.explanationHi) || '';
      const topic = (useEn && tf.topicEn ? tf.topicEn : tf.topicHi) || '';
      if (!statement) return;
      items.push({
        id: tf.id,
        chapterId: tf.chapterId || 1,
        topic,
        statement,
        isTrue: Boolean(tf.isTrue),
        explanation: expl,
      });
    });
  }

  chapters.forEach((ch) => {
    const pool = [...(ch.expected2027?.mcqs || []), ...(ch.mcqs || [])];
    pool.slice(0, chapters.length > 1 ? 6 : 12).forEach((m, idx) => {
      const q = sanitizeMathText(resolveMcqQuestion(m, useEn), false).replace(/[?？]\s*$/, '').trim();
      const opts = resolveMcqOptions(m, useEn).map((o) => sanitizeMathText(o, false).trim());
      const correctAns = opts[m.correctIndex] || '';
      if (!q || !correctAns) return;
      const wrongIdx = opts.findIndex((o, oi) => oi !== m.correctIndex && o && o.toLowerCase() !== correctAns.toLowerCase());
      const makeTrue = idx % 2 === 0 || wrongIdx < 0;
      const shownAns = makeTrue ? correctAns : opts[wrongIdx];
      const topic = inferTopicForText(ch, `${q} ${correctAns}`, useEn, idx);
      const expl = resolveMcqExplanation(m, useEn);
      items.push({
        id: `tf_${subjectId}_c${ch.id}_${idx}`,
        chapterId: ch.id,
        topic,
        statement: `${q} → ${shownAns}`,
        isTrue: makeTrue,
        explanation: makeTrue
          ? `${useEn ? 'TRUE' : 'सत्य'}: ${correctAns}${expl ? ` — ${expl}` : ''}`
          : `${useEn ? 'FALSE! Correct answer' : 'असत्य! सही उत्तर'}: ${correctAns}${expl ? ` — ${expl}` : ''}`,
      });
    });
  });

  const scopedTf =
    state.qrSelectedTopicIds.size > 0 || state.qrSelectedSubTopicIds.size > 0
      ? filterItemsByTopicScope(
          items,
          (it) => `${it.topic} ${it.statement} ${it.explanation}`,
          (it) => it.chapterId,
          state.topicTaxonomy,
          subjectId,
          state.qrSelectedTopicIds,
          state.qrSelectedSubTopicIds,
          3,
        )
      : items;
  const filtered = topicFilter
    ? scopedTf.filter((it) => it.topic.toLowerCase() === topicFilter.toLowerCase())
    : scopedTf;
  const finalTf = filtered.length > 0 ? filtered : scopedTf;
  return sortByAntiRepetition(finalTf, `tf_${subjectId}`, (it) => it.id).ordered;
}

function buildWebFillBlankItems(subjectId: string, chapters: ChapterModel[], topicFilter = ''): QrFillBlankItem[] {
  const useEn = useEnglishFor(subjectId);
  const items: QrFillBlankItem[] = [];
  const allDistractors: string[] = [];

  chapters.forEach((ch) => {
    (ch.mcqs || []).slice(0, 12).forEach((m) => {
      resolveMcqOptions(m, useEn).forEach((o) => {
        const clean = sanitizeMathText(o, false).trim();
        if (clean && clean.length >= 2 && clean.length <= 42) allDistractors.push(clean);
      });
    });
  });

  chapters.forEach((ch) => {
    const facts = useEn && ch.importantFactsEn?.length ? ch.importantFactsEn : ch.importantFacts || [];
    facts.slice(0, chapters.length > 1 ? 4 : 8).forEach((f, idx) => {
      const clean = sanitizeMathText(String(f || ''), false).trim();
      const sep = clean.indexOf('=') > 2 ? clean.indexOf('=') : clean.indexOf(':') > 2 ? clean.indexOf(':') : -1;
      if (sep <= 2 || sep >= clean.length - 3) return;
      const lhs = clean.slice(0, sep + 1).trim();
      const rhsRaw = clean.slice(sep + 1).trim();
      const rhs = rhsRaw.length > 44 ? rhsRaw.split(/[.,;]/)[0].trim() : rhsRaw;
      if (!rhs || rhs.length < 2) return;
      const topic = inferTopicForText(ch, clean, useEn, idx);
      const others = Array.from(new Set(allDistractors.filter((d) => d.toLowerCase() !== rhs.toLowerCase())));
      const picks = seededShuffle(others, hashStr(`${subjectId}_${ch.id}_${idx}`)).slice(0, 3);
      while (picks.length < 3) {
        picks.push(useEn ? `Option ${picks.length + 1}` : `विकल्प ${picks.length + 1}`);
      }
      const choices = seededShuffle([rhs, ...picks], hashStr(`${rhs}_${idx}`));
      items.push({
        id: `fb_${subjectId}_c${ch.id}_f${idx}`,
        chapterId: ch.id,
        topic,
        prompt: `${lhs} ________`,
        answer: rhs,
        choices,
        hint: clean,
      });
    });

    (ch.mcqs || []).slice(0, chapters.length > 1 ? 4 : 8).forEach((m, idx) => {
      const q = sanitizeMathText(resolveMcqQuestion(m, useEn), false).trim();
      const opts = resolveMcqOptions(m, useEn).map((o) => sanitizeMathText(o, false).trim());
      const ans = opts[m.correctIndex] || '';
      if (!q || !ans || opts.length < 2) return;
      const topic = inferTopicForText(ch, `${q} ${ans}`, useEn, idx);
      const choices = seededShuffle(Array.from(new Set(opts)), hashStr(`fbm_${ch.id}_${idx}`));
      items.push({
        id: `fb_${subjectId}_c${ch.id}_m${idx}`,
        chapterId: ch.id,
        topic,
        prompt: `${q.replace(/[?？]\s*$/, '')} = ________`,
        answer: ans,
        choices,
        hint: resolveMcqExplanation(m, useEn) || `${q} → ${ans}`,
      });
    });
  });

  const scopedFb =
    state.qrSelectedTopicIds.size > 0 || state.qrSelectedSubTopicIds.size > 0
      ? filterItemsByTopicScope(
          items,
          (it) => `${it.topic} ${it.prompt} ${it.answer} ${it.hint}`,
          (it) => it.chapterId,
          state.topicTaxonomy,
          subjectId,
          state.qrSelectedTopicIds,
          state.qrSelectedSubTopicIds,
          3,
        )
      : items;
  const filtered = topicFilter
    ? scopedFb.filter((it) => it.topic.toLowerCase() === topicFilter.toLowerCase())
    : scopedFb;
  return filtered.length > 0 ? filtered : scopedFb;
}

async function startWebRapidFireSprint(subjectId: string, chapterIds: number[]): Promise<void> {
  state.qrSprintHandle = stopQrSprintTimer(state.qrSprintHandle);
  const sub = await ensureSubjectLoaded(subjectId);
  const chosenChapters = chapterIds.length
    ? sub.chapters.filter((c) => chapterIds.includes(c.id))
    : [sub.chapters.find((c) => c.id === state.qrChapterId) || sub.chapters[0]].filter(Boolean);
  const pool: Array<McqItem & { _tag?: string }> = [];
  const seen = new Set<string>();
  const pushQ = (m: McqItem, cid: number, tag: string) => {
    const key = (m.question || '').trim().slice(0, 75);
    if (!key || seen.has(key)) return;
    seen.add(key);
    pool.push({ ...m, chapterId: cid || m.chapterId || 1, _tag: tag });
  };

  state.quickRev.mistakes
    .filter((x) => x.subjectId === subjectId)
    .slice(0, 4)
    .forEach((mk) =>
      pushQ(
        {
          id: mk.id,
          year: mk.year || '',
          type: 'mcq',
          question: mk.question,
          questionEn: mk.questionEn,
          options: mk.options,
          optionsEn: mk.optionsEn,
          correctIndex: mk.correctIndex,
          explanation: mk.explanation || '',
          explanationEn: mk.explanationEn,
        },
        mk.chapterId,
        'Mistake Retry',
      ),
    );
  chosenChapters.forEach((ch) => {
    (ch.expected2027?.mcqs || []).forEach((m) => pushQ(m, ch.id, `Ch ${ch.id} · 2027`));
    (ch.mcqs || []).forEach((m) => pushQ(m, ch.id, `Ch ${ch.id} PYQ`));
  });
  sub.chapters.forEach((ch) => {
    if (pool.length >= 20) return;
    (ch.mcqs || []).slice(0, 4).forEach((m) => pushQ(m, ch.id, `Ch ${ch.id}`));
  });

  const prioritizedPool =
    state.qrSelectedTopicIds.size > 0 || state.qrSelectedSubTopicIds.size > 0
      ? (() => {
          const { matched, others } = prioritizeItemsByTopicScope(
            pool,
            (m) => `${m.question || ''} ${m.questionEn || ''} ${(m.options || []).join(' ')} ${m.explanation || ''}`,
            (m) => m.chapterId,
            state.topicTaxonomy,
            subjectId,
            state.qrSelectedTopicIds,
            state.qrSelectedSubTopicIds,
          );
          return [...seededShuffle(matched, Date.now()), ...seededShuffle(others, Date.now() + 17)];
        })()
      : seededShuffle(pool, Date.now());
  const chosen = prioritizedPool.slice(0, Math.min(10, prioritizedPool.length));
  state.qrSprint = {
    subjectId,
    chapterId: chosenChapters[0]?.id || state.qrChapterId,
    mcqs: chosen,
    idx: 0,
    answers: {},
    remainingSec: 300,
    finished: false,
  };
  state.qrSprintHandle = window.setInterval(() => {
    if (!state.qrSprint || state.qrSprint.finished) {
      state.qrSprintHandle = stopQrSprintTimer(state.qrSprintHandle);
      return;
    }
    state.qrSprint.remainingSec = Math.max(0, state.qrSprint.remainingSec - 1);
    const el = document.getElementById('webQrSprintTimer');
    if (el) {
      el.textContent = `⏱ ${formatTimer(state.qrSprint.remainingSec)}`;
      if (state.qrSprint.remainingSec <= 60) el.classList.add('low');
    }
    if (state.qrSprint.remainingSec <= 0) finishWebRapidFireSprint();
  }, 1000);
  renderApp();
}

function finishWebRapidFireSprint(): void {
  state.qrSprintHandle = stopQrSprintTimer(state.qrSprintHandle);
  const sp = state.qrSprint;
  if (!sp || sp.finished) return;
  sp.finished = true;
  let correct = 0;
  sp.mcqs.forEach((m, i) => {
    const picked = sp.answers[i];
    if (picked === m.correctIndex) {
      correct++;
      clearQuickRevMistake(`${sp.subjectId}_${m.chapterId || 1}_${hashStr(m.question.slice(0, 80))}`);
    } else if (picked !== undefined) {
      recordQuickRevMistake(sp.subjectId, m.chapterId || sp.chapterId, m);
    }
  });
  const pct = sp.mcqs.length ? Math.round((correct / sp.mcqs.length) * 100) : 0;
  state.quickRev.sprintsCompleted += 1;
  if (pct > state.quickRev.sprintBestScore) state.quickRev.sprintBestScore = pct;
  saveQuickRevState(state.quickRev);
  exitExamLockShield();
  renderApp();
}

function stopSpeechReadAloud(skipRender = false): void {
  state.ttsPlaying = false;
  state.ttsActiveSource = '';
  try {
    const bridge = getNativeBridge();
    if (bridge && typeof bridge.stopSpeaking === 'function') {
      bridge.stopSpeaking();
    }
  } catch {
    // ignore native TTS stop error
  }
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // ignore WebView speech unavailability
  }
  if (!skipRender) renderApp();
}

function setTtsSpeechRate(rate: number): void {
  const cleanRate = [0.85, 1.0, 1.25, 1.5].includes(rate) ? rate : 1.0;
  state.settings.ttsSpeechRate = cleanRate;
  saveSettings(state.settings);
  renderApp();
}

function speakTextOffline(rawText: string, langHint = '', sourceId = 'general'): void {
  if (!isFeatureActive('voice_tts')) {
    stopSpeechReadAloud();
    return;
  }
  const cleaned = sanitizeMathText(String(rawText || ''), false)
    /* eslint-disable no-misleading-character-class -- emoji/surrogate ranges are matched as UTF-16 code units by design */
    .replace(/[\uD83C-\uDBFF\uDC00-\uDFFF]+/g, ' ')
    .replace(/[•▪▸★☆✓✕⚡📌🎯💡🪜🏠📐📷🔊🤖]+/g, ' ')
    /* eslint-enable no-misleading-character-class */
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) {
    stopSpeechReadAloud();
    return;
  }

  const resolvedLang = langHint
    ? langHint
    : containsUrduScript(cleaned)
      ? 'ur-PK'
      : /[\u0900-\u097F]/.test(cleaned)
        ? 'hi-IN'
        : 'en-IN';
  const rate = state.settings.ttsSpeechRate || 1.0;

  state.ttsPlaying = true;
  state.ttsActiveSource = sourceId;
  renderApp();

  const bridge = getNativeBridge();
  if (bridge && typeof bridge.speakText === 'function') {
    try {
      bridge.speakText(cleaned, resolvedLang, rate);
      return;
    } catch {
      // fall through to Web SpeechSynthesis
    }
  }

  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      state.ttsPlaying = false;
      state.ttsActiveSource = '';
      renderApp();
      return;
    }
    window.speechSynthesis.cancel();
    const chunks: string[] = [];
    let cursor = 0;
    const maxChunk = 1200;
    while (cursor < cleaned.length) {
      let end = Math.min(cleaned.length, cursor + maxChunk);
      if (end < cleaned.length) {
        const lastPunct = Math.max(
          cleaned.lastIndexOf('।', end),
          cleaned.lastIndexOf('.', end),
          cleaned.lastIndexOf('?', end),
          cleaned.lastIndexOf('؟', end),
        );
        if (lastPunct > cursor + 240) end = lastPunct + 1;
      }
      const part = cleaned.slice(cursor, end).trim();
      if (part) chunks.push(part);
      cursor = end;
    }
    const voices = window.speechSynthesis.getVoices?.() || [];
    const prefPrefix = resolvedLang.slice(0, 2).toLowerCase();
    const matchedVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith(resolvedLang.toLowerCase())) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(prefPrefix)) ||
      (prefPrefix === 'ur' ? voices.find((v) => v.lang.toLowerCase().startsWith('hi')) : undefined);

    chunks.forEach((part, idx) => {
      const utter = new SpeechSynthesisUtterance(part);
      utter.lang = resolvedLang;
      utter.rate = rate;
      if (matchedVoice) utter.voice = matchedVoice;
      if (idx === chunks.length - 1) {
        utter.onend = () => {
          if (sourceId === 'chapter_podcast' && state.chapterPodcast.playing && !state.chapterPodcast.paused) {
            advanceChapterPodcastItem();
            return;
          }
          state.ttsPlaying = false;
          state.ttsActiveSource = '';
          renderApp();
        };
        utter.onerror = () => {
          state.ttsPlaying = false;
          state.ttsActiveSource = '';
          if (sourceId === 'chapter_podcast') {
            state.chapterPodcast.playing = false;
            state.chapterPodcast.paused = false;
          }
          renderApp();
        };
      }
      window.speechSynthesis.speak(utter);
    });
  } catch {
    state.ttsPlaying = false;
    state.ttsActiveSource = '';
    if (sourceId === 'chapter_podcast') {
      state.chapterPodcast.playing = false;
      state.chapterPodcast.paused = false;
    }
    renderApp();
  }
}

function buildChapterPodcastItems(subjectId: string, ch: ChapterModel | undefined): Array<{ label: string; text: string; lang: string }> {
  if (!ch) return [];
  const isUr = isUrduSubjectId(subjectId);
  const useEn = useEnglishFor(subjectId);
  const lang = isUr ? 'ur-PK' : useEn ? 'en-IN' : 'hi-IN';
  const items: Array<{ label: string; text: string; lang: string }> = [];

  const title = isUr ? ch.titleHindi : useEn ? ch.titleEnglish || ch.titleHindi : ch.titleHindi;
  const overview = useEn && ch.overviewEn ? ch.overviewEn : ch.overview;
  if (overview) {
    items.push({
      label: ui('Chapter Overview', 'अध्याय परिचय'),
      text: `${title}. ${overview}`,
      lang,
    });
  }

  const facts = useEn && ch.importantFactsEn?.length ? ch.importantFactsEn : ch.importantFacts || [];
  facts.slice(0, 12).forEach((fact, idx) => {
    const clean = String(fact || '').trim();
    if (clean) {
      items.push({
        label: ui(`VVI Fact #${idx + 1}`, `VVI तथ्य #${idx + 1}`),
        text: clean,
        lang,
      });
    }
  });

  const groups = useEn && ch.keyPointGroupsEn?.length ? ch.keyPointGroupsEn : ch.keyPointGroups || [];
  groups.slice(0, 8).forEach((g) => {
    const pts = (g.points || []).filter(Boolean).slice(0, 4);
    if (pts.length > 0) {
      items.push({
        label: String(g.heading || ui('Key Concept', 'मुख्य अवधारणा')).slice(0, 44),
        text: `${g.heading}. ${pts.join('. ')}`,
        lang,
      });
    }
  });

  const expMcqs = ch.expected2027?.mcqs || ch.mcqs || [];
  expMcqs.slice(0, 6).forEach((m, idx) => {
    const q = resolveMcqQuestion(m, useEn);
    const opts = resolveMcqOptions(m, useEn);
    const ans = opts[m.correctIndex] || '';
    if (q && ans) {
      items.push({
        label: ui(`Board VVI Q${idx + 1}`, `बोर्ड VVI प्रश्न ${idx + 1}`),
        text: `${q}. ${useEn ? 'Correct answer:' : isUr ? 'درست جواب:' : 'सही उत्तर:'} ${ans}`,
        lang,
      });
    }
  });

  return items;
}

function playChapterPodcastAt(index: number): void {
  const pod = state.chapterPodcast;
  if (!pod.items.length) {
    stopChapterPodcast();
    return;
  }
  const safeIdx = Math.max(0, Math.min(pod.items.length - 1, index));
  pod.index = safeIdx;
  pod.playing = true;
  pod.paused = false;
  state.settings.ttsSpeechRate = pod.rate;
  const item = pod.items[safeIdx];
  speakTextOffline(item.text, item.lang, 'chapter_podcast');
}

function advanceChapterPodcastItem(): void {
  const pod = state.chapterPodcast;
  if (!pod.playing || pod.paused) return;
  if (pod.index + 1 < pod.items.length) {
    playChapterPodcastAt(pod.index + 1);
  } else {
    pod.playing = false;
    pod.paused = false;
    pod.index = 0;
    state.ttsPlaying = false;
    state.ttsActiveSource = '';
    triggerCompletionPop(ui('🎧 Chapter Audio Revision Complete!', '🎧 अध्याय ऑडियो रिवीज़न पूर्ण!'));
    renderApp();
  }
}

function stopChapterPodcast(skipRender = false): void {
  state.chapterPodcast.playing = false;
  state.chapterPodcast.paused = false;
  stopSpeechReadAloud(true);
  if (!skipRender) renderApp();
}

function toggleChapterPodcast(subjectId: string, ch: ChapterModel | undefined): void {
  if (!ch) return;
  const pod = state.chapterPodcast;
  const isSameChapter = pod.subjectId === subjectId && pod.chapterId === ch.id && pod.items.length > 0;
  if (isSameChapter && pod.playing && !pod.paused) {
    // Pause
    pod.paused = true;
    pod.playing = false;
    stopSpeechReadAloud(true);
    renderApp();
    return;
  }
  if (!isSameChapter) {
    const items = buildChapterPodcastItems(subjectId, ch);
    if (!items.length) return;
    pod.subjectId = subjectId;
    pod.chapterId = ch.id;
    pod.items = items;
    pod.index = 0;
  }
  playChapterPodcastAt(pod.index);
}

function setChapterPodcastSpeed(rate: 1.0 | 1.25 | 1.5): void {
  state.chapterPodcast.rate = rate;
  state.settings.ttsSpeechRate = rate;
  saveSettings(state.settings);
  if (state.chapterPodcast.playing && !state.chapterPodcast.paused) {
    playChapterPodcastAt(state.chapterPodcast.index);
  } else {
    renderApp();
  }
}

function renderChapterPodcastCardHtml(subjectId: string, ch: ChapterModel | undefined): string {
  if (!ch) return '';
  const pod = state.chapterPodcast;
  const isThisChapter = pod.subjectId === subjectId && pod.chapterId === ch.id && pod.items.length > 0;
  const previewItems = isThisChapter ? pod.items : buildChapterPodcastItems(subjectId, ch);
  if (previewItems.length === 0) return '';
  const totalPts = previewItems.length;
  const currentIdx = isThisChapter ? Math.min(pod.index, totalPts - 1) : 0;
  const isPlayingHere = isThisChapter && pod.playing && !pod.paused;
  const isPausedHere = isThisChapter && pod.paused;
  const currentItem = previewItems[currentIdx];
  const progressPct = isThisChapter
    ? Math.round(((currentIdx + (isPlayingHere ? 1 : 0)) / Math.max(1, totalPts)) * 100)
    : 0;
  const speeds: Array<1.0 | 1.25 | 1.5> = [1.0, 1.25, 1.5];

  return `
    <div class="podcast-player-card ${isPlayingHere ? 'is-playing' : ''}" role="region" aria-label="${ui('Hands-Free Chapter Audio Podcast', 'हैंड्स-फ्री अध्याय ऑडियो पॉडकास्ट')}">
      <div class="podcast-player-top">
        <div class="podcast-player-head">
          <span class="podcast-icon-badge" aria-hidden="true">${isPlayingHere ? '🔊' : '🎧'}</span>
          <div class="podcast-titles">
            <div class="podcast-title-row">
              <span class="podcast-title">${ui('Listen Chapter · Hands-Free VVI Podcast', 'अध्याय सुनें · हैंड्स-फ्री VVI पॉडकास्ट')}</span>
              <span class="podcast-count-pill">${currentIdx + 1} / ${totalPts} ${ui('VVI Pts', 'VVI बिंदु')}</span>
            </div>
            <div class="podcast-sub">
              ${
                isPlayingHere || isPausedHere
                  ? `${isPlayingHere ? '▶' : '⏸'} <strong>${esc(currentItem?.label || '')}:</strong> ${esc((currentItem?.text || '').slice(0, 72))}${(currentItem?.text || '').length > 72 ? '…' : ''}`
                  : ui('Play all chapter VVI facts, key concepts & expected board answers offline', 'अध्याय के सभी VVI तथ्य, मुख्य बिंदु और संभावित उत्तर ऑफ़लाइन सुनें')
              }
            </div>
          </div>
        </div>
        <div class="podcast-speed-group" role="group" aria-label="${ui('Audio Playback Speed', 'ऑडियो गति')}">
          ${speeds
            .map(
              (spd) => `
              <button type="button" class="podcast-speed-btn ${Math.abs(pod.rate - spd) < 0.05 ? 'active' : ''}" data-podcast-speed="${spd}">${spd === 1 ? '1.0x' : `${spd}x`}</button>
            `,
            )
            .join('')}
        </div>
      </div>

      <div class="podcast-progress-track" aria-hidden="true">
        <div class="podcast-progress-fill" style="width:${progressPct}%;"></div>
      </div>

      <div class="podcast-controls-row">
        <button type="button" class="btn btn-sm podcast-ctl-btn" id="btnPodcastPrev" ${!isThisChapter || currentIdx <= 0 ? 'disabled' : ''}>⏮ ${ui('Prev', 'पिछला')}</button>
        <button type="button" class="btn btn-primary btn-sm podcast-play-btn" id="btnPodcastPlayToggle">
          ${isPlayingHere ? `⏸ ${ui('Pause', 'रोकें')}` : isPausedHere ? `▶ ${ui('Resume VVI Audio', 'जारी रखें')}` : `🎧 ${ui('Play All VVI Points', 'सभी VVI बिंदु सुनें')}`}
        </button>
        <button type="button" class="btn btn-sm podcast-ctl-btn" id="btnPodcastNext" ${!isThisChapter || currentIdx >= totalPts - 1 ? 'disabled' : ''}>${ui('Next', 'अगला')} ⏭</button>
        ${isPlayingHere || isPausedHere ? `<button type="button" class="btn btn-sm podcast-stop-btn" id="btnPodcastStop">⏹ ${ui('Stop', 'बंद')}</button>` : ''}
      </div>
    </div>
  `;
}

function buildActiveChapterNotesSpeechText(): string {
  const sub = state.subjectCache.get(state.activeSubjectId);
  if (!sub) return '';
  const ch = sub.chapters.find((c) => c.id === state.activeChapterId) || sub.chapters[0];
  if (!ch) return '';
  const useEn = useEnglishFor(sub.id);
  const parts: string[] = [];
  parts.push(useEn ? ch.titleEnglish || ch.titleHindi : ch.titleHindi);
  const overview = useEn && ch.overviewEn ? ch.overviewEn : ch.overview;
  if (overview) parts.push(overview);
  const groups = useEn && ch.keyPointGroupsEn?.length ? ch.keyPointGroupsEn : ch.keyPointGroups || [];
  groups.forEach((g) => {
    parts.push(`${g.heading}. ${(g.points || []).join('. ')}`);
  });
  const facts = useEn && ch.importantFactsEn?.length ? ch.importantFactsEn : ch.importantFacts || [];
  if (facts.length) {
    parts.push(facts.join('. '));
  }
  return parts.join('. ');
}

function speakAutoPlayItem(item?: { lead: string; detail: string }): void {
  if (!state.qrAutoPlayVoice || !item) return;
  const text = `${sanitizeMathText(item.lead, false)}. ${sanitizeMathText(item.detail, false)}`;
  const lang = isUrduSubjectId(state.qrSubjectId) ? 'ur-PK' : useEnglishFor(state.qrSubjectId) ? 'en-IN' : 'hi-IN';
  speakTextOffline(text, lang, 'autoplay');
}

function stopQrAutoPlay(): void {
  if (state.qrAutoPlayHandle !== null) {
    window.clearInterval(state.qrAutoPlayHandle);
    state.qrAutoPlayHandle = null;
  }
  state.qrAutoPlayRunning = false;
  stopSpeechReadAloud(true);
}

function buildWebOneLiners(subjectId: string, chapters: ChapterModel[]): Array<{ tag: string; lead: string; detail: string }> {
  const isUrdu = isUrduSubjectId(subjectId);
  const useEn = useEnglishFor(subjectId);
  const items: Array<{ tag: string; lead: string; detail: string }> = [];
  const multi = chapters.length > 1;

  chapters.forEach((chapter) => {
    const chTag = multi ? `Ch ${chapter.id} · ` : '';
    const facts =
      useEn && chapter.importantFactsEn?.length ? chapter.importantFactsEn : chapter.importantFacts || [];
    facts.slice(0, multi ? 5 : 10).forEach((f, idx) => {
      const txt = String(f || '').trim();
      if (!txt) return;
      items.push({
        tag: `${chTag}${isUrdu ? `اہم نکتہ #${idx + 1}` : useEn ? `Fact #${idx + 1}` : `तथ्य #${idx + 1}`}`,
        lead: txt,
        detail: useEn ? chapter.titleEnglish || chapter.titleHindi : chapter.titleHindi,
      });
    });

    if (!useEn && Array.isArray(chapter.definitions)) {
      chapter.definitions.slice(0, multi ? 3 : 8).forEach((d) => {
        if (!d?.term || !d?.definition) return;
        items.push({
          tag: `${chTag}${isUrdu ? 'اصطلاح' : 'परिभाषा'}`,
          lead: d.englishTerm ? `${d.term} (${d.englishTerm})` : d.term,
          detail: d.definition,
        });
      });
    }

    (chapter.expected2027?.mcqs || []).slice(0, multi ? 3 : 6).forEach((m) => {
      const opts = resolveMcqOptions(m, useEn);
      const ans = opts[m.correctIndex] || '';
      items.push({
        tag: `${chTag}${isUrdu ? '🎯 2027 متوقع' : useEn ? '🎯 2027 Expected' : '🎯 2027 संभावित'}`,
        lead: resolveMcqQuestion(m, useEn),
        detail: `✓ ${ans}`,
      });
    });

    (chapter.mcqs || []).slice(0, multi ? 4 : 10).forEach((m) => {
      const opts = resolveMcqOptions(m, useEn);
      const ans = opts[m.correctIndex] || '';
      items.push({
        tag: `${chTag}${m.year ? `PYQ [${m.year}]` : 'Board PYQ'}`,
        lead: resolveMcqQuestion(m, useEn),
        detail: `✓ ${ans}`,
      });
    });
  });

  if (state.qrSelectedTopicIds.size > 0 || state.qrSelectedSubTopicIds.size > 0) {
    return filterItemsByTopicScope(
      items,
      (it) => `${it.tag} ${it.lead} ${it.detail}`,
      () => undefined,
      state.topicTaxonomy,
      subjectId,
      state.qrSelectedTopicIds,
      state.qrSelectedSubTopicIds,
      4,
    );
  }
  return items;
}

function startQrAutoPlay(stream: Array<{ tag: string; lead: string; detail: string }>): void {
  stopQrAutoPlay();
  const totalItems = stream.length;
  if (totalItems <= 1) return;
  state.qrAutoPlayRunning = true;
  speakAutoPlayItem(stream[state.qrAutoPlayIdx % totalItems]);
  state.qrAutoPlayHandle = window.setInterval(() => {
    if (!state.qrAutoPlayRunning || state.tab !== 'revision' || state.qrMode !== 'autoplay') {
      stopQrAutoPlay();
      return;
    }
    state.qrAutoPlayIdx = (state.qrAutoPlayIdx + 1) % totalItems;
    speakAutoPlayItem(stream[state.qrAutoPlayIdx]);
    renderApp();
  }, state.qrAutoPlaySpeedMs);
}

function buildWebMatchPairs(subjectId: string, chapters: ChapterModel[]): MatchPairItem[] {
  const useEn = useEnglishFor(subjectId);
  const pairs: MatchPairItem[] = [];
  const seen = new Set<string>();
  const addPair = (id: string, left: string, right: string) => {
    const normId = String(id ?? '').trim();
    const l = String(left ?? '').trim();
    const r = String(right ?? '').trim();
    if (!normId || !l || !r || l === r || seen.has(l.toLowerCase())) return;
    seen.add(l.toLowerCase());
    pairs.push({
      id: normId,
      left: l.length > 72 ? `${l.slice(0, 69)}…` : l,
      right: r.length > 78 ? `${r.slice(0, 75)}…` : r,
    });
  };

  const chIdSet = new Set(chapters.map((c) => c.id));
  const extraBank = state.practiceExtraBank[subjectId];
  if (extraBank && Array.isArray(extraBank.matchPairs)) {
    extraBank.matchPairs.forEach((mp) => {
      if (chIdSet.size > 0 && mp.chapterId && !chIdSet.has(mp.chapterId)) return;
      addPair(mp.id, useEn && mp.leftEn ? mp.leftEn : mp.leftHi, useEn && mp.rightEn ? mp.rightEn : mp.rightHi);
    });
  }

  chapters.forEach((chapter) => {
    if (!useEn && Array.isArray(chapter.definitions)) {
      chapter.definitions.forEach((d, i) => {
        if (d?.term && d?.definition) addPair(`c${chapter.id}_def_${i}`, d.term, d.definition);
      });
    }
    const tbl = useEn && chapter.tableEn ? chapter.tableEn : chapter.table;
    if (tbl && Array.isArray(tbl.rows)) {
      tbl.rows.forEach((row, i) => {
        if (row.length >= 2) addPair(`c${chapter.id}_tbl_${i}`, String(row[0] || ''), String(row[1] || ''));
      });
    }
    const facts =
      useEn && chapter.importantFactsEn?.length ? chapter.importantFactsEn : chapter.importantFacts || [];
    facts.forEach((f, i) => {
      const txt = String(f || '');
      const sep = txt.indexOf(':') > 2 && txt.indexOf(':') < 55 ? txt.indexOf(':') : txt.indexOf('—');
      if (sep > 2 && sep < 55) {
        addPair(`c${chapter.id}_fact_${i}`, txt.slice(0, sep), txt.slice(sep + 1));
      }
    });
    (chapter.mcqs || []).slice(0, 8).forEach((m, i) => {
      const opts = resolveMcqOptions(m, useEn);
      const ans = opts[m.correctIndex] || '';
      if (ans) addPair(`c${chapter.id}_mcq_${i}`, resolveMcqQuestion(m, useEn), ans);
    });
  });

  if (state.qrSelectedTopicIds.size > 0 || state.qrSelectedSubTopicIds.size > 0) {
    return filterItemsByTopicScope(
      pairs,
      (p) => `${p.left} ${p.right}`,
      () => undefined,
      state.topicTaxonomy,
      subjectId,
      state.qrSelectedTopicIds,
      state.qrSelectedSubTopicIds,
      5,
    );
  }
  return pairs;
}

function ensureWebMatchRound(subjectId: string, chapters: ChapterModel[], forceNew = false): MatchRoundState | null {
  const scopeSig = `${chapters.map((c) => c.id).join(',')}_${Array.from(state.qrSelectedTopicIds).sort().join('.')}_${Array.from(state.qrSelectedSubTopicIds).sort().join('.')}`;
  const key = `${subjectId}_${scopeSig}_${state.settings.studyMedium}`;
  if (!forceNew && state.qrMatch && state.qrMatch.key === key) {
    return state.qrMatch;
  }
  const allPairs = buildWebMatchPairs(subjectId, chapters);
  if (allPairs.length < 2) {
    state.qrMatch = null;
    return null;
  }
  const seed = Date.now();
  const picked = seededShuffle(allPairs, seed).slice(0, Math.min(5, allPairs.length));
  const leftItems = picked.map((p) => ({ id: String(p.id).trim(), text: p.left }));
  const rightItems = seededShuffle(
    picked.map((p) => ({ id: String(p.id).trim(), text: p.right })),
    seed + 37,
  );
  state.qrMatch = {
    key,
    leftItems,
    rightItems,
    selectedLeft: null,
    selectedRight: null,
    matchedIds: [],
    wrongPair: null,
    attempts: 0,
  };
  return state.qrMatch;
}

function renderWebQrFlashcardDeckHtml(
  cards: QrFlashcard[],
  knownCount: number,
  dueTodayCount: number,
  isUrQr: boolean,
): string {
  const fcScopeKey = `fc_${state.qrSubjectId}`;
  const unseenFcCount = cards.filter((c) => getSeenTimestamp(fcScopeKey, c.id) === 0).length;
  const masteredPct = cards.length > 0 ? Math.round((knownCount / cards.length) * 100) : 0;
  const antiRepeatHtml = renderFlashcardAntiRepeatBarHtml({
    unseenCount: unseenFcCount,
    totalCount: cards.length,
    masteredPct,
    t: ui,
  });

  if (cards.length === 0) {
    return `
      ${antiRepeatHtml}
      <div style="font-size:12.4px;color:var(--muted);padding:12px 0;">${ui('No flashcards match this filter. Try switching filter to All.', 'इस फ़िल्टर के लिए कोई कार्ड नहीं मिला। कृपया "सभी" चुनें।')}</div>
    `;
  }
  if (state.qrCardIdx >= cards.length) state.qrCardIdx = 0;
  const card = cards[state.qrCardIdx] || cards[0];
  const st = state.quickRev.cardMastery[card.id];
  const statusLbl = getNextReviewBadge(st, state.settings.studyMedium === 'en');
  const isCustomSnap = card.id.startsWith('snap_');
  const isCardUrdu = isUrQr || containsUrduScript(`${card.front} ${card.back}`);
  return `
    ${antiRepeatHtml}
    <div class="qr-stat-strip">
      <span>${ui('Card', 'कार्ड')} <strong style="font-variant-numeric:tabular-nums;">${state.qrCardIdx + 1}/${cards.length}</strong> · <strong style="color:var(--brand);">${esc(statusLbl)}</strong></span>
      <span>${ui('Known', 'याद')}: <strong style="color:var(--ok);">${knownCount}</strong> · ${ui('Due', 'बाकी')}: <strong style="color:var(--warn);">${dueTodayCount}</strong></span>
    </div>
    <div class="fc-swipe-gesture-hint" aria-hidden="true">
      <span class="hint-left">← ${ui('Swipe Left: Revise', 'बाएँ स्वाइप: दोहराएं')}</span>
      <span>${ui('Tap: Flip', 'टैप: पलटें')}</span>
      <span class="hint-right">${ui('Swipe Right: Mastered', 'दाएँ स्वाइप: याद')} →</span>
    </div>
    <div class="fc-swipe-wrap">
      <div class="fc-swipe-card-shell" id="webQrSwipeShell" data-card-id="${esc(card.id)}" data-card-topic="${esc(card.topic || '')}" data-card-ch="${card.chapterId || state.qrChapterId}">
        <div class="fc-swipe-stamp stamp-right">✓ ${ui('Mastered', 'याद')}</div>
        <div class="fc-swipe-stamp stamp-left">↻ ${ui('Revise', 'दोहराएं')}</div>
        <div class="fc-scene ${isCardUrdu ? 'rtl-urdu urdu-text' : ''}" ${isCardUrdu ? 'dir="rtl" lang="ur"' : ''}>
          <div class="fc-card ${state.qrCardFlipped ? 'flipped' : ''}" id="webQrFlipCard" data-rev-action="fc-flip" data-card-id="${esc(card.id)}" role="button" tabindex="0">
            <div class="fc-face fc-front">
              <div class="fc-tag">${esc(card.tag)}</div>
              <div class="fc-body">${escMath(card.front)}</div>
              <div class="fc-hint"><span>${isCardUrdu ? 'جواب دیکھنے کے لیے ٹیپ کریں یا سوائپ کریں' : ui('Tap to flip · Swipe left/right to rate', 'पलटने के लिए टैप · रेट करने हेतु स्वाइप करें')}</span><span>↻</span></div>
            </div>
            <div class="fc-face fc-back">
              <div class="fc-tag">${isCardUrdu ? 'درست جواب / وضاحت' : card.isBioDef ? ui('🧬 NCERT Official Definition', '🧬 NCERT आधिकारिक परिभाषा') : ui('Answer / Board Key', 'उत्तर / बोर्ड कुंजी')}</div>
              <div class="fc-body">${escMath(card.back)}</div>
              <div class="fc-hint"><span>${isCardUrdu ? 'دائیں سوائپ: یاد · بائیں سوائپ: دوبارہ' : ui('Rate Hard / Good / Easy below', 'नीचे कठिन / अच्छा / आसान चुनें')}</span><span>✓</span></div>
            </div>
          </div>
        </div>
      </div>
    </div>
    <div class="fc-rate-row">
      <button type="button" class="fc-rate-btn is-hard" data-rev-action="fc-rate" data-fc-grade="hard" data-web-qr-rate="revise" data-web-qr-card="${esc(card.id)}" data-web-qr-topic="${esc(card.topic || '')}" data-web-qr-ch="${card.chapterId || state.qrChapterId}">↻ ${ui('Hard', 'कठिन')}</button>
      <button type="button" class="fc-rate-btn is-good" data-rev-action="fc-rate" data-fc-grade="good" data-web-qr-rate="known" data-web-qr-card="${esc(card.id)}" data-web-qr-topic="${esc(card.topic || '')}" data-web-qr-ch="${card.chapterId || state.qrChapterId}">✓ ${ui('Good', 'अच्छा')}</button>
      <button type="button" class="fc-rate-btn is-easy" data-rev-action="fc-rate" data-fc-grade="easy" data-web-qr-rate="known" data-web-qr-card="${esc(card.id)}" data-web-qr-topic="${esc(card.topic || '')}" data-web-qr-ch="${card.chapterId || state.qrChapterId}">⚡ ${ui('Easy', 'आसान')}</button>
    </div>
    ${renderCardPrevNextBarHtml({
      flipAttr: `data-rev-action="fc-flip" data-card-id="${esc(card.id)}"`,
      flipLabel: ui('Flip Card', 'पलटें'),
      prevAttr: 'data-rev-action="fc-nav" data-web-qr-nav="-1"',
      nextAttr: 'data-rev-action="fc-nav" data-web-qr-nav="1"',
      t: ui,
    })}
    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-top:8px;">
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
        <button type="button" class="btn btn-sm" id="btnQrListenCard">${state.ttsPlaying && state.ttsActiveSource === 'flashcard' ? `⏹ ${ui('Stop', 'रोकें')}` : `🔊 ${ui('Listen / सुनें', 'सुनें')}`}</button>
        <button type="button" class="btn btn-sm" id="btnQrCycleTtsSpeed">⚡ ${state.settings.ttsSpeechRate === 1 ? '1.0x' : `${state.settings.ttsSpeechRate}x`}</button>
      </div>
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
        <button type="button" class="btn btn-sm" id="btnOpenSnapFlashcardQr">📷 ${ui('Snap-to-Flashcard', 'स्नैप कार्ड जोड़ें')}</button>
        ${isCustomSnap ? `<button type="button" class="btn btn-sm settings-danger-btn" data-delete-snap-card="${esc(card.id)}">🗑 ${ui('Delete', 'हटाएं')}</button>` : ''}
      </div>
    </div>
  `;
}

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
  const dp = getDailyProgressToday();
  const plan = state.targetPlan;
  const step1Done = dp.chaptersDone.length >= plan.chaptersGoal;
  const step2Done = dp.cardsReviewed >= plan.cardsGoal;
  const step3Done = dp.testsDone >= 1;
  const stepsDoneCount = (step1Done ? 1 : 0) + (step2Done ? 1 : 0) + (step3Done ? 1 : 0);
  return {
    step1Done,
    step2Done,
    step3Done,
    stepsDoneCount,
    chaptersDone: dp.chaptersDone.length,
    cardsReviewed: dp.cardsReviewed,
    testsDone: dp.testsDone,
    plan,
  };
}

function getTargetLayerLabel(layer: 0 | 1 | 2 | 3 | 4): string {
  if (layer === 1) return ui('L1 Easy Foundation', 'L1 आसान नींव');
  if (layer === 2) return ui('L2 Moderate Concept', 'L2 मध्यम अवधारणा');
  if (layer === 3) return ui('L3 Board VVI / PYQ', 'L3 बोर्ड VVI / PYQ');
  if (layer === 4) return ui('L4 Hard / HOTS', 'L4 कठिन / HOTS');
  return ui('Balanced Mix (L1–L4)', 'संतुलित मिश्रण (L1–L4)');
}

function renderTargetSetupWizardControlsHtml(subs: SubjectSummary[]): string {
  const plan = state.targetPlan;
  const autoSub = getAutoShuffledTargetSubject(subs);
  const presets: Array<{ id: 'sprint' | 'standard' | 'topper'; title: string; meta: string }> = [
    { id: 'sprint', title: ui('⚡ 30m Sprint', '⚡ 30 मि. स्प्रिंट'), meta: ui('1 Ch · 10 Cards · 15 Qs', '1 Ch · 10 कार्ड · 15 Q') },
    { id: 'standard', title: ui('🎯 60m Standard', '🎯 60 मि. मानक'), meta: ui('1 Ch · 20 Cards · 25 Qs', '1 Ch · 20 कार्ड · 25 Q') },
    { id: 'topper', title: ui('🏆 90m Topper', '🏆 90 मि. टॉपर'), meta: ui('2 Ch · 30 Cards · 40 Qs', '2 Ch · 30 कार्ड · 40 Q') },
  ];
  const layers: Array<{ id: 0 | 1 | 2 | 3 | 4; label: string }> = [
    { id: 0, label: ui('Mix L1–L4', 'मिश्रण L1–L4') },
    { id: 1, label: ui('L1 Easy', 'L1 आसान') },
    { id: 2, label: ui('L2 Moderate', 'L2 मध्यम') },
    { id: 3, label: ui('L3 Board VVI', 'L3 बोर्ड VVI') },
    { id: 4, label: ui('L4 Hard', 'L4 कठिन') },
  ];
  return `
    <div class="target-wizard-panel" aria-label="${ui('Target Setup Wizard', 'लक्ष्य सेटअप विज़ार्ड')}" style="margin-bottom:0;">
      <div class="target-wizard-step-label">1. ${ui('Quick Pace Preset', 'त्वरित अभ्यास गति चुनें')}</div>
      <div class="target-wizard-chips">
        ${presets
          .map(
            (pr) => `
            <button type="button" class="target-wizard-chip ${plan.pacePreset === pr.id ? 'active' : ''}" data-tw-preset="${pr.id}">
              ${esc(pr.title)} · <span style="opacity:0.82;font-weight:600;">${esc(pr.meta)}</span>
            </button>
          `,
          )
          .join('')}
      </div>

      <div class="target-wizard-step-label">2. ${ui('Subject Mode', 'विषय मोड')}</div>
      <div style="padding:8px 10px;border-radius:9px;border:1px solid var(--brand);background:var(--brand-soft);font-size:11.4px;font-weight:800;color:var(--ink);margin-bottom:10px;">
        🔀 ${ui('Auto-Shuffle Mode Active', 'ऑटो-शफ़ल मोड सक्रिय')} ·
        <span style="font-weight:700;color:var(--brand);">${esc(autoSub ? formatSubjectDisplayName(autoSub) : ui('All Subjects', 'सभी विषय'))}</span>
        <div style="font-size:10.4px;font-weight:600;color:var(--muted);margin-top:2px;">
          ${ui('Subjects rotate automatically across your active Class 12 syllabus.', 'आपके सक्रिय कक्षा 12 के विषय अपने-आप शफ़ल होकर बदलते रहते हैं।')}
        </div>
      </div>

      <div class="target-wizard-step-label">3. ${ui('Fine-Tune Daily Goals & Difficulty Layer', 'दैनिक लक्ष्य और स्तर अनुकूलित करें')}</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;margin-bottom:8px;">
        <div>
          <div style="font-size:10.6px;font-weight:700;color:var(--muted);margin-bottom:4px;">${ui('Chapters / Day', 'अध्याय / दिन')}</div>
          <div class="target-wizard-chips" style="margin-bottom:0;">
            ${([1, 2, 3] as const)
              .map((n) => `<button type="button" class="target-wizard-chip ${plan.chaptersGoal === n ? 'active' : ''}" data-tw-ch="${n}">${n} Ch</button>`)
              .join('')}
          </div>
        </div>
        <div>
          <div style="font-size:10.6px;font-weight:700;color:var(--muted);margin-bottom:4px;">${ui('Revision Cards', 'रिवीज़न कार्ड')}</div>
          <div class="target-wizard-chips" style="margin-bottom:0;">
            ${([10, 20, 30] as const)
              .map((n) => `<button type="button" class="target-wizard-chip ${plan.cardsGoal === n ? 'active' : ''}" data-tw-cards="${n}">${n}</button>`)
              .join('')}
          </div>
        </div>
        <div>
          <div style="font-size:10.6px;font-weight:700;color:var(--muted);margin-bottom:4px;">${ui('Practice Questions', 'अभ्यास प्रश्न')}</div>
          <div class="target-wizard-chips" style="margin-bottom:0;">
            ${([15, 25, 40, 60] as const)
              .map((n) => `<button type="button" class="target-wizard-chip ${plan.questionsGoal === n ? 'active' : ''}" data-tw-qs="${n}">${n} Q</button>`)
              .join('')}
          </div>
        </div>
      </div>

      <div style="font-size:10.6px;font-weight:700;color:var(--muted);margin-bottom:4px;">${ui('Practice Layer (Step 3)', 'अभ्यास स्तर (चरण 3)')}</div>
      <div class="target-wizard-chips" style="margin-bottom:10px;">
        ${layers
          .map((l) => `<button type="button" class="target-wizard-chip ${plan.practiceLayer === l.id ? 'active' : ''}" data-tw-layer="${l.id}">${esc(l.label)}</button>`)
          .join('')}
      </div>

      <div style="display:flex;align-items:center;justify-content:flex-end;gap:8px;padding-top:8px;border-top:1px solid var(--border-subtle, var(--border));">
        <button type="button" class="btn btn-primary btn-sm" id="btnSaveTargetWizard">✓ ${ui('Save Target Settings', 'लक्ष्य सेटिंग सहेजें')}</button>
      </div>
    </div>
  `;
}

function isOwnerFrontProfile(): boolean {
  return isMasterAdminEmail(state.fb.profile?.email);
}

function getFrontPageRole(): string {
  if (state.demoStudentMode && state.demoStudentProfile) return 'student';
  const real = state.fb.profile?.role;
  if (!real) return 'student';
  if ((real === 'admin' || real === 'tester') && state.fb.viewAsRole) {
    return state.fb.viewAsRole;
  }
  if (real === 'admin') return isOwnerFrontProfile() ? 'owner' : 'admin';
  return real;
}

function readImportedBankCountBySubject(): Record<string, number> {
  try {
    const parsed = JSON.parse(
      localStorage.getItem('abhyasos.questionBank.imported.v1') || '[]'
    ) as Array<{ subject?: string }>;
    const counts: Record<string, number> = {};
    if (Array.isArray(parsed)) {
      for (const q of parsed) {
        const subject = String(q?.subject || 'Other');
        counts[subject] = (counts[subject] || 0) + 1;
      }
    }
    return counts;
  } catch {
    return {};
  }
}

function renderDemoStudentBuilderHtml(): string {
  if (!state.demoBuilderOpen) return '';
  return `
    <div class="settings-card">
      <div class="settings-card-head"><h3>🎭 ${ui('Demo Student Profile Builder', 'Demo Student Profile Builder')}</h3></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input type="text" id="inpDemoName" class="fb-input" placeholder="${ui('Demo student name', 'Demo छात्र नाम')}" style="flex:1;min-width:160px;" />
        <select id="selDemoClass" class="fb-input">${[6, 7, 8, 9, 10, 11, 12].map((c) => `<option value="${c}" ${c === 10 ? 'selected' : ''}>Class ${c}</option>`).join('')}</select>
        <select id="selDemoTrack" class="fb-input">${ABHYAS_TRACKS.map((tr) => `<option value="${esc(tr.id)}">${esc(tr.badge)} ${esc(tr.name)}</option>`).join('')}</select>
        <button type="button" class="btn btn-primary btn-sm" id="btnCreateDemoStudent">🎭 ${ui('Create & View Demo Student', 'Demo Student बनाएँ व देखें')}</button>
      </div>
      <p class="fb-cell-sub" style="margin-top:6px;">${ui('Demo profile sirf is device par simulated hai — real Firestore profile/settings untouched rehte hain.', 'Demo profile केवल इस device पर simulated है।')}</p>
    </div>`;
}

function renderDashKpiCellHtml(
  val: string,
  lbl: string,
  opts?: { variant?: 'brand' | 'ok' | 'warn' | 'info' | 'muted'; badge?: string; skeleton?: boolean; buttonId?: string },
): string {
  const valCls = opts?.variant ? `dash-kpi-val ${opts.variant}` : 'dash-kpi-val';
  const innerVal = opts?.skeleton
    ? `<span class="kpi-skeleton" role="status" aria-label="${esc(ui('Loading', 'लोड हो रहा है'))}"></span>`
    : esc(val);
  const badgeHtml = opts?.badge
    ? `<span class="dash-kpi-badge ${opts.variant || 'muted'}">${esc(opts.badge)}</span>`
    : '';
  const content = `<div class="dash-kpi-top"><div class="${valCls}">${innerVal}</div>${badgeHtml}</div><div class="dash-kpi-lbl">${esc(lbl)}</div>`;
  if (opts?.buttonId) {
    return `<button type="button" class="dash-kpi-cell interactive" id="${esc(opts.buttonId)}">${content}</button>`;
  }
  return `<div class="dash-kpi-cell">${content}</div>`;
}

function renderDashKpiGridHtml(cells: string[], variant: 'role' | 'dash' = 'dash'): string {
  const cls = variant === 'role' ? 'role-kpi-grid' : 'dash-kpi-grid-4';
  return `<div class="${cls}">${cells.join('')}</div>`;
}

function renderRoleActionCardHtml(title: string, bodyHtml: string, actionsHtml = ''): string {
  return `<div class="settings-card"><h3>${title}</h3>${bodyHtml}${actionsHtml ? `<div class="role-actions-row">${actionsHtml}</div>` : ''}</div>`;
}

function renderViewAsSwitcherCardHtml(): string {
  const roles = [
    { id: 'admin', label: '👑 Owner/Admin' },
    { id: 'tutor', label: '👨‍🏫 Tutor' },
    { id: 'mentor', label: '🧭 Mentor' },
    { id: 'student', label: '🎓 Student' },
    { id: 'tester', label: '🧪 Tester' },
  ];
  return renderRoleActionCardHtml(
    `👁️ ${ui('View As Switcher', 'View As Switcher')}`,
    '',
    roles
      .map((r) => `<button type="button" class="btn btn-sm" data-set-view-as-role="${esc(r.id)}">${esc(r.label)}</button>`)
      .join(''),
  );
}

function renderDashSvgChartWrapHtml(
  title: string,
  metaHtml: string,
  svgBodyHtml: string,
  extraStyle = '',
): string {
  const styleAttr = extraStyle ? ` style="${extraStyle}"` : '';
  return `
    <div class="dash-svg-chart-wrap"${styleAttr}>
      <div class="dash-svg-chart-head">
        <span class="dash-svg-chart-title">${title}</span>
        <span class="dash-svg-chart-meta">${metaHtml}</span>
      </div>
      ${svgBodyHtml}
    </div>
  `;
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

// ==================== WEBSITE: DOWNLOAD ANDROID APP (GitHub Releases) ====================
let latestReleaseAutoChecked = false;
let latestReleaseAutoCooldownUntil = 0;

function ensureLatestReleaseLoadedSilent(): void {
  if (
    getNativeBridge() ||
    state.latestRelease ||
    state.updateChecking ||
    latestReleaseAutoChecked ||
    Date.now() < latestReleaseAutoCooldownUntil
  ) {
    return;
  }
  latestReleaseAutoChecked = true;
  // Defer the GitHub Releases API call off the critical gate-render path: it
  // only matters for the APK download CTA, not for signing in or browsing.
  const scheduleReleaseCheck = () => {
    void (async () => {
      state.updateChecking = true;
      try {
        const result = await fetchLatestGithubRelease();
        if (result.ok) {
          state.latestRelease = result.rel;
          state.updateStatusText = `Release ${result.rel.tagName} found on GitHub Releases.`;
        } else {
          state.updateStatusText = result.message;
          latestReleaseAutoChecked = false;
          latestReleaseAutoCooldownUntil = Date.now() + 30_000;
        }
      } catch (err) {
        state.updateStatusText = `Unable to reach GitHub API: ${String(err)}`;
        latestReleaseAutoChecked = false;
        latestReleaseAutoCooldownUntil = Date.now() + 30_000;
      } finally {
        state.updateChecking = false;
        renderApp();
      }
    })();
  };
  if (typeof requestIdleCallback !== 'undefined') {
    requestIdleCallback(scheduleReleaseCheck, { timeout: 2500 });
  } else {
    setTimeout(scheduleReleaseCheck, 0);
  }
}

function renderGetAndroidAppCardHtml(): string {
  // Website visitors get a direct APK download; inside the Android app the
  // native updater (settings / unified update popup) handles updates instead.
  if (getNativeBridge()) return '';
  ensureLatestReleaseLoadedSilent();
  return renderAndroidAppDownloadCardHtml({
    latestRelease: state.latestRelease,
    checking: state.updateChecking,
    releasesWebUrl: GITHUB_RELEASES_WEB_URL,
    formatFileBytes,
    ui,
  });
}

function renderDashboardTabHtml(): string {
  const frontRole = getFrontPageRole();
  if (frontRole !== 'student' && frontRole !== 'topper') {
    return renderRoleFrontPageHtml(frontRole);
  }
  const subs = getVisibleSubjects();
  if ((!state.qrSubjectId || !isSubjectEnabled(state.qrSubjectId)) && subs[0]) {
    state.qrSubjectId = subs[0].id;
  }
  const examCalendar = getActiveExamCalendar(state.countdownExamYear);
  state.countdownExamYear = examCalendar.year;
  const availableExamYears = getAvailableExamYears();
  const enabledSlots = examCalendar.slots.filter((slot) => isSubjectEnabled(slot.subjectId));
  const countdownSlots = enabledSlots.length > 0 ? enabledSlots : examCalendar.slots;
  if (!countdownSlots.some((slot) => slot.subjectId === state.countdownSubjectId)) {
    state.countdownSubjectId = countdownSlots[0].subjectId;
  }
  const activeSlot = countdownSlots.find((slot) => slot.subjectId === state.countdownSubjectId) || countdownSlots[0];
  const kpi = computeDashboardStats({
    history: state.analytics.history || [],
    chapterStats: state.analytics.chapterStats || {},
    streakDays: state.analytics.streakDays || 1,
    effectiveStreakDays: state.streakFreezeInfo?.effectiveStreakDays || 1,
  });
  const resumable = state.analytics.resumableTest;
  const chProg = getOverallChapterCompletionProgress();
  const isEn = state.settings.studyMedium === 'en';
  const sevenDays = getRollingSevenDayStreak(
    state.activeStudyDates,
    isEn,
    state.streakFreezeInfo?.state.frozenDates || [],
  );
  const targetStatus = getTodayTargetStatus();
  const syllabusPct = chProg.total > 0 ? Math.round((chProg.completed / chProg.total) * 100) : 0;
  const ringR = 36;
  const ringCirc = 2 * Math.PI * ringR;
  const ringOffset = ringCirc * (1 - syllabusPct / 100);

  const activeTrack = getTrackMetaById(state.activeTrackId);
  let html = `<div class="portal-wrap dash-ambient-canvas">`;
  html += renderCommunityLiveBannersHtml();
  if (state.demoStudentMode && state.demoStudentProfile) {
    html += `<div class="settings-card" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">🎭 ${ui('Demo Student:', 'Demo Student:')} <strong>${esc(state.demoStudentProfile.name)}</strong> · Class ${esc(state.demoStudentProfile.classLevel)} · ${esc(getTrackMetaById(state.demoStudentProfile.trackId).shortName)} <button type="button" class="btn btn-sm" id="btnExitDemoStudent">✕ ${ui('Exit Demo', 'Demo बंद करें')}</button></div>`;
  }

  html += `
    <section class="dash-hero" aria-label="${ui('Study overview', 'अध्ययन सारांश')}">
      <div class="dash-hero-text">
        <h2>${ui('Welcome back', 'वापस स्वागत है')}, ${esc(getDisplayStudentName())}</h2>
        <p>${esc(new Date().toLocaleDateString(isEn ? 'en-IN' : 'hi-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))} · ${ui('Target', 'लक्ष्य')} ${state.settings.targetBoardScore || 90}%+</p>
      </div>
      <button type="button" class="dash-hero-streak" id="btnDashHeroStreak" aria-label="${ui('Study Streak & Daily Goal Breakdown', 'अध्ययन स्ट्रीक और दैनिक लक्ष्य विवरण')}">🔥 ${kpi.streak}d · ${ui('day streak', 'दिन की स्ट्रीक')}</button>
    </section>
    <nav class="dash-quick-actions" aria-label="${ui('Quick actions', 'त्वरित कार्रवाइयाँ')}">
      ${isFeatureActive('print_export') ? `<button type="button" id="btnDashPrintStudio">🖨️ ${ui('Print Studio', 'प्रिंट स्टूडियो')}</button>` : ''}
      <button type="button" data-tab="tests">📝 ${ui('CBT / Quiz', 'सीबीटी / क्विज़')}</button>
      <button type="button" data-tab="revision">⚡ ${ui('Quick Revision', 'त्वरित रिविज़न')}</button>
      <button type="button" data-tab="notes">📚 ${ui('Library', 'लाइब्रेरी')}</button>
    </nav>`;

  // 1. Live Subject-Wise Exam Countdown Card
  html += renderCountdownCardHtml({
    year: examCalendar.year,
    availYears: availableExamYears.filter((yr) => yr >= 2027),
    activeSlot,
    pills: countdownSlots,
    selectedSubjectId: activeSlot.subjectId,
    useEn: isEn,
    daysId: 'cdDays',
    hoursId: 'cdHours',
    minsId: 'cdMins',
    kickerText: `${activeTrack.shortName} · ${ui(`Exam Countdown ${examCalendar.year}`, `परीक्षा काउंटडाउन ${examCalendar.year}`)}`,
    yearAriaLabel: ui('Exam Session Year', 'परीक्षा सत्र वर्ष'),
    daysLabel: ui('DAYS', 'दिन'),
    hoursLabel: ui('HOURS', 'घंटे'),
    minsLabel: ui('MINS', 'मिनट'),
    padDays: true,
  });

  // 1B. Download Android App (website visitors — direct APK from GitHub Releases; hidden inside the app)
// html += renderGetAndroidAppCardHtml(); // replaced by slim banner below

  // 2A. Team Test hub (prominent, outside deep cards — visible for every track)
  if (isFeatureActive('practice_tests')) {
    const teamPreset = state.activeTrackId.startsWith('neet') ? 'NEET' : state.activeTrackId.startsWith('jee') ? 'JEE' : state.activeTrackId === 'board_neet_jee' ? 'board' : 'competitive';
    const examPackUi = getExamPackUiModule();
    if (examPackUi) html += examPackUi.renderTeamTestHubHtml({ isEn: state.settings.studyMedium === 'en', presetExam: teamPreset });
    else html += renderExamPackUiLoadingHtml();
  }

  // 2B. Exam-Based Track Pack (under-10 exam tracks): Notes + PYQ + Revision + Mock Test
  {
    const isSpecialExamTrack =
      state.activeTrackId === 'jee_main_adv' ||
      state.activeTrackId === 'neet_ug' ||
      state.activeTrackId === 'board_neet_jee';
    const examPackUiForLookup = isSpecialExamTrack ? null : getExamPackUiModule();
    const examPack = examPackUiForLookup ? examPackUiForLookup.getExamTrackPackById(state.activeTrackId) : undefined;
    if (examPack) {
      if (isFeatureActive('exam_packs')) {
        html += examPackUiForLookup!.renderExamPackHtml(examPack, {
          isEn: state.settings.studyMedium === 'en',
          selectedTrackId: state.activeTrackId,
        });
      } else {
        html += renderFeatureRestrictedCardHtml('exam_packs');
      }
    } else if (state.activeTrackId === 'jee_main_adv') {
      if (isFeatureActive('exam_packs')) {
        const examPackUi = getExamPackUiModule();
        if (examPackUi) html += examPackUi.renderJeeOfficialCardHtml(jeeOfficialFeedCache, state.settings.studyMedium === 'en', 'JEE', { attempts: loadAttempts(), completedKeys: Object.keys(state.completedChapters), examDates: loadExamDates() });
        else html += renderExamPackUiLoadingHtml();
      } else {
        html += renderFeatureRestrictedCardHtml('exam_packs');
      }
    } else if (state.activeTrackId === 'neet_ug') {
      if (isFeatureActive('exam_packs')) {
        const examPackUi = getExamPackUiModule();
        if (examPackUi) html += examPackUi.renderJeeOfficialCardHtml(neetOfficialFeedCache, state.settings.studyMedium === 'en', 'NEET', { attempts: loadAttempts(), completedKeys: Object.keys(state.completedChapters), examDates: loadExamDates() });
        else html += renderExamPackUiLoadingHtml();
      } else {
        html += renderFeatureRestrictedCardHtml('exam_packs');
      }
    } else if (state.activeTrackId === 'board_neet_jee') {
      if (isFeatureActive('exam_packs')) {
        const dualGroups: Array<{ subject: string; neet: boolean; jee: boolean; ids: string[] }> = [
          { subject: 'Physics', neet: true, jee: true, ids: ['physicscb11', 'physics'] },
          { subject: 'Chemistry', neet: true, jee: true, ids: ['chemistrycb11', 'chemistry'] },
          { subject: 'Biology', neet: true, jee: false, ids: ['biologycb11', 'biology'] },
          { subject: 'Mathematics', neet: false, jee: true, ids: ['mathematicscb11', 'mathematics'] },
        ];
        let dualDone = 0;
        let dualTotal = 0;
        const examAgg: Record<'board' | 'neet' | 'jee', { done: number; total: number }> = {
          board: { done: 0, total: 0 },
          neet: { done: 0, total: 0 },
          jee: { done: 0, total: 0 },
        };
        const dualSubjects = dualGroups.map((g) => {
          let done = 0;
          let total = 0;
          for (const sid of g.ids) {
            const summary = state.subjectsIndex.find((s) => s.id === sid);
            if (!summary) continue;
            total += summary.chapterSummaries.length;
            done += getSubjectCompletedChaptersCount(sid);
            for (const ch of summary.chapterSummaries) {
              const isDone = isChapterCompleted(sid, ch.id);
              examAgg.board.total += 1;
              if (isDone) examAgg.board.done += 1;
              const titleEn = ch.titleEnglish || ch.titleHindi || '';
              if (g.neet && classifySyllabusScope('NEET', g.subject, titleEn) === 'current') {
                examAgg.neet.total += 1;
                if (isDone) examAgg.neet.done += 1;
              }
              if (g.jee && classifySyllabusScope('JEE', g.subject, titleEn) === 'current') {
                examAgg.jee.total += 1;
                if (isDone) examAgg.jee.done += 1;
              }
            }
          }
          dualDone += done;
          dualTotal += total;
          return {
            subject: g.subject,
            neet: g.neet,
            jee: g.jee,
            pct: total > 0 ? Math.round((done / total) * 100) : 0,
            done,
            total,
            defaultSubjectId: g.ids[0],
          };
        });
        const examProgress = (
          [
            { key: 'board', labelEn: 'Board', labelHi: 'बोर्ड', color: '#2563eb' },
            { key: 'neet', labelEn: 'NEET', labelHi: 'NEET', color: '#16a34a' },
            { key: 'jee', labelEn: 'JEE', labelHi: 'JEE', color: '#7c3aed' },
          ] as const
        ).map((e) => ({
          key: e.key,
          labelEn: e.labelEn,
          labelHi: e.labelHi,
          color: e.color,
          pct: examAgg[e.key].total > 0 ? Math.round((examAgg[e.key].done / examAgg[e.key].total) * 100) : 0,
          done: examAgg[e.key].done,
          total: examAgg[e.key].total,
        }));
        const todayProg = getDailyProgressToday();
        const dualIdsFlat = dualGroups.flatMap((g) => g.ids);
        const chaptersToday = todayProg.chaptersDone.filter((k) => dualIdsFlat.some((id) => k.startsWith(id + ':'))).length;
        const dualTargets = [
          {
            labelEn: 'Board chapter (Notes)',
            labelHi: 'बोर्ड chapter (Notes)',
            done: chaptersToday >= 1,
            detailEn: `${chaptersToday} done today`,
            detailHi: `आज ${chaptersToday} पूर्ण`,
          },
          {
            labelEn: 'Entrance practice (test / mock)',
            labelHi: 'प्रवेश अभ्यास (test / mock)',
            done: todayProg.testsDone >= 1,
            detailEn: `${todayProg.testsDone} test(s) today`,
            detailHi: `आज ${todayProg.testsDone} test`,
          },
          {
            labelEn: 'Revision cards',
            labelHi: 'Revision cards',
            done: todayProg.cardsReviewed >= state.targetPlan.cardsGoal,
            detailEn: `${todayProg.cardsReviewed}/${state.targetPlan.cardsGoal} cards`,
            detailHi: `${todayProg.cardsReviewed}/${state.targetPlan.cardsGoal} cards`,
          },
        ];
        const examPackUi = getExamPackUiModule();
        if (examPackUi) html += examPackUi.renderDualDashboardHtml({
          isEn: state.settings.studyMedium === 'en',
          overallPct: dualTotal > 0 ? Math.round((dualDone / dualTotal) * 100) : 0,
          overallDone: dualDone,
          overallTotal: dualTotal,
          subjects: dualSubjects,
          examProgress,
          dualTargets,
          attempts: loadAttempts(),
          completedKeys: Object.keys(state.completedChapters),
          examDates: loadExamDates(),
        });
        else html += renderExamPackUiLoadingHtml();
      } else {
        html += renderFeatureRestrictedCardHtml('exam_packs');
      }
    }
  }

  // 3. Glassmorphic Board Readiness Ring + 4 Tabular KPIs Overview
  html += `
    <div class="dash-hero-overview" aria-label="${ui('Board Readiness Overview', 'बोर्ड तैयारी सारांश')}">
      <div class="dash-readiness-ring-box">
        <svg class="dash-ring-svg" viewBox="0 0 88 88" role="img" aria-label="${syllabusPct}% ${ui('syllabus completed', 'पाठ्यक्रम पूर्ण')}">
          <circle cx="44" cy="44" r="${ringR}" fill="none" stroke="var(--border)" stroke-width="7"></circle>
          <circle cx="44" cy="44" r="${ringR}" fill="none" stroke="var(--brand)" stroke-width="7" stroke-linecap="round"
            stroke-dasharray="${ringCirc.toFixed(1)}" stroke-dashoffset="${ringOffset.toFixed(1)}"
            transform="rotate(-90 44 44)"></circle>
          <text x="44" y="42" text-anchor="middle" fill="var(--ink)" font-size="16" font-weight="900">${syllabusPct}%</text>
          <text x="44" y="55" text-anchor="middle" fill="var(--muted)" font-size="8.5" font-weight="700">${ui('SYLLABUS', 'सिलेबस')}</text>
        </svg>
        <div class="dash-ring-meta">
          <div class="dash-ring-title">${ui('Board Readiness', 'बोर्ड तैयारी')}</div>
          <div class="dash-ring-sub">${chProg.completed}/${chProg.total} ${ui('chapters done', 'अध्याय पूर्ण')}</div>
        </div>
      </div>
      ${renderDashKpiGridHtml(
        [
          renderDashKpiCellHtml(kpi.totalTests > 0 ? `${kpi.avgAccuracy}%` : '0%', ui('Avg Accuracy', 'औसत सटीकता'), { variant: 'brand' }),
          renderDashKpiCellHtml(String(kpi.totalTests), ui('Tests Taken', 'पूर्ण टेस्ट')),
          renderDashKpiCellHtml(String(kpi.masteredQ), ui('Questions Solved', 'हल प्रश्न')),
          renderDashKpiCellHtml(`${targetStatus.stepsDoneCount}/3`, `🎯 ${ui("Today's Target", 'आज का लक्ष्य')}`, {
            variant: targetStatus.stepsDoneCount === 3 ? 'ok' : 'brand',
            buttonId: 'btnKpiOpenTargetModal',
          }),
        ],
        'dash',
      )}
    </div>
  `;

  // 3. Section 2: Enhanced Visual 4-Method Interactive Dashboard Analytics Hub (Crisp Inline SVG Visuals)
  const topicEntries = Object.values(state.quickRev.topicStats || {}).filter(
    (t) => isSubjectEnabled(t.subjectId) && t.total > 0,
  );
  const scoredTopics = topicEntries.map((t) => ({
    ...t,
    pct: Math.round((t.correct / Math.max(1, t.total)) * 100),
  }));
  const weakestTopics = [...scoredTopics]
    .filter((t) => t.pct < 75)
    .sort((a, b) => a.pct - b.pct || b.total - a.total)
    .slice(0, 6);
  const strongestTopics = [...scoredTopics]
    .filter((t) => t.pct >= 75)
    .sort((a, b) => b.pct - a.pct || b.total - a.total)
    .slice(0, 6);

  const focusByDay: Array<{ dateIso: string; label: string; mins: number; active: boolean; isToday: boolean }> = sevenDays.map((d) => {
    const mins = (state.focusStore.history || [])
      .filter((entry) => {
        if (!entry.endedAt) return false;
        const iso = new Date(entry.endedAt).toISOString().slice(0, 10);
        return iso === d.iso;
      })
      .reduce((acc, entry) => acc + Math.max(0, Number(entry.actualMin) || 0), 0);
    return { dateIso: d.iso, label: d.dayShort, mins, active: d.active, isToday: d.isToday };
  });
  const totalFocusMinsWeek = focusByDay.reduce((a, b) => a + b.mins, 0);
  const activeDaysWeek = focusByDay.filter((d) => d.active || d.mins > 0).length;
  const maxFocusMinDay = Math.max(30, ...focusByDay.map((d) => d.mins));

  let analyticsBodyHtml = '';
  if (state.dashAnalyticsTab === 'mastery') {
    analyticsBodyHtml = `
      <div class="dash-mastery-unified-card">
        <div class="dash-mastery-unified-head">
          <div>
            <span class="dash-svg-chart-title">📚 ${ui('Subject Progress & Units', 'विषयवार अध्याय व इकाई प्रगति')}</span>
            <div class="dash-mastery-unified-hint">${ui('Tap any subject to open unit progress, notes & unit quizzes', 'इकाई प्रगति, नोट्स और क्विज़ के लिए विषय पर टैप करें')}</div>
          </div>
          <span class="dash-mastery-overall-pill">${chProg.completed}/${chProg.total} ${ui('Ch', 'अध्याय')} · ${syllabusPct}%</span>
        </div>
        <div class="mastery-subjects-stack">
          ${subs
            .map((s) => {
              const done = getSubjectCompletedChaptersCount(s.id);
              const total = s.chapterSummaries.length;
              const pct = total > 0 ? Math.round((done / total) * 100) : 0;
              const subTestStat = state.analytics.subjectStats[s.id];
              const isExp = state.dashExpandedMasterySub === s.id;
              const barCls = pct >= 75 ? 'high' : pct >= 40 ? 'mid' : 'low';
              const subCode = s.id.slice(0, 3).toUpperCase();
              return `
                <div class="mastery-subject-row ${isExp ? 'expanded' : ''}" data-toggle-mastery-sub="${esc(s.id)}" role="button" tabindex="0" aria-expanded="${isExp ? 'true' : 'false'}">
                  <div class="mastery-sub-top">
                    <div class="mastery-sub-left">
                      <span class="mastery-sub-code">${esc(subCode)}</span>
                      <div class="mastery-sub-titles">
                        <span class="mastery-sub-name">${esc(formatSubjectDisplayName(s))}</span>
                        ${subTestStat ? `<span class="mastery-sub-avg">${ui('Test Avg', 'औसत')}: ${subTestStat.avgPct}%</span>` : ''}
                      </div>
                    </div>
                    <div class="mastery-sub-right">
                      <span class="mastery-sub-chcount">${done}/${total} ${ui('Ch', 'अध्याय')}</span>
                      <span class="mastery-pct-pill ${barCls}">${pct}%</span>
                      <span class="mastery-chevron">${isExp ? '▴' : '▾'}</span>
                    </div>
                  </div>
                  <div class="mastery-bar-track"><div class="mastery-bar-fill ${barCls}" style="width:${pct}%;"></div></div>
                  ${
                    isExp
                      ? `<div class="mastery-unit-list">
                          ${s.units
                            .map((u) => {
                              const chIds = u.chapterIds || [];
                              const uDone = chIds.filter((cid) => isChapterCompleted(s.id, cid)).length;
                              const uTot = chIds.length;
                              const uPct = uTot > 0 ? Math.round((uDone / uTot) * 100) : 0;
                              const uCls = uPct >= 75 ? 'high' : uPct >= 40 ? 'mid' : 'low';
                              const uLbl = useEnglishFor(s.id) && u.titleEnglish ? u.titleEnglish : u.titleHindi;
                              const firstCh = chIds[0] || 1;
                              const chCsv = chIds.join(',');
                              return `
                                <div class="mastery-unit-card ${uPct === 100 && uTot > 0 ? 'complete' : ''}">
                                  <div class="mastery-unit-card-head">
                                    <span class="mastery-unit-roman">${esc(u.roman)}</span>
                                    <span class="mastery-unit-status ${uCls}">${uPct === 100 && uTot > 0 ? `✓ ${uDone}/${uTot}` : `${uDone}/${uTot} (${uPct}%)`}</span>
                                  </div>
                                  <div class="mastery-unit-title">${esc(uLbl)}</div>
                                  <div class="mastery-unit-bar-track"><div class="mastery-unit-bar-fill ${uCls}" style="width:${uPct}%;"></div></div>
                                  <div class="mastery-unit-actions">
                                    <button type="button" class="btn btn-sm mastery-unit-btn" data-dash-unit-study-sub="${esc(s.id)}" data-dash-unit-ch="${firstCh}" data-dash-unit-id="${esc(u.id)}">📖 ${ui('Study', 'पढ़ें')}</button>
                                    <button type="button" class="btn btn-sm btn-primary mastery-unit-btn" data-dash-unit-quiz-sub="${esc(s.id)}" data-dash-unit-chs="${esc(chCsv)}">⚡ ${ui('Unit Quiz', 'इकाई क्विज़')}</button>
                                  </div>
                                </div>
                              `;
                            })
                            .join('')}
                        </div>`
                      : ''
                  }
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `;
  } else if (state.dashAnalyticsTab === 'topics') {
    analyticsBodyHtml = `
      <div class="weak-strong-grid">
        <div class="topic-rank-col">
          <div class="topic-rank-head weak">⚠ ${ui('Weakest NCERT Topics', 'कमजोर NCERT विषय')} (${weakestTopics.length})</div>
          ${
            weakestTopics.length === 0
              ? `<div style="font-size:11.6px;color:var(--muted);padding:10px 0;">${ui('No weak topics yet. Attempt a chapter quiz or flashcards to map weak NCERT concepts.', 'अभी कोई कमजोर विषय नहीं। क्विज़ या फ्लैशकार्ड अभ्यास से कमजोर विषय यहाँ दिखेंगे।')}</div>`
              : weakestTopics
                  .map(
                    (t) => `
                  <div class="topic-rank-item">
                    <div style="min-width:0;flex:1;">
                      <div style="font-weight:700;font-size:12px;color:var(--ink);">${esc(t.topic)}</div>
                      <div style="font-size:10.5px;color:var(--muted);">${esc(t.subjectId.toUpperCase())} · Ch ${t.chapterId} · ${t.correct}/${t.total}</div>
                      <div class="topic-meter-track"><div class="topic-meter-fill ${t.pct < 50 ? 'weak' : 'mid'}" style="width:${Math.max(8, t.pct)}%;"></div></div>
                    </div>
                    <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                      <span style="font-weight:900;color:var(--danger);font-variant-numeric:tabular-nums;">${t.pct}%</span>
                      <button type="button" class="btn btn-sm" data-weak-practice-sub="${esc(t.subjectId)}" data-weak-practice-ch="${t.chapterId}" style="min-height:28px;padding:3px 7px;font-size:10.6px;">${ui('Fix', 'अभ्यास')}</button>
                    </div>
                  </div>
                `,
                  )
                  .join('')
          }
        </div>
        <div class="topic-rank-col">
          <div class="topic-rank-head strong">🏆 ${ui('Strongest NCERT Topics', 'सबसे मज़बूत NCERT विषय')} (${strongestTopics.length})</div>
          ${
            strongestTopics.length === 0
              ? `<div style="font-size:11.6px;color:var(--muted);padding:10px 0;">${ui('Score 75%+ on any NCERT topic to build your mastery list.', '75%+ स्कोर करते ही आपके मज़बूत NCERT विषय यहाँ जुड़ेंगे।')}</div>`
              : strongestTopics
                  .map(
                    (t) => `
                  <div class="topic-rank-item">
                    <div style="min-width:0;flex:1;">
                      <div style="font-weight:700;font-size:12px;color:var(--ink);">${esc(t.topic)}</div>
                      <div style="font-size:10.5px;color:var(--muted);">${esc(t.subjectId.toUpperCase())} · Ch ${t.chapterId} · ${t.correct}/${t.total}</div>
                      <div class="topic-meter-track"><div class="topic-meter-fill strong" style="width:${t.pct}%;"></div></div>
                    </div>
                    <span style="font-weight:900;color:var(--ok);font-variant-numeric:tabular-nums;flex-shrink:0;">${t.pct}%</span>
                  </div>
                `,
                  )
                  .join('')
          }
        </div>
      </div>
    `;
  } else if (state.dashAnalyticsTab === 'trend') {
    const enabledHist = state.analytics.history.filter((h) => isSubjectEnabled(h.subjectId));
    const histSubs = Array.from(new Set(enabledHist.map((h) => h.subjectId)));
    const filteredHist = (
      state.dashTrendSubject === 'all'
        ? enabledHist
        : enabledHist.filter((h) => h.subjectId === state.dashTrendSubject)
    )
      .slice(0, 10)
      .reverse();

    let trendVisualHtml = '';
    if (filteredHist.length === 0) {
      trendVisualHtml = `
        <div class="dash-svg-chart-wrap" style="text-align:center;padding:22px 14px;">
          <div style="font-size:13.2px;font-weight:800;color:var(--ink);margin-bottom:4px;">${ui('No test attempts recorded yet', 'अभी तक कोई टेस्ट दर्ज नहीं है')}</div>
          <div style="font-size:11.6px;color:var(--muted);margin-bottom:10px;">${ui('Complete your first practice set to plot your board score curve against the 75% distinction line.', '75% बोर्ड विशिष्टता लक्ष्य के विरुद्ध अपना स्कोर ग्राफ़ देखने के लिए पहला अभ्यास सेट पूरा करें।')}</div>
          <button type="button" class="btn btn-primary btn-sm" id="btnTrendStartFirstTest">🎯 ${ui('Start First Target Set', 'पहला प्रैक्टिस सेट शुरू करें')}</button>
        </div>
      `;
    } else {
      const W = 520;
      const H = 175;
      const padL = 34;
      const padR = 18;
      const padT = 18;
      const padB = 28;
      const plotW = W - padL - padR;
      const plotH = H - padT - padB;
      const pts = filteredHist.map((h, i) => {
        const x = filteredHist.length === 1 ? padL + plotW / 2 : padL + (i / (filteredHist.length - 1)) * plotW;
        const pct = Math.max(0, Math.min(100, Number(h.percentage) || 0));
        const y = padT + plotH * (1 - pct / 100);
        return { x, y, pct, label: `#${i + 1}`, date: h.date || '' };
      });
      const y75 = padT + plotH * (1 - 0.75);
      const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
      const areaPath =
        pts.length > 1
          ? `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
          : '';
      const latestPct = pts[pts.length - 1].pct;
      trendVisualHtml = renderDashSvgChartWrapHtml(
        `${ui('Score Trajectory', 'स्कोर प्रगति ग्राफ़')} (${filteredHist.length} ${ui('tests', 'टेस्ट')})`,
        `${ui('Latest:', 'नवीनतम:')} <strong style="color:var(--brand);">${latestPct}%</strong> · ${ui('Target 75%', 'लक्ष्य 75%')}`,
        `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${ui('Score Trend Line Chart', 'स्कोर ट्रेंड चार्ट')}">
          <defs>
            <linearGradient id="trendGradWeb" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="var(--brand)" stop-opacity="0.28"></stop>
              <stop offset="100%" stop-color="var(--brand)" stop-opacity="0.02"></stop>
            </linearGradient>
          </defs>
          ${[0, 50, 100]
            .map((v) => {
              const gy = padT + plotH * (1 - v / 100);
              return `<line x1="${padL}" y1="${gy.toFixed(1)}" x2="${W - padR}" y2="${gy.toFixed(1)}" stroke="var(--border)" stroke-width="1"></line>
                      <text x="${padL - 6}" y="${(gy + 3).toFixed(1)}" text-anchor="end" fill="var(--muted)" font-size="9.5" font-weight="700">${v}%</text>`;
            })
            .join('')}
          <line x1="${padL}" y1="${y75.toFixed(1)}" x2="${W - padR}" y2="${y75.toFixed(1)}" stroke="var(--ok)" stroke-width="1.2" stroke-dasharray="4 4"></line>
          <text x="${W - padR}" y="${(y75 - 4).toFixed(1)}" text-anchor="end" fill="var(--ok)" font-size="9.5" font-weight="800">75% ${ui('Distinction', 'लक्ष्य')}</text>
          ${areaPath ? `<path d="${areaPath}" fill="url(#trendGradWeb)"></path>` : ''}
          ${pts.length > 1 ? `<path d="${linePath}" fill="none" stroke="var(--brand)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"></path>` : ''}
          ${pts
            .map(
              (p) => `
              <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.5" fill="var(--bg-card)" stroke="var(--brand)" stroke-width="2.5"></circle>
              <text x="${p.x.toFixed(1)}" y="${(p.y - 9).toFixed(1)}" text-anchor="middle" fill="var(--ink)" font-size="10" font-weight="800">${p.pct}%</text>
              <text x="${p.x.toFixed(1)}" y="${H - 6}" text-anchor="middle" fill="var(--muted)" font-size="9.5" font-weight="700">${esc(p.label)}</text>
            `,
            )
            .join('')}
        </svg>`,
      );
    }

    analyticsBodyHtml = `
      ${
        histSubs.length > 1
          ? `<div class="d3-trend-filters" role="group" aria-label="Filter test trend by subject" style="margin-bottom:8px;">
              <button type="button" class="d3-filter-chip ${state.dashTrendSubject === 'all' ? 'active' : ''}" data-dash-trend-sub="all">${ui('All', 'सभी')}</button>
              ${histSubs
                .map((sid) => {
                  const sObj = subs.find((x) => x.id === sid);
                  const lbl = sObj ? formatSubjectDisplayName(sObj) : sid;
                  return `<button type="button" class="d3-filter-chip ${state.dashTrendSubject === sid ? 'active' : ''}" data-dash-trend-sub="${esc(sid)}">${esc(lbl)}</button>`;
                })
                .join('')}
            </div>`
          : ''
      }
      ${trendVisualHtml}
    `;
  } else {
    const W = 520;
    const H = 160;
    const padL = 26;
    const padR = 16;
    const padT = 22;
    const padB = 26;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const colW = plotW / 7;
    const goalY = padT + plotH * (1 - Math.min(1, 30 / maxFocusMinDay));
    const barsSvg = focusByDay
      .map((d, idx) => {
        const cx = padL + idx * colW + colW / 2;
        const barW = Math.min(34, colW * 0.52);
        const hPx = d.mins > 0 ? Math.max(12, Math.round((d.mins / maxFocusMinDay) * plotH)) : d.active ? 10 : 4;
        const y = padT + plotH - hPx;
        const fill = d.isToday ? 'var(--brand)' : d.mins > 0 ? 'var(--ok)' : 'var(--border)';
        const valText = d.mins > 0 ? `${d.mins}m` : d.active ? '✓' : '0';
        return `
          <rect x="${(cx - barW / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${hPx}" rx="5" fill="${fill}" opacity="${d.mins > 0 || d.active ? 1 : 0.45}"></rect>
          <text x="${cx.toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle" fill="var(--ink)" font-size="10" font-weight="800">${valText}</text>
          <text x="${cx.toFixed(1)}" y="${H - 7}" text-anchor="middle" fill="${d.isToday ? 'var(--brand)' : 'var(--muted)'}" font-size="10.5" font-weight="${d.isToday ? 900 : 700}">${esc(d.label)}</text>
        `;
      })
      .join('');

    analyticsBodyHtml = renderDashSvgChartWrapHtml(
      `⏱ ${ui('7-Day Focus Minutes & Consistency', '7-दिवसीय फ़ोकस समय और निरंतरता')}`,
      `${totalFocusMinsWeek} ${ui('min/wk', 'मिनट/सप्ताह')} · ${activeDaysWeek}/7 ${ui('days active', 'दिन सक्रिय')}`,
      `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${ui('7-Day Focus Bar Chart', '7-दिन फ़ोकस चार्ट')}">
        <line x1="${padL}" y1="${goalY.toFixed(1)}" x2="${W - padR}" y2="${goalY.toFixed(1)}" stroke="var(--brand)" stroke-width="1" stroke-dasharray="4 4" opacity="0.55"></line>
        <text x="${W - padR}" y="${(goalY - 4).toFixed(1)}" text-anchor="end" fill="var(--brand)" font-size="9" font-weight="700">30m ${ui('goal', 'लक्ष्य')}</text>
        ${barsSvg}
      </svg>`,
      'margin-bottom:0;',
    );
  }

  html += `
    <section class="dash-analytics-card" aria-label="${ui('4-Method Study Analytics', '4-आयामी अध्ययन विश्लेषण')}">
      <div class="dash-analytics-tabs" role="tablist">
        <button type="button" class="dash-analytics-tab ${state.dashAnalyticsTab === 'mastery' ? 'active' : ''}" data-dash-analytics-tab="mastery">📊 ${ui('Subject Mastery', 'विषय दक्षता')}</button>
        <button type="button" class="dash-analytics-tab ${state.dashAnalyticsTab === 'topics' ? 'active' : ''}" data-dash-analytics-tab="topics">🎯 ${ui('Weak vs Strong', 'कमजोर / मज़बूत')}</button>
        <button type="button" class="dash-analytics-tab ${state.dashAnalyticsTab === 'trend' ? 'active' : ''}" data-dash-analytics-tab="trend">📈 ${ui('Score Trend', 'स्कोर ट्रेंड')}</button>
        <button type="button" class="dash-analytics-tab ${state.dashAnalyticsTab === 'focus' ? 'active' : ''}" data-dash-analytics-tab="focus">⏱ ${ui('Focus Time', 'फ़ोकस समय')}</button>
      </div>
      ${analyticsBodyHtml}
    </section>
  `;

  // 4. Continue Where You Left Off — ONLY unfinished / midway reading, revision & practice items
  const activeMidwayNotes = state.inProgressNotes.filter(
    (it) => isSubjectEnabled(it.subjectId) && !isChapterCompleted(it.subjectId, it.chapterId),
  );
  const activeMidwayRev =
    state.inProgressRevision && isSubjectEnabled(state.inProgressRevision.subjectId)
      ? state.inProgressRevision
      : null;
  const hasPausedTest = Boolean(resumable && !resumable.submitted);
  const continueItemsHtml: string[] = [];

  if (hasPausedTest && resumable) {
    const savedAns =
      Object.keys(resumable.mcqAnswers).length +
      Object.keys(resumable.shortScores).length +
      Object.keys(resumable.longScores).length;
    const minsLeft = Math.max(1, Math.ceil(resumable.remainingSec / 60));
    continueItemsHtml.push(`
      <div class="continue-study-item">
        <div style="min-width:0;flex:1;">
          <div class="continue-study-badge">🎯 ${ui('Unfinished Practice Test', 'अधूरा प्रैक्टिस टेस्ट')}</div>
          <div style="font-weight:800;font-size:13px;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(resumable.title)}</div>
          <div style="font-size:11px;color:var(--muted);margin-top:2px;">${esc(resumable.subjectHindi)} · ${savedAns} ${ui('answered', 'हल')} · ${minsLeft} ${ui('min left', 'मिनट शेष')}</div>
        </div>
        <div style="display:flex;gap:6px;flex-shrink:0;">
          <button type="button" class="btn btn-primary btn-sm" data-dash-act="resume-test">▶ ${ui('Resume', 'जारी रखें')}</button>
          <button type="button" class="btn btn-sm" data-dash-act="discard-resume" aria-label="${ui('Dismiss', 'हटाएँ')}">✕</button>
        </div>
      </div>
    `);
  }

  activeMidwayNotes.slice(0, 3).forEach((it) => {
    const isUrNote = isUrduSubjectId(it.subjectId);
    continueItemsHtml.push(`
      <div class="continue-study-item" data-sub-id="${esc(it.subjectId)}">
        <div ${isUrNote ? 'class="rtl-urdu" dir="rtl" lang="ur" style="min-width:0;flex:1;"' : 'style="min-width:0;flex:1;"'}>
          <div class="continue-study-badge">${renderSubjectIndicatorBadgeHtml(it.subjectId, useEnglishFor(it.subjectId))} <span>${ui('Reading in Progress', 'अधूरा अध्याय पठन')}</span></div>
          <div style="font-weight:800;font-size:12.8px;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${isUrNote ? `${esc(it.subjectName)} · سبق ${it.chapterId}: ${esc(it.chapterTitle)}` : `${esc(it.subjectName)} · Ch ${it.chapterId}: ${esc(it.chapterTitle)}`}</div>
        </div>
        <div style="display:flex;gap:6px;flex-shrink:0;">
          <button type="button" class="btn btn-primary btn-sm" data-open-notes-sub="${esc(it.subjectId)}" data-open-notes-ch="${it.chapterId}">▶ ${ui('Continue', 'जारी रखें')}</button>
          <button type="button" class="btn btn-sm" data-dismiss-note-sub="${esc(it.subjectId)}" data-dismiss-note-ch="${it.chapterId}" aria-label="${ui('Dismiss', 'हटाएँ')}">✕</button>
        </div>
      </div>
    `);
  });

  if (activeMidwayRev) {
    const revSub = subs.find((s) => s.id === activeMidwayRev.subjectId);
    const revSubLbl = revSub ? formatSubjectDisplayName(revSub) : activeMidwayRev.subjectId;
    continueItemsHtml.push(`
      <div class="continue-study-item" data-sub-id="${esc(activeMidwayRev.subjectId)}">
        <div style="min-width:0;flex:1;">
          <div class="continue-study-badge">${renderSubjectIndicatorBadgeHtml(activeMidwayRev.subjectId, useEnglishFor(activeMidwayRev.subjectId))} <span>${ui('Unfinished Revision', 'अधूरा रिवीज़न')}</span></div>
          <div style="font-weight:800;font-size:12.8px;color:var(--ink);">${esc(revSubLbl)} · Ch ${activeMidwayRev.chapterId}</div>
          <div style="font-size:11px;color:var(--muted);margin-top:2px;">${ui('Card', 'कार्ड')} ${activeMidwayRev.currentIdx + 1} / ${activeMidwayRev.total}</div>
        </div>
        <div style="display:flex;gap:6px;flex-shrink:0;">
          <button type="button" class="btn btn-primary btn-sm" id="btnResumeMidwayRev">▶ ${ui('Resume', 'जारी रखें')}</button>
          <button type="button" class="btn btn-sm" id="btnDismissMidwayRev" aria-label="${ui('Dismiss', 'हटाएँ')}">✕</button>
        </div>
      </div>
    `);
  }

  html += `
    <section class="continue-study-card" aria-label="${ui('Continue Where You Left Off', 'अधूरी पढ़ाई जारी रखें')}">
      <div class="continue-study-head">
        <span class="continue-study-title">⏳ ${ui('Continue Where You Left Off', 'अधूरी पढ़ाई व अभ्यास जारी रखें')}</span>
        ${continueItemsHtml.length > 0 ? `<span style="font-size:11px;font-weight:800;color:var(--brand);font-variant-numeric:tabular-nums;">${continueItemsHtml.length} ${ui('pending', 'शेष')}</span>` : ''}
      </div>
      ${
        continueItemsHtml.length > 0
          ? `<div class="continue-study-list">${continueItemsHtml.join('')}</div>`
          : `<div class="continue-study-empty">✨ ${ui('No paused reading or unfinished practice right now. Any chapter or test you leave midway will appear here automatically.', 'अभी कोई अधूरा अध्याय या अभ्यास नहीं है। जो भी पढ़ना या प्रैक्टिस आप बीच में छोड़ेंगे, वह अपने-आप यहाँ दिखाई देगा।')}</div>`
      }
    </section>
  `;

  html += `</div>`;
  return html;
}

// ==================== TESTS & LIVE CBT TAB RENDERER ====================
function formatTimer(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  return h > 0 ? `${h}:${pad(m)}:${pad(r)}` : `${pad(m)}:${pad(r)}`;
}

function stopCbtTimer(): void {
  if (state.timerHandle !== null) {
    window.clearInterval(state.timerHandle);
    state.timerHandle = null;
  }
}

type CbtTileStatus = 'not-visited' | 'not-answered' | 'answered' | 'marked' | 'answered-marked';

function ensureCbtSessionMeta(t: ActiveTestSession): void {
  if (!t.currentIndex) t.currentIndex = { A: 0, B: 0, C: 0 };
  if (!t.visited) t.visited = { A: {}, B: {}, C: {} };
  if (!t.markedForReview) t.markedForReview = { A: {}, B: {}, C: {} };
  if (!t.sectionTimeSec) t.sectionTimeSec = { A: 0, B: 0, C: 0 };
  if (typeof t.elapsedSec !== 'number') t.elapsedSec = 0;

  // Clamp indices safely
  t.currentIndex.A = Math.max(0, Math.min(Math.max(0, t.mcqs.length - 1), t.currentIndex.A || 0));
  t.currentIndex.B = Math.max(0, Math.min(Math.max(0, t.shortQuestions.length - 1), t.currentIndex.B || 0));
  t.currentIndex.C = Math.max(0, Math.min(Math.max(0, t.longQuestions.length - 1), t.currentIndex.C || 0));

  // Ensure activeSection points to an existing section
  if (state.activeSection === 'A' && t.mcqs.length === 0) {
    state.activeSection = t.shortQuestions.length > 0 ? 'B' : 'C';
  } else if (state.activeSection === 'B' && t.shortQuestions.length === 0) {
    state.activeSection = t.mcqs.length > 0 ? 'A' : 'C';
  } else if (state.activeSection === 'C' && t.longQuestions.length === 0) {
    state.activeSection = t.mcqs.length > 0 ? 'A' : 'B';
  }

  // Mark currently viewed question as visited
  const sec = state.activeSection;
  const total = getCbtSectionTotal(t, sec);
  if (total > 0) {
    t.visited[sec][t.currentIndex[sec]] = true;
  }
}

function getCbtSectionTotal(t: ActiveTestSession, sec: 'A' | 'B' | 'C'): number {
  if (sec === 'A') return t.mcqs.length;
  if (sec === 'B') return t.shortQuestions.length;
  return t.longQuestions.length;
}

function getCbtSectionCap(t: ActiveTestSession, sec: 'A' | 'B' | 'C'): number {
  if (sec === 'A') return Math.min(t.mcqChoiceCap, t.mcqs.length);
  if (sec === 'B') return Math.min(t.shortChoiceCap, t.shortQuestions.length);
  return Math.min(t.longChoiceCap, t.longQuestions.length);
}

function isCbtQuestionAnswered(t: ActiveTestSession, sec: 'A' | 'B' | 'C', idx: number): boolean {
  if (sec === 'A') return t.mcqAnswers[idx] !== undefined;
  if (sec === 'B') {
    return (t.shortDrafts[idx] || '').trim().length > 0 || Boolean(state.webOcrPreviews[`short_${idx}`]);
  }
  return (t.longDrafts[idx] || '').trim().length > 0 || Boolean(state.webOcrPreviews[`long_${idx}`]);
}

function getCbtSectionAttemptedCount(t: ActiveTestSession, sec: 'A' | 'B' | 'C'): number {
  const total = getCbtSectionTotal(t, sec);
  let count = 0;
  for (let i = 0; i < total; i++) {
    if (isCbtQuestionAnswered(t, sec, i)) count++;
  }
  return count;
}

function getCbtTileStatus(t: ActiveTestSession, sec: 'A' | 'B' | 'C', idx: number): CbtTileStatus {
  ensureCbtSessionMeta(t);
  const answered = isCbtQuestionAnswered(t, sec, idx);
  const marked = Boolean(t.markedForReview?.[sec]?.[idx]);
  const visited = Boolean(t.visited?.[sec]?.[idx]);
  if (answered && marked) return 'answered-marked';
  if (marked) return 'marked';
  if (answered) return 'answered';
  if (visited) return 'not-answered';
  return 'not-visited';
}

function getCbtSectionCounts(t: ActiveTestSession, sec: 'A' | 'B' | 'C'): {
  total: number;
  answered: number;
  notAnswered: number;
  marked: number;
  answeredMarked: number;
  notVisited: number;
} {
  const total = getCbtSectionTotal(t, sec);
  let answered = 0;
  let notAnswered = 0;
  let marked = 0;
  let answeredMarked = 0;
  let notVisited = 0;
  for (let i = 0; i < total; i++) {
    const st = getCbtTileStatus(t, sec, i);
    if (st === 'answered') answered++;
    else if (st === 'not-answered') notAnswered++;
    else if (st === 'marked') marked++;
    else if (st === 'answered-marked') answeredMarked++;
    else notVisited++;
  }
  return { total, answered, notAnswered, marked, answeredMarked, notVisited };
}

function countAnswerWords(text: string): number {
  const clean = (text || '').trim();
  if (!clean) return 0;
  return clean.split(/\s+/).filter(Boolean).length;
}

function formatDurationShort(sec: number): string {
  const s = Math.max(0, Math.round(sec || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (hrs > 0) return `${hrs}h ${String(mins).padStart(2, '0')}m`;
  if (mins > 0) return `${mins}m ${String(rem).padStart(2, '0')}s`;
  return `${rem}s`;
}

function formatHalfMark(val: number): string {
  const rounded = Math.round((Number(val) || 0) * 2) / 2;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

interface WebSpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((_ev: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((_ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

let activeWebSpeechRec: WebSpeechRecognitionLike | null = null;
let lastSyncedNativeExamMode: boolean | null = null;

function resolveCbtVoiceLangCode(subjectId: string): string {
  if (state.cbtVoiceLang !== 'auto') return state.cbtVoiceLang;
  if (isUrduSubjectId(subjectId)) return 'ur-PK';
  if (subjectId === 'english' || getEffectiveCbtLang(subjectId) === 'en') return 'en-IN';
  return 'hi-IN';
}

function appendDictatedTranscriptToDraft(cbId: string, transcript: string): void {
  const cleaned = (transcript || '').replace(/\s+/g, ' ').trim();
  const t = state.activeTest;
  if (!t || t.submitted || !cleaned) return;
  const isShort = cbId.startsWith('short_');
  const isLong = cbId.startsWith('long_');
  if (!isShort && !isLong) return;
  const idx = Number(cbId.slice(isShort ? 6 : 5));
  if (!Number.isFinite(idx)) return;
  const map = isShort ? t.shortDrafts : t.longDrafts;
  const prev = (map[idx] || '').trim();
  const sep = prev ? (/[।.?!؟\n]$/.test(prev) ? ' ' : ' ') : '';
  const nextVal = prev ? `${prev}${sep}${cleaned}` : cleaned;
  map[idx] = nextVal;
  state.analytics.resumableTest = t;
  persistAnalytics();

  // Live DOM sync so textarea & word count update smoothly without losing caret
  const ta = document.querySelector<HTMLTextAreaElement>(
    isShort ? `[data-short-draft="${idx}"]` : `[data-long-draft="${idx}"]`,
  );
  if (ta) {
    ta.value = nextVal;
    if (containsUrduScript(nextVal) || isUrduSubjectId(t.subjectId)) {
      ta.dir = 'rtl';
      ta.lang = 'ur';
      ta.classList.add('rtl-urdu');
    }
  }
  const wcEl = document.getElementById('cbtWordCount');
  if (wcEl) {
    wcEl.textContent = `${countAnswerWords(nextVal)} ${ui('words', 'शब्द')}`;
  }
}

function stopCbtVoiceDictation(silent = false): void {
  const wasActive = Boolean(state.cbtVoiceActiveKey);
  state.cbtVoiceActiveKey = '';
  state.cbtVoiceInterim = '';
  if (activeWebSpeechRec) {
    try {
      activeWebSpeechRec.onend = null;
      activeWebSpeechRec.stop();
    } catch {
      // ignore
    }
    activeWebSpeechRec = null;
  }
  try {
    getNativeBridge()?.stopVoiceDictation?.();
  } catch {
    // ignore
  }
  if (!silent && wasActive) {
    state.cbtVoiceStatus = '';
    renderApp();
  }
}

function startCbtVoiceDictation(cbId: string): void {
  const t = state.activeTest;
  if (!t || t.submitted) return;
  if (state.cbtVoiceActiveKey === cbId) {
    stopCbtVoiceDictation(false);
    return;
  }
  stopCbtVoiceDictation(true);
  const langCode = resolveCbtVoiceLangCode(t.subjectId);
  state.cbtVoiceActiveKey = cbId;
  state.cbtVoiceInterim = '';
  state.cbtVoiceStatus = ui('Listening… speak clearly', 'सुन रहे हैं… साफ़ बोलें');

  const bridge = getNativeBridge();
  if (bridge && typeof bridge.startVoiceDictation === 'function') {
    try {
      bridge.startVoiceDictation(cbId, langCode);
      renderApp();
      return;
    } catch {
      // fall through to Web Speech API
    }
  }

  const winSpeech = window as unknown as {
    SpeechRecognition?: new () => WebSpeechRecognitionLike;
    webkitSpeechRecognition?: new () => WebSpeechRecognitionLike;
  };
  const Ctor = winSpeech.SpeechRecognition || winSpeech.webkitSpeechRecognition;
  if (!Ctor) {
    state.cbtVoiceActiveKey = '';
    state.cbtVoiceStatus = ui(
      'Voice dictation requires Chrome/Edge or the Android APK. Type or use Photo/Scan instead.',
      'बोलकर लिखने के लिए Chrome/Edge या Android ऐप आवश्यक है। कृपया टाइप करें या फ़ोटो स्कैन करें।',
    );
    renderApp();
    return;
  }

  try {
    const rec = new Ctor();
    rec.lang = langCode;
    rec.continuous = true;
    rec.interimResults = true;
    rec.onstart = () => {
      state.cbtVoiceActiveKey = cbId;
      state.cbtVoiceStatus = ui('Listening… tap again to stop', 'सुन रहे हैं… रोकने के लिए फिर टैप करें');
      renderApp();
    };
    rec.onresult = (ev) => {
      let interim = '';
      let finalChunk = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        const seg = res?.[0]?.transcript || '';
        if (res.isFinal) finalChunk += `${seg} `;
        else interim += seg;
      }
      if (finalChunk.trim()) {
        appendDictatedTranscriptToDraft(cbId, finalChunk);
      }
      state.cbtVoiceInterim = interim.trim();
      const interimEl = document.getElementById('cbtVoiceInterimBox');
      if (interimEl) {
        interimEl.textContent = state.cbtVoiceInterim
          ? `🎙️ ${state.cbtVoiceInterim}`
          : ui('🎙️ Listening… speak your answer clearly', '🎙️ सुन रहे हैं… अपना उत्तर साफ़ बोलें');
      }
    };
    rec.onerror = (ev) => {
      const code = ev?.error || '';
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        state.cbtVoiceStatus = ui('Microphone permission denied.', 'माइक्रोफ़ोन की अनुमति नहीं मिली।');
      } else if (code !== 'aborted') {
        state.cbtVoiceStatus = ui('Voice paused — tap mic to continue.', 'आवाज़ रुकी — जारी रखने के लिए माइक दबाएँ।');
      }
      state.cbtVoiceActiveKey = '';
      state.cbtVoiceInterim = '';
      activeWebSpeechRec = null;
      renderApp();
    };
    rec.onend = () => {
      if (state.cbtVoiceActiveKey === cbId) {
        state.cbtVoiceActiveKey = '';
        state.cbtVoiceInterim = '';
        activeWebSpeechRec = null;
        renderApp();
      }
    };
    activeWebSpeechRec = rec;
    rec.start();
    renderApp();
  } catch {
    state.cbtVoiceActiveKey = '';
    state.cbtVoiceStatus = ui('Could not start voice dictation.', 'वॉइस इनपुट शुरू नहीं हो सका।');
    renderApp();
  }
}

function startCbtTimer(): void {
  stopCbtTimer();
  const active = state.activeTest;
  if (!active || active.submitted) return;
  ensureCbtSessionMeta(active);
  state.timerHandle = window.setInterval(() => {
    const t = state.activeTest;
    if (!t || t.submitted) {
      stopCbtTimer();
      return;
    }
    ensureCbtSessionMeta(t);
    t.elapsedSec = (t.elapsedSec || 0) + 1;
    if (t.sectionTimeSec) {
      t.sectionTimeSec[state.activeSection] = (t.sectionTimeSec[state.activeSection] || 0) + 1;
    }
    const isTimed = t.durationMinutes > 0;
    if (isTimed) {
      t.remainingSec = Math.max(0, t.remainingSec - 1);
    }
    const el = document.getElementById('webLiveTimer');
    if (el) {
      el.textContent = isTimed ? `⏱ ${formatTimer(t.remainingSec)}` : `⏱ ${formatTimer(t.elapsedSec)}`;
      if (isTimed && t.remainingSec <= 300) el.classList.add('low');
    }
    if (t.elapsedSec % 15 === 0) {
      state.analytics.resumableTest = t;
      persistAnalytics();
    }
    if (isTimed && t.remainingSec === 0) {
      submitActiveTest();
    }
  }, 1000);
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
  const [sub, extraBank] = await Promise.all([
    ensureSubjectLoaded(subjectId),
    ensurePracticeExtraBankLoaded(subjectId),
    ensureTopicTaxonomyLoaded(),
  ]);
  const extra = extraBank;
  const chMap: Record<number, string> = {};
  sub.chapters.forEach((c) => {
    chMap[c.id] = c.titleHindi;
  });
  const poolChapters =
    chapterIds.length > 0 ? sub.chapters.filter((ch) => chapterIds.includes(ch.id)) : sub.chapters;

  const allMcqs: McqItem[] = [];
  const allShorts: SubjectiveItem[] = [];
  const allLongs: SubjectiveItem[] = [];
  const seenQ = new Set<string>();
  const seenS = new Set<string>();
  const seenL = new Set<string>();

  const pushMcq = (
    m: McqItem,
    cid?: number,
    ctitle?: string,
    srcTag?: string,
    diffTag?: string,
  ) => {
    const key = (m.question || '').trim().toLowerCase().slice(0, 80);
    if (!key || seenQ.has(key)) return;
    seenQ.add(key);
    const resolvedCid = cid || m.chapterId || 1;
    allMcqs.push({
      ...m,
      chapterId: resolvedCid,
      chapterTitle: ctitle || chMap[resolvedCid] || `Ch ${resolvedCid}`,
      _source: srcTag || m.source || 'board',
      _difficulty: diffTag || m.difficulty || 'board',
    });
  };

  const pushShort = (s: SubjectiveItem, cid?: number, ctitle?: string) => {
    const key = (s.question || '').trim().toLowerCase().slice(0, 80);
    if (!key || seenS.has(key)) return;
    seenS.add(key);
    const resolvedCid = cid || s.chapterId || 1;
    allShorts.push({ ...s, chapterId: resolvedCid, chapterTitle: ctitle || chMap[resolvedCid] || '', marks: 2 });
  };

  const pushLong = (l: SubjectiveItem, cid?: number, ctitle?: string) => {
    const key = (l.question || '').trim().toLowerCase().slice(0, 80);
    if (!key || seenL.has(key)) return;
    seenL.add(key);
    const resolvedCid = cid || l.chapterId || 1;
    allLongs.push({ ...l, chapterId: resolvedCid, chapterTitle: ctitle || chMap[resolvedCid] || '', marks: 5 });
  };

  (extra.mcqs || []).forEach((m) => {
    if (chapterIds.length === 0 || (m.chapterId && chapterIds.includes(m.chapterId))) {
      pushMcq(m, m.chapterId, m.chapterId ? chMap[m.chapterId] : undefined, m.source, m.difficulty);
    }
  });
  (extra.shortQuestions || []).forEach((s) => {
    if (chapterIds.length === 0 || (s.chapterId && chapterIds.includes(s.chapterId))) {
      pushShort(s, s.chapterId, s.chapterId ? chMap[s.chapterId] : '');
    }
  });
  (extra.longQuestions || []).forEach((l) => {
    if (chapterIds.length === 0 || (l.chapterId && chapterIds.includes(l.chapterId))) {
      pushLong(l, l.chapterId, l.chapterId ? chMap[l.chapterId] : '');
    }
  });

  poolChapters.forEach((ch) => {
    (ch.mcqs || []).forEach((m) => {
      const yr = String(m.year || '');
      const isVvi =
        (m.variants && m.variants.length > 0) ||
        yr.split(',').length >= 2 ||
        yr.includes('2025') ||
        yr.includes('2026');
      pushMcq(m, ch.id, ch.titleHindi, 'pyq', isVvi ? 'vvi' : 'board');
    });
    (ch.expected2027?.mcqs || []).forEach((m) => {
      pushMcq(m, ch.id, ch.titleHindi, 'expected2027', 'vvi');
    });
    (ch.shortQuestions || []).forEach((s) => pushShort(s, ch.id, ch.titleHindi));
    (ch.expected2027?.shortQuestions || []).forEach((s) => pushShort(s, ch.id, ch.titleHindi));
    (ch.longQuestions || []).forEach((l) => pushLong(l, ch.id, ch.titleHindi));
    (ch.expected2027?.longQuestions || []).forEach((l) => pushLong(l, ch.id, ch.titleHindi));
  });

  // Top up from official subject model papers if full-syllabus pool needs exact BSEB 70/100 paper length
  if (
    chapterIds.length === 0 &&
    (allMcqs.length < mcqLimit || allShorts.length < shortLimit || allLongs.length < longLimit)
  ) {
    try {
      await ensureModelPapersLoaded();
      const bank = state.modelPaperBanks.get(subjectId);
      const papers =
        bank ||
        (await fetchEdgeContentJson<ModelPaper[]>(`model_papers/${subjectId}.json`).then((arr) => {
          state.modelPaperBanks.set(subjectId, arr);
          return arr;
        }));
      for (const mp of papers || []) {
        (mp.mcqs || []).forEach((m) => pushMcq(m, m.chapterId, m.chapterTitle, 'board', 'board'));
        (mp.shortQuestions || []).forEach((s) => pushShort(s, s.chapterId, s.chapterTitle));
        (mp.longQuestions || []).forEach((l) => pushLong(l, l.chapterId, l.chapterTitle));
      }
    } catch {
      // keep existing pool
    }
  }

  const mcqScopeKey = `mcq_${subjectId}`;
  const pickUnseenFirst = (arr: McqItem[], limit: number, salt: number): McqItem[] => {
    if (limit <= 0 || arr.length === 0) return [];
    const { ordered } = sortByAntiRepetition(
      arr,
      mcqScopeKey,
      (m) => m.id || (m.question || '').slice(0, 64),
      (seedVal ?? Date.now()) + salt,
    );
    return ordered.slice(0, Math.min(limit, ordered.length));
  };

  const pick = <T,>(arr: T[], limit: number, salt: number): T[] => {
    if (limit <= 0 || arr.length === 0) return [];
    const list = seededShuffle(arr, (seedVal ?? Date.now()) + salt);
    return list.slice(0, Math.min(limit, list.length));
  };

  const hasTopicScope = selectedTopicIds.length > 0 || selectedSubTopicIds.length > 0;

  let mcqs: McqItem[];
  if (hasTopicScope) {
    const { matched, others } = prioritizeItemsByTopicScope(
      allMcqs,
      (m) => `${m.question || ''} ${m.questionEn || ''} ${(m.options || []).join(' ')} ${m.explanation || ''}`,
      (m) => m.chapterId,
      state.topicTaxonomy,
      subjectId,
      selectedTopicIds,
      selectedSubTopicIds,
    );
    const primaryPicked = pickUnseenFirst(matched, mcqLimit, 11);
    mcqs =
      officialPattern && primaryPicked.length < mcqLimit
        ? [...primaryPicked, ...pickUnseenFirst(others, mcqLimit - primaryPicked.length, 23)]
        : primaryPicked.length > 0
          ? primaryPicked
          : pickUnseenFirst(allMcqs, mcqLimit, 17);
  } else if (difficultyFilter === 'ncert' || difficultyFilter === 'vvi') {
    const primary = allMcqs.filter((m) => m._difficulty === difficultyFilter || m._source === difficultyFilter || m._source === 'expected2027');
    const secondary = allMcqs.filter((m) => !(m._difficulty === difficultyFilter || m._source === difficultyFilter || m._source === 'expected2027'));
    mcqs = [
      ...pickUnseenFirst(primary, mcqLimit, 11),
      ...pickUnseenFirst(secondary, Math.max(0, mcqLimit - primary.length), 23),
    ].slice(0, Math.min(mcqLimit, allMcqs.length));
  } else {
    mcqs = pickUnseenFirst(allMcqs, mcqLimit, 17);
  }
  recordSeenBatch(
    mcqScopeKey,
    mcqs.map((m) => m.id || (m.question || '').slice(0, 64)),
  );

  let shorts: SubjectiveItem[];
  let longs: SubjectiveItem[];
  if (hasTopicScope) {
    const shortSplit = prioritizeItemsByTopicScope(
      allShorts,
      (s) => `${s.question || ''} ${s.questionEn || ''} ${(s.answerPoints || []).join(' ')}`,
      (s) => s.chapterId,
      state.topicTaxonomy,
      subjectId,
      selectedTopicIds,
      selectedSubTopicIds,
    );
    const shortPrimary = pick(shortSplit.matched, shortLimit, 31);
    shorts =
      officialPattern && shortPrimary.length < shortLimit
        ? [...shortPrimary, ...pick(shortSplit.others, shortLimit - shortPrimary.length, 37)]
        : shortPrimary.length > 0
          ? shortPrimary
          : pick(allShorts, shortLimit, 31);

    const longSplit = prioritizeItemsByTopicScope(
      allLongs,
      (l) => `${l.question || ''} ${l.questionEn || ''} ${(l.answerPoints || []).join(' ')}`,
      (l) => l.chapterId,
      state.topicTaxonomy,
      subjectId,
      selectedTopicIds,
      selectedSubTopicIds,
    );
    const longPrimary = pick(longSplit.matched, longLimit, 47);
    longs =
      officialPattern && longPrimary.length < longLimit
        ? [...longPrimary, ...pick(longSplit.others, longLimit - longPrimary.length, 53)]
        : longPrimary.length > 0
          ? longPrimary
          : pick(allLongs, longLimit, 47);
  } else {
    shorts = pick(allShorts, shortLimit, 31);
    longs = pick(allLongs, longLimit, 47);
  }
  const bp = getBoardBlueprint(subjectId);

  return {
    id: `custom-${Date.now()}`,
    subjectId,
    subjectHindi: sub.nameHindi,
    title:
      customTitle ||
      `Custom Model Test — ${sub.nameHindi}${chapterIds.length ? ` (${chapterIds.length} Ch)` : ' (Full Syllabus)'}`,
    durationMinutes: durationMin,
    remainingSec: durationMin * 60,
    practiceMode,
    mcqChoiceCap: officialPattern ? Math.min(mcqs.length, bp.mcqCap) : mcqs.length,
    shortChoiceCap: officialPattern ? Math.min(shorts.length, bp.shortCap) : shorts.length,
    longChoiceCap: officialPattern ? Math.min(longs.length, bp.longCap) : longs.length,
    mcqs,
    shortQuestions: shorts,
    longQuestions: longs,
    mcqAnswers: {},
    shortDrafts: {},
    shortScores: {},
    shortRevealed: {},
    longDrafts: {},
    longScores: {},
    longRevealed: {},
    submitted: false,
    resultSummary: null,
  };
}

let lastExamFocusViolationMs = 0;
let suppressWebFocusViolationUntilMs = 0;
let examLockCurrentlyEntered = false;

function markTemporaryExamPickerPause(durationMs = 20000): void {
  suppressWebFocusViolationUntilMs = Math.max(suppressWebFocusViolationUntilMs, Date.now() + durationMs);
}

function readExamEnvironmentStatus(): ExamEnvironmentStatus {
  const fallbackOnline = typeof navigator !== 'undefined' ? navigator.onLine : false;
  const webFs = typeof document !== 'undefined' && Boolean(document.fullscreenElement);
  const fallback: ExamEnvironmentStatus = {
    isOnline: fallbackOnline,
    networkType: fallbackOnline ? 'Wi-Fi / Mobile Data' : 'Offline',
    dndGranted: false,
    dndActive: false,
    screenPinned: false,
    fullscreenActive: webFs || examLockCurrentlyEntered,
    isLocked: examLockCurrentlyEntered,
    isNativeAndroid: Boolean(getNativeBridge()?.enterExamLockMode),
  };
  try {
    const raw = getNativeBridge()?.getExamEnvironmentStatus?.();
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ExamEnvironmentStatus>;
      return {
        isOnline: typeof parsed.isOnline === 'boolean' ? parsed.isOnline : fallback.isOnline,
        networkType: parsed.networkType ? String(parsed.networkType) : fallback.networkType,
        dndGranted: Boolean(parsed.dndGranted),
        dndActive: Boolean(parsed.dndActive),
        screenPinned: Boolean(parsed.screenPinned),
        fullscreenActive: Boolean(parsed.fullscreenActive || parsed.isLocked || webFs),
        isLocked: Boolean(parsed.isLocked),
        isNativeAndroid: true,
      };
    }
  } catch {
    // fallback to browser navigator.onLine
  }
  return fallback;
}

function enterExamLockShield(enablePinning: boolean, enableDnd: boolean, enableImmersive = true): void {
  examLockCurrentlyEntered = true;
  try {
    const bridge = getNativeBridge();
    if (bridge?.enterExamLockMode) {
      bridge.enterExamLockMode(enablePinning, enableDnd);
    } else if ((enableImmersive || enablePinning) && document.documentElement?.requestFullscreen && !document.fullscreenElement) {
      void document.documentElement.requestFullscreen().catch(() => {
        // ignore gesture/iframe fullscreen rejection
      });
    }
  } catch {
    // ignore fullscreen errors
  }
}

function exitExamLockShield(): void {
  if (!examLockCurrentlyEntered) {
    try {
      getNativeBridge()?.exitExamLockMode?.();
    } catch {
      // ignore
    }
    return;
  }
  examLockCurrentlyEntered = false;
  try {
    getNativeBridge()?.exitExamLockMode?.();
  } catch {
    // ignore
  }
  try {
    if (document.fullscreenElement && document.exitFullscreen) {
      void document.exitFullscreen().catch(() => {
        // ignore
      });
    }
  } catch {
    // ignore
  }
}

function recordExamFocusViolation(reason = 'focus_lost'): void {
  const t = state.activeTest;
  if (!t || t.submitted || state.tab !== 'tests') return;
  const now = Date.now();
  if (now < suppressWebFocusViolationUntilMs) return;
  if (now - lastExamFocusViolationMs < 1800) return;
  lastExamFocusViolationMs = now;

  const maxWarnings = t.maxFocusWarnings || 3;
  const nextCount = (t.focusSwitches || 0) + 1;
  t.focusSwitches = nextCount;
  t.maxFocusWarnings = maxWarnings;

  if (nextCount >= maxWarnings) {
    t.autoSubmittedByProctor = true;
    t.proctorNotice = ui(
      `Focus left exam screen ${nextCount}/${maxWarnings} times (${reason}). Exam auto-submitted by Integrity Shield.`,
      `परीक्षा स्क्रीन से ${nextCount}/${maxWarnings} बार बाहर गए। इंटीग्रिटी शील्ड ने परीक्षा स्वतः सबमिट कर दी।`,
    );
    triggerCompletionPop(
      ui(`🚨 Auto-Submitted · ${nextCount}/${maxWarnings} Focus Switches`, `🚨 स्वतः सबमिट · ${nextCount}/${maxWarnings} बार स्क्रीन छोड़ी`),
    );
    submitActiveTest();
    return;
  }

  t.proctorNotice =
    nextCount === maxWarnings - 1
      ? ui(
          `⚠️ Focus Left Exam Screen — Warning ${nextCount}/${maxWarnings} (Final Warning! Leaving once more will auto-submit your exam.)`,
          `⚠️ परीक्षा स्क्रीन छोड़ी गई — चेतावनी ${nextCount}/${maxWarnings} (अंतिम चेतावनी! अगली बार परीक्षा स्वतः सबमिट हो जाएगी।)`,
        )
      : ui(
          `⚠️ Focus Left Exam Screen — Warning ${nextCount}/${maxWarnings}. Stay inside the exam screen to keep your scorecard verified.`,
          `⚠️ परीक्षा स्क्रीन छोड़ी गई — चेतावनी ${nextCount}/${maxWarnings}। सत्यापित स्कोरकार्ड के लिए परीक्षा स्क्रीन पर बने रहें।`,
        );
  state.analytics.resumableTest = t;
  persistAnalytics();
  renderApp();
}

function requestLaunchExamSession(session: ActiveTestSession, bypassPreCheck = false): void {
  state.examEnvStatus = readExamEnvironmentStatus();
  state.examOfflineHelpVisible = false;
  state.pendingSprintLaunch = null;
  if (bypassPreCheck) {
    session.focusSwitches = session.focusSwitches || 0;
    session.maxFocusWarnings = 3;
    session.wasOffline = !state.examEnvStatus.isOnline;
    session.examLocked = false;
    launchSession(session);
    return;
  }
  state.pendingExamSession = session;
  state.examInstructionsAck = true;
  state.testHistoryHubOpen = false;
  state.reviewingHistoryId = null;
  renderApp();
}

function confirmLaunchPendingExam(withLock = true): void {
  const env = readExamEnvironmentStatus();
  state.examEnvStatus = env;

  if (state.pendingSprintLaunch) {
    const sprintReq = state.pendingSprintLaunch;
    state.pendingSprintLaunch = null;
    state.examOfflineHelpVisible = false;
    if (withLock) {
      lastExamFocusViolationMs = Date.now();
      enterExamLockShield(state.examLockPinning, state.examLockDnd, state.examLockImmersive);
    } else if (examLockCurrentlyEntered) {
      exitExamLockShield();
    }
    void startWebRapidFireSprint(sprintReq.subjectId, sprintReq.chapterIds);
    return;
  }

  const session = state.pendingExamSession;
  if (!session) return;
  const usePin = withLock && state.examLockPinning;
  const useImmersive = withLock && (state.examLockImmersive || state.examLockPinning);
  const useDnd = withLock && state.examLockDnd;
  session.focusSwitches = 0;
  session.maxFocusWarnings = 3;
  session.wasOffline = !env.isOnline;
  session.examLocked = usePin || useImmersive;
  session.dndEnabled = useDnd;
  session.autoSubmittedByProctor = false;
  session.proctorNotice = '';
  state.pendingExamSession = null;
  state.examOfflineHelpVisible = false;
  lastExamFocusViolationMs = Date.now(); // short grace window during transition into fullscreen/pinning
  if (withLock && (usePin || useImmersive || useDnd)) {
    enterExamLockShield(usePin, useDnd, useImmersive);
  } else if (!withLock && examLockCurrentlyEntered) {
    exitExamLockShield();
  }
  launchSession(session);
}

function launchSession(session: ActiveTestSession): void {
  stopCbtVoiceDictation(true);
  state.activeTest = session;
  state.cbtChoiceNotice = '';
  state.cbtPaletteOpen = false;
  state.cbtSubmitConfirmOpen = false;
  state.cbtReviewFilter = 'all';
  state.cbtVoiceStatus = '';
  state.autoGradeFeedback = {};
  state.autoGradeDetails = {};
  state.webOcrPreviews = {};
  state.activeSection = session.mcqs.length > 0 ? 'A' : session.shortQuestions.length > 0 ? 'B' : 'C';
  state.cbtPaletteSec = state.activeSection;
  ensureCbtSessionMeta(session);
  state.analytics.resumableTest = session;
  persistAnalytics();
  if (!session.directFromDashboard) {
    state.tab = 'tests';
  }
  startCbtTimer();
  prewarmCbtExam();
  prewarmPrintExports();
  renderApp();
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
  const session = await buildQuestionPoolSession(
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
    undefined,
    selectedTopicIds,
    selectedSubTopicIds,
  );
  session.modeLabel = officialPattern ? 'BSEB Official Pattern' : practiceMode === 'timed' ? 'Timed Exam' : 'Practice Test';
  requestLaunchExamSession(session);
}

function getPracticeSetsCatalog(): PracticeCatalogItem[] {
  if (state.practiceSetsCatalogCache) return state.practiceSetsCatalogCache;
  const subs = getVisibleSubjects();
  const catalog: PracticeCatalogItem[] = [];

  // 1. Official BSEB Model Sets (2018-2027) — filtered by active language subject & cbt_model_papers feature
  if (isFeatureActive('cbt_model_papers')) {
    state.modelPapers
      .filter((p) => isSubjectEnabled(p.subjectId))
      .forEach((p) => {
      catalog.push({
        id: p.id,
        category: 'models',
        categoryLabel: p.year === 2027 ? '2027 Official Board Setup' : 'Official BSEB Model Set',
        subjectId: p.subjectId,
        subjectHindi: p.subjectHindi,
        year: p.year,
        title: p.title,
        patternLabel: p.patternLabel,
        totalMarks: p.totalMarks,
        durationMinutes: p.durationMinutes || 195,
        predictedTopics: p.predictedTopics || [],
        mcqCount: p.mcqCount ?? p.mcqs?.length ?? 0,
        shortCount: p.shortCount ?? p.shortQuestions?.length ?? 0,
        longCount: p.longCount ?? p.longQuestions?.length ?? 0,
        sourceType: 'model',
      });
    });
  }

  const sentupYears = [2027, 2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018];
  const ncertThemes: Array<{ key: string; hi: string; ur: string }> = [
    { key: 'line1', hi: 'NCERT Line-by-Line Master — Part I (Units 1–2)', ur: 'این سی ای آر ٹی مکمل مشق — حصہ اول (نثر و خاکہ)' },
    { key: 'line2', hi: 'NCERT Line-by-Line Master — Part II (Core Chapters)', ur: 'این سی ای آر ٹی مکمل مشق — حصہ دوم (افسانہ و انشائیہ)' },
    { key: 'exemplar', hi: 'NCERT Exemplar Conceptual & Assertion-Reason Set', ur: 'تصوراتی و ادبی تنقید ماسٹر سیٹ (Exemplar)' },
    { key: 'diagram', hi: 'Diagram, Formula & Key-Term Master Drill', ur: 'اردو قواعد، اصنافِ ادب اور شعری اصطلاحات ماسٹر سیٹ' },
    { key: 'full', hi: 'Complete Syllabus NCERT Mastery Paper', ur: 'مکمل نصاب این سی ای آر ٹی ماسٹر پیپر' },
  ];

  subs.forEach((sub) => {
    const bp = getBoardBlueprint(sub.id);
    const isUr = isUrduSubjectId(sub.id);
    const marks = bp.totalMarks;
    const chCount = sub.chapterSummaries.length;

    // 1b. 2027 Expected Full-Length Board Set (Exact 70/100 Marks Blueprint)
    catalog.push({
      id: `expected-2027-${sub.id}`,
      category: 'models',
      categoryLabel: '2027 High-Probability Board Set',
      subjectId: sub.id,
      subjectHindi: sub.nameHindi,
      year: 2027,
      title: isUr
        ? `بہار بورڈ 2027 متوقع گیس ماڈل پیپر — ${sub.nameHindi}`
        : `AbhyasOS High-Probability Expected Set — ${sub.nameHindi} (${sub.nameEnglish})`,
      patternLabel: isUr
        ? `مکمل ${marks} نمبر (۳ گھنٹے ۱۵ منٹ): ${bp.mcqTotal} معروضی (${bp.mcqCap} حل) · ${bp.shortTotal} مختصر (${bp.shortCap} حل) · ${bp.longTotal} طویل (${bp.longCap} حل)`
        : `Exact ${marks} Marks · 3h 15m (195m): ${bp.mcqTotal} MCQs (Attempt ${bp.mcqCap}) · ${bp.shortTotal} Short (${bp.shortCap}) · ${bp.longTotal} Long (${bp.longCap})`,
      totalMarks: marks,
      durationMinutes: 195,
      predictedTopics: sub.chapterSummaries.slice(0, 4).map((c) => c.titleHindi),
      mcqCount: bp.mcqTotal,
      shortCount: bp.shortTotal,
      longCount: bp.longTotal,
      sourceType: 'generated',
      difficulty: 'vvi',
      officialPattern: true,
      seed: hashStr(`expected-2027-${sub.id}`),
    });

    // 2. BSEB Sent-Up Exam & Compartment Papers (2018-2027) — Exact 70/100M full-length blueprint
    sentupYears.forEach((yr, idx) => {
      const isComp = yr !== 2027 && idx % 2 === 1;
      const kindLabel = yr === 2027 ? '2027 Sent-Up Setup Paper' : isComp ? 'Compartment Paper' : 'Sent-Up Exam Paper';
      const title = isUr
        ? `بہار بورڈ ${isComp ? 'کمپارٹمنٹل' : 'سینٹ اپ'} امتحان ${yr} — ${sub.nameHindi}`
        : `BSEB ${kindLabel} ${yr} — ${sub.nameHindi} (${sub.nameEnglish})`;
      const startIdx = idx % Math.max(1, chCount - 2);
      catalog.push({
        id: `sentup-${sub.id}-${yr}`,
        category: 'sentup',
        categoryLabel: `BSEB ${kindLabel}`,
        subjectId: sub.id,
        subjectHindi: sub.nameHindi,
        year: yr,
        title,
        patternLabel: isUr
          ? `مکمل ${marks} نمبر (${bp.mcqTotal} معروضی میں سے ${bp.mcqCap}، ${bp.shortTotal} مختصر میں سے ${bp.shortCap}، ${bp.longTotal} طویل میں سے ${bp.longCap})`
          : `Exact ${marks}M · 195m: ${bp.mcqTotal} MCQs (${bp.mcqCap}) · ${bp.shortTotal} 2M (${bp.shortCap}) · ${bp.longTotal} 5M (${bp.longCap})`,
        totalMarks: marks,
        durationMinutes: 195,
        predictedTopics: sub.chapterSummaries.slice(startIdx, startIdx + 3).map((c) => c.titleHindi),
        mcqCount: bp.mcqTotal,
        shortCount: bp.shortTotal,
        longCount: bp.longTotal,
        sourceType: 'generated',
        difficulty: 'board',
        officialPattern: true,
        seed: hashStr(`sentup-${sub.id}-${yr}`),
      });
    });

    // 3. NCERT Exemplar & Line-by-Line Master Sets (5 per subject)
    ncertThemes.forEach((th, idx) => {
      const half = Math.max(1, Math.ceil(chCount / 2));
      let chSlice: number[] = [];
      if (idx === 0) chSlice = sub.chapterSummaries.slice(0, half).map((c) => c.id);
      else if (idx === 1) chSlice = sub.chapterSummaries.slice(half).map((c) => c.id);
      catalog.push({
        id: `ncert-${sub.id}-${th.key}`,
        category: 'ncert',
        categoryLabel: 'NCERT Exemplar & Master',
        subjectId: sub.id,
        subjectHindi: sub.nameHindi,
        year: 2026,
        title: isUr ? `${th.ur} — ${sub.nameHindi}` : `${th.hi} — ${sub.nameHindi}`,
        patternLabel: isUr
          ? 'تصوراتی اور نصابی معروضی + مختصر سوالات · ۴۵ منٹ'
          : 'Conceptual, Diagram & Assertion-Reason Practice · 45 Min',
        totalMarks: 40,
        durationMinutes: 45,
        predictedTopics: sub.chapterSummaries.slice(0, 3).map((c) => c.titleHindi),
        mcqCount: 25,
        shortCount: 5,
        longCount: 1,
        sourceType: 'generated',
        difficulty: 'ncert',
        chapterIds: chSlice,
        officialPattern: false,
        seed: hashStr(`ncert-${sub.id}-${th.key}`),
      });
    });

    // 4. Board VVI Guess & 15-Minute Rapid Drill Sets (Set 1 to Set 10 per subject)
    for (let n = 1; n <= 10; n++) {
      const isRapid = n >= 6;
      const title = isRapid
        ? isUr
          ? `۱۵ منٹ تیز رفتار مشق (Rapid Drill) — سیٹ ${n} · ${sub.nameHindi}`
          : `15-Minute Rapid Drill — Set ${n} (${sub.nameHindi})`
        : isUr
          ? `بورڈ VVI گیس پیپر — سیٹ ${n} · ${sub.nameHindi}`
          : `Board VVI Guess Paper — Set ${n} (${sub.nameHindi})`;
      catalog.push({
        id: `vvi-${sub.id}-set${n}`,
        category: 'vvi',
        categoryLabel: isRapid ? '15-Min Rapid Drill' : 'Board VVI Guess Set',
        subjectId: sub.id,
        subjectHindi: sub.nameHindi,
        year: 2026,
        title,
        patternLabel: isRapid
          ? isUr
            ? '۲۰ اہم ترین معروضی سوالات · ۱۵ منٹ اسپیڈ ڈرل'
            : '20 High-Yield MCQs · 15-Min Speed Drill'
          : isUr
            ? 'اہم ترین بورڈ گیس پیپر: ۳۵ معروضی + ۸ مختصر + ۳ طویل'
            : 'High-Probability Board Guess: 35 MCQs · 8 Short (2M) · 3 Long (5M)',
        totalMarks: isRapid ? 20 : 66,
        durationMinutes: isRapid ? 15 : 90,
        predictedTopics: [],
        mcqCount: isRapid ? 20 : 35,
        shortCount: isRapid ? 0 : 8,
        longCount: isRapid ? 0 : 3,
        sourceType: 'generated',
        difficulty: 'vvi',
        officialPattern: false,
        seed: hashStr(`vvi-${sub.id}-set${n}`),
      });
    }
  });

  state.practiceSetsCatalogCache = catalog;
  return catalog;
}

async function buildSessionFromCatalogItem(
  item: PracticeCatalogItem,
  modeOverride?: PracticeMode,
): Promise<ActiveTestSession> {
  const mode = modeOverride || state.launchPracticeMode || 'timed';
  if (item.sourceType === 'model') {
    const p = await ensureModelPaperLoaded(item.subjectId, item.id);
    const mcqs = p.mcqs || [];
    const shortQuestions = p.shortQuestions || [];
    const longQuestions = p.longQuestions || [];
    return {
      id: `${p.id}-${Date.now()}`,
      subjectId: p.subjectId,
      subjectHindi: p.subjectHindi,
      title: p.title,
      durationMinutes: p.durationMinutes || 195,
      remainingSec: (p.durationMinutes || 195) * 60,
      practiceMode: mode,
      mcqChoiceCap: p.mcqChoiceCap || Math.max(1, Math.floor(mcqs.length / 2)),
      shortChoiceCap: p.shortChoiceCap || Math.max(1, Math.floor(shortQuestions.length / 2)),
      longChoiceCap: p.longChoiceCap || Math.max(1, Math.floor(longQuestions.length / 2)),
      mcqs,
      shortQuestions,
      longQuestions,
      mcqAnswers: {},
      shortDrafts: {},
      shortScores: {},
      shortRevealed: {},
      longDrafts: {},
      longScores: {},
      longRevealed: {},
      submitted: false,
      resultSummary: null,
    };
  }
  return buildQuestionPoolSession(
    item.subjectId,
    item.chapterIds || [],
    item.mcqCount,
    item.shortCount,
    item.longCount,
    item.durationMinutes,
    !!item.officialPattern,
    item.difficulty || 'board',
    mode,
    item.title,
    item.seed,
  );
}

async function startModelPaper(paperId: string): Promise<void> {
  if (!isFeatureActive('cbt_model_papers')) return;
  await ensureModelPapersLoaded();
  const catalog = getPracticeSetsCatalog();
  const item = catalog.find((x) => x.id === paperId) || catalog[0];
  if (!item) return;
  const session = await buildSessionFromCatalogItem(item);
  session.modeLabel = item.categoryLabel || 'BSEB Model Paper';
  requestLaunchExamSession(session);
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
  const q = kind === 'short' ? t.shortQuestions[idx] : t.longQuestions[idx];
  if (!q) return null;
  const maxMarks = kind === 'short' ? 2 : 5;
  const cbId = `${kind}_${idx}`;
  const draft = ((kind === 'short' ? t.shortDrafts[idx] : t.longDrafts[idx]) || '').trim();
  const hasPhoto = Boolean(state.webOcrPreviews[cbId]);
  const pts = resolveSubjPoints(q, useEnSubj);
  const qText = resolveSubjQuestion(q, useEnSubj);
  const graded: SubjectiveRubricResult = draft.length > 0
    ? autoGradeSubjectiveAnswer(draft, pts, maxMarks, qText)
    : {
        score: hasPhoto ? 0.5 : 0,
        maxMarks,
        percentage: hasPhoto ? Math.round((0.5 / maxMarks) * 100) : 0,
        matchedPoints: 0,
        totalPoints: pts.length,
        matchedPointsList: [],
        missedPoints: pts.slice(0, 4),
        feedback: hasPhoto
          ? ui(
              'Handwritten photo attached without extracted text — compare with official NCERT points below.',
              'हस्तलिखित फ़ोटो संलग्न है (बिना OCR टेक्स्ट) — नीचे आधिकारिक NCERT बिंदुओं से मिलान करें।',
            )
          : ui('Not attempted.', 'उत्तर नहीं लिखा गया।'),
        breakdown: { concepts: false, definitions: false, equationsUnits: false, diagramsExamples: false },
      };
  const cid = q.chapterId || 1;
  const subTopic = resolveQuestionSubTopic(t.subjectId, cid, `${q.question} ${q.questionEn || ''}`, useEnSubj);

  const engineLabel = 'Offline NCERT Rubric';

  const scoresMap = kind === 'short' ? t.shortScores : t.longScores;
  const revealedMap = kind === 'short' ? t.shortRevealed : t.longRevealed;
  const cap = kind === 'short' ? t.shortChoiceCap : t.longChoiceCap;
  const shouldAssignScore = !respectManualScore || scoresMap[idx] === undefined;
  if (shouldAssignScore && (draft.length > 0 || hasPhoto)) {
    if (t.submitted || scoresMap[idx] !== undefined || Object.keys(scoresMap).length < cap) {
      scoresMap[idx] = Math.round(graded.score * 2) / 2;
    }
  }
  revealedMap[idx] = true;

  const effectiveScore = Math.round((typeof scoresMap[idx] === 'number' ? scoresMap[idx] : graded.score) * 2) / 2;
  const effectivePct = Math.round((effectiveScore / maxMarks) * 100);
  const weakTagged = (draft.length > 0 || hasPhoto) && effectivePct < 60;

  state.autoGradeDetails[cbId] = {
    ...graded,
    score: effectiveScore,
    percentage: effectivePct,
    engine: engineLabel,
    subTopicLabel: subTopic.subTopicLabel,
    weakTagged,
  };
  state.autoGradeFeedback[cbId] = `[${engineLabel}] ${formatHalfMark(effectiveScore)}/${maxMarks} (${effectivePct}%) · ${graded.feedback}`;

  if (autoRouteWeak && (draft.length > 0 || hasPhoto)) {
    const subjMistakeId = `subj_${kind}_${t.subjectId}_${cid}_${hashStr(q.question.slice(0, 80))}`;
    if (effectivePct < 60) {
      recordTopicAttempt(t.subjectId, cid, subTopic.subTopicLabel, false, {
        ...subTopic,
        lastSource: kind,
      });
      recordSubjectiveMistake(t.subjectId, cid, q, kind, { ...graded, score: effectiveScore, percentage: effectivePct }, subTopic);
    } else {
      recordTopicAttempt(t.subjectId, cid, subTopic.subTopicLabel, true, {
        ...subTopic,
        lastSource: kind,
      });
      clearQuickRevMistake(subjMistakeId);
    }
  }

  return { graded: { ...graded, score: effectiveScore, percentage: effectivePct }, subTopic, weakTagged };
}

function recalculateSubmittedSummary(t: ActiveTestSession): void {
  if (!t.submitted || !t.resultSummary) return;
  const shortEval = evaluateBsebChoiceRule(t.shortScores, t.shortChoiceCap);
  let shortEarned = 0;
  shortEval.countedSet.forEach((i) => {
    shortEarned += Number(t.shortScores[i] || 0);
  });
  shortEarned = Math.round(shortEarned * 2) / 2;

  const longEval = evaluateBsebChoiceRule(t.longScores, t.longChoiceCap);
  let longEarned = 0;
  longEval.countedSet.forEach((i) => {
    longEarned += Number(t.longScores[i] || 0);
  });
  longEarned = Math.round(longEarned * 2) / 2;

  const totalEarned = Math.round((t.resultSummary.mcqEarned + shortEarned + longEarned) * 2) / 2;
  const totalMax = Math.max(1, t.resultSummary.totalMax);
  t.resultSummary.shortEarned = shortEarned;
  t.resultSummary.longEarned = longEarned;
  t.resultSummary.totalEarned = totalEarned;
  t.resultSummary.percentage = Math.round((totalEarned / totalMax) * 100);
  const attemptedMax = (t.resultSummary.mcqAttempted || 0) + shortEval.countedSet.size * 2 + longEval.countedSet.size * 5;
  t.resultSummary.accuracyPct = attemptedMax > 0 ? Math.min(100, Math.round((totalEarned / attemptedMax) * 100)) : 0;
}

function renderAutoGradeCardHtml(cbId: string): string {
  const det = state.autoGradeDetails[cbId];
  if (!det) {
    const fb = state.autoGradeFeedback[cbId];
    return fb ? `<div class="auto-grade-feedback" style="direction:ltr;">✨ ${esc(fb)}</div>` : '';
  }
  const pct = det.percentage;
  const scoreTone = pct >= 80 ? 'var(--ok)' : pct >= 60 ? 'var(--brand-dark)' : 'var(--danger)';
  const dims = det.breakdown;
  return `
    <div class="rubric-eval-card" style="direction:ltr;">
      <div class="rubric-eval-head">
        <span style="font-weight:900;color:${scoreTone};">✨ ${ui('AI Score', 'मूल्यांकन अंक')}: ${formatHalfMark(det.score)}/${det.maxMarks} (${pct}%)</span>
        <span class="rubric-engine-tag">${esc(det.engine)}</span>
        ${det.weakTagged ? `<span class="rubric-weak-tag">⚠ ${ui('Weak Topic (<60%) · Added to Mistake Book', 'कमज़ोर टॉपिक (<60%) · मिस्टेक बुक में जुड़ा')}</span>` : ''}
      </div>
      <div class="rubric-eval-sub">${esc(det.feedback)}${det.subTopicLabel ? ` · 🎯 ${esc(det.subTopicLabel)}` : ''}</div>
      <div class="rubric-dim-row">
        <span class="rubric-dim-chip ${dims.concepts ? 'hit' : ''}">${dims.concepts ? '✓' : '○'} ${ui('Key Concepts', 'मुख्य अवधारणा')}</span>
        <span class="rubric-dim-chip ${dims.definitions ? 'hit' : ''}">${dims.definitions ? '✓' : '○'} ${ui('Definitions', 'परिभाषा')}</span>
        <span class="rubric-dim-chip ${dims.equationsUnits ? 'hit' : ''}">${dims.equationsUnits ? '✓' : '○'} ${ui('Equations/Units', 'सूत्र/मात्रक')}</span>
        <span class="rubric-dim-chip ${dims.diagramsExamples ? 'hit' : ''}">${dims.diagramsExamples ? '✓' : '○'} ${ui('Diagrams/Examples', 'आरेख/उदाहरण')}</span>
      </div>
      ${
        det.missedPoints.length > 0
          ? `<div class="rubric-missed-box">
               <div class="rubric-missed-title">✗ ${ui('Missed NCERT Marking Points:', 'छूटे हुए NCERT अंकन बिंदु:')}</div>
               <ul>${det.missedPoints.slice(0, 4).map((mp) => `<li>${escMath(mp)}</li>`).join('')}</ul>
             </div>`
          : `<div style="font-size:11.4px;font-weight:700;color:var(--ok);margin-top:4px;">✓ ${ui('All key NCERT marking points covered!', 'सभी प्रमुख NCERT अंकन बिंदु शामिल हैं!')}</div>`
      }
    </div>
  `;
}

function triggerWebImageOcrFallback(cbId: string): void {
  if (!isFeatureActive('ocr_tools')) return;
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.setAttribute('capture', 'environment');
  input.style.display = 'none';
  document.body.appendChild(input);

  const cleanup = () => {
    try {
      input.remove();
    } catch {
      // ignore
    }
  };

  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    cleanup();
    if (!file) return;

    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });

    if (dataUrl) {
      state.webOcrPreviews[cbId] = dataUrl;
    }

    let extracted = '';
    try {
      const winAny = window as unknown as {
        TextDetector?: new () => { detect: (_img: ImageBitmap) => Promise<Array<{ rawValue?: string }>> };
      };
      if (typeof winAny.TextDetector === 'function' && typeof createImageBitmap === 'function') {
        const bitmap = await createImageBitmap(file);
        const detector = new winAny.TextDetector();
        const blocks = await detector.detect(bitmap);
        extracted = blocks
          .map((b) => String(b.rawValue || '').trim())
          .filter(Boolean)
          .join('\n')
          .trim();
        bitmap.close?.();
      }
    } catch {
      extracted = '';
    }

    const t = state.activeTest;
    if (t && (cbId.startsWith('short_') || cbId.startsWith('long_'))) {
      const kind: 'short' | 'long' = cbId.startsWith('short_') ? 'short' : 'long';
      const idx = Number(cbId.slice(kind === 'short' ? 6 : 5));
      if (extracted) {
        if (kind === 'short') {
          t.shortDrafts[idx] = t.shortDrafts[idx] ? `${t.shortDrafts[idx]}\n${extracted}` : extracted;
        } else {
          t.longDrafts[idx] = t.longDrafts[idx] ? `${t.longDrafts[idx]}\n${extracted}` : extracted;
        }
      }
      // During active unsubmitted exam: NEVER grade or reveal rubric — save photo + text cleanly!
      if (t.submitted && extracted) {
        const useEnSubj = getEffectiveCbtLang(t.subjectId) === 'en';
        evaluateSingleSubjectiveQuestion(t, kind, idx, useEnSubj, false, false);
        recalculateSubmittedSummary(t);
      } else {
        state.cbtVoiceStatus = extracted
          ? ui('✓ Photo attached & handwritten text scanned!', '✓ फ़ोटो संलग्न और टेक्स्ट स्कैन हो गया!')
          : ui('✓ Handwritten answer photo attached (evaluated after exam submission).', '✓ हस्तलिखित उत्तर फ़ोटो संलग्न हो गई (सबमिट पर मूल्यांकन होगा)।');
      }
      state.analytics.resumableTest = t;
      persistAnalytics();
      renderApp();
    }
  });

  input.click();
}

function submitActiveTest(): void {
  const t = state.activeTest;
  if (!t || t.submitted) return;
  stopCbtTimer();
  stopCbtVoiceDictation(true);
  ensureCbtSessionMeta(t);
  state.cbtPaletteOpen = false;
  state.cbtSubmitConfirmOpen = false;
  state.omrDrawerOpen = false;
  state.cbtChoiceNotice = '';
  state.cbtReviewFilter = 'all';
  t.submitted = true;

  const useEnSubj = getEffectiveCbtLang(t.subjectId) === 'en';
  const mcqEval = evaluateBsebChoiceRule(t.mcqAnswers, t.mcqChoiceCap);
  let mcqCorrect = 0;
  let mcqWrong = 0;
  let mistakesAddedCount = 0;
  const chDelta: Record<
    string,
    { subjectId: string; subjectHindi: string; chapterId: number; chapterTitle: string; correct: number; total: number }
  > = {};
  const weakSubTopics: NonNullable<TestResultSummary['weakSubTopics']> = [];
  const seenWeakKeys = new Set<string>();

  const pushWeakSubTopic = (
    cid: number,
    subTopic: ReturnType<typeof resolveQuestionSubTopic>,
    source: 'mcq' | 'short' | 'long',
    scoreText: string,
  ) => {
    const wk = `${cid}::${subTopic.subTopicCode}::${source}`;
    if (seenWeakKeys.has(wk)) return;
    seenWeakKeys.add(wk);
    weakSubTopics.push({
      subjectId: t.subjectId,
      chapterId: cid,
      unitLabel: subTopic.unitLabel,
      subTopicCode: subTopic.subTopicCode,
      subTopicLabel: subTopic.subTopicLabel,
      source,
      scoreText,
    });
  };

  const boardAttempts: AttemptRecord[] = [];
  t.mcqs.forEach((m, idx) => {
    const picked = t.mcqAnswers[idx];
    if (picked !== undefined) {
      const ok = picked === m.correctIndex;
      const isCountedByOmr = mcqEval.countedSet.has(idx);
      if (isCountedByOmr) {
        if (ok) mcqCorrect++;
        else mcqWrong++;
      }
      const cid = m.chapterId || 1;
      const subTopic = resolveQuestionSubTopic(
        t.subjectId,
        cid,
        `${m.question} ${m.questionEn || ''}`,
        useEnSubj,
      );
      recordTopicAttempt(t.subjectId, cid, subTopic.subTopicLabel, ok, {
        ...subTopic,
        lastSource: 'mcq',
      });
      if (isCountedByOmr) {
        boardAttempts.push({
          id: `board-${Date.now()}-${idx}`,
          ts: Date.now(),
          scope: 'board',
          source: 'boardtest',
          subject: t.subjectHindi || t.subjectId,
          subjectId: t.subjectId,
          chapterId: cid,
          chapterTitle: m.chapterTitle || subTopic.chapterTitle || `Chapter ${cid}`,
          correct: ok,
          attempted: true,
          topic: subTopic.subTopicCode || subTopic.subTopicLabel || '',
        });
      }
      if (!ok) {
        recordQuickRevMistake(t.subjectId, cid, m, subTopic);
        mistakesAddedCount++;
        pushWeakSubTopic(cid, subTopic, 'mcq', '0/1 MCQ');
      } else {
        clearQuickRevMistake(`${t.subjectId}_${cid}_${hashStr(m.question.slice(0, 80))}`);
      }
      const key = `${t.subjectId}_${cid}`;
      if (!chDelta[key]) {
        chDelta[key] = {
          subjectId: t.subjectId,
          subjectHindi: t.subjectHindi,
          chapterId: cid,
          chapterTitle: m.chapterTitle || subTopic.chapterTitle || `Chapter ${cid}`,
          correct: 0,
          total: 0,
        };
      }
      chDelta[key].total += 1;
      if (ok) chDelta[key].correct += 1;
    }
  });

  recordAttempts(boardAttempts);

  // Automatically evaluate all written/scanned/dictated 2-Mark subjective answers (post-submit)
  let shortAttemptedCount = 0;
  t.shortQuestions.forEach((s, idx) => {
    const draft = (t.shortDrafts[idx] || '').trim();
    const hasPhoto = Boolean(state.webOcrPreviews[`short_${idx}`]);
    if (draft.length > 0 || hasPhoto) {
      shortAttemptedCount++;
      const res = evaluateSingleSubjectiveQuestion(t, 'short', idx, useEnSubj, true, false);
      if (res) {
        const cid = s.chapterId || 1;
        const key = `${t.subjectId}_${cid}`;
        if (!chDelta[key]) {
          chDelta[key] = {
            subjectId: t.subjectId,
            subjectHindi: t.subjectHindi,
            chapterId: cid,
            chapterTitle: s.chapterTitle || res.subTopic.chapterTitle || `Chapter ${cid}`,
            correct: 0,
            total: 0,
          };
        }
        chDelta[key].total += 1;
        if (res.graded.percentage >= 60) {
          chDelta[key].correct += 1;
        } else {
          mistakesAddedCount++;
          pushWeakSubTopic(cid, res.subTopic, 'short', `${formatHalfMark(res.graded.score)}/2 (${res.graded.percentage}%)`);
        }
      }
    }
  });
  const shortEval = evaluateBsebChoiceRule(t.shortScores, t.shortChoiceCap);
  let shortEarned = 0;
  shortEval.countedSet.forEach((idx) => {
    shortEarned += Number(t.shortScores[idx] || 0);
  });
  shortEarned = Math.round(shortEarned * 2) / 2;

  // Automatically evaluate all written/scanned/dictated 5-Mark subjective answers (post-submit)
  let longAttemptedCount = 0;
  t.longQuestions.forEach((l, idx) => {
    const draft = (t.longDrafts[idx] || '').trim();
    const hasPhoto = Boolean(state.webOcrPreviews[`long_${idx}`]);
    if (draft.length > 0 || hasPhoto) {
      longAttemptedCount++;
      const res = evaluateSingleSubjectiveQuestion(t, 'long', idx, useEnSubj, true, false);
      if (res) {
        const cid = l.chapterId || 1;
        const key = `${t.subjectId}_${cid}`;
        if (!chDelta[key]) {
          chDelta[key] = {
            subjectId: t.subjectId,
            subjectHindi: t.subjectHindi,
            chapterId: cid,
            chapterTitle: l.chapterTitle || res.subTopic.chapterTitle || `Chapter ${cid}`,
            correct: 0,
            total: 0,
          };
        }
        chDelta[key].total += 1;
        if (res.graded.percentage >= 60) {
          chDelta[key].correct += 1;
        } else {
          mistakesAddedCount++;
          pushWeakSubTopic(cid, res.subTopic, 'long', `${formatHalfMark(res.graded.score)}/5 (${res.graded.percentage}%)`);
        }
      }
    }
  });
  const longEval = evaluateBsebChoiceRule(t.longScores, t.longChoiceCap);
  let longEarned = 0;
  longEval.countedSet.forEach((idx) => {
    longEarned += Number(t.longScores[idx] || 0);
  });
  longEarned = Math.round(longEarned * 2) / 2;

  recordTodayStudyActivity();
  const todayKey = getLocalDateKey();
  if (!state.quickRev.dailyProgress || state.quickRev.dailyProgress.date !== todayKey) {
    state.quickRev.dailyProgress = { date: todayKey, chaptersDone: [], cardsReviewed: 0, testsDone: 0 };
  }
  state.quickRev.dailyProgress.testsDone += 1;
  saveQuickRevState(state.quickRev);

  const mcqMax = Math.min(t.mcqChoiceCap, t.mcqs.length);
  const shortMax = Math.min(t.shortChoiceCap, t.shortQuestions.length) * 2;
  const longMax = Math.min(t.longChoiceCap, t.longQuestions.length) * 5;
  const totalEarned = Math.round((mcqCorrect + shortEarned + longEarned) * 2) / 2;
  const totalMax = Math.max(1, mcqMax + shortMax + longMax);
  const pct = Math.round((totalEarned / totalMax) * 100);

  const attemptedMaxMarks =
    mcqEval.countedCount +
    shortEval.countedCount * 2 +
    longEval.countedCount * 5;
  const accuracyPct = attemptedMaxMarks > 0 ? Math.round((totalEarned / attemptedMaxMarks) * 100) : 0;

  const sectionTimeSec = {
    A: t.sectionTimeSec?.A || 0,
    B: t.sectionTimeSec?.B || 0,
    C: t.sectionTimeSec?.C || 0,
  };
  const totalTimeSec = t.elapsedSec || sectionTimeSec.A + sectionTimeSec.B + sectionTimeSec.C;

  const focusSwitches = t.focusSwitches || 0;
  const integrityVerified = focusSwitches === 0 && !t.autoSubmittedByProctor;
  const subjEarnedCombined = Math.round((shortEarned + longEarned) * 2) / 2;
  const subjMaxCombined = shortMax + longMax;
  const totalQuestionsCount = t.mcqs.length + t.shortQuestions.length + t.longQuestions.length;
  let subjStrongCount = 0;
  let subjWeakCount = 0;
  shortEval.countedSet.forEach((idx) => {
    if (Number(t.shortScores[idx] || 0) >= 1.2) subjStrongCount += 1;
    else subjWeakCount += 1;
  });
  longEval.countedSet.forEach((idx) => {
    if (Number(t.longScores[idx] || 0) >= 3) subjStrongCount += 1;
    else subjWeakCount += 1;
  });
  const totalCorrectItems = mcqCorrect + subjStrongCount;
  const totalWrongItems = mcqWrong + subjWeakCount;
  const totalAttemptedItems = mcqEval.countedCount + shortEval.countedCount + longEval.countedCount;
  const totalUnattemptedItems = Math.max(0, totalQuestionsCount - (mcqEval.attemptedCount + shortAttemptedCount + longAttemptedCount));

  t.resultSummary = {
    mcqEarned: mcqCorrect,
    mcqMax,
    mcqAttempted: mcqEval.attemptedCount,
    mcqCorrectCount: mcqCorrect,
    mcqWrongCount: mcqWrong,
    mcqUnattemptedCount: Math.max(0, t.mcqs.length - mcqEval.attemptedCount),
    mcqIgnoredExtra: mcqEval.excessCount,
    shortEarned,
    shortMax,
    shortAttemptedCount,
    shortIgnoredExtra: shortEval.excessCount,
    longEarned,
    longMax,
    longAttemptedCount,
    longIgnoredExtra: longEval.excessCount,
    totalEarned,
    totalMax,
    percentage: pct,
    accuracyPct,
    totalTimeSec,
    sectionTimeSec,
    chapterBreakdown: Object.values(chDelta),
    weakSubTopics,
    mistakesAddedCount,
    focusSwitches,
    integrityVerified,
    examLocked: Boolean(t.examLocked),
    wasOffline: Boolean(t.wasOffline),
    autoSubmittedByProctor: Boolean(t.autoSubmittedByProctor),
  };

  const today = new Date().toISOString().slice(0, 10);
  if (state.analytics.lastPracticeDate !== today) {
    state.analytics.streakDays += 1;
    state.analytics.lastPracticeDate = today;
  }

  const weakChaptersForHistory = Object.values(chDelta)
    .map((cb) => ({
      subjectId: cb.subjectId,
      chapterId: cb.chapterId,
      chapterTitle: cb.chapterTitle,
      pct: Math.round((cb.correct / Math.max(1, cb.total)) * 100),
    }))
    .filter((cb) => cb.pct < 75)
    .sort((a, b) => a.pct - b.pct);

  const resolvedLiveEventId = t.eventId || state.activeLiveEventId || '';
  const resolvedModeTag = t.modeTag || (resolvedLiveEventId ? 'mega' : 'practice');
  const resolvedIsLiveTest = Boolean(
    resolvedModeTag === 'mega' || resolvedLiveEventId || /\blive\b/i.test(t.title || '') || /\blive\b/i.test(t.modeLabel || ''),
  );

  const historyEntry: TestHistoryEntry = {
    id: `${t.id}-${Date.now()}`,
    title: t.title,
    subjectId: t.subjectId,
    subjectHindi: t.subjectHindi,
    modeLabel: resolvedIsLiveTest ? ui('Live Test', 'लाइव टेस्ट') : t.modeLabel || (t.durationMinutes > 0 ? 'Timed CBT Exam' : 'Practice Test'),
    practiceMode: t.practiceMode || 'timed',
    eventId: resolvedLiveEventId || undefined,
    modeTag: resolvedModeTag,
    isLiveTest: resolvedIsLiveTest,
    mcqEarned: mcqCorrect,
    mcqMax,
    shortEarned,
    shortMax,
    longEarned,
    longMax,
    subjEarned: subjEarnedCombined,
    subjMax: subjMaxCombined,
    totalEarned,
    totalMax,
    percentage: pct,
    accuracyPct,
    questionsAttempted: totalAttemptedItems,
    choiceCapTotal: (t.mcqChoiceCap || mcqMax) + (t.shortChoiceCap || Math.round(shortMax / 2)) + (t.longChoiceCap || Math.round(longMax / 5)),
    correctCount: totalCorrectItems,
    wrongCount: totalWrongItems,
    unattemptedCount: totalUnattemptedItems,
    totalQuestions: totalQuestionsCount,
    durationSec: totalTimeSec,
    sectionTimeSec,
    date: today,
    timestampIso: new Date().toISOString(),
    focusSwitches,
    integrityVerified,
    examLocked: Boolean(t.examLocked),
    wasOffline: Boolean(t.wasOffline),
    autoSubmittedByProctor: Boolean(t.autoSubmittedByProctor),
    weakChapters: weakChaptersForHistory,
    reviewSnapshot: {
      mcqs: t.mcqs,
      shortQuestions: t.shortQuestions,
      longQuestions: t.longQuestions,
      mcqAnswers: { ...t.mcqAnswers },
      shortDrafts: { ...t.shortDrafts },
      longDrafts: { ...t.longDrafts },
      shortScores: { ...t.shortScores },
      longScores: { ...t.longScores },
      mcqChoiceCap: t.mcqChoiceCap,
      shortChoiceCap: t.shortChoiceCap,
      longChoiceCap: t.longChoiceCap,
      autoGradeDetails: { ...state.autoGradeDetails },
    },
  };

  if (resolvedIsLiveTest) {
    recordSystemLiveEventArchive({
      eventId: resolvedLiveEventId || historyEntry.id,
      title: t.title,
      subjectId: t.subjectId,
      durationMinutes: t.durationMinutes || Math.max(1, Math.round(totalTimeSec / 60)),
      startedAtIso: historyEntry.timestampIso,
    });
  }

  state.analytics.history.unshift(historyEntry);
  state.analytics.history = state.analytics.history.slice(0, 80);

  const prevSub = state.analytics.subjectStats[t.subjectId] || { attempts: 0, avgPct: 0 };
  const nextAttempts = prevSub.attempts + 1;
  state.analytics.subjectStats[t.subjectId] = {
    attempts: nextAttempts,
    avgPct: (prevSub.avgPct * prevSub.attempts + pct) / nextAttempts,
  };

  Object.entries(chDelta).forEach(([k, d]) => {
    const prev = state.analytics.chapterStats[k] || { ...d, correct: 0, total: 0 };
    prev.correct += d.correct;
    prev.total += d.total;
    state.analytics.chapterStats[k] = prev;
  });

  const idInfo = getStudentIdentity(state.settings.studentName || 'Student');
  submitLeaderboardScore({
    studentName: idInfo.studentName,
    district: idInfo.district,
    subjectId: t.subjectId,
    eventId: t.eventId || state.activeLiveEventId || undefined,
    modeTag: t.modeTag || (t.eventId || state.activeLiveEventId ? 'mega' : 'practice'),
    score: totalEarned,
    maxMarks: totalMax,
    accuracyPct: Math.max(0, Math.min(100, accuracyPct)),
    durationSec: Number(t.elapsedSec || 0),
  });
  void syncMyStudyXpWeb(true);
  state.activeLiveEventId = '';
  state.analytics.resumableTest = null;
  exitExamLockShield();
  persistAnalytics();
  triggerCompletionPop(
    t.autoSubmittedByProctor
      ? ui(`Exam Auto-Submitted · ${pct}%`, `परीक्षा स्वतः सबमिट · ${pct}%`)
      : ui(`Exam Evaluated · ${pct}%`, `परीक्षा मूल्यांकन पूर्ण · ${pct}%`),
  );
  renderApp();
  document.getElementById('mainViewport')?.scrollTo(0, 0);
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

/** Top-bar sheets governed by the single-active-modal manager. */
type TopBarSheetId = 'daily-goal' | 'streak' | 'xp' | 'leaderboard' | 'account' | 'profile' | 'admin';

/** Close every top-bar sheet / cloud modal so modals can never stack. */
let lastFocusedBeforeOverlay: HTMLElement | null = null;
let wasOverlayOpen = false;
let globalOverlayKeyAndClickBound = false;

function hideViewAsMenu(): boolean {
  const menu = document.getElementById('viewAsPillMenu');
  const pillBtn = document.getElementById('btnViewAsPill');
  if (!menu || menu.hidden) return false;
  menu.hidden = true;
  pillBtn?.setAttribute('aria-expanded', 'false');
  return true;
}

/** Close every active modal, drawer, bottom sheet, and expanded overlay. */
function closeAllOverlays(): void {
  state.streakModalOpen = false;
  state.xpBreakdownModalOpen = false;
  state.targetModalOpen = false;
  state.targetWizardOpen = false;
  state.onboardingOpen = false;
  state.leaderboardModalOpen = false;
  state.profileModalOpen = false;
  state.settingsModalOpen = false;
  state.navDrawerOpen = false;
  state.noticesDrawerOpen = false;
  state.printModalOpen = false;
  state.shareApkModalOpen = false;
  state.unifiedUpdateModalOpen = false;
  state.chapterPickerOpen = false;
  state.sheetPicker = null;
  state.notesToolsDrawerOpen = false;
  state.livePopupOpen = false;
  state.liveTestSyllabusModalOpen = false;
  state.crashModalOpen = false;
  state.bookmarksDrawerOpen = false;
  state.snapFlashcardModalOpen = false;
  state.formulaSheetModalOpen = false;
  state.chapterFlashcardsOpen = false;
  state.chapterQuizModalOpen = false;
  state.testHistoryHubOpen = false;
  state.inAppPdfViewer = null;
  state.pendingExamSession = null;
  state.pendingSprintLaunch = null;
  state.topicRecallGate = null;
  state.fb.adminModalOpen = false;
  state.fb.topperModalOpen = false;
  state.fb.mentorModalOpen = false;
  state.fb.inspectorOpen = false;
  hideViewAsMenu();
  // Clear lazy-chunk load errors so reopening a modal retries its import.
  settingsModalsModuleError = false;
  studentProfileModalsModuleError = false;
}

function closeAllTopBarSheets(): void {
  closeAllOverlays();
}

/** Enforce single-active-overlay behavior by closing other overlays before opening a new one. */
function openExclusiveOverlay(applyOpen: () => void, shouldRender = true): void {
  closeAllOverlays();
  applyOpen();
  if (shouldRender) renderApp();
}

/** Close the currently active dismissible overlay (used by Escape key). Returns true if closed. */
function closeActiveOverlay(): boolean {
  if (hideViewAsMenu()) return true;
  if (
    state.navDrawerOpen ||
    state.noticesDrawerOpen ||
    state.bookmarksDrawerOpen ||
    state.chapterPickerOpen ||
    state.sheetPicker ||
    state.settingsModalOpen ||
    state.profileModalOpen ||
    state.printModalOpen ||
    state.shareApkModalOpen ||
    state.unifiedUpdateModalOpen ||
    state.crashModalOpen ||
    state.inAppPdfViewer ||
    state.snapFlashcardModalOpen ||
    state.formulaSheetModalOpen ||
    state.chapterFlashcardsOpen ||
    state.chapterQuizModalOpen ||
    state.testHistoryHubOpen ||
    state.streakModalOpen ||
    state.xpBreakdownModalOpen ||
    state.targetModalOpen ||
    state.targetWizardOpen ||
    state.leaderboardModalOpen ||
    state.livePopupOpen ||
    state.liveTestSyllabusModalOpen ||
    state.pendingExamSession ||
    state.pendingSprintLaunch ||
    state.topicRecallGate ||
    state.fb.adminModalOpen ||
    state.fb.topperModalOpen ||
    state.fb.mentorModalOpen ||
    state.fb.inspectorOpen
  ) {
    closeAllOverlays();
    renderApp();
    return true;
  }
  return false;
}

/** Sync body/viewport scroll-lock and restore focus when the last overlay closes. */
function syncOverlayScrollLockAndFocus(): void {
  const overlayOpen = Boolean(
    state.settingsModalOpen ||
      state.profileModalOpen ||
      state.navDrawerOpen ||
      state.noticesDrawerOpen ||
      state.printModalOpen ||
      state.shareApkModalOpen ||
      state.unifiedUpdateModalOpen ||
      state.chapterPickerOpen ||
      state.sheetPicker ||
      state.notesToolsDrawerOpen ||
      state.streakModalOpen ||
      state.xpBreakdownModalOpen ||
      state.targetModalOpen ||
      state.targetWizardOpen ||
      state.onboardingOpen ||
      state.leaderboardModalOpen ||
      state.livePopupOpen ||
      state.liveTestSyllabusModalOpen ||
      state.testHistoryHubOpen ||
      state.pendingExamSession ||
      state.pendingSprintLaunch ||
      state.inAppPdfViewer ||
      state.crashModalOpen ||
      state.bookmarksDrawerOpen ||
      state.snapFlashcardModalOpen ||
      state.formulaSheetModalOpen ||
      state.chapterFlashcardsOpen ||
      state.chapterQuizModalOpen ||
      state.topicRecallGate ||
      state.fb.topperModalOpen ||
      state.fb.mentorModalOpen ||
      state.fb.adminModalOpen ||
      state.fb.inspectorOpen,
  );
  document.documentElement.classList.toggle('overlay-scroll-lock', overlayOpen);
  document.body.classList.toggle('overlay-scroll-lock', overlayOpen);

  if (overlayOpen && !wasOverlayOpen) {
    const active = document.activeElement;
    lastFocusedBeforeOverlay = active instanceof HTMLElement && active !== document.body ? active : null;
  } else if (!overlayOpen && wasOverlayOpen) {
    const target = lastFocusedBeforeOverlay;
    lastFocusedBeforeOverlay = null;
    if (target && target.isConnected) {
      window.requestAnimationFrame(() => {
        try {
          target.focus({ preventScroll: true });
        } catch {
          // ignore unfocusable element
        }
      });
    }
  }
  wasOverlayOpen = overlayOpen;
}

/** Shared backdrop click-to-close helper. */
function bindBackdropClose(backdropId: string, onClose: () => void, allowClose = true): void {
  const el = document.getElementById(backdropId);
  if (!el) return;
  el.addEventListener('click', (e) => {
    if (allowClose && e.target === el) onClose();
  });
}

/** Shared modal header markup helper. */
function renderModalHeadHtml(titleHtml: string, closeBtnId: string, subtitleHtml = '', extraClass = ''): string {
  return `
    <div class="modal-head${extraClass ? ` ${extraClass}` : ''}">
      <div style="min-width:0;flex:1;">
        <div class="modal-title">${titleHtml}</div>
        ${subtitleHtml ? `<div style="font-size:11.5px;color:var(--muted);margin-top:2px;">${subtitleHtml}</div>` : ''}
      </div>
      <button type="button" class="modal-close" id="${esc(closeBtnId)}" aria-label="${ui('Close', 'बंद करें')}">✕</button>
    </div>
  `;
}

/** Shared bottom sheet shell markup helper (bs-backdrop > bs-sheet > bs-handle + bs-header). */
function renderBottomSheetShellHtml(title: string, bodyHtml: string): string {
  return `
    <div class="bs-backdrop" id="bsBackdrop">
      <div class="bs-sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <div class="bs-handle" aria-hidden="true"></div>
        <div class="bs-header">
          <div class="bs-title">${esc(title)}</div>
          <button type="button" class="modal-close" id="btnCloseBs" aria-label="${ui('Close', 'बंद करें')}">✕</button>
        </div>
        ${bodyHtml}
      </div>
    </div>
  `;
}

/** Shared empty/error state markup helper. */
function renderEmptyStateHtml(message: string, isError = false, extraClass = 'saved-bm-empty'): string {
  return `<div class="${esc(extraClass)}"${isError ? ' role="alert" style="color:var(--danger,#ef4444);"' : ''}>${esc(message)}</div>`;
}

/** Open exactly one top-bar sheet; all others close first. */
function openModal(id: TopBarSheetId): void {
  closeAllTopBarSheets();
  switch (id) {
    case 'daily-goal':
      state.targetModalOpen = true;
      break;
    case 'streak':
      state.streakModalOpen = true;
      break;
    case 'xp':
      state.xpBreakdownModalOpen = true;
      break;
    case 'leaderboard':
      state.leaderboardModalOpen = true;
      break;
    case 'account':
      state.settingsModalOpen = true;
      break;
    case 'profile':
      state.profileModalOpen = true;
      break;
    case 'admin':
      state.fb.adminModalOpen = true;
      break;
  }
  renderApp();
}


// --- View As perspectives (simulated only; never written to Firestore) ---
interface ViewAsPerspective {
  id: string;
  labelEn: string;
  labelHi: string;
  role: UserRole | null;
  track?: string;
}

const VIEW_AS_PERSPECTIVES: ViewAsPerspective[] = [
  { id: 'owner', labelEn: '👑 Owner', labelHi: 'ओनर', role: null },
  { id: 'admin', labelEn: '🛡️ Admin', labelHi: 'एडमिन', role: 'admin' },
  { id: 'tester', labelEn: '🧪 QA Tester', labelHi: 'टेस्टर', role: 'tester' },
  { id: 'tutor', labelEn: '👨‍🏫 Tutor', labelHi: 'ट्यूटर', role: 'tutor' },
  { id: 'mentor', labelEn: '🧭 Mentor', labelHi: 'मेंटर', role: 'mentor' },
  { id: 'free-student', labelEn: '🎓 Free Student', labelHi: 'मुफ़्त छात्र', role: 'student' },
  { id: 'verified-student', labelEn: '⭐ Verified Student', labelHi: 'सत्यापित छात्र', role: 'topper' },
  { id: 'entrance', labelEn: '🏫 Entrance 6–10 (JNV/Simultala/AMU/JMI)', labelHi: 'प्रवेश 6–10', role: 'student', track: 'entrance-jnv-simultala-amu-jmi' },
  { id: 'neet-jee', labelEn: '🔬 NEET/JEE/IISER Aspirant', labelHi: 'NEET/JEE अभ्यर्थी', role: 'student', track: 'neet-jee-iiser' },
];

function getRealPrivilegedRole(): UserRole | null {
  const r = state.fb.profile?.role;
  return r === 'admin' || r === 'tester' ? r : null;
}

function readViewAsPerspectiveId(): string {
  try {
    const raw = localStorage.getItem('abhyasos.viewAsPerspective.v1');
    if (!raw) return '';
    const parsed = JSON.parse(raw) as { id?: string };
    return typeof parsed?.id === 'string' ? parsed.id : '';
  } catch {
    return '';
  }
}

function applyViewAsPerspective(id: string): void {
  if (!getRealPrivilegedRole()) return;
  const perspective = VIEW_AS_PERSPECTIVES.find((p) => p.id === id);
  if (!perspective) return;
  state.fb.viewAsRole = perspective.role;
  try {
    localStorage.setItem(
      'abhyasos.viewAsPerspective.v1',
      JSON.stringify({ id: perspective.id, role: perspective.role, track: perspective.track ?? null, at: Date.now() })
    );
    if (perspective.track) localStorage.setItem('abhyasos.viewAsTrack.v1', perspective.track);
    else localStorage.removeItem('abhyasos.viewAsTrack.v1');
    // Mirror to the portal runtime's plain role key so View As survives SPA <-> portal switches.
    localStorage.setItem('abhyasos_view_as_role_v1', perspective.id);
  } catch {
    // storage unavailable — perspective still applies for this session
  }
  if (perspective.role && perspective.role !== 'admin') {
    state.fb.adminModalOpen = false;
  }
  if (perspective.role !== 'student' && perspective.role !== 'topper') {
    state.tab = 'dashboard';
  }
  renderApp();
}

/** Restore the persisted View As perspective into state (admin/tester only). */
function rehydrateViewAsRoleFromStorage(): void {
  if (state.fb.viewAsRole) return;
  const real = state.fb.profile?.role;
  if (real !== 'admin' && real !== 'tester') return;
  try {
    const savedId = readViewAsPerspectiveId();
    if (savedId) {
      const saved = VIEW_AS_PERSPECTIVES.find((p) => p.id === savedId);
      if (saved) {
        state.fb.viewAsRole = saved.role;
        return;
      }
      if (savedId.startsWith('custom:')) {
        state.fb.viewAsRole = savedId as unknown as UserRole;
        return;
      }
    }
    // Fallback: portal runtime's plain role key (same WebView localStorage).
    const portalRole = (localStorage.getItem('abhyasos_view_as_role_v1') || '').trim();
    if (!portalRole) return;
    if (portalRole.startsWith('custom:')) {
      state.fb.viewAsRole = portalRole as unknown as UserRole;
      return;
    }
    const byId = VIEW_AS_PERSPECTIVES.find((p) => p.id === portalRole);
    if (byId) {
      state.fb.viewAsRole = byId.role;
    } else if (['mentor', 'topper', 'student', 'tester', 'tutor'].includes(portalRole)) {
      state.fb.viewAsRole = portalRole as UserRole;
    }
  } catch {
    // storage unavailable — no perspective to restore
  }
}

function renderViewAsPillHtml(placement: 'inline' | 'floating' = 'floating'): string {
  const realRole = getRealPrivilegedRole();
  if (!realRole) return '';
  const activeId = readViewAsPerspectiveId();
  const active = VIEW_AS_PERSPECTIVES.find((p) => p.id === activeId);
  const customActive = (state.fb.customRoles || []).find(
    (r) => `custom:${String(r.roleId || '')}` === state.fb.viewAsRole
  ) as Record<string, unknown> | undefined;
  const activeLabel = active
    ? active.labelEn
    : customActive
      ? `${String(customActive.icon || '🎭')} ${String(customActive.name || customActive.roleId || 'Custom Role')}`
      : realRole === 'admin'
        ? isOwnerFrontProfile()
          ? '👑 Owner'
          : '🛡️ Admin'
        : '🧪 QA Tester';
  return `
    <div class="viewas-pill-wrap ${placement === 'inline' ? 'is-inline' : 'is-floating'} no-print" id="viewAsPillWrap">
      <button type="button" class="viewas-pill" id="btnViewAsPill" aria-expanded="false" aria-haspopup="true" title="${ui('Switch simulated View As role (test only — real profile untouched)', 'सिम्युलेटेड रोल बदलें (टेस्ट मात्र)')}"><span class="viewas-pill-label">👁️ ${ui('View As:', 'देखें:')} ${esc(activeLabel)}</span> <span aria-hidden="true">▾</span></button>
      <div class="viewas-pill-menu" id="viewAsPillMenu" hidden role="menu">
        ${VIEW_AS_PERSPECTIVES.map(
          (p) => `<button type="button" role="menuitem" class="viewas-pill-item ${p.id === activeId ? 'active' : ''}" data-set-view-as-perspective="${esc(p.id)}">${esc(p.labelEn)}</button>`
        ).join('')}
        ${(state.fb.customRoles || []).map((r) => `<button type="button" role="menuitem" class="viewas-pill-item ${state.fb.viewAsRole === 'custom:' + String(r.roleId || '') ? 'active' : ''}" data-set-view-as-role="custom:${esc(String(r.roleId || ''))}">${esc(String(r.icon || '🎭'))} ${esc(String(r.name || r.roleId || ''))}</button>`).join('')}
      </div>
    </div>
  `;
}


let uninstallLockListenerStarted = false;
let adminUninstallQueueStarted = false;
let lastHandledUninstallMarker = '';
let unsubOwnUninstallLock: (() => void) | null = null;
let unsubAdminUninstallQueue: (() => void) | null = null;

async function startOwnUninstallLockListener(): Promise<void> {
  if (uninstallLockListenerStarted) return;
  const uid = state.fb.profile?.uid || '';
  if (!uid) return;
  uninstallLockListenerStarted = true;
  const svc = await import('./services/uninstallCloudService');
  if (!uninstallLockListenerStarted || state.fb.profile?.uid !== uid) return;
  try { unsubOwnUninstallLock?.(); } catch { /* ignore */ }
  unsubOwnUninstallLock = svc.listenOwnUninstallLock(uid, (lock) => {
    if (!lock) return;
    const status = String(lock.status || '');
    const adminMessage = String(lock.adminMessage || '');
    const marker = `${status}|${adminMessage}`;
    if (marker === lastHandledUninstallMarker) return;
    if (status === 'approved' || status === 'admin_released') {
      lastHandledUninstallMarker = marker;
      const bridge = getNativeBridge();
      try {
        bridge?.releaseUninstallProtectionNatively?.();
      } catch {
        // popup below still informs the student
      }
      state.uninstallProtectionActive = false;
      state.uninstallStatus =
        '✓ Admin ne uninstall protection hata diya — app freely uninstall ho sakta hai.';
      state.uninstallReleasePopup = {
        title: '🎓 Target Completed / Approved by Admin',
        message:
          'Uninstall Protection has been removed. You can now manage or uninstall the app freely.',
        adminMessage,
      };
      renderApp();
    } else if (status === 'disapproved') {
      lastHandledUninstallMarker = marker;
      state.uninstallReleasePopup = {
        title: '🛡️ Uninstall Request Declined',
        message:
          adminMessage || 'Uninstall Request Declined — Stay focused until your exam target!',
        adminMessage,
      };
      renderApp();
    }
  });
}

async function startAdminUninstallQueueListener(): Promise<void> {
  if (adminUninstallQueueStarted) return;
  if (state.fb.profile?.role !== 'admin') return;
  adminUninstallQueueStarted = true;
  const svc = await import('./services/uninstallCloudService');
  unsubAdminUninstallQueue = svc.listenUninstallRequestsQueue((rows) => {
    state.fb.uninstallRequests = rows as unknown as Array<Record<string, unknown>>;
    if (state.fb.adminModalOpen) renderApp();
  });
}

function renderUninstallReleasePopupHtml(): string {
  const popup = state.uninstallReleasePopup;
  if (!popup) return '';
  return `
    <div class="focus-gate-overlay no-print" id="uninstallReleasePopup" role="alertdialog" aria-label="${esc(popup.title)}">
      <div class="focus-gate-card">
        <h3>${esc(popup.title)}</h3>
        <p>${esc(popup.message)}</p>
        ${popup.adminMessage ? `<p class="fb-cell-sub">💬 ${esc(popup.adminMessage)}</p>` : ''}
        <div class="focus-gate-actions">
          <button type="button" class="btn btn-primary btn-sm" id="btnCloseUninstallPopup">✓ ${ui('Got it', 'समझ गया')}</button>
        </div>
      </div>
    </div>
  `;
}

let authSettingsListenerStarted = false;
let unsubAuthSettings: (() => void) | null = null;
let publicConfigBootstrapped = false;

async function bootstrapPublicAppConfigOnce(): Promise<void> {
  if (publicConfigBootstrapped) return;
  publicConfigBootstrapped = true;
  try {
    const bridge = getNativeBridge();
    const raw = bridge?.getDeviceOemInfo?.();
    if (raw) {
      state.fb.deviceOemInfo = JSON.parse(raw) as typeof state.fb.deviceOemInfo;
    }
  } catch {
    // browser preview — OEM stays unknown, router stays hidden
  }
  try {
    const [authSvc, routerSvc] = await Promise.all([
      import('./services/authConfigService'),
      import('./services/updateRouterService'),
    ]);
    const [settings, cfg] = await Promise.all([
      authSvc.loadAuthSettings(),
      routerSvc.loadUpdateRouterConfig(),
    ]);
    const prevWhatsOn = state.fb.authSettings?.whatsappOtpEnabled === true;
    const prevRouterJson = JSON.stringify(state.fb.updateRouterConfig || {});
    state.fb.authSettings = settings;
    state.fb.updateRouterConfig = cfg;
    if (
      prevWhatsOn !== (settings.whatsappOtpEnabled === true) ||
      prevRouterJson !== JSON.stringify(cfg)
    ) {
      renderApp();
    }
  } catch {
    // offline cache / defaults already apply
  }
}

async function startAuthSettingsListener(): Promise<void> {
  if (authSettingsListenerStarted || !state.fb.profile?.uid) return;
  authSettingsListenerStarted = true;
  const svc = await import('./services/authConfigService');
  if (!authSettingsListenerStarted || !state.fb.profile?.uid) return;
  try { unsubAuthSettings?.(); } catch { /* ignore */ }
  unsubAuthSettings = svc.listenAuthSettings((settings) => {
    const prevWhatsOn = state.fb.authSettings?.whatsappOtpEnabled === true;
    state.fb.authSettings = settings;
    const nowOn = settings.whatsappOtpEnabled === true;
    if (prevWhatsOn !== nowOn) renderApp();
  });
}

let customRolesListenerStarted = false;
let lastCustomRolesSignature = '';
let unsubCustomRoles: (() => void) | null = null;

async function startCustomRolesListener(): Promise<void> {
  if (customRolesListenerStarted || !state.fb.profile?.uid) return;
  customRolesListenerStarted = true;
  const svc = await import('./services/roleBuilderService');
  if (!customRolesListenerStarted || !state.fb.profile?.uid) return;
  try { unsubCustomRoles?.(); } catch { /* ignore */ }
  unsubCustomRoles = svc.listenCustomRoles((roles) => {
    const signature = roles.map((r) => `${r.roleId}:${r.name}`).join('|');
    state.fb.customRoles = roles as unknown as Array<Record<string, unknown>>;
    if (signature !== lastCustomRolesSignature) {
      lastCustomRolesSignature = signature;
      renderApp();
    }
  });
}

let updateRouterListenerStarted = false;
let unsubUpdateRouter: (() => void) | null = null;
let featureControlsListenerStarted = false;
let unsubFeatureControls: (() => void) | null = null;

function getActiveStudentProfileScope() {
  const board = state.settings.board || (state.settings.classLevel === '11' ? state.settings.board11 : 'BSEB');
  return {
    classLevel: state.settings.classLevel || '12',
    board,
    goalCategory: state.settings.goalCategory || 'board',
    targetTrackId: state.activeTrackId || state.settings.targetTrackId || 'bseb_science',
  };
}

function isFeatureActive(featureId: AppFeatureId): boolean {
  return resolveFeatureAccess(featureId, {
    grants: state.fb.userFeatureGrants,
    profileScope: getActiveStudentProfileScope(),
    controls: state.featureControls,
    role: state.fb.profile?.role,
    viewAsRole: state.fb.viewAsRole,
  });
}

function getAllowedThemesResolution() {
  return resolveAllowedThemes({
    grants: state.fb.userFeatureGrants,
    profileScope: getActiveStudentProfileScope(),
    controls: state.featureControls,
    role: state.fb.profile?.role,
    viewAsRole: state.fb.viewAsRole,
  });
}

function enforceAllowedThemeIfNeeded(): void {
  const res = getAllowedThemesResolution();
  if (!res.pickerAllowed || res.allowedThemes.length === 0) return;
  const current = normalizeThemeMode(state.settings.themeMode);
  if (!res.allowedThemes.includes(current)) {
    const fallback = normalizeThemeMode(res.defaultTheme);
    state.settings.themeMode = fallback;
    saveSettings(state.settings);
    applyDocumentTheme(fallback, state.settings.accentColor, state.settings.uiScale, true);
  }
}

function isNoticeAutofetchActive(): boolean {
  return isOfficialNoticeAutofetchEligible(getActiveStudentProfileScope()) && isFeatureActive('official_notices');
}

function renderFeatureRestrictedCardHtml(featureId: AppFeatureId): string {
  const meta = APP_FEATURES_CATALOG.find((f) => f.id === featureId);
  const { restrictedByScope } = getFeatureRestrictionReason(featureId, getActiveStudentProfileScope(), state.featureControls);
  const scopeLabel = FEATURE_CONTROL_SCOPES.find((s) => s.id === restrictedByScope)?.labelEn || restrictedByScope || 'this level';
  const msg =
    state.settings.studyMedium === 'en'
      ? state.featureControls.restrictionMessageEn
      : state.featureControls.restrictionMessageHi;
  return `
    <div class="portal-wrap">
      <div class="settings-card" style="text-align:center;padding:24px 18px;border:1.5px solid #EF4444;">
        <div style="font-size:32px;margin-bottom:8px;">🔒</div>
        <h3 style="margin:0 0 6px;">${esc(meta ? (state.settings.studyMedium === 'en' ? meta.labelEn : meta.labelHi) : 'Feature Restricted')}</h3>
        <p style="font-size:13px;color:var(--muted);margin:0 0 8px;">${esc(msg)}</p>
        <span class="fb-tag-pill">Scope: ${esc(scopeLabel)}</span>
      </div>
    </div>
  `;
}

async function startFeatureControlsListener(): Promise<void> {
  if (featureControlsListenerStarted || !state.fb.profile?.uid) return;
  featureControlsListenerStarted = true;
  try {
    const bridge = getNativeBridge() as { getFeatureControlsJson?: () => string } | undefined;
    const raw = bridge?.getFeatureControlsJson?.();
    if (raw && raw.trim().startsWith('{')) {
      const parsed = JSON.parse(raw) as FeatureControlsConfig;
      state.featureControls = parsed;
      state.fb.adminFeatureControls = parsed;
    }
  } catch {
    // ignore native read errors
  }
  if (!featureControlsListenerStarted || !state.fb.profile?.uid) return;
  try { unsubFeatureControls?.(); } catch { /* ignore */ }
  unsubFeatureControls = listenFeatureControls((cfg) => {
    const prevSig = JSON.stringify({
      scopes: state.featureControls.scopes || {},
      allowedThemes: state.featureControls.allowedThemes || [],
    });
    state.featureControls = cfg;
    state.fb.adminFeatureControls = cfg;
    enforceAllowedThemeIfNeeded();
    const nextSig = JSON.stringify({
      scopes: cfg.scopes || {},
      allowedThemes: cfg.allowedThemes || [],
    });
    if (prevSig !== nextSig) {
      if (!isNoticeAutofetchActive()) {
        noticeSyncManager.stopBackgroundPolling();
        state.notices = [];
      }
      renderApp();
    }
  });
}

async function startUpdateRouterListener(): Promise<void> {
  if (updateRouterListenerStarted || !state.fb.profile?.uid) return;
  updateRouterListenerStarted = true;
  try {
    const bridge = getNativeBridge();
    const raw = bridge?.getDeviceOemInfo?.();
    if (raw) {
      state.fb.deviceOemInfo = JSON.parse(raw) as typeof state.fb.deviceOemInfo;
    }
  } catch {
    // browser preview — OEM stays unknown, router stays hidden
  }
  const svc = await import('./services/updateRouterService');
  if (!updateRouterListenerStarted || !state.fb.profile?.uid) return;
  try { unsubUpdateRouter?.(); } catch { /* ignore */ }
  unsubUpdateRouter = svc.listenUpdateRouterConfig((cfg) => {
    const prev = state.fb.updateRouterConfig;
    state.fb.updateRouterConfig = cfg;
    if (JSON.stringify(prev || {}) !== JSON.stringify(cfg)) renderApp();
  });
}

function stopAuthenticatedCloudListeners(): void {
  uninstallLockListenerStarted = false;
  adminUninstallQueueStarted = false;
  authSettingsListenerStarted = false;
  customRolesListenerStarted = false;
  updateRouterListenerStarted = false;
  featureControlsListenerStarted = false;
  lastHandledUninstallMarker = '';
  lastCustomRolesSignature = '';
  try { unsubOwnUninstallLock?.(); } catch { /* ignore */ }
  try { unsubAdminUninstallQueue?.(); } catch { /* ignore */ }
  try { unsubAuthSettings?.(); } catch { /* ignore */ }
  try { unsubCustomRoles?.(); } catch { /* ignore */ }
  try { unsubUpdateRouter?.(); } catch { /* ignore */ }
  try { unsubFeatureControls?.(); } catch { /* ignore */ }
  unsubOwnUninstallLock = null;
  unsubAdminUninstallQueue = null;
  unsubAuthSettings = null;
  unsubCustomRoles = null;
  unsubUpdateRouter = null;
  unsubFeatureControls = null;
}

function resolveVisibleOemStoreLocal(): {
  key: string;
  label: string;
  url: string;
  packageName: string;
} | null {
  const cfg = state.fb.updateRouterConfig;
  if (!cfg?.globalOemRouterEnabled) return null;
  const key = String(state.fb.deviceOemInfo?.oemKey || 'indus');
  const store = cfg.stores[key] || cfg.stores.indus;
  if (!store?.published) return null;
  const labels: Record<string, string> = {
    vivo: 'Vivo V-Appstore',
    xiaomi: 'Xiaomi GetApps',
    samsung: 'Samsung Galaxy Store',
    oppo_realme_oneplus: 'Oppo / Realme App Market',
    indus: 'Indus Appstore',
  };
  return { key, label: labels[key] || 'App Store', url: store.url, packageName: store.packageName };
}

function renderOemStoreUpdateButtonHtml(): string {
  const visible = resolveVisibleOemStoreLocal();
  if (!visible) return '';
  return `<button type="button" class="btn btn-primary btn-sm" style="width:100%;margin-top:8px;" data-oem-store-update data-oem-pkg="${esc(visible.packageName)}" data-oem-url="${esc(visible.url)}">🏪 ${ui(`Update via ${visible.label}`, `${visible.label} से अपडेट करें`)}</button>`;
}

function openStudentProfileModal(): void {
  const bridge = getNativeBridge();
  if (bridge && typeof bridge.openStudentProfile === 'function') {
    try {
      bridge.openStudentProfile();
      return;
    } catch {
      // fall through to web profile modal
    }
  }
  closeAllOverlays();
  const resolvedClass = normalizeClassLevel(state.settings.classLevel);
  const resolvedBoard = normalizeProfileBoard(
    state.settings.board || (state.settings.board11 === 'BSEB' ? 'BSEB' : 'CBSE'),
  );
  state.profileDraft = {
    studentName: state.settings.studentName || '',
    studentDistrict: getLocalStudentDistrict(),
    studentAvatar: state.settings.studentAvatar || 'scholar',
    targetBoardScore: state.settings.targetBoardScore || 90,
    studyMedium: state.settings.studyMedium,
    activeLanguageSubject: state.settings.activeLanguageSubject || 'hindi',
    goalCategory: normalizeProfileGoalCategory(state.settings.goalCategory),
    board: resolvedBoard,
    classLevel: resolvedClass,
    board11: resolvedBoard === 'BSEB' ? 'BSEB' : 'CBSE',
    stream: normalizeProfileStream(state.settings.stream || inferStreamFromSubjects(state.settings.enabledSubjects)),
    targetTrackId: state.activeTrackId || state.settings.targetTrackId || 'bseb_science',
    enabledSubjects: [...state.settings.enabledSubjects],
    dailyTargetGoal: state.settings.dailyTargetGoal || 25,
  };
  state.profileToastText = '';
  state.navDrawerOpen = false;
  closeAllTopBarSheets();
  state.profileModalOpen = true;
  renderApp();
}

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
function openBottomSheet(target: string): void {
  closeAllOverlays();
  const subs = getVisibleSubjects();
  const subjectOptions = (): BottomSheetOption[] =>
    subs.map((s) => ({
      value: s.id,
      label: formatSubjectOptionLabel(s),
      sublabel: `${uiCount(s.units.length, 'Unit', 'Units', 'इकाई')} · ${uiCount(s.chapterSummaries.length, 'Chapter', 'Chapters', 'अध्याय')}`,
    }));

  if (target === 'dashBoardSubject') {
    state.sheetPicker = {
      mode: 'single',
      target,
      title: ui('Select Subject', 'विषय चुनें'),
      searchable: false,
      searchQuery: '',
      selectedValue: state.boardSubId,
      options: subjectOptions(),
    };
  } else if (target === 'dashBoardYear') {
    state.sheetPicker = {
      mode: 'single',
      target,
      title: ui('Official BSEB Year', 'आधिकारिक BSEB वर्ष'),
      searchable: false,
      searchQuery: '',
      selectedValue: state.boardModelYear,
      options: [2027, 2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018].map((y) => ({
        value: String(y),
        label: ui(`BSEB ${y} Model Set`, `BSEB ${y} मॉडल सेट`),
      })),
    };
  } else if (target === 'dashBuilderSubject') {
    state.sheetPicker = {
      mode: 'single',
      target,
      title: ui('Custom Test Subject', 'कस्टम टेस्ट विषय'),
      searchable: false,
      searchQuery: '',
      selectedValue: state.builderSubjectId,
      options: subjectOptions(),
    };
  } else if (target === 'qrSubject') {
    state.sheetPicker = {
      mode: 'single',
      target,
      title: ui('Revision Subject', 'रिवीज़न विषय'),
      searchable: false,
      searchQuery: '',
      selectedValue: state.qrSubjectId,
      options: subjectOptions(),
    };
  } else if (target === 'qrChapter') {
    const sub = subs.find((s) => s.id === state.qrSubjectId) || subs[0];
    const isUr = isUrduSubjectId(state.qrSubjectId);
    const useEn = useEnglishFor(state.qrSubjectId);
    state.sheetPicker = {
      mode: 'single',
      target,
      title: ui('Select Revision Chapter', 'रिवीज़न अध्याय चुनें'),
      searchable: true,
      searchQuery: '',
      selectedValue: String(state.qrChapterId),
      options: (sub?.chapterSummaries || []).map((c) => ({
        value: String(c.id),
        label: isUr
          ? `سبق ${c.id}. ${c.titleHindi}`
          : `Ch ${c.id}. ${useEn ? c.titleEnglish || c.titleHindi : c.titleHindi}`,
        sublabel: c.unitLabel || c.bsebMarksRange || '',
      })),
    };
  } else if (target === 'filterModelSub') {
    state.sheetPicker = {
      mode: 'single',
      target,
      title: ui('Filter by Subject', 'विषय फ़िल्टर'),
      searchable: false,
      searchQuery: '',
      selectedValue: state.filterSubject,
      options: [
        { value: 'all', label: ui('All Active Subjects', 'सभी सक्रिय विषय') },
        ...subjectOptions(),
      ],
    };
  } else if (target === 'filterModelYear') {
    state.sheetPicker = {
      mode: 'single',
      target,
      title: ui('Filter by Year', 'वर्ष फ़िल्टर'),
      searchable: false,
      searchQuery: '',
      selectedValue: state.filterYear,
      options: [
        { value: 'all', label: ui('All Years (2018–2027)', 'सभी वर्ष (2018–2027)') },
        ...[2027, 2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018].map((y) => ({
          value: String(y),
          label: `${y} ${ui('Exam Set', 'परीक्षा सेट')}`,
        })),
      ],
    };
  } else if (target === 'filterLaunchMode') {
    state.sheetPicker = {
      mode: 'single',
      target,
      title: ui('Practice Launch Mode', 'अभ्यास मोड चुनें'),
      searchable: false,
      searchQuery: '',
      selectedValue: state.launchPracticeMode,
      options: [
        {
          value: 'timed',
          label: `⏱ ${ui('Timed Exam Mode', 'टाइम्ड परीक्षा मोड')}`,
          sublabel: ui('Real BSEB countdown timer & final grading', 'वास्तविक बोर्ड टाइमर और अंतिम स्कोर'),
        },
        {
          value: 'instant',
          label: `⚡ ${ui('Instant Answer Practice', 'तुरंत उत्तर अभ्यास')}`,
          sublabel: ui('See correct answer & explanation right after each tap', 'हर उत्तर के तुरंत बाद सही कुंजी देखें'),
        },
      ],
    };
  } else if (target === 'pyqSubject') {
    state.sheetPicker = {
      mode: 'single',
      target,
      title: ui('PYQ Test Subject', 'PYQ टेस्ट विषय'),
      searchable: false,
      searchQuery: '',
      selectedValue: state.pyqSubjectId,
      options: subjectOptions(),
    };
  } else if (target === 'pyqMode') {
    state.sheetPicker = {
      mode: 'single',
      target,
      title: ui('PYQ Syllabus Scope', 'PYQ पाठ्यक्रम दायरा'),
      searchable: false,
      searchQuery: '',
      selectedValue: state.pyqChapterMode,
      options: [
        { value: 'full', label: ui('Full Syllabus 2011–2026 PYQ Test', 'पूर्ण पाठ्यक्रम 2011–2026 PYQ टेस्ट') },
        { value: 'specific', label: ui('Chapter-Wise Selected PYQ Test', 'अध्याय-वार चयनित PYQ टेस्ट') },
      ],
    };
  } else if (target === 'pyqTimer') {
    state.sheetPicker = {
      mode: 'single',
      target,
      title: ui('CBT Timer Duration', 'CBT टाइमर अवधि'),
      searchable: false,
      searchQuery: '',
      selectedValue: String(state.pyqTimerMin),
      options: [
        { value: '30', label: ui('30 Minutes (Quick PYQ Sprint)', '30 मिनट (त्वरित PYQ स्प्रिंट)') },
        { value: '60', label: ui('60 Minutes (Chapter Mastery)', '60 मिनट (अध्याय मास्टरी)') },
        { value: '120', label: ui('120 Minutes (Half-Syllabus Mock)', '120 मिनट (अर्ध-पाठ्यक्रम मॉक)') },
        { value: '195', label: ui('195 Minutes (Full 3h 15m Exam)', '195 मिनट (पूर्ण 3 घंटे 15 मिनट परीक्षा)') },
      ],
    };
  }
  renderApp();
}

function openNotesHierarchySheet(opts?: { lockedSubject?: boolean; returnToPdfBuilder?: boolean }): void {
  const subs = getVisibleSubjects();
  const subSummary = subs.find((s) => s.id === state.activeSubjectId) || subs[0];
  if (!subSummary) return;

  const isLocked = opts?.lockedSubject !== false;
  const returnToPdf = Boolean(opts?.returnToPdfBuilder);
  const isUrdu = isUrduSubjectId(subSummary.id);
  const useEn = useEnglishFor(subSummary.id);
  const subTitle = isUrdu
    ? subSummary.nameHindi
    : useEn
      ? subSummary.nameEnglish
      : subSummary.nameHindi;

  const validChIds = new Set(subSummary.chapterSummaries.map((c) => c.id));
  const matchesSubjectId = (id: string) =>
    id.startsWith(`${subSummary.id}-`) || id.startsWith(`${subSummary.id}:`);
  const scopedTopics = Array.from(state.activeSelectedTopicIds).filter(matchesSubjectId);
  const scopedSubTopics = Array.from(state.activeSelectedSubTopicIds).filter(matchesSubjectId);

  let initialIds: number[] = [];
  if (state.activeScope === 'custom' && state.activeSelectedChapterIds.size > 0) {
    initialIds = Array.from(state.activeSelectedChapterIds).filter((id) => validChIds.has(id));
  } else if (state.activeScope === 'book' && state.notesViewMode === 'reader') {
    initialIds = subSummary.chapterSummaries.map((c) => c.id);
  } else if (state.activeScope === 'unit') {
    const unit = subSummary.units.find((u) => u.id === state.activeUnitId);
    initialIds = unit ? [...unit.chapterIds] : [];
  } else if (state.notesViewMode === 'reader' && validChIds.has(state.activeChapterId)) {
    initialIds = [state.activeChapterId];
  }

  const expandedDraft = expandHierarchyDraftSelection(
    state.topicTaxonomy,
    subSummary.id,
    initialIds,
    scopedTopics,
    scopedSubTopics,
  );

  const initialExpandedUnits = new Set<string>();
  for (const u of subSummary.units) {
    if (u.chapterIds.some((cid) => expandedDraft.selectedChapterIds.includes(cid))) {
      initialExpandedUnits.add(u.id);
    }
  }
  if (initialExpandedUnits.size === 0 && subSummary.units[0]) {
    initialExpandedUnits.add(subSummary.units[0].id);
  }

  state.sheetPicker = {
    mode: 'hierarchy',
    target: 'notesHierarchy',
    title: isLocked
      ? returnToPdf
        ? `${subTitle} — ${ui('Select Chapters / Topics for PDF', 'PDF हेतु अध्याय / टॉपिक चुनें')}`
        : `${subTitle} — ${ui('Custom Study', 'कस्टम अध्ययन')}`
      : ui('Select Subject, Units, Chapters, Topics & Sub-Topics', 'विषय, इकाई, अध्याय, टॉपिक व उप-टॉपिक चुनें'),
    searchable: true,
    searchQuery: '',
    selectedValue: '',
    options: [],
    subjectId: subSummary.id,
    lockedSubject: isLocked,
    returnToPdfBuilder: returnToPdf,
    selectedChapterIds: expandedDraft.selectedChapterIds,
    selectedTopicIds: expandedDraft.selectedTopicIds,
    selectedSubTopicIds: expandedDraft.selectedSubTopicIds,
    expandedUnitIds: Array.from(initialExpandedUnits),
    expandedChapterIds: expandedDraft.selectedChapterIds.slice(0, 1),
    expandedTopicIds: [],
  };
  renderApp();
  warmTopicTaxonomyIfNeeded();
  if (!state.subjectCache.has(subSummary.id)) {
    void ensureSubjectLoaded(subSummary.id).then(() => {
      if (state.sheetPicker && state.sheetPicker.subjectId === subSummary.id) {
        rerenderPreservingScroll('.bs-list');
      }
    }).catch(() => undefined);
  }
}

function openQrHierarchySheet(): void {
  const subs = getVisibleSubjects();
  const subSummary = subs.find((s) => s.id === state.qrSubjectId) || subs[0];
  if (!subSummary) return;
  const initialIds =
    state.qrSelectedChapters.size > 0
      ? Array.from(state.qrSelectedChapters)
      : [state.qrChapterId || subSummary.chapterSummaries[0]?.id || 1];
  const expandedDraft = expandHierarchyDraftSelection(
    state.topicTaxonomy,
    subSummary.id,
    initialIds,
    state.qrSelectedTopicIds,
    state.qrSelectedSubTopicIds,
  );
  const expUnits = new Set<string>();
  subSummary.units.forEach((u) => {
    if (u.chapterIds.some((cid) => expandedDraft.selectedChapterIds.includes(cid))) expUnits.add(u.id);
  });
  if (expUnits.size === 0 && subSummary.units[0]) expUnits.add(subSummary.units[0].id);

  state.sheetPicker = {
    mode: 'hierarchy',
    target: 'qrHierarchy',
    title: ui('Select Revision Units, Chapters, Topics & Sub-Topics', 'रिवीज़न इकाई, अध्याय, टॉपिक व उप-टॉपिक चुनें'),
    searchable: true,
    searchQuery: '',
    selectedValue: '',
    options: [],
    subjectId: subSummary.id,
    selectedChapterIds: expandedDraft.selectedChapterIds,
    selectedTopicIds: expandedDraft.selectedTopicIds,
    selectedSubTopicIds: expandedDraft.selectedSubTopicIds,
    expandedUnitIds: Array.from(expUnits),
    expandedChapterIds: expandedDraft.selectedChapterIds.slice(0, 1),
    expandedTopicIds: [],
  };
  renderApp();
  warmTopicTaxonomyIfNeeded();
}

function openTestsHierarchySheet(): void {
  const subs = getVisibleSubjects();
  const subSummary = subs.find((s) => s.id === (state.testHubSubjectId || state.activeSubjectId)) || subs[0];
  if (!subSummary) return;
  const initialIds =
    state.testHubSelectedChapters.size > 0
      ? Array.from(state.testHubSelectedChapters)
      : [];
  const expandedDraft = expandHierarchyDraftSelection(
    state.topicTaxonomy,
    subSummary.id,
    initialIds,
    state.testHubSelectedTopicIds,
    state.testHubSelectedSubTopicIds,
  );
  const expUnits = new Set<string>(state.testHubExpandedUnits);
  subSummary.units.forEach((u) => {
    if (u.chapterIds.some((cid) => expandedDraft.selectedChapterIds.includes(cid))) expUnits.add(u.id);
  });
  if (expUnits.size === 0 && subSummary.units[0]) expUnits.add(subSummary.units[0].id);

  state.sheetPicker = {
    mode: 'hierarchy',
    target: 'testsHierarchy',
    title: ui('Select Test Units, Chapters, Topics & Sub-Topics', 'टेस्ट इकाई, अध्याय, टॉपिक व उप-टॉपिक चुनें'),
    searchable: true,
    searchQuery: '',
    selectedValue: '',
    options: [],
    subjectId: subSummary.id,
    selectedChapterIds: expandedDraft.selectedChapterIds,
    selectedTopicIds: expandedDraft.selectedTopicIds,
    selectedSubTopicIds: expandedDraft.selectedSubTopicIds,
    expandedUnitIds: Array.from(expUnits),
    expandedChapterIds: expandedDraft.selectedChapterIds.slice(0, 1),
    expandedTopicIds: [],
  };
  renderApp();
  warmTopicTaxonomyIfNeeded();
}

async function applyBottomSheetSingleChoice(target: string, val: string): Promise<void> {
  state.sheetPicker = null;
  if (target === 'dashBoardSubject') {
    state.boardSubId = val;
  } else if (target === 'dashBoardYear') {
    state.boardModelYear = val;
  } else if (target === 'dashBuilderSubject') {
    state.builderSubjectId = val;
    state.builderSelectedChapters.clear();
    state.builderChapterSearch = '';
  } else if (target === 'qrSubject') {
    stopQrAutoPlay();
    state.qrSprintHandle = stopQrSprintTimer(state.qrSprintHandle);
    state.qrSubjectId = val;
    warmRevisionAssets(val);
    const loaded = await ensureSubjectLoaded(val);
    state.qrChapterId = loaded.chapters[0]?.id || 1;
    state.qrSelectedChapters = new Set([state.qrChapterId]);
    state.qrSelectedTopicIds.clear();
    state.qrSelectedSubTopicIds.clear();
    state.qrSelectedTopic = '';
    state.qrCardIdx = 0;
    state.qrCardFlipped = false;
    state.qrTfIdx = 0;
    state.qrFbIdx = 0;
    state.qrAutoPlayIdx = 0;
    state.qrSprint = null;
    state.qrMatch = null;
  } else if (target === 'qrChapter') {
    stopQrAutoPlay();
    state.qrChapterId = Number(val || 1);
    state.qrSelectedChapters = new Set([state.qrChapterId]);
    state.qrSelectedTopicIds.clear();
    state.qrSelectedSubTopicIds.clear();
    state.qrSelectedTopic = '';
    state.qrCardIdx = 0;
    state.qrCardFlipped = false;
    state.qrTfIdx = 0;
    state.qrFbIdx = 0;
    state.qrAutoPlayIdx = 0;
    state.qrMatch = null;
  } else if (target === 'filterModelSub') {
    state.filterSubject = val;
  } else if (target === 'filterModelYear') {
    state.filterYear = val;
  } else if (target === 'filterLaunchMode') {
    state.launchPracticeMode = (val as PracticeMode) || 'timed';
  } else if (target === 'pyqSubject') {
    state.pyqSubjectId = val;
    state.pyqSelectedChapters.clear();
  } else if (target === 'pyqMode') {
    state.pyqChapterMode = val === 'specific' ? 'specific' : 'full';
  } else if (target === 'pyqTimer') {
    state.pyqTimerMin = Number(val || 60);
  }
  renderApp();
}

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
  const items = [
    {
      id: 'admit_card',
      icon: '🪪',
      en: 'Original BSEB Admit Card (2 copies + laminated)',
      hi: 'मूल BSEB एडमिट कार्ड (2 प्रतियाँ)',
    },
    {
      id: 'ball_pens',
      icon: '🖊️',
      en: '2 Blue & 2 Black Ballpoint Pens (OMR-ready)',
      hi: '2 नीले व 2 काले बॉलपॉइंट पेन (OMR के लिए)',
    },
    {
      id: 'omr_rules',
      icon: '⭕',
      en: 'OMR Bubble Rules: Fill full circle, zero whitener/blade',
      hi: 'OMR नियम: गोला पूरा भरें, व्हाइटनर/ब्लेड न लगाएँ',
    },
    {
      id: 'center_time',
      icon: '⏰',
      en: 'Reach Exam Center 30+ mins before gate closure',
      hi: 'गेट बंद होने से 30+ मिनट पहले केंद्र पहुँचें',
    },
    {
      id: 'pouch_id',
      icon: '🎒',
      en: 'Transparent Pouch, School/Aadhaar ID & Water Bottle',
      hi: 'पारदर्शी पाउच, फोटो पहचान पत्र व पानी की बोतल',
    },
    {
      id: 'cool_off',
      icon: '📖',
      en: 'Use 15-min Cool-Off Time to pick best 35/50 MCQs first',
      hi: '15 मिनट कूल-ऑफ़ समय में पहले आसान 35/50 MCQ चुनें',
    },
  ];
  const checkedCount = items.filter((it) => Boolean(state.examDayChecklist[it.id])).length;
  const allReady = checkedCount === items.length;

  return `
    <section class="exam-day-checklist-card" aria-label="${ui('Exam Day Readiness Checklist', 'परीक्षा दिवस तैयारी चेकलिस्ट')}">
      <div class="edc-head">
        <div>
          <div class="edc-title">📋 ${ui('BSEB Exam Day Readiness Checklist', 'BSEB परीक्षा दिवस तैयारी चेकलिस्ट')}</div>
          <div class="edc-sub">${ui('Tap each item as you pack for the board exam hall', 'बोर्ड परीक्षा हॉल के लिए सामान पैक करते समय प्रत्येक बिंदु पर टैप करें')}</div>
        </div>
        <div class="edc-head-right">
          <span class="edc-progress-pill ${allReady ? 'ready' : ''}">${allReady ? '✓ ' : ''}${checkedCount}/${items.length} ${ui('Ready', 'तैयार')}</span>
          ${checkedCount > 0 ? `<button type="button" class="btn btn-sm edc-reset-btn" id="btnResetExamDayChecklist">↺ ${ui('Reset', 'रीसेट')}</button>` : ''}
        </div>
      </div>
      <div class="edc-list">
        ${items
          .map((it) => {
            const done = Boolean(state.examDayChecklist[it.id]);
            return `
              <button type="button" class="edc-item ${done ? 'checked' : ''}" data-exam-check-id="${it.id}" aria-pressed="${done ? 'true' : 'false'}">
                <span class="edc-check-box" aria-hidden="true">${done ? '✓' : ''}</span>
                <span class="edc-item-ico" aria-hidden="true">${it.icon}</span>
                <span class="edc-item-txt">${esc(ui(it.en, it.hi))}</span>
              </button>
            `;
          })
          .join('')}
      </div>
    </section>
  `;
}

// renderSavedBookmarksDrawerHtml() moved to ./ui/studentProfileModals.ts
// (bundle split Part 2); its shell wrapper sits with the student profile modal.

// renderCrashReporterUiHtml() moved to ./ui/settingsModals.ts (bundle split
// Part 2); its shell wrapper sits with the settings modals in main.ts.

function formatVersionMetaLine(): string {
  const v = state.appVersion;
  const parts: string[] = [];
  if (v.versionName) {
    const cleanVer = v.versionName.replace(/^v/i, '');
    parts.push(v.versionCode > 0 ? `v${cleanVer} (Build ${v.versionCode})` : `v${cleanVer}`);
  }
  if (v.otaBundleVersion) {
    const cleanOta = v.otaBundleVersion.replace(/^v/i, '');
    parts.push(`OTA v${cleanOta}`);
  }
  if (v.otaFileCount > 0) {
    parts.push(`${v.otaFileCount} ${ui('offline files', 'ऑफ़लाइन फ़ाइलें')}`);
  }
  if (v.otaGeneratedAt) {
    parts.push(v.otaGeneratedAt.slice(0, 10));
  }
  if (parts.length === 0) {
    return ui('Offline Bundle Ready', 'ऑफ़लाइन बंडल तैयार');
  }
  return parts.join(' · ');
}

function renderUnifiedUpdateModalHtml(): string {
  const rel = state.latestRelease;
  return `
    <div class="modal-backdrop ${state.unifiedUpdateModalOpen ? 'open' : ''}" id="unifiedUpdateModalBackdrop">
      <div class="settings-modal" role="dialog" aria-label="${ui('AbhyasOS Update Center', 'AbhyasOS अपडेट सेंटर')}">
        <div class="modal-head">
          <div class="modal-title">📦 ${ui('App Update Center (APK)', 'ऐप अपडेट सेंटर (APK)')}</div>
          <button type="button" class="modal-close" id="btnHideUnifiedUpdateModal" title="${ui('Hide', 'छिपाएँ')}">✕</button>
        </div>

        <div style="font-size:11.6px;font-weight:700;color:var(--brand-dark);font-variant-numeric:tabular-nums;margin-bottom:10px;line-height:1.45;">
          ${esc(formatVersionMetaLine())}
        </div>

        <div class="settings-card">
          <h3 style="margin:0 0 5px;">⚡ ${ui('1. Live OTA Sync (Notes & UI)', '1. लाइव OTA सिंक (नोट्स और UI)')}</h3>
          <div style="font-size:12px;color:var(--muted);line-height:1.45;">
            ${esc(state.otaStatusText || ui('Updates chapter notes, 2027 question sets, and UI silently without reinstalling the APK.', 'बिना APK रीइंस्टॉल किए नोट्स, 2027 प्रश्न सेट और UI को तुरंत अपडेट करता है।'))}
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="btnPopupSyncOta" style="width:100%;margin-top:8px;" ${state.otaChecking ? 'disabled' : ''}>
            ${state.otaChecking ? `⏳ ${ui('Syncing OTA...', 'OTA सिंक हो रहा...')}` : `⚡ ${ui('Apply Live OTA Sync', 'लाइव OTA सिंक लागू करें')}`}
          </button>
        </div>

        ${renderOemStoreUpdateButtonHtml()}
        <div class="settings-card" style="margin-bottom:0;">
          <h3 style="margin:0 0 5px;">📲 ${ui('2. App APK Update (GitHub Releases)', '2. ऐप APK अपडेट (GitHub रिलीज़)')}</h3>
          ${
            rel
              ? `<div style="font-size:12.4px;font-weight:800;color:var(--ink);">${esc(rel.releaseName)} (${esc(rel.tagName)}) · ${formatFileBytes(rel.apkSizeBytes)}</div>
                 <div style="font-size:11.6px;color:var(--muted);margin-top:4px;white-space:pre-wrap;line-height:1.45;">${esc(rel.releaseNotes.slice(0, 260))}</div>
                 <div style="display:flex;gap:8px;margin-top:10px;">
                   <button type="button" class="btn btn-ok btn-sm" style="flex:1;" id="btnPopupDownloadApkBg">⬇ ${ui('Download in Background', 'बैकग्राउंड में डाउनलोड करें')}</button>
                   <button type="button" class="btn btn-sm" id="btnPopupHideBtn">${ui('Hide', 'छिपाएँ')}</button>
                 </div>`
              : `<div style="font-size:12px;color:var(--muted);line-height:1.45;">${esc(state.updateStatusText || ui('Check GitHub Releases for the latest signed AbhyasOS APK.', 'नवीनतम AbhyasOS APK के लिए GitHub रिलीज़ जांचें।'))}</div>
                 <div style="display:flex;gap:8px;margin-top:10px;">
                   <button type="button" class="btn btn-primary btn-sm" style="flex:1;" id="btnPopupCheckRelease" ${state.updateChecking ? 'disabled' : ''}>${state.updateChecking ? ui('Checking...', 'जांच हो रही...') : `🔄 ${ui('Scan GitHub Releases', 'GitHub रिलीज़ जांचें')}`}</button>
                   <button type="button" class="btn btn-sm" id="btnPopupHideBtn">${ui('Hide', 'छिपाएँ')}</button>
                 </div>`
          }
        </div>
      </div>
    </div>
  `;
}

// ==================== FLOATING AI EXPLAINER + OCR ("AASAN BHASHA TUTOR") ====================
/* eslint-disable no-unused-vars -- TypeScript interface method parameter names are documentation */
interface NativeAndroidBridge {
  getAppVersionInfo?: () => string;
  syncAppTheme?: (themeId: string, statusBarHex: string, isLightTheme: boolean) => string;
  setThemeMode?: (mode: string) => string;
  openSettings?: () => void;
  speakText?: (text: string, langCode?: string, rate?: number) => void;
  stopSpeaking?: () => void;
  getCustomFlashcardsJson?: () => string;
  saveCustomFlashcardsJson?: (json: string) => void;
  captureAndRecognizeAnswer?: (callbackId?: string) => void;
  captureScreenAreaOcr?: (leftRatio: number, topRatio: number, widthRatio: number, heightRatio: number) => void;
  getStudentName?: () => string;
  setStudentName?: (name: string) => void;
  openStudentProfile?: () => void;
  getTargetBoardScore?: () => number;
  setTargetBoardScore?: (score: number) => void;
  pinExamCountdownWidget?: () => string;
  pinCountdownWidget?: () => string;
  syncWidgetTargetProgress?: (doneCount: number) => void;
  syncCountdownWidget?: (payloadJson: string) => void;
  updateTopBarTargetBadge?: (done: number, total: number) => void;
  updateTopBarStreakBadge?: (days: number) => void;
  updateTopBarXpBadge?: (totalXp: number) => void;
  setFocusTimerActive?: (active: boolean) => void;
  getUpdateRouterConfigJson?: () => string;
  getDeviceOemInfo?: () => string;
  openOemStoreUpdate?: (storePackage: string, storeDeepLink: string) => void;
  isUninstallProtectionActive?: () => boolean;
  enableUninstallProtection?: (adminPinHash: string, approvalUid?: string) => void;
  requestAdminUninstallApproval?: (enteredPinOrToken: string) => boolean;
  releaseUninstallProtectionNatively?: () => void;
  // Legacy BYOB bridge methods removed (replaced by studentVaultService local AES-GCM + master cloud sync).
  getBookmarksJson?: () => string;
  getCompletedChaptersJson?: () => string;
  downloadOfficialEbook?: (ebookId: string, url: string, title?: string) => void;
  isEbookDownloaded?: (ebookId: string) => boolean;
  openDownloadedEbook?: (ebookId: string) => boolean;
  openEbookPdfSession?: (ebookId: string) => string;
  renderEbookPdfPage?: (ebookId: string, pageIndex: number, scale: number, nightMode?: boolean) => string;
  closeEbookPdfSession?: () => boolean;
  fetchOfficialBsebNotices?: () => string;
  fetchOfficialBsebNoticesAsync?: (callbackId: string) => void;
  applyOtaUpdate?: () => void;
  saveSilentPdf?: (html?: string, fileName?: string) => void;
  exportPdfReport?: (title?: string) => void;
  printActiveWebView?: (title?: string) => void;
  sharePdfFile?: (fileName?: string) => void;
  setExamMode?: (active: boolean) => void;
  enterExamLockMode?: (enableScreenPinning?: boolean, enableDnd?: boolean) => void;
  exitExamLockMode?: () => void;
  getExamEnvironmentStatus?: () => string;
  getDeviceProtectionStatus?: () => string;
  openInternetConnectivityPanel?: () => void;
  openInternetPanel?: () => void;
  openAirplaneModeSettings?: () => void;
  openDndPermissionSettings?: () => void;
  enableDndNow?: () => void;
  toggleDndMode?: () => void;
  syncCompletedTestsCount?: (count: number) => void;
  startVoiceDictation?: (callbackIdOrLang: string, langCode?: string) => void;
  stopVoiceDictation?: () => void;
  getStudentIdentityJson?: () => string;
  setStudentIdentity?: (name: string, district: string) => void;
  getGoogleAuthStateJson?: () => string;
  submitLeaderboardResult?: (resultJson: string) => void;
  fetchLeaderboard?: (callbackId: string, scope: string, district: string, eventId: string) => void;
  fetchLiveCommunityState?: (callbackId: string) => void;
  publishSectionLiveTest?: (payloadJson: string) => void;
  closeActiveLiveTest?: () => void;
  applyOnboardingWizardJson?: (wizardJson: string) => void;
  getFeatureControlsJson?: () => string;
  setFeatureControlsJson?: (json: string) => void;
}
/* eslint-enable no-unused-vars */

function getNativeBridge(): NativeAndroidBridge | undefined {
  const win = window as unknown as {
    AndroidBridge?: NativeAndroidBridge;
    NativeBridge?: NativeAndroidBridge;
  };
  return win.AndroidBridge || win.NativeBridge;
}

function triggerNativeOrBrowserPrint(jobTitle = 'AbhyasOS_Report'): void {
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

// eslint-disable-next-line no-unused-vars -- retained for bridge-audit invocation coverage of openInternetPanel
function callNativeOpenInternetPanel(): boolean {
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

// eslint-disable-next-line no-unused-vars -- retained for bridge-audit invocation coverage of toggleDndMode
function callNativeToggleDnd(): boolean {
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

function callNativePinCountdownWidget(): string {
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

function callNativeSyncCountdownWidget(payload: {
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


let lastSyncedWidgetTargetCount = -1;





const webPdfViewerAdapter: PdfViewerHostAdapter = {
  getViewer: () => state.inAppPdfViewer as InAppPdfViewerState | null,
  setViewer: (next) => {
    state.inAppPdfViewer = next;
  },
  getBridge: () => getNativeBridge(),
  isNightDefault: () => !getThemePresetMeta(resolveEffectiveThemeId(state.settings.themeMode)).isLight,
  render: () => renderApp(),
  t: (en, hi) => ui(en, hi),
  sanitizeUrl: (url) => sanitizeHttpUrl(url, ''),
};

async function openInAppPdfViewer(ebookId: string, title: string, url: string): Promise<void> {
  await openInAppPdfViewerShared(webPdfViewerAdapter, ebookId, title, url);
}

function renderInAppPdfModalHtml(): string {
  return renderInAppPdfModalHtmlShared(state.inAppPdfViewer, (en, hi) => ui(en, hi));
}

function triggerPinCountdownWidget(targetToast: 'profile' | 'settings'): void {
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

/**
 * Strip leaked ChatML/special tokens from local-model tutor replies and
 * truncate at the first stop sequence, so raw `<|im_start|>` scaffolding,
 * fake User:/System: turns, or runaway continuations never reach the UI.
 */

function explainConceptOfflineAasanBhasha(rawText: string, medium: StudyMedium): string {
  const clean = rawText.replace(/\s+/g, ' ').trim();
  const q = clean.toLowerCase();
  const isEn = medium === 'en';
  if (!clean) {
    return isEn
      ? 'Type or scan any formula, derivation, or question first, then tap "Explain Simply".'
      : 'कृपया पहले कोई सूत्र, व्युत्पत्ति या प्रश्न लिखें या 📷 Scan / OCR करें, फिर "आसान भाषा में समझाओ" दबाएँ।';
  }

  const topics: Array<{ keys: string[]; hi: string; en: string }> = [
    {
      keys: ['coulomb', 'कूलॉम', 'कूलंब', 'q1', 'q2', '1/4πε', '1/4pi'],
      hi: '💡 आसान मतलब: दो आवेश (q₁ और q₂) एक-दूसरे को खींचते या धकेलते हैं।\n\n🪜 स्टेप-बाय-स्टेप:\n1. बल (F) दोनों आवेशों के गुणनफल के समानुपाती होता है (F ∝ q₁q₂)।\n2. दूरी (r) बढ़ने पर बल तेजी से घटता है (F ∝ 1/r²)।\n3. सूत्र: F = (1 / 4πε₀) · (q₁q₂ / r²), जहाँ 1/4πε₀ = 9 × 10⁹ N·m²/C²।\n\n🏠 रोज़मर्रा का उदाहरण: जैसे दो चुंबक पास लाने पर ज़ोर से खिंचते हैं और दूर करने पर असर कम हो जाता है।\n\n🎯 BSEB टिप: सदिश रूप और ε₀ का मात्रक (C² N⁻¹ m⁻²) ज़रूर लिखें।',
      en: '💡 Simple Meaning: Two electric charges (q₁ and q₂) attract or repel each other.\n\n🪜 Step-by-Step:\n1. Force grows with charge product (F ∝ q₁q₂).\n2. Force drops rapidly with square of distance (F ∝ 1/r²).\n3. Formula: F = (1 / 4πε₀) · (q₁q₂ / r²), where 1/4πε₀ = 9 × 10⁹ N·m²/C².\n\n🏠 Real-Life Example: Just like two magnets pull strongly when close and weakly when far apart.\n\n🎯 BSEB Tip: Always write the SI unit of ε₀ (C² N⁻¹ m⁻²) for full marks.',
    },
    {
      keys: ['gauss', 'गॉस', 'flux', 'फ्लक्स', 'φ', 'q/ε'],
      hi: '💡 आसान मतलब: किसी बंद सतह से बाहर निकलने वाली कुल विद्युत क्षेत्र रेखाएँ (फ्लक्स Φ) अंदर बंद कुल आवेश पर निर्भर करती हैं।\n\n🪜 स्टेप-बाय-स्टेप:\n1. सूत्र: Φ = ∮ E·dA = q_inside / ε₀।\n2. सतह छोटी हो या बड़ी — अगर अंदर आवेश वही है तो फ्लक्स बराबर रहेगा।\n3. बाहर रखे आवेश का कुल फ्लक्स में योगदान शून्य (0) होता है।\n\n🏠 रोज़मर्रा का उदाहरण: एक जालीदार बॉक्स के अंदर बल्ब जला दें — बॉक्स छोटा हो या बड़ा, बाहर निकलने वाली कुल रोशनी बराबर होगी।\n\n🎯 BSEB टिप: अनंत लंबे तार या गोलीय खोल के लिए गॉस प्रमेय का अनुप्रयोग 5 अंकों में अक्सर आता है।',
      en: '💡 Simple Meaning: Total electric field lines (flux Φ) leaving any closed surface depends only on the charge trapped inside.\n\n🪜 Step-by-Step:\n1. Formula: Φ = ∮ E·dA = q_inside / ε₀.\n2. Surface shape or size does not change total flux.\n3. Charges outside contribute zero net flux.\n\n🏠 Real-Life Example: A bulb inside a net box emits the exact same total light whether the box is small or huge.\n\n🎯 BSEB Tip: Practice deriving E for a charged sphere or infinite wire (frequent 5-mark question).',
    },
    {
      keys: ['ohm', 'ओम', 'kirchhoff', 'किरचॉफ', 'v=ir', 'resistance', 'प्रतिरोध', 'wheatstone'],
      hi: '💡 आसान मतलब: वोल्टेज (V) करंट (I) को धक्का देता है और प्रतिरोध (R) उसे रोकता है।\n\n🪜 स्टेप-बाय-स्टेप:\n1. ओम का नियम: V = I × R (स्थिर ताप पर)।\n2. किरचॉफ प्रथम नियम (KCL): संधि पर आने वाली धारा = जाने वाली धारा (आवेश संरक्षण)।\n3. किरचॉफ द्वितीय नियम (KVL): बंद लूप में सभी विभवांतरों का योग शून्य (ऊर्जा संरक्षण)।\n\n🏠 रोज़मर्रा का उदाहरण: पानी के पाइप में प्रेशर = वोल्टेज (V), पानी का बहाव = धारा (I), और संकरा पाइप = प्रतिरोध (R)।\n\n🎯 BSEB टिप: KCL = आवेश संरक्षण और KVL = ऊर्जा संरक्षण — यह हर साल MCQ में पूछा जाता है।',
      en: '💡 Simple Meaning: Voltage (V) pushes current (I), while Resistance (R) opposes the flow.\n\n🪜 Step-by-Step:\n1. Ohm\'s Law: V = I × R (at constant temperature).\n2. Kirchhoff Current Law (KCL): Current in = Current out (charge conservation).\n3. Kirchhoff Voltage Law (KVL): Sum of voltage drops in a closed loop = 0 (energy conservation).\n\n🏠 Real-Life Example: Water pressure = Voltage, water flow = Current, narrow pipe = Resistance.\n\n🎯 BSEB Tip: Remember KCL → Charge conservation, KVL → Energy conservation (classic 1-mark MCQ).',
    },
    {
      keys: ['raoult', 'राउल्ट', 'osmotic', 'परासरण', 'colligative', 'अणुसंख्यक', 'molarity', 'मोलरता', 'molality'],
      hi: '💡 आसान मतलब: विलयन के अणुसंख्यक गुण (Colligative Properties) विलेय की प्रकृति पर नहीं, बल्कि केवल कणों की संख्या पर निर्भर करते हैं।\n\n🪜 स्टेप-बाय-स्टेप:\n1. राउल्ट का नियम: P_A = P°_A · x_A (वाष्प दाब मोल अंश के समानुपाती)।\n2. 4 मुख्य गुण: वाष्प दाब में अवनमन, क्वथनांक उन्नयन (ΔT_b = K_b·m), हिमांक अवनमन (ΔT_f = K_f·m), परासरण दाब (π = CRT)।\n3. असंगत द्रव्यमान के लिए वांट हॉफ गुणांक (i) से गुणा करें।\n\n🏠 रोज़मर्रा का उदाहरण: बर्फीली सड़कों पर नमक छिड़कने से बर्फ का हिमांक घट जाता है और बर्फ पिघल जाती है।\n\n🎯 BSEB टिप: आदर्श बनाम अनादर्श विलयन का 2-बिंदु अंतर ज़रूर याद रखें।',
      en: '💡 Simple Meaning: Colligative properties depend only on the number of solute particles, not on what chemical they are.\n\n🪜 Step-by-Step:\n1. Raoult\'s Law: P_A = P°_A · x_A.\n2. Four key properties: Relative lowering of vapour pressure, ΔT_b = K_b·m, ΔT_f = K_f·m, and Osmotic pressure π = CRT.\n3. Multiply by van\'t Hoff factor (i) for electrolytes.\n\n🏠 Real-Life Example: Sprinkling salt on icy roads lowers freezing point so ice melts.\n\n🎯 BSEB Tip: Memorize molarity (depends on temp) vs molality (independent of temp).',
    },
    {
      keys: ['nernst', 'नर्नस्ट', 'kohlrausch', 'कोलरॉश', 'faraday', 'फैराडे', 'electrochem', 'विद्युत रसायन', 'emf'],
      hi: '💡 आसान मतलब: नर्नस्ट समीकरण बताता है कि सांद्रता बदलने पर सेल का वोल्टेज (E_cell) कैसे बदलता है।\n\n🪜 स्टेप-बाय-स्टेप:\n1. 298 K पर सूत्र: E_cell = E°_cell − (0.0591 / n) log([उत्पाद]/[अभिकारक])।\n2. n = स्थानांतरित इलेक्ट्रॉनों की संख्या।\n3. फैराडे प्रथम नियम: W = Z·I·t (जमा द्रव्यमान धारा और समय के समानुपाती)।\n\n🏠 रोज़मर्रा का उदाहरण: जैसे मोबाइल बैटरी खर्च होने पर अंदर रसायन की सांद्रता घटती है और वोल्टेज धीरे-धीरे कम होने लगता है।\n\n🎯 BSEB टिप: 1 फैराडे = 96500 C और log 10 = 1 लिखकर सीधे अंक पाएँ।',
      en: '💡 Simple Meaning: Nernst equation calculates cell voltage (E_cell) at any ion concentration.\n\n🪜 Step-by-Step:\n1. At 298 K: E_cell = E°_cell − (0.0591 / n) log([Products]/[Reactants]).\n2. n = number of electrons transferred.\n3. Faraday\'s 1st Law: W = Z·I·t (mass deposited ∝ charge passed).\n\n🏠 Real-Life Example: As a battery discharges, chemical concentration drops and voltage gradually falls.\n\n🎯 BSEB Tip: Always state 1 F = 96,500 C in electrochemical numericals.',
    },
    {
      keys: ['dna', 'rna', 'replication', 'प्रतिकृति', 'transcription', 'अनुलेखन', 'translation', 'अनुवादन', 'codon', 'pcr', 'mendel', 'मेंडल'],
      hi: '💡 आसान मतलब: DNA शरीर की मास्टर रेसिपी बुक है — पहले DNA से mRNA (अनुलेखन) बनता है, फिर mRNA से प्रोटीन (अनुवादन) बनता है।\n\n🪜 स्टेप-बाय-स्टेप:\n1. DNA → DNA (प्रतिकृति / Replication — अर्ध-संरक्षी, DNA पॉलिमरेज़ 5′→3′)।\n2. DNA → mRNA (अनुलेखन / Transcription)।\n3. mRNA → प्रोटीन (अनुवादन / Translation, राइबोसोम पर; प्रारंभ कोडॉन AUG = मेथिओनिन)।\n\n🏠 रोज़मर्रा का उदाहरण: किताब (DNA) से एक पेज की फोटोकॉपी (mRNA) निकाली और उसे पढ़कर खाना (प्रोटीन) बनाया।\n\n🎯 BSEB टिप: DNA में थायमिन (T) और RNA में यूरेसिल (U) होता है — सबसे ज़्यादा पूछा जाने वाला सवाल!',
      en: '💡 Simple Meaning: DNA is the master recipe book — copied into mRNA (Transcription) and read to build Proteins (Translation).\n\n🪜 Step-by-Step:\n1. DNA → DNA (Semiconservative Replication via DNA polymerase 5′→3′).\n2. DNA → mRNA (Transcription).\n3. mRNA → Protein (Translation on ribosomes; start codon AUG).\n\n🏠 Real-Life Example: Photocopying one recipe page (mRNA) from a library book (DNA) to cook a dish (Protein).\n\n🎯 BSEB Tip: Remember A=T, G≡C in DNA, whereas RNA uses Uracil (U) instead of Thymine (T).',
    },
    {
      keys: ['derivative', 'अवकलन', 'differentiation', 'integration', 'समाकलन', '∫', 'dy/dx', 'matrix', 'आव्यूह', 'determinant', 'सारणिक', 'vector', 'probability', 'प्रायिकता'],
      hi: '💡 आसान मतलब: अवकलन (dy/dx) तुरंत बदलाव की दर (ढाल/गति) बताता है, जबकि समाकलन (∫) छोटे-छोटे हिस्सों को जोड़कर कुल क्षेत्रफल निकालता है।\n\n🪜 स्टेप-बाय-स्टेप:\n1. घात नियम (अवकलन): d/dx (xⁿ) = n·xⁿ⁻¹।\n2. घात नियम (समाकलन): ∫ xⁿ dx = xⁿ⁺¹/(n+1) + C (n ≠ −1)।\n3. आव्यूह में |A| ≠ 0 होने पर ही प्रतिलोम A⁻¹ = adj(A)/|A| निकलता है।\n\n🏠 रोज़मर्रा का उदाहरण: बाइक का स्पीडोमीटर = अवकलन (उस पल की गति), और कुल तय दूरी (ओडोमीटर) = समाकलन।\n\n🎯 BSEB टिप: अनिश्चित समाकलन में "+ C" लिखना कभी न भूलें — इससे पूरा 1 अंक बचता है!',
      en: '💡 Simple Meaning: Differentiation (dy/dx) finds instant rate of change (slope), while Integration (∫) adds tiny pieces to get total area.\n\n🪜 Step-by-Step:\n1. Power rule (Derivative): d/dx (xⁿ) = n·xⁿ⁻¹.\n2. Power rule (Integral): ∫ xⁿ dx = xⁿ⁺¹/(n+1) + C (n ≠ −1).\n3. Inverse Matrix exists only if |A| ≠ 0: A⁻¹ = adj(A)/|A|.\n\n🏠 Real-Life Example: A bike speedometer shows derivative (instant speed), while the odometer shows integral (total distance).\n\n🎯 BSEB Tip: Never forget "+ C" in indefinite integrals!',
    },
    {
      keys: ['sn1', 'sn2', 'aldol', 'एल्डोल', 'cannizzaro', 'कैनिजारो', 'reimer', 'kolbe', 'hoffmann', 'गैब्रियल', 'organic', 'कार्बनिक'],
      hi: '💡 आसान मतलब: ऑर्गेनिक अभिक्रियाओं को रटने की बजाय "कहाँ से बॉन्ड टूटा और कौन-सा समूह जुड़ा" बस यह ट्रिक याद रखें।\n\n🪜 स्टेप-बाय-स्टेप:\n1. SN1 (2 चरण, कार्बधनायन मध्यवर्ती, 3° > 2° > 1°) बनाम SN2 (1 चरण, उल्टा विन्यास, 1° > 2° > 3°)।\n2. एल्डोल संघनन: α-H वाले एल्डिहाइड/कीटोन + तनु NaOH।\n3. कैनिजारो अभिक्रिया: बिना α-H वाले एल्डिहाइड (HCHO, C₆H₅CHO) + सांद्र NaOH → एल्कोहॉल + अम्ल लवण।\n\n🏠 रोज़मर्रा का उदाहरण: SN1 = पहले सीट खाली हुई फिर नया व्यक्ति बैठा; SN2 = एक तरफ से धक्का देकर तुरंत जगह बदली।\n\n🎯 BSEB टिप: अभिक्रिया के तीर के ऊपर अभिकर्मक (तनु/सांद्र NaOH, ताप) ज़रूर लिखें।',
      en: '💡 Simple Meaning: Instead of memorizing reactions blindly, track which bond breaks and which reagent attacks.\n\n🪜 Step-by-Step:\n1. SN1 (2 steps, carbocation, 3° > 2° > 1°) vs SN2 (1 step, inversion, 1° > 2° > 3°).\n2. Aldol condensation requires α-hydrogen + dilute NaOH.\n3. Cannizzaro reaction needs NO α-hydrogen (e.g. HCHO, benzaldehyde) + conc. NaOH → alcohol + salt.\n\n🏠 Real-Life Example: SN1 is waiting for a chair to empty first; SN2 is a backside swap in one step.\n\n🎯 BSEB Tip: Always write reagent conditions (dil./conc. NaOH, heat) above the reaction arrow.',
    },
  ];

  for (const item of topics) {
    if (item.keys.some((k) => q.includes(k))) {
      return isEn ? item.en : item.hi;
    }
  }

  const hasFormula = /[=∝∫∑√±^²³λΩμπεΔΦ]|\/|\*/.test(clean);
  const shortPreview = clean.length > 140 ? `${clean.slice(0, 140)}…` : clean;
  if (containsUrduScript(clean)) {
    return (
      `💡 آسان اردو میں مطلب:\n"${shortPreview}"\n\n` +
      `🪜 مرحلہ وار سمجھیں:\n` +
      `1. سب سے پہلے سوال کے اصل موضوع، مصنف/شاعر یا مرکزی خیال کی شناخت کریں۔\n` +
      `2. اہم اصطلاحات اور مثالوں کو سادہ 2 تا 3 جملوں میں جوڑیں۔\n` +
      `3. BSEB امتحان میں صاف خوشخط اور نکات (Points) میں جواب لکھیں۔\n\n` +
      `🎯 بورڈ ٹپ: اہم الفاظ کو خط کشیدہ (Underline) کریں تاکہ پورے نمبر ملیں۔`
    );
  }
  if (isEn) {
    return (
      `💡 Simple Meaning:\n"${shortPreview}"\n\n` +
      `🪜 Step-by-Step Logic:\n` +
      `1. Identify what is given and what is being asked${hasFormula ? ' (list each symbol in the formula with its SI unit)' : ''}.\n` +
      `2. Connect the key NCERT principle or rule behind this term.\n` +
      `3. Substitute values step by step and box your final answer clearly.\n\n` +
      `🏠 Everyday Analogy:\nBreak this concept into "Cause → Process → Result", just like following a 3-step recipe so you never have to cram.\n\n` +
      `🎯 BSEB Exam Tip:\nWrite the definition in 2 crisp lines, underline keywords, and add a neat formula or labelled sketch.`
    );
  }
  return (
    `💡 आसान भाषा में मतलब:\n"${shortPreview}"\n\n` +
    `🪜 स्टेप-बाय-स्टेप समझें:\n` +
    `1. सबसे पहले पहचानें कि प्रश्न/विषय में क्या दिया है और क्या निकालना है${hasFormula ? ' (सूत्र के हर प्रतीक का नाम व SI मात्रक अलग लिखें)' : ''}।\n` +
    `2. इसके पीछे का मुख्य NCERT नियम या सिद्धांत 1–2 पंक्तियों में जोड़ें।\n` +
    `3. हर चरण साफ़-साफ़ लिखकर अंतिम उत्तर को बॉक्स में बंद करें।\n\n` +
    `🏠 रोज़मर्रा का उदाहरण:\nकिसी भी कठिन टॉपिक को "कारण → प्रक्रिया → परिणाम" इन 3 हिस्सों में बाँट लें — रटने की ज़रूरत नहीं पड़ेगी।\n\n` +
    `🎯 BSEB बोर्ड टिप:\nमुख्य शब्दों को अंडरलाइन करें और जहाँ संभव हो वहाँ सूत्र या छोटा नामांकित चित्र ज़रूर बनाएँ।`
  );
}


async function openFormulaPocketSheet(subjectId?: string, unitId = 'all'): Promise<void> {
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
function registerNativeAiCallbacks(): void {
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
    void openFormulaPocketSheet(subjectId, unitId);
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

function createNativeNoticeFetcher(bridge: NativeAndroidBridge | null | undefined): (() => Promise<string>) | undefined {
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

function renderBoardAnalysisHtml(): string {
  if (!isFeatureActive('practice_tests')) return '';
  const examPackUi = getExamPackUiModule();
  if (!examPackUi) return renderExamPackUiLoadingHtml();
  return examPackUi.renderAnalysisDashboardHtml({
    isEn: state.settings.studyMedium === 'en',
    scope: 'board',
    attempts: loadAttempts(),
    completedKeys: Object.keys(state.completedChapters),
    titleEn: 'Board Test Analysis',
    titleHi: 'बोर्ड टेस्ट विश्लेषण',
  });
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
  const studentDisplay = getDisplayStudentName();
  const unreadNotices = getTotalUnreadNoticesCount();
  const visibleBookmarks = state.bookmarks.filter((bm) => isSubjectEnabled(bm.subjectId));
  const drawerClassLabel =
    normalizeProfileGoalCategory(state.settings.goalCategory) === 'competitive'
      ? ui('Competitive · NEET/JEE', 'प्रतियोगी · NEET/JEE')
      : ui(`Class ${normalizeProfileClassLevel(state.settings.classLevel)}`, `कक्षा ${normalizeProfileClassLevel(state.settings.classLevel)}`);
  const mediumText = `${drawerClassLabel} · ${state.settings.studyMedium === 'en' ? `Target ${state.settings.targetBoardScore || 90}%+ · English Medium` : `लक्ष्य ${state.settings.targetBoardScore || 90}%+ · हिंदी माध्यम`}`;

  return `
    <div class="nav-drawer-backdrop ${state.navDrawerOpen ? 'open' : ''} no-print" id="navDrawerBackdrop" aria-hidden="${state.navDrawerOpen ? 'false' : 'true'}">
      <aside class="nav-drawer-panel" role="dialog" aria-label="${ui('Navigation Menu', 'नेविगेशन मेन्यू')}">
        <div class="nav-drawer-head">
          <button type="button" class="nav-drawer-profile nav-drawer-profile-btn" id="btnNavDrawerProfileCard" aria-label="${ui('Open Student Profile', 'विद्यार्थी प्रोफ़ाइल खोलें')}">
            ${renderStudentAvatarSvg(state.settings.studentAvatar || 'scholar', 'sm')}
            <div style="min-width:0;flex:1;text-align:left;">
              <div class="nav-drawer-name">${esc(studentDisplay)}</div>
              <div class="nav-drawer-meta">${esc(mediumText)}</div>
            </div>
            <span class="nav-drawer-profile-edit">›</span>
          </button>
          <button type="button" class="btn btn-sm" id="btnCloseNavDrawer" aria-label="${ui('Close Menu', 'मेन्यू बंद करें')}">✕</button>
        </div>

        ${renderClassSwitchChipsHtml()}

        <div class="nav-drawer-body">
          <div class="nav-drawer-section-label">${ui('Study tools', 'अध्ययन उपकरण')}</div>
          <div class="drawer-study-grid">
            <button type="button" class="nav-drawer-item" data-tab="dashboard">${ui('Dashboard', 'डैशबोर्ड')}</button>
            <button type="button" class="nav-drawer-item" data-tab="notes">${ui('Revision notes', 'रिविज़न नोट्स')}</button>
            <button type="button" class="nav-drawer-item" data-tab="tests">${ui('CBT / Quiz', 'सीबीटी / क्विज़')}</button>
            <button type="button" class="nav-drawer-item" data-tab="revision">${ui('Quick Revision', 'त्वरित रिविज़न')}</button>
          </div>
          ${renderNavDrawerCloudSectionHtml(buildFirebaseUiCtx())}

          <div class="nav-drawer-section-label">${ui('Notices', 'सूचनाएँ')}</div>

          <button type="button" class="nav-drawer-item" id="btnNavDrawerNotices">
            <span class="nav-drawer-item-left">
              <span class="nav-drawer-ico">🔔</span>
              <span>${ui('Official Board & Exam Notices', 'आधिकारिक बोर्ड व परीक्षा सूचनाएँ')}</span>
            </span>
            <span class="nav-drawer-item-meta ${unreadNotices > 0 ? 'alert' : ''}">
              ${unreadNotices > 0 ? `${unreadNotices} ${ui('new', 'नई')}` : isNoticeAutofetchActive() ? ui('Live', 'लाइव') : ui('9–12 / Exam', '9–12 / परीक्षा')}
            </span>
          </button>

          <div class="nav-drawer-section-label">${ui('Account & Study Tools', 'खाता एवं अध्ययन उपकरण')}</div>

          <button type="button" class="nav-drawer-item" id="btnNavDrawerTestHistory">
            <span class="nav-drawer-item-left">
              <span class="nav-drawer-ico">📊</span>
              <span>${ui('Test History & Analytics', 'टेस्ट इतिहास व विश्लेषण')}</span>
            </span>
            <span class="nav-drawer-item-meta">${(state.analytics.history || []).length} ${ui('Tests', 'टेस्ट')}</span>
          </button>

          ${isFeatureActive('bookmarks_notes') ? `<button type="button" class="nav-drawer-item" id="btnNavDrawerToggleBookmarks" aria-expanded="${state.navDrawerBookmarksOpen ? 'true' : 'false'}">
            <span class="nav-drawer-item-left">
              <span class="nav-drawer-ico">🔖</span>
              <span>${ui('Saved Bookmarks & Pinned Topics', 'सहेजे बुकमार्क व पिन टॉपिक')}</span>
            </span>
            <span class="nav-drawer-item-meta">${visibleBookmarks.length + state.pinnedTopics.filter((pt) => isSubjectEnabled(pt.subjectId)).length} ${state.navDrawerBookmarksOpen ? '▴' : '▾'}</span>
          </button>` : ''}

          ${
            state.navDrawerBookmarksOpen
              ? `<div class="nav-drawer-bookmarks">
                  ${
                    visibleBookmarks.length === 0 && state.pinnedTopics.filter((pt) => isSubjectEnabled(pt.subjectId)).length === 0
                      ? `<div style="padding:8px;font-size:11.8px;color:var(--muted);">${ui('No bookmarks or pinned topics yet. Tap 🔖 Pin Topic or ☆ Bookmark inside any NCERT chapter to save it here.', 'अभी कोई बुकमार्क या पिन टॉपिक नहीं है। किसी भी NCERT अध्याय में 🔖 पिन करें दबाकर सहेजें।')}</div>`
                      : `
                        ${state.pinnedTopics
                          .filter((pt) => isSubjectEnabled(pt.subjectId))
                          .slice(0, 12)
                          .map(
                            (pt) => `
                              <button type="button" class="nav-drawer-bm-btn" data-jump-pinned-sub="${esc(pt.subjectId)}" data-jump-pinned-ch="${pt.chapterId}" data-jump-pinned-idx="${pt.topicIdx}">
                                <span style="font-weight:700;">📌 ${esc(pt.topicTitle)}</span>
                                <span class="nav-drawer-bm-sub">${esc(pt.subjectName)} · Ch ${pt.chapterId}</span>
                              </button>
                            `,
                          )
                          .join('')}
                        ${visibleBookmarks
                          .map(
                            (bm) => `
                              <button type="button" class="nav-drawer-bm-btn" data-nav-bm-sub="${esc(bm.subjectId)}" data-nav-bm-ch="${bm.chapterId}">
                                <span style="font-weight:700;">★ Ch ${bm.chapterId}. ${esc(bm.chapterTitle)}</span>
                                <span class="nav-drawer-bm-sub">${esc(bm.subjectHindi)}</span>
                              </button>
                            `,
                          )
                          .join('')}
                      `
                  }
                </div>`
              : ''
          }

          <button type="button" class="nav-drawer-item" id="btnNavDrawerSettings">
            <span class="nav-drawer-item-left">
              <span class="nav-drawer-ico">⚙</span>
              <span>${ui('Settings', 'सेटिंग्स')}</span>
            </span>
            <span class="nav-drawer-item-meta">→</span>
          </button>
        </div>

        <div class="nav-drawer-footer">
          ${renderAbhyasOsLogoHtml({ size: 28, showWordmark: true, compact: true })}
          <span>${esc(`AbhyasOS · ${state.appVersion.versionName ? `v${state.appVersion.versionName.replace(/^[vV]/, '')}` : 'v2026.12.x'} · Build ${state.appVersion.versionCode || state.appVersion.otaBundleVersion || '—'}`)}</span>
        </div>
      </aside>
    </div>
  `;
}

function renderPreExamIntegrityModalHtml(): string {
  if (state.tab === 'revision') return '';
  const s = state.pendingExamSession;
  const sp = state.pendingSprintLaunch;
  if (!s && !sp) return '';
  const env = state.examEnvStatus;
  const examTitle = s ? s.title : sp!.title;

  const mcqCount = s ? s.mcqs.length : 10;
  const shortCount = s ? s.shortQuestions.length : 0;
  const longCount = s ? s.longQuestions.length : 0;
  const totalQ = mcqCount + shortCount + longCount;
  const mcqCap = s ? Math.min(mcqCount, Math.max(1, s.mcqChoiceCap || mcqCount)) : 10;
  const shortCap = s ? Math.min(shortCount, Math.max(0, s.shortChoiceCap || shortCount)) : 0;
  const longCap = s ? Math.min(longCount, Math.max(0, s.longChoiceCap || longCount)) : 0;
  const totalMarks = mcqCap * 1 + shortCap * 2 + longCap * 5;

  const durationLabel = s
    ? s.durationMinutes > 0
      ? s.durationMinutes >= 60
        ? `${Math.floor(s.durationMinutes / 60)}h ${s.durationMinutes % 60 ? `${s.durationMinutes % 60}m` : ''}`.trim()
        : `${s.durationMinutes} min`
      : ui('Untimed', 'असीमित')
    : '5 min';

  const markingLabel = ui(`${totalMarks} Marks · No -ve`, `${totalMarks} अंक · कोई -ve नहीं`);

  const sectionPartsEn: string[] = [];
  const sectionPartsHi: string[] = [];
  if (mcqCount > 0) {
    sectionPartsEn.push(mcqCap < mcqCount ? `Section A: any <strong>${mcqCap} of ${mcqCount} MCQs</strong> (1M)` : `Section A: <strong>${mcqCount} MCQs</strong> (1M)`);
    sectionPartsHi.push(mcqCap < mcqCount ? `खंड A: <strong>${mcqCount} में से कोई ${mcqCap} MCQ</strong> (1M)` : `खंड A: <strong>${mcqCount} MCQ</strong> (1M)`);
  }
  if (shortCount > 0) {
    sectionPartsEn.push(shortCap < shortCount ? `Section B: any <strong>${shortCap} of ${shortCount} Short</strong> (2M)` : `Section B: <strong>${shortCount} Short</strong> (2M)`);
    sectionPartsHi.push(shortCap < shortCount ? `खंड B: <strong>${shortCount} में से ${shortCap} लघु</strong> (2M)` : `खंड B: <strong>${shortCount} लघु</strong> (2M)`);
  }
  if (longCount > 0) {
    sectionPartsEn.push(longCap < longCount ? `Section C: any <strong>${longCap} of ${longCount} Long</strong> (5M)` : `Section C: <strong>${longCount} Long</strong> (5M)`);
    sectionPartsHi.push(longCap < longCount ? `खंड C: <strong>${longCount} में से ${longCap} दीर्घ</strong> (5M)` : `खंड C: <strong>${longCount} दीर्घ</strong> (5M)`);
  }
  const patternCopy = ui(
    `${sectionPartsEn.join(' · ')}. Attempt caps are strictly enforced with zero negative marking.`,
    `${sectionPartsHi.join(' · ')}। प्रश्न सीमा सख्ती से लागू रहेगी और कोई ऋणात्मक अंकन नहीं है।`,
  );

  const readyLabel = ui('✓ Ready', '✓ तैयार');
  const tapLabel = ui('Tap to Set', 'सेट करें');

  const offlineReady = !env.isOnline;
  const dndReady = env.dndActive || (state.examLockDnd && (env.dndGranted || !env.isNativeAndroid));
  const pinReady = env.screenPinned || state.examLockPinning;
  const immersiveReady = env.fullscreenActive || state.examLockImmersive;
  const ackChecked = state.examInstructionsAck;

  const shieldSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>`;
  const wifiOffSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="2" y1="2" x2="22" y2="22"/><path d="M8.5 16.5a5 5 0 0 1 7 0"/><path d="M2 8.82a15 15 0 0 1 4.17-2.65"/><path d="M10.66 5c4.01-.36 8.14.9 11.34 3.76"/><path d="M16.85 11.25a10 10 0 0 1 2.22 1.68"/><path d="M5 13a10 10 0 0 1 5.24-2.76"/><line x1="12" y1="20" x2="12.01" y2="20"/></svg>`;
  const bellOffSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.7 3A6 6 0 0 1 18 8a21.3 21.3 0 0 0 .6 5"/><path d="M17 17H3s3-2 3-9a4.67 4.67 0 0 1 .3-1.7"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><line x1="2" y1="2" x2="22" y2="22"/></svg>`;
  const lockSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`;
  const screenSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`;
  const clipboardSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="2" width="8" height="4" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M9 12h6"/><path d="M9 16h6"/></svg>`;

  return `
    <div class="modal-backdrop open exam-precheck-backdrop no-print" id="examPreCheckBackdrop" role="dialog" aria-modal="true" aria-label="${ui('Exam Protection & Lock Shield', 'परीक्षा सुरक्षा व लॉक शील्ड')}">
      <div class="modal-sheet exam-precheck-modal">
        <div class="precheck-header">
          <div class="precheck-shield-badge" aria-hidden="true">${shieldSvg}</div>
          <div class="precheck-header-copy">
            <h2 class="precheck-title">${ui('Exam Protection & Lock Shield', 'परीक्षा सुरक्षा व लॉक शील्ड')}</h2>
            <p class="precheck-subtitle">${esc(examTitle)}</p>
          </div>
          <button type="button" class="precheck-close-btn" id="btnClosePreExamCheck" aria-label="${ui('Close', 'बंद करें')}">✕</button>
        </div>

        <div class="precheck-blueprint-strip" aria-label="${ui('Exam Blueprint', 'परीक्षा रूपरेखा')}">
          <div class="precheck-bp-pill">
            <span class="precheck-bp-lbl">${ui('Total Questions', 'कुल प्रश्न')}</span>
            <span class="precheck-bp-val">${totalQ} ${ui('Qs', 'प्रश्न')}</span>
          </div>
          <div class="precheck-bp-pill">
            <span class="precheck-bp-lbl">${ui('Duration', 'अवधि')}</span>
            <span class="precheck-bp-val">${durationLabel}</span>
          </div>
          <div class="precheck-bp-pill">
            <span class="precheck-bp-lbl">${ui('Marking Scheme', 'अंकन योजना')}</span>
            <span class="precheck-bp-val">${markingLabel}</span>
          </div>
        </div>

        <div class="exam-precheck-body">
          <div class="precheck-grid-2x2" role="group" aria-label="${ui('Protection Controls', 'सुरक्षा नियंत्रण')}">
            <button type="button" class="precheck-tile-btn ${offlineReady ? 'is-ready' : 'is-pending'}" id="btnPreExamTileOffline">
              <div class="precheck-tile-top">
                <span class="precheck-tile-ico-badge ${offlineReady ? 'ready' : 'pending'}">${wifiOffSvg}</span>
                <span class="precheck-tile-state ${offlineReady ? 'ready' : 'pending'}">${offlineReady ? readyLabel : tapLabel}</span>
              </div>
              <div class="precheck-tile-title">${ui('Offline Mode', 'ऑफ़लाइन मोड')}</div>
              <div class="precheck-tile-meta">${offlineReady ? ui('Airplane / Offline', 'ऑफ़लाइन सुरक्षित') : ui('Pause Wi-Fi & Data', 'इंटरनेट बंद करें')}</div>
            </button>

            <button type="button" class="precheck-tile-btn ${dndReady ? 'is-ready' : 'is-pending'}" id="btnPreExamTileDnd">
              <div class="precheck-tile-top">
                <span class="precheck-tile-ico-badge ${dndReady ? 'ready' : 'pending'}">${bellOffSvg}</span>
                <span class="precheck-tile-state ${dndReady ? 'ready' : 'pending'}">${dndReady ? readyLabel : tapLabel}</span>
              </div>
              <div class="precheck-tile-title">${ui('Mute Alerts (DND)', 'अलर्ट म्यूट (DND)')}</div>
              <div class="precheck-tile-meta">${dndReady ? ui('Do Not Disturb On', 'DND सक्रिय') : ui('Silence Popups', 'नोटिफिकेशन रोकें')}</div>
            </button>

            <button type="button" class="precheck-tile-btn ${pinReady ? 'is-ready' : 'is-pending'}" id="btnPreExamTilePin">
              <div class="precheck-tile-top">
                <span class="precheck-tile-ico-badge ${pinReady ? 'ready' : 'pending'}">${lockSvg}</span>
                <span class="precheck-tile-state ${pinReady ? 'ready' : 'pending'}">${pinReady ? readyLabel : tapLabel}</span>
              </div>
              <div class="precheck-tile-title">${ui('App Screen Pin', 'ऐप स्क्रीन पिन')}</div>
              <div class="precheck-tile-meta">${pinReady ? ui('Screen Lock Armed', 'स्क्रीन लॉक तैयार') : ui('Lock to Exam App', 'ऐप लॉक चालू करें')}</div>
            </button>

            <button type="button" class="precheck-tile-btn ${immersiveReady ? 'is-ready' : 'is-pending'}" id="btnPreExamTileImmersive">
              <div class="precheck-tile-top">
                <span class="precheck-tile-ico-badge ${immersiveReady ? 'ready' : 'pending'}">${screenSvg}</span>
                <span class="precheck-tile-state ${immersiveReady ? 'ready' : 'pending'}">${immersiveReady ? readyLabel : tapLabel}</span>
              </div>
              <div class="precheck-tile-title">${ui('Immersive View', 'फ़ुलस्क्रीन व्यू')}</div>
              <div class="precheck-tile-meta">${immersiveReady ? ui('System Bars Hidden', 'सिस्टम बार छिपे') : ui('Hide Status & Nav', 'बार छिपाएँ')}</div>
            </button>
          </div>

          ${
            state.examOfflineHelpVisible
              ? `<div class="precheck-web-guide">
                   <span>${ui(
                     'Swipe down your status bar to enable Airplane Mode or turn off Wi-Fi/Data. Exams work 100% offline.',
                     'स्टेटस बार नीचे खींचकर एयरप्लेन मोड या Wi-Fi/डेटा बंद करें। सभी परीक्षाएँ 100% ऑफ़लाइन चलती हैं।',
                   )}</span>
                   <button type="button" class="precheck-recheck-link" id="btnPreExamRecheckNet">↻ ${ui('Recheck', 'पुनः जांचें')}</button>
                 </div>`
              : ''
          }

          <div class="precheck-instructions-card" role="region" aria-label="${ui('Official CBT Exam Instructions', 'आधिकारिक CBT परीक्षा निर्देश')}">
            <div class="precheck-instructions-head">
              <span class="precheck-instructions-title">${clipboardSvg}<span>${ui('Exam Mode Instructions', 'परीक्षा मोड निर्देश')}</span></span>
              <span class="precheck-instructions-hint">${ui('Official CBT Rules', 'आधिकारिक CBT नियम')}</span>
            </div>
            <div class="precheck-instructions-scroll">
              <div class="precheck-rule-row">
                <span class="precheck-rule-num">1</span>
                <div class="precheck-rule-copy"><strong>${ui('BSEB Pattern & Attempt Cap:', 'BSEB पैटर्न व प्रश्न सीमा:')}</strong> ${patternCopy}</div>
              </div>
              <div class="precheck-rule-row">
                <span class="precheck-rule-num">2</span>
                <div class="precheck-rule-copy">
                  <strong>${ui('CBT Palette Color Guide:', 'CBT पैलेट रंग मार्गदर्शिका:')}</strong>
                  <div class="precheck-palette-guide">
                    <span class="precheck-pal-item"><span class="precheck-pal-dot not-visited"></span>${ui('Not Visited', 'अदेखा')}</span>
                    <span class="precheck-pal-item"><span class="precheck-pal-dot unanswered"></span>${ui('Unanswered', 'अनुत्तरित')}</span>
                    <span class="precheck-pal-item"><span class="precheck-pal-dot answered"></span>${ui('Answered', 'उत्तरित')}</span>
                    <span class="precheck-pal-item"><span class="precheck-pal-dot marked"></span>${ui('Marked for Review', 'समीक्षा हेतु')}</span>
                  </div>
                </div>
              </div>
              <div class="precheck-rule-row">
                <span class="precheck-rule-num">3</span>
                <div class="precheck-rule-copy"><strong>${ui('Subjective Input & AI Grading:', 'सब्जेक्टिव उत्तर व AI मूल्यांकन:')}</strong> ${ui('2M/5M answers accept <strong>Photo Scan (OCR)</strong>, <strong>Voice Dictation</strong>, or <strong>Text</strong>. Automated AI evaluation & full analytics appear immediately upon submission.', '2M/5M उत्तरों में <strong>फ़ोटो स्कैन (OCR)</strong>, <strong>वॉइस डिक्टेशन</strong> या <strong>टेक्स्ट</strong> लिखें। सबमिट करते ही स्वचालित AI मूल्यांकन व संपूर्ण विश्लेषण दिखेगा।')}</div>
              </div>
              <div class="precheck-rule-row">
                <span class="precheck-rule-num">4</span>
                <div class="precheck-rule-copy"><strong>${ui('Anti-Cheat Integrity Rule:', 'एंटी-चीट अखंडता नियम:')}</strong> ${ui('Screenshots & screen recording are blocked. Leaving the exam screen or opening other apps logs a focus warning and <strong>auto-submits on the 3rd switch</strong>.', 'स्क्रीनशॉट व स्क्रीन रिकॉर्डिंग ब्लॉक रहेंगे। परीक्षा स्क्रीन छोड़ने या अन्य ऐप खोलने पर चेतावनी दर्ज होगी और <strong>तीसरी बार ऐप बदलने पर परीक्षा स्वतः सबमिट</strong> हो जाएगी।')}</div>
              </div>
            </div>
          </div>
        </div>

        <div class="precheck-footer">
          <label class="precheck-ack-row ${ackChecked ? 'is-checked' : ''}" for="chkPreExamAck">
            <input type="checkbox" class="precheck-ack-input" id="chkPreExamAck" ${ackChecked ? 'checked' : ''} />
            <span>${ui('I have read the exam instructions', 'मैंने परीक्षा के सभी निर्देश पढ़ लिए हैं')}</span>
          </label>
          <button type="button" class="precheck-primary-cta" id="btnStartLockedExam" ${ackChecked ? '' : 'disabled'}>
            ${shieldSvg}<span>${ui('Enable Protections & Start Exam', 'सुरक्षा सक्रिय करें व परीक्षा शुरू करें')}</span>
          </button>
          <button type="button" class="precheck-secondary-text-btn" id="btnStartWithoutLock" ${ackChecked ? '' : 'disabled'}>
            ${ui('Start Without Lock', 'बिना लॉक शुरू करें')}
          </button>
        </div>
      </div>
    </div>
  `;
}

function getScoreTierMeta(pct: number): { cls: 'high' | 'mid' | 'low'; label: string } {
  if (pct >= 80) return { cls: 'high', label: ui('Excellent', 'उत्कृष्ट') };
  if (pct >= 60) return { cls: 'mid', label: ui('Good', 'अच्छा') };
  return { cls: 'low', label: ui('Needs Review', 'सुधार आवश्यक') };
}

function formatHistoryTimestamp(entry: TestHistoryEntry): string {
  if (entry.timestampIso) {
    try {
      const d = new Date(entry.timestampIso);
      if (!Number.isNaN(d.getTime())) {
        return d.toLocaleDateString(state.settings.studyMedium === 'en' ? 'en-IN' : 'hi-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }) + ' · ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      }
    } catch {
      // fallback to date
    }
  }
  return entry.date || '';
}


function computeEntryCapStats(entry: TestHistoryEntry) {
  const snap = entry.reviewSnapshot;
  const cC = entry.correctCount ?? entry.mcqEarned ?? 0;
  const wC = entry.wrongCount ?? Math.max(0, (entry.mcqMax || 0) - (entry.mcqEarned || 0));
  const mcqCap = Number(entry.choiceCapTotal || snap?.mcqChoiceCap || entry.mcqMax || cC + wC);
  const shortCapCnt = Math.round(Number(snap?.shortChoiceCap || (entry.shortMax || 0) / 2));
  const longCapCnt = Math.round(Number(snap?.longChoiceCap || (entry.longMax || 0) / 5));
  const capTotal = Math.max(1, mcqCap + shortCapCnt + longCapCnt);
  const poolTotal = Math.max(
    capTotal,
    Number(
      entry.totalQuestions ||
        (snap ? (snap.mcqs?.length || 0) + (snap.shortQuestions?.length || 0) + (snap.longQuestions?.length || 0) : capTotal),
    ),
  );
  const attemptedItems = snap
    ? Object.keys(snap.mcqAnswers || {}).length +
      Object.values(snap.shortDrafts || {}).filter((v) => String(v || '').trim().length > 0).length +
      Object.values(snap.longDrafts || {}).filter((v) => String(v || '').trim().length > 0).length
    : entry.questionsAttempted ?? cC + wC;
  const mcqAttempted = snap ? Object.keys(snap.mcqAnswers || {}).length : Math.min(mcqCap, Math.max(0, cC + wC));
  const capLeft = Math.max(0, capTotal - attemptedItems);
  const rawPoolLeft = entry.unattemptedCount ?? Math.max(0, poolTotal - attemptedItems);
  return { cC, wC, capTotal, poolTotal, mcqCap, mcqAttempted, attemptedItems, capLeft, rawPoolLeft };
}


// Test-history review & analytics modals render lazily (main.ts module split
// 2.7, docs/MAIN-TS-MODULE-SPLIT-PLAN.md): the views live in
// ./ui/testHistoryModals.ts. The wrappers keep the original sync signatures and
// only trigger the import while the test-history hub is visible, so the
// default dashboard first paint never loads the chunk; a loading placeholder
// shows meanwhile and the shell re-renders once the chunk arrives. A failed
// import is retried on the next render/click.
export type TestHistoryModalsShellFns = {
  computeEntryCapStats: typeof computeEntryCapStats;
  formatDurationShort: typeof formatDurationShort;
  formatHalfMark: typeof formatHalfMark;
  formatHistoryTimestamp: typeof formatHistoryTimestamp;
  getScoreTierMeta: typeof getScoreTierMeta;
  getVisibleSubjects: typeof getVisibleSubjects;
  isLiveHistoryEntry: typeof isLiveHistoryEntry;
  isSubjectEnabled: typeof isSubjectEnabled;
  requestLaunchExamSession: typeof requestLaunchExamSession;
  resolveSubjPoints: typeof resolveSubjPoints;
  resolveSubjQuestion: typeof resolveSubjQuestion;
  startCustomTest: typeof startCustomTest;
  triggerCompletionPop: typeof triggerCompletionPop;
  ui: typeof ui;
  useEnglishFor: typeof useEnglishFor;
};

function testHistoryModalsDeps(): TestHistoryModalsDeps {
  return {
    computeEntryCapStats,
    formatDurationShort,
    formatHalfMark,
    formatHistoryTimestamp,
    getScoreTierMeta,
    getVisibleSubjects,
    isLiveHistoryEntry,
    isSubjectEnabled,
    requestLaunchExamSession,
    resolveSubjPoints,
    resolveSubjQuestion,
    startCustomTest,
    triggerCompletionPop,
    state,
    ui,
    useEnglishFor,
  };
}

let testHistoryModalsModule: typeof import('./ui/testHistoryModals') | null = null;
let testHistoryModalsModuleLoading = false;
let testHistoryModalsModuleError = false;
let testHistoryModalsImport: Promise<typeof import('./ui/testHistoryModals')> | null = null;

function importTestHistoryModalsModule(): Promise<typeof import('./ui/testHistoryModals')> {
  if (testHistoryModalsModule) return Promise.resolve(testHistoryModalsModule);
  if (!testHistoryModalsImport) {
    testHistoryModalsImport = import('./ui/testHistoryModals')
      .then((mod) => {
        testHistoryModalsModule = mod;
        return mod;
      })
      .finally(() => {
        testHistoryModalsImport = null;
      });
  }
  return testHistoryModalsImport;
}

function getTestHistoryModalsModule(): typeof import('./ui/testHistoryModals') | null {
  if (!testHistoryModalsModule && !testHistoryModalsModuleLoading && !testHistoryModalsModuleError) {
    testHistoryModalsModuleLoading = true;
    void importTestHistoryModalsModule()
      .catch(() => {
        testHistoryModalsModuleError = true;
      })
      .finally(() => {
        testHistoryModalsModuleLoading = false;
        if ((testHistoryModalsModule || testHistoryModalsModuleError) && state.testHistoryHubOpen) renderApp();
      });
  }
  return testHistoryModalsModule;
}

/** Retry the failed test-history chunk import. */
function retryTestHistoryModalsModule(): void {
  testHistoryModalsModuleError = false;
  renderApp();
}

function renderTestHistoryModalsLoadingHtml(): string {
  const failed = testHistoryModalsModuleError;
  const title = failed ? `⚠ ${ui('Could not load test history', 'टेस्ट इतिहास लोड नहीं हो सका')}` : `📊 ${ui('Loading test history…', 'टेस्ट इतिहास लोड हो रहा है…')}`;
  const body = failed
    ? `${ui('Check your connection and try again.', 'कनेक्शन जाँचें और फिर कोशिश करें।')} <button type="button" class="btn btn-primary btn-sm" id="btnRetryTestHistoryModalsModule">🔄 ${ui('Retry', 'फिर कोशिश करें')}</button>`
    : `⏳ ${ui('Loading…', 'लोड हो रहा है…')}`;
  return `<div class="th-fullscreen-page no-print" id="testHistoryHubPage" role="region" aria-label="${title}">
      <header class="th-fs-header"><div class="th-fs-header-inner"><div class="th-fs-top-row">
        <button type="button" class="th-fs-back-btn" id="btnCloseTestHistoryHub" aria-label="${ui('Back', 'वापस')}"><span aria-hidden="true">‹</span><span>${ui('Back', 'वापस')}</span></button>
        <div class="th-fs-title-wrap"><h1 class="th-fs-title">${title}</h1></div>
      </div></div></header>
      <div class="th-fs-scroll"><div class="th-fs-container"><div class="th-section-card">${body}</div></div></div>
    </div>`;
}

function renderTestHistoryAnalyticsModalHtml(): string {
  if (!state.testHistoryHubOpen && !testHistoryModalsModule) return '';
  return getTestHistoryModalsModule()?.renderTestHistoryAnalyticsModalHtml(testHistoryModalsDeps()) ?? renderTestHistoryModalsLoadingHtml();
}

function retryWrongQuestionsFromHistory(entryId: string): void {
  void importTestHistoryModalsModule()
    .then((mod) => mod.retryWrongQuestionsFromHistory(testHistoryModalsDeps(), entryId))
    .catch(() => undefined);
}

async function practiceWeakChaptersFromAnalytics(): Promise<void> {
  try {
    const mod = await importTestHistoryModalsModule();
    await mod.practiceWeakChaptersFromAnalytics(testHistoryModalsDeps());
  } catch {
    // Retry on the next tap: the cached import promise clears on failure.
  }
}



// Snap-flashcard / chapter-flashcard / formula-pocket modals render lazily
// (main.ts module split 2.8, docs/MAIN-TS-MODULE-SPLIT-PLAN.md): the views live
// in ./ui/formulaAndFlashcardModals.ts. The wrappers keep the original sync
// signatures and only trigger the import while the matching modal is actually
// visible, so the default dashboard first paint never loads the chunk; a
// loading placeholder shows meanwhile and the shell re-renders once the chunk
// arrives. A failed import shows a retry button in the placeholder.
export type FormulaAndFlashcardModalsShellFns = {
  containsUrduScript: typeof containsUrduScript;
  formatSubjectOptionLabel: typeof formatSubjectOptionLabel;
  getActiveFormulaSheetData: typeof getActiveFormulaSheetData;
  getFilteredChapterFlashcards: typeof getFilteredChapterFlashcards;
  getVisibleSubjects: typeof getVisibleSubjects;
  ui: typeof ui;
  uiCount: typeof uiCount;
  useEnglishFor: typeof useEnglishFor;
};

function formulaAndFlashcardModalsDeps(): FormulaAndFlashcardModalsDeps {
  return {
    containsUrduScript,
    formatSubjectOptionLabel,
    getActiveFormulaSheetData,
    getFilteredChapterFlashcards,
    getVisibleSubjects,
    state,
    ui,
    uiCount,
    useEnglishFor,
  };
}

let formulaAndFlashcardModalsModule: typeof import('./ui/formulaAndFlashcardModals') | null = null;
let formulaAndFlashcardModalsModuleLoading = false;
let formulaAndFlashcardModalsModuleError = false;

// Formula pocket data (39 KB) loads with the formula-sheet modal, never at boot.
let formulaPocketModule: typeof import('@shared/data/formulaPocketSheet') | null = null;
let formulaPocketModuleLoading = false;

function getFormulaPocketModule(): typeof import('@shared/data/formulaPocketSheet') | null {
  if (!formulaPocketModule && !formulaPocketModuleLoading) {
    formulaPocketModuleLoading = true;
    void import('@shared/data/formulaPocketSheet')
      .then((mod) => {
        formulaPocketModule = mod;
      })
      .catch(() => undefined)
      .finally(() => {
        formulaPocketModuleLoading = false;
        if (formulaPocketModule && state.formulaSheetModalOpen) renderApp();
      });
  }
  return formulaPocketModule;
}

function getFormulaAndFlashcardModalsModule(): typeof import('./ui/formulaAndFlashcardModals') | null {
  if (!formulaAndFlashcardModalsModule && !formulaAndFlashcardModalsModuleLoading && !formulaAndFlashcardModalsModuleError) {
    formulaAndFlashcardModalsModuleLoading = true;
    void import('./ui/formulaAndFlashcardModals')
      .then((mod) => {
        formulaAndFlashcardModalsModule = mod;
      })
      .catch(() => {
        formulaAndFlashcardModalsModuleError = true;
      })
      .finally(() => {
        formulaAndFlashcardModalsModuleLoading = false;
        if ((formulaAndFlashcardModalsModule || formulaAndFlashcardModalsModuleError) && (state.snapFlashcardModalOpen || state.formulaSheetModalOpen || state.chapterFlashcardsOpen)) renderApp();
      });
  }
  return formulaAndFlashcardModalsModule;
}

/** Retry the failed formula/flashcard modals chunk import. */
function retryFormulaAndFlashcardModalsModule(): void {
  formulaAndFlashcardModalsModuleError = false;
  renderApp();
}

function renderFormulaAndFlashcardModalsLoadingHtml(kind: 'snap' | 'chapter' | 'formula'): string {
  const failed = formulaAndFlashcardModalsModuleError;
  const title = failed ? `⚠ ${ui('Could not load this panel', 'यह पैनल लोड नहीं हो सका')}` : `⏳ ${ui('Loading…', 'लोड हो रहा है…')}`;
  const body = failed
    ? `${ui('Check your connection and try again.', 'कनेक्शन जाँचें और फिर कोशिश करें।')} <button type="button" class="btn btn-primary btn-sm" id="btnRetryFormulaAndFlashcardModalsModule">🔄 ${ui('Retry', 'फिर कोशिश करें')}</button>`
    : `⏳ ${ui('Loading…', 'लोड हो रहा है…')}`;
  const backdropId = kind === 'snap' ? 'snapFlashcardBackdrop' : kind === 'chapter' ? 'chapterFlashcardsBackdrop' : 'formulaSheetBackdrop';
  const closeId = kind === 'snap' ? 'btnCloseSnapFlashcard' : kind === 'chapter' ? 'btnCloseChapterFlashcards' : 'btnCloseFormulaSheet';
  const panelClass = kind === 'chapter' ? 'modal-panel ch-fc-modal-panel' : kind === 'formula' ? 'modal-panel formula-pocket-modal-panel' : 'modal-panel';
  return `<div class="modal-backdrop no-print" id="${backdropId}"><div class="${panelClass}" role="dialog" aria-modal="true" aria-label="${title}"><div class="modal-head"><div style="font-weight:800;font-size:14.2px;">${title}</div><button type="button" class="btn btn-sm" id="${closeId}" aria-label="${ui('Close', 'बंद करें')}">✕</button></div><div class="modal-body" style="padding:14px;">${body}</div></div></div>`;
}

function renderSnapFlashcardModalHtml(): string {
  if (!state.snapFlashcardModalOpen && !formulaAndFlashcardModalsModule) return '';
  return getFormulaAndFlashcardModalsModule()?.renderSnapFlashcardModalHtml(formulaAndFlashcardModalsDeps()) ?? renderFormulaAndFlashcardModalsLoadingHtml('snap');
}

interface FormulaPocketSection {
  chapterId: number;
  title: string;
  unitId: string;
  unitLabel: string;
  formulas: string[];
  diagramCaption?: string;
}

function buildFormulaPocketSections(subject: SubjectFull, unitIdFilter: string, useEn: boolean): FormulaPocketSection[] {
  const formulaPattern = /[=∝∫∑√±^²³λΩμπεΔΦ×÷]|SI|मात्रक|unit|constant|नियतांक|सूत्र|formula|law|नियम|equation|समीकरण|reaction|अभिक्रिया|→|⇌|pH|mol|Hz|N·m|J\/|V\/|C²|m\/s|kg/i;
  const chapters = unitIdFilter && unitIdFilter !== 'all'
    ? subject.chapters.filter((c) => c.unitId === unitIdFilter)
    : subject.chapters;

  return chapters.map((ch) => {
    const facts = useEn && ch.importantFactsEn?.length ? ch.importantFactsEn : ch.importantFacts || [];
    const keyGroups = useEn && ch.keyPointGroupsEn?.length ? ch.keyPointGroupsEn : ch.keyPointGroups || [];
    const pool: string[] = [];
    facts.forEach((f) => {
      const s = String(f || '').trim();
      if (s) pool.push(s);
    });
    keyGroups.forEach((g) => {
      (g.points || []).forEach((pt) => {
        const s = String(pt || '').trim();
        if (s && formulaPattern.test(s)) pool.push(`${g.heading}: ${s}`);
      });
    });
    if (!useEn && Array.isArray(ch.definitions)) {
      ch.definitions.slice(0, 4).forEach((d) => {
        if (d?.term && d?.definition && formulaPattern.test(`${d.term} ${d.definition}`)) {
          pool.push(`${d.term}: ${d.definition}`);
        }
      });
    }
    const prioritized = [
      ...pool.filter((x) => formulaPattern.test(x)),
      ...pool.filter((x) => !formulaPattern.test(x)),
    ];
    const unique: string[] = [];
    const seen = new Set<string>();
    for (const item of prioritized) {
      const k = item.toLowerCase().slice(0, 48);
      if (!seen.has(k)) {
        seen.add(k);
        unique.push(item);
      }
      if (unique.length >= 6) break;
    }
    return {
      chapterId: ch.id,
      title: useEn ? ch.titleEnglish || ch.titleHindi : ch.titleHindi,
      unitId: ch.unitId,
      unitLabel: useEn && ch.unitLabelEn ? ch.unitLabelEn : ch.unitLabel,
      formulas: unique,
      diagramCaption: ch.diagram?.title ? (useEn && ch.diagram.titleEn ? ch.diagram.titleEn : ch.diagram.title) : undefined,
    };
  }).filter((s) => s.formulas.length > 0 || Boolean(s.diagramCaption));
}

function buildFormulaPocketA4PrintHtml(
  subjectTitle: string,
  unitLabel: string,
  curatedEntries: FormulaPocketEntry[],
  sections: FormulaPocketSection[],
  isUrdu: boolean,
  useEn: boolean,
): string {
  const curatedCardsHtml = curatedEntries
    .map(
      (item) => `
      <div class="fp-card">
        <div class="fp-head"><span>${esc(useEn ? item.nameEn : item.nameHi)}</span><span class="fp-tag">${esc(item.chapterTag)}</span></div>
        <div class="fp-eq"><strong>${item.lhsHtml}</strong> <span class="fp-op">${esc(item.op)}</span> <span>${item.rhsHtml}</span></div>
        <div class="fp-si"><strong>SI / Key:</strong> ${escMath(item.siUnit)}</div>
        <div class="fp-tip"><strong>VVI Tip:</strong> ${escMath(useEn ? item.vviTipEn : item.vviTipHi)}</div>
      </div>`,
    )
    .join('');

  const chapterCardsHtml = sections
    .slice(0, curatedEntries.length ? 8 : 16)
    .map(
      (s) => `
      <div class="fp-card">
        <div class="fp-head"><span>Ch ${s.chapterId}. ${esc(s.title)}</span></div>
        <ul>${s.formulas.slice(0, curatedEntries.length ? 4 : 6).map((f) => `<li>${escMath(f)}</li>`).join('')}</ul>
        ${s.diagramCaption ? `<div class="fp-diag">🔬 Diagram: ${esc(s.diagramCaption)}</div>` : ''}
      </div>`,
    )
    .join('');

  return `<!DOCTYPE html><html lang="${isUrdu ? 'ur' : useEn ? 'en' : 'hi'}"><head><meta charset="utf-8" /><meta name="color-scheme" content="light only" />
    <title>${esc(subjectTitle)} — 1-Page Exam-Day Formula Pocket Sheet</title>
    <style>
      :root { color-scheme: light only; }
      @page { size: A4 portrait; margin: 8mm; }
      * { box-sizing: border-box; }
      html, body { margin: 0; padding: 3mm; background: #FFFFFF !important; color: #000000 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; font-family: ${isUrdu ? "'Noto Nastaliq Urdu', 'Noto Naskh Arabic', serif" : "'Noto Sans Devanagari', 'Segoe UI', Arial, sans-serif"}; font-size: ${isUrdu ? '12.5pt' : '8.6pt'}; line-height: ${isUrdu ? '2.05' : '1.3'}; }
      .fp-banner { border-bottom: 2px solid #0F4C5C; padding-bottom: 4px; margin-bottom: 6px; display: flex; justify-content: space-between; align-items: baseline; direction: ltr; }
      .fp-banner h1 { margin: 0; font-size: 12pt; color: #0F4C5C; }
      .fp-banner span { font-size: 8pt; color: #1E293B; font-weight: 700; }
      .fp-grid { column-count: ${isUrdu ? '1' : '2'}; column-gap: 7px; ${isUrdu ? 'direction: rtl; text-align: right;' : ''} }
      .fp-card { break-inside: avoid; border: 1px solid #CBD5E1; border-radius: 5px; padding: ${isUrdu ? '10px 12px' : '5px 7px'}; margin-bottom: 6px; background: #FFFFFF; color: #000000; }
      .fp-head { display: flex; justify-content: space-between; align-items: baseline; gap: 4px; font-weight: 800; font-size: ${isUrdu ? '12.5pt' : '8.9pt'}; color: #0F4C5C; border-bottom: 1px solid #E2E8F0; padding-bottom: 2px; margin-bottom: 3px; }
      .fp-tag { font-size: 7.4pt; color: #475569; background: #F1F5F9; padding: 1px 4px; border-radius: 4px; }
      .fp-eq { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 4px; padding: 3px 5px; margin-bottom: 3px; font-size: 9pt; line-height: 1.4; }
      .fp-op { color: #0F4C5C; font-weight: 900; }
      .fp-si { font-size: 7.9pt; color: #334155; margin-bottom: 2px; }
      .fp-tip { font-size: 7.9pt; color: #92400E; background: #FFFBEB; border-left: 2.5px solid #F59E0B; padding: 2px 5px; border-radius: 3px; }
      .math-vec { display: inline-flex; flex-direction: column; align-items: center; justify-content: flex-end; font-style: italic; font-weight: 700; padding: 0 0.08em; line-height: 1; vertical-align: baseline; }
      .math-vec::before { content: "→"; display: block; font-style: normal; font-size: 0.62em; line-height: 0.55; margin-bottom: 0.05em; }
      .math-frac { display: inline-flex; flex-direction: column; align-items: center; vertical-align: middle; margin: 0 0.14em; line-height: 1.06; font-size: 0.86em; }
      .math-frac .math-num { border-bottom: 1px solid currentColor; padding: 0 0.18em 0.05em; }
      .math-frac .math-den { padding: 0.05em 0.18em 0; }
      ul { margin: ${isUrdu ? '0 16px 0 0' : '0 0 0 13px'}; padding: 0; }
      li { margin-bottom: 2px; }
      .fp-diag { margin-top: 3px; font-size: 7.9pt; font-weight: 700; color: #0369A1; }
    </style></head><body>
      <div class="fp-banner">
        <h1>📐 ${esc(subjectTitle)} — 1-Page Exam-Day Formula Pocket Sheet</h1>
        <span>${esc(unitLabel)} · BSEB Class 12 (2027)</span>
      </div>
      <div class="fp-grid"${isUrdu ? ' dir="rtl" lang="ur"' : ''}>${curatedCardsHtml}${chapterCardsHtml}</div>
    </body></html>`;
}

interface ChapterTermFlashcard {
  id: string;
  term: string;
  definition: string;
  tag: string;
  isUrdu: boolean;
}

function extractChapterTerminologyCards(
  subjectId: string,
  chapter: ChapterModel,
  useEn: boolean,
): ChapterTermFlashcard[] {
  const isUrdu = isUrduSubjectId(subjectId);
  const cards: ChapterTermFlashcard[] = [];
  const seen = new Set<string>();

  const pushCard = (rawTerm: string, rawDef: string, tag: string) => {
    const term = rawTerm.replace(/\s+/g, ' ').replace(/^[\d.\s•\-–—]+/, '').replace(/[:：\-–—]+$/, '').trim();
    const def = rawDef.replace(/\s+/g, ' ').trim();
    if (!term || !def || term.length < 2 || def.length < 4) return;
    if (term.length > 130) return;
    const key = term.toLowerCase().slice(0, 56);
    if (seen.has(key)) return;
    seen.add(key);
    cards.push({
      id: `chfc_${subjectId}_${chapter.id}_${cards.length + 1}`,
      term,
      definition: def.length > 360 ? `${def.slice(0, 357)}…` : def,
      tag,
      isUrdu: isUrdu || containsUrduScript(`${term} ${def}`),
    });
  };

  // 1. Official chapter definitions
  if (Array.isArray(chapter.definitions)) {
    chapter.definitions.forEach((d) => {
      const lbl = d.englishTerm && d.englishTerm !== d.term ? `${d.term} (${d.englishTerm})` : d.term;
      pushCard(lbl, d.definition, isUrdu ? 'اصطلاح و تعریف' : useEn ? 'NCERT Definition' : 'NCERT परिभाषा');
    });
  }

  // 2. Parse bold-colon terminology, formulas & concise table rows directly from chapter notes HTML
  const htmlSrc =
    useEn && chapter.fullNotesHtmlEn && chapter.fullNotesHtmlEn.trim()
      ? chapter.fullNotesHtmlEn
      : chapter.fullNotesHtml || '';
  if (htmlSrc && typeof document !== 'undefined') {
    const host = document.createElement('div');
    // P0-1: raw chapter HTML must never reach innerHTML unsanitized (even on a
    // detached host, <img onerror> fires). Text extraction below is unaffected.
    host.innerHTML = sanitizeHtmlAllowlist(htmlSrc);

    // Extract <li><b>Term:</b> Definition</li> and <p><strong>Term:</strong> Definition</p>
    host.querySelectorAll('li, p').forEach((node) => {
      if (cards.length >= 26) return;
      if (node.closest('.ncert-examples-sec, .ncert-exercise-sec')) return;
      const bold = node.querySelector('b, strong');
      if (!bold) return;
      const boldTxt = (bold.textContent || '').replace(/\s+/g, ' ').trim();
      const fullTxt = (node.textContent || '').replace(/\s+/g, ' ').trim();
      if (!boldTxt || fullTxt.length <= boldTxt.length + 6) return;
      const idx = fullTxt.indexOf(boldTxt);
      if (idx > 6) return;
      const rest = fullTxt
        .slice(idx + boldTxt.length)
        .replace(/^[\s:：\-–—=→]+/, '')
        .trim();
      if (rest.length >= 8) {
        const isFormula = /[=∑∫λμΩαβγ°√^]|SI|unit|मात्रक|सूत्र/i.test(`${boldTxt} ${rest}`);
        pushCard(
          boldTxt,
          rest,
          isUrdu
            ? 'اہم اصطلاح'
            : isFormula
              ? useEn
                ? 'Formula / Law'
                : 'सूत्र / नियम'
              : useEn
                ? 'Key Term'
                : 'मुख्य शब्दावली',
        );
      }
    });

    // Extract concise 2-3 column comparison/formula table rows
    host.querySelectorAll('table tbody tr').forEach((tr) => {
      if (cards.length >= 28) return;
      const cells = Array.from(tr.querySelectorAll('td')).map((td) => (td.textContent || '').replace(/\s+/g, ' ').trim());
      if (cells.length >= 2 && cells[0] && cells[1] && cells[0].length <= 85) {
        const defVal = cells.slice(1).filter(Boolean).join(' · ');
        pushCard(cells[0], defVal, isUrdu ? 'جدول نکتہ' : useEn ? 'Quick Table Fact' : 'सारणी तथ्य');
      }
    });
  }

  // 3. KeyPointGroups & ImportantFacts fallback
  const groups =
    useEn && chapter.keyPointGroupsEn?.length ? chapter.keyPointGroupsEn : chapter.keyPointGroups || [];
  groups.forEach((g) => {
    (g.points || []).forEach((pt) => {
      if (cards.length >= 28) return;
      const split = pt.match(/^([^:：\-–—]{3,85})[:：\-–—]\s*(.{8,})$/);
      if (split) {
        pushCard(split[1], split[2], g.heading.slice(0, 32));
      }
    });
  });

  const facts =
    useEn && chapter.importantFactsEn?.length ? chapter.importantFactsEn : chapter.importantFacts || [];
  facts.forEach((f, idx) => {
    if (cards.length >= 30) return;
    const split = f.match(/^([^:：\-–—]{3,85})[:：\-–—]\s*(.{8,})$/);
    if (split) {
      pushCard(split[1], split[2], isUrdu ? 'بورڈ VVI نکتہ' : useEn ? 'VVI Exam Fact' : 'बोर्ड VVI तथ्य');
    } else if (cards.length < 10) {
      pushCard(
        isUrdu ? `اہم نکتہ #${idx + 1}` : useEn ? `Key Concept #${idx + 1}` : `मुख्य तथ्य #${idx + 1}`,
        f,
        isUrdu ? 'بورڈ VVI' : 'VVI Recall',
      );
    }
  });

  // 4. Deterministic shuffle if user pressed Shuffle
  if (state.chapterFlashcardsShuffleSeed > 0 && cards.length > 1) {
    let seed = state.chapterFlashcardsShuffleSeed;
    for (let i = cards.length - 1; i > 0; i--) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const j = seed % (i + 1);
      const tmp = cards[i];
      cards[i] = cards[j];
      cards[j] = tmp;
    }
  }

  return cards.slice(0, 28);
}

function getFilteredChapterFlashcards(): {
  sub: SubjectFull | undefined;
  chapter: ChapterModel | undefined;
  allCards: ChapterTermFlashcard[];
  filteredCards: ChapterTermFlashcard[];
  knownCount: number;
  reviseCount: number;
} {
  const sub = state.subjectCache.get(state.activeSubjectId);
  const chapter = sub?.chapters.find((c) => c.id === state.activeChapterId) || sub?.chapters[0];
  if (!sub || !chapter) {
    return { sub, chapter, allCards: [], filteredCards: [], knownCount: 0, reviseCount: 0 };
  }
  const useEn = useEnglishFor(sub.id);
  const allCards = extractChapterTerminologyCards(sub.id, chapter, useEn);
  let knownCount = 0;
  let reviseCount = 0;
  allCards.forEach((c) => {
    const r = state.chapterFlashcardsSessionRatings[c.id] || state.quickRev.cardMastery[c.id]?.status;
    if (r === 'known') knownCount++;
    else if (r === 'revise') reviseCount++;
  });
  const filteredCards = allCards.filter((c) => {
    if (state.chapterFlashcardsFilter === 'all') return true;
    const r = state.chapterFlashcardsSessionRatings[c.id] || state.quickRev.cardMastery[c.id]?.status;
    if (state.chapterFlashcardsFilter === 'known') return r === 'known';
    return r !== 'known';
  });
  return { sub, chapter, allCards, filteredCards, knownCount, reviseCount };
}

function renderChapterFlashcardsModalHtml(): string {
  if (!state.chapterFlashcardsOpen && !formulaAndFlashcardModalsModule) return '';
  return getFormulaAndFlashcardModalsModule()?.renderChapterFlashcardsModalHtml(formulaAndFlashcardModalsDeps()) ?? renderFormulaAndFlashcardModalsLoadingHtml('chapter');
}

function getActiveFormulaSheetData(): {
  subjectId: string;
  useEn: boolean;
  isUrdu: boolean;
  units: Array<{ id: string; label: string }>;
  curated: FormulaPocketEntry[];
  chapterSections: FormulaPocketSection[];
} {
  const visibleSubs = getVisibleSubjects();
  const activeSubId = state.formulaSheetSubjectId || 'physics';
  const fullSub = state.subjectCache.get(activeSubId);
  const isUrdu = isUrduSubjectId(activeSubId);
  const useEn = useEnglishFor(activeSubId);
  const curatedAll = getFormulaPocketModule()?.CURATED_FORMULA_BANK[activeSubId] || [];

  const unitMap = new Map<string, string>();
  if (curatedAll.length) {
    curatedAll.forEach((item) => {
      if (!unitMap.has(item.unitId)) {
        unitMap.set(item.unitId, useEn ? item.unitLabelEn : item.unitLabelHi);
      }
    });
  } else {
    const summary = visibleSubs.find((s) => s.id === activeSubId);
    (fullSub?.chapters || []).forEach((ch) => {
      if (!unitMap.has(ch.unitId)) unitMap.set(ch.unitId, useEn && ch.unitLabelEn ? ch.unitLabelEn : ch.unitLabel);
    });
    if (unitMap.size === 0 && summary) {
      summary.units.forEach((u) => {
        unitMap.set(u.id, useEn ? u.titleEnglish : u.titleHindi);
      });
    }
  }

  const unitFilter = state.formulaSheetUnitId === 'all' || unitMap.has(state.formulaSheetUnitId)
    ? state.formulaSheetUnitId
    : 'all';

  const curated = unitFilter === 'all'
    ? curatedAll
    : curatedAll.filter((item) => item.unitId === unitFilter);

  const chapterSections = fullSub
    ? buildFormulaPocketSections(
        fullSub,
        curatedAll.length ? 'all' : unitFilter,
        useEn,
      )
    : [];

  return {
    subjectId: activeSubId,
    useEn,
    isUrdu,
    units: Array.from(unitMap.entries()).map(([id, label]) => ({ id, label })),
    curated,
    chapterSections,
  };
}

function renderFormulaPocketSheetModalHtml(): string {
  if (!state.formulaSheetModalOpen && !formulaAndFlashcardModalsModule) return '';
  return getFormulaAndFlashcardModalsModule()?.renderFormulaPocketSheetModalHtml(formulaAndFlashcardModalsDeps()) ?? renderFormulaAndFlashcardModalsLoadingHtml('formula');
}

// ==================== CHAPTER COUNTDOWN TIMER & FOCUS SESSION TRACKER ====================
function persistFocusTrackerStore(): void {
  try {
    localStorage.setItem('bseb_chapter_focus_sessions_v1', JSON.stringify(state.focusStore));
  } catch {
    // ignore storage quota errors
  }
  queueFirebaseVaultSync();
}

function getChapterFocusStat(subjectId: string, chapterId: number): ChapterFocusStat {
  return (
    state.focusStore.byChapter[`${subjectId}:${chapterId}`] || {
      totalMinutes: 0,
      sessionsCount: 0,
      lastFocusedAt: 0,
    }
  );
}

function getTodayFocusMinutesTotal(): number {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const cutoff = startOfDay.getTime();
  return state.focusStore.history
    .filter((h) => h.endedAt >= cutoff)
    .reduce((sum, h) => sum + (Number(h.actualMin) || 0), 0);
}

function formatFocusClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function playFocusCompleteChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t0 = ctx.currentTime + i * 0.14;
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.exponentialRampToValueAtTime(0.12, t0 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.3);
    });
  } catch {
    // ignore blocked autoplay audio
  }
}

function updateFocusTimerDomLive(): void {
  const ft = state.focusTimer;
  const clockStr = formatFocusClock(ft.remainingSec);
  const totalSec = Math.max(1, ft.durationMin * 60);
  const ratio = Math.min(1, Math.max(0, (totalSec - ft.remainingSec) / totalSec));
  document.querySelectorAll<HTMLElement>('[data-focus-clock-el]').forEach((el) => {
    el.textContent = clockStr;
    el.classList.toggle('low', ft.remainingSec > 0 && ft.remainingSec <= 60);
    el.classList.toggle('running', ft.running);
  });
  document.querySelectorAll<HTMLElement>('[data-focus-progress-el]').forEach((el) => {
    el.style.transform = `scaleX(${Math.max(0.02, ratio)})`;
  });
  const navBtn = document.getElementById('btnToggleNotesFocusTimer');
  if (navBtn && ft.running) {
    navBtn.textContent = `⏱ ${clockStr}`;
  }
}

function stopFocusTimerInterval(): void {
  if (state.focusTimer.handle !== null) {
    window.clearInterval(state.focusTimer.handle);
    state.focusTimer.handle = null;
  }
  state.focusTimer.running = false;
  try {
    getNativeBridge()?.setFocusTimerActive?.(false);
  } catch {
    // ignore bridge error
  }
}

function logChapterFocusSession(autoCompleted: boolean): void {
  const ft = state.focusTimer;
  stopFocusTimerInterval();
  const actualMin = autoCompleted
    ? ft.durationMin
    : Math.max(1, Math.round(ft.elapsedSec / 60));
  if (!autoCompleted && ft.elapsedSec < 30) {
    triggerCompletionPop(ui('Focus for at least 30s before logging a session.', 'सेशन लॉग करने के लिए कम से कम 30 सेकंड फ़ोकस करें।'));
    return;
  }
  const key = `${ft.subjectId}:${ft.chapterId}`;
  const prev = getChapterFocusStat(ft.subjectId, ft.chapterId);
  state.focusStore.byChapter[key] = {
    totalMinutes: prev.totalMinutes + actualMin,
    sessionsCount: prev.sessionsCount + 1,
    lastFocusedAt: Date.now(),
  };
  state.focusStore.history.unshift({
    id: `foc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    subjectId: ft.subjectId,
    chapterId: ft.chapterId,
    chapterTitle: ft.chapterTitle || `Ch ${ft.chapterId}`,
    plannedMin: ft.durationMin,
    actualMin,
    completed: autoCompleted,
    endedAt: Date.now(),
  });
  state.focusStore.history = state.focusStore.history.slice(0, 50);
  persistFocusTrackerStore();
  recordTodayStudyActivity();
  void syncMyStudyXpWeb();
  ft.remainingSec = ft.durationMin * 60;
  ft.elapsedSec = 0;
  if (autoCompleted) playFocusCompleteChime();
  triggerCompletionPop(
    ui(`Focus Session Logged: +${actualMin}m on Ch ${ft.chapterId}`, `फ़ोकस सेशन लॉग हुआ: अध्याय ${ft.chapterId} में +${actualMin} मिनट`),
  );
  renderApp();
}

function startFocusCountdown(subjectId: string, chapterId: number, chapterTitle: string): void {
  const ft = state.focusTimer;
  if (!ft.running) {
    if (ft.elapsedSec === 0 || ft.subjectId !== subjectId || ft.chapterId !== chapterId) {
      ft.subjectId = subjectId;
      ft.chapterId = chapterId;
      ft.chapterTitle = chapterTitle;
      if (ft.remainingSec <= 0 || ft.remainingSec > ft.durationMin * 60) {
        ft.remainingSec = ft.durationMin * 60;
      }
    }
    ft.running = true;
    try {
      getNativeBridge()?.setFocusTimerActive?.(true);
    } catch {
      // ignore bridge error
    }
    ft.handle = window.setInterval(() => {
      if (!state.focusTimer.running) {
        stopFocusTimerInterval();
        return;
      }
      state.focusTimer.remainingSec = Math.max(0, state.focusTimer.remainingSec - 1);
      state.focusTimer.elapsedSec += 1;
      updateFocusTimerDomLive();
      if (state.focusTimer.remainingSec <= 0) {
        logChapterFocusSession(true);
      }
    }, 1000);
    renderApp();
  }
}

function renderChapterFocusBarHtml(subjectId: string, chapterId: number, chapterTitle: string): string {
  const ft = state.focusTimer;
  if (!ft.running && ft.elapsedSec === 0) {
    ft.subjectId = subjectId;
    ft.chapterId = chapterId;
    ft.chapterTitle = chapterTitle;
  }
  const activeSub = ft.running || ft.elapsedSec > 0 ? ft.subjectId : subjectId;
  const activeCh = ft.running || ft.elapsedSec > 0 ? ft.chapterId : chapterId;
  const activeTitle = ft.running || ft.elapsedSec > 0 ? ft.chapterTitle || chapterTitle : chapterTitle;
  const stat = getChapterFocusStat(activeSub, activeCh);
  const todayMin = getTodayFocusMinutesTotal();
  const totalSec = Math.max(1, ft.durationMin * 60);
  const progressRatio = Math.min(1, Math.max(0.02, (totalSec - ft.remainingSec) / totalSec));
  const chapterLogs = state.focusStore.history.filter(
    (h) => h.subjectId === activeSub && h.chapterId === activeCh,
  );
  const recentLogs = chapterLogs.length ? chapterLogs.slice(0, 8) : state.focusStore.history.slice(0, 8);
  const presets = [15, 25, 45, 60];

  return `
    <section class="focus-session-bar ${ft.running ? 'is-running' : ''}" aria-label="${ui('Chapter Focus Countdown Timer', 'अध्याय फ़ोकस टाइमर')}" data-focus-sub="${esc(activeSub)}" data-focus-ch="${activeCh}" data-focus-title="${esc(activeTitle)}">
      <div class="focus-top-row">
        <div class="focus-left-meta">
          <div class="focus-title">${ui('Chapter Focus Session', 'अध्याय फ़ोकस सेशन')} · ${esc(activeTitle)}</div>
          <div class="focus-sub-meta">
            <span>${ui('Chapter Total', 'अध्याय कुल')}: <strong>${stat.totalMinutes}m</strong> (${stat.sessionsCount} ${ui('sessions', 'सेशन')})</span>
            <span aria-hidden="true">·</span>
            <span>${ui('Today', 'आज')}: <strong>${todayMin}m</strong></span>
            ${ft.running ? `<span aria-hidden="true">·</span><span style="color:var(--brand-dark);font-weight:700;">${ui('Active', 'सक्रिय')}</span>` : ''}
          </div>
        </div>
        <div class="focus-clock-group">
          <div class="focus-clock-readout ${ft.running ? 'running' : ''} ${ft.remainingSec > 0 && ft.remainingSec <= 60 ? 'low' : ''}" data-focus-clock-el>${formatFocusClock(ft.remainingSec)}</div>
          <button type="button" class="btn ${ft.running ? 'btn-warn' : 'btn-primary'} btn-sm" id="btnFocusStartPause">
            ${ft.running ? `⏸ ${ui('Pause', 'रोकें')}` : ft.elapsedSec > 0 ? `▶ ${ui('Resume', 'जारी रखें')}` : `▶ ${ui('Start Focus', 'फ़ोकस शुरू करें')}`}
          </button>
        </div>
      </div>

      <div class="focus-progress-track">
        <div class="focus-progress-fill" data-focus-progress-el style="transform:scaleX(${progressRatio});"></div>
      </div>

      <div class="focus-controls-row">
        <div class="focus-preset-group" role="group" aria-label="${ui('Session Duration', 'सेशन अवधि')}">
          ${presets
            .map(
              (m) =>
                `<button type="button" class="focus-preset-btn ${ft.durationMin === m ? 'active' : ''}" data-focus-preset="${m}">${m}m</button>`,
            )
            .join('')}
        </div>
        <div class="focus-action-btns">
          ${ft.elapsedSec >= 30 ? `<button type="button" class="btn btn-ok btn-sm" id="btnFocusLogNow">✓ ${ui('Complete & Log', 'लॉग करें')}</button>` : ''}
          <button type="button" class="btn btn-sm" id="btnFocusReset" title="${ui('Reset Countdown', 'टाइमर रीसेट करें')}">↺ ${ui('Reset', 'रीसेट')}</button>
          <button type="button" class="btn btn-sm" id="btnFocusToggleLog">${ft.logOpen ? '▴' : '▾'} ${ui('Session Log', 'सेशन लॉग')} (${state.focusStore.history.length})</button>
        </div>
      </div>

      ${
        ft.logOpen
          ? `<div class="focus-log-panel">
              <div class="focus-log-head">
                <span>${chapterLogs.length ? ui('Logged Sessions for This Chapter', 'इस अध्याय के फ़ोकस सेशन') : ui('Recent Chapter Focus Sessions', 'हाल के अध्याय फ़ोकस सेशन')}</span>
                ${state.focusStore.history.length > 0 ? `<button type="button" class="btn btn-sm" id="btnFocusClearLog">${ui('Clear Log', 'साफ़ करें')}</button>` : ''}
              </div>
              ${
                recentLogs.length === 0
                  ? `<div style="font-size:11.6px;color:var(--muted);">${ui('Start a countdown above to log your first focused NCERT revision session.', 'अपना पहला NCERT फ़ोकस सेशन लॉग करने के लिए ऊपर टाइमर शुरू करें।')}</div>`
                  : `<div class="focus-log-list">
                      ${recentLogs
                        .map((entry) => {
                          const dt = new Date(entry.endedAt);
                          const timeLbl = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                          const dateLbl = dt.toLocaleDateString([], { month: 'short', day: 'numeric' });
                          return `<div class="focus-log-row">
                            <span style="min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(entry.chapterTitle)} · ${esc(dateLbl)}, ${esc(timeLbl)}</span>
                            <span style="font-weight:800;color:${entry.completed ? 'var(--ok)' : 'var(--brand-dark)'};white-space:nowrap;">${entry.completed ? '✓' : '·'} ${entry.actualMin}m / ${entry.plannedMin}m</span>
                          </div>`;
                        })
                        .join('')}
                    </div>`
              }
            </div>`
          : ''
      }
    </section>
  `;
}

// ==================== MASTER RENDER & EVENT BINDING ====================
// Chapter quiz engine/body/modal render lazily (main.ts module split 2.10,
// docs/MAIN-TS-MODULE-SPLIT-PLAN.md): the implementation lives in
// ./ui/chapterQuiz.ts. Wrappers keep the original sync signatures; the
// chunk loads on quiz open / revision chapter-quiz entry. buildChapter10QuestionQuiz
// returns a placeholder session while loading (the body wrapper shows a
// loading placeholder and the shell re-renders on arrival); evaluate/finalize
// only run from body buttons, which exist only once the chunk is loaded.
export type ChapterQuizShellFns = {
  clearQuickRevMistake: typeof clearQuickRevMistake;
  ensureSubjectLoaded: typeof ensureSubjectLoaded;
  recordQuickRevMistake: typeof recordQuickRevMistake;
  recordTodayStudyActivity: typeof recordTodayStudyActivity;
  recordTopicAttempt: typeof recordTopicAttempt;
  renderApp: typeof renderApp;
  resolveQuestionSubTopic: typeof resolveQuestionSubTopic;
  syncMyStudyXpWeb: typeof syncMyStudyXpWeb;
  triggerCompletionPop: typeof triggerCompletionPop;
  ui: typeof ui;
  useEnglishFor: typeof useEnglishFor;
  warmRevisionAssets: typeof warmRevisionAssets;
};

function chapterQuizDeps(): ChapterQuizDeps {
  return {
    clearQuickRevMistake,
    ensureSubjectLoaded,
    recordQuickRevMistake,
    recordTodayStudyActivity,
    recordTopicAttempt,
    renderApp,
    resolveQuestionSubTopic,
    state,
    syncMyStudyXpWeb,
    triggerCompletionPop,
    ui,
    useEnglishFor,
    warmRevisionAssets,
  };
}

let chapterQuizModule: typeof import('./ui/chapterQuiz') | null = null;
let chapterQuizModuleLoadingPromise: Promise<typeof import('./ui/chapterQuiz') | null> | null = null;
let chapterQuizModuleError = false;

function loadChapterQuizModule(): Promise<typeof import('./ui/chapterQuiz') | null> {
  if (chapterQuizModule) return Promise.resolve(chapterQuizModule);
  if (!chapterQuizModuleLoadingPromise) {
    chapterQuizModuleLoadingPromise = import('./ui/chapterQuiz')
      .then((mod) => {
        chapterQuizModule = mod;
        return mod;
      })
      .catch(() => {
        chapterQuizModuleError = true;
        return null;
      })
      .finally(() => {
        chapterQuizModuleLoadingPromise = null;
        if (chapterQuizModule && chapterQuizPendingBuild) {
          const pending = chapterQuizPendingBuild;
          chapterQuizPendingBuild = null;
          if (state.chapterQuiz === pending.placeholder) {
            state.chapterQuiz = chapterQuizModule.buildChapter10QuestionQuiz(chapterQuizDeps(), pending.subjectId, pending.chapter);
          }
        }
        if ((chapterQuizModule || chapterQuizModuleError) && (state.chapterQuizModalOpen || state.qrMode === 'chapter_quiz')) renderApp();
      });
  }
  return chapterQuizModuleLoadingPromise;
}

function getChapterQuizModule(): typeof import('./ui/chapterQuiz') | null {
  void loadChapterQuizModule();
  return chapterQuizModule;
}

/** Retry the failed chapter-quiz chunk import. */
function retryChapterQuizModule(): void {
  chapterQuizModuleError = false;
  chapterQuizModuleLoadingPromise = null;
  renderApp();
}

let chapterQuizPendingBuild: {
  subjectId: string;
  chapter: ChapterModel;
  placeholder: ChapterQuizSession;
} | null = null;

function buildChapter10QuestionQuiz(subjectId: string, chapter: ChapterModel): ChapterQuizSession {
  const mod = getChapterQuizModule();
  if (mod) return mod.buildChapter10QuestionQuiz(chapterQuizDeps(), subjectId, chapter);
  const placeholder: ChapterQuizSession = {
    subjectId,
    chapterId: chapter.id,
    chapterTitle: '',
    isUrdu: false,
    questions: [],
    idx: 0,
    answers: {},
    startedAt: Date.now(),
    finishedAt: null,
    finished: false,
    reviewFilter: 'all',
  };
  chapterQuizPendingBuild = { subjectId, chapter, placeholder };
  return placeholder;
}

function evaluateChapterQuizPick(session: ChapterQuizSession, qIdx: number, optIdx: number): void {
  getChapterQuizModule()?.evaluateChapterQuizPick(chapterQuizDeps(), session, qIdx, optIdx);
}

function finalizeChapterQuizSession(session: ChapterQuizSession): void {
  getChapterQuizModule()?.finalizeChapterQuizSession(chapterQuizDeps(), session);
}

function renderChapterQuizBodyHtml(session: ChapterQuizSession, isModal: boolean): string {
  const mod = getChapterQuizModule();
  if (mod) return mod.renderChapterQuizBodyHtml(chapterQuizDeps(), session, isModal);
  if (chapterQuizModuleError) {
    return `<div style="padding:16px 0;font-size:13px;color:var(--muted);">⚠ ${ui('Could not load the quiz panel.', 'क्विज़ पैनल लोड नहीं हो सका।')} <button type="button" class="btn btn-primary btn-sm" id="btnRetryChapterQuizModule">🔄 ${ui('Retry', 'फिर कोशिश करें')}</button></div>`;
  }
  return `<div style="padding:16px 0;font-size:13px;color:var(--muted);">⏳ ${ui('Loading quiz…', 'क्विज़ लोड हो रहा है…')}</div>`;
}

async function openChapterQuiz(subjectId: string, chapterId: number, asModal: boolean): Promise<void> {
  const mod = await loadChapterQuizModule();
  await mod?.openChapterQuiz(chapterQuizDeps(), subjectId, chapterId, asModal);
}

function renderChapterQuizModalHtml(): string {
  if (!state.chapterQuizModalOpen && !chapterQuizModule) return '';
  const mod = getChapterQuizModule();
  if (mod) return mod.renderChapterQuizModalHtml(chapterQuizDeps());
  const failed = chapterQuizModuleError;
  const title = failed ? `⚠ ${ui('Could not load this panel', 'यह पैनल लोड नहीं हो सका')}` : `⏳ ${ui('Loading…', 'लोड हो रहा है…')}`;
  const body = failed
    ? `${ui('Check your connection and try again.', 'कनेक्शन जाँचें और फिर कोशिश करें।')} <button type="button" class="btn btn-primary btn-sm" id="btnRetryChapterQuizModule">🔄 ${ui('Retry', 'फिर कोशिश करें')}</button>`
    : `⏳ ${ui('Loading quiz…', 'क्विज़ लोड हो रहा है…')}`;
  return `<div class="cq-backdrop no-print" id="chapterQuizBackdrop" role="dialog" aria-modal="true" aria-label="${title}"><div class="cq-shell"><div class="modal-head"><div style="font-weight:800;font-size:14.2px;">${title}</div><button type="button" class="btn btn-sm" id="btnCloseChapterQuizModal" aria-label="${ui('Close', 'बंद करें')}">✕</button></div><div style="padding:14px;">${body}</div></div></div>`;
}

let lastSyncedXpSignature = '';
let lastSyncedXpAt = 0;

function computeWebStudyXp(): StudyXpBreakdown {
  const hist = state.analytics.history || [];
  const avgScorePct = hist.length
    ? Math.round(hist.reduce((acc, h) => acc + Number(h.accuracyPct ?? h.percentage ?? 0), 0) / hist.length)
    : 0;
  const quickRevQs = Object.values(state.quickRev.topicStats || {}).reduce((acc, t) => acc + (t.total || 0), 0);
  const testQs = hist.reduce((acc, h) => acc + (h.questionsAttempted || 0), 0);
  const cardsCount = Object.keys(state.quickRev.cardMastery || {}).length;
  const focusMins = Object.values(state.focusStore.byChapter || {}).reduce(
    (acc, f) => acc + Math.max(0, Number(f.totalMinutes || 0)),
    0,
  );
  const completedChs = Object.keys(state.completedChapters || {}).length;
  const streak = Math.max(1, state.analytics.streakDays || 1);
  return computeStudyXpBreakdown({
    testsCount: hist.length,
    avgScorePct,
    practiceQuestions: quickRevQs + testQs + cardsCount,
    focusMinutes: focusMins,
    completedChapters: completedChs,
    streakDays: streak,
  });
}

async function syncMyStudyXpWeb(force = false): Promise<void> {
  const xp = computeWebStudyXp();
  const sig = `${xp.totalXp}|${xp.practiceQuestions}|${xp.focusMinutes}|${xp.completedChapters}|${xp.streakDays}`;
  if (!force && sig === lastSyncedXpSignature && Date.now() - lastSyncedXpAt < 25_000) return;
  lastSyncedXpSignature = sig;
  lastSyncedXpAt = Date.now();
  const idInfo = getStudentIdentity(state.settings.studentName || 'Student');
  const hist = state.analytics.history || [];
  const avgAcc = hist.length
    ? Math.round(hist.reduce((acc, h) => acc + Number(h.accuracyPct ?? h.percentage ?? 0), 0) / hist.length)
    : Math.min(100, Math.round((xp.totalXp / Math.max(1, xp.maxXp)) * 100));
  submitLeaderboardScore({
    studentName: idInfo.studentName,
    district: idInfo.district,
    subjectId: state.activeSubjectId || 'biology',
    modeTag: encodeStudyXpTag(xp),
    score: xp.totalXp,
    maxMarks: xp.maxXp,
    accuracyPct: Math.max(0, Math.min(100, avgAcc)),
    durationSec: Math.max(0, xp.focusMinutes * 60),
  });
}

function dismissLiveTestPopup(eventId: string): void {
  state.livePopupOpen = false;
  if (eventId) {
    state.livePopupDismissedEventId = eventId;
    try {
      window.sessionStorage.setItem('bseb_dismissed_live_popup_id', eventId);
    } catch {
      // ignore
    }
  }
}

function maybeTriggerLiveTestPopup(comm: LiveCommunityState, forceOpen = false): void {
  const ev = comm.activeLiveEvent;
  if (!ev || !ev.is_active) {
    state.livePopupOpen = false;
    return;
  }
  recordSystemLiveEventArchive({
    eventId: ev.id,
    title: ev.title,
    subjectId: ev.subject_id,
    pattern: ev.pattern,
    durationMinutes: ev.duration_minutes,
    chaptersCsv: ev.chapters_csv,
    endsAtIso: ev.ends_at,
  });
  const canAutoPopup =
    !state.activeTest &&
    !state.pendingExamSession &&
    !state.pendingSprintLaunch &&
    !state.onboardingOpen;
  if (forceOpen || (canAutoPopup && ev.id && ev.id !== state.livePopupDismissedEventId)) {
    state.livePopupOpen = true;
  }
}

function requestLeaderboardRefresh(): void {
  const bridge = getNativeBridge();
  state.leaderboardLoading = true;
  if (bridge && typeof bridge.fetchLeaderboard === 'function') {
    bridge.fetchLeaderboard(
      'lb_modal',
      state.leaderboardScope,
      state.leaderboardDistrict === 'all' ? '' : state.leaderboardDistrict,
      state.leaderboardEventId,
    );
    return;
  }
  state.leaderboardData = buildLocalLeaderboardSnapshot(
    state.leaderboardScope,
    state.leaderboardDistrict,
    state.leaderboardEventId,
    state.settings.studentName || 'Student',
  );
  if (isFirebaseCommunityConfigured()) {
    void fetchLeaderboardRemote(
      state.leaderboardScope,
      state.leaderboardDistrict,
      state.leaderboardEventId,
      state.settings.studentName || 'Student',
    ).then((snap) => {
      state.leaderboardData = snap;
      state.leaderboardLoading = false;
      if (state.leaderboardModalOpen) renderApp();
    }).catch(() => {
      state.leaderboardLoading = false;
      if (state.leaderboardModalOpen) renderApp();
    });
  } else {
    state.leaderboardLoading = false;
  }
}

let lastRenderedCommunitySig = '';

function isAnyModalOrInteractiveOverlayOpen(): boolean {
  const activeEl = document.activeElement;
  if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.tagName === 'SELECT')) {
    return true;
  }
  return Boolean(
    state.settingsModalOpen ||
      state.profileModalOpen ||
      state.navDrawerOpen ||
      state.noticesDrawerOpen ||
      state.printModalOpen ||
      state.shareApkModalOpen ||
      state.unifiedUpdateModalOpen ||
      state.chapterPickerOpen ||
      state.sheetPicker ||
      state.notesToolsDrawerOpen ||
      state.streakModalOpen ||
      state.xpBreakdownModalOpen ||
      state.targetModalOpen ||
      state.targetWizardOpen ||
      state.onboardingOpen ||
      state.leaderboardModalOpen ||
      state.livePopupOpen ||
      state.liveTestSyllabusModalOpen ||
      state.testHistoryHubOpen ||
      state.pendingExamSession ||
      state.pendingSprintLaunch ||
      state.inAppPdfViewer ||
      state.crashModalOpen ||
      state.bookmarksDrawerOpen ||
      state.fb.topperModalOpen ||
      state.fb.mentorModalOpen ||
      state.fb.adminModalOpen ||
      state.fb.inspectorOpen,
  );
}

function requestCommunityStateRefresh(forcePopup = false): void {
  const bridge = getNativeBridge();
  if (bridge && typeof bridge.fetchLiveCommunityState === 'function') {
    bridge.fetchLiveCommunityState(forcePopup ? 'section_live' : 'dash_sync');
    return;
  }
  if (isFirebaseCommunityConfigured()) {
    void fetchLiveCommunityStateRemote().then((nextState) => {
      const nextSig = JSON.stringify(nextState);
      state.communityState = nextState;
      maybeTriggerLiveTestPopup(nextState, forcePopup);
      const changed = nextSig !== lastRenderedCommunitySig;
      lastRenderedCommunitySig = nextSig;
      if (isAnyModalOrInteractiveOverlayOpen() && !forcePopup) return;
      if ((changed && state.tab === 'dashboard') || (forcePopup && state.livePopupOpen)) {
        renderApp();
      }
    }).catch(() => undefined);
  } else {
    const local = loadCachedCommunityState();
    state.communityState = local;
    maybeTriggerLiveTestPopup(local, forcePopup);
  }
}

// ==================== PURE FIREBASE DISTRIBUTED AUTH, BYOB VAULT & RBAC CONTROLLER ====================
let applyingRemoteVaultSnapshot = false;
let activeVaultInspectorCleanup: (() => Promise<void>) | null = null;
let unsubMasterAuthHandle: (() => void) | null = null;

function computeDualProgressSummary(): DualProgressSummary {
  const groups: Array<{ subject: string; neet: boolean; jee: boolean; ids: string[] }> = [
    { subject: 'Physics', neet: true, jee: true, ids: ['physicscb11', 'physics'] },
    { subject: 'Chemistry', neet: true, jee: true, ids: ['chemistrycb11', 'chemistry'] },
    { subject: 'Biology', neet: true, jee: false, ids: ['biologycb11', 'biology'] },
    { subject: 'Mathematics', neet: false, jee: true, ids: ['mathematicscb11', 'mathematics'] },
  ];
  const agg: Record<'board' | 'neet' | 'jee', { done: number; total: number }> = {
    board: { done: 0, total: 0 },
    neet: { done: 0, total: 0 },
    jee: { done: 0, total: 0 },
  };
  let overallDone = 0;
  let overallTotal = 0;
  for (const g of groups) {
    for (const sid of g.ids) {
      const summary = state.subjectsIndex.find((x) => x.id === sid);
      if (!summary) continue;
      for (const ch of summary.chapterSummaries) {
        const isDone = isChapterCompleted(sid, ch.id);
        overallTotal += 1;
        if (isDone) overallDone += 1;
        agg.board.total += 1;
        if (isDone) agg.board.done += 1;
        const titleEn = ch.titleEnglish || ch.titleHindi || '';
        if (g.neet && classifySyllabusScope('NEET', g.subject, titleEn) === 'current') {
          agg.neet.total += 1;
          if (isDone) agg.neet.done += 1;
        }
        if (g.jee && classifySyllabusScope('JEE', g.subject, titleEn) === 'current') {
          agg.jee.total += 1;
          if (isDone) agg.jee.done += 1;
        }
      }
    }
  }
  const pctOf = (k: 'board' | 'neet' | 'jee'): number =>
    agg[k].total > 0 ? Math.round((agg[k].done / agg[k].total) * 100) : 0;
  return {
    boardPct: pctOf('board'),
    neetPct: pctOf('neet'),
    jeePct: pctOf('jee'),
    overallPct: overallTotal > 0 ? Math.round((overallDone / overallTotal) * 100) : 0,
    weakest: getWeakestChapterGroups(loadAttempts(), 'all')
      .filter((g) => g.total >= 3)
      .slice(0, 3)
      .map((g) => ({ subject: g.subject, chapter: g.label, acc: g.acc })),
    updatedAt: new Date().toISOString(),
  };
}

function buildCurrentVaultPushPayload(): {
  uid: string;
  storageMode: 'personal_firebase' | 'local_fallback' | 'cloud_sync';
  streakDays: number;
  avgScorePct: number;
  dailyGoalQ: number;
  completedChapters: Record<string, number>;
  testHistory: VaultTestHistoryEntry[];
  focusLogs: VaultFocusLogEntry[];
  bookmarks: VaultBookmarkEntry[];
  attemptHistory: AttemptRecord[];
  dualProgress: DualProgressSummary;
} | null {
  if (typeof state === 'undefined' || !state?.fb?.profile) return null;
  const profile = state.fb.profile;
  const hist = state.analytics.history || [];
  const avgScorePct = hist.length
    ? Math.round(hist.reduce((acc, h) => acc + Number(h.accuracyPct ?? h.percentage ?? 0), 0) / hist.length)
    : 0;
  const testHistory: VaultTestHistoryEntry[] = hist.slice(0, 50).map((h) => ({
    id: String(h.id || `t_${Date.now()}`),
    title: String(h.title || 'BSEB Mock Test'),
    subjectId: String(h.subjectId || 'biology'),
    mode: String(h.modeLabel || h.practiceMode || 'practice'),
    score: Number(h.totalEarned ?? h.mcqEarned ?? 0),
    maxMarks: Math.max(1, Number(h.totalMax ?? h.mcqMax ?? 70)),
    percentage: Math.max(0, Math.min(100, Math.round(Number(h.percentage || 0)))),
    accuracyPct: Math.max(0, Math.min(100, Math.round(Number(h.accuracyPct ?? h.percentage ?? 0)))),
    correctCount: Math.max(0, Number(h.correctCount || 0)),
    wrongCount: Math.max(0, Number(h.wrongCount || 0)),
    skippedCount: Math.max(0, Number(h.unattemptedCount || 0)),
    durationSec: Math.max(0, Number(h.durationSec || 0)),
    timestampIso: String(h.timestampIso || new Date().toISOString()),
  }));

  const focusLogs: VaultFocusLogEntry[] = Object.entries(state.focusStore.byChapter || {}).map(([k, v]) => {
    const [subId, chStr] = k.split(':');
    return {
      id: k.replace(/[^a-zA-Z0-9_-]/g, '_'),
      subjectId: subId || 'biology',
      chapterId: Number(chStr || 1) || 1,
      totalMinutes: Math.max(0, Number(v.totalMinutes || 0)),
      sessions: Math.max(0, Number(v.sessionsCount || 0)),
      updatedAt: new Date(v.lastFocusedAt || Date.now()).toISOString(),
    };
  });

  const bookmarks: VaultBookmarkEntry[] = (state.bookmarks || []).slice(0, 100).map((b) => ({
    id: `${b.subjectId}_${b.chapterId}`,
    subjectId: b.subjectId,
    chapterId: b.chapterId,
    title: b.chapterTitle,
    savedAt: new Date(b.savedAt || Date.now()).toISOString(),
  }));

  return {
    uid: profile.uid,
    storageMode: profile.storageMode,
    streakDays: Math.max(1, Number(state.analytics.streakDays || 1)),
    avgScorePct,
    dailyGoalQ: Math.max(5, Number(state.settings.dailyTargetGoal || 25)),
    completedChapters: { ...(state.completedChapters || {}) },
    testHistory,
    focusLogs,
    bookmarks,
    attemptHistory: loadAttempts().slice(-300),
    dualProgress: computeDualProgressSummary(),
  };
}

function queueFirebaseVaultSync(): void {
  if (applyingRemoteVaultSnapshot) return;
  const payload = buildCurrentVaultPushPayload();
  if (!payload || !state.fb.profile) return;
  const ob = state.onboardingDraft;
  scheduleVaultProgressPush({
    ...payload,
    testsCompleted: payload.testHistory.length,
    medium: state.settings.studyMedium || 'en',
    board: String(ob?.board || state.fb.profile.board || 'BSEB'),
    class: String(ob?.classLevel || state.fb.profile.class || '12'),
    examTrack: String(ob?.goalCategory || state.fb.profile.examTrack || 'board'),
  });

  // Sync ONLY lightweight milestone summary to Master Firebase when stats actually change
  const rtt = computeRoadToTopperProgress({
    avgScorePct: payload.avgScorePct,
    streakDays: payload.streakDays,
    testsCompleted: payload.testHistory.length,
  });
  void updateMasterTopperMilestone(
    state.fb.profile,
    {
      avgScore: payload.avgScorePct,
      streakDays: payload.streakDays,
      badgeUnlocked: rtt.qualified || state.fb.profile.role === 'topper',
    },
    {
      completedChapters: Object.keys(payload.completedChapters).length,
      testsCount: payload.testHistory.length,
      dualProgress: payload.dualProgress,
    },
  )
    .then((changed) => {
      if (changed && state.fb.profile) {
        state.fb.profile = {
          ...state.fb.profile,
          topperStats: {
            avgScore: payload.avgScorePct,
            streakDays: payload.streakDays,
            badgeUnlocked: rtt.qualified || state.fb.profile.role === 'topper',
          },
        };
      }
    })
    .catch(() => {
      // non-fatal milestone sync
    });
}

function absorbRemoteVaultSnapshotIntoAppState(snap: StudentVaultSnapshot): void {
  state.fb.vaultSnapshot = snap;
  if (snap.storageMode !== 'personal_firebase' && snap.storageMode !== 'cloud_sync') return;

  applyingRemoteVaultSnapshot = true;
  try {
    let changed = false;

    // 1. Hydrate completed chapters from personal Firestore (remote is primary source of truth)
    if (Object.keys(snap.completedChapters || {}).length > 0) {
      const mergedChapters: Record<string, number> = { ...state.completedChapters };
      for (const [rawKey, ts] of Object.entries(snap.completedChapters)) {
        const normalizedKey = rawKey.includes(':') ? rawKey : rawKey.replace('__', ':');
        if (!mergedChapters[normalizedKey] || ts > mergedChapters[normalizedKey]) {
          mergedChapters[normalizedKey] = ts;
          changed = true;
        }
      }
      if (changed) {
        state.completedChapters = mergedChapters;
        try {
          localStorage.setItem(COMPLETED_CHAPTERS_KEY, JSON.stringify(mergedChapters));
        } catch {
          // ignore
        }
      }
    }

    // 1b. Merge attempt history from personal Firestore (cross-device)
    if (Array.isArray(snap.attemptHistory) && snap.attemptHistory.length > 0) {
      const added = mergeAttempts(snap.attemptHistory);
      if (added > 0) changed = true;
    }

    // 2. Hydrate test history from personal Firestore
    if (snap.testHistory.length > 0) {
      const existingIds = new Set((state.analytics.history || []).map((h) => h.id));
      let addedTests = false;
      for (const h of snap.testHistory) {
        if (!existingIds.has(h.id)) {
          state.analytics.history.push({
            id: h.id,
            title: h.title,
            subjectId: h.subjectId,
            subjectHindi: h.subjectId.toUpperCase(),
            modeLabel: h.mode,
            mcqEarned: h.score,
            mcqMax: h.maxMarks,
            subjEarned: 0,
            subjMax: 0,
            totalEarned: h.score,
            totalMax: h.maxMarks,
            percentage: h.percentage,
            accuracyPct: h.accuracyPct,
            questionsAttempted: h.correctCount + h.wrongCount,
            correctCount: h.correctCount,
            wrongCount: h.wrongCount,
            unattemptedCount: h.skippedCount,
            durationSec: h.durationSec,
            date: h.timestampIso.slice(0, 10),
            timestampIso: h.timestampIso,
          });
          existingIds.add(h.id);
          addedTests = true;
        }
      }
      if (addedTests) {
        state.analytics.history.sort((a, b) =>
          String(b.timestampIso || '').localeCompare(String(a.timestampIso || '')),
        );
        changed = true;
      }
    }

    // 3. Hydrate streak days (keep max verified streak)
    if (snap.streakDays > (state.analytics.streakDays || 1)) {
      state.analytics.streakDays = snap.streakDays;
      changed = true;
    }

    // 4. Hydrate focus logs
    if (snap.focusLogs.length > 0) {
      for (const fl of snap.focusLogs) {
        const key = `${fl.subjectId}:${fl.chapterId}`;
        const prev = state.focusStore.byChapter[key];
        if (!prev || fl.totalMinutes > prev.totalMinutes) {
          state.focusStore.byChapter[key] = {
            totalMinutes: fl.totalMinutes,
            sessionsCount: Math.max(prev?.sessionsCount || 0, fl.sessions),
            lastFocusedAt: Date.parse(fl.updatedAt) || Date.now(),
          };
          changed = true;
        }
      }
    }

    // 5. Hydrate bookmarks
    if (snap.bookmarks.length > 0) {
      for (const bm of snap.bookmarks) {
        const exists = state.bookmarks.some(
          (b) => b.subjectId === bm.subjectId && b.chapterId === bm.chapterId,
        );
        if (!exists) {
          state.bookmarks.push({
            subjectId: bm.subjectId,
            subjectHindi: bm.subjectId.toUpperCase(),
            chapterId: bm.chapterId,
            chapterTitle: bm.title || `Chapter ${bm.chapterId}`,
            savedAt: Date.parse(bm.savedAt) || Date.now(),
          });
          changed = true;
        }
      }
    }

    if (changed) {
      try {
        localStorage.setItem(ANALYTICS_KEY, JSON.stringify(state.analytics));
        localStorage.setItem('bseb_chapter_focus_sessions_v1', JSON.stringify(state.focusStore));
        localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(state.bookmarks));
      } catch {
        // ignore local mirror error
      }
      // Silent background sync: never close modals/drawers or disrupt active typing/scrolling
      if (!isAnyModalOrInteractiveOverlayOpen() && !state.activeTest) {
        renderApp();
      }
    }
  } finally {
    applyingRemoteVaultSnapshot = false;
  }
}

async function mountStudentVaultForProfile(
  profile: MasterUserProfile,
  _options?: { interactive?: boolean; allowRedirect?: boolean },
): Promise<StudentVaultSnapshot> {
  const snap = await connectStudentVault(
    {
      uid: profile.uid,
      email: profile.email,
      storageMode: profile.storageMode,
      remoteProfile: profile,
    },
    {
      onSnapshotUpdate: (s: StudentVaultSnapshot) => {
        absorbRemoteVaultSnapshotIntoAppState(s);
      },
      onSyncError: (msg: string) => {
        state.fb.vaultSyncToast = ui(`Sync note: ${msg}`, `सिंक सूचना: ${msg}`);
      },
    },
  );
  queueFirebaseVaultSync();
  return snap;
}

function buildFirebaseUiCtx(): FirebaseUiContext {
  const hist = state.analytics.history || [];
  const avgScorePct = hist.length
    ? Math.round(hist.reduce((acc, h) => acc + Number(h.accuracyPct ?? h.percentage ?? 0), 0) / hist.length)
    : 0;
  const roadToTopper = computeRoadToTopperProgress({
    avgScorePct,
    streakDays: Math.max(1, Number(state.analytics.streakDays || 1)),
    testsCompleted: hist.length,
  });

  return {
    isEn: state.settings.studyMedium === 'en',
    authReady: state.fb.authReady,
    authBusy: state.fb.authBusy,
    authError: state.fb.authError,
    profile: state.fb.profile,
    viewAsRole: state.fb.viewAsRole,
    viewAsPerspectiveId: readViewAsPerspectiveId(),
    vaultSnapshot: state.fb.vaultSnapshot,
    vaultSyncToast: state.fb.vaultSyncToast,
    contentCdnConfig: state.fb.contentCdnConfig,
    contentCdnStatus: state.fb.contentCdnStatus,
    contentCdnBusy: state.fb.contentCdnBusy,
    contentCdnHealth: state.fb.contentCdnHealth,
    leaderboardConfig: state.fb.leaderboardConfig,
    leaderboardAdminStatus: state.fb.leaderboardAdminStatus,
    topperModalOpen: state.fb.topperModalOpen,
    topperTab: state.fb.topperTab,
    topperLoading: state.fb.topperLoading,
    topperLeaderboard: state.fb.topperLeaderboard,
    selectedTopperAuthor: state.fb.selectedTopperAuthor,
    topperNotesLoading: state.fb.topperNotesLoading,
    topperNotes: state.fb.topperNotes,
    noteSubjectDraft: state.fb.noteSubjectDraft,
    noteTitleDraft: state.fb.noteTitleDraft,
    noteBodyDraft: state.fb.noteBodyDraft,
    noteTagsDraft: state.fb.noteTagsDraft,
    notePublishing: state.fb.notePublishing,
    noteStatusToast: state.fb.noteStatusToast,
    roadToTopper,
    mentorModalOpen: state.fb.mentorModalOpen,
    mentorLoading: state.fb.mentorLoading,
    mentorDistrictFilter: state.fb.mentorDistrictFilter,
    mentorStudents: state.fb.mentorStudents,
    mentorError: state.fb.mentorError,
    adminModalOpen: state.fb.adminModalOpen,
    adminTab: state.fb.adminTab,
    adminAuditLogs: state.fb.adminAuditLogs,
    adminAuditLoading: state.fb.adminAuditLoading,
    adminDeletionRequests: state.fb.adminDeletionRequests,
    adminDeletionLoading: state.fb.adminDeletionLoading,
    adminDeletionBusyUid: state.fb.adminDeletionBusyUid,
    adminDeletionStatus: state.fb.adminDeletionStatus,
    adminInspectGrants: state.fb.adminInspectGrants,
    adminInspectGrantsDraft: state.fb.adminInspectGrantsDraft,
    adminInspectGrantsBusy: state.fb.adminInspectGrantsBusy,
    adminInspectGrantsStatus: state.fb.adminInspectGrantsStatus,
    adminLoading: state.fb.adminLoading,
    adminQSyncing: state.fb.adminQSyncing,
    adminQSyncStatus: state.fb.adminQSyncStatus,
    adminQSubjects: state.fb.adminQSubjects,
    adminQItems: state.fb.adminQItems,
    adminQClassFilter: state.fb.adminQClassFilter,
    adminQSubjectFilter: state.fb.adminQSubjectFilter,
    adminQChapterFilter: state.fb.adminQChapterFilter,
    adminQSourceFilter: state.fb.adminQSourceFilter,
    adminQTypeFilter: state.fb.adminQTypeFilter,
    adminQSearch: state.fb.adminQSearch,
    adminQPage: state.fb.adminQPage,
    adminQEditItem: state.fb.adminQEditItem,
    adminQCountsByClass: state.fb.adminQCountsByClass,
    adminFeatureControls: state.fb.adminFeatureControls,
    adminFeatureScopeId: state.fb.adminFeatureScopeId,
    adminFeatureSaving: state.fb.adminFeatureSaving,
    adminFeatureStatus: state.fb.adminFeatureStatus,
    adminError: state.fb.adminError,
    adminEmailFilter: state.fb.adminEmailFilter,
    adminDistrictFilter: state.fb.adminDistrictFilter,
    adminRoleFilter: state.fb.adminRoleFilter,
    adminUsers: state.fb.adminUsers,
    adminPageIndex: state.fb.adminPageIndex,
    adminHasMore: state.fb.adminHasMore,
    adminRoleSavingUid: state.fb.adminRoleSavingUid,
    adminToast: state.fb.adminToast,
    adminCrashReports: state.fb.adminCrashReports,
    adminCrashStatusFilter: state.fb.adminCrashStatusFilter,
    adminQuestionReports: state.fb.adminQuestionReports || [],
    adminQuestionReportStatusFilter: state.fb.adminQuestionReportStatusFilter,
    adminQuestionReportBusyId: state.fb.adminQuestionReportBusyId,
    adminTeamRooms: state.fb.adminTeamRooms || [],
    uninstallRequests: state.fb.uninstallRequests,
    customRoles: state.fb.customRoles,
    googleAuthEnabled: state.fb.authSettings ? state.fb.authSettings.googleAuthEnabled !== false : true,
    adminCrashLoading: state.fb.adminCrashLoading,
    adminCrashError: state.fb.adminCrashError,
    adminCrashExpandedId: state.fb.adminCrashExpandedId,
    adminCrashActionBusyId: state.fb.adminCrashActionBusyId,
    inspectorOpen: state.fb.inspectorOpen,
    inspectorLoading: state.fb.inspectorLoading,
    inspectorData: state.fb.inspectorData,
  };
}

async function handleGoogleMasterSignIn(): Promise<void> {
  if (state.fb.authBusy) return;
  state.fb.authBusy = true;
  state.fb.authError = '';
  renderApp();

  try {
    const res = await signInWithGoogleMaster({
      district: getLocalStudentDistrict(),
      state: 'Bihar',
    });

    state.fb.profile = res.profile;
    state.fb.emailVerified = Boolean(res.user.emailVerified);
    state.fb.lastOauthAccessToken = res.oauthAccessToken;
    state.fb.authReady = true;
    if (res.profile.name && (!state.settings.studentName || state.settings.studentName === 'Student')) {
      state.settings.studentName = res.profile.name;
      saveSettings(state.settings);
    }
    saveStudentIdentity(res.profile.name, res.profile.district);
    state.fb.authBusy = false;
    renderApp();
    schedulePostAuthDeferredWarmup();

    if (res.isFirstTimeSetup && !isOnboardingDone()) {
      state.onboardingDraft.studentName = res.profile.name || '';
      state.onboardingStep = 1;
      state.onboardingOpen = true;
      renderApp();
    } else {
      await mountStudentVaultForProfile(res.profile, {
        interactive: true,
        allowRedirect: false,
      });
      state.fb.vaultSyncToast = ui(
        'Signed in · Central Progress Sync active',
        'साइन-इन सफल · सेंट्रल प्रोग्रेस सिंक सक्रिय',
      );
      renderApp();
    }
    requestCommunityStateRefresh(false);
  } catch (err) {
    state.fb.authBusy = false;
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('auth/redirect-initiated')) {
      renderApp();
      return;
    }
    if (!msg.includes('popup-closed-by-user')) {
      state.fb.authError = ui(`Google Sign-In failed: ${msg}`, `Google साइन-इन विफल: ${msg}`);
    }
    renderApp();
  }
}

// Every localStorage key that holds data scoped to the signed-in student.
// Keys owned by other modules are mirrored here as literals so sign-out cleanup
// stays in one auditable place (SEC-20).
const USER_SCOPED_LOCAL_STORAGE_KEYS: readonly string[] = [
  COMPLETED_CHAPTERS_KEY,
  ANALYTICS_KEY,
  BOOKMARKS_KEY,
  SAVED_QUESTIONS_KEY,
  QUICK_REV_KEY,
  DAILY_TARGET_PLAN_KEY,
  SEEN_HISTORY_KEY,
  ACTIVE_DATES_KEY,
  SEEN_NOTICES_KEY,
  DL_EBOOKS_KEY,
  PREFS_KEY,
  IN_PROGRESS_NOTES_KEY,
  IN_PROGRESS_REV_KEY,
  PRINT_PREFS_KEY,
  CBT_EXAM_THEME_KEY,
  CUSTOM_FLASHCARDS_KEY,
  'bseb_chapter_focus_sessions_v1', // FocusTrackerStore
  'bseb_ncert_chapter_quiz_scores_v1', // Chapter quiz scores
  'bseb_saarthi_pinned_topics_v1', // Pinned topics
  'bseb_saarthi_exam_day_checklist_v1', // Exam-day checklist
  'bseb_saarthi_omr_mode_v1', // CBT OMR mode
  'bseb_saarthi_streak_freeze_v1', // Streak freeze shield
  'bseb_local_topper_public_notes_v1', // Local topper strategy notes
  'bseb_saarthi_pending_crash_queue_v1', // Encrypted pending crash reports
  'bseb_student_district_v1', // Student district identity
  'abhyasos_target_track_v1', // Selected study track
  'bseb_daily_target_goal_v1', // Portal daily-goal mirror
  'bseb_student_avatar_v1', // Portal avatar choice
  'bseb_onboarding_profile_v1', // Portal onboarding board/class profile
  'bseb_completed_chapters_v1', // Legacy portal completed-chapters key
  'bseb_notes_studio_analytics_v1', // Legacy portal analytics key
  BOOKMARKS_KEY, // Notes studio bookmarks
  'bseb_custom_snap_flashcards_v1', // Portal snap-to-flashcard deck
  'abhyasos_tutor_custom_qs_v1', // Tutor custom question bank
  'abhyasos.emailVerified.v1', // Per-account email OTP verification flag
  'abhyasos.verifiedPhone.v1', // Per-account phone OTP verification
  'abhyasos.cachedMasterProfile.v1', // Cached Master Firebase profile
  'abhyasos_attempt_history_v1', // Per-user attempt history
  'bseb_cached_leaderboard_v1', // Cached leaderboard snapshot
  'bseb_cached_community_state_v1', // Cached community state
  'abhyasos.questionBank.imported.v1', // Imported custom question bank
  'abhyasos.questionOverrides.v1', // Admin/user question overrides cache
];

/**
 * Clears every user-scoped localStorage key and in-memory slice on sign-out so
 * a shared device cannot leak the previous student's study data to the next
 * user. Keep this as the single source of truth for sign-out cleanup (SEC-20).
 */
function clearUserLocalDataOnSignOut(): void {
  // Stop per-user timers before dropping their state.
  stopFocusTimerInterval();
  stopTopicRecallTimer();
  state.topicRecallGate = null;

  // 1) Remove user-scoped localStorage keys, including every encrypted vault snapshot.
  try {
    USER_SCOPED_LOCAL_STORAGE_KEYS.forEach((key) => localStorage.removeItem(key));
    // Simulated-role/demo state must not carry over to the next signed-in user.
    localStorage.removeItem('abhyasos.viewAsPerspective.v1');
    localStorage.removeItem('abhyasos.viewAsTrack.v1');
    localStorage.removeItem('abhyasos_view_as_role_v1');
    localStorage.removeItem('abhyasos.demoStudentMode.v1');
    localStorage.removeItem('abhyasos.demoStudentProfile.v1');
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (key && (key.startsWith(ENCRYPTED_VAULT_PREFIX) || key.startsWith('abhyasos.featureGrants.v1.'))) {
        localStorage.removeItem(key);
      }
    }
    state.fb.userFeatureGrants = {};
    state.fb.userFeatureGrantsUid = '';
  } catch {
    // ignore storage errors
  }

  // 2) Clear native (Android WebView) mirrors so they cannot rehydrate the data.
  try {
    const bridge = getNativeBridge() as
      | (NativeAndroidBridge & { saveSavedQuestionsJson?: (_json: string) => void })
      | undefined;
    bridge?.saveCustomFlashcardsJson?.('[]');
    bridge?.saveSavedQuestionsJson?.('[]');
    // Legacy BYOB bridge clearByobVaultConfig removed; vault reset handled by disconnectStudentVault().
    bridge?.setStudentIdentity?.('Student', 'Patna');
  } catch {
    // ignore bridge errors on web preview
  }

  // 3) Reset identity and preferences to defaults (PREFS_KEY was just removed).
  state.settings = loadSettings();
  applyDocumentTheme(state.settings.themeMode, state.settings.accentColor, state.settings.uiScale);
  state.profileDraft = {
    studentName: state.settings.studentName,
    studentDistrict: 'Patna',
    studentAvatar: state.settings.studentAvatar,
    targetBoardScore: state.settings.targetBoardScore,
    studyMedium: state.settings.studyMedium,
    activeLanguageSubject: (state.settings.activeLanguageSubject || 'hindi') as ActiveLanguageSubject,
    goalCategory: 'board',
    board: 'BSEB',
    classLevel: state.settings.classLevel || '12',
    board11: (state.settings.board11 || 'CBSE') as 'CBSE' | 'BSEB',
    stream: 'pcmb',
    targetTrackId: loadSelectedTrackId(),
    enabledSubjects: [...state.settings.enabledSubjects],
    dailyTargetGoal: state.settings.dailyTargetGoal,
  };
  state.onboardingDraft = {
    studentName: state.settings.studentName,
    studentDistrict: 'Patna',
    studentAvatar: state.settings.studentAvatar,
    studyMedium: state.settings.studyMedium,
    activeLanguageSubject: (state.settings.activeLanguageSubject || 'hindi') as ActiveLanguageSubject,
    targetTrackId: loadSelectedTrackId(),
    enabledSubjects: [...state.settings.enabledSubjects],
    themeMode: state.settings.themeMode,
    dailyTargetGoal: state.settings.dailyTargetGoal,
    cardsGoal: 5,
    chaptersGoal: 1,
    goalCategory: 'board',
    board: 'BSEB',
    classLevel: state.settings.classLevel || '12',
    stream: 'pcmb',
    targetBoardScore: state.settings.targetBoardScore,
  };

  // 4) Reset user-scoped in-memory slices.
  state.completedChapters = {};
  state.bookmarks = [];
  state.savedQuestions = [];
  state.analytics = defaultAnalytics();
  state.seenHistory = {};
  state.pinnedTopics = [];
  state.examDayChecklist = {};
  state.inProgressNotes = [];
  state.inProgressRevision = null;
  state.chapterQuizScores = {};
  state.chapterQuiz = null;
  state.focusStore = { byChapter: {}, history: [] };
  state.activeStudyDates = [];
  state.streakFreezeInfo = syncStreakFreezeShield([]);
  // syncStreakFreezeShield re-seeds a default shield row; drop it so nothing user-scoped remains.
  try {
    localStorage.removeItem('bseb_saarthi_streak_freeze_v1');
  } catch {
    // ignore storage errors
  }
  state.noticesSeenIds = [];
  state.downloadedEbookIds = {};
  state.customFlashcards = [];
  state.quickRev = loadQuickRevState();
  state.print = loadSavedPrintState(state.settings);
  state.cbtExamTheme = loadCbtExamTheme();
  state.cbtOmrMode = false;
  state.targetPlan = loadDailyTargetPlan(state.settings.dailyTargetGoal);
  state.activeTrackId = loadSelectedTrackId();
  state.activeTest = null;
  state.pendingExamSession = null;
  state.pendingSprintLaunch = null;
  state.qrSprint = null;
  state.inAppPdfViewer = null;

  // 5) Reset auth/session state.
  state.fb.profile = null;
  state.fb.emailVerified = false;
  state.fb.lastOauthAccessToken = null;
  state.fb.viewAsRole = null;
  state.demoStudentMode = false;
  state.demoStudentProfile = null;
  state.fb.authError = '';
  state.fb.adminModalOpen = false;
  state.fb.mentorModalOpen = false;
  state.fb.inspectorOpen = false;
  state.fb.inspectorData = null;
  state.fb.topperModalOpen = false;
  state.fb.topperNotes = [];
  state.fb.topperLeaderboard = [];
  state.fb.selectedTopperAuthor = null;
  state.fb.mentorStudents = [];
  state.fb.mentorStudentsLoaded = false;
  state.fb.mentorStudentsAttempted = false;
  state.fb.adminUsers = [];
  state.fb.adminUsersLoaded = false;
  state.fb.adminUsersAttempted = false;
  state.fb.adminCrashReports = [];
  state.fb.noteTitleDraft = '';
  state.fb.noteBodyDraft = '';
  state.fb.noteTagsDraft = '';
  state.fb.vaultSnapshot = resetStudentVaultSnapshot();
}

async function handleGoogleMasterSignOut(): Promise<void> {
  if (activeVaultInspectorCleanup) {
    await activeVaultInspectorCleanup();
    activeVaultInspectorCleanup = null;
  }
  if (state.fb.inspectorOpen || activeVaultInspectorCleanup) {
    const { closeActiveStudentVaultInspector } = await import('./services/adminInspectorService');
    await closeActiveStudentVaultInspector();
  }
  try {
    await disconnectStudentVault();
    await signOutMaster();
  } catch {
    // Network sign-out can fail; local cleanup must still happen on this device.
  } finally {
    clearUserLocalDataOnSignOut();
  }
  cancelBackgroundContentPrefetch();
  state.fb.vaultSyncToast = ui(
    'Signed out — local study data cleared.',
    'साइन आउट हुआ — स्थानीय अध्ययन डेटा साफ़ किया गया।',
  );
  renderApp();
}

const CONTENT_PREFETCH_MARKER_PREFIX = 'abhyasos.contentPrefetch.v1.';
let activePrefetchAbort: AbortController | null = null;
let activePrefetchUid: string | null = null;

function cancelBackgroundContentPrefetch(): void {
  if (activePrefetchAbort) {
    try {
      activePrefetchAbort.abort();
    } catch {
      /* ignore */
    }
    activePrefetchAbort = null;
  }
  activePrefetchUid = null;
}

function scheduleBackgroundContentPrefetch(uid: string): void {
  const cleanUid = String(uid || '').trim();
  if (!cleanUid) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  const markerKey = `${CONTENT_PREFETCH_MARKER_PREFIX}${cleanUid}`;
  try {
    const raw = localStorage.getItem(markerKey);
    if (raw) {
      const parsed = JSON.parse(raw) as { v?: number; completed?: boolean };
      if (parsed && parsed.v === 1 && parsed.completed) return;
    }
  } catch {
    /* ignore */
  }
  if (activePrefetchUid === cleanUid && activePrefetchAbort) return;

  cancelBackgroundContentPrefetch();
  const ctrl = new AbortController();
  activePrefetchAbort = ctrl;
  activePrefetchUid = cleanUid;

  const run = async () => {
    try {
      if (ctrl.signal.aborted || state.fb.profile?.uid !== cleanUid) return;
      const subjectsIndex = await fetchEdgeContentJson<PrefetchSubjectEntry[]>('subjects_index.json', {
        signal: ctrl.signal,
      }).catch(() => []);
      if (ctrl.signal.aborted || state.fb.profile?.uid !== cleanUid) return;
      if (!Array.isArray(subjectsIndex) || subjectsIndex.length === 0) return;

      const [modelPapersIndex, otaManifest] = await Promise.all([
        fetchEdgeContentJson<PrefetchModelPaperEntry[]>('model_papers/index.json', {
          signal: ctrl.signal,
        }).catch(() => []),
        fetchEdgeContentJson<{ bundles?: Array<{ files?: Array<{ path?: string; bytes?: number }> }> }>('bundles/index.json', {
          signal: ctrl.signal,
        }).catch(() => null),
      ]);
      if (ctrl.signal.aborted || state.fb.profile?.uid !== cleanUid) return;

      const enabledSubjects = getVisibleSubjects().map((s) => s.id);
      const plan = buildContentPrefetchPlan({
        subjectsIndex,
        enabledSubjectIds: enabledSubjects.length ? enabledSubjects : null,
        otaManifest,
        modelPapersIndex,
      });
      if (!plan.totalFiles) return;

      let completed = 0;
      let failed = 0;
      let cursor = 0;
      const concurrency = 3;

      const worker = async () => {
        while (!ctrl.signal.aborted && state.fb.profile?.uid === cleanUid) {
          const idx = cursor++;
          if (idx >= plan.files.length) return;
          const file = plan.files[idx];
          try {
            const already = await isEdgeContentCached(file);
            if (!already) {
              await fetchEdgeContentJson(file, { signal: ctrl.signal });
            }
            completed += 1;
          } catch (err) {
            if (ctrl.signal.aborted || (err instanceof Error && err.name === 'AbortError')) return;
            failed += 1;
          }
        }
      };

      await Promise.all(Array.from({ length: Math.min(concurrency, plan.files.length) }, () => worker()));
      if (ctrl.signal.aborted || state.fb.profile?.uid !== cleanUid) return;

      if (failed === 0 && completed === plan.totalFiles) {
        try {
          localStorage.setItem(
            markerKey,
            JSON.stringify({
              v: 1,
              completed: true,
              completedAt: new Date().toISOString(),
              totalFiles: plan.totalFiles,
              estimatedBytes: plan.estimatedBytes,
            }),
          );
        } catch {
          /* ignore quota */
        }
        const sizeNote = plan.estimatedBytes > 0 ? ` (${formatBytesCompact(plan.estimatedBytes)})` : '';
        state.fb.vaultSyncToast = ui(
          `Offline cache ready: ${plan.totalFiles} study files${sizeNote}`,
          `ऑफ़लाइन कैश तैयार: ${plan.totalFiles} अध्ययन फ़ाइलें${sizeNote}`,
        );
      }
    } catch {
      // Never throw into auth flow; retry next launch
    } finally {
      if (activePrefetchAbort === ctrl) {
        activePrefetchAbort = null;
        activePrefetchUid = null;
      }
    }
  };

  const w = window as unknown as {
    requestIdleCallback?: (_cb: () => void, _opts?: { timeout?: number }) => number;
  };
  if (typeof w.requestIdleCallback === 'function') {
    w.requestIdleCallback(() => void run(), { timeout: 2500 });
  } else {
    window.setTimeout(() => void run(), 1500);
  }
}

let userFeatureGrantsAttemptedUid = '';

async function loadUserFeatureGrantsForUid(uid: string): Promise<void> {
  const cleanUid = String(uid || '').trim();
  if (!cleanUid) return;
  if (userFeatureGrantsAttemptedUid === cleanUid && state.fb.userFeatureGrantsUid === cleanUid) return;
  try {
    const svc = await import('./services/userEntitlementsService');
    const cached = svc.getCachedFeatureGrants(cleanUid);
    if (Object.keys(cached).length > 0 && state.fb.profile?.uid === cleanUid) {
      state.fb.userFeatureGrants = cached;
      state.fb.userFeatureGrantsUid = cleanUid;
    }
    const fresh = await svc.loadFeatureGrants(cleanUid);
    if (state.fb.profile?.uid !== cleanUid) return;
    state.fb.userFeatureGrants = fresh;
    state.fb.userFeatureGrantsUid = cleanUid;
    userFeatureGrantsAttemptedUid = cleanUid;
    renderApp();
  } catch {
    // non-blocking; retry on next launch/render
  }
}

function schedulePostAuthDeferredWarmup(): void {
  if (postAuthWarmupScheduled || !state.fb.profile) return;
  postAuthWarmupScheduled = true;
  const bridgeForPoll = getNativeBridge();
  noticeSyncManager.startBackgroundPolling(
    15 * 60 * 1000,
    (res) => {
      if (!state.fb.profile || !isNoticeAutofetchActive()) return;
      state.notices = filterNoticesForStudentProfile(res.notices, getActiveStudentProfileScope());
      state.noticesLastSynced = res.syncedAtIso;
      state.noticesSyncSource = res.source;
      if (!isAnyModalOrInteractiveOverlayOpen() && (state.tab === 'dashboard' || state.noticesDrawerOpen)) {
        renderApp();
      }
    },
    createNativeNoticeFetcher(bridgeForPoll),
    () => Boolean(state.fb.profile) && isNoticeAutofetchActive(),
  );
  // Defer non-critical metadata fetches so authenticated dashboard paints first, and NEVER preload
  // heavy study banks/chapters/taxonomy on Owner/Admin/Tutor/Mentor dashboards until needed.
  window.setTimeout(() => {
    if (!state.fb.profile) return;
    void loadAppVersionInfo();
    const role = getFrontPageRole();
    if ((role === 'student' || role === 'topper') && isNoticeAutofetchActive()) {
      void loadOfficialNotices(false);
    }
    if (isOnboardingDone()) {
      void runSilentPostSetupOtaSync();
    }
    if (state.fb.profile?.uid) {
      void loadUserFeatureGrantsForUid(state.fb.profile.uid);
      scheduleBackgroundContentPrefetch(state.fb.profile.uid);
    }
  }, 400);
}

let authSessionEpoch = 0;

function startMasterFirebaseAuthListener(): void {
  if (unsubMasterAuthHandle) return;
  void resolveGoogleRedirectResult({
    district: getLocalStudentDistrict(),
    state: 'Bihar',
  })
    .then((res) => {
      if (!res || state.fb.profile) return;
      state.fb.authReady = true;
      state.fb.authProfileFetchFailed = false;
      state.fb.authError = '';
      state.fb.signedInUid = res.user.uid;
      state.fb.profile = res.profile;
      state.fb.emailVerified = Boolean(res.user.emailVerified);
      state.fb.lastOauthAccessToken = res.oauthAccessToken;
      rehydrateViewAsRoleFromStorage();
      void ensureSubjectsIndexLoaded();
      renderApp();
    })
    .catch((err) => {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('[AbhyasOS Auth] Redirect result error:', msg);
      state.fb.authError = ui(`Google Sign-In redirect failed: ${msg}`, `Google साइन-इन रीडायरेक्ट विफल: ${msg}`);
      renderApp();
    });

  unsubMasterAuthHandle = subscribeMasterAuth((user) => {
    const epoch = ++authSessionEpoch;
    if (!user) {
      cancelBackgroundContentPrefetch();
      stopAuthenticatedCloudListeners();
      noticeSyncManager.stopBackgroundPolling();
      postAuthWarmupScheduled = false;
      state.fb.authReady = true;
      state.fb.authProfileFetchFailed = false;
      state.fb.signedInUid = '';
      state.fb.profile = null;
      state.fb.emailVerified = false;
      state.fb.ownDeletionRequest = null;
      void disconnectStudentVault();
      renderApp();
      return;
    }
    state.fb.signedInUid = user.uid;
    if (state.fb.authBusy) return;
    void ensureMasterUserProfile(user, {
      district: getLocalStudentDistrict(),
      state: 'Bihar',
    })
      .then(async ({ profile, createdNew }) => {
        if (epoch !== authSessionEpoch || state.fb.authBusy) return;
        state.fb.authReady = true;
        state.fb.authProfileFetchFailed = false;
        state.fb.authError = '';
        state.fb.profile = profile;
        void ensureSubjectsIndexLoaded();
        state.fb.emailVerified = Boolean(user.emailVerified);
        rehydrateViewAsRoleFromStorage();
        if (createdNew && !isOnboardingDone()) {
          state.onboardingDraft.studentName = profile.name || '';
          state.onboardingStep = 1;
          state.onboardingOpen = true;
        } else if (!createdNew) {
          state.onboardingOpen = false;
        }
        void startOwnUninstallLockListener();
        void startAuthSettingsListener();
        void startCustomRolesListener();
        void startUpdateRouterListener();
        void startFeatureControlsListener();
        void fetchOwnDataDeletionRequest(profile.uid).then((req) => {
          if (epoch === authSessionEpoch && state.fb.profile?.uid === profile.uid) {
            state.fb.ownDeletionRequest = req;
            renderApp();
          }
        }).catch(() => undefined);
        await mountStudentVaultForProfile(profile, { interactive: false });
        if (epoch !== authSessionEpoch || state.fb.profile?.uid !== profile.uid) return;
        requestCommunityStateRefresh(false);
        renderApp();
        schedulePostAuthDeferredWarmup();
      })
      .catch((err) => {
        if (epoch !== authSessionEpoch) return;
        state.fb.authReady = true;
        state.fb.authProfileFetchFailed = true;
        const errCode = (err as { code?: string })?.code || '';
        state.fb.authError =
          errCode === 'auth/operation-not-allowed'
            ? ui(
                'Email sign-in Firebase Console me disabled hai — Google Sign-In ya Email OTP use karo.',
                'Email sign-in Firebase Console में बंद है — Google Sign-In या Email OTP उपयोग करें।'
              )
            : err instanceof Error
              ? err.message
              : String(err);
        renderApp();
      });
  });
}

async function openTopperLoungeModal(initialTab: 'leaderboard' | 'hard_mock' | 'notes' = 'leaderboard'): Promise<void> {
  state.fb.topperModalOpen = true;
  state.fb.topperTab = initialTab;
  state.fb.topperNotes = getMyLocalTopperNotes();
  state.fb.selectedTopperAuthor = null;
  await ensureFirebaseCloudModals();
  renderApp();
  if (state.fb.profile || state.fb.leaderboardConfig.allowGuestView !== false) {
    await refreshTopperLeaderboard();
  }
}

async function refreshTopperLeaderboard(): Promise<void> {
  state.fb.topperLoading = true;
  renderApp();
  try {
    state.fb.topperLeaderboard = await fetchAllIndiaTopperLeaderboard(state.fb.leaderboardConfig.maxEntries);
  } finally {
    state.fb.topperLoading = false;
    renderApp();
  }
}

async function openMentorHubModal(): Promise<void> {
  if (!state.fb.profile || (state.fb.profile.role !== 'mentor' && state.fb.profile.role !== 'admin')) return;
  state.fb.mentorModalOpen = true;
  state.fb.mentorDistrictFilter =
    state.fb.profile.role === 'admin' ? state.fb.mentorDistrictFilter || 'all' : state.fb.profile.district;
  await ensureFirebaseCloudModals();
  renderApp();
  await refreshMentorDistrictRoster();
}

async function refreshMentorDistrictRoster(): Promise<void> {
  if (!state.fb.profile) return;
  state.fb.mentorLoading = true;
  state.fb.mentorError = '';
  renderApp();
  try {
    state.fb.mentorStudents = await fetchMentorDistrictStudents({
      callerProfile: state.fb.profile,
      districtFilter: state.fb.mentorDistrictFilter,
    });
    state.fb.mentorStudentsLoaded = true;
  } catch (err) {
    state.fb.mentorError = err instanceof Error ? err.message : String(err);
  } finally {
    state.fb.mentorStudentsAttempted = true;
    state.fb.mentorLoading = false;
    renderApp();
  }
}

async function closeVaultInspectorCleanly(): Promise<void> {
  state.fb.inspectorOpen = false;
  state.fb.inspectorLoading = false;
  state.fb.inspectorData = null;
  if (activeVaultInspectorCleanup) {
    const fn = activeVaultInspectorCleanup;
    activeVaultInspectorCleanup = null;
    await fn();
  }
  if (state.fb.inspectorOpen || activeVaultInspectorCleanup) {
    const { closeActiveStudentVaultInspector } = await import('./services/adminInspectorService');
    await closeActiveStudentVaultInspector();
  }
}

async function loadAdminCrashReports(): Promise<void> {
  if (!state.fb.profile || state.fb.profile.role !== 'admin') return;
  state.fb.adminCrashLoading = true;
  state.fb.adminCrashError = '';
  renderApp();
  const { fetchCrashReportsAsAdmin } = await import('./services/adminInspectorService');
  try {
    state.fb.adminCrashReports = await fetchCrashReportsAsAdmin(state.fb.profile, 50);
    try {
      state.fb.adminQuestionReports = await fetchQuestionReports(50);
    } catch {
      state.fb.adminQuestionReports = [];
    }
  } catch (err) {
    state.fb.adminCrashError = formatFirestoreErrorForUser(err, 'Failed to load crash reports.');
  } finally {
    state.fb.adminCrashLoading = false;
    renderApp();
  }
}

async function loadAdminAuditLogs(): Promise<void> {
  if (!state.fb.profile || state.fb.profile.role !== 'admin') return;
  state.fb.adminAuditLoading = true;
  renderApp();
  try {
    const { fetchAdminAuditLogs } = await import('./services/adminInspectorService');
    state.fb.adminAuditLogs = await fetchAdminAuditLogs({ callerProfile: state.fb.profile, maxEntries: 50 });
  } catch (err) {
    state.fb.adminError = formatFirestoreErrorForUser(err, 'Failed to load audit log.', state.settings.studyMedium === 'en' ? 'en' : 'hi');
  } finally {
    state.fb.adminAuditLoading = false;
    renderApp();
  }
}

async function loadAdminDeletionRequests(): Promise<void> {
  if (!state.fb.profile || state.fb.profile.role !== 'admin') return;
  state.fb.adminDeletionLoading = true;
  state.fb.adminDeletionStatus = '';
  renderApp();
  try {
    const { fetchDataDeletionRequests } = await import('./services/adminInspectorService');
    state.fb.adminDeletionRequests = await fetchDataDeletionRequests({ callerProfile: state.fb.profile, maxEntries: 50 });
  } catch (err) {
    state.fb.adminDeletionStatus = formatFirestoreErrorForUser(
      err,
      'Failed to load deletion requests.',
      state.settings.studyMedium === 'en' ? 'en' : 'hi',
    );
  } finally {
    state.fb.adminDeletionLoading = false;
    renderApp();
  }
}

async function loadAdminTeamRooms(): Promise<void> {
  if (!state.fb.profile || state.fb.profile.role !== 'admin') return;
  try {
    state.fb.adminTeamRooms = await fetchExamRooms(30);
  } catch {
    state.fb.adminTeamRooms = [];
  }
  renderApp();
}

async function openAdminDashboardModal(): Promise<void> {
  if (!state.fb.profile || state.fb.profile.role !== 'admin') return;
  closeAllTopBarSheets();
  state.fb.adminModalOpen = true;
  state.fb.adminPageIndex = 0;
  state.fb.adminCursorStack = [null];
  state.fb.adminToast = '';
  await closeVaultInspectorCleanly();
  // Deferred feature CSS: admin workspace styles load only when the admin
  // workspace view opens (not on the signed-out gate).
  void import('./styles/09-overhaul-admin-workspace.css');
  await ensureFirebaseCloudModals();
  renderApp();
  void startAdminUninstallQueueListener();
  await Promise.all([loadAdminUsersPageAt(0), loadAdminCrashReports()]);
}

async function loadAdminUsersPageAt(pageIdx: number): Promise<void> {
  if (!state.fb.profile || state.fb.profile.role !== 'admin') return;
  state.fb.adminLoading = true;
  state.fb.adminError = '';
  renderApp();
  try {
    const cursor = state.fb.adminCursorStack[pageIdx] ?? null;
    const { fetchAdminUsersPage } = await import('./services/adminInspectorService');
    const fetchPromise = fetchAdminUsersPage({
      callerProfile: state.fb.profile,
      filter: {
        emailQuery: state.fb.adminEmailFilter,
        district: state.fb.adminDistrictFilter,
        role: state.fb.adminRoleFilter,
      },
      cursor,
    });
    const res = await Promise.race([
      fetchPromise,
      new Promise<never>((_, reject) => {
        window.setTimeout(() => reject(new Error('ADMIN_USERS_TIMEOUT')), 8000);
      }),
    ]);
    state.fb.adminUsers = res.users;
    state.fb.adminUsersLoaded = true;
    state.fb.adminPageIndex = pageIdx;
    state.fb.adminNextCursor = res.lastCursor;
    state.fb.adminHasMore = res.hasMore;
    if (res.lastCursor) {
      state.fb.adminCursorStack[pageIdx + 1] = res.lastCursor;
    }
  } catch (err) {
    state.fb.adminError =
      err instanceof Error && err.message === 'ADMIN_USERS_TIMEOUT'
        ? ui(
            'Loading users took longer than 8 seconds. Check your connection and tap Retry.',
            'उपयोगकर्ता लोड होने में 8 सेकंड से अधिक समय लगा। नेटवर्क जांचें और पुनः प्रयास करें।',
          )
        : formatFirestoreErrorForUser(err, 'Failed to load admin users.');
  } finally {
    state.fb.adminUsersAttempted = true;
    state.fb.adminLoading = false;
    renderApp();
  }
}

function bindFirebaseCloudEvents(): void {
  // Google Sign-In buttons (Top bar, Nav drawer, Dashboard, Settings)
  ['btnTopBarGoogleSignIn', 'btnNavGoogleSignIn', 'btnDashGoogleSignIn', 'btnSettingsGoogleSignIn', 'btnAuthGateGoogle'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', () => {
      state.navDrawerOpen = false;
      void handleGoogleMasterSignIn();
    });
  });

  // Google Sign-Out buttons
  ['btnNavFirebaseSignOut', 'btnSettingsGoogleSignOut'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', () => {
      state.navDrawerOpen = false;
      void handleGoogleMasterSignOut();
    });
  });

  document.getElementById('btnNavOpenTopperLoungeFromCard')?.addEventListener('click', () => {
    state.navDrawerOpen = false;
    void openTopperLoungeModal('leaderboard');
  });

  // Topper Lounge openers
  ['btnTopBarOpenTopperLounge', 'btnNavOpenTopperLounge', 'btnDashOpenTopperLounge', 'btnSettingsOpenTopperLounge'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', () => {
      state.navDrawerOpen = false;
      state.settingsModalOpen = false;
      void openTopperLoungeModal('leaderboard');
    });
  });

  // Mentor Hub openers
  ['btnTopBarOpenMentor', 'btnNavOpenMentorHub', 'btnDashOpenMentorHub'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', () => {
      state.navDrawerOpen = false;
      void openMentorHubModal();
    });
  });

  // Pan-India Admin Dashboard openers (strictly role === 'admin')
  ['btnTopBarOpenAdmin', 'btnNavOpenAdminDashboard', 'btnDashOpenAdminDashboard', 'btnSettingsOpenAdminDash'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', () => {
      state.navDrawerOpen = false;
      state.settingsModalOpen = false;
      void openAdminDashboardModal();
    });
  });

  // Owner/Admin 1-Tap View As Role Switcher (shared by buttons + Admin header select)
  const applyViewAsRoleSelection = (role: UserRole) => {
    if (state.fb.profile?.role !== 'admin' && state.fb.profile?.role !== 'tester') return;
    if (role.startsWith('custom:')) {
      const customExists = (state.fb.customRoles || []).some(
        (r) => String(r.roleId || '') === role.slice('custom:'.length)
      );
      if (!customExists) return;
      state.fb.viewAsRole = role as unknown as UserRole;
      state.fb.adminModalOpen = false;
      state.tab = 'dashboard';
      try {
        localStorage.setItem(
          'abhyasos.viewAsPerspective.v1',
          JSON.stringify({ id: role, role, track: null, at: Date.now() })
        );
        localStorage.removeItem('abhyasos.viewAsTrack.v1');
        localStorage.setItem('abhyasos_view_as_role_v1', role);
      } catch {
        // storage unavailable — perspective still applies for this session
      }
      renderApp();
      return;
    }
    if (!role || !['admin', 'mentor', 'topper', 'student', 'tester', 'tutor'].includes(role)) return;
    state.fb.viewAsRole = role === 'admin' ? null : role;
    if (role !== 'admin') {
      state.fb.adminModalOpen = false;
    }
    if (role !== 'student' && role !== 'topper') {
      state.tab = 'dashboard';
    }
    const perspectiveId =
      role === 'student'
        ? 'free-student'
        : role === 'topper'
          ? 'verified-student'
          : role;
    try {
      localStorage.setItem(
        'abhyasos.viewAsPerspective.v1',
        JSON.stringify({ id: perspectiveId, role: state.fb.viewAsRole, track: null, at: Date.now() })
      );
      localStorage.removeItem('abhyasos.viewAsTrack.v1');
      localStorage.setItem('abhyasos_view_as_role_v1', perspectiveId);
    } catch {
      // storage unavailable — perspective still applies for this session
    }
    renderApp();
  };
  document.querySelectorAll<HTMLButtonElement>('[data-set-view-as-role]').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyViewAsRoleSelection(btn.dataset.setViewAsRole as UserRole);
    });
  });
  const selAdminViewAsRole = document.getElementById('selAdminViewAsRole') as HTMLSelectElement | null;
  selAdminViewAsRole?.addEventListener('change', () => {
    applyViewAsRoleSelection(selAdminViewAsRole.value as UserRole);
  });
  document.getElementById('btnExitViewAsRole')?.addEventListener('click', () => {
    if (state.fb.profile?.role !== 'admin' && state.fb.profile?.role !== 'tester') return;
    state.fb.viewAsRole = null;
    state.tab = 'dashboard';
    try {
      localStorage.removeItem('abhyasos.viewAsPerspective.v1');
      localStorage.removeItem('abhyasos.viewAsTrack.v1');
      localStorage.removeItem('abhyasos_view_as_role_v1');
    } catch {
      // storage unavailable
    }
    renderApp();
  });
  // View As switcher (owner/admin/tester only; simulation stays local).
  document.getElementById('btnViewAsPill')?.addEventListener('click', (ev) => {
    ev.stopPropagation();
    const menu = document.getElementById('viewAsPillMenu');
    const pillBtn = document.getElementById('btnViewAsPill');
    if (menu) {
      const opening = menu.hidden;
      menu.hidden = !opening;
      pillBtn?.setAttribute('aria-expanded', String(opening));
    }
  });
  document.querySelectorAll<HTMLButtonElement>('[data-set-view-as-perspective]').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyViewAsPerspective(btn.dataset.setViewAsPerspective || '');
    });
  });
  document.getElementById('btnCloseUninstallPopup')?.addEventListener('click', () => {
    state.uninstallReleasePopup = null;
    renderApp();
  });
  void bootstrapPublicAppConfigOnce();
    try {
      const demoRaw = localStorage.getItem('abhyasos.demoStudentProfile.v1');
      if (demoRaw) state.demoStudentProfile = JSON.parse(demoRaw);
      if (localStorage.getItem('abhyasos.demoStudentMode.v1') === '1' && state.demoStudentProfile) {
        state.demoStudentMode = true;
      }
    } catch {
      // ignore malformed demo storage
    }
    if (state.fb.profile?.role === 'admin') {
      void loadAdminUsersPageAt(0);
      void loadAdminCrashReports();
    }
    // Offline first-launch: seed role-gated UI from the cached profile until
    // Firebase Auth + Firestore sync completes (or confirms signed-out).
    if (!state.fb.profile) {
      void (async () => {
        try {
          const cachedProfile = getCachedMasterProfile();
          if (cachedProfile && !state.fb.profile) {
            state.fb.profile = cachedProfile;
            rehydrateViewAsRoleFromStorage();
            renderApp();
            scheduleBackgroundContentPrefetch(cachedProfile.uid);
          }
        } catch {
          // no cache (first-ever launch) — guest UI until auth resolves
        }
      })();
    }

  // Dashboard Pure Science & Entrance Track Selector
  document.getElementById('btnToggleTrackPicker')?.addEventListener('click', () => {
    state.trackPickerExpanded = !state.trackPickerExpanded;
    renderApp();
  });
  // OEM store update routing (visible only when admin published that store).
  document.querySelectorAll<HTMLButtonElement>('[data-oem-store-update]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pkg = btn.dataset.oemPkg || '';
      const url = btn.dataset.oemUrl || '';
      const bridge = getNativeBridge();
      try {
        if (bridge?.openOemStoreUpdate) bridge.openOemStoreUpdate(pkg, url);
        else if (url) window.open(url, '_blank');
      } catch {
        if (url) window.open(url, '_blank');
      }
    });
  });
  const readOemRouterForm = () => {
    const stores: Record<string, { published: boolean; url: string; packageName: string }> = {};
    document.querySelectorAll<HTMLInputElement>('[data-oem-published]').forEach((el) => {
      const key = el.dataset.oemPublished || '';
      const urlEl = document.querySelector<HTMLInputElement>(`[data-oem-url="${key}"]`);
      const pkgEl = document.querySelector<HTMLInputElement>(`[data-oem-pkg="${key}"]`);
      stores[key] = {
        published: el.checked,
        url: urlEl?.value.trim() || '',
        packageName: pkgEl?.value.trim() || '',
      };
    });
    return {
      globalOemRouterEnabled:
        (document.getElementById('chkOemRouterEnabled') as HTMLInputElement | null)?.checked ??
        false,
      stores,
    };
  };
  const refreshOemStatusPills = () => {
    const cfg = readOemRouterForm();
    document.querySelectorAll<HTMLElement>('[data-oem-status]').forEach((pill) => {
      const key = pill.dataset.oemStatus || '';
      const live = cfg.globalOemRouterEnabled && cfg.stores[key]?.published;
      pill.textContent = live ? '🟢 Live via OTA' : '🔒 Hidden (Draft)';
    });
  };
  document.querySelectorAll<HTMLInputElement>('[data-oem-published]').forEach((el) => {
    el.addEventListener('change', () => refreshOemStatusPills());
  });
  document.getElementById('chkOemRouterEnabled')?.addEventListener('change', () => {
    refreshOemStatusPills();
  });
  document.getElementById('btnPublishOemRouter')?.addEventListener('click', async () => {
    const st = document.getElementById('oemRouterStatus');
    try {
      const svc = await import('./services/updateRouterService');
      await svc.saveUpdateRouterConfig(state.fb.profile, readOemRouterForm());
      refreshOemStatusPills();
      if (st) {
        st.textContent =
          '✓ Published: Firestore app_config/update_router saved. Student devices par realtime reveal hoga; OTA manifest mirror ke liye update_router.json commit karke sync chalao.';
      }
    } catch {
      if (st) st.textContent = 'Publish failed — admin sign-in/network check karo.';
    }
  });
  document.getElementById('btnDownloadOemRouterJson')?.addEventListener('click', async () => {
    const st = document.getElementById('oemRouterStatus');
    try {
      const qb = await import('./services/questionBankService');
      qb.downloadTextFile(
        'update_router.json',
        JSON.stringify(readOemRouterForm(), null, 2),
        'application/json'
      );
      if (st) {
        st.textContent =
          '✓ update_router.json download — repo root par commit karke sync:android chalao, OTA manifest mirror ho jayega.';
      }
    } catch {
      if (st) st.textContent = 'Download failed.';
    }
  });
  const oemMasterEl = document.getElementById('chkOemRouterEnabled') as HTMLInputElement | null;
  if (oemMasterEl && !oemMasterEl.dataset.loaded) {
    oemMasterEl.dataset.loaded = '1';
    void (async () => {
      try {
        const svc = await import('./services/updateRouterService');
        const cfg = await svc.loadUpdateRouterConfig();
        oemMasterEl.checked = cfg.globalOemRouterEnabled;
        for (const [key, store] of Object.entries(cfg.stores)) {
          const pub = document.querySelector<HTMLInputElement>(`[data-oem-published="${key}"]`);
          if (pub) pub.checked = store.published;
          const urlEl = document.querySelector<HTMLInputElement>(`[data-oem-url="${key}"]`);
          if (urlEl) urlEl.value = store.url;
          const pkgEl = document.querySelector<HTMLInputElement>(`[data-oem-pkg="${key}"]`);
          if (pkgEl) pkgEl.value = store.packageName;
        }
        refreshOemStatusPills();
      } catch {
        // leave router hidden — defaults remain unpublished
      }
    })();
  }
  // Role front-page dashboards: demo builder, admin tabs, tutor/mentor/tester tools.
  document.getElementById('btnToggleDemoBuilder')?.addEventListener('click', () => {
    state.demoBuilderOpen = !state.demoBuilderOpen;
    renderApp();
  });
  document.getElementById('btnCreateDemoStudent')?.addEventListener('click', () => {
    const name =
      (document.getElementById('inpDemoName') as HTMLInputElement | null)?.value.trim() ||
      'Demo Student';
    const classLevel =
      (document.getElementById('selDemoClass') as HTMLSelectElement | null)?.value || '10';
    const trackId =
      (document.getElementById('selDemoTrack') as HTMLSelectElement | null)?.value ||
      state.activeTrackId;
    const demo = { name, classLevel, trackId };
    state.demoStudentProfile = demo;
    state.demoStudentMode = true;
    state.demoBuilderOpen = false;
    try {
      localStorage.setItem('abhyasos.demoStudentProfile.v1', JSON.stringify(demo));
      localStorage.setItem('abhyasos.demoStudentMode.v1', '1');
    } catch {
      // storage unavailable — demo still applies this session
    }
    state.activeTrackId = saveSelectedTrackId(trackId);
    state.tab = 'dashboard';
    renderApp();
  });
  document.getElementById('btnExitDemoStudent')?.addEventListener('click', () => {
    state.demoStudentMode = false;
    try {
      localStorage.removeItem('abhyasos.demoStudentMode.v1');
    } catch {
      // ignore
    }
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-role-admin-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.roleAdminTab;
      if (tab) state.fb.adminTab = tab as typeof state.fb.adminTab;
      void openAdminDashboardModal();
    });
  });
  document.getElementById('btnRoleOpenSettings')?.addEventListener('click', () => {
    openModal('account');
  });
  document.querySelectorAll<HTMLButtonElement>('[data-subject-quiz]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const subjectId = btn.dataset.subjectQuiz || 'physics';
      state.qrSubjectId = subjectId;
      void openChapterQuiz(subjectId, 1, true).catch(() => undefined);
    });
  });
  document.getElementById('btnLoadMentorBatch')?.addEventListener('click', () => {
    void refreshMentorDistrictRoster();
  });
  document.getElementById('btnMentorBroadcastSend')?.addEventListener('click', () => {
    const st = document.getElementById('mentorBroadcastStatus');
    const message =
      (document.getElementById('txtMentorBroadcast') as HTMLTextAreaElement | null)?.value.trim() ||
      '';
    if (!message) {
      if (st) st.textContent = 'Pehle message likho.';
      return;
    }
    try {
      localStorage.setItem(
        'abhyasos.mentorBroadcastDraft.v1',
        JSON.stringify({ message, at: new Date().toISOString() })
      );
    } catch {
      // storage unavailable
    }
    if (st) st.textContent = '✓ Broadcast draft saved (device-local).';
  });
  document.getElementById('btnSimulateCrash')?.addEventListener('click', () => {
    const st = document.getElementById('simulateCrashStatus');
    try {
      const raw = localStorage.getItem('abhyasos.simulatedCrashes.v1');
      const list = raw ? (JSON.parse(raw) as unknown[]) : [];
      const entries = Array.isArray(list) ? list : [];
      entries.push({ at: new Date().toISOString(), source: 'tester-dashboard-simulator' });
      localStorage.setItem('abhyasos.simulatedCrashes.v1', JSON.stringify(entries.slice(-20)));
      if (st) st.textContent = `✓ Simulated test crash recorded locally (${entries.length}).`;
    } catch {
      if (st) st.textContent = 'Simulation failed — storage unavailable.';
    }
  });
  document.querySelectorAll<HTMLButtonElement>('[data-select-abhyas-track]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tid = btn.dataset.selectAbhyasTrack || '';
      if (!tid) return;
      state.activeTrackId = saveSelectedTrackId(tid);
      state.onboardingDraft.targetTrackId = state.activeTrackId;
      const meta = getTrackMetaById(state.activeTrackId);
      state.trackPickerExpanded = false;
      triggerCompletionPop(`${meta.badge} ${meta.name}`);
      renderApp();
    });
  });
  const examPackDocBindCallbacks: ExamPackBindCallbacks = {
    onTrackChange: (tid) => {
      state.activeTrackId = saveSelectedTrackId(tid);
      state.onboardingDraft.targetTrackId = state.activeTrackId;
      renderApp();
    },
    onOpenTab: (tab) => {
      state.tab = tab === 'tests' ? 'tests' : tab === 'revision' ? 'revision' : 'notes';
      renderApp();
      window.scrollTo({ top: 0 });
    },
    onOpenNotes: (subjectId, chapterId) => {
      void (async () => {
        state.tab = 'notes';
        state.notesTopMode = 'notes';
        state.activeSubjectId = subjectId;
        state.qrSubjectId = subjectId;
        state.activeScope = 'single';
        state.activeChapterId = chapterId;
        state.activeSelectedChapterIds = new Set([chapterId]);
        try {
          const loaded = await ensureSubjectLoaded(subjectId);
          const foundCh = loaded.chapters.find((c) => c.id === chapterId);
          if (foundCh) state.activeUnitId = foundCh.unitId;
        } catch {
          // notes view will load on render
        }
        state.notesViewMode = 'reader';
        renderApp();
        document.getElementById('mainViewport')?.scrollTo(0, 0);
      })();
    },
    onOpenRevision: (subjectId) => {
      state.qrSubjectId = subjectId;
      state.activeSubjectId = subjectId;
      state.tab = 'revision';
      renderApp();
      window.scrollTo({ top: 0 });
    },
    onQuestionMistakes: (items) => {
      for (const it of items) {
        recordQuickRevMistake(it.subjectId, it.chapterId, it as never);
      }
    },
    onDataChanged: () => {
      renderApp();
    },
    teamTransport: mainTeamTransport,
    onSubmitReport: (report) => {
      void addQuestionReport(report);
    },
  };
  // bindExamPackEvents needs the lazily imported module; bind once it loads.
  requestExamPackDocBind(examPackDocBindCallbacks);
  document.querySelectorAll<HTMLElement>('[data-official-feed-card]').forEach((el) => {
    if (el.dataset.jeeFeedLoaded) return;
    el.dataset.jeeFeedLoaded = '1';
    const kind = el.dataset.kind === 'NEET' ? 'NEET' : 'JEE';
    void (async () => {
      try {
        // The exam-pack chunk must be here before the card can render; wait
        // for the lazy load (the feed fetch result is cached).
        const examPackUi = await ensureExamPackUiLoaded();
        let feed = kind === 'NEET' ? neetOfficialFeedCache : jeeOfficialFeedCache;
        if (!feed) {
          feed = await fetchOfficialFeedJson(kind);
          if (kind === 'NEET') neetOfficialFeedCache = feed;
          else jeeOfficialFeedCache = feed;
        }
        el.outerHTML = examPackUi.renderJeeOfficialCardHtml(feed, state.settings.studyMedium === 'en', kind, { attempts: loadAttempts(), completedKeys: Object.keys(state.completedChapters), examDates: loadExamDates() });
        const newCard = document.querySelector<HTMLElement>('[data-official-feed-card]');
        if (newCard) {
          examPackUi.bindExamPackEvents(newCard, {
            onOpenTab: (tab) => {
              state.tab = tab === 'tests' ? 'tests' : tab === 'revision' ? 'revision' : 'notes';
              renderApp();
              window.scrollTo({ top: 0 });
            },
            onOpenNotes: (subjectId, chapterId) => {
              void (async () => {
                state.tab = 'notes';
                state.notesTopMode = 'notes';
                state.activeSubjectId = subjectId;
                state.qrSubjectId = subjectId;
                state.activeScope = 'single';
                state.activeChapterId = chapterId;
                state.activeSelectedChapterIds = new Set([chapterId]);
                try {
                  const loaded = await ensureSubjectLoaded(subjectId);
                  const foundCh = loaded.chapters.find((c) => c.id === chapterId);
                  if (foundCh) state.activeUnitId = foundCh.unitId;
                } catch {
                  // notes view will load on render
                }
                state.notesViewMode = 'reader';
                renderApp();
                document.getElementById('mainViewport')?.scrollTo(0, 0);
              })();
            },
            onOpenRevision: (subjectId) => {
              state.qrSubjectId = subjectId;
              state.activeSubjectId = subjectId;
              state.tab = 'revision';
              renderApp();
              window.scrollTo({ top: 0 });
            },
            onQuestionMistakes: (items) => {
              for (const it of items) {
                recordQuickRevMistake(it.subjectId, it.chapterId, it as never);
              }
            },
            onDataChanged: () => {
              renderApp();
            },
            teamTransport: mainTeamTransport,
            onSubmitReport: (report) => {
              void addQuestionReport(report);
            },
          });
        }
      } catch {
        // Keep the shell card with official source links.
      }
    })();
  });

  // Notices page: auto-fetch feeds on open + manual Refresh (both work; no admin needed)
  document.querySelectorAll<HTMLElement>('[data-notices-page-list]').forEach((listEl) => {
    if (listEl.dataset.noticesLoaded) return;
    listEl.dataset.noticesLoaded = '1';
    void (async () => {
      try {
        const [jeeRes, neetRes] = await Promise.allSettled([fetchOfficialFeedJson('JEE'), fetchOfficialFeedJson('NEET')]);
        if (jeeRes.status === 'fulfilled') jeeOfficialFeedCache = jeeRes.value;
        if (neetRes.status === 'fulfilled') neetOfficialFeedCache = neetRes.value;
      } catch {
        // keep whatever is cached/bundled
      }
      listEl.innerHTML = getNoticesPageModule()?.renderNoticesPageListHtml(noticesPageDeps()) ?? '';
      {
        const seen = loadFeedNoticesSeen();
        for (const feed of [jeeOfficialFeedCache, neetOfficialFeedCache]) {
          for (const n of feed?.notifications || []) seen.add(n.url);
        }
        saveFeedNoticesSeen(seen);
      }
      listEl.querySelectorAll<HTMLElement>('[data-notice-read]').forEach((card) => {
        card.addEventListener('click', () => {
          const id = card.dataset.noticeRead;
          if (id && !state.noticesSeenIds.includes(id)) {
            state.noticesSeenIds = [...state.noticesSeenIds, id];
            saveSeenNoticeIds(state.noticesSeenIds);
            card.classList.remove('unread');
            card.querySelector('[data-notice-new]')?.remove();
          }
        });
      });
    })();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-notices-page-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const f = btn.dataset.noticesPageFilter;
      if (f === 'all' || f === 'board' || f === 'jee' || f === 'neet') {
        state.noticesPageFilter = f;
        renderApp();
      }
    });
  });
  document.getElementById('btnAdminRefreshRooms')?.addEventListener('click', () => {
    void loadAdminTeamRooms();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-room-delete]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const code = btn.dataset.adminRoomDelete || '';
      if (!code) return;
      const ok = await deleteExamRoom(code).catch(() => false);
      state.fb.adminToast = ok
        ? ui(`Team room ${code} deleted.`, `टीम रूम ${code} हटा दिया गया।`)
        : ui('Could not delete room (already gone?).', 'रूम नहीं हट सका।');
      await loadAdminTeamRooms();
    });
  });
  document.getElementById('btnRefreshNoticesPage')?.addEventListener('click', () => {
    jeeOfficialFeedCache = null;
    neetOfficialFeedCache = null;
    void loadOfficialNotices(true);
    renderApp();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-report-cbt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = state.activeTest;
      if (!t) return;
      const idx = Number(btn.dataset.reportCbt || 0);
      const m = t.mcqs[idx];
      if (!m) return;
      const openReport = (examPackUi: typeof import('@shared/utils/examPackUiShared')) => {
        examPackUi.openQuestionReportModal(document, {
          subjectId: t.subjectId,
          subject: t.subjectHindi || t.subjectId,
          chapterId: m.chapterId || 1,
          chapter: m.chapterTitle || '',
          qtype: 'mcq',
          questionText: state.settings.studyMedium === 'en' ? m.questionEn || m.question : m.question,
        });
      };
      if (examPackUiModule) {
        openReport(examPackUiModule);
      } else {
        // ensureExamPackUiLoaded() re-renders once the chunk arrives (so the
        // modal markup exists), then this trailing open runs.
        void ensureExamPackUiLoaded().then(openReport).catch(() => undefined);
      }
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-dual-rev-subject]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sid = btn.dataset.dualRevSubject || '';
      if (!sid) return;
      void (async () => {
        state.qrSubjectId = sid;
        state.activeSubjectId = sid;
        state.qrSelectedChapters.clear();
        state.qrSelectedTopic = '';
        try {
          const loaded = await ensureSubjectLoaded(sid);
          state.qrChapterId = loaded.chapters[0]?.id || 1;
        } catch {
          state.qrChapterId = 1;
        }
        state.qrCardIdx = 0;
        renderApp();
      })();
    });
  });

  // Topper Lounge controls
  document.getElementById('btnCloseTopperLounge')?.addEventListener('click', () => {
    state.fb.topperModalOpen = false;
    renderApp();
  });
  document.getElementById('topperLoungeBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      state.fb.topperModalOpen = false;
      renderApp();
    }
  });
  document.querySelectorAll<HTMLButtonElement>('[data-topper-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.topperTab as 'leaderboard' | 'hard_mock' | 'notes';
      if (tab) {
        state.fb.topperTab = tab;
        renderApp();
      }
    });
  });
  document.getElementById('btnRefreshTopperLb')?.addEventListener('click', () => {
    void refreshTopperLeaderboard();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-read-topper-notes]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const uid = btn.dataset.readTopperNotes || '';
      const target = state.fb.topperLeaderboard.find((x) => x.uid === uid);
      if (!target) return;
      state.fb.topperTab = 'notes';
      state.fb.selectedTopperAuthor = target;
      state.fb.topperNotesLoading = true;
      renderApp();
      try {
        state.fb.topperNotes = await fetchStrategyNotesFromTopper(target);
      } finally {
        state.fb.topperNotesLoading = false;
        renderApp();
      }
    });
  });
  document.getElementById('btnClearTopperAuthor')?.addEventListener('click', () => {
    state.fb.selectedTopperAuthor = null;
    state.fb.topperNotes = getMyLocalTopperNotes();
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-launch-hard-mock]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const subId = btn.dataset.launchHardMock || 'biology';
      state.fb.topperModalOpen = false;
      void launchCommunityTestEvent({
        eventId: `topper_hard_${subId}_${Date.now()}`,
        title: `🏅 Topper Hard-Mode Mock (${subId.toUpperCase()})`,
        subjectId: subId,
        questionCount: 35,
        durationMinutes: 30,
        isLiveMega: false,
      });
    });
  });
  const selSub = document.getElementById('selTopperNoteSubject') as HTMLSelectElement | null;
  selSub?.addEventListener('change', () => {
    state.fb.noteSubjectDraft = selSub.value;
  });
  const inpTitle = document.getElementById('inpTopperNoteTitle') as HTMLInputElement | null;
  inpTitle?.addEventListener('input', () => {
    state.fb.noteTitleDraft = inpTitle.value;
  });
  const txtBody = document.getElementById('txtTopperNoteBody') as HTMLTextAreaElement | null;
  txtBody?.addEventListener('input', () => {
    state.fb.noteBodyDraft = txtBody.value;
  });
  const inpTags = document.getElementById('inpTopperNoteTags') as HTMLInputElement | null;
  inpTags?.addEventListener('input', () => {
    state.fb.noteTagsDraft = inpTags.value;
  });
  document.getElementById('btnPublishTopperNote')?.addEventListener('click', async () => {
    if (!state.fb.profile || state.fb.notePublishing) return;
    state.fb.notePublishing = true;
    state.fb.noteStatusToast = '';
    renderApp();
    try {
      const note = await publishTopperStrategyNote({
        profile: state.fb.profile,
        subjectId: state.fb.noteSubjectDraft,
        title: state.fb.noteTitleDraft,
        body: state.fb.noteBodyDraft,
        tags: state.fb.noteTagsDraft.split(','),
      });
      state.fb.noteTitleDraft = '';
      state.fb.noteBodyDraft = '';
      state.fb.noteTagsDraft = '';
      state.fb.selectedTopperAuthor = null;
      state.fb.topperNotes = getMyLocalTopperNotes();
      state.fb.noteStatusToast =
        note.source === 'personal_firebase'
          ? ui('Published directly to your Personal Firebase public_notes!', 'आपके पर्सनल Firebase public_notes पर प्रकाशित हुआ!')
          : ui('Published to local Topper Notes (connect Personal Firebase for pan-India public sharing).', 'लोकल टॉपर नोट्स में सहेजा गया।');
    } catch (err) {
      state.fb.noteStatusToast = err instanceof Error ? err.message : String(err);
    } finally {
      state.fb.notePublishing = false;
      renderApp();
    }
  });

  // Mentor Hub controls
  document.getElementById('btnCloseMentorHub')?.addEventListener('click', () => {
    state.fb.mentorModalOpen = false;
    renderApp();
  });
  document.getElementById('mentorHubBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      state.fb.mentorModalOpen = false;
      renderApp();
    }
  });
  const selMentorDist = document.getElementById('selMentorDistrict') as HTMLSelectElement | null;
  selMentorDist?.addEventListener('change', () => {
    state.fb.mentorDistrictFilter = selMentorDist.value;
    void refreshMentorDistrictRoster();
  });
  document.getElementById('btnRefreshMentorRoster')?.addEventListener('click', () => {
    void refreshMentorDistrictRoster();
  });

  // Pan-India Admin Dashboard & Live Student Vault Inspector controls
  const closeAdminAll = async () => {
    await closeVaultInspectorCleanly();
    state.fb.adminModalOpen = false;
    renderApp();
  };
  document.getElementById('btnCloseAdminDashboard')?.addEventListener('click', () => {
    void closeAdminAll();
  });
  document.getElementById('adminDashBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      void closeAdminAll();
    }
  });
  const inpAdminEmail = document.getElementById('inpAdminEmailSearch') as HTMLInputElement | null;
  inpAdminEmail?.addEventListener('input', () => {
    state.fb.adminEmailFilter = inpAdminEmail.value;
  });
  const selAdminDist = document.getElementById('selAdminDistrict') as HTMLSelectElement | null;
  selAdminDist?.addEventListener('change', () => {
    state.fb.adminDistrictFilter = selAdminDist.value;
  });
  const selAdminRole = document.getElementById('selAdminRole') as HTMLSelectElement | null;
  selAdminRole?.addEventListener('change', () => {
    state.fb.adminRoleFilter = selAdminRole.value as UserRole | 'all';
  });
  document.getElementById('btnAdminApplyFilters')?.addEventListener('click', () => {
    state.fb.adminCursorStack = [null];
    void loadAdminUsersPageAt(0);
  });
  document.getElementById('btnAdminRetryUsers')?.addEventListener('click', () => {
    void loadAdminUsersPageAt(state.fb.adminPageIndex || 0);
  });
  document.getElementById('btnGenUninstallApproval')?.addEventListener('click', async () => {
    const out = document.getElementById('adminApprovalOut');
    const uid =
      (document.getElementById('inpAdminApprovalUid') as HTMLInputElement | null)?.value.trim() ||
      '';
    if (!out) return;
    if (!uid) {
      out.textContent = 'Student UID daalo pehle.';
      return;
    }
    const { deriveUninstallApprovalCode } = await import('./services/uninstallProtectionService');
    const code = await deriveUninstallApprovalCode(uid);
    out.textContent = `🔑 Approval code for ${uid}: ${code} (aaj valid)`;
  });
  // --- Firebase Studio: rules editor/deploy, DB explorer, health monitor ---
  const studioLog = (line: string) => {
    const el = document.getElementById('firebaseDeployLog') as HTMLPreElement | null;
    if (el) el.textContent = `${el.textContent || ''}${new Date().toLocaleTimeString()}  ${line}\n`;
  };
  const applyRulesTemplate = async () => {
    const key =
      (document.getElementById('selRulesTemplate') as HTMLSelectElement | null)?.value || 'strict';
    const svc = await import('./services/firebaseStudioService');
    const tpl = svc.RULES_TEMPLATES[key];
    const ta = document.getElementById('txtFirestoreRules') as HTMLTextAreaElement | null;
    if (tpl && ta) ta.value = tpl;
  };
  document.getElementById('selRulesTemplate')?.addEventListener('change', () => {
    void applyRulesTemplate();
  });
  document.getElementById('btnApplyRulesTemplate')?.addEventListener('click', () => {
    void applyRulesTemplate();
  });
  document.getElementById('btnSaveDeployRules')?.addEventListener('click', async () => {
    const st = document.getElementById('firebaseDeployStatus');
    const ta = document.getElementById('txtFirestoreRules') as HTMLTextAreaElement | null;
    const text = ta?.value || '';
    if (!text.trim()) {
      if (st) st.textContent = 'Rules text khaali hai.';
      return;
    }
    const svc = await import('./services/firebaseStudioService');
    const hash = svc.simpleTextHash(text);
    const cmd = `npx firebase deploy --only firestore:rules --project ${svc.FIREBASE_PROJECT_ID || '<project-id>'}`;
    studioLog(`$ save rules draft (hash ${hash}, ${text.length} chars)`);
    studioLog('$ npm run deploy:rules   # firebase deploy --only firestore:rules');
    try {
      await svc.updateFirebaseDeployStatus(state.fb.profile, {
        status: 'deploy_requested',
        rulesHash: hash,
        rulesText: text,
        command: cmd,
      });
      studioLog('✓ Draft saved to Firestore system_config/firebase_status (status=deploy_requested)');
      studioLog(`$ ${cmd}`);
      studioLog('ℹ Terminal se deploy karo (repo root par) — WebView se direct CLI deploy possible nahi hai, isliye command copy karo.');
      if (st) st.textContent = `✓ Draft saved (hash ${hash}). Terminal command console me ready hai.`;
    } catch {
      studioLog('✖ Firestore status update failed — admin sign-in/network check karo.');
      if (st) st.textContent = 'Save failed — admin sign-in/network check karo.';
    }
  });
  document.getElementById('btnCopyDeployCommand')?.addEventListener('click', async () => {
    const st = document.getElementById('firebaseDeployStatus');
    const svc = await import('./services/firebaseStudioService');
    const cmd = `npm run deploy:rules  # or: npx firebase deploy --only firestore:rules --project ${svc.FIREBASE_PROJECT_ID}`;
    try {
      await navigator.clipboard.writeText(cmd);
      studioLog(`$ copy: ${cmd}`);
      if (st) st.textContent = '✓ Deploy command copied.';
    } catch {
      studioLog(`$ ${cmd}`);
      if (st) st.textContent = 'Clipboard unavailable — command console me dikh raha hai.';
    }
  });
  let studioDocsCache: Array<{ id: string; data: Record<string, unknown> }> = [];
  const renderStudioDocs = (filter: string) => {
    const listEl = document.getElementById('studioDocsList');
    if (!listEl) return;
    const q = filter.trim().toLowerCase();
    const rows = studioDocsCache.filter(
      (r) =>
        !q ||
        r.id.toLowerCase().includes(q) ||
        JSON.stringify(r.data).toLowerCase().includes(q)
    );
    listEl.innerHTML = rows.length
      ? rows
          .map(
            (r) =>
              `<div class="focus-shield-paused-row"><span><strong>${esc(r.id)}</strong> <span class="fb-cell-sub">${esc(JSON.stringify(r.data).slice(0, 140))}</span></span><span style="display:flex;gap:6px;"><button type="button" class="btn btn-sm" data-studio-edit="${esc(r.id)}">✏️ Edit</button><button type="button" class="btn btn-sm settings-danger-btn" data-studio-delete="${esc(r.id)}">🗑️</button></span></div>`
          )
          .join('')
      : `<div class="fb-cell-sub">Koi document nahi mila.</div>`;
  };
  const studioStatusEl = () => document.getElementById('studioStatus');
  const loadStudioDocs = async () => {
    const st = studioStatusEl();
    const coll =
      (document.getElementById('selStudioCollection') as HTMLSelectElement | null)?.value ||
      'users';
    try {
      const svc = await import('./services/firebaseStudioService');
      studioDocsCache = await svc.listStudioDocuments(coll, 25);
      renderStudioDocs(
        (document.getElementById('inpStudioSearch') as HTMLInputElement | null)?.value || ''
      );
      if (st) st.textContent = `✓ ${coll}: ${studioDocsCache.length} document(s) loaded.`;
    } catch {
      if (st) st.textContent = 'Load failed — permissions/network check karo.';
    }
  };
  document.getElementById('btnStudioList')?.addEventListener('click', () => {
    void loadStudioDocs();
  });
  document.getElementById('btnStudioSync')?.addEventListener('click', () => {
    void loadStudioDocs();
  });
  document.getElementById('inpStudioSearch')?.addEventListener('input', (ev) => {
    renderStudioDocs((ev.currentTarget as HTMLInputElement).value);
  });
  document.getElementById('studioDocsList')?.addEventListener('click', async (ev) => {
    const target = ev.target as HTMLElement;
    const editBtn = target.closest('[data-studio-edit]') as HTMLElement | null;
    const delBtn = target.closest('[data-studio-delete]') as HTMLElement | null;
    const coll =
      (document.getElementById('selStudioCollection') as HTMLSelectElement | null)?.value ||
      'users';
    if (editBtn) {
      const id = editBtn.dataset.studioEdit || '';
      const row = studioDocsCache.find((r) => r.id === id);
      const idInput = document.getElementById('inpStudioDocId') as HTMLInputElement | null;
      const jsonTa = document.getElementById('txtStudioJson') as HTMLTextAreaElement | null;
      if (idInput) idInput.value = id;
      if (jsonTa && row) jsonTa.value = JSON.stringify(row.data, null, 2);
      return;
    }
    if (delBtn) {
      const id = delBtn.dataset.studioDelete || '';
      const st = studioStatusEl();
      try {
        const svc = await import('./services/firebaseStudioService');
        await svc.deleteStudioDocument(coll, id);
        if (st) st.textContent = `✓ Deleted ${coll}/${id}.`;
      } catch {
        if (st) st.textContent = 'Delete failed — permissions check karo.';
      }
      void loadStudioDocs();
    }
  });
  document.getElementById('btnStudioSaveDoc')?.addEventListener('click', async () => {
    const st = studioStatusEl();
    const coll =
      (document.getElementById('selStudioCollection') as HTMLSelectElement | null)?.value ||
      'users';
    const id =
      (document.getElementById('inpStudioDocId') as HTMLInputElement | null)?.value.trim() ||
      '';
    const text =
      (document.getElementById('txtStudioJson') as HTMLTextAreaElement | null)?.value || '';
    try {
      const data = JSON.parse(text) as Record<string, unknown>;
      if (!data || typeof data !== 'object' || Array.isArray(data)) {
        throw new Error('object required');
      }
      const svc = await import('./services/firebaseStudioService');
      await svc.saveStudioDocument(coll, id, data);
      if (st) st.textContent = `✓ Saved ${coll}/${id}.`;
      void loadStudioDocs();
    } catch {
      if (st) st.textContent = 'Save failed — valid JSON object + doc id chahiye.';
    }
  });
  document.getElementById('btnStudioDeleteDoc')?.addEventListener('click', async () => {
    const st = studioStatusEl();
    const coll =
      (document.getElementById('selStudioCollection') as HTMLSelectElement | null)?.value ||
      'users';
    const id =
      (document.getElementById('inpStudioDocId') as HTMLInputElement | null)?.value.trim() ||
      '';
    if (!id) {
      if (st) st.textContent = 'Doc ID dalo pehle.';
      return;
    }
    try {
      const svc = await import('./services/firebaseStudioService');
      await svc.deleteStudioDocument(coll, id);
      if (st) st.textContent = `✓ Deleted ${coll}/${id}.`;
      void loadStudioDocs();
    } catch {
      if (st) st.textContent = 'Delete failed — permissions check karo.';
    }
  });
  document.getElementById('btnStudioExport')?.addEventListener('click', async () => {
    const st = studioStatusEl();
    const coll =
      (document.getElementById('selStudioCollection') as HTMLSelectElement | null)?.value ||
      'users';
    try {
      const svc = await import('./services/firebaseStudioService');
      const qb = await import('./services/questionBankService');
      const text = await svc.exportStudioCollection(coll);
      qb.downloadTextFile(`abhyasos_${coll}_export.json`, text, 'application/json');
      if (st) st.textContent = `✓ ${coll} export download ho gaya.`;
    } catch {
      if (st) st.textContent = 'Export failed — permissions/network check karo.';
    }
  });
  document.getElementById('fileStudioSeed')?.addEventListener('change', async (ev) => {
    const file = (ev.target as HTMLInputElement).files?.[0];
    const txt = document.getElementById('txtStudioJson') as HTMLTextAreaElement | null;
    if (file && txt) txt.value = await file.text();
  });
  document.getElementById('btnStudioSeed')?.addEventListener('click', async () => {
    const st = studioStatusEl();
    const coll =
      (document.getElementById('selStudioCollection') as HTMLSelectElement | null)?.value ||
      'users';
    const text =
      (document.getElementById('txtStudioJson') as HTMLTextAreaElement | null)?.value || '';
    try {
      const svc = await import('./services/firebaseStudioService');
      const count = await svc.seedStudioCollection(coll, text);
      if (st) st.textContent = `✓ Seed complete: ${count} document(s) into ${coll}.`;
      void loadStudioDocs();
    } catch {
      if (st) st.textContent = 'Seed failed — valid JSON array/map chahiye.';
    }
  });
  const studioHealthEl = document.getElementById('studioHealth');
  if (studioHealthEl && !studioHealthEl.dataset.loaded) {
    studioHealthEl.dataset.loaded = '1';
    void (async () => {
      try {
        const svc = await import('./services/firebaseStudioService');
        const ping = await svc.pingFirestore();
        const storage = await svc.getStorageEstimate();
        const authSvc = await import('./services/authConfigService');
        const auth = await authSvc.loadAuthSettings();
        studioHealthEl.textContent = `🔥 Project: ${svc.FIREBASE_PROJECT_ID || '—'} · Firestore ping: ${ping.ok ? `${ping.latencyMs}ms ✓` : `FAILED ${ping.error || ''}`} · Google: ${auth.googleAuthEnabled ? 'ON' : 'OFF'} · Email: ${auth.emailAuthEnabled ? 'ON' : 'OFF'} · WhatsApp OTP: ${auth.whatsappOtpEnabled ? 'ON' : 'OFF'}${storage ? ` · Storage: ${Math.round(storage.usageBytes / 1024)}KB / ${Math.max(1, Math.round(storage.quotaBytes / 1024 / 1024))}MB (${storage.usagePercent}%)` : ''}`;
      } catch {
        studioHealthEl.textContent = 'Health check failed.';
      }
    })();
  }
  // --- Role & Permission Architect + View-As delegation ---
  document.getElementById('btnCreateCustomRole')?.addEventListener('click', async () => {
    const st = document.getElementById('roleBuilderStatus');
    const val = (id: string) =>
      (document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null)?.value || '';
    const permissions = {} as Record<string, boolean>;
    document
      .querySelectorAll<HTMLInputElement>('input[name="rolePerm"]:checked')
      .forEach((el) => {
        permissions[el.value] = true;
      });
    try {
      const svc = await import('./services/roleBuilderService');
      const roleId = await svc.createCustomRole(state.fb.profile, {
        name: val('inpNewRoleName'),
        icon: val('inpNewRoleIcon') || '🎭',
        color: val('selNewRoleColor') || '#7C3AED',
        trackScope: val('selNewRoleTrack') || 'All',
        permissions: permissions as never,
      });
      if (st) st.textContent = `✓ Custom role created: ${roleId}`;
      renderApp();
    } catch (err) {
      if (st) {
        st.textContent = formatFirestoreErrorForUser(
          err,
          'Role create failed — admin sign-in check karo.',
          state.settings.studyMedium === 'en' ? 'en' : 'hi',
        );
      }
    }
  });
  document.querySelectorAll<HTMLButtonElement>('[data-delete-role]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const st = document.getElementById('roleBuilderStatus');
      try {
        const svc = await import('./services/roleBuilderService');
        await svc.deleteCustomRole(state.fb.profile, btn.dataset.deleteRole || '');
        if (st) st.textContent = '✓ Custom role deleted.';
        renderApp();
      } catch {
        if (st) st.textContent = 'Delete failed — admin rights check karo.';
      }
    });
  });
  document.getElementById('btnAssignRole')?.addEventListener('click', async () => {
    const st = document.getElementById('roleBuilderStatus');
    const uid =
      (document.getElementById('inpAssignUid') as HTMLInputElement | null)?.value.trim() || '';
    const selected =
      (document.getElementById('selAssignRole') as HTMLSelectElement | null)?.value || '';
    const roleId = selected.startsWith('custom:') ? selected.slice('custom:'.length) : selected;
    try {
      const svc = await import('./services/roleBuilderService');
      await svc.assignRoleToUser(state.fb.profile, uid, roleId);
      if (st) st.textContent = `✓ Role "${roleId}" assigned to ${uid}.`;
    } catch {
      if (st) st.textContent = 'Assign failed — UID/existence aur admin rights check karo.';
    }
  });
  document.getElementById('btnSaveViewAsPolicy')?.addEventListener('click', async () => {
    const st = document.getElementById('rolePolicyStatus');
    const gather = (attr: string) =>
      Array.from(
        document.querySelectorAll<HTMLInputElement>(`input[${attr}]:checked`)
      ).map((el) => el.value);
    try {
      const svc = await import('./services/roleBuilderService');
      await svc.saveViewAsPolicy(state.fb.profile, {
        ownerOnlyRoles: ['owner'],
        adminAllowedViewAs: gather('data-viewas-admin'),
        testerAllowedViewAs: gather('data-viewas-tester'),
      });
      if (st) st.textContent = '✓ View-As delegation saved (app_config/view_as_policy).';
    } catch {
      if (st) st.textContent = 'Save failed — sirf Owner (bootstrap admin) ye badal sakta hai.';
    }
  });
  const policyFirstBox = document.querySelector<HTMLInputElement>('[data-viewas-admin]');
  if (policyFirstBox && !policyFirstBox.dataset.loaded) {
    policyFirstBox.dataset.loaded = '1';
    void (async () => {
      try {
        const svc = await import('./services/roleBuilderService');
        const policy = await svc.loadViewAsPolicy();
        const applyChecked = (attr: string, allowed: string[]) => {
          document
            .querySelectorAll<HTMLInputElement>(`input[${attr}]`)
            .forEach((el) => {
              el.checked = allowed.includes(el.value);
            });
        };
        applyChecked('data-viewas-admin', policy.adminAllowedViewAs);
        applyChecked('data-viewas-tester', policy.testerAllowedViewAs);
      } catch {
        // leave checkboxes at rendered defaults
      }
    })();
  }
  document.getElementById('btnSaveWaCloudConfig')?.addEventListener('click', async () => {
    const st = document.getElementById('waCloudStatus');
    const { setWhatsAppCloudApiConfig } = await import('./services/otpVerificationService');
    const saved = setWhatsAppCloudApiConfig({
      enabled:
        (document.getElementById('chkWaCloudEnabled') as HTMLInputElement | null)?.checked ??
        false,
      phoneNumberId:
        (document.getElementById('inpWaPhoneNumberId') as HTMLInputElement | null)?.value.trim() ||
        '',
      accessToken:
        (document.getElementById('inpWaAccessToken') as HTMLInputElement | null)?.value.trim() ||
        '',
      templateName:
        (document.getElementById('inpWaTemplateName') as HTMLInputElement | null)?.value.trim() ||
        'abhyasos_otp',
    });
    if (st) {
      st.textContent = saved.enabled
        ? '✓ WhatsApp Cloud API ON — OTP templates ab directly fire honge (config is device par saved).'
        : 'WhatsApp Cloud API OFF — zero-cost wa.me deep-link active hai.';
    }
  });
  // --- Uninstall Control queue actions + Cloud OTP config (Firestore) ---
  const runUninstallAdminAction = async (
    uid: string,
    status: 'approved' | 'disapproved' | 'admin_released'
  ) => {
    const caller = state.fb.profile;
    if (!caller || !uid) return;
    const message =
      (document.getElementById('inpUninstallAdminMsg') as HTMLInputElement | null)?.value.trim() ||
      '';
    const svc = await import('./services/uninstallCloudService');
    try {
      await svc.setUninstallLockStatusAsAdmin(caller, uid, status, message);
      state.fb.adminToast =
        status === 'disapproved'
          ? `Uninstall request disapproved for ${uid}.`
          : `Uninstall lock ${status} for ${uid} — student device par popup jayega.`;
    } catch {
      state.fb.adminToast = 'Action failed — network/admin rights check karo.';
    }
    renderApp();
  };
  document.querySelectorAll<HTMLButtonElement>('[data-uninstall-approve]').forEach((btn) => {
    btn.addEventListener('click', () => {
      void runUninstallAdminAction(btn.dataset.uninstallApprove || '', 'approved');
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-uninstall-disapprove]').forEach((btn) => {
    btn.addEventListener('click', () => {
      void runUninstallAdminAction(btn.dataset.uninstallDisapprove || '', 'disapproved');
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-uninstall-release]').forEach((btn) => {
    btn.addEventListener('click', () => {
      void runUninstallAdminAction(btn.dataset.uninstallRelease || '', 'admin_released');
    });
  });
  document.getElementById('btnBulkReleaseUninstall')?.addEventListener('click', async () => {
    const caller = state.fb.profile;
    if (!caller) return;
    const svc = await import('./services/uninstallCloudService');
    const uids = state.fb.adminUsers.map((u) => u.uid);
    const released = await svc.bulkReleaseUninstallLocksAsAdmin(caller, uids);
    state.fb.adminToast = `✓ Bulk release: ${released}/${uids.length} student(s) ka lock hata diya.`;
    renderApp();
  });
  document.getElementById('btnSaveCloudOtpConfig')?.addEventListener('click', async () => {
    const st = document.getElementById('cloudOtpStatus');
    const val = (id: string) =>
      (document.getElementById(id) as HTMLInputElement | null)?.value.trim() || '';
    try {
      const svc = await import('./services/otpService');
      await svc.saveWhatsAppCloudConfig(state.fb.profile, {
        enabled: (document.getElementById('chkCloudEnabled') as HTMLInputElement | null)?.checked ?? false,
        phoneNumberId: val('inpCloudPhoneNumberId'),
        whatsappBusinessAccountId: val('inpCloudWabaId'),
        accessToken: val('inpCloudAccessToken'),
        templateName: val('inpCloudTemplateName') || 'abhyasos_otp',
        languageCode: 'en_US',
      });
      if (st) st.textContent = '✓ Saved to Firestore system_config/whatsapp_cloud — sab students par lagu.';
    } catch {
      if (st) st.textContent = 'Save failed — admin sign-in/network check karo.';
    }
  });
  // --- Auth & OTP Gateway (app_config/auth_settings, realtime) ---
  const readAuthGatewayForm = () => ({
    whatsappOtpEnabled:
      (document.getElementById('chkAuthWhatsappEnabled') as HTMLInputElement | null)?.checked ??
      false,
    emailAuthEnabled:
      (document.getElementById('chkAuthEmailEnabled') as HTMLInputElement | null)?.checked ??
      true,
    googleAuthEnabled:
      (document.getElementById('chkAuthGoogleEnabled') as HTMLInputElement | null)?.checked ??
      true,
    whatsappProvider: (
      (document.getElementById('selAuthWaProvider') as HTMLSelectElement | null)?.value ===
      'webhook'
        ? 'webhook'
        : 'meta_cloud_api'
    ) as 'meta_cloud_api' | 'webhook',
    whatsappPhoneNumberId:
      (document.getElementById('inpAuthWaPhoneId') as HTMLInputElement | null)?.value.trim() ||
      '',
    whatsappTemplateName:
      (document.getElementById('inpAuthWaTemplate') as HTMLInputElement | null)?.value.trim() ||
      'abhyasos_otp_verify',
    whatsappWebhookUrl:
      (document.getElementById('inpAuthWaWebhook') as HTMLInputElement | null)?.value.trim() ||
      '',
  });
  document.getElementById('btnSaveAuthSettings')?.addEventListener('click', async () => {
    const st = document.getElementById('authGatewayStatus');
    try {
      const svc = await import('./services/authConfigService');
      await svc.saveAuthSettings(state.fb.profile, readAuthGatewayForm());
      if (st) {
        st.textContent =
          '✓ Saved to app_config/auth_settings — sab student devices par live sync hoga (WhatsApp card auto show/hide).';
      }
    } catch {
      if (st) st.textContent = 'Save failed — admin sign-in/network check karo.';
    }
  });
  document.getElementById('btnTestWhatsAppOtp')?.addEventListener('click', async () => {
    const st = document.getElementById('authGatewayStatus');
    const phone =
      (document.getElementById('inpTestWaPhone') as HTMLInputElement | null)?.value.trim() || '';
    if (!st) return;
    if (!phone) {
      st.textContent = 'Test phone number dalo pehle.';
      return;
    }
    const testCode = String(Math.floor(100000 + Math.random() * 900000));
    const form = readAuthGatewayForm();
    const authSvc = await import('./services/authConfigService');
    const gateway = await authSvc.deliverWhatsAppOtpViaGateway(
      { ...form, whatsappOtpEnabled: true },
      phone,
      testCode
    );
    if (gateway.ok) {
      st.textContent = `✓ Test WhatsApp OTP bhej diya — code ${testCode}`;
      return;
    }
    // 10s timeout via AbortController so the test doesn't hang indefinitely
    const abortCtrl = new AbortController();
    const timeoutId = setTimeout(() => abortCtrl.abort(), 10_000);
    const otpSvc = await import('./services/otpVerificationService');
    let cloud: Awaited<ReturnType<typeof import('./services/otpService')['loadWhatsAppCloudConfig']>> = null;
    let workerSent: { ok: boolean; reason?: string } | null = null;
    try {
      const { loadWhatsAppCloudConfig, sendWhatsAppOtpViaWorker } = await import('./services/otpService');
      cloud = await loadWhatsAppCloudConfig();
      workerSent = await sendWhatsAppOtpViaWorker(phone, testCode, {
        phoneNumberId: form.whatsappPhoneNumberId || cloud?.phoneNumberId,
        templateName: form.whatsappTemplateName || cloud?.templateName,
      });
      if (workerSent.ok) {
        st.textContent = `✓ Test OTP Worker (META_WHATSAPP_TOKEN) se bhej diya — code ${testCode}`;
        return;
      }
    } catch {
      // timeout or fetch error — wa.me fallback active
    } finally {
      clearTimeout(timeoutId);
    }
    const cfg = cloud
      ? {
          enabled: true,
          phoneNumberId: cloud.phoneNumberId,
          accessToken: cloud.accessToken,
          templateName: form.whatsappTemplateName || cloud.templateName,
        }
      : otpSvc.getWhatsAppCloudApiConfig();
    const sent = await otpSvc.deliverViaWhatsAppCloudApi(phone, testCode, cfg);
    st.textContent = sent.ok
      ? `✓ Test OTP Cloud API se bhej diya — code ${testCode}`
      : `✖ Test bhej nahi paye: ${gateway.reason || ''} ${workerSent?.reason || ''} ${sent.reason || ''} — wa.me fallback student UI me active rahega.`;
  });
  const authPhoneInput = document.getElementById('inpAuthWaPhoneId') as HTMLInputElement | null;
  if (authPhoneInput && !authPhoneInput.dataset.loaded) {
    authPhoneInput.dataset.loaded = '1';
    void (async () => {
      try {
        const svc = await import('./services/authConfigService');
        const cfg = await svc.loadAuthSettings();
        const setChecked = (id: string, value: boolean) => {
          const el = document.getElementById(id) as HTMLInputElement | null;
          if (el) el.checked = value;
        };
        const setVal = (id: string, value: string) => {
          const el = document.getElementById(id) as HTMLInputElement | null;
          if (el) el.value = value;
        };
        setChecked('chkAuthWhatsappEnabled', cfg.whatsappOtpEnabled);
        setChecked('chkAuthEmailEnabled', cfg.emailAuthEnabled);
        setChecked('chkAuthGoogleEnabled', cfg.googleAuthEnabled);
        setVal('inpAuthWaPhoneId', cfg.whatsappPhoneNumberId);
        setVal('inpAuthWaTemplate', cfg.whatsappTemplateName);
        setVal('inpAuthWaWebhook', cfg.whatsappWebhookUrl);
        const providerEl = document.getElementById('selAuthWaProvider') as HTMLSelectElement | null;
        if (providerEl) providerEl.value = cfg.whatsappProvider;
      } catch {
        // leave form at defaults — Email/Google defaults remain active
      }
    })();
  }
  const cloudPhoneInput = document.getElementById('inpCloudPhoneNumberId') as HTMLInputElement | null;
  if (cloudPhoneInput && !cloudPhoneInput.dataset.loaded) {
    cloudPhoneInput.dataset.loaded = '1';
    void (async () => {
      try {
        const svc = await import('./services/otpService');
        const cfg = await svc.loadWhatsAppCloudConfig();
        if (!cfg) return;
        const setVal = (id: string, value: string) => {
          const el = document.getElementById(id) as HTMLInputElement | null;
          if (el) el.value = value;
        };
        cloudPhoneInput.value = cfg.phoneNumberId;
        setVal('inpCloudWabaId', cfg.whatsappBusinessAccountId);
        setVal('inpCloudAccessToken', cfg.accessToken);
        setVal('inpCloudTemplateName', cfg.templateName);
        const enabledEl = document.getElementById('chkCloudEnabled') as HTMLInputElement | null;
        if (enabledEl) enabledEl.checked = cfg.enabled;
      } catch {
        // leave form blank — fallback deep-link remains active
      }
    })();
  }
  // --- Admin Workspace panels: Questions / Mega Test / Alerts / AI Generator ---
  type QBValid = Awaited<
    ReturnType<typeof import('./services/questionBankService').validateQuestions>
  >['valid'];
  let pendingBankQuestions: QBValid | null = null;
  const qbStatusEl = (id: string) => document.getElementById(id);
  const qbSelectValue = (id: string) =>
    (document.getElementById(id) as HTMLSelectElement | null)?.value || '';
  const runBankValidation = async (text: string, statusId: string, publishBtnId: string) => {
    const st = qbStatusEl(statusId);
    const btn = document.getElementById(publishBtnId) as HTMLButtonElement | null;
    const qb = await import('./services/questionBankService');
    const trimmed = text.trim();
    const result =
      trimmed.startsWith('[') || trimmed.startsWith('{')
        ? (() => {
            try {
              return qb.validateQuestions(JSON.parse(trimmed));
            } catch {
              return { valid: [] as QBValid, errors: ['JSON parse failed — brackets/quotes check karo.'] };
            }
          })()
        : qb.validateCsvQuestions(trimmed);
    pendingBankQuestions = result.valid.length ? result.valid : null;
    if (btn) btn.disabled = !pendingBankQuestions;
    if (st) {
      st.textContent = result.errors.length
        ? `✓ ${result.valid.length} valid · ✖ ${result.errors.length} error(s): ${result.errors.slice(0, 4).join(' | ')}`
        : `✓ All ${result.valid.length} question(s) valid — publish karne ke liye ready.`;
    }
    return result;
  };
  const bindBankFileInput = (fileId: string, txtId: string) => {
    document.getElementById(fileId)?.addEventListener('change', async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      const txt = document.getElementById(txtId) as HTMLTextAreaElement | null;
      if (file && txt) txt.value = await file.text();
    });
  };
  bindBankFileInput('fileQbImport', 'txtQbImport');
  bindBankFileInput('fileAiImport', 'txtAiImport');
  document.getElementById('btnQbSampleJson')?.addEventListener('click', async () => {
    const qb = await import('./services/questionBankService');
    const subjectSel = qbSelectValue('selQbSubject') || 'Biology';
    const track = qbSelectValue('selQbTrack') || 'Class 12';
    const qs = qb.buildSampleQuestions(
      subjectSel === 'All' ? 'Biology' : subjectSel,
      track === 'All' ? 'Class 12' : track
    );
    qb.downloadTextFile(
      `abhyasos_sample_${subjectSel.toLowerCase()}.json`,
      qb.questionsToJson(qs),
      'application/json'
    );
  });
  document.getElementById('btnQbSampleCsv')?.addEventListener('click', async () => {
    const qb = await import('./services/questionBankService');
    const subjectSel = qbSelectValue('selQbSubject') || 'Biology';
    const track = qbSelectValue('selQbTrack') || 'Class 12';
    const qs = qb.buildSampleQuestions(
      subjectSel === 'All' ? 'Biology' : subjectSel,
      track === 'All' ? 'Class 12' : track
    );
    qb.downloadTextFile(
      `abhyasos_sample_${subjectSel.toLowerCase()}.csv`,
      qb.questionsToCsv(qs),
      'text/csv'
    );
  });
  document.getElementById('btnQbExport')?.addEventListener('click', async () => {
    const qb = await import('./services/questionBankService');
    const subjectSel = qbSelectValue('selQbSubject') || 'All';
    const track = qbSelectValue('selQbTrack') || 'All';
    const filtered = qb
      .loadImportedQuestions()
      .filter(
        (q) =>
          (subjectSel === 'All' || !q.subject || q.subject === subjectSel) &&
          (track === 'All' || !q.track || q.track === track)
      );
    const st = qbStatusEl('qbImportStatus');
    if (st) {
      st.textContent = filtered.length
        ? `Exporting ${filtered.length} filtered question(s)...`
        : 'Filtered bank khaali hai — pehle kuch questions publish karo.';
    }
    if (filtered.length) {
      qb.downloadTextFile('abhyasos_question_bank_export.json', qb.questionsToJson(filtered), 'application/json');
    }
  });
  document.getElementById('btnQbValidate')?.addEventListener('click', () => {
    const text = (document.getElementById('txtQbImport') as HTMLTextAreaElement | null)?.value || '';
    void runBankValidation(text, 'qbImportStatus', 'btnQbPublish');
  });
  document.getElementById('btnQbPublish')?.addEventListener('click', async () => {
    if (!pendingBankQuestions?.length) return;
    const qb = await import('./services/questionBankService');
    const total = qb.publishImportedQuestions(pendingBankQuestions);
    const st = qbStatusEl('qbImportStatus');
    if (st) st.textContent = `✓ Published ${pendingBankQuestions.length} question(s). Bank total: ${total}.`;
    pendingBankQuestions = null;
    const btn = document.getElementById('btnQbPublish') as HTMLButtonElement | null;
    if (btn) btn.disabled = true;
  });
  document.getElementById('btnCopyKaggleScript')?.addEventListener('click', async () => {
    const script = document.getElementById('kaggleScript')?.textContent || '';
    const st = qbStatusEl('aiImportStatus');
    try {
      await navigator.clipboard.writeText(script);
      if (st) st.textContent = '✓ Kaggle/Colab script copied — GPU notebook cell me paste karo.';
    } catch {
      if (st) st.textContent = 'Clipboard copy nahi hua — script ko manually select karke copy karo.';
    }
  });
  document.getElementById('btnAiValidate')?.addEventListener('click', () => {
    const text = (document.getElementById('txtAiImport') as HTMLTextAreaElement | null)?.value || '';
    void runBankValidation(text, 'aiImportStatus', 'btnAiPublish');
  });
  document.getElementById('btnAiPublish')?.addEventListener('click', async () => {
    if (!pendingBankQuestions?.length) return;
    const qb = await import('./services/questionBankService');
    const total = qb.publishImportedQuestions(pendingBankQuestions);
    const st = qbStatusEl('aiImportStatus');
    if (st) st.textContent = `✓ Published ${pendingBankQuestions.length} generated question(s). Bank total: ${total}.`;
    pendingBankQuestions = null;
    const btn = document.getElementById('btnAiPublish') as HTMLButtonElement | null;
    if (btn) btn.disabled = true;
  });
  document.getElementById('btnMtSave')?.addEventListener('click', () => {
    const st = qbStatusEl('mtStatus');
    const val = (id: string) =>
      (document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null)?.value || '';
    const subjects = Array.from(
      document.querySelectorAll<HTMLInputElement>('input[name="mtSubject"]:checked')
    ).map((i) => i.value);
    const config = {
      title: val('mtTitle'),
      track: val('mtTrack'),
      classLevel: val('mtClass'),
      subjects,
      questionCount: Number(val('mtCount')) || 0,
      scheme: val('mtScheme'),
      attemptCap: Number(val('mtAttempts')) || 1,
      durationMinutes: Number(val('mtDuration')) || 0,
      start: val('mtStart'),
      end: val('mtEnd'),
      proctoring: (document.getElementById('mtProctor') as HTMLInputElement | null)?.checked || false,
      liveLeaderboard:
        (document.getElementById('mtLeaderboard') as HTMLInputElement | null)?.checked || false,
      savedAt: new Date().toISOString(),
    };
    if (!config.title || !config.questionCount || !config.durationMinutes || subjects.length === 0) {
      if (st) st.textContent = 'Title, kam-se-kam 1 subject, question count aur duration zaroori hain.';
      return;
    }
    try {
      localStorage.setItem('abhyasos.megaTest.config.v1', JSON.stringify(config));
    } catch {
      // storage unavailable
    }
    if (st) {
      st.textContent = `✓ Saved: ${config.title} · ${config.track} · ${config.questionCount} Q · ${config.scheme} · ${config.subjects.join(', ')}${config.proctoring ? ' · Proctored/OMR' : ''}${config.liveLeaderboard ? ' · Live leaderboard' : ''}`;
    }
  });
  document.getElementById('btnAlertSend')?.addEventListener('click', () => {
    const st = qbStatusEl('alertStatus');
    const val = (id: string) =>
      (document.getElementById(id) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null)
        ?.value || '';
    const message = val('txtAlertMessage').trim();
    if (!message) {
      if (st) st.textContent = 'Alert message likho pehle.';
      return;
    }
    const audience = val('selAlertAudience');
    const mode = val('selAlertMode');
    const record = {
      id: `alert_${Date.now()}`,
      audience,
      audienceDetail:
        audience === 'Specific Class'
          ? val('inpAlertClass')
          : audience === 'Specific Exam Track'
            ? val('selAlertTrack')
            : '',
      type: val('selAlertType'),
      message,
      deeplink: val('inpAlertDeeplink'),
      mode,
      scheduledAt: mode === 'scheduled' ? val('inpAlertScheduleAt') : '',
      createdAt: Date.now(),
    };
    let list: unknown[] = [];
    try {
      const parsed = JSON.parse(localStorage.getItem('abhyasos.broadcastAlerts.v1') || '[]');
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      list = [];
    }
    list.push(record);
    try {
      localStorage.setItem('abhyasos.broadcastAlerts.v1', JSON.stringify(list));
    } catch {
      // storage unavailable
    }
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-alert-delete]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.alertDelete || -1);
      try {
        const parsed = JSON.parse(localStorage.getItem('abhyasos.broadcastAlerts.v1') || '[]');
        if (Array.isArray(parsed) && idx >= 0 && idx < parsed.length) {
          parsed.splice(idx, 1);
          localStorage.setItem('abhyasos.broadcastAlerts.v1', JSON.stringify(parsed));
        }
      } catch {
        // storage unavailable
      }
      renderApp();
    });
  });
  document.getElementById('btnAdminPrevPage')?.addEventListener('click', () => {
    if (state.fb.adminPageIndex > 0) {
      void loadAdminUsersPageAt(state.fb.adminPageIndex - 1);
    }
  });
  document.getElementById('btnAdminNextPage')?.addEventListener('click', () => {
    if (state.fb.adminHasMore) {
      void loadAdminUsersPageAt(state.fb.adminPageIndex + 1);
    }
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-save-role]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const targetUid = btn.dataset.adminSaveRole || '';
      const target = state.fb.adminUsers.find((u) => u.uid === targetUid);
      const sel = document.querySelector<HTMLSelectElement>(`[data-admin-role-select="${targetUid}"]`);
      if (!target || !sel || !state.fb.profile) return;
      const nextRole = sel.value as Exclude<UserRole, 'admin'>;
      state.fb.adminRoleSavingUid = targetUid;
      state.fb.adminToast = '';
      state.fb.adminError = '';
      renderApp();
      try {
        const { updateUserRoleAsAdmin } = await import('./services/adminInspectorService');
        await updateUserRoleAsAdmin({
          callerProfile: state.fb.profile,
          targetUser: target,
          nextRole,
        });
        target.role = nextRole;
        state.fb.adminToast = ui(
          `Updated ${target.name} to ${nextRole.toUpperCase()}.`,
          `${target.name} को ${nextRole.toUpperCase()} बनाया गया।`,
        );
      } catch (err) {
        state.fb.adminError = formatFirestoreErrorForUser(err, 'Failed to update user role.');
      } finally {
        state.fb.adminRoleSavingUid = '';
        renderApp();
      }
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-inspect-uid]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const targetUid = btn.dataset.adminInspectUid || '';
      const student = state.fb.adminUsers.find((u) => u.uid === targetUid);
      if (!student || !state.fb.profile) return;
      await closeVaultInspectorCleanly();
      state.fb.inspectorOpen = true;
      state.fb.inspectorLoading = true;
      state.fb.inspectorData = null;
      renderApp();
      try {
        const [{ inspectStudentPersonalVault }, { loadFeatureGrants }] = await Promise.all([
          import('./services/adminInspectorService'),
          import('./services/userEntitlementsService'),
        ]);
        const [res, grants] = await Promise.all([
          inspectStudentPersonalVault({
            callerProfile: state.fb.profile,
            student,
          }),
          loadFeatureGrants(student.uid).catch(() => ({} as FeatureGrantMap)),
        ]);
        state.fb.inspectorData = res.data;
        state.fb.adminInspectGrants = grants;
        const draft: Partial<Record<AppFeatureId, 'default' | 'on' | 'off'>> = {};
        for (const ft of APP_FEATURES_CATALOG) {
          const g = grants[ft.id];
          draft[ft.id] = g ? (g.enabled ? 'on' : 'off') : 'default';
        }
        state.fb.adminInspectGrantsDraft = draft;
        state.fb.adminInspectGrantsStatus = '';
        activeVaultInspectorCleanup = res.cleanup;
      } catch (err) {
        state.fb.adminError = formatFirestoreErrorForUser(err, 'Failed to inspect student vault.');
        state.fb.inspectorOpen = false;
      } finally {
        state.fb.inspectorLoading = false;
        renderApp();
      }
    });
  });
  document.getElementById('btnCloseVaultInspector')?.addEventListener('click', () => {
    void closeVaultInspectorCleanly().then(() => renderApp()).catch(() => renderApp());
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-grant-feat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const fid = btn.dataset.adminGrantFeat as AppFeatureId | undefined;
      const val = btn.dataset.adminGrantVal as 'default' | 'on' | 'off' | undefined;
      if (!fid || !val) return;
      state.fb.adminInspectGrantsDraft = {
        ...state.fb.adminInspectGrantsDraft,
        [fid]: val,
      };
      renderApp();
    });
  });
  document.getElementById('btnAdminPresetFullAccess')?.addEventListener('click', () => {
    const next: Partial<Record<AppFeatureId, 'default' | 'on' | 'off'>> = {};
    for (const ft of APP_FEATURES_CATALOG) next[ft.id] = 'on';
    state.fb.adminInspectGrantsDraft = next;
    renderApp();
  });
  document.getElementById('btnAdminPresetStudentDefault')?.addEventListener('click', () => {
    const next: Partial<Record<AppFeatureId, 'default' | 'on' | 'off'>> = {};
    for (const ft of APP_FEATURES_CATALOG) next[ft.id] = 'default';
    state.fb.adminInspectGrantsDraft = next;
    renderApp();
  });
  document.getElementById('btnAdminPresetClearAll')?.addEventListener('click', () => {
    const next: Partial<Record<AppFeatureId, 'default' | 'on' | 'off'>> = {};
    for (const ft of APP_FEATURES_CATALOG) next[ft.id] = 'default';
    state.fb.adminInspectGrantsDraft = next;
    renderApp();
  });
  document.getElementById('btnAdminSaveUserGrants')?.addEventListener('click', async () => {
    const targetUid = state.fb.inspectorData?.student?.uid;
    if (!targetUid || !state.fb.profile || state.fb.profile.role !== 'admin') return;
    state.fb.adminInspectGrantsBusy = true;
    state.fb.adminInspectGrantsStatus = ui('Saving per-user feature grants...', 'फ़ीचर अनुदान सहेजे जा रहे हैं...');
    renderApp();
    try {
      const { setFeatureGrant, clearFeatureGrant, loadFeatureGrants } = await import(
        './services/userEntitlementsService'
      );
      const current = state.fb.adminInspectGrants || {};
      const draft = state.fb.adminInspectGrantsDraft || {};
      for (const ft of APP_FEATURES_CATALOG) {
        const desired = draft[ft.id] || 'default';
        const existing = current[ft.id];
        if (desired === 'default') {
          if (existing) {
            await clearFeatureGrant({
              callerProfile: state.fb.profile,
              targetUid,
              featureId: ft.id,
            });
          }
        } else {
          const wantBool = desired === 'on';
          if (!existing || existing.enabled !== wantBool) {
            await setFeatureGrant({
              callerProfile: state.fb.profile,
              targetUid,
              featureId: ft.id,
              enabled: wantBool,
            });
          }
        }
      }
      const fresh = await loadFeatureGrants(targetUid);
      state.fb.adminInspectGrants = fresh;
      if (state.fb.profile.uid === targetUid) {
        state.fb.userFeatureGrants = fresh;
        state.fb.userFeatureGrantsUid = targetUid;
      }
      state.fb.adminInspectGrantsStatus = ui('✓ Per-user feature access saved.', '✓ प्रति-यूज़र फ़ीचर एक्सेस सहेजा गया।');
    } catch (err) {
      state.fb.adminInspectGrantsStatus = formatFirestoreErrorForUser(err, 'Failed to save feature grants.');
    } finally {
      state.fb.adminInspectGrantsBusy = false;
      renderApp();
    }
  });

  // Admin Console Tab Switcher, Full Question Sync, Feature Controls & Crash Reports Triage Actions
  const runAdminFullQuestionSync = async () => {
    if (state.fb.adminQSyncing) return;
    state.fb.adminQSyncing = true;
    state.fb.adminQSyncStatus = ui('Syncing all Class 6–12 subjects, practice banks, exam packs & cloud overrides...', 'कक्षा 6–12, प्रैक्टिस बैंक व क्लाउड प्रश्न सिंक हो रहे हैं...');
    renderApp();
    try {
      const svc = await import('./services/adminQuestionSyncService');
      const res = await svc.syncAllQuestionBanks({
        onProgress: (_done, _total, label) => {
          state.fb.adminQSyncStatus = label;
        },
      });
      state.fb.adminQSubjects = res.subjects;
      state.fb.adminQItems = res.questions;
      state.fb.adminQCountsByClass = res.countsByClass;
      state.fb.adminQPage = 0;
      state.fb.adminQSyncStatus = ui(
        `✓ Synced ${res.questions.length} questions across ${res.subjects.length} subjects + Exam Packs (${res.overridesCount} cloud overrides).`,
        `✓ कुल ${res.questions.length} प्रश्न (${res.subjects.length} विषय + Exam Packs + ${res.overridesCount} क्लाउड ओवरराइड) सिंक हुए।`,
      );
    } catch (err) {
      state.fb.adminQSyncStatus = `Sync error: ${err instanceof Error ? err.message : String(err)}`;
    } finally {
      state.fb.adminQSyncing = false;
      renderApp();
    }
  };

  document.querySelectorAll<HTMLButtonElement>('[data-admin-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const validTabs = ['users', 'questions', 'features', 'leaderboard', 'megatest', 'alerts', 'aigen', 'uninstall', 'cloudotp', 'studio', 'roles', 'crashes', 'teamrooms', 'contentcdn', 'audit', 'deletions'];
      const nextTab = (
        validTabs.includes(btn.dataset.adminTab || '') ? btn.dataset.adminTab : 'users'
      ) as typeof state.fb.adminTab;
      state.fb.adminTab = nextTab;
      state.fb.adminToast = '';
      renderApp();
      if (nextTab === 'deletions') {
        void loadAdminDeletionRequests();
      }
      if (nextTab === 'audit') {
        void loadAdminAuditLogs();
      }
      if (nextTab === 'contentcdn') {
        void loadContentCdnConfig().then((cfg) => {
          state.fb.contentCdnConfig = cfg;
          renderApp();
        }).catch(() => undefined);
      }
      if (nextTab === 'crashes' && state.fb.adminCrashReports.length === 0 && !state.fb.adminCrashLoading) {
        void loadAdminCrashReports();
      }
      if (nextTab === 'teamrooms') {
        void loadAdminTeamRooms();
      }
      if (nextTab === 'questions' && (!state.fb.adminQItems || state.fb.adminQItems.length === 0) && !state.fb.adminQSyncing) {
        void runAdminFullQuestionSync();
      }
      if (nextTab === 'features') {
        loadFeatureControls().then((cfg) => {
          state.featureControls = cfg;
          state.fb.adminFeatureControls = cfg;
          renderApp();
        }).catch(() => undefined);
      }
    });
  });

  document.getElementById('btnAdminSyncFullBank')?.addEventListener('click', () => {
    void runAdminFullQuestionSync();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-q-class]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.fb.adminQClassFilter = btn.dataset.adminQClass || 'all';
      state.fb.adminQSubjectFilter = 'all';
      state.fb.adminQChapterFilter = 'all';
      state.fb.adminQPage = 0;
      renderApp();
    });
  });
  document.getElementById('selAdminQSubject')?.addEventListener('change', (ev) => {
    state.fb.adminQSubjectFilter = (ev.currentTarget as HTMLSelectElement).value || 'all';
    state.fb.adminQChapterFilter = 'all';
    state.fb.adminQPage = 0;
    renderApp();
  });
  document.getElementById('selAdminQChapter')?.addEventListener('change', (ev) => {
    state.fb.adminQChapterFilter = (ev.currentTarget as HTMLSelectElement).value || 'all';
    state.fb.adminQPage = 0;
    renderApp();
  });
  document.getElementById('selAdminQSource')?.addEventListener('change', (ev) => {
    state.fb.adminQSourceFilter = (ev.currentTarget as HTMLSelectElement).value || 'all';
    state.fb.adminQPage = 0;
    renderApp();
  });
  document.getElementById('selAdminQType')?.addEventListener('change', (ev) => {
    const val = (ev.currentTarget as HTMLSelectElement).value || 'all';
    state.fb.adminQTypeFilter = (
      val === 'mcq' || val === 'short' || val === 'long' || val === 'edited' ? val : 'all'
    );
    state.fb.adminQPage = 0;
    renderApp();
  });
  document.getElementById('inpAdminQSearch')?.addEventListener('input', (ev) => {
    state.fb.adminQSearch = (ev.currentTarget as HTMLInputElement).value || '';
    state.fb.adminQPage = 0;
    renderApp();
  });
  document.getElementById('btnAdminQPrevPage')?.addEventListener('click', () => {
    if ((state.fb.adminQPage || 0) > 0) {
      state.fb.adminQPage = (state.fb.adminQPage || 0) - 1;
      renderApp();
    }
  });
  document.getElementById('btnAdminQNextPage')?.addEventListener('click', () => {
    state.fb.adminQPage = (state.fb.adminQPage || 0) + 1;
    renderApp();
  });
  document.getElementById('btnAdminNewQOpen')?.addEventListener('click', () => {
    const defSub = state.fb.adminQSubjectFilter && state.fb.adminQSubjectFilter !== 'all' ? state.fb.adminQSubjectFilter : 'biology';
    state.fb.adminQEditItem = {
      subjectId: defSub,
      id: `custom-${Date.now()}`,
      chapterId: Number(state.fb.adminQChapterFilter) || 1,
      question: '',
      options: ['', '', '', ''],
      correctIndex: 0,
      explanation: '',
      qtype: 'mcq',
      isEdited: false,
      isCustom: true,
    };
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-q-edit-uid]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const uid = btn.dataset.adminQEditUid || '';
      const found = (state.fb.adminQItems || []).find((q) => q.uid === uid);
      if (!found) return;
      const qtype: AdminQuestionType = found.qtype || 'mcq';
      state.fb.adminQEditItem = {
        subjectId: found.subjectId,
        bankKey: found.bankKey,
        id: found.id,
        chapterId: found.chapterId,
        question: found.question,
        options: qtype === 'mcq' ? [...found.options] : [],
        correctIndex: qtype === 'mcq' ? Math.max(0, found.correctIndex) : -1,
        explanation: found.explanation,
        qtype,
        isEdited: Boolean(found.isEdited),
        isCustom: Boolean(found.isCustom),
      };
      renderApp();
    });
  });
  const revertAdminQuestionOverride = async (subjectId: string, qId: string, bankKey?: string) => {
    const targetNs = bankKey || subjectId;
    try {
      const svc = await import('./services/adminQuestionSyncService');
      await svc.deleteAdminQuestionOverride(state.fb.profile, targetNs, qId, bankKey ? subjectId : undefined);
      if (state.fb.adminQEditItem && state.fb.adminQEditItem.id === qId) {
        state.fb.adminQEditItem = null;
      }
      state.fb.adminQSyncStatus = ui(
        `↩ Reverted/deleted override for ${qId}. Re-syncing bank...`,
        `↩ ${qId} का ओवरराइड हटा दिया गया। पुनः सिंक हो रहा है...`,
      );
      await runAdminFullQuestionSync();
    } catch (err) {
      state.fb.adminQSyncStatus = `Revert failed: ${err instanceof Error ? err.message : String(err)}`;
      renderApp();
    }
  };
  document.querySelectorAll<HTMLButtonElement>('[data-admin-q-revert-uid]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const uid = btn.dataset.adminQRevertUid || '';
      const found = (state.fb.adminQItems || []).find((q) => q.uid === uid);
      if (!found) return;
      void revertAdminQuestionOverride(found.subjectId, found.id, found.bankKey);
    });
  });
  document.getElementById('selAdminQEditType')?.addEventListener('change', (ev) => {
    if (!state.fb.adminQEditItem) return;
    const nextType = ((ev.currentTarget as HTMLSelectElement).value || 'mcq') as AdminQuestionType;
    const curSub = ((document.getElementById('inpAdminQEditSub') as HTMLInputElement | null)?.value || state.fb.adminQEditItem.subjectId).trim();
    const curId = ((document.getElementById('inpAdminQEditId') as HTMLInputElement | null)?.value || state.fb.adminQEditItem.id).trim();
    const curCh = Number((document.getElementById('inpAdminQEditCh') as HTMLInputElement | null)?.value || state.fb.adminQEditItem.chapterId) || 1;
    const curText = (document.getElementById('txtAdminQEditText') as HTMLTextAreaElement | null)?.value ?? state.fb.adminQEditItem.question;
    const curExp = ((document.getElementById('inpAdminQEditExp') as HTMLInputElement | HTMLTextAreaElement | null)?.value) ?? state.fb.adminQEditItem.explanation;
    const curOpts =
      state.fb.adminQEditItem.qtype === 'mcq' || !state.fb.adminQEditItem.qtype
        ? [0, 1, 2, 3].map((i) => (document.getElementById(`inpAdminQEditOpt_${i}`) as HTMLInputElement | null)?.value ?? state.fb.adminQEditItem?.options[i] ?? '')
        : ['', '', '', ''];
    const curAns = Number((document.getElementById('selAdminQEditAns') as HTMLSelectElement | null)?.value ?? state.fb.adminQEditItem.correctIndex) || 0;
    state.fb.adminQEditItem = {
      ...state.fb.adminQEditItem,
      subjectId: curSub,
      id: curId,
      chapterId: curCh,
      question: curText,
      explanation: curExp,
      qtype: nextType,
      options: nextType === 'mcq' ? curOpts : [],
      correctIndex: nextType === 'mcq' ? Math.max(0, curAns) : -1,
    };
    renderApp();
  });
  document.getElementById('btnAdminQEditCancel')?.addEventListener('click', () => {
    state.fb.adminQEditItem = null;
    renderApp();
  });
  document.getElementById('btnAdminQEditRevert')?.addEventListener('click', () => {
    const ed = state.fb.adminQEditItem;
    if (!ed) return;
    void revertAdminQuestionOverride(ed.subjectId, ed.id, ed.bankKey);
  });
  document.getElementById('btnAdminQEditSave')?.addEventListener('click', async () => {
    const ed = state.fb.adminQEditItem;
    const subId = ((document.getElementById('inpAdminQEditSub') as HTMLInputElement | null)?.value || '').trim();
    const qId = ((document.getElementById('inpAdminQEditId') as HTMLInputElement | null)?.value || '').trim();
    const chId = Number((document.getElementById('inpAdminQEditCh') as HTMLInputElement | null)?.value || 1) || 1;
    const qtype = (((document.getElementById('selAdminQEditType') as HTMLSelectElement | null)?.value || ed?.qtype || 'mcq')) as AdminQuestionType;
    const isSubj = qtype === 'short' || qtype === 'long';
    const ans = isSubj ? -1 : Number((document.getElementById('selAdminQEditAns') as HTMLSelectElement | null)?.value || 0) || 0;
    const qText = ((document.getElementById('txtAdminQEditText') as HTMLTextAreaElement | null)?.value || '').trim();
    const opts = isSubj ? [] : [0, 1, 2, 3].map((i) => ((document.getElementById(`inpAdminQEditOpt_${i}`) as HTMLInputElement | null)?.value || '').trim());
    const exp = ((document.getElementById('inpAdminQEditExp') as HTMLInputElement | HTMLTextAreaElement | null)?.value || '').trim();
    if (!subId || !qId || !qText) {
      state.fb.adminQSyncStatus = 'Subject ID, Question ID, and question text are required.';
      renderApp();
      return;
    }
    const saveNamespace = ed?.bankKey && subId === ed.subjectId ? ed.bankKey : subId;
    try {
      const svc = await import('./services/adminQuestionSyncService');
      await svc.saveAdminQuestionOverride(state.fb.profile, {
        subjectId: saveNamespace,
        questionId: qId,
        chapterId: chId,
        question: qText,
        options: opts,
        correctIndex: ans,
        explanation: exp,
        qtype,
        isCustom: Boolean(ed?.isCustom),
      });
      state.fb.adminQEditItem = null;
      state.fb.adminQSyncStatus = ui(`✓ Saved & synced ${qId} to Cloud & App.`, `✓ ${qId} क्लाउड व ऐप में सेव हो गया।`);
      await runAdminFullQuestionSync();
    } catch (err) {
      state.fb.adminQSyncStatus = `Save failed: ${err instanceof Error ? err.message : String(err)}`;
      renderApp();
    }
  });

  // Feature Controls Matrix handlers
  document.getElementById('selAdminFeatureScope')?.addEventListener('change', (ev) => {
    state.fb.adminFeatureScopeId = (ev.currentTarget as HTMLSelectElement).value || 'class_6';
    state.fb.adminFeatureStatus = '';
    renderApp();
  });
  document.querySelectorAll<HTMLInputElement>('[data-feature-toggle]').forEach((cb) => {
    cb.addEventListener('change', () => {
      const featId = cb.dataset.featureToggle as AppFeatureId | undefined;
      if (!featId) return;
      const scopeId = state.fb.adminFeatureScopeId || 'class_6';
      const nextCfg: FeatureControlsConfig = {
        ...state.fb.adminFeatureControls,
        scopes: { ...state.fb.adminFeatureControls.scopes },
      };
      const curScope = { ...(nextCfg.scopes[scopeId] || {}) };
      if (cb.checked) {
        delete curScope[featId];
      } else {
        curScope[featId] = false;
      }
      if (Object.keys(curScope).length === 0) delete nextCfg.scopes[scopeId];
      else nextCfg.scopes[scopeId] = curScope;
      state.fb.adminFeatureControls = nextCfg;
      state.featureControls = nextCfg;
      writeCachedFeatureControls(nextCfg);
      renderApp();
    });
  });
  document.getElementById('btnFeatureEnableAllScope')?.addEventListener('click', () => {
    const scopeId = state.fb.adminFeatureScopeId || 'class_6';
    const nextCfg: FeatureControlsConfig = {
      ...state.fb.adminFeatureControls,
      scopes: { ...state.fb.adminFeatureControls.scopes },
    };
    delete nextCfg.scopes[scopeId];
    state.fb.adminFeatureControls = nextCfg;
    state.featureControls = nextCfg;
    writeCachedFeatureControls(nextCfg);
    renderApp();
  });
  document.getElementById('btnFeatureRestrictAllScope')?.addEventListener('click', () => {
    const scopeId = state.fb.adminFeatureScopeId || 'class_6';
    const nextCfg: FeatureControlsConfig = {
      ...state.fb.adminFeatureControls,
      scopes: { ...state.fb.adminFeatureControls.scopes },
    };
    const restrictedMap: Partial<Record<AppFeatureId, boolean>> = {};
    for (const f of APP_FEATURES_CATALOG) {
      if (f.id !== 'notes_reader' && f.id !== 'revision_flashcards' && f.id !== 'practice_tests') {
        restrictedMap[f.id] = false;
      }
    }
    nextCfg.scopes[scopeId] = restrictedMap;
    state.fb.adminFeatureControls = nextCfg;
    state.featureControls = nextCfg;
    writeCachedFeatureControls(nextCfg);
    renderApp();
  });
  document.querySelectorAll<HTMLInputElement>('[data-global-theme-allow]').forEach((cb) => {
    cb.addEventListener('change', () => {
      const themeId = cb.dataset.globalThemeAllow || '';
      if (!themeId) return;
      const allIds = ['system', ...THEME_PRESETS.map((p) => p.id)];
      const prev = Array.isArray(state.fb.adminFeatureControls.allowedThemes) && state.fb.adminFeatureControls.allowedThemes.length > 0
        ? [...state.fb.adminFeatureControls.allowedThemes]
        : [...allIds];
      const set = new Set(prev);
      if (cb.checked) set.add(themeId);
      else set.delete(themeId);
      if (set.size === 0) set.add('abhyas-dark');
      const nextList = set.size === allIds.length ? [] : allIds.filter((id) => set.has(id));
      const nextCfg: FeatureControlsConfig = {
        ...state.fb.adminFeatureControls,
        allowedThemes: nextList,
      };
      state.fb.adminFeatureControls = nextCfg;
      state.featureControls = nextCfg;
      writeCachedFeatureControls(nextCfg);
      renderApp();
    });
  });
  document.querySelectorAll<HTMLInputElement>('[data-scope-theme-allow]').forEach((cb) => {
    cb.addEventListener('change', () => {
      const themeId = cb.dataset.scopeThemeAllow || '';
      if (!themeId) return;
      const scopeId = state.fb.adminFeatureScopeId || 'class_6';
      const allIds = ['system', ...THEME_PRESETS.map((p) => p.id)];
      const nextCfg: FeatureControlsConfig = {
        ...state.fb.adminFeatureControls,
        scopes: { ...state.fb.adminFeatureControls.scopes },
      };
      const curScope = { ...(nextCfg.scopes[scopeId] || {}) };
      const set = new Set(Array.isArray(curScope.allowedThemes) ? curScope.allowedThemes : []);
      if (cb.checked) set.add(themeId);
      else set.delete(themeId);
      if (set.size === 0) {
        delete curScope.allowedThemes;
      } else {
        curScope.allowedThemes = allIds.filter((id) => set.has(id));
      }
      if (Object.keys(curScope).length === 0) delete nextCfg.scopes[scopeId];
      else nextCfg.scopes[scopeId] = curScope;
      state.fb.adminFeatureControls = nextCfg;
      state.featureControls = nextCfg;
      writeCachedFeatureControls(nextCfg);
      renderApp();
    });
  });
  document.getElementById('btnResetAllowedThemes')?.addEventListener('click', () => {
    const scopeId = state.fb.adminFeatureScopeId || 'class_6';
    const nextCfg: FeatureControlsConfig = {
      ...state.fb.adminFeatureControls,
      allowedThemes: [],
      scopes: { ...state.fb.adminFeatureControls.scopes },
    };
    if (nextCfg.scopes[scopeId]) {
      const curScope = { ...nextCfg.scopes[scopeId] };
      delete curScope.allowedThemes;
      if (Object.keys(curScope).length === 0) delete nextCfg.scopes[scopeId];
      else nextCfg.scopes[scopeId] = curScope;
    }
    state.fb.adminFeatureControls = nextCfg;
    state.featureControls = nextCfg;
    writeCachedFeatureControls(nextCfg);
    renderApp();
  });
  document.getElementById('btnSaveFeatureControls')?.addEventListener('click', async () => {
    const msgEn = (document.getElementById('inpFeatureMsgEn') as HTMLInputElement | null)?.value?.trim();
    const msgHi = (document.getElementById('inpFeatureMsgHi') as HTMLInputElement | null)?.value?.trim();
    const nextCfg: FeatureControlsConfig = {
      ...state.fb.adminFeatureControls,
      restrictionMessageEn: msgEn || DEFAULT_FEATURE_CONTROLS.restrictionMessageEn,
      restrictionMessageHi: msgHi || DEFAULT_FEATURE_CONTROLS.restrictionMessageHi,
    };
    state.fb.adminFeatureSaving = true;
    state.fb.adminFeatureStatus = '';
    renderApp();
    try {
      const saved = await saveFeatureControls(state.fb.profile, nextCfg);
      state.fb.adminFeatureControls = saved;
      state.featureControls = saved;
      enforceAllowedThemeIfNeeded();
      try {
        const adminSvc = await import('./services/adminInspectorService');
        const scopeId = state.fb.adminFeatureScopeId || 'class_6';
        await adminSvc.writeAdminAuditLog({
          callerProfile: state.fb.profile,
          action: 'theme_allowlist',
          target: `app_config/feature_controls#${scopeId}`,
          before: `global=${(nextCfg.allowedThemes || []).join(',') || 'all'}`,
          after: `global=${(saved.allowedThemes || []).join(',') || 'all'}; scope=${(saved.scopes?.[scopeId]?.allowedThemes || []).join(',') || 'inherit'}`,
        });
      } catch {
        // non-blocking audit
      }
      state.fb.adminFeatureStatus = ui(
        '✓ Saved & synced to app_config/feature_controls for all student devices!',
        '✓ सभी डिवाइस के लिए फ़ीचर नियंत्रण सेव व सिंक हो गया!',
      );
    } catch (err) {
      state.fb.adminFeatureStatus = `Saved locally (Cloud sync error: ${err instanceof Error ? err.message : String(err)})`;
    } finally {
      state.fb.adminFeatureSaving = false;
      renderApp();
    }
  });
  document.getElementById('btnResetAllFeatureControls')?.addEventListener('click', async () => {
    const resetCfg: FeatureControlsConfig = { ...DEFAULT_FEATURE_CONTROLS, scopes: {} };
    state.fb.adminFeatureControls = resetCfg;
    state.featureControls = resetCfg;
    writeCachedFeatureControls(resetCfg);
    try {
      await saveFeatureControls(state.fb.profile, resetCfg);
      state.fb.adminFeatureStatus = ui('✓ All features unlocked across all classes & exams.', '✓ सभी स्तरों पर सभी फ़ीचर अनलॉक हो गए।');
    } catch {
      state.fb.adminFeatureStatus = ui('✓ Reset locally.', '✓ लोकल स्तर पर रीसेट हो गया।');
    }
    renderApp();
  });
  document.getElementById('btnAdminRefreshCrashes')?.addEventListener('click', () => {
    void loadAdminCrashReports();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-crash-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const v = btn.dataset.adminCrashFilter;
      state.fb.adminCrashStatusFilter = v === 'open' || v === 'resolved' ? v : 'all';
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-qreport-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const v = btn.dataset.adminQreportFilter;
      state.fb.adminQuestionReportStatusFilter =
        v === 'open' || v === 'reviewing' || v === 'resolved' || v === 'dismissed' ? v : 'all';
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-qreport-status]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.adminQreportStatus || '';
      const next = btn.dataset.adminQreportNext as QuestionReportStatus | undefined;
      if (!id || !next || !state.fb.profile) return;
      state.fb.adminQuestionReportBusyId = id;
      state.fb.adminCrashError = '';
      renderApp();
      try {
        const ok = await updateQuestionReportStatus(id, next);
        if (ok) {
          state.fb.adminQuestionReports = (state.fb.adminQuestionReports || []).map((r) =>
            r.id === id ? { ...r, status: next } : r,
          );
          state.fb.adminToast = ui(
            `Question report marked as ${next}.`,
            `प्रश्न रिपोर्ट की स्थिति ${next} कर दी गई।`,
          );
        } else {
          state.fb.adminCrashError = ui(
            'Failed to update question report status.',
            'प्रश्न रिपोर्ट की स्थिति अपडेट नहीं हो सकी।',
          );
        }
      } finally {
        state.fb.adminQuestionReportBusyId = '';
        renderApp();
      }
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-qreport-delete]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.adminQreportDelete || '';
      if (!id || !state.fb.profile) return;
      state.fb.adminQuestionReportBusyId = id;
      state.fb.adminCrashError = '';
      renderApp();
      try {
        const ok = await deleteQuestionReport(id);
        if (ok) {
          state.fb.adminQuestionReports = (state.fb.adminQuestionReports || []).filter((r) => r.id !== id);
          state.fb.adminToast = ui('Question report deleted.', 'प्रश्न रिपोर्ट हटा दी गई।');
        } else {
          state.fb.adminCrashError = ui(
            'Failed to delete question report.',
            'प्रश्न रिपोर्ट हटाई नहीं जा सकी।',
          );
        }
      } finally {
        state.fb.adminQuestionReportBusyId = '';
        renderApp();
      }
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-crash-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.adminCrashToggle || '';
      state.fb.adminCrashExpandedId = state.fb.adminCrashExpandedId === id ? '' : id;
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-crash-resolve]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.adminCrashResolve || '';
      const nextResolved = btn.dataset.adminCrashNextResolved === 'true';
      if (!id || !state.fb.profile) return;
      state.fb.adminCrashActionBusyId = id;
      state.fb.adminCrashError = '';
      renderApp();
      try {
        const { markCrashReportResolvedAsAdmin } = await import('./services/adminInspectorService');
        await markCrashReportResolvedAsAdmin({
          callerProfile: state.fb.profile,
          reportId: id,
          resolved: nextResolved,
        });
        state.fb.adminCrashReports = state.fb.adminCrashReports.map((r) =>
          r.id === id ? { ...r, status: nextResolved ? 'resolved' : 'open' } : r,
        );
        state.fb.adminToast = nextResolved
          ? ui('Crash report marked as Resolved.', 'क्रैश रिपोर्ट हल चिह्नित हो गई।')
          : ui('Crash report reopened.', 'क्रैश रिपोर्ट पुनः खोली गई।');
      } catch (err) {
        state.fb.adminCrashError = formatFirestoreErrorForUser(
          err,
          'Failed to update crash report.',
          state.settings.studyMedium === 'en' ? 'en' : 'hi',
        );
      } finally {
        state.fb.adminCrashActionBusyId = '';
        renderApp();
      }
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-crash-delete]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.adminCrashDelete || '';
      if (!id || !state.fb.profile) return;
      state.fb.adminCrashActionBusyId = id;
      state.fb.adminCrashError = '';
      renderApp();
      try {
        const { deleteCrashReportAsAdmin } = await import('./services/adminInspectorService');
        await deleteCrashReportAsAdmin({
          callerProfile: state.fb.profile,
          reportId: id,
        });
        state.fb.adminCrashReports = state.fb.adminCrashReports.filter((r) => r.id !== id);
        state.fb.adminToast = ui('Crash report deleted.', 'क्रैश रिपोर्ट हटा दी गई।');
      } catch (err) {
        state.fb.adminCrashError = formatFirestoreErrorForUser(
          err,
          'Failed to delete crash report.',
          state.settings.studyMedium === 'en' ? 'en' : 'hi',
        );
      } finally {
        state.fb.adminCrashActionBusyId = '';
        renderApp();
      }
    });
  });

  // Settings Central Progress Sync & Admin Cloudflare CDN controls
  document.getElementById('btnSettingsSyncProgressNow')?.addEventListener('click', async () => {
    if (!state.fb.profile) return;
    const payload = buildCurrentVaultPushPayload();
    if (payload) {
      await pushVaultProgressNow({
        ...payload,
        testsCompleted: payload.testHistory.length,
      });
      state.fb.vaultSyncToast = ui('Progress synced to AbhyasOS Cloud!', 'प्रगति AbhyasOS क्लाउड पर सिंक हो गई!');
      renderApp();
    }
  });
  document.getElementById('btnSaveLbConfig')?.addEventListener('click', async () => {
    const enabled = Boolean((document.getElementById('chkLbEnabled') as HTMLInputElement | null)?.checked);
    const allowGuestView = Boolean((document.getElementById('chkLbGuestView') as HTMLInputElement | null)?.checked);
    const showRank = Boolean((document.getElementById('chkLbShowRank') as HTMLInputElement | null)?.checked);
    const showScore = Boolean((document.getElementById('chkLbShowScore') as HTMLInputElement | null)?.checked);
    const showLocation = Boolean((document.getElementById('chkLbShowLocation') as HTMLInputElement | null)?.checked);
    const showStreak = Boolean((document.getElementById('chkLbShowStreak') as HTMLInputElement | null)?.checked);
    const showNotesButton = Boolean((document.getElementById('chkLbShowNotesBtn') as HTMLInputElement | null)?.checked);
    const headline = ((document.getElementById('inpLbHeadline') as HTMLInputElement | null)?.value || '').trim();
    const maxEntries = Number((document.getElementById('selLbMaxEntries') as HTMLSelectElement | null)?.value || 25);
    state.fb.leaderboardAdminStatus = ui('Saving leaderboard settings...', 'लीडरबोर्ड सेटिंग्स सेव हो रही हैं...');
    renderApp();
    try {
      const saved = await saveLeaderboardConfig({
        enabled,
        allowGuestView,
        showRank,
        showScore,
        showLocation,
        showStreak,
        showNotesButton,
        headline,
        maxEntries,
      });
      state.fb.leaderboardConfig = saved;
      state.fb.leaderboardAdminStatus = ui('✓ Leaderboard controls saved live!', '✓ लीडरबोर्ड नियंत्रण लाइव सेव हो गए!');
    } catch (err) {
      state.fb.leaderboardAdminStatus = `Save failed: ${err instanceof Error ? err.message : String(err)}`;
    } finally {
      renderApp();
    }
  });
  document.getElementById('btnSaveContentCdnConfig')?.addEventListener('click', async () => {
    const workerUrl = ((document.getElementById('inpCdnWorkerUrl') as HTMLInputElement | null)?.value || '').trim();
    const r2Url = ((document.getElementById('inpCdnR2Url') as HTMLInputElement | null)?.value || '').trim();
    const ttl = Number((document.getElementById('inpCdnCacheTtl') as HTMLInputElement | null)?.value || 168);
    const enabled = Boolean((document.getElementById('chkCdnEnabled') as HTMLInputElement | null)?.checked);
    state.fb.contentCdnBusy = true;
    state.fb.contentCdnStatus = 'Saving to app_config/content_cdn...';
    renderApp();
    try {
      const saved = await saveContentCdnConfig({
        workerApiUrl: workerUrl,
        r2PublicUrl: r2Url,
        cacheTtlHours: ttl,
        enableEdgeCache: enabled,
      });
      state.fb.contentCdnConfig = saved;
      state.fb.contentCdnStatus = '✓ Saved to app_config/content_cdn!';
    } catch (err) {
      state.fb.contentCdnStatus = `Save failed: ${formatFirestoreErrorForUser(err, 'Unable to save CDN config.')}`;
    } finally {
      state.fb.contentCdnBusy = false;
      renderApp();
    }
  });
  document.getElementById('btnTestContentCdnHealth')?.addEventListener('click', async () => {
    const workerUrl = ((document.getElementById('inpCdnWorkerUrl') as HTMLInputElement | null)?.value || '').trim();
    const r2Url = ((document.getElementById('inpCdnR2Url') as HTMLInputElement | null)?.value || '').trim();
    state.fb.contentCdnBusy = true;
    state.fb.contentCdnHealth = 'Testing Cloudflare Worker & R2 endpoint...';
    renderApp();
    try {
      const res = await testCloudflareCdnHealth({ workerApiUrl: workerUrl, r2PublicUrl: r2Url });
      state.fb.contentCdnHealth = res.ok
        ? `✓ ${res.detail} (${res.status}, ${res.latencyMs}ms) — ${res.endpoint}`
        : `⚠️ ${res.detail} (${res.status}, ${res.latencyMs}ms) — ${res.endpoint}`;
    } finally {
      state.fb.contentCdnBusy = false;
      renderApp();
    }
  });
  document.getElementById('btnClearLocalEdgeCache')?.addEventListener('click', async () => {
    await clearEdgeContentCache();
    state.fb.contentCdnStatus = '✓ Cleared local IndexedDB & CacheStorage edge content cache.';
    renderApp();
  });
  document.getElementById('btnAdminRefreshAudit')?.addEventListener('click', () => {
    void loadAdminAuditLogs();
  });
  document.getElementById('btnAdminRefreshDeletions')?.addEventListener('click', () => {
    void loadAdminDeletionRequests();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-process-deletion]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const targetUid = btn.dataset.adminProcessDeletion || '';
      if (!targetUid || !state.fb.profile) return;
      const confirmed = window.confirm(
        ui(
          `Permanently delete all cloud data for ${targetUid} (vault, tests, progress, bookmarks, notes, profile)?`,
          `${targetUid} का सारा क्लाउड डेटा (वॉल्ट, टेस्ट, प्रगति, बुकमार्क, नोट्स, प्रोफ़ाइल) स्थायी रूप से हटाएं?`,
        ),
      );
      if (!confirmed) return;
      state.fb.adminDeletionBusyUid = targetUid;
      state.fb.adminDeletionStatus = '';
      renderApp();
      try {
        const { processDataDeletionRequest } = await import('./services/adminInspectorService');
        const res = await processDataDeletionRequest({
          callerProfile: state.fb.profile,
          targetUid,
        });
        state.fb.adminDeletionStatus = ui(
          `✓ Deletion completed (${res.deletedDocs} docs removed).`,
          `✓ डेटा डिलीशन पूरा हुआ (${res.deletedDocs} दस्तावेज़ हटाए गए)।`,
        );
        await loadAdminDeletionRequests();
      } catch (err) {
        state.fb.adminDeletionStatus = formatFirestoreErrorForUser(
          err,
          'Deletion failed — request kept in processing for retry.',
          state.settings.studyMedium === 'en' ? 'en' : 'hi',
        );
      } finally {
        state.fb.adminDeletionBusyUid = '';
        renderApp();
      }
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-reject-deletion]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const targetUid = btn.dataset.adminRejectDeletion || '';
      if (!targetUid || !state.fb.profile) return;
      state.fb.adminDeletionBusyUid = targetUid;
      state.fb.adminDeletionStatus = '';
      renderApp();
      try {
        const { rejectDataDeletionRequest } = await import('./services/adminInspectorService');
        await rejectDataDeletionRequest({
          callerProfile: state.fb.profile,
          targetUid,
        });
        state.fb.adminDeletionStatus = ui('Request marked as rejected.', 'अनुरोध अस्वीकृत चिह्नित किया गया।');
        await loadAdminDeletionRequests();
      } catch (err) {
        state.fb.adminDeletionStatus = formatFirestoreErrorForUser(
          err,
          'Failed to reject deletion request.',
          state.settings.studyMedium === 'en' ? 'en' : 'hi',
        );
      } finally {
        state.fb.adminDeletionBusyUid = '';
        renderApp();
      }
    });
  });
  document.getElementById('btnPublishContentToR2')?.addEventListener('click', async () => {
    const key = ((document.getElementById('inpCdnPublishKey') as HTMLInputElement | null)?.value || '').trim();
    const fileInput = document.getElementById('fileCdnPublishAsset') as HTMLInputElement | null;
    const file = fileInput?.files?.[0];
    if (!key || !file) {
      state.fb.contentCdnStatus = 'Provide an R2 object key and select a PDF or JSON file.';
      renderApp();
      return;
    }
    const shouldBump = (document.getElementById('chkCdnBumpVersion') as HTMLInputElement | null)?.checked !== false;
    state.fb.contentCdnBusy = true;
    state.fb.contentCdnStatus = `Publishing ${key} (${(file.size / 1024).toFixed(1)} KB)...`;
    renderApp();
    try {
      const out = await publishContentToCloudflare({
        path: key,
        content: file,
        contentType: file.type || (key.endsWith('.pdf') ? 'application/pdf' : 'application/json'),
      });
      let updatedCfg = getContentCdnConfigSync();
      if (shouldBump && updatedCfg.contentVersion) {
        updatedCfg = await saveContentCdnConfig({
          contentVersion: updatedCfg.contentVersion,
          lastPublishedKeys: updatedCfg.lastPublishedKeys,
        }).catch(() => updatedCfg);
      }
      state.fb.contentCdnConfig = updatedCfg;
      state.fb.contentCdnStatus = `✓ ${out.message} (${out.url})`;
    } catch (err) {
      state.fb.contentCdnStatus = `Publish failed: ${formatFirestoreErrorForUser(err, 'Publish failed.')}`;
    } finally {
      state.fb.contentCdnBusy = false;
      renderApp();
    }
  });
  document.getElementById('switchVaultDiagnosticConsent')?.addEventListener('change', async (ev) => {
    const profile = state.fb.profile;
    if (!profile) return;
    const checkbox = ev.currentTarget as HTMLInputElement;
    const granted = Boolean(checkbox.checked);
    checkbox.disabled = true;
    try {
      await saveDiagnosticConsentToMaster(profile.uid, granted);
      await syncVaultDiagnosticConsent(profile.uid, granted).catch(() => false);
      if (state.fb.profile && state.fb.profile.uid === profile.uid) {
        state.fb.profile = {
          ...state.fb.profile,
          diagnosticConsent: granted,
          diagnosticConsentUpdatedAt: new Date().toISOString(),
        };
      }
      state.fb.vaultSyncToast = granted
        ? ui('Diagnostic support consent enabled for verified admins.', 'एडमिन सपोर्ट डायग्नोस्टिक अनुमति सक्रिय हो गई।')
        : ui('Diagnostic support consent turned off — vault data is anonymized.', 'डायग्नोस्टिक अनुमति बंद — वॉल्ट डेटा अब गुमनाम है।');
    } catch (err) {
      checkbox.checked = !granted;
      state.fb.vaultSyncToast = err instanceof Error ? err.message : String(err);
    } finally {
      renderApp();
    }
  });
  document.getElementById('btnSettingsExportVaultJson')?.addEventListener('click', () => {
    const payload = buildCurrentVaultPushPayload();
    const snap: StudentVaultSnapshot = payload
      ? {
          storageMode: payload.storageMode,
          projectId: state.fb.profile?.personalFirebaseConfig?.projectId || state.fb.profile?.vaultProjectId || null,
          connected: true,
          lastSyncedAt: new Date().toISOString(),
          streakDays: payload.streakDays,
          avgScorePct: payload.avgScorePct,
          testsCompleted: payload.testHistory.length,
          dailyGoalQ: payload.dailyGoalQ,
          completedChapters: payload.completedChapters,
          testHistory: payload.testHistory,
          focusLogs: payload.focusLogs,
          bookmarks: payload.bookmarks,
        }
      : state.fb.vaultSnapshot;
    const json = exportVaultBackupJson(snap);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bseb-study-vault-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    state.fb.vaultSyncToast = ui('Vault backup JSON exported!', 'वॉल्ट बैकअप JSON डाउनलोड हो गया!');
    renderApp();
  });
  const hiddenImport = document.getElementById('hiddenVaultBackupImportInput') as HTMLInputElement | null;
  document.getElementById('btnSettingsImportVaultJson')?.addEventListener('click', () => {
    hiddenImport?.click();
  });
  hiddenImport?.addEventListener('change', async () => {
    const file = hiddenImport.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseVaultBackupJson(text);
      absorbRemoteVaultSnapshotIntoAppState({ ...parsed, storageMode: 'cloud_sync' });
      queueFirebaseVaultSync();
      state.fb.vaultSyncToast = ui('Study vault backup restored & synced!', 'स्टडी वॉल्ट बैकअप रिस्टोर व सिंक हुआ!');
    } catch {
      state.fb.vaultSyncToast = ui('Invalid study vault backup file.', 'अमान्य स्टडी वॉल्ट बैकअप फ़ाइल।');
    } finally {
      hiddenImport.value = '';
      renderApp();
    }
  });
}

function openLeaderboardModal(scope?: LeaderboardScope, eventId = ''): void {
  if (scope) state.leaderboardScope = scope;
  state.leaderboardEventId = eventId;
  closeAllTopBarSheets();
  state.leaderboardModalOpen = true;
  void syncMyStudyXpWeb();
  requestLeaderboardRefresh();
  renderApp();
}

async function launchCommunityTestEvent(opts: {
  eventId?: string;
  title: string;
  subjectId: string;
  chaptersCsv?: string;
  pattern?: string;
  questionCount?: number;
  durationMinutes: number;
  isLiveMega: boolean;
}): Promise<void> {
  try {
    state.livePopupOpen = false;
    const chIds = (opts.chaptersCsv || '')
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n > 0);
    const sub = await ensureSubjectLoaded(opts.subjectId);
    const targetChapters = chIds.length > 0 ? chIds : sub.chapters.map((c) => c.id);
    const is100 = isHundredMarkSubject(opts.subjectId);
    const pat = (opts.pattern || '').toLowerCase();
    const customMatch = pat.match(/^custom_(\d+)$/);
    const mcqCap = customMatch
      ? Math.max(10, Math.min(100, Number(customMatch[1])))
      : pat === 'chapter_sprint'
        ? Math.min(25, opts.questionCount || 25)
        : pat === '100m' || (pat !== '70m' && is100)
          ? 100
          : pat === '70m'
            ? 70
            : Math.min(100, opts.questionCount || 35);
    const session = await buildQuestionPoolSession(
      opts.subjectId,
      targetChapters,
      mcqCap,
      0,
      0,
      opts.durationMinutes || 60,
      pat === '70m' || pat === '100m',
      'board',
      'timed',
      opts.title,
      opts.isLiveMega ? hashStr(opts.eventId || opts.title) : undefined,
    );
    session.eventId = opts.isLiveMega ? opts.eventId || opts.title : '';
    session.modeTag = opts.isLiveMega ? 'mega' : 'practice';
    session.directFromDashboard = true;
    session.returnToTab = state.tab === 'tests' ? 'tests' : 'dashboard';
    state.activeLiveEventId = opts.isLiveMega ? opts.eventId || opts.title : '';
    if (opts.isLiveMega) {
      recordSystemLiveEventArchive({
        eventId: opts.eventId || opts.title,
        title: opts.title,
        subjectId: opts.subjectId,
        pattern: opts.pattern,
        durationMinutes: opts.durationMinutes || 60,
        chaptersCsv: opts.chaptersCsv,
      });
    }
    requestLaunchExamSession(session);
  } catch {
    triggerCompletionPop(ui('Could not load this live test. Try again.', 'यह लाइव टेस्ट लोड नहीं हो सका।'));
  }
}

// Community / live-test / leaderboard / streak-XP / target modals live in
// ./ui/communityModals.ts (main.ts module split 2.12,
// docs/MAIN-TS-MODULE-SPLIT-PLAN.md). Eager import: they render on the
// dashboard first paint. Wrappers keep the original names/signatures.
export type CommunityModalsShellFns = {
  buildDueTodayQueue: typeof buildDueTodayQueue;
  computeWebStudyXp: typeof computeWebStudyXp;
  formatHalfMark: typeof formatHalfMark;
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

function communityModalsDeps(): CommunityModalsDeps {
  return {
    buildDueTodayQueue,
    computeWebStudyXp,
    formatHalfMark,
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

function formatLiveWindowRemaining(endsAtIso: string): string {
  return communityFormatLiveWindowRemaining(ui, endsAtIso);
}

function renderLiveTestPopupModalHtml(): string {
  return communityRenderLiveTestPopup(communityModalsDeps());
}

function renderCommunityLiveBannersHtml(): string {
  return communityRenderBanners(communityModalsDeps());
}

function renderLiveTestSyllabusModalHtml(): string {
  return communityRenderLiveTestSyllabus(communityModalsDeps());
}

function renderLeaderboardModalHtml(): string {
  return communityRenderLeaderboard(communityModalsDeps());
}

function renderStreakBreakdownModalHtml(): string {
  return communityRenderStreakBreakdown(communityModalsDeps());
}

function renderXpBreakdownModalHtml(): string {
  return communityRenderXpBreakdown(communityModalsDeps());
}

function renderTargetSetupModalHtml(): string {
  return communityRenderTargetSetup(communityModalsDeps());
}

// Auth gate / guardian consent / cookie banner live in ./ui/authGate.ts
// (main.ts module split 3.4, docs/MAIN-TS-MODULE-SPLIT-PLAN.md). Eager import:
// it is the signed-out first paint. Wrappers keep the original names and
// signatures so no call site changed; gate window flags are module-owned and
// read/written through accessors.
function authGateDeps(): AuthGateDeps {
  return {
    state,
    renderApp,
    ui,
    getVisibleSubjects,
    isSubjectEnabled,
    ensureSubjectsIndexLoaded,
    handleGoogleMasterSignIn,
    renderGetAndroidAppCardHtml,
  };
}

function isAuthGateRequired(): boolean {
  return authGateIsRequired(state);
}

function renderAuthProfileRetryHtml(): string {
  return authGateRenderProfileRetryHtml(authGateDeps());
}

function renderAuthGateHtml(): string {
  return authGateRenderHtml(authGateDeps());
}

function renderCookieConsentBannerHtml(): string {
  return authGateRenderCookieBanner(ui);
}

function renderGuardianConsentPromptModalHtml(): string {
  return authGateRenderGuardianConsentPrompt(authGateDeps());
}

function bindAuthGateEvents(): void {
  authGateBindEvents(authGateDeps());
}

function pushGuestTabHistory(tab: ActiveTab): void {
  authGatePushGuestTabHistory(tab);
}

/**
 * Instant Class Switch (Navigation Drawer profile section):
 * Remaps subjects/track to the picked class (or the Competitive
 * NEET/JEE preset), persists to settings/localStorage, syncs the
 * native bridge, and re-renders with a valid active subject.
 * No setup wizard needed.
 */
function applyClassSwitch(value: string): void {
  const competitive = value === 'competitive';
  const curClass = normalizeProfileClassLevel(state.settings.classLevel);
  const curGoal = normalizeProfileGoalCategory(state.settings.goalCategory);
  const nextClass = competitive
    ? Number(curClass) >= 11
      ? curClass
      : normalizeProfileClassLevel('12')
    : normalizeProfileClassLevel(value);
  const nextGoal: 'board' | 'competitive' = competitive ? 'competitive' : 'board';
  if (nextClass === curClass && nextGoal === curGoal) return;

  const board = normalizeProfileBoard(state.settings.board);
  const langSub: ActiveLanguageSubject = state.settings.activeLanguageSubject === 'urdu' ? 'urdu' : 'hindi';
  state.settings.classLevel = nextClass;
  state.settings.goalCategory = nextGoal;
  state.settings.board = board;
  state.settings.board11 = board === 'BSEB' ? 'BSEB' : 'CBSE';
  state.settings.board12 = board === 'CBSE' ? 'CBSE' : 'BSEB';

  const mappedSubjects = resolveSubjectsForStream({
    classLevel: nextClass,
    board,
    stream: 'custom',
    activeLanguage: langSub,
    customSubjects: state.settings.enabledSubjects,
  });
  const enabled = sanitizeEnabledSubjects(mappedSubjects, langSub, nextClass, state.settings.board11);
  state.settings.enabledSubjects = enabled;
  const trackId = pickDefaultTrackForProfile(nextGoal, board, nextClass);
  state.settings.targetTrackId = trackId;
  state.activeTrackId = saveSelectedTrackId(trackId);

  // Keep the profile-modal draft in sync with the live settings.
  state.profileDraft.classLevel = nextClass;
  state.profileDraft.goalCategory = nextGoal;
  state.profileDraft.board = board;
  state.profileDraft.board11 = state.settings.board11;
  state.profileDraft.targetTrackId = trackId;
  state.profileDraft.enabledSubjects = [...enabled];
  state.profileDraft.stream = normalizeProfileStream(state.settings.stream);

  if (!isSubjectEnabled(state.activeSubjectId)) {
    const firstVisible = getVisibleSubjects()[0]?.id || enabled[0] || 'biology';
    state.activeSubjectId = firstVisible;
    state.qrSubjectId = firstVisible;
    state.boardSubId = firstVisible;
    state.builderSubjectId = firstVisible;
    state.pyqSubjectId = firstVisible;
    state.testHubSubjectId = firstVisible;
    state.countdownSubjectId = firstVisible;
  }
  saveSettings(state.settings);
  try {
    localStorage.setItem(
      'abhyasos.onboardingBoardClass.v1',
      JSON.stringify({
        goalCategory: nextGoal,
        board,
        classLevel: nextClass,
        stream: state.settings.stream,
        targetTrackId: state.activeTrackId,
      }),
    );
  } catch {
    // storage unavailable — settings already saved above
  }
  try {
    getNativeBridge()?.applyOnboardingWizardJson?.(
      JSON.stringify({
        studentName: state.settings.studentName,
        studentDistrict: getLocalStudentDistrict(),
        studentAvatar: state.settings.studentAvatar,
        studyMedium: state.settings.studyMedium,
        activeLanguageSubject: langSub,
        goalCategory: nextGoal,
        board,
        classLevel: nextClass,
        stream: state.settings.stream,
        targetTrackId: state.activeTrackId,
        targetBoardScore: state.settings.targetBoardScore,
        dailyTargetGoal: state.settings.dailyTargetGoal,
        enabledSubjects: enabled,
      }),
    );
  } catch {
    // ignore bridge error (web preview)
  }
  state.navDrawerOpen = false;
  if (isNoticeAutofetchActive()) {
    void loadOfficialNotices(false);
  } else {
    state.notices = [];
    noticeSyncManager.stopBackgroundPolling();
  }
  triggerCompletionPop(
    competitive
      ? ui('Switched to Competitive (NEET / JEE)', 'प्रतियोगी (NEET / JEE) पर स्विच किया')
      : ui(`Switched to Class ${nextClass}`, `कक्षा ${nextClass} पर स्विच किया`),
  );
  renderApp();
  void ensureSubjectsIndexLoaded();
}

function renderClassSwitchChipsHtml(): string {
  const curClass = normalizeProfileClassLevel(state.settings.classLevel);
  const isCompetitive = normalizeProfileGoalCategory(state.settings.goalCategory) === 'competitive';
  const chip = (value: string, label: string, active: boolean): string =>
    `<button type="button" class="class-switch-chip${active ? ' active' : ''}" data-class-switch="${esc(value)}" aria-pressed="${active}">${esc(label)}</button>`;
  return `
    <div class="class-switch-wrap">
      <div class="nav-drawer-section-label class-switch-label">🎓 ${ui('Class Switch — tap to change instantly', 'कक्षा बदलें — तुरंत स्विच करें')}</div>
      <div class="class-switch-grid" role="group" aria-label="${ui('Switch class', 'कक्षा बदलें')}">
        ${PROFILE_CLASSES.map((c) => chip(c, `Class ${c}`, !isCompetitive && curClass === c)).join('')}
        ${chip('competitive', ui('🔬 Competitive', '🔬 प्रतियोगी'), isCompetitive)}
      </div>
    </div>`;
}

function renderOnboardingWizardModalHtml(): string {
  if (!state.onboardingOpen) return '';
  // Guest preview stays lightweight: the gate picker asks class/board instead,
  // and this setup card is still available after sign-in.
  if (state.guestPreview && !state.fb.profile) return '';
  const draft = state.onboardingDraft;
  const isEn = draft.studyMedium === 'en';
  const t = (en: string, hi: string) => (isEn ? en : hi);
  const normClass = normalizeProfileClassLevel(draft.classLevel);
  const isCompetitive = normalizeProfileGoalCategory(draft.goalCategory) === 'competitive';

  return `
    <div class="onboarding-backdrop no-print" id="onboardingWizardBackdrop" role="dialog" aria-modal="true" aria-label="${t('Quick Setup', 'त्वरित सेटअप')}">
      <div class="onboarding-modal onboarding-modal--simple">
        <div class="ob-simple-head">
          ${renderAbhyasOsLogoHtml({ size: 32, showWordmark: true, showTagline: true })}
          <button type="button" class="btn btn-sm" id="btnOnboardingSkip">${t('Skip →', 'छोड़ें →')}</button>
        </div>
        <div class="ob-simple-title">${t('Welcome to AbhyasOS!', 'AbhyasOS में स्वागत है!')}</div>
        <div class="ob-simple-sub">${t('Enter your name and pick your class — that is all we need. Board, medium, stream, subjects and daily goal start with smart defaults and can be changed anytime in Settings.', 'अपना नाम लिखें और कक्षा चुनें — बस इतना ही चाहिए। बोर्ड, माध्यम, स्ट्रीम, विषय व दैनिक लक्ष्य स्मार्ट डिफ़ॉल्ट से सेट होंगे और बाद में सेटिंग्स से कभी भी बदले जा सकते हैं।')}</div>

        <label class="ob-field-label" for="inputOnboardingName">${t('Student Name', 'छात्र का नाम')}</label>
        <input
          type="text"
          id="inputOnboardingName"
          class="ob-name-input"
          maxlength="48"
          value="${esc(draft.studentName)}"
          placeholder="${t('Your full name', 'आपका पूरा नाम')}"
          autocomplete="name"
        />

        <div class="ob-field-label">${t('Class', 'कक्षा')}</div>
        <div class="ob-class-grid" role="group" aria-label="${t('Select your class', 'अपनी कक्षा चुनें')}">
          ${PROFILE_CLASSES.map((c) => `<button type="button" class="ob-class-chip ${!isCompetitive && normClass === c ? 'active' : ''}" data-ob-class-chip="${c}" aria-pressed="${!isCompetitive && normClass === c}">${t(`Class ${c}`, `कक्षा ${c}`)}</button>`).join('')}
          <button type="button" class="ob-class-chip ${isCompetitive ? 'active' : ''}" data-ob-class-chip="competitive" aria-pressed="${isCompetitive}" title="${t('NEET / JEE aspirants (Class 11–12 subjects)', 'NEET / JEE अभ्यर्थी (कक्षा 11–12 विषय)')}">🔬 ${t('Competitive', 'प्रतियोगी')}</button>
        </div>

        <div class="ob-simple-note">💡 ${t('Tip: you can switch class anytime later from the ☰ menu — no need to redo setup.', 'सुझाव: बाद में ☰ मेन्यू से कभी भी कक्षा बदल सकते हैं — सेटअप दोबारा करने की ज़रूरत नहीं।')}</div>

        <button type="button" class="btn btn-primary onboarding-start-btn" id="btnOnboardingFinish">${t('Start Studying →', 'पढ़ाई शुरू करें →')}</button>
      </div>
    </div>
  `;
}

async function launchLayeredTargetPractice(
  subjectId: string,
  chapterIds: number[],
  topicIds: string[] = [],
  subTopicIds: string[] = [],
): Promise<void> {
  const [sub, extraBank] = await Promise.all([
    ensureSubjectLoaded(subjectId),
    ensurePracticeExtraBankLoaded(subjectId),
    ensureTopicTaxonomyLoaded(),
  ]);
  const chMap: Record<number, string> = {};
  sub.chapters.forEach((c) => {
    chMap[c.id] = c.titleHindi;
  });
  const poolChapters =
    chapterIds.length > 0 ? sub.chapters.filter((ch) => chapterIds.includes(ch.id)) : sub.chapters;

  const allMcqs: McqItem[] = [];
  const seen = new Set<string>();
  const addMcq = (m: McqItem, cid?: number, srcTag?: string, diffTag?: string) => {
    const key = (m.question || '').trim().toLowerCase().slice(0, 80);
    if (!key || seen.has(key)) return;
    seen.add(key);
    const resolvedCid = cid || m.chapterId || 1;
    allMcqs.push({
      ...m,
      chapterId: resolvedCid,
      chapterTitle: chMap[resolvedCid] || `Ch ${resolvedCid}`,
      _source: srcTag || m.source || 'board',
      _difficulty: diffTag || m.difficulty || 'board',
      layer: classifyMcqLayer(m),
    });
  };

  (extraBank.mcqs || []).forEach((m) => {
    if (chapterIds.length === 0 || (m.chapterId && chapterIds.includes(m.chapterId))) {
      addMcq(m, m.chapterId, m.source, m.difficulty);
    }
  });
  poolChapters.forEach((ch) => {
    (ch.mcqs || []).forEach((m) => addMcq(m, ch.id, 'pyq', m.difficulty || 'board'));
    (ch.expected2027?.mcqs || []).forEach((m) => addMcq(m, ch.id, 'expected2027', 'vvi'));
  });

  let scopedPool = allMcqs;
  if (topicIds.length > 0 || subTopicIds.length > 0) {
    const { matched } = prioritizeItemsByTopicScope(
      allMcqs,
      (m) => `${m.question || ''} ${m.questionEn || ''} ${(m.options || []).join(' ')} ${m.explanation || ''}`,
      (m) => m.chapterId,
      state.topicTaxonomy,
      subjectId,
      topicIds,
      subTopicIds,
    );
    if (matched.length > 0) scopedPool = matched;
  }

  const goal = Math.max(10, Math.min(70, state.targetDailyGoal || 20));
  const mcqScopeKey = `mcq_${subjectId}`;
  const preset = state.testBuilderPreset || '';

  // Apply 1-Tap Smart Preset prioritization / filtering
  let workingPool = scopedPool;
  let presetLabel = '';
  if (preset === 'weak') {
    const weakChIds = new Set<number>();
    Object.values(state.quickRev.topicStats || {}).forEach((st) => {
      if (st.subjectId === subjectId && ((st.errors || 0) > 0 || (st.total > 0 && st.correct / st.total < 0.7))) {
        weakChIds.add(st.chapterId);
      }
    });
    Object.values(state.analytics.chapterStats || {}).forEach((cs) => {
      if (cs.subjectId === subjectId && cs.total > 0 && cs.correct / cs.total < 0.75) {
        weakChIds.add(cs.chapterId);
      }
    });
    if (weakChIds.size > 0) {
      const weakMatched = scopedPool.filter((m) => m.chapterId && weakChIds.has(m.chapterId));
      if (weakMatched.length >= Math.min(8, goal)) workingPool = weakMatched;
    }
    presetLabel = ui('Weak Topics Fix', 'कमज़ोर टॉपिक सुधार');
  } else if (preset === 'unseen') {
    const unseenOnly = scopedPool.filter((m) => getSeenTimestamp(mcqScopeKey, m.id || (m.question || '').slice(0, 64)) === 0);
    if (unseenOnly.length > 0) workingPool = unseenOnly;
    presetLabel = ui('Unseen Only', 'केवल नए प्रश्न');
  } else if (preset === 'board_vvi') {
    const vviOnly = scopedPool.filter((m) => classifyMcqLayer(m) === 3 || m._source === 'pyq' || m._source === 'expected2027' || Boolean(m.year));
    if (vviOnly.length >= Math.min(10, goal)) workingPool = vviOnly;
    presetLabel = ui('2011–2026 Board VVI', '2011–2026 बोर्ड VVI');
  } else if (preset === 'blitz') {
    const numFactRe = /\d|unit|si|formula|law|value|ratio|नियम|मात्रक|मान|सूत्र|अभिक्रिया/i;
    const blitzOnly = scopedPool.filter((m) => numFactRe.test(`${m.question || ''} ${m.questionEn || ''}`));
    if (blitzOnly.length >= Math.min(10, goal)) workingPool = blitzOnly;
    presetLabel = ui('15-Min Blitz', '15-मिनट ब्लिट्ज़');
  }

  // Format filter boost for Assertion-Reason
  if (state.testBuilderFormat === 'mcq_ar') {
    const arRe = /assertion|reason|statement|कथन|कारण|अभिकथन|सत्य|असत्य|correct|incorrect/i;
    const arFirst = workingPool.filter((m) => arRe.test(`${m.question || ''} ${m.questionEn || ''}`));
    const arRest = workingPool.filter((m) => !arRe.test(`${m.question || ''} ${m.questionEn || ''}`));
    workingPool = [...arFirst, ...arRest];
  }

  const byLayer: Record<1 | 2 | 3 | 4, McqItem[]> = { 1: [], 2: [], 3: [], 4: [] };
  workingPool.forEach((m) => {
    const l = classifyMcqLayer(m);
    byLayer[l].push(m);
  });

  const pickLayer = (layerNum: 1 | 2 | 3 | 4, count: number): McqItem[] => {
    if (count <= 0) return [];
    const { ordered } = sortByAntiRepetition(
      byLayer[layerNum],
      mcqScopeKey,
      (m) => m.id || (m.question || '').slice(0, 64),
      Date.now() + layerNum * 97,
    );
    return ordered.slice(0, count);
  };

  let picked: McqItem[] = [];
  let titleSuffix = '';
  if (presetLabel) {
    const { ordered } = sortByAntiRepetition(
      workingPool,
      mcqScopeKey,
      (m) => m.id || (m.question || '').slice(0, 64),
      Date.now() + 131,
    );
    picked = ordered.slice(0, goal);
    if (picked.length < goal) {
      const pickedIds = new Set(picked.map((m) => m.id || m.question));
      const { ordered: fill } = sortByAntiRepetition(
        scopedPool.filter((m) => !pickedIds.has(m.id || m.question)),
        mcqScopeKey,
        (m) => m.id || (m.question || '').slice(0, 64),
        Date.now() + 277,
      );
      picked = [...picked, ...fill.slice(0, goal - picked.length)];
    }
    titleSuffix = presetLabel;
  } else if (state.targetLayerMode === 'progressive') {
    const activeL = state.targetActiveLayer;
    const layerNames: Record<1 | 2 | 3 | 4, string> = {
      1: ui('L1 Easy Foundation', 'L1 आसान नींव'),
      2: ui('L2 NCERT Concept', 'L2 NCERT अवधारणा'),
      3: ui('L3 Board VVI / PYQ', 'L3 बोर्ड VVI / PYQ'),
      4: ui('L4 Hard / HOTS', 'L4 कठिन / HOTS'),
    };
    titleSuffix = layerNames[activeL];
    picked = pickLayer(activeL, goal);
    if (picked.length < goal) {
      const pickedIds = new Set(picked.map((m) => m.id || m.question));
      const { ordered: fallback } = sortByAntiRepetition(
        scopedPool.filter((m) => !pickedIds.has(m.id || m.question)),
        mcqScopeKey,
        (m) => m.id || (m.question || '').slice(0, 64),
        Date.now() + 313,
      );
      picked = [...picked, ...fallback.slice(0, goal - picked.length)];
    }
  } else {
    const b = state.targetBlend;
    const sum = Math.max(1, b.l1 + b.l2 + b.l3 + b.l4);
    const c1 = Math.round((goal * b.l1) / sum);
    const c2 = Math.round((goal * b.l2) / sum);
    const c3 = Math.round((goal * b.l3) / sum);
    const c4 = Math.max(0, goal - c1 - c2 - c3);
    titleSuffix = ui(`Smart Blend (${b.l1}/${b.l2}/${b.l3}/${b.l4})`, `स्मार्ट ब्लेंड (${b.l1}/${b.l2}/${b.l3}/${b.l4})`);
    picked = [...pickLayer(1, c1), ...pickLayer(2, c2), ...pickLayer(3, c3), ...pickLayer(4, c4)];
    if (picked.length < goal) {
      const pickedIds = new Set(picked.map((m) => m.id || m.question));
      const { ordered: rest } = sortByAntiRepetition(
        scopedPool.filter((m) => !pickedIds.has(m.id || m.question)),
        mcqScopeKey,
        (m) => m.id || (m.question || '').slice(0, 64),
        Date.now() + 419,
      );
      picked = [...picked, ...rest.slice(0, goal - picked.length)];
    }
  }

  // Optional 2M & 5M Subjective questions when Full Subjective + Objective format is chosen
  let shortPicked: SubjectiveItem[] = [];
  let longPicked: SubjectiveItem[] = [];
  if (state.testBuilderFormat === 'full_subj') {
    const allShorts: SubjectiveItem[] = [];
    const allLongs: SubjectiveItem[] = [];
    poolChapters.forEach((ch) => {
      (ch.shortQuestions || []).forEach((q) => allShorts.push({ ...q, chapterId: ch.id, chapterTitle: ch.titleHindi }));
      (ch.expected2027?.shortQuestions || []).forEach((q) => allShorts.push({ ...q, chapterId: ch.id, chapterTitle: ch.titleHindi }));
      (ch.longQuestions || []).forEach((q) => allLongs.push({ ...q, chapterId: ch.id, chapterTitle: ch.titleHindi }));
      (ch.expected2027?.longQuestions || []).forEach((q) => allLongs.push({ ...q, chapterId: ch.id, chapterTitle: ch.titleHindi }));
    });
    shortPicked = seededShuffle(allShorts, Date.now() + 55).slice(0, Math.min(8, allShorts.length));
    longPicked = seededShuffle(allLongs, Date.now() + 89).slice(0, Math.min(3, allLongs.length));
  }

  recordSeenBatch(
    mcqScopeKey,
    picked.map((m) => m.id || (m.question || '').slice(0, 64)),
  );

  // Resolve timer duration
  let durationMin = Math.max(10, Math.round(picked.length * 1.1) + shortPicked.length * 3 + longPicked.length * 7);
  if (state.testBuilderTimer === 'custom_15' || preset === 'blitz') durationMin = 15;
  else if (state.testBuilderTimer === 'custom_30') durationMin = 30;
  else if (state.testBuilderTimer === 'custom_60') durationMin = 60;
  else if (state.testBuilderTimer === 'untimed') durationMin = 0;

  const pMode: PracticeMode = state.testBuilderGrading === 'exam' ? 'timed' : 'instant';

  const session: ActiveTestSession = {
    id: `target-${Date.now()}`,
    subjectId,
    subjectHindi: sub.nameHindi,
    title: `🎯 ${titleSuffix} · ${sub.nameHindi} (${picked.length} Q${shortPicked.length ? ` + ${shortPicked.length}S/${longPicked.length}L` : ''})`,
    durationMinutes: durationMin,
    remainingSec: durationMin * 60,
    practiceMode: pMode,
    mcqChoiceCap: picked.length,
    shortChoiceCap: shortPicked.length,
    longChoiceCap: longPicked.length,
    mcqs: picked,
    shortQuestions: shortPicked,
    longQuestions: longPicked,
    mcqAnswers: {},
    shortDrafts: {},
    shortScores: {},
    shortRevealed: {},
    longDrafts: {},
    longScores: {},
    longRevealed: {},
    submitted: false,
    resultSummary: null,
  };

  session.modeLabel = pMode === 'timed' ? 'Smart Timed Exam' : 'Smart Practice';
  recordTodayStudyActivity();
  requestLaunchExamSession(session);
}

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
      if (unsubMasterAuthHandle) {
        unsubMasterAuthHandle();
        unsubMasterAuthHandle = null;
      }
      renderApp();
      startMasterFirebaseAuthListener();
    });
    document.getElementById('btnRetryAuthGuest')?.addEventListener('click', async () => {
      state.guestPreview = true;
      state.tab = 'notes';
      await ensureSubjectsIndexLoaded();
      renderApp();
    });
    document.getElementById('btnRetryAuthSignOut')?.addEventListener('click', () => {
      state.fb.authProfileFetchFailed = false;
      void handleGoogleMasterSignOut();
    });
    return;
  }

  if (state.tab === 'tests') prewarmCbtExam();
  if (state.tab === 'tests' || state.testHistoryHubOpen) prewarmPrintExports();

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
  const bottomNavTabs: Array<{ id: ActiveTab; ico: string; label: string }> = isGuestMode
    ? [
        { id: 'dashboard', ico: '📊', label: 'Home' },
        {
          id: getGuestPickerTargetTab(),
          ico: getGuestPickerTargetTab() === 'tests' ? '📝' : '📖',
          label: getGuestPickerTargetTab() === 'tests' ? 'Tests' : 'Notes',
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
      ${isLiveExamActive ? '' : (examPackUiModule ? examPackUiModule.renderQuestionReportModalHtml(state.settings.studyMedium === 'en') : renderExamPackUiLoadingHtml())}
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
    setGateAuthCardOpen(true);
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

let dashChartsResizeBound = false;

function mountDashboardD3Charts(): void {
  const chHost = document.getElementById('d3ChapterChartHost');
  const trendHost = document.getElementById('d3TrendChartHost');
  if (!chHost && !trendHost) return;

  const subs = getVisibleSubjects();
  const curThemeAttr = document.documentElement.getAttribute('data-theme') || '';
  const isDark = ['amoled', 'midnight', 'cyber', 'high-contrast', 'navy', 'forest'].includes(curThemeAttr);
  const isEnglishUi = state.settings.studyMedium === 'en';
  const chProg = getOverallChapterCompletionProgress();

  const subjectData = subs.map((s) => {
    const completed = getSubjectCompletedChaptersCount(s.id);
    const total = s.chapterSummaries.length;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    const label = formatSubjectDisplayName(s);
    return {
      subjectId: s.id,
      label,
      completed,
      total,
      pct,
      isRtl: false,
    };
  });

  const enabledHistory = state.analytics.history
    .filter((h) => isSubjectEnabled(h.subjectId))
    .map((h) => {
      const sObj = subs.find((x) => x.id === h.subjectId);
      const subjectLabel = sObj ? formatSubjectDisplayName(sObj) : h.subjectHindi || h.subjectId;
      return {
        id: h.id,
        title: h.title,
        subjectId: h.subjectId,
        subjectLabel,
        percentage: Math.max(0, Math.min(100, Math.round(h.percentage || 0))),
        mcqEarned: h.mcqEarned || 0,
        mcqMax: h.mcqMax || 0,
        subjEarned: h.subjEarned || 0,
        subjMax: h.subjMax || 0,
        date: h.date || '',
      };
    });

  const activeFilter =
    state.dashTrendSubject === 'all' ||
    enabledHistory.some((h) => h.subjectId === state.dashTrendSubject)
      ? state.dashTrendSubject
      : 'all';

  const chartOpts: DashboardChartsOptions = {
    isDark,
    isEnglishUi,
    overallCompleted: chProg.completed,
    overallTotal: chProg.total,
    overallPct: chProg.pct,
    subjects: subjectData,
    history: enabledHistory,
    selectedTrendSubject: activeFilter,
    onSelectSubject: (subjectId: string) => {
      state.activeSubjectId = subjectId;
      state.activeScope = 'single';
      state.notesViewMode = 'units';
      state.notesFullScreen = false;
      state.tab = 'notes';
      void ensureSubjectLoaded(subjectId).then(() => {
        renderApp();
      }).catch(() => undefined);
    },
    onStartFirstTest: () => {
      state.tab = 'tests';
      state.testHubSubjectId = null;
      renderApp();
    },
  };

  // Charts (d3) load lazily on first dashboard mount and paint after the
  // shell frame so dashboard switching feels immediate.
  if (chHost || trendHost) {
    void import('@shared/charts/dashboardCharts').then((m) => {
      window.requestAnimationFrame(() => {
        if (chHost?.isConnected) m.renderD3ChapterCompletionChart(chHost, chartOpts);
        if (trendHost?.isConnected) m.renderD3PerformanceTrendChart(trendHost, chartOpts);
      });
    }).catch(() => undefined);
  }

  if (!dashChartsResizeBound) {
    dashChartsResizeBound = true;
    let timer: number | null = null;
    window.addEventListener('resize', () => {
      if (state.tab !== 'dashboard') return;
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (state.tab === 'dashboard') mountDashboardD3Charts();
      }, 160);
    });
  }
}

let activeReplaceSlotId: string | null = null;
let webSearchMarks: HTMLElement[] = [];
let webSearchIndex = -1;

function clearWebChapterSearchMarks(): void {
  document.querySelectorAll('mark.notes-search-mark').forEach((m) => {
    const parent = m.parentNode;
    if (!parent) return;
    parent.replaceChild(document.createTextNode(m.textContent || ''), m);
    parent.normalize();
  });
  webSearchMarks = [];
  webSearchIndex = -1;
}

function applyWebChapterSearch(rawQuery: string, stepDir: number): void {
  const q = rawQuery.trim();
  const countEl = document.getElementById('chapterSearchCount');
  if (!q) {
    clearWebChapterSearchMarks();
    state.chapterSearchMatchLabel = '';
    if (countEl) countEl.textContent = '';
    return;
  }

  if (stepDir === 0 || webSearchMarks.length === 0) {
    clearWebChapterSearchMarks();
    const lowerQ = q.toLowerCase();
    document.querySelectorAll('.a4-sheet').forEach((sheet) => {
      const walker = document.createTreeWalker(sheet, NodeFilter.SHOW_TEXT);
      const nodes: Text[] = [];
      let cur: Node | null;
      while ((cur = walker.nextNode())) {
        const parent = cur.parentElement;
        if (!cur.nodeValue || !parent) continue;
        if (parent.closest('script, style, svg, .no-print')) continue;
        if (cur.nodeValue.toLowerCase().includes(lowerQ)) nodes.push(cur as Text);
      }
      nodes.forEach((txtNode) => {
        const val = txtNode.nodeValue || '';
        const low = val.toLowerCase();
        const frag = document.createDocumentFragment();
        let cursor = 0;
        let pos = low.indexOf(lowerQ, cursor);
        while (pos !== -1) {
          if (pos > cursor) frag.appendChild(document.createTextNode(val.slice(cursor, pos)));
          const mark = document.createElement('mark');
          mark.className = 'notes-search-mark';
          mark.textContent = val.slice(pos, pos + q.length);
          frag.appendChild(mark);
          webSearchMarks.push(mark);
          cursor = pos + q.length;
          pos = low.indexOf(lowerQ, cursor);
        }
        if (cursor < val.length) frag.appendChild(document.createTextNode(val.slice(cursor)));
        txtNode.parentNode?.replaceChild(frag, txtNode);
      });
    });
    webSearchIndex = webSearchMarks.length > 0 ? 0 : -1;
  } else {
    webSearchIndex = (webSearchIndex + stepDir + webSearchMarks.length) % webSearchMarks.length;
  }

  webSearchMarks.forEach((m, idx) => {
    if (idx === webSearchIndex) {
      m.classList.add('current');
      m.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
      m.classList.remove('current');
    }
  });
  const label = webSearchMarks.length > 0 ? `${webSearchIndex + 1}/${webSearchMarks.length}` : '0/0';
  state.chapterSearchMatchLabel = label;
  if (countEl) countEl.textContent = label;
}

function triggerDirectNotesPdfDownload(): void {
  const bridge = getNativeBridge() as (NativeAndroidBridge & { downloadA4PdfFromWeb?: () => void }) | undefined;
  if (bridge && typeof bridge.downloadA4PdfFromWeb === 'function') {
    bridge.downloadA4PdfFromWeb();
    return;
  }
  if (bridge && typeof bridge.saveSilentPdf === 'function') {
    bridge.saveSilentPdf();
    return;
  }
  state.pdfStatusToast = ui(
    'Preparing Pure-White A4 PDF… Select “Save as PDF” in your browser dialog (on Android APK this saves silently to Downloads/AbhyasOS/).',
    'शुद्ध सफेद A4 PDF तैयार हो रहा है… ब्राउज़र में “Save as PDF” चुनें (Android APK में यह सीधे Downloads/AbhyasOS/ में सेव होता है)।',
  );
  triggerPrintExport();
}

async function triggerShareNotesPdf(): Promise<void> {
  const bridge = getNativeBridge() as (NativeAndroidBridge & { shareA4PdfFromWeb?: () => void }) | undefined;
  if (bridge && typeof bridge.shareA4PdfFromWeb === 'function') {
    bridge.shareA4PdfFromWeb();
    return;
  }
  if (bridge && typeof bridge.sharePdfFile === 'function') {
    bridge.sharePdfFile();
    return;
  }
  const sub = state.subjectCache.get(state.activeSubjectId);
  const ch = sub?.chapters.find((c) => c.id === state.activeChapterId) || sub?.chapters[0];
  const title = ch ? `${sub?.nameEnglish || 'AbhyasOS'} Ch ${ch.id} — ${ch.titleEnglish || ch.titleHindi}` : 'AbhyasOS A4 Notes';
  if (navigator.share) {
    try {
      await navigator.share({
        title: `${title} — AbhyasOS`,
        text: `Study ${title} on AbhyasOS (Science & Entrance Notes, PYQs & Expected Questions).`,
        url: window.location.href,
      });
      state.pdfStatusToast = ui('✓ Share sheet opened!', '✓ शेयर शीट खुल गई!');
      renderApp();
      return;
    } catch {
      // user cancelled
    }
  }
  state.pdfStatusToast = ui(
    'Opening Pure-White A4 PDF sheet so you can save and share the PDF.',
    'नोट्स PDF सेव व शेयर करने के लिए शुद्ध सफेद A4 PDF खुल रहा है।',
  );
  triggerPrintExport();
}

function triggerPrintExport(): void {
  const doPrint = () => {
    state.print.realPhysicalScale = false;
    state.notesFullScreen = false;
    renderApp();
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        triggerNativeOrBrowserPrint(`AbhyasOS_${state.activeSubjectId}_Notes`);
      });
    });
  };

  if (state.tab !== 'notes' || state.notesViewMode !== 'reader') {
    state.tab = 'notes';
    state.notesViewMode = 'reader';
    ensureSubjectLoaded(state.activeSubjectId).then(() => {
      renderApp();
      doPrint();
    }).catch(() => undefined);
  } else {
    doPrint();
  }
}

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

  // Clean Top Bar: Settings ONLY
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
  document.querySelectorAll<HTMLButtonElement>('[data-class-switch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const v = btn.dataset.classSwitch || '';
      if (v) applyClassSwitch(v);
    });
  });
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
    if (!state.activeTest && !state.qrSprint && examLockCurrentlyEntered) {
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
          examLockCurrentlyEntered = true;
        } else if (state.examEnvStatus.screenPinned) {
          bridge.exitExamLockMode?.();
          examLockCurrentlyEntered = false;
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
          examLockCurrentlyEntered = true;
        } else if (state.examEnvStatus.fullscreenActive) {
          bridge.exitExamLockMode?.();
          examLockCurrentlyEntered = false;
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
  document.getElementById('btnRetryTestHistoryModalsModule')?.addEventListener('click', retryTestHistoryModalsModule);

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

  // Dedicated Student Profile Modal events
  const closeStudentProfile = () => {
    state.profileModalOpen = false;
    renderApp();
  };
  document.getElementById('btnCloseStudentProfile')?.addEventListener('click', closeStudentProfile);
  document.getElementById('studentProfileBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeStudentProfile();
  });
  document.getElementById('btnCloseStudentProfileModalsLoading')?.addEventListener('click', closeStudentProfileModalsLoading);
  document.getElementById('btnRetryStudentProfileModalsModule')?.addEventListener('click', retryStudentProfileModalsModule);
  bindBackdropClose('studentProfileModalsLoadingBackdrop', closeStudentProfileModalsLoading);
  document.getElementById('btnProfileSwitchStudentView')?.addEventListener('click', () => {
    state.forceStudentProfileView = true;
    renderApp();
  });
  document.getElementById('btnProfileSwitchAdminView')?.addEventListener('click', () => {
    state.forceStudentProfileView = false;
    renderApp();
  });
  document.getElementById('btnProfileOpenAdminWorkspace')?.addEventListener('click', () => {
    openModal('admin');
  });
  document.querySelectorAll<HTMLButtonElement>('[data-pending-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.profileModalOpen = false;
      openModal('account');
    });
  });
  // Phone OTP verification (WhatsApp primary, SMS/email fallback).
  const otpStatusEl = () => document.getElementById('otpVerifyStatus');
  const otpPhoneValue = () =>
    (document.getElementById('inpOtpPhone') as HTMLInputElement | null)?.value || '';
  document.getElementById('btnSendWhatsappOtp')?.addEventListener('click', async () => {
    const st = otpStatusEl();
    if (!st) return;
    const svc = await import('./services/otpVerificationService');
    const res = await svc.issueWhatsAppQuickVerifyToken(otpPhoneValue());
    if (!res.ok) {
      st.textContent = res.reason;
      return;
    }
    // 60-second resend timer on the send button itself.
    const waSendBtn = document.getElementById('btnSendWhatsappOtp') as HTMLButtonElement | null;
    if (waSendBtn) {
      let remaining = 60;
      const originalLabel = waSendBtn.textContent;
      waSendBtn.disabled = true;
      waSendBtn.textContent = `⏳ Resend in ${remaining}s`;
      const waTimer = window.setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
          window.clearInterval(waTimer);
          waSendBtn.disabled = false;
          waSendBtn.textContent = originalLabel;
        } else {
          waSendBtn.textContent = `⏳ Resend in ${remaining}s`;
        }
      }, 1000);
    }
    // Remote gateway first (webhook holds the Meta token server-side).
    const authSvc = await import('./services/authConfigService');
    const authSettingsNow = state.fb.authSettings ?? (await authSvc.loadAuthSettings());
    if (authSettingsNow.whatsappOtpEnabled) {
      if (authSettingsNow.whatsappProvider === 'webhook') {
        const gatewaySent = await authSvc.deliverWhatsAppOtpViaGateway(
          authSettingsNow,
          otpPhoneValue(),
          res.token
        );
        if (gatewaySent.ok) {
          st.textContent = `💬 WhatsApp OTP bhej diya gaya — token ${res.token} enter karein (10 min valid).`;
          return;
        }
      } else {
        const { sendWhatsAppOtpViaWorker } = await import('./services/otpService');
        const workerSent = await sendWhatsAppOtpViaWorker(otpPhoneValue(), res.token, {
          phoneNumberId: authSettingsNow.whatsappPhoneNumberId,
          templateName: authSettingsNow.whatsappTemplateName,
        });
        if (workerSent.ok) {
          st.textContent = `💬 WhatsApp OTP Worker se bhej diya gaya — token ${res.token} enter karein (10 min valid).`;
          return;
        }
      }
    }
    // Fallback: zero-cost wa.me deep-link when Worker/gateway is unconfigured or unreachable.
    // Note: localStorage OTP verified flags never gate anything sensitive.
    window.open(res.deepLink, '_blank');
    st.textContent = `💬 WhatsApp Quick-Verify khul gaya — token bhej kar wapas aake token ${res.token} enter karein (10 min valid).`;
  });
  document.getElementById('btnSendSmsOtp')?.addEventListener('click', async () => {
    const st = otpStatusEl();
    if (!st) return;
    const { issueSmsEmailOtp } = await import('./services/otpVerificationService');
    const res = await issueSmsEmailOtp(otpPhoneValue());
    if (!res.ok) {
      st.textContent = res.reason;
      return;
    }
    if (res.smsLink) window.location.href = res.smsLink;
    st.textContent = '📩 SMS/Email OTP तैयार है (10 मिनट मान्य)। SMS composer open हुआ है।';
  });
  document.getElementById('btnVerifyPhoneOtp')?.addEventListener('click', async () => {
    const st = otpStatusEl();
    if (!st) return;
    const code = (document.getElementById('inpOtpCode') as HTMLInputElement | null)?.value || '';
    const { verifyOtp, describeOtpVerifyFailure } = await import(
      './services/otpVerificationService'
    );
    const vr = await verifyOtp(otpPhoneValue(), code);
    st.textContent = vr.ok
      ? `✓ Phone verified: ${vr.phone}`
      : describeOtpVerifyFailure(vr);
  });
  document.getElementById('btnSendEmailOtp')?.addEventListener('click', async () => {
    const st = otpStatusEl();
    if (!st) return;
    const email =
      (document.getElementById('inpOtpEmail') as HTMLInputElement | null)?.value || '';
    const svc = await import('./services/otpVerificationService');
    const res = await svc.issueEmailOtp(email);
    if (!res.ok) {
      st.textContent = res.reason;
      return;
    }
    window.location.href = svc.buildEmailOtpLink(email, res.code);
    st.textContent = '📧 Email OTP तैयार है (10 मिनट मान्य)। Mail app खुल गया है।';
  });
  document.getElementById('btnVerifyEmailOtp')?.addEventListener('click', async () => {
    const st = otpStatusEl();
    if (!st) return;
    const email =
      (document.getElementById('inpOtpEmail') as HTMLInputElement | null)?.value || '';
    const code = (document.getElementById('inpOtpCode') as HTMLInputElement | null)?.value || '';
    const { verifyEmailOtp, describeOtpVerifyFailure } = await import(
      './services/otpVerificationService'
    );
    const vr = await verifyEmailOtp(email, code);
    if (vr.ok) {
      try {
        localStorage.setItem('abhyasos.emailVerified.v1', '1');
      } catch {
        // storage unavailable
      }
      st.textContent = `✓ Email verified: ${vr.phone}`;
    } else {
      st.textContent = describeOtpVerifyFailure(vr);
    }
  });
  const otpEmailValue = () =>
    (document.getElementById('inpOtpEmail') as HTMLInputElement | null)?.value || '';
  const issueEmailOtpToStatus = async () => {
    const st = otpStatusEl();
    if (!st) return;
    const svc = await import('./services/otpVerificationService');
    const res = await svc.issueEmailOtp(otpEmailValue());
    if (!res.ok) {
      st.textContent = res.reason;
      return;
    }
    window.location.href = svc.buildEmailOtpLink(otpEmailValue(), res.code);
    st.textContent = '📧 Email OTP तैयार है (10 मिनट मान्य)।';
  };
  document.getElementById('btnResendEmailOtp')?.addEventListener('click', () => {
    void issueEmailOtpToStatus();
  });
  document.getElementById('btnForgotPassword')?.addEventListener('click', async () => {
    const st = otpStatusEl();
    if (!st) return;
    const email = otpEmailValue().trim();
    if (!email) {
      st.textContent = 'Pehle email address dalo.';
      return;
    }
    try {
      if (!masterAuth) throw new Error('auth unavailable');
      const { sendPasswordResetEmail } = await import('firebase/auth');
      await sendPasswordResetEmail(masterAuth, email);
      st.textContent = `✓ Password reset email ${email} par bhej diya gaya.`;
    } catch {
      st.textContent = 'Password reset nahi ja paya — email check karke dobara try karo.';
    }
  });
  const runEmailPasswordAuth = async (signUp: boolean) => {
    const st = otpStatusEl();
    if (!st) return;
    const email = otpEmailValue().trim();
    const password =
      (document.getElementById('inpAuthPassword') as HTMLInputElement | null)?.value || '';
    if (!email || password.length < 6) {
      st.textContent = 'Valid email aur kam-se-kam 6 character ka password dalo.';
      return;
    }
    try {
      if (!masterAuth) throw new Error('auth unavailable');
      const fbAuth = await import('firebase/auth');
      const cred = signUp
        ? await fbAuth.createUserWithEmailAndPassword(masterAuth, email, password)
        : await fbAuth.signInWithEmailAndPassword(masterAuth, email, password);
      st.textContent = `✓ ${signUp ? 'Account ban gaya' : 'Signed in'}: ${cred.user.email || email}`;
    } catch {
      st.textContent = signUp
        ? 'Sign-up fail — email/password check karo.'
        : 'Sign-in fail — credentials ya network check karo.';
    }
  };
  document.getElementById('btnEmailPasswordSignIn')?.addEventListener('click', () => {
    void runEmailPasswordAuth(false);
  });
  document.getElementById('btnEmailPasswordSignUp')?.addEventListener('click', () => {
    void runEmailPasswordAuth(true);
  });
  document.getElementById('btnResendVerification')?.addEventListener('click', async () => {
    const st = otpStatusEl();
    if (!st) return;
    try {
      const currentUser = masterAuth?.currentUser;
      if (currentUser) {
        const { sendEmailVerification } = await import('firebase/auth');
        await sendEmailVerification(currentUser);
        st.textContent = `✓ Verification email ${currentUser.email || ''} par dobara bhej diya.`;
        return;
      }
    } catch {
      // fall through to email OTP resend below
    }
    void issueEmailOtpToStatus();
  });
  const profNameInput = document.getElementById('inputProfileStudentName') as HTMLInputElement | null;
  if (profNameInput) {
    profNameInput.addEventListener('input', () => {
      state.profileDraft.studentName = profNameInput.value.slice(0, 48);
    });
  }
  document.querySelectorAll<HTMLButtonElement>('[data-profile-avatar]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.profileDraft.studentAvatar = btn.dataset.profileAvatar || 'scholar';
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-profile-score]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sc = Number(btn.dataset.profileScore || 90);
      if ([75, 85, 90, 95].includes(sc)) {
        state.profileDraft.targetBoardScore = sc;
        renderApp();
      }
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-profile-medium]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.profileDraft.studyMedium = btn.dataset.profileMedium === 'en' ? 'en' : 'hi';
      renderApp();
    });
  });
  const profDistSel = document.getElementById('selectProfileDistrict') as HTMLSelectElement | null;
  if (profDistSel) {
    profDistSel.addEventListener('change', () => {
      state.profileDraft.studentDistrict = profDistSel.value || 'Patna';
    });
  }
  document.querySelectorAll<HTMLButtonElement>('[data-profile-goalcat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const goal = normalizeProfileGoalCategory(btn.dataset.profileGoalcat);
      state.profileDraft.goalCategory = goal;
      state.profileDraft.targetTrackId = pickDefaultTrackForProfile(
        goal,
        normalizeProfileBoard(state.profileDraft.board),
        normalizeProfileClassLevel(state.profileDraft.classLevel),
      );
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-profile-board]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextBoard = normalizeProfileBoard(btn.dataset.profileBoard);
      state.profileDraft.board = nextBoard;
      state.profileDraft.board11 = nextBoard === 'BSEB' ? 'BSEB' : 'CBSE';
      state.profileDraft.enabledSubjects = resolveSubjectsForStream({
        classLevel: state.profileDraft.classLevel,
        board: nextBoard,
        stream: normalizeProfileStream(state.profileDraft.stream),
        activeLanguage: state.profileDraft.activeLanguageSubject,
        customSubjects: state.profileDraft.enabledSubjects,
      });
      if (state.profileDraft.goalCategory === 'board') {
        state.profileDraft.targetTrackId = pickDefaultTrackForProfile(
          'board',
          nextBoard,
          normalizeProfileClassLevel(state.profileDraft.classLevel),
        );
      }
      renderApp();
    });
  });
  document.getElementById('selectProfileTrack')?.addEventListener('change', (ev) => {
    state.profileDraft.targetTrackId = (ev.currentTarget as HTMLSelectElement).value || 'bseb_science';
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-profile-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const lang: ActiveLanguageSubject = btn.dataset.profileLang === 'urdu' ? 'urdu' : 'hindi';
      state.profileDraft.activeLanguageSubject = lang;
      state.profileDraft.enabledSubjects = resolveSubjectsForStream({
        classLevel: state.profileDraft.classLevel,
        board: state.profileDraft.board,
        stream: normalizeProfileStream(state.profileDraft.stream),
        activeLanguage: lang,
        customSubjects: state.profileDraft.enabledSubjects,
      });
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-profile-stream]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const st = normalizeProfileStream(btn.dataset.profileStream);
      state.profileDraft.stream = st;
      state.profileDraft.enabledSubjects = resolveSubjectsForStream({
        classLevel: state.profileDraft.classLevel,
        board: state.profileDraft.board,
        stream: st,
        activeLanguage: state.profileDraft.activeLanguageSubject,
        customSubjects: state.profileDraft.enabledSubjects,
      });
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-profile-class]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextClass = normalizeClassLevel(btn.dataset.profileClass);
      state.profileDraft.classLevel = nextClass;
      // Remap the CURRENT selection to the new class (keeps extra subjects like
      // Social Science/Sanskrit) instead of resetting to the stream list.
      state.profileDraft.enabledSubjects = resolveSubjectsForStream({
        classLevel: nextClass,
        board: state.profileDraft.board,
        stream: 'custom',
        activeLanguage: state.profileDraft.activeLanguageSubject,
        customSubjects: state.profileDraft.enabledSubjects,
      });
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-profile-sub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sid = btn.dataset.profileSub || '';
      if (!sid) return;
      const cur = new Set(state.profileDraft.enabledSubjects);
      if (cur.has(sid)) {
        if (cur.size > 1) cur.delete(sid);
      } else {
        cur.add(sid);
      }
      state.profileDraft.stream = 'custom';
      state.profileDraft.enabledSubjects = Array.from(cur);
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-profile-goal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const g = Number(btn.dataset.profileGoal || 25);
      if ([15, 25, 40, 60].includes(g)) {
        state.profileDraft.dailyTargetGoal = g;
        renderApp();
      }
    });
  });
  document.getElementById('btnProfilePinWidget')?.addEventListener('click', () => {
    triggerPinCountdownWidget('profile');
  });
  document.getElementById('btnProfileOpenSettings')?.addEventListener('click', () => {
    closeAllTopBarSheets();
    state.settingsModalOpen = true;
    renderApp();
  });
  document.getElementById('btnSaveStudentProfile')?.addEventListener('click', () => {
    const d = state.profileDraft;
    const cleanName = d.studentName.trim().slice(0, 48) || 'Student';
    const cleanDist = (d.studentDistrict || 'Patna').trim();
    const langSub: ActiveLanguageSubject = d.activeLanguageSubject === 'urdu' ? 'urdu' : 'hindi';
    const normCls = normalizeClassLevel(d.classLevel);
    const normBrd = normalizeProfileBoard(d.board);
    const normGoal = normalizeProfileGoalCategory(d.goalCategory);
    const normStream = normalizeProfileStream(d.stream);
    state.settings.classLevel = normCls;
    state.settings.board = normBrd;
    state.settings.board11 = normBrd === 'BSEB' ? 'BSEB' : 'CBSE';
    state.settings.board12 = normBrd === 'CBSE' ? 'CBSE' : 'BSEB';
    state.settings.goalCategory = normGoal;
    state.settings.stream = normStream;
    state.settings.targetTrackId = d.targetTrackId || state.activeTrackId;
    state.activeTrackId = saveSelectedTrackId(state.settings.targetTrackId);
    const enabled = sanitizeEnabledSubjects(d.enabledSubjects, langSub, state.settings.classLevel, state.settings.board11);
    state.settings.studentName = cleanName;
    state.settings.studentAvatar = d.studentAvatar || 'scholar';
    state.settings.targetBoardScore = d.targetBoardScore || 90;
    state.settings.studyMedium = d.studyMedium;
    state.settings.activeLanguageSubject = langSub;
    state.settings.enabledSubjects = enabled;
    state.settings.dailyTargetGoal = d.dailyTargetGoal || 25;
    state.targetDailyGoal = state.settings.dailyTargetGoal;
    const snappedQ = ([15, 25, 40, 60].includes(state.settings.dailyTargetGoal) ? state.settings.dailyTargetGoal : 25) as 15 | 25 | 40 | 60;
    state.targetPlan = {
      ...state.targetPlan,
      questionsGoal: snappedQ,
      pacePreset: snappedQ >= 40 ? 'topper' : snappedQ <= 15 ? 'sprint' : 'standard',
    };
    saveDailyTargetPlan(state.targetPlan);
    if (!isSubjectEnabled(state.activeSubjectId)) {
      const firstVisible = getVisibleSubjects()[0]?.id;
      state.activeSubjectId = firstVisible || enabled[0] || 'biology';
      state.qrSubjectId = state.activeSubjectId;
      state.boardSubId = state.activeSubjectId;
      state.builderSubjectId = state.activeSubjectId;
      state.pyqSubjectId = state.activeSubjectId;
      state.testHubSubjectId = state.activeSubjectId;
    }
    saveSettings(state.settings);
    saveStudentIdentity(cleanName, cleanDist);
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
      // ignore storage error
    }
    const bridge = getNativeBridge();
    try {
      bridge?.setStudentName?.(cleanName);
      bridge?.setTargetBoardScore?.(state.settings.targetBoardScore);
      bridge?.applyOnboardingWizardJson?.(
        JSON.stringify({
          studentName: cleanName,
          studentDistrict: cleanDist,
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
    if (isNoticeAutofetchActive()) {
      void loadOfficialNotices(false);
    } else {
      state.notices = [];
      noticeSyncManager.stopBackgroundPolling();
    }
    state.profileModalOpen = false;
    triggerCompletionPop(ui(`✓ Profile saved (Class ${normCls} · ${normBrd})!`, `✓ प्रोफ़ाइल सहेजी गई (कक्षा ${normCls} · ${normBrd})!`));
    renderApp();
  });

  document.getElementById('btnOpenSettings')?.addEventListener('click', () => {
    state.settingsModalOpen = true;
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-quick-cycle-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      cycleStudyReadingTheme();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-quick-open-settings]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openExclusiveOverlay(() => {
        state.settingsModalOpen = true;
      });
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-quick-open-notices]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openExclusiveOverlay(() => {
        state.noticesDrawerOpen = true;
      });
      void loadOfficialNotices(false);
    });
  });

  // Share APK Modal Events
  const closeShareApk = () => {
    state.shareApkModalOpen = false;
    renderApp();
  };
  document.getElementById('btnCloseShareApkModal')?.addEventListener('click', closeShareApk);
  bindBackdropClose('shareApkModalBackdrop', closeShareApk);
  document.getElementById('btnSettingsShareApk')?.addEventListener('click', () => {
    openExclusiveOverlay(() => {
      state.shareApkStatusText = '';
      state.shareApkModalOpen = true;
    });
  });
  document.getElementById('btnWebNativeShareApk')?.addEventListener('click', async () => {
    const shareUrl = state.latestRelease?.apkDownloadUrl || GITHUB_RELEASES_WEB_URL;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'AbhyasOS — Class 12 Offline APK',
          text: 'Download AbhyasOS (Science & Entrance OS — NCERT Notes, PYQs, Expected Questions & CBT Tests APK):',
          url: shareUrl,
        });
        state.shareApkStatusText = ui('Share sheet opened!', 'शेयर शीट खुल गई!');
      } catch {
        // user cancelled share
      }
    } else if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(shareUrl);
      state.shareApkStatusText = ui('APK release link copied to clipboard!', 'APK लिंक क्लिपबोर्ड पर कॉपी हो गया!');
    }
    renderApp();
  });
  document.getElementById('btnWebCopyApkLink')?.addEventListener('click', async () => {
    const shareUrl = state.latestRelease?.apkDownloadUrl || GITHUB_RELEASES_WEB_URL;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        state.shareApkStatusText = ui('Official APK link copied!', 'आधिकारिक APK लिंक कॉपी हो गया!');
      } else {
        state.shareApkStatusText = shareUrl;
      }
    } catch {
      state.shareApkStatusText = shareUrl;
    }
    renderApp();
  });

  // Settings Modal Events (Theme Selector, Study Prefs, Manual GitHub Release Check)
  const closeSettings = () => {
    state.settingsModalOpen = false;
    renderApp();
  };
  document.getElementById('btnCloseSettingsModal')?.addEventListener('click', closeSettings);
  document.querySelectorAll<HTMLElement>('.settings-modal .settings-card').forEach((card) => {
    const head = card.querySelector('.settings-card-head');
    if (!head || head.querySelector('.settings-collapse-btn')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'settings-collapse-btn';
    btn.textContent = '▾';
    btn.setAttribute('aria-expanded', 'true');
    btn.setAttribute('aria-label', ui('Collapse section', 'सेक्शन समेटें'));
    btn.addEventListener('click', () => {
      const collapsed = card.classList.toggle('settings-collapsed');
      btn.textContent = collapsed ? '▸' : '▾';
      btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      btn.setAttribute('aria-label', collapsed ? ui('Expand section', 'सेक्शन खोलें') : ui('Collapse section', 'सेक्शन समेटें'));
    });
    head.appendChild(btn);
  });
  document.getElementById('settingsModalBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeSettings();
  });
  document.getElementById('btnCloseSettingsModalsLoading')?.addEventListener('click', closeSettingsModalsLoading);
  document.getElementById('btnRetrySettingsModalsModule')?.addEventListener('click', retrySettingsModalsModule);
  document.getElementById('btnRetryFormulaAndFlashcardModalsModule')?.addEventListener('click', retryFormulaAndFlashcardModalsModule);
  document.getElementById('btnRetryChapterQuizModule')?.addEventListener('click', retryChapterQuizModule);
  bindBackdropClose('settingsModalsLoadingBackdrop', closeSettingsModalsLoading);
  document.querySelectorAll<HTMLButtonElement>('[data-toggle-settings-dd]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.toggleSettingsDd as 'theme' | 'medium' | 'subjects' | 'evaluator' | 'target' | 'track';
      state.settingsDropdownOpen = state.settingsDropdownOpen === target ? null : target;
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-def-evaluator]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.settings.subjectiveEvaluator = 'rubric';
      state.settingsDropdownOpen = null;
      saveSettings(state.settings);
      state.settingsToastText = ui('2M/5M Evaluator set to NCERT Rubric (0 MB).', '2M/5M मूल्यांकन: NCERT रुब्रिक (0 MB) सक्रिय।');
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-theme-pill]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextMode = normalizeThemeMode(btn.dataset.themePill);
      state.settings.themeMode = nextMode;
      saveSettings(state.settings);
      applyDocumentTheme(nextMode, state.settings.accentColor, state.settings.uiScale, true);
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-accent-pick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.settings.accentColor = btn.dataset.accentPick || '';
      saveSettings(state.settings);
      applyDocumentTheme(state.settings.themeMode, state.settings.accentColor, state.settings.uiScale);
      renderApp();
    });
  });
  document.getElementById('inputCustomAccent')?.addEventListener('input', (e) => {
    const val = (e.currentTarget as HTMLInputElement).value;
    if (/^#[0-9a-fA-F]{6}$/.test(val)) {
      state.settings.accentColor = val;
      saveSettings(state.settings);
      applyDocumentTheme(state.settings.themeMode, val, state.settings.uiScale);
    }
  });
  document.getElementById('inputCustomAccent')?.addEventListener('change', () => {
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-ui-scale]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextScale = Number(btn.dataset.uiScale || 1);
      state.settings.uiScale = [0.9, 1, 1.12, 1.25].includes(nextScale) ? nextScale : 1;
      saveSettings(state.settings);
      applyDocumentTheme(state.settings.themeMode, state.settings.accentColor, state.settings.uiScale);
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-def-medium]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.settings.studyMedium = btn.dataset.defMedium === 'en' ? 'en' : 'hi';
      state.settingsDropdownOpen = null;
      saveSettings(state.settings);
      state.qrMatch = null;
      renderApp();
    });
  });
  document.querySelectorAll<HTMLInputElement>('.settings-sub-check').forEach((cb) => {
    cb.addEventListener('change', async () => {
      const subId = cb.value;
      const current = new Set(state.settings.enabledSubjects);
      if (cb.checked) {
        current.add(subId);
      } else {
        if (current.size <= 1) {
          cb.checked = true;
          state.settingsToastText = ui('Keep at least 1 subject active.', 'कम से कम 1 विषय सक्रिय रखें।');
          renderApp();
          return;
        }
        current.delete(subId);
      }
      state.settings.enabledSubjects = Array.from(current);
      if (current.has('urdu') && !current.has('hindi')) {
        state.settings.activeLanguageSubject = 'urdu';
      } else if (current.has('hindi') && !current.has('urdu')) {
        state.settings.activeLanguageSubject = 'hindi';
      }
      const fallbackSub = state.settings.enabledSubjects[0] || 'biology';
      if (!current.has(state.settings.defaultSubjectId)) state.settings.defaultSubjectId = fallbackSub;
      if (!current.has(state.builderSubjectId)) {
        state.builderSubjectId = fallbackSub;
        state.builderSelectedChapters.clear();
      }
      if (!current.has(state.qrSubjectId)) {
        state.qrSubjectId = fallbackSub;
        state.qrChapterId = 1;
        state.qrSelectedChapters.clear();
        state.qrMatch = null;
      }
      if (!current.has(state.boardSubId)) state.boardSubId = fallbackSub;
      if (!current.has(state.pyqSubjectId)) state.pyqSubjectId = fallbackSub;
      if (!current.has(state.activeSubjectId)) {
        state.activeSubjectId = fallbackSub;
        const loaded = await ensureSubjectLoaded(fallbackSub);
        state.activeChapterId = loaded.chapters[0]?.id || 1;
        state.activeUnitId = loaded.units[0]?.id || '';
      }
      state.practiceSetsCatalogCache = null;
      state.settingsToastText = '';
      saveSettings(state.settings);
      renderApp();
    });
  });
  // Manual & Automatic Crash / Glitch Reporter + Quick Topic Pin + Saved Bookmarks Drawer + Exam Day Checklist
  document.getElementById('btnSettingsOpenGlitchReporter')?.addEventListener('click', () => {
    state.settingsModalOpen = false;
    state.crashModalDraft = buildManualGlitchDraft(`${state.tab}/${state.activeSubjectId || 'home'}`);
    state.crashUserNote = '';
    state.crashSubmitFeedback = '';
    state.crashModalOpen = true;
    renderApp();
  });
  document.getElementById('btnSettingsRequestDeletion')?.addEventListener('click', async () => {
    const profile = state.fb.profile;
    if (!profile || state.fb.deletionRequestBusy) return;
    const confirmed = window.confirm(
      ui(
        'Request permanent deletion of your cloud account & data? Scope: cloud profile, vault sync, test history, chapter progress, bookmarks, focus logs, feature grants, and published topper notes. Local offline notes on this device are not deleted.',
        'क्या आप अपने क्लाउड खाते व डेटा को स्थायी रूप से हटाने का अनुरोध भेजना चाहते हैं? इसमें क्लाउड प्रोफ़ाइल, वॉल्ट, टेस्ट इतिहास, प्रगति, बुकमार्क, फ़ोकस लॉग व टॉपर नोट्स शामिल हैं।',
      ),
    );
    if (!confirmed) return;
    state.fb.deletionRequestBusy = true;
    state.fb.deletionRequestStatus = '';
    renderApp();
    try {
      const req = await submitDataDeletionRequest({
        uid: profile.uid,
        email: profile.email,
        name: profile.name,
      });
      state.fb.ownDeletionRequest = req;
      state.fb.deletionRequestStatus = ui(
        '✓ Deletion request submitted. Admin will process it shortly.',
        '✓ डिलीशन अनुरोध सबमिट हो गया। एडमिन शीघ्र प्रक्रिया करेगा।',
      );
    } catch (err) {
      state.fb.deletionRequestStatus = formatFirestoreErrorForUser(
        err,
        'Could not submit deletion request.',
        state.settings.studyMedium === 'en' ? 'en' : 'hi',
      );
    } finally {
      state.fb.deletionRequestBusy = false;
      renderApp();
    }
  });
  document.getElementById('chkExistingGuardianConsent')?.addEventListener('change', (ev) => {
    state.fb.guardianConsentChecked = Boolean((ev.currentTarget as HTMLInputElement).checked);
    const btn = document.getElementById('btnConfirmExistingGuardianConsent') as HTMLButtonElement | null;
    if (btn) btn.disabled = !state.fb.guardianConsentChecked || state.fb.guardianPromptSaving;
  });
  document.getElementById('btnConfirmExistingGuardianConsent')?.addEventListener('click', async () => {
    const profile = state.fb.profile;
    if (!profile || !state.fb.guardianConsentChecked || state.fb.guardianPromptSaving) return;
    state.fb.guardianPromptSaving = true;
    state.fb.guardianPromptError = '';
    renderApp();
    try {
      await recordGuardianConsentOnProfile(profile.uid);
      profile.guardianConsentAt = new Date().toISOString();
      profile.consentMethod = 'self_attestation_v1';
    } catch (err) {
      state.fb.guardianPromptError = formatFirestoreErrorForUser(
        err,
        'Could not save consent — please retry.',
        state.settings.studyMedium === 'en' ? 'en' : 'hi',
      );
    } finally {
      state.fb.guardianPromptSaving = false;
      renderApp();
    }
  });
  document.getElementById('btnCrashBannerOpenModal')?.addEventListener('click', () => {
    state.crashModalDraft = state.crashBannerDraft || buildManualGlitchDraft(`${state.tab}/${state.activeSubjectId || 'home'}`);
    state.crashUserNote = '';
    state.crashSubmitFeedback = '';
    state.crashModalOpen = true;
    renderApp();
  });
  document.getElementById('btnCrashBannerDismiss')?.addEventListener('click', () => {
    if (state.crashBannerDraft?.source === 'android_native') {
      clearPendingNativeCrashOnDevice();
    }
    state.crashBannerDraft = null;
    renderApp();
  });
  const closeCrashModal = () => {
    state.crashModalOpen = false;
    state.crashSubmitFeedback = '';
    renderApp();
  };
  document.getElementById('btnCloseCrashModal')?.addEventListener('click', closeCrashModal);
  document.getElementById('btnCloseCrashModalSecondary')?.addEventListener('click', closeCrashModal);
  document.getElementById('crashModalBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeCrashModal();
  });
  const txtCrashNote = document.getElementById('txtCrashUserNote') as HTMLTextAreaElement | null;
  txtCrashNote?.addEventListener('input', () => {
    state.crashUserNote = txtCrashNote.value.slice(0, 600);
  });
  document.getElementById('btnSubmitCrashReport')?.addEventListener('click', async () => {
    if (state.crashSubmitting) return;
    const draft = state.crashModalDraft || buildManualGlitchDraft(`${state.tab}/${state.activeSubjectId || 'home'}`);
    state.crashSubmitting = true;
    state.crashSubmitFeedback = '';
    renderApp();
    try {
      const res = await submitCrashReportToMasterVault({
        draft,
        userNote: state.crashUserNote,
        profile: state.fb.profile,
      });
      state.crashSubmitFeedback = res.message;
      if (res.ok && !res.savedLocally) {
        state.crashBannerDraft = null;
        triggerCompletionPop(ui('✓ Crash log sent to Admin!', '✓ क्रैश लॉग एडमिन को भेज दिया गया!'));
        window.setTimeout(() => {
          state.crashModalOpen = false;
          renderApp();
        }, 1200);
      } else if (res.ok && res.savedLocally) {
        state.crashBannerDraft = null;
      }
    } finally {
      state.crashSubmitting = false;
      renderApp();
    }
  });

  // Quick Topic Bookmark / Pin toggle
  document.getElementById('btnPinActiveTopic')?.addEventListener('click', () => {
    const btn = document.getElementById('btnPinActiveTopic') as HTMLButtonElement | null;
    if (!btn) return;
    const subId = btn.dataset.pinSub || state.activeSubjectId;
    const chId = Number(btn.dataset.pinCh || state.activeChapterId);
    const topicIdx = Number(btn.dataset.pinTopicIdx || state.notesActiveTopicIdx || 0);
    const topicTitle = (btn.dataset.pinTopicTitle || `Topic ${topicIdx + 1}`).trim();
    const key = `${subId}:${chId}:${topicIdx}`;
    const existingIdx = state.pinnedTopics.findIndex((pt) => pt.key === key);
    if (existingIdx >= 0) {
      state.pinnedTopics.splice(existingIdx, 1);
      triggerCompletionPop(ui('Unpinned topic', 'टॉपिक अनपिन किया गया'));
    } else {
      const subObj = state.subjectCache.get(subId);
      const chObj = subObj?.chapters.find((c) => c.id === chId);
      state.pinnedTopics.unshift({
        key,
        subjectId: subId,
        subjectName: subObj ? (useEnglishFor(subId) ? subObj.nameEnglish : subObj.nameHindi) : subId,
        chapterId: chId,
        chapterTitle: chObj ? (useEnglishFor(subId) ? chObj.titleEnglish || chObj.titleHindi : chObj.titleHindi) : `Ch ${chId}`,
        topicIdx,
        topicTitle: topicTitle.slice(0, 120),
        savedAt: Date.now(),
      });
      state.pinnedTopics = state.pinnedTopics.slice(0, 60);
      triggerCompletionPop(ui('📌 Topic pinned for quick revision!', '📌 टॉपिक त्वरित रिवीज़न के लिए पिन हो गया!'));
    }
    try {
      localStorage.setItem('bseb_saarthi_pinned_topics_v1', JSON.stringify(state.pinnedTopics));
    } catch {
      // ignore
    }
    queueFirebaseVaultSync();
    renderApp();
  });

  // Saved Bookmarks & Pinned Topics Drawer
  document.getElementById('btnOpenBookmarksDrawer')?.addEventListener('click', () => {
    openExclusiveOverlay(() => {
      state.bookmarksDrawerOpen = true;
    });
  });
  const closeBookmarksDrawer = () => {
    state.bookmarksDrawerOpen = false;
    renderApp();
  };
  document.getElementById('btnCloseBookmarksDrawer')?.addEventListener('click', closeBookmarksDrawer);
  bindBackdropClose('bookmarksDrawerBackdrop', closeBookmarksDrawer);
  document.querySelectorAll<HTMLButtonElement>('[data-jump-pinned-sub]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const subId = btn.dataset.jumpPinnedSub || 'biology';
      const chId = Number(btn.dataset.jumpPinnedCh || 1);
      const tIdx = Number(btn.dataset.jumpPinnedIdx || 0);
      state.bookmarksDrawerOpen = false;
      state.navDrawerOpen = false;
      state.tab = 'notes';
      state.notesTopMode = 'notes';
      state.activeSubjectId = subId;
      state.activeScope = 'single';
      state.activeChapterId = chId;
      state.activeSelectedChapterIds = new Set([chId]);
      state.notesTopicMode = true;
      state.notesActiveTopicIdx = Math.max(0, tIdx);
      const loaded = await ensureSubjectLoaded(subId);
      const foundCh = loaded.chapters.find((c) => c.id === chId);
      if (foundCh) state.activeUnitId = foundCh.unitId;
      state.notesViewMode = 'reader';
      renderApp();
      document.getElementById('mainViewport')?.scrollTo(0, 0);
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-remove-pinned-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.removePinnedKey || '';
      state.pinnedTopics = state.pinnedTopics.filter((pt) => pt.key !== key);
      try {
        localStorage.setItem('bseb_saarthi_pinned_topics_v1', JSON.stringify(state.pinnedTopics));
      } catch {
        // ignore
      }
      renderApp();
    });
  });

  // Exam Day Readiness Checklist
  document.querySelectorAll<HTMLButtonElement>('[data-exam-check-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.examCheckId || '';
      if (!id) return;
      state.examDayChecklist[id] = !state.examDayChecklist[id];
      try {
        localStorage.setItem('bseb_saarthi_exam_day_checklist_v1', JSON.stringify(state.examDayChecklist));
      } catch {
        // ignore
      }
      renderApp();
    });
  });
  document.getElementById('btnResetExamDayChecklist')?.addEventListener('click', () => {
    state.examDayChecklist = {};
    try {
      localStorage.setItem('bseb_saarthi_exam_day_checklist_v1', '{}');
    } catch {
      // ignore
    }
    renderApp();
  });

  document.getElementById('btnOpenNoticeDrawer')?.addEventListener('click', () => {
    openExclusiveOverlay(() => {
      state.noticesDrawerOpen = true;
    });
    void loadOfficialNotices(true);
  });

  document.getElementById('btnCloseNoticeDrawer')?.addEventListener('click', () => {
    state.noticesDrawerOpen = false;
    renderApp();
  });

  bindBackdropClose('noticeDrawerBackdrop', () => {
    state.noticesDrawerOpen = false;
    renderApp();
  });

  document.getElementById('btnRefreshNotices')?.addEventListener('click', () => {
    void loadOfficialNotices(true);
  });

  document.getElementById('btnMarkAllNoticesRead')?.addEventListener('click', () => {
    const allIds = Array.from(new Set([...state.noticesSeenIds, ...state.notices.map((n) => n.id)]));
    state.noticesSeenIds = allIds;
    saveSeenNoticeIds(allIds);
    renderApp();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-notice-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.noticeCat as NoticeCategoryFilter | undefined;
      if (cat) {
        state.noticesCategoryFilter = cat;
        renderApp();
      }
    });
  });

  document.querySelectorAll<HTMLElement>('[data-notice-read]').forEach((card) => {
    card.addEventListener('click', () => {
      const id = card.dataset.noticeRead;
      if (id && !state.noticesSeenIds.includes(id)) {
        state.noticesSeenIds = [...state.noticesSeenIds, id];
        saveSeenNoticeIds(state.noticesSeenIds);
        renderApp();
      }
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-cd-year]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const yr = Number(btn.dataset.cdYear || 0);
      if (yr >= 2026 && yr <= 2100 && yr !== state.countdownExamYear) {
        state.countdownExamYear = yr;
        renderApp();
      }
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-cd-sub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sid = btn.dataset.cdSub;
      if (sid) {
        state.countdownSubjectId = sid;
        renderApp();
      }
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-notes-top-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = btn.dataset.notesTopMode === 'ebooks' ? 'ebooks' : 'notes';
      state.notesTopMode = m;
      state.ebookSelectedSubjectId = null;
      renderApp();
      if (m === 'ebooks' && !ebooksCatalogLoaded) {
        void loadOfficialEbooksCatalog().then(() => {
          if (state.tab === 'notes' && state.notesTopMode === 'ebooks') renderApp();
        });
      }
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-ebook-pick-subject]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sid = btn.dataset.ebookPickSubject;
      if (sid) {
        state.ebookSelectedSubjectId = sid;
        renderApp();
        if (!ebooksCatalogLoaded) {
          void loadOfficialEbooksCatalog().then(() => {
            if (state.tab === 'notes' && state.notesTopMode === 'ebooks') renderApp();
          });
        }
      }
    });
  });

  document.getElementById('btnEbookSubpageBack')?.addEventListener('click', () => {
    state.ebookSelectedSubjectId = null;
    renderApp();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-ebook-dl]').forEach((btn) => {
    btn.addEventListener('click', (ev) => {
      ev.preventDefault();
      if (!isFeatureActive('ebook_download')) return;
      const ebookId = btn.dataset.ebookDl || '';
      const url = btn.dataset.ebookUrl || '';
      const title = btn.dataset.ebookTitle || ebookId;
      if (!ebookId || !url) return;
      const bridge = getNativeBridge();
      if (bridge && typeof bridge.downloadOfficialEbook === 'function') {
        if (bridge.isEbookDownloaded?.(ebookId)) {
          state.downloadingEbookIds.delete(ebookId);
          state.downloadedEbookIds[ebookId] = true;
          saveDownloadedEbooks(state.downloadedEbookIds);
          renderApp();
          return;
        }
        state.downloadingEbookIds.add(ebookId);
        renderApp();
        try {
          bridge.downloadOfficialEbook(ebookId, url, title);
        } catch {
          state.downloadingEbookIds.delete(ebookId);
          renderApp();
        }
        return;
      }
      // Web browser: mark saved and open strictly inside the In-App PDF Reader (NO window.open / external redirect)
      state.downloadedEbookIds[ebookId] = true;
      saveDownloadedEbooks(state.downloadedEbookIds);
      void openInAppPdfViewer(ebookId, title, url);
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-ebook-view]').forEach((btn) => {
    btn.addEventListener('click', (ev) => {
      ev.preventDefault();
      const ebookId = btn.dataset.ebookView || '';
      const url = btn.dataset.ebookUrl || '';
      const title =
        btn.dataset.ebookTitle ||
        btn.closest('.ebook-chapter-row, .ebook-row')?.querySelector('.ebook-chapter-name, .ebook-title')?.textContent?.trim() ||
        ebookId;
      void openInAppPdfViewer(ebookId, title, url);
    });
  });

  // In-App NCERT PDF Reader Modal controls (shared with Portal)
  bindInAppPdfModalEventsShared(webPdfViewerAdapter);

  // Uninstall Prevention (native Device Admin; PIN hash encrypted on-device).
  const uninstallBridge = () => getNativeBridge();
  if (state.uninstallProtectionActive === null) {
    try {
      const activeNow = uninstallBridge()?.isUninstallProtectionActive?.();
      if (typeof activeNow === 'boolean') {
        state.uninstallProtectionActive = activeNow;
        renderApp();
      }
    } catch {
      // browser preview — badge stays at Checking/Unprotected
    }
  }
  document.getElementById('btnOpenPhoneFocusPanelMain')?.addEventListener('click', () => {
    const bridge = getNativeBridge() as unknown as { openPhoneFocusSettings?: () => void } | null;
    try {
      bridge?.openPhoneFocusSettings?.();
    } catch {
      // browser preview — no native bridge
    }
  });
  document.getElementById('btnEnableUninstallProtection')?.addEventListener('click', async () => {
    const st = document.getElementById('uninstallStatus');
    const pin =
      (document.getElementById('inpUninstallPin') as HTMLInputElement | null)?.value || '';
    if (!/^\d{4,}$/.test(pin)) {
      if (st) st.textContent = 'Kam se kam 4 digit ka Admin/Parent PIN dalo.';
      return;
    }
    const bridge = uninstallBridge();
    if (!bridge?.enableUninstallProtection) {
      if (st) st.textContent = 'Native bridge unavailable (browser preview) — Android app me chalega.';
      return;
    }
    const { hashAdminPin } = await import('./services/uninstallProtectionService');
    const hash = await hashAdminPin(pin);
    bridge.enableUninstallProtection(hash, state.fb.profile?.uid || '');
    if (st) {
      st.textContent = 'Android Device Admin consent screen khul raha hai — Allow karo to protection ON hoga.';
    }
    window.setTimeout(() => {
      try {
        state.uninstallProtectionActive =
          bridge.isUninstallProtectionActive?.() ?? state.uninstallProtectionActive;
      } catch {
        // ignore
      }
      renderApp();
    }, 2500);
  });
  document.getElementById('btnOpenUninstallApproval')?.addEventListener('click', () => {
    state.uninstallDialogOpen = true;
    renderApp();
  });
  document.getElementById('btnSubmitUninstallRequestCloud')?.addEventListener('click', async () => {
    const st = document.getElementById('uninstallStatus');
    const uid = state.fb.profile?.uid || '';
    if (!uid) {
      if (st) st.textContent = 'Pehle sign-in karo (Google) — request tumhare UID se jayegi.';
      return;
    }
    const svc = await import('./services/uninstallCloudService');
    try {
      await svc.submitUninstallRequest(uid, {
        studentName: state.settings.studentName,
        email: state.fb.profile?.email || '',
        examTrack: state.activeTrackId || '',
        progressPercent: getOverallChapterCompletionProgress().pct,
        targetDate: '',
        reason:
          (document.getElementById('inpUninstallRequestReason') as HTMLInputElement | null)
            ?.value || '',
      });
      if (st) {
        st.textContent =
          '✓ Request admin queue me bhej di gayi. Admin approve karega to popup + unlock hoga.';
      }
    } catch {
      if (st) st.textContent = 'Request nahi ja payi (network/sign-in check karo).';
    }
  });
  document.getElementById('btnCloseUninstallApproval')?.addEventListener('click', () => {
    state.uninstallDialogOpen = false;
    renderApp();
  });
  document.getElementById('uninstallApprovalBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      state.uninstallDialogOpen = false;
      renderApp();
    }
  });
  document.getElementById('btnSubmitUninstallApproval')?.addEventListener('click', () => {
    const code =
      (document.getElementById('inpUninstallApprovalCode') as HTMLInputElement | null)?.value ||
      '';
    const st = document.getElementById('uninstallDialogStatus');
    let ok = false;
    try {
      ok = uninstallBridge()?.requestAdminUninstallApproval?.(code) ?? false;
    } catch {
      ok = false;
    }
    if (ok) {
      state.uninstallProtectionActive = false;
      state.uninstallDialogOpen = false;
      state.uninstallStatus = '✓ Protection removed — ab app uninstall ho sakta hai.';
      renderApp();
    } else if (st) {
      st.textContent = '✖ Galat PIN/approval code. Dobara try karo.';
    }
  });
  document.getElementById('btnSettingsPinWidget')?.addEventListener('click', () => {
    triggerPinCountdownWidget('settings');
  });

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
        stopTopicRecallTimer();
        if (qrDiagWrongResetTimer !== null) {
          window.clearTimeout(qrDiagWrongResetTimer);
          qrDiagWrongResetTimer = null;
        }
        if (qrMatchWrongResetTimer !== null) {
          window.clearTimeout(qrMatchWrongResetTimer);
          qrMatchWrongResetTimer = null;
        }
      }
      if (target !== 'notes') {
        state.notesFullScreen = false;
      }
      const tabChanged = state.tab !== target;
      state.tab = target;
      state.sheetPicker = null;
      // Guest preview: every tab hop gets a history entry so Back stays in-app.
      if (tabChanged && state.guestPreview && !state.fb.profile) pushGuestTabHistory(target);
      try {
        if (target === 'notes') {
          warmTopicTaxonomyIfNeeded();
          if (state.notesTopMode === 'ebooks' && !ebooksCatalogLoaded) {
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

  // Progressive A4 Notes Hierarchy Navigation (Subjects -> Units Accordion -> Reader + Full-Screen)
  document.querySelectorAll<HTMLButtonElement>('[data-notes-pick-subject]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const subId = btn.dataset.notesPickSubject || 'biology';
      state.activeSubjectId = subId;
      state.activeSelectedTopicIds.clear();
      state.activeSelectedSubTopicIds.clear();
      state.notesViewMode = 'units';
      state.notesExpandedUnits.clear();
      state.notesFullScreen = false;
      renderApp();
      document.getElementById('mainViewport')?.scrollTo(0, 0);
    });
  });
  document.getElementById('btnNotesBackToSubjects')?.addEventListener('click', () => {
    state.notesViewMode = 'subjects';
    state.notesFullScreen = false;
    renderApp();
  });
  document.getElementById('btnNotesBackToUnits')?.addEventListener('click', () => {
    stopTopicRecallTimer();
    state.topicRecallGate = null;
    state.notesViewMode = 'units';
    state.notesFullScreen = false;
    state.inlinePrintBarOpen = false;
    state.chapterSearchOpen = false;
    state.notesToolsDrawerOpen = false;
    renderApp();
  });
  document.getElementById('btnToggleTopicReaderMode')?.addEventListener('click', () => {
    state.notesTopicMode = !state.notesTopicMode;
    renderApp();
    document.getElementById('mainViewport')?.scrollTo(0, 0);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-select-topic-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.notesActiveTopicIdx = Math.max(0, Number(btn.dataset.selectTopicIdx || 0));
      renderApp();
      document.getElementById('mainViewport')?.scrollTo(0, 0);
    });
  });
  document.getElementById('btnPrevTopicStep')?.addEventListener('click', () => {
    state.notesActiveTopicIdx = Math.max(0, state.notesActiveTopicIdx - 1);
    renderApp();
    document.getElementById('mainViewport')?.scrollTo(0, 0);
  });
  document.getElementById('btnNextTopicRecallGate')?.addEventListener('click', () => {
    const sub = state.subjectCache.get(state.activeSubjectId);
    if (!sub) return;
    const scopeChapters = getSelectedChapters(sub);
    const ch = scopeChapters.find((c) => c.id === state.activeChapterId) || scopeChapters[0] || sub.chapters[0];
    if (!ch) return;
    const isUrdu = isUrduSubjectId(sub.id);
    const useEn = useEnglishFor(sub.id);
    const topics = extractChapterTopics(ch, isUrdu, useEn).map((t, i) => ({ ...t, index: i, chapterId: ch.id }));
    const idx = Math.max(0, Math.min(state.notesActiveTopicIdx, topics.length - 1));
    const activeTopic = topics[idx];
    if (!activeTopic) return;
    const passedKey = `${sub.id}:${ch.id}:${idx}`;
    if (state.notesPassedTopicKeys.has(passedKey)) {
      if (idx < topics.length - 1) {
        state.notesActiveTopicIdx = idx + 1;
        renderApp();
        document.getElementById('mainViewport')?.scrollTo(0, 0);
      } else {
        setChapterCompleted(sub.id, ch.id, true);
        renderApp();
      }
      return;
    }
    openTopicRecallGate(sub, ch, activeTopic, topics.length);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-recall-opt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const gate = state.topicRecallGate;
      if (!gate || gate.selectedOpt !== null || gate.timedOut) return;
      stopTopicRecallTimer();
      const chosen = Number(btn.dataset.recallOpt || 0);
      gate.selectedOpt = chosen;
      const cur = gate.questions[gate.currentIndex];
      const ok = Boolean(cur && chosen === cur.mcq.correctIndex);
      if (ok) gate.correctCount += 1;
      else gate.missedCount += 1;
      if (cur) {
        logTopicRecallOutcome(gate.subjectId, gate.chapterId, gate.topicTitle, cur.mcq, ok);
      }
      renderApp();
    });
  });
  document.getElementById('btnRecallNextStep')?.addEventListener('click', () => {
    const gate = state.topicRecallGate;
    if (!gate) return;
    if (gate.currentIndex < gate.questions.length - 1) {
      gate.currentIndex += 1;
      gate.selectedOpt = null;
      gate.timedOut = false;
      gate.remainingSec = gate.questions[gate.currentIndex].timeLimitSec;
      renderApp();
      startTopicRecallCountdown();
    } else {
      completeTopicRecallAndAdvance();
    }
  });
  document.getElementById('btnRecallSkipToTopic')?.addEventListener('click', () => {
    completeTopicRecallAndAdvance();
  });
  document.getElementById('btnRecallCloseOnly')?.addEventListener('click', () => {
    stopTopicRecallTimer();
    state.topicRecallGate = null;
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-toggle-notes-unit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const uid = btn.dataset.toggleNotesUnit || '';
      if (state.notesExpandedUnits.has(uid)) state.notesExpandedUnits.delete(uid);
      else state.notesExpandedUnits.add(uid);
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-switch-reader-chapter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextChId = Number(btn.dataset.switchReaderChapter || 1);
      const nextUnitId = btn.dataset.switchReaderUnit || state.activeUnitId;
      stopTopicRecallTimer();
      state.topicRecallGate = null;
      state.activeChapterId = nextChId;
      state.activeUnitId = nextUnitId;
      state.notesActiveTopicIdx = 0;
      state.notesTopicMode = true;
      renderApp();
      document.getElementById('mainViewport')?.scrollTo(0, 0);
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-open-notes-unit]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const uid = btn.dataset.openNotesUnit || '';
      const loaded = await ensureSubjectLoaded(state.activeSubjectId);
      const unitObj = loaded.units.find((u) => u.id === uid);
      state.activeUnitId = uid;
      state.activeScope = 'unit';
      if (unitObj && unitObj.chapterIds.length > 0) {
        state.activeChapterId = unitObj.chapterIds[0];
      }
      state.notesTopicMode = true;
      state.notesActiveTopicIdx = 0;
      state.notesPrintFriendly = false;
      state.activeSelectedTopicIds.clear();
      state.activeSelectedSubTopicIds.clear();
      state.notesViewMode = 'reader';
      renderApp();
      document.getElementById('mainViewport')?.scrollTo(0, 0);
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-open-notes-chapter]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      state.activeChapterId = Number(btn.dataset.openNotesChapter || 1);
      state.activeUnitId = btn.dataset.openNotesChapterUnit || state.activeUnitId;
      state.activeScope = 'single';
      state.notesTopicMode = true;
      state.notesActiveTopicIdx = 0;
      state.notesPrintFriendly = false;
      state.notesToolsDrawerOpen = false;
      state.activeSelectedTopicIds.clear();
      state.activeSelectedSubTopicIds.clear();
      state.notesViewMode = 'reader';
      await ensureSubjectLoaded(state.activeSubjectId);
      renderApp();
      document.getElementById('mainViewport')?.scrollTo(0, 0);
    });
  });
  document.getElementById('btnNotesOpenFullBook')?.addEventListener('click', async () => {
    const loaded = await ensureSubjectLoaded(state.activeSubjectId);
    state.activeScope = 'book';
    if (loaded.chapters[0]) {
      state.activeChapterId = loaded.chapters[0].id;
      state.activeUnitId = loaded.chapters[0].unitId;
    }
    state.notesTopicMode = true;
    state.notesActiveTopicIdx = 0;
    state.notesPrintFriendly = false;
    state.activeSelectedTopicIds.clear();
    state.activeSelectedSubTopicIds.clear();
    state.notesViewMode = 'reader';
    renderApp();
    document.getElementById('mainViewport')?.scrollTo(0, 0);
  });
  document.getElementById('btnClearNotesTopicFilter')?.addEventListener('click', () => {
    state.activeSelectedTopicIds.clear();
    state.activeSelectedSubTopicIds.clear();
    renderApp();
  });
  document.getElementById('btnOpenNotesHierarchyPicker')?.addEventListener('click', () => {
    openNotesHierarchySheet({ lockedSubject: true, returnToPdfBuilder: false });
  });
  const openNotesPdfBuilder = () => {
    if (!isFeatureActive('print_export')) return;
    state.navDrawerOpen = false;
    const subSum = state.subjectsIndex.find((s) => s.id === state.activeSubjectId);
    if (subSum) {
      const validIds = new Set(subSum.units.map((u) => u.id));
      state.pdfBuilderUnitIds = new Set(Array.from(state.pdfBuilderUnitIds).filter((id) => validIds.has(id)));
      if (state.pdfBuilderUnitIds.size === 0 && subSum.units[0]) {
        state.pdfBuilderUnitIds.add(subSum.units[0].id);
      }
    }
    state.printModalOpen = true;
    renderApp();
  };
  document.getElementById('btnOpenNotesPdfBuilder')?.addEventListener('click', openNotesPdfBuilder);
  document.getElementById('btnDrawerPrint')?.addEventListener('click', openNotesPdfBuilder);
  document.getElementById('btnDashPrintStudio')?.addEventListener('click', openNotesPdfBuilder);
  document.getElementById('btnReaderPrintStudio')?.addEventListener('click', openNotesPdfBuilder);
  document.getElementById('btnToggleNotesFullScreen')?.addEventListener('click', () => {
    state.notesFullScreen = !state.notesFullScreen;
    if (state.notesFullScreen) state.notesPrintFriendly = false;
    state.inlinePrintBarOpen = false;
    renderApp();
  });
  document.getElementById('btnExitNotesFullScreen')?.addEventListener('click', () => {
    state.notesFullScreen = false;
    renderApp();
  });
  document.getElementById('btnTogglePrintFriendly')?.addEventListener('click', () => {
    state.notesPrintFriendly = !state.notesPrintFriendly;
    if (state.notesPrintFriendly) {
      state.notesFullScreen = false;
      state.inlinePrintBarOpen = false;
      state.chapterSearchOpen = false;
    }
    renderApp();
    document.getElementById('mainViewport')?.scrollTo(0, 0);
  });
  document.getElementById('btnExitPrintFriendly')?.addEventListener('click', () => {
    state.notesPrintFriendly = false;
    renderApp();
  });
  document.getElementById('btnPrintFriendlyNow')?.addEventListener('click', () => {
    triggerNativeOrBrowserPrint(`AbhyasOS_${state.activeSubjectId}_Ch${state.activeChapterId}_A4`);
  });

  document.getElementById('btnToggleInlinePrint')?.addEventListener('click', () => {
    state.inlinePrintBarOpen = !state.inlinePrintBarOpen;
    renderApp();
  });
  const openChapterFlashcardsDeck = () => {
    getFormulaAndFlashcardModalsModule();
    state.chapterFlashcardsOpen = true;
    state.chapterFlashcardsIdx = 0;
    state.chapterFlashcardsFlipped = false;
    state.chapterFlashcardsFilter = 'all';
    renderApp();
  };
  document.getElementById('btnOpenChapterFlashcards')?.addEventListener('click', openChapterFlashcardsDeck);
  document.querySelectorAll<HTMLButtonElement>('[data-open-chapter-flashcards]').forEach((btn) => {
    btn.addEventListener('click', openChapterFlashcardsDeck);
  });
  document.getElementById('btnQuickDownloadPdf')?.addEventListener('click', () => {
    if (!isFeatureActive('quick_pdf_export')) return;
    triggerDirectNotesPdfDownload();
  });
  document.getElementById('btnQuickSharePdf')?.addEventListener('click', () => {
    void triggerShareNotesPdf();
  });

  // Reusable Pointer/Touch Swipe + Tap-to-Flip helper for Flashcard decks (shared with Portal)
  const attachSwipeableFlashcard = attachSwipeableFlashcardShared;

  // Chapter Terminology Swipeable Flashcard Modal events
  const rateActiveChapterFlashcard = (status: 'known' | 'revise') => {
    const { sub, chapter, filteredCards } = getFilteredChapterFlashcards();
    const cur = filteredCards[state.chapterFlashcardsIdx];
    if (cur && sub && chapter) {
      state.chapterFlashcardsSessionRatings[cur.id] = status;
      state.quickRev.cardMastery[cur.id] = scheduleSpacedCard(state.quickRev.cardMastery[cur.id], status, {
        subjectId: sub.id,
        chapterId: chapter.id,
        front: cur.term,
        back: cur.definition,
        tag: cur.tag,
        topic: chapter.titleHindi,
      });
      const dp = getDailyProgressToday();
      dp.cardsReviewed += 1;
      saveQuickRevState(state.quickRev);
      recordTodayStudyActivity();
    }
    state.chapterFlashcardsFlipped = false;
    if (state.chapterFlashcardsFilter === 'all') {
      state.chapterFlashcardsIdx += 1;
    } else {
      const nextLen = getFilteredChapterFlashcards().filteredCards.length;
      if (state.chapterFlashcardsIdx >= nextLen) state.chapterFlashcardsIdx = Math.max(0, nextLen);
    }
    renderApp();
  };

  document.getElementById('btnCloseChapterFlashcards')?.addEventListener('click', () => {
    state.chapterFlashcardsOpen = false;
    renderApp();
  });
  document.getElementById('chapterFlashcardsBackdrop')?.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).id === 'chapterFlashcardsBackdrop') {
      state.chapterFlashcardsOpen = false;
      renderApp();
    }
  });
  document.querySelectorAll<HTMLButtonElement>('[data-ch-fc-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.chapterFlashcardsFilter = (btn.dataset.chFcFilter as 'all' | 'revise' | 'known') || 'all';
      state.chapterFlashcardsIdx = 0;
      state.chapterFlashcardsFlipped = false;
      renderApp();
    });
  });
  document.getElementById('btnChFcShuffle')?.addEventListener('click', () => {
    state.chapterFlashcardsShuffleSeed = Date.now();
    state.chapterFlashcardsIdx = 0;
    state.chapterFlashcardsFlipped = false;
    renderApp();
  });
  document.getElementById('btnChFcPracticeMissed')?.addEventListener('click', () => {
    state.chapterFlashcardsFilter = 'revise';
    state.chapterFlashcardsIdx = 0;
    state.chapterFlashcardsFlipped = false;
    renderApp();
  });
  document.getElementById('btnChFcRestartAll')?.addEventListener('click', () => {
    state.chapterFlashcardsFilter = 'all';
    state.chapterFlashcardsIdx = 0;
    state.chapterFlashcardsFlipped = false;
    renderApp();
  });
  document.getElementById('btnChFcFlip')?.addEventListener('click', () => {
    state.chapterFlashcardsFlipped = !state.chapterFlashcardsFlipped;
    document.getElementById('chFcFlipCard')?.classList.toggle('flipped', state.chapterFlashcardsFlipped);
  });
  document.getElementById('btnChFcMarkKnown')?.addEventListener('click', () => {
    const shell = document.getElementById('chFcSwipeShell');
    if (shell) {
      shell.classList.add('fly-right');
      window.setTimeout(() => rateActiveChapterFlashcard('known'), 170);
    } else {
      rateActiveChapterFlashcard('known');
    }
  });
  document.getElementById('btnChFcMarkRevise')?.addEventListener('click', () => {
    const shell = document.getElementById('chFcSwipeShell');
    if (shell) {
      shell.classList.add('fly-left');
      window.setTimeout(() => rateActiveChapterFlashcard('revise'), 170);
    } else {
      rateActiveChapterFlashcard('revise');
    }
  });
  attachSwipeableFlashcard(
    document.getElementById('chFcSwipeShell'),
    () => {
      state.chapterFlashcardsFlipped = !state.chapterFlashcardsFlipped;
      document.getElementById('chFcFlipCard')?.classList.toggle('flipped', state.chapterFlashcardsFlipped);
    },
    () => rateActiveChapterFlashcard('revise'),
    () => rateActiveChapterFlashcard('known'),
  );
  // Swipeable gesture wiring for Quick Revision Flashcards & Due Queue
  const triggerQrSwipeRate = (status: 'known' | 'revise') => {
    const btn = document.querySelector<HTMLButtonElement>(`[data-web-qr-rate="${status}"]`);
    if (btn) btn.click();
  };
  attachSwipeableFlashcard(
    document.getElementById('webQrSwipeShell'),
    () => {
      state.qrCardFlipped = !state.qrCardFlipped;
      const cardEl = document.getElementById('webQrFlipCard');
      if (cardEl) {
        cardEl.classList.toggle('flipped', state.qrCardFlipped);
        const cid = cardEl.dataset.cardId || '';
        if (cid && state.qrCardFlipped) recordSeenItem(`fc_${state.qrSubjectId}`, cid);
      }
    },
    () => triggerQrSwipeRate('revise'),
    () => triggerQrSwipeRate('known'),
  );
  const triggerDueSwipeRate = (status: 'known' | 'revise') => {
    const btn = document.querySelector<HTMLButtonElement>(`[data-due-rate="${status}"]`);
    if (btn) btn.click();
  };
  attachSwipeableFlashcard(
    document.getElementById('webQrDueSwipeShell'),
    () => {
      state.qrDueFlipped = !state.qrDueFlipped;
      document.getElementById('webQrDueFlipCard')?.classList.toggle('flipped', state.qrDueFlipped);
    },
    () => triggerDueSwipeRate('revise'),
    () => triggerDueSwipeRate('known'),
  );

  // Inline Print Control Bar quick steppers & section toggles
  document.getElementById('btnInlineFontMinus')?.addEventListener('click', () => {
    state.print.fontSizePx = Math.max(8.5, Number((state.print.fontSizePx - 0.5).toFixed(1)));
    savePrintState(state.print);
    renderApp();
  });
  document.getElementById('btnInlineFontPlus')?.addEventListener('click', () => {
    state.print.fontSizePx = Math.min(14.5, Number((state.print.fontSizePx + 0.5).toFixed(1)));
    savePrintState(state.print);
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-inline-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.inlineToggle;
      if (key === 'theory') state.print.includeTheory = !state.print.includeTheory;
      else if (key === 'diagrams') state.print.includeDiagrams = !state.print.includeDiagrams;
      else if (key === 'tables') state.print.includeTables = !state.print.includeTables;
      else if (key === 'vvi') state.print.includeVvi = !state.print.includeVvi;
      else if (key === 'expected2027') state.print.includeExpected2027 = !state.print.includeExpected2027;
      else if (key === 'pyqs') {
        const currentlyOn = state.print.includeObjectivePyqs || state.print.includeShortPyqs || state.print.includeLongPyqs;
        const nextOn = !currentlyOn;
        state.print.includeObjectivePyqs = nextOn;
        state.print.includeShortPyqs = nextOn;
        state.print.includeLongPyqs = nextOn;
      } else if (key === 'hideAns') state.print.hideAnswers = !state.print.hideAnswers;
      savePrintState(state.print);
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-notes-jump]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.notesJump || 'theory';
      const selector =
        target === 'tables'
          ? '.a4-sheet table, .a4-sheet .diagram-slot, .a4-sheet svg'
          : target === 'pyqs'
            ? '.a4-sheet .pyq-section-title, .a4-sheet .mcq-compact'
            : '.a4-sheet .ch-banner, .a4-sheet .notes-body-source';
      const el = document.querySelector(selector);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  // Notes Offline Audio Player, Formula Pocket Sheet & Snap-to-Flashcard triggers
  document.getElementById('btnToggleNotesAudio')?.addEventListener('click', () => {
    if (state.ttsPlaying && state.ttsActiveSource === 'notes') {
      stopSpeechReadAloud();
      return;
    }
    state.notesAudioBarOpen = !state.notesAudioBarOpen;
    if (state.notesAudioBarOpen) {
      const txt = buildActiveChapterNotesSpeechText();
      if (txt) {
        const lang = isUrduSubjectId(state.activeSubjectId) ? 'ur-PK' : useEnglishFor(state.activeSubjectId) ? 'en-IN' : 'hi-IN';
        speakTextOffline(txt, lang, 'notes');
        return;
      }
    }
    renderApp();
  });
  document.getElementById('btnNotesTtsPlayStop')?.addEventListener('click', () => {
    if (state.ttsPlaying && state.ttsActiveSource === 'notes') {
      stopSpeechReadAloud();
      return;
    }
    const txt = buildActiveChapterNotesSpeechText();
    if (txt) {
      const lang = isUrduSubjectId(state.activeSubjectId) ? 'ur-PK' : useEnglishFor(state.activeSubjectId) ? 'en-IN' : 'hi-IN';
      speakTextOffline(txt, lang, 'notes');
    }
  });
  document.querySelectorAll<HTMLButtonElement>('[data-tts-rate]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rate = Number(btn.dataset.ttsRate || 1.0);
      setTtsSpeechRate(rate);
      if (state.ttsPlaying && state.ttsActiveSource === 'notes') {
        const txt = buildActiveChapterNotesSpeechText();
        const lang = isUrduSubjectId(state.activeSubjectId) ? 'ur-PK' : useEnglishFor(state.activeSubjectId) ? 'en-IN' : 'hi-IN';
        if (txt) speakTextOffline(txt, lang, 'notes');
      }
    });
  });

  document.getElementById('btnToggleNotesFocusTimer')?.addEventListener('click', () => {
    state.focusTimer.notesOpen = !state.focusTimer.notesOpen;
    renderApp();
  });

  document.getElementById('btnFocusStartPause')?.addEventListener('click', () => {
    const bar = document.querySelector<HTMLElement>('.focus-session-bar');
    const subId = bar?.dataset.focusSub || (state.tab === 'revision' ? state.qrSubjectId : state.activeSubjectId);
    const chId = Number(bar?.dataset.focusCh || (state.tab === 'revision' ? state.qrChapterId : state.activeChapterId) || 1);
    const title = bar?.dataset.focusTitle || `Ch ${chId}`;
    if (state.focusTimer.running) {
      stopFocusTimerInterval();
      renderApp();
    } else {
      startFocusCountdown(subId, chId, title);
    }
  });

  document.querySelectorAll<HTMLButtonElement>('[data-focus-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mins = Number(btn.dataset.focusPreset || 25);
      stopFocusTimerInterval();
      state.focusTimer.durationMin = mins;
      state.focusTimer.remainingSec = mins * 60;
      state.focusTimer.elapsedSec = 0;
      renderApp();
    });
  });

  document.getElementById('btnFocusReset')?.addEventListener('click', () => {
    stopFocusTimerInterval();
    state.focusTimer.remainingSec = state.focusTimer.durationMin * 60;
    state.focusTimer.elapsedSec = 0;
    renderApp();
  });

  document.getElementById('btnFocusLogNow')?.addEventListener('click', () => {
    logChapterFocusSession(false);
  });

  document.getElementById('btnFocusToggleLog')?.addEventListener('click', () => {
    state.focusTimer.logOpen = !state.focusTimer.logOpen;
    renderApp();
  });

  document.getElementById('btnFocusClearLog')?.addEventListener('click', () => {
    state.focusStore = { byChapter: {}, history: [] };
    persistFocusTrackerStore();
    renderApp();
  });

  document.getElementById('btnOpenChapterQuizNotes')?.addEventListener('click', () => {
    const chId = state.activeChapterId || Array.from(state.activeSelectedChapterIds)[0] || 1;
    void openChapterQuiz(state.activeSubjectId, chId, true);
  });

  document.querySelectorAll<HTMLButtonElement>('[data-start-chapter-quiz-ch]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const subId = btn.dataset.startChapterQuizSub || state.activeSubjectId;
      const chId = Number(btn.dataset.startChapterQuizCh || 1);
      void openChapterQuiz(subId, chId, true);
    });
  });

  const closeChapterQuizModal = () => {
    state.chapterQuizModalOpen = false;
    if (state.ttsActiveSource === 'chapter_quiz') stopSpeechReadAloud(true);
    renderApp();
  };
  document.getElementById('btnCloseChapterQuizModal')?.addEventListener('click', closeChapterQuizModal);
  document.getElementById('btnCloseChapterQuizBottom')?.addEventListener('click', closeChapterQuizModal);
  document.getElementById('chapterQuizBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeChapterQuizModal();
  });

  // Chapter Quiz events (cq-pick, cq-jump, cq-prev, cq-next, cq-finish, cq-retake, cq-next-ch, cq-filter, cq-listen) are handled via the unified delegated #app click listener below.

  document.getElementById('btnOpenFormulaSheetNotes')?.addEventListener('click', () => {
    const candidate = ['physics', 'chemistry', 'biology', 'mathematics'].includes(state.activeSubjectId)
      ? state.activeSubjectId
      : 'physics';
    void openFormulaPocketSheet(candidate, 'all');
  });
  // btnOpenFormulaSheetQr is handled via the resilient delegated #app click listener below.
  document.getElementById('btnCloseFormulaSheet')?.addEventListener('click', () => {
    state.formulaSheetModalOpen = false;
    if (state.ttsActiveSource === 'formula_sheet') stopSpeechReadAloud(true);
    renderApp();
  });
  document.getElementById('formulaSheetBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      state.formulaSheetModalOpen = false;
      if (state.ttsActiveSource === 'formula_sheet') stopSpeechReadAloud(true);
      renderApp();
    }
  });
  document.querySelectorAll<HTMLButtonElement>('[data-fp-sub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextSub = btn.dataset.fpSub || 'physics';
      void openFormulaPocketSheet(nextSub, 'all');
    });
  });
  document.getElementById('formulaSheetUnitSelect')?.addEventListener('change', (e) => {
    state.formulaSheetUnitId = (e.currentTarget as HTMLSelectElement).value || 'all';
    state.formulaSheetRevealed = {};
    renderApp();
  });
  document.getElementById('btnToggleFormulaHideRhs')?.addEventListener('click', () => {
    state.formulaSheetHideRhs = !state.formulaSheetHideRhs;
    state.formulaSheetRevealed = {};
    renderApp();
  });
  document.getElementById('btnFormulaHideAll')?.addEventListener('click', () => {
    state.formulaSheetRevealed = {};
    renderApp();
  });
  document.getElementById('btnFormulaRevealAll')?.addEventListener('click', () => {
    const data = getActiveFormulaSheetData();
    const allKeys: Record<string, boolean> = {};
    data.curated.forEach((c) => { allKeys[c.id] = true; });
    data.chapterSections.slice(0, data.curated.length ? 6 : 16).forEach((s) => {
      s.formulas.slice(0, data.curated.length ? 3 : 6).forEach((_, idx) => {
        allKeys[`ch-${data.subjectId}-${s.chapterId}-${idx}`] = true;
      });
    });
    state.formulaSheetRevealed = allKeys;
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-fp-reveal-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.fpRevealId || '';
      if (!key) return;
      state.formulaSheetRevealed[key] = !state.formulaSheetRevealed[key];
      renderApp();
    });
  });
  document.getElementById('btnListenFormulaSheet')?.addEventListener('click', () => {
    if (state.ttsPlaying && state.ttsActiveSource === 'formula_sheet') {
      stopSpeechReadAloud();
      return;
    }
    const data = getActiveFormulaSheetData();
    const curatedSpeech = data.curated.map((c) => `${data.useEn ? c.nameEn : c.nameHi}. ${c.speechText}`).join(' ');
    const extraSpeech = !curatedSpeech
      ? data.chapterSections.map((s) => `${s.title}. ${s.formulas.join('. ')}`).join('. ')
      : '';
    const speech = curatedSpeech || extraSpeech;
    const lang = isUrduSubjectId(data.subjectId) ? 'ur-PK' : data.useEn ? 'en-IN' : 'hi-IN';
    if (speech) speakTextOffline(speech, lang, 'formula_sheet');
  });
  document.getElementById('btnPrintFormulaPocketSheet')?.addEventListener('click', () => {
    const data = getActiveFormulaSheetData();
    const tabMeta = getFormulaPocketModule()?.FORMULA_SUBJECT_TABS.find((t) => t.id === data.subjectId);
    const fullSub = state.subjectCache.get(data.subjectId);
    const subjectTitle = tabMeta
      ? (data.useEn ? tabMeta.labelEn : tabMeta.labelHi)
      : fullSub
        ? formatSubjectDisplayName(fullSub)
        : data.subjectId;
    const unitLbl =
      state.formulaSheetUnitId === 'all'
        ? ui('All Units', 'सभी इकाइयाँ')
        : data.units.find((u) => u.id === state.formulaSheetUnitId)?.label || state.formulaSheetUnitId;
    const html = buildFormulaPocketA4PrintHtml(
      subjectTitle,
      unitLbl,
      data.curated,
      data.chapterSections,
      data.isUrdu,
      data.useEn,
    );
    const bridge = getNativeBridge();
    if (bridge && typeof bridge.saveSilentPdf === 'function') {
      try {
        bridge.saveSilentPdf(html, `AbhyasOS_Formula_Sheet_${data.subjectId}.pdf`);
        return;
      } catch {
        // fallback to window.print
      }
    }
    const host = document.getElementById('printPaperHost');
    if (host) {
      host.innerHTML = html.replace(/^[\s\S]*?<body[^>]*>/i, '').replace(/<\/body>[\s\S]*$/i, '');
      document.body.classList.add('printing-test-paper');
      const cleanup = () => {
        document.body.classList.remove('printing-test-paper');
        window.removeEventListener('afterprint', cleanup);
      };
      window.addEventListener('afterprint', cleanup);
      window.setTimeout(() => {
        triggerNativeOrBrowserPrint(`AbhyasOS_Formula_Sheet_${data.subjectId}`);
        window.setTimeout(cleanup, 1200);
      }, 80);
    }
  });

  // Snap-to-Flashcard Modal triggers & OCR scanning
  const openSnapFlashcardModal = (subId: string, chId: number) => {
    getFormulaAndFlashcardModalsModule();
    state.snapFlashcardSubjectId = subId;
    state.snapFlashcardChapterId = chId || 1;
    state.snapFlashcardStatus = '';
    state.snapFlashcardModalOpen = true;
    renderApp();
  };
  document.getElementById('btnOpenSnapFlashcardNotes')?.addEventListener('click', () => {
    openSnapFlashcardModal(state.activeSubjectId, state.activeChapterId);
  });
  // btnOpenSnapFlashcardQr & btnOpenSnapFlashcardQrTop are handled via the resilient delegated #app click listener below.
  const closeSnapFc = () => {
    state.snapFlashcardModalOpen = false;
    renderApp();
  };
  document.getElementById('btnCloseSnapFlashcard')?.addEventListener('click', closeSnapFc);
  document.getElementById('btnCancelSnapFlashcard')?.addEventListener('click', closeSnapFc);
  document.getElementById('snapFlashcardBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeSnapFc();
  });
  document.getElementById('snapFcSubjectSelect')?.addEventListener('change', (e) => {
    state.snapFlashcardSubjectId = (e.currentTarget as HTMLSelectElement).value;
    state.snapFlashcardChapterId = 1;
    renderApp();
  });
  document.getElementById('snapFcChapterSelect')?.addEventListener('change', (e) => {
    state.snapFlashcardChapterId = Number((e.currentTarget as HTMLSelectElement).value || 1);
  });
  document.getElementById('snapFcFrontInput')?.addEventListener('input', (e) => {
    state.snapFlashcardFront = (e.currentTarget as HTMLTextAreaElement).value;
  });
  document.getElementById('snapFcBackInput')?.addEventListener('input', (e) => {
    state.snapFlashcardBack = (e.currentTarget as HTMLTextAreaElement).value;
  });
  const snapWebOcrInput = document.getElementById('snapFlashcardWebOcrInput') as HTMLInputElement | null;
  if (snapWebOcrInput) {
    snapWebOcrInput.addEventListener('change', async () => {
      const file = snapWebOcrInput.files?.[0];
      if (!file) return;
      state.snapFlashcardStatus = ui('Scanning note photo...', 'नोट फ़ोटो स्कैन हो रही है...');
      renderApp();
      let found = '';
      try {
        const winAny = window as unknown as {
          TextDetector?: new () => { detect: (_src: ImageBitmap) => Promise<Array<{ rawValue?: string }>> };
        };
        if (typeof winAny.TextDetector === 'function' && typeof createImageBitmap === 'function') {
          const bmp = await createImageBitmap(file);
          const blocks = await new winAny.TextDetector().detect(bmp);
          found = blocks.map((b) => String(b.rawValue || '').trim()).filter(Boolean).join('\n').trim();
        }
      } catch {
        // fallback below
      }
      if (found) {
        const lines = found.split(/\n+/).map((l) => l.trim()).filter(Boolean);
        if (!state.snapFlashcardFront && lines.length >= 2) {
          state.snapFlashcardFront = lines[0].slice(0, 160);
          state.snapFlashcardBack = lines.slice(1).join('\n');
        } else {
          state.snapFlashcardBack = found;
        }
        state.snapFlashcardStatus = ui('✓ OCR text extracted! Tap Save Flashcard.', '✓ OCR टेक्स्ट स्कैन हो गया! अब सहेजें।');
      } else {
        state.snapFlashcardStatus = ui(
          `📷 Photo loaded (${file.name}). Full Hindi/English/Urdu OCR runs in the Android APK — or type your note below.`,
          `📷 फ़ोटो लोड हुई (${file.name})। पूर्ण हिंदी/English/उर्दू OCR Android APK में चलता है — या नीचे टेक्स्ट लिखें।`,
        );
      }
      renderApp();
    });
  }
  document.getElementById('btnSnapFcScanOcr')?.addEventListener('click', () => {
    const bridge = getNativeBridge();
    if (bridge && typeof bridge.captureAndRecognizeAnswer === 'function') {
      state.snapFlashcardStatus = ui('Opening OCR scanner (HI · EN · UR)...', 'OCR स्कैनर खुल रहा है (HI · EN · UR)...');
      renderApp();
      try {
        bridge.captureAndRecognizeAnswer('snap_flashcard');
        return;
      } catch {
        // fallback to file input
      }
    }
    if (snapWebOcrInput) {
      snapWebOcrInput.value = '';
      snapWebOcrInput.click();
    }
  });
  document.getElementById('btnSaveSnapFlashcard')?.addEventListener('click', () => {
    const front = state.snapFlashcardFront.trim();
    const back = state.snapFlashcardBack.trim();
    if (!front || !back) {
      state.snapFlashcardStatus = ui('Please fill both Front (Heading) and Back (Note/Answer).', 'कृपया सामने (शीर्षक) और पीछे (उत्तर/नोट) दोनों भरें।');
      renderApp();
      return;
    }
    const newCard: CustomSnapFlashcard = {
      id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      subjectId: state.snapFlashcardSubjectId,
      chapterId: state.snapFlashcardChapterId || 1,
      front,
      back,
      isUrdu: containsUrduScript(`${front} ${back}`) || isUrduSubjectId(state.snapFlashcardSubjectId),
      createdAt: Date.now(),
    };
    state.customFlashcards = [newCard, ...state.customFlashcards];
    saveCustomSnapFlashcards(state.customFlashcards);
    state.snapFlashcardFront = '';
    state.snapFlashcardBack = '';
    state.snapFlashcardStatus = ui('✓ Saved to your personal Flashcards deck!', '✓ पर्सनल फ्लैशकार्ड डेक में सहेजा गया!');
    triggerCompletionPop(ui('Flashcard Saved!', 'फ्लैशकार्ड सहेजा गया!'));
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-delete-snap-card]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const delId = btn.dataset.deleteSnapCard || '';
      state.customFlashcards = state.customFlashcards.filter((c) => c.id !== delId);
      saveCustomSnapFlashcards(state.customFlashcards);
      state.qrCardIdx = 0;
      renderApp();
    });
  });

  // Quick Revision Flashcard TTS Listen + Speed cycle
  document.getElementById('btnQrListenCard')?.addEventListener('click', () => {
    if (state.ttsPlaying && state.ttsActiveSource === 'flashcard') {
      stopSpeechReadAloud();
      return;
    }
    const sub = state.subjectCache.get(state.qrSubjectId);
    const cards = buildWebMultiChapterFlashcards(state.qrSubjectId, getQrActiveChapters(sub), state.qrSelectedTopic);
    const card = cards[state.qrCardIdx] || cards[0];
    if (card) {
      const lang = isUrduSubjectId(state.qrSubjectId) ? 'ur-PK' : useEnglishFor(state.qrSubjectId) ? 'en-IN' : 'hi-IN';
      speakTextOffline(`${card.front}. ${card.back}`, lang, 'flashcard');
    }
  });
  document.getElementById('btnQrCycleTtsSpeed')?.addEventListener('click', () => {
    const rates = [0.85, 1.0, 1.25, 1.5];
    const idx = rates.findIndex((r) => Math.abs(r - state.settings.ttsSpeechRate) < 0.05);
    setTtsSpeechRate(rates[(idx + 1) % rates.length]);
  });

  // Hands-Free Chapter Audio Podcast Controls (Revision Studio)
  document.getElementById('btnPodcastPlayToggle')?.addEventListener('click', () => {
    const fullSub = state.subjectCache.get(state.qrSubjectId);
    const activeCh = getQrActiveChapters(fullSub)[0];
    toggleChapterPodcast(state.qrSubjectId, activeCh);
  });
  document.getElementById('btnPodcastPrev')?.addEventListener('click', () => {
    if (state.chapterPodcast.items.length > 0 && state.chapterPodcast.index > 0) {
      playChapterPodcastAt(state.chapterPodcast.index - 1);
    }
  });
  document.getElementById('btnPodcastNext')?.addEventListener('click', () => {
    if (state.chapterPodcast.items.length > 0 && state.chapterPodcast.index < state.chapterPodcast.items.length - 1) {
      playChapterPodcastAt(state.chapterPodcast.index + 1);
    }
  });
  document.getElementById('btnPodcastStop')?.addEventListener('click', () => {
    stopChapterPodcast();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-podcast-speed]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = Number(btn.dataset.podcastSpeed);
      if (val === 1 || val === 1.25 || val === 1.5) {
        setChapterPodcastSpeed(val);
      }
    });
  });

  // Interactive Tap-to-Attempt MCQ Quiz Cards inside Notes Reader
  document.querySelectorAll<HTMLButtonElement>('[data-notes-quiz-opt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cardKey = btn.dataset.notesQuizKey || '';
      const pool = btn.dataset.notesQuizPool as 'pyq' | 'exp2027' | undefined;
      const chId = Number(btn.dataset.notesQuizCh || '0');
      const qIdx = Number(btn.dataset.notesQuizQidx || '-1');
      const optIdx = Number(btn.dataset.notesQuizOptidx || '-1');
      if (!cardKey || qIdx < 0 || optIdx < 0) return;
      if (typeof state.notesInteractiveQuizAnswers[cardKey] === 'number') return;

      state.notesInteractiveQuizAnswers[cardKey] = optIdx;

      const sub = state.subjectCache.get(state.activeSubjectId);
      const ch = sub?.chapters.find((c) => c.id === chId);
      if (ch) {
        const hasNotesTopicFilter =
          state.activeSelectedTopicIds.size > 0 || state.activeSelectedSubTopicIds.size > 0;
        const filterList = (arr: McqItem[]): McqItem[] =>
          hasNotesTopicFilter
            ? filterItemsByTopicScope(
                arr,
                (m) => `${m.question || ''} ${m.questionEn || ''} ${(m.options || []).join(' ')} ${m.explanation || ''} ${m.explanationEn || ''}`,
                () => ch.id,
                state.topicTaxonomy,
                state.activeSubjectId,
                state.activeSelectedTopicIds,
                state.activeSelectedSubTopicIds,
                0,
              )
            : arr;

        let mcq: McqItem | undefined;
        if (pool === 'exp2027') {
          mcq = filterList(ch.expected2027?.mcqs || [])[qIdx];
        } else {
          mcq = filterList(ch.mcqs || []).filter((m) =>
            matchesPyqFilter(state.print.pyqFilterMode, m.year, m.variants),
          )[qIdx];
        }
        if (mcq && optIdx !== mcq.correctIndex) {
          recordQuickRevMistake(state.activeSubjectId, ch.id, mcq);
        }
      }

      const scrollY = window.scrollY;
      renderApp();
      window.scrollTo({ top: scrollY, behavior: 'instant' as ScrollBehavior });
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-notes-quiz-reset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const prefix = btn.dataset.notesQuizReset || '';
      if (!prefix) return;
      Object.keys(state.notesInteractiveQuizAnswers).forEach((k) => {
        if (k.startsWith(prefix)) delete state.notesInteractiveQuizAnswers[k];
      });
      const scrollY = window.scrollY;
      renderApp();
      window.scrollTo({ top: scrollY, behavior: 'instant' as ScrollBehavior });
    });
  });

  document.getElementById('btnToggleChapterSearch')?.addEventListener('click', () => {
    state.chapterSearchOpen = !state.chapterSearchOpen;
    if (!state.chapterSearchOpen) {
      state.chapterSearchQuery = '';
      state.chapterSearchMatchLabel = '';
      clearWebChapterSearchMarks();
    }
    renderApp();
    if (state.chapterSearchOpen) {
      (document.getElementById('chapterSearchInput') as HTMLInputElement | null)?.focus();
    }
  });

  const chSearchInput = document.getElementById('chapterSearchInput') as HTMLInputElement | null;
  if (chSearchInput) {
    chSearchInput.addEventListener('input', () => {
      state.chapterSearchQuery = chSearchInput.value;
      applyWebChapterSearch(state.chapterSearchQuery, 0);
    });
  }
  document.getElementById('btnChapterSearchPrev')?.addEventListener('click', () => {
    applyWebChapterSearch(state.chapterSearchQuery, -1);
  });
  document.getElementById('btnChapterSearchNext')?.addEventListener('click', () => {
    applyWebChapterSearch(state.chapterSearchQuery, 1);
  });
  document.getElementById('btnChapterSearchClose')?.addEventListener('click', () => {
    state.chapterSearchOpen = false;
    state.chapterSearchQuery = '';
    state.chapterSearchMatchLabel = '';
    clearWebChapterSearchMarks();
    renderApp();
  });

  document.getElementById('btnToggleChapterComplete')?.addEventListener('click', () => {
    const sub = state.subjectCache.get(state.activeSubjectId);
    if (!sub) return;
    const ch = sub.chapters.find((c) => c.id === state.activeChapterId) || sub.chapters[0];
    if (!ch) return;
    const nowComplete = toggleChapterCompleted(sub.id, ch.id);
    if (nowComplete) {
      triggerCompletionPop(ui(`Chapter ${ch.id} Completed`, `अध्याय ${ch.id} पूर्ण`));
    }
    state.pdfStatusToast = nowComplete
      ? ui(`✓ Chapter ${ch.id} marked Complete`, `✓ अध्याय ${ch.id} पूर्ण चिह्नित किया गया`)
      : ui(`Chapter ${ch.id} marked Incomplete`, `अध्याय ${ch.id} अपूर्ण चिह्नित`);
    renderApp();
    window.setTimeout(() => {
      if (state.pdfStatusToast) {
        state.pdfStatusToast = '';
        renderApp();
      }
    }, 2200);
  });

  document.querySelectorAll<HTMLButtonElement>('[data-toggle-ch-complete-sub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const subId = btn.dataset.toggleChCompleteSub || '';
      const chId = Number(btn.dataset.toggleChCompleteCh || 0);
      if (!subId || !chId) return;
      const nowComplete = toggleChapterCompleted(subId, chId);
      if (nowComplete) {
        triggerCompletionPop(ui(`Chapter ${chId} Completed`, `अध्याय ${chId} पूर्ण`));
      }
      state.pdfStatusToast = nowComplete
        ? ui(`✓ Chapter ${chId} marked Complete`, `✓ अध्याय ${chId} पूर्ण चिह्नित किया गया`)
        : ui(`Chapter ${chId} marked Incomplete`, `अध्याय ${chId} अपूर्ण चिह्नित`);
      renderApp();
      window.setTimeout(() => {
        if (state.pdfStatusToast) {
          state.pdfStatusToast = '';
          renderApp();
        }
      }, 2200);
    });
  });

  // Continue Where You Left Off dismiss / resume actions
  document.querySelectorAll<HTMLButtonElement>('[data-dismiss-note-sub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const subId = btn.dataset.dismissNoteSub || '';
      const chId = Number(btn.dataset.dismissNoteCh || 0);
      if (subId && chId > 0) {
        clearInProgressNote(subId, chId);
        renderApp();
      }
    });
  });
  document.getElementById('btnResumeMidwayRev')?.addEventListener('click', () => {
    const rev = state.inProgressRevision;
    if (!rev) return;
    state.qrSubjectId = rev.subjectId;
    state.qrChapterId = rev.chapterId;
    state.qrMode = rev.mode as typeof state.qrMode;
    state.qrCardIdx = rev.currentIdx;
    state.tab = 'revision';
    warmRevisionAssets(rev.subjectId);
    void ensureSubjectLoaded(rev.subjectId).then(() => renderApp()).catch(() => undefined);
    renderApp();
  });
  document.getElementById('btnDismissMidwayRev')?.addEventListener('click', () => {
    clearInProgressRevision();
    renderApp();
  });

  // Today's 3-Step Target modal shortcuts (closes modal on launch)
  document.getElementById('btnDailyStep1')?.addEventListener('click', (e) => {
    const el = e.currentTarget as HTMLButtonElement;
    const subId = el.dataset.dtSub || state.activeSubjectId;
    const chId = Number(el.dataset.dtCh || 1);
    state.targetModalOpen = false;
    state.activeSubjectId = subId;
    state.activeChapterId = chId;
    state.notesTopMode = 'notes';
    state.notesViewMode = 'reader';
    state.tab = 'notes';
    void ensureSubjectLoaded(subId).then(() => renderApp()).catch(() => undefined);
    renderApp();
  });
  document.getElementById('btnDailyStep2')?.addEventListener('click', (e) => {
    const el = e.currentTarget as HTMLButtonElement;
    const subId = el.dataset.dtSub || state.qrSubjectId;
    const dueCnt = Number(el.dataset.dtDue || 0);
    state.targetModalOpen = false;
    state.qrSubjectId = subId;
    state.qrMode = dueCnt > 0 ? 'due_today' : 'flashcards';
    state.tab = 'revision';
    warmRevisionAssets(subId);
    void ensureSubjectLoaded(subId).then(() => renderApp()).catch(() => undefined);
    renderApp();
  });
  document.getElementById('btnDailyStep3')?.addEventListener('click', (e) => {
    const el = e.currentTarget as HTMLButtonElement;
    const subId = el.dataset.dtSub || state.activeSubjectId || 'biology';
    const plan = state.targetPlan;
    state.targetModalOpen = false;
    state.targetDailyGoal = plan.questionsGoal;
    if (plan.practiceLayer === 0) {
      state.targetLayerMode = 'blend';
    } else {
      state.targetLayerMode = 'progressive';
      state.targetActiveLayer = plan.practiceLayer;
    }
    state.testHubSubjectId = subId;
    state.testHubPanel = 'practice';
    state.tab = 'tests';
    void launchLayeredTargetPractice(subId, []);
  });

  document.querySelectorAll<HTMLButtonElement>('[data-dash-trend-sub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.dashTrendSubject = btn.dataset.dashTrendSub || 'all';
      renderApp();
    });
  });

  document.getElementById('btnBookmarkChapter')?.addEventListener('click', () => {
    const sub = state.subjectCache.get(state.activeSubjectId);
    if (!sub) return;
    const ch = sub.chapters.find((c) => c.id === state.activeChapterId) || sub.chapters[0];
    if (!ch) return;
    const exists = state.bookmarks.some((b) => b.subjectId === sub.id && b.chapterId === ch.id);
    if (exists) {
      state.bookmarks = state.bookmarks.filter((b) => !(b.subjectId === sub.id && b.chapterId === ch.id));
    } else {
      state.bookmarks.unshift({
        subjectId: sub.id,
        subjectHindi: sub.nameHindi,
        chapterId: ch.id,
        chapterTitle: ch.titleHindi,
        savedAt: Date.now(),
      });
    }
    saveBookmarks(state.bookmarks);
    renderApp();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-remove-bm-sub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const subId = btn.dataset.removeBmSub || '';
      const chId = Number(btn.dataset.removeBmCh || 0);
      state.bookmarks = state.bookmarks.filter((b) => !(b.subjectId === subId && b.chapterId === chId));
      saveBookmarks(state.bookmarks);
      renderApp();
    });
  });

  // Pure White Print Studio Modal
  const closeModal = () => {
    state.printModalOpen = false;
    renderApp();
  };
  document.getElementById('btnClosePrintModal')?.addEventListener('click', closeModal);
  document.getElementById('printModalBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeModal();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pr = btn.dataset.preset;
      if (pr === 'pocket') {
        state.print = {
          ...state.print,
          fontSizePx: 9.0,
          lineHeight: 1.32,
          marginMm: 4,
          columnCount: state.print.orientation === 'landscape' ? 3 : 2,
          inkMode: 'bw',
        };
      } else if (pr === 'exam') {
        state.print = {
          ...state.print,
          fontSizePx: 11.0,
          lineHeight: 1.38,
          marginMm: 7,
          columnCount: 2,
          inkMode: 'eco',
        };
      } else if (pr === 'large') {
        state.print = {
          ...state.print,
          fontSizePx: 13.5,
          lineHeight: 1.48,
          marginMm: 10,
          columnCount: 1,
          inkMode: 'full',
        };
      }
      savePrintState(state.print);
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-orient]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const orient = btn.dataset.orient as 'portrait' | 'landscape';
      state.print.orientation = orient;
      if (orient === 'portrait' && state.print.columnCount === 3) state.print.columnCount = 2;
      savePrintState(state.print);
      rerenderPreservingScroll('.pdf-builder-scroll');
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-cols]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cols = Number(btn.dataset.cols) as 1 | 2 | 3;
      state.print.columnCount = cols;
      if (cols === 3) state.print.orientation = 'landscape';
      savePrintState(state.print);
      rerenderPreservingScroll('.pdf-builder-scroll');
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-ink]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.print.inkMode = btn.dataset.ink as 'full' | 'eco' | 'bw';
      savePrintState(state.print);
      rerenderPreservingScroll('.pdf-builder-scroll');
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-scale]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.print.realPhysicalScale = btn.dataset.scale === 'real';
      if (state.print.realPhysicalScale) state.tab = 'notes';
      savePrintState(state.print);
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-font-style]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const handwritten = btn.dataset.fontStyle === 'kalam';
      state.print.useHandwrittenFont = handwritten;
      state.settings.useHandwrittenFont = handwritten;
      saveSettings(state.settings);
      savePrintState(state.print);
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-lh]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.print.lineHeight = Number(btn.dataset.lh || 1.4);
      savePrintState(state.print);
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-margin]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.print.marginMm = Number(btn.dataset.margin || 8);
      savePrintState(state.print);
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-pyq-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const raw = btn.dataset.pyqFilter;
      const mode: PyqFilterMode =
        raw === 'repeated_vvi' ? 'repeated_vvi' : raw === 'unique_only' ? 'unique_only' : 'all';
      state.print.pyqFilterMode = mode;
      state.settings.pyqFilterMode = mode;
      saveSettings(state.settings);
      savePrintState(state.print);
      renderApp();
    });
  });

  document.getElementById('btnFontMinus')?.addEventListener('click', () => {
    state.print.fontSizePx = Math.max(8.5, Number((state.print.fontSizePx - 0.5).toFixed(1)));
    savePrintState(state.print);
    renderApp();
  });
  document.getElementById('btnFontPlus')?.addEventListener('click', () => {
    state.print.fontSizePx = Math.min(14.5, Number((state.print.fontSizePx + 0.5).toFixed(1)));
    savePrintState(state.print);
    renderApp();
  });
  (document.getElementById('rangeFontSize') as HTMLInputElement | null)?.addEventListener('input', (e) => {
    state.print.fontSizePx = Number((e.target as HTMLInputElement).value);
    savePrintState(state.print);
    renderApp();
  });
  (document.getElementById('chkHideAns') as HTMLInputElement | null)?.addEventListener('change', (e) => {
    state.print.hideAnswers = (e.target as HTMLInputElement).checked;
    savePrintState(state.print);
    renderApp();
  });
  (document.getElementById('chkShowTheory') as HTMLInputElement | null)?.addEventListener('change', (e) => {
    state.print.includeTheory = (e.target as HTMLInputElement).checked;
    savePrintState(state.print);
    renderApp();
  });
  (document.getElementById('chkShowDiag') as HTMLInputElement | null)?.addEventListener('change', (e) => {
    state.print.includeDiagrams = (e.target as HTMLInputElement).checked;
    savePrintState(state.print);
    renderApp();
  });
  (document.getElementById('chkShowTbl') as HTMLInputElement | null)?.addEventListener('change', (e) => {
    state.print.includeTables = (e.target as HTMLInputElement).checked;
    savePrintState(state.print);
    renderApp();
  });
  (document.getElementById('chkShowVvi') as HTMLInputElement | null)?.addEventListener('change', (e) => {
    state.print.includeVvi = (e.target as HTMLInputElement).checked;
    savePrintState(state.print);
    renderApp();
  });
  (document.getElementById('chkShowObjPyq') as HTMLInputElement | null)?.addEventListener('change', (e) => {
    state.print.includeObjectivePyqs = (e.target as HTMLInputElement).checked;
    savePrintState(state.print);
    renderApp();
  });
  (document.getElementById('chkShowShortPyq') as HTMLInputElement | null)?.addEventListener('change', (e) => {
    state.print.includeShortPyqs = (e.target as HTMLInputElement).checked;
    savePrintState(state.print);
    renderApp();
  });
  (document.getElementById('chkShowLongPyq') as HTMLInputElement | null)?.addEventListener('change', (e) => {
    state.print.includeLongPyqs = (e.target as HTMLInputElement).checked;
    savePrintState(state.print);
    renderApp();
  });
  (document.getElementById('chkShowExpected2027') as HTMLInputElement | null)?.addEventListener('change', (e) => {
    state.print.includeExpected2027 = (e.target as HTMLInputElement).checked;
    savePrintState(state.print);
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-pdf-scope]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = (btn.dataset.pdfScope as 'book' | 'units' | 'custom') || 'book';
      state.pdfBuilderScope = next;
      if (next === 'units') {
        const subSum = state.subjectsIndex.find((s) => s.id === state.activeSubjectId);
        if (subSum) {
          const validIds = new Set(subSum.units.map((u) => u.id));
          state.pdfBuilderUnitIds = new Set(Array.from(state.pdfBuilderUnitIds).filter((id) => validIds.has(id)));
          if (state.pdfBuilderUnitIds.size === 0 && subSum.units[0]) {
            state.pdfBuilderUnitIds.add(subSum.units[0].id);
          }
        }
      }
      rerenderPreservingScroll('.pdf-builder-scroll');
    });
  });
  document.querySelectorAll<HTMLInputElement>('[data-pdf-unit-check]').forEach((chk) => {
    chk.addEventListener('change', () => {
      const uid = chk.dataset.pdfUnitCheck || '';
      if (!uid) return;
      if (chk.checked) state.pdfBuilderUnitIds.add(uid);
      else state.pdfBuilderUnitIds.delete(uid);
      rerenderPreservingScroll('.pdf-builder-scroll');
    });
  });
  document.getElementById('btnPdfPickCustomTopics')?.addEventListener('click', () => {
    state.printModalOpen = false;
    openNotesHierarchySheet({ lockedSubject: true, returnToPdfBuilder: true });
  });

  (document.getElementById('chkPdfTheory') as HTMLInputElement | null)?.addEventListener('change', (e) => {
    state.print.includeTheory = (e.target as HTMLInputElement).checked;
    savePrintState(state.print);
    rerenderPreservingScroll('.pdf-builder-scroll');
  });
  (document.getElementById('chkPdfTables') as HTMLInputElement | null)?.addEventListener('change', (e) => {
    state.print.includeTables = (e.target as HTMLInputElement).checked;
    savePrintState(state.print);
    rerenderPreservingScroll('.pdf-builder-scroll');
  });
  (document.getElementById('chkPdfDiagrams') as HTMLInputElement | null)?.addEventListener('change', (e) => {
    state.print.includeDiagrams = (e.target as HTMLInputElement).checked;
    savePrintState(state.print);
    rerenderPreservingScroll('.pdf-builder-scroll');
  });
  (document.getElementById('chkPdfSolvedExamples') as HTMLInputElement | null)?.addEventListener('change', (e) => {
    state.print.includeSolvedExamples = (e.target as HTMLInputElement).checked;
    savePrintState(state.print);
    rerenderPreservingScroll('.pdf-builder-scroll');
  });
  (document.getElementById('chkPdfBoardVvi') as HTMLInputElement | null)?.addEventListener('change', (e) => {
    const checked = (e.target as HTMLInputElement).checked;
    state.print.includeVvi = checked;
    state.print.includeShortPyqs = checked;
    state.print.includeLongPyqs = checked;
    state.print.includeExpected2027 = checked;
    savePrintState(state.print);
    rerenderPreservingScroll('.pdf-builder-scroll');
  });
  (document.getElementById('chkPdfMcqs') as HTMLInputElement | null)?.addEventListener('change', (e) => {
    state.print.includeObjectivePyqs = (e.target as HTMLInputElement).checked;
    savePrintState(state.print);
    rerenderPreservingScroll('.pdf-builder-scroll');
  });
  (document.getElementById('chkPdfAnswerKeyEnd') as HTMLInputElement | null)?.addEventListener('change', (e) => {
    state.print.hideAnswers = !(e.target as HTMLInputElement).checked;
    savePrintState(state.print);
    rerenderPreservingScroll('.pdf-builder-scroll');
  });

  const applyPdfBuilderScopeAndExport = async (mode: 'download' | 'share') => {
    const loaded = await ensureSubjectLoaded(state.activeSubjectId);
    const scopeMode = state.pdfBuilderScope || 'book';
    if (scopeMode === 'book') {
      state.activeScope = 'book';
      state.activeSelectedChapterIds = new Set(loaded.chapters.map((c) => c.id));
      state.activeSelectedTopicIds.clear();
      state.activeSelectedSubTopicIds.clear();
    } else if (scopeMode === 'units') {
      const pickedUnitIds = Array.from(state.pdfBuilderUnitIds);
      const unitChapterIds: number[] = [];
      for (const u of loaded.units) {
        if (pickedUnitIds.includes(u.id)) unitChapterIds.push(...u.chapterIds);
      }
      if (unitChapterIds.length > 0) {
        state.activeScope = 'custom';
        state.activeSelectedChapterIds = new Set(unitChapterIds);
        state.activeChapterId = unitChapterIds[0];
        state.activeSelectedTopicIds.clear();
        state.activeSelectedSubTopicIds.clear();
      } else {
        state.activeScope = 'book';
        state.activeSelectedChapterIds = new Set(loaded.chapters.map((c) => c.id));
      }
    } else {
      if (state.activeSelectedChapterIds.size === 0 && loaded.chapters[0]) {
        state.activeScope = 'single';
        state.activeChapterId = loaded.chapters[0].id;
        state.activeSelectedChapterIds = new Set([loaded.chapters[0].id]);
      } else if (state.activeSelectedChapterIds.size === 1) {
        state.activeScope = 'single';
        state.activeChapterId = Array.from(state.activeSelectedChapterIds)[0];
      } else {
        state.activeScope = 'custom';
      }
    }
    state.printModalOpen = false;
    state.tab = 'notes';
    state.notesViewMode = 'reader';
    state.notesTopicMode = true;
    state.notesPrintFriendly = true;
    savePrintState(state.print);
    renderApp();
    if (mode === 'download') {
      triggerDirectNotesPdfDownload();
    } else {
      void triggerShareNotesPdf();
    }
  };

  document.getElementById('btnModalExportPdf')?.addEventListener('click', () => {
    void applyPdfBuilderScopeAndExport('download');
  });
  document.getElementById('btnModalSharePdf')?.addEventListener('click', () => {
    void applyPdfBuilderScopeAndExport('share');
  });
  document.getElementById('btnModalSystemPrint')?.addEventListener('click', () => {
    void applyPdfBuilderScopeAndExport('download');
  });

  // Notes Tab: Replace Diagram with NCERT Photo + Exit 1:1 Ruler
  document.getElementById('btnExitRealScale')?.addEventListener('click', () => {
    state.print.realPhysicalScale = false;
    renderApp();
  });
  const filePicker = document.getElementById('hiddenDiagramPicker') as HTMLInputElement | null;
  document.querySelectorAll<HTMLButtonElement>('[data-replace-slot]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeReplaceSlotId = btn.dataset.replaceSlot || null;
      filePicker?.click();
    });
  });
  filePicker?.addEventListener('change', () => {
    const file = filePicker.files?.[0];
    if (!file || !activeReplaceSlotId) return;
    const slot = activeReplaceSlotId;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        state.customDiagramImages.set(slot, reader.result);
        renderApp();
      }
    };
    reader.readAsDataURL(file);
  });

  // Dashboard Upgraded Custom Test Builder Events
  (document.getElementById('dashSubSel') as HTMLSelectElement | null)?.addEventListener('change', (e) => {
    state.builderSubjectId = (e.target as HTMLSelectElement).value;
    state.builderSelectedChapters.clear();
    state.builderChapterSearch = '';
    renderApp();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-diff]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.builderDifficulty = (btn.dataset.diff as DifficultyMode) || 'board';
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-pmode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.builderPracticeMode = (btn.dataset.pmode as PracticeMode) || 'timed';
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-dash-ch-chip]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.dataset.dashChChip || 0);
      if (state.builderSelectedChapters.has(id)) state.builderSelectedChapters.delete(id);
      else state.builderSelectedChapters.add(id);
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-quick-mcq]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.builderMcqCount = Number(btn.dataset.quickMcq || 35);
      renderApp();
    });
  });

  (document.getElementById('dashMcqRange') as HTMLInputElement | null)?.addEventListener('input', (e) => {
    state.builderMcqCount = Number((e.target as HTMLInputElement).value);
    const lbl = document.getElementById('dashMcqVal');
    if (lbl) lbl.textContent = `${state.builderMcqCount} MCQs`;
  });
  (document.getElementById('dashShortRange') as HTMLInputElement | null)?.addEventListener('input', (e) => {
    state.builderShortCount = Number((e.target as HTMLInputElement).value);
    const lbl = document.getElementById('dashShortVal');
    if (lbl) lbl.textContent = String(state.builderShortCount);
  });
  (document.getElementById('dashLongRange') as HTMLInputElement | null)?.addEventListener('input', (e) => {
    state.builderLongCount = Number((e.target as HTMLInputElement).value);
    const lbl = document.getElementById('dashLongVal');
    if (lbl) lbl.textContent = String(state.builderLongCount);
  });
  (document.getElementById('dashTimerRange') as HTMLInputElement | null)?.addEventListener('input', (e) => {
    state.builderDurationMin = Number((e.target as HTMLInputElement).value);
    const lbl = document.getElementById('dashTimerVal');
    if (lbl) lbl.textContent = `${state.builderDurationMin} min`;
  });

  // Compact Dashboard Segmented Tabs, Quick Revision Shortcut & Collapsible Builder
  document.getElementById('btnDashJumpRevision')?.addEventListener('click', async () => {
    state.tab = 'revision';
    warmRevisionAssets(state.qrSubjectId);
    await ensureSubjectLoaded(state.qrSubjectId);
    renderApp();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-dash-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.dashTab;
      if (next === 'board' || next === 'custom') {
        state.dashTab = next;
        renderApp();
      }
    });
  });

  document.getElementById('btnToggleCustomBuilder')?.addEventListener('click', () => {
    state.builderExpanded = !state.builderExpanded;
    renderApp();
  });

  // Dedicated Quick Revision Studio (13 Active-Recall Modes + Diagram Lab + Multi-Topic + Weakness Tracker)
  document.getElementById('btnOpenQrHierarchyPicker')?.addEventListener('click', openQrHierarchySheet);

  // Unified resilient single delegated click & keydown listener on #app for ALL Quick Revision modes, Diagram Quiz (incl. SVG pins & bidirectional label matching), Chapter Quiz, Match Pairs, True/False, Fill Blanks, Sprint, Flashcards, Due Today, Weak Topics, Mistakes & Auto-Play
  const appRootEl = document.getElementById('app');
  if (appRootEl && !qrDelegatedClickBound) {
    qrDelegatedClickBound = true;

    const resetDiagramById = (diagId: string) => {
      if (!diagId) return;
      if (qrDiagWrongResetTimer) {
        window.clearTimeout(qrDiagWrongResetTimer);
        qrDiagWrongResetTimer = null;
      }
      state.qrDiagramRevealed[diagId] = {};
      state.qrDiagramMatchMatched[diagId] = {};
      state.qrDiagramMatchSelectedPin[diagId] = null;
      state.qrDiagramMatchSelectedLabel[diagId] = null;
      state.qrDiagramMatchWrong[diagId] = null;
      state.qrDiagramMatchMistakes[diagId] = 0;
      state.qrDiagramMatchLastMatched[diagId] = null;
      delete state.qrDiagramQuizState[diagId];
      state.qrDiagramLabelAssign[diagId] = {};
      state.qrDiagramLabelSelectedPin[diagId] = null;
      state.qrDiagramLabelChecked[diagId] = false;
      renderApp();
    };

    const resolveDiagramLabelText = (diagId: string, num: number, fallbackText = ''): string => {
      if (fallbackText) return fallbackText;
      const pill = document.querySelector<HTMLElement>(`[data-diag-id="${CSS.escape(diagId)}"][data-diagram-label="${num}"]`);
      const attrTxt = pill?.getAttribute('data-diag-label-text') || '';
      if (attrTxt) return attrTxt;
      return `Pin ${num}`;
    };

    const evaluateDiagramMatchPair = (diagId: string, pinNum: number, labelNum: number, labelText = '') => {
      const pNum = Number(pinNum);
      const lNum = Number(labelNum);
      if (!diagId || !pNum || !lNum) return;
      if (!state.qrDiagramMatchMatched[diagId]) state.qrDiagramMatchMatched[diagId] = {};
      const matchedMap = state.qrDiagramMatchMatched[diagId];
      if (matchedMap[pNum] || matchedMap[lNum]) return;
      if (qrDiagWrongResetTimer) {
        window.clearTimeout(qrDiagWrongResetTimer);
        qrDiagWrongResetTimer = null;
      }
      if (pNum === lNum) {
        matchedMap[lNum] = true;
        state.qrDiagramMatchWrong[diagId] = null;
        state.qrDiagramMatchSelectedPin[diagId] = null;
        state.qrDiagramMatchSelectedLabel[diagId] = null;
        const resolvedTxt = resolveDiagramLabelText(diagId, lNum, labelText);
        const note = getDiagramPartNote(resolvedTxt, state.qrSubjectId, useEnglishFor(state.qrSubjectId));
        state.qrDiagramMatchLastMatched[diagId] = {
          pin: lNum,
          title: note.title || resolvedTxt,
          fn: note.fn,
          examTip: note.examTip,
        };
        recordTodayStudyActivity();
        triggerCompletionPop(ui('Pin Matched!', 'पिन सही मिलान!'));
        renderApp();
      } else {
        state.qrDiagramMatchWrong[diagId] = { pin: pNum, labelNum: lNum };
        state.qrDiagramMatchSelectedPin[diagId] = null;
        state.qrDiagramMatchSelectedLabel[diagId] = null;
        state.qrDiagramMatchMistakes[diagId] = (state.qrDiagramMatchMistakes[diagId] || 0) + 1;
        renderApp();
        qrDiagWrongResetTimer = window.setTimeout(() => {
          qrDiagWrongResetTimer = null;
          const curW = state.qrDiagramMatchWrong[diagId];
          if (curW && Number(curW.pin) === pNum && Number(curW.labelNum) === lNum) {
            state.qrDiagramMatchWrong[diagId] = null;
            renderApp();
          }
        }, 600);
      }
    };

    const evaluateWebMatchAttempt = (round: MatchRoundState, leftId: string, rightId: string) => {
      const normLeft = String(leftId ?? '').trim();
      const normRight = String(rightId ?? '').trim();
      if (!normLeft || !normRight) return;
      if (qrMatchWrongResetTimer) {
        window.clearTimeout(qrMatchWrongResetTimer);
        qrMatchWrongResetTimer = null;
      }
      round.attempts += 1;
      if (normLeft === normRight) {
        const existing = new Set(round.matchedIds.map((id) => String(id ?? '').trim()));
        if (!existing.has(normLeft)) {
          round.matchedIds = [...round.matchedIds.map((id) => String(id ?? '').trim()), normLeft];
        }
        round.selectedLeft = null;
        round.selectedRight = null;
        round.wrongPair = null;
        recordTodayStudyActivity();
        const allDone = round.matchedIds.length >= round.leftItems.length;
        triggerCompletionPop(allDone ? ui('All Pairs Matched!', 'सभी जोड़े सही मिलान!') : ui('Matched!', 'सही मिलान!'));
        renderApp();
      } else {
        round.wrongPair = { left: normLeft, right: normRight };
        round.selectedLeft = null;
        round.selectedRight = null;
        renderApp();
        qrMatchWrongResetTimer = window.setTimeout(() => {
          qrMatchWrongResetTimer = null;
          if (
            state.qrMatch &&
            String(state.qrMatch.wrongPair?.left ?? '').trim() === normLeft &&
            String(state.qrMatch.wrongPair?.right ?? '').trim() === normRight
          ) {
            state.qrMatch.wrongPair = null;
            renderApp();
          }
        }, 600);
      }
    };

    const getQrAutoPlayStream = () => {
      const sub = state.subjectCache.get(state.qrSubjectId);
      const scoped = buildWebOneLiners(state.qrSubjectId, getQrActiveChapters(sub));
      return scoped.length > 0 ? scoped : sub ? buildWebOneLiners(state.qrSubjectId, sub.chapters) : [];
    };

    const submitWebFillBlank = (id: string, pick: string, ans: string, topic: string, chId: number) => {
      const cleaned = pick.trim();
      if (!id || !cleaned || state.qrFbAnswers[id] !== undefined) return;
      state.qrFbAnswers[id] = cleaned;
      const isOk = cleaned.toLowerCase() === ans.trim().toLowerCase();
      recordTopicAttempt(state.qrSubjectId, chId, topic, isOk);
      if (isOk) triggerCompletionPop(ui('Spot On!', 'बिल्कुल सही!'));
      renderApp();
    };

    const rateWebFlashcard = (grade: string, cid: string, topic: string, chId: number) => {
      const status: 'known' | 'revise' = grade === 'hard' || grade === 'revise' ? 'revise' : 'known';
      const sub = state.subjectCache.get(state.qrSubjectId);
      const cards = buildWebMultiChapterFlashcards(state.qrSubjectId, getQrActiveChapters(sub), state.qrSelectedTopic);
      const curCard = cards.find((c) => c.id === cid) || cards[state.qrCardIdx];
      if (cid) {
        const prev = state.quickRev.cardMastery[cid];
        const seedPrev =
          grade === 'easy'
            ? {
                ...(prev || { status: 'known' as const, intervalDays: 3, nextReviewAt: Date.now(), reps: 1, lastReviewedAt: Date.now() }),
                intervalDays: Math.max(3, prev?.intervalDays ?? 3),
              }
            : prev;
        state.quickRev.cardMastery[cid] = scheduleSpacedCard(seedPrev, status, {
          subjectId: state.qrSubjectId,
          chapterId: chId,
          front: curCard?.front,
          back: curCard?.back,
          tag: curCard?.tag,
          topic,
        });
        const dp = getDailyProgressToday();
        dp.cardsReviewed += 1;
        saveQuickRevState(state.quickRev);
        recordTodayStudyActivity();
        if (status === 'known') {
          triggerCompletionPop(
            dp.cardsReviewed === 10
              ? ui('Daily 10-Card Goal Complete!', 'दैनिक 10 कार्ड लक्ष्य पूर्ण!')
              : grade === 'easy'
                ? ui('Easy · Scheduled +7d!', 'आसान · +7 दिन सेट!')
                : ui('Card Mastered!', 'कार्ड याद हो गया!'),
          );
        }
      }
      if (topic) recordTopicAttempt(state.qrSubjectId, chId, topic, status === 'known');
      state.qrCardFlipped = false;
      state.qrCardIdx++;
      renderApp();
    };

    appRootEl.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Enter') return;
      const inp = (ev.target as HTMLElement | null)?.closest('#inputWebFbAnswer') as HTMLInputElement | null;
      if (!inp) return;
      ev.preventDefault();
      submitWebFillBlank(
        inp.getAttribute('data-fb-id') || '',
        inp.value,
        inp.getAttribute('data-fb-ans') || '',
        inp.getAttribute('data-fb-topic') || '',
        Number(inp.getAttribute('data-fb-ch') || state.qrChapterId),
      );
    });

    appRootEl.addEventListener('click', (ev) => {
      const rawNode = ev.target as Node | null;
      const rawTarget = (rawNode && rawNode.nodeType === 3 ? rawNode.parentElement : rawNode) as Element | null;
      if (!rawTarget || typeof rawTarget.closest !== 'function') return;

      // 1. All-Formula Pocket Sheet & Snap-to-Flashcard Quick Revision top triggers
      if (rawTarget.closest('#btnOpenFormulaSheetQr')) {
        const targetSub = ['physics', 'chemistry', 'biology', 'mathematics'].includes(state.qrSubjectId)
          ? state.qrSubjectId
          : 'physics';
        state.formulaSheetSubjectId = targetSub;
        state.formulaSheetUnitId = 'all';
        state.formulaSheetRevealed = {};
        state.formulaSheetModalOpen = true;
        renderApp();
        if (!state.subjectCache.has(targetSub)) {
          void ensureSubjectLoaded(targetSub).then(() => renderApp()).catch(() => undefined);
        }
        return;
      }
      if (rawTarget.closest('#btnOpenSnapFlashcardQrTop') || rawTarget.closest('#btnOpenSnapFlashcardQr')) {
        state.snapFlashcardSubjectId = state.qrSubjectId;
        state.snapFlashcardChapterId = state.qrChapterId || 1;
        state.snapFlashcardStatus = '';
        state.snapFlashcardModalOpen = true;
        renderApp();
        return;
      }

      // 2. All 13 Quick Revision Mode Tabs
      const qrTabBtn = rawTarget.closest('[data-web-qr-tab]') as HTMLElement | null;
      if (qrTabBtn) {
        const next = (qrTabBtn.getAttribute('data-web-qr-tab') as QrMode) || 'flashcards';
        if (state.qrMode === 'sprint' && next !== 'sprint') state.qrSprintHandle = stopQrSprintTimer(state.qrSprintHandle);
        if (state.qrMode === 'autoplay' && next !== 'autoplay') stopQrAutoPlay();
        state.qrMode = next;
        renderApp();
        warmRevisionAssets(state.qrSubjectId);
        if (!state.subjectCache.has(state.qrSubjectId)) {
          void ensureSubjectLoaded(state.qrSubjectId).then(() => renderApp()).catch(() => undefined);
        }
        return;
      }

      // 3. Diagram Quiz Subject Quick Switch, Selector & Mode Switcher
      const diagSubBtn = rawTarget.closest('[data-diag-switch-sub]') as HTMLElement | null;
      if (diagSubBtn) {
        const nextSub = diagSubBtn.getAttribute('data-diag-switch-sub') || 'biology';
        state.qrSubjectId = nextSub;
        state.qrDiagramIdx = 0;
        state.qrSelectedChapters.clear();
        state.qrSelectedTopic = '';
        state.qrDiagramWholeSubject = false;
        renderApp();
        warmRevisionAssets(nextSub);
        if (!state.subjectCache.has(nextSub)) {
          void ensureSubjectLoaded(nextSub).then(() => renderApp()).catch(() => undefined);
        }
        return;
      }
      const diagSelectBtn = rawTarget.closest('[data-diag-select]') as HTMLElement | null;
      if (diagSelectBtn) {
        state.qrDiagramIdx = Number(diagSelectBtn.getAttribute('data-diag-select') || 0);
        renderApp();
        return;
      }
      const diagWholeSubBtn = rawTarget.closest('[data-diag-whole-subject]') as HTMLElement | null;
      if (diagWholeSubBtn) {
        state.qrDiagramWholeSubject = !state.qrDiagramWholeSubject;
        state.qrDiagramIdx = 0;
        renderApp();
        return;
      }
      const diagModeBtn = rawTarget.closest('[data-diag-mode]') as HTMLElement | null;
      if (diagModeBtn) {
        const m = diagModeBtn.getAttribute('data-diag-mode') as DiagramLabMode;
        if (m === 'explore' || m === 'match' || m === 'label' || m === 'quiz') {
          state.qrDiagramMode = m;
          renderApp();
        }
        return;
      }

      // 4. Bidirectional Diagram Pin & Answer Label Matching (SVG pins + slot buttons + answer labels)
      const diagPinEl = rawTarget.closest('[data-diagram-pin]');
      if (diagPinEl) {
        const pinNum = Number(diagPinEl.getAttribute('data-diagram-pin') || 0);
        const host = diagPinEl.closest('[data-diag-id]');
        const diagId = diagPinEl.getAttribute('data-diag-id') || host?.getAttribute('data-diag-id') || '';
        if (!pinNum || !diagId) return;
        if (state.qrDiagramMode === 'explore') {
          state.qrDiagramActivePin[diagId] = pinNum;
          renderApp();
        } else if (state.qrDiagramMode === 'match') {
          const matchedMap = state.qrDiagramMatchMatched[diagId] || {};
          if (matchedMap[pinNum]) return;
          const pendingLabel = state.qrDiagramMatchSelectedLabel[diagId];
          if (pendingLabel) {
            evaluateDiagramMatchPair(diagId, pinNum, pendingLabel);
          } else {
            state.qrDiagramMatchSelectedPin[diagId] = state.qrDiagramMatchSelectedPin[diagId] === pinNum ? null : pinNum;
            state.qrDiagramMatchWrong[diagId] = null;
            renderApp();
          }
        } else if (state.qrDiagramMode === 'label') {
          if (state.qrDiagramLabelChecked[diagId]) return;
          const assign = state.qrDiagramLabelAssign[diagId] || (state.qrDiagramLabelAssign[diagId] = {});
          const cur = state.qrDiagramLabelSelectedPin[diagId] || null;
          if (cur === pinNum && assign[pinNum]) {
            delete assign[pinNum];
            state.qrDiagramLabelSelectedPin[diagId] = null;
          } else {
            state.qrDiagramLabelSelectedPin[diagId] = cur === pinNum ? null : pinNum;
          }
          renderApp();
        }
        return;
      }

      const diagLabelBtn = rawTarget.closest('[data-diagram-label], [data-diag-match-label]') as HTMLElement | null;
      if (diagLabelBtn) {
        const labelNum = Number(
          diagLabelBtn.getAttribute('data-diagram-label') || diagLabelBtn.getAttribute('data-diag-match-label') || 0,
        );
        const host = diagLabelBtn.closest('[data-diag-id]');
        const diagId = diagLabelBtn.getAttribute('data-diag-id') || host?.getAttribute('data-diag-id') || '';
        const labelTxt = diagLabelBtn.getAttribute('data-diag-label-text') || '';
        if (!labelNum || !diagId) return;
        if (state.qrDiagramMode === 'label') {
          if (state.qrDiagramLabelChecked[diagId]) return;
          const pin = state.qrDiagramLabelSelectedPin[diagId];
          if (!pin) return;
          const assign = state.qrDiagramLabelAssign[diagId] || (state.qrDiagramLabelAssign[diagId] = {});
          Object.keys(assign).forEach((k) => {
            if (Number(assign[Number(k)]) === labelNum) delete assign[Number(k)];
          });
          assign[pin] = labelNum;
          state.qrDiagramLabelSelectedPin[diagId] = null;
          renderApp();
          return;
        }
        const matchedMap = state.qrDiagramMatchMatched[diagId] || {};
        if (matchedMap[labelNum]) return;
        const pendingPin = state.qrDiagramMatchSelectedPin[diagId];
        if (pendingPin) {
          evaluateDiagramMatchPair(diagId, pendingPin, labelNum, labelTxt);
        } else {
          state.qrDiagramMatchSelectedLabel[diagId] =
            state.qrDiagramMatchSelectedLabel[diagId] === labelNum ? null : labelNum;
          state.qrDiagramMatchWrong[diagId] = null;
          renderApp();
        }
        return;
      }

      const diagQuizOpt = rawTarget.closest('[data-diag-quiz-opt]') as HTMLElement | null;
      if (diagQuizOpt) {
        const optNum = Number(diagQuizOpt.getAttribute('data-diag-quiz-opt') || 0);
        const targetNum = Number(diagQuizOpt.getAttribute('data-diag-quiz-target') || 0);
        const diagId = diagQuizOpt.getAttribute('data-diag-id') || '';
        const chId = Number(diagQuizOpt.getAttribute('data-diag-ch') || 1);
        const targetText = diagQuizOpt.getAttribute('data-diag-target-text') || `Diagram Part ${targetNum}`;
        const qz = state.qrDiagramQuizState[diagId];
        if (!qz || qz.results[targetNum]) return;
        const isCorrect = optNum === targetNum;
        qz.chosenOpt = optNum;
        qz.results[targetNum] = isCorrect ? 'correct' : 'wrong';
        if (isCorrect) {
          qz.score += 1;
          triggerCompletionPop(ui('Correct Part!', 'सही भाग!'));
        }
        recordTopicAttempt(state.qrSubjectId, chId, `Diagram: ${targetText}`, isCorrect, { lastSource: 'rev' });
        recordTodayStudyActivity();
        renderApp();
        return;
      }
      const btnDiagQuizNext = rawTarget.closest('#btnDiagQuizNext') as HTMLElement | null;
      if (btnDiagQuizNext) {
        const diagId = btnDiagQuizNext.getAttribute('data-diag-id') || '';
        const qz = state.qrDiagramQuizState[diagId];
        if (!qz) return;
        qz.idx += 1;
        qz.chosenOpt = null;
        renderApp();
        return;
      }
      const btnDiagLabelCheck = rawTarget.closest('#btnDiagLabelCheck') as HTMLElement | null;
      if (btnDiagLabelCheck) {
        const diagId = btnDiagLabelCheck.getAttribute('data-diag-id') || '';
        if (!diagId) return;
        const assign = state.qrDiagramLabelAssign[diagId] || {};
        state.qrDiagramLabelChecked[diagId] = true;
        state.qrDiagramLabelSelectedPin[diagId] = null;
        const list = getDiagramEntriesForCurrentScope(useEnglishFor(state.qrSubjectId));
        const dEntry = list.find((d) => d.id === diagId);
        if (dEntry) {
          const labels = buildInteractiveDiagramSvg(dEntry.svgRaw, { mode: 'explore', diagId }).labels;
          labels.forEach((l) => {
            recordTopicAttempt(state.qrSubjectId, dEntry.chapterId, `Diagram: ${l.text}`, assign[l.num] === l.num, {
              lastSource: 'rev',
            });
          });
        }
        const correct = Object.keys(assign).filter((k) => Number(assign[Number(k)]) === Number(k)).length;
        triggerCompletionPop(ui(`${correct} Pin(s) Correct!`, `${correct} पिन सही!`));
        recordTodayStudyActivity();
        renderApp();
        return;
      }
      const btnDiagReset = rawTarget.closest('#btnDiagReset, #btnDiagResetTop, [data-rev-action="diag-reset"]') as HTMLElement | null;
      if (btnDiagReset) {
        resetDiagramById(btnDiagReset.getAttribute('data-diag-id') || '');
        return;
      }
      const btnDiagNext = rawTarget.closest('#btnDiagNext, [data-rev-action="diag-next"]') as HTMLElement | null;
      if (btnDiagNext) {
        const total = Number(btnDiagNext.getAttribute('data-diag-total') || 1);
        state.qrDiagramIdx = (state.qrDiagramIdx + 1) % Math.max(1, total);
        renderApp();
        return;
      }

      // 5. Unified Delegated data-rev-action Dispatcher for ALL Quick Revision Modes
      const revActEl = rawTarget.closest('[data-rev-action]') as HTMLElement | null;
      if (revActEl) {
        const act = revActEl.getAttribute('data-rev-action') || '';
        switch (act) {
          case 'match-shuffle': {
            const sub = state.subjectCache.get(state.qrSubjectId);
            const chs = getQrActiveChapters(sub);
            if (!ensureWebMatchRound(state.qrSubjectId, chs, true) && sub) {
              ensureWebMatchRound(state.qrSubjectId, sub.chapters, true);
            }
            renderApp();
            return;
          }
          case 'match-left': {
            const round = state.qrMatch;
            if (!round) return;
            const lid = String(revActEl.getAttribute('data-match-left') || '').trim();
            if (!lid || round.matchedIds.some((id) => String(id ?? '').trim() === lid)) return;
            const curRight = round.selectedRight !== null ? String(round.selectedRight).trim() : '';
            if (curRight) {
              evaluateWebMatchAttempt(round, lid, curRight);
            } else {
              const curLeft = round.selectedLeft !== null ? String(round.selectedLeft).trim() : '';
              round.selectedLeft = curLeft === lid ? null : lid;
              round.wrongPair = null;
              renderApp();
            }
            return;
          }
          case 'match-right': {
            const round = state.qrMatch;
            if (!round) return;
            const rid = String(revActEl.getAttribute('data-match-right') || '').trim();
            if (!rid || round.matchedIds.some((id) => String(id ?? '').trim() === rid)) return;
            const curLeft = round.selectedLeft !== null ? String(round.selectedLeft).trim() : '';
            if (curLeft) {
              evaluateWebMatchAttempt(round, curLeft, rid);
            } else {
              const curRight = round.selectedRight !== null ? String(round.selectedRight).trim() : '';
              round.selectedRight = curRight === rid ? null : rid;
              round.wrongPair = null;
              renderApp();
            }
            return;
          }
          case 'tf-pick': {
            const id = revActEl.getAttribute('data-tf-id') || '';
            const pick = revActEl.getAttribute('data-tf-pick') === 'true';
            const ans = revActEl.getAttribute('data-tf-ans') === 'true';
            const topic = revActEl.getAttribute('data-tf-topic') || '';
            const chId = Number(revActEl.getAttribute('data-tf-ch') || state.qrChapterId);
            if (!id || state.qrTfAnswers[id] !== undefined) return;
            state.qrTfAnswers[id] = pick;
            recordTopicAttempt(state.qrSubjectId, chId, topic, pick === ans);
            if (pick === ans) triggerCompletionPop(ui('Correct Answer!', 'सही उत्तर!'));
            renderApp();
            return;
          }
          case 'tf-nav': {
            const delta = Number(revActEl.getAttribute('data-tf-nav') || 1);
            const sub = state.subjectCache.get(state.qrSubjectId);
            const scoped = buildWebTrueFalseItems(state.qrSubjectId, getQrActiveChapters(sub), state.qrSelectedTopic);
            const pool = scoped.length > 0 ? scoped : sub ? buildWebTrueFalseItems(state.qrSubjectId, sub.chapters, '') : [];
            const total = Math.max(1, pool.length);
            state.qrTfIdx = (state.qrTfIdx + delta + total) % total;
            renderApp();
            return;
          }
          case 'tf-reset': {
            state.qrTfAnswers = {};
            state.qrTfIdx = 0;
            renderApp();
            return;
          }
          case 'fb-pick': {
            submitWebFillBlank(
              revActEl.getAttribute('data-fb-id') || '',
              revActEl.getAttribute('data-fb-pick') || '',
              revActEl.getAttribute('data-fb-ans') || '',
              revActEl.getAttribute('data-fb-topic') || '',
              Number(revActEl.getAttribute('data-fb-ch') || state.qrChapterId),
            );
            return;
          }
          case 'fb-submit-text': {
            const inp = document.getElementById('inputWebFbAnswer') as HTMLInputElement | null;
            if (!inp) return;
            submitWebFillBlank(
              revActEl.getAttribute('data-fb-id') || '',
              inp.value,
              revActEl.getAttribute('data-fb-ans') || '',
              revActEl.getAttribute('data-fb-topic') || '',
              Number(revActEl.getAttribute('data-fb-ch') || state.qrChapterId),
            );
            return;
          }
          case 'fb-nav': {
            const delta = Number(revActEl.getAttribute('data-fb-nav') || 1);
            const sub = state.subjectCache.get(state.qrSubjectId);
            const scoped = buildWebFillBlankItems(state.qrSubjectId, getQrActiveChapters(sub), state.qrSelectedTopic);
            const pool = scoped.length > 0 ? scoped : sub ? buildWebFillBlankItems(state.qrSubjectId, sub.chapters, '') : [];
            const total = Math.max(1, pool.length);
            state.qrFbIdx = (state.qrFbIdx + delta + total) % total;
            renderApp();
            return;
          }
          case 'fb-reset': {
            state.qrFbAnswers = {};
            state.qrFbIdx = 0;
            renderApp();
            return;
          }
          case 'cq-pick': {
            if (!state.chapterQuiz) return;
            const optIdx = Number(revActEl.getAttribute('data-cq-pick'));
            if (!Number.isFinite(optIdx)) return;
            evaluateChapterQuizPick(state.chapterQuiz, state.chapterQuiz.idx, optIdx);
            renderApp();
            return;
          }
          case 'cq-jump': {
            if (!state.chapterQuiz) return;
            state.chapterQuiz.idx = Number(revActEl.getAttribute('data-cq-jump') || 0);
            renderApp();
            return;
          }
          case 'cq-prev': {
            if (!state.chapterQuiz || state.chapterQuiz.idx <= 0) return;
            state.chapterQuiz.idx -= 1;
            renderApp();
            return;
          }
          case 'cq-next': {
            if (!state.chapterQuiz) return;
            if (state.chapterQuiz.idx < state.chapterQuiz.questions.length - 1) {
              state.chapterQuiz.idx += 1;
              renderApp();
            }
            return;
          }
          case 'cq-finish': {
            if (!state.chapterQuiz) return;
            finalizeChapterQuizSession(state.chapterQuiz);
            renderApp();
            return;
          }
          case 'cq-retake': {
            const cur = state.chapterQuiz;
            if (!cur) return;
            const fullSub = state.subjectCache.get(cur.subjectId);
            const ch = fullSub?.chapters.find((c) => c.id === cur.chapterId);
            if (!ch) return;
            if (state.ttsActiveSource === 'chapter_quiz') stopSpeechReadAloud(true);
            state.chapterQuiz = buildChapter10QuestionQuiz(cur.subjectId, ch);
            renderApp();
            return;
          }
          case 'cq-next-ch': {
            const nextSub = revActEl.getAttribute('data-cq-next-sub') || state.chapterQuiz?.subjectId || state.activeSubjectId;
            const nextCh = Number(revActEl.getAttribute('data-cq-next-ch') || 1);
            void openChapterQuiz(nextSub, nextCh, state.chapterQuizModalOpen);
            return;
          }
          case 'cq-filter': {
            if (!state.chapterQuiz) return;
            state.chapterQuiz.reviewFilter = revActEl.getAttribute('data-cq-review-filter') === 'missed' ? 'missed' : 'all';
            renderApp();
            return;
          }
          case 'cq-listen': {
            if (state.ttsPlaying && state.ttsActiveSource === 'chapter_quiz') {
              stopSpeechReadAloud();
              return;
            }
            const cur = state.chapterQuiz;
            if (!cur) return;
            const q = cur.questions[cur.idx];
            if (!q) return;
            const answered = cur.answers[cur.idx] !== undefined;
            const speech = answered
              ? `${q.question}. ${q.explanation}`
              : `${q.question}. ${q.options.map((o, i) => `Option ${['A', 'B', 'C', 'D'][i] || i + 1}: ${o}`).join('. ')}`;
            const lang = cur.isUrdu ? 'ur-PK' : useEnglishFor(cur.subjectId) ? 'en-IN' : 'hi-IN';
            speakTextOffline(speech, lang, 'chapter_quiz');
            return;
          }
          case 'sprint-start': {
            const chIds = state.qrSelectedChapters.size > 0 ? Array.from(state.qrSelectedChapters) : [state.qrChapterId];
            if (examLockCurrentlyEntered) exitExamLockShield();
            void startWebRapidFireSprint(state.qrSubjectId, chIds);
            return;
          }
          case 'sprint-cancel': {
            state.qrSprintHandle = stopQrSprintTimer(state.qrSprintHandle);
            state.qrSprint = null;
            exitExamLockShield();
            renderApp();
            return;
          }
          case 'sprint-next': {
            if (!state.qrSprint) return;
            if (state.qrSprint.idx + 1 < state.qrSprint.mcqs.length) {
              state.qrSprint.idx++;
              renderApp();
            } else {
              finishWebRapidFireSprint();
            }
            return;
          }
          case 'sprint-opt': {
            const sp = state.qrSprint;
            if (!sp || sp.finished || sp.answers[sp.idx] !== undefined) return;
            const oi = Number(revActEl.getAttribute('data-web-qr-sprint-opt'));
            sp.answers[sp.idx] = oi;
            const curM = sp.mcqs[sp.idx];
            const sub = state.subjectCache.get(sp.subjectId);
            const chObj = sub?.chapters.find((c) => c.id === (curM.chapterId || sp.chapterId));
            const useEnSp = useEnglishFor(sp.subjectId);
            if (chObj) {
              const inferred = inferTopicForText(chObj, resolveMcqQuestion(curM, useEnSp), useEnSp, sp.idx);
              recordTopicAttempt(sp.subjectId, chObj.id, inferred, oi === curM.correctIndex);
            }
            if (oi !== curM.correctIndex) {
              recordQuickRevMistake(sp.subjectId, curM.chapterId || sp.chapterId, curM);
            } else {
              clearQuickRevMistake(`${sp.subjectId}_${curM.chapterId || 1}_${hashStr(curM.question.slice(0, 80))}`);
              triggerCompletionPop(ui('Correct!', 'सही उत्तर!'));
            }
            renderApp();
            return;
          }
          case 'fc-flip': {
            const shell = document.getElementById('webQrSwipeShell');
            const handledAt = Number(shell?.dataset.justHandledAt || 0);
            if (revActEl.id === 'webQrFlipCard' && Date.now() - handledAt < 280) return;
            state.qrCardFlipped = !state.qrCardFlipped;
            const cardEl = document.getElementById('webQrFlipCard');
            if (cardEl) {
              cardEl.classList.toggle('flipped', state.qrCardFlipped);
              const cid = cardEl.getAttribute('data-card-id') || revActEl.getAttribute('data-card-id') || '';
              if (cid && state.qrCardFlipped) recordSeenItem(`fc_${state.qrSubjectId}`, cid);
            }
            return;
          }
          case 'fc-rate': {
            const grade = revActEl.getAttribute('data-fc-grade') || revActEl.getAttribute('data-web-qr-rate') || 'good';
            const cid = revActEl.getAttribute('data-web-qr-card') || '';
            const topic = revActEl.getAttribute('data-web-qr-topic') || '';
            const chId = Number(revActEl.getAttribute('data-web-qr-ch') || state.qrChapterId);
            rateWebFlashcard(grade, cid, topic, chId);
            return;
          }
          case 'fc-nav': {
            const delta = Number(revActEl.getAttribute('data-web-qr-nav') || 1);
            const sub = state.subjectCache.get(state.qrSubjectId);
            const total = Math.max(1, buildWebMultiChapterFlashcards(state.qrSubjectId, getQrActiveChapters(sub), state.qrSelectedTopic).length);
            state.qrCardIdx = (state.qrCardIdx + delta + total) % total;
            state.qrCardFlipped = false;
            renderApp();
            return;
          }
          case 'fc-deck': {
            state.qrBioDefsOnly = revActEl.getAttribute('data-qr-deck-mode') === 'bio_defs';
            state.qrCardIdx = 0;
            state.qrCardFlipped = false;
            renderApp();
            return;
          }
          case 'fc-filter': {
            state.qrFcFilter = (revActEl.getAttribute('data-qr-fc-filter') as 'all' | 'unseen' | 'revise' | 'known') || 'all';
            state.qrCardIdx = 0;
            state.qrCardFlipped = false;
            renderApp();
            return;
          }
          case 'fc-shuffle': {
            state.qrFcShuffleSeed = Date.now();
            state.qrCardIdx = 0;
            state.qrCardFlipped = false;
            renderApp();
            return;
          }
          case 'fc-reset-seen': {
            resetSeenHistoryForScope(`fc_${state.qrSubjectId}::`);
            state.qrCardIdx = 0;
            state.qrCardFlipped = false;
            renderApp();
            return;
          }
          case 'due-flip': {
            const shell = document.getElementById('webQrDueSwipeShell');
            const handledAt = Number(shell?.dataset.justHandledAt || 0);
            if (revActEl.id === 'webQrDueFlipCard' && Date.now() - handledAt < 280) return;
            state.qrDueFlipped = !state.qrDueFlipped;
            document.getElementById('webQrDueFlipCard')?.classList.toggle('flipped', state.qrDueFlipped);
            return;
          }
          case 'due-rate': {
            const grade = revActEl.getAttribute('data-due-grade') || revActEl.getAttribute('data-due-rate') || 'good';
            const status: 'known' | 'revise' = grade === 'hard' || grade === 'revise' ? 'revise' : 'known';
            const kind = revActEl.getAttribute('data-due-kind') || 'card';
            const id = revActEl.getAttribute('data-due-id') || '';
            const subId = revActEl.getAttribute('data-due-sub') || state.qrSubjectId;
            const chId = Number(revActEl.getAttribute('data-due-ch') || 1);
            const topic = revActEl.getAttribute('data-due-topic') || '';
            if (kind === 'mistake') {
              if (status === 'known') clearQuickRevMistake(id);
            } else if (id) {
              const prev = state.quickRev.cardMastery[id];
              const seedPrev =
                grade === 'easy'
                  ? {
                      ...(prev || { status: 'known' as const, intervalDays: 3, nextReviewAt: Date.now(), reps: 1, lastReviewedAt: Date.now() }),
                      intervalDays: Math.max(3, prev?.intervalDays ?? 3),
                    }
                  : prev;
              state.quickRev.cardMastery[id] = scheduleSpacedCard(seedPrev, status);
            }
            const dp = getDailyProgressToday();
            dp.cardsReviewed += 1;
            saveQuickRevState(state.quickRev);
            recordTodayStudyActivity();
            if (status === 'known') triggerCompletionPop(ui('Review Complete!', 'रिवीज़न पूर्ण!'));
            if (topic) recordTopicAttempt(subId, chId, topic, status === 'known');
            state.qrDueFlipped = false;
            if (status === 'revise') state.qrDueIdx++;
            renderApp();
            return;
          }
          case 'due-nav': {
            const delta = Number(revActEl.getAttribute('data-due-nav') || 1);
            const total = Math.max(1, buildDueTodayQueue().length);
            state.qrDueIdx = (state.qrDueIdx + delta + total) % total;
            state.qrDueFlipped = false;
            renderApp();
            return;
          }
          case 'drill-topic': {
            const topic = revActEl.getAttribute('data-drill-topic') || '';
            const mode = (revActEl.getAttribute('data-drill-mode') as QrMode) || 'flashcards';
            state.qrSelectedTopic = topic;
            state.qrMode = mode;
            state.qrCardIdx = 0;
            state.qrCardFlipped = false;
            state.qrTfIdx = 0;
            state.qrFbIdx = 0;
            renderApp();
            return;
          }
          case 'clear-multi-topics': {
            state.qrSelectedTopicIds.clear();
            state.qrSelectedSubTopicIds.clear();
            state.qrCardIdx = 0;
            state.qrTfIdx = 0;
            state.qrFbIdx = 0;
            state.qrMatch = null;
            renderApp();
            return;
          }
          case 'clear-topic': {
            state.qrSelectedTopic = '';
            state.qrCardIdx = 0;
            state.qrTfIdx = 0;
            state.qrFbIdx = 0;
            renderApp();
            return;
          }
          case 'mistake-reveal': {
            const id = revActEl.getAttribute('data-web-qr-reveal') || '';
            state.qrDrillRevealed[id] = !state.qrDrillRevealed[id];
            renderApp();
            return;
          }
          case 'mistake-master': {
            clearQuickRevMistake(revActEl.getAttribute('data-web-qr-master') || '');
            triggerCompletionPop(ui('Mistake Mastered!', 'त्रुटि सुधार पूर्ण!'));
            renderApp();
            return;
          }
          case 'mistake-clear-all': {
            state.quickRev.mistakes = [];
            saveQuickRevState(state.quickRev);
            renderApp();
            return;
          }
          case 'autoplay-toggle': {
            const stream = getQrAutoPlayStream();
            if (state.qrAutoPlayRunning) stopQrAutoPlay();
            else startQrAutoPlay(stream);
            renderApp();
            return;
          }
          case 'autoplay-voice': {
            state.qrAutoPlayVoice = !state.qrAutoPlayVoice;
            if (!state.qrAutoPlayVoice) {
              stopSpeechReadAloud();
            } else {
              const stream = getQrAutoPlayStream();
              speakAutoPlayItem(stream[state.qrAutoPlayIdx % Math.max(1, stream.length)]);
            }
            renderApp();
            return;
          }
          case 'autoplay-nav': {
            const delta = Number(revActEl.getAttribute('data-autoplay-nav') || 1);
            const stream = getQrAutoPlayStream();
            const total = Math.max(1, stream.length);
            state.qrAutoPlayIdx = (state.qrAutoPlayIdx + delta + total) % total;
            if (state.qrAutoPlayVoice) speakAutoPlayItem(stream[state.qrAutoPlayIdx]);
            renderApp();
            return;
          }
          case 'autoplay-speed': {
            state.qrAutoPlaySpeedMs = Number(revActEl.getAttribute('data-autoplay-speed') || 4000);
            if (state.qrAutoPlayRunning) startQrAutoPlay(getQrAutoPlayStream());
            renderApp();
            return;
          }
        }
      }
    });
  }

  // Flashcard search input (IME-safe partial #qrFcDeckArea update preserves keyboard & cursor)
  const qrFcSearchInput = document.getElementById('inputQrFcSearch') as HTMLInputElement | null;
  if (qrFcSearchInput) {
    bindImeSafeSearchInput(qrFcSearchInput, (val) => {
      state.qrFcSearch = val;
      state.qrCardIdx = 0;
      state.qrCardFlipped = false;
      const deckArea = document.getElementById('qrFcDeckArea');
      const fullSub = state.subjectCache.get(state.qrSubjectId);
      if (deckArea && fullSub) {
        const activeChs = getQrActiveChapters(fullSub);
        const nextCards = buildWebMultiChapterFlashcards(state.qrSubjectId, activeChs, state.qrSelectedTopic);
        const nextKnown = nextCards.filter((c) => state.quickRev.cardMastery[c.id]?.status === 'known').length;
        const dueCount = buildDueTodayQueue().length;
        deckArea.innerHTML = renderWebQrFlashcardDeckHtml(nextCards, nextKnown, dueCount, isUrduSubjectId(state.qrSubjectId));
        attachSwipeableFlashcard(
          document.getElementById('webQrSwipeShell'),
          () => {
            state.qrCardFlipped = !state.qrCardFlipped;
            const cardEl = document.getElementById('webQrFlipCard');
            if (cardEl) {
              cardEl.classList.toggle('flipped', state.qrCardFlipped);
              const cid = cardEl.dataset.cardId || '';
              if (cid && state.qrCardFlipped) recordSeenItem(`fc_${state.qrSubjectId}`, cid);
            }
          },
          () => document.querySelector<HTMLButtonElement>('[data-web-qr-rate="revise"]')?.click(),
          () => document.querySelector<HTMLButtonElement>('[data-web-qr-rate="known"]')?.click(),
        );
        deckArea.querySelectorAll<HTMLButtonElement>('[data-delete-snap-card]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const delId = btn.dataset.deleteSnapCard || '';
            state.customFlashcards = state.customFlashcards.filter((c) => c.id !== delId);
            saveCustomSnapFlashcards(state.customFlashcards);
            renderApp();
          });
        });
        document.getElementById('btnQrListenCard')?.addEventListener('click', () => {
          if (state.ttsPlaying && state.ttsActiveSource === 'flashcard') {
            stopSpeechReadAloud();
            return;
          }
          const card = nextCards[state.qrCardIdx] || nextCards[0];
          if (card) {
            const lang = isUrduSubjectId(state.qrSubjectId) ? 'ur-PK' : useEnglishFor(state.qrSubjectId) ? 'en-IN' : 'hi-IN';
            speakTextOffline(`${card.front}. ${card.back}`, lang, 'flashcard');
          }
        });
        document.getElementById('btnQrCycleTtsSpeed')?.addEventListener('click', () => {
          const rates = [0.85, 1.0, 1.25, 1.5];
          const idx = rates.findIndex((r) => Math.abs(r - state.settings.ttsSpeechRate) < 0.05);
          setTtsSpeechRate(rates[(idx + 1) % rates.length]);
        });
      } else {
        const pos = qrFcSearchInput.selectionStart ?? val.length;
        renderApp();
        const ref = document.getElementById('inputQrFcSearch') as HTMLInputElement | null;
        if (ref) {
          ref.focus({ preventScroll: true });
          try {
            ref.setSelectionRange(pos, pos);
          } catch {
            // ignore
          }
        }
      }
    });
  }

  // 1-Page Exam-Morning Last-Hour Sheet A4 Print / PDF Export
  document.getElementById('btnPrintLastHourSheet')?.addEventListener('click', () => {
    const fullSub = state.subjectCache.get(state.qrSubjectId);
    if (!fullSub) return;
    const isUr = isUrduSubjectId(state.qrSubjectId);
    const useEn = useEnglishFor(state.qrSubjectId);
    const digests = buildLastHourSubjectDigest(fullSub.chapters, useEn);
    const subLabel = formatSubjectDisplayName(fullSub);
    const printableHtml = buildLastHourA4PrintHtml(subLabel, digests, state.settings.studyMedium === 'en', isUr);
    const bridge = getNativeBridge();
    if (bridge && typeof bridge.saveSilentPdf === 'function') {
      try {
        bridge.saveSilentPdf(printableHtml, `AbhyasOS_LastHour_${state.qrSubjectId}.pdf`);
        return;
      } catch {
        // fall through to window.print
      }
    }
    const host = document.getElementById('printPaperHost');
    if (host) {
      host.innerHTML = printableHtml.replace(/^[\s\S]*?<body[^>]*>/i, '').replace(/<\/body>[\s\S]*$/i, '');
      document.body.classList.add('printing-test-paper');
      const cleanup = () => {
        document.body.classList.remove('printing-test-paper');
        window.removeEventListener('afterprint', cleanup);
      };
      window.addEventListener('afterprint', cleanup);
      window.setTimeout(() => {
        triggerNativeOrBrowserPrint(`AbhyasOS_LastHour_${state.qrSubjectId}`);
        window.setTimeout(cleanup, 1200);
      }, 80);
    }
  });

  document.querySelectorAll<HTMLButtonElement>('[data-dash-act]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const act = btn.dataset.dashAct;
      const bSub = state.subjectsIndex.find((s) => s.id === state.builderSubjectId);
      if (act === 'toggle-medium') {
        state.settings.studyMedium = state.settings.studyMedium === 'en' ? 'hi' : 'en';
        saveSettings(state.settings);
        renderApp();
      } else if (act === 'open-share-apk') {
        state.shareApkStatusText = '';
        state.shareApkModalOpen = true;
        renderApp();
      } else if (act === 'ch-select-all') {
        state.builderSelectedChapters.clear();
        (bSub?.chapterSummaries || []).forEach((c) => state.builderSelectedChapters.add(c.id));
        renderApp();
      } else if (act === 'ch-select-weak') {
        state.builderSelectedChapters.clear();
        Object.values(state.analytics.chapterStats || {}).forEach((st) => {
          if (st.subjectId === state.builderSubjectId && st.total > 0 && st.correct / st.total < 0.75) {
            state.builderSelectedChapters.add(st.chapterId);
          }
        });
        if (state.builderSelectedChapters.size === 0 && bSub) {
          bSub.chapterSummaries.slice(0, 3).forEach((c) => state.builderSelectedChapters.add(c.id));
        }
        renderApp();
      } else if (act === 'ch-clear') {
        state.builderSelectedChapters.clear();
        renderApp();
      } else if (act === 'apply-board-preset') {
        const bp = getBoardBlueprint(state.builderSubjectId);
        state.builderMcqCount = bp.mcqTotal;
        state.builderShortCount = bp.shortTotal;
        state.builderLongCount = bp.longTotal;
        state.builderDurationMin = bp.durationMin;
        state.builderSelectedChapters.clear();
        renderApp();
      } else if (act === 'start-custom-test') {
        const bp = getBoardBlueprint(state.builderSubjectId);
        const matchesOfficial =
          state.builderMcqCount >= bp.mcqTotal && state.builderSelectedChapters.size === 0;
        await startCustomTest(
          state.builderSubjectId,
          Array.from(state.builderSelectedChapters),
          state.builderMcqCount,
          state.builderShortCount,
          state.builderLongCount,
          state.builderDurationMin,
          matchesOfficial,
          undefined,
          state.builderDifficulty,
          state.builderPracticeMode,
        );
      } else if (act === 'export-custom-pdf') {
        const bp = getBoardBlueprint(state.builderSubjectId);
        const matchesOfficial =
          state.builderMcqCount >= bp.mcqTotal && state.builderSelectedChapters.size === 0;
        const session = await buildQuestionPoolSession(
          state.builderSubjectId,
          Array.from(state.builderSelectedChapters),
          state.builderMcqCount,
          state.builderShortCount,
          state.builderLongCount,
          state.builderDurationMin,
          matchesOfficial,
          state.builderDifficulty,
          state.builderPracticeMode,
        );
        printTestSessionAsA4Paper(session);
      } else if (act === 'launch-official-latest') {
        const paperId = btn.dataset.paperId || 'bseb-biology-2026';
        await ensureModelPapersLoaded();
        await startModelPaper(paperId);
      } else if (act === 'browse-official-sets') {
        state.testHubSubjectId = state.boardSubId || 'biology';
        state.testHubSubTab = 'models';
        state.testHubSelectedChapters.clear();
        state.activeTest = null;
        state.tab = 'tests';
        await ensureModelPapersLoaded();
        renderApp();
      } else if (act === 'launch-pyq-vvi') {
        const subId = btn.dataset.sub || state.boardSubId || 'biology';
        await startCustomTest(subId, [], 30, 8, 3, 45, false, undefined, 'vvi', 'instant');
      } else if (act === 'launch-pyq-unique') {
        const subId = btn.dataset.sub || state.boardSubId || 'biology';
        await startCustomTest(subId, [], 35, 6, 2, 45, false, undefined, 'ncert', 'instant');
      } else if (act === 'launch-expected-2027') {
        const subId = btn.dataset.sub || state.boardSubId || 'biology';
        await ensureModelPapersLoaded();
        await startModelPaper(`bseb-${subId}-2027`);
      } else if (act === 'quick-2026') {
        await startModelPaper('bseb-biology-2027');
      } else if (act === 'resume-test' && state.analytics.resumableTest) {
        state.activeTest = state.analytics.resumableTest;
        state.cbtChoiceNotice = '';
        state.activeSection = 'A';
        state.tab = 'tests';
        startCbtTimer();
        renderApp();
      } else if (act === 'discard-resume') {
        state.analytics.resumableTest = null;
        persistAnalytics();
        renderApp();
      }
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-open-notes-sub]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const subId = btn.dataset.openNotesSub || 'biology';
      const chId = Number(btn.dataset.openNotesCh || 1);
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

  document.querySelectorAll<HTMLButtonElement>('[data-open-rev-sub]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const subId = btn.dataset.openRevSub || 'biology';
      const chId = Number(btn.dataset.openRevCh || 1);
      state.qrSubjectId = subId;
      state.qrChapterId = chId;
      state.qrMode = 'rapid_sheet';
      state.activeTest = null;
      warmRevisionAssets(subId);
      await ensureSubjectLoaded(subId);
      state.tab = 'revision';
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-quick-model-sub]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const subId = btn.dataset.quickModelSub || 'biology';
      state.testHubSubjectId = subId;
      state.testHubPanel = 'series';
      state.testHubSubTab = 'setup2027';
      state.testHubSelectedChapters.clear();
      state.activeTest = null;
      state.tab = 'tests';
      await ensureModelPapersLoaded();
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-practice-sub]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const subId = btn.dataset.practiceSub || 'biology';
      const chId = Number(btn.dataset.practiceCh || 1);
      await startCustomTest(subId, [chId], 20, 5, 2, 35, false, undefined, 'vvi', 'instant');
    });
  });

  // Subject-First Progressive Test Hub Events
  document.querySelectorAll<HTMLButtonElement>('[data-open-test-sub]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const subId = btn.dataset.openTestSub || 'biology';
      state.testHubSubjectId = subId;
      state.testHubPanel = 'practice';
      state.testHubSubTab = 'setup2027';
      state.testHubScopeOpen = false;
      state.testHubSelectedChapters.clear();
      state.testHubSelectedTopicIds.clear();
      state.testHubSelectedSubTopicIds.clear();
      state.testHubExpandedUnits.clear();
      await Promise.all([
        ensureModelPapersLoaded(),
        ensureSubjectLoaded(subId),
        ensurePracticeExtraBankLoaded(subId),
        ensureTopicTaxonomyLoaded(),
      ]);
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-test-hub-panel]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextPanel = btn.dataset.testHubPanel === 'series' ? 'series' : 'practice';
      state.testHubPanel = nextPanel;
      renderApp();
    });
  });

  document.getElementById('btnTestBackSubjects')?.addEventListener('click', () => {
    state.testHubSubjectId = null;
    state.testHubSelectedChapters.clear();
    state.testHubSelectedTopicIds.clear();
    state.testHubSelectedSubTopicIds.clear();
    renderApp();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-toggle-hub-unit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const uid = btn.dataset.toggleHubUnit || '';
      if (state.testHubExpandedUnits.has(uid)) state.testHubExpandedUnits.delete(uid);
      else state.testHubExpandedUnits.add(uid);
      rerenderPreservingScroll('.test-scope-scroll');
    });
  });

  document.querySelectorAll<HTMLInputElement>('.hub-unit-check').forEach((cb) => {
    cb.addEventListener('change', () => {
      const uid = cb.dataset.hubUnit || '';
      const subId = state.testHubSubjectId || state.activeSubjectId;
      const sub = state.subjectsIndex.find((s) => s.id === subId);
      if (!sub) return;
      const next = compactHierarchySelectionForApply(
        state.topicTaxonomy,
        subId,
        toggleHierarchyNodeSelection(
          state.topicTaxonomy,
          subId,
          sub.units,
          {
            selectedChapterIds: Array.from(state.testHubSelectedChapters),
            selectedTopicIds: Array.from(state.testHubSelectedTopicIds),
            selectedSubTopicIds: Array.from(state.testHubSelectedSubTopicIds),
          },
          { kind: 'unit', unitId: uid, checked: cb.checked },
        ),
      );
      state.testHubSelectedChapters = new Set(next.selectedChapterIds);
      state.testHubSelectedTopicIds = new Set(next.selectedTopicIds);
      state.testHubSelectedSubTopicIds = new Set(next.selectedSubTopicIds);
      rerenderPreservingScroll('.test-scope-scroll');
    });
  });

  document.querySelectorAll<HTMLInputElement>('.hub-ch-check').forEach((cb) => {
    cb.addEventListener('change', () => {
      const cid = Number(cb.value);
      const subId = state.testHubSubjectId || state.activeSubjectId;
      const sub = state.subjectsIndex.find((s) => s.id === subId);
      if (!sub) return;
      const next = compactHierarchySelectionForApply(
        state.topicTaxonomy,
        subId,
        toggleHierarchyNodeSelection(
          state.topicTaxonomy,
          subId,
          sub.units,
          {
            selectedChapterIds: Array.from(state.testHubSelectedChapters),
            selectedTopicIds: Array.from(state.testHubSelectedTopicIds),
            selectedSubTopicIds: Array.from(state.testHubSelectedSubTopicIds),
          },
          { kind: 'chapter', chapterId: cid, checked: cb.checked },
        ),
      );
      state.testHubSelectedChapters = new Set(next.selectedChapterIds);
      state.testHubSelectedTopicIds = new Set(next.selectedTopicIds);
      state.testHubSelectedSubTopicIds = new Set(next.selectedSubTopicIds);
      rerenderPreservingScroll('.test-scope-scroll');
    });
  });

  document.getElementById('btnOpenTestsHierarchyPicker')?.addEventListener('click', openTestsHierarchySheet);
  document.getElementById('btnClearTestsMultiTopics')?.addEventListener('click', () => {
    state.testHubSelectedTopicIds.clear();
    state.testHubSelectedSubTopicIds.clear();
    renderApp();
  });

  document.getElementById('btnToggleTestScope')?.addEventListener('click', () => {
    state.testHubScopeOpen = !state.testHubScopeOpen;
    renderApp();
  });

  document.getElementById('btnHubSelectAllCh')?.addEventListener('click', () => {
    state.testHubSelectedChapters.clear();
    state.testHubSelectedTopicIds.clear();
    state.testHubSelectedSubTopicIds.clear();
    state.testHubScopeOpen = false;
    renderApp();
  });

  document.getElementById('btnHubSelectEveryCh')?.addEventListener('click', () => {
    const sub = state.subjectsIndex.find((s) => s.id === state.testHubSubjectId);
    if (!sub) return;
    sub.chapterSummaries.forEach((c) => state.testHubSelectedChapters.add(c.id));
    renderApp();
  });

  document.getElementById('btnHubClearCh')?.addEventListener('click', () => {
    state.testHubSelectedChapters.clear();
    state.testHubSelectedTopicIds.clear();
    state.testHubSelectedSubTopicIds.clear();
    renderApp();
  });

  document.getElementById('btnHubResumeTest')?.addEventListener('click', () => {
    if (!state.analytics.resumableTest) return;
    state.activeTest = state.analytics.resumableTest;
    state.activeSection = 'A';
    renderApp();
    if (state.activeTest.practiceMode === 'timed' && state.activeTest.durationMinutes > 0) startCbtTimer();
  });

  document.getElementById('btnHubLaunchBoard')?.addEventListener('click', async () => {
    const subId = state.testHubSubjectId || 'biology';
    const sub = state.subjectsIndex.find((s) => s.id === subId);
    const bp = getBoardBlueprint(subId);
    const chIds = Array.from(state.testHubSelectedChapters);
    const topicIds = Array.from(state.testHubSelectedTopicIds);
    const subTopicIds = Array.from(state.testHubSelectedSubTopicIds);
    const topicSuffix =
      topicIds.length + subTopicIds.length > 0 ? ` · ${topicIds.length + subTopicIds.length} Topics` : '';
    const title = chIds.length
      ? `BSEB Board Pattern Mock — ${sub?.nameHindi || subId} (${chIds.length} Ch${topicSuffix})`
      : `AbhyasOS ${resolveActiveExamYear()} Full Board Exam — ${sub?.nameHindi || subId} (${bp.totalMarks}M · 3h 15m)`;
    await startCustomTest(
      subId,
      chIds,
      bp.mcqTotal,
      bp.shortTotal,
      bp.longTotal,
      bp.durationMin,
      true,
      title,
      'board',
      'timed',
      topicIds,
      subTopicIds,
    );
  });

  // Smart Test Builder controls (1-Tap Presets, Difficulty Pills, Format, Grading, Count, Timer)
  document.querySelectorAll<HTMLButtonElement>('[data-sb-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = btn.dataset.sbPreset as '' | 'weak' | 'unseen' | 'board_vvi' | 'blitz';
      state.testBuilderPreset = state.testBuilderPreset === p ? '' : p;
      if (state.testBuilderPreset === 'blitz') {
        state.testBuilderTimer = 'custom_15';
        state.targetDailyGoal = 20;
      } else if (state.testBuilderPreset === 'board_vvi') {
        state.targetLayerMode = 'progressive';
        state.targetActiveLayer = 3;
      }
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-sb-layer]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const v = btn.dataset.sbLayer || '1';
      state.testBuilderPreset = '';
      if (v === 'blend') {
        state.targetLayerMode = 'blend';
      } else {
        const n = Number(v);
        if (n === 1 || n === 2 || n === 3 || n === 4) {
          state.targetLayerMode = 'progressive';
          state.targetActiveLayer = n;
        }
      }
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-sb-format]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const f = btn.dataset.sbFormat as 'mcq' | 'mcq_ar' | 'full_subj';
      if (f === 'mcq' || f === 'mcq_ar' || f === 'full_subj') {
        state.testBuilderFormat = f;
        renderApp();
      }
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-sb-grading]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.testBuilderGrading = btn.dataset.sbGrading === 'exam' ? 'exam' : 'instant';
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-sb-timer]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tVal = btn.dataset.sbTimer as 'auto' | 'custom_15' | 'custom_30' | 'custom_60' | 'untimed';
      state.testBuilderTimer = tVal || 'auto';
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-target-goal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const g = Number(btn.dataset.targetGoal || 20);
      state.targetDailyGoal = g;
      state.settings.dailyTargetGoal = g;
      saveSettings(state.settings);
      renderApp();
    });
  });

  document.querySelectorAll<HTMLInputElement>('[data-blend-layer]').forEach((inp) => {
    inp.addEventListener('input', () => {
      const key = inp.dataset.blendLayer as 'l1' | 'l2' | 'l3' | 'l4';
      const val = Number(inp.value || 0);
      if (key in state.targetBlend) {
        state.targetBlend[key] = val;
        renderApp();
      }
    });
  });

  document.getElementById('btnLaunchLayeredTarget')?.addEventListener('click', async () => {
    const subId = state.testHubSubjectId || 'biology';
    await launchLayeredTargetPractice(
      subId,
      Array.from(state.testHubSelectedChapters),
      Array.from(state.testHubSelectedTopicIds),
      Array.from(state.testHubSelectedSubTopicIds),
    );
  });

  document.getElementById('btnGoLiveSelectedSection')?.addEventListener('click', async () => {
    const subId = state.testHubSubjectId || 'biology';
    const subObj = state.subjectsIndex.find((s) => s.id === subId);
    const chIds = Array.from(state.testHubSelectedChapters);
    const goal = Math.max(10, Math.min(70, state.targetDailyGoal || 20));
    const durMins =
      state.testBuilderTimer === 'custom_15'
        ? 15
        : state.testBuilderTimer === 'custom_30'
          ? 30
          : state.testBuilderTimer === 'custom_60'
            ? 60
            : Math.max(15, Math.round(goal * 1.2));
    const subLbl = subObj ? formatSubjectDisplayName(subObj) : subId.toUpperCase();
    const chTag = chIds.length > 0 ? `Ch ${chIds.slice(0, 4).join(', ')}${chIds.length > 4 ? '…' : ''}` : ui('Full Syllabus', 'पूर्ण पाठ्यक्रम');
    const ev = await publishSectionLiveTestRemote({
      title: `🔴 Live Section Test — ${subLbl} (${chTag})`,
      subjectId: subId,
      chapterIds: chIds,
      pattern: `custom_${goal}`,
      durationMinutes: durMins,
      windowMinutes: 120,
    });
    state.communityState = loadCachedCommunityState();
    state.livePopupDismissedEventId = '';
    try {
      window.sessionStorage.removeItem('bseb_dismissed_live_popup_id');
    } catch {
      // ignore
    }
    state.tab = 'dashboard';
    state.livePopupOpen = true;
    triggerCompletionPop(ui(`Live Test Published: ${ev.title}`, `लाइव टेस्ट शुरू: ${ev.title}`));
    renderApp();
  });

  document.getElementById('btnCustomStudyGoLive')?.addEventListener('click', async () => {
    const sp = state.sheetPicker;
    if (!sp || sp.mode !== 'hierarchy') return;
    const subId = sp.subjectId || state.activeSubjectId;
    const compacted = compactHierarchySelectionForApply(state.topicTaxonomy, subId, {
      selectedChapterIds: sp.selectedChapterIds || [],
      selectedTopicIds: sp.selectedTopicIds || [],
      selectedSubTopicIds: sp.selectedSubTopicIds || [],
    });
    const picked = compacted.selectedChapterIds;
    if (picked.length === 0) return;
    const subObj = state.subjectsIndex.find((s) => s.id === subId);
    const subLbl = subObj ? formatSubjectDisplayName(subObj) : subId.toUpperCase();
    const qGoal = Math.min(50, Math.max(15, picked.length * 10));
    state.sheetPicker = null;
    const ev = await publishSectionLiveTestRemote({
      title: `🔴 Custom Study Live — ${subLbl} (Ch ${picked.slice(0, 4).join(', ')}${picked.length > 4 ? '…' : ''})`,
      subjectId: subId,
      chapterIds: picked,
      pattern: `custom_${qGoal}`,
      durationMinutes: Math.max(15, Math.round(qGoal * 1.2)),
      windowMinutes: 120,
    });
    state.communityState = loadCachedCommunityState();
    state.livePopupDismissedEventId = '';
    try {
      window.sessionStorage.removeItem('bseb_dismissed_live_popup_id');
    } catch {
      // ignore
    }
    state.tab = 'dashboard';
    state.livePopupOpen = true;
    triggerCompletionPop(ui(`Live Test Published: ${ev.title}`, `लाइव टेस्ट शुरू: ${ev.title}`));
    renderApp();
  });

  document.getElementById('btnTestHubPrintScope')?.addEventListener('click', async () => {
    const subId = state.testHubSubjectId || 'biology';
    const sub = state.subjectsIndex.find((s) => s.id === subId);
    const bp = getBoardBlueprint(subId);
    const chIds = Array.from(state.testHubSelectedChapters);
    const topicIds = Array.from(state.testHubSelectedTopicIds);
    const subTopicIds = Array.from(state.testHubSelectedSubTopicIds);
    const title = `AbhyasOS ${resolveActiveExamYear()} Practice Paper — ${sub?.nameHindi || subId}${chIds.length ? ` (Ch ${chIds.join(', ')})` : ''}`;
    const session = await buildQuestionPoolSession(
      subId,
      chIds,
      chIds.length ? 35 : bp.mcqTotal,
      chIds.length ? 10 : bp.shortTotal,
      chIds.length ? 3 : bp.longTotal,
      chIds.length ? 90 : bp.durationMin,
      chIds.length === 0,
      'vvi',
      'timed',
      title,
      undefined,
      topicIds,
      subTopicIds,
    );
    printTestSessionAsA4Paper(session);
  });

  document.querySelectorAll<HTMLButtonElement>('[data-hub-subtab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.testHubSubTab = (btn.dataset.hubSubtab as typeof state.testHubSubTab) || 'setup2027';
      renderApp();
    });
  });

  const launchSavedRevisionQuiz = (subjectFilter?: string) => {
    const list = state.savedQuestions.filter((q) =>
      subjectFilter ? q.subjectId === subjectFilter : isSubjectEnabled(q.subjectId),
    );
    if (!list.length) return;
    const firstSubId = subjectFilter || list[0].subjectId;
    const firstSub = state.subjectsIndex.find((s) => s.id === firstSubId);
    const mcqs: McqItem[] = list
      .filter((q) => q.kind === 'mcq' && Array.isArray(q.options))
      .map((q, i) => ({
        id: `saved-m-${i}`,
        year: q.year || 'Saved',
        type: 'mcq',
        question: q.question,
        questionEn: q.questionEn,
        options: q.options || [],
        optionsEn: q.optionsEn,
        correctIndex: q.correctIndex ?? 0,
        explanation: q.explanation || '',
        explanationEn: q.explanationEn,
        chapterId: q.chapterId,
        chapterTitle: q.chapterTitle,
      }));
    const shorts: SubjectiveItem[] = list
      .filter((q) => q.kind === 'short')
      .map((q, i) => ({
        id: `saved-s-${i}`,
        year: q.year || 'Saved',
        marks: 2,
        question: q.question,
        questionEn: q.questionEn,
        answerPoints: q.answerPoints || [],
        answerPointsEn: q.answerPointsEn,
        chapterId: q.chapterId,
        chapterTitle: q.chapterTitle,
      }));
    const longs: SubjectiveItem[] = list
      .filter((q) => q.kind === 'long')
      .map((q, i) => ({
        id: `saved-l-${i}`,
        year: q.year || 'Saved',
        marks: 5,
        question: q.question,
        questionEn: q.questionEn,
        answerPoints: q.answerPoints || [],
        answerPointsEn: q.answerPointsEn,
        chapterId: q.chapterId,
        chapterTitle: q.chapterTitle,
      }));
    requestLaunchExamSession({
      id: `saved-quiz-${Date.now()}`,
      subjectId: firstSubId,
      subjectHindi: firstSub?.nameHindi || firstSubId,
      title: `Saved Questions Revision — ${subjectFilter ? firstSub?.nameHindi || firstSubId : 'All Subjects'}`,
      durationMinutes: 45,
      remainingSec: 45 * 60,
      practiceMode: 'instant',
      mcqChoiceCap: Math.max(1, mcqs.length),
      shortChoiceCap: shorts.length,
      longChoiceCap: longs.length,
      mcqs,
      shortQuestions: shorts,
      longQuestions: longs,
      mcqAnswers: {},
      shortDrafts: {},
      shortScores: {},
      shortRevealed: {},
      longDrafts: {},
      longScores: {},
      longRevealed: {},
      submitted: false,
      resultSummary: null,
    });
  };

  document.getElementById('btnPracticeAllSaved')?.addEventListener('click', () => launchSavedRevisionQuiz());
  document.getElementById('btnPracticeSubSaved')?.addEventListener('click', () => {
    if (state.testHubSubjectId) launchSavedRevisionQuiz(state.testHubSubjectId);
  });

  document.querySelectorAll<HTMLButtonElement>('[data-remove-saved-q]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.removeSavedQ || '';
      state.savedQuestions = state.savedQuestions.filter((q) => q.key !== key);
      saveSavedQuestions(state.savedQuestions);
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-start-catalog]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const item = getPracticeSetsCatalog().find((x) => x.id === btn.dataset.startCatalog);
      if (!item) return;
      const session = await buildSessionFromCatalogItem(item);
      requestLaunchExamSession(session);
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-print-catalog]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!isFeatureActive('print_export')) return;
      const item = getPracticeSetsCatalog().find((x) => x.id === btn.dataset.printCatalog);
      if (!item) return;
      const session = await buildSessionFromCatalogItem(item);
      printTestSessionAsA4Paper(session);
    });
  });

  // Live CBT Events (Official 1-by-1 Fullscreen CBT + Palette + Voice + Post-Submit Review)
  document.getElementById('btnDismissChoiceNotice')?.addEventListener('click', () => {
    state.cbtChoiceNotice = '';
    renderApp();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-cbt-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.cbtLangMode = (btn.dataset.cbtLang as typeof state.cbtLangMode) || 'auto';
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-cbt-voice-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextLang = (btn.dataset.cbtVoiceLang as typeof state.cbtVoiceLang) || 'auto';
      state.cbtVoiceLang = nextLang;
      if (state.cbtVoiceActiveKey) {
        const key = state.cbtVoiceActiveKey;
        stopCbtVoiceDictation(true);
        startCbtVoiceDictation(key);
        return;
      }
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-voice-subj]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cbId = btn.dataset.voiceSubj || '';
      if (!cbId) return;
      startCbtVoiceDictation(cbId);
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-save-cbt-q]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = state.activeTest;
      if (!t) return;
      const kind = (btn.dataset.saveCbtQ as 'mcq' | 'short' | 'long') || 'mcq';
      const idx = Number(btn.dataset.qIdx || 0);
      let savedNow = false;
      if (kind === 'mcq') {
        const m = t.mcqs[idx];
        if (!m) return;
        toggleSavedQuestion({
          key: questionBookmarkKey(t.subjectId, 'mcq', m.question),
          kind: 'mcq',
          subjectId: t.subjectId,
          subjectHindi: t.subjectHindi,
          chapterId: m.chapterId || 1,
          chapterTitle: m.chapterTitle || `Ch ${m.chapterId || 1}`,
          question: m.question,
          questionEn: m.questionEn,
          options: m.options,
          optionsEn: m.optionsEn,
          correctIndex: m.correctIndex,
          explanation: m.explanation,
          explanationEn: m.explanationEn,
          year: m.year,
          savedAt: Date.now(),
        });
        savedNow = isQuestionSaved(t.subjectId, 'mcq', m.question);
      } else {
        const arr = kind === 'short' ? t.shortQuestions : t.longQuestions;
        const q = arr[idx];
        if (!q) return;
        toggleSavedQuestion({
          key: questionBookmarkKey(t.subjectId, kind, q.question),
          kind,
          subjectId: t.subjectId,
          subjectHindi: t.subjectHindi,
          chapterId: q.chapterId || 1,
          chapterTitle: q.chapterTitle || `Ch ${q.chapterId || 1}`,
          question: q.question,
          questionEn: q.questionEn,
          answerPoints: q.answerPoints,
          answerPointsEn: q.answerPointsEn,
          year: q.year,
          savedAt: Date.now(),
        });
        savedNow = isQuestionSaved(t.subjectId, kind, q.question);
      }
      // Targeted bookmark-button patch: toggle only the clicked button's
      // aria-pressed, active class, icon/label instead of a full renderApp()
      // teardown (prevents scroll jump & flicker during exams). The `btn` is
      // the clicked element so it always exists; if there is no active test
      // session we already returned above, keeping renderApp() as the fallback
      // path for any structural-layout case this patch does not cover.
      btn.classList.toggle('saved', savedNow);
      btn.setAttribute('aria-pressed', savedNow ? 'true' : 'false');
      const savedAriaLabel = savedNow
        ? ui(`Remove bookmark for Question ${idx + 1}`, `प्रश्न ${idx + 1} का बुकमार्क हटाएँ`)
        : ui(`Bookmark Question ${idx + 1}`, `प्रश्न ${idx + 1} बुकमार्क करें`);
      const savedTitle = savedNow ? ui('Remove bookmark', 'बुकमार्क हटाएँ') : ui('Bookmark question', 'प्रश्न बुकमार्क करें');
      btn.setAttribute('aria-label', savedAriaLabel);
      btn.setAttribute('title', savedTitle);
      btn.textContent = savedNow ? '★' : '🔖';
    });
  });

  document.getElementById('btnRetryWeakTopics')?.addEventListener('click', async () => {
    const t = state.activeTest;
    if (!t || !t.resultSummary) return;
    const weakChIds = t.resultSummary.chapterBreakdown
      .filter((cb) => cb.correct / Math.max(1, cb.total) < 0.75)
      .map((cb) => cb.chapterId);
    if (!weakChIds.length) return;
    await startCustomTest(
      t.subjectId,
      weakChIds,
      25,
      6,
      2,
      35,
      false,
      `Weak-Topics Targeted Practice — ${t.subjectHindi} (Ch ${weakChIds.join(', ')})`,
      'vvi',
      'timed',
    );
  });

  const advanceCbtQuestion = (markCurrentForReview: boolean) => {
    const t = state.activeTest;
    if (!t || t.submitted) return;
    stopCbtVoiceDictation(true);
    ensureCbtSessionMeta(t);
    const sec = state.activeSection;
    const idx = t.currentIndex![sec];
    t.visited![sec][idx] = true;
    if (markCurrentForReview) {
      t.markedForReview![sec][idx] = true;
    } else if (t.markedForReview![sec][idx]) {
      delete t.markedForReview![sec][idx];
    }

    const sectionsOrder: Array<'A' | 'B' | 'C'> = [];
    if (t.mcqs.length > 0) sectionsOrder.push('A');
    if (t.shortQuestions.length > 0) sectionsOrder.push('B');
    if (t.longQuestions.length > 0) sectionsOrder.push('C');

    const total = getCbtSectionTotal(t, sec);
    if (idx + 1 < total) {
      t.currentIndex![sec] = idx + 1;
      t.visited![sec][idx + 1] = true;
    } else {
      const nextSecIdx = sectionsOrder.indexOf(sec) + 1;
      if (nextSecIdx < sectionsOrder.length) {
        const nextSec = sectionsOrder[nextSecIdx];
        state.activeSection = nextSec;
        state.cbtPaletteSec = nextSec;
        t.visited![nextSec][t.currentIndex![nextSec]] = true;
      } else {
        state.cbtSubmitConfirmOpen = true;
      }
    }
    state.cbtChoiceNotice = '';
    state.cbtVoiceStatus = '';
    state.analytics.resumableTest = t;
    persistAnalytics();
    renderApp();
    document.querySelector('.cbt-q-stage')?.scrollTo(0, 0);
  };

  document.getElementById('btnCbtPrev')?.addEventListener('click', () => {
    const t = state.activeTest;
    if (!t || t.submitted) return;
    stopCbtVoiceDictation(true);
    ensureCbtSessionMeta(t);
    const sec = state.activeSection;
    const idx = t.currentIndex![sec];
    const sectionsOrder: Array<'A' | 'B' | 'C'> = [];
    if (t.mcqs.length > 0) sectionsOrder.push('A');
    if (t.shortQuestions.length > 0) sectionsOrder.push('B');
    if (t.longQuestions.length > 0) sectionsOrder.push('C');

    if (idx > 0) {
      t.currentIndex![sec] = idx - 1;
      t.visited![sec][idx - 1] = true;
    } else {
      const prevSecIdx = sectionsOrder.indexOf(sec) - 1;
      if (prevSecIdx >= 0) {
        const prevSec = sectionsOrder[prevSecIdx];
        state.activeSection = prevSec;
        state.cbtPaletteSec = prevSec;
        const lastIdx = Math.max(0, getCbtSectionTotal(t, prevSec) - 1);
        t.currentIndex![prevSec] = lastIdx;
        t.visited![prevSec][lastIdx] = true;
      }
    }
    state.cbtChoiceNotice = '';
    state.cbtVoiceStatus = '';
    renderApp();
    document.querySelector('.cbt-q-stage')?.scrollTo(0, 0);
  });

  document.getElementById('btnCbtClearResp')?.addEventListener('click', () => {
    const t = state.activeTest;
    if (!t || t.submitted) return;
    stopCbtVoiceDictation(true);
    ensureCbtSessionMeta(t);
    const sec = state.activeSection;
    const idx = t.currentIndex![sec];
    if (sec === 'A') {
      const isOmrMode = t.omrBubbleMode ?? state.cbtOmrMode;
      if (isOmrMode && t.omrLockedMcqs?.[idx] && t.mcqAnswers[idx] !== undefined) {
        state.cbtChoiceNotice = ui(
          '🔒 BSEB OMR Rule: Filled OMR bubbles are permanently locked and cannot be erased.',
          '🔒 BSEB OMR नियम: एक बार भरा गया OMR गोला लॉक हो जाता है और मिटाया नहीं जा सकता।',
        );
        renderApp();
        return;
      }
      delete t.mcqAnswers[idx];
    } else if (sec === 'B') {
      delete t.shortDrafts[idx];
      delete state.webOcrPreviews[`short_${idx}`];
    } else {
      delete t.longDrafts[idx];
      delete state.webOcrPreviews[`long_${idx}`];
    }
    delete t.markedForReview![sec][idx];
    state.cbtChoiceNotice = '';
    state.cbtVoiceStatus = '';
    state.analytics.resumableTest = t;
    persistAnalytics();
    renderApp();
  });

  document.getElementById('btnCbtMarkNext')?.addEventListener('click', () => advanceCbtQuestion(true));
  document.getElementById('btnCbtSaveNext')?.addEventListener('click', () => advanceCbtQuestion(false));

  document.querySelectorAll<HTMLButtonElement>('[data-cbt-sec]').forEach((btn) => {
    btn.addEventListener('click', () => {
      stopCbtVoiceDictation(true);
      const nextSec = btn.dataset.cbtSec as 'A' | 'B' | 'C';
      state.activeSection = nextSec;
      state.cbtPaletteSec = nextSec;
      state.cbtChoiceNotice = '';
      state.cbtVoiceStatus = '';
      if (state.activeTest) ensureCbtSessionMeta(state.activeTest);
      renderApp();
      document.querySelector('.cbt-q-stage')?.scrollTo(0, 0);
    });
  });

  document.getElementById('btnCbtPrintPaper')?.addEventListener('click', () => {
    if (state.activeTest) printTestSessionAsA4Paper(state.activeTest);
  });

  // Toggle Real BSEB OMR Bubble Practice Mode inside Live CBT
  document.getElementById('btnToggleCbtOmrMode')?.addEventListener('click', () => {
    const t = state.activeTest;
    const nextVal = !(t?.omrBubbleMode ?? state.cbtOmrMode);
    state.cbtOmrMode = nextVal;
    try {
      localStorage.setItem('bseb_saarthi_omr_mode_v1', nextVal ? '1' : '0');
    } catch {
      // ignore
    }
    if (t) {
      t.omrBubbleMode = nextVal;
      if (nextVal) {
        t.omrLockedMcqs = t.omrLockedMcqs || {};
        Object.keys(t.mcqAnswers || {}).forEach((k) => {
          t.omrLockedMcqs![Number(k)] = true;
        });
      }
      state.analytics.resumableTest = t;
      persistAnalytics();
    }
    state.cbtChoiceNotice = '';
    renderApp();
  });

  // 1-Tap White / Dark Live Exam Theme Switcher (Zero State Loss — In-Place DOM Update + Native Bar Sync)
  document.getElementById('btnToggleCbtExamTheme')?.addEventListener('click', () => {
    const nextTheme: 'light' | 'dark' = state.cbtExamTheme === 'dark' ? 'light' : 'dark';
    state.cbtExamTheme = nextTheme;
    saveCbtExamTheme(nextTheme);
    applyCbtExamThemeInPlace(nextTheme, true);
  });

  // Official CBT Question Palette Drawer
  document.getElementById('btnToggleCbtPalette')?.addEventListener('click', () => {
    state.cbtPaletteSec = state.activeSection;
    state.cbtPaletteOpen = !state.cbtPaletteOpen;
    renderApp();
  });
  document.getElementById('btnCloseCbtPalette')?.addEventListener('click', () => {
    state.cbtPaletteOpen = false;
    renderApp();
  });
  document.getElementById('cbtPaletteBackdrop')?.addEventListener('click', (ev) => {
    if (ev.target === ev.currentTarget) {
      state.cbtPaletteOpen = false;
      renderApp();
    }
  });
  document.querySelectorAll<HTMLButtonElement>('[data-cbt-palette-sec]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.cbtPaletteSec = (btn.dataset.cbtPaletteSec as 'A' | 'B' | 'C') || 'A';
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-cbt-palette-jump-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = state.activeTest;
      if (!t) return;
      stopCbtVoiceDictation(true);
      ensureCbtSessionMeta(t);
      const sec = (btn.dataset.cbtPaletteJumpSec as 'A' | 'B' | 'C') || 'A';
      const qi = Number(btn.dataset.cbtPaletteJumpIdx || 0);
      state.activeSection = sec;
      state.cbtPaletteSec = sec;
      t.currentIndex![sec] = Math.max(0, Math.min(Math.max(0, getCbtSectionTotal(t, sec) - 1), qi));
      t.visited![sec][t.currentIndex![sec]] = true;
      state.cbtPaletteOpen = false;
      state.cbtChoiceNotice = '';
      state.cbtVoiceStatus = '';
      renderApp();
      document.querySelector('.cbt-q-stage')?.scrollTo(0, 0);
    });
  });
  document.getElementById('btnPaletteToSubmit')?.addEventListener('click', () => {
    state.cbtPaletteOpen = false;
    state.cbtSubmitConfirmOpen = true;
    renderApp();
  });

  // Submit Exam Confirmation Dialog
  document.getElementById('btnOpenCbtSubmitConfirm')?.addEventListener('click', () => {
    stopCbtVoiceDictation(true);
    state.cbtPaletteOpen = false;
    state.cbtSubmitConfirmOpen = true;
    renderApp();
  });
  const closeSubmitConfirm = () => {
    state.cbtSubmitConfirmOpen = false;
    renderApp();
  };
  document.getElementById('btnCancelSubmitExam')?.addEventListener('click', closeSubmitConfirm);
  document.getElementById('btnCancelSubmitExamX')?.addEventListener('click', closeSubmitConfirm);
  document.getElementById('cbtSubmitBackdrop')?.addEventListener('click', (ev) => {
    if (ev.target === ev.currentTarget) closeSubmitConfirm();
  });
  document.getElementById('btnConfirmSubmitExam')?.addEventListener('click', submitActiveTest);

  // Photo / Scan Answer
  document.querySelectorAll<HTMLButtonElement>('[data-ocr-subj]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cbId = btn.dataset.ocrSubj || '';
      if (!cbId) return;
      stopCbtVoiceDictation(true);
      const bridge = getNativeBridge();
      markTemporaryExamPickerPause(25000);
      if (bridge && typeof bridge.captureAndRecognizeAnswer === 'function') {
        try {
          bridge.captureAndRecognizeAnswer(cbId);
          return;
        } catch {
          // fallback to web image upload + browser OCR below
        }
      }
      triggerWebImageOcrFallback(cbId);
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-clear-ocr-preview]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cbId = btn.dataset.clearOcrPreview || '';
      if (cbId) {
        delete state.webOcrPreviews[cbId];
        renderApp();
      }
    });
  });

  // Post-Submit Review Filters & Quick Navigation
  document.querySelectorAll<HTMLButtonElement>('[data-cbt-review-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.cbtReviewFilter = (btn.dataset.cbtReviewFilter as typeof state.cbtReviewFilter) || 'all';
      renderApp();
    });
  });
  document.getElementById('btnResultOpenWeakTopics')?.addEventListener('click', async (ev) => {
    const subId = (ev.currentTarget as HTMLButtonElement).dataset.sub || state.activeTest?.subjectId || state.qrSubjectId;
    state.activeTest = null;
    state.qrSubjectId = subId;
    state.qrMode = 'weak_topics';
    state.tab = 'revision';
    warmRevisionAssets(subId);
    await ensureSubjectLoaded(subId);
    renderApp();
  });
  document.getElementById('btnResultOpenMistakeBook')?.addEventListener('click', async (ev) => {
    const subId = (ev.currentTarget as HTMLButtonElement).dataset.sub || state.activeTest?.subjectId || state.qrSubjectId;
    state.activeTest = null;
    state.qrSubjectId = subId;
    state.qrMode = 'mistakes';
    state.tab = 'revision';
    warmRevisionAssets(subId);
    await ensureSubjectLoaded(subId);
    renderApp();
  });

  document.getElementById('btnDismissProctorNotice')?.addEventListener('click', () => {
    if (state.activeTest) {
      state.activeTest.proctorNotice = '';
      renderApp();
    }
  });
  document.getElementById('btnCbtOpenTestHistory')?.addEventListener('click', () => {
    state.reviewingHistoryId = null;
    state.testHistoryTab = 'history';
    state.testHistoryHubOpen = true;
    renderApp();
  });

  document.getElementById('btnCbtSaveExit')?.addEventListener('click', () => {
    stopCbtTimer();
    stopCbtVoiceDictation(true);
    exitExamLockShield();
    state.cbtPaletteOpen = false;
    state.cbtSubmitConfirmOpen = false;
    state.omrDrawerOpen = false;
    state.analytics.resumableTest = state.activeTest;
    persistAnalytics();
    const retTab = state.activeTest?.returnToTab;
    if (state.activeTest && !state.activeTest.directFromDashboard) {
      state.testHubSubjectId = state.activeTest.subjectId;
    }
    state.activeTest = null;
    state.cbtChoiceNotice = '';
    if (retTab) state.tab = retTab;
    renderApp();
  });
  document.getElementById('btnCbtBackArchive')?.addEventListener('click', () => {
    exitExamLockShield();
    state.cbtPaletteOpen = false;
    state.cbtSubmitConfirmOpen = false;
    state.omrDrawerOpen = false;
    const retTab = state.activeTest?.returnToTab;
    if (state.activeTest && !state.activeTest.directFromDashboard) {
      state.testHubSubjectId = state.activeTest.subjectId;
    }
    state.activeTest = null;
    state.cbtChoiceNotice = '';
    if (retTab) state.tab = retTab;
    renderApp();
  });

  // 1-by-1 MCQ Selection with BSEB Attempt-Limit Guard & OMR Bubble Lock (zero hints/answers during active exam)
  document.querySelectorAll<HTMLButtonElement>('[data-mcq-q]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = state.activeTest;
      if (!t || t.submitted) return;
      const hadNotice = Boolean(state.cbtChoiceNotice);
      ensureCbtSessionMeta(t);
      const qi = Number(btn.dataset.mcqQ);
      const oi = Number(btn.dataset.mcqO);
      const alreadyPicked = t.mcqAnswers[qi];
      const isOmrMode = t.omrBubbleMode ?? state.cbtOmrMode;

      if (isOmrMode && t.omrLockedMcqs?.[qi] && alreadyPicked !== undefined) {
        state.cbtChoiceNotice = ui(
          '🔒 BSEB OMR Rule: Once darkened, this OMR bubble is locked permanently (double-marking/erasing is disallowed).',
          '🔒 BSEB OMR नियम: एक बार गोला भरने के बाद यह स्थायी रूप से लॉक हो जाता है (बदलना या मिटाना मना है)।',
        );
        renderApp();
        return;
      }

      if (alreadyPicked === oi) {
        delete t.mcqAnswers[qi];
        state.cbtChoiceNotice = '';
      } else {
        const currentAttempted = Object.keys(t.mcqAnswers).length;
        if (alreadyPicked === undefined && currentAttempted >= t.mcqChoiceCap) {
          state.cbtChoiceNotice = ui(
            `BSEB Limit Reached: ${currentAttempted}/${t.mcqChoiceCap} MCQs already attempted. Use "Clear Response" on an answered MCQ first.`,
            `BSEB सीमा पूर्ण: ${currentAttempted}/${t.mcqChoiceCap} MCQ पहले से हल हैं। नया प्रश्न हल करने से पहले किसी उत्तरित प्रश्न का उत्तर हटाएँ।`,
          );
          renderApp();
          return;
        }
        t.mcqAnswers[qi] = oi;
        if (isOmrMode) {
          t.omrLockedMcqs = t.omrLockedMcqs || {};
          t.omrLockedMcqs[qi] = true;
        }
        state.cbtChoiceNotice = '';
      }
      t.visited!.A[qi] = true;
      state.analytics.resumableTest = t;
      persistAnalytics();
      if (hadNotice || state.cbtPaletteOpen) renderApp();
      else syncCbtMcqSelectionUi(t, qi);
    });
  });

  // Clean Subjective Text Editor (live word count + RTL + section attempt badge update without stealing focus)
  const syncSubjectiveDraftInput = (sec: 'B' | 'C', idx: number, ta: HTMLTextAreaElement) => {
    const t = state.activeTest;
    if (!t || t.submitted) return;
    if (sec === 'B') t.shortDrafts[idx] = ta.value;
    else t.longDrafts[idx] = ta.value;

    const isRtl = isUrduSubjectId(t.subjectId) || containsUrduScript(ta.value);
    ta.dir = isRtl ? 'rtl' : 'ltr';
    if (isRtl) ta.classList.add('rtl-urdu');
    else ta.classList.remove('rtl-urdu');

    const wcEl = document.getElementById('cbtWordCount');
    if (wcEl) {
      wcEl.textContent = `${countAnswerWords(ta.value)} ${ui('words', 'शब्द')}`;
    }
    const badgeEl = document.querySelector<HTMLElement>(`[data-sec-badge="${sec}"]`);
    if (badgeEl) {
      const att = getCbtSectionAttemptedCount(t, sec);
      const cap = getCbtSectionCap(t, sec);
      badgeEl.textContent = `${ui('Attempted', 'हल')}: ${att} / ${cap} max`;
      badgeEl.classList.toggle('at-cap', att >= cap);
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
  };

  document.querySelectorAll<HTMLTextAreaElement>('[data-short-draft]').forEach((ta) => {
    ta.addEventListener('input', () => syncSubjectiveDraftInput('B', Number(ta.dataset.shortDraft), ta));
  });
  document.querySelectorAll<HTMLTextAreaElement>('[data-long-draft]').forEach((ta) => {
    ta.addEventListener('input', () => syncSubjectiveDraftInput('C', Number(ta.dataset.longDraft), ta));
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

  // 1-Step Setup Wizard (Student Name + Class chips; everything else uses smart defaults from Settings)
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
  const obNameInput = document.getElementById('inputOnboardingName') as HTMLInputElement | null;
  if (obNameInput) {
    obNameInput.addEventListener('input', () => {
      state.onboardingDraft.studentName = obNameInput.value.slice(0, 48);
    });
  }
  document.querySelectorAll<HTMLButtonElement>('[data-ob-class-chip]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const v = btn.dataset.obClassChip || '';
      if (!v) return;
      const competitive = v === 'competitive';
      const curClass = normalizeProfileClassLevel(state.onboardingDraft.classLevel);
      const nextClass = competitive
        ? Number(curClass) >= 11
          ? curClass
          : normalizeProfileClassLevel('12')
        : normalizeProfileClassLevel(v);
      state.onboardingDraft.classLevel = nextClass;
      state.onboardingDraft.goalCategory = competitive ? 'competitive' : 'board';
      state.onboardingDraft.targetTrackId = pickDefaultTrackForProfile(
        state.onboardingDraft.goalCategory,
        normalizeProfileBoard(state.onboardingDraft.board),
        nextClass,
      );
      // Remap subjects to the picked class (keeps Social Science/Sanskrit etc.).
      state.onboardingDraft.enabledSubjects = resolveSubjectsForStream({
        classLevel: nextClass,
        board: state.onboardingDraft.board,
        stream: 'custom',
        activeLanguage: state.onboardingDraft.activeLanguageSubject,
        customSubjects: state.onboardingDraft.enabledSubjects,
      });
      renderApp();
    });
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
        })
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

let subjectsIndexLoaded = false;
let subjectsIndexInFlight: Promise<void> | null = null;

// notes_data/subjects_index.json (308 KB raw / 53.5 KB gzip) is NOT needed by
// the signed-out auth gate. Load it lazily only after sign-in or when a
// guest/study view opens; keep default subject ids until then.
async function ensureSubjectsIndexLoaded(): Promise<void> {
  if (subjectsIndexLoaded) return;
  if (subjectsIndexInFlight) return subjectsIndexInFlight;
  subjectsIndexInFlight = (async () => {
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
      renderApp();
    } catch {
      // Offline / corrupt index: keep defaults; subject views still render.
    } finally {
      subjectsIndexLoaded = true;
      subjectsIndexInFlight = null;
    }
  })();
  return subjectsIndexInFlight;
}

async function init(): Promise<void> {
  // No blocking "Loading AbhyasOS…" screen: the signed-out gate needs none of the
  // startup data, so render it immediately and refresh once init finishes.
  renderApp();
  try {
    // subjects_index.json is fetched lazily (see ensureSubjectsIndexLoaded); the
    // signed-out gate renders without it. Only pre-warm when already signed-in
    // or a guest/study view is open.
    if (state.fb.profile || state.guestPreview) {
      await ensureSubjectsIndexLoaded();
      // Deferred post-login shell CSS: load off the critical gate-render path.
      // Per-view feature styles (06, 07, 09, 11) are imported by their view
      // modules; print studio rules ride with 02/05 when print/notes opens.
      void import('./styles/02-dashboard-notes-and-print.css');
      void import('./styles/03-math-settings-ai-and-notices.css');
      void import('./styles/04-headers-quiz-timers-and-wizard.css');
      void import('./styles/05-mobile-responsive-and-reader.css');
      void import('./styles/08-focus-shield-pdf-audio-and-brand.css');
      void import('./styles/10-study-layout.css');
    }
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
    // Defer the Firebase auth-state check until after the signed-out gate's
    // first paint: the gate renders instantly (renderApp above), then the
    // session resolves in idle time. Signed-in users land on the dashboard
    // as soon as the profile arrives (same as the no-spinner design).
    if (typeof requestIdleCallback !== 'undefined') {
      requestIdleCallback(() => startMasterFirebaseAuthListener(), { timeout: 1500 });
    } else {
      setTimeout(() => startMasterFirebaseAuthListener(), 0);
    }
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
      if (consumeSuppressNextPopstate()) {
        return;
      }
      if (getGateAuthCardOpen() || getGuestPickerOpen()) {
        setGateAuthCardOpen(false);
        setGuestPickerOpen(false);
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
      unsubMasterAuthHandle?.();
      void disconnectStudentVault();
      if (state.fb.inspectorOpen || activeVaultInspectorCleanup) {
        void import('./services/adminInspectorService').then((m) => m.closeActiveStudentVaultInspector()).catch(() => undefined);
      }
      window.clearInterval(communityPollHandle);
      window.clearInterval(examCountdownHandle);
      stopQrAutoPlay();
      state.qrSprintHandle = stopQrSprintTimer(state.qrSprintHandle);
      stopFocusTimerInterval();
      stopSpeechReadAloud(true);
      stopTopicRecallTimer();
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
