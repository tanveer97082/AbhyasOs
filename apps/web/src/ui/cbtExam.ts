// Live CBT exam rendering extracted from src/main.ts (bundle split,
// docs/BUNDLE-SPLIT-PLAN.md). Function bodies are moved verbatim; every shell
// dependency arrives through CbtExamDeps, and the chain loads on demand via
// getCbtExamModule() in main.ts. It is pre-warmed when the Tests tab opens or
// a test launches, so an active exam never waits on this chunk.
import type { ActiveTestSession } from '@shared/types/appTypes';
import { evaluateBsebChoiceRule } from '@shared/data/examMasteryTools';
import { initSectionTimersIfNeeded, isSectionLocked } from '@shared/data/examScoring';
import {
  renderCbtPaletteLegendHtml,
  renderCbtSubmitSummaryTableHtml,
  renderExamKpiGridHtml,
  renderQuestionStatusBadgeHtml,
} from '@shared/utils/examUiShared';
import {
  resolveMcqExplanation,
  resolveMcqOptions,
  resolveMcqQuestion,
} from '@shared/utils/bsebBlueprint';
import { esc, escMath } from '@shared/utils/mathSanitizer';
import { isUrduSubjectId } from '@shared/utils/subjectScopeShared';
import type { AppState, CbtExamShellFns } from '../main';

export type CbtExamState = Pick<
  AppState,
  | 'activeSection'
  | 'cbtChoiceNotice'
  | 'cbtExamTheme'
  | 'cbtOmrMode'
  | 'cbtPaletteOpen'
  | 'cbtPaletteSec'
  | 'cbtReviewFilter'
  | 'cbtSubmitConfirmOpen'
  | 'cbtVoiceActiveKey'
  | 'cbtVoiceInterim'
  | 'cbtVoiceLang'
  | 'cbtVoiceStatus'
  | 'webOcrPreviews'
>;

export interface CbtExamDeps extends CbtExamShellFns {
  state: CbtExamState;
}

export function renderLiveCbtHtml(deps: CbtExamDeps, t: ActiveTestSession): string {
  const { ensureCbtSessionMeta } = deps;
  ensureCbtSessionMeta(t);
  initSectionTimersIfNeeded(t);
  if (t.submitted && t.resultSummary) {
    return renderPostSubmitAnalyticsHtml(deps, t);
  }
  return renderActiveCbtFullscreenHtml(deps, t);
}

