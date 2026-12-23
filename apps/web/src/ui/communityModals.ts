// Community / live-test / leaderboard / streak-XP / daily-target modals
// extracted from src/main.ts (main.ts module split 2.12,
// docs/MAIN-TS-MODULE-SPLIT-PLAN.md). Function bodies are moved verbatim;
// shell dependencies arrive through CommunityModalsDeps. Eager import (they
// render on the dashboard first paint); storage keys and state stay in the
// shell.
import {
  BIHAR_DISTRICTS,
  parseStudyXpTag,
} from '@shared/data/communitySync';
import {
  getRollingSevenDayStreak,
  resolveActiveExamYear,
  syncStreakFreezeShield,
} from '@shared/data/examCalendarData';
import { isHundredMarkSubject } from '@shared/utils/bsebBlueprint';
import { esc } from '@shared/utils/mathSanitizer';
import { computeDashboardStats } from './dashboardPage';
import type { AppState, CommunityModalsShellFns } from '../main';

export type CommunityModalsState = Pick<
  AppState,
  | 'activeStudyDates'
  | 'activeSubjectId'
  | 'analytics'
  | 'communityState'
  | 'countdownSubjectId'
  | 'leaderboardData'
  | 'leaderboardDistrict'
  | 'leaderboardLoading'
  | 'leaderboardModalOpen'
  | 'leaderboardScope'
  | 'livePopupOpen'
  | 'liveTestSyllabusModalOpen'
  | 'quickRev'
  | 'settings'
  | 'streakFreezeInfo'
  | 'streakModalOpen'
  | 'subjectsIndex'
  | 'targetModalOpen'
  | 'xpBreakdownModalOpen'
>;

export interface CommunityModalsDeps extends CommunityModalsShellFns {
  state: CommunityModalsState;
}

