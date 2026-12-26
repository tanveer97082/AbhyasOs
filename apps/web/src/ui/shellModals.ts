import type { AppState } from '../main';
import type { AppFeatureId } from '../services/featureControlService';
import type { AttemptRecord } from '@shared/utils/examPackUiShared';
import { renderAbhyasOsLogoHtml } from './abhyasBrand';
import { renderNavDrawerCloudSectionHtml, type FirebaseUiContext } from './firebaseCloudPanels';
import { renderStudentAvatarSvg } from './studentAvatars';
import { esc } from '@shared/utils/mathSanitizer';

export interface ShellModalsDeps {
  state: AppState;
  ui: (_en: string, _hi: string) => string;
  isSubjectEnabled: (_subjectId: string) => boolean;
  isFeatureActive: (_featureId: AppFeatureId) => boolean;
  isNoticeAutofetchActive: () => boolean;
  getTotalUnreadNoticesCount: () => number;
  getDisplayStudentName: () => string;
  renderOemStoreUpdateButtonHtml: () => string;
  formatFileBytes: (_bytes: number) => string;
  getExamPackUiModule: () => typeof import('@shared/utils/examPackUiShared') | null;
  renderExamPackUiLoadingHtml: () => string;
  loadAttempts: () => AttemptRecord[];
  buildFirebaseUiCtx: () => FirebaseUiContext;
}

export function renderExamDayChecklistCardHtml(
  state: Pick<AppState, 'examDayChecklist'>,
  ui: (_en: string, _hi: string) => string,
): string {
  const items = [
    {
      id: 'admit_card',
      icon: '🪪',
      en: 'Original BSEB Admit Card (2 copies + laminated)',
      hi: 'मूल BSEB एडमिट कार्ड (2 प्रतियाँ)',
    },
    {
      id: 'ball_pens',
      icon: '🖊️',
      en: '2 Blue & 2 Black Ballpoint Pens (OMR-ready)',
      hi: '2 नीले व 2 काले बॉलपॉइंट पेन (OMR के लिए)',
    },
    {
      id: 'omr_rules',
      icon: '⭕',
      en: 'OMR Bubble Rules: Fill full circle, zero whitener/blade',
      hi: 'OMR नियम: गोला पूरा भरें, व्हाइटनर/ब्लेड न लगाएँ',
    },
    {
      id: 'center_time',
      icon: '⏰',
      en: 'Reach Exam Center 30+ mins before gate closure',
      hi: 'गेट बंद होने से 30+ मिनट पहले केंद्र पहुँचें',
    },
    {
      id: 'pouch_id',
      icon: '🎒',
      en: 'Transparent Pouch, School/Aadhaar ID & Water Bottle',
      hi: 'पारदर्शी पाउच, फोटो पहचान पत्र व पानी की बोतल',
    },
    {
      id: 'cool_off',
      icon: '📖',
      en: 'Use 15-min Cool-Off Time to pick best 35/50 MCQs first',
      hi: '15 मिनट कूल-ऑफ़ समय में पहले आसान 35/50 MCQ चुनें',
    },
  ];
  const checkedCount = items.filter((it) => Boolean(state.examDayChecklist[it.id])).length;
  const allReady = checkedCount === items.length;

  return `
    <section class="exam-day-checklist-card" aria-label="${ui('Exam Day Readiness Checklist', 'परीक्षा दिवस तैयारी चेकलिस्ट')}">
      <div class="edc-head">
        <div>
          <div class="edc-title">📋 ${ui('BSEB Exam Day Readiness Checklist', 'BSEB परीक्षा दिवस तैयारी चेकलिस्ट')}</div>
          <div class="edc-sub">${ui('Tap each item as you pack for the board exam hall', 'बोर्ड परीक्षा हॉल के लिए सामान पैक करते समय प्रत्येक बिंदु पर टैप करें')}</div>
        </div>
        <div class="edc-head-right">
          <span class="edc-progress-pill ${allReady ? 'ready' : ''}">${allReady ? '✓ ' : ''}${checkedCount}/${items.length} ${ui('Ready', 'तैयार')}</span>
          ${checkedCount > 0 ? `<button type="button" class="btn btn-sm edc-reset-btn" id="btnResetExamDayChecklist">↺ ${ui('Reset', 'रीसेट')}</button>` : ''}
        </div>
      </div>
      <div class="edc-list">
        ${items
          .map((it) => {
            const done = Boolean(state.examDayChecklist[it.id]);
            return `
              <button type="button" class="edc-item ${done ? 'checked' : ''}" data-exam-check-id="${it.id}" aria-pressed="${done ? 'true' : 'false'}">
                <span class="edc-check-box" aria-hidden="true">${done ? '✓' : ''}</span>
                <span class="edc-item-ico" aria-hidden="true">${it.icon}</span>
                <span class="edc-item-txt">${esc(ui(it.en, it.hi))}</span>
              </button>
            `;
          })
          .join('')}
      </div>
    </section>
  `;
}