function renderActiveCbtFullscreenHtml(deps: CbtExamDeps, t: ActiveTestSession): string {
  const { containsUrduScript, countAnswerWords, formatTimer, getCbtSectionAttemptedCount, getCbtSectionCap, getCbtSectionTotal, getEffectiveCbtLang, isCbtQuestionAnswered, isFeatureActive, isQuestionSaved, renderCbtBookmarkBtnHtml, resolveSubjQuestion, state, ui, useEnglishFor } = deps;
  const isUrdu = isUrduSubjectId(t.subjectId);
  const labels = isUrdu ? ['الف', 'ب', 'ج', 'د'] : ['A', 'B', 'C', 'D'];
  const langMode = getEffectiveCbtLang(t.subjectId);
  const useEnCbt = langMode === 'en';
  const showBoth = langMode === 'both';
  const enPrimary = useEnglishFor(t.subjectId);
  const supportsBilingual = !isUrdu && t.subjectId !== 'hindi' && t.subjectId !== 'english';

  const sec = state.activeSection;
  const idx = t.currentIndex?.[sec] || 0;
  const secTotal = getCbtSectionTotal(t, sec);
  const secCap = getCbtSectionCap(t, sec);
  const secAttempted = getCbtSectionAttemptedCount(t, sec);
  const secLocked = isSectionLocked(t, sec);
  const activeSecRemaining =
    typeof t.sectionRemainingSec?.[sec] === 'number' ? (t.sectionRemainingSec[sec] as number) : null;
  const posMarkLabel = t.rules?.marksPerCorrect || 1;
  const negMarkLabel = t.rules?.negativeMark || 0;

  const mcqAtt = getCbtSectionAttemptedCount(t, 'A');
  const shortAtt = getCbtSectionAttemptedCount(t, 'B');
  const longAtt = getCbtSectionAttemptedCount(t, 'C');
  const totalAttemptedAll = mcqAtt + shortAtt + longAtt;
  const totalQuestionsAll = t.mcqs.length + t.shortQuestions.length + t.longQuestions.length;

  const isTimed = t.durationMinutes > 0;
  const timerStr = isTimed ? formatTimer(t.remainingSec) : formatTimer(t.elapsedSec || 0);
  const timerLow = isTimed && t.remainingSec <= 300;
  const isMarked = Boolean(t.markedForReview?.[sec]?.[idx]);

  const sectionsOrder: Array<'A' | 'B' | 'C'> = [];
  if (t.mcqs.length > 0) sectionsOrder.push('A');
  if (t.shortQuestions.length > 0) sectionsOrder.push('B');
  if (t.longQuestions.length > 0) sectionsOrder.push('C');
  const secPos = sectionsOrder.indexOf(sec);
  const isFirstOverall = secPos <= 0 && idx === 0;
  const isLastInSection = idx >= Math.max(0, secTotal - 1);
  const isLastOverall = secPos === sectionsOrder.length - 1 && isLastInSection;

  let questionBodyHtml = '';

  if (sec === 'A' && t.mcqs[idx]) {
    const m = t.mcqs[idx];
    const picked = t.mcqAnswers[idx];
    const qHi = m.question;
    const qEn = m.questionEn && m.questionEn !== qHi ? m.questionEn : '';
    const qMain = showBoth ? (enPrimary && qEn ? qEn : qHi) : resolveMcqQuestion(m, useEnCbt);
    const qAlt = showBoth ? (enPrimary && qEn ? qHi : qEn) : '';
    const optsHi = m.options || [];
    const optsEn = m.optionsEn && m.optionsEn.length === 4 ? m.optionsEn : null;
    const optsMain = showBoth ? (enPrimary && optsEn ? optsEn : optsHi) : resolveMcqOptions(m, useEnCbt);
    const optsAlt = showBoth ? (enPrimary && optsEn ? optsHi : optsEn) : null;
    const saved = isQuestionSaved(t.subjectId, 'mcq', m.question);
    const atCapUnanswered = picked === undefined && mcqAtt >= t.mcqChoiceCap;
    const isOmrMode = t.omrBubbleMode ?? state.cbtOmrMode;
    const isOmrLocked = Boolean(isOmrMode && t.omrLockedMcqs?.[idx] && picked !== undefined);
    const omrCircles = isUrdu ? ['الف', 'ب', 'ج', 'د'] : ['Ⓐ', 'Ⓑ', 'Ⓒ', 'Ⓓ'];

    questionBodyHtml = `
      <div class="cbt-q-card ${isUrdu ? 'rtl-urdu' : ''} ${isOmrMode ? 'is-omr-mode' : ''}" ${isUrdu ? 'dir="rtl" lang="ur"' : ''}>
        <div class="cbt-q-meta">
          <div class="cbt-q-meta-left" style="direction:ltr;">
            <span class="cbt-q-num">${ui(`Question ${idx + 1}`, `प्रश्न ${idx + 1}`)} <span class="cbt-q-of">/ ${secTotal}</span></span>
            <span class="cbt-marks-tag">+${posMarkLabel}${negMarkLabel > 0 ? ` / −${negMarkLabel}` : ` ${ui('Mark', 'अंक')}`}</span>
            ${m.year ? `<span class="yr-tag">[${esc(m.year)}]</span>` : ''}
            ${isOmrLocked ? `<span class="omr-locked-badge">🔒 ${ui('OMR Locked', 'OMR लॉक्ड')}</span>` : ''}
            ${isMarked ? `<span class="cbt-marked-pill">★ ${ui('Marked for Review', 'समीक्षा हेतु चिह्नित')}</span>` : ''}
            <button type="button" class="btn btn-sm" data-report-cbt="${idx}" style="border:1.5px solid #fecaca;background:#fff1f2;color:#991b1b" title="${ui('Report this question', 'इस प्रश्न की रिपोर्ट करें')}">🚩</button>
          </div>
          ${renderCbtBookmarkBtnHtml('mcq', idx, saved)}
        </div>

        ${
          isOmrMode
            ? `<div class="omr-bubble-mode-bar" style="direction:ltr;">
                 <span>⚫ <strong>${ui('BSEB OMR Bubble Practice:', 'BSEB OMR बबल अभ्यास:')}</strong> ${
                   isOmrLocked
                     ? ui('Bubble filled & locked permanently (no erasing allowed, per Bihar Board OMR rules).', 'बबल भरा व स्थायी रूप से लॉक हो गया (बिहार बोर्ड OMR नियम अनुसार मिटाना मना है)।')
                     : ui('Tap carefully — once darkened, a bubble locks permanently.', 'सावधानी से चुनें — एक बार गोला भरने के बाद बदला नहीं जा सकता।')
                 }</span>
               </div>`
            : ''
        }

        <div class="cbt-q-prompt">
          <div class="cbt-q-main">${escMath(qMain)}</div>
          ${qAlt && qAlt !== qMain ? `<div class="q-bilingual-sub">${escMath(qAlt)}</div>` : ''}
        </div>

        ${
          atCapUnanswered
            ? `<div class="cbt-cap-banner" role="status" style="direction:ltr;">⚠ ${ui(
                `BSEB Attempt Limit Reached (${mcqAtt}/${t.mcqChoiceCap} max). Use "Clear Response" on another MCQ before attempting this one.`,
                `BSEB सीमा पूर्ण (${mcqAtt}/${t.mcqChoiceCap} अधिकतम)। इस प्रश्न को हल करने से पहले किसी अन्य प्रश्न का उत्तर हटाएँ।`,
              )}</div>`
            : ''
        }

        <div class="${isOmrMode ? 'omr-bubble-list' : 'cbt-radio-list'}" role="radiogroup" aria-label="Question ${idx + 1} options">
          ${optsMain
            .map((opt, oi) => {
              const isSelected = picked === oi;
              const altOpt = optsAlt && optsAlt[oi] && optsAlt[oi] !== opt ? optsAlt[oi] : '';
              if (isOmrMode) {
                return `
                  <button
                    type="button"
                    role="radio"
                    aria-checked="${isSelected ? 'true' : 'false'}"
                    class="omr-bubble-opt ${isSelected ? 'selected' : ''} ${isOmrLocked && !isSelected ? 'locked-dim' : ''}"
                    data-mcq-q="${idx}"
                    data-mcq-o="${oi}"
                    ${secLocked ? 'disabled' : ''}
                  >
                    <span class="omr-bubble-circle ${isSelected ? 'filled' : ''}" aria-hidden="true">${isSelected ? '●' : (omrCircles[oi] || labels[oi] || String.fromCharCode(65 + oi))}</span>
                    <span class="cbt-radio-text">
                      <span>${escMath(opt)}</span>
                      ${altOpt ? `<span class="opt-bilingual-sub">${escMath(altOpt)}</span>` : ''}
                    </span>
                    ${isSelected && isOmrLocked ? `<span class="omr-opt-lock-tag" aria-hidden="true">🔒</span>` : ''}
                  </button>
                `;
              }
              return `
                <button
                  type="button"
                  role="radio"
                  aria-checked="${isSelected ? 'true' : 'false'}"
                  class="cbt-radio-card ${isSelected ? 'selected' : ''}"
                  data-mcq-q="${idx}"
                  data-mcq-o="${oi}"
                  ${secLocked ? 'disabled' : ''}
                >
                  <span class="cbt-radio-badge" aria-hidden="true">${labels[oi] || String.fromCharCode(65 + oi)}</span>
                  <span class="cbt-radio-text">
                    <span>${escMath(opt)}</span>
                    ${altOpt ? `<span class="opt-bilingual-sub">${escMath(altOpt)}</span>` : ''}
                  </span>
                </button>
              `;
            })
            .join('')}
        </div>
      </div>
    `;
  } else if ((sec === 'B' && t.shortQuestions[idx]) || (sec === 'C' && t.longQuestions[idx])) {
    const isShort = sec === 'B';
    const qItem = isShort ? t.shortQuestions[idx] : t.longQuestions[idx];
    const kind: 'short' | 'long' = isShort ? 'short' : 'long';
    const cbId = `${kind}_${idx}`;
    const maxMarks = isShort ? 2 : 5;
    const draftVal = (isShort ? t.shortDrafts[idx] : t.longDrafts[idx]) || '';
    const photoThumb = state.webOcrPreviews[cbId];
    const wordCount = countAnswerWords(draftVal);
    const targetWords = isShort ? ui('Target: 40–60 words', 'लक्ष्य: 40–60 शब्द') : ui('Target: 120–160 words', 'लक्ष्य: 120–160 शब्द');
    const isListening = state.cbtVoiceActiveKey === cbId;
    const isRtlEditor = isUrdu || containsUrduScript(draftVal);

    const qHi = qItem.question;
    const qEn = qItem.questionEn && qItem.questionEn !== qHi ? qItem.questionEn : '';
    const qMain = showBoth ? (enPrimary && qEn ? qEn : qHi) : resolveSubjQuestion(qItem, useEnCbt);
    const qAlt = showBoth ? (enPrimary && qEn ? qHi : qEn) : '';
    const saved = isQuestionSaved(t.subjectId, kind, qItem.question);
    const thisAnswered = isCbtQuestionAnswered(t, sec, idx);
    const atCapUnanswered = !thisAnswered && secAttempted >= secCap;

    questionBodyHtml = `
      <div class="cbt-q-card ${isUrdu ? 'rtl-urdu' : ''}" ${isUrdu ? 'dir="rtl" lang="ur"' : ''}>
        <div class="cbt-q-meta">
          <div class="cbt-q-meta-left" style="direction:ltr;">
            <span class="cbt-q-num">${isShort ? ui(`Short Q${idx + 1}`, `लघु प्रश्न ${idx + 1}`) : ui(`Long Q${idx + 1}`, `दीर्घ प्रश्न ${idx + 1}`)} <span class="cbt-q-of">/ ${secTotal}</span></span>
            <span class="cbt-marks-tag">+${maxMarks} ${ui('Marks', 'अंक')}</span>
            ${qItem.year ? `<span class="yr-tag">[${esc(qItem.year)}]</span>` : ''}
            ${isMarked ? `<span class="cbt-marked-pill">★ ${ui('Marked for Review', 'समीक्षा हेतु चिह्नित')}</span>` : ''}
          </div>
          ${renderCbtBookmarkBtnHtml(kind, idx, saved)}
        </div>

        <div class="cbt-q-prompt">
          <div class="cbt-q-main">${escMath(qMain)}</div>
          ${qAlt && qAlt !== qMain ? `<div class="q-bilingual-sub">${escMath(qAlt)}</div>` : ''}
        </div>

        ${
          atCapUnanswered
            ? `<div class="cbt-cap-banner" role="status" style="direction:ltr;">⚠ ${ui(
                `BSEB Attempt Cap Reached (${secAttempted}/${secCap} max). Only your first ${secCap} answers in this section are evaluated on submission.`,
                `BSEB सीमा पूर्ण (${secAttempted}/${secCap} अधिकतम)। सबमिट पर इस खंड के केवल प्रथम ${secCap} उत्तर जाँचे जाएँगे।`,
              )}</div>`
            : ''
        }

        <div class="cbt-subj-toolbar" style="direction:ltr;">
          ${isFeatureActive('ocr_tools') ? `<button type="button" class="cbt-input-tool-btn" data-ocr-subj="${cbId}">
            <span>📷</span>
            <span>${ui('Photo / Scan Answer', 'फ़ोटो / उत्तर स्कैन')}</span>
          </button>` : ''}
          <button type="button" class="cbt-input-tool-btn cbt-voice-btn ${isListening ? 'is-listening' : ''}" data-voice-subj="${cbId}">
            <span class="cbt-mic-dot" aria-hidden="true">🎙️</span>
            <span>${isListening ? ui('Stop Voice', 'रिकॉर्डिंग रोकें') : ui('Voice Input (Bolkar Likhein)', 'बोलकर लिखें (Voice)')}</span>
          </button>
          <div class="cbt-voice-lang-group" role="group" aria-label="Voice Language">
            <button type="button" class="cbt-vlang-btn ${state.cbtVoiceLang === 'auto' ? 'active' : ''}" data-cbt-voice-lang="auto">Auto</button>
            <button type="button" class="cbt-vlang-btn ${state.cbtVoiceLang === 'hi-IN' ? 'active' : ''}" data-cbt-voice-lang="hi-IN">हिन्दी</button>
            <button type="button" class="cbt-vlang-btn ${state.cbtVoiceLang === 'en-IN' ? 'active' : ''}" data-cbt-voice-lang="en-IN">EN</button>
            <button type="button" class="cbt-vlang-btn ${state.cbtVoiceLang === 'ur-PK' ? 'active' : ''}" data-cbt-voice-lang="ur-PK">اردو</button>
          </div>
        </div>

        ${
          isListening
            ? `<div class="cbt-voice-live-bar" id="cbtVoiceInterimBox" style="direction:ltr;">🎙️ ${esc(state.cbtVoiceInterim || ui('Listening… speak your answer clearly', 'सुन रहे हैं… अपना उत्तर साफ़ बोलें'))}</div>`
            : state.cbtVoiceStatus
              ? `<div class="cbt-voice-status-note" style="direction:ltr;">${esc(state.cbtVoiceStatus)}</div>`
              : ''
        }

        ${
          photoThumb
            ? `<div class="ocr-photo-preview-row" style="direction:ltr;">
                 <img src="${esc(photoThumb)}" alt="Scanned handwritten answer" class="ocr-photo-thumb" />
                 <button type="button" class="btn btn-sm" data-clear-ocr-preview="${cbId}">✕ ${ui('Remove Photo', 'फ़ोटो हटाएं')}</button>
               </div>`
            : ''
        }

        <div class="cbt-editor-wrap">
          <div class="cbt-editor-head" style="direction:ltr;">
            <span class="cbt-editor-label">⌨️ ${ui('Your Answer Sheet', 'आपकी उत्तर पुस्तिका')}</span>
            <span class="cbt-word-meta">
              <strong id="cbtWordCount">${wordCount} ${ui('words', 'शब्द')}</strong>
              <span class="cbt-word-target">· ${targetWords}</span>
            </span>
          </div>
          <textarea
            rows="${isShort ? 5 : 8}"
            class="cbt-answer-textarea ${isRtlEditor ? 'rtl-urdu' : ''}"
            dir="${isRtlEditor ? 'rtl' : 'ltr'}"
            ${isRtlEditor ? 'lang="ur"' : ''}
            placeholder="${
              isUrdu
                ? 'اپنا جواب یہاں لکھیں، بول کر درج کریں، یا کاپی کی تصویر اسکین کریں...'
                : useEnCbt || (showBoth && enPrimary)
                  ? 'Write your answer cleanly, dictate via Voice Input, or scan your handwritten sheet. AI evaluation runs after you submit the exam.'
                  : 'यहाँ अपना उत्तर लिखें, बोलकर दर्ज करें, या अपनी कॉपी की फ़ोटो स्कैन करें। परीक्षा सबमिट करने के बाद स्वतः AI मूल्यांकन होगा।'
            }"
            ${isShort ? `data-short-draft="${idx}"` : `data-long-draft="${idx}"`}
          >${esc(draftVal)}</textarea>
        </div>
      </div>
    `;
  }

  const nextLabel = isLastOverall
    ? ui('Review & Submit →', 'समीक्षा व सबमिट →')
    : isLastInSection
      ? ui('Next Section →', 'अगला खंड →')
      : ui('Save & Next →', 'सहेजें व अगला →');

  const examTheme = state.cbtExamTheme === 'dark' ? 'dark' : 'light';
  const isExamDark = examTheme === 'dark';

  return `
    <div class="cbt-exam-shell" data-exam-theme="${examTheme}">
      <header class="cbt-exam-header no-print">
        <div class="cbt-header-top">
          <div class="cbt-exam-title-wrap">
            <div class="cbt-exam-title">${esc(t.title)}</div>
            <div class="cbt-exam-sub">
              ${esc(t.subjectHindi)} · ${
                t.examLocked
                  ? `🔒 ${t.wasOffline ? ui('Locked · Offline', 'लॉक्ड · ऑफ़लाइन') : ui('Locked Exam', 'लॉक्ड परीक्षा')}`
                  : ui('Proctored CBT Mode', 'प्रॉक्टर्ड CBT मोड')
              } · ${(t.focusSwitches || 0) === 0 ? ui('0 Switches', '0 स्विच') : `⚠️ ${t.focusSwitches}/${t.maxFocusWarnings || 3}`}
            </div>
          </div>
          <div class="cbt-header-actions">
            ${
              supportsBilingual
                ? `<div class="cbt-lang-toggle" role="group" aria-label="Question Language">
                    <button type="button" class="cbt-lang-btn ${langMode === 'hi' ? 'active' : ''}" data-cbt-lang="hi">HI</button>
                    <button type="button" class="cbt-lang-btn ${langMode === 'en' ? 'active' : ''}" data-cbt-lang="en">EN</button>
                    <button type="button" class="cbt-lang-btn ${langMode === 'both' ? 'active' : ''}" data-cbt-lang="both">HI+EN</button>
                  </div>`
                : ''
            }
            <span id="webLiveTimer" class="timer-pill cbt-timer ${timerLow ? 'low' : ''}">⏱ ${timerStr}</span>
            ${activeSecRemaining !== null ? `<span id="webLiveSectionTimer" class="timer-pill cbt-sec-timer ${activeSecRemaining <= 60 ? 'low' : ''}">Sec ${sec}: ${formatTimer(activeSecRemaining)}</span>` : ''}
            ${
              t.mcqs.length > 0
                ? `<button
                    type="button"
                    class="cbt-omr-toggle-pill ${(t.omrBubbleMode ?? state.cbtOmrMode) ? 'active' : ''}"
                    id="btnToggleCbtOmrMode"
                    aria-pressed="${(t.omrBubbleMode ?? state.cbtOmrMode) ? 'true' : 'false'}"
                    title="${ui('Toggle Real BSEB OMR Bubble Practice (locks filled bubbles)', 'असली BSEB OMR बबल अभ्यास मोड बदलें (भरे गोले लॉक रहेंगे)')}"
                  >
                    <span>⚫</span>
                    <span>${ui('OMR', 'OMR')}</span>
                  </button>`
                : ''
            }
            <button
              type="button"
              class="cbt-theme-toggle-pill ${isExamDark ? 'is-dark' : 'is-light'}"
              id="btnToggleCbtExamTheme"
              aria-pressed="${isExamDark ? 'true' : 'false'}"
              aria-label="${isExamDark ? ui('Switch to White Exam Paper Theme', 'श्वेत परीक्षा पेपर थीम पर बदलें') : ui('Switch to Dark AMOLED Exam Theme', 'डार्क AMOLED परीक्षा थीम पर बदलें')}"
              title="${isExamDark ? ui('Switch to White Exam Paper', 'व्हाइट पेपर मोड पर बदलें') : ui('Switch to Dark AMOLED Exam Mode', 'डार्क AMOLED मोड पर बदलें')}"
            >
              <span class="cbt-theme-ico" aria-hidden="true">${isExamDark ? '☀️' : '🌙'}</span>
              <span class="cbt-theme-lbl">${isExamDark ? ui('White', 'श्वेत') : ui('Dark', 'डार्क')}</span>
            </button>
            <button type="button" class="cbt-palette-trigger" id="btnToggleCbtPalette" aria-label="${ui('Open Question Palette', 'प्रश्न पैलेट खोलें')}" title="${ui('Question Palette', 'प्रश्न पैलेट')}">
              <span class="cbt-palette-ico">⊞</span>
              <span class="cbt-palette-count">${totalAttemptedAll}/${totalQuestionsAll}</span>
            </button>
            <button type="button" class="btn btn-ok btn-sm cbt-submit-btn" id="btnOpenCbtSubmitConfirm">${ui('Submit Exam', 'परीक्षा सबमिट')}</button>
          </div>
        </div>

        <div class="cbt-sec-switcher" role="tablist" aria-label="Exam Sections">
          ${
            t.mcqs.length > 0
              ? `<button type="button" role="tab" aria-selected="${sec === 'A'}" class="cbt-sec-pill ${sec === 'A' ? 'active' : ''}" data-cbt-sec="A" ${isSectionLocked(t, 'A') ? 'disabled aria-disabled="true"' : ''}>
                   <span class="cbt-sec-name">${isSectionLocked(t, 'A') ? '🔒 ' : ''}${isUrdu ? 'حصہ الف: معروضی' : ui('Section A: Objective MCQs', 'खंड A: वस्तुनिष्ठ MCQ')}</span>
                   <span class="cbt-attempt-badge ${mcqAtt >= t.mcqChoiceCap ? 'at-cap' : ''}" data-sec-badge="A">${ui('Attempted', 'हल')}: ${mcqAtt} / ${t.mcqChoiceCap} max</span>
                 </button>`
              : ''
          }
          ${
            t.shortQuestions.length > 0
              ? `<button type="button" role="tab" aria-selected="${sec === 'B'}" class="cbt-sec-pill ${sec === 'B' ? 'active' : ''}" data-cbt-sec="B" ${isSectionLocked(t, 'B') ? 'disabled aria-disabled="true"' : ''}>
                   <span class="cbt-sec-name">${isSectionLocked(t, 'B') ? '🔒 ' : ''}${isUrdu ? 'حصہ ب: ۲ نمبر مختصر' : ui('Section B: 2M Short', 'खंड B: 2M लघु')}</span>
                   <span class="cbt-attempt-badge ${shortAtt >= t.shortChoiceCap ? 'at-cap' : ''}" data-sec-badge="B">${ui('Attempted', 'हल')}: ${shortAtt} / ${t.shortChoiceCap} max</span>
                 </button>`
              : ''
          }
          ${
            t.longQuestions.length > 0
              ? `<button type="button" role="tab" aria-selected="${sec === 'C'}" class="cbt-sec-pill ${sec === 'C' ? 'active' : ''}" data-cbt-sec="C" ${isSectionLocked(t, 'C') ? 'disabled aria-disabled="true"' : ''}>
                   <span class="cbt-sec-name">${isSectionLocked(t, 'C') ? '🔒 ' : ''}${isUrdu ? 'حصہ ج: ۵ نمبر طویل' : ui('Section C: 5M Long', 'खंड C: 5M दीर्घ')}</span>
                   <span class="cbt-attempt-badge ${longAtt >= t.longChoiceCap ? 'at-cap' : ''}" data-sec-badge="C">${ui('Attempted', 'हल')}: ${longAtt} / ${t.longChoiceCap} max</span>
                 </button>`
              : ''
          }
        </div>
      </header>

      <div class="cbt-q-stage">
        ${
          (t.focusSwitches || 0) > 0 && t.proctorNotice
            ? `<div class="proctor-warning-banner ${(t.focusSwitches || 0) >= 2 ? 'critical' : ''}" role="alert">
                 <div class="proctor-warning-body">
                   <strong>${ui(`⚠️ Focus Warning ${t.focusSwitches}/${t.maxFocusWarnings || 3}`, `⚠️ फ़ोकस चेतावनी ${t.focusSwitches}/${t.maxFocusWarnings || 3}`)}</strong>
                   <span>${esc(t.proctorNotice)}</span>
                 </div>
                 <button type="button" class="btn btn-sm" id="btnDismissProctorNotice" aria-label="Acknowledge">OK</button>
               </div>`
            : ''
        }
        ${
          state.cbtChoiceNotice
            ? `<div class="choice-limit-alert" role="alert">
                 <span>⚠ ${esc(state.cbtChoiceNotice)}</span>
                 <button type="button" class="btn btn-sm" id="btnDismissChoiceNotice">✕</button>
               </div>`
            : ''
        }
        ${questionBodyHtml}
      </div>

      <footer class="cbt-bottom-bar no-print">
        <button type="button" class="cbt-nav-btn cbt-nav-prev" id="btnCbtPrev" ${isFirstOverall ? 'disabled' : ''}>‹ ${ui('Prev', 'पिछला')}</button>
        <button type="button" class="cbt-nav-btn cbt-nav-clear" id="btnCbtClearResp">${ui('Clear Response', 'उत्तर हटाएँ')}</button>
        <button type="button" class="cbt-nav-btn cbt-nav-mark" id="btnCbtMarkNext">★ ${ui('Mark for Review & Next', 'समीक्षा व अगला')}</button>
        <button type="button" class="cbt-nav-btn cbt-nav-save" id="btnCbtSaveNext">${nextLabel}</button>
      </footer>

      ${state.cbtPaletteOpen ? renderCbtPaletteDrawerHtml(deps, t) : ''}
      ${state.cbtSubmitConfirmOpen ? renderCbtSubmitConfirmModalHtml(deps, t) : ''}
    </div>
  `;
}

