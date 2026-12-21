// Quick Revision state persistence extracted from src/main.ts as part of the
// god-file split. Pure storage functions: read/write localStorage only, no
// shell state mutation.
import type { QuickRevState } from '@shared/types/appTypes';
import { getLocalDateKey } from '@shared/data/examMasteryTools';

export const QUICK_REV_KEY = 'bseb_quick_revision_v1';

export function loadQuickRevState(): QuickRevState {
  const todayKey = getLocalDateKey();
  const defaults: QuickRevState = {
    cardMastery: {},
    mistakes: [],
    sprintBestScore: 0,
    sprintsCompleted: 0,
    topicStats: {},
    dailyProgress: { date: todayKey, chaptersDone: [], cardsReviewed: 0, testsDone: 0 },
  };
  try {
    const raw = localStorage.getItem(QUICK_REV_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<QuickRevState>;
    const dp = parsed.dailyProgress && parsed.dailyProgress.date === todayKey
      ? {
          date: todayKey,
          chaptersDone: Array.isArray(parsed.dailyProgress.chaptersDone) ? parsed.dailyProgress.chaptersDone : [],
          cardsReviewed: Number(parsed.dailyProgress.cardsReviewed || 0),
          testsDone: Number(parsed.dailyProgress.testsDone || 0),
        }
      : defaults.dailyProgress;
    return {
      cardMastery: parsed.cardMastery && typeof parsed.cardMastery === 'object' ? parsed.cardMastery : {},
      mistakes: Array.isArray(parsed.mistakes) ? parsed.mistakes : [],
      sprintBestScore: Number(parsed.sprintBestScore || 0),
      sprintsCompleted: Number(parsed.sprintsCompleted || 0),
      topicStats: parsed.topicStats && typeof parsed.topicStats === 'object' ? parsed.topicStats : {},
      dailyProgress: dp,
    };
  } catch {
    return defaults;
  }
}

export function saveQuickRevState(qr: QuickRevState): void {
  try {
    localStorage.setItem(QUICK_REV_KEY, JSON.stringify(qr));
  } catch {
    // ignore storage errors
  }
}

// Clears an active sprint interval handle and returns null so the shell can
// reassign state.qrSprintHandle = stopQrSprintTimer(state.qrSprintHandle).
export function stopQrSprintTimer(handle: number | null): number | null {
  if (handle !== null) {
    window.clearInterval(handle);
  }
  return null;
}
