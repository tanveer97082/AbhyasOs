// Topic-recall gate extracted from src/main.ts (main.ts module split 2.1,
// docs/MAIN-TS-MODULE-SPLIT-PLAN.md). Function bodies are moved verbatim; every
// shell dependency arrives through NotesTopicRecallDeps. The timer handle stays
// in AppState (state.topicRecallTimerHandle) and this module is its only owner:
// start and stop live together here.
import type { ChapterModel, McqItem, SubjectFull } from '@shared/types/appTypes';
import { esc, escMath } from '@shared/utils/mathSanitizer';
import { isUrduSubjectId } from '@shared/utils/subjectScopeShared';
import {
  buildAdvancedMcqHtml,
  resolveMcqExplanation,
  resolveMcqOptions,
  resolveMcqQuestion,
} from '@shared/utils/bsebBlueprint';
import type { ChapterTopicSection } from './notesRenderer';
import type { AppState, NotesTopicRecallShellFns } from '../main';

export type NotesTopicRecallState = Pick<
  AppState,
  | 'analytics'
  | 'notesActiveTopicIdx'
  | 'notesPassedTopicKeys'
  | 'subjectsIndex'
  | 'topicRecallGate'
  | 'topicRecallTimerHandle'
>;

export interface NotesTopicRecallDeps extends NotesTopicRecallShellFns {
  state: NotesTopicRecallState;
}

function getAdaptiveRecallSeconds(subjectId: string, level: 'easy' | 'moderate' | 'hard'): number {
  if (subjectId === 'physics' || subjectId === 'mathematics') {
    return level === 'easy' ? 20 : level === 'moderate' ? 30 : 45;
  }
  if (subjectId === 'chemistry') {
    return level === 'easy' ? 15 : level === 'moderate' ? 25 : 35;
  }
  return level === 'easy' ? 12 : level === 'moderate' ? 18 : 25;
}

