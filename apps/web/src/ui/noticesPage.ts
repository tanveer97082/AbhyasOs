// Official Notices page rendering (Board + JEE + NEET) extracted from
// src/main.ts as part of the god-file split. Pure render functions: every
// piece of shell state is passed in through NoticesPageDeps, so the web
// shell keeps a single source of truth for state.
import type { BsebOfficialNotice, OfficialEbooksCatalog } from '@shared/data/examCalendarData';
import { isOfficialBsebUrl } from '@shared/data/noticeSyncManager';
import { esc, sanitizeHttpUrl } from '@shared/utils/mathSanitizer';
import { renderNoticesFilterChipsHtml } from '@shared/utils/noticesUiShared';

export type NoticesPageFilter = 'all' | 'board' | 'jee' | 'neet' | 'ebooks';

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
  // Official NCERT/BSEB ebooks catalog (notes_data/official_ebooks.json), already
  // lazy-loaded by the shell; null until loaded (or on load failure).
  ebooksCatalog: OfficialEbooksCatalog | null;
  ebooksCatalogLoaded: boolean;
  // Subject ids visible for the student's class/board/track (state.settings);
  // the ebooks section prefers these catalog entries and falls back to all.
  visibleSubjectIds: string[];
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

const URDU_SCRIPT_RE = /[\u0600-\u06FF]/;

function urduAttrs(text: string): string {
  return URDU_SCRIPT_RE.test(text) ? ' dir="rtl" lang="ur"' : '';
}

// Catalog entries for the student's visible subjects (class/board/track via
// state.settings), falling back to the full catalog when nothing matches.
function selectEbooksSubjects(deps: NoticesPageDeps): Array<[string, OfficialEbooksCatalog['subjects'][string]]> {
  const catalog = deps.ebooksCatalog;
  if (!catalog?.subjects) return [];
  const all = Object.entries(catalog.subjects);
  if (!deps.visibleSubjectIds || deps.visibleSubjectIds.length === 0) return all;
  const visible = new Set(deps.visibleSubjectIds);
  const picked = all.filter(([id]) => visible.has(id));
  return picked.length > 0 ? picked : all;
}

function renderEbookChapterLinkHtml(url: string, label: string): string {
  if (!url || !isOfficialBsebUrl(url)) return '';
  const safeUrl = sanitizeHttpUrl(url, 'https://ncert.nic.in/');
  return `<a href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm" style="color:#1d4ed8">${esc(label)}</a>`;
}

