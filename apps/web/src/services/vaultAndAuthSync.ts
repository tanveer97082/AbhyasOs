import type { AppState } from '../main';
import type {
  ActiveLanguageSubject,
  AnalyticsState,
  DailyTargetPlan,
  PrintState,
  StoredSettings,
  SubjectSummary,
  ThemeMode,
} from '@shared/types/appTypes';
import type { StreakFreezeSyncResult } from '@shared/data/examCalendarData';
import type { AttemptRecord, DualProgressSummary } from '@shared/utils/examPackUiShared';
import { classifySyllabusScope } from '@shared/data/syllabusScope';
import {
  getLocalStudentDistrict,
  saveStudentIdentity,
} from '@shared/data/communitySync';
import {
  ensureMasterUserProfile,
  fetchExamRooms,
  fetchOwnDataDeletionRequest,
  fetchQuestionReports,
  formatFirestoreErrorForUser,
  resolveGoogleRedirectResult,
  signInWithGoogleMaster,
  signOutMaster,
  subscribeMasterAuth,
  updateMasterTopperMilestone,
  type MasterUserProfile,
} from './masterFirebase';
import {
  connectStudentVault,
  disconnectStudentVault,
  resetStudentVaultSnapshot,
  scheduleVaultProgressPush,
  type StudentVaultSnapshot,
  type VaultBookmarkEntry,
  type VaultFocusLogEntry,
  type VaultTestHistoryEntry,
} from './studentVaultService';
import {
  fetchEdgeContentJson,
  isEdgeContentCached,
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
  fetchMentorDistrictStudents,
  getMyLocalTopperNotes,
} from './topperService';
import { noticeSyncManager, filterNoticesForStudentProfile, type NoticeSyncResult } from '@shared/data/noticeSyncManager';
import { isOnboardingDone } from '../ui/settingsPage';
import { loadSelectedTrackId } from '../ui/abhyasBrand';
import type { FirebaseUiContext } from '../ui/firebaseCloudPanels';
import type { NativeAndroidBridge } from './nativeBridge';

export interface VaultStorageKeysConfig {
  COMPLETED_CHAPTERS_KEY: string;
  ANALYTICS_KEY: string;
  BOOKMARKS_KEY: string;
  SAVED_QUESTIONS_KEY: string;
  QUICK_REV_KEY: string;
  DAILY_TARGET_PLAN_KEY: string;
  SEEN_HISTORY_KEY: string;
  ACTIVE_DATES_KEY: string;
  SEEN_NOTICES_KEY: string;
  DL_EBOOKS_KEY: string;
  PREFS_KEY: string;
  IN_PROGRESS_NOTES_KEY: string;
  IN_PROGRESS_REV_KEY: string;
  PRINT_PREFS_KEY: string;
  CBT_EXAM_THEME_KEY: string;
  CUSTOM_FLASHCARDS_KEY: string;
  ENCRYPTED_VAULT_PREFIX: string;
}

