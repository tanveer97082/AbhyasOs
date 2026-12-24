import assert from 'node:assert/strict';
import test from 'node:test';

import {
  chapterCompletionKey,
  containsUrduScript,
  defaultAnalytics,
  getWeakestChapterGroups,
  loadDailyTargetPlan,
  questionBookmarkKey,
  sanitizeEnabledSubjects,
} from './localStorageService';
import type { AttemptRecord } from '@shared/utils/examPackUiShared';

function stubBrowserGlobals(store: Record<string, string> = {}) {
  const localStorageStub = {
    getItem: (k: string) => (k in store ? store[k] : null),
    setItem: (k: string, v: string) => {
      store[k] = String(v);
    },
    removeItem: (k: string) => {
      delete store[k];
    },
  };
  (globalThis as unknown as { localStorage: typeof localStorageStub }).localStorage = localStorageStub;
}

test('chapterCompletionKey and questionBookmarkKey produce stable deterministic keys', () => {
  assert.equal(chapterCompletionKey('physics', 4), 'physics:4');
  const k1 = questionBookmarkKey('biology', 'mcq', 'What is ATP?  ');
  const k2 = questionBookmarkKey('biology', 'mcq', '  What is ATP?');
  const k3 = questionBookmarkKey('biology', 'short', 'What is ATP?');
  assert.equal(k1, k2);
  assert.notEqual(k1, k3);
  assert.match(k1, /^biology_mcq_/);
});

test('containsUrduScript detects Arabic/Urdu codepoints cleanly', () => {
  assert.equal(containsUrduScript('سبق نمبر 1'), true);
  assert.equal(containsUrduScript('विद्युत आवेश'), false);
  assert.equal(containsUrduScript('Electric Charge'), false);
  assert.equal(containsUrduScript(''), false);
});

test('sanitizeEnabledSubjects filters invalid IDs and enforces class scope', () => {
  const cleaned12 = sanitizeEnabledSubjects(['physics', 'physics', 'biologycb11', 'invalid_id'], 'hindi', '12', 'CBSE');
  assert.deepEqual(cleaned12, ['physics']);

  const cleanedUrdu = sanitizeEnabledSubjects([], 'urdu', '11', 'BSEB');
  assert.equal(cleanedUrdu.includes('urdubseb11'), true);
  assert.equal(cleanedUrdu.includes('physicsbseb11'), true);
});

test('getWeakestChapterGroups ranks weakest accuracy first across attempted questions', () => {
  const attempts: AttemptRecord[] = [
    {
      id: 'a1',
      subject: 'Physics',
      subjectId: 'physics',
      chapterId: 1,
      chapterTitle: 'Electrostatics',
      attempted: true,
      correct: false,
      scope: 'board',
      source: 'chapterwise',
      ts: 1,
    },
    {
      id: 'a2',
      subject: 'Physics',
      subjectId: 'physics',
      chapterId: 1,
      chapterTitle: 'Electrostatics',
      attempted: true,
      correct: false,
      scope: 'board',
      source: 'boardtest',
      ts: 2,
    },
    {
      id: 'a3',
      subject: 'Chemistry',
      subjectId: 'chemistry',
      chapterId: 2,
      chapterTitle: 'Solutions',
      attempted: true,
      correct: true,
      scope: 'NEET',
      source: 'mock',
      ts: 3,
    },
    {
      id: 'a4',
      subject: 'Biology',
      subjectId: 'biology',
      chapterId: 3,
      chapterTitle: 'Genetics',
      attempted: false,
      correct: false,
      scope: 'NEET',
      source: 'mock',
      ts: 4,
    },
  ];

  const allWeak = getWeakestChapterGroups(attempts, 'all');
  assert.equal(allWeak.length, 2);
  assert.equal(allWeak[0].subjectId, 'physics');
  assert.equal(allWeak[0].acc, 0);
  assert.equal(allWeak[1].subjectId, 'chemistry');
  assert.equal(allWeak[1].acc, 100);

  const neetOnly = getWeakestChapterGroups(attempts, 'NEET');
  assert.equal(neetOnly.length, 1);
  assert.equal(neetOnly[0].subjectId, 'chemistry');
});

test('loadDailyTargetPlan sanitizes malformed storage and respects fallback pace preset', () => {
  stubBrowserGlobals({});
  const topper = loadDailyTargetPlan(60);
  assert.equal(topper.questionsGoal, 60);
  assert.equal(topper.pacePreset, 'topper');

  stubBrowserGlobals({
    bseb_daily_target_plan_v1: JSON.stringify({
      chaptersGoal: 99,
      cardsGoal: 20,
      questionsGoal: 40,
      practiceLayer: 2,
      pacePreset: 'sprint',
    }),
  });
  const loaded = loadDailyTargetPlan(25);
  assert.equal(loaded.chaptersGoal, 1);
  assert.equal(loaded.cardsGoal, 20);
  assert.equal(loaded.questionsGoal, 40);
  assert.equal(loaded.practiceLayer, 2);
  assert.equal(loaded.pacePreset, 'sprint');

  const analytics = defaultAnalytics();
  assert.deepEqual(analytics.history, []);
  assert.equal(analytics.streakDays, 1);
});
