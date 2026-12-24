import type {
  ActiveLanguageSubject,
  AnalyticsState,
  ChapterBookmark,
  CustomSnapFlashcard,
  DailyTargetPlan,
  LiveSystemEventArchiveItem,
  PrintState,
  SavedQuestionBookmark,
  StoredSettings,
} from '@shared/types/appTypes';
import type { AttemptRecord, ExamDateKey, WeakChapterGroup } from '@shared/utils/examPackUiShared';
import {
  ALL_SUBJECT_IDS,
  DEFAULT_ENABLED_SUBJECTS,
  classSubjectSuffix,
  isUrduSubjectId,
  normalizeClassLevel,
  subjectClassLevelOf,
} from '@shared/utils/subjectScopeShared';
import { baseSubjectIdOf, hashStr } from '@shared/utils/bsebBlueprint';
import {
  normalizeProfileBoard,
  normalizeProfileGoalCategory,
  normalizeProfileStream,
} from '@shared/utils/profileBuilderShared';
import { normalizeThemeMode } from '@shared/utils/themeRegistry';

export const ATTEMPT_HISTORY_KEY = 'abhyasos_attempt_history_v1';
export const EXAM_DATES_KEY = 'abhyasos_exam_dates_v1';
export const LIVE_SYSTEM_EVENTS_LOG_KEY = 'abhyas_live_system_events_v1';
export const ANALYTICS_KEY = 'bseb_notes_studio_analytics_v2';
export const PREFS_KEY = 'bseb_notes_studio_settings_v1';
export const EYE_SHIELD_KEY = 'abhyas_eye_shield';
export const BOOKMARKS_KEY = 'bseb_notes_studio_bookmarks_v1';
export const COMPLETED_CHAPTERS_KEY = 'bseb_notes_studio_completed_chapters_v1';
export const ACTIVE_DATES_KEY = 'bseb_active_study_dates_v1';
export const SEEN_NOTICES_KEY = 'bseb_seen_notices_v1';
export const DL_EBOOKS_KEY = 'bseb_downloaded_ebooks_v1';
export const SEEN_HISTORY_KEY = 'bseb_seen_history_v1';
export const SAVED_QUESTIONS_KEY = 'bseb_saved_questions_v1';
export const CUSTOM_FLASHCARDS_KEY = 'bseb_custom_flashcards_v1';
export const PRINT_PREFS_KEY = 'bseb_notes_studio_print_v1';
export const DAILY_TARGET_PLAN_KEY = 'bseb_daily_target_plan_v1';
export const ENCRYPTED_VAULT_PREFIX = 'bseb_encrypted_local_vault_v1_';

export type SeenHistoryMap = Record<string, number>;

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

