import test from 'node:test';
import assert from 'node:assert/strict';
import type { McqItem } from '@shared/types/appTypes';
import {
  buildTopicRecallQuestions,
  classifyQuestionRecallLevel,
  getAdaptiveRecallSeconds,
  getRecallLevelDisplay,
} from './topicRecallHelpers';

function makeMcq(id: string, question: string, questionEn = question): McqItem {
  return {
    id,
    year: '2025',
    question,
    questionEn,
    options: ['Opt 1', 'Opt 2', 'Opt 3', 'Opt 4'],
    correctIndex: 0,
    explanation: 'Explanation',
  };
}

test('getAdaptiveRecallSeconds scales timers by subject and difficulty level', () => {
  assert.equal(getAdaptiveRecallSeconds('physics', 'easy'), 20);
  assert.equal(getAdaptiveRecallSeconds('mathematics', 'moderate'), 30);
  assert.equal(getAdaptiveRecallSeconds('physics', 'hard'), 45);

  assert.equal(getAdaptiveRecallSeconds('chemistry', 'easy'), 15);
  assert.equal(getAdaptiveRecallSeconds('chemistry', 'moderate'), 25);
  assert.equal(getAdaptiveRecallSeconds('chemistry', 'hard'), 35);

  assert.equal(getAdaptiveRecallSeconds('biology', 'easy'), 12);
  assert.equal(getAdaptiveRecallSeconds('biology', 'moderate'), 18);
  assert.equal(getAdaptiveRecallSeconds('biology', 'hard'), 25);
});

test('getRecallLevelDisplay returns bilingual subject-specific badges', () => {
  assert.equal(getRecallLevelDisplay('physics', 'easy', true), 'Easy · Formula');
  assert.equal(getRecallLevelDisplay('physics', 'hard', false), 'कठिन · आंकिक');
  assert.equal(getRecallLevelDisplay('chemistry', 'moderate', true), 'Moderate · Mechanism');
  assert.equal(getRecallLevelDisplay('biology', 'hard', true), 'Hard · Assertion-Reason');
});

test('classifyQuestionRecallLevel detects assertion/numerical vs unit/definition vs slot fallback', () => {
  const hardMcq = makeMcq('1', 'Calculate the value of pH = 3.5 for the solution');
  const easyMcq = makeMcq('2', 'What is the SI unit of electric flux?');
  const neutralMcq = makeMcq('3', 'Which statement describes Lenz law polarity?');

  assert.equal(classifyQuestionRecallLevel(hardMcq, 'chemistry', 0), 'hard');
  assert.equal(classifyQuestionRecallLevel(easyMcq, 'physics', 2), 'easy');
  assert.equal(classifyQuestionRecallLevel(neutralMcq, 'physics', 0), 'easy');
  assert.equal(classifyQuestionRecallLevel(neutralMcq, 'physics', 1), 'moderate');
  assert.equal(classifyQuestionRecallLevel(neutralMcq, 'physics', 2), 'hard');
});

test('buildTopicRecallQuestions prioritizes topic-matching MCQs, deduplicates, and caps at 3 items', () => {
  const mcqs: McqItem[] = [
    makeMcq('q1', 'Unrelated question on thermodynamics entropy'),
    makeMcq('q2', 'Gauss theorem and electric flux through closed surface'),
    makeMcq('q2-dup', 'Gauss theorem and electric flux through closed surface'),
    makeMcq('q3', 'Calculate numerical electric flux for 10^9 N m^2 / C'),
    makeMcq('q4', 'SI unit of electric permittivity and Coulomb formula'),
  ];

  const items = buildTopicRecallQuestions(
    { id: 'physics' },
    { id: 1, mcqs, expected2027: undefined, definitions: [], importantFacts: [] },
    { index: 0, title: 'Gauss Theorem', plainText: 'Electric flux through a closed surface' },
    true,
  );

  // Strictly returns only the 2 genuinely matching MCQs (q2, q3) — never pads with unrelated q1/q4
  assert.equal(items.length, 2);
  assert.equal(items[0].mcq.id, 'q2');
  assert.ok(!items.some((item) => item.mcq.id === 'q2-dup'));
  assert.ok(!items.some((item) => item.mcq.id === 'q1'));
  assert.ok(items.every((item) => item.timeLimitSec > 0 && item.levelLabel.length > 0));
});

test('buildTopicRecallQuestions excludes unrelated MCQs tagged to different topics and handles stopwords', () => {
  const mcqs: McqItem[] = [
    {
      ...makeMcq('dipole-q', 'What is the SI unit and dimensional formula of electric dipole moment?'),
      topicId: 'physics-1-t11',
      topicCode: '1.11',
    },
    {
      ...makeMcq('cond-q', 'What is the conductivity of conductors and insulators?'),
      topicId: 'physics-1-t3',
      topicCode: '1.3',
    },
  ];

  const condItems = buildTopicRecallQuestions(
    { id: 'physics' },
    { id: 1, mcqs, expected2027: undefined, definitions: [], importantFacts: [] },
    {
      index: 2,
      title: '1.3 Conductors and Insulators',
      plainText: 'Conductors allow electric charges to move freely while insulators resist flow.',
      topicId: 'physics-1-t3',
      topicCode: '1.3',
    },
    true,
  );
  assert.equal(condItems.length, 1);
  assert.equal(condItems[0].mcq.id, 'cond-q');

  const noMatchItems = buildTopicRecallQuestions(
    { id: 'physics' },
    { id: 1, mcqs, expected2027: undefined, definitions: [], importantFacts: [] },
    {
      index: 0,
      title: '1.1 Introduction',
      plainText: 'Brief historical note about electrostatics.',
      topicId: 'physics-1-t1',
      topicCode: '1.1',
    },
    true,
  );
  assert.equal(noMatchItems.length, 0);
});

test('buildTopicRecallQuestions synthesizes fallback recall MCQs only from topic-matching definitions', () => {
  const items = buildTopicRecallQuestions(
    { id: 'biology' },
    {
      id: 4,
      mcqs: [],
      definitions: [
        { term: 'परागण', englishTerm: 'Pollination', definition: 'Transfer of pollen grains from anther to stigma' },
        { term: 'निषेचन', englishTerm: 'Fertilization', definition: 'Fusion of male and female gametes' },
      ],
      importantFacts: [],
    },
    { index: 1, title: 'Pollination', plainText: 'Transfer of pollen grains from anther to stigma' },
    false,
  );

  assert.equal(items.length, 1);
  assert.match(items[0].mcq.id, /^recall-syn-biology-4-1-/);
  assert.match(items[0].mcq.options[0], /Pollination/);
  assert.equal(items[0].mcq.options.length, 4);
  assert.equal(items[0].mcq.correctIndex, 0);
});