export interface VaultAndAuthSyncDeps {
  state: AppState;
  keys: VaultStorageKeysConfig;
  ui: (_en: string, _hi: string) => string;
  renderApp: () => void;
  isChapterCompleted: (_subjectId: string, _chapterId: number) => boolean;
  loadAttempts: () => AttemptRecord[];
  mergeAttempts: (_remote: AttemptRecord[]) => number;
  getWeakestChapterGroups: (_attempts: AttemptRecord[], _scope: 'all' | 'NEET' | 'JEE' | 'board') => Array<{
    subject: string;
    label: string;
    total: number;
    acc: number;
  }>;
  isAnyModalOrInteractiveOverlayOpen: () => boolean;
  readViewAsPerspectiveId: () => string;
  saveSettings: (_s: StoredSettings) => void;
  loadSettings: () => StoredSettings;
  applyDocumentTheme: (_mode: ThemeMode, _accentColor: string, _uiScale: number, _notifyNative?: boolean) => void;
  defaultAnalytics: () => AnalyticsState;
  loadQuickRevState: () => AppState['quickRev'];
  loadSavedPrintState: (_settings: StoredSettings) => PrintState;
  loadCbtExamTheme: () => AppState['cbtExamTheme'];
  loadDailyTargetPlan: (_fallbackGoal?: number) => DailyTargetPlan;
  syncStreakFreezeShield: (_activeDates: string[]) => StreakFreezeSyncResult;
  stopFocusTimerInterval: () => void;
  getNativeBridge: () => NativeAndroidBridge | undefined;
  requestCommunityStateRefresh: (_forcePopup?: boolean) => void;
  getVisibleSubjects: () => SubjectSummary[];
  getActiveStudentProfileScope: () => {
    classLevel?: string;
    board?: string;
    goalCategory?: string;
    targetTrackId?: string;
  };
  isNoticeAutofetchActive: () => boolean;
  createNativeNoticeFetcher: (_bridge: NativeAndroidBridge | null | undefined) => (() => Promise<string>) | undefined;
  loadAppVersionInfo: () => Promise<void>;
  getFrontPageRole: () => string;
  loadOfficialNotices: (_forceSync?: boolean) => Promise<void>;
  runSilentPostSetupOtaSync: () => Promise<void>;
  getPostAuthWarmupScheduled: () => boolean;
  setPostAuthWarmupScheduled: (_val: boolean) => void;
  rehydrateViewAsRoleFromStorage: () => void;
  stopAuthenticatedCloudListeners: () => void;
  startOwnUninstallLockListener: () => Promise<void>;
  startAuthSettingsListener: () => Promise<void>;
  startCustomRolesListener: () => Promise<void>;
  startUpdateRouterListener: () => Promise<void>;
  startFeatureControlsListener: () => Promise<void>;
  startAdminUninstallQueueListener: () => Promise<void>;
  ensureFirebaseCloudModals: () => Promise<typeof import('../ui/firebaseCloudModals')>;
  closeAllTopBarSheets: () => void;
}

let applyingRemoteVaultSnapshot = false;
let activeVaultInspectorCleanup: (() => Promise<void>) | null = null;
let unsubMasterAuthHandle: (() => void) | null = null;

export function setActiveVaultInspectorCleanup(fn: (() => Promise<void>) | null): void {
  activeVaultInspectorCleanup = fn;
}

export function getActiveVaultInspectorCleanup(): (() => Promise<void>) | null {
  return activeVaultInspectorCleanup;
}

export function stopMasterFirebaseAuthListener(): void {
  if (unsubMasterAuthHandle) {
    unsubMasterAuthHandle();
    unsubMasterAuthHandle = null;
  }
}

export function computeDualProgressSummary(
  deps: Pick<VaultAndAuthSyncDeps, 'state' | 'isChapterCompleted' | 'getWeakestChapterGroups' | 'loadAttempts'>,
): DualProgressSummary {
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
      const summary = deps.state.subjectsIndex.find((x) => x.id === sid);
      if (!summary) continue;
      for (const ch of summary.chapterSummaries) {
        const isDone = deps.isChapterCompleted(sid, ch.id);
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
    weakest: deps.getWeakestChapterGroups(deps.loadAttempts(), 'all')
      .filter((g) => g.total >= 3)
      .slice(0, 3)
      .map((g) => ({ subject: g.subject, chapter: g.label, acc: g.acc })),
    updatedAt: new Date().toISOString(),
  };
}

export function buildCurrentVaultPushPayload(
  deps: Pick<VaultAndAuthSyncDeps, 'state' | 'isChapterCompleted' | 'getWeakestChapterGroups' | 'loadAttempts'>,
): {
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
  const { state } = deps;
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
    attemptHistory: deps.loadAttempts().slice(-300),
    dualProgress: computeDualProgressSummary(deps),
  };
}

