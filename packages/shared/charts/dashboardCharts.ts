import * as d3 from 'd3';

export interface SubjectCompletionDatum {
  subjectId: string;
  label: string;
  completed: number;
  total: number;
  pct: number;
  isRtl?: boolean;
}

export interface TestTrendDatum {
  id: string;
  title: string;
  subjectId: string;
  subjectLabel: string;
  percentage: number;
  mcqEarned: number;
  mcqMax: number;
  subjEarned: number;
  subjMax: number;
  date: string;
}

export interface DashboardChartsOptions {
  isDark: boolean;
  isEnglishUi: boolean;
  overallCompleted: number;
  overallTotal: number;
  overallPct: number;
  subjects: SubjectCompletionDatum[];
  history: TestTrendDatum[];
  selectedTrendSubject: string;
  onSelectSubject?: (_subjectId: string) => void;
  onStartFirstTest?: () => void;
}

function readThemeVar(name: string, fallback: string): string {
  if (typeof window === 'undefined' || !document.documentElement) return fallback;
  const val = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return val || fallback;
}

function getPalette(isDark: boolean) {
  const base = isDark
    ? {
        ink: '#F8FAFC',
        muted: '#94A3B8',
        grid: '#1E293B',
        track: '#111827',
        trackStroke: '#27272A',
        brand: '#2DD4BF',
        brandDeep: '#14B8A6',
        ok: '#34D399',
        warn: '#FBBF24',
        danger: '#F87171',
        cardBg: '#0A0A0A',
        dotStroke: '#000000',
      }
    : {
        ink: '#0F172A',
        muted: '#64748B',
        grid: '#E2E8F0',
        track: '#F1F5F9',
        trackStroke: '#E2E8F0',
        brand: '#0F766E',
        brandDeep: '#115E59',
        ok: '#059669',
        warn: '#D97706',
        danger: '#DC2626',
        cardBg: '#FFFFFF',
        dotStroke: '#FFFFFF',
      };

  const cardBg = readThemeVar('--bg-card', readThemeVar('--card', base.cardBg));
  const bgElev = readThemeVar('--bg-elevated', readThemeVar('--bg', base.track));
  const border = readThemeVar('--border-subtle', readThemeVar('--border', base.grid));
  return {
    ink: readThemeVar('--text-primary', readThemeVar('--ink', base.ink)),
    muted: readThemeVar('--text-secondary', readThemeVar('--muted', base.muted)),
    grid: border,
    track: bgElev,
    trackStroke: border,
    brand: readThemeVar('--brand', base.brand),
    brandDeep: readThemeVar('--brand-dark', base.brandDeep),
    ok: readThemeVar('--ok', base.ok),
    warn: readThemeVar('--warn', base.warn),
    danger: readThemeVar('--danger', base.danger),
    cardBg,
    dotStroke: cardBg,
  };
}

function scoreColor(pct: number, p: ReturnType<typeof getPalette>): string {
  if (pct >= 75) return p.ok;
  if (pct >= 45) return p.brand;
  if (pct > 0) return p.warn;
  return p.muted;
}

function formatShortDate(raw: string): string {
  if (!raw) return '';
  const parts = raw.slice(0, 10).split('-');
  if (parts.length !== 3) return raw.slice(0, 10);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const mIdx = Math.max(0, Math.min(11, Number(parts[1]) - 1));
  const day = Number(parts[2]) || 1;
  return `${day} ${months[mIdx]}`;
}

