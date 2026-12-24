import type { AppState } from '../state/initialState';
import type { BottomSheetOption, PracticeMode, SubjectFull, SubjectSummary } from '@shared/types/appTypes';
import { expandHierarchyDraftSelection } from '@shared/data/topicTaxonomyTools';
import { isUrduSubjectId } from '@shared/utils/subjectScopeShared';
import { stopQrSprintTimer } from './revisionPage';

export interface BottomSheetControllerDeps {
  state: AppState;
  ui: (_en: string, _hi: string) => string;
  uiCount: (_count: number, _enSingular: string, _enPlural: string, _hiLabel: string) => string;
  renderApp: () => void;
  rerenderPreservingScroll: (_selector: string) => void;
  closeAllOverlays: () => void;
  getVisibleSubjects: () => SubjectSummary[];
  formatSubjectOptionLabel: (_s: SubjectSummary) => string;
  useEnglishFor: (_subjectId: string) => boolean;
  warmTopicTaxonomyIfNeeded: () => void;
  ensureSubjectLoaded: (_subjectId: string) => Promise<SubjectFull>;
  stopQrAutoPlay: () => void;
  warmRevisionAssets: (_subjectId: string) => void;
}

export function openBottomSheet(deps: BottomSheetControllerDeps, target: string): void {
  const {
    state,
    ui,
    uiCount,
    renderApp,
    closeAllOverlays,
    getVisibleSubjects,
    formatSubjectOptionLabel,
    useEnglishFor,
  } = deps;

  closeAllOverlays();
  const subs = getVisibleSubjects();
  const subjectOptions = (): BottomSheetOption[] =>
    subs.map((s) => ({
      value: s.id,
      label: formatSubjectOptionLabel(s),
      sublabel: `${uiCount(s.units.length, 'Unit', 'Units', 'इकाई')} · ${uiCount(s.chapterSummaries.length, 'Chapter', 'Chapters', 'अध्याय')}`,
    }));

  if (target === 'dashBoardSubject') {
    state.sheetPicker = {
      mode: 'single',
      target,
      title: ui('Select Subject', 'विषय चुनें'),
      searchable: false,
      searchQuery: '',
      selectedValue: state.boardSubId,
      options: subjectOptions(),
    };
  } else if (target === 'dashBoardYear') {
    state.sheetPicker = {
      mode: 'single',
      target,
      title: ui('Official BSEB Year', 'आधिकारिक BSEB वर्ष'),
      searchable: false,
      searchQuery: '',
      selectedValue: state.boardModelYear,
      options: [2027, 2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018].map((y) => ({
        value: String(y),
        label: ui(`BSEB ${y} Model Set`, `BSEB ${y} मॉडल सेट`),
      })),
    };
  } else if (target === 'dashBuilderSubject') {
    state.sheetPicker = {
      mode: 'single',
      target,
      title: ui('Custom Test Subject', 'कस्टम टेस्ट विषय'),
      searchable: false,
      searchQuery: '',
      selectedValue: state.builderSubjectId,
      options: subjectOptions(),
    };
  } else if (target === 'qrSubject') {
    state.sheetPicker = {
      mode: 'single',
      target,
      title: ui('Revision Subject', 'रिवीज़न विषय'),
      searchable: false,
      searchQuery: '',
      selectedValue: state.qrSubjectId,
      options: subjectOptions(),
    };
  } else if (target === 'qrChapter') {
    const sub = subs.find((s) => s.id === state.qrSubjectId) || subs[0];
    const isUr = isUrduSubjectId(state.qrSubjectId);
    const useEn = useEnglishFor(state.qrSubjectId);
    state.sheetPicker = {
      mode: 'single',
      target,
      title: ui('Select Revision Chapter', 'रिवीज़न अध्याय चुनें'),
      searchable: true,
      searchQuery: '',
      selectedValue: String(state.qrChapterId),
      options: (sub?.chapterSummaries || []).map((c) => ({
        value: String(c.id),
        label: isUr
          ? `سبق ${c.id}. ${c.titleHindi}`
          : `Ch ${c.id}. ${useEn ? c.titleEnglish || c.titleHindi : c.titleHindi}`,
        sublabel: c.unitLabel || c.bsebMarksRange || '',
      })),
    };
  } else if (target === 'filterModelSub') {
    state.sheetPicker = {
      mode: 'single',
      target,
      title: ui('Filter by Subject', 'विषय फ़िल्टर'),
      searchable: false,
      searchQuery: '',
      selectedValue: state.filterSubject,
      options: [
        { value: 'all', label: ui('All Active Subjects', 'सभी सक्रिय विषय') },
        ...subjectOptions(),
      ],
    };
  } else if (target === 'filterModelYear') {
    state.sheetPicker = {
      mode: 'single',
      target,
      title: ui('Filter by Year', 'वर्ष फ़िल्टर'),
      searchable: false,
      searchQuery: '',
      selectedValue: state.filterYear,
      options: [
        { value: 'all', label: ui('All Years (2018–2027)', 'सभी वर्ष (2018–2027)') },
        ...[2027, 2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018].map((y) => ({
          value: String(y),
          label: `${y} ${ui('Exam Set', 'परीक्षा सेट')}`,
        })),
      ],
    };
  } else if (target === 'filterLaunchMode') {
    state.sheetPicker = {
      mode: 'single',
      target,
      title: ui('Practice Launch Mode', 'अभ्यास मोड चुनें'),
      searchable: false,
      searchQuery: '',
      selectedValue: state.launchPracticeMode,
      options: [
        {
          value: 'timed',
          label: `⏱ ${ui('Timed Exam Mode', 'टाइम्ड परीक्षा मोड')}`,
          sublabel: ui('Real BSEB countdown timer & final grading', 'वास्तविक बोर्ड टाइमर और अंतिम स्कोर'),
        },
        {
          value: 'instant',
          label: `⚡ ${ui('Instant Answer Practice', 'तुरंत उत्तर अभ्यास')}`,
          sublabel: ui(
            'See correct answer & explanation right after each tap',
            'हर उत्तर के तुरंत बाद सही कुंजी देखें',
          ),
        },
      ],
    };
  } else if (target === 'pyqSubject') {
    state.sheetPicker = {
      mode: 'single',
      target,
      title: ui('PYQ Test Subject', 'PYQ टेस्ट विषय'),
      searchable: false,
      searchQuery: '',
      selectedValue: state.pyqSubjectId,
      options: subjectOptions(),
    };
  } else if (target === 'pyqMode') {
    state.sheetPicker = {
      mode: 'single',
      target,
      title: ui('PYQ Syllabus Scope', 'PYQ पाठ्यक्रम दायरा'),
      searchable: false,
      searchQuery: '',
      selectedValue: state.pyqChapterMode,
      options: [
        { value: 'full', label: ui('Full Syllabus 2011–2026 PYQ Test', 'पूर्ण पाठ्यक्रम 2011–2026 PYQ टेस्ट') },
        { value: 'specific', label: ui('Chapter-Wise Selected PYQ Test', 'अध्याय-वार चयनित PYQ टेस्ट') },
      ],
    };
  } else if (target === 'pyqTimer') {
    state.sheetPicker = {
      mode: 'single',
      target,
      title: ui('CBT Timer Duration', 'CBT टाइमर अवधि'),
      searchable: false,
      searchQuery: '',
      selectedValue: String(state.pyqTimerMin),
      options: [
        { value: '30', label: ui('30 Minutes (Quick PYQ Sprint)', '30 मिनट (त्वरित PYQ स्प्रिंट)') },
        { value: '60', label: ui('60 Minutes (Chapter Mastery)', '60 मिनट (अध्याय मास्टरी)') },
        { value: '120', label: ui('120 Minutes (Half-Syllabus Mock)', '120 मिनट (अर्ध-पाठ्यक्रम मॉक)') },
        { value: '195', label: ui('195 Minutes (Full 3h 15m Exam)', '195 मिनट (पूर्ण 3 घंटे 15 मिनट परीक्षा)') },
      ],
    };
  }
  renderApp();
}

