import type { AttemptRecord, ExamDateKey, WeakChapterGroup } from './shared';

const ATTEMPT_HISTORY_KEY = 'abhyasos_attempt_history_v1';
const EXAM_DATES_KEY = 'abhyasos_exam_dates_v1';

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

export function saveExamDate(key: ExamDateKey, value: string): void {
  try {
    const cur = loadExamDates();
    cur[key] = value || '';
    localStorage.setItem(EXAM_DATES_KEY, JSON.stringify(cur));
  } catch {
    /* storage unavailable */
  }
}

export function daysLeftForDate(dateStr: string): number | null {
  if (!dateStr) return null;
  const t = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(t.getTime())) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.round((t.getTime() - now.getTime()) / 86400000);
}
