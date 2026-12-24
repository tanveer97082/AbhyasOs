'use strict';

  // Persistent login uses HttpOnly PHP session cookies + CSRF header (no tokens stored in web storage).
  let authToken = null;
  let csrfToken = null;
  let currentUser = null;
  let medium = 'en';
  try { medium = localStorage.getItem('abhyas_lang') === 'hi' ? 'hi' : 'en'; } catch { /* ignore */ }

  let currentTheme = 'light';
  try {
    const savedTheme = localStorage.getItem('abhyas_theme');
    if (savedTheme === 'dark' || savedTheme === 'light' || savedTheme === 'sepia') {
      currentTheme = savedTheme;
      document.documentElement.setAttribute('data-theme', currentTheme);
    }
  } catch { /* ignore */ }

  const I18N = {
    en: {
      nav: { dashboard: 'Dashboard', notes: 'Notes', flashcards: 'Flashcards', revision: 'Revision', cbt: 'CBT', analytics: 'Analytics', feeds: 'Feeds', team: 'Team', admin: 'Admin' },
      bottom: { dashboard: 'Home', notes: 'Notes', revision: 'Revise', cbt: 'CBT', team: 'Team' },
      signIn: 'Sign In', signOut: 'Sign Out', guest: 'Guest session',
      langBtn: 'EN → हिं',
      footer: 'AbhyasOS · Class 6–12 BSEB/CBSE & NEET/JEE Study Portal',
      readNotes: 'Read Notes', practice: 'Practice',
      heroEyebrow: 'AbhyasOS · Bilingual Study Portal',
      heroTitle: 'Focused Study, Topic-Scoped Practice & Timed CBT Mocks',
      heroLead: 'Browse bilingual Class 6–12 BSEB & CBSE notes, practice only the MCQs tied to your current topic and exam tier, and run shared team mock tests with server-side scoring.',
      heroNotes: 'Open Notes Reader', heroCbt: 'Start CBT Exam', heroTeam: 'Join Team Hub',
      browseSubjects: 'Browse Subjects', quickRevision: 'Quick Revision', recentCbt: 'Recent CBT Attempts',
      notesTitle: 'Notes Reader & Scoped Practice', cbtTitle: 'CBT Exam Studio',
      fcTitle: 'Formula Pocket & Flashcards', revTitle: 'Mistake Book & Revision Hub',
      anaTitle: 'Test History & Analytics', feedsTitle: 'Official Notices, Feeds & Ebooks',
      teamTitle: 'Team Study Hub',
    },
    hi: {
      nav: { dashboard: 'डैशबोर्ड', notes: 'नोट्स', flashcards: 'फ़्लैशकार्ड', revision: 'रिवीज़न', cbt: 'CBT टेस्ट', analytics: 'एनालिटिक्स', feeds: 'सूचनाएँ', team: 'टीम हब', admin: 'एडमिन' },
      bottom: { dashboard: 'होम', notes: 'नोट्स', revision: 'रिवीज़न', cbt: 'टेस्ट', team: 'टीम' },
      signIn: 'लॉग इन', signOut: 'लॉग आउट', guest: 'अतिथि सत्र',
      langBtn: 'हिं → EN',
      footer: 'AbhyasOS · कक्षा 6–12 BSEB/CBSE और NEET/JEE अध्ययन पोर्टल',
      readNotes: 'नोट्स पढ़ें', practice: 'अभ्यास',
      heroEyebrow: 'AbhyasOS · द्विभाषी अध्ययन पोर्टल',
      heroTitle: 'केंद्रित अध्ययन, टॉपिक-आधारित अभ्यास और CBT मॉक टेस्ट',
      heroLead: 'कक्षा 6–12 BSEB व CBSE के हिंदी/अंग्रेज़ी नोट्स पढ़ें, केवल चुने हुए टॉपिक और परीक्षा स्तर के प्रश्न हल करें, और सर्वर-आधारित स्कोरिंग के साथ टीम टेस्ट दें।',
      heroNotes: 'नोट्स रीडर खोलें', heroCbt: 'CBT टेस्ट शुरू करें', heroTeam: 'टीम हब से जुड़ें',
      browseSubjects: 'विषय देखें', quickRevision: 'त्वरित रिवीज़न', recentCbt: 'हाल के CBT प्रयास',
      notesTitle: 'नोट्स रीडर और टॉपिक अभ्यास', cbtTitle: 'CBT परीक्षा स्टूडियो',
      fcTitle: 'फ़ॉर्मूला पॉकेट और फ़्लैशकार्ड', revTitle: 'मिस्टेक बुक और रिवीज़न हब',
      anaTitle: 'टेस्ट इतिहास और एनालिटिक्स', feedsTitle: 'आधिकारिक सूचनाएँ और ईबुक',
      teamTitle: 'टीम स्टडी हब',
    },
  };

  function tr(key) {
    return (I18N[medium] && I18N[medium][key]) || I18N.en[key] || key;
  }

  function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = String(v);
      else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v === true ? '' : String(v));
    }
    for (const child of children) {
      if (child === null || child === undefined || child === false) continue;
      node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
    }
    return node;
  }

  function clear(node) {
    if (!node) return;
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function setStatus(id, message, type = '') {
    const node = document.getElementById(id);
    if (!node) return;
    node.textContent = message;
    node.className = 'status' + (type ? ` is-${type}` : '');
  }

  function toast(message, type = 'info') {
    const region = document.getElementById('appToastRegion');
    if (!region || !message) return;
    const card = el('div', { class: `toast${type === 'ok' ? ' is-ok' : type === 'error' ? ' is-error' : ''}`, role: 'status', text: message });
    region.appendChild(card);
    requestAnimationFrame(() => card.classList.add('is-open'));
    setTimeout(() => {
      card.classList.remove('is-open');
      setTimeout(() => card.remove(), 220);
    }, type === 'error' ? 6000 : 3800);
  }

  // ---------------- Allowlisted DOMParser Sanitizer + KaTeX ----------------
  const ALLOWED_HTML_TAGS = new Set([
    'a', 'abbr', 'b', 'bdi', 'bdo', 'blockquote', 'br', 'caption', 'cite', 'code', 'dd', 'details',
    'div', 'dl', 'dt', 'em', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'i', 'img', 'li', 'mark',
    'ol', 'p', 'pre', 'q', 's', 'section', 'small', 'span', 'strong', 'sub', 'summary', 'sup',
    'table', 'tbody', 'td', 'tfoot', 'th', 'thead', 'tr', 'u', 'ul',
  ]);
  const ALLOWED_SVG_TAGS = new Set([
    'svg', 'g', 'defs', 'marker', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline',
    'polygon', 'text', 'tspan', 'lineargradient', 'radialgradient', 'stop', 'clippath', 'mask',
    'pattern', 'use',
  ]);
  const DROP_WITH_CONTENT = new Set([
    'script', 'style', 'iframe', 'object', 'applet', 'form', 'noscript', 'template',
    'foreignobject', 'annotation-xml', 'math', 'mtext', 'title',
    'animate', 'set', 'animatetransform', 'animatemotion',
  ]);
  const GLOBAL_ATTRS = new Set(['class', 'id', 'title', 'lang', 'dir', 'role', 'tabindex', 'hidden']);
  const SVG_ATTRS = new Set([
    'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'width', 'height', 'd',
    'points', 'transform', 'viewbox', 'preserveaspectratio', 'xmlns', 'fill', 'stroke',
    'stroke-width', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-linecap', 'stroke-linejoin',
    'stroke-miterlimit', 'stroke-opacity', 'fill-opacity', 'opacity', 'font-size', 'font-weight',
    'font-family', 'font-style', 'text-anchor', 'dy', 'dx', 'baseline-shift', 'marker-start',
    'marker-mid', 'marker-end', 'markerwidth', 'markerheight', 'markerunits', 'refx', 'refy',
    'orient', 'offset', 'stop-color', 'stop-opacity', 'gradientunits', 'gradienttransform',
    'spreadmethod', 'clippathunits', 'maskunits', 'maskcontentunits',
  ]);
  const SVG_CANONICAL_ATTR = {
    viewbox: 'viewBox', preserveaspectratio: 'preserveAspectRatio',
    markerwidth: 'markerWidth', markerheight: 'markerHeight', markerunits: 'markerUnits',
    refx: 'refX', refy: 'refY', gradientunits: 'gradientUnits', gradienttransform: 'gradientTransform',
    spreadmethod: 'spreadMethod', clippathunits: 'clipPathUnits', maskunits: 'maskUnits', maskcontentunits: 'maskContentUnits',
  };
  const SVG_TAG_CASE = {
    lineargradient: 'linearGradient', radialgradient: 'radialGradient', clippath: 'clipPath',
  };

  function isSafeHref(raw) {
    const val = String(raw || '').trim();
    if (!val || /^[\u0000-\u0020]*(javascript|vbscript|data):/i.test(val)) return false;
    return val.startsWith('#') || val.startsWith('/') || val.startsWith('./') || /^https?:\/\//i.test(val);
  }

  function isSafeImgSrc(raw) {
    const val = String(raw || '').trim();
    if (!val) return false;
    if (/^data:image\/(png|jpeg|jpg|gif|webp|svg\+xml);base64,/i.test(val)) return true;
    return isSafeHref(val);
  }

  function cloneSanitizedElement(srcEl) {
    const tag = srcEl.tagName.toLowerCase();
    if (DROP_WITH_CONTENT.has(tag)) return null;
    const isSvg = ALLOWED_SVG_TAGS.has(tag);
    if (!isSvg && !ALLOWED_HTML_TAGS.has(tag)) {
      const frag = document.createDocumentFragment();
      for (const ch of Array.from(srcEl.childNodes)) {
        const cloned = cloneSanitizedNode(ch);
        if (cloned) frag.appendChild(cloned);
      }
      return frag;
    }

    const out = isSvg
      ? document.createElementNS('http://www.w3.org/2000/svg', SVG_TAG_CASE[tag] || tag)
      : document.createElement(tag);

    for (const attr of Array.from(srcEl.attributes)) {
      const name = attr.name.toLowerCase();
      const val = attr.value;
      if (name.startsWith('on') || name === 'style' || name === 'srcdoc') continue;
      if (GLOBAL_ATTRS.has(name) || (isSvg && SVG_ATTRS.has(name))) {
        out.setAttribute(SVG_CANONICAL_ATTR[name] || name, val);
      } else if (tag === 'a' && (name === 'href' || name === 'target' || name === 'rel')) {
        if (name === 'href') {
          if (isSafeHref(val)) out.setAttribute('href', val.trim());
        } else if (name === 'target' && val === '_blank') {
          out.setAttribute('target', '_blank');
          out.setAttribute('rel', 'noopener noreferrer');
        } else if (name === 'rel') {
          out.setAttribute('rel', 'noopener noreferrer');
        }
      } else if (tag === 'img' && (name === 'src' || name === 'alt' || name === 'width' || name === 'height' || name === 'loading')) {
        if (name === 'src') {
          if (isSafeImgSrc(val)) out.setAttribute('src', val.trim());
        } else {
          out.setAttribute(name, val);
        }
      } else if ((tag === 'td' || tag === 'th') && (name === 'colspan' || name === 'rowspan')) {
        out.setAttribute(name, String(Math.max(1, parseInt(val, 10) || 1)));
      }
    }

    for (const ch of Array.from(srcEl.childNodes)) {
      const cloned = cloneSanitizedNode(ch);
      if (cloned) out.appendChild(cloned);
    }

    if (tag === 'table') {
      const wrap = document.createElement('div');
      wrap.className = 'table-scroll-wrap';
      wrap.appendChild(out);
      return wrap;
    }
    return out;
  }

  function cloneSanitizedNode(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      return document.createTextNode(node.textContent || '');
    }
    if (node.nodeType === Node.ELEMENT_NODE) {
      return cloneSanitizedElement(node);
    }
    return null;
  }

  function sanitizeHtmlToFragment(rawHtml) {
    const frag = document.createDocumentFragment();
    const text = String(rawHtml || '');
    if (!text) return frag;
    const parser = new DOMParser();
    const doc = parser.parseFromString(text, 'text/html');
    for (const child of Array.from(doc.body.childNodes)) {
      const safe = cloneSanitizedNode(child);
      if (safe) frag.appendChild(safe);
    }
    return frag;
  }

  function renderMathInContainer(container) {
    if (!container || typeof window.renderMathInElement !== 'function') return;
    try {
      window.renderMathInElement(container, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false },
          { left: '\\(', right: '\\)', display: false },
          { left: '\\[', right: '\\]', display: true },
        ],
        throwOnError: false,
      });
    } catch { /* ignore KaTeX parse errors on prose $ signs */ }
  }

  function renderSafeInline(container, rawTextOrHtml) {
    clear(container);
    container.appendChild(sanitizeHtmlToFragment(rawTextOrHtml));
    renderMathInContainer(container);
    return container;
  }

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
    if (currentTheme === 'dark') {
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
      const titleMap = { notes: 'notesTitle', cbt: 'cbtTitle', flashcards: 'fcTitle', revision: 'revTitle', analytics: 'anaTitle', feeds: 'feedsTitle', team: 'teamTitle' };
      if (titleMap[page]) h1.textContent = tr(titleMap[page]);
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
    if (currentUser) {
      if (indicator) indicator.textContent = `${currentUser.name} (${currentUser.role})`;
      if (authBtn) authBtn.textContent = tr('signOut');
      if (drawerName) drawerName.textContent = currentUser.name;
      if (drawerMeta) drawerMeta.textContent = `${currentUser.student_class || 'class12'} · ${currentUser.role}`;
    } else {
      if (indicator) indicator.textContent = tr('guest');
      if (authBtn) authBtn.textContent = tr('signIn');
      if (drawerName) drawerName.textContent = 'AbhyasOS';
      if (drawerMeta) drawerMeta.textContent = tr('guest');
    }
  }

  function openAuthModal() {
    const modal = document.getElementById('authModal');
    if (modal) modal.hidden = false;
  }

  function closeAuthModal() {
    const modal = document.getElementById('authModal');
    if (modal) modal.hidden = true;
  }

  function openNavDrawer() {
    const bd = document.getElementById('navDrawerBackdrop');
    const toggle = document.getElementById('mobileNavToggle');
    if (!bd) return;
    bd.hidden = false;
    bd.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => bd.classList.add('open'));
    if (toggle) toggle.setAttribute('aria-expanded', 'true');
  }

  function closeNavDrawer() {
    const bd = document.getElementById('navDrawerBackdrop');
    const toggle = document.getElementById('mobileNavToggle');
    if (!bd) return;
    bd.classList.remove('open');
    bd.setAttribute('aria-hidden', 'true');
    if (toggle) toggle.setAttribute('aria-expanded', 'false');
    setTimeout(() => { if (!bd.classList.contains('open')) bd.hidden = true; }, 190);
  }

  function initChrome() {
    updateThemeIcon();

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
      if (e.key === 'Escape') {
        closeNavDrawer();
        closeAuthModal();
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
      currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', currentTheme);
      try { localStorage.setItem('abhyas_theme', currentTheme); } catch { /* ignore */ }
      updateThemeIcon();
      toast(currentTheme === 'dark' ? (medium === 'hi' ? 'डार्क मोड' : 'Obsidian Dark Mode') : (medium === 'hi' ? 'लाइट मोड' : 'Studio Light Mode'), 'info');
    });

    document.getElementById('authBtn')?.addEventListener('click', async () => {
      if (currentUser) {
        try { await api('/api/auth/logout', { method: 'POST' }); } catch { /* ignore */ }
        authToken = null;
        csrfToken = null;
        currentUser = null;
        updateSessionUi();
        toast(medium === 'hi' ? 'सफलतापूर्वक लॉग आउट हुए।' : 'Signed out.', 'info');
        window.dispatchEvent(new CustomEvent('abhyas:auth', { detail: { user: null } }));
        if (document.body.dataset.page === 'dashboard') initDashboard();
      } else {
        openAuthModal();
      }
    });

    document.getElementById('authModalClose')?.addEventListener('click', closeAuthModal);

    let authMode = 'login';
    document.querySelectorAll('[data-auth-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        authMode = btn.dataset.authTab === 'register' ? 'register' : 'login';
        document.querySelectorAll('[data-auth-tab]').forEach((b) => b.classList.toggle('is-active', b === btn));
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

  let pendingPaperSession = null;

  window.AbhyasApp = {
    api,
    el,
    clear,
    setStatus,
    toast,
    openAuthModal,
    renderSafeInline,
    renderMathInContainer,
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

  // ---------------- Dashboard ----------------
  async function initDashboard() {
    const classSel = document.getElementById('dashClassFilter');
    const grid = document.getElementById('dashSubjectsGrid');
    const historyBox = document.getElementById('dashHistory');

    async function loadSubjects() {
      if (!grid || !classSel) return;
      clear(grid);
      try {
        const data = await api(`/api/subjects?class=${encodeURIComponent(classSel.value)}`);
        for (const s of data.subjects || []) {
          const chaptersCount = Array.isArray(s.c) ? s.c.length : 0;
          const card = el(
            'div',
            { class: 'card subject-card' },
            el('span', { class: 'badge', text: s.s || s.i }),
            el('h3', { text: medium === 'hi' ? (s.h || s.e) : (s.e || s.h) }),
            el('p', { class: 'muted', text: `${chaptersCount} chapters · ${medium === 'hi' ? (s.e || '') : (s.h || '')}` }),
            el('div', { class: 'actions' },
              el('a', {
                class: 'btn btn-sm btn-primary',
                href: `/notes?class=${encodeURIComponent(classSel.value)}&subject=${encodeURIComponent(s.i)}`,
                text: tr('readNotes'),
              }),
              el('a', {
                class: 'btn btn-sm',
                href: `/cbt?class=${encodeURIComponent(classSel.value)}&subject=${encodeURIComponent(s.i)}`,
                text: tr('practice'),
              })
            )
          );
          grid.appendChild(card);
        }
      } catch (err) {
        grid.appendChild(el('div', { class: 'card empty-state', text: err.message }));
      }
    }

    if (classSel && !classSel.dataset.bound) {
      classSel.dataset.bound = '1';
      classSel.addEventListener('change', loadSubjects);
    }
    await loadSubjects();

    if (!authToken && !currentUser) {
      if (historyBox) historyBox.textContent = medium === 'hi'
        ? 'सिंक की गई प्रोग्रेस, बुकमार्क और CBT इतिहास देखने के लिए साइन इन करें।'
        : 'Sign in to view synced mastery, bookmarks, and CBT history.';
      return;
    }

    try {
      const prog = await api('/api/progress');
      document.getElementById('kpiTopics').textContent = String(prog.summary?.topicsTracked ?? 0);
      document.getElementById('kpiTests').textContent = String(prog.summary?.testsCompleted ?? 0);
      document.getElementById('kpiAccuracy').textContent = `${prog.summary?.avgAccuracyPct ?? 0}%`;

      if (historyBox) {
        clear(historyBox);
        const rows = prog.history || [];
        if (rows.length === 0) {
          historyBox.textContent = medium === 'hi' ? 'अभी कोई पूर्ण CBT प्रयास नहीं है।' : 'No completed CBT attempts yet.';
        } else {
          const tbody = el('tbody');
          for (const h of rows) {
            tbody.appendChild(el('tr', {},
              el('td', { text: `${h.subject_id} (${h.class_id})` }),
              el('td', { text: String(h.tier).toUpperCase() }),
              el('td', { text: `${h.score} / ${h.max_score}` }),
              el('td', { text: `${h.accuracy_pct}%` }),
              el('td', { text: h.submitted_at || '' })
            ));
          }
          historyBox.appendChild(el('div', { class: 'table-wrap' },
            el('table', {},
              el('thead', {}, el('tr', {},
                el('th', { text: 'Subject' }),
                el('th', { text: 'Tier' }),
                el('th', { text: 'Score' }),
                el('th', { text: 'Accuracy' }),
                el('th', { text: 'Date' })
              )),
              tbody
            )
          ));
        }
      }
    } catch (_err) {
      if (historyBox) historyBox.textContent = 'Unable to load progress right now.';
    }
  }

  // ---------------- Notes Reader (Bilingual + Topic-by-Topic + Inline Tier Recall) ----------------
  function initTeam() {
    const details = document.getElementById('teamDetails');
    const codeInput = document.getElementById('teamCodeInput');
    const teamClassSel = document.getElementById('teamCreateClass');
    const teamSubjSel = document.getElementById('teamCreateSubject');

    async function refreshTeamSubjects() {
      if (!teamClassSel || !teamSubjSel) return;
      try {
        const res = await api(`/api/subjects?class=${encodeURIComponent(teamClassSel.value)}`);
        const list = res.subjects || [];
        clear(teamSubjSel);
        teamSubjSel.appendChild(el('option', { value: '', text: medium === 'hi' ? 'विषय चुनें…' : 'Select subject…' }));
        for (const s of list) {
          const label = medium === 'hi' ? `${s.h || s.e} (${s.e || s.i})` : `${s.e || s.h}`;
          teamSubjSel.appendChild(el('option', { value: s.i, text: label }));
        }
      } catch (_e) { /* keep existing */ }
    }

    if (teamClassSel) {
      teamClassSel.addEventListener('change', refreshTeamSubjects);
    }
    refreshTeamSubjects();

    function buildLiveInviteUrl(t) {
      if (t.inviteUrl && /^https?:\/\//i.test(t.inviteUrl)) return t.inviteUrl;
      const origin = (t.appOrigin || window.location.origin).replace(/\/+$/, '');
      return `${origin}/?team=${encodeURIComponent(t.code)}`;
    }

    function renderTeam(data) {
      const t = data.team;
      const inviteUrl = buildLiveInviteUrl(t);
      const isHi = medium === 'hi';
      details.hidden = false;
      clear(details);

      const inviteCard = el('div', { class: 'team-invite-card' },
        el('div', { class: 'team-invite-top' },
          el('div', { class: 'stack', style: 'gap:4px;' },
            el('div', { class: 'actions' },
              el('span', { class: 'badge', text: isHi ? `टीम लॉबी · ${t.memberCount ?? 1}/${t.maxMembers ?? 50}` : `LIVE LOBBY · ${t.memberCount ?? 1}/${t.maxMembers ?? 50} Joined` }),
              el('span', { class: 'badge badge-spark', text: `${t.classId} · ${t.subjectId} · ${String(t.tier).toUpperCase()}` })
            ),
            el('h2', { style: 'margin:4px 0 0;', text: t.name }),
            t.ownerName ? el('p', { class: 'muted', style: 'margin:0;', text: `${isHi ? 'होस्ट' : 'Host'}: ${t.ownerName}` }) : null
          ),
          el('a', {
            class: 'btn btn-primary',
            href: `/cbt?team=${encodeURIComponent(t.code)}&class=${encodeURIComponent(t.classId)}&subject=${encodeURIComponent(t.subjectId)}&tier=${encodeURIComponent(t.tier)}`,
            text: isHi ? '▶ टीम टेस्ट शुरू करें' : '▶ Start Team Test',
          })
        ),
        el('div', { class: 'team-code-banner' },
          el('div', {},
            el('div', { class: 'muted', style: 'font-size:11px;font-weight:700;text-transform:uppercase;', text: isHi ? 'रूम कोड' : 'Room Code' }),
            el('div', { class: 'team-code-mono', text: t.code })
          ),
          el('div', { class: 'team-invite-url', text: inviteUrl }),
          el('div', { class: 'actions' },
            el('button', {
              type: 'button',
              class: 'btn btn-sm btn-primary',
              text: isHi ? 'लिंक कॉपी करें' : 'Copy Invite Link',
              onclick: () => copyText(inviteUrl, isHi ? 'टीम इनवाइट लिंक कॉपी हुआ!' : 'Invite link copied!'),
            }),
            el('button', {
              type: 'button',
              class: 'btn btn-sm',
              text: isHi ? 'कोड कॉपी' : 'Copy Code',
              onclick: () => copyText(t.code, isHi ? `कोड ${t.code} कॉपी हुआ!` : `Code ${t.code} copied!`),
            }),
            el('button', {
              type: 'button',
              class: 'btn btn-sm',
              text: isHi ? 'शेयर करें' : 'Share',
              onclick: async () => {
                const msg = `Join my AbhyasOS Team Test (${t.name} · ${t.subjectId} ${String(t.tier).toUpperCase()})! Code: ${t.code}\n${inviteUrl}`;
                if (navigator.share) {
                  try { await navigator.share({ title: `AbhyasOS Team: ${t.name}`, text: msg, url: inviteUrl }); return; } catch { /* fall through */ }
                }
                copyText(msg, isHi ? 'शेयर संदेश कॉपी किया गया!' : 'Share message copied!');
              },
            })
          )
        )
      );

      if (Array.isArray(data.leaderboard)) {
        const tbody = el('tbody');
        data.leaderboard.forEach((m, i) => {
          tbody.appendChild(el('tr', {},
            el('td', { text: `#${i + 1}` }),
            el('td', { text: m.name }),
            el('td', { text: m.role }),
            el('td', { text: String(m.best_score) }),
            el('td', { text: String(m.tests_taken) })
          ));
        });
        inviteCard.appendChild(el('div', { class: 'table-wrap' },
          el('table', {},
            el('thead', {}, el('tr', {},
              el('th', { text: 'Rank' }),
              el('th', { text: 'Student' }),
              el('th', { text: 'Role' }),
              el('th', { text: 'Best Score' }),
              el('th', { text: 'Tests' })
            )),
            tbody
          )
        ));
      }

      details.appendChild(inviteCard);
    }

    async function lookup(code) {
      if (!code) return;
      try {
        const data = await api(`/api/team/${encodeURIComponent(code)}`);
        renderTeam(data);
        setStatus('teamStatus', `Loaded team lobby ${data.team.code}.`, 'ok');
      } catch (err) {
        setStatus('teamStatus', err.message, 'error');
      }
    }

    document.getElementById('teamCreateForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!authToken && !currentUser) { openAuthModal(); return; }
      const fd = new FormData(e.target);
      try {
        const data = await api('/api/team/create', {
          method: 'POST',
          body: {
            name: String(fd.get('name')),
            class: String(fd.get('class')),
            subject: String(fd.get('subject')),
            tier: String(fd.get('tier')),
            maxMembers: Number(fd.get('maxMembers') || 50),
          },
        });
        codeInput.value = data.team.code;
        await lookup(data.team.code);
        toast(medium === 'hi' ? `टीम रूम ${data.team.code} तैयार है!` : `Team room ${data.team.code} created!`, 'ok');
      } catch (err) {
        setStatus('teamStatus', err.message, 'error');
      }
    });

    document.getElementById('teamJoinForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!authToken && !currentUser) { openAuthModal(); return; }
      const code = codeInput.value.trim().toUpperCase();
      try {
        await api('/api/team/join', { method: 'POST', body: { code } });
        await lookup(code);
        toast(medium === 'hi' ? `टीम ${code} से जुड़े!` : `Joined team ${code}!`, 'ok');
      } catch (err) {
        setStatus('teamStatus', err.message, 'error');
      }
    });

    document.getElementById('teamLookupBtn')?.addEventListener('click', () => lookup(codeInput.value.trim().toUpperCase()));
    if (codeInput.value.trim()) lookup(codeInput.value.trim().toUpperCase());
  }

  // ---------------- Cookie / Privacy Consent Banner ----------------
  function initCookieBanner() {
    const banner = document.getElementById('cookieBanner');
    const acceptBtn = document.getElementById('cookieAcceptBtn');
    if (!banner || !acceptBtn) return;
    try {
      if (localStorage.getItem('abhyas_cookie_consent') === 'true') {
        banner.hidden = true;
        return;
      }
    } catch { /* localStorage unavailable; show banner once per session */ }
    banner.hidden = false;
    acceptBtn.addEventListener('click', () => {
      try { localStorage.setItem('abhyas_cookie_consent', 'true'); } catch { /* ignore */ }
      banner.hidden = true;
    });
  }

  // ---------------- Settings / Profile Page ----------------
  function initSettings() {
    const { api, el, clear, setStatus, toast } = ctx();
    const form = document.getElementById('profileForm');
    const msg = document.getElementById('profileMsg');
    const saveBtn = document.getElementById('profileSaveBtn');
    const status = document.getElementById('settingsStatus');
    const isHi = medium === 'hi';
    if (!form || !saveBtn) return;

    async function loadProfile() {
      try {
        const res = await api('/api/profile');
        const p = res.profile || {};
        const setVal = (name, value) => {
          const input = form.elements[name];
          if (!input) return;
          if (input.type === 'checkbox') input.checked = !!value;
          else input.value = value ?? '';
        };
        setVal('name', p.name);
        setVal('email', p.email);
        setVal('studentClass', p.student_class);
        setVal('board', p.board);
        setVal('medium', p.medium);
        setVal('targetExam', p.target_exam);
        setVal('biharDistrict', p.bihar_district);
        setVal('dailyGoal', p.daily_goal);
        setVal('avatar', p.avatar);
        setVal('phone', p.phone);
        setVal('city', p.city);
        if (status) setStatus('settingsStatus', isHi ? 'प्रोफ़ाइल लोड हो गया है।' : 'Profile loaded.', 'ok');
      } catch (err) {
        if (status) setStatus('settingsStatus', err.message, 'error');
        // Guest / not signed in: form stays empty; saving will prompt sign-in.
      }
    }

    saveBtn.addEventListener('click', async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const payload = {
        name: String(fd.get('name') || '').trim(),
        studentClass: String(fd.get('studentClass') || '').trim(),
        board: String(fd.get('board') || 'bseb').trim(),
        medium: String(fd.get('medium') || 'hi').trim(),
        targetExam: String(fd.get('targetExam') || '').trim(),
        biharDistrict: String(fd.get('biharDistrict') || '').trim(),
        dailyGoal: String(fd.get('dailyGoal') || '').trim(),
        avatar: String(fd.get('avatar') || '').trim(),
        phone: String(fd.get('phone') || '').trim(),
        city: String(fd.get('city') || '').trim(),
      };
      try {
        const res = await api('/api/profile', { method: 'PUT', body: payload });
        if (msg) { msg.textContent = isHi ? 'प्रोफ़ाइल सेव कर दिया गया है।' : 'Profile saved.'; msg.className = 'muted'; }
        toast(isHi ? 'प्रोफ़ाइल सेव हो गया।' : 'Profile saved.', 'ok');
        if (status) setStatus('settingsStatus', isHi ? 'प्रोफ़ाइल अपडेट हुआ।' : 'Profile updated.', 'ok');
      } catch (err) {
        if (msg) { msg.textContent = err.message; msg.className = 'muted is-error'; }
        if (status) setStatus('settingsStatus', err.message, 'error');
        toast(err.message, 'error');
      }
    });

    document.getElementById('profileResetBtn')?.addEventListener('click', () => { form.reset(); loadProfile(); });

    // ---- Self-service password reset ----
    const reqForm = document.getElementById('resetRequestForm');
    const resetForm = document.getElementById('resetForm');
    const reqMsg = document.getElementById('resetRequestMsg');
    const resetMsg = document.getElementById('resetMsg');
    const resetCancel = document.getElementById('resetCancelBtn');

    if (reqForm) {
      reqForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(reqForm);
        try {
          const res = await api('/api/auth/password-reset-request', { method: 'POST', body: { email: String(fd.get('email') || '') } });
          if (reqMsg) { reqMsg.textContent = res.message || (isHi ? 'रिसेट लिंक भेज दिया गया है।' : 'Reset link issued.'); reqMsg.className = 'status is-ok'; }
          const token = res.reset_token;
          if (token) {
            // Show the reset form with the token pre-filled for local testing
            resetForm.hidden = false;
            const tokInput = resetForm.elements['token'];
            if (tokInput) tokInput.value = token;
            toast(isHi ? 'टोकन जारी किया गया।' : 'Reset token issued.', 'ok');
          }
        } catch (err) {
          if (reqMsg) { reqMsg.textContent = err.message; reqMsg.className = 'status is-error'; }
          toast(err.message, 'error');
        }
      });
    }

    if (resetForm) {
      resetForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(resetForm);
        try {
          const res = await api('/api/auth/password-reset', { method: 'POST', body: { token: String(fd.get('token') || ''), password: String(fd.get('password') || '') } });
          if (resetMsg) { resetMsg.textContent = res.message || (isHi ? 'पासवर्ड रिसेट हो गया है।' : 'Password reset.'); resetMsg.className = 'status is-ok'; }
          resetForm.reset();
          resetForm.hidden = true;
          toast(isHi ? 'पासवर्ड रिसेट हो गया।' : 'Password reset.', 'ok');
        } catch (err) {
          if (resetMsg) { resetMsg.textContent = err.message; resetMsg.className = 'status is-error'; }
          toast(err.message, 'error');
        }
      });
      resetCancel?.addEventListener('click', () => { resetForm.reset(); resetForm.hidden = true; resetMsg.textContent = ''; });
    }

    loadProfile();
  }

  // ---------------- Global Search (chapters, topics, formulas, notices) ----------------
  function initGlobalSearch() {
    const { api, el, clear, setStatus, toast } = ctx();
    const btn = document.getElementById('globalSearchBtn');
    const modal = document.getElementById('globalSearchModal');
    const input = document.getElementById('globalSearchInput');
    const results = document.getElementById('globalSearchResults');
    const empty = document.getElementById('globalSearchEmpty');
    const closeBtn = document.getElementById('searchModalClose');
    if (!btn || !modal || !input || !results) return;

    let subjectsCache = null;

    async function loadSubjects() {
      if (subjectsCache) return subjectsCache;
      try {
        const res = await api('/api/subjects?class=class12');
        subjectsCache = res.subjects || [];
      } catch { subjectsCache = []; }
      return subjectsCache;
    }

    function escapeHtml(t) {
      const d = document.createElement('div');
      d.textContent = t;
      return d.innerHTML;
    }

    function renderResults(items) {
      clear(results);
      if (!items || items.length === 0) {
        results.hidden = true;
        empty.hidden = false;
        return;
      }
      results.hidden = false;
      empty.hidden = true;
      for (const it of items) {
        const card = el('div', { class: 'row-item' });
        const left = el('div', { style: 'flex:1; min-width:0;' });
        const title = el('strong', { text: it.title });
        const sub = el('p', { class: 'muted', style: 'font-size:12px; margin:2px 0 0;', text: it.subtitle || '' });
        left.appendChild(title);
        left.appendChild(sub);
        const right = el('div', { style: 'flex-shrink:0;' });
        if (it.url) {
          right.appendChild(el('a', {
            class: 'btn btn-sm btn-primary',
            href: it.url,
            text: medium === 'hi' ? 'खोलें' : 'Open',
          }));
        }
        card.appendChild(left);
        card.appendChild(right);
        results.appendChild(card);
      }
    }

    async function runSearch(q) {
      const term = q.trim().toLowerCase();
      if (term === '') { results.hidden = true; empty.hidden = true; return; }
      const items = [];
      const subjects = await loadSubjects();

      // Search chapters across subjects
      for (const s of subjects) {
        if (!Array.isArray(s.c)) continue;
        for (const ch of s.c) {
          if (!Array.isArray(ch)) continue;
          const titleHi = (ch.h || '');
          const titleEn = (ch.e || '');
          const haystack = (titleHi + ' ' + titleEn + ' ' + (s.e || '')).toLowerCase();
          if (haystack.includes(term)) {
            items.push({
              title: medium === 'hi' ? (titleHi || titleEn) : (titleEn || titleHi),
              subtitle: `${(s.e || s.h || '')} · Ch ${ch.i} · ${ch.m || ''}`,
              url: `/notes?class=class12&subject=${encodeURIComponent(s.i)}&id=${ch.i}`,
            });
            if (items.length >= 20) break;
          }
        }
        if (items.length >= 20) break;
      }

      // Search notices via feeds
      try {
        const feed = await api('/api/feeds/official?type=notices');
        const notices = (feed.notices || feed.data || []) || [];
        for (const n of notices) {
          const haystack = ((n.title || '') + ' ' + (n.source || '') + ' ' + (n.year || '')).toLowerCase();
          if (haystack.includes(term)) {
            items.push({
              title: n.title || 'Official Notice',
              subtitle: `${n.source || ''} · ${n.year || ''}`,
              url: n.url || '#',
            });
            if (items.length >= 20) break;
          }
        }
      } catch { /* notices optional */ }

      renderResults(items);
    }

    function open() {
      modal.hidden = false;
      input.focus();
      input.value = '';
      renderResults([]);
    }

    function close() {
      modal.hidden = true;
      input.value = '';
      renderResults([]);
    }

    btn.addEventListener('click', open);
    closeBtn?.addEventListener('click', close);
    modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
    input.addEventListener('input', (e) => runSearch(e.target.value));
    input.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  }

  // Boot: restore persistent HttpOnly PHP session cookie automatically across page refreshes
  async function bootApp() {
    initChrome();
    initCookieBanner();
    initGlobalSearch();
    applyGlobalLang();
    // Register basic PWA service worker (same-origin, HTTPS/localhost)
    if ('serviceWorker' in navigator && location.protocol === 'https:' && location.hostname !== 'localhost') {
      try { await navigator.serviceWorker.register('/sw.js', { scope: '/' }); } catch { /* ignore */ }
    }
    try {
      const me = await api('/api/auth/me');
      if (me && me.user) {
        currentUser = me.user;
        updateSessionUi();
        window.dispatchEvent(new CustomEvent('abhyas:auth', { detail: { user: currentUser } }));
      }
    } catch {
      // Guest session is expected when not logged in
    }
    const page = document.body.dataset.page;
    if (page === 'dashboard') initDashboard();
    else if (page === 'notes') initNotes();
    else if (page === 'cbt') initCbt();
    else if (page === 'team') initTeam();
    else if (page === 'settings') initSettings();
  }
  // bootApp() is invoked from print.js (last-loaded script) so all page
  // modules (notes-reader, cbt-engine, features) are defined first.