export function openNotesHierarchySheet(
  deps: BottomSheetControllerDeps,
  opts?: { lockedSubject?: boolean; returnToPdfBuilder?: boolean },
): void {
  const {
    state,
    ui,
    renderApp,
    rerenderPreservingScroll,
    getVisibleSubjects,
    useEnglishFor,
    warmTopicTaxonomyIfNeeded,
    ensureSubjectLoaded,
  } = deps;

  const subs = getVisibleSubjects();
  const subSummary = subs.find((s) => s.id === state.activeSubjectId) || subs[0];
  if (!subSummary) return;

  const isLocked = opts?.lockedSubject !== false;
  const returnToPdf = Boolean(opts?.returnToPdfBuilder);
  const isUrdu = isUrduSubjectId(subSummary.id);
  const useEn = useEnglishFor(subSummary.id);
  const subTitle = isUrdu ? subSummary.nameHindi : useEn ? subSummary.nameEnglish : subSummary.nameHindi;

  const validChIds = new Set(subSummary.chapterSummaries.map((c) => c.id));
  const matchesSubjectId = (id: string) => id.startsWith(`${subSummary.id}-`) || id.startsWith(`${subSummary.id}:`);
  const scopedTopics = Array.from(state.activeSelectedTopicIds).filter(matchesSubjectId);
  const scopedSubTopics = Array.from(state.activeSelectedSubTopicIds).filter(matchesSubjectId);

  let initialIds: number[] = [];
  if (state.activeScope === 'custom' && state.activeSelectedChapterIds.size > 0) {
    initialIds = Array.from(state.activeSelectedChapterIds).filter((id) => validChIds.has(id));
  } else if (state.activeScope === 'book' && state.notesViewMode === 'reader') {
    initialIds = subSummary.chapterSummaries.map((c) => c.id);
  } else if (state.activeScope === 'unit') {
    const unit = subSummary.units.find((u) => u.id === state.activeUnitId);
    initialIds = unit ? [...unit.chapterIds] : [];
  } else if (state.notesViewMode === 'reader' && validChIds.has(state.activeChapterId)) {
    initialIds = [state.activeChapterId];
  }

  const expandedDraft = expandHierarchyDraftSelection(
    state.topicTaxonomy,
    subSummary.id,
    initialIds,
    scopedTopics,
    scopedSubTopics,
  );

  const initialExpandedUnits = new Set<string>();
  for (const u of subSummary.units) {
    if (u.chapterIds.some((cid) => expandedDraft.selectedChapterIds.includes(cid))) {
      initialExpandedUnits.add(u.id);
    }
  }
  if (initialExpandedUnits.size === 0 && subSummary.units[0]) {
    initialExpandedUnits.add(subSummary.units[0].id);
  }

  state.sheetPicker = {
    mode: 'hierarchy',
    target: 'notesHierarchy',
    title: isLocked
      ? returnToPdf
        ? `${subTitle} — ${ui('Select Chapters / Topics for PDF', 'PDF हेतु अध्याय / टॉपिक चुनें')}`
        : `${subTitle} — ${ui('Custom Study', 'कस्टम अध्ययन')}`
      : ui('Select Subject, Units, Chapters, Topics & Sub-Topics', 'विषय, इकाई, अध्याय, टॉपिक व उप-टॉपिक चुनें'),
    searchable: true,
    searchQuery: '',
    selectedValue: '',
    options: [],
    subjectId: subSummary.id,
    lockedSubject: isLocked,
    returnToPdfBuilder: returnToPdf,
    selectedChapterIds: expandedDraft.selectedChapterIds,
    selectedTopicIds: expandedDraft.selectedTopicIds,
    selectedSubTopicIds: expandedDraft.selectedSubTopicIds,
    expandedUnitIds: Array.from(initialExpandedUnits),
    expandedChapterIds: expandedDraft.selectedChapterIds.slice(0, 1),
    expandedTopicIds: [],
  };
  renderApp();
  warmTopicTaxonomyIfNeeded();
  if (!state.subjectCache.has(subSummary.id)) {
    void ensureSubjectLoaded(subSummary.id)
      .then(() => {
        if (state.sheetPicker && state.sheetPicker.subjectId === subSummary.id) {
          rerenderPreservingScroll('.bs-list');
        }
      })
      .catch(() => undefined);
  }
}

