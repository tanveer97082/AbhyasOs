  function initAbhyasChapterWise(doc, callbacks = {}) {
    doc.querySelectorAll("[data-abhyas-wrap]").forEach((wrap) => {
      if (wrap.dataset.abhyasBound) return;
      wrap.dataset.abhyasBound = "1";
      const exam = wrap.dataset.exam === "NEET" ? "NEET" : "JEE";
      const isEn = wrap.dataset.lang === "en";
      const subjectsEl = wrap.querySelector("[data-abhyas-subjects]");
      const chaptersEl = wrap.querySelector("[data-abhyas-chapters]");
      const extraSlotEl = wrap.querySelector("[data-abhyas-extra-slot]");
      const questionsEl = wrap.querySelector("[data-abhyas-questions]");
      if (!subjectsEl || !chaptersEl || !extraSlotEl || !questionsEl) return;
      const dataBySubject = /* @__PURE__ */ new Map();
      let activeSubject = "";
      const updateAbhyasScore = () => {
        const scoreEl = questionsEl.querySelector("[data-ep-score]");
        if (!scoreEl) return;
        let correct = 0;
        let attempted = 0;
        let total = 0;
        questionsEl.querySelectorAll("[data-ep-question]").forEach((qEl) => {
          total += 1;
          const sel = qEl.dataset.epSelected;
          if (sel !== void 0 && sel !== "") {
            attempted += 1;
            const chosen = qEl.querySelectorAll("[data-ep-opt]")[Number(sel)];
            if (chosen && chosen.dataset.correct === "1") correct += 1;
          }
        });
        scoreEl.textContent = `${correct} / ${total} · ${isEn ? "Attempted" : "प्रयास"}: ${attempted}`;
      };
      let currentChapter = null;
      let currentSubjectForLevel = "";
      let currentBankItems = [];
      let questionsShownAt = 0;
      const attemptTimes = /* @__PURE__ */ new Map();
      const levelOf = (item) => {
        const l = item.level;
        return l === "easy" || l === "hard" || l === "normal" ? l : "normal";
      };
      const isJeeAdv = (item) => {
        const el = String(item.examLevel || "").toUpperCase();
        const qt = String(item.qtype || "").toLowerCase();
        return el === "JEE_ADV" || qt === "jee-adv" || (Array.isArray(item.exams) && item.exams.includes("JEE_ADV")) || (Array.isArray(item.tags) && item.tags.includes("jee-adv"));
      };
      const renderQuestions = (chapter, subject) => {
        currentChapter = chapter;
        questionsShownAt = Date.now();
        attemptTimes.clear();
        currentSubjectForLevel = subject;
        const activeLevel = wrap.dataset.abhyasLevel || "all";
        const counts = { all: chapter.questions.length, easy: 0, normal: 0, hard: 0, "jee-adv": 0 };
        for (const item of chapter.questions) {
          counts[levelOf(item)] = (counts[levelOf(item)] || 0) + 1;
          if (isJeeAdv(item)) counts["jee-adv"] += 1;
        }
        const filtered = activeLevel === "all" ? chapter.questions : activeLevel === "jee-adv" ? chapter.questions.filter((item) => isJeeAdv(item)) : chapter.questions.filter((item) => levelOf(item) === activeLevel);
        const capped = filtered.slice(0, 25);
        currentBankItems = capped;
        const chLabel = `${chapter.classLabel} · ${isEn ? chapter.titleEn : chapter.titleHi}`;
        const items = capped.map((item) => ({
          ...bankItemToCompetitivePyq(exam, subject, chLabel, item, isEn),
          status: chapter.status,
          level: levelOf(item)
        }));
        const levelKeys = exam === "JEE" ? ["all", "easy", "normal", "hard", "jee-adv"] : ["all", "easy", "normal", "hard"];
        const levelChips = levelKeys.map(
          (lvl) => `<button type="button" class="ep-tab ${activeLevel === lvl ? "ep-active" : ""}" data-abhyas-level-btn="${lvl}">${lvl === "all" ? isEn ? "All levels" : "सभी levels" : lvl === "easy" ? isEn ? "Easy" : "आसान" : lvl === "normal" ? isEn ? "Normal" : "सामान्य" : lvl === "jee-adv" ? "⭐ JEE Advanced" : isEn ? "Hard" : "कठिन"} (${counts[lvl] || 0})</button>`
        ).join("");
        const activeMode = wrap.dataset.abhyasMode || "practice";
        const modeChips = `<div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0">
        <button type="button" class="ep-tab ${activeMode === "practice" ? "ep-active" : ""}" data-abhyas-mode-btn="practice">📝 ${isEn ? "Practice" : "Practice"}</button>
        <button type="button" class="ep-tab ${activeMode === "flashcards" ? "ep-active" : ""}" data-abhyas-mode-btn="flashcards">🃏 ${isEn ? "Flashcards" : "Flashcards"} (${items.length})</button>
      </div>`;
        const levelRowHtml = `<div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0">${levelChips}</div>`;
        if (activeMode === "flashcards") {
          questionsEl.innerHTML = modeChips + levelRowHtml + (items.length === 0 ? `<p class="ep-pattern">${isEn ? "No questions at this level in this chapter yet." : "इस chapter में इस level के प्रश्न अभी नहीं हैं।"}</p>` : items.map((item, i) => {
            const correctText = item.options[item.answer] || "";
            const explainText = isEn ? item.explainEn : item.explainHi;
            return `<div class="ep-q" data-fc-card style="cursor:pointer"><div class="ep-subj">${esc(item.subject)} · ${esc(item.chapter)} · Q${i + 1}</div><p class="ep-qtext">${esc(isEn ? item.qEn : item.qHi)}</p><div class="ep-explain" data-fc-back><strong>${esc(correctText)}</strong>${explainText ? `<div style="margin-top:4px">${esc(explainText)}</div>` : ""}</div><div class="ep-note">${isEn ? "Tap card to flip" : "कार्ड टैप करके उत्तर देखें"}</div></div>`;
          }).join(""));
          return;
        }
        questionsEl.innerHTML = modeChips + levelRowHtml + (items.length === 0 ? `<p class="ep-pattern">${isEn ? "No questions at this level in this chapter yet." : "इस chapter में इस level के प्रश्न अभी नहीं हैं।"}</p>` : `<div class="ep-score" data-ep-score>0 / ${items.length} · ${isEn ? "Attempted" : "प्रयास"}: 0</div><div class="ep-note" data-abhyas-time-stats></div>` + items.map((item, i) => competitiveQuestionHtml(item, isEn, i)).join("") + (filtered.length > 25 ? `<p class="ep-note">${isEn ? `Showing first 25 of ${filtered.length} ${activeLevel === "all" ? "" : activeLevel + "-"}questions in this chapter (${chapter.questions.length} total).` : `इस chapter के ${chapter.questions.length} प्रश्नों में से पहले 25 ${activeLevel === "all" ? "" : "(" + activeLevel + ") "}दिखाए गए हैं (कुल filtered: ${filtered.length})।`}</p>` : ""));
      };
      const renderChapters = (subject) => {
        if (!dataBySubject) return;
        const chapters = dataBySubject.get(subject) || [];
        const chip = (c, idx) => {
          const advCount = exam === "JEE" ? c.questions.filter((q) => isJeeAdv(q)).length : 0;
          const advBadge = advCount > 0 ? ` · ${advCount} Adv` : "";
          return `<button type="button" class="ep-tab" data-abhyas-chapter-idx="${idx}">${esc(c.classLabel)} · ${esc(isEn ? c.titleEn : c.titleHi)} (${c.questions.length}${advBadge})</button>`;
        };
        const currentIdxs = chapters.map((c, i) => ({ c, i })).filter(({ c }) => c.status === "current");
        const extraIdxs = chapters.map((c, i) => ({ c, i })).filter(({ c }) => c.status === "extra");
        chaptersEl.innerHTML = `<div style="display:flex;gap:6px;flex-wrap:wrap">${currentIdxs.map(({ c, i }) => chip(c, i)).join("")}` + (extraIdxs.length ? `<span data-abhyas-extra-chapters style="display:none">${extraIdxs.map(({ c, i }) => chip(c, i)).join("")}</span>` : "") + `</div>`;
        const showLabel = isEn ? `Show extra-syllabus chapters (${extraIdxs.length} hidden)` : `Extra-syllabus chapters दिखाएँ (${extraIdxs.length} छिपे हैं)`;
        const hideLabel = isEn ? `Hide extra-syllabus chapters (${extraIdxs.length})` : `Extra-syllabus chapters छिपाएँ (${extraIdxs.length})`;
        extraSlotEl.innerHTML = extraIdxs.length > 0 ? `<button type="button" class="ep-openbtn" data-pyq-toggle data-show-label="${escAttr(showLabel)}" data-hide-label="${escAttr(hideLabel)}" aria-expanded="false" style="background:#fff;color:#0f172a">${esc(showLabel)}</button>` : "";
        const first = currentIdxs[0];
        if (first) {
          const firstBtn = chaptersEl.querySelector(`[data-abhyas-chapter-idx="${first.i}"]`);
          if (firstBtn) firstBtn.classList.add("ep-active");
          renderQuestions(first.c, subject);
        } else {
          questionsEl.innerHTML = `<p class="ep-pattern">${isEn ? "No current-syllabus questions in this subject." : "इस subject में current syllabus के प्रश्न नहीं हैं।"}</p>`;
        }
      };
      const ensureSubjectChapters = async (subject) => {
        if (dataBySubject.has(subject)) {
          renderChapters(subject);
          return;
        }
        chaptersEl.textContent = isEn ? "Loading chapters…" : "Chapters लोड हो रहे हैं…";
        questionsEl.innerHTML = "";
        const entry = ABHYAS_SUBJECT_BANKS[exam].find((e) => e.subject === subject);
        if (!entry) return;
        try {
          const chapters = await loadAbhyasSubject(exam, entry);
          dataBySubject.set(subject, chapters);
          if (activeSubject === subject) renderChapters(subject);
        } catch {
          chaptersEl.textContent = isEn ? "Could not load chapters." : "Chapters लोड नहीं हुए।";
        }
      };
      const renderSubjects = () => {
        const entries = ABHYAS_SUBJECT_BANKS[exam];
        subjectsEl.innerHTML = entries.map(
          (e, i) => `<button type="button" class="ep-tab ${i === 0 ? "ep-active" : ""}" data-abhyas-subject-btn="${escAttr(e.subject)}">${esc(e.subject)}</button>`
        ).join("");
        activeSubject = entries[0]?.subject || "";
        if (activeSubject) void ensureSubjectChapters(activeSubject);
      };
      wrap.addEventListener("click", (ev) => {
        const target = ev.target;
        const toggleBtn = target.closest("[data-pyq-toggle]");
        if (toggleBtn && wrap.contains(toggleBtn)) {
          toggleExtraSyllabusBlocks(wrap, toggleBtn, "[data-abhyas-extra-chapters]");
          return;
        }
        const modeBtn = target.closest("[data-abhyas-mode-btn]");
        if (modeBtn && currentChapter) {
          wrap.dataset.abhyasMode = modeBtn.dataset.abhyasModeBtn || "practice";
          renderQuestions(currentChapter, currentSubjectForLevel);
          return;
        }
        const fcCard = target.closest("[data-fc-card]");
        if (fcCard) {
          fcCard.querySelector("[data-fc-back]")?.classList.toggle("ep-show");
          return;
        }
        const levelBtn = target.closest("[data-abhyas-level-btn]");
        if (levelBtn && currentChapter) {
          wrap.dataset.abhyasLevel = levelBtn.dataset.abhyasLevelBtn || "all";
          renderQuestions(currentChapter, currentSubjectForLevel);
          return;
        }
        const subjectBtn = target.closest("[data-abhyas-subject-btn]");
        if (subjectBtn) {
          subjectsEl.querySelectorAll("[data-abhyas-subject-btn]").forEach((b) => b.classList.toggle("ep-active", b === subjectBtn));
          activeSubject = subjectBtn.dataset.abhyasSubjectBtn || "";
          if (activeSubject) void ensureSubjectChapters(activeSubject);
          return;
        }
        const chapterBtn = target.closest("[data-abhyas-chapter-idx]");
        if (chapterBtn && dataBySubject && activeSubject) {
          const idx = Number(chapterBtn.dataset.abhyasChapterIdx || 0);
          const chapter = (dataBySubject.get(activeSubject) || [])[idx];
          if (!chapter) return;
          chaptersEl.querySelectorAll("[data-abhyas-chapter-idx]").forEach((b) => b.classList.toggle("ep-active", b === chapterBtn));
          renderQuestions(chapter, activeSubject);
          return;
        }
        const optBtn = target.closest("[data-ep-opt]");
        if (optBtn && questionsEl.contains(optBtn)) {
          const qEl = optBtn.closest("[data-ep-question]");
          if (!qEl) return;
          const opts = Array.from(qEl.querySelectorAll("[data-ep-opt]"));
          const idx = opts.indexOf(optBtn);
          qEl.dataset.epSelected = String(idx);
          {
            const qIndex0 = Array.from(questionsEl.querySelectorAll("[data-ep-question]")).indexOf(qEl);
            if (qIndex0 >= 0 && !attemptTimes.has(qIndex0)) {
              attemptTimes.set(qIndex0, (Date.now() - questionsShownAt) / 1e3);
              const rawAttempt = currentBankItems[qIndex0];
              if (rawAttempt && currentChapter) {
                recordAttempts([
                  {
                    id: `cw-${Date.now()}-${qIndex0}`,
                    ts: Date.now(),
                    scope: exam,
                    source: "chapterwise",
                    subject: currentSubjectForLevel,
                    subjectId: currentChapter.subjectId,
                    chapterId: currentChapter.chapterId,
                    chapterTitle: `${currentChapter.classLabel} · ${currentChapter.titleEn}`,
                    correct: optBtn.dataset.correct === "1",
                    attempted: true,
                    timeSec: attemptTimes.get(qIndex0),
                    topic: rawAttempt.topicCode || rawAttempt.topicId || ""
                  }
                ]);
              }
              const statsEl = questionsEl.querySelector("[data-abhyas-time-stats]");
              if (statsEl) {
                const vals = [...attemptTimes.values()];
                const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
                statsEl.textContent = isEn ? `⏱ Avg time/Q: ${avg.toFixed(1)}s · Fastest: ${Math.min(...vals).toFixed(1)}s · Slowest: ${Math.max(...vals).toFixed(1)}s` : `⏱ औसत समय/प्रश्न: ${avg.toFixed(1)}s · सबसे तेज़: ${Math.min(...vals).toFixed(1)}s · सबसे धीमा: ${Math.max(...vals).toFixed(1)}s`;
              }
            }
          }
          opts.forEach((o) => o.classList.remove("ep-chosen", "ep-correct", "ep-wrong"));
          opts.forEach((o) => {
            if (o.dataset.correct === "1") o.classList.add("ep-correct");
          });
          if (optBtn.dataset.correct !== "1") {
            optBtn.classList.add("ep-wrong");
            if (!qEl.dataset.epMistakeRecorded && currentChapter && callbacks.onQuestionMistakes) {
              qEl.dataset.epMistakeRecorded = "1";
              const qIndex = Array.from(questionsEl.querySelectorAll("[data-ep-question]")).indexOf(qEl);
              const raw = currentBankItems[qIndex];
              if (raw) {
                callbacks.onQuestionMistakes([bankItemToMistake(currentChapter.subjectId, currentChapter.chapterId, raw)]);
              }
            }
          } else {
            delete qEl.dataset.epMistakeRecorded;
          }
          qEl.querySelector("[data-ep-explain]")?.classList.add("ep-show");
          updateAbhyasScore();
        }
      });
      renderSubjects();
    });
  }
  function renderTimedMockSectionHtml(exam, isEn) {
    const isNeet = exam === "NEET";
    const pattern = isNeet ? isEn ? "NEET pattern: 180 questions (Physics 45 · Chemistry 45 · Biology 90), 3 hours, +4 / −1. Quick test: 45 questions, 45 minutes." : "NEET pattern: 180 प्रश्न (Physics 45 · Chemistry 45 · Biology 90), 3 घंटे, +4 / −1। Quick test: 45 प्रश्न, 45 मिनट।" : isEn ? "JEE (Main) pattern: 75 questions (Physics 25 · Chemistry 25 · Mathematics 25), 3 hours, +4 / −1. Quick test: 45 questions, 45 minutes." : "JEE (Main) pattern: 75 प्रश्न (Physics 25 · Chemistry 25 · Mathematics 25), 3 घंटे, +4 / −1। Quick test: 45 प्रश्न, 45 मिनट।";
    return `<div data-mock-wrap data-exam="${exam}" data-lang="${isEn ? "en" : "hi"}" style="border:2px solid #7c3aed;background:#faf5ff;border-radius:14px;padding:12px;margin:12px 0">
    <h4 class="ep-h4" style="margin-top:0;color:#5b21b6">⏱️ ${isEn ? `Timed Mock Test — ${exam} pattern (from this bank)` : `Timed Mock Test — ${exam} pattern (इस bank से)`}</h4>
    <p class="ep-pattern">${esc(pattern)} ${isEn ? "Only current-syllabus chapters are used. Wrong answers automatically go to your Revision Mistake Book." : "केवल current syllabus के chapters इस्तेमाल होते हैं। गलत उत्तर अपने आप Revision Mistake Book में जुड़ते हैं।"}</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <button type="button" class="ep-openbtn" data-mock-start="full" style="background:#7c3aed;border-color:#7c3aed">${isEn ? isNeet ? "▶ Start Full Mock (180 Q)" : "▶ Start Full Mock (75 Q)" : isNeet ? "▶ Full Mock शुरू करें (180 Q)" : "▶ Full Mock शुरू करें (75 Q)"}</button>
      <button type="button" class="ep-openbtn" data-mock-start="quick" style="background:#fff;color:#5b21b6;border-color:#7c3aed">${isEn ? "⚡ Quick Test (45 Q)" : "⚡ Quick Test (45 Q)"}</button>
      <button type="button" class="ep-openbtn" data-mock-start="weak" style="background:#fff;color:#5b21b6;border-color:#7c3aed">${isEn ? "🎯 Weak-Chapter Test (30 Q)" : "🎯 Weak-Chapter Test (30 Q)"}</button>
      <span class="ep-timer" data-mock-timer style="display:none">0:00</span>
    </div>
    <div data-mock-area style="display:none;margin-top:10px">
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between">
        <span class="ep-score" data-mock-progress></span>
        <button type="button" class="ep-openbtn" data-mock-submit style="background:#dc2626;border-color:#dc2626">${isEn ? "Submit Mock" : "Mock Submit करें"}</button>
      </div>
      <div data-mock-palette style="display:flex;gap:4px;flex-wrap:wrap;margin:8px 0"></div>
      <div data-mock-question></div>
      <div style="display:flex;gap:8px;margin-top:8px">
        <button type="button" class="btn btn-sm" data-mock-prev>◀ ${isEn ? "Prev" : "पिछला"}</button>
        <button type="button" class="btn btn-primary btn-sm" data-mock-next>${isEn ? "Next" : "अगला"} ▶</button>
      </div>
    </div>
    <div data-mock-result style="display:none;margin-top:10px;border:1.5px solid #7c3aed;background:#fff;border-radius:12px;padding:12px"></div>
  </div>`;
  }
  function initTimedMockSection(doc, callbacks = {}) {
    doc.querySelectorAll("[data-mock-wrap]").forEach((wrap) => {
      if (wrap.dataset.mockBound) return;
      wrap.dataset.mockBound = "1";
      const exam = wrap.dataset.exam === "NEET" ? "NEET" : "JEE";
      const isEn = wrap.dataset.lang === "en";
      const areaEl = wrap.querySelector("[data-mock-area]");
      const questionEl = wrap.querySelector("[data-mock-question]");
      const paletteEl = wrap.querySelector("[data-mock-palette]");
      const timerEl = wrap.querySelector("[data-mock-timer]");
      const progressEl = wrap.querySelector("[data-mock-progress]");
      const resultEl = wrap.querySelector("[data-mock-result]");
      if (!areaEl || !questionEl || !paletteEl || !timerEl || !progressEl || !resultEl) return;
      let pool = [];
      let currentIdx = 0;
      const answers = /* @__PURE__ */ new Map();
      let remainingSec = 0;
      let timerId;
      let submitted = false;
      let mockDurationSec = 0;
      let qShownAt = 0;
      const qTimes = /* @__PURE__ */ new Map();
      const stopTimer = () => {
        if (timerId !== void 0) {
          window.clearInterval(timerId);
          timerId = void 0;
        }
      };
      const shuffle = (arr) => {
        const a = [...arr];
        for (let i = a.length - 1; i > 0; i -= 1) {
          const j = Math.floor(Math.random() * (i + 1));
          [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
      };
      const renderPalette = () => {
        paletteEl.innerHTML = renderMockPaletteButtons(pool.length, currentIdx, answers, "data-mock-pal");
        progressEl.textContent = `${currentIdx + 1} / ${pool.length} · ${isEn ? "Answered" : "उत्तर दिए"}: ${answers.size}`;
      };
      const renderCurrent = () => {
        const item = pool[currentIdx];
        if (!item) return;
        const comp = bankItemToCompetitivePyq(exam, item.subject, item.chapterLabel, item.raw, isEn);
        questionEl.innerHTML = competitiveQuestionHtml(comp, isEn, currentIdx);
        const chosen = answers.get(currentIdx);
        if (chosen !== void 0) {
          const opts = questionEl.querySelectorAll("[data-ep-opt]");
          opts[chosen]?.classList.add("ep-chosen");
        }
        qShownAt = Date.now();
        renderPalette();
      };
      const submitMock = (auto = false) => {
        if (submitted || pool.length === 0) return;
        submitted = true;
        stopTimer();
        let correct = 0;
        let wrong = 0;
        const perSubject = /* @__PURE__ */ new Map();
        const mistakes = [];
        const batchId = `mock-${exam}-${Date.now()}`;
        const batchAttempts = [];
        pool.forEach((item, idx) => {
          const st = perSubject.get(item.subject) || { c: 0, w: 0, s: 0 };
          const chosen = answers.get(idx);
          if (chosen === void 0) {
            st.s += 1;
          } else if (chosen === Number(item.raw.correctIndex || 0)) {
            correct += 1;
            st.c += 1;
          } else {
            wrong += 1;
            st.w += 1;
            mistakes.push(bankItemToMistake(item.subjectId, item.chapterId, item.raw));
          }
          perSubject.set(item.subject, st);
          batchAttempts.push({
            id: `${batchId}-${idx}`,
            ts: Date.now(),
            scope: exam,
            source: "mock",
            subject: item.subject,
            subjectId: item.subjectId,
            chapterId: item.chapterId,
            chapterTitle: item.chapterLabel,
            correct: chosen !== void 0 && chosen === Number(item.raw.correctIndex || 0),
            attempted: chosen !== void 0,
            timeSec: qTimes.get(idx),
            topic: item.raw.topicCode || item.raw.topicId || "",
            batchId,
            batchPct: 0
          });
        });
        const scoredMock = scoreExamAttempt({
          mcqs: pool.map((item) => ({ correctIndex: Number(item.raw.correctIndex || 0) })),
          mcqAnswers: Object.fromEntries(answers.entries()),
          rules: { marksPerCorrect: 4, negativeMark: 1 }
        });
        const score = scoredMock.totalEarned;
        const maxScore = scoredMock.totalMax;
        const idealSec = pool.length > 0 ? mockDurationSec / pool.length : 60;
        let correctInTime = 0;
        let correctOvertime = 0;
        let wrongInTime = 0;
        let wrongOvertime = 0;
        pool.forEach((item, idx) => {
          const chosen = answers.get(idx);
          if (chosen === void 0) return;
          const t = qTimes.get(idx);
          const overtime = t !== void 0 && t > idealSec * 1.5;
          const isCorrect = chosen === Number(item.raw.correctIndex || 0);
          if (isCorrect && overtime) correctOvertime += 1;
          else if (isCorrect) correctInTime += 1;
          else if (overtime) wrongOvertime += 1;
          else wrongInTime += 1;
        });
        const timeVals = [...qTimes.values()];
        const avgTime = timeVals.length ? timeVals.reduce((a, b) => a + b, 0) / timeVals.length : 0;
        const batchPct = pool.length > 0 ? Math.max(0, Math.round((correct * 4 - wrong) / Math.max(1, pool.length * 4) * 100)) : 0;
        for (const ba of batchAttempts) ba.batchPct = batchPct;
        recordAttempts(batchAttempts);
        if (mistakes.length && callbacks.onQuestionMistakes) callbacks.onQuestionMistakes(mistakes);
        const subjLines = [...perSubject.entries()].map(([subj, st]) => `${esc(subj)}: ${st.c * 4 - st.w} (${st.c}✓ ${st.w}✗ ${st.s}—)`).join(" · ");
        resultEl.style.display = "";
        resultEl.innerHTML = `<div style="font-weight:900;font-size:16px;color:#5b21b6">${isEn ? "Mock Result" : "Mock Result"}${auto ? ` (${isEn ? "time over — auto submitted" : "समय समाप्त — auto submit"})` : ""}</div>
        <div style="font-size:14px;margin:4px 0"><strong>${score} / ${maxScore}</strong> · ${isEn ? "Correct" : "सही"}: ${correct} · ${isEn ? "Wrong (−1)" : "गलत (−1)"}: ${wrong} · ${isEn ? "Skipped" : "छोड़े"}: ${pool.length - correct - wrong}</div>
        <div style="font-size:12.5px;color:#475569">${subjLines}</div>
        <div style="font-size:12.5px;color:#475569;margin-top:4px">⏱ ${isEn ? "Avg time/question" : "औसत समय/प्रश्न"}: <strong>${avgTime.toFixed(1)}s</strong> (${isEn ? "ideal" : "आदर्श"} ${Math.round(idealSec)}s) · ${isEn ? "Correct in-time" : "सही (समय में)"}: ${correctInTime} · ${isEn ? "Correct overtime" : "सही (देर से)"}: ${correctOvertime} · ${isEn ? "Wrong in-time" : "गलत (समय में)"}: ${wrongInTime} · ${isEn ? "Wrong overtime" : "गलत (देर से)"}: ${wrongOvertime}</div>
        <div style="font-size:12.5px;color:#475569;margin-top:4px">${isEn ? `${wrong} wrong questions were added to your Revision Mistake Book automatically.` : `${wrong} गलत प्रश्न अपने आप आपकी Revision Mistake Book में जुड़ गए।`}</div>`;
        progressEl.textContent = `${isEn ? "Submitted" : "Submit हो गया"} · ${score}/${maxScore}`;
      };
      wrap.addEventListener("click", (ev) => {
        const target = ev.target;
        const startBtn = target.closest("[data-mock-start]");
        if (startBtn) {
          const modeRaw = startBtn.dataset.mockStart;
          const mode = modeRaw === "quick" ? "quick" : modeRaw === "weak" ? "weak" : "full";
          void (async () => {
            try {
              const data = await loadAbhyasChapterData(exam);
              const picked = [];
              if (mode === "weak") {
                const weakGroups = getWeakestChapterGroups(loadAttempts(), exam).filter((g) => g.total >= 3).slice(0, 5);
                if (!weakGroups.length) {
                  resultEl.style.display = "";
                  resultEl.innerHTML = `<div style="font-size:13px;color:#5b21b6">${isEn ? "No weak chapter found yet — practise a chapter first, then come back for a weak-chapter test." : "अभी कोई कमज़ोर chapter नहीं मिला — पहले chapter practice करें, फिर weak-chapter test के लिए आएँ।"}</div>`;
                  return;
                }
                const perChapter = Math.ceil(30 / weakGroups.length);
                for (const g of weakGroups) {
                  const ch = (data.get(g.subject) || []).find((c) => c.chapterId === g.chapterId);
                  if (!ch) continue;
                  const flat = ch.questions.map((raw) => ({
                    subject: g.subject,
                    subjectId: ch.subjectId,
                    chapterId: ch.chapterId,
                    chapterLabel: `${ch.classLabel} · ${isEn ? ch.titleEn : ch.titleHi}`,
                    raw
                  }));
                  picked.push(...prioritizeByQualityTier(flat, (item) => item.raw.qualityTier, shuffle).slice(0, perChapter));
                }
              } else {
                const spec = exam === "NEET" ? mode === "quick" ? { Physics: 15, Chemistry: 15, Biology: 15 } : { Physics: 45, Chemistry: 45, Biology: 90 } : mode === "quick" ? { Physics: 15, Chemistry: 15, Mathematics: 15 } : { Physics: 25, Chemistry: 25, Mathematics: 25 };
                for (const [subject, count] of Object.entries(spec)) {
                  const chapters = (data.get(subject) || []).filter((c) => c.status === "current");
                  const flat = [];
                  for (const ch of chapters) {
                    for (const raw of ch.questions) {
                      flat.push({ subject, subjectId: ch.subjectId, chapterId: ch.chapterId, chapterLabel: `${ch.classLabel} · ${isEn ? ch.titleEn : ch.titleHi}`, raw });
                    }
                  }
                  picked.push(...prioritizeByQualityTier(flat, (item) => item.raw.qualityTier, shuffle).slice(0, count));
                }
              }
              if (picked.length === 0) throw new Error("empty pool");
              pool = picked;
              answers.clear();
              currentIdx = 0;
              submitted = false;
              stopTimer();
              remainingSec = mode === "weak" ? 30 * 60 : mode === "quick" ? 45 * 60 : 180 * 60;
              mockDurationSec = remainingSec;
              qTimes.clear();
              timerEl.style.display = "";
              timerEl.textContent = formatMockClock(remainingSec);
              resultEl.style.display = "none";
              resultEl.innerHTML = "";
              areaEl.style.display = "";
              renderCurrent();
              timerId = window.setInterval(() => {
                if (!timerEl.isConnected) {
                  window.clearInterval(timerId);
                  timerId = void 0;
                  return;
                }
                remainingSec -= 1;
                timerEl.textContent = formatMockClock(Math.max(0, remainingSec));
                if (remainingSec <= 0) submitMock(true);
              }, 1e3);
            } catch {
              resultEl.style.display = "";
              resultEl.innerHTML = `<div style="font-size:13px;color:#b91c1d">${isEn ? "Could not start mock (question bank not loaded)." : "Mock शुरू नहीं हुआ (question bank लोड नहीं हुआ)।"}</div>`;
            }
          })();
          return;
        }
        if (submitted) return;
        const submitBtn = target.closest("[data-mock-submit]");
        if (submitBtn) {
          submitMock(false);
          return;
        }
        const nextBtn = target.closest("[data-mock-next]");
        if (nextBtn) {
          if (currentIdx < pool.length - 1) {
            currentIdx += 1;
            renderCurrent();
          }
          return;
        }
        const prevBtn = target.closest("[data-mock-prev]");
        if (prevBtn) {
          if (currentIdx > 0) {
            currentIdx -= 1;
            renderCurrent();
          }
          return;
        }
        const palBtn = target.closest("[data-mock-pal]");
        if (palBtn) {
          currentIdx = Number(palBtn.dataset.mockPal || 0);
          renderCurrent();
          return;
        }
        const optBtn = target.closest("[data-ep-opt]");
        if (optBtn) {
          const qEl = optBtn.closest("[data-ep-question]");
          if (!qEl) return;
          const opts = Array.from(qEl.querySelectorAll("[data-ep-opt]"));
          const idx = opts.indexOf(optBtn);
          answers.set(currentIdx, idx);
          qTimes.set(currentIdx, (Date.now() - qShownAt) / 1e3);
          opts.forEach((o) => o.classList.remove("ep-chosen"));
          optBtn.classList.add("ep-chosen");
          qEl.dataset.epSelected = String(idx);
          renderPalette();
        }
      });
    });
  }
  function renderAnalysisDashboardHtml(props) {
    const { isEn, scope, attempts, completedKeys } = props;
    const L = (en, hi) => isEn ? en : hi;
    const title = props.titleEn || props.titleHi ? isEn ? props.titleEn || "" : props.titleHi || "" : L("Performance Analysis", "प्रदर्शन विश्लेषण");
    const filtered = scope === "all" ? attempts : attempts.filter((a) => a.scope === scope);
    const attempted = filtered.filter((a) => a.attempted);
    const skippedCount = filtered.length - attempted.length;
    const wrap = (inner) => `${EP_STYLE}<section class="ep-card" data-analysis-card aria-label="${escAttr(title)}">
      <span class="ep-badge" style="background:#0f766e;color:#fff">📊 ANALYSIS</span>
      <h3 class="ep-title">${esc(title)}</h3>
      ${inner}
    </section>`;
    if (attempted.length === 0) {
      return wrap(`<p class="ep-pattern">${esc(L("No attempts recorded yet for this section. Practise a chapter, give a mock, or take a board test — your analysis (heatmap, weakest chapters, speed and trends) will appear here automatically.", "इस भाग के लिए अभी कोई attempt दर्ज नहीं है। किसी chapter की practice करें, mock दें, या board test लें — आपका analysis (heatmap, कमज़ोर chapters, speed व trends) यहाँ अपने आप बनेगा।"))}</p>`);
    }
    const correctCount = attempted.filter((a) => a.correct).length;
    const accuracy = Math.round(correctCount / attempted.length * 100);
    const timed = attempted.filter((a) => typeof a.timeSec === "number");
    const avgTime = timed.length ? timed.reduce((sum, a) => sum + (a.timeSec || 0), 0) / timed.length : null;
    const groupsMap = /* @__PURE__ */ new Map();
    for (const a of attempted) {
      const key = `${a.subjectId || a.subject}|${a.chapterId ?? a.chapterTitle}`;
      const g = groupsMap.get(key) || {
        key,
        subject: a.subject,
        subjectId: a.subjectId,
        chapterId: a.chapterId,
        label: `${a.subject} · ${a.chapterTitle}`,
        total: 0,
        correct: 0,
        times: []
      };
      g.total += 1;
      if (a.correct) g.correct += 1;
      if (typeof a.timeSec === "number") g.times.push(a.timeSec);
      groupsMap.set(key, g);
    }
    const groups = [...groupsMap.values()];
    const accOf = (g) => g.total > 0 ? Math.round(g.correct / g.total * 100) : 0;
    const heatColor = (acc, total) => total < 3 ? "#f1f5f9;color:#64748b" : acc >= 70 ? "#dcfce7;color:#166534" : acc >= 50 ? "#fef3c7;color:#92400e" : "#fee2e2;color:#991b1b";
    const heatmapHtml = `<h4 class="ep-h4">${esc(L("Chapter mastery heatmap", "Chapter mastery heatmap"))}</h4>
    <div style="display:flex;gap:5px;flex-wrap:wrap;margin:6px 0">${groups.slice().sort((x, y) => x.subject.localeCompare(y.subject) || (x.chapterId || 0) - (y.chapterId || 0)).map((g) => {
      const acc = accOf(g);
      const inner = `${esc(g.label)} · ${acc}% (${g.total}Q)`;
      const style = `border:1.5px solid #e2e8f0;border-radius:10px;padding:5px 9px;font-size:11.5px;font-weight:800;cursor:pointer;${heatColor(acc, g.total)}`;
      return g.subjectId && g.chapterId ? `<button type="button" style="${style}" data-analysis-notes="${escAttr(g.subjectId)}|${g.chapterId}" title="${escAttr(g.label)}">${inner}</button>` : `<span style="${style}">${inner}</span>`;
    }).join("")}</div>`;
    const weakest = groups.filter((g) => g.total >= 3).sort((x, y) => accOf(x) - accOf(y)).slice(0, 8);
    const weakestHtml = weakest.length ? `<h4 class="ep-h4">${esc(L("Weakest chapters (revise these first)", "सबसे कमज़ोर chapters (पहले इन्हें दोहराएँ)"))}</h4>${weakest.map((g) => {
      const acc = accOf(g);
      const btns = [
        g.subjectId && g.chapterId ? `<button type="button" class="ep-openbtn" data-analysis-notes="${escAttr(g.subjectId)}|${g.chapterId}" style="padding:4px 9px;font-size:11.5px">📚 ${esc(L("Notes", "Notes"))}</button>` : "",
        g.subjectId ? `<button type="button" class="ep-openbtn" data-analysis-revision="${escAttr(g.subjectId)}" style="background:#fff;color:#0f172a;padding:4px 9px;font-size:11.5px">🔁 ${esc(L("Revise", "Revision"))}</button>` : ""
      ].join(" ");
      return `<div style="padding:6px 0;border-bottom:1px solid #e2e8f0">
            <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:12.5px"><strong>${esc(g.label)}</strong><span>${acc}% · ${g.correct}/${g.total}</span></div>
            <div style="height:7px;background:#e2e8f0;border-radius:20px;overflow:hidden;margin:4px 0"><div style="height:100%;width:${acc}%;background:${acc >= 70 ? "#16a34a" : acc >= 50 ? "#f59e0b" : "#dc2626"}"></div></div>
            ${btns}
          </div>`;
    }).join("")}` : "";
    const topicMap = /* @__PURE__ */ new Map();
    for (const a of attempted) {
      if (!a.topic) continue;
      const t = topicMap.get(a.topic) || { total: 0, wrong: 0 };
      t.total += 1;
      if (!a.correct) t.wrong += 1;
      topicMap.set(a.topic, t);
    }
    const weakTopics = [...topicMap.entries()].filter(([, v]) => v.total >= 3).sort((x, y) => y[1].wrong - x[1].wrong).slice(0, 6);
    const topicsHtml = weakTopics.length ? `<h4 class="ep-h4">${esc(L("Weakest topics (most mistakes)", "सबसे कमज़ोर topics (सबसे ज़्यादा गलतियाँ)"))}</h4><ul class="ep-ul">${weakTopics.map(([topic, v]) => `<li><strong>${esc(topic)}</strong> — ${v.wrong}/${v.total} ${L("wrong", "गलत")}</li>`).join("")}</ul>` : "";
    const subjGroups = /* @__PURE__ */ new Map();
    for (const a of attempted) {
      const s = subjGroups.get(a.subject) || { total: 0, correct: 0, times: [] };
      s.total += 1;
      if (a.correct) s.correct += 1;
      if (typeof a.timeSec === "number") s.times.push(a.timeSec);
      subjGroups.set(a.subject, s);
    }
    const quadrantHtml = `<h4 class="ep-h4">${esc(L("Speed vs accuracy (per subject)", "Speed बनाम accuracy (प्रति subject)"))}</h4>${[...subjGroups.entries()].map(([subject, s]) => {
      const acc = s.total ? Math.round(s.correct / s.total * 100) : 0;
      const avg = s.times.length ? s.times.reduce((x, y) => x + y, 0) / s.times.length : null;
      let label;
      if (avg === null || avgTime === null) {
        label = acc >= 70 ? L("Strong (no time data)", "Strong (time data नहीं)") : L("Concept gap (no time data)", "Concept gap (time data नहीं)");
      } else if (avg <= avgTime && acc >= 70) label = L("⚡ Strong — fast & accurate", "⚡ Strong — तेज़ और सही");
      else if (avg <= avgTime) label = L("🎲 Careless — speed high, mistakes high", "🎲 Careless — speed ज़्यादा, गलतियाँ भी");
      else if (acc >= 70) label = L("🐢 Time-pressure — accurate but slow", "🐢 Time-pressure — सही लेकिन धीमा");
      else label = L("🧩 Concept gap — slow & weak", "🧩 Concept gap — धीमा और कमज़ोर");
      return `<div style="display:flex;justify-content:space-between;gap:8px;font-size:12.5px;padding:4px 0;border-bottom:1px solid #e2e8f0"><span><strong>${esc(subject)}</strong> · ${acc}%${avg !== null ? ` · ${L("avg", "औसत")} ${avg.toFixed(1)}s/Q` : ""}</span><span>${esc(label)}</span></div>`;
    }).join("")}`;
    const wrongs = attempted.filter((a) => !a.correct);
    let careless = 0;
    let timePressure = 0;
    let conceptual = 0;
    for (const a of wrongs) {
      if (typeof a.timeSec === "number" && a.timeSec < 10) careless += 1;
      else if (typeof a.timeSec === "number" && a.timeSec > 120) timePressure += 1;
      else conceptual += 1;
    }
    const errorsHtml = `<h4 class="ep-h4">${esc(L("Error patterns (wrong answers)", "Error patterns (गलत उत्तर)"))}</h4>
    <div style="font-size:12.5px;color:#334155;line-height:1.6">${esc(L(`Careless (answered in <10s): ${careless} · Concept gap: ${conceptual} · Time-pressure (>120s): ${timePressure}`, `Careless (<10s में उत्तर): ${careless} · Concept gap: ${conceptual} · Time-pressure (>120s): ${timePressure}`))}</div>`;
    const batchMap = /* @__PURE__ */ new Map();
    for (const a of filtered) {
      if (!a.batchId || typeof a.batchPct !== "number") continue;
      const prev = batchMap.get(a.batchId);
      if (!prev || a.ts < prev.ts) batchMap.set(a.batchId, { ts: a.ts, pct: a.batchPct });
    }
    const batches = [...batchMap.values()].sort((x, y) => x.ts - y.ts);
    let trendHtml = "";
    if (batches.length >= 2) {
      const w = 260;
      const h = 56;
      const pts = batches.map((b, i) => `${(i * w / Math.max(1, batches.length - 1)).toFixed(1)},${(52 - Math.max(0, Math.min(100, b.pct)) / 100 * 48).toFixed(1)}`).join(" ");
      trendHtml = `<h4 class="ep-h4">${esc(L("Mock score trend", "Mock score trend"))}</h4>
      <svg viewBox="0 0 ${w} ${h}" style="width:100%;max-width:300px;height:auto" role="img" aria-label="${escAttr(L("Mock score trend", "Mock score trend"))}">
        <polyline points="${pts}" fill="none" stroke="#7c3aed" stroke-width="2.5"></polyline>
        ${batches.map((b, i) => `<circle cx="${(i * w / Math.max(1, batches.length - 1)).toFixed(1)}" cy="${(52 - Math.max(0, Math.min(100, b.pct)) / 100 * 48).toFixed(1)}" r="3" fill="#7c3aed"></circle>`).join("")}
      </svg>
      <div style="font-size:11.5px;color:#64748b">${batches.length} ${L("mocks", "mocks")} · ${L("first", "पहला")}: ${batches[0].pct}% → ${L("latest", "नवीनतम")}: ${batches[batches.length - 1].pct}%</div>`;
    } else if (batches.length === 1) {
      trendHtml = `<h4 class="ep-h4">${esc(L("Mock score trend", "Mock score trend"))}</h4><p class="ep-pattern">${esc(L(`1 mock recorded (${batches[0].pct}%). Give 2+ mocks to see your trend line.`, `1 mock दर्ज है (${batches[0].pct}%)। Trend line के लिए 2+ mocks दें।`))}</p>`;
    }
    let predictionHtml = "";
    {
      const rangeText = (lo, hi) => `${Math.max(0, Math.round(lo))}–${Math.min(100, Math.round(hi))}%`;
      if (batches.length >= 2) {
        const vals = batches.map((b) => b.pct);
        const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
        const sd = Math.sqrt(vals.reduce((a, b) => a + (b - mean) * (b - mean), 0) / vals.length);
        const spread = Math.max(5, sd);
        predictionHtml = `<h4 class="ep-h4">${esc(L("🔮 Score prediction (estimate)", "🔮 Score prediction (अनुमान)"))}</h4><div style="font-size:13px;color:#334155">~<strong>${esc(rangeText(mean - spread, mean + spread))}</strong> · ${esc(L(`based on last ${batches.length} mocks (avg ${Math.round(mean)}%)`, `पिछले ${batches.length} mocks पर आधारित (औसत ${Math.round(mean)}%)`))} · ${esc(L("Estimate only — not a guarantee.", "केवल अनुमान — गारंटी नहीं।"))}</div>`;
      } else if (batches.length === 1) {
        const pct = batches[0].pct;
        predictionHtml = `<h4 class="ep-h4">${esc(L("🔮 Score prediction (estimate)", "🔮 Score prediction (अनुमान)"))}</h4><div style="font-size:13px;color:#334155">~<strong>${esc(rangeText(pct - 10, pct + 10))}</strong> · ${esc(L("based on your last mock", "आपके पिछले mock पर आधारित"))} · ${esc(L("Estimate only — not a guarantee.", "केवल अनुमान — गारंटी नहीं।"))}</div>`;
      } else if (attempted.length >= 10) {
        predictionHtml = `<h4 class="ep-h4">${esc(L("🔮 Score prediction (estimate)", "🔮 Score prediction (अनुमान)"))}</h4><div style="font-size:13px;color:#334155">~<strong>${esc(rangeText(accuracy - 10, accuracy + 10))}</strong> · ${esc(L("based on practice accuracy — give mocks for a trend-based estimate", "practice accuracy पर आधारित — trend आधारित अनुमान के लिए mocks दें"))} · ${esc(L("Estimate only — not a guarantee.", "केवल अनुमान — गारंटी नहीं।"))}</div>`;
      }
    }
    let falseHtml = "";
    if (completedKeys && completedKeys.length) {
      const doneSet = new Set(completedKeys);
      const alerts = groups.filter(
        (g) => g.subjectId && g.chapterId && g.total >= 5 && accOf(g) < 50 && doneSet.has(`${g.subjectId}:${g.chapterId}`)
      );
      if (alerts.length) {
        falseHtml = `<h4 class="ep-h4" style="color:#b91c1c">${esc(L("⚠ Marked done, but accuracy is low", "⚠ पूर्ण चिह्नित, लेकिन accuracy कम है"))}</h4>${alerts.map(
          (g) => `<div style="background:#fef2f2;border:1px solid #fecaca;border-radius:10px;padding:8px;margin:5px 0;font-size:12.5px"><strong>${esc(g.label)}</strong> — ${accOf(g)}% (${g.correct}/${g.total}) ${g.subjectId ? `<button type="button" class="ep-openbtn" data-analysis-revision="${escAttr(g.subjectId)}" style="background:#fff;color:#0f172a;padding:3px 8px;font-size:11px">🔁 ${esc(L("Revise now", "अभी revise करें"))}</button>` : ""}</div>`
        ).join("")}`;
      }
    }
    const kpiHtml = `<div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0">
    <div style="flex:1;min-width:100px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:9px;text-align:center"><div style="font-size:20px;font-weight:900">${attempted.length}</div><div style="font-size:11px;color:#64748b">${L("attempted", "प्रयास")}</div></div>
    <div style="flex:1;min-width:100px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:9px;text-align:center"><div style="font-size:20px;font-weight:900">${accuracy}%</div><div style="font-size:11px;color:#64748b">${L("accuracy", "सटीकता")}</div></div>
    <div style="flex:1;min-width:100px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:9px;text-align:center"><div style="font-size:20px;font-weight:900">${avgTime !== null ? avgTime.toFixed(1) + "s" : "—"}</div><div style="font-size:11px;color:#64748b">${L("avg time/Q", "औसत समय/प्र.)")}</div></div>
    <div style="flex:1;min-width:100px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:9px;text-align:center"><div style="font-size:20px;font-weight:900">${skippedCount}</div><div style="font-size:11px;color:#64748b">${L("skipped", "छोड़े")}</div></div>
  </div>`;
    return wrap(`${kpiHtml}${heatmapHtml}${weakestHtml}${topicsHtml}${quadrantHtml}${errorsHtml}${trendHtml}${predictionHtml}${falseHtml}`);
  }
  const QUESTION_REPORTS_KEY = "abhyasos_question_reports_v1";
  function saveQuestionReportLocal(report) {
    try {
      const existing = JSON.parse(localStorage.getItem(QUESTION_REPORTS_KEY) || "[]");
      const next = [report, ...Array.isArray(existing) ? existing : []].slice(0, 100);
      localStorage.setItem(QUESTION_REPORTS_KEY, JSON.stringify(next));
    } catch {
    }
  }
  function renderQuestionReportModalHtml(isEn) {
    const reasonOptions = [
      { v: "wrong-answer", en: "Wrong answer key (गलत उत्तर)", hi: "गलत उत्तर कुंजी (Wrong answer)" },
      { v: "wrong-question", en: "Question/statement is wrong (प्रश्न गलत है)", hi: "प्रश्न/कथन गलत है (Wrong question)" },
      { v: "out-of-syllabus", en: "Out of current syllabus (syllabus से बाहर)", hi: "वर्तमान syllabus से बाहर (Out of syllabus)" },
      { v: "typo", en: "Typo / spelling / formatting", hi: "टाइपो / वर्तनी / formatting" },
      { v: "diagram-issue", en: "Diagram issue (चित्र समस्या)", hi: "चित्र समस्या (Diagram issue)" },
      { v: "difficulty", en: "Level is wrong (too easy/hard)", hi: "Level गलत है (बहुत आसान/कठिन)" },
      { v: "other", en: "Other (अन्य)", hi: "अन्य (Other)" }
    ];
    return `<div data-report-modal style="display:none;position:fixed;inset:0;background:rgba(2,6,23,.55);z-index:9999;align-items:center;justify-content:center;padding:14px" role="dialog" aria-modal="true">
    <div style="background:#fff;border-radius:16px;max-width:540px;width:100%;max-height:90vh;overflow:auto;padding:16px;color:#0f172a;box-shadow:0 20px 50px rgba(0,0,0,.35)">
      <h3 style="margin:0 0 8px;font-size:16px">🚩 ${isEn ? "Report this question" : "इस प्रश्न की रिपोर्ट करें"}</h3>
      <div data-report-snapshot style="background:#f8fafc;border:1px dashed #cbd5e1;border-radius:10px;padding:8px;font-size:12.5px;max-height:110px;overflow:auto;white-space:pre-wrap"></div>
      <label style="display:block;font-weight:800;font-size:12.5px;margin:12px 0 4px">${isEn ? "Reason (required)" : "कारण चुनें (आवश्यक)"}</label>
      <select data-report-reason class="ep-select" style="width:100%">
        <option value="">— ${isEn ? "Select reason" : "कारण चुनें"} —</option>
        ${reasonOptions.map((o) => `<option value="${o.v}">${esc(isEn ? o.en : o.hi)}</option>`).join("")}
      </select>
      <label style="display:block;font-weight:800;font-size:12.5px;margin:12px 0 4px">${isEn ? "What is doubtful? (required)" : "शक क्या है? विस्तार से लिखें (आवश्यक)"}</label>
      <textarea data-report-details rows="3" style="width:100%;border:1.5px solid #cbd5e1;border-radius:10px;padding:8px;font-size:13px" placeholder="${escAttr(isEn ? "e.g. Answer key says B, but NCERT line says C..." : "जैसे: उत्तर कुंजी B कहती है, लेकिन NCERT पंक्ति C कहती है...")}"></textarea>
      <label style="display:block;font-weight:800;font-size:12.5px;margin:12px 0 4px">${isEn ? "Correct answer should be (optional)" : "सही उत्तर क्या होना चाहिए? (optional)"}</label>
      <input data-report-expected type="text" style="width:100%;border:1.5px solid #cbd5e1;border-radius:10px;padding:8px;font-size:13px" placeholder="${escAttr(isEn ? "e.g. Option C" : "जैसे: विकल्प C")}">
      <label style="display:block;font-weight:800;font-size:12.5px;margin:12px 0 4px">${isEn ? "Your name (optional)" : "आपका नाम (optional)"}</label>
      <input data-report-name type="text" style="width:100%;border:1.5px solid #cbd5e1;border-radius:10px;padding:8px;font-size:13px">
      <div data-report-status style="font-weight:800;font-size:12.5px;margin-top:8px;min-height:16px"></div>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px">
        <button type="button" class="btn btn-sm" data-report-cancel>${isEn ? "Cancel" : "रद्द करें"}</button>
        <button type="button" class="btn btn-primary btn-sm" data-report-submit style="background:#dc2626;border-color:#dc2626">🚩 ${isEn ? "Submit Report" : "Report भेजें"}</button>
      </div>
    </div>
  </div>`;
  }
  function openQuestionReportModal(doc, ctx) {
    const modal = doc.querySelector("[data-report-modal]");
    if (!modal) return;
    modal.dataset.reportSubject = ctx.subject || "";
    modal.dataset.reportSubjectId = ctx.subjectId || "";
    modal.dataset.reportChapter = ctx.chapter || "";
    modal.dataset.reportChapterId = ctx.chapterId ? String(ctx.chapterId) : "";
    modal.dataset.reportQtype = ctx.qtype || "mcq";
    const snap = modal.querySelector("[data-report-snapshot]");
    if (snap) snap.textContent = String(ctx.questionText || "").slice(0, 600);
    const status = modal.querySelector("[data-report-status]");
    if (status) status.textContent = "";
    modal.style.display = "flex";
  }
  function closeQuestionReportModal(doc) {
    const modal = doc.querySelector("[data-report-modal]");
    if (modal) modal.style.display = "none";
  }
  function bindQuestionReportEvents(callbacks = {}) {
    const body = document.body;
    if (!body || body.dataset.reportBound) return;
    body.dataset.reportBound = "1";
    document.addEventListener("click", (ev) => {
      const target = ev.target;
      const btn = target.closest("[data-report-btn]");
      if (btn) {
        ev.preventDefault();
        const card = btn.closest("[data-ep-question], [data-fc-card], .fc-swipe-card-shell, .fc-card");
        const qtext = (btn.dataset.reportQtext ? decodeURIComponent(btn.dataset.reportQtext) : "") || card?.querySelector(".ep-qtext, .fc-body")?.textContent?.trim() || card?.textContent?.trim().slice(0, 300) || "";
        openQuestionReportModal(document, {
          subject: btn.dataset.reportSubject || card?.dataset.reportSubject || "",
          subjectId: btn.dataset.reportSubjectId || "",
          chapter: btn.dataset.reportChapter || card?.dataset.reportChapter || "",
          chapterId: Number(btn.dataset.reportChapterId || card?.dataset.reportChapterId || 0) || void 0,
          qtype: btn.dataset.reportQtype || "mcq",
          questionText: qtext
        });
        return;
      }
      if (target.closest("[data-report-cancel]")) {
        closeQuestionReportModal(document);
        return;
      }
      const submitBtn = target.closest("[data-report-submit]");
      if (submitBtn) {
        const modal = submitBtn.closest("[data-report-modal]");
        if (!modal) return;
        const reason = modal.querySelector("[data-report-reason]")?.value || "";
        const details = (modal.querySelector("[data-report-details]")?.value || "").trim();
        const status = modal.querySelector("[data-report-status]");
        if (!reason || details.length < 3) {
          if (status) {
            status.style.color = "#dc2626";
            status.textContent = "⚠ Reason chunein aur detail likhein (kam se kam kuch shabd).";
          }
          return;
        }
        const report = {
          id: `qr-${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
          ts: Date.now(),
          subject: modal.dataset.reportSubject || "",
          subjectId: modal.dataset.reportSubjectId || void 0,
          chapter: modal.dataset.reportChapter || "",
          chapterId: modal.dataset.reportChapterId ? Number(modal.dataset.reportChapterId) : void 0,
          qtype: modal.dataset.reportQtype || "mcq",
          questionText: modal.querySelector("[data-report-snapshot]")?.textContent?.trim().slice(0, 600) || "",
          reason,
          details,
          expectedAnswer: (modal.querySelector("[data-report-expected]")?.value || "").trim(),
          reporterName: (modal.querySelector("[data-report-name]")?.value || "").trim()
        };
        saveQuestionReportLocal(report);
        try {
          callbacks.onSubmitReport?.(report);
        } catch {
        }
        if (status) {
          status.style.color = "#16a34a";
          status.textContent = "✓ Shukriya! Report save ho gayi. Admin team isey dekhegi.";
        }
        const det = modal.querySelector("[data-report-details]");
        if (det) det.value = "";
        window.setTimeout(() => closeQuestionReportModal(document), 1200);
      }
    });
  }
  const TEAM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const TEAM_BOARD_SUBJECTS = ["Physics", "Chemistry", "Mathematics", "Biology", "English", "Hindi"];
  function teamHash(s) {
    let h = 5381;
    for (let i = 0; i < s.length; i += 1) h = (h * 33 ^ s.charCodeAt(i)) >>> 0;
    return h;
  }
  function teamMulberry32(seed) {
    let a = seed >>> 0;
    return function rand() {
      a |= 0;
      a = a + 1831565813 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function teamSeededShuffle(arr, rng) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function teamChecksum(s) {
    return (teamHash(s) % 1296).toString(36).toUpperCase().padStart(2, "0");
  }
  function teamB64Encode(text) {
    return btoa(unescape(encodeURIComponent(text))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function teamB64Decode(s) {
    const b64 = s.replace(/-/g, "+").replace(/_/g, "/");
    const pad = (4 - b64.length % 4) % 4;
    return decodeURIComponent(escape(atob(b64 + "=".repeat(pad))));
  }
  function makeTeamShortCode(exam, classLevel) {
    const examLetter = exam === "NEET" ? "N" : exam === "JEE" ? "J" : exam === "board" ? "B" : "C";
    const cls = String(classLevel || "").replace(/[^0-9]/g, "") || "12";
    let suffix = "";
    const buf = new Uint32Array(6);
    try {
      crypto.getRandomValues(buf);
    } catch {
      for (let i = 0; i < 6; i += 1) buf[i] = Math.floor(Math.random() * 4294967295);
    }
    for (let i = 0; i < 6; i += 1) suffix += TEAM_CODE_ALPHABET[buf[i] % TEAM_CODE_ALPHABET.length];
    return `${cls}${examLetter}-${suffix}`;
  }
  function encodeTeamCode(config) {
    const payload = teamB64Encode(JSON.stringify(config));
    return `T1.${payload}.${teamChecksum(payload)}`;
  }
  function decodeTeamCode(code) {
    try {
      const clean = String(code || "").trim().replace(/\s+/g, "");
      if (!clean.startsWith("T1.")) return null;
      const parts = clean.split(".");
      if (parts.length !== 3) return null;
      if (teamChecksum(parts[1]) !== parts[2].toUpperCase()) return null;
      const obj = JSON.parse(teamB64Decode(parts[1]));
      if (!obj || typeof obj !== "object" || !obj.exam || !obj.classLevel || typeof obj.seed !== "number") return null;
      return obj;
    } catch {
      return null;
    }
  }
  function encodeTeamChapterMask(chapterIds) {
    const clean = Array.from(new Set((chapterIds || []).map((x) => Number(x)).filter((n2) => Number.isInteger(n2) && n2 >= 1 && n2 <= 60)));
    if (!clean.length) return "";
    let lo = 0;
    let hi = 0;
    for (const cid of clean) {
      if (cid <= 30) lo |= 1 << cid - 1;
      else hi |= 1 << cid - 31;
    }
    return hi > 0 ? `${lo.toString(36)}.${hi.toString(36)}` : lo.toString(36);
  }
  function decodeTeamChapterMask(maskStr) {
    const set = /* @__PURE__ */ new Set();
    const raw = String(maskStr || "").trim();
    if (!raw) return set;
    const parts = raw.split(".");
    const lo = parseInt(parts[0] || "0", 36) || 0;
    const hi = parseInt(parts[1] || "0", 36) || 0;
    for (let i = 0; i < 30; i += 1) {
      if ((lo & 1 << i) !== 0) set.add(i + 1);
    }
    for (let i = 0; i < 30; i += 1) {
      if ((hi & 1 << i) !== 0) set.add(i + 31);
    }
    return set;
  }
  function parseTeamSubjectToken(subjectIdRaw) {
    const raw = String(subjectIdRaw || "").trim();
    if (!raw) return { baseSubjectId: "", chapterIds: [], chapterSet: /* @__PURE__ */ new Set(), nj11Set: /* @__PURE__ */ new Set(), nj12Set: /* @__PURE__ */ new Set() };
    if (raw.startsWith("nj~")) {
      const nj11Set = /* @__PURE__ */ new Set();
      const nj12Set = /* @__PURE__ */ new Set();
      raw.slice(3).split("|").forEach((seg) => {
        if (seg.startsWith("11:")) decodeTeamChapterMask(seg.slice(3)).forEach((id) => nj11Set.add(id));
        else if (seg.startsWith("12:")) decodeTeamChapterMask(seg.slice(3)).forEach((id) => nj12Set.add(id));
      });
      return { baseSubjectId: "", chapterIds: [], chapterSet: /* @__PURE__ */ new Set(), nj11Set, nj12Set };
    }
    const tildeIdx = raw.indexOf("~");
    if (tildeIdx < 0) return { baseSubjectId: raw, chapterIds: [], chapterSet: /* @__PURE__ */ new Set(), nj11Set: /* @__PURE__ */ new Set(), nj12Set: /* @__PURE__ */ new Set() };
    const baseSubjectId = raw.slice(0, tildeIdx);
    const chapterSet = decodeTeamChapterMask(raw.slice(tildeIdx + 1));
    return { baseSubjectId, chapterIds: Array.from(chapterSet).sort((a, b) => a - b), chapterSet, nj11Set: /* @__PURE__ */ new Set(), nj12Set: /* @__PURE__ */ new Set() };
  }
  function parseTeamCountMode(countModeRaw, exam) {
    const raw = String(countModeRaw || "30").trim();
    const parts = raw.split("|");
    const countMode = parts[0] || "30";
    let marking = exam === "NEET" || exam === "JEE" ? "plus4_minus1" : "plus1";
    if (parts[1] === "m1") marking = "plus1";
    else if (parts[1] === "m4") marking = "plus4_minus1";
    return { countMode, marking };
  }
  function encodeTeamResultCode(r2) {
    const payload = teamB64Encode(JSON.stringify(r2));
    return `R1.${payload}.${teamChecksum(payload)}`;
  }
  function decodeTeamResultCode(code) {
    try {
      const clean = String(code || "").trim().replace(/\s+/g, "");
      if (!clean.startsWith("R1.")) return null;
      const parts = clean.split(".");
      if (parts.length !== 3 || teamChecksum(parts[1]) !== parts[2].toUpperCase()) return null;
      const obj = JSON.parse(teamB64Decode(parts[1]));
      if (!obj || typeof obj.s !== "number") return null;
      return obj;
    } catch {
      return null;
    }
  }
  function teamBoardSubjectId(subjectName, classLevel) {
    const base = subjectName.toLowerCase();
    const cls = String(classLevel || "").replace(/[^0-9]/g, "");
    if (cls === "12") return base;
    if (cls === "11") return `${base}cb11`;
    return `${base}${cls || "12"}`;
  }
  function teamSubjectOptions(exam, classLevel) {
    if (exam === "NEET") {
      return [
        { value: "ALL", label: "All Subjects (Full Pattern)" },
        { value: "Physics", label: "Physics" },
        { value: "Chemistry", label: "Chemistry" },
        { value: "Biology", label: "Biology" }
      ];
    }
    if (exam === "JEE") {
      return [
        { value: "ALL", label: "All Subjects (Full Pattern)" },
        { value: "Physics", label: "Physics" },
        { value: "Chemistry", label: "Chemistry" },
        { value: "Mathematics", label: "Mathematics" }
      ];
    }
    return TEAM_BOARD_SUBJECTS.map((name) => ({ value: teamBoardSubjectId(name, classLevel), label: name }));
  }
  function renderTeamTestSubjectOptionsHtml(scope, exam, classLevel, isEn) {
    const opts = scope && scope.length ? scope : teamSubjectOptions(exam, classLevel);
    return opts.map((o) => `<option value="${escAttr(o.value)}">${esc(o.label)}</option>`).join("");
  }
  function renderTeamTestHubHtml(opts) {
    const { isEn, presetExam = "board", classLevel: optClassLevel, subjectScope } = opts;
    const classLevel = String(optClassLevel || "12").replace(/[^0-9]/g, "") || "12";
    const examOpt = (v, en, hi) => `<option value="${v}" ${presetExam === v ? "selected" : ""}>${esc(isEn ? en : hi)}</option>`;
    const classOpts = [6, 7, 8, 9, 10, 11, 12].map((c) => `<option value="${c}" ${c === Number(classLevel) ? "selected" : ""}>${isEn ? `Class ${c}` : `कक्षा ${c}`}</option>`).join("");
    const subjectOpts = renderTeamTestSubjectOptionsHtml(subjectScope, presetExam, classLevel);
    return `<div data-team-wrap data-lang="${isEn ? "en" : "hi"}" style="border:2px solid #7c3aed;background:#faf5ff;border-radius:16px;padding:14px;margin:14px 0;color:#0f172a">
    <span class="ep-badge" style="background:#7c3aed;color:#fff">👥 TEAM TEST</span>
    <h3 class="ep-title">${isEn ? "Team Test — give the exam together with your friend" : "Team Test — दोस्त के साथ एक साथ exam दें"}</h3>
    <p class="ep-pattern">${isEn ? "No link needed: create a test and share the code (text) with your friend. With internet it runs as a live room (lobby + synced start); without internet the offline code does the same job. Works for Board, NEET, JEE and competitive exams." : "Link की ज़रूरत नहीं: test बनाओ और code (text) दोस्त को भेजो। Net है तो live room (lobby + synced start) चलेगा; net नहीं है तो offline code वही काम करेगा। Board, NEET, JEE और competitive सभी में चलेगा।"}</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:end">
      <label style="font-size:12px;font-weight:800">${isEn ? "Exam" : "परीक्षा"}<br>
        <select class="ep-select" data-team-exam>
          ${examOpt("board", "Board", "बोर्ड")}
          ${examOpt("NEET", "NEET (UG)", "NEET (UG)")}
          ${examOpt("JEE", "JEE (Main)", "JEE (Main)")}
          ${examOpt("competitive", "Competitive / Foundation", "प्रतियोगी / Foundation")}
        </select></label>
      <label style="font-size:12px;font-weight:800">${isEn ? "Class" : "कक्षा"}<br>
        <select class="ep-select" data-team-class>${classOpts}</select></label>
      <label style="font-size:12px;font-weight:800">${isEn ? "Subject / Pattern" : "Subject / Pattern"}<br>
        <select class="ep-select" data-team-subject>${subjectOpts}</select></label>
      <label style="font-size:12px;font-weight:800">${isEn ? "Level" : "Level"}<br>
        <select class="ep-select" data-team-level>
          <option value="all">${isEn ? "All levels" : "सभी levels"}</option>
          <option value="easy">${isEn ? "Easy" : "आसान"}</option>
          <option value="normal">${isEn ? "Normal" : "सामान्य"}</option>
          <option value="hard">${isEn ? "Hard" : "कठिन"}</option>
        </select></label>
      <label style="font-size:12px;font-weight:800">${isEn ? "Questions" : "प्रश्न"}<br>
        <select class="ep-select" data-team-count>
          <option value="full">${isEn ? "Full pattern" : "Full pattern"}</option>
          <option value="45">45</option>
          <option value="30" selected>30</option>
          <option value="10">10</option>
        </select></label>
      <label style="font-size:12px;font-weight:800">${isEn ? "Team size" : "Team size"}<br>
        <select class="ep-select" data-team-size>
          <option value="2">2</option>
          <option value="3">3</option>
          <option value="4" selected>4</option>
          <option value="6">6</option>
        </select></label>
      <button type="button" class="ep-openbtn" data-team-create style="background:#7c3aed;border-color:#7c3aed">👥 ${isEn ? "Create Team Test" : "Team Test बनाएँ"}</button>
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:end;margin-top:10px">
      <label style="font-size:12px;font-weight:800;flex:1;min-width:220px">${isEn ? "Join with a code" : "Code डालकर join करें"}<br>
        <input type="text" data-team-join-code class="ep-select" style="width:100%" placeholder="12N-XXXXXX  ${isEn ? "or paste offline code" : "या offline code paste करें"}"></label>
      <button type="button" class="ep-openbtn" data-team-join style="background:#fff;color:#0f172a">${isEn ? "Join" : "Join करें"}</button>
    </div>
    <div data-team-status style="margin-top:10px;font-size:13px;color:#334155"></div>
    <div data-team-mock-area style="display:none;margin-top:10px">
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between">
        <span class="ep-timer" data-team-timer>0:00</span>
        <span class="ep-score" data-team-progress></span>
        <button type="button" class="ep-openbtn" data-team-submit style="background:#dc2626;border-color:#dc2626">${isEn ? "Submit" : "Submit करें"}</button>
      </div>
      <div data-team-palette style="display:flex;gap:4px;flex-wrap:wrap;margin:8px 0"></div>
      <div data-team-question></div>
      <div style="display:flex;gap:8px;margin-top:8px">
        <button type="button" class="btn btn-sm" data-team-prev>◀ ${isEn ? "Prev" : "पिछला"}</button>
        <button type="button" class="btn btn-primary btn-sm" data-team-next>${isEn ? "Next" : "अगला"} ▶</button>
      </div>
    </div>
    <div data-team-result style="display:none;margin-top:10px;border:1.5px solid #7c3aed;background:#fff;border-radius:12px;padding:12px"></div>
    <div data-team-offline-box style="display:none;margin-top:10px">
      <label style="font-size:12px;font-weight:800">${isEn ? "Paste a friend’s result code to build the team total" : "दोस्त का result code यहाँ paste करें (team total के लिए)"}</label>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px">
        <input type="text" data-team-result-input class="ep-select" style="flex:1;min-width:220px" placeholder="R1....">
        <button type="button" class="ep-openbtn" data-team-result-add style="background:#fff;color:#0f172a">${isEn ? "Add result" : "Result जोड़ें"}</button>
      </div>
      <div data-team-offline-results style="font-size:12.5px;color:#334155;margin-top:6px"></div>
    </div>
  </div>`;
  }
  function teamLevelOfBankItem(item) {
    const l = String(item.level || "").toLowerCase();
    if (l === "easy" || l === "normal" || l === "hard") return l;
    const q2 = String(item.questionEn || item.question || "");
    if (/^which statement about/i.test(q2)) return "easy";
    const d = String(item.difficulty || "").toLowerCase();
    const layer = Number(item.layer || 0);
    if (d === "easy" || layer === 1) return "easy";
    if (d === "hard" || layer === 4) return "hard";
    if (d === "vvi" || layer === 3) return "hard";
    return "normal";
  }
