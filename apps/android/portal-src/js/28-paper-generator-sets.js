  function createPaperGeneratorAndPracticeSets(ctx) {
    const { shared, state, fn } = ctx;
    const {
      resolveActiveExamYear: _sharedResolveActiveExamYear
    } = shared;
    function buildPrintableTestPaperHtml(session) {
      if (!session || typeof session !== "object") throw new Error("The selected practice paper is unavailable");
      session.mcqs = Array.isArray(session.mcqs) ? session.mcqs.map(fn.sanitizeMcq) : [];
      session.shortQuestions = Array.isArray(session.shortQuestions) ? session.shortQuestions.map(fn.sanitizeSubjective) : [];
      session.longQuestions = Array.isArray(session.longQuestions) ? session.longQuestions.map(fn.sanitizeSubjective) : [];
      session.mcqChoiceCap = Number.isFinite(session.mcqChoiceCap) ? session.mcqChoiceCap : session.mcqs.length;
      session.shortChoiceCap = Number.isFinite(session.shortChoiceCap) ? session.shortChoiceCap : session.shortQuestions.length;
      session.longChoiceCap = Number.isFinite(session.longChoiceCap) ? session.longChoiceCap : session.longQuestions.length;
      const isUrdu = fn.isUrduSubjectPortal(session.subjectId);
      const isBilingualSub = !isUrdu && session.subjectId !== "hindi" && session.subjectId !== "english";
      const printMode = isBilingualSub ? state.cbtLangMode : fn.useEnglishFor(session.subjectId) ? "en" : "hi";
      const useEn = printMode === "en";
      const showBoth = isBilingualSub && printMode === "both";
      const enPrimary = fn.useEnglishFor(session.subjectId);
      const labels = isUrdu ? ["الف", "ب", "ج", "د"] : ["A", "B", "C", "D"];
      const totalMarks = session.mcqChoiceCap + session.shortChoiceCap * 2 + session.longChoiceCap * 5;
      const mcqHtml = (session.mcqs || []).map((m, i) => {
        const qHi = m.question || "";
        const qEn = m.questionEn && m.questionEn !== qHi ? m.questionEn : "";
        const primaryQ = showBoth ? enPrimary && qEn ? qEn : qHi : useEn && qEn ? qEn : qHi;
        const altQ = showBoth ? enPrimary && qEn ? qHi : qEn : "";
        const secondaryQ = altQ && altQ !== primaryQ ? `<div class="pq-q-en">${fn.esc(altQ)}</div>` : "";
        const optsHi = fn.mcqOptionsList(m, false);
        const optsEn = fn.mcqOptionsList(m, true);
        const primaryOpts = showBoth ? enPrimary ? optsEn : optsHi : useEn ? optsEn : optsHi;
        const altOpts = showBoth ? enPrimary ? optsHi : optsEn : null;
        return `
        <div class="pq-item">
          <div class="pq-q">${isUrdu ? `سوال ${i + 1}. ` : `Q${i + 1}. `}${fn.esc(primaryQ)} ${m.year ? `<span class="pq-yr">[${fn.esc(m.year)}]</span>` : ""}</div>
          ${secondaryQ}
          <div class="pq-opts">
            ${primaryOpts.map((o, oi) => {
          const subOpt = altOpts && altOpts[oi] && altOpts[oi] !== o ? ` / ${fn.esc(altOpts[oi])}` : "";
          return `<div><strong>(${labels[oi] || oi})</strong> ${fn.esc(o)}${subOpt}</div>`;
        }).join("")}
          </div>
        </div>
      `;
      }).join("");
      const shortHtml = (session.shortQuestions || []).map((s, i) => {
        const qHi = s.question || "";
        const qEn = s.questionEn && s.questionEn !== qHi ? s.questionEn : "";
        const primaryQ = showBoth ? enPrimary && qEn ? qEn : qHi : useEn && qEn ? qEn : qHi;
        const altQ = showBoth ? enPrimary && qEn ? qHi : qEn : "";
        const secondaryQ = altQ && altQ !== primaryQ ? `<div class="pq-q-en">${fn.esc(altQ)}</div>` : "";
        return `
        <div class="pq-item">
          <div class="pq-q">${isUrdu ? `مختصر ${i + 1}. ` : `S${i + 1}. `}${fn.esc(primaryQ)} <span class="pq-yr">[2 Marks${s.year ? " · " + fn.esc(s.year) : ""}]</span></div>
          ${secondaryQ}
        </div>
      `;
      }).join("");
      const longHtml = (session.longQuestions || []).map((l, i) => {
        const qHi = l.question || "";
        const qEn = l.questionEn && l.questionEn !== qHi ? l.questionEn : "";
        const primaryQ = showBoth ? enPrimary && qEn ? qEn : qHi : useEn && qEn ? qEn : qHi;
        const altQ = showBoth ? enPrimary && qEn ? qHi : qEn : "";
        const secondaryQ = altQ && altQ !== primaryQ ? `<div class="pq-q-en">${fn.esc(altQ)}</div>` : "";
        return `
        <div class="pq-item">
          <div class="pq-q">${isUrdu ? `طویل ${i + 1}. ` : `L${i + 1}. `}${fn.esc(primaryQ)} <span class="pq-yr">[5 Marks${l.year ? " · " + fn.esc(l.year) : ""}]</span></div>
          ${secondaryQ}
        </div>
      `;
      }).join("");
      const ansKeyHtml = (session.mcqs || []).map(
        (m, i) => `<span><strong>${i + 1}:</strong> (${labels[m.correctIndex] || labels[0]})</span>`
      ).join(" · ");
      const keyUseEn = showBoth ? enPrimary : useEn;
      const subjKeyHtml = (session.shortQuestions || []).map((s, i) => {
        const pts = fn.subjPointsList(s, keyUseEn);
        return pts.length ? `<div class="ak-subj"><strong>S${i + 1}:</strong> ${fn.esc(pts.join(" | "))}</div>` : "";
      }).join("") + (session.longQuestions || []).map((l, i) => {
        const pts = fn.subjPointsList(l, keyUseEn);
        return pts.length ? `<div class="ak-subj"><strong>L${i + 1}:</strong> ${fn.esc(pts.join(" | "))}</div>` : "";
      }).join("");
      return `<!DOCTYPE html>
<html lang="${isUrdu ? "ur" : "hi"}" ${isUrdu ? 'dir="rtl"' : ""}>
<head>
<meta charset="UTF-8" />
<meta name="color-scheme" content="light only" />
<title>${fn.esc(session.title)} — AbhyasOS</title>
<style>
  @font-face {
font-family: 'Noto Nastaliq Urdu';
src: url('https://appassets.androidplatform.net/assets/fonts/NotoNastaliqUrdu.woff2') format('woff2');
  }
  :root { color-scheme: light only; }
  @page { size: A4 portrait; margin: 10mm; }
  html, body {
margin: 0;
padding: 0;
background: #FFFFFF !important;
color: #000000 !important;
-webkit-print-color-adjust: exact;
print-color-adjust: exact;
font-family: ${isUrdu ? "'Noto Nastaliq Urdu', 'Noto Naskh Arabic', 'Nafees Web Naskh', serif" : "'Noto Sans Devanagari', system-ui, sans-serif"};
font-size: ${isUrdu ? "17.5px" : "11.2px"};
line-height: ${isUrdu ? "2.2" : "1.44"};
${isUrdu ? "word-spacing: 2px;" : ""}
direction: ${isUrdu ? "rtl" : "ltr"};
  }
  .qp-head { border: 1.5px solid #000000; padding: 8px 12px; text-align: center; margin-bottom: 10px; background: #FFFFFF; color: #000000; }
  .qp-board { font-size: 12.5px; font-weight: 800; letter-spacing: 0.4px; }
  .qp-title { font-size: 14.5px; font-weight: 800; margin-top: 3px; }
  .qp-instr { font-size: 10.4px; color: #1E293B; margin-top: 4px; }
  .qp-meta { display: flex; justify-content: space-between; font-size: 11px; font-weight: 700; border-top: 1px solid #94A3B8; margin-top: 6px; padding-top: 5px; }
  .qp-sec { font-weight: 800; font-size: 12px; background: #F1F5F9; border: 1px solid #CBD5E1; color: #000000; padding: 4px 8px; margin: 10px 0 6px; break-after: avoid; }
  .pq-grid { column-count: ${isUrdu ? "1" : "2"}; column-gap: 6mm; }
  .pq-item { padding: 4px 0; border-bottom: 0.5px dotted #CBD5E1; break-inside: avoid; }
  .pq-q { font-weight: 700; color: #000000; }
  .pq-q-en { font-size: 0.92em; color: #1E293B; margin-top: 1px; }
  .pq-yr { font-size: 0.85em; color: #334155; direction: ltr; unicode-bidi: embed; }
  .pq-opts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2px 8px; margin-top: 3px; font-weight: 600; color: #000000; }
  .ans-key-page { page-break-before: always; break-before: page; padding-top: 6px; background: #FFFFFF; color: #000000; }
  .ans-key { margin-top: 8px; padding-top: 8px; border-top: 1.5px solid #000000; font-size: 10.8px; color: #000000; }
  .ak-subj { margin-top: 4px; font-size: 10.4px; color: #000000; }
  .qp-footer { margin-top: 12px; border-top: 1px solid #CBD5E1; padding-top: 5px; font-size: 10px; color: #475569; display: flex; justify-content: space-between; }
  .math-vec { display: inline-flex; flex-direction: column; align-items: center; justify-content: flex-end; font-style: italic; font-weight: 700; padding: 0 0.08em; line-height: 1; vertical-align: baseline; }
  .math-vec::before { content: "→"; display: block; font-style: normal; font-size: 0.62em; line-height: 0.55; margin-bottom: 0.05em; }
  .math-frac { display: inline-flex; flex-direction: column; align-items: center; vertical-align: middle; margin: 0 0.14em; line-height: 1.08; font-size: 0.88em; }
  .math-frac .math-num { border-bottom: 1px solid currentColor; padding: 0 0.2em 0.06em; }
  .math-frac .math-den { padding: 0.06em 0.2em 0; }
</style>
</head>
<body>
  <div class="qp-head">
<div class="qp-board">BIHAR SCHOOL EXAMINATION BOARD (BSEB) — INTERMEDIATE EXAMINATION (CLASS 12)</div>
<div class="qp-title">${fn.esc(session.title)}</div>
<div class="qp-instr">${isUrdu ? "ہدایات: امیدوار اپنے الفاظ میں جواب دیں۔ اضافی ۱۵ منٹ سوالنامہ پڑھنے کے لیے ہیں۔" : "Instructions: Candidates are required to give answers in their own words. Extra 15 minutes are allotted for reading the question paper."}</div>
<div class="qp-meta">
  <span>Subject: ${fn.esc(session.subjectHindi)}</span>
  <span>Full Marks: ${totalMarks}</span>
  <span>Time: ${session.durationMinutes === 195 ? "3 Hours 15 Minutes" : session.durationMinutes + " Min"}</span>
</div>
  </div>
  ${session.mcqs.length ? `<div class="qp-sec">${isUrdu ? `حصہ الف — معروضی سوالات (کل ${session.mcqs.length} میں سے ${session.mcqChoiceCap} حل کریں)` : `Section A — Objective MCQs (Attempt any ${session.mcqChoiceCap} out of ${session.mcqs.length} · 1 Mark each)`}</div><div class="pq-grid">${mcqHtml}</div>` : ""}
  ${session.shortQuestions.length ? `<div class="qp-sec">${isUrdu ? `حصہ ب — مختصر سوالات (۲ نمبر — ${session.shortChoiceCap} حل کریں)` : `Section B — Short Answer Questions (Attempt any ${session.shortChoiceCap} out of ${session.shortQuestions.length} · 2 Marks each)`}</div>${shortHtml}` : ""}
  ${session.longQuestions.length ? `<div class="qp-sec">${isUrdu ? `حصہ ج — طویل سوالات (۵ نمبر — ${session.longChoiceCap} حل کریں)` : `Section C — Long Answer Questions (Attempt any ${session.longChoiceCap} out of ${session.longQuestions.length} · 5 Marks each)`}</div>${longHtml}` : ""}
  <div class="ans-key-page">
<div class="qp-sec">${isUrdu ? "آفیشل جوابی کلید اور اہم نکات (Answer Key)" : "Official Answer Key & Marking Points — AbhyasOS"}</div>
${session.mcqs.length ? `<div class="ans-key"><strong>${isUrdu ? "معروضی جوابی کلید:" : "Section A (Objective MCQs):"}</strong> ${ansKeyHtml}</div>` : ""}
${subjKeyHtml ? `<div class="ans-key"><strong>${isUrdu ? "مختصر اور طویل سوالات کے اہم نکات:" : "Section B & C Key Marking Points:"}</strong>${subjKeyHtml}</div>` : ""}
<div class="qp-footer"><span>AbhyasOS · Science &amp; Entrance Operating System</span><span>Pure-White A4 Print Ready</span></div>
  </div>
</body>
</html>`;
    }
    function printSessionAsA4Pdf(session) {
      try {
        const html = buildPrintableTestPaperHtml(session);
        if (!session.mcqs.length && !session.shortQuestions.length && !session.longQuestions.length) {
          fn.showActionError("This practice paper has no questions to print.");
          return;
        }
        const safeName = (session.title || "BSEB_Question_Paper").replace(/[^a-zA-Z0-9_\u0900-\u097F]+/g, "_").slice(0, 48);
        if (window.AndroidBridge && window.AndroidBridge.printCustomHtmlDocument) {
          window.AndroidBridge.printCustomHtmlDocument(html, safeName);
        } else {
          const iframe = document.createElement("iframe");
          iframe.style.position = "fixed";
          iframe.style.right = "0";
          iframe.style.bottom = "0";
          iframe.style.width = "0";
          iframe.style.height = "0";
          iframe.style.border = "0";
          document.body.appendChild(iframe);
          const doc = iframe.contentDocument || iframe.contentWindow && iframe.contentWindow.document;
          if (doc) {
            doc.open();
            doc.write(html);
            doc.close();
            setTimeout(() => {
              try {
                iframe.contentWindow && iframe.contentWindow.focus();
                iframe.contentWindow && iframe.contentWindow.print();
              } catch (e) {
              }
              setTimeout(() => {
                try {
                  iframe.remove();
                } catch (e) {
                }
              }, 1500);
            }, 250);
          }
        }
      } catch (error) {
        fn.showActionError(error);
      }
    }
    function getPracticeSetsCatalog() {
      if (state.practiceSetsCatalogCache) return state.practiceSetsCatalogCache;
      const subs = fn.loadSubjectsIndex();
      const models = fn.loadModelPapers();
      const catalog = [];
      if (fn.isPortalFeatureActive("cbt_model_papers")) models.forEach((p) => {
        catalog.push({
          id: p.id,
          category: "models",
          categoryLabel: fn.t("Official BSEB Model Set", "आधिकारिक BSEB मॉडल सेट"),
          subjectId: p.subjectId,
          subjectHindi: p.subjectHindi,
          year: p.year,
          title: p.title,
          patternLabel: p.patternLabel,
          totalMarks: p.totalMarks,
          durationMinutes: p.durationMinutes || 195,
          predictedTopics: p.predictedTopics || [],
          mcqCount: p.mcqCount || (p.mcqs || []).length,
          shortCount: p.shortCount || (p.shortQuestions || []).length,
          longCount: p.longCount || (p.longQuestions || []).length,
          sourceType: "model",
          paperRef: p
        });
      });
      const sentupYears = [2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018];
      const ncertThemes = [
        { key: "line1", hi: "NCERT Line-by-Line Master — भाग I (इकाई 1–2)", en: "NCERT Line-by-Line Master — Part I (Units 1–2)", ur: "این سی ای آر ٹی مکمل مشق — حصہ اول (نثر و خاکہ)", diff: "ncert" },
        { key: "line2", hi: "NCERT Line-by-Line Master — भाग II (मुख्य अध्याय)", en: "NCERT Line-by-Line Master — Part II (Core Chapters)", ur: "این سی ای آر ٹی مکمل مشق — حصہ دوم (افسانہ و انشائیہ)", diff: "ncert" },
        { key: "exemplar", hi: "NCERT Exemplar व अभिकथन-तर्क मास्टर सेट", en: "NCERT Exemplar Conceptual & Assertion-Reason Set", ur: "تصوراتی و ادبی تنقید ماسٹر سیٹ (Exemplar)", diff: "ncert" },
        { key: "diagram", hi: "आरेख, सूत्र व मुख्य शब्द मास्टर अभ्यास", en: "Diagram, Formula & Key-Term Master Drill", ur: "اردو قواعد، اصنافِ ادب اور شعری اصطلاحات ماسٹر سیٹ", diff: "ncert" },
        { key: "full", hi: "संपूर्ण पाठ्यक्रम NCERT मास्टर पेपर", en: "Complete Syllabus NCERT Mastery Paper", ur: "مکمل نصاب این سی ای آر ٹی ماسٹر پیپر", diff: "ncert" }
      ];
      subs.forEach((sub) => {
        const bp = fn.getBoardBlueprint(sub.id);
        const isUr = fn.isUrduSubjectPortal(sub.id);
        const marks = bp.totalMarks;
        const chCount = (sub.chapterSummaries || []).length;
        const activeYr = _sharedResolveActiveExamYear();
        catalog.push({
          id: `expected-2027-${sub.id}`,
          category: "models",
          categoryLabel: fn.t(`${activeYr} Expected Full Board Set`, `${activeYr} संभावित पूर्ण बोर्ड सेट`),
          subjectId: sub.id,
          subjectHindi: sub.nameHindi,
          year: activeYr,
          title: isUr ? `متوقع مکمل بورڈ پیپر ${activeYr} — ${sub.nameHindi}` : fn.t(`Expected Full Board Paper ${activeYr} — ${sub.nameEnglish || sub.nameHindi}`, `संभावित पूर्ण बोर्ड पेपर ${activeYr} — ${sub.nameHindi}`),
          patternLabel: isUr ? `بہار بورڈ پیٹرن (۳ گھنٹے ۱۵ منٹ): ${bp.mcqTotal} معروضی (${bp.mcqCap} حل کریں) · ${bp.shortTotal} مختصر (${bp.shortCap}) · ${bp.longTotal} طویل (${bp.longCap})` : fn.t(`Exact ${marks}-Mark Pattern (3h 15m): ${bp.mcqTotal} MCQs (Attempt ${bp.mcqCap}) · ${bp.shortTotal} Short (${bp.shortCap}) · ${bp.longTotal} Long (${bp.longCap})`, `पूर्ण ${marks}-अंक पैटर्न (3घं 15मि): ${bp.mcqTotal} MCQ (${bp.mcqCap} हल करें) · ${bp.shortTotal} लघु (${bp.shortCap}) · ${bp.longTotal} दीर्घ (${bp.longCap})`),
          totalMarks: marks,
          durationMinutes: 195,
          predictedTopics: (sub.chapterSummaries || []).slice(0, 4).map((c) => c.titleHindi),
          mcqCount: bp.mcqTotal,
          shortCount: bp.shortTotal,
          longCount: bp.longTotal,
          sourceType: "generated",
          difficulty: "vvi",
          officialPattern: true,
          seed: fn.hashStr(`expected-2027-${sub.id}`)
        });
        sentupYears.forEach((yr, idx) => {
          const isComp = idx % 2 === 1;
          const kindLabelEn = isComp ? "Compartment Paper" : "Sent-Up Exam Paper";
          const kindLabelHi = isComp ? "कम्पार्टमेंट पेपर" : "सेंट-अप परीक्षा पेपर";
          const title = isUr ? `بہار بورڈ ${isComp ? "کمپارٹمنٹل" : "سینٹ اپ"} امتحان ${yr} — ${sub.nameHindi}` : fn.t(`BSEB ${kindLabelEn} ${yr} — ${sub.nameEnglish || sub.nameHindi}`, `BSEB ${kindLabelHi} ${yr} — ${sub.nameHindi}`);
          catalog.push({
            id: `sentup-${sub.id}-${yr}`,
            category: "sentup",
            categoryLabel: fn.t(`BSEB ${kindLabelEn}`, `BSEB ${kindLabelHi}`),
            subjectId: sub.id,
            subjectHindi: sub.nameHindi,
            year: yr,
            title,
            patternLabel: isUr ? `پری بورڈ پیٹرن (${marks} نمبر · ۳ گھنٹے ۱۵ منٹ): ${bp.mcqTotal} معروضی (${bp.mcqCap}) · ${bp.shortTotal} مختصر (${bp.shortCap}) · ${bp.longTotal} طویل (${bp.longCap})` : fn.t(`Exact ${marks}-Mark ${kindLabelEn} · ${bp.mcqTotal}→${bp.mcqCap} MCQs · ${bp.shortTotal}→${bp.shortCap} (2M) · ${bp.longTotal}→${bp.longCap} (5M) · 195 Min`, `${marks}-अंक ${kindLabelHi} · ${bp.mcqTotal}→${bp.mcqCap} MCQ · ${bp.shortTotal}→${bp.shortCap} (2M) · ${bp.longTotal}→${bp.longCap} (5M) · 195 मि`),
            totalMarks: marks,
            durationMinutes: 195,
            predictedTopics: (sub.chapterSummaries || []).slice(idx % Math.max(1, chCount - 2), idx % Math.max(1, chCount - 2) + 3).map((c) => c.titleHindi),
            mcqCount: bp.mcqTotal,
            shortCount: bp.shortTotal,
            longCount: bp.longTotal,
            sourceType: "generated",
            difficulty: "board",
            officialPattern: true,
            seed: fn.hashStr(`sentup-${sub.id}-${yr}`)
          });
        });
        ncertThemes.forEach((th, idx) => {
          const half = Math.max(1, Math.ceil(chCount / 2));
          let chSlice = [];
          if (idx === 0) chSlice = (sub.chapterSummaries || []).slice(0, half).map((c) => c.id);
          else if (idx === 1) chSlice = (sub.chapterSummaries || []).slice(half).map((c) => c.id);
          catalog.push({
            id: `ncert-${sub.id}-${th.key}`,
            category: "ncert",
            categoryLabel: fn.t("NCERT Exemplar & Master", "NCERT एक्ज़ेम्पलर व मास्टर"),
            subjectId: sub.id,
            subjectHindi: sub.nameHindi,
            year: 2026,
            title: isUr ? `${th.ur} — ${sub.nameHindi}` : `${fn.t(th.en, th.hi)} — ${fn.useEnglishFor(sub.id) ? (sub.nameEnglish || sub.nameHindi) : sub.nameHindi}`,
            patternLabel: isUr ? "تصوراتی اور نصابی معروضی + مختصر سوالات · ۴۵ منٹ" : fn.t("Conceptual, Diagram & Assertion-Reason Practice · 45 Min", "अवधारणा, आरेख व कथन-कारण अभ्यास · 45 मिनट"),
            totalMarks: 40,
            durationMinutes: 45,
            predictedTopics: (sub.chapterSummaries || []).slice(0, 3).map((c) => c.titleHindi),
            mcqCount: 25,
            shortCount: 5,
            longCount: 1,
            sourceType: "generated",
            difficulty: "ncert",
            chapterIds: chSlice,
            officialPattern: false,
            seed: fn.hashStr(`ncert-${sub.id}-${th.key}`)
          });
        });
        for (let n2 = 1; n2 <= 10; n2++) {
          const isRapid = n2 >= 6;
          const title = isRapid ? isUr ? `۱۵ منٹ تیز رفتار مشق (Rapid Drill) — سیٹ ${n2} · ${sub.nameHindi}` : fn.t(`15-Minute Rapid Drill — Set ${n2} (${sub.nameEnglish || sub.nameHindi})`, `15-मिनट रैपिड अभ्यास — सेट ${n2} (${sub.nameHindi})`) : isUr ? `بورڈ VVI گیس پیپر — سیٹ ${n2} · ${sub.nameHindi}` : fn.t(`Board VVI Guess Paper — Set ${n2} (${sub.nameEnglish || sub.nameHindi})`, `बोर्ड VVI गेस पेपर — सेट ${n2} (${sub.nameHindi})`);
          catalog.push({
            id: `vvi-${sub.id}-set${n2}`,
            category: "vvi",
            categoryLabel: isRapid ? fn.t("15-Min Rapid Drill", "15-मिनट रैपिड अभ्यास") : fn.t("Board VVI Guess Set", "बोर्ड VVI गेस सेट"),
            subjectId: sub.id,
            subjectHindi: sub.nameHindi,
            year: 2026,
            title,
            patternLabel: isRapid ? isUr ? "۲۰ اہم ترین معروضی سوالات · ۱۵ منٹ اسپیڈ ڈرل" : fn.t("20 High-Yield MCQs · 15-Min Speed Drill", "20 प्रमुख MCQ · 15-मिनट तेज़ अभ्यास") : isUr ? `اہم ترین بورڈ گیس پیپر: ۳۵ معروضی + ۸ مختصر + ۳ طویل` : fn.t("High-Probability Board Guess: 35 MCQs · 8 Short (2M) · 3 Long (5M)", "महत्वपूर्ण बोर्ड गेस पेपर: 35 MCQ · 8 लघु (2M) · 3 दीर्घ (5M)"),
            totalMarks: isRapid ? 20 : 66,
            durationMinutes: isRapid ? 15 : 90,
            predictedTopics: [],
            mcqCount: isRapid ? 20 : 35,
            shortCount: isRapid ? 0 : 8,
            longCount: isRapid ? 0 : 3,
            sourceType: "generated",
            difficulty: "vvi",
            officialPattern: false,
            seed: fn.hashStr(`vvi-${sub.id}-set${n2}`)
          });
        }
      });
      state.practiceSetsCatalogCache = catalog;
      return catalog;
    }
    function buildSessionFromCatalogItem(item, modeOverride) {
      if (!item || typeof item !== "object") return null;
      const mode = modeOverride || state.launchPracticeMode || "timed";
      if (item.sourceType === "model" && item.paperRef) {
        const p = item.paperRef;
        const mcqs = Array.isArray(p.mcqs) ? p.mcqs.filter((question) => question && typeof question === "object").map(fn.sanitizeMcq) : [];
        const shortQuestions = Array.isArray(p.shortQuestions) ? p.shortQuestions.filter((question) => question && typeof question === "object").map(fn.sanitizeSubjective) : [];
        const longQuestions = Array.isArray(p.longQuestions) ? p.longQuestions.filter((question) => question && typeof question === "object").map(fn.sanitizeSubjective) : [];
        return {
          id: p.id + "-" + Date.now(),
          subjectId: p.subjectId,
          subjectHindi: p.subjectHindi,
          title: p.title,
          patternLabel: p.patternLabel,
          durationMinutes: p.durationMinutes || 195,
          remainingSec: (p.durationMinutes || 195) * 60,
          practiceMode: mode,
          mcqChoiceCap: p.mcqChoiceCap || Math.max(1, Math.floor(mcqs.length / 2)),
          shortChoiceCap: p.shortChoiceCap || Math.max(1, Math.floor(shortQuestions.length / 2)),
          longChoiceCap: p.longChoiceCap || Math.max(1, Math.floor(longQuestions.length / 2)),
          mcqs,
          shortQuestions,
          longQuestions,
          mcqAnswers: {},
          shortDrafts: {},
          shortScores: {},
          shortRevealed: {},
          longDrafts: {},
          longScores: {},
          longRevealed: {},
          submitted: false,
          resultSummary: null
        };
      }
      return fn.buildQuestionPool(
        item.subjectId,
        item.chapterIds || [],
        item.mcqCount,
        item.shortCount,
        item.longCount,
        item.title,
        item.durationMinutes,
        !!item.officialPattern,
        item.difficulty || "board",
        mode,
        item.seed
      );
    }
    const api = {
      buildPrintableTestPaperHtml,
      printSessionAsA4Pdf,
      getPracticeSetsCatalog,
      buildSessionFromCatalogItem
    };
    ctx.registerFn(api);
    return api;
  }
