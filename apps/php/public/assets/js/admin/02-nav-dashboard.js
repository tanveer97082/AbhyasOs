// ---- Navigation ----
function switchTab(tab) {
  if (!allowedTabs.includes(tab)) return;
  activeTab = tab;
  const titles = uiLang === 'hi' ? SECTION_TITLES_HI : SECTION_TITLES;
  document.getElementById('wpSectionTitle').textContent = titles[tab] || tab;
  document.getElementById('wpBreadcrumbLeaf').textContent = titles[tab] || tab;
  document.querySelectorAll('[data-wp-nav]').forEach((b) => b.classList.toggle('is-active', b.dataset.wpNav === tab));
  document.querySelectorAll('[data-wp-panel]').forEach((p) => { p.hidden = p.dataset.wpPanel !== tab; });
  setMobileDrawer(false);

  if (tab === 'dashboard') loadDashboard();
  else if (tab === 'chapters') syncSubjectAndChapters('cms', loadChapterCms);
  else if (tab === 'mcqs') syncSubjectAndChapters('mcq', loadMcqs);
  else if (tab === 'media') loadMedia();
  else if (tab === 'feeds') loadFeeds();
  else if (tab === 'teams') loadDashboard();
  else if (tab === 'users') { loadRoles(); loadUsers(); }
  else if (tab === 'reports') loadReports();
  else if (tab === 'appearance' || tab === 'settings') loadSettings();
  else if (tab === 'tools') loadTools();
}

function applyAuthUi(overview = null) {
  const gate = document.getElementById('wpAuthGate');
  const authLabel = document.getElementById('wpAuthBtnLabel');
  const roleBadge = document.getElementById('wpRoleBadge');

  if (!currentUser || !overview) {
    allowedTabs = [];
    currentCaps = [];
    gate.hidden = false;
    authLabel.textContent = 'Sign In';
    roleBadge.hidden = true;
    document.querySelectorAll('[data-wp-panel]').forEach((p) => { p.hidden = true; });
    document.querySelectorAll('[data-wp-nav]').forEach((b) => { b.hidden = true; });
    return;
  }

  allowedTabs = overview.permissions || ['dashboard'];
  currentCaps = overview.capabilities || [];
  gate.hidden = true;
  authLabel.textContent = 'Log Out';
  roleBadge.hidden = false;
  roleBadge.textContent = overview.role;
  document.querySelectorAll('[data-wp-nav]').forEach((b) => { b.hidden = !allowedTabs.includes(b.dataset.wpNav); });
  switchTab(allowedTabs.includes(activeTab) ? activeTab : allowedTabs[0]);
}

async function boot() {
  try {
    const setup = await api('/api/auth/admin-status');
    document.getElementById('wpSetupWrap').hidden = !setup.needsSetup;
    document.getElementById('wpLoginWrap').hidden = setup.needsSetup;
    document.getElementById('wpSetupTokenWrap').hidden = !setup.requiresSetupToken;
    if (setup.needsSetup) {
      applyAuthUi(null);
      toast('First-run setup required — claim Super Admin.', 'info');
      return;
    }
  } catch (err) {
    toast(err.message, 'error');
    return;
  }

  // Try restoring persistent HttpOnly PHP session cookie automatically on refresh
  if (!currentUser) {
    try {
      const me = await api('/api/auth/me');
      if (me && me.user) currentUser = me.user;
    } catch {
      // Not signed in yet — show login gate cleanly
    }
  }
  if (!currentUser) {
    applyAuthUi(null);
    return;
  }
  try {
    const ov = await api('/api/admin/overview');
    renderDashboard(ov);
    applyAuthUi(ov);
    toast(`Signed in as ${ov.role}`, 'ok');
  } catch (err) {
    currentUser = null;
    applyAuthUi(null);
    toast(err.message, 'error');
  }
}

