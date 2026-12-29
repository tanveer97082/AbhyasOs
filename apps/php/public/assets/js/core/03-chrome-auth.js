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

function computeContrastInk(hex) {
  const m = String(hex || '').trim().match(/^#([0-9a-f]{6})$/i);
  if (!m) return '#ffffff';
  const r = parseInt(m[1].slice(0, 2), 16);
  const g = parseInt(m[1].slice(2, 4), 16);
  const b = parseInt(m[1].slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.62 ? '#0f172a' : '#ffffff';
}

function applyCustomAccent(rawHex, persist = false) {
  const clean = String(rawHex || '').trim().toUpperCase();
  const root = document.documentElement;
  if (/^#[0-9A-F]{6}$/.test(clean)) {
    root.style.setProperty('--brand', clean);
    root.style.setProperty('--accent-primary', clean);
    root.style.setProperty('--brand-hover', clean);
    root.style.setProperty('--brand-ink', computeContrastInk(clean));
    if (persist) {
      try { localStorage.setItem('abhyas_accent', clean); } catch { /* ignore */ }
    }
  } else {
    root.style.removeProperty('--brand');
    root.style.removeProperty('--accent-primary');
    root.style.removeProperty('--brand-hover');
    root.style.removeProperty('--brand-ink');
    if (persist) {
      try { localStorage.removeItem('abhyas_accent'); } catch { /* ignore */ }
    }
  }
  document.querySelectorAll('.accent-chip[data-accent]').forEach((chip) => {
    const val = String(chip.dataset.accent || '').toUpperCase();
    const isActive = (/^#[0-9A-F]{6}$/.test(clean) && val === clean) || (!/^#[0-9A-F]{6}$/.test(clean) && val === '');
    chip.classList.toggle('is-active', isActive);
    chip.setAttribute('aria-pressed', isActive ? 'true' : 'false');
  });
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
  const settingsSel = document.getElementById('settingsThemeSelect');
  if (settingsSel && settingsSel.value !== currentTheme) settingsSel.value = currentTheme;
  // Sync the drawer theme swatch buttons (replaces the removed #themeSelect <select>)
  document.querySelectorAll('.theme-swatch').forEach((sw) => {
    const isSel = sw.dataset.theme === currentTheme;
    sw.classList.toggle('is-selected', isSel);
    sw.setAttribute('aria-pressed', String(isSel));
  });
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

  const siteBanner = document.getElementById('siteCountdownBanner');
  if (siteBanner) {
    const bannerTxt = medium === 'hi'
      ? (siteBanner.dataset.textHi || siteBanner.dataset.textEn || '')
      : (siteBanner.dataset.textEn || siteBanner.dataset.textHi || '');
    if (bannerTxt) siteBanner.textContent = bannerTxt;
  }

  document.querySelectorAll('[data-i18n]').forEach((node) => {
    const key = node.dataset.i18n;
    if (key) node.textContent = tr(key);
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((node) => {
    const key = node.dataset.i18nPlaceholder;
    if (key) node.setAttribute('placeholder', tr(key));
  });

  const authModal = document.getElementById('authModal');
  const authMode = authModal?.dataset.authMode === 'register' ? 'register' : 'login';
  const authTitle = document.getElementById('authModalTitle');
  const authSubmit = document.getElementById('authSubmitBtn');
  if (authTitle) authTitle.textContent = tr(authMode === 'register' ? 'authTitleRegister' : 'authTitleLogin');
  if (authSubmit) authSubmit.textContent = tr(authMode === 'register' ? 'authCreateAccount' : 'signIn');

  const pwInput = document.getElementById('authPasswordInput');
  const pwToggle = document.getElementById('authPasswordToggle');
  if (pwInput && pwToggle) {
    const shown = pwInput.type === 'text';
    pwToggle.setAttribute('aria-label', tr(shown ? 'hidePassword' : 'showPassword'));
  }

  const page = document.body.dataset.page;
  const h1 = document.querySelector('main h1');
  if (page === 'dashboard') {
    const ey = document.querySelector('.hero .eyebrow');
    const ld = document.querySelector('.hero .lead');
    if (ey) ey.textContent = tr('heroEyebrow');
    if (h1) h1.textContent = tr('heroTitle');
    if (ld) ld.textContent = tr('heroLead');
    const heads = document.querySelectorAll('.section-head h2');
    if (heads[0]) heads[0].textContent = tr('browseSubjects');
    if (heads[1]) heads[1].textContent = tr('quickRevision');
    if (heads[2]) heads[2].textContent = tr('recentCbt');
  } else if (h1) {
    const titleMap = {
      notes: 'notesTitle', cbt: 'cbtTitle', flashcards: 'fcTitle',
      revision: 'revTitle', analytics: 'anaTitle', feeds: 'feedsTitle',
      community: 'communityTitle',
      team: 'teamTitle', syllabus: 'syllabusTitle', leaderboard: 'leaderboardTitle',
      'ai-class': 'aiClassTitle',
      settings: 'settingsTitle', print: 'printTitle',
    };
    if (titleMap[page]) h1.textContent = tr(titleMap[page]);
  }
  const notesLangBtn = document.getElementById('langToggleBtn');
  if (notesLangBtn) {
    notesLangBtn.textContent = medium === 'hi' ? 'माध्यम: हिंदी' : 'Medium: English';
    notesLangBtn.setAttribute('aria-label', medium === 'hi' ? 'माध्यम बदलें (वर्तमान: हिंदी)' : 'Switch medium (currently English)');
  }
  const offlineText = document.getElementById('offlineStatusText');
  if (offlineText) {
    offlineText.textContent = medium === 'hi'
      ? 'ऑफ़लाइन मोड — सहेजे गए नोट्स दिख रहे हैं'
      : 'Offline mode — showing saved notes';
  }
  updateSessionUi();
}

function syncCsrfToken(nextToken) {
  csrfToken = nextToken || null;
  const meta = document.querySelector('meta[name="csrf-token"]');
  if (meta) meta.setAttribute('content', csrfToken || '');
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
    syncCsrfToken(data.csrfToken);
  }
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

function formatRoleLabel(role, isHi = medium === 'hi') {
  const r = String(role || 'student').toLowerCase().trim();
  const map = {
    super_admin: isHi ? 'सुपर एडमिन' : 'Super Admin',
    content_admin: isHi ? 'कंटेंट एडमिन' : 'Content Admin',
    moderator: isHi ? 'मॉडरेटर' : 'Moderator',
    teacher: isHi ? 'शिक्षक' : 'Teacher',
    reviewer: isHi ? 'समीक्षक' : 'Reviewer',
    support: isHi ? 'सहायता' : 'Support',
    analyst: isHi ? 'विश्लेषक' : 'Analyst',
    topper: isHi ? 'टॉपर' : 'Topper',
    guest: isHi ? 'अतिथि' : 'Guest',
    student: isHi ? 'छात्र' : 'Student',
  };
  return map[r] || r.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function updateSessionUi() {
  const indicator = document.getElementById('sessionIndicator');
  const authBtn = document.getElementById('authBtn');
  const drawerName = document.getElementById('drawerStudentName');
  const drawerMeta = document.getElementById('drawerStudentMeta');
  const drawerAvatar = document.getElementById('drawerAvatar');
  const activeTrack = document.getElementById('quickClassSwitcher')?.value
    || (typeof readSelectedClass === 'function' ? readSelectedClass() : '')
    || document.body?.dataset?.ssrClass
    || document.getElementById('dashClassFilter')?.value
    || (typeof readProfile === 'function' ? readProfile()?.studentClass : '')
    || '';

  if (currentUser) {
    const userTrack = activeTrack || currentUser.student_class || 'class12';
    const trackLabel = (typeof getClassLabel === 'function' ? getClassLabel(userTrack) : userTrack);
    const roleLabel = formatRoleLabel(currentUser.role);
    if (indicator) indicator.textContent = `${currentUser.name} (${roleLabel})`;
    if (authBtn) authBtn.textContent = tr('signOut');
    if (drawerName) drawerName.textContent = currentUser.name;
    if (drawerMeta) drawerMeta.textContent = `${trackLabel} · ${roleLabel}`;
    if (drawerAvatar) {
      clear(drawerAvatar);
      drawerAvatar.appendChild(el('span', { class: 'avatar-badge', style: 'background:var(--brand-soft);color:var(--brand);', text: String(currentUser.name || 'A').trim().charAt(0).toUpperCase() || 'A' }));
    }
  } else {
    const trackLabel = activeTrack && typeof getClassLabel === 'function' ? getClassLabel(activeTrack) : '';
    if (indicator) indicator.textContent = tr('guest');
    if (authBtn) authBtn.textContent = tr('signIn');
    if (drawerName) drawerName.textContent = 'AbhyasOS';
    if (drawerMeta) drawerMeta.textContent = trackLabel ? `${trackLabel} · ${tr('guest')}` : tr('guest');
    if (drawerAvatar) {
      clear(drawerAvatar);
      drawerAvatar.appendChild(el('span', { class: 'avatar-badge', style: 'background:var(--brand-soft);color:var(--brand);', text: medium === 'hi' ? 'अ' : 'G' }));
    }
  }

  // Admin nav/drawer entry is staff-only: hide/remove for guests & students,
  // and ensure it appears if a staff user signs in dynamically without reload.
  const role = String(currentUser?.role || 'guest').toLowerCase();
  const isStaff = Boolean(currentUser && !['student', 'guest'].includes(role));
  const staffBadge = document.getElementById('drawerStaffBadge');
  if (staffBadge) staffBadge.hidden = !isStaff;

  const navDict = I18N[medium]?.nav || I18N.en.nav;
  const makeAdminShieldSvg = () => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'ui-svg ui-svg-sm nav-icon');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.8');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z');
    svg.appendChild(p);
    return svg;
  };
  if (isStaff) {
    const primaryNav = document.getElementById('primaryNav');
    if (primaryNav && !primaryNav.querySelector('[data-nav-key="admin"]')) {
      const a = el('a', {
        href: '/admin',
        'data-nav-key': 'admin',
        class: `nav-link${document.body.dataset.page === 'admin' ? ' is-active' : ''}`,
      }, makeAdminShieldSvg(), el('span', { class: 'nav-text', text: navDict.admin || 'Admin' }));
      primaryNav.appendChild(a);
    }
    const portalList = document.getElementById('drawerPortalNavList');
    if (portalList && !portalList.querySelector('[data-nav-key="admin"]')) {
      const a = el('a', {
        href: '/admin',
        'data-nav-key': 'admin',
        class: `nav-drawer-item${document.body.dataset.page === 'admin' ? ' is-active' : ''}`,
      }, makeAdminShieldSvg(), el('span', { class: 'nav-text', text: medium === 'hi' ? 'एडमिन कंसोल' : 'Admin Console' }));
      portalList.appendChild(a);
    }
  }
  document.querySelectorAll('[data-nav-key="admin"]').forEach((node) => {
    node.hidden = !isStaff;
    node.setAttribute('aria-hidden', String(!isStaff));
    node.style.display = isStaff ? '' : 'none';
  });

  if (typeof updateDashWelcome === 'function') {
    updateDashWelcome(activeTrack || currentUser?.student_class);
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

function renderEyeIcon(host, visible) {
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
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  if (visible) {
    p.setAttribute('d', 'M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24');
    const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    l.setAttribute('x1', '1'); l.setAttribute('y1', '1'); l.setAttribute('x2', '23'); l.setAttribute('y2', '23');
    svg.appendChild(p); svg.appendChild(l);
  } else {
    p.setAttribute('d', 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z');
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('cx', '12'); c.setAttribute('cy', '12'); c.setAttribute('r', '3');
    svg.appendChild(p); svg.appendChild(c);
  }
  host.appendChild(svg);
}

function resetAuthPasswordVisibility() {
  const pwInput = document.getElementById('authPasswordInput');
  const pwToggle = document.getElementById('authPasswordToggle');
  if (!pwInput || !pwToggle) return;
  pwInput.type = 'password';
  pwToggle.setAttribute('aria-pressed', 'false');
  pwToggle.setAttribute('aria-label', tr('showPassword'));
  renderEyeIcon(pwToggle, false);
}

function getFirebaseAuth() {
  if (typeof window.firebase === 'undefined' || !window.firebase?.auth) return null;
  const modal = document.getElementById('authModal');
  if (!window.firebase.apps?.length) {
    const raw = modal?.dataset.firebaseConfig;
    if (!raw) return null;
    try {
      const cfg = JSON.parse(raw);
      window.firebase.initializeApp(cfg);
    } catch {
      return null;
    }
  }
  return window.firebase.auth();
}

async function waitForFirebaseAuth(timeoutMs = 3000) {
  const immediate = getFirebaseAuth();
  if (immediate) return immediate;
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    await new Promise((resolve) => setTimeout(resolve, 150));
    const ready = getFirebaseAuth();
    if (ready) return ready;
  }
  return null;
}

function getSafeAuthRedirectTarget(authResult) {
  try {
    const params = new URLSearchParams(window.location.search);
    const next = String(params.get('next') || '').trim();
    if (next.startsWith('/') && !next.startsWith('//') && next !== window.location.pathname + window.location.search) {
      if (next === '/admin' || next.startsWith('/admin/')) {
        const caps = Array.isArray(authResult?.capabilities) ? authResult.capabilities : null;
        const role = String(authResult?.user?.role || currentUser?.role || 'student').toLowerCase();
        const isStaff = caps ? caps.length > 0 : !['student', 'topper', 'guest'].includes(role);
        if (!isStaff) return '';
      }
      return next;
    }
  } catch { /* ignore */ }
  return '';
}

function stripSigninQueryParam() {
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('signin') || url.searchParams.has('next')) {
      url.searchParams.delete('signin');
      url.searchParams.delete('next');
      const cleaned = url.pathname + (url.searchParams.toString() ? `?${url.searchParams.toString()}` : '') + url.hash;
      history.replaceState(null, '', cleaned);
    }
  } catch { /* ignore */ }
}

async function completeFirebaseLogin(payload) {
  setStatus('authStatus', tr('googleVerifying'));
  const res = await api('/api/auth/firebase-login', {
    method: 'POST',
    body: payload,
  });
  if (res.csrfToken) syncCsrfToken(res.csrfToken);
  authToken = res.token || null;
  currentUser = res.user || null;
  if (currentUser?.student_class && typeof applyClassSelection === 'function') {
    try { localStorage.setItem('abhyas_class_uid', String(currentUser.id || '')); } catch { /* ignore */ }
    if (typeof saveSelectedClass === 'function') saveSelectedClass(currentUser.student_class);
    applyClassSelection(currentUser.student_class, 'authLogin');
  }
  updateSessionUi();
  closeAuthModal();
  try { window.google?.accounts?.id?.cancel(); } catch { /* ignore */ }
  toast(tr('googleSuccess'), 'ok');
  const nextUrl = getSafeAuthRedirectTarget(res);
  if (nextUrl) {
    location.assign(nextUrl);
    return res;
  }
  stripSigninQueryParam();
  window.dispatchEvent(new CustomEvent('abhyas:auth', { detail: { user: currentUser } }));
  if (document.body.dataset.page === 'dashboard' && typeof initDashboard === 'function') {
    initDashboard();
  }
  return res;
}

async function handleFirebaseRedirectResult() {
  const fbAuth = getFirebaseAuth();
  if (!fbAuth || typeof fbAuth.getRedirectResult !== 'function') return false;
  try {
    const result = await fbAuth.getRedirectResult();
    if (result?.user) {
      const idToken = await result.user.getIdToken();
      if (idToken) {
        await completeFirebaseLogin({ idToken });
        return true;
      }
    }
  } catch (err) {
    if (err?.message) toast(err.message, 'error');
  }
  return false;
}

let googleOneTapInitialized = false;
function initGoogleOneTap() {
  if (googleOneTapInitialized || currentUser) return;
  const modal = document.getElementById('authModal');
  const enabled = modal?.dataset.googleOneTap === '1';
  const clientId = String(modal?.dataset.googleClientId || '').trim();
  if (!enabled || !clientId) return;

  let attempts = 0;
  const tryBoot = () => {
    if (currentUser || googleOneTapInitialized) return;
    const gsi = window.google?.accounts?.id;
    if (!gsi) {
      attempts += 1;
      if (attempts < 25) setTimeout(tryBoot, 200);
      return;
    }
    googleOneTapInitialized = true;
    try {
      gsi.initialize({
        client_id: clientId,
        auto_select: false,
        cancel_on_tap_outside: true,
        context: 'signin',
        use_fedcm_for_prompt: true,
        callback: async (response) => {
          const googleIdToken = String(response?.credential || '').trim();
          if (!googleIdToken || currentUser) return;
          try {
            const fbAuth = getFirebaseAuth();
            if (fbAuth && window.firebase?.auth?.GoogleAuthProvider?.credential) {
              try {
                const cred = window.firebase.auth.GoogleAuthProvider.credential(googleIdToken);
                const fbRes = await fbAuth.signInWithCredential(cred);
                const idToken = await fbRes.user.getIdToken();
                await completeFirebaseLogin({ idToken, googleIdToken });
                return;
              } catch {
                // Fall back to direct backend token verification below
              }
            }
            await completeFirebaseLogin({ googleIdToken });
          } catch (err) {
            toast(err?.message || tr('googleError'), 'error');
          }
        },
      });
      gsi.prompt();
    } catch {
      googleOneTapInitialized = false;
    }
  };
  tryBoot();
}

function openAuthModal() {
  const modal = document.getElementById('authModal');
  if (!modal || !modal.hidden) return;
  const wiz = document.getElementById('setupWizardModal');
  if (wiz && !wiz.hidden) {
    wiz.hidden = true;
    deactivateFocusTrap(wiz);
  }
  resetAuthPasswordVisibility();
  setStatus('authStatus', '');
  modal.hidden = false;
  const initial = modal.querySelector('input[name="email"]') || document.getElementById('authModalClose');
  activateFocusTrap(modal, { initialFocus: initial, onClose: closeAuthModal });
}

function closeAuthModal() {
  const modal = document.getElementById('authModal');
  if (!modal || modal.hidden) return;
  resetAuthPasswordVisibility();
  const mfaWrap = document.getElementById('authMfaWrap');
  const mfaInput = document.getElementById('authMfaInput');
  if (mfaWrap) mfaWrap.hidden = true;
  if (mfaInput) {
    mfaInput.required = false;
    mfaInput.value = '';
  }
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
  try {
    const savedAccent = localStorage.getItem('abhyas_accent') || '';
    if (savedAccent) applyCustomAccent(savedAccent, false);
  } catch { /* ignore */ }

  document.getElementById('mobileNavToggle')?.addEventListener('click', () => {
    const bd = document.getElementById('navDrawerBackdrop');
    if (bd && !bd.hidden) closeNavDrawer();
    else openNavDrawer();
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
  document.querySelectorAll('.theme-swatch').forEach((sw) => {
    sw.addEventListener('click', () => applyTheme(sw.dataset.theme));
  });
  document.getElementById('guestGateSignInBtn')?.addEventListener('click', openAuthModal);

  document.getElementById('authBtn')?.addEventListener('click', async () => {
    if (currentUser) {
      const authBtn = document.getElementById('authBtn');
      if (authBtn) authBtn.disabled = true;
      try {
        try {
          await api('/api/auth/logout', { method: 'POST' });
        } catch (err) {
          if (err?.status === 403) {
            try { await api('/api/auth/me'); } catch { /* ignore */ }
            await api('/api/auth/logout', { method: 'POST' });
          } else {
            throw err;
          }
        }
        try { await getFirebaseAuth()?.signOut(); } catch { /* ignore */ }
        try { window.google?.accounts?.id?.disableAutoSelect?.(); } catch { /* ignore */ }
        authToken = null;
        syncCsrfToken(null);
        currentUser = null;
        try { localStorage.removeItem('abhyas_class_uid'); } catch { /* ignore */ }
        updateSessionUi();
        toast(medium === 'hi' ? 'सफलतापूर्वक लॉग आउट हुए।' : 'Signed out.', 'info');
        window.dispatchEvent(new CustomEvent('abhyas:auth', { detail: { user: null } }));
        // Full redirect so session fully clears and guest UI re-renders
        setTimeout(() => { location.href = '/'; }, 300);
      } catch (err) {
        toast(err?.message || (medium === 'hi' ? 'लॉग आउट विफल रहा। कृपया पेज रीफ़्रेश करें।' : 'Sign out failed. Please refresh and try again.'), 'error');
      } finally {
        if (authBtn) authBtn.disabled = false;
      }
    } else {
      openAuthModal();
    }
  });

  document.getElementById('authModalClose')?.addEventListener('click', closeAuthModal);
  document.getElementById('authModal')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeAuthModal();
  });

  let authMode = 'login';
  let pendingMfaChallenge = '';
  const authModalEl = document.getElementById('authModal');
  if (authModalEl) authModalEl.dataset.authMode = authMode;

  const syncAuthModeFields = () => {
    const isReg = authMode === 'register';
    const nameWrap = document.getElementById('authNameWrap');
    const extraWrap = document.getElementById('authExtraWrap');
    const mfaWrap = document.getElementById('authMfaWrap');
    const mfaInput = document.getElementById('authMfaInput');
    const nameInput = document.querySelector('#authForm input[name="name"]');
    const pwInput = document.getElementById('authPasswordInput');
    const submitBtn = document.getElementById('authSubmitBtn');
    const titleEl = document.getElementById('authModalTitle');
    if (nameWrap) nameWrap.hidden = !isReg;
    if (extraWrap) extraWrap.hidden = !isReg;
    if (nameInput) nameInput.required = isReg;
    if (pwInput) {
      if (isReg) pwInput.setAttribute('minlength', '8');
      else pwInput.removeAttribute('minlength');
      pwInput.setAttribute('autocomplete', isReg ? 'new-password' : 'current-password');
    }
    pendingMfaChallenge = '';
    if (mfaWrap) mfaWrap.hidden = true;
    if (mfaInput) {
      mfaInput.required = false;
      mfaInput.value = '';
    }
    if (submitBtn) submitBtn.textContent = tr(isReg ? 'authCreateAccount' : 'signIn');
    if (titleEl) titleEl.textContent = tr(isReg ? 'authTitleRegister' : 'authTitleLogin');
  };

  document.getElementById('authPasswordToggle')?.addEventListener('click', () => {
    const pwInput = document.getElementById('authPasswordInput');
    const pwToggle = document.getElementById('authPasswordToggle');
    if (!pwInput || !pwToggle) return;
    const nextVisible = pwInput.type === 'password';
    pwInput.type = nextVisible ? 'text' : 'password';
    pwToggle.setAttribute('aria-pressed', nextVisible ? 'true' : 'false');
    pwToggle.setAttribute('aria-label', tr(nextVisible ? 'hidePassword' : 'showPassword'));
    renderEyeIcon(pwToggle, nextVisible);
  });

  document.querySelectorAll('[data-auth-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      authMode = btn.dataset.authTab === 'register' ? 'register' : 'login';
      if (authModalEl) authModalEl.dataset.authMode = authMode;
      document.querySelectorAll('[data-auth-tab]').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
        b.setAttribute('tabindex', active ? '0' : '-1');
      });
      syncAuthModeFields();
      resetAuthPasswordVisibility();
      setStatus('authStatus', '');
    });
  });

  document.getElementById('authGoogleBtn')?.addEventListener('click', async () => {
    const googleBtn = document.getElementById('authGoogleBtn');
    if (googleBtn) googleBtn.disabled = true;
    try {
      setStatus('authStatus', tr('googleSigningIn'));
      const fbAuth = await waitForFirebaseAuth();
      if (!fbAuth) {
        setStatus('authStatus', tr('googleUnavailable'), 'error');
        return;
      }
      const provider = new window.firebase.auth.GoogleAuthProvider();
      provider.addScope('email');
      provider.addScope('profile');
      provider.setCustomParameters({ prompt: 'select_account' });
      const result = await fbAuth.signInWithPopup(provider);
      const idToken = await result.user.getIdToken();
      await completeFirebaseLogin({ idToken });
    } catch (err) {
      const code = err?.code || '';
      if (
        code === 'auth/popup-blocked'
        || code === 'auth/operation-not-supported-in-this-environment'
        || code === 'auth/cancelled-popup-request'
      ) {
        try {
          const fbAuth = getFirebaseAuth();
          if (!fbAuth) throw err;
          const provider = new window.firebase.auth.GoogleAuthProvider();
          provider.addScope('email');
          provider.addScope('profile');
          await fbAuth.signInWithRedirect(provider);
          return;
        } catch (redirErr) {
          setStatus('authStatus', redirErr?.message || tr('googleError'), 'error');
          return;
        }
      }
      if (code === 'auth/unauthorized-domain') {
        setStatus('authStatus', medium === 'hi' ? 'इस डोमेन के लिए Google लॉगिन अधिकृत नहीं है। कृपया ईमेल से लॉग इन करें।' : 'Google sign-in is not authorized for this domain yet. Please sign in with email.', 'error');
        return;
      }
      setStatus('authStatus', err?.message || tr('googleError'), 'error');
    } finally {
      if (googleBtn) googleBtn.disabled = false;
    }
  });

  document.getElementById('authForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const submitBtn = document.getElementById('authSubmitBtn');
    const mfaWrap = document.getElementById('authMfaWrap');
    const mfaInput = document.getElementById('authMfaInput');
    if (submitBtn?.disabled) return;
    if (submitBtn) submitBtn.disabled = true;

    try {
      const fd = new FormData(form);
      let res;
      if (pendingMfaChallenge && mfaWrap && !mfaWrap.hidden) {
        const totpCode = String(fd.get('totpCode') || '').trim();
        setStatus('authStatus', tr('authVerifyingCode'));
        res = await api('/api/auth/mfa-verify', {
          method: 'POST',
          body: { mfa_challenge: pendingMfaChallenge, totp_code: totpCode },
        });
      } else {
        const payload = {
          email: String(fd.get('email') || '').trim(),
          password: String(fd.get('password') || ''),
        };
        if (authMode === 'register') {
          payload.name = String(fd.get('name') || '').trim();
          payload.class = String(fd.get('class') || 'class12');
          payload.medium = String(fd.get('medium') || 'hi');
          setStatus('authStatus', tr('authCreating'));
        } else {
          setStatus('authStatus', tr('authSigningIn'));
        }
        res = await api(authMode === 'register' ? '/api/auth/register' : '/api/auth/login', {
          method: 'POST',
          body: payload,
        });
      }

      if (res && res.mfa_required) {
        pendingMfaChallenge = String(res.mfa_challenge || '');
        if (mfaWrap) mfaWrap.hidden = false;
        if (mfaInput) {
          mfaInput.required = true;
          mfaInput.value = '';
          mfaInput.focus();
        }
        setStatus('authStatus', tr('authMfaPrompt'));
        return;
      }

      pendingMfaChallenge = '';
      if (mfaWrap) mfaWrap.hidden = true;
      if (mfaInput) {
        mfaInput.required = false;
        mfaInput.value = '';
      }
      if (res?.csrfToken) syncCsrfToken(res.csrfToken);
      authToken = res.token || null;
      currentUser = res.user || null;
      if (currentUser?.student_class && typeof applyClassSelection === 'function') {
        try { localStorage.setItem('abhyas_class_uid', String(currentUser.id || '')); } catch { /* ignore */ }
        if (typeof saveSelectedClass === 'function') saveSelectedClass(currentUser.student_class);
        applyClassSelection(currentUser.student_class, 'authLogin');
      }
      updateSessionUi();
      closeAuthModal();
      const nextUrl = getSafeAuthRedirectTarget(res);
      if (nextUrl) {
        location.assign(nextUrl);
        return;
      }
      stripSigninQueryParam();
      window.dispatchEvent(new CustomEvent('abhyas:auth', { detail: { user: currentUser } }));
      const page = document.body.dataset.page;
      if (page === 'dashboard') initDashboard();
    } catch (err) {
      setStatus('authStatus', err.message, 'error');
    } finally {
      if (submitBtn) submitBtn.disabled = false;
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
  applyCustomAccent,
  getTheme: () => currentTheme,
  openAuthModal,
  activateFocusTrap,
  deactivateFocusTrap,
  renderSafeInline,
  renderMathInContainer,
  ensureKatexLoaded,
  ensureUrduFontLoaded,
  containsMathSyntax,
  decodeHtmlEntities,
  sanitizeHtmlToFragment,
  getLang: () => medium,
  getCsrfToken: () => csrfToken,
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
