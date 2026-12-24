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
import type { DashboardChartsOptions } from '@shared/charts/dashboardCharts';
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
  normalizeProfileBoard,
  normalizeProfileGoalCategory,
  normalizeProfileStream,
  inferStreamFromSubjects,
  isOfficialNoticeAutofetchEligible,
} from '@shared/utils/profileBuilderShared';
import {
  resolveAllowedThemes,
  resolveFeatureAccess,
  type FeatureGrantMap,
} from '@shared/utils/featureEntitlementsShared';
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
  APP_FEATURES_CATALOG,
  FEATURE_CONTROL_SCOPES,
  readCachedFeatureControls,
  getFeatureRestrictionReason,
  type AppFeatureId,
  type FeatureControlsConfig,
} from './services/featureControlService';
import type { AdminQuestionType, CompactSubjectSummary, SyncedAdminQuestion } from './services/adminQuestionSyncService';
import {
  getOrCreateLocalDeviceUuid,
  getLocalStudentDistrict,
  getStudentIdentity,
  saveStudentIdentity,
  submitLeaderboardScore,
  buildLocalLeaderboardSnapshot,
  fetchLeaderboardRemote,
  loadCachedCommunityState,
  fetchLiveCommunityStateRemote,
  isFirebaseCommunityConfigured,
  onCommunitySyncEvent,
  computeStudyXpBreakdown,
  encodeStudyXpTag,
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
  formatFirestoreErrorForUser,
  updateMasterTopperMilestone,
  createExamRoom,
  fetchExamRoom,
  updateExamRoom,
  submitExamRoomResult,
  fetchQuestionReports,
  fetchExamRooms,
  fetchOwnDataDeletionRequest,
  type DataDeletionRequestDoc,
  type MasterUserProfile,
  type UserRole,
} from './services/masterFirebase';
import {
  connectStudentVault,
  disconnectStudentVault,
  scheduleVaultProgressPush,
  getActiveStudentVaultSnapshot,
  resetStudentVaultSnapshot,
  type StudentVaultSnapshot,
  type VaultBookmarkEntry,
  type VaultFocusLogEntry,
  type VaultTestHistoryEntry,
} from './services/studentVaultService';
import {
  fetchEdgeContentJson,
  isEdgeContentCached,
  getContentCdnConfigSync,
  subscribeContentCdnConfig,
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
  getMyLocalTopperNotes,
  fetchMentorDistrictStudents,
  type TopperShowcaseEntry,
  type TopperStrategyNote,
  type MentorDistrictStudent,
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

// ---- Tiny sync storage mirrors (logic-identical copies of the storage
// helpers in packages/shared/utils/examPackUiShared.ts: ATTEMPT_HISTORY_KEY /
// EXAM_DATES_KEY section, getWeakestChapterGroups and mergeAttempts).
// These run on synchronous boot paths (vault push payload, dashboard
// counters, dual-progress summary), so they cannot live in the lazily
// imported exam-pack UI chunk.
const ATTEMPT_HISTORY_KEY = 'abhyasos_attempt_history_v1';

function loadAttempts(): AttemptRecord[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(ATTEMPT_HISTORY_KEY) || '[]') as unknown;
    return Array.isArray(parsed) ? (parsed as AttemptRecord[]) : [];
  } catch {
    return [];
  }
}

function recordAttempts(items: AttemptRecord[]): void {
  if (!items || items.length === 0) return;
  try {
    const all = [...loadAttempts(), ...items].slice(-800);
    localStorage.setItem(ATTEMPT_HISTORY_KEY, JSON.stringify(all));
  } catch {
    /* storage unavailable */
  }
}

function getWeakestChapterGroups(attempts: AttemptRecord[], scope: 'all' | 'NEET' | 'JEE' | 'board'): WeakChapterGroup[] {
  const filtered = (scope === 'all' ? attempts : attempts.filter((a) => a.scope === scope)).filter((a) => a.attempted);
  const map = new Map<string, WeakChapterGroup & { chapterTitle: string }>();
  for (const a of filtered) {
    const key = `${a.subjectId || a.subject}|${a.chapterId ?? a.chapterTitle}`;
    const g = map.get(key) || {
      subject: a.subject,
      subjectId: a.subjectId,
      chapterId: a.chapterId,
      label: a.chapterTitle,
      chapterTitle: a.chapterTitle,
      total: 0,
      correct: 0,
      acc: 0,
    };
    g.total += 1;
    if (a.correct) g.correct += 1;
    map.set(key, g);
  }
  return [...map.values()]
    .map((g) => ({ ...g, acc: g.total > 0 ? Math.round((g.correct / g.total) * 100) : 0 }))
    .sort((x, y) => x.acc - y.acc || y.total - x.total);
}

