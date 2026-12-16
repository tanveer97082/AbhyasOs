const MATH_SUP_MAP: Record<string, string> = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
  '+': '⁺', '-': '⁻', '=': '⁼', '(': '⁽', ')': '⁾', 'n': 'ⁿ', 'i': 'ⁱ', 'T': 'ᵀ', '°': '°',
};

const MATH_SUB_MAP: Record<string, string> = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
  '+': '₊', '-': '₋', '=': '₌', '(': '₍', ')': '₎',
  'a': 'ₐ', 'e': 'ₑ', 'h': 'ₕ', 'i': 'ᵢ', 'j': 'ⱼ', 'k': 'ₖ', 'l': 'ₗ', 'm': 'ₘ',
  'n': 'ₙ', 'o': 'ₒ', 'p': 'ₚ', 'r': 'ᵣ', 's': 'ₛ', 't': 'ₜ', 'u': 'ᵤ', 'v': 'ᵥ', 'x': 'ₓ',
};

const MATH_CMD_MAP: ReadonlyArray<readonly [RegExp, string]> = [
  [/\\rightleftharpoons(?![A-Za-z])/g, '⇌'], [/\\Leftrightarrow(?![A-Za-z])|\\iff(?![A-Za-z])/g, '⇔'], [/\\leftrightarrow(?![A-Za-z])/g, '↔'],
  [/\\Rightarrow(?![A-Za-z])/g, '⇒'], [/\\Leftarrow(?![A-Za-z])/g, '⇐'], [/\\rightarrow(?![A-Za-z])|\\to(?![A-Za-z])/g, '→'], [/\\leftarrow(?![A-Za-z])/g, '←'],
  [/\\varepsilon(?![A-Za-z])|\\epsilon(?![A-Za-z])/g, 'ε'], [/\\alpha(?![A-Za-z])/g, 'α'], [/\\beta(?![A-Za-z])/g, 'β'], [/\\gamma(?![A-Za-z])/g, 'γ'],
  [/\\Delta(?![A-Za-z])/g, 'Δ'], [/\\delta(?![A-Za-z])/g, 'δ'], [/\\rho(?![A-Za-z])/g, 'ρ'], [/\\Sigma(?![A-Za-z])/g, 'Σ'], [/\\sigma(?![A-Za-z])/g, 'σ'],
  [/\\Omega(?![A-Za-z])/g, 'Ω'], [/\\omega(?![A-Za-z])/g, 'ω'], [/\\Theta(?![A-Za-z])/g, 'Θ'], [/\\theta(?![A-Za-z])/g, 'θ'], [/\\Phi(?![A-Za-z])/g, 'Φ'],
  [/\\phi(?![A-Za-z])|\\varphi(?![A-Za-z])/g, 'φ'], [/\\lambda(?![A-Za-z])/g, 'λ'], [/\\Lambda(?![A-Za-z])/g, 'Λ'], [/\\mu(?![A-Za-z])/g, 'μ'], [/\\nu(?![A-Za-z])/g, 'ν'],
  [/\\tau(?![A-Za-z])/g, 'τ'], [/\\eta(?![A-Za-z])/g, 'η'], [/\\pi(?![A-Za-z])/g, 'π'], [/\\chi(?![A-Za-z])/g, 'χ'], [/\\kappa(?![A-Za-z])/g, 'κ'],
  [/\\oint(?![A-Za-z])/g, '∮'], [/\\int(?![A-Za-z])/g, '∫'], [/\\sum(?![A-Za-z])/g, '∑'], [/\\infty(?![A-Za-z])/g, '∞'], [/\\times(?![A-Za-z])/g, '×'],
  [/\\cdot(?![A-Za-z])/g, '·'], [/\\pm(?![A-Za-z])/g, '±'], [/\\leq?(?![A-Za-z])/g, '≤'], [/\\geq?(?![A-Za-z])/g, '≥'], [/\\neq?(?![A-Za-z])/g, '≠'],
  [/\\approx(?![A-Za-z])/g, '≈'], [/\\propto(?![A-Za-z])/g, '∝'], [/\\circ(?![A-Za-z])/g, '°'], [/\\AA(?![A-Za-z])/g, 'Å'], [/\\cap(?![A-Za-z])/g, '∩'],
  [/\\cup(?![A-Za-z])/g, '∪'], [/\\in(?![A-Za-z])/g, '∈'], [/\\notin(?![A-Za-z])/g, '∉'], [/\\forall(?![A-Za-z])/g, '∀'], [/\\exists(?![A-Za-z])/g, '∃'],
  [/\\dots(?![A-Za-z])|\\ldots(?![A-Za-z])/g, '…'], [/\\uparrow(?![A-Za-z])/g, '↑'], [/\\downarrow(?![A-Za-z])/g, '↓'], [/\\gg(?![A-Za-z])/g, '≫'],
  [/\\(sin|cos|tan|cot|sec|csc|log|ln|lim|exp)(?![A-Za-z])/g, '$1'],
  [/\\(?:left|right)(?![A-Za-z])/g, ''], [/\\[,;: ]/g, ' '], [/\\!/g, ''],
];

