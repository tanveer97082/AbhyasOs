// Progress storage mirrors extracted verbatim from src/main.ts (main.ts
// module split 1.1b, docs/MAIN-TS-MODULE-SPLIT-PLAN.md): attempts/exam
// dates, live-events archive, seen history/notices, downloaded ebooks,
// saved questions, bookmarks and completed chapters. Side-effect free
// (localStorage keys unchanged); the two saves that used to call
// queueFirebaseVaultSync() directly take an optional onSaved callback
// and main.ts keeps same-name wrappers passing it, so call sites and
// vault-sync behaviour are unchanged. Stateful helpers that read/write
// `state` (seen-item recording, anti-repetition sort, chapter toggles)
// stay in main.ts.
import type {
  ChapterBookmark,
  LiveSystemEventArchiveItem,
  SavedQuestionBookmark,
  TestHistoryEntry,
} from '@shared/types/appTypes';
import type {
  AttemptRecord,
  ExamDateKey,
  WeakChapterGroup,
} from '@shared/utils/examPackUiShared';
import { hashStr } from '@shared/utils/bsebBlueprint';

// ---- Tiny sync storage mirrors (logic-identical copies of the storage
// helpers in packages/shared/utils/examPackUiShared.ts: ATTEMPT_HISTORY_KEY /
// EXAM_DATES_KEY section, getWeakestChapterGroups and mergeAttempts).
// These run on synchronous boot paths (vault push payload, dashboard
// counters, dual-progress summary), so they cannot live in the lazily
// imported exam-pack UI chunk.
export const ATTEMPT_HISTORY_KEY = 'abhyasos_attempt_history_v1';

export function loadAttempts(): AttemptRecord[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(ATTEMPT_HISTORY_KEY) || '[]') as unknown;
    return Array.isArray(parsed) ? (parsed as AttemptRecord[]) : [];
  } catch {
    return [];
  }
}

export function recordAttempts(items: AttemptRecord[]): void {
  if (!items || items.length === 0) return;
  try {
    const all = [...loadAttempts(), ...items].slice(-800);
    localStorage.setItem(ATTEMPT_HISTORY_KEY, JSON.stringify(all));
  } catch {
    /* storage unavailable */
  }
}

export function getWeakestChapterGroups(attempts: AttemptRecord[], scope: 'all' | 'NEET' | 'JEE' | 'board'): WeakChapterGroup[] {
  const filtered = (scope === 'all' ? attempts : attempts.filter((a) => a.scope === scope)).filter((a) => a.attempted);
  const map = new Map<string, WeakChapterGroup & { chapterTitle: string }>();
  for (const a of filtered) {
    const key = `${a.subjectId || a.subject}|${a.chapterId ?? a.chapterTitle}`;
    const g = map.get(key) || {
      subject: a.subject,
      subjectId: a.subjectId,
      chapterId: a.chapterId,
      label: a.chapterTitle,
      chapterTitle: a.chapterTitle,
      total: 0,
      correct: 0,
      acc: 0,
    };
    g.total += 1;
    if (a.correct) g.correct += 1;
    map.set(key, g);
  }
  return [...map.values()]
    .map((g) => ({ ...g, acc: g.total > 0 ? Math.round((g.correct / g.total) * 100) : 0 }))
    .sort((x, y) => x.acc - y.acc || y.total - x.total);
}

export function mergeAttempts(remote: AttemptRecord[]): number {
  if (!Array.isArray(remote) || remote.length === 0) return 0;
  const existing = loadAttempts();
  const byId = new Map(existing.map((a) => [a.id, a]));
  let added = 0;
  for (const item of remote) {
    if (!item || typeof item !== 'object' || !item.id || byId.has(item.id)) continue;
    byId.set(item.id, item);
    added += 1;
  }
  if (added > 0) {
    const merged = [...byId.values()].sort((a, b) => (a.ts || 0) - (b.ts || 0)).slice(-800);
    try {
      localStorage.setItem(ATTEMPT_HISTORY_KEY, JSON.stringify(merged));
    } catch {
      /* storage unavailable */
    }
  }
  return added;
}

export const EXAM_DATES_KEY = 'abhyasos_exam_dates_v1';

