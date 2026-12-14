import { initializeApp, deleteApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  GoogleAuthProvider,
  type Auth,
} from 'firebase/auth';
import {
  doc,
  collection,
  query,
  orderBy,
  limit,
  setDoc,
  getDoc,
  getDocs,
  onSnapshot,
  writeBatch,
  serverTimestamp,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  initResilientFirestore,
  masterAuth,
  masterDb,
  OperationType,
  handleFirestoreError,
  isValidPersonalConfig,
  type PersonalFirebaseConfig,
  type StorageMode,
} from './masterFirebase';

const STUDENT_VAULT_APP_NAME = 'studentVault';
const ENCRYPTED_VAULT_KEY_PREFIX = 'bseb_encrypted_local_vault_v1_';
const ENCRYPTED_BYOB_CONFIG_PREFIX = 'abhyasos_enc_byob_cfg_v2_';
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

export type VaultAuthStatus = 'ready' | 'vault_auth_required' | 'local_fallback';

import type { AttemptRecord, DualProgressSummary } from '../utils/examPackUiShared';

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
  onSnapshotUpdate: (snapshot: StudentVaultSnapshot) => void;
  onSyncError?: (message: string) => void;
}

let vaultApp: FirebaseApp | null = null;
let vaultDb: Firestore | null = null;
let vaultConfigActive: PersonalFirebaseConfig | null = null;
let vaultAuthInstance: Auth | null = null;
let activeListeners: Unsubscribe[] = [];
let activeSyncUid = '';
let lastWrittenSignature = '';
let debounceTimer: number | null = null;
let connectSeq = 0;
let seedVaultDocTimestampsPromise: Promise<void> | null = null;
let pushQueue: Promise<void> = Promise.resolve();

// ==================== BYOB VAULT IDENTITY (SEC-17 follow-up) ====================
// The generated personal-vault rules are email-bound (isVaultOwner() requires a
// verified request.auth token whose email matches the provisioned student). A
// Firebase Auth session therefore has to exist in the student's OWN project —
// the master-project session does not transfer across projects. We perform a
// scoped Google sign-in on the vault app (email/profile only, no cloud scopes).
interface VaultIdentityResult {
  ok: boolean;
  email: string | null;
  mismatch: boolean;
  authRequired: boolean;
  error?: string;
}

function isAndroidWebViewEnv(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as { AndroidBridge?: unknown; NativeBridge?: unknown };
  return Boolean(w.AndroidBridge || w.NativeBridge);
}

function isWebHttpOrigin(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.protocol === 'https:' || window.location.protocol === 'http:';
}

function isSameEmail(a: string | null | undefined, b: string | null | undefined): boolean {
  return Boolean(a && b && a.trim().toLowerCase() === b.trim().toLowerCase());
}

function formatVaultAuthError(code: string): string {
  switch (code) {
    case 'auth/popup-blocked':
      return 'Pop-up was blocked by your browser/WebView. Allow pop-ups or tap Re-Sync Vault in Settings to sign in.';
    case 'auth/operation-not-supported-in-this-environment':
      return 'Secondary Google pop-up sign-in is not supported in this WebView/environment. Using Encrypted Local Vault on this device.';
    case 'auth/unauthorized-domain': {
      const host = typeof window !== 'undefined' ? window.location.hostname || window.location.origin : 'current';
      return `Domain "${host}" is not authorized in your personal Firebase project. Add it under Firebase Console → Authentication → Settings → Authorized domains, or use Encrypted Local Vault.`;
    }
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Vault sign-in was cancelled. Tap Re-Sync Vault in Settings whenever you are ready to sync.';
    default:
      return `Vault sign-in did not complete (${code || 'unknown_error'}).`;
  }
}

async function ensureVaultIdentity(
  app: FirebaseApp,
  options?: { interactive?: boolean; allowRedirect?: boolean },
): Promise<VaultIdentityResult> {
  const interactive = options?.interactive === true;
  const allowRedirect = options?.allowRedirect === true;
  const auth = getAuth(app);
  vaultAuthInstance = auth;

  // Wait for persisted IndexedDB auth state before checking currentUser so page
  // reloads reuse the existing session instead of triggering an extra popup.
  if (typeof auth.authStateReady === 'function') {
    await auth.authStateReady();
  }

  const masterEmail = masterAuth?.currentUser?.email || null;

  if (!auth.currentUser && isWebHttpOrigin() && !isAndroidWebViewEnv()) {
    try {
      const redirectCred = await getRedirectResult(auth);
      if (redirectCred?.user) {
        const redirectEmail = redirectCred.user.email || null;
        if (masterEmail && !isSameEmail(redirectEmail, masterEmail)) {
          await signOut(auth).catch(() => {});
          return {
            ok: false,
            email: redirectEmail,
            mismatch: true,
            authRequired: true,
            error: 'Vault sign-in used a different Google account than the signed-in student.',
          };
        }
        return { ok: true, email: redirectEmail, mismatch: false, authRequired: false };
      }
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/unauthorized-domain' || code === 'auth/operation-not-supported-in-this-environment') {
        return {
          ok: false,
          email: null,
          mismatch: false,
          authRequired: true,
          error: formatVaultAuthError(code),
        };
      }
    }
  }

  if (auth.currentUser) {
    const existingEmail = auth.currentUser.email || null;
    if (masterEmail && !isSameEmail(existingEmail, masterEmail)) {
      await signOut(auth).catch(() => {});
      if (!interactive) {
        return {
          ok: false,
          email: existingEmail,
          mismatch: true,
          authRequired: true,
          error: 'Signed-in student changed; please re-authorize your personal study vault account.',
        };
      }
    } else {
      return { ok: true, email: existingEmail, mismatch: false, authRequired: false };
    }
  }

  if (!interactive) {
    return {
      ok: false,
      email: null,
      mismatch: false,
      authRequired: true,
      error: 'Personal vault sign-in required. Open Settings → Re-Sync Vault to authorize your personal project.',
    };
  }

  const provider = new GoogleAuthProvider();
  provider.addScope('email');
  provider.addScope('profile');
  provider.setCustomParameters({
    prompt: 'select_account',
    ...(masterEmail ? { login_hint: masterEmail } : {}),
  });
  try {
    const cred = await signInWithPopup(auth, provider);
    const signedInEmail = cred.user.email || null;
    if (masterEmail && !isSameEmail(signedInEmail, masterEmail)) {
      await signOut(auth).catch(() => {});
      return {
        ok: false,
        email: signedInEmail,
        mismatch: true,
        authRequired: true,
        error: 'Vault sign-in used a different Google account than the signed-in student.',
      };
    }
    return { ok: true, email: signedInEmail, mismatch: false, authRequired: false };
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/popup-blocked' && allowRedirect && isWebHttpOrigin() && !isAndroidWebViewEnv()) {
      try {
        await signInWithRedirect(auth, provider);
        return {
          ok: false,
          email: null,
          mismatch: false,
          authRequired: true,
          error: 'Redirecting to Google to authorize your personal vault...',
        };
      } catch (redirectErr) {
        const redirectCode = (redirectErr as { code?: string })?.code || code;
        return {
          ok: false,
          email: null,
          mismatch: false,
          authRequired: true,
          error: formatVaultAuthError(redirectCode),
        };
      }
    }
    return {
      ok: false,
      email: null,
      mismatch: false,
      authRequired: true,
      error: formatVaultAuthError(code),
    };
  }
}