export function queueFirebaseVaultSync(
  deps: Pick<VaultAndAuthSyncDeps, 'state' | 'isChapterCompleted' | 'getWeakestChapterGroups' | 'loadAttempts'>,
): void {
  const { state } = deps;
  if (applyingRemoteVaultSnapshot) return;
  const payload = buildCurrentVaultPushPayload(deps);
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

export function absorbRemoteVaultSnapshotIntoAppState(
  deps: Pick<VaultAndAuthSyncDeps, 'state' | 'keys' | 'mergeAttempts' | 'isAnyModalOrInteractiveOverlayOpen' | 'renderApp'>,
  snap: StudentVaultSnapshot,
): void {
  const { state, keys } = deps;
  state.fb.vaultSnapshot = snap;
  if (snap.storageMode !== 'personal_firebase' && snap.storageMode !== 'cloud_sync') return;

  applyingRemoteVaultSnapshot = true;
  try {
    let changed = false;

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
          localStorage.setItem(keys.COMPLETED_CHAPTERS_KEY, JSON.stringify(mergedChapters));
        } catch {
          // ignore
        }
      }
    }

    if (Array.isArray(snap.attemptHistory) && snap.attemptHistory.length > 0) {
      const added = deps.mergeAttempts(snap.attemptHistory);
      if (added > 0) changed = true;
    }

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

    if (snap.streakDays > (state.analytics.streakDays || 1)) {
      state.analytics.streakDays = snap.streakDays;
      changed = true;
    }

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
        localStorage.setItem(keys.ANALYTICS_KEY, JSON.stringify(state.analytics));
        localStorage.setItem('bseb_chapter_focus_sessions_v1', JSON.stringify(state.focusStore));
        localStorage.setItem(keys.BOOKMARKS_KEY, JSON.stringify(state.bookmarks));
      } catch {
        // ignore local mirror error
      }
      if (!deps.isAnyModalOrInteractiveOverlayOpen() && !state.activeTest) {
        deps.renderApp();
      }
    }
  } finally {
    applyingRemoteVaultSnapshot = false;
  }
}

export async function mountStudentVaultForProfile(
  deps: Pick<
    VaultAndAuthSyncDeps,
    'state' | 'keys' | 'ui' | 'isChapterCompleted' | 'getWeakestChapterGroups' | 'loadAttempts' | 'mergeAttempts' | 'isAnyModalOrInteractiveOverlayOpen' | 'renderApp'
  >,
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
        absorbRemoteVaultSnapshotIntoAppState(deps, s);
      },
      onSyncError: (msg: string) => {
        deps.state.fb.vaultSyncToast = deps.ui(`Sync note: ${msg}`, `सिंक सूचना: ${msg}`);
      },
    },
  );
  queueFirebaseVaultSync(deps);
  return snap;
}

export function buildFirebaseUiCtx(
  deps: Pick<VaultAndAuthSyncDeps, 'state' | 'readViewAsPerspectiveId'>,
): FirebaseUiContext {
  const { state } = deps;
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
    viewAsPerspectiveId: deps.readViewAsPerspectiveId(),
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

export async function handleGoogleMasterSignIn(deps: VaultAndAuthSyncDeps): Promise<void> {
  const { state, ui } = deps;
  if (state.fb.authBusy) return;
  state.fb.authBusy = true;
  state.fb.authError = '';
  deps.renderApp();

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
      deps.saveSettings(state.settings);
    }
    saveStudentIdentity(res.profile.name, res.profile.district);
    state.fb.authBusy = false;
    deps.renderApp();
    schedulePostAuthDeferredWarmup(deps);

    if (res.isFirstTimeSetup && !isOnboardingDone()) {
      state.onboardingDraft.studentName = res.profile.name || '';
      state.onboardingStep = 1;
      state.onboardingOpen = true;
      deps.renderApp();
    } else {
      await mountStudentVaultForProfile(deps, res.profile, {
        interactive: true,
        allowRedirect: false,
      });
      state.fb.vaultSyncToast = ui(
        'Signed in · Central Progress Sync active',
        'साइन-इन सफल · सेंट्रल प्रोग्रेस सिंक सक्रिय',
      );
      deps.renderApp();
    }
    deps.requestCommunityStateRefresh(false);
  } catch (err) {
    state.fb.authBusy = false;
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('auth/redirect-initiated')) {
      deps.renderApp();
      return;
    }
    if (!msg.includes('popup-closed-by-user')) {
      state.fb.authError = ui(`Google Sign-In failed: ${msg}`, `Google साइन-इन विफल: ${msg}`);
    }
    deps.renderApp();
  }
}

