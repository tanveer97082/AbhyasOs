// Settings, print-state, eye-shield, daily-target and custom-flashcard
// storage mirrors extracted verbatim from src/main.ts (main.ts module
// split 1.1, docs/MAIN-TS-MODULE-SPLIT-PLAN.md). Side-effect free: only
// localStorage keys (unchanged) and pure helpers; main.ts statically
// imports these and re-uses the same names at every call site.
import type {
  ActiveLanguageSubject,
  CustomSnapFlashcard,
  DailyTargetPlan,
  PrintState,
  StoredSettings,
} from '@shared/types/appTypes';
import {
  ALL_SUBJECT_IDS,
  DEFAULT_ENABLED_SUBJECTS,
  classSubjectSuffix,
  isUrduSubjectId,
  normalizeClassLevel,
  subjectClassLevelOf,
} from '@shared/utils/subjectScopeShared';
import { normalizeThemeMode } from '@shared/utils/themeRegistry';
import { baseSubjectIdOf } from '@shared/utils/bsebBlueprint';
import {
  normalizeProfileBoard,
  normalizeProfileGoalCategory,
  normalizeProfileStream,
} from '@shared/utils/profileBuilderShared';

export const PREFS_KEY = 'bseb_notes_studio_settings_v1';
export const EYE_SHIELD_KEY = 'abhyas_eye_shield';

export const CUSTOM_FLASHCARDS_KEY = 'bseb_custom_flashcards_v1';
export const PRINT_PREFS_KEY = 'bseb_notes_studio_print_v1';

export function containsUrduScript(text: string): boolean {
  return /[\u0600-\u06FF]/.test(String(text || ''));
}

export function loadCustomSnapFlashcards(): CustomSnapFlashcard[] {
  try {
    const bridge = (window as unknown as { AndroidBridge?: { getCustomFlashcardsJson?: () => string } }).AndroidBridge;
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
    const bridge = (window as unknown as { AndroidBridge?: { saveCustomFlashcardsJson?: (_j: string) => void } }).AndroidBridge;
    if (bridge && typeof bridge.saveCustomFlashcardsJson === 'function') {
      bridge.saveCustomFlashcardsJson(json);
    }
  } catch {
    // ignore storage errors
  }
}

export function sanitizeEnabledSubjects(raw: unknown, fallbackLang: ActiveLanguageSubject = 'hindi', classLevel: string = '12', board11: string = 'CBSE'): string[] {
  const sfx = classSubjectSuffix(classLevel, board11);
  const defaults = ['physics', 'chemistry', 'mathematics', 'biology', 'english', fallbackLang].map((id) => `${id}${sfx}`);
  if (!Array.isArray(raw)) {
    return defaults;
  }
  const clean = Array.from(
    new Set(
      raw
        .map((x) => String(x || ''))
        .filter((id) => (ALL_SUBJECT_IDS as readonly string[]).includes(id))
        // Class filter: ids of another class must not linger after a class change
        // (they made the subject list look stuck on the previous class).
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
    const accent = typeof parsed.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.accentColor) ? parsed.accentColor : '';
    const evalMode: 'rubric' = 'rubric';
    const rawRate = Number(parsed.ttsSpeechRate);
    const ttsRate = [0.85, 1.0, 1.25, 1.5].includes(rawRate) ? rawRate : 1.0;
    const savedName = typeof parsed.studentName === 'string' ? parsed.studentName.trim().slice(0, 48) : defaults.studentName;
    const savedAvatar = typeof parsed.studentAvatar === 'string' && parsed.studentAvatar.trim() ? parsed.studentAvatar.trim().slice(0, 24) : 'scholar';
    const rawGoal = Number(parsed.dailyTargetGoal);
    const dailyTargetGoal = Number.isFinite(rawGoal) && rawGoal >= 10 && rawGoal <= 100 ? Math.round(rawGoal) : 25;
    const rawTargetScore = Number(parsed.targetBoardScore);
    const targetBoardScore = [75, 85, 90, 95].includes(rawTargetScore) ? rawTargetScore : 90;
    return {
      ...defaults,
      ...parsed,
      themeMode: mode,
      accentColor: accent,
      uiScale,
      classLevel: normalizeClassLevel(parsed.classLevel),
      board11: parsed.board11 === 'BSEB' || (Array.isArray(parsed.enabledSubjects) && parsed.enabledSubjects.some((x) => String(x).endsWith('bseb11'))) ? 'BSEB' : 'CBSE',
      board12: parsed.board12 === 'CBSE' || (Array.isArray(parsed.enabledSubjects) && parsed.enabledSubjects.some((x) => String(x).endsWith('cb12'))) ? 'CBSE' : 'BSEB',
      goalCategory: normalizeProfileGoalCategory(parsed.goalCategory),
      board: normalizeProfileBoard(parsed.board || (parsed.board11 === 'BSEB' ? 'BSEB' : 'BSEB')),
      stream: normalizeProfileStream(parsed.stream),
      targetTrackId: typeof parsed.targetTrackId === 'string' && parsed.targetTrackId.trim() ? parsed.targetTrackId.trim() : defaults.targetTrackId,
      activeLanguageSubject: lang,
      subjectiveEvaluator: evalMode,
      ttsSpeechRate: ttsRate,
      studentName: savedName,
      studentAvatar: savedAvatar,
      dailyTargetGoal,
      targetBoardScore,
      enabledSubjects: Array.from(
        new Set(
          sanitizeEnabledSubjects(parsed.enabledSubjects, lang, normalizeClassLevel(parsed.classLevel), parsed.board11 === 'BSEB' || (Array.isArray(parsed.enabledSubjects) && parsed.enabledSubjects.some((x) => String(x).endsWith('bseb11'))) ? 'BSEB' : 'CBSE').map((id) => `${baseSubjectIdOf(id)}${classSubjectSuffix(normalizeClassLevel(parsed.classLevel), parsed.board11 === 'BSEB' || (Array.isArray(parsed.enabledSubjects) && parsed.enabledSubjects.some((x) => String(x).endsWith('bseb11'))) ? 'BSEB' : 'CBSE')}`),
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

// Eye Shield is a warm comfort layer over whatever theme is active — it never
// switches Dark/Light (unlike the "Eye-Shield" palette inside Settings).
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

export const DAILY_TARGET_PLAN_KEY = 'bseb_daily_target_plan_v1';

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
    const qs = ([10, 15, 25, 40, 60].includes(Number(p.questionsGoal)) ? Number(p.questionsGoal) : safeQ) as 10 | 15 | 25 | 40 | 60;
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
