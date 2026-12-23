// Quick Revision studio helpers extracted from src/main.ts (main.ts module
// split 2.2, docs/MAIN-TS-MODULE-SPLIT-PLAN.md). Function bodies are moved
// verbatim; every shell dependency arrives through RevisionStudioDeps.
// Eager import on purpose: delegated bindings in main.ts and the revision tab
// call these. Speech playback stays in ./speechTts.ts.
import type { ChapterModel, MatchPairItem, MatchRoundState, McqItem, SubTopicRouteMeta, SubjectFull, SubjectiveItem } from '@shared/types/appTypes';
import type { DiagramQuizEntry } from '@shared/data/examMasteryTools';
import { extractChapterSvgDiagrams, getNextReviewBadge } from '@shared/data/examMasteryTools';
import type { SubjectiveRubricResult } from '@shared/data/examCalendarData';
import { esc, escMath, sanitizeMathText } from '@shared/utils/mathSanitizer';
import { isUrduSubjectId } from '@shared/utils/subjectScopeShared';
import { hashStr, resolveMcqExplanation, resolveMcqOptions, resolveMcqQuestion, seededShuffle } from '@shared/utils/bsebBlueprint';
import { filterItemsByTopicScope, matchExactNcertSubTopic, prioritizeItemsByTopicScope } from '@shared/data/topicTaxonomyTools';
import { getChapterTopicListShared, inferTopicForTextShared } from '@shared/utils/topicInferenceShared';
import { renderCardPrevNextBarHtml, renderFlashcardAntiRepeatBarHtml } from '@shared/utils/revisionUiShared';
import { containsUrduScript } from './storage/settingsStore';
import { saveQuickRevState, stopQrSprintTimer } from '../ui/revisionPage';
import type { AppState, RevisionStudioShellFns } from '../main';

export type RevisionStudioState = Pick<
  AppState,
  | 'customFlashcards'
  | 'practiceExtraBank'
  | 'qrAutoPlayHandle'
  | 'qrAutoPlayIdx'
  | 'qrAutoPlayRunning'
  | 'qrAutoPlaySpeedMs'
  | 'qrAutoPlayVoice'
  | 'qrBioDefsOnly'
  | 'qrCardFlipped'
  | 'qrCardIdx'
  | 'qrChapterId'
  | 'qrDiagramWholeSubject'
  | 'qrFcFilter'
  | 'qrFcSearch'
  | 'qrFcShuffleSeed'
  | 'qrMatch'
  | 'qrMode'
  | 'qrSelectedChapters'
  | 'qrSelectedSubTopicIds'
  | 'qrSelectedTopicIds'
  | 'qrSprint'
  | 'qrSprintHandle'
  | 'qrSubjectId'
  | 'quickRev'
  | 'settings'
  | 'subjectCache'
  | 'subjectsIndex'
  | 'tab'
  | 'topicTaxonomy'
  | 'ttsActiveSource'
  | 'ttsPlaying'
>;

export interface RevisionStudioDeps extends RevisionStudioShellFns {
  state: RevisionStudioState;
}

export function resolveQuestionSubTopic(deps: RevisionStudioDeps,
  subjectId: string,
  chapterId: number,
  questionText: string,
  useEn: boolean,
): {
  subTopicId: string;
  subTopicCode: string;
  subTopicLabel: string;
  unitLabel: string;
  chapterTitle: string;
} {
  const { state } = deps;
  const cid = chapterId || 1;
  const subSummary = state.subjectsIndex.find((s) => s.id === subjectId);
  const chSummary = subSummary?.chapterSummaries.find((c) => c.id === cid);
  const fullSub = state.subjectCache.get(subjectId);
  const chObj = fullSub?.chapters.find((c) => c.id === cid);
  const unitLabel = chSummary?.unitLabel || chObj?.unitLabel || '';
  const chapterTitle =
    (useEn ? chSummary?.titleEnglish || chObj?.titleEnglish : chSummary?.titleHindi || chObj?.titleHindi) ||
    chSummary?.titleHindi ||
    `Chapter ${cid}`;
  const matched = matchExactNcertSubTopic(state.topicTaxonomy, subjectId, cid, questionText, useEn, chObj);
  if (matched) {
    return {
      subTopicId: matched.id,
      subTopicCode: matched.code,
      subTopicLabel: matched.label,
      unitLabel,
      chapterTitle,
    };
  }
  return {
    subTopicId: `${subjectId}_c${cid}_general`,
    subTopicCode: `${cid}.1`,
    subTopicLabel: `${cid}.1 ${chapterTitle}`,
    unitLabel,
    chapterTitle,
  };
}

export function recordQuickRevMistake(deps: RevisionStudioDeps,
  subjectId: string,
  chapterId: number,
  m: McqItem,
  meta?: SubTopicRouteMeta,
): void {
  const { state, useEnglishFor } = deps;
  if (!m || !m.question) return;
  const cid = chapterId || m.chapterId || 1;
  const id = `${subjectId}_${cid}_${hashStr(m.question.slice(0, 80))}`;
  const resolved = meta?.subTopicLabel
    ? meta
    : resolveQuestionSubTopic(deps, subjectId, cid, `${m.question} ${m.questionEn || ''}`, useEnglishFor(subjectId));
  state.quickRev.mistakes = state.quickRev.mistakes.filter((x) => x.id !== id);
  state.quickRev.mistakes.unshift({
    id,
    subjectId,
    chapterId: cid,
    kind: 'mcq',
    question: m.question,
    questionEn: m.questionEn,
    options: m.options || [],
    optionsEn: m.optionsEn,
    correctIndex: m.correctIndex,
    explanation: m.explanation,
    explanationEn: m.explanationEn,
    subTopicId: resolved.subTopicId,
    subTopicCode: resolved.subTopicCode,
    subTopicLabel: resolved.subTopicLabel,
    unitLabel: resolved.unitLabel,
    year: m.year,
    missedAt: Date.now(),
  });
  state.quickRev.mistakes = state.quickRev.mistakes.slice(0, 80);
  saveQuickRevState(state.quickRev);
}

