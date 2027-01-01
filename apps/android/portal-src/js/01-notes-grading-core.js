  function processNotesHtml(html, applyMath) {
    let out = "";
    let i = 0;
    const n2 = html.length;
    let dropTag = null;
    let dropDepth = 0;
    const emitText = (text) => {
      if (dropTag || !text) return;
      {
        out += text;
        return;
      }
    };
    while (i < n2) {
      const lt = html.indexOf("<", i);
      if (lt === -1) {
        emitText(html.slice(i));
        break;
      }
      if (lt > i) emitText(html.slice(i, lt));
      if (html.startsWith("<!--", lt)) {
        const end = html.indexOf("-->", lt + 4);
        i = end === -1 ? n2 : end + 3;
        continue;
      }
      if (html.startsWith("<![CDATA[", lt)) {
        const end = html.indexOf("]]>", lt + 9);
        i = end === -1 ? n2 : end + 3;
        continue;
      }
      const next = html[lt + 1] || "";
      if (next === "!" || next === "?") {
        const end = html.indexOf(">", lt + 2);
        i = end === -1 ? n2 : end + 1;
        continue;
      }
      const tagMatch = /^<(\/?)([a-zA-Z][a-zA-Z0-9-]*)/.exec(html.slice(lt, lt + 80));
      if (!tagMatch) {
        emitText("&lt;");
        i = lt + 1;
        continue;
      }
      let p = lt + tagMatch[0].length;
      const attrs = [];
      let selfClosing = false;
      let closed = false;
      while (p < n2) {
        while (p < n2 && /\s/.test(html[p])) p++;
        if (p >= n2) break;
        const ch = html[p];
        if (ch === ">") {
          closed = true;
          p++;
          break;
        }
        if (ch === "/") {
          if (html[p + 1] === ">") {
            selfClosing = true;
            closed = true;
            p += 2;
          } else {
            p++;
          }
          continue;
        }
        if (ch === "<") break;
        const nameStart = p;
        while (p < n2 && !/[\s=/>]/.test(html[p]) && html[p] !== "<") p++;
        const attrName = html.slice(nameStart, p);
        if (!attrName) break;
        while (p < n2 && /\s/.test(html[p])) p++;
        let attrValue = "";
        if (html[p] === "=") {
          p++;
          while (p < n2 && /\s/.test(html[p])) p++;
          const quote = html[p];
          if (quote === '"' || quote === "'") {
            const endQuote = html.indexOf(quote, p + 1);
            if (endQuote === -1) break;
            attrValue = html.slice(p + 1, endQuote);
            p = endQuote + 1;
          } else {
            const valStart = p;
            while (p < n2 && !/\s/.test(html[p]) && html[p] !== ">") p++;
            attrValue = html.slice(valStart, p);
          }
        }
        attrs.push([attrName, attrValue]);
      }
      if (!closed) {
        emitText("&lt;");
        i = lt + 1;
        continue;
      }
      i = p;
      const isClose = tagMatch[1] === "/";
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
      if (!NOTES_ALLOWED_TAGS.has(name)) continue;
      const selfCloseOut = selfClosing && NOTES_SVG_TAGS.has(name) ? "/>" : ">";
      out += `<${name}${sanitizeNotesAttrs(name, attrs)}${selfCloseOut}`;
    }
    return out;
  }
  function sanitizeHtmlAllowlist(html) {
    if (!html) return html;
    return processNotesHtml(html);
  }
  function mapSubSupToPlain(raw) {
    if (!raw || !raw.includes("<") && !raw.includes(">")) return raw;
    return raw.replace(/<sup>([^<>{}]{1,24})<\/sup>/gi, (_, inner) => {
      const trimmed = inner.trim();
      const chars = [...trimmed];
      return chars.length > 0 && chars.every((c) => MATH_SUP_MAP[c]) ? chars.map((c) => MATH_SUP_MAP[c]).join("") : `^${trimmed}`;
    }).replace(/<sub>([^<>{}]{1,24})<\/sub>/gi, (_, inner) => {
      const trimmed = inner.trim();
      const chars = [...trimmed];
      return chars.length > 0 && chars.every((c) => MATH_SUB_MAP[c]) ? chars.map((c) => MATH_SUB_MAP[c]).join("") : `_${trimmed}`;
    }).replace(/<\/?span\b[^>]*>/gi, "").replace(/<\/?(?:sup|sub)\s*>/gi, "");
  }
  function restoreSafeSubSupTags(escapedHtml) {
    if (!escapedHtml || !/&lt;\/?(?:sup|sub)\s*&gt;/i.test(escapedHtml)) {
      return escapedHtml;
    }
    const tagRe = /&lt;(\/?)(sup|sub)\s*&gt;/gi;
    const openStack = [];
    let out = "";
    let last = 0;
    let m;
    while ((m = tagRe.exec(escapedHtml)) !== null) {
      out += escapedHtml.slice(last, m.index);
      const isClose = m[1] === "/";
      const name = m[2].toLowerCase();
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
      '<span class="math-$1">$2</span>'
    );
  }
  function esc(value) {
    const plain = mapSubSupToPlain(String(value ?? ""));
    const clean = sanitizeMathText(plain, false);
    return clean.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function escAttr(value) {
    return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function escMath(value) {
    const escaped = String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    return restoreSafeSubSupTags(sanitizeMathText(escaped, true));
  }
  function sanitizeHttpUrl(raw, fallback = "https://biharboardonline.bihar.gov.in/") {
    const txt = String(raw ?? "").trim();
    if (!txt) return fallback;
    try {
      const parsed = new URL(txt, window.location.origin);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.href;
      }
      return fallback;
    } catch {
      return fallback;
    }
  }
  function safeStorageGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }
  function safeStorageSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
    }
  }
  function safeJsonParse(raw, fallback) {
    if (!raw || typeof raw !== "string") return fallback;
    try {
      const parsed = JSON.parse(raw);
      return parsed == null ? fallback : parsed;
    } catch {
      return fallback;
    }
  }
  function baseSubjectIdOf(subjectId) {
    const m = subjectId.match(/^(physics|chemistry|mathematics|biology|english|hindi|urdu|socialscience|sanskrit|history|politicalscience|economics)(10|[6-9]|(cb|bseb)?1[12])$/);
    return m ? m[1] : subjectId;
  }
  function isHundredMarkSubject(subjectId) {
    return ["mathematics", "hindi", "english", "urdu"].includes(baseSubjectIdOf(subjectId));
  }
  function getBoardBlueprint(subjectId) {
    const is100 = isHundredMarkSubject(subjectId);
    return is100 ? {
      is100: true,
      totalMarks: 100,
      durationMin: 195,
      mcqTotal: 100,
      mcqCap: 50,
      shortTotal: 30,
      shortCap: 15,
      longTotal: 8,
      longCap: 4
    } : {
      is100: false,
      totalMarks: 70,
      durationMin: 195,
      mcqTotal: 70,
      mcqCap: 35,
      shortTotal: 20,
      shortCap: 10,
      longTotal: 6,
      longCap: 3
    };
  }
  function resolveMcqQuestion(m, useEn) {
    return useEn && m.questionEn && m.questionEn.trim() ? m.questionEn : m.question;
  }
  function escAdv(s) {
    return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function buildAdvancedMcqHtml(m, useEn, isUrdu = false) {
    const urduAttr = isUrdu ? ' dir="rtl" lang="ur"' : "";
    const urduCls = isUrdu ? " urdu-text rtl-urdu" : "";
    if (m.type === "assertion_reason") {
      const a = useEn && m.assertionEn ? m.assertionEn : m.assertion || resolveMcqQuestion(m, useEn);
      const r2 = useEn && m.reasonEn ? m.reasonEn : m.reason || "";
      return `<div class="adv-q-container${urduCls}"${urduAttr}>
      <div class="adv-q-assertion"><span class="adv-label">${useEn && !isUrdu ? "Assertion (A):" : "अभिकथन (A):"}</span><span class="adv-text"> ${escAdv(a)}</span></div>
      <div class="adv-q-reason"><span class="adv-label">${useEn && !isUrdu ? "Reason (R):" : "कारण (R):"}</span><span class="adv-text"> ${escAdv(r2)}</span></div>
    </div>`;
    }
    if (m.type === "match_following") {
      const pairs = Array.isArray(m.matchPairs) ? m.matchPairs : [];
      if (!pairs.length) return "";
      const rows = pairs.map((p) => {
        const left = useEn && p.leftEn ? p.leftEn : p.left || "";
        const right = useEn && p.rightEn ? p.rightEn : p.right || "";
        return `<div class="match-row"><div class="match-col left">${escAdv(left)}</div><div class="match-col right">${escAdv(right)}</div></div>`;
      }).join("");
      return `<div class="adv-q-container match-following${urduCls}"${urduAttr}><div class="match-grid">${rows}</div></div>`;
    }
    if (m.type === "statement_based") {
      const ctx = useEn && m.caseStudyContextEn ? m.caseStudyContextEn : m.caseStudyContext || "";
      if (!ctx) return "";
      const lines = ctx.split("\n").map((line) => line.trim()).filter(Boolean).map((line) => `<div class="stat-line">${escAdv(line)}</div>`).join("");
      return `<div class="adv-q-container statement-list${urduCls}"${urduAttr}>${lines}</div>`;
    }
    if (m.type === "case_study") {
      const ctx = useEn && m.caseStudyContextEn ? m.caseStudyContextEn : m.caseStudyContext || "";
      if (!ctx) return "";
      return `<div class="adv-q-container case-study-box${urduCls}"${urduAttr}><div class="case-study-context">${escAdv(ctx)}</div></div>`;
    }
    return "";
  }
  function hashStr(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h) || 1;
  }
  function seededShuffle(items, seedInput) {
    const arr = [...items];
    let seed = seedInput >>> 0 || 12345;
    for (let i = arr.length - 1; i > 0; i--) {
      seed = Math.imul(seed, 1664525) + 1013904223 >>> 0;
      const j = seed % (i + 1);
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }
  const BIHAR_DISTRICTS = [
    "Patna",
    "Gaya",
    "Muzaffarpur",
    "Bhagalpur",
    "Darbhanga",
    "Purnia",
    "Begusarai",
    "Saran (Chhapra)",
    "Nalanda",
    "Rohtas",
    "Vaishali",
    "Samastipur",
    "Katihar",
    "East Champaran",
    "West Champaran",
    "Siwan",
    "Gopalganj",
    "Madhubani",
    "Saharsa",
    "Munger",
    "Bhojpur (Ara)",
    "Buxar",
    "Aurangabad",
    "Nawada",
    "Jamui",
    "Jehanabad",
    "Kaimur (Bhabua)",
    "Kishanganj",
    "Araria",
    "Supaul",
    "Madhepura",
    "Sitamarhi",
    "Sheohar",
    "Lakhisarai",
    "Sheikhpura",
    "Banka",
    "Khagaria",
    "Arwal"
  ];
  const SUBJECT_CALENDAR_ORDER = [
    {
      subjectId: "biology",
      labelHi: "जीव विज्ञान",
      labelEn: "Biology",
      shiftHi: "प्रथम पाली (70M + 30M)",
      shiftEn: "1st Sitting (70M + 30M)",
      code: "119"
    },
    {
      subjectId: "mathematics",
      labelHi: "गणित",
      labelEn: "Mathematics",
      shiftHi: "प्रथम पाली (100M)",
      shiftEn: "1st Sitting (100M)",
      code: "121"
    },
    {
      subjectId: "physics",
      labelHi: "भौतिकी",
      labelEn: "Physics",
      shiftHi: "प्रथम पाली (70M + 30M)",
      shiftEn: "1st Sitting (70M + 30M)",
      code: "117"
    },
    {
      subjectId: "english",
      labelHi: "अंग्रेजी",
      labelEn: "English",
      shiftHi: "प्रथम पाली (100M)",
      shiftEn: "1st Sitting (100M)",
      code: "105"
    },
    {
      subjectId: "chemistry",
      labelHi: "रसायन विज्ञान",
      labelEn: "Chemistry",
      shiftHi: "प्रथम पाली (70M + 30M)",
      shiftEn: "1st Sitting (70M + 30M)",
      code: "118"
    },
    {
      subjectId: "hindi",
      labelHi: "हिंदी",
      labelEn: "Hindi",
      shiftHi: "प्रथम पाली (100M)",
      shiftEn: "1st Sitting (100M)",
      code: "106"
    },
    {
      subjectId: "urdu",
      labelHi: "उर्दू",
      labelEn: "Urdu",
      shiftHi: "प्रथम पाली (100M)",
      shiftEn: "1st Sitting (100M)",
      code: "107"
    },
    {
      subjectId: "history",
      labelHi: "इतिहास",
      labelEn: "History",
      shiftHi: "प्रथम पाली (100M)",
      shiftEn: "1st Sitting (100M)",
      code: ""
    },
    {
      subjectId: "politicalscience",
      labelHi: "राजनीति विज्ञान",
      labelEn: "Political Science",
      shiftHi: "प्रथम पाली (100M)",
      shiftEn: "1st Sitting (100M)",
      code: ""
    },
    {
      subjectId: "economics",
      labelHi: "अर्थशास्त्र",
      labelEn: "Economics",
      shiftHi: "प्रथम पाली (100M)",
      shiftEn: "1st Sitting (100M)",
      code: ""
    }
  ];
  const VERIFIED_FEB_DAYS_BY_YEAR = {
    // First 7 days are the verified routine; humanities days continue
    // on the next weekdays so existing subjects keep their dates.
    2026: [2, 3, 4, 5, 6, 9, 10, 11, 12, 13],
    // Feb 8, 2026 was Sunday
    2027: [2, 3, 4, 5, 6, 8, 9, 10, 11, 12]
    // Feb 7, 2027 is Sunday
  };
  const MIN_SUPPORTED_EXAM_YEAR = 2026;
  const MAX_SUPPORTED_EXAM_YEAR = 2099;
  function normalizeSessionYear(year) {
    const n2 = Math.trunc(Number(year));
    if (!Number.isFinite(n2)) return MIN_SUPPORTED_EXAM_YEAR;
    return Math.max(MIN_SUPPORTED_EXAM_YEAR, Math.min(MAX_SUPPORTED_EXAM_YEAR, n2));
  }
  function computeFebExamDays(year) {
    const verified = VERIFIED_FEB_DAYS_BY_YEAR[year];
    if (verified && verified.length === SUBJECT_CALENDAR_ORDER.length) {
      return verified;
    }
    const days = [];
    let day = 2;
    while (days.length < SUBJECT_CALENDAR_ORDER.length && day <= 28) {
      const weekday = new Date(Date.UTC(year, 1, day)).getUTCDay();
      if (weekday !== 0) {
        days.push(day);
      }
      day += 1;
    }
    return days;
  }
  function buildExamTimetableForYear(year) {
    const safeYear = normalizeSessionYear(year);
    const febDays = computeFebExamDays(safeYear);
    return SUBJECT_CALENDAR_ORDER.map((tpl, idx) => {
      const dayNum = febDays[idx] ?? idx + 2;
      const dayPadded = String(dayNum).padStart(2, "0");
      return {
        year: safeYear,
        subjectId: tpl.subjectId,
        labelHi: tpl.labelHi,
        labelEn: tpl.labelEn,
        examIso: `${safeYear}-02-${dayPadded}T09:30:00+05:30`,
        dateLabelHi: `${dayNum} फरवरी ${safeYear} · 09:30 AM`,
        dateLabelEn: `Feb ${dayNum}, ${safeYear} · 09:30 AM`,
        shiftHi: tpl.shiftHi,
        shiftEn: tpl.shiftEn,
        code: tpl.code
      };
    });
  }
  function resolveActiveExamYear(referenceDate = /* @__PURE__ */ new Date(), preferredYear) {
    if (typeof preferredYear === "number" && Number.isFinite(preferredYear)) {
      const n2 = Math.trunc(preferredYear);
      if (n2 >= MIN_SUPPORTED_EXAM_YEAR && n2 <= MAX_SUPPORTED_EXAM_YEAR) {
        return n2;
      }
    }
    const nowMs = referenceDate.getTime();
    const baseYear = Math.max(MIN_SUPPORTED_EXAM_YEAR, referenceDate.getFullYear());
    for (let yr = baseYear; yr <= baseYear + 2; yr += 1) {
      const slots = buildExamTimetableForYear(yr);
      const hasUpcoming = slots.some((slot) => Date.parse(slot.examIso) > nowMs);
      if (hasUpcoming) return yr;
    }
    return Math.min(MAX_SUPPORTED_EXAM_YEAR, baseYear + 1);
  }
  function getAvailableExamYears(referenceDate = /* @__PURE__ */ new Date()) {
    const active = resolveActiveExamYear(referenceDate);
    const years = /* @__PURE__ */ new Set([
      MIN_SUPPORTED_EXAM_YEAR,
      Math.max(MIN_SUPPORTED_EXAM_YEAR, active - 1),
      active,
      Math.min(MAX_SUPPORTED_EXAM_YEAR, active + 1)
    ]);
    return Array.from(years).sort((a, b) => a - b);
  }
  function getExamTimetableForSession(year, referenceDate = /* @__PURE__ */ new Date()) {
    const resolvedYear = resolveActiveExamYear(referenceDate, year);
    return buildExamTimetableForYear(resolvedYear);
  }
  function getActiveExamCalendar(year, referenceDate = /* @__PURE__ */ new Date()) {
    const resolvedYear = resolveActiveExamYear(referenceDate, year);
    return {
      year: resolvedYear,
      boardId: "bseb",
      titleEn: `AbhyasOS · Board Exam ${resolvedYear}`,
      titleHi: `AbhyasOS · बोर्ड परीक्षा ${resolvedYear}`,
      sessionBadgeEn: `Feb ${resolvedYear}`,
      sessionBadgeHi: `फ़रवरी ${resolvedYear}`,
      slots: buildExamTimetableForYear(resolvedYear)
    };
  }
  getExamTimetableForSession();
  function computeExamCountdown(examIso, nowMs = Date.now()) {
    const targetMs = Date.parse(examIso);
    const diff = targetMs - nowMs;
    if (!Number.isFinite(diff) || diff <= 0) {
      return { days: 0, hours: 0, mins: 0, passed: true };
    }
    const totalMins = Math.floor(diff / 6e4);
    const days = Math.floor(totalMins / (60 * 24));
    const hours = Math.floor(totalMins % (60 * 24) / 60);
    const mins = totalMins % 60;
    return { days, hours, mins, passed: false };
  }
  function autoGradeSubjectiveAnswer(studentAnswer, modelPoints, maxMarks, questionText = "") {
    const cleanAns = (studentAnswer || "").trim();
    const safeMax = Math.max(1, maxMarks);
    const pts = (modelPoints || []).map((p) => String(p || "").trim()).filter((p) => p.length > 0);
    if (!cleanAns) {
      return {
        score: 0,
        maxMarks: safeMax,
        percentage: 0,
        matchedPoints: 0,
        totalPoints: pts.length,
        matchedPointsList: [],
        missedPoints: pts.slice(0, 5),
        breakdown: { concepts: false, definitions: false, equationsUnits: false, diagramsExamples: false },
        feedback: "No answer written or scanned yet."
      };
    }
    const stopWords = /* @__PURE__ */ new Set([
      "the",
      "and",
      "for",
      "with",
      "that",
      "this",
      "from",
      "into",
      "are",
      "was",
      "were",
      "have",
      "has",
      "had",
      "not",
      "can",
      "also",
      "when",
      "where",
      "which",
      "their",
      "there",
      "they",
      "called",
      "known",
      "between",
      "under",
      "और",
      "तथा",
      "एवं",
      "होता",
      "होती",
      "होते",
      "करता",
      "करती",
      "कहते",
      "कहलाता",
      "एक",
      "यह",
      "वह",
      "इस",
      "उस",
      "में",
      "पर",
      "को",
      "से",
      "के",
      "की",
      "का",
      "है",
      "हैं",
      "था",
      "थी",
      "थे",
      "कि",
      "जो",
      "द्वारा",
      "लिए"
    ]);
    const tokenize = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}=+\-*/^₀₁₂₃₄₅₆₇₈₉⁰¹²³⁴⁵⁶⁷⁸⁹%°]/gu, " ").split(/\s+/).filter((w) => w.length >= 2 && !stopWords.has(w));
    const studentTokensArr = tokenize(cleanAns);
    const studentTokens = new Set(studentTokensArr);
    if (studentTokens.size === 0) {
      return {
        score: 0,
        maxMarks: safeMax,
        percentage: 0,
        matchedPoints: 0,
        totalPoints: pts.length,
        matchedPointsList: [],
        missedPoints: pts.slice(0, 5),
        breakdown: { concepts: false, definitions: false, equationsUnits: false, diagramsExamples: false },
        feedback: "Answer is too short to evaluate."
      };
    }
    const eqRegex = /[=→⟶∝∫∑√ΔλμΩπ°]|(\b(si|unit|volt|ampere|ohm|joule|watt|newton|tesla|weber|farad|henry|mol|hz|nm|ev|kg|m\/s|मात्रक|सूत्र|समीकरण)\b)/i;
    const diagExRegex = /\b(diagram|figure|fig|graph|chart|example|e\.g\.|ex:|such as|like|for instance|चित्र|आरेख|ग्राफ|उदाहरण|जैसे)\b/i;
    const defRegex = /\b(is defined as|refers to|means|law states|principle|process of|phenomenon|परिभाषा|नियम|सिद्धांत|प्रक्रिया|कहते हैं|कहलाता)\b/i;
    const modelAll = `${questionText} ${pts.join(" ")}`;
    const modelNeedsEq = eqRegex.test(modelAll);
    const modelNeedsDiagEx = diagExRegex.test(modelAll) || safeMax >= 5;
    const hasEquationsUnits = eqRegex.test(cleanAns);
    const hasDiagramsExamples = diagExRegex.test(cleanAns);
    const hasDefinition = defRegex.test(cleanAns) || cleanAns.length >= 42;
    if (pts.length === 0) {
      const wordScore = cleanAns.length >= safeMax * 35 ? safeMax : Math.max(1, Math.round(cleanAns.length / (safeMax * 35) * safeMax));
      const finalScore = Math.min(safeMax, wordScore);
      const pct = Math.round(finalScore / safeMax * 100);
      return {
        score: finalScore,
        maxMarks: safeMax,
        percentage: pct,
        matchedPoints: 1,
        totalPoints: 1,
        matchedPointsList: ["Core explanation provided"],
        missedPoints: [],
        breakdown: {
          concepts: studentTokens.size >= 4,
          definitions: hasDefinition,
          equationsUnits: hasEquationsUnits,
          diagramsExamples: hasDiagramsExamples
        },
        feedback: `Evaluated ${studentTokens.size} NCERT key terms (${pct}%).`
      };
    }
    const matchedPointsList = [];
    const missedPoints = [];
    let totalKeywords = 0;
    let matchedKeywords = 0;
    pts.forEach((pt) => {
      const kw = Array.from(new Set(tokenize(pt)));
      if (kw.length === 0) return;
      totalKeywords += kw.length;
      let hit = 0;
      kw.forEach((w) => {
        if (studentTokens.has(w) || studentTokensArr.some((st) => st.length >= 4 && w.length >= 4 && (st.includes(w) || w.includes(st)))) {
          hit += 1;
        }
      });
      matchedKeywords += hit;
      const hitRatio = hit / kw.length;
      if (hitRatio >= 0.32 || hit >= 2) {
        matchedPointsList.push(pt);
      } else {
        missedPoints.push(pt);
      }
    });
    const matchedPoints = matchedPointsList.length;
    const pointRatio = matchedPoints / Math.max(1, pts.length);
    const kwRatio = matchedKeywords / Math.max(1, totalKeywords);
    const eqBonus = modelNeedsEq && hasEquationsUnits ? 0.1 : 0;
    const diagExBonus = modelNeedsDiagEx && hasDiagramsExamples ? 0.08 : 0;
    const defBonus = hasDefinition && matchedKeywords >= 2 ? 0.06 : 0;
    const lengthBonus = cleanAns.length >= safeMax * 26 ? 0.06 : 0;
    const combined = Math.min(1, pointRatio * 0.58 + kwRatio * 0.28 + eqBonus + diagExBonus + defBonus + lengthBonus);
    const rawHalfScore = Math.round(combined * safeMax * 2) / 2;
    const minFloor = cleanAns.length >= 20 && (matchedPoints >= 1 || matchedKeywords >= 2) ? 0.5 : 0;
    const score = Math.max(minFloor, Math.min(safeMax, rawHalfScore));
    const percentage = Math.round(score / safeMax * 100);
    return {
      score,
      maxMarks: safeMax,
      percentage,
      matchedPoints,
      totalPoints: pts.length,
      matchedPointsList,
      missedPoints,
      breakdown: {
        concepts: matchedPoints >= 1 || kwRatio >= 0.25,
        definitions: hasDefinition && matchedKeywords >= 1,
        equationsUnits: hasEquationsUnits,
        diagramsExamples: hasDiagramsExamples
      },
      feedback: `${matchedPoints}/${pts.length} NCERT points matched (${Math.round(kwRatio * 100)}% concepts)${missedPoints.length > 0 ? ` · ${missedPoints.length} point(s) missed` : " · Full NCERT rubric covered!"}`
    };
  }
  function evaluateBsebChoiceRule(answeredMap, choiceCap) {
    const attemptedIndices = Object.keys(answeredMap || {}).map((k) => Number(k)).filter((n2) => Number.isFinite(n2) && answeredMap[n2] !== void 0 && answeredMap[n2] !== null).sort((a, b) => a - b);
    const countedSet = /* @__PURE__ */ new Set();
    const ignoredSet = /* @__PURE__ */ new Set();
    const rankByIndex = {};
    attemptedIndices.forEach((qIdx, pos) => {
      rankByIndex[qIdx] = pos + 1;
      if (pos < choiceCap) {
        countedSet.add(qIdx);
      } else {
        ignoredSet.add(qIdx);
      }
    });
    return {
      attemptedIndices,
      countedSet,
      ignoredSet,
      rankByIndex,
      attemptedCount: attemptedIndices.length,
      countedCount: countedSet.size,
      excessCount: ignoredSet.size
    };
  }
  const ONE_DAY_MS = 24 * 60 * 60 * 1e3;
  function getLocalDateKey(d = /* @__PURE__ */ new Date()) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }
  function scheduleSpacedCard(prev, outcome, meta) {
    const now = Date.now();
    const prevInterval = prev?.intervalDays ?? (prev?.status === "known" ? 1 : 0);
    let nextIntervalDays = 0;
    let nextReviewAt = now;
    if (outcome === "revise") {
      nextIntervalDays = 1;
      nextReviewAt = now;
    } else {
      if (prevInterval < 1) nextIntervalDays = 1;
      else if (prevInterval < 3) nextIntervalDays = 3;
      else nextIntervalDays = 7;
      nextReviewAt = now + nextIntervalDays * ONE_DAY_MS;
    }
    return {
      status: outcome,
      count: (prev?.count || 0) + 1,
      updatedAt: now,
      intervalDays: nextIntervalDays,
      nextReviewAt,
      subjectId: meta?.subjectId ?? prev?.subjectId,
      chapterId: meta?.chapterId ?? prev?.chapterId,
      front: meta?.front ?? prev?.front,
      back: meta?.back ?? prev?.back,
      tag: meta?.tag ?? prev?.tag,
      topic: meta?.topic ?? prev?.topic
    };
  }
  function isSpacedCardDue(entry, now = Date.now()) {
    if (!entry) return false;
    if (entry.status === "revise") return true;
    if (typeof entry.nextReviewAt === "number") {
      return entry.nextReviewAt <= now;
    }
    const ageDays = (now - (entry.updatedAt || 0)) / ONE_DAY_MS;
    return ageDays >= 3;
  }