export function formatVersionMetaLine(
  state: Pick<AppState, 'appVersion'>,
  ui: (_en: string, _hi: string) => string,
): string {
  const v = state.appVersion;
  const parts: string[] = [];
  if (v.versionName) {
    const cleanVer = v.versionName.replace(/^v/i, '');
    parts.push(v.versionCode > 0 ? `v${cleanVer} (Build ${v.versionCode})` : `v${cleanVer}`);
  }
  if (v.otaBundleVersion) {
    const cleanOta = v.otaBundleVersion.replace(/^v/i, '');
    parts.push(`OTA v${cleanOta}`);
  }
  if (v.otaFileCount > 0) {
    parts.push(`${v.otaFileCount} ${ui('offline files', 'ऑफ़लाइन फ़ाइलें')}`);
  }
  if (v.otaGeneratedAt) {
    parts.push(v.otaGeneratedAt.slice(0, 10));
  }
  if (parts.length === 0) {
    return ui('Offline Bundle Ready', 'ऑफ़लाइन बंडल तैयार');
  }
  return parts.join(' · ');
}

export function renderUnifiedUpdateModalHtml(
  deps: Pick<ShellModalsDeps, 'state' | 'ui' | 'renderOemStoreUpdateButtonHtml' | 'formatFileBytes'>,
): string {
  const { state, ui } = deps;
  const rel = state.latestRelease;
  return `
    <div class="modal-backdrop ${state.unifiedUpdateModalOpen ? 'open' : ''}" id="unifiedUpdateModalBackdrop">
      <div class="settings-modal" role="dialog" aria-label="${ui('AbhyasOS Update Center', 'AbhyasOS अपडेट सेंटर')}">
        <div class="modal-head">
          <div class="modal-title">📦 ${ui('App Update Center (APK)', 'ऐप अपडेट सेंटर (APK)')}</div>
          <button type="button" class="modal-close" id="btnHideUnifiedUpdateModal" title="${ui('Hide', 'छिपाएँ')}">✕</button>
        </div>

        <div style="font-size:11.6px;font-weight:700;color:var(--brand-dark);font-variant-numeric:tabular-nums;margin-bottom:10px;line-height:1.45;">
          ${esc(formatVersionMetaLine(state, ui))}
        </div>

        <div class="settings-card">
          <h3 style="margin:0 0 5px;">⚡ ${ui('1. Live OTA Sync (Notes & UI)', '1. लाइव OTA सिंक (नोट्स और UI)')}</h3>
          <div style="font-size:12px;color:var(--muted);line-height:1.45;">
            ${esc(state.otaStatusText || ui('Updates chapter notes, 2027 question sets, and UI silently without reinstalling the APK.', 'बिना APK रीइंस्टॉल किए नोट्स, 2027 प्रश्न सेट और UI को तुरंत अपडेट करता है।'))}
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="btnPopupSyncOta" style="width:100%;margin-top:8px;" ${state.otaChecking ? 'disabled' : ''}>
            ${state.otaChecking ? `⏳ ${ui('Syncing OTA...', 'OTA सिंक हो रहा...')}` : `⚡ ${ui('Apply Live OTA Sync', 'लाइव OTA सिंक लागू करें')}`}
          </button>
        </div>

        ${deps.renderOemStoreUpdateButtonHtml()}
        <div class="settings-card" style="margin-bottom:0;">
          <h3 style="margin:0 0 5px;">📲 ${ui('2. App APK Update (GitHub Releases)', '2. ऐप APK अपडेट (GitHub रिलीज़)')}</h3>
          ${
            rel
              ? `<div style="font-size:12.4px;font-weight:800;color:var(--ink);">${esc(rel.releaseName)} (${esc(rel.tagName)}) · ${deps.formatFileBytes(rel.apkSizeBytes)}</div>
                 <div style="font-size:11.6px;color:var(--muted);margin-top:4px;white-space:pre-wrap;line-height:1.45;">${esc(rel.releaseNotes.slice(0, 260))}</div>
                 <div style="display:flex;gap:8px;margin-top:10px;">
                   <button type="button" class="btn btn-ok btn-sm" style="flex:1;" id="btnPopupDownloadApkBg">⬇ ${ui('Download in Background', 'बैकग्राउंड में डाउनलोड करें')}</button>
                   <button type="button" class="btn btn-sm" id="btnPopupHideBtn">${ui('Hide', 'छिपाएँ')}</button>
                 </div>`
              : `<div style="font-size:12px;color:var(--muted);line-height:1.45;">${esc(state.updateStatusText || ui('Check GitHub Releases for the latest signed AbhyasOS APK.', 'नवीनतम AbhyasOS APK के लिए GitHub रिलीज़ जांचें।'))}</div>
                 <div style="display:flex;gap:8px;margin-top:10px;">
                   <button type="button" class="btn btn-primary btn-sm" style="flex:1;" id="btnPopupCheckRelease" ${state.updateChecking ? 'disabled' : ''}>${state.updateChecking ? ui('Checking...', 'जांच हो रही...') : `🔄 ${ui('Scan GitHub Releases', 'GitHub रिलीज़ जांचें')}`}</button>
                   <button type="button" class="btn btn-sm" id="btnPopupHideBtn">${ui('Hide', 'छिपाएँ')}</button>
                 </div>`
          }
        </div>
      </div>
    </div>
  `;
}

