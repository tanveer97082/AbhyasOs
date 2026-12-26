import type { AppState } from '../../main';
import type { NativeAndroidBridge } from '../../services/nativeBridge';
import type {
  ActiveTestSession,
  ChapterModel,
  CustomSnapFlashcard,
  DifficultyMode,
  McqItem,
  PracticeMode,
  PrintState,
  PyqFilterMode,
  StoredSettings,
  SubjectFull,
} from '@shared/types/appTypes';
import type { AppFeatureId } from '../../services/featureControlService';
import type { ChapterTopicSection } from '../topicRecallHelpers';
import type { NotesContentBuildersDeps } from '../notesContentBuilders';
import type { StudyToolModalsDeps } from '../studyToolModals';
import type { QrFlashcard } from '../revisionBuilders';
import { scheduleSpacedCard } from '@shared/data/examMasteryTools';
import { filterItemsByTopicScope } from '@shared/data/topicTaxonomyTools';
import { matchesPyqFilter } from '@shared/utils/bsebBlueprint';
import { isUrduSubjectId } from '@shared/utils/subjectScopeShared';
import { attachSwipeableFlashcardShared } from '@shared/utils/revisionUiShared';
import { saveQuickRevState } from '../revisionPage';

let activeReplaceSlotId: string | null = null;

export interface NotesAndToolsEventsDeps {
  state: AppState;
  ui: (_en: string, _hi: string) => string;
  renderApp: () => void;
  rerenderPreservingScroll: (_selector: string) => void;
  ensureSubjectLoaded: (_subjectId: string) => Promise<SubjectFull>;
  getSelectedChapters: (_sub: SubjectFull) => ChapterModel[];
  isUrduSubjectId: (_subjectId: string) => boolean;
  useEnglishFor: (_subjectId: string) => boolean;
  notesContentBuildersDeps: () => NotesContentBuildersDeps;
  setChapterCompleted: (_subjectId: string, _chapterId: number, _done: boolean) => void;
  toggleChapterCompleted: (_subjectId: string, _chapterId: number) => boolean;
  stopTopicRecallTimer: () => void;
  openTopicRecallGate: (_sub: SubjectFull, _ch: ChapterModel, _topic: ChapterTopicSection, _totalTopics: number) => void;
  logTopicRecallOutcome: (_subjectId: string, _chapterId: number, _topicTitle: string, _mcq: McqItem, _ok: boolean) => void;
  startTopicRecallCountdown: () => void;
  completeTopicRecallAndAdvance: () => void;
  openNotesHierarchySheet: (_opts?: { lockedSubject?: boolean; returnToPdfBuilder?: boolean }) => void;
  isFeatureActive: (_featureId: AppFeatureId) => boolean;
  triggerNativeOrBrowserPrint: (_jobName?: string) => void;
  triggerDirectNotesPdfDownload: () => void;
  triggerShareNotesPdf: () => Promise<void>;
  getStudyToolModalsModule: () => typeof import('../studyToolModals') | null;
  studyToolModalsDeps: () => StudyToolModalsDeps;
  recordSeenItem: (_scope: string, _id: string) => void;
  buildActiveChapterNotesSpeechText: () => string;
  speakTextOffline: (_text: string, _lang: string, _source: AppState['ttsActiveSource']) => void;
  stopSpeechReadAloud: (_skipRender?: boolean) => void;
  setTtsSpeechRate: (_rate: number) => void;
  stopFocusTimerInterval: () => void;
  startFocusCountdown: (_subjectId: string, _chapterId: number, _chapterTitle: string) => void;
  logChapterFocusSession: (_autoCompleted: boolean) => void;
  persistFocusTrackerStore: () => void;
  openChapterQuiz: (_subjectId: string, _chapterId: number, _asModal: boolean) => Promise<void>;
  openFormulaPocketSheet: (_subjectId: string, _unitId?: string) => Promise<void>;
  getNativeBridge: () => NativeAndroidBridge | undefined;
  containsUrduScript: (_text: string) => boolean;
  triggerCompletionPop: (_label: string) => void;
  buildWebMultiChapterFlashcards: (_subjectId: string, _chapters: ChapterModel[], _selectedTopic: string) => QrFlashcard[];
  getQrActiveChapters: (_fullSub?: SubjectFull) => ChapterModel[];
  toggleChapterPodcast: (_subjectId: string, _chapter?: ChapterModel) => void;
  playChapterPodcastAt: (_index: number) => void;
  stopChapterPodcast: (_skipRender?: boolean) => void;
  setChapterPodcastSpeed: (_speed: 1 | 1.25 | 1.5) => void;
  recordQuickRevMistake: (_subjectId: string, _chapterId: number, _m: McqItem) => void;
  clearWebChapterSearchMarks: () => void;
  applyWebChapterSearch: (_rawQuery: string, _stepDir: number) => void;
  clearInProgressNote: (_subjectId: string, _chapterId: number) => void;
  warmRevisionAssets: (_subjectId: string) => void;
  clearInProgressRevision: () => void;
  launchLayeredTargetPractice: (
    _subjectId: string,
    _chapterIds: number[],
    _topicIds?: string[],
    _subTopicIds?: string[],
  ) => Promise<void>;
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
  getDailyProgressToday: () => { chaptersDone: string[]; cardsReviewed: number; testsDone: number };
  recordTodayStudyActivity: () => void;
  saveBookmarks: (_list: AppState['bookmarks']) => void;
  saveCustomSnapFlashcards: (_cards: AppState['customFlashcards']) => void;
  savePrintState: (_p: PrintState) => void;
  saveSettings: (_s: StoredSettings) => void;
}

