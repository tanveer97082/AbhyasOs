// A4 notes renderer extracted from src/main.ts (main.ts module split 2.1,
// docs/MAIN-TS-MODULE-SPLIT-PLAN.md). Function bodies are moved verbatim; every
// shell dependency arrives through NotesRendererDeps, and main.ts keeps thin
// wrappers with the original names/signatures so no call site changed. Eager
// import on purpose: the notes tab and its reader/quiz paths use this on first
// notes render, so it is not a lazy chunk.
import type { ChapterModel, McqItem, StudyMedium, SubjectFull, ThemeMode } from '@shared/types/appTypes';
import { esc, escMath, sanitizeHtmlAllowlist, sanitizeMathHtml } from '@shared/utils/mathSanitizer';
import { isUrduSubjectId } from '@shared/utils/subjectScopeShared';
import {
  buildAdvancedMcqHtml,
  matchesPyqFilter,
  resolveMcqExplanation,
  resolveMcqOptions,
  resolveMcqQuestion,
} from '@shared/utils/bsebBlueprint';
import { filterItemsByTopicScope, getSelectedTopicBadges } from '@shared/data/topicTaxonomyTools';
import { resolveEffectiveThemeId, THEME_PRESETS } from '@shared/utils/themeRegistry';
import { saveSettings } from '../services/storage/settingsStore';
import { renderSubjectIndicatorBadgeHtml } from './studentAvatars';
import { applyDocumentTheme } from '../services/themeApply';
import type { AppState, NotesRendererShellFns } from '../main';

export type NotesRendererState = Pick<
  AppState,
  | 'activeChapterId'
  | 'activeScope'
  | 'activeSelectedSubTopicIds'
  | 'activeSelectedTopicIds'
  | 'activeSubjectId'
  | 'activeUnitId'
  | 'customDiagramImages'
  | 'downloadedEbookIds'
  | 'downloadingEbookIds'
  | 'ebooksCatalog'
  | 'notesInteractiveQuizAnswers'
  | 'pdfStatusToast'
  | 'print'
  | 'settings'
  | 'subjectsIndex'
  | 'topicTaxonomy'
>;

export interface NotesRendererDeps extends NotesRendererShellFns {
  state: NotesRendererState;
}

function buildInteractiveMcqQuizHtml(
  deps: NotesRendererDeps,
  chapter: ChapterModel,
  mcqs: McqItem[],
  poolKey: 'pyq' | 'exp2027',
  isUrdu: boolean,
  useEn: boolean,
  labels: string[],
  qPrefix: string,
  defaultYearTag?: string,
): string {
  const { state } = deps;
  const prefix = `${state.activeSubjectId}_${chapter.id}_${poolKey}_`;
  let attemptedCount = 0;
  let correctCount = 0;
  mcqs.forEach((m, idx) => {
    const chosen = state.notesInteractiveQuizAnswers[`${prefix}${idx}`];
    if (typeof chosen === 'number') {
      attemptedCount++;
      if (chosen === m.correctIndex) correctCount++;
    }
  });

  const scoreLabel = isUrdu
    ? `اسکور: ${correctCount} / ${attemptedCount} · حل شدہ: ${attemptedCount}/${mcqs.length}`
    : useEn
      ? `Score: ${correctCount} / ${attemptedCount} · Attempted: ${attemptedCount}/${mcqs.length}`
      : `स्कोर: ${correctCount} / ${attemptedCount} · हल: ${attemptedCount}/${mcqs.length}`;
  const resetLabel = isUrdu ? '↺ دوبارہ شروع' : useEn ? '↺ Reset Quiz' : '↺ रीसेट क्विज़';
  const tapHint = isUrdu
    ? 'جواب دیکھنے کے لیے کسی آپشن پر ٹیپ کریں'
    : useEn
      ? 'Tap any option to check your answer'
      : 'उत्तर जांचने के लिए किसी भी विकल्प पर टैप करें';

  const cardsHtml = mcqs
    .map((m, idx) => {
      const cardKey = `${prefix}${idx}`;
      const selectedIdx = state.notesInteractiveQuizAnswers[cardKey];
      const isAnswered = typeof selectedIdx === 'number';
      const isRight = isAnswered && selectedIdx === m.correctIndex;
      const opts = resolveMcqOptions(m, useEn);
      const expl = resolveMcqExplanation(m, useEn);
      const yrTag = m.year ? `[${esc(m.year)}]` : defaultYearTag ? `[${esc(defaultYearTag)}]` : '';
      const altHtml =
        useEn
          ? ''
          : (m.variants || [])
              .map(
                (v) =>
                  `<div class="alt-q">${isUrdu ? '↳ یا: ' : '↳ या: '}${escMath(v.question)} ${
                    v.year ? `<span class="yr-tag">[${esc(v.year)}]</span>` : ''
                  }</div>`,
              )
              .join('');
      const advHtml = buildAdvancedMcqHtml(m, useEn, isUrdu);

      const optsHtml = opts
        .map((opt, oi) => {
          let cls = isUrdu ? 'notes-quiz-opt urdu-text' : 'notes-quiz-opt';
          let badge = '';
          if (isAnswered) {
            if (oi === m.correctIndex) {
              cls += ' correct';
              badge = `<span class="notes-quiz-opt-status correct">✓ ${isUrdu ? 'درست' : useEn ? 'Correct' : 'सही'}</span>`;
            } else if (oi === selectedIdx) {
              cls += ' wrong';
              badge = `<span class="notes-quiz-opt-status wrong">✕ ${isUrdu ? 'غلط' : useEn ? 'Wrong' : 'गलत'}</span>`;
            } else {
              cls += ' dimmed';
            }
          }
          return `
            <button
              type="button"
              class="${cls}"
              ${isUrdu ? 'dir="rtl" lang="ur"' : ''}
              data-notes-quiz-opt="1"
              data-notes-quiz-key="${esc(cardKey)}"
              data-notes-quiz-pool="${poolKey}"
              data-notes-quiz-ch="${chapter.id}"
              data-notes-quiz-qidx="${idx}"
              data-notes-quiz-optidx="${oi}"
              ${isAnswered ? 'aria-disabled="true"' : ''}
            >
              <span class="notes-quiz-opt-letter">${labels[oi] || String.fromCharCode(65 + oi)}</span>
              <span class="notes-quiz-opt-text">${escMath(opt)}</span>
              ${badge}
            </button>
          `;
        })
        .join('');

      const ansLabel = labels[m.correctIndex] || (isUrdu ? 'الف' : 'A');
      const ansText = opts[m.correctIndex] || '';
      const explHtml = isAnswered
        ? `
          <div class="notes-quiz-expl ${isRight ? 'is-correct' : 'is-wrong'} ${isUrdu ? 'urdu-text' : ''}" ${isUrdu ? 'dir="rtl" lang="ur"' : ''}>
            <div class="notes-quiz-expl-head">
              ${
                isRight
                  ? isUrdu
                    ? '✓ بالکل درست جواب!'
                    : useEn
                      ? '✓ Correct Answer!'
                      : '✓ बिल्कुल सही उत्तर!'
                  : isUrdu
                    ? `✕ غلط — درست جواب: (${ansLabel}) ${escMath(ansText)}`
                    : useEn
                      ? `✕ Incorrect — Correct Answer: (${ansLabel}) ${escMath(ansText)}`
                      : `✕ गलत — सही उत्तर: (${ansLabel}) ${escMath(ansText)}`
              }
            </div>
            ${expl ? `<div class="notes-quiz-expl-body">${escMath(expl)}</div>` : ''}
            ${
              !isRight
                ? `<div class="notes-quiz-mistake-note">📕 ${
                    isUrdu
                      ? 'کمزور عنوانات اور غلطی بک میں محفوظ کر دیا گیا'
                      : useEn
                        ? 'Logged automatically to Weak Topics & Mistake Book'
                        : 'कमज़ोर टॉपिक व मिस्टेक बुक में स्वतः दर्ज हो गया'
                  }</div>`
                : ''
            }
          </div>
        `
        : '';

      return `
        <div class="notes-quiz-card ${isUrdu ? 'urdu-text rtl-urdu' : ''} ${isAnswered ? (isRight ? 'answered-correct' : 'answered-wrong') : ''}" ${isUrdu ? 'dir="rtl" lang="ur"' : ''}>
          ${advHtml}
          <div class="notes-quiz-q">${qPrefix}${idx + 1}. ${escMath(resolveMcqQuestion(m, useEn))} ${
            yrTag ? `<span class="yr-tag">${yrTag}</span>` : ''
          }</div>
          ${altHtml}
          <div class="notes-quiz-opts">${optsHtml}</div>
          ${explHtml}
          <div class="print-only-ans">${isUrdu ? 'جواب:' : useEn ? 'Ans:' : 'उत्तर:'} (${ansLabel}) ${escMath(ansText)}${
            expl ? ` — ${escMath(expl)}` : ''
          }</div>
        </div>
      `;
    })
    .join('');

  return `
    <div class="notes-quiz-shell ${isUrdu ? 'urdu-text rtl-urdu' : ''}" ${isUrdu ? 'dir="rtl" lang="ur"' : ''}>
      <div class="notes-quiz-scorebar no-print">
        <div class="notes-quiz-score-meta">
          <span class="notes-quiz-score-val">⚡ ${scoreLabel}</span>
          <span class="notes-quiz-score-hint">${tapHint}</span>
        </div>
        <button type="button" class="notes-quiz-reset-btn" data-notes-quiz-reset="${esc(prefix)}">${resetLabel}</button>
      </div>
      ${cardsHtml}
    </div>
  `;
}