export function formatLiveWindowRemaining(ui: (en: string, hi: string) => string, endsAtIso: string): string {
  const endMs = Date.parse(endsAtIso);
  if (!Number.isFinite(endMs)) return '';
  const diffSec = Math.max(0, Math.floor((endMs - Date.now()) / 1000));
  if (diffSec <= 0) return ui('Closing soon', 'शीघ्र समाप्त');
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m ${s}s`;
}

export function renderLiveTestPopupModalHtml(deps: CommunityModalsDeps): string {
  const { formatSubjectDisplayName, state, ui } = deps;
  if (!state.livePopupOpen) return '';
  const ev = state.communityState.activeLiveEvent;
  if (!ev || !ev.is_active) return '';
  const rem = formatLiveWindowRemaining(deps.ui, ev.ends_at);
  const subObj = state.subjectsIndex.find((s) => s.id === ev.subject_id);
  const subLbl = subObj ? formatSubjectDisplayName(subObj) : ev.subject_id.toUpperCase();
  const chList = (ev.chapters_csv || '').split(',').map((x) => x.trim()).filter(Boolean);
  const scopeDesc = chList.length > 0 ? `Ch ${chList.join(', ')}` : ui('Full Syllabus', 'पूर्ण पाठ्यक्रम');

  return `
    <div class="modal-backdrop open no-print" id="liveTestPopupBackdrop">
      <div class="settings-modal live-test-popup-card" role="dialog" aria-modal="true" aria-label="${ui('Live Test Available Now', 'लाइव टेस्ट अभी उपलब्ध है')}">
        <div class="live-mega-head" style="margin-bottom:8px;">
          <span class="live-mega-pulse">🔴 ${ui('SECTION LIVE TEST NOW', 'चयनित लाइव टेस्ट चालू')}</span>
          ${rem ? `<span class="live-mega-timer">⏱ ${esc(rem)} ${ui('left', 'शेष')}</span>` : ''}
        </div>
        <h3 style="margin:0 0 6px;font-size:16.5px;font-weight:900;color:var(--ink);">${esc(ev.title)}</h3>
        <div style="font-size:12px;color:var(--muted);margin-bottom:12px;">
          <strong>${esc(subLbl)}</strong> · ${esc(scopeDesc)} · ${ev.duration_minutes} ${ui('min', 'मिनट')}
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-primary" style="flex:1;min-width:160px;" id="btnLivePopupJoin">🚀 ${ui('Join Live Test Now', 'अभी लाइव टेस्ट शुरू करें')}</button>
          <button type="button" class="btn" id="btnLivePopupLater">${ui('Later', 'बाद में')}</button>
          <button type="button" class="btn btn-sm" id="btnLivePopupCloseEvent" title="${ui('End this live event', 'इस लाइव टेस्ट को बंद करें')}">⏹ ${ui('End Live', 'बंद करें')}</button>
        </div>
      </div>
    </div>
  `;
}

export function renderCommunityLiveBannersHtml(deps: CommunityModalsDeps): string {
  const { formatSubjectDisplayName, state, ui } = deps;
  const comm = state.communityState;
  const bc = comm.broadcastNotice;
  const ev = comm.activeLiveEvent;
  const mods = comm.modularTests || [];
  let out = '';

  if (bc && bc.is_active && (bc.title || bc.message)) {
    out += `
      <section class="community-broadcast-banner" role="status">
        <div class="community-bc-icon">📢</div>
        <div style="flex:1;min-width:0;">
          <div class="community-bc-title">${esc(bc.title || ui('Announcement', 'सूचना'))}</div>
          ${bc.message ? `<div class="community-bc-msg">${esc(bc.message)}</div>` : ''}
        </div>
      </section>
    `;
  }

  if (ev && ev.is_active) {
    const rem = formatLiveWindowRemaining(deps.ui, ev.ends_at);
    const evSubId = ev.subject_id || 'biology';
    const evSubObj = state.subjectsIndex.find((s) => s.id === evSubId);
    const evSubLbl = evSubObj ? formatSubjectDisplayName(evSubObj) : evSubId.toUpperCase();
    const rawEvChs = (ev.chapters_csv || '').split(',').map((s) => Number(s.trim())).filter((n) => Number.isFinite(n) && n > 0);
    const evTotChs = rawEvChs.length > 0 ? rawEvChs.length : (evSubObj?.chapterSummaries || []).length;
    out += `
      <section class="live-mega-banner" aria-label="${ui('Live Test', 'लाइव टेस्ट')}">
        <div class="live-mega-head">
          <span class="live-mega-pulse">🔴 ${ui('LIVE TEST NOW', 'अभी लाइव टेस्ट चालू')}</span>
          ${rem ? `<span class="live-mega-timer">⏱ ${esc(rem)} ${ui('left', 'शेष')}</span>` : ''}
        </div>
        <div class="live-mega-title">${esc(ev.title)}</div>
        <div class="live-mega-meta">${esc(evSubLbl)} · ${evTotChs} ${ui('Ch', 'अध्याय')} · ${ev.duration_minutes} ${ui('min', 'मिनट')} · ${ui('All-Bihar Live Ranking', 'अखिल बिहार लाइव रैंक')}</div>
        <div class="live-mega-actions">
          <button type="button" class="btn btn-primary btn-sm" id="btnJoinLiveMegaTest">🚀 ${ui('Join Live Test Now', 'अभी लाइव टेस्ट शुरू करें')}</button>
          <button type="button" class="btn btn-sm" id="btnLiveMegaOpenSyllabus">📋 ${ui('Test Syllabus', 'टेस्ट सिलेबस')}</button>
          <button type="button" class="btn btn-sm sb-live-btn" id="btnReopenLivePopupBanner">🔔 ${ui('Live Alert', 'लाइव अलर्ट')}</button>
          <button type="button" class="btn btn-sm" id="btnEndLiveMegaBanner" title="${ui('End live test alert', 'लाइव टेस्ट समाप्त करें')}">⏹ ${ui('End', 'रोकें')}</button>
        </div>
      </section>
    `;
  }

  if (mods.length > 0) {
    out += `
      <section class="modular-tests-strip">
        <div class="modular-tests-head">📅 ${ui('Upcoming & Live Subject Tests', 'आगामी और लाइव विषय टेस्ट')} (${mods.length})</div>
        <div class="modular-tests-list" style="display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:6px;-webkit-overflow-scrolling:touch;">
          ${mods.map((m) => `
            <div class="modular-test-card" style="flex:0 0 260px;scroll-snap-align:start;">
              <div style="min-width:0;flex:1;">
                <div style="font-weight:800;font-size:12.6px;color:var(--ink);">${esc(m.title)}</div>
                <div style="font-size:11px;color:var(--muted);">${esc(m.subject_id.toUpperCase())} · ${m.question_count} Qs · ${m.duration_minutes} min</div>
              </div>
              <button type="button" class="btn btn-sm btn-primary" data-launch-modular-test="${esc(m.id)}">▶ ${ui('Start', 'शुरू')}</button>
            </div>
          `).join('')}
        </div>
      </section>
    `;
  }

  return out;
}

export function renderLiveTestSyllabusModalHtml(deps: CommunityModalsDeps): string {
  const { formatSubjectDisplayName, isChapterCompleted, state, ui, useEnglishFor } = deps;
  if (!state.liveTestSyllabusModalOpen) return '';
  const ev = state.communityState.activeLiveEvent;
  const isLive = Boolean(ev && ev.is_active);
  const subId = (isLive && ev?.subject_id) || state.countdownSubjectId || state.activeSubjectId || 'biology';
  const subObj = state.subjectsIndex.find((s) => s.id === subId) || state.subjectsIndex[0];
  const subLbl = subObj ? formatSubjectDisplayName(subObj) : subId.toUpperCase();
  const rawEvChs = isLive && ev?.chapters_csv
    ? ev.chapters_csv.split(',').map((s) => Number(s.trim())).filter((n) => Number.isFinite(n) && n > 0)
    : [];
  const allChSums = subObj?.chapterSummaries || [];
  const includedSet = new Set<number>(rawEvChs.length > 0 ? rawEvChs : allChSums.map((c) => c.id));
  const includedCount = includedSet.size;
  const doneCount = Array.from(includedSet).filter((cid) => isChapterCompleted(subId, cid)).length;
  const readyPct = includedCount > 0 ? Math.round((doneCount / includedCount) * 100) : 0;
  const is100 = isHundredMarkSubject(subId);
  const pat = isLive && ev?.pattern ? ev.pattern : (is100 ? '100m' : '70m');
  const patMatch = pat.toLowerCase().match(/^custom_(\d+)$/);
  const qCount = patMatch ? Number(patMatch[1]) : (pat === '100m' ? 100 : (pat === 'chapter_sprint' ? 25 : 70));
  const durMin = isLive && ev?.duration_minutes ? ev.duration_minutes : 195;
  const testTitle = isLive && ev?.title ? ev.title : `${subLbl} · ${ui(`AbhyasOS ${resolveActiveExamYear()} Live Mock Test`, `AbhyasOS ${resolveActiveExamYear()} लाइव मॉक टेस्ट`)}`;
  const units = (subObj?.units || []).filter((u) => (u.chapterIds || []).some((cid) => includedSet.has(cid)));
  const chById = new Map(allChSums.map((c) => [c.id, c]));

  return `
    <div class="modal-backdrop open no-print" id="liveTestSyllabusBackdrop">
      <div class="settings-modal live-syl-modal-card" role="dialog" aria-modal="true" aria-label="${ui('Live Test Syllabus', 'लाइव टेस्ट सिलेबस')}">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-bottom:10px;">
          <div>
            <div style="font-size:10.8px;font-weight:900;color:#dc2626;letter-spacing:0.35px;">📋 ${ui('TEST SYLLABUS', 'टेस्ट सिलेबस')}</div>
            <h3 style="margin:2px 0 0;font-size:16px;font-weight:900;color:var(--ink);">${esc(testTitle)}</h3>
          </div>
          <button type="button" class="btn btn-sm" id="btnCloseLiveTestSyllabus">✕</button>
        </div>
        <div class="live-syl-summary-grid">
          <div class="live-syl-stat"><span>${ui('Questions', 'प्रश्न')}</span><strong>${qCount} MCQs</strong></div>
          <div class="live-syl-stat"><span>${ui('Duration', 'समय')}</span><strong>${durMin} ${ui('min', 'मिनट')}</strong></div>
          <div class="live-syl-stat"><span>${ui('Chapters', 'अध्याय')}</span><strong>${includedCount} ${ui('Ch', 'अध्याय')}</strong></div>
          <div class="live-syl-stat"><span>${ui('Prepared', 'तैयारी')}</span><strong>${doneCount}/${includedCount} (${readyPct}%)</strong></div>
        </div>
        <div class="live-syl-units-scroll">
          ${units.length > 0
            ? units.map((u) => {
                const uChs = (u.chapterIds || []).filter((cid) => includedSet.has(cid));
                const uDone = uChs.filter((cid) => isChapterCompleted(subId, cid)).length;
                const uLbl = useEnglishFor(subId) && u.titleEnglish ? u.titleEnglish : u.titleHindi;
                return `
                  <div class="live-syl-unit-block">
                    <div class="live-syl-unit-head">
                      <span><strong>${esc(u.roman)}:</strong> ${esc(uLbl)}</span>
                      <span class="live-syl-unit-cnt">${uDone}/${uChs.length} ✓</span>
                    </div>
                    <div class="live-syl-ch-list">
                      ${uChs.map((cid) => {
                        const c = chById.get(cid);
                        const cTitle = c ? (useEnglishFor(subId) && c.titleEnglish ? c.titleEnglish : c.titleHindi) : `Chapter ${cid}`;
                        const done = isChapterCompleted(subId, cid);
                        return `
                          <div class="live-syl-ch-row">
                            <span class="live-syl-ch-name">${done ? '✅' : '▫️'} <strong>Ch ${cid}.</strong> ${esc(cTitle)}</span>
                            <button type="button" class="btn btn-sm live-syl-ch-read" data-live-syl-read-sub="${esc(subId)}" data-live-syl-read-ch="${cid}">📖 ${ui('Read', 'पढ़ें')}</button>
                          </div>
                        `;
                      }).join('')}
                    </div>
                  </div>
                `;
              }).join('')
            : allChSums.filter((c) => includedSet.has(c.id)).map((c) => {
                const cTitle = useEnglishFor(subId) && c.titleEnglish ? c.titleEnglish : c.titleHindi;
                const done = isChapterCompleted(subId, c.id);
                return `
                  <div class="live-syl-ch-row">
                    <span class="live-syl-ch-name">${done ? '✅' : '▫️'} <strong>Ch ${c.id}.</strong> ${esc(cTitle)}</span>
                    <button type="button" class="btn btn-sm live-syl-ch-read" data-live-syl-read-sub="${esc(subId)}" data-live-syl-read-ch="${c.id}">📖 ${ui('Read', 'पढ़ें')}</button>
                  </div>
                `;
              }).join('')}
        </div>
        <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:12px;">
          <button type="button" class="btn btn-sm" id="btnCancelLiveTestSyllabus">${ui('Close', 'बंद करें')}</button>
          <button type="button" class="btn btn-primary btn-sm" id="btnStartLiveFromSyllabusModal">🚀 ${isLive ? ui('Join Live Test Now', 'अभी लाइव टेस्ट शुरू करें') : ui('Start Live Test', 'लाइव टेस्ट शुरू करें')}</button>
        </div>
      </div>
    </div>
  `;
}

export function renderLeaderboardModalHtml(deps: CommunityModalsDeps): string {
  const { computeWebStudyXp, formatHalfMark, state, ui } = deps;
  if (!state.leaderboardModalOpen) return '';
  const data = state.leaderboardData;
  const entries = data.entries || [];
  const myEntry = data.myEntry;
  const scope = state.leaderboardScope;
  const myXp = computeWebStudyXp();
  return `
    <div class="modal-backdrop open" id="leaderboardModalBackdrop">
      <div class="settings-modal leaderboard-modal" role="dialog" aria-label="${ui('All-Bihar Leaderboard', 'अखिल बिहार लीडरबोर्ड')}">
        <div class="modal-head">
          <div class="modal-title">🏆 ${ui('Bihar Topper Leaderboard', 'बिहार टॉपर लीडरबोर्ड')}</div>
          <button type="button" class="modal-close" id="btnCloseLeaderboardModal">✕</button>
        </div>

        <div class="lb-controls-row">
          <div class="lb-tabs" role="tablist">
            <button type="button" class="d3-filter-chip ${scope === 'all' ? 'active' : ''}" data-lb-scope="all">${ui('All-Bihar XP', 'संपूर्ण बिहार XP')}</button>
            <button type="button" class="d3-filter-chip ${scope === 'weekly' ? 'active' : ''}" data-lb-scope="weekly">${ui('Weekly XP', 'साप्ताहिक XP')}</button>
            <button type="button" class="d3-filter-chip ${scope === 'mega' ? 'active' : ''}" data-lb-scope="mega">${ui('Mega Test', 'मेगा टेस्ट')}</button>
          </div>
          <div style="display:flex;gap:6px;align-items:center;">
            <select id="selectLbDistrict" class="lb-district-select" aria-label="${ui('Filter by Bihar District', 'जिला चुनें')}">
              <option value="all" ${state.leaderboardDistrict === 'all' ? 'selected' : ''}>${ui('All 38 Districts', 'सभी 38 जिले')}</option>
              ${BIHAR_DISTRICTS.map((d) => `<option value="${esc(d)}" ${state.leaderboardDistrict === d ? 'selected' : ''}>${esc(d)}</option>`).join('')}
            </select>
            <button type="button" class="btn btn-sm" id="btnSyncMyXpLeaderboard" title="${ui('Sync your Study XP now', 'अपना Study XP अभी सिंक करें')}">⭐ ${myXp.totalXp}</button>
            <button type="button" class="btn btn-sm" id="btnRefreshLeaderboard">🔄</button>
          </div>
        </div>

        <div class="lb-meta-bar">
          <span>${data.source === 'firebase_live' ? '🟢 Live Firebase' : '🟡 Offline / Local Cache'} · ${scope === 'mega' ? ui('Ranked by Mega Test Score', 'मेगा टेस्ट स्कोर आधारित रैंक') : ui('Ranked by Tests + Practice + Reading/Focus + Chapters + Streak', 'टेस्ट + अभ्यास + पढ़ाई समय + अध्याय + स्ट्रीक आधारित रैंक')}</span>
          ${data.pendingQueueCount > 0 ? `<span class="lb-queue-pill">⏳ ${data.pendingQueueCount} ${ui('queued to sync', 'सिंक के लिए कतारबद्ध')}</span>` : ''}
        </div>

        <div class="lb-list-scroll">
          ${
            state.leaderboardLoading
              ? `<div style="padding:24px;text-align:center;color:var(--muted);">⏳ ${ui('Loading rankings...', 'रैंक लोड हो रही है...')}</div>`
              : entries.length === 0
                ? `<div style="padding:24px;text-align:center;color:var(--muted);font-size:12.5px;">${ui('No scores recorded yet for this filter. Study, practice, or tap ⭐ Sync XP to claim Rank #1!', 'इस फ़िल्टर में अभी कोई स्कोर नहीं है। अभ्यास करें या ⭐ Sync XP दबाकर रैंक #1 पाएँ!')}</div>`
                : entries.map((row) => {
                    const medal = row.rank === 1 ? '🥇' : row.rank === 2 ? '🥈' : row.rank === 3 ? '🥉' : `#${row.rank}`;
                    const xpTag = parseStudyXpTag(row.mode_tag);
                    const isXpRow = scope !== 'mega';
                    const scoreLabel = isXpRow
                      ? `${Math.round(row.composite_xp ?? row.score)} XP`
                      : `${formatHalfMark(row.score)}/${Math.round(row.max_marks)}`;
                    return `
                      <div class="lb-row ${row.isMe ? 'me' : ''}">
                        <div class="lb-rank-badge">${medal}</div>
                        <div class="lb-row-info">
                          <div class="lb-row-name">${esc(row.student_name)} ${row.isMe ? `<span class="lb-you-tag">${ui('YOU', 'आप')}</span>` : ''}</div>
                          <div class="lb-row-sub">${esc(row.district)} · ${esc(row.subject_id.toUpperCase())}</div>
                          ${
                            isXpRow && xpTag.isXp
                              ? `<div class="lb-xp-breakdown"><span>⚡ ${xpTag.questions} Qs</span><span>⏱ ${xpTag.focusMinutes}m</span><span>📖 ${xpTag.chapters} Ch</span><span>🔥 ${xpTag.streak}d</span></div>`
                              : ''
                          }
                        </div>
                        <div class="lb-row-stats">
                          <div class="lb-row-score">${scoreLabel}</div>
                          <div class="lb-row-acc">${row.accuracy_pct}% ${ui('acc', 'सटीक')}</div>
                        </div>
                      </div>
                    `;
                  }).join('')
          }
        </div>

        <div class="lb-pinned-me">
          <div style="font-size:11px;font-weight:800;opacity:0.85;">${ui('YOUR PINNED RANK', 'आपकी पिन की गई रैंक')} · ${myXp.totalXp} XP (${myXp.practiceQuestions} Qs · ${myXp.focusMinutes}m · ${myXp.completedChapters} Ch)</div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:2px;">
            <div>
              <strong>${data.myRank > 0 ? `#${data.myRank}` : 'Unranked'}</strong> · ${esc(data.myName)} (${esc(data.myDistrict)})
            </div>
            <div style="font-weight:900;">
              ${
                myEntry
                  ? scope !== 'mega'
                    ? `${Math.round(myEntry.composite_xp ?? myEntry.score)} XP · ${myEntry.accuracy_pct}%`
                    : `${formatHalfMark(myEntry.score)}/${Math.round(myEntry.max_marks)} · ${myEntry.accuracy_pct}%`
                  : `${myXp.totalXp} XP`
              }
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function renderStreakBreakdownModalHtml(deps: CommunityModalsDeps): string {
  const { getDailyProgressToday, state, ui } = deps;
  if (!state.streakModalOpen) return '';
  const kpi = computeDashboardStats({
    history: state.analytics.history || [],
    chapterStats: state.analytics.chapterStats || {},
    streakDays: state.analytics.streakDays || 1,
    effectiveStreakDays: state.streakFreezeInfo?.effectiveStreakDays || 1,
  });
  const isEn = state.settings.studyMedium === 'en';
  const freezeInfo = state.streakFreezeInfo || syncStreakFreezeShield(state.activeStudyDates);
  const frozenDates = freezeInfo.state.frozenDates || [];
  const sevenDays = getRollingSevenDayStreak(state.activeStudyDates, isEn, frozenDates);
  const dp = getDailyProgressToday();
  const dailyGoal = state.settings.dailyTargetGoal || 25;
  const solvedToday = dp.cardsReviewed + dp.testsDone * 10;
  const pctGoal = Math.min(100, Math.round((solvedToday / Math.max(1, dailyGoal)) * 100));

  return `
    <div class="modal-backdrop open" id="streakModalBackdrop">
      <div class="settings-modal settings-compact" role="dialog" aria-modal="true" aria-label="${ui('Study Streak & Daily Goal Breakdown', 'अध्ययन स्ट्रीक और दैनिक लक्ष्य विवरण')}">
        <div class="modal-head" style="margin-bottom:10px;">
          <div class="modal-title">🔥 ${Math.max(1, kpi.streak)} ${ui('Day Study Streak', 'दिन लगातार अध्ययन')}</div>
          <button type="button" class="modal-close" id="btnCloseStreakModal">✕</button>
        </div>
        <div class="streak-7-grid" style="margin-bottom:12px;">
          ${sevenDays
            .map(
              (d) => `
              <div class="streak-day-cell ${d.active ? 'active' : ''} ${d.frozen ? 'frozen' : ''} ${d.isToday ? 'today' : ''}" title="${d.frozen ? ui('Protected by Streak Freeze Shield', 'स्ट्रीक फ़्रीज़ शील्ड द्वारा सुरक्षित') : ''}">
                <span class="streak-day-name">${esc(d.dayShort)}</span>
                <span class="streak-day-dot">${d.frozen ? '❄️' : d.active ? '🔥' : '○'}</span>
                <span class="streak-day-num">${d.dateNum}</span>
              </div>
            `,
            )
            .join('')}
        </div>
        <div class="streak-freeze-card" role="status">
          <div class="streak-freeze-head">
            <div class="streak-freeze-title">❄️ ${ui('Streak Freeze Shield', 'स्ट्रीक फ़्रीज़ शील्ड')}</div>
            <span class="streak-freeze-pill ${freezeInfo.state.freezesAvailable > 0 ? 'ready' : 'recharging'}">
              ${
                freezeInfo.state.freezesAvailable > 0
                  ? `${freezeInfo.state.freezesAvailable}/2 ${ui('Ready', 'तैयार')}`
                  : ui('Recharging', 'रिचार्ज हो रहा')
              }
            </span>
          </div>
          <div class="streak-freeze-desc">
            ${
              freezeInfo.autoProtectedYesterday
                ? `🛡️ <strong>${ui('Auto-Saved Yesterday!', 'कल का दिन स्वतः बचाया गया!')}</strong> ${ui('Your Freeze Shield bridged a missed day so your streak stayed intact.', 'आपके फ़्रीज़ शील्ड ने 1 दिन के अंतर को भरकर आपकी स्ट्रीक टूटने से बचा ली।')}`
                : ui(
                    `You earn 1 free Streak Freeze every 7 days. If you miss 1 day accidentally, it auto-protects your streak. Next free shield in ${freezeInfo.daysUntilNextGrant} day(s).`,
                    `हर 7 दिन में 1 निःशुल्क स्ट्रीक फ़्रीज़ मिलता है। गलती से 1 दिन छूटने पर यह आपकी स्ट्रीक स्वतः बचा लेता है। अगला फ़्री शील्ड ${freezeInfo.daysUntilNextGrant} दिन में।`,
                  )
            }
          </div>
        </div>
        <div class="settings-card" style="margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:12.4px;font-weight:800;margin-bottom:6px;">
            <span>🎯 ${ui('Daily Target Progress', 'दैनिक लक्ष्य प्रगति')}</span>
            <span style="color:var(--brand);font-variant-numeric:tabular-nums;">${solvedToday} / ${dailyGoal} (${pctGoal}%)</span>
          </div>
          <div class="bar-track" style="margin:0 0 8px;"><div class="bar-fill ${pctGoal >= 100 ? 'high' : 'mid'}" style="width:${pctGoal}%;"></div></div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;text-align:center;font-size:11.2px;">
            <div style="padding:7px 4px;border-radius:8px;background:var(--bg);border:1px solid var(--border);">
              <div style="font-weight:900;font-size:15px;color:var(--brand);font-variant-numeric:tabular-nums;">${dp.chaptersDone.length}</div>
              <div style="color:var(--muted);">${ui('Chapters', 'अध्याय')}</div>
            </div>
            <div style="padding:7px 4px;border-radius:8px;background:var(--bg);border:1px solid var(--border);">
              <div style="font-weight:900;font-size:15px;color:var(--ok);font-variant-numeric:tabular-nums;">${dp.cardsReviewed}</div>
              <div style="color:var(--muted);">${ui('Flashcards', 'फ्लैशकार्ड')}</div>
            </div>
            <div style="padding:7px 4px;border-radius:8px;background:var(--bg);border:1px solid var(--border);">
              <div style="font-weight:900;font-size:15px;color:var(--warn);font-variant-numeric:tabular-nums;">${dp.testsDone}</div>
              <div style="color:var(--muted);">${ui('Tests', 'टेस्ट')}</div>
            </div>
          </div>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px;">
          <button type="button" class="btn btn-primary btn-sm" id="btnStreakJumpTarget">🚀 ${ui('Practice Daily Target', 'दैनिक लक्ष्य अभ्यास करें')}</button>
        </div>
      </div>
    </div>
  `;
}

export function renderXpBreakdownModalHtml(deps: CommunityModalsDeps): string {
  const { computeWebStudyXp, state, ui } = deps;
  if (!state.xpBreakdownModalOpen) return '';
  const xp = computeWebStudyXp();
  const hist = state.analytics.history || [];
  const quickRevQs = Object.values(state.quickRev.topicStats || {}).reduce((acc, t) => acc + (t.total || 0), 0);
  const testQs = hist.reduce((acc, h) => acc + (h.questionsAttempted || 0), 0);
  const cardsCount = Object.keys(state.quickRev.cardMastery || {}).length;
  const avgScorePct = hist.length
    ? Math.round(hist.reduce((acc, h) => acc + Number(h.accuracyPct ?? h.percentage ?? 0), 0) / hist.length)
    : 0;
  const pctTotal = Math.min(100, Math.round((xp.totalXp / Math.max(1, xp.maxXp)) * 100));

  const rows = [
    {
      ico: '📝',
      title: ui('Mock & Board Tests', 'मॉक व बोर्ड टेस्ट'),
      sub: `${hist.length} ${ui('Tests', 'टेस्ट')} · ${avgScorePct}% ${ui('Avg Accuracy', 'औसत सटीकता')}`,
      formula: ui('35 XP/test + 1.5×accuracy', '35 XP/टेस्ट + 1.5×सटीकता'),
      earned: xp.testsXp,
      cap: 450,
    },
    {
      ico: '⚡',
      title: ui('Practice Qs & Flashcards', 'अभ्यास प्रश्न व फ़्लैशकार्ड'),
      sub: `${quickRevQs} ${ui('QuickRev', 'क्विक-रिवीज़न')} · ${testQs} ${ui('Test Qs', 'टेस्ट प्रश्न')} · ${cardsCount} ${ui('Cards', 'कार्ड')}`,
      formula: ui('3 XP per solved item', 'प्रति प्रश्न/कार्ड 3 XP'),
      earned: xp.practiceXp,
      cap: 350,
    },
    {
      ico: '⏱',
      title: ui('Reading & Focus Timer', 'अध्ययन व फ़ोकस समय'),
      sub: `${xp.focusMinutes} ${ui('min focused study logged', 'मिनट फ़ोकस अध्ययन')}`,
      formula: ui('1.5 XP per minute', '1.5 XP प्रति मिनट'),
      earned: xp.focusXp,
      cap: 250,
    },
    {
      ico: '📖',
      title: ui('Completed Chapters', 'पूर्ण किए गए अध्याय'),
      sub: `${xp.completedChapters} ${ui('chapters marked complete', 'अध्याय पूर्ण चिह्नित')}`,
      formula: ui('12 XP per chapter', '12 XP प्रति अध्याय'),
      earned: xp.chaptersXp,
      cap: 200,
    },
    {
      ico: '🔥',
      title: ui('Daily Study Streak', 'लगातार अध्ययन स्ट्रीक'),
      sub: `${xp.streakDays} ${ui('day continuous streak', 'दिन की सक्रिय स्ट्रीक')}`,
      formula: ui('10 XP per streak day', '10 XP प्रति दिन'),
      earned: xp.streakXp,
      cap: 150,
    },
  ];

  return `
    <div class="modal-backdrop open no-print" id="xpModalBackdrop">
      <div class="settings-modal settings-compact" role="dialog" aria-modal="true" aria-label="${ui('Study XP Points Breakdown', 'स्टडी XP पॉइंट्स विवरण')}">
        <div class="modal-head" style="margin-bottom:10px;">
          <div class="modal-title">⭐ ${ui('Study XP Breakdown', 'स्टडी XP पॉइंट्स विवरण')}</div>
          <button type="button" class="modal-close" id="btnCloseXpModal">✕</button>
        </div>

        <div class="xp-total-summary-card">
          <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:6px;">
            <span style="font-size:12px;font-weight:800;color:var(--muted);">${ui('TOTAL STUDY XP EARNED', 'कुल अर्जित स्टडी XP')}</span>
            <span style="font-size:20px;font-weight:900;color:var(--brand);font-variant-numeric:tabular-nums;">⭐ ${xp.totalXp} <span style="font-size:12px;color:var(--muted);font-weight:700;">/ ${xp.maxXp} XP</span></span>
          </div>
          <div class="bar-track" style="margin:0;"><div class="bar-fill ${pctTotal >= 70 ? 'high' : 'mid'}" style="width:${pctTotal}%;"></div></div>
        </div>

        <div class="xp-source-list">
          ${rows
            .map((r) => {
              const rPct = Math.min(100, Math.round((r.earned / Math.max(1, r.cap)) * 100));
              return `
                <div class="xp-source-row">
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                    <div style="min-width:0;flex:1;">
                      <div style="font-size:12.8px;font-weight:900;color:var(--ink);">${r.ico} ${esc(r.title)}</div>
                      <div style="font-size:11px;color:var(--muted);margin-top:1px;">${esc(r.sub)}</div>
                      <div style="font-size:10.4px;color:var(--brand);font-weight:700;margin-top:2px;">${esc(r.formula)}</div>
                    </div>
                    <div style="text-align:right;flex-shrink:0;">
                      <span class="xp-source-val">+${r.earned} XP</span>
                      <div style="font-size:10.4px;color:var(--muted);font-variant-numeric:tabular-nums;">/ ${r.cap}</div>
                    </div>
                  </div>
                  <div class="bar-track" style="margin:6px 0 0;height:5px;"><div class="bar-fill ${rPct >= 70 ? 'high' : 'mid'}" style="width:${rPct}%;"></div></div>
                </div>
              `;
            })
            .join('')}
        </div>

        <div style="display:flex;justify-content:space-between;gap:8px;margin-top:12px;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm" id="btnXpSyncNow">🔄 ${ui('Sync XP', 'XP सिंक करें')}</button>
          <button type="button" class="btn btn-primary btn-sm" id="btnXpOpenLeaderboard">🏆 ${ui('View Leaderboard', 'लीडरबोर्ड देखें')}</button>
        </div>
      </div>
    </div>
  `;
}

export function renderTargetSetupModalHtml(deps: CommunityModalsDeps): string {
  const { buildDueTodayQueue, formatSubjectDisplayName, getAutoShuffledTargetSubject, getTargetLayerLabel, getTodayTargetStatus, getVisibleSubjects, isChapterCompleted, state, ui, useEnglishFor } = deps;
  if (!state.targetModalOpen) return '';
  const subs = getVisibleSubjects();
  const status = getTodayTargetStatus();
  const plan = status.plan;
  const targetSubObj = getAutoShuffledTargetSubject(subs) || subs[0];
  const nextUnreadCh =
    targetSubObj?.chapterSummaries.find((c) => !isChapterCompleted(targetSubObj.id, c.id)) ||
    targetSubObj?.chapterSummaries[0];
  const dueTodayCnt = buildDueTodayQueue().length;
  const step1Pct = Math.min(100, Math.round((status.chaptersDone / plan.chaptersGoal) * 100));
  const step2Pct = Math.min(100, Math.round((status.cardsReviewed / plan.cardsGoal) * 100));
  const step3Pct = status.step3Done ? 100 : 0;

  return `
    <div class="modal-backdrop open" id="targetModalBackdrop">
      <div class="settings-modal settings-compact" role="dialog" aria-modal="true" aria-label="${ui("Today's 3-Step Target", 'आज का 3-चरणीय लक्ष्य')}" style="max-width:500px;">
        <div class="modal-head" style="margin-bottom:10px;">
          <div class="modal-title">🎯 ${ui("Today's 3-Step Target", 'आज का 3-चरणीय लक्ष्य')} (${status.stepsDoneCount}/3)</div>
          <button type="button" class="modal-close" id="btnCloseTargetModal">✕</button>
        </div>
        <div style="font-size:11.4px;color:var(--muted);margin-bottom:10px;">
          🔀 ${ui('Auto-Shuffle Focus:', 'ऑटो-शफ़ल विषय:')} <strong style="color:var(--brand);">${esc(targetSubObj ? formatSubjectDisplayName(targetSubObj) : 'Biology')}</strong>
        </div>
        <div class="target-steps-timeline" style="margin-bottom:12px;">
          <div class="target-step-card ${status.step1Done ? 'done' : ''}">
            <span class="target-step-badge">${status.step1Done ? '✓' : '1'}</span>
            <div class="target-step-body">
              <div class="target-step-title">
                <span>${ui(`Read ${plan.chaptersGoal} Unread Chapter${plan.chaptersGoal > 1 ? 's' : ''}`, `${plan.chaptersGoal} अपठित अध्याय पढ़ें`)}</span>
                <span style="font-size:11px;color:var(--brand);font-variant-numeric:tabular-nums;">${status.chaptersDone}/${plan.chaptersGoal}</span>
              </div>
              <div class="target-step-sub">${esc(nextUnreadCh ? `${targetSubObj ? formatSubjectDisplayName(targetSubObj) : ''} · Ch ${nextUnreadCh.id}: ${useEnglishFor(targetSubObj?.id || 'biology') ? nextUnreadCh.titleEnglish : nextUnreadCh.titleHindi}` : ui('All chapters completed!', 'सभी अध्याय पूर्ण!'))}</div>
              <div class="target-step-mini-bar"><div class="target-step-mini-fill" style="width:${step1Pct}%;"></div></div>
            </div>
            <button type="button" class="btn btn-sm" id="btnDailyStep1" data-dt-sub="${esc(targetSubObj?.id || 'biology')}" data-dt-ch="${nextUnreadCh?.id || 1}">📖 ${status.step1Done ? ui('Review', 'देखें') : ui('Open', 'खोलें')}</button>
          </div>

          <div class="target-step-card ${status.step2Done ? 'done' : ''}">
            <span class="target-step-badge">${status.step2Done ? '✓' : '2'}</span>
            <div class="target-step-body">
              <div class="target-step-title">
                <span>${ui(`Revise ${plan.cardsGoal} Weak / Due Cards`, `${plan.cardsGoal} कमजोर / देय कार्ड दोहराएँ`)}</span>
                <span style="font-size:11px;color:var(--brand);font-variant-numeric:tabular-nums;">${status.cardsReviewed}/${plan.cardsGoal}</span>
              </div>
              <div class="target-step-sub">${dueTodayCnt > 0 ? `⏰ ${dueTodayCnt} ${ui('cards due today', 'कार्ड आज देय')}` : ui('Active recall flashcards & NCERT definitions', 'एक्टिव रिकॉल फ्लैशकार्ड व NCERT परिभाषाएँ')}</div>
              <div class="target-step-mini-bar"><div class="target-step-mini-fill" style="width:${step2Pct}%;"></div></div>
            </div>
            <button type="button" class="btn btn-sm ${dueTodayCnt > 0 && !status.step2Done ? 'btn-primary' : ''}" id="btnDailyStep2" data-dt-sub="${esc(targetSubObj?.id || 'biology')}" data-dt-due="${dueTodayCnt}">⚡ ${dueTodayCnt > 0 ? ui('Due', 'देय') : ui('Start', 'शुरू')}</button>
          </div>

          <div class="target-step-card ${status.step3Done ? 'done' : ''}">
            <span class="target-step-badge">${status.step3Done ? '✓' : '3'}</span>
            <div class="target-step-body">
              <div class="target-step-title">
                <span>${ui(`${plan.questionsGoal}-Q Target Practice`, `${plan.questionsGoal}-प्रश्न टारगेट अभ्यास`)}</span>
                <span style="font-size:11px;color:var(--brand);font-variant-numeric:tabular-nums;">${status.step3Done ? ui('Done', 'पूर्ण') : esc(getTargetLayerLabel(plan.practiceLayer))}</span>
              </div>
              <div class="target-step-sub">${status.step3Done ? ui(`${status.testsDone} test completed today · launch another anytime`, `आज ${status.testsDone} टेस्ट पूर्ण · एक और शुरू करें`) : ui('Anti-repetition NCERT & PYQ drill tuned to your layer', 'आपके स्तर के अनुसार बिना दोहराव NCERT व PYQ अभ्यास')}</div>
              <div class="target-step-mini-bar"><div class="target-step-mini-fill" style="width:${step3Pct}%;"></div></div>
            </div>
            <button type="button" class="btn btn-sm btn-primary" id="btnDailyStep3" data-dt-sub="${esc(targetSubObj?.id || 'biology')}">🎯 ${status.step3Done ? ui('More', 'और दें') : ui('Launch', 'शुरू करें')}</button>
          </div>
        </div>
      </div>
    </div>
  `;
}