export function renderBoardAnalysisHtml(
  deps: Pick<ShellModalsDeps, 'state' | 'isFeatureActive' | 'getExamPackUiModule' | 'renderExamPackUiLoadingHtml' | 'loadAttempts'>,
): string {
  if (!deps.isFeatureActive('practice_tests')) return '';
  const examPackUi = deps.getExamPackUiModule();
  if (!examPackUi) return deps.renderExamPackUiLoadingHtml();
  return examPackUi.renderAnalysisDashboardHtml({
    isEn: deps.state.settings.studyMedium === 'en',
    scope: 'board',
    attempts: deps.loadAttempts(),
    completedKeys: Object.keys(deps.state.completedChapters),
    titleEn: 'Board Test Analysis',
    titleHi: 'बोर्ड टेस्ट विश्लेषण',
  });
}

export function renderNavDrawerHtml(deps: ShellModalsDeps): string {
  const { state, ui } = deps;
  const studentDisplay = deps.getDisplayStudentName();
  const unreadNotices = deps.getTotalUnreadNoticesCount();
  const visibleBookmarks = state.bookmarks.filter((bm) => deps.isSubjectEnabled(bm.subjectId));
  const mediumText = state.settings.studyMedium === 'en' ? `Target ${state.settings.targetBoardScore || 90}%+ · English Medium` : `लक्ष्य ${state.settings.targetBoardScore || 90}%+ · हिंदी माध्यम`;

  return `
    <div class="nav-drawer-backdrop ${state.navDrawerOpen ? 'open' : ''} no-print" id="navDrawerBackdrop" aria-hidden="${state.navDrawerOpen ? 'false' : 'true'}">
      <aside class="nav-drawer-panel" role="dialog" aria-label="${ui('Navigation Menu', 'नेविगेशन मेन्यू')}">
        <div class="nav-drawer-head">
          <button type="button" class="nav-drawer-profile nav-drawer-profile-btn" id="btnNavDrawerProfileCard" aria-label="${ui('Open Student Profile', 'विद्यार्थी प्रोफ़ाइल खोलें')}">
            ${renderStudentAvatarSvg(state.settings.studentAvatar || 'scholar', 'sm')}
            <div style="min-width:0;flex:1;text-align:left;">
              <div class="nav-drawer-name">${esc(studentDisplay)}</div>
              <div class="nav-drawer-meta">${esc(mediumText)}</div>
            </div>
            <span class="nav-drawer-profile-edit">›</span>
          </button>
          <button type="button" class="btn btn-sm" id="btnCloseNavDrawer" aria-label="${ui('Close Menu', 'मेन्यू बंद करें')}">✕</button>
        </div>

        <div class="nav-drawer-body">
          <div class="nav-drawer-section-label">${ui('Study tools', 'अध्ययन उपकरण')}</div>
          <div class="drawer-study-grid">
            <button type="button" class="nav-drawer-item" data-tab="dashboard">${ui('Dashboard', 'डैशबोर्ड')}</button>
            <button type="button" class="nav-drawer-item" data-tab="notes">${ui('Revision notes', 'रिविज़न नोट्स')}</button>
            ${deps.isFeatureActive('print_export') ? `<button type="button" class="nav-drawer-item" id="btnDrawerPrint">${ui('Print Studio', 'प्रिंट स्टूडियो')}</button>` : ''}
            <button type="button" class="nav-drawer-item" data-tab="tests">${ui('CBT / Quiz', 'सीबीटी / क्विज़')}</button>
            <button type="button" class="nav-drawer-item" data-tab="revision">${ui('Quick Revision', 'त्वरित रिविज़न')}</button>
            ${deps.isFeatureActive('diagram_lab') ? `<button type="button" class="nav-drawer-item" data-tab="revision" data-diagram-shortcut>${ui('Diagram Lab', 'डायग्राम लैब')}</button>` : ''}
          </div>
          ${renderNavDrawerCloudSectionHtml(deps.buildFirebaseUiCtx())}

          <div class="nav-drawer-section-label">${ui('Notices', 'सूचनाएँ')}</div>

          <button type="button" class="nav-drawer-item" id="btnNavDrawerNotices">
            <span class="nav-drawer-item-left">
              <span class="nav-drawer-ico">🔔</span>
              <span>${ui('Official Board & Exam Notices', 'आधिकारिक बोर्ड व परीक्षा सूचनाएँ')}</span>
            </span>
            <span class="nav-drawer-item-meta ${unreadNotices > 0 ? 'alert' : ''}">
              ${unreadNotices > 0 ? `${unreadNotices} ${ui('new', 'नई')}` : deps.isNoticeAutofetchActive() ? ui('Live', 'लाइव') : ui('9–12 / Exam', '9–12 / परीक्षा')}
            </span>
          </button>

          <div class="nav-drawer-section-label">${ui('Account & Study Tools', 'खाता एवं अध्ययन उपकरण')}</div>

          <button type="button" class="nav-drawer-item" id="btnNavDrawerTestHistory">
            <span class="nav-drawer-item-left">
              <span class="nav-drawer-ico">📊</span>
              <span>${ui('Test History & Analytics', 'टेस्ट इतिहास व विश्लेषण')}</span>
            </span>
            <span class="nav-drawer-item-meta">${(state.analytics.history || []).length} ${ui('Tests', 'टेस्ट')}</span>
          </button>

          ${deps.isFeatureActive('bookmarks_notes') ? `<button type="button" class="nav-drawer-item" id="btnNavDrawerToggleBookmarks" aria-expanded="${state.navDrawerBookmarksOpen ? 'true' : 'false'}">
            <span class="nav-drawer-item-left">
              <span class="nav-drawer-ico">🔖</span>
              <span>${ui('Saved Bookmarks & Pinned Topics', 'सहेजे बुकमार्क व पिन टॉपिक')}</span>
            </span>
            <span class="nav-drawer-item-meta">${visibleBookmarks.length + state.pinnedTopics.filter((pt) => deps.isSubjectEnabled(pt.subjectId)).length} ${state.navDrawerBookmarksOpen ? '▴' : '▾'}</span>
          </button>` : ''}

          ${
            state.navDrawerBookmarksOpen
              ? `<div class="nav-drawer-bookmarks">
                  ${
                    visibleBookmarks.length === 0 && state.pinnedTopics.filter((pt) => deps.isSubjectEnabled(pt.subjectId)).length === 0
                      ? `<div style="padding:8px;font-size:11.8px;color:var(--muted);">${ui('No bookmarks or pinned topics yet. Tap 🔖 Pin Topic or ☆ Bookmark inside any NCERT chapter to save it here.', 'अभी कोई बुकमार्क या पिन टॉपिक नहीं है। किसी भी NCERT अध्याय में 🔖 पिन करें दबाकर सहेजें।')}</div>`
                      : `
                        ${state.pinnedTopics
                          .filter((pt) => deps.isSubjectEnabled(pt.subjectId))
                          .slice(0, 12)
                          .map(
                            (pt) => `
                              <button type="button" class="nav-drawer-bm-btn" data-jump-pinned-sub="${esc(pt.subjectId)}" data-jump-pinned-ch="${pt.chapterId}" data-jump-pinned-idx="${pt.topicIdx}">
                                <span style="font-weight:700;">📌 ${esc(pt.topicTitle)}</span>
                                <span class="nav-drawer-bm-sub">${esc(pt.subjectName)} · Ch ${pt.chapterId}</span>
                              </button>
                            `,
                          )
                          .join('')}
                        ${visibleBookmarks
                          .map(
                            (bm) => `
                              <button type="button" class="nav-drawer-bm-btn" data-nav-bm-sub="${esc(bm.subjectId)}" data-nav-bm-ch="${bm.chapterId}">
                                <span style="font-weight:700;">★ Ch ${bm.chapterId}. ${esc(bm.chapterTitle)}</span>
                                <span class="nav-drawer-bm-sub">${esc(bm.subjectHindi)}</span>
                              </button>
                            `,
                          )
                          .join('')}
                      `
                  }
                </div>`
              : ''
          }

          <button type="button" class="nav-drawer-item" id="btnNavDrawerLeaderboard">
            <span class="nav-drawer-item-left">
              <span class="nav-drawer-ico">🏆</span>
              <span>${ui('Topper Leaderboard (Guest View)', 'टॉपर लीडरबोर्ड')}</span>
            </span>
            <span class="nav-drawer-item-meta">→</span>
          </button>

          <button type="button" class="nav-drawer-item" id="btnNavDrawerSettings">
            <span class="nav-drawer-item-left">
              <span class="nav-drawer-ico">⚙</span>
              <span>${ui('Settings', 'सेटिंग्स')}</span>
            </span>
            <span class="nav-drawer-item-meta">→</span>
          </button>
        </div>

        <div class="nav-drawer-footer">
          ${renderAbhyasOsLogoHtml({ size: 28, showWordmark: true, compact: true })}
          <span>${esc(`AbhyasOS · ${state.appVersion.versionName ? `v${state.appVersion.versionName.replace(/^[vV]/, '')}` : 'v2026.12.x'} · Build ${state.appVersion.versionCode || state.appVersion.otaBundleVersion || '—'}`)}</span>
          <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:6px;font-size:11px;">
            <button type="button" class="btn btn-sm" data-open-info-page="privacy">🔒 ${ui('Privacy', 'गोपनीयता')}</button>
            <button type="button" class="btn btn-sm" data-open-info-page="about">ℹ️ ${ui('About Us', 'हमारे बारे में')}</button>
            <button type="button" class="btn btn-sm" data-open-info-page="terms">📜 ${ui('Terms', 'नियम')}</button>
            <button type="button" class="btn btn-sm" data-open-info-page="robots">🤖 robots.txt</button>
          </div>
        </div>
      </aside>
    </div>
  `;
}