let currentSnapshot: StudentVaultSnapshot = {
  storageMode: 'local_fallback',
  projectId: null,
  connected: false,
  authStatus: 'local_fallback',
  lastSyncedAt: null,
  streakDays: 1,
  avgScorePct: 0,
  testsCompleted: 0,
  dailyGoalQ: 25,
  completedChapters: {},
  testHistory: [],
  focusLogs: [],
  bookmarks: [],
};

// ==================== BYOB DOC-TIMESTAMP REGISTRY (SEC-17) ====================
// The generated personal-vault rules enforce spec invariant #5:
//   create → createdAt == request.time AND updatedAt == request.time
//   update → updatedAt == request.time AND createdAt preserved
// Merge writes keep untouched fields, so each push only needs to know whether a
// doc already exists remotely AND whether it already carries a server createdAt:
//   known + has createdAt → write only updatedAt (merge preserves createdAt)
//   known legacy / unknown → write createdAt + updatedAt as serverTimestamp()
const vaultDocTimestamps: Record<
  'testHistory' | 'chapterProgress' | 'focusLogs' | 'bookmarks',
  Map<string, boolean>
> = {
  testHistory: new Map(),
  chapterProgress: new Map(),
  focusLogs: new Map(),
  bookmarks: new Map(),
};

let vaultSummaryHasCreatedAt = false;

function hasServerCreatedAt(data: unknown): boolean {
  return (
    !!data &&
    typeof data === 'object' &&
    'createdAt' in (data as Record<string, unknown>) &&
    (data as Record<string, unknown>).createdAt != null
  );
}

/** Converts Firestore Timestamp | ISO string | null into an ISO string for the UI. */
function isoFromUnknown(value: unknown): string {
  if (typeof value === 'string') return value;
  const maybeDate = (value as { toDate?: () => Date } | null)?.toDate;
  if (typeof maybeDate === 'function') {
    try {
      return (value as { toDate: () => Date }).toDate().toISOString();
    } catch {
      // fall through to a safe default
    }
  }
  return new Date().toISOString();
}

/**
 * One-time bounded seeding (4 reads, same limits as the live listeners) so the very
 * first push right after connect still writes spec-compliant timestamps instead of
 * waiting for the real-time listeners to populate the registry.
 */
async function seedVaultDocTimestamps(db: Firestore): Promise<void> {
  try {
    const [history, chapters, focus, marks] = await Promise.all([
      getDocs(query(collection(db, 'test_history'), orderBy('timestampIso', 'desc'), limit(50))),
      getDocs(query(collection(db, 'chapter_progress'), limit(150))),
      getDocs(query(collection(db, 'focus_logs'), orderBy('updatedAt', 'desc'), limit(60))),
      getDocs(query(collection(db, 'bookmarks'), limit(100))),
    ]);
    if (vaultDb !== db) return;
    history.docs.forEach((d) => vaultDocTimestamps.testHistory.set(d.id, hasServerCreatedAt(d.data())));
    chapters.docs.forEach((d) => vaultDocTimestamps.chapterProgress.set(d.id, hasServerCreatedAt(d.data())));
    focus.docs.forEach((d) => vaultDocTimestamps.focusLogs.set(d.id, hasServerCreatedAt(d.data())));
    marks.docs.forEach((d) => vaultDocTimestamps.bookmarks.set(d.id, hasServerCreatedAt(d.data())));
  } catch {
    // Non-fatal: pushes fall back to create-style timestamps until listeners warm the registry.
  }
}

function clearVaultDocTimestamps(): void {
  vaultDocTimestamps.testHistory.clear();
  vaultDocTimestamps.chapterProgress.clear();
  vaultDocTimestamps.focusLogs.clear();
  vaultDocTimestamps.bookmarks.clear();
  vaultSummaryHasCreatedAt = false;
}

export function getActiveStudentVaultDb(): Firestore | null {
  return vaultDb;
}

export function getActiveStudentVaultSnapshot(): StudentVaultSnapshot {
  return currentSnapshot;
}

/**
 * Drops the in-memory vault snapshot on sign-out so the next user on a shared
 * device never sees the previous student's cached progress (SEC-20).
 */
