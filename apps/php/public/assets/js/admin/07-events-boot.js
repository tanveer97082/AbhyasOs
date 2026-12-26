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
document.getElementById('wpAuthBtn')?.addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  if (currentUser || authToken) {
    btn.disabled = true;
    try { await api('/api/auth/logout', { method: 'POST' }); } catch { /* ignore */ }
    authToken = null; csrfToken = null; currentUser = null;
    try { localStorage.removeItem('abhyas_token'); } catch { /* ignore */ }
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
document.getElementById('wpLangToggle')?.addEventListener('click', () => {
  uiLang = uiLang === 'en' ? 'hi' : 'en';
  try { localStorage.setItem('abhyas_lang', uiLang); } catch { /* ignore */ }
  applyAdminLang();
  if (allowedTabs.length) switchTab(activeTab);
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

bindCmsEvents();
bindMcqEvents();
bindMediaAndUsersEvents();
bindTeamsEvents();
bindReportsSettingsToolsEvents();

applyAdminLang();
boot();
