import test from 'node:test';
import assert from 'node:assert/strict';
import type { ActiveTestSession, McqItem, SubjectiveItem, TestHistoryEntry } from '@shared/types/appTypes';
import {
  computeEntryCapStats,
  countAnswerWords,
  ensureCbtSessionMetaPure,
  formatDurationShort,
  formatHalfMark,
  formatHistoryTimestampPure,
  formatTimer,
  getCbtSectionAttemptedCountPure,
  getCbtSectionCap,
  getCbtSectionCountsPure,
  getCbtSectionTotal,
  getCbtTileStatusPure,
  getScoreTierMetaPure,
  isCbtQuestionAnsweredPure,
  isLiveHistoryEntry,
} from './cbtHelpers';

function makeMcq(id: string): McqItem {
  return {
    id,
    year: '2025',
    question: `Q ${id}`,
    options: ['A', 'B', 'C', 'D'],
    correctIndex: 0,
    explanation: 'Exp',
  };
}

function makeSubjective(id: string, marks: number): SubjectiveItem {
  return {
    id,
    year: '2025',
    marks,
    question: `Subj ${id}`,
    answerPoints: ['Point 1', 'Point 2'],
  };
}

function makeSession(overrides: Partial<ActiveTestSession> = {}): ActiveTestSession {
  return {
    id: 'test-1',
    subjectId: 'physics',
    subjectHindi: 'भौतिक विज्ञान',
    title: 'Sample Mock Test',
    durationMinutes: 60,
    remainingSec: 3600,
    mcqChoiceCap: 2,
    shortChoiceCap: 1,
    longChoiceCap: 1,
    mcqs: [makeMcq('m1'), makeMcq('m2'), makeMcq('m3')],
    shortQuestions: [makeSubjective('s1', 2), makeSubjective('s2', 2)],
    longQuestions: [makeSubjective('l1', 5)],
    mcqAnswers: {},
    shortDrafts: {},
    shortScores: {},
    shortRevealed: {},
    longDrafts: {},
    longScores: {},
    longRevealed: {},
    submitted: false,
    resultSummary: null,
    ...overrides,
  };
}

test('formatTimer formats sub-hour and multi-hour durations with zero padding', () => {
  assert.equal(formatTimer(0), '00:00');
  assert.equal(formatTimer(-10), '00:00');
  assert.equal(formatTimer(65.9), '01:05');
  assert.equal(formatTimer(3661), '1:01:01');
});

test('getCbtSectionTotal and getCbtSectionCap clamp caps to pool sizes', () => {
  const session = makeSession({ mcqChoiceCap: 10, shortChoiceCap: 1, longChoiceCap: 3 });
  assert.equal(getCbtSectionTotal(session, 'A'), 3);
  assert.equal(getCbtSectionTotal(session, 'B'), 2);
  assert.equal(getCbtSectionTotal(session, 'C'), 1);

  assert.equal(getCbtSectionCap(session, 'A'), 3);
  assert.equal(getCbtSectionCap(session, 'B'), 1);
  assert.equal(getCbtSectionCap(session, 'C'), 1);
});

test('ensureCbtSessionMetaPure initializes metadata, clamps indices, and resolves non-empty section', () => {
  const session = makeSession({
    mcqs: [],
    shortQuestions: [makeSubjective('s1', 2)],
    longQuestions: [],
    currentIndex: { A: 5, B: -2, C: 2 },
  });

  const resolved = ensureCbtSessionMetaPure(session, 'A');
  assert.equal(resolved, 'B');
  assert.equal(session.currentIndex?.A, 0);
  assert.equal(session.currentIndex?.B, 0);
  assert.equal(session.visited?.B[0], true);
  assert.equal(session.elapsedSec, 0);
});

