// Chapter 10-Question NCERT MCQ Quiz engine and modal/inline UI extracted from src/main.ts.
import type {
  ChapterModel,
  ChapterQuizQuestion,
  ChapterQuizSession,
  McqItem,
  SubTopicRouteMeta,
} from '@shared/types/appTypes';
import {
  buildAdvancedMcqHtml,
  hashStr,
  resolveMcqExplanation,
  resolveMcqOptions,
  resolveMcqQuestion,
} from '@shared/utils/bsebBlueprint';
import { esc, escMath } from '@shared/utils/mathSanitizer';
import { isUrduSubjectId } from '@shared/utils/subjectScopeShared';
import type { AppState } from '../main';

export type ChapterQuizState = Pick<
  AppState,
  | 'chapterQuiz'
  | 'chapterQuizModalOpen'
  | 'chapterQuizScores'
  | 'qrChapterId'
  | 'qrMode'
  | 'qrSelectedChapters'
  | 'qrSubjectId'
  | 'settings'
  | 'subjectCache'
  | 'subjectsIndex'
  | 'tab'
  | 'ttsActiveSource'
  | 'ttsPlaying'
>;

export interface ChapterQuizDeps {
  state: ChapterQuizState;
  ui: (_en: string, _hi: string) => string;
  useEnglishFor: (_subjectId: string) => boolean;
  resolveQuestionSubTopic: (
    _subjectId: string,
    _chapterId: number,
    _questionText: string,
    _useEn: boolean,
  ) => {
    subTopicId: string;
    subTopicCode: string;
    subTopicLabel: string;
    unitLabel: string;
    chapterTitle: string;
  };
  recordTopicAttempt: (
    _subjectId: string,
    _chapterId: number,
    _topic: string,
    _isCorrect: boolean,
    _meta?: SubTopicRouteMeta & { lastSource?: 'mcq' | 'short' | 'long' | 'rev' },
  ) => void;
  clearQuickRevMistake: (_id: string) => void;
  recordQuickRevMistake: (
    _subjectId: string,
    _chapterId: number,
    _m: McqItem,
    _meta?: SubTopicRouteMeta,
  ) => void;
  recordTodayStudyActivity: () => void;
  syncMyStudyXpWeb: (_force?: boolean) => Promise<void>;
  triggerCompletionPop: (_label: string) => void;
  ensureSubjectLoaded: (_subjectId: string) => Promise<unknown>;
  warmRevisionAssets: (_subjectId: string) => void;
  renderApp: () => void;
}

export function saveChapterQuizScoreRecord(
  state: Pick<ChapterQuizState, 'chapterQuizScores'>,
  subjectId: string,
  chapterId: number,
  score: number,
  total: number,
): void {
  const key = `${subjectId}:${chapterId}`;
  const prev = state.chapterQuizScores[key];
  state.chapterQuizScores[key] = {
    bestScore: prev ? Math.max(prev.bestScore, score) : score,
    total,
    attempts: (prev?.attempts || 0) + 1,
    lastScore: score,
    lastPlayedAt: Date.now(),
  };
  try {
    localStorage.setItem('bseb_ncert_chapter_quiz_scores_v1', JSON.stringify(state.chapterQuizScores));
  } catch {
    // ignore storage quota errors
  }
}