export function recordSubjectiveMistake(deps: RevisionStudioDeps,
  subjectId: string,
  chapterId: number,
  q: SubjectiveItem,
  kind: 'short' | 'long',
  graded: SubjectiveRubricResult,
  meta?: SubTopicRouteMeta,
): void {
  const { state, useEnglishFor } = deps;
  if (!q || !q.question) return;
  const cid = chapterId || q.chapterId || 1;
  const id = `subj_${kind}_${subjectId}_${cid}_${hashStr(q.question.slice(0, 80))}`;
  const resolved = meta?.subTopicLabel
    ? meta
    : resolveQuestionSubTopic(deps, subjectId, cid, `${q.question} ${q.questionEn || ''}`, useEnglishFor(subjectId));
  state.quickRev.mistakes = state.quickRev.mistakes.filter((x) => x.id !== id);
  state.quickRev.mistakes.unshift({
    id,
    subjectId,
    chapterId: cid,
    kind,
    question: q.question,
    questionEn: q.questionEn,
    options: [],
    correctIndex: -1,
    modelPoints: q.answerPoints || (q.answer ? [q.answer] : []),
    modelPointsEn: q.answerPointsEn || (q.answerEn ? [q.answerEn] : undefined),
    missedPoints: graded.missedPoints.slice(0, 6),
    awardedScore: graded.score,
    maxMarks: graded.maxMarks,
    subTopicId: resolved.subTopicId,
    subTopicCode: resolved.subTopicCode,
    subTopicLabel: resolved.subTopicLabel,
    unitLabel: resolved.unitLabel,
    year: q.year,
    missedAt: Date.now(),
  });
  state.quickRev.mistakes = state.quickRev.mistakes.slice(0, 80);
  saveQuickRevState(state.quickRev);
}

export function clearQuickRevMistake(deps: RevisionStudioDeps, id: string): void {
  const { state } = deps;
  const before = state.quickRev.mistakes.length;
  state.quickRev.mistakes = state.quickRev.mistakes.filter((x) => x.id !== id);
  if (state.quickRev.mistakes.length !== before) saveQuickRevState(state.quickRev);
}

export interface QrFlashcard {
  id: string;
  tag: string;
  front: string;
  back: string;
  chapterId?: number;
  topic?: string;
  isBioDef?: boolean;
  subTopicCode?: string;
}

export interface QrTrueFalseItem {
  id: string;
  chapterId: number;
  topic: string;
  statement: string;
  isTrue: boolean;
  explanation: string;
}

export interface QrFillBlankItem {
  id: string;
  chapterId: number;
  topic: string;
  prompt: string;
  answer: string;
  choices: string[];
  hint: string;
}

export function getQrActiveChapters(deps: RevisionStudioDeps, fullSub?: SubjectFull): ChapterModel[] {
  const { state } = deps;
  if (!fullSub || !fullSub.chapters.length) return [];
  if (state.qrSelectedChapters.size > 0) {
    const list = fullSub.chapters.filter((c) => state.qrSelectedChapters.has(c.id));
    if (list.length > 0) return list;
  }
  const single = fullSub.chapters.find((c) => c.id === state.qrChapterId) || fullSub.chapters[0];
  return single ? [single] : [];
}

export const diagramEntriesCache = new Map<string, DiagramQuizEntry[]>();

/**
 * Diagram Lab scope: by default every chapter of the whole subject is included,
 * so all NCERT diagrams are browsable. An explicit chapter selection narrows it,
 * unless the "Whole Subject" chip is active.
 */
export function getDiagramEntriesForCurrentScope(deps: RevisionStudioDeps, useEn: boolean): DiagramQuizEntry[] {
  const { state } = deps;
  const sub = state.subjectCache.get(state.qrSubjectId);
  if (!sub) return [];
  const selected =
    state.qrSelectedChapters.size > 0
      ? sub.chapters.filter((c) => state.qrSelectedChapters.has(c.id))
      : [];
  const chapters = state.qrDiagramWholeSubject || selected.length === 0 ? sub.chapters : selected;
  const cacheKey = `${state.qrSubjectId}|${useEn ? 'en' : 'hi'}|${chapters.map((c) => c.id).join(',')}`;
  const cached = diagramEntriesCache.get(cacheKey);
  if (cached) return cached;
  const entries = extractChapterSvgDiagrams(state.qrSubjectId, chapters, useEn);
  diagramEntriesCache.set(cacheKey, entries);
  return entries;
}

export function getChapterTopicList(deps: RevisionStudioDeps, chapter: ChapterModel, useEn: boolean, subjectIdOverride?: string): string[] {
  const { state } = deps;
  const sid = subjectIdOverride || state.qrSubjectId;
  return getChapterTopicListShared(
    chapter,
    useEn,
    state.topicTaxonomy,
    sid,
    { sanitizeMathText },
    { includeCode: true, sanitizeHeadings: true },
  );
}

export function inferTopicForText(deps: RevisionStudioDeps,
  chapter: ChapterModel,
  text: string,
  useEn: boolean,
  fallbackIdx = 0,
  subjectIdOverride?: string,
): string {
  const { state } = deps;
  const sid = subjectIdOverride || state.qrSubjectId;
  return inferTopicForTextShared(
    chapter,
    text,
    useEn,
    { topicTaxonomy: state.topicTaxonomy, subjectId: sid, fallbackIdx },
    { sanitizeMathText },
    { includeCode: true, sanitizeHeadings: true },
  );
}

export function topicStatKey(deps: RevisionStudioDeps, subjectId: string, chapterId: number, topic: string): string {
  return `${subjectId}::${chapterId}::${topic.toLowerCase().trim()}`;
}

export function recordTopicAttempt(deps: RevisionStudioDeps,
  subjectId: string,
  chapterId: number,
  topic: string,
  isCorrect: boolean,
  meta?: SubTopicRouteMeta & { lastSource?: 'mcq' | 'short' | 'long' | 'rev' },
): void {
  const { state } = deps;
  const cleanTopic = (topic || '').trim();
  if (!cleanTopic) return;
  const key = topicStatKey(deps, subjectId, chapterId, cleanTopic);
  const prev = state.quickRev.topicStats[key] || {
    subjectId,
    chapterId,
    topic: cleanTopic,
    subTopicId: meta?.subTopicId,
    subTopicCode: meta?.subTopicCode,
    unitLabel: meta?.unitLabel,
    correct: 0,
    total: 0,
    errors: 0,
    lastSource: meta?.lastSource || 'rev',
    lastSeenMs: 0,
  };
  prev.total += 1;
  if (isCorrect) {
    prev.correct += 1;
  } else {
    prev.errors = (typeof prev.errors === 'number' ? prev.errors : Math.max(0, prev.total - 1 - prev.correct)) + 1;
  }
  if (meta?.subTopicId) prev.subTopicId = meta.subTopicId;
  if (meta?.subTopicCode) prev.subTopicCode = meta.subTopicCode;
  if (meta?.unitLabel) prev.unitLabel = meta.unitLabel;
  if (meta?.lastSource) prev.lastSource = meta.lastSource;
  prev.lastSeenMs = Date.now();
  state.quickRev.topicStats[key] = prev;
  saveQuickRevState(state.quickRev);
}