export function bindNotesAndToolsEvents(deps: NotesAndToolsEventsDeps): void {
  const {
    state,
    ui,
    renderApp,
    rerenderPreservingScroll,
    ensureSubjectLoaded,
    getSelectedChapters,
    useEnglishFor,
    notesContentBuildersDeps,
    setChapterCompleted,
    toggleChapterCompleted,
    stopTopicRecallTimer,
    openTopicRecallGate,
    logTopicRecallOutcome,
    startTopicRecallCountdown,
    completeTopicRecallAndAdvance,
    openNotesHierarchySheet,
    isFeatureActive,
    triggerNativeOrBrowserPrint,
    triggerDirectNotesPdfDownload,
    triggerShareNotesPdf,
    getStudyToolModalsModule,
    studyToolModalsDeps,
    recordSeenItem,
    buildActiveChapterNotesSpeechText,
    speakTextOffline,
    stopSpeechReadAloud,
    setTtsSpeechRate,
    stopFocusTimerInterval,
    startFocusCountdown,
    logChapterFocusSession,
    persistFocusTrackerStore,
    openChapterQuiz,
    openFormulaPocketSheet,
    getNativeBridge,
    containsUrduScript,
    triggerCompletionPop,
    buildWebMultiChapterFlashcards,
    getQrActiveChapters,
    toggleChapterPodcast,
    playChapterPodcastAt,
    stopChapterPodcast,
    setChapterPodcastSpeed,
    recordQuickRevMistake,
    clearWebChapterSearchMarks,
    applyWebChapterSearch,
    clearInProgressNote,
    warmRevisionAssets,
    clearInProgressRevision,
    launchLayeredTargetPractice,
    getDailyProgressToday,
    recordTodayStudyActivity,
    saveBookmarks,
    saveCustomSnapFlashcards,
    savePrintState,
    saveSettings,
  } = deps;

  // Progressive A4 Notes Hierarchy Navigation (Subjects -> Units Accordion -> Reader + Full-Screen)
  document.querySelectorAll<HTMLButtonElement>('[data-notes-pick-subject]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const subId = btn.dataset.notesPickSubject || 'biology';
      state.activeSubjectId = subId;
      state.activeSelectedTopicIds.clear();
      state.activeSelectedSubTopicIds.clear();
      state.notesViewMode = 'units';
      state.notesExpandedUnits.clear();
      state.notesFullScreen = false;
      renderApp();
      document.getElementById('mainViewport')?.scrollTo(0, 0);
    });
  });
  document.getElementById('btnNotesBackToSubjects')?.addEventListener('click', () => {
    state.notesViewMode = 'subjects';
    state.notesFullScreen = false;
    renderApp();
  });
  document.getElementById('btnNotesBackToUnits')?.addEventListener('click', () => {
    stopTopicRecallTimer();
    state.topicRecallGate = null;
    state.notesViewMode = 'units';
    state.notesFullScreen = false;
    state.inlinePrintBarOpen = false;
    state.chapterSearchOpen = false;
    state.notesToolsDrawerOpen = false;
    renderApp();
  });
  document.getElementById('btnToggleTopicReaderMode')?.addEventListener('click', () => {
    state.notesTopicMode = !state.notesTopicMode;
    renderApp();
    document.getElementById('mainViewport')?.scrollTo(0, 0);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-select-topic-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.notesActiveTopicIdx = Math.max(0, Number(btn.dataset.selectTopicIdx || 0));
      renderApp();
      document.getElementById('mainViewport')?.scrollTo(0, 0);
    });
  });
  document.getElementById('btnPrevTopicStep')?.addEventListener('click', () => {
    state.notesActiveTopicIdx = Math.max(0, state.notesActiveTopicIdx - 1);
    renderApp();
    document.getElementById('mainViewport')?.scrollTo(0, 0);
  });
  document.getElementById('btnNextTopicRecallGate')?.addEventListener('click', () => {
    void (async () => {
      const sub = state.subjectCache.get(state.activeSubjectId);
      if (!sub) return;
      const scopeChapters = getSelectedChapters(sub);
      const ch = scopeChapters.find((c) => c.id === state.activeChapterId) || scopeChapters[0] || sub.chapters[0];
      if (!ch) return;
      const isUrdu = isUrduSubjectId(sub.id);
      const useEn = useEnglishFor(sub.id);
      const { extractChapterTopics } = await import('../notesContentBuilders');
      const topics = extractChapterTopics(notesContentBuildersDeps(), ch, isUrdu, useEn).map((t, i) => ({
        ...t,
        index: i,
        chapterId: ch.id,
      }));
      const idx = Math.max(0, Math.min(state.notesActiveTopicIdx, topics.length - 1));
      const activeTopic = topics[idx];
      if (!activeTopic) return;
      const passedKey = `${sub.id}:${ch.id}:${idx}`;
      if (state.notesPassedTopicKeys.has(passedKey)) {
        if (idx < topics.length - 1) {
          state.notesActiveTopicIdx = idx + 1;
          renderApp();
          document.getElementById('mainViewport')?.scrollTo(0, 0);
        } else {
          setChapterCompleted(sub.id, ch.id, true);
          renderApp();
        }
        return;
      }
      openTopicRecallGate(sub, ch, activeTopic, topics.length);
    })();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-recall-opt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const gate = state.topicRecallGate;
      if (!gate || gate.selectedOpt !== null || gate.timedOut) return;
      stopTopicRecallTimer();
      const chosen = Number(btn.dataset.recallOpt || 0);
      gate.selectedOpt = chosen;
      const cur = gate.questions[gate.currentIndex];
      const ok = Boolean(cur && chosen === cur.mcq.correctIndex);
      if (ok) gate.correctCount += 1;
      else gate.missedCount += 1;
      if (cur) {
        logTopicRecallOutcome(gate.subjectId, gate.chapterId, gate.topicTitle, cur.mcq, ok);
      }
      renderApp();
    });
  });
  document.getElementById('btnRecallNextStep')?.addEventListener('click', () => {
    const gate = state.topicRecallGate;
    if (!gate) return;
    if (gate.currentIndex < gate.questions.length - 1) {
      gate.currentIndex += 1;
      gate.selectedOpt = null;
      gate.timedOut = false;
      gate.remainingSec = gate.questions[gate.currentIndex].timeLimitSec;
      renderApp();
      startTopicRecallCountdown();
    } else {
      completeTopicRecallAndAdvance();
    }
  });
  document.getElementById('btnRecallSkipToTopic')?.addEventListener('click', () => {
    completeTopicRecallAndAdvance();
  });
  document.getElementById('btnRecallCloseOnly')?.addEventListener('click', () => {
    stopTopicRecallTimer();
    state.topicRecallGate = null;
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-toggle-notes-unit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const uid = btn.dataset.toggleNotesUnit || '';
      if (state.notesExpandedUnits.has(uid)) state.notesExpandedUnits.delete(uid);
      else state.notesExpandedUnits.add(uid);
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-switch-reader-chapter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextChId = Number(btn.dataset.switchReaderChapter || 1);
      const nextUnitId = btn.dataset.switchReaderUnit || state.activeUnitId;
      stopTopicRecallTimer();
      state.topicRecallGate = null;
      state.activeChapterId = nextChId;
      state.activeUnitId = nextUnitId;
      state.notesActiveTopicIdx = 0;
      state.notesTopicMode = true;
      renderApp();
      document.getElementById('mainViewport')?.scrollTo(0, 0);
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-open-notes-unit]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const uid = btn.dataset.openNotesUnit || '';
      const loaded = await ensureSubjectLoaded(state.activeSubjectId);
      const unitObj = loaded.units.find((u) => u.id === uid);
      state.activeUnitId = uid;
      state.activeScope = 'unit';
      if (unitObj && unitObj.chapterIds.length > 0) {
        state.activeChapterId = unitObj.chapterIds[0];
      }
      state.notesTopicMode = true;
      state.notesActiveTopicIdx = 0;
      state.notesPrintFriendly = false;
      state.activeSelectedTopicIds.clear();
      state.activeSelectedSubTopicIds.clear();
      state.notesViewMode = 'reader';
      renderApp();
      document.getElementById('mainViewport')?.scrollTo(0, 0);
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-open-notes-chapter]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      state.activeChapterId = Number(btn.dataset.openNotesChapter || 1);
      state.activeUnitId = btn.dataset.openNotesChapterUnit || state.activeUnitId;
      state.activeScope = 'single';
      state.notesTopicMode = true;
      state.notesActiveTopicIdx = 0;
      state.notesPrintFriendly = false;
      state.notesToolsDrawerOpen = false;
      state.activeSelectedTopicIds.clear();
      state.activeSelectedSubTopicIds.clear();
      state.notesViewMode = 'reader';
      await ensureSubjectLoaded(state.activeSubjectId);
      renderApp();
      document.getElementById('mainViewport')?.scrollTo(0, 0);
    });
  });
  document.getElementById('btnNotesOpenFullBook')?.addEventListener('click', async () => {
    const loaded = await ensureSubjectLoaded(state.activeSubjectId);
    state.activeScope = 'book';
    if (loaded.chapters[0]) {
      state.activeChapterId = loaded.chapters[0].id;
      state.activeUnitId = loaded.chapters[0].unitId;
    }
    state.notesTopicMode = true;
    state.notesActiveTopicIdx = 0;
    state.notesPrintFriendly = false;
    state.activeSelectedTopicIds.clear();
    state.activeSelectedSubTopicIds.clear();
    state.notesViewMode = 'reader';
    renderApp();
    document.getElementById('mainViewport')?.scrollTo(0, 0);
  });
  document.getElementById('btnClearNotesTopicFilter')?.addEventListener('click', () => {
    state.activeSelectedTopicIds.clear();
    state.activeSelectedSubTopicIds.clear();
    renderApp();
  });
  document.getElementById('btnOpenNotesHierarchyPicker')?.addEventListener('click', () => {
    openNotesHierarchySheet({ lockedSubject: true, returnToPdfBuilder: false });
  });
  const openNotesPdfBuilder = () => {
    if (!isFeatureActive('print_export')) return;
    state.navDrawerOpen = false;
    const subSum = state.subjectsIndex.find((s) => s.id === state.activeSubjectId);
    if (subSum) {
      const validIds = new Set(subSum.units.map((u) => u.id));
      state.pdfBuilderUnitIds = new Set(Array.from(state.pdfBuilderUnitIds).filter((id) => validIds.has(id)));
      if (state.pdfBuilderUnitIds.size === 0 && subSum.units[0]) {
        state.pdfBuilderUnitIds.add(subSum.units[0].id);
      }
    }
    state.printModalOpen = true;
    renderApp();
  };
  document.getElementById('btnOpenNotesPdfBuilder')?.addEventListener('click', openNotesPdfBuilder);
  document.getElementById('btnDrawerPrint')?.addEventListener('click', openNotesPdfBuilder);
  document.getElementById('btnDashPrintStudio')?.addEventListener('click', openNotesPdfBuilder);
  document.getElementById('btnReaderPrintStudio')?.addEventListener('click', openNotesPdfBuilder);
  document.getElementById('btnToggleNotesFullScreen')?.addEventListener('click', () => {
    state.notesFullScreen = !state.notesFullScreen;
    if (state.notesFullScreen) state.notesPrintFriendly = false;
    state.inlinePrintBarOpen = false;
    renderApp();
  });
  document.getElementById('btnExitNotesFullScreen')?.addEventListener('click', () => {
    state.notesFullScreen = false;
    renderApp();
  });
  document.getElementById('btnTogglePrintFriendly')?.addEventListener('click', () => {
    state.notesPrintFriendly = !state.notesPrintFriendly;
    if (state.notesPrintFriendly) {
      state.notesFullScreen = false;
      state.inlinePrintBarOpen = false;
      state.chapterSearchOpen = false;
    }
    renderApp();
    document.getElementById('mainViewport')?.scrollTo(0, 0);
  });
  document.getElementById('btnExitPrintFriendly')?.addEventListener('click', () => {
    state.notesPrintFriendly = false;
    renderApp();
  });
  document.getElementById('btnPrintFriendlyNow')?.addEventListener('click', () => {
    triggerNativeOrBrowserPrint(`AbhyasOS_${state.activeSubjectId}_Ch${state.activeChapterId}_A4`);
  });

  document.getElementById('btnToggleInlinePrint')?.addEventListener('click', () => {
    state.inlinePrintBarOpen = !state.inlinePrintBarOpen;
    renderApp();
  });
  const openChapterFlashcardsDeck = () => {
    state.chapterFlashcardsOpen = true;
    state.chapterFlashcardsIdx = 0;
    state.chapterFlashcardsFlipped = false;
    state.chapterFlashcardsFilter = 'all';
    renderApp();
  };
  document.getElementById('btnOpenChapterFlashcards')?.addEventListener('click', openChapterFlashcardsDeck);
  document.querySelectorAll<HTMLButtonElement>('[data-open-chapter-flashcards]').forEach((btn) => {
    btn.addEventListener('click', openChapterFlashcardsDeck);
  });
  document.getElementById('btnQuickDownloadPdf')?.addEventListener('click', () => {
    if (!isFeatureActive('quick_pdf_export')) return;
    triggerDirectNotesPdfDownload();
  });
  document.getElementById('btnQuickSharePdf')?.addEventListener('click', () => {
    void triggerShareNotesPdf();
  });

  // Reusable Pointer/Touch Swipe + Tap-to-Flip helper for Flashcard decks (shared with Portal)
  const attachSwipeableFlashcard = attachSwipeableFlashcardShared;

  // Chapter Terminology Swipeable Flashcard Modal events
  const rateActiveChapterFlashcard = (status: 'known' | 'revise') => {
    const mod = getStudyToolModalsModule();
    if (!mod) return;
    const depsModal = studyToolModalsDeps();
    const { sub, chapter, filteredCards } = mod.getFilteredChapterFlashcards(depsModal);
    const cur = filteredCards[state.chapterFlashcardsIdx];
    if (cur && sub && chapter) {
      state.chapterFlashcardsSessionRatings[cur.id] = status;
      state.quickRev.cardMastery[cur.id] = scheduleSpacedCard(state.quickRev.cardMastery[cur.id], status, {
        subjectId: sub.id,
        chapterId: chapter.id,
        front: cur.term,
        back: cur.definition,
        tag: cur.tag,
        topic: chapter.titleHindi,
      });
      const dp = getDailyProgressToday();
      dp.cardsReviewed += 1;
      saveQuickRevState(state.quickRev);
      recordTodayStudyActivity();
    }
    state.chapterFlashcardsFlipped = false;
    if (state.chapterFlashcardsFilter === 'all') {
      state.chapterFlashcardsIdx += 1;
    } else {
      const nextLen = mod.getFilteredChapterFlashcards(depsModal).filteredCards.length;
      if (state.chapterFlashcardsIdx >= nextLen) state.chapterFlashcardsIdx = Math.max(0, nextLen);
    }
    renderApp();
  };

  document.getElementById('btnCloseChapterFlashcards')?.addEventListener('click', () => {
    state.chapterFlashcardsOpen = false;
    renderApp();
  });
  document.getElementById('chapterFlashcardsBackdrop')?.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).id === 'chapterFlashcardsBackdrop') {
      state.chapterFlashcardsOpen = false;
      renderApp();
    }
  });
  document.querySelectorAll<HTMLButtonElement>('[data-ch-fc-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.chapterFlashcardsFilter = (btn.dataset.chFcFilter as 'all' | 'revise' | 'known') || 'all';
      state.chapterFlashcardsIdx = 0;
      state.chapterFlashcardsFlipped = false;
      renderApp();
    });
  });
  document.getElementById('btnChFcShuffle')?.addEventListener('click', () => {
    state.chapterFlashcardsShuffleSeed = Date.now();
    state.chapterFlashcardsIdx = 0;
    state.chapterFlashcardsFlipped = false;
    renderApp();
  });
  document.getElementById('btnChFcPracticeMissed')?.addEventListener('click', () => {
    state.chapterFlashcardsFilter = 'revise';
    state.chapterFlashcardsIdx = 0;
    state.chapterFlashcardsFlipped = false;
    renderApp();
  });
  document.getElementById('btnChFcRestartAll')?.addEventListener('click', () => {
    state.chapterFlashcardsFilter = 'all';
    state.chapterFlashcardsIdx = 0;
    state.chapterFlashcardsFlipped = false;
    renderApp();
  });
  document.getElementById('btnChFcFlip')?.addEventListener('click', () => {
    state.chapterFlashcardsFlipped = !state.chapterFlashcardsFlipped;
    document.getElementById('chFcFlipCard')?.classList.toggle('flipped', state.chapterFlashcardsFlipped);
  });
  document.getElementById('btnChFcMarkKnown')?.addEventListener('click', () => {
    const shell = document.getElementById('chFcSwipeShell');
    if (shell) {
      shell.classList.add('fly-right');
      window.setTimeout(() => rateActiveChapterFlashcard('known'), 170);
    } else {
      rateActiveChapterFlashcard('known');
    }
  });
  document.getElementById('btnChFcMarkRevise')?.addEventListener('click', () => {
    const shell = document.getElementById('chFcSwipeShell');
    if (shell) {
      shell.classList.add('fly-left');
      window.setTimeout(() => rateActiveChapterFlashcard('revise'), 170);
    } else {
      rateActiveChapterFlashcard('revise');
    }
  });
  attachSwipeableFlashcard(
    document.getElementById('chFcSwipeShell'),
    () => {
      state.chapterFlashcardsFlipped = !state.chapterFlashcardsFlipped;
      document.getElementById('chFcFlipCard')?.classList.toggle('flipped', state.chapterFlashcardsFlipped);
    },
    () => rateActiveChapterFlashcard('revise'),
    () => rateActiveChapterFlashcard('known'),
  );
  // Swipeable gesture wiring for Quick Revision Flashcards & Due Queue
  const triggerQrSwipeRate = (status: 'known' | 'revise') => {
    const btn = document.querySelector<HTMLButtonElement>(`[data-web-qr-rate="${status}"]`);
    if (btn) btn.click();
  };
  attachSwipeableFlashcard(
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
    () => triggerQrSwipeRate('revise'),
    () => triggerQrSwipeRate('known'),
  );
  const triggerDueSwipeRate = (status: 'known' | 'revise') => {
    const btn = document.querySelector<HTMLButtonElement>(`[data-due-rate="${status}"]`);
    if (btn) btn.click();
  };
  attachSwipeableFlashcard(
    document.getElementById('webQrDueSwipeShell'),
    () => {
      state.qrDueFlipped = !state.qrDueFlipped;
      document.getElementById('webQrDueFlipCard')?.classList.toggle('flipped', state.qrDueFlipped);
    },
    () => triggerDueSwipeRate('revise'),
    () => triggerDueSwipeRate('known'),
  );

  // Inline Print Control Bar quick steppers & section toggles
  document.getElementById('btnInlineFontMinus')?.addEventListener('click', () => {
    state.print.fontSizePx = Math.max(8.5, Number((state.print.fontSizePx - 0.5).toFixed(1)));
    savePrintState(state.print);
    renderApp();
  });
  document.getElementById('btnInlineFontPlus')?.addEventListener('click', () => {
    state.print.fontSizePx = Math.min(14.5, Number((state.print.fontSizePx + 0.5).toFixed(1)));
    savePrintState(state.print);
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-inline-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.inlineToggle;
      if (key === 'theory') state.print.includeTheory = !state.print.includeTheory;
      else if (key === 'diagrams') state.print.includeDiagrams = !state.print.includeDiagrams;
      else if (key === 'tables') state.print.includeTables = !state.print.includeTables;
      else if (key === 'vvi') state.print.includeVvi = !state.print.includeVvi;
      else if (key === 'expected2027') state.print.includeExpected2027 = !state.print.includeExpected2027;
      else if (key === 'pyqs') {
        const currentlyOn = state.print.includeObjectivePyqs || state.print.includeShortPyqs || state.print.includeLongPyqs;
        const nextOn = !currentlyOn;
        state.print.includeObjectivePyqs = nextOn;
        state.print.includeShortPyqs = nextOn;
        state.print.includeLongPyqs = nextOn;
      } else if (key === 'hideAns') state.print.hideAnswers = !state.print.hideAnswers;
      savePrintState(state.print);
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-notes-jump]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.notesJump || 'theory';
      const selector =
        target === 'tables'
          ? '.a4-sheet table, .a4-sheet .diagram-slot, .a4-sheet svg'
          : target === 'pyqs'
            ? '.a4-sheet .pyq-section-title, .a4-sheet .mcq-compact'
            : '.a4-sheet .ch-banner, .a4-sheet .notes-body-source';
      const el = document.querySelector(selector);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  // Notes Offline Audio Player, Formula Pocket Sheet & Snap-to-Flashcard triggers
  document.getElementById('btnToggleNotesAudio')?.addEventListener('click', () => {
    if (state.ttsPlaying && state.ttsActiveSource === 'notes') {
      stopSpeechReadAloud();
      return;
    }
    state.notesAudioBarOpen = !state.notesAudioBarOpen;
    if (state.notesAudioBarOpen) {
      const txt = buildActiveChapterNotesSpeechText();
      if (txt) {
        const lang = isUrduSubjectId(state.activeSubjectId) ? 'ur-PK' : useEnglishFor(state.activeSubjectId) ? 'en-IN' : 'hi-IN';
        speakTextOffline(txt, lang, 'notes');
        return;
      }
    }
    renderApp();
  });
  document.getElementById('btnNotesTtsPlayStop')?.addEventListener('click', () => {
    if (state.ttsPlaying && state.ttsActiveSource === 'notes') {
      stopSpeechReadAloud();
      return;
    }
    const txt = buildActiveChapterNotesSpeechText();
    if (txt) {
      const lang = isUrduSubjectId(state.activeSubjectId) ? 'ur-PK' : useEnglishFor(state.activeSubjectId) ? 'en-IN' : 'hi-IN';
      speakTextOffline(txt, lang, 'notes');
    }
  });
  document.querySelectorAll<HTMLButtonElement>('[data-tts-rate]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rate = Number(btn.dataset.ttsRate || 1.0);
      setTtsSpeechRate(rate);
      if (state.ttsPlaying && state.ttsActiveSource === 'notes') {
        const txt = buildActiveChapterNotesSpeechText();
        const lang = isUrduSubjectId(state.activeSubjectId) ? 'ur-PK' : useEnglishFor(state.activeSubjectId) ? 'en-IN' : 'hi-IN';
        if (txt) speakTextOffline(txt, lang, 'notes');
      }
    });
  });

  document.getElementById('btnToggleNotesFocusTimer')?.addEventListener('click', () => {
    state.focusTimer.notesOpen = !state.focusTimer.notesOpen;
    renderApp();
  });

  document.getElementById('btnFocusStartPause')?.addEventListener('click', () => {
    const bar = document.querySelector<HTMLElement>('.focus-session-bar');
    const subId = bar?.dataset.focusSub || (state.tab === 'revision' ? state.qrSubjectId : state.activeSubjectId);
    const chId = Number(bar?.dataset.focusCh || (state.tab === 'revision' ? state.qrChapterId : state.activeChapterId) || 1);
    const title = bar?.dataset.focusTitle || `Ch ${chId}`;
    if (state.focusTimer.running) {
      stopFocusTimerInterval();
      renderApp();
    } else {
      startFocusCountdown(subId, chId, title);
    }
  });

  document.querySelectorAll<HTMLButtonElement>('[data-focus-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mins = Number(btn.dataset.focusPreset || 25);
      stopFocusTimerInterval();
      state.focusTimer.durationMin = mins;
      state.focusTimer.remainingSec = mins * 60;
      state.focusTimer.elapsedSec = 0;
      renderApp();
    });
  });

  document.getElementById('btnFocusReset')?.addEventListener('click', () => {
    stopFocusTimerInterval();
    state.focusTimer.remainingSec = state.focusTimer.durationMin * 60;
    state.focusTimer.elapsedSec = 0;
    renderApp();
  });

  document.getElementById('btnFocusLogNow')?.addEventListener('click', () => {
    logChapterFocusSession(false);
  });

  document.getElementById('btnFocusToggleLog')?.addEventListener('click', () => {
    state.focusTimer.logOpen = !state.focusTimer.logOpen;
    renderApp();
  });

  document.getElementById('btnFocusClearLog')?.addEventListener('click', () => {
    state.focusStore = { byChapter: {}, history: [] };
    persistFocusTrackerStore();
    renderApp();
  });

  document.getElementById('btnOpenChapterQuizNotes')?.addEventListener('click', () => {
    const chId = state.activeChapterId || Array.from(state.activeSelectedChapterIds)[0] || 1;
    void openChapterQuiz(state.activeSubjectId, chId, true);
  });

  document.querySelectorAll<HTMLButtonElement>('[data-start-chapter-quiz-ch]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const subId = btn.dataset.startChapterQuizSub || state.activeSubjectId;
      const chId = Number(btn.dataset.startChapterQuizCh || 1);
      void openChapterQuiz(subId, chId, true);
    });
  });

  const closeChapterQuizModal = () => {
    state.chapterQuizModalOpen = false;
    if (state.ttsActiveSource === 'chapter_quiz') stopSpeechReadAloud(true);
    renderApp();
  };
  document.getElementById('btnCloseChapterQuizModal')?.addEventListener('click', closeChapterQuizModal);
  document.getElementById('btnCloseChapterQuizBottom')?.addEventListener('click', closeChapterQuizModal);
  document.getElementById('chapterQuizBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeChapterQuizModal();
  });

  // Chapter Quiz events (cq-pick, cq-jump, cq-prev, cq-next, cq-finish, cq-retake, cq-next-ch, cq-filter, cq-listen) are handled via the unified delegated #app click listener.

  document.getElementById('btnOpenFormulaSheetNotes')?.addEventListener('click', () => {
    const candidate = ['physics', 'chemistry', 'biology', 'mathematics'].includes(state.activeSubjectId)
      ? state.activeSubjectId
      : 'physics';
    void openFormulaPocketSheet(candidate, 'all');
  });
  // btnOpenFormulaSheetQr is handled via the resilient delegated #app click listener.
  document.getElementById('btnCloseFormulaSheet')?.addEventListener('click', () => {
    state.formulaSheetModalOpen = false;
    if (state.ttsActiveSource === 'formula_sheet') stopSpeechReadAloud(true);
    renderApp();
  });
  document.getElementById('formulaSheetBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      state.formulaSheetModalOpen = false;
      if (state.ttsActiveSource === 'formula_sheet') stopSpeechReadAloud(true);
      renderApp();
    }
  });
  document.querySelectorAll<HTMLButtonElement>('[data-fp-sub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextSub = btn.dataset.fpSub || 'physics';
      void openFormulaPocketSheet(nextSub, 'all');
    });
  });
  document.getElementById('formulaSheetUnitSelect')?.addEventListener('change', (e) => {
    state.formulaSheetUnitId = (e.currentTarget as HTMLSelectElement).value || 'all';
    state.formulaSheetRevealed = {};
    renderApp();
  });
  document.getElementById('btnToggleFormulaHideRhs')?.addEventListener('click', () => {
    state.formulaSheetHideRhs = !state.formulaSheetHideRhs;
    state.formulaSheetRevealed = {};
    renderApp();
  });
  document.getElementById('btnFormulaHideAll')?.addEventListener('click', () => {
    state.formulaSheetRevealed = {};
    renderApp();
  });
  document.getElementById('btnFormulaRevealAll')?.addEventListener('click', () => {
    const mod = getStudyToolModalsModule();
    if (!mod) return;
    const data = mod.getActiveFormulaSheetData(studyToolModalsDeps());
    const allKeys: Record<string, boolean> = {};
    data.curated.forEach((c) => { allKeys[c.id] = true; });
    data.chapterSections.slice(0, data.curated.length ? 6 : 16).forEach((s) => {
      s.formulas.slice(0, data.curated.length ? 3 : 6).forEach((_, idx) => {
        allKeys[`ch-${data.subjectId}-${s.chapterId}-${idx}`] = true;
      });
    });
    state.formulaSheetRevealed = allKeys;
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-fp-reveal-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.fpRevealId || '';
      if (!key) return;
      state.formulaSheetRevealed[key] = !state.formulaSheetRevealed[key];
      renderApp();
    });
  });
  document.getElementById('btnListenFormulaSheet')?.addEventListener('click', () => {
    if (state.ttsPlaying && state.ttsActiveSource === 'formula_sheet') {
      stopSpeechReadAloud();
      return;
    }
    const mod = getStudyToolModalsModule();
    if (!mod) return;
    const data = mod.getActiveFormulaSheetData(studyToolModalsDeps());
    const curatedSpeech = data.curated.map((c) => `${data.useEn ? c.nameEn : c.nameHi}. ${c.speechText}`).join(' ');
    const extraSpeech = !curatedSpeech
      ? data.chapterSections.map((s) => `${s.title}. ${s.formulas.join('. ')}`).join('. ')
      : '';
    const speech = curatedSpeech || extraSpeech;
    const lang = isUrduSubjectId(data.subjectId) ? 'ur-PK' : data.useEn ? 'en-IN' : 'hi-IN';
    if (speech) speakTextOffline(speech, lang, 'formula_sheet');
  });
  document.getElementById('btnPrintFormulaPocketSheet')?.addEventListener('click', () => {
    const mod = getStudyToolModalsModule();
    if (!mod) return;
    const { subjectId, html } = mod.buildFormulaPocketPrintHtmlForState(studyToolModalsDeps());
    const bridge = getNativeBridge();
    if (bridge && typeof bridge.saveSilentPdf === 'function') {
      try {
        bridge.saveSilentPdf(html, `AbhyasOS_Formula_Sheet_${subjectId}.pdf`);
        return;
      } catch {
        // fallback to window.print
      }
    }
    const host = document.getElementById('printPaperHost');
    if (host) {
      host.innerHTML = html.replace(/^[\s\S]*?<body[^>]*>/i, '').replace(/<\/body>[\s\S]*$/i, '');
      document.body.classList.add('printing-test-paper');
      const cleanup = () => {
        document.body.classList.remove('printing-test-paper');
        window.removeEventListener('afterprint', cleanup);
      };
      window.addEventListener('afterprint', cleanup);
      window.setTimeout(() => {
        triggerNativeOrBrowserPrint(`AbhyasOS_Formula_Sheet_${subjectId}`);
        window.setTimeout(cleanup, 1200);
      }, 80);
    }
  });

  // Snap-to-Flashcard Modal triggers & OCR scanning
  const openSnapFlashcardModal = (subId: string, chId: number) => {
    state.snapFlashcardSubjectId = subId;
    state.snapFlashcardChapterId = chId || 1;
    state.snapFlashcardStatus = '';
    state.snapFlashcardModalOpen = true;
    renderApp();
  };
  document.getElementById('btnOpenSnapFlashcardNotes')?.addEventListener('click', () => {
    openSnapFlashcardModal(state.activeSubjectId, state.activeChapterId);
  });
  // btnOpenSnapFlashcardQr & btnOpenSnapFlashcardQrTop are handled via the resilient delegated #app click listener.
  const closeSnapFc = () => {
    state.snapFlashcardModalOpen = false;
    renderApp();
  };
  document.getElementById('btnCloseSnapFlashcard')?.addEventListener('click', closeSnapFc);
  document.getElementById('btnCancelSnapFlashcard')?.addEventListener('click', closeSnapFc);
  document.getElementById('snapFlashcardBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeSnapFc();
  });
  document.getElementById('snapFcSubjectSelect')?.addEventListener('change', (e) => {
    state.snapFlashcardSubjectId = (e.currentTarget as HTMLSelectElement).value;
    state.snapFlashcardChapterId = 1;
    renderApp();
  });
  document.getElementById('snapFcChapterSelect')?.addEventListener('change', (e) => {
    state.snapFlashcardChapterId = Number((e.currentTarget as HTMLSelectElement).value || 1);
  });
  document.getElementById('snapFcFrontInput')?.addEventListener('input', (e) => {
    state.snapFlashcardFront = (e.currentTarget as HTMLTextAreaElement).value;
  });
  document.getElementById('snapFcBackInput')?.addEventListener('input', (e) => {
    state.snapFlashcardBack = (e.currentTarget as HTMLTextAreaElement).value;
  });
  const snapWebOcrInput = document.getElementById('snapFlashcardWebOcrInput') as HTMLInputElement | null;
  if (snapWebOcrInput) {
    snapWebOcrInput.addEventListener('change', async () => {
      const file = snapWebOcrInput.files?.[0];
      if (!file) return;
      state.snapFlashcardStatus = ui('Scanning note photo...', 'नोट फ़ोटो स्कैन हो रही है...');
      renderApp();
      let found = '';
      try {
        const winAny = window as unknown as {
          TextDetector?: new () => { detect: (_src: ImageBitmap) => Promise<Array<{ rawValue?: string }>> };
        };
        if (typeof winAny.TextDetector === 'function' && typeof createImageBitmap === 'function') {
          const bmp = await createImageBitmap(file);
          const blocks = await new winAny.TextDetector().detect(bmp);
          found = blocks.map((b) => String(b.rawValue || '').trim()).filter(Boolean).join('\n').trim();
        }
      } catch {
        // fallback below
      }
      if (found) {
        const lines = found.split(/\n+/).map((l) => l.trim()).filter(Boolean);
        if (!state.snapFlashcardFront && lines.length >= 2) {
          state.snapFlashcardFront = lines[0].slice(0, 160);
          state.snapFlashcardBack = lines.slice(1).join('\n');
        } else {
          state.snapFlashcardBack = found;
        }
        state.snapFlashcardStatus = ui('✓ OCR text extracted! Tap Save Flashcard.', '✓ OCR टेक्स्ट स्कैन हो गया! अब सहेजें।');
      } else {
        state.snapFlashcardStatus = ui(
          `📷 Photo loaded (${file.name}). Full Hindi/English/Urdu OCR runs in the Android APK — or type your note below.`,
          `📷 फ़ोटो लोड हुई (${file.name})। पूर्ण हिंदी/English/उर्दू OCR Android APK में चलता है — या नीचे टेक्स्ट लिखें।`,
        );
      }
      renderApp();
    });
  }
  document.getElementById('btnSnapFcScanOcr')?.addEventListener('click', () => {
    const bridge = getNativeBridge();
    if (bridge && typeof bridge.captureAndRecognizeAnswer === 'function') {
      state.snapFlashcardStatus = ui('Opening OCR scanner (HI · EN · UR)...', 'OCR स्कैनर खुल रहा है (HI · EN · UR)...');
      renderApp();
      try {
        bridge.captureAndRecognizeAnswer('snap_flashcard');
        return;
      } catch {
        // fallback to file input
      }
    }
    if (snapWebOcrInput) {
      snapWebOcrInput.value = '';
      snapWebOcrInput.click();
    }
  });
  document.getElementById('btnSaveSnapFlashcard')?.addEventListener('click', () => {
    const front = state.snapFlashcardFront.trim();
    const back = state.snapFlashcardBack.trim();
    if (!front || !back) {
      state.snapFlashcardStatus = ui('Please fill both Front (Heading) and Back (Note/Answer).', 'कृपया सामने (शीर्षक) और पीछे (उत्तर/नोट) दोनों भरें।');
      renderApp();
      return;
    }
    const newCard: CustomSnapFlashcard = {
      id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      subjectId: state.snapFlashcardSubjectId,
      chapterId: state.snapFlashcardChapterId || 1,
      front,
      back,
      isUrdu: containsUrduScript(`${front} ${back}`) || isUrduSubjectId(state.snapFlashcardSubjectId),
      createdAt: Date.now(),
    };
    state.customFlashcards = [newCard, ...state.customFlashcards];
    saveCustomSnapFlashcards(state.customFlashcards);
    state.snapFlashcardFront = '';
    state.snapFlashcardBack = '';
    state.snapFlashcardStatus = ui('✓ Saved to your personal Flashcards deck!', '✓ पर्सनल फ्लैशकार्ड डेक में सहेजा गया!');
    triggerCompletionPop(ui('Flashcard Saved!', 'फ्लैशकार्ड सहेजा गया!'));
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-delete-snap-card]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const delId = btn.dataset.deleteSnapCard || '';
      state.customFlashcards = state.customFlashcards.filter((c) => c.id !== delId);
      saveCustomSnapFlashcards(state.customFlashcards);
      state.qrCardIdx = 0;
      renderApp();
    });
  });

  // Quick Revision Flashcard TTS Listen + Speed cycle
  document.getElementById('btnQrListenCard')?.addEventListener('click', () => {
    if (state.ttsPlaying && state.ttsActiveSource === 'flashcard') {
      stopSpeechReadAloud();
      return;
    }
    const sub = state.subjectCache.get(state.qrSubjectId);
    const cards = buildWebMultiChapterFlashcards(state.qrSubjectId, getQrActiveChapters(sub), state.qrSelectedTopic);
    const card = cards[state.qrCardIdx] || cards[0];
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

  // Hands-Free Chapter Audio Podcast Controls (Revision Studio)
  document.getElementById('btnPodcastPlayToggle')?.addEventListener('click', () => {
    const fullSub = state.subjectCache.get(state.qrSubjectId);
    const activeCh = getQrActiveChapters(fullSub)[0];
    toggleChapterPodcast(state.qrSubjectId, activeCh);
  });
  document.getElementById('btnPodcastPrev')?.addEventListener('click', () => {
    if (state.chapterPodcast.items.length > 0 && state.chapterPodcast.index > 0) {
      playChapterPodcastAt(state.chapterPodcast.index - 1);
    }
  });
  document.getElementById('btnPodcastNext')?.addEventListener('click', () => {
    if (state.chapterPodcast.items.length > 0 && state.chapterPodcast.index < state.chapterPodcast.items.length - 1) {
      playChapterPodcastAt(state.chapterPodcast.index + 1);
    }
  });
  document.getElementById('btnPodcastStop')?.addEventListener('click', () => {
    stopChapterPodcast();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-podcast-speed]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = Number(btn.dataset.podcastSpeed);
      if (val === 1 || val === 1.25 || val === 1.5) {
        setChapterPodcastSpeed(val);
      }
    });
  });

  // Interactive Tap-to-Attempt MCQ Quiz Cards inside Notes Reader
  document.querySelectorAll<HTMLButtonElement>('[data-notes-quiz-opt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cardKey = btn.dataset.notesQuizKey || '';
      const pool = btn.dataset.notesQuizPool as 'pyq' | 'exp2027' | undefined;
      const chId = Number(btn.dataset.notesQuizCh || '0');
      const qIdx = Number(btn.dataset.notesQuizQidx || '-1');
      const optIdx = Number(btn.dataset.notesQuizOptidx || '-1');
      if (!cardKey || qIdx < 0 || optIdx < 0) return;
      if (typeof state.notesInteractiveQuizAnswers[cardKey] === 'number') return;

      state.notesInteractiveQuizAnswers[cardKey] = optIdx;

      const sub = state.subjectCache.get(state.activeSubjectId);
      const ch = sub?.chapters.find((c) => c.id === chId);
      if (ch) {
        const hasNotesTopicFilter =
          state.activeSelectedTopicIds.size > 0 || state.activeSelectedSubTopicIds.size > 0;
        const filterList = (arr: McqItem[]): McqItem[] =>
          hasNotesTopicFilter
            ? filterItemsByTopicScope(
                arr,
                (m) => `${m.question || ''} ${m.questionEn || ''} ${(m.options || []).join(' ')} ${m.explanation || ''} ${m.explanationEn || ''}`,
                () => ch.id,
                state.topicTaxonomy,
                state.activeSubjectId,
                state.activeSelectedTopicIds,
                state.activeSelectedSubTopicIds,
                0,
              )
            : arr;

        let mcq: McqItem | undefined;
        if (pool === 'exp2027') {
          mcq = filterList(ch.expected2027?.mcqs || [])[qIdx];
        } else {
          mcq = filterList(ch.mcqs || []).filter((m) =>
            matchesPyqFilter(state.print.pyqFilterMode, m.year, m.variants),
          )[qIdx];
        }
        if (mcq && optIdx !== mcq.correctIndex) {
          recordQuickRevMistake(state.activeSubjectId, ch.id, mcq);
        }
      }

      const scrollY = window.scrollY;
      renderApp();
      window.scrollTo({ top: scrollY, behavior: 'instant' as ScrollBehavior });
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-notes-quiz-reset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const prefix = btn.dataset.notesQuizReset || '';
      if (!prefix) return;
      Object.keys(state.notesInteractiveQuizAnswers).forEach((k) => {
        if (k.startsWith(prefix)) delete state.notesInteractiveQuizAnswers[k];
      });
      const scrollY = window.scrollY;
      renderApp();
      window.scrollTo({ top: scrollY, behavior: 'instant' as ScrollBehavior });
    });
  });

  document.getElementById('btnToggleChapterSearch')?.addEventListener('click', () => {
    state.chapterSearchOpen = !state.chapterSearchOpen;
    if (!state.chapterSearchOpen) {
      state.chapterSearchQuery = '';
      state.chapterSearchMatchLabel = '';
      clearWebChapterSearchMarks();
    }
    renderApp();
    if (state.chapterSearchOpen) {
      (document.getElementById('chapterSearchInput') as HTMLInputElement | null)?.focus();
    }
  });

  const chSearchInput = document.getElementById('chapterSearchInput') as HTMLInputElement | null;
  if (chSearchInput) {
    chSearchInput.addEventListener('input', () => {
      state.chapterSearchQuery = chSearchInput.value;
      applyWebChapterSearch(state.chapterSearchQuery, 0);
    });
  }
  document.getElementById('btnChapterSearchPrev')?.addEventListener('click', () => {
    applyWebChapterSearch(state.chapterSearchQuery, -1);
  });
  document.getElementById('btnChapterSearchNext')?.addEventListener('click', () => {
    applyWebChapterSearch(state.chapterSearchQuery, 1);
  });
  document.getElementById('btnChapterSearchClose')?.addEventListener('click', () => {
    state.chapterSearchOpen = false;
    state.chapterSearchQuery = '';
    state.chapterSearchMatchLabel = '';
    clearWebChapterSearchMarks();
    renderApp();
  });

  document.getElementById('btnToggleChapterComplete')?.addEventListener('click', () => {
    const sub = state.subjectCache.get(state.activeSubjectId);
    if (!sub) return;
    const ch = sub.chapters.find((c) => c.id === state.activeChapterId) || sub.chapters[0];
    if (!ch) return;
    const nowComplete = toggleChapterCompleted(sub.id, ch.id);
    if (nowComplete) {
      triggerCompletionPop(ui(`Chapter ${ch.id} Completed`, `अध्याय ${ch.id} पूर्ण`));
    }
    state.pdfStatusToast = nowComplete
      ? ui(`✓ Chapter ${ch.id} marked Complete`, `✓ अध्याय ${ch.id} पूर्ण चिह्नित किया गया`)
      : ui(`Chapter ${ch.id} marked Incomplete`, `अध्याय ${ch.id} अपूर्ण चिह्नित`);
    renderApp();
    window.setTimeout(() => {
      if (state.pdfStatusToast) {
        state.pdfStatusToast = '';
        renderApp();
      }
    }, 2200);
  });

  document.querySelectorAll<HTMLButtonElement>('[data-toggle-ch-complete-sub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const subId = btn.dataset.toggleChCompleteSub || '';
      const chId = Number(btn.dataset.toggleChCompleteCh || 0);
      if (!subId || !chId) return;
      const nowComplete = toggleChapterCompleted(subId, chId);
      if (nowComplete) {
        triggerCompletionPop(ui(`Chapter ${chId} Completed`, `अध्याय ${chId} पूर्ण`));
      }
      state.pdfStatusToast = nowComplete
        ? ui(`✓ Chapter ${chId} marked Complete`, `✓ अध्याय ${chId} पूर्ण चिह्नित किया गया`)
        : ui(`Chapter ${chId} marked Incomplete`, `अध्याय ${chId} अपूर्ण चिह्नित`);
      renderApp();
      window.setTimeout(() => {
        if (state.pdfStatusToast) {
          state.pdfStatusToast = '';
          renderApp();
        }
      }, 2200);
    });
  });

  // Continue Where You Left Off dismiss / resume actions
  document.querySelectorAll<HTMLButtonElement>('[data-dismiss-note-sub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const subId = btn.dataset.dismissNoteSub || '';
      const chId = Number(btn.dataset.dismissNoteCh || 0);
      if (subId && chId > 0) {
        clearInProgressNote(subId, chId);
        renderApp();
      }
    });
  });
  document.getElementById('btnResumeMidwayRev')?.addEventListener('click', () => {
    const rev = state.inProgressRevision;
    if (!rev) return;
    state.qrSubjectId = rev.subjectId;
    state.qrChapterId = rev.chapterId;
    state.qrMode = rev.mode as typeof state.qrMode;
    state.qrCardIdx = rev.currentIdx;
    state.tab = 'revision';
    warmRevisionAssets(rev.subjectId);
    void ensureSubjectLoaded(rev.subjectId).then(() => renderApp()).catch(() => undefined);
    renderApp();
  });
  document.getElementById('btnDismissMidwayRev')?.addEventListener('click', () => {
    clearInProgressRevision();
    renderApp();
  });

  // Today's 3-Step Target modal shortcuts (closes modal on launch)
  document.getElementById('btnDailyStep1')?.addEventListener('click', (e) => {
    const el = e.currentTarget as HTMLButtonElement;
    const subId = el.dataset.dtSub || state.activeSubjectId;
    const chId = Number(el.dataset.dtCh || 1);
    state.targetModalOpen = false;
    state.activeSubjectId = subId;
    state.activeChapterId = chId;
    state.notesTopMode = 'notes';
    state.notesViewMode = 'reader';
    state.tab = 'notes';
    void ensureSubjectLoaded(subId).then(() => renderApp()).catch(() => undefined);
    renderApp();
  });
  document.getElementById('btnDailyStep2')?.addEventListener('click', (e) => {
    const el = e.currentTarget as HTMLButtonElement;
    const subId = el.dataset.dtSub || state.qrSubjectId;
    const dueCnt = Number(el.dataset.dtDue || 0);
    state.targetModalOpen = false;
    state.qrSubjectId = subId;
    state.qrMode = dueCnt > 0 ? 'due_today' : 'flashcards';
    state.tab = 'revision';
    warmRevisionAssets(subId);
    void ensureSubjectLoaded(subId).then(() => renderApp()).catch(() => undefined);
    renderApp();
  });
  document.getElementById('btnDailyStep3')?.addEventListener('click', (e) => {
    const el = e.currentTarget as HTMLButtonElement;
    const subId = el.dataset.dtSub || state.activeSubjectId || 'biology';
    const plan = state.targetPlan;
    state.targetModalOpen = false;
    state.targetDailyGoal = plan.questionsGoal;
    if (plan.practiceLayer === 0) {
      state.targetLayerMode = 'blend';
    } else {
      state.targetLayerMode = 'progressive';
      state.targetActiveLayer = plan.practiceLayer;
    }
    state.testHubSubjectId = subId;
    state.testHubPanel = 'practice';
    state.tab = 'tests';
    void launchLayeredTargetPractice(subId, []);
  });

  document.querySelectorAll<HTMLButtonElement>('[data-dash-trend-sub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.dashTrendSubject = btn.dataset.dashTrendSub || 'all';
      renderApp();
    });
  });

  document.getElementById('btnBookmarkChapter')?.addEventListener('click', () => {
    const sub = state.subjectCache.get(state.activeSubjectId);
    if (!sub) return;
    const ch = sub.chapters.find((c) => c.id === state.activeChapterId) || sub.chapters[0];
    if (!ch) return;
    const exists = state.bookmarks.some((b) => b.subjectId === sub.id && b.chapterId === ch.id);
    if (exists) {
      state.bookmarks = state.bookmarks.filter((b) => !(b.subjectId === sub.id && b.chapterId === ch.id));
    } else {
      state.bookmarks.unshift({
        subjectId: sub.id,
        subjectHindi: sub.nameHindi,
        chapterId: ch.id,
        chapterTitle: ch.titleHindi,
        savedAt: Date.now(),
      });
    }
    saveBookmarks(state.bookmarks);
    renderApp();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-remove-bm-sub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const subId = btn.dataset.removeBmSub || '';
      const chId = Number(btn.dataset.removeBmCh || 0);
      state.bookmarks = state.bookmarks.filter((b) => !(b.subjectId === subId && b.chapterId === chId));
      saveBookmarks(state.bookmarks);
      renderApp();
    });
  });

  // Pure White Print Studio Modal
  const closeModal = () => {
    state.printModalOpen = false;
    renderApp();
  };
  document.getElementById('btnClosePrintModal')?.addEventListener('click', closeModal);
  document.getElementById('printModalBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeModal();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pr = btn.dataset.preset;
      if (pr === 'pocket') {
        state.print = {
          ...state.print,
          fontSizePx: 9.0,
          lineHeight: 1.32,
          marginMm: 4,
          columnCount: state.print.orientation === 'landscape' ? 3 : 2,
          inkMode: 'bw',
        };
      } else if (pr === 'exam') {
        state.print = {
          ...state.print,
          fontSizePx: 11.0,
          lineHeight: 1.38,
          marginMm: 7,
          columnCount: 2,
          inkMode: 'eco',
        };
      } else if (pr === 'large') {
        state.print = {
          ...state.print,
          fontSizePx: 13.5,
          lineHeight: 1.48,
          marginMm: 10,
          columnCount: 1,
          inkMode: 'full',
        };
      }
      savePrintState(state.print);
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-orient]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const orient = btn.dataset.orient as 'portrait' | 'landscape';
      state.print.orientation = orient;
      if (orient === 'portrait' && state.print.columnCount === 3) state.print.columnCount = 2;
      savePrintState(state.print);
      rerenderPreservingScroll('.pdf-builder-scroll');
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-cols]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cols = Number(btn.dataset.cols) as 1 | 2 | 3;
      state.print.columnCount = cols;
      if (cols === 3) state.print.orientation = 'landscape';
      savePrintState(state.print);
      rerenderPreservingScroll('.pdf-builder-scroll');
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-ink]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.print.inkMode = btn.dataset.ink as 'full' | 'eco' | 'bw';
      savePrintState(state.print);
      rerenderPreservingScroll('.pdf-builder-scroll');
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-scale]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.print.realPhysicalScale = btn.dataset.scale === 'real';
      if (state.print.realPhysicalScale) state.tab = 'notes';
      savePrintState(state.print);
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-font-style]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const handwritten = btn.dataset.fontStyle === 'kalam';
      state.print.useHandwrittenFont = handwritten;
      state.settings.useHandwrittenFont = handwritten;
      saveSettings(state.settings);
      savePrintState(state.print);
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-lh]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.print.lineHeight = Number(btn.dataset.lh || 1.4);
      savePrintState(state.print);
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-margin]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.print.marginMm = Number(btn.dataset.margin || 8);
      savePrintState(state.print);
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-pyq-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const raw = btn.dataset.pyqFilter;
      const mode: PyqFilterMode =
        raw === 'repeated_vvi' ? 'repeated_vvi' : raw === 'unique_only' ? 'unique_only' : 'all';
      state.print.pyqFilterMode = mode;
      state.settings.pyqFilterMode = mode;
      saveSettings(state.settings);
      savePrintState(state.print);
      renderApp();
    });
  });

  document.getElementById('btnFontMinus')?.addEventListener('click', () => {
    state.print.fontSizePx = Math.max(8.5, Number((state.print.fontSizePx - 0.5).toFixed(1)));
    savePrintState(state.print);
    renderApp();
  });
  document.getElementById('btnFontPlus')?.addEventListener('click', () => {
    state.print.fontSizePx = Math.min(14.5, Number((state.print.fontSizePx + 0.5).toFixed(1)));
    savePrintState(state.print);
    renderApp();
  });
  (document.getElementById('rangeFontSize') as HTMLInputElement | null)?.addEventListener('input', (e) => {
    state.print.fontSizePx = Number((e.target as HTMLInputElement).value);
    savePrintState(state.print);
    renderApp();
  });
  (document.getElementById('chkHideAns') as HTMLInputElement | null)?.addEventListener('change', (e) => {
    state.print.hideAnswers = (e.target as HTMLInputElement).checked;
    savePrintState(state.print);
    renderApp();
  });
  (document.getElementById('chkShowTheory') as HTMLInputElement | null)?.addEventListener('change', (e) => {
    state.print.includeTheory = (e.target as HTMLInputElement).checked;
    savePrintState(state.print);
    renderApp();
  });
  (document.getElementById('chkShowDiag') as HTMLInputElement | null)?.addEventListener('change', (e) => {
    state.print.includeDiagrams = (e.target as HTMLInputElement).checked;
    savePrintState(state.print);
    renderApp();
  });
  (document.getElementById('chkShowTbl') as HTMLInputElement | null)?.addEventListener('change', (e) => {
    state.print.includeTables = (e.target as HTMLInputElement).checked;
    savePrintState(state.print);
    renderApp();
  });
  (document.getElementById('chkShowVvi') as HTMLInputElement | null)?.addEventListener('change', (e) => {
    state.print.includeVvi = (e.target as HTMLInputElement).checked;
    savePrintState(state.print);
    renderApp();
  });
  (document.getElementById('chkShowObjPyq') as HTMLInputElement | null)?.addEventListener('change', (e) => {
    state.print.includeObjectivePyqs = (e.target as HTMLInputElement).checked;
    savePrintState(state.print);
    renderApp();
  });
  (document.getElementById('chkShowShortPyq') as HTMLInputElement | null)?.addEventListener('change', (e) => {
    state.print.includeShortPyqs = (e.target as HTMLInputElement).checked;
    savePrintState(state.print);
    renderApp();
  });
  (document.getElementById('chkShowLongPyq') as HTMLInputElement | null)?.addEventListener('change', (e) => {
    state.print.includeLongPyqs = (e.target as HTMLInputElement).checked;
    savePrintState(state.print);
    renderApp();
  });
  (document.getElementById('chkShowExpected2027') as HTMLInputElement | null)?.addEventListener('change', (e) => {
    state.print.includeExpected2027 = (e.target as HTMLInputElement).checked;
    savePrintState(state.print);
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-pdf-scope]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = (btn.dataset.pdfScope as 'book' | 'units' | 'custom') || 'book';
      state.pdfBuilderScope = next;
      if (next === 'units') {
        const subSum = state.subjectsIndex.find((s) => s.id === state.activeSubjectId);
        if (subSum) {
          const validIds = new Set(subSum.units.map((u) => u.id));
          state.pdfBuilderUnitIds = new Set(Array.from(state.pdfBuilderUnitIds).filter((id) => validIds.has(id)));
          if (state.pdfBuilderUnitIds.size === 0 && subSum.units[0]) {
            state.pdfBuilderUnitIds.add(subSum.units[0].id);
          }
        }
      }
      rerenderPreservingScroll('.pdf-builder-scroll');
    });
  });
  document.querySelectorAll<HTMLInputElement>('[data-pdf-unit-check]').forEach((chk) => {
    chk.addEventListener('change', () => {
      const uid = chk.dataset.pdfUnitCheck || '';
      if (!uid) return;
      if (chk.checked) state.pdfBuilderUnitIds.add(uid);
      else state.pdfBuilderUnitIds.delete(uid);
      rerenderPreservingScroll('.pdf-builder-scroll');
    });
  });
  document.getElementById('btnPdfPickCustomTopics')?.addEventListener('click', () => {
    state.printModalOpen = false;
    openNotesHierarchySheet({ lockedSubject: true, returnToPdfBuilder: true });
  });

  (document.getElementById('chkPdfTheory') as HTMLInputElement | null)?.addEventListener('change', (e) => {
    state.print.includeTheory = (e.target as HTMLInputElement).checked;
    savePrintState(state.print);
    rerenderPreservingScroll('.pdf-builder-scroll');
  });
  (document.getElementById('chkPdfTables') as HTMLInputElement | null)?.addEventListener('change', (e) => {
    state.print.includeTables = (e.target as HTMLInputElement).checked;
    savePrintState(state.print);
    rerenderPreservingScroll('.pdf-builder-scroll');
  });
  (document.getElementById('chkPdfDiagrams') as HTMLInputElement | null)?.addEventListener('change', (e) => {
    state.print.includeDiagrams = (e.target as HTMLInputElement).checked;
    savePrintState(state.print);
    rerenderPreservingScroll('.pdf-builder-scroll');
  });
  (document.getElementById('chkPdfSolvedExamples') as HTMLInputElement | null)?.addEventListener('change', (e) => {
    state.print.includeSolvedExamples = (e.target as HTMLInputElement).checked;
    savePrintState(state.print);
    rerenderPreservingScroll('.pdf-builder-scroll');
  });
  (document.getElementById('chkPdfBoardVvi') as HTMLInputElement | null)?.addEventListener('change', (e) => {
    const checked = (e.target as HTMLInputElement).checked;
    state.print.includeVvi = checked;
    state.print.includeShortPyqs = checked;
    state.print.includeLongPyqs = checked;
    state.print.includeExpected2027 = checked;
    savePrintState(state.print);
    rerenderPreservingScroll('.pdf-builder-scroll');
  });
  (document.getElementById('chkPdfMcqs') as HTMLInputElement | null)?.addEventListener('change', (e) => {
    state.print.includeObjectivePyqs = (e.target as HTMLInputElement).checked;
    savePrintState(state.print);
    rerenderPreservingScroll('.pdf-builder-scroll');
  });
  (document.getElementById('chkPdfAnswerKeyEnd') as HTMLInputElement | null)?.addEventListener('change', (e) => {
    state.print.hideAnswers = !(e.target as HTMLInputElement).checked;
    savePrintState(state.print);
    rerenderPreservingScroll('.pdf-builder-scroll');
  });

  const applyPdfBuilderScopeAndExport = async (mode: 'download' | 'share') => {
    const loaded = await ensureSubjectLoaded(state.activeSubjectId);
    const scopeMode = state.pdfBuilderScope || 'book';
    if (scopeMode === 'book') {
      state.activeScope = 'book';
      state.activeSelectedChapterIds = new Set(loaded.chapters.map((c) => c.id));
      state.activeSelectedTopicIds.clear();
      state.activeSelectedSubTopicIds.clear();
    } else if (scopeMode === 'units') {
      const pickedUnitIds = Array.from(state.pdfBuilderUnitIds);
      const unitChapterIds: number[] = [];
      for (const u of loaded.units) {
        if (pickedUnitIds.includes(u.id)) unitChapterIds.push(...u.chapterIds);
      }
      if (unitChapterIds.length > 0) {
        state.activeScope = 'custom';
        state.activeSelectedChapterIds = new Set(unitChapterIds);
        state.activeChapterId = unitChapterIds[0];
        state.activeSelectedTopicIds.clear();
        state.activeSelectedSubTopicIds.clear();
      } else {
        state.activeScope = 'book';
        state.activeSelectedChapterIds = new Set(loaded.chapters.map((c) => c.id));
      }
    } else {
      if (state.activeSelectedChapterIds.size === 0 && loaded.chapters[0]) {
        state.activeScope = 'single';
        state.activeChapterId = loaded.chapters[0].id;
        state.activeSelectedChapterIds = new Set([loaded.chapters[0].id]);
      } else if (state.activeSelectedChapterIds.size === 1) {
        state.activeScope = 'single';
        state.activeChapterId = Array.from(state.activeSelectedChapterIds)[0];
      } else {
        state.activeScope = 'custom';
      }
    }
    state.printModalOpen = false;
    state.tab = 'notes';
    state.notesViewMode = 'reader';
    state.notesTopicMode = true;
    state.notesPrintFriendly = true;
    savePrintState(state.print);
    renderApp();
    if (mode === 'download') {
      triggerDirectNotesPdfDownload();
    } else {
      void triggerShareNotesPdf();
    }
  };

  document.getElementById('btnModalExportPdf')?.addEventListener('click', () => {
    void applyPdfBuilderScopeAndExport('download');
  });
  document.getElementById('btnModalSharePdf')?.addEventListener('click', () => {
    void applyPdfBuilderScopeAndExport('share');
  });
  document.getElementById('btnModalSystemPrint')?.addEventListener('click', () => {
    void applyPdfBuilderScopeAndExport('download');
  });

  // Notes Tab: Replace Diagram with NCERT Photo + Exit 1:1 Ruler
  document.getElementById('btnExitRealScale')?.addEventListener('click', () => {
    state.print.realPhysicalScale = false;
    renderApp();
  });
  const filePicker = document.getElementById('hiddenDiagramPicker') as HTMLInputElement | null;
  document.querySelectorAll<HTMLButtonElement>('[data-replace-slot]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeReplaceSlotId = btn.dataset.replaceSlot || null;
      filePicker?.click();
    });
  });
  filePicker?.addEventListener('change', () => {
    const file = filePicker.files?.[0];
    if (!file || !activeReplaceSlotId) return;
    const slot = activeReplaceSlotId;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        state.customDiagramImages.set(slot, reader.result);
        renderApp();
      }
    };
    reader.readAsDataURL(file);
  });

  // Dashboard Upgraded Custom Test Builder Events
  (document.getElementById('dashSubSel') as HTMLSelectElement | null)?.addEventListener('change', (e) => {
    state.builderSubjectId = (e.target as HTMLSelectElement).value;
    state.builderSelectedChapters.clear();
    state.builderChapterSearch = '';
    renderApp();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-diff]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.builderDifficulty = (btn.dataset.diff as DifficultyMode) || 'board';
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-pmode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.builderPracticeMode = (btn.dataset.pmode as PracticeMode) || 'timed';
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-dash-ch-chip]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.dataset.dashChChip || 0);
      if (state.builderSelectedChapters.has(id)) state.builderSelectedChapters.delete(id);
      else state.builderSelectedChapters.add(id);
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-quick-mcq]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.builderMcqCount = Number(btn.dataset.quickMcq || 35);
      renderApp();
    });
  });

  (document.getElementById('dashMcqRange') as HTMLInputElement | null)?.addEventListener('input', (e) => {
    state.builderMcqCount = Number((e.target as HTMLInputElement).value);
    const lbl = document.getElementById('dashMcqVal');
    if (lbl) lbl.textContent = `${state.builderMcqCount} MCQs`;
  });
  (document.getElementById('dashShortRange') as HTMLInputElement | null)?.addEventListener('input', (e) => {
    state.builderShortCount = Number((e.target as HTMLInputElement).value);
    const lbl = document.getElementById('dashShortVal');
    if (lbl) lbl.textContent = String(state.builderShortCount);
  });
  (document.getElementById('dashLongRange') as HTMLInputElement | null)?.addEventListener('input', (e) => {
    state.builderLongCount = Number((e.target as HTMLInputElement).value);
    const lbl = document.getElementById('dashLongVal');
    if (lbl) lbl.textContent = String(state.builderLongCount);
  });
  (document.getElementById('dashTimerRange') as HTMLInputElement | null)?.addEventListener('input', (e) => {
    state.builderDurationMin = Number((e.target as HTMLInputElement).value);
    const lbl = document.getElementById('dashTimerVal');
    if (lbl) lbl.textContent = `${state.builderDurationMin} min`;
  });

  // Compact Dashboard Segmented Tabs, Quick Revision Shortcut & Collapsible Builder
  document.getElementById('btnDashJumpRevision')?.addEventListener('click', async () => {
    state.tab = 'revision';
    warmRevisionAssets(state.qrSubjectId);
    await ensureSubjectLoaded(state.qrSubjectId);
    renderApp();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-dash-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.dashTab;
      if (next === 'board' || next === 'custom') {
        state.dashTab = next;
        renderApp();
      }
    });
  });

  document.getElementById('btnToggleCustomBuilder')?.addEventListener('click', () => {
    state.builderExpanded = !state.builderExpanded;
    renderApp();
  });
}
