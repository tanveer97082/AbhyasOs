import { esc } from './mathSanitizer';

export interface ExamKpiCard {
  label: string;
  value: string;
  valueStyle?: string;
}

export type ExamKpiVariant = 'history' | 'cbt-portal' | 'cbt-main';

/**
 * Render a 4-card KPI grid uniformly across Test History Hub and Post-Submit Exam Analytics.
 */
export function renderExamKpiGridHtml(
  cards: ExamKpiCard[],
  variant: ExamKpiVariant = 'history',
): string {
  const gridCls =
    variant === 'history'
      ? 'th-kpi-grid'
      : variant === 'cbt-portal'
        ? 'cbt-kpi-grid'
        : 'kpi-grid cbt-analytics-kpis';
  const cardCls =
    variant === 'history' ? 'th-kpi-card' : variant === 'cbt-portal' ? 'cbt-kpi-box' : 'kpi-card';
  const lblCls =
    variant === 'history' ? 'th-kpi-label' : variant === 'cbt-portal' ? 'cbt-kpi-lbl' : 'kpi-label';
  const valCls =
    variant === 'history' ? 'th-kpi-val' : variant === 'cbt-portal' ? 'cbt-kpi-val' : 'kpi-val';

  return `<div class="${gridCls}">${cards
    .map(
      (c) =>
        `<div class="${cardCls}"><div class="${lblCls}">${esc(c.label)}</div><div class="${valCls}"${c.valueStyle ? ` style="${esc(c.valueStyle)}"` : ''}>${esc(c.value)}</div></div>`,
    )
    .join('')}</div>`;
}

export type QuestionReviewStatus = 'correct' | 'wrong' | 'unattempted' | 'skipped';

export interface QuestionStatusBadgeOptions {
  label: string;
  isExtraIgnored?: boolean;
  ignoredLabel?: string;
}

/**
 * Render a consistent question-review status pill (`st-ok` / `st-bad` / `st-skip`)
 * and optional BSEB excess-attempt ignored tag.
 */
export function renderQuestionStatusBadgeHtml(
  status: QuestionReviewStatus,
  opts: QuestionStatusBadgeOptions,
): string {
  const statusCls = status === 'correct' ? 'st-ok' : status === 'wrong' ? 'st-bad' : 'st-skip';
  const extraHtml = opts.isExtraIgnored
    ? ` <span class="omr-tag-extra">⚠ ${esc(opts.ignoredLabel || 'Extra · Ignored')}</span>`
    : '';
  return `<span class="cbt-review-status ${statusCls}">${esc(opts.label)}</span>${extraHtml}`;
}

export interface CbtPaletteLegendCounts {
  answered: number;
  notAnswered: number;
  notVisited: number;
  marked: number;
  answeredMarked: number;
}

export interface CbtPaletteLegendLabels {
  answered: string;
  notAnswered: string;
  notVisited: string;
  marked: string;
  answeredMarked: string;
}

/**
 * Render the 5-status CBT question palette legend uniformly.
 */
export function renderCbtPaletteLegendHtml(
  counts: CbtPaletteLegendCounts,
  labels: CbtPaletteLegendLabels,
  variant: 'main' | 'portal' = 'main',
): string {
  const wrapCls = variant === 'portal' ? 'cbt-palette-legend' : 'cbt-legend-grid';
  const wideCls = variant === 'main' ? ' cbt-legend-wide' : '';
  return `
    <div class="${wrapCls}" aria-label="Status Legend">
      <div class="cbt-legend-item"><span class="cbt-legend-dot st-answered">✓</span><span>${esc(labels.answered)} (${counts.answered})</span></div>
      <div class="cbt-legend-item"><span class="cbt-legend-dot st-not-answered">!</span><span>${esc(labels.notAnswered)} (${counts.notAnswered})</span></div>
      <div class="cbt-legend-item"><span class="cbt-legend-dot st-not-visited">·</span><span>${esc(labels.notVisited)} (${counts.notVisited})</span></div>
      <div class="cbt-legend-item"><span class="cbt-legend-dot st-marked">★</span><span>${esc(labels.marked)} (${counts.marked})</span></div>
      <div class="cbt-legend-item${wideCls}"><span class="cbt-legend-dot st-answered-marked">${variant === 'main' ? '★<i class="cbt-mini-check">✓</i>' : '✓'}</span><span>${esc(labels.answeredMarked)} (${counts.answeredMarked})</span></div>
    </div>
  `;
}

