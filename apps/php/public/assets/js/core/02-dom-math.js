// === core/02-dom-math.js ===
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = String(v);
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : String(v));
  }
  const appendChildSafe = (c) => {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) {
      for (const sub of c) appendChildSafe(sub);
      return;
    }
    if (typeof c === 'string' || typeof c === 'number') {
      node.appendChild(document.createTextNode(String(c)));
    } else if (c && typeof c.nodeType === 'number') {
      node.appendChild(c);
    } else {
      node.appendChild(document.createTextNode(String(c)));
    }
  };
  for (const c of children) appendChildSafe(c);
  return node;
}

function clear(node) {
  if (!node) return;
  while (node.firstChild) node.removeChild(node.firstChild);
}

function setStatus(idOrNode, msg, type = '') {
  const node = typeof idOrNode === 'string' ? document.getElementById(idOrNode) : idOrNode;
  if (!node) return;
  const text = String(msg || '').trim();
  node.textContent = text;
  node.hidden = text === '';
  node.className = `status${type ? ` is-${type}` : ''}`;
}

function toast(msg, type = 'info') {
  const text = String(msg || '').trim();
  if (!text) return;
  const region = document.getElementById('appToastRegion');
  if (!region) return;
  const normalized = type === 'ok' ? 'ok' : (type === 'error' ? 'error' : 'info');
  const card = el('div', {
    class: `toast toast-${normalized}`,
    role: 'status',
    'aria-live': 'polite',
    text,
  });
  region.appendChild(card);
  requestAnimationFrame(() => card.classList.add('is-open'));
  setTimeout(() => {
    card.classList.remove('is-open');
    setTimeout(() => card.remove(), 220);
  }, normalized === 'error' ? 4800 : 3200);
}

function decodeHtmlEntities(input) {
  const raw = String(input ?? '');
  if (!raw || raw.indexOf('&') === -1) return raw;
  const ta = document.createElement('textarea');
  ta.innerHTML = raw;
  return ta.value;
}

function sanitizeHtmlToFragment(rawHtml) {
  const frag = document.createDocumentFragment();
  const raw = String(rawHtml ?? '');
  if (!raw) return frag;
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${raw}</div>`, 'text/html');
  const root = doc.body.firstChild;
  if (!root) return frag;

  const allowedTags = new Set([
    'b', 'strong', 'i', 'em', 'u', 's', 'sub', 'sup', 'br', 'p', 'div', 'span',
    'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote',
    'code', 'pre', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'hr', 'a', 'small', 'mark',
  ]);
  const blockedTags = new Set(['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'textarea', 'select', 'button', 'link', 'meta']);

  function copyNode(src, dest) {
    if (src.nodeType === Node.TEXT_NODE) {
      dest.appendChild(document.createTextNode(src.nodeValue || ''));
      return;
    }
    if (src.nodeType !== Node.ELEMENT_NODE) return;
    const tag = src.tagName.toLowerCase();
    if (blockedTags.has(tag)) return;
    if (!allowedTags.has(tag)) {
      Array.from(src.childNodes).forEach((child) => copyNode(child, dest));
      return;
    }
    const clean = document.createElement(tag);
    if (tag === 'a') {
      const href = String(src.getAttribute('href') || '').trim();
      if (/^(https?:\/\/|\/|#)/i.test(href)) {
        clean.setAttribute('href', href);
        if (/^https?:\/\//i.test(href)) {
          clean.setAttribute('target', '_blank');
          clean.setAttribute('rel', 'noopener noreferrer');
        }
      }
    }
    const cls = src.getAttribute('class');
    if (cls && /^[a-zA-Z0-9_\-\s]+$/.test(cls)) clean.setAttribute('class', cls);
    const colSpan = src.getAttribute('colspan');
    if (colSpan && /^\d+$/.test(colSpan)) clean.setAttribute('colspan', colSpan);
    const rowSpan = src.getAttribute('rowspan');
    if (rowSpan && /^\d+$/.test(rowSpan)) clean.setAttribute('rowspan', rowSpan);
    Array.from(src.childNodes).forEach((child) => copyNode(child, clean));
    dest.appendChild(clean);
  }

  Array.from(root.childNodes).forEach((child) => copyNode(child, frag));
  return frag;
}

function containsMathSyntax(text) {
  const s = String(text ?? '');
  return /\$\$[\s\S]+?\$\$|\$[^$\n]+?\$|\\\([\s\S]+?\\\)|\\\[[\s\S]+?\\\]/.test(s);
}

let katexLoadPromise = null;
function ensureKatexLoaded() {
  if (window.katex && window.renderMathInElement) return Promise.resolve(true);
  if (katexLoadPromise) return katexLoadPromise;
  katexLoadPromise = new Promise((resolve) => {
    if (!document.querySelector('link[data-abhyas-katex]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = '/assets/vendor/katex/katex.min.css';
      link.setAttribute('data-abhyas-katex', '1');
      document.head.appendChild(link);
    }
    const loadScript = (src) => new Promise((res) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => res(true);
      s.onerror = () => res(false);
      document.head.appendChild(s);
    });
    loadScript('/assets/vendor/katex/katex.min.js')
      .then((ok) => (ok ? loadScript('/assets/vendor/katex/auto-render.min.js') : false))
      .then((ok) => resolve(Boolean(ok)))
      .catch(() => resolve(false));
  });
  return katexLoadPromise;
}

function renderMathInContainer(container) {
  if (!container) return Promise.resolve(false);
  if (!containsMathSyntax(container.textContent || '')) return Promise.resolve(false);
  return ensureKatexLoaded().then((ok) => {
    if (!ok || typeof window.renderMathInElement !== 'function') return false;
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
      return true;
    } catch {
      return false;
    }
  });
}

function renderSafeInline(target, rawText) {
  if (!target) return;
  clear(target);
  const text = String(rawText ?? '');
  if (!text) return;
  if (/<[a-z][\s\S]*>/i.test(text)) {
    target.appendChild(sanitizeHtmlToFragment(text));
  } else {
    target.textContent = text;
  }
  if (containsMathSyntax(text)) {
    renderMathInContainer(target);
  }
}

let urduFontInjected = false;
function ensureUrduFontLoaded() {
  if (urduFontInjected) return;
  urduFontInjected = true;
  if (document.getElementById('abhyas-urdu-font')) return;
  const style = document.createElement('style');
  style.id = 'abhyas-urdu-font';
  style.textContent = "@font-face { font-family: 'Noto Nastaliq Urdu'; src: url('/assets/fonts/NotoNastaliqUrdu.woff2') format('woff2'); font-display: swap; }";
  document.head.appendChild(style);
}
