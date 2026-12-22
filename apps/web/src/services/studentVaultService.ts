import {
  masterDb,
  ensureMasterFirebaseReady,
  queueLightweightProgressSync,
  flushLightweightProgressSync,
  saveDiagnosticConsentToMaster,
  type StorageMode,
  type CompactTestScoreEntry,
  type PersonalFirebaseConfig,
} from './masterFirebase';
import type { AttemptRecord, DualProgressSummary } from '@shared/utils/examPackUiShared';

const ENCRYPTED_VAULT_KEY_PREFIX = 'bseb_encrypted_local_vault_v1_';
const IDB_KEYSTORE_DB = 'abhyasos_vault_keystore_v2';
const IDB_KEYSTORE_STORE = 'keys';

export interface VaultTestHistoryEntry {
  id: string;
  title: string;
  subjectId: string;
  mode: string;
  score: number;
  maxMarks: number;
  percentage: number;
  accuracyPct: number;
  correctCount: number;
  wrongCount: number;
  skippedCount: number;
  durationSec: number;
  timestampIso: string;
}

export interface VaultFocusLogEntry {
  id: string;
  subjectId: string;
  chapterId: number;
  totalMinutes: number;
  sessions: number;
  updatedAt: string;
}

export interface VaultBookmarkEntry {
  id: string;
  subjectId: string;
  chapterId: number;
  title: string;
  savedAt: string;
}

export type VaultAuthStatus = 'ready' | 'local_fallback';

export interface StudentVaultSnapshot {
  storageMode: StorageMode;
  projectId: string | null;
  connected: boolean;
  authStatus?: VaultAuthStatus;
  lastSyncedAt: string | null;
  streakDays: number;
  avgScorePct: number;
  testsCompleted: number;
  dailyGoalQ: number;
  completedChapters: Record<string, number>;
  testHistory: VaultTestHistoryEntry[];
  focusLogs: VaultFocusLogEntry[];
  bookmarks: VaultBookmarkEntry[];
  attemptHistory?: AttemptRecord[];
  dualProgress?: DualProgressSummary;
}

export interface StudentVaultSyncCallbacks {
  onSnapshotUpdate: (_snapshot: StudentVaultSnapshot) => void;
  onSyncError?: (_message: string) => void;
}

let activeSyncUid = '';
let lastWrittenSignature = '';

function makeEmptySnapshot(): StudentVaultSnapshot {
  return {
    storageMode: 'local_fallback',
    projectId: null,
    connected: false,
    authStatus: 'local_fallback',
    lastSyncedAt: null,
    streakDays: 1,
    avgScorePct: 0,
    testsCompleted: 0,
    dailyGoalQ: 40,
    completedChapters: {},
    testHistory: [],
    focusLogs: [],
    bookmarks: [],
    attemptHistory: [],
  };
}

let currentSnapshot: StudentVaultSnapshot = makeEmptySnapshot();

export function resetStudentVaultSnapshot(): StudentVaultSnapshot {
  currentSnapshot = makeEmptySnapshot();
  return currentSnapshot;
}

export function getActiveStudentVaultSnapshot(): StudentVaultSnapshot {
  return currentSnapshot;
}

export async function getActiveStudentVaultDb() {
  await ensureMasterFirebaseReady();
  return masterDb;
}

function getLocalVaultStorageKey(uid: string): string {
  return `${ENCRYPTED_VAULT_KEY_PREFIX}${uid || 'guest'}`;
}

const aesKeyInFlight = new Map<string, Promise<CryptoKey | null>>();
let pushQueue: Promise<StudentVaultSnapshot> = Promise.resolve(currentSnapshot);