export function buildWebMultiChapterFlashcards(deps: RevisionStudioDeps, subjectId: string, chapters: ChapterModel[], topicFilter = ''): QrFlashcard[] {
  const { getSeenTimestamp, sortByAntiRepetition, state, useEnglishFor } = deps;
  const isUrdu = isUrduSubjectId(subjectId);
  const useEn = useEnglishFor(subjectId);
  const cards: QrFlashcard[] = [];
  const seenFronts = new Set<string>();
  const multi = chapters.length > 1;
  const defLimit = multi ? 8 : 20;
  const factLimit = multi ? 6 : 12;
  const e27Limit = multi ? 4 : 6;
  const mcqLimit = multi ? 6 : 12;

  const pushCard = (c: QrFlashcard) => {
    const key = `${c.chapterId || 0}::${c.front.trim().toLowerCase().slice(0, 72)}`;
    if (!c.front.trim() || !c.back.trim() || seenFronts.has(key)) return;
    seenFronts.add(key);
    cards.push(c);
  };

  const chIdSet = new Set(chapters.map((c) => c.id));
  const extraBank = state.practiceExtraBank[subjectId];

  // Dedicated Biology NCERT Definitions & Terms Deck (100% curated + chapter definitions)
  if (subjectId === 'biology' && state.qrBioDefsOnly) {
    const bioDefs = extraBank?.bioDefinitions || [];
    bioDefs.forEach((bd) => {
      if (chIdSet.size > 0 && bd.chapterId && !chIdSet.has(bd.chapterId)) return;
      const front = useEn && bd.frontEn ? bd.frontEn : bd.frontHi;
      const back = useEn && bd.backEn ? bd.backEn : bd.backHi;
      const topic = (useEn ? bd.topicEn : bd.topicHi) || bd.topicHi || '';
      pushCard({
        id: bd.id,
        tag: `🧬 ${useEn ? 'Bio NCERT Term' : 'जीव विज्ञान NCERT परिभाषा'}${bd.chapterId ? ` · Ch ${bd.chapterId}` : ''}${bd.topicCode ? ` (${bd.topicCode})` : ''}`,
        front,
        back,
        chapterId: bd.chapterId,
        topic,
        isBioDef: true,
        subTopicCode: bd.topicCode,
      });
    });
    chapters.forEach((chapter) => {
      (chapter.definitions || []).forEach((d, i) => {
        if (!d || !d.term || !d.definition) return;
        const topic = inferTopicForText(deps, chapter, `${d.term} ${d.definition}`, useEn, i);
        pushCard({
          id: `bio_def_c${chapter.id}_${i}`,
          tag: `🧬 Ch ${chapter.id} · ${topic}`,
          front: useEn && d.englishTerm ? `${d.englishTerm} (${d.term})` : d.englishTerm ? `${d.term} (${d.englishTerm})` : d.term,
          back: d.definition,
          chapterId: chapter.id,
          topic,
          isBioDef: true,
        });
      });
    });
  } else {
    state.customFlashcards
      .filter((cf) => cf.subjectId === subjectId && (chIdSet.size === 0 || chIdSet.has(cf.chapterId)))
      .forEach((cf) => {
        pushCard({
          id: cf.id,
          tag: `📷 ${useEn ? 'Personal Snap Card' : 'मेरा स्नैप कार्ड'} · Ch ${cf.chapterId}`,
          front: cf.front,
          back: cf.back,
          chapterId: cf.chapterId,
          topic: 'Personal Snap Note',
        });
      });

    // Include expanded PCBM topic-mapped flashcards from practice_bank/*.json
    if (extraBank && Array.isArray(extraBank.flashcards)) {
      extraBank.flashcards.forEach((bf) => {
        if (chIdSet.size > 0 && bf.chapterId && !chIdSet.has(bf.chapterId)) return;
        const front = useEn && bf.frontEn ? bf.frontEn : bf.frontHi;
        const back = useEn && bf.backEn ? bf.backEn : bf.backHi;
        const topic = (useEn ? bf.topicEn : bf.topicHi) || bf.topicHi || '';
        const isDef = bf.kind === 'definition' || bf.kind === 'bio_definition';
        pushCard({
          id: bf.id,
          tag: `${bf.chapterId ? `Ch ${bf.chapterId} · ` : ''}${isDef ? (useEn ? 'NCERT Definition' : 'NCERT परिभाषा') : useEn ? 'NCERT Concept' : 'NCERT अवधारणा'}${bf.topicCode ? ` (${bf.topicCode})` : ''}`,
          front,
          back,
          chapterId: bf.chapterId,
          topic,
          isBioDef: subjectId === 'biology' && isDef,
          subTopicCode: bf.topicCode,
        });
      });
    }

    chapters.forEach((chapter) => {
      const chPrefix = multi ? `Ch ${chapter.id} · ` : '';
      if (Array.isArray(chapter.definitions)) {
        chapter.definitions.slice(0, defLimit).forEach((d, i) => {
          if (!d || !d.term || !d.definition) return;
          const topic = inferTopicForText(deps, chapter, `${d.term} ${d.definition}`, useEn, i);
          pushCard({
            id: `${subjectId}_c${chapter.id}_def_${i}`,
            tag: `${chPrefix}${isUrdu ? 'اصطلاح' : useEn ? 'Definition' : 'परिभाषा'} · ${topic}`,
            front: useEn && d.englishTerm ? `${d.englishTerm} (${d.term})` : d.englishTerm ? `${d.term} (${d.englishTerm})` : d.term,
            back: d.definition,
            chapterId: chapter.id,
            topic,
            isBioDef: subjectId === 'biology',
          });
        });
      }

      const facts =
        useEn && chapter.importantFactsEn && chapter.importantFactsEn.length
          ? chapter.importantFactsEn
          : chapter.importantFacts || [];
      facts.slice(0, factLimit).forEach((f, i) => {
        const text = String(f || '').trim();
        if (!text) return;
        const colon = text.indexOf(':');
        const dash = text.indexOf('—');
        const sep = colon > 2 && colon < 65 ? colon : dash > 2 && dash < 65 ? dash : -1;
        const topic = inferTopicForText(deps, chapter, text, useEn, i);
        pushCard({
          id: `${subjectId}_c${chapter.id}_fact_${i}`,
          tag: `${chPrefix}${isUrdu ? 'اہم نکتہ' : useEn ? 'Formula / Fact' : 'सूत्र / तथ्य'} · ${topic}`,
          front:
            sep > 0
              ? text.slice(0, sep).trim()
              : useEn
                ? `Key Concept #${i + 1} — ${chapter.titleEnglish || chapter.titleHindi}`
                : `मुख्य तथ्य #${i + 1} — ${chapter.titleHindi}`,
          back: sep > 0 ? text.slice(sep + 1).trim() : text,
          chapterId: chapter.id,
          topic,
        });
      });

      if (chapter.expected2027 && Array.isArray(chapter.expected2027.mcqs)) {
        chapter.expected2027.mcqs.slice(0, e27Limit).forEach((m, i) => {
          const opts = resolveMcqOptions(m, useEn);
          const ans = opts[m.correctIndex] || '';
          const expl = resolveMcqExplanation(m, useEn);
          const q = resolveMcqQuestion(m, useEn);
          const topic = inferTopicForText(deps, chapter, `${q} ${ans}`, useEn, i);
          pushCard({
            id: `${subjectId}_c${chapter.id}_e27_${i}`,
            tag: `${chPrefix}${isUrdu ? '🎯 2027 متوقع' : useEn ? '🎯 2027 Expected' : '🎯 2027 संभावित'} · ${topic}`,
            front: q,
            back: ans + (expl ? ` — ${expl}` : ''),
            chapterId: chapter.id,
            topic,
          });
        });
      }

      (chapter.mcqs || []).slice(0, mcqLimit).forEach((m, i) => {
        const opts = resolveMcqOptions(m, useEn);
        const ans = opts[m.correctIndex] || '';
        const expl = resolveMcqExplanation(m, useEn);
        const q = resolveMcqQuestion(m, useEn);
        const topic = inferTopicForText(deps, chapter, `${q} ${ans}`, useEn, i);
        pushCard({
          id: `${subjectId}_c${chapter.id}_mcq_${i}`,
          tag: `${chPrefix}${m.year ? `[${m.year}] ` : ''}${topic}`,
          front: q,
          back: ans + (expl ? ` — ${expl}` : ''),
          chapterId: chapter.id,
          topic,
        });
      });
    });
  }

  let scopedCards = cards;
  if (state.qrSelectedTopicIds.size > 0 || state.qrSelectedSubTopicIds.size > 0) {
    scopedCards = filterItemsByTopicScope(
      cards,
      (c) => `${c.tag} ${c.front} ${c.back} ${c.topic || ''}`,
      (c) => c.chapterId,
      state.topicTaxonomy,
      subjectId,
      state.qrSelectedTopicIds,
      state.qrSelectedSubTopicIds,
      3,
    );
  }
  const topicFiltered = topicFilter
    ? scopedCards.filter((c) => (c.topic || '').toLowerCase() === topicFilter.toLowerCase())
    : scopedCards;
  let finalList = topicFiltered.length > 0 ? topicFiltered : scopedCards;

  // Search filter
  const q = state.qrFcSearch.trim().toLowerCase();
  if (q) {
    finalList = finalList.filter(
      (c) =>
        c.front.toLowerCase().includes(q) ||
        c.back.toLowerCase().includes(q) ||
        c.tag.toLowerCase().includes(q) ||
        (c.topic || '').toLowerCase().includes(q),
    );
  }

  // Mastery / Unseen filter
  const fcScopeKey = `fc_${subjectId}`;
  if (state.qrFcFilter === 'unseen') {
    finalList = finalList.filter((c) => getSeenTimestamp(fcScopeKey, c.id) === 0 && !state.quickRev.cardMastery[c.id]);
  } else if (state.qrFcFilter === 'revise') {
    finalList = finalList.filter((c) => state.quickRev.cardMastery[c.id]?.status === 'revise');
  } else if (state.qrFcFilter === 'known') {
    finalList = finalList.filter((c) => state.quickRev.cardMastery[c.id]?.status === 'known');
  }

  // Smart Anti-Repetition ordering (Revise-due & Unseen first, then oldest seen)
  const { ordered } = sortByAntiRepetition(finalList, fcScopeKey, (c) => c.id, state.qrFcShuffleSeed);
  const prio = (c: QrFlashcard) => {
    const st = state.quickRev.cardMastery[c.id];
    const seenTs = getSeenTimestamp(fcScopeKey, c.id);
    if (st?.status === 'revise') return 0;
    if (seenTs === 0 && !st) return 1;
    if (!st) return 2;
    return 3;
  };
  return ordered.sort((a, b) => prio(a) - prio(b));
}

