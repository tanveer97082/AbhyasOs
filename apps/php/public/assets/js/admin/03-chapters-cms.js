// ---- 2. Chapters & Notes CMS (Rich Toolbar + Side-by-Side Sandboxed Preview) ----
function activeCmsTextarea() {
  return document.getElementById(cmsActiveLang === 'en' ? 'cmsHtmlEn' : 'cmsHtml');
}

const CMS_SVG_TAGS = new Set([
  'svg', 'g', 'defs', 'marker', 'path', 'circle', 'rect', 'line', 'polygon', 'polyline', 'text', 'tspan',
]);
const CMS_SVG_ATTR_CASE = {
  viewbox: 'viewBox',
  markerwidth: 'markerWidth',
  markerheight: 'markerHeight',
  refx: 'refX',
  refy: 'refY',
};
const LATEX_CMD_RE = /\\(?:text|times|cdot|frac|dfrac|vec|hat|bar|sqrt|sum|int|alpha|beta|gamma|delta|varepsilon|epsilon|theta|lambda|mu|nu|pi|rho|sigma|tau|phi|omega|Delta|Sigma|Omega|pm|mp|approx|neq|leq|geq|propto|infty|rightarrow|leftarrow|Rightarrow|leftrightarrow|circ|degree)\b/g;
const MATH_WORD_KEEP = new Set(['sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'log', 'ln', 'lim', 'max', 'min', 'exp', 'mod']);

function readBalancedBraces(str, openIdx) {
  if (str[openIdx] !== '{') return openIdx;
  let depth = 0;
  for (let i = openIdx; i < str.length; i++) {
    if (str[i] === '\\') { i++; continue; }
    if (str[i] === '{') depth++;
    else if (str[i] === '}') {
      depth--;
      if (depth === 0) return i + 1;
    }
  }
  return str.length;
}

function isMathIdentOrWord(str, start, end) {
  const word = str.slice(start, end);
  if (/^\d+(?:\.\d+)?$/.test(word)) return true;
  if (/^[A-Za-z](?:_[A-Za-z0-9{}]+|\^[A-Za-z0-9{}]+)?$/.test(word)) return true;
  return MATH_WORD_KEEP.has(word.toLowerCase());
}

function wrapBareLatexInString(seg) {
  if (!seg || !seg.includes('\\')) return seg;
  LATEX_CMD_RE.lastIndex = 0;
  const matches = [];
  let m;
  while ((m = LATEX_CMD_RE.exec(seg)) !== null) {
    matches.push({ idx: m.index, end: m.index + m[0].length });
  }
  if (!matches.length) return seg;

  const spans = [];
  for (const hit of matches) {
    // Expand left across math symbols, subscripts, superscripts, numbers, and single-letter vars
    let l = hit.idx;
    while (l > 0) {
      const ch = seg[l - 1];
      if (/[\u0900-\u097F;।?!]/.test(ch)) break;
      if (ch === '}') {
        let depth = 0;
        let k = l - 1;
        while (k >= 0) {
          if (seg[k] === '}') depth++;
          else if (seg[k] === '{') { depth--; if (depth === 0) break; }
          k--;
        }
        if (k < 0) break;
        l = k;
        while (l > 0 && /[A-Za-z\\^_]/.test(seg[l - 1])) l--;
        continue;
      }
      if (/[0-9=+\-*/^_()[\].,:<>≈∝±·\s]/.test(ch)) {
        if (ch === '.' && (l - 2 < 0 || !/[0-9]/.test(seg[l - 2]))) break;
        if (ch === ' ') {
          // Peek word before whitespace to avoid pulling prose words into math
          let p = l - 1;
          while (p > 0 && seg[p - 1] === ' ') p--;
          if (p > 0 && /[A-Za-z]/.test(seg[p - 1])) {
            let ws = p;
            while (ws > 0 && /[A-Za-z0-9_^]/.test(seg[ws - 1])) ws--;
            if (ws > 0 && seg[ws - 1] === '\\') {
              l = ws - 1;
              continue;
            }
            if (!isMathIdentOrWord(seg, ws, p)) break;
            l = ws;
            continue;
          }
        }
        l--;
        continue;
      }
      if (/[A-Za-z]/.test(ch)) {
        let ws = l - 1;
        while (ws > 0 && /[A-Za-z0-9_^]/.test(seg[ws - 1])) ws--;
        if (ws > 0 && seg[ws - 1] === '\\') { l = ws - 1; continue; }
        if (!isMathIdentOrWord(seg, ws, l)) break;
        l = ws;
        continue;
      }
      break;
    }
    while (l < hit.idx && /\s/.test(seg[l])) l++;

    // Expand right across balanced {…}, commands, operators, numbers, and single-letter vars
    let r = hit.end;
    while (r < seg.length) {
      const ch = seg[r];
      if (ch === '{') { r = readBalancedBraces(seg, r); continue; }
      if (ch === '\\' && r + 1 < seg.length && /[A-Za-z]/.test(seg[r + 1])) {
        r++;
        while (r < seg.length && /[A-Za-z]/.test(seg[r])) r++;
        continue;
      }
      if (/[\u0900-\u097F;।?!]/.test(ch)) break;
      if (/[0-9=+\-*/^_()[\].,:<>≈∝±·]/.test(ch)) {
        if ((ch === '.' || ch === ',') && (r + 1 >= seg.length || /\s/.test(seg[r + 1]))) break;
        r++;
        continue;
      }
      if (ch === ' ') {
        let p = r + 1;
        while (p < seg.length && seg[p] === ' ') p++;
        if (p >= seg.length) break;
        if (seg[p] === '\\' || /[0-9=+\-*/^_()[\]<>≈∝±·]/.test(seg[p])) { r = p; continue; }
        if (/[A-Za-z]/.test(seg[p])) {
          let we = p;
          while (we < seg.length && /[A-Za-z0-9_^]/.test(seg[we])) we++;
          if (isMathIdentOrWord(seg, p, we)) { r = we; continue; }
        }
        break;
      }
      if (/[A-Za-z]/.test(ch)) {
        let we = r;
        while (we < seg.length && /[A-Za-z0-9_^]/.test(seg[we])) we++;
        if (isMathIdentOrWord(seg, r, we) || (r > 0 && /[\^_\\]/.test(seg[r - 1]))) {
          r = we;
          continue;
        }
        break;
      }
      break;
    }
    while (r > l && /\s/.test(seg[r - 1])) r--;
    if (r > l) spans.push([l, r]);
  }

  if (!spans.length) return seg;
  spans.sort((a, b) => a[0] - b[0]);
  const merged = [spans[0]];
  for (let i = 1; i < spans.length; i++) {
    const prev = merged[merged.length - 1];
    const cur = spans[i];
    const gap = seg.slice(prev[1], cur[0]);
    if (cur[0] <= prev[1] || /^[\s=+\-*/^_()[\].,:<>≈∝±·]*$/.test(gap)) {
      prev[1] = Math.max(prev[1], cur[1]);
    } else {
      merged.push(cur);
    }
  }

  let out = '';
  let pos = 0;
  for (const [s, e] of merged) {
    out += seg.slice(pos, s) + `\\(${seg.slice(s, e)}\\)`;
    pos = e;
  }
  return out + seg.slice(pos);
}

function wrapBareLatexInDom(root) {
  const DELIM_SPLIT = /(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$(?:\\.|[^$\n])+\$)/g;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  let n;
  while ((n = walker.nextNode()) !== null) {
    const p = n.parentElement;
    if (!p) continue;
    if (p.closest('code, pre, script, style, textarea, svg, .katex')) continue;
    if (!n.nodeValue || !n.nodeValue.includes('\\')) continue;
    nodes.push(n);
  }
  for (const node of nodes) {
    const parts = node.nodeValue.split(DELIM_SPLIT);
    let changed = false;
    for (let i = 0; i < parts.length; i += 2) {
      const wrapped = wrapBareLatexInString(parts[i]);
      if (wrapped !== parts[i]) {
        parts[i] = wrapped;
        changed = true;
      }
    }
    if (changed) node.nodeValue = parts.join('');
  }
}

// Allowlist HTML sanitizer for safe KaTeX + SVG DOM rendering (strips scripts, handlers, iframes, unsafe URLs)
function sanitizeHtmlToFragment(rawHtml) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(String(rawHtml || ''), 'text/html');
  const ALLOWED_TAGS = new Set([
    'H1', 'H2', 'H3', 'H4', 'P', 'BR', 'HR', 'STRONG', 'B', 'EM', 'I', 'U', 'SUB', 'SUP',
    'UL', 'OL', 'LI', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD', 'DIV', 'SPAN', 'CODE',
    'PRE', 'BLOCKQUOTE', 'FIGURE', 'FIGCAPTION', 'IMG', 'A', 'SECTION', 'DETAILS', 'SUMMARY',
    'SVG', 'G', 'DEFS', 'MARKER', 'PATH', 'CIRCLE', 'RECT', 'LINE', 'POLYGON', 'POLYLINE', 'TEXT', 'TSPAN',
  ]);
  const ALLOWED_ATTRS = new Set([
    'class', 'id', 'href', 'src', 'alt', 'title', 'loading', 'colspan', 'rowspan', 'target', 'rel', 'open',
    'viewbox', 'width', 'height', 'd', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'x1', 'y1', 'x2', 'y2',
    'points', 'fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin',
    'opacity', 'transform', 'text-anchor', 'font-size', 'marker-end', 'marker-start',
    'markerwidth', 'markerheight', 'refx', 'refy', 'orient', 'xmlns',
  ]);

  function cleanNode(srcNode) {
    if (srcNode.nodeType === Node.TEXT_NODE) return document.createTextNode(srcNode.textContent || '');
    if (srcNode.nodeType !== Node.ELEMENT_NODE) return null;
    const tag = srcNode.tagName.toUpperCase();
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'IFRAME' || tag === 'OBJECT' || tag === 'EMBED') return null;

    const lower = tag.toLowerCase();
    let target;
    if (!ALLOWED_TAGS.has(tag)) {
      target = document.createDocumentFragment();
    } else if (CMS_SVG_TAGS.has(lower)) {
      target = document.createElementNS('http://www.w3.org/2000/svg', lower);
    } else {
      target = document.createElement(lower);
    }

    if (target.nodeType === Node.ELEMENT_NODE) {
      for (const attr of Array.from(srcNode.attributes)) {
        const name = attr.name.toLowerCase();
        if (!ALLOWED_ATTRS.has(name) || name.startsWith('on')) continue;
        const val = attr.value.trim();
        if ((name === 'href' || name === 'src') && !/^(https?:\/\/|\/uploads\/)/i.test(val)) continue;
        target.setAttribute(CMS_SVG_ATTR_CASE[name] || name, val);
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

function renderSanitizedMathRoot(rawHtml) {
  const root = document.createElement('div');
  root.appendChild(sanitizeHtmlToFragment(rawHtml));
  wrapBareLatexInDom(root);
  if (typeof window.renderMathInElement === 'function') {
    try {
      window.renderMathInElement(root, {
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
  return root;
}

function buildPreviewSrcdoc(html) {
  const trimmed = String(html || '').trim();
  const safeBody = trimmed
    ? renderSanitizedMathRoot(trimmed).innerHTML
    : '<p style="color:#64748b">Start writing HTML notes on the left to preview them here.</p>';
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/assets/vendor/katex/katex.min.css" /><style>
    body{margin:0;padding:18px 20px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:14.5px;line-height:1.65;color:#0f172a;background:#fff}
    h1,h2,h3{line-height:1.3;margin:1.1em 0 .45em;color:#0f172a}
    h2{font-size:19px;border-bottom:1px solid #e2e8f0;padding-bottom:6px}
    h3{font-size:16px}
    p{margin:.55em 0}
    section{margin:.75em 0}
    details{border:1px solid #e2e8f0;border-radius:6px;padding:8px 12px;margin:.6em 0;background:#f8fafc}
    summary{cursor:pointer;font-weight:600}
    ul,ol{padding-left:22px;margin:.5em 0}
    table{width:100%;border-collapse:collapse;margin:.8em 0;font-size:13.5px}
    th,td{border:1px solid #cbd5e1;padding:7px 10px;text-align:left}
    th{background:#f1f5f9;font-weight:600}
    code,.formula-box{font-family:ui-monospace,Consolas,monospace;background:#f1f5f9;padding:2px 6px;border-radius:4px;font-size:13px}
    .formula-box{display:block;padding:10px 14px;margin:.7em 0;border:1px solid #cbd5e1;border-radius:6px;background:#f8fafc}
    .callout-box{padding:10px 14px;margin:.7em 0;border:1px solid #bfdbfe;background:#eff6ff;border-radius:6px}
    img,svg{max-width:100%;height:auto;border-radius:6px;margin:.5em 0}
    a{color:#2271b1}
  </style></head><body>${safeBody}</body></html>`;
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
  const rendered = renderSanitizedMathRoot(trimmed);
  while (rendered.firstChild) box.appendChild(rendered.firstChild);
}

function updateCmsPreview(immediate = false) {
  const ta = activeCmsTextarea();
  const wc = document.getElementById('cmsWordCount');
  if (wc && ta) wc.textContent = `${ta.value.length.toLocaleString()} ${t('cms_chars')}`;
  const run = () => {
    const katexBox = document.getElementById('cmsKatexPreview');
    const frame = document.getElementById('cmsPreviewFrame');
    if (!ta) return;
    if (cmsPreviewMode === 'sandbox') {
      if (katexBox) katexBox.hidden = true;
      if (frame) {
        frame.hidden = false;
        frame.setAttribute('sandbox', 'allow-same-origin');
        frame.setAttribute('srcdoc', buildPreviewSrcdoc(ta.value));
      }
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

function syncCodeGutter() {
  const ta = activeCmsTextarea();
  const gutter = document.getElementById('cmsLineGutter');
  if (!ta || !gutter) return;
  const lineCount = Math.max(1, ta.value.split('\n').length);
  if (Number(gutter.dataset.lines || 0) !== lineCount) {
    const nums = [];
    for (let i = 1; i <= lineCount; i++) nums.push(i);
    gutter.textContent = nums.join('\n');
    gutter.dataset.lines = String(lineCount);
  }
  gutter.scrollTop = ta.scrollTop;
}

function formatHtmlString(raw) {
  const src = String(raw || '').trim();
  if (!src) return '';
  const VOID_TAGS = new Set(['br', 'hr', 'img', 'input', 'meta', 'link']);
  const tokens = src.replace(/>\s+</g, '><').split(/(<[^>]+>)/g).filter((t) => t !== '');
  let indent = 0;
  const out = [];
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (!tok.startsWith('<')) {
      const txt = tok.trim();
      if (txt) out.push('  '.repeat(indent) + txt);
      continue;
    }
    const isClose = /^<\//.test(tok);
    const isSelf = /\/>$/.test(tok) || /^<!/.test(tok) || /^<\?/.test(tok);
    const tagMatch = tok.match(/^<\/?([a-zA-Z0-9-]+)/);
    const tag = tagMatch ? tagMatch[1].toLowerCase() : '';
    if (isClose) {
      indent = Math.max(0, indent - 1);
      out.push('  '.repeat(indent) + tok);
    } else {
      out.push('  '.repeat(indent) + tok);
      if (!isSelf && !VOID_TAGS.has(tag)) indent++;
    }
  }
  return out.join('\n');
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
  syncCodeGutter();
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
    const data = await api('/api/admin/media/list?filesOnly=1');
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
        el('img', { src: f.url, alt: f.name, loading: 'lazy', decoding: 'async' }),
        el('span', { text: f.name.slice(0, 18) })
      ));
    }
  } catch {
    clear(lib);
    lib.appendChild(el('p', { class: 'wp-muted', text: 'Could not load media library.' }));
  }
}

function readTaxJsonSafe() {
  try {
    const parsed = JSON.parse(document.getElementById('cmsTaxJson').value || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return null;
  }
}

function writeTaxJson(taxObj) {
  document.getElementById('cmsTaxJson').value = JSON.stringify(taxObj || {}, null, 2);
}

function renderTaxonomyVisual() {
  const box = document.getElementById('cmsTaxVisual');
  const badge = document.getElementById('cmsTaxChapterBadge');
  if (!box) return;
  const chId = String(document.getElementById('cmsChapterSelect')?.value || document.getElementById('cmsChapterId')?.value || '1');
  if (badge) badge.textContent = `Chapter ${chId}`;

  const taxObj = readTaxJsonSafe();
  clear(box);
  if (!taxObj) {
    box.appendChild(renderEmpty('Invalid JSON', 'Fix syntax in Raw Taxonomy JSON below or click Validate & Format.'));
    return;
  }
  const topics = Array.isArray(taxObj[chId]) ? taxObj[chId] : [];
  if (!topics.length) {
    box.appendChild(renderEmpty(`No topics for Chapter ${chId}`, 'Click "+ Add Topic" above to create a topic card.'));
    return;
  }

  topics.forEach((topic, tIdx) => {
    const codeVal = topic.code ?? topic.topicCode ?? '';
    const enVal = topic.titleEn ?? topic.titleEnglish ?? '';
    const hiVal = topic.titleHi ?? topic.titleHindi ?? '';
    const subList = Array.isArray(topic.subTopics) ? topic.subTopics : [];

    const summaryTitle = el('span', { text: `${codeVal ? codeVal + ' · ' : ''}${enVal || hiVal || topic.id || 'Topic'}` });
    const removeBtn = el('button', {
      type: 'button',
      class: 'wp-btn wp-btn-sm wp-btn-danger',
      onclick: (e) => {
        e.preventDefault();
        e.stopPropagation();
        topics.splice(tIdx, 1);
        taxObj[chId] = topics;
        writeTaxJson(taxObj);
        renderTaxonomyVisual();
      },
    }, svgIcon('trash', 'wp-svg wp-svg-xs'), t('tax_remove'));

    const idIn = el('input', { type: 'text', class: 'wp-code', value: topic.id || '', placeholder: `${cmsTaxSubjectKey}-${chId}-t${tIdx + 1}` });
    idIn.value = topic.id || '';
    idIn.addEventListener('input', () => { topic.id = idIn.value.trim(); writeTaxJson(taxObj); });

    const codeIn = el('input', { type: 'text', placeholder: `${chId}.${tIdx + 1}` });
    codeIn.value = codeVal;
    codeIn.addEventListener('input', () => {
      topic.code = codeIn.value.trim();
      if ('topicCode' in topic) topic.topicCode = topic.code;
      summaryTitle.textContent = `${topic.code ? topic.code + ' · ' : ''}${enIn.value || hiIn.value || topic.id || 'Topic'}`;
      writeTaxJson(taxObj);
    });

    const enIn = el('input', { type: 'text', placeholder: 'Title (English)' });
    enIn.value = enVal;
    enIn.addEventListener('input', () => {
      topic.titleEn = enIn.value;
      if ('titleEnglish' in topic) topic.titleEnglish = enIn.value;
      summaryTitle.textContent = `${codeIn.value ? codeIn.value + ' · ' : ''}${enIn.value || hiIn.value || topic.id || 'Topic'}`;
      writeTaxJson(taxObj);
    });

    const hiIn = el('input', { type: 'text', placeholder: 'शीर्षक (हिंदी)' });
    hiIn.value = hiVal;
    hiIn.addEventListener('input', () => {
      topic.titleHi = hiIn.value;
      if ('titleHindi' in topic) topic.titleHindi = hiIn.value;
      summaryTitle.textContent = `${codeIn.value ? codeIn.value + ' · ' : ''}${enIn.value || hiIn.value || topic.id || 'Topic'}`;
      writeTaxJson(taxObj);
    });

    const subWrap = el('div', { class: 'wp-stack' });
    subList.forEach((st, sIdx) => {
      const stCode = el('input', { type: 'text', placeholder: '1.1.1' });
      stCode.value = st.code ?? st.topicCode ?? '';
      stCode.addEventListener('input', () => { st.code = stCode.value.trim(); writeTaxJson(taxObj); });

      const stEn = el('input', { type: 'text', placeholder: 'Subtopic (English)' });
      stEn.value = st.titleEn ?? st.titleEnglish ?? '';
      stEn.addEventListener('input', () => { st.titleEn = stEn.value; writeTaxJson(taxObj); });

      const stHi = el('input', { type: 'text', placeholder: 'उप-विषय (हिंदी)' });
      stHi.value = st.titleHi ?? st.titleHindi ?? '';
      stHi.addEventListener('input', () => { st.titleHi = stHi.value; writeTaxJson(taxObj); });

      const stDel = el('button', {
        type: 'button',
        class: 'wp-btn wp-btn-sm wp-btn-danger',
        title: 'Remove subtopic',
        onclick: () => {
          subList.splice(sIdx, 1);
          topic.subTopics = subList;
          writeTaxJson(taxObj);
          renderTaxonomyVisual();
        },
      }, svgIcon('trash', 'wp-svg wp-svg-xs'));

      subWrap.appendChild(el('div', { class: 'wp-tax-sub-row' }, stCode, stEn, stHi, stDel));
    });

    const addSubBtn = el('button', {
      type: 'button',
      class: 'wp-btn wp-btn-sm',
      text: t('tax_add_subtopic'),
      onclick: () => {
        if (!Array.isArray(topic.subTopics)) topic.subTopics = [];
        const nextNum = topic.subTopics.length + 1;
        topic.subTopics.push({
          id: `${topic.id || `${cmsTaxSubjectKey}-${chId}-t${tIdx + 1}`}-s${nextNum}`,
          code: `${codeIn.value || `${chId}.${tIdx + 1}`}.${nextNum}`,
          titleEn: '',
          titleHi: '',
        });
        writeTaxJson(taxObj);
        renderTaxonomyVisual();
      },
    });

    const card = el('details', { class: 'wp-tax-card', open: true },
      el('summary', {}, summaryTitle, removeBtn),
      el('div', { class: 'wp-tax-card-body' },
        el('div', { class: 'wp-grid-2' },
          el('label', { class: 'wp-field' }, el('span', { text: t('tax_topic_id') }), idIn),
          el('label', { class: 'wp-field' }, el('span', { text: t('tax_topic_code') }), codeIn)
        ),
        el('div', { class: 'wp-grid-2' },
          el('label', { class: 'wp-field' }, el('span', { text: t('cms_title_en') }), enIn),
          el('label', { class: 'wp-field' }, el('span', { text: t('cms_title_hi') }), hiIn)
        ),
        subWrap,
        el('div', { class: 'wp-row-start' }, addSubBtn)
      )
    );
    box.appendChild(card);
  });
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
    document.getElementById('cmsStatus').value = cmsChapterObj.publishStatus || 'draft';
    // Show/hide the scheduled-publish field based on status
    const pubField = document.getElementById('cmsPublishAtField');
    if (pubField) pubField.hidden = cmsChapterObj.publishStatus !== 'scheduled';
    if (cmsChapterObj.publishAt) {
      const pubIn = document.getElementById('cmsPublishAt');
      if (pubIn) pubIn.value = cmsChapterObj.publishAt.replace('T', ' ').replace(/\Z$/, '');
    }
    // Display reviewer info
    const revInfo = document.getElementById('cmsReviewerInfo');
    const hasReviewer = cmsChapterObj.reviewerId || cmsChapterObj.reviewerName;
    if (revInfo) {
      if (hasReviewer) {
        const assignedAt = cmsChapterObj.reviewerAssignedAt ? ' (' + cmsChapterObj.reviewerAssignedAt + ')' : '';
        revInfo.textContent = t('cms_review_assigned_to') + ': ' + (cmsChapterObj.reviewerName || cmsChapterObj.reviewerId) + assignedAt;
        revInfo.hidden = false;
      } else {
        revInfo.textContent = t('cms_review_no_reviewer');
        revInfo.hidden = false;
      }
    }
    // Show/hide the review section based on whether the chapter is in the review flow
    updateReviewUI();
    if (meta) meta.textContent = `${data.file} · ${(cmsChapterObj.mcqs || []).length} MCQs`;
    document.getElementById('cmsReviewerId').value = cmsChapterObj.reviewerId || '';
    document.getElementById('cmsReviewerName').value = cmsChapterObj.reviewerName || '';
    document.getElementById('cmsReviewComment').value = cmsChapterObj.reviewComment || '';
    toggleReviewSection(['in-review', 'approved', 'scheduled'].includes(cmsChapterObj.publishStatus));
    syncCodeGutter();
    updateCmsPreview(true);

    const tax = await api(`/api/admin/content/taxonomy?class=${encodeURIComponent(cls)}&subject=${encodeURIComponent(subj)}`).catch(() => ({ topics: {} }));
    cmsTaxSubjectKey = tax.subject || baseSubjectKey(subj);
    writeTaxJson(tax.topics || {});
    renderTaxonomyVisual();
    toast(`Loaded ${data.file}`, 'ok');
  } catch (err) {
    if (meta) meta.textContent = '';
    toast(err.message, 'error');
  }
}

// ---- Phase 7.2: Review Workflow UI ----
let cmsReviewSectionVisible = false;

function toggleReviewSection(show) {
  const section = document.getElementById('cmsReviewSection');
  if (!section) return;
  cmsReviewSectionVisible = show !== undefined ? show : !cmsReviewSectionVisible;
  section.style.display = cmsReviewSectionVisible ? '' : 'none';
}

async function chapterReview(action, payload = {}) {
  const chId = Number(document.getElementById('cmsChapterId').value || document.getElementById('cmsChapterSelect').value || 1);
  const body = {
    class: document.getElementById('cmsClass').value,
    subject: document.getElementById('cmsSubject').value,
    chapterId: chId,
    action,
    ...payload,
  };
  const data = await api('/api/admin/content/chapter-review', { method: 'POST', body });
  toast(data.message || t('cms_review_saved'), 'ok');
  loadChapterCms();
  return data;
}

function bindReviewWorkflowEvents() {
  const statusSel = document.getElementById('cmsStatus');
  if (statusSel) {
    statusSel.addEventListener('change', () => {
      const val = statusSel.value;
      toggleReviewSection(val === 'in-review' || val === 'approved' || val === 'scheduled');
    });
  }

  document.getElementById('cmsBtnAssignReviewer')?.addEventListener('click', async () => {
    try {
      await chapterReview('assign_reviewer', {
        reviewerId: document.getElementById('cmsReviewerId').value.trim(),
        reviewerName: document.getElementById('cmsReviewerName').value.trim(),
      });
    } catch (err) { toast(err.message || t('cms_review_error'), 'error'); }
  });

  document.getElementById('cmsBtnAddComment')?.addEventListener('click', async () => {
    try {
      await chapterReview('add_comment', {
        comment: document.getElementById('cmsReviewComment').value.trim(),
        reviewerId: document.getElementById('cmsReviewerId').value.trim(),
      });
    } catch (err) { toast(err.message || t('cms_review_error'), 'error'); }
  });

  document.getElementById('cmsBtnSchedulePublish')?.addEventListener('click', async () => {
    try {
      await chapterReview('schedule_publish', {
        publishAt: document.getElementById('cmsPublishAt').value,
      });
    } catch (err) { toast(err.message || t('cms_review_error'), 'error'); }
  });

  document.getElementById('cmsBtnUnpublish')?.addEventListener('click', async () => {
    const target = prompt(t('cms_action_unpublish') + ' (draft / archived)');
    if (!target || !['draft', 'archived'].includes(target)) return;
    try {
      await chapterReview('unpublish', { status: target });
    } catch (err) { toast(err.message || t('cms_review_error'), 'error'); }
  });
}

function bindCmsTextareaHelpers(ta) {
  if (!ta) return;
  ta.addEventListener('input', () => { syncCodeGutter(); updateCmsPreview(false); });
  ta.addEventListener('scroll', () => {
    const gutter = document.getElementById('cmsLineGutter');
    if (gutter) gutter.scrollTop = ta.scrollTop;
  });
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const s = ta.selectionStart ?? 0;
      const end = ta.selectionEnd ?? 0;
      ta.value = ta.value.slice(0, s) + '  ' + ta.value.slice(end);
      ta.setSelectionRange(s + 2, s + 2);
      syncCodeGutter();
      updateCmsPreview(false);
    }
  });
}

/**
 * Show/hide the review workflow section and the scheduled-publish field based on
 * the chapter's current status and the user's capabilities.
 */
function updateReviewUI() {
  const status = document.getElementById('cmsStatus')?.value || 'published';
  const reviewSection = document.getElementById('cmsReviewSection');
  const pubField = document.getElementById('cmsPublishAtField');

  // Show review section when the chapter is in the editorial flow (not draft/published)
  const inReviewFlow = ['in-review', 'approved', 'scheduled', 'archived'].includes(status);
  if (reviewSection) {
    reviewSection.hidden = !inReviewFlow;
  }

  // Show publishAt field only when scheduled
  if (pubField) {
    pubField.hidden = status !== 'scheduled';
  }

  // Show/hide review action buttons based on capabilities
  const btnAssign = document.getElementById('cmsBtnAssignReviewer');
  const btnComment = document.getElementById('cmsBtnAddComment');
  const btnSchedule = document.getElementById('cmsBtnSchedulePublish');
  const btnUnpublish = document.getElementById('cmsBtnUnpublish');
  const canAssign = can('chapters.review_assign');
  const canApprove = can('chapters.review_approve');
  const canSchedule = can('chapters.schedule_publish');
  const canUnpublish = can('chapters.unpublish');
  if (btnAssign) btnAssign.hidden = !canAssign;
  if (btnComment) btnComment.hidden = !canApprove;
  if (btnSchedule) btnSchedule.hidden = !canSchedule;
  if (btnUnpublish) btnUnpublish.hidden = !canUnpublish;

  // Disable status options the user cannot transition to
  const statusSelect = document.getElementById('cmsStatus');
  if (statusSelect) {
    for (const opt of statusSelect.options) {
      const to = opt.value;
      if (to === status) { opt.disabled = false; continue; }
      if (!ContentStatusIsValidTransitionJS(status, to)) {
        opt.disabled = true;
      } else {
        opt.disabled = false;
      }
    }
  }
}

/**
 * Client-side mirror of ContentStatus::isValidTransition for UI enablement.
 */
function ContentStatusIsValidTransitionJS(from, to) {
  const transitions = {
    draft: ['in-review', 'trash'],
    'in-review': ['draft', 'approved', 'trash'],
    approved: ['published', 'scheduled', 'trash'],
    scheduled: ['published', 'draft', 'trash'],
    published: ['archived', 'trash'],
    archived: ['published', 'trash'],
    trash: ['draft'],
  };
  return transitions[from] && transitions[from].includes(to);
}

function bindCmsEvents() {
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
  bindCmsTextareaHelpers(document.getElementById('cmsHtml'));
  bindCmsTextareaHelpers(document.getElementById('cmsHtmlEn'));

  document.getElementById('cmsFormatHtmlBtn')?.addEventListener('click', () => {
    const ta = activeCmsTextarea();
    if (!ta) return;
    ta.value = formatHtmlString(ta.value);
    syncCodeGutter();
    updateCmsPreview(true);
    toast('HTML formatted.', 'ok');
  });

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
      syncCodeGutter();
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
      const body = {
        class: document.getElementById('cmsClass').value,
        subject: document.getElementById('cmsSubject').value,
        chapterId: Number(document.getElementById('cmsChapterSelect').value || document.getElementById('cmsChapterId').value || 1),
        titleEnglish: document.getElementById('cmsTitleEn').value,
        titleHindi: document.getElementById('cmsTitleHi').value,
        overview: document.getElementById('cmsOverview').value,
        fullNotesHtml: document.getElementById('cmsHtml').value,
        fullNotesHtmlEn: document.getElementById('cmsHtmlEn').value,
        status: document.getElementById('cmsStatus').value,
      };
      const changeSummary = document.getElementById('cmsChangeSummary')?.value?.trim();
      if (changeSummary) body.changeSummary = changeSummary;
      const reviewComment = document.getElementById('cmsReviewComment')?.value?.trim();
      if (reviewComment) body.reviewComment = reviewComment;
      const reviewerId = document.getElementById('cmsReviewerId')?.value?.trim();
      if (reviewerId) body.reviewerId = reviewerId;
      const reviewerName = document.getElementById('cmsReviewerName')?.value?.trim();
      if (reviewerName) body.reviewerName = reviewerName;
      await api('/api/admin/content/chapter-notes', {
        method: 'POST',
        body,
      });
      toast('Chapter notes saved.', 'ok');
    } catch (err) { toast(err.message, 'error'); }
  });

  // ---- Review workflow action buttons ----
  async function reviewAction(action, extraBody = {}) {
    const cls = document.getElementById('cmsClass').value;
    const subj = document.getElementById('cmsSubject').value;
    const chId = Number(document.getElementById('cmsChapterSelect').value || document.getElementById('cmsChapterId').value || 1);
    try {
      await api('/api/admin/content/chapter-review', {
        method: 'POST',
        body: { class: cls, subject: subj, chapterId: chId, action, ...extraBody },
      });
      toast('Review action completed.', 'ok');
      loadChapterCms();
    } catch (err) { toast(err.message, 'error'); }
  }

  document.getElementById('cmsBtnAssignReviewer')?.addEventListener('click', () => {
    const reviewerId = document.getElementById('cmsReviewerId')?.value?.trim();
    const reviewerName = document.getElementById('cmsReviewerName')?.value?.trim();
    if (!reviewerId || !reviewerName) {
      toast('Please enter both Reviewer ID and Reviewer Name.', 'error');
      return;
    }
    reviewAction('assign_reviewer', { reviewerId, reviewerName });
  });

  document.getElementById('cmsBtnAddComment')?.addEventListener('click', () => {
    const comment = document.getElementById('cmsReviewComment')?.value?.trim();
    const reviewerId = document.getElementById('cmsReviewerId')?.value?.trim();
    if (!comment || !reviewerId) {
      toast('Please enter a comment and Reviewer ID.', 'error');
      return;
    }
    reviewAction('add_comment', { comment, reviewerId });
  });

  document.getElementById('cmsBtnSchedulePublish')?.addEventListener('click', () => {
    const publishAt = document.getElementById('cmsPublishAt')?.value?.trim();
    if (!publishAt) {
      toast('Please select a publish date/time.', 'error');
      return;
    }
    reviewAction('schedule_publish', { publishAt });
  });

  document.getElementById('cmsBtnUnpublish')?.addEventListener('click', () => {
    const target = prompt(t('cms_review_confirm_unpublish') + '\n\nEnter "draft" or "archived" to confirm:', 'draft');
    if (target === 'draft' || target === 'archived') {
      reviewAction('unpublish', { status: target });
    } else if (target !== null) {
      toast('Invalid target. Use "draft" or "archived".', 'error');
    }
  });

  // Re-evaluate review UI when the status dropdown changes
  document.getElementById('cmsStatus')?.addEventListener('change', () => {
    updateReviewUI();
  });

  document.getElementById('cmsAddTopicBtn')?.addEventListener('click', () => {
    const chId = String(document.getElementById('cmsChapterSelect')?.value || document.getElementById('cmsChapterId')?.value || '1');
    const taxObj = readTaxJsonSafe() || {};
    if (!Array.isArray(taxObj[chId])) taxObj[chId] = [];
    const nextIdx = taxObj[chId].length + 1;
    taxObj[chId].push({
      id: `${cmsTaxSubjectKey}-${chId}-t${nextIdx}`,
      code: `${chId}.${nextIdx}`,
      titleEn: 'New Topic',
      titleHi: 'नया विषय',
      subTopics: [],
    });
    writeTaxJson(taxObj);
    const det = document.getElementById('cmsTaxonomyDetails');
    if (det) det.open = true;
    renderTaxonomyVisual();
  });
  document.getElementById('cmsTaxJson')?.addEventListener('input', () => {
    renderTaxonomyVisual();
  });
  document.getElementById('cmsFormatTaxBtn')?.addEventListener('click', () => {
    try {
      const parsed = JSON.parse(document.getElementById('cmsTaxJson').value || '{}');
      writeTaxJson(parsed);
      renderTaxonomyVisual();
      toast('Taxonomy JSON is valid and formatted.', 'ok');
    } catch (err) { toast(`Invalid JSON: ${err.message}`, 'error'); }
  });
  document.getElementById('cmsSaveTaxBtn')?.addEventListener('click', async () => {
    try {
      const topics = JSON.parse(document.getElementById('cmsTaxJson').value || '{}');
      await api('/api/admin/content/taxonomy', { method: 'POST', body: { subject: cmsTaxSubjectKey || baseSubjectKey(document.getElementById('cmsSubject').value), topics } });
      toast('Taxonomy saved.', 'ok');
    } catch (err) { toast(err.message, 'error'); }
  });

  // ---- Bulk chapter action UI ----
  function $(sel, parent = document) { return parent.querySelector(sel); }

  function el(tag, attrs = {}, ...children) {
    const e = document.createElement(tag);
    if (attrs.class) e.className = attrs.class;
    if (attrs.type) e.type = attrs.type;
    if (attrs.id) e.id = attrs.id;
    if (attrs.dataset) {
      Object.keys(attrs.dataset).forEach((k) => { e.dataset[k] = attrs.dataset[k]; });
    }
    for (const child of children) {
      const node = typeof child === 'string' ? document.createTextNode(child) : child;
      e.appendChild(node);
    }
    return e;
  }

  function t(key) {
    const dict = ADMIN_I18N[uiLang] || ADMIN_I18N.en;
    return dict[key] ?? dict.en[key] ?? key;
  }

  function showToast(message, type = 'ok') {
    const region = document.getElementById('wpToastRegion');
    if (!region) return;
    const typeClass = type === 'error' ? 'wp-btn-danger' : 'wp-btn-primary';
    const icon = type === 'error' ? 'svgIcon("x")' : 'svgIcon("check-circle")';
    const toast = el('div', { class: 'wp-toast', 'role': 'alert', 'aria-live': 'polite' },
      el('span', { class: 'wp-toast-icon' }, icon),
      el('span', { class: 'wp-toast-message' }, message)
    );
    region.appendChild(toast);
    setTimeout(() => toast.remove(), 5000);
  }

  function svgIcon(name) {
    const paths = {
      'check-circle': '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
      x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    };
    return (paths[name] || name);
  }

  async function bulkToggleChaptersStatus(e) {
    e.preventDefault();
    const btn = e.currentTarget;
    const newStatus = btn.dataset.status; // draft|published|archived
    const chapterSelect = $('#cmsChapterSelect');
    const chapterIdInput = $('#cmsChapterId');
    const selectedIds = [];

    document.querySelectorAll('.chapter-bulk-check:checked').forEach((cb) => {
      selectedIds.push(Number(cb.dataset.chapterId));
    });

    if (selectedIds.length === 0) {
      showToast('Select at least one chapter.', 'error');
      return;
    }

    try {
      const data = await api('/api/admin/content/bulk-update-chapters', {
        method: 'POST',
        body: {
          class: $('#cmsClass').value,
          subject: $('#cmsSubject').value,
          chapterIds: selectedIds,
          updates: { status: newStatus },
        },
      });
      const okCount = data.results.filter(r => r.ok).length;
      const failCount = data.results.filter(r => !r.ok).length;
      const msg = okCount > 0 ? `Updated ${okCount} chapter${okCount !== 1 ? 's' : ''}` : '';
      if (failCount > 0) {
        showToast(`${failCount} chapter${failCount !== 1 ? 's' : ''} failed.`, 'error');
      }
      if (msg) showToast(msg, 'ok');
      loadChapterCms();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function bulkTagMCQsChapter() {
    const chapterId = Number($('#cmsChapterId').value || $('#cmsChapterSelect').value || 1);
    const topicId = $('#mcqBulkTopicSel')?.value || '';
    const tier = $('#mcqBulkTierSel')?.value || '';

    if (!topicId && !tier) {
      showToast('Select a topicId or tier to apply.', 'error');
      return;
    }

    const selectedIds = [];
    document.querySelectorAll('.chapter-bulk-check:checked').forEach((cb) => {
      selectedIds.push(Number(cb.dataset.chapterId));
    });

    if (selectedIds.length === 0) {
      showToast('Select at least one chapter.', 'error');
      return;
    }

    if (selectedIds.length > 1) {
      showToast('MCQ bulk tagging supports one chapter at a time.', 'error');
      return;
    }

    try {
      const data = await api('/api/admin/content/bulk-tag-mcqs', {
        method: 'POST',
        body: {
          class: $('#cmsClass').value,
          subject: $('#cmsSubject').value,
          chapterId: chapterId,
          tags: [{ topicId, tier }],
        },
      });
      showToast(` tagged ${data.updatedCount} MCQs.`, 'ok');
      loadChapterCms();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function bindBulkChapterEvents() {
    // Bulk status toggle button
    const bulkStatusBtn = $('#bulkStatusToggle');
    if (bulkStatusBtn) {
      bulkStatusBtn.addEventListener('click', bulkToggleChaptersStatus);
    }

    // Bulk MCQ tagger button
    const bulkMCQBtn = $('#bulkTagMCQs');
    if (bulkMCQBtn) {
      bulkMCQBtn.addEventListener('click', bulkTagMCQsChapter);
    }

    // Select all checkbox
    const selectAll = $('#mcqSelectPage');
    if (selectAll) {
      selectAll.addEventListener('change', (e) => {
        document.querySelectorAll('.chapter-bulk-check').forEach((cb) => {
          cb.checked = e.target.checked;
        });
        const count = document.querySelectorAll('.chapter-bulk-check:checked').length;
        $('#mqSelectedCount').textContent = `${count} selected`;
        $('#mcqBulkBar').hidden = count === 0;
      });
    }
  }

  // Add bulk action UI to the chapter editor panel
  function addBulkChapterUI() {
    const selectorBar = $('#cmsSelectorBar');
    if (!selectorBar) return;

    // Checkbox container
    const checkboxWrap = el('div', { class: 'wp-checkbox-wrap' });
    const selectAllInput = el('input', { type: 'checkbox', id: 'mcqSelectPage' });
    const selectAllSpan = el('span', { class: 'wp-tabular', id: 'mqSelectedCount' }, '0 selected');
    checkboxWrap.appendChild(selectAllInput);
    checkboxWrap.appendChild(selectAllSpan);
    selectorBar.appendChild(checkboxWrap);

    // Bulk action bar
    const bulkBar = el('div', { id: 'mcqBulkBar', class: 'wp-card wp-bulk-bar' });
    bulkBar.hidden = true;

    const bulkLabel = el('label', { class: 'wp-check' });
    const bulkInput = el('input', { type: 'checkbox' });
    const bulkSpan = el('span', { class: 'wp-tabular' }, '0 selected');
    bulkLabel.appendChild(bulkInput);
    bulkLabel.appendChild(bulkSpan);
    bulkBar.appendChild(bulkLabel);

    const topicSel = el('select', { id: 'mcqBulkTopicSel' });
    const tierSel = el('select', { id: 'mcqBulkTierSel' });
    ['foundation', 'board', 'neet', 'jee'].forEach(tierVal => {
      const opt = el('option', { value: tierVal }, t(`mcq_tier_${tierVal}`));
      tierSel.appendChild(opt);
    });

    const applyBtn = el('button', {
      type: 'button',
      class: 'wp-btn wp-btn-sm',
      'data-i18n': 'mcq_bulk_apply',
    }, t('mcq_bulk_apply'));
    applyBtn.addEventListener('click', bulkTagMCQsChapter);

    const clearBtn = el('button', {
      type: 'button',
      class: 'wp-btn wp-btn-ghost wp-btn-sm',
      'data-i18n': 'mcq_bulk_clear',
    }, t('mcq_bulk_clear'));
    clearBtn.addEventListener('click', () => {
      document.querySelectorAll('.chapter-bulk-check').forEach((cb) => { cb.checked = false; });
      $('#mqSelectedCount').textContent = '0 selected';
      $('#mcqBulkBar').hidden = true;
    });

    bulkBar.appendChild(topicSel);
    bulkBar.appendChild(tierSel);
    bulkBar.appendChild(applyBtn);
    bulkBar.appendChild(clearBtn);
    selectorBar.appendChild(bulkBar);

    // Status toggle buttons
    const statuses = ['draft', 'published', 'archived'];
    const toggleWrap = el('div', { class: 'wp-toolbar' });
    statuses.forEach(status => {
      const btn = el('button', {
        type: 'button',
        class: 'wp-btn wp-btn-sm',
        'data-status': status,
        'data-i18n': `cms_status_${status}`,
      }, t(`cms_status_${status}`));
      btn.addEventListener('click', bulkToggleChaptersStatus);
      toggleWrap.appendChild(btn);
    });
    selectorBar.appendChild(toggleWrap);

    bindBulkChapterEvents();
  }

  // Initialize when the chapter editor panel is active
  if ($('[data-wp-panel="chapters"]').offsetParent !== null) {
    injectBulkStyles();
    addBulkChapterUI();
    bindReviewWorkflowEvents();
  }
}

  // Inject CSS for bulk action styles
  function injectBulkStyles() {
    const style = document.createElement('style');
    style.textContent = `
      .wp-toast {
        position: fixed;
        bottom: 20px;
        right: 20px;
        background: #1f2937;
        color: #d1d5db;
        padding: 10px 16px;
        border-radius: 6px;
        font-size: 13px;
        min-width: 200px;
        z-index: 1000;
        box-shadow: 0 4px 12px rgba(0,0,0,.3);
      }
      .wp-toast .wp-toast-icon {
        margin-right: 8px;
        font-size: 14px;
      }
      .wp-bulk-bar .wp-toolbar {
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
      }
      .chapter-bulk-check {
        margin-right: 4px;
      }
    `;
    document.head.appendChild(style);
  }
