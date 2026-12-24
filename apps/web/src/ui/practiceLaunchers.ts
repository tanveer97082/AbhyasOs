import type { AppState } from '../state/initialState';
import type {
  ActiveTestSession,
  DifficultyMode,
  McqItem,
  PracticeExtraSubjectBank,
  PracticeMode,
  SubjectFull,
  SubjectiveItem,
} from '@shared/types/appTypes';
import type { TopicTaxonomyMap } from '@shared/data/topicTaxonomyTools';
import { prioritizeItemsByTopicScope } from '@shared/data/topicTaxonomyTools';
import {
  classifyMcqLayer,
  hashStr,
  isHundredMarkSubject,
  seededShuffle,
} from '@shared/utils/bsebBlueprint';
import { recordSystemLiveEventArchive } from '../services/localStorageService';

export interface PracticeLaunchersDeps {
  state: AppState;
  ui: (_en: string, _hi: string) => string;
  triggerCompletionPop: (_label: string) => void;
  requestLaunchExamSession: (_session: ActiveTestSession, _bypassPreCheck?: boolean) => void;
  isSubjectEnabled: (_subjectId: string) => boolean;
  startCustomTest: (
    _subjectId: string,
    _chapterIds: number[],
    _mcqLimit: number,
    _shortLimit: number,
    _longLimit: number,
    _durationMin: number,
    _officialPattern: boolean,
    _customTitle?: string,
    _difficultyFilter?: DifficultyMode,
    _practiceMode?: PracticeMode,
    _selectedTopicIds?: string[],
    _selectedSubTopicIds?: string[],
  ) => Promise<void>;
  ensureSubjectLoaded: (_subjectId: string) => Promise<SubjectFull>;
  ensurePracticeExtraBankLoaded: (_subjectId: string) => Promise<PracticeExtraSubjectBank>;
  ensureTopicTaxonomyLoaded: () => Promise<TopicTaxonomyMap>;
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
  getSeenTimestamp: (_scopeKey: string, _itemId: string) => number;
  sortByAntiRepetition: <T>(
    _items: T[],
    _scopeKey: string,
    _getId: (_item: T) => string,
    _shuffleSeed?: number,
  ) => { ordered: T[]; unseenCount: number };
  recordSeenBatch: (_scopeKey: string, _itemIds: string[]) => void;
  recordTodayStudyActivity: () => void;
}

export function retryWrongQuestionsFromHistory(deps: PracticeLaunchersDeps, entryId: string): void {
  const { state, ui, triggerCompletionPop, requestLaunchExamSession } = deps;
  const entry = (state.analytics.history || []).find((h) => h.id === entryId);
  if (!entry || !entry.reviewSnapshot) {
    triggerCompletionPop(
      ui('Full question snapshot unavailable for this older attempt.', 'इस पुराने प्रयास का प्रश्न स्नैपशॉट उपलब्ध नहीं है।'),
    );
    return;
  }
  const snap = entry.reviewSnapshot;
  const wrongMcqs = (snap.mcqs || []).filter((m, idx) => {
    const picked = snap.mcqAnswers?.[idx];
    return picked === undefined || picked !== m.correctIndex;
  });
  const weakShorts = (snap.shortQuestions || []).filter((_, idx) => {
    const sc = snap.shortScores?.[idx];
    return sc === undefined || sc < 1.2;
  });
  const weakLongs = (snap.longQuestions || []).filter((_, idx) => {
    const sc = snap.longScores?.[idx];
    return sc === undefined || sc < 3;
  });

  if (wrongMcqs.length === 0 && weakShorts.length === 0 && weakLongs.length === 0) {
    triggerCompletionPop(
      ui('🎉 Perfect score! Zero wrong or skipped questions to retry.', '🎉 शत-प्रतिशत सही! पुनः अभ्यास के लिए कोई गलत प्रश्न नहीं।'),
    );
    return;
  }

  const durMin = Math.max(10, Math.round(wrongMcqs.length * 1.2) + weakShorts.length * 4 + weakLongs.length * 8);
  const retrySession: ActiveTestSession = {
    id: `retry-wrong-${Date.now()}`,
    subjectId: entry.subjectId,
    subjectHindi: entry.subjectHindi,
    title: `🔁 ${ui('Wrong Questions Retry', 'गलत प्रश्न पुनः अभ्यास')} · ${entry.subjectHindi}`,
    modeLabel: 'Wrong-Questions Recovery',
    durationMinutes: durMin,
    remainingSec: durMin * 60,
    practiceMode: 'timed',
    mcqChoiceCap: wrongMcqs.length,
    shortChoiceCap: weakShorts.length,
    longChoiceCap: weakLongs.length,
    mcqs: wrongMcqs,
    shortQuestions: weakShorts,
    longQuestions: weakLongs,
    mcqAnswers: {},
    shortDrafts: {},
    shortScores: {},
    shortRevealed: {},
    longDrafts: {},
    longScores: {},
    longRevealed: {},
    submitted: false,
    resultSummary: null,
  };
  state.testHistoryHubOpen = false;
  state.reviewingHistoryId = null;
  requestLaunchExamSession(retrySession);
}

