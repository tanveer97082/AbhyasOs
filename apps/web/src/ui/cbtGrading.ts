import type { AppState } from '../main';
import type { AppFeatureId } from '../services/featureControlService';
import type {
  ActiveTestSession,
  McqItem,
  SubTopicRouteMeta,
  SubjectiveItem,
  TestHistoryEntry,
  TestResultSummary,
} from '@shared/types/appTypes';
import type { AttemptRecord } from '@shared/utils/examPackUiShared';
import {
  autoGradeSubjectiveAnswer,
  type SubjectiveRubricResult,
} from '@shared/data/examCalendarData';
import { evaluateBsebChoiceRule, getLocalDateKey } from '@shared/data/examMasteryTools';
import { saveQuickRevState } from './revisionPage';
import { getStudentIdentity, submitLeaderboardScore } from '@shared/data/communitySync';
import { hashStr } from '@shared/utils/bsebBlueprint';
import { esc, escMath } from '@shared/utils/mathSanitizer';
import { formatHalfMark } from './cbtHelpers';

export type ResolvedQuestionSubTopic = {
  subTopicId: string;
  subTopicCode: string;
  subTopicLabel: string;
  unitLabel: string;
  chapterTitle: string;
};

export interface CbtGradingDeps {
  state: Pick<
    AppState,
    | 'activeTest'
    | 'activeLiveEventId'
    | 'analytics'
    | 'autoGradeDetails'
    | 'autoGradeFeedback'
    | 'cbtChoiceNotice'
    | 'cbtPaletteOpen'
    | 'cbtReviewFilter'
    | 'cbtSubmitConfirmOpen'
    | 'cbtVoiceStatus'
    | 'omrDrawerOpen'
    | 'quickRev'
    | 'settings'
    | 'webOcrPreviews'
  >;
  ui: (en: string, hi: string) => string;
  getEffectiveCbtLang: (subjectId: string) => 'hi' | 'en' | 'both';
  resolveSubjPoints: (s: SubjectiveItem, useEn: boolean) => string[];
  resolveSubjQuestion: (s: SubjectiveItem, useEn: boolean) => string;
  resolveQuestionSubTopic: (
    subjectId: string,
    chapterId: number,
    questionText: string,
    useEn: boolean,
  ) => ResolvedQuestionSubTopic;
  recordTopicAttempt: (
    subjectId: string,
    chapterId: number,
    topic: string,
    isCorrect: boolean,
    meta?: SubTopicRouteMeta & { lastSource?: 'mcq' | 'short' | 'long' | 'rev' },
  ) => void;
  recordSubjectiveMistake: (
    subjectId: string,
    chapterId: number,
    q: SubjectiveItem,
    kind: 'short' | 'long',
    rubric: SubjectiveRubricResult,
    subTopic: SubTopicRouteMeta,
  ) => void;
  recordQuickRevMistake: (
    subjectId: string,
    chapterId: number,
    m: McqItem,
    subTopic: SubTopicRouteMeta,
  ) => void;
  clearQuickRevMistake: (id: string) => void;
  isFeatureActive: (featureId: AppFeatureId) => boolean;
  persistAnalytics: () => void;
  renderApp: () => void;
  stopCbtTimer: () => void;
  stopCbtVoiceDictation: (silent?: boolean) => void;
  ensureCbtSessionMeta: (t: ActiveTestSession) => void;
  recordAttempts: (items: AttemptRecord[]) => void;
  recordTodayStudyActivity: () => void;
  recordSystemLiveEventArchive: (item: {
    eventId: string;
    title: string;
    subjectId: string;
    durationMinutes?: number;
    startedAtIso?: string;
  }) => void;
  syncMyStudyXpWeb: (force?: boolean) => Promise<void>;
  exitExamLockShield: () => void;
  triggerCompletionPop: (label: string) => void;
}