export function buildChapterPyqFlowHtml(deps: NotesRendererDeps, chapter: ChapterModel, isUrdu = false, useEn = false): string {
  const { resolveSubjPoints, resolveSubjQuestion, state } = deps;
  const parts: string[] = [];
  const p = state.print;
  const labels = isUrdu ? ['الف', 'ب', 'ج', 'د'] : ['A', 'B', 'C', 'D'];
  const mode = p.pyqFilterMode;
  const filterBadge =
    mode === 'repeated_vvi'
      ? isUrdu
        ? ' · بار بار پوچھے گئے (2+ سال)'
        : useEn
          ? ' · Repeated VVI (2+ Years)'
          : ' · Repeated VVI (2+ वर्ष)'
      : mode === 'unique_only'
        ? isUrdu
          ? ' · منفرد سوالات (1 سال)'
          : useEn
            ? ' · Unique Single-Year (1 Yr)'
            : ' · एक-वर्षीय अद्वितीय (1 वर्ष)'
        : '';

  const emptyNoticeText = (kindEn: string, kindHi: string) =>
    mode === 'unique_only'
      ? useEn
        ? `No single-year unique ${kindEn} found in this chapter. Switch PYQ filter to All PYQs to view every question.`
        : `इस अध्याय में केवल 1 वर्ष में पूछे गए ${kindHi} नहीं हैं। सभी प्रश्न देखने के लिए All PYQs चुनें।`
      : useEn
        ? `No ${kindEn} repeated in 2+ distinct BSEB years in this chapter. Switch PYQ filter to All PYQs to view every question.`
        : `इस अध्याय में 2+ अलग वर्षों में दोहराए गए ${kindHi} नहीं हैं। सभी प्रश्न देखने के लिए All PYQs चुनें।`;

  const hasNotesTopicFilter =
    state.activeSelectedTopicIds.size > 0 || state.activeSelectedSubTopicIds.size > 0;
  const filterNotesPyq = <T,>(arr: T[], getText: (_item: T) => string): T[] =>
    hasNotesTopicFilter
      ? filterItemsByTopicScope(
          arr,
          getText,
          () => chapter.id,
          state.topicTaxonomy,
          state.activeSubjectId,
          state.activeSelectedTopicIds,
          state.activeSelectedSubTopicIds,
          0,
        )
      : arr;

  const rawMcqs = filterNotesPyq(
    chapter.mcqs || [],
    (m) => `${m.question || ''} ${m.questionEn || ''} ${(m.options || []).join(' ')} ${m.explanation || ''} ${m.explanationEn || ''}`,
  );
  const mcqs = rawMcqs.filter((m) => matchesPyqFilter(mode, m.year, m.variants));
  const urCls = isUrdu ? ' urdu-text rtl-urdu' : '';
  const urAttr = isUrdu ? ' dir="rtl" lang="ur"' : '';
  if (p.includeObjectivePyqs && rawMcqs.length > 0) {
    parts.push(
      `<div class="pyq-section-title${urCls}"${urAttr}>${
        isUrdu
          ? `⚡ انٹرایکٹو معروضی کوئز (Interactive MCQs · BSEB 2011–2026${filterBadge})`
          : useEn
            ? `⚡ Interactive Objective Quiz · BSEB 2011–2026${filterBadge}`
            : `⚡ इंटरएक्टिव वस्तुनिष्ठ क्विज़ (Interactive MCQs · BSEB 2011–2026${filterBadge})`
      }</div>`,
    );
    if (mcqs.length === 0) {
      parts.push(`<div class="pyq-empty-notice${urCls}"${urAttr}>${emptyNoticeText('Objective MCQs', 'वस्तुनिष्ठ प्रश्न')}</div>`);
    } else {
      parts.push(
        buildInteractiveMcqQuizHtml(
          deps,
          chapter,
          mcqs,
          'pyq',
          isUrdu,
          useEn,
          labels,
          isUrdu ? 'سوال ' : 'Q',
        ),
      );
    }
  }

  const rawShorts = filterNotesPyq(
    chapter.shortQuestions || [],
    (s) => `${s.question || ''} ${s.questionEn || ''} ${(s.answerPoints || []).join(' ')} ${(s.answerPointsEn || []).join(' ')}`,
  );
  const shorts = rawShorts.filter((s) => matchesPyqFilter(mode, s.year, s.variants));
  if (p.includeShortPyqs && rawShorts.length > 0) {
    parts.push(
      `<div class="pyq-section-title${urCls}"${urAttr}>${
        isUrdu
          ? `مختصر سوالات — ۲ نمبر (2-Mark Short PYQs · BSEB 2011–2026${filterBadge})`
          : useEn
            ? `2-Mark Short Answer PYQs · BSEB 2011–2026${filterBadge}`
            : `लघु उत्तरीय प्रश्न (2-Mark Short PYQs · BSEB 2011–2026${filterBadge})`
      }</div>`,
    );
    if (shorts.length === 0) {
      parts.push(`<div class="pyq-empty-notice${urCls}"${urAttr}>${emptyNoticeText('2-Mark Short PYQs', 'लघु उत्तरीय प्रश्न')}</div>`);
    } else {
      shorts.forEach((s, idx) => {
        const altHtml =
          useEn
            ? ''
            : (s.variants || [])
                .map(
                  (v) =>
                    `<div class="alt-q">${isUrdu ? '↳ یا: ' : '↳ या: '}${escMath(v.question)} ${
                      v.year ? `<span class="yr-tag">[${esc(v.year)}]</span>` : ''
                    }</div>`,
                )
                .join('');
        parts.push(`
          <div class="subj-compact${urCls}"${urAttr}>
            <div class="subj-q">${isUrdu ? `مختصر ${idx + 1}. ` : `S${idx + 1}. `}${escMath(resolveSubjQuestion(s, useEn))} ${
              s.year ? `<span class="yr-tag">[${esc(s.year)}]</span>` : ''
            }</div>
            ${altHtml}
            <ul class="subj-ans">${resolveSubjPoints(s, useEn).map((pt) => `<li>${escMath(pt)}</li>`).join('')}</ul>
          </div>
        `);
      });
    }
  }

  const rawLongs = filterNotesPyq(
    chapter.longQuestions || [],
    (l) => `${l.question || ''} ${l.questionEn || ''} ${(l.answerPoints || []).join(' ')} ${(l.answerPointsEn || []).join(' ')}`,
  );
  const longs = rawLongs.filter((l) => matchesPyqFilter(mode, l.year, l.variants));
  if (p.includeLongPyqs && rawLongs.length > 0) {
    parts.push(
      `<div class="pyq-section-title${urCls}"${urAttr}>${
        isUrdu
          ? `طویل سوالات — ۵ نمبر (5-Mark Long PYQs · BSEB 2011–2026${filterBadge})`
          : useEn
            ? `5-Mark Long Answer PYQs · BSEB 2011–2026${filterBadge}`
            : `दीर्घ उत्तरीय प्रश्न (5-Mark Long PYQs · BSEB 2011–2026${filterBadge})`
      }</div>`,
    );
    if (longs.length === 0) {
      parts.push(`<div class="pyq-empty-notice${urCls}"${urAttr}>${emptyNoticeText('5-Mark Long PYQs', 'दीर्घ उत्तरीय प्रश्न')}</div>`);
    } else {
      longs.forEach((l, idx) => {
        const altHtml =
          useEn
            ? ''
            : (l.variants || [])
                .map(
                  (v) =>
                    `<div class="alt-q">${isUrdu ? '↳ یا: ' : '↳ या: '}${escMath(v.question)} ${
                      v.year ? `<span class="yr-tag">[${esc(v.year)}]</span>` : ''
                    }</div>`,
                )
                .join('');
        parts.push(`
          <div class="subj-compact${urCls}"${urAttr}>
            <div class="subj-q">${isUrdu ? `طویل ${idx + 1}. ` : `L${idx + 1}. `}${escMath(resolveSubjQuestion(l, useEn))} ${
              l.year ? `<span class="yr-tag">[${esc(l.year)}]</span>` : ''
            }</div>
            ${altHtml}
            <ul class="subj-ans">${resolveSubjPoints(l, useEn).map((pt) => `<li>${escMath(pt)}</li>`).join('')}</ul>
          </div>
        `);
      });
    }
  }

  return parts.join('');
}