export interface CbtSubmitSummaryRow {
  label: string;
  capText: string;
  answered: number;
  unanswered: number;
  marked: number;
  notVisited: number;
}

export interface CbtSubmitSummaryHeaders {
  section: string;
  answered: string;
  unanswered: string;
  marked: string;
  notVisited: string;
}

/**
 * Render the section-wise confirmation table in the CBT Submit Exam modal.
 */
export function renderCbtSubmitSummaryTableHtml(
  rows: CbtSubmitSummaryRow[],
  headers: CbtSubmitSummaryHeaders,
): string {
  return `
    <table class="cbt-summary-table">
      <thead>
        <tr>
          <th>${esc(headers.section)}</th>
          <th>${esc(headers.answered)}</th>
          <th>${esc(headers.unanswered)}</th>
          <th>${esc(headers.marked)}</th>
          <th>${esc(headers.notVisited)}</th>
        </tr>
      </thead>
      <tbody>
        ${rows
          .map(
            (r) => `
          <tr>
            <td><strong>${esc(r.label)}</strong><div class="cbt-sum-cap">${esc(r.capText)}</div></td>
            <td class="cbt-sum-green">${r.answered}</td>
            <td class="cbt-sum-red">${r.unanswered}</td>
            <td class="cbt-sum-purple">${r.marked}</td>
            <td class="cbt-sum-grey">${r.notVisited}</td>
          </tr>`,
          )
          .join('')}
      </tbody>
    </table>
  `;
}

export interface HistoryAttemptCardParams {
  id: string;
  title: string;
  subjectHindi: string;
  modeLabel?: string;
  timestampText: string;
  durationText: string;
  percentage: number;
  scoreText: string;
  tierClass: string;
  tierLabel: string;
  correctCount: number;
  wrongCount: number;
  leftCount: number;
  poolNote?: string;
  integrityText: string;
  integrityClass: 'verified' | 'warn' | 'danger';
  correctLabel: string;
  wrongLabel: string;
  leftLabel: string;
  reviewLabel: string;
  retryLabel: string;
  exportPdfLabel: string;
  attrPrefix: 'th' | 'pth';
}

/**
 * Render a single Test History attempt card uniformly across main app and offline portal.
 */
export function renderHistoryAttemptCardHtml(p: HistoryAttemptCardParams): string {
  const idEsc = esc(p.id);
  const pfx = p.attrPrefix;
  return `
    <article class="th-attempt-card">
      <div class="th-attempt-top">
        <div class="th-attempt-info">
          <div class="th-attempt-title">${esc(p.title)}</div>
          <div class="th-attempt-meta">
            <span>${esc(p.subjectHindi)}</span>
            ${p.modeLabel ? `<span aria-hidden="true">·</span><span>${esc(p.modeLabel)}</span>` : ''}
            <span aria-hidden="true">·</span>
            <span>${esc(p.timestampText)}</span>
            <span aria-hidden="true">·</span>
            <span>⏱ ${esc(p.durationText)}</span>
          </div>
        </div>
        <div class="th-score-chip ${esc(p.tierClass)}">
          <span class="th-score-val">${p.percentage}%</span>
          <span class="th-score-lbl">${esc(p.scoreText)} · ${esc(p.tierLabel)}</span>
        </div>
      </div>

      <div class="th-attempt-stats">
        <span class="th-stat-ok">✓ ${p.correctCount} ${esc(p.correctLabel)}</span>
        <span class="th-stat-sep" aria-hidden="true">·</span>
        <span class="th-stat-bad">✗ ${p.wrongCount} ${esc(p.wrongLabel)}</span>
        <span class="th-stat-sep" aria-hidden="true">·</span>
        <span class="th-stat-skip">○ ${p.leftCount} ${esc(p.leftLabel)}${esc(p.poolNote || '')}</span>
        <span class="th-stat-sep" aria-hidden="true">·</span>
        <span class="th-integrity-inline ${esc(p.integrityClass)}">${esc(p.integrityText)}</span>
      </div>

      <div class="th-attempt-actions">
        <button type="button" class="btn btn-sm th-act-btn" data-${pfx}-review="${idEsc}">🔍 ${esc(p.reviewLabel)}</button>
        <button type="button" class="btn btn-sm th-act-btn" data-${pfx}-retry="${idEsc}">🔁 ${esc(p.retryLabel)}</button>
        <button type="button" class="btn btn-sm th-act-btn" data-${pfx}-pdf="${idEsc}">📥 ${esc(p.exportPdfLabel)}</button>
      </div>
    </article>
  `;
}
