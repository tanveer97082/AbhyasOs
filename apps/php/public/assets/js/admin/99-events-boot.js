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

// ---- Global keyboard shortcuts (Ctrl / Cmd) ----
// Ctrl+K: open command palette (quick jump)   Ctrl+S: save visible panel's form
// Ctrl+N: New action                          Esc: close modals/dropdowns/sidebar (above)
// Shortcuts only fire when no input/textarea/select is focused, so typing
// in fields is never hijacked and browser shortcuts are preserved there.
document.addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey)) return;
  const active = document.activeElement;
  if (active && (active.isContentEditable || active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT')) return;
  const key = e.key;
  if (key === 'k' || key === 'K') {
    e.preventDefault();
    const palette = window.wpCmdPalette;
    if (palette && typeof palette.toggle === 'function') palette.toggle();
    return;
  }
  if (key === 's' || key === 'S') {
    e.preventDefault();
    const panel = document.querySelector(`[data-wp-panel="${activeTab}"]:not([hidden])`);
    const form = panel ? panel.querySelector('form') : null;
    if (form) {
      const submit = form.querySelector('button[type="submit"], input[type="submit"]');
      if (submit) submit.click();
      else if (typeof form.requestSubmit === 'function') form.requestSubmit();
    }
    return;
  }
  if (key === 'n' || key === 'N') {
    e.preventDefault();
    const btn = document.getElementById('wpNewBtn');
    if (btn) { btn.click(); btn.focus(); }
    return;
  }
});
document.querySelectorAll('[data-close-modal]').forEach((btn) => {
  btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
});
document.getElementById('wpConfirmOkBtn')?.addEventListener('click', async () => {
  const fn = confirmCallback;
  confirmCallback = null;
  if (typeof confirmResolve === 'function' && !confirmDone) {
    confirmDone = true;
    confirmResolve(true);
    confirmResolve = null;
  }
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
document.querySelectorAll('[data-wp-bbar]').forEach((b) => {
  b.addEventListener('click', () => {
    const cat = b.dataset.wpBbar;
    const candidates = (typeof ADMIN_BBAR_CATEGORIES === 'object' && ADMIN_BBAR_CATEGORIES[cat]) || [];
    const target = candidates.find((t) => allowedTabs.includes(t)) || allowedTabs[0];
    if (target) switchTab(target);
  });
});

function closeAdminTopMenus() {
  const pairs = [
    ['wpRefreshList', 'wpRefreshBtn'],
    ['wpAlertsList', 'wpAlertsBtn'],
  ];
  for (const [listId, btnId] of pairs) {
    const list = document.getElementById(listId);
    const btn = document.getElementById(btnId);
    if (list) list.hidden = true;
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }
}

document.getElementById('wpRefreshBtn')?.addEventListener('click', (e) => {
  e.stopPropagation();
  const list = document.getElementById('wpRefreshList');
  const willOpen = list && list.hidden;
  closeAdminTopMenus();
  if (list && willOpen) {
    list.hidden = false;
    e.currentTarget.setAttribute('aria-expanded', 'true');
  }
});

document.getElementById('wpAlertsBtn')?.addEventListener('click', async (e) => {
  e.stopPropagation();
  const list = document.getElementById('wpAlertsList');
  const willOpen = list && list.hidden;
  closeAdminTopMenus();
  if (list && willOpen) {
    list.hidden = false;
    e.currentTarget.setAttribute('aria-expanded', 'true');
    if (currentUser) {
      try { updateAdminTopAlerts(await api('/api/admin/overview')); } catch { /* ignore */ }
    }
  }
});

document.getElementById('wpRefreshActive')?.addEventListener('click', () => {
  closeAdminTopMenus();
  if (allowedTabs.length) switchTab(activeTab);
  toast('Active tab refreshed.', 'info');
});

document.getElementById('wpRefreshDashboard')?.addEventListener('click', async () => {
  closeAdminTopMenus();
  if (typeof loadDashboard === 'function') await loadDashboard();
  toast('Dashboard stats reloaded.', 'info');
});

document.getElementById('wpRefreshAlerts')?.addEventListener('click', async () => {
  closeAdminTopMenus();
  if (!currentUser) return;
  try {
    updateAdminTopAlerts(await api('/api/admin/overview'));
    toast('Alerts & counts synced.', 'info');
  } catch { /* ignore */ }
});

document.querySelectorAll('[data-alert-jump]').forEach((b) => {
  b.addEventListener('click', () => {
    closeAdminTopMenus();
    const target = b.dataset.alertJump;
    if (target) switchTab(target);
  });
});

document.addEventListener('click', (e) => {
  if (!e.target.closest?.('#wpRefreshMenu, #wpAlertsMenu')) closeAdminTopMenus();
});

document.getElementById('wpAuthBtn')?.addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  if (currentUser || authToken) {
    btn.disabled = true;
    try { await api('/api/auth/logout', { method: 'POST' }); } catch { /* ignore */ }
    authToken = null; csrfToken = null; currentUser = null;
    try { localStorage.removeItem('abhyas_token'); } catch { /* ignore */ }
    ListState.clearAll();
    applyAuthUi(null);
    toast('Signed out.', 'info');
    location.replace('/dashboard');
  } else {
    const gate = document.getElementById('wpAuthGate');
    if (gate) gate.hidden = false;
    const loginWrap = document.getElementById('wpLoginWrap');
    const targetInput = (loginWrap && !loginWrap.hidden)
      ? document.querySelector('#wpLoginForm input[name="email"]')
      : document.querySelector('#wpSetupForm input[name="name"]');
    targetInput?.focus();
  }
});
document.querySelectorAll('[data-preview-mode]').forEach((btn) => {
  btn.addEventListener('click', () => {
    cmsPreviewMode = btn.dataset.previewMode;
    document.querySelectorAll('[data-preview-mode]').forEach((b) => b.classList.toggle('is-active', b === btn));
    updateCmsPreview(true);
  });
});