export function shuffleArrayInPlace<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function buildChapter10QuestionQuiz(
  deps: Pick<ChapterQuizDeps, 'useEnglishFor' | 'resolveQuestionSubTopic'>,
  subjectId: string,
  chapter: ChapterModel,
): ChapterQuizSession {
  const isUrdu = isUrduSubjectId(subjectId);
  const useEn = deps.useEnglishFor(subjectId);
  const chapterTitle = isUrdu
    ? `سبق ${chapter.id}: ${chapter.titleHindi}`
    : useEn
      ? `Chapter ${chapter.id}: ${chapter.titleEnglish || chapter.titleHindi}`
      : `अध्याय ${chapter.id}: ${chapter.titleHindi}`;

  const rawPool: McqItem[] = [];
  const seenQuestions = new Set<string>();
  const addMcq = (m: McqItem) => {
    const qText = resolveMcqQuestion(m, useEn).trim();
    const opts = resolveMcqOptions(m, useEn).map((o) => String(o || '').trim()).filter(Boolean);
    if (!qText || opts.length < 2) return;
    const key = qText.toLowerCase().slice(0, 96);
    if (seenQuestions.has(key)) return;
    seenQuestions.add(key);
    rawPool.push(m);
  };

  (chapter.mcqs || []).forEach(addMcq);
  (chapter.expected2027?.mcqs || []).forEach(addMcq);

  if (rawPool.length < 10) {
    const factPairs: Array<{ prompt: string; answer: string; detail: string }> = [];
    const tbl = useEn && chapter.tableEn ? chapter.tableEn : chapter.table;
    if (tbl && Array.isArray(tbl.rows)) {
      tbl.rows.forEach((row) => {
        if (Array.isArray(row) && row.length >= 2) {
          const left = String(row[0] || '').trim();
          const right = String(row[1] || '').trim();
          if (left.length >= 2 && right.length >= 2 && left !== right) {
            factPairs.push({
              prompt: useEn
                ? `In ${chapter.titleEnglish || chapter.titleHindi}, what corresponds to "${left}"?`
                : isUrdu
                  ? `اس سبق میں "${left}" کا درست تعلق کس سے ہے؟`
                  : `इस अध्याय में "${left}" का सही संबंध किससे है?`,
              answer: right,
              detail: `${left}: ${row.slice(1).join(' · ')}`,
            });
          }
        }
      });
    }
    const facts =
      useEn && Array.isArray(chapter.importantFactsEn) && chapter.importantFactsEn.length
        ? chapter.importantFactsEn
        : chapter.importantFacts || [];
    facts.forEach((f) => {
      const clean = String(f || '').replace(/\s+/g, ' ').trim();
      const sepIdx =
        clean.indexOf(':') > 2 && clean.indexOf(':') < 65
          ? clean.indexOf(':')
          : clean.indexOf('=') > 1 && clean.indexOf('=') < 45
            ? clean.indexOf('=')
            : -1;
      if (sepIdx > 0) {
        const left = clean.slice(0, sepIdx).trim();
        const right = clean.slice(sepIdx + 1).trim();
        if (left.length >= 3 && right.length >= 2) {
          factPairs.push({
            prompt: useEn
              ? `Which NCERT statement accurately completes "${left}"?`
              : isUrdu
                ? `"${left}" کے لیے درست NCERT بیان کون سا ہے؟`
                : `"${left}" के लिए सही NCERT मान/तथ्य कौन सा है?`,
            answer: right,
            detail: clean,
          });
        }
      }
    });
    const groups =
      useEn && Array.isArray(chapter.keyPointGroupsEn) && chapter.keyPointGroupsEn.length
        ? chapter.keyPointGroupsEn
        : chapter.keyPointGroups || [];
    groups.forEach((g) => {
      const pts = (g.points || []).map((p) => String(p || '').trim()).filter((p) => p.length >= 8);
      if (g.heading && pts[0]) {
        factPairs.push({
          prompt: useEn
            ? `Which key point accurately describes "${g.heading}"?`
            : isUrdu
              ? `"${g.heading}" کی درست وضاحت کون سی ہے؟`
              : `"${g.heading}" का सही NCERT मुख्य बिंदु कौन सा है?`,
          answer: pts[0],
          detail: `${g.heading}: ${pts[0]}`,
        });
      }
    });

    const answerPool = Array.from(new Set(factPairs.map((p) => p.answer).filter((a) => a.length >= 2)));
    for (const pair of factPairs) {
      if (rawPool.length >= 10) break;
      const distractors = shuffleArrayInPlace(
        answerPool.filter((a) => a.toLowerCase() !== pair.answer.toLowerCase()),
      ).slice(0, 3);
      if (distractors.length < 3) continue;
      const synthOpts = shuffleArrayInPlace([pair.answer, ...distractors]);
      const ci = synthOpts.indexOf(pair.answer);
      addMcq({
        id: `synth_${chapter.id}_${rawPool.length}`,
        year: '',
        type: 'mcq',
        question: pair.prompt,
        questionEn: pair.prompt,
        options: synthOpts,
        optionsEn: synthOpts,
        correctIndex: ci >= 0 ? ci : 0,
        explanation: pair.detail,
        explanationEn: pair.detail,
        chapterId: chapter.id,
      });
    }
  }

  const picked = shuffleArrayInPlace(rawPool.slice()).slice(0, 10);
  const questions: ChapterQuizQuestion[] = picked.map((m, idx) => {
    const qText = resolveMcqQuestion(m, useEn).trim();
    const origOpts = resolveMcqOptions(m, useEn).map((o) => String(o || '').trim());
    const safeCorrectIdx = Math.max(0, Math.min(origOpts.length - 1, Number(m.correctIndex) || 0));
    const indexed = origOpts.map((text, origIdx) => ({ text, isCorrect: origIdx === safeCorrectIdx }));
    shuffleArrayInPlace(indexed);
    const newCorrectIdx = Math.max(0, indexed.findIndex((x) => x.isCorrect));
    const subMeta = deps.resolveQuestionSubTopic(subjectId, chapter.id, `${m.question} ${m.questionEn || ''}`, useEn);
    const expText =
      resolveMcqExplanation(m, useEn) ||
      (useEn
        ? `Correct NCERT option: ${indexed[newCorrectIdx]?.text || ''}.`
        : isUrdu
          ? `درست جواب: ${indexed[newCorrectIdx]?.text || ''}`
          : `सही NCERT उत्तर: ${indexed[newCorrectIdx]?.text || ''}।`);
    return {
      id: `cq_${subjectId}_${chapter.id}_${idx}_${hashStr(qText.slice(0, 60))}`,
      question: qText,
      options: indexed.map((x) => x.text),
      correctIndex: newCorrectIdx,
      explanation: expText,
      subTopicLabel: subMeta.subTopicLabel,
      subTopicMeta: subMeta,
      year: m.year,
      rawMcq: m,
    };
  });

  return {
    subjectId,
    chapterId: chapter.id,
    chapterTitle,
    isUrdu,
    questions,
    idx: 0,
    answers: {},
    startedAt: Date.now(),
    finishedAt: null,
    finished: false,
    reviewFilter: 'all',
  };
}