export function getUserScopedLocalStorageKeys(keys: VaultStorageKeysConfig): readonly string[] {
  return [
    keys.COMPLETED_CHAPTERS_KEY,
    keys.ANALYTICS_KEY,
    keys.BOOKMARKS_KEY,
    keys.SAVED_QUESTIONS_KEY,
    keys.QUICK_REV_KEY,
    keys.DAILY_TARGET_PLAN_KEY,
    keys.SEEN_HISTORY_KEY,
    keys.ACTIVE_DATES_KEY,
    keys.SEEN_NOTICES_KEY,
    keys.DL_EBOOKS_KEY,
    keys.PREFS_KEY,
    keys.IN_PROGRESS_NOTES_KEY,
    keys.IN_PROGRESS_REV_KEY,
    keys.PRINT_PREFS_KEY,
    keys.CBT_EXAM_THEME_KEY,
    keys.CUSTOM_FLASHCARDS_KEY,
    'bseb_chapter_focus_sessions_v1',
    'bseb_ncert_chapter_quiz_scores_v1',
    'bseb_saarthi_pinned_topics_v1',
    'bseb_saarthi_exam_day_checklist_v1',
    'bseb_saarthi_omr_mode_v1',
    'bseb_saarthi_streak_freeze_v1',
    'bseb_local_topper_public_notes_v1',
    'bseb_saarthi_pending_crash_queue_v1',
    'bseb_student_district_v1',
    'abhyasos_target_track_v1',
    'bseb_daily_target_goal_v1',
    'bseb_student_avatar_v1',
    'bseb_onboarding_profile_v1',
    'bseb_completed_chapters_v1',
    'bseb_notes_studio_analytics_v1',
    keys.BOOKMARKS_KEY,
    'bseb_custom_snap_flashcards_v1',
    'abhyasos_tutor_custom_qs_v1',
    'abhyasos.emailVerified.v1',
    'abhyasos.verifiedPhone.v1',
    'abhyasos.cachedMasterProfile.v1',
    'abhyasos_attempt_history_v1',
    'bseb_cached_leaderboard_v1',
    'bseb_cached_community_state_v1',
    'abhyasos.questionBank.imported.v1',
    'abhyasos.questionOverrides.v1',
  ];
}

