// Role front page (non-student/non-topper dashboards) extracted from
// src/main.ts (bundle split Part 2, docs/BUNDLE-SPLIT-PLAN.md). The function
// body is moved verbatim; every shell dependency arrives through
// RoleFrontPageDeps, and the chunk loads on demand via
// getRoleFrontPageModule() in main.ts. The only call site is the
// renderDashboardTabHtml guard for non-student/non-topper front roles, so
// the default student dashboard first paint never triggers this chunk. The
// small KPI/card helpers stay in main.ts (the student dashboard uses them
// too) and arrive through deps.
import { esc } from '@shared/utils/mathSanitizer';
import type { AppState, RoleFrontPageShellFns } from '../main';

export type RoleFrontPageState = Pick<AppState, 'appVersion' | 'fb' | 'latestRelease' | 'quickRev'>;

export interface RoleFrontPageDeps extends RoleFrontPageShellFns {
  state: RoleFrontPageState;
}

export function renderRoleFrontPageHtml(deps: RoleFrontPageDeps, role: string): string {
  const { loadAdminUsersPageAt, readImportedBankCountBySubject, refreshMentorDistrictRoster, renderDashKpiCellHtml, renderDashKpiGridHtml, renderDemoStudentBuilderHtml, renderRoleActionCardHtml, renderViewAsSwitcherCardHtml, state, ui } = deps;
  if (role.startsWith('custom:')) {
    const customId = role.slice('custom:'.length);
    const customDoc = (state.fb.customRoles || []).find(
      (r) => String(r.roleId || '') === customId
    ) as Record<string, unknown> | undefined;
    const perms = (customDoc?.permissions || {}) as Record<string, unknown>;
    const granted = Object.entries(perms)
      .filter(([, v]) => v === true)
      .map(([k]) => k);
    const customName = String(customDoc?.name || customId);
    const customIcon = String(customDoc?.icon || '🎭');
    const customTrack = String(customDoc?.trackScope || 'All');
    const customMode = String(customDoc?.frontPageMode || 'custom');
    const customKpi = renderDashKpiGridHtml(
      [
        renderDashKpiCellHtml(String(granted.length), 'Capabilities'),
        renderDashKpiCellHtml(customTrack, 'Track Scope'),
        renderDashKpiCellHtml(customMode, 'Workspace Mode'),
        renderDashKpiCellHtml('Active', 'Role Status', { variant: 'ok' }),
      ],
      'role',
    );
    const permPills = granted.length
      ? granted.map((p) => `<span class="fb-tag-pill">✓ ${esc(p)}</span>`).join('')
      : `<span class="fb-cell-sub">${ui('No granular permissions granted yet.', 'अभी कोई permission नहीं।')}</span>`;
    return `<div class="portal-wrap dash-ambient-canvas"><section class="countdown-card" style="margin-bottom:12px;"><div class="countdown-head"><div class="countdown-title">${esc(customIcon)} ${esc(customName)} Dashboard</div><div class="countdown-date-meta">${esc(customTrack)} · Custom Role</div></div></section>
      ${customKpi}
      ${renderRoleActionCardHtml(
        `🎭 ${esc(customName)}`,
        `<p class="fb-cell-sub">${ui('Track scope', 'Track scope')}: <strong>${esc(customTrack)}</strong></p>`,
        permPills,
      )}
      ${renderViewAsSwitcherCardHtml()}</div>`;
  }
  const pendingUninstall = state.fb.uninstallRequests.filter(
    (r) => String(r.status || '') === 'requested'
  ).length;
  const openCrashes = state.fb.adminCrashReports.filter(
    (r) => String((r as { status?: unknown }).status || '') === 'open'
  ).length;
  const bankBySubject = readImportedBankCountBySubject();
  const bankTotal = Object.values(bankBySubject).reduce((a, b) => a + b, 0);
  const waOn = state.fb.authSettings?.whatsappOtpEnabled === true;
  const otaLabel = state.latestRelease
    ? '🆕 Update available'
    : state.appVersion.otaLastSyncedMs > 0
      ? '✓ Synced'
      : 'Offline bundled';
  const adminTabBtn = (tab: string, label: string, primary = false) =>
    `<button type="button" class="btn ${primary ? 'btn-primary ' : ''}btn-sm" data-role-admin-tab="${esc(tab)}">${esc(label)}</button>`;
  const canFetchAdminUsers = state.fb.profile?.role === 'admin';
  const ensureAdminUsersLoaded = () => {
    if (
      canFetchAdminUsers &&
      !state.fb.adminLoading &&
      !state.fb.adminUsersLoaded &&
      !state.fb.adminUsersAttempted
    ) {
      queueMicrotask(() => {
        if (!state.fb.adminLoading && !state.fb.adminUsersLoaded && !state.fb.adminUsersAttempted) {
          void loadAdminUsersPageAt(0);
        }
      });
    }
  };
  const studentsLoading =
    state.fb.adminLoading ||
    (canFetchAdminUsers && !state.fb.adminUsersLoaded && !state.fb.adminUsersAttempted);
  const loadedStudentsVal = `${state.fb.adminUsers.length}${state.fb.adminHasMore ? '+' : ''}`;
  const loadedStudentsLbl = state.fb.adminHasMore ? 'Loaded Students (Page 1)' : 'Total Students';
  const otaStatusPill = state.latestRelease
    ? `<span class="saas-pill is-info">🆕 ${esc(otaLabel)}</span>`
    : state.appVersion.otaLastSyncedMs > 0
      ? `<span class="saas-pill is-ok">✓ ${esc(otaLabel)}</span>`
      : `<span class="saas-pill is-muted">${esc(otaLabel)}</span>`;
  let body = '';
  if (role === 'owner') {
    ensureAdminUsersLoaded();
    body = `
      ${renderDashKpiGridHtml(
        [
          renderDashKpiCellHtml(loadedStudentsVal, loadedStudentsLbl, { variant: 'brand', skeleton: studentsLoading }),
          renderDashKpiCellHtml(String(pendingUninstall), 'Pending Uninstall Approvals', {
            variant: pendingUninstall > 0 ? 'warn' : 'ok',
            badge: pendingUninstall > 0 ? 'Action needed' : 'Clear',
          }),
          renderDashKpiCellHtml(String(openCrashes), 'Open Crash Reports', {
            variant: openCrashes > 0 ? 'warn' : 'ok',
            badge: openCrashes > 0 ? `${openCrashes} Open` : 'Clean',
          }),
          renderDashKpiCellHtml(waOn ? 'ON' : 'OFF', 'WhatsApp OTP', {
            variant: waOn ? 'ok' : 'muted',
            badge: waOn ? 'Live' : 'Fallback',
          }),
        ],
        'role',
      )}
      <div class="owner-cards-grid">
        ${renderRoleActionCardHtml(
          `✅ ${ui('Pending Approvals', 'Pending Approvals')}`,
          `<div class="owner-status-row">
             <span class="saas-pill ${pendingUninstall > 0 ? 'is-warn' : 'is-ok'}">🔒 Uninstall: ${pendingUninstall}</span>
             <span class="saas-pill ${openCrashes > 0 ? 'is-warn' : 'is-ok'}">🐞 Crashes: ${openCrashes}</span>
           </div>`,
          `${adminTabBtn('uninstall', '🔒 Uninstall Control', pendingUninstall > 0)}${adminTabBtn('crashes', '🐞 Crash Vault', openCrashes > 0 && pendingUninstall === 0)}${adminTabBtn('users', '👥 Users & Roles')}`,
        )}
        ${renderRoleActionCardHtml(
          `🌐 ${ui('System Gateways', 'System Gateways')}`,
          `<div class="owner-status-row">
             <span class="saas-pill ${waOn ? 'is-ok' : 'is-muted'}">💬 WhatsApp OTP: ${waOn ? 'ON' : 'OFF (Fallback)'}</span>
             ${otaStatusPill}
           </div>`,
          `${adminTabBtn('cloudotp', '🔐 Auth & OTP Gateway', true)}<button type="button" class="btn btn-sm" id="btnRoleOpenSettings">⚙️ ${ui('Settings', 'Settings')}</button>`,
        )}
        ${renderRoleActionCardHtml(
          `⚡ ${ui('Quick Admin Actions', 'Quick Actions')}`,
          `<p class="fb-cell-sub">${ui('Launch mega tests, broadcast notices, manage questions, or preview student experience.', 'मेगा टेस्ट, नोटिस ब्रॉडकास्ट, प्रश्न प्रबंधन या स्टूडेंट प्रीव्यू खोलें।')}</p>`,
          `${adminTabBtn('megatest', '🧪 Mega Test', true)}${adminTabBtn('alerts', '📣 Broadcast')}${adminTabBtn('questions', '📚 Question Manager')}<button type="button" class="btn btn-sm" id="btnToggleDemoBuilder">🎭 Demo Student</button>`,
        )}
      </div>
      ${renderDemoStudentBuilderHtml()}`;
  } else if (role === 'admin') {
    ensureAdminUsersLoaded();
    body = `
      ${renderDashKpiGridHtml(
        [
          renderDashKpiCellHtml(loadedStudentsVal, loadedStudentsLbl, { variant: 'brand', skeleton: studentsLoading }),
          renderDashKpiCellHtml(String(pendingUninstall), 'Pending Uninstalls', { variant: pendingUninstall > 0 ? 'warn' : 'ok' }),
          renderDashKpiCellHtml(String(openCrashes), 'Open Crash Reports', { variant: openCrashes > 0 ? 'warn' : 'ok' }),
          renderDashKpiCellHtml(String(bankTotal), 'Bank Questions', { variant: 'info' }),
        ],
        'role',
      )}
      ${renderRoleActionCardHtml(
        `📌 ${ui('Required Admin Tasks', 'Required Admin Tasks')}`,
        `<p class="fb-cell-sub">🔒 Uninstall approvals pending: <strong>${pendingUninstall}</strong> · 🐞 Open crash reports: <strong>${openCrashes}</strong> · 📚 Imported questions: <strong>${bankTotal}</strong></p>`,
        `${adminTabBtn('uninstall', '🔒 Uninstall Queue', pendingUninstall > 0)}${adminTabBtn('crashes', '🐞 Crash Vault')}${adminTabBtn('questions', '📚 Content / Question Reviews')}${adminTabBtn('megatest', '🧪 Live Test Controls')}`,
      )}
      ${renderRoleActionCardHtml(
        `🎭 ${ui('Admin Setup & Demo Student Profile Wizard', 'Admin Setup & Demo Wizard')}`,
        `<p class="fb-cell-sub">${ui('Custom Demo Student banao — koi bhi Class/Board/Entrance track select karke student front page exactly waisa hi dekho. Demo sirf is device par simulated hai.', 'Custom Demo Student बनाएँ — Class/Board/Entrance track चुनें।')}</p>`,
        `<button type="button" class="btn btn-sm" id="btnToggleDemoBuilder">🎭 ${ui('Open Demo Student Wizard', 'Demo Wizard खोलें')}</button>`,
      )}
      ${renderDemoStudentBuilderHtml()}`;
  } else if (role === 'tutor') {
    const tutorSubjects = [
      { id: 'physics', label: 'Physics' },
      { id: 'chemistry', label: 'Chemistry' },
      { id: 'biology', label: 'Biology' },
      { id: 'mathematics', label: 'Maths' },
    ];
    const topicStats = state.quickRev.topicStats || {};
    const subjectPct = (sid: string) => {
      const entries = Object.values(topicStats).filter((t) => t.subjectId === sid && t.total > 0);
      if (!entries.length) return 0;
      const correct = entries.reduce((a, t) => a + t.correct, 0);
      const total = entries.reduce((a, t) => a + t.total, 0);
      return total ? Math.round((correct / total) * 100) : 0;
    };
    body = `
      ${renderDashKpiGridHtml(
        tutorSubjects.map((s) => renderDashKpiCellHtml(`${subjectPct(s.id)}%`, `${s.label} Syllabus Coverage`)),
        'role',
      )}
      ${renderRoleActionCardHtml(
        `📚 ${ui('Question Bank Contributions', 'Question Bank Contributions')}`,
        `<p class="fb-cell-sub">${tutorSubjects.map((s) => `${s.label}: <strong>${bankBySubject[s.label] || 0}</strong>`).join(' · ')}</p>`,
      )}
      ${renderRoleActionCardHtml(
        `🧭 ${ui('Pending Student Doubt / AI Review Queue', 'Pending Doubt / AI Review')}`,
        `<p class="fb-cell-sub">🐞 Open crash/AI reports: <strong>${openCrashes}</strong> · 📚 Imported bank total: <strong>${bankTotal}</strong></p>`,
        `${adminTabBtn('crashes', '🐞 Review Queue')}${adminTabBtn('questions', '📚 Question Bank')}`,
      )}
      ${renderRoleActionCardHtml(
        `🧪 ${ui('Subject Quiz Launcher', 'Subject Quiz Launcher')}`,
        '',
        tutorSubjects.map((s) => `<button type="button" class="btn btn-sm" data-subject-quiz="${esc(s.id)}">▶️ ${esc(s.label)} Quiz</button>`).join(''),
      )}`;
  } else if (role === 'mentor') {
    const mentors = state.fb.mentorStudents as unknown as Array<Record<string, unknown>>;
    const streakOf = (entry: Record<string, unknown>) =>
      Number(entry.streakDays ?? entry.streak ?? 0) || 0;
    const lowStreak = mentors.filter((entry) => streakOf(entry) > 0 && streakOf(entry) < 3).length;
    const topicEntries = Object.values(state.quickRev.topicStats || {}).filter((t) => t.total > 0);
    const weakTopics = topicEntries
      .map((t) => ({
        ...t,
        pct: Math.round((t.correct / Math.max(1, t.total)) * 100),
        label: String(
          (t as unknown as Record<string, unknown>).topicName ||
            (t as unknown as Record<string, unknown>).chapterName ||
            t.subjectId ||
            'Topic'
        ),
      }))
      .filter((t) => t.pct < 60)
      .slice(0, 6);
    const canFetchMentor = state.fb.profile?.role === 'mentor' || state.fb.profile?.role === 'admin';
    if (
      canFetchMentor &&
      !state.fb.mentorLoading &&
      !state.fb.mentorStudentsLoaded &&
      !state.fb.mentorStudentsAttempted
    ) {
      queueMicrotask(() => {
        if (!state.fb.mentorLoading && !state.fb.mentorStudentsLoaded && !state.fb.mentorStudentsAttempted) {
          void refreshMentorDistrictRoster();
        }
      });
    }
    const mentorStudentsLoading =
      state.fb.mentorLoading ||
      (canFetchMentor && !state.fb.mentorStudentsLoaded && !state.fb.mentorStudentsAttempted);
    const mentorAlertText = mentorStudentsLoading
      ? ui('Loading assigned batch roster…', 'बैच रोस्टर लोड हो रहा है…')
      : mentors.length
        ? (lowStreak
            ? `${lowStreak} student(s) kam streak par hain — batch list se check karo.`
            : 'Sab students consistent hain. ✓')
        : state.fb.mentorStudentsAttempted
          ? ui('No students assigned to your batch yet. Tap Refresh Batch to check again.', 'अभी आपके बैच में कोई छात्र असाइन नहीं है। पुनः जाँचने के लिए Batch Refresh करें।')
          : ui('Batch load karne ke liye mentor roster refresh karo.', 'Batch roster load करें।');
    body = `
      ${renderDashKpiGridHtml(
        [
          renderDashKpiCellHtml(String(mentors.length), 'Assigned Students', { skeleton: mentorStudentsLoading }),
          renderDashKpiCellHtml(String(lowStreak), 'Low-Streak Alerts'),
          renderDashKpiCellHtml(String(weakTopics.length), 'Weak Topics Flagged'),
        ],
        'role',
      )}
      ${renderRoleActionCardHtml(
        `⚠️ ${ui('Low-Streak / High-Distraction Alerts', 'Alerts')}`,
        `<p class="fb-cell-sub">${esc(mentorAlertText)}</p>`,
        `<button type="button" class="btn btn-sm" id="btnLoadMentorBatch">🔄 ${ui('Load / Refresh Batch', 'Batch Refresh करें')}</button>`,
      )}
      ${renderRoleActionCardHtml(
        `🔥 ${ui('Weak-Topic Heatmap', 'Weak-Topic Heatmap')}`,
        '',
        weakTopics.length
          ? weakTopics.map((t) => `<span class="fb-tag-pill">🔥 ${esc(t.label)} · ${t.pct}%</span>`).join('')
          : `<span class="fb-cell-sub">${ui('Koi weak topic flag nahi (device analytics).', 'कोई weak topic नहीं।')}</span>`,
      )}
      <div class="settings-card"><h3>💬 ${ui('Mentor Feedback / Motivation Broadcast', 'Mentor Broadcast')}</h3>
        <textarea id="txtMentorBroadcast" class="fb-input" rows="3" style="width:100%;" placeholder="${ui('Message for your batch...', 'Batch के लिए संदेश...')}"></textarea>
        <div class="role-actions-row">
          <button type="button" class="btn btn-sm btn-primary" id="btnMentorBroadcastSend">📣 ${ui('Save Broadcast Draft', 'Broadcast सहेजें')}</button>
          <span id="mentorBroadcastStatus" class="fb-cell-sub" role="status"></span>
        </div></div>`;
  } else if (role === 'tester') {
    const flags = [
      `WhatsApp OTP: ${waOn ? 'ON' : 'OFF (fallback)'}`,
      `Email Auth: ${state.fb.authSettings?.emailAuthEnabled !== false ? 'ON' : 'OFF'}`,
      `Google Auth: ${state.fb.authSettings?.googleAuthEnabled !== false ? 'ON' : 'OFF'}`,
    ];
    body = `
      ${renderDashKpiGridHtml(
        [
          renderDashKpiCellHtml(String(state.appVersion.versionName || state.appVersion.otaBundleVersion || 'Web Build'), 'App Version'),
          renderDashKpiCellHtml(String(state.appVersion.otaBundleVersion || 'Bundled'), 'OTA Bundle'),
          renderDashKpiCellHtml(String(openCrashes), 'Open Crashes'),
          renderDashKpiCellHtml(otaLabel, 'OTA Status'),
        ],
        'role',
      )}
      ${renderRoleActionCardHtml(
        `🚩 ${ui('Feature Flags (live auth_settings)', 'Feature Flags')}`,
        '',
        flags.map((f) => `<span class="fb-tag-pill">${esc(f)}</span>`).join(''),
      )}
      ${renderRoleActionCardHtml(
        `🐞 ${ui('Crash / Error Log Simulator', 'Crash Simulator')}`,
        `<p class="fb-cell-sub">${ui('Local simulator — ek test crash report banata hai taaki admin triage flow test ho sake.', 'Local simulator — test crash report बनाता है।')}</p>`,
        `<button type="button" class="btn btn-sm" id="btnSimulateCrash">🧪 ${ui('Simulate Test Crash', 'Test Crash Simulate करें')}</button><span id="simulateCrashStatus" class="fb-cell-sub" role="status"></span>`,
      )}
      ${renderViewAsSwitcherCardHtml()}`;
  }
  const titles: Record<string, string> = {
    owner: '👑 Owner Dashboard',
    admin: '🛡️ Admin Command Dashboard',
    tutor: '👨‍🏫 Tutor Dashboard',
    mentor: '🧭 Mentor Dashboard',
    tester: '🧪 QA Tester Dashboard',
  };
  const acctMeta = state.fb.profile?.email ? `<div class="countdown-sub">${esc(state.fb.profile.email)}</div>` : '';
  return `<div class="portal-wrap dash-ambient-canvas"><section class="countdown-card" style="margin-bottom:12px;"><div class="countdown-head"><div><div class="countdown-title">${esc(titles[role] || 'Dashboard')}</div>${acctMeta}</div></div></section>${body}</div>`;
}
