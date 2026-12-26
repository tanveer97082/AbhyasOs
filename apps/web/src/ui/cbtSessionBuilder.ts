import type { AppState } from '../main';
import type { AppFeatureId } from '../services/featureControlService';
import type {
  ActiveTestSession,
  DifficultyMode,
  McqItem,
  ModelPaper,
  PracticeCatalogItem,
  PracticeExtraSubjectBank,
  PracticeMode,
  SubjectFull,
  SubjectSummary,
  SubjectiveItem,
} from '@shared/types/appTypes';
import type { TopicTaxonomyMap } from '@shared/data/topicTaxonomyTools';
import { initSectionTimersIfNeeded, tickSectionTimers } from '@shared/data/examScoring';
import { prioritizeItemsByTopicScope } from '@shared/data/topicTaxonomyTools';
import { getBoardBlueprint, hashStr, seededShuffle } from '@shared/utils/bsebBlueprint';
import { isUrduSubjectId } from '@shared/utils/subjectScopeShared';
import { formatTimer } from './cbtHelpers';

export interface CbtSessionBuilderDeps {
  state: Pick<
    AppState,
    | 'activeTest'
    | 'activeSection'
    | 'analytics'
    | 'timerHandle'
    | 'modelPaperBanks'
    | 'modelPapers'
    | 'topicTaxonomy'
    | 'practiceSetsCatalogCache'
    | 'launchPracticeMode'
    | 'cbtChoiceNotice'
    | 'cbtPaletteSec'
  >;
  stopCbtTimer: () => void;
  ensureCbtSessionMeta: (_t: ActiveTestSession) => void;
  persistAnalytics: () => void;
  submitActiveTest: () => void;
  renderApp: () => void;
  ui: (_en: string, _hi: string) => string;
  ensureSubjectLoaded: (_subjectId: string) => Promise<SubjectFull>;
  ensurePracticeExtraBankLoaded: (_subjectId: string) => Promise<PracticeExtraSubjectBank>;
  ensureTopicTaxonomyLoaded: () => Promise<TopicTaxonomyMap>;
  ensureModelPapersLoaded: () => Promise<ModelPaper[]>;
  ensureModelPaperLoaded: (_subjectId: string, _paperId: string) => Promise<ModelPaper>;
  fetchEdgeContentJson: <T>(_relPath: string) => Promise<T>;
  sortByAntiRepetition: <T>(
    _items: T[],
    _scopeKey: string,
    _getId: (_item: T) => string,
    _shuffleSeed?: number,
  ) => { ordered: T[]; unseenCount: number };
  recordSeenBatch: (_scopeKey: string, _itemIds: string[]) => void;
  requestLaunchExamSession: (_session: ActiveTestSession, _bypassPreCheck?: boolean) => void;
  getVisibleSubjects: () => SubjectSummary[];
  isFeatureActive: (_featureId: AppFeatureId) => boolean;
  isSubjectEnabled: (_subjectId: string) => boolean;
}