export function finalizeChapterQuizSession(
  deps: Pick<
    ChapterQuizDeps,
    'state' | 'ui' | 'recordTodayStudyActivity' | 'syncMyStudyXpWeb' | 'triggerCompletionPop'
  >,
  session: ChapterQuizSession,
): void {
  if (session.finished) return;
  session.finished = true;
  session.finishedAt = Date.now();
  const total = Math.max(1, session.questions.length);
  let score = 0;
  session.questions.forEach((q, i) => {
    if (session.answers[i] === q.correctIndex) score += 1;
  });
  saveChapterQuizScoreRecord(deps.state, session.subjectId, session.chapterId, score, total);
  deps.recordTodayStudyActivity();
  void deps.syncMyStudyXpWeb();
  const pct = Math.round((score / total) * 100);
  deps.triggerCompletionPop(
    deps.ui(
      `Chapter Quiz Evaluated: ${score}/${total} (${pct}%)`,
      `अध्याय क्विज़ मूल्यांकन: ${score}/${total} (${pct}%)`,
    ),
  );
}

export function evaluateChapterQuizPick(
  deps: ChapterQuizDeps,
  session: ChapterQuizSession,
  qIdx: number,
  optIdx: number,
): void {
  const q = session.questions[qIdx];
  if (!q || session.answers[qIdx] !== undefined || session.finished) return;
  session.answers[qIdx] = optIdx;
  const isCorrect = optIdx === q.correctIndex;
  deps.recordTopicAttempt(session.subjectId, session.chapterId, q.subTopicLabel, isCorrect, {
    ...q.subTopicMeta,
    lastSource: 'mcq',
  });
  const mistakeId = `${session.subjectId}_${session.chapterId}_${hashStr(String(q.rawMcq.question || q.question).slice(0, 80))}`;
  if (isCorrect) {
    deps.clearQuickRevMistake(mistakeId);
  } else {
    deps.recordQuickRevMistake(session.subjectId, session.chapterId, q.rawMcq, q.subTopicMeta);
  }
  const answeredCount = Object.keys(session.answers).length;
  if (answeredCount >= session.questions.length) {
    finalizeChapterQuizSession(deps, session);
  }
}

