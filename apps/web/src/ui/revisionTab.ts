// Revision tab rendering extracted from src/main.ts (bundle split Phase 2,
// docs/BUNDLE-SPLIT-PLAN.md). The function body is moved verbatim; every
// shell dependency arrives through RevisionTabDeps, so the web shell keeps a
// single source of truth for state. Types are derived from main.ts
// (type-only imports are erased at build time).
import { buildInteractiveDiagramSvg, buildLastHourSubjectDigest, getDiagramPartNote } from '@shared/data/examMasteryTools';
import { classifySyllabusScope } from '@shared/data/syllabusScope';
import { filterItemsByTopicScope, getSelectedTopicBadges } from '@shared/data/topicTaxonomyTools';
import { resolveMcqExplanation, resolveMcqOptions, resolveMcqQuestion, seededShuffle } from '@shared/utils/bsebBlueprint';
import { esc, escMath } from '@shared/utils/mathSanitizer';
import { renderAutoPlayControlsHtml, renderCardPrevNextBarHtml, renderFlashcardFilterBarHtml, renderQrSubjectScopeRowHtml, renderRevisionModeStripHtml } from '@shared/utils/revisionUiShared';
import { isUrduSubjectId } from '@shared/utils/subjectScopeShared';
import type { DiagramLabMode } from '@shared/data/examMasteryTools';
import type { AppState, RevisionTabShellFns } from '../main';

export type RevisionTabState = Pick<
  AppState,
  | 'activeTrackId'
  | 'chapterQuiz'
  | 'customFlashcards'
  | 'inProgressRevision'
  | 'qrAutoPlayIdx'
  | 'qrAutoPlayRunning'
  | 'qrAutoPlaySpeedMs'
  | 'qrAutoPlayVoice'
  | 'qrBioDefsOnly'
  | 'qrCardIdx'
  | 'qrChapterId'
  | 'qrDiagramActivePin'
  | 'qrDiagramIdx'
  | 'qrDiagramLabelAssign'
  | 'qrDiagramLabelChecked'
  | 'qrDiagramLabelSelectedPin'
  | 'qrDiagramMatchLastMatched'
  | 'qrDiagramMatchMatched'
  | 'qrDiagramMatchMistakes'
  | 'qrDiagramMatchSelectedLabel'
  | 'qrDiagramMatchSelectedPin'
  | 'qrDiagramMatchWrong'
  | 'qrDiagramMode'
  | 'qrDiagramQuizState'
  | 'qrDiagramWholeSubject'
  | 'qrDrillRevealed'
  | 'qrDueFlipped'
  | 'qrDueIdx'
  | 'qrFbAnswers'
  | 'qrFbIdx'
  | 'qrFcFilter'
  | 'qrFcSearch'
  | 'qrMode'
  | 'qrSelectedChapters'
  | 'qrSelectedSubTopicIds'
  | 'qrSelectedTopic'
  | 'qrSelectedTopicIds'
  | 'qrSprint'
  | 'qrSubjectId'
  | 'qrTfAnswers'
  | 'qrTfIdx'
  | 'quickRev'
  | 'subjectCache'
  | 'topicTaxonomy'
>;

export interface RevisionTabDeps extends RevisionTabShellFns {
  state: RevisionTabState;
}