export function buildExpected2027Html(deps: NotesRendererDeps, chapter: ChapterModel, isUrdu = false, useEn = false): string {
  const { resolveSubjPoints, resolveSubjQuestion, state } = deps;
  const exp = chapter.expected2027;
  if (!state.print.includeExpected2027 || !exp) return '';
  const hasTopicFilter =
    state.activeSelectedTopicIds.size > 0 || state.activeSelectedSubTopicIds.size > 0;
  const expMcqs = hasTopicFilter
    ? filterItemsByTopicScope(
        exp.mcqs || [],
        (m) => `${m.question || ''} ${m.questionEn || ''} ${(m.options || []).join(' ')} ${m.explanation || ''}`,
        () => chapter.id,
        state.topicTaxonomy,
        state.activeSubjectId,
        state.activeSelectedTopicIds,
        state.activeSelectedSubTopicIds,
        0,
      )
    : exp.mcqs || [];
  const expShorts = hasTopicFilter
    ? filterItemsByTopicScope(
        exp.shortQuestions || [],
        (s) => `${s.question || ''} ${s.questionEn || ''} ${(s.answerPoints || []).join(' ')}`,
        () => chapter.id,
        state.topicTaxonomy,
        state.activeSubjectId,
        state.activeSelectedTopicIds,
        state.activeSelectedSubTopicIds,
        0,
      )
    : exp.shortQuestions || [];
  const expLongs = hasTopicFilter
    ? filterItemsByTopicScope(
        exp.longQuestions || [],
        (l) => `${l.question || ''} ${l.questionEn || ''} ${(l.answerPoints || []).join(' ')}`,
        () => chapter.id,
        state.topicTaxonomy,
        state.activeSubjectId,
        state.activeSelectedTopicIds,
        state.activeSelectedSubTopicIds,
        0,
      )
    : exp.longQuestions || [];
  if (!expMcqs.length && !expShorts.length && !expLongs.length) return '';

  const labels = isUrdu ? ['الف', 'ب', 'ج', 'د'] : ['A', 'B', 'C', 'D'];
  const heading = isUrdu
    ? '🎯 2027 بورڈ متوقع / انتہائی اہم سوالات (Expected 2027)'
    : useEn
      ? exp.titleEn || '🎯 2027 Board Expected / High-Probability Questions'
      : exp.title || '🎯 2027 बोर्ड संभावित / अति महत्वपूर्ण प्रश्न (Expected 2027)';
  const urCls = isUrdu ? ' urdu-text rtl-urdu' : '';
  const urAttr = isUrdu ? ' dir="rtl" lang="ur"' : '';

  const chunks: string[] = [`<div class="expected-2027-box${urCls}" data-section="expected2027"${urAttr}><h3>${escMath(heading)}</h3>`];
  if (expMcqs.length > 0) {
    chunks.push(
      buildInteractiveMcqQuizHtml(
        deps,
        chapter,
        expMcqs,
        'exp2027',
        isUrdu,
        useEn,
        labels,
        isUrdu ? 'متوقع ' : 'E',
        '2027 Expected',
      ),
    );
  }
  expShorts.forEach((s, i) => {
    chunks.push(`
      <div class="subj-compact${urCls}"${urAttr}>
        <div class="subj-q">${isUrdu ? `متوقع مختصر ${i + 1}. ` : `ES${i + 1}. `}${escMath(resolveSubjQuestion(s, useEn))} <span class="yr-tag">[2M · 2027 Expected]</span></div>
        <ul class="subj-ans">${resolveSubjPoints(s, useEn).map((pt) => `<li>${escMath(pt)}</li>`).join('')}</ul>
      </div>
    `);
  });
  expLongs.forEach((l, i) => {
    chunks.push(`
      <div class="subj-compact${urCls}"${urAttr}>
        <div class="subj-q">${isUrdu ? `متوقع طویل ${i + 1}. ` : `EL${i + 1}. `}${escMath(resolveSubjQuestion(l, useEn))} <span class="yr-tag">[5M · 2027 Expected]</span></div>
        <ul class="subj-ans">${resolveSubjPoints(l, useEn).map((pt) => `<li>${escMath(pt)}</li>`).join('')}</ul>
      </div>
    `);
  });
  chunks.push(`</div>`);
  return chunks.join('');
}

