import { esc } from './mathSanitizer';
import { buildAdvancedMcqHtml } from './bsebBlueprint';
import { EXAM_TRACK_PACKS, getExamTrackPackById, type ExamTrackPack, type ExamPackQuestion, type ExamPackPyqDataBundle } from '../data/examTrackPacks';
export { getExamTrackPackById };
import { getCompetitivePyqSet, countBySyllabusStatus, type CompetitivePyq } from '../data/competitivePyqSets';
import { getSyllabusScope, classifySyllabusScope, type CompetitiveExamId } from '../data/syllabusScope';

// Shared Exam-Pack card used by both runtimes (web main.ts + Android portalRuntime.js).
// Self-contained styles (ep- prefix) so it renders identically in both builds.

const STYLE = `<style>
.ep-card{background:#fff;border:2px solid #f59e0b;border-radius:16px;padding:14px;margin:14px 0;color:#0f172a;box-shadow:0 6px 20px rgba(15,23,42,.12)}
.ep-card.ep-foundation{border-color:#2563eb}
.ep-head{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}
.ep-title{font-size:17px;font-weight:900;margin:0}
.ep-badge{display:inline-block;font-size:11px;font-weight:900;border-radius:20px;padding:3px 10px;background:#f59e0b;color:#221a02}
.ep-foundation .ep-badge{background:#2563eb;color:#fff}
.ep-pattern{font-size:12.5px;color:#475569;margin:8px 0 4px;line-height:1.5}
.ep-note{font-size:11.5px;color:#94a3b8;margin:0 0 10px}
.ep-select{font-size:13px;padding:7px 9px;border-radius:10px;border:1.5px solid #cbd5e1;background:#f8fafc;max-width:100%}
.ep-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}
.ep-tab{border:1.5px solid #cbd5e1;background:#f8fafc;color:#334155;font-weight:700;font-size:13px;border-radius:20px;padding:7px 13px;cursor:pointer}
.ep-tab.ep-active{background:#0f172a;color:#fff;border-color:#0f172a}
.ep-panel{display:block}
.ep-panel.ep-hidden{display:none}
.ep-h4{font-size:14px;margin:12px 0 4px;color:#0f172a}
.ep-ul{margin:4px 0 8px;padding-left:18px;font-size:13px;line-height:1.6;color:#334155}
.ep-openbtn{border:1.5px solid #0f172a;background:#0f172a;color:#fff;font-weight:700;font-size:12.5px;border-radius:10px;padding:8px 12px;cursor:pointer;margin-top:6px}
.ep-q{background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:11px;margin:9px 0}
.ep-qtext{font-weight:700;font-size:13.5px;margin:0 0 8px}
.adv-q-container{background:#eff6ff;border:1px solid #bfdbfe;border-left:4px solid #2563eb;border-radius:10px;padding:9px 11px;margin:0 0 9px;font-size:13.5px;line-height:1.55;color:#0f172a}
.adv-label{font-weight:900}
.match-grid{display:flex;flex-direction:column;gap:4px;margin-top:4px}
.match-row{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:5px 7px;background:#fff;border:1px solid #e2e8f0;border-radius:7px;font-size:13px}
.match-col.right{text-align:right}
.case-study-context{white-space:pre-line}
.ep-subj{font-size:10.5px;font-weight:900;color:#b45309;text-transform:uppercase;letter-spacing:.04em}
.ep-opts{display:grid;gap:6px}
.ep-opt{text-align:left;border:1.5px solid #cbd5e1;background:#fff;border-radius:10px;padding:8px 10px;font-size:13px;cursor:pointer;color:#0f172a}
.ep-opt.ep-correct{background:#dcfce7;border-color:#16a34a;color:#14532d;font-weight:700}
.ep-opt.ep-wrong{background:#fee2e2;border-color:#dc2626;color:#7f1d1d;font-weight:700}
.ep-opt.ep-chosen{border-color:#0f172a;background:#e2e8f0;font-weight:700}
.ep-explain{display:none;font-size:12.5px;color:#334155;background:#fff;border:1px dashed #94a3b8;border-radius:10px;padding:8px 10px;margin-top:8px;line-height:1.5}
.ep-explain.ep-show{display:block}
.ep-score{font-size:13px;font-weight:800;color:#0f172a;margin:4px 0}
.ep-rev{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:9px;margin-top:8px}
.ep-revcard{background:#fffbeb;border:1px solid #fde68a;border-radius:12px;padding:10px}
.ep-revcard b{display:block;font-size:12.5px;color:#92400e;margin-bottom:4px}
.ep-revcard span{font-size:12.5px;color:#334155;line-height:1.5}
.ep-timer{font-size:15px;font-weight:900;color:#b91c1c}
.ep-result{display:none;background:#eff6ff;border:1.5px solid #2563eb;border-radius:12px;padding:10px;font-weight:800;font-size:14px;margin:10px 0}
.ep-result.ep-show{display:block}
</style>`;

function questionHtml(qItem: ExamPackQuestion, isEn: boolean, idx: number): string {
  const qText = isEn ? qItem.qEn : qItem.qHi;
  const explain = isEn ? qItem.explainEn : qItem.explainHi;
  const opts = qItem.options
    .map(
      (op, oi) =>
        `<button type="button" class="ep-opt" data-ep-opt data-correct="${oi === qItem.answer ? '1' : '0'}">${String.fromCharCode(65 + oi)}. ${esc(op)}</button>`,
    )
    .join('');
  const advHtml = buildAdvancedMcqHtml(
    {
      id: '', year: '', type: qItem.type, question: qText, options: qItem.options,
      correctIndex: qItem.answer, explanation: explain,
      assertion: qItem.assertionHi, assertionEn: qItem.assertionEn,
      reason: qItem.reasonHi, reasonEn: qItem.reasonEn,
      matchPairs: qItem.matchPairs,
      caseStudyContext: qItem.caseStudyContextHi, caseStudyContextEn: qItem.caseStudyContextEn,
    },
    isEn,
  );
  return `<div class="ep-q" data-ep-question>
    <div class="ep-subj">${esc(qItem.subject)} · Q${idx + 1}</div>
    ${advHtml}
    <p class="ep-qtext">${esc(qText)}</p>
    <div class="ep-opts">${opts}</div>
    <div class="ep-explain" data-ep-explain>${esc(explain)}</div>
    <div style="text-align:right;margin-top:6px"><button type="button" data-report-btn data-report-subject="${esc(qItem.subject)}" data-report-qtype="mcq" style="border:1.5px solid #fecaca;background:#fff1f2;color:#991b1b;font-weight:800;font-size:11px;border-radius:14px;padding:4px 10px;cursor:pointer">🚩 Report</button></div>
  </div>`;
}

export interface ExamPackRenderOptions {
  isEn: boolean;
  selectedTrackId: string;
}

export function renderExamPackHtml(pack: ExamTrackPack, opts: ExamPackRenderOptions): string {
  const { isEn, selectedTrackId } = opts;
  const isTop = pack.level === 'top';
  const title = isEn ? pack.titleEn : pack.titleHi;
  const pattern = isEn ? pack.patternEn : pack.patternHi;
  const groupLabel = (lvl: string) => {
    const packs = EXAM_TRACK_PACKS.filter((p) => p.level === lvl);
    const label =
      lvl === 'top'
        ? isEn
          ? '⭐ Top Level — Under-10 National Exams'
          : '⭐ टॉप लेवल — 10वीं से नीचे राष्ट्रीय परीक्षाएँ'
        : isEn
          ? 'Foundation / State / School Olympiads'
          : 'Foundation / राज्य / स्कूल ओलंपियाड';
    const options = packs
      .map((p) => `<option value="${esc(p.trackId)}" ${p.trackId === selectedTrackId ? 'selected' : ''}>${esc(isEn ? p.titleEn : p.titleHi)}</option>`)
      .join('');
    return `<optgroup label="${esc(label)}">${options}</optgroup>`;
  };

  const tabs: Array<{ id: string; en: string; hi: string }> = [
    { id: 'notes', en: '📚 Notes', hi: '📚 Notes' },
    { id: 'pyq', en: '📝 PYQ Practice', hi: '📝 PYQ अभ्यास' },
    { id: 'revision', en: '🔁 Revision', hi: '🔁 Revision' },
    { id: 'test', en: '⏱️ Mock Test', hi: '⏱️ Mock Test' },
  ];

  const notesHtml = pack.notes
    .map((note) => {
      const bullets = (isEn ? note.bulletsEn : note.bulletsHi).map((b) => `<li>${esc(b)}</li>`).join('');
      return `<h4 class="ep-h4">${esc(isEn ? note.titleEn : note.titleHi)}</h4><ul class="ep-ul">${bullets}</ul>`;
    })
    .join('');

  const pyqHtml = pack.pyq.map((item, i) => questionHtml(item, isEn, i)).join('');
  const testHtml = pack.pyq.map((item, i) => questionHtml(item, isEn, i)).join('');
  // Extra complete sets: each gets its own [data-ep-quiz] container so the
  // generic option/score binding handles it (independent score per set).
  const pyqSetsHtml = (pack.pyqSets || [])
    .map((set, si) => {
      const note = isEn ? set.noteEn : set.noteHi || set.noteEn;
      return `<h4 class="ep-h4">${esc(isEn ? set.titleEn : set.titleHi)}</h4>
    ${note ? `<p class="ep-note">${esc(note)}</p>` : ''}
    <div data-ep-quiz="pyq-set-${si + 1}">
      <div class="ep-score" data-ep-score>0 / ${set.questions.length} · ${isEn ? 'Attempted: 0' : 'प्रयास: 0'}</div>
      ${set.questions.map((item, i) => questionHtml(item, isEn, i)).join('')}
    </div>`;
    })
    .join('');

  const revisionHtml = pack.revision
    .map(
      (card) =>
        `<div class="ep-revcard"><b>${esc(isEn ? card.titleEn : card.titleHi)}</b><span>${esc(isEn ? card.factEn : card.factHi)}</span></div>`,
    )
    .join('');

  return `${STYLE}
<section class="ep-card ${isTop ? '' : 'ep-foundation'}" aria-label="${esc(title)}">
  <div class="ep-head">
    <div>
      <span class="ep-badge">${isTop ? (isEn ? '⭐ TOP LEVEL' : '⭐ टॉप लेवल') : isEn ? 'FOUNDATION' : 'FOUNDATION'}</span>
      <h3 class="ep-title">${esc(title)} — ${isEn ? 'Exam Pack' : 'Exam Pack'}</h3>
    </div>
    <select class="ep-select" data-ep-select aria-label="${isEn ? 'Select exam track' : 'परीक्षा ट्रैक चुनें'}">
      ${groupLabel('top')}
      ${groupLabel('foundation')}
    </select>
  </div>
  <p class="ep-pattern">${esc(pattern)}</p>
  <p class="ep-note">${
    isEn
      ? 'PYQ section = previous-year pattern practice questions made for this app (not official paper copies). Mock Test is the same pattern, timed.'
      : 'PYQ भाग = पिछले वर्ष के pattern पर इस ऐप के लिए बने practice प्रश्न (official paper की copy नहीं)। Mock Test उसी pattern का timed version है।'
  }</p>
  <div class="ep-tabs" role="tablist">
    ${tabs.map((tb, i) => `<button type="button" class="ep-tab ${i === 0 ? 'ep-active' : ''}" data-ep-tab="${tb.id}">${esc(isEn ? tb.en : tb.hi)}</button>`).join('')}
  </div>

  <div class="ep-panel" data-ep-panel="notes">
    ${notesHtml}
    <button type="button" class="ep-openbtn" data-ep-open-tab="notes">${isEn ? 'Open full class notes →' : 'पूरे कक्षा notes खोलें →'}</button>
  </div>

  <div class="ep-panel ep-hidden" data-ep-panel="pyq" data-ep-quiz="pyq">
    <div class="ep-score" data-ep-score>0 / ${pack.pyq.length} · ${isEn ? 'Attempted: 0' : 'प्रयास: 0'}</div>
    ${pyqHtml}
    ${pyqSetsHtml}
    <button type="button" class="ep-openbtn" data-ep-open-tab="revision">${isEn ? 'Now revise these topics →' : 'अब इन topics की revision करें →'}</button>
  </div>

  <div class="ep-panel ep-hidden" data-ep-panel="revision">
    <div class="ep-rev">${revisionHtml}</div>
    <button type="button" class="ep-openbtn" data-ep-open-tab="revision">${isEn ? 'Open Quick Revision mode →' : 'Quick Revision mode खोलें →'}</button>
  </div>

  <div class="ep-panel ep-hidden" data-ep-panel="test">
    <p class="ep-pattern">
      ${isEn ? `Mock Test: ${pack.pyq.length} questions · ${pack.testDurationMinutes} minutes · 1 mark each. Select one option per question, then Submit.` : `Mock Test: ${pack.pyq.length} प्रश्न · ${pack.testDurationMinutes} मिनट · हर प्रश्न 1 अंक। हर प्रश्न में एक विकल्प चुनें, फिर Submit करें।`}
    </p>
    <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
      <button type="button" class="ep-openbtn" data-ep-start-test>${isEn ? '▶ Start Test' : '▶ Test शुरू करें'}</button>
      <button type="button" class="ep-openbtn" data-ep-submit-test style="background:#fff;color:#0f172a">${isEn ? 'Submit Test' : 'Test Submit करें'}</button>
      <span class="ep-timer" data-ep-timer>${String(pack.testDurationMinutes).padStart(2, '0')}:00</span>
    </div>
    <div class="ep-result" data-ep-result></div>
    <div data-ep-quiz="test" data-duration-sec="${pack.testDurationMinutes * 60}">${testHtml}</div>
    <button type="button" class="ep-openbtn" data-ep-open-tab="tests">${isEn ? 'Open full Test Engine →' : 'पूरा Test Engine खोलें →'}</button>
  </div>
</section>`;
}

export interface QuestionMistakeItem {
  subjectId: string;
  chapterId: number;
  question: string;
  questionEn: string;
  options: string[];
  optionsEn: string[];
  correctIndex: number;
  explanation?: string;
  explanationEn?: string;
}

export interface ExamPackBindCallbacks {
  onTrackChange?: (_trackId: string) => void;
  onOpenTab?: (_tab: 'notes' | 'revision' | 'tests') => void;
  onOpenNotes?: (_subjectId: string, _chapterId: number) => void;
  onOpenRevision?: (_subjectId: string) => void;
  onQuestionMistakes?: (_items: QuestionMistakeItem[]) => void;
  onDataChanged?: () => void;
  onSubmitReport?: (_report: QuestionReport) => void;
  teamTransport?: TeamTransport;
}

let activeEpTimer: number | undefined;

function stopEpTimer(): void {
  if (activeEpTimer !== undefined) {
    window.clearInterval(activeEpTimer);
    activeEpTimer = undefined;
  }
}

function updatePyqScore(quizEl: Element): void {
  const scoreEl = quizEl.querySelector('[data-ep-score]');
  if (!scoreEl) return;
  let correct = 0;
  let attempted = 0;
  quizEl.querySelectorAll<HTMLElement>('[data-ep-question]').forEach((qEl) => {
    const sel = qEl.dataset.epSelected;
    if (sel !== undefined && sel !== '') {
      attempted += 1;
      const chosenBtn = qEl.querySelectorAll<HTMLButtonElement>('[data-ep-opt]')[Number(sel)];
      if (chosenBtn && chosenBtn.dataset.correct === '1') correct += 1;
    }
  });
  let total = 0;
  quizEl.querySelectorAll<HTMLElement>('[data-ep-question]').forEach((qEl) => {
    const extraWrap = qEl.closest<HTMLElement>('[data-syllabus-extra]');
    if (!extraWrap || extraWrap.style.display !== 'none') total += 1;
  });
  const netMarks = Math.max(0, Math.round((correct - 0.25 * Math.max(0, attempted - correct)) * 100) / 100);
  scoreEl.textContent = `${correct} / ${total} · Attempted: ${attempted} · Net: ${netMarks}`;
}

function submitEpTest(quizEl: Element, root: ParentNode): void {
  stopEpTimer();
  let correct = 0;
  let attempted = 0;
  quizEl.querySelectorAll<HTMLElement>('[data-ep-question]').forEach((qEl) => {
    const sel = qEl.dataset.epSelected;
    const opts = Array.from(qEl.querySelectorAll<HTMLButtonElement>('[data-ep-opt]'));
    opts.forEach((btn) => {
      btn.classList.remove('ep-chosen');
      if (btn.dataset.correct === '1') btn.classList.add('ep-correct');
    });
    if (sel !== undefined && sel !== '') {
      attempted += 1;
      const chosenBtn = opts[Number(sel)];
      if (chosenBtn && chosenBtn.dataset.correct === '1') correct += 1;
      else if (chosenBtn) chosenBtn.classList.add('ep-wrong');
    }
    const explain = qEl.querySelector('[data-ep-explain]');
    if (explain) explain.classList.add('ep-show');
  });
  const total = quizEl.querySelectorAll('[data-ep-question]').length;
  const resultEl = root.querySelector('[data-ep-result]') as HTMLElement | null;
  if (resultEl) {
    const netMarks2 = Math.max(0, Math.round((correct - 0.25 * Math.max(0, attempted - correct)) * 100) / 100);
    resultEl.textContent = `Score: ${correct} / ${total} · Attempted: ${attempted} · Net (-0.25/wrong): ${netMarks2} · Accuracy: ${attempted ? Math.round((correct / attempted) * 100) : 0}%`;
    resultEl.classList.add('ep-show');
  }
}


export function renderTimedMockSectionHtml(exam: CompetitiveExamId, isEn: boolean): string {
  const isNeet = exam === 'NEET';
  const pattern = isNeet
    ? isEn
      ? 'NEET pattern: 180 questions (Physics 45 · Chemistry 45 · Biology 90), 3 hours, +4 / −1. Quick test: 45 questions, 45 minutes.'
      : 'NEET pattern: 180 प्रश्न (Physics 45 · Chemistry 45 · Biology 90), 3 घंटे, +4 / −1। Quick test: 45 प्रश्न, 45 मिनट।'
    : isEn
      ? 'JEE (Main) pattern: 75 questions (Physics 25 · Chemistry 25 · Mathematics 25), 3 hours, +4 / −1. Quick test: 45 questions, 45 minutes.'
      : 'JEE (Main) pattern: 75 प्रश्न (Physics 25 · Chemistry 25 · Mathematics 25), 3 घंटे, +4 / −1। Quick test: 45 प्रश्न, 45 मिनट।';
  return `<div data-mock-wrap data-exam="${exam}" data-lang="${isEn ? 'en' : 'hi'}" style="border:2px solid #7c3aed;background:#faf5ff;border-radius:14px;padding:12px;margin:12px 0">
    <h4 class="ep-h4" style="margin-top:0;color:#5b21b6">⏱️ ${isEn ? `Timed Mock Test — ${exam} pattern (from this bank)` : `Timed Mock Test — ${exam} pattern (इस bank से)`}</h4>
    <p class="ep-pattern">${esc(pattern)} ${isEn ? 'Only current-syllabus chapters are used. Wrong answers automatically go to your Revision Mistake Book.' : 'केवल current syllabus के chapters इस्तेमाल होते हैं। गलत उत्तर अपने आप Revision Mistake Book में जुड़ते हैं।'}</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <button type="button" class="ep-openbtn" data-mock-start="full" style="background:#7c3aed;border-color:#7c3aed">${isEn ? (isNeet ? '▶ Start Full Mock (180 Q)' : '▶ Start Full Mock (75 Q)') : isNeet ? '▶ Full Mock शुरू करें (180 Q)' : '▶ Full Mock शुरू करें (75 Q)'}</button>
      <button type="button" class="ep-openbtn" data-mock-start="quick" style="background:#fff;color:#5b21b6;border-color:#7c3aed">${isEn ? '⚡ Quick Test (45 Q)' : '⚡ Quick Test (45 Q)'}</button>
      <button type="button" class="ep-openbtn" data-mock-start="weak" style="background:#fff;color:#5b21b6;border-color:#7c3aed">${isEn ? '🎯 Weak-Chapter Test (30 Q)' : '🎯 Weak-Chapter Test (30 Q)'}</button>
      <span class="ep-timer" data-mock-timer style="display:none">0:00</span>
    </div>
    <div data-mock-area style="display:none;margin-top:10px">
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between">
        <span class="ep-score" data-mock-progress></span>
        <button type="button" class="ep-openbtn" data-mock-submit style="background:#dc2626;border-color:#dc2626">${isEn ? 'Submit Mock' : 'Mock Submit करें'}</button>
      </div>
      <div data-mock-palette style="display:flex;gap:4px;flex-wrap:wrap;margin:8px 0"></div>
      <div data-mock-question></div>
      <div style="display:flex;gap:8px;margin-top:8px">
        <button type="button" class="btn btn-sm" data-mock-prev>◀ ${isEn ? 'Prev' : 'पिछला'}</button>
        <button type="button" class="btn btn-primary btn-sm" data-mock-next>${isEn ? 'Next' : 'अगला'} ▶</button>
      </div>
    </div>
    <div data-mock-result style="display:none;margin-top:10px;border:1.5px solid #7c3aed;background:#fff;border-radius:12px;padding:12px"></div>
  </div>`;
}

