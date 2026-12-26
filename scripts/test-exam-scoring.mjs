import assert from 'node:assert/strict';
import path from 'node:path';
import esbuild from 'esbuild';

const root = process.cwd();
const out = esbuild.buildSync({
  entryPoints: [path.join(root, 'packages/shared/data/examScoring.ts')],
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
});
const modUrl = `data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text, 'utf8').toString('base64')}`;
const {
  scoreExamAttempt,
  tickSectionTimers,
  initSectionTimersIfNeeded,
  isSectionLocked,
} = await import(modUrl);

// 1. BSEB choice cap: 5 MCQs, choiceCap=3, 4 attempted (0:correct, 1:wrong, 2:correct, 3:wrong-extra)
{
  const mcqs = [
    { correctIndex: 0 },
    { correctIndex: 1 },
    { correctIndex: 2 },
    { correctIndex: 3 },
    { correctIndex: 0 },
  ];
  const res = scoreExamAttempt({
    mcqs,
    mcqAnswers: { 0: 0, 1: 2, 2: 2, 3: 0 },
    rules: { choiceCap: { A: 3 }, negativeMark: 1, marksPerCorrect: 1 },
  });
  // First 3 attempted in index order are 0 (correct +1), 1 (wrong -1), 2 (correct +1).
  // Index 3 (wrong) is beyond cap=3 -> ignored, NOT penalized! Index 4 is skipped -> NOT penalized!
  assert.equal(res.mcqEval.attemptedCount, 4);
  assert.equal(res.mcqEval.countedCount, 3);
  assert.equal(res.mcqIgnoredExtra, 1);
  assert.equal(res.mcqCorrect, 2);
  assert.equal(res.mcqWrong, 1);
  assert.equal(res.mcqUnattempted, 1);
  assert.equal(res.mcqGross, 2);
  assert.equal(res.negativePenalty, 1);
  assert.equal(res.mcqEarned, 1);
  assert.equal(res.mcqMax, 3);
}

// 2. NEET/JEE +4 / -1 scoring: skipped never penalized
{
  const mcqs = Array.from({ length: 10 }, () => ({ correctIndex: 1 }));
  const res = scoreExamAttempt({
    mcqs,
    mcqAnswers: { 0: 1, 1: 1, 2: 0, 5: 1 }, // 3 correct, 1 wrong, 6 skipped
    rules: { marksPerCorrect: 4, negativeMark: 1 },
  });
  assert.equal(res.mcqCorrect, 3);
  assert.equal(res.mcqWrong, 1);
  assert.equal(res.mcqUnattempted, 6);
  assert.equal(res.mcqGross, 12);
  assert.equal(res.negativePenalty, 1);
  assert.equal(res.mcqEarned, 11);
  assert.equal(res.mcqMax, 40);
  assert.equal(res.totalEarned, 11);
  assert.equal(res.totalMax, 40);
}

// 3. Fractional negative marking (+1 / -0.25)
{
  const mcqs = [
    { correctIndex: 0 },
    { correctIndex: 0 },
    { correctIndex: 0 },
    { correctIndex: 0 },
  ];
  const res = scoreExamAttempt({
    mcqs,
    mcqAnswers: { 0: 0, 1: 1, 2: 1 }, // 1 correct (+1), 2 wrong (-0.5), 1 skipped (0)
    rules: { marksPerCorrect: 1, negativeMark: 0.25, showAnalytics: false },
  });
  assert.equal(res.mcqEarned, 0.5);
  assert.equal(res.negativePenalty, 0.5);
  assert.equal(res.showAnalytics, false);
}

// 4. Full 3-section BSEB paper (MCQ + Short 2M + Long 5M choice caps)
{
  const mcqs = Array.from({ length: 70 }, () => ({ correctIndex: 2 }));
  const mcqAnswers = {};
  for (let i = 0; i < 40; i++) mcqAnswers[i] = 2; // 40 attempted -> cap 35 -> 35 marks
  const res = scoreExamAttempt({
    mcqs,
    mcqAnswers,
    mcqChoiceCap: 35,
    shortScores: { 0: 2, 1: 1.5, 2: 2, 3: 2 }, // 4 attempted -> cap 2 -> 3.5 marks
    shortPoolCount: 4,
    shortChoiceCap: 2,
    longScores: { 0: 5, 1: 4 }, // 2 attempted -> cap 1 -> 5 marks
    longPoolCount: 2,
    longChoiceCap: 1,
  });
  assert.equal(res.mcqEarned, 35);
  assert.equal(res.mcqIgnoredExtra, 5);
  assert.equal(res.shortEarned, 3.5);
  assert.equal(res.shortEval.excessCount, 2);
  assert.equal(res.longEarned, 5);
  assert.equal(res.longEval.excessCount, 1);
  assert.equal(res.totalEarned, 43.5);
  assert.equal(res.totalMax, 35 + 4 + 5);
}

// 5. Per-section auto-submit timers (Section A -> locks & advances to B -> locks & auto-submits)
{
  const session = {
    mcqs: [{ correctIndex: 0 }],
    shortQuestions: [{ id: 's1', year: '2025', marks: 2, question: 'Q', answerPoints: ['A'] }],
    longQuestions: [],
    rules: { sectionTimers: { A: 2, B: 1 } },
    sectionRemainingSec: undefined,
    lockedSections: undefined,
  };
  initSectionTimersIfNeeded(session);
  assert.equal(session.sectionRemainingSec.A, 2);
  assert.equal(session.sectionRemainingSec.B, 1);

  const t1 = tickSectionTimers(session, 'A');
  assert.equal(t1.activeSectionRemainingSec, 1);
  assert.equal(t1.expiredSection, null);
  assert.equal(isSectionLocked(session, 'A'), false);

  const t2 = tickSectionTimers(session, 'A');
  assert.equal(t2.expiredSection, 'A');
  assert.equal(t2.nextSection, 'B');
  assert.equal(t2.shouldAutoSubmit, false);
  assert.equal(isSectionLocked(session, 'A'), true);

  const t3 = tickSectionTimers(session, 'B');
  assert.equal(t3.expiredSection, 'B');
  assert.equal(t3.nextSection, null);
  assert.equal(t3.shouldAutoSubmit, true);
  assert.equal(isSectionLocked(session, 'B'), true);
}

console.log('[test-exam-scoring] PASS (5 strict TestRules, choiceCap, negativeMark, and sectionTimer suites passed)');