export function resetStudentVaultSnapshot(): StudentVaultSnapshot {
  lastWrittenSignature = '';
  lastEmittedSnapshotSignature = '';
  clearVaultDocTimestamps();
  currentSnapshot = {
    storageMode: 'local_fallback',
    projectId: null,
    connected: false,
    authStatus: 'local_fallback',
    lastSyncedAt: null,
    streakDays: 1,
    avgScorePct: 0,
    testsCompleted: 0,
    dailyGoalQ: 25,
    completedChapters: {},
    testHistory: [],
    focusLogs: [],
    bookmarks: [],
  };
  return currentSnapshot;
}

let snapshotEmitTimer: number | null = null;
let lastEmittedSnapshotSignature = '';

function computeSnapshotSignature(snap: StudentVaultSnapshot): string {
  return JSON.stringify({
    mode: snap.storageMode,
    projectId: snap.projectId,
    connected: snap.connected,
    streakDays: snap.streakDays,
    avgScorePct: snap.avgScorePct,
    testsCompleted: snap.testsCompleted,
    dailyGoalQ: snap.dailyGoalQ,
    completedChapters: snap.completedChapters,
    testHistory: snap.testHistory.map((h) => `${h.id}:${h.score}:${h.percentage}:${h.timestampIso}`),
    focusLogs: snap.focusLogs.map((f) => `${f.id}:${f.totalMinutes}:${f.sessions}`),
    bookmarks: snap.bookmarks.map((b) => `${b.id}:${b.title}`),
  });
}