export function evaluateSingleSubjectiveQuestion(
  deps: CbtGradingDeps,
  t: ActiveTestSession,
  kind: 'short' | 'long',
  idx: number,
  useEnSubj: boolean,
  autoRouteWeak: boolean,
  respectManualScore = false,
): {
  graded: SubjectiveRubricResult;
  subTopic: ResolvedQuestionSubTopic;
  weakTagged: boolean;
} | null {
  const { state, ui } = deps;
  const q = kind === 'short' ? t.shortQuestions[idx] : t.longQuestions[idx];
  if (!q) return null;
  const maxMarks = kind === 'short' ? 2 : 5;
  const cbId = `${kind}_${idx}`;
  const draft = ((kind === 'short' ? t.shortDrafts[idx] : t.longDrafts[idx]) || '').trim();
  const hasPhoto = Boolean(state.webOcrPreviews[cbId]);
  const pts = deps.resolveSubjPoints(q, useEnSubj);
  const qText = deps.resolveSubjQuestion(q, useEnSubj);
  const graded: SubjectiveRubricResult = draft.length > 0
    ? autoGradeSubjectiveAnswer(draft, pts, maxMarks, qText)
    : {
        score: hasPhoto ? 0.5 : 0,
        maxMarks,
        percentage: hasPhoto ? Math.round((0.5 / maxMarks) * 100) : 0,
        matchedPoints: 0,
        totalPoints: pts.length,
        matchedPointsList: [],
        missedPoints: pts.slice(0, 4),
        feedback: hasPhoto
          ? ui(
              'Handwritten photo attached without extracted text — compare with official NCERT points below.',
              'हस्तलिखित फ़ोटो संलग्न है (बिना OCR टेक्स्ट) — नीचे आधिकारिक NCERT बिंदुओं से मिलान करें।',
            )
          : ui('Not attempted.', 'उत्तर नहीं लिखा गया।'),
        breakdown: { concepts: false, definitions: false, equationsUnits: false, diagramsExamples: false },
      };
  const cid = q.chapterId || 1;
  const subTopic = deps.resolveQuestionSubTopic(t.subjectId, cid, `${q.question} ${q.questionEn || ''}`, useEnSubj);
  const engineLabel = 'Offline NCERT Rubric';

  const scoresMap = kind === 'short' ? t.shortScores : t.longScores;
  const revealedMap = kind === 'short' ? t.shortRevealed : t.longRevealed;
  const cap = kind === 'short' ? t.shortChoiceCap : t.longChoiceCap;
  const shouldAssignScore = !respectManualScore || scoresMap[idx] === undefined;
  if (shouldAssignScore && (draft.length > 0 || hasPhoto)) {
    if (t.submitted || scoresMap[idx] !== undefined || Object.keys(scoresMap).length < cap) {
      scoresMap[idx] = Math.round(graded.score * 2) / 2;
    }
  }
  revealedMap[idx] = true;

  const effectiveScore = Math.round((typeof scoresMap[idx] === 'number' ? scoresMap[idx] : graded.score) * 2) / 2;
  const effectivePct = Math.round((effectiveScore / maxMarks) * 100);
  const weakTagged = (draft.length > 0 || hasPhoto) && effectivePct < 60;

  state.autoGradeDetails[cbId] = {
    ...graded,
    score: effectiveScore,
    percentage: effectivePct,
    engine: engineLabel,
    subTopicLabel: subTopic.subTopicLabel,
    weakTagged,
  };
  state.autoGradeFeedback[cbId] = `[${engineLabel}] ${formatHalfMark(effectiveScore)}/${maxMarks} (${effectivePct}%) · ${graded.feedback}`;

  if (autoRouteWeak && (draft.length > 0 || hasPhoto)) {
    const subjMistakeId = `subj_${kind}_${t.subjectId}_${cid}_${hashStr(q.question.slice(0, 80))}`;
    if (effectivePct < 60) {
      deps.recordTopicAttempt(t.subjectId, cid, subTopic.subTopicLabel, false, {
        ...subTopic,
        lastSource: kind,
      });
      deps.recordSubjectiveMistake(t.subjectId, cid, q, kind, { ...graded, score: effectiveScore, percentage: effectivePct }, subTopic);
    } else {
      deps.recordTopicAttempt(t.subjectId, cid, subTopic.subTopicLabel, true, {
        ...subTopic,
        lastSource: kind,
      });
      deps.clearQuickRevMistake(subjMistakeId);
    }
  }

  return { graded: { ...graded, score: effectiveScore, percentage: effectivePct }, subTopic, weakTagged };
}