export function buildStructuredNotesHtml(deps: NotesRendererDeps, chapter: ChapterModel, isUrdu = false, useEn = false): string {
  const { state } = deps;
  const hasNotesTopicFilter =
    state.activeSelectedTopicIds.size > 0 || state.activeSelectedSubTopicIds.size > 0;
  const chBadges = hasNotesTopicFilter
    ? getSelectedTopicBadges(
        state.topicTaxonomy,
        state.activeSubjectId,
        state.activeSelectedTopicIds,
        state.activeSelectedSubTopicIds,
        useEn,
      ).filter((b) => b.chapterId === chapter.id)
    : [];
  const focusBoxHtml =
    chBadges.length > 0
      ? `<div class="notes-topic-focus-box${isUrdu ? ' urdu-text rtl-urdu' : ''}"${isUrdu ? ' dir="rtl" lang="ur"' : ''}><strong>🎯 ${
          isUrdu
            ? 'منتخب NCERT عنوانات / ذیلی عنوانات:'
            : useEn
              ? 'Focused NCERT Topics & Sub-Topics:'
              : 'चयनित NCERT टॉपिक व उप-टॉपिक:'
        }</strong> ${chBadges.map((b) => esc(b.label)).join(' · ')}</div>`
      : '';

  const htmlSource =
    useEn && chapter.fullNotesHtmlEn && chapter.fullNotesHtmlEn.trim().length > 0
      ? chapter.fullNotesHtmlEn
      : !useEn && chapter.fullNotesHtml && chapter.fullNotesHtml.trim().length > 0
        ? chapter.fullNotesHtml
        : '';

  if (htmlSource && chBadges.length === 0) {
    let svgIdx = 0;
    const withSvgs = sanitizeMathHtml(htmlSource).replace(/<svg[\s\S]*?<\/svg>/gi, (svgBlock) => {
      const slotId = `${state.activeSubjectId}-ch${chapter.id}-svg-${svgIdx++}`;
      const customImg = state.customDiagramImages.get(slotId);
      const visual = customImg
        ? `<img class="ncert-photo" src="${esc(customImg)}" alt="${esc(chapter.titleEnglish || chapter.titleHindi || 'NCERT')} diagram ${svgIdx}" />`
        : svgBlock;
      return `<div class="diagram-slot" data-section="diagrams" data-slot="${slotId}">${visual}</div>`;
    });
    // Ensure every <table> is wrapped in .table-scroll-wrap for clean horizontal scrolling on mobile
    let wrapped = withSvgs.replace(
      /(<div\b[^>]*class="[^"]*table-scroll-wrap[^"]*"[^>]*>[\s\S]*?<\/div>)|(<table\b[\s\S]*?<\/table>)/gi,
      (match, alreadyWrapped, rawTable) => {
        if (alreadyWrapped) return alreadyWrapped;
        return `<div class="table-scroll-wrap${isUrdu ? ' urdu-text rtl-urdu' : ''}" data-section="tables"${isUrdu ? ' dir="rtl" lang="ur"' : ''}>${rawTable}</div>`;
      },
    );
    if (isUrdu) {
      wrapped = wrapped.replace(
        /<section\b([^>]*)class="([^"]*ncert-subtopic[^"]*)"([^>]*)>/gi,
        (_m, pre, cls, post) =>
          `<section${pre}class="${cls} urdu-text rtl-urdu"${post} dir="rtl" lang="ur">`,
      );
      wrapped = wrapped.replace(
        /<div\b([^>]*)class="([^"]*(?:ncert-example-card|ncert-exercise-card|ncert-intext-box|vvi-box)[^"]*)"([^>]*)>/gi,
        (_m, pre, cls, post) =>
          `<div${pre}class="${cls} urdu-text rtl-urdu"${post} dir="rtl" lang="ur">`,
      );
    }
    return wrapped;
  }

  const out: string[] = [];
  if (focusBoxHtml) out.push(focusBoxHtml);
  const overview = useEn && chapter.overviewEn ? chapter.overviewEn : chapter.overview;
  const rawKeyGroups =
    useEn && chapter.keyPointGroupsEn && chapter.keyPointGroupsEn.length > 0
      ? chapter.keyPointGroupsEn
      : chapter.keyPointGroups || [];
  const keyGroups =
    chBadges.length > 0
      ? filterItemsByTopicScope(
          rawKeyGroups,
          (g) => `${g.heading} ${(g.points || []).join(' ')}`,
          () => chapter.id,
          state.topicTaxonomy,
          state.activeSubjectId,
          state.activeSelectedTopicIds,
          state.activeSelectedSubTopicIds,
          1,
        )
      : rawKeyGroups;
  const tbl = useEn && chapter.tableEn ? chapter.tableEn : chapter.table;
  const rawFacts =
    useEn && chapter.importantFactsEn && chapter.importantFactsEn.length > 0
      ? chapter.importantFactsEn
      : chapter.importantFacts || [];
  const facts =
    chBadges.length > 0
      ? filterItemsByTopicScope(
          rawFacts,
          (f) => String(f || ''),
          () => chapter.id,
          state.topicTaxonomy,
          state.activeSubjectId,
          state.activeSelectedTopicIds,
          state.activeSelectedSubTopicIds,
          2,
        )
      : rawFacts;

  const theoryChunks: string[] = [];
  if (overview) {
    theoryChunks.push(
      `<p><strong>${isUrdu ? 'سبق کا خلاصہ:' : useEn ? 'Chapter Overview:' : 'अध्याय सारांश:'}</strong> ${escMath(overview)}</p>`,
    );
  }
  keyGroups.forEach((grp) => {
    const grpHtml = `<h3>${escMath(grp.heading)}</h3><ul>${grp.points.map((pt) => `<li>${escMath(pt)}</li>`).join('')}</ul>`;
    theoryChunks.push(chBadges.length > 0 ? `<div class="topic-focused-section">${grpHtml}</div>` : grpHtml);
  });
  if (!useEn && chapter.definitions && chapter.definitions.length > 0) {
    const filteredDefs =
      chBadges.length > 0
        ? filterItemsByTopicScope(
            chapter.definitions,
            (d) => `${d.term} ${d.englishTerm} ${d.definition}`,
            () => chapter.id,
            state.topicTaxonomy,
            state.activeSubjectId,
            state.activeSelectedTopicIds,
            state.activeSelectedSubTopicIds,
            1,
          )
        : chapter.definitions;
    theoryChunks.push(`<h3>${isUrdu ? 'اہم اصطلاحات و تعریفات' : 'प्रमुख परिभाषाएँ एवं शब्दावली'}</h3><ul>`);
    filteredDefs.forEach((d) => {
      theoryChunks.push(`<li><strong>${escMath(d.term)} (${escMath(d.englishTerm)}):</strong> ${escMath(d.definition)}</li>`);
    });
    theoryChunks.push(`</ul>`);
  }
  if (theoryChunks.length > 0) {
    out.push(`<div data-section="theory"${isUrdu ? ' class="urdu-text rtl-urdu" dir="rtl" lang="ur"' : ''}>${theoryChunks.join('')}</div>`);
  }

  if (tbl && tbl.headers.length > 0) {
    out.push(
      `<div data-section="tables"${isUrdu ? ' class="urdu-text rtl-urdu" dir="rtl" lang="ur"' : ''}><h3>${escMath(tbl.title)}</h3><div class="table-scroll-wrap"><table><thead><tr>${tbl.headers
        .map((h) => `<th>${escMath(h)}</th>`)
        .join('')}</tr></thead><tbody>${tbl.rows
        .map((row) => `<tr>${row.map((cell) => `<td>${escMath(cell)}</td>`).join('')}</tr>`)
        .join('')}</tbody></table></div></div>`,
    );
  }

  if (facts.length > 0) {
    out.push(
      `<div class="vvi-box${isUrdu ? ' urdu-text rtl-urdu' : ''}" data-section="vvi"${isUrdu ? ' dir="rtl" lang="ur"' : ''}><h3>${
        isUrdu
          ? 'امتحان کے لیے اہم نکات (Board One-Liners)'
          : useEn
            ? 'VVI Exam Facts & High-Yield One-Liners'
            : 'परीक्षा-उपयोगी मुख्य तथ्य (Board One-Liners)'
      }</h3><ul>${facts.map((f) => `<li>${escMath(f)}</li>`).join('')}</ul></div>`,
    );
  }
  return out.join('');
}