async function cleanupVaultInstance(): Promise<void> {
  if (debounceTimer !== null) {
    window.clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  if (snapshotEmitTimer !== null) {
    window.clearTimeout(snapshotEmitTimer);
    snapshotEmitTimer = null;
  }
  activeListeners.forEach((unsub) => {
    try {
      unsub();
    } catch {
      // ignore
    }
  });
  activeListeners = [];
  activeSyncUid = '';
  lastWrittenSignature = '';
  lastEmittedSnapshotSignature = '';
  seedVaultDocTimestampsPromise = null;
  clearVaultDocTimestamps();
  // Shared-device hygiene: drop the vault-project Google session too (SEC-20).
  if (vaultAuthInstance) {
    const authToSignOut = vaultAuthInstance;
    vaultAuthInstance = null;
    try {
      await signOut(authToSignOut);
    } catch {
      // ignore — app deletion below already discards the session
    }
  }
  vaultDb = null;
  vaultConfigActive = null;

  if (vaultApp) {
    const appToDelete = vaultApp;
    vaultApp = null;
    try {
      await deleteApp(appToDelete);
    } catch {
      // ignore
    }
  }
  // Clean up any stray named instance
  const existing = getApps().find((a) => a.name === STUDENT_VAULT_APP_NAME);
  if (existing) {
    try {
      await deleteApp(existing);
    } catch {
      // ignore
    }
  }
}

export async function disconnectStudentVault(): Promise<void> {
  connectSeq++;
  await cleanupVaultInstance();
  currentSnapshot = {
    ...currentSnapshot,
    connected: false,
    projectId: null,
    authStatus: 'local_fallback',
  };
}

/**
 * Dynamically initializes the secondary named Firebase App ("studentVault")
 * from the signed-in student's personalFirebaseConfig and attaches real-time
 * onSnapshot listeners so every device, WebView, and AI Studio preview stays
 * synced immediately without relying on localStorage as primary source of truth.
 */
export async function connectStudentVault(params: {
  uid: string;
  storageMode: StorageMode;
  personalFirebaseConfig: PersonalFirebaseConfig | null;
  interactive?: boolean;
  allowRedirect?: boolean;
  callbacks: StudentVaultSyncCallbacks;
}): Promise<StudentVaultSnapshot> {
  const mySeq = ++connectSeq;
  await cleanupVaultInstance();
  if (mySeq !== connectSeq) return currentSnapshot;
  activeSyncUid = params.uid;

  if (params.storageMode !== 'personal_firebase' || !isValidPersonalConfig(params.personalFirebaseConfig)) {
    const localData = await loadEncryptedLocalVault(params.uid);
    if (mySeq !== connectSeq) return currentSnapshot;
    currentSnapshot = {
      ...localData,
      storageMode: 'local_fallback',
      projectId: null,
      connected: true,
      authStatus: 'local_fallback',
    };
    params.callbacks.onSnapshotUpdate(currentSnapshot);
    return currentSnapshot;
  }

  const cfg = params.personalFirebaseConfig;
  let vaultAuthRequired = false;
  try {
    vaultApp = initializeApp(cfg, STUDENT_VAULT_APP_NAME);
    vaultDb = initResilientFirestore(vaultApp);
    vaultConfigActive = cfg;

    // SEC-17 follow-up: the personal-vault rules are email-bound, so the student
    // must hold a verified Firebase Auth session in THEIR OWN project. Without
    // this, every read/write in the vault is PERMISSION_DENIED.
    const vaultIdentity = await ensureVaultIdentity(vaultApp, {
      interactive: params.interactive,
      allowRedirect: params.allowRedirect,
    });
    if (mySeq !== connectSeq) return currentSnapshot;
    if (!vaultIdentity.ok) {
      vaultAuthRequired = vaultIdentity.authRequired;
      await cleanupVaultInstance();
      if (mySeq !== connectSeq) return currentSnapshot;
      throw new Error(
        vaultIdentity.mismatch
          ? 'Please approve the SAME Google account that owns this study vault.'
          : vaultIdentity.error || 'Vault sign-in was not completed.',
      );
    }

    // Seed doc-existence registry so the first push satisfies the hardened temporal rules (SEC-17).
    seedVaultDocTimestampsPromise = seedVaultDocTimestamps(vaultDb);
    currentSnapshot = {
      ...currentSnapshot,
      storageMode: 'personal_firebase',
      projectId: cfg.projectId,
      connected: true,
      authStatus: 'ready',
      lastSyncedAt: new Date().toISOString(),
    };
  } catch (err) {
    if (mySeq !== connectSeq) return currentSnapshot;
    await cleanupVaultInstance();
    if (mySeq !== connectSeq) return currentSnapshot;
    const msg = err instanceof Error ? err.message : String(err);
    params.callbacks.onSyncError?.(
      vaultAuthRequired ? msg : `Could not connect personal vault (${cfg.projectId}): ${msg}`,
    );
    const localData = await loadEncryptedLocalVault(params.uid);
    if (mySeq !== connectSeq) return currentSnapshot;
    currentSnapshot = {
      ...localData,
      storageMode: 'local_fallback',
      projectId: vaultAuthRequired ? cfg.projectId : null,
      connected: false,
      authStatus: vaultAuthRequired ? 'vault_auth_required' : 'local_fallback',
    };
    params.callbacks.onSnapshotUpdate(currentSnapshot);
    return currentSnapshot;
  }

  const db = vaultDb;
  const flushEmit = () => {
    snapshotEmitTimer = null;
    const candidate: StudentVaultSnapshot = {
      ...currentSnapshot,
      storageMode: 'personal_firebase',
      projectId: cfg.projectId,
      connected: true,
      authStatus: 'ready',
      lastSyncedAt: currentSnapshot.lastSyncedAt || new Date().toISOString(),
    };
    const sig = computeSnapshotSignature(candidate);
    if (sig === lastEmittedSnapshotSignature) return;
    lastEmittedSnapshotSignature = sig;
    currentSnapshot = {
      ...candidate,
      lastSyncedAt: new Date().toISOString(),
    };
    params.callbacks.onSnapshotUpdate(currentSnapshot);
  };
  const emit = () => {
    if (snapshotEmitTimer !== null) {
      window.clearTimeout(snapshotEmitTimer);
    }
    snapshotEmitTimer = window.setTimeout(flushEmit, 450);
  };

  // 1. Real-time summary listener (streaks, daily goal, avg score)
  activeListeners.push(
    onSnapshot(
      doc(db, 'vault_state', 'summary'),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data() as Record<string, unknown>;
          vaultSummaryHasCreatedAt = hasServerCreatedAt(d);
          currentSnapshot = {
            ...currentSnapshot,
            streakDays: Math.max(1, Number(d.streakDays || currentSnapshot.streakDays || 1)),
            avgScorePct: Math.max(0, Math.min(100, Number(d.avgScorePct || 0))),
            testsCompleted: Math.max(0, Number(d.testsCompleted || 0)),
            dailyGoalQ: Math.max(5, Math.min(200, Number(d.dailyGoalQ || 25))),
          };
          emit();
        }
      },
      (error) => {
        params.callbacks.onSyncError?.(error.message);
        try {
          handleFirestoreError(error, OperationType.GET, 'studentVault/vault_state/summary');
        } catch {
          // surfaced via onSyncError
        }
      },
    ),
  );

  // 2. Real-time test history listener (bounded to latest 50 tests)
  activeListeners.push(
    onSnapshot(
      query(collection(db, 'test_history'), orderBy('timestampIso', 'desc'), limit(50)),
      (snap) => {
        const rows: VaultTestHistoryEntry[] = snap.docs.map((d) => {
          const x = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            title: String(x.title || 'BSEB Mock Test'),
            subjectId: String(x.subjectId || 'biology'),
            mode: String(x.mode || 'practice'),
            score: Number(x.score || 0),
            maxMarks: Math.max(1, Number(x.maxMarks || 70)),
            percentage: Math.max(0, Math.min(100, Number(x.percentage || 0))),
            accuracyPct: Math.max(0, Math.min(100, Number(x.accuracyPct || x.percentage || 0))),
            correctCount: Math.max(0, Number(x.correctCount || 0)),
            wrongCount: Math.max(0, Number(x.wrongCount || 0)),
            skippedCount: Math.max(0, Number(x.skippedCount || 0)),
            durationSec: Math.max(0, Number(x.durationSec || 0)),
            timestampIso: String(x.timestampIso || new Date().toISOString()),
          };
        });
        snap.docs.forEach((d) => vaultDocTimestamps.testHistory.set(d.id, hasServerCreatedAt(d.data())));
        currentSnapshot = { ...currentSnapshot, testHistory: rows, testsCompleted: rows.length };
        emit();
      },
      (error) => {
        params.callbacks.onSyncError?.(error.message);
      },
    ),
  );

  // 3. Real-time chapter completion listener (bounded to 150 chapters)
  activeListeners.push(
    onSnapshot(
      query(collection(db, 'chapter_progress'), limit(150)),
      (snap) => {
        const map: Record<string, number> = {};
        snap.docs.forEach((d) => {
          const x = d.data() as Record<string, unknown>;
          if (x.completed) {
            map[d.id] = Number(x.completedAtMs || Date.now());
          }
        });
        snap.docs.forEach((d) => vaultDocTimestamps.chapterProgress.set(d.id, hasServerCreatedAt(d.data())));
        currentSnapshot = { ...currentSnapshot, completedChapters: map };
        emit();
      },
      (error) => {
        params.callbacks.onSyncError?.(error.message);
      },
    ),
  );

  // 4. Real-time focus timer logs listener (bounded to 60 logs)
  activeListeners.push(
    onSnapshot(
      query(collection(db, 'focus_logs'), orderBy('updatedAt', 'desc'), limit(60)),
      (snap) => {
        const logs: VaultFocusLogEntry[] = snap.docs.map((d) => {
          const x = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            subjectId: String(x.subjectId || 'biology'),
            chapterId: Number(x.chapterId || 1),
            totalMinutes: Math.max(0, Number(x.totalMinutes || 0)),
            sessions: Math.max(0, Number(x.sessions || 0)),
            updatedAt: isoFromUnknown(x.updatedAt),
          };
        });
        snap.docs.forEach((d) => vaultDocTimestamps.focusLogs.set(d.id, hasServerCreatedAt(d.data())));
        currentSnapshot = { ...currentSnapshot, focusLogs: logs };
        emit();
      },
      (error) => {
        params.callbacks.onSyncError?.(error.message);
      },
    ),
  );

  // 5. Real-time bookmarks listener (bounded to 100 bookmarks)
  activeListeners.push(
    onSnapshot(
      query(collection(db, 'bookmarks'), limit(100)),
      (snap) => {
        const bms: VaultBookmarkEntry[] = snap.docs.map((d) => {
          const x = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            subjectId: String(x.subjectId || 'biology'),
            chapterId: Number(x.chapterId || 1),
            title: String(x.title || ''),
            savedAt: String(x.savedAt || new Date().toISOString()),
          };
        });
        snap.docs.forEach((d) => vaultDocTimestamps.bookmarks.set(d.id, hasServerCreatedAt(d.data())));
        currentSnapshot = { ...currentSnapshot, bookmarks: bms };
        emit();
      },
      (error) => {
        params.callbacks.onSyncError?.(error.message);
      },
    ),
  );

  emit();
  return currentSnapshot;
}

