import { esc } from '../mathSanitizer';
import { scoreExamAttempt } from '../../data/examScoring';
import type { CompetitiveExamId } from '../../data/syllabusScope';
import { loadAbhyasChapterData } from './abhyasBank';
import { getWeakestChapterGroups, loadAttempts, recordAttempts } from './attemptsAndDates';
import {
  bankItemToCompetitivePyq,
  bankItemToMistake,
  competitiveQuestionHtml,
  formatMockClock,
  prioritizeByQualityTier,
  renderMockPaletteButtons,
  type AbhyasBankQuestion,
  type AttemptRecord,
  type ExamPackBindCallbacks,
  type QuestionMistakeItem,
} from './shared';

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

export function initTimedMockSection(doc: ParentNode, callbacks: ExamPackBindCallbacks = {}): void {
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
      paletteEl.innerHTML = renderMockPaletteButtons(pool.length, currentIdx, answers, 'data-mock-pal');
      progressEl.textContent = `${currentIdx + 1} / ${pool.length} · ${isEn ? 'Answered' : 'उत्तर दिए'}: ${answers.size}`;
    };

    const renderCurrent = (): void => {
      const item = pool[currentIdx];
      if (!item) return;
      const comp = bankItemToCompetitivePyq(exam, item.subject, item.chapterLabel, item.raw, isEn);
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
          mistakes.push(bankItemToMistake(item.subjectId, item.chapterId, item.raw));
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
      const scoredMock = scoreExamAttempt({
        mcqs: pool.map((item) => ({ correctIndex: Number(item.raw.correctIndex || 0) })),
        mcqAnswers: Object.fromEntries(answers.entries()),
        rules: { marksPerCorrect: 4, negativeMark: 1 },
      });
      const score = scoredMock.totalEarned;
      const maxScore = scoredMock.totalMax;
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
                picked.push(...prioritizeByQualityTier(flat, (item) => item.raw.qualityTier, shuffle).slice(0, perChapter));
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
                picked.push(...prioritizeByQualityTier(flat, (item) => item.raw.qualityTier, shuffle).slice(0, count));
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
            timerEl.textContent = formatMockClock(remainingSec);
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
              timerEl.textContent = formatMockClock(Math.max(0, remainingSec));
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
