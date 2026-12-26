import { esc } from '../mathSanitizer';
import { EP_STYLE, type AttemptRecord } from './shared';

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
    `${EP_STYLE}<section class="ep-card" data-analysis-card aria-label="${esc(title)}">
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
