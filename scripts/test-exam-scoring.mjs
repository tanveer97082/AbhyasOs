import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { buildSync } from 'esbuild';

const ROOT = process.cwd();

function loadTsModule(relPath) {
  const res = buildSync({
    entryPoints: [path.join(ROOT, relPath)],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    write: false,
  });
  const mod = { exports: {} };
  const fn = new Function('exports', 'require', 'module', res.outputFiles[0].text);
  fn(mod.exports, () => ({}), mod);
  return mod.exports;
}

const { scoreExamAttempt, tickSectionTimer, initSectionTimers, getActiveSectionsOrder } =
  loadTsModule('packages/shared/utils/examScoring.ts');

const makeMcqs = (count, correctIdx = 0) =>
  Array.from({ length: count }, (_, i) => ({
    id: `q${i + 1}`,
    correctIndex: correctIdx,
  }));

test('scoreExamAttempt enforces BSEB choice cap before negative marking and never penalizes skipped', () => {
  // 10 MCQs, choiceCap = 5, +4 / -1
  // Student answers 8 questions:
  // Q0, Q1, Q2 correct (+4 each = +12)
  // Q3, Q4 wrong (-1 each = -2)
  // Q5, Q6, Q7 wrong -> BEYOND choiceCap=5, MUST BE IGNORED (0 penalty!)
  // Q8, Q9 skipped -> NEVER penalized (0 penalty!)
  const mcqs = makeMcqs(10, 0);
  const mcqAnswers = {
    0: 0,
    1: 0,
    2: 0,
    3: 1,
    4: 2,
    5: 1, // ignored excess
    6: 2, // ignored excess
    7: 3, // ignored excess
  };
  const res = scoreExamAttempt({
    mcqs,
    mcqAnswers,
    mcqChoiceCap: 5,
    rules: { positiveMark: 4, negativeMark: 1, showAnalytics: true },
  });

  assert.equal(res.mcqCorrectCount, 3);
  assert.equal(res.mcqWrongCount, 2);
  assert.equal(res.mcqIgnoredExtra, 3);
  assert.equal(res.mcqUnattemptedCount, 2);
  assert.equal(res.mcqRawCorrectMarks, 12);
  assert.equal(res.negativeMarksDeducted, 2);
  assert.equal(res.mcqEarned, 10);
  assert.equal(res.mcqMax, 20);
  assert.equal(res.percentage, 50);
  assert.equal(res.showAnalytics, true);
});

test('scoreExamAttempt never penalizes skipped questions even when all are skipped', () => {
  const mcqs = makeMcqs(5, 1);
  const res = scoreExamAttempt({
    mcqs,
    mcqAnswers: {},
    mcqChoiceCap: 5,
    rules: { positiveMark: 4, negativeMark: 1 },
  });
  assert.equal(res.mcqCorrectCount, 0);
  assert.equal(res.mcqWrongCount, 0);
  assert.equal(res.mcqUnattemptedCount, 5);
  assert.equal(res.negativeMarksDeducted, 0);
  assert.equal(res.mcqEarned, 0);
  assert.equal(res.percentage, 0);
});

test('scoreExamAttempt supports fractional negative marking (0.25) and rules.choiceCap override', () => {
  const mcqs = makeMcqs(6, 2);
  const mcqAnswers = { 0: 2, 1: 0, 2: 2, 3: 1 }; // 2 right, 1 wrong within cap=3, Q3 ignored
  const res = scoreExamAttempt({
    mcqs,
    mcqAnswers,
    mcqChoiceCap: 6,
    rules: { positiveMark: 1, negativeMark: 0.25, choiceCap: { A: 3 }, showAnalytics: false },
  });
  assert.equal(res.effectiveMcqCap, 3);
  assert.equal(res.mcqCorrectCount, 2);
  assert.equal(res.mcqWrongCount, 1);
  assert.equal(res.mcqIgnoredExtra, 1);
  assert.equal(res.negativeMarksDeducted, 0.25);
  assert.equal(res.mcqEarned, 1.75);
  assert.equal(res.showAnalytics, false);
});

test('tickSectionTimer counts down, locks expired section, auto-advances, and auto-submits on last section', () => {
  const session = {
    mcqs: makeMcqs(2),
    shortQuestions: [{ id: 's1', year: '2026', marks: 2, question: 'Q' }],
    longQuestions: [],
    rules: { sectionTimers: { A: 2, B: 1 }, lockSectionAfterSubmit: true },
    sectionRemainingSec: {},
    lockedSections: {},
  };
  const order = getActiveSectionsOrder(session);
  assert.deepEqual(order, ['A', 'B']);
  initSectionTimers(session);
  assert.deepEqual(session.sectionRemainingSec, { A: 2, B: 1 });

  // Tick 1 on A: 2 -> 1
  const t1 = tickSectionTimer({
    activeSection: 'A',
    sectionOrder: order,
    sectionRemainingSec: session.sectionRemainingSec,
    lockedSections: session.lockedSections,
  });
  assert.equal(t1.nextRemainingSec, 1);
  assert.equal(t1.activeSectionTimedOut, false);
  assert.equal(t1.shouldAutoSubmit, false);

  // Tick 2 on A: 1 -> 0 -> lock A, advance to B
  const t2 = tickSectionTimer({
    activeSection: 'A',
    sectionOrder: order,
    sectionRemainingSec: session.sectionRemainingSec,
    lockedSections: session.lockedSections,
  });
  assert.equal(t2.nextRemainingSec, 0);
  assert.equal(t2.activeSectionTimedOut, true);
  assert.equal(t2.nextSectionToAdvance, 'B');
  assert.equal(t2.shouldAutoSubmit, false);
  assert.equal(session.lockedSections.A, true);

  // Tick 1 on B: 1 -> 0 -> lock B, no unlocked sections left -> auto-submit
  const t3 = tickSectionTimer({
    activeSection: 'B',
    sectionOrder: order,
    sectionRemainingSec: session.sectionRemainingSec,
    lockedSections: session.lockedSections,
  });
  assert.equal(t3.nextRemainingSec, 0);
  assert.equal(t3.activeSectionTimedOut, true);
  assert.equal(t3.nextSectionToAdvance, null);
  assert.equal(t3.shouldAutoSubmit, true);
  assert.equal(session.lockedSections.B, true);
});