export function recalculateSubmittedSummary(t: ActiveTestSession): void {
  if (!t.submitted || !t.resultSummary) return;
  const shortEval = evaluateBsebChoiceRule(t.shortScores, t.shortChoiceCap);
  let shortEarned = 0;
  shortEval.countedSet.forEach((i) => {
    shortEarned += Number(t.shortScores[i] || 0);
  });
  shortEarned = Math.round(shortEarned * 2) / 2;

  const longEval = evaluateBsebChoiceRule(t.longScores, t.longChoiceCap);
  let longEarned = 0;
  longEval.countedSet.forEach((i) => {
    longEarned += Number(t.longScores[i] || 0);
  });
  longEarned = Math.round(longEarned * 2) / 2;

  const totalEarned = Math.round((t.resultSummary.mcqEarned + shortEarned + longEarned) * 2) / 2;
  const totalMax = Math.max(1, t.resultSummary.totalMax);
  t.resultSummary.shortEarned = shortEarned;
  t.resultSummary.longEarned = longEarned;
  t.resultSummary.totalEarned = totalEarned;
  t.resultSummary.percentage = Math.round((totalEarned / totalMax) * 100);
  const attemptedMax = (t.resultSummary.mcqAttempted || 0) + shortEval.countedSet.size * 2 + longEval.countedSet.size * 5;
  t.resultSummary.accuracyPct = attemptedMax > 0 ? Math.min(100, Math.round((totalEarned / attemptedMax) * 100)) : 0;
}

export function renderAutoGradeCardHtml(
  state: Pick<AppState, 'autoGradeDetails' | 'autoGradeFeedback'>,
  ui: (en: string, hi: string) => string,
  cbId: string,
): string {
  const det = state.autoGradeDetails[cbId];
  if (!det) {
    const fb = state.autoGradeFeedback[cbId];
    return fb ? `<div class="auto-grade-feedback" style="direction:ltr;">✨ ${esc(fb)}</div>` : '';
  }
  const pct = det.percentage;
  const scoreTone = pct >= 80 ? 'var(--ok)' : pct >= 60 ? 'var(--brand-dark)' : 'var(--danger)';
  const dims = det.breakdown;
  return `
    <div class="rubric-eval-card" style="direction:ltr;">
      <div class="rubric-eval-head">
        <span style="font-weight:900;color:${scoreTone};">✨ ${ui('AI Score', 'मूल्यांकन अंक')}: ${formatHalfMark(det.score)}/${det.maxMarks} (${pct}%)</span>
        <span class="rubric-engine-tag">${esc(det.engine)}</span>
        ${det.weakTagged ? `<span class="rubric-weak-tag">⚠ ${ui('Weak Topic (<60%) · Added to Mistake Book', 'कमज़ोर टॉपिक (<60%) · मिस्टेक बुक में जुड़ा')}</span>` : ''}
      </div>
      <div class="rubric-eval-sub">${esc(det.feedback)}${det.subTopicLabel ? ` · 🎯 ${esc(det.subTopicLabel)}` : ''}</div>
      <div class="rubric-dim-row">
        <span class="rubric-dim-chip ${dims.concepts ? 'hit' : ''}">${dims.concepts ? '✓' : '○'} ${ui('Key Concepts', 'मुख्य अवधारणा')}</span>
        <span class="rubric-dim-chip ${dims.definitions ? 'hit' : ''}">${dims.definitions ? '✓' : '○'} ${ui('Definitions', 'परिभाषा')}</span>
        <span class="rubric-dim-chip ${dims.equationsUnits ? 'hit' : ''}">${dims.equationsUnits ? '✓' : '○'} ${ui('Equations/Units', 'सूत्र/मात्रक')}</span>
        <span class="rubric-dim-chip ${dims.diagramsExamples ? 'hit' : ''}">${dims.diagramsExamples ? '✓' : '○'} ${ui('Diagrams/Examples', 'आरेख/उदाहरण')}</span>
      </div>
      ${
        det.missedPoints.length > 0
          ? `<div class="rubric-missed-box">
               <div class="rubric-missed-title">✗ ${ui('Missed NCERT Marking Points:', 'छूटे हुए NCERT अंकन बिंदु:')}</div>
               <ul>${det.missedPoints.slice(0, 4).map((mp) => `<li>${escMath(mp)}</li>`).join('')}</ul>
             </div>`
          : `<div style="font-size:11.4px;font-weight:700;color:var(--ok);margin-top:4px;">✓ ${ui('All key NCERT marking points covered!', 'सभी प्रमुख NCERT अंकन बिंदु शामिल हैं!')}</div>`
      }
    </div>
  `;
}