export function clearUserLocalDataOnSignOut(
  deps: Pick<
    VaultAndAuthSyncDeps,
    | 'state'
    | 'keys'
    | 'stopFocusTimerInterval'
    | 'getNativeBridge'
    | 'loadSettings'
    | 'applyDocumentTheme'
    | 'defaultAnalytics'
    | 'syncStreakFreezeShield'
    | 'loadQuickRevState'
    | 'loadSavedPrintState'
    | 'loadCbtExamTheme'
    | 'loadDailyTargetPlan'
  >,
): void {
  const { state, keys } = deps;
  deps.stopFocusTimerInterval();
  if (state.topicRecallTimerHandle !== null) {
    window.clearInterval(state.topicRecallTimerHandle);
    state.topicRecallTimerHandle = null;
  }
  state.topicRecallGate = null;

  try {
    getUserScopedLocalStorageKeys(keys).forEach((key) => localStorage.removeItem(key));
    localStorage.removeItem('abhyasos.viewAsPerspective.v1');
    localStorage.removeItem('abhyasos.viewAsTrack.v1');
    localStorage.removeItem('abhyasos_view_as_role_v1');
    localStorage.removeItem('abhyasos.demoStudentMode.v1');
    localStorage.removeItem('abhyasos.demoStudentProfile.v1');
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (key && (key.startsWith(keys.ENCRYPTED_VAULT_PREFIX) || key.startsWith('abhyasos.featureGrants.v1.'))) {
        localStorage.removeItem(key);
      }
    }
    state.fb.userFeatureGrants = {};
    state.fb.userFeatureGrantsUid = '';
  } catch {
    // ignore storage errors
  }

  try {
    const bridge = deps.getNativeBridge() as
      | (NativeAndroidBridge & { saveSavedQuestionsJson?: (_json: string) => void })
      | undefined;
    bridge?.saveCustomFlashcardsJson?.('[]');
    bridge?.saveSavedQuestionsJson?.('[]');
    bridge?.setStudentIdentity?.('Student', 'Patna');
  } catch {
    // ignore bridge errors on web preview
  }

  state.settings = deps.loadSettings();
  deps.applyDocumentTheme(state.settings.themeMode, state.settings.accentColor, state.settings.uiScale);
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

  state.completedChapters = {};
  state.bookmarks = [];
  state.savedQuestions = [];
  state.analytics = deps.defaultAnalytics();
  state.seenHistory = {};
  state.pinnedTopics = [];
  state.examDayChecklist = {};
  state.inProgressNotes = [];
  state.inProgressRevision = null;
  state.chapterQuizScores = {};
  state.chapterQuiz = null;
  state.focusStore = { byChapter: {}, history: [] };
  state.activeStudyDates = [];
  state.streakFreezeInfo = deps.syncStreakFreezeShield([]);
  try {
    localStorage.removeItem('bseb_saarthi_streak_freeze_v1');
  } catch {
    // ignore storage errors
  }
  state.noticesSeenIds = [];
  state.downloadedEbookIds = {};
  state.customFlashcards = [];
  state.quickRev = deps.loadQuickRevState();
  state.print = deps.loadSavedPrintState(state.settings);
  state.cbtExamTheme = deps.loadCbtExamTheme();
  state.cbtOmrMode = false;
  state.targetPlan = deps.loadDailyTargetPlan(state.settings.dailyTargetGoal);
  state.activeTrackId = loadSelectedTrackId();
  state.activeTest = null;
  state.pendingExamSession = null;
  state.pendingSprintLaunch = null;
  state.qrSprint = null;
  state.inAppPdfViewer = null;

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

export async function handleGoogleMasterSignOut(
  deps: Pick<
    VaultAndAuthSyncDeps,
    | 'state'
    | 'keys'
    | 'ui'
    | 'renderApp'
    | 'stopFocusTimerInterval'
    | 'getNativeBridge'
    | 'loadSettings'
    | 'applyDocumentTheme'
    | 'defaultAnalytics'
    | 'syncStreakFreezeShield'
    | 'loadQuickRevState'
    | 'loadSavedPrintState'
    | 'loadCbtExamTheme'
    | 'loadDailyTargetPlan'
  >,
): Promise<void> {
  if (activeVaultInspectorCleanup) {
    await activeVaultInspectorCleanup();
    activeVaultInspectorCleanup = null;
  }
  if (deps.state.fb.inspectorOpen || activeVaultInspectorCleanup) {
    const { closeActiveStudentVaultInspector } = await import('./adminInspectorService');
    await closeActiveStudentVaultInspector();
  }
  try {
    await disconnectStudentVault();
    await signOutMaster();
  } catch {
    // Network sign-out can fail; local cleanup must still happen on this device.
  } finally {
    clearUserLocalDataOnSignOut(deps);
  }
  cancelBackgroundContentPrefetch();
  deps.state.fb.vaultSyncToast = deps.ui(
    'Signed out — local study data cleared.',
    'साइन आउट हुआ — स्थानीय अध्ययन डेटा साफ़ किया गया।',
  );
  deps.renderApp();
}

const CONTENT_PREFETCH_MARKER_PREFIX = 'abhyasos.contentPrefetch.v1.';
let activePrefetchAbort: AbortController | null = null;
let activePrefetchUid: string | null = null;