export function renderChapterQuizBodyHtml(
  deps: Pick<ChapterQuizDeps, 'state' | 'ui'>,
  session: ChapterQuizSession,
  isModal: boolean,
): string {
  const { state, ui } = deps;
  const total = session.questions.length;
  if (total === 0) {
    return `<div style="padding:16px 0;font-size:13px;color:var(--muted);">${ui('No MCQs available for this chapter yet.', 'इस अध्याय के लिए अभी MCQ उपलब्ध नहीं हैं।')}</div>`;
  }

  const answeredIndices = Object.keys(session.answers).map(Number);
  const answeredCount = answeredIndices.length;
  let correctSoFar = 0;
  answeredIndices.forEach((i) => {
    if (session.questions[i] && session.answers[i] === session.questions[i].correctIndex) correctSoFar += 1;
  });
  const liveAccPct = answeredCount > 0 ? Math.round((correctSoFar / answeredCount) * 100) : 0;
  const bestRec = state.chapterQuizScores[`${session.subjectId}:${session.chapterId}`];
  const fullSub = state.subjectCache.get(session.subjectId);
  const subSummary = state.subjectsIndex.find((s) => s.id === session.subjectId);
  const chapterList = fullSub?.chapters || subSummary?.chapterSummaries || [];
  const nextChItem = chapterList.find((c) => c.id > session.chapterId);
  const optLetters = ['A', 'B', 'C', 'D'];

  const headerHtml = `
    <div class="cq-header">
      <div style="min-width:0;flex:1;" ${session.isUrdu ? 'dir="rtl" lang="ur"' : ''}>
        <h3 class="cq-title">${esc(session.chapterTitle)}</h3>
        <div class="cq-meta-line" style="direction:ltr;">
          <span>${ui('NCERT 10-Question MCQ Quiz', 'NCERT 10-प्रश्न MCQ क्विज़')}</span>
          <span aria-hidden="true">·</span>
          <span>${ui('Score', 'स्कोर')}: <strong>${correctSoFar}/${answeredCount || total}</strong>${answeredCount > 0 ? ` (${liveAccPct}%)` : ''}</span>
          ${bestRec ? `<span aria-hidden="true">·</span><span>${ui('Best', 'सर्वश्रेष्ठ')}: <strong>${bestRec.bestScore}/${bestRec.total}</strong></span>` : ''}
        </div>
      </div>
      <div style="display:flex;gap:6px;align-items:center;flex-shrink:0;">
        <button type="button" class="btn btn-sm" id="btnCqRetake" data-rev-action="cq-retake" title="${ui('Restart with newly shuffled questions', 'नए क्रम में फिर शुरू करें')}">↻ ${ui('New Shuffle', 'पुनः प्रयास')}</button>
        ${isModal ? `<button type="button" class="btn btn-sm" id="btnCloseChapterQuizModal" aria-label="${ui('Close Quiz', 'क्विज़ बंद करें')}">✕ ${ui('Close', 'बंद करें')}</button>` : ''}
      </div>
    </div>
  `;

  if (session.finished) {
    const finalPct = Math.round((correctSoFar / total) * 100);
    const wrongCount = total - correctSoFar;
    const wrongAttempted = Math.max(0, answeredCount - correctSoFar);
    const netMarks = Math.max(0, Math.round((correctSoFar - 0.25 * wrongAttempted) * 100) / 100);
    const elapsedSec = Math.max(1, Math.round(((session.finishedAt || Date.now()) - session.startedAt) / 1000));
    const mins = Math.floor(elapsedSec / 60);
    const secs = elapsedSec % 60;
    const timeStr = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
    const masteryLabel =
      finalPct >= 90
        ? ui('Board Ready', 'बोर्ड तैयार')
        : finalPct >= 70
          ? ui('Proficient', 'अच्छा प्रदर्शन')
          : finalPct >= 50
            ? ui('Developing', 'अभ्यास जारी रखें')
            : ui('Needs Revision', 'पुनरावृत्ति आवश्यक');

    const subTopicMap = new Map<string, { label: string; ok: number; total: number }>();
    session.questions.forEach((q, i) => {
      const k = q.subTopicLabel || 'NCERT Core';
      const prev = subTopicMap.get(k) || { label: k, ok: 0, total: 0 };
      prev.total += 1;
      if (session.answers[i] === q.correctIndex) prev.ok += 1;
      subTopicMap.set(k, prev);
    });
    const subTopicRows = Array.from(subTopicMap.values()).sort((a, b) => a.ok / a.total - b.ok / b.total);
    const reviewItems = session.questions
      .map((q, i) => ({ q, i, picked: session.answers[i], ok: session.answers[i] === q.correctIndex }))
      .filter((row) => (session.reviewFilter === 'missed' ? !row.ok : true));

    return `
      ${headerHtml}
      <div class="cq-summary-metrics">
        <div class="cq-metric-cell">
          <div class="cq-metric-label">${ui('Instant Score', 'त्वरित स्कोर')}</div>
          <div class="cq-metric-val" style="color:${finalPct >= 70 ? 'var(--ok)' : finalPct >= 50 ? 'var(--warn)' : 'var(--danger)'};">${correctSoFar} / ${total}</div>
        </div>
        <div class="cq-metric-cell">
          <div class="cq-metric-label">${ui('Accuracy', 'सटीकता')}</div>
          <div class="cq-metric-val">${finalPct}%</div>
        </div>
        <div class="cq-metric-cell">
          <div class="cq-metric-label">${ui('Standing', 'मूल्यांकन')}</div>
          <div class="cq-metric-val" style="font-size:15.5px;padding-top:3px;">${esc(masteryLabel)}</div>
        </div>
        <div class="cq-metric-cell">
          <div class="cq-metric-label">${ui('Net Marks (-0.25/wrong)', 'नेट अंक (-0.25/गलत)')}</div>
          <div class="cq-metric-val">${netMarks} / ${total}</div>
        </div>
        <div class="cq-metric-cell">
          <div class="cq-metric-label">${ui('Time Taken', 'समय')}</div>
          <div class="cq-metric-val">${esc(timeStr)}</div>
        </div>
      </div>

      ${
        subTopicRows.length > 0
          ? `<div style="margin-bottom:14px;">
              <div style="font-size:12.4px;font-weight:800;color:var(--text-primary);margin-bottom:6px;">${ui('NCERT Sub-Topic Breakdown', 'NCERT उप-टॉपिक विश्लेषण')}</div>
              <div style="display:flex;flex-direction:column;gap:5px;">
                ${subTopicRows
                  .map((r) => {
                    const p = Math.round((r.ok / r.total) * 100);
                    return `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:7px 10px;border:1px solid var(--border-subtle);border-radius:8px;background:var(--bg-elevated);font-size:12px;">
                      <span style="min-width:0;flex:1;">${esc(r.label)}</span>
                      <span style="font-weight:800;font-variant-numeric:tabular-nums;white-space:nowrap;color:${p >= 70 ? 'var(--ok)' : 'var(--danger)'};">${p >= 70 ? '✓' : '✕'} ${r.ok}/${r.total} (${p}%)</span>
                    </div>`;
                  })
                  .join('')}
              </div>
            </div>`
          : ''
      }

      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <div style="font-size:12.6px;font-weight:800;">${ui('Question-by-Question Answer Key', 'प्रश्न-वार उत्तर कुंजी')}</div>
        <div style="display:flex;gap:6px;">
          <button type="button" class="btn btn-sm ${session.reviewFilter === 'all' ? 'btn-primary' : ''}" data-rev-action="cq-filter" data-cq-review-filter="all">${ui(`All (${total})`, `सभी (${total})`)}</button>
          <button type="button" class="btn btn-sm ${session.reviewFilter === 'missed' ? 'btn-primary' : ''}" data-rev-action="cq-filter" data-cq-review-filter="missed">${ui(`Missed (${wrongCount})`, `गलत (${wrongCount})`)}</button>
        </div>
      </div>

      <div class="cq-review-list ${session.isUrdu ? 'rtl-urdu' : ''}" ${session.isUrdu ? 'dir="rtl" lang="ur"' : ''}>
        ${
          reviewItems.length === 0
            ? `<div style="font-size:12.6px;color:var(--ok);font-weight:700;padding:10px 0;">✓ ${ui('Perfect score! Zero missed questions in this chapter.', 'शानदार! इस अध्याय में कोई भी प्रश्न गलत नहीं हुआ।')}</div>`
            : reviewItems
                .map(({ q, i, picked, ok }) => {
                  const pickedTxt = typeof picked === 'number' && q.options[picked] ? `${optLetters[picked]}. ${q.options[picked]}` : ui('Skipped', 'छोड़ा गया');
                  const corrTxt = `${optLetters[q.correctIndex] || 'A'}. ${q.options[q.correctIndex] || ''}`;
                  return `
                    <div class="cq-review-item">
                      <div class="cq-review-head" style="direction:ltr;">
                        <span style="color:var(--text-secondary,var(--muted));">Q${i + 1} · ${esc(q.subTopicLabel)}</span>
                        <span style="color:${ok ? 'var(--ok)' : 'var(--danger)'};">${ok ? `✓ ${ui('Correct', 'सही')}` : `✕ ${ui('Incorrect', 'गलत')}`}</span>
                      </div>
                      <div class="cq-review-q">${escMath(q.question)}</div>
                      <div class="cq-review-ans">
                        ${!ok ? `<div style="color:var(--danger);margin-bottom:2px;"><strong>${ui('Your Answer:', 'आपका उत्तर:')}</strong> ${escMath(pickedTxt)}</div>` : ''}
                        <div style="color:var(--ok);margin-bottom:3px;"><strong>${ui('Correct NCERT Key:', 'सही NCERT उत्तर:')}</strong> ${escMath(corrTxt)}</div>
                        <div>${escMath(q.explanation)}</div>
                      </div>
                    </div>
                  `;
                })
                .join('')
        }
      </div>

      <div class="cq-footer-nav">
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-primary btn-sm" id="btnCqRetakeBottom" data-rev-action="cq-retake">↻ ${ui('Retake Quiz (New Shuffle)', 'फिर से क्विज़ दें')}</button>
          ${
            nextChItem
              ? `<button type="button" class="btn btn-sm" id="btnCqNextChapter" data-rev-action="cq-next-ch" data-cq-next-sub="${esc(session.subjectId)}" data-cq-next-ch="${nextChItem.id}">${ui(`Next: Ch ${nextChItem.id} Quiz →`, `अगला: अध्याय ${nextChItem.id} क्विज़ →`)}</button>`
              : ''
          }
        </div>
        ${isModal ? `<button type="button" class="btn btn-sm" id="btnCloseChapterQuizBottom">${ui('Back to Chapter', 'अध्याय पर लौटें')}</button>` : ''}
      </div>
    `;
  }

  const curIdx = Math.max(0, Math.min(total - 1, session.idx));
  const curQ = session.questions[curIdx];
  const picked = session.answers[curIdx];
  const isAnswered = picked !== undefined;
  const isRight = isAnswered && picked === curQ.correctIndex;
  const progressRatio = Math.max(0.05, answeredCount / total);
  const isSpeakingExp = state.ttsPlaying && state.ttsActiveSource === 'chapter_quiz';

  return `
    ${headerHtml}
    <div class="cq-progress-track" role="progressbar" aria-valuenow="${answeredCount}" aria-valuemin="0" aria-valuemax="${total}">
      <div class="cq-progress-fill" style="transform:scaleX(${progressRatio});"></div>
    </div>

    <div class="cq-num-strip" aria-label="${ui('Quiz Questions', 'क्विज़ प्रश्न')}">
      ${session.questions
        .map((q, i) => {
          const ans = session.answers[i];
          const cls =
            i === curIdx
              ? ans === undefined
                ? 'current'
                : ans === q.correctIndex
                  ? 'correct current'
                  : 'wrong current'
              : ans === undefined
                ? ''
                : ans === q.correctIndex
                  ? 'correct'
                  : 'wrong';
          const mark = ans === undefined ? '' : ans === q.correctIndex ? '✓' : '✕';
          return `<button type="button" class="cq-num-btn ${cls}" data-rev-action="cq-jump" data-cq-jump="${i}" aria-label="Question ${i + 1}">${i + 1}${mark ? `<span>${mark}</span>` : ''}</button>`;
        })
        .join('')}
    </div>

    <div class="cq-question-stage ${session.isUrdu ? 'rtl-urdu' : ''}" ${session.isUrdu ? 'dir="rtl" lang="ur"' : ''}>
      <div class="cq-q-kicker" style="direction:ltr;">
        <span>${ui(`Question ${curIdx + 1} of ${total}`, `प्रश्न ${curIdx + 1} / ${total}`)} · ${esc(curQ.subTopicLabel)}${curQ.year ? ` · BSEB ${esc(curQ.year)}` : ''}</span>
        <button type="button" class="btn btn-sm" id="btnCqListenQ" data-rev-action="cq-listen">${isSpeakingExp ? `⏹ ${ui('Stop', 'रोकें')}` : `🔊 ${ui('Listen', 'सुनें')}`}</button>
      </div>
      ${buildAdvancedMcqHtml(curQ.rawMcq, state.settings.studyMedium === 'en' && !session.isUrdu, session.isUrdu)}
      <div class="cq-q-text">${escMath(curQ.question)}</div>
      <div class="cq-options-list">
        ${curQ.options
          .map((opt, oi) => {
            let optCls = '';
            let stateBadge = '';
            if (isAnswered) {
              if (oi === curQ.correctIndex) {
                optCls = 'is-correct';
                stateBadge = `<span class="cq-opt-state ok">✓ ${ui('Correct', 'सही')}</span>`;
              } else if (oi === picked) {
                optCls = 'is-wrong';
                stateBadge = `<span class="cq-opt-state err">✕ ${ui('Your pick', 'गलत')}</span>`;
              }
            }
            return `
              <button type="button" class="cq-opt-btn ${optCls}" data-rev-action="cq-pick" data-cq-pick="${oi}" ${isAnswered ? 'disabled' : ''}>
                <span class="cq-opt-left">
                  <span class="cq-opt-key">${optLetters[oi] || oi + 1}</span>
                  <span>${escMath(opt)}</span>
                </span>
                ${stateBadge}
              </button>
            `;
          })
          .join('')}
      </div>

      ${
        isAnswered
          ? `<div class="cq-feedback-box ${isRight ? 'ok' : 'err'}" role="status" aria-live="polite">
              <div class="cq-feedback-head" style="color:${isRight ? 'var(--ok)' : 'var(--danger)'};">
                <span>${isRight ? `✓ ${ui('Correct Answer!', 'बिल्कुल सही उत्तर!')}` : `✕ ${ui(`Incorrect · Correct Option: ${optLetters[curQ.correctIndex] || 'A'}`, `गलत · सही विकल्प: ${optLetters[curQ.correctIndex] || 'A'}`)}`}</span>
                <span style="font-size:11.6px;color:var(--text-secondary,var(--muted));font-variant-numeric:tabular-nums;">${ui('Running Score', 'वर्तमान स्कोर')}: ${correctSoFar}/${answeredCount} (${liveAccPct}%)</span>
              </div>
              <div class="cq-feedback-body">${escMath(curQ.explanation)}</div>
            </div>`
          : ''
      }
    </div>

    <div class="cq-footer-nav">
      <button type="button" class="btn btn-sm" id="btnCqPrev" data-rev-action="cq-prev" ${curIdx === 0 ? 'disabled' : ''}>◀ ${ui('Previous', 'पिछला')}</button>
      <span style="font-size:12px;color:var(--text-secondary,var(--muted));font-variant-numeric:tabular-nums;">${answeredCount}/${total} ${ui('answered', 'हल किए')}</span>
      <div style="display:flex;gap:8px;">
        ${
          curIdx < total - 1
            ? `<button type="button" class="btn btn-primary btn-sm" id="btnCqNext" data-rev-action="cq-next">${ui('Next Question', 'अगला प्रश्न')} ▶</button>`
            : `<button type="button" class="btn btn-primary btn-sm" id="btnCqFinish" data-rev-action="cq-finish">${ui('Evaluate Score', 'स्कोर मूल्यांकन')} ✓</button>`
        }
        ${
          answeredCount > 0 && curIdx < total - 1
            ? `<button type="button" class="btn btn-sm" id="btnCqFinishEarly" data-rev-action="cq-finish">${ui('Finish & Score', 'समाप्त करें')}</button>`
            : ''
        }
      </div>
    </div>
  `;
}