export function getWeakestChapterGroups(
  attempts: AttemptRecord[],
  scope: 'all' | 'NEET' | 'JEE' | 'board',
): WeakChapterGroup[] {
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

export function persistActiveStudyDates(dates: string[]): void {
  try {
    localStorage.setItem(ACTIVE_DATES_KEY, JSON.stringify(dates));
  } catch {
    // ignore storage errors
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

export function questionBookmarkKey(
  subjectId: string,
  kind: 'mcq' | 'short' | 'long',
  questionText: string,
): string {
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

export function persistBookmarksToStorage(list: ChapterBookmark[]): void {
  try {
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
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

export function persistCompletedChaptersToStorage(map: Record<string, number>): void {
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
}

export function containsUrduScript(text: string): boolean {
  return /[\u0600-\u06FF]/.test(String(text || ''));
}

export function loadCustomSnapFlashcards(): CustomSnapFlashcard[] {
  try {
    const bridge = (window as unknown as { AndroidBridge?: { getCustomFlashcardsJson?: () => string } })
      .AndroidBridge;
    const raw =
      (bridge && typeof bridge.getCustomFlashcardsJson === 'function' ? bridge.getCustomFlashcardsJson() : '') ||
      localStorage.getItem(CUSTOM_FLASHCARDS_KEY) ||
      '[]';
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x) => x && typeof x.front === 'string' && typeof x.back === 'string')
      .map((x) => ({
        id: String(x.id || `snap_${Date.now()}`),
        subjectId: String(x.subjectId || 'biology'),
        chapterId: Number(x.chapterId || 1),
        front: String(x.front).trim(),
        back: String(x.back).trim(),
        isUrdu: Boolean(x.isUrdu || containsUrduScript(`${x.front} ${x.back}`)),
        createdAt: Number(x.createdAt || Date.now()),
      }));
  } catch {
    return [];
  }
}

export function saveCustomSnapFlashcards(cards: CustomSnapFlashcard[]): void {
  try {
    const json = JSON.stringify(cards);
    localStorage.setItem(CUSTOM_FLASHCARDS_KEY, json);
    const bridge = (window as unknown as { AndroidBridge?: { saveCustomFlashcardsJson?: (_j: string) => void } })
      .AndroidBridge;
    if (bridge && typeof bridge.saveCustomFlashcardsJson === 'function') {
      bridge.saveCustomFlashcardsJson(json);
    }
  } catch {
    // ignore storage errors
  }
}

export function sanitizeEnabledSubjects(
  raw: unknown,
  fallbackLang: ActiveLanguageSubject = 'hindi',
  classLevel: string = '12',
  board11: string = 'CBSE',
): string[] {
  const sfx = classSubjectSuffix(classLevel, board11);
  const defaults = ['physics', 'chemistry', 'mathematics', 'biology', 'english', fallbackLang].map(
    (id) => `${id}${sfx}`,
  );
  if (!Array.isArray(raw)) {
    return defaults;
  }
  const clean = Array.from(
    new Set(
      raw
        .map((x) => String(x || ''))
        .filter((id) => (ALL_SUBJECT_IDS as readonly string[]).includes(id))
        .filter((id) => subjectClassLevelOf(id) === normalizeClassLevel(classLevel)),
    ),
  );
  return clean.length > 0 ? clean : defaults;
}

export function loadSettings(): StoredSettings {
  const defaults: StoredSettings = {
    themeMode: 'abhyas-dark',
    accentColor: '',
    uiScale: 1,
    classLevel: '12',
    board11: 'CBSE',
    board12: 'BSEB',
    goalCategory: 'board',
    board: 'BSEB',
    stream: 'pcmb',
    targetTrackId: 'bseb_science',
    enabledSubjects: [...DEFAULT_ENABLED_SUBJECTS],
    defaultSubjectId: 'physics',
    defaultPrintPreset: 'exam',
    studyMedium: 'hi',
    activeLanguageSubject: 'hindi',
    subjectiveEvaluator: 'rubric',
    ttsSpeechRate: 1.0,
    useHandwrittenFont: false,
    pyqFilterMode: 'all',
    studentName: '',
    studentAvatar: 'scholar',
    dailyTargetGoal: 25,
    targetBoardScore: 90,
  };
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<StoredSettings>;
    const lang: ActiveLanguageSubject = isUrduSubjectId(parsed.activeLanguageSubject || '') ? 'urdu' : 'hindi';
    const mode = normalizeThemeMode(parsed.themeMode);
    const scaleNum = Number(parsed.uiScale);
    const uiScale = [0.9, 1, 1.12, 1.25].includes(scaleNum) ? scaleNum : 1;
    const accent =
      typeof parsed.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.accentColor)
        ? parsed.accentColor
        : '';
    const evalMode: 'rubric' = 'rubric';
    const rawRate = Number(parsed.ttsSpeechRate);
    const ttsRate = [0.85, 1.0, 1.25, 1.5].includes(rawRate) ? rawRate : 1.0;
    const savedName =
      typeof parsed.studentName === 'string' ? parsed.studentName.trim().slice(0, 48) : defaults.studentName;
    const savedAvatar =
      typeof parsed.studentAvatar === 'string' && parsed.studentAvatar.trim()
        ? parsed.studentAvatar.trim().slice(0, 24)
        : 'scholar';
    const rawGoal = Number(parsed.dailyTargetGoal);
    const dailyTargetGoal = Number.isFinite(rawGoal) && rawGoal >= 10 && rawGoal <= 100 ? Math.round(rawGoal) : 25;
    const rawTargetScore = Number(parsed.targetBoardScore);
    const targetBoardScore = [75, 85, 90, 95].includes(rawTargetScore) ? rawTargetScore : 90;
    const resolvedBoard11 =
      parsed.board11 === 'BSEB' ||
      (Array.isArray(parsed.enabledSubjects) && parsed.enabledSubjects.some((x) => String(x).endsWith('bseb11')))
        ? 'BSEB'
        : 'CBSE';
    const resolvedBoard12 =
      parsed.board12 === 'CBSE' ||
      (Array.isArray(parsed.enabledSubjects) && parsed.enabledSubjects.some((x) => String(x).endsWith('cb12')))
        ? 'CBSE'
        : 'BSEB';
    const resolvedClass = normalizeClassLevel(parsed.classLevel);
    const sfx = classSubjectSuffix(resolvedClass, resolvedBoard11);
    return {
      ...defaults,
      ...parsed,
      themeMode: mode,
      accentColor: accent,
      uiScale,
      classLevel: resolvedClass,
      board11: resolvedBoard11,
      board12: resolvedBoard12,
      goalCategory: normalizeProfileGoalCategory(parsed.goalCategory),
      board: normalizeProfileBoard(parsed.board || 'BSEB'),
      stream: normalizeProfileStream(parsed.stream),
      targetTrackId:
        typeof parsed.targetTrackId === 'string' && parsed.targetTrackId.trim()
          ? parsed.targetTrackId.trim()
          : defaults.targetTrackId,
      activeLanguageSubject: lang,
      subjectiveEvaluator: evalMode,
      ttsSpeechRate: ttsRate,
      studentName: savedName,
      studentAvatar: savedAvatar,
      dailyTargetGoal,
      targetBoardScore,
      enabledSubjects: Array.from(
        new Set(
          sanitizeEnabledSubjects(parsed.enabledSubjects, lang, resolvedClass, resolvedBoard11).map(
            (id) => `${baseSubjectIdOf(id)}${sfx}`,
          ),
        ),
      ),
    };
  } catch {
    return defaults;
  }
}

export function saveSettings(s: StoredSettings): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(s));
  } catch {
    // ignore storage errors
  }
}