function initTimedMockSection(doc: ParentNode, callbacks: ExamPackBindCallbacks = {}): void {
  doc.querySelectorAll<HTMLElement>('[data-mock-wrap]').forEach((wrap) => {
    if (wrap.dataset.mockBound) return;
    wrap.dataset.mockBound = '1';
    const exam: CompetitiveExamId = wrap.dataset.exam === 'NEET' ? 'NEET' : 'JEE';
    const isEn = wrap.dataset.lang === 'en';
    const areaEl = wrap.querySelector<HTMLElement>('[data-mock-area]');
    const questionEl = wrap.querySelector<HTMLElement>('[data-mock-question]');
    const paletteEl = wrap.querySelector<HTMLElement>('[data-mock-palette]');
    const timerEl = wrap.querySelector<HTMLElement>('[data-mock-timer]');
    const progressEl = wrap.querySelector<HTMLElement>('[data-mock-progress]');
    const resultEl = wrap.querySelector<HTMLElement>('[data-mock-result]');
    if (!areaEl || !questionEl || !paletteEl || !timerEl || !progressEl || !resultEl) return;

    interface MockQ {
      subject: string;
      subjectId: string;
      chapterId: number;
      chapterLabel: string;
      raw: AbhyasBankQuestion;
    }
    let pool: MockQ[] = [];
    let currentIdx = 0;
    const answers = new Map<number, number>();
    let remainingSec = 0;
    let timerId: number | undefined;
    let submitted = false;
    let mockDurationSec = 0;
    let qShownAt = 0;
    const qTimes = new Map<number, number>();

    const fmtTime = (secs: number): string => {
      const h = Math.floor(secs / 3600);
      const m = Math.floor((secs % 3600) / 60);
      const sec = secs % 60;
      return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
    };
    const stopTimer = (): void => {
      if (timerId !== undefined) { window.clearInterval(timerId); timerId = undefined; }
    };
    const shuffle = <T,>(arr: T[]): T[] => {
      const a = [...arr];
      for (let i = a.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };

    const renderPalette = (): void => {
      paletteEl.innerHTML = pool
        .map((_, i) => {
          const answered = answers.has(i);
          const cur = i === currentIdx;
          const bg = cur ? '#7c3aed;color:#fff' : answered ? '#dcfce7;color:#166534' : '#f1f5f9;color:#334155';
          return `<button type="button" data-mock-pal="${i}" style="border:1.5px solid #cbd5e1;border-radius:8px;min-width:32px;padding:4px 6px;font-size:11px;font-weight:800;cursor:pointer;${bg}">${i + 1}</button>`;
        })
        .join('');
      progressEl.textContent = `${currentIdx + 1} / ${pool.length} · ${isEn ? 'Answered' : 'उत्तर दिए'}: ${answers.size}`;
    };

    const renderCurrent = (): void => {
      const item = pool[currentIdx];
      if (!item) return;
      const comp: CompetitivePyq = {
        exam,
        subject: item.subject,
        chapter: item.chapterLabel,
        status: 'current',
        qtype: item.raw.qtype,
        level: item.raw.level === 'easy' || item.raw.level === 'hard' ? item.raw.level : 'normal',
        qEn: item.raw.questionEn || item.raw.question || '',
        qHi: item.raw.question || item.raw.questionEn || '',
        options: (isEn ? item.raw.optionsEn || item.raw.options : item.raw.options || item.raw.optionsEn) || [],
        answer: Number(item.raw.correctIndex || 0),
        explainEn: item.raw.explanationEn || item.raw.explanation || '',
        explainHi: item.raw.explanation || item.raw.explanationEn || '',
      };
      questionEl.innerHTML = competitiveQuestionHtml(comp, isEn, currentIdx);
      const chosen = answers.get(currentIdx);
      if (chosen !== undefined) {
        const opts = questionEl.querySelectorAll<HTMLButtonElement>('[data-ep-opt]');
        opts[chosen]?.classList.add('ep-chosen');
      }
      qShownAt = Date.now();
      renderPalette();
    };

    const submitMock = (auto = false): void => {
      if (submitted || pool.length === 0) return;
      submitted = true;
      stopTimer();
      let correct = 0;
      let wrong = 0;
      const perSubject = new Map<string, { c: number; w: number; s: number }>();
      const mistakes: QuestionMistakeItem[] = [];
      const batchId = `mock-${exam}-${Date.now()}`;
      const batchAttempts: AttemptRecord[] = [];
      pool.forEach((item, idx) => {
        const st = perSubject.get(item.subject) || { c: 0, w: 0, s: 0 };
        const chosen = answers.get(idx);
        if (chosen === undefined) {
          st.s += 1;
        } else if (chosen === Number(item.raw.correctIndex || 0)) {
          correct += 1;
          st.c += 1;
        } else {
          wrong += 1;
          st.w += 1;
          mistakes.push({
            subjectId: item.subjectId,
            chapterId: item.chapterId,
            question: item.raw.question || item.raw.questionEn || '',
            questionEn: item.raw.questionEn || item.raw.question || '',
            options: item.raw.options || item.raw.optionsEn || [],
            optionsEn: item.raw.optionsEn || item.raw.options || [],
            correctIndex: Number(item.raw.correctIndex || 0),
            explanation: item.raw.explanation || '',
            explanationEn: item.raw.explanationEn || '',
          });
        }
        perSubject.set(item.subject, st);
        batchAttempts.push({
          id: `${batchId}-${idx}`,
          ts: Date.now(),
          scope: exam,
          source: 'mock',
          subject: item.subject,
          subjectId: item.subjectId,
          chapterId: item.chapterId,
          chapterTitle: item.chapterLabel,
          correct: chosen !== undefined && chosen === Number(item.raw.correctIndex || 0),
          attempted: chosen !== undefined,
          timeSec: qTimes.get(idx),
          topic: item.raw.topicCode || item.raw.topicId || '',
          batchId,
          batchPct: 0,
        });
      });
      const score = correct * 4 - wrong;
      const maxScore = pool.length * 4;
      const idealSec = pool.length > 0 ? mockDurationSec / pool.length : 60;
      let correctInTime = 0;
      let correctOvertime = 0;
      let wrongInTime = 0;
      let wrongOvertime = 0;
      pool.forEach((item, idx) => {
        const chosen = answers.get(idx);
        if (chosen === undefined) return;
        const t = qTimes.get(idx);
        const overtime = t !== undefined && t > idealSec * 1.5;
        const isCorrect = chosen === Number(item.raw.correctIndex || 0);
        if (isCorrect && overtime) correctOvertime += 1;
        else if (isCorrect) correctInTime += 1;
        else if (overtime) wrongOvertime += 1;
        else wrongInTime += 1;
      });
      const timeVals = [...qTimes.values()];
      const avgTime = timeVals.length ? timeVals.reduce((a, b) => a + b, 0) / timeVals.length : 0;
      const batchPct = pool.length > 0 ? Math.max(0, Math.round(((correct * 4 - wrong) / Math.max(1, pool.length * 4)) * 100)) : 0;
      for (const ba of batchAttempts) ba.batchPct = batchPct;
      recordAttempts(batchAttempts);
      if (mistakes.length && callbacks.onQuestionMistakes) callbacks.onQuestionMistakes(mistakes);
      const subjLines = [...perSubject.entries()]
        .map(([subj, st]) => `${esc(subj)}: ${st.c * 4 - st.w} (${st.c}✓ ${st.w}✗ ${st.s}—)`)
        .join(' · ');
      resultEl.style.display = '';
      resultEl.innerHTML = `<div style="font-weight:900;font-size:16px;color:#5b21b6">${isEn ? 'Mock Result' : 'Mock Result'}${auto ? ` (${isEn ? 'time over — auto submitted' : 'समय समाप्त — auto submit'})` : ''}</div>
        <div style="font-size:14px;margin:4px 0"><strong>${score} / ${maxScore}</strong> · ${isEn ? 'Correct' : 'सही'}: ${correct} · ${isEn ? 'Wrong (−1)' : 'गलत (−1)'}: ${wrong} · ${isEn ? 'Skipped' : 'छोड़े'}: ${pool.length - correct - wrong}</div>
        <div style="font-size:12.5px;color:#475569">${subjLines}</div>
        <div style="font-size:12.5px;color:#475569;margin-top:4px">\u23f1 ${isEn ? 'Avg time/question' : 'औसत समय/प्रश्न'}: <strong>${avgTime.toFixed(1)}s</strong> (${isEn ? 'ideal' : 'आदर्श'} ${Math.round(idealSec)}s) \u00b7 ${isEn ? 'Correct in-time' : 'सही (समय में)'}: ${correctInTime} \u00b7 ${isEn ? 'Correct overtime' : 'सही (देर से)'}: ${correctOvertime} \u00b7 ${isEn ? 'Wrong in-time' : 'गलत (समय में)'}: ${wrongInTime} \u00b7 ${isEn ? 'Wrong overtime' : 'गलत (देर से)'}: ${wrongOvertime}</div>
        <div style="font-size:12.5px;color:#475569;margin-top:4px">${isEn ? `${wrong} wrong questions were added to your Revision Mistake Book automatically.` : `${wrong} गलत प्रश्न अपने आप आपकी Revision Mistake Book में जुड़ गए।`}</div>`;
      progressEl.textContent = `${isEn ? 'Submitted' : 'Submit हो गया'} · ${score}/${maxScore}`;
    };

    wrap.addEventListener('click', (ev) => {
      const target = ev.target as HTMLElement;
      const startBtn = target.closest<HTMLElement>('[data-mock-start]');
      if (startBtn) {
        const modeRaw = startBtn.dataset.mockStart;
        const mode = modeRaw === 'quick' ? 'quick' : modeRaw === 'weak' ? 'weak' : 'full';
        void (async () => {
          try {
            const data = await loadAbhyasChapterData(exam);
            const picked: MockQ[] = [];
            if (mode === 'weak') {
              const weakGroups = getWeakestChapterGroups(loadAttempts(), exam)
                .filter((g) => g.total >= 3)
                .slice(0, 5);
              if (!weakGroups.length) {
                resultEl.style.display = '';
                resultEl.innerHTML = `<div style="font-size:13px;color:#5b21b6">${isEn ? 'No weak chapter found yet — practise a chapter first, then come back for a weak-chapter test.' : 'अभी कोई कमज़ोर chapter नहीं मिला — पहले chapter practice करें, फिर weak-chapter test के लिए आएँ।'}</div>`;
                return;
              }
              const perChapter = Math.ceil(30 / weakGroups.length);
              for (const g of weakGroups) {
                const ch = (data.get(g.subject) || []).find((c) => c.chapterId === g.chapterId);
                if (!ch) continue;
                const flat: MockQ[] = ch.questions.map((raw) => ({
                  subject: g.subject,
                  subjectId: ch.subjectId,
                  chapterId: ch.chapterId,
                  chapterLabel: `${ch.classLabel} · ${isEn ? ch.titleEn : ch.titleHi}`,
                  raw,
                }));
                picked.push(...shuffle(flat).slice(0, perChapter));
              }
            } else {
              const spec: Record<string, number> =
                exam === 'NEET'
                  ? mode === 'quick' ? { Physics: 15, Chemistry: 15, Biology: 15 } : { Physics: 45, Chemistry: 45, Biology: 90 }
                  : mode === 'quick' ? { Physics: 15, Chemistry: 15, Mathematics: 15 } : { Physics: 25, Chemistry: 25, Mathematics: 25 };
              for (const [subject, count] of Object.entries(spec)) {
                const chapters = (data.get(subject) || []).filter((c) => c.status === 'current');
                const flat: MockQ[] = [];
                for (const ch of chapters) {
                  for (const raw of ch.questions) {
                    flat.push({ subject, subjectId: ch.subjectId, chapterId: ch.chapterId, chapterLabel: `${ch.classLabel} · ${isEn ? ch.titleEn : ch.titleHi}`, raw });
                  }
                }
                picked.push(...shuffle(flat).slice(0, count));
              }
            }
            if (picked.length === 0) throw new Error('empty pool');
            pool = picked;
            answers.clear();
            currentIdx = 0;
            submitted = false;
            stopTimer();
            remainingSec = mode === 'weak' ? 30 * 60 : mode === 'quick' ? 45 * 60 : 180 * 60;
            mockDurationSec = remainingSec;
            qTimes.clear();
            timerEl.style.display = '';
            timerEl.textContent = fmtTime(remainingSec);
            resultEl.style.display = 'none';
            resultEl.innerHTML = '';
            areaEl.style.display = '';
            renderCurrent();
            timerId = window.setInterval(() => {
              if (!timerEl.isConnected) {
                window.clearInterval(timerId);
                timerId = undefined;
                return;
              }
              remainingSec -= 1;
              timerEl.textContent = fmtTime(Math.max(0, remainingSec));
              if (remainingSec <= 0) submitMock(true);
            }, 1000);
          } catch {
            resultEl.style.display = '';
            resultEl.innerHTML = `<div style="font-size:13px;color:#b91c1d">${isEn ? 'Could not start mock (question bank not loaded).' : 'Mock शुरू नहीं हुआ (question bank लोड नहीं हुआ)।'}</div>`;
          }
        })();
        return;
      }
      if (submitted) return;
      const submitBtn = target.closest('[data-mock-submit]');
      if (submitBtn) { submitMock(false); return; }
      const nextBtn = target.closest('[data-mock-next]');
      if (nextBtn) { if (currentIdx < pool.length - 1) { currentIdx += 1; renderCurrent(); } return; }
      const prevBtn = target.closest('[data-mock-prev]');
      if (prevBtn) { if (currentIdx > 0) { currentIdx -= 1; renderCurrent(); } return; }
      const palBtn = target.closest<HTMLElement>('[data-mock-pal]');
      if (palBtn) { currentIdx = Number(palBtn.dataset.mockPal || 0); renderCurrent(); return; }
      const optBtn = target.closest<HTMLButtonElement>('[data-ep-opt]');
      if (optBtn) {
        const qEl = optBtn.closest<HTMLElement>('[data-ep-question]');
        if (!qEl) return;
        const opts = Array.from(qEl.querySelectorAll<HTMLButtonElement>('[data-ep-opt]'));
        const idx = opts.indexOf(optBtn);
        answers.set(currentIdx, idx);
        qTimes.set(currentIdx, (Date.now() - qShownAt) / 1000);
        opts.forEach((o) => o.classList.remove('ep-chosen'));
        optBtn.classList.add('ep-chosen');
        qEl.dataset.epSelected = String(idx);
        renderPalette();
      }
    });
  });
}

function initAbhyasChapterWise(doc: ParentNode, callbacks: ExamPackBindCallbacks = {}): void {
  doc.querySelectorAll<HTMLElement>('[data-abhyas-wrap]').forEach((wrap) => {
    if (wrap.dataset.abhyasBound) return;
    wrap.dataset.abhyasBound = '1';
    const exam: CompetitiveExamId = wrap.dataset.exam === 'NEET' ? 'NEET' : 'JEE';
    const isEn = wrap.dataset.lang === 'en';
    const subjectsEl = wrap.querySelector<HTMLElement>('[data-abhyas-subjects]');
    const chaptersEl = wrap.querySelector<HTMLElement>('[data-abhyas-chapters]');
    const extraSlotEl = wrap.querySelector<HTMLElement>('[data-abhyas-extra-slot]');
    const questionsEl = wrap.querySelector<HTMLElement>('[data-abhyas-questions]');
    if (!subjectsEl || !chaptersEl || !extraSlotEl || !questionsEl) return;

    const dataBySubject = new Map<string, AbhyasChapterData[]>();
    let activeSubject = '';

    const updateAbhyasScore = (): void => {
      const scoreEl = questionsEl.querySelector('[data-ep-score]');
      if (!scoreEl) return;
      let correct = 0;
      let attempted = 0;
      let total = 0;
      questionsEl.querySelectorAll<HTMLElement>('[data-ep-question]').forEach((qEl) => {
        total += 1;
        const sel = qEl.dataset.epSelected;
        if (sel !== undefined && sel !== '') {
          attempted += 1;
          const chosen = qEl.querySelectorAll<HTMLButtonElement>('[data-ep-opt]')[Number(sel)];
          if (chosen && chosen.dataset.correct === '1') correct += 1;
        }
      });
      scoreEl.textContent = `${correct} / ${total} · ${isEn ? 'Attempted' : 'प्रयास'}: ${attempted}`;
    };

    let currentChapter: AbhyasChapterData | null = null;
    let currentSubjectForLevel = '';
    let currentBankItems: AbhyasBankQuestion[] = [];
    let questionsShownAt = 0;
    const attemptTimes = new Map<number, number>();
    const levelOf = (item: AbhyasBankQuestion): 'easy' | 'normal' | 'hard' => {
      const l = item.level;
      return l === 'easy' || l === 'hard' || l === 'normal' ? l : 'normal';
    };
    const renderQuestions = (chapter: AbhyasChapterData, subject: string): void => {
      currentChapter = chapter;
      questionsShownAt = Date.now();
      attemptTimes.clear();
      currentSubjectForLevel = subject;
      const activeLevel = wrap.dataset.abhyasLevel || 'all';
      const counts: Record<string, number> = { all: chapter.questions.length, easy: 0, normal: 0, hard: 0 };
      for (const item of chapter.questions) counts[levelOf(item)] = (counts[levelOf(item)] || 0) + 1;
      const filtered =
        activeLevel === 'all'
          ? chapter.questions
          : chapter.questions.filter((item) => levelOf(item) === activeLevel);
      const capped = filtered.slice(0, 25);
      currentBankItems = capped;
      const items: CompetitivePyq[] = capped.map((item) => ({
        exam,
        subject,
        chapter: `${chapter.classLabel} · ${isEn ? chapter.titleEn : chapter.titleHi}`,
        status: chapter.status,
        qtype: item.qtype,
        level: levelOf(item),
        qEn: item.questionEn || item.question || '',
        qHi: item.question || item.questionEn || '',
        options: (isEn ? item.optionsEn || item.options : item.options || item.optionsEn) || [],
        answer: Number(item.correctIndex || 0),
        explainEn: item.explanationEn || item.explanation || '',
        explainHi: item.explanation || item.explanationEn || '',
      }));
      const levelChips = (['all', 'easy', 'normal', 'hard'] as const)
        .map(
          (lvl) =>
            `<button type="button" class="ep-tab ${activeLevel === lvl ? 'ep-active' : ''}" data-abhyas-level-btn="${lvl}">${lvl === 'all' ? (isEn ? 'All levels' : 'सभी levels') : lvl === 'easy' ? (isEn ? 'Easy' : 'आसान') : lvl === 'normal' ? (isEn ? 'Normal' : 'सामान्य') : isEn ? 'Hard' : 'कठिन'} (${counts[lvl] || 0})</button>`,
        )
        .join('');
      const activeMode = wrap.dataset.abhyasMode || 'practice';
      const modeChips = `<div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0">
        <button type="button" class="ep-tab ${activeMode === 'practice' ? 'ep-active' : ''}" data-abhyas-mode-btn="practice">📝 ${isEn ? 'Practice' : 'Practice'}</button>
        <button type="button" class="ep-tab ${activeMode === 'flashcards' ? 'ep-active' : ''}" data-abhyas-mode-btn="flashcards">🃏 ${isEn ? 'Flashcards' : 'Flashcards'} (${items.length})</button>
      </div>`;
      const levelRowHtml = `<div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0">${levelChips}</div>`;
      if (activeMode === 'flashcards') {
        questionsEl.innerHTML =
          modeChips +
          levelRowHtml +
          (items.length === 0
            ? `<p class="ep-pattern">${isEn ? 'No questions at this level in this chapter yet.' : 'इस chapter में इस level के प्रश्न अभी नहीं हैं।'}</p>`
            : items
                .map((item, i) => {
                  const correctText = item.options[item.answer] || '';
                  const explainText = isEn ? item.explainEn : item.explainHi;
                  return `<div class="ep-q" data-fc-card style="cursor:pointer"><div class="ep-subj">${esc(item.subject)} · ${esc(item.chapter)} · Q${i + 1}</div><p class="ep-qtext">${esc(isEn ? item.qEn : item.qHi)}</p><div class="ep-explain" data-fc-back><strong>${esc(correctText)}</strong>${explainText ? `<div style="margin-top:4px">${esc(explainText)}</div>` : ''}</div><div class="ep-note">${isEn ? 'Tap card to flip' : 'कार्ड टैप करके उत्तर देखें'}</div></div>`;
                })
                .join(''));
        return;
      }
      questionsEl.innerHTML =
        modeChips +
        levelRowHtml +
        (items.length === 0
          ? `<p class="ep-pattern">${isEn ? 'No questions at this level in this chapter yet.' : 'इस chapter में इस level के प्रश्न अभी नहीं हैं।'}</p>`
          : `<div class="ep-score" data-ep-score>0 / ${items.length} · ${isEn ? 'Attempted' : 'प्रयास'}: 0</div><div class="ep-note" data-abhyas-time-stats></div>` +
            items.map((item, i) => competitiveQuestionHtml(item, isEn, i)).join('') +
            (filtered.length > 25
              ? `<p class="ep-note">${isEn ? `Showing first 25 of ${filtered.length} ${activeLevel === 'all' ? '' : activeLevel + '-'}questions in this chapter (${chapter.questions.length} total).` : `इस chapter के ${chapter.questions.length} प्रश्नों में से पहले 25 ${activeLevel === 'all' ? '' : '(' + activeLevel + ') '}दिखाए गए हैं (कुल filtered: ${filtered.length})।`}</p>`
              : ''));
    };

    const renderChapters = (subject: string): void => {
      if (!dataBySubject) return;
      const chapters = dataBySubject.get(subject) || [];
      const chip = (c: AbhyasChapterData, idx: number): string =>
        `<button type="button" class="ep-tab" data-abhyas-chapter-idx="${idx}">${esc(c.classLabel)} · ${esc(isEn ? c.titleEn : c.titleHi)} (${c.questions.length})</button>`;
      const currentIdxs = chapters.map((c, i) => ({ c, i })).filter(({ c }) => c.status === 'current');
      const extraIdxs = chapters.map((c, i) => ({ c, i })).filter(({ c }) => c.status === 'extra');
      chaptersEl.innerHTML =
        `<div style="display:flex;gap:6px;flex-wrap:wrap">${currentIdxs.map(({ c, i }) => chip(c, i)).join('')}` +
        (extraIdxs.length
          ? `<span data-abhyas-extra-chapters style="display:none">${extraIdxs.map(({ c, i }) => chip(c, i)).join('')}</span>`
          : '') +
        `</div>`;
      const showLabel = isEn
        ? `Show extra-syllabus chapters (${extraIdxs.length} hidden)`
        : `Extra-syllabus chapters दिखाएँ (${extraIdxs.length} छिपे हैं)`;
      const hideLabel = isEn
        ? `Hide extra-syllabus chapters (${extraIdxs.length})`
        : `Extra-syllabus chapters छिपाएँ (${extraIdxs.length})`;
      extraSlotEl.innerHTML =
        extraIdxs.length > 0
          ? `<button type="button" class="ep-openbtn" data-pyq-toggle data-show-label="${esc(showLabel)}" data-hide-label="${esc(hideLabel)}" aria-expanded="false" style="background:#fff;color:#0f172a">${esc(showLabel)}</button>`
          : '';
      const first = currentIdxs[0];
      if (first) {
        const firstBtn = chaptersEl.querySelector<HTMLButtonElement>(`[data-abhyas-chapter-idx="${first.i}"]`);
        if (firstBtn) firstBtn.classList.add('ep-active');
        renderQuestions(first.c, subject);
      } else {
        questionsEl.innerHTML = `<p class="ep-pattern">${isEn ? 'No current-syllabus questions in this subject.' : 'इस subject में current syllabus के प्रश्न नहीं हैं।'}</p>`;
      }
    };

    const ensureSubjectChapters = async (subject: string): Promise<void> => {
      if (dataBySubject.has(subject)) {
        renderChapters(subject);
        return;
      }
      chaptersEl.textContent = isEn ? 'Loading chapters…' : 'Chapters लोड हो रहे हैं…';
      questionsEl.innerHTML = '';
      const entry = ABHYAS_SUBJECT_BANKS[exam].find((e) => e.subject === subject);
      if (!entry) return;
      try {
        const chapters = await loadAbhyasSubject(exam, entry);
        dataBySubject.set(subject, chapters);
        if (activeSubject === subject) renderChapters(subject);
      } catch {
        chaptersEl.textContent = isEn ? 'Could not load chapters.' : 'Chapters लोड नहीं हुए।';
      }
    };

    const renderSubjects = (): void => {
      const entries = ABHYAS_SUBJECT_BANKS[exam];
      subjectsEl.innerHTML = entries
        .map(
          (e, i) =>
            `<button type="button" class="ep-tab ${i === 0 ? 'ep-active' : ''}" data-abhyas-subject-btn="${esc(e.subject)}">${esc(e.subject)}</button>`,
        )
        .join('');
      activeSubject = entries[0]?.subject || '';
      if (activeSubject) void ensureSubjectChapters(activeSubject);
    };

    wrap.addEventListener('click', (ev) => {
      const target = ev.target as HTMLElement;
      const toggleBtn = target.closest<HTMLButtonElement>('[data-pyq-toggle]');
      if (toggleBtn && wrap.contains(toggleBtn)) {
        const extras = Array.from(wrap.querySelectorAll<HTMLElement>('[data-abhyas-extra-chapters]'));
        const currentlyHidden = extras.length > 0 && extras[0].style.display === 'none';
        extras.forEach((el) => {
          el.style.display = currentlyHidden ? '' : 'none';
        });
        toggleBtn.textContent = currentlyHidden
          ? toggleBtn.dataset.hideLabel || toggleBtn.textContent
          : toggleBtn.dataset.showLabel || toggleBtn.textContent;
        toggleBtn.setAttribute('aria-expanded', currentlyHidden ? 'true' : 'false');
        return;
      }
      const teamScrollBtn = target.closest<HTMLElement>('[data-team-scroll]');
      if (teamScrollBtn) {
        document.querySelector('[data-team-wrap]')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      const modeBtn = target.closest<HTMLElement>('[data-abhyas-mode-btn]');
      if (modeBtn && currentChapter) {
        wrap.dataset.abhyasMode = modeBtn.dataset.abhyasModeBtn || 'practice';
        renderQuestions(currentChapter, currentSubjectForLevel);
        return;
      }
      const fcCard = target.closest<HTMLElement>('[data-fc-card]');
      if (fcCard) {
        fcCard.querySelector('[data-fc-back]')?.classList.toggle('ep-show');
        return;
      }
      const levelBtn = target.closest<HTMLElement>('[data-abhyas-level-btn]');
      if (levelBtn && currentChapter) {
        wrap.dataset.abhyasLevel = levelBtn.dataset.abhyasLevelBtn || 'all';
        renderQuestions(currentChapter, currentSubjectForLevel);
        return;
      }
      const subjectBtn = target.closest<HTMLElement>('[data-abhyas-subject-btn]');
      if (subjectBtn) {
        subjectsEl.querySelectorAll('[data-abhyas-subject-btn]').forEach((b) => b.classList.toggle('ep-active', b === subjectBtn));
        activeSubject = subjectBtn.dataset.abhyasSubjectBtn || '';
        if (activeSubject) void ensureSubjectChapters(activeSubject);
        return;
      }
      const chapterBtn = target.closest<HTMLElement>('[data-abhyas-chapter-idx]');
      if (chapterBtn && dataBySubject && activeSubject) {
        const idx = Number(chapterBtn.dataset.abhyasChapterIdx || 0);
        const chapter = (dataBySubject.get(activeSubject) || [])[idx];
        if (!chapter) return;
        chaptersEl.querySelectorAll('[data-abhyas-chapter-idx]').forEach((b) => b.classList.toggle('ep-active', b === chapterBtn));
        renderQuestions(chapter, activeSubject);
        return;
      }
      const optBtn = target.closest<HTMLButtonElement>('[data-ep-opt]');
      if (optBtn && questionsEl.contains(optBtn)) {
        const qEl = optBtn.closest<HTMLElement>('[data-ep-question]');
        if (!qEl) return;
        const opts = Array.from(qEl.querySelectorAll<HTMLButtonElement>('[data-ep-opt]'));
        const idx = opts.indexOf(optBtn);
        qEl.dataset.epSelected = String(idx);
        {
          const qIndex0 = Array.from(questionsEl.querySelectorAll('[data-ep-question]')).indexOf(qEl);
          if (qIndex0 >= 0 && !attemptTimes.has(qIndex0)) {
            attemptTimes.set(qIndex0, (Date.now() - questionsShownAt) / 1000);
            const rawAttempt = currentBankItems[qIndex0];
            if (rawAttempt && currentChapter) {
              recordAttempts([
                {
                  id: `cw-${Date.now()}-${qIndex0}`,
                  ts: Date.now(),
                  scope: exam,
                  source: 'chapterwise',
                  subject: currentSubjectForLevel,
                  subjectId: currentChapter.subjectId,
                  chapterId: currentChapter.chapterId,
                  chapterTitle: `${currentChapter.classLabel} \u00b7 ${currentChapter.titleEn}`,
                  correct: optBtn.dataset.correct === '1',
                  attempted: true,
                  timeSec: attemptTimes.get(qIndex0),
                  topic: rawAttempt.topicCode || rawAttempt.topicId || '',
                },
              ]);
            }
            const statsEl = questionsEl.querySelector<HTMLElement>('[data-abhyas-time-stats]');
            if (statsEl) {
              const vals = [...attemptTimes.values()];
              const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
              statsEl.textContent = isEn
                ? `\u23f1 Avg time/Q: ${avg.toFixed(1)}s \u00b7 Fastest: ${Math.min(...vals).toFixed(1)}s \u00b7 Slowest: ${Math.max(...vals).toFixed(1)}s`
                : `\u23f1 औसत समय/प्रश्न: ${avg.toFixed(1)}s \u00b7 सबसे तेज़: ${Math.min(...vals).toFixed(1)}s \u00b7 सबसे धीमा: ${Math.max(...vals).toFixed(1)}s`;
            }
          }
        }
        opts.forEach((o) => o.classList.remove('ep-chosen', 'ep-correct', 'ep-wrong'));
        opts.forEach((o) => {
          if (o.dataset.correct === '1') o.classList.add('ep-correct');
        });
        if (optBtn.dataset.correct !== '1') {
          optBtn.classList.add('ep-wrong');
          if (!qEl.dataset.epMistakeRecorded && currentChapter && callbacks.onQuestionMistakes) {
            qEl.dataset.epMistakeRecorded = '1';
            const qIndex = Array.from(questionsEl.querySelectorAll('[data-ep-question]')).indexOf(qEl);
            const raw = currentBankItems[qIndex];
            if (raw) {
              callbacks.onQuestionMistakes([
                {
                  subjectId: currentChapter.subjectId,
                  chapterId: currentChapter.chapterId,
                  question: raw.question || raw.questionEn || '',
                  questionEn: raw.questionEn || raw.question || '',
                  options: raw.options || raw.optionsEn || [],
                  optionsEn: raw.optionsEn || raw.options || [],
                  correctIndex: Number(raw.correctIndex || 0),
                  explanation: raw.explanation || '',
                  explanationEn: raw.explanationEn || '',
                },
              ]);
            }
          }
        } else {
          delete qEl.dataset.epMistakeRecorded;
        }
        qEl.querySelector('[data-ep-explain]')?.classList.add('ep-show');
        updateAbhyasScore();
      }
    });

    renderSubjects();
  });
}


// ---------------------------------------------------------------------------
// Attempt history + Performance Analysis dashboard (shared by Board tests,
// chapter-wise practice and NEET/JEE timed mocks in both runtimes).
// ---------------------------------------------------------------------------

export interface AttemptRecord {
  id: string;
  ts: number;
  scope: 'board' | 'NEET' | 'JEE';
  source: 'chapterwise' | 'mock' | 'boardtest' | 'pyq';
  subject: string;
  subjectId?: string;
  chapterId?: number;
  chapterTitle: string;
  correct: boolean;
  attempted: boolean;
  timeSec?: number;
  topic?: string;
  batchId?: string;
  batchPct?: number;
}

const ATTEMPT_HISTORY_KEY = 'abhyasos_attempt_history_v1';

export function loadAttempts(): AttemptRecord[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(ATTEMPT_HISTORY_KEY) || '[]') as unknown;
    return Array.isArray(parsed) ? (parsed as AttemptRecord[]) : [];
  } catch {
    return [];
  }
}

