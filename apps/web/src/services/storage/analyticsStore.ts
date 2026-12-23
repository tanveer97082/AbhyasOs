// Analytics storage extracted from src/main.ts (main.ts module split 1.2,
// docs/MAIN-TS-MODULE-SPLIT-PLAN.md): default/load + persist with the
// review-snapshot quota fallback. `state.analytics` stays in main.ts;
// persistAnalytics receives it plus the native-count/vault-sync hooks as
// deps (main.ts wrappers keep the original no-arg call sites). Storage
// key unchanged.
import type { AnalyticsState } from '@shared/types/appTypes';

export const ANALYTICS_KEY = 'bseb_notes_studio_analytics_v2';

export interface PersistAnalyticsDeps {
  syncNativeCompletedTestsCount?: () => void;
  onSaved?: () => void;
}

export function defaultAnalytics(): AnalyticsState {
  return {
    history: [],
    streakDays: 1,
    lastPracticeDate: new Date().toISOString().slice(0, 10),
    chapterStats: {},
    subjectStats: {},
    resumableTest: null,
  };
}

export function loadAnalytics(): AnalyticsState {
  try {
    const raw = localStorage.getItem(ANALYTICS_KEY);
    if (!raw) return defaultAnalytics();
    return { ...defaultAnalytics(), ...JSON.parse(raw) };
  } catch {
    return defaultAnalytics();
  }
}

export function syncNativeCompletedTestsCount(analytics: AnalyticsState, syncCompletedTestsCount?: (_count: number) => void): void {
  try {
    syncCompletedTestsCount?.(analytics.history.length);
  } catch {
    // ignore bridge errors in web preview
  }
}

export function persistAnalytics(analytics: AnalyticsState, deps: PersistAnalyticsDeps = {}): void {
  // Cap full Q-by-Q review snapshots to the 25 most recent attempts to stay fast & quota-safe
  analytics.history.forEach((entry, idx) => {
    if (idx >= 25 && entry.reviewSnapshot) {
      delete entry.reviewSnapshot;
    }
  });
  try {
    localStorage.setItem(ANALYTICS_KEY, JSON.stringify(analytics));
  } catch {
    // Quota fallback: progressively drop older reviewSnapshots so summary metrics always persist
    for (let i = analytics.history.length - 1; i >= 0; i--) {
      if (analytics.history[i].reviewSnapshot) {
        delete analytics.history[i].reviewSnapshot;
        try {
          localStorage.setItem(ANALYTICS_KEY, JSON.stringify(analytics));
          break;
        } catch {
          // keep trimming older snapshots
        }
      }
    }
  }
  deps.syncNativeCompletedTestsCount?.();
  deps.onSaved?.();
}
