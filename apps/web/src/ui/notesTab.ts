// Notes tab rendering extracted from src/main.ts (bundle split Phase 2,
// docs/BUNDLE-SPLIT-PLAN.md). The function body is moved verbatim; every
// shell dependency arrives through NotesTabDeps, so the web shell keeps a
// single source of truth for state. Types are derived from main.ts
// (type-only imports are erased at build time).
import { esc } from '@shared/utils/mathSanitizer';
import { isUrduSubjectId } from '@shared/utils/subjectScopeShared';
import { renderSubjectIndicatorBadgeHtml } from './studentAvatars';
import {
  buildChapterPyqFlowHtml,
  buildExpected2027Html,
  buildNotesReaderBarHtml,
  buildStructuredNotesHtml,
  extractChapterTopics,
  renderEbooksSubpageHtml,
} from './notesContentBuilders';
import type { AppState, NotesTabShellFns } from '../main';

export type NotesTabState = Pick<
  AppState,
  | 'activeChapterId'
  | 'activeScope'
  | 'activeSelectedSubTopicIds'
  | 'activeSelectedTopicIds'
  | 'activeSubjectId'
  | 'activeUnitId'
  | 'bookmarks'
  | 'chapterQuizScores'
  | 'chapterSearchOpen'
  | 'customDiagramImages'
  | 'downloadedEbookIds'
  | 'downloadingEbookIds'
  | 'ebookSelectedSubjectId'
  | 'ebooksCatalog'
  | 'notesActiveTopicIdx'
  | 'notesExpandedUnits'
  | 'notesFullScreen'
  | 'notesInteractiveQuizAnswers'
  | 'notesPassedTopicKeys'
  | 'notesPrintFriendly'
  | 'notesTopMode'
  | 'notesTopicMode'
  | 'notesViewMode'
  | 'pdfStatusToast'
  | 'pinnedTopics'
  | 'print'
  | 'settings'
  | 'subjectCache'
  | 'subjectsIndex'
  | 'topicTaxonomy'
>;

export interface NotesTabDeps extends NotesTabShellFns {
  state: NotesTabState;
}