export function openQrHierarchySheet(deps: BottomSheetControllerDeps): void {
  const { state, ui, renderApp, getVisibleSubjects, warmTopicTaxonomyIfNeeded } = deps;
  const subs = getVisibleSubjects();
  const subSummary = subs.find((s) => s.id === state.qrSubjectId) || subs[0];
  if (!subSummary) return;
  const initialIds =
    state.qrSelectedChapters.size > 0
      ? Array.from(state.qrSelectedChapters)
      : [state.qrChapterId || subSummary.chapterSummaries[0]?.id || 1];
  const expandedDraft = expandHierarchyDraftSelection(
    state.topicTaxonomy,
    subSummary.id,
    initialIds,
    state.qrSelectedTopicIds,
    state.qrSelectedSubTopicIds,
  );
  const expUnits = new Set<string>();
  subSummary.units.forEach((u) => {
    if (u.chapterIds.some((cid) => expandedDraft.selectedChapterIds.includes(cid))) expUnits.add(u.id);
  });
  if (expUnits.size === 0 && subSummary.units[0]) expUnits.add(subSummary.units[0].id);

  state.sheetPicker = {
    mode: 'hierarchy',
    target: 'qrHierarchy',
    title: ui('Select Revision Units, Chapters, Topics & Sub-Topics', 'रिवीज़न इकाई, अध्याय, टॉपिक व उप-टॉपिक चुनें'),
    searchable: true,
    searchQuery: '',
    selectedValue: '',
    options: [],
    subjectId: subSummary.id,
    selectedChapterIds: expandedDraft.selectedChapterIds,
    selectedTopicIds: expandedDraft.selectedTopicIds,
    selectedSubTopicIds: expandedDraft.selectedSubTopicIds,
    expandedUnitIds: Array.from(expUnits),
    expandedChapterIds: expandedDraft.selectedChapterIds.slice(0, 1),
    expandedTopicIds: [],
  };
  renderApp();
  warmTopicTaxonomyIfNeeded();
}

