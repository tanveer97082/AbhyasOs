// Snap-flashcard, chapter-terminology-flashcard and formula-pocket/sheet
// modals extracted from src/main.ts (main.ts module split 2.8,
// docs/MAIN-TS-MODULE-SPLIT-PLAN.md). Function bodies are moved verbatim;
// every shell dependency arrives through FormulaAndFlashcardModalsDeps, and
// the chunk loads on demand via getFormulaAndFlashcardModalsModule() in
// main.ts. The wrappers only trigger the import while the matching modal is
// actually visible, so the default dashboard first paint never pays for it.
import { FORMULA_SUBJECT_TABS, splitFormulaExpression } from '@shared/data/formulaPocketSheet';
import { esc, escMath } from '@shared/utils/mathSanitizer';
import { isUrduSubjectId } from '@shared/utils/subjectScopeShared';
import type { AppState, FormulaAndFlashcardModalsShellFns } from '../main';

export type FormulaAndFlashcardModalsState = Pick<
  AppState,
  | 'chapterFlashcardsFilter'
  | 'chapterFlashcardsFlipped'
  | 'chapterFlashcardsIdx'
  | 'chapterFlashcardsOpen'
  | 'customFlashcards'
  | 'formulaSheetHideRhs'
  | 'formulaSheetModalOpen'
  | 'formulaSheetRevealed'
  | 'formulaSheetUnitId'
  | 'settings'
  | 'snapFlashcardBack'
  | 'snapFlashcardChapterId'
  | 'snapFlashcardFront'
  | 'snapFlashcardModalOpen'
  | 'snapFlashcardStatus'
  | 'snapFlashcardSubjectId'
  | 'ttsActiveSource'
  | 'ttsPlaying'
>;