export function renderNoticesPageEbooksHtml(deps: NoticesPageDeps): string {
  const { isEn } = deps;
  if (!deps.ebooksCatalog) {
    return deps.ebooksCatalogLoaded
      ? `<div class="notice-empty-state" style="padding:18px;text-align:center;color:#64748b">${t(isEn, 'Official ebooks catalog could not be loaded. Tap Refresh to try again.', 'आधिकारिक ईबुक सूची लोड नहीं हुई। फिर प्रयास करने के लिए Refresh दबाएँ।')}</div>`
      : `<div class="notice-empty-state" style="padding:18px;text-align:center;color:#64748b">⏳ ${t(isEn, 'Loading official ebooks…', 'आधिकारिक ईबुक लोड हो रहे हैं…')}</div>`;
  }
  const entries = selectEbooksSubjects(deps);
  if (entries.length === 0) {
    return `<div class="notice-empty-state" style="padding:18px;text-align:center;color:#64748b">${t(isEn, 'No official ebooks for your class yet. Tap Refresh to fetch the latest catalog.', 'आपकी कक्षा के लिए अभी कोई आधिकारिक ईबुक नहीं है। नवीनतम सूची पाने के लिए Refresh दबाएँ।')}</div>`;
  }
  const totalChapters = entries.reduce((sum, [, info]) => sum + (info.chapters?.length || 0), 0);
  const cards = entries
    .map(([subjId, info]) => {
      const bookTitle = isEn ? info.bookTitleEn || info.bookTitleHi || subjId : info.bookTitleHi || info.bookTitleEn || subjId;
      const chapters = Array.isArray(info.chapters) ? info.chapters : [];
      const needsSource = info.mappingStatus === 'needs-source' || chapters.length === 0;
      const body = needsSource
        ? `<div style="font-size:12.5px;color:#64748b;line-height:1.55">⏳ ${esc(
            info.sourceNote ||
              t(isEn, 'Official per-chapter PDFs for this textbook are pending source verification.', 'इस पाठ्यपुस्तक के सत्यापित अध्याय-वार आधिकारिक PDF अभी उपलब्ध नहीं हैं।'),
          )}</div>`
        : chapters
            .map((ch) => {
              const chTitle = isEn ? ch.titleEn || ch.titleHi || '' : ch.titleHi || ch.titleEn || '';
              return `<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between;align-items:center;border-top:1px solid #e2e8f0;padding:6px 0">
                <span style="font-size:13px;color:#1e293b" ${urduAttrs(chTitle)}>${t(isEn, `Ch ${ch.ch}`, `अध्याय ${ch.ch}`)}. ${esc(chTitle)}</span>
                <span style="display:flex;gap:6px">${renderEbookChapterLinkHtml(ch.urlHi, t(isEn, 'Hindi PDF', 'हिंदी PDF'))}${renderEbookChapterLinkHtml(ch.urlEn, t(isEn, 'English PDF', 'English PDF'))}</span>
              </div>`;
            })
            .join('');
      return `<article class="notice-item" style="border:1px solid #e2e8f0;border-radius:14px;padding:12px;margin:10px 0;background:#fff">
        <div style="font-weight:800;font-size:14.5px;margin:2px 0 4px;color:#0f172a" ${urduAttrs(bookTitle)}>${esc(bookTitle)}</div>
        <div style="font-size:11px;color:#64748b;font-weight:700;margin-bottom:4px">${esc(info.bookTitleEn || subjId)} · ${chapters.length} ${t(isEn, 'chapters', 'अध्याय')}</div>
        ${body}
        <div style="border-top:1px dashed #cbd5e1;margin-top:8px;padding-top:6px;font-size:11.5px;color:#64748b">${t(isEn, 'Source: NCERT / BSEB official PDFs (ncert.nic.in · bepclots.bihar.gov.in)', 'स्रोत: NCERT / BSEB आधिकारिक PDF (ncert.nic.in · bepclots.bihar.gov.in)')}</div>
      </article>`;
    })
    .join('');
  const header = `<p style="font-size:12.5px;color:#475569;line-height:1.55;margin:8px 2px">${t(
    isEn,
    `Official NCERT/BSEB textbooks for your class — ${entries.length} book(s), ${totalChapters} chapter PDF(s). Every link opens the official PDF on NCERT/BSEB portals.`,
    `आपकी कक्षा के लिए आधिकारिक NCERT/BSEB पाठ्यपुस्तकें — ${entries.length} किताब(ें), ${totalChapters} अध्याय PDF। हर लिंक NCERT/BSEB पोर्टल पर आधिकारिक PDF खोलता है।`,
  )}</p>`;
  return header + cards;
}

function renderNoticesPageEbooksSummaryHtml(deps: NoticesPageDeps): string {
  const { isEn } = deps;
  const count = deps.ebooksCatalog ? selectEbooksSubjects(deps).length : 0;
  const countText = count > 0 ? ` (${count})` : '';
  return `<article class="notice-item" style="border:1px solid #e2e8f0;border-radius:14px;padding:12px;margin:10px 0;background:#fff">
    <div style="font-weight:800;font-size:14.5px;margin:2px 0 4px;color:#0f172a">📚 ${t(isEn, 'Official Ebooks (NCERT / BSEB)', 'आधिकारिक ईबुक (NCERT / BSEB)')}${esc(countText)}</div>
    <div style="font-size:13px;color:#334155;line-height:1.55">${t(
      isEn,
      'Chapter-wise official textbook PDFs for your class, with Hindi and English medium links.',
      'आपकी कक्षा के लिए अध्याय-वार आधिकारिक पाठ्यपुस्तक PDF, हिंदी व English माध्यम लिंक सहित।',
    )}</div>
    <div style="margin-top:8px"><button type="button" class="btn btn-sm" data-notices-page-filter="ebooks">${t(isEn, 'Open Ebooks', 'ईबुक खोलें')}</button></div>
  </article>`;
}

