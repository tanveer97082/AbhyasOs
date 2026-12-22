import type { Unsubscribe } from 'firebase/firestore';
import { masterDb, ensureMasterFirebaseReady, verifyMasterAdminAuth } from './masterFirebase';

export interface LeaderboardDisplayConfig {
  enabled: boolean;
  allowGuestView: boolean;
  showRank: boolean;
  showScore: boolean;
  showLocation: boolean;
  showStreak: boolean;
  showNotesButton: boolean;
  maxEntries: number;
  headline: string;
}

export const LEADERBOARD_CONFIG_STORAGE_KEY = 'abhyasos.leaderboardConfig.v1';

export const DEFAULT_LEADERBOARD_CONFIG: LeaderboardDisplayConfig = {
  enabled: true,
  allowGuestView: true,
  showRank: true,
  showScore: true,
  showLocation: true,
  showStreak: true,
  showNotesButton: true,
  maxEntries: 25,
  headline: 'Verified Gold Toppers across India (Zero-PII Showcase)',
};

export function normalizeLeaderboardConfig(
  raw?: Partial<LeaderboardDisplayConfig> | null,
): LeaderboardDisplayConfig {
  const r = raw || {};
  const maxN = Number(r.maxEntries);
  return {
    enabled: r.enabled !== false,
    allowGuestView: r.allowGuestView !== false,
    showRank: r.showRank !== false,
    showScore: r.showScore !== false,
    showLocation: r.showLocation !== false,
    showStreak: r.showStreak !== false,
    showNotesButton: r.showNotesButton !== false,
    maxEntries: Number.isFinite(maxN) && maxN >= 5 ? Math.min(50, Math.round(maxN)) : 25,
    headline:
      typeof r.headline === 'string' && r.headline.trim()
        ? r.headline.trim().slice(0, 120)
        : DEFAULT_LEADERBOARD_CONFIG.headline,
  };
}

export function loadLocalLeaderboardConfig(): LeaderboardDisplayConfig {
  try {
    const raw = window.localStorage.getItem(LEADERBOARD_CONFIG_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_LEADERBOARD_CONFIG };
    return normalizeLeaderboardConfig(JSON.parse(raw) as Partial<LeaderboardDisplayConfig>);
  } catch {
    return { ...DEFAULT_LEADERBOARD_CONFIG };
  }
}

export function saveLocalLeaderboardConfig(
  cfg: Partial<LeaderboardDisplayConfig>,
): LeaderboardDisplayConfig {
  const normalized = normalizeLeaderboardConfig(cfg);
  try {
    window.localStorage.setItem(LEADERBOARD_CONFIG_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // ignore storage quota errors
  }
  return normalized;
}

export async function fetchLeaderboardConfig(): Promise<LeaderboardDisplayConfig> {
  await ensureMasterFirebaseReady();
  if (!masterDb) return loadLocalLeaderboardConfig();
  try {
    const { doc, getDoc } = await import('firebase/firestore');
    const snap = await getDoc(doc(masterDb, 'app_config', 'leaderboard_config'));
    if (!snap.exists()) return loadLocalLeaderboardConfig();
    return saveLocalLeaderboardConfig(snap.data() as Partial<LeaderboardDisplayConfig>);
  } catch {
    return loadLocalLeaderboardConfig();
  }
}

export function listenLeaderboardConfig(
  onUpdate: (_cfg: LeaderboardDisplayConfig) => void,
): Unsubscribe {
  onUpdate(loadLocalLeaderboardConfig());
  let unsub: Unsubscribe = () => {};
  let cancelled = false;
  void (async () => {
    await ensureMasterFirebaseReady();
    if (cancelled || !masterDb) return;
    const { doc, onSnapshot } = await import('firebase/firestore');
    if (cancelled || !masterDb) return;
    unsub = onSnapshot(
      doc(masterDb, 'app_config', 'leaderboard_config'),
      (snap) => {
        if (snap.exists()) {
          onUpdate(saveLocalLeaderboardConfig(snap.data() as Partial<LeaderboardDisplayConfig>));
        } else {
          onUpdate(loadLocalLeaderboardConfig());
        }
      },
      () => {
        onUpdate(loadLocalLeaderboardConfig());
      },
    );
  })().catch(() => undefined);
  return () => {
    cancelled = true;
    unsub();
  };
}

export async function saveLeaderboardConfig(
  cfg: Partial<LeaderboardDisplayConfig>,
): Promise<LeaderboardDisplayConfig> {
  await ensureMasterFirebaseReady();
  await verifyMasterAdminAuth();
  if (!masterDb) {
    throw new Error('Master Firebase is not configured.');
  }
  const normalized = normalizeLeaderboardConfig(cfg);
  const { doc, serverTimestamp, setDoc } = await import('firebase/firestore');
  await setDoc(
    doc(masterDb, 'app_config', 'leaderboard_config'),
    {
      ...normalized,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
  return saveLocalLeaderboardConfig(normalized);
}
