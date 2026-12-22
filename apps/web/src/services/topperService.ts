import {
  masterDb,
  masterAuth,
  ensureMasterFirebaseReady,
  OperationType,
  handleFirestoreError,
  syncTopperShowcaseEntry,
  type MasterUserProfile,
} from './masterFirebase';
import { getActiveStudentVaultDb } from './studentVaultService';

export interface RoadToTopperProgress {
  accuracyPct: number;
  targetAccuracyPct: number;
  accuracyDone: boolean;
  streakDays: number;
  targetStreakDays: number;
  streakDone: boolean;
  testsCompleted: number;
  targetTests: number;
  testsDone: boolean;
  overallPct: number;
  qualified: boolean;
}

export interface TopperShowcaseEntry {
  uid: string;
  name: string;
  district: string;
  state: string;
  avgScore: number;
  streakDays: number;
  badgeUnlocked: boolean;
  notesCount: number;
}

export interface TopperStrategyNote {
  id: string;
  authorUid: string;
  authorName: string;
  authorDistrict: string;
  subjectId: string;
  title: string;
  body: string;
  tags: string[];
  createdAtIso: string;
  source: 'personal_firebase' | 'local_fallback';
}

export interface MentorDistrictStudent {
  uid: string;
  name: string;
  district: string;
  state: string;
  role: string;
  avgScore: number;
  streakDays: number;
  completedChapters: number;
  testsCount: number;
  storageMode: string;
  dualProgress?: {
    boardPct: number;
    neetPct: number;
    jeePct: number;
    overallPct: number;
    weakest: Array<{ subject: string; chapter: string; acc: number }>;
    updatedAt: string;
  } | null;
}

const LOCAL_TOPPER_NOTES_KEY = 'bseb_local_topper_public_notes_v1';

export function computeRoadToTopperProgress(metrics: {
  avgScorePct: number;
  streakDays: number;
  testsCompleted: number;
}): RoadToTopperProgress {
  const targetAccuracyPct = 85;
  const targetStreakDays = 7;
  const targetTests = 3;

  const accuracyPct = Math.max(0, Math.min(100, Math.round(metrics.avgScorePct || 0)));
  const streakDays = Math.max(1, Math.round(metrics.streakDays || 1));
  const testsCompleted = Math.max(0, Math.round(metrics.testsCompleted || 0));

  const accuracyDone = accuracyPct >= targetAccuracyPct;
  const streakDone = streakDays >= targetStreakDays;
  const testsDone = testsCompleted >= targetTests;

  const accRatio = Math.min(1, accuracyPct / targetAccuracyPct);
  const streakRatio = Math.min(1, streakDays / targetStreakDays);
  const testRatio = Math.min(1, testsCompleted / targetTests);
  const overallPct = Math.round((accRatio * 0.5 + streakRatio * 0.3 + testRatio * 0.2) * 100);

  return {
    accuracyPct,
    targetAccuracyPct,
    accuracyDone,
    streakDays,
    targetStreakDays,
    streakDone,
    testsCompleted,
    targetTests,
    testsDone,
    overallPct,
    qualified: accuracyDone && streakDone && testsDone,
  };
}

/**
 * Loads the All-India Topper Leaderboard from Master Firestore's zero-PII
 * `topper_showcase` collection (bounded to top 25 toppers to protect quota).
 */
export async function fetchAllIndiaTopperLeaderboard(maxEntries = 25): Promise<TopperShowcaseEntry[]> {
  await ensureMasterFirebaseReady();
  if (!masterDb) return [];
  const colPath = 'topper_showcase';
  try {
    const { collection, getDocs, limit, query, where } = await import('firebase/firestore');
    // SEC-15: also constrain publicNotesConfig == null — the showcase list rule
    // requires this constraint to be query-provable, and it excludes legacy docs
    // that still carry a personal config (owner/admin-readable only).
    const q = query(
      collection(masterDb, colPath),
      where('badgeUnlocked', '==', true),
      where('publicNotesConfig', '==', null),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const x = d.data() as Record<string, unknown>;
        return {
          uid: d.id,
          name: String(x.name || 'AbhyasOS Topper'),
          district: String(x.district || 'Patna'),
          state: String(x.state || 'Bihar'),
          avgScore: Math.max(0, Math.min(100, Number(x.avgScore || 0))),
          streakDays: Math.max(1, Number(x.streakDays || 1)),
          badgeUnlocked: Boolean(x.badgeUnlocked),
          notesCount: Math.max(0, Number(x.notesCount || 0)),
        };
      })
      .sort((a, b) => b.avgScore - a.avgScore || b.streakDays - a.streakDays)
      .slice(0, Math.max(1, Math.min(50, Math.round(maxEntries || 25))));
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.LIST, colPath);
    } catch {
      return [];
    }
  }
}