/**
 * Debounced push of student study state to their personal Firebase vault
 * (or encrypted local vault when storageMode === 'local_fallback').
 */
export function scheduleVaultProgressPush(payload: {
  uid: string;
  storageMode: StorageMode;
  streakDays: number;
  avgScorePct: number;
  dailyGoalQ: number;
  completedChapters: Record<string, number>;
  testHistory: VaultTestHistoryEntry[];
  focusLogs: VaultFocusLogEntry[];
  bookmarks: VaultBookmarkEntry[];
}): void {
  const sig = JSON.stringify({
    s: payload.streakDays,
    a: payload.avgScorePct,
    g: payload.dailyGoalQ,
    c: Object.keys(payload.completedChapters).sort(),
    t: payload.testHistory.slice(0, 20).map((h) => `${h.id}:${h.score}`),
    f: payload.focusLogs.slice(0, 30).map((l) => `${l.id}:${l.totalMinutes}`),
    b: payload.bookmarks.slice(0, 40).map((b) => b.id),
  });
  if (sig === lastWrittenSignature) return;
  lastWrittenSignature = sig;

  if (debounceTimer !== null) window.clearTimeout(debounceTimer);
  debounceTimer = window.setTimeout(() => {
    debounceTimer = null;
    void pushVaultProgressNow(payload);
  }, 1200);
}

export async function pushVaultProgressNow(payload: {
  uid: string;
  storageMode: StorageMode;
  streakDays: number;
  avgScorePct: number;
  dailyGoalQ: number;
  completedChapters: Record<string, number>;
  testHistory: VaultTestHistoryEntry[];
  focusLogs: VaultFocusLogEntry[];
  bookmarks: VaultBookmarkEntry[];
}): Promise<void> {
  const run = pushQueue.then(() => executeVaultProgressPush(payload));
  pushQueue = run.catch(() => {});
  return run;
}