export function recordAttempts(items: AttemptRecord[]): void {
  if (!items || items.length === 0) return;
  try {
    const all = [...loadAttempts(), ...items].slice(-800);
    localStorage.setItem(ATTEMPT_HISTORY_KEY, JSON.stringify(all));
  } catch {
    /* storage unavailable */
  }
}

export interface WeakChapterGroup {
  subject: string;
  subjectId?: string;
  chapterId?: number;
  label: string;
  total: number;
  correct: number;
  acc: number;
}

export function getWeakestChapterGroups(attempts: AttemptRecord[], scope: 'all' | 'NEET' | 'JEE' | 'board'): WeakChapterGroup[] {
  const filtered = (scope === 'all' ? attempts : attempts.filter((a) => a.scope === scope)).filter((a) => a.attempted);
  const map = new Map<string, WeakChapterGroup & { chapterTitle: string }>();
  for (const a of filtered) {
    const key = `${a.subjectId || a.subject}|${a.chapterId ?? a.chapterTitle}`;
    const g = map.get(key) || {
      subject: a.subject,
      subjectId: a.subjectId,
      chapterId: a.chapterId,
      label: a.chapterTitle,
      chapterTitle: a.chapterTitle,
      total: 0,
      correct: 0,
      acc: 0,
    };
    g.total += 1;
    if (a.correct) g.correct += 1;
    map.set(key, g);
  }
  return [...map.values()]
    .map((g) => ({ ...g, acc: g.total > 0 ? Math.round((g.correct / g.total) * 100) : 0 }))
    .sort((x, y) => x.acc - y.acc || y.total - x.total);
}

export function mergeAttempts(remote: AttemptRecord[]): number {
  if (!Array.isArray(remote) || remote.length === 0) return 0;
  const existing = loadAttempts();
  const byId = new Map(existing.map((a) => [a.id, a]));
  let added = 0;
  for (const item of remote) {
    if (!item || typeof item !== 'object' || !item.id || byId.has(item.id)) continue;
    byId.set(item.id, item);
    added += 1;
  }
  if (added > 0) {
    const merged = [...byId.values()].sort((a, b) => (a.ts || 0) - (b.ts || 0)).slice(-800);
    try {
      localStorage.setItem(ATTEMPT_HISTORY_KEY, JSON.stringify(merged));
    } catch {
      /* storage unavailable */
    }
  }
  return added;
}

export interface DualProgressSummary {
  boardPct: number;
  neetPct: number;
  jeePct: number;
  overallPct: number;
  weakest: Array<{ subject: string; chapter: string; acc: number }>;
  updatedAt: string;
}

export type ExamDateKey = 'board' | 'neet' | 'jee';
const EXAM_DATES_KEY = 'abhyasos_exam_dates_v1';

export function loadExamDates(): Record<ExamDateKey, string> {
  try {
    const parsed = JSON.parse(localStorage.getItem(EXAM_DATES_KEY) || '{}') as Record<string, unknown>;
    return {
      board: typeof parsed.board === 'string' ? parsed.board : '',
      neet: typeof parsed.neet === 'string' ? parsed.neet : '',
      jee: typeof parsed.jee === 'string' ? parsed.jee : '',
    };
  } catch {
    return { board: '', neet: '', jee: '' };
  }
}

export function saveExamDate(key: ExamDateKey, value: string): void {
  try {
    const cur = loadExamDates();
    cur[key] = value || '';
    localStorage.setItem(EXAM_DATES_KEY, JSON.stringify(cur));
  } catch {
    /* storage unavailable */
  }
}

export function daysLeftForDate(dateStr: string): number | null {
  if (!dateStr) return null;
  const t = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(t.getTime())) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.round((t.getTime() - now.getTime()) / 86400000);
}

export interface AnalysisRenderProps {
  isEn: boolean;
  scope: 'all' | 'NEET' | 'JEE' | 'board';
  attempts: AttemptRecord[];
  completedKeys?: string[];
  titleEn?: string;
  titleHi?: string;
}

interface AnalysisGroup {
  key: string;
  subject: string;
  subjectId?: string;
  chapterId?: number;
  label: string;
  total: number;
  correct: number;
  times: number[];
}