// eslint-disable-next-line no-misleading-character-class -- combining enclosing arrow (U+20D7) is intentional vector notation
const HAS_RAW_LATEX_RE = /\u20D7|\$[^$\n]{1,260}\$|\\(?:frac|dfrac|tfrac|vec|hat|bar|overline|sqrt|text|mathrm|mathbf|operatorname|mathbb|xrightarrow|varepsilon|epsilon|alpha|beta|gamma|Delta|delta|rho|Sigma|sigma|Omega|omega|Theta|theta|phi|varphi|Phi|lambda|Lambda|mu|nu|tau|eta|pi|chi|kappa|oint|int|sum|infty|times|cdot|pm|leq|le|geq|ge|neq|ne|approx|propto|Rightarrow|Leftarrow|Leftrightarrow|iff|leftrightarrow|rightarrow|leftarrow|to|rightleftharpoons|circ|AA|cap|cup|in|notin|forall|exists|dots|ldots|uparrow|downarrow|gg|sin|cos|tan|cot|sec|csc|log|ln|lim|exp|left|right)(?![A-Za-z])|\*\*[^*\n]{1,220}\*\*|[A-Za-zΦΔεμλσρθωΩαβγτΛχ°\u0302\u0304]_(?:\{[^{}]{1,16}\}|1\/2|[A-Za-z0-9+-]{1,12}(?![A-Za-z0-9_]))|[A-Za-z0-9)\]}₀-₉\u0302\u0304]\^(?:\{[^{}]{1,14}\}|[-+]?[A-Za-z0-9]{1,8}(?![A-Za-z0-9]))/;
const COMBINING_VEC_TOKEN_RE = /(?:d[A-Za-z]|Δ[A-Za-z]|[A-Za-zΦΔεμλσρθωΩαβγτΛχ])\u20D7/g;