export function buildWebTrueFalseItems(deps: RevisionStudioDeps, subjectId: string, chapters: ChapterModel[], topicFilter = ''): QrTrueFalseItem[] {
  const { sortByAntiRepetition, state, useEnglishFor } = deps;
  const useEn = useEnglishFor(subjectId);
  const items: QrTrueFalseItem[] = [];
  const chIdSet = new Set(chapters.map((c) => c.id));
  const extraBank = state.practiceExtraBank[subjectId];

  // Merge expanded PCBM True/False items from practice_bank
  if (extraBank && Array.isArray(extraBank.trueFalse)) {
    extraBank.trueFalse.forEach((tf) => {
      if (chIdSet.size > 0 && tf.chapterId && !chIdSet.has(tf.chapterId)) return;
      const statement = useEn && tf.statementEn ? tf.statementEn : tf.statementHi;
      const expl = (useEn && tf.explanationEn ? tf.explanationEn : tf.explanationHi) || '';
      const topic = (useEn && tf.topicEn ? tf.topicEn : tf.topicHi) || '';
      if (!statement) return;
      items.push({
        id: tf.id,
        chapterId: tf.chapterId || 1,
        topic,
        statement,
        isTrue: Boolean(tf.isTrue),
        explanation: expl,
      });
    });
  }

  chapters.forEach((ch) => {
    const pool = [...(ch.expected2027?.mcqs || []), ...(ch.mcqs || [])];
    pool.slice(0, chapters.length > 1 ? 6 : 12).forEach((m, idx) => {
      const q = sanitizeMathText(resolveMcqQuestion(m, useEn), false).replace(/[?？]\s*$/, '').trim();
      const opts = resolveMcqOptions(m, useEn).map((o) => sanitizeMathText(o, false).trim());
      const correctAns = opts[m.correctIndex] || '';
      if (!q || !correctAns) return;
      const wrongIdx = opts.findIndex((o, oi) => oi !== m.correctIndex && o && o.toLowerCase() !== correctAns.toLowerCase());
      const makeTrue = idx % 2 === 0 || wrongIdx < 0;
      const shownAns = makeTrue ? correctAns : opts[wrongIdx];
      const topic = inferTopicForText(deps, ch, `${q} ${correctAns}`, useEn, idx);
      const expl = resolveMcqExplanation(m, useEn);
      items.push({
        id: `tf_${subjectId}_c${ch.id}_${idx}`,
        chapterId: ch.id,
        topic,
        statement: `${q} → ${shownAns}`,
        isTrue: makeTrue,
        explanation: makeTrue
          ? `${useEn ? 'TRUE' : 'सत्य'}: ${correctAns}${expl ? ` — ${expl}` : ''}`
          : `${useEn ? 'FALSE! Correct answer' : 'असत्य! सही उत्तर'}: ${correctAns}${expl ? ` — ${expl}` : ''}`,
      });
    });
  });

  const scopedTf =
    state.qrSelectedTopicIds.size > 0 || state.qrSelectedSubTopicIds.size > 0
      ? filterItemsByTopicScope(
          items,
          (it) => `${it.topic} ${it.statement} ${it.explanation}`,
          (it) => it.chapterId,
          state.topicTaxonomy,
          subjectId,
          state.qrSelectedTopicIds,
          state.qrSelectedSubTopicIds,
          3,
        )
      : items;
  const filtered = topicFilter
    ? scopedTf.filter((it) => it.topic.toLowerCase() === topicFilter.toLowerCase())
    : scopedTf;
  const finalTf = filtered.length > 0 ? filtered : scopedTf;
  return sortByAntiRepetition(finalTf, `tf_${subjectId}`, (it) => it.id).ordered;
}