export function renderNotesTabHtml(deps: NotesTabDeps): string {
  const { state, ui, uiCount, getVisibleSubjects, renderFeatureRestrictedCardHtml, formatSubjectDisplayName, useEnglishFor, getSubjectCompletedChaptersCount, formatUnitHeading, isChapterCompleted, getChapterFocusStat, getSelectedChapters, recordInProgressNote, isFeatureActive, isSubjectEnabled } = deps;
  if (!isFeatureActive('notes_reader') && state.notesTopMode !== 'ebooks') {
    if (!isFeatureActive('ebooks_pdf')) return renderFeatureRestrictedCardHtml('notes_reader');
    state.notesTopMode = 'ebooks';
  }
  const subs = getVisibleSubjects();

  // E-BOOKS CLEAN FULL-SCREEN SUB-PAGE (When a subject is picked in E-Books mode)
  if (state.notesTopMode === 'ebooks' && state.ebookSelectedSubjectId) {
    if (!isFeatureActive('ebooks_pdf')) return renderFeatureRestrictedCardHtml('ebooks_pdf');
    return renderEbooksSubpageHtml(deps, state.ebookSelectedSubjectId);
  }

  // LEVEL 1: NOTES & E-BOOKS MODE TOGGLE + SUBJECT CARDS
  if (state.notesViewMode === 'subjects') {
    const canNotes = isFeatureActive('notes_reader');
    const canEbooks = isFeatureActive('ebooks_pdf');
    const modeSwitchHtml = `
      <div class="notes-mode-switch-row">
        <div class="notes-mode-switch" role="tablist">
          ${canNotes ? `<button type="button" class="notes-mode-btn ${state.notesTopMode === 'notes' ? 'active' : ''}" data-notes-top-mode="notes">📝 ${ui('A4 Chapter Notes', 'A4 चैप्टर नोट्स')}</button>` : ''}
          ${canEbooks ? `<button type="button" class="notes-mode-btn ${state.notesTopMode === 'ebooks' ? 'active' : ''}" data-notes-top-mode="ebooks">📚 ${ui('NCERT / BSEB E-Books', 'NCERT / BSEB ई-बुक')}</button>` : ''}
        </div>
      </div>
    `;

    if (state.notesTopMode === 'ebooks') {
      if (!canEbooks) return renderFeatureRestrictedCardHtml('ebooks_pdf');
      const isEn = state.settings.studyMedium === 'en';
      return `
        <div class="portal-wrap">
          ${modeSwitchHtml}
          <div class="section-bar" style="margin-top:2px;">
            <h2>📚 ${ui('Official NCERT & BSEB E-Books', 'आधिकारिक NCERT व BSEB ई-बुक')}</h2>
            <span style="font-size:11.6px;color:var(--muted);">${isEn ? 'English Medium' : 'हिंदी माध्यम'}</span>
          </div>
          <div class="notes-subject-grid">
            ${subs
              .map((s) => {
                const catSub = state.ebooksCatalog?.subjects?.[s.id];
                const chList = catSub?.chapters || [];
                const needsSource = catSub?.mappingStatus === 'needs-source' || (Boolean(catSub) && chList.length === 0);
                const rationalizedCount = chList.filter((c) => c.bsebRationalized).length;
                const displayTitle = formatSubjectDisplayName(s);
                const bookTitle = catSub ? (isEn ? catSub.bookTitleEn : catSub.bookTitleHi) : s.subtitleHindi;
                const metaLabel = needsSource
                  ? ui('Official PDFs pending source', 'आधिकारिक PDF स्रोत प्रतीक्षारत')
                  : `${uiCount(chList.length, 'Chapter', 'Chapters', 'अध्याय')}${rationalizedCount > 0 ? ` · +${rationalizedCount} BSEB` : ''}`;
                return `
                  <button type="button" class="notes-sub-card" data-ebook-pick-subject="${esc(s.id)}">
                    <div>
                      <div class="notes-sub-code">${esc(s.shortCode)} · ${needsSource ? ui('Source Pending', 'स्रोत प्रतीक्षारत') : ui('Official PDF', 'आधिकारिक PDF')}</div>
                      <div class="notes-sub-name">${esc(displayTitle)}</div>
                      <div style="font-size:11.2px;color:var(--muted);margin-top:2px;">${esc(bookTitle)}</div>
                    </div>
                    <div class="notes-sub-progress-wrap">
                      <div class="notes-sub-meta">
                        <span>${metaLabel}</span>
                        <span style="color:var(--brand);font-weight:800;">›</span>
                      </div>
                    </div>
                  </button>
                `;
              })
              .join('')}
          </div>
        </div>
      `;
    }

    return `
      <div class="portal-wrap">
        ${modeSwitchHtml}
        <div class="section-bar" style="margin-top:2px;">
          <h2>${ui('Choose Subject', 'विषय चुनें')}</h2>
          <span style="font-size:11.6px;color:var(--muted);">${subs.length} ${ui('Subjects', 'विषय')}</span>
        </div>
        <div class="notes-subject-grid">
          ${subs
            .map((s) => {
              const title = formatSubjectDisplayName(s);
              const subTitle = isUrduSubjectId(s.id) ? 'Class 12 BSEB (100 Marks)' : useEnglishFor(s.id) ? s.nameHindi : s.nameEnglish;
              const doneCh = getSubjectCompletedChaptersCount(s.id);
              const totalCh = s.chapterSummaries.length;
              const donePct = totalCh > 0 ? Math.round((doneCh / totalCh) * 100) : 0;
              return `
                <button type="button" class="notes-sub-card" data-notes-pick-subject="${esc(s.id)}">
                  <div>
                    <div class="notes-sub-code">${esc(s.shortCode)} · ${esc(s.totalMarksLabel)}</div>
                    <div class="notes-sub-name">${esc(title)}</div>
                    <div style="font-size:11.2px;color:var(--muted);margin-top:2px;">${esc(subTitle)}</div>
                  </div>
                  <div class="notes-sub-progress-wrap">
                    <div class="notes-sub-meta">
                      <span>${uiCount(s.units.length, 'Unit', 'Units', 'इकाई')} · ${uiCount(totalCh, 'Chapter', 'Chapters', 'अध्याय')}</span>
                      ${
                        doneCh > 0
                          ? `<span class="ch-complete-inline">✓ ${doneCh}/${totalCh} ${ui('Complete', 'पूर्ण')}</span>`
                          : `<span style="color:var(--brand);font-weight:800;">→</span>`
                      }
                    </div>
                    <div class="notes-sub-progress-track">
                      <div class="notes-sub-progress-fill" style="width:${donePct}%;"></div>
                    </div>
                  </div>
                </button>
              `;
            })
            .join('')}
        </div>
      </div>
    `;
  }

  // LEVEL 2: UNITS FIRST WITH COLLAPSED CHAPTERS INSIDE EACH UNIT
  if (state.notesViewMode === 'units') {
    const subSummary = subs.find((s) => s.id === state.activeSubjectId) || subs[0];
    if (!subSummary) {
      return `<div class="portal-wrap"><div class="panel-card">${ui('No subject available.', 'कोई विषय उपलब्ध नहीं है।')}</div></div>`;
    }
    const isUrdu = isUrduSubjectId(subSummary.id);
    const useEn = useEnglishFor(subSummary.id);
    const subTitle = isUrdu
      ? subSummary.nameHindi
      : useEn
        ? subSummary.nameEnglish
        : subSummary.nameHindi;

    return `
      <div class="portal-wrap notes-units-wrap">
        <div class="notes-subhdr-sticky notes-subhdr-with-pills">
          <button type="button" class="notes-subhdr-back" id="btnNotesBackToSubjects" aria-label="${ui('Back to Subjects', 'विषयों पर वापस जाएँ')}" title="${ui('Back to Subjects', 'विषयों पर वापस जाएँ')}">‹</button>
          <div class="notes-subhdr-title-wrap">
            <h1 class="notes-subhdr-title">${esc(subTitle)}</h1>
          </div>
          <div class="notes-subhdr-actions">
            <button type="button" class="notes-hdr-pill" id="btnOpenNotesHierarchyPicker" title="${ui('Select multiple chapters or NCERT topics to study', 'एकाधिक अध्याय या NCERT टॉपिक चुनें')}">
              <span aria-hidden="true">🎯</span>
              <span>${ui('Custom Study', 'कस्टम अध्ययन')}</span>
            </button>
            ${isFeatureActive('print_export') ? `<button type="button" class="notes-hdr-pill primary" id="btnOpenNotesPdfBuilder" title="${ui('Build custom A4 PDF with selected sections', 'चुने हुए भागों के साथ कस्टम A4 PDF बनाएँ')}">
              <span aria-hidden="true">📄</span>
              <span>${ui('PDF Builder', 'PDF स्टूडियो')}</span>
            </button>` : ''}
          </div>
        </div>

        <div class="notes-units-subtitle">
          ${ui('Tap any Unit to expand its chapters, or open a full Unit directly.', 'अध्याय देखने के लिए किसी भी इकाई पर टैप करें, या पूरी इकाई खोलें।')}
        </div>

        <div class="unit-accordion-list">
          ${subSummary.units
            .map((u) => {
              const expanded = state.notesExpandedUnits.has(u.id);
              const unitChapters = subSummary.chapterSummaries.filter((ch) => u.chapterIds.includes(ch.id));
              const unitDoneCount = unitChapters.filter((ch) => isChapterCompleted(subSummary.id, ch.id)).length;
              const unitTitle = formatUnitHeading(u, isUrdu, useEn);
              return `
                <div class="unit-accordion ${expanded ? 'expanded' : ''} ${isUrdu ? 'rtl-urdu urdu-text' : ''}" ${isUrdu ? 'dir="rtl" lang="ur"' : ''}>
                  <button type="button" class="unit-acc-head" data-toggle-notes-unit="${esc(u.id)}" aria-expanded="${expanded ? 'true' : 'false'}">
                    <div class="unit-acc-head-info">
                      <div class="unit-acc-title">${esc(unitTitle)}</div>
                      <div class="unit-acc-meta">${uiCount(unitChapters.length, 'Chapter', 'Chapters', 'अध्याय')}${u.bsebWeightage ? ` · ${esc(u.bsebWeightage)}` : ''}${unitDoneCount > 0 ? ` · <span class="ch-complete-inline">✓ ${unitDoneCount}/${unitChapters.length} ${isUrdu ? 'مکمل' : ui('Complete', 'पूर्ण')}</span>` : ''}</div>
                    </div>
                    <span class="unit-acc-chevron" aria-hidden="true">${expanded ? '▾' : '▸'}</span>
                  </button>
                  <div class="unit-acc-body">
                          <div class="unit-full-row">
                            <button type="button" class="unit-full-pill" data-open-notes-unit="${esc(u.id)}">📖 ${ui('Full Unit', 'पूरी इकाई')}</button>
                          </div>
                          <div class="unit-ch-list">
                            ${unitChapters
                              .map((ch) => {
                                const chDone = isChapterCompleted(subSummary.id, ch.id);
                                const chLabel = isUrdu
                                  ? `سبق ${ch.id}. ${ch.titleHindi}`
                                  : useEn
                                    ? `Ch ${ch.id}. ${ch.titleEnglish || ch.titleHindi}`
                                    : `अध्याय ${ch.id}. ${ch.titleHindi}`;
                                const bestRec = state.chapterQuizScores[`${subSummary.id}:${ch.id}`];
                                const focusStat = getChapterFocusStat(subSummary.id, ch.id);
                                const marksPillText = ch.bsebMarksRange
                                  ? `${ch.bsebMarksRange} · NCERT`
                                  : 'NCERT';
                                const quizBtnLabel = bestRec
                                  ? `⚡ ${ui('10-Q Quiz', '10-Q क्विज़')} · ${bestRec.bestScore}/${bestRec.total}`
                                  : `⚡ ${ui('10-Q Quiz', '10-Q क्विज़')}`;
                                return `
                                  <div class="unit-ch-card ${chDone ? 'completed' : ''}" data-sub-id="${esc(subSummary.id)}">
                                    <button type="button" class="unit-ch-card-top" data-open-notes-chapter="${ch.id}" data-open-notes-chapter-unit="${esc(u.id)}">
                                      <span class="unit-ch-card-title">${chDone ? '<span class="ch-check-icon" aria-hidden="true">✓</span> ' : ''}${esc(chLabel)}</span>
                                      ${
                                        chDone || focusStat.totalMinutes > 0
                                          ? `<span class="unit-ch-card-status">
                                              ${focusStat.totalMinutes > 0 ? `<span class="focus-ch-inline-time">⏱ ${focusStat.totalMinutes}m</span>` : ''}
                                              ${chDone ? `<span class="ch-complete-badge">✓ ${isUrdu ? 'مکمل' : ui('Complete', 'पूर्ण')}</span>` : ''}
                                            </span>`
                                          : ''
                                      }
                                    </button>
                                    <div class="unit-ch-card-bottom">
                                      <div class="unit-ch-meta-group">
                                        ${renderSubjectIndicatorBadgeHtml(subSummary.id, useEn)}
                                        <span class="unit-ch-marks-meta">${esc(marksPillText)}</span>
                                      </div>
                                      <button type="button" class="unit-ch-quiz-btn" data-start-chapter-quiz-sub="${esc(subSummary.id)}" data-start-chapter-quiz-ch="${ch.id}">${quizBtnLabel}</button>
                                    </div>
                                  </div>
                                `;
                              })
                              .join('')}
                          </div>
                        </div>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `;
  }

  // LEVEL 3: DISTRACTION-FREE TOPIC-BY-TOPIC PROGRESSIVE READER (with Full Chapter Scroll Toggle)
  const sub = state.subjectCache.get(state.activeSubjectId);
  if (!sub) return `<div class="portal-wrap"><div class="panel-card">${ui('Loading subject notes...', 'अध्याय नोट्स लोड हो रहे हैं...')}</div></div>`;

  const isUrdu = isUrduSubjectId(sub.id);
  const useEn = useEnglishFor(sub.id);
  const scopeChapters = getSelectedChapters(sub);
  // Always load ONE chapter at a time in interactive reading to prevent 15-chapter / 189-topic DOM dumps
  const navChapters = scopeChapters.length > 1 ? scopeChapters : sub.chapters;
  const currentChapter =
    scopeChapters.find((c) => c.id === state.activeChapterId) || scopeChapters[0] || sub.chapters[0];
  if (currentChapter) {
    state.activeChapterId = currentChapter.id;
    state.activeUnitId = currentChapter.unitId;
  }
  const navIdx = currentChapter ? Math.max(0, navChapters.findIndex((c) => c.id === currentChapter.id)) : 0;
  const prevNavCh = navIdx > 0 ? navChapters[navIdx - 1] : null;
  const nextNavCh = navIdx >= 0 && navIdx < navChapters.length - 1 ? navChapters[navIdx + 1] : null;

  const p = state.print;
  const effCols = p.columnCount === 3 && p.orientation === 'landscape' ? 3 : p.columnCount >= 2 ? 2 : 1;
  const canProgressiveTopics =
    Boolean(currentChapter) && !state.notesPrintFriendly && !state.chapterSearchOpen;
  const singleTopics = canProgressiveTopics && currentChapter
    ? extractChapterTopics(deps, currentChapter, isUrdu, useEn).map((t, idx) => ({
        ...t,
        index: idx,
        chapterId: currentChapter.id,
      }))
    : [];
  const topicModeActive = Boolean(canProgressiveTopics && state.notesTopicMode && singleTopics.length > 1);
  const safeTopicIdx = singleTopics.length > 0 ? Math.max(0, Math.min(state.notesActiveTopicIdx, singleTopics.length - 1)) : 0;
  if (state.notesActiveTopicIdx !== safeTopicIdx) state.notesActiveTopicIdx = safeTopicIdx;
  const activeTopicChapter = currentChapter || null;

  const chapterSwitcherHtml =
    navChapters.length > 1 && currentChapter && !state.notesPrintFriendly
      ? `<nav class="chapter-switcher-bar no-print" aria-label="${ui('Chapter Navigation', 'अध्याय नेविगेशन')}">
           <button type="button" class="chapter-switch-btn" ${prevNavCh ? `data-switch-reader-chapter="${prevNavCh.id}" data-switch-reader-unit="${esc(prevNavCh.unitId)}"` : 'disabled'}>
             ← ${ui('Previous Chapter', 'पिछला अध्याय')}
           </button>
           <span class="chapter-switch-meta">${isUrdu ? `سبق ${navIdx + 1} / ${navChapters.length}` : ui(`Ch ${navIdx + 1} / ${navChapters.length}`, `अध्याय ${navIdx + 1} / ${navChapters.length}`)}</span>
           <button type="button" class="chapter-switch-btn primary" ${nextNavCh ? `data-switch-reader-chapter="${nextNavCh.id}" data-switch-reader-unit="${esc(nextNavCh.unitId)}"` : 'disabled'}>
             ${ui('Next Chapter', 'अगला अध्याय')} →
           </button>
         </nav>`
      : '';

  const sheetClasses = [
    'a4-sheet',
    topicModeActive ? 'topic-progressive-sheet' : '',
    isUrdu ? 'rtl-urdu urdu-text' : '',
    !isUrdu && p.useHandwrittenFont ? 'handwritten-kalam' : '',
    p.orientation === 'landscape' ? 'orient-landscape' : 'orient-portrait',
    !topicModeActive && effCols === 3 ? 'cols-3' : !topicModeActive && effCols === 2 ? 'cols-2' : '',
    p.inkMode === 'eco' ? 'eco-color-mode' : p.inkMode === 'bw' ? 'bw-mode' : '',
    p.hideAnswers ? 'hide-answers' : '',
    !p.includeTheory ? 'hide-theory' : '',
    !p.includeDiagrams ? 'hide-diagrams' : '',
    !p.includeTables ? 'hide-tables' : '',
    !p.includeSolvedExamples ? 'hide-solved-examples' : '',
    !p.includeVvi ? 'hide-vvi' : '',
    !p.includeExpected2027 ? 'hide-expected2027' : '',
    !p.includePageHeader ? 'hide-page-header' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const effectiveLh = isUrdu ? Math.max(2.2, p.lineHeight) : p.lineHeight;
  const sheetStyle = `--notes-font:${isUrdu ? 17.5 : p.fontSizePx}px;--notes-lh:${effectiveLh};--notes-pad:${p.marginMm}mm;`;

  let sheetsHtml = '';
  if (topicModeActive && activeTopicChapter) {
    const singleCh = activeTopicChapter;
    const activeTopic = singleTopics[safeTopicIdx];
    const unitLbl = useEn && singleCh.unitLabelEn ? singleCh.unitLabelEn : singleCh.unitLabel || '';
    const headingText = isUrdu
      ? `سبق ${singleCh.id}: ${esc(singleCh.titleHindi)}`
      : useEn
        ? `Chapter ${singleCh.id}: ${esc(singleCh.titleEnglish || singleCh.titleHindi)}`
        : `अध्याय ${singleCh.id}: ${esc(singleCh.titleHindi)}`;
    const chDone = isChapterCompleted(sub.id, singleCh.id);
    const pctDone = Math.round(((safeTopicIdx + 1) / singleTopics.length) * 100);
    const isFinalTopic = safeTopicIdx >= singleTopics.length - 1;
    const isCurrentPassed = state.notesPassedTopicKeys.has(`${sub.id}:${singleCh.id}:${safeTopicIdx}`);

    const currentPinKey = `${sub.id}:${singleCh.id}:${safeTopicIdx}`;
    const isCurrentTopicPinned = state.pinnedTopics.some((pt) => pt.key === currentPinKey);
    const totalSavedCount =
      state.bookmarks.filter((bm) => isSubjectEnabled(bm.subjectId)).length +
      state.pinnedTopics.filter((pt) => isSubjectEnabled(pt.subjectId)).length;

    sheetsHtml = `
      <div class="topic-stepper-card no-print" dir="ltr">
        <div class="topic-stepper-top">
          <div class="topic-stepper-label">
            <span class="topic-step-count">${ui('Topic', 'टॉपिक')} ${safeTopicIdx + 1} ${ui('of', 'में से')} ${singleTopics.length}</span>
            <span class="topic-step-pct">${pctDone}%</span>
          </div>
          <div class="topic-stepper-actions">
            <button type="button" class="topic-mode-toggle-btn ${isCurrentTopicPinned ? 'pinned' : ''}" id="btnPinActiveTopic" data-pin-sub="${esc(sub.id)}" data-pin-ch="${singleCh.id}" data-pin-topic-idx="${safeTopicIdx}" data-pin-topic-title="${esc(activeTopic.title)}" title="${ui('Pin this important topic for quick revision', 'त्वरित रिवीज़न हेतु इस महत्वपूर्ण टॉपिक को पिन करें')}">
              ${isCurrentTopicPinned ? `📌 ${ui('Pinned', 'पिन है')}` : `🔖 ${ui('Pin Topic', 'पिन करें')}`}
            </button>
            <button type="button" class="topic-mode-toggle-btn" id="btnOpenBookmarksDrawer" title="${ui('Open Saved Bookmarks & Pinned Topics', 'सहेजे गए बुकमार्क व पिन टॉपिक खोलें')}">
              ★ ${ui('Saved', 'सहेजे')} (${totalSavedCount})
            </button>
            <button type="button" class="topic-mode-toggle-btn" data-open-chapter-flashcards="1">
              🃏 ${ui('Flashcards', 'फ्लैशकार्ड')}
            </button>
            <button type="button" class="topic-mode-toggle-btn" id="btnToggleTopicReaderMode">
              📄 ${ui('Full Chapter Scroll', 'पूरा अध्याय स्क्रॉल')}
            </button>
          </div>
        </div>
        <div class="topic-progress-track">
          <div class="topic-progress-fill" style="width:${pctDone}%;"></div>
        </div>
        <div class="topic-pills-rail" role="tablist" aria-label="${ui('Chapter Topics', 'अध्याय के टॉपिक')}">
          ${singleTopics
            .map((t, idx) => {
              const passed = state.notesPassedTopicKeys.has(`${sub.id}:${singleCh.id}:${idx}`);
              const shortT = t.title.slice(0, 30);
              return `
                <button type="button" class="topic-pill-btn ${idx === safeTopicIdx ? 'active' : ''} ${passed ? 'passed' : ''}" data-select-topic-idx="${idx}" title="${esc(t.title)}">
                  <span>${passed ? '✓' : idx + 1}</span>
                  <span class="topic-pill-txt">${esc(shortT)}${t.title.length > 30 ? '…' : ''}</span>
                </button>
              `;
            })
            .join('')}
        </div>
      </div>

      <article class="${sheetClasses}" ${isUrdu ? 'dir="rtl" lang="ur"' : ''} style="${sheetStyle}">
        ${
          safeTopicIdx === 0
            ? `<header class="ch-banner">
                <div class="ch-banner-top">
                  <span>${useEn ? esc(sub.nameEnglish) : `${esc(sub.nameHindi)} (${esc(sub.nameEnglish)})`} · ${esc(unitLbl)}</span>
                  <span>BSEB Class 12 · ${esc(singleCh.bsebMarksRange || sub.totalMarksLabel)}</span>
                </div>
                <div class="ch-banner-head-row">
                  <div style="min-width:0;flex:1;">
                    <h1>${headingText}</h1>
                  </div>
                  <button type="button" class="ch-banner-complete-btn no-print ${chDone ? 'completed' : ''}" data-toggle-ch-complete-sub="${esc(sub.id)}" data-toggle-ch-complete-ch="${singleCh.id}" aria-pressed="${chDone ? 'true' : 'false'}">
                    ${chDone ? (isUrdu ? '✓ مکمل' : ui('✓ Complete', '✓ पूर्ण')) : (isUrdu ? '○ مکمل کریں' : ui('○ Mark Complete', '○ पूर्ण करें'))}
                  </button>
                </div>
              </header>`
            : ''
        }
        <div class="notes-body-source topic-focused-body ${isUrdu ? 'urdu-text rtl-urdu' : ''}" ${isUrdu ? 'dir="rtl" lang="ur"' : ''}>
          ${activeTopic.html}
        </div>
      </article>

      <div class="topic-bottom-nav no-print" dir="ltr">
        ${
          safeTopicIdx > 0
            ? `<button type="button" class="topic-nav-prev" id="btnPrevTopicStep">← ${ui('Previous', 'पिछला')}</button>`
            : `<span class="topic-nav-hint">⚡ ${ui('Timed Active-Recall unlocks next topic', 'अगले टॉपिक से पहले त्वरित रिकॉल जाँच')}</span>`
        }
        <button type="button" class="topic-nav-next" id="btnNextTopicRecallGate">
          ${
            isFinalTopic
              ? isCurrentPassed
                ? `✓ ${ui('Chapter Completed', 'अध्याय पूर्ण हुआ')}`
                : `⚡ ${ui('Recall Check & Complete', 'रिकॉल जाँच व पूर्ण करें')} →`
              : `${ui('Next Topic', 'अगला टॉपिक')} →`
          }
        </button>
      </div>
      ${chapterSwitcherHtml}
    `;
  } else {
    const totalSavedCountFull =
      state.bookmarks.filter((bm) => isSubjectEnabled(bm.subjectId)).length +
      state.pinnedTopics.filter((pt) => isSubjectEnabled(pt.subjectId)).length;
    const topicToggleBanner =
      canProgressiveTopics && singleTopics.length > 1
        ? `<div class="topic-fullscroll-bar no-print" dir="ltr">
             <span>📄 ${ui('Full Chapter Scroll Mode', 'पूरा अध्याय स्क्रॉल मोड')} (${singleTopics.length} ${ui('Topics', 'टॉपिक')})</span>
             <div class="topic-stepper-actions">
               <button type="button" class="topic-mode-toggle-btn" id="btnOpenBookmarksDrawer">★ ${ui('Saved', 'सहेजे')} (${totalSavedCountFull})</button>
               <button type="button" class="topic-mode-toggle-btn" data-open-chapter-flashcards="1">🃏 ${ui('Flashcards', 'फ्लैशकार्ड')}</button>
               <button type="button" class="topic-mode-toggle-btn active" id="btnToggleTopicReaderMode">📑 ${ui('Topic-by-Topic Mode', 'टॉपिक-दर-टॉपिक मोड')}</button>
             </div>
           </div>`
        : '';

    const chaptersToRender = state.notesPrintFriendly
      ? scopeChapters
      : currentChapter
        ? [currentChapter]
        : scopeChapters.slice(0, 1);

    sheetsHtml =
      topicToggleBanner +
      chaptersToRender
        .map((ch) => {
          const notesHtml = buildStructuredNotesHtml(deps, ch, isUrdu, useEn);
          const pyqHtml = buildChapterPyqFlowHtml(deps, ch, isUrdu, useEn);
          const exp2027Html = buildExpected2027Html(deps, ch, isUrdu, useEn);
          const unitLbl = useEn && ch.unitLabelEn ? ch.unitLabelEn : ch.unitLabel || '';
          const headingText = isUrdu
            ? `سبق ${ch.id}: ${esc(ch.titleHindi)}`
            : useEn
              ? `Chapter ${ch.id}: ${esc(ch.titleEnglish || ch.titleHindi)}`
              : `अध्याय ${ch.id}: ${esc(ch.titleHindi)}`;
          const subHeading = useEn ? ch.titleHindi : ch.titleEnglish;
          const chDone = isChapterCompleted(sub.id, ch.id);
          return `
            <article class="${sheetClasses}" ${isUrdu ? 'dir="rtl" lang="ur"' : ''} style="${sheetStyle}">
              <header class="ch-banner">
                <div class="ch-banner-top">
                  <span>${useEn ? esc(sub.nameEnglish) : `${esc(sub.nameHindi)} (${esc(sub.nameEnglish)})`} · ${esc(unitLbl)}</span>
                  <span>BSEB Class 12${useEn ? ' (English Medium)' : ''} · ${esc(ch.bsebMarksRange || sub.totalMarksLabel)}</span>
                </div>
                <div class="ch-banner-head-row">
                  <div style="min-width:0;flex:1;">
                    <h1>${headingText}</h1>
                    <div class="ch-banner-en">${esc(subHeading)}</div>
                  </div>
                  <button type="button" class="ch-banner-complete-btn no-print ${chDone ? 'completed' : ''}" data-toggle-ch-complete-sub="${esc(sub.id)}" data-toggle-ch-complete-ch="${ch.id}" aria-pressed="${chDone ? 'true' : 'false'}">
                    ${chDone ? (isUrdu ? '✓ مکمل' : ui('✓ Complete', '✓ पूर्ण')) : (isUrdu ? '○ مکمل کریں' : ui('○ Mark Complete', '○ पूर्ण करें'))}
                  </button>
                </div>
              </header>
              <div class="notes-body-source ${isUrdu ? 'urdu-text rtl-urdu' : ''}" ${isUrdu ? 'dir="rtl" lang="ur"' : ''}>
                ${notesHtml}
                ${pyqHtml}
                ${exp2027Html}
              </div>
            </article>
          `;
        })
        .join('') +
      chapterSwitcherHtml;
  }

  const activeReadCh = sub.chapters.find((c) => c.id === state.activeChapterId) || sub.chapters[0];
  if (activeReadCh && !isChapterCompleted(sub.id, activeReadCh.id)) {
    const chLabel = useEnglishFor(sub.id)
      ? activeReadCh.titleEnglish || activeReadCh.titleHindi
      : activeReadCh.titleHindi;
    recordInProgressNote(sub.id, activeReadCh.id, formatSubjectDisplayName(sub), chLabel);
  }

  const controlStripHtml = buildNotesReaderBarHtml(
    deps,
    sub,
    topicModeActive ? { currentIdx: safeTopicIdx, total: singleTopics.length } : null,
  );
  const printFriendlyBar = state.notesPrintFriendly
    ? `<div class="print-friendly-floatbar no-print" role="toolbar" aria-label="${ui('Print-Friendly Controls', 'प्रिंट-फ्रेंडली नियंत्रण')}">
         <span class="pf-bar-label">📄 ${ui('A4 Print-Friendly Layout', 'A4 प्रिंट-फ्रेंडली लेआउट')}</span>
         <div class="pf-bar-actions">
           <button type="button" class="pf-btn primary" id="btnPrintFriendlyNow">🖨️ ${ui('Print / Save A4', 'प्रिंट / A4 PDF')}</button>
           <button type="button" class="pf-btn" id="btnExitPrintFriendly">✕ ${ui('Exit', 'बाहर निकलें')}</button>
         </div>
       </div>`
    : '';
  const exitFullBtn = !state.notesPrintFriendly && state.notesFullScreen
    ? `<button type="button" class="fab-exit-fullscreen no-print" id="btnExitNotesFullScreen">✕ ${ui('Exit Full Screen', 'फुल स्क्रीन बंद करें')}</button>`
    : '';

  return `
    ${controlStripHtml}
    ${printFriendlyBar}
    <div class="notes-stage-wrap">
      <div class="fit-stage-frame">${sheetsHtml}</div>
    </div>
    ${exitFullBtn}
  `;
}
