import type { AppState } from '../../main';
import type { NativeAndroidBridge } from '../../services/nativeBridge';
import type {
  ActiveTestSession,
  DifficultyMode,
  PracticeCatalogItem,
  PracticeMode,
  StoredSettings,
  SubjectFull,
  SubjectSummary,
} from '@shared/types/appTypes';
import type { AppFeatureId } from '../../services/featureControlService';
import { resolveActiveExamYear } from '@shared/data/examCalendarData';
import { getBoardBlueprint } from '@shared/utils/bsebBlueprint';
import { countAnswerWords, getCbtSectionCap, getCbtSectionTotal } from '../cbtHelpers';
import { isSectionLocked } from '@shared/data/examScoring';
import { saveCbtExamTheme } from '../cbtPage';
import { isUrduSubjectId } from '@shared/utils/subjectScopeShared';
import { compactHierarchySelectionForApply, toggleHierarchyNodeSelection } from '@shared/data/topicTaxonomyTools';
import { loadCachedCommunityState, publishSectionLiveTestRemote } from '@shared/data/communitySync';

export interface TestsAndCbtEventsDeps {
  state: AppState;
  ui: (_en: string, _hi: string) => string;
  renderApp: () => void;
  rerenderPreservingScroll: (_selector: string) => void;
  ensureSubjectLoaded: (_subjectId: string) => Promise<SubjectFull>;
  ensureModelPapersLoaded: () => Promise<unknown>;
  ensurePracticeExtraBankLoaded: (_subjectId: string) => Promise<unknown>;
  ensureTopicTaxonomyLoaded: () => Promise<unknown>;
  openTestsHierarchySheet: () => void;
  startCbtTimer: () => void;
  stopCbtTimer: () => void;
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
  launchLayeredTargetPractice: (
    _subjectId: string,
    _chapterIds: number[],
    _topicIds?: string[],
    _subTopicIds?: string[],
  ) => Promise<void>;
  formatSubjectDisplayName: (_sub: SubjectSummary) => string;
  triggerCompletionPop: (_label: string) => void;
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
  isSubjectEnabled: (_subjectId: string) => boolean;
  requestLaunchExamSession: (_session: ActiveTestSession) => void;
  getPracticeSetsCatalog: () => PracticeCatalogItem[];
  buildSessionFromCatalogItem: (_item: PracticeCatalogItem) => Promise<ActiveTestSession>;
  isFeatureActive: (_featureId: AppFeatureId) => boolean;
  stopCbtVoiceDictation: (_skipRender?: boolean) => void;
  startCbtVoiceDictation: (_cbId: string) => void;
  toggleSavedQuestion: (_q: AppState['savedQuestions'][number]) => void;
  isQuestionSaved: (_subjectId: string, _kind: 'mcq' | 'short' | 'long', _questionText: string) => boolean;
  questionBookmarkKey: (_subjectId: string, _kind: 'mcq' | 'short' | 'long', _questionText: string) => string;
  ensureCbtSessionMeta: (_t: ActiveTestSession) => void;
  persistAnalytics: () => void;
  applyCbtExamThemeInPlace: (_theme: 'light' | 'dark', _syncNative?: boolean) => void;
  submitActiveTest: () => void;
  getNativeBridge: () => NativeAndroidBridge | undefined;
  markTemporaryExamPickerPause: (_durationMs?: number) => void;
  triggerWebImageOcrFallback: (_cbId: string) => void;
  warmRevisionAssets: (_subjectId: string) => void;
  exitExamLockShield: () => void;
  syncCbtMcqSelectionUi: (_t: ActiveTestSession, _qi: number) => void;
  containsUrduScript: (_text: string) => boolean;
  getCbtSectionAttemptedCount: (_t: ActiveTestSession, _sec: 'A' | 'B' | 'C') => number;
  saveSavedQuestions: (_list: AppState['savedQuestions']) => void;
  saveSettings: (_s: StoredSettings) => void;
}

