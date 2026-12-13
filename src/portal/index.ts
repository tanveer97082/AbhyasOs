import './portal.css';
import {
  THEME_PRESETS,
  normalizeThemeMode,
  resolveEffectiveThemeId,
  getThemePresetMeta,
} from '../utils/themeRegistry';
import {
  esc,
  escMath,
  sanitizeHttpUrl,
} from '../utils/mathSanitizer';
import {
  safeStorageGet,
  safeStorageSet,
  safeJsonParse,
} from '../utils/safeStorage';
import {
  isHundredMarkSubject,
  getBoardBlueprint,
  seededShuffle,
  hashStr,
} from '../utils/bsebBlueprint';
import { BIHAR_DISTRICTS } from '../utils/biharDistricts';
import {
  getAvailableExamYears,
  resolveActiveExamYear,
  getExamTimetableForSession,
  getActiveExamCalendar,
  computeExamCountdown,
  autoGradeSubjectiveAnswer,
} from '../data/examCalendarData';
import {
  evaluateBsebChoiceRule,
  scheduleSpacedCard,
  isSpacedCardDue,
  getLocalDateKey,
  CURATED_NCERT_DIAGRAMS,
  getDiagramPartNote,
} from '../data/examMasteryTools';
import {
  FORMULA_SUBJECT_TABS,
  CURATED_FORMULA_BANK,
  splitFormulaExpression,
} from '../data/formulaPocketSheet';
import { bootPortalRuntime } from './portalRuntime';

export interface PortalSharedDeps {
  THEME_PRESETS: typeof THEME_PRESETS;
  normalizeThemeMode: typeof normalizeThemeMode;
  resolveEffectiveThemeId: typeof resolveEffectiveThemeId;
  getThemePresetMeta: typeof getThemePresetMeta;
  esc: typeof esc;
  escMath: typeof escMath;
  sanitizeHttpUrl: typeof sanitizeHttpUrl;
  safeStorageGet: typeof safeStorageGet;
  safeStorageSet: typeof safeStorageSet;
  safeJsonParse: typeof safeJsonParse;
  isHundredMarkSubject: typeof isHundredMarkSubject;
  getBoardBlueprint: typeof getBoardBlueprint;
  seededShuffle: typeof seededShuffle;
  hashStr: typeof hashStr;
  BIHAR_DISTRICTS: typeof BIHAR_DISTRICTS;
  getAvailableExamYears: typeof getAvailableExamYears;
  resolveActiveExamYear: typeof resolveActiveExamYear;
  getExamTimetableForSession: typeof getExamTimetableForSession;
  getActiveExamCalendar: typeof getActiveExamCalendar;
  computeExamCountdown: typeof computeExamCountdown;
  autoGradeSubjectiveAnswer: typeof autoGradeSubjectiveAnswer;
  evaluateBsebChoiceRule: typeof evaluateBsebChoiceRule;
  scheduleSpacedCard: typeof scheduleSpacedCard;
  isSpacedCardDue: typeof isSpacedCardDue;
  getLocalDateKey: typeof getLocalDateKey;
  CURATED_NCERT_DIAGRAMS: typeof CURATED_NCERT_DIAGRAMS;
  getDiagramPartNote: typeof getDiagramPartNote;
  FORMULA_SUBJECT_TABS: typeof FORMULA_SUBJECT_TABS;
  CURATED_FORMULA_BANK: typeof CURATED_FORMULA_BANK;
  splitFormulaExpression: typeof splitFormulaExpression;
}

const sharedDeps: PortalSharedDeps = {
  THEME_PRESETS,
  normalizeThemeMode,
  resolveEffectiveThemeId,
  getThemePresetMeta,
  esc,
  escMath,
  sanitizeHttpUrl,
  safeStorageGet,
  safeStorageSet,
  safeJsonParse,
  isHundredMarkSubject,
  getBoardBlueprint,
  seededShuffle,
  hashStr,
  BIHAR_DISTRICTS,
  getAvailableExamYears,
  resolveActiveExamYear,
  getExamTimetableForSession,
  getActiveExamCalendar,
  computeExamCountdown,
  autoGradeSubjectiveAnswer,
  evaluateBsebChoiceRule,
  scheduleSpacedCard,
  isSpacedCardDue,
  getLocalDateKey,
  CURATED_NCERT_DIAGRAMS,
  getDiagramPartNote,
  FORMULA_SUBJECT_TABS,
  CURATED_FORMULA_BANK,
  splitFormulaExpression,
};

bootPortalRuntime(sharedDeps);