export function renderD3ChapterCompletionChart(
  container: HTMLElement,
  opts: DashboardChartsOptions,
): void {
  const palette = getPalette(opts.isDark);
  const root = d3.select(container);
  root.selectAll('*').remove();

  const subjects = opts.subjects;
  const width = Math.max(300, Math.round(container.getBoundingClientRect().width || 360));
  const isCompact = width < 440;

  const layout = root
    .append('div')
    .attr('class', isCompact ? 'd3-ch-layout compact' : 'd3-ch-layout');

  // 1. Radial Overall Progress Donut (D3 arc)
  const ringSize = isCompact ? 116 : 132;
  const outerR = ringSize / 2 - 6;
  const innerR = outerR - 11;

  const ringWrap = layout.append('div').attr('class', 'd3-ring-wrap');
  const ringSvg = ringWrap
    .append('svg')
    .attr('viewBox', `0 0 ${ringSize} ${ringSize}`)
    .attr('width', ringSize)
    .attr('height', ringSize)
    .attr('role', 'img')
    .attr(
      'aria-label',
      `${opts.overallPct}% syllabus chapters completed (${opts.overallCompleted} of ${opts.overallTotal})`,
    );

  const ringG = ringSvg
    .append('g')
    .attr('transform', `translate(${ringSize / 2},${ringSize / 2})`);

  const fullArc = d3
    .arc<unknown>()
    .innerRadius(innerR)
    .outerRadius(outerR)
    .startAngle(0)
    .endAngle(Math.PI * 2);

  ringG
    .append('path')
    .attr('d', fullArc({}) || '')
    .attr('fill', palette.track)
    .attr('stroke', palette.trackStroke)
    .attr('stroke-width', 1);

  const clampedPct = Math.max(0, Math.min(100, opts.overallPct));
  if (clampedPct > 0) {
    const progressArc = d3
      .arc<unknown>()
      .innerRadius(innerR)
      .outerRadius(outerR)
      .cornerRadius(6)
      .startAngle(0)
      .endAngle((clampedPct / 100) * Math.PI * 2);

    ringG
      .append('path')
      .attr('d', progressArc({}) || '')
      .attr('fill', clampedPct >= 75 ? palette.ok : palette.brand);
  }

  ringG
    .append('text')
    .attr('text-anchor', 'middle')
    .attr('dy', '-0.05em')
    .attr('fill', palette.ink)
    .style('font-size', isCompact ? '20px' : '22px')
    .style('font-weight', '800')
    .style('font-variant-numeric', 'tabular-nums')
    .text(`${clampedPct}%`);

  ringG
    .append('text')
    .attr('text-anchor', 'middle')
    .attr('dy', '1.35em')
    .attr('fill', palette.muted)
    .style('font-size', '10.5px')
    .style('font-weight', '700')
    .style('font-variant-numeric', 'tabular-nums')
    .text(`${opts.overallCompleted}/${opts.overallTotal} ${opts.isEnglishUi ? 'Ch' : 'अध्याय'}`);

  // 2. Per-Subject Horizontal D3 Progress Bars
  const barsWrap = layout.append('div').attr('class', 'd3-bars-wrap');
  const barChartW = Math.max(220, isCompact ? width - 20 : width - ringSize - 32);
  const rowH = 30;
  const margin = { top: 4, right: 64, bottom: 4, left: 86 };
  const innerW = Math.max(90, barChartW - margin.left - margin.right);
  const chartH = Math.max(rowH * Math.max(1, subjects.length) + margin.top + margin.bottom, 120);

  const barSvg = barsWrap
    .append('svg')
    .attr('viewBox', `0 0 ${barChartW} ${chartH}`)
    .attr('width', '100%')
    .attr('height', chartH)
    .attr('role', 'img')
    .attr('aria-label', 'Chapter completion progress by subject');

  const g = barSvg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

  const yScale = d3
    .scaleBand<string>()
    .domain(subjects.map((s) => s.subjectId))
    .range([0, chartH - margin.top - margin.bottom])
    .padding(0.28);

  const xScale = d3.scaleLinear().domain([0, 100]).range([0, innerW]);

  const rows = g
    .selectAll<SVGGElement, SubjectCompletionDatum>('g.d3-sub-row')
    .data(subjects, (d) => d.subjectId)
    .enter()
    .append('g')
    .attr('class', 'd3-sub-row')
    .attr('transform', (d) => `translate(0,${yScale(d.subjectId) ?? 0})`)
    .style('cursor', opts.onSelectSubject ? 'pointer' : 'default')
    .on('click', (_ev, d) => {
      opts.onSelectSubject?.(d.subjectId);
    });

  rows.append('title').text((d) => `${d.label}: ${d.completed}/${d.total} (${d.pct}%)`);

  const barH = Math.max(10, Math.min(14, yScale.bandwidth()));
  const barY = (yScale.bandwidth() - barH) / 2;

  // Subject labels
  rows
    .append('text')
    .attr('x', -8)
    .attr('y', yScale.bandwidth() / 2)
    .attr('dy', '0.35em')
    .attr('text-anchor', 'end')
    .attr('fill', palette.ink)
    .style('font-size', '11.5px')
    .style('font-weight', '700')
    .text((d) => (d.label.length > 13 ? `${d.label.slice(0, 12)}…` : d.label));

  // Background track
  rows
    .append('rect')
    .attr('x', 0)
    .attr('y', barY)
    .attr('width', innerW)
    .attr('height', barH)
    .attr('rx', barH / 2)
    .attr('fill', palette.track)
    .attr('stroke', palette.trackStroke)
    .attr('stroke-width', 0.8);

  // Filled completion bar
  rows
    .append('rect')
    .attr('x', 0)
    .attr('y', barY)
    .attr('width', (d) => (d.pct > 0 ? Math.max(6, xScale(Math.min(100, d.pct))) : 0))
    .attr('height', barH)
    .attr('rx', barH / 2)
    .attr('fill', (d) => scoreColor(d.pct, palette));

  // Right tabular value label
  rows
    .append('text')
    .attr('x', innerW + 8)
    .attr('y', yScale.bandwidth() / 2)
    .attr('dy', '0.35em')
    .attr('text-anchor', 'start')
    .attr('fill', (d) => (d.completed > 0 ? palette.ink : palette.muted))
    .style('font-size', '11px')
    .style('font-weight', '800')
    .style('font-variant-numeric', 'tabular-nums')
    .text((d) => `${d.completed}/${d.total}`);
}

