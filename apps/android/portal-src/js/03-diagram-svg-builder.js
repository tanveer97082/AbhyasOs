  function buildInteractiveDiagramSvg(svgRaw, opts) {
    const labels = [];
    const cleanSvgRaw = sanitizeHtmlAllowlist(svgRaw || "");
    if (!cleanSvgRaw || typeof DOMParser === "undefined") {
      return { maskedSvg: cleanSvgRaw, labels };
    }
    try {
      const safeSvgRaw = cleanSvgRaw.replace(/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/g, "&amp;");
      const parser = new DOMParser();
      const doc = parser.parseFromString(safeSvgRaw, "image/svg+xml");
      const svgEl = doc.querySelector("svg");
      if (!svgEl || doc.querySelector("parsererror")) return { maskedSvg: cleanSvgRaw, labels };
      svgEl.setAttribute("style", "width:100%;height:auto;max-height:360px;display:block;pointer-events:auto;user-select:none;touch-action:manipulation;position:relative;z-index:5;");
      const textNodes = Array.from(svgEl.querySelectorAll("text"));
      let pinNum = 0;
      textNodes.forEach((node, idx) => {
        const rawText = (node.textContent || "").replace(/\s+/g, " ").trim();
        if (!rawText || rawText.length < 2) return;
        const yAttr = parseFloat(node.getAttribute("y") || "100");
        const xAttr = parseFloat(node.getAttribute("x") || "100");
        if (idx === 0 && yAttr <= 32) return;
        if (/^[→←↑↓↔+\-=()[\].,:;/\\•·0-9]+$/.test(rawText) && rawText.length <= 2) return;
        pinNum++;
        const currentPin = pinNum;
        labels.push({ num: currentPin, text: rawText });
        const svgNS = "http://www.w3.org/2000/svg";
        const anchor = node.getAttribute("text-anchor") || "start";
        const pinX = Number.isFinite(xAttr) ? anchor === "start" ? xAttr + 12 : anchor === "end" ? xAttr - 12 : xAttr : 100;
        const pinY = Number.isFinite(yAttr) ? yAttr - 4 : 100;
        const isActive = opts.activePin === currentPin;
        const isMatched = !!opts.matchedPins?.[currentPin];
        const isWrong = opts.wrongPin === currentPin;
        const quizRes = opts.quizResults?.[currentPin];
        const isQuizTarget = opts.mode === "quiz" && opts.quizTargetPin === currentPin;
        const g = doc.createElementNS(svgNS, "g");
        g.setAttribute(
          "class",
          `diag-pin-group${isActive ? " is-selected is-active" : ""}${isMatched || quizRes === "correct" ? " is-matched is-correct" : ""}${isWrong || quizRes === "wrong" ? " is-wrong is-wrong-shake" : ""}${isQuizTarget ? " is-target" : ""}`
        );
        g.setAttribute("data-diagram-pin", String(currentPin));
        g.setAttribute("role", "button");
        g.setAttribute("tabindex", "0");
        g.setAttribute("aria-label", `Pin ${currentPin}`);
        if (opts.diagId) g.setAttribute("data-diag-id", opts.diagId);
        g.setAttribute("style", "cursor:pointer;pointer-events:all;touch-action:manipulation;");
        const attachPinMeta = (el) => {
          el.setAttribute("data-diagram-pin", String(currentPin));
          if (opts.diagId) el.setAttribute("data-diag-id", opts.diagId);
        };
        const appendHitArea = (cx, cy, r2 = 25) => {
          const hit = doc.createElementNS(svgNS, "circle");
          hit.setAttribute("class", "diag-hit-area");
          hit.setAttribute("cx", String(cx));
          hit.setAttribute("cy", String(cy));
          hit.setAttribute("r", String(r2));
          hit.setAttribute("fill", "transparent");
          hit.setAttribute("stroke", "none");
          hit.setAttribute("pointer-events", "all");
          hit.setAttribute("style", "cursor:pointer;pointer-events:all;");
          attachPinMeta(hit);
          g.appendChild(hit);
        };
        if (opts.mode === "explore") {
          const badgeX = anchor === "end" ? xAttr + 14 : Math.max(16, xAttr - 14);
          const badgeY = pinY;
          appendHitArea(badgeX, badgeY, 25);
          if (isActive) {
            const halo = doc.createElementNS(svgNS, "circle");
            halo.setAttribute("cx", String(badgeX));
            halo.setAttribute("cy", String(badgeY));
            halo.setAttribute("r", "16");
            halo.setAttribute("fill", "rgba(59,130,246,0.22)");
            halo.setAttribute("stroke", "#3b82f6");
            halo.setAttribute("stroke-width", "2");
            halo.setAttribute("class", "diag-pulse-ring");
            halo.setAttribute("pointer-events", "none");
            g.appendChild(halo);
          }
          const circle = doc.createElementNS(svgNS, "circle");
          circle.setAttribute("class", "diag-pin-circle");
          circle.setAttribute("cx", String(badgeX));
          circle.setAttribute("cy", String(badgeY));
          circle.setAttribute("r", "11");
          circle.setAttribute("fill", isActive ? "#3b82f6" : "#0f4c5c");
          circle.setAttribute("stroke", "#ffffff");
          circle.setAttribute("stroke-width", "1.8");
          circle.setAttribute("pointer-events", "all");
          attachPinMeta(circle);
          g.appendChild(circle);
          const numTxt = doc.createElementNS(svgNS, "text");
          numTxt.setAttribute("x", String(badgeX));
          numTxt.setAttribute("y", String(badgeY + 3.5));
          numTxt.setAttribute("text-anchor", "middle");
          numTxt.setAttribute("font-size", "9.5");
          numTxt.setAttribute("font-weight", "800");
          numTxt.setAttribute("fill", "#ffffff");
          numTxt.setAttribute("pointer-events", "none");
          numTxt.textContent = String(currentPin);
          g.appendChild(numTxt);
          const lblClone = node.cloneNode(true);
          lblClone.setAttribute("fill", isActive ? "#1d4ed8" : node.getAttribute("fill") || "#0f172a");
          lblClone.setAttribute("font-weight", isActive ? "800" : "600");
          lblClone.setAttribute("style", "cursor:pointer;pointer-events:all;");
          attachPinMeta(lblClone);
          if (isActive) {
            lblClone.setAttribute("text-decoration", "underline");
          }
          g.appendChild(lblClone);
          node.parentNode?.replaceChild(g, node);
        } else if (opts.mode === "match") {
          if (isMatched) {
            const badgeX = Math.max(15, xAttr - 13);
            const halo = doc.createElementNS(svgNS, "circle");
            halo.setAttribute("class", "diag-matched-halo");
            halo.setAttribute("cx", String(badgeX));
            halo.setAttribute("cy", String(pinY));
            halo.setAttribute("r", "13.5");
            halo.setAttribute("fill", "rgba(16,185,129,0.22)");
            halo.setAttribute("stroke", "#059669");
            halo.setAttribute("stroke-width", "1.5");
            halo.setAttribute("pointer-events", "none");
            g.appendChild(halo);
            const badge = doc.createElementNS(svgNS, "circle");
            badge.setAttribute("class", "diag-pin-circle is-matched");
            badge.setAttribute("cx", String(badgeX));
            badge.setAttribute("cy", String(pinY));
            badge.setAttribute("r", "10.5");
            badge.setAttribute("fill", "#10b981");
            badge.setAttribute("stroke", "#ffffff");
            badge.setAttribute("stroke-width", "2");
            g.appendChild(badge);
            const chk = doc.createElementNS(svgNS, "text");
            chk.setAttribute("x", String(badgeX));
            chk.setAttribute("y", String(pinY + 3.5));
            chk.setAttribute("text-anchor", "middle");
            chk.setAttribute("font-size", "10.5");
            chk.setAttribute("font-weight", "900");
            chk.setAttribute("fill", "#ffffff");
            chk.setAttribute("pointer-events", "none");
            chk.textContent = "✓";
            g.appendChild(chk);
            const lblClone = node.cloneNode(true);
            lblClone.setAttribute("fill", "#047857");
            lblClone.setAttribute("font-weight", "800");
            g.appendChild(lblClone);
          } else {
            appendHitArea(pinX, pinY, 25);
            if (isActive || isWrong) {
              const ring = doc.createElementNS(svgNS, "circle");
              ring.setAttribute("cx", String(pinX));
              ring.setAttribute("cy", String(pinY));
              ring.setAttribute("r", "19");
              ring.setAttribute("fill", isWrong ? "rgba(239,68,68,0.26)" : "rgba(59,130,246,0.24)");
              ring.setAttribute("stroke", isWrong ? "#ef4444" : "#3b82f6");
              ring.setAttribute("stroke-width", "2.4");
              ring.setAttribute("class", "diag-pulse-ring");
              ring.setAttribute("pointer-events", "none");
              g.appendChild(ring);
            }
            const circle = doc.createElementNS(svgNS, "circle");
            circle.setAttribute("class", "diag-pin-circle");
            circle.setAttribute("cx", String(pinX));
            circle.setAttribute("cy", String(pinY));
            circle.setAttribute("r", "14");
            circle.setAttribute("fill", isWrong ? "#ef4444" : isActive ? "#3b82f6" : "#0f4c5c");
            circle.setAttribute("stroke", "#ffffff");
            circle.setAttribute("stroke-width", "2.2");
            circle.setAttribute("pointer-events", "all");
            attachPinMeta(circle);
            g.appendChild(circle);
            const numTxt = doc.createElementNS(svgNS, "text");
            numTxt.setAttribute("x", String(pinX));
            numTxt.setAttribute("y", String(pinY + 4));
            numTxt.setAttribute("text-anchor", "middle");
            numTxt.setAttribute("font-size", "11");
            numTxt.setAttribute("font-weight", "800");
            numTxt.setAttribute("fill", "#ffffff");
            numTxt.setAttribute("pointer-events", "none");
            numTxt.textContent = isWrong ? "✕" : String(currentPin);
            g.appendChild(numTxt);
          }
          node.parentNode?.replaceChild(g, node);
        } else if (opts.mode === "label") {
          const assignedTo = opts.assignedLabels?.[currentPin];
          const grade = opts.labelGrades?.[currentPin];
          const isOk = grade === "correct";
          const isBad = grade === "wrong";
          appendHitArea(pinX, pinY, 25);
          if (isActive) {
            const ring = doc.createElementNS(svgNS, "circle");
            ring.setAttribute("cx", String(pinX));
            ring.setAttribute("cy", String(pinY));
            ring.setAttribute("r", "19");
            ring.setAttribute("fill", "rgba(59,130,246,0.24)");
            ring.setAttribute("stroke", "#3b82f6");
            ring.setAttribute("stroke-width", "2.4");
            ring.setAttribute("class", "diag-pulse-ring");
            ring.setAttribute("pointer-events", "none");
            g.appendChild(ring);
          }
          if (isOk || isBad) {
            const halo = doc.createElementNS(svgNS, "circle");
            halo.setAttribute("class", "diag-matched-halo");
            halo.setAttribute("cx", String(pinX));
            halo.setAttribute("cy", String(pinY));
            halo.setAttribute("r", "16");
            halo.setAttribute("fill", isOk ? "rgba(16,185,129,0.22)" : "rgba(239,68,68,0.22)");
            halo.setAttribute("stroke", isOk ? "#059669" : "#dc2626");
            halo.setAttribute("stroke-width", "1.8");
            halo.setAttribute("pointer-events", "none");
            g.appendChild(halo);
          }
          const circle = doc.createElementNS(svgNS, "circle");
          circle.setAttribute("class", "diag-pin-circle");
          circle.setAttribute("cx", String(pinX));
          circle.setAttribute("cy", String(pinY));
          circle.setAttribute("r", isActive ? "14.5" : "12.5");
          circle.setAttribute(
            "fill",
            isOk ? "#10b981" : isBad ? "#ef4444" : assignedTo ? "#7c3aed" : isActive ? "#3b82f6" : "#0f4c5c"
          );
          circle.setAttribute("stroke", "#ffffff");
          circle.setAttribute("stroke-width", "2.2");
          circle.setAttribute("pointer-events", "all");
          attachPinMeta(circle);
          g.appendChild(circle);
          const numTxt = doc.createElementNS(svgNS, "text");
          numTxt.setAttribute("x", String(pinX));
          numTxt.setAttribute("y", String(pinY + 4));
          numTxt.setAttribute("text-anchor", "middle");
          numTxt.setAttribute("font-size", "11");
          numTxt.setAttribute("font-weight", "900");
          numTxt.setAttribute("fill", "#ffffff");
          numTxt.setAttribute("pointer-events", "none");
          numTxt.textContent = isOk ? "✓" : isBad ? "✕" : String(currentPin);
          g.appendChild(numTxt);
          if (assignedTo) {
            const tag = doc.createElementNS(svgNS, "text");
            tag.setAttribute("x", String(pinX));
            tag.setAttribute("y", String(pinY + 21));
            tag.setAttribute("text-anchor", "middle");
            tag.setAttribute("font-size", "8.5");
            tag.setAttribute("font-weight", "900");
            tag.setAttribute("fill", isBad ? "#dc2626" : isOk ? "#047857" : "#6d28d9");
            tag.setAttribute("pointer-events", "none");
            tag.textContent = `#${assignedTo}`;
            g.appendChild(tag);
          }
          node.parentNode?.replaceChild(g, node);
        } else {
          if (quizRes === "correct" || quizRes === "wrong") {
            const isOk = quizRes === "correct";
            const badge = doc.createElementNS(svgNS, "circle");
            badge.setAttribute("class", "diag-pin-circle");
            badge.setAttribute("cx", String(Math.max(15, xAttr - 13)));
            badge.setAttribute("cy", String(pinY));
            badge.setAttribute("r", "10");
            badge.setAttribute("fill", isOk ? "#10b981" : "#ef4444");
            badge.setAttribute("stroke", "#ffffff");
            badge.setAttribute("stroke-width", "1.8");
            g.appendChild(badge);
            const mark = doc.createElementNS(svgNS, "text");
            mark.setAttribute("x", String(Math.max(15, xAttr - 13)));
            mark.setAttribute("y", String(pinY + 3.5));
            mark.setAttribute("text-anchor", "middle");
            mark.setAttribute("font-size", "10");
            mark.setAttribute("font-weight", "900");
            mark.setAttribute("fill", "#ffffff");
            mark.setAttribute("pointer-events", "none");
            mark.textContent = isOk ? "✓" : "✕";
            g.appendChild(mark);
            const lblClone = node.cloneNode(true);
            lblClone.setAttribute("fill", isOk ? "#047857" : "#dc2626");
            lblClone.setAttribute("font-weight", "800");
            g.appendChild(lblClone);
          } else {
            appendHitArea(pinX, pinY, 22);
            if (isQuizTarget) {
              const pulse = doc.createElementNS(svgNS, "circle");
              pulse.setAttribute("cx", String(pinX));
              pulse.setAttribute("cy", String(pinY));
              pulse.setAttribute("r", "20");
              pulse.setAttribute("fill", "rgba(245,158,11,0.28)");
              pulse.setAttribute("stroke", "#f59e0b");
              pulse.setAttribute("stroke-width", "2.5");
              pulse.setAttribute("class", "diag-pulse-ring");
              pulse.setAttribute("pointer-events", "none");
              g.appendChild(pulse);
            }
            const circle = doc.createElementNS(svgNS, "circle");
            circle.setAttribute("class", "diag-pin-circle");
            circle.setAttribute("cx", String(pinX));
            circle.setAttribute("cy", String(pinY));
            circle.setAttribute("r", isQuizTarget ? "14.5" : "11.5");
            circle.setAttribute("fill", isQuizTarget ? "#f59e0b" : "#64748b");
            circle.setAttribute("stroke", "#ffffff");
            circle.setAttribute("stroke-width", "2.2");
            attachPinMeta(circle);
            g.appendChild(circle);
            const numTxt = doc.createElementNS(svgNS, "text");
            numTxt.setAttribute("x", String(pinX));
            numTxt.setAttribute("y", String(pinY + 4));
            numTxt.setAttribute("text-anchor", "middle");
            numTxt.setAttribute("font-size", isQuizTarget ? "13" : "10");
            numTxt.setAttribute("font-weight", "900");
            numTxt.setAttribute("fill", "#ffffff");
            numTxt.setAttribute("pointer-events", "none");
            numTxt.textContent = isQuizTarget ? "?" : String(currentPin);
            g.appendChild(numTxt);
          }
          node.parentNode?.replaceChild(g, node);
        }
      });
      const serializer = new XMLSerializer();
      return { maskedSvg: serializer.serializeToString(svgEl), labels };
    } catch {
      return { maskedSvg: cleanSvgRaw, labels };
    }
  }
  function expandPairedTableRowsPortal(tbl) {
    if (!tbl || !Array.isArray(tbl.headers) || !Array.isArray(tbl.rows)) return [];
    const headers = tbl.headers;
    const h0 = String(headers[0] || "").trim().toLowerCase();
    const h2 = String(headers[2] || "").trim().toLowerCase();
    const h0Prefix = h0.split(/[\s(]+/)[0] || "";
    const isTwinPairTable = headers.length === 4 && Boolean(h0) && (h0 === h2 || (h0Prefix.length >= 2 && h2.indexOf(h0Prefix) === 0));
    const out = [];
    tbl.rows.forEach((row) => {
      if (!Array.isArray(row) || row.length < 2) return;
      if (isTwinPairTable) {
        const l1 = String(row[0] || "").trim();
        const r1 = String(row[1] || "").trim();
        if (l1 && r1) out.push({ headers: [headers[0], headers[1]], row: [l1, r1] });
        const l2 = String(row[2] || "").trim();
        const r2v = String(row[3] || "").trim();
        if (l2 && r2v) out.push({ headers: [headers[2], headers[3]], row: [l2, r2v] });
      } else {
        out.push({ headers, row });
      }
    });
    return out;
  }
  function buildLastHourSubjectDigest(chapters, useEn) {
    return chapters.map((ch) => {
      const title = useEn && ch.titleEnglish || ch.titleHindi || `Ch ${ch.id}`;
      const items = [];
      const seen = /* @__PURE__ */ new Set();
      const pushUnique = (txt) => {
        const clean = String(txt || "").replace(/\s+/g, " ").trim();
        if (!clean || clean.length < 4) return;
        const key = clean.toLowerCase().slice(0, 60);
        if (seen.has(key)) return;
        seen.add(key);
        items.push(clean.length > 150 ? `${clean.slice(0, 147)}…` : clean);
      };
      const facts = (useEn && ch.importantFactsEn?.length ? ch.importantFactsEn : ch.importantFacts) || [];
      const formulaRegex = /=|→|⟶|Δ|λ|μ|Ω|π|∫|∑|°|mol|Hz|m\/s|V|A|N|J|Rule|Law|नियम|सूत्र|अभिक्रिया|Formula|Equation/i;
      facts.filter((f) => formulaRegex.test(f)).slice(0, 3).forEach(pushUnique);
      facts.filter((f) => !formulaRegex.test(f)).slice(0, 2).forEach(pushUnique);
      (ch.definitions || []).slice(0, 2).forEach((d) => {
        const label = useEn && d.englishTerm ? d.englishTerm : d.term;
        pushUnique(`${label}: ${d.definition}`);
      });
      if (items.length < 3) {
        const groups = (useEn && ch.keyPointGroupsEn?.length ? ch.keyPointGroupsEn : ch.keyPointGroups) || [];
        groups.slice(0, 2).forEach((g) => {
          if (g.points?.[0]) pushUnique(`${g.heading}: ${g.points[0]}`);
        });
      }
      const tbl = useEn && ch.tableEn || ch.table;
      if (items.length < 4 && tbl && tbl.rows?.length) {
        expandPairedTableRowsPortal(tbl).slice(0, 3).forEach((entry) => {
          if (entry.row.length >= 2) pushUnique(`${entry.row[0]} → ${entry.row.slice(1).join(" | ")}`);
        });
      }
      return { chapterId: ch.id, title, items: items.slice(0, 4) };
    });
  }
  function buildLastHourA4PrintHtml(subjectLabel, digests, isEn, isUrdu) {
    const escHtml = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const titleText = isUrdu ? `${subjectLabel} — امتحان سے پہلے 1-صفحہ فوری فارمولا شیٹ (AbhyasOS)` : isEn ? `${subjectLabel} — 1-Page Exam-Morning Last-Hour Formula & Key-Rules Sheet (AbhyasOS)` : `${subjectLabel} — परीक्षा से 10 मिनट पहले 1-पेज फॉर्मूला व मुख्य नियम शीट (AbhyasOS)`;
    return `<!DOCTYPE html>
<html lang="${isUrdu ? "ur" : isEn ? "en" : "hi"}" dir="${isUrdu ? "rtl" : "ltr"}">
<head>
<meta charset="utf-8"/>
<meta name="color-scheme" content="light only"/>
<title>${escHtml(titleText)}</title>
<style>
  :root { color-scheme: light only; }
  @page { size: A4 portrait; margin: 8mm; }
  * { box-sizing: border-box; }
  html, body { font-family: 'Noto Sans Devanagari', 'Segoe UI', Arial, sans-serif; color: #000000 !important; background: #ffffff !important; margin: 0; padding: 0; font-size: 8.6pt; line-height: 1.28; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .sheet-head { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0f4c5c; padding-bottom: 4px; margin-bottom: 6px; }
  .sheet-head h1 { margin: 0; font-size: 11.5pt; color: #0f4c5c; }
  .sheet-meta { font-size: 7.8pt; color: #1e293b; font-weight: 700; }
  .cols { column-count: 2; column-gap: 8px; }
  .ch-box { break-inside: avoid; border: 1px solid #cbd5e1; border-radius: 5px; padding: 4px 6px; margin-bottom: 5px; background: #f8fafc; color: #000000; }
  .ch-title { font-size: 8.8pt; font-weight: 800; color: #0f4c5c; border-bottom: 1px dashed #cbd5e1; padding-bottom: 2px; margin-bottom: 3px; }
  ul { margin: 0; padding-left: 13px; }
  li { margin: 1.5px 0; color: #000000; }
</style>
</head>
<body>
  <div class="sheet-head">
    <h1>⚡ ${escHtml(titleText)}</h1>
    <div class="sheet-meta">BSEB Class 12 · 2027 Exam-Morning Pocket Sheet</div>
  </div>
  <div class="cols">
    ${digests.map(
      (d) => `
      <div class="ch-box">
        <div class="ch-title">Ch ${d.chapterId}. ${escHtml(d.title)}</div>
        <ul>${d.items.map((it) => `<li>${escHtml(it)}</li>`).join("")}</ul>
      </div>
    `
    ).join("")}
  </div>
</body>
</html>`;
  }
  const FORMULA_SUBJECT_TABS = [
    {
      id: "physics",
      icon: "⚛️",
      labelEn: "Physics",
      labelHi: "भौतिकी",
      subtitleEn: "Formulas, Vectors, SI Units & Constants",
      subtitleHi: "सूत्र, सदिश, SI मात्रक व नियतांक"
    },
    {
      id: "chemistry",
      icon: "🧪",
      labelEn: "Chemistry",
      labelHi: "रसायन",
      subtitleEn: "Physical Formulas, Named Reactions & Trends",
      subtitleHi: "भौतिक सूत्र, प्रमुख अभिक्रियाएँ व नियम"
    },
    {
      id: "biology",
      icon: "🧬",
      labelEn: "Biology",
      labelHi: "जीव विज्ञान",
      subtitleEn: "NCERT Values, Dates, Enzymes & Ratios",
      subtitleHi: "NCERT मान, वर्ष, एंजाइम व अनुपात"
    },
    {
      id: "mathematics",
      icon: "📐",
      labelEn: "Mathematics",
      labelHi: "गणित",
      subtitleEn: "Calculus, Vectors, 3D, Determinants & Prob.",
      subtitleHi: "कलन, सदिश, 3D, सारणिक व प्रायिकता"
    }
  ];
  const V = (sym) => `<span class="math-vec">${sym}</span>`;
  const FRAC = (num, den) => `<span class="math-frac"><span class="math-num">${num}</span><span class="math-den">${den}</span></span>`;
