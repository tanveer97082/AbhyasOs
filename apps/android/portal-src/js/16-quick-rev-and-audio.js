  function createQuickRevCoreAndAudio(ctx) {
    const { shared, state, fn, MODE } = ctx;
    const {
      mergeAttempts: _sharedMergeAttempts,
      loadAttempts: _sharedLoadAttempts,
      bindQuestionReportEvents: _sharedBindQuestionReportEvents,
      seededShuffle: _sharedSeededShuffle,
      hashStr: _sharedHashStr,
      FORMULA_SUBJECT_TABS: _SHARED_FORMULA_SUBJECT_TABS,
      CURATED_FORMULA_BANK: _SHARED_CURATED_FORMULA_BANK,
      splitFormulaExpression: _sharedSplitFormulaExpression,
      resolveActiveExamYear: _sharedResolveActiveExamYear
    } = shared;
    const QUICK_REV_KEY = "bseb_quick_revision_v1";
    function defaultQuickRev() {
      return {
        cardMastery: {},
        topicStats: {},
        mistakes: [],
        sprintBestScore: 0,
        sprintsCompleted: 0
      };
    }
    function loadQuickRev() {
      try {
        let raw = "";
        if (window.AndroidBridge && window.AndroidBridge.getQuickRevisionJson) {
          raw = window.AndroidBridge.getQuickRevisionJson() || "";
        } else {
          raw = localStorage.getItem(QUICK_REV_KEY) || "";
        }
        if (!raw) return defaultQuickRev();
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return defaultQuickRev();
        const restored = {
          cardMastery: parsed.cardMastery && typeof parsed.cardMastery === "object" ? parsed.cardMastery : {},
          topicStats: parsed.topicStats && typeof parsed.topicStats === "object" ? parsed.topicStats : {},
          mistakes: Array.isArray(parsed.mistakes) ? parsed.mistakes.filter((x) => x && typeof x === "object") : [],
          sprintBestScore: Number(parsed.sprintBestScore || 0),
          sprintsCompleted: Number(parsed.sprintsCompleted || 0),
          dailyProgress: parsed.dailyProgress && parsed.dailyProgress.date === fn.getTodayLocalIsoPortal() ? parsed.dailyProgress : { date: fn.getTodayLocalIsoPortal(), chaptersDone: [], cardsReviewed: 0, testsDone: 0 }
        };
        try {
          if (_sharedMergeAttempts && Array.isArray(parsed.attemptHistory)) _sharedMergeAttempts(parsed.attemptHistory);
        } catch (e) {
        }
        return restored;
      } catch (e) {
        return defaultQuickRev();
      }
    }
    function persistQuickRev() {
      try {
        const payload = Object.assign({}, state.quickRev, {
          attemptHistory: _sharedLoadAttempts ? _sharedLoadAttempts().slice(-300) : []
        });
        const serialized = JSON.stringify(payload);
        localStorage.setItem(QUICK_REV_KEY, serialized);
        if (window.AndroidBridge && window.AndroidBridge.saveQuickRevisionJson) {
          window.AndroidBridge.saveQuickRevisionJson(serialized);
        }
      } catch (e) {
      }
    }
    if (_sharedBindQuestionReportEvents) {
      try {
        _sharedBindQuestionReportEvents({
          onSubmitReport: function(report) {
            try {
              void fn.portalTeamDocUpsert("question_reports", report.id, report);
            } catch (e) {
            }
          }
        });
      } catch (e) {
      }
    }
    state.portalTopicTaxonomy = {};
    state.portalChapterTopicsCache = /* @__PURE__ */ new Map();
    (function preloadPortalTaxonomy() {
      try {
        if (window.AndroidBridge && typeof window.AndroidBridge.getTopicTaxonomyJsonAsync === "function") {
          fn.callPortalBridgeAsync(function(cbId) {
            window.AndroidBridge.getTopicTaxonomyJsonAsync(cbId);
          }, "").then(function(rawTax) {
            if (!rawTax) return;
            try {
              const parsed = JSON.parse(rawTax);
              if (parsed && typeof parsed === "object") state.portalTopicTaxonomy = parsed;
            } catch (_e) {
            }
          });
          return;
        }
        if (window.AndroidBridge && typeof window.AndroidBridge.getTopicTaxonomyJson === "function") {
          const rawTax = window.AndroidBridge.getTopicTaxonomyJson();
          if (rawTax) {
            const parsed = JSON.parse(rawTax);
            if (parsed && typeof parsed === "object") {
              state.portalTopicTaxonomy = parsed;
              return;
            }
          }
        }
        if (typeof fetch === "function") {
          fetch("./notes_data/topic_taxonomy.json").then((r2) => r2.ok ? r2.json() : {}).then((data) => {
            if (data && typeof data === "object") state.portalTopicTaxonomy = data;
          }).catch(() => {
          });
        }
      } catch (e) {
      }
    })();
    let qrSprintTimer = null;
    function syncIndeterminateCheckboxesPortal() {
      document.querySelectorAll('input[type="checkbox"][data-indeterminate="true"]').forEach((cb) => {
        cb.indeterminate = true;
      });
    }
    function renderActivePortalMode() {
      if (MODE === "tests") {
        if (state.activeTest) fn.renderLiveCbt();
        else fn.renderTestsView();
      } else if (MODE === "revision") {
        fn.renderRevisionView();
      } else if (MODE === "notices") {
        fn.renderNoticesView();
      } else {
        fn.renderDashboard();
      }
      syncIndeterminateCheckboxesPortal();
      if (typeof fn.syncPortalOverlayScrollLockAndFocus === "function") fn.syncPortalOverlayScrollLockAndFocus();
    }
    function rerenderPortalPreservingScroll(selector) {
      const el = selector ? document.querySelector(selector) : null;
      const prevTop = el ? el.scrollTop : 0;
      renderActivePortalMode();
      const nextEl = selector ? document.querySelector(selector) : null;
      if (nextEl && prevTop > 0) nextEl.scrollTop = prevTop;
    }
    function stopQrSprintTimer() {
      if (qrSprintTimer) {
        clearInterval(qrSprintTimer);
        qrSprintTimer = null;
      }
    }
    function stopQrAutoPlay() {
      if (state.qrAutoPlayTimer) {
        clearInterval(state.qrAutoPlayTimer);
        state.qrAutoPlayTimer = null;
      }
      state.qrAutoPlayRunning = false;
    }
    function clearPortalObjKeys(obj) {
      if (!obj || typeof obj !== "object") return;
      Object.keys(obj).forEach((k) => {
        delete obj[k];
      });
    }
    function resetQrScopeState(clearAnswers) {
      stopQrAutoPlay();
      stopSpeechReadAloud();
      stopQrSprintTimer();
      if (state.portalDiagWrongTimer) {
        clearTimeout(state.portalDiagWrongTimer);
        state.portalDiagWrongTimer = null;
      }
      if (state.portalMatchWrongTimer) {
        clearTimeout(state.portalMatchWrongTimer);
        state.portalMatchWrongTimer = null;
      }
      state.qrTopicFilter = "";
      state.qrCardIdx = 0;
      state.qrCardFlipped = false;
      state.qrDueIdx = 0;
      state.qrDueFlipped = false;
      state.qrAutoPlayIdx = 0;
      state.qrDiagramIdx = 0;
      state.qrTfIdx = 0;
      state.qrFillIdx = 0;
      state.qrSprint = null;
      state.qrMatch = null;
      state.portalChapterQuiz = null;
      if (clearAnswers) {
        state.qrTfAnswers = {};
        state.qrFillAnswers = {};
        state.qrFillRevealed = {};
        state.qrFillGraded = {};
        clearPortalObjKeys(state.qrDiagramRevealed);
        clearPortalObjKeys(state.qrDiagramMatchMatched);
        clearPortalObjKeys(state.qrDiagramMatchSelectedPin);
        clearPortalObjKeys(state.qrDiagramMatchSelectedLabel);
        clearPortalObjKeys(state.qrDiagramMatchLastMatched);
        clearPortalObjKeys(state.qrDiagramMatchWrong);
        clearPortalObjKeys(state.qrDiagramMatchMistakes);
        clearPortalObjKeys(state.qrDiagramQuizState);
      }
    }
    function recordMistakeMcq(subjectId, chapterId, m, meta) {
      if (!m || !m.question) return;
      const cid = chapterId || m.chapterId || 1;
      const id = `${subjectId}_${cid}_${_sharedHashStr(String(m.question).slice(0, 80))}`;
      const quickRev = state.quickRev;
      const existingIdx = quickRev.mistakes.findIndex((x) => x.id === id);
      const resolved = meta && meta.subTopicLabel ? meta : fn.resolveQuestionSubTopicPortal(subjectId, cid, `${m.question || ""} ${m.questionEn || ""}`, fn.useEnglishFor(subjectId));
      const entry = {
        id,
        subjectId,
        chapterId: cid,
        kind: "mcq",
        question: m.question || "",
        questionEn: m.questionEn || "",
        options: Array.isArray(m.options) ? m.options : [],
        optionsEn: Array.isArray(m.optionsEn) ? m.optionsEn : [],
        correctIndex: Number.isInteger(m.correctIndex) ? m.correctIndex : 0,
        explanation: m.explanation || "",
        explanationEn: m.explanationEn || "",
        subTopicId: resolved.subTopicId || "",
        subTopicCode: resolved.subTopicCode || "",
        subTopicLabel: resolved.subTopicLabel || "",
        unitLabel: resolved.unitLabel || "",
        year: m.year || "",
        missedAt: Date.now()
      };
      if (existingIdx >= 0) quickRev.mistakes.splice(existingIdx, 1);
      quickRev.mistakes.unshift(entry);
      // Deduplicate safety: if another mistake entry has the same question text,
      // drop the older one so Titli/Horse-style data merge never surfaces.
      const deduped = [];
      const seenQ = new Set();
      for (const m of quickRev.mistakes) {
        const qKey = String(m.question || m.questionEn || "").trim().toLowerCase();
        if (!qKey || seenQ.has(qKey)) continue;
        seenQ.add(qKey);
        deduped.push(m);
      }
      if (deduped.length !== quickRev.mistakes.length) {
        quickRev.mistakes = deduped;
      }
      quickRev.mistakes = quickRev.mistakes.slice(0, 80);
      persistQuickRev();
    }
    function recordSubjectiveMistakePortal(subjectId, chapterId, q2, kind, graded, meta) {
      if (!q2 || !q2.question) return;
      const cid = chapterId || q2.chapterId || 1;
      const id = `subj_${kind}_${subjectId}_${cid}_${_sharedHashStr(String(q2.question).slice(0, 80))}`;
      const quickRev = state.quickRev;
      const existingIdx = quickRev.mistakes.findIndex((x) => x.id === id);
      const resolved = meta && meta.subTopicLabel ? meta : fn.resolveQuestionSubTopicPortal(subjectId, cid, `${q2.question || ""} ${q2.questionEn || ""}`, fn.useEnglishFor(subjectId));
      const entry = {
        id,
        subjectId,
        chapterId: cid,
        kind,
        question: q2.question || "",
        questionEn: q2.questionEn || "",
        options: [],
        correctIndex: -1,
        modelPoints: fn.subjPointsList(q2, false),
        modelPointsEn: fn.subjPointsList(q2, true),
        missedPoints: graded && Array.isArray(graded.missedPoints) ? graded.missedPoints.slice(0, 6) : [],
        awardedScore: graded ? graded.score : 0,
        maxMarks: graded ? graded.maxMarks : kind === "long" ? 5 : 2,
        subTopicId: resolved.subTopicId || "",
        subTopicCode: resolved.subTopicCode || "",
        subTopicLabel: resolved.subTopicLabel || "",
        unitLabel: resolved.unitLabel || "",
        year: q2.year || "",
        missedAt: Date.now()
      };
      if (existingIdx >= 0) quickRev.mistakes.splice(existingIdx, 1);
      quickRev.mistakes.unshift(entry);
      // Deduplicate safety: if another mistake entry has the same question text,
      // drop the older one so Titli/Horse-style data merge never surfaces.
      const deduped = [];
      const seenQ = new Set();
      for (const m of quickRev.mistakes) {
        const qKey = String(m.question || m.questionEn || "").trim().toLowerCase();
        if (!qKey || seenQ.has(qKey)) continue;
        seenQ.add(qKey);
        deduped.push(m);
      }
      if (deduped.length !== quickRev.mistakes.length) {
        quickRev.mistakes = deduped;
      }
      quickRev.mistakes = quickRev.mistakes.slice(0, 80);
      persistQuickRev();
    }
    function clearMistakeById(id) {
      const quickRev = state.quickRev;
      const before = quickRev.mistakes.length;
      quickRev.mistakes = quickRev.mistakes.filter((x) => x.id !== id);
      if (quickRev.mistakes.length !== before) persistQuickRev();
    }
    function buildChapterFlashcards(subjectId, chapter) {
      if (!chapter) return [];
      const isUrdu = fn.isUrduSubjectPortal(subjectId);
      const useEn = fn.useEnglishFor(subjectId);
      const cards = [];
      if (!useEn && Array.isArray(chapter.definitions)) {
        chapter.definitions.slice(0, 8).forEach((d, i) => {
          if (!d || !d.term || !d.definition) return;
          cards.push({
            id: `${subjectId}_c${chapter.id}_def_${i}`,
            tag: isUrdu ? "اصطلاح" : "परिभाषा (Definition)",
            front: d.englishTerm ? `${d.term} (${d.englishTerm})` : d.term,
            back: d.definition
          });
        });
      }
      const facts = useEn && Array.isArray(chapter.importantFactsEn) && chapter.importantFactsEn.length ? chapter.importantFactsEn : Array.isArray(chapter.importantFacts) ? chapter.importantFacts : [];
      facts.slice(0, 10).forEach((f, i) => {
        const text = String(f || "").trim();
        if (!text) return;
        const sepIdx = text.indexOf(":") > 2 && text.indexOf(":") < 65 ? text.indexOf(":") : text.indexOf("—") > 2 && text.indexOf("—") < 65 ? text.indexOf("—") : -1;
        cards.push({
          id: `${subjectId}_c${chapter.id}_fact_${i}`,
          tag: isUrdu ? "اہم نکتہ" : useEn ? "VVI Formula / Fact" : "VVI सूत्र / तथ्य",
          front: sepIdx > 0 ? text.slice(0, sepIdx).trim() : useEn ? `Key Concept #${i + 1} — ${fn.chapterDisplayTitle(chapter, true)}` : `मुख्य तथ्य #${i + 1} — ${fn.chapterDisplayTitle(chapter, false)}`,
          back: sepIdx > 0 ? text.slice(sepIdx + 1).trim() : text
        });
      });
      const exp27 = chapter.expected2027;
      if (exp27 && typeof exp27 === "object") {
        const expMcqs = Array.isArray(exp27.mcqs) ? exp27.mcqs : [];
        expMcqs.slice(0, 5).forEach((m, i) => {
          const opts = fn.mcqOptionsList(m, useEn);
          const ans = opts[Number(m.correctIndex) || 0] || "";
          const expl = fn.mcqExplanationText(m, useEn);
          cards.push({
            id: `${subjectId}_c${chapter.id}_e27_${i}`,
            tag: isUrdu ? "🎯 2027 متوقع" : useEn ? "🎯 2027 Expected" : "🎯 2027 संभावित",
            front: fn.mcqQuestionText(m, useEn),
            back: ans + (expl ? " — " + expl : "")
          });
        });
      }
      (chapter.mcqs || []).slice(0, 12).forEach((m, i) => {
        const opts = fn.mcqOptionsList(m, useEn);
        const ans = opts[Number(m.correctIndex) || 0] || "";
        const expl = fn.mcqExplanationText(m, useEn);
        cards.push({
          id: `${subjectId}_c${chapter.id}_mcq_${i}`,
          tag: (m.year ? `[${m.year}] ` : "") + (isUrdu ? "معروضی PYQ" : useEn ? "PYQ Active Recall" : "PYQ त्वरित अभ्यास"),
          front: fn.mcqQuestionText(m, useEn),
          back: ans + (expl ? " — " + expl : "")
        });
      });
      const quickRev = state.quickRev;
      const priority = (card) => {
        const st = quickRev.cardMastery[card.id];
        if (st && st.status === "revise") return 0;
        if (!st) return 1;
        return 2;
      };
      return cards.sort((a, b) => priority(a) - priority(b));
    }
    function startRapidFireSprint(subjectId, chapterIdsOrId) {
      stopQrSprintTimer();
      const targetIds = Array.isArray(chapterIdsOrId) ? chapterIdsOrId.map(Number).filter(Boolean) : [Number(chapterIdsOrId || 1)].filter(Boolean);
      const targetSet = new Set(targetIds);
      const sub = fn.getSubjectFull(subjectId, targetIds);
      const allChs = sub.chapters || [];
      const selectedChs = allChs.filter((c) => targetSet.has(Number(c.id)));
      const primaryChId = targetIds[0] || (allChs[0] ? allChs[0].id : 1);
      const pool = [];
      const seen = /* @__PURE__ */ new Set();
      const pushQ = (m, cid, tag) => {
        const key = String(m.question || "").trim().slice(0, 75);
        if (!key || seen.has(key)) return;
        seen.add(key);
        pool.push(Object.assign({}, fn.sanitizeMcq(m), { chapterId: cid || m.chapterId || primaryChId, _tag: tag || "" }));
      };
      const scopedMistakes = state.quickRev.mistakes.filter((x) => x.subjectId === subjectId && (!targetSet.size || targetSet.has(Number(x.chapterId || 0))));
      const otherMistakes = state.quickRev.mistakes.filter((x) => x.subjectId === subjectId && targetSet.size && !targetSet.has(Number(x.chapterId || 0)));
      scopedMistakes.concat(otherMistakes).slice(0, 4).forEach((m) => pushQ(m, m.chapterId, "Mistake Retry"));
      const activePoolChs = selectedChs.length ? selectedChs : allChs.slice(0, 1);
      const chBuckets = activePoolChs.map((ch) => {
        const items = [];
        if (ch.expected2027 && Array.isArray(ch.expected2027.mcqs)) {
          ch.expected2027.mcqs.forEach((m) => items.push({ m, cid: ch.id, tag: `Ch ${ch.id} · 2027 Expected` }));
        }
        (ch.mcqs || []).forEach((m) => items.push({ m, cid: ch.id, tag: `Ch ${ch.id}` }));
        return _sharedSeededShuffle(items, Date.now() + ch.id * 19);
      });
      let progressed = true;
      let cursor = 0;
      while (progressed && pool.length < 24) {
        progressed = false;
        for (let bi = 0; bi < chBuckets.length && pool.length < 24; bi++) {
          const item = chBuckets[bi][cursor];
          if (item) {
            progressed = true;
            pushQ(item.m, item.cid, item.tag);
          }
        }
        cursor++;
      }
      if (pool.length < 10) {
        allChs.forEach((ch) => {
          if (pool.length >= 20) return;
          (ch.mcqs || []).slice(0, 4).forEach((m) => pushQ(m, ch.id, `Ch ${ch.id}`));
        });
      }
      const chosen = _sharedSeededShuffle(pool, Date.now()).slice(0, Math.min(10, pool.length));
      state.qrSprint = {
        subjectId,
        chapterId: primaryChId,
        chapterIds: targetIds.length ? targetIds : [primaryChId],
        mcqs: chosen,
        idx: 0,
        answers: {},
        remainingSec: 300,
        finished: false
      };
      qrSprintTimer = setInterval(function() {
        if (!state.qrSprint || state.qrSprint.finished) {
          stopQrSprintTimer();
          return;
        }
        state.qrSprint.remainingSec = Math.max(0, state.qrSprint.remainingSec - 1);
        const el = document.getElementById("qrSprintTimerEl");
        if (el) {
          el.textContent = "⏱ " + fn.formatTime(state.qrSprint.remainingSec);
          if (state.qrSprint.remainingSec <= 60) el.classList.add("low");
        }
        if (state.qrSprint.remainingSec <= 0) {
          finishRapidFireSprint();
        }
      }, 1e3);
      renderActivePortalMode();
    }
    function finishRapidFireSprint() {
      stopQrSprintTimer();
      const qrSprint = state.qrSprint;
      if (!qrSprint || qrSprint.finished) return;
      qrSprint.finished = true;
      let correct = 0;
      qrSprint.mcqs.forEach((m, i) => {
        const picked = qrSprint.answers[i];
        if (picked === Number(m.correctIndex)) {
          correct++;
          clearMistakeById(`${qrSprint.subjectId}_${m.chapterId || 1}_${_sharedHashStr(String(m.question).slice(0, 80))}`);
        } else if (picked !== void 0) {
          recordMistakeMcq(qrSprint.subjectId, m.chapterId || qrSprint.chapterId, m);
        }
      });
      const pct = qrSprint.mcqs.length ? Math.round(correct / qrSprint.mcqs.length * 100) : 0;
      state.quickRev.sprintsCompleted = (state.quickRev.sprintsCompleted || 0) + 1;
      if (pct > (state.quickRev.sprintBestScore || 0)) state.quickRev.sprintBestScore = pct;
      persistQuickRev();
      if (typeof fn.exitExamLockPortal === "function") fn.exitExamLockPortal();
      renderActivePortalMode();
    }
    function buildOneLiners(subjectId, chapter) {
      if (!chapter) return [];
      const isUrdu = fn.isUrduSubjectPortal(subjectId);
      const useEn = fn.useEnglishFor(subjectId);
      const items = [];
      const facts = useEn && Array.isArray(chapter.importantFactsEn) && chapter.importantFactsEn.length ? chapter.importantFactsEn : Array.isArray(chapter.importantFacts) ? chapter.importantFacts : [];
      facts.forEach((f, idx) => {
        const txt = String(f || "").trim();
        if (!txt) return;
        items.push({
          chapterId: chapter.id,
          tag: isUrdu ? `اہم نکتہ #${idx + 1}` : useEn ? `High-Yield Fact #${idx + 1}` : `महत्वपूर्ण तथ्य #${idx + 1}`,
          lead: txt,
          detail: fn.chapterDisplayTitle(chapter, useEn)
        });
      });
      if (!useEn && Array.isArray(chapter.definitions)) {
        chapter.definitions.slice(0, 8).forEach((d) => {
          if (!d || !d.term || !d.definition) return;
          items.push({
            chapterId: chapter.id,
            tag: isUrdu ? "اصطلاح" : "परिभाषा",
            lead: d.englishTerm ? `${d.term} (${d.englishTerm})` : d.term,
            detail: d.definition
          });
        });
      }
      const expMcqs = chapter.expected2027 && Array.isArray(chapter.expected2027.mcqs) ? chapter.expected2027.mcqs : [];
      expMcqs.slice(0, 6).forEach((m) => {
        const opts = fn.mcqOptionsList(m, useEn);
        items.push({
          chapterId: chapter.id,
          tag: isUrdu ? "🎯 2027 متوقع" : useEn ? "🎯 2027 Expected" : "🎯 2027 संभावित",
          lead: fn.mcqQuestionText(m, useEn),
          detail: "✓ " + (opts[Number(m.correctIndex) || 0] || "")
        });
      });
      (chapter.mcqs || []).slice(0, 10).forEach((m) => {
        const opts = fn.mcqOptionsList(m, useEn);
        items.push({
          chapterId: chapter.id,
          tag: m.year ? `PYQ [${m.year}]` : "Board PYQ",
          lead: fn.mcqQuestionText(m, useEn),
          detail: "✓ " + (opts[Number(m.correctIndex) || 0] || "")
        });
      });
      return items;
    }
    function containsUrduScript(text) {
      return /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/.test(String(text || ""));
    }
    const PORTAL_TTS_SPEEDS = [0.85, 1, 1.25];
    const PORTAL_PODCAST_SPEEDS = [1, 1.25, 1.5];
    function stopSpeechReadAloud() {
      state.portalTtsPlaying = false;
      state.portalTtsSource = "";
      try {
        if (window.AndroidBridge && typeof window.AndroidBridge.stopSpeaking === "function") {
          window.AndroidBridge.stopSpeaking();
        }
      } catch (_e) {
      }
      try {
        if (typeof window !== "undefined" && window.speechSynthesis && window.speechSynthesis.cancel) {
          window.speechSynthesis.cancel();
        }
      } catch (e) {
      }
    }
    function speakPortalOffline(rawText, langHint, sourceId) {
      const clean = String(rawText || "").replace(/<[^>]+>/g, " ").replace(/[*_`#]+/g, " ").replace(/\s+/g, " ").trim();
      if (!clean) return;
      if (!fn.isPortalFeatureActive("voice_tts")) return;
      const lang = containsUrduScript(clean) ? "ur" : langHint === "ur" ? "ur" : langHint === "en" ? "en" : "hi";
      stopSpeechReadAloud();
      state.portalTtsPlaying = true;
      state.portalTtsSource = sourceId || "portal";
      try {
        if (window.AndroidBridge && typeof window.AndroidBridge.speakText === "function") {
          window.AndroidBridge.speakText(clean, lang, state.portalTtsRate);
          return;
        }
      } catch (_e) {
      }
      try {
        if (typeof window !== "undefined" && window.speechSynthesis && typeof SpeechSynthesisUtterance !== "undefined") {
          const u = new SpeechSynthesisUtterance(clean.slice(0, 3200));
          u.lang = lang === "ur" ? "ur-PK" : lang === "en" ? "en-IN" : "hi-IN";
          u.rate = state.portalTtsRate;
          u.onend = function() {
            const wasPodcast = state.portalTtsSource === "chapter_podcast";
            state.portalTtsPlaying = false;
            state.portalTtsSource = "";
            if (wasPodcast && state.portalChapterPodcast.playing && !state.portalChapterPodcast.paused) {
              advancePortalPodcastItem();
              return;
            }
            if (MODE === "revision") fn.renderRevisionView();
          };
          u.onerror = function() {
            state.portalTtsPlaying = false;
            state.portalTtsSource = "";
          };
          window.speechSynthesis.speak(u);
        } else {
          state.portalTtsPlaying = false;
          state.portalTtsSource = "";
        }
      } catch (_e) {
        state.portalTtsPlaying = false;
        state.portalTtsSource = "";
      }
    }
    function setPortalTtsRate(nextRate) {
      const valid = nextRate === 0.85 || nextRate === 1 || nextRate === 1.25 || nextRate === 1.5 ? nextRate : 1;
      state.portalTtsRate = valid;
      try {
        localStorage.setItem("bseb_portal_tts_rate", String(valid));
      } catch (_e) {
      }
    }
    function cyclePortalTtsRate() {
      const idx = PORTAL_TTS_SPEEDS.indexOf(state.portalTtsRate);
      setPortalTtsRate(PORTAL_TTS_SPEEDS[(idx + 1) % PORTAL_TTS_SPEEDS.length]);
    }
    function buildPortalChapterPodcastItems(subjectId, ch) {
      if (!ch) return [];
      const isUr = fn.isUrduSubjectPortal(subjectId);
      const useEn = fn.useEnglishFor(subjectId);
      const lang = isUr ? "ur" : useEn ? "en" : "hi";
      const items = [];
      const chTitle = isUr ? ch.titleHindi || ch.title || "" : fn.chapterDisplayTitle(ch, useEn);
      const overview = useEn && ch.overviewEn ? ch.overviewEn : ch.overview || "";
      if (overview) {
        items.push({
          label: fn.t("Chapter Overview", "अध्याय सारांश"),
          text: `${chTitle}. ${overview}`,
          lang
        });
      }
      const facts = useEn && Array.isArray(ch.importantFactsEn) && ch.importantFactsEn.length ? ch.importantFactsEn : Array.isArray(ch.importantFacts) ? ch.importantFacts : [];
      facts.slice(0, 8).forEach(function(f, idx) {
        const txt = String(f || "").trim();
        if (txt) {
          items.push({
            label: fn.t(`VVI Fact ${idx + 1}`, `VVI तथ्य ${idx + 1}`),
            text: txt,
            lang
          });
        }
      });
      const groups = useEn && Array.isArray(ch.keyPointGroupsEn) && ch.keyPointGroupsEn.length ? ch.keyPointGroupsEn : Array.isArray(ch.keyPointGroups) ? ch.keyPointGroups : [];
      groups.slice(0, 8).forEach(function(g) {
        const pts = (Array.isArray(g.points) ? g.points : []).filter(Boolean).slice(0, 4);
        if (pts.length > 0) {
          items.push({
            label: String(g.heading || fn.t("Key Concept", "मुख्य अवधारणा")).slice(0, 44),
            text: `${g.heading || ""}. ${pts.join(". ")}`,
            lang
          });
        }
      });
      const expMcqs = ch.expected2027 && Array.isArray(ch.expected2027.mcqs) && ch.expected2027.mcqs.length ? ch.expected2027.mcqs : Array.isArray(ch.mcqs) ? ch.mcqs : [];
      expMcqs.slice(0, 6).forEach(function(m, idx) {
        const q2 = fn.mcqQuestionText(m, useEn);
        const opts = fn.mcqOptionsList(m, useEn);
        const ans = opts[Number(m.correctIndex) || 0] || "";
        if (q2 && ans) {
          items.push({
            label: fn.t(`Board VVI Q${idx + 1}`, `बोर्ड VVI प्रश्न ${idx + 1}`),
            text: `${q2}. ${useEn ? "Correct answer:" : isUr ? "درست جواب:" : "सही उत्तर:"} ${ans}`,
            lang
          });
        }
      });
      return items;
    }
    function playPortalPodcastAt(index) {
      const pod = state.portalChapterPodcast;
      if (!pod.items.length) {
        stopPortalPodcast(false);
        return;
      }
      const safeIdx = Math.max(0, Math.min(pod.items.length - 1, index));
      pod.index = safeIdx;
      pod.playing = true;
      pod.paused = false;
      setPortalTtsRate(pod.rate);
      const item = pod.items[safeIdx];
      speakPortalOffline(item.text, item.lang, "chapter_podcast");
      if (MODE === "revision") fn.renderRevisionView();
    }
    function advancePortalPodcastItem() {
      const pod = state.portalChapterPodcast;
      if (!pod.playing || pod.paused) return;
      if (pod.index + 1 < pod.items.length) {
        playPortalPodcastAt(pod.index + 1);
      } else {
        pod.playing = false;
        pod.paused = false;
        pod.index = 0;
        state.portalTtsPlaying = false;
        state.portalTtsSource = "";
        fn.triggerCompletionPop(fn.t("🎧 Chapter Audio Revision Complete!", "🎧 अध्याय ऑडियो रिवीज़न पूर्ण!"));
        if (MODE === "revision") fn.renderRevisionView();
      }
    }
    function stopPortalPodcast(skipRender) {
      const pod = state.portalChapterPodcast;
      pod.playing = false;
      pod.paused = false;
      stopSpeechReadAloud();
      if (!skipRender && MODE === "revision") fn.renderRevisionView();
    }
    function togglePortalPodcast(subjectId, ch) {
      if (!ch) return;
      const pod = state.portalChapterPodcast;
      const isSame = pod.subjectId === subjectId && pod.chapterId === ch.id && pod.items.length > 0;
      if (isSame && pod.playing && !pod.paused) {
        pod.paused = true;
        pod.playing = false;
        stopSpeechReadAloud();
        if (MODE === "revision") fn.renderRevisionView();
        return;
      }
      if (!isSame) {
        const items = buildPortalChapterPodcastItems(subjectId, ch);
        if (!items.length) return;
        pod.subjectId = subjectId;
        pod.chapterId = ch.id;
        pod.items = items;
        pod.index = 0;
      }
      playPortalPodcastAt(pod.index);
    }
    function setPortalPodcastSpeed(rate) {
      const pod = state.portalChapterPodcast;
      const valid = rate === 1.25 || rate === 1.5 ? rate : 1;
      pod.rate = valid;
      setPortalTtsRate(valid);
      if (pod.playing && !pod.paused) {
        playPortalPodcastAt(pod.index);
      } else if (MODE === "revision") {
        fn.renderRevisionView();
      }
    }
    function renderPortalChapterPodcastCardHtml(subjectId, ch) {
      if (!ch) return "";
      const pod = state.portalChapterPodcast;
      const isThis = pod.subjectId === subjectId && pod.chapterId === ch.id && pod.items.length > 0;
      const previewItems = isThis ? pod.items : buildPortalChapterPodcastItems(subjectId, ch);
      if (!previewItems.length) return "";
      const totalPts = previewItems.length;
      const currentIdx = isThis ? Math.min(pod.index, totalPts - 1) : 0;
      const isPlayingHere = isThis && pod.playing && !pod.paused;
      const isPausedHere = isThis && pod.paused;
      const currentItem = previewItems[currentIdx];
      const progressPct = isThis ? Math.round((currentIdx + (isPlayingHere ? 1 : 0)) / Math.max(1, totalPts) * 100) : 0;
      const previewText = String(currentItem && currentItem.text || "");
      return `
      <div class="podcast-player-card ${isPlayingHere ? "is-playing" : ""}" role="region" aria-label="${fn.t("Hands-Free Chapter Audio Podcast", "हैंड्स-फ्री अध्याय ऑडियो पॉडकास्ट")}">
        <div class="podcast-player-top">
          <div class="podcast-player-head">
            <span class="podcast-icon-badge" aria-hidden="true">${isPlayingHere ? "🔊" : "🎧"}</span>
            <div class="podcast-titles">
              <div class="podcast-title-row">
                <span class="podcast-title">${fn.t("Listen Chapter · Hands-Free VVI Podcast", "अध्याय सुनें · हैंड्स-फ्री VVI पॉडकास्ट")}</span>
                <span class="podcast-count-pill">${currentIdx + 1} / ${totalPts} ${fn.t("VVI Pts", "VVI बिंदु")}</span>
              </div>
              <div class="podcast-sub">
                ${isPlayingHere || isPausedHere ? `${isPlayingHere ? "▶" : "⏸"} <strong>${fn.esc(currentItem && currentItem.label || "")}:</strong> ${fn.esc(previewText.slice(0, 72))}${previewText.length > 72 ? "…" : ""}` : fn.t("Play all chapter VVI facts, key concepts & expected board answers offline", "अध्याय के सभी VVI तथ्य, मुख्य बिंदु और संभावित उत्तर ऑफ़लाइन सुनें")}
              </div>
            </div>
          </div>
          <div class="podcast-speed-group" role="group" aria-label="${fn.t("Audio Playback Speed", "ऑडियो गति")}">
            ${PORTAL_PODCAST_SPEEDS.map(function(spd) {
        return `<button type="button" class="podcast-speed-btn ${Math.abs(pod.rate - spd) < 0.05 ? "active" : ""}" data-rev-action="podcast-speed" data-podcast-speed="${spd}">${spd === 1 ? "1.0x" : spd + "x"}</button>`;
      }).join("")}
          </div>
        </div>
        <div class="podcast-progress-track" aria-hidden="true">
          <div class="podcast-progress-fill" style="width:${progressPct}%;"></div>
        </div>
        <div class="podcast-controls-row">
          <button type="button" class="btn btn-sm podcast-ctl-btn" data-rev-action="podcast-prev" ${!isThis || currentIdx <= 0 ? "disabled" : ""}>⏮ ${fn.t("Prev", "पिछला")}</button>
          <button type="button" class="btn btn-primary btn-sm podcast-play-btn" data-rev-action="podcast-toggle">
            ${isPlayingHere ? `⏸ ${fn.t("Pause", "रोकें")}` : isPausedHere ? `▶ ${fn.t("Resume VVI Audio", "जारी रखें")}` : `🎧 ${fn.t("Play All VVI Points", "सभी VVI बिंदु सुनें")}`}
          </button>
          <button type="button" class="btn btn-sm podcast-ctl-btn" data-rev-action="podcast-next" ${!isThis || currentIdx >= totalPts - 1 ? "disabled" : ""}>${fn.t("Next", "अगला")} ⏭</button>
          ${isPlayingHere || isPausedHere ? `<button type="button" class="btn btn-sm podcast-stop-btn" data-rev-action="podcast-stop">⏹ ${fn.t("Stop", "बंद")}</button>` : ""}
        </div>
      </div>
    `;
    }
    function speakAutoPlayItem(item, subjectId) {
      if (!state.qrAutoPlayAudio || !item) return;
      const text = `${item.lead || ""}. ${item.detail || ""}`.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      if (!text) return;
      const lang = fn.isUrduSubjectPortal(subjectId) ? "ur" : fn.useEnglishFor(subjectId) ? "en" : "hi";
      speakPortalOffline(text, lang, "autoplay");
    }
    const PORTAL_CUSTOM_FC_KEY = "bseb_custom_flashcards_v1";
    function loadCustomFlashcardsPortal() {
      try {
        let raw = "";
        if (window.AndroidBridge && typeof window.AndroidBridge.getCustomFlashcardsJson === "function") {
          raw = String(window.AndroidBridge.getCustomFlashcardsJson() || "");
        }
        if (!raw) raw = localStorage.getItem(PORTAL_CUSTOM_FC_KEY) || localStorage.getItem("bseb_custom_snap_flashcards_v1") || "[]";
        const arr = JSON.parse(raw);
        if (!Array.isArray(arr)) return [];
        return arr.filter((x) => x && x.id && x.subjectId && x.front && x.back);
      } catch (_e) {
        return [];
      }
    }
    function saveCustomFlashcardsPortal(list) {
      const trimmed = (Array.isArray(list) ? list : []).slice(0, 120);
      const json = JSON.stringify(trimmed);
      try {
        localStorage.setItem(PORTAL_CUSTOM_FC_KEY, json);
      } catch (_e) {
      }
      try {
        if (window.AndroidBridge && typeof window.AndroidBridge.saveCustomFlashcardsJson === "function") {
          window.AndroidBridge.saveCustomFlashcardsJson(json);
        }
      } catch (_e) {
      }
    }
    state.formulaSheetOpen = false;
    state.formulaSheetSubjectId = "physics";
    state.formulaSheetUnitKey = "ALL";
    state.formulaSheetHideRhs = false;
    state.formulaSheetRevealed = {};
    const PORTAL_FP_TABS = _SHARED_FORMULA_SUBJECT_TABS.map((tItem) => ({
      id: tItem.id,
      icon: tItem.icon,
      en: tItem.labelEn,
      hi: tItem.labelHi
    }));
    const PORTAL_CURATED_FORMULAS = Object.keys(_SHARED_CURATED_FORMULA_BANK).reduce((acc, subKey) => {
      acc[subKey] = (_SHARED_CURATED_FORMULA_BANK[subKey] || []).map((entry) => ({
        id: entry.id,
        unitId: entry.unitId,
        unitEn: entry.unitLabelEn,
        unitHi: entry.unitLabelHi,
        ch: entry.chapterTag,
        nameEn: entry.nameEn,
        nameHi: entry.nameHi,
        lhs: entry.lhsHtml,
        op: entry.op,
        rhs: entry.rhsHtml,
        speech: entry.speechText,
        si: entry.siUnit,
        tipEn: entry.vviTipEn,
        tipHi: entry.vviTipHi
      }));
      return acc;
    }, {});
    function splitFormulaExprPortal(raw) {
      return _sharedSplitFormulaExpression(raw);
    }
    function extractFormulaItemsForChapterPortal(ch, useEn) {
      const out = [];
      const seen = /* @__PURE__ */ new Set();
      const push = (txt) => {
        const clean = String(txt || "").replace(/\s+/g, " ").trim();
        if (clean.length < 4) return;
        const k = clean.toLowerCase().slice(0, 72);
        if (seen.has(k)) return;
        seen.add(k);
        out.push(clean);
      };
      const facts = useEn && Array.isArray(ch.importantFactsEn) && ch.importantFactsEn.length ? ch.importantFactsEn : Array.isArray(ch.importantFacts) ? ch.importantFacts : [];
      facts.forEach((f) => push(f));
      const groups = useEn && Array.isArray(ch.keyPointGroupsEn) && ch.keyPointGroupsEn.length ? ch.keyPointGroupsEn : Array.isArray(ch.keyPointGroups) ? ch.keyPointGroups : [];
      groups.forEach((g) => {
        (g.points || []).forEach((p) => {
          if (/[=∝→λμεπΩ∆°²³]|SI|unit|मात्रक|सूत्र|नियम|Law|Formula|Constant|नियतांक|فرمولا/i.test(String(p || ""))) {
            push(`${g.heading ? g.heading + ": " : ""}${p}`);
          }
        });
      });
      const tbl = useEn && ch.tableEn ? ch.tableEn : ch.table;
      if (tbl && Array.isArray(tbl.rows)) {
        expandPairedTableRowsPortal(tbl).slice(0, 6).forEach((entry) => {
          const r2 = entry.row;
          if (Array.isArray(r2) && r2.length >= 2) push(`${r2[0]} → ${r2.slice(1).join(" | ")}`);
        });
      }
      return out.slice(0, 6);
    }
    function buildFormulaPocketDataPortal(subjectId, unitKey) {
      const safeSub = ["physics", "chemistry", "biology", "mathematics"].includes(subjectId) ? subjectId : "physics";
      const useEn = fn.useEnglishFor(safeSub);
      const curatedAll = PORTAL_CURATED_FORMULAS[safeSub] || [];
      const units = [];
      const uSet = /* @__PURE__ */ new Set();
      curatedAll.forEach((item) => {
        if (!uSet.has(item.unitId)) {
          uSet.add(item.unitId);
          units.push({ id: item.unitId, label: useEn ? item.unitEn : item.unitHi });
        }
      });
      const activeUnit = unitKey && unitKey !== "ALL" && uSet.has(unitKey) ? unitKey : "ALL";
      const curated = activeUnit === "ALL" ? curatedAll : curatedAll.filter((x) => x.unitId === activeUnit);
      let cards = [];
      try {
        const subSummary = fn.subjectSummaryById(safeSub);
        const chSums = subSummary && Array.isArray(subSummary.chapterSummaries) ? subSummary.chapterSummaries : [];
        const fullSub = fn.getSubjectFull(safeSub, chSums.map((cs) => cs.id)) || fn.loadSubjectFull(safeSub) || { chapters: [] };
        cards = (fullSub.chapters || []).map((ch) => ({
          chapterId: ch.id,
          title: fn.chapterDisplayTitle(ch, useEn),
          items: extractFormulaItemsForChapterPortal(ch, useEn)
        })).filter((x) => x.items.length > 0);
      } catch (_e) {
        cards = [];
      }
      return { subjectId: safeSub, useEn, units, curated, cards };
    }
    window.openFormulaPocketSheet = function(subjectId, unitKey) {
      const candidate = subjectId || state.qrSubjectId || "physics";
      state.formulaSheetSubjectId = ["physics", "chemistry", "biology", "mathematics"].includes(candidate) ? candidate : "physics";
      state.formulaSheetUnitKey = unitKey || "ALL";
      state.formulaSheetRevealed = {};
      state.formulaSheetOpen = true;
      renderActivePortalMode();
    };
    function renderPortalExtraModalsHtml() {
      let out = "";
      if (state.snapModalOpen) {
        const subs = fn.loadSubjectsIndex();
        const activeSub = fn.subjectSummaryById(state.snapSubjectId || state.qrSubjectId) || subs[0];
        const subId = activeSub ? activeSub.id : state.qrSubjectId || "biology";
        const chSums = activeSub && activeSub.chapterSummaries ? activeSub.chapterSummaries : [];
        if (!chSums.some((c) => c.id === state.snapChapterId) && chSums[0]) state.snapChapterId = chSums[0].id;
        const isUr = fn.isUrduSubjectPortal(subId) || containsUrduScript(state.snapFront) || containsUrduScript(state.snapBack);
        const savedList = loadCustomFlashcardsPortal().filter((c) => c.subjectId === subId);
        out += `
        <div class="portal-modal-backdrop" id="portalSnapBackdrop">
          <div class="portal-modal-card" role="dialog" aria-modal="true" aria-label="${fn.t("Snap-to-Flashcard (Photo OCR)", "स्नैप-टू-फ़्लैशकार्ड (फ़ोटो OCR)")}">
            ${fn.renderPortalModalHeadHtml(
          `📷 ${fn.t("Snap-to-Flashcard (Photo OCR)", "स्नैप-टू-फ़्लैशकार्ड (फ़ोटो OCR)")}`,
          "btnCloseSnapModal",
          fn.t("Scan Hindi, English or Urdu notes directly into your personal flashcards.", "हिंदी, English या उर्दू नोट्स स्कैन कर सीधे पर्सनल फ़्लैशकार्ड बनाएं।")
        )}
            <input type="file" id="portalSnapWebOcrFile" accept="image/*" capture="environment" style="display:none;" />
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
              <select id="portalSnapSubjectSel" style="flex:1;min-width:130px;padding:6px 8px;border-radius:8px;border:1px solid var(--border);background:var(--bg-soft,#f8fafc);color:var(--ink);">
                ${subs.map((s) => `<option value="${fn.escAttr(s.id)}" ${s.id === subId ? "selected" : ""}>${fn.esc(fn.formatSubjectName(s))}</option>`).join("")}
              </select>
              <select id="portalSnapChapterSel" style="flex:1.4;min-width:150px;padding:6px 8px;border-radius:8px;border:1px solid var(--border);background:var(--bg-soft,#f8fafc);color:var(--ink);">
                ${chSums.map((c) => `<option value="${c.id}" ${c.id === state.snapChapterId ? "selected" : ""}>Ch ${c.id}. ${fn.esc(fn.chapterDisplayTitle(c, fn.useEnglishFor(subId)).slice(0, 32))}</option>`).join("")}
              </select>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
              ${fn.isPortalFeatureActive("ocr_tools") ? `<button type="button" class="btn btn-primary btn-sm" id="btnTriggerSnapOcr">📷 ${fn.t("Scan Photo (Hindi / English / Urdu)", "फ़ोटो स्कैन करें (हिंदी / English / Urdu)")}</button>` : ""}
              <button type="button" class="btn btn-sm" id="btnClearSnapFields">↺ ${fn.t("Clear", "साफ़ करें")}</button>
            </div>
            ${state.snapStatus ? `<div style="font-size:11.4px;font-weight:700;color:var(--brand);margin-bottom:6px;">${fn.esc(state.snapStatus)}</div>` : ""}
            <div style="margin-bottom:8px;">
              <div style="font-size:11.4px;font-weight:800;margin-bottom:3px;">${fn.t("Front (Question / Formula Title)", "फ्रंट (प्रश्न / सूत्र शीर्षक)")}</div>
              <textarea id="portalSnapFront" class="snap-fc-textarea ${isUr ? "rtl-urdu" : ""}" dir="${isUr ? "rtl" : "ltr"}" ${isUr ? 'lang="ur"' : ""} style="min-height:48px;" placeholder="${fn.t("e.g., State Gauss Theorem & SI Unit...", "जैसे: गॉस प्रमेय का सूत्र और मात्रक...")}">${fn.esc(state.snapFront)}</textarea>
            </div>
            <div style="margin-bottom:10px;">
              <div style="font-size:11.4px;font-weight:800;margin-bottom:3px;">${fn.t("Back (Scanned Answer / Explanation)", "बैक (स्कैन किया उत्तर / व्याख्या)")}</div>
              <textarea id="portalSnapBack" class="snap-fc-textarea ${isUr ? "rtl-urdu" : ""}" dir="${isUr ? "rtl" : "ltr"}" ${isUr ? 'lang="ur"' : ""} placeholder="${fn.t("OCR scanned text appears here — edit before saving...", "OCR से स्कैन किया टेक्स्ट यहाँ दिखेगा — संपादित कर सहेजें...")}">${fn.esc(state.snapBack)}</textarea>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <span style="font-size:11.2px;color:var(--muted);">${fn.t("Saved in this subject:", "इस विषय में सहेजे कार्ड:")} <strong>${savedList.length}</strong></span>
              <button type="button" class="btn btn-ok btn-sm" id="btnSaveSnapFlashcard">💾 ${fn.t("Save Custom Flashcard", "फ़्लैशकार्ड सहेजें")}</button>
            </div>
            ${savedList.length ? `
              <div style="margin-top:10px;padding-top:8px;border-top:1px dashed var(--border);">
                <div style="font-size:11.4px;font-weight:800;margin-bottom:5px;">✨ ${fn.t("Your Personal Snap Cards", "आपके पर्सनल स्नैप कार्ड")}</div>
                ${savedList.slice(0, 6).map((fc) => `
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;padding:6px 8px;border:1px solid var(--border);border-radius:8px;margin-bottom:5px;background:var(--bg-soft,#f8fafc);">
                    <div style="min-width:0;flex:1;" ${containsUrduScript(fc.front + fc.back) ? 'dir="rtl" lang="ur"' : ""}>
                      <div style="font-size:11.8px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Ch ${fc.chapterId} · ${fn.escMath(fc.front)}</div>
                      <div style="font-size:11.2px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${fn.escMath(fc.back)}</div>
                    </div>
                    <button type="button" class="btn btn-sm" data-del-snap-fc="${fn.escAttr(fc.id)}">✕</button>
                  </div>`).join("")}
              </div>` : ""}
          </div>
        </div>`;
      }
      if (state.formulaSheetOpen) {
        const data = buildFormulaPocketDataPortal(state.formulaSheetSubjectId || state.qrSubjectId || "physics", state.formulaSheetUnitKey);
        const isReadingSheet = state.portalTtsPlaying && state.portalTtsSource === "formula_sheet";
        const hideRhs = state.formulaSheetHideRhs;
        const extraCards = state.formulaSheetUnitKey === "ALL" ? data.cards.slice(0, 6) : [];
        const totalRecallable = data.curated.length + extraCards.reduce((a, c) => a + Math.min(3, c.items.length), 0);
        const revealedCount = Object.keys(state.formulaSheetRevealed).filter((k) => state.formulaSheetRevealed[k]).length;
        const renderFpRow = (key, lhsHtml, op, rhsHtml) => {
          const isRev = !hideRhs || Boolean(state.formulaSheetRevealed[key]);
          if (!hideRhs) {
            return `<div class="fp-formula-row"><span class="fp-lhs">${lhsHtml}</span><span class="fp-op">${fn.esc(op)}</span><span class="fp-rhs">${rhsHtml}</span></div>`;
          }
          return `<button type="button" class="fp-formula-row recall-clickable ${isRev ? "recall-revealed" : ""}" data-fp-reveal-id="${fn.escAttr(key)}">
          <span class="fp-lhs">${lhsHtml}</span>
          <span class="fp-op">${fn.esc(op)}</span>
          ${isRev ? `<span class="fp-rhs">${rhsHtml}</span>` : `<span class="fp-rhs-hidden-wrap"><span class="fp-rhs">${rhsHtml}</span><span class="fp-rhs-tap-hint">👁 ${fn.t("Tap to Reveal", "देखने हेतु टैप")}</span></span>`}
        </button>`;
        };
        out += `
        <div class="portal-modal-backdrop" id="portalFormulaBackdrop">
          <div class="portal-modal-card" style="max-width:780px;" role="dialog" aria-modal="true" aria-label="${fn.t("All-Formula Pocket Sheet", "ऑल-फ़ॉर्मूला पॉकेट शीट")}">
            ${fn.renderPortalModalHeadHtml(
          `📐 ${fn.t("All-Formula Pocket Sheet", "ऑल-फ़ॉर्मूला पॉकेट शीट")}`,
          "btnCloseFormulaSheet",
          fn.t("1-Page Exam-Day Cheat Sheet · Formulas, SI Units, Constants & Board VVI Tips", "1-पेज परीक्षा-दिन चीट शीट · सूत्र, SI मात्रक, नियतांक व बोर्ड VVI टिप्स")
        )}
            <div class="fp-subject-pills">
              ${PORTAL_FP_TABS.map((tab) => `
                <button type="button" class="fp-subject-pill ${data.subjectId === tab.id ? "active" : ""}" data-portal-fp-sub="${tab.id}">
                  <span>${tab.icon}</span><span>${data.useEn ? tab.en : tab.hi}</span>
                </button>`).join("")}
            </div>
            <div class="fp-toolbar-row">
              <select id="portalFormulaUnitSel" style="flex:1;min-width:155px;padding:6px 8px;border-radius:8px;border:1px solid var(--border);background:var(--card);color:var(--ink);font-size:11.8px;font-weight:700;">
                <option value="ALL" ${state.formulaSheetUnitKey === "ALL" ? "selected" : ""}>${fn.t("All Units (Complete Sheet)", "सभी इकाइयाँ (पूर्ण शीट)")}</option>
                ${data.units.map((u) => `<option value="${fn.escAttr(u.id)}" ${state.formulaSheetUnitKey === u.id ? "selected" : ""}>${fn.esc(u.label)}</option>`).join("")}
              </select>
              <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                <button type="button" class="btn btn-sm fp-recall-btn ${hideRhs ? "active" : ""}" id="btnPortalToggleHideRhs">${hideRhs ? `👁 ${fn.t("Show All RHS", "सभी सूत्र दिखाएँ")}` : `👁 ${fn.t("Hide RHS to Test Memory", "याददाश्त टेस्ट (RHS छिपाएँ)")}`}</button>
                <button type="button" class="btn btn-sm" id="btnFormulaSheetListen">${isReadingSheet ? `⏹ ${fn.t("Stop", "रोकें")}` : `🔊 ${fn.t("Listen", "सुनें")}`}</button>
                <button type="button" class="tts-speed-btn active" id="btnFormulaSheetSpeed">⚡ ${state.portalTtsRate}x</button>
                <button type="button" class="btn btn-primary btn-sm" id="btnPrintFormulaPocket">📥 ${fn.t("Save 1-Page A4 PDF", "1-पेज A4 PDF सेव")}</button>
              </div>
            </div>
            ${hideRhs ? `
              <div class="fp-recall-banner">
                <span>🧠 ${fn.t(`Memory Test Active · Tap blurred formula to reveal (${revealedCount}/${totalRecallable})`, `मेमोरी टेस्ट चालू · छिपे सूत्र पर टैप करें (${revealedCount}/${totalRecallable})`)}</span>
                <div style="display:flex;gap:6px;">
                  <button type="button" class="btn btn-sm" id="btnPortalFpHideAll">↺ ${fn.t("Hide All", "सब छिपाएँ")}</button>
                  <button type="button" class="btn btn-sm" id="btnPortalFpRevealAll">✓ ${fn.t("Reveal All", "सब दिखाएँ")}</button>
                </div>
              </div>` : ""}
            <div class="formula-pocket-grid">
              ${data.curated.map((item) => `
                <div class="formula-pocket-card">
                  <div class="formula-pocket-ch"><span>${fn.esc(data.useEn ? item.nameEn : item.nameHi)}</span><span class="fp-ch-badge">${fn.esc(item.ch)}</span></div>
                  ${renderFpRow(item.id, item.lhs, item.op, item.rhs)}
                  <div class="fp-si-meta"><strong>${fn.t("SI Unit & Constants:", "SI मात्रक व नियतांक:")}</strong> ${fn.escMath(item.si)}</div>
                  <div class="fp-vvi-tip"><strong>⚡ ${fn.t("Board VVI Tip:", "बोर्ड VVI टिप:")}</strong> ${fn.escMath(data.useEn ? item.tipEn : item.tipHi)}</div>
                </div>`).join("")}
            </div>
            ${extraCards.length ? `
              <div class="fp-section-divider"><span>📚 ${fn.t("NCERT Chapter Quick-Facts & Laws", "NCERT अध्याय मुख्य सूत्र व नियम")}</span><span>${extraCards.length} ${fn.t("Chapters", "अध्याय")}</span></div>
              <div class="formula-pocket-grid">
                ${extraCards.map((c) => `
                  <div class="formula-pocket-card">
                    <div class="formula-pocket-ch"><span>Ch ${c.chapterId}. ${fn.esc(c.title)}</span><span class="fp-ch-badge">NCERT</span></div>
                    <ul>${c.items.slice(0, 3).map((it, idx) => {
          const sp = splitFormulaExprPortal(it);
          return `<li>${renderFpRow("pch-" + data.subjectId + "-" + c.chapterId + "-" + idx, fn.escMath(sp.lhs), sp.op, fn.escMath(sp.rhs))}</li>`;
        }).join("")}</ul>
                  </div>`).join("")}
              </div>` : ""}
          </div>
        </div>`;
      }
      return out;
    }
    function bindPortalExtraModalEvents() {
      fn.bindPortalBackdropClose("portalSnapBackdrop", function() {
        state.snapModalOpen = false;
        renderActivePortalMode();
      });
      const btnCloseSnap = document.getElementById("btnCloseSnapModal");
      if (btnCloseSnap) btnCloseSnap.onclick = function() {
        state.snapModalOpen = false;
        renderActivePortalMode();
      };
      const subSel = document.getElementById("portalSnapSubjectSel");
      if (subSel) {
        subSel.onchange = function() {
          state.snapSubjectId = subSel.value;
          const s = fn.subjectSummaryById(state.snapSubjectId);
          state.snapChapterId = s && s.chapterSummaries && s.chapterSummaries[0] ? s.chapterSummaries[0].id : 1;
          renderActivePortalMode();
        };
      }
      const chSel = document.getElementById("portalSnapChapterSel");
      if (chSel) chSel.onchange = function() {
        state.snapChapterId = Number(chSel.value || 1);
      };
      const fInp = document.getElementById("portalSnapFront");
      if (fInp) fInp.oninput = function() {
        state.snapFront = fInp.value;
      };
      const bInp = document.getElementById("portalSnapBack");
      if (bInp) bInp.oninput = function() {
        state.snapBack = bInp.value;
      };
      const btnClrSnap = document.getElementById("btnClearSnapFields");
      if (btnClrSnap) btnClrSnap.onclick = function() {
        state.snapFront = "";
        state.snapBack = "";
        state.snapStatus = "";
        renderActivePortalMode();
      };
      const webSnapFile = document.getElementById("portalSnapWebOcrFile");
      if (webSnapFile) {
        webSnapFile.onchange = async function() {
          const file = webSnapFile.files && webSnapFile.files[0];
          if (!file) return;
          state.snapStatus = fn.t("Scanning photo...", "फ़ोटो स्कैन हो रही है...");
          renderActivePortalMode();
          let found = "";
          try {
            if (typeof window.TextDetector === "function" && typeof createImageBitmap === "function") {
              const bmp = await createImageBitmap(file);
              const blocks = await new window.TextDetector().detect(bmp);
              found = blocks.map((b) => String(b && b.rawValue || "").trim()).filter(Boolean).join("\n").trim();
            }
          } catch (_e) {
          }
          if (found) {
            const lines = found.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
            if (!state.snapFront.trim() && lines.length >= 2) {
              state.snapFront = lines[0].slice(0, 140);
              state.snapBack = lines.slice(1).join("\n");
            } else {
              state.snapBack = state.snapBack.trim() ? `${state.snapBack.trim()}
${found}` : found;
            }
            state.snapStatus = fn.t("✓ Photo OCR scanned! Review & save.", "✓ फ़ोटो OCR स्कैन पूरा! सहेजें।");
          } else {
            state.snapStatus = fn.t("📷 Photo loaded. Full Hindi/English/Urdu OCR runs on Android APK.", "📷 फ़ोटो लोड हुई। पूर्ण OCR Android APK में चलता है।");
          }
          renderActivePortalMode();
        };
      }
      const btnScanSnap = document.getElementById("btnTriggerSnapOcr");
      if (btnScanSnap) {
        btnScanSnap.onclick = function() {
          if (window.AndroidBridge && typeof window.AndroidBridge.captureAndRecognizeAnswer === "function") {
            state.snapStatus = fn.t("Opening Camera / Gallery OCR (Hindi, English & Urdu)...", "कैमरा / गैलरी OCR खुल रहा है...");
            renderActivePortalMode();
            try {
              window.AndroidBridge.captureAndRecognizeAnswer("snap_flashcard");
              return;
            } catch (_e) {
            }
          }
          if (webSnapFile) {
            webSnapFile.value = "";
            webSnapFile.click();
          }
        };
      }
      const btnSaveSnap = document.getElementById("btnSaveSnapFlashcard");
      if (btnSaveSnap) {
        btnSaveSnap.onclick = function() {
          const frontTxt = String(state.snapFront || "").trim();
          const backTxt = String(state.snapBack || "").trim();
          if (!frontTxt && !backTxt) {
            state.snapStatus = fn.t("Please scan a photo or enter text first.", "कृपया पहले फ़ोटो स्कैन करें या टेक्स्ट लिखें।");
            renderActivePortalMode();
            return;
          }
          const subId = state.snapSubjectId || state.qrSubjectId || "biology";
          const cardFront = frontTxt || backTxt.split(/\r?\n/)[0].slice(0, 110);
          const cardBack = backTxt || frontTxt;
          const list = loadCustomFlashcardsPortal();
          list.unshift({
            id: "snap_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
            subjectId: subId,
            chapterId: Number(state.snapChapterId || 1),
            front: cardFront,
            back: cardBack,
            tag: "📷 Snap Card",
            createdAt: Date.now(),
            isUrdu: fn.isUrduSubjectPortal(subId) || containsUrduScript(cardFront + " " + cardBack)
          });
          saveCustomFlashcardsPortal(list);
          state.snapFront = "";
          state.snapBack = "";
          state.snapStatus = fn.t("✓ Saved to your Flashcards!", "✓ आपके फ़्लैशकार्ड में सहेजा गया!");
          fn.triggerCompletionPop(fn.t("Snap Flashcard Saved!", "स्नैप फ़्लैशकार्ड सहेजा गया!"));
          state.qrSubjectId = subId;
          state.qrChapterId = Number(state.snapChapterId || 1);
          state.qrCardIdx = 0;
          state.qrCardFlipped = false;
          renderActivePortalMode();
        };
      }
      document.querySelectorAll("[data-del-snap-fc]").forEach((btn) => {
        btn.onclick = function() {
          const id = this.getAttribute("data-del-snap-fc");
          const next = loadCustomFlashcardsPortal().filter((c) => c.id !== id);
          saveCustomFlashcardsPortal(next);
          renderActivePortalMode();
        };
      });
      const formBg = document.getElementById("portalFormulaBackdrop");
      if (formBg) {
        formBg.onclick = function(e) {
          if (e.target === formBg) {
            state.formulaSheetOpen = false;
            stopSpeechReadAloud();
            renderActivePortalMode();
          }
        };
      }
      const btnCloseForm = document.getElementById("btnCloseFormulaSheet");
      if (btnCloseForm) btnCloseForm.onclick = function() {
        state.formulaSheetOpen = false;
        stopSpeechReadAloud();
        renderActivePortalMode();
      };
      document.querySelectorAll("[data-portal-fp-sub]").forEach((btn) => {
        btn.onclick = function() {
          state.formulaSheetSubjectId = btn.getAttribute("data-portal-fp-sub") || "physics";
          state.formulaSheetUnitKey = "ALL";
          state.formulaSheetRevealed = {};
          renderActivePortalMode();
        };
      });
      const unitSel = document.getElementById("portalFormulaUnitSel");
      if (unitSel) unitSel.onchange = function() {
        state.formulaSheetUnitKey = unitSel.value || "ALL";
        state.formulaSheetRevealed = {};
        renderActivePortalMode();
      };
      const btnHideRhs = document.getElementById("btnPortalToggleHideRhs");
      if (btnHideRhs) btnHideRhs.onclick = function() {
        state.formulaSheetHideRhs = !state.formulaSheetHideRhs;
        state.formulaSheetRevealed = {};
        renderActivePortalMode();
      };
      const btnFpHideAll = document.getElementById("btnPortalFpHideAll");
      if (btnFpHideAll) btnFpHideAll.onclick = function() {
        state.formulaSheetRevealed = {};
        renderActivePortalMode();
      };
      const btnFpRevAll = document.getElementById("btnPortalFpRevealAll");
      if (btnFpRevAll) {
        btnFpRevAll.onclick = function() {
          const d = buildFormulaPocketDataPortal(state.formulaSheetSubjectId || state.qrSubjectId || "physics", state.formulaSheetUnitKey);
          const next = {};
          d.curated.forEach((item) => {
            next[item.id] = true;
          });
          if (state.formulaSheetUnitKey === "ALL") {
            d.cards.slice(0, 6).forEach((c) => {
              c.items.slice(0, 3).forEach((_, idx) => {
                next["pch-" + d.subjectId + "-" + c.chapterId + "-" + idx] = true;
              });
            });
          }
          state.formulaSheetRevealed = next;
          renderActivePortalMode();
        };
      }
      document.querySelectorAll("[data-fp-reveal-id]").forEach((btn) => {
        btn.onclick = function() {
          const k = btn.getAttribute("data-fp-reveal-id");
          if (!k) return;
          state.formulaSheetRevealed[k] = !state.formulaSheetRevealed[k];
          renderActivePortalMode();
        };
      });
      const btnFormListen = document.getElementById("btnFormulaSheetListen");
      if (btnFormListen) {
        btnFormListen.onclick = function() {
          if (state.portalTtsPlaying && state.portalTtsSource === "formula_sheet") {
            stopSpeechReadAloud();
            renderActivePortalMode();
            return;
          }
          const data = buildFormulaPocketDataPortal(state.formulaSheetSubjectId || state.qrSubjectId || "physics", state.formulaSheetUnitKey);
          const speechTxt = data.curated.map((c) => `${data.useEn ? c.nameEn : c.nameHi}. ${c.speech}`).join(" ");
          const lang = data.useEn ? "en" : "hi";
          if (speechTxt) speakPortalOffline(speechTxt, lang, "formula_sheet");
          renderActivePortalMode();
        };
      }
      const btnFormSpd = document.getElementById("btnFormulaSheetSpeed");
      if (btnFormSpd) {
        btnFormSpd.onclick = function() {
          cyclePortalTtsRate();
          renderActivePortalMode();
        };
      }
      const btnPrintForm = document.getElementById("btnPrintFormulaPocket");
      if (btnPrintForm) {
        btnPrintForm.onclick = function() {
          const data = buildFormulaPocketDataPortal(state.formulaSheetSubjectId || state.qrSubjectId || "physics", state.formulaSheetUnitKey);
          const tabMeta = PORTAL_FP_TABS.find((x) => x.id === data.subjectId);
          const subName = tabMeta ? data.useEn ? tabMeta.en : tabMeta.hi : data.subjectId;
          const uObj = data.units.find((u) => u.id === state.formulaSheetUnitKey);
          const scopeTitle = uObj ? ` · ${uObj.label}` : "";
          const curatedHtml = data.curated.map((item) => `
          <div class="b">
            <div class="t"><span>${fn.esc(data.useEn ? item.nameEn : item.nameHi)}</span><span class="tg">${fn.esc(item.ch)}</span></div>
            <div class="eq"><strong>${item.lhs}</strong> <span class="op">${fn.esc(item.op)}</span> ${item.rhs}</div>
            <div class="si"><strong>SI / Key:</strong> ${fn.escMath(item.si)}</div>
            <div class="tp"><strong>VVI Tip:</strong> ${fn.escMath(data.useEn ? item.tipEn : item.tipHi)}</div>
          </div>`).join("");
          const extraHtml = (state.formulaSheetUnitKey === "ALL" ? data.cards.slice(0, 6) : []).map((c) => `
          <div class="b"><div class="t">Ch ${c.chapterId}. ${fn.esc(c.title)}</div><ul>${c.items.slice(0, 3).map((it) => `<li>${fn.escMath(it)}</li>`).join("")}</ul></div>`).join("");
          const activeYr = _sharedResolveActiveExamYear();
          const docHtml = `<!DOCTYPE html><html lang="${data.useEn ? "en" : "hi"}"><head><meta charset="utf-8"/><meta name="color-scheme" content="light only"/><style>:root{color-scheme:light only;}@page{size:A4 portrait;margin:8mm;}*{box-sizing:border-box;}html,body{background:#FFFFFF !important;color:#000000 !important;font-family:'Noto Sans Devanagari',sans-serif;font-size:8.5pt;line-height:1.28;margin:0;padding:2mm;-webkit-print-color-adjust:exact;print-color-adjust:exact;}.h{border-bottom:2px solid #0f4c5c;padding-bottom:4px;margin-bottom:6px;font-weight:800;font-size:11.2pt;color:#0f4c5c;display:flex;justify-content:space-between;}.c{column-count:2;column-gap:7px;}.b{break-inside:avoid;border:1px solid #cbd5e1;border-radius:5px;padding:5px 6px;margin-bottom:6px;background:#FFFFFF;color:#000000;}.t{display:flex;justify-content:space-between;font-weight:800;color:#0f4c5c;border-bottom:1px solid #e2e8f0;padding-bottom:2px;margin-bottom:3px;}.tg{font-size:7.3pt;color:#1e293b;background:#f1f5f9;padding:1px 4px;border-radius:3px;}.eq{background:#f8fafc;border:1px solid #e2e8f0;border-radius:4px;padding:3px 5px;margin-bottom:3px;font-size:8.9pt;color:#000000;}.op{color:#0f4c5c;font-weight:900;}.si{font-size:7.8pt;color:#1e293b;margin-bottom:2px;}.tp{font-size:7.8pt;color:#92400e;background:#fffbeb;border-left:2.5px solid #f59e0b;padding:2px 5px;border-radius:3px;}.math-vec{display:inline-flex;flex-direction:column;align-items:center;justify-content:flex-end;font-style:italic;font-weight:700;padding:0 0.08em;line-height:1;}.math-vec::before{content:"→";display:block;font-style:normal;font-size:0.62em;line-height:0.55;margin-bottom:0.05em;}.math-frac{display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;margin:0 0.14em;line-height:1.05;font-size:0.86em;}.math-frac .math-num{border-bottom:1px solid currentColor;padding:0 0.18em 0.05em;}.math-frac .math-den{padding:0.05em 0.18em 0;}ul{margin:0;padding-left:13px;}li{margin:1.5px 0;}</style></head><body><div class="h"><span>📐 ${fn.esc(subName)}${fn.esc(scopeTitle)} — 1-Page Formula Pocket Sheet</span><span>AbhyasOS · Exam ${activeYr}</span></div><div class="c">${curatedHtml}${extraHtml}</div></body></html>`;
          if (window.AndroidBridge && typeof window.AndroidBridge.saveSilentPdf === "function") {
            window.AndroidBridge.saveSilentPdf(docHtml, `AbhyasOS_Formula_Sheet_${data.subjectId}.pdf`);
          } else if (window.AndroidBridge && typeof window.AndroidBridge.printCustomHtmlDocument === "function") {
            window.AndroidBridge.printCustomHtmlDocument(docHtml, `AbhyasOS_Formula_Pocket_${data.subjectId}`);
          } else if (window.AndroidBridge && typeof window.AndroidBridge.exportPdfReport === "function") {
            window.AndroidBridge.exportPdfReport(`AbhyasOS_Formula_Sheet_${data.subjectId}`);
          } else {
            window.print();
          }
        };
      }
    }
    const PORTAL_CQ_SCORES_KEY = "bseb_ncert_chapter_quiz_scores_v1";
    function loadPortalChapterQuizScores() {
      try {
        const raw = localStorage.getItem(PORTAL_CQ_SCORES_KEY);
        const parsed = raw ? JSON.parse(raw) : {};
        return parsed && typeof parsed === "object" ? parsed : {};
      } catch (_e) {
        return {};
      }
    }
    function savePortalChapterQuizScore(subjectId, chapterId, score, total) {
      const scores = loadPortalChapterQuizScores();
      const key = `${subjectId}:${chapterId}`;
      const prev = scores[key];
      scores[key] = {
        bestScore: prev ? Math.max(prev.bestScore || 0, score) : score,
        total,
        attempts: (prev && prev.attempts || 0) + 1,
        lastScore: score,
        lastPlayedAt: Date.now()
      };
      try {
        localStorage.setItem(PORTAL_CQ_SCORES_KEY, JSON.stringify(scores));
      } catch (_e) {
      }
    }
    function shufflePortalArr(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
      }
      return arr;
    }
    function buildPortalChapter10Quiz(subjectId, chaptersOrCh) {
      const chapters = (Array.isArray(chaptersOrCh) ? chaptersOrCh : chaptersOrCh ? [chaptersOrCh] : []).filter(Boolean);
      const firstCh = chapters[0] || { id: 1, titleHindi: "अध्याय 1", titleEnglish: "Chapter 1" };
      const chapterIds = chapters.map((c) => Number(c.id)).sort((a, b) => a - b);
      const scopeKey = chapterIds.join(",") + "|" + Array.from(state.qrSelectedTopicIds || []).sort().join(".") + "|" + Array.from(state.qrSelectedSubTopicIds || []).sort().join(".");
      const isUrdu = fn.isUrduSubjectPortal(subjectId);
      const useEn = fn.useEnglishFor(subjectId);
      const chapterTitle = chapters.length > 1
        ? (isUrdu ? `${chapters.length} اسباق کا کوئز` : useEn ? `${chapters.length} Chapters · Mixed Quiz` : `${chapters.length} अध्याय · संयुक्त क्विज़ (${chapterIds.slice(0, 4).map((id) => "Ch " + id).join(", ")}${chapterIds.length > 4 ? "…" : ""})`)
        : (isUrdu ? `سبق ${firstCh.id}: ${firstCh.titleHindi}` : useEn ? `Chapter ${firstCh.id}: ${firstCh.titleEnglish || firstCh.titleHindi}` : `अध्याय ${firstCh.id}: ${firstCh.titleHindi}`);
      const seen = /* @__PURE__ */ new Set();
      const chBuckets = chapters.map((chapter) => {
        const chPool = [];
        const pushMcq = (m) => {
          const qText = String(fn.mcqQuestionText(m, useEn) || "").trim();
          const opts = fn.mcqOptionsList(m, useEn).map((o) => String(o || "").trim()).filter(Boolean);
          if (!qText || opts.length < 2) return;
          const k = qText.toLowerCase().slice(0, 96);
          if (seen.has(k)) return;
          seen.add(k);
          chPool.push(Object.assign({}, m, { chapterId: chapter.id }));
        };
        (chapter.mcqs || []).forEach(pushMcq);
        if (chapter.expected2027 && Array.isArray(chapter.expected2027.mcqs)) {
          chapter.expected2027.mcqs.forEach(pushMcq);
        }
        if (chPool.length < 10) {
          const pairs = [];
          const tbl = useEn && chapter.tableEn ? chapter.tableEn : chapter.table;
          if (tbl && Array.isArray(tbl.rows)) {
            expandPairedTableRowsPortal(tbl).forEach((entry) => {
              const r2 = entry.row;
              if (Array.isArray(r2) && r2.length >= 2) {
                const l = String(r2[0] || "").trim();
                const v = String(r2[1] || "").trim();
                if (l.length >= 2 && v.length >= 2 && l !== v) {
                  pairs.push({
                    prompt: useEn ? `What corresponds to "${l}" in this chapter?` : isUrdu ? `"${l}" کا درست تعلق کس سے ہے؟` : `इस अध्याय में "${l}" का सही संबंध किससे है?`,
                    answer: v,
                    detail: `${l}: ${r2.slice(1).join(" · ")}`
                  });
                }
              }
            });
          }
          const facts = useEn && Array.isArray(chapter.importantFactsEn) && chapter.importantFactsEn.length ? chapter.importantFactsEn : Array.isArray(chapter.importantFacts) ? chapter.importantFacts : [];
          facts.forEach((f) => {
            const clean = String(f || "").replace(/\s+/g, " ").trim();
            const sep = clean.indexOf(":") > 2 && clean.indexOf(":") < 65 ? clean.indexOf(":") : clean.indexOf("=") > 1 && clean.indexOf("=") < 45 ? clean.indexOf("=") : -1;
            if (sep > 0) {
              const l = clean.slice(0, sep).trim();
              const v = clean.slice(sep + 1).trim();
              if (l.length >= 3 && v.length >= 2) {
                pairs.push({
                  prompt: useEn ? `Which NCERT statement completes "${l}"?` : isUrdu ? `"${l}" کے لیے درست NCERT بیان کون سا ہے؟` : `"${l}" के लिए सही NCERT तथ्य कौन सा है?`,
                  answer: v,
                  detail: clean
                });
              }
            }
          });
          const ansPool = Array.from(new Set(pairs.map((p) => p.answer).filter((a) => a.length >= 2)));
          for (let pi = 0; pi < pairs.length && chPool.length < 10; pi++) {
            const p = pairs[pi];
            const dists = shufflePortalArr(ansPool.filter((a) => a.toLowerCase() !== p.answer.toLowerCase())).slice(0, 3);
            if (dists.length < 3) continue;
            const opts = shufflePortalArr([p.answer].concat(dists));
            pushMcq({
              question: p.prompt,
              questionEn: p.prompt,
              options: opts,
              optionsEn: opts,
              correctIndex: Math.max(0, opts.indexOf(p.answer)),
              explanation: p.detail,
              explanationEn: p.detail,
              chapterId: chapter.id
            });
          }
        }
        let filteredPool = chPool;
        if (state.qrSelectedTopicIds.size > 0 || state.qrSelectedSubTopicIds.size > 0) {
          filteredPool = fn.filterItemsByTopicScopePortal(chPool, (m) => `${fn.mcqQuestionText(m, useEn)} ${fn.mcqExplanationText(m, useEn)}`, (m) => m.chapterId, subjectId, state.qrSelectedTopicIds, state.qrSelectedSubTopicIds, 2);
        }
        return shufflePortalArr(filteredPool.slice());
      });
      const picked = [];
      let round = 0;
      let hadMore = true;
      while (hadMore && picked.length < 10) {
        hadMore = false;
        for (let bi = 0; bi < chBuckets.length && picked.length < 10; bi++) {
          const item = chBuckets[bi][round];
          if (item) {
            hadMore = true;
            picked.push(item);
          }
        }
        round++;
      }
      shufflePortalArr(picked);
      const questions = picked.map((m, i) => {
        const qChId = Number(m.chapterId || firstCh.id);
        const qChObj = chapters.find((c) => Number(c.id) === qChId) || firstCh;
        const qText = String(fn.mcqQuestionText(m, useEn) || "").trim();
        const origOpts = fn.mcqOptionsList(m, useEn).map((o) => String(o || "").trim());
        const safeCi = Math.max(0, Math.min(origOpts.length - 1, Number(m.correctIndex) || 0));
        const indexed = origOpts.map((text, oi) => ({ text, ok: oi === safeCi }));
        shufflePortalArr(indexed);
        const newCi = Math.max(0, indexed.findIndex((x) => x.ok));
        const subMeta = fn.resolveQuestionSubTopicPortal(subjectId, qChId, `${m.question || ""} ${m.questionEn || ""}`, useEn);
        const expTxt = fn.mcqExplanationText(m, useEn) || (useEn ? `Correct NCERT option: ${indexed[newCi] && indexed[newCi].text || ""}.` : `सही NCERT उत्तर: ${indexed[newCi] && indexed[newCi].text || ""}।`);
        return {
          id: `pcq_${subjectId}_${qChId}_${i}`,
          chapterId: qChId,
          question: qText,
          options: indexed.map((x) => x.text),
          correctIndex: newCi,
          explanation: expTxt,
          subTopicLabel: subMeta.subTopicLabel || fn.inferTopicForText(qChObj, qText, useEn),
          subTopicMeta: subMeta,
          year: m.year || "",
          rawMcq: m
        };
      });
      return {
        subjectId,
        chapterId: firstCh.id,
        chapterIds,
        scopeKey,
        chapterTitle,
        isUrdu,
        questions,
        idx: 0,
        answers: {},
        startedAt: Date.now(),
        finishedAt: null,
        finished: false,
        reviewFilter: "all"
      };
    }
    function finalizePortalChapterQuiz(session) {
      if (!session || session.finished) return;
      session.finished = true;
      session.finishedAt = Date.now();
      const total = Math.max(1, session.questions.length);
      let score = 0;
      session.questions.forEach((q2, i) => {
        if (session.answers[i] === q2.correctIndex) score++;
      });
      const scoreKey = session.chapterIds && session.chapterIds.length > 1 ? `multi_${session.chapterIds.join("_")}` : session.chapterId;
      savePortalChapterQuizScore(session.subjectId, scoreKey, score, total);
      fn.recordTodayStudyDatePortal();
      fn.syncPortalStudyXp();
      const pct = Math.round(score / total * 100);
      fn.triggerCompletionPop(fn.t(`Chapter Quiz: ${score}/${total} (${pct}%)`, `अध्याय क्विज़: ${score}/${total} (${pct}%)`));
    }
    function evaluatePortalChapterQuizPick(session, qIdx, optIdx) {
      const q2 = session && session.questions[qIdx];
      if (!q2 || session.answers[qIdx] !== void 0 || session.finished) return;
      session.answers[qIdx] = optIdx;
      const ok = optIdx === q2.correctIndex;
      const qChId = q2.chapterId || session.chapterId;
      fn.recordTopicAttempt(session.subjectId, qChId, q2.subTopicLabel, ok, Object.assign({}, q2.subTopicMeta || {}, { lastSource: "mcq" }));
      const mkId = `${session.subjectId}_${qChId}_${_sharedHashStr(String(q2.rawMcq && q2.rawMcq.question || q2.question).slice(0, 80))}`;
      if (ok) clearMistakeById(mkId);
      else recordMistakeMcq(session.subjectId, qChId, q2.rawMcq, q2.subTopicMeta);
      if (Object.keys(session.answers).length >= session.questions.length) {
        finalizePortalChapterQuiz(session);
      }
    }
    function renderPortalChapterQuizHtml(session) {
      const total = session.questions.length;
      if (!total) return `<div class="weak-meta">${fn.t("No MCQs available for this chapter yet.", "इस अध्याय के लिए अभी MCQ उपलब्ध नहीं हैं।")}</div>`;
      const ansKeys = Object.keys(session.answers).map(Number);
      const answeredCount = ansKeys.length;
      let correctCnt = 0;
      ansKeys.forEach((i) => {
        if (session.questions[i] && session.answers[i] === session.questions[i].correctIndex) correctCnt++;
      });
      const accPct = answeredCount > 0 ? Math.round(correctCnt / answeredCount * 100) : 0;
      const bestScores = loadPortalChapterQuizScores();
      const bestScoreKey = session.chapterIds && session.chapterIds.length > 1 ? `multi_${session.chapterIds.join("_")}` : session.chapterId;
      const bestRec = bestScores[`${session.subjectId}:${bestScoreKey}`];
      const letters = ["A", "B", "C", "D"];
      const subObj = fn.subjectSummaryById(session.subjectId);
      const chSums = subObj && Array.isArray(subObj.chapterSummaries) ? subObj.chapterSummaries : [];
      const isSingleCh = !session.chapterIds || session.chapterIds.length <= 1;
      const nextCh = isSingleCh ? chSums.find((c) => c.id > session.chapterId) : null;
      const header = `
      <div class="cq-header">
        <div style="min-width:0;flex:1;" ${session.isUrdu ? 'dir="rtl" lang="ur"' : ""}>
          <h3 class="cq-title">${fn.esc(session.chapterTitle)}</h3>
          <div class="cq-meta-line" style="direction:ltr;">
            <span>${fn.t("NCERT 10-Question MCQ Quiz", "NCERT 10-प्रश्न MCQ क्विज़")}</span>
            <span>·</span>
            <span>${fn.t("Score", "स्कोर")}: <strong>${correctCnt}/${answeredCount || total}</strong>${answeredCount > 0 ? ` (${accPct}%)` : ""}</span>
            ${bestRec ? `<span>·</span><span>${fn.t("Best", "सर्वश्रेष्ठ")}: <strong>${bestRec.bestScore}/${bestRec.total}</strong></span>` : ""}
          </div>
        </div>
        <button type="button" class="btn btn-sm" id="btnPortalCqRetake" data-rev-action="cq-retake">↻ ${fn.t("New Shuffle", "पुनः प्रयास")}</button>
      </div>`;
      if (session.finished) {
        const pct = Math.round(correctCnt / total * 100);
        const wrongCnt = total - correctCnt;
        const sec = Math.max(1, Math.round(((session.finishedAt || Date.now()) - session.startedAt) / 1e3));
        const timeStr = sec >= 60 ? `${Math.floor(sec / 60)}m ${sec % 60}s` : `${sec}s`;
        const standing = pct >= 90 ? fn.t("Board Ready", "बोर्ड तैयार") : pct >= 70 ? fn.t("Proficient", "अच्छा प्रदर्शन") : pct >= 50 ? fn.t("Developing", "अभ्यास जारी रखें") : fn.t("Needs Revision", "पुनरावृत्ति आवश्यक");
        const reviewRows = session.questions.map((q2, i) => ({ q: q2, i, picked: session.answers[i], ok: session.answers[i] === q2.correctIndex })).filter((r2) => session.reviewFilter === "missed" ? !r2.ok : true);
        return `
        ${header}
        <div class="cq-summary-metrics">
          <div class="cq-metric-cell"><div class="cq-metric-label">${fn.t("Instant Score", "त्वरित स्कोर")}</div><div class="cq-metric-val" style="color:${pct >= 70 ? "var(--ok)" : pct >= 50 ? "var(--warn)" : "var(--danger)"};">${correctCnt} / ${total}</div></div>
          <div class="cq-metric-cell"><div class="cq-metric-label">${fn.t("Accuracy", "सटीकता")}</div><div class="cq-metric-val">${pct}%</div></div>
          <div class="cq-metric-cell"><div class="cq-metric-label">${fn.t("Standing", "मूल्यांकन")}</div><div class="cq-metric-val" style="font-size:14.5px;padding-top:3px;">${fn.esc(standing)}</div></div>
          <div class="cq-metric-cell"><div class="cq-metric-label">${fn.t("Time", "समय")}</div><div class="cq-metric-val">${fn.esc(timeStr)}</div></div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <strong style="font-size:12.4px;">${fn.t("Answer Key & Explanations", "उत्तर कुंजी व व्याख्या")}</strong>
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn btn-sm ${session.reviewFilter === "all" ? "btn-primary" : ""}" data-rev-action="cq-filter" data-portal-cq-filter="all">${fn.t(`All (${total})`, `सभी (${total})`)}</button>
            <button type="button" class="btn btn-sm ${session.reviewFilter === "missed" ? "btn-primary" : ""}" data-rev-action="cq-filter" data-portal-cq-filter="missed">${fn.t(`Missed (${wrongCnt})`, `गलत (${wrongCnt})`)}</button>
          </div>
        </div>
        <div class="cq-review-list ${session.isUrdu ? "rtl-urdu" : ""}" ${session.isUrdu ? 'dir="rtl" lang="ur"' : ""}>
          ${reviewRows.length === 0 ? `<div style="font-size:12.4px;color:var(--ok);font-weight:700;padding:8px 0;">✓ ${fn.t("Perfect score! Zero missed questions.", "शानदार! कोई भी प्रश्न गलत नहीं हुआ।")}</div>` : reviewRows.map((r2) => {
          const pTxt = typeof r2.picked === "number" && r2.q.options[r2.picked] ? `${letters[r2.picked]}. ${r2.q.options[r2.picked]}` : fn.t("Skipped", "छोड़ा गया");
          const cTxt = `${letters[r2.q.correctIndex] || "A"}. ${r2.q.options[r2.q.correctIndex] || ""}`;
          return `<div class="cq-review-item">
                  <div class="cq-review-head" style="direction:ltr;">
                    <span style="color:var(--muted);">Q${r2.i + 1} · ${fn.esc(r2.q.subTopicLabel)}</span>
                    <span style="color:${r2.ok ? "var(--ok)" : "var(--danger)"};">${r2.ok ? `✓ ${fn.t("Correct", "सही")}` : `✕ ${fn.t("Incorrect", "गलत")}`}</span>
                  </div>
                  <div class="cq-review-q">${fn.escMath(r2.q.question)}</div>
                  <div class="cq-review-ans">
                    ${!r2.ok ? `<div style="color:var(--danger);"><strong>${fn.t("Your Answer:", "आपका उत्तर:")}</strong> ${fn.escMath(pTxt)}</div>` : ""}
                    <div style="color:var(--ok);"><strong>${fn.t("Correct NCERT Key:", "सही NCERT उत्तर:")}</strong> ${fn.escMath(cTxt)}</div>
                    <div>${fn.escMath(r2.q.explanation)}</div>
                  </div>
                </div>`;
        }).join("")}
        </div>
        <div class="cq-footer-nav">
          <button type="button" class="btn btn-primary btn-sm" id="btnPortalCqRetakeBottom" data-rev-action="cq-retake">↻ ${fn.t("Retake Quiz", "फिर से क्विज़ दें")}</button>
          ${nextCh ? `<button type="button" class="btn btn-sm" id="btnPortalCqNextCh" data-rev-action="cq-next-ch" data-next-ch="${nextCh.id}">${fn.t(`Next: Ch ${nextCh.id} Quiz →`, `अगला: अध्याय ${nextCh.id} क्विज़ →`)}</button>` : ""}
        </div>`;
      }
      const curIdx = Math.max(0, Math.min(total - 1, session.idx));
      const curQ = session.questions[curIdx];
      const picked = session.answers[curIdx];
      const isAns = picked !== void 0;
      const isOk = isAns && picked === curQ.correctIndex;
      const ratio = Math.max(0.05, answeredCount / total);
      const isReadingQ = state.portalTtsPlaying && state.portalTtsSource === "portal_cq";
      return `
      ${header}
      <div class="cq-progress-track"><div class="cq-progress-fill" style="transform:scaleX(${ratio});"></div></div>
      <div class="cq-num-strip">
        ${session.questions.map((q2, i) => {
        const a = session.answers[i];
        const cls = i === curIdx ? a === void 0 ? "current" : a === q2.correctIndex ? "correct current" : "wrong current" : a === void 0 ? "" : a === q2.correctIndex ? "correct" : "wrong";
        const mk = a === void 0 ? "" : a === q2.correctIndex ? "✓" : "✕";
        return `<button type="button" class="cq-num-btn ${cls}" data-rev-action="cq-jump" data-portal-cq-jump="${i}">${i + 1}${mk ? `<span>${mk}</span>` : ""}</button>`;
      }).join("")}
      </div>
      <div class="cq-question-stage ${session.isUrdu ? "rtl-urdu" : ""}" ${session.isUrdu ? 'dir="rtl" lang="ur"' : ""}>
        <div class="cq-q-kicker" style="direction:ltr;">
          <span>${fn.t(`Question ${curIdx + 1} of ${total}`, `प्रश्न ${curIdx + 1} / ${total}`)}${!isSingleCh && curQ.chapterId ? ` · Ch ${curQ.chapterId}` : ""} · ${fn.esc(curQ.subTopicLabel)}${curQ.year ? ` · BSEB ${fn.esc(curQ.year)}` : ""}</span>
          <button type="button" class="btn btn-sm" id="btnPortalCqListen" data-rev-action="cq-listen">${isReadingQ ? `⏹ ${fn.t("Stop", "रोकें")}` : `🔊 ${fn.t("Listen", "सुनें")}`}</button>
        </div>
        <div class="cq-q-text">${fn.escMath(curQ.question)}</div>
        <div class="cq-options-list">
          ${curQ.options.map((opt, oi) => {
        let cls = "";
        let badge = "";
        if (isAns) {
          if (oi === curQ.correctIndex) {
            cls = "is-correct";
            badge = `<span class="cq-opt-state ok">✓ ${fn.t("Correct", "सही")}</span>`;
          } else if (oi === picked) {
            cls = "is-wrong";
            badge = `<span class="cq-opt-state err">✕ ${fn.t("Your pick", "गलत")}</span>`;
          }
        }
        return `<button type="button" class="cq-opt-btn ${cls}" data-rev-action="cq-pick" data-portal-cq-pick="${oi}" ${isAns ? "disabled" : ""}>
              <span class="cq-opt-left"><span class="cq-opt-key">${letters[oi] || oi + 1}</span><span>${fn.escMath(opt)}</span></span>
              ${badge}
            </button>`;
      }).join("")}
        </div>
        ${isAns ? `<div class="cq-feedback-box ${isOk ? "ok" : "err"}">
          <div class="cq-feedback-head" style="color:${isOk ? "var(--ok)" : "var(--danger)"};">
            <span>${isOk ? `✓ ${fn.t("Correct Answer!", "बिल्कुल सही उत्तर!")}` : `✕ ${fn.t(`Incorrect · Correct Option: ${letters[curQ.correctIndex] || "A"}`, `गलत · सही विकल्प: ${letters[curQ.correctIndex] || "A"}`)}`}</span>
            <span style="font-size:11.2px;color:var(--muted);">${fn.t("Running Score", "स्कोर")}: ${correctCnt}/${answeredCount} (${accPct}%)</span>
          </div>
          <div class="cq-feedback-body">${fn.escMath(curQ.explanation)}</div>
        </div>` : ""}
      </div>
      <div class="cq-footer-nav">
        <button type="button" class="btn btn-sm" id="btnPortalCqPrev" data-rev-action="cq-prev" ${curIdx === 0 ? "disabled" : ""}>◀ ${fn.t("Previous", "पिछला")}</button>
        <span style="font-size:11.6px;color:var(--muted);">${answeredCount}/${total} ${fn.t("answered", "हल किए")}</span>
        <div style="display:flex;gap:6px;">
          ${curIdx < total - 1 ? `<button type="button" class="btn btn-primary btn-sm" id="btnPortalCqNext" data-rev-action="cq-next">${fn.t("Next Question →", "अगला प्रश्न →")}</button>` : `<button type="button" class="btn btn-primary btn-sm" id="btnPortalCqFinish" data-rev-action="cq-finish">${fn.t("Evaluate Score", "स्कोर देखें")} ✓</button>`}
          ${answeredCount > 0 && curIdx < total - 1 ? `<button type="button" class="btn btn-sm" id="btnPortalCqFinishEarly" data-rev-action="cq-finish">${fn.t("Finish", "समाप्त")}</button>` : ""}
        </div>
      </div>`;
    }
    function bindPortalChapterQuizEvents() {
    }
    const api = {
      PORTAL_TTS_SPEEDS,
      PORTAL_CUSTOM_FC_KEY,
      PORTAL_FP_TABS,
      PORTAL_CURATED_FORMULAS,
      defaultQuickRev,
      loadQuickRev,
      persistQuickRev,
      syncIndeterminateCheckboxesPortal,
      renderActivePortalMode,
      rerenderPortalPreservingScroll,
      stopQrSprintTimer,
      stopQrAutoPlay,
      clearPortalObjKeys,
      resetQrScopeState,
      recordMistakeMcq,
      recordSubjectiveMistakePortal,
      clearMistakeById,
      buildChapterFlashcards,
      startRapidFireSprint,
      finishRapidFireSprint,
      buildOneLiners,
      containsUrduScript,
      stopSpeechReadAloud,
      speakPortalOffline,
      setPortalTtsRate,
      cyclePortalTtsRate,
      buildPortalChapterPodcastItems,
      playPortalPodcastAt,
      advancePortalPodcastItem,
      stopPortalPodcast,
      togglePortalPodcast,
      setPortalPodcastSpeed,
      renderPortalChapterPodcastCardHtml,
      speakAutoPlayItem,
      loadCustomFlashcardsPortal,
      saveCustomFlashcardsPortal,
      splitFormulaExprPortal,
      extractFormulaItemsForChapterPortal,
      buildFormulaPocketDataPortal,
      renderPortalExtraModalsHtml,
      bindPortalExtraModalEvents,
      loadPortalChapterQuizScores,
      savePortalChapterQuizScore,
      shufflePortalArr,
      buildPortalChapter10Quiz,
      finalizePortalChapterQuiz,
      evaluatePortalChapterQuizPick,
      renderPortalChapterQuizHtml,
      bindPortalChapterQuizEvents
    };
    ctx.registerFn(api);
    return api;
  }