export async function practiceWeakChaptersFromAnalytics(deps: PracticeLaunchersDeps): Promise<void> {
  const { state, ui, triggerCompletionPop, isSubjectEnabled, startCustomTest } = deps;
  const weakMap = Object.values(state.analytics.chapterStats || {})
    .filter((st) => st.total > 0 && isSubjectEnabled(st.subjectId))
    .map((st) => ({ ...st, pct: Math.round((st.correct / Math.max(1, st.total)) * 100) }))
    .filter((st) => st.pct < 75)
    .sort((a, b) => a.pct - b.pct);

  if (weakMap.length === 0) {
    triggerCompletionPop(
      ui('No weak chapters found yet — take a test to diagnose weak chapters!', 'अभी कोई कमज़ोर अध्याय नहीं मिला — पहले एक टेस्ट दें।'),
    );
    return;
  }
  const primarySubjectId = weakMap[0].subjectId;
  const chIds = Array.from(
    new Set(weakMap.filter((w) => w.subjectId === primarySubjectId).slice(0, 5).map((w) => w.chapterId)),
  );
  state.testHistoryHubOpen = false;
  state.reviewingHistoryId = null;
  await startCustomTest(
    primarySubjectId,
    chIds,
    25,
    4,
    1,
    35,
    false,
    `⚡ ${ui('Weak Chapters Recovery Drill', 'कमज़ोर अध्याय रिकवरी टेस्ट')}`,
    'board',
    'timed',
  );
}

export async function launchCommunityTestEvent(
  deps: PracticeLaunchersDeps,
  opts: {
    eventId?: string;
    title: string;
    subjectId: string;
    chaptersCsv?: string;
    pattern?: string;
    questionCount?: number;
    durationMinutes: number;
    isLiveMega: boolean;
  },
): Promise<void> {
  const { state, ui, ensureSubjectLoaded, buildQuestionPoolSession, requestLaunchExamSession, triggerCompletionPop } =
    deps;
  try {
    state.livePopupOpen = false;
    const chIds = (opts.chaptersCsv || '')
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n > 0);
    const sub = await ensureSubjectLoaded(opts.subjectId);
    const targetChapters = chIds.length > 0 ? chIds : sub.chapters.map((c) => c.id);
    const is100 = isHundredMarkSubject(opts.subjectId);
    const pat = (opts.pattern || '').toLowerCase();
    const customMatch = pat.match(/^custom_(\d+)$/);
    const mcqCap = customMatch
      ? Math.max(10, Math.min(100, Number(customMatch[1])))
      : pat === 'chapter_sprint'
        ? Math.min(25, opts.questionCount || 25)
        : pat === '100m' || (pat !== '70m' && is100)
          ? 100
          : pat === '70m'
            ? 70
            : Math.min(100, opts.questionCount || 35);
    const session = await buildQuestionPoolSession(
      opts.subjectId,
      targetChapters,
      mcqCap,
      0,
      0,
      opts.durationMinutes || 60,
      pat === '70m' || pat === '100m',
      'board',
      'timed',
      opts.title,
      opts.isLiveMega ? hashStr(opts.eventId || opts.title) : undefined,
    );
    session.eventId = opts.isLiveMega ? opts.eventId || opts.title : '';
    session.modeTag = opts.isLiveMega ? 'mega' : 'practice';
    session.directFromDashboard = true;
    session.returnToTab = state.tab === 'tests' ? 'tests' : 'dashboard';
    state.activeLiveEventId = opts.isLiveMega ? opts.eventId || opts.title : '';
    if (opts.isLiveMega) {
      recordSystemLiveEventArchive({
        eventId: opts.eventId || opts.title,
        title: opts.title,
        subjectId: opts.subjectId,
        pattern: opts.pattern,
        durationMinutes: opts.durationMinutes || 60,
        chaptersCsv: opts.chaptersCsv,
      });
    }
    requestLaunchExamSession(session);
  } catch {
    triggerCompletionPop(ui('Could not load this live test. Try again.', 'यह लाइव टेस्ट लोड नहीं हो सका।'));
  }
}