// ---- Dashboard panel reorder (sub-phase 1.5) ----
// Drag a panel by its order badge to reorder; order is persisted in sessionStorage per admin.
let dragSrcPanel = null;
function bindDashboardReorder() {
  document.querySelectorAll('[data-wp-dash-panel]').forEach((panel) => {
    const handle = panel.querySelector('.wp-dash-order-badge');
    if (!handle) return;
    handle.setAttribute('draggable', 'true');
    handle.setAttribute('role', 'button');
    handle.setAttribute('aria-label', t('dashboard_reorder_title') || 'Reorder panel');
    handle.setAttribute('aria-keyshortcuts', 'Enter');
    handle.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      movePanel(panel, e.key === ' ' ? 1 : -1);
    });
    handle.addEventListener('click', (e) => {
      if (e.target !== handle && !handle.contains(e.target)) return;
      // Click badge again to move panel one step down (cycle to top).
      movePanel(panel, 1);
    });
    handle.addEventListener('dragstart', (e) => {
      dragSrcPanel = panel;
      panel.classList.add('is-dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', panel.dataset.wpDashPanel);
    });
    handle.addEventListener('dragend', () => {
      panel.classList.remove('is-dragging');
      dragSrcPanel = null;
    });
  });
  document.querySelectorAll('[data-wp-dash-panel]').forEach((panel) => {
    panel.addEventListener('dragover', (e) => {
      if (!dragSrcPanel || panel === dragSrcPanel) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      const rect = panel.getBoundingClientRect();
      const midY = rect.top + rect.height / 2;
      if (e.clientY < midY) panel.parentElement.insertBefore(dragSrcPanel, panel);
      else panel.parentElement.insertBefore(dragSrcPanel, panel.nextSibling);
    });
    panel.addEventListener('drop', (e) => {
      e.preventDefault();
      saveDashboardPanelOrder();
    });
  });
}

function movePanel(panel, delta) {
  const parent = panel.parentElement;
  if (!parent) return;
  const panels = Array.from(parent.querySelectorAll('[data-wp-dash-panel]:not([hidden])'));
  const idx = panels.indexOf(panel);
  if (idx === -1) return;
  const target = Math.min(Math.max(idx + delta, 0), panels.length - 1);
  if (target === idx) return;
  const moving = panels[idx];
  const ref = panels[target];
  parent.insertBefore(moving, target > idx ? ref.nextSibling : ref);
  saveDashboardPanelOrder();
}

function saveDashboardPanelOrder() {
  const order = [];
  document.querySelectorAll('[data-wp-dash-panel]:not([hidden])').forEach((panel) => {
    order.push(panel.dataset.wpDashPanel);
  });
  persistDashboardPanelOrder(order);
  toast(t('dashboard_order_updated') || 'Panel order saved.', 'info');
}

// Auth forms
document.getElementById('wpLoginForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  try {
    const res = await api('/api/auth/login', { method: 'POST', body: { email: String(fd.get('email')), password: String(fd.get('password')) } });
    if (res.mfa_required) {
      await promptMfaVerify(res.mfa_challenge, res.user);
      return;
    }
    authToken = res.token; currentUser = res.user; await boot();
  } catch (err) { toast(err.message, 'error'); }
});

/**
 * Phase 9.1 — Prompt for a TOTP code and verify it via /api/auth/mfa-verify,
 * then complete the login.
 */
async function promptMfaVerify(challenge, user) {
  const code = await askPrompt(
    'Two-Factor Authentication',
    `Two-factor authentication required for ${user.email || user.name}. Enter the 6-digit TOTP code from your authenticator app.`,
    { inputMode: 'numeric', maxLength: 6, placeholder: '123456', okLabel: 'Verify' }
  );
  if (code == null) return; // user cancelled
  if (!/^\d{6}$/.test(String(code).trim())) { toast('Please enter a valid 6-digit code.', 'error'); return await promptMfaVerify(challenge, user); }
  try {
    const res = await api('/api/auth/mfa-verify', { method: 'POST', body: { mfa_challenge: challenge, totp_code: String(code).trim() } });
    authToken = res.token; currentUser = res.user; await boot();
  } catch (err) { toast(err.message, 'error'); await promptMfaVerify(challenge, user); }
}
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

// Restore the active panel's list state when the admin page is shown again
// (browser back/forward or returning from another tab).
window.addEventListener('pageshow', () => {
  if (!currentUser || !allowedTabs.includes(activeTab)) return;
  // Re-apply persisted state for the currently visible panel so back
  // navigation restores the last search/filters/page.
  if (activeTab === 'mcqs') { listRestorePending['mcqs'] = ListState.load('mcqs') || null; loadMcqs(); }
  else if (activeTab === 'media') { listRestorePending['media'] = ListState.load('media') || null; loadMedia(); }
  else if (activeTab === 'users') { listRestorePending['users'] = ListState.load('users') || null; loadUsers(); loadRoles(); }
  else if (activeTab === 'reports') { listRestorePending['reports'] = ListState.load('reports') || null; loadReports(); }
}, { passive: true });

bindCmsEvents();
bindMcqEvents();
bindMediaAndUsersEvents();
bindTeamsEvents();
bindReportsSettingsToolsEvents();
bindImportProvenanceEvents();
bindDashboardReorder();

applyAdminLang();
boot();