export function buildWebFillBlankItems(deps: RevisionStudioDeps, subjectId: string, chapters: ChapterModel[], topicFilter = ''): QrFillBlankItem[] {
  const { state, useEnglishFor } = deps;
  const useEn = useEnglishFor(subjectId);
  const items: QrFillBlankItem[] = [];
  const allDistractors: string[] = [];

  chapters.forEach((ch) => {
    (ch.mcqs || []).slice(0, 12).forEach((m) => {
      resolveMcqOptions(m, useEn).forEach((o) => {
        const clean = sanitizeMathText(o, false).trim();
        if (clean && clean.length >= 2 && clean.length <= 42) allDistractors.push(clean);
      });
    });
  });

  chapters.forEach((ch) => {
    const facts = useEn && ch.importantFactsEn?.length ? ch.importantFactsEn : ch.importantFacts || [];
    facts.slice(0, chapters.length > 1 ? 4 : 8).forEach((f, idx) => {
      const clean = sanitizeMathText(String(f || ''), false).trim();
      const sep = clean.indexOf('=') > 2 ? clean.indexOf('=') : clean.indexOf(':') > 2 ? clean.indexOf(':') : -1;
      if (sep <= 2 || sep >= clean.length - 3) return;
      const lhs = clean.slice(0, sep + 1).trim();
      const rhsRaw = clean.slice(sep + 1).trim();
      const rhs = rhsRaw.length > 44 ? rhsRaw.split(/[.,;]/)[0].trim() : rhsRaw;
      if (!rhs || rhs.length < 2) return;
      const topic = inferTopicForText(deps, ch, clean, useEn, idx);
      const others = Array.from(new Set(allDistractors.filter((d) => d.toLowerCase() !== rhs.toLowerCase())));
      const picks = seededShuffle(others, hashStr(`${subjectId}_${ch.id}_${idx}`)).slice(0, 3);
      while (picks.length < 3) {
        picks.push(useEn ? `Option ${picks.length + 1}` : `विकल्प ${picks.length + 1}`);
      }
      const choices = seededShuffle([rhs, ...picks], hashStr(`${rhs}_${idx}`));
      items.push({
        id: `fb_${subjectId}_c${ch.id}_f${idx}`,
        chapterId: ch.id,
        topic,
        prompt: `${lhs} ________`,
        answer: rhs,
        choices,
        hint: clean,
      });
    });

    (ch.mcqs || []).slice(0, chapters.length > 1 ? 4 : 8).forEach((m, idx) => {
      const q = sanitizeMathText(resolveMcqQuestion(m, useEn), false).trim();
      const opts = resolveMcqOptions(m, useEn).map((o) => sanitizeMathText(o, false).trim());
      const ans = opts[m.correctIndex] || '';
      if (!q || !ans || opts.length < 2) return;
      const topic = inferTopicForText(deps, ch, `${q} ${ans}`, useEn, idx);
      const choices = seededShuffle(Array.from(new Set(opts)), hashStr(`fbm_${ch.id}_${idx}`));
      items.push({
        id: `fb_${subjectId}_c${ch.id}_m${idx}`,
        chapterId: ch.id,
        topic,
        prompt: `${q.replace(/[?？]\s*$/, '')} = ________`,
        answer: ans,
        choices,
        hint: resolveMcqExplanation(m, useEn) || `${q} → ${ans}`,
      });
    });
  });

  const scopedFb =
    state.qrSelectedTopicIds.size > 0 || state.qrSelectedSubTopicIds.size > 0
      ? filterItemsByTopicScope(
          items,
          (it) => `${it.topic} ${it.prompt} ${it.answer} ${it.hint}`,
          (it) => it.chapterId,
          state.topicTaxonomy,
          subjectId,
          state.qrSelectedTopicIds,
          state.qrSelectedSubTopicIds,
          3,
        )
      : items;
  const filtered = topicFilter
    ? scopedFb.filter((it) => it.topic.toLowerCase() === topicFilter.toLowerCase())
    : scopedFb;
  return filtered.length > 0 ? filtered : scopedFb;
}

