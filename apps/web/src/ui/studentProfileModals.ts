// Student profile modal and saved-bookmarks drawer extracted from
// src/main.ts (bundle split Part 2, docs/BUNDLE-SPLIT-PLAN.md). Function
// bodies are moved verbatim; every shell dependency arrives through
// StudentProfileModalsDeps, and the chunk loads on demand via
// getStudentProfileModalsModule() in main.ts. The wrappers only trigger the
// import while the matching modal/drawer is open, so the default dashboard
// first paint never pays for it.
import { resolveActiveExamYear } from '@shared/data/examCalendarData';
import { BIHAR_DISTRICTS, getStudentIdentity } from '@shared/data/communitySync';
import { baseSubjectIdOf } from '@shared/utils/bsebBlueprint';
import { renderCourseProfileChangerHtml } from '@shared/utils/courseAndInfoShared';
import { esc } from '@shared/utils/mathSanitizer';
import {
  PROFILE_BOARDS,
  PROFILE_CLASSES,
  getTracksForProfile,
  isOfficialNoticeAutofetchEligible,
  normalizeProfileBoard,
  normalizeProfileClassLevel,
  normalizeProfileGoalCategory,
  normalizeProfileStream,
} from '@shared/utils/profileBuilderShared';
import {
  CLASS12_CBSE_IDS,
  HUMANITIES12_IDS,
  normalizeClassLevel,
  subjectBoardOf11,
  subjectClassLevelOf,
} from '@shared/utils/subjectScopeShared';
import { getTrackMetaById } from './abhyasBrand';
import { computeDashboardStats } from './dashboardPage';
import { STUDENT_AVATARS, renderStudentAvatarSvg } from './studentAvatars';
import type { AppState, StudentProfileModalsShellFns } from '../main';

export type StudentProfileModalsState = Pick<
  AppState,
  | 'activeTrackId'
  | 'analytics'
  | 'bookmarks'
  | 'bookmarksDrawerOpen'
  | 'courseChangerShowAll'
  | 'fb'
  | 'focusStore'
  | 'forceStudentProfileView'
  | 'pinnedTopics'
  | 'profileDraft'
  | 'profileModalOpen'
  | 'profileToastText'
  | 'settings'
  | 'streakFreezeInfo'
  | 'subjectsIndex'
  | 'uninstallProtectionActive'
>;

export interface StudentProfileModalsDeps extends StudentProfileModalsShellFns {
  state: StudentProfileModalsState;
}