export function cancelBackgroundContentPrefetch(): void {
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

export function scheduleBackgroundContentPrefetch(
  deps: Pick<VaultAndAuthSyncDeps, 'state' | 'ui' | 'getVisibleSubjects'>,
  uid: string,
): void {
  const { state, ui } = deps;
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

      const enabledSubjects = deps.getVisibleSubjects().map((s) => s.id);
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

export async function loadUserFeatureGrantsForUid(
  deps: Pick<VaultAndAuthSyncDeps, 'state' | 'renderApp'>,
  uid: string,
): Promise<void> {
  const { state } = deps;
  const cleanUid = String(uid || '').trim();
  if (!cleanUid) return;
  if (userFeatureGrantsAttemptedUid === cleanUid && state.fb.userFeatureGrantsUid === cleanUid) return;
  try {
    const svc = await import('./userEntitlementsService');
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
    deps.renderApp();
  } catch {
    // non-blocking; retry on next launch/render
  }
}

export function schedulePostAuthDeferredWarmup(deps: VaultAndAuthSyncDeps): void {
  const { state } = deps;
  if (deps.getPostAuthWarmupScheduled() || !state.fb.profile) return;
  deps.setPostAuthWarmupScheduled(true);
  const bridgeForPoll = deps.getNativeBridge();
  noticeSyncManager.startBackgroundPolling(
    15 * 60 * 1000,
    (res: NoticeSyncResult) => {
      if (!state.fb.profile || !deps.isNoticeAutofetchActive()) return;
      state.notices = filterNoticesForStudentProfile(res.notices, deps.getActiveStudentProfileScope());
      state.noticesLastSynced = res.syncedAtIso;
      state.noticesSyncSource = res.source;
      if (!deps.isAnyModalOrInteractiveOverlayOpen() && (state.tab === 'dashboard' || state.noticesDrawerOpen)) {
        deps.renderApp();
      }
    },
    deps.createNativeNoticeFetcher(bridgeForPoll),
    () => Boolean(state.fb.profile) && deps.isNoticeAutofetchActive(),
  );
  window.setTimeout(() => {
    if (!state.fb.profile) return;
    void deps.loadAppVersionInfo();
    const role = deps.getFrontPageRole();
    if ((role === 'student' || role === 'topper') && deps.isNoticeAutofetchActive()) {
      void deps.loadOfficialNotices(false);
    }
    if (isOnboardingDone()) {
      void deps.runSilentPostSetupOtaSync();
    }
    if (state.fb.profile?.uid) {
      void loadUserFeatureGrantsForUid(deps, state.fb.profile.uid);
      scheduleBackgroundContentPrefetch(deps, state.fb.profile.uid);
    }
  }, 400);
}

let authSessionEpoch = 0;

export function startMasterFirebaseAuthListener(deps: VaultAndAuthSyncDeps): void {
  const { state, ui } = deps;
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
      deps.rehydrateViewAsRoleFromStorage();
      deps.renderApp();
    })
    .catch((err) => {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('[AbhyasOS Auth] Redirect result error:', msg);
      state.fb.authError = ui(`Google Sign-In redirect failed: ${msg}`, `Google साइन-इन रीडायरेक्ट विफल: ${msg}`);
      deps.renderApp();
    });

  unsubMasterAuthHandle = subscribeMasterAuth((user) => {
    const epoch = ++authSessionEpoch;
    if (!user) {
      const wasSignedIn = Boolean(state.fb.profile || state.fb.signedInUid);
      const hadAuthFailure = state.fb.authProfileFetchFailed || Boolean(state.fb.authError);
      cancelBackgroundContentPrefetch();
      deps.stopAuthenticatedCloudListeners();
      noticeSyncManager.stopBackgroundPolling();
      deps.setPostAuthWarmupScheduled(false);
      state.fb.authReady = true;
      state.fb.authProfileFetchFailed = false;
      state.fb.signedInUid = '';
      state.fb.profile = null;
      state.fb.emailVerified = false;
      state.fb.ownDeletionRequest = null;
      void disconnectStudentVault();
      if (wasSignedIn || hadAuthFailure || state.guestPreview) {
        deps.renderApp();
      }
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
        state.fb.emailVerified = Boolean(user.emailVerified);
        deps.rehydrateViewAsRoleFromStorage();
        if (createdNew && !isOnboardingDone()) {
          state.onboardingDraft.studentName = profile.name || '';
          state.onboardingStep = 1;
          state.onboardingOpen = true;
        } else if (!createdNew) {
          state.onboardingOpen = false;
        }
        void deps.startOwnUninstallLockListener();
        void deps.startAuthSettingsListener();
        void deps.startCustomRolesListener();
        void deps.startUpdateRouterListener();
        void deps.startFeatureControlsListener();
        void fetchOwnDataDeletionRequest(profile.uid).then((req) => {
          if (epoch === authSessionEpoch && state.fb.profile?.uid === profile.uid) {
            state.fb.ownDeletionRequest = req;
            deps.renderApp();
          }
        }).catch(() => undefined);
        await mountStudentVaultForProfile(deps, profile, { interactive: false });
        if (epoch !== authSessionEpoch || state.fb.profile?.uid !== profile.uid) return;
        deps.requestCommunityStateRefresh(false);
        deps.renderApp();
        schedulePostAuthDeferredWarmup(deps);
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
                'Email sign-in Firebase Console में बंद है — Google Sign-In या Email OTP उपयोग करें।',
              )
            : err instanceof Error
              ? err.message
              : String(err);
        deps.renderApp();
      });
  });
}

