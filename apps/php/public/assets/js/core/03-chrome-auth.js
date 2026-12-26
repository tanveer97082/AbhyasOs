function updateThemeIcon() {
  const host = document.getElementById('themeToggleIcon');
  if (!host) return;
  clear(host);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'ui-svg ui-svg-sm');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  if (DARK_THEMES.has(currentTheme)) {
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('cx', '12'); c.setAttribute('cy', '12'); c.setAttribute('r', '4');
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', 'M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41');
    svg.appendChild(c); svg.appendChild(p);
  } else {
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z');
    svg.appendChild(p);
  }
  host.appendChild(svg);
}

function applyTheme(theme, silent = false) {
  currentTheme = normalizeTheme(theme);
  document.documentElement.setAttribute('data-theme', currentTheme);
  try { localStorage.setItem('abhyas_theme', currentTheme); } catch { /* ignore */ }
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', THEME_META_COLORS[currentTheme] || '#10B981');
  }
  updateThemeIcon();
  const drawerSel = document.getElementById('themeSelect');
  if (drawerSel && drawerSel.value !== currentTheme) drawerSel.value = currentTheme;
  const settingsSel = document.getElementById('settingsThemeSelect');
  if (settingsSel && settingsSel.value !== currentTheme) settingsSel.value = currentTheme;
  if (!silent) {
    const lbl = THEME_LABELS[currentTheme];
    toast(lbl ? (medium === 'hi' ? lbl.hi : lbl.en) : currentTheme, 'info');
  }
}

function applyGlobalLang() {
  document.documentElement.lang = medium;
  const lbl = document.getElementById('globalLangLabel');
  if (lbl) lbl.textContent = tr('langBtn');
  const fc = document.getElementById('footerCopy');
  if (fc) fc.textContent = tr('footer');

  const navDict = I18N[medium]?.nav || I18N.en.nav;
  document.querySelectorAll('[data-nav-key]').forEach((a) => {
    const span = a.querySelector('.nav-text');
    if (span && navDict[a.dataset.navKey]) span.textContent = navDict[a.dataset.navKey];
  });
  const bottomDict = I18N[medium]?.bottom || I18N.en.bottom;
  document.querySelectorAll('[data-bottom-key]').forEach((a) => {
    const span = a.querySelector('.bottom-tab-lbl');
    if (span && bottomDict[a.dataset.bottomKey]) span.textContent = bottomDict[a.dataset.bottomKey];
  });

  const page = document.body.dataset.page;
  const h1 = document.querySelector('main h1');
  if (page === 'dashboard') {
    const ey = document.querySelector('.hero .eyebrow');
    const ld = document.querySelector('.hero .lead');
    if (ey) ey.textContent = tr('heroEyebrow');
    if (h1) h1.textContent = tr('heroTitle');
    if (ld) ld.textContent = tr('heroLead');
    const ctas = document.querySelectorAll('.hero .actions a');
    if (ctas[0]) ctas[0].textContent = tr('heroNotes');
    if (ctas[1]) ctas[1].textContent = tr('heroCbt');
    if (ctas[2]) ctas[2].textContent = tr('heroTeam');
    const heads = document.querySelectorAll('.section-head h2');
    if (heads[0]) heads[0].textContent = tr('browseSubjects');
    if (heads[1]) heads[1].textContent = tr('quickRevision');
    if (heads[2]) heads[2].textContent = tr('recentCbt');
  } else if (h1) {
    const titleMap = {
      notes: 'notesTitle', cbt: 'cbtTitle', flashcards: 'fcTitle',
      revision: 'revTitle', analytics: 'anaTitle', feeds: 'feedsTitle',
      team: 'teamTitle', syllabus: 'syllabusTitle', leaderboard: 'leaderboardTitle',
      settings: 'settingsTitle', print: 'printTitle',
    };
    if (titleMap[page]) h1.textContent = tr(titleMap[page]);
  }
  const notesLangBtn = document.getElementById('langToggleBtn');
  if (notesLangBtn) {
    notesLangBtn.textContent = medium === 'hi' ? 'Medium: Hindi' : 'Medium: English';
    notesLangBtn.setAttribute('aria-label', medium === 'hi' ? 'Switch medium (currently Hindi)' : 'Switch medium (currently English)');
  }
  const offlineText = document.getElementById('offlineStatusText');
  if (offlineText) {
    offlineText.textContent = medium === 'hi'
      ? 'ऑफ़लाइन मोड — सहेजे गए नोट्स दिख रहे हैं'
      : 'Offline mode — showing saved notes';
  }
  updateSessionUi();
}