export interface FormulaAndFlashcardModalsDeps extends FormulaAndFlashcardModalsShellFns {
  state: FormulaAndFlashcardModalsState;
}
export function renderSnapFlashcardModalHtml(deps: FormulaAndFlashcardModalsDeps): string {
  const { containsUrduScript, formatSubjectOptionLabel, getVisibleSubjects, state, ui } = deps;
  if (!state.snapFlashcardModalOpen) return '';
  const visibleSubs = getVisibleSubjects();
  const activeSub = visibleSubs.find((s) => s.id === state.snapFlashcardSubjectId) || visibleSubs[0];
  const chList = activeSub?.chapterSummaries || [];
  const isUrduFront = containsUrduScript(state.snapFlashcardFront) || isUrduSubjectId(state.snapFlashcardSubjectId);
  const isUrduBack = containsUrduScript(state.snapFlashcardBack) || isUrduSubjectId(state.snapFlashcardSubjectId);
  const savedForSub = state.customFlashcards.filter((c) => c.subjectId === (activeSub?.id || state.snapFlashcardSubjectId));

  return `
    <div class="modal-backdrop no-print" id="snapFlashcardBackdrop">
      <div class="modal-panel" style="max-width:540px;">
        <div class="modal-head">
          <div style="font-weight:800;font-size:14.2px;">📷 ${ui('Snap-to-Flashcard (Personal Note Scanner)', 'स्नैप-टू-फ्लैशकार्ड (पर्सनल नोट स्कैनर)')}</div>
          <button type="button" class="btn btn-sm" id="btnCloseSnapFlashcard">✕</button>
        </div>
        <div class="modal-body" style="padding:12px 14px;display:flex;flex-direction:column;gap:9px;">
          <input type="file" id="snapFlashcardWebOcrInput" accept="image/*" capture="environment" style="display:none;" />
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <select id="snapFcSubjectSelect" class="form-select" style="padding:7px 8px;border-radius:8px;border:1px solid var(--border-subtle);background:var(--bg-card);color:var(--text-primary);font-size:12px;font-weight:700;">
              ${visibleSubs.map((s) => `<option value="${esc(s.id)}" ${s.id === (activeSub?.id || '') ? 'selected' : ''}>${esc(formatSubjectOptionLabel(s))}</option>`).join('')}
            </select>
            <select id="snapFcChapterSelect" class="form-select" style="padding:7px 8px;border-radius:8px;border:1px solid var(--border-subtle);background:var(--bg-card);color:var(--text-primary);font-size:12px;font-weight:700;">
              ${chList.map((c) => `<option value="${c.id}" ${c.id === state.snapFlashcardChapterId ? 'selected' : ''}>Ch ${c.id}. ${esc((state.settings.studyMedium === 'en' ? c.titleEnglish || c.titleHindi : c.titleHindi).slice(0, 34))}</option>`).join('')}
            </select>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="btnSnapFcScanOcr">📷 ${ui('Scan Class Note Photo (Hindi · English · Urdu OCR)', 'नोट की फ़ोटो स्कैन करें (हिंदी · English · उर्दू OCR)')}</button>
          ${state.snapFlashcardStatus ? `<div style="font-size:11.4px;font-weight:700;color:var(--brand);">${esc(state.snapFlashcardStatus)}</div>` : ''}
          <div>
            <label style="font-size:11.4px;font-weight:800;color:var(--muted);display:block;margin-bottom:3px;">${ui('Front (Question / Formula Heading)', 'सामने (प्रश्न / सूत्र शीर्षक)')}</label>
            <textarea id="snapFcFrontInput" class="snap-fc-textarea ${isUrduFront ? 'rtl-urdu' : ''}" ${isUrduFront ? 'dir="rtl" lang="ur"' : ''} style="min-height:54px;" placeholder="${ui('e.g., State Gauss Theorem / Ohm Law...', 'जैसे: गॉस प्रमेय का सूत्र और मात्रक...')}">${esc(state.snapFlashcardFront)}</textarea>
          </div>
          <div>
            <label style="font-size:11.4px;font-weight:800;color:var(--muted);display:block;margin-bottom:3px;">${ui('Back (OCR Scanned Answer / Key Note)', 'पीछे (OCR स्कैन किया उत्तर / नोट)')}</label>
            <textarea id="snapFcBackInput" class="snap-fc-textarea ${isUrduBack ? 'rtl-urdu' : ''}" ${isUrduBack ? 'dir="rtl" lang="ur"' : ''} placeholder="${ui('Scanned OCR text appears here — edit freely before saving...', 'OCR से स्कैन किया टेक्स्ट यहाँ आएगा — सहेजने से पहले संपादित कर सकते हैं...')}">${esc(state.snapFlashcardBack)}</textarea>
          </div>
          <div style="display:flex;gap:8px;justify-content:flex-end;">
            <button type="button" class="btn btn-sm" id="btnCancelSnapFlashcard">${ui('Close', 'बंद करें')}</button>
            <button type="button" class="btn btn-ok btn-sm" id="btnSaveSnapFlashcard">💾 ${ui('Save Personal Flashcard', 'पर्सनल फ्लैशकार्ड सहेजें')}</button>
          </div>
          ${
            savedForSub.length > 0
              ? `<div style="border-top:1px solid var(--border-subtle);padding-top:8px;">
                  <div style="font-size:11.4px;font-weight:800;color:var(--brand-dark);margin-bottom:5px;">📚 ${ui(`My Snap Flashcards (${savedForSub.length})`, `मेरे स्नैप फ्लैशकार्ड (${savedForSub.length})`)}</div>
                  <div style="max-height:140px;overflow-y:auto;display:flex;flex-direction:column;gap:5px;">
                    ${savedForSub
                      .slice(0, 12)
                      .map(
                        (c) => `
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;border-radius:8px;border:1px solid var(--border-subtle);background:var(--bg-elevated);">
                          <div style="min-width:0;flex:1;" ${c.isUrdu ? 'dir="rtl" lang="ur"' : ''}>
                            <div style="font-size:11.6px;font-weight:800;color:var(--text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Ch ${c.chapterId} · ${esc(c.front)}</div>
                            <div style="font-size:10.8px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(c.back)}</div>
                          </div>
                          <button type="button" class="btn btn-sm settings-danger-btn" data-delete-snap-card="${esc(c.id)}">🗑</button>
                        </div>`,
                      )
                      .join('')}
                  </div>
                </div>`
              : ''
          }
        </div>
      </div>
    </div>
  `;
}
export function renderChapterFlashcardsModalHtml(deps: FormulaAndFlashcardModalsDeps): string {
  const { getFilteredChapterFlashcards, state, ui, useEnglishFor } = deps;
  if (!state.chapterFlashcardsOpen) return '';
  const { sub, chapter, allCards, filteredCards, knownCount, reviseCount } = getFilteredChapterFlashcards();
  if (!sub || !chapter) return '';
  const isUrdu = isUrduSubjectId(sub.id);
  const useEn = useEnglishFor(sub.id);
  const chTitle = isUrdu
    ? chapter.titleHindi
    : useEn
      ? chapter.titleEnglish || chapter.titleHindi
      : chapter.titleHindi;
  const total = filteredCards.length;
  const isComplete = total > 0 && state.chapterFlashcardsIdx >= total;
  const activeCard = !isComplete && total > 0 ? filteredCards[state.chapterFlashcardsIdx] : null;
  const pct = allCards.length > 0 ? Math.round((knownCount / allCards.length) * 100) : 0;

  return `
    <div class="modal-backdrop no-print" id="chapterFlashcardsBackdrop" dir="ltr">
      <div class="modal-panel ch-fc-modal-panel" role="dialog" aria-modal="true" aria-label="${ui('Chapter Terminology Flashcards', 'अध्याय शब्दावली फ्लैशकार्ड')}">
        <div class="modal-head fc-modal-head" dir="ltr">
          <div style="min-width:0;flex:1;">
            <div style="font-weight:900;font-size:14.2px;">🃏 ${ui('Swipeable Terminology Flashcards', 'स्वाइप शब्दावली फ्लैशकार्ड')}</div>
            <div style="font-size:11.6px;color:var(--muted);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" ${isUrdu ? 'class="urdu-text" dir="rtl" lang="ur"' : ''}>
              ${isUrdu ? `سبق ${chapter.id}: ${esc(chTitle)}` : `Ch ${chapter.id}: ${esc(chTitle)}`}
            </div>
          </div>
          <button type="button" class="btn btn-sm" id="btnCloseChapterFlashcards" aria-label="${ui('Close', 'बंद करें')}">✕</button>
        </div>

        <div class="ch-fc-modal-body">
          <div class="ch-fc-deck-meta">
            <span>${activeCard ? `${ui('Card', 'कार्ड')} <strong>${state.chapterFlashcardsIdx + 1} / ${total}</strong>` : `${allCards.length} ${ui('Terms', 'शब्दावली')}`}</span>
            <span>
              <strong style="color:var(--ok);">✓ ${knownCount}</strong> ·
              <strong style="color:var(--warn);">↻ ${reviseCount}</strong> ·
              <strong>${pct}%</strong>
            </span>
          </div>

          <div class="ch-fc-progress-track" aria-hidden="true">
            <div class="ch-fc-progress-fill" style="width:${pct}%;"></div>
          </div>

          <div class="ch-fc-filter-bar">
            <button type="button" class="ch-fc-filter-btn ${state.chapterFlashcardsFilter === 'all' ? 'active' : ''}" data-ch-fc-filter="all">${ui('All', 'सभी')} (${allCards.length})</button>
            <button type="button" class="ch-fc-filter-btn ${state.chapterFlashcardsFilter === 'revise' ? 'active' : ''}" data-ch-fc-filter="revise">${ui('To Revise', 'दोहराएं')} (${allCards.length - knownCount})</button>
            <button type="button" class="ch-fc-filter-btn ${state.chapterFlashcardsFilter === 'known' ? 'active' : ''}" data-ch-fc-filter="known">${ui('Mastered', 'याद')} (${knownCount})</button>
            <button type="button" class="ch-fc-filter-btn" id="btnChFcShuffle" style="margin-left:auto;">🔀 ${ui('Shuffle', 'शफल')}</button>
          </div>

          ${
            allCards.length === 0
              ? `<div class="ch-fc-done-box">
                   <div style="font-size:28px;margin-bottom:6px;">📘</div>
                   <div style="font-weight:800;font-size:14px;">${ui('No terminology cards found for this chapter yet.', 'इस अध्याय के लिए शब्दावली कार्ड उपलब्ध नहीं हैं।')}</div>
                 </div>`
              : total === 0
                ? `<div class="ch-fc-done-box">
                     <div style="font-size:28px;margin-bottom:6px;">✨</div>
                     <div style="font-weight:800;font-size:14.5px;margin-bottom:6px;">${ui('No cards in this filter!', 'इस फ़िल्टर में कोई कार्ड नहीं है!')}</div>
                     <button type="button" class="btn btn-primary btn-sm" data-ch-fc-filter="all">${ui('Show All Chapter Terms', 'सभी शब्दावली दिखाएं')}</button>
                   </div>`
                : isComplete
                  ? `<div class="ch-fc-done-box">
                       <div style="font-size:34px;margin-bottom:6px;">🎉</div>
                       <div style="font-weight:900;font-size:16px;color:var(--ok);margin-bottom:6px;">${ui('Chapter Terminology Round Complete!', 'अध्याय शब्दावली रिवीज़न पूर्ण!')}</div>
                       <div style="font-size:12.6px;color:var(--muted);margin-bottom:14px;">
                         ${ui('Mastered', 'याद')}: <strong>${knownCount}/${allCards.length}</strong> (${pct}%) · ${ui('Revise Again', 'फिर दोहराएं')}: <strong>${reviseCount}</strong>
                       </div>
                       <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
                         ${allCards.length - knownCount > 0 ? `<button type="button" class="btn btn-primary btn-sm" id="btnChFcPracticeMissed">↻ ${ui('Practice Unmastered', 'बाकी दोहराएं')} (${allCards.length - knownCount})</button>` : ''}
                         <button type="button" class="btn btn-sm" id="btnChFcRestartAll">↺ ${ui('Review All Again', 'सभी फिर से देखें')}</button>
                       </div>
                     </div>`
                  : activeCard
                    ? `
                      <div class="fc-swipe-gesture-hint" aria-hidden="true">
                        <span class="hint-left">← ${ui('Swipe Left: Revise', 'बाएँ स्वाइप: दोहराएं')}</span>
                        <span>${ui('Tap Card: Flip', 'टैप: पलटें')}</span>
                        <span class="hint-right">${ui('Swipe Right: Mastered', 'दाएँ स्वाइप: याद')} →</span>
                      </div>
                      <div class="ch-fc-stage">
                        <div class="fc-swipe-wrap">
                          <div class="fc-swipe-card-shell" id="chFcSwipeShell" data-ch-fc-id="${esc(activeCard.id)}">
                            <div class="fc-swipe-stamp stamp-right">✓ ${ui('Mastered', 'याद')}</div>
                            <div class="fc-swipe-stamp stamp-left">↻ ${ui('Revise', 'दोहराएं')}</div>
                            <div class="fc-scene ${activeCard.isUrdu ? 'rtl-urdu urdu-text' : ''}" ${activeCard.isUrdu ? 'dir="rtl" lang="ur"' : ''}>
                              <div class="fc-card ${state.chapterFlashcardsFlipped ? 'flipped' : ''}" id="chFcFlipCard">
                                <div class="fc-face fc-front">
                                  <div class="fc-tag">${esc(activeCard.tag)}</div>
                                  <div class="fc-body">${escMath(activeCard.term)}</div>
                                  <div class="fc-hint"><span>${activeCard.isUrdu ? 'تعریف دیکھنے کے لیے ٹیپ کریں' : ui('Tap to reveal definition / formula', 'परिभाषा / सूत्र देखने के लिए टैप करें')}</span><span>↻</span></div>
                                </div>
                                <div class="fc-face fc-back">
                                  <div class="fc-tag">${activeCard.isUrdu ? 'تعریف / اہم وضاحت' : ui('NCERT Definition / Key', 'NCERT परिभाषा / मुख्य उत्तर')}</div>
                                  <div class="fc-body">${escMath(activeCard.definition)}</div>
                                  <div class="fc-hint"><span>${activeCard.isUrdu ? 'دائیں سوائپ: یاد · بائیں سوائپ: دوبارہ' : ui('Swipe right if known · left to revise', 'याद हो तो दाएँ · दोहराने हेतु बाएँ स्वाइप')}</span><span>✓</span></div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                      <div class="ch-fc-controls fc-modal-controls" dir="ltr">
                        <button type="button" class="ch-fc-action-btn revise" id="btnChFcMarkRevise">↻ ${ui('Revise', 'दोहराएं')}</button>
                        <button type="button" class="ch-fc-action-btn flip" id="btnChFcFlip">🔄 ${ui('Flip', 'पलटें')}</button>
                        <button type="button" class="ch-fc-action-btn known" id="btnChFcMarkKnown">✓ ${ui('Mastered', 'याद है')}</button>
                      </div>
                    `
                    : ''
          }
        </div>
      </div>
    </div>
  `;
}
export function renderFormulaPocketSheetModalHtml(deps: FormulaAndFlashcardModalsDeps): string {
  const { getActiveFormulaSheetData, state, ui, uiCount } = deps;
  if (!state.formulaSheetModalOpen) return '';
  const { subjectId, useEn, isUrdu, units, curated, chapterSections } = getActiveFormulaSheetData();
  const isReadingFormulas = state.ttsPlaying && state.ttsActiveSource === 'formula_sheet';
  const hideRhs = state.formulaSheetHideRhs;

  const totalRecallable =
    curated.length +
    chapterSections.slice(0, curated.length ? 6 : 16).reduce((acc, s) => acc + s.formulas.length, 0);
  const revealedCount = Object.values(state.formulaSheetRevealed).filter(Boolean).length;

  const renderRecallableRow = (key: string, lhsHtml: string, op: string, rhsHtml: string) => {
    const isRevealed = !hideRhs || Boolean(state.formulaSheetRevealed[key]);
    if (!hideRhs) {
      return `
        <div class="fp-formula-row">
          <span class="fp-lhs">${lhsHtml}</span>
          <span class="fp-op">${esc(op)}</span>
          <span class="fp-rhs">${rhsHtml}</span>
        </div>`;
    }
    return `
      <button type="button" class="fp-formula-row recall-clickable ${isRevealed ? 'recall-revealed' : ''}" data-fp-reveal-id="${esc(key)}" aria-pressed="${isRevealed ? 'true' : 'false'}">
        <span class="fp-lhs">${lhsHtml}</span>
        <span class="fp-op">${esc(op)}</span>
        ${
          isRevealed
            ? `<span class="fp-rhs">${rhsHtml}</span>`
            : `<span class="fp-rhs-hidden-wrap"><span class="fp-rhs">${rhsHtml}</span><span class="fp-rhs-tap-hint">👁 ${ui('Tap to Reveal', 'देखने हेतु टैप')}</span></span>`
        }
      </button>`;
  };

  return `
    <div class="modal-backdrop no-print" id="formulaSheetBackdrop">
      <div class="modal-panel formula-pocket-modal-panel" role="dialog" aria-modal="true" aria-label="${ui('All-Formula Pocket Sheet', 'ऑल-फ़ॉर्मूला पॉकेट शीट')}">
        <div class="modal-head">
          <div>
            <div style="font-weight:900;font-size:14.4px;">📐 ${ui('All-Formula Pocket Sheet', 'ऑल-फ़ॉर्मूला पॉकेट शीट')}</div>
            <div style="font-size:11.2px;color:var(--text-secondary);margin-top:2px;">${ui('1-Page Exam-Day Cheat Sheet · Formulas, SI Units, Constants & Board VVI Tips', '1-पेज परीक्षा-दिन चीट शीट · सूत्र, SI मात्रक, नियतांक व बोर्ड VVI टिप्स')}</div>
          </div>
          <button type="button" class="btn btn-sm" id="btnCloseFormulaSheet" aria-label="${ui('Close', 'बंद करें')}">✕</button>
        </div>

        <div class="modal-body" style="padding:12px 14px;overflow-y:auto;flex:1;">
          <div class="fp-subject-pills" role="tablist" aria-label="${ui('Formula Sheet Subjects', 'फ़ॉर्मूला शीट विषय')}">
            ${FORMULA_SUBJECT_TABS.map(
              (tab) => `
              <button type="button" role="tab" aria-selected="${subjectId === tab.id ? 'true' : 'false'}" class="fp-subject-pill ${subjectId === tab.id ? 'active' : ''}" data-fp-sub="${tab.id}">
                <span>${tab.icon}</span>
                <span>${useEn ? tab.labelEn : tab.labelHi}</span>
              </button>`,
            ).join('')}
          </div>

          <div class="fp-toolbar-row">
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;flex:1;min-width:170px;">
              <select id="formulaSheetUnitSelect" style="flex:1;min-width:155px;padding:6px 8px;border-radius:8px;border:1px solid var(--border-subtle);background:var(--bg-card);color:var(--text-primary);font-size:12px;font-weight:700;">
                <option value="all" ${state.formulaSheetUnitId === 'all' ? 'selected' : ''}>${ui('All Units (Complete Sheet)', 'सभी इकाइयाँ (पूर्ण शीट)')}</option>
                ${units
                  .map((u) => `<option value="${esc(u.id)}" ${state.formulaSheetUnitId === u.id ? 'selected' : ''}>${esc(u.label)}</option>`)
                  .join('')}
              </select>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
              <button type="button" class="btn btn-sm fp-recall-btn ${hideRhs ? 'active' : ''}" id="btnToggleFormulaHideRhs">
                ${hideRhs ? `👁 ${ui('Show All RHS', 'सभी सूत्र दिखाएँ')}` : `👁 ${ui('Hide RHS to Test Memory', 'याददाश्त टेस्ट (RHS छिपाएँ)')}`}
              </button>
              <button type="button" class="btn btn-sm" id="btnListenFormulaSheet">${isReadingFormulas ? `⏹ ${ui('Stop', 'रोकें')}` : `🔊 ${ui('Listen', 'सुनें')}`}</button>
              <button type="button" class="btn btn-primary btn-sm" id="btnPrintFormulaPocketSheet">📥 ${ui('Save 1-Page A4 PDF', '1-पेज A4 PDF सेव')}</button>
            </div>
          </div>

          ${
            hideRhs
              ? `<div class="fp-recall-banner">
                   <span>🧠 ${ui(`Memory Test Active · Tap any blurred formula to reveal (${revealedCount}/${totalRecallable} revealed)`, `मेमोरी टेस्ट चालू · किसी भी छिपे सूत्र पर टैप करें (${revealedCount}/${totalRecallable} जाँचे)`)}</span>
                   <div style="display:flex;gap:6px;">
                     <button type="button" class="btn btn-sm" id="btnFormulaHideAll">↺ ${ui('Hide All', 'सब छिपाएँ')}</button>
                     <button type="button" class="btn btn-sm" id="btnFormulaRevealAll">✓ ${ui('Reveal All', 'सब दिखाएँ')}</button>
                   </div>
                 </div>`
              : ''
          }

          ${
            curated.length > 0
              ? `<div class="formula-pocket-grid">
                  ${curated
                    .map(
                      (entry) => `
                    <article class="formula-pocket-card">
                      <div class="formula-pocket-head">
                        <span>${esc(useEn ? entry.nameEn : entry.nameHi)}</span>
                        <span class="fp-ch-badge">${esc(entry.chapterTag)}</span>
                      </div>
                      ${renderRecallableRow(entry.id, entry.lhsHtml, entry.op, entry.rhsHtml)}
                      <div class="fp-si-meta"><strong>${ui('SI Unit & Constants:', 'SI मात्रक व नियतांक:')}</strong> ${escMath(entry.siUnit)}</div>
                      <div class="fp-vvi-tip"><strong>⚡ ${ui('Board VVI Tip:', 'बोर्ड VVI टिप:')}</strong> ${escMath(useEn ? entry.vviTipEn : entry.vviTipHi)}</div>
                    </article>`,
                    )
                    .join('')}
                </div>`
              : ''
          }

          ${
            chapterSections.length > 0 && (state.formulaSheetUnitId === 'all' || curated.length === 0)
              ? `
                ${curated.length > 0 ? `<div class="fp-section-divider"><span>📚 ${ui('NCERT Chapter Quick-Facts & Key Laws', 'NCERT अध्याय मुख्य सूत्र व नियम')}</span><span>${uiCount(chapterSections.length, 'Chapter', 'Chapters', 'अध्याय')}</span></div>` : ''}
                <div class="formula-pocket-grid ${isUrdu ? 'rtl-urdu' : ''}" ${isUrdu ? 'dir="rtl" lang="ur"' : ''}>
                  ${chapterSections
                    .slice(0, curated.length ? 6 : 16)
                    .map(
                      (s) => `
                    <article class="formula-pocket-card">
                      <div class="formula-pocket-head">
                        <span>Ch ${s.chapterId}. ${esc(s.title)}</span>
                        <span class="fp-ch-badge">NCERT</span>
                      </div>
                      <ul class="formula-pocket-list">
                        ${s.formulas
                          .slice(0, curated.length ? 3 : 6)
                          .map((f, idx) => {
                            const sp = splitFormulaExpression(f);
                            return `<li>${renderRecallableRow(`ch-${subjectId}-${s.chapterId}-${idx}`, escMath(sp.lhs), sp.op, escMath(sp.rhs))}</li>`;
                          })
                          .join('')}
                      </ul>
                      ${s.diagramCaption ? `<div style="margin-top:3px;font-size:11px;font-weight:700;color:var(--brand);">🔬 ${ui('Key Diagram:', 'मुख्य आरेख:')} ${esc(s.diagramCaption)}</div>` : ''}
                    </article>`,
                    )
                    .join('')}
                </div>`
              : curated.length === 0
                ? `<div style="padding:20px;text-align:center;color:var(--text-secondary);font-size:12.5px;">⏳ ${ui('Loading subject formulas...', 'विषय के सूत्र लोड हो रहे हैं...')}</div>`
                : ''
          }
        </div>
      </div>
    </div>
  `;
}
