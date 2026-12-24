import type { ChapterModel, McqItem, SubjectFull } from '@shared/types/appTypes';

export interface ChapterTopicSection {
  index: number;
  title: string;
  html: string;
  plainText: string;
  chapterId?: number;
  topicId?: string;
  topicCode?: string;
}

export type TopicRecallLevel = 'easy' | 'moderate' | 'hard';

export interface TopicRecallQuestionItem {
  mcq: McqItem;
  level: TopicRecallLevel;
  levelLabel: string;
  timeLimitSec: number;
}

const RECALL_STOPWORDS = new Set([
  // English general + exam filler
  'the', 'and', 'for', 'with', 'from', 'into', 'that', 'this', 'their', 'about',
  'between', 'based', 'basic', 'part', 'unit', 'chapter', 'ncert', 'bseb', 'class',
  'what', 'which', 'when', 'where', 'how', 'why', 'who', 'whose', 'does', 'are',
  'was', 'were', 'has', 'have', 'had', 'will', 'would', 'can', 'could', 'should',
  'may', 'might', 'not', 'all', 'any', 'both', 'each', 'more', 'most', 'other',
  'some', 'such', 'than', 'then', 'too', 'very', 'also', 'only', 'following',
  'value', 'find', 'given', 'two', 'three', 'one', 'first', 'second', 'main',
  'formula', 'dimensional', 'dimension', 'define', 'state', 'write', 'explain',
  'type', 'types', 'properties', 'property', 'law', 'introduction', 'overview',
  'example', 'examples', 'solved', 'exercise', 'final', 'summary', 'recap',
  'topic', 'section', 'question', 'questions', 'answer', 'correct', 'option',
  'true', 'false', 'equal', 'ratio', 'number', 'called', 'known', 'used',
  'due', 'body', 'point', 'space', 'free', 'case', 'form', 'placed', 'taken',
  'respectively', 'always', 'never', 'units', 'si',
  // Hindi general + exam filler
  'एवं', 'और', 'के', 'का', 'की', 'में', 'पर', 'से', 'को', 'द्वारा', 'एक', 'तथा',
  'है', 'हैं', 'था', 'थे', 'थी', 'होता', 'होती', 'होते', 'होगा', 'किया', 'जाता',
  'जाती', 'जाते', 'क्या', 'कौन', 'क्यों', 'कब', 'कहाँ', 'कैसे', 'कितना', 'कितने',
  'निम्न', 'निम्नलिखित', 'इसमें', 'इसके', 'उनके', 'लिए', 'साथ', 'अर्थात', 'यानी',
  'होने', 'करने', 'वाले', 'वाला', 'वाली', 'जब', 'तब', 'यदि', 'तो', 'यह', 'वह',
  'इस', 'उस', 'इन', 'उन', 'सभी', 'किसी', 'कोई', 'नहीं', 'मात्रक', 'विमा',
  'विमीय', 'सूत्र', 'मान', 'अध्याय', 'टॉपिक', 'भूमिका', 'परिचय', 'उदाहरण',
  'अभ्यास', 'प्रश्न', 'उत्तर', 'प्रकार', 'गुण', 'नियम', 'परिभाषा', 'सही',
  'बीच', 'दो', 'तीन', 'क्रमशः', 'रूप', 'अंतिम', 'हल', 'किए', 'गए', 'तुलना',
  // Urdu filler
  'اور', 'کے', 'کی', 'کا', 'میں', 'پر', 'سے', 'کو', 'ہے', 'ہیں', 'تھا', 'تھے',
  'ایک', 'یہ', 'وہ', 'اس', 'ان', 'کیا', 'کون', 'کیوں', 'کیسے', 'نہیں', 'ہوتا',
  'ہوتی', 'والا', 'والی', 'مندرجہ', 'ذیل', 'سبق', 'تعارف', 'مثال', 'سوال', 'جواب',
]);