export function startCbtTimer(deps: CbtSessionBuilderDeps): void {
  const { state, renderApp, ui } = deps;
  deps.stopCbtTimer();
  const active = state.activeTest;
  if (!active || active.submitted) return;
  deps.ensureCbtSessionMeta(active);
  initSectionTimersIfNeeded(active);
  state.timerHandle = window.setInterval(() => {
    const t = state.activeTest;
    if (!t || t.submitted) {
      deps.stopCbtTimer();
      return;
    }
    deps.ensureCbtSessionMeta(t);
    t.elapsedSec = (t.elapsedSec || 0) + 1;
    if (t.sectionTimeSec) {
      t.sectionTimeSec[state.activeSection] = (t.sectionTimeSec[state.activeSection] || 0) + 1;
    }
    const isTimed = t.durationMinutes > 0;
    if (isTimed) {
      t.remainingSec = Math.max(0, t.remainingSec - 1);
    }
    const secTick = tickSectionTimers(t, state.activeSection);
    const el = document.getElementById('webLiveTimer');
    if (el) {
      el.textContent = isTimed ? `⏱ ${formatTimer(t.remainingSec)}` : `⏱ ${formatTimer(t.elapsedSec)}`;
      if (isTimed && t.remainingSec <= 300) el.classList.add('low');
    }
    const secTimerEl = document.getElementById('webLiveSectionTimer');
    if (secTimerEl && secTick.hasSectionTimer && secTick.activeSectionRemainingSec !== null) {
      secTimerEl.textContent = `Sec ${state.activeSection}: ${formatTimer(secTick.activeSectionRemainingSec)}`;
      secTimerEl.classList.toggle('low', secTick.activeSectionRemainingSec <= 60);
    }
    if (secTick.expiredSection) {
      if (secTick.shouldAutoSubmit) {
        deps.submitActiveTest();
        return;
      }
      if (secTick.nextSection) {
        state.activeSection = secTick.nextSection;
        state.cbtPaletteSec = secTick.nextSection;
        state.cbtChoiceNotice = ui(
          `Section ${secTick.expiredSection} timer ended — locked and auto-switched to Section ${secTick.nextSection}.`,
          `खंड ${secTick.expiredSection} का समय समाप्त — लॉक होकर खंड ${secTick.nextSection} पर स्वतः स्थानांतरित।`,
        );
        state.analytics.resumableTest = t;
        deps.persistAnalytics();
        renderApp();
        return;
      }
    }
    if (t.elapsedSec % 15 === 0) {
      state.analytics.resumableTest = t;
      deps.persistAnalytics();
    }
    if (isTimed && t.remainingSec === 0) {
      deps.submitActiveTest();
    }
  }, 1000);
}

