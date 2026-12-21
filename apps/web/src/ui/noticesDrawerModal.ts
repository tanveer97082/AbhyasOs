import type { BsebOfficialNotice } from '@shared/data/examCalendarData';
import type { NoticeCategoryFilter } from '@shared/data/noticeSyncManager';
import { esc } from '@shared/utils/mathSanitizer';
import { renderBoardNoticeItemHtml } from '@shared/utils/noticesUiShared';

export interface NoticeDrawerContext {
  isEn: boolean;
  classLevel: string;
  board: string;
  sessionYear: number;
  syncedLabel: string;
  autofetchEligible: boolean;
  featureAllowed: boolean;
  noticesLoading: boolean;
  noticesCategoryFilter: NoticeCategoryFilter;
  notices: BsebOfficialNotice[];
  seenIds: string[];
  normalizeNoticeCategory: (_n: BsebOfficialNotice) => NoticeCategoryFilter;
  ui: (_en: string, _hi: string) => string;
}

export function renderNoticeDrawerModalHtml(ctx: NoticeDrawerContext): string {
  const {
    isEn,
    classLevel,
    board,
    sessionYear,
    syncedLabel,
    autofetchEligible,
    featureAllowed,
    noticesLoading,
    noticesCategoryFilter,
    notices,
    seenIds,
    normalizeNoticeCategory,
    ui,
  } = ctx;

  const seenSet = new Set(seenIds);
  const unreadTotal = autofetchEligible && featureAllowed ? notices.filter((n) => !seenSet.has(n.id)).length : 0;

  const categories: Array<{ key: NoticeCategoryFilter; labelEn: string; labelHi: string }> = [
    { key: 'all', labelEn: 'All Notices', labelHi: 'सभी सूचनाएँ' },
    { key: 'exam_form', labelEn: 'Exam Form & Registration', labelHi: 'परीक्षा फॉर्म व पंजीयन' },
    { key: 'admit_card', labelEn: 'Dummy Admit Card / Admit Card', labelHi: 'डमी / मुख्य एडमिट कार्ड' },
    { key: 'sentup_practical', labelEn: 'Sent-Up & Practical', labelHi: 'सेंट-अप व प्रैक्टिकल' },
    { key: 'model_datesheet', labelEn: 'Model Paper & Date Sheet', labelHi: 'मॉडल पेपर व डेट शीट' },
  ];

  const countForCat = (key: NoticeCategoryFilter): number =>
    key === 'all' ? notices.length : notices.filter((n) => normalizeNoticeCategory(n) === key).length;

  const visibleNotices =
    noticesCategoryFilter === 'all' ? notices : notices.filter((n) => normalizeNoticeCategory(n) === noticesCategoryFilter);

  return `
    <div class="notice-drawer-backdrop no-print" id="noticeDrawerBackdrop">
      <div class="notice-drawer-card" role="dialog" aria-modal="true" aria-label="${ui('Official Board & Exam Notices', 'आधिकारिक बोर्ड व परीक्षा सूचनाएँ')}">
        <div class="notice-drawer-head">
          <div style="min-width:0;flex:1;">
            <div class="notice-drawer-title">🔔 ${ui('Official Board & Exam Notices', 'आधिकारिक बोर्ड व परीक्षा सूचनाएँ')}</div>
            <div class="notice-drawer-sub">${ui(
              `Class ${classLevel} · ${board} · Session ${sessionYear} · Synced ${syncedLabel}`,
              `कक्षा ${classLevel} · ${board} · सत्र ${sessionYear} · सिंक ${syncedLabel}`,
            )}</div>
          </div>
          <div class="notice-head-actions">
            ${
              autofetchEligible && featureAllowed && unreadTotal > 0
                ? `<button type="button" class="btn btn-sm" id="btnMarkAllNoticesRead">✓ ${ui('Mark Read', 'पढ़ा मानें')}</button>`
                : ''
            }
            ${
              autofetchEligible && featureAllowed
                ? `<button type="button" class="btn btn-sm" id="btnRefreshNotices" title="${ui('Sync Official Board & Exam Circulars', 'आधिकारिक सूचना सिंक करें')}" ${noticesLoading ? 'disabled' : ''}>${noticesLoading ? '⏳' : '🔄'}</button>`
                : ''
            }
            <button type="button" class="modal-close" id="btnCloseNoticeDrawer" aria-label="${ui('Close', 'बंद करें')}">✕</button>
          </div>
        </div>

        ${
          !featureAllowed
            ? `<div class="notice-drawer-body"><div class="notice-empty-state">🔒 ${ui('Official Notice alerts are currently restricted by Admin for your Class / Competition level.', 'आधिकारिक सूचना अलर्ट अभी एडमिन द्वारा आपकी कक्षा / प्रतियोगी स्तर के लिए प्रतिबंधित हैं।')}</div></div>`
            : !autofetchEligible
              ? `<div class="notice-drawer-body"><div class="notice-empty-state">ℹ️ ${ui(
                  'Official notification auto-fetch is enabled only for Class 9–12 (CBSE / BSEB / Boards) and Competition Exam tracks. Update your profile in Student Profile Builder to enable live circulars.',
                  'आधिकारिक सूचना ऑटो-फ़ेच केवल कक्षा 9–12 (CBSE / BSEB / बोर्ड) और प्रतियोगी परीक्षा ट्रैक के लिए सक्रिय है। लाइव परिपत्र पाने के लिए प्रोफ़ाइल बिल्डर से अपना लक्ष्य चुनें।',
                )}</div></div>`
              : `
              <div class="notice-filter-bar" role="tablist" aria-label="${ui('Filter official notices by category', 'श्रेणी के अनुसार सूचनाएँ फ़िल्टर करें')}">
                ${categories
                  .map((c) => {
                    const cnt = countForCat(c.key);
                    const active = noticesCategoryFilter === c.key;
                    return `<button type="button" role="tab" aria-selected="${active}" class="notice-filter-btn ${active ? 'active' : ''}" data-notice-cat="${c.key}">${esc(isEn ? c.labelEn : c.labelHi)} (${cnt})</button>`;
                  })
                  .join('')}
              </div>
              <div class="notice-drawer-body">
                ${
                  visibleNotices.length === 0
                    ? `<div class="notice-empty-state">${ui(
                        'No official board or exam circulars in this category yet. Tap 🔄 to refresh.',
                        'इस श्रेणी में अभी कोई आधिकारिक बोर्ड या परीक्षा परिपत्र नहीं है। ताज़ा करने के लिए 🔄 दबाएँ।',
                      )}</div>`
                    : visibleNotices.map((n) => renderBoardNoticeItemHtml(n, isEn, !seenSet.has(n.id))).join('')
                }
              </div>
            `
        }
      </div>
    </div>
  `;
}