export function openTestsHierarchySheet(deps: BottomSheetControllerDeps): void {
  const { state, ui, renderApp, getVisibleSubjects, warmTopicTaxonomyIfNeeded } = deps;
  const subs = getVisibleSubjects();
  const subSummary = subs.find((s) => s.id === (state.testHubSubjectId || state.activeSubjectId)) || subs[0];
  if (!subSummary) return;
  const initialIds = state.testHubSelectedChapters.size > 0 ? Array.from(state.testHubSelectedChapters) : [];
  const expandedDraft = expandHierarchyDraftSelection(
    state.topicTaxonomy,
    subSummary.id,
    initialIds,
    state.testHubSelectedTopicIds,
    state.testHubSelectedSubTopicIds,
  );
  const expUnits = new Set<string>(state.testHubExpandedUnits);
  subSummary.units.forEach((u) => {
    if (u.chapterIds.some((cid) => expandedDraft.selectedChapterIds.includes(cid))) expUnits.add(u.id);
  });
  if (expUnits.size === 0 && subSummary.units[0]) expUnits.add(subSummary.units[0].id);

  state.sheetPicker = {
    mode: 'hierarchy',
    target: 'testsHierarchy',
    title: ui('Select Test Units, Chapters, Topics & Sub-Topics', 'टेस्ट इकाई, अध्याय, टॉपिक व उप-टॉपिक चुनें'),
    searchable: true,
    searchQuery: '',
    selectedValue: '',
    options: [],
    subjectId: subSummary.id,
    selectedChapterIds: expandedDraft.selectedChapterIds,
    selectedTopicIds: expandedDraft.selectedTopicIds,
    selectedSubTopicIds: expandedDraft.selectedSubTopicIds,
    expandedUnitIds: Array.from(expUnits),
    expandedChapterIds: expandedDraft.selectedChapterIds.slice(0, 1),
    expandedTopicIds: [],
  };
  renderApp();
  warmTopicTaxonomyIfNeeded();
}

export async function applyBottomSheetSingleChoice(
  deps: BottomSheetControllerDeps,
  target: string,
  val: string,
): Promise<void> {
  const { state, renderApp, stopQrAutoPlay, warmRevisionAssets, ensureSubjectLoaded } = deps;
  state.sheetPicker = null;
  if (target === 'dashBoardSubject') {
    state.boardSubId = val;
  } else if (target === 'dashBoardYear') {
    state.boardModelYear = val;
  } else if (target === 'dashBuilderSubject') {
    state.builderSubjectId = val;
    state.builderSelectedChapters.clear();
    state.builderChapterSearch = '';
  } else if (target === 'qrSubject') {
    stopQrAutoPlay();
    state.qrSprintHandle = stopQrSprintTimer(state.qrSprintHandle);
    state.qrSubjectId = val;
    warmRevisionAssets(val);
    const loaded = await ensureSubjectLoaded(val);
    state.qrChapterId = loaded.chapters[0]?.id || 1;
    state.qrSelectedChapters = new Set([state.qrChapterId]);
    state.qrSelectedTopicIds.clear();
    state.qrSelectedSubTopicIds.clear();
    state.qrSelectedTopic = '';
    state.qrCardIdx = 0;
    state.qrCardFlipped = false;
    state.qrTfIdx = 0;
    state.qrFbIdx = 0;
    state.qrAutoPlayIdx = 0;
    state.qrSprint = null;
    state.qrMatch = null;
  } else if (target === 'qrChapter') {
    stopQrAutoPlay();
    state.qrChapterId = Number(val || 1);
    state.qrSelectedChapters = new Set([state.qrChapterId]);
    state.qrSelectedTopicIds.clear();
    state.qrSelectedSubTopicIds.clear();
    state.qrSelectedTopic = '';
    state.qrCardIdx = 0;
    state.qrCardFlipped = false;
    state.qrTfIdx = 0;
    state.qrFbIdx = 0;
    state.qrAutoPlayIdx = 0;
    state.qrMatch = null;
  } else if (target === 'filterModelSub') {
    state.filterSubject = val;
  } else if (target === 'filterModelYear') {
    state.filterYear = val;
  } else if (target === 'filterLaunchMode') {
    state.launchPracticeMode = (val as PracticeMode) || 'timed';
  } else if (target === 'pyqSubject') {
    state.pyqSubjectId = val;
    state.pyqSelectedChapters.clear();
  } else if (target === 'pyqMode') {
    state.pyqChapterMode = val === 'specific' ? 'specific' : 'full';
  } else if (target === 'pyqTimer') {
    state.pyqTimerMin = Number(val || 60);
  }
  renderApp();
}
