import type { ActiveTestSession, TestHistoryEntry } from '@shared/types/appTypes';

export type CbtTileStatus =
  | 'not-visited'
  | 'not-answered'
  | 'answered'
  | 'marked'
  | 'answered-marked';

export function formatTimer(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  return h > 0 ? `${h}:${pad(m)}:${pad(r)}` : `${pad(m)}:${pad(r)}`;
}

export function getCbtSectionTotal(t: ActiveTestSession, sec: 'A' | 'B' | 'C'): number {
  if (sec === 'A') return t.mcqs.length;
  if (sec === 'B') return t.shortQuestions.length;
  return t.longQuestions.length;
}

export function getCbtSectionCap(t: ActiveTestSession, sec: 'A' | 'B' | 'C'): number {
  if (sec === 'A') return Math.min(t.mcqChoiceCap, t.mcqs.length);
  if (sec === 'B') return Math.min(t.shortChoiceCap, t.shortQuestions.length);
  return Math.min(t.longChoiceCap, t.longQuestions.length);
}

export function ensureCbtSessionMetaPure(
  t: ActiveTestSession,
  activeSection: 'A' | 'B' | 'C',
): 'A' | 'B' | 'C' {
  if (!t.currentIndex) t.currentIndex = { A: 0, B: 0, C: 0 };
  if (!t.visited) t.visited = { A: {}, B: {}, C: {} };
  if (!t.markedForReview) t.markedForReview = { A: {}, B: {}, C: {} };
  if (!t.sectionTimeSec) t.sectionTimeSec = { A: 0, B: 0, C: 0 };
  if (typeof t.elapsedSec !== 'number') t.elapsedSec = 0;

  t.currentIndex.A = Math.max(0, Math.min(Math.max(0, t.mcqs.length - 1), t.currentIndex.A || 0));
  t.currentIndex.B = Math.max(0, Math.min(Math.max(0, t.shortQuestions.length - 1), t.currentIndex.B || 0));
  t.currentIndex.C = Math.max(0, Math.min(Math.max(0, t.longQuestions.length - 1), t.currentIndex.C || 0));

  let resolvedSection = activeSection;
  if (resolvedSection === 'A' && t.mcqs.length === 0) {
    resolvedSection = t.shortQuestions.length > 0 ? 'B' : 'C';
  } else if (resolvedSection === 'B' && t.shortQuestions.length === 0) {
    resolvedSection = t.mcqs.length > 0 ? 'A' : 'C';
  } else if (resolvedSection === 'C' && t.longQuestions.length === 0) {
    resolvedSection = t.mcqs.length > 0 ? 'A' : 'B';
  }

  const total = getCbtSectionTotal(t, resolvedSection);
  if (total > 0) {
    t.visited[resolvedSection][t.currentIndex[resolvedSection]] = true;
  }
  return resolvedSection;
}

export function isCbtQuestionAnsweredPure(
  t: ActiveTestSession,
  sec: 'A' | 'B' | 'C',
  idx: number,
  webOcrPreviews: Record<string, string> = {},
): boolean {
  if (sec === 'A') return t.mcqAnswers[idx] !== undefined;
  if (sec === 'B') {
    return (t.shortDrafts[idx] || '').trim().length > 0 || Boolean(webOcrPreviews[`short_${idx}`]);
  }
  return (t.longDrafts[idx] || '').trim().length > 0 || Boolean(webOcrPreviews[`long_${idx}`]);
}

export function getCbtSectionAttemptedCountPure(
  t: ActiveTestSession,
  sec: 'A' | 'B' | 'C',
  webOcrPreviews: Record<string, string> = {},
): number {
  const total = getCbtSectionTotal(t, sec);
  let count = 0;
  for (let i = 0; i < total; i++) {
    if (isCbtQuestionAnsweredPure(t, sec, i, webOcrPreviews)) count++;
  }
  return count;
}

export function getCbtTileStatusPure(
  t: ActiveTestSession,
  sec: 'A' | 'B' | 'C',
  idx: number,
  activeSection: 'A' | 'B' | 'C',
  webOcrPreviews: Record<string, string> = {},
): CbtTileStatus {
  ensureCbtSessionMetaPure(t, activeSection);
  const answered = isCbtQuestionAnsweredPure(t, sec, idx, webOcrPreviews);
  const marked = Boolean(t.markedForReview?.[sec]?.[idx]);
  const visited = Boolean(t.visited?.[sec]?.[idx]);
  if (answered && marked) return 'answered-marked';
  if (marked) return 'marked';
  if (answered) return 'answered';
  if (visited) return 'not-answered';
  return 'not-visited';
}

