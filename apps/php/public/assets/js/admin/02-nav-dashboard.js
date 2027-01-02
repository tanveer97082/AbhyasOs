// Synced 4-tab mobile Admin category map (matches Android Home | Users | Content | System)
const ADMIN_BBAR_CATEGORIES = {
  home: ['dashboard', 'search'],
  users: ['users', 'teams', 'access-reviews', 'reports', 'my-reports', 'report-submission'],
  content: ['mcqs', 'chapters', 'mcq-qa-report', 'media', 'feeds', 'bilingual-report', 'import-provenance', 'builder'],
  system: ['settings', 'appearance', 'security', 'tools', 'ai', 'theme-tokens', 'theme-layout', 'theme-presets', 'theme-css'],
};

function syncAdminBottomBar(tab) {
  let activeCat = 'home';
  for (const [cat, tabs] of Object.entries(ADMIN_BBAR_CATEGORIES)) {
    if (tabs.includes(tab)) { activeCat = cat; break; }
  }
  document.querySelectorAll('[data-wp-bbar]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.wpBbar === activeCat);
  });
}

// ---- Lazy-loaded admin chunks (route splitting of the old monolithic admin.js) ----
// admin-core.js loads immediately on the admin panel; every other panel is
// lazy-imported behind its feature button via dynamic import(). Chunk URLs are
// resolved relative to admin-core.js itself so dev (source files) and prod
// (dist/ bundles with cache-busting query) both work without inline script tags.
const ADMIN_CHUNK_FILES = {
  chapters: 'admin-chapters.js',
  mcqs: 'admin-mcq.js',
  media: 'admin-media-users.js',
  feeds: 'admin-media-users.js',
  users: 'admin-media-users.js',
  search: 'admin-media-users.js',
  reports: 'admin-reports-tools.js',
  'my-reports': 'admin-reports-tools.js',
  'report-submission': 'admin-reports-tools.js',
  appearance: 'admin-reports-tools.js',
  settings: 'admin-reports-tools.js',
  security: 'admin-security.js',
  tools: 'admin-reports-tools.js',
  'bilingual-report': 'admin-reports-tools.js',
  'import-provenance': 'admin-import.js',
  builder: 'admin-builder.js',
  ai: 'admin-ai.js',
  'theme-tokens': 'admin-theme-tokens.js',
  'theme-layout': 'admin-theme-layout.js',
  'theme-presets': 'admin-theme-presets.js',
  'theme-css': 'admin-theme-css.js',
  'access-reviews': 'admin-security.js',
  'mcq-qa-report': 'admin-reports-tools.js',
};

function adminChunkBase() {
  const script = document.currentScript;
  const src = script && script.src ? String(script.src) : '';
  if (!src) return { dir: '/assets/js/', query: '' };
  const [base, query] = src.split('?');
  return { dir: base.slice(0, base.lastIndexOf('/') + 1), query: query ? '?' + query : '' };
}
const { dir: ADMIN_CHUNK_DIR, query: ADMIN_CHUNK_QUERY } = adminChunkBase();

const chunkLoadPromises = {};
const loadedChunks = new Set();

async function loadAdminChunk(tab) {
  const file = ADMIN_CHUNK_FILES[tab];
  if (!file) return false;
  if (loadedChunks.has(tab)) return true;
  const url = ADMIN_CHUNK_DIR + file + ADMIN_CHUNK_QUERY;
  if (chunkLoadPromises[url]) return chunkLoadPromises[url];
  const p = import(url)
    .then(() => { loadedChunks.add(tab); return true; })
    .catch((err) => {
      console.warn('[Admin] failed to load chunk:', file, err);
      return false;
    });
  chunkLoadPromises[url] = p;
  return p;
}

// Open a lazy panel: run `fn` (the panel loader), surfacing a friendly error if
// its chunk failed to load. `fn` is invoked inside try/catch because its
// module-level functions only exist after the chunk has been imported.
function openPanel(label, fn) {
  if (typeof fn !== 'function') return;
  try { fn(); } catch (err) {
    // Chunk load failure (loadAdminChunk above already returned false) or the
    // panel's module functions are not defined — surface it as one toast.
    toast(label + ' module failed to load: ' + err.message, 'error');
  }
}

