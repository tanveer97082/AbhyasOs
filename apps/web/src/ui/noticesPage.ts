// Official Notices page rendering (Board + JEE + NEET) extracted from
// src/main.ts as part of the god-file split. Pure render functions: every
// piece of shell state is passed in through NoticesPageDeps, so the web
// shell keeps a single source of truth for state.
import type { BsebOfficialNotice } from '@shared/data/examCalendarData';
import { esc, sanitizeHttpUrl } from '@shared/utils/mathSanitizer';
import { renderNoticesFilterChipsHtml } from '@shared/utils/noticesUiShared';

export type NoticesPageFilter = 'all' | 'board' | 'jee' | 'neet';

export interface NoticesFeedItem {
  title: string;
  url: string;
  year?: number | null;
  source?: string;
}

export interface NoticesPageDeps {
  isEn: boolean;
  filter: NoticesPageFilter;
  boardNotices: BsebOfficialNotice[];
  seenIds: string[];
  jeeItems: NoticesFeedItem[];
  neetItems: NoticesFeedItem[];
  syncedLabel: string;
  loading: boolean;
  noticesCount: number;
  featureActive: boolean;
  renderRestricted: () => string;
}

const t = (isEn: boolean, en: string, hi: string): string => (isEn ? en : hi);

export function renderNoticesPageBoardCardHtml(n: BsebOfficialNotice, isEn: boolean, seenSet: Set<string>): string {
  const isUnread = !seenSet.has(n.id);
  const targetUrl = n.pdfUrl || n.url || 'https://biharboardonline.bihar.gov.in/';
  const safeUrl = sanitizeHttpUrl(targetUrl, 'https://biharboardonline.bihar.gov.in/');
  const sourceHost = n.officialSource || 'biharboardonline.bihar.gov.in';
  return `<article class="notice-item ${isUnread ? 'unread' : ''}" data-notice-read="${esc(n.id)}" style="border:1px solid #e2e8f0;border-radius:14px;padding:12px;margin:10px 0;background:#fff">
    <div class="notice-meta" style="display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between;font-size:11px;color:#64748b;font-weight:700">
      <span><span style="background:#0f172a;color:#fff;border-radius:10px;padding:2px 8px">BOARD</span> ${esc(n.circularNo)} · ${esc(n.category)}${isUnread ? ` · <span data-notice-new style="color:#dc2626">${t(isEn, 'NEW', 'नया')}</span>` : ''}</span>
      <span class="tabular-nums">${esc(n.issuedDate)}</span>
    </div>
    <div class="notice-title" style="font-weight:800;font-size:14.5px;margin:6px 0 3px;color:#0f172a">${esc(isEn ? n.titleEn : n.titleHi)}</div>
    <div class="notice-summary" style="font-size:13px;color:#334155;line-height:1.55">${esc(isEn ? n.summaryEn : n.summaryHi)}</div>
    <details style="margin-top:6px;font-size:12.5px;color:#475569">
      <summary style="cursor:pointer;font-weight:700">${t(isEn, 'Full details (other language)', 'पूरी जानकारी (दूसरी भाषा)')}</summary>
      <div style="margin-top:5px"><strong>${esc(isEn ? n.titleHi : n.titleEn)}</strong></div>
      <div style="margin-top:3px;line-height:1.55">${esc(isEn ? n.summaryHi : n.summaryEn)}</div>
      <div style="margin-top:4px">${t(isEn, 'Circular No', 'परिपत्र संख्या')}: ${esc(n.circularNo)} · ${t(isEn, 'Category', 'श्रेणी')}: ${esc(n.category)} · ${t(isEn, 'Issued', 'जारी')}: ${esc(n.issuedDate)}</div>
    </details>
    <div style="border-top:1px dashed #cbd5e1;margin-top:9px;padding-top:8px;font-size:12px">
      📄 <strong>${t(isEn, 'Source (Official PDF)', 'स्रोत (आधिकारिक PDF)')}: ${esc(sourceHost)}</strong><br>
      <a href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer" style="color:#1d4ed8;word-break:break-all">${esc(safeUrl)}</a>
    </div>
  </article>`;
}