function stripHtmlTags(raw: string): string {
  return String(raw || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeTokenText(raw: string): string[] {
  return stripHtmlTags(raw)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 3 && !RECALL_STOPWORDS.has(w));
}

function extractSectionCode(raw: string): string {
  const m = String(raw || '').match(/\b(\d+\.\d+)\b/);
  return m ? m[1] : '';
}

function isParentCodeMatch(itemCode: string, targetCode: string): boolean {
  if (!itemCode || !targetCode) return false;
  return itemCode === targetCode || itemCode.startsWith(`${targetCode}.`);
}

function topicRootCode(code: string): string {
  const parts = String(code || '').trim().split('.');
  return parts.length >= 2 ? `${parts[0]}.${parts[1]}` : '';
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

/**
 * Scores a single MCQ strictly for relevance to a specific chapter topic section.
 * Returns 0 when the question does not genuinely relate to the topic (never pads with random items).
 */
export function scoreMcqForTopic(
  mcq: McqItem,
  topic: Pick<ChapterTopicSection, 'title' | 'plainText' | 'topicId' | 'topicCode'>,
): number {
  const targetCode = (topic.topicCode || extractSectionCode(topic.title)).trim();
  const targetTopicId = (topic.topicId || '').trim();

  const itemTopicId = (mcq.topicId || '').trim();
  const itemSubTopicId = (mcq.subTopicId || '').trim();
  const itemCode = (mcq.topicCode || '').trim();
  const itemRootCode = topicRootCode(itemCode);

  const titleTokens = Array.from(new Set(normalizeTokenText(topic.title)));
  const bodyTokens = Array.from(new Set(normalizeTokenText(topic.plainText.slice(0, 600)))).filter(
    (w) => !titleTokens.includes(w),
  );

  const qHay = stripHtmlTags(`${mcq.question || ''} ${mcq.questionEn || ''}`).toLowerCase();
  const optExplHay = stripHtmlTags(
    `${(mcq.options || []).join(' ')} ${(mcq.optionsEn || []).join(' ')} ${mcq.explanation || ''} ${mcq.explanationEn || ''}`,
  ).toLowerCase();
  const fullHay = `${qHay} ${optExplHay}`;

  let titleHits = 0;
  let titleScore = 0;
  for (const w of titleTokens) {
    if (qHay.includes(w)) {
      titleHits += 1;
      titleScore += w.length >= 6 ? 6 : 4;
    } else if (optExplHay.includes(w)) {
      titleHits += 1;
      titleScore += w.length >= 6 ? 3 : 2;
    }
  }

  let bodyScore = 0;
  let bodyHits = 0;
  for (const w of bodyTokens) {
    if (w.length < 4) continue;
    if (qHay.includes(w)) {
      bodyHits += 1;
      bodyScore += w.length >= 7 ? 3 : 2;
    } else if (optExplHay.includes(w)) {
      bodyHits += 1;
      bodyScore += 1;
    }
  }

  // Exact taxonomy ID / code alignment
  const exactIdMatch = Boolean(
    targetTopicId &&
      (itemTopicId === targetTopicId ||
        itemSubTopicId === targetTopicId ||
        itemTopicId.startsWith(`${targetTopicId}-`)),
  );
  const exactCodeMatch = Boolean(targetCode && isParentCodeMatch(itemCode, targetCode));

  // If the MCQ is explicitly tagged to a DIFFERENT numbered topic in the chapter,
  // exclude it unless it strongly matches this topic's title words (handles legacy mis-tags).
  const hasExplicitDifferentTag = Boolean(
    (targetTopicId && itemTopicId && !exactIdMatch && itemTopicId.includes('-t')) ||
      (targetCode && itemRootCode && !exactCodeMatch),
  );

  if (exactIdMatch || exactCodeMatch) {
    // Only trust an exact tag if there is no hard contradiction (or when title has no discriminative tokens)
    return 100 + (exactCodeMatch ? 20 : 0) + titleScore + bodyScore;
  }

  if (hasExplicitDifferentTag) {
    // Require strong title overlap to recover from mis-tagged legacy items
    if (titleHits >= 2 || titleScore >= 6) {
      return titleScore + bodyScore;
    }
    return 0;
  }

  // Untagged / legacy question: require real topic overlap (never match noise or score 0)
  if (titleScore >= 4) return titleScore + bodyScore;
  if (titleHits >= 1 && bodyScore >= 4) return titleScore + bodyScore;
  if (bodyHits >= 3 && bodyScore >= 6) return bodyScore;
  if (bodyHits >= 2 && bodyScore >= 5) {
    const rawBodyWords = normalizeTokenText(topic.plainText.slice(0, 600)).filter((w) => w.length >= 4);
    for (let i = 0; i < rawBodyWords.length - 1; i++) {
      const phrase = `${rawBodyWords[i]} ${rawBodyWords[i + 1]}`;
      if (qHay.includes(phrase)) return bodyScore;
    }
  }
  // Also allow full phrase match of a distinctive multi-char topic term
  if (titleTokens.length === 1 && titleTokens[0].length >= 5 && fullHay.includes(titleTokens[0])) {
    return 6;
  }
  return 0;
}

export function buildTopicRecallQuestions(
  sub: Pick<SubjectFull, 'id'>,
  ch: Pick<ChapterModel, 'id' | 'mcqs' | 'expected2027' | 'definitions' | 'importantFacts'>,
  topic: Pick<ChapterTopicSection, 'index' | 'title' | 'plainText' | 'topicId' | 'topicCode'>,
  useEn: boolean,
): TopicRecallQuestionItem[] {
  const pool: McqItem[] = [...(ch.mcqs || []), ...(ch.expected2027?.mcqs || [])];

  const scored = pool
    .map((m, idx) => ({ m, score: scoreMcqForTopic(m, topic), idx }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.idx - b.idx);

  const chosen: McqItem[] = [];
  const seenQ = new Set<string>();
  for (const item of scored) {
    const key = stripHtmlTags(item.m.question || item.m.questionEn || '').toLowerCase().slice(0, 72);
    if (!key || seenQ.has(key)) continue;
    seenQ.add(key);
    chosen.push(item.m);
    if (chosen.length >= 3) break;
  }

  // Fallback synthesis ONLY from definitions that genuinely match THIS topic (never random definitions)
  if (chosen.length < 2 && ch.definitions?.length) {
    const defs = ch.definitions;
    const topicTokens = new Set(normalizeTokenText(`${topic.title} ${topic.plainText.slice(0, 400)}`));
    const matchingDefs = defs
      .map((d, i) => {
        const hay = `${d.term || ''} ${d.englishTerm || ''} ${d.definition || ''}`.toLowerCase();
        let s = 0;
        topicTokens.forEach((w) => {
          if (w.length >= 4 && hay.includes(w)) s += w.length >= 6 ? 3 : 2;
        });
        return { d, i, s };
      })
      .filter((entry) => entry.s >= 2)
      .sort((a, b) => b.s - a.s || a.i - b.i);

    for (const entry of matchingDefs) {
      if (chosen.length >= 2) break;
      const d = entry.d;
      const distractors = defs
        .filter((_, j) => j !== entry.i)
        .slice(0, 3)
        .map((x) => `${x.term} (${x.englishTerm})`);
      while (distractors.length < 3) distractors.push(`NCERT Concept ${distractors.length + 1}`);
      chosen.push({
        id: `recall-syn-${sub.id}-${ch.id}-${topic.index}-${entry.i}`,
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