export function loadExamDates(): Record<ExamDateKey, string> {
  try {
    const parsed = JSON.parse(localStorage.getItem(EXAM_DATES_KEY) || '{}') as Record<string, unknown>;
    return {
      board: typeof parsed.board === 'string' ? parsed.board : '',
      neet: typeof parsed.neet === 'string' ? parsed.neet : '',
      jee: typeof parsed.jee === 'string' ? parsed.jee : '',
    };
  } catch {
    return { board: '', neet: '', jee: '' };
  }
}
export const LIVE_SYSTEM_EVENTS_LOG_KEY = 'abhyas_live_system_events_v1';

export function isLiveHistoryEntry(h: TestHistoryEntry): boolean {
  return Boolean(
    h.isLiveTest ||
      h.modeTag === 'mega' ||
      (h.eventId && h.eventId.trim().length > 0) ||
      /\blive\b/i.test(h.title || '') ||
      /\blive\b/i.test(h.modeLabel || ''),
  );
}

export function loadSystemLiveEventsArchive(): LiveSystemEventArchiveItem[] {
  try {
    const raw = localStorage.getItem(LIVE_SYSTEM_EVENTS_LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 30) : [];
  } catch {
    return [];
  }
}

export function recordSystemLiveEventArchive(item: {
  eventId: string;
  title: string;
  subjectId: string;
  pattern?: string;
  durationMinutes?: number;
  chaptersCsv?: string;
  startedAtIso?: string;
  endsAtIso?: string;
}): void {
  const id = String(item.eventId || '').trim();
  if (!id) return;
  try {
    const nowIso = new Date().toISOString();
    const list = loadSystemLiveEventsArchive();
    const existingIdx = list.findIndex((x) => x.eventId === id);
    const nextEntry: LiveSystemEventArchiveItem = {
      eventId: id,
      title: String(item.title || 'Live Test').trim() || 'Live Test',
      subjectId: String(item.subjectId || 'biology').trim() || 'biology',
      pattern: String(item.pattern || '70m'),
      durationMinutes: Number(item.durationMinutes || 60),
      chaptersCsv: item.chaptersCsv || '',
      startedAtIso: item.startedAtIso || (existingIdx >= 0 ? list[existingIdx].startedAtIso : nowIso),
      endsAtIso: item.endsAtIso || (existingIdx >= 0 ? list[existingIdx].endsAtIso : ''),
      lastSeenAtIso: nowIso,
    };
    if (existingIdx >= 0) {
      list.splice(existingIdx, 1);
    }
    list.unshift(nextEntry);
    localStorage.setItem(LIVE_SYSTEM_EVENTS_LOG_KEY, JSON.stringify(list.slice(0, 30)));
  } catch {
    // ignore storage quota issues
  }
}
export const BOOKMARKS_KEY = 'bseb_notes_studio_bookmarks_v1';
export const COMPLETED_CHAPTERS_KEY = 'bseb_notes_studio_completed_chapters_v1';
export const ACTIVE_DATES_KEY = 'bseb_active_study_dates_v1';
export const SEEN_NOTICES_KEY = 'bseb_seen_notices_v1';
export const DL_EBOOKS_KEY = 'bseb_downloaded_ebooks_v1';
export const SEEN_HISTORY_KEY = 'bseb_seen_history_v1';
// ==================== SMART ANTI-REPETITION HISTORY ENGINE ====================
export type SeenHistoryMap = Record<string, number>;

export function loadSeenHistory(): SeenHistoryMap {
  try {
    const raw = localStorage.getItem(SEEN_HISTORY_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as SeenHistoryMap) : {};
  } catch {
    return {};
  }
}

