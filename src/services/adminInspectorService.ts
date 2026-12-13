import { initializeApp, deleteApp, type FirebaseApp } from 'firebase/app';
import {
  collection,
  doc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  getDocs,
  getDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  documentId,
  type QueryConstraint,
  type QueryDocumentSnapshot,
  type DocumentData,
} from 'firebase/firestore';
import {
  initResilientFirestore,
  masterDb,
  masterAuth,
  OperationType,
  handleFirestoreError,
  isMasterAdminEmail,
  isValidPersonalConfig,
  syncTopperShowcaseEntry,
  type MasterUserProfile,
  type UserRole,
} from './masterFirebase';
import type { VaultFocusLogEntry, VaultTestHistoryEntry } from './studentVaultService';
import type {
  CrashReportRecord,
  CrashReportPlatform,
  CrashReportSource,
  CrashReportStatus,
} from './crashReporterService';

export const ADMIN_USERS_PAGE_SIZE = 20;

export interface AdminUserFilter {
  emailQuery?: string;
  district?: string;
  role?: UserRole | 'all';
}

export interface AdminUsersPageResult {
  users: MasterUserProfile[];
  lastCursor: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

export interface InspectedStudentVaultData {
  student: MasterUserProfile;
  source: 'personal_firebase' | 'local_fallback';
  projectId: string | null;
  streakDays: number;
  avgScorePct: number;
  completedChaptersCount: number;
  completedChapterKeys: string[];
  testHistory: VaultTestHistoryEntry[];
  focusLogs: VaultFocusLogEntry[];
  inspectedAtIso: string;
  notice?: string;
}

let activeInspectorApp: FirebaseApp | null = null;

function assertAdmin(caller: MasterUserProfile | null): void {
  if (!caller || caller.role !== 'admin') {
    throw new Error('Admin Dashboard access is restricted strictly to role === "admin".');
  }
}

function mapDocToMasterProfile(d: QueryDocumentSnapshot<DocumentData>): MasterUserProfile {
  const x = d.data() as Record<string, unknown>;
  const rawStats = (x.topperStats || {}) as Record<string, unknown>;
  return {
    uid: d.id,
    email: String(x.email || ''),
    name: String(x.name || 'Student'),
    district: String(x.district || 'Patna'),
    state: String(x.state || 'Bihar'),
    role: (['admin', 'mentor', 'topper', 'student', 'tester', 'tutor'].includes(String(x.role))
      ? String(x.role)
      : 'student') as UserRole,
    personalFirebaseConfig: isValidPersonalConfig(x.personalFirebaseConfig)
      ? x.personalFirebaseConfig
      : null,
    storageMode:
      x.storageMode === 'personal_firebase' && isValidPersonalConfig(x.personalFirebaseConfig)
        ? 'personal_firebase'
        : 'local_fallback',
    topperStats: {
      avgScore: Math.max(0, Math.min(100, Number(rawStats.avgScore || 0))),
      streakDays: Math.max(1, Number(rawStats.streakDays || 1)),
      badgeUnlocked: Boolean(rawStats.badgeUnlocked || x.role === 'topper'),
    },
    createdAt: (x.createdAt as MasterUserProfile['createdAt']) ?? null,
    updatedAt: (x.updatedAt as MasterUserProfile['updatedAt']) ?? null,
  };
}

/**
 * Loads Master `users` via strict cursor-based pagination (20 users per page)
 * so Master Firestore free-tier daily read limits are never exceeded at pan-India scale.
 */
export async function fetchAdminUsersPage(params: {
  callerProfile: MasterUserProfile | null;
  filter: AdminUserFilter;
  cursor?: QueryDocumentSnapshot<DocumentData> | null;
}): Promise<AdminUsersPageResult> {
  assertAdmin(params.callerProfile);
  if (!masterDb || !masterAuth?.currentUser) {
    return { users: [], lastCursor: null, hasMore: false };
  }

  const colPath = 'users';
  const emailTerm = (params.filter.emailQuery || '').trim().toLowerCase();
  const district = (params.filter.district || '').trim();
  const role = params.filter.role && params.filter.role !== 'all' ? params.filter.role : null;

  const constraints: QueryConstraint[] = [];

  if (emailTerm) {
    // Prefix range query on email (indexed, zero full-collection scan)
    constraints.push(where('email', '>=', emailTerm));
    constraints.push(where('email', '<=', `${emailTerm}\uf8ff`));
    constraints.push(orderBy('email', 'asc'));
    constraints.push(orderBy(documentId(), 'asc'));
  } else {
    if (role) constraints.push(where('role', '==', role));
    if (district && district !== 'all') constraints.push(where('district', '==', district));
    if (!role && (!district || district === 'all')) {
      constraints.push(orderBy('createdAt', 'desc'));
      constraints.push(orderBy(documentId(), 'desc'));
    } else {
      constraints.push(orderBy(documentId(), 'asc'));
    }
  }

  if (params.cursor) {
    constraints.push(startAfter(params.cursor));
  }
  // Fetch +1 doc to know reliably whether a next page exists
  constraints.push(limit(ADMIN_USERS_PAGE_SIZE + 1));

  try {
    const snap = await getDocs(query(collection(masterDb, colPath), ...constraints));
    const hasMore = snap.docs.length > ADMIN_USERS_PAGE_SIZE;
    const pageDocs = hasMore ? snap.docs.slice(0, ADMIN_USERS_PAGE_SIZE) : snap.docs;
    let users = pageDocs.map(mapDocToMasterProfile);

    // Apply secondary filters client-side on the already bounded 20-user page when email search is active
    if (emailTerm) {
      if (role) users = users.filter((u) => u.role === role);
      if (district && district !== 'all') {
        users = users.filter((u) => u.district.toLowerCase() === district.toLowerCase());
      }
    }

    return {
      users,
      lastCursor: pageDocs.length ? pageDocs[pageDocs.length - 1] : null,
      hasMore,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, colPath);
  }
}

/**
 * One-click Role Promotion/Demotion between 'student', 'topper', and 'mentor'.
 * Protects root admin email from accidental demotion.
 */
export async function updateUserRoleAsAdmin(params: {
  callerProfile: MasterUserProfile | null;
  targetUser: MasterUserProfile;
  nextRole: Exclude<UserRole, 'admin'>;
}): Promise<void> {
  assertAdmin(params.callerProfile);
  if (!masterDb) throw new Error('Master Firestore unavailable.');
  if (isMasterAdminEmail(params.targetUser.email)) {
    throw new Error('Root admin role cannot be demoted.');
  }

  const userPath = `users/${params.targetUser.uid}`;
  const badgeUnlocked =
    params.nextRole === 'topper' || params.targetUser.topperStats.badgeUnlocked;

  try {
    await updateDoc(doc(masterDb, 'users', params.targetUser.uid), {
      role: params.nextRole,
      topperStats: {
        avgScore: params.targetUser.topperStats.avgScore,
        streakDays: params.targetUser.topperStats.streakDays,
        badgeUnlocked,
      },
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, userPath);
  }

  // Mirror role change to zero-PII district_roster & topper_showcase
  try {
    await updateDoc(doc(masterDb, 'district_roster', params.targetUser.uid), {
      role: params.nextRole,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // non-fatal if roster doc hasn't been created yet
  }

  if (params.nextRole === 'topper') {
    await syncTopperShowcaseEntry({
      ...params.targetUser,
      role: 'topper',
      topperStats: { ...params.targetUser.topperStats, badgeUnlocked: true },
    });
  } else if (params.targetUser.role === 'topper') {
    try {
      await deleteDoc(doc(masterDb, 'topper_showcase', params.targetUser.uid));
    } catch {
      // non-fatal
    }
  }
}

/**
 * Cleanly terminates any active temporary student-vault inspector Firebase App.
 */
export async function closeActiveStudentVaultInspector(): Promise<void> {
  if (!activeInspectorApp) return;
  const appToDelete = activeInspectorApp;
  activeInspectorApp = null;
  try {
    await deleteApp(appToDelete);
  } catch {
    // ignore
  }
}

/**
 * Live Student Vault Inspector (Zero Master Firestore Reads!):
 * Dynamically mounts a temporary secondary Firebase app from the student's
 * `personalFirebaseConfig`, fetches live test history, completion %, and focus logs
 * directly from the student's personal Firestore, and returns a cleanup handle that
 * calls `deleteApp()` when closing the modal.
 */
export async function inspectStudentPersonalVault(params: {
  callerProfile: MasterUserProfile | null;
  student: MasterUserProfile;
}): Promise<{ data: InspectedStudentVaultData; cleanup: () => Promise<void> }> {
  assertAdmin(params.callerProfile);
  await closeActiveStudentVaultInspector();

  const { student } = params;
  const nowIso = new Date().toISOString();

  if (student.storageMode !== 'personal_firebase' || !isValidPersonalConfig(student.personalFirebaseConfig)) {
    return {
      data: {
        student,
        source: 'local_fallback',
        projectId: null,
        streakDays: student.topperStats.streakDays,
        avgScorePct: student.topperStats.avgScore,
        completedChaptersCount: 0,
        completedChapterKeys: [],
        testHistory: [],
        focusLogs: [],
        inspectedAtIso: nowIso,
        notice:
          'This student is currently using Encrypted Local Vault mode (no personal Firebase project linked yet). Showing Master directory milestone stats.',
      },
      cleanup: async () => {},
    };
  }

  const appName = `adminInspector_${student.uid.slice(0, 10)}_${Date.now()}`;
  const tempApp = initializeApp(student.personalFirebaseConfig, appName);
  activeInspectorApp = tempApp;

  const cleanup = async () => {
    if (activeInspectorApp === tempApp) {
      activeInspectorApp = null;
    }
    try {
      await deleteApp(tempApp);
    } catch {
      // ignore
    }
  };

  try {
    const tempDb = initResilientFirestore(tempApp);

    const [summarySnap, historySnap, chaptersSnap, focusSnap] = await Promise.all([
      getDoc(doc(tempDb, 'vault_state', 'summary')).catch(() => null),
      getDocs(query(collection(tempDb, 'test_history'), orderBy('timestampIso', 'desc'), limit(30))).catch(() => null),
      getDocs(query(collection(tempDb, 'chapter_progress'), limit(150))).catch(() => null),
      getDocs(query(collection(tempDb, 'focus_logs'), orderBy('updatedAt', 'desc'), limit(30))).catch(() => null),
    ]);

    const summary = summarySnap?.exists() ? (summarySnap.data() as Record<string, unknown>) : null;

    const testHistory: VaultTestHistoryEntry[] = historySnap
      ? historySnap.docs.map((d) => {
          const x = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            title: String(x.title || 'Mock Test'),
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
            timestampIso: String(x.timestampIso || ''),
          };
        })
      : [];

    const completedChapterKeys: string[] = chaptersSnap
      ? chaptersSnap.docs
          .filter((d) => Boolean((d.data() as Record<string, unknown>).completed))
          .map((d) => String((d.data() as Record<string, unknown>).chapterKey || d.id))
      : [];

    const focusLogs: VaultFocusLogEntry[] = focusSnap
      ? focusSnap.docs.map((d) => {
          const x = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            subjectId: String(x.subjectId || 'biology'),
            chapterId: Number(x.chapterId || 1),
            totalMinutes: Math.max(0, Number(x.totalMinutes || 0)),
            sessions: Math.max(0, Number(x.sessions || 0)),
            updatedAt: String(
              x.updatedAt && typeof (x.updatedAt as { toDate?: () => Date }).toDate === 'function'
                ? (x.updatedAt as { toDate: () => Date }).toDate().toISOString()
                : x.updatedAt || '',
            ),
          };
        })
      : [];

    const computedAvg = testHistory.length
      ? Math.round(testHistory.reduce((acc, h) => acc + h.percentage, 0) / testHistory.length)
      : Number(summary?.avgScorePct ?? student.topperStats.avgScore ?? 0);

    const anyReadOk = Boolean(summarySnap || historySnap || chaptersSnap || focusSnap);

    return {
      data: {
        student,
        source: 'personal_firebase',
        projectId: student.personalFirebaseConfig.projectId,
        streakDays: Math.max(1, Number(summary?.streakDays ?? student.topperStats.streakDays ?? 1)),
        avgScorePct: Math.max(0, Math.min(100, computedAvg)),
        completedChaptersCount: completedChapterKeys.length,
        completedChapterKeys,
        testHistory,
        focusLogs,
        inspectedAtIso: nowIso,
        notice: anyReadOk
          ? undefined
          : 'Connected to student project, but personal vault rules require Admin sign-in matching VITE_ADMIN_EMAIL or student has not synced records yet.',
      },
      cleanup,
    };
  } catch (err) {
    await cleanup();
    return {
      data: {
        student,
        source: 'personal_firebase',
        projectId: student.personalFirebaseConfig.projectId,
        streakDays: student.topperStats.streakDays,
        avgScorePct: student.topperStats.avgScore,
        completedChaptersCount: 0,
        completedChapterKeys: [],
        testHistory: [],
        focusLogs: [],
        inspectedAtIso: nowIso,
        notice: `Could not read student personal Firestore (${err instanceof Error ? err.message : String(err)}).`,
      },
      cleanup: async () => {},
    };
  }
}

export async function fetchCrashReportsAsAdmin(
  callerProfile: MasterUserProfile | null,
  maxItems = 50
): Promise<CrashReportRecord[]> {
  assertAdmin(callerProfile);
  if (!masterDb || !masterAuth?.currentUser) return [];

  const colPath = 'crash_reports';
  try {
    const snap = await getDocs(
      query(collection(masterDb, colPath), orderBy('createdAt', 'desc'), limit(Math.min(100, Math.max(10, maxItems))))
    );
    return snap.docs.map((d) => {
      const x = d.data() as Record<string, unknown>;
      const rawPlatform = String(x.platform || 'web_mobile');
      const rawSource = String(x.source || 'js_error');
      const rawStatus = String(x.status || 'open');
      return {
        id: d.id,
        uid: String(x.uid || ''),
        userEmail: String(x.userEmail || ''),
        userName: String(x.userName || 'Student'),
        message: String(x.message || 'Crash Report'),
        stackTrace: String(x.stackTrace || ''),
        userNote: String(x.userNote || ''),
        screen: String(x.screen || 'unknown'),
        appVersion: String(x.appVersion || ''),
        deviceInfo: String(x.deviceInfo || ''),
        platform: (['android_webview', 'web_mobile', 'web_desktop'].includes(rawPlatform)
          ? rawPlatform
          : 'web_mobile') as CrashReportPlatform,
        source: (['js_error', 'promise_rejection', 'android_native', 'manual'].includes(rawSource)
          ? rawSource
          : 'js_error') as CrashReportSource,
        status: (rawStatus === 'resolved' ? 'resolved' : 'open') as CrashReportStatus,
        createdAt: (x.createdAt as CrashReportRecord['createdAt']) ?? null,
        updatedAt: (x.updatedAt as CrashReportRecord['updatedAt']) ?? null,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, colPath);
  }
}

export async function markCrashReportResolvedAsAdmin(params: {
  callerProfile: MasterUserProfile | null;
  reportId: string;
  resolved: boolean;
}): Promise<void> {
  assertAdmin(params.callerProfile);
  if (!masterDb) throw new Error('Master Firestore unavailable.');
  const docPath = `crash_reports/${params.reportId}`;
  try {
    await updateDoc(doc(masterDb, 'crash_reports', params.reportId), {
      status: params.resolved ? 'resolved' : 'open',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, docPath);
  }
}

export async function deleteCrashReportAsAdmin(params: {
  callerProfile: MasterUserProfile | null;
  reportId: string;
}): Promise<void> {
  assertAdmin(params.callerProfile);
  if (!masterDb) throw new Error('Master Firestore unavailable.');
  const docPath = `crash_reports/${params.reportId}`;
  try {
    await deleteDoc(doc(masterDb, 'crash_reports', params.reportId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, docPath);
  }
}