export async function buildQuestionPoolSession(
  deps: CbtSessionBuilderDeps,
  subjectId: string,
  chapterIds: number[],
  mcqLimit: number,
  shortLimit: number,
  longLimit: number,
  durationMin: number,
  officialPattern: boolean,
  difficultyFilter: DifficultyMode = 'board',
  practiceMode: PracticeMode = 'timed',
  customTitle?: string,
  seedVal?: number,
  selectedTopicIds: string[] = [],
  selectedSubTopicIds: string[] = [],
): Promise<ActiveTestSession> {
  const { state } = deps;
  const [sub, extraBank] = await Promise.all([
    deps.ensureSubjectLoaded(subjectId),
    deps.ensurePracticeExtraBankLoaded(subjectId),
    deps.ensureTopicTaxonomyLoaded(),
  ]);
  const extra = extraBank;
  const chMap: Record<number, string> = {};
  sub.chapters.forEach((c) => {
    chMap[c.id] = c.titleHindi;
  });
  const poolChapters =
    chapterIds.length > 0 ? sub.chapters.filter((ch) => chapterIds.includes(ch.id)) : sub.chapters;

  const allMcqs: McqItem[] = [];
  const allShorts: SubjectiveItem[] = [];
  const allLongs: SubjectiveItem[] = [];
  const seenQ = new Set<string>();
  const seenS = new Set<string>();
  const seenL = new Set<string>();

  const pushMcq = (
    m: McqItem,
    cid?: number,
    ctitle?: string,
    srcTag?: string,
    diffTag?: string,
  ) => {
    const key = (m.question || '').trim().toLowerCase().slice(0, 80);
    if (!key || seenQ.has(key)) return;
    seenQ.add(key);
    const resolvedCid = cid || m.chapterId || 1;
    allMcqs.push({
      ...m,
      chapterId: resolvedCid,
      chapterTitle: ctitle || chMap[resolvedCid] || `Ch ${resolvedCid}`,
      _source: srcTag || m.source || 'board',
      _difficulty: diffTag || m.difficulty || 'board',
    });
  };

  const pushShort = (s: SubjectiveItem, cid?: number, ctitle?: string) => {
    const key = (s.question || '').trim().toLowerCase().slice(0, 80);
    if (!key || seenS.has(key)) return;
    seenS.add(key);
    const resolvedCid = cid || s.chapterId || 1;
    allShorts.push({ ...s, chapterId: resolvedCid, chapterTitle: ctitle || chMap[resolvedCid] || '', marks: 2 });
  };

  const pushLong = (l: SubjectiveItem, cid?: number, ctitle?: string) => {
    const key = (l.question || '').trim().toLowerCase().slice(0, 80);
    if (!key || seenL.has(key)) return;
    seenL.add(key);
    const resolvedCid = cid || l.chapterId || 1;
    allLongs.push({ ...l, chapterId: resolvedCid, chapterTitle: ctitle || chMap[resolvedCid] || '', marks: 5 });
  };

  (extra.mcqs || []).forEach((m) => {
    if (chapterIds.length === 0 || (m.chapterId && chapterIds.includes(m.chapterId))) {
      pushMcq(m, m.chapterId, m.chapterId ? chMap[m.chapterId] : undefined, m.source, m.difficulty);
    }
  });
  (extra.shortQuestions || []).forEach((s) => {
    if (chapterIds.length === 0 || (s.chapterId && chapterIds.includes(s.chapterId))) {
      pushShort(s, s.chapterId, s.chapterId ? chMap[s.chapterId] : '');
    }
  });
  (extra.longQuestions || []).forEach((l) => {
    if (chapterIds.length === 0 || (l.chapterId && chapterIds.includes(l.chapterId))) {
      pushLong(l, l.chapterId, l.chapterId ? chMap[l.chapterId] : '');
    }
  });

  poolChapters.forEach((ch) => {
    (ch.mcqs || []).forEach((m) => {
      const yr = String(m.year || '');
      const isVvi =
        (m.variants && m.variants.length > 0) ||
        yr.split(',').length >= 2 ||
        yr.includes('2025') ||
        yr.includes('2026');
      pushMcq(m, ch.id, ch.titleHindi, 'pyq', isVvi ? 'vvi' : 'board');
    });
    (ch.expected2027?.mcqs || []).forEach((m) => {
      pushMcq(m, ch.id, ch.titleHindi, 'expected2027', 'vvi');
    });
    (ch.shortQuestions || []).forEach((s) => pushShort(s, ch.id, ch.titleHindi));
    (ch.expected2027?.shortQuestions || []).forEach((s) => pushShort(s, ch.id, ch.titleHindi));
    (ch.longQuestions || []).forEach((l) => pushLong(l, ch.id, ch.titleHindi));
    (ch.expected2027?.longQuestions || []).forEach((l) => pushLong(l, ch.id, ch.titleHindi));
  });

  if (
    chapterIds.length === 0 &&
    (allMcqs.length < mcqLimit || allShorts.length < shortLimit || allLongs.length < longLimit)
  ) {
    try {
      await deps.ensureModelPapersLoaded();
      const bank = state.modelPaperBanks.get(subjectId);
      const papers =
        bank ||
        (await deps.fetchEdgeContentJson<ModelPaper[]>(`model_papers/${subjectId}.json`).then((arr) => {
          state.modelPaperBanks.set(subjectId, arr);
          return arr;
        }));
      for (const mp of papers || []) {
        (mp.mcqs || []).forEach((m) => pushMcq(m, m.chapterId, m.chapterTitle, 'board', 'board'));
        (mp.shortQuestions || []).forEach((s) => pushShort(s, s.chapterId, s.chapterTitle));
        (mp.longQuestions || []).forEach((l) => pushLong(l, l.chapterId, l.chapterTitle));
      }
    } catch {
      // keep existing pool
    }
  }

  const mcqScopeKey = `mcq_${subjectId}`;
  const pickUnseenFirst = (arr: McqItem[], limit: number, salt: number): McqItem[] => {
    if (limit <= 0 || arr.length === 0) return [];
    const { ordered } = deps.sortByAntiRepetition(
      arr,
      mcqScopeKey,
      (m) => m.id || (m.question || '').slice(0, 64),
      (seedVal ?? Date.now()) + salt,
    );
    return ordered.slice(0, Math.min(limit, ordered.length));
  };

  const pick = <T,>(arr: T[], limit: number, salt: number): T[] => {
    if (limit <= 0 || arr.length === 0) return [];
    const list = seededShuffle(arr, (seedVal ?? Date.now()) + salt);
    return list.slice(0, Math.min(limit, list.length));
  };

  const hasTopicScope = selectedTopicIds.length > 0 || selectedSubTopicIds.length > 0;

  let mcqs: McqItem[];
  if (hasTopicScope) {
    const { matched, others } = prioritizeItemsByTopicScope(
      allMcqs,
      (m) => `${m.question || ''} ${m.questionEn || ''} ${(m.options || []).join(' ')} ${m.explanation || ''}`,
      (m) => m.chapterId,
      state.topicTaxonomy,
      subjectId,
      selectedTopicIds,
      selectedSubTopicIds,
    );
    const primaryPicked = pickUnseenFirst(matched, mcqLimit, 11);
    mcqs =
      officialPattern && primaryPicked.length < mcqLimit
        ? [...primaryPicked, ...pickUnseenFirst(others, mcqLimit - primaryPicked.length, 23)]
        : primaryPicked.length > 0
          ? primaryPicked
          : pickUnseenFirst(allMcqs, mcqLimit, 17);
  } else if (difficultyFilter === 'ncert' || difficultyFilter === 'vvi') {
    const primary = allMcqs.filter((m) => m._difficulty === difficultyFilter || m._source === difficultyFilter || m._source === 'expected2027');
    const secondary = allMcqs.filter((m) => !(m._difficulty === difficultyFilter || m._source === difficultyFilter || m._source === 'expected2027'));
    mcqs = [
      ...pickUnseenFirst(primary, mcqLimit, 11),
      ...pickUnseenFirst(secondary, Math.max(0, mcqLimit - primary.length), 23),
    ].slice(0, Math.min(mcqLimit, allMcqs.length));
  } else {
    mcqs = pickUnseenFirst(allMcqs, mcqLimit, 17);
  }
  deps.recordSeenBatch(
    mcqScopeKey,
    mcqs.map((m) => m.id || (m.question || '').slice(0, 64)),
  );

  let shorts: SubjectiveItem[];
  let longs: SubjectiveItem[];
  if (hasTopicScope) {
    const shortSplit = prioritizeItemsByTopicScope(
      allShorts,
      (s) => `${s.question || ''} ${s.questionEn || ''} ${(s.answerPoints || []).join(' ')}`,
      (s) => s.chapterId,
      state.topicTaxonomy,
      subjectId,
      selectedTopicIds,
      selectedSubTopicIds,
    );
    const shortPrimary = pick(shortSplit.matched, shortLimit, 31);
    shorts =
      officialPattern && shortPrimary.length < shortLimit
        ? [...shortPrimary, ...pick(shortSplit.others, shortLimit - shortPrimary.length, 37)]
        : shortPrimary.length > 0
          ? shortPrimary
          : pick(allShorts, shortLimit, 31);

    const longSplit = prioritizeItemsByTopicScope(
      allLongs,
      (l) => `${l.question || ''} ${l.questionEn || ''} ${(l.answerPoints || []).join(' ')}`,
      (l) => l.chapterId,
      state.topicTaxonomy,
      subjectId,
      selectedTopicIds,
      selectedSubTopicIds,
    );
    const longPrimary = pick(longSplit.matched, longLimit, 47);
    longs =
      officialPattern && longPrimary.length < longLimit
        ? [...longPrimary, ...pick(longSplit.others, longLimit - longPrimary.length, 53)]
        : longPrimary.length > 0
          ? longPrimary
          : pick(allLongs, longLimit, 47);
  } else {
    shorts = pick(allShorts, shortLimit, 31);
    longs = pick(allLongs, longLimit, 47);
  }
  const bp = getBoardBlueprint(subjectId);

  return {
    id: `custom-${Date.now()}`,
    subjectId,
    subjectHindi: sub.nameHindi,
    title:
      customTitle ||
      `Custom Model Test — ${sub.nameHindi}${chapterIds.length ? ` (${chapterIds.length} Ch)` : ' (Full Syllabus)'}`,
    durationMinutes: durationMin,
    remainingSec: durationMin * 60,
    practiceMode,
    mcqChoiceCap: officialPattern ? Math.min(mcqs.length, bp.mcqCap) : mcqs.length,
    shortChoiceCap: officialPattern ? Math.min(shorts.length, bp.shortCap) : shorts.length,
    longChoiceCap: officialPattern ? Math.min(longs.length, bp.longCap) : longs.length,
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
  };
}