function renderCbtPaletteDrawerHtml(deps: CbtExamDeps, t: ActiveTestSession): string {
  const { getCbtSectionAttemptedCount, getCbtSectionCounts, getCbtTileStatus, state, ui } = deps;
  const palSec =
    (state.cbtPaletteSec === 'A' && t.mcqs.length > 0) ||
    (state.cbtPaletteSec === 'B' && t.shortQuestions.length > 0) ||
    (state.cbtPaletteSec === 'C' && t.longQuestions.length > 0)
      ? state.cbtPaletteSec
      : state.activeSection;

  const counts = getCbtSectionCounts(t, palSec);
  const total = counts.total;
  const activeIdx = state.activeSection === palSec ? t.currentIndex?.[palSec] ?? 0 : -1;

  return `
    <div class="cbt-drawer-backdrop no-print" id="cbtPaletteBackdrop">
      <div class="cbt-palette-drawer" role="dialog" aria-label="${ui('Question Palette', 'प्रश्न पैलेट')}">
        <div class="cbt-palette-head">
          <div>
            <div class="cbt-palette-title">⊞ ${ui('Question Palette', 'आधिकारिक प्रश्न पैलेट')}</div>
            <div class="cbt-palette-sub">${ui('Tap any number to jump directly to that question', 'किसी भी प्रश्न संख्या पर टैप करके सीधे जाएँ')}</div>
          </div>
          <button type="button" class="modal-close" id="btnCloseCbtPalette" aria-label="Close">✕</button>
        </div>

        <div class="cbt-palette-secs">
          ${t.mcqs.length > 0 ? `<button type="button" class="cbt-psec-btn ${palSec === 'A' ? 'active' : ''}" data-cbt-palette-sec="A">Sec A (${getCbtSectionAttemptedCount(t, 'A')}/${t.mcqChoiceCap})</button>` : ''}
          ${t.shortQuestions.length > 0 ? `<button type="button" class="cbt-psec-btn ${palSec === 'B' ? 'active' : ''}" data-cbt-palette-sec="B">Sec B (${getCbtSectionAttemptedCount(t, 'B')}/${t.shortChoiceCap})</button>` : ''}
          ${t.longQuestions.length > 0 ? `<button type="button" class="cbt-psec-btn ${palSec === 'C' ? 'active' : ''}" data-cbt-palette-sec="C">Sec C (${getCbtSectionAttemptedCount(t, 'C')}/${t.longChoiceCap})</button>` : ''}
        </div>

        ${renderCbtPaletteLegendHtml(
          counts,
          {
            answered: ui('Answered', 'उत्तरित'),
            notAnswered: ui('Not Answered', 'अनुत्तरित'),
            notVisited: ui('Not Visited', 'अदेखा'),
            marked: ui('Marked', 'समीक्षा'),
            answeredMarked: ui('Answered & Marked for Review', 'उत्तरित व समीक्षा हेतु चिह्नित'),
          },
          'main',
        )}

        <div class="cbt-tile-grid">
          ${Array.from({ length: total }, (_, qi) => {
            const st = getCbtTileStatus(t, palSec, qi);
            const isCurr = qi === activeIdx;
            const statusText =
              st === 'answered'
                ? 'Answered'
                : st === 'not-answered'
                  ? 'Not Answered'
                  : st === 'marked'
                    ? 'Marked for Review'
                    : st === 'answered-marked'
                      ? 'Answered and Marked'
                      : 'Not Visited';
            return `
              <button
                type="button"
                class="cbt-tile st-${st} ${isCurr ? 'is-current' : ''}"
                data-cbt-palette-jump-sec="${palSec}"
                data-cbt-palette-jump-idx="${qi}"
                aria-label="Q${qi + 1} — ${statusText}"
              >
                <span>${qi + 1}</span>
                ${st === 'answered-marked' ? `<span class="cbt-tile-badge" aria-hidden="true">✓</span>` : ''}
              </button>
            `;
          }).join('')}
        </div>

        <div class="cbt-palette-foot">
          <button type="button" class="btn btn-ok" id="btnPaletteToSubmit" style="width:100%;">✓ ${ui('Review & Submit Exam', 'समीक्षा व परीक्षा सबमिट करें')}</button>
        </div>
      </div>
    </div>
  `;
}