async function executeVaultProgressPush(payload: {
  uid: string;
  storageMode: StorageMode;
  streakDays: number;
  avgScorePct: number;
  dailyGoalQ: number;
  completedChapters: Record<string, number>;
  testHistory: VaultTestHistoryEntry[];
  focusLogs: VaultFocusLogEntry[];
  bookmarks: VaultBookmarkEntry[];
}): Promise<void> {
  if (payload.storageMode === 'local_fallback' || !vaultDb || !vaultConfigActive) {
    await saveEncryptedLocalVault(payload.uid || activeSyncUid || 'guest', {
      storageMode: 'local_fallback',
      projectId: null,
      connected: true,
      lastSyncedAt: new Date().toISOString(),
      streakDays: payload.streakDays,
      avgScorePct: payload.avgScorePct,
      testsCompleted: payload.testHistory.length,
      dailyGoalQ: payload.dailyGoalQ,
      completedChapters: payload.completedChapters,
      testHistory: payload.testHistory.slice(0, 50),
      focusLogs: payload.focusLogs.slice(0, 60),
      bookmarks: payload.bookmarks.slice(0, 100),
    });
    return;
  }

  const db = vaultDb;
  // Wait for initial timestamp seeding so first push never overwrites existing createdAt.
  if (seedVaultDocTimestampsPromise) {
    await seedVaultDocTimestampsPromise;
    if (vaultDb !== db) return;
  }

  // SEC-17: personal-vault rules require createdAt/updatedAt == request.time on create
  // and createdAt preserved on update. Merge writes keep untouched fields, so updates
  // of already-provisioned docs only send updatedAt; new/legacy docs get both stamps.
  const temporalFieldsFor = (collectionName: keyof typeof vaultDocTimestamps, docId: string) =>
    vaultDocTimestamps[collectionName].get(docId) === true
      ? { updatedAt: serverTimestamp() }
      : { createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
  const clampNum = (value: number, min: number, max: number) =>
    Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
  const nonEmptySlice = (value: string, fallback: string, maxLen: number) =>
    (value || '').trim().slice(0, maxLen) || fallback;

  try {
    const summarySnap = await getDoc(doc(db, 'vault_state', 'summary'));
    if (vaultDb !== db) return;
    vaultSummaryHasCreatedAt = summarySnap.exists() && hasServerCreatedAt(summarySnap.data());
    await setDoc(
      doc(db, 'vault_state', 'summary'),
      {
        streakDays: Math.max(1, Math.min(3650, Math.round(payload.streakDays || 1))),
        avgScorePct: Math.max(0, Math.min(100, Math.round(payload.avgScorePct || 0))),
        testsCompleted: Math.max(0, Math.min(100000, payload.testHistory.length)),
        dailyGoalQ: Math.max(5, Math.min(200, Math.round(payload.dailyGoalQ || 25))),
        completedChaptersCount: Math.min(150, Object.keys(payload.completedChapters).length),
        ...(vaultSummaryHasCreatedAt ? {} : { createdAt: serverTimestamp() }),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );

    const batch = writeBatch(db);
    const written: { collection: keyof typeof vaultDocTimestamps; id: string }[] = [];
    let ops = 0;

    for (const h of payload.testHistory.slice(0, 25)) {
      const safeId = h.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 96);
      if (!safeId) continue;
      batch.set(
        doc(db, 'test_history', safeId),
        {
          title: nonEmptySlice(h.title, 'BSEB Mock Test', 140),
          subjectId: nonEmptySlice(h.subjectId, 'biology', 32),
          mode: nonEmptySlice(h.mode, 'practice', 32),
          score: clampNum(h.score, 0, 1000),
          maxMarks: clampNum(h.maxMarks, 1, 1000),
          percentage: clampNum(h.percentage, 0, 100),
          accuracyPct: clampNum(h.accuracyPct, 0, 100),
          correctCount: clampNum(h.correctCount, 0, 1000),
          wrongCount: clampNum(h.wrongCount, 0, 1000),
          skippedCount: clampNum(h.skippedCount, 0, 1000),
          durationSec: clampNum(h.durationSec, 0, 86400),
          timestampIso: nonEmptySlice(h.timestampIso, new Date().toISOString(), 64),
          ...temporalFieldsFor('testHistory', safeId),
        },
        { merge: true },
      );
      written.push({ collection: 'testHistory', id: safeId });
      ops++;
    }

    for (const [key, completedAtMs] of Object.entries(payload.completedChapters).slice(0, 100)) {
      const safeKey = key.replace(/[^a-zA-Z0-9_:-]/g, '_').replace(/:/g, '__').slice(0, 96);
      if (!safeKey) continue;
      batch.set(
        doc(db, 'chapter_progress', safeKey),
        {
          chapterKey: nonEmptySlice(key, safeKey, 64),
          completed: true,
          completedAtMs: Math.max(0, Number(completedAtMs || Date.now())),
          ...temporalFieldsFor('chapterProgress', safeKey),
        },
        { merge: true },
      );
      written.push({ collection: 'chapterProgress', id: safeKey });
      ops++;
    }

    for (const f of payload.focusLogs.slice(0, 30)) {
      const safeId = f.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 96);
      if (!safeId) continue;
      batch.set(
        doc(db, 'focus_logs', safeId),
        {
          subjectId: nonEmptySlice(f.subjectId, 'biology', 32),
          chapterId: clampNum(f.chapterId, 0, 10000),
          totalMinutes: clampNum(f.totalMinutes, 0, 1000000),
          sessions: clampNum(f.sessions, 0, 100000),
          ...temporalFieldsFor('focusLogs', safeId),
        },
        { merge: true },
      );
      written.push({ collection: 'focusLogs', id: safeId });
      ops++;
    }

    for (const b of payload.bookmarks.slice(0, 40)) {
      const safeId = b.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 96);
      if (!safeId) continue;
      batch.set(
        doc(db, 'bookmarks', safeId),
        {
          subjectId: nonEmptySlice(b.subjectId, 'biology', 32),
          chapterId: clampNum(b.chapterId, 0, 10000),
          title: nonEmptySlice(b.title, `Chapter ${b.chapterId}`, 120),
          savedAt: nonEmptySlice(b.savedAt, new Date().toISOString(), 64),
          ...temporalFieldsFor('bookmarks', safeId),
        },
        { merge: true },
      );
      written.push({ collection: 'bookmarks', id: safeId });
      ops++;
    }

    if (ops > 0) {
      if (vaultDb !== db) return;
      await batch.commit();
      if (vaultDb !== db) return;
      // Optimistically mark committed docs as timestamp-bearing so later pushes preserve createdAt.
      written.forEach((w) => vaultDocTimestamps[w.collection].set(w.id, true));
    }
  } catch (err) {
    console.warn('Personal Firebase vault push deferred:', err);
  }
}

// ==================== ENCRYPTED LOCAL FALLBACK & BYOB CREDENTIAL VAULT (AES-GCM v2) ====================

function readNativeKeystoreSecretB64(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const bridge = (window as unknown as { AndroidBridge?: { getLocalVaultKeyB64?: () => string } }).AndroidBridge;
    const raw = bridge?.getLocalVaultKeyB64?.();
    return typeof raw === 'string' && raw.trim().length >= 16 ? raw.trim() : null;
  } catch {
    return null;
  }
}

async function getOrCreateIndexedDbVaultKey(uid: string): Promise<CryptoKey | null> {
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined' || !crypto?.subtle) {
    return null;
  }
  const keyId = `aes_vault_${uid}`;
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_KEYSTORE_DB, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_KEYSTORE_STORE)) {
          db.createObjectStore(IDB_KEYSTORE_STORE);
        }
      };
      req.onerror = () => resolve(null);
      req.onsuccess = async () => {
        const db = req.result;
        try {
          const readTx = db.transaction(IDB_KEYSTORE_STORE, 'readonly');
          const getReq = readTx.objectStore(IDB_KEYSTORE_STORE).get(keyId);
          getReq.onerror = () => {
            db.close();
            resolve(null);
          };
          getReq.onsuccess = async () => {
            if (getReq.result) {
              db.close();
              resolve(getReq.result as CryptoKey);
              return;
            }
            try {
              const generated = await crypto.subtle.generateKey(
                { name: 'AES-GCM', length: 256 },
                false,
                ['encrypt', 'decrypt'],
              );
              const writeTx = db.transaction(IDB_KEYSTORE_STORE, 'readwrite');
              writeTx.objectStore(IDB_KEYSTORE_STORE).put(generated, keyId);
              writeTx.oncomplete = () => {
                db.close();
                resolve(generated);
              };
              writeTx.onerror = () => {
                db.close();
                resolve(generated);
              };
            } catch {
              db.close();
              resolve(null);
            }
          };
        } catch {
          db.close();
          resolve(null);
        }
      };
    } catch {
      resolve(null);
    }
  });
}