export function renderAnalysisDashboardHtml(props: AnalysisRenderProps): string {
  const { isEn, scope, attempts, completedKeys } = props;
  const L = (en: string, hi: string): string => (isEn ? en : hi);
  const title = props.titleEn || props.titleHi ? (isEn ? props.titleEn || '' : props.titleHi || '') : L('Performance Analysis', 'प्रदर्शन विश्लेषण');
  const filtered = scope === 'all' ? attempts : attempts.filter((a) => a.scope === scope);
  const attempted = filtered.filter((a) => a.attempted);
  const skippedCount = filtered.length - attempted.length;
  const wrap = (inner: string): string =>
    `${STYLE}<section class="ep-card" data-analysis-card aria-label="${esc(title)}">
      <span class="ep-badge" style="background:#0f766e;color:#fff">📊 ANALYSIS</span>
      <h3 class="ep-title">${esc(title)}</h3>
      ${inner}
    </section>`;
  if (attempted.length === 0) {
    return wrap(`<p class="ep-pattern">${esc(L('No attempts recorded yet for this section. Practise a chapter, give a mock, or take a board test — your analysis (heatmap, weakest chapters, speed and trends) will appear here automatically.', 'इस भाग के लिए अभी कोई attempt दर्ज नहीं है। किसी chapter की practice करें, mock दें, या board test लें — आपका analysis (heatmap, कमज़ोर chapters, speed व trends) यहाँ अपने आप बनेगा।'))}</p>`);
  }
  const correctCount = attempted.filter((a) => a.correct).length;
  const accuracy = Math.round((correctCount / attempted.length) * 100);
  const timed = attempted.filter((a) => typeof a.timeSec === 'number');
  const avgTime = timed.length ? timed.reduce((sum, a) => sum + (a.timeSec || 0), 0) / timed.length : null;

  const groupsMap = new Map<string, AnalysisGroup>();
  for (const a of attempted) {
    const key = `${a.subjectId || a.subject}|${a.chapterId ?? a.chapterTitle}`;
    const g = groupsMap.get(key) || {
      key,
      subject: a.subject,
      subjectId: a.subjectId,
      chapterId: a.chapterId,
      label: `${a.subject} · ${a.chapterTitle}`,
      total: 0,
      correct: 0,
      times: [] as number[],
    };
    g.total += 1;
    if (a.correct) g.correct += 1;
    if (typeof a.timeSec === 'number') g.times.push(a.timeSec);
    groupsMap.set(key, g);
  }
  const groups = [...groupsMap.values()];
  const accOf = (g: AnalysisGroup): number => (g.total > 0 ? Math.round((g.correct / g.total) * 100) : 0);
  const heatColor = (acc: number, total: number): string =>
    total < 3 ? '#f1f5f9;color:#64748b' : acc >= 70 ? '#dcfce7;color:#166534' : acc >= 50 ? '#fef3c7;color:#92400e' : '#fee2e2;color:#991b1b';
  const heatmapHtml = `<h4 class="ep-h4">${esc(L('Chapter mastery heatmap', 'Chapter mastery heatmap'))}</h4>
    <div style="display:flex;gap:5px;flex-wrap:wrap;margin:6px 0">${groups
      .slice()
      .sort((x, y) => x.subject.localeCompare(y.subject) || (x.chapterId || 0) - (y.chapterId || 0))
      .map((g) => {
        const acc = accOf(g);
        const inner = `${esc(g.label)} · ${acc}% (${g.total}Q)`;
        const style = `border:1.5px solid #e2e8f0;border-radius:10px;padding:5px 9px;font-size:11.5px;font-weight:800;cursor:pointer;${heatColor(acc, g.total)}`;
        return g.subjectId && g.chapterId
          ? `<button type="button" style="${style}" data-analysis-notes="${esc(g.subjectId)}|${g.chapterId}" title="${esc(g.label)}">${inner}</button>`
          : `<span style="${style}">${inner}</span>`;
      })
      .join('')}</div>`;

  const weakest = groups.filter((g) => g.total >= 3).sort((x, y) => accOf(x) - accOf(y)).slice(0, 8);
  const weakestHtml = weakest.length
    ? `<h4 class="ep-h4">${esc(L('Weakest chapters (revise these first)', 'सबसे कमज़ोर chapters (पहले इन्हें दोहराएँ)'))}</h4>${weakest
        .map((g) => {
          const acc = accOf(g);
          const btns = [
            g.subjectId && g.chapterId ? `<button type="button" class="ep-openbtn" data-analysis-notes="${esc(g.subjectId)}|${g.chapterId}" style="padding:4px 9px;font-size:11.5px">📚 ${esc(L('Notes', 'Notes'))}</button>` : '',
            g.subjectId ? `<button type="button" class="ep-openbtn" data-analysis-revision="${esc(g.subjectId)}" style="background:#fff;color:#0f172a;padding:4px 9px;font-size:11.5px">🔁 ${esc(L('Revise', 'Revision'))}</button>` : '',
          ].join(' ');
          return `<div style="padding:6px 0;border-bottom:1px solid #e2e8f0">
            <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:12.5px"><strong>${esc(g.label)}</strong><span>${acc}% · ${g.correct}/${g.total}</span></div>
            <div style="height:7px;background:#e2e8f0;border-radius:20px;overflow:hidden;margin:4px 0"><div style="height:100%;width:${acc}%;background:${acc >= 70 ? '#16a34a' : acc >= 50 ? '#f59e0b' : '#dc2626'}"></div></div>
            ${btns}
          </div>`;
        })
        .join('')}`
    : '';

  const topicMap = new Map<string, { total: number; wrong: number }>();
  for (const a of attempted) {
    if (!a.topic) continue;
    const t = topicMap.get(a.topic) || { total: 0, wrong: 0 };
    t.total += 1;
    if (!a.correct) t.wrong += 1;
    topicMap.set(a.topic, t);
  }
  const weakTopics = [...topicMap.entries()].filter(([, v]) => v.total >= 3).sort((x, y) => y[1].wrong - x[1].wrong).slice(0, 6);
  const topicsHtml = weakTopics.length
    ? `<h4 class="ep-h4">${esc(L('Weakest topics (most mistakes)', 'सबसे कमज़ोर topics (सबसे ज़्यादा गलतियाँ)'))}</h4><ul class="ep-ul">${weakTopics
        .map(([topic, v]) => `<li><strong>${esc(topic)}</strong> — ${v.wrong}/${v.total} ${L('wrong', 'गलत')}</li>`)
        .join('')}</ul>`
    : '';

  const subjGroups = new Map<string, { total: number; correct: number; times: number[] }>();
  for (const a of attempted) {
    const s = subjGroups.get(a.subject) || { total: 0, correct: 0, times: [] };
    s.total += 1;
    if (a.correct) s.correct += 1;
    if (typeof a.timeSec === 'number') s.times.push(a.timeSec);
    subjGroups.set(a.subject, s);
  }
  const quadrantHtml = `<h4 class="ep-h4">${esc(L('Speed vs accuracy (per subject)', 'Speed बनाम accuracy (प्रति subject)'))}</h4>${[...subjGroups.entries()]
    .map(([subject, s]) => {
      const acc = s.total ? Math.round((s.correct / s.total) * 100) : 0;
      const avg = s.times.length ? s.times.reduce((x, y) => x + y, 0) / s.times.length : null;
      let label: string;
      if (avg === null || avgTime === null) {
        label = acc >= 70 ? L('Strong (no time data)', 'Strong (time data नहीं)') : L('Concept gap (no time data)', 'Concept gap (time data नहीं)');
      } else if (avg <= avgTime && acc >= 70) label = L('⚡ Strong — fast & accurate', '⚡ Strong — तेज़ और सही');
      else if (avg <= avgTime) label = L('🎲 Careless — speed high, mistakes high', '🎲 Careless — speed ज़्यादा, गलतियाँ भी');
      else if (acc >= 70) label = L('🐢 Time-pressure — accurate but slow', '🐢 Time-pressure — सही लेकिन धीमा');
      else label = L('🧩 Concept gap — slow & weak', '🧩 Concept gap — धीमा और कमज़ोर');
      return `<div style="display:flex;justify-content:space-between;gap:8px;font-size:12.5px;padding:4px 0;border-bottom:1px solid #e2e8f0"><span><strong>${esc(subject)}</strong> · ${acc}%${avg !== null ? ` · ${L('avg', 'औसत')} ${avg.toFixed(1)}s/Q` : ''}</span><span>${esc(label)}</span></div>`;
    })
    .join('')}`;

  const wrongs = attempted.filter((a) => !a.correct);
  let careless = 0;
  let timePressure = 0;
  let conceptual = 0;
  for (const a of wrongs) {
    if (typeof a.timeSec === 'number' && a.timeSec < 10) careless += 1;
    else if (typeof a.timeSec === 'number' && a.timeSec > 120) timePressure += 1;
    else conceptual += 1;
  }
  const errorsHtml = `<h4 class="ep-h4">${esc(L('Error patterns (wrong answers)', 'Error patterns (गलत उत्तर)'))}</h4>
    <div style="font-size:12.5px;color:#334155;line-height:1.6">${esc(L(`Careless (answered in <10s): ${careless} · Concept gap: ${conceptual} · Time-pressure (>120s): ${timePressure}`, `Careless (<10s में उत्तर): ${careless} · Concept gap: ${conceptual} · Time-pressure (>120s): ${timePressure}`))}</div>`;

  const batchMap = new Map<string, { ts: number; pct: number }>();
  for (const a of filtered) {
    if (!a.batchId || typeof a.batchPct !== 'number') continue;
    const prev = batchMap.get(a.batchId);
    if (!prev || a.ts < prev.ts) batchMap.set(a.batchId, { ts: a.ts, pct: a.batchPct });
  }
  const batches = [...batchMap.values()].sort((x, y) => x.ts - y.ts);
  let trendHtml = '';
  if (batches.length >= 2) {
    const w = 260;
    const h = 56;
    const pts = batches
      .map((b, i) => `${((i * w) / Math.max(1, batches.length - 1)).toFixed(1)},${(52 - (Math.max(0, Math.min(100, b.pct)) / 100) * 48).toFixed(1)}`)
      .join(' ');
    trendHtml = `<h4 class="ep-h4">${esc(L('Mock score trend', 'Mock score trend'))}</h4>
      <svg viewBox="0 0 ${w} ${h}" style="width:100%;max-width:300px;height:auto" role="img" aria-label="${esc(L('Mock score trend', 'Mock score trend'))}">
        <polyline points="${pts}" fill="none" stroke="#7c3aed" stroke-width="2.5"></polyline>
        ${batches.map((b, i) => `<circle cx="${((i * w) / Math.max(1, batches.length - 1)).toFixed(1)}" cy="${(52 - (Math.max(0, Math.min(100, b.pct)) / 100) * 48).toFixed(1)}" r="3" fill="#7c3aed"></circle>`).join('')}
      </svg>
      <div style="font-size:11.5px;color:#64748b">${batches.length} ${L('mocks', 'mocks')} · ${L('first', 'पहला')}: ${batches[0].pct}% → ${L('latest', 'नवीनतम')}: ${batches[batches.length - 1].pct}%</div>`;
  } else if (batches.length === 1) {
    trendHtml = `<h4 class="ep-h4">${esc(L('Mock score trend', 'Mock score trend'))}</h4><p class="ep-pattern">${esc(L(`1 mock recorded (${batches[0].pct}%). Give 2+ mocks to see your trend line.`, `1 mock दर्ज है (${batches[0].pct}%)। Trend line के लिए 2+ mocks दें।`))}</p>`;
  }

  let predictionHtml = '';
  {
    const rangeText = (lo: number, hi: number): string => `${Math.max(0, Math.round(lo))}–${Math.min(100, Math.round(hi))}%`;
    if (batches.length >= 2) {
      const vals = batches.map((b) => b.pct);
      const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
      const sd = Math.sqrt(vals.reduce((a, b) => a + (b - mean) * (b - mean), 0) / vals.length);
      const spread = Math.max(5, sd);
      predictionHtml = `<h4 class="ep-h4">${esc(L('🔮 Score prediction (estimate)', '🔮 Score prediction (अनुमान)'))}</h4><div style="font-size:13px;color:#334155">~<strong>${esc(rangeText(mean - spread, mean + spread))}</strong> · ${esc(L(`based on last ${batches.length} mocks (avg ${Math.round(mean)}%)`, `पिछले ${batches.length} mocks पर आधारित (औसत ${Math.round(mean)}%)`))} · ${esc(L('Estimate only — not a guarantee.', 'केवल अनुमान — गारंटी नहीं।'))}</div>`;
    } else if (batches.length === 1) {
      const pct = batches[0].pct;
      predictionHtml = `<h4 class="ep-h4">${esc(L('🔮 Score prediction (estimate)', '🔮 Score prediction (अनुमान)'))}</h4><div style="font-size:13px;color:#334155">~<strong>${esc(rangeText(pct - 10, pct + 10))}</strong> · ${esc(L('based on your last mock', 'आपके पिछले mock पर आधारित'))} · ${esc(L('Estimate only — not a guarantee.', 'केवल अनुमान — गारंटी नहीं।'))}</div>`;
    } else if (attempted.length >= 10) {
      predictionHtml = `<h4 class="ep-h4">${esc(L('🔮 Score prediction (estimate)', '🔮 Score prediction (अनुमान)'))}</h4><div style="font-size:13px;color:#334155">~<strong>${esc(rangeText(accuracy - 10, accuracy + 10))}</strong> · ${esc(L('based on practice accuracy — give mocks for a trend-based estimate', 'practice accuracy पर आधारित — trend आधारित अनुमान के लिए mocks दें'))} · ${esc(L('Estimate only — not a guarantee.', 'केवल अनुमान — गारंटी नहीं।'))}</div>`;
    }
  }

  let falseHtml = '';
  if (completedKeys && completedKeys.length) {
    const doneSet = new Set(completedKeys);
    const alerts = groups.filter(
      (g) => g.subjectId && g.chapterId && g.total >= 5 && accOf(g) < 50 && doneSet.has(`${g.subjectId}:${g.chapterId}`),
    );
    if (alerts.length) {
      falseHtml = `<h4 class="ep-h4" style="color:#b91c1c">${esc(L('⚠ Marked done, but accuracy is low', '⚠ पूर्ण चिह्नित, लेकिन accuracy कम है'))}</h4>${alerts
        .map(
          (g) =>
            `<div style="background:#fef2f2;border:1px solid #fecaca;border-radius:10px;padding:8px;margin:5px 0;font-size:12.5px"><strong>${esc(g.label)}</strong> — ${accOf(g)}% (${g.correct}/${g.total}) ${g.subjectId ? `<button type="button" class="ep-openbtn" data-analysis-revision="${esc(g.subjectId)}" style="background:#fff;color:#0f172a;padding:3px 8px;font-size:11px">🔁 ${esc(L('Revise now', 'अभी revise करें'))}</button>` : ''}</div>`,
        )
        .join('')}`;
    }
  }

  const kpiHtml = `<div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0">
    <div style="flex:1;min-width:100px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:9px;text-align:center"><div style="font-size:20px;font-weight:900">${attempted.length}</div><div style="font-size:11px;color:#64748b">${L('attempted', 'प्रयास')}</div></div>
    <div style="flex:1;min-width:100px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:9px;text-align:center"><div style="font-size:20px;font-weight:900">${accuracy}%</div><div style="font-size:11px;color:#64748b">${L('accuracy', 'सटीकता')}</div></div>
    <div style="flex:1;min-width:100px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:9px;text-align:center"><div style="font-size:20px;font-weight:900">${avgTime !== null ? avgTime.toFixed(1) + 's' : '—'}</div><div style="font-size:11px;color:#64748b">${L('avg time/Q', 'औसत समय/प्र.)')}</div></div>
    <div style="flex:1;min-width:100px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:9px;text-align:center"><div style="font-size:20px;font-weight:900">${skippedCount}</div><div style="font-size:11px;color:#64748b">${L('skipped', 'छोड़े')}</div></div>
  </div>`;

  return wrap(`${kpiHtml}${heatmapHtml}${weakestHtml}${topicsHtml}${quadrantHtml}${errorsHtml}${trendHtml}${predictionHtml}${falseHtml}`);
}

// ---------------------------------------------------------------------------
// Question Report (har question par shaq report karne ka system)
// Button har question card par hota hai; modal mein reason select + detail
// likhne + sahi jawab batane ka option hai. Report pehle device par save
// hoti hai (localStorage queue), phir runtime callback se Firebase par
// jati hai (main: masterFirebase, portal: bridge upsert).
// ---------------------------------------------------------------------------

export type QuestionReportStatus = 'open' | 'reviewing' | 'resolved' | 'dismissed';

export interface QuestionReport {
  id: string;
  ts: number;
  subject: string;
  subjectId?: string;
  chapter: string;
  chapterId?: number;
  qtype: string;
  questionText: string;
  reason: 'wrong-answer' | 'wrong-question' | 'out-of-syllabus' | 'typo' | 'diagram-issue' | 'difficulty' | 'other';
  details: string;
  expectedAnswer: string;
  reporterName: string;
  status?: QuestionReportStatus;
  adminNote?: string;
}

const QUESTION_REPORTS_KEY = 'abhyasos_question_reports_v1';

export function saveQuestionReportLocal(report: QuestionReport): void {
  try {
    const existing = JSON.parse(localStorage.getItem(QUESTION_REPORTS_KEY) || '[]') as QuestionReport[];
    const next = [report, ...(Array.isArray(existing) ? existing : [])].slice(0, 100);
    localStorage.setItem(QUESTION_REPORTS_KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable */
  }
}

export function loadQuestionReportsLocal(): QuestionReport[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(QUESTION_REPORTS_KEY) || '[]') as unknown;
    return Array.isArray(parsed) ? (parsed as QuestionReport[]) : [];
  } catch {
    return [];
  }
}

export function renderQuestionReportModalHtml(isEn: boolean): string {
  const reasonOptions: Array<{ v: QuestionReport['reason']; en: string; hi: string }> = [
    { v: 'wrong-answer', en: 'Wrong answer key (गलत उत्तर)', hi: 'गलत उत्तर कुंजी (Wrong answer)' },
    { v: 'wrong-question', en: 'Question/statement is wrong (प्रश्न गलत है)', hi: 'प्रश्न/कथन गलत है (Wrong question)' },
    { v: 'out-of-syllabus', en: 'Out of current syllabus (syllabus से बाहर)', hi: 'वर्तमान syllabus से बाहर (Out of syllabus)' },
    { v: 'typo', en: 'Typo / spelling / formatting', hi: 'टाइपो / वर्तनी / formatting' },
    { v: 'diagram-issue', en: 'Diagram issue (चित्र समस्या)', hi: 'चित्र समस्या (Diagram issue)' },
    { v: 'difficulty', en: 'Level is wrong (too easy/hard)', hi: 'Level गलत है (बहुत आसान/कठिन)' },
    { v: 'other', en: 'Other (अन्य)', hi: 'अन्य (Other)' },
  ];
  return `<div data-report-modal style="display:none;position:fixed;inset:0;background:rgba(2,6,23,.55);z-index:9999;align-items:center;justify-content:center;padding:14px" role="dialog" aria-modal="true">
    <div style="background:#fff;border-radius:16px;max-width:540px;width:100%;max-height:90vh;overflow:auto;padding:16px;color:#0f172a;box-shadow:0 20px 50px rgba(0,0,0,.35)">
      <h3 style="margin:0 0 8px;font-size:16px">🚩 ${isEn ? 'Report this question' : 'इस प्रश्न की रिपोर्ट करें'}</h3>
      <div data-report-snapshot style="background:#f8fafc;border:1px dashed #cbd5e1;border-radius:10px;padding:8px;font-size:12.5px;max-height:110px;overflow:auto;white-space:pre-wrap"></div>
      <label style="display:block;font-weight:800;font-size:12.5px;margin:12px 0 4px">${isEn ? 'Reason (required)' : 'कारण चुनें (आवश्यक)'}</label>
      <select data-report-reason class="ep-select" style="width:100%">
        <option value="">— ${isEn ? 'Select reason' : 'कारण चुनें'} —</option>
        ${reasonOptions.map((o) => `<option value="${o.v}">${esc(isEn ? o.en : o.hi)}</option>`).join('')}
      </select>
      <label style="display:block;font-weight:800;font-size:12.5px;margin:12px 0 4px">${isEn ? 'What is doubtful? (required)' : 'शक क्या है? विस्तार से लिखें (आवश्यक)'}</label>
      <textarea data-report-details rows="3" style="width:100%;border:1.5px solid #cbd5e1;border-radius:10px;padding:8px;font-size:13px" placeholder="${esc(isEn ? 'e.g. Answer key says B, but NCERT line says C...' : 'जैसे: उत्तर कुंजी B कहती है, लेकिन NCERT पंक्ति C कहती है...')}"></textarea>
      <label style="display:block;font-weight:800;font-size:12.5px;margin:12px 0 4px">${isEn ? 'Correct answer should be (optional)' : 'सही उत्तर क्या होना चाहिए? (optional)'}</label>
      <input data-report-expected type="text" style="width:100%;border:1.5px solid #cbd5e1;border-radius:10px;padding:8px;font-size:13px" placeholder="${esc(isEn ? 'e.g. Option C' : 'जैसे: विकल्प C')}">
      <label style="display:block;font-weight:800;font-size:12.5px;margin:12px 0 4px">${isEn ? 'Your name (optional)' : 'आपका नाम (optional)'}</label>
      <input data-report-name type="text" style="width:100%;border:1.5px solid #cbd5e1;border-radius:10px;padding:8px;font-size:13px">
      <div data-report-status style="font-weight:800;font-size:12.5px;margin-top:8px;min-height:16px"></div>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px">
        <button type="button" class="btn btn-sm" data-report-cancel>${isEn ? 'Cancel' : 'रद्द करें'}</button>
        <button type="button" class="btn btn-primary btn-sm" data-report-submit style="background:#dc2626;border-color:#dc2626">🚩 ${isEn ? 'Submit Report' : 'Report भेजें'}</button>
      </div>
    </div>
  </div>`;
}

export interface OpenReportContext {
  subject?: string;
  subjectId?: string;
  chapter?: string;
  chapterId?: number;
  qtype?: string;
  questionText: string;
}

export function openQuestionReportModal(doc: ParentNode, ctx: OpenReportContext): void {
  const modal = doc.querySelector<HTMLElement>('[data-report-modal]');
  if (!modal) return;
  modal.dataset.reportSubject = ctx.subject || '';
  modal.dataset.reportSubjectId = ctx.subjectId || '';
  modal.dataset.reportChapter = ctx.chapter || '';
  modal.dataset.reportChapterId = ctx.chapterId ? String(ctx.chapterId) : '';
  modal.dataset.reportQtype = ctx.qtype || 'mcq';
  const snap = modal.querySelector<HTMLElement>('[data-report-snapshot]');
  if (snap) snap.textContent = String(ctx.questionText || '').slice(0, 600);
  const status = modal.querySelector<HTMLElement>('[data-report-status]');
  if (status) status.textContent = '';
  modal.style.display = 'flex';
}

export function closeQuestionReportModal(doc: ParentNode): void {
  const modal = doc.querySelector<HTMLElement>('[data-report-modal]');
  if (modal) modal.style.display = 'none';
}

// Delegated report handling (bound once per page on document.body).
export function bindQuestionReportEvents(callbacks: ExamPackBindCallbacks = {}): void {
  const body = document.body;
  if (!body || body.dataset.reportBound) return;
  body.dataset.reportBound = '1';
  document.addEventListener('click', (ev) => {
    const target = ev.target as HTMLElement;
    const btn = target.closest<HTMLElement>('[data-report-btn]');
    if (btn) {
      ev.preventDefault();
      const card = btn.closest<HTMLElement>('[data-ep-question], [data-fc-card], .fc-swipe-card-shell, .fc-card');
      const qtext =
        (btn.dataset.reportQtext ? decodeURIComponent(btn.dataset.reportQtext) : '') ||
        card?.querySelector('.ep-qtext, .fc-body')?.textContent?.trim() ||
        card?.textContent?.trim().slice(0, 300) ||
        '';
      openQuestionReportModal(document, {
        subject: btn.dataset.reportSubject || card?.dataset.reportSubject || '',
        subjectId: btn.dataset.reportSubjectId || '',
        chapter: btn.dataset.reportChapter || card?.dataset.reportChapter || '',
        chapterId: Number(btn.dataset.reportChapterId || card?.dataset.reportChapterId || 0) || undefined,
        qtype: btn.dataset.reportQtype || 'mcq',
        questionText: qtext,
      });
      return;
    }
    if (target.closest('[data-report-cancel]')) {
      closeQuestionReportModal(document);
      return;
    }
    const submitBtn = target.closest<HTMLElement>('[data-report-submit]');
    if (submitBtn) {
      const modal = submitBtn.closest<HTMLElement>('[data-report-modal]');
      if (!modal) return;
      const reason = (modal.querySelector<HTMLSelectElement>('[data-report-reason]')?.value || '') as QuestionReport['reason'];
      const details = (modal.querySelector<HTMLTextAreaElement>('[data-report-details]')?.value || '').trim();
      const status = modal.querySelector<HTMLElement>('[data-report-status]');
      if (!reason || details.length < 3) {
        if (status) {
          status.style.color = '#dc2626';
          status.textContent = '⚠ Reason chunein aur detail likhein (kam se kam kuch shabd).';
        }
        return;
      }
      const report: QuestionReport = {
        id: `qr-${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
        ts: Date.now(),
        subject: modal.dataset.reportSubject || '',
        subjectId: modal.dataset.reportSubjectId || undefined,
        chapter: modal.dataset.reportChapter || '',
        chapterId: modal.dataset.reportChapterId ? Number(modal.dataset.reportChapterId) : undefined,
        qtype: modal.dataset.reportQtype || 'mcq',
        questionText: modal.querySelector('[data-report-snapshot]')?.textContent?.trim().slice(0, 600) || '',
        reason,
        details,
        expectedAnswer: (modal.querySelector<HTMLInputElement>('[data-report-expected]')?.value || '').trim(),
        reporterName: (modal.querySelector<HTMLInputElement>('[data-report-name]')?.value || '').trim(),
      };
      saveQuestionReportLocal(report);
      try {
        callbacks.onSubmitReport?.(report);
      } catch {
        /* local save already done */
      }
      if (status) {
        status.style.color = '#16a34a';
        status.textContent = '✓ Shukriya! Report save ho gayi. Admin team isey dekhegi.';
      }
      const det = modal.querySelector<HTMLTextAreaElement>('[data-report-details]');
      if (det) det.value = '';
      window.setTimeout(() => closeQuestionReportModal(document), 1200);
    }
  });
}