export function saveSeenHistory(map: SeenHistoryMap): void {
  try {
    const entries = Object.entries(map);
    const trimmed =
      entries.length > 1800
        ? Object.fromEntries(entries.sort((a, b) => b[1] - a[1]).slice(0, 1500))
        : map;
    localStorage.setItem(SEEN_HISTORY_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore storage errors
  }
}
export function getTodayIsoLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function loadActiveStudyDates(): string[] {
  try {
    const raw = localStorage.getItem(ACTIVE_DATES_KEY);
    const arr = raw ? (JSON.parse(raw) as unknown) : [];
    const list = Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string') : [];
    const today = getTodayIsoLocal();
    if (!list.includes(today)) list.push(today);
    return list.slice(-45);
  } catch {
    return [getTodayIsoLocal()];
  }
}
export function loadSeenNoticeIds(): string[] {
  try {
    const raw = localStorage.getItem(SEEN_NOTICES_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveSeenNoticeIds(ids: string[]): void {
  try {
    localStorage.setItem(SEEN_NOTICES_KEY, JSON.stringify(ids.slice(-120)));
  } catch {
    // ignore
  }
}

export function loadDownloadedEbooks(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(DL_EBOOKS_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : {};
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export function saveDownloadedEbooks(map: Record<string, boolean>): void {
  try {
    localStorage.setItem(DL_EBOOKS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}
export const SAVED_QUESTIONS_KEY = 'bseb_saved_questions_v1';

export function loadSavedQuestions(): SavedQuestionBookmark[] {
  try {
    const bridge = (
      window as unknown as { AndroidBridge?: { getSavedQuestionsJson?: () => string } }
    ).AndroidBridge;
    const nativeRaw = bridge?.getSavedQuestionsJson?.();
    if (nativeRaw && nativeRaw.trim().startsWith('[')) {
      const parsed = JSON.parse(nativeRaw);
      if (Array.isArray(parsed)) {
        try {
          localStorage.setItem(SAVED_QUESTIONS_KEY, JSON.stringify(parsed.slice(0, 200)));
        } catch {
          // ignore localStorage mirror errors
        }
        return parsed as SavedQuestionBookmark[];
      }
    }
    const raw = localStorage.getItem(SAVED_QUESTIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedQuestionBookmark[]) : [];
  } catch {
    return [];
  }
}

export function saveSavedQuestions(list: SavedQuestionBookmark[]): void {
  const payload = JSON.stringify(list.slice(0, 200));
  try {
    localStorage.setItem(SAVED_QUESTIONS_KEY, payload);
  } catch {
    // ignore storage errors
  }
  try {
    const bridge = (
      window as unknown as { AndroidBridge?: { saveSavedQuestionsJson?: (_json: string) => void } }
    ).AndroidBridge;
    bridge?.saveSavedQuestionsJson?.(payload);
  } catch {
    // ignore bridge errors on web preview
  }
}

export function questionBookmarkKey(subjectId: string, kind: 'mcq' | 'short' | 'long', questionText: string): string {
  return `${subjectId}_${kind}_${hashStr((questionText || '').trim().slice(0, 90))}`;
}

export function loadBookmarks(): ChapterBookmark[] {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    return raw ? (JSON.parse(raw) as ChapterBookmark[]) : [];
  } catch {
    return [];
  }
}

export function saveBookmarks(list: ChapterBookmark[], onSaved?: () => void): void {
  try {
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
  onSaved?.();
}

export function chapterCompletionKey(subjectId: string, chapterId: number): string {
  return `${subjectId}:${chapterId}`;
}

export function loadCompletedChapters(): Record<string, number> {
  const result: Record<string, number> = {};
  const absorb = (raw: string | null | undefined) => {
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        parsed.forEach((k) => {
          if (typeof k === 'string' && k.includes(':')) result[k] = Date.now();
        });
      } else if (parsed && typeof parsed === 'object') {
        Object.entries(parsed as Record<string, unknown>).forEach(([k, v]) => {
          if (k.includes(':') && v) {
            result[k] = typeof v === 'number' ? v : Date.now();
          }
        });
      }
    } catch {
      // ignore malformed JSON
    }
  };
  try {
    absorb(localStorage.getItem(COMPLETED_CHAPTERS_KEY));
  } catch {
    // ignore storage errors
  }
  try {
    const bridge = (
      window as unknown as { AndroidBridge?: { getCompletedChaptersJson?: () => string } }
    ).AndroidBridge;
    if (bridge?.getCompletedChaptersJson) {
      absorb(bridge.getCompletedChaptersJson());
      if (Object.keys(result).length > 0) {
        try {
          localStorage.setItem(COMPLETED_CHAPTERS_KEY, JSON.stringify(result));
        } catch {
          // ignore storage errors
        }
      }
    }
  } catch {
    // ignore bridge errors on web
  }
  return result;
}

export function saveCompletedChapters(map: Record<string, number>, onSaved?: () => void): void {
  const serialized = JSON.stringify(map);
  try {
    localStorage.setItem(COMPLETED_CHAPTERS_KEY, serialized);
  } catch {
    // ignore storage errors
  }
  try {
    const bridge = (
      window as unknown as { AndroidBridge?: { saveCompletedChaptersJson?: (_json: string) => void } }
    ).AndroidBridge;
    bridge?.saveCompletedChaptersJson?.(serialized);
  } catch {
    // ignore bridge errors on web
  }
  onSaved?.();
}