export async function startWebRapidFireSprint(deps: RevisionStudioDeps, subjectId: string, chapterIds: number[]): Promise<void> {
  const { ensureSubjectLoaded, formatTimer, renderApp, state } = deps;
  state.qrSprintHandle = stopQrSprintTimer(state.qrSprintHandle);
  const sub = await ensureSubjectLoaded(subjectId);
  const chosenChapters = chapterIds.length
    ? sub.chapters.filter((c) => chapterIds.includes(c.id))
    : [sub.chapters.find((c) => c.id === state.qrChapterId) || sub.chapters[0]].filter(Boolean);
  const pool: Array<McqItem & { _tag?: string }> = [];
  const seen = new Set<string>();
  const pushQ = (m: McqItem, cid: number, tag: string) => {
    const key = (m.question || '').trim().slice(0, 75);
    if (!key || seen.has(key)) return;
    seen.add(key);
    pool.push({ ...m, chapterId: cid || m.chapterId || 1, _tag: tag });
  };

  state.quickRev.mistakes
    .filter((x) => x.subjectId === subjectId)
    .slice(0, 4)
    .forEach((mk) =>
      pushQ(
        {
          id: mk.id,
          year: mk.year || '',
          type: 'mcq',
          question: mk.question,
          questionEn: mk.questionEn,
          options: mk.options,
          optionsEn: mk.optionsEn,
          correctIndex: mk.correctIndex,
          explanation: mk.explanation || '',
          explanationEn: mk.explanationEn,
        },
        mk.chapterId,
        'Mistake Retry',
      ),
    );
  chosenChapters.forEach((ch) => {
    (ch.expected2027?.mcqs || []).forEach((m) => pushQ(m, ch.id, `Ch ${ch.id} · 2027`));
    (ch.mcqs || []).forEach((m) => pushQ(m, ch.id, `Ch ${ch.id} PYQ`));
  });
  sub.chapters.forEach((ch) => {
    if (pool.length >= 20) return;
    (ch.mcqs || []).slice(0, 4).forEach((m) => pushQ(m, ch.id, `Ch ${ch.id}`));
  });

  const prioritizedPool =
    state.qrSelectedTopicIds.size > 0 || state.qrSelectedSubTopicIds.size > 0
      ? (() => {
          const { matched, others } = prioritizeItemsByTopicScope(
            pool,
            (m) => `${m.question || ''} ${m.questionEn || ''} ${(m.options || []).join(' ')} ${m.explanation || ''}`,
            (m) => m.chapterId,
            state.topicTaxonomy,
            subjectId,
            state.qrSelectedTopicIds,
            state.qrSelectedSubTopicIds,
          );
          return [...seededShuffle(matched, Date.now()), ...seededShuffle(others, Date.now() + 17)];
        })()
      : seededShuffle(pool, Date.now());
  const chosen = prioritizedPool.slice(0, Math.min(10, prioritizedPool.length));
  state.qrSprint = {
    subjectId,
    chapterId: chosenChapters[0]?.id || state.qrChapterId,
    mcqs: chosen,
    idx: 0,
    answers: {},
    remainingSec: 300,
    finished: false,
  };
  state.qrSprintHandle = window.setInterval(() => {
    if (!state.qrSprint || state.qrSprint.finished) {
      state.qrSprintHandle = stopQrSprintTimer(state.qrSprintHandle);
      return;
    }
    state.qrSprint.remainingSec = Math.max(0, state.qrSprint.remainingSec - 1);
    const el = document.getElementById('webQrSprintTimer');
    if (el) {
      el.textContent = `⏱ ${formatTimer(state.qrSprint.remainingSec)}`;
      if (state.qrSprint.remainingSec <= 60) el.classList.add('low');
    }
    if (state.qrSprint.remainingSec <= 0) finishWebRapidFireSprint(deps);
  }, 1000);
  renderApp();
}

export function finishWebRapidFireSprint(deps: RevisionStudioDeps): void {
  const { exitExamLockShield, renderApp, state } = deps;
  state.qrSprintHandle = stopQrSprintTimer(state.qrSprintHandle);
  const sp = state.qrSprint;
  if (!sp || sp.finished) return;
  sp.finished = true;
  let correct = 0;
  sp.mcqs.forEach((m, i) => {
    const picked = sp.answers[i];
    if (picked === m.correctIndex) {
      correct++;
      clearQuickRevMistake(deps, `${sp.subjectId}_${m.chapterId || 1}_${hashStr(m.question.slice(0, 80))}`);
    } else if (picked !== undefined) {
      recordQuickRevMistake(deps, sp.subjectId, m.chapterId || sp.chapterId, m);
    }
  });
  const pct = sp.mcqs.length ? Math.round((correct / sp.mcqs.length) * 100) : 0;
  state.quickRev.sprintsCompleted += 1;
  if (pct > state.quickRev.sprintBestScore) state.quickRev.sprintBestScore = pct;
  saveQuickRevState(state.quickRev);
  exitExamLockShield();
  renderApp();
}

export function speakAutoPlayItem(deps: RevisionStudioDeps, item?: { lead: string; detail: string }): void {
  const { speakTextOffline, state, useEnglishFor } = deps;
  if (!state.qrAutoPlayVoice || !item) return;
  const text = `${sanitizeMathText(item.lead, false)}. ${sanitizeMathText(item.detail, false)}`;
  const lang = isUrduSubjectId(state.qrSubjectId) ? 'ur-PK' : useEnglishFor(state.qrSubjectId) ? 'en-IN' : 'hi-IN';
  speakTextOffline(text, lang, 'autoplay');
}

export function stopQrAutoPlay(deps: RevisionStudioDeps): void {
  const { state, stopSpeechReadAloud } = deps;
  if (state.qrAutoPlayHandle !== null) {
    window.clearInterval(state.qrAutoPlayHandle);
    state.qrAutoPlayHandle = null;
  }
  state.qrAutoPlayRunning = false;
  stopSpeechReadAloud(true);
}

export function buildWebOneLiners(deps: RevisionStudioDeps, subjectId: string, chapters: ChapterModel[]): Array<{ tag: string; lead: string; detail: string }> {
  const { state, useEnglishFor } = deps;
  const isUrdu = isUrduSubjectId(subjectId);
  const useEn = useEnglishFor(subjectId);
  const items: Array<{ tag: string; lead: string; detail: string }> = [];
  const multi = chapters.length > 1;

  chapters.forEach((chapter) => {
    const chTag = multi ? `Ch ${chapter.id} · ` : '';
    const facts =
      useEn && chapter.importantFactsEn?.length ? chapter.importantFactsEn : chapter.importantFacts || [];
    facts.slice(0, multi ? 5 : 10).forEach((f, idx) => {
      const txt = String(f || '').trim();
      if (!txt) return;
      items.push({
        tag: `${chTag}${isUrdu ? `اہم نکتہ #${idx + 1}` : useEn ? `Fact #${idx + 1}` : `तथ्य #${idx + 1}`}`,
        lead: txt,
        detail: useEn ? chapter.titleEnglish || chapter.titleHindi : chapter.titleHindi,
      });
    });

    if (!useEn && Array.isArray(chapter.definitions)) {
      chapter.definitions.slice(0, multi ? 3 : 8).forEach((d) => {
        if (!d?.term || !d?.definition) return;
        items.push({
          tag: `${chTag}${isUrdu ? 'اصطلاح' : 'परिभाषा'}`,
          lead: d.englishTerm ? `${d.term} (${d.englishTerm})` : d.term,
          detail: d.definition,
        });
      });
    }

    (chapter.expected2027?.mcqs || []).slice(0, multi ? 3 : 6).forEach((m) => {
      const opts = resolveMcqOptions(m, useEn);
      const ans = opts[m.correctIndex] || '';
      items.push({
        tag: `${chTag}${isUrdu ? '🎯 2027 متوقع' : useEn ? '🎯 2027 Expected' : '🎯 2027 संभावित'}`,
        lead: resolveMcqQuestion(m, useEn),
        detail: `✓ ${ans}`,
      });
    });

    (chapter.mcqs || []).slice(0, multi ? 4 : 10).forEach((m) => {
      const opts = resolveMcqOptions(m, useEn);
      const ans = opts[m.correctIndex] || '';
      items.push({
        tag: `${chTag}${m.year ? `PYQ [${m.year}]` : 'Board PYQ'}`,
        lead: resolveMcqQuestion(m, useEn),
        detail: `✓ ${ans}`,
      });
    });
  });

  if (state.qrSelectedTopicIds.size > 0 || state.qrSelectedSubTopicIds.size > 0) {
    return filterItemsByTopicScope(
      items,
      (it) => `${it.tag} ${it.lead} ${it.detail}`,
      () => undefined,
      state.topicTaxonomy,
      subjectId,
      state.qrSelectedTopicIds,
      state.qrSelectedSubTopicIds,
      4,
    );
  }
  return items;
}

