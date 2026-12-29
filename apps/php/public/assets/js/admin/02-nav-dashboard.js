// ---- Navigation ----
function switchTab(tab) {
  if (!allowedTabs.includes(tab)) return;
  activeTab = tab;
  const titles = uiLang === 'hi' ? SECTION_TITLES_HI : (uiLang === 'ur' ? SECTION_TITLES_UR : SECTION_TITLES);
  document.getElementById('wpSectionTitle').textContent = titles[tab] || tab;
  document.getElementById('wpBreadcrumbLeaf').textContent = titles[tab] || tab;
  document.querySelectorAll('[data-wp-nav]').forEach((b) => b.classList.toggle('is-active', b.dataset.wpNav === tab));
  document.querySelectorAll('[data-wp-panel]').forEach((p) => { p.hidden = p.dataset.wpPanel !== tab; });
  setMobileDrawer(false);
  applyAdminLang();

  if (tab === 'dashboard') loadDashboard();
  else if (tab === 'search') setTimeout(() => document.getElementById('wpSearchInput')?.focus(), 40);
  else if (tab === 'chapters') syncSubjectAndChapters('cms', loadChapterCms);
  else if (tab === 'mcqs') syncSubjectAndChapters('mcq', loadMcqs);
  else if (tab === 'media') loadMedia();
  else if (tab === 'feeds') loadFeeds();
  else if (tab === 'teams') loadDashboard();
  else if (tab === 'users') { loadRoles(); loadUsers(); }
  else if (tab === 'access-reviews' && typeof loadAccessReviews === 'function') loadAccessReviews();
  else if (tab === 'reports') loadReports();
  else if (tab === 'my-reports' && typeof loadMyReports === 'function') loadMyReports('all');
  else if (tab === 'appearance' || tab === 'settings') loadSettings();
  else if (tab === 'ai' && typeof loadAiConsole === 'function') loadAiConsole();
  else if (tab === 'tools') loadTools();
  else if (tab === 'bilingual-report') loadContentBilingualReport();
  else if (tab === 'import-provenance') loadImportProvenance();
  else if (tab === 'security') loadSecurity();
  else if (tab === 'mcq-qa-report') loadContentMcqQaReport();
  else if (tab === 'builder') initBuilder();
  else if (tab === 'theme-tokens' && typeof initThemeTokens === 'function') initThemeTokens();
  else if (tab === 'theme-layout' && typeof initThemeLayout === 'function') initThemeLayout();
  else if (tab === 'theme-presets' && typeof window.initPresets === 'function') window.initPresets();
  else if (tab === 'theme-css' && typeof initThemeCss === 'function') initThemeCss();
}

function applyAuthUi(overview = null) {
  const gate = document.getElementById('wpAuthGate');
  const authLabel = document.getElementById('wpAuthBtnLabel');
  const roleBadge = document.getElementById('wpRoleBadge');
  const newMenu = document.getElementById('wpNewMenu');
  const dict = ADMIN_I18N[uiLang] || ADMIN_I18N.en;

  if (!currentUser || !overview) {
    allowedTabs = [];
    currentCaps = [];
    gate.hidden = false;
    authLabel.textContent = dict.signIn;
    roleBadge.hidden = true;
    if (newMenu) newMenu.hidden = true;
    document.querySelectorAll('[data-wp-panel]').forEach((p) => { p.hidden = true; });
    document.querySelectorAll('[data-wp-nav]').forEach((b) => { b.hidden = true; });
    document.querySelectorAll('.wp-menu-group').forEach((g) => { g.hidden = true; });
    return;
  }

  allowedTabs = overview.permissions || ['dashboard'];
  currentCaps = overview.capabilities || [];
  currentCan = overview.can && typeof overview.can === 'object' ? overview.can : {};
  gate.hidden = true;
  authLabel.textContent = dict.logOut;
  roleBadge.hidden = false;
  roleBadge.textContent = overview.role;
  if (newMenu) {
    const hasQuick = ['chapters', 'mcqs', 'feeds', 'teams'].some((t) => allowedTabs.includes(t));
    newMenu.hidden = !hasQuick;
  }
  document.querySelectorAll('[data-wp-nav]').forEach((b) => { b.hidden = !allowedTabs.includes(b.dataset.wpNav); });
  document.querySelectorAll('.wp-menu-group[data-i18n-group]').forEach((g) => {
    const groupKey = g.dataset.i18nGroup;
    const anyVisible = Array.from(document.querySelectorAll(`[data-wp-group="${groupKey}"]`)).some((b) => !b.hidden);
    g.hidden = !anyVisible;
  });
  switchTab(allowedTabs.includes(activeTab) ? activeTab : allowedTabs[0]);
}

