// Dashboard renderers extracted from src/main.ts as part of the god-file split.
// Pure functions: every piece of shell state is passed in through deps, so the
// web shell keeps a single source of truth for state.
import type { AnalyticsState } from '@shared/types/appTypes';

export interface DashboardStatsDeps {
  history: AnalyticsState['history'];
  chapterStats: AnalyticsState['chapterStats'];
  streakDays: number;
  effectiveStreakDays: number;
}

export function computeDashboardStats(deps: DashboardStatsDeps) {
  const hist = deps.history || [];
  const totalTests = hist.length;
  const avgAccuracy = totalTests
    ? Math.round(hist.reduce((acc, h) => acc + (h.accuracyPct ?? h.percentage ?? 0), 0) / totalTests)
    : 0;
  const avgScorePct = totalTests
    ? Math.round(hist.reduce((acc, h) => acc + (h.percentage || 0), 0) / totalTests)
    : 0;
  const totalSolved = hist.reduce((acc, h) => acc + h.questionsAttempted, 0);
  let mastered = 0;
  Object.values(deps.chapterStats || {}).forEach((st) => {
    mastered += st.correct || 0;
  });
  const effectiveStreak = Math.max(deps.streakDays || 1, deps.effectiveStreakDays || 1);
  return {
    totalTests,
    avgAccuracy,
    avgScorePct,
    masteredQ: Math.max(mastered, totalSolved),
    streak: effectiveStreak,
  };
}
