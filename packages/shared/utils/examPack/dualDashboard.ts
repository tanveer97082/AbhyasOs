import { esc } from '../mathSanitizer';
import { classifySyllabusScope } from '../../data/syllabusScope';
import { renderAnalysisDashboardHtml } from './analysisDashboard';
import { daysLeftForDate } from './attemptsAndDates';
import {
  EP_STYLE,
  toggleExtraSyllabusBlocks,
  type AttemptRecord,
  type ExamDateKey,
  type ExamPackBindCallbacks,
} from './shared';

// Dual Dashboard (Board + NEET/JEE appearing students)
// Merged syllabus is built at runtime from subjects_index.json (Class 11 CBSE
// rationalised + Class 12 notes already in the app). Every chapter row links
// straight into the existing Notes reader (with its NCERT diagrams/topic
// sections) and Quick Revision for that subject.

export interface DualSubjectProgress {
  subject: string;
  neet: boolean;
  jee: boolean;
  pct: number;
  done: number;
  total: number;
  defaultSubjectId: string;
}

export interface DualExamProgress {
  key: 'board' | 'neet' | 'jee';
  labelEn: string;
  labelHi: string;
  pct: number;
  done: number;
  total: number;
  color: string;
}

export interface DualTargetItem {
  labelEn: string;
  labelHi: string;
  done: boolean;
  detailEn: string;
  detailHi: string;
}

export interface DualDashboardProps {
  isEn: boolean;
  overallPct: number;
  overallDone: number;
  overallTotal: number;
  subjects: DualSubjectProgress[];
  examProgress?: DualExamProgress[];
  dualTargets?: DualTargetItem[];
  attempts?: AttemptRecord[];
  completedKeys?: string[];
  examDates?: Partial<Record<ExamDateKey, string>>;
}

const DUAL_GROUPS: Array<{ subject: string; neet: boolean; jee: boolean; ids: string[] }> = [
  { subject: 'Physics', neet: true, jee: true, ids: ['physicscb11', 'physics'] },
  { subject: 'Chemistry', neet: true, jee: true, ids: ['chemistrycb11', 'chemistry'] },
  { subject: 'Biology', neet: true, jee: false, ids: ['biologycb11', 'biology'] },
  { subject: 'Mathematics', neet: false, jee: true, ids: ['mathematicscb11', 'mathematics'] },
];

