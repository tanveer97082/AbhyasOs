// Test-history review & performance-analytics modals extracted from
// src/main.ts (main.ts module split 2.7, docs/MAIN-TS-MODULE-SPLIT-PLAN.md).
// Function bodies are moved verbatim; every shell dependency arrives through
// TestHistoryModalsDeps, and the chunk loads on demand via
// getTestHistoryModalsModule() in main.ts. The wrapper only triggers the
// import while the test-history hub is actually visible, so the default
// dashboard first paint never pays for it.
import type { ActiveTestSession, TestHistoryEntry } from '@shared/types/appTypes';
import { resolveMcqExplanation, resolveMcqOptions, resolveMcqQuestion } from '@shared/utils/bsebBlueprint';
import { renderExamKpiGridHtml, renderHistoryAttemptCardHtml, renderQuestionStatusBadgeHtml } from '@shared/utils/examUiShared';
import { esc, escMath } from '@shared/utils/mathSanitizer';
import { isUrduSubjectId } from '@shared/utils/subjectScopeShared';
import type { AppState, TestHistoryModalsShellFns } from '../main';

export type TestHistoryModalsState = Pick<
  AppState,
  | 'analytics'
  | 'historyReviewFilter'
  | 'reviewingHistoryId'
  | 'testHistoryHubOpen'
  | 'testHistorySort'
  | 'testHistorySubjectFilter'
  | 'testHistoryTab'
>;

export interface TestHistoryModalsDeps extends TestHistoryModalsShellFns {
  state: TestHistoryModalsState;
}