export function renderNoticesPageFeedCardHtml(item: NoticesFeedItem, kindLabel: string, isEn: boolean): string {
  const safeUrl = sanitizeHttpUrl(item.url, 'https://nta.ac.in/');
  const sourceText = item.source || kindLabel;
  const detailLine = isEn
    ? `Auto-fetched from the official ${kindLabel} portal${item.year ? ` · Year ${item.year}` : ''}. Open the source PDF below for the complete official notice.`
    : `आधिकारिक ${kindLabel} portal से auto-fetched${item.year ? ` · वर्ष ${item.year}` : ''}। पूरी आधिकारिक सूचना के लिए नीचे PDF खोलें।`;
  return `<article class="notice-item" style="border:1px solid #e2e8f0;border-radius:14px;padding:12px;margin:10px 0;background:#fff">
    <div class="notice-meta" style="display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between;font-size:11px;color:#64748b;font-weight:700">
      <span><span style="background:${kindLabel === 'NEET' ? '#16a34a' : '#7c3aed'};color:#fff;border-radius:10px;padding:2px 8px">${esc(kindLabel)}</span> ${esc(sourceText)}</span>
      <span class="tabular-nums">${item.year ? esc(String(item.year)) : ''}</span>
    </div>
    <div class="notice-title" style="font-weight:800;font-size:14.5px;margin:6px 0 3px;color:#0f172a">${esc(item.title)}</div>
    <div class="notice-summary" style="font-size:13px;color:#334155;line-height:1.55">${esc(detailLine)}</div>
    <details style="margin-top:6px;font-size:12.5px;color:#475569">
      <summary style="cursor:pointer;font-weight:700">${t(isEn, 'Full details', 'पूरी जानकारी')}</summary>
      <div style="margin-top:5px;line-height:1.55">${esc(detailLine)} ${t(isEn, 'This entry is synced daily from the official website by the auto-fetch script (see Sources line at the bottom of this page).', 'यह entry रोज़ auto-fetch script द्वारा आधिकारिक वेबसाइट से sync होती है (इस पेज के नीचे Sources देखें)।')}</div>
    </details>
    <div style="border-top:1px dashed #cbd5e1;margin-top:9px;padding-top:8px;font-size:12px">
      📄 <strong>${t(isEn, 'Source (Official PDF)', 'स्रोत (आधिकारिक PDF)')}:</strong><br>
      <a href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer" style="color:#1d4ed8;word-break:break-all">${esc(safeUrl)}</a>
    </div>
  </article>`;
}

export function renderNoticesPageListHtml(deps: NoticesPageDeps): string {
  const { isEn, filter } = deps;
  const seenSet = new Set(deps.seenIds);
  const parts: string[] = [];
  if (filter === 'all' || filter === 'board') {
    parts.push(...deps.boardNotices.map((n) => renderNoticesPageBoardCardHtml(n, isEn, seenSet)));
  }
  if (filter === 'all' || filter === 'jee') {
    parts.push(...deps.jeeItems.slice(0, 15).map((item) => renderNoticesPageFeedCardHtml(item, 'JEE', isEn)));
  }
  if (filter === 'all' || filter === 'neet') {
    parts.push(...deps.neetItems.slice(0, 15).map((item) => renderNoticesPageFeedCardHtml(item, 'NEET', isEn)));
  }
  if (parts.length === 0) {
    return `<div class="notice-empty-state" style="padding:18px;text-align:center;color:#64748b">${t(isEn, 'No notices in this section yet. Tap Refresh to fetch the latest from official sources.', 'इस भाग में अभी कोई सूचना नहीं है। नवीनतम पाने के लिए Refresh दबाएँ।')}</div>`;
  }
  return parts.join('');
}

export function renderNoticesPageHtml(deps: NoticesPageDeps): string {
  const { isEn, filter } = deps;
  if (!deps.featureActive) return deps.renderRestricted();
  const chips: Array<{ key: NoticesPageFilter; en: string; hi: string; count: string }> = [
    { key: 'all', en: 'All', hi: 'सभी', count: '' },
    { key: 'board', en: 'Board', hi: 'बोर्ड', count: ` (${deps.noticesCount})` },
    { key: 'jee', en: 'JEE', hi: 'JEE', count: deps.jeeItems.length ? ` (${deps.jeeItems.length})` : '' },
    { key: 'neet', en: 'NEET', hi: 'NEET', count: deps.neetItems.length ? ` (${deps.neetItems.length})` : '' },
  ];
  return `<div class="portal-wrap">
    <div class="subhdr-sticky">
      <div class="subhdr-title-wrap">
        <div class="subhdr-title">🔔 ${t(isEn, 'Official Notices', 'आधिकारिक सूचनाएँ')}</div>
        <div class="subhdr-sub">${deps.syncedLabel ? `${t(isEn, 'Board synced', 'बोर्ड सिंक')}: ${esc(deps.syncedLabel)}` : t(isEn, 'Board + JEE + NEET — one page', 'बोर्ड + JEE + NEET — एक पेज')}</div>
      </div>
      <button type="button" class="btn btn-sm" id="btnRefreshNoticesPage">${deps.loading ? '⏳' : '🔄'} ${t(isEn, 'Refresh / Fetch Now', 'Refresh करें')}</button>
    </div>
    <p style="font-size:12.5px;color:#475569;line-height:1.55;margin:8px 2px">${t(
      isEn,
      'This page auto-fetches on open: Board notices sync from the official feed, and JEE/NEET notices come from the daily auto-fetch of official NTA/IIT sites. Tap Refresh anytime to fetch again right now. Every notice shows its full details with the official PDF source link at the bottom.',
      'यह पेज खुलने पर auto-fetch करता है: बोर्ड सूचनाएँ आधिकारिक feed से sync होती हैं, और JEE/NEET सूचनाएँ रोज़ आधिकारिक NTA/IIT साइटों से auto-fetch होती हैं। कभी भी Refresh दबाकर अभी फिर fetch कर सकते हैं। हर सूचना में पूरी जानकारी और नीचे आधिकारिक PDF source link दिखता है।',
    )}</p>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0" role="tablist" aria-label="${t(isEn, 'Filter notices', 'सूचनाएँ फ़िल्टर करें')}">
      ${renderNoticesFilterChipsHtml(chips, filter, isEn, 'data-notices-page-filter')}
    </div>
    <div data-notices-page-list>${renderNoticesPageListHtml(deps)}</div>
  </div>`;
}