export function renderDualDashboardHtml(props: DualDashboardProps): string {
  const { isEn, overallPct, overallDone, overallTotal, subjects, examProgress, dualTargets, attempts, completedKeys, examDates } = props;
  const countdownHtml = (() => {
    const rows: Array<{ key: ExamDateKey; labelEn: string; labelHi: string; color: string }> = [
      { key: 'board', labelEn: 'Board Exam', labelHi: 'बोर्ड परीक्षा', color: '#2563eb' },
      { key: 'neet', labelEn: 'NEET (UG)', labelHi: 'NEET (UG)', color: '#16a34a' },
      { key: 'jee', labelEn: 'JEE (Main)', labelHi: 'JEE (Main)', color: '#7c3aed' },
    ];
    return `<div style="margin:10px 0">
      <h4 class="ep-h4">${esc(isEn ? '📅 Exam countdowns (set your dates)' : '📅 Exam countdowns (अपनी तारीखें सेट करें)')}</h4>
      ${rows
        .map((r) => {
          const val = examDates?.[r.key] || '';
          const days = daysLeftForDate(val);
          const chip =
            days === null
              ? `<span style="font-size:11px;color:#94a3b8">${esc(isEn ? 'date not set' : 'तारीख सेट नहीं')}</span>`
              : days < 0
                ? `<span style="font-size:11px;font-weight:900;color:#64748b">${esc(isEn ? 'date passed' : 'तारीख बीत गई')}</span>`
                : `<span style="font-size:11px;font-weight:900;background:${r.color};color:#fff;border-radius:12px;padding:2px 8px">${days} ${isEn ? 'days left' : 'दिन बचे'}</span>`;
          return `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:5px 0;border-bottom:1px solid #e2e8f0">
            <strong style="font-size:12.5px;min-width:110px">${esc(isEn ? r.labelEn : r.labelHi)}</strong>
            <input type="date" class="ep-select" data-dual-date-input="${r.key}" value="${esc(val)}" aria-label="${esc(isEn ? r.labelEn : r.labelHi)}">
            ${chip}
          </div>`;
        })
        .join('')}
    </div>`;
  })();
  const dualAnalysisHtml = attempts
    ? renderAnalysisDashboardHtml({ isEn, scope: 'all', attempts, completedKeys })
    : '';
  const dualTargetsHtml =
    dualTargets && dualTargets.length
      ? `<div style="border:1.5px dashed #0f766e;background:#f0fdfa;border-radius:14px;padding:10px;margin:10px 0">
          <div style="font-weight:900;font-size:13px;color:#065f46">🎯 ${isEn ? "Today's Dual Targets" : 'आज के Dual Targets'} · ${dualTargets.filter((t) => t.done).length}/${dualTargets.length}</div>
          ${dualTargets
            .map(
              (t) =>
                `<div style="display:flex;justify-content:space-between;gap:8px;font-size:12.5px;padding:4px 0;border-bottom:1px solid #ccfbf1"><span>${t.done ? '✅' : '○'} <strong>${esc(isEn ? t.labelEn : t.labelHi)}</strong></span><span style="color:#475569">${esc(isEn ? t.detailEn : t.detailHi)}</span></div>`,
            )
            .join('')}
        </div>`
      : '';
  const examRingsHtml =
    examProgress && examProgress.length
      ? `<div style="display:flex;gap:10px;flex-wrap:wrap;margin:12px 0">${examProgress
          .map((e) => {
            const pct = Math.max(0, Math.min(100, e.pct || 0));
            const r = 26;
            const circ = 2 * Math.PI * r;
            return `<div style="text-align:center;flex:1;min-width:100px">
              <svg width="64" height="64" viewBox="0 0 64 64" role="img" aria-label="${esc(isEn ? e.labelEn : e.labelHi)} ${pct}%">
                <circle cx="32" cy="32" r="${r}" fill="none" stroke="#e2e8f0" stroke-width="6"></circle>
                <circle cx="32" cy="32" r="${r}" fill="none" stroke="${esc(e.color)}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${circ - (circ * pct) / 100}" transform="rotate(-90 32 32)"></circle>
                <text x="32" y="37" text-anchor="middle" font-size="13" font-weight="900" fill="#0f172a">${pct}%</text>
              </svg>
              <div style="font-weight:900;font-size:12.5px;color:#0f172a">${esc(isEn ? e.labelEn : e.labelHi)}</div>
              <div style="font-size:11px;color:#64748b">${e.done}/${e.total} ${isEn ? 'chapters' : 'अध्याय'}</div>
            </div>`;
          })
          .join('')}</div>
        <p class="ep-note">${isEn ? 'Each ring counts only that exam’s current-syllabus chapters (deleted chapters are excluded from that exam’s total).' : 'हर ring सिर्फ़ उसी परीक्षा के current syllabus chapters गिनता है (deleted chapters उस परीक्षा के कुल से बाहर हैं)।'}</p>`
      : '';
  const bar = (pct: number): string =>
    `<div style="height:9px;background:#e2e8f0;border-radius:20px;overflow:hidden"><div style="height:100%;width:${Math.max(0, Math.min(100, pct))}%;background:linear-gradient(90deg,#0ea5e9,#22c55e)"></div></div>`;
  const subjectRows = subjects
    .map((s) => {
      const tags = [
        `<span style="font-size:10px;font-weight:900;background:#0f172a;color:#fff;border-radius:12px;padding:2px 7px">BOARD</span>`,
        s.neet ? `<span style="font-size:10px;font-weight:900;background:#16a34a;color:#fff;border-radius:12px;padding:2px 7px">NEET</span>` : '',
        s.jee ? `<span style="font-size:10px;font-weight:900;background:#7c3aed;color:#fff;border-radius:12px;padding:2px 7px">JEE</span>` : '',
      ].join(' ');
      return `<div style="padding:8px 0;border-bottom:1px solid #e2e8f0">
        <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap">
          <b style="font-size:13.5px">${esc(s.subject)}</b><span>${tags}</span>
          <span style="font-size:12px;color:#475569">${s.done}/${s.total} · ${s.pct}%</span>
        </div>
        <div style="margin:5px 0">${bar(s.pct)}</div>
        <button type="button" class="ep-openbtn" data-dual-open-revision="${esc(s.defaultSubjectId)}" style="background:#fff;color:#0f172a;padding:5px 10px">${isEn ? '🔁 Revise this subject' : '🔁 इस subject की revision करें'}</button>
      </div>`;
    })
    .join('');

  const planRows = [
    isEn ? 'Daily: 1 Board chapter (Notes + Diagrams) → same chapter PYQ practice' : 'रोज़: 1 बोर्ड chapter (Notes + Diagrams) → उसी chapter की PYQ practice',
    isEn ? 'Alternate days: NEET Biology / JEE Maths chapter test (weak chapter first)' : 'एक-एक दिन छोड़कर: NEET Biology / JEE Maths chapter test (कमज़ोर chapter पहले)',
    isEn ? 'Sunday: full timed mock (Board pattern or NEET/JEE pattern), then mistake revision' : 'रविवार: पूरा timed mock (Board pattern या NEET/JEE pattern), फिर गलतियों की revision',
    isEn ? 'Last 30 days: only NCERT line-by-line revision + previous-year papers, no new books' : 'आख़िरी 30 दिन: केवल NCERT line-by-line revision + पिछले वर्षों के papers, कोई नई किताब नहीं',
  ]
    .map((line) => `<li>${esc(line)}</li>`)
    .join('');

  return `${EP_STYLE}
<section class="ep-card" data-dual-card aria-label="${isEn ? 'Board + NEET/JEE merged dashboard' : 'Board + NEET/JEE संयुक्त dashboard'}">
  <span class="ep-badge" style="background:#0f766e;color:#fff">🔀 DUAL · BOARD + NEET/JEE</span>
  <h3 class="ep-title">${isEn ? 'Merged Dashboard — Board + NEET/JEE (Appearing Students)' : 'संयुक्त Dashboard — बोर्ड + NEET/JEE (Appearing Students)'}</h3>
  <p class="ep-pattern">${isEn
    ? 'One NCERT base for three exams: Class 11–12 notes you already have serve Board, NEET and JEE together. Track common progress below, then open any chapter from the merged syllabus.'
    : 'तीन परीक्षाओं के लिए एक ही NCERT आधार: आपके पास मौजूद कक्षा 11–12 notes बोर्ड, NEET और JEE तीनों के काम आते हैं। नीचे संयुक्त progress देखें, फिर merged syllabus से कोई भी chapter खोलें।'}</p>
  <div style="margin:10px 0">
    <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:800"><span>${isEn ? 'Common NCERT completion (11–12)' : 'सामान्य NCERT पूर्णता (11–12)'}</span><span>${overallDone}/${overallTotal} · ${Math.max(0, Math.min(100, overallPct))}%</span></div>
    ${bar(overallPct)}
  </div>
  ${examRingsHtml}
  ${dualTargetsHtml}
  ${countdownHtml}
  ${subjectRows}
  ${dualAnalysisHtml}
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
    <button type="button" class="ep-openbtn" data-ep-open-tab="notes">${isEn ? '📚 Open Notes' : '📚 Notes खोलें'}</button>
    <button type="button" class="ep-openbtn" data-ep-open-tab="revision" style="background:#fff;color:#0f172a">${isEn ? '🔁 Quick Revision' : '🔁 Quick Revision'}</button>
    <button type="button" class="ep-openbtn" data-ep-open-tab="tests" style="background:#fff;color:#0f172a">${isEn ? '⏱️ Tests / PYQ' : '⏱️ Tests / PYQ'}</button>
  </div>

  <h4 class="ep-h4">${isEn ? '🗓️ Dual revision plan (Board + Entrance together)' : '🗓️ संयुक्त revision plan (बोर्ड + प्रवेश परीक्षा साथ में)'}</h4>
  <ul class="ep-ul">${planRows}</ul>

  <div data-pyq-wrap data-dual-wrap data-lang="${isEn ? 'en' : 'hi'}">
    <h4 class="ep-h4">${isEn ? '🧭 Merged Syllabus — Board ✓ · NEET ✓/✗ · JEE ✓/✗ (chapter-wise, Notes linked)' : '🧭 संयुक्त Syllabus — बोर्ड ✓ · NEET ✓/✗ · JEE ✓/✗ (chapter-wise, Notes जुड़े)'}</h4>
    <p class="ep-pattern">${isEn
      ? 'Built from the app Class 11 (CBSE) + Class 12 NCERT notes. Extra-syllabus chapters (deleted for NEET/JEE) are hidden by default. Every row opens that chapter in Notes (topics, subtopics and official NCERT diagrams included there).'
      : 'ऐप के कक्षा 11 (CBSE) + कक्षा 12 NCERT notes से बना है। Extra-syllabus chapters (NEET/JEE से deleted) default छिपे हैं। हर row उसी chapter को Notes में खोलती है (वहाँ topics, subtopics और आधिकारिक NCERT diagrams शामिल हैं)।'}</p>
    <div data-dual-syllabus style="font-size:12.5px;color:#475569">${isEn ? 'Loading merged syllabus…' : 'संयुक्त syllabus लोड हो रहा है…'}</div>
    <div data-dual-extra-slot style="margin:8px 0"></div>
  </div>
</section>`;
}

