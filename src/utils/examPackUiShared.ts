import { esc } from './mathSanitizer';
import { EXAM_TRACK_PACKS, type ExamTrackPack, type ExamPackQuestion } from '../data/examTrackPacks';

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
  return `<div class="ep-q" data-ep-question>
    <div class="ep-subj">${esc(qItem.subject)} · Q${idx + 1}</div>
    <p class="ep-qtext">${esc(qText)}</p>
    <div class="ep-opts">${opts}</div>
    <div class="ep-explain" data-ep-explain>${esc(explain)}</div>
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

export interface ExamPackBindCallbacks {
  onTrackChange?: (trackId: string) => void;
  onOpenTab?: (tab: 'notes' | 'revision' | 'tests') => void;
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
  const total = quizEl.querySelectorAll('[data-ep-question]').length;
  scoreEl.textContent = `${correct} / ${total} · Attempted: ${attempted}`;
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
    resultEl.textContent = `Score: ${correct} / ${total} · Attempted: ${attempted} · ${Math.round((correct / Math.max(1, total)) * 100)}%`;
    resultEl.classList.add('ep-show');
  }
}

/**
 * Bind all Exam-Pack interactions inside root. Call after every render
 * (elements are recreated each render, like the rest of the app binders).
 */
export function bindExamPackEvents(root: ParentNode, callbacks: ExamPackBindCallbacks = {}): void {
  const doc = (root as Document).querySelectorAll ? root : document;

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
}