export function startQrAutoPlay(deps: RevisionStudioDeps, stream: Array<{ tag: string; lead: string; detail: string }>): void {
  const { renderApp, state } = deps;
  stopQrAutoPlay(deps);
  const totalItems = stream.length;
  if (totalItems <= 1) return;
  state.qrAutoPlayRunning = true;
  speakAutoPlayItem(deps, stream[state.qrAutoPlayIdx % totalItems]);
  state.qrAutoPlayHandle = window.setInterval(() => {
    if (!state.qrAutoPlayRunning || state.tab !== 'revision' || state.qrMode !== 'autoplay') {
      stopQrAutoPlay(deps);
      return;
    }
    state.qrAutoPlayIdx = (state.qrAutoPlayIdx + 1) % totalItems;
    speakAutoPlayItem(deps, stream[state.qrAutoPlayIdx]);
    renderApp();
  }, state.qrAutoPlaySpeedMs);
}

export function buildWebMatchPairs(deps: RevisionStudioDeps, subjectId: string, chapters: ChapterModel[]): MatchPairItem[] {
  const { state, useEnglishFor } = deps;
  const useEn = useEnglishFor(subjectId);
  const pairs: MatchPairItem[] = [];
  const seen = new Set<string>();
  const addPair = (id: string, left: string, right: string) => {
    const normId = String(id ?? '').trim();
    const l = String(left ?? '').trim();
    const r = String(right ?? '').trim();
    if (!normId || !l || !r || l === r || seen.has(l.toLowerCase())) return;
    seen.add(l.toLowerCase());
    pairs.push({
      id: normId,
      left: l.length > 72 ? `${l.slice(0, 69)}…` : l,
      right: r.length > 78 ? `${r.slice(0, 75)}…` : r,
    });
  };

  const chIdSet = new Set(chapters.map((c) => c.id));
  const extraBank = state.practiceExtraBank[subjectId];
  if (extraBank && Array.isArray(extraBank.matchPairs)) {
    extraBank.matchPairs.forEach((mp) => {
      if (chIdSet.size > 0 && mp.chapterId && !chIdSet.has(mp.chapterId)) return;
      addPair(mp.id, useEn && mp.leftEn ? mp.leftEn : mp.leftHi, useEn && mp.rightEn ? mp.rightEn : mp.rightHi);
    });
  }

  chapters.forEach((chapter) => {
    if (!useEn && Array.isArray(chapter.definitions)) {
      chapter.definitions.forEach((d, i) => {
        if (d?.term && d?.definition) addPair(`c${chapter.id}_def_${i}`, d.term, d.definition);
      });
    }
    const tbl = useEn && chapter.tableEn ? chapter.tableEn : chapter.table;
    if (tbl && Array.isArray(tbl.rows)) {
      tbl.rows.forEach((row, i) => {
        if (row.length >= 2) addPair(`c${chapter.id}_tbl_${i}`, String(row[0] || ''), String(row[1] || ''));
      });
    }
    const facts =
      useEn && chapter.importantFactsEn?.length ? chapter.importantFactsEn : chapter.importantFacts || [];
    facts.forEach((f, i) => {
      const txt = String(f || '');
      const sep = txt.indexOf(':') > 2 && txt.indexOf(':') < 55 ? txt.indexOf(':') : txt.indexOf('—');
      if (sep > 2 && sep < 55) {
        addPair(`c${chapter.id}_fact_${i}`, txt.slice(0, sep), txt.slice(sep + 1));
      }
    });
    (chapter.mcqs || []).slice(0, 8).forEach((m, i) => {
      const opts = resolveMcqOptions(m, useEn);
      const ans = opts[m.correctIndex] || '';
      if (ans) addPair(`c${chapter.id}_mcq_${i}`, resolveMcqQuestion(m, useEn), ans);
    });
  });

  if (state.qrSelectedTopicIds.size > 0 || state.qrSelectedSubTopicIds.size > 0) {
    return filterItemsByTopicScope(
      pairs,
      (p) => `${p.left} ${p.right}`,
      () => undefined,
      state.topicTaxonomy,
      subjectId,
      state.qrSelectedTopicIds,
      state.qrSelectedSubTopicIds,
      5,
    );
  }
  return pairs;
}

export function ensureWebMatchRound(deps: RevisionStudioDeps, subjectId: string, chapters: ChapterModel[], forceNew = false): MatchRoundState | null {
  const { state } = deps;
  const scopeSig = `${chapters.map((c) => c.id).join(',')}_${Array.from(state.qrSelectedTopicIds).sort().join('.')}_${Array.from(state.qrSelectedSubTopicIds).sort().join('.')}`;
  const key = `${subjectId}_${scopeSig}_${state.settings.studyMedium}`;
  if (!forceNew && state.qrMatch && state.qrMatch.key === key) {
    return state.qrMatch;
  }
  const allPairs = buildWebMatchPairs(deps, subjectId, chapters);
  if (allPairs.length < 2) {
    state.qrMatch = null;
    return null;
  }
  const seed = Date.now();
  const picked = seededShuffle(allPairs, seed).slice(0, Math.min(5, allPairs.length));
  const leftItems = picked.map((p) => ({ id: String(p.id).trim(), text: p.left }));
  const rightItems = seededShuffle(
    picked.map((p) => ({ id: String(p.id).trim(), text: p.right })),
    seed + 37,
  );
  state.qrMatch = {
    key,
    leftItems,
    rightItems,
    selectedLeft: null,
    selectedRight: null,
    matchedIds: [],
    wrongPair: null,
    attempts: 0,
  };
  return state.qrMatch;
}