export async function refreshTopperLeaderboard(deps: Pick<VaultAndAuthSyncDeps, 'state' | 'renderApp'>): Promise<void> {
  const { state } = deps;
  state.fb.topperLoading = true;
  deps.renderApp();
  try {
    state.fb.topperLeaderboard = await fetchAllIndiaTopperLeaderboard(state.fb.leaderboardConfig.maxEntries);
  } finally {
    state.fb.topperLoading = false;
    deps.renderApp();
  }
}

export async function openTopperLoungeModal(
  deps: Pick<VaultAndAuthSyncDeps, 'state' | 'ensureFirebaseCloudModals' | 'renderApp'>,
  initialTab: 'leaderboard' | 'hard_mock' | 'notes' = 'leaderboard',
): Promise<void> {
  const { state } = deps;
  state.fb.topperModalOpen = true;
  state.fb.topperTab = initialTab;
  state.fb.topperNotes = getMyLocalTopperNotes();
  state.fb.selectedTopperAuthor = null;
  await deps.ensureFirebaseCloudModals();
  deps.renderApp();
  if (state.fb.profile || state.fb.leaderboardConfig.allowGuestView !== false) {
    await refreshTopperLeaderboard(deps);
  }
}

export async function refreshMentorDistrictRoster(deps: Pick<VaultAndAuthSyncDeps, 'state' | 'renderApp'>): Promise<void> {
  const { state } = deps;
  if (!state.fb.profile) return;
  state.fb.mentorLoading = true;
  state.fb.mentorError = '';
  deps.renderApp();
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
    deps.renderApp();
  }
}

export async function openMentorHubModal(
  deps: Pick<VaultAndAuthSyncDeps, 'state' | 'ensureFirebaseCloudModals' | 'renderApp'>,
): Promise<void> {
  const { state } = deps;
  if (!state.fb.profile || (state.fb.profile.role !== 'mentor' && state.fb.profile.role !== 'admin')) return;
  state.fb.mentorModalOpen = true;
  state.fb.mentorDistrictFilter =
    state.fb.profile.role === 'admin' ? state.fb.mentorDistrictFilter || 'all' : state.fb.profile.district;
  await deps.ensureFirebaseCloudModals();
  deps.renderApp();
  await refreshMentorDistrictRoster(deps);
}

export async function closeVaultInspectorCleanly(deps: Pick<VaultAndAuthSyncDeps, 'state'>): Promise<void> {
  const { state } = deps;
  state.fb.inspectorOpen = false;
  state.fb.inspectorLoading = false;
  state.fb.inspectorData = null;
  if (activeVaultInspectorCleanup) {
    const fn = activeVaultInspectorCleanup;
    activeVaultInspectorCleanup = null;
    await fn();
  }
  if (state.fb.inspectorOpen || activeVaultInspectorCleanup) {
    const { closeActiveStudentVaultInspector } = await import('./adminInspectorService');
    await closeActiveStudentVaultInspector();
  }
}