export function convertLatexInline(expr: string, allowHtml: boolean): string {
  let s = expr
    .replace(/\\\u20D7tau/g, allowHtml ? '<span class="math-vec">τ</span>' : 'τ')
    .replace(/\\%/g, '%');
  // Replace symbol/command tokens before stripping \text{...} and parsing _/^ so boundaries like \epsilon_0 and \cdot\text{m} are preserved.
  for (const [re, sym] of MATH_CMD_MAP) s = s.replace(re, sym);
  s = s
    .replace(/\\(?:text|mathrm|mathbf|operatorname)\{([^{}]*)\}/g, '$1')
    .replace(/\\mathbb\{([A-Z])\}/g, (_, c: string) => ({ R: 'ℝ', N: 'ℕ', Z: 'ℤ', Q: 'ℚ', C: 'ℂ' }[c] || c))
    .replace(/\\xrightarrow\{([^{}]*)\}/g, (_, l: string) => (l.trim() ? ` —(${l.trim()})→ ` : ' → '))
    .replace(/\\vec\{([^{}]+)\}/g, (_, v: string) =>
      allowHtml ? `<span class="math-vec">${v.trim()}</span>` : v.trim(),
    )
    .replace(COMBINING_VEC_TOKEN_RE, (m: string) => {
      const base = m.slice(0, -1);
      return allowHtml ? `<span class="math-vec">${base}</span>` : base;
    })
    .replace(/\u20D7/g, '')
    .replace(/\\hat\{([^{}]+)\}/g, (_, v: string) => ({ i: 'î', j: 'ĵ', k: 'k̂', n: 'n̂', r: 'r̂' }[v.trim()] || `${v.trim()}\u0302`))
    .replace(/\\(?:bar|overline)\{([^{}]+)\}/g, (_, v: string) => `${v.trim()}\u0304`)
    .replace(/\\(?:d|t)?frac\{([^{}]+)\}\{([^{}]+)\}/g, (_, n: string, d: string) => {
      const nt = n.trim();
      const dt = d.trim();
      const k = `${nt}/${dt}`;
      if (k === '1/2') return '½';
      if (k === '1/4') return '¼';
      if (k === '3/4') return '¾';
      if (allowHtml) {
        return `<span class="math-frac"><span class="math-num">${nt}</span><span class="math-den">${dt}</span></span>`;
      }
      const ns = /[+\-\s]/.test(nt) ? `(${nt})` : nt;
      const ds = /[+\-\s/*·×]/.test(dt) ? `(${dt})` : dt;
      return `${ns}/${ds}`;
    })
    .replace(/\\sqrt\{([^{}]+)\}/g, (_, v: string) => (/^[a-zA-Z0-9πλμ]+$/.test(v.trim()) ? `√${v.trim()}` : `√(${v.trim()})`));
  s = s.replace(/\*\*([^*\n]{1,220}?)\*\*/g, allowHtml ? '<strong>$1</strong>' : '$1');
  // eslint-disable-next-line no-misleading-character-class -- combining diacritics (U+0302/U+0304) are intentional math marks
  s = s.replace(/(<span class="math-vec">[^<]+<\/span>|[A-Za-z0-9)\]}₀-₉\u0302\u0304])\^(?:\{([^{}]{1,14})\}|([-+]?[A-Za-z0-9°]{1,8})(?![A-Za-z0-9]))/g, (_, base: string, grp?: string, ch?: string) => {
    const val = (grp ?? ch ?? '').trim();
    if (val === '°') return `${base}°`;
    const chars = [...val];
    if (!allowHtml && chars.every((c) => MATH_SUP_MAP[c])) {
      return `${base}${chars.map((c) => MATH_SUP_MAP[c]).join('')}`;
    }
    if (allowHtml) return `${base}<sup>${val}</sup>`;
    return `${base}${chars.every((c) => MATH_SUP_MAP[c]) ? chars.map((c) => MATH_SUP_MAP[c]).join('') : `^${val}`}`;
  });
  // eslint-disable-next-line no-misleading-character-class -- combining diacritics (U+0302/U+0304) are intentional math marks
  s = s.replace(/(<span class="math-vec">[^<]+<\/span>|[A-Za-zΦΔεμλσρθωΩαβγτΛχ°\u0302\u0304])_(?:\{([^{}]{1,16})\}|(1\/2|[A-Za-z0-9+-]{1,12})(?![A-Za-z0-9_]))/g, (_, base: string, grp?: string, ch?: string) => {
    const val = (grp ?? ch ?? '').trim();
    if (val === '1/2') return allowHtml ? `${base}<sub>1/2</sub>` : `${base}₁/₂`;
    const chars = [...val];
    if (!allowHtml && chars.every((c) => MATH_SUB_MAP[c])) {
      return `${base}${chars.map((c) => MATH_SUB_MAP[c]).join('')}`;
    }
    if (allowHtml) return `${base}<sub>${val}</sub>`;
    return `${base}${chars.every((c) => MATH_SUB_MAP[c]) ? chars.map((c) => MATH_SUB_MAP[c]).join('') : `_${val}`}`;
  });
  if (allowHtml) {
    s = s.replace(
      /(<span class="math-vec">[^<]+<\/span>|[ΣΔΦ]?[A-Za-zλσμqF][₀₁₂0-9]*)\s*\/\s*(\([0-9A-Za-zπε₀₁₂²³⁴rσλ\s·×]+\)|2?ε[₀0]|q[₀0]|4πε[₀0]r²)/g,
      (_, num: string, den: string) => {
        const cleanDen = den.startsWith('(') && den.endsWith(')') ? den.slice(1, -1) : den;
        return `<span class="math-frac"><span class="math-num">${num}</span><span class="math-den">${cleanDen}</span></span>`;
      },
    );
  }
  return s.replace(/\\([{}])/g, '$1').replace(/\s{2,}/g, ' ').trim();
}