export async function openChapterQuiz(
  deps: ChapterQuizDeps,
  subjectId: string,
  chapterId: number,
  asModal: boolean,
): Promise<void> {
  const { state } = deps;
  if (!state.subjectCache.has(subjectId)) {
    await deps.ensureSubjectLoaded(subjectId);
  }
  const fullSub = state.subjectCache.get(subjectId);
  const ch = fullSub?.chapters.find((c) => c.id === chapterId) || fullSub?.chapters[0];
  if (!ch) return;
  state.chapterQuiz = buildChapter10QuestionQuiz(deps, subjectId, ch);
  if (asModal) {
    state.chapterQuizModalOpen = true;
  } else {
    state.qrSubjectId = subjectId;
    state.qrChapterId = ch.id;
    state.qrSelectedChapters = new Set([ch.id]);
    state.qrMode = 'chapter_quiz';
    state.tab = 'revision';
    deps.warmRevisionAssets(subjectId);
  }
  deps.renderApp();
}

export function renderChapterQuizModalHtml(deps: Pick<ChapterQuizDeps, 'state' | 'ui'>): string {
  const { state, ui } = deps;
  if (!state.chapterQuizModalOpen || !state.chapterQuiz) return '';
  return `
    <div class="cq-backdrop no-print" id="chapterQuizBackdrop" role="dialog" aria-modal="true" aria-label="${ui('NCERT Chapter 10-Question MCQ Quiz', 'NCERT अध्याय 10-प्रश्न MCQ क्विज़')}">
      <div class="cq-shell">
        ${renderChapterQuizBodyHtml(deps, state.chapterQuiz, true)}
      </div>
    </div>
  `;
}