export function renderD3PerformanceTrendChart(
  container: HTMLElement,
  opts: DashboardChartsOptions,
): void {
  const palette = getPalette(opts.isDark);
  const root = d3.select(container);
  root.selectAll('*').remove();

  // Chronological order (oldest -> newest), capped at latest 18 tests for clarity
  const filtered = opts.history
    .filter((h) => opts.selectedTrendSubject === 'all' || h.subjectId === opts.selectedTrendSubject)
    .slice(0, 18)
    .reverse();

  const width = Math.max(300, Math.round(container.getBoundingClientRect().width || 380));
  const height = 196;
  const margin = { top: 18, right: 16, bottom: 30, left: 36 };
  const innerW = Math.max(180, width - margin.left - margin.right);
  const innerH = height - margin.top - margin.bottom;

  // Empty state: crisp D3 target axis preview + CTA
  if (filtered.length === 0) {
    const svg = root
      .append('svg')
      .attr('viewBox', `0 0 ${width} ${140}`)
      .attr('width', '100%')
      .attr('height', 140)
      .attr('role', 'img')
      .attr('aria-label', 'No test history yet');

    const g = svg.append('g').attr('transform', `translate(${margin.left},14)`);
    const y = d3.scaleLinear().domain([0, 100]).range([92, 0]);
    [0, 50, 75, 100].forEach((tick) => {
      g.append('line')
        .attr('x1', 0)
        .attr('x2', innerW)
        .attr('y1', y(tick))
        .attr('y2', y(tick))
        .attr('stroke', tick === 75 ? palette.ok : palette.grid)
        .attr('stroke-dasharray', tick === 75 ? '4 4' : '2 3')
        .attr('stroke-opacity', tick === 75 ? 0.7 : 0.9);
      g.append('text')
        .attr('x', -6)
        .attr('y', y(tick))
        .attr('dy', '0.32em')
        .attr('text-anchor', 'end')
        .attr('fill', palette.muted)
        .style('font-size', '9.8px')
        .style('font-weight', '700')
        .text(`${tick}%`);
    });

    g.append('text')
      .attr('x', innerW / 2)
      .attr('y', 52)
      .attr('text-anchor', 'middle')
      .attr('fill', palette.muted)
      .style('font-size', '12px')
      .style('font-weight', '700')
      .text(
        opts.isEnglishUi
          ? 'Complete a test to plot your BSEB score trend'
          : 'अपना स्कोर ट्रेंड देखने के लिए पहला टेस्ट दें',
      );

    if (opts.onStartFirstTest) {
      const ctaWrap = root.append('div').style('text-align', 'center').style('margin-top', '4px');
      ctaWrap
        .append('button')
        .attr('type', 'button')
        .attr('class', 'btn btn-primary btn-sm')
        .text(opts.isEnglishUi ? '▶ Take a Practice Test' : '▶ प्रैक्टिस टेस्ट शुरू करें')
        .on('click', () => opts.onStartFirstTest?.());
    }
    return;
  }

  // Summary readout bar (Avg, Best, Latest delta)
  const avgPct = Math.round(
    filtered.reduce((acc, item) => acc + item.percentage, 0) / Math.max(1, filtered.length),
  );
  const bestPct = Math.max(...filtered.map((d) => d.percentage));
  const latest = filtered[filtered.length - 1];
  const prev = filtered.length >= 2 ? filtered[filtered.length - 2] : null;
  const delta = prev ? latest.percentage - prev.percentage : null;

  const summary = root.append('div').attr('class', 'd3-trend-summary');
  summary
    .append('span')
    .html(
      `${opts.isEnglishUi ? 'Avg' : 'औसत'} <strong>${avgPct}%</strong> · ${opts.isEnglishUi ? 'Best' : 'सर्वश्रेष्ठ'} <strong>${bestPct}%</strong> · ${opts.isEnglishUi ? 'Tests' : 'टेस्ट'} <strong>${filtered.length}</strong>`,
    );

  if (delta !== null) {
    const sign = delta > 0 ? '+' : '';
    const deltaCls = delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat';
    summary
      .append('span')
      .attr('class', `d3-delta ${deltaCls}`)
      .text(
        `${delta > 0 ? '↗' : delta < 0 ? '↘' : '→'} ${sign}${delta}% ${opts.isEnglishUi ? 'vs prev' : 'पिछले से'}`,
      );
  } else {
    summary
      .append('span')
      .attr('class', 'd3-delta flat')
      .text(`${opts.isEnglishUi ? 'Latest' : 'नवीनतम'}: ${latest.percentage}%`);
  }

  // Interactive inspected point detail strip (updates cleanly on hover/tap — works great on touch!)
  const detailBar = root.append('div').attr('class', 'd3-trend-detail');

  function escChartText(v: string): string {
    return String(v || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function updateDetail(d: TestTrendDatum, index: number) {
    const scoreStr =
      d.mcqMax + d.subjMax > 0
        ? ` · ${d.mcqEarned + d.subjEarned}/${d.mcqMax + d.subjMax}M`
        : '';
    detailBar.html(
      `<span class="d3-detail-title">#${index + 1} · ${escChartText(d.subjectLabel)} · ${formatShortDate(d.date)}</span>` +
        `<strong class="d3-detail-score" style="color:${scoreColor(d.percentage, palette)}">${d.percentage}%${scoreStr}</strong>`,
    );
  }
  updateDetail(latest, filtered.length - 1);

  const svg = root
    .append('svg')
    .attr('viewBox', `0 0 ${width} ${height}`)
    .attr('width', '100%')
    .attr('height', height)
    .attr('role', 'img')
    .attr('aria-label', 'Test score performance trend over time');

  const gradId = `d3TrendGrad_${Math.random().toString(36).slice(2, 8)}`;
  const defs = svg.append('defs');
  const grad = defs
    .append('linearGradient')
    .attr('id', gradId)
    .attr('x1', '0%')
    .attr('y1', '0%')
    .attr('x2', '0%')
    .attr('y2', '100%');
  grad.append('stop').attr('offset', '0%').attr('stop-color', palette.brand).attr('stop-opacity', 0.34);
  grad.append('stop').attr('offset', '100%').attr('stop-color', palette.brand).attr('stop-opacity', 0.02);

  const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

  const xScale = d3
    .scaleLinear()
    .domain([0, Math.max(1, filtered.length - 1)])
    .range([0, innerW]);

  const yScale = d3.scaleLinear().domain([0, 100]).range([innerH, 0]);

  // Horizontal gridlines + Y labels
  [0, 25, 50, 75, 100].forEach((tick) => {
    const isTarget = tick === 75;
    g.append('line')
      .attr('x1', 0)
      .attr('x2', innerW)
      .attr('y1', yScale(tick))
      .attr('y2', yScale(tick))
      .attr('stroke', isTarget ? palette.ok : palette.grid)
      .attr('stroke-width', isTarget ? 1.2 : 1)
      .attr('stroke-dasharray', isTarget ? '4 4' : tick === 0 ? '' : '2 3')
      .attr('stroke-opacity', isTarget ? 0.8 : 0.9);

    g.append('text')
      .attr('x', -7)
      .attr('y', yScale(tick))
      .attr('dy', '0.32em')
      .attr('text-anchor', 'end')
      .attr('fill', isTarget ? palette.ok : palette.muted)
      .style('font-size', '9.8px')
      .style('font-weight', isTarget ? '800' : '600')
      .style('font-variant-numeric', 'tabular-nums')
      .text(`${tick}%`);
  });

  // 75% mastery benchmark label
  g.append('text')
    .attr('x', innerW)
    .attr('y', yScale(75) - 4)
    .attr('text-anchor', 'end')
    .attr('fill', palette.ok)
    .style('font-size', '9.2px')
    .style('font-weight', '800')
    .text(opts.isEnglishUi ? '75% Mastery' : '75% लक्ष्य');

  const xPos = (idx: number) => (filtered.length === 1 ? innerW / 2 : xScale(idx));

  if (filtered.length >= 2) {
    const areaGen = d3
      .area<TestTrendDatum>()
      .x((_d, i) => xPos(i))
      .y0(innerH)
      .y1((d) => yScale(Math.max(0, Math.min(100, d.percentage))))
      .curve(d3.curveMonotoneX);

    const lineGen = d3
      .line<TestTrendDatum>()
      .x((_d, i) => xPos(i))
      .y((d) => yScale(Math.max(0, Math.min(100, d.percentage))))
      .curve(d3.curveMonotoneX);

    g.append('path').datum(filtered).attr('d', areaGen).attr('fill', `url(#${gradId})`);

    g.append('path')
      .datum(filtered)
      .attr('d', lineGen)
      .attr('fill', 'none')
      .attr('stroke', palette.brand)
      .attr('stroke-width', 2.4)
      .attr('stroke-linecap', 'round');
  } else {
    // Single data point vertical drop guide
    const singleY = yScale(Math.max(0, Math.min(100, filtered[0].percentage)));
    g.append('line')
      .attr('x1', xPos(0))
      .attr('x2', xPos(0))
      .attr('y1', singleY)
      .attr('y2', innerH)
      .attr('stroke', palette.brand)
      .attr('stroke-width', 2)
      .attr('stroke-dasharray', '3 3');
  }

  // X-axis tick labels (prevent overlap: max ~5 labels)
  const maxLabels = Math.min(filtered.length, innerW < 260 ? 4 : 5);
  const step = Math.max(1, Math.ceil((filtered.length - 1) / Math.max(1, maxLabels - 1)));
  filtered.forEach((d, idx) => {
    const showLabel =
      filtered.length === 1 || idx === 0 || idx === filtered.length - 1 || idx % step === 0;
    if (!showLabel) return;
    g.append('text')
      .attr('x', xPos(idx))
      .attr('y', innerH + 18)
      .attr('text-anchor', idx === 0 && filtered.length > 1 ? 'start' : idx === filtered.length - 1 && filtered.length > 1 ? 'end' : 'middle')
      .attr('fill', palette.muted)
      .style('font-size', '9.6px')
      .style('font-weight', '700')
      .style('font-variant-numeric', 'tabular-nums')
      .text(formatShortDate(d.date) || `#${idx + 1}`);
  });

  // Active point focus ring
  const focusRing = g
    .append('circle')
    .attr('cx', xPos(filtered.length - 1))
    .attr('cy', yScale(latest.percentage))
    .attr('r', 9)
    .attr('fill', palette.brand)
    .attr('fill-opacity', 0.18)
    .attr('pointer-events', 'none');

  // Data points with generous tap/hover hit targets
  const pts = g
    .selectAll<SVGGElement, TestTrendDatum>('g.d3-pt')
    .data(filtered)
    .enter()
    .append('g')
    .attr('class', 'd3-pt')
    .style('cursor', 'pointer');

  pts
    .append('circle')
    .attr('cx', (_d, i) => xPos(i))
    .attr('cy', (d) => yScale(Math.max(0, Math.min(100, d.percentage))))
    .attr('r', 4.5)
    .attr('fill', (d) => scoreColor(d.percentage, palette))
    .attr('stroke', palette.dotStroke)
    .attr('stroke-width', 1.8);

  // Invisible larger hit area for mobile fingers
  pts
    .append('circle')
    .attr('cx', (_d, i) => xPos(i))
    .attr('cy', (d) => yScale(Math.max(0, Math.min(100, d.percentage))))
    .attr('r', 15)
    .attr('fill', 'transparent')
    .on('mouseenter click', (_ev, d) => {
      const idx = filtered.indexOf(d);
      if (idx < 0) return;
      focusRing
        .attr('cx', xPos(idx))
        .attr('cy', yScale(Math.max(0, Math.min(100, d.percentage))));
      updateDetail(d, idx);
    });
}