export function sanitizeMathText(raw: string, allowHtml = false): string {
  if (!raw) return raw;
  const needsPass = HAS_RAW_LATEX_RE.test(raw) || raw.includes('\u20D7');
  if (!needsPass) return raw;
  let out = raw
    .replace(/\$\$([\s\S]+?)\$\$/g, (_, e: string) => convertLatexInline(e, allowHtml))
    .replace(/\$([^$\n]{1,260}?)\$/g, (_, e: string) => convertLatexInline(e, allowHtml));
  if (HAS_RAW_LATEX_RE.test(out) || out.includes('\u20D7')) {
    out = convertLatexInline(out, allowHtml);
  }
  return out.replace(/\u20D7/g, '');
}

function balanceHtmlContainerTags(html: string): string {
  if (!html) return html;
  const tagRe = /<\/?(div|section)\b[^>]*>/gi;
  let divDepth = 0;
  let secDepth = 0;
  let out = '';
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(html)) !== null) {
    const tag = m[0];
    const name = m[1].toLowerCase();
    const isClose = tag.startsWith('</');
    out += html.slice(last, m.index);
    if (name === 'div') {
      if (!isClose) {
        divDepth++;
        out += tag;
      } else if (divDepth > 0) {
        divDepth--;
        out += tag;
      }
    } else if (name === 'section') {
      if (!isClose) {
        secDepth++;
        out += tag;
      } else if (secDepth > 0) {
        secDepth--;
        out += tag;
      }
    }
    last = tagRe.lastIndex;
  }
  out += html.slice(last);
  while (divDepth-- > 0) out += '</div>';
  while (secDepth-- > 0) out += '</section>';
  return out;
}

// --- Allowlist HTML sanitizer (P0-1) ---------------------------------------
// Content can now arrive from the remote Worker/R2 edge, so notes/diagram HTML
// must be treated as untrusted. This is a pure string tokenizer (no DOM), so it
// behaves identically in the browser, the Android WebView portal bundle, and
// the node test harness. It keeps only the markup the notes/diagram corpus
// actually uses (flow content, tables, inline SVG shapes, math spans) and:
//   * drops script/style/iframe/object/embed/form/template/foreignObject/
//     MathML/SMIL-animation elements together with their contents,
//   * strips every on* event attribute and any attribute not allowlisted,
//   * rejects javascript:/data:text/html/vbscript:/file: URLs (entity-decoded
//     and control-stripped before the scheme check, like browser URL parsing),
//   * limits href/src to http(s), relative URLs, and (img only) data:image.

const NOTES_ALLOWED_TAGS = new Set([
  'a', 'abbr', 'b', 'bdi', 'bdo', 'blockquote', 'br', 'caption', 'cite', 'code', 'dd', 'details',
  'div', 'dl', 'dt', 'em', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'i', 'img', 'li', 'mark',
  'ol', 'p', 'pre', 'q', 's', 'section', 'small', 'span', 'strong', 'sub', 'summary', 'sup',
  'table', 'tbody', 'td', 'tfoot', 'th', 'thead', 'tr', 'u', 'ul',
  'svg', 'g', 'defs', 'marker', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline',
  'polygon', 'text', 'tspan', 'lineargradient', 'radialgradient', 'stop', 'clippath', 'mask',
  'pattern', 'use', 'image',
]);

const NOTES_SVG_TAGS = new Set([
  'svg', 'g', 'defs', 'marker', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline',
  'polygon', 'text', 'tspan', 'lineargradient', 'radialgradient', 'stop', 'clippath', 'mask',
  'pattern', 'use', 'image',
]);