async function deriveLocalCryptoKeyV2(uid: string, saltBytes: Uint8Array): Promise<CryptoKey | null> {
  if (typeof crypto === 'undefined' || !crypto.subtle) return null;
  const nativeSecret = readNativeKeystoreSecretB64();
  if (nativeSecret) {
    const enc = new TextEncoder();
    const baseKey = await crypto.subtle.importKey(
      'raw',
      enc.encode(`${nativeSecret}::${uid}::${window.location.origin}`),
      { name: 'PBKDF2' },
      false,
      ['deriveKey'],
    );
    return crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: saltBytes.buffer as ArrayBuffer,
        iterations: 100000,
        hash: 'SHA-256',
      },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt'],
    );
  }
  return getOrCreateIndexedDbVaultKey(uid);
}

async function deriveLegacyLocalCryptoKeyV1(uid: string): Promise<CryptoKey | null> {
  if (typeof crypto === 'undefined' || !crypto.subtle) return null;
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(`bseb-local-vault::${uid}::${window.location.origin}`),
    { name: 'PBKDF2' },
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: enc.encode('bseb-notes-studio-v1-salt'),
      iterations: 60000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function encryptVaultJsonV2(uid: string, json: string): Promise<string | null> {
  if (typeof crypto === 'undefined' || !crypto.subtle) return null;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cryptoKey = await deriveLocalCryptoKeyV2(uid, salt);
  if (!cryptoKey) return null;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    cryptoKey,
    new TextEncoder().encode(json),
  );
  return JSON.stringify({
    enc: 'aes-gcm-v2',
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(cipher)),
  });
}

async function decryptVaultEnvelope(uid: string, parsed: Record<string, unknown>): Promise<string | null> {
  if (parsed.enc === 'aes-gcm-v2' && typeof parsed.iv === 'string' && typeof parsed.ct === 'string') {
    const saltBytes = typeof parsed.salt === 'string' ? base64ToBytes(parsed.salt) : new Uint8Array(16);
    const cryptoKey = await deriveLocalCryptoKeyV2(uid, saltBytes);
    if (!cryptoKey) return null;
    const ivBytes = base64ToBytes(parsed.iv);
    const ctBytes = base64ToBytes(parsed.ct);
    const plainBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: ivBytes.buffer as ArrayBuffer },
      cryptoKey,
      ctBytes.buffer as ArrayBuffer,
    );
    return new TextDecoder().decode(plainBuf);
  }
  if (parsed.enc === 'aes-gcm-v1' && typeof parsed.iv === 'string' && typeof parsed.ct === 'string') {
    const cryptoKey = await deriveLegacyLocalCryptoKeyV1(uid);
    if (!cryptoKey) return null;
    const ivBytes = base64ToBytes(parsed.iv);
    const ctBytes = base64ToBytes(parsed.ct);
    const plainBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: ivBytes.buffer as ArrayBuffer },
      cryptoKey,
      ctBytes.buffer as ArrayBuffer,
    );
    return new TextDecoder().decode(plainBuf);
  }
  return null;
}

export async function saveEncryptedByobConfigLocally(
  uid: string,
  config: PersonalFirebaseConfig | null,
): Promise<void> {
  const cleanUid = (uid || '').trim();
  if (!cleanUid) return;
  try {
    const bridge = (window as unknown as {
      AndroidBridge?: { saveByobVaultConfig?: (configJson?: string) => boolean; clearByobVaultConfig?: () => boolean };
    }).AndroidBridge;
    if (config && isValidPersonalConfig(config)) {
      bridge?.saveByobVaultConfig?.(JSON.stringify(config));
    } else {
      bridge?.clearByobVaultConfig?.();
    }
  } catch {
    // non-fatal on Web
  }

  const keyName = `${ENCRYPTED_BYOB_CONFIG_PREFIX}${cleanUid}`;
  try {
    if (!config || !isValidPersonalConfig(config)) {
      window.localStorage.removeItem(keyName);
      return;
    }
    const sealed = await encryptVaultJsonV2(cleanUid, JSON.stringify(config));
    if (sealed) {
      window.localStorage.setItem(keyName, sealed);
    }
  } catch {
    // ignore storage errors
  }
}

