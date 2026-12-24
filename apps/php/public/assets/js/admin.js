(() => {
  'use strict';

  const SECTION_TITLES = {
    dashboard: 'Dashboard',
    chapters: 'Chapters & Notes',
    mcqs: 'MCQ Bank & Tagger',
    media: 'Media & Ebooks',
    feeds: 'Feeds & Notices',
    teams: 'Teams & Batches',
    users: 'Users & Roles',
    reports: 'Reports & Moderation',
    appearance: 'Appearance & Flags',
    tools: 'Tools & Backup',
    settings: 'Settings',
  };

  const CAP_DESC = {
    manage_options: 'Site settings, flags, backups & audit logs',
    edit_chapters: 'Create and edit chapter notes, taxonomy & media',
    publish_chapters: 'Publish or unpublish chapters to learners',
    manage_mcqs: 'Edit MCQs, options, topics & difficulty tiers',
    manage_users: 'View users, reset progress & temporary passwords',
    moderate_reports: 'Review and resolve flagged questions & mistakes',
    manage_teams: 'Manage group batches and team test cohorts',
    view_analytics: 'Access system metrics and health diagnostics',
  };

  const TIER_LIST = ['foundation', 'board', 'neet', 'jee'];
  const TIER_LABELS = { foundation: 'Foundation', board: 'Board', neet: 'NEET', jee: 'JEE' };
  const TIER_LAYER = { foundation: 1, board: 2, neet: 3, jee: 4 };
  const TIER_LEVEL = { foundation: 'L1', board: 'L2', neet: 'L3', jee: 'L4' };

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const ICONS = {
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    alert: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
    edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>',
    key: '<path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>',
    save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>',
    external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
  };

  const SECTION_TITLES_HI = {
    dashboard: 'डैशबोर्ड',
    chapters: 'अध्याय और नोट्स',
    mcqs: 'MCQ बैंक और टैगर',
    media: 'मीडिया और ईबुक',
    feeds: 'फ़ीड्स और सूचनाएँ',
    teams: 'टीम्स और बैच',
    users: 'यूज़र्स और रोल्स',
    reports: 'रिपोर्ट और मॉडरेशन',
    appearance: 'फ़ीचर फ्लैग्स',
    tools: 'टूल्स और बैकअप',
    settings: 'सेटिंग्स',
  };

  // In-memory state (login persists via HttpOnly PHP session cookie; zero tokens in web storage)
  let authToken = null;
  let csrfToken = null;
  let currentUser = null;
  let allowedTabs = [];
  let currentCaps = [];
  let allRoles = [];
  let allCapabilities = [];
  let activeTab = 'dashboard';
  let uiLang = 'en';
  try { uiLang = localStorage.getItem('abhyas_lang') === 'hi' ? 'hi' : 'en'; } catch { /* ignore */ }

  // Catalog state for cascading Class -> Subject -> Chapter selectors
  const subjectsCache = {};
  let cmsChaptersList = [];
  let mcqChaptersList = [];
  let cmsActiveLang = 'hi';
  let cmsPreviewMode = 'katex';
  let cmsChapterObj = null;
  let previewTimer = null;

  // MCQ editor state
  let mcqChapterObj = null;
  let loadedMcqs = [];
  let mcqTopicsList = [];
  let mcqTierFilter = '';
  let mcqSearchQuery = '';
  let mcqPage = 1;
  const MCQ_PER_PAGE = 10;
  const mcqSelectedIds = new Set();

  // Users pagination & filter state
  let allUsersLoaded = [];
  let userRoleFilter = '';
  let userStatusFilter = '';
  let userPage = 1;
  const USERS_PER_PAGE = 12;
  let userSearchTimer = null;

  // Modal state
  let confirmCallback = null;
  let lastFocusedEl = null;

  // ---- Safe DOM Helpers ----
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
      node.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
    }
    return node;
  }

  function svgIcon(name, sizeClass = 'wp-svg wp-svg-sm') {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', sizeClass);
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.8');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    const raw = ICONS[name] || ICONS.alert;
    const parser = new DOMParser();
    const doc = parser.parseFromString(`<svg xmlns="${SVG_NS}">${raw}</svg>`, 'image/svg+xml');
    Array.from(doc.documentElement.childNodes).forEach((n) => svg.appendChild(document.importNode(n, true)));
    return svg;
  }

  function clear(node) {
    if (!node) return;
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  // ---- Toast Notifications ----
  function toast(msg, type = 'info') {
    const sr = document.getElementById('wpStatus');
    if (sr) sr.textContent = msg;

    const region = document.getElementById('wpToastRegion');
    if (!region) return;
    const iconName = type === 'ok' ? 'check' : type === 'error' ? 'alert' : 'alert';
    const closeBtn = el('button', { type: 'button', class: 'wp-toast-close', 'aria-label': 'Dismiss' }, svgIcon('x', 'wp-svg wp-svg-sm'));
    const card = el(
      'div',
      { class: `wp-toast${type === 'ok' ? ' is-ok' : type === 'error' ? ' is-error' : ''}`, role: 'status' },
      svgIcon(iconName, 'wp-svg wp-svg-sm'),
      el('div', { class: 'wp-toast-msg', text: msg }),
      closeBtn
    );
    const remove = () => {
      card.classList.remove('is-open');
      setTimeout(() => card.remove(), 220);
    };
    closeBtn.addEventListener('click', remove);
    region.appendChild(card);
    requestAnimationFrame(() => card.classList.add('is-open'));
    setTimeout(remove, type === 'error' ? 6800 : 4200);
  }

  function setStatus(msg, type = '') {
    toast(msg, type || 'info');
  }

  // ---- Skeletons & Empty States ----
  function renderSkeletonRows(container, count = 5) {
    clear(container);
    const wrap = el('div', { class: 'wp-stack' });
    for (let i = 0; i < count; i++) wrap.appendChild(el('div', { class: 'wp-skel wp-skel-row' }));
    container.appendChild(wrap);
  }

  function renderSkeletonCards(container, count = 3) {
    clear(container);
    const wrap = el('div', { class: 'wp-stack' });
    for (let i = 0; i < count; i++) wrap.appendChild(el('div', { class: 'wp-skel wp-skel-card' }));
    container.appendChild(wrap);
  }

  function renderEmpty(title, desc, actionNode = null) {
    return el('div', { class: 'wp-empty' }, el('strong', { text: title }), el('span', { text: desc }), actionNode);
  }

  function renderPagination(container, page, total, perPage, onPage) {
    clear(container);
    if (total <= 0) return;
    const totalPages = Math.max(1, Math.ceil(total / perPage));
    const start = (page - 1) * perPage + 1;
    const end = Math.min(total, page * perPage);
    const info = el('span', { class: 'wp-tabular', text: `Showing ${start}–${end} of ${total}` });
    const btns = el('div', { class: 'wp-page-btns' });

    const addBtn = (label, target, disabled, active) => {
      btns.appendChild(el('button', {
        type: 'button',
        class: `wp-page-btn${active ? ' is-active' : ''}`,
        text: label,
        disabled,
        onclick: () => onPage(target),
      }));
    };

    addBtn('Prev', page - 1, page <= 1, false);
    const from = Math.max(1, page - 2);
    const to = Math.min(totalPages, from + 4);
    for (let p = from; p <= to; p++) addBtn(String(p), p, false, p === page);
    addBtn('Next', page + 1, page >= totalPages, false);

    container.appendChild(info);
    container.appendChild(btns);
  }

  // ---- Modals ----
  function openModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    lastFocusedEl = document.activeElement;
    modal.hidden = false;
    const firstInput = modal.querySelector('input:not([type="hidden"]), select, textarea, button:not(.wp-modal-close)');
    if (firstInput) setTimeout(() => firstInput.focus(), 20);
  }

  function closeModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.hidden = true;
    if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
      lastFocusedEl.focus();
      lastFocusedEl = null;
    }
  }

  function askConfirm(title, message, okLabel, onConfirm) {
    document.getElementById('wpConfirmTitle').textContent = title;
    document.getElementById('wpConfirmBody').textContent = message;
    const okBtn = document.getElementById('wpConfirmOkBtn');
    okBtn.textContent = okLabel || 'Confirm';
    confirmCallback = onConfirm;
    openModal('wpConfirmModal');
  }

  // ---- Mobile Drawer Helpers ----
  function setMobileDrawer(open) {
    const sb = document.getElementById('wpSidebar');
    const bd = document.getElementById('wpSidebarBackdrop');
    const toggle = document.getElementById('wpSidebarToggle');
    sb?.classList.toggle('is-open', open);
    toggle?.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (bd) {
      if (open) {
        bd.hidden = false;
        requestAnimationFrame(() => bd.classList.add('is-visible'));
      } else {
        bd.classList.remove('is-visible');
        setTimeout(() => { bd.hidden = true; }, 200);
      }
    }
  }

  // ---- API Wrapper (Persistent PHP Session Cookie + CSRF) ----
  async function api(path, opts = {}) {
    const method = (opts.method || 'GET').toUpperCase();
    const headers = Object.assign({ 'X-Requested-With': 'XMLHttpRequest' }, opts.headers || {});
    if (!(opts.body instanceof FormData)) headers['Content-Type'] = 'application/json';
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    if (csrfToken && !['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      headers['X-CSRF-Token'] = csrfToken;
    }
    const res = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers,
      body: opts.body ? (opts.body instanceof FormData ? opts.body : JSON.stringify(opts.body)) : undefined,
    });
    const data = await res.json().catch(() => ({ ok: false, error: 'Invalid JSON response.' }));
    if (data && typeof data.csrfToken === 'string' && data.csrfToken) {
      csrfToken = data.csrfToken;
    }
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  function applyAdminLang() {
    const titles = uiLang === 'hi' ? SECTION_TITLES_HI : SECTION_TITLES;
    document.getElementById('wpLangToggle').textContent = uiLang === 'hi' ? 'हिं → EN' : 'EN → हिं';
    document.getElementById('wpSectionTitle').textContent = titles[activeTab] || activeTab;
    document.getElementById('wpBreadcrumbLeaf').textContent = titles[activeTab] || activeTab;
    document.querySelectorAll('[data-wp-nav]').forEach((b) => {
      const lbl = b.querySelector('.wp-menu-label');
      if (lbl && titles[b.dataset.wpNav]) lbl.textContent = titles[b.dataset.wpNav];
    });
  }

  // ---- Catalog Cascading Dropdowns (Class -> Subject -> Chapter) ----
  async function fetchSubjectsForClass(classId) {
    if (subjectsCache[classId]) return subjectsCache[classId];
    try {
      const data = await api(`/api/subjects?class=${encodeURIComponent(classId)}`);
      const list = Array.isArray(data.subjects) ? data.subjects : [];
      subjectsCache[classId] = list;
      return list;
    } catch {
      return [];
    }
  }

  function baseSubjectKey(subjectId) {
    return String(subjectId || 'physics')
      .toLowerCase()
      .replace(/(bseb|cb)?(6|7|8|9|10|11|12)$/, '');
  }

  function renderChapterOptions(selectEl, chapters, filterText, preferredId) {
    clear(selectEl);
    const q = String(filterText || '').trim().toLowerCase();
    const matches = chapters.filter((ch) => {
      if (!q) return true;
      return String(ch.i).includes(q)
        || String(ch.e || '').toLowerCase().includes(q)
        || String(ch.h || '').toLowerCase().includes(q);
    });
    if (!matches.length) {
      selectEl.appendChild(el('option', { value: '1', text: 'No matching chapters' }));
      return;
    }
    let foundPreferred = false;
    for (const ch of matches) {
      const title = ch.e || ch.h || `Chapter ${ch.i}`;
      const opt = el('option', { value: String(ch.i), text: `Ch ${ch.i}: ${title}` });
      if (String(ch.i) === String(preferredId)) {
        opt.selected = true;
        foundPreferred = true;
      }
      selectEl.appendChild(opt);
    }
    if (!foundPreferred && selectEl.options.length > 0) selectEl.options[0].selected = true;
  }

  async function syncSubjectAndChapters(prefix, autoLoadFn) {
    const clsEl = document.getElementById(`${prefix}Class`);
    const subjEl = document.getElementById(`${prefix}Subject`);
    const chSel = document.getElementById(`${prefix}ChapterSelect`);
    const chHidden = document.getElementById(`${prefix}ChapterId`);
    const searchEl = document.getElementById(`${prefix}ChapterSearch`);
    if (!clsEl || !subjEl || !chSel) return;

    const list = await fetchSubjectsForClass(clsEl.value);
    const prevSubj = subjEl.value;
    if (list.length) {
      clear(subjEl);
      let matched = false;
      for (const s of list) {
        const label = s.e || s.i;
        const opt = el('option', { value: s.i, text: label });
        if (s.i === prevSubj) { opt.selected = true; matched = true; }
        subjEl.appendChild(opt);
      }
      if (!matched) subjEl.options[0].selected = true;
    }

    const activeEntry = list.find((s) => s.i === subjEl.value) || list[0];
    const chapters = activeEntry && Array.isArray(activeEntry.c) ? activeEntry.c : [{ i: 1, e: 'Chapter 1' }];
    if (prefix === 'cms') cmsChaptersList = chapters;
    else mcqChaptersList = chapters;

    renderChapterOptions(chSel, chapters, searchEl?.value || '', chHidden?.value || '1');
    if (chHidden) chHidden.value = chSel.value || '1';
    if (autoLoadFn) autoLoadFn();
  }

  function updateChaptersForSubject(prefix) {
    const clsEl = document.getElementById(`${prefix}Class`);
    const subjEl = document.getElementById(`${prefix}Subject`);
    const chSel = document.getElementById(`${prefix}ChapterSelect`);
    const chHidden = document.getElementById(`${prefix}ChapterId`);
    const searchEl = document.getElementById(`${prefix}ChapterSearch`);
    const list = subjectsCache[clsEl?.value] || [];
    const entry = list.find((s) => s.i === subjEl?.value);
    const chapters = entry && Array.isArray(entry.c) ? entry.c : [{ i: 1, e: 'Chapter 1' }];
    if (prefix === 'cms') cmsChaptersList = chapters;
    else mcqChaptersList = chapters;
    renderChapterOptions(chSel, chapters, searchEl?.value || '', '1');
    if (chHidden) chHidden.value = chSel?.value || '1';
  }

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
    try { renderDashboard(await api('/api/admin/overview')); } catch (err) { toast(err.message, 'error'); }
  }

  // ---- 2. Chapters & Notes CMS (Rich Toolbar + Side-by-Side Sandboxed Preview) ----
  function activeCmsTextarea() {
    return document.getElementById(cmsActiveLang === 'en' ? 'cmsHtmlEn' : 'cmsHtml');
  }

  function buildPreviewSrcdoc(html) {
    const safeBody = String(html || '').trim() || '<p style="color:#64748b">Start writing HTML notes on the left to preview them here.</p>';
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
      body{margin:0;padding:18px 20px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:14.5px;line-height:1.65;color:#0f172a;background:#fff}
      h1,h2,h3{line-height:1.3;margin:1.1em 0 .45em;color:#0f172a}
      h2{font-size:19px;border-bottom:1px solid #e2e8f0;padding-bottom:6px}
      h3{font-size:16px}
      p{margin:.55em 0}
      ul,ol{padding-left:22px;margin:.5em 0}
      table{width:100%;border-collapse:collapse;margin:.8em 0;font-size:13.5px}
      th,td{border:1px solid #cbd5e1;padding:7px 10px;text-align:left}
      th{background:#f1f5f9;font-weight:600}
      code,.formula-box{font-family:ui-monospace,Consolas,monospace;background:#f1f5f9;padding:2px 6px;border-radius:4px;font-size:13px}
      .formula-box{display:block;padding:10px 14px;margin:.7em 0;border:1px solid #cbd5e1;border-radius:6px;background:#f8fafc}
      .callout-box{padding:10px 14px;margin:.7em 0;border:1px solid #bfdbfe;background:#eff6ff;border-radius:6px}
      img{max-width:100%;height:auto;border-radius:6px;margin:.5em 0}
      a{color:#2271b1}
    </style></head><body>${safeBody}</body></html>`;
  }

  // Allowlist HTML sanitizer for safe KaTeX DOM rendering (strips scripts, handlers, iframes, unsafe URLs)
  function sanitizeHtmlToFragment(rawHtml) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(String(rawHtml || ''), 'text/html');
    const ALLOWED_TAGS = new Set([
      'H1', 'H2', 'H3', 'H4', 'P', 'BR', 'HR', 'STRONG', 'B', 'EM', 'I', 'U', 'SUB', 'SUP',
      'UL', 'OL', 'LI', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD', 'DIV', 'SPAN', 'CODE',
      'PRE', 'BLOCKQUOTE', 'FIGURE', 'FIGCAPTION', 'IMG', 'A',
    ]);
    const ALLOWED_ATTRS = new Set(['class', 'href', 'src', 'alt', 'title', 'loading', 'colspan', 'rowspan', 'target', 'rel']);

    function cleanNode(srcNode) {
      if (srcNode.nodeType === Node.TEXT_NODE) return document.createTextNode(srcNode.textContent || '');
      if (srcNode.nodeType !== Node.ELEMENT_NODE) return null;
      const tag = srcNode.tagName.toUpperCase();
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'IFRAME' || tag === 'OBJECT' || tag === 'EMBED') return null;

      const target = ALLOWED_TAGS.has(tag) ? document.createElement(tag.toLowerCase()) : document.createDocumentFragment();
      if (target.nodeType === Node.ELEMENT_NODE) {
        for (const attr of Array.from(srcNode.attributes)) {
          const name = attr.name.toLowerCase();
          if (!ALLOWED_ATTRS.has(name) || name.startsWith('on')) continue;
          const val = attr.value.trim();
          if ((name === 'href' || name === 'src') && !/^(https?:\/\/|\/uploads\/)/i.test(val)) continue;
          target.setAttribute(name, val);
        }
        if (tag === 'A') {
          target.setAttribute('rel', 'noopener noreferrer');
          target.setAttribute('target', '_blank');
        }
      }
      for (const child of Array.from(srcNode.childNodes)) {
        const cleaned = cleanNode(child);
        if (cleaned) target.appendChild(cleaned);
      }
      return target;
    }

    const frag = document.createDocumentFragment();
    for (const child of Array.from(doc.body.childNodes)) {
      const cleaned = cleanNode(child);
      if (cleaned) frag.appendChild(cleaned);
    }
    return frag;
  }

  function renderKatexPreview(html) {
    const box = document.getElementById('cmsKatexPreview');
    if (!box) return;
    clear(box);
    const trimmed = String(html || '').trim();
    if (!trimmed) {
      box.appendChild(el('p', { class: 'wp-muted', text: 'Start writing HTML or LaTeX ($...$, $$...$$) on the left to preview rendered math here.' }));
      return;
    }
    box.appendChild(sanitizeHtmlToFragment(trimmed));
    if (typeof window.renderMathInElement === 'function') {
      try {
        window.renderMathInElement(box, {
          delimiters: [
            { left: '$$', right: '$$', display: true },
            { left: '$', right: '$', display: false },
            { left: '\\(', right: '\\)', display: false },
            { left: '\\[', right: '\\]', display: true },
          ],
          throwOnError: false,
          trust: false,
        });
      } catch { /* ignore malformed draft LaTeX */ }
    }
  }

  function updateCmsPreview(immediate = false) {
    const ta = activeCmsTextarea();
    const wc = document.getElementById('cmsWordCount');
    if (wc && ta) wc.textContent = `${ta.value.length.toLocaleString()} chars`;
    const run = () => {
      const katexBox = document.getElementById('cmsKatexPreview');
      const frame = document.getElementById('cmsPreviewFrame');
      if (!ta) return;
      if (cmsPreviewMode === 'sandbox') {
        if (katexBox) katexBox.hidden = true;
        if (frame) { frame.hidden = false; frame.setAttribute('srcdoc', buildPreviewSrcdoc(ta.value)); }
      } else {
        if (frame) frame.hidden = true;
        if (katexBox) katexBox.hidden = false;
        renderKatexPreview(ta.value);
      }
    };
    if (immediate) { clearTimeout(previewTimer); run(); return; }
    clearTimeout(previewTimer);
    previewTimer = setTimeout(run, 180);
  }

  function insertIntoEditor(before, after = '', placeholder = '') {
    const ta = activeCmsTextarea();
    if (!ta) return;
    const start = ta.selectionStart ?? ta.value.length;
    const end = ta.selectionEnd ?? ta.value.length;
    const selected = ta.value.slice(start, end) || placeholder;
    const inserted = `${before}${selected}${after}`;
    ta.value = ta.value.slice(0, start) + inserted + ta.value.slice(end);
    ta.focus();
    ta.setSelectionRange(start + before.length, start + before.length + selected.length);
    updateCmsPreview(true);
  }

  function handleRteAction(action) {
    if (action === 'bold') insertIntoEditor('<strong>', '</strong>', 'bold text');
    else if (action === 'italic') insertIntoEditor('<em>', '</em>', 'italic text');
    else if (action === 'h2') insertIntoEditor('\n<h2>', '</h2>\n', 'Section Heading');
    else if (action === 'h3') insertIntoEditor('\n<h3>', '</h3>\n', 'Subheading');
    else if (action === 'formula') insertIntoEditor('\n<div class="formula-box">', '</div>\n', 'F = (1 / 4πε₀) · (q₁q₂ / r²)');
    else if (action === 'callout') insertIntoEditor('\n<div class="callout-box"><strong>Key Point:</strong> ', '</div>\n', 'Important concept to remember for Board & NEET/JEE.');
    else if (action === 'ul') insertIntoEditor('\n<ul>\n  <li>', '</li>\n  <li>Second point</li>\n</ul>\n', 'First point');
    else if (action === 'table') insertIntoEditor('\n<table>\n  <thead><tr><th>Quantity</th><th>SI Unit</th><th>Dimension</th></tr></thead>\n  <tbody>\n    <tr><td>', '</td><td>N/C</td><td>[MLT⁻³A⁻¹]</td></tr>\n  </tbody>\n</table>\n', 'Electric Field');
    else if (action === 'link') insertIntoEditor('<a href="https://example.com" target="_blank" rel="noopener noreferrer">', '</a>', 'Reference link');
    else if (action === 'image') openImageInsertModal();
  }

  async function openImageInsertModal() {
    document.getElementById('wpImgUrl').value = '';
    document.getElementById('wpImgAlt').value = '';
    const lib = document.getElementById('wpImgLibrary');
    clear(lib);
    lib.appendChild(el('p', { class: 'wp-muted', text: 'Loading uploaded media...' }));
    openModal('wpImageModal');
    try {
      const data = await api('/api/admin/media/list');
      clear(lib);
      const imgs = (data.files || []).filter((f) => /\.(png|jpe?g|webp)$/i.test(f.name));
      if (!imgs.length) {
        lib.appendChild(el('p', { class: 'wp-muted', text: 'No uploaded images yet. Upload diagrams in Media & Ebooks.' }));
        return;
      }
      for (const f of imgs) {
        lib.appendChild(el('button', {
          type: 'button',
          class: 'wp-img-choice',
          onclick: () => {
            document.getElementById('wpImgUrl').value = f.url;
            if (!document.getElementById('wpImgAlt').value) {
              document.getElementById('wpImgAlt').value = f.name.replace(/\.[^.]+$/, '').replace(/_/g, ' ');
            }
          },
        },
          el('img', { src: f.url, alt: f.name, loading: 'lazy' }),
          el('span', { text: f.name.slice(0, 18) })
        ));
      }
    } catch {
      clear(lib);
      lib.appendChild(el('p', { class: 'wp-muted', text: 'Could not load media library.' }));
    }
  }

  async function loadChapterCms() {
    const cls = document.getElementById('cmsClass').value;
    const subj = document.getElementById('cmsSubject').value;
    const chId = Number(document.getElementById('cmsChapterSelect').value || document.getElementById('cmsChapterId').value || 1);
    document.getElementById('cmsChapterId').value = String(chId);
    const meta = document.getElementById('cmsChapterMeta');
    if (meta) meta.textContent = 'Loading chapter...';

    try {
      const data = await api(`/api/admin/content/chapter-full?class=${encodeURIComponent(cls)}&subject=${encodeURIComponent(subj)}&chapterId=${chId}`);
      cmsChapterObj = data.chapter || {};
      document.getElementById('cmsTitleEn').value = cmsChapterObj.titleEnglish || '';
      document.getElementById('cmsTitleHi').value = cmsChapterObj.titleHindi || '';
      document.getElementById('cmsOverview').value = cmsChapterObj.overview || '';
      document.getElementById('cmsHtml').value = cmsChapterObj.fullNotesHtml || '';
      document.getElementById('cmsHtmlEn').value = cmsChapterObj.fullNotesHtmlEn || '';
      document.getElementById('cmsStatus').value = cmsChapterObj.publishStatus === 'draft' ? 'draft' : 'published';
      if (meta) meta.textContent = `${data.file} · ${(cmsChapterObj.mcqs || []).length} MCQs`;
      updateCmsPreview(true);

      const taxKey = baseSubjectKey(subj);
      const tax = await api(`/api/admin/content/taxonomy?subject=${encodeURIComponent(taxKey)}`);
      document.getElementById('cmsTaxJson').value = JSON.stringify(tax.topics || {}, null, 2);
      toast(`Loaded ${data.file}`, 'ok');
    } catch (err) {
      if (meta) meta.textContent = '';
      toast(err.message, 'error');
    }
  }

  // ---- 3. Visual MCQ Card Editor ----
  function resolveMcqTier(m) {
    if (TIER_LIST.includes(String(m.tier || '').toLowerCase())) return String(m.tier).toLowerCase();
    if (m.level === 'L1') return 'foundation';
    if (m.level === 'L2') return 'board';
    if (m.level === 'L3') return 'neet';
    if (m.level === 'L4') return 'jee';
    return 'board';
  }

  function extractTopicsForChapter(taxTopics, chId) {
    const out = [];
    const chList = taxTopics && (taxTopics[String(chId)] || taxTopics[chId]);
    if (!Array.isArray(chList)) return out;
    for (const t of chList) {
      if (!t || !t.id) continue;
      out.push({ id: String(t.id), label: `${t.code ? t.code + ' ' : ''}${t.titleEn || t.titleHi || t.id}` });
      if (Array.isArray(t.subTopics)) {
        for (const st of t.subTopics) {
          if (st && st.id) {
            out.push({ id: String(st.id), label: `  ↳ ${st.code ? st.code + ' ' : ''}${st.titleEn || st.titleHi || st.id}` });
          }
        }
      }
    }
    return out;
  }

  function populateTopicSelect(selectEl, currentVal, includeEmpty = true) {
    clear(selectEl);
    if (includeEmpty) selectEl.appendChild(el('option', { value: '', text: '— Unassigned topic —' }));
    let found = !currentVal;
    for (const t of mcqTopicsList) {
      const opt = el('option', { value: t.id, text: t.label });
      if (t.id === currentVal) { opt.selected = true; found = true; }
      selectEl.appendChild(opt);
    }
    if (!found && currentVal) {
      const custom = el('option', { value: currentVal, text: `${currentVal} (custom)` });
      custom.selected = true;
      selectEl.appendChild(custom);
    }
  }

  function filteredMcqs() {
    const q = mcqSearchQuery.trim().toLowerCase();
    return loadedMcqs.filter((m) => {
      if (mcqTierFilter && resolveMcqTier(m) !== mcqTierFilter) return false;
      if (!q) return true;
      return String(m.id || '').toLowerCase().includes(q)
        || String(m.question || '').toLowerCase().includes(q)
        || String(m.questionEn || '').toLowerCase().includes(q)
        || (m.options || []).some((o) => String(o).toLowerCase().includes(q))
        || (m.optionsEn || []).some((o) => String(o).toLowerCase().includes(q));
    });
  }

  function updateBulkBar() {
    const bar = document.getElementById('mcqBulkBar');
    const count = document.getElementById('mcqSelectedCount');
    if (!bar || !count) return;
    if (mcqSelectedIds.size > 0) {
      bar.hidden = false;
      count.textContent = `${mcqSelectedIds.size} selected`;
    } else {
      bar.hidden = true;
    }
    const selTopic = document.getElementById('mcqBulkTopicSel');
    if (selTopic && selTopic.options.length <= 1 && mcqTopicsList.length) {
      populateTopicSelect(selTopic, '', true);
      if (selTopic.options[0]) selTopic.options[0].textContent = 'Apply topicId...';
    }
  }

  async function saveSingleChapterObject(successMsg) {
    if (!mcqChapterObj) {
      toast('Load a chapter first.', 'error');
      return;
    }
    const cls = document.getElementById('mcqClass').value;
    const subj = document.getElementById('mcqSubject').value;
    const chId = Number(document.getElementById('mcqChapterSelect').value || document.getElementById('mcqChapterId').value || 1);
    mcqChapterObj.mcqs = loadedMcqs;
    await api('/api/admin/content/chapter', {
      method: 'POST',
      body: { class: cls, subject: subj, chapterId: chId, chapter: mcqChapterObj },
    });
    toast(successMsg || 'Chapter MCQs saved.', 'ok');
  }

  function renderMcqCards() {
    const box = document.getElementById('mcqCardsBox');
    const pag = document.getElementById('mcqPagination');
    clear(box);

    const list = filteredMcqs();
    if (!list.length) {
      box.appendChild(renderEmpty('No MCQs match your filter', 'Try clearing the search query, selecting another tier, or loading a different chapter.'));
      clear(pag);
      updateBulkBar();
      return;
    }

    const totalPages = Math.max(1, Math.ceil(list.length / MCQ_PER_PAGE));
    if (mcqPage > totalPages) mcqPage = totalPages;
    const slice = list.slice((mcqPage - 1) * MCQ_PER_PAGE, mcqPage * MCQ_PER_PAGE);

    const pageCb = document.getElementById('mcqSelectPage');
    if (pageCb) pageCb.checked = slice.length > 0 && slice.every((m) => mcqSelectedIds.has(m.id));

    slice.forEach((m) => {
      const mId = String(m.id || '');
      if (!Array.isArray(m.options)) m.options = ['', '', '', ''];
      if (!Array.isArray(m.optionsEn)) m.optionsEn = ['', '', '', ''];
      while (m.options.length < 4) m.options.push('');
      while (m.optionsEn.length < 4) m.optionsEn.push('');
      if (typeof m.correctIndex !== 'number') m.correctIndex = Number(m.correct ?? 0) || 0;
      const curTier = resolveMcqTier(m);

      const card = el('article', { class: `wp-mcq-card${mcqSelectedIds.has(mId) ? ' is-selected' : ''}` });

      const selCb = el('input', {
        type: 'checkbox',
        checked: mcqSelectedIds.has(mId),
        'aria-label': `Select ${mId}`,
        onchange: (e) => {
          if (e.target.checked) mcqSelectedIds.add(mId);
          else mcqSelectedIds.delete(mId);
          card.classList.toggle('is-selected', e.target.checked);
          updateBulkBar();
        },
      });

      const tierWrap = el('div', { class: 'wp-tier-pills', role: 'group', 'aria-label': `Tier for ${mId}` });
      for (const t of TIER_LIST) {
        const pill = el('button', {
          type: 'button',
          class: `wp-tier-pill${curTier === t ? ' is-active' : ''}`,
          'data-tier': t,
          text: TIER_LABELS[t],
          onclick: () => {
            m.tier = t;
            m.layer = TIER_LAYER[t];
            m.level = TIER_LEVEL[t];
            tierWrap.querySelectorAll('.wp-tier-pill').forEach((b) => b.classList.toggle('is-active', b.dataset.tier === t));
          },
        });
        tierWrap.appendChild(pill);
      }

      const head = el('div', { class: 'wp-mcq-head' },
        el('div', { class: 'wp-toolbar' },
          el('label', { class: 'wp-check' }, selCb, el('span', { class: 'wp-mcq-id', text: mId })),
          m.year ? el('span', { class: 'wp-mcq-meta', text: `· ${m.year}` }) : null
        ),
        tierWrap
      );

      const qHi = el('textarea', { rows: '2', placeholder: 'प्रश्न (हिंदी)...' });
      qHi.value = m.question || '';
      qHi.addEventListener('input', () => { m.question = qHi.value; });

      const qEn = el('textarea', { rows: '2', placeholder: 'Question (English)...' });
      qEn.value = m.questionEn || '';
      qEn.addEventListener('input', () => { m.questionEn = qEn.value; });

      const optsHiCol = el('div', { class: 'wp-opt-col' }, el('span', { class: 'wp-opt-col-head', text: 'Options (Hindi)' }));
      const optsEnCol = el('div', { class: 'wp-opt-col' }, el('span', { class: 'wp-opt-col-head', text: 'Options (English)' }));
      const hiRows = [];
      const enRows = [];
      ['A', 'B', 'C', 'D'].forEach((letter, idx) => {
        const makeRow = (langKey, arr, rowList, placeholder) => {
          const radio = el('input', {
            type: 'radio',
            name: `correct-${langKey}-${mId}`,
            checked: m.correctIndex === idx,
            'aria-label': `Mark ${letter} (${langKey}) correct for ${mId}`,
          });
          const optText = el('input', { type: 'text', placeholder });
          optText.value = arr[idx] || '';
          optText.addEventListener('input', () => { arr[idx] = optText.value; });
          const row = el('div', { class: `wp-opt-row${m.correctIndex === idx ? ' is-correct' : ''}` },
            radio,
            el('span', { class: 'wp-opt-letter', text: letter }),
            optText
          );
          radio.addEventListener('change', () => {
            m.correctIndex = idx;
            hiRows.forEach((r, rIdx) => {
              r.classList.toggle('is-correct', rIdx === idx);
              const rb = r.querySelector('input[type="radio"]');
              if (rb) rb.checked = rIdx === idx;
            });
            enRows.forEach((r, rIdx) => {
              r.classList.toggle('is-correct', rIdx === idx);
              const rb = r.querySelector('input[type="radio"]');
              if (rb) rb.checked = rIdx === idx;
            });
          });
          rowList.push(row);
          return row;
        };
        optsHiCol.appendChild(makeRow('hi', m.options, hiRows, `विकल्प ${letter}`));
        optsEnCol.appendChild(makeRow('en', m.optionsEn, enRows, `Option ${letter}`));
      });
      const optsGrid = el('div', { class: 'wp-bilingual-opts' }, optsHiCol, optsEnCol);

      const expHi = el('textarea', { rows: '2', placeholder: 'व्याख्या (हिंदी)...' });
      expHi.value = m.explanation || '';
      expHi.addEventListener('input', () => { m.explanation = expHi.value; });

      const expEn = el('textarea', { rows: '2', placeholder: 'Explanation (English)...' });
      expEn.value = m.explanationEn || '';
      expEn.addEventListener('input', () => { m.explanationEn = expEn.value; });

      const topicSel = el('select', { 'aria-label': `topicId for ${mId}` });
      populateTopicSelect(topicSel, m.topicId || '', true);
      topicSel.addEventListener('change', () => { m.topicId = topicSel.value; });

      const delBtn = el('button', {
        type: 'button',
        class: 'wp-btn wp-btn-sm wp-btn-danger',
        onclick: () => askConfirm(
          `Delete MCQ ${mId}?`,
          'This removes the question from the chapter JSON immediately after confirmation.',
          'Delete MCQ',
          async () => {
            loadedMcqs = loadedMcqs.filter((item) => item !== m);
            mcqSelectedIds.delete(mId);
            renderMcqCards();
            try { await saveSingleChapterObject(`Deleted ${mId} from chapter.`); }
            catch (err) { toast(err.message, 'error'); }
          }
        ),
      }, svgIcon('trash', 'wp-svg wp-svg-xs'), 'Delete');

      const saveBtn = el('button', {
        type: 'button',
        class: 'wp-btn wp-btn-sm wp-btn-primary',
        onclick: async () => {
          saveBtn.disabled = true;
          try {
            await saveSingleChapterObject(`Saved ${mId} in chapter JSON.`);
          } catch (err) {
            toast(err.message, 'error');
          } finally {
            saveBtn.disabled = false;
          }
        },
      }, svgIcon('save', 'wp-svg wp-svg-xs'), 'Save MCQ');

      card.appendChild(head);
      card.appendChild(el('div', { class: 'wp-grid-2' },
        el('label', { class: 'wp-field' }, el('span', { text: 'Question (Hindi)' }), qHi),
        el('label', { class: 'wp-field' }, el('span', { text: 'Question (English)' }), qEn)
      ));
      card.appendChild(el('div', { class: 'wp-field' },
        el('span', { text: 'Bilingual Options A–D (select radio for correct answer — synced across HI & EN)' }),
        optsGrid
      ));
      card.appendChild(el('div', { class: 'wp-grid-2' },
        el('label', { class: 'wp-field' }, el('span', { text: 'Explanation (Hindi)' }), expHi),
        el('label', { class: 'wp-field' }, el('span', { text: 'Explanation (English)' }), expEn)
      ));
      card.appendChild(el('div', { class: 'wp-mcq-foot' },
        el('label', { class: 'wp-field wp-mcq-topic-wrap' }, el('span', { text: 'Topic (topicId)' }), topicSel),
        el('div', { class: 'wp-toolbar' }, delBtn, saveBtn)
      ));
      box.appendChild(card);
    });

    renderPagination(pag, mcqPage, list.length, MCQ_PER_PAGE, (p) => {
      mcqPage = p;
      renderMcqCards();
      document.getElementById('mcqCardsBox')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    updateBulkBar();
  }

  async function loadMcqs() {
    const cls = document.getElementById('mcqClass').value;
    const subj = document.getElementById('mcqSubject').value;
    const chId = Number(document.getElementById('mcqChapterSelect').value || document.getElementById('mcqChapterId').value || 1);
    document.getElementById('mcqChapterId').value = String(chId);
    const box = document.getElementById('mcqCardsBox');
    renderSkeletonCards(box, 3);
    mcqSelectedIds.clear();
    mcqPage = 1;

    try {
      const [data, tax] = await Promise.all([
        api(`/api/admin/content/chapter-full?class=${encodeURIComponent(cls)}&subject=${encodeURIComponent(subj)}&chapterId=${chId}`),
        api(`/api/admin/content/taxonomy?subject=${encodeURIComponent(baseSubjectKey(subj))}`).catch(() => ({ topics: {} })),
      ]);
      mcqChapterObj = data.chapter || {};
      loadedMcqs = Array.isArray(mcqChapterObj.mcqs) ? mcqChapterObj.mcqs : [];
      mcqTopicsList = extractTopicsForChapter(tax.topics || {}, chId);
      const bulkTopic = document.getElementById('mcqBulkTopicSel');
      if (bulkTopic) {
        populateTopicSelect(bulkTopic, '', true);
        if (bulkTopic.options[0]) bulkTopic.options[0].textContent = 'Apply topicId...';
      }
      renderMcqCards();
      toast(`Loaded ${loadedMcqs.length} MCQs.`, 'ok');
    } catch (err) {
      clear(box);
      box.appendChild(renderEmpty('Could not load MCQs', err.message));
      toast(err.message, 'error');
    }
  }

  // ---- 4. Media & Ebooks ----
  async function loadMedia() {
    const list = document.getElementById('mediaFilesList');
    renderSkeletonRows(list, 3);
    try {
      const data = await api('/api/admin/media/list');
      clear(list);
      for (const f of (data.files || [])) {
        list.appendChild(el('div', { class: 'wp-item' },
          el('div', { class: 'wp-toolbar' },
            svgIcon('file', 'wp-svg wp-svg-sm'),
            el('div', { class: 'wp-item-main' },
              el('span', { class: 'wp-item-title', text: f.name }),
              el('span', { class: 'wp-muted wp-tabular', text: `${Math.round(f.sizeBytes / 1024)} KB · ${f.modifiedAt || ''}` })
            )
          ),
          el('a', { class: 'wp-btn wp-btn-sm', href: f.url, target: '_blank', rel: 'noopener noreferrer' },
            svgIcon('external', 'wp-svg wp-svg-xs'), 'Open'
          )
        ));
      }
      if (!(data.files || []).length) list.appendChild(renderEmpty('No uploaded files yet', 'Upload a PDF or diagram above to reuse it across chapters.'));
    } catch (err) {
      clear(list);
      toast(err.message, 'error');
    }
  }

  // ---- 5. Feeds ----
  async function loadFeeds() {
    const box = document.getElementById('wpNoticesList');
    renderSkeletonRows(box, 4);
    try {
      const res = await api('/api/feeds/official?type=notices');
      clear(box);
      for (const n of (res.data || [])) {
        box.appendChild(el('div', { class: 'wp-item' },
          el('div', { class: 'wp-item-main' },
            el('span', { class: 'wp-item-title', text: n.titleEn || n.titleHi || '' }),
            el('span', { class: 'wp-muted', text: `${n.issuedDate || ''} · ${n.category || ''} · ${n.circularNo || ''}` })
          ),
          n.url ? el('a', { class: 'wp-btn wp-btn-sm', href: n.url, target: '_blank', rel: 'noopener noreferrer' },
            svgIcon('external', 'wp-svg wp-svg-xs'), 'Source'
          ) : null
        ));
      }
      if (!(res.data || []).length) box.appendChild(renderEmpty('No notices published', 'Use Quick Notice on the dashboard to post an update.'));
    } catch (err) {
      clear(box);
      toast(err.message, 'error');
    }
  }

  // ---- 6. Users & Custom Role Builder (with Filter Pills, Pagination & Modals) ----
  function openRoleModal(role = null) {
    const form = document.getElementById('wpRoleBuilderForm');
    const title = document.getElementById('wpRoleModalTitle');
    form.reset();
    const keyInput = form.elements.roleKey;
    if (role) {
      title.textContent = `Edit Role: ${role.display_name}`;
      keyInput.value = role.role_key;
      keyInput.readOnly = true;
      form.elements.displayName.value = role.display_name;
      form.querySelectorAll('input[name="cap"]').forEach((cb) => {
        cb.checked = (role.capabilities || []).includes(cb.value);
      });
    } else {
      title.textContent = 'Create Custom Role';
      keyInput.readOnly = false;
      form.querySelectorAll('input[name="cap"]').forEach((cb) => { cb.checked = false; });
    }
    openModal('wpRoleModal');
  }

  function renderRoleFilterPills() {
    const bar = document.getElementById('wpRoleFilterPills');
    if (!bar) return;
    clear(bar);
    const makePill = (val, label) => el('button', {
      type: 'button',
      class: `wp-filter-pill${userRoleFilter === val ? ' is-active' : ''}`,
      text: label,
      onclick: () => {
        userRoleFilter = val;
        userPage = 1;
        renderRoleFilterPills();
        loadUsers();
      },
    });
    bar.appendChild(makePill('', 'All Roles'));
    for (const r of allRoles) bar.appendChild(makePill(r.role_key, r.display_name));
  }

  async function loadRoles() {
    try {
      const data = await api('/api/admin/roles');
      allRoles = data.roles || [];
      allCapabilities = data.allCapabilities || [];
      renderRoleFilterPills();

      const cloneSel = document.getElementById('wpCloneFrom');
      clear(cloneSel);
      cloneSel.appendChild(el('option', { value: '', text: 'Custom checkboxes below' }));
      for (const r of allRoles) cloneSel.appendChild(el('option', { value: r.role_key, text: `Clone: ${r.display_name}` }));

      const capBox = document.getElementById('wpCapCheckboxes');
      clear(capBox);
      for (const cap of allCapabilities) {
        capBox.appendChild(el('label', { class: 'wp-cap-card' },
          el('input', { type: 'checkbox', name: 'cap', value: cap }),
          el('div', {},
            el('strong', { text: cap }),
            el('small', { text: CAP_DESC[cap] || 'Admin capability' })
          )
        ));
      }

      const matrix = document.getElementById('wpRolesMatrix');
      clear(matrix);
      const tbody = el('tbody');
      for (const r of allRoles) {
        const actions = el('div', { class: 'wp-toolbar' });
        if (currentUser?.role === 'super_admin') {
          actions.appendChild(el('button', {
            type: 'button',
            class: 'wp-btn wp-btn-sm',
            onclick: () => openRoleModal(r),
          }, svgIcon('edit', 'wp-svg wp-svg-xs'), 'Edit'));
          if (!r.is_system) {
            actions.appendChild(el('button', {
              type: 'button',
              class: 'wp-btn wp-btn-sm wp-btn-danger',
              onclick: () => askConfirm(
                `Delete role "${r.display_name}"?`,
                'Users currently assigned to this custom role will be reassigned to student.',
                'Delete Role',
                async () => {
                  try {
                    await api('/api/admin/roles/delete', { method: 'POST', body: { roleKey: r.role_key } });
                    toast(`Deleted custom role ${r.role_key}.`, 'ok');
                    loadRoles();
                    loadUsers();
                  } catch (err) { toast(err.message, 'error'); }
                }
              ),
            }, svgIcon('trash', 'wp-svg wp-svg-xs'), 'Delete'));
          }
        }
        const capsText = (r.capabilities || []).length ? r.capabilities.join(' · ') : 'No admin access';
        tbody.appendChild(el('tr', {},
          el('td', {},
            el('div', { class: 'wp-user-name', text: r.display_name }),
            el('code', { class: 'wp-code wp-muted', text: r.role_key })
          ),
          el('td', {}, el('span', { class: r.is_system ? 'wp-badge wp-badge-neutral' : 'wp-badge', text: r.is_system ? 'System' : 'Custom' })),
          el('td', { class: 'wp-muted', text: capsText }),
          el('td', {}, actions)
        ));
      }
      matrix.appendChild(el('div', { class: 'wp-table-wrap' },
        el('table', { class: 'wp-table' },
          el('thead', {}, el('tr', {},
            el('th', { text: 'Role' }),
            el('th', { text: 'Type' }),
            el('th', { text: 'Capabilities' }),
            el('th', { text: 'Actions' })
          )),
          tbody
        )
      ));
    } catch (err) { toast(err.message, 'error'); }
  }

  function openUserEditModal(u) {
    document.getElementById('wpModalUserId').value = String(u.id);
    document.getElementById('wpUserModalTitle').textContent = u.name || 'Manage User';
    document.getElementById('wpUserModalSub').textContent = u.email || '';
    const sel = document.getElementById('wpModalUserRole');
    clear(sel);
    for (const r of allRoles) {
      const opt = el('option', { value: r.role_key, text: r.display_name });
      if (r.role_key === u.role) opt.selected = true;
      sel.appendChild(opt);
    }
    const banCb = document.getElementById('wpModalUserBanned');
    banCb.checked = !!u.is_banned;
    const reason = document.getElementById('wpModalBanReason');
    reason.value = u.ban_reason || '';
    document.getElementById('wpModalBanReasonWrap').hidden = !banCb.checked;
    openModal('wpUserModal');
  }

  function openPasswordModal(u) {
    document.getElementById('wpPwUserId').value = String(u.id);
    document.getElementById('wpPwModalSub').textContent = `${u.name} (${u.email})`;
    document.getElementById('wpPwInput').value = '';
    openModal('wpPasswordModal');
  }

  function renderUsersPage() {
    const box = document.getElementById('wpUsersTable');
    const pag = document.getElementById('wpUsersPagination');
    clear(box);

    if (!allUsersLoaded.length) {
      box.appendChild(renderEmpty('No users found', 'Try adjusting your search query or role/status filters.'));
      clear(pag);
      return;
    }

    const totalPages = Math.max(1, Math.ceil(allUsersLoaded.length / USERS_PER_PAGE));
    if (userPage > totalPages) userPage = totalPages;
    const slice = allUsersLoaded.slice((userPage - 1) * USERS_PER_PAGE, userPage * USERS_PER_PAGE);

    const tbody = el('tbody');
    for (const u of slice) {
      const initials = String(u.name || 'U').trim().split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase() || 'U';
      const acts = el('div', { class: 'wp-toolbar' });
      if (currentUser?.role === 'super_admin') {
        acts.appendChild(el('button', {
          type: 'button', class: 'wp-btn wp-btn-sm',
          onclick: () => openUserEditModal(u),
        }, svgIcon('edit', 'wp-svg wp-svg-xs'), 'Manage'));
      }
      if (currentCaps.includes('manage_users')) {
        acts.appendChild(el('button', {
          type: 'button', class: 'wp-btn wp-btn-sm',
          title: 'Reset password',
          onclick: () => openPasswordModal(u),
        }, svgIcon('key', 'wp-svg wp-svg-xs'), 'Password'));
        acts.appendChild(el('button', {
          type: 'button', class: 'wp-btn wp-btn-sm wp-btn-danger',
          onclick: () => askConfirm(
            `Reset progress for ${u.name}?`,
            'This clears saved quiz mastery and flashcard mastery for this learner.',
            'Reset Progress',
            async () => {
              try {
                await api('/api/admin/users/reset-progress', { method: 'POST', body: { userId: u.id } });
                toast(`Progress reset for ${u.email}.`, 'ok');
              } catch (err) { toast(err.message, 'error'); }
            }
          ),
        }, 'Reset'));
      }

      tbody.appendChild(el('tr', {},
        el('td', {}, el('div', { class: 'wp-user-cell' },
          el('span', { class: 'wp-avatar', text: initials }),
          el('div', {},
            el('div', { class: 'wp-user-name', text: u.name }),
            el('div', { class: 'wp-user-sub', text: [u.student_class, u.board].filter(Boolean).join(' · ') || 'Portal user' })
          )
        )),
        el('td', { text: u.email }),
        el('td', {}, el('span', { class: u.is_banned ? 'wp-badge wp-badge-danger' : 'wp-badge wp-badge-ok', text: u.is_banned ? 'Suspended' : 'Active' })),
        el('td', {}, el('span', { class: 'wp-badge wp-badge-neutral', text: u.role })),
        el('td', {}, acts)
      ));
    }

    box.appendChild(el('div', { class: 'wp-table-wrap' },
      el('table', { class: 'wp-table' },
        el('thead', {}, el('tr', {},
          el('th', { text: 'User' }),
          el('th', { text: 'Email' }),
          el('th', { text: 'Status' }),
          el('th', { text: 'Role' }),
          el('th', { text: 'Actions' })
        )),
        tbody
      )
    ));
    renderPagination(pag, userPage, allUsersLoaded.length, USERS_PER_PAGE, (p) => {
      userPage = p;
      renderUsersPage();
    });
  }

  async function loadUsers() {
    const q = document.getElementById('wpUserSearch').value.trim();
    const qs = new URLSearchParams();
    if (q) qs.set('q', q);
    if (userRoleFilter) qs.set('role', userRoleFilter);
    if (userStatusFilter !== '') qs.set('banned', userStatusFilter);
    const box = document.getElementById('wpUsersTable');
    renderSkeletonRows(box, 5);
    try {
      const data = await api(`/api/admin/users?${qs.toString()}`);
      allUsersLoaded = data.users || [];
      userPage = 1;
      renderUsersPage();
    } catch (err) {
      clear(box);
      toast(err.message, 'error');
    }
  }

  // ---- 7. Reports ----
  async function loadReports() {
    const st = document.getElementById('wpReportFilter').value;
    const box = document.getElementById('wpReportsBox');
    renderSkeletonCards(box, 2);
    try {
      const data = await api(`/api/admin/reports${st ? `?status=${encodeURIComponent(st)}` : ''}`);
      clear(box);
      for (const r of (data.reports || [])) {
        const badgeClass = r.status === 'pending' ? 'wp-badge wp-badge-warn' : r.status === 'rejected' ? 'wp-badge wp-badge-danger' : 'wp-badge wp-badge-ok';
        const btns = el('div', { class: 'wp-toolbar' });
        for (const ns of ['approved', 'resolved', 'rejected']) {
          btns.appendChild(el('button', {
            type: 'button',
            class: `wp-btn wp-btn-sm${ns === 'resolved' ? ' wp-btn-primary' : ns === 'rejected' ? ' wp-btn-danger' : ''}`,
            text: ns.charAt(0).toUpperCase() + ns.slice(1),
            onclick: async () => {
              try {
                await api('/api/admin/reports/resolve', { method: 'POST', body: { reportId: r.id, status: ns } });
                toast(`Report #${r.id} marked ${ns}.`, 'ok');
                loadReports();
              } catch (err) { toast(err.message, 'error'); }
            },
          }));
        }
        box.appendChild(el('div', { class: 'wp-card wp-stack' },
          el('div', { class: 'wp-row' },
            el('div', { class: 'wp-toolbar' },
              el('span', { class: badgeClass, text: r.status.charAt(0).toUpperCase() + r.status.slice(1) }),
              el('span', { class: 'wp-muted', text: `${r.target_type} · ${r.subject_id || 'general'}${r.reporter_name ? ` · by ${r.reporter_name}` : ''}` })
            ),
            el('span', { class: 'wp-muted wp-tabular', text: r.created_at || '' })
          ),
          el('p', { text: r.message, class: 'wp-item-title' }),
          r.status === 'pending' ? btns : null
        ));
      }
      if (!(data.reports || []).length) box.appendChild(renderEmpty('No reports found', 'Switch status filters to view past moderation items.'));
    } catch (err) {
      clear(box);
      toast(err.message, 'error');
    }
  }

  // ---- 8. Settings & Flags ----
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
    } catch (err) { toast(err.message, 'error'); }
  }

  // ---- 9. Tools & Backup ----
  async function loadTools() {
    const hb = document.getElementById('wpHealthTable');
    const ab = document.getElementById('wpAuditTable');
    renderSkeletonRows(hb, 3);
    renderSkeletonRows(ab, 4);
    try {
      const h = await api('/api/admin/tools/health');
      clear(hb);
      hb.appendChild(el('p', { class: 'wp-muted wp-tabular', text: `PHP ${h.phpVersion} · ${h.dbDriver} · SQLite ${Math.round((h.sqliteSizeBytes || 0) / 1024)} KB` }));
      for (const f of (h.dataFiles || [])) {
        hb.appendChild(el('div', { class: 'wp-item' },
          el('code', { class: 'wp-code', text: f.file }),
          el('span', { class: f.present ? 'wp-badge wp-badge-ok' : 'wp-badge wp-badge-danger', text: f.present ? 'Present' : 'Missing' })
        ));
      }
      const logs = await api('/api/admin/audit-logs');
      clear(ab);
      if (!(logs.logs || []).length) {
        ab.appendChild(renderEmpty('No audit logs yet', 'Actions performed by staff accounts will be recorded here.'));
        return;
      }
      const tbody = el('tbody');
      for (const l of logs.logs) {
        tbody.appendChild(el('tr', {},
          el('td', { class: 'wp-tabular wp-muted', text: l.created_at || '' }),
          el('td', {}, el('span', { text: l.actor_name || String(l.actor_user_id) }), el('span', { class: 'wp-muted', text: ` · ${l.actor_role}` })),
          el('td', {}, el('code', { class: 'wp-code', text: l.action })),
          el('td', { class: 'wp-muted', text: `${l.target_type}:${l.target_id}` })
        ));
      }
      ab.appendChild(el('div', { class: 'wp-table-wrap' },
        el('table', { class: 'wp-table' },
          el('thead', {}, el('tr', {}, el('th', { text: 'When' }), el('th', { text: 'Actor' }), el('th', { text: 'Action' }), el('th', { text: 'Target' }))),
          tbody
        )
      ));
    } catch (err) { toast(err.message, 'error'); }
  }

  // ---- Global Events & Wiring ----
  document.getElementById('wpSidebarToggle')?.addEventListener('click', () => {
    const sb = document.getElementById('wpSidebar');
    if (window.innerWidth <= 900) setMobileDrawer(!sb.classList.contains('is-open'));
    else {
      const collapsed = sb.classList.toggle('is-collapsed');
      document.getElementById('wpSidebarToggle')?.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    }
  });
  document.getElementById('wpSidebarBackdrop')?.addEventListener('click', () => setMobileDrawer(false));

  document.getElementById('wpNewBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const list = document.getElementById('wpNewList');
    const willOpen = list.hidden;
    list.hidden = !willOpen;
    e.currentTarget.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
  });
  document.addEventListener('click', (e) => {
    const menu = document.getElementById('wpNewMenu');
    const list = document.getElementById('wpNewList');
    if (list && !list.hidden && menu && !menu.contains(e.target)) {
      list.hidden = true;
      document.getElementById('wpNewBtn')?.setAttribute('aria-expanded', 'false');
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.wp-modal:not([hidden])').forEach((m) => closeModal(m.id));
      const list = document.getElementById('wpNewList');
      if (list) list.hidden = true;
      setMobileDrawer(false);
    }
  });
  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });
  document.getElementById('wpConfirmOkBtn')?.addEventListener('click', async () => {
    const fn = confirmCallback;
    confirmCallback = null;
    closeModal('wpConfirmModal');
    if (typeof fn === 'function') await fn();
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
  document.getElementById('wpAuthBtn')?.addEventListener('click', async () => {
    if (currentUser || authToken) {
      try { await api('/api/auth/logout', { method: 'POST' }); } catch { /* ignore */ }
      authToken = null; csrfToken = null; currentUser = null;
      applyAuthUi(null);
      toast('Signed out.', 'info');
    }
  });
  document.getElementById('wpLangToggle')?.addEventListener('click', () => {
    uiLang = uiLang === 'en' ? 'hi' : 'en';
    try { localStorage.setItem('abhyas_lang', uiLang); } catch { /* ignore */ }
    applyAdminLang();
    toast(uiLang === 'hi' ? 'भाषा बदली गई: हिंदी' : 'Language switched: English', 'info');
  });
  document.querySelectorAll('[data-preview-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      cmsPreviewMode = btn.dataset.previewMode;
      document.querySelectorAll('[data-preview-mode]').forEach((b) => b.classList.toggle('is-active', b === btn));
      updateCmsPreview(true);
    });
  });

  // Auth forms
  document.getElementById('wpLoginForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      const res = await api('/api/auth/login', { method: 'POST', body: { email: String(fd.get('email')), password: String(fd.get('password')) } });
      authToken = res.token; currentUser = res.user; await boot();
    } catch (err) { toast(err.message, 'error'); }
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
    } catch (err) { toast(err.message, 'error'); }
  });

  // Quick Notice
  document.getElementById('wpQuickNoticeForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api('/api/admin/feeds/update', {
        method: 'POST',
        body: { type: 'notices', item: { titleEn: String(fd.get('titleEn')), category: String(fd.get('category')), circularNo: String(fd.get('circularNo')), url: String(fd.get('url')), summaryEn: String(fd.get('summaryEn')) } },
      });
      e.target.reset();
      toast('Notice published.', 'ok');
      loadDashboard();
    } catch (err) { toast(err.message, 'error'); }
  });

  // Chapters & Notes cascading selectors + Rich Editor
  document.getElementById('cmsClass')?.addEventListener('change', () => syncSubjectAndChapters('cms', loadChapterCms));
  document.getElementById('cmsSubject')?.addEventListener('change', () => { updateChaptersForSubject('cms'); loadChapterCms(); });
  document.getElementById('cmsChapterSearch')?.addEventListener('input', (e) => {
    renderChapterOptions(document.getElementById('cmsChapterSelect'), cmsChaptersList, e.target.value, document.getElementById('cmsChapterSelect').value);
  });
  document.getElementById('cmsChapterSelect')?.addEventListener('change', (e) => {
    document.getElementById('cmsChapterId').value = e.target.value;
    loadChapterCms();
  });
  document.getElementById('cmsLoadBtn')?.addEventListener('click', loadChapterCms);
  document.getElementById('cmsPreviewBtn')?.addEventListener('click', () => updateCmsPreview(true));
  document.getElementById('cmsHtml')?.addEventListener('input', () => updateCmsPreview(false));
  document.getElementById('cmsHtmlEn')?.addEventListener('input', () => updateCmsPreview(false));

  document.querySelectorAll('[data-cms-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      cmsActiveLang = btn.dataset.cmsLang;
      document.querySelectorAll('[data-cms-lang]').forEach((b) => {
        const active = b.dataset.cmsLang === cmsActiveLang;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      document.getElementById('cmsHtml').hidden = cmsActiveLang !== 'hi';
      document.getElementById('cmsHtmlEn').hidden = cmsActiveLang !== 'en';
      updateCmsPreview(true);
    });
  });

  document.querySelectorAll('[data-cms-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.cmsView;
      document.querySelectorAll('[data-cms-view]').forEach((b) => b.classList.toggle('is-active', b.dataset.cmsView === mode));
      const split = document.getElementById('cmsEditorSplit');
      split.classList.remove('is-edit', 'is-split', 'is-preview');
      split.classList.add(`is-${mode}`);
    });
  });

  document.querySelectorAll('[data-rte]').forEach((btn) => {
    btn.addEventListener('click', () => handleRteAction(btn.dataset.rte));
  });

  document.getElementById('wpImageForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const url = document.getElementById('wpImgUrl').value.trim();
    const alt = document.getElementById('wpImgAlt').value.trim();
    if (!url || !/^(https?:\/\/|\/uploads\/)/i.test(url)) {
      toast('Enter a valid https:// or /uploads/ image URL.', 'error');
      return;
    }
    const safeUrl = url.replace(/"/g, '&quot;');
    const safeAlt = alt.replace(/"/g, '&quot;');
    closeModal('wpImageModal');
    insertIntoEditor(`\n<figure><img src="${safeUrl}" alt="${safeAlt}" loading="lazy" /><figcaption>`, '</figcaption></figure>\n', alt || 'Diagram');
  });

  document.getElementById('cmsSaveForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api('/api/admin/content/chapter-notes', {
        method: 'POST',
        body: {
          class: document.getElementById('cmsClass').value,
          subject: document.getElementById('cmsSubject').value,
          chapterId: Number(document.getElementById('cmsChapterSelect').value || document.getElementById('cmsChapterId').value || 1),
          titleEnglish: document.getElementById('cmsTitleEn').value,
          titleHindi: document.getElementById('cmsTitleHi').value,
          overview: document.getElementById('cmsOverview').value,
          fullNotesHtml: document.getElementById('cmsHtml').value,
          fullNotesHtmlEn: document.getElementById('cmsHtmlEn').value,
          status: document.getElementById('cmsStatus').value,
        },
      });
      toast('Chapter notes saved.', 'ok');
    } catch (err) { toast(err.message, 'error'); }
  });

  document.getElementById('cmsFormatTaxBtn')?.addEventListener('click', () => {
    try {
      const parsed = JSON.parse(document.getElementById('cmsTaxJson').value || '{}');
      document.getElementById('cmsTaxJson').value = JSON.stringify(parsed, null, 2);
      toast('Taxonomy JSON is valid and formatted.', 'ok');
    } catch (err) { toast(`Invalid JSON: ${err.message}`, 'error'); }
  });
  document.getElementById('cmsSaveTaxBtn')?.addEventListener('click', async () => {
    try {
      const topics = JSON.parse(document.getElementById('cmsTaxJson').value || '{}');
      await api('/api/admin/content/taxonomy', { method: 'POST', body: { subject: baseSubjectKey(document.getElementById('cmsSubject').value), topics } });
      toast('Taxonomy saved.', 'ok');
    } catch (err) { toast(err.message, 'error'); }
  });

  // MCQ Bank cascading selectors + filters + bulk tools
  document.getElementById('mcqClass')?.addEventListener('change', () => syncSubjectAndChapters('mcq', loadMcqs));
  document.getElementById('mcqSubject')?.addEventListener('change', () => { updateChaptersForSubject('mcq'); loadMcqs(); });
  document.getElementById('mcqChapterSearch')?.addEventListener('input', (e) => {
    renderChapterOptions(document.getElementById('mcqChapterSelect'), mcqChaptersList, e.target.value, document.getElementById('mcqChapterSelect').value);
  });
  document.getElementById('mcqChapterSelect')?.addEventListener('change', (e) => {
    document.getElementById('mcqChapterId').value = e.target.value;
    loadMcqs();
  });
  document.getElementById('mcqLoadBtn')?.addEventListener('click', loadMcqs);
  document.getElementById('mcqSearchInput')?.addEventListener('input', (e) => {
    mcqSearchQuery = e.target.value;
    mcqPage = 1;
    renderMcqCards();
  });
  document.querySelectorAll('#mcqTierFilter [data-tier-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      mcqTierFilter = btn.dataset.tierFilter;
      mcqPage = 1;
      document.querySelectorAll('#mcqTierFilter [data-tier-filter]').forEach((b) => b.classList.toggle('is-active', b === btn));
      renderMcqCards();
    });
  });

  document.getElementById('mcqSelectPage')?.addEventListener('change', (e) => {
    const slice = filteredMcqs().slice((mcqPage - 1) * MCQ_PER_PAGE, mcqPage * MCQ_PER_PAGE);
    slice.forEach((m) => { if (e.target.checked) mcqSelectedIds.add(String(m.id)); else mcqSelectedIds.delete(String(m.id)); });
    renderMcqCards();
  });
  document.getElementById('mcqClearSelBtn')?.addEventListener('click', () => {
    mcqSelectedIds.clear();
    renderMcqCards();
  });
  document.getElementById('mcqApplyBulkBtn')?.addEventListener('click', () => {
    const topic = document.getElementById('mcqBulkTopicSel').value;
    const tier = document.getElementById('mcqBulkTierSel').value;
    if (!topic && !tier) { toast('Choose a topicId or tier to apply.', 'error'); return; }
    let count = 0;
    for (const m of loadedMcqs) {
      if (!mcqSelectedIds.has(String(m.id))) continue;
      if (topic) m.topicId = topic;
      if (tier) {
        m.tier = tier;
        m.layer = TIER_LAYER[tier];
        m.level = TIER_LEVEL[tier];
      }
      count++;
    }
    renderMcqCards();
    toast(`Updated ${count} selected MCQs. Click Save Tags or Save Full Chapter to persist.`, 'ok');
  });

  document.getElementById('mcqBulkSaveBtn')?.addEventListener('click', async () => {
    if (!loadedMcqs.length) { toast('No MCQs loaded.', 'error'); return; }
    const tags = loadedMcqs.slice(0, 200).map((m) => ({ mcqId: m.id, topicId: m.topicId || '', tier: resolveMcqTier(m) }));
    try {
      const res = await api('/api/admin/content/mcqs/bulk-tag', {
        method: 'POST',
        body: {
          class: document.getElementById('mcqClass').value,
          subject: document.getElementById('mcqSubject').value,
          chapterId: Number(document.getElementById('mcqChapterSelect').value || 1),
          tags,
        },
      });
      toast(`Saved tags for ${res.updatedCount} MCQs.`, 'ok');
    } catch (err) { toast(err.message, 'error'); }
  });
  // MCQ Add, Delete, CSV/JSON Export & Import Helpers
  function csvCell(v) {
    const s = String(v ?? '').replace(/\r?\n/g, ' ');
    return `"${s.replace(/"/g, '""')}"`;
  }

  function downloadBlob(content, mime, filename) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
  }

  function parseCsvRows(text) {
    const rows = [];
    let cur = []; let val = ''; let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"' && text[i + 1] === '"') { val += '"'; i++; }
        else if (ch === '"') inQuotes = false;
        else val += ch;
      } else {
        if (ch === '"') inQuotes = true;
        else if (ch === ',') { cur.push(val); val = ''; }
        else if (ch === '\n' || ch === '\r') {
          if (ch === '\r' && text[i + 1] === '\n') i++;
          cur.push(val); val = '';
          if (cur.some((c) => c.trim() !== '')) rows.push(cur);
          cur = [];
        } else val += ch;
      }
    }
    if (val !== '' || cur.length) { cur.push(val); if (cur.some((c) => c.trim() !== '')) rows.push(cur); }
    return rows;
  }

  function normalizeImportedMcq(raw, fallbackIdx) {
    const tier = TIER_LIST.includes(String(raw.tier || '').toLowerCase()) ? String(raw.tier).toLowerCase() : 'board';
    const optsHi = Array.isArray(raw.options) ? raw.options.slice(0, 4) : [raw.optA || '', raw.optB || '', raw.optC || '', raw.optD || ''];
    const optsEn = Array.isArray(raw.optionsEn) ? raw.optionsEn.slice(0, 4) : [raw.optAEn || '', raw.optBEn || '', raw.optCEn || '', raw.optDEn || ''];
    while (optsHi.length < 4) optsHi.push('');
    while (optsEn.length < 4) optsEn.push('');
    return {
      id: String(raw.id || `imp-${Date.now()}-${fallbackIdx}`).slice(0, 64),
      question: String(raw.question || raw.questionEn || ''),
      questionEn: String(raw.questionEn || raw.question || ''),
      options: optsHi.map(String),
      optionsEn: optsEn.map(String),
      correctIndex: Math.max(0, Math.min(3, Number(raw.correctIndex ?? raw.correct ?? 0) || 0)),
      explanation: String(raw.explanation || ''),
      explanationEn: String(raw.explanationEn || ''),
      topicId: String(raw.topicId || ''),
      tier,
      layer: TIER_LAYER[tier],
      level: TIER_LEVEL[tier],
    };
  }

  function parseImportPayload(text) {
    const trimmed = String(text || '').replace(/^\uFEFF/, '').trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
      const parsed = JSON.parse(trimmed);
      const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.mcqs) ? parsed.mcqs : []);
      return arr.map(normalizeImportedMcq);
    }
    const rows = parseCsvRows(trimmed);
    if (rows.length < 2) return [];
    const headers = rows[0].map((h) => h.trim());
    return rows.slice(1).map((r, i) => {
      const obj = {};
      headers.forEach((h, idx) => { obj[h] = r[idx] ?? ''; });
      return normalizeImportedMcq(obj, i + 1);
    });
  }

  document.getElementById('mcqAddBtn')?.addEventListener('click', () => {
    const chId = Number(document.getElementById('mcqChapterSelect').value || 1);
    const subj = baseSubjectKey(document.getElementById('mcqSubject').value).slice(0, 3) || 'mcq';
    const newId = `${subj}${chId}-m${Date.now().toString().slice(-4)}`;
    const newMcq = {
      id: newId,
      question: '',
      questionEn: '',
      options: ['', '', '', ''],
      optionsEn: ['', '', '', ''],
      correctIndex: 0,
      explanation: '',
      explanationEn: '',
      topicId: mcqTopicsList[0]?.id || '',
      tier: mcqTierFilter || 'board',
      layer: TIER_LAYER[mcqTierFilter || 'board'],
      level: TIER_LEVEL[mcqTierFilter || 'board'],
    };
    if (!mcqChapterObj) mcqChapterObj = { id: chId, mcqs: [] };
    loadedMcqs.unshift(newMcq);
    mcqPage = 1;
    mcqSearchQuery = '';
    document.getElementById('mcqSearchInput').value = '';
    renderMcqCards();
    toast(`Added draft MCQ ${newId}. Fill details and save.`, 'ok');
  });

  document.getElementById('mcqExportJsonBtn')?.addEventListener('click', () => {
    if (!loadedMcqs.length) { toast('No MCQs to export.', 'error'); return; }
    const subj = document.getElementById('mcqSubject').value;
    const chId = document.getElementById('mcqChapterSelect').value || '1';
    downloadBlob(JSON.stringify(loadedMcqs, null, 2), 'application/json;charset=utf-8', `${subj}-ch${chId}-mcqs.json`);
    toast(`Exported ${loadedMcqs.length} MCQs as JSON.`, 'ok');
  });

  document.getElementById('mcqExportCsvBtn')?.addEventListener('click', () => {
    if (!loadedMcqs.length) { toast('No MCQs to export.', 'error'); return; }
    const headers = ['id', 'question', 'questionEn', 'optA', 'optB', 'optC', 'optD', 'optAEn', 'optBEn', 'optCEn', 'optDEn', 'correctIndex', 'explanation', 'explanationEn', 'topicId', 'tier'];
    const lines = [headers.join(',')];
    for (const m of loadedMcqs) {
      const hi = Array.isArray(m.options) ? m.options : [];
      const en = Array.isArray(m.optionsEn) ? m.optionsEn : [];
      lines.push([
        m.id, m.question, m.questionEn,
        hi[0], hi[1], hi[2], hi[3],
        en[0], en[1], en[2], en[3],
        m.correctIndex ?? 0, m.explanation, m.explanationEn, m.topicId, resolveMcqTier(m),
      ].map(csvCell).join(','));
    }
    const subj = document.getElementById('mcqSubject').value;
    const chId = document.getElementById('mcqChapterSelect').value || '1';
    downloadBlob('\uFEFF' + lines.join('\r\n'), 'text/csv;charset=utf-8', `${subj}-ch${chId}-mcqs.csv`);
    toast(`Exported ${loadedMcqs.length} MCQs as CSV.`, 'ok');
  });

  document.getElementById('mcqImportBtn')?.addEventListener('click', () => {
    document.getElementById('wpImportFile').value = '';
    document.getElementById('wpImportText').value = '';
    document.getElementById('wpImportPreview').textContent = '';
    openModal('wpMcqImportModal');
  });
  document.getElementById('wpImportFile')?.addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const txt = await f.text();
    document.getElementById('wpImportText').value = txt;
    try {
      const parsed = parseImportPayload(txt);
      document.getElementById('wpImportPreview').textContent = `Ready to import ${parsed.length} MCQs.`;
    } catch (err) {
      document.getElementById('wpImportPreview').textContent = `Parse error: ${err.message}`;
    }
  });
  document.getElementById('wpImportText')?.addEventListener('input', (e) => {
    try {
      const parsed = parseImportPayload(e.target.value);
      document.getElementById('wpImportPreview').textContent = parsed.length ? `Ready to import ${parsed.length} MCQs.` : '';
    } catch (err) {
      document.getElementById('wpImportPreview').textContent = `Parse error: ${err.message}`;
    }
  });
  document.getElementById('wpMcqImportForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const imported = parseImportPayload(document.getElementById('wpImportText').value);
      if (!imported.length) { toast('No valid MCQs found to import.', 'error'); return; }
      const mode = document.getElementById('wpImportMode').value;
      const chId = Number(document.getElementById('mcqChapterSelect').value || 1);
      if (!mcqChapterObj) mcqChapterObj = { id: chId, mcqs: [] };
      if (mode === 'replace') loadedMcqs = imported;
      else loadedMcqs = loadedMcqs.concat(imported);
      closeModal('wpMcqImportModal');
      mcqPage = 1;
      renderMcqCards();
      await saveSingleChapterObject(`Imported ${imported.length} MCQs (${mode}).`);
    } catch (err) { toast(`Import failed: ${err.message}`, 'error'); }
  });

  document.getElementById('mcqSaveAllBtn')?.addEventListener('click', async () => {
    try { await saveSingleChapterObject(`Saved all ${loadedMcqs.length} MCQs to chapter JSON.`); }
    catch (err) { toast(err.message, 'error'); }
  });

  // Media & Ebooks
  document.getElementById('mediaFileInput')?.addEventListener('change', (e) => {
    const f = e.target.files?.[0];
    document.getElementById('mediaFileName').textContent = f ? `${f.name} (${Math.round(f.size / 1024)} KB)` : 'No file selected';
  });
  document.getElementById('mediaUploadForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = document.getElementById('mediaFileInput').files[0];
    if (!f) return;
    const fd = new FormData();
    fd.append('file', f);
    try {
      await api('/api/admin/media/upload', { method: 'POST', body: fd });
      e.target.reset();
      document.getElementById('mediaFileName').textContent = 'No file selected';
      toast('Media uploaded.', 'ok');
      loadMedia();
    } catch (err) { toast(err.message, 'error'); }
  });
  document.getElementById('ebookSaveForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api('/api/admin/media/ebook', {
        method: 'POST',
        body: { subjectId: String(fd.get('subjectId')), ch: Number(fd.get('ch')), titleEn: String(fd.get('titleEn')), urlEn: String(fd.get('urlEn')), urlHi: String(fd.get('urlHi')) },
      });
      e.target.reset();
      toast('Ebook entry saved.', 'ok');
    } catch (err) { toast(err.message, 'error'); }
  });

  // Users, Roles & Modals
  document.getElementById('wpUserFilterBtn')?.addEventListener('click', loadUsers);
  document.getElementById('wpUserSearch')?.addEventListener('input', () => {
    clearTimeout(userSearchTimer);
    userSearchTimer = setTimeout(loadUsers, 260);
  });
  document.querySelectorAll('#wpUserStatusSeg [data-user-status]').forEach((btn) => {
    btn.addEventListener('click', () => {
      userStatusFilter = btn.dataset.userStatus;
      document.querySelectorAll('#wpUserStatusSeg [data-user-status]').forEach((b) => b.classList.toggle('is-active', b === btn));
      loadUsers();
    });
  });

  document.getElementById('wpModalUserBanned')?.addEventListener('change', (e) => {
    document.getElementById('wpModalBanReasonWrap').hidden = !e.target.checked;
  });
  document.getElementById('wpUserModalForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const userId = Number(document.getElementById('wpModalUserId').value);
    const role = document.getElementById('wpModalUserRole').value;
    const banned = document.getElementById('wpModalUserBanned').checked;
    const reason = document.getElementById('wpModalBanReason').value.trim();
    const target = allUsersLoaded.find((u) => Number(u.id) === userId);
    try {
      if (target && target.role !== role) {
        await api('/api/admin/users/role', { method: 'POST', body: { userId, role } });
      }
      if (target && !!target.is_banned !== banned) {
        await api('/api/admin/users/ban', { method: 'POST', body: { userId, banned, reason } });
      }
      closeModal('wpUserModal');
      toast('User account updated.', 'ok');
      loadUsers();
    } catch (err) { toast(err.message, 'error'); }
  });

  document.getElementById('wpPasswordForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const userId = Number(document.getElementById('wpPwUserId').value);
    const newPassword = document.getElementById('wpPwInput').value;
    try {
      await api('/api/admin/users/reset-password', { method: 'POST', body: { userId, newPassword } });
      closeModal('wpPasswordModal');
      toast('Password updated successfully.', 'ok');
    } catch (err) { toast(err.message, 'error'); }
  });

  document.getElementById('wpOpenCreateRoleBtn')?.addEventListener('click', () => openRoleModal(null));
  document.getElementById('wpCloneFrom')?.addEventListener('change', (e) => {
    const key = e.target.value;
    if (!key) return;
    const r = allRoles.find((item) => item.role_key === key);
    if (!r) return;
    document.querySelectorAll('#wpCapCheckboxes input[name="cap"]').forEach((cb) => {
      cb.checked = (r.capabilities || []).includes(cb.value);
    });
  });
  document.getElementById('wpRoleBuilderForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const caps = Array.from(e.target.querySelectorAll('input[name="cap"]:checked')).map((c) => c.value);
    try {
      await api('/api/admin/roles/save', {
        method: 'POST',
        body: { roleKey: String(fd.get('roleKey')), displayName: String(fd.get('displayName')), cloneFrom: String(fd.get('cloneFrom') || ''), capabilities: caps },
      });
      closeModal('wpRoleModal');
      toast('Role saved.', 'ok');
      loadRoles();
      loadUsers();
    } catch (err) { toast(err.message, 'error'); }
  });

  // Reports
  document.querySelectorAll('#wpReportFilterSeg [data-report-st]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById('wpReportFilter').value = btn.dataset.reportSt;
      document.querySelectorAll('#wpReportFilterSeg [data-report-st]').forEach((b) => b.classList.toggle('is-active', b === btn));
      loadReports();
    });
  });
  document.getElementById('wpReportLoadBtn')?.addEventListener('click', loadReports);

  // Flags & Settings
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
      toast('Feature flags saved.', 'ok');
    } catch (err) { toast(err.message, 'error'); }
  });

  document.getElementById('wpSettingsForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    try {
      await api('/api/admin/settings', { method: 'POST', body: { settings: { site_title: f.elements.site_title.value, invite_base_url: f.elements.invite_base_url.value } } });
      toast('Settings saved.', 'ok');
    } catch (err) { toast(err.message, 'error'); }
  });

  // Tools Backup (uses persistent session cookie or Bearer token)
  document.getElementById('wpExportBtn')?.addEventListener('click', async () => {
    try {
      const headers = authToken ? { Authorization: `Bearer ${authToken}` } : {};
      const res = await fetch('/api/admin/tools/export', { credentials: 'same-origin', headers });
      if (!res.ok) throw new Error(`Export failed (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'abhyasos-backup.json';
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
      toast('Backup downloaded.', 'ok');
    } catch (err) { toast(err.message, 'error'); }
  });

  applyAdminLang();
  boot();
})();
