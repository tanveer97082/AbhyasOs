import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import type { ContentCdnConfig } from '@content-client/cloudflareContentService';
import { getContentCdnConfigSync } from '@content-client/cloudflareContentService';
import {
  buildLocalLeaderboardSnapshot,
  getLocalStudentDistrict,
  loadCachedCommunityState,
  type LeaderboardScope,
  type LeaderboardSnapshot,
  type LiveCommunityState,
} from '@shared/data/communitySync';
import {
  resolveActiveExamYear,
  syncStreakFreezeShield,
  type BsebOfficialNotice,
  type OfficialEbooksCatalog,
  type StreakFreezeSyncResult,
  type SubjectiveRubricResult,
} from '@shared/data/examCalendarData';
import type { DiagramLabMode } from '@shared/data/examMasteryTools';
import { noticeSyncManager, type NoticeCategoryFilter } from '@shared/data/noticeSyncManager';
import type { TopicTaxonomyMap } from '@shared/data/topicTaxonomyTools';
import type {
  ActiveLanguageSubject,
  ActiveTab,
  ActiveTestSession,
  AppVersionInfo,
  BottomSheetState,
  ChapterQuizScoreRecord,
  ChapterQuizSession,
  DifficultyMode,
  ExamEnvironmentStatus,
  ExportScope,
  FocusTrackerStore,
  MatchRoundState,
  McqItem,
  ModelPaper,
  NotesViewMode,
  PracticeCatalogItem,
  PracticeCategory,
  PracticeExtraSubjectBank,
  PracticeMode,
  QrMode,
  RapidSprintSession,
  StoredSettings,
  StudyMedium,
  SubjectFull,
  SubjectSummary,
  ThemeMode,
  WebReleaseInfo,
} from '@shared/types/appTypes';
import type { InfoPageId } from '@shared/utils/courseAndInfoShared';
import type { QuestionReport, QuestionReportStatus, TeamRoom } from '@shared/utils/examPackUiShared';
import type { FeatureGrantMap } from '@shared/utils/featureEntitlementsShared';
import {
  inferStreamFromSubjects,
  normalizeProfileBoard,
  normalizeProfileGoalCategory,
  normalizeProfileStream,
} from '@shared/utils/profileBuilderShared';
import { normalizeClassLevel } from '@shared/utils/subjectScopeShared';
import type { AdminQuestionType, CompactSubjectSummary, SyncedAdminQuestion } from '../services/adminQuestionSyncService';
import type { InspectedStudentVaultData } from '../services/adminInspectorService';
import type { CapturedCrashDraft, CrashReportRecord } from '../services/crashReporterService';
import { readCachedFeatureControls, type AppFeatureId, type FeatureControlsConfig } from '../services/featureControlService';
import { loadLocalLeaderboardConfig, type LeaderboardDisplayConfig } from '../services/leaderboardConfigService';
import {
  loadActiveStudyDates,
  loadAnalytics,
  loadBookmarks,
  loadCompletedChapters,
  loadCustomSnapFlashcards,
  loadDailyTargetPlan,
  loadDownloadedEbooks,
  loadSavedPrintState,
  loadSavedQuestions,
  loadSeenHistory,
  loadSeenNoticeIds,
} from '../services/localStorageService';
import type { DataDeletionRequestDoc, MasterUserProfile, UserRole } from '../services/masterFirebase';
import { getActiveStudentVaultSnapshot, type StudentVaultSnapshot } from '../services/studentVaultService';
import {
  getMyLocalTopperNotes,
  type MentorDistrictStudent,
  type TopperShowcaseEntry,
  type TopperStrategyNote,
} from '../services/topperService';
import { resolveInitialRoute } from '../router';
import { loadSelectedTrackId } from '../ui/abhyasBrand';
import { loadCbtExamTheme } from '../ui/cbtPage';
import { loadQuickRevState } from '../ui/revisionPage';
import { isOnboardingDone, loadInProgressNotes, loadInProgressRevision } from '../ui/settingsPage';

export function createInitialAppState(initialSettings: StoredSettings) {
  // Deep link: the loaded pathname picks the opening tab ('/' dashboard,
  // '/notes', '/library' -> notes ebooks, '/cbt', '/revision', '/feeds').
  const initialRoute = resolveInitialRoute();
  return {
    tab: initialRoute.tab,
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
      adminTab: 'users' as
        | 'users'
        | 'questions'
        | 'features'
        | 'leaderboard'
        | 'megatest'
        | 'alerts'
        | 'aigen'
        | 'uninstall'
        | 'cloudotp'
        | 'studio'
        | 'roles'
        | 'crashes'
        | 'teamrooms'
        | 'contentcdn'
        | 'audit'
        | 'deletions',
      adminAuditLogs: [] as Array<{
        id: string;
        actorUid: string;
        actorEmail: string;
        action: string;
        target: string;
        before: string;
        after: string;
        timestamp: string;
      }>,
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
      authSettings: null as import('../services/authConfigService').AuthSettings | null,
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
      updateRouterConfig: null as import('../services/updateRouterService').UpdateRouterConfig | null,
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
    formulaSheetSubjectId: ['physics', 'chemistry', 'biology', 'mathematics'].includes(
      initialSettings.defaultSubjectId,
    )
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
    noticesPageFilter: 'all' as 'all' | 'board' | 'jee' | 'neet' | 'ebooks',
    featureControls: readCachedFeatureControls() as FeatureControlsConfig,
    noticesSeenIds: loadSeenNoticeIds(),
    noticesLoading: false,
    noticesLastSynced: '',
    noticesSyncSource: '' as string,
    notesTopMode: initialRoute.notesTopMode,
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
    qrDiagramMatchLastMatched: {} as Record<
      string,
      { pin: number; title: string; fn: string; examTip: string } | null
    >,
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
    targetLayerMode: 'progressive' as 'progressive' | 'blend',
    targetActiveLayer: 1 as 1 | 2 | 3 | 4,
    targetDailyGoal: [10, 20, 35, 50, 70].includes(initialSettings.dailyTargetGoal)
      ? initialSettings.dailyTargetGoal
      : 20,
    targetBlend: { l1: 25, l2: 30, l3: 30, l4: 15 },
    testHubScopeOpen: false,
    testBuilderPreset: '' as '' | 'weak' | 'unseen' | 'board_vvi' | 'blitz',
    testBuilderFormat: 'mcq' as 'mcq' | 'mcq_ar' | 'full_subj',
    testBuilderGrading: 'instant' as 'instant' | 'exam',
    testBuilderTimer: 'auto' as 'auto' | 'custom_15' | 'custom_30' | 'custom_60' | 'untimed',
    builderSubjectId: 'biology',
    builderSelectedChapters: new Set<number>(),
    builderChapterSearch: '',
    builderDifficulty: 'board' as DifficultyMode,
    builderPracticeMode: 'timed' as PracticeMode,
    builderMcqCount: 35,
    builderShortCount: 10,
    builderLongCount: 3,
    builderDurationMin: 90,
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
    testHistoryHubOpen: false,
    testHistoryTab: 'history' as 'history' | 'analytics',
    testHistorySubjectFilter: 'all',
    testHistorySort: 'latest' as 'latest' | 'highest' | 'review',
    reviewingHistoryId: null as string | null,
    historyReviewFilter: 'all' as 'all' | 'wrong' | 'correct' | 'subjective' | 'unattempted',
    analytics: loadAnalytics(),
  };
}

export type AppState = ReturnType<typeof createInitialAppState>;
