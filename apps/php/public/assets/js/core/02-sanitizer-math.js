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

const MATH_ROUTES = new Set(['notes', 'cbt', 'flashcards', 'revision', 'print', 'ai-class']);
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