export function retryWrongQuestionsFromHistory(deps: TestHistoryModalsDeps, entryId: string): void {
  const { requestLaunchExamSession, state, triggerCompletionPop, ui } = deps;
  const entry = (state.analytics.history || []).find((h) => h.id === entryId);
  if (!entry || !entry.reviewSnapshot) {
    triggerCompletionPop(ui('Full question snapshot unavailable for this older attempt.', 'इस पुराने प्रयास का प्रश्न स्नैपशॉट उपलब्ध नहीं है।'));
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
    triggerCompletionPop(ui('🎉 Perfect score! Zero wrong or skipped questions to retry.', '🎉 शत-प्रतिशत सही! पुनः अभ्यास के लिए कोई गलत प्रश्न नहीं।'));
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

export async function practiceWeakChaptersFromAnalytics(deps: TestHistoryModalsDeps): Promise<void> {
  const { isSubjectEnabled, startCustomTest, state, triggerCompletionPop, ui } = deps;
  const weakMap = Object.values(state.analytics.chapterStats || {})
    .filter((st) => st.total > 0 && isSubjectEnabled(st.subjectId))
    .map((st) => ({ ...st, pct: Math.round((st.correct / Math.max(1, st.total)) * 100) }))
    .filter((st) => st.pct < 75)
    .sort((a, b) => a.pct - b.pct);

  if (weakMap.length === 0) {
    triggerCompletionPop(ui('No weak chapters found yet — take a test to diagnose weak chapters!', 'अभी कोई कमज़ोर अध्याय नहीं मिला — पहले एक टेस्ट दें।'));
    return;
  }
  const primarySubjectId = weakMap[0].subjectId;
  const chIds = Array.from(new Set(weakMap.filter((w) => w.subjectId === primarySubjectId).slice(0, 5).map((w) => w.chapterId)));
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

export function renderHistoryAttemptReviewHtml(deps: TestHistoryModalsDeps, entry: TestHistoryEntry): string {
  const { formatDurationShort, formatHalfMark, formatHistoryTimestamp, getScoreTierMeta, resolveSubjPoints, resolveSubjQuestion, state, ui, useEnglishFor } = deps;
  const snap = entry.reviewSnapshot;
  const isUrdu = isUrduSubjectId(entry.subjectId);
  const labels = isUrdu ? ['الف', 'ب', 'ج', 'د'] : ['A', 'B', 'C', 'D'];
  const useEn = useEnglishFor(entry.subjectId);
  const filter = state.historyReviewFilter || 'all';
  const tier = getScoreTierMeta(entry.percentage);
  const totalEarned = entry.totalEarned ?? Math.round((entry.mcqEarned + entry.subjEarned) * 2) / 2;
  const totalMax = entry.totalMax ?? Math.max(1, entry.mcqMax + entry.subjMax);

  const itemsHtml: string[] = [];
  if (snap) {
    (snap.mcqs || []).forEach((m, idx) => {
      const picked = snap.mcqAnswers?.[idx];
      const answered = picked !== undefined;
      const isCorrect = answered && picked === m.correctIndex;
      const isWrong = answered && picked !== m.correctIndex;
      if (filter === 'wrong' && !isWrong) return;
      if (filter === 'correct' && !isCorrect) return;
      if (filter === 'subjective') return;
      if (filter === 'unattempted' && answered) return;

      const qMain = resolveMcqQuestion(m, useEn);
      const opts = resolveMcqOptions(m, useEn);
      const expl = resolveMcqExplanation(m, useEn);
      const statusLbl = isCorrect ? ui('✓ Correct (+1)', '✓ सही (+1)') : isWrong ? ui('✗ Wrong (0)', '✗ गलत (0)') : ui('○ Skipped', '○ छोड़ा गया');

      itemsHtml.push(`
        <div class="q-card cbt-review-card ${isUrdu ? 'rtl-urdu' : ''}" ${isUrdu ? 'dir="rtl" lang="ur"' : ''}>
          <div class="cbt-review-badges" style="direction:ltr;">
            <span class="cbt-review-sec-tag">Sec A · Q${idx + 1}</span>
            ${renderQuestionStatusBadgeHtml(isCorrect ? 'correct' : isWrong ? 'wrong' : 'skipped', { label: statusLbl })}
          </div>
          <div style="font-weight:700;font-size:13.4px;margin:6px 0 8px;">${escMath(qMain)}</div>
          <div class="opt-grid">
            ${opts
              .map((opt, oi) => {
                let cls = 'opt-choice';
                if (oi === m.correctIndex) cls += ' correct';
                else if (picked === oi) cls += ' wrong';
                return `<button type="button" class="${cls}" disabled><strong>(${labels[oi] || oi})</strong><span>${escMath(opt)}</span></button>`;
              })
              .join('')}
          </div>
          <div class="explain-box">
            <strong>${ui('Correct Answer:', 'सही उत्तर:')} (${labels[m.correctIndex] || 'A'}) ${escMath(opts[m.correctIndex] || '')}</strong>
            ${expl ? ` — ${escMath(expl)}` : ''}
          </div>
        </div>
      `);
    });

    const addSubj = (kind: 'short' | 'long') => {
      const list = kind === 'short' ? snap.shortQuestions || [] : snap.longQuestions || [];
      const drafts = kind === 'short' ? snap.shortDrafts || {} : snap.longDrafts || {};
      const scores = kind === 'short' ? snap.shortScores || {} : snap.longScores || {};
      const maxMarks = kind === 'short' ? 2 : 5;
      list.forEach((q, idx) => {
        const draft = (drafts[idx] || '').trim();
        const attempted = draft.length > 0 || scores[idx] !== undefined;
        const sc = typeof scores[idx] === 'number' ? scores[idx] : 0;
        const pct = Math.round((sc / maxMarks) * 100);
        const isStrong = attempted && pct >= 60;
        const isWeak = attempted && pct < 60;
        if (filter === 'wrong' && !isWeak) return;
        if (filter === 'correct' && !isStrong) return;
        if (filter === 'unattempted' && attempted) return;

        const cbId = `${kind}_${idx}`;
        const aiDet = snap.autoGradeDetails?.[cbId];
        const pts = resolveSubjPoints(q, useEn);
        itemsHtml.push(`
          <div class="q-card cbt-review-card ${isUrdu ? 'rtl-urdu' : ''}" ${isUrdu ? 'dir="rtl" lang="ur"' : ''}>
            <div class="cbt-review-badges" style="direction:ltr;">
              <span class="cbt-review-sec-tag">${kind === 'short' ? 'Sec B (2M)' : 'Sec C (5M)'} · Q${idx + 1}</span>
              ${renderQuestionStatusBadgeHtml(!attempted ? 'skipped' : isStrong ? 'correct' : 'wrong', {
                label: !attempted ? ui('○ Skipped', '○ छोड़ा गया') : `${formatHalfMark(sc)} / ${maxMarks} (${pct}%)`,
              })}
            </div>
            <div style="font-weight:700;font-size:13.4px;margin:6px 0 8px;">${escMath(resolveSubjQuestion(q, useEn))}</div>
            ${
              draft
                ? `<div class="th-review-student-ans"><strong>${ui('Your Answer:', 'आपका उत्तर:')}</strong> ${esc(draft)}</div>`
                : `<div class="th-review-student-ans empty">${ui('No answer recorded for this question.', 'इस प्रश्न का कोई उत्तर दर्ज नहीं है।')}</div>`
            }
            ${
              aiDet
                ? `<div class="th-review-ai-remark">
                     <div><strong>${esc(aiDet.engine || 'Evaluator')}:</strong> ${esc(aiDet.feedback)}</div>
                     ${aiDet.missedPoints?.length ? `<div style="margin-top:4px;color:var(--danger);font-size:11.6px;"><strong>${ui('Missed Key Points:', 'छूटे मुख्य बिंदु:')}</strong> ${aiDet.missedPoints.map((p) => esc(p)).join(' · ')}</div>` : ''}
                   </div>`
                : ''
            }
            <div class="rubric-box">
              <div style="font-weight:800;font-size:12px;color:var(--brand-dark);">${ui(`NCERT ${maxMarks}M Marking Key:`, `NCERT ${maxMarks}M मॉडल उत्तर:`)}</div>
              <ul class="rubric-points" style="margin:4px 0 0;font-size:12.2px;">${pts.map((p) => `<li>${escMath(p)}</li>`).join('')}</ul>
            </div>
          </div>
        `);
      });
    };
    addSubj('short');
    addSubj('long');
  }

  return `
    <div class="th-review-wrap">
      <div class="th-review-bar">
        <button type="button" class="btn btn-sm" id="btnBackToHistoryList">‹ ${ui('All Attempts', 'सभी टेस्ट')}</button>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm" data-th-retry="${esc(entry.id)}">🔁 ${ui('Retry Wrong', 'गलत प्रश्न दोहराएँ')}</button>
          <button type="button" class="btn btn-primary btn-sm" data-th-pdf="${esc(entry.id)}">📥 ${ui('Scorecard PDF', 'स्कोरकार्ड PDF')}</button>
        </div>
      </div>

      <div class="th-review-summary">
        <div style="min-width:0;">
          <div style="font-size:14.2px;font-weight:800;color:var(--ink);">${esc(entry.title)}</div>
          <div style="font-size:11.8px;color:var(--muted);margin-top:2px;">
            ${esc(entry.subjectHindi)} · ${esc(formatHistoryTimestamp(entry))} · ${entry.durationSec ? formatDurationShort(entry.durationSec) : '—'}
          </div>
        </div>
        <div class="th-score-chip ${tier.cls}">
          <span class="th-score-val">${formatHalfMark(totalEarned)}/${totalMax} (${entry.percentage}%)</span>
          <span class="th-score-lbl">${tier.label}</span>
        </div>
      </div>

      ${
        snap
          ? `<div class="th-filter-row" role="tablist">
               ${(['all', 'wrong', 'correct', 'subjective', 'unattempted'] as const)
                 .map((f) => {
                   const lbl =
                     f === 'all'
                       ? ui('All', 'सभी')
                       : f === 'wrong'
                         ? ui('Wrong / Weak', 'गलत / कमज़ोर')
                         : f === 'correct'
                           ? ui('Correct', 'सही')
                           : f === 'subjective'
                             ? ui('2M / 5M', '2M / 5M')
                             : ui('Skipped', 'छोड़े गए');
                   return `<button type="button" class="th-seg-btn ${filter === f ? 'active' : ''}" data-th-rev-filter="${f}">${lbl}</button>`;
                 })
                 .join('')}
             </div>
             <div class="th-review-list">
               ${
                 itemsHtml.length > 0
                   ? itemsHtml.join('')
                   : `<div class="th-empty-box">${ui('No questions match this filter.', 'इस फ़िल्टर के लिए कोई प्रश्न नहीं मिला।')}</div>`
               }
             </div>`
          : `<div class="th-empty-box">
               ${ui(
                 'Summary scorecard is saved for this older attempt. Newly submitted tests include full question-by-question solutions and AI remarks.',
                 'इस पुराने टेस्ट का सारांश सुरक्षित है। नए सबमिट किए गए टेस्ट में प्रत्येक प्रश्न का उत्तर व AI टिप्पणी उपलब्ध रहती है।',
               )}
             </div>`
      }
    </div>
  `;
}

function renderScoreTrendSvg(deps: TestHistoryModalsDeps, historyDesc: TestHistoryEntry[]): string {
  const { ui } = deps;
  const recent = [...historyDesc].slice(0, 12).reverse();
  if (recent.length === 0) return '';
  const w = 520;
  const h = 156;
  const padL = 34;
  const padR = 16;
  const padT = 16;
  const padB = 26;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const stepX = recent.length > 1 ? plotW / (recent.length - 1) : 0;

  const pts = recent.map((item, i) => {
    const x = recent.length === 1 ? padL + plotW / 2 : padL + i * stepX;
    const pct = Math.max(0, Math.min(100, Math.round(item.percentage || 0)));
    const y = padT + plotH - (pct / 100) * plotH;
    return { x, y, pct, label: `T${i + 1}`, date: item.date?.slice(5) || '' };
  });

  const linePoints = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPoints =
    pts.length > 1
      ? `${pts[0].x.toFixed(1)},${(padT + plotH).toFixed(1)} ${linePoints} ${pts[pts.length - 1].x.toFixed(1)},${(padT + plotH).toFixed(1)}`
      : '';

  const gridLevels = [0, 50, 80, 100];
  return `
    <svg class="th-trend-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${ui('Recent test score trend chart', 'हालिया टेस्ट स्कोर ट्रेंड चार्ट')}">
      ${gridLevels
        .map((lv) => {
          const gy = padT + plotH - (lv / 100) * plotH;
          return `
            <line x1="${padL}" y1="${gy.toFixed(1)}" x2="${w - padR}" y2="${gy.toFixed(1)}" class="th-grid-line ${lv === 80 ? 'target' : ''}" />
            <text x="${padL - 6}" y="${(gy + 3.5).toFixed(1)}" text-anchor="end" class="th-axis-text">${lv}%</text>
          `;
        })
        .join('')}
      ${areaPoints ? `<polygon points="${areaPoints}" class="th-trend-area" />` : ''}
      ${pts.length > 1 ? `<polyline points="${linePoints}" fill="none" class="th-trend-line" />` : ''}
      ${pts
        .map(
          (p) => `
          <g>
            <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.2" class="th-trend-dot ${p.pct >= 80 ? 'high' : p.pct >= 60 ? 'mid' : 'low'}" />
            <text x="${p.x.toFixed(1)}" y="${Math.max(11, p.y - 8).toFixed(1)}" text-anchor="middle" class="th-dot-val">${p.pct}%</text>
            <text x="${p.x.toFixed(1)}" y="${h - 7}" text-anchor="middle" class="th-axis-text">${esc(p.date || p.label)}</text>
          </g>
        `,
        )
        .join('')}
    </svg>
  `;
}

export function renderTestHistoryAnalyticsModalHtml(deps: TestHistoryModalsDeps): string {
  const { computeEntryCapStats, formatDurationShort, formatHalfMark, formatHistoryTimestamp, getScoreTierMeta, getVisibleSubjects, isLiveHistoryEntry, isSubjectEnabled, state, ui } = deps;
  if (!state.testHistoryHubOpen) return '';
  const allHistory = state.analytics.history || [];

  // If reviewing a specific attempt, render the dedicated Q-by-Q Review screen inside the modal
  const reviewingEntry = state.reviewingHistoryId
    ? allHistory.find((h) => h.id === state.reviewingHistoryId) || null
    : null;

  const liveCountChip = allHistory.filter((h) => isLiveHistoryEntry(h)).length;
  const subjectChips: Array<{ id: string; label: string }> = [
    { id: 'all', label: ui('All', 'सभी') },
    { id: 'live', label: `🔴 ${ui('Live Tests', 'लाइव टेस्ट')}${liveCountChip > 0 ? ` (${liveCountChip})` : ''}` },
    ...getVisibleSubjects().map((s) => ({
      id: s.id,
      label: s.id === 'mathematics' ? 'Maths' : s.nameEnglish,
    })),
  ];

  // Filter & Sort History list
  const filteredHistory = allHistory
    .filter((h) => {
      if (state.testHistorySubjectFilter === 'all') return true;
      if (state.testHistorySubjectFilter === 'live') return isLiveHistoryEntry(h);
      return h.subjectId === state.testHistorySubjectFilter;
    })
    .slice()
    .sort((a, b) => {
      if (state.testHistorySort === 'highest') return (b.percentage || 0) - (a.percentage || 0);
      if (state.testHistorySort === 'review') return (a.percentage || 0) - (b.percentage || 0);
      const ta = a.timestampIso ? Date.parse(a.timestampIso) : Date.parse(a.date || '') || 0;
      const tb = b.timestampIso ? Date.parse(b.timestampIso) : Date.parse(b.date || '') || 0;
      return tb - ta;
    });

  // Compute Overall Analytics KPIs & Breakdowns
  const totalTests = allHistory.length;
  const overallAcc = totalTests
    ? Math.round(allHistory.reduce((sum, h) => sum + (h.accuracyPct ?? h.percentage ?? 0), 0) / totalTests)
    : 0;
  const bestScore = totalTests ? Math.max(...allHistory.map((h) => h.percentage || 0)) : 0;
  let totalSecSpent = 0;
  let totalQCountForTime = 0;
  let totalCorrect = 0;
  let totalWrong = 0;
  let totalSkipped = 0;
  let mcqTimeTotal = 0;
  let mcqQTotal = 0;
  let subjTimeTotal = 0;
  let subjQTotal = 0;

  allHistory.forEach((h) => {
    const cs = computeEntryCapStats(h);
    totalSecSpent += h.durationSec || 0;
    totalQCountForTime += Math.max(0, cs.attemptedItems || cs.capTotal || 0);
    totalCorrect += cs.cC;
    totalWrong += cs.wC;
    totalSkipped += cs.capLeft;
    if (h.sectionTimeSec) {
      mcqTimeTotal += h.sectionTimeSec.A || 0;
      mcqQTotal += cs.mcqAttempted;
      subjTimeTotal += (h.sectionTimeSec.B || 0) + (h.sectionTimeSec.C || 0);
      const subjAttemptedCount = h.reviewSnapshot
        ? Object.values(h.reviewSnapshot.shortDrafts || {}).filter((v) => String(v || '').trim().length > 0).length +
          Object.values(h.reviewSnapshot.longDrafts || {}).filter((v) => String(v || '').trim().length > 0).length
        : Math.round((h.shortMax || 0) / 2) + Math.round((h.longMax || 0) / 5);
      subjQTotal += Math.max(0, subjAttemptedCount);
    }
  });

  const avgSecPerQ = totalQCountForTime > 0 && totalSecSpent > 0 ? Math.round(totalSecSpent / totalQCountForTime) : 0;
  const avgSecPerMcq = mcqQTotal > 0 && mcqTimeTotal > 0 ? Math.round(mcqTimeTotal / mcqQTotal) : 0;
  const avgSecPerSubj = subjQTotal > 0 && subjTimeTotal > 0 ? Math.round(subjTimeTotal / subjQTotal) : 0;
  const diagDenom = Math.max(1, totalCorrect + totalWrong + totalSkipped);
  const pctCorrect = Math.round((totalCorrect / diagDenom) * 100);
  const pctWrong = Math.round((totalWrong / diagDenom) * 100);
  const pctSkipped = Math.max(0, 100 - pctCorrect - pctWrong);

  // Subject Mastery Bars
  const subjectMasteryRows = getVisibleSubjects()
    .map((sub) => {
      const subItems = allHistory.filter((h) => h.subjectId === sub.id);
      const stat = state.analytics.subjectStats[sub.id];
      const attempts = subItems.length || stat?.attempts || 0;
      const avg = subItems.length
        ? Math.round(subItems.reduce((acc, h) => acc + (h.percentage || 0), 0) / subItems.length)
        : Math.round(stat?.avgPct || 0);
      return { sub, attempts, avg };
    })
    .filter((row) => row.attempts > 0)
    .sort((a, b) => b.avg - a.avg);

  // Top Weak Chapters Radar
  const weakChapterRows = Object.values(state.analytics.chapterStats || {})
    .filter((st) => st.total > 0 && isSubjectEnabled(st.subjectId))
    .map((st) => ({
      ...st,
      pct: Math.round((st.correct / Math.max(1, st.total)) * 100),
    }))
    .sort((a, b) => a.pct - b.pct)
    .slice(0, 6);

  return `
    <div class="th-fullscreen-page no-print" id="testHistoryHubPage" role="region" aria-label="${ui('Test History & Performance Analytics', 'टेस्ट इतिहास व प्रदर्शन विश्लेषण')}">
      <header class="th-fs-header">
        <div class="th-fs-header-inner">
          <div class="th-fs-top-row">
            <button type="button" class="th-fs-back-btn" id="btnCloseTestHistoryHub" aria-label="${ui('Back', 'वापस')}">
              <span aria-hidden="true">‹</span>
              <span>${ui('Back', 'वापस')}</span>
            </button>
            <div class="th-fs-title-wrap">
              <h1 class="th-fs-title">📊 ${ui('Test History & Analytics', 'टेस्ट इतिहास व विश्लेषण')}</h1>
              <div class="th-fs-sub">${totalTests} ${ui('Completed Tests · Offline Saved', 'पूर्ण टेस्ट · ऑफ़लाइन सहेजे गए')}</div>
            </div>
            <button type="button" class="btn btn-sm th-fs-backup-btn" id="btnThExportBackup" title="${ui('Export Backup JSON', 'बैकअप एक्सपोर्ट करें')}">
              💾 <span>${ui('Backup', 'बैकअप')}</span>
            </button>
          </div>
          ${
            !reviewingEntry
              ? `<div class="th-tab-bar" role="tablist">
                   <button type="button" role="tab" aria-selected="${state.testHistoryTab === 'history'}" class="th-tab-btn ${state.testHistoryTab === 'history' ? 'active' : ''}" data-th-tab="history">
                     📋 ${ui('Attempt History', 'टेस्ट इतिहास')} (${totalTests})
                   </button>
                   <button type="button" role="tab" aria-selected="${state.testHistoryTab === 'analytics'}" class="th-tab-btn ${state.testHistoryTab === 'analytics' ? 'active' : ''}" data-th-tab="analytics">
                     📈 ${ui('Performance Analytics', 'प्रदर्शन विश्लेषण')}
                   </button>
                 </div>`
              : ''
          }
        </div>
      </header>

      <div class="th-fs-scroll">
        <div class="th-fs-container">
          ${
            reviewingEntry
              ? renderHistoryAttemptReviewHtml(deps, reviewingEntry)
              : state.testHistoryTab === 'history'
                ? `
                  <div class="th-controls-stack">
                    <div class="th-filter-row" role="group" aria-label="${ui('Filter by Subject', 'विषय फ़िल्टर')}">
                      ${subjectChips
                        .map(
                          (c) =>
                            `<button type="button" class="th-seg-btn ${state.testHistorySubjectFilter === c.id ? 'active' : ''}" data-th-sub="${esc(c.id)}">${esc(c.label)}</button>`,
                        )
                        .join('')}
                    </div>
                    <div class="th-sort-row" role="group" aria-label="${ui('Sort attempts', 'क्रमबद्ध करें')}">
                      <span class="th-sort-lbl">${ui('Sort:', 'क्रम:')}</span>
                      <button type="button" class="th-seg-btn ${state.testHistorySort === 'latest' ? 'active' : ''}" data-th-sort="latest">${ui('Latest', 'नवीनतम')}</button>
                      <button type="button" class="th-seg-btn ${state.testHistorySort === 'highest' ? 'active' : ''}" data-th-sort="highest">${ui('Highest Score', 'सर्वोच्च स्कोर')}</button>
                      <button type="button" class="th-seg-btn ${state.testHistorySort === 'review' ? 'active' : ''}" data-th-sort="review">${ui('Needs Review', 'सुधार आवश्यक')}</button>
                    </div>
                  </div>

                  ${
                    filteredHistory.length === 0
                      ? `<div class="th-empty-box">
                           <div style="font-size:30px;margin-bottom:6px;">📝</div>
                           <div style="font-weight:800;color:var(--ink);font-size:15px;">${
                             totalTests === 0
                               ? ui('No completed tests yet', 'अभी कोई टेस्ट पूरा नहीं हुआ है')
                               : ui('No tests found for this subject filter', 'इस विषय फ़िल्टर के लिए कोई टेस्ट नहीं मिला')
                           }</div>
                           <div style="font-size:12.6px;color:var(--muted);margin-top:4px;max-width:420px;margin-left:auto;margin-right:auto;line-height:1.5;">${ui('Complete any CBT exam or chapter test to unlock full Q-by-Q review, wrong-question retries & PDF scorecards.', 'संपूर्ण उत्तर समीक्षा, गलत प्रश्न अभ्यास व PDF स्कोरकार्ड के लिए कोई भी टेस्ट पूरा करें।')}</div>
                           <button type="button" class="btn btn-primary btn-sm" id="btnThStartFirstTest" style="margin-top:14px;min-height:42px;padding:0 18px;">▶ ${ui('Go to Tests & Sets', 'टेस्ट व सेट्स खोलें')}</button>
                         </div>`
                      : `<div class="th-attempt-list">
                           ${filteredHistory
                             .map((item) => {
                               const tier = getScoreTierMeta(item.percentage);
                               const earned = item.totalEarned ?? Math.round((item.mcqEarned + item.subjEarned) * 2) / 2;
                               const maxM = item.totalMax ?? Math.max(1, item.mcqMax + item.subjMax);
                               const dur = item.durationSec ? formatDurationShort(item.durationSec) : '—';
                               const capStats = computeEntryCapStats(item);
                               const poolNote = capStats.poolTotal > capStats.capTotal ? ` (${capStats.attemptedItems}/${capStats.capTotal})` : '';
                               const switches = item.focusSwitches || 0;
                               const integrityTxt =
                                 switches === 0 && !item.autoSubmittedByProctor
                                   ? item.wasOffline
                                     ? ui('🔒 Verified Offline · 0 Switches', '🔒 ऑफ़लाइन सत्यापित · 0 स्विच')
                                     : ui('🔒 Verified · 0 Focus Switches', '🔒 सत्यापित · 0 फ़ोकस स्विच')
                                   : item.autoSubmittedByProctor
                                     ? ui(`🚨 Auto-Submitted (${switches}/3)`, `🚨 स्वतः सबमिट (${switches}/3)`)
                                     : ui(`⚠️ ${switches} Focus Switch${switches > 1 ? 'es' : ''}`, `⚠️ ${switches} फ़ोकस स्विच`);
                               const integrityCls: 'verified' | 'warn' | 'danger' = switches === 0 && !item.autoSubmittedByProctor ? 'verified' : item.autoSubmittedByProctor ? 'danger' : 'warn';

                               return renderHistoryAttemptCardHtml({
                                 id: item.id,
                                 title: item.title,
                                 subjectHindi: item.subjectHindi,
                                 modeLabel: item.modeLabel || '',
                                 timestampText: formatHistoryTimestamp(item),
                                 durationText: dur,
                                 percentage: item.percentage,
                                 scoreText: `${formatHalfMark(earned)}/${maxM}`,
                                 tierClass: tier.cls,
                                 tierLabel: tier.label,
                                 correctCount: capStats.cC,
                                 wrongCount: capStats.wC,
                                 leftCount: capStats.capLeft,
                                 poolNote,
                                 integrityText: integrityTxt,
                                 integrityClass: integrityCls,
                                 correctLabel: ui('Correct', 'सही'),
                                 wrongLabel: ui('Wrong', 'गलत'),
                                 leftLabel: ui('Left', 'शेष'),
                                 reviewLabel: ui('Review Solutions', 'उत्तर समीक्षा'),
                                 retryLabel: ui('Retry Mistakes', 'गलत दोहराएँ'),
                                 exportPdfLabel: ui('Export PDF', 'PDF एक्सपोर्ट'),
                                 attrPrefix: 'th',
                               });
                             })
                             .join('')}
                         </div>`
                  }
                `
                : `
                  ${renderExamKpiGridHtml(
                    [
                      { label: ui('Tests Taken', 'कुल टेस्ट'), value: String(totalTests) },
                      { label: ui('Overall Accuracy', 'कुल सटीकता'), value: `${overallAcc}%` },
                      { label: ui('Avg Time / Q', 'औसत समय/प्रश्न'), value: avgSecPerQ > 0 ? `${avgSecPerQ}s` : '—' },
                      { label: ui('Best Score', 'सर्वोच्च स्कोर'), value: `${bestScore}%` },
                    ],
                    'history',
                  )}

                  <section class="th-section-card">
                    <div class="th-sec-head">
                      <strong>📈 ${ui('Score Trend (Recent Tests)', 'स्कोर ट्रेंड (हालिया टेस्ट)')}</strong>
                      <span class="th-sec-sub">${ui('Target: 80%+', 'लक्ष्य: 80%+')}</span>
                    </div>
                    ${
                      totalTests > 0
                        ? renderScoreTrendSvg(deps, allHistory)
                        : `<div class="th-empty-inline">${ui('Take your first test to visualize your score progression.', 'अपना स्कोर ट्रेंड देखने के लिए पहला टेस्ट दें।')}</div>`
                    }
                  </section>

                  <div class="th-analytics-cols">
                    <section class="th-section-card">
                      <div class="th-sec-head">
                        <strong>📚 ${ui('Subject Accuracy', 'विषय-वार सटीकता')}</strong>
                        <span class="th-sec-sub">${subjectMasteryRows.length} ${ui('Subjects Tested', 'विषय परीक्षित')}</span>
                      </div>
                      ${
                        subjectMasteryRows.length > 0
                          ? `<div class="th-mastery-list">
                               ${subjectMasteryRows
                                 .map((row) => {
                                   const tMeta = getScoreTierMeta(row.avg);
                                   return `
                                     <div class="th-mastery-row">
                                       <div class="th-mastery-head">
                                         <span class="th-mastery-name">${esc(row.sub.nameHindi)} (${esc(row.sub.nameEnglish)})</span>
                                         <span class="th-mastery-val ${tMeta.cls}">${row.avg}% · ${row.attempts} ${ui('tests', 'टेस्ट')}</span>
                                       </div>
                                       <div class="bar-track"><div class="bar-fill ${tMeta.cls}" style="width:${row.avg}%;"></div></div>
                                     </div>
                                   `;
                                 })
                                 .join('')}
                             </div>`
                          : `<div class="th-empty-inline">${ui('Subject accuracy bars appear once you complete a test.', 'टेस्ट पूरा करने पर विषय-वार प्रगति यहाँ दिखेगी।')}</div>`
                      }
                    </section>

                    <section class="th-section-card">
                      <div class="th-sec-head">
                        <strong>⚡ ${ui('Time & Error Breakdown', 'समय व त्रुटि विश्लेषण')}</strong>
                      </div>
                      <div class="th-ratio-bar" role="img" aria-label="Correct ${pctCorrect}%, Wrong ${pctWrong}%, Skipped ${pctSkipped}%">
                        <div class="th-ratio-seg ok" style="width:${pctCorrect}%;"></div>
                        <div class="th-ratio-seg bad" style="width:${pctWrong}%;"></div>
                        <div class="th-ratio-seg skip" style="width:${pctSkipped}%;"></div>
                      </div>
                      <div class="th-ratio-legend">
                        <span class="th-stat-ok">● ${ui('Correct', 'सही')}: ${totalCorrect} (${pctCorrect}%)</span>
                        <span class="th-stat-bad">● ${ui('Incorrect', 'गलत')}: ${totalWrong} (${pctWrong}%)</span>
                        <span class="th-stat-skip">● ${ui('Skipped', 'अनुत्तरित')}: ${totalSkipped} (${pctSkipped}%)</span>
                      </div>
                      <div class="th-speed-row">
                        <div class="th-speed-box">
                          <span class="th-speed-lbl">${ui('Avg Time / MCQ', 'औसत समय / MCQ')}</span>
                          <strong class="th-speed-val">${avgSecPerMcq > 0 ? `${avgSecPerMcq}s` : '—'}</strong>
                        </div>
                        <div class="th-speed-box">
                          <span class="th-speed-lbl">${ui('Avg Time / Subj', 'औसत समय / सब्जेक्टिव')}</span>
                          <strong class="th-speed-val">${avgSecPerSubj > 0 ? formatDurationShort(avgSecPerSubj) : '—'}</strong>
                        </div>
                      </div>
                    </section>
                  </div>

                  <section class="th-section-card">
                    <div class="th-sec-head">
                      <strong>🎯 ${ui('Weak Chapters Radar', 'कमज़ोर अध्याय रडार')}</strong>
                      ${
                        weakChapterRows.length > 0
                          ? `<button type="button" class="btn btn-primary btn-sm" id="btnThPracticeWeakChapters" style="min-height:40px;">⚡ ${ui('Practice Weak Chapters', 'कमज़ोर अध्याय अभ्यास करें')}</button>`
                          : ''
                      }
                    </div>
                    ${
                      weakChapterRows.length > 0
                        ? `<div class="th-weak-list">
                             ${weakChapterRows
                               .map((w) => {
                                 const tierCls = w.pct < 50 ? 'low' : w.pct < 75 ? 'mid' : 'high';
                                 return `
                                   <div class="th-weak-row">
                                     <div class="th-mastery-head">
                                       <span class="th-mastery-name">${esc(w.subjectHindi)} · Ch ${w.chapterId}: ${esc(w.chapterTitle)}</span>
                                       <span class="th-mastery-val ${tierCls}">${w.pct}% (${w.correct}/${w.total})</span>
                                     </div>
                                     <div class="bar-track"><div class="bar-fill ${tierCls}" style="width:${w.pct}%;"></div></div>
                                   </div>
                                 `;
                               })
                               .join('')}
                           </div>`
                        : `<div class="th-empty-inline">${ui('Complete tests to surface your lowest-scoring chapters for 1-tap targeted practice.', 'कमज़ोर अध्यायों की पहचान व 1-टैप अभ्यास के लिए टेस्ट दें।')}</div>`
                    }
                  </section>
                `
          }
        </div>
      </div>
    </div>
  `;
}