test('isCbtQuestionAnsweredPure and getCbtSectionAttemptedCountPure account for MCQ, drafts, and OCR previews', () => {
  const session = makeSession({
    mcqAnswers: { 0: 2, 2: 1 },
    shortDrafts: { 0: '   ', 1: 'Gauss theorem states...' },
    longDrafts: {},
  });
  const previews = { short_0: 'data:image/png;base64,abc', long_0: 'data:image/png;base64,xyz' };

  assert.equal(isCbtQuestionAnsweredPure(session, 'A', 0), true);
  assert.equal(isCbtQuestionAnsweredPure(session, 'A', 1), false);
  assert.equal(isCbtQuestionAnsweredPure(session, 'B', 0), false);
  assert.equal(isCbtQuestionAnsweredPure(session, 'B', 0, previews), true);
  assert.equal(isCbtQuestionAnsweredPure(session, 'C', 0, previews), true);

  assert.equal(getCbtSectionAttemptedCountPure(session, 'A'), 2);
  assert.equal(getCbtSectionAttemptedCountPure(session, 'B'), 1);
  assert.equal(getCbtSectionAttemptedCountPure(session, 'B', previews), 2);
});

test('getCbtTileStatusPure and getCbtSectionCountsPure classify all five CBT palette states', () => {
  const session = makeSession({
    mcqs: [makeMcq('m1'), makeMcq('m2'), makeMcq('m3'), makeMcq('m4'), makeMcq('m5')],
    mcqAnswers: { 0: 1, 2: 3 },
    visited: { A: { 0: true, 1: true }, B: {}, C: {} },
    markedForReview: { A: { 2: true, 3: true }, B: {}, C: {} },
  });

  assert.equal(getCbtTileStatusPure(session, 'A', 0, 'A'), 'answered');
  assert.equal(getCbtTileStatusPure(session, 'A', 1, 'A'), 'not-answered');
  assert.equal(getCbtTileStatusPure(session, 'A', 2, 'A'), 'answered-marked');
  assert.equal(getCbtTileStatusPure(session, 'A', 3, 'A'), 'marked');
  assert.equal(getCbtTileStatusPure(session, 'A', 4, 'A'), 'not-visited');

  const counts = getCbtSectionCountsPure(session, 'A', 'A');
  assert.deepEqual(counts, {
    total: 5,
    answered: 1,
    notAnswered: 1,
    marked: 1,
    answeredMarked: 1,
    notVisited: 1,
  });
});

test('text, duration, half-mark, live-event, score-tier, timestamp, and cap stats helpers behave consistently', () => {
  assert.equal(countAnswerWords('   '), 0);
  assert.equal(countAnswerWords('Ohm law   states V = IR'), 6);

  assert.equal(formatDurationShort(42), '42s');
  assert.equal(formatDurationShort(125), '2m 05s');
  assert.equal(formatDurationShort(3720), '1h 02m');

  assert.equal(formatHalfMark(4.24), '4');
  assert.equal(formatHalfMark(4.3), '4.5');

  const hiUi = (en: string, hi: string) => hi;
  assert.deepEqual(getScoreTierMetaPure(85, hiUi), { cls: 'high', label: 'उत्कृष्ट' });
  assert.deepEqual(getScoreTierMetaPure(65, hiUi), { cls: 'mid', label: 'अच्छा' });
  assert.deepEqual(getScoreTierMetaPure(40, hiUi), { cls: 'low', label: 'सुधार आवश्यक' });

  const baseEntry: TestHistoryEntry = {
    id: 'h1',
    title: 'Weekly Live Mock',
    subjectId: 'physics',
    subjectHindi: 'भौतिक विज्ञान',
    mcqEarned: 4,
    mcqMax: 5,
    shortEarned: 2,
    shortMax: 4,
    longEarned: 5,
    longMax: 5,
    subjEarned: 7,
    subjMax: 9,
    percentage: 78,
    questionsAttempted: 7,
    correctCount: 4,
    wrongCount: 1,
    totalQuestions: 10,
    date: '2026-12-20',
  };

  assert.equal(isLiveHistoryEntry(baseEntry), true);
  assert.equal(
    isLiveHistoryEntry({ ...baseEntry, title: 'Chapter Practice', modeTag: 'practice', eventId: '' }),
    false,
  );
  assert.equal(formatHistoryTimestampPure(baseEntry, 'en'), '2026-12-20');

  const capStats = computeEntryCapStats(baseEntry);
  assert.deepEqual(capStats, {
    cC: 4,
    wC: 1,
    capTotal: 8,
    poolTotal: 10,
    mcqCap: 5,
    mcqAttempted: 5,
    attemptedItems: 7,
    capLeft: 1,
    rawPoolLeft: 3,
  });
});