function renderCbtSubmitConfirmModalHtml(deps: CbtExamDeps, t: ActiveTestSession): string {
  const { getCbtSectionCounts, ui } = deps;
  const rows: Array<{ sec: 'A' | 'B' | 'C'; label: string; cap: number }> = [];
  if (t.mcqs.length > 0) rows.push({ sec: 'A', label: ui('Section A (MCQ)', 'खंड A (MCQ)'), cap: t.mcqChoiceCap });
  if (t.shortQuestions.length > 0) rows.push({ sec: 'B', label: ui('Section B (2M)', 'खंड B (2M)'), cap: t.shortChoiceCap });
  if (t.longQuestions.length > 0) rows.push({ sec: 'C', label: ui('Section C (5M)', 'खंड C (5M)'), cap: t.longChoiceCap });

  return `
    <div class="cbt-drawer-backdrop no-print" id="cbtSubmitBackdrop">
      <div class="cbt-submit-modal" role="dialog" aria-modal="true" aria-label="${ui('Submit Exam Confirmation', 'परीक्षा सबमिट पुष्टि')}">
        <div class="cbt-palette-head">
          <div>
            <div class="cbt-palette-title">📋 ${ui('Submit Exam?', 'क्या आप परीक्षा सबमिट करना चाहते हैं?')}</div>
            <div class="cbt-palette-sub">${ui('On submission, MCQs & all written/scanned/dictated Subjective answers will be automatically evaluated.', 'सबमिट करने पर सभी MCQ व लिखित/स्कैन/बोलकर लिखे उत्तरों का स्वतः AI मूल्यांकन होगा।')}</div>
          </div>
          <button type="button" class="modal-close" id="btnCancelSubmitExamX" aria-label="Close">✕</button>
        </div>

        <div class="cbt-summary-table-wrap">
          ${renderCbtSubmitSummaryTableHtml(
            rows.map((row) => {
              const c = getCbtSectionCounts(t, row.sec);
              return {
                label: row.label,
                capText: `Max ${row.cap} / ${c.total}`,
                answered: c.answered + c.answeredMarked,
                unanswered: c.notAnswered,
                marked: c.marked + c.answeredMarked,
                notVisited: c.notVisited,
              };
            }),
            {
              section: ui('Section', 'खंड'),
              answered: ui('Answered', 'उत्तरित'),
              unanswered: ui('Unanswered', 'अनुत्तरित'),
              marked: ui('Marked', 'समीक्षा'),
              notVisited: ui('Not Visited', 'अदेखा'),
            },
          )}
        </div>

        <div class="cbt-submit-actions">
          <button type="button" class="btn btn-ok" id="btnConfirmSubmitExam" style="flex:1;">✓ ${ui('Confirm & Submit Exam', 'पुष्टि करें व सबमिट करें')}</button>
          <button type="button" class="btn" id="btnCancelSubmitExam">${ui('Continue Exam', 'परीक्षा जारी रखें')}</button>
        </div>
        <div class="cbt-submit-secondary">
          <button type="button" class="btn btn-sm" id="btnCbtSaveExit">💾 ${ui('Save Progress & Resume Later', 'प्रगति सहेजें व बाद में जारी रखें')}</button>
        </div>
      </div>
    </div>
  `;
}

