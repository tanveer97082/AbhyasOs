// Shared pure notice card & filter-chip renderers consumed by both web
// (`src/ui/noticesDrawerModal.ts` + `src/main.ts`) and Android portal
// (`src/portal/portalRuntime.js` via `src/portal/index.ts` DI).
//
// Intentionally platform-only (kept separate):
// - Web drawer shell, category counts, and backdrop (`src/ui/noticesDrawerModal.ts`)
// - Portal notices page wrapper and native drawer trigger (`#btnPortalOpenBoardNotices` in `portalRuntime.js`)

import { esc, sanitizeHttpUrl } from './mathSanitizer';

export interface NoticeFeedCardItem {
  title?: string;
  url?: string;
  source?: string;
  year?: string | number;
}

export interface NoticeFilterChipItem {
  key: string;
  en: string;
  hi: string;
  count?: string;
}

export function renderNoticeFeedCardHtml(
  item: NoticeFeedCardItem,
  kindLabel: 'JEE' | 'NEET' | string,
  useEn: boolean,
): string {
  const safeUrl = sanitizeHttpUrl(item.url || '', 'https://nta.ac.in/');
  const detailLine = useEn
    ? `Auto-fetched from the official ${kindLabel} portal${item.year ? ' · Year ' + item.year : ''}. Open the source PDF below for the complete official notice.`
    : `आधिकारिक ${kindLabel} portal से auto-fetched${item.year ? ' · वर्ष ' + item.year : ''}। पूरी आधिकारिक सूचना के लिए नीचे PDF खोलें।`;
  const sourceLabel = useEn ? 'Source (Official PDF)' : 'स्रोत (आधिकारिक PDF)';
  const badgeColor = kindLabel === 'NEET' ? '#16a34a' : '#7c3aed';
  return `<article style="border:1px solid var(--border,#e2e8f0);border-radius:14px;padding:12px;margin:10px 0;background:#fff">
      <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between;font-size:11px;color:#64748b;font-weight:700">
        <span><span style="background:${badgeColor};color:#fff;border-radius:10px;padding:2px 8px">${esc(kindLabel)}</span> ${esc(item.source || kindLabel)}</span>
        <span>${item.year ? esc(String(item.year)) : ''}</span>
      </div>
      <div style="font-weight:800;font-size:14.5px;margin:6px 0 3px;color:#0f172a">${esc(item.title || '')}</div>
      <div style="font-size:13px;color:#334155;line-height:1.55">${esc(detailLine)}</div>
      <div style="border-top:1px dashed #cbd5e1;margin-top:9px;padding-top:8px;font-size:12px">
        📄 <strong>${sourceLabel}: ${esc(item.source || kindLabel)}</strong><br>
        <a href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer" style="color:#1d4ed8;word-break:break-all">${esc(safeUrl)}</a>
      </div>
    </article>`;
}

export interface BoardNoticeItemView {
  id?: string;
  circularNo?: string;
  category?: string;
  issuedDate?: string;
  titleEn?: string;
  titleHi?: string;
  title?: string;
  summaryEn?: string;
  summaryHi?: string;
  pdfUrl?: string;
  url?: string;
  officialSource?: string;
}

export function renderBoardNoticeItemHtml(
  n: BoardNoticeItemView,
  useEn: boolean,
  isUnread = false,
): string {
  const id = String(n.id || '');
  const targetUrl = n.pdfUrl || n.url || 'https://biharboardonline.bihar.gov.in/';
  const sourceHost = n.officialSource || 'biharboardonline.bihar.gov.in';
  const title = useEn ? (n.titleEn || n.titleHi || n.title || '') : (n.titleHi || n.titleEn || n.title || '');
  const summary = useEn ? (n.summaryEn || n.summaryHi || '') : (n.summaryHi || n.summaryEn || '');
  const newTag = isUnread ? ` · ${useEn ? 'NEW' : 'नया'}` : '';
  const openLbl = useEn ? 'Official Portal / PDF' : 'आधिकारिक पोर्टल / PDF';
  return `
    <article class="notice-item ${isUnread ? 'unread' : ''}" data-notice-read="${esc(id)}">
      <div class="notice-meta">
        <span>${esc(n.circularNo || 'BSEB')} · ${esc(n.category || 'board')}${newTag}</span>
        <span class="tabular-nums">${esc(n.issuedDate || '')}</span>
      </div>
      <div class="notice-title">${esc(title)}</div>
      ${summary ? `<div class="notice-summary">${esc(summary)}</div>` : ''}
      <div class="notice-actions-row">
        <span class="notice-source-text">${esc(sourceHost)}</span>
        <a href="${esc(sanitizeHttpUrl(targetUrl, 'https://biharboardonline.bihar.gov.in/'))}" target="_blank" rel="noopener noreferrer" class="btn btn-sm notice-open-link" data-notice-open-id="${esc(id)}">🔗 ${openLbl}</a>
      </div>
    </article>
  `;
}

export function renderNoticesFilterChipsHtml(
  chips: NoticeFilterChipItem[],
  activeKey: string,
  useEn: boolean,
  dataAttr: string,
  activeClass = 'active',
  baseClass = 'notice-filter-btn',
): string {
  return chips
    .map((c) => {
      const active = activeKey === c.key;
      const cls = active ? `${baseClass} ${activeClass}`.trim() : baseClass;
      return `<button type="button" role="tab" aria-selected="${active}" class="${cls}" ${dataAttr}="${esc(c.key)}">${esc(useEn ? c.en : c.hi)}${c.count ? esc(c.count) : ''}</button>`;
    })
    .join('');
}
