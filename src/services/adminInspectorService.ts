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
  doc as masterDoc,
  getDoc as masterGetDoc,
} from 'firebase/firestore';
import {
  initResilientFirestore,
  masterDb,
  masterAuth,
  OperationType,
  handleFirestoreError,
  isMasterAdminEmail,
  isValidPersonalConfig,
  verifyMasterAdminAuth,
  loadRawPersonalVaultConfigFromMaster,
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

let activeInspectorApp: FirebaseApp | null = null;

async function assertVerifiedAdmin(caller: MasterUserProfile | null): Promise<{ uid: string; email: string; idToken: string }> {
  return verifyMasterAdminAuth(caller);
}

function mapDocToMasterProfile(d: QueryDocumentSnapshot<DocumentData>): MasterUserProfile {
  const x = d.data() as Record<string, unknown>;
  const rawStats = (x.topperStats || {}) as Record<string, unknown>;
  const hasVaultCfg = isValidPersonalConfig(x.personalFirebaseConfig);
  return {
    uid: d.id,
    email: String(x.email || ''),
    name: String(x.name || 'Student'),
    district: String(x.district || 'Patna'),
    state: String(x.state || 'Bihar'),
    role: (['admin', 'mentor', 'topper', 'student', 'tester', 'tutor'].includes(String(x.role))
      ? String(x.role)
      : 'student') as UserRole,
    // Redact raw BYOB Firebase keys from admin list state; keep only non-secret projectId indicator.
    personalFirebaseConfig: null,
    vaultProjectId: hasVaultCfg ? String((x.personalFirebaseConfig as { projectId?: string }).projectId || '') : null,
    storageMode:
      x.storageMode === 'personal_firebase' && hasVaultCfg
        ? 'personal_firebase'
        : 'local_fallback',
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
function buildAnonymizedVaultResult(params: {
  student: MasterUserProfile;
  source: 'personal_firebase' | 'local_fallback';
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
  await closeActiveStudentVaultInspector();

  const { student } = params;
  const nowIso = new Date().toISOString();

  // Fetch live consent + optional district roster aggregate counts without retaining raw credentials in UI state.
  const [liveUser, masterPrivacySnap, rosterSnap] = await Promise.all([
    loadRawPersonalVaultConfigFromMaster(student.uid),
    masterDb ? masterGetDoc(masterDoc(masterDb, 'users', student.uid, 'vault_state', 'privacy')).catch(() => null) : Promise.resolve(null),
    masterDb ? masterGetDoc(masterDoc(masterDb, 'district_roster', student.uid)).catch(() => null) : Promise.resolve(null),
  ]);

  const rosterData = rosterSnap?.exists() ? (rosterSnap.data() as Record<string, unknown>) : null;
  const masterPrivacyData = masterPrivacySnap?.exists() ? (masterPrivacySnap.data() as Record<string, unknown>) : null;
  const consentOnMaster =
    liveUser.diagnosticConsent === true || masterPrivacyData?.diagnosticConsent === true;

  if (liveUser.storageMode !== 'personal_firebase' || !isValidPersonalConfig(liveUser.config)) {
    if (!consentOnMaster) {
      return {
        data: buildAnonymizedVaultResult({
          student,
          source: 'local_fallback',
          streakDays: Number(rosterData?.streakDays ?? student.topperStats.streakDays ?? 1),
          avgScorePct: Number(rosterData?.avgScore ?? student.topperStats.avgScore ?? 0),
          completedChaptersCount: Number(rosterData?.completedChapters ?? 0),
          testsCompletedCount: Number(rosterData?.testsCount ?? 0),
          bookmarksCount: 0,
          nowIso,
          notice:
            'Privacy mode active: Student has not enabled diagnostic support sharing (Encrypted Local Vault). Showing anonymized aggregate metrics only.',
        }),
        cleanup: async () => {},
      };
    }

    return {
      data: {
        student: { ...student, personalFirebaseConfig: null },
        source: 'local_fallback',
        consentGranted: true,
        anonymized: false,
        anonymizedLabel: `STU-${student.uid.replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase() || 'USER'}`,
        projectId: null,
        streakDays: Number(rosterData?.streakDays ?? student.topperStats.streakDays ?? 1),
        avgScorePct: Number(rosterData?.avgScore ?? student.topperStats.avgScore ?? 0),
        completedChaptersCount: Number(rosterData?.completedChapters ?? 0),
        testsCompletedCount: Number(rosterData?.testsCount ?? 0),
        bookmarksCount: 0,
        completedChapterKeys: [],
        testHistory: [],
        focusLogs: [],
        inspectedAtIso: nowIso,
        notice:
          'Student consented to support diagnostics, and is currently using Encrypted Local Vault mode (no personal Firebase project linked yet).',
      },
      cleanup: async () => {},
    };
  }

  // Never mount BYOB diagnostic collections when Master consent is false.
  if (!consentOnMaster) {
    return {
      data: buildAnonymizedVaultResult({
        student,
        source: 'personal_firebase',
        streakDays: Number(rosterData?.streakDays ?? student.topperStats.streakDays ?? 1),
        avgScorePct: Number(rosterData?.avgScore ?? student.topperStats.avgScore ?? 0),
        completedChaptersCount: Number(rosterData?.completedChapters ?? 0),
        testsCompletedCount: Number(rosterData?.testsCount ?? 0),
        bookmarksCount: 0,
        nowIso,
      }),
      cleanup: async () => {},
    };
  }

  const byobConfig = liveUser.config;
  const appName = `adminInspector_${student.uid.slice(0, 10)}_${Date.now()}`;
  const tempApp = initializeApp(byobConfig, appName);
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

    // Double-check BYOB-level privacy doc if present before reading granular collections.
    const byobPrivacySnap = await getDoc(doc(tempDb, 'vault_state', 'privacy')).catch(() => null);
    if (byobPrivacySnap?.exists() && (byobPrivacySnap.data() as Record<string, unknown>).diagnosticConsent === false) {
      await cleanup();
      return {
        data: buildAnonymizedVaultResult({
          student,
          source: 'personal_firebase',
          streakDays: Number(rosterData?.streakDays ?? student.topperStats.streakDays ?? 1),
          avgScorePct: Number(rosterData?.avgScore ?? student.topperStats.avgScore ?? 0),
          completedChaptersCount: Number(rosterData?.completedChapters ?? 0),
          testsCompletedCount: Number(rosterData?.testsCount ?? 0),
          bookmarksCount: 0,
          nowIso,
        }),
        cleanup: async () => {},
      };
    }

    const [summarySnap, historySnap, chaptersSnap, focusSnap, bookmarksSnap] = await Promise.all([
      getDoc(doc(tempDb, 'vault_state', 'summary')).catch(() => null),
      getDocs(query(collection(tempDb, 'test_history'), orderBy('timestampIso', 'desc'), limit(30))).catch(() => null),
      getDocs(query(collection(tempDb, 'chapter_progress'), limit(150))).catch(() => null),
      getDocs(query(collection(tempDb, 'focus_logs'), orderBy('updatedAt', 'desc'), limit(30))).catch(() => null),
      getDocs(query(collection(tempDb, 'bookmarks'), limit(50))).catch(() => null),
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
        student: { ...student, personalFirebaseConfig: null },
        source: 'personal_firebase',
        consentGranted: true,
        anonymized: false,
        anonymizedLabel: `STU-${student.uid.replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase() || 'USER'}`,
        projectId: byobConfig.projectId,
        streakDays: Math.max(1, Number(summary?.streakDays ?? student.topperStats.streakDays ?? 1)),
        avgScorePct: Math.max(0, Math.min(100, computedAvg)),
        completedChaptersCount: completedChapterKeys.length,
        testsCompletedCount: Math.max(testHistory.length, Number(summary?.testsCompleted ?? 0)),
        bookmarksCount: bookmarksSnap?.size ?? 0,
        completedChapterKeys,
        testHistory,
        focusLogs,
        inspectedAtIso: nowIso,
        notice: anyReadOk
          ? undefined
          : 'Connected to student project, but personal vault rules require Admin sign-in with an authorized owner admin email or student has not synced diagnostic consent yet.',
      },
      cleanup,
    };
  } catch (err) {
    await cleanup();
    return {
      data: buildAnonymizedVaultResult({
        student,
        source: 'personal_firebase',
        streakDays: Number(rosterData?.streakDays ?? student.topperStats.streakDays ?? 1),
        avgScorePct: Number(rosterData?.avgScore ?? student.topperStats.avgScore ?? 0),
        completedChaptersCount: Number(rosterData?.completedChapters ?? 0),
        testsCompletedCount: Number(rosterData?.testsCount ?? 0),
        bookmarksCount: 0,
        nowIso,
        notice: `Could not read student personal Firestore (${err instanceof Error ? err.message : String(err)}). Showing anonymized milestone summary.`,
      }),
      cleanup: async () => {},
    };
  }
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

