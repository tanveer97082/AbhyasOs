import {
  collection,
  doc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  getDocs,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  documentId,
  type QueryConstraint,
  type QueryDocumentSnapshot,
  type DocumentData,
} from 'firebase/firestore';
import {
  doc as masterDoc,
  getDoc as masterGetDoc,
} from 'firebase/firestore';
import {
  masterDb,
  masterAuth,
  OperationType,
  handleFirestoreError,
  isMasterAdminEmail,
  verifyMasterAdminAuth,
  syncTopperShowcaseEntry,
  type MasterUserProfile,
  type UserRole,
  type CompactTestScoreEntry,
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
  source: 'cloud_sync' | 'personal_firebase' | 'local_fallback';
  consentGranted: boolean;
  anonymized: boolean;
  anonymizedLabel: string;
  projectId: string | null;
  streakDays: number;
  avgScorePct: number;
  completedChaptersCount: number;
  testsCompletedCount: number;
  bookmarksCount: number;
  completedChapterKeys: string[];
  testHistory: VaultTestHistoryEntry[];
  focusLogs: VaultFocusLogEntry[];
  inspectedAtIso: string;
  notice?: string;
}

async function assertVerifiedAdmin(caller: MasterUserProfile | null): Promise<{ uid: string; email: string; idToken: string }> {
  return verifyMasterAdminAuth(caller);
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
    medium: typeof x.medium === 'string' ? x.medium : undefined,
    board: typeof x.board === 'string' ? x.board : undefined,
    class: typeof x.class === 'string' ? x.class : undefined,
    examTrack: typeof x.examTrack === 'string' ? x.examTrack : undefined,
    completedChapters: Array.isArray(x.completedChapters) ? (x.completedChapters as string[]) : undefined,
    xp: typeof x.xp === 'number' ? x.xp : undefined,
    streak: typeof x.streak === 'number' ? x.streak : undefined,
    dailyGoal: typeof x.dailyGoal === 'number' ? x.dailyGoal : undefined,
    recentTestScores: Array.isArray(x.recentTestScores) ? (x.recentTestScores as CompactTestScoreEntry[]) : undefined,
    bookmarks: Array.isArray(x.bookmarks) ? (x.bookmarks as string[]) : undefined,
    personalFirebaseConfig: null,
    vaultProjectId: null,
    storageMode: x.storageMode === 'cloud_sync' ? 'cloud_sync' : 'local_fallback',
    diagnosticConsent: x.diagnosticConsent === true,
    diagnosticConsentUpdatedAt:
      typeof x.diagnosticConsentUpdatedAt === 'string' ? x.diagnosticConsentUpdatedAt : null,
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
  await assertVerifiedAdmin(params.callerProfile);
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
    let cursor = params.cursor ?? null;
    let hasMore = false;
    let lastCursor: QueryDocumentSnapshot<DocumentData> | null = cursor;
    const collected: MasterUserProfile[] = [];
    const maxScans = emailTerm && (role || (district && district !== 'all')) ? 5 : 1;

    for (let scan = 0; scan < maxScans; scan++) {
      const scanConstraints = [...constraints];
      if (cursor) scanConstraints.push(startAfter(cursor));
      scanConstraints.push(limit(ADMIN_USERS_PAGE_SIZE + 1));

      const snap = await getDocs(query(collection(masterDb, colPath), ...scanConstraints));
      hasMore = snap.docs.length > ADMIN_USERS_PAGE_SIZE;
      const pageDocs = hasMore ? snap.docs.slice(0, ADMIN_USERS_PAGE_SIZE) : snap.docs;
      lastCursor = pageDocs.length ? pageDocs[pageDocs.length - 1] : cursor;
      cursor = lastCursor;

      let batch = pageDocs.map(mapDocToMasterProfile);
      if (emailTerm) {
        if (role) batch = batch.filter((u) => u.role === role);
        if (district && district !== 'all') {
          batch = batch.filter((u) => u.district.toLowerCase() === district.toLowerCase());
        }
      }
      collected.push(...batch);
      if (!hasMore || collected.length >= ADMIN_USERS_PAGE_SIZE) break;
    }

    return {
      users: collected.slice(0, ADMIN_USERS_PAGE_SIZE),
      lastCursor,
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
  await assertVerifiedAdmin(params.callerProfile);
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
  // No secondary Firebase app is mounted in Edge-Content architecture.
}

/**
 * Live Student Vault Inspector (Zero Master Firestore Reads!):
 * Dynamically mounts a temporary secondary Firebase app from the student's
 * `personalFirebaseConfig`, fetches live test history, completion %, and focus logs
 * directly from the student's personal Firestore, and returns a cleanup handle that
 * calls `deleteApp()` when closing the modal.
 */
function buildAnonymizedVaultResult(params: {
  student: MasterUserProfile;
  source: 'personal_firebase' | 'local_fallback' | 'cloud_sync';
  streakDays: number;
  avgScorePct: number;
  completedChaptersCount: number;
  testsCompletedCount: number;
  bookmarksCount: number;
  nowIso: string;
  notice?: string;
}): InspectedStudentVaultData {
  const cleanTag = params.student.uid.replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase() || 'ANON';
  const anonymizedLabel = `STU-${cleanTag}`;
  return {
    student: {
      ...params.student,
      name: `Anonymized Student (${anonymizedLabel})`,
      email: 'Hidden until student enables diagnostic sharing',
      district: 'Redacted',
      state: 'Redacted',
      personalFirebaseConfig: null,
      vaultProjectId: null,
    },
    source: params.source,
    consentGranted: false,
    anonymized: true,
    anonymizedLabel,
    projectId: null,
    streakDays: Math.max(1, Math.round(params.streakDays || 1)),
    avgScorePct: Math.max(0, Math.min(100, Math.round(params.avgScorePct || 0))),
    completedChaptersCount: Math.max(0, Math.round(params.completedChaptersCount || 0)),
    testsCompletedCount: Math.max(0, Math.round(params.testsCompletedCount || 0)),
    bookmarksCount: Math.max(0, Math.round(params.bookmarksCount || 0)),
    completedChapterKeys: [],
    testHistory: [],
    focusLogs: [],
    inspectedAtIso: params.nowIso,
    notice:
      params.notice ||
      'Privacy mode active: Student has not granted Diagnostic Support Consent in Settings. Showing anonymized aggregate metrics only.',
  };
}

/**
 * Live Student Vault Inspector (Consent-Gated & Token-Verified):
 * 1) Verifies a fresh Admin ID token via verifyMasterAdminAuth().
 * 2) Checks explicit student diagnosticConsent before revealing PII, project IDs,
 *    test history, chapters, or focus logs. Without consent, returns strictly anonymized
 *    aggregate diagnostic metrics.
 */
export async function inspectStudentPersonalVault(params: {
  callerProfile: MasterUserProfile | null;
  student: MasterUserProfile;
}): Promise<{ data: InspectedStudentVaultData; cleanup: () => Promise<void> }> {
  await assertVerifiedAdmin(params.callerProfile);

  const { student } = params;
  const nowIso = new Date().toISOString();

  const [userSnap, rosterSnap] = await Promise.all([
    masterDb ? masterGetDoc(masterDoc(masterDb, 'users', student.uid)).catch(() => null) : Promise.resolve(null),
    masterDb ? masterGetDoc(masterDoc(masterDb, 'district_roster', student.uid)).catch(() => null) : Promise.resolve(null),
  ]);

  const userData = userSnap?.exists() ? (userSnap.data() as Record<string, unknown>) : null;
  const rosterData = rosterSnap?.exists() ? (rosterSnap.data() as Record<string, unknown>) : null;
  const consentOnMaster = userData?.diagnosticConsent === true;

  const completedChapterKeys = Array.isArray(userData?.completedChapters)
    ? (userData.completedChapters as string[])
    : student.completedChapters || [];
  const recentScores = Array.isArray(userData?.recentTestScores)
    ? (userData.recentTestScores as CompactTestScoreEntry[])
    : student.recentTestScores || [];
  const bookmarksArr = Array.isArray(userData?.bookmarks)
    ? (userData.bookmarks as string[])
    : student.bookmarks || [];

  const testHistory: VaultTestHistoryEntry[] = recentScores.map((s) => ({
    id: String(s.id || ''),
    title: `${String(s.subject || 'Subject')} Practice`,
    subjectId: String(s.subject || 'biology'),
    mode: 'practice',
    score: Number(s.score || 0),
    maxMarks: Math.max(1, Number(s.total || 1)),
    percentage: Math.max(0, Math.min(100, Number(s.pct || 0))),
    accuracyPct: Math.max(0, Math.min(100, Number(s.pct || 0))),
    correctCount: 0,
    wrongCount: 0,
    skippedCount: 0,
    durationSec: 0,
    timestampIso: String(s.date || ''),
  }));

  if (!consentOnMaster) {
    return {
      data: buildAnonymizedVaultResult({
        student,
        source: 'cloud_sync',
        streakDays: Number(userData?.streak ?? rosterData?.streakDays ?? student.topperStats.streakDays ?? 1),
        avgScorePct: Number(rosterData?.avgScore ?? student.topperStats.avgScore ?? 0),
        completedChaptersCount: completedChapterKeys.length || Number(rosterData?.completedChapters ?? 0),
        testsCompletedCount: testHistory.length || Number(rosterData?.testsCount ?? 0),
        bookmarksCount: bookmarksArr.length,
        nowIso,
        notice:
          'Privacy mode active: Student has not enabled diagnostic support sharing in Settings. Showing anonymized aggregate metrics only.',
      }),
      cleanup: async () => {},
    };
  }

  return {
    data: {
      student: { ...student, personalFirebaseConfig: null },
      source: 'cloud_sync',
      consentGranted: true,
      anonymized: false,
      anonymizedLabel: `STU-${student.uid.replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase() || 'USER'}`,
      projectId: null,
      streakDays: Number(userData?.streak ?? rosterData?.streakDays ?? student.topperStats.streakDays ?? 1),
      avgScorePct: Number(rosterData?.avgScore ?? student.topperStats.avgScore ?? 0),
      completedChaptersCount: completedChapterKeys.length || Number(rosterData?.completedChapters ?? 0),
      testsCompletedCount: testHistory.length || Number(rosterData?.testsCount ?? 0),
      bookmarksCount: bookmarksArr.length,
      completedChapterKeys,
      testHistory,
      focusLogs: [],
      inspectedAtIso: nowIso,
    },
    cleanup: async () => {},
  };
}

export async function fetchCrashReportsAsAdmin(
  callerProfile: MasterUserProfile | null,
  maxItems = 50
): Promise<CrashReportRecord[]> {
  await assertVerifiedAdmin(callerProfile);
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
  await assertVerifiedAdmin(params.callerProfile);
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
  await assertVerifiedAdmin(params.callerProfile);
  if (!masterDb) throw new Error('Master Firestore unavailable.');
  const docPath = `crash_reports/${params.reportId}`;
  try {
    await deleteDoc(doc(masterDb, 'crash_reports', params.reportId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, docPath);
  }
}

