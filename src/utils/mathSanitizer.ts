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

export function sanitizeMathHtml(html: string): string {
  if (!html) return html;
  const rawCleaned = html.replace(/<div class="diagram-(?:tools|controls)[^"]*"[^>]*>[\s\S]*?<\/div>/gi, '');
  const cleaned = balanceHtmlContainerTags(rawCleaned);
  if (!HAS_RAW_LATEX_RE.test(cleaned) && !cleaned.includes('\u20D7')) return cleaned;
  const tagRe = /<\/?[a-zA-Z][a-zA-Z0-9-]*(?:\s+(?:[^"'<>]|"[^"]*"|'[^']*')*)?\s*\/?>/g;
  return cleaned
    .split(/(<svg\b[\s\S]*?<\/svg>)/gi)
    .map((part) => {
      const allowHtml = !/^<svg\b/i.test(part);
      let res = '';
      let last = 0;
      let subSupDepth = 0;
      tagRe.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = tagRe.exec(part)) !== null) {
        if (m.index > last) {
          const slice = part.slice(last, m.index);
          res +=
            subSupDepth > 0
              ? slice.replace(/\\%/g, '%').replace(/\u20D7/g, '')
              : sanitizeMathText(slice, allowHtml);
        }
        const tag = m[0];
        if (/^<(?:sub|sup)\b/i.test(tag)) subSupDepth++;
        else if (/^<\/(?:sub|sup)>/i.test(tag)) subSupDepth = Math.max(0, subSupDepth - 1);
        res += tag;
        last = tagRe.lastIndex;
      }
      if (last < part.length) {
        const tail = part.slice(last);
        res +=
          subSupDepth > 0
            ? tail.replace(/\\%/g, '%').replace(/\u20D7/g, '')
            : sanitizeMathText(tail, allowHtml);
      }
      return res;
    })
    .join('');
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
