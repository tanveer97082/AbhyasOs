import type { ChapterModel, McqItem, SubjectFull } from '@shared/types/appTypes';

export interface ChapterTopicSection {
  index: number;
  title: string;
  html: string;
  plainText: string;
  chapterId?: number;
}

export type TopicRecallLevel = 'easy' | 'moderate' | 'hard';

export interface TopicRecallQuestionItem {
  mcq: McqItem;
  level: TopicRecallLevel;
  levelLabel: string;
  timeLimitSec: number;
}

export function getAdaptiveRecallSeconds(subjectId: string, level: TopicRecallLevel): number {
  if (subjectId === 'physics' || subjectId === 'mathematics') {
    return level === 'easy' ? 20 : level === 'moderate' ? 30 : 45;
  }
  if (subjectId === 'chemistry') {
    return level === 'easy' ? 15 : level === 'moderate' ? 25 : 35;
  }
  return level === 'easy' ? 12 : level === 'moderate' ? 18 : 25;
}

export function getRecallLevelDisplay(subjectId: string, level: TopicRecallLevel, useEn: boolean): string {
  if (subjectId === 'physics' || subjectId === 'mathematics') {
    if (level === 'easy') return useEn ? 'Easy · Formula' : 'सरल · सूत्र';
    if (level === 'moderate') return useEn ? 'Moderate · Conceptual' : 'मध्यम · अवधारणा';
    return useEn ? 'Hard · Numerical' : 'कठिन · आंकिक';
  }
  if (subjectId === 'chemistry') {
    if (level === 'easy') return useEn ? 'Easy · Fact' : 'सरल · तथ्य';
    if (level === 'moderate') return useEn ? 'Moderate · Mechanism' : 'मध्यम · क्रियाविधि';
    return useEn ? 'Hard · Numerical' : 'कठिन · आंकिक';
  }
  if (level === 'easy') return useEn ? 'Easy · Direct NCERT' : 'सरल · सीधा NCERT';
  if (level === 'moderate') return useEn ? 'Moderate · Statement' : 'मध्यम · कथन';
  return useEn ? 'Hard · Assertion-Reason' : 'कठिन · अभिकथन-कारण';
}

export function classifyQuestionRecallLevel(
  mcq: McqItem,
  subjectId: string,
  slotIdx: number,
): TopicRecallLevel {
  const txt = `${mcq.question || ''} ${mcq.questionEn || ''} ${(mcq.options || []).join(' ')}`.toLowerCase();
  if (
    /assertion|reason|अभिकथन|कारण|calculate|numerical|find the value|यदि .* तो|मान ज्ञात|10\^|10⁻|10⁹|μc|m\/s|mol\/l|ph =/.test(
      txt,
    )
  ) {
    return 'hard';
  }
  if (
    /si unit|si मात्रक|विमा|dimension|formula|सूत्र|definition|परिभाषा|father of|जनक|discovered|खोज/.test(txt)
  ) {
    return 'easy';
  }
  if (subjectId === 'physics' || subjectId === 'mathematics' || subjectId === 'chemistry') {
    return slotIdx === 0 ? 'easy' : slotIdx === 1 ? 'moderate' : 'hard';
  }
  return slotIdx === 0 ? 'easy' : slotIdx === 1 ? 'moderate' : 'hard';
}

export function buildTopicRecallQuestions(
  sub: Pick<SubjectFull, 'id'>,
  ch: Pick<ChapterModel, 'id' | 'mcqs' | 'expected2027' | 'definitions' | 'importantFacts'>,
  topic: Pick<ChapterTopicSection, 'index' | 'title' | 'plainText'>,
  useEn: boolean,
): TopicRecallQuestionItem[] {
  const pool: McqItem[] = [...(ch.mcqs || []), ...(ch.expected2027?.mcqs || [])];
  const topicWords = `${topic.title} ${topic.plainText.slice(0, 500)}`
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);
  const wordSet = new Set(topicWords);

  const scored = pool.map((m, i) => {
    const qStr = `${m.question || ''} ${m.questionEn || ''} ${(m.options || []).join(' ')} ${m.explanation || ''}`.toLowerCase();
    let score = 0;
    wordSet.forEach((w) => {
      if (qStr.includes(w)) score += w.length >= 5 ? 3 : 1;
    });
    // Slight rotational offset per topic so consecutive topics pull distinct questions
    const rotBonus = ((i + topic.index * 3) % Math.max(1, pool.length)) === 0 ? 1 : 0;
    return { m, score: score + rotBonus, idx: i };
  });

  scored.sort((a, b) => b.score - a.score || a.idx - b.idx);

  const chosen: McqItem[] = [];
  const seenQ = new Set<string>();
  for (const item of scored) {
    const key = (item.m.question || item.m.questionEn || '').slice(0, 60);
    if (seenQ.has(key)) continue;
    seenQ.add(key);
    chosen.push(item.m);
    if (chosen.length >= 3) break;
  }

  // Fallback synthesis from definitions / facts if chapter has fewer than 2 MCQs
  if (chosen.length < 2 && (ch.definitions?.length || ch.importantFacts?.length)) {
    const defs = ch.definitions || [];
    for (let i = 0; i < defs.length && chosen.length < 2; i++) {
      const d = defs[i];
      const distractors = defs
        .filter((_, j) => j !== i)
        .slice(0, 3)
        .map((x) => `${x.term} (${x.englishTerm})`);
      while (distractors.length < 3) distractors.push(`NCERT Concept ${distractors.length + 1}`);
      chosen.push({
        id: `recall-syn-${sub.id}-${ch.id}-${topic.index}-${i}`,
        year: 'NCERT Recall',
        type: 'mcq',
        question: `निम्न परिभाषा किस पद से संबंधित है: "${d.definition.slice(0, 110)}"?`,
        questionEn: `Which NCERT concept matches: "${d.definition.slice(0, 110)}"?`,
        options: [`${d.term} (${d.englishTerm})`, ...distractors],
        optionsEn: [`${d.englishTerm || d.term}`, ...distractors],
        correctIndex: 0,
        explanation: `${d.term}: ${d.definition}`,
        explanationEn: `${d.englishTerm || d.term}: ${d.definition}`,
      });
    }
  }

  return chosen.slice(0, 3).map((mcq, slotIdx) => {
    const level = classifyQuestionRecallLevel(mcq, sub.id, slotIdx);
    return {
      mcq,
      level,
      levelLabel: getRecallLevelDisplay(sub.id, level, useEn),
      timeLimitSec: getAdaptiveRecallSeconds(sub.id, level),
    };
  });
}