export function isEyeShieldOn(): boolean {
  try {
    return localStorage.getItem(EYE_SHIELD_KEY) === '1';
  } catch {
    return false;
  }
}

export function applyEyeShield(on: boolean): void {
  document.documentElement.classList.toggle('eye-shield-active', on);
  try {
    localStorage.setItem(EYE_SHIELD_KEY, on ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

export function loadDailyTargetPlan(fallbackGoal = 25): DailyTargetPlan {
  const safeQ = ([15, 25, 40, 60].includes(fallbackGoal) ? fallbackGoal : 25) as 15 | 25 | 40 | 60;
  const defaults: DailyTargetPlan = {
    focusSubjectId: 'auto',
    chaptersGoal: 1,
    cardsGoal: 10,
    questionsGoal: safeQ,
    practiceLayer: 3,
    pacePreset: safeQ >= 40 ? 'topper' : safeQ <= 15 ? 'sprint' : 'standard',
  };
  try {
    const raw = localStorage.getItem(DAILY_TARGET_PLAN_KEY);
    if (!raw) return defaults;
    const p = JSON.parse(raw) as Partial<DailyTargetPlan>;
    const ch = ([1, 2, 3].includes(Number(p.chaptersGoal)) ? Number(p.chaptersGoal) : 1) as 1 | 2 | 3;
    const cd = ([10, 20, 30].includes(Number(p.cardsGoal)) ? Number(p.cardsGoal) : 10) as 10 | 20 | 30;
    const qs = ([10, 15, 25, 40, 60].includes(Number(p.questionsGoal))
      ? Number(p.questionsGoal)
      : safeQ) as 10 | 15 | 25 | 40 | 60;
    const ly = ([0, 1, 2, 3, 4].includes(Number(p.practiceLayer)) ? Number(p.practiceLayer) : 3) as 0 | 1 | 2 | 3 | 4;
    const pc = p.pacePreset === 'sprint' || p.pacePreset === 'topper' ? p.pacePreset : 'standard';
    return {
      focusSubjectId: 'auto',
      chaptersGoal: ch,
      cardsGoal: cd,
      questionsGoal: qs,
      practiceLayer: ly,
      pacePreset: pc,
    };
  } catch {
    return defaults;
  }
}

export function saveDailyTargetPlan(plan: DailyTargetPlan): void {
  try {
    localStorage.setItem(DAILY_TARGET_PLAN_KEY, JSON.stringify({ ...plan, focusSubjectId: 'auto' }));
  } catch {
    // ignore storage errors
  }
}

export function loadSavedPrintState(settings: StoredSettings): PrintState {
  const defaults: PrintState = {
    fontSizePx: 11.5,
    lineHeight: 1.4,
    marginMm: 8,
    columnCount: 2,
    orientation: 'portrait',
    inkMode: 'full',
    hideAnswers: false,
    includeTheory: true,
    includeDiagrams: true,
    includeTables: true,
    includeSolvedExamples: true,
    includeVvi: true,
    includeObjectivePyqs: true,
    includeShortPyqs: true,
    includeLongPyqs: true,
    includeExpected2027: true,
    includePageHeader: true,
    useHandwrittenFont: settings.useHandwrittenFont,
    pyqFilterMode: settings.pyqFilterMode,
    realPhysicalScale: false,
  };
  try {
    const raw = localStorage.getItem(PRINT_PREFS_KEY);
    if (!raw) return defaults;
    return { ...defaults, ...JSON.parse(raw) };
  } catch {
    return defaults;
  }
}

export function savePrintState(p: PrintState): void {
  try {
    localStorage.setItem(PRINT_PREFS_KEY, JSON.stringify(p));
  } catch {
    // ignore storage errors
  }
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

export function persistAnalyticsToStorage(analytics: AnalyticsState): void {
  analytics.history.forEach((entry, idx) => {
    if (idx >= 25 && entry.reviewSnapshot) {
      delete entry.reviewSnapshot;
    }
  });
  try {
    localStorage.setItem(ANALYTICS_KEY, JSON.stringify(analytics));
  } catch {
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
}