// ---------------------------------------------------------------------------
// Team Test (group exam) — merged Online Room + Offline Code design.
//  - Online (net hai): short 6-char room code, Firebase room doc, lobby
//    polling, synced start, auto results. Transport is runtime-provided
//    (web: masterFirebase; portal: native bridge / offline fallback).
//  - Offline (net nahi): long code encodes the whole config + seed with a
//    checksum; joining student decodes locally — same questions because
//    banks are bundled in the app. Result comes back as a result code.
// The same hub UI works for Board, NEET, JEE and competitive presets.
// ---------------------------------------------------------------------------

export interface TeamRoomMember {
  name: string;
  classLevel?: string;
  joinedAt: number;
  result?: { name: string; score: number; correct: number; wrong: number; skipped: number; total: number; timeSec: number };
}

export interface TeamTestConfig {
  v: 1;
  exam: 'board' | 'NEET' | 'JEE' | 'competitive';
  classLevel: string;
  subject: string; // 'ALL' or subject display name (NEET/JEE) / subjectId (board)
  subjectId?: string;
  level: string; // all | easy | normal | hard
  count: number;
  countMode: string; // full | 45 | 30 | 10
  durationSec: number;
  seed: number;
  maxMembers: number;
  hostName: string;
}

export interface TeamRoom extends TeamTestConfig {
  code: string;
  /** Auth uid of the host who created the room (rules: only host controls lifecycle/config). Legacy rooms may lack it. */
  hostUid?: string;
  /** Per-member submitted results mirrored at top level for the leaderboard view. */
  results?: Record<string, TeamRoomMember['result']>;
  status: 'lobby' | 'live' | 'finished';
  startAt?: number;
  createdAt: number;
  expiresAt: number;
  members: Record<string, TeamRoomMember>;
}

export interface TeamTransport {
  userName: () => string;
  userClass: () => string;
  userId: () => string;
  createRoom: (_room: TeamRoom) => Promise<boolean>;
  fetchRoom: (_code: string) => Promise<TeamRoom | null>;
  updateRoom: (_code: string, _partial: Partial<TeamRoom>) => Promise<boolean>;
  submitResult: (_code: string, _uid: string, _result: NonNullable<TeamRoomMember['result']>) => Promise<boolean>;
}

const TEAM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function teamMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function rand() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function teamSeededShuffle<T>(arr: T[], rng: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function teamChecksum(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i += 1) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return (h % 1296).toString(36).toUpperCase().padStart(2, '0');
}