export function triggerWebImageOcrFallback(deps: CbtGradingDeps, cbId: string): void {
  const { state, ui } = deps;
  if (!deps.isFeatureActive('ocr_tools')) return;
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.setAttribute('capture', 'environment');
  input.style.display = 'none';
  document.body.appendChild(input);

  const cleanup = () => {
    try {
      input.remove();
    } catch {
      // ignore
    }
  };

  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    cleanup();
    if (!file) return;

    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });

    if (dataUrl) {
      state.webOcrPreviews[cbId] = dataUrl;
    }

    let extracted = '';
    try {
      const winAny = window as unknown as {
        TextDetector?: new () => { detect: (_img: ImageBitmap) => Promise<Array<{ rawValue?: string }>> };
      };
      if (typeof winAny.TextDetector === 'function' && typeof createImageBitmap === 'function') {
        const bitmap = await createImageBitmap(file);
        const detector = new winAny.TextDetector();
        const blocks = await detector.detect(bitmap);
        extracted = blocks
          .map((b) => String(b.rawValue || '').trim())
          .filter(Boolean)
          .join('\n')
          .trim();
        bitmap.close?.();
      }
    } catch {
      extracted = '';
    }

    const t = state.activeTest;
    if (t && (cbId.startsWith('short_') || cbId.startsWith('long_'))) {
      const kind: 'short' | 'long' = cbId.startsWith('short_') ? 'short' : 'long';
      const idx = Number(cbId.slice(kind === 'short' ? 6 : 5));
      if (extracted) {
        if (kind === 'short') {
          t.shortDrafts[idx] = t.shortDrafts[idx] ? `${t.shortDrafts[idx]}\n${extracted}` : extracted;
        } else {
          t.longDrafts[idx] = t.longDrafts[idx] ? `${t.longDrafts[idx]}\n${extracted}` : extracted;
        }
      }
      if (t.submitted && extracted) {
        const useEnSubj = deps.getEffectiveCbtLang(t.subjectId) === 'en';
        evaluateSingleSubjectiveQuestion(deps, t, kind, idx, useEnSubj, false, false);
        recalculateSubmittedSummary(t);
      } else {
        state.cbtVoiceStatus = extracted
          ? ui('✓ Photo attached & handwritten text scanned!', '✓ फ़ोटो संलग्न और टेक्स्ट स्कैन हो गया!')
          : ui('✓ Handwritten answer photo attached (evaluated after exam submission).', '✓ हस्तलिखित उत्तर फ़ोटो संलग्न हो गई (सबमिट पर मूल्यांकन होगा)।');
      }
      state.analytics.resumableTest = t;
      deps.persistAnalytics();
      deps.renderApp();
    }
  });

  input.click();
}