export async function loadAdminCrashReports(deps: Pick<VaultAndAuthSyncDeps, 'state' | 'renderApp'>): Promise<void> {
  const { state } = deps;
  if (!state.fb.profile || state.fb.profile.role !== 'admin') return;
  state.fb.adminCrashLoading = true;
  state.fb.adminCrashError = '';
  deps.renderApp();
  const { fetchCrashReportsAsAdmin } = await import('./adminInspectorService');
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
    deps.renderApp();
  }
}

export async function loadAdminAuditLogs(deps: Pick<VaultAndAuthSyncDeps, 'state' | 'renderApp'>): Promise<void> {
  const { state } = deps;
  if (!state.fb.profile || state.fb.profile.role !== 'admin') return;
  state.fb.adminAuditLoading = true;
  deps.renderApp();
  try {
    const { fetchAdminAuditLogs } = await import('./adminInspectorService');
    state.fb.adminAuditLogs = await fetchAdminAuditLogs({ callerProfile: state.fb.profile, maxEntries: 50 });
  } catch (err) {
    state.fb.adminError = formatFirestoreErrorForUser(err, 'Failed to load audit log.', state.settings.studyMedium === 'en' ? 'en' : 'hi');
  } finally {
    state.fb.adminAuditLoading = false;
    deps.renderApp();
  }
}

export async function loadAdminDeletionRequests(deps: Pick<VaultAndAuthSyncDeps, 'state' | 'renderApp'>): Promise<void> {
  const { state } = deps;
  if (!state.fb.profile || state.fb.profile.role !== 'admin') return;
  state.fb.adminDeletionLoading = true;
  state.fb.adminDeletionStatus = '';
  deps.renderApp();
  try {
    const { fetchDataDeletionRequests } = await import('./adminInspectorService');
    state.fb.adminDeletionRequests = await fetchDataDeletionRequests({ callerProfile: state.fb.profile, maxEntries: 50 });
  } catch (err) {
    state.fb.adminDeletionStatus = formatFirestoreErrorForUser(
      err,
      'Failed to load deletion requests.',
      state.settings.studyMedium === 'en' ? 'en' : 'hi',
    );
  } finally {
    state.fb.adminDeletionLoading = false;
    deps.renderApp();
  }
}

export async function loadAdminTeamRooms(deps: Pick<VaultAndAuthSyncDeps, 'state' | 'renderApp'>): Promise<void> {
  const { state } = deps;
  if (!state.fb.profile || state.fb.profile.role !== 'admin') return;
  try {
    state.fb.adminTeamRooms = await fetchExamRooms(30);
  } catch {
    state.fb.adminTeamRooms = [];
  }
  deps.renderApp();
}

export async function loadAdminUsersPageAt(
  deps: Pick<VaultAndAuthSyncDeps, 'state' | 'ui' | 'renderApp'>,
  pageIdx: number,
): Promise<void> {
  const { state, ui } = deps;
  if (!state.fb.profile || state.fb.profile.role !== 'admin') return;
  state.fb.adminLoading = true;
  state.fb.adminError = '';
  deps.renderApp();
  try {
    const cursor = state.fb.adminCursorStack[pageIdx] ?? null;
    const { fetchAdminUsersPage } = await import('./adminInspectorService');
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
    deps.renderApp();
  }
}

export async function openAdminDashboardModal(
  deps: Pick<
    VaultAndAuthSyncDeps,
    'state' | 'ui' | 'closeAllTopBarSheets' | 'ensureFirebaseCloudModals' | 'renderApp' | 'startAdminUninstallQueueListener'
  >,
): Promise<void> {
  const { state } = deps;
  if (!state.fb.profile || state.fb.profile.role !== 'admin') return;
  deps.closeAllTopBarSheets();
  state.fb.adminModalOpen = true;
  state.fb.adminPageIndex = 0;
  state.fb.adminCursorStack = [null];
  state.fb.adminToast = '';
  await closeVaultInspectorCleanly(deps);
  await deps.ensureFirebaseCloudModals();
  deps.renderApp();
  void deps.startAdminUninstallQueueListener();
  await Promise.all([loadAdminUsersPageAt(deps, 0), loadAdminCrashReports(deps)]);
}