export function renderStudentProfileModalHtml(deps: StudentProfileModalsDeps): string {
  const { formatSubjectDisplayName, getOverallChapterCompletionProgress, state, ui } = deps;
  if (!state.profileModalOpen) return '';
  const fbProfile = state.fb.profile;
  if (fbProfile && fbProfile.role === 'admin' && !state.forceStudentProfileView) {
    const trackNames = state.subjectsIndex
      .filter((sub) => state.settings.enabledSubjects.includes(sub.id))
      .map((sub) => formatSubjectDisplayName(sub));
    return `
    <div class="modal-backdrop open no-print" id="studentProfileBackdrop">
      <div class="settings-modal profile-modal" role="dialog" aria-modal="true" aria-label="${ui('Admin Command Profile', 'एडमिन कमांड प्रोफ़ाइल')}">
        <div class="modal-head" style="margin-bottom:8px;">
          <div class="modal-title">👑 ${ui('Admin / Owner Command Profile', 'एडमिन / ओनर कमांड प्रोफ़ाइल')}</div>
          <button type="button" class="modal-close" id="btnCloseStudentProfile" aria-label="${ui('Close', 'बंद करें')}">✕</button>
        </div>
        <div class="settings-card">
          <div style="font-weight:800;">${esc(fbProfile.name)} <span class="fb-role-pill role-admin">👑 ADMIN / OWNER</span></div>
          <div style="font-size:11.5px;color:var(--muted);margin-top:4px;">${esc(fbProfile.email)} · 📍 ${esc(fbProfile.district)}, ${esc(fbProfile.state)}</div>
          <div style="font-size:12px;margin-top:8px;">🎯 ${ui('Creator avg score', 'क्रिएटर औसत स्कोर')}: <strong>${fbProfile.topperStats.avgScore}%</strong> · 🔥 ${fbProfile.topperStats.streakDays}d · ${fbProfile.storageMode === 'personal_firebase' ? '☁️ Cloud vault' : '🔒 Local vault'}</div>
          <div style="font-size:12px;margin-top:6px;">${ui('Managed tracks', 'प्रबंधित ट्रैक')}: <strong>${trackNames.length ? esc(trackNames.join(', ')) : '—'}</strong></div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
          <button type="button" class="btn btn-primary btn-sm" id="btnProfileOpenAdminWorkspace">🛡️ ${ui('Open Admin Workspace', 'एडमिन वर्कस्पेस खोलें')}</button>
          <button type="button" class="btn btn-sm" id="btnProfileSwitchStudentView">👁️ ${ui('Switch to Student View', 'स्टूडेंट व्यू देखें')}</button>
        </div>
      </div>
    </div>
    `;
  }
  const d = state.profileDraft;
  const isEn = state.settings.studyMedium === 'en';
  const kpi = computeDashboardStats({
    history: state.analytics.history || [],
    chapterStats: state.analytics.chapterStats || {},
    streakDays: state.analytics.streakDays || 1,
    effectiveStreakDays: state.streakFreezeInfo?.effectiveStreakDays || 1,
  });
  const chProg = getOverallChapterCompletionProgress(d.enabledSubjects);
  const streak = Math.max(1, kpi.streak || 1);
  const testsTaken = (state.analytics.history || []).length;
  const savedEmailVerifiedFlag = (() => {
    try {
      return localStorage.getItem('abhyasos.emailVerified.v1') === '1';
    } catch {
      return false;
    }
  })();
  const pendingSetupItems = [
    {
      icon: '📍',
      label: ui('Add District for Rank List', 'रैंक सूची के लिए ज़िला जोड़ें'),
      done: Boolean(getStudentIdentity(state.settings.studentName || 'Student').district?.trim()),
      actionId: 'pendingGoSettings',
      actionLabel: ui('Add in Settings', 'सेटिंग्स में जोड़ें'),
    },
    {
      icon: '✉️',
      label: ui('Verify Email / WhatsApp', 'Email / WhatsApp सत्यापित करें'),
      done: savedEmailVerifiedFlag,
      actionId: 'pendingGoVerify',
      actionLabel: ui('Verify Now', 'अभी सत्यापित करें'),
    },
    {
      icon: '🔒',
      label: ui('Enable Uninstall Guard', 'Uninstall Guard चालू करें'),
      done: Boolean(state.uninstallProtectionActive),
      actionId: 'pendingGoGuard',
      actionLabel: ui('Set Up Guard', 'Guard सेट करें'),
    },
  ];
  const avgAccuracy = Math.round(kpi.avgAccuracy || 0);
  const totalFocusMins = Object.values(state.focusStore.byChapter || {}).reduce((acc, v) => acc + (v.totalMinutes || 0), 0);

  const badges: Array<{ icon: string; title: string; sub: string; unlocked: boolean }> = [
    {
      icon: '🔥',
      title: ui(`${streak}-Day Streak`, `${streak}-दिन स्ट्रीक`),
      sub: streak >= 7 ? ui('Consistency Star', 'निरंतरता सितारा') : ui('Keep studying daily', 'रोज़ अभ्यास जारी रखें'),
      unlocked: streak >= 1,
    },
    {
      icon: '📖',
      title: ui(`${chProg.completed} Chapters`, `${chProg.completed} अध्याय पूर्ण`),
      sub: `${chProg.pct}% ${ui('Syllabus', 'पाठ्यक्रम')}`,
      unlocked: chProg.completed >= 1,
    },
    {
      icon: '📝',
      title: ui(`${testsTaken} Tests`, `${testsTaken} टेस्ट दिए`),
      sub: avgAccuracy > 0 ? `${avgAccuracy}% ${ui('Avg', 'औसत')}` : ui('Start 1st mock', 'पहला मॉक दें'),
      unlocked: testsTaken >= 1,
    },
    {
      icon: '🎯',
      title: ui(`${d.targetBoardScore}%+ Goal`, `${d.targetBoardScore}%+ लक्ष्य`),
      sub: totalFocusMins > 0 ? `${totalFocusMins}m ${ui('focused', 'फ़ोकस')}` : ui(`AbhyasOS ${resolveActiveExamYear()} Topper`, `AbhyasOS ${resolveActiveExamYear()} टॉपर`),
      unlocked: true,
    },
  ];

  const scoreChoices = [
    { val: 75, label: '75%+', tag: ui('First Div.', 'प्रथम श्रेणी') },
    { val: 85, label: '85%+', tag: ui('Distinction', 'डिस्टिंक्शन') },
    { val: 90, label: '90%+', tag: ui('State Topper', 'स्टेट टॉपर') },
    { val: 95, label: '95%+', tag: ui('Rank 1 Aim', 'रैंक 1 लक्ष्य') },
  ];
  const goalChoices = [15, 25, 40, 60];

  // Class-driven subject chips: EVERY subject that exists for the selected
  // class (incl. Social Science/Sanskrit 6-10, Humanities 11-12 and the
  // Class 12 CBSE set) instead of a fixed 7-subject list.
  const draftBoard11 = d.board === 'BSEB' ? 'BSEB' : 'CBSE';
  const draftBoard12 = d.board === 'CBSE' ? 'CBSE' : 'BSEB';
  const subjectIconOf = (id: string): string => {
    const base = baseSubjectIdOf(id);
    const icons: Record<string, string> = {
      physics: '⚡', chemistry: '🧪', mathematics: '📐', biology: '🧬', english: '📘',
      hindi: '📙', urdu: '📗', socialscience: '🏛️', sanskrit: '🕉️', history: '🏺',
      politicalscience: '⚖️', economics: '📈',
    };
    return icons[base] || '📚';
  };
  const subjectChoices = state.subjectsIndex
    .filter((s) => subjectClassLevelOf(s.id) === normalizeClassLevel(d.classLevel))
    .filter((s) => {
      const lvl = subjectClassLevelOf(s.id);
      if (lvl === '11') return subjectBoardOf11(s.id) === draftBoard11;
      if (lvl === '12') {
        if ((HUMANITIES12_IDS as readonly string[]).includes(s.id)) return true;
        const isCb = (CLASS12_CBSE_IDS as readonly string[]).includes(s.id);
        return draftBoard12 === 'CBSE' ? isCb : !isCb;
      }
      return true;
    })
    .map((s) => ({ id: s.id, label: `${subjectIconOf(s.id)} ${formatSubjectDisplayName(s)}` }));
  const filteredTracks = getTracksForProfile(
    normalizeProfileGoalCategory(d.goalCategory),
    normalizeProfileClassLevel(d.classLevel),
    normalizeProfileBoard(d.board),
  );
  const activeTrackMeta = getTrackMetaById(d.targetTrackId || state.activeTrackId);
  const noticeAutofetchOn = isOfficialNoticeAutofetchEligible({
    classLevel: d.classLevel,
    board: d.board,
    goalCategory: d.goalCategory,
    targetTrackId: d.targetTrackId,
  });

  return `
    <div class="modal-backdrop open no-print" id="studentProfileBackdrop">
      <div class="settings-modal profile-modal" role="dialog" aria-modal="true" aria-label="${ui('Student Profile Builder', 'विद्यार्थी प्रोफ़ाइल बिल्डर')}">
        <div class="modal-head" style="margin-bottom:8px;">
          <div class="modal-title">👤 ${ui('Student Profile Builder', 'विद्यार्थी प्रोफ़ाइल बिल्डर')}</div>
          <button type="button" class="modal-close" id="btnCloseStudentProfile" aria-label="${ui('Close', 'बंद करें')}">✕</button>
        </div>
        ${state.fb.profile?.role === 'admin' ? `<div class="settings-card" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;"><span>👁️ ${ui('You are previewing the Student View as Admin/Owner.', 'आप एडमिन/ओनर के रूप में स्टूडेंट व्यू देख रहे हैं।')}</span><button type="button" class="btn btn-sm" id="btnProfileSwitchAdminView">👑 ${ui('Switch to Admin View', 'एडमिन व्यू देखें')}</button></div>` : ''}

        ${state.profileToastText ? `<div class="settings-toast">${esc(state.profileToastText)}</div>` : ''}

        <!-- Profile Hero + Lifetime Streak Summary -->
        <div class="profile-hero-card">
          <div class="profile-hero-top">
            ${renderStudentAvatarSvg(d.studentAvatar || 'scholar')}
            <div style="min-width:0;flex:1;">
              <div class="profile-hero-name">${esc(d.studentName.trim() || 'Student')}</div>
              <div class="profile-hero-meta">
                AbhyasOS · Class ${esc(d.classLevel)} · ${esc(d.board)} · ${esc(activeTrackMeta.shortName)} (${resolveActiveExamYear()}) · ${d.studyMedium === 'en' ? 'English' : 'हिंदी'} · 🎯 ${d.targetBoardScore}%+
              </div>
              <div class="profile-hero-stats tabular-nums">
                <span>🔥 ${streak}d ${ui('Streak', 'स्ट्रीक')}</span>
                <span>·</span>
                <span>📖 ${chProg.completed}/${chProg.total} Ch</span>
                <span>·</span>
                <span>📝 ${testsTaken} ${ui('Tests', 'टेस्ट')}</span>
              </div>
            </div>
          </div>

          <div class="profile-badges-grid">
            ${badges
              .map(
                (b) => `
                  <div class="profile-badge-tile ${b.unlocked ? 'unlocked' : 'locked'}">
                    <span class="profile-badge-ico">${b.icon}</span>
                    <div class="profile-badge-title">${esc(b.title)}</div>
                    <div class="profile-badge-sub">${esc(b.sub)}</div>
                  </div>
                `,
              )
              .join('')}
          </div>
        </div>

        <!-- PW-Style Course & Class Profile Changer -->
        <div class="settings-card">
          ${renderCourseProfileChangerHtml({
            isEn: state.settings.studyMedium === 'en',
            activeClassLevel: d.classLevel,
            activeBoard: d.board,
            activeTrackId: d.targetTrackId || state.activeTrackId,
            activeStream: normalizeProfileStream(d.stream),
            showAllCourses: state.courseChangerShowAll,
          })}
        </div>

        <!-- Edit Name, District & Study Avatar -->
        <div class="settings-card">
          <div class="settings-card-head">
            <h3>✏️ ${ui('Identity, District & Study Avatar', 'नाम, ज़िला व स्टडी अवतार')}</h3>
          </div>
          <div class="settings-grid-2" style="margin-bottom:10px;">
            <input
              type="text"
              id="inputProfileStudentName"
              maxlength="48"
              value="${esc(d.studentName)}"
              placeholder="${ui('Enter your full name', 'अपना पूरा नाम लिखें')}"
              style="width:100%;min-height:42px;padding:8px 12px;border-radius:10px;border:1.5px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:14px;font-weight:700;"
            />
            <select id="selectProfileDistrict" style="width:100%;min-height:42px;padding:8px 10px;border-radius:10px;border:1.5px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:13.5px;font-weight:700;">
              ${BIHAR_DISTRICTS.map((dist) => `<option value="${esc(dist)}" ${(d.studentDistrict || 'Patna') === dist ? 'selected' : ''}>📍 ${esc(dist)}</option>`).join('')}
            </select>
          </div>
          <div class="avatar-picker-grid" role="radiogroup" aria-label="${ui('Choose Avatar', 'अवतार चुनें')}">
            ${STUDENT_AVATARS.map((av) => {
              const on = (d.studentAvatar || 'scholar') === av.id;
              return `
                <button type="button" class="avatar-picker-btn ${on ? 'active' : ''}" data-profile-avatar="${av.id}" aria-pressed="${on ? 'true' : 'false'}">
                  ${renderStudentAvatarSvg(av.id, 'sm')}
                  <span class="avatar-picker-label">${esc(isEn ? av.labelEn : av.labelHi)}</span>
                </button>
              `;
            }).join('')}
          </div>
        </div>

        <!-- Academic Goal, Board, Class, Stream & Competition Track -->
        <div class="settings-card">
          <div class="settings-card-head">
            <h3>🎯 ${ui('Goal, Class, Board & Competition Track', 'लक्ष्य, कक्षा, बोर्ड व प्रतियोगी ट्रैक')}</h3>
          </div>
          <div class="settings-grid-2" style="grid-template-columns:repeat(3,1fr);margin-bottom:10px;">
            <button type="button" class="profile-choice-btn ${d.goalCategory === 'board' ? 'active' : ''}" data-profile-goalcat="board">
              <span class="profile-choice-main">🏫 ${ui('School Board', 'स्कूल बोर्ड')}</span>
              <span class="profile-choice-sub">Class 6–12</span>
            </button>
            <button type="button" class="profile-choice-btn ${d.goalCategory === 'entrance' ? 'active' : ''}" data-profile-goalcat="entrance">
              <span class="profile-choice-main">🏛️ ${ui('Under-10 Exam', 'अंडर-10 परीक्षा')}</span>
              <span class="profile-choice-sub">JNVST · Sainik · Olympiad</span>
            </button>
            <button type="button" class="profile-choice-btn ${d.goalCategory === 'competitive' ? 'active' : ''}" data-profile-goalcat="competitive">
              <span class="profile-choice-main">🔬 ${ui('NEET / JEE', 'NEET / JEE')}</span>
              <span class="profile-choice-sub">NTA · IAT · Olympiad</span>
            </button>
          </div>

          <div class="settings-grid-2" style="grid-template-columns:repeat(4,1fr);margin-bottom:10px;">
            ${PROFILE_BOARDS.map((b) => `<button type="button" class="profile-choice-btn ${d.board === b ? 'active' : ''}" data-profile-board="${esc(b)}"><span class="profile-choice-main">${esc(b === 'State Board' ? 'State' : b)}</span></button>`).join('')}
          </div>

          <div class="settings-grid-2" style="grid-template-columns:repeat(4,1fr);margin-bottom:10px;">
            ${PROFILE_CLASSES.map((c) => `<button type="button" class="profile-choice-btn ${d.classLevel === c ? 'active' : ''}" data-profile-class="${c}"><span class="profile-choice-main">${ui(`Class ${c}`, `कक्षा ${c}`)}</span></button>`).join('')}
          </div>

          <div class="settings-card-head" style="margin-top:4px;">
            <h3>⚡ ${ui('Target Exam / Board Track', 'लक्ष्य परीक्षा / बोर्ड ट्रैक')}</h3>
          </div>
          <select id="selectProfileTrack" style="width:100%;min-height:42px;padding:8px 10px;border-radius:10px;border:1.5px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:13.5px;font-weight:700;margin-bottom:8px;">
            ${filteredTracks.map((tr) => `<option value="${esc(tr.id)}" ${d.targetTrackId === tr.id ? 'selected' : ''}>${esc(tr.badge)} ${esc(tr.name)} — ${esc(isEn ? tr.focusEn : tr.focusHi)}</option>`).join('')}
          </select>

          <div class="fb-inline-ok" style="margin-bottom:8px;font-size:11.8px;">
            ${noticeAutofetchOn
              ? `🔔 ${ui('Official Notices Auto-Fetch: ON (Active for Class 9–12, CBSE, BSEB & Competition Exams)', 'आधिकारिक सूचना ऑटो-फ़ेच: चालू (कक्षा 9–12, CBSE, BSEB व प्रतियोगी परीक्षाओं के लिए)')}`
              : `🔕 ${ui('Official Notices Auto-Fetch: OFF for regular Class 6–8 (Select Class 9–12 or any Competition Track to enable)', 'नियमित कक्षा 6–8 के लिए आधिकारिक सूचना ऑटो-फ़ेच बंद है (चालू करने के लिए कक्षा 9–12 या प्रतियोगी ट्रैक चुनें)')}`}
          </div>
        </div>

        <!-- Target Score, Medium & Language -->
        <div class="settings-card">
          <div class="settings-card-head">
            <h3>🏆 ${ui(`Target Score (${resolveActiveExamYear()})`, `परीक्षा लक्ष्य (${resolveActiveExamYear()})`)}</h3>
          </div>
          <div class="profile-score-grid">
            ${scoreChoices
              .map(
                (sc) => `
                  <button type="button" class="profile-choice-btn ${d.targetBoardScore === sc.val ? 'active' : ''}" data-profile-score="${sc.val}">
                    <span class="profile-choice-main tabular-nums">${sc.label}</span>
                    <span class="profile-choice-sub">${esc(sc.tag)}</span>
                  </button>
                `,
              )
              .join('')}
          </div>

          <div class="settings-card-head" style="margin-top:12px;">
            <h3>🌐 ${ui('Study Medium & Regional Language', 'अध्ययन माध्यम व भाषा')}</h3>
          </div>
          <div class="settings-grid-2">
            <button type="button" class="profile-choice-btn ${d.studyMedium === 'hi' ? 'active' : ''}" data-profile-medium="hi">
              <span class="profile-choice-main">हिंदी माध्यम</span>
              <span class="profile-choice-sub">BSEB / NCERT Hindi</span>
            </button>
            <button type="button" class="profile-choice-btn ${d.studyMedium === 'en' ? 'active' : ''}" data-profile-medium="en">
              <span class="profile-choice-main">English Medium</span>
              <span class="profile-choice-sub">NCERT English</span>
            </button>
            <button type="button" class="profile-choice-btn ${d.activeLanguageSubject !== 'urdu' ? 'active' : ''}" data-profile-lang="hindi">
              <span class="profile-choice-main">📙 Hindi (हिंदी)</span>
              <span class="profile-choice-sub">${ui('Compulsory Language', 'मुख्य भाषा')}</span>
            </button>
            <button type="button" class="profile-choice-btn ${d.activeLanguageSubject === 'urdu' ? 'active' : ''}" data-profile-lang="urdu">
              <span class="profile-choice-main">📗 Urdu (اردو)</span>
              <span class="profile-choice-sub">${ui('Compulsory Language', 'मुख्य भाषा')}</span>
            </button>
          </div>
        </div>

        <!-- Stream & Active Subjects & Daily Goal -->
        <div class="settings-card">
          <div class="settings-card-head">
            <h3>📚 ${ui(`Stream & Class ${d.classLevel} (${d.board}) Subjects`, `स्ट्रीम व कक्षा ${d.classLevel} (${d.board}) विषय`)}</h3>
            <span class="settings-inline-status">${d.enabledSubjects.length} ${ui('selected', 'चयनित')}</span>
          </div>
          <div class="scale-seg-4" style="margin-bottom:10px;">
            ${(['pcmb', 'pcm', 'pcb', 'custom'] as const)
              .map(
                (st) => `<button type="button" class="scale-seg-btn ${d.stream === st ? 'active' : ''}" data-profile-stream="${st}">${st.toUpperCase()}</button>`,
              )
              .join('')}
          </div>
          <div class="profile-subject-grid">
            ${subjectChoices
              .map((sc) => {
                const active = d.enabledSubjects.includes(sc.id);
                return `<button type="button" class="profile-sub-chip ${active ? 'active' : ''}" data-profile-sub="${sc.id}">${active ? '✓ ' : ''}${esc(sc.label)}</button>`;
              })
              .join('')}
          </div>

          <div class="settings-card-head" style="margin-top:12px;">
            <h3>🎯 ${ui('Daily Study Goal', 'दैनिक अभ्यास लक्ष्य')}</h3>
          </div>
          <div class="scale-seg-4" role="radiogroup" aria-label="${ui('Daily Questions Goal', 'दैनिक प्रश्न लक्ष्य')}">
            ${goalChoices
              .map(
                (g) =>
                  `<button type="button" class="scale-seg-btn ${d.dailyTargetGoal === g ? 'active' : ''}" data-profile-goal="${g}">${g} Qs</button>`,
              )
              .join('')}
          </div>
        </div>

        <!-- Home Screen Countdown Widget & Save Actions -->
        <div class="settings-card">
          <details style="margin-bottom:8px;">
            <summary style="cursor:pointer;font-weight:800;font-size:12.5px;">⏳ ${ui('Account & Focus Setup Status', 'खाता व फ़ोकस सेटअप स्थिति')} (${pendingSetupItems.filter((i) => !i.done).length} ${ui('pending', 'बाकी')})</summary>
            <div style="margin-top:6px;">
              ${pendingSetupItems.map((item) => `
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 0;border-top:1px solid var(--border-subtle,var(--border));">
                <span style="font-size:12.5px;">${item.done ? '✅' : item.icon} ${esc(item.label)}</span>
                ${item.done ? `<span class="focus-shield-pill is-ok">${ui('Done', 'हो गया')}</span>` : `<button type="button" class="btn btn-sm" data-pending-action="${esc(item.actionId)}">${esc(item.actionLabel)}</button>`}
              </div>`).join('')}
            </div>
          </details>
          <div class="settings-grid-2">
            <button type="button" class="btn btn-sm" id="btnProfilePinWidget">📌 ${ui('Add Countdown Widget', 'काउंटडाउन विजेट जोड़ें')}</button>
            <button type="button" class="btn btn-sm" id="btnProfileOpenSettings">⚙ ${ui('App Settings', 'ऐप सेटिंग्स')}</button>
          </div>
          <button type="button" class="btn btn-primary" id="btnSaveStudentProfile" style="width:100%;margin-top:8px;min-height:44px;font-weight:800;">
            ✓ ${ui('Save Profile Builder Settings', 'प्रोफ़ाइल सेटिंग्स सहेजें')}
          </button>
        </div>
      </div>
    </div>
  `;
}

export function renderSavedBookmarksDrawerHtml(deps: StudentProfileModalsDeps): string {
  const { isSubjectEnabled, renderEmptyStateHtml, renderModalHeadHtml, state, ui } = deps;
  if (!state.bookmarksDrawerOpen) return '';
  const visibleChapters = state.bookmarks.filter((bm) => isSubjectEnabled(bm.subjectId));
  const visibleTopics = state.pinnedTopics.filter((pt) => isSubjectEnabled(pt.subjectId));
  const totalCount = visibleChapters.length + visibleTopics.length;

  return `
    <div class="modal-backdrop open no-print" id="bookmarksDrawerBackdrop">
      <div class="modal-card saved-bm-drawer" role="dialog" aria-modal="true" aria-label="${ui('Saved Bookmarks & Pinned Topics', 'सहेजे बुकमार्क व पिन टॉपिक')}">
        ${renderModalHeadHtml(`🔖 ${ui('Saved Bookmarks & Pinned Topics', 'सहेजे बुकमार्क व पिन टॉपिक')} (${totalCount})`, 'btnCloseBookmarksDrawer')}

        <div class="saved-bm-body">
          <div class="saved-bm-sec-title">📌 ${ui('Pinned Important Topics', 'पिन किए गए महत्वपूर्ण टॉपिक')} (${visibleTopics.length})</div>
          ${
            visibleTopics.length === 0
              ? renderEmptyStateHtml(ui('No topics pinned yet. Tap 🔖 Pin Topic while studying any NCERT chapter to jump back here in 1 tap.', 'अभी कोई टॉपिक पिन नहीं है। किसी भी NCERT अध्याय में 🔖 पिन करें बटन दबाएँ।'))
              : `<div class="saved-bm-list">
                  ${visibleTopics
                    .map(
                      (pt) => `
                        <div class="saved-bm-row">
                          <button type="button" class="saved-bm-jump" data-jump-pinned-sub="${esc(pt.subjectId)}" data-jump-pinned-ch="${pt.chapterId}" data-jump-pinned-idx="${pt.topicIdx}">
                            <span class="saved-bm-row-title">📌 ${esc(pt.topicTitle)}</span>
                            <span class="saved-bm-row-meta">${esc(pt.subjectName)} · Ch ${pt.chapterId}: ${esc(pt.chapterTitle)}</span>
                          </button>
                          <button type="button" class="btn btn-sm saved-bm-rm" data-remove-pinned-key="${esc(pt.key)}" aria-label="${ui('Unpin topic', 'अनपिन करें')}">✕</button>
                        </div>
                      `,
                    )
                    .join('')}
                </div>`
          }

          <div class="saved-bm-sec-title" style="margin-top:14px;">★ ${ui('Bookmarked Chapters', 'बुकमार्क किए गए अध्याय')} (${visibleChapters.length})</div>
          ${
            visibleChapters.length === 0
              ? `<div class="saved-bm-empty">${ui('No bookmarked chapters yet. Tap ☆ Bookmark inside any chapter reader.', 'अभी कोई बुकमार्क अध्याय नहीं है।')}</div>`
              : `<div class="saved-bm-list">
                  ${visibleChapters
                    .map(
                      (bm) => `
                        <div class="saved-bm-row">
                          <button type="button" class="saved-bm-jump" data-nav-bm-sub="${esc(bm.subjectId)}" data-nav-bm-ch="${bm.chapterId}">
                            <span class="saved-bm-row-title">★ Ch ${bm.chapterId}. ${esc(bm.chapterTitle)}</span>
                            <span class="saved-bm-row-meta">${esc(bm.subjectHindi)}</span>
                          </button>
                        </div>
                      `,
                    )
                    .join('')}
                </div>`
          }
        </div>
      </div>
    </div>
  `;
}
