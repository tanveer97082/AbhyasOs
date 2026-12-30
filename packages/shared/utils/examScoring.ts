import type {
  ActiveTestSession,
  McqItem,
  SubjectiveItem,
  TestRules,
} from '../types/appTypes';
import { evaluateBsebChoiceRule, type BsebChoiceEvaluation } from '../data/examMasteryTools';

export type ExamSectionKey = 'A' | 'B' | 'C';

export interface ScoreExamAttemptInput {
  mcqs: Pick<McqItem, 'correctIndex'>[];
  mcqAnswers: Record<number, number>;
  mcqChoiceCap?: number;
  shortQuestions?: SubjectiveItem[];
  shortScores?: Record<number, number>;
  shortChoiceCap?: number;
  longQuestions?: SubjectiveItem[];
  longScores?: Record<number, number>;
  longChoiceCap?: number;
  rules?: TestRules;
}

export interface ExamScoreBreakdown {
  mcqEval: BsebChoiceEvaluation;
  shortEval: BsebChoiceEvaluation;
  longEval: BsebChoiceEvaluation;
  positiveMark: number;
  negativeMark: number;
  effectiveMcqCap: number;
  effectiveShortCap: number;
  effectiveLongCap: number;
  mcqCorrectCount: number;
  mcqWrongCount: number;
  mcqUnattemptedCount: number;
  mcqIgnoredExtra: number;
  mcqRawCorrectMarks: number;
  negativeMarksDeducted: number;
  mcqEarned: number;
  mcqMax: number;
  shortEarned: number;
  shortMax: number;
  shortIgnoredExtra: number;
  longEarned: number;
  longMax: number;
  longIgnoredExtra: number;
  totalEarned: number;
  totalMax: number;
  percentage: number;
  accuracyPct: number;
  showAnalytics: boolean;
}

function roundMarks2(val: number): number {
  return Math.round((Number(val) || 0) * 100) / 100;
}

function roundHalfMark(val: number): number {
  return Math.round((Number(val) || 0) * 2) / 2;
}

/**
 * Shared Level-3 strict exam scorer.
 * Enforces deterministic rule precedence:
 * 1) BSEB choice cap (only first N attempted questions in Q-number order count)
 * 2) Positive marks for counted correct answers & negativeMark penalty for counted wrong answers
 * 3) Skipped / unattempted questions and excess-cap answers are NEVER penalized
 */
export function scoreExamAttempt(input: ScoreExamAttemptInput): ExamScoreBreakdown {
  const mcqs = input.mcqs || [];
  const shortQuestions = input.shortQuestions || [];
  const longQuestions = input.longQuestions || [];
  const rules = input.rules || {};

  const positiveMark =
    typeof rules.positiveMark === 'number' && Number.isFinite(rules.positiveMark) && rules.positiveMark > 0
      ? rules.positiveMark
      : 1;
  const negativeMark =
    typeof rules.negativeMark === 'number' && Number.isFinite(rules.negativeMark) && rules.negativeMark > 0
      ? rules.negativeMark
      : 0;

  const rawMcqCap = rules.choiceCap?.A ?? input.mcqChoiceCap ?? mcqs.length;
  const effectiveMcqCap =
    mcqs.length > 0 ? Math.min(mcqs.length, Math.max(1, Math.floor(rawMcqCap))) : 0;

  const rawShortCap = rules.choiceCap?.B ?? input.shortChoiceCap ?? shortQuestions.length;
  const effectiveShortCap =
    shortQuestions.length > 0 ? Math.min(shortQuestions.length, Math.max(1, Math.floor(rawShortCap))) : 0;

  const rawLongCap = rules.choiceCap?.C ?? input.longChoiceCap ?? longQuestions.length;
  const effectiveLongCap =
    longQuestions.length > 0 ? Math.min(longQuestions.length, Math.max(1, Math.floor(rawLongCap))) : 0;

  const mcqEval = evaluateBsebChoiceRule(input.mcqAnswers || {}, effectiveMcqCap);
  let mcqCorrectCount = 0;
  let mcqWrongCount = 0;
  let mcqUnattemptedCount = 0;

  mcqs.forEach((m, idx) => {
    const picked = input.mcqAnswers?.[idx];
    if (picked === undefined || picked === null) {
      mcqUnattemptedCount += 1;
      return;
    }
    if (!mcqEval.countedSet.has(idx)) {
      // Excess beyond choice cap: ignored (no reward, no negative penalty)
      return;
    }
    if (picked === m.correctIndex) {
      mcqCorrectCount += 1;
    } else {
      mcqWrongCount += 1;
    }
  });

  const mcqRawCorrectMarks = roundMarks2(mcqCorrectCount * positiveMark);
  const negativeMarksDeducted = roundMarks2(mcqWrongCount * negativeMark);
  const mcqEarned = roundMarks2(mcqRawCorrectMarks - negativeMarksDeducted);
  const mcqMax = roundMarks2(effectiveMcqCap * positiveMark);

  const shortEval = evaluateBsebChoiceRule(input.shortScores || {}, effectiveShortCap);
  let shortEarned = 0;
  shortEval.countedSet.forEach((idx) => {
    shortEarned += Number(input.shortScores?.[idx] || 0);
  });
  shortEarned = roundHalfMark(shortEarned);
  const shortMax = effectiveShortCap * 2;

  const longEval = evaluateBsebChoiceRule(input.longScores || {}, effectiveLongCap);
  let longEarned = 0;
  longEval.countedSet.forEach((idx) => {
    longEarned += Number(input.longScores?.[idx] || 0);
  });
  longEarned = roundHalfMark(longEarned);
  const longMax = effectiveLongCap * 5;

  const totalEarned = roundMarks2(mcqEarned + shortEarned + longEarned);
  const totalMax = Math.max(1, roundMarks2(mcqMax + shortMax + longMax));
  const percentage = Math.max(0, Math.round((totalEarned / totalMax) * 100));

  const attemptedMaxMarks =
    mcqEval.countedCount * positiveMark + shortEval.countedCount * 2 + longEval.countedCount * 5;
  const accuracyPct =
    attemptedMaxMarks > 0
      ? Math.max(0, Math.min(100, Math.round((totalEarned / attemptedMaxMarks) * 100)))
      : 0;

  return {
    mcqEval,
    shortEval,
    longEval,
    positiveMark,
    negativeMark,
    effectiveMcqCap,
    effectiveShortCap,
    effectiveLongCap,
    mcqCorrectCount,
    mcqWrongCount,
    mcqUnattemptedCount,
    mcqIgnoredExtra: mcqEval.excessCount,
    mcqRawCorrectMarks,
    negativeMarksDeducted,
    mcqEarned,
    mcqMax,
    shortEarned,
    shortMax,
    shortIgnoredExtra: shortEval.excessCount,
    longEarned,
    longMax,
    longIgnoredExtra: longEval.excessCount,
    totalEarned,
    totalMax,
    percentage,
    accuracyPct,
    showAnalytics: rules.showAnalytics !== false,
  };
}

