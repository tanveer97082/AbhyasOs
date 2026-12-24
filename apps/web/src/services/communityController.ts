import type { AppState } from '../state/initialState';
import type { NativeAndroidBridge } from './nativeBridge';
import { recordSystemLiveEventArchive } from './localStorageService';
import {
  buildLocalLeaderboardSnapshot,
  computeStudyXpBreakdown,
  encodeStudyXpTag,
  fetchLeaderboardRemote,
  fetchLiveCommunityStateRemote,
  getStudentIdentity,
  isFirebaseCommunityConfigured,
  loadCachedCommunityState,
  submitLeaderboardScore,
  type LeaderboardScope,
  type LiveCommunityState,
  type StudyXpBreakdown,
} from '@shared/data/communitySync';

export interface CommunityControllerDeps {
  state: AppState;
  renderApp: () => void;
  getNativeBridge: () => NativeAndroidBridge | undefined;
  closeAllTopBarSheets: () => void;
}

let lastSyncedXpSignature = '';
let lastSyncedXpAt = 0;
let lastRenderedCommunitySig = '';

export function computeWebStudyXp(state: AppState): StudyXpBreakdown {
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

export async function syncMyStudyXpWeb(state: AppState, force = false): Promise<void> {
  const xp = computeWebStudyXp(state);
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

export function dismissLiveTestPopup(state: AppState, eventId: string): void {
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

export function maybeTriggerLiveTestPopup(state: AppState, comm: LiveCommunityState, forceOpen = false): void {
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

export function requestLeaderboardRefresh(deps: CommunityControllerDeps): void {
  const { state, renderApp, getNativeBridge } = deps;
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

export function isAnyModalOrInteractiveOverlayOpen(state: AppState): boolean {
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

export function requestCommunityStateRefresh(deps: CommunityControllerDeps, forcePopup = false): void {
  const { state, renderApp, getNativeBridge } = deps;
  const bridge = getNativeBridge();
  if (bridge && typeof bridge.fetchLiveCommunityState === 'function') {
    bridge.fetchLiveCommunityState(forcePopup ? 'section_live' : 'dash_sync');
    return;
  }
  if (isFirebaseCommunityConfigured()) {
    void fetchLiveCommunityStateRemote().then((nextState) => {
      const nextSig = JSON.stringify(nextState);
      state.communityState = nextState;
      maybeTriggerLiveTestPopup(state, nextState, forcePopup);
      const changed = nextSig !== lastRenderedCommunitySig;
      lastRenderedCommunitySig = nextSig;
      if (isAnyModalOrInteractiveOverlayOpen(state) && !forcePopup) return;
      if ((changed && state.tab === 'dashboard') || (forcePopup && state.livePopupOpen)) {
        renderApp();
      }
    }).catch(() => undefined);
  } else {
    const local = loadCachedCommunityState();
    state.communityState = local;
    maybeTriggerLiveTestPopup(state, local, forcePopup);
  }
}

export function openLeaderboardModal(
  deps: CommunityControllerDeps,
  scope?: LeaderboardScope,
  eventId = '',
): void {
  const { state, renderApp, closeAllTopBarSheets } = deps;
  if (scope) state.leaderboardScope = scope;
  state.leaderboardEventId = eventId;
  closeAllTopBarSheets();
  state.leaderboardModalOpen = true;
  void syncMyStudyXpWeb(state);
  requestLeaderboardRefresh(deps);
  renderApp();
}
