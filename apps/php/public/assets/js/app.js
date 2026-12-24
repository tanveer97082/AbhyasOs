(() => {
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
  };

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
  function initNotes() {
    const cls = document.getElementById('notesClass');
    const subj = document.getElementById('notesSubject');
    const chSel = document.getElementById('notesChapter');
    const topicSel = document.getElementById('notesTopic');
    const tierSel = document.getElementById('notesTier');
    const modeBtn = document.getElementById('notesModeToggleBtn');
    const reader = document.getElementById('notesReader');

    let lastChapterData = null;
    let topicMode = true;
    let activeTopicIdx = 0;
    let inlineTierFilter = '';
    let currentChaptersMeta = [];

    const params = new URLSearchParams(window.location.search);
    if (params.get('class') && Array.from(cls.options).some((o) => o.value === params.get('class'))) {
      cls.value = params.get('class');
    }
    const urlSubj = params.get('subject') || '';
    const urlCh = params.get('id') || '';

    function buildStructuredProseHtml(ch, isHi, isUrdu) {
      const htmlSrc = isHi
        ? (ch.fullNotesHtml || ch.fullNotesHtmlEn || '')
        : (ch.fullNotesHtmlEn || ch.fullNotesHtml || '');
      if (htmlSrc && String(htmlSrc).trim().length > 0) {
        return String(htmlSrc);
      }
      // Fallback: synthesize structured sections from overview + keyPointGroups + importantFacts + table
      const parts = [];
      const overview = isHi ? (ch.overview || ch.overviewEn || '') : (ch.overviewEn || ch.overview || '');
      if (overview) {
        parts.push(`<section class="ncert-subtopic"><h2>${isHi ? 'अध्याय सारांश' : 'Chapter Overview'}</h2><p>${overview}</p></section>`);
      }
      const groups = (isHi ? (ch.keyPointGroups || ch.keyPointGroupsEn) : (ch.keyPointGroupsEn || ch.keyPointGroups)) || [];
      for (const g of groups) {
        const lis = (g.points || []).map((pt) => `<li>${pt}</li>`).join('');
        parts.push(`<section class="ncert-subtopic"><h2>${g.heading || (isHi ? 'मुख्य बिंदु' : 'Key Points')}</h2><ul>${lis}</ul></section>`);
      }
      const tbl = isHi ? (ch.table || ch.tableEn) : (ch.tableEn || ch.table);
      if (tbl && Array.isArray(tbl.headers) && tbl.headers.length > 0) {
        const ths = tbl.headers.map((h) => `<th>${h}</th>`).join('');
        const trs = (tbl.rows || []).map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('');
        parts.push(`<section class="ncert-subtopic"><h2>${tbl.title || (isHi ? 'मुख्य तालिका' : 'Summary Table')}</h2><table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></section>`);
      }
      const facts = (isHi ? (ch.importantFacts || ch.importantFactsEn) : (ch.importantFactsEn || ch.importantFacts)) || [];
      if (facts.length > 0) {
        const flis = facts.map((f) => `<li>${f}</li>`).join('');
        parts.push(`<section class="ncert-subtopic"><div class="vvi-box"><h3>${isUrdu ? 'امتحان کے اہم نکات' : isHi ? 'परीक्षा-उपयोगी मुख्य तथ्य' : 'High-Yield Board & Exam Facts'}</h3><ul>${flis}</ul></div></section>`);
      }
      return parts.join('');
    }

    function extractTopics(ch, payload, isHi) {
      const isUrdu = /^urdu/i.test(payload.subjectId || subj.value);
      const rawHtml = buildStructuredProseHtml(ch, isHi, isUrdu);
      const safeDoc = sanitizeHtmlToFragment(rawHtml);
      const host = document.createElement('div');
      host.appendChild(safeDoc);

      const sections = Array.from(host.querySelectorAll('section.ncert-subtopic'));
      const ncertTopics = Array.isArray(ch.ncertTopics) ? ch.ncertTopics : [];
      const topics = [];

      const matchTaxonomyForHeading = (headingText) => {
        const codeMatch = String(headingText || '').match(/\b(\d+\.\d+)\b/);
        const code = codeMatch ? codeMatch[1] : '';
        if (code) {
          const hit = ncertTopics.find((nt) => String(nt.code || '') === code);
          return hit ? { topicId: hit.id, topicCode: hit.code || code } : { topicId: '', topicCode: code };
        }
        const lower = String(headingText || '').toLowerCase();
        const byTitle = ncertTopics.find((nt) => {
          const en = String(nt.titleEn || '').trim().toLowerCase();
          const hi = String(nt.titleHi || '').trim().toLowerCase();
          return (en.length >= 5 && lower.includes(en)) || (hi.length >= 4 && lower.includes(hi));
        });
        return byTitle ? { topicId: byTitle.id || '', topicCode: byTitle.code || '' } : { topicId: '', topicCode: '' };
      };

      if (sections.length > 0) {
        sections.forEach((sec, idx) => {
          const headingEl = sec.querySelector('h2, h3');
          const title = (headingEl?.textContent || '').replace(/\s+/g, ' ').trim() || `${isHi ? 'टॉपिक' : 'Topic'} ${idx + 1}`;
          const taxMeta = matchTaxonomyForHeading(title);
          topics.push({
            index: idx,
            title,
            topicId: taxMeta.topicId,
            topicCode: taxMeta.topicCode,
            fragmentNode: sec,
          });
        });
      } else {
        // Fallback split by top-level H2/H3 nodes
        let currentWrap = document.createElement('div');
        let currentTitle = '';
        const flush = () => {
          if (currentWrap.childNodes.length === 0) return;
          const idx = topics.length;
          const title = currentTitle || `${isHi ? 'अध्याय' : 'Topic'} ${idx + 1}`;
          const taxMeta = matchTaxonomyForHeading(title);
          topics.push({ index: idx, title, topicId: taxMeta.topicId, topicCode: taxMeta.topicCode, fragmentNode: currentWrap });
          currentWrap = document.createElement('div');
        };
        for (const child of Array.from(host.childNodes)) {
          if (child.nodeType === Node.ELEMENT_NODE && (child.tagName === 'H2' || child.tagName === 'H3')) {
            if (currentWrap.childNodes.length > 0) flush();
            currentTitle = (child.textContent || '').replace(/\s+/g, ' ').trim();
          }
          currentWrap.appendChild(child);
        }
        flush();
      }

      if (topics.length === 0) {
        topics.push({
          index: 0,
          title: (isHi ? (ch.titleHindi || ch.titleEnglish) : (ch.titleEnglish || ch.titleHindi)) || `Chapter ${payload.chapterId}`,
          topicId: '',
          topicCode: '',
          fragmentNode: host,
        });
      }
      return { topics, fullFragment: host, isUrdu };
    }

    function mcqTierOf(m) {
      const layer = Number(m.layer || 0);
      const level = String(m.level || '').toUpperCase();
      const diff = String(m.difficulty || '').toLowerCase();
      const source = String(m.source || '').toLowerCase();
      if (layer === 1 || level === 'L1' || diff === 'easy' || diff === 'foundation') return 'foundation';
      if (layer === 4 || level === 'L4' || diff === 'hard' || diff === 'jee' || source === 'jee' || source === 'advanced') return 'jee';
      if (layer === 3 || level === 'L3' || diff === 'neet' || source === 'neet' || source === 'pyq') return 'neet';
      return 'board';
    }

    const PHP_TOPIC_STOPWORDS = new Set([
      'the', 'and', 'for', 'with', 'from', 'that', 'this', 'what', 'which', 'when', 'where', 'how', 'why',
      'unit', 'units', 'formula', 'value', 'following', 'dimensional', 'dimension', 'properties', 'property',
      'introduction', 'overview', 'example', 'examples', 'solved', 'exercise', 'final', 'law', 'type', 'types',
      'topic', 'chapter', 'ncert', 'bseb', 'between', 'due', 'body', 'point', 'space', 'free', 'form', 'placed',
      'एवं', 'और', 'के', 'का', 'की', 'में', 'पर', 'से', 'को', 'द्वारा', 'एक', 'तथा', 'है', 'हैं', 'होता', 'होती',
      'क्या', 'कौन', 'क्यों', 'निम्न', 'निम्नलिखित', 'मात्रक', 'विमा', 'विमीय', 'सूत्र', 'मान', 'अध्याय', 'टॉपिक',
      'भूमिका', 'परिचय', 'उदाहरण', 'अभ्यास', 'प्रश्न', 'गुण', 'नियम', 'परिभाषा', 'सही', 'बीच', 'क्रमशः', 'अंतिम',
    ]);

    function topicTokensOf(raw) {
      return String(raw || '')
        .replace(/<[^>]*>/g, ' ')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 3 && !PHP_TOPIC_STOPWORDS.has(w));
    }

    function filterInlineMcqs(allMcqs, topicObj, wantTier) {
      let pool = Array.isArray(allMcqs) ? allMcqs.slice() : [];
      if (topicSel.value) {
        const want = topicSel.value;
        pool = pool.filter((m) => String(m.topicId || '') === want || String(m.subTopicId || '') === want || String(m.topicId || '').startsWith(`${want}-`));
      } else if (topicMode && topicObj) {
        const targetId = String(topicObj.topicId || '').trim();
        const targetCode = String(topicObj.topicCode || '').trim();
        const titleToks = Array.from(new Set(topicTokensOf(topicObj.title || '')));
        pool = pool.filter((m) => {
          const mid = String(m.topicId || '').trim();
          const msub = String(m.subTopicId || '').trim();
          const mcode = String(m.topicCode || '').trim();
          const idMatch = targetId && (mid === targetId || msub === targetId || mid.startsWith(`${targetId}-`));
          const codeMatch = targetCode && (mcode === targetCode || mcode.startsWith(`${targetCode}.`));
          if (idMatch || codeMatch) return true;
          const mRootCode = mcode.split('.').slice(0, 2).join('.');
          const hasDifferentTag = (targetId && mid && mid.includes('-t')) || (targetCode && mRootCode && mRootCode !== targetCode);
          const qHay = `${m.question || ''} ${m.questionEn || ''} ${(m.options || []).join(' ')} ${(m.optionsEn || []).join(' ')}`.replace(/<[^>]*>/g, ' ').toLowerCase();
          let hits = 0;
          let score = 0;
          for (const w of titleToks) {
            if (qHay.includes(w)) { hits++; score += w.length >= 6 ? 6 : 4; }
          }
          if (hasDifferentTag) return hits >= 2 || score >= 6;
          return score >= 4;
        });
      }

      if (wantTier) {
        pool = pool.filter((m) => mcqTierOf(m) === wantTier);
      }
      return pool;
    }

    function renderChapter(payload) {
      clear(reader);
      const ch = payload.chapter || {};
      const isHi = medium === 'hi';
      const title = isHi ? (ch.titleHindi || ch.titleEnglish) : (ch.titleEnglish || ch.titleHindi);
      const extracted = extractTopics(ch, payload, isHi);
      const topics = extracted.topics;
      const isUrdu = extracted.isUrdu;

      if (activeTopicIdx >= topics.length) activeTopicIdx = 0;
      const canStep = topicMode && topics.length > 1;
      const activeTopic = topics[activeTopicIdx] || topics[0];

      // Chapter Header Banner
      reader.appendChild(el('div', { class: `card stack${isUrdu ? ' rtl-urdu' : ''}`, dir: isUrdu ? 'rtl' : null },
        el('div', { class: 'actions', style: 'justify-content:space-between;' },
          el('span', { class: 'badge', text: `${payload.subjectId} · Ch ${payload.chapterId}${ch.bsebMarksRange ? ` · ${ch.bsebMarksRange}` : ''}` }),
          el('span', { class: 'muted', text: `${topics.length} ${isHi ? 'टॉपिक' : 'Topics'} · ${Array.isArray(ch.mcqs) ? ch.mcqs.length : 0} MCQs` })
        ),
        el('h2', { text: title || `Chapter ${payload.chapterId}` })
      ));

      // Topic-by-Topic Progress Strip
      if (topics.length > 1) {
        const pct = canStep ? Math.round(((activeTopicIdx + 1) / topics.length) * 100) : 100;
        const fill = el('div', { class: 'topic-progress-fill' });
        fill.style.width = `${pct}%`;

        const pillRail = el('div', { class: 'topic-pills-rail', role: 'tablist' });
        topics.forEach((t, idx) => {
          const shortTitle = t.title.length > 34 ? `${t.title.slice(0, 34)}…` : t.title;
          pillRail.appendChild(el('button', {
            type: 'button',
            class: `topic-pill-btn${canStep && idx === activeTopicIdx ? ' active' : ''}`,
            title: t.title,
            text: `${idx + 1}. ${shortTitle}`,
            onclick: () => {
              topicMode = true;
              activeTopicIdx = idx;
              if (modeBtn) {
                modeBtn.textContent = isHi ? 'टॉपिक-दर-टॉपिक' : 'Topic-by-Topic';
                modeBtn.setAttribute('aria-pressed', 'true');
              }
              renderChapter(payload);
            },
          }));
        });

        reader.appendChild(el('div', { class: 'topic-stepper-card' },
          el('div', { class: 'topic-stepper-top' },
            el('div', { class: 'topic-stepper-label' },
              el('span', { text: canStep ? (isHi ? `टॉपिक ${activeTopicIdx + 1} / ${topics.length}` : `Topic ${activeTopicIdx + 1} of ${topics.length}`) : (isHi ? `पूरा अध्याय (${topics.length} टॉपिक)` : `Full Chapter (${topics.length} Topics)`) }),
              el('span', { class: 'topic-step-pct', text: `${pct}%` })
            ),
            el('button', {
              type: 'button',
              class: 'btn btn-sm',
              text: canStep ? (isHi ? 'पूरा अध्याय स्क्रॉल' : 'Full Chapter Scroll') : (isHi ? 'टॉपिक-दर-टॉपिक मोड' : 'Topic-by-Topic Mode'),
              onclick: () => {
                topicMode = !topicMode;
                if (modeBtn) {
                  modeBtn.textContent = topicMode ? (isHi ? 'टॉपिक-दर-टॉपिक' : 'Topic-by-Topic') : (isHi ? 'पूरा अध्याय' : 'Full Chapter');
                  modeBtn.setAttribute('aria-pressed', topicMode ? 'true' : 'false');
                }
                renderChapter(payload);
              },
            })
          ),
          el('div', { class: 'topic-progress-track' }, fill),
          pillRail
        ));
      }

      // Main Notes Prose Card (Sanitized DOM + KaTeX)
      const proseCard = el('div', {
        class: `card notes-prose${isUrdu ? ' rtl-urdu urdu-text' : ''}`,
        dir: isUrdu ? 'rtl' : null,
        lang: isUrdu ? 'ur' : medium,
      });
      if (canStep && activeTopic) {
        proseCard.appendChild(activeTopic.fragmentNode.cloneNode(true));
      } else {
        for (const t of topics) {
          proseCard.appendChild(t.fragmentNode.cloneNode(true));
        }
      }

      if (canStep) {
        const navBar = el('div', { class: 'topic-bottom-nav' },
          el('button', {
            type: 'button',
            class: 'btn btn-sm',
            disabled: activeTopicIdx <= 0,
            text: isHi ? '← पिछला टॉपिक' : '← Prev Topic',
            onclick: () => { if (activeTopicIdx > 0) { activeTopicIdx--; renderChapter(payload); window.scrollTo({ top: 120, behavior: 'smooth' }); } },
          }),
          el('span', { class: 'muted', text: activeTopic.title }),
          el('button', {
            type: 'button',
            class: 'btn btn-primary btn-sm',
            disabled: activeTopicIdx >= topics.length - 1,
            text: isHi ? 'अगला टॉपिक →' : 'Next Topic →',
            onclick: () => { if (activeTopicIdx < topics.length - 1) { activeTopicIdx++; renderChapter(payload); window.scrollTo({ top: 120, behavior: 'smooth' }); } },
          })
        );
        proseCard.appendChild(navBar);
      }

      reader.appendChild(proseCard);
      renderMathInContainer(proseCard);

      // Inline Tier-Wise Recall Questions (Foundation, Board, NEET, JEE)
      const allChapterMcqs = Array.isArray(ch.mcqs) ? ch.mcqs : [];
      const activeTier = tierSel.value || inlineTierFilter;
      const scopedAllTiers = filterInlineMcqs(allChapterMcqs, canStep ? activeTopic : null, '');
      const visibleMcqs = activeTier ? scopedAllTiers.filter((m) => mcqTierOf(m) === activeTier) : scopedAllTiers;

      const tierCounts = { all: scopedAllTiers.length, foundation: 0, board: 0, neet: 0, jee: 0 };
      scopedAllTiers.forEach((m) => { const k = mcqTierOf(m); tierCounts[k] = (tierCounts[k] || 0) + 1; });

      const recallShell = el('section', { class: 'inline-recall-shell' });
      const tierRail = el('div', { class: 'tier-seg-rail', role: 'tablist', 'aria-label': 'Recall Tier Filter' });
      for (const [key, label] of [
        ['', isHi ? 'सभी स्तर' : 'All Tiers'],
        ['foundation', isHi ? 'फ़ाउंडेशन' : 'Foundation'],
        ['board', isHi ? 'बोर्ड' : 'Board'],
        ['neet', 'NEET'],
        ['jee', 'JEE'],
      ]) {
        const cnt = key === '' ? tierCounts.all : tierCounts[key];
        tierRail.appendChild(el('button', {
          type: 'button',
          class: `tier-seg-btn${activeTier === key ? ' is-active' : ''}`,
          text: `${label} (${cnt})`,
          onclick: () => {
            inlineTierFilter = key;
            if (tierSel) tierSel.value = key;
            renderChapter(payload);
          },
        }));
      }

      recallShell.appendChild(el('div', { class: 'section-head', style: 'margin-bottom:4px;' },
        el('div', {},
          el('p', { class: 'eyebrow', text: isHi ? 'इनलाइन रिकॉल जाँच' : 'Inline Topic Recall Check' }),
          el('h3', { style: 'margin:0;', text: canStep ? `${activeTopic.title} · (${visibleMcqs.length} MCQs)` : `${isHi ? 'अध्याय अभ्यास प्रश्न' : 'Chapter Recall Practice'} (${visibleMcqs.length} MCQs)` })
        ),
        tierRail
      ));

      if (visibleMcqs.length === 0) {
        recallShell.appendChild(el('p', {
          class: 'muted',
          text: isHi
            ? 'इस टॉपिक और परीक्षा स्तर के लिए कोई प्रश्न नहीं मिला। अन्य स्तर चुनें या फुल CBT टेस्ट चलाएँ।'
            : 'No recall MCQs matched this topic & tier combination. Switch tier above or practice all chapter tiers.',
        }));
      } else {
        visibleMcqs.slice(0, 20).forEach((m, idx) => {
          const qText = isHi ? (m.question || m.questionEn) : (m.questionEn || m.question);
          const opts = (isHi ? (m.options || m.optionsEn) : (m.optionsEn || m.options)) || [];
          const expl = isHi ? (m.explanation || m.explanationEn || '') : (m.explanationEn || m.explanation || '');
          const mTier = mcqTierOf(m).toUpperCase();

          const qNode = el('strong');
          renderSafeInline(qNode, qText || '');
          const feedback = el('p', { class: 'status' });
          const card = el('div', { class: 'card mcq-card stack' },
            el('div', { class: 'actions', style: 'justify-content:space-between;' },
              el('span', { class: 'muted', text: `Q${idx + 1}${m.topicCode ? ` · Topic ${m.topicCode}` : ''}${m.year ? ` · ${m.year}` : ''}` }),
              el('span', { class: 'badge', text: mTier })
            ),
            qNode
          );

          const optBtns = [];
          opts.forEach((opt, oi) => {
            const btn = el('button', {
              type: 'button',
              class: 'opt-btn',
              onclick: () => {
                const ok = oi === Number(m.correctIndex);
                optBtns.forEach((b, bi) => {
                  b.classList.remove('is-selected', 'is-correct', 'is-wrong');
                  if (bi === Number(m.correctIndex)) b.classList.add('is-correct');
                  else if (bi === oi && !ok) b.classList.add('is-wrong');
                });
                feedback.className = ok ? 'answer-ok' : 'answer-bad';
                const prefix = ok ? (isHi ? 'सही उत्तर! ' : 'Correct! ') : (isHi ? `गलत (सही: ${String.fromCharCode(65 + Number(m.correctIndex))}). ` : `Incorrect (Answer: ${String.fromCharCode(65 + Number(m.correctIndex))}). `);
                renderSafeInline(feedback, `${prefix}${expl}`);
              },
            });
            renderSafeInline(btn, `${String.fromCharCode(65 + oi)}. ${opt}`);
            optBtns.push(btn);
            card.appendChild(btn);
          });
          card.appendChild(feedback);
          recallShell.appendChild(card);
        });
      }

      reader.appendChild(recallShell);
    }

    async function refreshSubjectsForClass(preferredSubject = '') {
      try {
        const res = await api(`/api/subjects?class=${encodeURIComponent(cls.value)}`);
        const list = res.subjects || [];
        if (list.length > 0) {
          const prev = preferredSubject || subj.value;
          clear(subj);
          for (const s of list) {
            const label = medium === 'hi' ? `${s.h || s.e} (${s.e || s.i})` : `${s.e || s.h}`;
            subj.appendChild(el('option', { value: s.i, text: label }));
          }
          if (Array.from(subj.options).some((o) => o.value === prev)) {
            subj.value = prev;
          }
        }
      } catch (_e) { /* keep existing options */ }
    }

    async function refreshChaptersAndTopics(preferredCh = '') {
      try {
        const tax = await api(`/api/taxonomy?class=${encodeURIComponent(cls.value)}&subject=${encodeURIComponent(subj.value)}`);
        const chaptersMap = tax.chapters || {};
        currentChaptersMeta = Array.isArray(tax.chaptersMeta) ? tax.chaptersMeta : [];

        const prevCh = preferredCh || chSel.value || '1';
        clear(chSel);
        if (currentChaptersMeta.length > 0) {
          for (const cm of currentChaptersMeta) {
            const chLabel = medium === 'hi' ? (cm.titleHi || cm.titleEn) : (cm.titleEn || cm.titleHi);
            chSel.appendChild(el('option', { value: String(cm.id), text: `Ch ${cm.id}: ${chLabel}` }));
          }
        } else {
          const chKeys = Object.keys(chaptersMap);
          for (const k of (chKeys.length ? chKeys : ['1'])) {
            chSel.appendChild(el('option', { value: k, text: `Chapter ${k}` }));
          }
        }
        if (Array.from(chSel.options).some((o) => o.value === String(prevCh))) {
          chSel.value = String(prevCh);
        }

        clear(topicSel);
        topicSel.appendChild(el('option', { value: '', text: medium === 'hi' ? 'सभी टॉपिक' : 'All Topics' }));
        const topicList = chaptersMap[chSel.value] || [];
        for (const t of topicList) {
          topicSel.appendChild(el('option', {
            value: t.id,
            text: `${t.code || ''} ${medium === 'hi' ? (t.titleHi || t.titleEn) : (t.titleEn || t.titleHi)}`,
          }));
        }
      } catch (_e) { /* keep defaults */ }
    }

    async function loadChapter() {
      setStatus('notesStatus', medium === 'hi' ? 'अध्याय लोड हो रहा है...' : 'Loading chapter...');
      try {
        const qs = new URLSearchParams({
          class: cls.value,
          subject: subj.value,
          id: chSel.value || '1',
        });
        if (topicSel.value) qs.set('topicId', topicSel.value);
        // Only lock server tier filter if user explicitly chose a non-empty dropdown while in Full Chapter mode
        const data = await api(`/api/chapter?${qs.toString()}`);
        lastChapterData = data;
        activeTopicIdx = 0;
        renderChapter(data);
        setStatus('notesStatus', medium === 'hi' ? 'नोट्स व टॉपिक अभ्यास लोड हुए।' : 'Chapter & topic recall loaded.', 'ok');
      } catch (err) {
        clear(reader);
        reader.appendChild(el('div', { class: 'card empty-state', text: err.message }));
        setStatus('notesStatus', err.message, 'error');
      }
    }

    document.getElementById('loadChapterBtn')?.addEventListener('click', loadChapter);
    cls.addEventListener('change', async () => {
      await refreshSubjectsForClass();
      await refreshChaptersAndTopics('1');
      await loadChapter();
    });
    subj.addEventListener('change', async () => {
      await refreshChaptersAndTopics('1');
      await loadChapter();
    });
    chSel.addEventListener('change', async () => {
      await refreshChaptersAndTopics(chSel.value);
      await loadChapter();
    });
    topicSel.addEventListener('change', () => {
      if (lastChapterData) renderChapter(lastChapterData);
    });
    tierSel.addEventListener('change', () => {
      inlineTierFilter = tierSel.value;
      if (lastChapterData) renderChapter(lastChapterData);
    });
    modeBtn?.addEventListener('click', () => {
      topicMode = !topicMode;
      modeBtn.textContent = topicMode ? (medium === 'hi' ? 'टॉपिक-दर-टॉपिक' : 'Topic-by-Topic') : (medium === 'hi' ? 'पूरा अध्याय' : 'Full Chapter');
      modeBtn.setAttribute('aria-pressed', topicMode ? 'true' : 'false');
      if (lastChapterData) renderChapter(lastChapterData);
    });

    document.getElementById('langToggleBtn')?.addEventListener('click', () => {
      medium = medium === 'hi' ? 'en' : 'hi';
      try { localStorage.setItem('abhyas_lang', medium); } catch { /* ignore */ }
      applyGlobalLang();
      if (lastChapterData) renderChapter(lastChapterData);
      refreshChaptersAndTopics(chSel.value);
      window.dispatchEvent(new CustomEvent('abhyas:lang', { detail: { lang: medium } }));
    });
    window.addEventListener('abhyas:lang', () => {
      if (lastChapterData) renderChapter(lastChapterData);
      refreshChaptersAndTopics(chSel.value);
    });

    document.getElementById('bookmarkChapterBtn')?.addEventListener('click', async () => {
      if (!authToken && !currentUser) { openAuthModal(); return; }
      if (!lastChapterData) return;
      const ch = lastChapterData.chapter || {};
      try {
        await api('/api/progress/sync', {
          method: 'POST',
          body: {
            bookmarks: [{
              itemKey: `${lastChapterData.class}:${lastChapterData.subjectId}:${lastChapterData.chapterId}`,
              classId: lastChapterData.class,
              subjectId: lastChapterData.subjectId,
              chapterId: lastChapterData.chapterId,
              title: ch.titleEnglish || ch.titleHindi || `Chapter ${lastChapterData.chapterId}`,
            }],
          },
        });
        toast(medium === 'hi' ? 'अध्याय बुकमार्क किया गया।' : 'Chapter bookmarked.', 'ok');
        setStatus('notesStatus', 'Chapter bookmarked to your account.', 'ok');
      } catch (err) {
        setStatus('notesStatus', err.message, 'error');
      }
    });

    (async () => {
      await refreshSubjectsForClass(urlSubj);
      await refreshChaptersAndTopics(urlCh || '1');
      await loadChapter();
    })();
  }

  // ---------------- CBT Exam ----------------
  function initCbt() {
    let session = null;
    let currentIdx = 0;
    let answers = {};
    let timerId = null;
    let remainingSec = 0;

    const timerNode = document.getElementById('cbtTimer');
    const workspace = document.getElementById('cbtWorkspace');
    const resultBox = document.getElementById('cbtResult');

    const cbtParams = new URLSearchParams(window.location.search);
    const cbtClass = document.getElementById('cbtClass');
    const cbtSubj = document.getElementById('cbtSubject');
    const cbtTier = document.querySelector('#cbtSetupForm select[name="tier"]');
    const cbtTeam = document.querySelector('#cbtSetupForm input[name="teamCode"]');
    if (cbtParams.get('class') && cbtClass && Array.from(cbtClass.options).some((o) => o.value === cbtParams.get('class'))) {
      cbtClass.value = cbtParams.get('class');
    }
    const cbtUrlSubj = cbtParams.get('subject');
    if (cbtUrlSubj && cbtSubj) {
      if (!Array.from(cbtSubj.options).some((o) => o.value === cbtUrlSubj)) {
        cbtSubj.appendChild(el('option', { value: cbtUrlSubj, text: cbtUrlSubj }));
      }
      cbtSubj.value = cbtUrlSubj;
    }
    if (cbtParams.get('tier') && cbtTier && Array.from(cbtTier.options).some((o) => o.value === cbtParams.get('tier'))) {
      cbtTier.value = cbtParams.get('tier');
    }
    if (cbtParams.get('team') && cbtTeam) {
      cbtTeam.value = String(cbtParams.get('team')).toUpperCase();
    }

    function fmtTime(sec) {
      const m = Math.floor(sec / 60);
      const s = sec % 60;
      return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }

    function renderPalette() {
      const pal = document.getElementById('cbtPalette');
      clear(pal);
      session.questions.forEach((q, i) => {
        const cls = 'pal-btn' + (i === currentIdx ? ' is-current' : '') + (answers[q.id] !== undefined ? ' is-answered' : '');
        pal.appendChild(el('button', {
          type: 'button',
          class: cls,
          text: String(i + 1),
          onclick: () => { currentIdx = i; renderQuestion(); },
        }));
      });
    }

    function renderQuestion() {
      const q = session.questions[currentIdx];
      document.getElementById('cbtQMeta').textContent = `Question ${currentIdx + 1} of ${session.questions.length}${q.topicCode ? ` · Topic ${q.topicCode}` : ''}`;
      const qTextNode = document.getElementById('cbtQuestionText');
      renderSafeInline(qTextNode, medium === 'hi' ? (q.question || q.questionEn) : (q.questionEn || q.question));
      const optsWrap = document.getElementById('cbtOptions');
      clear(optsWrap);
      const opts = (medium === 'hi' ? (q.options || q.optionsEn) : (q.optionsEn || q.options)) || [];
      opts.forEach((opt, oi) => {
        const btn = el('button', {
          type: 'button',
          class: 'opt-btn' + (answers[q.id] === oi ? ' is-selected' : ''),
          onclick: () => { answers[q.id] = oi; renderQuestion(); },
        });
        renderSafeInline(btn, `${String.fromCharCode(65 + oi)}. ${opt}`);
        optsWrap.appendChild(btn);
      });
      renderPalette();
    }

    async function submitTest() {
      if (!session) return;
      if (timerId) { clearInterval(timerId); timerId = null; }
      if (!authToken && !currentUser) {
        setStatus('cbtStatus', 'Please sign in to submit and score your attempt on the server.', 'error');
        openAuthModal();
        return;
      }
      try {
        const elapsed = Math.max(1, session.durationSec - remainingSec);
        const res = await api('/api/quiz/submit', {
          method: 'POST',
          body: { attemptId: session.attemptId, answers, durationSec: elapsed },
        });
        workspace.hidden = true;
        resultBox.hidden = false;
        clear(resultBox);
        resultBox.appendChild(el('h2', { text: `Score: ${res.score} / ${res.maxScore} (${res.accuracyPct}% accuracy)` }));
        resultBox.appendChild(el('p', {
          class: 'muted',
          text: `Correct: ${res.correct} · Wrong: ${res.wrong} · Skipped: ${res.skipped} · Time: ${fmtTime(res.durationSec)}`,
        }));
        for (const r of (res.review || [])) {
          const rTitle = el('strong');
          renderSafeInline(rTitle, `${r.questionEn || r.question || r.id} — ${r.outcome.toUpperCase()} (Correct: ${String.fromCharCode(65 + r.correctIndex)})`);
          const rExp = el('p', { class: 'muted' });
          renderSafeInline(rExp, (medium === 'hi' ? (r.explanation || r.explanationEn) : (r.explanationEn || r.explanation)) || '');
          resultBox.appendChild(el('div', { class: 'card mcq-card' }, rTitle, rExp));
        }
        setStatus('cbtStatus', 'Test scored and saved to your analytics.', 'ok');
      } catch (err) {
        setStatus('cbtStatus', err.message, 'error');
      }
    }

    document.getElementById('cbtSetupForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const chapterIds = String(fd.get('chapterIds') || '').split(',').map((s) => Number(s.trim())).filter((n) => n > 0);
      const topicIds = String(fd.get('topicIds') || '').split(',').map((s) => s.trim()).filter(Boolean);
      setStatus('cbtStatus', 'Generating test...');
      resultBox.hidden = true;
      try {
        session = await api('/api/quiz/generate', {
          method: 'POST',
          body: {
            class: String(fd.get('class')),
            subject: String(fd.get('subject')),
            chapterIds,
            topicIds,
            tier: String(fd.get('tier')),
            count: Number(fd.get('count') || 10),
            teamCode: String(fd.get('teamCode') || '').trim(),
          },
        });
        answers = {};
        currentIdx = 0;
        remainingSec = session.durationSec;
        timerNode.hidden = false;
        timerNode.textContent = fmtTime(remainingSec);
        if (timerId) clearInterval(timerId);
        timerId = setInterval(() => {
          remainingSec = Math.max(0, remainingSec - 1);
          timerNode.textContent = fmtTime(remainingSec);
          if (remainingSec === 0) submitTest();
        }, 1000);
        workspace.hidden = false;
        renderQuestion();
        setStatus('cbtStatus', session.persisted ? 'Live test active (server-scored).' : 'Guest preview active. Sign in to persist score.', 'ok');
      } catch (err) {
        setStatus('cbtStatus', err.message, 'error');
      }
    });

    document.getElementById('cbtPrevBtn')?.addEventListener('click', () => { if (session && currentIdx > 0) { currentIdx--; renderQuestion(); } });
    document.getElementById('cbtNextBtn')?.addEventListener('click', () => { if (session && currentIdx < session.questions.length - 1) { currentIdx++; renderQuestion(); } });
    document.getElementById('cbtClearBtn')?.addEventListener('click', () => { if (session) { delete answers[session.questions[currentIdx].id]; renderQuestion(); } });
    document.getElementById('cbtSubmitBtn')?.addEventListener('click', submitTest);
  }

  // ---------------- Team Hub & Lobby Invite Card ----------------
  async function copyText(text, successMsg) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        toast(successMsg, 'ok');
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
    if (ok) toast(successMsg, 'ok');
    return ok;
  }

  function initTeam() {
    const details = document.getElementById('teamDetails');
    const codeInput = document.getElementById('teamCodeInput');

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

  // Boot: restore persistent HttpOnly PHP session cookie automatically across page refreshes
  async function bootApp() {
    initChrome();
    applyGlobalLang();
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
  }
  bootApp();
})();