export function renderRevisionTabHtml(deps: RevisionTabDeps): string {
  const { buildChapter10QuestionQuiz, buildDueTodayQueue, buildWebFillBlankItems, buildWebMultiChapterFlashcards, buildWebOneLiners, buildWebTrueFalseItems, clearInProgressRevision, containsUrduScript, ensureWebMatchRound, formatSubjectDisplayName, formatSubjectOptionLabel, formatTimer, getChapterTopicList, getDiagramEntriesForCurrentScope, getQrActiveChapters, getVisibleSubjects, isFeatureActive, isSubjectEnabled, recordInProgressRevision, renderChapterFocusBarHtml, renderChapterPodcastCardHtml, renderChapterQuizBodyHtml, renderFeatureRestrictedCardHtml, renderWebQrFlashcardDeckHtml, resolveSubjQuestion, state, topicStatKey, ui, useEnglishFor } = deps;
  if (!isFeatureActive('revision_flashcards')) {
    return renderFeatureRestrictedCardHtml('revision_flashcards');
  }
  if (state.qrMode === 'diagram_quiz' && !isFeatureActive('diagram_lab')) {
    return renderFeatureRestrictedCardHtml('diagram_lab');
  }
  const subs = getVisibleSubjects();
  if ((!state.qrSubjectId || !isSubjectEnabled(state.qrSubjectId)) && subs[0]) {
    state.qrSubjectId = subs[0].id;
    state.qrSelectedChapters.clear();
    state.qrSelectedTopic = '';
  }
  const qrSubSummary = subs.find((s) => s.id === state.qrSubjectId) || subs[0];
  const chSummaries = qrSubSummary?.chapterSummaries || [];
  if (chSummaries.length && !chSummaries.some((c) => c.id === state.qrChapterId)) {
    state.qrChapterId = chSummaries[0].id;
  }
  const isUrQr = isUrduSubjectId(state.qrSubjectId);
  const useEnQr = useEnglishFor(state.qrSubjectId);
  const fullSub = state.subjectCache.get(state.qrSubjectId);
  const activeChapters = getQrActiveChapters(fullSub);
  const activeCh = activeChapters[0];
  const cards = buildWebMultiChapterFlashcards(state.qrSubjectId, activeChapters, state.qrSelectedTopic);
  if (cards.length > 1 && state.qrCardIdx > 0 && state.qrCardIdx < cards.length - 1) {
    recordInProgressRevision({
      subjectId: state.qrSubjectId,
      chapterId: activeCh?.id || state.qrChapterId || 1,
      mode: state.qrMode,
      currentIdx: state.qrCardIdx,
      total: cards.length,
      updatedAt: Date.now(),
    });
  } else if (cards.length > 0 && state.qrCardIdx >= cards.length - 1 && state.inProgressRevision?.subjectId === state.qrSubjectId) {
    clearInProgressRevision();
  }
  if (state.qrCardIdx >= cards.length) state.qrCardIdx = 0;

  const knownCount = cards.filter((c) => state.quickRev.cardMastery[c.id]?.status === 'known').length;
  const mistakeCount = state.quickRev.mistakes.length;
  const dueQueue = buildDueTodayQueue();
  const dueTodayCount = dueQueue.length;

  // Build scope trigger label (Single Ch / Unit / Multi-Chapter / Full Syllabus)
  let scopeTriggerLabel = ui('Select Unit / Chapters', 'इकाई / अध्याय चुनें');
  if (state.qrSelectedChapters.size > 1) {
    if (chSummaries.length > 0 && state.qrSelectedChapters.size === chSummaries.length) {
      scopeTriggerLabel = ui(`Full Syllabus (${chSummaries.length} Ch)`, `पूर्ण पाठ्यक्रम (${chSummaries.length} अध्याय)`);
    } else {
      const matchedUnit = qrSubSummary?.units.find(
        (u) => u.chapterIds.length === state.qrSelectedChapters.size && u.chapterIds.every((id) => state.qrSelectedChapters.has(id)),
      );
      if (matchedUnit) {
        scopeTriggerLabel = isUrQr
          ? `${matchedUnit.roman}: ${matchedUnit.titleHindi}`
          : `${matchedUnit.roman}: ${useEnQr ? matchedUnit.titleEnglish || matchedUnit.titleHindi : matchedUnit.titleHindi}`;
      } else {
        scopeTriggerLabel = ui(
          `${state.qrSelectedChapters.size} Selected Chapters`,
          `${state.qrSelectedChapters.size} चयनित अध्याय`,
        );
      }
    }
  } else {
    const targetId = state.qrSelectedChapters.size === 1 ? Array.from(state.qrSelectedChapters)[0] : state.qrChapterId;
    const activeChSummary = chSummaries.find((c) => c.id === targetId) || chSummaries[0];
    if (activeChSummary) {
      scopeTriggerLabel = isUrQr
        ? `سبق ${activeChSummary.id}. ${activeChSummary.titleHindi}`
        : `Ch ${activeChSummary.id}. ${useEnQr ? activeChSummary.titleEnglish || activeChSummary.titleHindi : activeChSummary.titleHindi}`;
    }
  }

  const qrTopicBadges = getSelectedTopicBadges(
    state.topicTaxonomy,
    state.qrSubjectId,
    state.qrSelectedTopicIds,
    state.qrSelectedSubTopicIds,
    useEnQr,
  );
  if (qrTopicBadges.length > 0) {
    scopeTriggerLabel += ` · 🎯 ${qrTopicBadges.length}`;
  }

  // Compute Exact Official NCERT Sub-Topic Mastery rows across activeChapters
  const topicRows: Array<{
    chapterId: number;
    unitLabel: string;
    chapterLabel: string;
    topic: string;
    correct: number;
    total: number;
    errors: number;
    pct: number | null;
    status: 'weak' | 'unrevised' | 'strong';
  }> = [];
  activeChapters.forEach((ch) => {
    const chSum = chSummaries.find((c) => c.id === ch.id);
    const unitLbl = chSum?.unitLabel || ch.unitLabel || '';
    const chTitleShort = useEnQr ? ch.titleEnglish || ch.titleHindi : ch.titleHindi;
    const chTopics = getChapterTopicList(ch, useEnQr, state.qrSubjectId);
    chTopics.forEach((topic) => {
      if (qrTopicBadges.length > 0) {
        const chSelectedBadges = qrTopicBadges.filter((b) => b.chapterId === ch.id);
        if (
          chSelectedBadges.length > 0 &&
          !chSelectedBadges.some(
            (b) => topic.includes(b.code) || b.label.toLowerCase().includes(topic.toLowerCase().slice(0, 18)),
          )
        ) {
          return;
        }
      }
      const st = state.quickRev.topicStats[topicStatKey(state.qrSubjectId, ch.id, topic)];
      const total = st?.total || 0;
      const correct = st?.correct || 0;
      const errors = typeof st?.errors === 'number' ? st.errors : Math.max(0, total - correct);
      const pct = total > 0 ? Math.round((correct / total) * 100) : null;
      const status: 'weak' | 'unrevised' | 'strong' = pct === null ? 'unrevised' : pct < 70 ? 'weak' : 'strong';
      topicRows.push({
        chapterId: ch.id,
        unitLabel: unitLbl,
        chapterLabel: `${unitLbl ? `${unitLbl} → ` : ''}Ch ${ch.id}: ${chTitleShort.slice(0, 28)}`,
        topic,
        correct,
        total,
        errors,
        pct,
        status,
      });
    });
  });
  topicRows.sort((a, b) => {
    const rank = (s: 'weak' | 'unrevised' | 'strong') => (s === 'weak' ? 0 : s === 'unrevised' ? 1 : 2);
    if (rank(a.status) !== rank(b.status)) return rank(a.status) - rank(b.status);
    if (a.status === 'weak' && b.status === 'weak' && b.errors !== a.errors) return b.errors - a.errors;
    return (a.pct ?? 50) - (b.pct ?? 50);
  });
  const weakTopicCount = topicRows.filter((t) => t.status === 'weak').length;

  const activeMultiTopicBanner =
    qrTopicBadges.length > 0
      ? `<div class="active-scope-banner">
           <div style="min-width:0;flex:1;">
             <div style="font-size:11.2px;font-weight:800;color:var(--brand-dark);margin-bottom:4px;">🎯 ${ui('Active Topic / Sub-Topic Focus', 'सक्रिय टॉपिक / उप-टॉपिक फोकस')} (${qrTopicBadges.length})</div>
             <div class="active-scope-pills">
               ${qrTopicBadges.slice(0, 8).map((b) => `<span class="scope-chip-pill">${esc(b.label)}</span>`).join('')}
               ${qrTopicBadges.length > 8 ? `<span class="scope-chip-pill">+${qrTopicBadges.length - 8}</span>` : ''}
             </div>
           </div>
           <button type="button" class="btn btn-sm" id="btnClearQrMultiTopics" data-rev-action="clear-multi-topics">✕ ${ui('Clear', 'साफ़')}</button>
         </div>`
      : '';

  const activeTopicBanner = state.qrSelectedTopic
    ? `<div class="topic-filter-banner">
         <span>🎯 ${ui('Topic Filter:', 'टॉपिक फ़िल्टर:')} <strong>${esc(state.qrSelectedTopic)}</strong></span>
         <button type="button" class="btn btn-sm" id="btnClearQrTopic" data-rev-action="clear-topic">✕ ${ui('All Topics', 'सभी टॉपिक')}</button>
       </div>`
    : '';

  let bodyHtml = '';
  if (!fullSub) {
    bodyHtml = `<div style="font-size:12.4px;color:var(--muted);padding:12px 0;">${ui('Loading chapter revision data...', 'अध्याय रिवीज़न डेटा लोड हो रहा है...')}</div>`;
  } else if (state.qrMode === 'chapter_quiz') {
    const activeQuizCh = activeChapters[0] || fullSub.chapters[0];
    if (
      activeQuizCh &&
      (!state.chapterQuiz ||
        state.chapterQuiz.subjectId !== state.qrSubjectId ||
        state.chapterQuiz.chapterId !== activeQuizCh.id)
    ) {
      state.chapterQuiz = buildChapter10QuestionQuiz(state.qrSubjectId, activeQuizCh);
    }
    bodyHtml = state.chapterQuiz
      ? `<div class="cq-inline-wrap">${renderChapterQuizBodyHtml(state.chapterQuiz, false)}</div>`
      : `<div style="font-size:12.4px;color:var(--muted);padding:12px 0;">${ui('Select a chapter to start the 10-question NCERT quiz.', '10-प्रश्न NCERT क्विज़ के लिए अध्याय चुनें।')}</div>`;
  } else if (state.qrMode === 'weak_topics') {
    const unrevCount = topicRows.filter((t) => t.status === 'unrevised').length;
    const strongCount = topicRows.filter((t) => t.status === 'strong').length;
    bodyHtml = `
      <div class="qr-stat-strip">
        <span>${ui('NCERT Sub-Topics', 'NCERT उप-टॉपिक')}: <strong>${topicRows.length}</strong> · ${ui('Weak', 'कमज़ोर')}: <strong style="color:var(--danger);">${weakTopicCount}</strong></span>
        <span>${ui('Unrevised', 'बाकी')}: <strong style="color:var(--warn);">${unrevCount}</strong> · ${ui('Strong', 'मज़बूत')}: <strong style="color:var(--ok);">${strongCount}</strong></span>
      </div>
      <div style="font-size:11.6px;color:var(--muted);margin-bottom:8px;">
        ${ui('Exact NCERT Class 12 sub-topics auto-update whenever you miss an MCQ, score <60% on a 2M/5M subjective answer, or revise flashcards.', 'जब भी कोई MCQ गलत हो या 2M/5M उत्तर में 60% से कम अंक मिलें, संबंधित NCERT उप-टॉपिक स्वतः कमज़ोर सूची में जुड़ जाता है।')}
      </div>
      <div class="weak-topic-list">
        ${topicRows
          .map((row) => {
            const errSuffix = row.errors > 0 ? ` · ${row.errors} ${ui('err', 'त्रुटि')}` : '';
            const stText =
              row.status === 'weak'
                ? `${ui('Weak', 'कमज़ोर')} · ${row.pct}% (${row.correct}/${row.total}${errSuffix})`
                : row.status === 'strong'
                  ? `${ui('Strong', 'मज़बूत')} · ${row.pct}% (${row.correct}/${row.total})`
                  : ui('Unrevised', 'अभी अभ्यास नहीं');
            const stColor = row.status === 'weak' ? 'var(--danger)' : row.status === 'strong' ? 'var(--ok)' : 'var(--warn)';
            return `
              <div class="weak-topic-row">
                <div style="min-width:0;flex:1;">
                  <div class="weak-topic-name">${esc(row.topic)}</div>
                  <div class="weak-topic-meta">
                    <span>${esc(row.chapterLabel)}</span> · <span style="color:${stColor};font-weight:800;">${esc(stText)}</span>
                  </div>
                </div>
                <div style="display:flex;gap:5px;flex-shrink:0;">
                  <button type="button" class="btn btn-sm" data-rev-action="drill-topic" data-drill-topic="${esc(row.topic)}" data-drill-mode="flashcards">🃏 ${ui('Cards', 'कार्ड')}</button>
                  <button type="button" class="btn btn-primary btn-sm" data-rev-action="drill-topic" data-drill-topic="${esc(row.topic)}" data-drill-mode="true_false">✓/✕ ${ui('Drill', 'अभ्यास')}</button>
                </div>
              </div>
            `;
          })
          .join('')}
      </div>
    `;
  } else if (state.qrMode === 'flashcards') {
    const filterRowHtml = renderFlashcardFilterBarHtml({
      subjectId: state.qrSubjectId,
      bioDefsOnly: state.qrBioDefsOnly,
      searchQuery: state.qrFcSearch,
      activeFilter: state.qrFcFilter,
      t: ui,
    });
    bodyHtml = `
      ${activeTopicBanner}
      ${filterRowHtml}
      <div id="qrFcDeckArea">${renderWebQrFlashcardDeckHtml(cards, knownCount, dueTodayCount, isUrQr)}</div>
    `;
  } else if (state.qrMode === 'due_today') {
    if (dueQueue.length === 0) {
      bodyHtml = `
        <div class="rapid-sheet-box" style="text-align:center;padding:18px 12px;">
          <div style="font-size:26px;margin-bottom:4px;">🎉</div>
          <div style="font-weight:800;font-size:14px;color:var(--ok);margin-bottom:4px;">${ui('All Spaced Repetition Reviews Done for Today!', 'आज के सभी स्पेस्ड-रिविज़न कार्ड पूर्ण!')}</div>
          <div style="font-size:12px;color:var(--muted);margin-bottom:10px;">
            ${ui('Cards marked "Hard" or questions missed in tests automatically appear here using 1-day → 3-day → 7-day intervals.', '"कठिन" चिह्नित कार्ड या टेस्ट में गलत प्रश्न 1-दिन → 3-दिन → 7-दिन अंतराल से यहाँ स्वतः जुड़ते हैं।')}
          </div>
          <button type="button" class="btn btn-primary btn-sm" data-web-qr-tab="flashcards">🃏 ${ui('Practice New Flashcards', 'नए फ्लैशकार्ड अभ्यास करें')}</button>
        </div>
      `;
    } else {
      if (state.qrDueIdx >= dueQueue.length) state.qrDueIdx = 0;
      const item = dueQueue[state.qrDueIdx] || dueQueue[0];
      const isUrDue = isUrduSubjectId(item.subjectId) || containsUrduScript(`${item.front} ${item.back}`);
      const nextStepDays = item.intervalDays < 1 ? 1 : item.intervalDays < 3 ? 3 : 7;
      bodyHtml = `
        <div class="qr-stat-strip">
          <span>⏰ ${ui('Due Queue', 'आज देय')}: <strong>${state.qrDueIdx + 1}/${dueQueue.length}</strong> · ${esc(item.tag)}</span>
          <span style="color:var(--brand);font-weight:800;">${ui(`Next: +${nextStepDays}d`, `अगला: +${nextStepDays} दिन`)}</span>
        </div>
        <div class="fc-swipe-wrap">
          <div class="fc-swipe-card-shell" id="webQrDueSwipeShell">
            <div class="fc-swipe-stamp stamp-right">✓ ${ui('Known', 'याद')}</div>
            <div class="fc-swipe-stamp stamp-left">↻ ${ui('Revise', 'दोहराएं')}</div>
            <div class="fc-scene ${isUrDue ? 'rtl-urdu urdu-text' : ''}" ${isUrDue ? 'dir="rtl" lang="ur"' : ''}>
              <div class="fc-card ${state.qrDueFlipped ? 'flipped' : ''}" id="webQrDueFlipCard" data-rev-action="due-flip" role="button" tabindex="0">
                <div class="fc-face fc-front">
                  <div class="fc-tag">⏰ ${esc(item.tag)}</div>
                  <div class="fc-body">${escMath(item.front)}</div>
                  <div class="fc-hint"><span>${ui('Tap to flip · Swipe to rate', 'पलटने के लिए टैप · रेट हेतु स्वाइप')}</span><span>↻</span></div>
                </div>
                <div class="fc-face fc-back">
                  <div class="fc-tag">${ui('Spaced Recall Key (1d · 3d · 7d)', 'स्पेस्ड रिकॉल उत्तर (1d · 3d · 7d)')}</div>
                  <div class="fc-body">${escMath(item.back)}</div>
                  <div class="fc-hint"><span>${ui(`Good/Easy → scheduled in +${nextStepDays}d`, `अच्छा/आसान → ${nextStepDays} दिन बाद दोहराव`)}</span><span>✓</span></div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div class="fc-rate-row">
          <button type="button" class="fc-rate-btn is-hard" data-rev-action="due-rate" data-due-grade="hard" data-due-rate="revise" data-due-kind="${esc(item.kind)}" data-due-id="${esc(item.id)}" data-due-sub="${esc(item.subjectId)}" data-due-ch="${item.chapterId}" data-due-topic="${esc(item.topic || '')}">↻ ${ui('Hard', 'कठिन')}</button>
          <button type="button" class="fc-rate-btn is-good" data-rev-action="due-rate" data-due-grade="good" data-due-rate="known" data-due-kind="${esc(item.kind)}" data-due-id="${esc(item.id)}" data-due-sub="${esc(item.subjectId)}" data-due-ch="${item.chapterId}" data-due-topic="${esc(item.topic || '')}">✓ ${ui(`Good (+${nextStepDays}d)`, `अच्छा (+${nextStepDays}d)`)}</button>
          <button type="button" class="fc-rate-btn is-easy" data-rev-action="due-rate" data-due-grade="easy" data-due-rate="known" data-due-kind="${esc(item.kind)}" data-due-id="${esc(item.id)}" data-due-sub="${esc(item.subjectId)}" data-due-ch="${item.chapterId}" data-due-topic="${esc(item.topic || '')}">⚡ ${ui('Easy (+7d)', 'आसान (+7d)')}</button>
        </div>
        ${renderCardPrevNextBarHtml({
          flipAttr: 'data-rev-action="due-flip"',
          flipLabel: ui('Flip', 'पलटें'),
          prevAttr: 'data-rev-action="due-nav" data-due-nav="-1"',
          nextAttr: 'data-rev-action="due-nav" data-due-nav="1"',
          t: ui,
        })}
      `;
    }
  } else if (state.qrMode === 'diagram_quiz') {
    const diagrams = getDiagramEntriesForCurrentScope(useEnQr);
    if (diagrams.length === 0) {
      bodyHtml = `
        <div class="rapid-sheet-box" style="text-align:center;padding:16px 12px;">
          <div style="font-size:22px;margin-bottom:4px;">🔬</div>
          <div style="font-weight:800;font-size:13.5px;color:var(--ink);margin-bottom:4px;">${ui('Interactive NCERT Diagrams Available in Science & Maths', 'इंटरैक्टिव NCERT आरेख विज्ञान व गणित में उपलब्ध हैं')}</div>
          <div style="font-size:12px;color:var(--muted);margin-bottom:10px;">${ui('Switch instantly to practice labeled board diagrams:', 'नामांकित बोर्ड आरेख अभ्यास के लिए तुरंत विषय चुनें:')}</div>
          <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:8px;">
            <button type="button" class="btn btn-primary btn-sm" data-diag-switch-sub="biology">🧬 ${ui('Biology', 'जीव विज्ञान')}</button>
            <button type="button" class="btn btn-sm" data-diag-switch-sub="physics">⚡ ${ui('Physics', 'भौतिकी')}</button>
            <button type="button" class="btn btn-sm" data-diag-switch-sub="chemistry">🧪 ${ui('Chemistry', 'रसायन विज्ञान')}</button>
            <button type="button" class="btn btn-sm" data-diag-switch-sub="mathematics">📐 ${ui('Mathematics', 'गणित')}</button>
          </div>
        </div>
      `;
    } else {
      if (state.qrDiagramIdx >= diagrams.length) state.qrDiagramIdx = 0;
      const diag = diagrams[state.qrDiagramIdx] || diagrams[0];
      const diagMode: DiagramLabMode = state.qrDiagramMode || 'explore';

      // Extract labels cleanly via initial probe
      const baseLabels = buildInteractiveDiagramSvg(diag.svgRaw, { mode: 'explore', diagId: diag.id }).labels;
      const totalParts = baseLabels.length;

      // Initialize per-diagram state cleanly on demand
      if (!state.qrDiagramActivePin[diag.id] && baseLabels.length > 0) {
        state.qrDiagramActivePin[diag.id] = baseLabels[0].num;
      }
      if (!state.qrDiagramMatchMatched[diag.id]) state.qrDiagramMatchMatched[diag.id] = {};
      const matchedMap = state.qrDiagramMatchMatched[diag.id];

      // Multi-pin labeling state (all pins labeled at once, graded on Check)
      if (!state.qrDiagramLabelAssign[diag.id]) state.qrDiagramLabelAssign[diag.id] = {};
      const labelAssign = state.qrDiagramLabelAssign[diag.id];
      const labelChecked = Boolean(state.qrDiagramLabelChecked[diag.id]);
      const labelGrades: Record<number, 'correct' | 'wrong'> = {};
      if (labelChecked) {
        baseLabels.forEach((l) => {
          labelGrades[l.num] = labelAssign[l.num] === l.num ? 'correct' : 'wrong';
        });
      }
      const labelAssignedCount = Object.keys(labelAssign).length;

      if (diagMode === 'match') {
        const curSelPin = state.qrDiagramMatchSelectedPin[diag.id];
        const curSelLabel = state.qrDiagramMatchSelectedLabel[diag.id];
        if (curSelPin && matchedMap[curSelPin]) {
          state.qrDiagramMatchSelectedPin[diag.id] = null;
        }
        if (curSelLabel && matchedMap[curSelLabel]) {
          state.qrDiagramMatchSelectedLabel[diag.id] = null;
        }
      }

      // Initialize Quiz state deterministically for this diagram
      let qz = state.qrDiagramQuizState[diag.id];
      if (!qz || qz.order.length !== totalParts) {
        const seed = diag.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) + 17;
        qz = {
          order: seededShuffle(
            baseLabels.map((l) => l.num),
            seed,
          ),
          idx: 0,
          results: {},
          chosenOpt: null,
          score: 0,
        };
        state.qrDiagramQuizState[diag.id] = qz;
      }

      const activeQuizTargetPin =
        diagMode === 'quiz' && qz.idx < qz.order.length ? qz.order[qz.idx] : null;
      const wrongMatchInfo = state.qrDiagramMatchWrong[diag.id] || null;

      const rendered = buildInteractiveDiagramSvg(diag.svgRaw, {
        mode: diagMode,
        diagId: diag.id,
        activePin:
          diagMode === 'explore'
            ? state.qrDiagramActivePin[diag.id] || null
            : diagMode === 'match'
              ? state.qrDiagramMatchSelectedPin[diag.id] || null
              : diagMode === 'label'
                ? state.qrDiagramLabelSelectedPin[diag.id] || null
                : null,
        matchedPins: matchedMap,
        wrongPin: diagMode === 'match' && wrongMatchInfo ? wrongMatchInfo.pin : null,
        quizTargetPin: activeQuizTargetPin,
        quizResults: qz.results,
        assignedLabels: diagMode === 'label' ? labelAssign : undefined,
        labelGrades: diagMode === 'label' && labelChecked ? labelGrades : undefined,
      });

      const matchedCount = baseLabels.filter((l) => matchedMap[l.num]).length;
      const quizAnsweredCount = Object.keys(qz.results).length;
      const diagTitle = useEnQr && diag.titleEn ? diag.titleEn : diag.title;

      // Mode-specific interactive bottom panel
      let labPanelHtml = '';
      if (diagMode === 'explore') {
        const selPin = state.qrDiagramActivePin[diag.id] || (baseLabels[0]?.num ?? 1);
        const selLbl = baseLabels.find((l) => l.num === selPin) || baseLabels[0];
        const note = selLbl ? getDiagramPartNote(selLbl.text, state.qrSubjectId, useEnQr) : null;
        labPanelHtml = `
          ${
            note
              ? `<div class="diag-inspect-card" role="region" aria-live="polite">
                  <div class="diag-inspect-head">
                    <span class="diag-inspect-badge">${selPin}</span>
                    <strong>${esc(note.title)}</strong>
                    <span class="diag-inspect-tag">NCERT ${esc(diag.caption || `Ch ${diag.chapterId}`)}</span>
                  </div>
                  <p class="diag-inspect-fn">${esc(note.fn)}</p>
                  <div class="diag-inspect-tip">💡 ${esc(note.examTip)}</div>
                </div>`
              : ''
          }
          <div class="diag-part-pills" role="list">
            ${baseLabels
              .map(
                (lbl) => `
              <button type="button" class="diag-pin-chip ${lbl.num === selPin ? 'active-inspect' : ''}" data-diagram-pin="${lbl.num}" data-diag-id="${esc(diag.id)}">
                <span class="diag-pin-badge">${lbl.num}</span>
                <span>${esc(lbl.text)}</span>
              </button>`,
              )
              .join('')}
          </div>
        `;
      } else if (diagMode === 'match') {
        const allMatched = totalParts > 0 && matchedCount === totalParts;
        const mistakes = state.qrDiagramMatchMistakes[diag.id] || 0;
        const matchAcc = totalParts > 0 ? Math.max(0, Math.round((totalParts / Math.max(totalParts, totalParts + mistakes)) * 100)) : 100;
        const selectedPin = state.qrDiagramMatchSelectedPin[diag.id] || null;
        const selectedLabel = state.qrDiagramMatchSelectedLabel[diag.id] || null;
        const selectedLabelObj = selectedLabel ? baseLabels.find((l) => l.num === selectedLabel) : null;
        const lastMatchedTip = state.qrDiagramMatchLastMatched[diag.id] || null;
        const shuffledLabels = seededShuffle(
          baseLabels,
          diag.id.split('').reduce((a, c) => a + c.charCodeAt(0), 0) + 53,
        );

        labPanelHtml = allMatched
          ? `
            <div class="diag-complete-banner success">
              <div class="diag-complete-head">
                <div>
                  <div class="diag-complete-title">🎉 ${ui(`All ${totalParts}/${totalParts} Parts Matched!`, `सभी ${totalParts}/${totalParts} भाग सही मिले!`)}</div>
                  <div class="diag-complete-sub">${ui(`Accuracy: ${matchAcc}% · Mistakes: ${mistakes} · Ready for 5M Board Diagram`, `सटीकता: ${matchAcc}% · त्रुटियाँ: ${mistakes} · 5M बोर्ड आरेख तैयार`)}</div>
                </div>
                <span class="diag-acc-pill">${matchAcc}%</span>
              </div>
              <div class="diag-complete-badges">
                ${baseLabels
                  .map((l) => `<span class="diag-matched-tag">✓ (${l.num}) ${esc(l.text)}</span>`)
                  .join('')}
              </div>
              <div class="diag-complete-actions">
                <button type="button" class="btn btn-sm" id="btnDiagReset" data-rev-action="diag-reset" data-diag-id="${esc(diag.id)}">↻ ${ui('Retry', 'पुनः प्रयास')}</button>
                <button type="button" class="btn btn-primary btn-sm" id="btnDiagNext" data-rev-action="diag-next" data-diag-total="${diagrams.length}">${ui('Next Diagram →', 'अगला आरेख →')}</button>
              </div>
            </div>
          `
          : `
            <div class="diag-match-instruction">
              <span>${
                selectedPin
                  ? ui(
                      `Pin (${selectedPin}) selected — tap the matching NCERT label below:`,
                      `पिन (${selectedPin}) चयनित — नीचे इसका सही NCERT लेबल टैप करें:`,
                    )
                  : selectedLabelObj
                    ? ui(
                        `"${selectedLabelObj.text}" selected — now tap its Pin on the diagram:`,
                        `"${selectedLabelObj.text}" चयनित — अब आरेख पर इसका पिन टैप करें:`,
                      )
                    : ui('Tap any Pin OR Answer Label first, then tap its match.', 'पहले कोई पिन या लेबल टैप करें, फिर उसका सही मिलान चुनें।')
              }</span>
              <span class="diag-progress-pill">${ui('Matched', 'मिले')}: ${matchedCount} / ${totalParts} ✓${mistakes > 0 ? ` · ✕ ${mistakes}` : ''}</span>
            </div>
            ${
              lastMatchedTip
                ? `<div class="diag-match-tooltip" role="status" aria-live="polite">
                    <div class="diag-match-tooltip-title">✓ Pin ${lastMatchedTip.pin}: ${esc(lastMatchedTip.title)}</div>
                    <div>${esc(lastMatchedTip.fn)}</div>
                    ${lastMatchedTip.examTip ? `<div style="margin-top:3px;font-weight:700;opacity:0.9;">💡 ${esc(lastMatchedTip.examTip)}</div>` : ''}
                  </div>`
                : ''
            }
            <div class="diag-pin-slot-row">
              ${baseLabels
                .map((l) => {
                  const pinN = Number(l.num);
                  const isM = Boolean(matchedMap[pinN] || (matchedMap as Record<string, boolean>)[String(pinN)]);
                  const isSel = selectedPin !== null && Number(selectedPin) === pinN;
                  const isW = Boolean(wrongMatchInfo && Number(wrongMatchInfo.pin) === pinN);
                  const inlineStyle = isM
                    ? 'background:#10b981 !important;border:2px solid #059669 !important;color:#ffffff !important;opacity:1 !important;'
                    : isW
                      ? 'background:#ef4444 !important;border:2px solid #dc2626 !important;color:#ffffff !important;opacity:1 !important;'
                      : isSel
                        ? 'background:rgba(59,130,246,0.22) !important;border:2px solid #3b82f6 !important;color:inherit !important;opacity:1 !important;'
                        : '';
                  return `<button type="button" class="diag-slot-btn ${isM ? 'is-matched' : ''} ${isSel ? 'is-selected' : ''} ${isW ? 'is-wrong-shake' : ''}"${inlineStyle ? ` style="${inlineStyle}"` : ''} data-diagram-pin="${pinN}" data-diag-id="${esc(diag.id)}" ${isM ? 'disabled' : ''}>${isM ? `✓ ${pinN}` : `Pin ${pinN}`}</button>`;
                })
                .join('')}
            </div>
            <div class="diagram-pins-grid">
              ${shuffledLabels
                .map((lbl) => {
                  const lblN = Number(lbl.num);
                  const isM = Boolean(matchedMap[lblN] || (matchedMap as Record<string, boolean>)[String(lblN)]);
                  const isSelLbl = selectedLabel !== null && Number(selectedLabel) === lblN;
                  const isW = Boolean(wrongMatchInfo && Number(wrongMatchInfo.labelNum) === lblN);
                  const inlineStyle = isM
                    ? 'background:#10b981 !important;border:2px solid #059669 !important;color:#ffffff !important;opacity:1 !important;'
                    : isW
                      ? 'background:#ef4444 !important;border:2px solid #dc2626 !important;color:#ffffff !important;opacity:1 !important;'
                      : isSelLbl
                        ? 'background:rgba(59,130,246,0.22) !important;border:2px solid #3b82f6 !important;color:inherit !important;opacity:1 !important;'
                        : '';
                  return `<button type="button" class="diag-match-pill ${isM ? 'is-matched' : ''} ${isSelLbl ? 'is-selected' : ''} ${isW ? 'is-wrong-shake' : ''}"${inlineStyle ? ` style="${inlineStyle}"` : ''} data-diagram-label="${lblN}" data-diag-match-label="${lblN}" data-diag-id="${esc(diag.id)}" data-diag-label-text="${esc(lbl.text)}" ${isM ? 'disabled' : ''}>
                    <span class="diag-match-icon">${isM ? '✓' : isW ? '✕' : isSelLbl ? '●' : '•'}</span>
                    <span>${esc(lbl.text)}</span>
                  </button>`;
                })
                .join('')}
            </div>
          `;
      } else if (diagMode === 'label') {
        // Multi-Pin Labeling Mode: every pin of the diagram is labeled at once
        const selectedPin = state.qrDiagramLabelSelectedPin[diag.id] || null;
        const correctCount = baseLabels.filter((l) => labelAssign[l.num] === l.num).length;
        const scorePct = totalParts > 0 ? Math.round((correctCount / totalParts) * 100) : 0;
        const shuffledLabels = seededShuffle(
          baseLabels,
          diag.id.split('').reduce((a, c) => a + c.charCodeAt(0), 0) + 71,
        );
        const findAssignedPin = (labelNum: number): number | null => {
          const hit = Object.entries(labelAssign).find(([, ln]) => Number(ln) === labelNum);
          return hit ? Number(hit[0]) : null;
        };

        labPanelHtml = labelChecked
          ? `
            <div class="diag-complete-banner ${scorePct >= 75 ? 'success' : 'review'}">
              <div class="diag-complete-head">
                <div>
                  <div class="diag-complete-title">🏆 ${ui(`Multi-Pin Labeling Complete · Score ${correctCount}/${totalParts}`, `मल्टी-पिन लेबलिंग पूर्ण · स्कोर ${correctCount}/${totalParts}`)}</div>
                  <div class="diag-complete-sub">${ui('All pins were labeled together. Missed parts are logged to Weak Topics.', 'सभी पिन एक साथ भरे गए। छूटे भाग Weak Topics में सेव हुए।')}</div>
                </div>
                <span class="diag-acc-pill">${scorePct}%</span>
              </div>
              <div class="diag-complete-badges">
                ${baseLabels
                  .map((l) => {
                    const ok = labelAssign[l.num] === l.num;
                    const chosen = labelAssign[l.num]
                      ? baseLabels.find((b) => b.num === labelAssign[l.num])?.text || `Pin ${labelAssign[l.num]}`
                      : ui('Not labeled', 'नहीं भरा');
                    return `<span class="${ok ? 'diag-matched-tag' : 'diag-missed-tag'}">${ok ? '✓' : '✕'} (${l.num}) ${esc(l.text)}${
                      ok ? '' : ` · ${ui('you chose:', 'आपने चुना:')} ${esc(chosen)}`
                    }</span>`;
                  })
                  .join('')}
              </div>
              <div class="diag-complete-actions">
                <button type="button" class="btn btn-sm" id="btnDiagReset" data-diag-id="${esc(diag.id)}">↻ ${ui('Retry Labeling', 'पुनः भरें')}</button>
                <button type="button" class="btn btn-primary btn-sm" id="btnDiagNext" data-diag-total="${diagrams.length}">${ui('Next Diagram →', 'अगला आरेख →')}</button>
              </div>
            </div>
          `
          : `
            <div class="diag-match-instruction">
              <span>${
                selectedPin
                  ? ui(
                      `Pin (${selectedPin}) selected — tap its correct label below:`,
                      `पिन (${selectedPin}) चयनित — नीचे इसका सही लेबल टैप करें:`,
                    )
                  : ui(
                      'Tap any numbered Pin on the diagram, then assign its label. Label every pin at once.',
                      'आरेख पर कोई भी क्रमांकित पिन टैप करें, फिर उसका लेबल चुनें। सभी पिन एक साथ भरें।',
                    )
              }</span>
              <span class="diag-progress-pill">${ui('Labeled', 'भरे')}: ${labelAssignedCount} / ${totalParts}</span>
            </div>
            <div class="diag-pin-slot-row">
              ${baseLabels
                .map((l) => {
                  const assignedLbl = labelAssign[l.num];
                  const isSel = selectedPin === l.num;
                  return `<button type="button" class="diag-slot-btn ${assignedLbl ? 'is-assigned' : ''} ${isSel ? 'is-selected' : ''}" data-diagram-pin="${l.num}" data-diag-id="${esc(diag.id)}">${
                    assignedLbl ? `✓ ${l.num} → ${assignedLbl}` : `Pin ${l.num}`
                  }</button>`;
                })
                .join('')}
            </div>
            <div class="diagram-pins-grid">
              ${shuffledLabels
                .map((lbl) => {
                  const assignedPin = findAssignedPin(lbl.num);
                  return `<button type="button" class="diag-match-pill ${assignedPin ? 'is-assigned' : ''}" data-diagram-label="${lbl.num}" data-diag-match-label="${lbl.num}" data-diag-id="${esc(diag.id)}" data-diag-label-text="${esc(lbl.text)}">
                    <span class="diag-match-icon">${assignedPin ? `→${assignedPin}` : '•'}</span>
                    <span>${esc(lbl.text)}</span>
                  </button>`;
                })
                .join('')}
            </div>
            <div class="diag-check-bar">
              <button type="button" class="btn btn-primary btn-sm" id="btnDiagLabelCheck" data-diag-id="${esc(diag.id)}" ${labelAssignedCount < totalParts ? 'disabled' : ''}>✓ ${ui('Check Answers', 'उत्तर जाँचें')}</button>
              <span class="diag-check-hint">${
                labelAssignedCount < totalParts
                  ? ui(`${totalParts - labelAssignedCount} pin(s) left`, `${totalParts - labelAssignedCount} पिन शेष`)
                  : ui('All pins labeled — check now!', 'सभी पिन भरे — अब जाँचें!')
              }</span>
            </div>
          `;
      } else {
        // Diagram Quiz Mode
        const quizDone = totalParts > 0 && quizAnsweredCount >= totalParts;
        const quizPct = totalParts > 0 ? Math.round((qz.score / totalParts) * 100) : 0;

        if (quizDone) {
          const missedLabels = baseLabels.filter((l) => qz.results[l.num] === 'wrong');
          labPanelHtml = `
            <div class="diag-complete-banner ${quizPct >= 75 ? 'success' : 'review'}">
              <div class="diag-complete-head">
                <div>
                  <div class="diag-complete-title">🏆 ${ui(`Diagram Quiz Complete · Score ${qz.score}/${totalParts}`, `आरेख क्विज़ पूर्ण · स्कोर ${qz.score}/${totalParts}`)}</div>
                  <div class="diag-complete-sub">${
                    missedLabels.length > 0
                      ? ui(
                          `${missedLabels.length} missed part(s) logged to Weak Topics for smart revision.`,
                          `${missedLabels.length} छूटे भाग Weak Topics में सेव किए गए।`,
                        )
                      : ui('Perfect recall! You nailed every single NCERT label.', 'शानदार! आपने हर NCERT लेबल बिल्कुल सही पहचाना।')
                  }</div>
                </div>
                <span class="diag-acc-pill">${quizPct}%</span>
              </div>
              <div class="diag-complete-badges">
                ${baseLabels
                  .map((l) => {
                    const ok = qz.results[l.num] === 'correct';
                    return `<span class="${ok ? 'diag-matched-tag' : 'diag-missed-tag'}">${ok ? '✓' : '✕'} (${l.num}) ${esc(l.text)}</span>`;
                  })
                  .join('')}
              </div>
              <div class="diag-complete-actions">
                <button type="button" class="btn btn-sm" id="btnDiagReset" data-diag-id="${esc(diag.id)}">↻ ${ui('Retry Quiz', 'पुनः क्विज़')}</button>
                <button type="button" class="btn btn-primary btn-sm" id="btnDiagNext" data-diag-total="${diagrams.length}">${ui('Next Diagram →', 'अगला आरेख →')}</button>
              </div>
            </div>
          `;
        } else if (activeQuizTargetPin !== null) {
          const targetLbl = baseLabels.find((l) => l.num === activeQuizTargetPin) || baseLabels[0];
          const distractors = seededShuffle(
            baseLabels.filter((l) => l.num !== targetLbl.num),
            activeQuizTargetPin * 31 + diag.id.length * 13,
          ).slice(0, 3);
          const quizOpts = seededShuffle([targetLbl, ...distractors], activeQuizTargetPin * 17 + 9);
          const answeredState = qz.results[targetLbl.num] || null;
          const note = getDiagramPartNote(targetLbl.text, state.qrSubjectId, useEnQr);

          labPanelHtml = `
            <div class="diag-quiz-box">
              <div class="diag-quiz-prompt-row">
                <span class="diag-quiz-qnum">Q ${qz.idx + 1}/${totalParts}</span>
                <span class="diag-quiz-prompt">${ui('Identify the pulsing (?) structure highlighted on the diagram:', 'आरेख पर चमकती (?) संरचना को पहचानें:')}</span>
                <span class="diag-quiz-score">${ui('Score', 'स्कोर')}: <strong>${qz.score}/${quizAnsweredCount}</strong></span>
              </div>
              <div class="diag-quiz-opts">
                ${quizOpts
                  .map((opt) => {
                    let cls = '';
                    if (answeredState) {
                      if (opt.num === targetLbl.num) cls = 'is-correct';
                      else if (qz.chosenOpt === opt.num) cls = 'is-wrong';
                    }
                    return `<button type="button" class="diag-quiz-opt ${cls}" data-diag-quiz-opt="${opt.num}" data-diag-quiz-target="${targetLbl.num}" data-diag-id="${esc(diag.id)}" data-diag-ch="${diag.chapterId}" data-diag-target-text="${esc(targetLbl.text)}">
                      <span>${esc(opt.text)}</span>
                      ${answeredState && opt.num === targetLbl.num ? '<span class="diag-opt-mark">✓</span>' : ''}
                      ${answeredState && qz.chosenOpt === opt.num && opt.num !== targetLbl.num ? '<span class="diag-opt-mark">✕</span>' : ''}
                    </button>`;
                  })
                  .join('')}
              </div>
              ${
                answeredState
                  ? `<div class="diag-quiz-feedback ${answeredState === 'correct' ? 'is-correct' : 'is-wrong'}">
                      <div style="font-weight:800;margin-bottom:3px;">${
                        answeredState === 'correct'
                          ? `✓ ${ui('Correct!', 'बिल्कुल सही!')} — ${esc(targetLbl.text)}`
                          : `✕ ${ui('Correct Answer:', 'सही उत्तर:')} ${esc(targetLbl.text)} ${ui('(Added to Weak Topics)', '(Weak Topics में जोड़ा गया)')}`
                      }</div>
                      <div style="font-size:11.6px;line-height:1.45;">${esc(note.fn)}</div>
                      <div style="margin-top:8px;display:flex;justify-content:flex-end;">
                        <button type="button" class="btn btn-primary btn-sm" id="btnDiagQuizNext" data-diag-id="${esc(diag.id)}">${
                          qz.idx + 1 < totalParts ? ui('Next Part →', 'अगला भाग →') : ui('View Quiz Result →', 'परिणाम देखें →')
                        }</button>
                      </div>
                    </div>`
                  : ''
              }
            </div>
          `;
        }
      }

      bodyHtml = `
        <div class="qr-stat-strip">
          <span>🔬 <strong>${esc(diagTitle)}</strong></span>
          <span style="font-variant-numeric:tabular-nums;">${
            diagMode === 'explore'
              ? `${totalParts} ${ui('Parts', 'भाग')}`
              : diagMode === 'match'
                ? `${ui('Matched', 'मिले')}: <strong style="color:#10b981;">${matchedCount}/${totalParts}</strong>`
                : diagMode === 'label'
                  ? `${ui('Labeled', 'भरे')}: <strong style="color:#7c3aed;">${labelAssignedCount}/${totalParts}</strong>`
                  : `${ui('Score', 'स्कोर')}: <strong style="color:#10b981;">${qz.score}/${totalParts}</strong>`
          }</span>
        </div>

        <div class="diagram-picker-strip">
          ${
            state.qrSelectedChapters.size > 0
              ? `<button type="button" class="d3-filter-chip ${state.qrDiagramWholeSubject ? 'active' : ''}" data-diag-whole-subject="1" title="${ui('Browse diagrams from every chapter', 'हर अध्याय के आरेख देखें')}">📚 ${ui('Whole Subject', 'पूरा विषय')} (${diagrams.length})</button>`
              : ''
          }
          ${diagrams
            .map(
              (d, di) =>
                `<button type="button" class="d3-filter-chip ${di === state.qrDiagramIdx ? 'active' : ''}" data-diag-select="${di}">${d.curated ? '⭐ ' : ''}Ch ${d.chapterId} · ${esc((useEnQr && d.titleEn ? d.titleEn : d.title).replace(/^Ch \d+:\s*/, '').slice(0, 44))}</button>`,
            )
            .join('')}
        </div>

        <div class="diag-mode-bar" role="tablist" aria-label="${ui('Diagram Lab Modes', 'डायग्राम लैब मोड')}">
          <button type="button" class="diag-mode-btn ${diagMode === 'explore' ? 'active' : ''}" data-diag-mode="explore">🔍 ${ui('Explore Parts', 'भाग जानें')}</button>
          <button type="button" class="diag-mode-btn ${diagMode === 'match' ? 'active' : ''}" data-diag-mode="match">🧩 ${ui('Match Labels', 'लेबल मिलाएँ')}</button>
          <button type="button" class="diag-mode-btn ${diagMode === 'label' ? 'active' : ''}" data-diag-mode="label">📌 ${ui('Label All Pins', 'सभी पिन भरें')}</button>
          <button type="button" class="diag-mode-btn ${diagMode === 'quiz' ? 'active' : ''}" data-diag-mode="quiz">🎯 ${ui('Diagram Quiz', 'आरेख क्विज़')}</button>
          <button type="button" class="diag-mode-reset" id="btnDiagResetTop" data-diag-id="${esc(diag.id)}" title="${ui('Reset Diagram', 'रीसेट')}">↻ ${ui('Reset', 'रीसेट')}</button>
        </div>

        <div class="diagram-quiz-stage" data-diag-id="${esc(diag.id)}" data-diag-mode="${diagMode}">
          ${rendered.maskedSvg}
        </div>

        ${labPanelHtml}
      `;
    }
  } else if (state.qrMode === 'last_hour') {
    const lhChapters = state.qrSelectedChapters.size > 0 ? activeChapters : fullSub.chapters;
    const digests = buildLastHourSubjectDigest(lhChapters, useEnQr);
    const subLabel = qrSubSummary ? formatSubjectDisplayName(qrSubSummary) : state.qrSubjectId;
    bodyHtml = `
      <div class="qr-stat-strip" style="align-items:center;">
        <div>
          <strong style="font-size:13.2px;color:var(--brand-dark);">⚡ ${esc(subLabel)} — ${ui('1-Page Exam-Morning Last-Hour Sheet', '1-पेज परीक्षा-सुबह लास्ट-आवर शीट')}</strong>
          <div style="font-size:11.2px;color:var(--muted);">${ui(`All ${digests.length} chapters condensed into 1 printable A4 pocket sheet for 10-minute final revision.`, `सभी ${digests.length} अध्यायों के सूत्र, नियम व प्रमुख बिंदु 1 प्रिंटेबल A4 पेज में।`)}</div>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="btnPrintLastHourSheet">🖨️ ${ui('Print / Save 1-Page A4 PDF', '1-पेज A4 PDF प्रिंट / सेव')}</button>
      </div>
      <div class="last-hour-grid ${isUrQr ? 'rtl-urdu' : ''}" ${isUrQr ? 'dir="rtl" lang="ur"' : ''}>
        ${digests
          .map(
            (d) => `
          <div class="last-hour-card">
            <div class="last-hour-ch-title">Ch ${d.chapterId}. ${esc(d.title)}</div>
            <ul class="last-hour-list">
              ${d.items.map((it) => `<li>${escMath(it)}</li>`).join('')}
            </ul>
          </div>
        `,
          )
          .join('')}
      </div>
    `;
  } else if (state.qrMode === 'true_false') {
    const scopedTf = buildWebTrueFalseItems(state.qrSubjectId, activeChapters, state.qrSelectedTopic);
    const tfList =
      scopedTf.length > 0
        ? scopedTf
        : buildWebTrueFalseItems(state.qrSubjectId, fullSub.chapters, '');
    if (tfList.length === 0) {
      bodyHtml = `<div style="font-size:12.4px;color:var(--muted);">${ui('No True/False statements available for this scope.', 'इस दायरे के लिए सत्य/असत्य प्रश्न उपलब्ध नहीं हैं।')}</div>`;
    } else {
      if (state.qrTfIdx >= tfList.length) state.qrTfIdx = 0;
      const item = tfList[state.qrTfIdx];
      const userPick = state.qrTfAnswers[item.id];
      const answered = userPick !== undefined;
      const correctCount = tfList.filter((t) => state.qrTfAnswers[t.id] === t.isTrue).length;
      const doneCount = tfList.filter((t) => state.qrTfAnswers[t.id] !== undefined).length;
      const progPct = Math.round(((state.qrTfIdx + (answered ? 1 : 0)) / tfList.length) * 100);
      bodyHtml = `
        ${activeTopicBanner}
        <div class="qr-stat-strip">
          <span><strong>${state.qrTfIdx + 1}/${tfList.length}</strong> · Ch ${item.chapterId} · ${esc(item.topic)}</span>
          <span>${ui('Score', 'स्कोर')}: <strong style="color:var(--ok);">${correctCount}/${doneCount}</strong></span>
        </div>
        <div class="sprint-progress-track"><div class="sprint-progress-fill" style="width:${progPct}%;"></div></div>
        <div class="rapid-sheet-box ${isUrQr ? 'rtl-urdu' : ''}" ${isUrQr ? 'dir="rtl" lang="ur"' : ''}>
          <div style="font-size:11px;font-weight:800;color:var(--brand);text-transform:uppercase;margin-bottom:6px;">${ui('True or False Speed Check', 'सत्य या असत्य त्वरित जाँच')}</div>
          <div style="font-size:14.2px;font-weight:800;line-height:1.5;color:var(--ink);margin-bottom:12px;">${escMath(item.statement)}</div>
          <div class="tf-btn-row">
            <button type="button" class="tf-choice-btn ${answered && item.isTrue ? 'correct' : answered && userPick === true && !item.isTrue ? 'wrong' : ''}" data-rev-action="tf-pick" data-tf-pick="true" data-tf-id="${esc(item.id)}" data-tf-ans="${item.isTrue ? 'true' : 'false'}" data-tf-topic="${esc(item.topic)}" data-tf-ch="${item.chapterId}" ${answered ? 'disabled' : ''}>✓ ${ui('TRUE', 'सत्य')}</button>
            <button type="button" class="tf-choice-btn ${answered && !item.isTrue ? 'correct' : answered && userPick === false && item.isTrue ? 'wrong' : ''}" data-rev-action="tf-pick" data-tf-pick="false" data-tf-id="${esc(item.id)}" data-tf-ans="${item.isTrue ? 'true' : 'false'}" data-tf-topic="${esc(item.topic)}" data-tf-ch="${item.chapterId}" ${answered ? 'disabled' : ''}>✕ ${ui('FALSE', 'असत्य')}</button>
          </div>
          ${answered ? `<div class="explain-box" style="margin-top:10px;">${escMath(item.explanation)}</div>` : ''}
        </div>
        <div style="display:flex;justify-content:space-between;gap:8px;margin-top:10px;">
          <button type="button" class="btn btn-sm" data-rev-action="tf-nav" data-tf-nav="-1">◀ ${ui('Prev', 'पिछला')}</button>
          <button type="button" class="btn btn-sm" id="btnResetTfDrill" data-rev-action="tf-reset">↻ ${ui('Reset', 'रीसेट')}</button>
          <button type="button" class="btn btn-primary btn-sm" data-rev-action="tf-nav" data-tf-nav="1">${ui('Next', 'अगला')} ▶</button>
        </div>
      `;
    }
  } else if (state.qrMode === 'fill_blank') {
    const scopedFb = buildWebFillBlankItems(state.qrSubjectId, activeChapters, state.qrSelectedTopic);
    const fbList =
      scopedFb.length > 0
        ? scopedFb
        : buildWebFillBlankItems(state.qrSubjectId, fullSub.chapters, '');
    if (fbList.length === 0) {
      bodyHtml = `<div style="font-size:12.4px;color:var(--muted);">${ui('No formula/key-term blanks available for this scope.', 'इस दायरे के लिए सूत्र/रिक्त-स्थान प्रश्न उपलब्ध नहीं हैं।')}</div>`;
    } else {
      if (state.qrFbIdx >= fbList.length) state.qrFbIdx = 0;
      const item = fbList[state.qrFbIdx];
      const userPick = state.qrFbAnswers[item.id];
      const answered = userPick !== undefined;
      const isRightPick = answered && userPick.trim().toLowerCase() === item.answer.trim().toLowerCase();
      const correctCount = fbList.filter((f) => (state.qrFbAnswers[f.id] || '').trim().toLowerCase() === f.answer.trim().toLowerCase()).length;
      const doneCount = fbList.filter((f) => state.qrFbAnswers[f.id] !== undefined).length;
      const progPct = Math.round(((state.qrFbIdx + (answered ? 1 : 0)) / fbList.length) * 100);
      const blankSlotHtml = answered
        ? `<span class="fb-blank-slot ${isRightPick ? 'is-correct' : 'is-wrong'}">${isRightPick ? '✓ ' : '✕ '}${escMath(userPick)}</span>`
        : `<span class="fb-blank-slot">________</span>`;
      const promptWithBlankHtml = escMath(item.prompt).replace(/_{3,}/, blankSlotHtml);
      bodyHtml = `
        ${activeTopicBanner}
        <div class="qr-stat-strip">
          <span><strong>${state.qrFbIdx + 1}/${fbList.length}</strong> · Ch ${item.chapterId} · ${esc(item.topic)}</span>
          <span>${ui('Score', 'स्कोर')}: <strong style="color:var(--ok);">${correctCount}/${doneCount}</strong></span>
        </div>
        <div class="sprint-progress-track"><div class="sprint-progress-fill" style="width:${progPct}%;"></div></div>
        <div class="rapid-sheet-box ${isUrQr ? 'rtl-urdu' : ''}" ${isUrQr ? 'dir="rtl" lang="ur"' : ''}>
          <div style="font-size:11px;font-weight:800;color:var(--brand);text-transform:uppercase;margin-bottom:6px;">${ui('Complete Formula / Key Term', 'सूत्र / मुख्य पद पूरा करें')}</div>
          <div style="font-size:14.2px;font-weight:800;line-height:1.55;color:var(--ink);margin-bottom:12px;">${promptWithBlankHtml}</div>
          <div class="opt-grid">
            ${item.choices
              .map((chTxt) => {
                let cls = 'opt-choice';
                let mark = '';
                if (answered) {
                  if (chTxt.trim().toLowerCase() === item.answer.trim().toLowerCase()) {
                    cls += ' correct';
                    mark = ' ✓';
                  } else if (chTxt.trim().toLowerCase() === userPick.trim().toLowerCase()) {
                    cls += ' wrong';
                    mark = ' ✗';
                  }
                }
                return `<button type="button" class="${cls}" data-rev-action="fb-pick" data-fb-pick="${esc(chTxt)}" data-fb-id="${esc(item.id)}" data-fb-ans="${esc(item.answer)}" data-fb-topic="${esc(item.topic)}" data-fb-ch="${item.chapterId}" ${answered ? 'disabled' : ''}><span>${escMath(chTxt)}${mark}</span></button>`;
              })
              .join('')}
          </div>
          ${
            !answered
              ? `<div class="fb-text-form">
                  <input type="text" class="fb-text-input ${isUrQr ? 'rtl-urdu' : ''}" dir="${isUrQr ? 'rtl' : 'ltr'}" ${isUrQr ? 'lang="ur"' : ''} id="inputWebFbAnswer" placeholder="${ui('Or type answer directly…', 'या सीधे उत्तर लिखें…')}" data-fb-id="${esc(item.id)}" data-fb-ans="${esc(item.answer)}" data-fb-topic="${esc(item.topic)}" data-fb-ch="${item.chapterId}" />
                  <button type="button" class="btn btn-primary btn-sm" data-rev-action="fb-submit-text" data-fb-id="${esc(item.id)}" data-fb-ans="${esc(item.answer)}" data-fb-topic="${esc(item.topic)}" data-fb-ch="${item.chapterId}">${ui('Check', 'जांचें')}</button>
                </div>`
              : ''
          }
          ${answered ? `<div class="explain-box" style="margin-top:10px;"><strong>✓ ${escMath(item.answer)}</strong> — ${escMath(item.hint)}</div>` : ''}
        </div>
        <div style="display:flex;justify-content:space-between;gap:8px;margin-top:10px;">
          <button type="button" class="btn btn-sm" data-rev-action="fb-nav" data-fb-nav="-1">◀ ${ui('Prev', 'पिछला')}</button>
          <button type="button" class="btn btn-sm" id="btnResetFbDrill" data-rev-action="fb-reset">↻ ${ui('Reset', 'रीसेट')}</button>
          <button type="button" class="btn btn-primary btn-sm" data-rev-action="fb-nav" data-fb-nav="1">${ui('Next', 'अगला')} ▶</button>
        </div>
      `;
    }
  } else if (state.qrMode === 'rapid_sheet') {
    const rapidChapters = activeChapters.length > 0 ? activeChapters : fullSub.chapters.slice(0, 2);
    bodyHtml = rapidChapters
      .map((chItem) => {
        const rawFacts =
          useEnQr && chItem.importantFactsEn?.length
            ? chItem.importantFactsEn
            : chItem.importantFacts || [];
        const rawKeyGroups =
          useEnQr && chItem.keyPointGroupsEn?.length
            ? chItem.keyPointGroupsEn
            : chItem.keyPointGroups || [];
        const facts =
          qrTopicBadges.length > 0
            ? filterItemsByTopicScope(
                rawFacts,
                (f) => String(f || ''),
                () => chItem.id,
                state.topicTaxonomy,
                state.qrSubjectId,
                state.qrSelectedTopicIds,
                state.qrSelectedSubTopicIds,
                2,
              )
            : rawFacts;
        const keyGroups =
          qrTopicBadges.length > 0
            ? filterItemsByTopicScope(
                rawKeyGroups,
                (g) => `${g.heading} ${(g.points || []).join(' ')}`,
                () => chItem.id,
                state.topicTaxonomy,
                state.qrSubjectId,
                state.qrSelectedTopicIds,
                state.qrSelectedSubTopicIds,
                1,
              )
            : rawKeyGroups;
        const tbl = useEnQr && chItem.tableEn ? chItem.tableEn : chItem.table;
        const expMcqs = chItem.expected2027?.mcqs || [];
        const expShorts = chItem.expected2027?.shortQuestions || [];
        const chLbl = useEnQr ? chItem.titleEnglish || chItem.titleHindi || '' : chItem.titleHindi || '';
        const factCap = activeChapters.length > 1 ? 5 : 7;
        return `
          <div class="rapid-sheet-box ${isUrQr ? 'rtl-urdu' : ''}" style="margin-bottom:10px;" ${isUrQr ? 'dir="rtl" lang="ur"' : ''}>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
              <strong>⚡ Ch ${chItem.id}: ${esc(chLbl)}</strong>
              <button type="button" class="btn btn-sm" data-open-notes-sub="${esc(state.qrSubjectId)}" data-open-notes-ch="${chItem.id}">📖 ${ui('Full A4 Notes', 'पूर्ण A4 नोट्स')}</button>
            </div>
            ${facts.length ? `<h4>${isUrQr ? 'اہم فارمولے اور VVI نکات' : ui('Key Formulas, Exceptions & VVI Facts', 'मुख्य सूत्र, अपवाद और VVI तथ्य')}</h4><ul>${facts.slice(0, factCap).map((f) => `<li>${escMath(f)}</li>`).join('')}</ul>` : ''}
            ${keyGroups.length ? `<h4>${isUrQr ? 'فوری نظرثانی خلاصہ' : ui('High-Yield Concept Summary', 'त्वरित अवधारणा सारांश')}</h4><ul>${keyGroups.slice(0, 4).map((g) => `<li><strong>${escMath(g.heading)}:</strong> ${escMath(g.points.slice(0, 2).join(' · '))}</li>`).join('')}</ul>` : ''}
            ${
              tbl && tbl.headers.length
                ? `<h4>${escMath(tbl.title || ui('Quick Comparison Table', 'त्वरित तुलना तालिका'))}</h4>
                   <div style="overflow-x:auto;">
                     <table class="rapid-sheet-table">
                       <thead><tr>${tbl.headers.map((h) => `<th>${escMath(h)}</th>`).join('')}</tr></thead>
                       <tbody>${tbl.rows.slice(0, 4).map((r) => `<tr>${r.map((c) => `<td>${escMath(c)}</td>`).join('')}</tr>`).join('')}</tbody>
                     </table>
                   </div>`
                : ''
            }
            ${
              expMcqs.length || expShorts.length
                ? `<h4>🎯 ${isUrQr ? '2027 بورڈ متوقع نکات' : ui('2027 Board Expected High-Probability Pointers', '2027 बोर्ड संभावित महत्वपूर्ण बिंदु')}</h4>
                   <ul>
                     ${expMcqs
                       .slice(0, 3)
                       .map((m) => {
                         const opts = resolveMcqOptions(m, useEnQr);
                         return `<li><strong>${escMath(resolveMcqQuestion(m, useEnQr))}</strong> → ${escMath(opts[m.correctIndex] || '')}</li>`;
                       })
                       .join('')}
                     ${expShorts.slice(0, 2).map((s) => `<li><strong>2M:</strong> ${escMath(resolveSubjQuestion(s, useEnQr))}</li>`).join('')}
                   </ul>`
                : ''
            }
          </div>
        `;
      })
      .join('');
  } else if (state.qrMode === 'sprint') {
    if (!state.qrSprint) {
      bodyHtml = `
        <div class="rapid-sheet-box">
          <div style="font-weight:800;font-size:13.5px;color:var(--brand-dark);margin-bottom:4px;">🔥 ${ui('10-Question Timed Active Recall Sprint', '10-प्रश्न टाइम्ड एक्टिव रिकॉल स्प्रिंट')}</div>
          <div style="font-size:11.8px;color:var(--muted);margin-bottom:10px;">
            ${ui('5-minute timer · Pulls from your selected Unit/Chapters, Mistake Book & 2027 Expected PYQs.', '5 मिनट टाइमर · चयनित इकाई/अध्यायों, मिस्टेक बुक और 2027 संभावित PYQ से प्रश्न।')}
          </div>
          <div class="qr-stat-strip" style="padding-top:0;">
            <span>${ui('Sprints Done', 'पूर्ण स्प्रिंट')}: <strong>${state.quickRev.sprintsCompleted}</strong></span>
            <span>${ui('Best Accuracy', 'सर्वश्रेष्ठ सटीकता')}: <strong style="color:var(--ok);">${state.quickRev.sprintBestScore}%</strong></span>
          </div>
          <button type="button" class="btn btn-primary" style="width:100%;" id="btnWebStartQrSprint" data-rev-action="sprint-start">⚡ ${ui('Start 10Q Sprint (5:00)', '10 प्रश्न स्प्रिंट शुरू करें (5:00)')}</button>
        </div>
      `;
    } else if (state.qrSprint.finished) {
      const sp = state.qrSprint;
      let score = 0;
      sp.mcqs.forEach((m, i) => {
        if (sp.answers[i] === m.correctIndex) score++;
      });
      const total = Math.max(1, sp.mcqs.length);
      const pct = Math.round((score / total) * 100);
      bodyHtml = `
        <div class="rapid-sheet-box">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <strong style="font-size:14.5px;color:var(--brand-dark);">🏁 ${ui('Sprint Complete!', 'स्प्रिंट पूर्ण!')}</strong>
            <strong style="font-size:18px;color:${pct >= 70 ? 'var(--ok)' : 'var(--warn)'};">${score}/${total} (${pct}%)</strong>
          </div>
          <div style="font-size:11.8px;color:var(--muted);margin-bottom:10px;">
            ${ui('Missed questions were automatically logged to your Mistake Book & Weak Topics tracker.', 'गलत हुए प्रश्न स्वतः मिस्टेक बुक व कमज़ोर टॉपिक ट्रैकर में सहेज दिए गए हैं।')}
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary btn-sm" id="btnWebStartQrSprint" data-rev-action="sprint-start">↻ ${ui('New 10Q Sprint', 'नया 10Q स्प्रिंट')}</button>
            <button type="button" class="btn btn-sm" data-web-qr-tab="weak_topics">🎯 ${ui('Weak Topics', 'कमज़ोर टॉपिक')}</button>
            <button type="button" class="btn btn-sm" data-web-qr-tab="mistakes">📕 ${ui('Mistakes', 'मिस्टेक')} (${state.quickRev.mistakes.length})</button>
          </div>
        </div>
      `;
    } else {
      const sp = state.qrSprint;
      const m = sp.mcqs[sp.idx];
      const isUrSp = isUrduSubjectId(sp.subjectId);
      const useEnSp = useEnglishFor(sp.subjectId);
      const opts = resolveMcqOptions(m, useEnSp);
      const labels = isUrSp ? ['الف', 'ب', 'ج', 'د'] : ['A', 'B', 'C', 'D'];
      const picked = sp.answers[sp.idx];
      const answered = picked !== undefined;
      const progPct = Math.round(((sp.idx + (answered ? 1 : 0)) / Math.max(1, sp.mcqs.length)) * 100);
      bodyHtml = `
        <div class="qr-stat-strip">
          <span><strong>Q${sp.idx + 1}/${sp.mcqs.length}</strong>${m._tag ? ` · ${esc(m._tag)}` : ''}</span>
          <span id="webQrSprintTimer" class="timer-pill ${sp.remainingSec <= 60 ? 'low' : ''}">⏱ ${formatTimer(sp.remainingSec)}</span>
        </div>
        <div class="sprint-progress-track"><div class="sprint-progress-fill" style="width:${progPct}%;"></div></div>
        <div class="${isUrSp ? 'rtl-urdu' : ''}" ${isUrSp ? 'dir="rtl" lang="ur"' : ''}>
          <div style="font-weight:700;font-size:13.8px;margin-bottom:8px;">${escMath(resolveMcqQuestion(m, useEnSp))}</div>
          <div class="opt-grid">
            ${opts
              .map((opt, oi) => {
                let cls = 'opt-choice';
                let mark = '';
                if (answered) {
                  if (oi === m.correctIndex) {
                    cls += ' correct';
                    mark = ' ✓';
                  } else if (oi === picked) {
                    cls += ' wrong';
                    mark = ' ✗';
                  }
                }
                return `<button type="button" class="${cls}" data-rev-action="sprint-opt" data-web-qr-sprint-opt="${oi}" ${answered ? 'disabled' : ''}><strong>(${labels[oi] || oi})</strong><span>${escMath(opt)}${mark}</span></button>`;
              })
              .join('')}
          </div>
          ${
            answered
              ? `<div class="explain-box"><strong>${isUrSp ? 'درست جواب:' : ui('Correct:', 'सही उत्तर:')} (${labels[m.correctIndex] || 'A'}) ${escMath(opts[m.correctIndex] || '')}</strong>${resolveMcqExplanation(m, useEnSp) ? ` — ${escMath(resolveMcqExplanation(m, useEnSp))}` : ''}</div>`
              : ''
          }
        </div>
        <div style="display:flex;justify-content:space-between;gap:8px;margin-top:10px;">
          <button type="button" class="btn btn-sm" id="btnWebCancelQrSprint" data-rev-action="sprint-cancel">${ui('End Sprint', 'समाप्त करें')}</button>
          ${answered ? `<button type="button" class="btn btn-primary btn-sm" id="btnWebNextQrSprint" data-rev-action="sprint-next">${sp.idx + 1 < sp.mcqs.length ? ui('Next Question →', 'अगला प्रश्न →') : ui('View Result →', 'परिणाम देखें →')}</button>` : ''}
        </div>
      `;
    }
  } else if (state.qrMode === 'autoplay') {
    const scopedStream = buildWebOneLiners(state.qrSubjectId, activeChapters);
    const stream = scopedStream.length > 0 ? scopedStream : buildWebOneLiners(state.qrSubjectId, fullSub.chapters);
    if (stream.length === 0) {
      bodyHtml = `<div style="font-size:12.4px;color:var(--muted);">${ui('No one-liners available for this scope.', 'इस दायरे के लिए वन-लाइनर उपलब्ध नहीं हैं।')}</div>`;
    } else {
      if (state.qrAutoPlayIdx >= stream.length) state.qrAutoPlayIdx = 0;
      const item = stream[state.qrAutoPlayIdx];
      const pct = Math.round(((state.qrAutoPlayIdx + 1) / stream.length) * 100);
      const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
      bodyHtml = `
        <div class="qr-stat-strip">
          <span><strong>${state.qrAutoPlayIdx + 1} / ${stream.length}</strong> · ${esc(item.tag)}</span>
          <span style="font-size:11.2px;color:var(--brand);font-weight:800;">${state.qrAutoPlayRunning ? ui('▶ Playing', '▶ चालू') : ui('⏸ Paused', '⏸ रुका')}</span>
        </div>
        <div class="sprint-progress-track"><div class="sprint-progress-fill" style="width:${pct}%;"></div></div>
        <div class="autoplay-card ${isUrQr ? 'rtl-urdu' : ''}" ${isUrQr ? 'dir="rtl" lang="ur"' : ''}>
          <div class="autoplay-text">${escMath(item.lead)}</div>
          <div class="autoplay-sub">${escMath(item.detail)}</div>
        </div>
        ${renderAutoPlayControlsHtml({
          running: state.qrAutoPlayRunning,
          audioOn: state.qrAutoPlayVoice,
          showAudioBtn: speechSupported,
          audioActionAttr: 'autoplay-voice',
          audioBtnId: 'btnAutoPlayVoice',
          speedMs: state.qrAutoPlaySpeedMs,
          t: ui,
        })}
      `;
    }
  } else if (state.qrMode === 'match') {
    const round =
      ensureWebMatchRound(state.qrSubjectId, activeChapters, false) ||
      ensureWebMatchRound(state.qrSubjectId, fullSub.chapters, false);
    if (!round) {
      bodyHtml = `<div style="font-size:12.4px;color:var(--muted);">${ui('Not enough pairs in this scope for Match-the-Following.', 'इस दायरे में मिलान अभ्यास के लिए पर्याप्त जोड़े नहीं हैं।')}</div>`;
    } else {
      const matchedSet = new Set(round.matchedIds.map((id) => String(id ?? '').trim()));
      const selLeftId = round.selectedLeft !== null ? String(round.selectedLeft).trim() : '';
      const selRightId = round.selectedRight !== null ? String(round.selectedRight).trim() : '';
      const wrongLeftId = round.wrongPair ? String(round.wrongPair.left ?? '').trim() : '';
      const wrongRightId = round.wrongPair ? String(round.wrongPair.right ?? '').trim() : '';
      const doneAll = matchedSet.size >= round.leftItems.length;
      bodyHtml = `
        <div class="qr-stat-strip">
          <span>${ui('Matched', 'सही मिलान')}: <strong style="color:var(--ok);">${matchedSet.size}/${round.leftItems.length}</strong> · ${ui('Tries', 'प्रयास')}: <strong>${round.attempts}</strong></span>
          <button type="button" class="btn btn-sm" id="btnMatchShuffle" data-rev-action="match-shuffle">↻ ${ui('New Round', 'नया सेट')}</button>
        </div>
        ${
          doneAll
            ? `<div class="explain-box" style="margin-bottom:10px;border-color:var(--ok);background:var(--ok-soft);color:var(--ok);"><strong>🎉 ${ui('All pairs matched accurately!', 'सभी जोड़े सही मिलान हो गए!')}</strong></div>`
            : `<div style="font-size:11.5px;color:var(--muted);margin-bottom:8px;">${ui('Tap any term on the left, then tap its matching answer on the right (either side works first).', 'बाईं ओर एक विषय चुनें, फिर दाईं ओर उसका सही उत्तर टैप करें।')}</div>`
        }
        <div class="match-grid ${isUrQr ? 'rtl-urdu' : ''}" ${isUrQr ? 'dir="rtl" lang="ur"' : ''}>
          <div class="match-col">
            ${round.leftItems
              .map((li) => {
                const itemId = String(li.id ?? '').trim();
                const isMatched = matchedSet.has(itemId);
                const isSel = !isMatched && selLeftId === itemId;
                const isWrong = !isMatched && wrongLeftId === itemId;
                const cls = `match-item ${isMatched ? 'matched' : isWrong ? 'wrong' : isSel ? 'selected' : ''}`;
                const inlineStyle = isMatched
                  ? 'background:#10b981 !important;border:2px solid #059669 !important;color:#ffffff !important;opacity:1 !important;'
                  : isWrong
                    ? 'background:#ef4444 !important;border:2px solid #dc2626 !important;color:#ffffff !important;opacity:1 !important;'
                    : isSel
                      ? 'background:rgba(59,130,246,0.22) !important;border:2px solid #3b82f6 !important;color:inherit !important;opacity:1 !important;'
                      : '';
                return `<button type="button" class="${cls}"${inlineStyle ? ` style="${inlineStyle}"` : ''} data-rev-action="match-left" data-match-left="${esc(itemId)}" ${isMatched ? 'disabled' : ''}>${isMatched ? '✓ ' : ''}${escMath(li.text)}</button>`;
              })
              .join('')}
          </div>
          <div class="match-col">
            ${round.rightItems
              .map((ri) => {
                const itemId = String(ri.id ?? '').trim();
                const isMatched = matchedSet.has(itemId);
                const isSel = !isMatched && selRightId === itemId;
                const isWrong = !isMatched && wrongRightId === itemId;
                const cls = `match-item ${isMatched ? 'matched' : isWrong ? 'wrong' : isSel ? 'selected' : ''}`;
                const inlineStyle = isMatched
                  ? 'background:#10b981 !important;border:2px solid #059669 !important;color:#ffffff !important;opacity:1 !important;'
                  : isWrong
                    ? 'background:#ef4444 !important;border:2px solid #dc2626 !important;color:#ffffff !important;opacity:1 !important;'
                    : isSel
                      ? 'background:rgba(59,130,246,0.22) !important;border:2px solid #3b82f6 !important;color:inherit !important;opacity:1 !important;'
                      : '';
                return `<button type="button" class="${cls}"${inlineStyle ? ` style="${inlineStyle}"` : ''} data-rev-action="match-right" data-match-right="${esc(itemId)}" ${isMatched ? 'disabled' : ''}>${isMatched ? '✓ ' : ''}${escMath(ri.text)}</button>`;
              })
              .join('')}
          </div>
        </div>
      `;
    }
  } else {
    // MISTAKE BOOK
    const tbl = useEnQr && activeCh?.tableEn ? activeCh.tableEn : activeCh?.table;
    const drillRows =
      tbl && tbl.rows.length
        ? tbl.rows.slice(0, 4).map((r, ri) => ({
            id: `tbl_${state.qrSubjectId}_${activeCh?.id || 1}_${ri}`,
            prompt: `${tbl.headers[0] || ui('Topic', 'विषय')}: ${r[0] || ''}`,
            answer: tbl.headers
              .slice(1)
              .map((h, hi) => `${h}: ${r[hi + 1] || ''}`)
              .join(' | '),
          }))
        : ((useEnQr && activeCh?.importantFactsEn?.length ? activeCh.importantFactsEn : activeCh?.importantFacts) || [])
            .slice(0, 4)
            .map((f, fi) => ({
              id: `fact_${state.qrSubjectId}_${activeCh?.id || 1}_${fi}`,
              prompt: ui(`Recall Key Formula / Board Fact #${fi + 1}`, `मुख्य सूत्र / बोर्ड तथ्य #${fi + 1} याद करें`),
              answer: f,
            }));

    bodyHtml = `
      <div style="margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <strong style="font-size:12.6px;color:var(--brand-dark);">📕 ${ui('Mistake Book Auto-Queue', 'मिस्टेक बुक ऑटो-क्यू')} (${mistakeCount})</strong>
          ${mistakeCount > 0 ? `<button type="button" class="btn btn-sm" id="btnWebClearAllMistakes" data-rev-action="mistake-clear-all">${ui('Clear All', 'सभी साफ करें')}</button>` : ''}
        </div>
        ${
          mistakeCount === 0
            ? `<div style="font-size:11.8px;color:var(--muted);">${ui('No mistakes logged yet! Wrong MCQs or <60% 2M/5M subjective answers appear here automatically.', 'अभी कोई गलती दर्ज नहीं है! गलत MCQ या 60% से कम अंक वाले 2M/5M उत्तर यहाँ स्वतः जुड़ते हैं।')}</div>`
            : state.quickRev.mistakes
                .slice(0, 12)
                .map((mk) => {
                  const isUrM = isUrduSubjectId(mk.subjectId);
                  const useEnM = useEnglishFor(mk.subjectId);
                  const isSubj = mk.kind === 'short' || mk.kind === 'long';
                  const opts = useEnM && mk.optionsEn?.length ? mk.optionsEn : mk.options;
                  const qTxt = useEnM && mk.questionEn ? mk.questionEn : mk.question;
                  const eTxt = useEnM && mk.explanationEn ? mk.explanationEn : mk.explanation || '';
                  const pts = useEnM && mk.modelPointsEn?.length ? mk.modelPointsEn : mk.modelPoints || [];
                  const rev = !!state.qrDrillRevealed[mk.id];
                  const kindBadge = isSubj
                    ? `${mk.kind === 'long' ? '5M' : '2M'} ${ui('Subjective', 'सब्जेक्टिव')}${typeof mk.awardedScore === 'number' && mk.maxMarks ? ` · ${mk.awardedScore}/${mk.maxMarks}` : ''}`
                    : 'MCQ';
                  const topicTag = mk.subTopicLabel
                    ? `${mk.unitLabel ? `${mk.unitLabel} → ` : ''}Ch ${mk.chapterId} → ${mk.subTopicLabel}`
                    : `Ch ${mk.chapterId}`;
                  return `
                    <div class="drill-item ${isUrM ? 'rtl-urdu' : ''}" ${isUrM ? 'dir="rtl" lang="ur"' : ''}>
                      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:4px;direction:ltr;">
                        <span class="scope-chip-pill" style="background:${isSubj ? 'rgba(220,38,38,.12)' : 'var(--brand-soft)'};color:${isSubj ? 'var(--danger)' : 'var(--brand-dark)'};">${esc(kindBadge)}</span>
                        <span style="font-size:10.8px;color:var(--muted);font-weight:700;">🎯 ${esc(topicTag)}</span>
                      </div>
                      <div style="font-weight:700;font-size:12.6px;">${escMath(qTxt)}</div>
                      ${
                        isSubj && mk.missedPoints && mk.missedPoints.length
                          ? `<div style="margin-top:5px;font-size:11.4px;color:var(--danger);"><strong>${ui('Missed NCERT Points:', 'छूटे हुए NCERT बिंदु:')}</strong> ${escMath(mk.missedPoints.slice(0, 2).join(' · '))}</div>`
                          : ''
                      }
                      ${
                        rev
                          ? isSubj
                            ? `<div class="drill-ans"><strong>✓ ${ui('Official NCERT Marking Key:', 'आधिकारिक NCERT मार्किंग बिंदु:')}</strong><ul style="margin:4px 0 0 16px;padding:0;">${pts.map((p) => `<li>${escMath(p)}</li>`).join('')}</ul></div>`
                            : `<div class="drill-ans"><strong>✓ ${escMath(opts[mk.correctIndex] || '')}</strong>${eTxt ? ` — ${escMath(eTxt)}` : ''}</div>`
                          : ''
                      }
                      <div style="display:flex;gap:6px;margin-top:6px;direction:ltr;">
                        <button type="button" class="btn btn-sm" data-rev-action="mistake-reveal" data-web-qr-reveal="${esc(mk.id)}">${rev ? ui('Hide', 'छुपाएं') : ui('Reveal Answer', 'उत्तर देखें')}</button>
                        <button type="button" class="btn btn-ok btn-sm" data-rev-action="mistake-master" data-web-qr-master="${esc(mk.id)}">✓ ${ui('Mastered', 'याद हो गया')}</button>
                      </div>
                    </div>
                  `;
                })
                .join('')
        }
      </div>
      <div>
        <strong style="font-size:12.6px;color:var(--brand-dark);display:block;margin-bottom:6px;">🧪 ${ui('Formula & Table Active-Recall Drill', 'सूत्र एवं तालिका एक्टिव-रिकॉल अभ्यास')}</strong>
        ${drillRows
          .map((dr) => {
            const rev = !!state.qrDrillRevealed[dr.id];
            return `
              <div class="drill-item ${isUrQr ? 'rtl-urdu' : ''}" ${isUrQr ? 'dir="rtl" lang="ur"' : ''}>
                <div style="font-weight:700;font-size:12.4px;">${escMath(dr.prompt)}</div>
                ${rev ? `<div class="drill-ans">${escMath(dr.answer)}</div>` : ''}
                <div style="margin-top:6px;direction:ltr;">
                  <button type="button" class="btn btn-sm" data-rev-action="mistake-reveal" data-web-qr-reveal="${esc(dr.id)}">${rev ? ui('Hide Key', 'छुपाएं') : ui('Check Answer', 'उत्तर जांचें')}</button>
                </div>
              </div>
            `;
          })
          .join('')}
      </div>
    `;
  }

  const dualRevBannerHtml = (() => {
    if (state.activeTrackId !== 'board_neet_jee') return '';
    const dualGroups: Array<{ subject: string; neet: boolean; jee: boolean; ids: string[] }> = [
      { subject: 'Physics', neet: true, jee: true, ids: ['physicscb11', 'physics'] },
      { subject: 'Chemistry', neet: true, jee: true, ids: ['chemistrycb11', 'chemistry'] },
      { subject: 'Biology', neet: true, jee: false, ids: ['biologycb11', 'biology'] },
      { subject: 'Mathematics', neet: false, jee: true, ids: ['mathematicscb11', 'mathematics'] },
    ];
    const baseOf = (sid: string): string => {
      const hit = dualGroups.find((g) => g.ids.includes(sid));
      return hit ? hit.subject : sid.replace(/(cb11|bseb11|11|10|9|8|7|6)$/i, '').replace(/^\w/, (c) => c.toUpperCase());
    };
    const groupOf = dualGroups.find((g) => g.subject === baseOf(state.qrSubjectId));
    const activeSummary = chSummaries.find((c) => c.id === state.qrChapterId) || chSummaries[0];
    const activeTitleEn = activeSummary?.titleEnglish || activeSummary?.titleHindi || '';
    const tick = (ok: boolean, na: boolean): string =>
      na ? '<span style="color:#94a3b8">—</span>' : ok ? '<span style="color:#16a34a;font-weight:900">✓</span>' : '<span style="color:#dc2626;font-weight:900">✗</span>';
    const neetTick = groupOf?.neet ? classifySyllabusScope('NEET', baseOf(state.qrSubjectId), activeTitleEn) === 'current' : false;
    const jeeTick = groupOf?.jee ? classifySyllabusScope('JEE', baseOf(state.qrSubjectId), activeTitleEn) === 'current' : false;
    const chips = dualGroups
      .flatMap((g) =>
        g.ids.map(
          (sid) =>
            `<button type="button" class="btn btn-sm ${state.qrSubjectId === sid ? 'btn-primary' : ''}" data-dual-rev-subject="${esc(sid)}">${esc(sid.includes('cb11') ? '11' : '12')} · ${esc(g.subject)}</button>`,
        ),
      )
      .join('');
    return `<div style="border:2px solid #0f766e;background:#ecfdf5;border-radius:14px;padding:10px;margin-bottom:10px">
      <div style="font-weight:900;font-size:13px;color:#065f46">🔀 ${ui('Dual Revision — Board + NEET/JEE (Class 11 + 12)', 'Dual Revision — बोर्ड + NEET/JEE (कक्षा 11 + 12)')}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0">${chips}</div>
      ${activeSummary ? `<div style="font-size:12.5px;color:#334155">${ui('Current chapter', 'वर्तमान अध्याय')}: <strong>${esc(useEnQr ? activeSummary.titleEnglish || activeSummary.titleHindi : activeSummary.titleHindi)}</strong> · Board ${tick(true, false)} · NEET ${tick(neetTick, !groupOf?.neet)} · JEE ${tick(jeeTick, !groupOf?.jee)}${!neetTick && !jeeTick && groupOf ? ` · <span style="color:#b91c1c;font-weight:700">${ui('Extra-syllabus for entrance — revise only if your board needs it', 'Entrance के लिए extra-syllabus — केवल बोर्ड के लिए revision करें')}</span>` : ''}</div>` : ''}
    </div>`;
  })();

  return `
    <div class="portal-wrap">
      <div class="subhdr-sticky">
        <div class="subhdr-title-wrap">
          <div class="subhdr-title">⚡ ${ui('Quick Revision Studio', 'क्विक रिवीज़न स्टूडियो')}</div>
          <div class="subhdr-sub">${activeChapters.length} ${ui('Ch Scope', 'अध्याय')} · ${topicRows.length} ${ui('Topics', 'टॉपिक')}</div>
        </div>
      </div>

      ${renderQrSubjectScopeRowHtml({
        subjectLabel: qrSubSummary ? formatSubjectOptionLabel(qrSubSummary) : '',
        scopeLabel: scopeTriggerLabel,
        isUrdu: isUrQr,
        scopeTriggerAttr: 'id="btnOpenQrHierarchyPicker"',
        marginBottomPx: 8,
      })}
      ${dualRevBannerHtml}
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:9px;">
        <button type="button" class="btn btn-primary btn-sm" id="btnOpenFormulaSheetQr">📐 ${ui('All-Formula Pocket Sheet', 'ऑल-फ़ॉर्मूला पॉकेट शीट')}</button>
        <button type="button" class="btn btn-sm" id="btnOpenSnapFlashcardQrTop">📷 ${ui('Snap-to-Flashcard', 'स्नैप-टू-फ्लैशकार्ड')} (${state.customFlashcards.filter((c) => c.subjectId === state.qrSubjectId).length})</button>
      </div>
      ${renderChapterFocusBarHtml(
        state.qrSubjectId,
        activeChapters[0]?.id || state.qrChapterId || 1,
        activeChapters[0]
          ? isUrQr
            ? `سبق ${activeChapters[0].id}: ${activeChapters[0].titleHindi}`
            : useEnQr
              ? `Ch ${activeChapters[0].id}: ${activeChapters[0].titleEnglish || activeChapters[0].titleHindi}`
              : `अध्याय ${activeChapters[0].id}: ${activeChapters[0].titleHindi}`
          : `Ch ${state.qrChapterId || 1}`,
      )}
      ${renderChapterPodcastCardHtml(state.qrSubjectId, activeChapters[0])}
      ${activeMultiTopicBanner}

      ${renderRevisionModeStripHtml({
        qrMode: state.qrMode,
        dueTodayCount,
        weakTopicCount,
        mistakeCount,
        tabAttr: 'data-web-qr-tab',
        t: ui,
      })}

      <div class="panel-card">
        ${bodyHtml}
      </div>
    </div>
  `;
}