// Removed together with their contents (nesting-aware).
const NOTES_DROP_CONTENT_TAGS = new Set([
  'script', 'style', 'iframe', 'object', 'applet', 'form', 'noscript', 'template',
  'foreignobject', 'annotation-xml', 'math', 'mtext', 'title',
  'animate', 'set', 'animatetransform', 'animatemotion',
]);
// Void elements that never have contents to skip over.
const NOTES_DROP_VOID_TAGS = new Set(['base', 'link', 'meta', 'embed']);

const NOTES_GLOBAL_ATTRS = new Set(['class', 'id', 'title', 'lang', 'dir', 'role', 'tabindex', 'style', 'hidden']);

const NOTES_SVG_ATTRS = new Set([
  'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'width', 'height', 'd',
  'points', 'transform', 'viewbox', 'preserveaspectratio', 'xmlns', 'fill', 'stroke',
  'stroke-width', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-linecap', 'stroke-linejoin',
  'stroke-miterlimit', 'stroke-opacity', 'fill-opacity', 'opacity', 'font-size', 'font-weight',
  'font-family', 'font-style', 'text-anchor', 'dy', 'dx', 'baseline-shift', 'marker-start',
  'marker-mid', 'marker-end', 'markerwidth', 'markerheight', 'markerunits', 'refx', 'refy',
  'orient', 'offset', 'stop-color', 'stop-opacity', 'gradientunits', 'gradienttransform',
  'spreadmethod', 'clippathunits', 'maskunits', 'maskcontentunits', 'href', 'xlink:href',
]);

const NOTES_TAG_ATTRS: Record<string, Set<string>> = {
  a: new Set(['href', 'target', 'rel']),
  img: new Set(['src', 'alt', 'width', 'height', 'loading']),
  image: new Set(['src', 'alt', 'width', 'height']),
  td: new Set(['colspan', 'rowspan']),
  th: new Set(['colspan', 'rowspan']),
  ol: new Set(['start', 'type']),
  li: new Set(['value']),
  blockquote: new Set(['cite']),
  q: new Set(['cite']),
};

// Attribute names whose case matters inside inline SVG.
const NOTES_ATTR_CANONICAL: Record<string, string> = {
  viewbox: 'viewBox',
  preserveaspectratio: 'preserveAspectRatio',
  markerwidth: 'markerWidth',
  markerheight: 'markerHeight',
  markerunits: 'markerUnits',
  refx: 'refX',
  refy: 'refY',
  gradientunits: 'gradientUnits',
  gradienttransform: 'gradientTransform',
  spreadmethod: 'spreadMethod',
  clippathunits: 'clipPathUnits',
  maskunits: 'maskUnits',
  maskcontentunits: 'maskContentUnits',
};

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", colon: ':', Tab: '\t', NewLine: '\n',
  sol: '/', lpar: '(', rpar: ')',
};