function loadLocalTopperNotes(): TopperStrategyNote[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(LOCAL_TOPPER_NOTES_KEY) || '[]');
    return Array.isArray(parsed) ? (parsed as TopperStrategyNote[]) : [];
  } catch {
    return [];
  }
}

function saveLocalTopperNotes(notes: TopperStrategyNote[]): void {
  try {
    window.localStorage.setItem(LOCAL_TOPPER_NOTES_KEY, JSON.stringify(notes.slice(0, 30)));
  } catch {
    // ignore quota error
  }
}

/**
 * Publishes a strategy guide directly inside the Topper's OWN personal Firebase
 * `public_notes` collection (zero heavy writes on Master Firebase!) and increments
 * the lightweight `notesCount` metadata on `topper_showcase/{uid}`.
 */
export async function publishTopperStrategyNote(params: {
  profile: MasterUserProfile;
  subjectId: string;
  title: string;
  body: string;
  tags: string[];
}): Promise<TopperStrategyNote> {
  const { profile } = params;
  if (profile.role !== 'topper' && profile.role !== 'admin') {
    throw new Error('Only verified Toppers or Admins can publish strategy notes.');
  }

  const cleanTitle = params.title.trim().slice(0, 120);
  const cleanBody = params.body.trim().slice(0, 4000);
  if (!cleanTitle || !cleanBody) {
    throw new Error('Please enter both a title and strategy content.');
  }
  const cleanTags = params.tags
    .map((t) => t.trim().slice(0, 24))
    .filter(Boolean)
    .slice(0, 5);
  const cleanSubjectId = (params.subjectId || '').trim().slice(0, 32) || 'biology';
  const noteId = `note_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const nowIso = new Date().toISOString();

  const note: TopperStrategyNote = {
    id: noteId,
    authorUid: profile.uid,
    authorName: (profile.name || '').trim().slice(0, 64) || 'Student',
    authorDistrict: (profile.district || '').trim().slice(0, 48) || 'Patna',
    subjectId: cleanSubjectId,
    title: cleanTitle,
    body: cleanBody,
    tags: cleanTags,
    createdAtIso: nowIso,
    source: 'local_fallback',
  };

  await ensureMasterFirebaseReady();
  const db = await getActiveStudentVaultDb();
  if (db && masterAuth?.currentUser?.uid === profile.uid) {
    try {
      const { doc, serverTimestamp, setDoc } = await import('firebase/firestore');
      await setDoc(doc(db, 'public_notes', noteId), {
        authorUid: profile.uid,
        authorName: note.authorName,
        authorDistrict: note.authorDistrict,
        subjectId: note.subjectId,
        title: cleanTitle,
        body: cleanBody,
        tags: cleanTags,
        createdAtIso: nowIso,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      note.source = 'personal_firebase';
      const existingNotes = loadLocalTopperNotes();
      saveLocalTopperNotes([note, ...existingNotes]);
      await syncTopperShowcaseEntry(profile, existingNotes.length + 1);
      return note;
    } catch (err) {
      console.warn('Firestore public_notes write failed, saving locally without incrementing cloud notesCount:', err);
    }
  }

  const localList = [note, ...loadLocalTopperNotes()];
  saveLocalTopperNotes(localList);
  return note;
}

/**
 * Reads published strategy notes for a Topper from Firestore `public_notes`
 * (falling back to local cache when offline).
 */
export async function fetchStrategyNotesFromTopper(
  topper: TopperShowcaseEntry,
): Promise<TopperStrategyNote[]> {
  await ensureMasterFirebaseReady();
  if (masterDb && topper.uid) {
    try {
      const { collection, getDocs, limit, query, where } = await import('firebase/firestore');
      const q = query(
        collection(masterDb, 'public_notes'),
        where('authorUid', '==', topper.uid),
        limit(20),
      );
      const snap = await getDocs(q);
      if (!snap.empty) {
        return snap.docs
          .map((d) => {
            const x = d.data() as Record<string, unknown>;
            return {
              id: d.id,
              authorUid: String(x.authorUid || topper.uid),
              authorName: String(x.authorName || topper.name),
              authorDistrict: String(x.authorDistrict || topper.district),
              subjectId: String(x.subjectId || 'biology'),
              title: String(x.title || ''),
              body: String(x.body || ''),
              tags: Array.isArray(x.tags) ? x.tags.map((t) => String(t)) : [],
              createdAtIso: String(x.createdAtIso || ''),
              source: 'personal_firebase' as const,
            };
          })
          .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
      }
    } catch {
      // Fall back to local cache
    }
  }
  return loadLocalTopperNotes().filter((n) => n.authorUid === topper.uid);
}

export function getMyLocalTopperNotes(): TopperStrategyNote[] {
  return loadLocalTopperNotes();
}

/**
 * Mentor Role Feature: Inspect lightweight progress summaries of students within
 * the mentor's assigned district (or state for admins) using `district_roster`.
 */
export async function fetchMentorDistrictStudents(params: {
  callerProfile: MasterUserProfile;
  districtFilter?: string;
}): Promise<MentorDistrictStudent[]> {
  const { callerProfile, districtFilter } = params;
  if (callerProfile.role !== 'mentor' && callerProfile.role !== 'admin') {
    throw new Error('District student roster is restricted to Mentors and Admins.');
  }
  await ensureMasterFirebaseReady();
  if (!masterDb || !masterAuth?.currentUser) return [];

  const targetDistrict =
    callerProfile.role === 'admin' && districtFilter && districtFilter !== 'all'
      ? districtFilter.trim()
      : callerProfile.district.trim() || 'Patna';

  const colPath = 'district_roster';
  try {
    const { collection, getDocs, limit, orderBy, query, where } = await import('firebase/firestore');
    const q =
      callerProfile.role === 'admin' && (!districtFilter || districtFilter === 'all')
        ? query(collection(masterDb, colPath), orderBy('avgScore', 'desc'), limit(50))
        : query(
            collection(masterDb, colPath),
            where('district', '==', targetDistrict),
            limit(50),
          );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const x = d.data() as Record<string, unknown>;
        return {
          uid: d.id,
          name: String(x.name || 'Student'),
          district: String(x.district || targetDistrict),
          state: String(x.state || 'Bihar'),
          role: String(x.role || 'student'),
          avgScore: Math.max(0, Math.min(100, Number(x.avgScore || 0))),
          streakDays: Math.max(1, Number(x.streakDays || 1)),
          completedChapters: Math.max(0, Number(x.completedChapters || 0)),
          testsCount: Math.max(0, Number(x.testsCount || 0)),
          dualProgress: (() => {
            const dp = x.dualProgress as Record<string, unknown> | null;
            if (!dp || typeof dp !== 'object') return null;
            return {
              boardPct: Math.max(0, Math.min(100, Math.round(Number(dp.boardPct || 0)))),
              neetPct: Math.max(0, Math.min(100, Math.round(Number(dp.neetPct || 0)))),
              jeePct: Math.max(0, Math.min(100, Math.round(Number(dp.jeePct || 0)))),
              overallPct: Math.max(0, Math.min(100, Math.round(Number(dp.overallPct || dp.boardPct || 0)))),
              weakest: Array.isArray(dp.weakest)
                ? (dp.weakest as Array<Record<string, unknown>>).slice(0, 3).map((w) => ({
                    subject: String(w.subject || ''),
                    chapter: String(w.chapter || ''),
                    acc: Math.max(0, Math.min(100, Math.round(Number(w.acc || 0)))),
                  }))
                : [],
              updatedAt: String(dp.updatedAt || ''),
            };
          })(),
          storageMode: String(x.storageMode || 'local_fallback'),
        };
      })
      .sort((a, b) => b.avgScore - a.avgScore || b.streakDays - a.streakDays);
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.LIST, colPath);
    } catch {
      return [];
    }
  }
}