export function bindTestsAndCbtEvents(deps: TestsAndCbtEventsDeps): void {
  const {
    state,
    ui,
    renderApp,
    rerenderPreservingScroll,
    ensureSubjectLoaded,
    ensureModelPapersLoaded,
    ensurePracticeExtraBankLoaded,
    ensureTopicTaxonomyLoaded,
    openTestsHierarchySheet,
    startCbtTimer,
    stopCbtTimer,
    startCustomTest,
    launchLayeredTargetPractice,
    formatSubjectDisplayName,
    triggerCompletionPop,
    buildQuestionPoolSession,
    printTestSessionAsA4Paper,
    isSubjectEnabled,
    requestLaunchExamSession,
    getPracticeSetsCatalog,
    buildSessionFromCatalogItem,
    isFeatureActive,
    stopCbtVoiceDictation,
    startCbtVoiceDictation,
    toggleSavedQuestion,
    isQuestionSaved,
    questionBookmarkKey,
    ensureCbtSessionMeta,
    persistAnalytics,
    applyCbtExamThemeInPlace,
    submitActiveTest,
    getNativeBridge,
    markTemporaryExamPickerPause,
    triggerWebImageOcrFallback,
    warmRevisionAssets,
    exitExamLockShield,
    syncCbtMcqSelectionUi,
    containsUrduScript,
    getCbtSectionAttemptedCount,
    saveSavedQuestions,
    saveSettings,
  } = deps;

  // Subject-First Progressive Test Hub Events
  document.querySelectorAll<HTMLButtonElement>('[data-open-test-sub]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const subId = btn.dataset.openTestSub || 'biology';
      state.testHubSubjectId = subId;
      state.testHubPanel = 'practice';
      state.testHubSubTab = 'setup2027';
      state.testHubScopeOpen = false;
      state.testHubSelectedChapters.clear();
      state.testHubSelectedTopicIds.clear();
      state.testHubSelectedSubTopicIds.clear();
      state.testHubExpandedUnits.clear();
      await Promise.all([
        ensureModelPapersLoaded(),
        ensureSubjectLoaded(subId),
        ensurePracticeExtraBankLoaded(subId),
        ensureTopicTaxonomyLoaded(),
      ]);
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-test-hub-panel]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextPanel = btn.dataset.testHubPanel === 'series' ? 'series' : 'practice';
      state.testHubPanel = nextPanel;
      renderApp();
    });
  });

  document.getElementById('btnTestBackSubjects')?.addEventListener('click', () => {
    state.testHubSubjectId = null;
    state.testHubSelectedChapters.clear();
    state.testHubSelectedTopicIds.clear();
    state.testHubSelectedSubTopicIds.clear();
    renderApp();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-toggle-hub-unit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const uid = btn.dataset.toggleHubUnit || '';
      if (state.testHubExpandedUnits.has(uid)) state.testHubExpandedUnits.delete(uid);
      else state.testHubExpandedUnits.add(uid);
      rerenderPreservingScroll('.test-scope-scroll');
    });
  });

  document.querySelectorAll<HTMLInputElement>('.hub-unit-check').forEach((cb) => {
    cb.addEventListener('change', () => {
      const uid = cb.dataset.hubUnit || '';
      const subId = state.testHubSubjectId || state.activeSubjectId;
      const sub = state.subjectsIndex.find((s) => s.id === subId);
      if (!sub) return;
      const next = compactHierarchySelectionForApply(
        state.topicTaxonomy,
        subId,
        toggleHierarchyNodeSelection(
          state.topicTaxonomy,
          subId,
          sub.units,
          {
            selectedChapterIds: Array.from(state.testHubSelectedChapters),
            selectedTopicIds: Array.from(state.testHubSelectedTopicIds),
            selectedSubTopicIds: Array.from(state.testHubSelectedSubTopicIds),
          },
          { kind: 'unit', unitId: uid, checked: cb.checked },
        ),
      );
      state.testHubSelectedChapters = new Set(next.selectedChapterIds);
      state.testHubSelectedTopicIds = new Set(next.selectedTopicIds);
      state.testHubSelectedSubTopicIds = new Set(next.selectedSubTopicIds);
      rerenderPreservingScroll('.test-scope-scroll');
    });
  });

  document.querySelectorAll<HTMLInputElement>('.hub-ch-check').forEach((cb) => {
    cb.addEventListener('change', () => {
      const cid = Number(cb.value);
      const subId = state.testHubSubjectId || state.activeSubjectId;
      const sub = state.subjectsIndex.find((s) => s.id === subId);
      if (!sub) return;
      const next = compactHierarchySelectionForApply(
        state.topicTaxonomy,
        subId,
        toggleHierarchyNodeSelection(
          state.topicTaxonomy,
          subId,
          sub.units,
          {
            selectedChapterIds: Array.from(state.testHubSelectedChapters),
            selectedTopicIds: Array.from(state.testHubSelectedTopicIds),
            selectedSubTopicIds: Array.from(state.testHubSelectedSubTopicIds),
          },
          { kind: 'chapter', chapterId: cid, checked: cb.checked },
        ),
      );
      state.testHubSelectedChapters = new Set(next.selectedChapterIds);
      state.testHubSelectedTopicIds = new Set(next.selectedTopicIds);
      state.testHubSelectedSubTopicIds = new Set(next.selectedSubTopicIds);
      rerenderPreservingScroll('.test-scope-scroll');
    });
  });

  document.getElementById('btnOpenTestsHierarchyPicker')?.addEventListener('click', openTestsHierarchySheet);
  document.getElementById('btnClearTestsMultiTopics')?.addEventListener('click', () => {
    state.testHubSelectedTopicIds.clear();
    state.testHubSelectedSubTopicIds.clear();
    renderApp();
  });

  document.getElementById('btnToggleTestScope')?.addEventListener('click', () => {
    state.testHubScopeOpen = !state.testHubScopeOpen;
    renderApp();
  });

  document.getElementById('btnHubSelectAllCh')?.addEventListener('click', () => {
    state.testHubSelectedChapters.clear();
    state.testHubSelectedTopicIds.clear();
    state.testHubSelectedSubTopicIds.clear();
    state.testHubScopeOpen = false;
    renderApp();
  });

  document.getElementById('btnHubSelectEveryCh')?.addEventListener('click', () => {
    const sub = state.subjectsIndex.find((s) => s.id === state.testHubSubjectId);
    if (!sub) return;
    sub.chapterSummaries.forEach((c) => state.testHubSelectedChapters.add(c.id));
    renderApp();
  });

  document.getElementById('btnHubClearCh')?.addEventListener('click', () => {
    state.testHubSelectedChapters.clear();
    state.testHubSelectedTopicIds.clear();
    state.testHubSelectedSubTopicIds.clear();
    renderApp();
  });

  document.getElementById('btnHubResumeTest')?.addEventListener('click', () => {
    if (!state.analytics.resumableTest) return;
    state.activeTest = state.analytics.resumableTest;
    state.activeSection = 'A';
    renderApp();
    if (state.activeTest.practiceMode === 'timed' && state.activeTest.durationMinutes > 0) startCbtTimer();
  });

  document.getElementById('btnHubLaunchBoard')?.addEventListener('click', async () => {
    const subId = state.testHubSubjectId || 'biology';
    const sub = state.subjectsIndex.find((s) => s.id === subId);
    const bp = getBoardBlueprint(subId);
    const chIds = Array.from(state.testHubSelectedChapters);
    const topicIds = Array.from(state.testHubSelectedTopicIds);
    const subTopicIds = Array.from(state.testHubSelectedSubTopicIds);
    const topicSuffix =
      topicIds.length + subTopicIds.length > 0 ? ` · ${topicIds.length + subTopicIds.length} Topics` : '';
    const title = chIds.length
      ? `BSEB Board Pattern Mock — ${sub?.nameHindi || subId} (${chIds.length} Ch${topicSuffix})`
      : `AbhyasOS ${resolveActiveExamYear()} Full Board Exam — ${sub?.nameHindi || subId} (${bp.totalMarks}M · 3h 15m)`;
    await startCustomTest(
      subId,
      chIds,
      bp.mcqTotal,
      bp.shortTotal,
      bp.longTotal,
      bp.durationMin,
      true,
      title,
      'board',
      'timed',
      topicIds,
      subTopicIds,
    );
  });

  // Smart Test Builder controls (1-Tap Presets, Difficulty Pills, Format, Grading, Count, Timer)
  document.querySelectorAll<HTMLButtonElement>('[data-sb-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = btn.dataset.sbPreset as '' | 'weak' | 'unseen' | 'board_vvi' | 'blitz';
      state.testBuilderPreset = state.testBuilderPreset === p ? '' : p;
      if (state.testBuilderPreset === 'blitz') {
        state.testBuilderTimer = 'custom_15';
        state.targetDailyGoal = 20;
      } else if (state.testBuilderPreset === 'board_vvi') {
        state.targetLayerMode = 'progressive';
        state.targetActiveLayer = 3;
      }
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-sb-layer]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const v = btn.dataset.sbLayer || '1';
      state.testBuilderPreset = '';
      if (v === 'blend') {
        state.targetLayerMode = 'blend';
      } else {
        const n = Number(v);
        if (n === 1 || n === 2 || n === 3 || n === 4) {
          state.targetLayerMode = 'progressive';
          state.targetActiveLayer = n;
        }
      }
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-sb-format]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const f = btn.dataset.sbFormat as 'mcq' | 'mcq_ar' | 'full_subj';
      if (f === 'mcq' || f === 'mcq_ar' || f === 'full_subj') {
        state.testBuilderFormat = f;
        renderApp();
      }
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-sb-grading]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.testBuilderGrading = btn.dataset.sbGrading === 'exam' ? 'exam' : 'instant';
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-sb-timer]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tVal = btn.dataset.sbTimer as 'auto' | 'custom_15' | 'custom_30' | 'custom_60' | 'untimed';
      state.testBuilderTimer = tVal || 'auto';
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-target-goal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const g = Number(btn.dataset.targetGoal || 20);
      state.targetDailyGoal = g;
      state.settings.dailyTargetGoal = g;
      saveSettings(state.settings);
      renderApp();
    });
  });

  document.querySelectorAll<HTMLInputElement>('[data-blend-layer]').forEach((inp) => {
    inp.addEventListener('input', () => {
      const key = inp.dataset.blendLayer as 'l1' | 'l2' | 'l3' | 'l4';
      const val = Number(inp.value || 0);
      if (key in state.targetBlend) {
        state.targetBlend[key] = val;
        renderApp();
      }
    });
  });

  document.getElementById('btnLaunchLayeredTarget')?.addEventListener('click', async () => {
    const subId = state.testHubSubjectId || 'biology';
    await launchLayeredTargetPractice(
      subId,
      Array.from(state.testHubSelectedChapters),
      Array.from(state.testHubSelectedTopicIds),
      Array.from(state.testHubSelectedSubTopicIds),
    );
  });

  document.getElementById('btnGoLiveSelectedSection')?.addEventListener('click', async () => {
    const subId = state.testHubSubjectId || 'biology';
    const subObj = state.subjectsIndex.find((s) => s.id === subId);
    const chIds = Array.from(state.testHubSelectedChapters);
    const goal = Math.max(10, Math.min(70, state.targetDailyGoal || 20));
    const durMins =
      state.testBuilderTimer === 'custom_15'
        ? 15
        : state.testBuilderTimer === 'custom_30'
          ? 30
          : state.testBuilderTimer === 'custom_60'
            ? 60
            : Math.max(15, Math.round(goal * 1.2));
    const subLbl = subObj ? formatSubjectDisplayName(subObj) : subId.toUpperCase();
    const chTag = chIds.length > 0 ? `Ch ${chIds.slice(0, 4).join(', ')}${chIds.length > 4 ? '…' : ''}` : ui('Full Syllabus', 'पूर्ण पाठ्यक्रम');
    const ev = await publishSectionLiveTestRemote({
      title: `🔴 Live Section Test — ${subLbl} (${chTag})`,
      subjectId: subId,
      chapterIds: chIds,
      pattern: `custom_${goal}`,
      durationMinutes: durMins,
      windowMinutes: 120,
    });
    state.communityState = loadCachedCommunityState();
    state.livePopupDismissedEventId = '';
    try {
      window.sessionStorage.removeItem('bseb_dismissed_live_popup_id');
    } catch {
      // ignore
    }
    state.tab = 'dashboard';
    state.livePopupOpen = true;
    triggerCompletionPop(ui(`Live Test Published: ${ev.title}`, `लाइव टेस्ट शुरू: ${ev.title}`));
    renderApp();
  });

  document.getElementById('btnCustomStudyGoLive')?.addEventListener('click', async () => {
    const sp = state.sheetPicker;
    if (!sp || sp.mode !== 'hierarchy') return;
    const subId = sp.subjectId || state.activeSubjectId;
    const compacted = compactHierarchySelectionForApply(state.topicTaxonomy, subId, {
      selectedChapterIds: sp.selectedChapterIds || [],
      selectedTopicIds: sp.selectedTopicIds || [],
      selectedSubTopicIds: sp.selectedSubTopicIds || [],
    });
    const picked = compacted.selectedChapterIds;
    if (picked.length === 0) return;
    const subObj = state.subjectsIndex.find((s) => s.id === subId);
    const subLbl = subObj ? formatSubjectDisplayName(subObj) : subId.toUpperCase();
    const qGoal = Math.min(50, Math.max(15, picked.length * 10));
    state.sheetPicker = null;
    const ev = await publishSectionLiveTestRemote({
      title: `🔴 Custom Study Live — ${subLbl} (Ch ${picked.slice(0, 4).join(', ')}${picked.length > 4 ? '…' : ''})`,
      subjectId: subId,
      chapterIds: picked,
      pattern: `custom_${qGoal}`,
      durationMinutes: Math.max(15, Math.round(qGoal * 1.2)),
      windowMinutes: 120,
    });
    state.communityState = loadCachedCommunityState();
    state.livePopupDismissedEventId = '';
    try {
      window.sessionStorage.removeItem('bseb_dismissed_live_popup_id');
    } catch {
      // ignore
    }
    state.tab = 'dashboard';
    state.livePopupOpen = true;
    triggerCompletionPop(ui(`Live Test Published: ${ev.title}`, `लाइव टेस्ट शुरू: ${ev.title}`));
    renderApp();
  });

  document.getElementById('btnTestHubPrintScope')?.addEventListener('click', async () => {
    const subId = state.testHubSubjectId || 'biology';
    const sub = state.subjectsIndex.find((s) => s.id === subId);
    const bp = getBoardBlueprint(subId);
    const chIds = Array.from(state.testHubSelectedChapters);
    const topicIds = Array.from(state.testHubSelectedTopicIds);
    const subTopicIds = Array.from(state.testHubSelectedSubTopicIds);
    const title = `AbhyasOS ${resolveActiveExamYear()} Practice Paper — ${sub?.nameHindi || subId}${chIds.length ? ` (Ch ${chIds.join(', ')})` : ''}`;
    const session = await buildQuestionPoolSession(
      subId,
      chIds,
      chIds.length ? 35 : bp.mcqTotal,
      chIds.length ? 10 : bp.shortTotal,
      chIds.length ? 3 : bp.longTotal,
      chIds.length ? 90 : bp.durationMin,
      chIds.length === 0,
      'vvi',
      'timed',
      title,
      undefined,
      topicIds,
      subTopicIds,
    );
    printTestSessionAsA4Paper(session);
  });

  document.querySelectorAll<HTMLButtonElement>('[data-hub-subtab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.testHubSubTab = (btn.dataset.hubSubtab as typeof state.testHubSubTab) || 'setup2027';
      renderApp();
    });
  });

  const launchSavedRevisionQuiz = (subjectFilter?: string) => {
    const list = state.savedQuestions.filter((q) =>
      subjectFilter ? q.subjectId === subjectFilter : isSubjectEnabled(q.subjectId),
    );
    if (!list.length) return;
    const firstSubId = subjectFilter || list[0].subjectId;
    const firstSub = state.subjectsIndex.find((s) => s.id === firstSubId);
    const mcqs = list
      .filter((q) => q.kind === 'mcq' && Array.isArray(q.options))
      .map((q, i) => ({
        id: `saved-m-${i}`,
        year: q.year || 'Saved',
        type: 'mcq' as const,
        question: q.question,
        questionEn: q.questionEn,
        options: q.options || [],
        optionsEn: q.optionsEn,
        correctIndex: q.correctIndex ?? 0,
        explanation: q.explanation || '',
        explanationEn: q.explanationEn,
        chapterId: q.chapterId,
        chapterTitle: q.chapterTitle,
      }));
    const shorts = list
      .filter((q) => q.kind === 'short')
      .map((q, i) => ({
        id: `saved-s-${i}`,
        year: q.year || 'Saved',
        marks: 2 as const,
        question: q.question,
        questionEn: q.questionEn,
        answerPoints: q.answerPoints || [],
        answerPointsEn: q.answerPointsEn,
        chapterId: q.chapterId,
        chapterTitle: q.chapterTitle,
      }));
    const longs = list
      .filter((q) => q.kind === 'long')
      .map((q, i) => ({
        id: `saved-l-${i}`,
        year: q.year || 'Saved',
        marks: 5 as const,
        question: q.question,
        questionEn: q.questionEn,
        answerPoints: q.answerPoints || [],
        answerPointsEn: q.answerPointsEn,
        chapterId: q.chapterId,
        chapterTitle: q.chapterTitle,
      }));
    requestLaunchExamSession({
      id: `saved-quiz-${Date.now()}`,
      subjectId: firstSubId,
      subjectHindi: firstSub?.nameHindi || firstSubId,
      title: `Saved Questions Revision — ${subjectFilter ? firstSub?.nameHindi || firstSubId : 'All Subjects'}`,
      durationMinutes: 45,
      remainingSec: 45 * 60,
      practiceMode: 'instant',
      mcqChoiceCap: Math.max(1, mcqs.length),
      shortChoiceCap: shorts.length,
      longChoiceCap: longs.length,
      mcqs,
      shortQuestions: shorts,
      longQuestions: longs,
      mcqAnswers: {},
      shortDrafts: {},
      shortScores: {},
      shortRevealed: {},
      longDrafts: {},
      longScores: {},
      longRevealed: {},
      submitted: false,
      resultSummary: null,
    });
  };

  document.getElementById('btnPracticeAllSaved')?.addEventListener('click', () => launchSavedRevisionQuiz());
  document.getElementById('btnPracticeSubSaved')?.addEventListener('click', () => {
    if (state.testHubSubjectId) launchSavedRevisionQuiz(state.testHubSubjectId);
  });

  document.querySelectorAll<HTMLButtonElement>('[data-remove-saved-q]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.removeSavedQ || '';
      state.savedQuestions = state.savedQuestions.filter((q) => q.key !== key);
      saveSavedQuestions(state.savedQuestions);
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-start-catalog]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const item = getPracticeSetsCatalog().find((x) => x.id === btn.dataset.startCatalog);
      if (!item) return;
      const session = await buildSessionFromCatalogItem(item);
      requestLaunchExamSession(session);
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-print-catalog]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!isFeatureActive('print_export')) return;
      const item = getPracticeSetsCatalog().find((x) => x.id === btn.dataset.printCatalog);
      if (!item) return;
      const session = await buildSessionFromCatalogItem(item);
      printTestSessionAsA4Paper(session);
    });
  });

  // Live CBT Events (Official 1-by-1 Fullscreen CBT + Palette + Voice + Post-Submit Review)
  document.getElementById('btnDismissChoiceNotice')?.addEventListener('click', () => {
    state.cbtChoiceNotice = '';
    renderApp();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-cbt-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.cbtLangMode = (btn.dataset.cbtLang as typeof state.cbtLangMode) || 'auto';
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-cbt-voice-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextLang = (btn.dataset.cbtVoiceLang as typeof state.cbtVoiceLang) || 'auto';
      state.cbtVoiceLang = nextLang;
      if (state.cbtVoiceActiveKey) {
        const key = state.cbtVoiceActiveKey;
        stopCbtVoiceDictation(true);
        startCbtVoiceDictation(key);
        return;
      }
      renderApp();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-voice-subj]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cbId = btn.dataset.voiceSubj || '';
      if (!cbId) return;
      startCbtVoiceDictation(cbId);
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-save-cbt-q]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = state.activeTest;
      if (!t) return;
      const kind = (btn.dataset.saveCbtQ as 'mcq' | 'short' | 'long') || 'mcq';
      const idx = Number(btn.dataset.qIdx || 0);
      let savedNow = false;
      if (kind === 'mcq') {
        const m = t.mcqs[idx];
        if (!m) return;
        toggleSavedQuestion({
          key: questionBookmarkKey(t.subjectId, 'mcq', m.question),
          kind: 'mcq',
          subjectId: t.subjectId,
          subjectHindi: t.subjectHindi,
          chapterId: m.chapterId || 1,
          chapterTitle: m.chapterTitle || `Ch ${m.chapterId || 1}`,
          question: m.question,
          questionEn: m.questionEn,
          options: m.options,
          optionsEn: m.optionsEn,
          correctIndex: m.correctIndex,
          explanation: m.explanation,
          explanationEn: m.explanationEn,
          year: m.year,
          savedAt: Date.now(),
        });
        savedNow = isQuestionSaved(t.subjectId, 'mcq', m.question);
      } else {
        const arr = kind === 'short' ? t.shortQuestions : t.longQuestions;
        const q = arr[idx];
        if (!q) return;
        toggleSavedQuestion({
          key: questionBookmarkKey(t.subjectId, kind, q.question),
          kind,
          subjectId: t.subjectId,
          subjectHindi: t.subjectHindi,
          chapterId: q.chapterId || 1,
          chapterTitle: q.chapterTitle || `Ch ${q.chapterId || 1}`,
          question: q.question,
          questionEn: q.questionEn,
          answerPoints: q.answerPoints,
          answerPointsEn: q.answerPointsEn,
          year: q.year,
          savedAt: Date.now(),
        });
        savedNow = isQuestionSaved(t.subjectId, kind, q.question);
      }
      // Targeted bookmark-button patch: toggle only the clicked button's
      // aria-pressed, active class, icon/label instead of a full renderApp()
      // teardown (prevents scroll jump & flicker during exams).
      btn.classList.toggle('saved', savedNow);
      btn.setAttribute('aria-pressed', savedNow ? 'true' : 'false');
      const savedAriaLabel = savedNow
        ? ui(`Remove bookmark for Question ${idx + 1}`, `प्रश्न ${idx + 1} का बुकमार्क हटाएँ`)
        : ui(`Bookmark Question ${idx + 1}`, `प्रश्न ${idx + 1} बुकमार्क करें`);
      const savedTitle = savedNow ? ui('Remove bookmark', 'बुकमार्क हटाएँ') : ui('Bookmark question', 'प्रश्न बुकमार्क करें');
      btn.setAttribute('aria-label', savedAriaLabel);
      btn.setAttribute('title', savedTitle);
      btn.textContent = savedNow ? '★' : '🔖';
    });
  });

  document.getElementById('btnRetryWeakTopics')?.addEventListener('click', async () => {
    const t = state.activeTest;
    if (!t || !t.resultSummary) return;
    const weakChIds = t.resultSummary.chapterBreakdown
      .filter((cb) => cb.correct / Math.max(1, cb.total) < 0.75)
      .map((cb) => cb.chapterId);
    if (!weakChIds.length) return;
    await startCustomTest(
      t.subjectId,
      weakChIds,
      25,
      6,
      2,
      35,
      false,
      `Weak-Topics Targeted Practice — ${t.subjectHindi} (Ch ${weakChIds.join(', ')})`,
      'vvi',
      'timed',
    );
  });

  const advanceCbtQuestion = (markCurrentForReview: boolean) => {
    const t = state.activeTest;
    if (!t || t.submitted) return;
    stopCbtVoiceDictation(true);
    ensureCbtSessionMeta(t);
    const sec = state.activeSection;
    const idx = t.currentIndex![sec];
    t.visited![sec][idx] = true;
    if (markCurrentForReview) {
      t.markedForReview![sec][idx] = true;
    } else if (t.markedForReview![sec][idx]) {
      delete t.markedForReview![sec][idx];
    }

    const sectionsOrder: Array<'A' | 'B' | 'C'> = [];
    if (t.mcqs.length > 0) sectionsOrder.push('A');
    if (t.shortQuestions.length > 0) sectionsOrder.push('B');
    if (t.longQuestions.length > 0) sectionsOrder.push('C');

    const total = getCbtSectionTotal(t, sec);
    if (idx + 1 < total) {
      t.currentIndex![sec] = idx + 1;
      t.visited![sec][idx + 1] = true;
    } else {
      const nextSecIdx = sectionsOrder.indexOf(sec) + 1;
      if (nextSecIdx < sectionsOrder.length) {
        const nextSec = sectionsOrder[nextSecIdx];
        state.activeSection = nextSec;
        state.cbtPaletteSec = nextSec;
        t.visited![nextSec][t.currentIndex![nextSec]] = true;
      } else {
        state.cbtSubmitConfirmOpen = true;
      }
    }
    state.cbtChoiceNotice = '';
    state.cbtVoiceStatus = '';
    state.analytics.resumableTest = t;
    persistAnalytics();
    renderApp();
    document.querySelector('.cbt-q-stage')?.scrollTo(0, 0);
  };

  document.getElementById('btnCbtPrev')?.addEventListener('click', () => {
    const t = state.activeTest;
    if (!t || t.submitted) return;
    stopCbtVoiceDictation(true);
    ensureCbtSessionMeta(t);
    const sec = state.activeSection;
    const idx = t.currentIndex![sec];
    const sectionsOrder: Array<'A' | 'B' | 'C'> = [];
    if (t.mcqs.length > 0) sectionsOrder.push('A');
    if (t.shortQuestions.length > 0) sectionsOrder.push('B');
    if (t.longQuestions.length > 0) sectionsOrder.push('C');

    if (idx > 0) {
      t.currentIndex![sec] = idx - 1;
      t.visited![sec][idx - 1] = true;
    } else {
      const prevSecIdx = sectionsOrder.indexOf(sec) - 1;
      if (prevSecIdx >= 0) {
        const prevSec = sectionsOrder[prevSecIdx];
        state.activeSection = prevSec;
        state.cbtPaletteSec = prevSec;
        const lastIdx = Math.max(0, getCbtSectionTotal(t, prevSec) - 1);
        t.currentIndex![prevSec] = lastIdx;
        t.visited![prevSec][lastIdx] = true;
      }
    }
    state.cbtChoiceNotice = '';
    state.cbtVoiceStatus = '';
    renderApp();
    document.querySelector('.cbt-q-stage')?.scrollTo(0, 0);
  });

  document.getElementById('btnCbtClearResp')?.addEventListener('click', () => {
    const t = state.activeTest;
    if (!t || t.submitted) return;
    stopCbtVoiceDictation(true);
    ensureCbtSessionMeta(t);
    const sec = state.activeSection;
    const idx = t.currentIndex![sec];
    if (sec === 'A') {
      const isOmrMode = t.omrBubbleMode ?? state.cbtOmrMode;
      if (isOmrMode && t.omrLockedMcqs?.[idx] && t.mcqAnswers[idx] !== undefined) {
        state.cbtChoiceNotice = ui(
          '🔒 BSEB OMR Rule: Filled OMR bubbles are permanently locked and cannot be erased.',
          '🔒 BSEB OMR नियम: एक बार भरा गया OMR गोला लॉक हो जाता है और मिटाया नहीं जा सकता।',
        );
        renderApp();
        return;
      }
      delete t.mcqAnswers[idx];
    } else if (sec === 'B') {
      delete t.shortDrafts[idx];
      delete state.webOcrPreviews[`short_${idx}`];
    } else {
      delete t.longDrafts[idx];
      delete state.webOcrPreviews[`long_${idx}`];
    }
    delete t.markedForReview![sec][idx];
    state.cbtChoiceNotice = '';
    state.cbtVoiceStatus = '';
    state.analytics.resumableTest = t;
    persistAnalytics();
    renderApp();
  });

  document.getElementById('btnCbtMarkNext')?.addEventListener('click', () => advanceCbtQuestion(true));
  document.getElementById('btnCbtSaveNext')?.addEventListener('click', () => advanceCbtQuestion(false));

  document.querySelectorAll<HTMLButtonElement>('[data-cbt-sec]').forEach((btn) => {
    btn.addEventListener('click', () => {
      stopCbtVoiceDictation(true);
      const nextSec = btn.dataset.cbtSec as 'A' | 'B' | 'C';
      if (state.activeTest && isSectionLocked(state.activeTest, nextSec)) {
        state.cbtChoiceNotice = ui(
          `Section ${nextSec} is locked because its timer expired.`,
          `खंड ${nextSec} का समय समाप्त होने के कारण यह लॉक है।`,
        );
        renderApp();
        return;
      }
      state.activeSection = nextSec;
      state.cbtPaletteSec = nextSec;
      state.cbtChoiceNotice = '';
      state.cbtVoiceStatus = '';
      if (state.activeTest) ensureCbtSessionMeta(state.activeTest);
      renderApp();
      document.querySelector('.cbt-q-stage')?.scrollTo(0, 0);
    });
  });

  document.getElementById('btnCbtPrintPaper')?.addEventListener('click', () => {
    if (state.activeTest) printTestSessionAsA4Paper(state.activeTest);
  });

  // Toggle Real BSEB OMR Bubble Practice Mode inside Live CBT
  document.getElementById('btnToggleCbtOmrMode')?.addEventListener('click', () => {
    const t = state.activeTest;
    const nextVal = !(t?.omrBubbleMode ?? state.cbtOmrMode);
    state.cbtOmrMode = nextVal;
    try {
      localStorage.setItem('bseb_saarthi_omr_mode_v1', nextVal ? '1' : '0');
    } catch {
      // ignore
    }
    if (t) {
      t.omrBubbleMode = nextVal;
      if (nextVal) {
        t.omrLockedMcqs = t.omrLockedMcqs || {};
        Object.keys(t.mcqAnswers || {}).forEach((k) => {
          t.omrLockedMcqs![Number(k)] = true;
        });
      }
      state.analytics.resumableTest = t;
      persistAnalytics();
    }
    state.cbtChoiceNotice = '';
    renderApp();
  });

  // 1-Tap White / Dark Live Exam Theme Switcher (Zero State Loss — In-Place DOM Update + Native Bar Sync)
  document.getElementById('btnToggleCbtExamTheme')?.addEventListener('click', () => {
    const nextTheme: 'light' | 'dark' = state.cbtExamTheme === 'dark' ? 'light' : 'dark';
    state.cbtExamTheme = nextTheme;
    saveCbtExamTheme(nextTheme);
    applyCbtExamThemeInPlace(nextTheme, true);
  });

  // Official CBT Question Palette Drawer
  document.getElementById('btnToggleCbtPalette')?.addEventListener('click', () => {
    state.cbtPaletteSec = state.activeSection;
    state.cbtPaletteOpen = !state.cbtPaletteOpen;
    renderApp();
  });
  document.getElementById('btnCloseCbtPalette')?.addEventListener('click', () => {
    state.cbtPaletteOpen = false;
    renderApp();
  });
  document.getElementById('cbtPaletteBackdrop')?.addEventListener('click', (ev) => {
    if (ev.target === ev.currentTarget) {
      state.cbtPaletteOpen = false;
      renderApp();
    }
  });
  document.querySelectorAll<HTMLButtonElement>('[data-cbt-palette-sec]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.cbtPaletteSec = (btn.dataset.cbtPaletteSec as 'A' | 'B' | 'C') || 'A';
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-cbt-palette-jump-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = state.activeTest;
      if (!t) return;
      stopCbtVoiceDictation(true);
      ensureCbtSessionMeta(t);
      const sec = (btn.dataset.cbtPaletteJumpSec as 'A' | 'B' | 'C') || 'A';
      const qi = Number(btn.dataset.cbtPaletteJumpIdx || 0);
      state.activeSection = sec;
      state.cbtPaletteSec = sec;
      t.currentIndex![sec] = Math.max(0, Math.min(Math.max(0, getCbtSectionTotal(t, sec) - 1), qi));
      t.visited![sec][t.currentIndex![sec]] = true;
      state.cbtPaletteOpen = false;
      state.cbtChoiceNotice = '';
      state.cbtVoiceStatus = '';
      renderApp();
      document.querySelector('.cbt-q-stage')?.scrollTo(0, 0);
    });
  });
  document.getElementById('btnPaletteToSubmit')?.addEventListener('click', () => {
    state.cbtPaletteOpen = false;
    state.cbtSubmitConfirmOpen = true;
    renderApp();
  });

  // Submit Exam Confirmation Dialog
  document.getElementById('btnOpenCbtSubmitConfirm')?.addEventListener('click', () => {
    stopCbtVoiceDictation(true);
    state.cbtPaletteOpen = false;
    state.cbtSubmitConfirmOpen = true;
    renderApp();
  });
  const closeSubmitConfirm = () => {
    state.cbtSubmitConfirmOpen = false;
    renderApp();
  };
  document.getElementById('btnCancelSubmitExam')?.addEventListener('click', closeSubmitConfirm);
  document.getElementById('btnCancelSubmitExamX')?.addEventListener('click', closeSubmitConfirm);
  document.getElementById('cbtSubmitBackdrop')?.addEventListener('click', (ev) => {
    if (ev.target === ev.currentTarget) closeSubmitConfirm();
  });
  document.getElementById('btnConfirmSubmitExam')?.addEventListener('click', submitActiveTest);

  // Photo / Scan Answer
  document.querySelectorAll<HTMLButtonElement>('[data-ocr-subj]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cbId = btn.dataset.ocrSubj || '';
      if (!cbId) return;
      stopCbtVoiceDictation(true);
      const bridge = getNativeBridge();
      markTemporaryExamPickerPause(25000);
      if (bridge && typeof bridge.captureAndRecognizeAnswer === 'function') {
        try {
          bridge.captureAndRecognizeAnswer(cbId);
          return;
        } catch {
          // fallback to web image upload + browser OCR below
        }
      }
      triggerWebImageOcrFallback(cbId);
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-clear-ocr-preview]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cbId = btn.dataset.clearOcrPreview || '';
      if (cbId) {
        delete state.webOcrPreviews[cbId];
        renderApp();
      }
    });
  });

  // Post-Submit Review Filters & Quick Navigation
  document.querySelectorAll<HTMLButtonElement>('[data-cbt-review-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.cbtReviewFilter = (btn.dataset.cbtReviewFilter as typeof state.cbtReviewFilter) || 'all';
      renderApp();
    });
  });
  document.getElementById('btnResultOpenWeakTopics')?.addEventListener('click', async (ev) => {
    const subId = (ev.currentTarget as HTMLButtonElement).dataset.sub || state.activeTest?.subjectId || state.qrSubjectId;
    state.activeTest = null;
    state.qrSubjectId = subId;
    state.qrMode = 'weak_topics';
    state.tab = 'revision';
    warmRevisionAssets(subId);
    await ensureSubjectLoaded(subId);
    renderApp();
  });
  document.getElementById('btnResultOpenMistakeBook')?.addEventListener('click', async (ev) => {
    const subId = (ev.currentTarget as HTMLButtonElement).dataset.sub || state.activeTest?.subjectId || state.qrSubjectId;
    state.activeTest = null;
    state.qrSubjectId = subId;
    state.qrMode = 'mistakes';
    state.tab = 'revision';
    warmRevisionAssets(subId);
    await ensureSubjectLoaded(subId);
    renderApp();
  });

  document.getElementById('btnDismissProctorNotice')?.addEventListener('click', () => {
    if (state.activeTest) {
      state.activeTest.proctorNotice = '';
      renderApp();
    }
  });
  document.getElementById('btnCbtOpenTestHistory')?.addEventListener('click', () => {
    state.reviewingHistoryId = null;
    state.testHistoryTab = 'history';
    state.testHistoryHubOpen = true;
    renderApp();
  });

  document.getElementById('btnCbtSaveExit')?.addEventListener('click', () => {
    stopCbtTimer();
    stopCbtVoiceDictation(true);
    exitExamLockShield();
    state.cbtPaletteOpen = false;
    state.cbtSubmitConfirmOpen = false;
    state.omrDrawerOpen = false;
    state.analytics.resumableTest = state.activeTest;
    persistAnalytics();
    const retTab = state.activeTest?.returnToTab;
    if (state.activeTest && !state.activeTest.directFromDashboard) {
      state.testHubSubjectId = state.activeTest.subjectId;
    }
    state.activeTest = null;
    state.cbtChoiceNotice = '';
    if (retTab) state.tab = retTab;
    renderApp();
  });
  document.getElementById('btnCbtBackArchive')?.addEventListener('click', () => {
    exitExamLockShield();
    state.cbtPaletteOpen = false;
    state.cbtSubmitConfirmOpen = false;
    state.omrDrawerOpen = false;
    const retTab = state.activeTest?.returnToTab;
    if (state.activeTest && !state.activeTest.directFromDashboard) {
      state.testHubSubjectId = state.activeTest.subjectId;
    }
    state.activeTest = null;
    state.cbtChoiceNotice = '';
    if (retTab) state.tab = retTab;
    renderApp();
  });

  // 1-by-1 MCQ Selection with BSEB Attempt-Limit Guard & OMR Bubble Lock (zero hints/answers during active exam)
  document.querySelectorAll<HTMLButtonElement>('[data-mcq-q]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = state.activeTest;
      if (!t || t.submitted || isSectionLocked(t, 'A')) return;
      const hadNotice = Boolean(state.cbtChoiceNotice);
      ensureCbtSessionMeta(t);
      const qi = Number(btn.dataset.mcqQ);
      const oi = Number(btn.dataset.mcqO);
      const alreadyPicked = t.mcqAnswers[qi];
      const isOmrMode = t.omrBubbleMode ?? state.cbtOmrMode;

      if (isOmrMode && t.omrLockedMcqs?.[qi] && alreadyPicked !== undefined) {
        state.cbtChoiceNotice = ui(
          '🔒 BSEB OMR Rule: Once darkened, this OMR bubble is locked permanently (double-marking/erasing is disallowed).',
          '🔒 BSEB OMR नियम: एक बार गोला भरने के बाद यह स्थायी रूप से लॉक हो जाता है (बदलना या मिटाना मना है)।',
        );
        renderApp();
        return;
      }

      if (alreadyPicked === oi) {
        delete t.mcqAnswers[qi];
        state.cbtChoiceNotice = '';
      } else {
        const currentAttempted = Object.keys(t.mcqAnswers).length;
        if (alreadyPicked === undefined && currentAttempted >= t.mcqChoiceCap) {
          state.cbtChoiceNotice = ui(
            `BSEB Limit Reached: ${currentAttempted}/${t.mcqChoiceCap} MCQs already attempted. Use "Clear Response" on an answered MCQ first.`,
            `BSEB सीमा पूर्ण: ${currentAttempted}/${t.mcqChoiceCap} MCQ पहले से हल हैं। नया प्रश्न हल करने से पहले किसी उत्तरित प्रश्न का उत्तर हटाएँ।`,
          );
          renderApp();
          return;
        }
        t.mcqAnswers[qi] = oi;
        if (isOmrMode) {
          t.omrLockedMcqs = t.omrLockedMcqs || {};
          t.omrLockedMcqs[qi] = true;
        }
        state.cbtChoiceNotice = '';
      }
      t.visited!.A[qi] = true;
      state.analytics.resumableTest = t;
      persistAnalytics();
      if (hadNotice || state.cbtPaletteOpen) renderApp();
      else syncCbtMcqSelectionUi(t, qi);
    });
  });

  // Clean Subjective Text Editor (live word count + RTL + section attempt badge update without stealing focus)
  const syncSubjectiveDraftInput = (sec: 'B' | 'C', idx: number, ta: HTMLTextAreaElement) => {
    const t = state.activeTest;
    if (!t || t.submitted) return;
    if (sec === 'B') t.shortDrafts[idx] = ta.value;
    else t.longDrafts[idx] = ta.value;

    const isRtl = isUrduSubjectId(t.subjectId) || containsUrduScript(ta.value);
    ta.dir = isRtl ? 'rtl' : 'ltr';
    if (isRtl) ta.classList.add('rtl-urdu');
    else ta.classList.remove('rtl-urdu');

    const wcEl = document.getElementById('cbtWordCount');
    if (wcEl) {
      wcEl.textContent = `${countAnswerWords(ta.value)} ${ui('words', 'शब्द')}`;
    }
    const badgeEl = document.querySelector<HTMLElement>(`[data-sec-badge="${sec}"]`);
    if (badgeEl) {
      const att = getCbtSectionAttemptedCount(t, sec);
      const cap = getCbtSectionCap(t, sec);
      badgeEl.textContent = `${ui('Attempted', 'हल')}: ${att} / ${cap} max`;
      badgeEl.classList.toggle('at-cap', att >= cap);
    }
    const palCountEl = document.querySelector<HTMLElement>('.cbt-palette-count');
    if (palCountEl) {
      const totalAtt =
        getCbtSectionAttemptedCount(t, 'A') +
        getCbtSectionAttemptedCount(t, 'B') +
        getCbtSectionAttemptedCount(t, 'C');
      const totalAll = t.mcqs.length + t.shortQuestions.length + t.longQuestions.length;
      palCountEl.textContent = `${totalAtt}/${totalAll}`;
    }
  };

  document.querySelectorAll<HTMLTextAreaElement>('[data-short-draft]').forEach((ta) => {
    ta.addEventListener('input', () => syncSubjectiveDraftInput('B', Number(ta.dataset.shortDraft), ta));
  });
  document.querySelectorAll<HTMLTextAreaElement>('[data-long-draft]').forEach((ta) => {
    ta.addEventListener('input', () => syncSubjectiveDraftInput('C', Number(ta.dataset.longDraft), ta));
  });
}
