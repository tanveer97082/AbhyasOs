import type { ActiveTestSession, ExamSectionId, TestRules } from '../types/appTypes';
import { type BsebChoiceEvaluation, evaluateBsebChoiceRule } from './examMasteryTools';

export interface ScoreExamAttemptInput {
  mcqs: ReadonlyArray<{ correctIndex: number }>;
  mcqAnswers: Record<number, number>;
  rules?: TestRules;
  mcqChoiceCap?: number;
  shortScores?: Record<number, number>;
  shortPoolCount?: number;
  shortChoiceCap?: number;
  longScores?: Record<number, number>;
  longPoolCount?: number;
  longChoiceCap?: number;
}

export interface ScoreExamAttemptResult {
  marksPerCorrect: number;
  negativeMarkPerWrong: number;
  showAnalytics: boolean;
  mcqEval: BsebChoiceEvaluation;
  mcqCorrect: number;
  mcqWrong: number;
  mcqUnattempted: number;
  mcqIgnoredExtra: number;
  mcqGross: number;
  negativePenalty: number;
  mcqEarned: number;
  mcqMax: number;
  shortEval: BsebChoiceEvaluation;
  shortEarned: number;
  shortMax: number;
  longEval: BsebChoiceEvaluation;
  longEarned: number;
  longMax: number;
  totalEarned: number;
  totalMax: number;
  percentage: number;
  accuracyPct: number;
}

function roundScore(val: number): number {
  return Math.round((Number(val) || 0) * 100) / 100;
}

/**
 * Shared Level-3 strict exam scorer:
 * 1. Applies BSEB choice cap first (only first N attempted answers in index order are counted; excess ignored).
 * 2. Awards `marksPerCorrect` per counted correct MCQ and subtracts `negativeMark` per counted wrong MCQ.
 * 3. Never penalizes unattempted/skipped questions or extra answers ignored by `choiceCap`.
 */
export function scoreExamAttempt(input: ScoreExamAttemptInput): ScoreExamAttemptResult {
  const rules = input.rules || {};
  const marksPerCorrect =
    typeof rules.marksPerCorrect === 'number' && Number.isFinite(rules.marksPerCorrect) && rules.marksPerCorrect > 0
      ? rules.marksPerCorrect
      : 1;
  const negativeMarkPerWrong =
    typeof rules.negativeMark === 'number' && Number.isFinite(rules.negativeMark) && rules.negativeMark > 0
      ? rules.negativeMark
      : 0;
  const showAnalytics = rules.showAnalytics !== false;

  const mcqPoolLen = Array.isArray(input.mcqs) ? input.mcqs.length : 0;
  const rawMcqCap = rules.choiceCap?.A ?? input.mcqChoiceCap ?? mcqPoolLen;
  const effectiveMcqCap = Math.max(0, Math.min(mcqPoolLen, Math.floor(Number(rawMcqCap) || 0)));

  const mcqEval = evaluateBsebChoiceRule(input.mcqAnswers || {}, effectiveMcqCap);
  let mcqCorrect = 0;
  let mcqWrong = 0;
  mcqEval.countedSet.forEach((idx) => {
    const q = input.mcqs[idx];
    if (!q) return;
    if (input.mcqAnswers[idx] === q.correctIndex) mcqCorrect += 1;
    else mcqWrong += 1;
  });

  const mcqGross = roundScore(mcqCorrect * marksPerCorrect);
  const negativePenalty = roundScore(mcqWrong * negativeMarkPerWrong);
  const mcqEarned = roundScore(mcqGross - negativePenalty);
  const mcqMax = roundScore(effectiveMcqCap * marksPerCorrect);

  const shortPoolLen = Math.max(0, Math.floor(Number(input.shortPoolCount) || 0));
  const rawShortCap = rules.choiceCap?.B ?? input.shortChoiceCap ?? shortPoolLen;
  const effectiveShortCap = Math.max(0, Math.min(shortPoolLen, Math.floor(Number(rawShortCap) || 0)));
  const shortEval = evaluateBsebChoiceRule(input.shortScores || {}, effectiveShortCap);
  let shortEarned = 0;
  shortEval.countedSet.forEach((idx) => {
    shortEarned += Number(input.shortScores?.[idx] || 0);
  });
  shortEarned = Math.round(shortEarned * 2) / 2;
  const shortMax = effectiveShortCap * 2;

  const longPoolLen = Math.max(0, Math.floor(Number(input.longPoolCount) || 0));
  const rawLongCap = rules.choiceCap?.C ?? input.longChoiceCap ?? longPoolLen;
  const effectiveLongCap = Math.max(0, Math.min(longPoolLen, Math.floor(Number(rawLongCap) || 0)));
  const longEval = evaluateBsebChoiceRule(input.longScores || {}, effectiveLongCap);
  let longEarned = 0;
  longEval.countedSet.forEach((idx) => {
    longEarned += Number(input.longScores?.[idx] || 0);
  });
  longEarned = Math.round(longEarned * 2) / 2;
  const longMax = effectiveLongCap * 5;

  const totalEarned = roundScore(mcqEarned + shortEarned + longEarned);
  const totalMax = Math.max(1, roundScore(mcqMax + shortMax + longMax));
  const percentage = Math.round((totalEarned / totalMax) * 100);

  const attemptedMaxMarks = roundScore(
    mcqEval.countedCount * marksPerCorrect + shortEval.countedCount * 2 + longEval.countedCount * 5,
  );
  const accuracyPct =
    attemptedMaxMarks > 0 ? Math.max(0, Math.min(100, Math.round((totalEarned / attemptedMaxMarks) * 100))) : 0;

  return {
    marksPerCorrect,
    negativeMarkPerWrong,
    showAnalytics,
    mcqEval,
    mcqCorrect,
    mcqWrong,
    mcqUnattempted: Math.max(0, mcqPoolLen - mcqEval.attemptedCount),
    mcqIgnoredExtra: mcqEval.excessCount,
    mcqGross,
    negativePenalty,
    mcqEarned,
    mcqMax,
    shortEval,
    shortEarned,
    shortMax,
    longEval,
    longEarned,
    longMax,
    totalEarned,
    totalMax,
    percentage,
    accuracyPct,
  };
}