export function renderPreExamIntegrityModalHtml(
  state: Pick<
    AppState,
    | 'tab'
    | 'pendingExamSession'
    | 'pendingSprintLaunch'
    | 'examEnvStatus'
    | 'examLockDnd'
    | 'examLockPinning'
    | 'examLockImmersive'
    | 'examInstructionsAck'
    | 'examOfflineHelpVisible'
  >,
  ui: (_en: string, _hi: string) => string,
): string {
  if (state.tab === 'revision') return '';
  const s = state.pendingExamSession;
  const sp = state.pendingSprintLaunch;
  if (!s && !sp) return '';
  const env = state.examEnvStatus;
  const examTitle = s ? s.title : sp!.title;

  const mcqCount = s ? s.mcqs.length : 10;
  const shortCount = s ? s.shortQuestions.length : 0;
  const longCount = s ? s.longQuestions.length : 0;
  const totalQ = mcqCount + shortCount + longCount;
  const mcqCap = s ? Math.min(mcqCount, Math.max(1, s.mcqChoiceCap || mcqCount)) : 10;
  const shortCap = s ? Math.min(shortCount, Math.max(0, s.shortChoiceCap || shortCount)) : 0;
  const longCap = s ? Math.min(longCount, Math.max(0, s.longChoiceCap || longCount)) : 0;
  const totalMarks = mcqCap * 1 + shortCap * 2 + longCap * 5;

  const durationLabel = s
    ? s.durationMinutes > 0
      ? s.durationMinutes >= 60
        ? `${Math.floor(s.durationMinutes / 60)}h ${s.durationMinutes % 60 ? `${s.durationMinutes % 60}m` : ''}`.trim()
        : `${s.durationMinutes} min`
      : ui('Untimed', 'असीमित')
    : '5 min';

  const markingLabel = ui(`${totalMarks} Marks · No -ve`, `${totalMarks} अंक · कोई -ve नहीं`);

  const sectionPartsEn: string[] = [];
  const sectionPartsHi: string[] = [];
  if (mcqCount > 0) {
    sectionPartsEn.push(mcqCap < mcqCount ? `Section A: any <strong>${mcqCap} of ${mcqCount} MCQs</strong> (1M)` : `Section A: <strong>${mcqCount} MCQs</strong> (1M)`);
    sectionPartsHi.push(mcqCap < mcqCount ? `खंड A: <strong>${mcqCount} में से कोई ${mcqCap} MCQ</strong> (1M)` : `खंड A: <strong>${mcqCount} MCQ</strong> (1M)`);
  }
  if (shortCount > 0) {
    sectionPartsEn.push(shortCap < shortCount ? `Section B: any <strong>${shortCap} of ${shortCount} Short</strong> (2M)` : `Section B: <strong>${shortCount} Short</strong> (2M)`);
    sectionPartsHi.push(shortCap < shortCount ? `खंड B: <strong>${shortCount} में से ${shortCap} लघु</strong> (2M)` : `खंड B: <strong>${shortCount} लघु</strong> (2M)`);
  }
  if (longCount > 0) {
    sectionPartsEn.push(longCap < longCount ? `Section C: any <strong>${longCap} of ${longCount} Long</strong> (5M)` : `Section C: <strong>${longCount} Long</strong> (5M)`);
    sectionPartsHi.push(longCap < longCount ? `खंड C: <strong>${longCount} में से ${longCap} दीर्घ</strong> (5M)` : `खंड C: <strong>${longCount} दीर्घ</strong> (5M)`);
  }
  const patternCopy = ui(
    `${sectionPartsEn.join(' · ')}. Attempt caps are strictly enforced with zero negative marking.`,
    `${sectionPartsHi.join(' · ')}। प्रश्न सीमा सख्ती से लागू रहेगी और कोई ऋणात्मक अंकन नहीं है।`,
  );

  const readyLabel = ui('✓ Ready', '✓ तैयार');
  const tapLabel = ui('Tap to Set', 'सेट करें');

  const offlineReady = !env.isOnline;
  const dndReady = env.dndActive || (state.examLockDnd && (env.dndGranted || !env.isNativeAndroid));
  const pinReady = env.screenPinned || state.examLockPinning;
  const immersiveReady = env.fullscreenActive || state.examLockImmersive;
  const ackChecked = state.examInstructionsAck;

  const shieldSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>`;
  const wifiOffSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="2" y1="2" x2="22" y2="22"/><path d="M8.5 16.5a5 5 0 0 1 7 0"/><path d="M2 8.82a15 15 0 0 1 4.17-2.65"/><path d="M10.66 5c4.01-.36 8.14.9 11.34 3.76"/><path d="M16.85 11.25a10 10 0 0 1 2.22 1.68"/><path d="M5 13a10 10 0 0 1 5.24-2.76"/><line x1="12" y1="20" x2="12.01" y2="20"/></svg>`;
  const bellOffSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.7 3A6 6 0 0 1 18 8a21.3 21.3 0 0 0 .6 5"/><path d="M17 17H3s3-2 3-9a4.67 4.67 0 0 1 .3-1.7"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><line x1="2" y1="2" x2="22" y2="22"/></svg>`;
  const lockSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`;
  const screenSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`;
  const clipboardSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="2" width="8" height="4" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M9 12h6"/><path d="M9 16h6"/></svg>`;

  return `
    <div class="modal-backdrop open exam-precheck-backdrop no-print" id="examPreCheckBackdrop" role="dialog" aria-modal="true" aria-label="${ui('Exam Protection & Lock Shield', 'परीक्षा सुरक्षा व लॉक शील्ड')}">
      <div class="modal-sheet exam-precheck-modal">
        <div class="precheck-header">
          <div class="precheck-shield-badge" aria-hidden="true">${shieldSvg}</div>
          <div class="precheck-header-copy">
            <h2 class="precheck-title">${ui('Exam Protection & Lock Shield', 'परीक्षा सुरक्षा व लॉक शील्ड')}</h2>
            <p class="precheck-subtitle">${esc(examTitle)}</p>
          </div>
          <button type="button" class="precheck-close-btn" id="btnClosePreExamCheck" aria-label="${ui('Close', 'बंद करें')}">✕</button>
        </div>

        <div class="precheck-blueprint-strip" aria-label="${ui('Exam Blueprint', 'परीक्षा रूपरेखा')}">
          <div class="precheck-bp-pill">
            <span class="precheck-bp-lbl">${ui('Total Questions', 'कुल प्रश्न')}</span>
            <span class="precheck-bp-val">${totalQ} ${ui('Qs', 'प्रश्न')}</span>
          </div>
          <div class="precheck-bp-pill">
            <span class="precheck-bp-lbl">${ui('Duration', 'अवधि')}</span>
            <span class="precheck-bp-val">${durationLabel}</span>
          </div>
          <div class="precheck-bp-pill">
            <span class="precheck-bp-lbl">${ui('Marking Scheme', 'अंकन योजना')}</span>
            <span class="precheck-bp-val">${markingLabel}</span>
          </div>
        </div>

        <div class="exam-precheck-body">
          <div class="precheck-grid-2x2" role="group" aria-label="${ui('Protection Controls', 'सुरक्षा नियंत्रण')}">
            <button type="button" class="precheck-tile-btn ${offlineReady ? 'is-ready' : 'is-pending'}" id="btnPreExamTileOffline">
              <div class="precheck-tile-top">
                <span class="precheck-tile-ico-badge ${offlineReady ? 'ready' : 'pending'}">${wifiOffSvg}</span>
                <span class="precheck-tile-state ${offlineReady ? 'ready' : 'pending'}">${offlineReady ? readyLabel : tapLabel}</span>
              </div>
              <div class="precheck-tile-title">${ui('Offline Mode', 'ऑफ़लाइन मोड')}</div>
              <div class="precheck-tile-meta">${offlineReady ? ui('Airplane / Offline', 'ऑफ़लाइन सुरक्षित') : ui('Pause Wi-Fi & Data', 'इंटरनेट बंद करें')}</div>
            </button>

            <button type="button" class="precheck-tile-btn ${dndReady ? 'is-ready' : 'is-pending'}" id="btnPreExamTileDnd">
              <div class="precheck-tile-top">
                <span class="precheck-tile-ico-badge ${dndReady ? 'ready' : 'pending'}">${bellOffSvg}</span>
                <span class="precheck-tile-state ${dndReady ? 'ready' : 'pending'}">${dndReady ? readyLabel : tapLabel}</span>
              </div>
              <div class="precheck-tile-title">${ui('Mute Alerts (DND)', 'अलर्ट म्यूट (DND)')}</div>
              <div class="precheck-tile-meta">${dndReady ? ui('Do Not Disturb On', 'DND सक्रिय') : ui('Silence Popups', 'नोटिफिकेशन रोकें')}</div>
            </button>

            <button type="button" class="precheck-tile-btn ${pinReady ? 'is-ready' : 'is-pending'}" id="btnPreExamTilePin">
              <div class="precheck-tile-top">
                <span class="precheck-tile-ico-badge ${pinReady ? 'ready' : 'pending'}">${lockSvg}</span>
                <span class="precheck-tile-state ${pinReady ? 'ready' : 'pending'}">${pinReady ? readyLabel : tapLabel}</span>
              </div>
              <div class="precheck-tile-title">${ui('App Screen Pin', 'ऐप स्क्रीन पिन')}</div>
              <div class="precheck-tile-meta">${pinReady ? ui('Screen Lock Armed', 'स्क्रीन लॉक तैयार') : ui('Lock to Exam App', 'ऐप लॉक चालू करें')}</div>
            </button>

            <button type="button" class="precheck-tile-btn ${immersiveReady ? 'is-ready' : 'is-pending'}" id="btnPreExamTileImmersive">
              <div class="precheck-tile-top">
                <span class="precheck-tile-ico-badge ${immersiveReady ? 'ready' : 'pending'}">${screenSvg}</span>
                <span class="precheck-tile-state ${immersiveReady ? 'ready' : 'pending'}">${immersiveReady ? readyLabel : tapLabel}</span>
              </div>
              <div class="precheck-tile-title">${ui('Immersive View', 'फ़ुलस्क्रीन व्यू')}</div>
              <div class="precheck-tile-meta">${immersiveReady ? ui('System Bars Hidden', 'सिस्टम बार छिपे') : ui('Hide Status & Nav', 'बार छिपाएँ')}</div>
            </button>
          </div>

          ${
            state.examOfflineHelpVisible
              ? `<div class="precheck-web-guide">
                   <span>${ui(
                     'Swipe down your status bar to enable Airplane Mode or turn off Wi-Fi/Data. Exams work 100% offline.',
                     'स्टेटस बार नीचे खींचकर एयरप्लेन मोड या Wi-Fi/डेटा बंद करें। सभी परीक्षाएँ 100% ऑफ़लाइन चलती हैं।',
                   )}</span>
                   <button type="button" class="precheck-recheck-link" id="btnPreExamRecheckNet">↻ ${ui('Recheck', 'पुनः जांचें')}</button>
                 </div>`
              : ''
          }

          <div class="precheck-instructions-card" role="region" aria-label="${ui('Official CBT Exam Instructions', 'आधिकारिक CBT परीक्षा निर्देश')}">
            <div class="precheck-instructions-head">
              <span class="precheck-instructions-title">${clipboardSvg}<span>${ui('Exam Mode Instructions', 'परीक्षा मोड निर्देश')}</span></span>
              <span class="precheck-instructions-hint">${ui('Official CBT Rules', 'आधिकारिक CBT नियम')}</span>
            </div>
            <div class="precheck-instructions-scroll">
              <div class="precheck-rule-row">
                <span class="precheck-rule-num">1</span>
                <div class="precheck-rule-copy"><strong>${ui('BSEB Pattern & Attempt Cap:', 'BSEB पैटर्न व प्रश्न सीमा:')}</strong> ${patternCopy}</div>
              </div>
              <div class="precheck-rule-row">
                <span class="precheck-rule-num">2</span>
                <div class="precheck-rule-copy">
                  <strong>${ui('CBT Palette Color Guide:', 'CBT पैलेट रंग मार्गदर्शिका:')}</strong>
                  <div class="precheck-palette-guide">
                    <span class="precheck-pal-item"><span class="precheck-pal-dot not-visited"></span>${ui('Not Visited', 'अदेखा')}</span>
                    <span class="precheck-pal-item"><span class="precheck-pal-dot unanswered"></span>${ui('Unanswered', 'अनुत्तरित')}</span>
                    <span class="precheck-pal-item"><span class="precheck-pal-dot answered"></span>${ui('Answered', 'उत्तरित')}</span>
                    <span class="precheck-pal-item"><span class="precheck-pal-dot marked"></span>${ui('Marked for Review', 'समीक्षा हेतु')}</span>
                  </div>
                </div>
              </div>
              <div class="precheck-rule-row">
                <span class="precheck-rule-num">3</span>
                <div class="precheck-rule-copy"><strong>${ui('Subjective Input & AI Grading:', 'सब्जेक्टिव उत्तर व AI मूल्यांकन:')}</strong> ${ui('2M/5M answers accept <strong>Photo Scan (OCR)</strong>, <strong>Voice Dictation</strong>, or <strong>Text</strong>. Automated AI evaluation & full analytics appear immediately upon submission.', '2M/5M उत्तरों में <strong>फ़ोटो स्कैन (OCR)</strong>, <strong>वॉइस डिक्टेशन</strong> या <strong>टेक्स्ट</strong> लिखें। सबमिट करते ही स्वचालित AI मूल्यांकन व संपूर्ण विश्लेषण दिखेगा।')}</div>
              </div>
              <div class="precheck-rule-row">
                <span class="precheck-rule-num">4</span>
                <div class="precheck-rule-copy"><strong>${ui('Anti-Cheat Integrity Rule:', 'एंटी-चीट अखंडता नियम:')}</strong> ${ui('Screenshots & screen recording are blocked. Leaving the exam screen or opening other apps logs a focus warning and <strong>auto-submits on the 3rd switch</strong>.', 'स्क्रीनशॉट व स्क्रीन रिकॉर्डिंग ब्लॉक रहेंगे। परीक्षा स्क्रीन छोड़ने या अन्य ऐप खोलने पर चेतावनी दर्ज होगी और <strong>तीसरी बार ऐप बदलने पर परीक्षा स्वतः सबमिट</strong> हो जाएगी।')}</div>
              </div>
            </div>
          </div>
        </div>

        <div class="precheck-footer">
          <label class="precheck-ack-row ${ackChecked ? 'is-checked' : ''}" for="chkPreExamAck">
            <input type="checkbox" class="precheck-ack-input" id="chkPreExamAck" ${ackChecked ? 'checked' : ''} />
            <span>${ui('I have read the exam instructions', 'मैंने परीक्षा के सभी निर्देश पढ़ लिए हैं')}</span>
          </label>
          <button type="button" class="precheck-primary-cta" id="btnStartLockedExam" ${ackChecked ? '' : 'disabled'}>
            ${shieldSvg}<span>${ui('Enable Protections & Start Exam', 'सुरक्षा सक्रिय करें व परीक्षा शुरू करें')}</span>
          </button>
          <button type="button" class="precheck-secondary-text-btn" id="btnStartWithoutLock" ${ackChecked ? '' : 'disabled'}>
            ${ui('Start Without Lock', 'बिना लॉक शुरू करें')}
          </button>
        </div>
      </div>
    </div>
  `;
}