async function getOrCreateAesKey(uid: string): Promise<CryptoKey | null> {
  if (typeof crypto === 'undefined' || !crypto.subtle || typeof indexedDB === 'undefined') {
    return null;
  }
  const cacheKey = uid || 'guest';
  const pending = aesKeyInFlight.get(cacheKey);
  if (pending) return pending;
  const work = (async (): Promise<CryptoKey | null> => {
    const keyId = `aes_${cacheKey}`;
    const db = await new Promise<IDBDatabase | null>((resolve) => {
      try {
        const req = indexedDB.open(IDB_KEYSTORE_DB, 1);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains(IDB_KEYSTORE_STORE)) {
            req.result.createObjectStore(IDB_KEYSTORE_STORE, { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    if (!db) return null;
    try {
      const existing = await new Promise<CryptoKey | null>((resolve) => {
        try {
          const tx = db.transaction(IDB_KEYSTORE_STORE, 'readonly');
          const req = tx.objectStore(IDB_KEYSTORE_STORE).get(keyId);
          req.onsuccess = () => resolve((req.result as { key?: CryptoKey } | undefined)?.key || null);
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      });
      if (existing) return existing;

      const generated = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
        'encrypt',
        'decrypt',
      ]);
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction(IDB_KEYSTORE_STORE, 'readwrite');
          tx.objectStore(IDB_KEYSTORE_STORE).put({ id: keyId, key: generated });
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
      return generated;
    } finally {
      try {
        db.close();
      } catch {
        // ignore close errors
      }
    }
  })();
  aesKeyInFlight.set(cacheKey, work);
  try {
    return await work;
  } finally {
    aesKeyInFlight.delete(cacheKey);
  }
}

async function saveEncryptedLocalSnapshot(uid: string, snap: StudentVaultSnapshot): Promise<void> {
  try {
    const json = JSON.stringify(snap);
    const key = await getOrCreateAesKey(uid);
    if (!key) {
      localStorage.setItem(getLocalVaultStorageKey(uid), json);
      return;
    }
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encoded = new TextEncoder().encode(json);
    const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
    const payload = {
      v: 1,
      iv: Array.from(iv),
      data: Array.from(new Uint8Array(cipherBuf)),
    };
    localStorage.setItem(getLocalVaultStorageKey(uid), JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

async function loadEncryptedLocalSnapshot(uid: string): Promise<StudentVaultSnapshot> {
  const empty = makeEmptySnapshot();
  try {
    const raw = localStorage.getItem(getLocalVaultStorageKey(uid));
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (parsed && parsed.v === 1 && Array.isArray(parsed.iv) && Array.isArray(parsed.data)) {
      const key = await getOrCreateAesKey(uid);
      if (!key) return empty;
      const iv = new Uint8Array(parsed.iv as number[]);
      const data = new Uint8Array(parsed.data as number[]);
      const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data);
      const decoded = JSON.parse(new TextDecoder().decode(plainBuf)) as Partial<StudentVaultSnapshot>;
      return { ...empty, ...decoded, storageMode: 'local_fallback' };
    }
    return { ...empty, ...(parsed as Partial<StudentVaultSnapshot>), storageMode: 'local_fallback' };
  } catch {
    return empty;
  }
}

export async function connectStudentVault(
  params: {
    uid: string;
    email?: string;
    storageMode?: StorageMode;
    remoteProfile?: {
      completedChapters?: string[];
      recentTestScores?: CompactTestScoreEntry[];
      bookmarks?: string[];
      streak?: number;
      dailyGoal?: number;
    };
  },
  callbacks: StudentVaultSyncCallbacks,
): Promise<StudentVaultSnapshot> {
  await ensureMasterFirebaseReady();
  activeSyncUid = params.uid;
  const localSnap = await loadEncryptedLocalSnapshot(params.uid);
  const rp = params.remoteProfile;

  const mergedCompleted: Record<string, number> = { ...(localSnap.completedChapters || {}) };
  if (Array.isArray(rp?.completedChapters)) {
    const now = Date.now();
    for (const key of rp.completedChapters) {
      if (typeof key === 'string' && key.includes(':') && !mergedCompleted[key]) {
        mergedCompleted[key] = now;
      }
    }
  }

  const mergedTests: VaultTestHistoryEntry[] = [...(localSnap.testHistory || [])];
  if (Array.isArray(rp?.recentTestScores)) {
    const seenIds = new Set(mergedTests.map((t) => t.id));
    for (const s of rp.recentTestScores) {
      const id = String(s.id || `cloud_${s.subject}_${s.date}`);
      if (seenIds.has(id)) continue;
      seenIds.add(id);
      const total = Math.max(1, Number(s.total || 1));
      const score = Number(s.score || 0);
      const pct = Math.max(0, Math.min(100, Math.round(Number(s.pct || 0))));
      mergedTests.push({
        id,
        title: `${String(s.subject || 'TEST').toUpperCase()} Test`,
        subjectId: String(s.subject || ''),
        mode: 'timed',
        score,
        maxMarks: total,
        percentage: pct,
        accuracyPct: pct,
        correctCount: score,
        wrongCount: Math.max(0, total - score),
        skippedCount: 0,
        durationSec: 0,
        timestampIso: String(s.date || new Date().toISOString()),
      });
    }
  }

  const mergedBookmarks: VaultBookmarkEntry[] = [...(localSnap.bookmarks || [])];
  if (Array.isArray(rp?.bookmarks)) {
    const seenBm = new Set(mergedBookmarks.map((b) => `${b.subjectId}:${b.chapterId}`));
    for (const raw of rp.bookmarks) {
      const parts = String(raw || '').split(':');
      if (parts.length < 2) continue;
      const subjectId = parts[0].trim();
      const chapterId = Number(parts[1]);
      if (!subjectId || !Number.isFinite(chapterId)) continue;
      const key = `${subjectId}:${chapterId}`;
      if (seenBm.has(key)) continue;
      seenBm.add(key);
      mergedBookmarks.push({
        id: `${subjectId}_${chapterId}`,
        subjectId,
        chapterId,
        title: parts.slice(2).join(':').trim() || `Chapter ${chapterId}`,
        savedAt: new Date().toISOString(),
      });
    }
  }

  const resolved: StudentVaultSnapshot = {
    ...localSnap,
    streakDays: Math.max(localSnap.streakDays || 1, Number(rp?.streak || 1)),
    dailyGoalQ: Number(rp?.dailyGoal || localSnap.dailyGoalQ || 40),
    completedChapters: mergedCompleted,
    testHistory: mergedTests.slice(0, 120),
    bookmarks: mergedBookmarks.slice(0, 120),
    storageMode: masterDb ? 'cloud_sync' : 'local_fallback',
    projectId: null,
    connected: Boolean(params.uid),
    authStatus: masterDb ? 'ready' : 'local_fallback',
  };
  currentSnapshot = resolved;
  callbacks.onSnapshotUpdate(resolved);
  void flushLightweightProgressSync(params.uid);
  return resolved;
}

export async function disconnectStudentVault(): Promise<void> {
  activeSyncUid = '';
  lastWrittenSignature = '';
  currentSnapshot = makeEmptySnapshot();
}

export interface VaultPushPayload {
  uid: string;
  storageMode?: StorageMode;
  streakDays: number;
  avgScorePct: number;
  testsCompleted: number;
  dailyGoalQ: number;
  completedChapters: Record<string, number>;
  testHistory: VaultTestHistoryEntry[];
  focusLogs: VaultFocusLogEntry[];
  bookmarks: VaultBookmarkEntry[];
  attemptHistory?: AttemptRecord[];
  dualProgress?: DualProgressSummary;
  medium?: string;
  board?: string;
  class?: string;
  examTrack?: string;
}

function buildCompactProgressPatch(payload: VaultPushPayload) {
  const completedList = Object.entries(payload.completedChapters || {})
    .filter(([, v]) => Number(v) > 0)
    .map(([k]) => k)
    .slice(0, 500);
  const recentTestScores: CompactTestScoreEntry[] = (payload.testHistory || []).slice(0, 20).map((t) => ({
    id: String(t.id || ''),
    subject: String(t.subjectId || ''),
    score: Number(t.score || 0),
    total: Math.max(1, Number(t.maxMarks || 1)),
    pct: Math.max(0, Math.min(100, Math.round(Number(t.percentage || 0)))),
    date: String(t.timestampIso || '').slice(0, 19),
  }));
  const bookmarks = (payload.bookmarks || []).slice(0, 200).map((b) => `${b.subjectId}:${b.chapterId}:${b.title}`.slice(0, 80));
  const xp = Math.max(0, completedList.length * 25 + (payload.testsCompleted || 0) * 50 + (payload.streakDays || 1) * 10);

  return {
    ...(payload.medium ? { medium: payload.medium } : {}),
    ...(payload.board ? { board: payload.board } : {}),
    ...(payload.class ? { class: payload.class } : {}),
    ...(payload.examTrack ? { examTrack: payload.examTrack } : {}),
    completedChapters: completedList,
    xp,
    streak: Math.max(1, Math.round(payload.streakDays || 1)),
    dailyGoal: Math.max(1, Math.round(payload.dailyGoalQ || 40)),
    recentTestScores,
    bookmarks,
  };
}

export function pushVaultProgressNow(payload: VaultPushPayload): Promise<StudentVaultSnapshot> {
  const run = pushQueue.then(async () => {
    await ensureMasterFirebaseReady();
    const sig = JSON.stringify({
      u: payload.uid,
      s: payload.streakDays,
      a: payload.avgScorePct,
      t: payload.testsCompleted,
      g: payload.dailyGoalQ,
      c: payload.completedChapters,
      h: payload.testHistory.slice(0, 10).map((x) => x.id),
      b: payload.bookmarks.map((x) => x.id),
    });
    const nowIso = new Date().toISOString();
    const nextSnap: StudentVaultSnapshot = {
      storageMode: masterDb ? 'cloud_sync' : 'local_fallback',
      projectId: null,
      connected: Boolean(payload.uid),
      authStatus: masterDb ? 'ready' : 'local_fallback',
      lastSyncedAt: nowIso,
      streakDays: payload.streakDays,
      avgScorePct: payload.avgScorePct,
      testsCompleted: payload.testsCompleted,
      dailyGoalQ: payload.dailyGoalQ,
      completedChapters: { ...payload.completedChapters },
      testHistory: payload.testHistory.slice(0, 120),
      focusLogs: payload.focusLogs.slice(0, 120),
      bookmarks: payload.bookmarks.slice(0, 120),
      attemptHistory: (payload.attemptHistory || []).slice(0, 200),
      dualProgress: payload.dualProgress,
    };
    currentSnapshot = nextSnap;
    await saveEncryptedLocalSnapshot(payload.uid, nextSnap);

    if (payload.uid && sig !== lastWrittenSignature) {
      const queuedOk = queueLightweightProgressSync(payload.uid, buildCompactProgressPatch(payload));
      if (queuedOk) {
        lastWrittenSignature = sig;
      }
    }
    return nextSnap;
  });
  pushQueue = run.catch(() => currentSnapshot);
  return run;
}

export function scheduleVaultProgressPush(
  payload: VaultPushPayload,
  onDone?: (_snap: StudentVaultSnapshot) => void,
  _onErr?: (_msg: string) => void,
): void {
  void pushVaultProgressNow(payload).then((snap) => {
    if (onDone) onDone(snap);
  });
}

export async function syncVaultDiagnosticConsent(uid: string, granted: boolean): Promise<string> {
  return saveDiagnosticConsentToMaster(uid, granted);
}

export function exportVaultBackupJson(snapshot: StudentVaultSnapshot): string {
  return JSON.stringify(
    {
      schema: 'abhyasos.progress_backup.v2',
      exportedAt: new Date().toISOString(),
      snapshot,
    },
    null,
    2,
  );
}

export function parseVaultBackupJson(rawText: string): StudentVaultSnapshot {
  const parsed = JSON.parse(rawText) as { schema?: string; snapshot?: Partial<StudentVaultSnapshot> };
  const snap = parsed.snapshot || (parsed as Partial<StudentVaultSnapshot>);
  if (!snap || typeof snap !== 'object') {
    throw new Error('Invalid AbhyasOS backup JSON format.');
  }
  return {
    ...makeEmptySnapshot(),
    ...snap,
    storageMode: masterDb ? 'cloud_sync' : 'local_fallback',
    connected: Boolean(activeSyncUid),
  };
}

const ENCRYPTED_BYOB_CFG_KEY_PREFIX = 'bseb_encrypted_byob_cfg_v1_';

function getLocalByobConfigKey(uid: string): string {
  return `${ENCRYPTED_BYOB_CFG_KEY_PREFIX}${uid || 'guest'}`;
}

export async function saveEncryptedByobConfigLocally(
  uid: string,
  config: PersonalFirebaseConfig,
): Promise<void> {
  try {
    const json = JSON.stringify(config);
    const key = await getOrCreateAesKey(uid);
    if (!key) {
      localStorage.setItem(getLocalByobConfigKey(uid), json);
      return;
    }
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encoded = new TextEncoder().encode(json);
    const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
    localStorage.setItem(
      getLocalByobConfigKey(uid),
      JSON.stringify({
        v: 1,
        iv: Array.from(iv),
        data: Array.from(new Uint8Array(cipherBuf)),
      }),
    );
  } catch {
    // ignore storage errors
  }
}

export function clearEncryptedByobConfigLocally(uid: string): void {
  try {
    localStorage.removeItem(getLocalByobConfigKey(uid));
  } catch {
    // ignore storage errors
  }
}