async function boot() {
  // Show the current network state (online / slow / offline) up front so the
  // admin is never left on a blank screen while the first requests settle.
  showNetworkIndicator();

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
    applyAuthUi(null);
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

  // Role-based KPI strip: show only cards the current admin has capability for.
  const visibleKpis = DASHBOARD_KPIS.filter((k) => k.cap === null || currentCaps.includes(k.cap));
  for (const kpi of visibleKpis) {
    let val = m[kpi.key];
    if (kpi.pct) val = `${Number(val ?? 0)}%`;
    else if (val == null) val = 0;
    grid.appendChild(el('div', { class: 'wp-kpi' },
      el('span', { class: 'wp-kpi-label', text: t(kpi.labelKey) }),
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
      el('span', { class: 'wp-badge wp-badge-warn', text: t('reports_pending') })
    ));
  }
  if (!(ov.pendingReports || []).length) pr.appendChild(renderEmpty('All caught up', 'No pending question or mistake reports right now.'));

  // Pending count badge on the Pending Reports panel (consistent across panels).
  const pendingBadge = document.getElementById('wpPendingCount');
  if (pendingBadge) pendingBadge.textContent = String(m.pendingReports ?? 0);

  // Role-based panel visibility + persisted reorder of the existing panel nodes.
  const panelsBox = document.getElementById('wpDashboardPanels');
  if (panelsBox) {
    document.querySelectorAll('[data-wp-dash-panel]').forEach((panel) => {
      const cfg = DASHBOARD_PANELS.find((p) => p.id === panel.dataset.wpDashPanel);
      const hidden = cfg && cfg.cap !== null && !currentCaps.includes(cfg.cap);
      panel.hidden = hidden;
    });
    applyDashboardPanelOrder();
  }

  loadedTeams = ov.teams || [];
  const teamsBox = document.getElementById('wpTeamsTable');
  if (teamsBox && currentCaps.includes('manage_teams')) {
    clear(teamsBox);
    if (!loadedTeams.length) {
      teamsBox.appendChild(renderEmpty('No active teams yet', 'Create a team or batch above to share an invite code with students.'));
    } else {
      const tbody = el('tbody');
      for (const team of loadedTeams) {
        const acts = el('div', { class: 'wp-toolbar' },
          el('button', {
            type: 'button',
            class: 'wp-btn wp-btn-sm',
            onclick: () => openTeamModal(team),
          }, svgIcon('edit', 'wp-svg wp-svg-xs'), t('btn_edit')),
          el('button', {
            type: 'button',
            class: 'wp-btn wp-btn-sm wp-btn-danger',
            onclick: () => askConfirm(
              `Delete team "${team.name}"?`,
              'This permanently deletes the team room and removes its members.',
              'Delete Team',
              async () => {
                try {
                  await api('/api/admin/teams/delete', { method: 'POST', body: { id: team.id } });
                  toast(`Deleted team ${team.name}.`, 'ok');
                  loadDashboard();
                } catch (err) { toast(err.message, 'error'); }
              }
            ),
          }, svgIcon('trash', 'wp-svg wp-svg-xs'), t('btn_delete'))
        );
        tbody.appendChild(el('tr', {},
          el('td', { 'data-label': t('tbl_code') }, el('code', { class: 'wp-code', text: team.code })),
          el('td', { 'data-label': t('tbl_team_name'), text: team.name }),
          el('td', { 'data-label': t('tbl_track'), text: `${team.class_id} · ${team.subject_id} · ${team.tier || 'board'}` }),
          el('td', { 'data-label': t('tbl_members'), class: 'wp-num-col', text: `${team.member_count ?? 0}/${team.max_members ?? 50}` }),
          el('td', { 'data-label': t('users_table_actions') }, acts)
        ));
      }
      teamsBox.appendChild(el('div', { class: 'wp-table-wrap' },
        el('table', { class: 'wp-table', 'aria-label': t('teams_title') },
          el('caption', { class: 'wp-sr-only', text: t('teams_title') }),
          el('thead', {}, el('tr', {},
            el('th', { scope: 'col', text: t('tbl_code') }),
            el('th', { scope: 'col', text: t('tbl_team_name') }),
            el('th', { scope: 'col', text: t('tbl_track') }),
            el('th', { scope: 'col', class: 'wp-num-col', text: t('tbl_members') }),
            el('th', { scope: 'col', text: t('users_table_actions') })
          )),
          tbody
        )
      ));
    }
  } else if (teamsBox) {
    teamsBox.hidden = true;
  }
}

