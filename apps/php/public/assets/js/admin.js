(() => {
  'use strict';

  const SECTION_TITLES = {
    dashboard: 'Dashboard',
    chapters: 'Chapters & Notes CMS',
    mcqs: 'MCQ Bank & Bulk Tagger',
    media: 'Media & Ebooks Manager',
    feeds: 'Feeds & Notices',
    teams: 'Teams & Batches',
    users: 'Users & Role Builder',
    reports: 'Reports & Moderation',
    appearance: 'Appearance & Feature Flags',
    tools: 'Tools & Backup',
    settings: 'Settings',
  };

  let authToken = null;
  let currentUser = null;
  let allowedTabs = [];
  let currentCaps = [];
  let allRoles = [];
  let allCapabilities = [];
  let loadedMcqs = [];
  let activeTab = 'dashboard';

  function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = String(v);
      else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v === true ? '' : String(v));
    }
    for (const c of children) {
      if (c === null || c === undefined || c === false) continue;
      node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return node;
  }

  function clear(node) {
    if (!node) return;
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function setStatus(msg, type = '') {
    const n = document.getElementById('wpStatus');
    if (!n) return;
    n.textContent = msg;
    n.className = 'wp-status' + (type ? ` is-${type}` : '');
  }

  async function api(path, opts = {}) {
    const headers = Object.assign({}, opts.headers || {});
    if (!(opts.body instanceof FormData)) headers['Content-Type'] = 'application/json';
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    const res = await fetch(path, {
      method: opts.method || 'GET',
      headers,
      body: opts.body ? (opts.body instanceof FormData ? opts.body : JSON.stringify(opts.body)) : undefined,
    });
    const data = await res.json().catch(() => ({ ok: false, error: 'Invalid JSON response.' }));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  function switchTab(tab) {
    if (!allowedTabs.includes(tab)) return;
    activeTab = tab;
    document.getElementById('wpSectionTitle').textContent = SECTION_TITLES[tab] || tab;
    document.querySelectorAll('[data-wp-nav]').forEach((b) => b.classList.toggle('is-active', b.dataset.wpNav === tab));
    document.querySelectorAll('[data-wp-panel]').forEach((p) => { p.hidden = p.dataset.wpPanel !== tab; });
    document.getElementById('wpSidebar')?.classList.remove('is-open');

    if (tab === 'dashboard') loadDashboard();
    else if (tab === 'chapters') loadChapterCms();
    else if (tab === 'mcqs') loadMcqs();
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
    const authBtn = document.getElementById('wpAuthBtn');
    const roleBadge = document.getElementById('wpRoleBadge');

    if (!currentUser || !overview) {
      allowedTabs = [];
      currentCaps = [];
      gate.hidden = false;
      authBtn.textContent = 'Sign In';
      roleBadge.hidden = true;
      document.querySelectorAll('[data-wp-panel]').forEach((p) => { p.hidden = true; });
      document.querySelectorAll('[data-wp-nav]').forEach((b) => { b.hidden = true; });
      return;
    }

    allowedTabs = overview.permissions || ['dashboard'];
    currentCaps = overview.capabilities || [];
    gate.hidden = true;
    authBtn.textContent = 'Log Out';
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
        setStatus('First-run setup required — claim Super Admin.');
        return;
      }
    } catch (err) {
      setStatus(err.message, 'error');
      return;
    }

    if (!authToken) {
      applyAuthUi(null);
      return;
    }
    try {
      const ov = await api('/api/admin/overview');
      renderDashboard(ov);
      applyAuthUi(ov);
      setStatus(`Signed in as ${ov.role}`, 'ok');
    } catch (err) {
      applyAuthUi(null);
      setStatus(err.message, 'error');
    }
  }

  function renderDashboard(ov) {
    const m = ov.metrics || {};
    const grid = document.getElementById('wpGlanceGrid');
    clear(grid);
    for (const [label, val] of [
      ['Total Students', m.users ?? 0],
      ['Active Teachers', m.activeTeachers ?? 0],
      ['Chapters', m.indexedChapters ?? 0],
      ['Today Quiz Attempts', m.todayQuizzes ?? 0],
      ['All Quiz Attempts', m.submittedQuizzes ?? 0],
      ['Pending Reports', m.pendingReports ?? 0],
      ['Active Teams', m.teams ?? 0],
      ['Avg Accuracy', `${m.avgAccuracyPct ?? 0}%`],
    ]) {
      grid.appendChild(el('div', { class: 'wp-card wp-kpi' },
        el('span', { text: label }),
        el('strong', { text: String(val) })
      ));
    }

    const act = document.getElementById('wpRecentActivity');
    clear(act);
    for (const a of (ov.recentActivity || [])) {
      act.appendChild(el('div', { class: 'wp-item' },
        el('span', { text: `${a.action} · ${a.target_type}:${a.target_id}` }),
        el('span', { class: 'wp-badge', text: a.actor_role })
      ));
    }
    if (!(ov.recentActivity || []).length) act.appendChild(el('p', { class: 'wp-muted', text: 'No admin activity yet.' }));

    const pr = document.getElementById('wpPendingReports');
    clear(pr);
    for (const r of (ov.pendingReports || [])) {
      pr.appendChild(el('div', { class: 'wp-item' },
        el('span', { text: `${r.target_type}: ${r.message}` }),
        el('span', { class: 'wp-badge wp-badge-warn', text: r.subject_id || 'Flagged' })
      ));
    }
    if (!(ov.pendingReports || []).length) pr.appendChild(el('p', { class: 'wp-muted', text: 'No pending reports.' }));

    const teamsBox = document.getElementById('wpTeamsTable');
    if (teamsBox) {
      clear(teamsBox);
      const tbody = el('tbody');
      for (const t of (ov.teams || [])) {
        tbody.appendChild(el('tr', {},
          el('td', { text: t.code }),
          el('td', { text: t.name }),
          el('td', { text: `${t.class_id} / ${t.subject_id}` }),
          el('td', { text: String(t.member_count ?? 0) })
        ));
      }
      teamsBox.appendChild(el('div', { class: 'wp-table-wrap' },
        el('table', { class: 'wp-table' },
          el('thead', {}, el('tr', {}, el('th', { text: 'Code' }), el('th', { text: 'Team Name' }), el('th', { text: 'Track' }), el('th', { text: 'Members' }))),
          tbody
        )
      ));
    }
  }

  async function loadDashboard() {
    try { renderDashboard(await api('/api/admin/overview')); } catch (err) { setStatus(err.message, 'error'); }
  }

  // ---- Chapters & Notes CMS ----
  async function loadChapterCms() {
    const cls = document.getElementById('cmsClass').value;
    const subj = document.getElementById('cmsSubject').value;
    const chId = Number(document.getElementById('cmsChapterId').value || 1);
    try {
      const data = await api(`/api/admin/content/chapter-full?class=${encodeURIComponent(cls)}&subject=${encodeURIComponent(subj)}&chapterId=${chId}`);
      const c = data.chapter || {};
      document.getElementById('cmsTitleEn').value = c.titleEnglish || '';
      document.getElementById('cmsTitleHi').value = c.titleHindi || '';
      document.getElementById('cmsOverview').value = c.overview || '';
      document.getElementById('cmsHtml').value = c.fullNotesHtml || '';
      document.getElementById('cmsStatus').value = c.publishStatus === 'draft' ? 'draft' : 'published';
      document.getElementById('cmsPreviewFrame').setAttribute('srcdoc', c.fullNotesHtml || '<p>No HTML notes yet.</p>');
      const tax = await api(`/api/admin/content/taxonomy?subject=${encodeURIComponent(subj)}`);
      document.getElementById('cmsTaxJson').value = JSON.stringify(tax.topics || {}, null, 2);
      setStatus(`Loaded ${data.file}`, 'ok');
    } catch (err) {
      setStatus(err.message, 'error');
    }
  }

  // ---- Bulk MCQ Tagger ----
  async function loadMcqs() {
    const cls = document.getElementById('mcqClass').value;
    const subj = document.getElementById('mcqSubject').value;
    const chId = Number(document.getElementById('mcqChapterId').value || 1);
    const box = document.getElementById('mcqTableBox');
    try {
      const data = await api(`/api/admin/content/chapter-full?class=${encodeURIComponent(cls)}&subject=${encodeURIComponent(subj)}&chapterId=${chId}`);
      loadedMcqs = (data.chapter && Array.isArray(data.chapter.mcqs)) ? data.chapter.mcqs : [];
      clear(box);
      const tbody = el('tbody');
      loadedMcqs.slice(0, 80).forEach((m) => {
        const topicInput = el('input', { type: 'text', value: m.topicId || '', 'data-mcq-topic': m.id });
        const tierSel = el('select', { 'data-mcq-tier': m.id });
        for (const t of ['foundation', 'board', 'neet', 'jee']) {
          const opt = el('option', { value: t, text: t.toUpperCase() });
          if ((m.tier || '') === t || (!m.tier && ((m.level === 'L1' && t === 'foundation') || (m.level === 'L2' && t === 'board') || (m.level === 'L3' && t === 'neet') || (m.level === 'L4' && t === 'jee')))) opt.selected = true;
          tierSel.appendChild(opt);
        }
        tbody.appendChild(el('tr', {},
          el('td', { text: m.id || '' }),
          el('td', { text: String(m.questionEn || m.question || '').slice(0, 90) }),
          el('td', {}, topicInput),
          el('td', {}, tierSel)
        ));
      });
      box.appendChild(el('div', { class: 'wp-table-wrap' },
        el('table', { class: 'wp-table' },
          el('thead', {}, el('tr', {}, el('th', { text: 'MCQ ID' }), el('th', { text: 'Question' }), el('th', { text: 'topicId' }), el('th', { text: 'Tier' }))),
          tbody
        )
      ));
      setStatus(`Loaded ${loadedMcqs.length} MCQs.`, 'ok');
    } catch (err) {
      setStatus(err.message, 'error');
    }
  }

  // ---- Media & Ebooks ----
  async function loadMedia() {
    try {
      const data = await api('/api/admin/media/list');
      const list = document.getElementById('mediaFilesList');
      clear(list);
      for (const f of (data.files || [])) {
        list.appendChild(el('div', { class: 'wp-item' },
          el('span', { text: `${f.name} (${Math.round(f.sizeBytes / 1024)} KB)` }),
          el('a', { class: 'wp-btn wp-btn-sm', href: f.url, target: '_blank', rel: 'noopener noreferrer', text: 'Open' })
        ));
      }
      if (!(data.files || []).length) list.appendChild(el('p', { class: 'wp-muted', text: 'No uploaded files yet.' }));
    } catch (err) {
      setStatus(err.message, 'error');
    }
  }

  // ---- Feeds ----
  async function loadFeeds() {
    try {
      const res = await api('/api/feeds/official?type=notices');
      const box = document.getElementById('wpNoticesList');
      clear(box);
      for (const n of (res.data || [])) {
        box.appendChild(el('div', { class: 'wp-item' },
          el('div', {}, el('strong', { text: n.titleEn || n.titleHi || '' }), el('p', { class: 'wp-muted', text: `${n.issuedDate || ''} · ${n.category || ''} · ${n.circularNo || ''}` }))
        ));
      }
    } catch (err) { setStatus(err.message, 'error'); }
  }

  // ---- Users & Custom Role Builder ----
  async function loadRoles() {
    try {
      const data = await api('/api/admin/roles');
      allRoles = data.roles || [];
      allCapabilities = data.allCapabilities || [];

      const rf = document.getElementById('wpUserRoleFilter');
      const cloneSel = document.getElementById('wpCloneFrom');
      const curFilter = rf.value;
      clear(rf); rf.appendChild(el('option', { value: '', text: 'All Roles' }));
      clear(cloneSel); cloneSel.appendChild(el('option', { value: '', text: '— Custom checkboxes —' }));
      for (const r of allRoles) {
        const o1 = el('option', { value: r.role_key, text: r.display_name });
        if (r.role_key === curFilter) o1.selected = true;
        rf.appendChild(o1);
        cloneSel.appendChild(el('option', { value: r.role_key, text: `Clone: ${r.role_key}` }));
      }

      const capBox = document.getElementById('wpCapCheckboxes');
      clear(capBox);
      for (const cap of allCapabilities) {
        capBox.appendChild(el('label', { class: 'wp-check' },
          el('input', { type: 'checkbox', name: 'cap', value: cap }),
          el('span', { text: cap })
        ));
      }

      const matrix = document.getElementById('wpRolesMatrix');
      clear(matrix);
      for (const r of allRoles) {
        const actions = el('div', { class: 'wp-toolbar' });
        if (currentUser?.role === 'super_admin') {
          actions.appendChild(el('button', {
            type: 'button', class: 'wp-btn wp-btn-sm', text: 'Edit',
            onclick: () => {
              const f = document.getElementById('wpRoleBuilderForm');
              f.elements.roleKey.value = r.role_key;
              f.elements.displayName.value = r.display_name;
              f.elements.cloneFrom.value = '';
              f.querySelectorAll('input[name="cap"]').forEach((cb) => { cb.checked = (r.capabilities || []).includes(cb.value); });
            },
          }));
          if (!r.is_system) {
            actions.appendChild(el('button', {
              type: 'button', class: 'wp-btn wp-btn-sm wp-btn-danger', text: 'Delete',
              onclick: async () => {
                try {
                  await api('/api/admin/roles/delete', { method: 'POST', body: { roleKey: r.role_key } });
                  setStatus(`Deleted custom role ${r.role_key}.`, 'ok');
                  loadRoles(); loadUsers();
                } catch (err) { setStatus(err.message, 'error'); }
              },
            }));
          }
        }
        matrix.appendChild(el('div', { class: 'wp-item' },
          el('div', {},
            el('strong', { text: `${r.display_name} (${r.role_key})` }),
            el('p', { class: 'wp-muted', text: (r.capabilities || []).length ? r.capabilities.join(', ') : 'No admin capabilities' })
          ),
          actions
        ));
      }
    } catch (err) { setStatus(err.message, 'error'); }
  }

  async function loadUsers() {
    const q = document.getElementById('wpUserSearch').value.trim();
    const role = document.getElementById('wpUserRoleFilter').value;
    const qs = new URLSearchParams();
    if (q) qs.set('q', q);
    if (role) qs.set('role', role);
    try {
      const data = await api(`/api/admin/users?${qs.toString()}`);
      const box = document.getElementById('wpUsersTable');
      clear(box);
      const tbody = el('tbody');
      for (const u of (data.users || [])) {
        const sel = el('select', {});
        for (const r of allRoles) {
          const opt = el('option', { value: r.role_key, text: r.role_key });
          if (r.role_key === u.role) opt.selected = true;
          sel.appendChild(opt);
        }
        const acts = el('div', { class: 'wp-toolbar' });
        if (currentUser?.role === 'super_admin') {
          acts.appendChild(el('button', {
            type: 'button', class: 'wp-btn wp-btn-sm', text: 'Role',
            onclick: async () => {
              try {
                await api('/api/admin/users/role', { method: 'POST', body: { userId: u.id, role: sel.value } });
                setStatus(`Updated ${u.email} to ${sel.value}.`, 'ok'); loadUsers();
              } catch (err) { setStatus(err.message, 'error'); }
            },
          }));
          acts.appendChild(el('button', {
            type: 'button', class: 'wp-btn wp-btn-sm wp-btn-danger', text: u.is_banned ? 'Unban' : 'Ban',
            onclick: async () => {
              try {
                await api('/api/admin/users/ban', { method: 'POST', body: { userId: u.id, banned: !u.is_banned } });
                setStatus(u.is_banned ? 'Unbanned.' : 'Banned.', 'ok'); loadUsers();
              } catch (err) { setStatus(err.message, 'error'); }
            },
          }));
        }
        if (currentCaps.includes('manage_users')) {
          acts.appendChild(el('button', {
            type: 'button', class: 'wp-btn wp-btn-sm', text: 'Reset Prog',
            onclick: async () => {
              try {
                await api('/api/admin/users/reset-progress', { method: 'POST', body: { userId: u.id } });
                setStatus(`Reset progress for ${u.email}.`, 'ok');
              } catch (err) { setStatus(err.message, 'error'); }
            },
          }));
        }
        tbody.appendChild(el('tr', {},
          el('td', { text: u.name }),
          el('td', { text: u.email }),
          el('td', { text: u.is_banned ? 'Suspended' : 'Active' }),
          el('td', {}, sel),
          el('td', {}, acts)
        ));
      }
      box.appendChild(el('div', { class: 'wp-table-wrap' },
        el('table', { class: 'wp-table' },
          el('thead', {}, el('tr', {}, el('th', { text: 'Name' }), el('th', { text: 'Email' }), el('th', { text: 'Status' }), el('th', { text: 'Role' }), el('th', { text: 'Actions' }))),
          tbody
        )
      ));
    } catch (err) { setStatus(err.message, 'error'); }
  }

  // ---- Reports ----
  async function loadReports() {
    const st = document.getElementById('wpReportFilter').value;
    try {
      const data = await api(`/api/admin/reports${st ? `?status=${encodeURIComponent(st)}` : ''}`);
      const box = document.getElementById('wpReportsBox');
      clear(box);
      for (const r of (data.reports || [])) {
        const btns = el('div', { class: 'wp-toolbar' });
        for (const ns of ['approved', 'resolved', 'rejected']) {
          btns.appendChild(el('button', {
            type: 'button', class: 'wp-btn wp-btn-sm', text: ns,
            onclick: async () => {
              try {
                await api('/api/admin/reports/resolve', { method: 'POST', body: { reportId: r.id, status: ns } });
                loadReports();
              } catch (err) { setStatus(err.message, 'error'); }
            },
          }));
        }
        box.appendChild(el('div', { class: 'wp-card wp-stack' },
          el('span', { class: 'wp-badge', text: `${r.target_type} · ${r.status}` }),
          el('p', { text: r.message }),
          r.status === 'pending' ? btns : null
        ));
      }
      if (!(data.reports || []).length) box.appendChild(el('div', { class: 'wp-card wp-muted', text: 'No reports found.' }));
    } catch (err) { setStatus(err.message, 'error'); }
  }

  // ---- Settings & Feature Flags ----
  async function loadSettings() {
    try {
      const data = await api('/api/admin/settings');
      const s = data.settings || {};
      const ff = document.getElementById('wpFlagsForm');
      ff.elements.maintenance_mode.checked = s.maintenance_mode === '1';
      ff.elements.countdown_banner_enabled.checked = s.countdown_banner_enabled !== '0';
      ff.elements.countdown_banner_text.value = s.countdown_banner_text || '';
      ff.elements.guest_access_enabled.checked = s.guest_access_enabled !== '0';
      ff.elements.default_cbt_tier.value = s.default_cbt_tier || 'board';
      ff.elements.default_cbt_count.value = s.default_cbt_count || '15';
      const sf = document.getElementById('wpSettingsForm');
      sf.elements.site_title.value = s.site_title || 'AbhyasOS';
      sf.elements.invite_base_url.value = s.invite_base_url || 'https://abhyasos.pages.dev';
    } catch (err) { setStatus(err.message, 'error'); }
  }

  // ---- Tools & Backup ----
  async function loadTools() {
    try {
      const h = await api('/api/admin/tools/health');
      const hb = document.getElementById('wpHealthTable');
      clear(hb);
      hb.appendChild(el('p', { class: 'wp-muted', text: `PHP ${h.phpVersion} · ${h.dbDriver} · SQLite ${Math.round((h.sqliteSizeBytes || 0) / 1024)} KB` }));
      for (const f of (h.dataFiles || [])) {
        hb.appendChild(el('div', { class: 'wp-item' },
          el('span', { text: f.file }),
          el('span', { class: f.present ? 'wp-badge' : 'wp-badge wp-badge-warn', text: f.present ? 'OK' : 'Missing' })
        ));
      }
      const logs = await api('/api/admin/audit-logs');
      const ab = document.getElementById('wpAuditTable');
      clear(ab);
      const tbody = el('tbody');
      for (const l of (logs.logs || [])) {
        tbody.appendChild(el('tr', {},
          el('td', { text: l.created_at || '' }),
          el('td', { text: `${l.actor_name || l.actor_user_id} (${l.actor_role})` }),
          el('td', { text: l.action }),
          el('td', { text: `${l.target_type}:${l.target_id}` })
        ));
      }
      ab.appendChild(el('div', { class: 'wp-table-wrap' },
        el('table', { class: 'wp-table' },
          el('thead', {}, el('tr', {}, el('th', { text: 'When' }), el('th', { text: 'Actor' }), el('th', { text: 'Action' }), el('th', { text: 'Target' }))),
          tbody
        )
      ));
    } catch (err) { setStatus(err.message, 'error'); }
  }

  // ---- Global Wire-Up ----
  document.getElementById('wpSidebarToggle')?.addEventListener('click', () => {
    const sb = document.getElementById('wpSidebar');
    if (window.innerWidth <= 900) sb.classList.toggle('is-open');
    else sb.classList.toggle('is-collapsed');
  });
  document.getElementById('wpNewBtn')?.addEventListener('click', () => {
    const list = document.getElementById('wpNewList');
    list.hidden = !list.hidden;
  });
  document.querySelectorAll('[data-quick-jump]').forEach((b) => {
    b.addEventListener('click', () => {
      document.getElementById('wpNewList').hidden = true;
      switchTab(b.dataset.quickJump);
    });
  });
  document.querySelectorAll('[data-wp-nav]').forEach((b) => {
    b.addEventListener('click', () => switchTab(b.dataset.wpNav));
  });
  document.getElementById('wpAuthBtn')?.addEventListener('click', () => {
    if (authToken) { authToken = null; currentUser = null; boot(); }
  });

  document.getElementById('wpLoginForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      const res = await api('/api/auth/login', { method: 'POST', body: { email: String(fd.get('email')), password: String(fd.get('password')) } });
      authToken = res.token; currentUser = res.user; await boot();
    } catch (err) { setStatus(err.message, 'error'); }
  });
  document.getElementById('wpSetupForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      const res = await api('/api/auth/claim-admin', {
        method: 'POST',
        body: { name: String(fd.get('name')), email: String(fd.get('email')), password: String(fd.get('password')), setupToken: String(fd.get('setupToken') || '') },
      });
      authToken = res.token; currentUser = res.user; await boot();
    } catch (err) { setStatus(err.message, 'error'); }
  });

  document.getElementById('wpQuickNoticeForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api('/api/admin/feeds/update', {
        method: 'POST',
        body: { type: 'notices', item: { titleEn: String(fd.get('titleEn')), category: String(fd.get('category')), circularNo: String(fd.get('circularNo')), url: String(fd.get('url')), summaryEn: String(fd.get('summaryEn')) } },
      });
      e.target.reset(); setStatus('Notice published.', 'ok'); loadDashboard();
    } catch (err) { setStatus(err.message, 'error'); }
  });

  document.getElementById('cmsLoadBtn')?.addEventListener('click', loadChapterCms);
  document.getElementById('cmsPreviewBtn')?.addEventListener('click', () => {
    document.getElementById('cmsPreviewFrame').setAttribute('srcdoc', document.getElementById('cmsHtml').value || '');
  });
  document.getElementById('cmsSaveForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api('/api/admin/content/chapter-notes', {
        method: 'POST',
        body: {
          class: document.getElementById('cmsClass').value,
          subject: document.getElementById('cmsSubject').value,
          chapterId: Number(document.getElementById('cmsChapterId').value || 1),
          titleEnglish: document.getElementById('cmsTitleEn').value,
          titleHindi: document.getElementById('cmsTitleHi').value,
          overview: document.getElementById('cmsOverview').value,
          fullNotesHtml: document.getElementById('cmsHtml').value,
          status: document.getElementById('cmsStatus').value,
        },
      });
      setStatus('Chapter saved safely.', 'ok');
    } catch (err) { setStatus(err.message, 'error'); }
  });
  document.getElementById('cmsSaveTaxBtn')?.addEventListener('click', async () => {
    try {
      const topics = JSON.parse(document.getElementById('cmsTaxJson').value || '{}');
      await api('/api/admin/content/taxonomy', { method: 'POST', body: { subject: document.getElementById('cmsSubject').value, topics } });
      setStatus('Taxonomy saved.', 'ok');
    } catch (err) { setStatus(err.message, 'error'); }
  });

  document.getElementById('mcqLoadBtn')?.addEventListener('click', loadMcqs);
  document.getElementById('mcqBulkSaveBtn')?.addEventListener('click', async () => {
    const tags = loadedMcqs.slice(0, 80).map((m) => ({
      mcqId: m.id,
      topicId: document.querySelector(`[data-mcq-topic="${CSS.escape(String(m.id))}"]`)?.value || '',
      tier: document.querySelector(`[data-mcq-tier="${CSS.escape(String(m.id))}"]`)?.value || 'board',
    }));
    try {
      const res = await api('/api/admin/content/mcqs/bulk-tag', {
        method: 'POST',
        body: { class: document.getElementById('mcqClass').value, subject: document.getElementById('mcqSubject').value, chapterId: Number(document.getElementById('mcqChapterId').value || 1), tags },
      });
      setStatus(`Bulk-tagged ${res.updatedCount} MCQs.`, 'ok');
    } catch (err) { setStatus(err.message, 'error'); }
  });

  document.getElementById('mediaUploadForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = document.getElementById('mediaFileInput').files[0];
    if (!f) return;
    const fd = new FormData();
    fd.append('file', f);
    try {
      await api('/api/admin/media/upload', { method: 'POST', body: fd });
      e.target.reset(); setStatus('Media uploaded.', 'ok'); loadMedia();
    } catch (err) { setStatus(err.message, 'error'); }
  });
  document.getElementById('ebookSaveForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api('/api/admin/media/ebook', {
        method: 'POST',
        body: { subjectId: String(fd.get('subjectId')), ch: Number(fd.get('ch')), titleEn: String(fd.get('titleEn')), urlEn: String(fd.get('urlEn')), urlHi: String(fd.get('urlHi')) },
      });
      e.target.reset(); setStatus('Ebook entry saved.', 'ok');
    } catch (err) { setStatus(err.message, 'error'); }
  });

  document.getElementById('wpUserFilterBtn')?.addEventListener('click', loadUsers);
  document.getElementById('wpRoleBuilderForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const caps = Array.from(e.target.querySelectorAll('input[name="cap"]:checked')).map((c) => c.value);
    try {
      await api('/api/admin/roles/save', {
        method: 'POST',
        body: { roleKey: String(fd.get('roleKey')), displayName: String(fd.get('displayName')), cloneFrom: String(fd.get('cloneFrom') || ''), capabilities: caps },
      });
      e.target.reset(); setStatus('Role saved to role_permissions.', 'ok'); loadRoles(); loadUsers();
    } catch (err) { setStatus(err.message, 'error'); }
  });
  document.getElementById('wpReportLoadBtn')?.addEventListener('click', loadReports);

  document.getElementById('wpFlagsForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    try {
      await api('/api/admin/settings', {
        method: 'POST',
        body: {
          settings: {
            maintenance_mode: f.elements.maintenance_mode.checked ? '1' : '0',
            countdown_banner_enabled: f.elements.countdown_banner_enabled.checked ? '1' : '0',
            countdown_banner_text: f.elements.countdown_banner_text.value,
            guest_access_enabled: f.elements.guest_access_enabled.checked ? '1' : '0',
            default_cbt_tier: f.elements.default_cbt_tier.value,
            default_cbt_count: f.elements.default_cbt_count.value,
          },
        },
      });
      setStatus('Feature flags saved.', 'ok');
    } catch (err) { setStatus(err.message, 'error'); }
  });

  document.getElementById('wpSettingsForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    try {
      await api('/api/admin/settings', { method: 'POST', body: { settings: { site_title: f.elements.site_title.value, invite_base_url: f.elements.invite_base_url.value } } });
      setStatus('Settings saved.', 'ok');
    } catch (err) { setStatus(err.message, 'error'); }
  });

  document.getElementById('wpExportBtn')?.addEventListener('click', async () => {
    try {
      const res = await fetch('/api/admin/tools/export', { headers: { Authorization: `Bearer ${authToken}` } });
      if (!res.ok) throw new Error(`Export failed (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'abhyasos-backup.json';
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
      setStatus('Backup downloaded.', 'ok');
    } catch (err) { setStatus(err.message, 'error'); }
  });

  boot();
})();