export async function startCustomTest(
  deps: CbtSessionBuilderDeps,
  subjectId: string,
  chapterIds: number[],
  mcqLimit: number,
  shortLimit: number,
  longLimit: number,
  durationMin: number,
  officialPattern: boolean,
  customTitle?: string,
  difficultyFilter: DifficultyMode = 'board',
  practiceMode: PracticeMode = 'timed',
  selectedTopicIds: string[] = [],
  selectedSubTopicIds: string[] = [],
): Promise<void> {
  const session = await buildQuestionPoolSession(
    deps,
    subjectId,
    chapterIds,
    mcqLimit,
    shortLimit,
    longLimit,
    durationMin,
    officialPattern,
    difficultyFilter,
    practiceMode,
    customTitle,
    undefined,
    selectedTopicIds,
    selectedSubTopicIds,
  );
  session.modeLabel = officialPattern ? 'BSEB Official Pattern' : practiceMode === 'timed' ? 'Timed Exam' : 'Practice Test';
  deps.requestLaunchExamSession(session);
}

export function getPracticeSetsCatalog(deps: CbtSessionBuilderDeps): PracticeCatalogItem[] {
  const { state } = deps;
  if (state.practiceSetsCatalogCache) return state.practiceSetsCatalogCache;
  const subs = deps.getVisibleSubjects();
  const catalog: PracticeCatalogItem[] = [];

  if (deps.isFeatureActive('cbt_model_papers')) {
    state.modelPapers
      .filter((p) => deps.isSubjectEnabled(p.subjectId))
      .forEach((p) => {
        catalog.push({
          id: p.id,
          category: 'models',
          categoryLabel: p.year === 2027 ? '2027 Official Board Setup' : 'Official BSEB Model Set',
          subjectId: p.subjectId,
          subjectHindi: p.subjectHindi,
          year: p.year,
          title: p.title,
          patternLabel: p.patternLabel,
          totalMarks: p.totalMarks,
          durationMinutes: p.durationMinutes || 195,
          predictedTopics: p.predictedTopics || [],
          mcqCount: p.mcqCount ?? p.mcqs?.length ?? 0,
          shortCount: p.shortCount ?? p.shortQuestions?.length ?? 0,
          longCount: p.longCount ?? p.longQuestions?.length ?? 0,
          sourceType: 'model',
        });
      });
  }

  const sentupYears = [2027, 2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018];
  const ncertThemes: Array<{ key: string; hi: string; ur: string }> = [
    { key: 'line1', hi: 'NCERT Line-by-Line Master — Part I (Units 1–2)', ur: 'این سی ای آر ٹی مکمل مشق — حصہ اول (نثر و خاکہ)' },
    { key: 'line2', hi: 'NCERT Line-by-Line Master — Part II (Core Chapters)', ur: 'این سی ای آر ٹی مکمل مشق — حصہ دوم (افسانہ و انشائیہ)' },
    { key: 'exemplar', hi: 'NCERT Exemplar Conceptual & Assertion-Reason Set', ur: 'تصوراتی و ادبی تنقید ماسٹر سیٹ (Exemplar)' },
    { key: 'diagram', hi: 'Diagram, Formula & Key-Term Master Drill', ur: 'اردو قواعد، اصنافِ ادب اور شعری اصطلاحات ماسٹر سیٹ' },
    { key: 'full', hi: 'Complete Syllabus NCERT Mastery Paper', ur: 'مکمل نصاب این سی ای آر ٹی ماسٹر پیپر' },
  ];

  subs.forEach((sub) => {
    const bp = getBoardBlueprint(sub.id);
    const isUr = isUrduSubjectId(sub.id);
    const marks = bp.totalMarks;
    const chCount = sub.chapterSummaries.length;

    catalog.push({
      id: `expected-2027-${sub.id}`,
      category: 'models',
      categoryLabel: '2027 High-Probability Board Set',
      subjectId: sub.id,
      subjectHindi: sub.nameHindi,
      year: 2027,
      title: isUr
        ? `بہار بورڈ 2027 متوقع گیس ماڈل پیپر — ${sub.nameHindi}`
        : `AbhyasOS High-Probability Expected Set — ${sub.nameHindi} (${sub.nameEnglish})`,
      patternLabel: isUr
        ? `مکمل ${marks} نمبر (۳ گھنٹے ۱۵ منٹ): ${bp.mcqTotal} معروضی (${bp.mcqCap} حل) · ${bp.shortTotal} مختصر (${bp.shortCap} حل) · ${bp.longTotal} طویل (${bp.longCap} حل)`
        : `Exact ${marks} Marks · 3h 15m (195m): ${bp.mcqTotal} MCQs (Attempt ${bp.mcqCap}) · ${bp.shortTotal} Short (${bp.shortCap}) · ${bp.longTotal} Long (${bp.longCap})`,
      totalMarks: marks,
      durationMinutes: 195,
      predictedTopics: sub.chapterSummaries.slice(0, 4).map((c) => c.titleHindi),
      mcqCount: bp.mcqTotal,
      shortCount: bp.shortTotal,
      longCount: bp.longTotal,
      sourceType: 'generated',
      difficulty: 'vvi',
      officialPattern: true,
      seed: hashStr(`expected-2027-${sub.id}`),
    });

    sentupYears.forEach((yr, idx) => {
      const isComp = yr !== 2027 && idx % 2 === 1;
      const kindLabel = yr === 2027 ? '2027 Sent-Up Setup Paper' : isComp ? 'Compartment Paper' : 'Sent-Up Exam Paper';
      const title = isUr
        ? `بہار بورڈ ${isComp ? 'کمپارٹمنٹل' : 'سینٹ اپ'} امتحان ${yr} — ${sub.nameHindi}`
        : `BSEB ${kindLabel} ${yr} — ${sub.nameHindi} (${sub.nameEnglish})`;
      const startIdx = idx % Math.max(1, chCount - 2);
      catalog.push({
        id: `sentup-${sub.id}-${yr}`,
        category: 'sentup',
        categoryLabel: `BSEB ${kindLabel}`,
        subjectId: sub.id,
        subjectHindi: sub.nameHindi,
        year: yr,
        title,
        patternLabel: isUr
          ? `مکمل ${marks} نمبر (${bp.mcqTotal} معروضی میں سے ${bp.mcqCap}، ${bp.shortTotal} مختصر میں سے ${bp.shortCap}، ${bp.longTotal} طویل میں سے ${bp.longCap})`
          : `Exact ${marks}M · 195m: ${bp.mcqTotal} MCQs (${bp.mcqCap}) · ${bp.shortTotal} 2M (${bp.shortCap}) · ${bp.longTotal} 5M (${bp.longCap})`,
        totalMarks: marks,
        durationMinutes: 195,
        predictedTopics: sub.chapterSummaries.slice(startIdx, startIdx + 3).map((c) => c.titleHindi),
        mcqCount: bp.mcqTotal,
        shortCount: bp.shortTotal,
        longCount: bp.longTotal,
        sourceType: 'generated',
        difficulty: 'board',
        officialPattern: true,
        seed: hashStr(`sentup-${sub.id}-${yr}`),
      });
    });

    ncertThemes.forEach((th, idx) => {
      const half = Math.max(1, Math.ceil(chCount / 2));
      let chSlice: number[] = [];
      if (idx === 0) chSlice = sub.chapterSummaries.slice(0, half).map((c) => c.id);
      else if (idx === 1) chSlice = sub.chapterSummaries.slice(half).map((c) => c.id);
      catalog.push({
        id: `ncert-${sub.id}-${th.key}`,
        category: 'ncert',
        categoryLabel: 'NCERT Exemplar & Master',
        subjectId: sub.id,
        subjectHindi: sub.nameHindi,
        year: 2026,
        title: isUr ? `${th.ur} — ${sub.nameHindi}` : `${th.hi} — ${sub.nameHindi}`,
        patternLabel: isUr
          ? 'تصوراتی اور نصابی معروضی + مختصر سوالات · ۴۵ منٹ'
          : 'Conceptual, Diagram & Assertion-Reason Practice · 45 Min',
        totalMarks: 40,
        durationMinutes: 45,
        predictedTopics: sub.chapterSummaries.slice(0, 3).map((c) => c.titleHindi),
        mcqCount: 25,
        shortCount: 5,
        longCount: 1,
        sourceType: 'generated',
        difficulty: 'ncert',
        chapterIds: chSlice,
        officialPattern: false,
        seed: hashStr(`ncert-${sub.id}-${th.key}`),
      });
    });

    for (let n = 1; n <= 10; n++) {
      const isRapid = n >= 6;
      const title = isRapid
        ? isUr
          ? `۱۵ منٹ تیز رفتار مشق (Rapid Drill) — سیٹ ${n} · ${sub.nameHindi}`
          : `15-Minute Rapid Drill — Set ${n} (${sub.nameHindi})`
        : isUr
          ? `بورڈ VVI گیس پیپر — سیٹ ${n} · ${sub.nameHindi}`
          : `Board VVI Guess Paper — Set ${n} (${sub.nameHindi})`;
      catalog.push({
        id: `vvi-${sub.id}-set${n}`,
        category: 'vvi',
        categoryLabel: isRapid ? '15-Min Rapid Drill' : 'Board VVI Guess Set',
        subjectId: sub.id,
        subjectHindi: sub.nameHindi,
        year: 2026,
        title,
        patternLabel: isRapid
          ? isUr
            ? '۲۰ اہم ترین معروضی سوالات · ۱۵ منٹ اسپیڈ ڈرل'
            : '20 High-Yield MCQs · 15-Min Speed Drill'
          : isUr
            ? 'اہم ترین بورڈ گیس پیپر: ۳۵ معروضی + ۸ مختصر + ۳ طویل'
            : 'High-Probability Board Guess: 35 MCQs · 8 Short (2M) · 3 Long (5M)',
        totalMarks: isRapid ? 20 : 66,
        durationMinutes: isRapid ? 15 : 90,
        predictedTopics: [],
        mcqCount: isRapid ? 20 : 35,
        shortCount: isRapid ? 0 : 8,
        longCount: isRapid ? 0 : 3,
        sourceType: 'generated',
        difficulty: 'vvi',
        officialPattern: false,
        seed: hashStr(`vvi-${sub.id}-set${n}`),
      });
    }
  });

  state.practiceSetsCatalogCache = catalog;
  return catalog;
}