function mergeAttempts(remote: AttemptRecord[]): number {
  if (!Array.isArray(remote) || remote.length === 0) return 0;
  const existing = loadAttempts();
  const byId = new Map(existing.map((a) => [a.id, a]));
  let added = 0;
  for (const item of remote) {
    if (!item || typeof item !== 'object' || !item.id || byId.has(item.id)) continue;
    byId.set(item.id, item);
    added += 1;
  }
  if (added > 0) {
    const merged = [...byId.values()].sort((a, b) => (a.ts || 0) - (b.ts || 0)).slice(-800);
    try {
      localStorage.setItem(ATTEMPT_HISTORY_KEY, JSON.stringify(merged));
    } catch {
      /* storage unavailable */
    }
  }
  return added;
}

const EXAM_DATES_KEY = 'abhyasos_exam_dates_v1';

function loadExamDates(): Record<ExamDateKey, string> {
  try {
    const parsed = JSON.parse(localStorage.getItem(EXAM_DATES_KEY) || '{}') as Record<string, unknown>;
    return {
      board: typeof parsed.board === 'string' ? parsed.board : '',
      neet: typeof parsed.neet === 'string' ? parsed.neet : '',
      jee: typeof parsed.jee === 'string' ? parsed.jee : '',
    };
  } catch {
    return { board: '', neet: '', jee: '' };
  }
}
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
import {
  type TopicTaxonomyMap,
  prioritizeItemsByTopicScope,
  expandHierarchyDraftSelection,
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
  hexToRgba,
  pickContrastInkForHex,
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

const LIVE_SYSTEM_EVENTS_LOG_KEY = 'abhyas_live_system_events_v1';

function loadSystemLiveEventsArchive(): LiveSystemEventArchiveItem[] {
  try {
    const raw = localStorage.getItem(LIVE_SYSTEM_EVENTS_LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 30) : [];
  } catch {
    return [];
  }
}

function recordSystemLiveEventArchive(item: {
  eventId: string;
  title: string;
  subjectId: string;
  pattern?: string;
  durationMinutes?: number;
  chaptersCsv?: string;
  startedAtIso?: string;
  endsAtIso?: string;
}): void {
  const id = String(item.eventId || '').trim();
  if (!id) return;
  try {
    const nowIso = new Date().toISOString();
    const list = loadSystemLiveEventsArchive();
    const existingIdx = list.findIndex((x) => x.eventId === id);
    const nextEntry: LiveSystemEventArchiveItem = {
      eventId: id,
      title: String(item.title || 'Live Test').trim() || 'Live Test',
      subjectId: String(item.subjectId || 'biology').trim() || 'biology',
      pattern: String(item.pattern || '70m'),
      durationMinutes: Number(item.durationMinutes || 60),
      chaptersCsv: item.chaptersCsv || '',
      startedAtIso: item.startedAtIso || (existingIdx >= 0 ? list[existingIdx].startedAtIso : nowIso),
      endsAtIso: item.endsAtIso || (existingIdx >= 0 ? list[existingIdx].endsAtIso : ''),
      lastSeenAtIso: nowIso,
    };
    if (existingIdx >= 0) {
      list.splice(existingIdx, 1);
    }
    list.unshift(nextEntry);
    localStorage.setItem(LIVE_SYSTEM_EVENTS_LOG_KEY, JSON.stringify(list.slice(0, 30)));
  } catch {
    // ignore storage quota issues
  }
}

const ANALYTICS_KEY = 'bseb_notes_studio_analytics_v2';
const PREFS_KEY = 'bseb_notes_studio_settings_v1';
const EYE_SHIELD_KEY = 'abhyas_eye_shield';
const BOOKMARKS_KEY = 'bseb_notes_studio_bookmarks_v1';
const COMPLETED_CHAPTERS_KEY = 'bseb_notes_studio_completed_chapters_v1';
const ACTIVE_DATES_KEY = 'bseb_active_study_dates_v1';
const SEEN_NOTICES_KEY = 'bseb_seen_notices_v1';
const DL_EBOOKS_KEY = 'bseb_downloaded_ebooks_v1';
const SEEN_HISTORY_KEY = 'bseb_seen_history_v1';

// ==================== SMART ANTI-REPETITION HISTORY ENGINE ====================
type SeenHistoryMap = Record<string, number>;

function loadSeenHistory(): SeenHistoryMap {
  try {
    const raw = localStorage.getItem(SEEN_HISTORY_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as SeenHistoryMap) : {};
  } catch {
    return {};
  }
}

function saveSeenHistory(map: SeenHistoryMap): void {
  try {
    const entries = Object.entries(map);
    const trimmed =
      entries.length > 1800
        ? Object.fromEntries(entries.sort((a, b) => b[1] - a[1]).slice(0, 1500))
        : map;
    localStorage.setItem(SEEN_HISTORY_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore storage errors
  }
}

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

function getTodayIsoLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function loadActiveStudyDates(): string[] {
  try {
    const raw = localStorage.getItem(ACTIVE_DATES_KEY);
    const arr = raw ? (JSON.parse(raw) as unknown) : [];
    const list = Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string') : [];
    const today = getTodayIsoLocal();
    if (!list.includes(today)) list.push(today);
    return list.slice(-45);
  } catch {
    return [getTodayIsoLocal()];
  }
}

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

function loadSeenNoticeIds(): string[] {
  try {
    const raw = localStorage.getItem(SEEN_NOTICES_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveSeenNoticeIds(ids: string[]): void {
  try {
    localStorage.setItem(SEEN_NOTICES_KEY, JSON.stringify(ids.slice(-120)));
  } catch {
    // ignore
  }
}

function loadDownloadedEbooks(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(DL_EBOOKS_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : {};
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

function saveDownloadedEbooks(map: Record<string, boolean>): void {
  try {
    localStorage.setItem(DL_EBOOKS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}



const SAVED_QUESTIONS_KEY = 'bseb_saved_questions_v1';

function loadSavedQuestions(): SavedQuestionBookmark[] {
  try {
    const bridge = (
      window as unknown as { AndroidBridge?: { getSavedQuestionsJson?: () => string } }
    ).AndroidBridge;
    const nativeRaw = bridge?.getSavedQuestionsJson?.();
    if (nativeRaw && nativeRaw.trim().startsWith('[')) {
      const parsed = JSON.parse(nativeRaw);
      if (Array.isArray(parsed)) {
        try {
          localStorage.setItem(SAVED_QUESTIONS_KEY, JSON.stringify(parsed.slice(0, 200)));
        } catch {
          // ignore localStorage mirror errors
        }
        return parsed as SavedQuestionBookmark[];
      }
    }
    const raw = localStorage.getItem(SAVED_QUESTIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedQuestionBookmark[]) : [];
  } catch {
    return [];
  }
}

function saveSavedQuestions(list: SavedQuestionBookmark[]): void {
  const payload = JSON.stringify(list.slice(0, 200));
  try {
    localStorage.setItem(SAVED_QUESTIONS_KEY, payload);
  } catch {
    // ignore storage errors
  }
  try {
    const bridge = (
      window as unknown as { AndroidBridge?: { saveSavedQuestionsJson?: (_json: string) => void } }
    ).AndroidBridge;
    bridge?.saveSavedQuestionsJson?.(payload);
  } catch {
    // ignore bridge errors on web preview
  }
}

function questionBookmarkKey(subjectId: string, kind: 'mcq' | 'short' | 'long', questionText: string): string {
  return `${subjectId}_${kind}_${hashStr((questionText || '').trim().slice(0, 90))}`;
}

function loadBookmarks(): ChapterBookmark[] {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    return raw ? (JSON.parse(raw) as ChapterBookmark[]) : [];
  } catch {
    return [];
  }
}

function saveBookmarks(list: ChapterBookmark[]): void {
  try {
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
  queueFirebaseVaultSync();
}

function chapterCompletionKey(subjectId: string, chapterId: number): string {
  return `${subjectId}:${chapterId}`;
}

function loadCompletedChapters(): Record<string, number> {
  const result: Record<string, number> = {};
  const absorb = (raw: string | null | undefined) => {
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        parsed.forEach((k) => {
          if (typeof k === 'string' && k.includes(':')) result[k] = Date.now();
        });
      } else if (parsed && typeof parsed === 'object') {
        Object.entries(parsed as Record<string, unknown>).forEach(([k, v]) => {
          if (k.includes(':') && v) {
            result[k] = typeof v === 'number' ? v : Date.now();
          }
        });
      }
    } catch {
      // ignore malformed JSON
    }
  };
  try {
    absorb(localStorage.getItem(COMPLETED_CHAPTERS_KEY));
  } catch {
    // ignore storage errors
  }
  try {
    const bridge = (
      window as unknown as { AndroidBridge?: { getCompletedChaptersJson?: () => string } }
    ).AndroidBridge;
    if (bridge?.getCompletedChaptersJson) {
      absorb(bridge.getCompletedChaptersJson());
      if (Object.keys(result).length > 0) {
        try {
          localStorage.setItem(COMPLETED_CHAPTERS_KEY, JSON.stringify(result));
        } catch {
          // ignore storage errors
        }
      }
    }
  } catch {
    // ignore bridge errors on web
  }
  return result;
}

function saveCompletedChapters(map: Record<string, number>): void {
  const serialized = JSON.stringify(map);
  try {
    localStorage.setItem(COMPLETED_CHAPTERS_KEY, serialized);
  } catch {
    // ignore storage errors
  }
  try {
    const bridge = (
      window as unknown as { AndroidBridge?: { saveCompletedChaptersJson?: (_json: string) => void } }
    ).AndroidBridge;
    bridge?.saveCompletedChaptersJson?.(serialized);
  } catch {
    // ignore bridge errors on web
  }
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



const CUSTOM_FLASHCARDS_KEY = 'bseb_custom_flashcards_v1';
const PRINT_PREFS_KEY = 'bseb_notes_studio_print_v1';

function containsUrduScript(text: string): boolean {
  return /[\u0600-\u06FF]/.test(String(text || ''));
}

function loadCustomSnapFlashcards(): CustomSnapFlashcard[] {
  try {
    const bridge = (window as unknown as { AndroidBridge?: { getCustomFlashcardsJson?: () => string } }).AndroidBridge;
    const raw =
      (bridge && typeof bridge.getCustomFlashcardsJson === 'function' ? bridge.getCustomFlashcardsJson() : '') ||
      localStorage.getItem(CUSTOM_FLASHCARDS_KEY) ||
      '[]';
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x) => x && typeof x.front === 'string' && typeof x.back === 'string')
      .map((x) => ({
        id: String(x.id || `snap_${Date.now()}`),
        subjectId: String(x.subjectId || 'biology'),
        chapterId: Number(x.chapterId || 1),
        front: String(x.front).trim(),
        back: String(x.back).trim(),
        isUrdu: Boolean(x.isUrdu || containsUrduScript(`${x.front} ${x.back}`)),
        createdAt: Number(x.createdAt || Date.now()),
      }));
  } catch {
    return [];
  }
}

function saveCustomSnapFlashcards(cards: CustomSnapFlashcard[]): void {
  try {
    const json = JSON.stringify(cards);
    localStorage.setItem(CUSTOM_FLASHCARDS_KEY, json);
    const bridge = (window as unknown as { AndroidBridge?: { saveCustomFlashcardsJson?: (_j: string) => void } }).AndroidBridge;
    if (bridge && typeof bridge.saveCustomFlashcardsJson === 'function') {
      bridge.saveCustomFlashcardsJson(json);
    }
  } catch {
    // ignore storage errors
  }
}

function sanitizeEnabledSubjects(raw: unknown, fallbackLang: ActiveLanguageSubject = 'hindi', classLevel: string = '12', board11: string = 'CBSE'): string[] {
  const sfx = classSubjectSuffix(classLevel, board11);
  const defaults = ['physics', 'chemistry', 'mathematics', 'biology', 'english', fallbackLang].map((id) => `${id}${sfx}`);
  if (!Array.isArray(raw)) {
    return defaults;
  }
  const clean = Array.from(
    new Set(
      raw
        .map((x) => String(x || ''))
        .filter((id) => (ALL_SUBJECT_IDS as readonly string[]).includes(id))
        // Class filter: ids of another class must not linger after a class change
        // (they made the subject list look stuck on the previous class).
        .filter((id) => subjectClassLevelOf(id) === normalizeClassLevel(classLevel)),
    ),
  );
  return clean.length > 0 ? clean : defaults;
}

function loadSettings(): StoredSettings {
  const defaults: StoredSettings = {
    themeMode: 'abhyas-dark',
    accentColor: '',
    uiScale: 1,
    classLevel: '12',
    board11: 'CBSE',
    board12: 'BSEB',
    goalCategory: 'board',
    board: 'BSEB',
    stream: 'pcmb',
    targetTrackId: 'bseb_science',
    enabledSubjects: [...DEFAULT_ENABLED_SUBJECTS],
    defaultSubjectId: 'physics',
    defaultPrintPreset: 'exam',
    studyMedium: 'hi',
    activeLanguageSubject: 'hindi',
    subjectiveEvaluator: 'rubric',
    ttsSpeechRate: 1.0,
    useHandwrittenFont: false,
    pyqFilterMode: 'all',
    studentName: '',
    studentAvatar: 'scholar',
    dailyTargetGoal: 25,
    targetBoardScore: 90,
  };
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<StoredSettings>;
    const lang: ActiveLanguageSubject = isUrduSubjectId(parsed.activeLanguageSubject || '') ? 'urdu' : 'hindi';
    const mode = normalizeThemeMode(parsed.themeMode);
    const scaleNum = Number(parsed.uiScale);
    const uiScale = [0.9, 1, 1.12, 1.25].includes(scaleNum) ? scaleNum : 1;
    const accent = typeof parsed.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.accentColor) ? parsed.accentColor : '';
    const evalMode: 'rubric' = 'rubric';
    const rawRate = Number(parsed.ttsSpeechRate);
    const ttsRate = [0.85, 1.0, 1.25, 1.5].includes(rawRate) ? rawRate : 1.0;
    const savedName = typeof parsed.studentName === 'string' ? parsed.studentName.trim().slice(0, 48) : defaults.studentName;
    const savedAvatar = typeof parsed.studentAvatar === 'string' && parsed.studentAvatar.trim() ? parsed.studentAvatar.trim().slice(0, 24) : 'scholar';
    const rawGoal = Number(parsed.dailyTargetGoal);
    const dailyTargetGoal = Number.isFinite(rawGoal) && rawGoal >= 10 && rawGoal <= 100 ? Math.round(rawGoal) : 25;
    const rawTargetScore = Number(parsed.targetBoardScore);
    const targetBoardScore = [75, 85, 90, 95].includes(rawTargetScore) ? rawTargetScore : 90;
    return {
      ...defaults,
      ...parsed,
      themeMode: mode,
      accentColor: accent,
      uiScale,
      classLevel: normalizeClassLevel(parsed.classLevel),
      board11: parsed.board11 === 'BSEB' || (Array.isArray(parsed.enabledSubjects) && parsed.enabledSubjects.some((x) => String(x).endsWith('bseb11'))) ? 'BSEB' : 'CBSE',
      board12: parsed.board12 === 'CBSE' || (Array.isArray(parsed.enabledSubjects) && parsed.enabledSubjects.some((x) => String(x).endsWith('cb12'))) ? 'CBSE' : 'BSEB',
      goalCategory: normalizeProfileGoalCategory(parsed.goalCategory),
      board: normalizeProfileBoard(parsed.board || (parsed.board11 === 'BSEB' ? 'BSEB' : 'BSEB')),
      stream: normalizeProfileStream(parsed.stream),
      targetTrackId: typeof parsed.targetTrackId === 'string' && parsed.targetTrackId.trim() ? parsed.targetTrackId.trim() : defaults.targetTrackId,
      activeLanguageSubject: lang,
      subjectiveEvaluator: evalMode,
      ttsSpeechRate: ttsRate,
      studentName: savedName,
      studentAvatar: savedAvatar,
      dailyTargetGoal,
      targetBoardScore,
      enabledSubjects: Array.from(
        new Set(
          sanitizeEnabledSubjects(parsed.enabledSubjects, lang, normalizeClassLevel(parsed.classLevel), parsed.board11 === 'BSEB' || (Array.isArray(parsed.enabledSubjects) && parsed.enabledSubjects.some((x) => String(x).endsWith('bseb11'))) ? 'BSEB' : 'CBSE').map((id) => `${baseSubjectIdOf(id)}${classSubjectSuffix(normalizeClassLevel(parsed.classLevel), parsed.board11 === 'BSEB' || (Array.isArray(parsed.enabledSubjects) && parsed.enabledSubjects.some((x) => String(x).endsWith('bseb11'))) ? 'BSEB' : 'CBSE')}`),
        ),
      ),
    };
  } catch {
    return defaults;
  }
}

function saveSettings(s: StoredSettings): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(s));
  } catch {
    // ignore storage errors
  }
}

// Eye Shield is a warm comfort layer over whatever theme is active — it never
// switches Dark/Light (unlike the "Eye-Shield" palette inside Settings).
function isEyeShieldOn(): boolean {
  try {
    return localStorage.getItem(EYE_SHIELD_KEY) === '1';
  } catch {
    return false;
  }
}

function applyEyeShield(on: boolean): void {
  document.documentElement.classList.toggle('eye-shield-active', on);
  try {
    localStorage.setItem(EYE_SHIELD_KEY, on ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

const DAILY_TARGET_PLAN_KEY = 'bseb_daily_target_plan_v1';

function loadDailyTargetPlan(fallbackGoal = 25): DailyTargetPlan {
  const safeQ = ([15, 25, 40, 60].includes(fallbackGoal) ? fallbackGoal : 25) as 15 | 25 | 40 | 60;
  const defaults: DailyTargetPlan = {
    focusSubjectId: 'auto',
    chaptersGoal: 1,
    cardsGoal: 10,
    questionsGoal: safeQ,
    practiceLayer: 3,
    pacePreset: safeQ >= 40 ? 'topper' : safeQ <= 15 ? 'sprint' : 'standard',
  };
  try {
    const raw = localStorage.getItem(DAILY_TARGET_PLAN_KEY);
    if (!raw) return defaults;
    const p = JSON.parse(raw) as Partial<DailyTargetPlan>;
    const ch = ([1, 2, 3].includes(Number(p.chaptersGoal)) ? Number(p.chaptersGoal) : 1) as 1 | 2 | 3;
    const cd = ([10, 20, 30].includes(Number(p.cardsGoal)) ? Number(p.cardsGoal) : 10) as 10 | 20 | 30;
    const qs = ([10, 15, 25, 40, 60].includes(Number(p.questionsGoal)) ? Number(p.questionsGoal) : safeQ) as 10 | 15 | 25 | 40 | 60;
    const ly = ([0, 1, 2, 3, 4].includes(Number(p.practiceLayer)) ? Number(p.practiceLayer) : 3) as 0 | 1 | 2 | 3 | 4;
    const pc = p.pacePreset === 'sprint' || p.pacePreset === 'topper' ? p.pacePreset : 'standard';
    return {
      focusSubjectId: 'auto',
      chaptersGoal: ch,
      cardsGoal: cd,
      questionsGoal: qs,
      practiceLayer: ly,
      pacePreset: pc,
    };
  } catch {
    return defaults;
  }
}

function saveDailyTargetPlan(plan: DailyTargetPlan): void {
  try {
    localStorage.setItem(DAILY_TARGET_PLAN_KEY, JSON.stringify({ ...plan, focusSubjectId: 'auto' }));
  } catch {
    // ignore storage errors
  }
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

function loadSavedPrintState(settings: StoredSettings): PrintState {
  const defaults: PrintState = {
    fontSizePx: 11.5,
    lineHeight: 1.4,
    marginMm: 8,
    columnCount: 2,
    orientation: 'portrait',
    inkMode: 'full',
    hideAnswers: false,
    includeTheory: true,
    includeDiagrams: true,
    includeTables: true,
    includeSolvedExamples: true,
    includeVvi: true,
    includeObjectivePyqs: true,
    includeShortPyqs: true,
    includeLongPyqs: true,
    includeExpected2027: true,
    includePageHeader: true,
    useHandwrittenFont: settings.useHandwrittenFont,
    pyqFilterMode: settings.pyqFilterMode,
    realPhysicalScale: false,
  };
  try {
    const raw = localStorage.getItem(PRINT_PREFS_KEY);
    if (!raw) return defaults;
    return { ...defaults, ...JSON.parse(raw) };
  } catch {
    return defaults;
  }
}

function savePrintState(p: PrintState): void {
  try {
    localStorage.setItem(PRINT_PREFS_KEY, JSON.stringify(p));
  } catch {
    // ignore storage errors
  }
}

function syncThemeWithNativeAndroid(themeId: string, statusBarHex: string, isLightTheme: boolean): void {
  try {
    const bridge = (window as unknown as { AndroidBridge?: NativeAndroidBridge; NativeBridge?: NativeAndroidBridge }).AndroidBridge
      || (window as unknown as { NativeBridge?: NativeAndroidBridge }).NativeBridge;
    if (!bridge) return;
    if (typeof bridge.syncAppTheme === 'function') {
      bridge.syncAppTheme(themeId, statusBarHex, isLightTheme);
    } else if (themeId && typeof bridge.setThemeMode === 'function') {
      bridge.setThemeMode(themeId);
    }
  } catch {
    // ignore outside Android WebView
  }
}

function applyDocumentTheme(mode: ThemeMode, accentHex = '', uiScale = 1, notifyNative = true): void {
  const normMode = normalizeThemeMode(mode);
  const resolved = resolveEffectiveThemeId(normMode);
  const preset = getThemePresetMeta(resolved);
  const root = document.documentElement;
  const body = document.body;
  const isDarkTheme = !preset.isLight;
  root.setAttribute('data-theme', resolved);
  root.style.colorScheme = isDarkTheme ? 'dark' : 'light';
  const metaTheme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (metaTheme) metaTheme.content = preset.statusBarHex;
  if (body) {
    body.setAttribute('data-theme', resolved);
    body.classList.remove(
      'theme-abhyas-dark',
      'theme-abhyas-light',
      'theme-editorial',
      'theme-light',
      'theme-sepia',
      'theme-midnight',
      'theme-amoled',
      'theme-cyber',
      'theme-eye-shield',
      'dark',
      'light',
    );
    body.classList.add(`theme-${resolved}`, isDarkTheme ? 'dark' : 'light');
  }
  if (accentHex && /^#[0-9a-fA-F]{6}$/.test(accentHex)) {
    root.style.setProperty('--brand', accentHex);
    root.style.setProperty('--brand-dark', accentHex);
    root.style.setProperty('--accent-primary', accentHex);
    root.style.setProperty('--brand-soft', hexToRgba(accentHex, isDarkTheme ? 0.22 : 0.12));
    root.style.setProperty('--badge-bg', hexToRgba(accentHex, isDarkTheme ? 0.22 : 0.12));
    root.style.setProperty('--brand-ink', pickContrastInkForHex(accentHex));
  } else {
    root.style.removeProperty('--brand');
    root.style.removeProperty('--brand-dark');
    root.style.removeProperty('--accent-primary');
    root.style.removeProperty('--brand-soft');
    root.style.removeProperty('--badge-bg');
    root.style.removeProperty('--brand-ink');
  }
  const safeScale = [0.9, 1, 1.12, 1.25].includes(uiScale) ? uiScale : 1;
  root.style.setProperty('--ui-scale', String(safeScale));
  root.style.fontSize = `${Math.round(16 * safeScale * 100) / 100}px`;
  if (notifyNative) {
    syncThemeWithNativeAndroid(normMode, preset.statusBarHex, preset.isLight);
  }
}

const ENCRYPTED_VAULT_PREFIX = 'bseb_encrypted_local_vault_v1_';

// loadCbtExamTheme() / saveCbtExamTheme() moved to src/ui/cbtPage.ts

function applyCbtExamThemeInPlace(mode: 'light' | 'dark', notifyNative = true): void {
  if (typeof document === 'undefined') return;
  document.body.setAttribute('data-exam-theme', mode);
  document.querySelectorAll<HTMLElement>('.cbt-exam-shell, .cbt-palette-backdrop, .cbt-submit-modal-backdrop').forEach((el) => {
    el.setAttribute('data-exam-theme', mode);
  });
  const btn = document.getElementById('btnToggleCbtExamTheme');
  if (btn) {
    const isDark = mode === 'dark';
    btn.classList.toggle('is-dark', isDark);
    btn.classList.toggle('is-light', !isDark);
    btn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
    btn.setAttribute(
      'title',
      isDark ? ui('Switch to White Exam Paper', 'व्हाइट पेपर मोड पर बदलें') : ui('Switch to Dark AMOLED Exam Mode', 'डार्क AMOLED मोड पर बदलें'),
    );
    btn.setAttribute(
      'aria-label',
      isDark ? ui('Switch to White Exam Paper Theme', 'श्वेत परीक्षा पेपर थीम पर बदलें') : ui('Switch to Dark AMOLED Exam Theme', 'डार्क AMOLED परीक्षा थीम पर बदलें'),
    );
    const ico = btn.querySelector('.cbt-theme-ico');
    const lbl = btn.querySelector('.cbt-theme-lbl');
    if (ico) ico.textContent = isDark ? '☀️' : '🌙';
    if (lbl) lbl.textContent = isDark ? ui('White', 'श्वेत') : ui('Dark', 'डार्क');
  }
  if (notifyNative) {
    const isDark = mode === 'dark';
    syncThemeWithNativeAndroid('', isDark ? '#000000' : '#FFFFFF', !isDark);
  }
}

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

function defaultAnalytics(): AnalyticsState {
  return {
    history: [],
    streakDays: 1,
    lastPracticeDate: new Date().toISOString().slice(0, 10),
    chapterStats: {},
    subjectStats: {},
    resumableTest: null,
  };
}

function loadAnalytics(): AnalyticsState {
  try {
    const raw = localStorage.getItem(ANALYTICS_KEY);
    if (!raw) return defaultAnalytics();
    return { ...defaultAnalytics(), ...JSON.parse(raw) };
  } catch {
    return defaultAnalytics();
  }
}

function syncNativeCompletedTestsCount(): void {
  try {
    getNativeBridge()?.syncCompletedTestsCount?.(state.analytics.history.length);
  } catch {
    // ignore bridge errors in web preview
  }
}

function persistAnalytics(): void {
  // Cap full Q-by-Q review snapshots to the 25 most recent attempts to stay fast & quota-safe
  state.analytics.history.forEach((entry, idx) => {
    if (idx >= 25 && entry.reviewSnapshot) {
      delete entry.reviewSnapshot;
    }
  });
  try {
    localStorage.setItem(ANALYTICS_KEY, JSON.stringify(state.analytics));
  } catch {
    // Quota fallback: progressively drop older reviewSnapshots so summary metrics always persist
    for (let i = state.analytics.history.length - 1; i >= 0; i--) {
      if (state.analytics.history[i].reviewSnapshot) {
        delete state.analytics.history[i].reviewSnapshot;
        try {
          localStorage.setItem(ANALYTICS_KEY, JSON.stringify(state.analytics));
          break;
        } catch {
          // keep trimming older snapshots
        }
      }
    }
  }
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

/** Top-bar sheets governed by the single-active-modal manager. */
export type TopBarSheetId = 'daily-goal' | 'streak' | 'xp' | 'leaderboard' | 'account' | 'profile' | 'admin';

/** Close every top-bar sheet / cloud modal so modals can never stack. */
let lastFocusedBeforeOverlay: HTMLElement | null = null;
let wasOverlayOpen = false;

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
  const svc = await import('./services/featureControlService');
  if (!featureControlsListenerStarted || !state.fb.profile?.uid) return;
  try { unsubFeatureControls?.(); } catch { /* ignore */ }
  unsubFeatureControls = svc.listenFeatureControls((cfg) => {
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

function retryWrongQuestionsFromHistory(entryId: string): void {
  const entry = (state.analytics.history || []).find((h) => h.id === entryId);
  if (!entry || !entry.reviewSnapshot) {
    triggerCompletionPop(ui('Full question snapshot unavailable for this older attempt.', 'इस पुराने प्रयास का प्रश्न स्नैपशॉट उपलब्ध नहीं है।'));
    return;
  }
  const snap = entry.reviewSnapshot;
  const wrongMcqs = (snap.mcqs || []).filter((m, idx) => {
    const picked = snap.mcqAnswers?.[idx];
    return picked === undefined || picked !== m.correctIndex;
  });
  const weakShorts = (snap.shortQuestions || []).filter((_, idx) => {
    const sc = snap.shortScores?.[idx];
    return sc === undefined || sc < 1.2;
  });
  const weakLongs = (snap.longQuestions || []).filter((_, idx) => {
    const sc = snap.longScores?.[idx];
    return sc === undefined || sc < 3;
  });

  if (wrongMcqs.length === 0 && weakShorts.length === 0 && weakLongs.length === 0) {
    triggerCompletionPop(ui('🎉 Perfect score! Zero wrong or skipped questions to retry.', '🎉 शत-प्रतिशत सही! पुनः अभ्यास के लिए कोई गलत प्रश्न नहीं।'));
    return;
  }

  const durMin = Math.max(10, Math.round(wrongMcqs.length * 1.2) + weakShorts.length * 4 + weakLongs.length * 8);
  const retrySession: ActiveTestSession = {
    id: `retry-wrong-${Date.now()}`,
    subjectId: entry.subjectId,
    subjectHindi: entry.subjectHindi,
    title: `🔁 ${ui('Wrong Questions Retry', 'गलत प्रश्न पुनः अभ्यास')} · ${entry.subjectHindi}`,
    modeLabel: 'Wrong-Questions Recovery',
    durationMinutes: durMin,
    remainingSec: durMin * 60,
    practiceMode: 'timed',
    mcqChoiceCap: wrongMcqs.length,
    shortChoiceCap: weakShorts.length,
    longChoiceCap: weakLongs.length,
    mcqs: wrongMcqs,
    shortQuestions: weakShorts,
    longQuestions: weakLongs,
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
  state.testHistoryHubOpen = false;
  state.reviewingHistoryId = null;
  requestLaunchExamSession(retrySession);
}

async function practiceWeakChaptersFromAnalytics(): Promise<void> {
  const weakMap = Object.values(state.analytics.chapterStats || {})
    .filter((st) => st.total > 0 && isSubjectEnabled(st.subjectId))
    .map((st) => ({ ...st, pct: Math.round((st.correct / Math.max(1, st.total)) * 100) }))
    .filter((st) => st.pct < 75)
    .sort((a, b) => a.pct - b.pct);

  if (weakMap.length === 0) {
    triggerCompletionPop(ui('No weak chapters found yet — take a test to diagnose weak chapters!', 'अभी कोई कमज़ोर अध्याय नहीं मिला — पहले एक टेस्ट दें।'));
    return;
  }
  const primarySubjectId = weakMap[0].subjectId;
  const chIds = Array.from(new Set(weakMap.filter((w) => w.subjectId === primarySubjectId).slice(0, 5).map((w) => w.chapterId)));
  state.testHistoryHubOpen = false;
  state.reviewingHistoryId = null;
  await startCustomTest(
    primarySubjectId,
    chIds,
    25,
    4,
    1,
    35,
    false,
    `⚡ ${ui('Weak Chapters Recovery Drill', 'कमज़ोर अध्याय रिकवरी टेस्ट')}`,
    'board',
    'timed',
  );
}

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
  if (state.topicRecallTimerHandle !== null) {
    window.clearInterval(state.topicRecallTimerHandle);
    state.topicRecallTimerHandle = null;
  }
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

function formatLiveWindowRemaining(endsAtIso: string): string {
  const endMs = Date.parse(endsAtIso);
  if (!Number.isFinite(endMs)) return '';
  const diffSec = Math.max(0, Math.floor((endMs - Date.now()) / 1000));
  if (diffSec <= 0) return ui('Closing soon', 'शीघ्र समाप्त');
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m ${s}s`;
}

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
