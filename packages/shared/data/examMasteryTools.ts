/**
 * BSEB choice-cap evaluation rule.
 *
 * Only the first `cap` attempted questions (in ascending question-index order)
 * count toward the score. Everything beyond the cap is "excess": it earns no
 * reward and attracts no negative-mark penalty. Skipped / unattempted
 * questions are never counted and never penalized.
 *
 * @param answers Record of questionIndex -> score/marks (only attempted keys present)
 * @param cap maximum number of attempted questions that count
 */
export interface BsebChoiceEvaluation {
  /** Indices that were counted (first `cap` attempted, in ascending order). */
  countedSet: Set<number>;
  /** Number of attempted questions beyond the cap (ignored, no penalty). */
  excessCount: number;
  /** Number of questions actually counted. */
  countedCount: number;
}

export function evaluateBsebChoiceRule(
  answers: Record<number, number>,
  cap: number,
): BsebChoiceEvaluation {
  const countedSet = new Set<number>();
  let excessCount = 0;
  const effectiveCap = Math.max(0, Math.floor(Number(cap) || 0));

  const attemptedIndices = Object.keys(answers)
    .map((k) => Number(k))
    .filter((n) => Number.isFinite(n))
    .sort((a, b) => a - b);

  for (const idx of attemptedIndices) {
    if (countedSet.size < effectiveCap) {
      countedSet.add(idx);
    } else {
      excessCount += 1;
    }
  }

  return { countedSet, excessCount, countedCount: countedSet.size };
}