function applyDashboardPanelOrder() {
  const panelsBox = document.getElementById('wpDashboardPanels');
  if (!panelsBox) return;
  const order = loadDashboardPanelOrder();
  const panelById = new Map();
  document.querySelectorAll('[data-wp-dash-panel]').forEach((c) => { panelById.set(c.dataset.wpDashPanel, c); });
  const frag = document.createDocumentFragment();
  for (const pid of order) {
    const c = panelById.get(pid);
    if (c) frag.appendChild(c);
  }
  // Append any not in saved order at the end.
  document.querySelectorAll('[data-wp-dash-panel]').forEach((c) => {
    if (!order.includes(c.dataset.wpDashPanel)) frag.appendChild(c);
  });
  panelsBox.appendChild(frag);
  updateOrderBadges();
}

function updateOrderBadges() {
  let n = 0;
  document.querySelectorAll('[data-wp-dash-panel]').forEach((c) => {
    if (c.hidden) return;
    n++;
    const b = c.querySelector('.wp-dash-order-badge');
    if (b) b.textContent = String(n);
  });
}

function openTeamModal(team = null) {
  const form = document.getElementById('wpTeamModalForm');
  const title = document.getElementById('wpTeamModalTitle');
  if (!form || !title) return;
  form.reset();
  if (team && team.id) {
    title.textContent = uiLang === 'hi' ? `टीम संपादित करें: ${team.code}` : `Edit Team: ${team.code}`;
    form.elements.id.value = String(team.id);
    form.elements.name.value = team.name || '';
    form.elements.classId.value = team.class_id || 'class12';
    form.elements.subjectId.value = team.subject_id || 'physics';
    form.elements.tier.value = team.tier || 'board';
    form.elements.maxMembers.value = String(team.max_members ?? 50);
  } else {
    title.textContent = t('teams_modal_title');
    form.elements.id.value = '0';
    form.elements.maxMembers.value = '50';
  }
  openModal('wpTeamModal');
}

function bindTeamsEvents() {
  document.getElementById('wpOpenCreateTeamBtn')?.addEventListener('click', () => openTeamModal(null));
  document.getElementById('wpTeamModalForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api('/api/admin/teams/save', {
        method: 'POST',
        body: {
          id: Number(fd.get('id') || 0),
          name: String(fd.get('name') || ''),
          classId: String(fd.get('classId') || 'class12'),
          subjectId: String(fd.get('subjectId') || 'physics'),
          tier: String(fd.get('tier') || 'board'),
          maxMembers: Number(fd.get('maxMembers') || 50),
        },
      });
      closeModal('wpTeamModal');
      toast('Team saved.', 'ok');
      loadDashboard();
    } catch (err) { toast(err.message, 'error'); }
  });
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