export interface ChapterTopicSection {
  index: number;
  /** Stable taxonomy topic id (e.g. biology-1-t1). Populated at call sites from topic_taxonomy.json so the recall gate can filter exact topic questions. */
  id?: string;
  /** Stable taxonomy sub-topic id when the section maps to a single NCERT sub-topic. */
  subTopicId?: string;
  title: string;
  html: string;
  plainText: string;
  chapterId?: number;
}

export function extractChapterTopics(
  deps: NotesRendererDeps,
  chapter: ChapterModel,
  isUrdu: boolean,
  useEn: boolean,
): ChapterTopicSection[] {
  const { ui } = deps;
  const notesHtml = buildStructuredNotesHtml(deps, chapter, isUrdu, useEn);
  const pyqHtml = buildChapterPyqFlowHtml(deps, chapter, isUrdu, useEn);
  const exp2027Html = buildExpected2027Html(deps, chapter, isUrdu, useEn);

  const fallbackTitle = isUrdu
    ? chapter.titleHindi
    : useEn
      ? chapter.titleEnglish || chapter.titleHindi
      : chapter.titleHindi;

  const topics: ChapterTopicSection[] = [];
  if (typeof document !== 'undefined') {
    const host = document.createElement('div');
    // P0-1: notesHtml embeds (sanitized) chapter HTML — re-run the allowlist at
    // the sink so no path into this innerHTML can carry active markup.
    host.innerHTML = sanitizeHtmlAllowlist(notesHtml);

    // 1. Primary path: official NCERT numbered sub-topic sections (<section class="ncert-subtopic">)
    const ncertSections = Array.from(host.querySelectorAll(':scope > section.ncert-subtopic, section.ncert-subtopic'));
    if (ncertSections.length > 0) {
      const seen = new Set<Element>();
      const orderedSections: Element[] = [];
      ncertSections.forEach((sec) => {
        if (!seen.has(sec)) {
          seen.add(sec);
          orderedSections.push(sec);
        }
      });

      // Collect any non-section trailing blocks (like standalone VVI box or tables outside sections)
      const trailingExtras: string[] = [];
      Array.from(host.children).forEach((child) => {
        if (!child.matches('section.ncert-subtopic') && !child.querySelector('section.ncert-subtopic')) {
          const outer = child.outerHTML.trim();
          if (outer) trailingExtras.push(outer);
        }
      });

      orderedSections.forEach((sec, idx) => {
        const headingEl = sec.querySelector('h2, h3');
        const title =
          (headingEl?.textContent || '').replace(/\s+/g, ' ').trim() ||
          `${ui('Topic', 'टॉपिक')} ${idx + 1}`;
        const plain = (sec.textContent || '').replace(/\s+/g, ' ').trim();
        topics.push({
          index: topics.length,
          id: (sec as HTMLElement).dataset.topicId || undefined,
          subTopicId: (sec as HTMLElement).dataset.subTopicId || undefined,
          title,
          html: sec.outerHTML,
          plainText: plain,
        });
      });

      if (trailingExtras.length > 0 && topics.length > 0) {
        // Attach trailing VVI / summary box to the last theory sub-topic (before Solved Examples / Exercise)
        let targetIdx = topics.length - 1;
        for (let i = topics.length - 1; i >= 0; i--) {
          if (!topics[i].html.includes('ncert-examples-sec') && !topics[i].html.includes('ncert-exercise-sec')) {
            targetIdx = i;
            break;
          }
        }
        topics[targetIdx].html += trailingExtras.join('');
      }
    } else {
      // 2. Fallback path: split cleanly on H2/H3 without collapsing sections into 3 buckets
      const flatNodes: ChildNode[] = [];
      Array.from(host.childNodes).forEach((node) => {
        if (
          node.nodeType === Node.ELEMENT_NODE &&
          (node as HTMLElement).tagName === 'DIV' &&
          (node as HTMLElement).getAttribute('data-section') === 'theory'
        ) {
          Array.from(node.childNodes).forEach((child) => flatNodes.push(child));
        } else {
          flatNodes.push(node);
        }
      });

      let preambleHtml = '';
      let curTitle = '';
      let curParts: string[] = [];

      const flushCurrent = () => {
        const html = curParts.join('').trim();
        if (!html) return;
        const tmp = document.createElement('div');
        tmp.innerHTML = html;
        const plain = (tmp.textContent || '').replace(/\s+/g, ' ').trim();
        topics.push({
          index: topics.length,
          title: curTitle || `${ui('Topic', 'टॉपिक')} ${topics.length + 1}`,
          html,
          plainText: plain,
        });
        curParts = [];
      };

      flatNodes.forEach((node) => {
        if (node.nodeType === Node.TEXT_NODE) {
          const txt = (node.textContent || '').trim();
          if (!txt) return;
          if (!curTitle) preambleHtml += `<p>${escMath(txt)}</p>`;
          else curParts.push(txt);
          return;
        }
        if (node.nodeType !== Node.ELEMENT_NODE) return;
        const el = node as HTMLElement;
        const outer = el.outerHTML;
        if (el.tagName === 'H2' || el.tagName === 'H3') {
          const headingText = (el.textContent || '').replace(/\s+/g, ' ').trim();
          if (curTitle && curParts.length > 0) {
            flushCurrent();
          } else if (!curTitle && preambleHtml) {
            curParts.push(preambleHtml);
            preambleHtml = '';
          }
          curTitle = headingText || fallbackTitle;
          curParts.push(outer);
        } else {
          if (!curTitle) preambleHtml += outer;
          else curParts.push(outer);
        }
      });

      if (curTitle || curParts.length > 0) {
        if (preambleHtml) curParts.unshift(preambleHtml);
        flushCurrent();
      } else if (preambleHtml) {
        const tmp = document.createElement('div');
        tmp.innerHTML = preambleHtml;
        topics.push({
          index: 0,
          title: fallbackTitle,
          html: preambleHtml,
          plainText: (tmp.textContent || '').replace(/\s+/g, ' ').trim(),
        });
      }
    }
  }

  if (topics.length === 0) {
    topics.push({
      index: 0,
      title: fallbackTitle,
      html: notesHtml,
      plainText: fallbackTitle,
    });
  }

  const pyqCombined = `${pyqHtml}${exp2027Html}`.trim();
  if (pyqCombined) {
    topics.push({
      index: topics.length,
      title: isUrdu
        ? '⚡ انٹرایکٹو MCQ کوئز اور بورڈ PYQs'
        : useEn
          ? '⚡ Interactive MCQ Quiz & Board PYQs'
          : '⚡ इंटरएक्टिव MCQ क्विज़ एवं बोर्ड PYQ',
      html: pyqCombined,
      plainText: `${fallbackTitle} interactive mcq quiz board pyq 2027 expected`,
    });
  }

  return topics.map((t, i) => ({ ...t, index: i }));
}