export function submitActiveTest(deps: CbtGradingDeps): void {
  const { state, ui } = deps;
  const t = state.activeTest;
  if (!t || t.submitted) return;
  deps.stopCbtTimer();
  deps.stopCbtVoiceDictation(true);
  deps.ensureCbtSessionMeta(t);
  state.cbtPaletteOpen = false;
  state.cbtSubmitConfirmOpen = false;
  state.omrDrawerOpen = false;
  state.cbtChoiceNotice = '';
  state.cbtReviewFilter = 'all';
  t.submitted = true;

  const useEnSubj = deps.getEffectiveCbtLang(t.subjectId) === 'en';
  const mcqEval = evaluateBsebChoiceRule(t.mcqAnswers, t.mcqChoiceCap);
  let mcqCorrect = 0;
  let mcqWrong = 0;
  let mistakesAddedCount = 0;
  const chDelta: Record<
    string,
    { subjectId: string; subjectHindi: string; chapterId: number; chapterTitle: string; correct: number; total: number }
  > = {};
  const weakSubTopics: NonNullable<TestResultSummary['weakSubTopics']> = [];
  const seenWeakKeys = new Set<string>();

  const pushWeakSubTopic = (
    cid: number,
    subTopic: ResolvedQuestionSubTopic,
    source: 'mcq' | 'short' | 'long',
    scoreText: string,
  ) => {
    const wk = `${cid}::${subTopic.subTopicCode}::${source}`;
    if (seenWeakKeys.has(wk)) return;
    seenWeakKeys.add(wk);
    weakSubTopics.push({
      subjectId: t.subjectId,
      chapterId: cid,
      unitLabel: subTopic.unitLabel,
      subTopicCode: subTopic.subTopicCode,
      subTopicLabel: subTopic.subTopicLabel,
      source,
      scoreText,
    });
  };

  const boardAttempts: AttemptRecord[] = [];
  t.mcqs.forEach((m, idx) => {
    const picked = t.mcqAnswers[idx];
    if (picked !== undefined) {
      const ok = picked === m.correctIndex;
      const isCountedByOmr = mcqEval.countedSet.has(idx);
      if (isCountedByOmr) {
        if (ok) mcqCorrect++;
        else mcqWrong++;
      }
      const cid = m.chapterId || 1;
      const subTopic = deps.resolveQuestionSubTopic(
        t.subjectId,
        cid,
        `${m.question} ${m.questionEn || ''}`,
        useEnSubj,
      );
      deps.recordTopicAttempt(t.subjectId, cid, subTopic.subTopicLabel, ok, {
        ...subTopic,
        lastSource: 'mcq',
      });
      if (isCountedByOmr) {
        boardAttempts.push({
          id: `board-${Date.now()}-${idx}`,
          ts: Date.now(),
          scope: 'board',
          source: 'boardtest',
          subject: t.subjectHindi || t.subjectId,
          subjectId: t.subjectId,
          chapterId: cid,
          chapterTitle: m.chapterTitle || subTopic.chapterTitle || `Chapter ${cid}`,
          correct: ok,
          attempted: true,
          topic: subTopic.subTopicCode || subTopic.subTopicLabel || '',
        });
      }
      if (!ok) {
        deps.recordQuickRevMistake(t.subjectId, cid, m, subTopic);
        mistakesAddedCount++;
        pushWeakSubTopic(cid, subTopic, 'mcq', '0/1 MCQ');
      } else {
        deps.clearQuickRevMistake(`${t.subjectId}_${cid}_${hashStr(m.question.slice(0, 80))}`);
      }
      const key = `${t.subjectId}_${cid}`;
      if (!chDelta[key]) {
        chDelta[key] = {
          subjectId: t.subjectId,
          subjectHindi: t.subjectHindi,
          chapterId: cid,
          chapterTitle: m.chapterTitle || subTopic.chapterTitle || `Chapter ${cid}`,
          correct: 0,
          total: 0,
        };
      }
      chDelta[key].total += 1;
      if (ok) chDelta[key].correct += 1;
    }
  });

  deps.recordAttempts(boardAttempts);

  let shortAttemptedCount = 0;
  t.shortQuestions.forEach((s, idx) => {
    const draft = (t.shortDrafts[idx] || '').trim();
    const hasPhoto = Boolean(state.webOcrPreviews[`short_${idx}`]);
    if (draft.length > 0 || hasPhoto) {
      shortAttemptedCount++;
      const res = evaluateSingleSubjectiveQuestion(deps, t, 'short', idx, useEnSubj, true, false);
      if (res) {
        const cid = s.chapterId || 1;
        const key = `${t.subjectId}_${cid}`;
        if (!chDelta[key]) {
          chDelta[key] = {
            subjectId: t.subjectId,
            subjectHindi: t.subjectHindi,
            chapterId: cid,
            chapterTitle: s.chapterTitle || res.subTopic.chapterTitle || `Chapter ${cid}`,
            correct: 0,
            total: 0,
          };
        }
        chDelta[key].total += 1;
        if (res.graded.percentage >= 60) {
          chDelta[key].correct += 1;
        } else {
          mistakesAddedCount++;
          pushWeakSubTopic(cid, res.subTopic, 'short', `${formatHalfMark(res.graded.score)}/2 (${res.graded.percentage}%)`);
        }
      }
    }
  });
  const shortEval = evaluateBsebChoiceRule(t.shortScores, t.shortChoiceCap);
  let shortEarned = 0;
  shortEval.countedSet.forEach((idx) => {
    shortEarned += Number(t.shortScores[idx] || 0);
  });
  shortEarned = Math.round(shortEarned * 2) / 2;

  let longAttemptedCount = 0;
  t.longQuestions.forEach((l, idx) => {
    const draft = (t.longDrafts[idx] || '').trim();
    const hasPhoto = Boolean(state.webOcrPreviews[`long_${idx}`]);
    if (draft.length > 0 || hasPhoto) {
      longAttemptedCount++;
      const res = evaluateSingleSubjectiveQuestion(deps, t, 'long', idx, useEnSubj, true, false);
      if (res) {
        const cid = l.chapterId || 1;
        const key = `${t.subjectId}_${cid}`;
        if (!chDelta[key]) {
          chDelta[key] = {
            subjectId: t.subjectId,
            subjectHindi: t.subjectHindi,
            chapterId: cid,
            chapterTitle: l.chapterTitle || res.subTopic.chapterTitle || `Chapter ${cid}`,
            correct: 0,
            total: 0,
          };
        }
        chDelta[key].total += 1;
        if (res.graded.percentage >= 60) {
          chDelta[key].correct += 1;
        } else {
          mistakesAddedCount++;
          pushWeakSubTopic(cid, res.subTopic, 'long', `${formatHalfMark(res.graded.score)}/5 (${res.graded.percentage}%)`);
        }
      }
    }
  });
  const longEval = evaluateBsebChoiceRule(t.longScores, t.longChoiceCap);
  let longEarned = 0;
  longEval.countedSet.forEach((idx) => {
    longEarned += Number(t.longScores[idx] || 0);
  });
  longEarned = Math.round(longEarned * 2) / 2;

  deps.recordTodayStudyActivity();
  const todayKey = getLocalDateKey();
  if (!state.quickRev.dailyProgress || state.quickRev.dailyProgress.date !== todayKey) {
    state.quickRev.dailyProgress = { date: todayKey, chaptersDone: [], cardsReviewed: 0, testsDone: 0 };
  }
  state.quickRev.dailyProgress.testsDone += 1;
  saveQuickRevState(state.quickRev);

  const mcqMax = Math.min(t.mcqChoiceCap, t.mcqs.length);
  const shortMax = Math.min(t.shortChoiceCap, t.shortQuestions.length) * 2;
  const longMax = Math.min(t.longChoiceCap, t.longQuestions.length) * 5;
  const totalEarned = Math.round((mcqCorrect + shortEarned + longEarned) * 2) / 2;
  const totalMax = Math.max(1, mcqMax + shortMax + longMax);
  const pct = Math.round((totalEarned / totalMax) * 100);

  const attemptedMaxMarks =
    mcqEval.countedCount +
    shortEval.countedCount * 2 +
    longEval.countedCount * 5;
  const accuracyPct = attemptedMaxMarks > 0 ? Math.round((totalEarned / attemptedMaxMarks) * 100) : 0;

  const sectionTimeSec = {
    A: t.sectionTimeSec?.A || 0,
    B: t.sectionTimeSec?.B || 0,
    C: t.sectionTimeSec?.C || 0,
  };
  const totalTimeSec = t.elapsedSec || sectionTimeSec.A + sectionTimeSec.B + sectionTimeSec.C;

  const focusSwitches = t.focusSwitches || 0;
  const integrityVerified = focusSwitches === 0 && !t.autoSubmittedByProctor;
  const subjEarnedCombined = Math.round((shortEarned + longEarned) * 2) / 2;
  const subjMaxCombined = shortMax + longMax;
  const totalQuestionsCount = t.mcqs.length + t.shortQuestions.length + t.longQuestions.length;
  let subjStrongCount = 0;
  let subjWeakCount = 0;
  shortEval.countedSet.forEach((idx) => {
    if (Number(t.shortScores[idx] || 0) >= 1.2) subjStrongCount += 1;
    else subjWeakCount += 1;
  });
  longEval.countedSet.forEach((idx) => {
    if (Number(t.longScores[idx] || 0) >= 3) subjStrongCount += 1;
    else subjWeakCount += 1;
  });
  const totalCorrectItems = mcqCorrect + subjStrongCount;
  const totalWrongItems = mcqWrong + subjWeakCount;
  const totalAttemptedItems = mcqEval.countedCount + shortEval.countedCount + longEval.countedCount;
  const totalUnattemptedItems = Math.max(0, totalQuestionsCount - (mcqEval.attemptedCount + shortAttemptedCount + longAttemptedCount));

  t.resultSummary = {
    mcqEarned: mcqCorrect,
    mcqMax,
    mcqAttempted: mcqEval.attemptedCount,
    mcqCorrectCount: mcqCorrect,
    mcqWrongCount: mcqWrong,
    mcqUnattemptedCount: Math.max(0, t.mcqs.length - mcqEval.attemptedCount),
    mcqIgnoredExtra: mcqEval.excessCount,
    shortEarned,
    shortMax,
    shortAttemptedCount,
    shortIgnoredExtra: shortEval.excessCount,
    longEarned,
    longMax,
    longAttemptedCount,
    longIgnoredExtra: longEval.excessCount,
    totalEarned,
    totalMax,
    percentage: pct,
    accuracyPct,
    totalTimeSec,
    sectionTimeSec,
    chapterBreakdown: Object.values(chDelta),
    weakSubTopics,
    mistakesAddedCount,
    focusSwitches,
    integrityVerified,
    examLocked: Boolean(t.examLocked),
    wasOffline: Boolean(t.wasOffline),
    autoSubmittedByProctor: Boolean(t.autoSubmittedByProctor),
  };

  const today = new Date().toISOString().slice(0, 10);
  if (state.analytics.lastPracticeDate !== today) {
    state.analytics.streakDays += 1;
    state.analytics.lastPracticeDate = today;
  }

  const weakChaptersForHistory = Object.values(chDelta)
    .map((cb) => ({
      subjectId: cb.subjectId,
      chapterId: cb.chapterId,
      chapterTitle: cb.chapterTitle,
      pct: Math.round((cb.correct / Math.max(1, cb.total)) * 100),
    }))
    .filter((cb) => cb.pct < 75)
    .sort((a, b) => a.pct - b.pct);

  const resolvedLiveEventId = t.eventId || state.activeLiveEventId || '';
  const resolvedModeTag = t.modeTag || (resolvedLiveEventId ? 'mega' : 'practice');
  const resolvedIsLiveTest = Boolean(
    resolvedModeTag === 'mega' || resolvedLiveEventId || /\blive\b/i.test(t.title || '') || /\blive\b/i.test(t.modeLabel || ''),
  );

  const historyEntry: TestHistoryEntry = {
    id: `${t.id}-${Date.now()}`,
    title: t.title,
    subjectId: t.subjectId,
    subjectHindi: t.subjectHindi,
    modeLabel: resolvedIsLiveTest ? ui('Live Test', 'लाइव टेस्ट') : t.modeLabel || (t.durationMinutes > 0 ? 'Timed CBT Exam' : 'Practice Test'),
    practiceMode: t.practiceMode || 'timed',
    eventId: resolvedLiveEventId || undefined,
    modeTag: resolvedModeTag,
    isLiveTest: resolvedIsLiveTest,
    mcqEarned: mcqCorrect,
    mcqMax,
    shortEarned,
    shortMax,
    longEarned,
    longMax,
    subjEarned: subjEarnedCombined,
    subjMax: subjMaxCombined,
    totalEarned,
    totalMax,
    percentage: pct,
    accuracyPct,
    questionsAttempted: totalAttemptedItems,
    choiceCapTotal: (t.mcqChoiceCap || mcqMax) + (t.shortChoiceCap || Math.round(shortMax / 2)) + (t.longChoiceCap || Math.round(longMax / 5)),
    correctCount: totalCorrectItems,
    wrongCount: totalWrongItems,
    unattemptedCount: totalUnattemptedItems,
    totalQuestions: totalQuestionsCount,
    durationSec: totalTimeSec,
    sectionTimeSec,
    date: today,
    timestampIso: new Date().toISOString(),
    focusSwitches,
    integrityVerified,
    examLocked: Boolean(t.examLocked),
    wasOffline: Boolean(t.wasOffline),
    autoSubmittedByProctor: Boolean(t.autoSubmittedByProctor),
    weakChapters: weakChaptersForHistory,
    reviewSnapshot: {
      mcqs: t.mcqs,
      shortQuestions: t.shortQuestions,
      longQuestions: t.longQuestions,
      mcqAnswers: { ...t.mcqAnswers },
      shortDrafts: { ...t.shortDrafts },
      longDrafts: { ...t.longDrafts },
      shortScores: { ...t.shortScores },
      longScores: { ...t.longScores },
      mcqChoiceCap: t.mcqChoiceCap,
      shortChoiceCap: t.shortChoiceCap,
      longChoiceCap: t.longChoiceCap,
      autoGradeDetails: { ...state.autoGradeDetails },
    },
  };

  if (resolvedIsLiveTest) {
    deps.recordSystemLiveEventArchive({
      eventId: resolvedLiveEventId || historyEntry.id,
      title: t.title,
      subjectId: t.subjectId,
      durationMinutes: t.durationMinutes || Math.max(1, Math.round(totalTimeSec / 60)),
      startedAtIso: historyEntry.timestampIso,
    });
  }

  state.analytics.history.unshift(historyEntry);
  state.analytics.history = state.analytics.history.slice(0, 80);

  const prevSub = state.analytics.subjectStats[t.subjectId] || { attempts: 0, avgPct: 0 };
  const nextAttempts = prevSub.attempts + 1;
  state.analytics.subjectStats[t.subjectId] = {
    attempts: nextAttempts,
    avgPct: (prevSub.avgPct * prevSub.attempts + pct) / nextAttempts,
  };

  Object.entries(chDelta).forEach(([k, d]) => {
    const prev = state.analytics.chapterStats[k] || { ...d, correct: 0, total: 0 };
    prev.correct += d.correct;
    prev.total += d.total;
    state.analytics.chapterStats[k] = prev;
  });

  const idInfo = getStudentIdentity(state.settings.studentName || 'Student');
  submitLeaderboardScore({
    studentName: idInfo.studentName,
    district: idInfo.district,
    subjectId: t.subjectId,
    eventId: t.eventId || state.activeLiveEventId || undefined,
    modeTag: t.modeTag || (t.eventId || state.activeLiveEventId ? 'mega' : 'practice'),
    score: totalEarned,
    maxMarks: totalMax,
    accuracyPct: Math.max(0, Math.min(100, accuracyPct)),
    durationSec: Number(t.elapsedSec || 0),
  });
  void deps.syncMyStudyXpWeb(true);
  state.activeLiveEventId = '';
  state.analytics.resumableTest = null;
  deps.exitExamLockShield();
  deps.persistAnalytics();
  deps.triggerCompletionPop(
    t.autoSubmittedByProctor
      ? ui(`Exam Auto-Submitted · ${pct}%`, `परीक्षा स्वतः सबमिट · ${pct}%`)
      : ui(`Exam Evaluated · ${pct}%`, `परीक्षा मूल्यांकन पूर्ण · ${pct}%`),
  );
  deps.renderApp();
  document.getElementById('mainViewport')?.scrollTo(0, 0);
}