function renderPostSubmitAnalyticsHtml(deps: CbtExamDeps, t: ActiveTestSession): string {
  const { containsUrduScript, countAnswerWords, formatDurationShort, formatHalfMark, getEffectiveCbtLang, isQuestionSaved, renderAutoGradeCardHtml, renderCbtBookmarkBtnHtml, resolveQuestionSubTopic, resolveSubjPoints, resolveSubjQuestion, state, ui, useEnglishFor } = deps;
  const r = t.resultSummary!;
  const isUrdu = isUrduSubjectId(t.subjectId);
  const labels = isUrdu ? ['الف', 'ب', 'ج', 'د'] : ['A', 'B', 'C', 'D'];
  const langMode = getEffectiveCbtLang(t.subjectId);
  const useEnCbt = langMode === 'en';
  const showBoth = langMode === 'both';
  const enPrimary = useEnglishFor(t.subjectId);
  const supportsBilingual = !isUrdu && t.subjectId !== 'hindi' && t.subjectId !== 'english';

  const mcqEval = evaluateBsebChoiceRule(t.mcqAnswers, t.rules?.choiceCap?.A ?? t.mcqChoiceCap);
  const shortEval = evaluateBsebChoiceRule(t.shortScores, t.rules?.choiceCap?.B ?? t.shortChoiceCap);
  const longEval = evaluateBsebChoiceRule(t.longScores, t.rules?.choiceCap?.C ?? t.longChoiceCap);
  const posMark = r.marksPerCorrect ?? t.rules?.marksPerCorrect ?? 1;
  const negMark = r.negativeMarkPerWrong ?? t.rules?.negativeMark ?? 0;
  const showAnalytics = r.showAnalytics !== false && t.rules?.showAnalytics !== false;
  const sortedChapters = [...r.chapterBreakdown].sort(
    (a, b) => a.correct / Math.max(1, a.total) - b.correct / Math.max(1, b.total),
  );
  const weakChapters = sortedChapters.filter((cb) => cb.correct / Math.max(1, cb.total) < 0.75);
  const secTime = r.sectionTimeSec || { A: 0, B: 0, C: 0 };
  const totalTimeSec = r.totalTimeSec || secTime.A + secTime.B + secTime.C;
  const accuracy = typeof r.accuracyPct === 'number' ? r.accuracyPct : r.percentage;
  const filter = state.cbtReviewFilter || 'all';

  // Build Question-by-Question Review items
  const reviewCards: string[] = [];

  t.mcqs.forEach((m, idx) => {
    const picked = t.mcqAnswers[idx];
    const answered = picked !== undefined;
    const isCorrect = answered && picked === m.correctIndex;
    const isWrong = answered && picked !== m.correctIndex;
    const isExtraIgnored = mcqEval.ignoredSet.has(idx);

    if (filter === 'wrong' && !isWrong) return;
    if (filter === 'correct' && !isCorrect) return;
    if (filter === 'subjective') return;
    if (filter === 'unattempted' && answered) return;

    const qHi = m.question;
    const qEn = m.questionEn && m.questionEn !== qHi ? m.questionEn : '';
    const qMain = showBoth ? (enPrimary && qEn ? qEn : qHi) : resolveMcqQuestion(m, useEnCbt);
    const qAlt = showBoth ? (enPrimary && qEn ? qHi : qEn) : '';
    const optsHi = m.options || [];
    const optsEn = m.optionsEn && m.optionsEn.length === 4 ? m.optionsEn : null;
    const optsMain = showBoth ? (enPrimary && optsEn ? optsEn : optsHi) : resolveMcqOptions(m, useEnCbt);
    const optsAlt = showBoth ? (enPrimary && optsEn ? optsHi : optsEn) : null;
    const explHi = m.explanation || '';
    const explEn = m.explanationEn && m.explanationEn !== explHi ? m.explanationEn : '';
    const explMain = showBoth ? (enPrimary && explEn ? explEn : explHi) : resolveMcqExplanation(m, useEnCbt);
    const explAlt = showBoth ? (enPrimary && explEn ? explHi : explEn) : '';
    const saved = isQuestionSaved(t.subjectId, 'mcq', m.question);
    const badgeTxt = isCorrect
      ? ui(`✓ Correct (+${posMark})`, `✓ सही (+${posMark})`)
      : isWrong
        ? ui(`✗ Wrong (${negMark > 0 ? `−${negMark}` : '0'})`, `✗ गलत (${negMark > 0 ? `−${negMark}` : '0'})`)
        : ui('○ Unattempted', '○ अनुत्तरित');
    const badgeHtml = renderQuestionStatusBadgeHtml(
      isCorrect ? 'correct' : isWrong ? 'wrong' : 'unattempted',
      {
        label: badgeTxt,
        isExtraIgnored,
        ignoredLabel: ui('Extra · Ignored', 'अतिरिक्त · अमान्य'),
      },
    );

    reviewCards.push(`
      <div class="q-card cbt-review-card ${isUrdu ? 'rtl-urdu' : ''}" ${isUrdu ? 'dir="rtl" lang="ur"' : ''}>
        <div class="q-card-top">
          <div style="flex:1;min-width:0;">
            <div class="cbt-review-badges" style="direction:ltr;">
              <span class="cbt-review-sec-tag">Sec A · Q${idx + 1}</span>
              ${badgeHtml}
            </div>
            <div class="q-head-web" style="font-weight:700;font-size:13.6px;margin-top:4px;">${escMath(qMain)} ${m.year ? `<span class="yr-tag">[${esc(m.year)}]</span>` : ''}</div>
            ${qAlt && qAlt !== qMain ? `<div class="q-bilingual-sub">${escMath(qAlt)}</div>` : ''}
          </div>
          ${renderCbtBookmarkBtnHtml('mcq', idx, saved)}
        </div>
        <div class="opt-grid">
          ${optsMain
            .map((opt, oi) => {
              let cls = 'opt-choice';
              if (oi === m.correctIndex) cls += ' correct';
              else if (picked === oi) cls += ' wrong';
              const altOpt = optsAlt && optsAlt[oi] && optsAlt[oi] !== opt ? optsAlt[oi] : '';
              return `<button type="button" class="${cls}" disabled><strong>(${labels[oi] || oi})</strong><span>${escMath(opt)}${altOpt ? `<span class="opt-bilingual-sub">${escMath(altOpt)}</span>` : ''}</span></button>`;
            })
            .join('')}
        </div>
        <div class="explain-box">
          <strong>${isUrdu ? 'درست جواب:' : ui('Correct Answer:', 'सही उत्तर:')} (${labels[m.correctIndex] || 'A'}) ${escMath(optsMain[m.correctIndex] || '')}</strong>
          ${explMain ? ` — ${escMath(explMain)}` : ''}
          ${explAlt && explAlt !== explMain ? `<div class="q-bilingual-sub" style="margin-top:4px;">${escMath(explAlt)}</div>` : ''}
        </div>
      </div>
    `);
  });

  const pushSubjectiveReviews = (kind: 'short' | 'long') => {
    const list = kind === 'short' ? t.shortQuestions : t.longQuestions;
    const maxMarks = kind === 'short' ? 2 : 5;
    const drafts = kind === 'short' ? t.shortDrafts : t.longDrafts;
    const scores = kind === 'short' ? t.shortScores : t.longScores;
    const evalInfo = kind === 'short' ? shortEval : longEval;
    const secLabel = kind === 'short' ? 'Sec B (2M)' : 'Sec C (5M)';

    list.forEach((q, idx) => {
      const cbId = `${kind}_${idx}`;
      const draft = (drafts[idx] || '').trim();
      const photoThumb = state.webOcrPreviews[cbId];
      const attempted = draft.length > 0 || Boolean(photoThumb);
      const sc = typeof scores[idx] === 'number' ? scores[idx] : 0;
      const pct = Math.round((sc / maxMarks) * 100);
      const isWeak = attempted && pct < 60;
      const isStrong = attempted && pct >= 60;
      const isExtra = evalInfo.ignoredSet.has(idx);

      if (filter === 'wrong' && !isWeak) return;
      if (filter === 'correct' && !isStrong) return;
      if (filter === 'unattempted' && attempted) return;

      const qHi = q.question;
      const qEn = q.questionEn && q.questionEn !== qHi ? q.questionEn : '';
      const qMain = showBoth ? (enPrimary && qEn ? qEn : qHi) : resolveSubjQuestion(q, useEnCbt);
      const qAlt = showBoth ? (enPrimary && qEn ? qHi : qEn) : '';
      const ptsHi = q.answerPoints || [];
      const ptsEn = q.answerPointsEn?.length ? q.answerPointsEn : null;
      const ptsMain = showBoth ? (enPrimary && ptsEn ? ptsEn : ptsHi) : resolveSubjPoints(q, useEnCbt);
      const ptsAlt = showBoth ? (enPrimary && ptsEn ? ptsHi : ptsEn) : null;
      const saved = isQuestionSaved(t.subjectId, kind, q.question);
      const subTopicInfo = resolveQuestionSubTopic(t.subjectId, q.chapterId || 1, `${q.question} ${q.questionEn || ''}`, useEnCbt);
      const badgeTxt = !attempted
        ? ui('○ Unattempted', '○ अनुत्तरित')
        : `${formatHalfMark(sc)} / ${maxMarks} ${ui('Marks', 'अंक')} (${pct}%)`;
      const badgeHtml = renderQuestionStatusBadgeHtml(
        !attempted ? 'unattempted' : isStrong ? 'correct' : 'wrong',
        {
          label: badgeTxt,
          isExtraIgnored: isExtra,
          ignoredLabel: ui('Extra · Ignored', 'अतिरिक्त · अमान्य'),
        },
      );

      reviewCards.push(`
        <div class="q-card cbt-review-card ${isUrdu ? 'rtl-urdu' : ''}" ${isUrdu ? 'dir="rtl" lang="ur"' : ''}>
          <div class="q-card-top">
            <div style="flex:1;min-width:0;">
              <div class="cbt-review-badges" style="direction:ltr;">
                <span class="cbt-review-sec-tag">${secLabel} · Q${idx + 1}</span>
                ${badgeHtml}
              </div>
              <div class="q-head-web" style="font-weight:700;font-size:13.6px;margin-top:4px;">${escMath(qMain)} ${q.year ? `<span class="yr-tag">[${esc(q.year)}]</span>` : ''}</div>
              ${qAlt && qAlt !== qMain ? `<div class="q-bilingual-sub">${escMath(qAlt)}</div>` : ''}
              <div style="font-size:10.8px;color:var(--muted);margin-top:3px;direction:ltr;">🎯 Ch ${q.chapterId || 1} → ${esc(subTopicInfo.subTopicLabel)}</div>
            </div>
            ${renderCbtBookmarkBtnHtml(kind, idx, saved)}
          </div>

          ${
            draft
              ? `<div class="cbt-student-ans-box">
                   <div class="cbt-student-ans-lbl" style="direction:ltr;">${ui('Your Answer', 'आपका उत्तर')} (${countAnswerWords(draft)} ${ui('words', 'शब्द')}):</div>
                   <div class="${isUrdu || containsUrduScript(draft) ? 'rtl-urdu' : ''}" dir="${isUrdu || containsUrduScript(draft) ? 'rtl' : 'ltr'}" style="white-space:pre-wrap;font-size:12.6px;line-height:1.55;">${esc(draft)}</div>
                 </div>`
              : ''
          }

          ${
            photoThumb
              ? `<div class="ocr-photo-preview-row" style="direction:ltr;">
                   <img src="${esc(photoThumb)}" alt="Submitted handwritten answer" class="ocr-photo-thumb" />
                 </div>`
              : ''
          }

          ${attempted ? renderAutoGradeCardHtml(cbId) : ''}

          <div class="rubric-box">
            <div style="font-weight:800;font-size:12px;color:var(--brand-dark);">${isUrdu ? `آفیشل ماڈل جواب (${maxMarks} نمبر):` : ui(`Official ${maxMarks}-Mark NCERT Marking Key:`, `आधिकारिक ${maxMarks}-अंक NCERT मॉडल उत्तर:`)}</div>
            <ul class="rubric-points" style="margin:4px 0 6px;font-size:12.4px;">${ptsMain.map((pt) => `<li>${escMath(pt)}</li>`).join('')}</ul>
            ${ptsAlt && ptsAlt.length && ptsAlt !== ptsMain ? `<ul class="rubric-points" style="margin:4px 0 6px;font-size:12px;color:var(--muted);">${ptsAlt.map((pt) => `<li>${escMath(pt)}</li>`).join('')}</ul>` : ''}
          </div>
        </div>
      `);
    });
  };

  pushSubjectiveReviews('short');
  pushSubjectiveReviews('long');

  return `
    <div class="portal-wrap cbt-analytics-wrap">
      <div class="cbt-analytics-topbar">
        <button type="button" class="btn btn-sm" id="btnCbtBackArchive">← ${t.directFromDashboard ? ui('Dashboard', 'डैशबोर्ड') : ui('Back to Tests', 'टेस्ट हब पर लौटें')}</button>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          ${
            supportsBilingual
              ? `<div class="cbt-lang-toggle" role="group" aria-label="Review Language">
                  <button type="button" class="cbt-lang-btn ${langMode === 'hi' ? 'active' : ''}" data-cbt-lang="hi">HI</button>
                  <button type="button" class="cbt-lang-btn ${langMode === 'en' ? 'active' : ''}" data-cbt-lang="en">EN</button>
                  <button type="button" class="cbt-lang-btn ${langMode === 'both' ? 'active' : ''}" data-cbt-lang="both">HI+EN</button>
                </div>`
              : ''
          }
          <button type="button" class="btn btn-sm" id="btnCbtOpenLeaderboard">🏆 ${ui('Bihar Rank', 'बिहार रैंक')}</button>
          <button type="button" class="btn btn-sm" id="btnCbtOpenTestHistory">📊 ${ui('Test History', 'टेस्ट इतिहास')}</button>
          <button type="button" class="btn btn-sm" id="btnCbtPrintPaper">📄 ${ui('A4 PDF + Key', 'A4 पेपर + कुंजी')}</button>
        </div>
      </div>

      <section class="panel-card cbt-score-hero">
        <div class="cbt-score-hero-head">
          <div>
            <div class="cbt-score-kicker">✓ ${ui('Exam Evaluated & Graded', 'परीक्षा मूल्यांकन पूर्ण')}</div>
            <h2 class="cbt-score-title">${esc(t.title)}</h2>
            <div class="cbt-score-sub">${esc(t.subjectHindi)} · ${ui('Total Time', 'कुल समय')}: <strong>${formatDurationShort(totalTimeSec)}</strong></div>
            <div class="integrity-shield-row">
              ${
                (r.focusSwitches || 0) === 0 && !r.autoSubmittedByProctor
                  ? `<span class="integrity-badge verified">🔒 ${
                      r.wasOffline
                        ? ui('100% Verified Offline · 0 Focus Switches', '100% ऑफ़लाइन सत्यापित · 0 फ़ोकस स्विच')
                        : ui('Exam Integrity Verified · 0 Focus Switches', 'परीक्षा निष्ठा सत्यापित · 0 फ़ोकस स्विच')
                    }</span>`
                  : r.autoSubmittedByProctor
                    ? `<span class="integrity-badge danger">🚨 ${ui(`Auto-Submitted by Proctor · ${r.focusSwitches || 3}/3 Focus Switches`, `प्रॉक्टर द्वारा स्वतः सबमिट · ${r.focusSwitches || 3}/3 फ़ोकस स्विच`)}</span>`
                    : `<span class="integrity-badge warn">⚠️ ${ui(`${r.focusSwitches} Focus Switch${(r.focusSwitches || 0) > 1 ? 'es' : ''} Detected`, `${r.focusSwitches} बार स्क्रीन छोड़ी गई`)}</span>`
              }
            </div>
          </div>
          <div class="cbt-score-badge">
            <div class="cbt-score-big">${formatHalfMark(r.totalEarned)}<span>/${r.totalMax}</span></div>
            <div class="cbt-score-pct">${r.percentage}%</div>
          </div>
        </div>

        ${renderExamKpiGridHtml(
          [
            { label: ui('Overall Score', 'कुल स्कोर'), value: `${r.percentage}%` },
            { label: ui('Accuracy', 'सटीकता'), value: `${accuracy}%` },
            { label: ui('Time Taken', 'कुल समय'), value: formatDurationShort(totalTimeSec) },
            { label: ui('Weak Added', 'कमज़ोर प्रश्न'), value: String(r.mistakesAddedCount || 0) },
          ],
          'cbt-main',
        )}

        <div class="cbt-sec-breakdown-grid">
          ${
            t.mcqs.length > 0
              ? `<div class="cbt-sec-stat-card">
                   <div class="cbt-sec-stat-head">
                     <strong>${ui('Section A · Objective MCQ', 'खंड A · वस्तुनिष्ठ MCQ')}</strong>
                     <span class="cbt-sec-stat-score">${r.mcqEarned}/${r.mcqMax}</span>
                   </div>
                   <div class="cbt-sec-stat-meta">
                     <span>⏱ ${formatDurationShort(secTime.A)}</span>
                     <span>✓ ${r.mcqCorrectCount ?? r.mcqEarned}</span>
                     <span>✗ ${r.mcqWrongCount ?? 0}</span>
                     ${(r.negativePenalty || 0) > 0 ? `<span class="neg-penalty">−${r.negativePenalty} ${ui('neg', 'नकारात्मक')}</span>` : ''}
                     <span>○ ${r.mcqUnattemptedCount ?? Math.max(0, t.mcqs.length - (r.mcqAttempted || 0))}</span>
                   </div>
                 </div>`
              : ''
          }
          ${
            t.shortQuestions.length > 0
              ? `<div class="cbt-sec-stat-card">
                   <div class="cbt-sec-stat-head">
                     <strong>${ui('Section B · 2M Short', 'खंड B · 2M लघु')}</strong>
                     <span class="cbt-sec-stat-score">${formatHalfMark(r.shortEarned)}/${r.shortMax}</span>
                   </div>
                   <div class="cbt-sec-stat-meta">
                     <span>⏱ ${formatDurationShort(secTime.B)}</span>
                     <span>✍ ${ui('Attempted', 'हल')}: ${r.shortAttemptedCount ?? Object.keys(t.shortScores).length}/${t.shortChoiceCap}</span>
                   </div>
                 </div>`
              : ''
          }
          ${
            t.longQuestions.length > 0
              ? `<div class="cbt-sec-stat-card">
                   <div class="cbt-sec-stat-head">
                     <strong>${ui('Section C · 5M Long', 'खंड C · 5M दीर्घ')}</strong>
                     <span class="cbt-sec-stat-score">${formatHalfMark(r.longEarned)}/${r.longMax}</span>
                   </div>
                   <div class="cbt-sec-stat-meta">
                     <span>⏱ ${formatDurationShort(secTime.C)}</span>
                     <span>✍ ${ui('Attempted', 'हल')}: ${r.longAttemptedCount ?? Object.keys(t.longScores).length}/${t.longChoiceCap}</span>
                   </div>
                 </div>`
              : ''
          }
        </div>
      </section>

      ${
        showAnalytics && ((r.weakSubTopics && r.weakSubTopics.length > 0) || sortedChapters.length > 0)
          ? `<section class="panel-card">
               ${
                 r.weakSubTopics && r.weakSubTopics.length > 0
                   ? `<div class="cbt-weak-banner">
                        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
                          <strong style="font-size:13px;color:var(--danger);">🎯 ${ui('Auto-Added to Weak Topics & Mistake Book', 'कमज़ोर टॉपिक व मिस्टेक बुक में स्वतः जोड़ा गया')} (${r.weakSubTopics.length})</strong>
                          <div style="display:flex;gap:6px;flex-wrap:wrap;">
                            <button type="button" class="btn btn-sm" id="btnResultOpenWeakTopics" data-sub="${esc(t.subjectId)}">🎯 ${ui('Weak Topics', 'कमज़ोर टॉपिक')}</button>
                            <button type="button" class="btn btn-sm" id="btnResultOpenMistakeBook" data-sub="${esc(t.subjectId)}">📕 ${ui('Mistake Book', 'मिस्टेक बुक')}</button>
                          </div>
                        </div>
                        <div style="display:flex;flex-wrap:wrap;gap:6px;">
                          ${r.weakSubTopics
                            .slice(0, 10)
                            .map(
                              (wt) =>
                                `<span class="scope-chip-pill"><strong>${wt.source === 'mcq' ? 'MCQ' : wt.source === 'short' ? '2M' : '5M'}</strong> · Ch ${wt.chapterId}: ${esc(wt.subTopicLabel)} <span style="color:var(--danger);">(${esc(wt.scoreText)})</span></span>`,
                            )
                            .join('')}
                        </div>
                      </div>`
                   : ''
               }

               ${
                 sortedChapters.length > 0
                   ? `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-top:8px;">
                        <strong style="font-size:13px;color:var(--ink);">${ui('Chapter-Wise Performance', 'अध्याय-वार प्रदर्शन')} (${weakChapters.length} ${ui('Weak', 'कमज़ोर')})</strong>
                        ${
                          weakChapters.length > 0
                            ? `<button type="button" class="btn btn-primary btn-sm" id="btnRetryWeakTopics">🎯 ${ui('Retry Weak Chapters', 'कमज़ोर अध्याय पुनः अभ्यास')}</button>`
                            : ''
                        }
                      </div>
                      <div class="diag-list">
                        ${sortedChapters
                          .map((cb) => {
                            const pct = Math.round((cb.correct / Math.max(1, cb.total)) * 100);
                            const missed = Math.max(0, cb.total - cb.correct);
                            const tier = pct < 50 ? 'critical' : pct < 75 ? 'needs-practice' : 'strong';
                            const tierLabel =
                              tier === 'critical'
                                ? ui('Weak', 'कमज़ोर')
                                : tier === 'needs-practice'
                                  ? ui('Practice', 'अभ्यास')
                                  : ui('Strong', 'मज़बूत');
                            return `
                              <div class="diag-row">
                                <div class="diag-row-head">
                                  <span style="font-size:12.6px;font-weight:800;color:var(--ink);">${isUrdu ? `سبق ${cb.chapterId}` : `Ch ${cb.chapterId}`}: ${esc(cb.chapterTitle)}</span>
                                  <span class="diag-status ${tier}">${tierLabel} · ${pct}% (${cb.correct}/${cb.total}${missed ? ` · ${missed} ${ui('missed', 'गलत')}` : ''})</span>
                                </div>
                                <div class="bar-track" style="margin:2px 0;"><div class="bar-fill ${tier === 'critical' ? 'low' : tier === 'needs-practice' ? 'mid' : 'high'}" style="width:${pct}%;"></div></div>
                                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                                  <button type="button" class="btn btn-sm" data-open-notes-sub="${esc(cb.subjectId)}" data-open-notes-ch="${cb.chapterId}">📖 ${ui('Revise Notes', 'नोट्स पढ़ें')}</button>
                                  <button type="button" class="btn btn-sm" data-open-rev-sub="${esc(cb.subjectId)}" data-open-rev-ch="${cb.chapterId}">⚡ ${ui('Quick Revision', 'क्विक रिवीज़न')}</button>
                                </div>
                              </div>
                            `;
                          })
                          .join('')}
                      </div>`
                   : ''
               }
             </section>`
          : ''
      }

      <section class="cbt-review-section">
        <div class="cbt-review-head">
          <h3 style="margin:0;font-size:14.5px;font-weight:900;">📖 ${ui('Question-by-Question Solutions & AI Subjective Review', 'प्रश्न-वार समाधान व AI उत्तर मूल्यांकन')}</h3>
          <div class="cbt-review-filters" role="tablist">
            <button type="button" class="d3-filter-chip ${filter === 'all' ? 'active' : ''}" data-cbt-review-filter="all">${ui('All', 'सभी')}</button>
            <button type="button" class="d3-filter-chip ${filter === 'wrong' ? 'active' : ''}" data-cbt-review-filter="wrong">${ui('Wrong / Weak', 'गलत / कमज़ोर')}</button>
            <button type="button" class="d3-filter-chip ${filter === 'correct' ? 'active' : ''}" data-cbt-review-filter="correct">${ui('Correct', 'सही')}</button>
            <button type="button" class="d3-filter-chip ${filter === 'subjective' ? 'active' : ''}" data-cbt-review-filter="subjective">${ui('Subjective AI', 'सब्जेक्टिव AI')}</button>
            <button type="button" class="d3-filter-chip ${filter === 'unattempted' ? 'active' : ''}" data-cbt-review-filter="unattempted">${ui('Unattempted', 'अनुत्तरित')}</button>
          </div>
        </div>
        ${
          reviewCards.length > 0
            ? reviewCards.join('')
            : `<div class="panel-card" style="text-align:center;color:var(--muted);padding:20px;">${ui('No questions match this filter.', 'इस फ़िल्टर में कोई प्रश्न नहीं है।')}</div>`
        }
      </section>
    </div>
  `;
}