let dualIndexCache: Promise<Array<{ i: string; e: string; c: Array<{ i: number; e: string; h: string }> }>> | null = null;

function loadSubjectsIndexForDual(): Promise<Array<{ i: string; e: string; c: Array<{ i: number; e: string; h: string }> }>> {
  if (!dualIndexCache) {
    dualIndexCache = (async () => {
      const res = await fetch('./notes_data/subjects_index.json');
      if (!res.ok) throw new Error(`subjects_index ${res.status}`);
      const idx = (await res.json()) as unknown;
      const subs = (Array.isArray(idx) ? idx : ((idx as { subjects?: unknown[] }).subjects || [])) as Array<{
        i?: string;
        id?: string;
        e?: string;
        c?: Array<{ i: number; e: string; h: string }>;
      }>;
      return subs.map((s) => ({ i: s.i || s.id || '', e: s.e || '', c: Array.isArray(s.c) ? s.c : [] }));
    })();
  }
  return dualIndexCache;
}

export function initDualSyllabus(doc: ParentNode, callbacks: ExamPackBindCallbacks): void {
  doc.querySelectorAll<HTMLElement>('[data-dual-wrap]').forEach((wrap) => {
    if (wrap.dataset.dualBound) return;
    wrap.dataset.dualBound = '1';
    const isEn = wrap.dataset.lang === 'en';
    const syllabusEl = wrap.querySelector<HTMLElement>('[data-dual-syllabus]');
    const extraSlotEl = wrap.querySelector<HTMLElement>('[data-dual-extra-slot]');
    if (!syllabusEl || !extraSlotEl) return;

    wrap.addEventListener('click', (ev) => {
      const target = ev.target as HTMLElement;
      const notesBtn = target.closest<HTMLElement>('[data-dual-open-notes]');
      if (notesBtn) {
        const sid = notesBtn.dataset.dualOpenNotes || '';
        const chId = Number(notesBtn.dataset.dualChapterId || 1);
        if (sid && callbacks.onOpenNotes) callbacks.onOpenNotes(sid, chId);
        else if (sid && callbacks.onOpenTab) callbacks.onOpenTab('notes');
        return;
      }
      const revBtn = target.closest<HTMLElement>('[data-dual-open-revision]');
      if (revBtn) {
        const sid = revBtn.dataset.dualOpenRevision || '';
        if (sid && callbacks.onOpenRevision) callbacks.onOpenRevision(sid);
        else if (callbacks.onOpenTab) callbacks.onOpenTab('revision');
        return;
      }
      const toggleBtn = target.closest<HTMLButtonElement>('[data-pyq-toggle]');
      if (toggleBtn) {
        toggleExtraSyllabusBlocks(wrap, toggleBtn, '[data-syllabus-extra]');
      }
    });

    void (async () => {
      try {
        const index = await loadSubjectsIndexForDual();
        const byId = new Map(index.map((s) => [s.i, s]));
        let extraCount = 0;
        const tick = (ok: boolean, na: boolean): string =>
          na ? '<span style="color:#94a3b8">—</span>' : ok ? '<span style="color:#16a34a;font-weight:900">✓</span>' : '<span style="color:#dc2626;font-weight:900">✗</span>';
        const sections = DUAL_GROUPS.map((group) => {
          const rows: string[] = [];
          const extraRows: string[] = [];
          for (const sid of group.ids) {
            const sub = byId.get(sid);
            if (!sub) continue;
            const classLabel = sid.includes('cb11') ? 'Class 11' : 'Class 12';
            for (const ch of sub.c) {
              const titleEn = ch.e || `Chapter ${ch.i}`;
              const neetExtra = group.neet && classifySyllabusScope('NEET', group.subject, titleEn) === 'extra';
              const jeeExtra = group.jee && classifySyllabusScope('JEE', group.subject, titleEn) === 'extra';
              const applicable = [group.neet ? !neetExtra : null, group.jee ? !jeeExtra : null].filter((v) => v !== null) as boolean[];
              const hideRow = applicable.length > 0 && applicable.every((v) => v === false);
              const row = `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:6px 8px;border:1px solid #e2e8f0;border-radius:10px;margin:4px 0;background:#fff">
                <span style="font-size:10px;font-weight:900;color:#64748b">${esc(classLabel)}</span>
                <span style="flex:1;min-width:160px;font-size:12.5px;font-weight:700;color:#0f172a">${esc(isEn ? titleEn : ch.h || titleEn)}</span>
                <span title="Board">B ${tick(true, false)}</span>
                <span title="NEET">N ${tick(!neetExtra, !group.neet)}</span>
                <span title="JEE">J ${tick(!jeeExtra, !group.jee)}</span>
                <button type="button" class="ep-openbtn" data-dual-open-notes="${esc(sid)}" data-dual-chapter-id="${ch.i}" style="padding:4px 9px;font-size:11.5px">📚 ${isEn ? 'Notes' : 'Notes'}</button>
                <button type="button" class="ep-openbtn" data-dual-open-revision="${esc(sid)}" style="background:#fff;color:#0f172a;padding:4px 9px;font-size:11.5px">🔁 ${isEn ? 'Revise' : 'Revision'}</button>
              </div>`;
              if (hideRow) {
                extraRows.push(row);
                extraCount += 1;
              } else {
                rows.push(row);
              }
            }
          }
          return { group, rows, extraRows };
        });
        let hiddenHtml = '';
        for (const sec of sections) {
          if (sec.extraRows.length) hiddenHtml += sec.extraRows.join('');
        }
        syllabusEl.innerHTML =
          sections
            .map(
              (sec) =>
                `<details open style="border:1px solid #e2e8f0;border-radius:12px;padding:8px 10px;margin:8px 0;background:#f8fafc"><summary style="font-weight:900;font-size:13.5px;cursor:pointer">${esc(sec.group.subject)} <span style="font-weight:700;color:#64748b">(${sec.group.neet ? 'Board + NEET' : 'Board'}${sec.group.jee ? (sec.group.neet ? ' + JEE' : ' + JEE') : ''})</span></summary>${sec.rows.join('') || `<p class="ep-pattern">${isEn ? 'No current chapters.' : 'कोई current chapter नहीं।'}</p>`}</details>`,
            )
            .join('') +
          (hiddenHtml ? `<div data-syllabus-extra style="display:none">${hiddenHtml}</div>` : '');
        if (extraCount > 0) {
          const showLabel = isEn
            ? `Show extra-syllabus chapters (${extraCount} hidden)`
            : `Extra-syllabus chapters दिखाएँ (${extraCount} छिपे हैं)`;
          const hideLabel = isEn
            ? `Hide extra-syllabus chapters (${extraCount})`
            : `Extra-syllabus chapters छिपाएँ (${extraCount})`;
          extraSlotEl.innerHTML = `<button type="button" class="ep-openbtn" data-pyq-toggle data-show-label="${esc(showLabel)}" data-hide-label="${esc(hideLabel)}" aria-expanded="false" style="background:#fff;color:#0f172a">${esc(showLabel)}</button>`;
        }
      } catch {
        syllabusEl.textContent = isEn ? 'Could not load merged syllabus.' : 'संयुक्त syllabus लोड नहीं हुआ।';
      }
    })();
  });
}
