  const JEE_OFFICIAL_LINKS = [
    { en: "JEE Main — NTA official site", hi: "JEE Main — NTA आधिकारिक साइट", url: "https://jeemain.nta.nic.in/" },
    { en: "JEE Advanced — official archive (2007–present)", hi: "JEE Advanced — आधिकारिक archive (2007–अभी)", url: "https://jeeadv.ac.in/archive.html" },
    { en: "NTA official site", hi: "NTA आधिकारिक साइट", url: "https://nta.ac.in/" }
  ];
  function jeeLinkChip(label, url) {
    return `<a href="${esc(url)}" target="_blank" rel="noopener" style="display:inline-block;border:1.5px solid #cbd5e1;background:#fff;color:#0f172a;font-weight:700;font-size:12px;border-radius:20px;padding:5px 10px;margin:2px;text-decoration:none">${esc(label)}</a>`;
  }
  function groupPapersByYear(papers) {
    const map = /* @__PURE__ */ new Map();
    for (const p of papers) {
      const arr = map.get(p.year) || [];
      arr.push(p);
      map.set(p.year, arr);
    }
    return [...map.entries()].sort((a, b) => b[0] - a[0]).map(([year, items]) => ({ year, items }));
  }
  function renderJeeOfficialCardHtml(feed, isEn, kind = "JEE", analysisOpts) {
    const examId = kind === "NEET" ? "NEET" : "JEE";
    const badgeLabel = examId === "NEET" ? "NEET (UG) · PYQ + OFFICIAL NOTICES" : "JEE · PYQ + OFFICIAL NOTICES";
    const cardTitle = isEn ? examId === "NEET" ? "NEET (UG) — PYQ Archive & Notifications" : "JEE Main + Advanced — PYQ Archive & Notifications" : examId === "NEET" ? "NEET (UG) — PYQ Archive व सूचनाएँ" : "JEE Main + Advanced — PYQ Archive व सूचनाएँ";
    const historyLine = examId === "NEET" ? isEn ? "History: AIPMT (CBSE, from late 1980s) → NEET-UG first held 2013 (CBSE 2013–2018, except 2014–15 AIPMT) → NTA conducts NEET since 2019. Official online archive currently publishes QP sets (2020) plus latest notices/keys; older CBSE/AIPMT papers have no official online archive." : "इतिहास: AIPMT (CBSE, late 1980s से) → NEET-UG पहली बार 2013 में (CBSE 2013–2018, 2014–15 AIPMT को छोड़कर) → 2019 से NTA NEET कराता है। आधिकारिक online archive में फिलहाल QP sets (2020) व नवीनतम सूचनाएँ/keys हैं; पुराने CBSE/AIPMT papers का official online archive नहीं है।" : isEn ? "History: AIEEE (2002–2012) → JEE (Main) from 2013 · IIT-JEE first held 1961 → JEE (Advanced) from 2013. Official online Advanced archive runs 2007–present; Main papers shown are those currently published by NTA." : "इतिहास: AIEEE (2002–2012) → JEE (Main) 2013 से · IIT-JEE पहली बार 1961 में → JEE (Advanced) 2013 से। Advanced का आधिकारिक online archive 2007–अभी है; Main papers में वही हैं जो NTA ने वर्तमान में प्रकाशित किए हैं।";
    if (!feed) {
      const links = examId === "NEET" ? [
        jeeLinkChip(isEn ? "NEET (UG) — NTA official site" : "NEET (UG) — NTA आधिकारिक साइट", "https://neet.nta.nic.in/"),
        jeeLinkChip(isEn ? "NTA official site" : "NTA आधिकारिक साइट", "https://nta.ac.in/")
      ].join("") : JEE_OFFICIAL_LINKS.map((l) => jeeLinkChip(isEn ? l.en : l.hi, l.url)).join("");
      return `${EP_STYLE}
<section class="ep-card" data-jee-feed-card data-official-feed-card data-kind="${examId}" aria-label="${examId} Official">
  <span class="ep-badge">${esc(badgeLabel)}</span>
  <h3 class="ep-title">${esc(cardTitle)}</h3>
  <p class="ep-pattern">${esc(historyLine)}</p>
  <p class="ep-pattern" data-jee-feed-loading>${isEn ? "Loading latest official notifications…" : "नवीनतम आधिकारिक सूचनाएँ लोड हो रही हैं…"}</p>
  <div>${links}</div>
  ${renderCompetitivePyqHtml(examId, isEn)}
  ${renderTimedMockSectionHtml(examId, isEn)}
</section>`;
    }
    const notifications = Array.isArray(feed.notifications) ? feed.notifications : [];
    const advYears = groupPapersByYear(Array.isArray(feed.advancedPapers) ? feed.advancedPapers : []);
    const mainYears = groupPapersByYear(Array.isArray(feed.mainPapers) ? feed.mainPapers : []);
    const generatedLabel = feed.generatedAt ? `${isEn ? "Auto-fetched" : "Auto-fetch"}: ${esc(feed.generatedAt.slice(0, 16).replace("T", " "))} UTC` : "";
    const notifHtml = notifications.length === 0 ? `<p class="ep-pattern">${isEn ? "No notification fetched right now — the sync runs daily from the official NTA site." : "अभी कोई सूचना fetch नहीं हुई — sync रोज़ आधिकारिक NTA साइट से चलता है।"}</p>` : notifications.slice(0, 10).map(
      (nItem) => `<div style="padding:6px 0;border-bottom:1px solid #e2e8f0"><a href="${esc(nItem.url)}" target="_blank" rel="noopener" style="color:#1d4ed8;font-weight:700;font-size:13px;text-decoration:none">${esc(nItem.title)}</a>${nItem.year ? ` <span class="ep-subj">${esc(String(nItem.year))}</span>` : ""}</div>`
    ).join("");
    const advHtml = advYears.slice(0, 3).map(
      (g) => `<div style="border:1px solid #e2e8f0;border-radius:10px;padding:6px 10px;margin:6px 0;background:#f8fafc"><div style="font-weight:800;font-size:13px;margin-bottom:4px">JEE Advanced ${g.year} (${g.items.length} ${isEn ? "papers" : "पेपर"})</div><div>${g.items.map((p) => jeeLinkChip(`${p.label || "Paper"}${p.language ? " · " + p.language : ""}`, p.url)).join("")}</div></div>`
    ).join("");
    const mainHtml = mainYears.length === 0 ? `<p class="ep-pattern">${isEn ? "Main papers will appear here after the next official sync." : "Main papers अगली official sync के बाद यहाँ दिखेंगे।"}</p>` : mainYears.slice(0, 3).map(
      (g) => `<div style="border:1px solid #e2e8f0;border-radius:10px;padding:6px 10px;margin:6px 0;background:#f8fafc"><div style="font-weight:800;font-size:13px;margin-bottom:4px">JEE Main ${g.year} (${g.items.length} ${isEn ? "papers" : "पेपर"})</div><div>${g.items.map((p) => jeeLinkChip(p.title || "Paper", p.url)).join("")}</div></div>`
    ).join("");
    const sourceLine = (Array.isArray(feed.sources) ? feed.sources : []).map((s) => `${esc(s.name)}: ${esc(s.status)}`).join(" · ");
    const neetYears = groupPapersByYear(Array.isArray(feed.papers) ? feed.papers : []);
    const papersHtml = examId === "NEET" ? neetYears.length === 0 ? `<p class="ep-pattern">${isEn ? "NEET papers will appear here after the next official sync." : "NEET papers अगली official sync के बाद यहाँ दिखेंगे।"}</p>` : neetYears.slice(0, 3).map(
      (g) => `<div style="border:1px solid #e2e8f0;border-radius:10px;padding:6px 10px;margin:6px 0;background:#f8fafc"><div style="font-weight:800;font-size:13px;margin-bottom:4px">NEET QP ${g.year} (${g.items.length} ${isEn ? "sets/papers" : "sets/पेपर"})</div><div>${g.items.map((p) => jeeLinkChip(p.title || "Paper", p.url)).join("")}</div></div>`
    ).join("") : `<h4 class="ep-h4">${isEn ? "📄 JEE Advanced PYQs — official papers 2007–present" : "📄 JEE Advanced PYQs — आधिकारिक पेपर 2007–अभी"}</h4>
  ${advHtml || `<p class="ep-pattern">${isEn ? "Archive will appear after sync." : "Archive sync के बाद दिखेगा।"}</p>`}
  <h4 class="ep-h4">${isEn ? "📄 JEE Main PYQs — official papers (NTA)" : "📄 JEE Main PYQs — आधिकारिक पेपर (NTA)"}</h4>
  ${mainHtml}`;
    return `${EP_STYLE}
<section class="ep-card" data-jee-feed-card data-official-feed-card data-kind="${examId}" aria-label="${examId} Official">
  <span class="ep-badge">${esc(badgeLabel)}</span>
  <h3 class="ep-title">${esc(cardTitle)}</h3>
  <p class="ep-pattern">${esc(historyLine)}</p>
  ${generatedLabel ? `<p class="ep-note">${generatedLabel}</p>` : ""}

  <h4 class="ep-h4">${isEn ? "🔔 Latest official notifications (auto-fetched)" : "🔔 नवीनतम आधिकारिक सूचनाएँ (auto-fetched)"}</h4>
  ${notifHtml}

  ${papersHtml}
  <p class="ep-note">${isEn ? "Tap a paper to open the official PDF, then practise it as a timed test." : "किसी पेपर को tap करके आधिकारिक PDF खोलें और timed practice करें।"}</p>
  <button type="button" class="ep-openbtn" data-ep-open-tab="tests">${isEn ? "Open full Test Engine →" : "पूरा Test Engine खोलें →"}</button>
  ${renderCompetitivePyqHtml(examId, isEn)}
  ${renderTimedMockSectionHtml(examId, isEn)}
  ${(() => {
      const dstr = analysisOpts?.examDates?.[examId === "NEET" ? "neet" : "jee"];
      const days = dstr ? daysLeftForDate(dstr) : null;
      return days !== null && days >= 0 ? `<p class="ep-note">📅 ${esc(examId)}: <strong>${days} ${isEn ? "days left" : "दिन बचे"}</strong> (${esc(dstr || "")})</p>` : "";
    })()}
  ${sourceLine ? `<p class="ep-note">Sources: ${sourceLine}</p>` : ""}
</section>`;
  }
  function bindExamPackEvents(root, callbacks = {}) {
    const doc = root.querySelectorAll ? root : document;
    bindQuestionReportEvents(callbacks);
    bindExamPackCardControls(doc, callbacks);
    initAbhyasChapterWise(doc, callbacks);
    initTimedMockSection(doc, callbacks);
    initTeamTestHub(doc, callbacks);
    initDualSyllabus(doc, callbacks);
  }
  const ABHYAS_TRACKS = [
    // ⭐ Top Level — Under-10 National Exams (Class 6–10)
    {
      id: "navodaya_jnvst",
      category: "top_level_under10",
      name: "Navodaya JNVST",
      shortName: "JNVST",
      badge: "🏫",
      focusEn: "JNVST Class 6 & 9 — Mental Ability, Maths & Language",
      focusHi: "JNVST कक्षा 6 व 9 — मानसिक योग्यता, गणित व भाषा",
      recommendedSubjects: ["mathematics", "physics", "chemistry", "biology"]
    },
    {
      id: "sainik_school",
      category: "top_level_under10",
      name: "Sainik School (AISSEE)",
      shortName: "AISSEE",
      badge: "🛡️",
      focusEn: "AISSEE Class 6 & 9 Maths, Science & Intelligence",
      focusHi: "सैनिक स्कूल AISSEE कक्षा 6 व 9 गणित, साइंस व इंटेलिजेंस",
      recommendedSubjects: ["mathematics", "physics", "chemistry", "biology"]
    },
    {
      id: "rms_cet",
      category: "top_level_under10",
      name: "Rashtriya Military School",
      shortName: "RMS CET",
      badge: "🎖️",
      focusEn: "RMS CET Class 6 & 9 — English, Intelligence, Maths, GK & Science",
      focusHi: "RMS CET कक्षा 6 व 9 — अंग्रेज़ी, इंटेलिजेंस, गणित, GK व साइंस",
      recommendedSubjects: ["mathematics", "physics", "chemistry", "biology"]
    },
    {
      id: "nmms_scholarship",
      category: "top_level_under10",
      name: "NMMS Scholarship",
      shortName: "NMMS",
      badge: "🏅",
      focusEn: "NMMS Class 8 — MAT & SAT, ₹12,000/year for Class 9–12",
      focusHi: "NMMS कक्षा 8 — MAT व SAT, कक्षा 9–12 के लिए ₹12,000/साल",
      recommendedSubjects: ["mathematics", "physics", "chemistry", "biology"]
    },
    {
      id: "junior_olympiads",
      category: "top_level_under10",
      name: "NSEJS → IJSO (Junior Science)",
      shortName: "NSEJS / IJSO",
      badge: "🌟",
      focusEn: "NSEJS Class 8–10 (CBSE Class 10 level) → INJSO → IJSO pathway",
      focusHi: "NSEJS कक्षा 8–10 → INJSO → IJSO जूनियर साइंस ओलंपियाड",
      recommendedSubjects: ["physics", "chemistry", "mathematics", "biology"]
    },
    {
      id: "ioqm_imo",
      category: "top_level_under10",
      name: "IOQM → INMO (Maths Olympiad)",
      shortName: "IOQM / INMO",
      badge: "🧮",
      focusEn: "IOQM Class 8–12 eligible → RMO → INMO → IMO pathway",
      focusHi: "IOQM कक्षा 8–12 → RMO → INMO → IMO गणित ओलंपियाड",
      recommendedSubjects: ["mathematics"]
    },
    // Class 6–10 Foundation, State & School Olympiads
    {
      id: "simultala",
      category: "foundation_6_10",
      name: "Simultala",
      shortName: "Simultala",
      badge: "🏛️",
      focusEn: "Simultala Awasiya Vidyalaya Entrance (Maths & Science)",
      focusHi: "सिमुलतला आवासीय विद्यालय प्रवेश परीक्षा",
      recommendedSubjects: ["mathematics", "physics", "chemistry", "biology"]
    },
    {
      id: "amu_entrance",
      category: "foundation_6_10",
      name: "AMU Entrance",
      shortName: "AMU",
      badge: "🎓",
      focusEn: "AMU Class 6 / 9 / 11 Science & Maths",
      focusHi: "AMU कक्षा 6 / 9 / 11 साइंस व गणित",
      recommendedSubjects: ["physics", "chemistry", "mathematics", "biology"]
    },
    {
      id: "jmi_entrance",
      category: "foundation_6_10",
      name: "JMI Entrance",
      shortName: "JMI",
      badge: "📘",
      focusEn: "Jamia Millia Islamia School Science Track",
      focusHi: "जामिया मिलिया इस्लामिया साइंस ट्रैक",
      recommendedSubjects: ["physics", "chemistry", "mathematics", "biology"]
    },
    {
      id: "emrs_selection",
      category: "foundation_6_10",
      name: "EMRS Selection Test",
      shortName: "EMRS",
      badge: "🌿",
      focusEn: "Eklavya Model Residential School Class 6 & 9 selection (ST students)",
      focusHi: "एकलव्य मॉडल आवासीय विद्यालय कक्षा 6 व 9 चयन परीक्षा",
      recommendedSubjects: ["mathematics", "physics", "chemistry", "biology"]
    },
    {
      id: "private_school_olympiads",
      category: "foundation_6_10",
      name: "School Olympiads (SOF etc.)",
      shortName: "SOF / SilverZone",
      badge: "🥇",
      focusEn: "SOF IMO/NSO/IEO/IGKO, SilverZone, Unified Council NSTSE, Kangaroo & Bebras (Class 1–10)",
      focusHi: "SOF, SilverZone, Unified Council, Kangaroo व Bebras स्कूल ओलंपियाड",
      recommendedSubjects: ["physics", "chemistry", "mathematics", "biology"]
    },
    // Class 10–12 Science Boards (PCMB)
    {
      id: "bseb_science",
      category: "boards_10_12",
      name: "BSEB Science (PCMB)",
      shortName: "BSEB",
      badge: "⚡",
      focusEn: "Bihar Board Class 10–12 NCERT PCMB + 2011–2026 PYQs",
      focusHi: "बिहार बोर्ड कक्षा 10–12 NCERT PCMB व PYQ",
      recommendedSubjects: ["physics", "chemistry", "mathematics", "biology"]
    },
    {
      id: "cbse_science",
      category: "boards_10_12",
      name: "CBSE Science (PCMB)",
      shortName: "CBSE",
      badge: "📗",
      focusEn: "CBSE Class 10–12 NCERT Concepts, Derivations & Case Studies",
      focusHi: "CBSE कक्षा 10–12 NCERT कॉन्सेप्ट व केस स्टडी",
      recommendedSubjects: ["physics", "chemistry", "mathematics", "biology"]
    },
    {
      id: "icse_science",
      category: "boards_10_12",
      name: "ICSE / ISC Science",
      shortName: "ICSE",
      badge: "📐",
      focusEn: "ICSE / ISC Rigorous Physics, Chemistry, Maths & Bio",
      focusHi: "ICSE / ISC भौतिकी, रसायन, गणित व जीव विज्ञान",
      recommendedSubjects: ["physics", "chemistry", "mathematics", "biology"]
    },
    {
      id: "state_boards_science",
      category: "boards_10_12",
      name: "State Boards (PCMB)",
      shortName: "State Board",
      badge: "🗺️",
      focusEn: "UP, MP, RBSE, JAC & State NCERT Science Boards",
      focusHi: "राज्य बोर्ड NCERT साइंस (PCMB)",
      recommendedSubjects: ["physics", "chemistry", "mathematics", "biology"]
    },
    // Competitive Science Entrances
    {
      id: "neet_ug",
      category: "competitive_entrances",
      name: "NEET UG",
      shortName: "NEET",
      badge: "🧬",
      focusEn: "NCERT Line-by-Line Biology, Chemistry & Physics Drills",
      focusHi: "NCERT बायोलॉजी, केमिस्ट्री व फ़िज़िक्स NEET अभ्यास",
      recommendedSubjects: ["biology", "chemistry", "physics"]
    },
    {
      id: "jee_main_adv",
      category: "competitive_entrances",
      name: "JEE Main & Adv",
      shortName: "JEE",
      badge: "⚛️",
      focusEn: "High-Speed Physics, Chemistry & Mathematics Problem Sets",
      focusHi: "फ़िज़िक्स, केमिस्ट्री व मैथ्स JEE प्रैक्टिस",
      recommendedSubjects: ["physics", "chemistry", "mathematics"]
    },
    {
      id: "iiser_iat",
      category: "competitive_entrances",
      name: "IISER IAT",
      shortName: "IISER IAT",
      badge: "🔬",
      focusEn: "IISER Aptitude Test Pure PCMB Research-Grade Concepts",
      focusHi: "IISER एप्टीट्यूड टेस्ट शुद्ध PCMB तैयारी",
      recommendedSubjects: ["physics", "chemistry", "mathematics", "biology"]
    },
    {
      id: "senior_olympiads",
      category: "competitive_entrances",
      name: "Senior Olympiads",
      shortName: "NSEP / NSEC / NSEB",
      badge: "🏆",
      focusEn: "NSEP, NSEC, NSEB, INPhO, INChO & INBO Deep Practice",
      focusHi: "NSEP, NSEC, NSEB व सीनियर साइंस ओलंपियाड",
      recommendedSubjects: ["physics", "chemistry", "mathematics", "biology"]
    },
    {
      id: "board_neet_jee",
      category: "competitive_entrances",
      name: "Board + NEET/JEE (Dual)",
      shortName: "BOARD+NEET/JEE",
      badge: "🔀",
      focusEn: "Appearing students: Board (11–12) + NEET/JEE merged dashboard, syllabus, notes & revision",
      focusHi: "Appearing students: बोर्ड (11–12) + NEET/JEE संयुक्त dashboard, syllabus, notes व revision",
      recommendedSubjects: ["physics", "chemistry", "mathematics", "biology"]
    },
    // ---------------- Bihar Board Arts & Commerce (Class 12) ----------------
    {
      id: "bseb_arts",
      category: "boards_10_12",
      name: "BSEB 12th Arts",
      shortName: "BSEB कला",
      badge: "📜",
      focusEn: "Bihar Board Class 12 Arts — History, Political Science, Economics, Hindi, English",
      focusHi: "बिहार बोर्ड कक्षा 12 कला — इतिहास, राजनीति विज्ञान, अर्थशास्त्र, हिंदी, अंग्रेजी",
      recommendedSubjects: ["history", "politicalscience", "economics", "hindi", "english"]
    },
    {
      id: "bseb_commerce",
      category: "boards_10_12",
      name: "BSEB 12th Commerce",
      shortName: "BSEB वाणिज्य",
      badge: "📊",
      focusEn: "Bihar Board Class 12 Commerce — Accountancy, Business Studies, Economics, Hindi, English, Maths",
      focusHi: "बिहार बोर्ड कक्षा 12 वाणिज्य — लेखा शास्त्र, व्यवसाय अध्ययन, अर्थशास्त्र, हिंदी, अंग्रेजी, गणित",
      recommendedSubjects: ["accountancy", "businessstudies", "economics", "hindi", "english", "mathematics"]
    },
    // ---------------- CBSE Arts & Commerce (Class 12) ----------------
    {
      id: "cbse_arts",
      category: "boards_10_12",
      name: "CBSE 12th Arts",
      shortName: "CBSE कला",
      badge: "📜",
      focusEn: "CBSE Class 12 Arts — History, Political Science, Economics, Hindi, English",
      focusHi: "CBSE कक्षा 12 कला — इतिहास, राजनीति विज्ञान, अर्थशास्त्र, हिंदी, अंग्रेजी",
      recommendedSubjects: ["history", "politicalscience", "economics", "hindi", "english"]
    },
    {
      id: "cbse_commerce",
      category: "boards_10_12",
      name: "CBSE 12th Commerce",
      shortName: "CBSE वाणिज्य",
      badge: "📊",
      focusEn: "CBSE Class 12 Commerce — Accountancy, Business Studies, Economics, Hindi, English, Maths",
      focusHi: "CBSE कक्षा 12 वाणिज्य — लेखा शास्त्र, व्यवसाय अध्ययन, अर्थशास्त्र, हिंदी, अंग्रेजी, गणित",
      recommendedSubjects: ["accountancy", "businessstudies", "economics", "hindi", "english", "mathematics"]
    },
    // ---------------- Bihar Paramedical & Diploma Entrance ----------------
    {
      id: "paramedical_bihar",
      category: "competitive_entrances",
      name: "Bihar Paramedical",
      shortName: "बिहार पैरामेडिकल",
      badge: "🏥",
      focusEn: "Bihar Paramedical Entrance Exam — Nursing, Lab Tech, Radiology, Physiotherapy & allied health",
      focusHi: "बिहार पैरामेडिकल प्रवेश परीक्षा — नर्सिंग, लैब टेक्नीशियन, रेडियोलॉजी, फिज़ियोथेरेपी व संबद्ध स्वास्थ्य",
      recommendedSubjects: ["physics", "chemistry", "biology", "hindi", "english"]
    },
    {
      id: "diploma_entrance",
      category: "competitive_entrances",
      name: "Diploma Entrance (Polytechnic)",
      shortName: "डिप्लोमा प्रवेश",
      badge: "🎓",
      focusEn: "Polytechnic Diploma Entrance — Engineering & non-engineering diploma courses (Bihar / State)",
      focusHi: "पॉलिटेक्निक डिप्लोमा प्रवेश परीक्षा — इंजीनियरिंग व गैर-इंजीनियरिंग डिप्लोमा पाठ्यक्रम (बिहार / राज्य)",
      recommendedSubjects: ["mathematics", "physics", "chemistry", "english", "hindi"]
    }
  ];
  const COURSE_CATEGORY_CARDS = [
    {
      id: "school_boards",
      titleEn: "School Boards",
      titleHi: "स्कूल बोर्ड (Class 6–12)",
      icon: "🎒",
      tintBg: "rgba(245, 158, 11, 0.10)",
      accentColor: "#d97706",
      pills: [
        { id: "c6_bseb", labelEn: "Class 6", labelHi: "कक्षा 6", classLevel: "6", board: "BSEB", goalCategory: "board", targetTrackId: "bseb_foundation" },
        { id: "c7_bseb", labelEn: "Class 7", labelHi: "कक्षा 7", classLevel: "7", board: "BSEB", goalCategory: "board", targetTrackId: "bseb_foundation" },
        { id: "c8_bseb", labelEn: "Class 8", labelHi: "कक्षा 8", classLevel: "8", board: "BSEB", goalCategory: "board", targetTrackId: "bseb_foundation" },
        { id: "c9_bseb", labelEn: "Class 9", labelHi: "कक्षा 9", classLevel: "9", board: "BSEB", goalCategory: "board", targetTrackId: "bseb_foundation" },
        { id: "c10_bseb", labelEn: "Class 10", labelHi: "कक्षा 10", classLevel: "10", board: "BSEB", goalCategory: "board", targetTrackId: "bseb_matric" },
        { id: "c11_bseb", labelEn: "Class 11", labelHi: "कक्षा 11", classLevel: "11", board: "BSEB", goalCategory: "board", targetTrackId: "bseb_science" },
        { id: "c12_bseb", labelEn: "Class 12", labelHi: "कक्षा 12", classLevel: "12", board: "BSEB", goalCategory: "board", targetTrackId: "bseb_science" },
        { id: "c12_bseb_arts", labelEn: "BSEB 12th Arts", labelHi: "BSEB 12वीं कला", classLevel: "12", board: "BSEB", goalCategory: "board", targetTrackId: "bseb_arts", stream: "arts" },
        { id: "c12_bseb_comm", labelEn: "BSEB 12th Commerce", labelHi: "BSEB 12वीं वाणिज्य", classLevel: "12", board: "BSEB", goalCategory: "board", targetTrackId: "bseb_commerce", stream: "commerce" }
      ]
    },
    {
      id: "class12_boards",
      titleEn: "Class 12 Science & Boards",
      titleHi: "कक्षा 12 विज्ञान व बोर्ड",
      icon: "📚",
      tintBg: "rgba(37, 99, 235, 0.10)",
      accentColor: "#2563eb",
      pills: [
        { id: "c12_bseb_sci", labelEn: "BSEB 12th", labelHi: "BSEB 12वीं", classLevel: "12", board: "BSEB", goalCategory: "board", targetTrackId: "bseb_science", stream: "pcmb" },
        { id: "c12_cbse_sci", labelEn: "CBSE 12th", labelHi: "CBSE 12वीं", classLevel: "12", board: "CBSE", goalCategory: "board", targetTrackId: "cbse_science", stream: "pcmb" },
        { id: "c12_bseb_arts", labelEn: "BSEB 12th Arts", labelHi: "BSEB 12वीं कला", classLevel: "12", board: "BSEB", goalCategory: "board", targetTrackId: "bseb_arts", stream: "arts" },
        { id: "c12_bseb_comm", labelEn: "BSEB 12th Commerce", labelHi: "BSEB 12वीं वाणिज्य", classLevel: "12", board: "BSEB", goalCategory: "board", targetTrackId: "bseb_commerce", stream: "commerce" },
        { id: "c12_cbse_arts", labelEn: "CBSE 12th Arts", labelHi: "CBSE 12वीं कला", classLevel: "12", board: "CBSE", goalCategory: "board", targetTrackId: "cbse_arts", stream: "arts" },
        { id: "c12_cbse_comm", labelEn: "CBSE 12th Commerce", labelHi: "CBSE 12वीं वाणिज्य", classLevel: "12", board: "CBSE", goalCategory: "board", targetTrackId: "cbse_commerce", stream: "commerce" },
        { id: "c12_pcm", labelEn: "PCM", labelHi: "PCM (गणित)", classLevel: "12", board: "BSEB", goalCategory: "board", targetTrackId: "bseb_science", stream: "pcm" },
        { id: "c12_pcb", labelEn: "PCB", labelHi: "PCB (जीव विज्ञान)", classLevel: "12", board: "BSEB", goalCategory: "board", targetTrackId: "bseb_science", stream: "pcb" }
      ]
    },
    {
      id: "neet_ug",
      titleEn: "NEET (Medical)",
      titleHi: "NEET UG (मेडिकल)",
      icon: "🧬",
      tintBg: "rgba(16, 185, 129, 0.10)",
      accentColor: "#059669",
      pills: [
        { id: "neet_11", labelEn: "Class 11", labelHi: "कक्षा 11", classLevel: "11", board: "CBSE", goalCategory: "competitive", targetTrackId: "neet_ug", stream: "pcb" },
        { id: "neet_12", labelEn: "Class 12", labelHi: "कक्षा 12", classLevel: "12", board: "CBSE", goalCategory: "competitive", targetTrackId: "neet_ug", stream: "pcb" },
        { id: "neet_drop", labelEn: "Dropper", labelHi: "ड्रॉपर / टारगेट", classLevel: "12", board: "BSEB", goalCategory: "competitive", targetTrackId: "neet_ug", stream: "pcb" }
      ]
    },
    {
      id: "iit_jee",
      titleEn: "IIT JEE (Main & Adv)",
      titleHi: "IIT JEE (मेन व एडवांस्ड)",
      icon: "⚛️",
      tintBg: "rgba(139, 92, 246, 0.10)",
      accentColor: "#7c3aed",
      pills: [
        { id: "jee_11", labelEn: "Class 11", labelHi: "कक्षा 11", classLevel: "11", board: "CBSE", goalCategory: "competitive", targetTrackId: "jee_main", stream: "pcm" },
        { id: "jee_12", labelEn: "Class 12", labelHi: "कक्षा 12", classLevel: "12", board: "CBSE", goalCategory: "competitive", targetTrackId: "jee_main", stream: "pcm" },
        { id: "jee_drop", labelEn: "Dropper", labelHi: "ड्रॉपर / टारगेट", classLevel: "12", board: "BSEB", goalCategory: "competitive", targetTrackId: "jee_main", stream: "pcm" }
      ]
    },
    {
      id: "class11_boards",
      titleEn: "Class 11 (CBSE & BSEB)",
      titleHi: "कक्षा 11 (CBSE व BSEB)",
      icon: "🧪",
      tintBg: "rgba(14, 165, 233, 0.10)",
      accentColor: "#0284c7",
      pills: [
        { id: "c11_cbse", labelEn: "CBSE Class 11", labelHi: "CBSE कक्षा 11", classLevel: "11", board: "CBSE", goalCategory: "board", targetTrackId: "cbse_science", stream: "pcmb" },
        { id: "c11_bseb", labelEn: "BSEB Class 11", labelHi: "BSEB कक्षा 11", classLevel: "11", board: "BSEB", goalCategory: "board", targetTrackId: "bseb_science", stream: "pcmb" }
      ]
    },
    {
      id: "iat_cuet",
      titleEn: "IAT / IISER & CUET UG",
      titleHi: "IAT / IISER व CUET UG",
      icon: "🎓",
      tintBg: "rgba(236, 72, 153, 0.10)",
      accentColor: "#db2777",
      pills: [
        { id: "iat_12", labelEn: "IAT / IISER", labelHi: "IAT / IISER", classLevel: "12", board: "CBSE", goalCategory: "competitive", targetTrackId: "iat_iiser", stream: "pcmb" },
        { id: "cuet_12", labelEn: "CUET UG", labelHi: "CUET UG", classLevel: "12", board: "CBSE", goalCategory: "competitive", targetTrackId: "cuet_ug", stream: "pcmb" }
      ]
    },
    {
      id: "paramedical_diploma",
      titleEn: "Paramedical & Diploma Entrance",
      titleHi: "पैरामेडिकल व डिप्लोमा प्रवेश",
      icon: "🏥",
      tintBg: "rgba(16, 185, 129, 0.10)",
      accentColor: "#059669",
      pills: [
        { id: "paramedical_bihar_12", labelEn: "Bihar Paramedical", labelHi: "बिहार पैरामेडिकल", classLevel: "12", board: "BSEB", goalCategory: "competitive", targetTrackId: "paramedical_bihar", stream: "pcmb" },
        { id: "diploma_entrance_12", labelEn: "Diploma Entrance (Polytechnic)", labelHi: "डिप्लोमा प्रवेश (पॉलिटेक्निक)", classLevel: "10", board: "BSEB", goalCategory: "competitive", targetTrackId: "diploma_entrance", stream: "pcm" }
      ]
    },
    {
      id: "under10_entrance",
      titleEn: "Navodaya & Sainik (Under-10)",
      titleHi: "नवोदय व सैनिक स्कूल",
      icon: "🏫",
      tintBg: "rgba(20, 184, 166, 0.10)",
      accentColor: "#0d9488",
      pills: [
        { id: "jnvst", labelEn: "Navodaya JNVST", labelHi: "नवोदय JNVST", classLevel: "6", board: "CBSE", goalCategory: "foundation", targetTrackId: "navodaya_jnvst" },
        { id: "sainik", labelEn: "Sainik School", labelHi: "सैनिक स्कूल", classLevel: "6", board: "CBSE", goalCategory: "foundation", targetTrackId: "sainik_school" },
        { id: "rms_cet", labelEn: "RMS CET", labelHi: "RMS CET", classLevel: "6", board: "CBSE", goalCategory: "foundation", targetTrackId: "rms_cet" },
        { id: "nmms", labelEn: "NMMS", labelHi: "NMMS छात्रवृत्ति", classLevel: "8", board: "BSEB", goalCategory: "foundation", targetTrackId: "nmms_scholarship" },
        { id: "simultala", labelEn: "Simultala", labelHi: "सिमुलतला", classLevel: "6", board: "BSEB", goalCategory: "foundation", targetTrackId: "simultala" }
      ]
    },
    {
      id: "olympiads_talent",
      titleEn: "Olympiads & Entrance",
      titleHi: "ओलंपियाड व प्रवेश परीक्षा",
      icon: "🏅",
      tintBg: "rgba(234, 179, 8, 0.12)",
      accentColor: "#ca8a04",
      pills: [
        { id: "jr_oly", labelEn: "Junior Olympiads", labelHi: "जूनियर ओलंपियाड", classLevel: "8", board: "CBSE", goalCategory: "foundation", targetTrackId: "junior_olympiads" },
        { id: "ioqm", labelEn: "IOQM / IMO", labelHi: "IOQM / IMO", classLevel: "10", board: "CBSE", goalCategory: "foundation", targetTrackId: "ioqm_imo" },
        { id: "amu", labelEn: "AMU Entrance", labelHi: "AMU प्रवेश", classLevel: "9", board: "CBSE", goalCategory: "foundation", targetTrackId: "amu_entrance" },
        { id: "jmi", labelEn: "JMI Entrance", labelHi: "JMI प्रवेश", classLevel: "9", board: "CBSE", goalCategory: "foundation", targetTrackId: "jmi_entrance" }
      ]
    }
  ];
  const ALL_COURSES_ACCORDION = [
    {
      id: "acc_boards",
      titleEn: "School Boards (Class 6 to 12)",
      titleHi: "स्कूल बोर्ड (कक्षा 6 से 12)",
      subtitleEn: "BSEB (Bihar Board), CBSE & NCERT Chapter-Wise Notes + Practice Bank",
      subtitleHi: "BSEB (बिहार बोर्ड), CBSE व NCERT अध्यायवार नोट्स + प्रैक्टिस बैंक",
      items: COURSE_CATEGORY_CARDS[0].pills.concat(COURSE_CATEGORY_CARDS[1].pills, COURSE_CATEGORY_CARDS[4].pills)
    },
    {
      id: "acc_competitive",
      titleEn: "Competitive Exams",
      titleHi: "प्रतियोगी परीक्षाएँ (NEET / JEE / IAT / CUET / Paramedical / Diploma)",
      subtitleEn: "NEET UG, IIT JEE Main & Adv, IAT / IISER, CUET UG, Bihar Paramedical, Diploma Entrance",
      subtitleHi: "NEET UG, IIT JEE मेन, IAT / IISER, CUET UG, बिहार पैरामेडिकल, डिप्लोमा प्रवेश",
      items: COURSE_CATEGORY_CARDS[2].pills.concat(COURSE_CATEGORY_CARDS[3].pills, COURSE_CATEGORY_CARDS[5].pills, COURSE_CATEGORY_CARDS[6].pills)
    },
    {
      id: "acc_under10",
      titleEn: "School Preparation & Foundation (Under-10)",
      titleHi: "फाउंडेशन व स्कूल प्रवेश परीक्षाएँ",
      subtitleEn: "Navodaya JNVST, Sainik School, RMS CET, NMMS, Simultala, AMU/JMI, Olympiads",
      subtitleHi: "नवोदय, सैनिक स्कूल, RMS, NMMS, सिमुलतला, AMU/JMI, ओलंपियाड",
      items: COURSE_CATEGORY_CARDS[6].pills.concat(COURSE_CATEGORY_CARDS[7].pills)
    },
    {
      id: "acc_medium",
      titleEn: "Language & Medium Tracks",
      titleHi: "भाषा व माध्यम (हिंदी / English / اردو)",
      subtitleEn: "Switch study medium or language track (Hindi / Urdu) for your current class",
      subtitleHi: "अपनी कक्षा के लिए हिंदी, English या उर्दू माध्यम चुनें",
      items: [
        { id: "med_hi", labelEn: "Hindi Medium", labelHi: "हिंदी माध्यम", classLevel: "", board: "BSEB", goalCategory: "board", targetTrackId: "", studyMedium: "hi", activeLanguageSubject: "hindi" },
        { id: "med_en", labelEn: "English Medium", labelHi: "English Medium", classLevel: "", board: "CBSE", goalCategory: "board", targetTrackId: "", studyMedium: "en", activeLanguageSubject: "hindi" },
        { id: "med_ur", labelEn: "Urdu Track (اردو)", labelHi: "उर्दू ट्रैक (اردو)", classLevel: "", board: "BSEB", goalCategory: "board", targetTrackId: "", studyMedium: "hi", activeLanguageSubject: "urdu" }
      ]
    }
  ];
  function renderCourseProfileChangerHtml(opts) {
    const { isEn, activeClassLevel, activeBoard, activeTrackId, activeStream, showAllCourses } = opts;
    const isPillActive = (p) => {
      if (p.studyMedium) return false;
      const sameClass = !p.classLevel || String(p.classLevel) === String(activeClassLevel);
      const sameBoard = !p.board || p.board === activeBoard;
      const sameTrack = !p.targetTrackId || p.targetTrackId === activeTrackId;
      const sameStream = !p.stream || p.stream === activeStream;
      return sameClass && sameBoard && sameTrack && sameStream;
    };
    return `
    <div class="course-changer-wrap">
      <div class="course-changer-head">
        <div>
          <div class="course-changer-title">🎯 ${esc(isEn ? "Exam Categories & Class Changer" : "परीक्षा श्रेणी व कक्षा चुनें")}</div>
          <div class="course-changer-sub">${esc(isEn ? "Pick your exact Class, Board, or Entrance Track to switch notes, mock tests & syllabus" : "अपनी कक्षा, बोर्ड या प्रवेश परीक्षा चुनें — नोट्स व टेस्ट तुरंत अपडेट होंगे")}</div>
        </div>
        <button type="button" class="btn btn-sm" data-course-toggle-all="1">
          ${showAllCourses ? isEn ? "Grid View" : "ग्रिड व्यू" : isEn ? "All Courses ▾" : "सभी कोर्स ▾"}
        </button>
      </div>
      ${showAllCourses ? `<div class="course-accordion-list">
              ${ALL_COURSES_ACCORDION.map(
      (grp, idx) => `
                  <details class="course-accordion-item" ${idx === 0 ? "open" : ""}>
                    <summary class="course-accordion-summary">
                      <div>
                        <div class="course-acc-title">${esc(isEn ? grp.titleEn : grp.titleHi)}</div>
                        <div class="course-acc-sub">${esc(isEn ? grp.subtitleEn : grp.subtitleHi)}</div>
                      </div>
                      <span class="course-acc-chev">▾</span>
                    </summary>
                    <div class="course-pill-row">
                      ${grp.items.map(
        (p) => `<button type="button" class="course-pill-btn ${isPillActive(p) ? "active" : ""}"
                            data-course-pick="${esc(p.id)}"
                            data-course-class="${esc(p.classLevel)}"
                            data-course-board="${esc(p.board)}"
                            data-course-goal="${esc(p.goalCategory)}"
                            data-course-track="${esc(p.targetTrackId)}"
                            data-course-stream="${esc(p.stream || "")}"
                            data-course-medium="${esc(p.studyMedium || "")}"
                            data-course-lang="${esc(p.activeLanguageSubject || "")}">
                            ${esc(isEn ? p.labelEn : p.labelHi)}
                          </button>`
      ).join("")}
                    </div>
                  </details>
                `
    ).join("")}
            </div>` : `<div class="course-cat-grid">
              ${COURSE_CATEGORY_CARDS.map(
      (cat) => `
                  <div class="course-cat-card" style="--cat-tint:${cat.tintBg};--cat-accent:${cat.accentColor};">
                    <div class="course-cat-top">
                      <div style="min-width:0;flex:1;">
                        <div class="course-cat-title">${esc(isEn ? cat.titleEn : cat.titleHi)}</div>
                        <div class="course-pill-row">
                          ${cat.pills.map(
        (p) => `<button type="button" class="course-pill-btn ${isPillActive(p) ? "active" : ""}"
                                data-course-pick="${esc(p.id)}"
                                data-course-class="${esc(p.classLevel)}"
                                data-course-board="${esc(p.board)}"
                                data-course-goal="${esc(p.goalCategory)}"
                                data-course-track="${esc(p.targetTrackId)}"
                                data-course-stream="${esc(p.stream || "")}">
                                ${esc(isEn ? p.labelEn : p.labelHi)}
                              </button>`
      ).join("")}
                        </div>
                      </div>
                      <div class="course-cat-ico" aria-hidden="true">${cat.icon}</div>
                    </div>
                  </div>
                `
    ).join("")}
            </div>`}
    </div>
  `;
  }
  const IN_APP_INFO_PAGES = [
    {
      id: "privacy",
      labelEn: "Privacy Policy",
      labelHi: "गोपनीयता नीति",
      icon: "🔒",
      bodyHtmlEn: `
      <h3>Privacy Policy — AbhyasOS</h3>
      <p>AbhyasOS is built as an offline-first study operating system. Your chapter progress, bookmarks, flashcards, and analytics stay safely on your device — no login is required for offline study.</p>
      <ul>
        <li><strong>Optional Cloud Account:</strong> When you choose to sign in with Google, Email, or Mobile OTP, only your name, email/phone, UID, and study profile are stored for vault sync.</li>
        <li><strong>Zero-PII Leaderboard:</strong> The public Topper Showcase displays only display name, district/state, accuracy %, and streak days — never email, phone, or private vault keys.</li>
        <li><strong>Zero Ads &amp; Minimal Permissions:</strong> Uses Firebase (Auth/Firestore/AppCheck) solely for sync and on-device OCR/PDF libraries. Camera/Gallery runs only when you capture a question or diagram.</li>
        <li><strong>Data Deletion:</strong> Delete your cloud account anytime from Account settings or email <a href="mailto:admin.abhyasos@gmail.com">admin.abhyasos@gmail.com</a>.</li>
      </ul>
    `,
      bodyHtmlHi: `
      <h3>गोपनीयता नीति — AbhyasOS</h3>
      <p>AbhyasOS एक ऑफ़लाइन-फ़र्स्ट स्टडी प्लेटफ़ॉर्म है। आपकी प्रगति, बुकमार्क और फ़्लैशकार्ड आपके डिवाइस पर सुरक्षित रहते हैं — ऑफ़लाइन पढ़ाई के लिए किसी खाते की आवश्यकता नहीं है।</p>
      <ul>
        <li><strong>वैकल्पिक क्लाउड खाता:</strong> साइन इन करने पर केवल नाम, ईमेल/फ़ोन, UID और चुना गया कोर्स/कक्षा क्लाउड सिंक के लिए सहेजा जाता है।</li>
        <li><strong>Zero-PII लीडरबोर्ड:</strong> पब्लिक टॉपर लीडरबोर्ड में केवल नाम, ज़िला/राज्य, प्रतिशत व स्ट्रीक दिखती है — ईमेल या फ़ोन नंबर कभी नहीं।</li>
        <li><strong>डेटा विलोपन:</strong> आप अकाउंट सेटिंग्स से या <a href="mailto:admin.abhyasos@gmail.com">admin.abhyasos@gmail.com</a> पर ईमेल करके डेटा हटा सकते हैं।</li>
      </ul>
    `
    },
    {
      id: "terms",
      labelEn: "Terms & Rules",
      labelHi: "नियम व शर्तें",
      icon: "📜",
      bodyHtmlEn: `
      <h3>Terms of Use &amp; Fair Study Rules</h3>
      <ul>
        <li><strong>Personal Study License:</strong> Notes, model papers, flashcards, and practice banks are intended strictly for individual exam preparation.</li>
        <li><strong>Independent Education Platform:</strong> AbhyasOS is not officially affiliated with BSEB, CBSE, NTA, or NCERT. Always verify exam schedules on official board portals.</li>
        <li><strong>Community Integrity:</strong> Automated scraping, spam, or leaderboard score manipulation is prohibited.</li>
      </ul>
    `,
      bodyHtmlHi: `
      <h3>उपयोग की शर्तें व नियम</h3>
      <ul>
        <li><strong>शैक्षणिक उपयोग:</strong> सभी नोट्स, मॉडल पेपर व टेस्ट केवल छात्रों की व्यक्तिगत तैयारी के लिए हैं।</li>
        <li><strong>स्वतंत्र प्लेटफ़ॉर्म:</strong> AbhyasOS किसी सरकारी बोर्ड (BSEB/CBSE/NTA/NCERT) से आधिकारिक रूप से संबद्ध नहीं है।</li>
        <li><strong>निष्पक्ष उपयोग:</strong> ऑटोमेटेड स्क्रैपिंग या लीडरबोर्ड स्कोर से छेड़छाड़ वर्जित है।</li>
      </ul>
    `
    },
    {
      id: "about",
      labelEn: "About Us",
      labelHi: "हमारे बारे में",
      icon: "ℹ️",
      bodyHtmlEn: `
      <h3>About AbhyasOS</h3>
      <p>AbhyasOS provides bilingual (Hindi, English, Urdu) NCERT &amp; State Board notes, timed CBT mock tests, 13-mode active-recall flashcards, and formula sheets for Class 6–12, NEET, JEE, IAT/IISER, CUET, and Foundation entrance exams.</p>
      <ul>
        <li><strong>56+ Subject Banks:</strong> Structured Class 6–12 notes and NCERT line-by-line practice sets.</li>
        <li><strong>Offline-First + Fast Sync:</strong> Instant offline study with optional multi-device cloud backup.</li>
      </ul>
    `,
      bodyHtmlHi: `
      <h3>AbhyasOS के बारे में</h3>
      <p>AbhyasOS कक्षा 6 से 12 (BSEB/CBSE), NEET, JEE, IAT/IISER, CUET और नवोदय/सैनिक स्कूल परीक्षाओं के लिए हिंदी, अंग्रेज़ी और उर्दू में ऑफ़लाइन नोट्स व CBT मॉक टेस्ट प्रदान करता है।</p>
    `
    },
    {
      id: "cookies",
      labelEn: "Storage & Free Access",
      labelHi: "स्टोरेज व निःशुल्क सेवा",
      icon: "🍪",
      bodyHtmlEn: `
      <h3>Essential Storage &amp; 100% Free Access</h3>
      <ul>
        <li><strong>Essential Local Storage Only:</strong> AbhyasOS stores only study progress, reading theme preferences, and active sign-in sessions locally — zero ad or cross-site tracking cookies.</li>
        <li><strong>Free &amp; Transparent:</strong> Core study materials carry no hidden fees or recurring surprise charges.</li>
        <li><strong>No Spam Emails:</strong> Account emails are used only when you request OTP verification or password recovery.</li>
      </ul>
    `,
      bodyHtmlHi: `
      <h3>आवश्यक स्टोरेज व निःशुल्क सेवा</h3>
      <ul>
        <li><strong>केवल आवश्यक स्टोरेज:</strong> अध्ययन प्रगति और थीम सहेजने के लिए केवल आवश्यक लोकल स्टोरेज का उपयोग होता है — कोई विज्ञापन ट्रैकिंग नहीं।</li>
        <li><strong>स्पष्ट व निःशुल्क:</strong> कोई छिपा शुल्क या अनावश्यक प्रचार ईमेल नहीं भेजे जाते।</li>
      </ul>
    `
    },
    {
      id: "contact",
      labelEn: "Support",
      labelHi: "संपर्क व सहायता",
      icon: "💬",
      bodyHtmlEn: `
      <h3>Support &amp; Publisher Details</h3>
      <p><strong>Publisher:</strong> AbhyasOS Education · Bihar, India</p>
      <p><strong>Email:</strong> <a href="mailto:admin.abhyasos@gmail.com">admin.abhyasos@gmail.com</a></p>
      <p>For syllabus corrections, account/data deletion requests, or technical help, email us or use Crash Diagnostics in Settings.</p>
    `,
      bodyHtmlHi: `
      <h3>संपर्क, प्रकाशक व सहायता</h3>
      <p><strong>प्रकाशक:</strong> AbhyasOS Education · बिहार, भारत</p>
      <p><strong>ईमेल:</strong> <a href="mailto:admin.abhyasos@gmail.com">admin.abhyasos@gmail.com</a></p>
      <p>नोट्स में सुधार, खाता हटाने या तकनीकी सहायता के लिए ईमेल करें या ऐप सेटिंग्स में मौजूद सहायता विकल्प का उपयोग करें।</p>
    `
    }
  ];
  function renderInfoPagesModalHtml(activePageId, isEn) {
    const active = IN_APP_INFO_PAGES.find((p) => p.id === activePageId) || IN_APP_INFO_PAGES[0];
    return `
    <div class="info-pages-tabs" role="tablist">
      ${IN_APP_INFO_PAGES.map(
      (pg) => `<button type="button" role="tab" class="info-page-tab ${pg.id === active.id ? "active" : ""}" data-info-page-tab="${pg.id}">
          ${pg.icon} ${esc(isEn ? pg.labelEn : pg.labelHi)}
        </button>`
    ).join("")}
    </div>
    <div class="info-page-body">
      ${isEn ? active.bodyHtmlEn : active.bodyHtmlHi}
    </div>
  `;
  }
  function renderCountdownCardHtml(opts) {
    const hasMultiYears = Array.isArray(opts.availYears) && opts.availYears.length > 1;
    const yearPillsHtml = hasMultiYears ? `<div class="countdown-year-pills" role="group" aria-label="${esc(opts.yearAriaLabel)}">${opts.availYears.map((yr) => `<button type="button" class="countdown-year-btn ${yr === opts.year ? "active" : ""}" data-cd-year="${yr}">${yr}</button>`).join("")}</div>` : "";
    if (!opts.activeSlot) {
      return `
      <section class="countdown-card">
        <div class="countdown-head">
          <div style="min-width:0;flex:1 1 200px;">
            <div class="countdown-kicker"><span>🎯 ${esc(opts.kickerText)}</span></div>
            <div class="countdown-sub">${esc(opts.useEn ? "Exam schedule not announced yet" : "परीक्षा कार्यक्रम अभी घोषित नहीं है")}</div>
          </div>
          ${yearPillsHtml}
        </div>
      </section>
    `;
    }
    const cdParts = computeExamCountdown(opts.activeSlot.examIso);
    const subLabel = opts.useEn ? opts.activeSlot.labelEn : opts.activeSlot.labelHi;
    const subDate = opts.useEn ? opts.activeSlot.dateEn || opts.activeSlot.dateLabelEn || "" : opts.activeSlot.dateHi || opts.activeSlot.dateLabelHi || "";
    const tp = subDate ? String(subDate).split("·").map((x) => x.trim()).filter(Boolean) : [];
    const sDate = tp[0] ? tp[0].replace(new RegExp(",?\\s*" + String(opts.year || "") + "\\b"), "").trim() : "";
    const tm = tp.slice(1).join(" · ");
    const sched = [sDate, tm].filter(Boolean).join(" · ");
    const hasPills = Array.isArray(opts.pills) && opts.pills.length > 0;
    const daysStr = opts.padDays ? String(cdParts.days).padStart(2, "0") : String(cdParts.days);
    return `
      <section class="countdown-card">
        <div class="countdown-head">
          <div style="min-width:0;flex:1 1 200px;">
            <div class="countdown-kicker"><span>🎯 ${esc(opts.kickerText)}</span>${sched ? ` <span class="cd-kicker-date">📅 ${esc(sched)}</span>` : ""}</div>
            ${!hasPills && subLabel ? `<div class="countdown-sub">${esc(subLabel)}</div>` : ""}
          </div>
          ${yearPillsHtml}
        </div>
        <div class="countdown-grid">
          <div class="countdown-box">
            <div class="countdown-val" id="${esc(opts.daysId)}">${daysStr}</div>
            <div class="countdown-lbl">${esc(opts.daysLabel)}</div>
          </div>
          <div class="countdown-box">
            <div class="countdown-val" id="${esc(opts.hoursId)}">${String(cdParts.hours).padStart(2, "0")}</div>
            <div class="countdown-lbl">${esc(opts.hoursLabel)}</div>
          </div>
          <div class="countdown-box">
            <div class="countdown-val" id="${esc(opts.minsId)}">${String(cdParts.mins).padStart(2, "0")}</div>
            <div class="countdown-lbl">${esc(opts.minsLabel)}</div>
          </div>
        </div>
        ${hasPills ? `<div class="countdown-pills">
          ${opts.pills.map(
      (item) => `
            <button type="button" class="countdown-pill ${item.subjectId === opts.selectedSubjectId ? "active" : ""}" data-cd-sub="${esc(item.subjectId)}">${esc(opts.useEn ? item.labelEn : item.labelHi)}</button>
          `
    ).join("")}
        </div>` : ""}
      </section>
    `;
  }
  function updateCountdownDom(examIso, daysId, hoursId, minsId, fallbackDaysId, fallbackHoursId, fallbackMinsId) {
    const p = computeExamCountdown(examIso);
    const dEl = document.getElementById(daysId) || (fallbackDaysId ? document.getElementById(fallbackDaysId) : null);
    const hEl = document.getElementById(hoursId) || (fallbackHoursId ? document.getElementById(fallbackHoursId) : null);
    const mEl = document.getElementById(minsId) || (fallbackMinsId ? document.getElementById(fallbackMinsId) : null);
    if (dEl) dEl.textContent = String(p.days);
    if (hEl) hEl.textContent = String(p.hours).padStart(2, "0");
    if (mEl) mEl.textContent = String(p.mins).padStart(2, "0");
  }
  function renderNoticeFeedCardHtml(item, kindLabel, useEn) {
    const safeUrl = sanitizeHttpUrl(item.url || "", "https://nta.ac.in/");
    const detailLine = useEn ? `Auto-fetched from the official ${kindLabel} portal${item.year ? " · Year " + item.year : ""}. Open the source PDF below for the complete official notice.` : `आधिकारिक ${kindLabel} portal से auto-fetched${item.year ? " · वर्ष " + item.year : ""}। पूरी आधिकारिक सूचना के लिए नीचे PDF खोलें।`;
    const sourceLabel = useEn ? "Source (Official PDF)" : "स्रोत (आधिकारिक PDF)";
    const badgeColor = kindLabel === "NEET" ? "#16a34a" : "#7c3aed";
    return `<article style="border:1px solid var(--border,#e2e8f0);border-radius:14px;padding:12px;margin:10px 0;background:#fff">
      <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between;font-size:11px;color:#64748b;font-weight:700">
        <span><span style="background:${badgeColor};color:#fff;border-radius:10px;padding:2px 8px">${esc(kindLabel)}</span> ${esc(item.source || kindLabel)}</span>
        <span>${item.year ? esc(String(item.year)) : ""}</span>
      </div>
      <div style="font-weight:800;font-size:14.5px;margin:6px 0 3px;color:#0f172a">${esc(item.title || "")}</div>
      <div style="font-size:13px;color:#334155;line-height:1.55">${esc(detailLine)}</div>
      <div style="border-top:1px dashed #cbd5e1;margin-top:9px;padding-top:8px;font-size:12px">
        📄 <strong>${sourceLabel}: ${esc(item.source || kindLabel)}</strong><br>
        <a href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer" style="color:#1d4ed8;word-break:break-all">${esc(safeUrl)}</a>
      </div>
    </article>`;
  }
  function renderBoardNoticeItemHtml(n2, useEn, isUnread = false) {
    const id = String(n2.id || "");
    const targetUrl = n2.pdfUrl || n2.url || "https://biharboardonline.bihar.gov.in/";
    const sourceHost = n2.officialSource || "biharboardonline.bihar.gov.in";
    const title = useEn ? n2.titleEn || n2.titleHi || n2.title || "" : n2.titleHi || n2.titleEn || n2.title || "";
    const summary = useEn ? n2.summaryEn || n2.summaryHi || "" : n2.summaryHi || n2.summaryEn || "";
    const newTag = isUnread ? ` · ${useEn ? "NEW" : "नया"}` : "";
    const openLbl = useEn ? "Official Portal / PDF" : "आधिकारिक पोर्टल / PDF";
    return `
    <article class="notice-item ${isUnread ? "unread" : ""}" data-notice-read="${esc(id)}">
      <div class="notice-meta">
        <span>${esc(n2.circularNo || "BSEB")} · ${esc(n2.category || "board")}${newTag}</span>
        <span class="tabular-nums">${esc(n2.issuedDate || "")}</span>
      </div>
      <div class="notice-title">${esc(title)}</div>
      ${summary ? `<div class="notice-summary">${esc(summary)}</div>` : ""}
      <div class="notice-actions-row">
        <span class="notice-source-text">${esc(sourceHost)}</span>
        <a href="${esc(sanitizeHttpUrl(targetUrl, "https://biharboardonline.bihar.gov.in/"))}" target="_blank" rel="noopener noreferrer" class="btn btn-sm notice-open-link" data-notice-open-id="${esc(id)}">🔗 ${openLbl}</a>
      </div>
    </article>
  `;
  }
  function renderNoticesFilterChipsHtml(chips, activeKey, useEn, dataAttr, activeClass = "active", baseClass = "notice-filter-btn") {
    return chips.map((c) => {
      const active = activeKey === c.key;
      const cls = active ? `${baseClass} ${activeClass}`.trim() : baseClass;
      return `<button type="button" role="tab" aria-selected="${active}" class="${cls}" ${dataAttr}="${esc(c.key)}">${esc(useEn ? c.en : c.hi)}${c.count ? esc(c.count) : ""}</button>`;
    }).join("");
  }
  const STOP_WORDS = /* @__PURE__ */ new Set([
    "the",
    "and",
    "for",
    "with",
    "from",
    "into",
    "that",
    "this",
    "their",
    "about",
    "between",
    "based",
    "basic",
    "part",
    "unit",
    "chapter",
    "ncert",
    "bseb",
    "class",
    "एवं",
    "और",
    "के",
    "का",
    "की",
    "में",
    "पर",
    "से",
    "को",
    "द्वारा",
    "एक",
    "तथा",
    "व"
  ]);
  function getChapterNcertTopics(taxonomy, subjectId, chapterId, chapterObj) {
    if (chapterObj && Array.isArray(chapterObj.ncertTopics) && chapterObj.ncertTopics.length > 0) {
      return chapterObj.ncertTopics;
    }
    const fromMap = taxonomy?.[subjectId]?.[String(chapterId)];
    if (Array.isArray(fromMap) && fromMap.length > 0) {
      return fromMap;
    }
    if (chapterObj) {
      const groups = chapterObj.keyPointGroupsEn?.length ? chapterObj.keyPointGroupsEn : chapterObj.keyPointGroups || [];
      if (groups.length > 0) {
        return groups.slice(0, 6).map((g, idx) => ({
          id: `${subjectId}-${chapterId}-t${idx + 1}`,
          code: `${chapterId}.${idx + 1}`,
          titleEn: g.heading,
          titleHi: chapterObj.keyPointGroups?.[idx]?.heading || g.heading,
          subTopics: []
        }));
      }
    }
    return [];
  }
  function tokenizeTopicText(raw) {
    return String(raw || "").toLowerCase().replace(/[()[\]{}.,;:!?—–\-/'"+=<>•·|]/g, " ").split(/\s+/).map((w) => w.trim()).filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
  }
  function getFlatNcertSubTopics(taxonomy, subjectId, chapterId, useEn, chapterObj) {
    const topics = getChapterNcertTopics(taxonomy, subjectId, chapterId, chapterObj);
    const out = [];
    topics.forEach((t) => {
      const subs = Array.isArray(t.subTopics) ? t.subTopics : [];
      if (subs.length > 0) {
        subs.forEach((st) => {
          const display = useEn ? st.titleEn : st.titleHi || st.titleEn;
          out.push({
            id: st.id,
            code: st.code,
            parentCode: t.code,
            titleEn: st.titleEn,
            titleHi: st.titleHi,
            label: `${st.code} ${display}`,
            chapterId,
            subjectId
          });
        });
      } else {
        const display = useEn ? t.titleEn : t.titleHi || t.titleEn;
        out.push({
          id: t.id,
          code: t.code,
          parentCode: t.code,
          titleEn: t.titleEn,
          titleHi: t.titleHi,
          label: `${t.code} ${display}`,
          chapterId,
          subjectId
        });
      }
    });
    return out;
  }
  function matchExactNcertSubTopic(taxonomy, subjectId, chapterId, questionText, useEn, chapterObj) {
    const candidates = getFlatNcertSubTopics(taxonomy, subjectId, chapterId, useEn, chapterObj);
    if (candidates.length === 0) return null;
    const hay = String(questionText || "").toLowerCase();
    if (!hay.trim()) return candidates[0];
    const parentTopics = getChapterNcertTopics(taxonomy, subjectId, chapterId, chapterObj);
    const parentTextByCode = /* @__PURE__ */ new Map();
    parentTopics.forEach((t) => parentTextByCode.set(t.code, `${t.titleEn} ${t.titleHi}`.toLowerCase()));
    let best = candidates[0];
    let bestScore = -1;
    for (const cand of candidates) {
      let score = 0;
      const subTokens = tokenizeTopicText(`${cand.titleEn} ${cand.titleHi}`);
      const parentTokens = tokenizeTopicText(parentTextByCode.get(cand.parentCode) || "");
      for (const w of subTokens) {
        if (hay.includes(w)) score += w.length >= 6 ? 4 : 2;
      }
      for (const pw of parentTokens) {
        if (hay.includes(pw)) score += 1;
      }
      if (score > bestScore) {
        bestScore = score;
        best = cand;
      }
    }
    return best;
  }
  function defaultChapterDisplayTitle(chapter, useEn) {
    if (!chapter) return "";
    return (useEn ? chapter.titleEnglish || chapter.titleHindi : chapter.titleHindi) || "";
  }
  function formatSubTopicLabel(code, display, includeCode) {
    const cleanDisplay = String(display || "").trim();
    if (!includeCode || !code) return cleanDisplay;
    if (cleanDisplay.startsWith(`${code} `) || cleanDisplay === code) return cleanDisplay;
    return `${code} ${cleanDisplay}`.trim();
  }
  function getChapterTopicListShared(chapter, useEn, topicTaxonomy, subjectId, deps = {}, options = {}) {
    if (!chapter) return [];
    const includeCode = options.includeCode !== false;
    const sanitizeHeadings = Boolean(options.sanitizeHeadings);
    const effectiveChapter = options.ncertTopicsOverride && options.ncertTopicsOverride.length > 0 && !chapter.ncertTopics?.length ? { ...chapter, ncertTopics: options.ncertTopicsOverride } : chapter;
    const flatSubs = getFlatNcertSubTopics(topicTaxonomy, subjectId, effectiveChapter.id, useEn, effectiveChapter);
    if (flatSubs.length > 0) {
      return flatSubs.map((st) => {
        const display = useEn ? st.titleEn : st.titleHi || st.titleEn;
        return includeCode ? st.label.trim() : String(display || "").trim();
      });
    }
    const seen = /* @__PURE__ */ new Set();
    const out = [];
    const pushTopic = (raw) => {
      const rawStr = String(raw || "");
      if (sanitizeHeadings) {
        const cleanBase = deps.sanitizeMathText ? deps.sanitizeMathText(rawStr, false) : rawStr;
        const clean2 = cleanBase.replace(/^\d+[\.)]\s*/, "").trim();
        if (!clean2 || clean2.length < 3) return;
        const short = clean2.length > 64 ? `${clean2.slice(0, 61)}…` : clean2;
        const key2 = short.toLowerCase();
        if (seen.has(key2)) return;
        seen.add(key2);
        out.push(short);
        return;
      }
      const clean = rawStr.trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      out.push(clean);
    };
    const ncertTopics = getChapterNcertTopics(topicTaxonomy, subjectId, effectiveChapter.id, effectiveChapter);
    if (ncertTopics.length > 0) {
      ncertTopics.forEach((t) => {
        const display = useEn ? t.titleEn : t.titleHi || t.titleEn;
        pushTopic(formatSubTopicLabel(t.code, display, includeCode));
      });
      if (out.length > 0) return out;
    }
    const groups = useEn && Array.isArray(effectiveChapter.keyPointGroupsEn) && effectiveChapter.keyPointGroupsEn.length ? effectiveChapter.keyPointGroupsEn : effectiveChapter.keyPointGroups || [];
    groups.forEach((g) => pushTopic(g?.heading));
    if (out.length === 0) {
      const fallbackTitle = deps.chapterDisplayTitle ? deps.chapterDisplayTitle(effectiveChapter, useEn) : defaultChapterDisplayTitle(effectiveChapter, useEn);
      pushTopic(fallbackTitle);
    }
    return out;
  }
  function inferTopicForTextShared(chapter, text, useEn, ctx, deps = {}, options = {}) {
    const includeCode = options.includeCode !== false;
    const fallbackIdx = typeof ctx.fallbackIdx === "number" ? ctx.fallbackIdx : 0;
    const effectiveChapter = chapter && ctx.ncertTopicsOverride && ctx.ncertTopicsOverride.length > 0 && !chapter.ncertTopics?.length ? { ...chapter, ncertTopics: ctx.ncertTopicsOverride } : chapter;
    if (effectiveChapter) {
      const matched = matchExactNcertSubTopic(
        ctx.topicTaxonomy,
        ctx.subjectId,
        effectiveChapter.id,
        text,
        useEn,
        effectiveChapter
      );
      if (matched) {
        const display = useEn ? matched.titleEn : matched.titleHi || matched.titleEn;
        return includeCode ? matched.label.trim() : String(display || "").trim();
      }
    }
    const topics = getChapterTopicListShared(effectiveChapter, useEn, ctx.topicTaxonomy, ctx.subjectId, deps, {
      ...options,
      ncertTopicsOverride: ctx.ncertTopicsOverride
    });
    if (!topics.length) {
      const fallbackTitle = effectiveChapter ? deps.chapterDisplayTitle ? deps.chapterDisplayTitle(effectiveChapter, useEn) : defaultChapterDisplayTitle(effectiveChapter, useEn) : "";
      return fallbackTitle || options.emptyFallback || "";
    }
    return topics[fallbackIdx % topics.length];
  }
  function normalizePrefetchPath(raw) {
    return String(raw || "").trim().replace(/^\.\//, "").replace(/^notes_data\//, "").replace(/^\/+/, "");
  }
  function buildOtaSizeMap(otaManifest) {
    const sizes = /* @__PURE__ */ new Map();
    if (!otaManifest) return sizes;
    const bundles = otaManifest.bundles;
    if (Array.isArray(bundles)) {
      for (const bundle of bundles) {
        for (const item of bundle?.files || []) {
          if (!item || typeof item.path !== "string") continue;
          const norm = normalizePrefetchPath(item.path);
          const sz = Number(item.bytes || item.size || 0);
          if (norm && sz > 0) sizes.set(norm, sz);
        }
      }
      return sizes;
    }
    const list = Array.isArray(otaManifest) ? otaManifest : Array.isArray(otaManifest.files) ? otaManifest.files : null;
    if (list) {
      for (const item of list) {
        if (!item || typeof item.path !== "string") continue;
        const norm = normalizePrefetchPath(item.path);
        const sz = Number(item.size || 0);
        if (norm && sz > 0) sizes.set(norm, sz);
      }
      return sizes;
    }
    for (const [k, v] of Object.entries(otaManifest)) {
      if (!v || typeof v !== "object") continue;
      const norm = normalizePrefetchPath(k);
      const sz = Number(v.size || 0);
      if (norm && sz > 0) sizes.set(norm, sz);
    }
    return sizes;
  }
  function buildContentPrefetchPlan(params) {
    const seen = /* @__PURE__ */ new Set();
    const files = [];
    const pushFile = (raw) => {
      const norm = normalizePrefetchPath(raw);
      if (!norm || seen.has(norm)) return;
      seen.add(norm);
      files.push(norm);
    };
    const enabledSet = /* @__PURE__ */ new Set();
    if (params.enabledSubjectIds) {
      for (const id of params.enabledSubjectIds) {
        const clean = String(id || "").trim().toLowerCase();
        if (clean) enabledSet.add(clean);
      }
    }
    const filterByEnabled = enabledSet.size > 0;
    pushFile("topic_taxonomy.json");
    pushFile("model_papers/index.json");
    if (Array.isArray(params.modelPapersIndex)) {
      for (const mp of params.modelPapersIndex) {
        const mpId = String(mp?.id || "").trim();
        const subId = String(mp?.subjectId || "").trim().toLowerCase();
        if (!mpId) continue;
        if (filterByEnabled && subId && !enabledSet.has(subId)) continue;
        pushFile(`model_papers/${mpId}.json`);
      }
    }
    const subjects = Array.isArray(params.subjectsIndex) ? params.subjectsIndex : [];
    for (const sub of subjects) {
      const sid = String(sub?.id || sub?.i || "").trim();
      if (!sid) continue;
      if (filterByEnabled && !enabledSet.has(sid.toLowerCase())) continue;
      pushFile(`practice_bank/${sid}.json`);
      const chapters = Array.isArray(sub.c) ? sub.c : Array.isArray(sub.chapterSummaries) ? sub.chapterSummaries : Array.isArray(sub.chapters) ? sub.chapters : [];
      for (const ch of chapters) {
        const chFile = String(ch?.f || ch?.file || "").trim();
        if (chFile) pushFile(chFile);
      }
    }
    const sizeMap = buildOtaSizeMap(params.otaManifest);
    let estimatedBytes = 0;
    let knownSizeCount = 0;
    for (const f of files) {
      const sz = sizeMap.get(f) || 0;
      if (sz > 0) {
        estimatedBytes += sz;
        knownSizeCount += 1;
      }
    }
    return {
      files,
      totalFiles: files.length,
      estimatedBytes,
      knownSizeCount
    };
  }
  const PROFILE_CLASSES = ["6", "7", "8", "9", "10", "11", "12"];
  const PROFILE_BOARDS = ["BSEB", "CBSE", "ICSE", "State Board"];
  const COMPETITION_TRACK_IDS = new Set(
    ABHYAS_TRACKS.filter(
      (t) => t.category === "top_level_under10" || t.category === "foundation_6_10" || t.category === "competitive_entrances"
    ).map((t) => t.id)
  );
  function normalizeProfileClassLevel(raw) {
    const s = String(raw ?? "12").trim().replace(/th$/i, "");
    if (s === "6" || s === "7" || s === "8" || s === "9" || s === "10" || s === "11" || s === "12") {
      return s;
    }
    return "12";
  }
  function normalizeProfileBoard(raw) {
    const s = String(raw ?? "BSEB").trim().toUpperCase();
    if (s === "CBSE") return "CBSE";
    if (s === "ICSE") return "ICSE";
    if (s === "STATE BOARD" || s === "STATE") return "State Board";
    if (s === "NCERT") return "CBSE";
    return "BSEB";
  }
  function normalizeProfileGoalCategory(raw) {
    const s = String(raw ?? "board").trim().toLowerCase();
    if (s === "entrance" || s === "top_level_under10" || s === "foundation_6_10") return "entrance";
    if (s === "competitive" || s === "competitive_entrances") return "competitive";
    return "board";
  }
  function normalizeProfileStream(raw) {
    const s = String(raw ?? "pcmb").trim().toLowerCase();
    if (s === "pcm" || s === "pcb" || s === "pcmb" || s === "custom") return s;
    return "pcmb";
  }
  function baseSubjectOfId(subjectId) {
    const m = String(subjectId || "").match(
      /^(physics|chemistry|mathematics|biology|english|hindi|urdu|socialscience|sanskrit)(10|[6-9]|(cb|bseb)?11)$/
    );
    return m ? m[1] : String(subjectId || "");
  }
  function classBoardSuffix(classLevel, board) {
    const lvl = normalizeProfileClassLevel(classLevel);
    if (lvl === "6" || lvl === "7" || lvl === "8" || lvl === "9" || lvl === "10") return lvl;
    if (lvl === "11") {
      return normalizeProfileBoard(board) === "BSEB" ? "bseb11" : "cb11";
    }
    return "";
  }
  function mapSubjectsToClassBoard(subjectIds, classLevel, board) {
    const sfx = classBoardSuffix(classLevel, board);
    const out = [];
    const seen = /* @__PURE__ */ new Set();
    for (const rawId of subjectIds) {
      const base = baseSubjectOfId(rawId);
      if (!base) continue;
      const mapped = `${base}${sfx}`;
      if (!seen.has(mapped)) {
        seen.add(mapped);
        out.push(mapped);
      }
    }
    return out;
  }
  function resolveSubjectsForStream(options) {
    const lang = options.activeLanguage === "urdu" ? "urdu" : "hindi";
    if (options.stream === "custom" && Array.isArray(options.customSubjects) && options.customSubjects.length > 0) {
      return mapSubjectsToClassBoard(options.customSubjects, options.classLevel, options.board);
    }
    const baseList = options.stream === "pcm" ? ["physics", "chemistry", "mathematics", "english", lang] : options.stream === "pcb" ? ["biology", "physics", "chemistry", "english", lang] : ["biology", "physics", "chemistry", "mathematics", "english", lang];
    return mapSubjectsToClassBoard(baseList, options.classLevel, options.board);
  }
  function getTracksForProfile(goalCategory, classLevel, board) {
    if (goalCategory === "entrance") {
      return ABHYAS_TRACKS.filter(
        (t) => t.category === "top_level_under10" || t.category === "foundation_6_10"
      );
    }
    if (goalCategory === "competitive") {
      return ABHYAS_TRACKS.filter((t) => t.category === "competitive_entrances");
    }
    const prioritizedCategories = Number(classLevel) <= 9 ? ["foundation_6_10", "boards_10_12"] : ["boards_10_12", "competitive_entrances"];
    const list = ABHYAS_TRACKS.filter((t) => prioritizedCategories.includes(t.category));
    const boardNeedle = board.toLowerCase();
    return [...list].sort((a, b) => {
      const aMatch = a.id.includes(boardNeedle) || a.name.toLowerCase().includes(boardNeedle) ? 0 : 1;
      const bMatch = b.id.includes(boardNeedle) || b.name.toLowerCase().includes(boardNeedle) ? 0 : 1;
      return aMatch - bMatch;
    });
  }
  function pickDefaultTrackForProfile(goalCategory, board, classLevel) {
    if (goalCategory === "entrance") {
      return Number(classLevel) >= 8 ? "junior_olympiads" : "navodaya_jnvst";
    }
    if (goalCategory === "competitive") {
      return "neet_ug";
    }
    if (board === "CBSE") return "cbse_science";
    if (board === "ICSE") return "icse_science";
    if (board === "State Board") return "state_boards_science";
    return "bseb_science";
  }
  function isOfficialNoticeAutofetchEligible(profile) {
    const cls = normalizeProfileClassLevel(profile.classLevel);
    if (cls === "9" || cls === "10" || cls === "11" || cls === "12") {
      return true;
    }
    const goal = normalizeProfileGoalCategory(profile.goalCategory);
    if (goal === "competitive" || goal === "entrance") {
      return true;
    }
    const tid = String(profile.targetTrackId || "").trim();
    if (tid && COMPETITION_TRACK_IDS.has(tid)) {
      return true;
    }
    return false;
  }
  function resolveFeatureRestrictionScopes(profile) {
    const cls = normalizeProfileClassLevel(profile.classLevel);
    const board = normalizeProfileBoard(profile.board);
    const goal = normalizeProfileGoalCategory(profile.goalCategory);
    const tid = String(profile.targetTrackId || "").trim();
    const scopes = [`class_${cls}`];
    if (board === "BSEB") scopes.push("board_bseb");
    else if (board === "CBSE") scopes.push("board_cbse");
    else if (board === "ICSE") scopes.push("board_icse");
    else scopes.push("board_state");
    const trackMeta = ABHYAS_TRACKS.find((t) => t.id === tid);
    if (goal === "entrance" || trackMeta?.category === "top_level_under10" || trackMeta?.category === "foundation_6_10") {
      scopes.push("comp_under10");
    }
    if (goal === "competitive" || trackMeta?.category === "competitive_entrances") {
      scopes.push("comp_senior");
    }
    return scopes;
  }
  const APP_FEATURES_CATALOG = [
    { id: "notes_reader", icon: "📖", labelEn: "Notes Reader & NCERT Topics", labelHi: "नोट्स रीडर व NCERT टॉपिक", group: "study" },
    { id: "ebooks_pdf", icon: "📚", labelEn: "Official E-Books & PDF Viewer", labelHi: "आधिकारिक ई-बुक व PDF व्यूअर", group: "study" },
    { id: "ebook_download", icon: "⬇️", labelEn: "Official E-Book Offline Download", labelHi: "ई-बुक ऑफ़लाइन डाउनलोड", group: "study" },
    { id: "print_export", icon: "🖨️", labelEn: "A4 Print & PDF Export Studio", labelHi: "प्रिंट व PDF एक्सपोर्ट स्टूडियो", group: "tools" },
    { id: "quick_pdf_export", icon: "📥", labelEn: "Quick Reader PDF Download", labelHi: "क्विक रीडर PDF डाउनलोड", group: "tools" },
    { id: "revision_flashcards", icon: "⚡", labelEn: "Quick Revision & Flashcards", labelHi: "क्विक रिवीज़न व फ़्लैशकार्ड", group: "study" },
    { id: "diagram_lab", icon: "🔬", labelEn: "Interactive Diagram Lab", labelHi: "इंटरैक्टिव डायग्राम लैब", group: "study" },
    { id: "formula_sheet", icon: "📐", labelEn: "Formula Pocket Sheet", labelHi: "फ़ॉर्मूला पॉकेट शीट", group: "study" },
    { id: "practice_tests", icon: "📝", labelEn: "Chapter MCQ, Sprint & Builder", labelHi: "अध्याय MCQ, स्प्रिंट व बिल्डर", group: "practice" },
    { id: "cbt_model_papers", icon: "🖥️", labelEn: "Full CBT Mock & Model Papers", labelHi: "पूर्ण CBT मॉक व मॉडल पेपर", group: "practice" },
    { id: "live_mega_test", icon: "🔴", labelEn: "Simultaneous Live Mega Tests", labelHi: "लाइव मेगा टेस्ट", group: "practice" },
    { id: "exam_packs", icon: "🏅", labelEn: "Competition / Under-10 Exam Packs", labelHi: "प्रतियोगी / अंडर-10 परीक्षा पैक", group: "practice" },
    { id: "ocr_tools", icon: "📷", labelEn: "Camera / Gallery / Screen-Crop OCR", labelHi: "कैमरा / गैलरी / स्क्रीन-क्रॉप OCR", group: "tools" },
    { id: "official_notices", icon: "🔔", labelEn: "Official Notices Auto-Fetch", labelHi: "आधिकारिक सूचना ऑटो-फ़ेच", group: "community" },
    { id: "leaderboard", icon: "🏆", labelEn: "District & All-India Leaderboard", labelHi: "ज़िला व ऑल-इंडिया लीडरबोर्ड", group: "community" },
    { id: "voice_tts", icon: "🔊", labelEn: "Read Aloud / Audio Revision", labelHi: "ऑडियो रिवीज़न (TTS)", group: "tools" },
    { id: "bookmarks_notes", icon: "🔖", labelEn: "Bookmarks, Pinned & Snap Cards", labelHi: "बुकमार्क, पिन व स्नैप कार्ड", group: "tools" },
    { id: "theme_picker", icon: "🎨", labelEn: "Theme & Accent Picker", labelHi: "थीम व एक्सेंट चयनकर्ता", group: "tools" }
  ];
  const FEATURE_CONTROL_SCOPES = [
    { id: "class_6", labelEn: "Class 6", labelHi: "कक्षा 6", group: "class" },
    { id: "class_7", labelEn: "Class 7", labelHi: "कक्षा 7", group: "class" },
    { id: "class_8", labelEn: "Class 8", labelHi: "कक्षा 8", group: "class" },
    { id: "class_9", labelEn: "Class 9", labelHi: "कक्षा 9", group: "class" },
    { id: "class_10", labelEn: "Class 10", labelHi: "कक्षा 10", group: "class" },
    { id: "class_11", labelEn: "Class 11", labelHi: "कक्षा 11", group: "class" },
    { id: "class_12", labelEn: "Class 12", labelHi: "कक्षा 12", group: "class" },
    { id: "board_cbse", labelEn: "CBSE Board", labelHi: "CBSE बोर्ड", group: "board" },
    { id: "board_bseb", labelEn: "BSEB Board", labelHi: "BSEB बोर्ड", group: "board" },
    { id: "board_icse", labelEn: "ICSE Board", labelHi: "ICSE बोर्ड", group: "board" },
    { id: "board_state", labelEn: "State Board", labelHi: "राज्य बोर्ड", group: "board" },
    { id: "comp_under10", labelEn: "Competition: Under-10 / School Entrances", labelHi: "प्रतियोगी: अंडर-10 प्रवेश परीक्षाएँ", group: "competition" },
    { id: "comp_senior", labelEn: "Competition: NEET / JEE / IAT / Olympiad", labelHi: "प्रतियोगी: NEET / JEE / IAT / ओलंपियाड", group: "competition" }
  ];
  const DEFAULT_FEATURE_CONTROLS = {
    version: 1,
    updatedAtIso: "",
    restrictionMessageEn: "This feature is currently restricted for your selected Class / Competition level by Admin.",
    restrictionMessageHi: "यह फ़ीचर अभी एडमिन द्वारा आपकी चयनित कक्षा / प्रतियोगी स्तर के लिए प्रतिबंधित है।",
    allowedThemes: [],
    scopes: {}
  };
  function checkFeatureEnabledForProfile(featureId, profile, cfg) {
    const scopes = resolveFeatureRestrictionScopes(profile);
    const scopeMap = cfg?.scopes || {};
    for (const scopeId of scopes) {
      const map = scopeMap[scopeId];
      if (map && map[featureId] === false) {
        return { enabled: false, restrictedByScope: scopeId };
      }
    }
    return { enabled: true, restrictedByScope: null };
  }
  const KNOWN_THEME_IDS = [
    "system",
    ...THEME_PRESETS.map((p) => p.id)
  ];
  const KNOWN_THEME_ID_SET = new Set(KNOWN_THEME_IDS);
  function sanitizeAllowedThemesList(raw) {
    if (!Array.isArray(raw)) return [];
    const seen = /* @__PURE__ */ new Set();
    const out = [];
    for (const item of raw) {
      if (typeof item !== "string") continue;
      const clean = item.trim();
      if (!KNOWN_THEME_ID_SET.has(clean) || seen.has(clean)) continue;
      seen.add(clean);
      out.push(clean);
      if (out.length >= 16) break;
    }
    return out;
  }
  const VALID_FEATURE_IDS = new Set(APP_FEATURES_CATALOG.map((f) => f.id));
  function isKnownFeatureId(id) {
    return VALID_FEATURE_IDS.has(id);
  }
  function sanitizeFeatureGrantsMap(raw) {
    const out = {};
    if (!raw || typeof raw !== "object") return out;
    for (const [k, v] of Object.entries(raw)) {
      if (!isKnownFeatureId(k) || !v || typeof v !== "object") continue;
      const obj = v;
      if (typeof obj.enabled !== "boolean") continue;
      const rec = {
        featureId: k,
        enabled: obj.enabled
      };
      if (typeof obj.grantedBy === "string" && obj.grantedBy.trim()) {
        rec.grantedBy = obj.grantedBy.trim().slice(0, 128);
      }
      if (typeof obj.grantedAtIso === "string" && obj.grantedAtIso.trim()) {
        rec.grantedAtIso = obj.grantedAtIso.trim().slice(0, 48);
      }
      if (typeof obj.note === "string" && obj.note.trim()) {
        rec.note = obj.note.trim().slice(0, 120);
      }
      out[k] = rec;
    }
    return out;
  }
  function resolveFeatureAccess(featureId, ctx) {
    if (ctx.role === "admin" && !ctx.viewAsRole) {
      return true;
    }
    const grant = ctx.grants?.[featureId];
    if (grant && typeof grant.enabled === "boolean") {
      return grant.enabled;
    }
    return checkFeatureEnabledForProfile(featureId, ctx.profileScope, ctx.controls).enabled;
  }
  function resolveAllowedThemes(ctx) {
    const pickerAllowed = resolveFeatureAccess("theme_picker", ctx);
    if (!pickerAllowed) {
      return {
        pickerAllowed: false,
        allowedThemes: [],
        defaultTheme: "abhyas-dark"
      };
    }
    if (ctx.role === "admin" && !ctx.viewAsRole) {
      return {
        pickerAllowed: true,
        allowedThemes: [...KNOWN_THEME_IDS],
        defaultTheme: "abhyas-dark"
      };
    }
    const scopeMap = ctx.controls?.scopes || {};
    const scopes = resolveFeatureRestrictionScopes(ctx.profileScope);
    let chosen = null;
    let hadConfiguredList = false;
    for (const scopeId of scopes) {
      const rawScopeThemes = scopeMap[scopeId]?.allowedThemes;
      if (Array.isArray(rawScopeThemes) && rawScopeThemes.length > 0) {
        hadConfiguredList = true;
        const valid = sanitizeAllowedThemesList(rawScopeThemes);
        if (valid.length > 0) {
          chosen = valid;
          break;
        }
      }
    }
    if (!chosen) {
      const rawGlobal = ctx.controls?.allowedThemes;
      if (Array.isArray(rawGlobal) && rawGlobal.length > 0) {
        hadConfiguredList = true;
        chosen = sanitizeAllowedThemesList(rawGlobal);
      }
    }
    let allowedThemes;
    if (!hadConfiguredList) {
      allowedThemes = [...KNOWN_THEME_IDS];
    } else if (!chosen || chosen.length === 0) {
      allowedThemes = ["abhyas-dark"];
    } else {
      allowedThemes = chosen;
    }
    const defaultTheme = allowedThemes.includes("abhyas-dark") ? "abhyas-dark" : allowedThemes.find((t) => t !== "system") || allowedThemes[0] || "abhyas-dark";
    return {
      pickerAllowed: true,
      allowedThemes,
      defaultTheme
    };
  }
  const CLASS6_SUBJECT_IDS = ["physics6", "chemistry6", "mathematics6", "biology6", "english6", "hindi6", "urdu6", "socialscience6", "sanskrit6"];
  const CLASS7_SUBJECT_IDS = ["physics7", "chemistry7", "mathematics7", "biology7", "english7", "hindi7", "urdu7", "socialscience7", "sanskrit7"];
  const CLASS8_SUBJECT_IDS = ["physics8", "chemistry8", "mathematics8", "biology8", "english8", "hindi8", "urdu8", "socialscience8", "sanskrit8"];
  const CLASS9_SUBJECT_IDS = ["physics9", "chemistry9", "mathematics9", "biology9", "english9", "hindi9", "urdu9", "socialscience9", "sanskrit9"];
  const CLASS10_SUBJECT_IDS = ["physics10", "chemistry10", "mathematics10", "biology10", "english10", "hindi10", "urdu10", "socialscience10", "sanskrit10"];
  const CLASS11_CBSE_IDS = ["physicscb11", "chemistrycb11", "mathematicscb11", "biologycb11", "englishcb11", "hindicb11", "urducb11"];
  const CLASS11_BSEB_IDS = ["physicsbseb11", "chemistrybseb11", "mathematicsbseb11", "biologybseb11", "englishbseb11", "hindibseb11", "urdubseb11"];
  const LEGACY_CLASS11_IDS = ["physics11", "chemistry11", "mathematics11", "biology11", "english11", "hindi11", "urdu11"];
  const CLASS12_CBSE_IDS = ["physicscb12", "chemistrycb12", "mathematicscb12", "biologycb12", "hindicb12", "englishcb12", "urducb12", "accountancycb12", "businessstudiescb12", "geographycb12", "psychologycb12", "sociologycb12", "historycb12", "politicalsciencecb12", "economicscb12"];
  const HUMANITIES11_IDS = ["history11", "politicalscience11", "economics11"];
  const HUMANITIES12_IDS = ["history12", "politicalscience12", "economics12"];
  const CLASS11_SUBJECT_IDS = [...CLASS11_CBSE_IDS, ...CLASS11_BSEB_IDS, ...LEGACY_CLASS11_IDS, ...HUMANITIES11_IDS];
  [
    "physics",
    "chemistry",
    "mathematics",
    "biology",
    "english",
    "hindi",
    "urdu",
    ...CLASS6_SUBJECT_IDS,
    ...CLASS7_SUBJECT_IDS,
    ...CLASS8_SUBJECT_IDS,
    ...CLASS9_SUBJECT_IDS,
    ...CLASS10_SUBJECT_IDS,
    ...CLASS11_CBSE_IDS,
    ...CLASS11_BSEB_IDS,
    ...CLASS12_CBSE_IDS,
    ...HUMANITIES11_IDS,
    ...HUMANITIES12_IDS
  ];
  function subjectClassLevelOf(subjectId) {
    if (CLASS6_SUBJECT_IDS.includes(subjectId)) return "6";
    if (CLASS7_SUBJECT_IDS.includes(subjectId)) return "7";
    if (CLASS8_SUBJECT_IDS.includes(subjectId)) return "8";
    if (CLASS9_SUBJECT_IDS.includes(subjectId)) return "9";
    if (CLASS10_SUBJECT_IDS.includes(subjectId)) return "10";
    return CLASS11_SUBJECT_IDS.includes(subjectId) ? "11" : "12";
  }
  function subjectBoardOf11(subjectId) {
    return CLASS11_BSEB_IDS.includes(subjectId) ? "BSEB" : "CBSE";
  }
  function isUrduSubjectId(subjectId) {
    return baseSubjectIdOf(String(subjectId || "")) === "urdu";
  }
  function isSubjectEnabledForScope(subjectId, ctx) {
    const lvl = subjectClassLevelOf(subjectId);
    if (lvl !== (ctx.classLevel || "12")) return false;
    const isHumanities = HUMANITIES11_IDS.includes(subjectId) || HUMANITIES12_IDS.includes(subjectId);
    if (!isHumanities && lvl === "11" && subjectBoardOf11(subjectId) !== (ctx.board11 || "CBSE")) return false;
    if (!isHumanities && lvl === "12") {
      const isCb12 = CLASS12_CBSE_IDS.includes(subjectId);
      if (isCb12 && ctx.board12 !== "CBSE") return false;
      if (!isCb12 && ctx.board12 === "CBSE") return false;
    }
    const enabled = ctx.enabledSubjects;
    if (Array.isArray(enabled) && enabled.length > 0) {
      return enabled.includes(subjectId);
    }
    const base = baseSubjectIdOf(subjectId);
    if (base === "hindi") return ctx.activeLanguageSubject === "hindi";
    if (base === "urdu") return isUrduSubjectId(String(ctx.activeLanguageSubject || ""));
    return true;
  }