// ---- Navigation ----
async function switchTab(tab) {
  if (!allowedTabs.includes(tab)) return;
  activeTab = tab;
  const titles = SECTION_TITLES;
  const sectionEl = document.getElementById('wpSectionTitle');
  const breadcrumbEl = document.getElementById('wpBreadcrumbLeaf');
  if (sectionEl) sectionEl.textContent = titles[tab] || tab;
  if (breadcrumbEl) breadcrumbEl.textContent = titles[tab] || tab;
  document.querySelectorAll('[data-wp-nav]').forEach((b) => b.classList.toggle('is-active', b.dataset.wpNav === tab));
  document.querySelectorAll('[data-wp-panel]').forEach((p) => { p.hidden = p.dataset.wpPanel !== tab; });
  syncAdminBottomBar(tab);
  setMobileDrawer(false);
  applyAdminLang();

  const chunkOk = await loadAdminChunk(tab);

  if (tab === 'dashboard') loadDashboard();
  else if (tab === 'search') {
    setTimeout(() => document.getElementById('wpSearchInput')?.focus(), 40);
    if (typeof initSearchPanel === 'function') initSearchPanel();
  }
  else if (tab === 'chapters') openPanel('Chapters', () => syncSubjectAndChapters('cms', loadChapterCms));
  else if (tab === 'mcqs') openPanel('MCQs', () => syncSubjectAndChapters('mcq', loadMcqs));
  else if (tab === 'media') openPanel('Media', loadMedia);
  else if (tab === 'feeds') openPanel('Feeds', loadFeeds);
  else if (tab === 'teams') loadDashboard();
  else if (tab === 'users') { openPanel('Roles', loadRoles); openPanel('Users', loadUsers); }
  else if (tab === 'access-reviews') openPanel('Access Reviews', loadAccessReviews);
  else if (tab === 'reports') openPanel('Reports', loadReports);
  else if (tab === 'my-reports') openPanel('My Reports', () => loadMyReports('all'));
  else if (tab === 'appearance' || tab === 'settings') openPanel('Settings', loadSettings);
  else if (tab === 'ai') openPanel('AI Console', loadAiConsole);
  else if (tab === 'tools') openPanel('Tools', loadTools);
  else if (tab === 'bilingual-report') openPanel('Bilingual Report', loadContentBilingualReport);
  else if (tab === 'import-provenance') openPanel('Import', loadImportProvenance);
  else if (tab === 'security') openPanel('Security', loadSecurity);
  else if (tab === 'mcq-qa-report') openPanel('MCQ QA Report', loadContentMcqQaReport);
  else if (tab === 'builder') openPanel('Page Builder', window.initBuilder);
  else if (tab === 'theme-tokens') openPanel('Design Tokens', initThemeTokens);
  else if (tab === 'theme-layout') openPanel('Theme Layout', initThemeLayout);
  else if (tab === 'theme-presets') openPanel('Theme Presets', window.initPresets);
  else if (tab === 'theme-css') openPanel('Custom CSS', initThemeCss);
}