function decodeHtmlEntities(value: string): string {
  return value.replace(/&(#(?:[xX][0-9a-fA-F]+|\d+)|[a-zA-Z][a-zA-Z0-9]*);?/g, (whole, body: string) => {
    if (body.startsWith('#')) {
      const num = body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      if (!Number.isFinite(num) || num < 0 || num > 0x10ffff) return whole;
      try {
        return String.fromCodePoint(num);
      } catch {
        return whole;
      }
    }
    return NAMED_ENTITIES[body] ?? whole;
  });
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function isSafeNotesUrl(decoded: string, opts: { allowDataImage?: boolean; allowMailTel?: boolean }): boolean {
  // Browsers strip tabs/newlines anywhere in a URL and leading C0 controls.
  // eslint-disable-next-line no-control-regex
  const compact = decoded.replace(/[\u0000-\u0020]/g, '');
  if (!compact) return false;
  if (compact.startsWith('//')) return false; // protocol-relative: not needed by notes content
  const scheme = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(compact)?.[1]?.toLowerCase();
  if (!scheme) return true; // relative path, fragment, or query
  if (scheme === 'http' || scheme === 'https') return true;
  if (opts.allowMailTel && (scheme === 'mailto' || scheme === 'tel')) return true;
  if (opts.allowDataImage && /^data:image\/(?:png|jpe?g|gif|webp);base64,/i.test(compact)) return true;
  return false;
}

function sanitizeStyleAttrValue(decoded: string): string | null {
  const compact = decoded.replace(/[\t\r\n]/g, '');
  if (/url\s*\(|expression\s*\(|javascript:|vbscript:|-moz-binding|behavior\s*:/i.test(compact)) return null;
  const kept = compact
    .split(';')
    .map((d) => d.trim())
    .filter((d) => /^[a-z-]+\s*:\s*\S/.test(d));
  return kept.length > 0 ? kept.join(';') : null;
}

function sanitizeNotesAttrs(tag: string, attrs: Array<readonly [string, string]>): string {
  const out: Array<readonly [string, string]> = [];
  const seen = new Set<string>();
  let targetBlank = false;
  let relValue: string[] = [];
  for (const [rawName, rawValue] of attrs) {
    const lower = rawName.toLowerCase();
    if (seen.has(lower) || lower.startsWith('on')) continue;
    const decoded = decodeHtmlEntities(rawValue);
    const tagAttrs = NOTES_TAG_ATTRS[tag];
    const isAllowed =
      NOTES_GLOBAL_ATTRS.has(lower) ||
      lower.startsWith('aria-') ||
      /^data-[a-z0-9_-]+$/.test(lower) ||
      (tagAttrs?.has(lower) ?? false) ||
      NOTES_SVG_ATTRS.has(lower);
    if (!isAllowed) continue;

    let value = decoded.trim();
    if (lower === 'style') {
      const clean = sanitizeStyleAttrValue(decoded);
      if (!clean) continue;
      value = clean;
    } else if (lower === 'href' || lower === 'xlink:href') {
      if (tag === 'use') {
        if (!value.startsWith('#')) continue;
      } else if (tag === 'a') {
        if (!isSafeNotesUrl(decoded, { allowMailTel: true })) continue;
      } else if (tag === 'image') {
        if (!isSafeNotesUrl(decoded, { allowDataImage: true })) continue;
      } else {
        continue;
      }
    } else if (lower === 'src' && (tag === 'img' || tag === 'image')) {
      if (!isSafeNotesUrl(decoded, { allowDataImage: true })) continue;
    } else if (lower === 'cite') {
      if (!isSafeNotesUrl(decoded, {})) continue;
    } else if (lower === 'target') {
      if (value !== '_blank' && value !== '_self') continue;
      targetBlank = value === '_blank';
    } else if (lower === 'rel') {
      relValue = value.split(/\s+/).filter((t) => ['noopener', 'noreferrer', 'nofollow', 'ugc', 'sponsored'].includes(t));
      continue; // re-emitted below together with the _blank hardening
    } else if (lower === 'loading') {
      if (value !== 'lazy' && value !== 'eager') continue;
    } else if (/url\s*\(/i.test(decoded)) {
      // Paint-server references only: fill="url(#id)" etc.
      if (!/^url\(\s*['"]?#[a-zA-Z0-9_-]+['"]?\s*\)$/.test(value)) continue;
    }
    seen.add(lower);
    out.push([NOTES_ATTR_CANONICAL[lower] ?? lower, value]);
  }
  if (tag === 'a') {
    if (targetBlank) {
      for (const t of ['noopener', 'noreferrer']) if (!relValue.includes(t)) relValue.push(t);
    }
    if (relValue.length > 0) out.push(['rel', relValue.join(' ')]);
  }
  return out.map(([n, v]) => ` ${n}="${escapeHtmlAttr(v)}"`).join('');
}

function processNotesHtml(html: string, applyMath: boolean): string {
  let out = '';
  let i = 0;
  const n = html.length;
  let dropTag: string | null = null;
  let dropDepth = 0;
  let svgDepth = 0;
  let subSupDepth = 0;

  const emitText = (text: string) => {
    if (dropTag || !text) return;
    if (!applyMath) {
      out += text;
      return;
    }
    out +=
      subSupDepth > 0
        ? text.replace(/\\%/g, '%').replace(/\u20D7/g, '')
        : sanitizeMathText(text, svgDepth === 0);
  };

  while (i < n) {
    const lt = html.indexOf('<', i);
    if (lt === -1) {
      emitText(html.slice(i));
      break;
    }
    if (lt > i) emitText(html.slice(i, lt));

    if (html.startsWith('<!--', lt)) {
      const end = html.indexOf('-->', lt + 4);
      i = end === -1 ? n : end + 3;
      continue;
    }
    if (html.startsWith('<![CDATA[', lt)) {
      const end = html.indexOf(']]>', lt + 9);
      i = end === -1 ? n : end + 3;
      continue;
    }
    const next = html[lt + 1] || '';
    if (next === '!' || next === '?') {
      const end = html.indexOf('>', lt + 2);
      i = end === -1 ? n : end + 1;
      continue;
    }
    const tagMatch = /^<(\/?)([a-zA-Z][a-zA-Z0-9-]*)/.exec(html.slice(lt, lt + 80));
    if (!tagMatch) {
      emitText('&lt;');
      i = lt + 1;
      continue;
    }

    // Parse attributes (quote-aware); an unquoted '<' before '>' means this
    // was literal text such as "A<170" — emit '&lt;' and rescan after it.
    let p = lt + tagMatch[0].length;
    const attrs: Array<readonly [string, string]> = [];
    let selfClosing = false;
    let closed = false;
    while (p < n) {
      while (p < n && /\s/.test(html[p])) p++;
      if (p >= n) break;
      const ch = html[p];
      if (ch === '>') {
        closed = true;
        p++;
        break;
      }
      if (ch === '/') {
        if (html[p + 1] === '>') {
          selfClosing = true;
          closed = true;
          p += 2;
        } else {
          p++;
        }
        continue;
      }
      if (ch === '<') break;
      const nameStart = p;
      while (p < n && !/[\s=/>]/.test(html[p]) && html[p] !== '<') p++;
      const attrName = html.slice(nameStart, p);
      if (!attrName) break;
      while (p < n && /\s/.test(html[p])) p++;
      let attrValue = '';
      if (html[p] === '=') {
        p++;
        while (p < n && /\s/.test(html[p])) p++;
        const quote = html[p];
        if (quote === '"' || quote === "'") {
          const endQuote = html.indexOf(quote, p + 1);
          if (endQuote === -1) break;
          attrValue = html.slice(p + 1, endQuote);
          p = endQuote + 1;
        } else {
          const valStart = p;
          while (p < n && !/\s/.test(html[p]) && html[p] !== '>') p++;
          attrValue = html.slice(valStart, p);
        }
      }
      attrs.push([attrName, attrValue]);
    }
    if (!closed) {
      emitText('&lt;');
      i = lt + 1;
      continue;
    }
    i = p;

    const isClose = tagMatch[1] === '/';
    const name = tagMatch[2].toLowerCase();

    if (dropTag) {
      if (!isClose && name === dropTag && !selfClosing) dropDepth++;
      else if (isClose && name === dropTag) {
        dropDepth--;
        if (dropDepth <= 0) dropTag = null;
      }
      continue;
    }

    if (isClose) {
      if (name === 'svg' && svgDepth > 0) svgDepth--;
      if ((name === 'sub' || name === 'sup') && subSupDepth > 0) subSupDepth--;
      if (NOTES_ALLOWED_TAGS.has(name)) out += `</${name}>`;
      continue;
    }

    if (NOTES_DROP_CONTENT_TAGS.has(name)) {
      if (!selfClosing) {
        dropTag = name;
        dropDepth = 1;
      }
      continue;
    }
    if (NOTES_DROP_VOID_TAGS.has(name)) continue;
    if (!NOTES_ALLOWED_TAGS.has(name)) continue; // strip tag, keep inner text

    if (name === 'svg') svgDepth++;
    if (name === 'sub' || name === 'sup') subSupDepth++;
    const selfCloseOut = selfClosing && NOTES_SVG_TAGS.has(name) ? '/>' : '>';
    out += `<${name}${sanitizeNotesAttrs(name, attrs)}${selfCloseOut}`;
    if (selfClosing && name === 'svg') svgDepth = Math.max(0, svgDepth - 1);
  }
  return out;
}

/** Allowlist-sanitizes notes/diagram HTML without any math conversion. */
export function sanitizeHtmlAllowlist(html: string): string {
  if (!html) return html;
  return processNotesHtml(html, false);
}

export function sanitizeMathHtml(html: string): string {
  if (!html) return html;
  const rawCleaned = html.replace(/<div class="diagram-(?:tools|controls)[^"]*"[^>]*>[\s\S]*?<\/div>/gi, '');
  const cleaned = balanceHtmlContainerTags(rawCleaned);
  return processNotesHtml(cleaned, true);
}

function mapSubSupToPlain(raw: string): string {
  if (!raw || (!raw.includes('<') && !raw.includes('>'))) return raw;
  return raw
    .replace(/<sup>([^<>{}]{1,24})<\/sup>/gi, (_, inner: string) => {
      const trimmed = inner.trim();
      const chars = [...trimmed];
      return chars.length > 0 && chars.every((c) => MATH_SUP_MAP[c])
        ? chars.map((c) => MATH_SUP_MAP[c]).join('')
        : `^${trimmed}`;
    })
    .replace(/<sub>([^<>{}]{1,24})<\/sub>/gi, (_, inner: string) => {
      const trimmed = inner.trim();
      const chars = [...trimmed];
      return chars.length > 0 && chars.every((c) => MATH_SUB_MAP[c])
        ? chars.map((c) => MATH_SUB_MAP[c]).join('')
        : `_${trimmed}`;
    })
    .replace(/<\/?span\b[^>]*>/gi, '')
    .replace(/<\/?(?:sup|sub)\s*>/gi, '');
}

function restoreSafeSubSupTags(escapedHtml: string): string {
  if (!escapedHtml || !/&lt;\/?(?:sup|sub)\s*&gt;/i.test(escapedHtml)) {
    return escapedHtml;
  }
  const tagRe = /&lt;(\/?)(sup|sub)\s*&gt;/gi;
  const openStack: Array<'sup' | 'sub'> = [];
  let out = '';
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(escapedHtml)) !== null) {
    out += escapedHtml.slice(last, m.index);
    const isClose = m[1] === '/';
    const name = m[2].toLowerCase() as 'sup' | 'sub';
    if (!isClose) {
      openStack.push(name);
      out += `<${name}>`;
    } else {
      const idx = openStack.lastIndexOf(name);
      if (idx !== -1) {
        while (openStack.length - 1 > idx) {
          out += `</${openStack.pop()}>`;
        }
        openStack.pop();
        out += `</${name}>`;
      }
    }
    last = tagRe.lastIndex;
  }
  out += escapedHtml.slice(last);
  while (openStack.length > 0) {
    out += `</${openStack.pop()}>`;
  }
  return out.replace(
    /&lt;span\s+class=(?:&quot;|&#39;)math-(vec|frac|num|den)(?:&quot;|&#39;)&gt;([\s\S]*?)&lt;\/span&gt;/gi,
    '<span class="math-$1">$2</span>',
  );
}

export function esc(value: unknown): string {
  const plain = mapSubSupToPlain(String(value ?? ''));
  const clean = sanitizeMathText(plain, false);
  return clean
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escMath(value: unknown): string {
  const escaped = String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
  return restoreSafeSubSupTags(sanitizeMathText(escaped, true));
}

/**
 * Validates dynamic URLs before rendering into href/src attributes,
 * rejecting javascript:, data:, vbscript:, and malformed schemes.
 */
export function sanitizeHttpUrl(raw: unknown, fallback = 'https://biharboardonline.bihar.gov.in/'): string {
  const txt = String(raw ?? '').trim();
  if (!txt) return fallback;
  try {
    const parsed = new URL(txt, window.location.origin);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
    return fallback;
  } catch {
    return fallback;
  }
}
