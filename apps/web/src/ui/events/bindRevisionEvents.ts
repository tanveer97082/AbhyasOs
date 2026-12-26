import type { AppState } from '../../main';
import type { NativeAndroidBridge } from '../../services/nativeBridge';
import type {
  ActiveTestSession,
  ChapterModel,
  ChapterQuizSession,
  DifficultyMode,
  MatchRoundState,
  McqItem,
  PracticeMode,
  QrMode,
  StoredSettings,
  SubTopicRouteMeta,
  SubjectFull,
  SubjectSummary,
} from '@shared/types/appTypes';
import type { QrFillBlankItem, QrFlashcard, QrTrueFalseItem } from '../revisionBuilders';
import * as examLockShieldMod from '../examLockShield';
import {
  buildInteractiveDiagramSvg,
  buildLastHourA4PrintHtml,
  buildLastHourSubjectDigest,
  getDiagramPartNote,
  scheduleSpacedCard,
  type DiagramLabMode,
} from '@shared/data/examMasteryTools';
import { getBoardBlueprint, hashStr, resolveMcqQuestion } from '@shared/utils/bsebBlueprint';
import { attachSwipeableFlashcardShared, bindImeSafeSearchInput } from '@shared/utils/revisionUiShared';
import { isUrduSubjectId } from '@shared/utils/subjectScopeShared';
import { saveQuickRevState, stopQrSprintTimer } from '../revisionPage';

export interface QrAutoPlayItem {
  tag: string;
  lead: string;
  detail: string;
}

let qrDelegatedClickBound = false;
let qrDiagWrongResetTimer: number | null = null;
let qrMatchWrongResetTimer: number | null = null;

export function clearRevisionResetTimers(): void {
  if (qrDiagWrongResetTimer !== null) {
    window.clearTimeout(qrDiagWrongResetTimer);
    qrDiagWrongResetTimer = null;
  }
  if (qrMatchWrongResetTimer !== null) {
    window.clearTimeout(qrMatchWrongResetTimer);
    qrMatchWrongResetTimer = null;
  }
}

export interface RevisionEventsDeps {
  state: AppState;
  ui: (_en: string, _hi: string) => string;
  renderApp: () => void;
  openQrHierarchySheet: () => void;
  ensureSubjectLoaded: (_subjectId: string) => Promise<SubjectFull>;
  warmRevisionAssets: (_subjectId: string) => void;
  useEnglishFor: (_subjectId: string) => boolean;
  triggerCompletionPop: (_label: string) => void;
  recordTopicAttempt: (
    _subjectId: string,
    _chapterId: number,
    _topic: string,
    _isCorrect: boolean,
    _meta?: SubTopicRouteMeta & { lastSource?: 'mcq' | 'short' | 'long' | 'rev' },
  ) => void;
  buildWebMultiChapterFlashcards: (_subjectId: string, _chapters: ChapterModel[], _selectedTopic: string) => QrFlashcard[];
  getQrActiveChapters: (_fullSub?: SubjectFull) => ChapterModel[];
  buildWebOneLiners: (_subjectId: string, _chapters: ChapterModel[]) => QrAutoPlayItem[];
  getDiagramEntriesForCurrentScope: (_useEn: boolean) => Array<{ id: string; chapterId: number; svgRaw: string }>;
  ensureWebMatchRound: (_subjectId: string, _chapters: ChapterModel[], _forceNew?: boolean) => MatchRoundState | null;
  buildWebTrueFalseItems: (_subjectId: string, _chapters: ChapterModel[], _selectedTopic: string) => QrTrueFalseItem[];
  buildWebFillBlankItems: (_subjectId: string, _chapters: ChapterModel[], _selectedTopic: string) => QrFillBlankItem[];
  evaluateChapterQuizPick: (_session: ChapterQuizSession, _idx: number, _optIdx: number) => void;
  finalizeChapterQuizSession: (_session: ChapterQuizSession) => void;
  buildChapter10QuestionQuiz: (_subjectId: string, _chapter: ChapterModel) => ChapterQuizSession;
  openChapterQuiz: (_subjectId: string, _chapterId: number, _asModal: boolean) => Promise<void>;
  stopSpeechReadAloud: (_skipRender?: boolean) => void;
  speakTextOffline: (_text: string, _lang: string, _source: AppState['ttsActiveSource']) => void;
  setTtsSpeechRate: (_rate: number) => void;
  exitExamLockShield: () => void;
  startWebRapidFireSprint: (_subjectId: string, _chapterIds: number[]) => Promise<void>;
  finishWebRapidFireSprint: () => void;
  inferTopicForText: (_ch: ChapterModel, _text: string, _useEn: boolean, _fallbackIdx?: number) => string;
  recordQuickRevMistake: (_subjectId: string, _chapterId: number, _m: McqItem) => void;
  clearQuickRevMistake: (_id: string) => void;
  recordSeenItem: (_scope: string, _id: string) => void;
  resetSeenHistoryForScope: (_scopePrefix: string) => void;
  buildDueTodayQueue: () => unknown[];
  stopQrAutoPlay: () => void;
  startQrAutoPlay: (_stream: QrAutoPlayItem[]) => void;
  speakAutoPlayItem: (_item: QrAutoPlayItem | undefined) => void;
  renderWebQrFlashcardDeckHtml: (
    _cards: QrFlashcard[],
    _knownCount: number,
    _dueCount: number,
    _isUrdu: boolean,
  ) => string;
  formatSubjectDisplayName: (_sub: SubjectSummary) => string;
  getNativeBridge: () => NativeAndroidBridge | undefined;
  triggerNativeOrBrowserPrint: (_jobName?: string) => void;
  startCustomTest: (
    _subjectId: string,
    _chapterIds: number[],
    _mcqCount: number,
    _shortCount: number,
    _longCount: number,
    _durationMinutes: number,
    _officialPattern: boolean,
    _customTitle?: string,
    _difficulty?: DifficultyMode,
    _practiceMode?: PracticeMode,
    _topicIds?: string[],
    _subTopicIds?: string[],
  ) => Promise<void>;
  buildQuestionPoolSession: (
    _subjectId: string,
    _chapterIds: number[],
    _mcqLimit: number,
    _shortLimit: number,
    _longLimit: number,
    _durationMin: number,
    _officialPattern: boolean,
    _difficultyFilter?: DifficultyMode,
    _practiceMode?: PracticeMode,
    _customTitle?: string,
    _seedVal?: number,
    _selectedTopicIds?: string[],
    _selectedSubTopicIds?: string[],
  ) => Promise<ActiveTestSession>;
  printTestSessionAsA4Paper: (_session: ActiveTestSession) => void;
  ensureModelPapersLoaded: () => Promise<unknown>;
  startModelPaper: (_paperId: string) => Promise<void>;
  startCbtTimer: () => void;
  persistAnalytics: () => void;
  getDailyProgressToday: () => { chaptersDone: string[]; cardsReviewed: number; testsDone: number };
  recordTodayStudyActivity: () => void;
  saveCustomSnapFlashcards: (_cards: AppState['customFlashcards']) => void;
  saveSettings: (_s: StoredSettings) => void;
}