function applyAuthUi(overview = null) {
  const gate = document.getElementById('wpAuthGate');
  const authLabel = document.getElementById('wpAuthBtnLabel');
  const roleBadge = document.getElementById('wpRoleBadge');
  const newMenu = document.getElementById('wpNewMenu');
  const dict = ADMIN_I18N.en;

  if (!currentUser || !overview) {
    allowedTabs = [];
    currentCaps = [];
    gate.hidden = false;
    authLabel.textContent = dict.signIn;
    document.getElementById('wpAuthBtn')?.classList.remove('is-signed-in');
    roleBadge.hidden = true;
    if (newMenu) newMenu.hidden = true;
    const wpBbar = document.getElementById('wpBottomBar');
    if (wpBbar) wpBbar.hidden = true;
    if (typeof updateAdminTopAlerts === 'function') updateAdminTopAlerts(null);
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
  document.getElementById('wpAuthBtn')?.classList.add('is-signed-in');
  roleBadge.hidden = false;
  roleBadge.textContent = overview.role;
  if (typeof updateAdminTopAlerts === 'function') updateAdminTopAlerts(overview);
  if (newMenu) {
    const hasQuick = ['chapters', 'mcqs', 'feeds', 'teams'].some((t) => allowedTabs.includes(t));
    newMenu.hidden = !hasQuick;
  }
  const wpBbarShow = document.getElementById('wpBottomBar');
  if (wpBbarShow) wpBbarShow.hidden = false;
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

function updateAdminTopAlerts(ov) {
  const m = (ov && ov.metrics) || {};
  const repCount = Number(m.pendingContentReports || 0);
  const bugCount = Number(m.reportedCommunity || 0);
  const notifCount = Array.isArray(ov && ov.recentActivity) ? Math.min(ov.recentActivity.length, 9) : 0;
  const total = repCount + bugCount;
  const badge = document.getElementById('wpAlertsBadge');
  if (badge) {
    badge.textContent = String(total);
    badge.hidden = total <= 0;
  }
  const cNotif = document.getElementById('wpAlertCountNotifs');
  if (cNotif) {
    cNotif.textContent = String(notifCount);
    cNotif.classList.toggle('is-warn', notifCount > 0);
  }
  const cBug = document.getElementById('wpAlertCountBugs');
  if (cBug) {
    cBug.textContent = String(bugCount);
    cBug.classList.toggle('is-warn', bugCount > 0);
  }
  const cRep = document.getElementById('wpAlertCountReports');
  if (cRep) {
    cRep.textContent = String(repCount);
    cRep.classList.toggle('is-warn', repCount > 0);
  }
}

// ---- 1. Dashboard ----
function renderDashboard(ov) {
  updateAdminTopAlerts(ov);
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

  // 7-Day Quiz Activity chart
  const trendBox = document.getElementById('wpQuizTrendChart');
  const trendBadge = document.getElementById('wpTrendTotalBadge');
  if (trendBox) {
    clear(trendBox);
    const days = Array.isArray(ov.charts?.dailyQuizzes) ? ov.charts.dailyQuizzes : [];
    const total7 = days.reduce((sum, d) => sum + Number(d.count || 0), 0);
    if (trendBadge) trendBadge.textContent = `${total7} ${total7 === 1 ? 'test' : 'tests'}`;
    if (!days.length) {
      trendBox.appendChild(renderEmpty('No chart data yet', 'Completed student quizzes will populate this 7-day trend.'));
    } else {
      const maxVal = Math.max(1, ...days.map((d) => Number(d.count || 0)));
      const chart = el('div', { class: 'wp-bar-chart' });
      for (const d of days) {
        const cnt = Number(d.count || 0);
        const pct = Math.max(cnt > 0 ? 10 : 4, Math.round((cnt / maxVal) * 100));
        const fill = el('div', {
          class: 'wp-bar-fill',
          style: `height:${pct}%;${cnt === 0 ? 'opacity:0.25;' : ''}`,
          title: `${d.date}: ${cnt} tests${d.avgAcc ? ` (${d.avgAcc}% avg)` : ''}`,
        });
        chart.appendChild(el('div', { class: 'wp-bar-col' },
          el('span', { class: 'wp-bar-val', text: String(cnt) }),
          el('div', { class: 'wp-bar-track' }, fill),
          el('span', { class: 'wp-bar-lbl', text: String(d.label || '').slice(0, 3) })
        ));
      }
      trendBox.appendChild(chart);
    }
  }

  // Users by Role horizontal bar breakdown
  const roleBox = document.getElementById('wpRoleBreakdown');
  if (roleBox) {
    clear(roleBox);
    const roleMap = ov.charts?.usersByRole || m.usersByRole || {};
    const entries = Object.entries(roleMap).sort((a, b) => Number(b[1]) - Number(a[1]));
    const maxUsers = Math.max(1, ...entries.map(([, c]) => Number(c || 0)));
    if (!entries.length) {
      roleBox.appendChild(renderEmpty('No users yet', 'Registered accounts will break down by role here.'));
    } else {
      for (const [roleKey, cntRaw] of entries) {
        const cnt = Number(cntRaw || 0);
        const pct = Math.max(4, Math.round((cnt / maxUsers) * 100));
        const isAdm = roleKey.includes('admin');
        const isMentor = roleKey === 'mentor' || roleKey === 'teacher';
        roleBox.appendChild(el('div', { class: 'wp-role-row' },
          el('span', { class: 'wp-role-name', text: roleKey.replace(/_/g, ' ') }),
          el('div', { class: 'wp-role-track' },
            el('div', {
              class: `wp-role-fill${isAdm ? ' is-admin' : isMentor ? ' is-mentor' : ''}`,
              style: `width:${pct}%;`,
            })
          ),
          el('span', { class: 'wp-role-count', text: String(cnt) })
        ));
      }
    }
  }

  // Live Student Activity stream (quizzes + community posts)
  const stuAct = document.getElementById('wpStudentActivity');
  if (stuAct) {
    clear(stuAct);
    const items = Array.isArray(ov.studentActivity) ? ov.studentActivity : [];
    for (const item of items) {
      const isQuiz = item.kind === 'quiz';
      stuAct.appendChild(el('div', { class: 'wp-item' },
        el('span', { class: `wp-activity-kind ${isQuiz ? 'is-quiz' : 'is-community'}`, text: isQuiz ? 'CBT' : 'Doubt' }),
        el('div', { class: 'wp-item-main' },
          el('span', { class: 'wp-item-title', text: `${item.user || 'Student'} — ${item.summary || ''}` }),
          el('span', { class: 'wp-muted', text: item.ts || '' })
        )
      ));
    }
    if (!items.length) stuAct.appendChild(renderEmpty('Quiet right now', 'Student quiz attempts and community doubts will stream here.'));
  }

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
    title.textContent = `Edit Team: ${team.code}`;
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
    grid.appendChild(renderErrorEmpty('Failed to load dashboard', err.message, loadDashboard));
    toast(err.message, 'error');
  }
}