export function renderNoticesPageListHtml(deps: NoticesPageDeps): string {
  const { isEn, filter } = deps;
  if (filter === 'ebooks') return renderNoticesPageEbooksHtml(deps);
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
    const empty = `<div class="notice-empty-state" style="padding:18px;text-align:center;color:#64748b">${t(isEn, 'No notices in this section yet. Tap Refresh to fetch the latest from official sources.', 'इस भाग में अभी कोई सूचना नहीं है। नवीनतम पाने के लिए Refresh दबाएँ।')}</div>`;
    return filter === 'all' ? empty + renderNoticesPageEbooksSummaryHtml(deps) : empty;
  }
  return filter === 'all' ? parts.join('') + renderNoticesPageEbooksSummaryHtml(deps) : parts.join('');
}

export function renderNoticesPageHtml(deps: NoticesPageDeps): string {
  const { isEn, filter } = deps;
  if (!deps.featureActive) return deps.renderRestricted();
  const ebooksCount = deps.ebooksCatalog ? selectEbooksSubjects(deps).length : 0;
  const chips: Array<{ key: NoticesPageFilter; en: string; hi: string; count: string }> = [
    { key: 'all', en: 'All', hi: 'सभी', count: '' },
    { key: 'board', en: 'Board', hi: 'बोर्ड', count: ` (${deps.noticesCount})` },
    { key: 'jee', en: 'JEE', hi: 'JEE', count: deps.jeeItems.length ? ` (${deps.jeeItems.length})` : '' },
    { key: 'neet', en: 'NEET', hi: 'NEET', count: deps.neetItems.length ? ` (${deps.neetItems.length})` : '' },
    { key: 'ebooks', en: 'Ebooks', hi: 'ईबुक', count: ebooksCount ? ` (${ebooksCount})` : '' },
  ];
  return `<div class="portal-wrap">
    <div class="subhdr-sticky">
      <div class="subhdr-title-wrap">
        <div class="subhdr-title">🔔 ${t(isEn, 'Official Notices', 'आधिकारिक सूचनाएँ')}</div>
        <div class="subhdr-sub">${deps.syncedLabel ? `${t(isEn, 'Board synced', 'बोर्ड सिंक')}: ${esc(deps.syncedLabel)}` : t(isEn, 'Board + JEE + NEET + Ebooks — one page', 'बोर्ड + JEE + NEET + ईबुक — एक पेज')}</div>
      </div>
      <button type="button" class="btn btn-sm" id="btnRefreshNoticesPage">${deps.loading ? '⏳' : '🔄'} ${t(isEn, 'Refresh / Fetch Now', 'Refresh करें')}</button>
    </div>
    <p style="font-size:12.5px;color:#475569;line-height:1.55;margin:8px 2px">${t(
      isEn,
      'This page auto-fetches on open: Board notices sync from the official feed, and JEE/NEET notices come from the daily auto-fetch of official NTA/IIT sites. Official NCERT/BSEB ebooks for your class are under the Ebooks tab. Tap Refresh anytime to fetch again right now. Every notice shows its full details with the official PDF source link at the bottom.',
      'यह पेज खुलने पर auto-fetch करता है: बोर्ड सूचनाएँ आधिकारिक feed से sync होती हैं, और JEE/NEET सूचनाएँ रोज़ आधिकारिक NTA/IIT साइटों से auto-fetch होती हैं। आपकी कक्षा की आधिकारिक NCERT/BSEB ईबुक Ebooks टैब में हैं। कभी भी Refresh दबाकर अभी फिर fetch कर सकते हैं। हर सूचना में पूरी जानकारी और नीचे आधिकारिक PDF source link दिखता है।',
    )}</p>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0" role="tablist" aria-label="${t(isEn, 'Filter notices', 'सूचनाएँ फ़िल्टर करें')}">
      ${renderNoticesFilterChipsHtml(chips, filter, isEn, 'data-notices-page-filter')}
    </div>
    <div data-notices-page-list>${renderNoticesPageListHtml(deps)}</div>
  </div>`;
}
