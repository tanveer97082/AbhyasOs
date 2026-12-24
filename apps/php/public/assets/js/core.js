'use strict';

  // Persistent login uses HttpOnly PHP session cookies + CSRF header (no tokens stored in web storage).
  let authToken = null;
  let csrfToken = null;
  let currentUser = null;
  let medium = 'en';
  try { medium = localStorage.getItem('abhyas_lang') === 'hi' ? 'hi' : 'en'; } catch { /* ignore */ }

  const VALID_THEMES = ['light', 'dark', 'sepia', 'editorial', 'midnight', 'cyber', 'eye-shield'];
  const DARK_THEMES = new Set(['dark', 'midnight', 'cyber', 'eye-shield']);
  const THEME_META_COLORS = {
    light: '#10B981',
    dark: '#09090b',
    sepia: '#f4ecd8',
    editorial: '#faf8f5',
    midnight: '#0b1120',
    cyber: '#050505',
    'eye-shield': '#080705',
  };
  const THEME_LABELS = {
    light: { en: 'Studio Light', hi: 'स्टूडियो लाइट' },
    dark: { en: 'Obsidian Dark', hi: 'डार्क मोड' },
    sepia: { en: 'Warm Sepia', hi: 'सेपिया मोड' },
    editorial: { en: 'Editorial Paper', hi: 'एडिटोरियल पेपर' },
    midnight: { en: 'Midnight Slate', hi: 'मिडनाइट स्लेट' },
    cyber: { en: 'Cyber Contrast', hi: 'साइबर कॉन्ट्रास्ट' },
    'eye-shield': { en: 'Amber Eye-Shield', hi: 'आई-शील्ड मोड' },
  };

  function normalizeTheme(raw) {
    const val = String(raw || '').trim().toLowerCase();
    if (val === 'abhyas-light') return 'light';
    if (val === 'abhyas-dark' || val === 'amoled' || val === 'forest' || val === 'high-contrast') return 'dark';
    if (val === 'navy') return 'midnight';
    return VALID_THEMES.includes(val) ? val : 'light';
  }

  let currentTheme = 'light';
  try {
    const savedTheme = localStorage.getItem('abhyas_theme');
    if (savedTheme) {
      currentTheme = normalizeTheme(savedTheme);
      document.documentElement.setAttribute('data-theme', currentTheme);
    }
  } catch { /* ignore */ }

  const I18N = {
    en: {
      nav: { dashboard: 'Dashboard', notes: 'Notes', flashcards: 'Flashcards', revision: 'Revision', cbt: 'CBT', analytics: 'Analytics', feeds: 'Feeds', team: 'Team', syllabus: 'Syllabus', leaderboard: 'Leaderboard', settings: 'Settings', print: 'Print Studio', admin: 'Admin' },
      bottom: { dashboard: 'Home', notes: 'Notes', revision: 'Revise', cbt: 'CBT', team: 'Team', more: 'More' },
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
      syllabusTitle: 'Exam Calendar & Syllabus Tracker', leaderboardTitle: 'Topper Leaderboard',
      settingsTitle: 'Account Settings', printTitle: 'Print Studio',
    },
    hi: {
      nav: { dashboard: 'डैशबोर्ड', notes: 'नोट्स', flashcards: 'फ़्लैशकार्ड', revision: 'रिवीज़न', cbt: 'CBT टेस्ट', analytics: 'एनालिटिक्स', feeds: 'सूचनाएँ', team: 'टीम हब', syllabus: 'पाठ्यक्रम', leaderboard: 'लीडरबोर्ड', settings: 'सेटिंग्स', print: 'प्रिंट स्टूडियो', admin: 'एडमिन' },
      bottom: { dashboard: 'होम', notes: 'नोट्स', revision: 'रिवीज़न', cbt: 'टेस्ट', team: 'टीम', more: 'और' },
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
      syllabusTitle: 'परीक्षा कैलेंडर और पाठ्यक्रम', leaderboardTitle: 'टॉपर लीडरबोर्ड',
      settingsTitle: 'खाता सेटिंग्स', printTitle: 'प्रिंट स्टूडियो',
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

  const MATH_ROUTES = new Set(['notes', 'cbt', 'flashcards', 'revision', 'print']);
  const KATEX_DELIMITERS = [
    { left: '$$', right: '$$', display: true },
    { left: '$', right: '$', display: false },
    { left: '\\(', right: '\\)', display: false },
    { left: '\\[', right: '\\]', display: true },
  ];
  let katexLoadPromise = null;
  let urduFontInjected = false;

  function isUrduSubject(subject) {
    const s = String(subject || '').trim().toLowerCase();
    return s === 'urdu' || s === 'cb-urdu' || /^urdu/.test(s);
  }

  function ensureUrduFontLoaded(subjectOrEl = '') {
    if (urduFontInjected) return;
    const hasUrduDom = (subjectOrEl instanceof Element && (subjectOrEl.classList.contains('rtl-urdu') || Boolean(subjectOrEl.querySelector('.rtl-urdu'))))
      || Boolean(document.querySelector('.rtl-urdu'));
    if (!hasUrduDom && !isUrduSubject(subjectOrEl)) return;
    urduFontInjected = true;
    if (!document.getElementById('abhyasUrduFontStyle')) {
      const style = document.createElement('style');
      style.id = 'abhyasUrduFontStyle';
      style.textContent = '@font-face{font-family:"Noto Nastaliq Urdu";src:url("/assets/fonts/NotoNastaliqUrdu.woff2") format("woff2");font-weight:400 700;font-style:normal;font-display:swap;}';
      document.head.appendChild(style);
    }
  }

  function containsMathSyntax(source) {
    if (!source) return false;
    const txt = typeof source === 'string' ? source : (source.textContent || '');
    return txt.includes('$') || txt.includes('\\(') || txt.includes('\\[');
  }

  function loadVendorScript(src) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${src}"]`);
      if (existing) {
        if (existing.dataset.loaded === '1') { resolve(); return; }
        existing.addEventListener('load', resolve, { once: true });
        existing.addEventListener('error', reject, { once: true });
        return;
      }
      const s = document.createElement('script');
      s.src = src;
      s.async = false;
      s.onload = () => { s.dataset.loaded = '1'; resolve(); };
      s.onerror = () => reject(new Error(`Failed to load ${src}`));
      document.head.appendChild(s);
    });
  }

  function ensureKatexLoaded(source) {
    const page = document.body?.dataset?.page || '';
    if (!MATH_ROUTES.has(page)) return Promise.resolve(false);
    if (typeof window.renderMathInElement === 'function') return Promise.resolve(true);
    if (source !== undefined && !containsMathSyntax(source)) return Promise.resolve(false);
    if (katexLoadPromise) return katexLoadPromise;

    if (!document.getElementById('abhyasKatexCss')) {
      const link = document.createElement('link');
      link.id = 'abhyasKatexCss';
      link.rel = 'stylesheet';
      link.href = '/assets/vendor/katex/katex.min.css';
      document.head.appendChild(link);
    }

    katexLoadPromise = loadVendorScript('/assets/vendor/katex/katex.min.js')
      .then(() => loadVendorScript('/assets/vendor/katex/auto-render.min.js'))
      .then(() => typeof window.renderMathInElement === 'function')
      .catch(() => {
        katexLoadPromise = null;
        return false;
      });
    return katexLoadPromise;
  }

  function applyKatexRender(container) {
    if (!container || typeof window.renderMathInElement !== 'function') return;
    try {
      window.renderMathInElement(container, {
        delimiters: KATEX_DELIMITERS,
        throwOnError: false,
      });
    } catch { /* ignore KaTeX parse errors on prose $ signs */ }
  }

  function renderMathInContainer(container) {
    if (!container) return Promise.resolve(false);
    const page = document.body?.dataset?.page || '';
    if (!MATH_ROUTES.has(page) || !containsMathSyntax(container)) return Promise.resolve(false);
    if (typeof window.renderMathInElement === 'function') {
      applyKatexRender(container);
      return Promise.resolve(true);
    }
    return ensureKatexLoaded(container).then((ok) => {
      if (ok) applyKatexRender(container);
      return ok;
    });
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
        if (document.body.dataset.page === 'dashboard') initDashboard();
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

  // ---------------- Shared Android APK Release Lookup ----------------
  let apkReleasePromise = null;
  function fetchLatestApkRelease() {
    if (apkReleasePromise) return apkReleasePromise;
    const fallback = {
      tag: 'Android 7.0+',
      url: 'https://github.com/abhyasos/abhyasos/releases/latest',
      isFallback: true,
    };
    apkReleasePromise = fetch('/api/feeds/app-release', {
      headers: { Accept: 'application/json' },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || typeof data !== 'object') return fallback;
        const tag = typeof data.tag === 'string' && data.tag.trim() ? data.tag.trim() : fallback.tag;
        const url = typeof data.url === 'string' && /^https:\/\//i.test(data.url) ? data.url : fallback.url;
        return {
          tag,
          url,
          isFallback: Boolean(data.isFallback),
        };
      })
      .catch(() => fallback);
    return apkReleasePromise;
  }

  async function hydrateApkCards() {
    const pairs = [
      { badge: document.getElementById('apkReleaseBadge'), btn: document.getElementById('apkDownloadBtn') },
      { badge: document.getElementById('apkReleaseBadgeSettings'), btn: document.getElementById('apkDownloadBtnSettings') },
    ];
    if (!pairs.some((p) => p.badge || p.btn)) return;
    const rel = await fetchLatestApkRelease();
    for (const p of pairs) {
      if (p.badge) p.badge.textContent = rel.tag;
      if (p.btn) {
        p.btn.setAttribute('href', rel.url);
        if (!rel.isFallback) {
          p.btn.textContent = medium === 'hi' ? `APK डाउनलोड करें (${rel.tag})` : `Download APK (${rel.tag})`;
        }
      }
    }
  }

  // ---------------- Onboarding & Global Class Switcher ----------------
  const PROFILE_KEY = 'abhyas_php_profile';
  const CLASS_LABELS = {
    class6: 'Class 6',
    class7: 'Class 7',
    class8: 'Class 8',
    class9: 'Class 9',
    class10: 'Class 10',
    class11: 'Class 11 BSEB',
    class11cbse: 'Class 11 CBSE',
    class12: 'Class 12 BSEB',
    class12cbse: 'Class 12 CBSE',
    neet_jee: 'NEET / JEE',
  };

  function readProfile() {
    try {
      const parsed = JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null');
      if (parsed && typeof parsed.name === 'string' && typeof parsed.studentClass === 'string') {
        return parsed;
      }
    } catch (_e) { /* ignore */ }
    return null;
  }

  function saveProfile(profile) {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify({
        name: String(profile.name || '').trim().slice(0, 60),
        studentClass: CLASS_LABELS[profile.studentClass] ? profile.studentClass : 'class12',
      }));
    } catch (_e) { /* ignore */ }
  }

  function applyClassSelection(track) {
    const apiClass = track || 'class12';
    const switcher = document.getElementById('quickClassSwitcher');
    if (switcher) switcher.value = CLASS_LABELS[track] ? track : 'class12';

    for (const id of ['dashClassFilter', 'notesClass', 'cbtClass', 'fcClass', 'syllabusClassFilter', 'printClass']) {
      const sel = document.getElementById(id);
      if (!sel) continue;
      if (Array.from(sel.options).some((o) => o.value === apiClass)) {
        sel.value = apiClass;
        sel.dispatchEvent(new Event('change'));
      }
    }
  }

  function initOnboardingAndSwitcher() {
    const switcher = document.getElementById('quickClassSwitcher');
    const wizardModal = document.getElementById('setupWizardModal');
    const wizardForm = document.getElementById('setupWizardForm');
    const welcome = document.getElementById('dashWelcomeName');
    if (switcher && switcher.dataset.bound === '1') return;
    if (switcher) switcher.dataset.bound = '1';

    const closeSetupWizard = () => {
      if (!wizardModal || wizardModal.hidden) return;
      wizardModal.hidden = true;
      deactivateFocusTrap(wizardModal);
    };

    const profile = readProfile();
    if (profile) {
      if (welcome) welcome.textContent = `Welcome, ${profile.name} · ${CLASS_LABELS[profile.studentClass] || ''}`;
      applyClassSelection(profile.studentClass);
    } else if (wizardModal) {
      wizardModal.hidden = false;
      activateFocusTrap(wizardModal, {
        initialFocus: wizardModal.querySelector('input[name="studentName"]'),
        onClose: closeSetupWizard,
      });
    }

    wizardForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(wizardForm);
      const name = String(fd.get('studentName') || '').trim();
      const studentClass = String(fd.get('studentClass') || 'class12');
      if (!name) return;
      saveProfile({ name, studentClass });
      closeSetupWizard();
      if (welcome) welcome.textContent = `Welcome, ${name} · ${CLASS_LABELS[studentClass] || ''}`;
      applyClassSelection(studentClass);
    });

    switcher?.addEventListener('change', () => {
      const next = switcher.value;
      const cur = readProfile() || { name: 'Student', studentClass: next };
      saveProfile({ name: cur.name, studentClass: next });
      if (welcome) welcome.textContent = `Welcome, ${cur.name} · ${CLASS_LABELS[next] || ''}`;
      applyClassSelection(next);
    });
  }

  // ---------------- Dashboard ----------------
  async function initDashboard() {
    const classSel = document.getElementById('dashClassFilter');
    const grid = document.getElementById('dashSubjectsGrid');
    const historyBox = document.getElementById('dashHistory');
    let dashSubjectsAbort = null;

    async function loadSubjects() {
      if (!grid || !classSel) return;
      if (dashSubjectsAbort) dashSubjectsAbort.abort();
      dashSubjectsAbort = new AbortController();
      const { signal } = dashSubjectsAbort;
      clear(grid);
      try {
        const data = await api(`/api/subjects?class=${encodeURIComponent(classSel.value)}&compact=1`, { signal });
        if (signal.aborted) return;
        for (const s of data.subjects || []) {
          const chaptersCount = typeof s.chapterCount === 'number' ? s.chapterCount : (Array.isArray(s.c) ? s.c.length : 0);
          const card = el(
            'div',
            { class: 'card subject-card' },
            el('span', { class: 'badge', text: s.s || s.i }),
            el('h3', { text: medium === 'hi' ? (s.h || s.e) : (s.e || s.h) }),
            el('p', { class: 'muted', text: `${chaptersCount} chapters · ${medium === 'hi' ? (s.e || '') : (s.h || '')}` }),
            el('div', { class: 'actions no-print' },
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
        if (err && err.name === 'AbortError') return;
        grid.appendChild(el('div', { class: 'card empty-state', text: err.message }));
      }
    }

    async function loadExamCountdown() {
      const daysNode = document.getElementById('dashCountdownDays');
      const targetNode = document.getElementById('dashCountdownTarget');
      const statusNode = document.getElementById('dashCountdown');
      if (!daysNode) return;
      const isHi = medium === 'hi';
      try {
        const data = await api('/api/feeds/exam-calendar');
        const exams = (data.calendar || {}).exams || [];
        const now = new Date();
        let nearest = null;
        let nearestDays = Infinity;
        for (const e of exams) {
          const days = typeof e.daysFromNow === 'number'
            ? e.daysFromNow
            : Math.ceil((new Date(e.date) - now) / (86400 * 1000));
          if (days >= 0 && days < nearestDays) { nearestDays = days; nearest = e; }
        }
        if (nearest) {
          daysNode.textContent = String(nearestDays);
          if (targetNode) targetNode.textContent = `${isHi ? (nearest.titleHi || nearest.title) : nearest.title} · ${nearest.date}`;
          if (statusNode) { statusNode.textContent = isHi ? 'आगामी परीक्षा' : 'Next exam'; statusNode.className = 'muted'; }
        } else {
          daysNode.textContent = '—';
          if (targetNode) targetNode.textContent = isHi ? 'कोई आगामी परीक्षा नहीं।' : 'No upcoming exams.';
          if (statusNode) statusNode.textContent = '';
        }
      } catch (err) {
        if (statusNode) { statusNode.textContent = err.message; statusNode.className = 'status is-error'; }
      }
    }

    if (classSel && !classSel.dataset.bound) {
      classSel.dataset.bound = '1';
      classSel.addEventListener('change', loadSubjects);
    }
    await loadSubjects();
    loadExamCountdown();
    hydrateApkCards();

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

    let teamSubjectsAbort = null;
    async function refreshTeamSubjects() {
      if (!teamClassSel || !teamSubjSel) return;
      if (teamSubjectsAbort) teamSubjectsAbort.abort();
      teamSubjectsAbort = new AbortController();
      try {
        const res = await api(`/api/subjects?class=${encodeURIComponent(teamClassSel.value)}&compact=1`, { signal: teamSubjectsAbort.signal });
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
          el('div', { class: 'actions no-print' },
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
            el('a', {
              class: 'btn btn-sm',
              href: `https://wa.me/?text=${encodeURIComponent(`Join my AbhyasOS Team Test (${t.name} · ${t.subjectId} ${String(t.tier).toUpperCase()})! Code: ${t.code}\n${inviteUrl}`)}`,
              target: '_blank',
              rel: 'noopener noreferrer',
              text: isHi ? 'WhatsApp पर भेजें' : 'WhatsApp Share',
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
    const districtSel = document.getElementById('biharDistrictSelect');
    const avatarPicker = document.getElementById('avatarPicker');
    const avatarInput = document.getElementById('avatarInput');
    const settingsThemeSel = document.getElementById('settingsThemeSelect');
    const isHi = medium === 'hi';
    if (!form || !saveBtn) return;

    const GUEST_PROFILE_KEY = 'abhyas_php_profile';

    function setFormVal(name, value) {
      const input = form.elements[name];
      if (!input) return;
      if (input.type === 'checkbox') input.checked = !!value;
      else input.value = value ?? '';
    }

    function syncAvatarSelection(val) {
      const target = String(val || '').trim();
      if (avatarInput && avatarInput.value !== target) avatarInput.value = target;
      if (!avatarPicker) return;
      const radios = Array.from(avatarPicker.querySelectorAll('[data-avatar-id]'));
      let anyChecked = false;
      radios.forEach((btn) => {
        const selected = btn.dataset.avatarId === target;
        if (selected) anyChecked = true;
        btn.classList.toggle('is-selected', selected);
        btn.setAttribute('role', 'radio');
        btn.setAttribute('aria-checked', selected ? 'true' : 'false');
        btn.setAttribute('tabindex', selected ? '0' : '-1');
      });
      if (!anyChecked && radios.length > 0) {
        radios[0].setAttribute('tabindex', '0');
      }
    }

    if (avatarPicker) {
      const selectAvatarBtn = (btn) => {
        if (!btn) return;
        const id = btn.dataset.avatarId || '';
        if (avatarInput) avatarInput.value = id;
        setFormVal('avatar', id);
        syncAvatarSelection(id);
      };
      avatarPicker.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-avatar-id]');
        if (btn) selectAvatarBtn(btn);
      });
      avatarPicker.addEventListener('keydown', (e) => {
        const btn = e.target.closest('[data-avatar-id]');
        if (!btn) return;
        const radios = Array.from(avatarPicker.querySelectorAll('[data-avatar-id]'));
        const curIdx = radios.indexOf(btn);
        if (curIdx === -1 || radios.length === 0) return;
        let nextIdx = curIdx;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') nextIdx = (curIdx + 1) % radios.length;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') nextIdx = (curIdx - 1 + radios.length) % radios.length;
        else if (e.key === 'Home') nextIdx = 0;
        else if (e.key === 'End') nextIdx = radios.length - 1;
        else return;
        e.preventDefault();
        selectAvatarBtn(radios[nextIdx]);
        radios[nextIdx].focus();
      });
    }

    if (settingsThemeSel) {
      settingsThemeSel.value = currentTheme;
      settingsThemeSel.addEventListener('change', (e) => {
        applyTheme(e.target.value);
      });
    }

    async function loadProfileOptions() {
      try {
        const opts = await api('/api/profile/options');
        if (districtSel && districtSel.tagName === 'SELECT' && Array.isArray(opts.biharDistricts) && districtSel.options.length <= 1) {
          const curVal = districtSel.value;
          clear(districtSel);
          districtSel.appendChild(el('option', { value: '', text: isHi ? 'ज़िला चुनें…' : 'Select Bihar district…' }));
          for (const d of opts.biharDistricts) {
            districtSel.appendChild(el('option', { value: d, text: d }));
          }
          if (curVal) districtSel.value = curVal;
        }
        if (avatarPicker && Array.isArray(opts.avatars) && !avatarPicker.querySelector('[data-avatar-id]')) {
          clear(avatarPicker);
          for (const av of opts.avatars) {
            const btn = el('button', {
              type: 'button',
              class: 'avatar-choice-btn',
              'data-avatar-id': av.id,
              role: 'radio',
              'aria-checked': 'false',
              tabindex: '-1',
            });
            const badge = el('span', { class: 'avatar-badge', style: `background:linear-gradient(135deg,${av.bgA},${av.bgB});color:${av.fg};` });
            badge.appendChild(sanitizeHtmlToFragment(`<svg viewBox="0 0 40 40" width="32" height="32" aria-hidden="true">${av.glyph || ''}</svg>`));
            btn.appendChild(badge);
            btn.appendChild(el('span', { text: isHi ? (av.labelHi || av.labelEn) : (av.labelEn || av.id) }));
            avatarPicker.appendChild(btn);
          }
        }
      } catch { /* options optional */ }
    }

    function readGuestProfile() {
      try {
        return JSON.parse(localStorage.getItem(GUEST_PROFILE_KEY) || 'null') || {};
      } catch { return {}; }
    }

    function writeGuestProfile(payload) {
      try {
        const prev = readGuestProfile();
        localStorage.setItem(GUEST_PROFILE_KEY, JSON.stringify({ ...prev, ...payload }));
      } catch { /* ignore */ }
    }

    async function loadProfile() {
      await loadProfileOptions();
      if (!authToken && !currentUser) {
        const gp = readGuestProfile();
        setFormVal('name', gp.name || '');
        setFormVal('email', gp.email || '');
        setFormVal('studentClass', gp.studentClass || gp.student_class || 'class12');
        setFormVal('board', gp.board || 'bseb');
        setFormVal('medium', gp.medium || medium);
        setFormVal('targetExam', gp.targetExam || gp.target_exam || '');
        setFormVal('biharDistrict', gp.biharDistrict || gp.bihar_district || '');
        setFormVal('dailyGoal', gp.dailyGoal ?? gp.daily_goal ?? '');
        setFormVal('avatar', gp.avatar || '');
        setFormVal('phone', gp.phone || '');
        setFormVal('city', gp.city || '');
        syncAvatarSelection(gp.avatar || '');
        if (status) setStatus('settingsStatus', isHi ? 'अतिथि प्रोफ़ाइल (स्थानीय रूप से सहेजा गया)। सिंक करने के लिए साइन इन करें।' : 'Guest mode: profile loads and saves locally. Sign in to sync across devices.', '');
        return;
      }
      try {
        const res = await api('/api/profile');
        const p = res.profile || {};
        setFormVal('name', p.name);
        setFormVal('email', p.email);
        setFormVal('studentClass', p.student_class);
        setFormVal('board', p.board);
        setFormVal('medium', p.medium);
        setFormVal('targetExam', p.target_exam);
        setFormVal('biharDistrict', p.bihar_district);
        setFormVal('dailyGoal', p.daily_goal);
        setFormVal('avatar', p.avatar);
        setFormVal('phone', p.phone);
        setFormVal('city', p.city);
        syncAvatarSelection(p.avatar);
        if (status) setStatus('settingsStatus', isHi ? 'प्रोफ़ाइल लोड हो गया है।' : 'Profile loaded.', 'ok');
      } catch (err) {
        if (err.status === 401) {
          const gp = readGuestProfile();
          setFormVal('name', gp.name || '');
          setFormVal('studentClass', gp.studentClass || 'class12');
          setFormVal('board', gp.board || 'bseb');
          setFormVal('medium', gp.medium || medium);
          setFormVal('targetExam', gp.targetExam || '');
          setFormVal('biharDistrict', gp.biharDistrict || '');
          setFormVal('dailyGoal', gp.dailyGoal ?? '');
          setFormVal('avatar', gp.avatar || '');
          setFormVal('phone', gp.phone || '');
          setFormVal('city', gp.city || '');
          syncAvatarSelection(gp.avatar || '');
          if (status) setStatus('settingsStatus', isHi ? 'अतिथि प्रोफ़ाइल स्थानीय ब्राउज़र में सहेजा जाएगा।' : 'Guest mode: changes save locally in this browser.', '');
          return;
        }
        if (status) setStatus('settingsStatus', err.message, 'error');
      }
    }

    saveBtn.addEventListener('click', async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const payload = {
        name: String(fd.get('name') || '').trim(),
        studentClass: String(fd.get('studentClass') || 'class12').trim(),
        board: String(fd.get('board') || 'bseb').trim(),
        medium: String(fd.get('medium') || 'hi').trim(),
        targetExam: String(fd.get('targetExam') || '').trim(),
        biharDistrict: String(fd.get('biharDistrict') || '').trim(),
        dailyGoal: String(fd.get('dailyGoal') || '').trim(),
        avatar: String(avatarInput?.value || fd.get('avatar') || '').trim(),
        phone: String(fd.get('phone') || '').trim(),
        city: String(fd.get('city') || '').trim(),
      };
      if (!authToken && !currentUser) {
        writeGuestProfile(payload);
        updateSessionUi();
        if (msg) { msg.textContent = isHi ? 'अतिथि प्रोफ़ाइल इस ब्राउज़र में सेव हो गया।' : 'Guest profile saved locally in this browser.'; msg.className = 'muted'; }
        toast(isHi ? 'प्रोफ़ाइल स्थानीय रूप से सेव हुआ।' : 'Profile saved locally.', 'ok');
        if (status) setStatus('settingsStatus', isHi ? 'स्थानीय प्रोफ़ाइल अपडेट हुआ।' : 'Local profile updated.', 'ok');
        return;
      }
      try {
        await api('/api/profile', { method: 'PUT', body: payload });
        writeGuestProfile(payload);
        if (currentUser) {
          if (payload.name) currentUser.name = payload.name;
          if (payload.studentClass) currentUser.student_class = payload.studentClass;
          updateSessionUi();
        }
        if (msg) { msg.textContent = isHi ? 'प्रोफ़ाइल सेव कर दिया गया है।' : 'Profile saved.'; msg.className = 'muted'; }
        toast(isHi ? 'प्रोफ़ाइल सेव हो गया।' : 'Profile saved.', 'ok');
        if (status) setStatus('settingsStatus', isHi ? 'प्रोफ़ाइल अपडेट हुआ।' : 'Profile updated.', 'ok');
      } catch (err) {
        if (err.status === 401) {
          writeGuestProfile(payload);
          updateSessionUi();
          if (msg) { msg.textContent = isHi ? 'अतिथि प्रोफ़ाइल स्थानीय रूप से सेव हुआ।' : 'Saved locally (guest session).'; msg.className = 'muted'; }
          toast(isHi ? 'स्थानीय रूप से सेव हुआ।' : 'Saved locally.', 'ok');
          return;
        }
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
          if (resetForm) {
            resetForm.hidden = false;
            const devTok = res.dev_reset_token || res.reset_token || '';
            const tokInput = resetForm.elements['token'];
            if (tokInput && devTok) tokInput.value = devTok;
          }
          toast(isHi ? 'रीसेट अनुरोध स्वीकार किया गया।' : 'Password reset requested.', 'ok');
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
      resetCancel?.addEventListener('click', () => { resetForm.reset(); resetForm.hidden = true; if (resetMsg) resetMsg.textContent = ''; });
    }

    loadProfile();
    hydrateApkCards();
  }

  // ---------------- Global Search (chapters, topics, formulas, notices) ----------------
  function initGlobalSearch() {
    const { api, el, clear } = ctx();
    const btn = document.getElementById('globalSearchBtn');
    const modal = document.getElementById('globalSearchModal');
    const input = document.getElementById('globalSearchInput');
    const results = document.getElementById('globalSearchResults');
    const empty = document.getElementById('globalSearchEmpty');
    const closeBtn = document.getElementById('searchModalClose');
    if (!btn || !modal || !input || !results) return;

    let cachedClass = null;
    let subjectsCache = null;
    let taxonomyCache = null;
    let noticesCache = null;
    let searchTimer = null;
    let searchAbort = null;

    function activeClass() {
      return document.getElementById('quickClassSwitcher')?.value || 'class12';
    }

    document.getElementById('quickClassSwitcher')?.addEventListener('change', () => {
      cachedClass = null;
      subjectsCache = null;
    });

    async function loadSubjects(signal) {
      const cls = activeClass();
      if (subjectsCache && cachedClass === cls) return subjectsCache;
      try {
        const res = await api(`/api/subjects?class=${encodeURIComponent(cls)}&compact=1&withChapters=1`, { signal });
        cachedClass = cls;
        subjectsCache = res.subjects || [];
      } catch (err) {
        if (err && err.name === 'AbortError') throw err;
        subjectsCache = [];
      }
      return subjectsCache;
    }

    async function loadTaxonomy(signal) {
      if (taxonomyCache) return taxonomyCache;
      try {
        const res = await api('/api/taxonomy?compact=1', { signal });
        taxonomyCache = res.taxonomy || {};
      } catch (err) {
        if (err && err.name === 'AbortError') throw err;
        taxonomyCache = {};
      }
      return taxonomyCache;
    }

    async function loadNotices(signal) {
      if (noticesCache) return noticesCache;
      try {
        const feed = await api('/api/feeds/official?type=notices', { signal });
        noticesCache = Array.isArray(feed.data) ? feed.data : (Array.isArray(feed.notices) ? feed.notices : []);
      } catch (err) {
        if (err && err.name === 'AbortError') throw err;
        noticesCache = [];
      }
      return noticesCache;
    }

    function renderResults(items) {
      clear(results);
      if (!items || items.length === 0) {
        results.hidden = true;
        if (empty) empty.hidden = false;
        return;
      }
      results.hidden = false;
      if (empty) empty.hidden = true;
      for (const it of items) {
        const card = el('div', { class: 'row-item' });
        const left = el('div', { style: 'flex:1; min-width:0;' });
        const title = el('strong', { text: it.title });
        const sub = el('p', { class: 'muted', style: 'font-size:12px; margin:2px 0 0;', text: it.subtitle || '' });
        left.appendChild(title);
        left.appendChild(sub);
        const right = el('div', { style: 'flex-shrink:0;' });
        if (it.url) {
          const isExternal = /^https?:\/\//i.test(it.url);
          right.appendChild(el('a', {
            class: 'btn btn-sm btn-primary',
            href: it.url,
            target: isExternal ? '_blank' : null,
            rel: isExternal ? 'noopener noreferrer' : null,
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
      if (searchAbort) searchAbort.abort();
      if (term === '') {
        results.hidden = true;
        if (empty) empty.hidden = true;
        return;
      }
      searchAbort = new AbortController();
      const { signal } = searchAbort;
      const cls = activeClass();
      const items = [];
      let subjects, taxonomy, notices;
      try {
        [subjects, taxonomy, notices] = await Promise.all([
          loadSubjects(signal),
          loadTaxonomy(signal),
          loadNotices(signal),
        ]);
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        return;
      }
      if (signal.aborted) return;

      // 1. Search chapters across active class subjects
      for (const s of subjects) {
        if (!Array.isArray(s.c)) continue;
        for (const ch of s.c) {
          if (!ch || typeof ch !== 'object') continue;
          const titleHi = ch.h || '';
          const titleEn = ch.e || '';
          const haystack = `${titleHi} ${titleEn} ${s.e || ''} ${s.h || ''}`.toLowerCase();
          if (haystack.includes(term)) {
            items.push({
              title: medium === 'hi' ? (titleHi || titleEn) : (titleEn || titleHi),
              subtitle: `${medium === 'hi' ? (s.h || s.e || '') : (s.e || s.h || '')} · Ch ${ch.i}${ch.m ? ` · ${ch.m}` : ''}`,
              url: `/notes?class=${encodeURIComponent(cls)}&subject=${encodeURIComponent(s.i)}&id=${encodeURIComponent(ch.i)}`,
            });
            if (items.length >= 25) break;
          }
        }
        if (items.length >= 25) break;
      }

      // 2. Search topics from topic_taxonomy.json for active subjects
      if (items.length < 25) {
        for (const s of subjects) {
          const baseKey = String(s.i || '').replace(/(cb12|cb11|bseb11|10|11|12|6|7|8|9)$/i, '');
          const taxChaps = taxonomy[s.i] || ((cls === 'class12' || cls === 'class12cbse' || cls === 'neet_jee') ? taxonomy[baseKey] : null);
          if (!taxChaps || typeof taxChaps !== 'object') continue;
          for (const [chId, tList] of Object.entries(taxChaps)) {
            if (!Array.isArray(tList)) continue;
            for (const t of tList) {
              if (!t || typeof t !== 'object') continue;
              const hay = `${t.code || ''} ${t.titleEn || ''} ${t.titleHi || ''}`.toLowerCase();
              if (hay.includes(term)) {
                items.push({
                  title: `${t.code ? `${t.code} ` : ''}${medium === 'hi' ? (t.titleHi || t.titleEn) : (t.titleEn || t.titleHi)}`,
                  subtitle: `${medium === 'hi' ? (s.h || s.e || s.i) : (s.e || s.h || s.i)} · Ch ${chId} · Topic`,
                  url: `/notes?class=${encodeURIComponent(cls)}&subject=${encodeURIComponent(s.i)}&id=${encodeURIComponent(chId)}&topicId=${encodeURIComponent(t.id || '')}`,
                });
                if (items.length >= 25) break;
              }
              if (Array.isArray(t.subTopics)) {
                for (const st of t.subTopics) {
                  const stHay = `${st.code || ''} ${st.titleEn || ''} ${st.titleHi || ''}`.toLowerCase();
                  if (stHay.includes(term)) {
                    items.push({
                      title: `${st.code ? `${st.code} ` : ''}${medium === 'hi' ? (st.titleHi || st.titleEn) : (st.titleEn || st.titleHi)}`,
                      subtitle: `${medium === 'hi' ? (s.h || s.e || s.i) : (s.e || s.h || s.i)} · Ch ${chId} · Sub-topic`,
                      url: `/notes?class=${encodeURIComponent(cls)}&subject=${encodeURIComponent(s.i)}&id=${encodeURIComponent(chId)}&topicId=${encodeURIComponent(t.id || '')}`,
                    });
                    if (items.length >= 25) break;
                  }
                }
              }
              if (items.length >= 25) break;
            }
            if (items.length >= 25) break;
          }
          if (items.length >= 25) break;
        }
      }

      // 3. Search BSEB/CBSE/NTA official notices
      if (items.length < 25) {
        for (const n of notices) {
          if (!n || typeof n !== 'object') continue;
          const haystack = `${n.titleEn || ''} ${n.titleHi || ''} ${n.summaryEn || ''} ${n.summaryHi || ''} ${n.category || ''} ${n.issuedDate || ''}`.toLowerCase();
          if (haystack.includes(term)) {
            const rawUrl = n.pdfUrl || n.url || '/feeds';
            const safeNoticeUrl = isSafeHref(rawUrl) ? rawUrl : '/feeds';
            items.push({
              title: medium === 'hi' ? (n.titleHi || n.titleEn || 'Official Notice') : (n.titleEn || n.titleHi || 'Official Notice'),
              subtitle: `${n.category || 'Notice'}${n.issuedDate ? ` · ${n.issuedDate}` : ''}`,
              url: safeNoticeUrl,
            });
            if (items.length >= 25) break;
          }
        }
      }

      renderResults(items);
    }

    function open() {
      if (!modal.hidden) return;
      modal.hidden = false;
      input.value = '';
      clear(results);
      results.hidden = true;
      if (empty) empty.hidden = true;
      activateFocusTrap(modal, { initialFocus: input, onClose: close });
    }

    function close() {
      if (modal.hidden) return;
      modal.hidden = true;
      input.value = '';
      clear(results);
      results.hidden = true;
      if (empty) empty.hidden = true;
      deactivateFocusTrap(modal);
    }

    btn.addEventListener('click', open);
    closeBtn?.addEventListener('click', close);
    modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
    input.addEventListener('input', (e) => {
      const val = e.target.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => runSearch(val), 180);
    });
  }

  // ---------------- Offline Status Chip & PWA Update Toast ----------------
  function initNetworkStatusBanner() {
    if (document.getElementById('offlineStatusChip')) return;
    const chip = el(
      'div',
      { id: 'offlineStatusChip', class: 'offline-status-bar no-print', role: 'status', 'aria-live': 'polite', hidden: true },
      el('span', { class: 'offline-status-dot', 'aria-hidden': 'true' }),
      el('span', {
        id: 'offlineStatusText',
        text: medium === 'hi'
          ? 'ऑफ़लाइन मोड — सहेजे गए नोट्स दिख रहे हैं'
          : 'Offline mode — showing saved notes',
      })
    );
    const main = document.querySelector('main.main-content');
    if (main && main.parentNode) {
      main.parentNode.insertBefore(chip, main);
    } else {
      document.body.appendChild(chip);
    }

    let wasOffline = false;
    function syncOnlineState() {
      const offline = navigator.onLine === false;
      chip.hidden = !offline;
      if (offline) {
        wasOffline = true;
      } else if (wasOffline) {
        wasOffline = false;
        toast(medium === 'hi' ? 'इंटरनेट वापस आ गया है।' : 'Back online.', 'ok');
      }
    }

    syncOnlineState();
    window.addEventListener('offline', syncOnlineState);
    window.addEventListener('online', syncOnlineState);
  }

  let allowSwReload = false;
  function showSwUpdateToast(waitingWorker) {
    if (!waitingWorker) return;
    const region = document.getElementById('appToastRegion');
    if (!region || region.querySelector('[data-sw-update="1"]')) return;

    const isHi = medium === 'hi';
    const card = el('div', {
      class: 'toast toast-update',
      role: 'status',
      'data-sw-update': '1',
    });
    const msg = el('span', {
      class: 'toast-update-msg',
      text: isHi ? 'नया अपडेट तैयार है — रीफ़्रेश करें' : 'New update ready — Refresh',
    });
    const actions = el('div', { class: 'toast-update-actions' });
    const refreshBtn = el('button', {
      type: 'button',
      class: 'btn btn-sm btn-primary toast-update-btn',
      text: isHi ? 'रीफ़्रेश' : 'Refresh',
    });
    const dismissBtn = el('button', {
      type: 'button',
      class: 'btn btn-sm btn-ghost toast-update-dismiss',
      'aria-label': isHi ? 'बंद करें' : 'Dismiss',
      text: '×',
    });

    refreshBtn.addEventListener('click', () => {
      allowSwReload = true;
      refreshBtn.disabled = true;
      refreshBtn.textContent = isHi ? 'अपडेट हो रहा है…' : 'Updating…';
      waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    });
    dismissBtn.addEventListener('click', () => {
      card.classList.remove('is-open');
      setTimeout(() => card.remove(), 200);
    });

    actions.appendChild(refreshBtn);
    actions.appendChild(dismissBtn);
    card.appendChild(msg);
    card.appendChild(actions);
    region.appendChild(card);
    requestAnimationFrame(() => card.classList.add('is-open'));
  }

  async function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') return;

    const hadController = Boolean(navigator.serviceWorker.controller);
    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if ((!hadController && !allowSwReload) || refreshing) return;
      refreshing = true;
      window.location.reload();
    });

    try {
      const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      if (reg.waiting && navigator.serviceWorker.controller) {
        showSwUpdateToast(reg.waiting);
      }
      reg.addEventListener('updatefound', () => {
        const installing = reg.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) {
            showSwUpdateToast(reg.waiting || installing);
          }
        });
      });
    } catch { /* ignore */ }
  }

  // Boot: restore persistent HttpOnly PHP session cookie automatically across page refreshes
  async function bootApp() {
    initChrome();
    initNetworkStatusBanner();
    initCookieBanner();
    initGlobalSearch();
    applyGlobalLang();
    initOnboardingAndSwitcher();
    ensureUrduFontLoaded();
    registerServiceWorker();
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
    enforceGuestGate();
    const page = document.body.dataset.page;
    if (page === 'dashboard') initDashboard();
    else if (page === 'notes' && typeof initNotes === 'function') initNotes();
    else if (page === 'cbt' && typeof initCbt === 'function') initCbt();
    else if (page === 'team') initTeam();
    else if (page === 'settings') initSettings();
    else if (page === 'print' && typeof window.AbhyasPrint?.initPrintStudio === 'function') window.AbhyasPrint.initPrintStudio();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootApp);
  } else {
    bootApp();
  }

