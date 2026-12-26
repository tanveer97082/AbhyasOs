import type { AppState } from '../main';
import type { ActiveTestSession, ExamEnvironmentStatus } from '@shared/types/appTypes';

export interface ExamLockShieldDeps {
  state: Pick<
    AppState,
    | 'activeTest'
    | 'tab'
    | 'analytics'
    | 'examEnvStatus'
    | 'examOfflineHelpVisible'
    | 'pendingSprintLaunch'
    | 'pendingExamSession'
    | 'examInstructionsAck'
    | 'testHistoryHubOpen'
    | 'reviewingHistoryId'
    | 'examLockPinning'
    | 'examLockDnd'
    | 'examLockImmersive'
    | 'cbtChoiceNotice'
    | 'cbtPaletteOpen'
    | 'cbtSubmitConfirmOpen'
    | 'cbtReviewFilter'
    | 'cbtVoiceStatus'
    | 'autoGradeFeedback'
    | 'autoGradeDetails'
    | 'webOcrPreviews'
    | 'activeSection'
    | 'cbtPaletteSec'
  >;
  getNativeBridge: () => {
    enterExamLockMode?: (_enableScreenPinning?: boolean, _enableDnd?: boolean) => void;
    exitExamLockMode?: () => void;
    getExamEnvironmentStatus?: () => string;
  } | undefined;
  ui: (_en: string, _hi: string) => string;
  triggerCompletionPop: (_label: string) => void;
  submitActiveTest: () => void;
  persistAnalytics: () => void;
  renderApp: () => void;
  startWebRapidFireSprint: (_subjectId: string, _chapterIds: number[]) => Promise<void>;
  stopCbtVoiceDictation: (_silent?: boolean) => void;
  ensureCbtSessionMeta: (_t: ActiveTestSession) => void;
  startCbtTimer: () => void;
  prewarmCbtExam: () => void;
  prewarmPrintExports: () => void;
}

let lastExamFocusViolationMs = 0;
let suppressWebFocusViolationUntilMs = 0;
let examLockCurrentlyEntered = false;

export function isExamLockEntered(): boolean {
  return examLockCurrentlyEntered;
}

export function setExamLockEntered(entered: boolean): void {
  examLockCurrentlyEntered = entered;
}

export function markTemporaryExamPickerPause(durationMs = 20000): void {
  suppressWebFocusViolationUntilMs = Math.max(suppressWebFocusViolationUntilMs, Date.now() + durationMs);
}

export function readExamEnvironmentStatus(
  getNativeBridge: ExamLockShieldDeps['getNativeBridge'],
): ExamEnvironmentStatus {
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

export function enterExamLockShield(
  getNativeBridge: ExamLockShieldDeps['getNativeBridge'],
  enablePinning: boolean,
  enableDnd: boolean,
  enableImmersive = true,
): void {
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

export function exitExamLockShield(getNativeBridge: ExamLockShieldDeps['getNativeBridge']): void {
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

export function recordExamFocusViolation(deps: ExamLockShieldDeps, reason = 'focus_lost'): void {
  const { state, ui } = deps;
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
    deps.triggerCompletionPop(
      ui(`🚨 Auto-Submitted · ${nextCount}/${maxWarnings} Focus Switches`, `🚨 स्वतः सबमिट · ${nextCount}/${maxWarnings} बार स्क्रीन छोड़ी`),
    );
    deps.submitActiveTest();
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
  deps.persistAnalytics();
  deps.renderApp();
}

export function launchSession(deps: ExamLockShieldDeps, session: ActiveTestSession): void {
  const { state } = deps;
  deps.stopCbtVoiceDictation(true);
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
  deps.ensureCbtSessionMeta(session);
  state.analytics.resumableTest = session;
  deps.persistAnalytics();
  if (!session.directFromDashboard) {
    state.tab = 'tests';
  }
  deps.startCbtTimer();
  deps.prewarmCbtExam();
  deps.prewarmPrintExports();
  deps.renderApp();
}

export function requestLaunchExamSession(
  deps: ExamLockShieldDeps,
  session: ActiveTestSession,
  bypassPreCheck = false,
): void {
  const { state } = deps;
  state.examEnvStatus = readExamEnvironmentStatus(deps.getNativeBridge);
  state.examOfflineHelpVisible = false;
  state.pendingSprintLaunch = null;
  if (bypassPreCheck) {
    session.focusSwitches = session.focusSwitches || 0;
    session.maxFocusWarnings = 3;
    session.wasOffline = !state.examEnvStatus.isOnline;
    session.examLocked = false;
    launchSession(deps, session);
    return;
  }
  state.pendingExamSession = session;
  state.examInstructionsAck = true;
  state.testHistoryHubOpen = false;
  state.reviewingHistoryId = null;
  deps.renderApp();
}

export function confirmLaunchPendingExam(deps: ExamLockShieldDeps, withLock = true): void {
  const { state } = deps;
  const env = readExamEnvironmentStatus(deps.getNativeBridge);
  state.examEnvStatus = env;

  if (state.pendingSprintLaunch) {
    const sprintReq = state.pendingSprintLaunch;
    state.pendingSprintLaunch = null;
    state.examOfflineHelpVisible = false;
    if (withLock) {
      lastExamFocusViolationMs = Date.now();
      enterExamLockShield(deps.getNativeBridge, state.examLockPinning, state.examLockDnd, state.examLockImmersive);
    } else if (examLockCurrentlyEntered) {
      exitExamLockShield(deps.getNativeBridge);
    }
    void deps.startWebRapidFireSprint(sprintReq.subjectId, sprintReq.chapterIds);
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
  lastExamFocusViolationMs = Date.now();
  if (withLock && (usePin || useImmersive || useDnd)) {
    enterExamLockShield(deps.getNativeBridge, usePin, useDnd, useImmersive);
  } else if (!withLock && examLockCurrentlyEntered) {
    exitExamLockShield(deps.getNativeBridge);
  }
  launchSession(deps, session);
}