export function buildNotesReaderBarHtml(
  deps: NotesRendererDeps,
  sub: SubjectFull,
  topicMeta?: { currentIdx: number; total: number } | null,
): string {
  const { formatUnitHeading, isFeatureActive, state, ui, useEnglishFor } = deps;
  const isUrdu = isUrduSubjectId(sub.id);
  const useEn = useEnglishFor(sub.id);
  const activeCh = sub.chapters.find((c) => c.id === state.activeChapterId) || sub.chapters[0];
  const activeUnit = sub.units.find((u) => u.id === state.activeUnitId) || sub.units[0];

  let pickerLabel = '';
  if (activeCh) {
    const chShort = isUrdu
      ? activeCh.titleHindi
      : useEn
        ? activeCh.titleEnglish || activeCh.titleHindi
        : activeCh.titleHindi;
    const chPrefix = isUrdu
      ? `سبق ${activeCh.id}`
      : useEn
        ? `Ch ${activeCh.id}`
        : `अध्याय ${activeCh.id}`;
    pickerLabel =
      topicMeta && topicMeta.total > 1
        ? `${chPrefix} · ${ui('Topic', 'टॉपिक')} ${topicMeta.currentIdx + 1}/${topicMeta.total} · ${chShort}`
        : `${chPrefix}. ${chShort}`;
  } else if (state.activeScope === 'unit' && activeUnit) {
    pickerLabel = formatUnitHeading(activeUnit, isUrdu, useEn);
  } else {
    pickerLabel = useEn ? sub.nameEnglish : sub.nameHindi;
  }
  const notesTopicBadges = getSelectedTopicBadges(
    state.topicTaxonomy,
    sub.id,
    state.activeSelectedTopicIds,
    state.activeSelectedSubTopicIds,
    useEn,
  );
  if (notesTopicBadges.length > 0) {
    pickerLabel += ` · 🎯 ${notesTopicBadges.length}`;
  }

  return `
    <section class="notes-control-strip notes-reader-minimal-bar no-print" dir="ltr" aria-label="Notes Reader Controls">
      <div class="reader-single-row" dir="ltr">
        <button type="button" class="reader-icon-btn" id="btnNotesBackToUnits" aria-label="${ui('Back to Units', 'इकाइयों पर वापस जाएं')}" title="${ui('Back to Units', 'इकाइयों पर वापस जाएं')}">‹</button>
        <button type="button" class="reader-topic-pill" id="btnOpenNotesHierarchyPicker" dir="ltr">
          <span class="picker-trigger-text ${isUrdu ? 'urdu-text' : ''}" ${isUrdu ? 'dir="rtl" lang="ur"' : ''}>${esc(pickerLabel)}</span>
          <span class="picker-trigger-caret">▾</span>
        </button>
        <div class="reader-right-actions" dir="ltr">
          <button type="button" class="reader-fc-btn" id="btnOpenChapterFlashcards" aria-label="${ui('Swipeable Flashcards', 'फ्लैशकार्ड मोड')}" title="${ui('Quick Terminology Flashcards (Swipeable)', 'अध्याय शब्दावली स्वाइप फ्लैशकार्ड')}">🃏 <span class="reader-fc-label">${ui('Cards', 'कार्ड')}</span></button>
          ${isFeatureActive('print_export') ? `<button type="button" class="reader-fc-btn" id="btnReaderPrintStudio" aria-label="${ui('Open in Print Studio', 'प्रिंट स्टूडियो में खोलें')}" title="${ui('Open in Print Studio', 'प्रिंट स्टूडियो में खोलें')}">🖨️ <span class="reader-fc-label">${ui('Print Studio', 'प्रिंट स्टूडियो')}</span></button>` : ''}
          ${isFeatureActive('quick_pdf_export') ? `<button type="button" class="reader-pdf-btn" id="btnQuickDownloadPdf" aria-label="${ui('Download PDF', 'PDF डाउनलोड करें')}" title="${ui('Save A4 PDF', 'A4 PDF सेव करें')}">📥 PDF</button>` : ''}
        </div>
      </div>
      <div class="reader-meta-line">${esc(useEn ? sub.nameEnglish : sub.nameHindi)} · ${sub.chapters.length} ${ui('chapters', 'अध्याय')} · ${sub.units.length} ${ui('units', 'इकाइयाँ')}</div>
      ${state.pdfStatusToast ? `<div style="margin-top:6px;padding:6px 10px;border-radius:8px;background:var(--brand-soft);color:var(--brand-dark);font-size:11.6px;font-weight:700;">${esc(state.pdfStatusToast)}</div>` : ''}
      ${
        notesTopicBadges.length > 0
          ? `<div class="active-scope-banner" style="margin-top:8px;margin-bottom:0;">
              <div style="min-width:0;flex:1;">
                <div style="font-size:11.2px;font-weight:800;color:var(--brand-dark);margin-bottom:4px;">🎯 ${ui('Active NCERT Topic / Sub-Topic Filter', 'सक्रिय NCERT टॉपिक / उप-टॉपिक फ़िल्टर')}</div>
                <div class="active-scope-pills">
                  ${notesTopicBadges.slice(0, 8).map((b) => `<span class="scope-chip-pill">${esc(b.label)}</span>`).join('')}
                  ${notesTopicBadges.length > 8 ? `<span class="scope-chip-pill">+${notesTopicBadges.length - 8}</span>` : ''}
                </div>
              </div>
              <button type="button" class="btn btn-sm" id="btnClearNotesTopicFilter">✕ ${ui('Clear', 'साफ़')}</button>
            </div>`
          : ''
      }
    </section>
  `;
}

