// Print/PDF export pipeline extracted from src/main.ts (bundle split,
// docs/BUNDLE-SPLIT-PLAN.md). Function bodies are moved verbatim; every shell
// dependency arrives through PrintExportsDeps, and the pipeline loads on
// demand via getPrintExportsModule() in main.ts. It is pre-warmed when the
// Tests tab or the test-history hub opens, so a print click does not wait on
// this chunk.
import type { ActiveTestSession } from '@shared/types/appTypes';
import { resolveActiveExamYear } from '@shared/data/examCalendarData';
import { getStudentIdentity } from '@shared/data/communitySync';
import { resolveMcqOptions, resolveMcqQuestion } from '@shared/utils/bsebBlueprint';
import { esc, escMath } from '@shared/utils/mathSanitizer';
import { isUrduSubjectId } from '@shared/utils/subjectScopeShared';
import type { AppState, PrintExportsShellFns } from '../main';

export type PrintExportsState = Pick<AppState, 'analytics' | 'settings'>;

export interface PrintExportsDeps extends PrintExportsShellFns {
  state: PrintExportsState;
}

export function printTestSessionAsA4Paper(deps: PrintExportsDeps, session: ActiveTestSession): void {
  const { getEffectiveCbtLang, resolveSubjPoints, resolveSubjQuestion, triggerNativeOrBrowserPrint, useEnglishFor } = deps;
  const host = document.getElementById('printPaperHost');
  if (!host) return;
  const isUrdu = isUrduSubjectId(session.subjectId);
  const langMode = getEffectiveCbtLang(session.subjectId);
  const useEn = langMode === 'en';
  const showBoth = langMode === 'both';
  const enPrimary = useEnglishFor(session.subjectId);
  const labels = isUrdu ? ['الف', 'ب', 'ج', 'د'] : ['A', 'B', 'C', 'D'];
  const totalMarks = session.mcqChoiceCap + session.shortChoiceCap * 2 + session.longChoiceCap * 5;
  const durationLabel = session.durationMinutes === 195 ? '3 Hours 15 Minutes (195 Min)' : `${session.durationMinutes} Min`;

  const mcqHtml = session.mcqs
    .map((m, i) => {
      const qHi = m.question;
      const qEn = m.questionEn && m.questionEn !== qHi ? m.questionEn : '';
      const qMain = showBoth ? (enPrimary && qEn ? qEn : qHi) : resolveMcqQuestion(m, useEn);
      const qAlt = showBoth ? (enPrimary && qEn ? qHi : qEn) : '';
      const optsHi = m.options || [];
      const optsEn = m.optionsEn && m.optionsEn.length === 4 ? m.optionsEn : null;
      const optsMain = showBoth ? (enPrimary && optsEn ? optsEn : optsHi) : resolveMcqOptions(m, useEn);
      const optsAlt = showBoth ? (enPrimary && optsEn ? optsHi : optsEn) : null;
      return `
      <div style="padding:4px 0;border-bottom:0.5px dotted #CBD5E1;break-inside:avoid;">
        <div style="font-weight:700;">${isUrdu ? `سوال ${i + 1}. ` : `Q${i + 1}. `}${escMath(qMain)} ${
          m.year ? `<span style="font-size:0.84em;color:#475569;direction:ltr;unicode-bidi:embed;">[${esc(m.year)}]</span>` : ''
        }</div>
        ${qAlt && qAlt !== qMain ? `<div style="font-size:0.92em;color:#334155;margin-top:1px;">${escMath(qAlt)}</div>` : ''}
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2px 8px;margin-top:3px;font-weight:600;">
          ${optsMain
            .map(
              (o, oi) =>
                `<div><strong>(${labels[oi] || oi})</strong> ${escMath(o)}${optsAlt && optsAlt[oi] && optsAlt[oi] !== o ? ` <span style="color:#475569;font-weight:400;">/ ${escMath(optsAlt[oi])}</span>` : ''}</div>`,
            )
            .join('')}
        </div>
      </div>`;
    })
    .join('');

  const shortHtml = session.shortQuestions
    .map((s, i) => {
      const qHi = s.question;
      const qEn = s.questionEn && s.questionEn !== qHi ? s.questionEn : '';
      const qMain = showBoth ? (enPrimary && qEn ? qEn : qHi) : resolveSubjQuestion(s, useEn);
      const qAlt = showBoth ? (enPrimary && qEn ? qHi : qEn) : '';
      return `<div style="padding:5px 0;border-bottom:0.5px dotted #CBD5E1;break-inside:avoid;">
        <div style="font-weight:700;">${isUrdu ? `مختصر ${i + 1}. ` : `S${i + 1}. `}${escMath(qMain)} <span style="font-size:0.86em;color:#475569;">[2 Marks]</span></div>
        ${qAlt && qAlt !== qMain ? `<div style="font-size:0.92em;color:#334155;margin-top:1px;">${escMath(qAlt)}</div>` : ''}
      </div>`;
    })
    .join('');

  const longHtml = session.longQuestions
    .map((l, i) => {
      const qHi = l.question;
      const qEn = l.questionEn && l.questionEn !== qHi ? l.questionEn : '';
      const qMain = showBoth ? (enPrimary && qEn ? qEn : qHi) : resolveSubjQuestion(l, useEn);
      const qAlt = showBoth ? (enPrimary && qEn ? qHi : qEn) : '';
      return `<div style="padding:5px 0;border-bottom:0.5px dotted #CBD5E1;break-inside:avoid;">
        <div style="font-weight:700;">${isUrdu ? `طویل ${i + 1}. ` : `L${i + 1}. `}${esc(qMain)} <span style="font-size:0.86em;color:#475569;">[5 Marks]</span></div>
        ${qAlt && qAlt !== qMain ? `<div style="font-size:0.92em;color:#334155;margin-top:1px;">${esc(qAlt)}</div>` : ''}
      </div>`;
    })
    .join('');

  const ansKeyHtml = session.mcqs
    .map(
      (m, i) =>
        `<div style="border:0.5px solid #CBD5E1;padding:2px 4px;text-align:center;font-size:10px;"><strong>${i + 1}</strong>: ${labels[m.correctIndex] || labels[0]}</div>`,
    )
    .join('');

  const shortKeyHtml = session.shortQuestions
    .map((s, i) => {
      const pts = resolveSubjPoints(s, showBoth ? enPrimary : useEn);
      return `<div style="padding:3px 0;border-bottom:0.5px dotted #CBD5E1;break-inside:avoid;font-size:10.5px;"><strong>S${i + 1}.</strong> ${pts.map((p) => esc(p)).join(' • ')}</div>`;
    })
    .join('');

  const longKeyHtml = session.longQuestions
    .map((l, i) => {
      const pts = resolveSubjPoints(l, showBoth ? enPrimary : useEn);
      return `<div style="padding:3px 0;border-bottom:0.5px dotted #CBD5E1;break-inside:avoid;font-size:10.5px;"><strong>L${i + 1}.</strong> ${pts.map((p) => esc(p)).join(' • ')}</div>`;
    })
    .join('');

  host.innerHTML = `
    <div class="${isUrdu ? 'rtl-urdu' : ''}" ${isUrdu ? 'dir="rtl" lang="ur"' : ''} style="background:#FFFFFF;color:#000000;color-scheme:light only;font-size:${isUrdu ? '14px' : '11.2px'};line-height:${isUrdu ? '1.95' : '1.42'};">
      <div style="border:1.5px solid #000000;padding:8px 12px;text-align:center;margin-bottom:10px;background:#FFFFFF;color:#000000;">
        <div style="font-size:12.5px;font-weight:800;letter-spacing:0.4px;">BIHAR SCHOOL EXAMINATION BOARD (BSEB), PATNA — INTERMEDIATE CLASS 12</div>
        <div style="font-size:14.5px;font-weight:800;margin-top:3px;">${esc(session.title)}</div>
        <div style="display:flex;justify-content:space-between;font-size:10.8px;font-weight:700;border-top:1px solid #94A3B8;margin-top:6px;padding-top:5px;">
          <span>Subject: ${esc(session.subjectHindi)}</span>
          <span>Full Marks: ${totalMarks}</span>
          <span>Time: ${durationLabel}</span>
        </div>
        <div style="font-size:10px;color:#334155;margin-top:4px;border-top:0.5px dashed #CBD5E1;padding-top:4px;">
          ${
            isUrdu
              ? `ہدایات: حصہ الف میں ${session.mcqs.length} میں سے ${session.mcqChoiceCap} معروضی، حصہ ب میں ${session.shortQuestions.length} میں سے ${session.shortChoiceCap} مختصر اور حصہ ج میں ${session.longQuestions.length} میں سے ${session.longChoiceCap} طویل سوالات حل کریں۔`
              : `Instructions: Attempt any ${session.mcqChoiceCap} of ${session.mcqs.length} MCQs (1M each)${session.shortQuestions.length ? `, any ${session.shortChoiceCap} of ${session.shortQuestions.length} Short Qs (2M each)` : ''}${session.longQuestions.length ? `, and any ${session.longChoiceCap} of ${session.longQuestions.length} Long Qs (5M each)` : ''}.`
          }
        </div>
      </div>
      ${
        session.mcqs.length
          ? `<div style="font-weight:800;font-size:12px;background:#F1F5F9;border:1px solid #CBD5E1;padding:4px 8px;margin:8px 0 6px;">${
              isUrdu
                ? `حصہ الف — معروضی سوالات (کل ${session.mcqs.length} میں سے ${session.mcqChoiceCap} حل کریں)`
                : `Section A — Objective MCQs (Attempt any ${session.mcqChoiceCap} out of ${session.mcqs.length} · 1 Mark each)`
            }</div><div style="column-count:${isUrdu ? '1' : '2'};column-gap:6mm;">${mcqHtml}</div>`
          : ''
      }
      ${
        session.shortQuestions.length
          ? `<div style="font-weight:800;font-size:12px;background:#F1F5F9;border:1px solid #CBD5E1;padding:4px 8px;margin:10px 0 6px;break-after:avoid;">${
              isUrdu
                ? `حصہ ب — مختصر سوالات (۲ نمبر — ${session.shortChoiceCap} حل کریں)`
                : `Section B — Short Answer Questions (Attempt any ${session.shortChoiceCap} out of ${session.shortQuestions.length} · 2 Marks each)`
            }</div>${shortHtml}`
          : ''
      }
      ${
        session.longQuestions.length
          ? `<div style="font-weight:800;font-size:12px;background:#F1F5F9;border:1px solid #CBD5E1;padding:4px 8px;margin:10px 0 6px;break-after:avoid;">${
              isUrdu
                ? `حصہ ج — طویل سوالات (۵ نمبر — ${session.longChoiceCap} حل کریں)`
                : `Section C — Long Answer Questions (Attempt any ${session.longChoiceCap} out of ${session.longQuestions.length} · 5 Marks each)`
            }</div>${longHtml}`
          : ''
      }
      <div style="page-break-before:always;break-before:page;padding-top:4px;background:#FFFFFF;color:#000000;">
        <div style="border:1.5px solid #000000;padding:6px 10px;text-align:center;font-weight:800;font-size:12.5px;margin-bottom:8px;color:#000000;">
          ${isUrdu ? 'آفیشل جوابی کلید اور ماڈل نکات (Answer Key &amp; Marking Scheme)' : 'OFFICIAL ANSWER KEY &amp; MODEL MARKING SCHEME'} — ${esc(session.title)}
        </div>
        ${
          session.mcqs.length
            ? `<div style="font-weight:800;font-size:11.5px;margin-bottom:5px;">${isUrdu ? 'حصہ الف — OMR جوابی کلید:' : 'Section A — Objective OMR Answer Key:'}</div>
               <div style="display:grid;grid-template-columns:repeat(10,minmax(0,1fr));gap:3px;direction:ltr;margin-bottom:10px;">${ansKeyHtml}</div>`
            : ''
        }
        ${session.shortQuestions.length ? `<div style="font-weight:800;font-size:11.5px;margin:8px 0 4px;">${isUrdu ? 'حصہ ب — مختصر ماڈل نکات:' : 'Section B — 2-Mark Key Points:'}</div>${shortKeyHtml}` : ''}
        ${session.longQuestions.length ? `<div style="font-weight:800;font-size:11.5px;margin:8px 0 4px;">${isUrdu ? 'حصہ ج — طویل ماڈل نکات:' : 'Section C — 5-Mark Step-Wise Points:'}</div>${longKeyHtml}` : ''}
      </div>
    </div>
  `;

  document.body.classList.add('printing-test-paper');
  const cleanup = () => {
    document.body.classList.remove('printing-test-paper');
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  window.setTimeout(() => {
    triggerNativeOrBrowserPrint(`AbhyasOS_${session.subjectId}_Paper`);
    window.setTimeout(cleanup, 1200);
  }, 80);
}

export function exportHistoryScorecardPdf(deps: PrintExportsDeps, entryId: string): void {
  const { computeEntryCapStats, formatDurationShort, formatHalfMark, formatHistoryTimestamp, getDisplayStudentName, getNativeBridge, getScoreTierMeta, state, triggerCompletionPop, triggerNativeOrBrowserPrint, ui, useEnglishFor } = deps;
  const entry = (state.analytics.history || []).find((h) => h.id === entryId);
  if (!entry) return;
  const host = document.getElementById('printPaperHost');
  if (!host) return;
  const idInfo = getStudentIdentity(state.settings.studentName || 'Student');
  const studentName = getDisplayStudentName();
  const studentDistrict = idInfo.district || 'Patna';
  const tier = getScoreTierMeta(entry.percentage);
  const totalEarned = entry.totalEarned ?? Math.round((entry.mcqEarned + entry.subjEarned) * 2) / 2;
  const totalMax = entry.totalMax ?? Math.max(1, entry.mcqMax + entry.subjMax);
  const acc = entry.accuracyPct ?? entry.percentage;
  const durStr = entry.durationSec ? formatDurationShort(entry.durationSec) : '—';
  const secT = entry.sectionTimeSec || { A: 0, B: 0, C: 0 };
  const switches = entry.focusSwitches || 0;
  const capStats = computeEntryCapStats(entry);
  const pOk = Math.round((capStats.cC / capStats.capTotal) * 100);
  const pBad = Math.round((capStats.wC / capStats.capTotal) * 100);
  const pLeft = Math.max(0, 100 - pOk - pBad);
  const totalDurSec = Number(entry.durationSec || 0);
  const avgSecMcq =
    capStats.mcqAttempted > 0 && (secT.A || 0) > 0
      ? Math.round((secT.A || 0) / capStats.mcqAttempted)
      : capStats.attemptedItems > 0 && totalDurSec > 0
        ? Math.round(totalDurSec / capStats.attemptedItems)
        : 0;

  const shortEarnedVal = entry.shortEarned ?? entry.subjEarned ?? 0;
  const shortMaxVal = entry.shortMax ?? entry.subjMax ?? 0;
  const longEarnedVal = entry.longEarned ?? 0;
  const longMaxVal = entry.longMax ?? 0;
  const showSecB = shortMaxVal > 0 || shortEarnedVal > 0;
  const showSecC = longMaxVal > 0 || longEarnedVal > 0;

  const integrityText =
    switches === 0 && !entry.autoSubmittedByProctor
      ? entry.wasOffline
        ? '100% Verified Offline · 0 Switches'
        : 'Exam Integrity Verified · 0 Switches'
      : entry.autoSubmittedByProctor
        ? `Auto-Submitted by Proctor (${switches || 3}/3)`
        : `${switches} Focus Switch(es)`;

  const snap = entry.reviewSnapshot;
  const useEn = useEnglishFor(entry.subjectId);
  const isUr = isUrduSubjectId(entry.subjectId);
  const optLbls = isUr ? ['الف', 'ب', 'ج', 'د'] : ['A', 'B', 'C', 'D'];
  const chMap: Record<string, { chapterId: number; title: string; ok: number; tot: number }> = {};
  const mistakeItems: Array<{ qNum: number; stem: string; pickedTxt: string; correctTxt: string; correctOpt: string }> = [];
  if (snap && Array.isArray(snap.mcqs)) {
    snap.mcqs.forEach((m, idx) => {
      const picked = snap.mcqAnswers?.[idx];
      if (picked === undefined || picked === null) return;
      const cid = m.chapterId || 1;
      const key = String(cid);
      if (!chMap[key]) chMap[key] = { chapterId: cid, title: m.chapterTitle || `Chapter ${cid}`, ok: 0, tot: 0 };
      chMap[key].tot += 1;
      if (Number(picked) === Number(m.correctIndex)) {
        chMap[key].ok += 1;
      } else {
        const opts = resolveMcqOptions(m, useEn);
        mistakeItems.push({
          qNum: idx + 1,
          stem: resolveMcqQuestion(m, useEn),
          pickedTxt: opts[Number(picked)] || optLbls[Number(picked)] || '',
          correctTxt: opts[Number(m.correctIndex)] || optLbls[Number(m.correctIndex)] || '',
          correctOpt: optLbls[Number(m.correctIndex)] || 'A',
        });
      }
    });
  }
  const chRows = Object.values(chMap)
    .map((r) => ({ ...r, pct: Math.round((r.ok / Math.max(1, r.tot)) * 100) }))
    .sort((a, b) => a.pct - b.pct);

  const chapterCardHtml =
    chRows.length > 0
      ? `<div style="margin-top:12px;border:1px solid #CBD5E1;border-radius:10px;padding:10px 12px;">
           <div style="font-size:11px;font-weight:800;color:#0F172A;letter-spacing:0.4px;margin-bottom:6px;">CHAPTER-WISE ACCURACY BREAKDOWN</div>
           <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px 14px;">
             ${chRows
               .slice(0, 8)
               .map(
                 (r) => `<div style="font-size:10.5px;">
                   <div style="display:flex;justify-content:space-between;font-weight:700;margin-bottom:2px;">
                     <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:74%;">Ch ${r.chapterId}: ${esc(r.title)}</span>
                     <span style="color:${r.pct >= 75 ? '#15803D' : r.pct >= 50 ? '#B45309' : '#DC2626'};">${r.ok}/${r.tot} (${r.pct}%)</span>
                   </div>
                   <div style="height:5px;background:#E2E8F0;border-radius:99px;overflow:hidden;"><div style="height:100%;width:${r.pct}%;background:${r.pct >= 75 ? '#10B981' : r.pct >= 50 ? '#F59E0B' : '#EF4444'};"></div></div>
                 </div>`,
               )
               .join('')}
           </div>
         </div>`
      : entry.weakChapters && entry.weakChapters.length > 0
        ? `<div style="margin-top:12px;border:1px solid #CBD5E1;border-radius:10px;padding:10px 12px;">
             <div style="font-size:11px;font-weight:800;color:#0F172A;margin-bottom:6px;">CHAPTERS NEEDING REVISION</div>
             ${entry.weakChapters
               .slice(0, 6)
               .map(
                 (w) =>
                   `<div style="display:flex;justify-content:space-between;padding:3px 0;border-bottom:0.5px dotted #CBD5E1;font-size:10.8px;">
                      <span>Ch ${w.chapterId}: ${esc(w.chapterTitle)}</span>
                      <strong style="color:${w.pct < 50 ? '#DC2626' : '#B45309'};">${w.pct}%</strong>
                    </div>`,
               )
               .join('')}
           </div>`
        : `<div style="margin-top:12px;padding:9px 12px;border:1px solid #BBF7D0;border-radius:8px;background:#F0FDF4;color:#166534;font-size:11px;font-weight:700;">✓ All tested chapters achieved 75%+ mastery!</div>`;

  const page1Mistakes = mistakeItems.slice(0, 5);
  const page2Mistakes = mistakeItems.slice(5, 17);
  const mistakesHtmlPage1 =
    page1Mistakes.length > 0
      ? `<div style="margin-top:12px;border:1px solid #FECACA;border-radius:10px;background:#FEF2F2;padding:10px 12px;">
           <div style="font-size:11px;font-weight:800;color:#991B1B;letter-spacing:0.4px;margin-bottom:6px;">KEY MISTAKES &amp; CORRECTION NOTES (${mistakeItems.length} Total Errors)</div>
           ${page1Mistakes
             .map(
               (m) => `<div style="padding:5px 0;border-bottom:0.5px dashed #FECACA;font-size:10.3px;line-height:1.4;">
                 <div style="font-weight:700;color:#0F172A;">Q${m.qNum}. ${esc(m.stem.slice(0, 145))}${m.stem.length > 145 ? '…' : ''}</div>
                 <div style="margin-top:2px;"><span style="color:#B91C1C;">✗ Your Pick: ${esc(m.pickedTxt.slice(0, 55))}</span> &nbsp;|&nbsp; <strong style="color:#15803D;">✓ Correct (${esc(m.correctOpt)}): ${esc(m.correctTxt.slice(0, 65))}</strong></div>
               </div>`,
             )
             .join('')}
         </div>`
      : `<div style="margin-top:12px;padding:10px 12px;border:1px solid #BBF7D0;border-radius:10px;background:#F0FDF4;color:#166534;font-size:11px;font-weight:700;">🎯 Zero wrong answers in this test! Outstanding accuracy — challenge a full 3h 15m BSEB Mock Paper next.</div>`;

  const page2Html =
    page2Mistakes.length > 0
      ? `<div class="preview-page">
           <div>
             <div style="border-bottom:2px solid #0F172A;padding-bottom:8px;margin-bottom:12px;display:flex;justify-content:space-between;align-items:center;">
               <div><div style="font-size:10px;font-weight:800;color:#475569;">BSEB TOPPER STUDIO · SCORECARD CONTINUATION</div><div style="font-size:14px;font-weight:900;color:#0F172A;">${esc(entry.title)} — Remaining Mistake Review</div></div>
               <div style="font-size:10.5px;font-weight:700;color:#334155;">Page 2 · ${esc(studentName)}</div>
             </div>
             <div style="border:1px solid #CBD5E1;border-radius:10px;padding:10px 12px;">
               ${page2Mistakes
                 .map(
                   (m) => `<div style="padding:7px 0;border-bottom:0.5px solid #E2E8F0;font-size:10.8px;line-height:1.45;">
                     <div style="font-weight:700;color:#0F172A;">Q${m.qNum}. ${esc(m.stem.slice(0, 190))}</div>
                     <div style="margin-top:3px;"><span style="color:#B91C1C;">✗ Your Pick: ${esc(m.pickedTxt.slice(0, 75))}</span> &nbsp;|&nbsp; <strong style="color:#15803D;">✓ Correct (${esc(m.correctOpt)}): ${esc(m.correctTxt.slice(0, 85))}</strong></div>
                   </div>`,
                 )
                 .join('')}
             </div>
           </div>
           <div style="border-top:1px solid #CBD5E1;padding-top:8px;display:flex;justify-content:space-between;font-size:9.8px;color:#64748B;">
             <span>BSEB Class 12 Topper Studio · Mistake Correction Sheet</span>
             <span>${esc(formatHistoryTimestamp(entry))}</span>
           </div>
         </div>`
      : '';

  const scorecardHtml = `
    <div class="preview-page" style="background:#FFFFFF;color:#000000;color-scheme:light only;font-family:system-ui,-apple-system,sans-serif;padding:13mm 14mm;width:210mm;min-height:296.5mm;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;line-height:1.42;">
      <div>
        <div style="border:2px solid #000000;border-radius:10px;padding:12px 14px;margin-bottom:12px;background:#F8FAFC;color:#000000;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <div style="font-size:10px;font-weight:900;letter-spacing:0.6px;color:#0F4C5C;">BSEB CLASS 12 TOPPER STUDIO — OFFICIAL PERFORMANCE SCORECARD</div>
            <span style="font-size:9.5px;font-weight:800;padding:2px 8px;border-radius:99px;background:#0F4C5C;color:#FFFFFF;">${esc(entry.modeLabel || 'CBT Exam')}</span>
          </div>
          <div style="font-size:17px;font-weight:900;margin-top:5px;color:#0F172A;">${esc(entry.title)}</div>
          <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:4px 12px;margin-top:8px;padding-top:8px;border-top:1px solid #CBD5E1;font-size:11px;color:#334155;">
            <span><strong>Student:</strong> ${esc(studentName)} (${esc(studentDistrict)})</span>
            <span><strong>Subject:</strong> ${esc(entry.subjectHindi)}</span>
            <span><strong>Attempted On:</strong> ${esc(formatHistoryTimestamp(entry))}</span>
            <span><strong>Duration:</strong> ${esc(durStr)} · <strong>Avg Speed:</strong> ${avgSecMcq > 0 ? `${avgSecMcq}s / Q` : '—'}</span>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:12px;">
          <div style="border:1.5px solid #CBD5E1;border-radius:8px;padding:9px 8px;text-align:center;background:#FFFFFF;">
            <div style="font-size:9.5px;font-weight:800;color:#475569;text-transform:uppercase;">Final Score</div>
            <div style="font-size:18px;font-weight:900;margin-top:2px;">${formatHalfMark(totalEarned)}/${totalMax}</div>
            <div style="font-size:9.5px;font-weight:700;color:#64748B;">Marks Earned</div>
          </div>
          <div style="border:1.5px solid #CBD5E1;border-radius:8px;padding:9px 8px;text-align:center;background:#FFFFFF;">
            <div style="font-size:9.5px;font-weight:800;color:#475569;text-transform:uppercase;">Board Score %</div>
            <div style="font-size:18px;font-weight:900;margin-top:2px;color:${entry.percentage >= 75 ? '#15803D' : entry.percentage >= 50 ? '#B45309' : '#DC2626'};">${entry.percentage}%</div>
            <div style="font-size:9.5px;font-weight:800;color:#334155;">${esc(tier.label)}</div>
          </div>
          <div style="border:1.5px solid #CBD5E1;border-radius:8px;padding:9px 8px;text-align:center;background:#FFFFFF;">
            <div style="font-size:9.5px;font-weight:800;color:#475569;text-transform:uppercase;">Attempt Accuracy</div>
            <div style="font-size:18px;font-weight:900;margin-top:2px;color:#0F4C5C;">${acc}%</div>
            <div style="font-size:9.5px;font-weight:700;color:#64748B;">${capStats.cC}/${Math.max(1, capStats.attemptedItems)} attempted</div>
          </div>
          <div style="border:1.5px solid #CBD5E1;border-radius:8px;padding:9px 8px;text-align:center;background:#FFFFFF;">
            <div style="font-size:9.5px;font-weight:800;color:#475569;text-transform:uppercase;">Exam Integrity</div>
            <div style="font-size:10.5px;font-weight:900;margin-top:4px;color:${switches === 0 ? '#15803D' : '#B91C1C'};line-height:1.25;">${esc(integrityText)}</div>
          </div>
        </div>

        <div style="border:1px solid #CBD5E1;border-radius:10px;padding:10px 12px;margin-bottom:12px;">
          <div style="font-size:11px;font-weight:800;color:#0F172A;letter-spacing:0.4px;margin-bottom:6px;">SECTION-WISE SCORE SUMMARY</div>
          <table style="width:100%;border-collapse:collapse;font-size:11px;">
            <thead>
              <tr style="background:#F1F5F9;">
                <th style="border:1px solid #CBD5E1;padding:6px 8px;text-align:left;">Section</th>
                <th style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">Attempted</th>
                <th style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">Earned</th>
                <th style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">Max Marks</th>
                <th style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">Time</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style="border:1px solid #CBD5E1;padding:6px 8px;">Section A — Objective MCQs (1M)</td>
                <td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${capStats.mcqAttempted} / ${capStats.mcqCap}${capStats.poolTotal > capStats.mcqCap ? ` (Pool ${capStats.poolTotal})` : ''}</td>
                <td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${entry.mcqEarned}</td>
                <td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${entry.mcqMax}</td>
                <td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${formatDurationShort(secT.A)}</td>
              </tr>
              ${showSecB ? `<tr><td style="border:1px solid #CBD5E1;padding:6px 8px;">Section B — Short Answer (2M)</td><td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">—</td><td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${formatHalfMark(shortEarnedVal)}</td><td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${shortMaxVal}</td><td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${formatDurationShort(secT.B)}</td></tr>` : ''}
              ${showSecC ? `<tr><td style="border:1px solid #CBD5E1;padding:6px 8px;">Section C — Long Answer (5M)</td><td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">—</td><td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${formatHalfMark(longEarnedVal)}</td><td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${longMaxVal}</td><td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${formatDurationShort(secT.C)}</td></tr>` : ''}
              <tr style="font-weight:900;background:#F8FAFC;">
                <td style="border:1px solid #CBD5E1;padding:6px 8px;">Total</td>
                <td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${capStats.attemptedItems} / ${capStats.capTotal}</td>
                <td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${formatHalfMark(totalEarned)}</td>
                <td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${totalMax}</td>
                <td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${esc(durStr)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div style="border:1px solid #CBD5E1;border-radius:10px;padding:10px 12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:800;color:#0F172A;margin-bottom:6px;">
            <span>RESPONSE &amp; ACCURACY RATIO (TARGET CAP: ${capStats.capTotal} Qs)</span>
            <span style="color:#475569;font-weight:700;">Attempted: ${capStats.attemptedItems}/${capStats.capTotal}</span>
          </div>
          <div style="height:12px;border-radius:99px;overflow:hidden;display:flex;background:#E2E8F0;margin-bottom:7px;">
            <div style="width:${pOk}%;background:#10B981;"></div>
            <div style="width:${pBad}%;background:#EF4444;"></div>
            <div style="width:${pLeft}%;background:#94A3B8;"></div>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:14px;font-size:10.8px;font-weight:700;">
            <span style="color:#15803D;">● Correct: ${capStats.cC} (${pOk}%)</span>
            <span style="color:#DC2626;">● Wrong: ${capStats.wC} (${pBad}%)</span>
            <span style="color:#475569;">● Remaining of Cap: ${capStats.capLeft} (${pLeft}%)${capStats.poolTotal > capStats.capTotal ? ` · Optional Pool: ${capStats.poolTotal}` : ''}</span>
          </div>
        </div>

        ${chapterCardHtml}
        ${mistakesHtmlPage1}
      </div>

      <div style="border-top:1px solid #CBD5E1;padding-top:8px;margin-top:12px;display:flex;justify-content:space-between;align-items:center;font-size:9.8px;color:#64748B;">
        <span>AbhyasOS · Official Performance Scorecard</span>
        <span>Session ${resolveActiveExamYear()} · ${page2Html ? 'Page 1 of 2' : 'Page 1 of 1'} · Verified Offline</span>
      </div>
    </div>
    ${page2Html}
  `;

  host.innerHTML = scorecardHtml;
  const safeName = `AbhyasOS_Scorecard_${entry.subjectId}_${entry.date || 'report'}.pdf`;
  const bridge = getNativeBridge();
  if (bridge && typeof bridge.saveSilentPdf === 'function') {
    try {
      bridge.saveSilentPdf(`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="color-scheme" content="light only"><title>${esc(entry.title)}</title><style>:root{color-scheme:light only;}@page{size:A4 portrait;margin:0;}*{box-sizing:border-box;}html,body{font-family:system-ui,-apple-system,sans-serif;background:#FFFFFF !important;color:#000000 !important;margin:0;padding:0;line-height:1.42;-webkit-print-color-adjust:exact;print-color-adjust:exact;}.preview-page{width:210mm;min-height:296.5mm;padding:13mm 14mm;background:#FFFFFF !important;color:#000000 !important;display:flex;flex-direction:column;justify-content:space-between;page-break-after:always;}.preview-page:last-child{page-break-after:auto;}</style></head><body>${scorecardHtml}</body></html>`, safeName);
      triggerCompletionPop(ui('📥 Saving A4 Scorecard PDF…', '📥 A4 स्कोरकार्ड PDF सहेजा जा रहा है…'));
      return;
    } catch {
      // fallback to window.print
    }
  }
  document.body.classList.add('printing-test-paper');
  const cleanup = () => {
    document.body.classList.remove('printing-test-paper');
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  window.setTimeout(() => {
    triggerNativeOrBrowserPrint(`AbhyasOS_Scorecard_${entry.subjectId}`);
    window.setTimeout(cleanup, 1200);
  }, 80);
}