export function getCbtSectionCountsPure(
  t: ActiveTestSession,
  sec: 'A' | 'B' | 'C',
  activeSection: 'A' | 'B' | 'C',
  webOcrPreviews: Record<string, string> = {},
): {
  total: number;
  answered: number;
  notAnswered: number;
  marked: number;
  answeredMarked: number;
  notVisited: number;
} {
  const total = getCbtSectionTotal(t, sec);
  let answered = 0;
  let notAnswered = 0;
  let marked = 0;
  let answeredMarked = 0;
  let notVisited = 0;
  for (let i = 0; i < total; i++) {
    const st = getCbtTileStatusPure(t, sec, i, activeSection, webOcrPreviews);
    if (st === 'answered') answered++;
    else if (st === 'not-answered') notAnswered++;
    else if (st === 'marked') marked++;
    else if (st === 'answered-marked') answeredMarked++;
    else notVisited++;
  }
  return { total, answered, notAnswered, marked, answeredMarked, notVisited };
}

export function countAnswerWords(text: string): number {
  const clean = (text || '').trim();
  if (!clean) return 0;
  return clean.split(/\s+/).filter(Boolean).length;
}

export function formatDurationShort(sec: number): string {
  const s = Math.max(0, Math.round(sec || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (hrs > 0) return `${hrs}h ${String(mins).padStart(2, '0')}m`;
  if (mins > 0) return `${mins}m ${String(rem).padStart(2, '0')}s`;
  return `${rem}s`;
}

export function formatHalfMark(val: number): string {
  const rounded = Math.round((Number(val) || 0) * 2) / 2;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function isLiveHistoryEntry(h: TestHistoryEntry): boolean {
  return Boolean(
    h.isLiveTest ||
      h.modeTag === 'mega' ||
      (h.eventId && h.eventId.trim().length > 0) ||
      /\blive\b/i.test(h.title || '') ||
      /\blive\b/i.test(h.modeLabel || ''),
  );
}

export function getScoreTierMetaPure(
  pct: number,
  uiFn: (_en: string, _hi: string) => string,
): { cls: 'high' | 'mid' | 'low'; label: string } {
  if (pct >= 80) return { cls: 'high', label: uiFn('Excellent', 'उत्कृष्ट') };
  if (pct >= 60) return { cls: 'mid', label: uiFn('Good', 'अच्छा') };
  return { cls: 'low', label: uiFn('Needs Review', 'सुधार आवश्यक') };
}

export function formatHistoryTimestampPure(entry: TestHistoryEntry, studyMedium: string): string {
  if (entry.timestampIso) {
    try {
      const d = new Date(entry.timestampIso);
      if (!Number.isNaN(d.getTime())) {
        return (
          d.toLocaleDateString(studyMedium === 'en' ? 'en-IN' : 'hi-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          }) +
          ' · ' +
          d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        );
      }
    } catch {
      // fallback to date
    }
  }
  return entry.date || '';
}

export function computeEntryCapStats(entry: TestHistoryEntry) {
  const snap = entry.reviewSnapshot;
  const cC = entry.correctCount ?? entry.mcqEarned ?? 0;
  const wC = entry.wrongCount ?? Math.max(0, (entry.mcqMax || 0) - (entry.mcqEarned || 0));
  const mcqCap = Number(entry.choiceCapTotal || snap?.mcqChoiceCap || entry.mcqMax || cC + wC);
  const shortCapCnt = Math.round(Number(snap?.shortChoiceCap || (entry.shortMax || 0) / 2));
  const longCapCnt = Math.round(Number(snap?.longChoiceCap || (entry.longMax || 0) / 5));
  const capTotal = Math.max(1, mcqCap + shortCapCnt + longCapCnt);
  const poolTotal = Math.max(
    capTotal,
    Number(
      entry.totalQuestions ||
        (snap
          ? (snap.mcqs?.length || 0) + (snap.shortQuestions?.length || 0) + (snap.longQuestions?.length || 0)
          : capTotal),
    ),
  );
  const attemptedItems = snap
    ? Object.keys(snap.mcqAnswers || {}).length +
      Object.values(snap.shortDrafts || {}).filter((v) => String(v || '').trim().length > 0).length +
      Object.values(snap.longDrafts || {}).filter((v) => String(v || '').trim().length > 0).length
    : entry.questionsAttempted ?? cC + wC;
  const mcqAttempted = snap ? Object.keys(snap.mcqAnswers || {}).length : Math.min(mcqCap, Math.max(0, cC + wC));
  const capLeft = Math.max(0, capTotal - attemptedItems);
  const rawPoolLeft = entry.unattemptedCount ?? Math.max(0, poolTotal - attemptedItems);
  return { cC, wC, capTotal, poolTotal, mcqCap, mcqAttempted, attemptedItems, capLeft, rawPoolLeft };
}