export async function buildSessionFromCatalogItem(
  deps: CbtSessionBuilderDeps,
  item: PracticeCatalogItem,
  modeOverride?: PracticeMode,
): Promise<ActiveTestSession> {
  const mode = modeOverride || deps.state.launchPracticeMode || 'timed';
  if (item.sourceType === 'model') {
    const p = await deps.ensureModelPaperLoaded(item.subjectId, item.id);
    const mcqs = p.mcqs || [];
    const shortQuestions = p.shortQuestions || [];
    const longQuestions = p.longQuestions || [];
    return {
      id: `${p.id}-${Date.now()}`,
      subjectId: p.subjectId,
      subjectHindi: p.subjectHindi,
      title: p.title,
      durationMinutes: p.durationMinutes || 195,
      remainingSec: (p.durationMinutes || 195) * 60,
      practiceMode: mode,
      mcqChoiceCap: p.mcqChoiceCap || Math.max(1, Math.floor(mcqs.length / 2)),
      shortChoiceCap: p.shortChoiceCap || Math.max(1, Math.floor(shortQuestions.length / 2)),
      longChoiceCap: p.longChoiceCap || Math.max(1, Math.floor(longQuestions.length / 2)),
      mcqs,
      shortQuestions,
      longQuestions,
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
  }
  return buildQuestionPoolSession(
    deps,
    item.subjectId,
    item.chapterIds || [],
    item.mcqCount,
    item.shortCount,
    item.longCount,
    item.durationMinutes,
    !!item.officialPattern,
    item.difficulty || 'board',
    mode,
    item.title,
    item.seed,
  );
}

export async function startModelPaper(deps: CbtSessionBuilderDeps, paperId: string): Promise<void> {
  if (!deps.isFeatureActive('cbt_model_papers')) return;
  await deps.ensureModelPapersLoaded();
  const catalog = getPracticeSetsCatalog(deps);
  const item = catalog.find((x) => x.id === paperId) || catalog[0];
  if (!item) return;
  const session = await buildSessionFromCatalogItem(deps, item);
  session.modeLabel = item.categoryLabel || 'BSEB Model Paper';
  deps.requestLaunchExamSession(session);
}