export function renderWebQrFlashcardDeckHtml(deps: RevisionStudioDeps,
  cards: QrFlashcard[],
  knownCount: number,
  dueTodayCount: number,
  isUrQr: boolean,
): string {
  const { getSeenTimestamp, state, ui } = deps;
  const fcScopeKey = `fc_${state.qrSubjectId}`;
  const unseenFcCount = cards.filter((c) => getSeenTimestamp(fcScopeKey, c.id) === 0).length;
  const masteredPct = cards.length > 0 ? Math.round((knownCount / cards.length) * 100) : 0;
  const antiRepeatHtml = renderFlashcardAntiRepeatBarHtml({
    unseenCount: unseenFcCount,
    totalCount: cards.length,
    masteredPct,
    t: ui,
  });

  if (cards.length === 0) {
    return `
      ${antiRepeatHtml}
      <div style="font-size:12.4px;color:var(--muted);padding:12px 0;">${ui('No flashcards match this filter. Try switching filter to All.', 'इस फ़िल्टर के लिए कोई कार्ड नहीं मिला। कृपया "सभी" चुनें।')}</div>
    `;
  }
  if (state.qrCardIdx >= cards.length) state.qrCardIdx = 0;
  const card = cards[state.qrCardIdx] || cards[0];
  const st = state.quickRev.cardMastery[card.id];
  const statusLbl = getNextReviewBadge(st, state.settings.studyMedium === 'en');
  const isCustomSnap = card.id.startsWith('snap_');
  const isCardUrdu = isUrQr || containsUrduScript(`${card.front} ${card.back}`);
  return `
    ${antiRepeatHtml}
    <div class="qr-stat-strip">
      <span>${ui('Card', 'कार्ड')} <strong style="font-variant-numeric:tabular-nums;">${state.qrCardIdx + 1}/${cards.length}</strong> · <strong style="color:var(--brand);">${esc(statusLbl)}</strong></span>
      <span>${ui('Known', 'याद')}: <strong style="color:var(--ok);">${knownCount}</strong> · ${ui('Due', 'बाकी')}: <strong style="color:var(--warn);">${dueTodayCount}</strong></span>
    </div>
    <div class="fc-swipe-gesture-hint" aria-hidden="true">
      <span class="hint-left">← ${ui('Swipe Left: Revise', 'बाएँ स्वाइप: दोहराएं')}</span>
      <span>${ui('Tap: Flip', 'टैप: पलटें')}</span>
      <span class="hint-right">${ui('Swipe Right: Mastered', 'दाएँ स्वाइप: याद')} →</span>
    </div>
    <div class="fc-swipe-wrap">
      <div class="fc-swipe-card-shell" id="webQrSwipeShell" data-card-id="${esc(card.id)}" data-card-topic="${esc(card.topic || '')}" data-card-ch="${card.chapterId || state.qrChapterId}">
        <div class="fc-swipe-stamp stamp-right">✓ ${ui('Mastered', 'याद')}</div>
        <div class="fc-swipe-stamp stamp-left">↻ ${ui('Revise', 'दोहराएं')}</div>
        <div class="fc-scene ${isCardUrdu ? 'rtl-urdu urdu-text' : ''}" ${isCardUrdu ? 'dir="rtl" lang="ur"' : ''}>
          <div class="fc-card ${state.qrCardFlipped ? 'flipped' : ''}" id="webQrFlipCard" data-rev-action="fc-flip" data-card-id="${esc(card.id)}" role="button" tabindex="0">
            <div class="fc-face fc-front">
              <div class="fc-tag">${esc(card.tag)}</div>
              <div class="fc-body">${escMath(card.front)}</div>
              <div class="fc-hint"><span>${isCardUrdu ? 'جواب دیکھنے کے لیے ٹیپ کریں یا سوائپ کریں' : ui('Tap to flip · Swipe left/right to rate', 'पलटने के लिए टैप · रेट करने हेतु स्वाइप करें')}</span><span>↻</span></div>
            </div>
            <div class="fc-face fc-back">
              <div class="fc-tag">${isCardUrdu ? 'درست جواب / وضاحت' : card.isBioDef ? ui('🧬 NCERT Official Definition', '🧬 NCERT आधिकारिक परिभाषा') : ui('Answer / Board Key', 'उत्तर / बोर्ड कुंजी')}</div>
              <div class="fc-body">${escMath(card.back)}</div>
              <div class="fc-hint"><span>${isCardUrdu ? 'دائیں سوائپ: یاد · بائیں سوائپ: دوبارہ' : ui('Rate Hard / Good / Easy below', 'नीचे कठिन / अच्छा / आसान चुनें')}</span><span>✓</span></div>
            </div>
          </div>
        </div>
      </div>
    </div>
    <div class="fc-rate-row">
      <button type="button" class="fc-rate-btn is-hard" data-rev-action="fc-rate" data-fc-grade="hard" data-web-qr-rate="revise" data-web-qr-card="${esc(card.id)}" data-web-qr-topic="${esc(card.topic || '')}" data-web-qr-ch="${card.chapterId || state.qrChapterId}">↻ ${ui('Hard', 'कठिन')}</button>
      <button type="button" class="fc-rate-btn is-good" data-rev-action="fc-rate" data-fc-grade="good" data-web-qr-rate="known" data-web-qr-card="${esc(card.id)}" data-web-qr-topic="${esc(card.topic || '')}" data-web-qr-ch="${card.chapterId || state.qrChapterId}">✓ ${ui('Good', 'अच्छा')}</button>
      <button type="button" class="fc-rate-btn is-easy" data-rev-action="fc-rate" data-fc-grade="easy" data-web-qr-rate="known" data-web-qr-card="${esc(card.id)}" data-web-qr-topic="${esc(card.topic || '')}" data-web-qr-ch="${card.chapterId || state.qrChapterId}">⚡ ${ui('Easy', 'आसान')}</button>
    </div>
    ${renderCardPrevNextBarHtml({
      flipAttr: `data-rev-action="fc-flip" data-card-id="${esc(card.id)}"`,
      flipLabel: ui('Flip Card', 'पलटें'),
      prevAttr: 'data-rev-action="fc-nav" data-web-qr-nav="-1"',
      nextAttr: 'data-rev-action="fc-nav" data-web-qr-nav="1"',
      t: ui,
    })}
    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-top:8px;">
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
        <button type="button" class="btn btn-sm" id="btnQrListenCard">${state.ttsPlaying && state.ttsActiveSource === 'flashcard' ? `⏹ ${ui('Stop', 'रोकें')}` : `🔊 ${ui('Listen / सुनें', 'सुनें')}`}</button>
        <button type="button" class="btn btn-sm" id="btnQrCycleTtsSpeed">⚡ ${state.settings.ttsSpeechRate === 1 ? '1.0x' : `${state.settings.ttsSpeechRate}x`}</button>
      </div>
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
        <button type="button" class="btn btn-sm" id="btnOpenSnapFlashcardQr">📷 ${ui('Snap-to-Flashcard', 'स्नैप कार्ड जोड़ें')}</button>
        ${isCustomSnap ? `<button type="button" class="btn btn-sm settings-danger-btn" data-delete-snap-card="${esc(card.id)}">🗑 ${ui('Delete', 'हटाएं')}</button>` : ''}
      </div>
    </div>
  `;
}