export function getActiveSectionsOrder(
  t: Pick<ActiveTestSession, 'mcqs' | 'shortQuestions' | 'longQuestions'>,
): ExamSectionKey[] {
  const order: ExamSectionKey[] = [];
  if ((t.mcqs?.length || 0) > 0) order.push('A');
  if ((t.shortQuestions?.length || 0) > 0) order.push('B');
  if ((t.longQuestions?.length || 0) > 0) order.push('C');
  return order;
}

export function initSectionTimers(
  t: Pick<ActiveTestSession, 'mcqs' | 'shortQuestions' | 'longQuestions' | 'rules' | 'sectionRemainingSec' | 'lockedSections'>,
): void {
  const timers = t.rules?.sectionTimers;
  if (!timers) return;
  if (!t.sectionRemainingSec) t.sectionRemainingSec = {};
  if (!t.lockedSections) t.lockedSections = {};
  for (const sec of getActiveSectionsOrder(t)) {
    const limit = timers[sec];
    if (typeof limit === 'number' && Number.isFinite(limit) && limit > 0) {
      if (typeof t.sectionRemainingSec[sec] !== 'number') {
        t.sectionRemainingSec[sec] = Math.floor(limit);
      }
    }
  }
}

export interface TickSectionTimerParams {
  activeSection: ExamSectionKey;
  sectionOrder: ExamSectionKey[];
  sectionRemainingSec?: Partial<Record<ExamSectionKey, number>>;
  lockedSections?: Partial<Record<ExamSectionKey, boolean>>;
  lockSectionAfterSubmit?: boolean;
}

export interface TickSectionTimerResult {
  nextRemainingSec: number | null;
  activeSectionTimedOut: boolean;
  nextSectionToAdvance: ExamSectionKey | null;
  shouldAutoSubmit: boolean;
}

export function tickSectionTimer(params: TickSectionTimerParams): TickSectionTimerResult {
  const { activeSection, sectionOrder, sectionRemainingSec, lockedSections, lockSectionAfterSubmit = true } = params;
  const currentLimit = sectionRemainingSec?.[activeSection];
  if (typeof currentLimit !== 'number' || !Number.isFinite(currentLimit)) {
    return {
      nextRemainingSec: null,
      activeSectionTimedOut: false,
      nextSectionToAdvance: null,
      shouldAutoSubmit: false,
    };
  }

  const nextVal = Math.max(0, Math.floor(currentLimit) - 1);
  if (sectionRemainingSec) {
    sectionRemainingSec[activeSection] = nextVal;
  }

  if (nextVal > 0) {
    return {
      nextRemainingSec: nextVal,
      activeSectionTimedOut: false,
      nextSectionToAdvance: null,
      shouldAutoSubmit: false,
    };
  }

  if (lockSectionAfterSubmit && lockedSections) {
    lockedSections[activeSection] = true;
  }

  const currentIdx = sectionOrder.indexOf(activeSection);
  const afterCurrent = sectionOrder.slice(Math.max(0, currentIdx + 1));
  const candidateAfter = afterCurrent.find((s) => !lockedSections?.[s]);
  const candidateAny =
    candidateAfter || sectionOrder.find((s) => s !== activeSection && !lockedSections?.[s]) || null;

  if (candidateAny) {
    return {
      nextRemainingSec: 0,
      activeSectionTimedOut: true,
      nextSectionToAdvance: candidateAny,
      shouldAutoSubmit: false,
    };
  }

  return {
    nextRemainingSec: 0,
    activeSectionTimedOut: true,
    nextSectionToAdvance: null,
    shouldAutoSubmit: true,
  };
}