export function formatLiveWindowRemaining(ui: (_en: string, _hi: string) => string, endsAtIso: string): string {
  const endMs = Date.parse(endsAtIso);
  if (!Number.isFinite(endMs)) return '';
  const diffSec = Math.max(0, Math.floor((endMs - Date.now()) / 1000));
  if (diffSec <= 0) return ui('Closing soon', 'शीघ्र समाप्त');
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m ${s}s`;
}

export async function launchLayeredTargetPractice(
  deps: PracticeLaunchersDeps,
  subjectId: string,
  chapterIds: number[],
  topicIds: string[] = [],
  subTopicIds: string[] = [],
): Promise<void> {
  const {
    state,
    ui,
    ensureSubjectLoaded,
    ensurePracticeExtraBankLoaded,
    ensureTopicTaxonomyLoaded,
    getSeenTimestamp,
    sortByAntiRepetition,
    recordSeenBatch,
    recordTodayStudyActivity,
    requestLaunchExamSession,
  } = deps;
  const [sub, extraBank] = await Promise.all([
    ensureSubjectLoaded(subjectId),
    ensurePracticeExtraBankLoaded(subjectId),
    ensureTopicTaxonomyLoaded(),
  ]);
  const chMap: Record<number, string> = {};
  sub.chapters.forEach((c) => {
    chMap[c.id] = c.titleHindi;
  });
  const poolChapters =
    chapterIds.length > 0 ? sub.chapters.filter((ch) => chapterIds.includes(ch.id)) : sub.chapters;

  const allMcqs: McqItem[] = [];
  const seen = new Set<string>();
  const addMcq = (m: McqItem, cid?: number, srcTag?: string, diffTag?: string) => {
    const key = (m.question || '').trim().toLowerCase().slice(0, 80);
    if (!key || seen.has(key)) return;
    seen.add(key);
    const resolvedCid = cid || m.chapterId || 1;
    allMcqs.push({
      ...m,
      chapterId: resolvedCid,
      chapterTitle: chMap[resolvedCid] || `Ch ${resolvedCid}`,
      _source: srcTag || m.source || 'board',
      _difficulty: diffTag || m.difficulty || 'board',
      layer: classifyMcqLayer(m),
    });
  };

  (extraBank.mcqs || []).forEach((m) => {
    if (chapterIds.length === 0 || (m.chapterId && chapterIds.includes(m.chapterId))) {
      addMcq(m, m.chapterId, m.source, m.difficulty);
    }
  });
  poolChapters.forEach((ch) => {
    (ch.mcqs || []).forEach((m) => addMcq(m, ch.id, 'pyq', m.difficulty || 'board'));
    (ch.expected2027?.mcqs || []).forEach((m) => addMcq(m, ch.id, 'expected2027', 'vvi'));
  });

  let scopedPool = allMcqs;
  if (topicIds.length > 0 || subTopicIds.length > 0) {
    const { matched } = prioritizeItemsByTopicScope(
      allMcqs,
      (m) => `${m.question || ''} ${m.questionEn || ''} ${(m.options || []).join(' ')} ${m.explanation || ''}`,
      (m) => m.chapterId,
      state.topicTaxonomy,
      subjectId,
      topicIds,
      subTopicIds,
    );
    if (matched.length > 0) scopedPool = matched;
  }

  const goal = Math.max(10, Math.min(70, state.targetDailyGoal || 20));
  const mcqScopeKey = `mcq_${subjectId}`;
  const preset = state.testBuilderPreset || '';

  let workingPool = scopedPool;
  let presetLabel = '';
  if (preset === 'weak') {
    const weakChIds = new Set<number>();
    Object.values(state.quickRev.topicStats || {}).forEach((st) => {
      if (st.subjectId === subjectId && ((st.errors || 0) > 0 || (st.total > 0 && st.correct / st.total < 0.7))) {
        weakChIds.add(st.chapterId);
      }
    });
    Object.values(state.analytics.chapterStats || {}).forEach((cs) => {
      if (cs.subjectId === subjectId && cs.total > 0 && cs.correct / cs.total < 0.75) {
        weakChIds.add(cs.chapterId);
      }
    });
    if (weakChIds.size > 0) {
      const weakMatched = scopedPool.filter((m) => m.chapterId && weakChIds.has(m.chapterId));
      if (weakMatched.length >= Math.min(8, goal)) workingPool = weakMatched;
    }
    presetLabel = ui('Weak Topics Fix', 'कमज़ोर टॉपिक सुधार');
  } else if (preset === 'unseen') {
    const unseenOnly = scopedPool.filter(
      (m) => getSeenTimestamp(mcqScopeKey, m.id || (m.question || '').slice(0, 64)) === 0,
    );
    if (unseenOnly.length > 0) workingPool = unseenOnly;
    presetLabel = ui('Unseen Only', 'केवल नए प्रश्न');
  } else if (preset === 'board_vvi') {
    const vviOnly = scopedPool.filter(
      (m) => classifyMcqLayer(m) === 3 || m._source === 'pyq' || m._source === 'expected2027' || Boolean(m.year),
    );
    if (vviOnly.length >= Math.min(10, goal)) workingPool = vviOnly;
    presetLabel = ui('2011–2026 Board VVI', '2011–2026 बोर्ड VVI');
  } else if (preset === 'blitz') {
    const numFactRe = /\d|unit|si|formula|law|value|ratio|नियम|मात्रक|मान|सूत्र|अभिक्रिया/i;
    const blitzOnly = scopedPool.filter((m) => numFactRe.test(`${m.question || ''} ${m.questionEn || ''}`));
    if (blitzOnly.length >= Math.min(10, goal)) workingPool = blitzOnly;
    presetLabel = ui('15-Min Blitz', '15-मिनट ब्लिट्ज़');
  }

  if (state.testBuilderFormat === 'mcq_ar') {
    const arRe = /assertion|reason|statement|कथन|कारण|अभिकथन|सत्य|असत्य|correct|incorrect/i;
    const arFirst = workingPool.filter((m) => arRe.test(`${m.question || ''} ${m.questionEn || ''}`));
    const arRest = workingPool.filter((m) => !arRe.test(`${m.question || ''} ${m.questionEn || ''}`));
    workingPool = [...arFirst, ...arRest];
  }

  const byLayer: Record<1 | 2 | 3 | 4, McqItem[]> = { 1: [], 2: [], 3: [], 4: [] };
  workingPool.forEach((m) => {
    const l = classifyMcqLayer(m);
    byLayer[l].push(m);
  });

  const pickLayer = (layerNum: 1 | 2 | 3 | 4, count: number): McqItem[] => {
    if (count <= 0) return [];
    const { ordered } = sortByAntiRepetition(
      byLayer[layerNum],
      mcqScopeKey,
      (m) => m.id || (m.question || '').slice(0, 64),
      Date.now() + layerNum * 97,
    );
    return ordered.slice(0, count);
  };

  let picked: McqItem[] = [];
  let titleSuffix = '';
  if (presetLabel) {
    const { ordered } = sortByAntiRepetition(
      workingPool,
      mcqScopeKey,
      (m) => m.id || (m.question || '').slice(0, 64),
      Date.now() + 131,
    );
    picked = ordered.slice(0, goal);
    if (picked.length < goal) {
      const pickedIds = new Set(picked.map((m) => m.id || m.question));
      const { ordered: fill } = sortByAntiRepetition(
        scopedPool.filter((m) => !pickedIds.has(m.id || m.question)),
        mcqScopeKey,
        (m) => m.id || (m.question || '').slice(0, 64),
        Date.now() + 277,
      );
      picked = [...picked, ...fill.slice(0, goal - picked.length)];
    }
    titleSuffix = presetLabel;
  } else if (state.targetLayerMode === 'progressive') {
    const activeL = state.targetActiveLayer;
    const layerNames: Record<1 | 2 | 3 | 4, string> = {
      1: ui('L1 Easy Foundation', 'L1 आसान नींव'),
      2: ui('L2 NCERT Concept', 'L2 NCERT अवधारणा'),
      3: ui('L3 Board VVI / PYQ', 'L3 बोर्ड VVI / PYQ'),
      4: ui('L4 Hard / HOTS', 'L4 कठिन / HOTS'),
    };
    titleSuffix = layerNames[activeL];
    picked = pickLayer(activeL, goal);
    if (picked.length < goal) {
      const pickedIds = new Set(picked.map((m) => m.id || m.question));
      const { ordered: fallback } = sortByAntiRepetition(
        scopedPool.filter((m) => !pickedIds.has(m.id || m.question)),
        mcqScopeKey,
        (m) => m.id || (m.question || '').slice(0, 64),
        Date.now() + 313,
      );
      picked = [...picked, ...fallback.slice(0, goal - picked.length)];
    }
  } else {
    const b = state.targetBlend;
    const sum = Math.max(1, b.l1 + b.l2 + b.l3 + b.l4);
    const c1 = Math.round((goal * b.l1) / sum);
    const c2 = Math.round((goal * b.l2) / sum);
    const c3 = Math.round((goal * b.l3) / sum);
    const c4 = Math.max(0, goal - c1 - c2 - c3);
    titleSuffix = ui(
      `Smart Blend (${b.l1}/${b.l2}/${b.l3}/${b.l4})`,
      `स्मार्ट ब्लेंड (${b.l1}/${b.l2}/${b.l3}/${b.l4})`,
    );
    picked = [...pickLayer(1, c1), ...pickLayer(2, c2), ...pickLayer(3, c3), ...pickLayer(4, c4)];
    if (picked.length < goal) {
      const pickedIds = new Set(picked.map((m) => m.id || m.question));
      const { ordered: rest } = sortByAntiRepetition(
        scopedPool.filter((m) => !pickedIds.has(m.id || m.question)),
        mcqScopeKey,
        (m) => m.id || (m.question || '').slice(0, 64),
        Date.now() + 419,
      );
      picked = [...picked, ...rest.slice(0, goal - picked.length)];
    }
  }

  let shortPicked: SubjectiveItem[] = [];
  let longPicked: SubjectiveItem[] = [];
  if (state.testBuilderFormat === 'full_subj') {
    const allShorts: SubjectiveItem[] = [];
    const allLongs: SubjectiveItem[] = [];
    poolChapters.forEach((ch) => {
      (ch.shortQuestions || []).forEach((q) => allShorts.push({ ...q, chapterId: ch.id, chapterTitle: ch.titleHindi }));
      (ch.expected2027?.shortQuestions || []).forEach((q) =>
        allShorts.push({ ...q, chapterId: ch.id, chapterTitle: ch.titleHindi }),
      );
      (ch.longQuestions || []).forEach((q) => allLongs.push({ ...q, chapterId: ch.id, chapterTitle: ch.titleHindi }));
      (ch.expected2027?.longQuestions || []).forEach((q) =>
        allLongs.push({ ...q, chapterId: ch.id, chapterTitle: ch.titleHindi }),
      );
    });
    shortPicked = seededShuffle(allShorts, Date.now() + 55).slice(0, Math.min(8, allShorts.length));
    longPicked = seededShuffle(allLongs, Date.now() + 89).slice(0, Math.min(3, allLongs.length));
  }

  recordSeenBatch(
    mcqScopeKey,
    picked.map((m) => m.id || (m.question || '').slice(0, 64)),
  );

  let durationMin = Math.max(10, Math.round(picked.length * 1.1) + shortPicked.length * 3 + longPicked.length * 7);
  if (state.testBuilderTimer === 'custom_15' || preset === 'blitz') durationMin = 15;
  else if (state.testBuilderTimer === 'custom_30') durationMin = 30;
  else if (state.testBuilderTimer === 'custom_60') durationMin = 60;
  else if (state.testBuilderTimer === 'untimed') durationMin = 0;

  const pMode: PracticeMode = state.testBuilderGrading === 'exam' ? 'timed' : 'instant';

  const session: ActiveTestSession = {
    id: `target-${Date.now()}`,
    subjectId,
    subjectHindi: sub.nameHindi,
    title: `🎯 ${titleSuffix} · ${sub.nameHindi} (${picked.length} Q${shortPicked.length ? ` + ${shortPicked.length}S/${longPicked.length}L` : ''})`,
    durationMinutes: durationMin,
    remainingSec: durationMin * 60,
    practiceMode: pMode,
    mcqChoiceCap: picked.length,
    shortChoiceCap: shortPicked.length,
    longChoiceCap: longPicked.length,
    mcqs: picked,
    shortQuestions: shortPicked,
    longQuestions: longPicked,
    mcqAnswers: {},
    shortDrafts: {},
    shortScores: {},
    shortRevealed: {},
    longDrafts: {},
    longScores: {},
    longRevealed: {},
    submitted: false,
    resultSummary: null,
  };

  session.modeLabel = pMode === 'timed' ? 'Smart Timed Exam' : 'Smart Practice';
  recordTodayStudyActivity();
  requestLaunchExamSession(session);
}