function teamB64Encode(text: string): string {
  return btoa(unescape(encodeURIComponent(text))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function teamB64Decode(s: string): string {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const pad = (4 - (b64.length % 4)) % 4;
  return decodeURIComponent(escape(atob(b64 + '='.repeat(pad))));
}

export function makeTeamShortCode(exam: string, classLevel: string): string {
  const examLetter = exam === 'NEET' ? 'N' : exam === 'JEE' ? 'J' : exam === 'board' ? 'B' : 'C';
  const cls = String(classLevel || '').replace(/[^0-9]/g, '') || '12';
  let suffix = '';
  const buf = new Uint32Array(6);
  try {
    crypto.getRandomValues(buf);
  } catch {
    for (let i = 0; i < 6; i += 1) buf[i] = Math.floor(Math.random() * 4294967295);
  }
  for (let i = 0; i < 6; i += 1) suffix += TEAM_CODE_ALPHABET[buf[i] % TEAM_CODE_ALPHABET.length];
  return `${cls}${examLetter}-${suffix}`;
}

export function encodeTeamCode(config: TeamTestConfig): string {
  const payload = teamB64Encode(JSON.stringify(config));
  return `T1.${payload}.${teamChecksum(payload)}`;
}

export function decodeTeamCode(code: string): TeamTestConfig | null {
  try {
    const clean = String(code || '').trim().replace(/\s+/g, '');
    if (!clean.startsWith('T1.')) return null;
    const parts = clean.split('.');
    if (parts.length !== 3) return null;
    if (teamChecksum(parts[1]) !== parts[2].toUpperCase()) return null;
    const obj = JSON.parse(teamB64Decode(parts[1])) as TeamTestConfig;
    if (!obj || typeof obj !== 'object' || !obj.exam || !obj.classLevel || typeof obj.seed !== 'number') return null;
    return obj;
  } catch {
    return null;
  }
}

export function encodeTeamResultCode(r: { n: string; s: number; c: number; w: number; t: number; tm: number }): string {
  const payload = teamB64Encode(JSON.stringify(r));
  return `R1.${payload}.${teamChecksum(payload)}`;
}

export function decodeTeamResultCode(code: string): { n: string; s: number; c: number; w: number; t: number; tm: number } | null {
  try {
    const clean = String(code || '').trim().replace(/\s+/g, '');
    if (!clean.startsWith('R1.')) return null;
    const parts = clean.split('.');
    if (parts.length !== 3 || teamChecksum(parts[1]) !== parts[2].toUpperCase()) return null;
    const obj = JSON.parse(teamB64Decode(parts[1])) as { n: string; s: number; c: number; w: number; t: number; tm: number };
    if (!obj || typeof obj.s !== 'number') return null;
    return obj;
  } catch {
    return null;
  }
}

const TEAM_BOARD_SUBJECTS = ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'English', 'Hindi'] as const;

function teamBoardSubjectId(subjectName: string, classLevel: string): string {
  const base = subjectName.toLowerCase();
  const cls = String(classLevel || '').replace(/[^0-9]/g, '');
  if (cls === '12') return base;
  if (cls === '11') return `${base}cb11`;
  return `${base}${cls || '12'}`;
}

function teamSubjectOptions(exam: string, classLevel: string): Array<{ value: string; label: string }> {
  if (exam === 'NEET') {
    return [
      { value: 'ALL', label: 'All Subjects (Full Pattern)' },
      { value: 'Physics', label: 'Physics' },
      { value: 'Chemistry', label: 'Chemistry' },
      { value: 'Biology', label: 'Biology' },
    ];
  }
  if (exam === 'JEE') {
    return [
      { value: 'ALL', label: 'All Subjects (Full Pattern)' },
      { value: 'Physics', label: 'Physics' },
      { value: 'Chemistry', label: 'Chemistry' },
      { value: 'Mathematics', label: 'Mathematics' },
    ];
  }
  return TEAM_BOARD_SUBJECTS.map((name) => ({ value: teamBoardSubjectId(name, classLevel), label: name }));
}

export function renderTeamTestHubHtml(opts: { isEn: boolean; presetExam?: string }): string {
  const { isEn, presetExam } = opts;
  const examOpt = (v: string, en: string, hi: string): string =>
    `<option value="${v}" ${presetExam === v ? 'selected' : ''}>${esc(isEn ? en : hi)}</option>`;
  const classOpts = [6, 7, 8, 9, 10, 11, 12]
    .map((c) => `<option value="${c}" ${c === 12 ? 'selected' : ''}>${isEn ? `Class ${c}` : `कक्षा ${c}`}</option>`)
    .join('');
  return `<div data-team-wrap data-lang="${isEn ? 'en' : 'hi'}" style="border:2px solid #7c3aed;background:#faf5ff;border-radius:16px;padding:14px;margin:14px 0;color:#0f172a">
    <span class="ep-badge" style="background:#7c3aed;color:#fff">👥 TEAM TEST</span>
    <h3 class="ep-title">${isEn ? 'Team Test — give the exam together with your friend' : 'Team Test — दोस्त के साथ एक साथ exam दें'}</h3>
    <p class="ep-pattern">${isEn
      ? 'No link needed: create a test and share the code (text) with your friend. With internet it runs as a live room (lobby + synced start); without internet the offline code does the same job. Works for Board, NEET, JEE and competitive exams.'
      : 'Link की ज़रूरत नहीं: test बनाओ और code (text) दोस्त को भेजो। Net है तो live room (lobby + synced start) चलेगा; net नहीं है तो offline code वही काम करेगा। Board, NEET, JEE और competitive सभी में चलेगा।'}</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:end">
      <label style="font-size:12px;font-weight:800">${isEn ? 'Exam' : 'परीक्षा'}<br>
        <select class="ep-select" data-team-exam>
          ${examOpt('board', 'Board', 'बोर्ड')}
          ${examOpt('NEET', 'NEET (UG)', 'NEET (UG)')}
          ${examOpt('JEE', 'JEE (Main)', 'JEE (Main)')}
          ${examOpt('competitive', 'Competitive / Foundation', 'प्रतियोगी / Foundation')}
        </select></label>
      <label style="font-size:12px;font-weight:800">${isEn ? 'Class' : 'कक्षा'}<br>
        <select class="ep-select" data-team-class>${classOpts}</select></label>
      <label style="font-size:12px;font-weight:800">${isEn ? 'Subject / Pattern' : 'Subject / Pattern'}<br>
        <select class="ep-select" data-team-subject></select></label>
      <label style="font-size:12px;font-weight:800">${isEn ? 'Level' : 'Level'}<br>
        <select class="ep-select" data-team-level>
          <option value="all">${isEn ? 'All levels' : 'सभी levels'}</option>
          <option value="easy">${isEn ? 'Easy' : 'आसान'}</option>
          <option value="normal">${isEn ? 'Normal' : 'सामान्य'}</option>
          <option value="hard">${isEn ? 'Hard' : 'कठिन'}</option>
        </select></label>
      <label style="font-size:12px;font-weight:800">${isEn ? 'Questions' : 'प्रश्न'}<br>
        <select class="ep-select" data-team-count>
          <option value="full">${isEn ? 'Full pattern' : 'Full pattern'}</option>
          <option value="45">45</option>
          <option value="30" selected>30</option>
          <option value="10">10</option>
        </select></label>
      <label style="font-size:12px;font-weight:800">${isEn ? 'Team size' : 'Team size'}<br>
        <select class="ep-select" data-team-size>
          <option value="2">2</option>
          <option value="3">3</option>
          <option value="4" selected>4</option>
          <option value="6">6</option>
        </select></label>
      <button type="button" class="ep-openbtn" data-team-create style="background:#7c3aed;border-color:#7c3aed">👥 ${isEn ? 'Create Team Test' : 'Team Test बनाएँ'}</button>
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:end;margin-top:10px">
      <label style="font-size:12px;font-weight:800;flex:1;min-width:220px">${isEn ? 'Join with a code' : 'Code डालकर join करें'}<br>
        <input type="text" data-team-join-code class="ep-select" style="width:100%" placeholder="12N-XXXXXX  ${isEn ? 'or paste offline code' : 'या offline code paste करें'}"></label>
      <button type="button" class="ep-openbtn" data-team-join style="background:#fff;color:#0f172a">${isEn ? 'Join' : 'Join करें'}</button>
    </div>
    <div data-team-status style="margin-top:10px;font-size:13px;color:#334155"></div>
    <div data-team-mock-area style="display:none;margin-top:10px">
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between">
        <span class="ep-timer" data-team-timer>0:00</span>
        <span class="ep-score" data-team-progress></span>
        <button type="button" class="ep-openbtn" data-team-submit style="background:#dc2626;border-color:#dc2626">${isEn ? 'Submit' : 'Submit करें'}</button>
      </div>
      <div data-team-palette style="display:flex;gap:4px;flex-wrap:wrap;margin:8px 0"></div>
      <div data-team-question></div>
      <div style="display:flex;gap:8px;margin-top:8px">
        <button type="button" class="btn btn-sm" data-team-prev>◀ ${isEn ? 'Prev' : 'पिछला'}</button>
        <button type="button" class="btn btn-primary btn-sm" data-team-next>${isEn ? 'Next' : 'अगला'} ▶</button>
      </div>
    </div>
    <div data-team-result style="display:none;margin-top:10px;border:1.5px solid #7c3aed;background:#fff;border-radius:12px;padding:12px"></div>
    <div data-team-offline-box style="display:none;margin-top:10px">
      <label style="font-size:12px;font-weight:800">${isEn ? 'Paste a friend\u2019s result code to build the team total' : 'दोस्त का result code यहाँ paste करें (team total के लिए)'}</label>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px">
        <input type="text" data-team-result-input class="ep-select" style="flex:1;min-width:220px" placeholder="R1....">
        <button type="button" class="ep-openbtn" data-team-result-add style="background:#fff;color:#0f172a">${isEn ? 'Add result' : 'Result जोड़ें'}</button>
      </div>
      <div data-team-offline-results style="font-size:12.5px;color:#334155;margin-top:6px"></div>
    </div>
  </div>`;
}

interface TeamPoolItem {
  subject: string;
  subjectId: string;
  chapterId: number;
  chapterLabel: string;
  raw: AbhyasBankQuestion;
}

function teamLevelOfBankItem(item: AbhyasBankQuestion & { difficulty?: string; layer?: number }): string {
  const l = String(item.level || '').toLowerCase();
  if (l === 'easy' || l === 'normal' || l === 'hard') return l;
  const q = String(item.questionEn || item.question || '');
  if (/^which statement about/i.test(q)) return 'easy';
  const d = String(item.difficulty || '').toLowerCase();
  const layer = Number((item as { layer?: number }).layer || 0);
  if (d === 'easy' || layer === 1) return 'easy';
  if (d === 'hard' || layer === 4) return 'hard';
  if (d === 'vvi' || layer === 3) return 'hard';
  return 'normal';
}

async function fetchEdgeJsonPortalSafe<T>(relPath: string): Promise<T | null> {
  const clean = relPath.replace(/^\.\//, '').replace(/^\/+/, '');
  const fullRel = clean.startsWith('notes_data/') ? clean : `notes_data/${clean}`;
  // Defaults must match cloudflareContentService DEFAULT_WORKER_API_URL /
  // DEFAULT_R2_PUBLIC_URL (single source of truth, docs/ARCHITECTURE-CONTRACT.md).
  // Kept as literals: this file also bundles into the Android portal, which
  // must not pull in the Firebase-backed content service. Runtime config in
  // localStorage/Firestore `app_config/content_cdn` overrides these.
  let workerBase = 'https://abhyasos.dpdns.org/api/content';
  let r2Base = 'https://abhyasos.dpdns.org/r2';
  let enabled = true;
  let ttlMs = 168 * 3600 * 1000;
  try {
    const rawCfg =
      localStorage.getItem('abhyasos_content_cdn_v1') ||
      localStorage.getItem('abhyasos.contentCdnConfig.v1');
    if (rawCfg) {
      const parsed = JSON.parse(rawCfg) as {
        enabled?: boolean;
        enableEdgeCache?: boolean;
        workerApiUrl?: string;
        workerApiBaseUrl?: string;
        r2PublicUrl?: string;
        r2PublicBaseUrl?: string;
        cacheTtlHours?: number;
      };
      if (parsed.enabled === false || parsed.enableEdgeCache === false) enabled = false;
      const w = String(parsed.workerApiUrl || parsed.workerApiBaseUrl || '').trim().replace(/\/+$/, '');
      if (/^https:\/\//i.test(w)) workerBase = w;
      const r = String(parsed.r2PublicUrl || parsed.r2PublicBaseUrl || '').trim().replace(/\/+$/, '');
      if (/^https:\/\//i.test(r)) r2Base = r;
      if (parsed.cacheTtlHours) {
        ttlMs = Math.max(1, Math.min(720, Number(parsed.cacheTtlHours))) * 3600 * 1000;
      }
    }
  } catch {
    // ignore
  }
  const urls: string[] = [];
  if (enabled) {
    if (workerBase) urls.push(`${workerBase}/${fullRel}`);
    if (r2Base) urls.push(`${r2Base}/${fullRel}`);
  }
  urls.push(`./${fullRel}`);
  for (const url of urls) {
    try {
      const cache = typeof caches !== 'undefined' ? await caches.open('abhyasos-edge-content-v1').catch(() => null) : null;
      if (cache) {
        const hit = await cache.match(url).catch(() => null);
        if (hit && hit.ok) {
          const cachedAt = Number(hit.headers.get('X-Abhyas-Cached-At') || 0);
          if (cachedAt && Date.now() - cachedAt <= ttlMs) {
            return (await hit.json()) as T;
          }
        }
      }
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 8000) : null;
      let res: Response;
      try {
        res = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
      } finally {
        if (timer) clearTimeout(timer);
      }
      if (!res.ok) continue;
      const data = (await res.json()) as T;
      if (cache) {
        const cachedResp = new Response(JSON.stringify(data), {
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'X-Abhyas-Cached-At': String(Date.now()),
          },
        });
        void cache.put(url, cachedResp).catch(() => undefined);
      }
      return data;
    } catch {
      // try next url
    }
  }
  return null;
}

async function buildTeamPool(config: TeamTestConfig): Promise<TeamPoolItem[]> {
  const pool: TeamPoolItem[] = [];
  if (config.exam === 'NEET' || config.exam === 'JEE') {
    const exam = config.exam;
    const data = await loadAbhyasChapterData(exam);
    const fullSpec: Record<string, number> =
      exam === 'NEET' ? { Physics: 45, Chemistry: 45, Biology: 90 } : { Physics: 25, Chemistry: 25, Mathematics: 25 };
    const subjects = config.subject === 'ALL' ? Object.keys(fullSpec) : [config.subject];
    const totalWanted = config.countMode === 'full' ? Object.values(fullSpec).reduce((a, b) => a + b, 0) : config.count;
    for (const subject of subjects) {
      const ratio = fullSpec[subject] ? fullSpec[subject] / Object.values(fullSpec).reduce((a, b) => a + b, 0) : 1 / subjects.length;
      const want = config.subject === 'ALL' && config.countMode !== 'full' ? Math.max(1, Math.round(totalWanted * ratio)) : config.countMode === 'full' ? fullSpec[subject] || totalWanted : totalWanted;
      const chapters = (data.get(subject) || []).filter((c) => c.status === 'current');
      const flat: TeamPoolItem[] = [];
      for (const ch of chapters) {
        for (const raw of ch.questions) {
          if (config.level !== 'all' && teamLevelOfBankItem(raw) !== config.level) continue;
          flat.push({ subject, subjectId: ch.subjectId, chapterId: ch.chapterId, chapterLabel: `${ch.classLabel} · ${ch.titleEn}`, raw });
        }
      }
      // seeded shuffle (same seed => same questions/order on every phone)
      const seeded = teamSeededShuffle(flat, teamMulberry32(config.seed + hashStrForTeam(subject)));
      pool.push(...seeded.slice(0, want));
    }
    return pool;
  }
  // Board / Competitive: single subject from bundled practice bank
  const subjectId = config.subjectId || '';
  if (!subjectId) return pool;
  let mcqs: AbhyasBankQuestion[] = [];
  try {
    const bank = await fetchEdgeJsonPortalSafe<{ mcqs?: AbhyasBankQuestion[] }>(`practice_bank/${subjectId}.json`);
    if (bank) {
      mcqs = Array.isArray(bank.mcqs) ? bank.mcqs : [];
    }
  } catch {
    return pool;
  }
  const filtered = mcqs.filter((raw) => config.level === 'all' || teamLevelOfBankItem(raw) === config.level);
  const seeded = teamSeededShuffle(filtered, teamMulberry32(config.seed));
  for (const raw of seeded.slice(0, config.count)) {
    pool.push({
      subject: config.subject,
      subjectId,
      chapterId: Number(raw.chapterId || 0),
      chapterLabel: String((raw as { chapterTitleEn?: string }).chapterTitleEn || (raw as { chapterTitle?: string }).chapterTitle || ''),
      raw,
    });
  }
  return pool;
}

function hashStrForTeam(s: string): number {
  let h = 5381;
  for (let i = 0; i < s.length; i += 1) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h;
}

function initTeamTestHub(doc: ParentNode, callbacks: ExamPackBindCallbacks): void {
  doc.querySelectorAll<HTMLElement>('[data-team-wrap]').forEach((wrap) => {
    if (wrap.dataset.teamBound) return;
    wrap.dataset.teamBound = '1';
    const isEn = wrap.dataset.lang === 'en';
    const transport = callbacks.teamTransport;
    const examSel = wrap.querySelector<HTMLSelectElement>('[data-team-exam]');
    const classSel = wrap.querySelector<HTMLSelectElement>('[data-team-class]');
    const subjectSel = wrap.querySelector<HTMLSelectElement>('[data-team-subject]');
    const levelSel = wrap.querySelector<HTMLSelectElement>('[data-team-level]');
    const countSel = wrap.querySelector<HTMLSelectElement>('[data-team-count]');
    const sizeSel = wrap.querySelector<HTMLSelectElement>('[data-team-size]');
    const statusEl = wrap.querySelector<HTMLElement>('[data-team-status]');
    const mockAreaEl = wrap.querySelector<HTMLElement>('[data-team-mock-area]');
    const questionEl = wrap.querySelector<HTMLElement>('[data-team-question]');
    const paletteEl = wrap.querySelector<HTMLElement>('[data-team-palette]');
    const timerEl = wrap.querySelector<HTMLElement>('[data-team-timer]');
    const progressEl = wrap.querySelector<HTMLElement>('[data-team-progress]');
    const resultEl = wrap.querySelector<HTMLElement>('[data-team-result]');
    const offlineBoxEl = wrap.querySelector<HTMLElement>('[data-team-offline-box]');
    const offlineResultsEl = wrap.querySelector<HTMLElement>('[data-team-offline-results]');
    if (!examSel || !classSel || !subjectSel || !levelSel || !countSel || !sizeSel || !statusEl || !mockAreaEl || !questionEl || !paletteEl || !timerEl || !progressEl || !resultEl) return;

    const deviceUid = (): string => {
      try {
        let id = localStorage.getItem('abhyasos_team_uid') || '';
        if (!id) {
          id = `u-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
          localStorage.setItem('abhyasos_team_uid', id);
        }
        return id;
      } catch {
        return `u-${Math.floor(Math.random() * 1e9)}`;
      }
    };
    const myUid = (): string => transport?.userId?.() || deviceUid();
    const myName = (): string => transport?.userName?.() || 'Student';
    const myClassDigits = (): string => String(transport?.userClass?.() || '').replace(/[^0-9]/g, '');

    const populateSubjects = (): void => {
      const opts = teamSubjectOptions(examSel.value, classSel.value);
      const prev = subjectSel.value;
      subjectSel.innerHTML = opts.map((o) => `<option value="${esc(o.value)}" ${o.value === prev ? 'selected' : ''}>${esc(o.label)}</option>`).join('');
      if (!opts.some((o) => o.value === subjectSel.value)) subjectSel.value = opts[0]?.value || '';
    };
    populateSubjects();
    examSel.addEventListener('change', populateSubjects);
    classSel.addEventListener('change', populateSubjects);

    let ctx: { config: TeamTestConfig; code: string; mode: 'online' | 'offline'; isHost: boolean } | null = null;
    let pool: TeamPoolItem[] = [];
    let currentIdx = 0;
    const answers = new Map<number, number>();
    const qTimes = new Map<number, number>();
    let qShownAt = 0;
    let remainingSec = 0;
    let timerId: number | undefined;
    let pollId: number | undefined;
    let mockStarted = false;
    let submitted = false;

    const fmtClock = (secs: number): string => {
      const h = Math.floor(secs / 3600);
      const m = Math.floor((secs % 3600) / 60);
      const sec = secs % 60;
      return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
    };
    const stopTimers = (): void => {
      if (timerId !== undefined) { window.clearInterval(timerId); timerId = undefined; }
      if (pollId !== undefined) { window.clearInterval(pollId); pollId = undefined; }
    };
    const setStatus = (html: string): void => { statusEl.innerHTML = html; };
    const memberLine = (members: Record<string, TeamRoomMember>): string =>
      Object.entries(members || {})
        .map(([uid, m]) => {
          const res = m.result;
          return `<div style="font-size:12.5px;padding:3px 0;border-bottom:1px solid #e2e8f0">👤 <strong>${esc(m.name || uid)}</strong>${m.classLevel ? ` · Class ${esc(m.classLevel)}` : ''}${res ? ` · <strong>${res.score}/${res.total * 4}</strong> (${res.correct}✓ ${res.wrong}✗)` : ` · ${isEn ? 'waiting' : 'इंतज़ार में'}`}</div>`;
        })
        .join('');

    const renderPalette = (): void => {
      paletteEl.innerHTML = pool
        .map((_, i) => {
          const answered = answers.has(i);
          const cur = i === currentIdx;
          const bg = cur ? '#7c3aed;color:#fff' : answered ? '#dcfce7;color:#166534' : '#f1f5f9;color:#334155';
          return `<button type="button" data-team-pal="${i}" style="border:1.5px solid #cbd5e1;border-radius:8px;min-width:32px;padding:4px 6px;font-size:11px;font-weight:800;cursor:pointer;${bg}">${i + 1}</button>`;
        })
        .join('');
      progressEl.textContent = `${currentIdx + 1} / ${pool.length} · ${isEn ? 'Answered' : 'उत्तर दिए'}: ${answers.size}`;
    };

    const renderCurrent = (): void => {
      const item = pool[currentIdx];
      if (!item) return;
      const comp: CompetitivePyq = {
        exam: ctx?.config.exam === 'NEET' ? 'NEET' : 'JEE',
        subject: item.subject,
        chapter: item.chapterLabel,
        status: 'current',
        qtype: item.raw.qtype,
        level: item.raw.level === 'easy' || item.raw.level === 'hard' ? item.raw.level : 'normal',
        qEn: item.raw.questionEn || item.raw.question || '',
        qHi: item.raw.question || item.raw.questionEn || '',
        options: (isEn ? item.raw.optionsEn || item.raw.options : item.raw.options || item.raw.optionsEn) || [],
        answer: Number(item.raw.correctIndex || 0),
        explainEn: item.raw.explanationEn || item.raw.explanation || '',
        explainHi: item.raw.explanation || item.raw.explanationEn || '',
      };
      questionEl.innerHTML = competitiveQuestionHtml(comp, isEn, currentIdx);
      const chosen = answers.get(currentIdx);
      if (chosen !== undefined) {
        questionEl.querySelectorAll<HTMLButtonElement>('[data-ep-opt]')[chosen]?.classList.add('ep-chosen');
      }
      qShownAt = Date.now();
      renderPalette();
    };

    const submitTeamMock = async (auto = false): Promise<void> => {
      if (submitted || !ctx) return;
      submitted = true;
      stopTimers();
      let correct = 0;
      let wrong = 0;
      const mistakes: QuestionMistakeItem[] = [];
      const batchId = `team-${ctx.code}-${Date.now()}`;
      const batchAttempts: AttemptRecord[] = [];
      pool.forEach((item, idx) => {
        const chosen = answers.get(idx);
        const isCorrect = chosen !== undefined && chosen === Number(item.raw.correctIndex || 0);
        if (chosen !== undefined && isCorrect) correct += 1;
        else if (chosen !== undefined) {
          wrong += 1;
          mistakes.push({
            subjectId: item.subjectId,
            chapterId: item.chapterId,
            question: item.raw.question || item.raw.questionEn || '',
            questionEn: item.raw.questionEn || item.raw.question || '',
            options: item.raw.options || item.raw.optionsEn || [],
            optionsEn: item.raw.optionsEn || item.raw.options || [],
            correctIndex: Number(item.raw.correctIndex || 0),
            explanation: item.raw.explanation || '',
            explanationEn: item.raw.explanationEn || '',
          });
        }
        batchAttempts.push({
          id: `${batchId}-${idx}`,
          ts: Date.now(),
          scope: ctx?.config.exam === 'NEET' ? 'NEET' : ctx?.config.exam === 'JEE' ? 'JEE' : 'board',
          source: 'mock',
          subject: item.subject,
          subjectId: item.subjectId,
          chapterId: item.chapterId,
          chapterTitle: item.chapterLabel,
          correct: isCorrect,
          attempted: chosen !== undefined,
          timeSec: qTimes.get(idx),
          topic: item.raw.topicCode || item.raw.topicId || '',
          batchId,
          batchPct: 0,
        });
      });
      const score = correct * 4 - wrong;
      const totalQ = pool.length;
      const batchPct = totalQ > 0 ? Math.max(0, Math.round((score / (totalQ * 4)) * 100)) : 0;
      for (const ba of batchAttempts) ba.batchPct = batchPct;
      recordAttempts(batchAttempts);
      if (mistakes.length) callbacks.onQuestionMistakes?.(mistakes);
      const myResult = {
        name: myName(),
        score,
        correct,
        wrong,
        skipped: totalQ - correct - wrong,
        total: totalQ,
        timeSec: Math.max(0, ctx.config.durationSec - remainingSec),
      };
      if (ctx.mode === 'online' && transport) {
        try { await transport.submitResult(ctx.code, myUid(), myResult); } catch { /* result code below still works */ }
      }
      const resultCode = encodeTeamResultCode({
        n: myResult.name,
        s: score,
        c: correct,
        w: wrong,
        t: totalQ,
        tm: myResult.timeSec,
      });
      resultEl.style.display = '';
      resultEl.innerHTML = `<div style="font-weight:900;font-size:15px;color:#5b21b6">${isEn ? 'Team Mock Result' : 'Team Mock Result'}${auto ? ` (${isEn ? 'time over — auto submitted' : 'समय समाप्त — auto submit'})` : ''}</div>
        <div style="font-size:13.5px;margin:4px 0"><strong>${score} / ${totalQ * 4}</strong> · ${isEn ? 'Correct' : 'सही'}: ${correct} · ${isEn ? 'Wrong' : 'गलत'}: ${wrong} · ${isEn ? 'Skipped' : 'छोड़े'}: ${myResult.skipped}</div>
        <div style="font-size:12px;color:#475569">${isEn ? 'Your result code (share it so your host/teammates can add your score):' : 'आपका result code (host/दोस्तों को भेजें ताकि वे आपका score जोड़ सकें):'}</div>
        <textarea readonly data-team-resultcode style="width:100%;border:1.5px solid #cbd5e1;border-radius:10px;padding:8px;font-size:11px;margin-top:4px" rows="2">${esc(resultCode)}</textarea>
        <button type="button" class="ep-openbtn" data-team-copy-result style="background:#fff;color:#0f172a">${isEn ? 'Copy result code' : 'Result code copy करें'}</button>
        <div data-team-online-results style="font-size:12.5px;color:#334155;margin-top:8px"></div>`;
      if (offlineBoxEl) offlineBoxEl.style.display = '';
      progressEl.textContent = `${isEn ? 'Submitted' : 'Submit हो गया'} · ${score}/${totalQ * 4}`;
    };

    const startMockLocal = (durationSec: number): void => {
      if (mockStarted || !ctx) return;
      mockStarted = true;
      submitted = false;
      answers.clear();
      qTimes.clear();
      currentIdx = 0;
      remainingSec = Math.max(10, Math.floor(durationSec));
      mockAreaEl.style.display = '';
      resultEl.style.display = 'none';
      renderCurrent();
      if (timerId !== undefined) window.clearInterval(timerId);
      timerId = window.setInterval(() => {
        if (!wrap.isConnected) {
          window.clearInterval(timerId);
          timerId = undefined;
          return;
        }
        remainingSec -= 1;
        timerEl.textContent = fmtClock(Math.max(0, remainingSec));
        if (remainingSec <= 0) void submitTeamMock(true);
      }, 1000);
      timerEl.textContent = fmtClock(remainingSec);
    };

    const renderLobby = (room: TeamRoom, longCode: string): void => {
      const members = room.members || {};
      const isHost = ctx?.isHost;
      setStatus(`
        <div style="background:#fff;border:1.5px dashed #7c3aed;border-radius:12px;padding:10px">
          <div style="font-size:12px;font-weight:800;color:#5b21b6">${ctx?.mode === 'online' ? (isEn ? 'LIVE ROOM CODE (share this)' : 'LIVE ROOM CODE (यह भेजें)') : isEn ? 'OFFLINE CODE (share this text)' : 'OFFLINE CODE (यह text भेजें)'}</div>
          <div style="font-size:22px;font-weight:900;letter-spacing:.08em;margin:4px 0">${esc(ctx?.mode === 'online' ? room.code : longCode)}</div>
          <div style="font-size:12px;color:#64748b">${esc(room.exam)} · Class ${esc(room.classLevel)} · ${esc(room.subject)} · ${room.count}Q · ${Math.round(room.durationSec / 60)} min · ${Object.keys(members).length}/${room.maxMembers} ${isEn ? 'joined' : 'शामिल'}</div>
          <div style="margin-top:6px">${memberLine(members)}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
            ${isHost ? `<button type="button" class="ep-openbtn" data-team-host-start style="background:#7c3aed;border-color:#7c3aed">${isEn ? '▶ Start for everyone' : '▶ सबके लिए शुरू करें'}</button>` : `<button type="button" class="ep-openbtn" data-team-local-start style="background:#7c3aed;border-color:#7c3aed">${isEn ? '▶ Start on my phone' : '▶ अपने फोन पर शुरू करें'}</button>`}
            <button type="button" class="ep-openbtn" data-team-copy-code style="background:#fff;color:#0f172a">${isEn ? 'Copy code' : 'Code copy करें'}</button>
            ${isHost ? `<button type="button" class="ep-openbtn" data-team-host-end style="background:#fff;color:#dc2626;border-color:#dc2626">${isEn ? 'End room' : 'Room बंद करें'}</button>` : ''}
          </div>
          <textarea readonly data-team-codebox style="width:100%;border:1px dashed #cbd5e1;border-radius:8px;padding:6px;font-size:10.5px;margin-top:8px" rows="2">${esc(longCode)}</textarea>
          <div style="font-size:11px;color:#94a3b8;margin-top:2px">${isEn ? 'Tip: with internet your friend joins with the short code above; without internet, send the long code text.' : 'Tip: net हो तो दोस्त ऊपर वाले short code से join करेगा; net न हो तो लंबा code text भेजें।'}</div>
        </div>`);
      if (offlineBoxEl) offlineBoxEl.style.display = '';
    };

    const startPolling = (): void => {
      if (pollId !== undefined || !ctx || ctx.mode !== 'online' || !transport) return;
      pollId = window.setInterval(() => {
        if (!wrap.isConnected) { window.clearInterval(pollId); pollId = undefined; return; }
        void (async () => {
          if (!ctx || ctx.mode !== 'online') return;
          const room = await transport.fetchRoom(ctx.code).catch(() => null);
          if (!room) return;
          ctx = { ...ctx, config: room }; // keep latest config snapshot fields used locally
          const longCode = encodeTeamCode(room as TeamTestConfig);
          renderLobby(room, longCode);
          if (room.status === 'live' && room.startAt && !mockStarted) {
            const remaining = room.durationSec - Math.floor((Date.now() - room.startAt) / 1000);
            if (remaining > 0) {
              void (async () => {
                pool = await buildTeamPool(room);
                if (pool.length) startMockLocal(remaining);
              })();
            }
          }
          if (room.status === 'finished') {
            const resEl = wrap.querySelector<HTMLElement>('[data-team-online-results]');
            const entries = Object.values(room.members || {}).filter((m) => m.result);
            if (resEl) {
              const teamTotal = entries.reduce((a, m) => a + (m.result ? m.result.score : 0), 0);
              resEl.innerHTML = `<strong>${esc(isEn ? 'Team total' : 'Team total')}: ${teamTotal}</strong><br>` + entries.map((m) => `${esc(m.name)}: ${m.result ? m.result.score : 0}`).join(' · ');
            }
          }
        })();
      }, 3000);
    };

    wrap.addEventListener('click', (ev) => {
      const target = ev.target as HTMLElement;
      const copyBtn = target.closest<HTMLElement>('[data-team-copy-code], [data-team-copy-result]');
      if (copyBtn) {
        const text = copyBtn.hasAttribute('data-team-copy-result')
          ? wrap.querySelector<HTMLTextAreaElement>('[data-team-resultcode]')?.value || ''
          : wrap.querySelector<HTMLTextAreaElement>('[data-team-codebox]')?.value || '';
        try { void navigator.clipboard?.writeText(text); } catch { /* manual copy fallback via textarea selection */ }
        const ta = wrap.querySelector<HTMLTextAreaElement>('[data-team-codebox]');
        if (ta) { ta.focus(); ta.select(); }
        return;
      }
      const hostStart = target.closest('[data-team-host-start]');
      if (hostStart && ctx && transport) {
        void (async () => {
          const ok = await transport.updateRoom(ctx.code, { status: 'live', startAt: Date.now() + 3000 } as Partial<TeamRoom>);
          if (!ok) setStatus(`<div style="color:#b91c1d;font-size:12.5px">${isEn ? 'Could not start online (net/server issue). Share the offline code instead.' : 'Online शुरू नहीं हुआ (net/server समस्या)। Offline code भेजें।'}</div>`);
        })();
        return;
      }
      const localStart = target.closest('[data-team-local-start]');
      if (localStart && ctx) {
        void (async () => {
          pool = await buildTeamPool(ctx.config);
          if (!pool.length) { setStatus(`<div style="color:#b91c1d;font-size:12.5px">${isEn ? 'No questions found for this test.' : 'इस test के प्रश्न नहीं मिले।'}</div>`); return; }
          startMockLocal(ctx.config.durationSec);
        })();
        return;
      }
      const hostEnd = target.closest('[data-team-host-end]');
      if (hostEnd && ctx && transport && ctx.mode === 'online') {
        stopTimers();
        void transport.updateRoom(ctx.code, { status: 'finished' } as Partial<TeamRoom>);
        return;
      }
      const submitBtn = target.closest('[data-team-submit]');
      if (submitBtn) { void submitTeamMock(false); return; }
      const nextBtn = target.closest('[data-team-next]');
      if (nextBtn) { if (currentIdx < pool.length - 1) { currentIdx += 1; renderCurrent(); } return; }
      const prevBtn = target.closest('[data-team-prev]');
      if (prevBtn) { if (currentIdx > 0) { currentIdx -= 1; renderCurrent(); } return; }
      const palBtn = target.closest<HTMLElement>('[data-team-pal]');
      if (palBtn) { currentIdx = Number(palBtn.dataset.teamPal || 0); renderCurrent(); return; }
      const optBtn = target.closest<HTMLButtonElement>('[data-ep-opt]');
      if (optBtn && mockAreaEl.contains(optBtn) && !submitted) {
        const qEl = optBtn.closest<HTMLElement>('[data-ep-question]');
        if (!qEl) return;
        const opts = Array.from(qEl.querySelectorAll<HTMLButtonElement>('[data-ep-opt]'));
        const idx = opts.indexOf(optBtn);
        answers.set(currentIdx, idx);
        qTimes.set(currentIdx, (Date.now() - qShownAt) / 1000);
        opts.forEach((o) => o.classList.remove('ep-chosen'));
        optBtn.classList.add('ep-chosen');
        qEl.dataset.epSelected = String(idx);
        renderPalette();
        return;
      }
      const addResultBtn = target.closest('[data-team-result-add]');
      if (addResultBtn && ctx) {
        const input = wrap.querySelector<HTMLInputElement>('[data-team-result-input]');
        const decoded = decodeTeamResultCode(input?.value || '');
        if (!decoded) {
          if (offlineResultsEl) offlineResultsEl.innerHTML = `<span style="color:#b91c1d">${isEn ? 'Invalid result code.' : 'गलत result code है।'}</span>`;
          return;
        }
        try {
          const key = `teamResults:${ctx.code}`;
          const list = JSON.parse(localStorage.getItem(key) || '[]') as Array<{ n: string; s: number }>;
          list.push(decoded);
          localStorage.setItem(key, JSON.stringify(list.slice(-20)));
          const total = list.reduce((a, r) => a + r.s, 0);
          if (offlineResultsEl) {
            offlineResultsEl.innerHTML = list.map((r) => `👤 ${esc(r.n)}: <strong>${r.s}</strong>`).join('<br>') + `<br><strong>${isEn ? 'Team total' : 'Team total'}: ${total}</strong>`;
          }
        } catch {
          /* ignore */
        }
      }
    });

    const createBtn = wrap.querySelector<HTMLElement>('[data-team-create]');
    if (createBtn) {
      createBtn.addEventListener('click', () => {
        void (async () => {
          const exam = examSel.value as TeamTestConfig['exam'];
          const classLevel = classSel.value;
          const subjectVal = subjectSel.value;
          const countMode = countSel.value;
          const isFull = countMode === 'full';
          const count = isFull ? (exam === 'NEET' ? 180 : exam === 'JEE' ? 75 : 30) : Number(countMode || 30);
          const durationSec = isFull && (exam === 'NEET' || exam === 'JEE') ? 180 * 60 : Math.max(60, count * 60);
          const subjectId = exam === 'board' || exam === 'competitive' ? subjectVal : undefined;
          const subjectLabel = subjectSel.options[subjectSel.selectedIndex]?.textContent || subjectVal;
          const seed = Math.floor(Math.random() * 4294967295);
          const config: TeamTestConfig = {
            v: 1,
            exam,
            classLevel,
            subject: exam === 'board' || exam === 'competitive' ? subjectLabel.split('(')[0].trim() : subjectVal,
            subjectId,
            level: levelSel.value,
            count,
            countMode,
            durationSec,
            seed,
            maxMembers: Number(sizeSel.value || 4),
            hostName: myName(),
          };
          const code = makeTeamShortCode(exam, classLevel);
          const room: TeamRoom = {
            ...config,
            code,
            hostUid: myUid(),
            status: 'lobby',
            createdAt: Date.now(),
            expiresAt: Date.now() + 24 * 3600 * 1000,
            members: { [myUid()]: { name: myName(), classLevel: myClassDigits() || classLevel, joinedAt: Date.now() } },
          };
          let online = false;
          if (transport && navigator.onLine !== false) {
            try {
              online = await Promise.race([
                transport.createRoom(room),
                new Promise<boolean>((resolve) => window.setTimeout(() => resolve(false), 2500)),
              ]);
            } catch {
              online = false;
            }
          }
          ctx = { config, code, mode: online ? 'online' : 'offline', isHost: true };
          const longCode = encodeTeamCode(config);
          renderLobby(room, longCode);
          if (online) startPolling();
        })();
      });
    }

    const joinBtn = wrap.querySelector<HTMLElement>('[data-team-join]');
    if (joinBtn) {
      joinBtn.addEventListener('click', () => {
        void (async () => {
          const input = wrap.querySelector<HTMLInputElement>('[data-team-join-code]');
          const raw = String(input?.value || '').trim();
          if (!raw) return;
          const myCls = myClassDigits();
          const classMismatch = (cfgClass: string): boolean => {
            const digits = String(cfgClass || '').replace(/[^0-9]/g, '');
            return !!(myCls && digits && digits !== myCls);
          };
          if (raw.toUpperCase().startsWith('T1.')) {
            const cfg = decodeTeamCode(raw);
            if (!cfg) {
              setStatus(`<div style="color:#b91c1d;font-size:12.5px">${isEn ? 'Invalid offline code. Copy it again carefully (full long code).' : 'गलत offline code है। पूरा लंबा code ध्यान से copy करें।'}</div>`);
              return;
            }
            if (classMismatch(cfg.classLevel)) {
              setStatus(`<div style="color:#b91c1d;font-size:12.5px">${isEn ? `This test is for Class ${cfg.classLevel}, your profile class is different — joining is blocked.` : `यह test Class ${cfg.classLevel} के लिए है, आपकी profile class अलग है — join नहीं होगा।`}</div>`);
              return;
            }
            ctx = { config: cfg, code: 'offline', mode: 'offline', isHost: false };
            const room: TeamRoom = {
              ...cfg,
              code: 'offline',
              status: 'lobby',
              createdAt: Date.now(),
              expiresAt: Date.now() + 24 * 3600 * 1000,
              members: { [myUid()]: { name: myName(), classLevel: myClassDigits(), joinedAt: Date.now() } },
            };
            renderLobby(room, encodeTeamCode(cfg));
            return;
          }
          const code = raw.toUpperCase().replace(/\s+/g, '');
          if (!transport || navigator.onLine === false) {
            setStatus(`<div style="color:#b91c1d;font-size:12.5px">${isEn ? 'This short code needs internet (live room). Turn on net, or ask your host for the long offline code.' : 'यह short code live room के लिए है — net चालू करें, या host से offline code लें।'}</div>`);
            return;
          }
          const room = await transport.fetchRoom(code).catch(() => null);
          if (!room) {
            setStatus(`<div style="color:#b91c1d;font-size:12.5px">${isEn ? 'Room not found. Check the code and try again.' : 'Room नहीं मिला। Code जाँचकर फिर कोशिश करें।'}</div>`);
            return;
          }
          if (Date.now() > (room.expiresAt || 0)) {
            setStatus(`<div style="color:#b91c1d;font-size:12.5px">${isEn ? 'This room code has expired (24h validity).' : 'यह room code expire हो गया है (24 घंटे validity)।'}</div>`);
            return;
          }
          if (room.status !== 'lobby') {
            setStatus(`<div style="color:#b91c1d;font-size:12.5px">${isEn ? 'This test has already started or finished.' : 'यह test शुरू हो चुका है या खत्म हो चुका है।'}</div>`);
            return;
          }
          if (classMismatch(room.classLevel)) {
            setStatus(`<div style="color:#b91c1d;font-size:12.5px">${isEn ? `This room is for Class ${room.classLevel}, your profile class is different — joining is blocked.` : `यह room Class ${room.classLevel} के लिए है, आपकी profile class अलग है — join नहीं होगा।`}</div>`);
            return;
          }
          const memberCount = Object.keys(room.members || {}).length;
          const uid = myUid();
          if (!room.members?.[uid] && memberCount >= (room.maxMembers || 4)) {
            setStatus(`<div style="color:#b91c1d;font-size:12.5px">${isEn ? 'Room is full.' : 'Room भर गया है।'}</div>`);
            return;
          }
          if (!room.members?.[uid]) {
            await transport.updateRoom(code, {
              members: { ...(room.members || {}), [uid]: { name: myName(), classLevel: myClassDigits(), joinedAt: Date.now() } },
            } as Partial<TeamRoom>);
          }
          ctx = { config: room, code, mode: 'online', isHost: false };
          renderLobby(room, encodeTeamCode(room));
          startPolling();
        })();
      });
    }
  });
}


/**
 * Bind all Exam-Pack interactions inside root. Call after every render
 * (elements are recreated each render, like the rest of the app binders).
 */
export function bindExamPackEvents(root: ParentNode, callbacks: ExamPackBindCallbacks = {}): void {
  const doc = (root as Document).querySelectorAll ? root : document;
  bindQuestionReportEvents(callbacks);

  doc.querySelectorAll<HTMLSelectElement>('[data-ep-select]').forEach((sel) => {
    sel.addEventListener('change', () => {
      if (callbacks.onTrackChange && sel.value) callbacks.onTrackChange(sel.value);
    });
  });

  doc.querySelectorAll<HTMLButtonElement>('[data-ep-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const card = btn.closest('.ep-card');
      if (!card) return;
      const target = btn.dataset.epTab;
      card.querySelectorAll<HTMLButtonElement>('[data-ep-tab]').forEach((b) => b.classList.toggle('ep-active', b === btn));
      card.querySelectorAll<HTMLElement>('[data-ep-panel]').forEach((panel) => {
        panel.classList.toggle('ep-hidden', panel.dataset.epPanel !== target);
      });
    });
  });

  doc.querySelectorAll<HTMLButtonElement>('[data-pyq-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const wrap = btn.closest<HTMLElement>('[data-pyq-wrap]');
      if (!wrap) return;
      const extras = Array.from(wrap.querySelectorAll<HTMLElement>('[data-syllabus-extra]'));
      const currentlyHidden = extras.length > 0 && extras[0].style.display === 'none';
      extras.forEach((el) => {
        el.style.display = currentlyHidden ? '' : 'none';
      });
      btn.textContent = currentlyHidden ? btn.dataset.hideLabel || btn.textContent : btn.dataset.showLabel || btn.textContent;
      btn.setAttribute('aria-expanded', currentlyHidden ? 'true' : 'false');
    });
  });

  doc.querySelectorAll<HTMLButtonElement>('[data-ep-open-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.epOpenTab;
      if (tab === 'notes' || tab === 'revision' || tab === 'tests') callbacks.onOpenTab?.(tab);
    });
  });

  doc.querySelectorAll<HTMLButtonElement>('[data-ep-opt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const qEl = btn.closest<HTMLElement>('[data-ep-question]');
      const quizEl = btn.closest<HTMLElement>('[data-ep-quiz]');
      if (!qEl || !quizEl) return;
      const opts = Array.from(qEl.querySelectorAll<HTMLButtonElement>('[data-ep-opt]'));
      const idx = opts.indexOf(btn);
      qEl.dataset.epSelected = String(idx);
      const isTest = quizEl.dataset.epQuiz === 'test';
      const submitted = quizEl.dataset.epSubmitted === '1';
      opts.forEach((o) => o.classList.remove('ep-chosen', 'ep-correct', 'ep-wrong'));
      if (isTest && !submitted) {
        btn.classList.add('ep-chosen');
      } else {
        opts.forEach((o) => {
          if (o.dataset.correct === '1') o.classList.add('ep-correct');
        });
        if (btn.dataset.correct !== '1') btn.classList.add('ep-wrong');
        const explain = qEl.querySelector('[data-ep-explain]');
        if (explain) explain.classList.add('ep-show');
        updatePyqScore(quizEl);
      }
    });
  });

  doc.querySelectorAll<HTMLButtonElement>('[data-ep-start-test]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const card = btn.closest('.ep-card');
      const quizEl = card?.querySelector<HTMLElement>('[data-ep-quiz="test"]');
      const timerEl = card?.querySelector<HTMLElement>('[data-ep-timer]');
      if (!card || !quizEl || !timerEl) return;
      stopEpTimer();
      quizEl.dataset.epSubmitted = '';
      quizEl.querySelectorAll<HTMLElement>('[data-ep-question]').forEach((qEl) => {
        qEl.dataset.epSelected = '';
        qEl.querySelectorAll('[data-ep-opt]').forEach((o) => o.classList.remove('ep-chosen', 'ep-correct', 'ep-wrong'));
        qEl.querySelector('[data-ep-explain]')?.classList.remove('ep-show');
      });
      const resultEl = card.querySelector('[data-ep-result]') as HTMLElement | null;
      resultEl?.classList.remove('ep-show');
      let remaining = Number(quizEl.dataset.durationSec || 600);
      const renderTimer = () => {
        const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
        const ss = String(remaining % 60).padStart(2, '0');
        timerEl.textContent = `${mm}:${ss}`;
      };
      renderTimer();
      activeEpTimer = window.setInterval(() => {
        if (!card.isConnected) {
          if (activeEpTimer !== undefined) {
            window.clearInterval(activeEpTimer);
            activeEpTimer = undefined;
          }
          return;
        }
        remaining -= 1;
        if (remaining <= 0) {
          quizEl.dataset.epSubmitted = '1';
          submitEpTest(quizEl, card);
          return;
        }
        renderTimer();
      }, 1000);
    });
  });

  doc.querySelectorAll<HTMLButtonElement>('[data-ep-submit-test]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const card = btn.closest('.ep-card');
      const quizEl = card?.querySelector<HTMLElement>('[data-ep-quiz="test"]');
      if (!card || !quizEl) return;
      quizEl.dataset.epSubmitted = '1';
      submitEpTest(quizEl, card);
    });
  });

  doc.querySelectorAll<HTMLButtonElement>('[data-dual-open-revision]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sid = btn.dataset.dualOpenRevision || '';
      if (sid && callbacks.onOpenRevision) callbacks.onOpenRevision(sid);
      else callbacks.onOpenTab?.('revision');
    });
  });

  doc.querySelectorAll<HTMLButtonElement>('[data-analysis-notes]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [sid, cid] = (btn.dataset.analysisNotes || '').split('|');
      if (sid && callbacks.onOpenNotes) callbacks.onOpenNotes(sid, Number(cid) || 1);
      else callbacks.onOpenTab?.('notes');
    });
  });
  doc.querySelectorAll<HTMLButtonElement>('[data-analysis-revision]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sid = btn.dataset.analysisRevision || '';
      if (sid && callbacks.onOpenRevision) callbacks.onOpenRevision(sid);
      else callbacks.onOpenTab?.('revision');
    });
  });

  doc.querySelectorAll<HTMLInputElement>('[data-dual-date-input]').forEach((inp) => {
    inp.addEventListener('change', () => {
      const key = inp.dataset.dualDateInput as ExamDateKey | undefined;
      if (key === 'board' || key === 'neet' || key === 'jee') {
        saveExamDate(key, inp.value || '');
        callbacks.onDataChanged?.();
      }
    });
  });

  initAbhyasChapterWise(doc, callbacks);
  initTimedMockSection(doc, callbacks);
  initTeamTestHub(doc, callbacks);
  initDualSyllabus(doc, callbacks);
}

// ---------------------------------------------------------------------------
// JEE Official Feed (notifications auto-fetch + PYQ paper archive)
// Feed is generated by scripts/fetch-jee-official.mjs from official sites:
//   - https://jeemain.nta.nic.in/          (NTA)
//   - https://jeeadv.ac.in/archive.html    (IIT JEE Advanced archive)
// ---------------------------------------------------------------------------

export interface JeeFeedNotification {
  title: string;
  url: string;
  year?: number;
  source?: string;
}

export interface JeeFeedPaper {
  year: number;
  title?: string;
  label?: string;
  language?: string;
  url: string;
}

export interface JeeOfficialFeed {
  generatedAt?: string;
  notifications?: JeeFeedNotification[];
  advancedPapers?: JeeFeedPaper[];
  mainPapers?: JeeFeedPaper[];
  papers?: JeeFeedPaper[];
  history?: { jeeMain?: string; jeeAdvanced?: string; neet?: string; coverageNote?: string };
  sources?: Array<{ name: string; url: string; status: string; error?: string }>;
}

function competitiveQuestionHtml(item: CompetitivePyq, isEn: boolean, idx: number): string {
  const qText = isEn ? item.qEn : item.qHi;
  const explain = isEn ? item.explainEn : item.explainHi;
  const opts = item.options
    .map(
      (op, oi) =>
        `<button type="button" class="ep-opt" data-ep-opt data-correct="${oi === item.answer ? '1' : '0'}">${String.fromCharCode(65 + oi)}. ${esc(op)}</button>`,
    )
    .join('');
  const extraTag =
    item.status === 'extra'
      ? ` · <span style="color:#b91c1c;font-weight:900">${isEn ? 'EXTRA SYLLABUS (hidden section)' : 'EXTRA SYLLABUS (छिपा हुआ भाग)'}</span>`
      : '';
  const typeTag = item.qtype ? ` · <span style="background:#e0e7ff;color:#3730a3;border-radius:8px;padding:1px 6px">${esc(item.qtype.toUpperCase())}</span>` : '';
  const lvl = item.level === 'easy' || item.level === 'hard' ? item.level : item.level === 'normal' ? 'normal' : '';
  const lvlTag = lvl
    ? ` · <span style="background:${lvl === 'easy' ? '#dcfce7;color:#166534' : lvl === 'hard' ? '#fee2e2;color:#991b1b' : '#fef3c7;color:#92400e'};border-radius:8px;padding:1px 6px;font-weight:900">${esc(lvl.toUpperCase())}</span>`
    : '';
  return `<div class="ep-q" data-ep-question>
    <div class="ep-subj">${esc(item.subject)} · ${esc(item.chapter)} · Q${idx + 1}${typeTag}${lvlTag}${extraTag}</div>
    <p class="ep-qtext">${esc(qText)}</p>
    <div class="ep-opts">${opts}</div>
    <div class="ep-explain" data-ep-explain>${esc(explain)}</div>
    <div style="text-align:right;margin-top:6px"><button type="button" data-report-btn data-report-subject="${esc(item.subject)}" data-report-chapter="${esc(item.chapter)}" data-report-qtype="${esc(item.qtype || 'mcq')}" style="border:1.5px solid #fecaca;background:#fff1f2;color:#991b1b;font-weight:800;font-size:11px;border-radius:14px;padding:4px 10px;cursor:pointer">🚩 Report</button></div>
  </div>`;
}

/**
 * NEET/JEE chapter-tagged PYQ practice with current-syllabus filter:
 * extra-syllabus (deleted chapter/topic) questions are hidden by default.
 */
export function renderCompetitivePyqHtml(exam: CompetitiveExamId, isEn: boolean): string {
  const items = getCompetitivePyqSet(exam);
  const counts = countBySyllabusStatus(items);
  const scope = getSyllabusScope(exam);
  const showLabel = isEn
    ? `Show extra-syllabus PYQs (${counts.extra} hidden)`
    : `Extra-syllabus PYQs दिखाएँ (${counts.extra} छिपे हैं)`;
  const hideLabel = isEn
    ? `Hide extra-syllabus PYQs (${counts.extra})`
    : `Extra-syllabus PYQs छिपाएँ (${counts.extra})`;
  const currentHtml = items
    .map((item, i) => ({ item, i }))
    .filter(({ item }) => item.status === 'current')
    .map(({ item, i }) => competitiveQuestionHtml(item, isEn, i))
    .join('');
  const extraHtml = items
    .map((item, i) => ({ item, i }))
    .filter(({ item }) => item.status === 'extra')
    .map(({ item, i }) => `<div data-syllabus-extra style="display:none">${competitiveQuestionHtml(item, isEn, i)}</div>`)
    .join('');
  return `<div data-ep-quiz="competitive" data-pyq-wrap>
    <h4 class="ep-h4">${isEn ? '🎯 PYQ Practice — current syllabus only' : '🎯 PYQ अभ्यास — केवल वर्तमान syllabus'}</h4>
    <p class="ep-pattern">${esc(isEn ? scope.sourceNoteEn : scope.sourceNoteHi)} ${isEn ? `${counts.current} current-syllabus questions shown · ${counts.extra} extra-syllabus hidden.` : `${counts.current} वर्तमान syllabus प्रश्न दिख रहे हैं · ${counts.extra} extra-syllabus छिपे हैं।`}</p>
    <div class="ep-score" data-ep-score>0 / ${counts.current} · ${isEn ? 'Attempted: 0' : 'प्रयास: 0'}</div>
    ${currentHtml}
    ${extraHtml}
    ${
      counts.extra > 0
        ? `<button type="button" class="ep-openbtn" data-pyq-toggle data-show-label="${esc(showLabel)}" data-hide-label="${esc(hideLabel)}" aria-expanded="false" style="background:#fff;color:#0f172a">${esc(showLabel)}</button>`
        : ''
    }
  </div>`;
}

/**
 * Chapter-wise practice in the NTA Abhyas pattern (one chapter test per chapter,
 * like Abhyas/ExamPrepKaro chapter tests), built from this app's own verified
 * practice bank (Class 11 cb11 + Class 12 banks). Current-syllabus chapters are
 * shown first; deleted (extra-syllabus) chapters stay hidden behind a toggle.
 * NOTE: NTA Abhyas's own questions sit behind sign-in in the official app, so
 * they are not copied here — this section provides equivalent chapter-wise
 * practice inside the app, with no external links.
 */
export function renderAbhyasChapterWiseHtml(exam: CompetitiveExamId, isEn: boolean): string {
  return `<div data-pyq-wrap data-abhyas-wrap data-exam="${exam}" data-lang="${isEn ? 'en' : 'hi'}" style="margin-top:14px">
    <h4 class="ep-h4">${isEn ? '📚 Chapter-wise Practice — Abhyas pattern' : '📚 Chapter-wise Practice — Abhyas pattern'}</h4>
    <p class="ep-pattern">${isEn
      ? 'Chapter tests the Abhyas way: pick a subject, then a chapter, and practise its questions. Current-syllabus chapters come first; deleted (extra-syllabus) chapters are hidden by default.'
      : 'Abhyas की तरह chapter tests: subject चुनें, फिर chapter चुनें, और उसके प्रश्न हल करें। Current syllabus के chapters पहले दिखेंगे; deleted (extra-syllabus) chapters default छिपे रहेंगे।'}</p>
    <button type="button" class="ep-openbtn" data-team-scroll style="background:#fff;color:#5b21b6;border-color:#7c3aed;margin-bottom:8px">👥 ${isEn ? 'Team Test (top of dashboard)' : 'Team Test (dashboard ऊपर)'}</button>
    <div data-abhyas-subjects style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0"></div>
    <div data-abhyas-chapters style="font-size:12.5px;color:#475569">${isEn ? 'Loading chapters…' : 'Chapters लोड हो रहे हैं…'}</div>
    <div data-abhyas-extra-slot style="margin:6px 0"></div>
    <div data-ep-quiz="abhyas" data-abhyas-questions></div>
  </div>`;
}

interface AbhyasBankQuestion {
  question?: string;
  questionEn?: string;
  options?: string[];
  optionsEn?: string[];
  correctIndex?: number;
  explanation?: string;
  explanationEn?: string;
  chapterId?: number;
  qtype?: string;
  level?: string;
  topicId?: string;
  topicCode?: string;
}

interface AbhyasChapterData {
  subjectId: string;
  chapterId: number;
  classLabel: string;
  titleEn: string;
  titleHi: string;
  status: 'current' | 'extra';
  questions: AbhyasBankQuestion[];
}

// NEET/JEE-only banks (notes_data/neet_jee_bank/<file>.json, generated by
// scripts/generate-pcm-alltypes.mjs --neet-jee with >=3000 questions per
// subject-level). indexId is only used for chapter titles from subjects_index.
const ABHYAS_SUBJECT_BANKS: Record<
  CompetitiveExamId,
  Array<{ subject: string; banks: Array<{ indexId: string; file: string }> }>
> = {
  NEET: [
    { subject: 'Physics', banks: [{ indexId: 'physicscb11', file: 'neet-physics11' }, { indexId: 'physics', file: 'neet-physics12' }] },
    { subject: 'Chemistry', banks: [{ indexId: 'chemistrycb11', file: 'neet-chemistry11' }, { indexId: 'chemistry', file: 'neet-chemistry12' }] },
    { subject: 'Biology', banks: [{ indexId: 'biologycb11', file: 'neet-biology11' }, { indexId: 'biology', file: 'neet-biology12' }] },
  ],
  JEE: [
    { subject: 'Physics', banks: [{ indexId: 'physicscb11', file: 'jee-physics11' }, { indexId: 'physics', file: 'jee-physics12' }] },
    { subject: 'Chemistry', banks: [{ indexId: 'chemistrycb11', file: 'jee-chemistry11' }, { indexId: 'chemistry', file: 'jee-chemistry12' }] },
    { subject: 'Mathematics', banks: [{ indexId: 'mathematicscb11', file: 'jee-mathematics11' }, { indexId: 'mathematics', file: 'jee-mathematics12' }] },
  ],
};

const abhyasSubjectCache = new Map<string, Promise<AbhyasChapterData[]>>();
let abhyasIndexCache: Promise<Map<string, Array<{ i: number; e: string; h: string }>>> | null = null;

function loadAbhyasIndexMap(): Promise<Map<string, Array<{ i: number; e: string; h: string }>>> {
  if (!abhyasIndexCache) {
    abhyasIndexCache = (async () => {
      const indexById = new Map<string, Array<{ i: number; e: string; h: string }>>();
      try {
        const idxRes = await fetch('./notes_data/subjects_index.json');
        if (idxRes.ok) {
          const idx = (await idxRes.json()) as unknown;
          const subs = (Array.isArray(idx) ? idx : ((idx as { subjects?: unknown[] }).subjects || [])) as Array<{
            i?: string;
            id?: string;
            c?: Array<{ i: number; e: string; h: string }>;
          }>;
          for (const sub of subs) {
            const sid = sub.i || sub.id || '';
            if (sid && Array.isArray(sub.c)) indexById.set(sid, sub.c);
          }
        }
      } catch {
        /* chapter titles fall back to generic names */
      }
      return indexById;
    })();
  }
  return abhyasIndexCache;
}

// Loads ONE subject's banks (2 files) on demand — chapter-wise section stays fast.
function loadAbhyasSubject(
  exam: CompetitiveExamId,
  entry: { subject: string; banks: Array<{ indexId: string; file: string }> },
): Promise<AbhyasChapterData[]> {
  const key = `${exam}:${entry.subject}`;
  const cached = abhyasSubjectCache.get(key);
  if (cached) return cached;
  const promise = (async () => {
    const indexById = await loadAbhyasIndexMap().catch(() => new Map<string, Array<{ i: number; e: string; h: string }>>());
    const chapters: AbhyasChapterData[] = [];
    for (const { indexId, file } of entry.banks) {
      let mcqs: AbhyasBankQuestion[] = [];
      try {
        let bank = await fetchEdgeJsonPortalSafe<{ mcqs?: AbhyasBankQuestion[] }>(`neet_jee_bank/${file}.json`);
        if (!bank) bank = await fetchEdgeJsonPortalSafe<{ mcqs?: AbhyasBankQuestion[] }>(`practice_bank/${indexId}.json`);
        if (!bank) continue;
        mcqs = Array.isArray(bank.mcqs) ? bank.mcqs : [];
      } catch {
        continue;
      }
      const titleList = indexById.get(indexId) || [];
      const titleById = new Map(titleList.map((c) => [c.i, c]));
      const byChapter = new Map<number, AbhyasBankQuestion[]>();
      for (const item of mcqs) {
        const cid = Number(item.chapterId || 0);
        const arr = byChapter.get(cid) || [];
        arr.push(item);
        byChapter.set(cid, arr);
      }
      const orderedIds = [...titleList.map((c) => c.i), ...[...byChapter.keys()].filter((cid) => !titleById.has(cid))];
      for (const cid of orderedIds) {
        const qs = byChapter.get(cid) || [];
        if (qs.length === 0) continue;
        const meta = titleById.get(cid);
        const titleEn = meta?.e || `Chapter ${cid}`;
        chapters.push({
          subjectId: indexId,
          chapterId: cid,
          classLabel: indexId.includes('cb11') ? 'Class 11' : 'Class 12',
          titleEn,
          titleHi: meta?.h || titleEn,
          status: classifySyllabusScope(exam, entry.subject, titleEn),
          questions: qs,
        });
      }
    }
    return chapters;
  })();
  abhyasSubjectCache.set(key, promise);
  return promise;
}

// Full load (all subjects) — used by the timed mock pool builder.
function loadAbhyasChapterData(exam: CompetitiveExamId): Promise<Map<string, AbhyasChapterData[]>> {
  const result = new Map<string, AbhyasChapterData[]>();
  return Promise.all(
    ABHYAS_SUBJECT_BANKS[exam].map(async (entry) => {
      result.set(entry.subject, await loadAbhyasSubject(exam, entry));
    }),
  ).then(() => result);
}

// ---------------------------------------------------------------------------
// Dual Dashboard (Board + NEET/JEE appearing students)
// Merged syllabus is built at runtime from subjects_index.json (Class 11 CBSE
// rationalised + Class 12 notes already in the app). Every chapter row links
// straight into the existing Notes reader (with its NCERT diagrams/topic
// sections) and Quick Revision for that subject.
// ---------------------------------------------------------------------------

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

  return `${STYLE}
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

function initDualSyllabus(doc: ParentNode, callbacks: ExamPackBindCallbacks): void {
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
        const extras = Array.from(wrap.querySelectorAll<HTMLElement>('[data-syllabus-extra]'));
        const currentlyHidden = extras.length > 0 && extras[0].style.display === 'none';
        extras.forEach((el) => {
          el.style.display = currentlyHidden ? '' : 'none';
        });
        toggleBtn.textContent = currentlyHidden
          ? toggleBtn.dataset.hideLabel || toggleBtn.textContent
          : toggleBtn.dataset.showLabel || toggleBtn.textContent;
        toggleBtn.setAttribute('aria-expanded', currentlyHidden ? 'true' : 'false');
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

const JEE_OFFICIAL_LINKS: Array<{ en: string; hi: string; url: string }> = [
  { en: 'JEE Main — NTA official site', hi: 'JEE Main — NTA आधिकारिक साइट', url: 'https://jeemain.nta.nic.in/' },
  { en: 'JEE Advanced — official archive (2007–present)', hi: 'JEE Advanced — आधिकारिक archive (2007–अभी)', url: 'https://jeeadv.ac.in/archive.html' },
  { en: 'NTA official site', hi: 'NTA आधिकारिक साइट', url: 'https://nta.ac.in/' },
];

function jeeLinkChip(label: string, url: string): string {
  return `<a href="${esc(url)}" target="_blank" rel="noopener" style="display:inline-block;border:1.5px solid #cbd5e1;background:#fff;color:#0f172a;font-weight:700;font-size:12px;border-radius:20px;padding:5px 10px;margin:2px;text-decoration:none">${esc(label)}</a>`;
}

function groupPapersByYear(papers: JeeFeedPaper[]): Array<{ year: number; items: JeeFeedPaper[] }> {
  const map = new Map<number, JeeFeedPaper[]>();
  for (const p of papers) {
    const arr = map.get(p.year) || [];
    arr.push(p);
    map.set(p.year, arr);
  }
  return [...map.entries()].sort((a, b) => b[0] - a[0]).map(([year, items]) => ({ year, items }));
}

export function renderJeeOfficialCardHtml(
  feed: JeeOfficialFeed | null,
  isEn: boolean,
  kind: CompetitiveExamId = 'JEE',
  analysisOpts?: { attempts?: AttemptRecord[]; completedKeys?: string[]; examDates?: Partial<Record<ExamDateKey, string>> },
): string {
  const examId: CompetitiveExamId = kind === 'NEET' ? 'NEET' : 'JEE';
  const badgeLabel = examId === 'NEET' ? 'NEET (UG) · PYQ + OFFICIAL NOTICES' : 'JEE · PYQ + OFFICIAL NOTICES';
  const cardTitle = isEn
    ? examId === 'NEET'
      ? 'NEET (UG) — PYQ Archive & Notifications'
      : 'JEE Main + Advanced — PYQ Archive & Notifications'
    : examId === 'NEET'
      ? 'NEET (UG) — PYQ Archive व सूचनाएँ'
      : 'JEE Main + Advanced — PYQ Archive व सूचनाएँ';
  const historyLine =
    examId === 'NEET'
      ? isEn
        ? 'History: AIPMT (CBSE, from late 1980s) → NEET-UG first held 2013 (CBSE 2013–2018, except 2014–15 AIPMT) → NTA conducts NEET since 2019. Official online archive currently publishes QP sets (2020) plus latest notices/keys; older CBSE/AIPMT papers have no official online archive.'
        : 'इतिहास: AIPMT (CBSE, late 1980s से) → NEET-UG पहली बार 2013 में (CBSE 2013–2018, 2014–15 AIPMT को छोड़कर) → 2019 से NTA NEET कराता है। आधिकारिक online archive में फिलहाल QP sets (2020) व नवीनतम सूचनाएँ/keys हैं; पुराने CBSE/AIPMT papers का official online archive नहीं है।'
      : isEn
        ? 'History: AIEEE (2002–2012) → JEE (Main) from 2013 · IIT-JEE first held 1961 → JEE (Advanced) from 2013. Official online Advanced archive runs 2007–present; Main papers shown are those currently published by NTA.'
        : 'इतिहास: AIEEE (2002–2012) → JEE (Main) 2013 से · IIT-JEE पहली बार 1961 में → JEE (Advanced) 2013 से। Advanced का आधिकारिक online archive 2007–अभी है; Main papers में वही हैं जो NTA ने वर्तमान में प्रकाशित किए हैं।';

  if (!feed) {
    const links =
      examId === 'NEET'
        ? [
            jeeLinkChip(isEn ? 'NEET (UG) — NTA official site' : 'NEET (UG) — NTA आधिकारिक साइट', 'https://neet.nta.nic.in/'),
            jeeLinkChip(isEn ? 'NTA official site' : 'NTA आधिकारिक साइट', 'https://nta.ac.in/'),
          ].join('')
        : JEE_OFFICIAL_LINKS.map((l) => jeeLinkChip(isEn ? l.en : l.hi, l.url)).join('');
    return `${STYLE}
<section class="ep-card" data-jee-feed-card data-official-feed-card data-kind="${examId}" aria-label="${examId} Official">
  <span class="ep-badge">${esc(badgeLabel)}</span>
  <h3 class="ep-title">${esc(cardTitle)}</h3>
  <p class="ep-pattern">${esc(historyLine)}</p>
  <p class="ep-pattern" data-jee-feed-loading>${isEn ? 'Loading latest official notifications…' : 'नवीनतम आधिकारिक सूचनाएँ लोड हो रही हैं…'}</p>
  <div>${links}</div>
  ${renderCompetitivePyqHtml(examId, isEn)}
  ${renderAbhyasChapterWiseHtml(examId, isEn)}
  ${renderTimedMockSectionHtml(examId, isEn)}
  ${renderTeamTestHubHtml({ isEn, presetExam: examId })}
</section>`;
  }

  const notifications = Array.isArray(feed.notifications) ? feed.notifications : [];
  const advYears = groupPapersByYear(Array.isArray(feed.advancedPapers) ? feed.advancedPapers : []);
  const mainYears = groupPapersByYear(Array.isArray(feed.mainPapers) ? feed.mainPapers : []);
  const generatedLabel = feed.generatedAt
    ? `${isEn ? 'Auto-fetched' : 'Auto-fetch'}: ${esc(feed.generatedAt.slice(0, 16).replace('T', ' '))} UTC`
    : '';

  const notifHtml =
    notifications.length === 0
      ? `<p class="ep-pattern">${isEn ? 'No notification fetched right now — the sync runs daily from the official NTA site.' : 'अभी कोई सूचना fetch नहीं हुई — sync रोज़ आधिकारिक NTA साइट से चलता है।'}</p>`
      : notifications
          .slice(0, 10)
          .map(
            (nItem) =>
              `<div style="padding:6px 0;border-bottom:1px solid #e2e8f0"><a href="${esc(nItem.url)}" target="_blank" rel="noopener" style="color:#1d4ed8;font-weight:700;font-size:13px;text-decoration:none">${esc(nItem.title)}</a>${nItem.year ? ` <span class="ep-subj">${esc(String(nItem.year))}</span>` : ''}</div>`,
          )
          .join('');

  const advHtml = advYears
    .map(
      (g, gi) =>
        `<details ${gi === 0 ? 'open' : ''} style="border:1px solid #e2e8f0;border-radius:10px;padding:6px 10px;margin:6px 0;background:#f8fafc"><summary style="font-weight:800;font-size:13px;cursor:pointer">JEE Advanced ${g.year} (${g.items.length} ${isEn ? 'papers' : 'पेपर'})</summary><div>${g.items.map((p) => jeeLinkChip(`${p.label || 'Paper'}${p.language ? ' · ' + p.language : ''}`, p.url)).join('')}</div></details>`,
    )
    .join('');

  const mainHtml =
    mainYears.length === 0
      ? `<p class="ep-pattern">${isEn ? 'Main papers will appear here after the next official sync.' : 'Main papers अगली official sync के बाद यहाँ दिखेंगे।'}</p>`
      : mainYears
          .map(
            (g, gi) =>
              `<details ${gi === 0 ? 'open' : ''} style="border:1px solid #e2e8f0;border-radius:10px;padding:6px 10px;margin:6px 0;background:#f8fafc"><summary style="font-weight:800;font-size:13px;cursor:pointer">JEE Main ${g.year} (${g.items.length} ${isEn ? 'papers' : 'पेपर'})</summary><div>${g.items.map((p) => jeeLinkChip(p.title || 'Paper', p.url)).join('')}</div></details>`,
          )
          .join('');

  const sourceLine = (Array.isArray(feed.sources) ? feed.sources : [])
    .map((s) => `${esc(s.name)}: ${esc(s.status)}`)
    .join(' · ');

  const neetYears = groupPapersByYear(Array.isArray(feed.papers) ? feed.papers : []);
  const papersHtml =
    examId === 'NEET'
      ? neetYears.length === 0
        ? `<p class="ep-pattern">${isEn ? 'NEET papers will appear here after the next official sync.' : 'NEET papers अगली official sync के बाद यहाँ दिखेंगे।'}</p>`
        : neetYears
            .map(
              (g, gi) =>
                `<details ${gi === 0 ? 'open' : ''} style="border:1px solid #e2e8f0;border-radius:10px;padding:6px 10px;margin:6px 0;background:#f8fafc"><summary style="font-weight:800;font-size:13px;cursor:pointer">NEET QP ${g.year} (${g.items.length} ${isEn ? 'sets/papers' : 'sets/पेपर'})</summary><div>${g.items.map((p) => jeeLinkChip(p.title || 'Paper', p.url)).join('')}</div></details>`,
            )
            .join('')
      : `<h4 class="ep-h4">${isEn ? '📄 JEE Advanced PYQs — official papers 2007–present' : '📄 JEE Advanced PYQs — आधिकारिक पेपर 2007–अभी'}</h4>
  ${advHtml || `<p class="ep-pattern">${isEn ? 'Archive will appear after sync.' : 'Archive sync के बाद दिखेगा।'}</p>`}
  <h4 class="ep-h4">${isEn ? '📄 JEE Main PYQs — official papers (NTA)' : '📄 JEE Main PYQs — आधिकारिक पेपर (NTA)'}</h4>
  ${mainHtml}`;

  return `${STYLE}
<section class="ep-card" data-jee-feed-card data-official-feed-card data-kind="${examId}" aria-label="${examId} Official">
  <span class="ep-badge">${esc(badgeLabel)}</span>
  <h3 class="ep-title">${esc(cardTitle)}</h3>
  <p class="ep-pattern">${esc(historyLine)}</p>
  ${generatedLabel ? `<p class="ep-note">${generatedLabel}</p>` : ''}

  <h4 class="ep-h4">${isEn ? '🔔 Latest official notifications (auto-fetched)' : '🔔 नवीनतम आधिकारिक सूचनाएँ (auto-fetched)'}</h4>
  ${notifHtml}

  ${papersHtml}
  <p class="ep-note">${isEn ? 'Tap a paper to open the official PDF, then practise it as a timed test. For chapter-wise MCQ practice use the full Test Engine (Class 11–12 PCMB).' : 'किसी पेपर को tap करके आधिकारिक PDF खोलें और timed practice करें। अध्याय-वार MCQ practice के लिए पूरा Test Engine (कक्षा 11–12 PCMB) खोलें।'}</p>
  <button type="button" class="ep-openbtn" data-ep-open-tab="tests">${isEn ? 'Open full Test Engine →' : 'पूरा Test Engine खोलें →'}</button>
  ${renderCompetitivePyqHtml(examId, isEn)}
  ${renderAbhyasChapterWiseHtml(examId, isEn)}
  ${renderTimedMockSectionHtml(examId, isEn)}
  ${renderTeamTestHubHtml({ isEn, presetExam: examId })}
  ${(() => {
    const dstr = analysisOpts?.examDates?.[examId === 'NEET' ? 'neet' : 'jee'];
    const days = dstr ? daysLeftForDate(dstr) : null;
    return days !== null && days >= 0
      ? `<p class="ep-note">📅 ${esc(examId)}: <strong>${days} ${isEn ? 'days left' : 'दिन बचे'}</strong> (${esc(dstr || '')})</p>`
      : '';
  })()}
  ${analysisOpts?.attempts ? renderAnalysisDashboardHtml({ isEn, scope: examId, attempts: analysisOpts.attempts, completedKeys: analysisOpts.completedKeys }) : ''}
  ${sourceLine ? `<p class="ep-note">Sources: ${sourceLine}</p>` : ''}
</section>`;
}

// Lazy PYQ bundle attached after the exam-pack UI module loads (never at boot).
// Populated by main.ts via dynamic import of @shared/data/examPackPyqData.
let examPackPyqBundle: ExamPackPyqDataBundle | null = null;
export function attachExamPackPyqData(bundle: ExamPackPyqDataBundle): void {
  examPackPyqBundle = bundle;
}
export function getExamPackPyqBundle(): ExamPackPyqDataBundle | null {
  return examPackPyqBundle;
}
