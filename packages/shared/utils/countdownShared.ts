import { computeExamCountdown } from '../data/examCalendarData';
import { esc } from './mathSanitizer';

export interface CountdownSlotView {
  subjectId: string;
  labelEn: string;
  labelHi: string;
  dateEn?: string;
  dateHi?: string;
  dateLabelEn?: string;
  dateLabelHi?: string;
  examIso: string;
}

export interface RenderCountdownCardOptions {
  year: number;
  availYears: number[];
  activeSlot: CountdownSlotView;
  pills: CountdownSlotView[];
  selectedSubjectId: string;
  useEn: boolean;
  daysId: string;
  hoursId: string;
  minsId: string;
  kickerText: string;
  yearAriaLabel: string;
  daysLabel: string;
  hoursLabel: string;
  minsLabel: string;
  padDays?: boolean;
}

export function renderCountdownCardHtml(opts: RenderCountdownCardOptions): string {
  const cdParts = computeExamCountdown(opts.activeSlot.examIso);
  const subLabel = opts.useEn ? opts.activeSlot.labelEn : opts.activeSlot.labelHi;
  const subDate = opts.useEn
    ? (opts.activeSlot.dateEn || opts.activeSlot.dateLabelEn || '')
    : (opts.activeSlot.dateHi || opts.activeSlot.dateLabelHi || '');
  const daysStr = opts.padDays ? String(cdParts.days).padStart(2, '0') : String(cdParts.days);
  return `
      <section class="countdown-card">
        <div class="countdown-head">
          <div style="min-width:0;">
            <div class="countdown-kicker">🎯 ${esc(opts.kickerText)}</div>
            <div class="countdown-sub">${esc(subLabel)}${subDate ? ` · ${esc(subDate)}` : ''}</div>
          </div>
          <div class="countdown-year-pills" role="group" aria-label="${esc(opts.yearAriaLabel)}">
            ${opts.availYears.map((yr) => `<button type="button" class="countdown-year-btn ${yr === opts.year ? 'active' : ''}" data-cd-year="${yr}">${yr}</button>`).join('')}
          </div>
        </div>
        <div class="countdown-grid">
          <div class="countdown-box">
            <div class="countdown-val" id="${esc(opts.daysId)}">${daysStr}</div>
            <div class="countdown-lbl">${esc(opts.daysLabel)}</div>
          </div>
          <div class="countdown-box">
            <div class="countdown-val" id="${esc(opts.hoursId)}">${String(cdParts.hours).padStart(2, '0')}</div>
            <div class="countdown-lbl">${esc(opts.hoursLabel)}</div>
          </div>
          <div class="countdown-box">
            <div class="countdown-val" id="${esc(opts.minsId)}">${String(cdParts.mins).padStart(2, '0')}</div>
            <div class="countdown-lbl">${esc(opts.minsLabel)}</div>
          </div>
        </div>
        <div class="countdown-pills">
          ${opts.pills
            .map(
              (item) => `
            <button type="button" class="countdown-pill ${item.subjectId === opts.selectedSubjectId ? 'active' : ''}" data-cd-sub="${esc(item.subjectId)}">${esc(opts.useEn ? item.labelEn : item.labelHi)}</button>
          `,
            )
            .join('')}
        </div>
      </section>
    `;
}

export function updateCountdownDom(
  examIso: string,
  daysId: string,
  hoursId: string,
  minsId: string,
  fallbackDaysId?: string,
  fallbackHoursId?: string,
  fallbackMinsId?: string,
): void {
  const p = computeExamCountdown(examIso);
  const dEl = document.getElementById(daysId) || (fallbackDaysId ? document.getElementById(fallbackDaysId) : null);
  const hEl = document.getElementById(hoursId) || (fallbackHoursId ? document.getElementById(fallbackHoursId) : null);
  const mEl = document.getElementById(minsId) || (fallbackMinsId ? document.getElementById(fallbackMinsId) : null);
  if (dEl) dEl.textContent = String(p.days);
  if (hEl) hEl.textContent = String(p.hours).padStart(2, '0');
  if (mEl) mEl.textContent = String(p.mins).padStart(2, '0');
}