export function getOrderedExamSections(
  session: Pick<ActiveTestSession, 'mcqs' | 'shortQuestions' | 'longQuestions'>,
): ExamSectionId[] {
  const sections: ExamSectionId[] = [];
  if (session.mcqs.length > 0) sections.push('A');
  if (session.shortQuestions.length > 0) sections.push('B');
  if (session.longQuestions.length > 0) sections.push('C');
  return sections;
}

export function isSectionLocked(
  session: Pick<ActiveTestSession, 'lockedSections'>,
  sec: ExamSectionId,
): boolean {
  return Boolean(session.lockedSections?.[sec]);
}

export function initSectionTimersIfNeeded(
  session: Pick<
    ActiveTestSession,
    'mcqs' | 'shortQuestions' | 'longQuestions' | 'rules' | 'sectionRemainingSec' | 'lockedSections'
  >,
): void {
  const budgets = session.rules?.sectionTimers;
  if (!budgets) return;
  if (!session.sectionRemainingSec) session.sectionRemainingSec = {};
  if (!session.lockedSections) session.lockedSections = {};
  for (const sec of getOrderedExamSections(session)) {
    const budget = budgets[sec];
    if (typeof budget === 'number' && Number.isFinite(budget) && budget > 0) {
      if (typeof session.sectionRemainingSec[sec] !== 'number') {
        session.sectionRemainingSec[sec] = Math.floor(budget);
      }
    }
  }
}

export interface SectionTimerTickOutcome {
  hasSectionTimer: boolean;
  activeSectionRemainingSec: number | null;
  expiredSection: ExamSectionId | null;
  nextSection: ExamSectionId | null;
  shouldAutoSubmit: boolean;
}

/**
 * Advances the active section's countdown by 1 second when `rules.sectionTimers[activeSection]`
 * is active. When a section timer hits 0, locks that section and either advances to the
 * next unlocked non-empty section or signals full exam auto-submit.
 */
export function tickSectionTimers(
  session: Pick<
    ActiveTestSession,
    'mcqs' | 'shortQuestions' | 'longQuestions' | 'rules' | 'sectionRemainingSec' | 'lockedSections'
  >,
  activeSection: ExamSectionId,
): SectionTimerTickOutcome {
  initSectionTimersIfNeeded(session);
  const budgets = session.rules?.sectionTimers;
  if (!budgets) {
    return {
      hasSectionTimer: false,
      activeSectionRemainingSec: null,
      expiredSection: null,
      nextSection: null,
      shouldAutoSubmit: false,
    };
  }
  const budget = budgets[activeSection];
  if (typeof budget !== 'number' || !Number.isFinite(budget) || budget <= 0) {
    return {
      hasSectionTimer: false,
      activeSectionRemainingSec: null,
      expiredSection: null,
      nextSection: null,
      shouldAutoSubmit: false,
    };
  }
  if (!session.sectionRemainingSec) session.sectionRemainingSec = {};
  if (!session.lockedSections) session.lockedSections = {};

  const prev =
    typeof session.sectionRemainingSec[activeSection] === 'number'
      ? (session.sectionRemainingSec[activeSection] as number)
      : Math.floor(budget);
  const next = Math.max(0, prev - 1);
  session.sectionRemainingSec[activeSection] = next;

  if (next > 0) {
    return {
      hasSectionTimer: true,
      activeSectionRemainingSec: next,
      expiredSection: null,
      nextSection: null,
      shouldAutoSubmit: false,
    };
  }

  session.lockedSections[activeSection] = true;
  const ordered = getOrderedExamSections(session);
  const curIdx = ordered.indexOf(activeSection);
  let nextSection: ExamSectionId | null = null;
  for (let offset = 1; offset <= ordered.length; offset++) {
    const cand = ordered[(Math.max(0, curIdx) + offset) % ordered.length];
    if (!session.lockedSections[cand]) {
      nextSection = cand;
      break;
    }
  }
  return {
    hasSectionTimer: true,
    activeSectionRemainingSec: 0,
    expiredSection: activeSection,
    nextSection,
    shouldAutoSubmit: nextSection === null,
  };
}
