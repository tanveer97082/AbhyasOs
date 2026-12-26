import { esc } from '../mathSanitizer';
import type { ExamPackBindCallbacks, OpenReportContext, QuestionReport } from './shared';

// Question Report (har question par shaq report karne ka system)
// Button har question card par hota hai; modal mein reason select + detail
// likhne + sahi jawab batane ka option hai. Report pehle device par save
// hoti hai (localStorage queue), phir runtime callback se Firebase par
// jati hai (main: masterFirebase, portal: bridge upsert).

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
