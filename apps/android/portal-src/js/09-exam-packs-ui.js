  const packById = new Map(EXAM_TRACK_PACKS.map((p) => [p.trackId, p]));
  function getExamTrackPackById(trackId) {
    return packById.get(trackId);
  }
  const ATTEMPT_HISTORY_KEY = "abhyasos_attempt_history_v1";
  const EXAM_DATES_KEY = "abhyasos_exam_dates_v1";
  function loadAttempts() {
    try {
      const parsed = JSON.parse(localStorage.getItem(ATTEMPT_HISTORY_KEY) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  function recordAttempts(items) {
    if (!items || items.length === 0) return;
    try {
      const all = [...loadAttempts(), ...items].slice(-800);
      localStorage.setItem(ATTEMPT_HISTORY_KEY, JSON.stringify(all));
    } catch {
    }
  }
  function getWeakestChapterGroups(attempts, scope) {
    const filtered = (scope === "all" ? attempts : attempts.filter((a) => a.scope === scope)).filter((a) => a.attempted);
    const map = /* @__PURE__ */ new Map();
    for (const a of filtered) {
      const key = `${a.subjectId || a.subject}|${a.chapterId ?? a.chapterTitle}`;
      const g = map.get(key) || {
        subject: a.subject,
        subjectId: a.subjectId,
        chapterId: a.chapterId,
        label: a.chapterTitle,
        chapterTitle: a.chapterTitle,
        total: 0,
        correct: 0,
        acc: 0
      };
      g.total += 1;
      if (a.correct) g.correct += 1;
      map.set(key, g);
    }
    return [...map.values()].map((g) => ({ ...g, acc: g.total > 0 ? Math.round(g.correct / g.total * 100) : 0 })).sort((x, y) => x.acc - y.acc || y.total - x.total);
  }
  function mergeAttempts(remote) {
    if (!Array.isArray(remote) || remote.length === 0) return 0;
    const existing = loadAttempts();
    const byId = new Map(existing.map((a) => [a.id, a]));
    let added = 0;
    for (const item of remote) {
      if (!item || typeof item !== "object" || !item.id || byId.has(item.id)) continue;
      byId.set(item.id, item);
      added += 1;
    }
    if (added > 0) {
      const merged = [...byId.values()].sort((a, b) => (a.ts || 0) - (b.ts || 0)).slice(-800);
      try {
        localStorage.setItem(ATTEMPT_HISTORY_KEY, JSON.stringify(merged));
      } catch {
      }
    }
    return added;
  }
  function loadExamDates() {
    try {
      const parsed = JSON.parse(localStorage.getItem(EXAM_DATES_KEY) || "{}");
      return {
        board: typeof parsed.board === "string" ? parsed.board : "",
        neet: typeof parsed.neet === "string" ? parsed.neet : "",
        jee: typeof parsed.jee === "string" ? parsed.jee : ""
      };
    } catch {
      return { board: "", neet: "", jee: "" };
    }
  }
  function saveExamDate(key, value) {
    try {
      const cur = loadExamDates();
      cur[key] = value || "";
      localStorage.setItem(EXAM_DATES_KEY, JSON.stringify(cur));
    } catch {
    }
  }
  function daysLeftForDate(dateStr) {
    if (!dateStr) return null;
    const t = /* @__PURE__ */ new Date(`${dateStr}T00:00:00`);
    if (Number.isNaN(t.getTime())) return null;
    const now = /* @__PURE__ */ new Date();
    now.setHours(0, 0, 0, 0);
    return Math.round((t.getTime() - now.getTime()) / 864e5);
  }
  const EP_STYLE = `<style>
.ep-card{background:#fff;border:2px solid #f59e0b;border-radius:16px;padding:14px;margin:14px 0;color:#0f172a;box-shadow:0 6px 20px rgba(15,23,42,.12)}
.ep-card.ep-foundation{border-color:#2563eb}
.ep-head{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}
.ep-title{font-size:17px;font-weight:900;margin:0}
.ep-badge{display:inline-block;font-size:11px;font-weight:900;border-radius:20px;padding:3px 10px;background:#f59e0b;color:#221a02}
.ep-foundation .ep-badge{background:#2563eb;color:#fff}
.ep-pattern{font-size:12.5px;color:#475569;margin:8px 0 4px;line-height:1.5}
.ep-note{font-size:11.5px;color:#94a3b8;margin:0 0 10px}
.ep-select{font-size:13px;padding:7px 9px;border-radius:10px;border:1.5px solid #cbd5e1;background:#f8fafc;max-width:100%}
.ep-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}
.ep-tab{border:1.5px solid #cbd5e1;background:#f8fafc;color:#334155;font-weight:700;font-size:13px;border-radius:20px;padding:7px 13px;cursor:pointer}
.ep-tab.ep-active{background:#0f172a;color:#fff;border-color:#0f172a}
.ep-panel{display:block}
.ep-panel.ep-hidden{display:none}
.ep-h4{font-size:14px;margin:12px 0 4px;color:#0f172a}
.ep-ul{margin:4px 0 8px;padding-left:18px;font-size:13px;line-height:1.6;color:#334155}
.ep-openbtn{border:1.5px solid #0f172a;background:#0f172a;color:#fff;font-weight:700;font-size:12.5px;border-radius:10px;padding:8px 12px;cursor:pointer;margin-top:6px}
.ep-q{background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:11px;margin:9px 0}
.ep-qtext{font-weight:700;font-size:13.5px;margin:0 0 8px}
.adv-q-container{background:#eff6ff;border:1px solid #bfdbfe;border-left:4px solid #2563eb;border-radius:10px;padding:9px 11px;margin:0 0 9px;font-size:13.5px;line-height:1.55;color:#0f172a}
.adv-label{font-weight:900}
.match-grid{display:flex;flex-direction:column;gap:4px;margin-top:4px}
.match-row{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:5px 7px;background:#fff;border:1px solid #e2e8f0;border-radius:7px;font-size:13px}
.match-col.right{text-align:right}
.case-study-context{white-space:pre-line}
.ep-subj{font-size:10.5px;font-weight:900;color:#b45309;text-transform:uppercase;letter-spacing:.04em}
.ep-opts{display:grid;gap:6px}
.ep-opt{text-align:left;border:1.5px solid #cbd5e1;background:#fff;border-radius:10px;padding:8px 10px;font-size:13px;cursor:pointer;color:#0f172a}
.ep-opt.ep-correct{background:#dcfce7;border-color:#16a34a;color:#14532d;font-weight:700}
.ep-opt.ep-wrong{background:#fee2e2;border-color:#dc2626;color:#7f1d1d;font-weight:700}
.ep-opt.ep-chosen{border-color:#0f172a;background:#e2e8f0;font-weight:700}
.ep-explain{display:none;font-size:12.5px;color:#334155;background:#fff;border:1px dashed #94a3b8;border-radius:10px;padding:8px 10px;margin-top:8px;line-height:1.5}
.ep-explain.ep-show{display:block}
.ep-score{font-size:13px;font-weight:800;color:#0f172a;margin:4px 0}
.ep-rev{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:9px;margin-top:8px}
.ep-revcard{background:#fffbeb;border:1px solid #fde68a;border-radius:12px;padding:10px}
.ep-revcard b{display:block;font-size:12.5px;color:#92400e;margin-bottom:4px}
.ep-revcard span{font-size:12.5px;color:#334155;line-height:1.5}
.ep-timer{font-size:15px;font-weight:900;color:#b91c1c}
.ep-result{display:none;background:#eff6ff;border:1.5px solid #2563eb;border-radius:12px;padding:10px;font-weight:800;font-size:14px;margin:10px 0}
.ep-result.ep-show{display:block}
</style>`;
  function qualityTierRank(tier) {
    if (tier === "high_yield") return 0;
    if (tier === "drill") return 2;
    return 1;
  }
  function prioritizeByQualityTier(items, getTier, orderBucket = (bucket) => bucket) {
    const highYield = [];
    const core = [];
    const drill = [];
    for (const item of items) {
      const rank = qualityTierRank(getTier(item));
      if (rank === 0) highYield.push(item);
      else if (rank === 2) drill.push(item);
      else core.push(item);
    }
    return [...orderBucket(highYield), ...orderBucket(core), ...orderBucket(drill)];
  }
  function competitiveQuestionHtml(item, isEn, idx) {
    const qText = isEn ? item.qEn : item.qHi;
    const explain = isEn ? item.explainEn : item.explainHi;
    const opts = item.options.map(
      (op, oi) => `<button type="button" class="ep-opt" data-ep-opt data-correct="${oi === item.answer ? "1" : "0"}">${String.fromCharCode(65 + oi)}. ${esc(op)}</button>`
    ).join("");
    const extraTag = item.status === "extra" ? ` · <span style="color:#b91c1c;font-weight:900">${isEn ? "EXTRA SYLLABUS (hidden section)" : "EXTRA SYLLABUS (छिपा हुआ भाग)"}</span>` : "";
    const typeTag = item.qtype ? ` · <span style="background:#e0e7ff;color:#3730a3;border-radius:8px;padding:1px 6px">${esc(item.qtype.toUpperCase())}</span>` : "";
    const lvl = item.level === "easy" || item.level === "hard" ? item.level : item.level === "normal" ? "normal" : "";
    const lvlTag = lvl ? ` · <span style="background:${lvl === "easy" ? "#dcfce7;color:#166534" : lvl === "hard" ? "#fee2e2;color:#991b1b" : "#fef3c7;color:#92400e"};border-radius:8px;padding:1px 6px;font-weight:900">${esc(lvl.toUpperCase())}</span>` : "";
    return `<div class="ep-q" data-ep-question>
    <div class="ep-subj">${esc(item.subject)} · ${esc(item.chapter)} · Q${idx + 1}${typeTag}${lvlTag}${extraTag}</div>
    <p class="ep-qtext">${esc(qText)}</p>
    <div class="ep-opts">${opts}</div>
    <div class="ep-explain" data-ep-explain>${esc(explain)}</div>
    <div style="text-align:right;margin-top:6px"><button type="button" data-report-btn data-report-subject="${escAttr(item.subject)}" data-report-chapter="${escAttr(item.chapter)}" data-report-qtype="${escAttr(item.qtype || "mcq")}" style="border:1.5px solid #fecaca;background:#fff1f2;color:#991b1b;font-weight:800;font-size:11px;border-radius:14px;padding:4px 10px;cursor:pointer">🚩 Report</button></div>
  </div>`;
  }
  function formatMockClock(secs) {
    const h = Math.floor(secs / 3600);
    const m = Math.floor(secs % 3600 / 60);
    const sec = secs % 60;
    return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`;
  }
  function bankItemToCompetitivePyq(exam, subject, chapterLabel, raw, isEn) {
    return {
      exam,
      subject,
      chapter: chapterLabel,
      status: "current",
      qtype: raw.qtype,
      level: raw.level === "easy" || raw.level === "hard" ? raw.level : "normal",
      qEn: raw.questionEn || raw.question || "",
      qHi: raw.question || raw.questionEn || "",
      options: (isEn ? raw.optionsEn || raw.options : raw.options || raw.optionsEn) || [],
      answer: Number(raw.correctIndex || 0),
      explainEn: raw.explanationEn || raw.explanation || "",
      explainHi: raw.explanation || raw.explanationEn || ""
    };
  }
  function bankItemToMistake(subjectId, chapterId, raw) {
    return {
      subjectId,
      chapterId,
      question: raw.question || raw.questionEn || "",
      questionEn: raw.questionEn || raw.question || "",
      options: raw.options || raw.optionsEn || [],
      optionsEn: raw.optionsEn || raw.options || [],
      correctIndex: Number(raw.correctIndex || 0),
      explanation: raw.explanation || "",
      explanationEn: raw.explanationEn || ""
    };
  }
  function renderMockPaletteButtons(total, currentIdx, answers, attrName) {
    return Array.from({ length: total }, (_, i) => {
      const answered = answers.has(i);
      const cur = i === currentIdx;
      const bg = cur ? "#7c3aed;color:#fff" : answered ? "#dcfce7;color:#166534" : "#f1f5f9;color:#334155";
      return `<button type="button" ${attrName}="${i}" style="border:1.5px solid #cbd5e1;border-radius:8px;min-width:32px;padding:4px 6px;font-size:11px;font-weight:800;cursor:pointer;${bg}">${i + 1}</button>`;
    }).join("");
  }
  function toggleExtraSyllabusBlocks(container, toggleBtn, selector) {
    const extras = Array.from(container.querySelectorAll(selector));
    const currentlyHidden = extras.length > 0 && extras[0].style.display === "none";
    extras.forEach((el) => {
      el.style.display = currentlyHidden ? "" : "none";
    });
    toggleBtn.textContent = currentlyHidden ? toggleBtn.dataset.hideLabel || toggleBtn.textContent : toggleBtn.dataset.showLabel || toggleBtn.textContent;
    toggleBtn.setAttribute("aria-expanded", currentlyHidden ? "true" : "false");
  }
  async function fetchEdgeJsonPortalSafe(relPath) {
    const clean = relPath.replace(/^\.\//, "").replace(/^\/+/, "");
    const fullRel = clean.startsWith("notes_data/") ? clean : `notes_data/${clean}`;
    let workerBase = "https://abhyasos.dpdns.org/api/content";
    let enabled = true;
    let ttlMs = 168 * 3600 * 1e3;
    try {
      const rawCfg = localStorage.getItem("abhyasos_content_cdn_v1") || localStorage.getItem("abhyasos.contentCdnConfig.v1");
      if (rawCfg) {
        const parsed = JSON.parse(rawCfg);
        if (parsed.enabled === false || parsed.enableEdgeCache === false) enabled = false;
        const w = String(parsed.workerApiUrl || parsed.workerApiBaseUrl || "").trim().replace(/\/+$/, "");
        if (/^https:\/\//i.test(w)) workerBase = w;
        if (parsed.cacheTtlHours) {
          ttlMs = Math.max(1, Math.min(720, Number(parsed.cacheTtlHours))) * 3600 * 1e3;
        }
      }
    } catch {
    }
    const urls = [];
    if (enabled) {
      if (workerBase) urls.push(`${workerBase}/${fullRel}`);
    }
    urls.push(`./${fullRel}`);
    for (const url of urls) {
      try {
        const cache = typeof caches !== "undefined" ? await caches.open("abhyasos-edge-content-v1").catch(() => null) : null;
        if (cache) {
          const hit = await cache.match(url).catch(() => null);
          if (hit && hit.ok) {
            const cachedAt = Number(hit.headers.get("X-Abhyas-Cached-At") || 0);
            if (cachedAt && Date.now() - cachedAt <= ttlMs) {
              return await hit.json();
            }
          }
        }
        const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
        const timer = ctrl ? setTimeout(() => ctrl.abort(), 8e3) : null;
        let res;
        try {
          res = await fetch(url, ctrl ? { signal: ctrl.signal } : void 0);
        } finally {
          if (timer) clearTimeout(timer);
        }
        if (!res.ok) continue;
        const data = await res.json();
        if (cache) {
          const cachedResp = new Response(JSON.stringify(data), {
            headers: {
              "Content-Type": "application/json; charset=utf-8",
              "X-Abhyas-Cached-At": String(Date.now())
            }
          });
          void cache.put(url, cachedResp).catch(() => void 0);
        }
        return data;
      } catch {
      }
    }
    return null;
  }
  function questionHtml(qItem, isEn, idx) {
    const qText = isEn ? qItem.qEn : qItem.qHi;
    const explain = isEn ? qItem.explainEn : qItem.explainHi;
    const opts = qItem.options.map(
      (op, oi) => `<button type="button" class="ep-opt" data-ep-opt data-correct="${oi === qItem.answer ? "1" : "0"}">${String.fromCharCode(65 + oi)}. ${esc(op)}</button>`
    ).join("");
    const advHtml = buildAdvancedMcqHtml(
      {
        type: qItem.type,
        question: qText,
        options: qItem.options,
        correctIndex: qItem.answer,
        assertion: qItem.assertionHi,
        assertionEn: qItem.assertionEn,
        reason: qItem.reasonHi,
        reasonEn: qItem.reasonEn,
        matchPairs: qItem.matchPairs,
        caseStudyContext: qItem.caseStudyContextHi,
        caseStudyContextEn: qItem.caseStudyContextEn
      },
      isEn
    );
    return `<div class="ep-q" data-ep-question>
    <div class="ep-subj">${esc(qItem.subject)} · Q${idx + 1}</div>
    ${advHtml}
    <p class="ep-qtext">${esc(qText)}</p>
    <div class="ep-opts">${opts}</div>
    <div class="ep-explain" data-ep-explain>${esc(explain)}</div>
    <div style="text-align:right;margin-top:6px"><button type="button" data-report-btn data-report-subject="${escAttr(qItem.subject)}" data-report-qtype="mcq" style="border:1.5px solid #fecaca;background:#fff1f2;color:#991b1b;font-weight:800;font-size:11px;border-radius:14px;padding:4px 10px;cursor:pointer">🚩 Report</button></div>
  </div>`;
  }
  function renderExamPackHtml(pack, opts) {
    const { isEn, selectedTrackId } = opts;
    const isTop = pack.level === "top";
    const title = isEn ? pack.titleEn : pack.titleHi;
    const pattern = isEn ? pack.patternEn : pack.patternHi;
    const groupLabel = (lvl) => {
      const packs = EXAM_TRACK_PACKS.filter((p) => p.level === lvl);
      const label = lvl === "top" ? isEn ? "⭐ Top Level — Under-10 National Exams" : "⭐ टॉप लेवल — 10वीं से नीचे राष्ट्रीय परीक्षाएँ" : isEn ? "Foundation / State / School Olympiads" : "Foundation / राज्य / स्कूल ओलंपियाड";
      const options = packs.map((p) => `<option value="${escAttr(p.trackId)}" ${p.trackId === selectedTrackId ? "selected" : ""}>${esc(isEn ? p.titleEn : p.titleHi)}</option>`).join("");
      return `<optgroup label="${escAttr(label)}">${options}</optgroup>`;
    };
    const tabs = [
      { id: "notes", en: "📚 Notes", hi: "📚 Notes" },
      { id: "pyq", en: "📝 PYQ Practice", hi: "📝 PYQ अभ्यास" },
      { id: "revision", en: "🔁 Revision", hi: "🔁 Revision" },
      { id: "test", en: "⏱️ Mock Test", hi: "⏱️ Mock Test" }
    ];
    const notesHtml = pack.notes.map((note) => {
      const bullets = (isEn ? note.bulletsEn : note.bulletsHi).map((b) => `<li>${esc(b)}</li>`).join("");
      return `<h4 class="ep-h4">${esc(isEn ? note.titleEn : note.titleHi)}</h4><ul class="ep-ul">${bullets}</ul>`;
    }).join("");
    const pyqHtml = pack.pyq.map((item, i) => questionHtml(item, isEn, i)).join("");
    const testHtml = pack.pyq.map((item, i) => questionHtml(item, isEn, i)).join("");
    const cachedSets = epPyqSetsCache.get(pack.trackId);
    const pyqSetsHtml = pack.hasLazyPyqSets
      ? cachedSets
        ? `<div data-ep-pyq-sets="${escAttr(pack.trackId)}" data-ep-pyq-lang="${isEn ? "en" : "hi"}" data-ep-pyq-state="loaded">${renderPyqSetsHtml(cachedSets, isEn)}</div>`
        : `<div data-ep-pyq-sets="${escAttr(pack.trackId)}" data-ep-pyq-lang="${isEn ? "en" : "hi"}" data-ep-pyq-state="idle"><p class="ep-note">${isEn ? "Full practice paper sets load automatically when you open this tab." : "इस टैब को खोलने पर पूरे अभ्यास प्रश्नपत्र सेट अपने-आप लोड होंगे।"}</p></div>`
      : renderPyqSetsHtml(pack.pyqSets || [], isEn);
    const revisionHtml = pack.revision.map(
      (card) => `<div class="ep-revcard"><b>${esc(isEn ? card.titleEn : card.titleHi)}</b><span>${esc(isEn ? card.factEn : card.factHi)}</span></div>`
    ).join("");
    return `${EP_STYLE}
<section class="ep-card ${isTop ? "" : "ep-foundation"}" aria-label="${escAttr(title)}">
  <div class="ep-head">
    <div>
      <span class="ep-badge">${isTop ? isEn ? "⭐ TOP LEVEL" : "⭐ टॉप लेवल" : isEn ? "FOUNDATION" : "FOUNDATION"}</span>
      <h3 class="ep-title">${esc(title)} — ${isEn ? "Exam Pack" : "Exam Pack"}</h3>
    </div>
    <select class="ep-select" data-ep-select aria-label="${isEn ? "Select exam track" : "परीक्षा ट्रैक चुनें"}">
      ${groupLabel("top")}
      ${groupLabel("foundation")}
    </select>
  </div>
  <p class="ep-pattern">${esc(pattern)}</p>
  <p class="ep-note">${isEn ? "PYQ section = previous-year pattern practice questions made for this app (not official paper copies). Mock Test is the same pattern, timed." : "PYQ भाग = पिछले वर्ष के pattern पर इस ऐप के लिए बने practice प्रश्न (official paper की copy नहीं)। Mock Test उसी pattern का timed version है।"}</p>
  <div class="ep-tabs" role="tablist">
    ${tabs.map((tb, i) => `<button type="button" class="ep-tab ${i === 0 ? "ep-active" : ""}" data-ep-tab="${tb.id}">${esc(isEn ? tb.en : tb.hi)}</button>`).join("")}
  </div>

  <div class="ep-panel" data-ep-panel="notes">
    ${notesHtml}
    <button type="button" class="ep-openbtn" data-ep-open-tab="notes">${isEn ? "Open full class notes →" : "पूरे कक्षा notes खोलें →"}</button>
  </div>

  <div class="ep-panel ep-hidden" data-ep-panel="pyq" data-ep-quiz="pyq">
    <div class="ep-score" data-ep-score>0 / ${pack.pyq.length} · ${isEn ? "Attempted: 0" : "प्रयास: 0"}</div>
    ${pyqHtml}
    ${pyqSetsHtml}
    <button type="button" class="ep-openbtn" data-ep-open-tab="revision">${isEn ? "Now revise these topics →" : "अब इन topics की revision करें →"}</button>
  </div>

  <div class="ep-panel ep-hidden" data-ep-panel="revision">
    <div class="ep-rev">${revisionHtml}</div>
    <button type="button" class="ep-openbtn" data-ep-open-tab="revision">${isEn ? "Open Quick Revision mode →" : "Quick Revision mode खोलें →"}</button>
  </div>

  <div class="ep-panel ep-hidden" data-ep-panel="test">
    <p class="ep-pattern">
      ${isEn ? `Mock Test: ${pack.pyq.length} questions · ${pack.testDurationMinutes} minutes · 1 mark each. Select one option per question, then Submit.` : `Mock Test: ${pack.pyq.length} प्रश्न · ${pack.testDurationMinutes} मिनट · हर प्रश्न 1 अंक। हर प्रश्न में एक विकल्प चुनें, फिर Submit करें।`}
    </p>
    <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
      <button type="button" class="ep-openbtn" data-ep-start-test>${isEn ? "▶ Start Test" : "▶ Test शुरू करें"}</button>
      <button type="button" class="ep-openbtn" data-ep-submit-test style="background:#fff;color:#0f172a">${isEn ? "Submit Test" : "Test Submit करें"}</button>
      <span class="ep-timer" data-ep-timer>${String(pack.testDurationMinutes).padStart(2, "0")}:00</span>
    </div>
    <div class="ep-result" data-ep-result></div>
    <div data-ep-quiz="test" data-duration-sec="${pack.testDurationMinutes * 60}">${testHtml}</div>
    <button type="button" class="ep-openbtn" data-ep-open-tab="tests">${isEn ? "Open full Test Engine →" : "पूरा Test Engine खोलें →"}</button>
  </div>
</section>`;
  }
  let activeEpTimer;
  function stopEpTimer() {
    if (activeEpTimer !== void 0) {
      window.clearInterval(activeEpTimer);
      activeEpTimer = void 0;
    }
  }
  function updatePyqScore(quizEl) {
    const scoreEl = quizEl.querySelector("[data-ep-score]");
    if (!scoreEl) return;
    let correct = 0;
    let attempted = 0;
    quizEl.querySelectorAll("[data-ep-question]").forEach((qEl) => {
      const sel = qEl.dataset.epSelected;
      if (sel !== void 0 && sel !== "") {
        attempted += 1;
        const chosenBtn = qEl.querySelectorAll("[data-ep-opt]")[Number(sel)];
        if (chosenBtn && chosenBtn.dataset.correct === "1") correct += 1;
      }
    });
    let total = 0;
    quizEl.querySelectorAll("[data-ep-question]").forEach((qEl) => {
      const extraWrap = qEl.closest("[data-syllabus-extra]");
      if (!extraWrap || extraWrap.style.display !== "none") total += 1;
    });
    const netMarks = Math.max(0, Math.round((correct - 0.25 * Math.max(0, attempted - correct)) * 100) / 100);
    scoreEl.textContent = `${correct} / ${total} · Attempted: ${attempted} · Net: ${netMarks}`;
  }
  function submitEpTest(quizEl, root) {
    stopEpTimer();
    let correct = 0;
    let attempted = 0;
    quizEl.querySelectorAll("[data-ep-question]").forEach((qEl) => {
      const sel = qEl.dataset.epSelected;
      const opts = Array.from(qEl.querySelectorAll("[data-ep-opt]"));
      opts.forEach((btn) => {
        btn.classList.remove("ep-chosen");
        if (btn.dataset.correct === "1") btn.classList.add("ep-correct");
      });
      if (sel !== void 0 && sel !== "") {
        attempted += 1;
        const chosenBtn = opts[Number(sel)];
        if (chosenBtn && chosenBtn.dataset.correct === "1") correct += 1;
        else if (chosenBtn) chosenBtn.classList.add("ep-wrong");
      }
      const explain = qEl.querySelector("[data-ep-explain]");
      if (explain) explain.classList.add("ep-show");
    });
    const total = quizEl.querySelectorAll("[data-ep-question]").length;
    const resultEl = root.querySelector("[data-ep-result]");
    if (resultEl) {
      const netMarks2 = Math.max(0, Math.round((correct - 0.25 * Math.max(0, attempted - correct)) * 100) / 100);
      resultEl.textContent = `Score: ${correct} / ${total} · Attempted: ${attempted} · Net (-0.25/wrong): ${netMarks2} · Accuracy: ${attempted ? Math.round(correct / attempted * 100) : 0}%`;
      resultEl.classList.add("ep-show");
    }
  }
  const epPyqSetsCache = new Map();
  const epPyqSetsInflight = new Map();
  function renderPyqSetsHtml(sets, isEn) {
    return (sets || []).map((set, si) => {
      const note = isEn ? set.noteEn : set.noteHi || set.noteEn;
      return `<h4 class="ep-h4">${esc(isEn ? set.titleEn : set.titleHi)}</h4>
    ${note ? `<p class="ep-note">${esc(note)}</p>` : ""}
    <div data-ep-quiz="pyq-set-${si + 1}">
      <div class="ep-score" data-ep-score>0 / ${set.questions.length} · ${isEn ? "Attempted: 0" : "प्रयास: 0"}</div>
      ${set.questions.map((item, i) => questionHtml(item, isEn, i)).join("")}
    </div>`;
    }).join("");
  }
  function loadExamPackPyqSets(trackId) {
    if (!trackId) return Promise.resolve([]);
    if (epPyqSetsCache.has(trackId)) return Promise.resolve(epPyqSetsCache.get(trackId));
    if (epPyqSetsInflight.has(trackId)) return epPyqSetsInflight.get(trackId);
    const req = fetch(`./portal/data/pyq/${encodeURIComponent(trackId)}.json`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((sets) => {
        if (!Array.isArray(sets)) throw new Error("Invalid PYQ payload");
        epPyqSetsCache.set(trackId, sets);
        epPyqSetsInflight.delete(trackId);
        return sets;
      })
      .catch((err) => {
        epPyqSetsInflight.delete(trackId);
        throw err;
      });
    epPyqSetsInflight.set(trackId, req);
    return req;
  }
  function bindEpOptionButtons(rootEl) {
    rootEl.querySelectorAll("[data-ep-opt]").forEach((btn) => {
      if (btn.dataset.epBound === "1") return;
      btn.dataset.epBound = "1";
      btn.addEventListener("click", () => {
        const qEl = btn.closest("[data-ep-question]");
        const quizEl = btn.closest("[data-ep-quiz]");
        if (!qEl || !quizEl) return;
        const opts = Array.from(qEl.querySelectorAll("[data-ep-opt]"));
        const idx = opts.indexOf(btn);
        qEl.dataset.epSelected = String(idx);
        const isTest = quizEl.dataset.epQuiz === "test";
        const submitted = quizEl.dataset.epSubmitted === "1";
        opts.forEach((o) => o.classList.remove("ep-chosen", "ep-correct", "ep-wrong"));
        if (isTest && !submitted) {
          btn.classList.add("ep-chosen");
        } else {
          opts.forEach((o) => {
            if (o.dataset.correct === "1") o.classList.add("ep-correct");
          });
          if (btn.dataset.correct !== "1") btn.classList.add("ep-wrong");
          const explain = qEl.querySelector("[data-ep-explain]");
          if (explain) explain.classList.add("ep-show");
          updatePyqScore(quizEl);
        }
      });
    });
  }
  function ensureExamPackPyqSetsLoaded(card) {
    const slot = card?.querySelector("[data-ep-pyq-sets]");
    if (!slot) return;
    const state = slot.dataset.epPyqState;
    if (state === "loaded" || state === "loading") return;
    const trackId = slot.dataset.epPyqSets || "";
    const isEn = slot.dataset.epPyqLang === "en";
    slot.dataset.epPyqState = "loading";
    slot.innerHTML = `<p class="ep-note">${isEn ? "Loading full practice paper sets..." : "पूरे अभ्यास प्रश्नपत्र सेट लोड हो रहे हैं..."}</p>`;
    loadExamPackPyqSets(trackId)
      .then((sets) => {
        if (!slot.isConnected) return;
        slot.dataset.epPyqState = "loaded";
        slot.innerHTML = renderPyqSetsHtml(sets, isEn);
        bindEpOptionButtons(slot);
      })
      .catch(() => {
        if (!slot.isConnected) return;
        slot.dataset.epPyqState = "error";
        slot.innerHTML = `<p class="ep-note">${isEn ? "Could not load full paper sets." : "पूरे प्रश्नपत्र सेट लोड नहीं हो सके।"} <button type="button" class="ep-openbtn" data-ep-pyq-retry>${isEn ? "Retry" : "फिर कोशिश करें"}</button></p>`;
        const retryBtn = slot.querySelector("[data-ep-pyq-retry]");
        if (retryBtn) retryBtn.addEventListener("click", () => ensureExamPackPyqSetsLoaded(card));
      });
  }
  function bindExamPackCardControls(doc, callbacks) {
    doc.querySelectorAll("[data-ep-select]").forEach((sel) => {
      sel.addEventListener("change", () => {
        if (callbacks.onTrackChange && sel.value) callbacks.onTrackChange(sel.value);
      });
    });
    doc.querySelectorAll("[data-ep-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const card = btn.closest(".ep-card");
        if (!card) return;
        const target = btn.dataset.epTab;
        card.querySelectorAll("[data-ep-tab]").forEach((b) => b.classList.toggle("ep-active", b === btn));
        card.querySelectorAll("[data-ep-panel]").forEach((panel) => {
          panel.classList.toggle("ep-hidden", panel.dataset.epPanel !== target);
        });
        if (target === "pyq") ensureExamPackPyqSetsLoaded(card);
      });
    });
    doc.querySelectorAll("[data-pyq-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const wrap = btn.closest("[data-pyq-wrap]");
        if (!wrap) return;
        toggleExtraSyllabusBlocks(wrap, btn, "[data-syllabus-extra]");
      });
    });
    doc.querySelectorAll("[data-ep-open-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tab = btn.dataset.epOpenTab;
        if (tab === "notes" || tab === "revision" || tab === "tests") callbacks.onOpenTab?.(tab);
      });
    });
    bindEpOptionButtons(doc);
    doc.querySelectorAll("[data-ep-start-test]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const card = btn.closest(".ep-card");
        const quizEl = card?.querySelector('[data-ep-quiz="test"]');
        const timerEl = card?.querySelector("[data-ep-timer]");
        if (!card || !quizEl || !timerEl) return;
        stopEpTimer();
        quizEl.dataset.epSubmitted = "";
        quizEl.querySelectorAll("[data-ep-question]").forEach((qEl) => {
          qEl.dataset.epSelected = "";
          qEl.querySelectorAll("[data-ep-opt]").forEach((o) => o.classList.remove("ep-chosen", "ep-correct", "ep-wrong"));
          qEl.querySelector("[data-ep-explain]")?.classList.remove("ep-show");
        });
        const resultEl = card.querySelector("[data-ep-result]");
        resultEl?.classList.remove("ep-show");
        let remaining = Number(quizEl.dataset.durationSec || 600);
        const renderTimer = () => {
          const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
          const ss = String(remaining % 60).padStart(2, "0");
          timerEl.textContent = `${mm}:${ss}`;
        };
        renderTimer();
        activeEpTimer = window.setInterval(() => {
          if (!card.isConnected) {
            if (activeEpTimer !== void 0) {
              window.clearInterval(activeEpTimer);
              activeEpTimer = void 0;
            }
            return;
          }
          remaining -= 1;
          if (remaining <= 0) {
            quizEl.dataset.epSubmitted = "1";
            submitEpTest(quizEl, card);
            return;
          }
          renderTimer();
        }, 1e3);
      });
    });
    doc.querySelectorAll("[data-ep-submit-test]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const card = btn.closest(".ep-card");
        const quizEl = card?.querySelector('[data-ep-quiz="test"]');
        if (!card || !quizEl) return;
        quizEl.dataset.epSubmitted = "1";
        submitEpTest(quizEl, card);
      });
    });
    doc.querySelectorAll("[data-dual-open-revision]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sid = btn.dataset.dualOpenRevision || "";
        if (sid && callbacks.onOpenRevision) callbacks.onOpenRevision(sid);
        else callbacks.onOpenTab?.("revision");
      });
    });
    doc.querySelectorAll("[data-analysis-notes]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const [sid, cid] = (btn.dataset.analysisNotes || "").split("|");
        if (sid && callbacks.onOpenNotes) callbacks.onOpenNotes(sid, Number(cid) || 1);
        else callbacks.onOpenTab?.("notes");
      });
    });
    doc.querySelectorAll("[data-analysis-revision]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sid = btn.dataset.analysisRevision || "";
        if (sid && callbacks.onOpenRevision) callbacks.onOpenRevision(sid);
        else callbacks.onOpenTab?.("revision");
      });
    });
    doc.querySelectorAll("[data-dual-date-input]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const key = inp.dataset.dualDateInput;
        if (key === "board" || key === "neet" || key === "jee") {
          saveExamDate(key, inp.value || "");
          callbacks.onDataChanged?.();
        }
      });
    });
  }
  function roundScore(val) {
    return Math.round((Number(val) || 0) * 100) / 100;
  }
  function scoreExamAttempt(input) {
    const rules = input.rules || {};
    const marksPerCorrect = typeof rules.marksPerCorrect === "number" && Number.isFinite(rules.marksPerCorrect) && rules.marksPerCorrect > 0 ? rules.marksPerCorrect : 1;
    const negativeMarkPerWrong = typeof rules.negativeMark === "number" && Number.isFinite(rules.negativeMark) && rules.negativeMark > 0 ? rules.negativeMark : 0;
    const showAnalytics = rules.showAnalytics !== false;
    const mcqPoolLen = Array.isArray(input.mcqs) ? input.mcqs.length : 0;
    const rawMcqCap = rules.choiceCap?.A ?? input.mcqChoiceCap ?? mcqPoolLen;
    const effectiveMcqCap = Math.max(0, Math.min(mcqPoolLen, Math.floor(Number(rawMcqCap) || 0)));
    const mcqEval = evaluateBsebChoiceRule(input.mcqAnswers || {}, effectiveMcqCap);
    let mcqCorrect = 0;
    let mcqWrong = 0;
    mcqEval.countedSet.forEach((idx) => {
      const q2 = input.mcqs[idx];
      if (!q2) return;
      if (input.mcqAnswers[idx] === q2.correctIndex) mcqCorrect += 1;
      else mcqWrong += 1;
    });
    const mcqGross = roundScore(mcqCorrect * marksPerCorrect);
    const negativePenalty = roundScore(mcqWrong * negativeMarkPerWrong);
    const mcqEarned = roundScore(mcqGross - negativePenalty);
    const mcqMax = roundScore(effectiveMcqCap * marksPerCorrect);
    const shortPoolLen = Math.max(0, Math.floor(Number(input.shortPoolCount) || 0));
    const rawShortCap = rules.choiceCap?.B ?? input.shortChoiceCap ?? shortPoolLen;
    const effectiveShortCap = Math.max(0, Math.min(shortPoolLen, Math.floor(Number(rawShortCap) || 0)));
    const shortEval = evaluateBsebChoiceRule(input.shortScores || {}, effectiveShortCap);
    let shortEarned = 0;
    shortEval.countedSet.forEach((idx) => {
      shortEarned += Number(input.shortScores?.[idx] || 0);
    });
    shortEarned = Math.round(shortEarned * 2) / 2;
    const shortMax = effectiveShortCap * 2;
    const longPoolLen = Math.max(0, Math.floor(Number(input.longPoolCount) || 0));
    const rawLongCap = rules.choiceCap?.C ?? input.longChoiceCap ?? longPoolLen;
    const effectiveLongCap = Math.max(0, Math.min(longPoolLen, Math.floor(Number(rawLongCap) || 0)));
    const longEval = evaluateBsebChoiceRule(input.longScores || {}, effectiveLongCap);
    let longEarned = 0;
    longEval.countedSet.forEach((idx) => {
      longEarned += Number(input.longScores?.[idx] || 0);
    });
    longEarned = Math.round(longEarned * 2) / 2;
    const longMax = effectiveLongCap * 5;
    const totalEarned = roundScore(mcqEarned + shortEarned + longEarned);
    const totalMax = Math.max(1, roundScore(mcqMax + shortMax + longMax));
    const percentage = Math.round(totalEarned / totalMax * 100);
    const attemptedMaxMarks = roundScore(
      mcqEval.countedCount * marksPerCorrect + shortEval.countedCount * 2 + longEval.countedCount * 5
    );
    const accuracyPct = attemptedMaxMarks > 0 ? Math.max(0, Math.min(100, Math.round(totalEarned / attemptedMaxMarks * 100))) : 0;
    return {
      marksPerCorrect,
      negativeMarkPerWrong,
      showAnalytics,
      mcqEval,
      mcqCorrect,
      mcqWrong,
      mcqUnattempted: Math.max(0, mcqPoolLen - mcqEval.attemptedCount),
      mcqIgnoredExtra: mcqEval.excessCount,
      mcqGross,
      negativePenalty,
      mcqEarned,
      mcqMax,
      shortEval,
      shortEarned,
      shortMax,
      longEval,
      longEarned,
      longMax,
      totalEarned,
      totalMax,
      percentage,
      accuracyPct
    };
  }
  const NEET_SCOPE = {
    exam: "NEET",
    deletedChapters: {
      Chemistry: [
        "States of Matter",
        "Hydrogen",
        "s-Block Elements",
        "Environmental Chemistry",
        "Solid State",
        "Surface Chemistry",
        "General Principles and Processes of Isolation of Elements",
        "Polymers",
        "Chemistry in Everyday Life"
      ],
      Biology: [
        "Transport in Plants",
        "Mineral Nutrition",
        "Digestion and Absorption",
        "Reproduction in Organisms",
        "Strategies for Enhancement in Food Production",
        "Environmental Issues"
      ],
      Physics: []
    },
    deletedTopics: [
      "Communication Systems",
      "Doppler Effect",
      "Heat Engine",
      "Refrigerator",
      "Forced Oscillation",
      "Damped Oscillation",
      "Reynolds Number",
      "Newton's Law of Cooling",
      "Stefan’s Law",
      "Stefan's Law",
      "Geostationary Satellite",
      "Potentiometer",
      "Cyclotron",
      "Junction Transistor",
      "Transistor as",
      "Van de Graaff",
      "Davisson",
      "Secondary Growth",
      "Vernalisation",
      "Vernalization",
      "Seed Dormancy",
      "Sense Organs",
      "Reflex Action",
      "Ecological Succession",
      "Thomson Model",
      "Rutherford Model"
    ],
    sourceNoteEn: "As per NMC NEET (UG) rationalised syllabus (2024/25).",
    sourceNoteHi: "NMC NEET (UG) rationalised syllabus (2024/25) के अनुसार।"
  };
  const JEE_SCOPE = {
    exam: "JEE",
    deletedChapters: {
      Physics: ["Communication Systems"],
      Chemistry: [
        "States of Matter",
        "Solid State",
        "Surface Chemistry",
        "Hydrogen",
        "s-Block Elements",
        "Environmental Chemistry",
        "Polymers",
        "Chemistry in Everyday Life",
        "General Principles and Processes of Isolation of Metals",
        "General Principles and Processes of Isolation of Elements"
      ],
      Mathematics: ["Mathematical Induction", "Mathematical Reasoning"]
    },
    deletedTopics: [
      "Doppler Effect",
      "Carnot Engine",
      "Heat Engine Efficiency",
      "Potentiometer",
      "Transistor",
      "Cyclotron",
      "Newton's Law of Cooling",
      "Reynolds Number",
      "Geostationary Satellite",
      "Rolle’s Theorem",
      "Rolle's Theorem",
      "Lagrange",
      "Bernoulli Trials",
      "Binomial Distribution",
      "Heights and Distance",
      "Heights and Distances",
      "Square Root of a Complex Number",
      "Triangle Inequality",
      "Thomson Model",
      "Rutherford Model",
      "Mathematical Induction",
      "Mathematical Reasoning"
    ],
    sourceNoteEn: "As per NTA JEE (Main) reduced/rationalised syllabus (2024 onwards).",
    sourceNoteHi: "NTA JEE (Main) reduced/rationalised syllabus (2024 से) के अनुसार।"
  };
  const SCOPE_BY_EXAM = {
    NEET: NEET_SCOPE,
    JEE: JEE_SCOPE
  };
  function normalize(v) {
    return v.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
  }
  function classifySyllabusScope(exam, subject, chapterOrTopic) {
    const scope = SCOPE_BY_EXAM[exam];
    const haystack = normalize(`${subject} ${chapterOrTopic}`);
    const deletedForSubject = scope.deletedChapters[subject] || [];
    for (const ch of deletedForSubject) {
      if (haystack.includes(normalize(ch)) || normalize(chapterOrTopic).includes(normalize(ch))) {
        return "extra";
      }
    }
    for (const topic of scope.deletedTopics) {
      if (haystack.includes(normalize(topic))) return "extra";
    }
    return "current";
  }
  function getSyllabusScope(exam) {
    return SCOPE_BY_EXAM[exam];
  }
  function levelFor(item) {
    if (item.subject === "Biology") return item.chapter.includes("Principles of Inheritance") ? "normal" : "easy";
    if (item.subject === "Mathematics") return item.chapter.includes("Mathematical Reasoning") ? "hard" : "normal";
    if (item.subject === "Physics") return /[0-9]/.test(item.qEn) ? "normal" : "easy";
    if (/functional group|Bakelite|Ideal gas equation/i.test(item.qEn)) return "easy";
    return "normal";
  }
  function build(raw) {
    return raw.map((item) => ({
      ...item,
      status: classifySyllabusScope(item.exam, item.subject, item.chapter),
      level: levelFor(item)
    }));
  }