export function bindRevisionEvents(deps: RevisionEventsDeps): void {
  const {
    state,
    ui,
    renderApp,
    openQrHierarchySheet,
    ensureSubjectLoaded,
    warmRevisionAssets,
    useEnglishFor,
    triggerCompletionPop,
    recordTopicAttempt,
    buildWebMultiChapterFlashcards,
    getQrActiveChapters,
    buildWebOneLiners,
    getDiagramEntriesForCurrentScope,
    ensureWebMatchRound,
    buildWebTrueFalseItems,
    buildWebFillBlankItems,
    evaluateChapterQuizPick,
    finalizeChapterQuizSession,
    buildChapter10QuestionQuiz,
    openChapterQuiz,
    stopSpeechReadAloud,
    speakTextOffline,
    setTtsSpeechRate,
    exitExamLockShield,
    startWebRapidFireSprint,
    finishWebRapidFireSprint,
    inferTopicForText,
    recordQuickRevMistake,
    clearQuickRevMistake,
    recordSeenItem,
    resetSeenHistoryForScope,
    buildDueTodayQueue,
    stopQrAutoPlay,
    startQrAutoPlay,
    speakAutoPlayItem,
    renderWebQrFlashcardDeckHtml,
    formatSubjectDisplayName,
    getNativeBridge,
    triggerNativeOrBrowserPrint,
    startCustomTest,
    buildQuestionPoolSession,
    printTestSessionAsA4Paper,
    ensureModelPapersLoaded,
    startModelPaper,
    startCbtTimer,
    persistAnalytics,
    getDailyProgressToday,
    recordTodayStudyActivity,
    saveCustomSnapFlashcards,
    saveSettings,
  } = deps;

  // Dedicated Quick Revision Studio (13 Active-Recall Modes + Diagram Lab + Multi-Topic + Weakness Tracker)
  document.getElementById('btnOpenQrHierarchyPicker')?.addEventListener('click', openQrHierarchySheet);

  // Unified resilient single delegated click & keydown listener on #app for ALL Quick Revision modes, Diagram Quiz (incl. SVG pins & bidirectional label matching), Chapter Quiz, Match Pairs, True/False, Fill Blanks, Sprint, Flashcards, Due Today, Weak Topics, Mistakes & Auto-Play
  const appRootEl = document.getElementById('app');
  if (appRootEl && !qrDelegatedClickBound) {
    qrDelegatedClickBound = true;

    const resetDiagramById = (diagId: string) => {
      if (!diagId) return;
      if (qrDiagWrongResetTimer) {
        window.clearTimeout(qrDiagWrongResetTimer);
        qrDiagWrongResetTimer = null;
      }
      state.qrDiagramRevealed[diagId] = {};
      state.qrDiagramMatchMatched[diagId] = {};
      state.qrDiagramMatchSelectedPin[diagId] = null;
      state.qrDiagramMatchSelectedLabel[diagId] = null;
      state.qrDiagramMatchWrong[diagId] = null;
      state.qrDiagramMatchMistakes[diagId] = 0;
      state.qrDiagramMatchLastMatched[diagId] = null;
      delete state.qrDiagramQuizState[diagId];
      state.qrDiagramLabelAssign[diagId] = {};
      state.qrDiagramLabelSelectedPin[diagId] = null;
      state.qrDiagramLabelChecked[diagId] = false;
      renderApp();
    };

    const resolveDiagramLabelText = (diagId: string, num: number, fallbackText = ''): string => {
      if (fallbackText) return fallbackText;
      const pill = document.querySelector<HTMLElement>(`[data-diag-id="${CSS.escape(diagId)}"][data-diagram-label="${num}"]`);
      const attrTxt = pill?.getAttribute('data-diag-label-text') || '';
      if (attrTxt) return attrTxt;
      return `Pin ${num}`;
    };

    const evaluateDiagramMatchPair = (diagId: string, pinNum: number, labelNum: number, labelText = '') => {
      const pNum = Number(pinNum);
      const lNum = Number(labelNum);
      if (!diagId || !pNum || !lNum) return;
      if (!state.qrDiagramMatchMatched[diagId]) state.qrDiagramMatchMatched[diagId] = {};
      const matchedMap = state.qrDiagramMatchMatched[diagId];
      if (matchedMap[pNum] || matchedMap[lNum]) return;
      if (qrDiagWrongResetTimer) {
        window.clearTimeout(qrDiagWrongResetTimer);
        qrDiagWrongResetTimer = null;
      }
      if (pNum === lNum) {
        matchedMap[lNum] = true;
        state.qrDiagramMatchWrong[diagId] = null;
        state.qrDiagramMatchSelectedPin[diagId] = null;
        state.qrDiagramMatchSelectedLabel[diagId] = null;
        const resolvedTxt = resolveDiagramLabelText(diagId, lNum, labelText);
        const note = getDiagramPartNote(resolvedTxt, state.qrSubjectId, useEnglishFor(state.qrSubjectId));
        state.qrDiagramMatchLastMatched[diagId] = {
          pin: lNum,
          title: note.title || resolvedTxt,
          fn: note.fn,
          examTip: note.examTip,
        };
        recordTodayStudyActivity();
        triggerCompletionPop(ui('Pin Matched!', 'पिन सही मिलान!'));
        renderApp();
      } else {
        state.qrDiagramMatchWrong[diagId] = { pin: pNum, labelNum: lNum };
        state.qrDiagramMatchSelectedPin[diagId] = null;
        state.qrDiagramMatchSelectedLabel[diagId] = null;
        state.qrDiagramMatchMistakes[diagId] = (state.qrDiagramMatchMistakes[diagId] || 0) + 1;
        renderApp();
        qrDiagWrongResetTimer = window.setTimeout(() => {
          qrDiagWrongResetTimer = null;
          const curW = state.qrDiagramMatchWrong[diagId];
          if (curW && Number(curW.pin) === pNum && Number(curW.labelNum) === lNum) {
            state.qrDiagramMatchWrong[diagId] = null;
            renderApp();
          }
        }, 600);
      }
    };

    const evaluateWebMatchAttempt = (round: MatchRoundState, leftId: string, rightId: string) => {
      const normLeft = String(leftId ?? '').trim();
      const normRight = String(rightId ?? '').trim();
      if (!normLeft || !normRight) return;
      if (qrMatchWrongResetTimer) {
        window.clearTimeout(qrMatchWrongResetTimer);
        qrMatchWrongResetTimer = null;
      }
      round.attempts += 1;
      if (normLeft === normRight) {
        const existing = new Set(round.matchedIds.map((id) => String(id ?? '').trim()));
        if (!existing.has(normLeft)) {
          round.matchedIds = [...round.matchedIds.map((id) => String(id ?? '').trim()), normLeft];
        }
        round.selectedLeft = null;
        round.selectedRight = null;
        round.wrongPair = null;
        recordTodayStudyActivity();
        const allDone = round.matchedIds.length >= round.leftItems.length;
        triggerCompletionPop(allDone ? ui('All Pairs Matched!', 'सभी जोड़े सही मिलान!') : ui('Matched!', 'सही मिलान!'));
        renderApp();
      } else {
        round.wrongPair = { left: normLeft, right: normRight };
        round.selectedLeft = null;
        round.selectedRight = null;
        renderApp();
        qrMatchWrongResetTimer = window.setTimeout(() => {
          qrMatchWrongResetTimer = null;
          if (
            state.qrMatch &&
            String(state.qrMatch.wrongPair?.left ?? '').trim() === normLeft &&
            String(state.qrMatch.wrongPair?.right ?? '').trim() === normRight
          ) {
            state.qrMatch.wrongPair = null;
            renderApp();
          }
        }, 600);
      }
    };

    const getQrAutoPlayStream = () => {
      const sub = state.subjectCache.get(state.qrSubjectId);
      const scoped = buildWebOneLiners(state.qrSubjectId, getQrActiveChapters(sub));
      return scoped.length > 0 ? scoped : sub ? buildWebOneLiners(state.qrSubjectId, sub.chapters) : [];
    };

    const submitWebFillBlank = (id: string, pick: string, ans: string, topic: string, chId: number) => {
      const cleaned = pick.trim();
      if (!id || !cleaned || state.qrFbAnswers[id] !== undefined) return;
      state.qrFbAnswers[id] = cleaned;
      const isOk = cleaned.toLowerCase() === ans.trim().toLowerCase();
      recordTopicAttempt(state.qrSubjectId, chId, topic, isOk);
      if (isOk) triggerCompletionPop(ui('Spot On!', 'बिल्कुल सही!'));
      renderApp();
    };

    const rateWebFlashcard = (grade: string, cid: string, topic: string, chId: number) => {
      const status: 'known' | 'revise' = grade === 'hard' || grade === 'revise' ? 'revise' : 'known';
      const sub = state.subjectCache.get(state.qrSubjectId);
      const cards = buildWebMultiChapterFlashcards(state.qrSubjectId, getQrActiveChapters(sub), state.qrSelectedTopic);
      const curCard = cards.find((c) => c.id === cid) || cards[state.qrCardIdx];
      if (cid) {
        const prev = state.quickRev.cardMastery[cid];
        const seedPrev =
          grade === 'easy'
            ? {
                ...(prev || { status: 'known' as const, intervalDays: 3, nextReviewAt: Date.now(), reps: 1, lastReviewedAt: Date.now() }),
                intervalDays: Math.max(3, prev?.intervalDays ?? 3),
              }
            : prev;
        state.quickRev.cardMastery[cid] = scheduleSpacedCard(seedPrev, status, {
          subjectId: state.qrSubjectId,
          chapterId: chId,
          front: curCard?.front,
          back: curCard?.back,
          tag: curCard?.tag,
          topic,
        });
        const dp = getDailyProgressToday();
        dp.cardsReviewed += 1;
        saveQuickRevState(state.quickRev);
        recordTodayStudyActivity();
        if (status === 'known') {
          triggerCompletionPop(
            dp.cardsReviewed === 10
              ? ui('Daily 10-Card Goal Complete!', 'दैनिक 10 कार्ड लक्ष्य पूर्ण!')
              : grade === 'easy'
                ? ui('Easy · Scheduled +7d!', 'आसान · +7 दिन सेट!')
                : ui('Card Mastered!', 'कार्ड याद हो गया!'),
          );
        }
      }
      if (topic) recordTopicAttempt(state.qrSubjectId, chId, topic, status === 'known');
      state.qrCardFlipped = false;
      state.qrCardIdx++;
      renderApp();
    };

    appRootEl.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Enter') return;
      const inp = (ev.target as HTMLElement | null)?.closest('#inputWebFbAnswer') as HTMLInputElement | null;
      if (!inp) return;
      ev.preventDefault();
      submitWebFillBlank(
        inp.getAttribute('data-fb-id') || '',
        inp.value,
        inp.getAttribute('data-fb-ans') || '',
        inp.getAttribute('data-fb-topic') || '',
        Number(inp.getAttribute('data-fb-ch') || state.qrChapterId),
      );
    });

    appRootEl.addEventListener('click', (ev) => {
      const rawNode = ev.target as Node | null;
      const rawTarget = (rawNode && rawNode.nodeType === 3 ? rawNode.parentElement : rawNode) as Element | null;
      if (!rawTarget || typeof rawTarget.closest !== 'function') return;

      // 1. All-Formula Pocket Sheet & Snap-to-Flashcard Quick Revision top triggers
      if (rawTarget.closest('#btnOpenFormulaSheetQr')) {
        const targetSub = ['physics', 'chemistry', 'biology', 'mathematics'].includes(state.qrSubjectId)
          ? state.qrSubjectId
          : 'physics';
        state.formulaSheetSubjectId = targetSub;
        state.formulaSheetUnitId = 'all';
        state.formulaSheetRevealed = {};
        state.formulaSheetModalOpen = true;
        renderApp();
        if (!state.subjectCache.has(targetSub)) {
          void ensureSubjectLoaded(targetSub).then(() => renderApp()).catch(() => undefined);
        }
        return;
      }
      if (rawTarget.closest('#btnOpenSnapFlashcardQrTop') || rawTarget.closest('#btnOpenSnapFlashcardQr')) {
        state.snapFlashcardSubjectId = state.qrSubjectId;
        state.snapFlashcardChapterId = state.qrChapterId || 1;
        state.snapFlashcardStatus = '';
        state.snapFlashcardModalOpen = true;
        renderApp();
        return;
      }

      // 2. All 13 Quick Revision Mode Tabs
      const qrTabBtn = rawTarget.closest('[data-web-qr-tab]') as HTMLElement | null;
      if (qrTabBtn) {
        const next = (qrTabBtn.getAttribute('data-web-qr-tab') as QrMode) || 'flashcards';
        if (state.qrMode === 'sprint' && next !== 'sprint') state.qrSprintHandle = stopQrSprintTimer(state.qrSprintHandle);
        if (state.qrMode === 'autoplay' && next !== 'autoplay') stopQrAutoPlay();
        state.qrMode = next;
        renderApp();
        warmRevisionAssets(state.qrSubjectId);
        if (!state.subjectCache.has(state.qrSubjectId)) {
          void ensureSubjectLoaded(state.qrSubjectId).then(() => renderApp()).catch(() => undefined);
        }
        return;
      }

      // 3. Diagram Quiz Subject Quick Switch, Selector & Mode Switcher
      const diagSubBtn = rawTarget.closest('[data-diag-switch-sub]') as HTMLElement | null;
      if (diagSubBtn) {
        const nextSub = diagSubBtn.getAttribute('data-diag-switch-sub') || 'biology';
        state.qrSubjectId = nextSub;
        state.qrDiagramIdx = 0;
        state.qrSelectedChapters.clear();
        state.qrSelectedTopic = '';
        state.qrDiagramWholeSubject = false;
        renderApp();
        warmRevisionAssets(nextSub);
        if (!state.subjectCache.has(nextSub)) {
          void ensureSubjectLoaded(nextSub).then(() => renderApp()).catch(() => undefined);
        }
        return;
      }
      const diagSelectBtn = rawTarget.closest('[data-diag-select]') as HTMLElement | null;
      if (diagSelectBtn) {
        state.qrDiagramIdx = Number(diagSelectBtn.getAttribute('data-diag-select') || 0);
        renderApp();
        return;
      }
      const diagWholeSubBtn = rawTarget.closest('[data-diag-whole-subject]') as HTMLElement | null;
      if (diagWholeSubBtn) {
        state.qrDiagramWholeSubject = !state.qrDiagramWholeSubject;
        state.qrDiagramIdx = 0;
        renderApp();
        return;
      }
      const diagModeBtn = rawTarget.closest('[data-diag-mode]') as HTMLElement | null;
      if (diagModeBtn) {
        const m = diagModeBtn.getAttribute('data-diag-mode') as DiagramLabMode;
        if (m === 'explore' || m === 'match' || m === 'label' || m === 'quiz') {
          state.qrDiagramMode = m;
          renderApp();
        }
        return;
      }

      // 4. Bidirectional Diagram Pin & Answer Label Matching (SVG pins + slot buttons + answer labels)
      const diagPinEl = rawTarget.closest('[data-diagram-pin]');
      if (diagPinEl) {
        const pinNum = Number(diagPinEl.getAttribute('data-diagram-pin') || 0);
        const host = diagPinEl.closest('[data-diag-id]');
        const diagId = diagPinEl.getAttribute('data-diag-id') || host?.getAttribute('data-diag-id') || '';
        if (!pinNum || !diagId) return;
        if (state.qrDiagramMode === 'explore') {
          state.qrDiagramActivePin[diagId] = pinNum;
          renderApp();
        } else if (state.qrDiagramMode === 'match') {
          const matchedMap = state.qrDiagramMatchMatched[diagId] || {};
          if (matchedMap[pinNum]) return;
          const pendingLabel = state.qrDiagramMatchSelectedLabel[diagId];
          if (pendingLabel) {
            evaluateDiagramMatchPair(diagId, pinNum, pendingLabel);
          } else {
            state.qrDiagramMatchSelectedPin[diagId] = state.qrDiagramMatchSelectedPin[diagId] === pinNum ? null : pinNum;
            state.qrDiagramMatchWrong[diagId] = null;
            renderApp();
          }
        } else if (state.qrDiagramMode === 'label') {
          if (state.qrDiagramLabelChecked[diagId]) return;
          const assign = state.qrDiagramLabelAssign[diagId] || (state.qrDiagramLabelAssign[diagId] = {});
          const cur = state.qrDiagramLabelSelectedPin[diagId] || null;
          if (cur === pinNum && assign[pinNum]) {
            delete assign[pinNum];
            state.qrDiagramLabelSelectedPin[diagId] = null;
          } else {
            state.qrDiagramLabelSelectedPin[diagId] = cur === pinNum ? null : pinNum;
          }
          renderApp();
        }
        return;
      }

      const diagLabelBtn = rawTarget.closest('[data-diagram-label], [data-diag-match-label]') as HTMLElement | null;
      if (diagLabelBtn) {
        const labelNum = Number(
          diagLabelBtn.getAttribute('data-diagram-label') || diagLabelBtn.getAttribute('data-diag-match-label') || 0,
        );
        const host = diagLabelBtn.closest('[data-diag-id]');
        const diagId = diagLabelBtn.getAttribute('data-diag-id') || host?.getAttribute('data-diag-id') || '';
        const labelTxt = diagLabelBtn.getAttribute('data-diag-label-text') || '';
        if (!labelNum || !diagId) return;
        if (state.qrDiagramMode === 'label') {
          if (state.qrDiagramLabelChecked[diagId]) return;
          const pin = state.qrDiagramLabelSelectedPin[diagId];
          if (!pin) return;
          const assign = state.qrDiagramLabelAssign[diagId] || (state.qrDiagramLabelAssign[diagId] = {});
          Object.keys(assign).forEach((k) => {
            if (Number(assign[Number(k)]) === labelNum) delete assign[Number(k)];
          });
          assign[pin] = labelNum;
          state.qrDiagramLabelSelectedPin[diagId] = null;
          renderApp();
          return;
        }
        const matchedMap = state.qrDiagramMatchMatched[diagId] || {};
        if (matchedMap[labelNum]) return;
        const pendingPin = state.qrDiagramMatchSelectedPin[diagId];
        if (pendingPin) {
          evaluateDiagramMatchPair(diagId, pendingPin, labelNum, labelTxt);
        } else {
          state.qrDiagramMatchSelectedLabel[diagId] =
            state.qrDiagramMatchSelectedLabel[diagId] === labelNum ? null : labelNum;
          state.qrDiagramMatchWrong[diagId] = null;
          renderApp();
        }
        return;
      }

      const diagQuizOpt = rawTarget.closest('[data-diag-quiz-opt]') as HTMLElement | null;
      if (diagQuizOpt) {
        const optNum = Number(diagQuizOpt.getAttribute('data-diag-quiz-opt') || 0);
        const targetNum = Number(diagQuizOpt.getAttribute('data-diag-quiz-target') || 0);
        const diagId = diagQuizOpt.getAttribute('data-diag-id') || '';
        const chId = Number(diagQuizOpt.getAttribute('data-diag-ch') || 1);
        const targetText = diagQuizOpt.getAttribute('data-diag-target-text') || `Diagram Part ${targetNum}`;
        const qz = state.qrDiagramQuizState[diagId];
        if (!qz || qz.results[targetNum]) return;
        const isCorrect = optNum === targetNum;
        qz.chosenOpt = optNum;
        qz.results[targetNum] = isCorrect ? 'correct' : 'wrong';
        if (isCorrect) {
          qz.score += 1;
          triggerCompletionPop(ui('Correct Part!', 'सही भाग!'));
        }
        recordTopicAttempt(state.qrSubjectId, chId, `Diagram: ${targetText}`, isCorrect, { lastSource: 'rev' });
        recordTodayStudyActivity();
        renderApp();
        return;
      }
      const btnDiagQuizNext = rawTarget.closest('#btnDiagQuizNext') as HTMLElement | null;
      if (btnDiagQuizNext) {
        const diagId = btnDiagQuizNext.getAttribute('data-diag-id') || '';
        const qz = state.qrDiagramQuizState[diagId];
        if (!qz) return;
        qz.idx += 1;
        qz.chosenOpt = null;
        renderApp();
        return;
      }
      const btnDiagLabelCheck = rawTarget.closest('#btnDiagLabelCheck') as HTMLElement | null;
      if (btnDiagLabelCheck) {
        const diagId = btnDiagLabelCheck.getAttribute('data-diag-id') || '';
        if (!diagId) return;
        const assign = state.qrDiagramLabelAssign[diagId] || {};
        state.qrDiagramLabelChecked[diagId] = true;
        state.qrDiagramLabelSelectedPin[diagId] = null;
        const list = getDiagramEntriesForCurrentScope(useEnglishFor(state.qrSubjectId));
        const dEntry = list.find((d) => d.id === diagId);
        if (dEntry) {
          const labels = buildInteractiveDiagramSvg(dEntry.svgRaw, { mode: 'explore', diagId }).labels;
          labels.forEach((l) => {
            recordTopicAttempt(state.qrSubjectId, dEntry.chapterId, `Diagram: ${l.text}`, assign[l.num] === l.num, {
              lastSource: 'rev',
            });
          });
        }
        const correct = Object.keys(assign).filter((k) => Number(assign[Number(k)]) === Number(k)).length;
        triggerCompletionPop(ui(`${correct} Pin(s) Correct!`, `${correct} पिन सही!`));
        recordTodayStudyActivity();
        renderApp();
        return;
      }
      const btnDiagReset = rawTarget.closest('#btnDiagReset, #btnDiagResetTop, [data-rev-action="diag-reset"]') as HTMLElement | null;
      if (btnDiagReset) {
        resetDiagramById(btnDiagReset.getAttribute('data-diag-id') || '');
        return;
      }
      const btnDiagNext = rawTarget.closest('#btnDiagNext, [data-rev-action="diag-next"]') as HTMLElement | null;
      if (btnDiagNext) {
        const total = Number(btnDiagNext.getAttribute('data-diag-total') || 1);
        state.qrDiagramIdx = (state.qrDiagramIdx + 1) % Math.max(1, total);
        renderApp();
        return;
      }

      // 5. Unified Delegated data-rev-action Dispatcher for ALL Quick Revision Modes
      const revActEl = rawTarget.closest('[data-rev-action]') as HTMLElement | null;
      if (revActEl) {
        const act = revActEl.getAttribute('data-rev-action') || '';
        switch (act) {
          case 'match-shuffle': {
            const sub = state.subjectCache.get(state.qrSubjectId);
            const chs = getQrActiveChapters(sub);
            if (!ensureWebMatchRound(state.qrSubjectId, chs, true) && sub) {
              ensureWebMatchRound(state.qrSubjectId, sub.chapters, true);
            }
            renderApp();
            return;
          }
          case 'match-left': {
            const round = state.qrMatch;
            if (!round) return;
            const lid = String(revActEl.getAttribute('data-match-left') || '').trim();
            if (!lid || round.matchedIds.some((id) => String(id ?? '').trim() === lid)) return;
            const curRight = round.selectedRight !== null ? String(round.selectedRight).trim() : '';
            if (curRight) {
              evaluateWebMatchAttempt(round, lid, curRight);
            } else {
              const curLeft = round.selectedLeft !== null ? String(round.selectedLeft).trim() : '';
              round.selectedLeft = curLeft === lid ? null : lid;
              round.wrongPair = null;
              renderApp();
            }
            return;
          }
          case 'match-right': {
            const round = state.qrMatch;
            if (!round) return;
            const rid = String(revActEl.getAttribute('data-match-right') || '').trim();
            if (!rid || round.matchedIds.some((id) => String(id ?? '').trim() === rid)) return;
            const curLeft = round.selectedLeft !== null ? String(round.selectedLeft).trim() : '';
            if (curLeft) {
              evaluateWebMatchAttempt(round, curLeft, rid);
            } else {
              const curRight = round.selectedRight !== null ? String(round.selectedRight).trim() : '';
              round.selectedRight = curRight === rid ? null : rid;
              round.wrongPair = null;
              renderApp();
            }
            return;
          }
          case 'tf-pick': {
            const id = revActEl.getAttribute('data-tf-id') || '';
            const pick = revActEl.getAttribute('data-tf-pick') === 'true';
            const ans = revActEl.getAttribute('data-tf-ans') === 'true';
            const topic = revActEl.getAttribute('data-tf-topic') || '';
            const chId = Number(revActEl.getAttribute('data-tf-ch') || state.qrChapterId);
            if (!id || state.qrTfAnswers[id] !== undefined) return;
            state.qrTfAnswers[id] = pick;
            recordTopicAttempt(state.qrSubjectId, chId, topic, pick === ans);
            if (pick === ans) triggerCompletionPop(ui('Correct Answer!', 'सही उत्तर!'));
            renderApp();
            return;
          }
          case 'tf-nav': {
            const delta = Number(revActEl.getAttribute('data-tf-nav') || 1);
            const sub = state.subjectCache.get(state.qrSubjectId);
            const scoped = buildWebTrueFalseItems(state.qrSubjectId, getQrActiveChapters(sub), state.qrSelectedTopic);
            const pool = scoped.length > 0 ? scoped : sub ? buildWebTrueFalseItems(state.qrSubjectId, sub.chapters, '') : [];
            const total = Math.max(1, pool.length);
            state.qrTfIdx = (state.qrTfIdx + delta + total) % total;
            renderApp();
            return;
          }
          case 'tf-reset': {
            state.qrTfAnswers = {};
            state.qrTfIdx = 0;
            renderApp();
            return;
          }
          case 'fb-pick': {
            submitWebFillBlank(
              revActEl.getAttribute('data-fb-id') || '',
              revActEl.getAttribute('data-fb-pick') || '',
              revActEl.getAttribute('data-fb-ans') || '',
              revActEl.getAttribute('data-fb-topic') || '',
              Number(revActEl.getAttribute('data-fb-ch') || state.qrChapterId),
            );
            return;
          }
          case 'fb-submit-text': {
            const inp = document.getElementById('inputWebFbAnswer') as HTMLInputElement | null;
            if (!inp) return;
            submitWebFillBlank(
              revActEl.getAttribute('data-fb-id') || '',
              inp.value,
              revActEl.getAttribute('data-fb-ans') || '',
              revActEl.getAttribute('data-fb-topic') || '',
              Number(revActEl.getAttribute('data-fb-ch') || state.qrChapterId),
            );
            return;
          }
          case 'fb-nav': {
            const delta = Number(revActEl.getAttribute('data-fb-nav') || 1);
            const sub = state.subjectCache.get(state.qrSubjectId);
            const scoped = buildWebFillBlankItems(state.qrSubjectId, getQrActiveChapters(sub), state.qrSelectedTopic);
            const pool = scoped.length > 0 ? scoped : sub ? buildWebFillBlankItems(state.qrSubjectId, sub.chapters, '') : [];
            const total = Math.max(1, pool.length);
            state.qrFbIdx = (state.qrFbIdx + delta + total) % total;
            renderApp();
            return;
          }
          case 'fb-reset': {
            state.qrFbAnswers = {};
            state.qrFbIdx = 0;
            renderApp();
            return;
          }
          case 'cq-pick': {
            if (!state.chapterQuiz) return;
            const optIdx = Number(revActEl.getAttribute('data-cq-pick'));
            if (!Number.isFinite(optIdx)) return;
            evaluateChapterQuizPick(state.chapterQuiz, state.chapterQuiz.idx, optIdx);
            renderApp();
            return;
          }
          case 'cq-jump': {
            if (!state.chapterQuiz) return;
            state.chapterQuiz.idx = Number(revActEl.getAttribute('data-cq-jump') || 0);
            renderApp();
            return;
          }
          case 'cq-prev': {
            if (!state.chapterQuiz || state.chapterQuiz.idx <= 0) return;
            state.chapterQuiz.idx -= 1;
            renderApp();
            return;
          }
          case 'cq-next': {
            if (!state.chapterQuiz) return;
            if (state.chapterQuiz.idx < state.chapterQuiz.questions.length - 1) {
              state.chapterQuiz.idx += 1;
              renderApp();
            }
            return;
          }
          case 'cq-finish': {
            if (!state.chapterQuiz) return;
            finalizeChapterQuizSession(state.chapterQuiz);
            renderApp();
            return;
          }
          case 'cq-retake': {
            const cur = state.chapterQuiz;
            if (!cur) return;
            const fullSub = state.subjectCache.get(cur.subjectId);
            const ch = fullSub?.chapters.find((c) => c.id === cur.chapterId);
            if (!ch) return;
            if (state.ttsActiveSource === 'chapter_quiz') stopSpeechReadAloud(true);
            state.chapterQuiz = buildChapter10QuestionQuiz(cur.subjectId, ch);
            renderApp();
            return;
          }
          case 'cq-next-ch': {
            const nextSub = revActEl.getAttribute('data-cq-next-sub') || state.chapterQuiz?.subjectId || state.activeSubjectId;
            const nextCh = Number(revActEl.getAttribute('data-cq-next-ch') || 1);
            void openChapterQuiz(nextSub, nextCh, state.chapterQuizModalOpen);
            return;
          }
          case 'cq-filter': {
            if (!state.chapterQuiz) return;
            state.chapterQuiz.reviewFilter = revActEl.getAttribute('data-cq-review-filter') === 'missed' ? 'missed' : 'all';
            renderApp();
            return;
          }
          case 'cq-listen': {
            if (state.ttsPlaying && state.ttsActiveSource === 'chapter_quiz') {
              stopSpeechReadAloud();
              return;
            }
            const cur = state.chapterQuiz;
            if (!cur) return;
            const q = cur.questions[cur.idx];
            if (!q) return;
            const answered = cur.answers[cur.idx] !== undefined;
            const speech = answered
              ? `${q.question}. ${q.explanation}`
              : `${q.question}. ${q.options.map((o, i) => `Option ${['A', 'B', 'C', 'D'][i] || i + 1}: ${o}`).join('. ')}`;
            const lang = cur.isUrdu ? 'ur-PK' : useEnglishFor(cur.subjectId) ? 'en-IN' : 'hi-IN';
            speakTextOffline(speech, lang, 'chapter_quiz');
            return;
          }
          case 'sprint-start': {
            const chIds = state.qrSelectedChapters.size > 0 ? Array.from(state.qrSelectedChapters) : [state.qrChapterId];
            if (examLockShieldMod.isExamLockEntered()) exitExamLockShield();
            void startWebRapidFireSprint(state.qrSubjectId, chIds);
            return;
          }
          case 'sprint-cancel': {
            state.qrSprintHandle = stopQrSprintTimer(state.qrSprintHandle);
            state.qrSprint = null;
            exitExamLockShield();
            renderApp();
            return;
          }
          case 'sprint-next': {
            if (!state.qrSprint) return;
            if (state.qrSprint.idx + 1 < state.qrSprint.mcqs.length) {
              state.qrSprint.idx++;
              renderApp();
            } else {
              finishWebRapidFireSprint();
            }
            return;
          }
          case 'sprint-opt': {
            const sp = state.qrSprint;
            if (!sp || sp.finished || sp.answers[sp.idx] !== undefined) return;
            const oi = Number(revActEl.getAttribute('data-web-qr-sprint-opt'));
            sp.answers[sp.idx] = oi;
            const curM = sp.mcqs[sp.idx];
            const sub = state.subjectCache.get(sp.subjectId);
            const chObj = sub?.chapters.find((c) => c.id === (curM.chapterId || sp.chapterId));
            const useEnSp = useEnglishFor(sp.subjectId);
            if (chObj) {
              const inferred = inferTopicForText(chObj, resolveMcqQuestion(curM, useEnSp), useEnSp, sp.idx);
              recordTopicAttempt(sp.subjectId, chObj.id, inferred, oi === curM.correctIndex);
            }
            if (oi !== curM.correctIndex) {
              recordQuickRevMistake(sp.subjectId, curM.chapterId || sp.chapterId, curM);
            } else {
              clearQuickRevMistake(`${sp.subjectId}_${curM.chapterId || 1}_${hashStr(curM.question.slice(0, 80))}`);
              triggerCompletionPop(ui('Correct!', 'सही उत्तर!'));
            }
            renderApp();
            return;
          }
          case 'fc-flip': {
            const shell = document.getElementById('webQrSwipeShell');
            const handledAt = Number(shell?.dataset.justHandledAt || 0);
            if (revActEl.id === 'webQrFlipCard' && Date.now() - handledAt < 280) return;
            state.qrCardFlipped = !state.qrCardFlipped;
            const cardEl = document.getElementById('webQrFlipCard');
            if (cardEl) {
              cardEl.classList.toggle('flipped', state.qrCardFlipped);
              const cid = cardEl.getAttribute('data-card-id') || revActEl.getAttribute('data-card-id') || '';
              if (cid && state.qrCardFlipped) recordSeenItem(`fc_${state.qrSubjectId}`, cid);
            }
            return;
          }
          case 'fc-rate': {
            const grade = revActEl.getAttribute('data-fc-grade') || revActEl.getAttribute('data-web-qr-rate') || 'good';
            const cid = revActEl.getAttribute('data-web-qr-card') || '';
            const topic = revActEl.getAttribute('data-web-qr-topic') || '';
            const chId = Number(revActEl.getAttribute('data-web-qr-ch') || state.qrChapterId);
            rateWebFlashcard(grade, cid, topic, chId);
            return;
          }
          case 'fc-nav': {
            const delta = Number(revActEl.getAttribute('data-web-qr-nav') || 1);
            const sub = state.subjectCache.get(state.qrSubjectId);
            const total = Math.max(1, buildWebMultiChapterFlashcards(state.qrSubjectId, getQrActiveChapters(sub), state.qrSelectedTopic).length);
            state.qrCardIdx = (state.qrCardIdx + delta + total) % total;
            state.qrCardFlipped = false;
            renderApp();
            return;
          }
          case 'fc-deck': {
            state.qrBioDefsOnly = revActEl.getAttribute('data-qr-deck-mode') === 'bio_defs';
            state.qrCardIdx = 0;
            state.qrCardFlipped = false;
            renderApp();
            return;
          }
          case 'fc-filter': {
            state.qrFcFilter = (revActEl.getAttribute('data-qr-fc-filter') as 'all' | 'unseen' | 'revise' | 'known') || 'all';
            state.qrCardIdx = 0;
            state.qrCardFlipped = false;
            renderApp();
            return;
          }
          case 'fc-shuffle': {
            state.qrFcShuffleSeed = Date.now();
            state.qrCardIdx = 0;
            state.qrCardFlipped = false;
            renderApp();
            return;
          }
          case 'fc-reset-seen': {
            resetSeenHistoryForScope(`fc_${state.qrSubjectId}::`);
            state.qrCardIdx = 0;
            state.qrCardFlipped = false;
            renderApp();
            return;
          }
          case 'due-flip': {
            const shell = document.getElementById('webQrDueSwipeShell');
            const handledAt = Number(shell?.dataset.justHandledAt || 0);
            if (revActEl.id === 'webQrDueFlipCard' && Date.now() - handledAt < 280) return;
            state.qrDueFlipped = !state.qrDueFlipped;
            document.getElementById('webQrDueFlipCard')?.classList.toggle('flipped', state.qrDueFlipped);
            return;
          }
          case 'due-rate': {
            const grade = revActEl.getAttribute('data-due-grade') || revActEl.getAttribute('data-due-rate') || 'good';
            const status: 'known' | 'revise' = grade === 'hard' || grade === 'revise' ? 'revise' : 'known';
            const kind = revActEl.getAttribute('data-due-kind') || 'card';
            const id = revActEl.getAttribute('data-due-id') || '';
            const subId = revActEl.getAttribute('data-due-sub') || state.qrSubjectId;
            const chId = Number(revActEl.getAttribute('data-due-ch') || 1);
            const topic = revActEl.getAttribute('data-due-topic') || '';
            if (kind === 'mistake') {
              if (status === 'known') clearQuickRevMistake(id);
            } else if (id) {
              const prev = state.quickRev.cardMastery[id];
              const seedPrev =
                grade === 'easy'
                  ? {
                      ...(prev || { status: 'known' as const, intervalDays: 3, nextReviewAt: Date.now(), reps: 1, lastReviewedAt: Date.now() }),
                      intervalDays: Math.max(3, prev?.intervalDays ?? 3),
                    }
                  : prev;
              state.quickRev.cardMastery[id] = scheduleSpacedCard(seedPrev, status);
            }
            const dp = getDailyProgressToday();
            dp.cardsReviewed += 1;
            saveQuickRevState(state.quickRev);
            recordTodayStudyActivity();
            if (status === 'known') triggerCompletionPop(ui('Review Complete!', 'रिवीज़न पूर्ण!'));
            if (topic) recordTopicAttempt(subId, chId, topic, status === 'known');
            state.qrDueFlipped = false;
            if (status === 'revise') state.qrDueIdx++;
            renderApp();
            return;
          }
          case 'due-nav': {
            const delta = Number(revActEl.getAttribute('data-due-nav') || 1);
            const total = Math.max(1, buildDueTodayQueue().length);
            state.qrDueIdx = (state.qrDueIdx + delta + total) % total;
            state.qrDueFlipped = false;
            renderApp();
            return;
          }
          case 'drill-topic': {
            const topic = revActEl.getAttribute('data-drill-topic') || '';
            const mode = (revActEl.getAttribute('data-drill-mode') as QrMode) || 'flashcards';
            state.qrSelectedTopic = topic;
            state.qrMode = mode;
            state.qrCardIdx = 0;
            state.qrCardFlipped = false;
            state.qrTfIdx = 0;
            state.qrFbIdx = 0;
            renderApp();
            return;
          }
          case 'clear-multi-topics': {
            state.qrSelectedTopicIds.clear();
            state.qrSelectedSubTopicIds.clear();
            state.qrCardIdx = 0;
            state.qrTfIdx = 0;
            state.qrFbIdx = 0;
            state.qrMatch = null;
            renderApp();
            return;
          }
          case 'clear-topic': {
            state.qrSelectedTopic = '';
            state.qrCardIdx = 0;
            state.qrTfIdx = 0;
            state.qrFbIdx = 0;
            renderApp();
            return;
          }
          case 'mistake-reveal': {
            const id = revActEl.getAttribute('data-web-qr-reveal') || '';
            state.qrDrillRevealed[id] = !state.qrDrillRevealed[id];
            renderApp();
            return;
          }
          case 'mistake-master': {
            clearQuickRevMistake(revActEl.getAttribute('data-web-qr-master') || '');
            triggerCompletionPop(ui('Mistake Mastered!', 'त्रुटि सुधार पूर्ण!'));
            renderApp();
            return;
          }
          case 'mistake-clear-all': {
            state.quickRev.mistakes = [];
            saveQuickRevState(state.quickRev);
            renderApp();
            return;
          }
          case 'autoplay-toggle': {
            const stream = getQrAutoPlayStream();
            if (state.qrAutoPlayRunning) stopQrAutoPlay();
            else startQrAutoPlay(stream);
            renderApp();
            return;
          }
          case 'autoplay-voice': {
            state.qrAutoPlayVoice = !state.qrAutoPlayVoice;
            if (!state.qrAutoPlayVoice) {
              stopSpeechReadAloud();
            } else {
              const stream = getQrAutoPlayStream();
              speakAutoPlayItem(stream[state.qrAutoPlayIdx % Math.max(1, stream.length)]);
            }
            renderApp();
            return;
          }
          case 'autoplay-nav': {
            const delta = Number(revActEl.getAttribute('data-autoplay-nav') || 1);
            const stream = getQrAutoPlayStream();
            const total = Math.max(1, stream.length);
            state.qrAutoPlayIdx = (state.qrAutoPlayIdx + delta + total) % total;
            if (state.qrAutoPlayVoice) speakAutoPlayItem(stream[state.qrAutoPlayIdx]);
            renderApp();
            return;
          }
          case 'autoplay-speed': {
            state.qrAutoPlaySpeedMs = Number(revActEl.getAttribute('data-autoplay-speed') || 4000);
            if (state.qrAutoPlayRunning) startQrAutoPlay(getQrAutoPlayStream());
            renderApp();
            return;
          }
        }
      }
    });
  }

  // Flashcard search input (IME-safe partial #qrFcDeckArea update preserves keyboard & cursor)
  const qrFcSearchInput = document.getElementById('inputQrFcSearch') as HTMLInputElement | null;
  if (qrFcSearchInput) {
    bindImeSafeSearchInput(qrFcSearchInput, (val) => {
      state.qrFcSearch = val;
      state.qrCardIdx = 0;
      state.qrCardFlipped = false;
      const deckArea = document.getElementById('qrFcDeckArea');
      const fullSub = state.subjectCache.get(state.qrSubjectId);
      if (deckArea && fullSub) {
        const activeChs = getQrActiveChapters(fullSub);
        const nextCards = buildWebMultiChapterFlashcards(state.qrSubjectId, activeChs, state.qrSelectedTopic);
        const nextKnown = nextCards.filter((c) => state.quickRev.cardMastery[c.id]?.status === 'known').length;
        const dueCount = buildDueTodayQueue().length;
        deckArea.innerHTML = renderWebQrFlashcardDeckHtml(nextCards, nextKnown, dueCount, isUrduSubjectId(state.qrSubjectId));
        attachSwipeableFlashcardShared(
          document.getElementById('webQrSwipeShell'),
          () => {
            state.qrCardFlipped = !state.qrCardFlipped;
            const cardEl = document.getElementById('webQrFlipCard');
            if (cardEl) {
              cardEl.classList.toggle('flipped', state.qrCardFlipped);
              const cid = cardEl.dataset.cardId || '';
              if (cid && state.qrCardFlipped) recordSeenItem(`fc_${state.qrSubjectId}`, cid);
            }
          },
          () => document.querySelector<HTMLButtonElement>('[data-web-qr-rate="revise"]')?.click(),
          () => document.querySelector<HTMLButtonElement>('[data-web-qr-rate="known"]')?.click(),
        );
        deckArea.querySelectorAll<HTMLButtonElement>('[data-delete-snap-card]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const delId = btn.dataset.deleteSnapCard || '';
            state.customFlashcards = state.customFlashcards.filter((c) => c.id !== delId);
            saveCustomSnapFlashcards(state.customFlashcards);
            renderApp();
          });
        });
        document.getElementById('btnQrListenCard')?.addEventListener('click', () => {
          if (state.ttsPlaying && state.ttsActiveSource === 'flashcard') {
            stopSpeechReadAloud();
            return;
          }
          const card = nextCards[state.qrCardIdx] || nextCards[0];
          if (card) {
            const lang = isUrduSubjectId(state.qrSubjectId) ? 'ur-PK' : useEnglishFor(state.qrSubjectId) ? 'en-IN' : 'hi-IN';
            speakTextOffline(`${card.front}. ${card.back}`, lang, 'flashcard');
          }
        });
        document.getElementById('btnQrCycleTtsSpeed')?.addEventListener('click', () => {
          const rates = [0.85, 1.0, 1.25, 1.5];
          const idx = rates.findIndex((r) => Math.abs(r - state.settings.ttsSpeechRate) < 0.05);
          setTtsSpeechRate(rates[(idx + 1) % rates.length]);
        });
      } else {
        const pos = qrFcSearchInput.selectionStart ?? val.length;
        renderApp();
        const ref = document.getElementById('inputQrFcSearch') as HTMLInputElement | null;
        if (ref) {
          ref.focus({ preventScroll: true });
          try {
            ref.setSelectionRange(pos, pos);
          } catch {
            // ignore
          }
        }
      }
    });
  }

  // 1-Page Exam-Morning Last-Hour Sheet A4 Print / PDF Export
  document.getElementById('btnPrintLastHourSheet')?.addEventListener('click', () => {
    const fullSub = state.subjectCache.get(state.qrSubjectId);
    if (!fullSub) return;
    const isUr = isUrduSubjectId(state.qrSubjectId);
    const useEn = useEnglishFor(state.qrSubjectId);
    const digests = buildLastHourSubjectDigest(fullSub.chapters, useEn);
    const subLabel = formatSubjectDisplayName(fullSub);
    const printableHtml = buildLastHourA4PrintHtml(subLabel, digests, state.settings.studyMedium === 'en', isUr);
    const bridge = getNativeBridge();
    if (bridge && typeof bridge.saveSilentPdf === 'function') {
      try {
        bridge.saveSilentPdf(printableHtml, `AbhyasOS_LastHour_${state.qrSubjectId}.pdf`);
        return;
      } catch {
        // fall through to window.print
      }
    }
    const host = document.getElementById('printPaperHost');
    if (host) {
      host.innerHTML = printableHtml.replace(/^[\s\S]*?<body[^>]*>/i, '').replace(/<\/body>[\s\S]*$/i, '');
      document.body.classList.add('printing-test-paper');
      const cleanup = () => {
        document.body.classList.remove('printing-test-paper');
        window.removeEventListener('afterprint', cleanup);
      };
      window.addEventListener('afterprint', cleanup);
      window.setTimeout(() => {
        triggerNativeOrBrowserPrint(`AbhyasOS_LastHour_${state.qrSubjectId}`);
        window.setTimeout(cleanup, 1200);
      }, 80);
    }
  });

  document.querySelectorAll<HTMLButtonElement>('[data-dash-act]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const act = btn.dataset.dashAct;
      const bSub = state.subjectsIndex.find((s) => s.id === state.builderSubjectId);
      if (act === 'toggle-medium') {
        state.settings.studyMedium = state.settings.studyMedium === 'en' ? 'hi' : 'en';
        saveSettings(state.settings);
        renderApp();
      } else if (act === 'open-share-apk') {
        state.shareApkStatusText = '';
        state.shareApkModalOpen = true;
        renderApp();
      } else if (act === 'ch-select-all') {
        state.builderSelectedChapters.clear();
        (bSub?.chapterSummaries || []).forEach((c) => state.builderSelectedChapters.add(c.id));
        renderApp();
      } else if (act === 'ch-select-weak') {
        state.builderSelectedChapters.clear();
        Object.values(state.analytics.chapterStats || {}).forEach((st) => {
          if (st.subjectId === state.builderSubjectId && st.total > 0 && st.correct / st.total < 0.75) {
            state.builderSelectedChapters.add(st.chapterId);
          }
        });
        if (state.builderSelectedChapters.size === 0 && bSub) {
          bSub.chapterSummaries.slice(0, 3).forEach((c) => state.builderSelectedChapters.add(c.id));
        }
        renderApp();
      } else if (act === 'ch-clear') {
        state.builderSelectedChapters.clear();
        renderApp();
      } else if (act === 'apply-board-preset') {
        const bp = getBoardBlueprint(state.builderSubjectId);
        state.builderMcqCount = bp.mcqTotal;
        state.builderShortCount = bp.shortTotal;
        state.builderLongCount = bp.longTotal;
        state.builderDurationMin = bp.durationMin;
        state.builderSelectedChapters.clear();
        renderApp();
      } else if (act === 'start-custom-test') {
        const bp = getBoardBlueprint(state.builderSubjectId);
        const matchesOfficial =
          state.builderMcqCount >= bp.mcqTotal && state.builderSelectedChapters.size === 0;
        await startCustomTest(
          state.builderSubjectId,
          Array.from(state.builderSelectedChapters),
          state.builderMcqCount,
          state.builderShortCount,
          state.builderLongCount,
          state.builderDurationMin,
          matchesOfficial,
          undefined,
          state.builderDifficulty,
          state.builderPracticeMode,
        );
      } else if (act === 'export-custom-pdf') {
        const bp = getBoardBlueprint(state.builderSubjectId);
        const matchesOfficial =
          state.builderMcqCount >= bp.mcqTotal && state.builderSelectedChapters.size === 0;
        const session = await buildQuestionPoolSession(
          state.builderSubjectId,
          Array.from(state.builderSelectedChapters),
          state.builderMcqCount,
          state.builderShortCount,
          state.builderLongCount,
          state.builderDurationMin,
          matchesOfficial,
          state.builderDifficulty,
          state.builderPracticeMode,
        );
        printTestSessionAsA4Paper(session);
      } else if (act === 'launch-official-latest') {
        const paperId = btn.dataset.paperId || 'bseb-biology-2026';
        await ensureModelPapersLoaded();
        await startModelPaper(paperId);
      } else if (act === 'browse-official-sets') {
        state.testHubSubjectId = state.boardSubId || 'biology';
        state.testHubSubTab = 'models';
        state.testHubSelectedChapters.clear();
        state.activeTest = null;
        state.tab = 'tests';
        await ensureModelPapersLoaded();
        renderApp();
      } else if (act === 'launch-pyq-vvi') {
        const subId = btn.dataset.sub || state.boardSubId || 'biology';
        await startCustomTest(subId, [], 30, 8, 3, 45, false, undefined, 'vvi', 'instant');
      } else if (act === 'launch-pyq-unique') {
        const subId = btn.dataset.sub || state.boardSubId || 'biology';
        await startCustomTest(subId, [], 35, 6, 2, 45, false, undefined, 'ncert', 'instant');
      } else if (act === 'launch-expected-2027') {
        const subId = btn.dataset.sub || state.boardSubId || 'biology';
        await ensureModelPapersLoaded();
        await startModelPaper(`bseb-${subId}-2027`);
      } else if (act === 'quick-2026') {
        await startModelPaper('bseb-biology-2027');
      } else if (act === 'resume-test' && state.analytics.resumableTest) {
        state.activeTest = state.analytics.resumableTest;
        state.cbtChoiceNotice = '';
        state.activeSection = 'A';
        state.tab = 'tests';
        startCbtTimer();
        renderApp();
      } else if (act === 'discard-resume') {
        state.analytics.resumableTest = null;
        persistAnalytics();
        renderApp();
      }
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-open-notes-sub]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const subId = btn.dataset.openNotesSub || 'biology';
      const chId = Number(btn.dataset.openNotesCh || 1);
      state.activeSubjectId = subId;
      state.activeChapterId = chId;
      state.activeScope = 'single';
      state.notesViewMode = 'reader';
      state.notesFullScreen = false;
      const loaded = await ensureSubjectLoaded(subId);
      const foundCh = loaded.chapters.find((c) => c.id === chId);
      if (foundCh) state.activeUnitId = foundCh.unitId;
      state.tab = 'notes';
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-open-rev-sub]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const subId = btn.dataset.openRevSub || 'biology';
      const chId = Number(btn.dataset.openRevCh || 1);
      state.qrSubjectId = subId;
      state.qrChapterId = chId;
      state.qrMode = 'rapid_sheet';
      state.activeTest = null;
      warmRevisionAssets(subId);
      await ensureSubjectLoaded(subId);
      state.tab = 'revision';
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-quick-model-sub]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const subId = btn.dataset.quickModelSub || 'biology';
      state.testHubSubjectId = subId;
      state.testHubPanel = 'series';
      state.testHubSubTab = 'setup2027';
      state.testHubSelectedChapters.clear();
      state.activeTest = null;
      state.tab = 'tests';
      await ensureModelPapersLoaded();
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-practice-sub]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const subId = btn.dataset.practiceSub || 'biology';
      const chId = Number(btn.dataset.practiceCh || 1);
      await startCustomTest(subId, [chId], 20, 5, 2, 35, false, undefined, 'vvi', 'instant');
    });
  });
}