// ---- 1. Dashboard ----
function renderDashboard(ov) {
  const m = ov.metrics || {};
  const grid = document.getElementById('wpGlanceGrid');
  clear(grid);
  for (const [label, val] of [
    ['Total Students', m.users ?? 0],
    ['Active Teachers', m.activeTeachers ?? 0],
    ['Indexed Chapters', m.indexedChapters ?? 0],
    ['Today Quiz Attempts', m.todayQuizzes ?? 0],
    ['Total Quiz Attempts', m.submittedQuizzes ?? 0],
    ['Pending Reports', m.pendingReports ?? 0],
    ['Active Teams', m.teams ?? 0],
    ['Avg Accuracy', `${m.avgAccuracyPct ?? 0}%`],
  ]) {
    grid.appendChild(el('div', { class: 'wp-kpi' },
      el('span', { class: 'wp-kpi-label', text: label }),
      el('strong', { class: 'wp-kpi-val', text: String(val) })
    ));
  }

  const act = document.getElementById('wpRecentActivity');
  clear(act);
  for (const a of (ov.recentActivity || [])) {
    act.appendChild(el('div', { class: 'wp-item' },
      el('div', { class: 'wp-item-main' },
        el('span', { class: 'wp-item-title', text: a.action }),
        el('span', { class: 'wp-muted', text: `${a.target_type} · ${a.target_id} · ${a.created_at || ''}` })
      ),
      el('span', { class: 'wp-badge wp-badge-neutral', text: a.actor_role })
    ));
  }
  if (!(ov.recentActivity || []).length) act.appendChild(renderEmpty('No recent activity', 'Admin, CMS, and moderation actions will appear here.'));

  const pr = document.getElementById('wpPendingReports');
  clear(pr);
  for (const r of (ov.pendingReports || [])) {
    pr.appendChild(el('div', { class: 'wp-item' },
      el('div', { class: 'wp-item-main' },
        el('span', { class: 'wp-item-title', text: r.message }),
        el('span', { class: 'wp-muted', text: `${r.target_type} · ${r.subject_id || 'general'}` })
      ),
      el('span', { class: 'wp-badge wp-badge-warn', text: 'Pending' })
    ));
  }
  if (!(ov.pendingReports || []).length) pr.appendChild(renderEmpty('All caught up', 'No pending question or mistake reports right now.'));

  const teamsBox = document.getElementById('wpTeamsTable');
  if (teamsBox) {
    clear(teamsBox);
    if (!(ov.teams || []).length) {
      teamsBox.appendChild(renderEmpty('No active teams yet', 'Create a team test to share an invite code with students.'));
    } else {
      const tbody = el('tbody');
      for (const t of ov.teams) {
        tbody.appendChild(el('tr', {},
          el('td', {}, el('code', { class: 'wp-code', text: t.code })),
          el('td', { text: t.name }),
          el('td', { text: `${t.class_id} · ${t.subject_id}` }),
          el('td', { class: 'wp-num-col', text: String(t.member_count ?? 0) })
        ));
      }
      teamsBox.appendChild(el('div', { class: 'wp-table-wrap' },
        el('table', { class: 'wp-table' },
          el('thead', {}, el('tr', {},
            el('th', { text: 'Code' }),
            el('th', { text: 'Team Name' }),
            el('th', { text: 'Track' }),
            el('th', { class: 'wp-num-col', text: 'Members' })
          )),
          tbody
        )
      ));
    }
  }
}

async function loadDashboard() {
  const grid = document.getElementById('wpGlanceGrid');
  if (grid && !grid.children.length) {
    for (let i = 0; i < 8; i++) grid.appendChild(el('div', { class: 'wp-skel wp-skel-kpi' }));
  }
  try { renderDashboard(await api('/api/admin/overview')); } catch (err) {
    clear(grid);
    grid.appendChild(renderErrorEmpty('डैशबोर्ड लोड नहीं हुआ', err.message, loadDashboard));
    toast(err.message, 'error');
  }
}