function buildEbookId(subjectId: string, ch: number, medium: StudyMedium): string {
  const effMed = subjectId === 'hindi' || isUrduSubjectId(subjectId) ? 'hi' : subjectId === 'english' ? 'en' : medium;
  return `ncert_${subjectId}_ch${ch}_${effMed}`;
}

function isOfficialEbookAvailableOffline(deps: NotesRendererDeps, ebookId: string): boolean {
  const { getNativeBridge, state } = deps;
  if (state.downloadedEbookIds[ebookId]) return true;
  try {
    const bridge = getNativeBridge();
    if (bridge && typeof bridge.isEbookDownloaded === 'function' && bridge.isEbookDownloaded(ebookId)) {
      state.downloadedEbookIds[ebookId] = true;
      return true;
    }
  } catch {
    // ignore bridge check error
  }
  return false;
}

let completionPopTimer: number | null = null;
let completionPopRemoveTimer: number | null = null;

export function triggerCompletionPop(label: string): void {
  if (typeof document === 'undefined') return;
  if (completionPopTimer !== null) {
    window.clearTimeout(completionPopTimer);
    completionPopTimer = null;
  }
  if (completionPopRemoveTimer !== null) {
    window.clearTimeout(completionPopRemoveTimer);
    completionPopRemoveTimer = null;
  }
  document.querySelectorAll('.completion-pop-toast').forEach((el) => el.remove());

  const toast = document.createElement('div');
  toast.className = 'completion-pop-toast no-print';
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');
  toast.innerHTML = `
    <span class="completion-pop-icon" aria-hidden="true">
      <span class="completion-pop-ring"></span>
      <span class="completion-pop-circle">
        <svg class="completion-pop-svg" viewBox="0 0 24 24">
          <path class="completion-pop-path" d="M5 13l4.2 4.2L19 7.5"></path>
        </svg>
      </span>
    </span>
    <span>${esc(label)}</span>
  `;
  document.body.appendChild(toast);

  completionPopTimer = window.setTimeout(() => {
    toast.classList.add('exiting');
    completionPopRemoveTimer = window.setTimeout(() => {
      toast.remove();
    }, 240);
  }, 1050);
}