async function api(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const headers = Object.assign({ 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' }, options.headers || {});
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  if (csrfToken && !['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    headers['X-CSRF-Token'] = csrfToken;
  }
  const res = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers,
    signal: options.signal,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => ({ ok: false, error: 'Invalid server response.' }));
  if (data && typeof data.csrfToken === 'string' && data.csrfToken) {
    csrfToken = data.csrfToken;
  }
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

function updateSessionUi() {
  const indicator = document.getElementById('sessionIndicator');
  const authBtn = document.getElementById('authBtn');
  const drawerName = document.getElementById('drawerStudentName');
  const drawerMeta = document.getElementById('drawerStudentMeta');
  const drawerAvatar = document.getElementById('drawerAvatar');
  let localProfile = null;
  try { localProfile = JSON.parse(localStorage.getItem('abhyas_php_profile') || 'null'); } catch { /* ignore */ }
  if (currentUser) {
    if (indicator) indicator.textContent = `${currentUser.name} (${currentUser.role})`;
    if (authBtn) authBtn.textContent = tr('signOut');
    if (drawerName) drawerName.textContent = currentUser.name;
    if (drawerMeta) drawerMeta.textContent = `${currentUser.student_class || 'class12'} · ${currentUser.role}`;
    if (drawerAvatar) {
      clear(drawerAvatar);
      drawerAvatar.appendChild(el('span', { class: 'avatar-badge', style: 'background:var(--brand-soft);color:var(--brand);', text: String(currentUser.name || 'A').trim().charAt(0).toUpperCase() || 'A' }));
    }
  } else {
    if (indicator) indicator.textContent = tr('guest');
    if (authBtn) authBtn.textContent = tr('signIn');
    if (drawerName) drawerName.textContent = (localProfile && localProfile.name) ? localProfile.name : 'AbhyasOS';
    if (drawerMeta) drawerMeta.textContent = (localProfile && localProfile.studentClass) ? `${localProfile.studentClass} · ${tr('guest')}` : tr('guest');
    if (drawerAvatar && localProfile && localProfile.name) {
      clear(drawerAvatar);
      drawerAvatar.appendChild(el('span', { class: 'avatar-badge', style: 'background:var(--brand-soft);color:var(--brand);', text: String(localProfile.name).trim().charAt(0).toUpperCase() }));
    }
  }
  enforceGuestGate();
}

function enforceGuestGate() {
  const banner = document.getElementById('guestGateBanner');
  if (!banner) return;
  const guestDisabled = document.body.dataset.guestAccess === '0';
  banner.hidden = !(guestDisabled && !currentUser && !authToken);
}

const activeDialogStack = [];

function getFocusableElements(container) {
  if (!container) return [];
  const selector = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  return Array.from(container.querySelectorAll(selector)).filter((node) => {
    if (node.closest('[hidden]')) return false;
    const style = window.getComputedStyle(node);
    return style.display !== 'none' && style.visibility !== 'hidden';
  });
}

function activateFocusTrap(dialogEl, opts = {}) {
  if (!dialogEl) return;
  const returnFocusEl = (opts.returnFocusEl instanceof HTMLElement)
    ? opts.returnFocusEl
    : (document.activeElement instanceof HTMLElement ? document.activeElement : null);
  const existingIdx = activeDialogStack.findIndex((d) => d.el === dialogEl);
  if (existingIdx !== -1) activeDialogStack.splice(existingIdx, 1);
  activeDialogStack.push({
    el: dialogEl,
    returnFocusEl: (returnFocusEl && !dialogEl.contains(returnFocusEl)) ? returnFocusEl : null,
    onClose: typeof opts.onClose === 'function' ? opts.onClose : null,
    closeOnEscape: opts.closeOnEscape !== false,
  });
  const focusTarget = (opts.initialFocus instanceof HTMLElement && !opts.initialFocus.closest('[hidden]'))
    ? opts.initialFocus
    : (getFocusableElements(dialogEl)[0] || dialogEl);
  if (focusTarget === dialogEl && !dialogEl.hasAttribute('tabindex')) {
    dialogEl.setAttribute('tabindex', '-1');
  }
  requestAnimationFrame(() => {
    try { focusTarget.focus({ preventScroll: true }); } catch {
      try { focusTarget.focus(); } catch { /* ignore */ }
    }
  });
}

function deactivateFocusTrap(dialogEl, opts = {}) {
  if (!dialogEl) return;
  const idx = activeDialogStack.findIndex((d) => d.el === dialogEl);
  if (idx === -1) return;
  const [entry] = activeDialogStack.splice(idx, 1);
  if (opts.restoreFocus !== false && entry?.returnFocusEl && document.contains(entry.returnFocusEl)) {
    try { entry.returnFocusEl.focus({ preventScroll: true }); } catch {
      try { entry.returnFocusEl.focus(); } catch { /* ignore */ }
    }
  }
}

function openAuthModal() {
  const modal = document.getElementById('authModal');
  if (!modal || !modal.hidden) return;
  modal.hidden = false;
  const initial = modal.querySelector('input[name="email"]') || document.getElementById('authModalClose');
  activateFocusTrap(modal, { initialFocus: initial, onClose: closeAuthModal });
}

function closeAuthModal() {
  const modal = document.getElementById('authModal');
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  deactivateFocusTrap(modal);
}

function openNavDrawer() {
  const bd = document.getElementById('navDrawerBackdrop');
  const panel = document.getElementById('navDrawerPanel');
  const toggle = document.getElementById('mobileNavToggle');
  if (!bd) return;
  if (!bd.hidden && bd.classList.contains('open')) return;
  bd.hidden = false;
  bd.setAttribute('aria-hidden', 'false');
  requestAnimationFrame(() => bd.classList.add('open'));
  if (toggle) toggle.setAttribute('aria-expanded', 'true');
  if (panel) {
    activateFocusTrap(panel, {
      initialFocus: document.getElementById('btnCloseNavDrawer'),
      onClose: closeNavDrawer,
    });
  }
}

function closeNavDrawer() {
  const bd = document.getElementById('navDrawerBackdrop');
  const panel = document.getElementById('navDrawerPanel');
  const toggle = document.getElementById('mobileNavToggle');
  if (!bd) return;
  if (bd.hidden && !bd.classList.contains('open')) return;
  bd.classList.remove('open');
  bd.setAttribute('aria-hidden', 'true');
  if (toggle) toggle.setAttribute('aria-expanded', 'false');
  if (panel) deactivateFocusTrap(panel);
  setTimeout(() => { if (!bd.classList.contains('open')) bd.hidden = true; }, 190);
}

function initChrome() {
  applyTheme(currentTheme, true);

  document.getElementById('mobileNavToggle')?.addEventListener('click', () => {
    const bd = document.getElementById('navDrawerBackdrop');
    if (bd && !bd.hidden) closeNavDrawer();
    else openNavDrawer();
  });
  document.getElementById('bottomMoreBtn')?.addEventListener('click', (e) => {
    e.preventDefault();
    openNavDrawer();
  });
  document.getElementById('btnCloseNavDrawer')?.addEventListener('click', closeNavDrawer);
  document.getElementById('navDrawerBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeNavDrawer();
  });
  document.addEventListener('keydown', (e) => {
    const topDialog = activeDialogStack[activeDialogStack.length - 1];
    if (topDialog) {
      if (e.key === 'Escape' && topDialog.closeOnEscape) {
        e.preventDefault();
        e.stopPropagation();
        if (topDialog.onClose) topDialog.onClose();
        else deactivateFocusTrap(topDialog.el);
        return;
      }
      if (e.key === 'Tab') {
        const focusables = getFocusableElements(topDialog.el);
        if (focusables.length === 0) {
          e.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;
        if (e.shiftKey) {
          if (active === first || !topDialog.el.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (active === last || !topDialog.el.contains(active)) {
          e.preventDefault();
          first.focus();
        }
        return;
      }
    }

    const tab = e.target instanceof Element ? e.target.closest('[role="tab"]') : null;
    const tablist = tab ? tab.closest('[role="tablist"]') : null;
    if (tab && tablist && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
      const tabs = Array.from(tablist.querySelectorAll('[role="tab"]:not([disabled])'));
      const curIdx = tabs.indexOf(tab);
      if (curIdx === -1 || tabs.length === 0) return;
      let nextIdx = curIdx;
      if (e.key === 'ArrowRight') nextIdx = (curIdx + 1) % tabs.length;
      else if (e.key === 'ArrowLeft') nextIdx = (curIdx - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = tabs.length - 1;
      if (nextIdx !== curIdx) {
        e.preventDefault();
        tabs[nextIdx].focus();
        tabs[nextIdx].click();
      }
    }
  });

  document.getElementById('globalLangToggle')?.addEventListener('click', () => {
    medium = medium === 'hi' ? 'en' : 'hi';
    try { localStorage.setItem('abhyas_lang', medium); } catch { /* ignore */ }
    applyGlobalLang();
    window.dispatchEvent(new CustomEvent('abhyas:lang', { detail: { lang: medium } }));
    if (document.body.dataset.page === 'dashboard') initDashboard();
    toast(medium === 'hi' ? 'भाषा: हिंदी माध्यम' : 'Language: English Medium', 'info');
  });

  document.getElementById('themeToggle')?.addEventListener('click', () => {
    applyTheme(DARK_THEMES.has(currentTheme) ? 'light' : 'dark');
  });
  document.getElementById('themeSelect')?.addEventListener('change', (e) => {
    applyTheme(e.target.value);
  });
  document.getElementById('guestGateSignInBtn')?.addEventListener('click', openAuthModal);

  document.getElementById('authBtn')?.addEventListener('click', async () => {
    if (currentUser) {
      try { await api('/api/auth/logout', { method: 'POST' }); } catch { /* ignore */ }
      authToken = null;
      csrfToken = null;
      currentUser = null;
      updateSessionUi();
      toast(medium === 'hi' ? 'सफलतापूर्वक लॉग आउट हुए।' : 'Signed out.', 'info');
      window.dispatchEvent(new CustomEvent('abhyas:auth', { detail: { user: null } }));
      // Full redirect so session fully clears and guest UI re-renders
      setTimeout(() => { location.href = '/'; }, 400);
    } else {
      openAuthModal();
    }
  });

  document.getElementById('authModalClose')?.addEventListener('click', closeAuthModal);
  document.getElementById('authModal')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeAuthModal();
  });

  let authMode = 'login';
  document.querySelectorAll('[data-auth-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      authMode = btn.dataset.authTab === 'register' ? 'register' : 'login';
      document.querySelectorAll('[data-auth-tab]').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
        b.setAttribute('tabindex', active ? '0' : '-1');
      });
      document.getElementById('authNameWrap').hidden = authMode !== 'register';
      document.getElementById('authExtraWrap').hidden = authMode !== 'register';
      document.getElementById('authSubmitBtn').textContent = authMode === 'register' ? 'Create Account' : 'Sign In';
      document.getElementById('authModalTitle').textContent = authMode === 'register' ? 'Create Student Account' : 'Sign in to AbhyasOS';
      setStatus('authStatus', '');
    });
  });

  document.getElementById('authForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = {
      email: String(fd.get('email') || '').trim(),
      password: String(fd.get('password') || ''),
    };
    if (authMode === 'register') {
      payload.name = String(fd.get('name') || '').trim();
      payload.class = String(fd.get('class') || 'class12');
      payload.medium = String(fd.get('medium') || 'hi');
    }
    try {
      const res = await api(authMode === 'register' ? '/api/auth/register' : '/api/auth/login', {
        method: 'POST',
        body: payload,
      });
      authToken = res.token;
      currentUser = res.user;
      updateSessionUi();
      closeAuthModal();
      window.dispatchEvent(new CustomEvent('abhyas:auth', { detail: { user: currentUser } }));
      const page = document.body.dataset.page;
      if (page === 'dashboard') initDashboard();
    } catch (err) {
      setStatus('authStatus', err.message, 'error');
    }
  });
}

async function copyText(text, successMsg) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      if (successMsg) toast(successMsg, 'ok');
      return true;
    }
  } catch { /* fallback below */ }
  const ta = el('textarea', { readonly: true, text });
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  ta.remove();
  if (ok && successMsg) toast(successMsg, 'ok');
  return ok;
}

let pendingPaperSession = null;

window.AbhyasApp = {
  api,
  el,
  clear,
  setStatus,
  toast,
  copyText,
  applyTheme,
  getTheme: () => currentTheme,
  openAuthModal,
  activateFocusTrap,
  deactivateFocusTrap,
  renderSafeInline,
  renderMathInContainer,
  ensureKatexLoaded,
  ensureUrduFontLoaded,
  containsMathSyntax,
  sanitizeHtmlToFragment,
  getLang: () => medium,
  hasToken: () => Boolean(authToken || currentUser),
  getUser: () => currentUser,
  setPendingPaperSession: (session) => { pendingPaperSession = session; },
  getPendingPaperSession: () => pendingPaperSession,
  consumePendingPaperSession: () => {
    const s = pendingPaperSession;
    pendingPaperSession = null;
    return s;
  },
};

function ctx() {
  return window.AbhyasApp;
}
