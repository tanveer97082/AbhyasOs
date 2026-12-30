  const THEME_PRESETS = [
    {
      id: "abhyas-dark",
      icon: "✦",
      labelEn: "AbhyasOS Obsidian Dark",
      labelHi: "AbhyasOS ऑब्सीडियन डार्क",
      shortEn: "Obsidian",
      shortHi: "ऑब्सीडियन",
      bgHex: "#09090B",
      cardHex: "#111318",
      accentPrimary: "#10B981",
      accentSecondary: "#10B981",
      statusBarHex: "#09090B",
      isLight: false
    },
    {
      id: "abhyas-light",
      icon: "☀️",
      labelEn: "AbhyasOS Studio Light",
      labelHi: "AbhyasOS स्टूडियो लाइट",
      shortEn: "Studio Light",
      shortHi: "स्टूडियो लाइट",
      bgHex: "#FFFFFF",
      cardHex: "#F8FAFC",
      accentPrimary: "#059669",
      accentSecondary: "#059669",
      statusBarHex: "#FFFFFF",
      isLight: true
    },
    {
      id: "editorial",
      icon: "📜",
      labelEn: "Editorial Paper",
      labelHi: "एडिटोरियल पेपर",
      shortEn: "Editorial",
      shortHi: "एडिटोरियल",
      bgHex: "#FAF8F5",
      cardHex: "#FFFFFF",
      accentPrimary: "#2563EB",
      accentSecondary: "#059669",
      statusBarHex: "#FAF8F5",
      isLight: true
    },
    {
      id: "sepia",
      icon: "📖",
      labelEn: "Warm Sepia",
      labelHi: "वॉर्म सेपिया",
      shortEn: "Warm Sepia",
      shortHi: "वॉर्म सेपिया",
      bgHex: "#F4ECD8",
      cardHex: "#FBF6EA",
      accentPrimary: "#1D4ED8",
      accentSecondary: "#059669",
      statusBarHex: "#F4ECD8",
      isLight: true
    },
    {
      id: "midnight",
      icon: "🌑",
      labelEn: "Midnight Slate",
      labelHi: "मिडनाइट स्लेट",
      shortEn: "Midnight",
      shortHi: "मिडनाइट",
      bgHex: "#0B1120",
      cardHex: "#131C31",
      accentPrimary: "#2563EB",
      accentSecondary: "#10B981",
      statusBarHex: "#0B1120",
      isLight: false
    },
    {
      id: "cyber",
      icon: "⚡",
      labelEn: "Cyber High-Contrast",
      labelHi: "साइबर हाई-कॉन्ट्रास्ट",
      shortEn: "Cyber",
      shortHi: "साइबर",
      bgHex: "#050505",
      cardHex: "#0D0D10",
      accentPrimary: "#FACC15",
      accentSecondary: "#22D3EE",
      statusBarHex: "#050505",
      isLight: false
    },
    {
      id: "eye-shield",
      icon: "🛡️",
      labelEn: "Amber Eye-Shield (Zero-Blue-Light)",
      labelHi: "एम्बर आई-शील्ड (Zero-Blue-Light)",
      shortEn: "Eye-Shield",
      shortHi: "आई-शील्ड",
      bgHex: "#080705",
      cardHex: "#12100C",
      accentPrimary: "#D97706",
      accentSecondary: "#F59E0B",
      statusBarHex: "#080705",
      isLight: false
    }
  ];
  function normalizeThemeMode(raw) {
    const clean = String(raw || "").trim().toLowerCase();
    if (clean === "abhyas-dark" || clean === "amoled" || clean === "forest" || clean === "dark" || clean === "high-contrast" || clean === "high_contrast_dark") {
      return "abhyas-dark";
    }
    if (clean === "cyber") return "cyber";
    if (clean === "eye-shield" || clean === "eye_shield" || clean === "eyeshield") {
      return "eye-shield";
    }
    if (clean === "abhyas-light" || clean === "light") {
      return "abhyas-light";
    }
    if (clean === "navy" || clean === "midnight") return "midnight";
    if (clean === "editorial" || clean === "sepia" || clean === "system") {
      return clean;
    }
    return "abhyas-dark";
  }
  function resolveEffectiveThemeId(mode) {
    const norm = normalizeThemeMode(mode);
    if (norm === "system") {
      const prefersDark = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
      return prefersDark ? "abhyas-dark" : "abhyas-light";
    }
    return norm;
  }
  function getThemePresetMeta(mode) {
    const resolved = resolveEffectiveThemeId(mode);
    return THEME_PRESETS.find((t) => t.id === resolved) || THEME_PRESETS[0];
  }
  const MATH_SUP_MAP = {
    "0": "⁰",
    "1": "¹",
    "2": "²",
    "3": "³",
    "4": "⁴",
    "5": "⁵",
    "6": "⁶",
    "7": "⁷",
    "8": "⁸",
    "9": "⁹",
    "+": "⁺",
    "-": "⁻",
    "=": "⁼",
    "(": "⁽",
    ")": "⁾",
    "n": "ⁿ",
    "i": "ⁱ",
    "T": "ᵀ",
    "°": "°"
  };
  const MATH_SUB_MAP = {
    "0": "₀",
    "1": "₁",
    "2": "₂",
    "3": "₃",
    "4": "₄",
    "5": "₅",
    "6": "₆",
    "7": "₇",
    "8": "₈",
    "9": "₉",
    "+": "₊",
    "-": "₋",
    "=": "₌",
    "(": "₍",
    ")": "₎",
    "a": "ₐ",
    "e": "ₑ",
    "h": "ₕ",
    "i": "ᵢ",
    "j": "ⱼ",
    "k": "ₖ",
    "l": "ₗ",
    "m": "ₘ",
    "n": "ₙ",
    "o": "ₒ",
    "p": "ₚ",
    "r": "ᵣ",
    "s": "ₛ",
    "t": "ₜ",
    "u": "ᵤ",
    "v": "ᵥ",
    "x": "ₓ"
  };
  const MATH_CMD_MAP = [
    [/\\rightleftharpoons(?![A-Za-z])/g, "⇌"],
    [/\\Leftrightarrow(?![A-Za-z])|\\iff(?![A-Za-z])/g, "⇔"],
    [/\\leftrightarrow(?![A-Za-z])/g, "↔"],
    [/\\Rightarrow(?![A-Za-z])/g, "⇒"],
    [/\\Leftarrow(?![A-Za-z])/g, "⇐"],
    [/\\rightarrow(?![A-Za-z])|\\to(?![A-Za-z])/g, "→"],
    [/\\leftarrow(?![A-Za-z])/g, "←"],
    [/\\varepsilon(?![A-Za-z])|\\epsilon(?![A-Za-z])/g, "ε"],
    [/\\alpha(?![A-Za-z])/g, "α"],
    [/\\beta(?![A-Za-z])/g, "β"],
    [/\\gamma(?![A-Za-z])/g, "γ"],
    [/\\Delta(?![A-Za-z])/g, "Δ"],
    [/\\delta(?![A-Za-z])/g, "δ"],
    [/\\rho(?![A-Za-z])/g, "ρ"],
    [/\\Sigma(?![A-Za-z])/g, "Σ"],
    [/\\sigma(?![A-Za-z])/g, "σ"],
    [/\\Omega(?![A-Za-z])/g, "Ω"],
    [/\\omega(?![A-Za-z])/g, "ω"],
    [/\\Theta(?![A-Za-z])/g, "Θ"],
    [/\\theta(?![A-Za-z])/g, "θ"],
    [/\\Phi(?![A-Za-z])/g, "Φ"],
    [/\\phi(?![A-Za-z])|\\varphi(?![A-Za-z])/g, "φ"],
    [/\\lambda(?![A-Za-z])/g, "λ"],
    [/\\Lambda(?![A-Za-z])/g, "Λ"],
    [/\\mu(?![A-Za-z])/g, "μ"],
    [/\\nu(?![A-Za-z])/g, "ν"],
    [/\\tau(?![A-Za-z])/g, "τ"],
    [/\\eta(?![A-Za-z])/g, "η"],
    [/\\pi(?![A-Za-z])/g, "π"],
    [/\\chi(?![A-Za-z])/g, "χ"],
    [/\\kappa(?![A-Za-z])/g, "κ"],
    [/\\oint(?![A-Za-z])/g, "∮"],
    [/\\int(?![A-Za-z])/g, "∫"],
    [/\\sum(?![A-Za-z])/g, "∑"],
    [/\\infty(?![A-Za-z])/g, "∞"],
    [/\\times(?![A-Za-z])/g, "×"],
    [/\\cdot(?![A-Za-z])/g, "·"],
    [/\\pm(?![A-Za-z])/g, "±"],
    [/\\leq?(?![A-Za-z])/g, "≤"],
    [/\\geq?(?![A-Za-z])/g, "≥"],
    [/\\neq?(?![A-Za-z])/g, "≠"],
    [/\\approx(?![A-Za-z])/g, "≈"],
    [/\\propto(?![A-Za-z])/g, "∝"],
    [/\\circ(?![A-Za-z])/g, "°"],
    [/\\AA(?![A-Za-z])/g, "Å"],
    [/\\cap(?![A-Za-z])/g, "∩"],
    [/\\cup(?![A-Za-z])/g, "∪"],
    [/\\in(?![A-Za-z])/g, "∈"],
    [/\\notin(?![A-Za-z])/g, "∉"],
    [/\\forall(?![A-Za-z])/g, "∀"],
    [/\\exists(?![A-Za-z])/g, "∃"],
    [/\\dots(?![A-Za-z])|\\ldots(?![A-Za-z])/g, "…"],
    [/\\uparrow(?![A-Za-z])/g, "↑"],
    [/\\downarrow(?![A-Za-z])/g, "↓"],
    [/\\gg(?![A-Za-z])/g, "≫"],
    [/\\(sin|cos|tan|cot|sec|csc|log|ln|lim|exp)(?![A-Za-z])/g, "$1"],
    [/\\(?:left|right)(?![A-Za-z])/g, ""],
    [/\\[,;: ]/g, " "],
    [/\\!/g, ""]
  ];
  const HAS_RAW_LATEX_RE = /\u20D7|\$[^$\n]{1,260}\$|\\(?:frac|dfrac|tfrac|vec|hat|bar|overline|sqrt|text|mathrm|mathbf|operatorname|mathbb|xrightarrow|varepsilon|epsilon|alpha|beta|gamma|Delta|delta|rho|Sigma|sigma|Omega|omega|Theta|theta|phi|varphi|Phi|lambda|Lambda|mu|nu|tau|eta|pi|chi|kappa|oint|int|sum|infty|times|cdot|pm|leq|le|geq|ge|neq|ne|approx|propto|Rightarrow|Leftarrow|Leftrightarrow|iff|leftrightarrow|rightarrow|leftarrow|to|rightleftharpoons|circ|AA|cap|cup|in|notin|forall|exists|dots|ldots|uparrow|downarrow|gg|sin|cos|tan|cot|sec|csc|log|ln|lim|exp|left|right)(?![A-Za-z])|\*\*[^*\n]{1,220}\*\*|[A-Za-zΦΔεμλσρθωΩαβγτΛχ°\u0302\u0304]_(?:\{[^{}]{1,16}\}|1\/2|[A-Za-z0-9+-]{1,12}(?![A-Za-z0-9_]))|[A-Za-z0-9)\]}₀-₉\u0302\u0304]\^(?:\{[^{}]{1,14}\}|[-+]?[A-Za-z0-9]{1,8}(?![A-Za-z0-9]))/;
  const COMBINING_VEC_TOKEN_RE = /(?:d[A-Za-z]|Δ[A-Za-z]|[A-Za-zΦΔεμλσρθωΩαβγτΛχ])\u20D7/g;
  function convertLatexInline(expr, allowHtml) {
    let s = expr.replace(/\\\u20D7tau/g, allowHtml ? '<span class="math-vec">τ</span>' : "τ").replace(/\\%/g, "%");
    for (const [re, sym] of MATH_CMD_MAP) s = s.replace(re, sym);
    s = s.replace(/\\(?:text|mathrm|mathbf|operatorname)\{([^{}]*)\}/g, "$1").replace(/\\mathbb\{([A-Z])\}/g, (_, c) => ({ R: "ℝ", N: "ℕ", Z: "ℤ", Q: "ℚ", C: "ℂ" })[c] || c).replace(/\\xrightarrow\{([^{}]*)\}/g, (_, l) => l.trim() ? ` —(${l.trim()})→ ` : " → ").replace(
      /\\vec\{([^{}]+)\}/g,
      (_, v) => allowHtml ? `<span class="math-vec">${v.trim()}</span>` : v.trim()
    ).replace(COMBINING_VEC_TOKEN_RE, (m) => {
      const base = m.slice(0, -1);
      return allowHtml ? `<span class="math-vec">${base}</span>` : base;
    }).replace(/\u20D7/g, "").replace(/\\hat\{([^{}]+)\}/g, (_, v) => ({ i: "î", j: "ĵ", k: "k̂", n: "n̂", r: "r̂" })[v.trim()] || `${v.trim()}̂`).replace(/\\(?:bar|overline)\{([^{}]+)\}/g, (_, v) => `${v.trim()}̄`).replace(/\\(?:d|t)?frac\{([^{}]+)\}\{([^{}]+)\}/g, (_, n2, d) => {
      const nt = n2.trim();
      const dt = d.trim();
      const k = `${nt}/${dt}`;
      if (k === "1/2") return "½";
      if (k === "1/4") return "¼";
      if (k === "3/4") return "¾";
      if (allowHtml) {
        return `<span class="math-frac"><span class="math-num">${nt}</span><span class="math-den">${dt}</span></span>`;
      }
      const ns = /[+\-\s]/.test(nt) ? `(${nt})` : nt;
      const ds = /[+\-\s/*·×]/.test(dt) ? `(${dt})` : dt;
      return `${ns}/${ds}`;
    }).replace(/\\sqrt\{([^{}]+)\}/g, (_, v) => /^[a-zA-Z0-9πλμ]+$/.test(v.trim()) ? `√${v.trim()}` : `√(${v.trim()})`);
    s = s.replace(/\*\*([^*\n]{1,220}?)\*\*/g, allowHtml ? "<strong>$1</strong>" : "$1");
    s = s.replace(/(<span class="math-vec">[^<]+<\/span>|[A-Za-z0-9)\]}₀-₉\u0302\u0304])\^(?:\{([^{}]{1,14})\}|([-+]?[A-Za-z0-9°]{1,8})(?![A-Za-z0-9]))/g, (_, base, grp, ch) => {
      const val = (grp ?? ch ?? "").trim();
      if (val === "°") return `${base}°`;
      const chars = [...val];
      if (!allowHtml && chars.every((c) => MATH_SUP_MAP[c])) {
        return `${base}${chars.map((c) => MATH_SUP_MAP[c]).join("")}`;
      }
      if (allowHtml) return `${base}<sup>${val}</sup>`;
      return `${base}${chars.every((c) => MATH_SUP_MAP[c]) ? chars.map((c) => MATH_SUP_MAP[c]).join("") : `^${val}`}`;
    });
    s = s.replace(/(<span class="math-vec">[^<]+<\/span>|[A-Za-zΦΔεμλσρθωΩαβγτΛχ°\u0302\u0304])_(?:\{([^{}]{1,16})\}|(1\/2|[A-Za-z0-9+-]{1,12})(?![A-Za-z0-9_]))/g, (_, base, grp, ch) => {
      const val = (grp ?? ch ?? "").trim();
      if (val === "1/2") return allowHtml ? `${base}<sub>1/2</sub>` : `${base}₁/₂`;
      const chars = [...val];
      if (!allowHtml && chars.every((c) => MATH_SUB_MAP[c])) {
        return `${base}${chars.map((c) => MATH_SUB_MAP[c]).join("")}`;
      }
      if (allowHtml) return `${base}<sub>${val}</sub>`;
      return `${base}${chars.every((c) => MATH_SUB_MAP[c]) ? chars.map((c) => MATH_SUB_MAP[c]).join("") : `_${val}`}`;
    });
    if (allowHtml) {
      s = s.replace(
        /(<span class="math-vec">[^<]+<\/span>|[ΣΔΦ]?[A-Za-zλσμqF][₀₁₂0-9]*)\s*\/\s*(\([0-9A-Za-zπε₀₁₂²³⁴rσλ\s·×]+\)|2?ε[₀0]|q[₀0]|4πε[₀0]r²)/g,
        (_, num, den) => {
          const cleanDen = den.startsWith("(") && den.endsWith(")") ? den.slice(1, -1) : den;
          return `<span class="math-frac"><span class="math-num">${num}</span><span class="math-den">${cleanDen}</span></span>`;
        }
      );
    }
    return s.replace(/\\([{}])/g, "$1").replace(/\s{2,}/g, " ").trim();
  }
  function sanitizeMathText(raw, allowHtml = false) {
    if (!raw) return raw;
    const needsPass = HAS_RAW_LATEX_RE.test(raw) || raw.includes("⃗");
    if (!needsPass) return raw;
    let out = raw.replace(/\$\$([\s\S]+?)\$\$/g, (_, e) => convertLatexInline(e, allowHtml)).replace(/\$([^$\n]{1,260}?)\$/g, (_, e) => convertLatexInline(e, allowHtml));
    if (HAS_RAW_LATEX_RE.test(out) || out.includes("⃗")) {
      out = convertLatexInline(out, allowHtml);
    }
    return out.replace(/\u20D7/g, "");
  }
  const NOTES_ALLOWED_TAGS = /* @__PURE__ */ new Set([
    "a",
    "abbr",
    "b",
    "bdi",
    "bdo",
    "blockquote",
    "br",
    "caption",
    "cite",
    "code",
    "dd",
    "details",
    "div",
    "dl",
    "dt",
    "em",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "hr",
    "i",
    "img",
    "li",
    "mark",
    "ol",
    "p",
    "pre",
    "q",
    "s",
    "section",
    "small",
    "span",
    "strong",
    "sub",
    "summary",
    "sup",
    "table",
    "tbody",
    "td",
    "tfoot",
    "th",
    "thead",
    "tr",
    "u",
    "ul",
    "svg",
    "g",
    "defs",
    "marker",
    "path",
    "rect",
    "circle",
    "ellipse",
    "line",
    "polyline",
    "polygon",
    "text",
    "tspan",
    "lineargradient",
    "radialgradient",
    "stop",
    "clippath",
    "mask",
    "pattern",
    "use",
    "image"
  ]);
  const NOTES_SVG_TAGS = /* @__PURE__ */ new Set([
    "svg",
    "g",
    "defs",
    "marker",
    "path",
    "rect",
    "circle",
    "ellipse",
    "line",
    "polyline",
    "polygon",
    "text",
    "tspan",
    "lineargradient",
    "radialgradient",
    "stop",
    "clippath",
    "mask",
    "pattern",
    "use",
    "image"
  ]);
  const NOTES_DROP_CONTENT_TAGS = /* @__PURE__ */ new Set([
    "script",
    "style",
    "iframe",
    "object",
    "applet",
    "form",
    "noscript",
    "template",
    "foreignobject",
    "annotation-xml",
    "math",
    "mtext",
    "title",
    "animate",
    "set",
    "animatetransform",
    "animatemotion"
  ]);
  const NOTES_DROP_VOID_TAGS = /* @__PURE__ */ new Set(["base", "link", "meta", "embed"]);
  const NOTES_GLOBAL_ATTRS = /* @__PURE__ */ new Set(["class", "id", "title", "lang", "dir", "role", "tabindex", "style", "hidden"]);
  const NOTES_SVG_ATTRS = /* @__PURE__ */ new Set([
    "x",
    "y",
    "x1",
    "y1",
    "x2",
    "y2",
    "cx",
    "cy",
    "r",
    "rx",
    "ry",
    "width",
    "height",
    "d",
    "points",
    "transform",
    "viewbox",
    "preserveaspectratio",
    "xmlns",
    "fill",
    "stroke",
    "stroke-width",
    "stroke-dasharray",
    "stroke-dashoffset",
    "stroke-linecap",
    "stroke-linejoin",
    "stroke-miterlimit",
    "stroke-opacity",
    "fill-opacity",
    "opacity",
    "font-size",
    "font-weight",
    "font-family",
    "font-style",
    "text-anchor",
    "dy",
    "dx",
    "baseline-shift",
    "marker-start",
    "marker-mid",
    "marker-end",
    "markerwidth",
    "markerheight",
    "markerunits",
    "refx",
    "refy",
    "orient",
    "offset",
    "stop-color",
    "stop-opacity",
    "gradientunits",
    "gradienttransform",
    "spreadmethod",
    "clippathunits",
    "maskunits",
    "maskcontentunits",
    "href",
    "xlink:href"
  ]);
  const NOTES_TAG_ATTRS = {
    a: /* @__PURE__ */ new Set(["href", "target", "rel"]),
    img: /* @__PURE__ */ new Set(["src", "alt", "width", "height", "loading"]),
    image: /* @__PURE__ */ new Set(["src", "alt", "width", "height"]),
    td: /* @__PURE__ */ new Set(["colspan", "rowspan"]),
    th: /* @__PURE__ */ new Set(["colspan", "rowspan"]),
    ol: /* @__PURE__ */ new Set(["start", "type"]),
    li: /* @__PURE__ */ new Set(["value"]),
    blockquote: /* @__PURE__ */ new Set(["cite"]),
    q: /* @__PURE__ */ new Set(["cite"])
  };
  const NOTES_ATTR_CANONICAL = {
    viewbox: "viewBox",
    preserveaspectratio: "preserveAspectRatio",
    markerwidth: "markerWidth",
    markerheight: "markerHeight",
    markerunits: "markerUnits",
    refx: "refX",
    refy: "refY",
    gradientunits: "gradientUnits",
    gradienttransform: "gradientTransform",
    spreadmethod: "spreadMethod",
    clippathunits: "clipPathUnits",
    maskunits: "maskUnits",
    maskcontentunits: "maskContentUnits"
  };
  const NAMED_ENTITIES = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    colon: ":",
    Tab: "	",
    NewLine: "\n",
    sol: "/",
    lpar: "(",
    rpar: ")"
  };
  function decodeHtmlEntities(value) {
    return value.replace(/&(#(?:[xX][0-9a-fA-F]+|\d+)|[a-zA-Z][a-zA-Z0-9]*);?/g, (whole, body) => {
      if (body.startsWith("#")) {
        const num = body[1] === "x" || body[1] === "X" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
        if (!Number.isFinite(num) || num < 0 || num > 1114111) return whole;
        try {
          return String.fromCodePoint(num);
        } catch {
          return whole;
        }
      }
      return NAMED_ENTITIES[body] ?? whole;
    });
  }
  function escapeHtmlAttr(value) {
    return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function isSafeNotesUrl(decoded, opts) {
    const compact = decoded.replace(/[\u0000-\u0020]/g, "");
    if (!compact) return false;
    if (compact.startsWith("//")) return false;
    const scheme = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(compact)?.[1]?.toLowerCase();
    if (!scheme) return true;
    if (scheme === "http" || scheme === "https") return true;
    if (opts.allowMailTel && (scheme === "mailto" || scheme === "tel")) return true;
    if (opts.allowDataImage && /^data:image\/(?:png|jpe?g|gif|webp);base64,/i.test(compact)) return true;
    return false;
  }
  function sanitizeStyleAttrValue(decoded) {
    const compact = decoded.replace(/[\t\r\n]/g, "");
    if (/url\s*\(|expression\s*\(|javascript:|vbscript:|-moz-binding|behavior\s*:/i.test(compact)) return null;
    const kept = compact.split(";").map((d) => d.trim()).filter((d) => /^[a-z-]+\s*:\s*\S/.test(d));
    return kept.length > 0 ? kept.join(";") : null;
  }
  function sanitizeNotesAttrs(tag, attrs) {
    const out = [];
    const seen = /* @__PURE__ */ new Set();
    let targetBlank = false;
    let relValue = [];
    for (const [rawName, rawValue] of attrs) {
      const lower = rawName.toLowerCase();
      if (seen.has(lower) || lower.startsWith("on")) continue;
      const decoded = decodeHtmlEntities(rawValue);
      const tagAttrs = NOTES_TAG_ATTRS[tag];
      const isAllowed = NOTES_GLOBAL_ATTRS.has(lower) || lower.startsWith("aria-") || /^data-[a-z0-9_-]+$/.test(lower) || (tagAttrs?.has(lower) ?? false) || NOTES_SVG_ATTRS.has(lower);
      if (!isAllowed) continue;
      let value = decoded.trim();
      if (lower === "style") {
        const clean = sanitizeStyleAttrValue(decoded);
        if (!clean) continue;
        value = clean;
      } else if (lower === "href" || lower === "xlink:href") {
        if (tag === "use") {
          if (!value.startsWith("#")) continue;
        } else if (tag === "a") {
          if (!isSafeNotesUrl(decoded, { allowMailTel: true })) continue;
        } else if (tag === "image") {
          if (!isSafeNotesUrl(decoded, { allowDataImage: true })) continue;
        } else {
          continue;
        }
      } else if (lower === "src" && (tag === "img" || tag === "image")) {
        if (!isSafeNotesUrl(decoded, { allowDataImage: true })) continue;
      } else if (lower === "cite") {
        if (!isSafeNotesUrl(decoded, {})) continue;
      } else if (lower === "target") {
        if (value !== "_blank" && value !== "_self") continue;
        targetBlank = value === "_blank";
      } else if (lower === "rel") {
        relValue = value.split(/\s+/).filter((t) => ["noopener", "noreferrer", "nofollow", "ugc", "sponsored"].includes(t));
        continue;
      } else if (lower === "loading") {
        if (value !== "lazy" && value !== "eager") continue;
      } else if (/url\s*\(/i.test(decoded)) {
        if (!/^url\(\s*['"]?#[a-zA-Z0-9_-]+['"]?\s*\)$/.test(value)) continue;
      }
      seen.add(lower);
      out.push([NOTES_ATTR_CANONICAL[lower] ?? lower, value]);
    }
    if (tag === "a") {
      if (targetBlank) {
        for (const t of ["noopener", "noreferrer"]) if (!relValue.includes(t)) relValue.push(t);
      }
      if (relValue.length > 0) out.push(["rel", relValue.join(" ")]);
    }
    return out.map(([n2, v]) => ` ${n2}="${escapeHtmlAttr(v)}"`).join("");
  }
