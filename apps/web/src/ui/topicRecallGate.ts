// Topic Active-Recall Gate modal extracted from src/main.ts.
// Loaded lazily when state.topicRecallGate is open.
import {
  buildAdvancedMcqHtml,
  resolveMcqExplanation,
  resolveMcqOptions,
  resolveMcqQuestion,
} from '@shared/utils/bsebBlueprint';
import { esc, escMath } from '@shared/utils/mathSanitizer';
import { isUrduSubjectId } from '@shared/utils/subjectScopeShared';
import type { AppState, TopicRecallGateShellFns } from '../main';

export type TopicRecallGateState = Pick<AppState, 'subjectsIndex' | 'topicRecallGate'>;

export interface TopicRecallGateDeps extends TopicRecallGateShellFns {
  state: TopicRecallGateState;
}

export function renderTopicRecallGateModalHtml(deps: TopicRecallGateDeps): string {
  const { formatSubjectDisplayName, state, ui, useEnglishFor } = deps;
  const gate = state.topicRecallGate;
  if (!gate) return '';
  const isUrdu = isUrduSubjectId(gate.subjectId);
  const useEn = useEnglishFor(gate.subjectId);
  const subSummary = state.subjectsIndex.find((s) => s.id === gate.subjectId);
  const subLabel = subSummary ? formatSubjectDisplayName(subSummary) : gate.subjectId;
  const cur = gate.questions[gate.currentIndex];
  if (!cur) return '';

  const totalSec = cur.timeLimitSec;
  const pct = Math.max(0, Math.min(100, Math.round((gate.remainingSec / totalSec) * 100)));
  const urgency = pct <= 20 ? 'danger' : pct <= 40 ? 'warn' : 'ok';
  const circ = 2 * Math.PI * 22;
  const dashOffset = circ * (1 - gate.remainingSec / totalSec);

  const qText = resolveMcqQuestion(cur.mcq, useEn);
  const opts = resolveMcqOptions(cur.mcq, useEn);
  const expl = resolveMcqExplanation(cur.mcq, useEn);
  const labels = isUrdu ? ['الف', 'ب', 'ج', 'د'] : ['A', 'B', 'C', 'D'];
  const answered = gate.selectedOpt !== null || gate.timedOut;
  const isCorrect = gate.selectedOpt === cur.mcq.correctIndex && !gate.timedOut;
  const isLastQ = gate.currentIndex >= gate.questions.length - 1;

  return `
    <div class="recall-gate-backdrop no-print" id="topicRecallBackdrop" role="dialog" aria-modal="true" aria-label="${ui('Active Recall Check', 'एक्टिव-रिकॉल जाँच')}">
      <div class="recall-gate-modal ${isUrdu ? 'rtl-urdu' : ''}" ${isUrdu ? 'dir="rtl" lang="ur"' : ''}>
        <div class="recall-gate-head">
          <div class="recall-gate-head-info">
            <div class="recall-gate-kicker">⚡ ${ui('Quick Active-Recall Check', 'त्वरित एक्टिव-रिकॉल जाँच')} · ${gate.currentIndex + 1}/${gate.questions.length}</div>
            <div class="recall-gate-topic">${escMath(gate.topicTitle)}</div>
            <div class="recall-gate-meta">
              <span class="recall-level-pill ${cur.level}">${esc(subLabel)} · ${esc(cur.levelLabel)} · ${totalSec}s</span>
            </div>
          </div>
          <div class="recall-ring-wrap" aria-label="${gate.remainingSec} seconds remaining">
            <svg viewBox="0 0 52 52" class="recall-ring-svg">
              <circle cx="26" cy="26" r="22" class="recall-ring-bg"></circle>
              <circle cx="26" cy="26" r="22" class="recall-ring-fg" id="recallTimerRingFg" data-urgency="${urgency}" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${dashOffset.toFixed(1)}"></circle>
            </svg>
            <span class="recall-ring-sec" id="recallTimerSec">${gate.remainingSec}s</span>
          </div>
        </div>

        <div class="recall-bar-track">
          <div class="recall-bar-fill" id="recallTimerBarFill" data-urgency="${urgency}" style="width:${pct}%;"></div>
        </div>

        ${buildAdvancedMcqHtml(cur.mcq, useEn, isUrdu)}
        <div class="recall-q-text">${escMath(qText)}</div>

        <div class="recall-opts-list">
          ${opts
            .map((opt, oi) => {
              let cls = 'recall-opt-btn';
              if (answered) {
                if (oi === cur.mcq.correctIndex) cls += ' correct';
                else if (oi === gate.selectedOpt) cls += ' wrong';
              }
              return `
                <button type="button" class="${cls}" data-recall-opt="${oi}" ${answered ? 'disabled' : ''}>
                  <span class="recall-opt-tag">${labels[oi] || oi}</span>
                  <span class="recall-opt-txt">${escMath(opt)}</span>
                </button>
              `;
            })
            .join('')}
        </div>

        ${
          answered
            ? `<div class="recall-feedback ${isCorrect ? 'ok' : 'bad'}">
                <div class="recall-feedback-title">
                  ${
                    gate.timedOut
                      ? `⏱ ${ui("Time's up! Logged to Weak Topics & Mistake Book.", 'समय समाप्त! कमजोर टॉपिक और मिस्टेक बुक में दर्ज किया गया।')}`
                      : isCorrect
                        ? `✅ ${ui('Correct! Concept locked in.', 'सही उत्तर! कॉन्सेप्ट पक्का हो गया।')}`
                        : `✕ ${ui('Needs revision — Logged to Weak Topics & Mistake Book.', 'रिवीज़न आवश्यक — कमजोर टॉपिक और मिस्टेक बुक में दर्ज किया गया।')}`
                  }
                </div>
                ${expl ? `<div class="recall-feedback-expl">${escMath(expl)}</div>` : ''}
              </div>`
            : ''
        }

        <div class="recall-gate-foot">
          <button type="button" class="recall-skip-link" id="btnRecallSkipToTopic">
            ${gate.isFinalTopic ? ui('Skip & Finish →', 'छोड़ें और समाप्त करें →') : ui('Skip to Topic →', 'सीधे अगले टॉपिक पर जाएँ →')}
          </button>
          ${
            answered
              ? `<button type="button" class="btn btn-primary recall-next-btn" id="btnRecallNextStep">
                  ${
                    isLastQ
                      ? gate.isFinalTopic
                        ? ui('✓ Finish Chapter', '✓ अध्याय पूर्ण करें')
                        : `${ui('Unlock Next Topic', 'अगला टॉपिक खोलें')} →`
                      : `${ui('Next Question', 'अगला प्रश्न')} →`
                  }
                </button>`
              : `<button type="button" class="btn btn-sm" id="btnRecallCloseOnly">${ui('Back to Reading', 'पढ़ने लौटें')}</button>`
          }
        </div>
      </div>
    </div>
  `;
}