export function cycleStudyReadingTheme(deps: NotesRendererDeps): void {
  const { getAllowedThemesResolution, isFeatureActive, renderApp, state } = deps;
  if (!isFeatureActive('theme_picker')) return;
  const themeRes = getAllowedThemesResolution();
  const allowedPresets = THEME_PRESETS.filter((p) => themeRes.allowedThemes.includes(p.id));
  if (allowedPresets.length === 0) return;
  const resolved = resolveEffectiveThemeId(state.settings.themeMode);
  const idx = allowedPresets.findIndex((p) => p.id === resolved);
  const nextPreset = allowedPresets[(idx + 1) % allowedPresets.length];
  const next: ThemeMode = nextPreset.id;
  state.settings.themeMode = next;
  saveSettings(state.settings);
  applyDocumentTheme(next, state.settings.accentColor, state.settings.uiScale, true);
  triggerCompletionPop(`${nextPreset.icon} ${state.settings.studyMedium === 'en' ? nextPreset.labelEn : nextPreset.labelHi}`);
  renderApp();
}

export function getDisplayStudentName(deps: NotesRendererDeps): string {
  const { state } = deps;
  const clean = String(state.settings.studentName || '').trim();
  return clean || 'Student';
}

export function renderEbooksSubpageHtml(deps: NotesRendererDeps, subjectId: string): string {
  const { formatSubjectDisplayName, getVisibleSubjects, isFeatureActive, state, ui, uiCount } = deps;
  const subs = getVisibleSubjects();
  const sub = subs.find((s) => s.id === subjectId) || state.subjectsIndex.find((s) => s.id === subjectId);
  const catalogSub = state.ebooksCatalog?.subjects?.[subjectId];
  const isEn = state.settings.studyMedium === 'en';
  const subjectTitle = sub ? formatSubjectDisplayName(sub) : subjectId;
  const chapters = catalogSub?.chapters || [];
  const rationalizedCount = chapters.filter((c) => c.bsebRationalized).length;
  const mediumText =
    subjectId === 'english'
      ? 'English Medium'
      : subjectId === 'hindi'
        ? 'हिंदी माध्यम'
        : isUrduSubjectId(subjectId)
          ? 'Urdu / BSEB'
          : isEn
            ? 'English Medium'
            : 'हिंदी माध्यम';

  return `
    <div class="portal-wrap notes-units-wrap">
      <div class="notes-subhdr-sticky notes-subhdr-clean">
        <button type="button" class="notes-subhdr-back" id="btnEbookSubpageBack" aria-label="${ui('Back to Subjects', 'विषयों पर वापस जाएँ')}" title="${ui('Back to Subjects', 'विषयों पर वापस जाएँ')}">‹</button>
        <div class="notes-subhdr-title-wrap">
          <h1 class="notes-subhdr-title">${esc(subjectTitle)}</h1>
        </div>
      </div>
      <div class="notes-units-subtitle">
        ${esc(mediumText)} · ${uiCount(chapters.length, 'Chapter', 'Chapters', 'अध्याय')}${rationalizedCount > 0 ? ` · +${rationalizedCount} BSEB Archive` : ''}
      </div>
      ${
        chapters.length === 0
          ? `<div class="panel-card">${ui('Loading official NCERT / BSEB chapters...', 'आधिकारिक NCERT / BSEB अध्याय लोड हो रहे हैं...')}</div>`
          : `<div class="ebook-chapter-list">
              ${chapters
                .map((ch) => {
                  const useEnTitle = subjectId === 'english' || (isEn && subjectId !== 'hindi' && !isUrduSubjectId(subjectId));
                  const chTitle = useEnTitle ? ch.titleEn : ch.titleHi;
                  const pdfUrl = useEnTitle ? ch.urlEn || ch.urlHi : ch.urlHi || ch.urlEn;
                  const ebookId = buildEbookId(subjectId, ch.ch, state.settings.studyMedium);
                  const downloaded = isOfficialEbookAvailableOffline(deps, ebookId);
                  const downloading = state.downloadingEbookIds.has(ebookId);
                  return `
                    <div class="ebook-chapter-row" data-sub-id="${esc(subjectId)}">
                      <div class="ebook-chapter-info">
                        <div class="ebook-chapter-name">${renderSubjectIndicatorBadgeHtml(subjectId, useEnTitle)} <span>${ui(`Ch ${ch.ch}`, `अध्याय ${ch.ch}`)}. ${esc(chTitle)}</span></div>
                        ${
                          ch.bsebRationalized
                            ? `<span class="ebook-rationalized-tag">${ui('BSEB Official Archive · NCERT Deleted Chapter', 'BSEB आधिकारिक अभिलेख · NCERT से हटाया अध्याय')}</span>`
                            : ''
                        }
                      </div>
                      ${
                        downloaded
                          ? `<button type="button" class="btn btn-sm btn-view-pdf" data-ebook-view="${esc(ebookId)}" data-ebook-url="${esc(pdfUrl)}" data-ebook-title="${esc(chTitle)}">👁️ ${ui('Open PDF', 'PDF खोलें')}</button>`
                          : isFeatureActive('ebook_download')
                            ? `<button type="button" class="btn btn-sm btn-primary" data-ebook-dl="${esc(ebookId)}" data-ebook-url="${esc(pdfUrl)}" data-ebook-title="${esc(chTitle)}" ${downloading ? 'disabled' : ''}>${downloading ? '⏳ ...' : `⬇️ ${ui('Download', 'डाउनलोड')}`}</button>`
                            : `<span class="fb-tag-pill">🔒 ${ui('Download Off', 'डाउनलोड बंद')}</span>`
                      }
                    </div>
                  `;
                })
                .join('')}
            </div>`
      }
    </div>
  `;
}
