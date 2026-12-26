import { esc } from '../mathSanitizer';
import { buildAdvancedMcqHtml } from '../bsebBlueprint';
import { EXAM_TRACK_PACKS, type ExamTrackPack, type ExamPackQuestion } from '../../data/examTrackPacks';
import { saveExamDate } from './attemptsAndDates';
import {
  EP_STYLE,
  toggleExtraSyllabusBlocks,
  type ExamDateKey,
  type ExamPackBindCallbacks,
  type ExamPackRenderOptions,
} from './shared';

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

  return `${EP_STYLE}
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

export function bindExamPackCardControls(doc: ParentNode, callbacks: ExamPackBindCallbacks): void {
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
      toggleExtraSyllabusBlocks(wrap, btn, '[data-syllabus-extra]');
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
}