export async function loadEncryptedByobConfigLocally(uid: string): Promise<PersonalFirebaseConfig | null> {
  const cleanUid = (uid || '').trim();
  if (!cleanUid) return null;
  try {
    const bridge = (window as unknown as {
      AndroidBridge?: { getByobVaultConfigJson?: () => string };
    }).AndroidBridge;
    const nativeRaw = bridge?.getByobVaultConfigJson?.();
    if (nativeRaw && nativeRaw.trim().startsWith('{')) {
      const parsed = JSON.parse(nativeRaw) as unknown;
      if (isValidPersonalConfig(parsed)) return parsed;
    }
  } catch {
    // fall through to WebCrypto vault
  }
  try {
    const raw = window.localStorage.getItem(`${ENCRYPTED_BYOB_CONFIG_PREFIX}${cleanUid}`);
    if (!raw) return null;
    const envelope = JSON.parse(raw) as Record<string, unknown>;
    const plain = await decryptVaultEnvelope(cleanUid, envelope);
    if (!plain) return null;
    const parsed = JSON.parse(plain) as unknown;
    return isValidPersonalConfig(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function clearEncryptedByobConfigLocally(uid?: string): void {
  try {
    const bridge = (window as unknown as {
      AndroidBridge?: { clearByobVaultConfig?: () => boolean };
    }).AndroidBridge;
    bridge?.clearByobVaultConfig?.();
  } catch {
    // ignore
  }
  try {
    if (uid) {
      window.localStorage.removeItem(`${ENCRYPTED_BYOB_CONFIG_PREFIX}${uid}`);
    }
    for (let i = window.localStorage.length - 1; i >= 0; i--) {
      const k = window.localStorage.key(i);
      if (k && (k.startsWith(ENCRYPTED_BYOB_CONFIG_PREFIX) || k.startsWith(ENCRYPTED_VAULT_KEY_PREFIX))) {
        window.localStorage.removeItem(k);
      }
    }
  } catch {
    // ignore
  }
}

/**
 * Persists explicit student consent into Master `users/{uid}/vault_state/privacy`
 * and personal BYOB `vault_state/privacy` so Firestore security rules and
 * Admin Inspector independently verify opt-in before detailed diagnostic reads.
 */
export async function syncVaultDiagnosticConsent(
  uid: string,
  granted: boolean,
): Promise<void> {
  const cleanUid = (uid || '').trim();
  if (!cleanUid) return;
  const updatedAtIso = new Date().toISOString();

  if (masterDb && masterAuth?.currentUser?.uid === cleanUid) {
    try {
      const ref = doc(masterDb, 'users', cleanUid, 'vault_state', 'privacy');
      const existing = await getDoc(ref).catch(() => null);
      await setDoc(
        ref,
        {
          diagnosticConsent: Boolean(granted),
          updatedAtIso,
          ...(existing?.exists() ? {} : { createdAt: serverTimestamp() }),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    } catch {
      // ignore offline sync deferral
    }
  }

  if (vaultDb) {
    try {
      const ref = doc(vaultDb, 'vault_state', 'privacy');
      const existing = await getDoc(ref).catch(() => null);
      await setDoc(
        ref,
        {
          diagnosticConsent: Boolean(granted),
          updatedAtIso,
          ...(existing?.exists() ? {} : { createdAt: serverTimestamp() }),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    } catch {
      // ignore if BYOB auth not yet mounted
    }
  }
}

export async function saveEncryptedLocalVault(
  uid: string,
  snapshot: StudentVaultSnapshot,
): Promise<void> {
  const keyName = `${ENCRYPTED_VAULT_KEY_PREFIX}${uid}`;
  const json = JSON.stringify(snapshot);
  try {
    const sealed = await encryptVaultJsonV2(uid, json);
    if (sealed) {
      window.localStorage.setItem(keyName, sealed);
      return;
    }
    const legacyKey = await deriveLegacyLocalCryptoKeyV1(uid);
    if (legacyKey) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const cipher = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        legacyKey,
        new TextEncoder().encode(json),
      );
      window.localStorage.setItem(
        keyName,
        JSON.stringify({
          enc: 'aes-gcm-v1',
          iv: bytesToBase64(iv),
          ct: bytesToBase64(new Uint8Array(cipher)),
        }),
      );
    }
  } catch {
    // ignore storage quota errors
  }
}

export async function loadEncryptedLocalVault(uid: string): Promise<StudentVaultSnapshot> {
  const empty: StudentVaultSnapshot = {
    storageMode: 'local_fallback',
    projectId: null,
    connected: true,
    lastSyncedAt: null,
    streakDays: 1,
    avgScorePct: 0,
    testsCompleted: 0,
    dailyGoalQ: 25,
    completedChapters: {},
    testHistory: [],
    focusLogs: [],
    bookmarks: [],
  };
  try {
    const raw = window.localStorage.getItem(`${ENCRYPTED_VAULT_KEY_PREFIX}${uid}`);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (parsed.enc === 'aes-gcm-v2' || parsed.enc === 'aes-gcm-v1') {
      const plain = await decryptVaultEnvelope(uid, parsed);
      if (!plain) return empty;
      const decoded = JSON.parse(plain) as Partial<StudentVaultSnapshot>;
      const resolved = { ...empty, ...decoded, storageMode: 'local_fallback' as const };
      if (parsed.enc === 'aes-gcm-v1') {
        void saveEncryptedLocalVault(uid, resolved);
      }
      return resolved;
    }
    return empty;
  } catch {
    return empty;
  }
}

export function exportVaultBackupJson(snapshot: StudentVaultSnapshot, ownerName: string): string {
  return JSON.stringify(
    {
      format: 'bseb-firebase-vault-backup',
      version: 2,
      exportedAt: new Date().toISOString(),
      ownerName: ownerName.slice(0, 64),
      snapshot,
    },
    null,
    2,
  );
}

export function parseVaultBackupJson(rawText: string): StudentVaultSnapshot | null {
  try {
    const parsed = JSON.parse(rawText) as { format?: string; snapshot?: Partial<StudentVaultSnapshot> };
    if (parsed.format !== 'bseb-firebase-vault-backup' || !parsed.snapshot) return null;
    return {
      storageMode: 'local_fallback',
      projectId: null,
      connected: true,
      lastSyncedAt: new Date().toISOString(),
      streakDays: Math.max(1, Number(parsed.snapshot.streakDays || 1)),
      avgScorePct: Math.max(0, Math.min(100, Number(parsed.snapshot.avgScorePct || 0))),
      testsCompleted: Array.isArray(parsed.snapshot.testHistory) ? parsed.snapshot.testHistory.length : 0,
      dailyGoalQ: Math.max(5, Math.min(200, Number(parsed.snapshot.dailyGoalQ || 25))),
      completedChapters:
        parsed.snapshot.completedChapters && typeof parsed.snapshot.completedChapters === 'object'
          ? parsed.snapshot.completedChapters
          : {},
      testHistory: Array.isArray(parsed.snapshot.testHistory) ? parsed.snapshot.testHistory.slice(0, 50) : [],
      focusLogs: Array.isArray(parsed.snapshot.focusLogs) ? parsed.snapshot.focusLogs.slice(0, 60) : [],
      bookmarks: Array.isArray(parsed.snapshot.bookmarks) ? parsed.snapshot.bookmarks.slice(0, 100) : [],
    };
  } catch {
    return null;
  }
}