function getRecallLevelDisplay(subjectId: string, level: 'easy' | 'moderate' | 'hard', useEn: boolean): string {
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

type RecallTier = 'foundation' | 'board' | 'neet' | 'jee' | 'olympiad';

// Explicit item tier wins over every heuristic. foundation->easy, board->moderate,
// neet/jee/olympiad->hard. Returns undefined when the item carries no tier.
function tierToRecallLevel(tier: RecallTier | undefined): 'easy' | 'moderate' | 'hard' | undefined {
  if (!tier) return undefined;
  if (tier === 'foundation') return 'easy';
  if (tier === 'board') return 'moderate';
  return 'hard';
}

// Text-based level signal used both by the tier-aware classifier and by the
// exact-topic picker (to distribute one question per tier when m.tier is absent).
function mcqLevelByText(mcq: McqItem): 'easy' | 'moderate' | 'hard' | undefined {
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
  return undefined;
}

function classifyQuestionRecallLevel(
  mcq: McqItem,
  subjectId: string,
  slotIdx: number,
): 'easy' | 'moderate' | 'hard' {
  // 1. Explicit tier on the question (tagged banks / R2 content).
  const tierLevel = tierToRecallLevel(mcq.tier);
  if (tierLevel) return tierLevel;
  // 2. Keyword hint from question text.
  const textLevel = mcqLevelByText(mcq);
  if (textLevel) return textLevel;
  // 3. Last resort: rotational slot guess (untagged legacy questions only).
  if (subjectId === 'physics' || subjectId === 'mathematics' || subjectId === 'chemistry') {
    return slotIdx === 0 ? 'easy' : slotIdx === 1 ? 'moderate' : 'hard';
  }
  return slotIdx === 0 ? 'easy' : slotIdx === 1 ? 'moderate' : 'hard';
}

function buildTopicRecallQuestions(
  sub: SubjectFull,
  ch: ChapterModel,
  topic: ChapterTopicSection,
  useEn: boolean,
): Array<{
  mcq: McqItem;
  level: 'easy' | 'moderate' | 'hard';
  levelLabel: string;
  timeLimitSec: number;
}> {
  const pool: McqItem[] = [...(ch.mcqs || []), ...(ch.expected2027?.mcqs || [])];
  const qKey = (m: McqItem) => (m.question || m.questionEn || '').slice(0, 60);

  // 1. Exact topic filter first. Tagged questions must never leak across topics:
  //    only questions whose topicId (and subTopicId, when the topic pins one)
  //    match the open topic are eligible.
  const exactMatches: McqItem[] = topic.id
    ? pool.filter((m) => m.topicId === topic.id && (!topic.subTopicId || m.subTopicId === topic.subTopicId))
    : [];

  let chosen: McqItem[] = [];
  const seenQ = new Set<string>();

  if (exactMatches.length > 0) {
    // Pick one question per tier (foundation -> board -> neet/jee), prioritizing
    // the explicit m.tier and falling back to text-based level classification.
    const tierOrder: RecallTier[] = ['foundation', 'board', 'neet', 'jee', 'olympiad'];
    for (const tier of tierOrder) {
      if (chosen.length >= 3) break;
      const target = tierToRecallLevel(tier)!;
      let pick: McqItem | undefined;
      for (const m of exactMatches) {
        if (seenQ.has(qKey(m))) continue;
        if (m.tier === tier) { pick = m; break; }
      }
      if (!pick) {
        for (const m of exactMatches) {
          if (seenQ.has(qKey(m))) continue;
          if (mcqLevelByText(m) === target) { pick = m; break; }
        }
      }
      if (pick) {
        seenQ.add(qKey(pick));
        chosen.push(pick);
      }
    }
    // Fill remaining slots (up to 3) with any untaken exact-match question so a
    // topic never returns fewer questions than it has, even if some tiers are absent.
    for (const m of exactMatches) {
      if (chosen.length >= 3) break;
      if (seenQ.has(qKey(m))) continue;
      seenQ.add(qKey(m));
      chosen.push(m);
    }
  } else {
    // Fallback (topicId missing — untagged legacy chapters): keyword overlap +
    // slight rotational offset so consecutive topics pull distinct questions.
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
      const rotBonus = ((i + topic.index * 3) % Math.max(1, pool.length)) === 0 ? 1 : 0;
      return { m, score: score + rotBonus, idx: i };
    });

    scored.sort((a, b) => b.score - a.score || a.idx - b.idx);

    for (const item of scored) {
      const key = qKey(item.m);
      if (seenQ.has(key)) continue;
      seenQ.add(key);
      chosen.push(item.m);
      if (chosen.length >= 3) break;
    }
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

export function stopTopicRecallTimer(deps: NotesTopicRecallDeps): void {
  const { state } = deps;
  if (state.topicRecallTimerHandle !== null) {
    window.clearInterval(state.topicRecallTimerHandle);
    state.topicRecallTimerHandle = null;
  }
}

export function logTopicRecallOutcome(
  deps: NotesTopicRecallDeps,
  subjectId: string,
  chapterId: number,
  topicTitle: string,
  mcq: McqItem,
  isCorrect: boolean,
): void {
  const { persistAnalytics, recordQuickRevMistake, state } = deps;
  const subSummary = state.subjectsIndex.find((s) => s.id === subjectId);
  const chSummary = subSummary?.chapterSummaries.find((c) => c.id === chapterId);
  const key = `${subjectId}_${chapterId}`;
  const existing = state.analytics.chapterStats[key] || {
    subjectId,
    subjectHindi: subSummary?.nameHindi || subjectId,
    chapterId,
    chapterTitle: chSummary?.titleHindi || `Ch ${chapterId}`,
    correct: 0,
    total: 0,
  };
  existing.total += 1;
  if (isCorrect) existing.correct += 1;
  state.analytics.chapterStats[key] = existing;
  persistAnalytics();

  if (!isCorrect) {
    recordQuickRevMistake(subjectId, chapterId, mcq, {
      subTopicLabel: topicTitle,
    });
  }
}

export function startTopicRecallCountdown(deps: NotesTopicRecallDeps): void {
  const { renderApp, state } = deps;
  stopTopicRecallTimer(deps);
  state.topicRecallTimerHandle = window.setInterval(() => {
    const gate = state.topicRecallGate;
    if (!gate || gate.finished || gate.selectedOpt !== null || gate.timedOut) {
      stopTopicRecallTimer(deps);
      return;
    }
    gate.remainingSec = Math.max(0, gate.remainingSec - 1);
    const curQ = gate.questions[gate.currentIndex];
    const totalSec = curQ?.timeLimitSec || 20;
    const pct = Math.max(0, Math.min(100, Math.round((gate.remainingSec / totalSec) * 100)));

    // Update circular ring & urgency bar smoothly in DOM without full re-render
    const secEl = document.getElementById('recallTimerSec');
    const ringEl = document.getElementById('recallTimerRingFg') as SVGCircleElement | null;
    const barEl = document.getElementById('recallTimerBarFill');
    const urgency = pct <= 20 ? 'danger' : pct <= 40 ? 'warn' : 'ok';
    if (secEl) secEl.textContent = `${gate.remainingSec}s`;
    if (ringEl) {
      const circ = 2 * Math.PI * 22;
      ringEl.style.strokeDashoffset = String(circ * (1 - gate.remainingSec / totalSec));
      ringEl.setAttribute('data-urgency', urgency);
    }
    if (barEl) {
      barEl.style.width = `${pct}%`;
      barEl.setAttribute('data-urgency', urgency);
    }

    if (gate.remainingSec <= 0) {
      stopTopicRecallTimer(deps);
      gate.timedOut = true;
      gate.missedCount += 1;
      if (curQ) {
        logTopicRecallOutcome(deps, gate.subjectId, gate.chapterId, gate.topicTitle, curQ.mcq, false);
      }
      renderApp();
    }
  }, 1000);
}

export function openTopicRecallGate(
  deps: NotesTopicRecallDeps,
  sub: SubjectFull,
  ch: ChapterModel,
  topic: ChapterTopicSection,
  totalTopics: number,
): void {
  const { renderApp, setChapterCompleted, state, useEnglishFor } = deps;
  const useEn = useEnglishFor(sub.id);
  const questions = buildTopicRecallQuestions(sub, ch, topic, useEn);
  const isFinalTopic = topic.index >= totalTopics - 1;
  if (questions.length === 0) {
    // No recall items available -> advance smoothly
    state.notesPassedTopicKeys.add(`${sub.id}:${ch.id}:${topic.index}`);
    if (!isFinalTopic) {
      state.notesActiveTopicIdx = Math.min(totalTopics - 1, topic.index + 1);
    } else {
      setChapterCompleted(sub.id, ch.id, true);
    }
    renderApp();
    document.getElementById('mainViewport')?.scrollTo(0, 0);
    return;
  }

  state.topicRecallGate = {
    subjectId: sub.id,
    chapterId: ch.id,
    topicIdx: topic.index,
    totalTopics,
    topicTitle: topic.title,
    isFinalTopic,
    questions,
    currentIndex: 0,
    remainingSec: questions[0].timeLimitSec,
    selectedOpt: null,
    timedOut: false,
    correctCount: 0,
    missedCount: 0,
    finished: false,
  };
  renderApp();
  startTopicRecallCountdown(deps);
}

export function completeTopicRecallAndAdvance(deps: NotesTopicRecallDeps): void {
  const { renderApp, setChapterCompleted, state } = deps;
  const gate = state.topicRecallGate;
  stopTopicRecallTimer(deps);
  if (!gate) return;
  state.notesPassedTopicKeys.add(`${gate.subjectId}:${gate.chapterId}:${gate.topicIdx}`);
  if (gate.isFinalTopic) {
    setChapterCompleted(gate.subjectId, gate.chapterId, true);
  } else {
    state.notesActiveTopicIdx = Math.min(gate.totalTopics - 1, gate.topicIdx + 1);
  }
  state.topicRecallGate = null;
  renderApp();
  document.getElementById('mainViewport')?.scrollTo(0, 0);
}

export function renderTopicRecallGateModalHtml(deps: NotesTopicRecallDeps): string {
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
