  function createCbtHelpersDataLoadersAndPool(ctx) {
    const { shared, state, fn } = ctx;
    const {
      esc: _sharedEsc,
      escAttr: _sharedEscAttr,
      escMath: _sharedEscMath,
      getBoardBlueprint: _sharedGetBoardBlueprint,
      hashStr: _sharedHashStr,
      isHundredMarkSubject: _sharedIsHundredMarkSubject,
      safeJsonParse: _sharedSafeJsonParse,
      safeStorageGet: _sharedSafeStorageGet,
      safeStorageSet: _sharedSafeStorageSet,
      sanitizeHttpUrl: _sharedSanitizeHttpUrl,
      seededShuffle: _sharedSeededShuffle
    } = shared;
    const SAVED_Q_STORAGE_KEY = "bseb_saved_questions_v1";
    function loadSavedQuestions() {
      try {
        if (window.AndroidBridge && window.AndroidBridge.getSavedQuestionsJson) {
          const nativeRaw = window.AndroidBridge.getSavedQuestionsJson();
          if (nativeRaw && String(nativeRaw).trim().startsWith("[")) {
            const nativeArr = JSON.parse(nativeRaw);
            if (Array.isArray(nativeArr)) {
              try {
                localStorage.setItem(SAVED_Q_STORAGE_KEY, JSON.stringify(nativeArr));
              } catch (e) {
              }
              return nativeArr;
            }
          }
        }
        const raw = localStorage.getItem(SAVED_Q_STORAGE_KEY);
        if (!raw) return [];
        const arr = JSON.parse(raw);
        return Array.isArray(arr) ? arr : [];
      } catch (e) {
        return [];
      }
    }
    function persistSavedQuestions() {
      const payload = JSON.stringify(state.savedQuestions);
      try {
        localStorage.setItem(SAVED_Q_STORAGE_KEY, payload);
      } catch (e) {
      }
      try {
        if (window.AndroidBridge && window.AndroidBridge.saveSavedQuestionsJson) {
          window.AndroidBridge.saveSavedQuestionsJson(payload);
        }
      } catch (e) {
      }
    }
    function savedQuestionKey(subjectId, kind, qText) {
      return subjectId + "|" + kind + "|" + String(qText || "").trim().toLowerCase().slice(0, 96);
    }
    function isQuestionSaved(subjectId, kind, qText) {
      const k = savedQuestionKey(subjectId, kind, qText);
      return state.savedQuestions.some((x) => x.key === k);
    }
    function toggleSavedQuestion(item) {
      const k = savedQuestionKey(item.subjectId, item.kind, item.question);
      const idx = state.savedQuestions.findIndex((x) => x.key === k);
      if (idx >= 0) {
        state.savedQuestions.splice(idx, 1);
      } else {
        state.savedQuestions.unshift(Object.assign({ key: k, savedAt: Date.now() }, item));
        if (state.savedQuestions.length > 300) state.savedQuestions = state.savedQuestions.slice(0, 300);
      }
      persistSavedQuestions();
    }
    function getSubjectChapterProgress(sub) {
      const list = sub && sub.chapterSummaries || [];
      const totalChapters = Math.max(1, list.length);
      const byChapter = {};
      let sumCorrect = 0;
      let sumTotal = 0;
      Object.values(state.analytics && state.analytics.chapterStats || {}).forEach((st) => {
        if (st && st.subjectId === sub.id && st.total > 0) {
          const chPct = Math.round(st.correct / Math.max(1, st.total) * 100);
          byChapter[st.chapterId] = { correct: st.correct, total: st.total, pct: chPct };
          sumCorrect += st.correct;
          sumTotal += st.total;
        }
      });
      const completedCount = list.filter((c) => Boolean(byChapter[c.id])).length;
      const pct = Math.min(100, Math.round(completedCount / totalChapters * 100));
      const avgAccuracy = sumTotal > 0 ? Math.round(sumCorrect / sumTotal * 100) : 0;
      return { completedCount, totalChapters, pct, avgAccuracy, byChapter };
    }
    let portalWebSpeechRec = null;
    let lastPortalExamModeSent = null;
    const CBT_EXAM_THEME_PORTAL_KEY = "bseb_cbt_exam_theme_v1";
    function loadCbtExamThemePortal() {
      try {
        const saved = localStorage.getItem(CBT_EXAM_THEME_PORTAL_KEY);
        if (saved === "light" || saved === "dark") return saved;
      } catch (_e) {
      }
      const dt = document.documentElement.getAttribute("data-theme") || "";
      return ["amoled", "dark", "midnight", "navy", "forest", "cyber", "eye-shield", "high-contrast"].includes(dt) ? "dark" : "light";
    }
    function saveCbtExamThemePortal(mode) {
      try {
        localStorage.setItem(CBT_EXAM_THEME_PORTAL_KEY, mode);
      } catch (_e) {
      }
    }
    function applyCbtExamThemePortalInPlace(mode, notifyNative) {
      state.cbtExamThemePortal = mode === "dark" ? "dark" : "light";
      const isDark = state.cbtExamThemePortal === "dark";
      document.body.setAttribute("data-exam-theme", state.cbtExamThemePortal);
      const appEl = document.getElementById("app");
      if (appEl) appEl.setAttribute("data-exam-theme", state.cbtExamThemePortal);
      document.querySelectorAll(".cbt-exam-shell, .cbt-palette-backdrop, .cbt-submit-modal-backdrop").forEach(function(el) {
        el.setAttribute("data-exam-theme", state.cbtExamThemePortal);
      });
      const btn = document.getElementById("btnToggleCbtExamTheme");
      if (btn) {
        btn.classList.toggle("is-dark", isDark);
        btn.classList.toggle("is-light", !isDark);
        btn.setAttribute("aria-pressed", isDark ? "true" : "false");
        btn.setAttribute("title", isDark ? fn.t("Switch to White Exam Paper", "व्हाइट पेपर मोड पर बदलें") : fn.t("Switch to Dark AMOLED Mode", "डार्क AMOLED मोड पर बदलें"));
        btn.setAttribute("aria-label", isDark ? fn.t("Switch to White Exam Paper Theme", "श्वेत परीक्षा पेपर थीम पर बदलें") : fn.t("Switch to Dark AMOLED Exam Theme", "डार्क AMOLED परीक्षा थीम पर बदलें"));
        const ico = btn.querySelector(".cbt-theme-ico");
        const lbl = btn.querySelector(".cbt-theme-lbl");
        if (ico) ico.textContent = isDark ? "☀️" : "🌙";
        if (lbl) lbl.textContent = isDark ? fn.t("White", "श्वेत") : fn.t("Dark", "डार्क");
      }
      if (notifyNative !== false) {
        try {
          if (window.AndroidBridge && typeof window.AndroidBridge.syncAppTheme === "function") {
            window.AndroidBridge.syncAppTheme("", isDark ? "#000000" : "#FFFFFF", !isDark);
          }
        } catch (_e) {
        }
      }
    }
    function isPortalExamActive() {
      return Boolean(state.activeTest && !state.activeTest.submitted);
    }
    function syncNativeExamModePortal(active) {
      const next = Boolean(active);
      document.body.classList.toggle("cbt-fullscreen-exam", next);
      const appEl = document.getElementById("app");
      if (appEl) appEl.classList.toggle("cbt-fullscreen-exam", next);
      if (next) {
        state.cbtExamThemePortal = loadCbtExamThemePortal();
        document.body.setAttribute("data-exam-theme", state.cbtExamThemePortal);
        if (appEl) appEl.setAttribute("data-exam-theme", state.cbtExamThemePortal);
      } else {
        document.body.removeAttribute("data-exam-theme");
        if (appEl) appEl.removeAttribute("data-exam-theme");
      }
      // Always re-assert native exam mode on every render (idempotent on the
      // Kotlin side): a one-shot dedupe could leave the native bottom nav
      // visible over the live exam (e.g. Option D) if any later UI refresh
      // restored it or the first bridge call raced WebView attach.
      lastPortalExamModeSent = next;
      try {
        if (window.AndroidBridge && typeof window.AndroidBridge.setExamMode === "function") {
          window.AndroidBridge.setExamMode(next);
        }
        if (next && window.AndroidBridge && typeof window.AndroidBridge.syncAppTheme === "function") {
          const isDarkExam = state.cbtExamThemePortal === "dark";
          window.AndroidBridge.syncAppTheme("", isDarkExam ? "#000000" : "#FFFFFF", !isDarkExam);
        }
      } catch (_e) {
      }
      if (typeof window.__refreshPortalFai === "function") {
        try {
          window.__refreshPortalFai();
        } catch (_e) {
        }
      }
    }
    function formatHalfMarkPortal(v) {
      const n2 = Number(v || 0);
      return Number.isInteger(n2) ? String(n2) : n2.toFixed(1);
    }
    function formatDurationShortPortal(sec) {
      const s = Math.max(0, Math.floor(Number(sec) || 0));
      const h = Math.floor(s / 3600);
      const m = Math.floor(s % 3600 / 60);
      const r2 = s % 60;
      if (h > 0) return `${h}h ${m}m ${r2}s`;
      if (m > 0) return `${m}m ${r2}s`;
      return `${r2}s`;
    }
    function countAnswerWordsPortal(text) {
      const clean = String(text || "").trim();
      return clean ? clean.split(/\s+/).filter(Boolean).length : 0;
    }
    function ensureCbtMetaPortal(session) {
      if (!session) return;
      if (!session.currentIdx || typeof session.currentIdx !== "object") session.currentIdx = { A: 0, B: 0, C: 0 };
      if (!session.visited || typeof session.visited !== "object") session.visited = { A: {}, B: {}, C: {} };
      if (!session.markedForReview || typeof session.markedForReview !== "object") session.markedForReview = { A: {}, B: {}, C: {} };
      if (!session.sectionTimeSec || typeof session.sectionTimeSec !== "object") session.sectionTimeSec = { A: 0, B: 0, C: 0 };
      if (typeof session.elapsedSec !== "number") session.elapsedSec = 0;
      ["A", "B", "C"].forEach((sec) => {
        if (!session.visited[sec]) session.visited[sec] = {};
        if (!session.markedForReview[sec]) session.markedForReview[sec] = {};
        if (typeof session.sectionTimeSec[sec] !== "number") session.sectionTimeSec[sec] = 0;
        const len = sec === "A" ? session.mcqs.length : sec === "B" ? session.shortQuestions.length : session.longQuestions.length;
        const idx = Number(session.currentIdx[sec] || 0);
        session.currentIdx[sec] = len > 0 ? Math.max(0, Math.min(len - 1, idx)) : 0;
      });
      const curSecLen = state.activeSection === "A" ? session.mcqs.length : state.activeSection === "B" ? session.shortQuestions.length : session.longQuestions.length;
      if (curSecLen > 0) {
        session.visited[state.activeSection][session.currentIdx[state.activeSection]] = true;
      }
    }
    function isSectionQuestionAnsweredPortal(session, sec, idx) {
      if (!session) return false;
      if (sec === "A") {
        const v = session.mcqAnswers && session.mcqAnswers[idx];
        return v !== void 0 && v !== null;
      }
      if (sec === "B") {
        return String(session.shortDrafts && session.shortDrafts[idx] || "").trim().length > 0 || Boolean(state.webOcrPreviews[`short_${idx}`]);
      }
      return String(session.longDrafts && session.longDrafts[idx] || "").trim().length > 0 || Boolean(state.webOcrPreviews[`long_${idx}`]);
    }
    function getCbtTileStatusPortal(session, sec, idx) {
      ensureCbtMetaPortal(session);
      const answered = isSectionQuestionAnsweredPortal(session, sec, idx);
      const marked = Boolean(session.markedForReview[sec] && session.markedForReview[sec][idx]);
      const visited = Boolean(session.visited[sec] && session.visited[sec][idx]);
      if (answered && marked) return "answered-marked";
      if (marked) return "marked";
      if (answered) return "answered";
      if (visited) return "not-answered";
      return "not-visited";
    }
    function getCbtSectionCountsPortal(session, sec) {
      ensureCbtMetaPortal(session);
      const list = sec === "A" ? session.mcqs : sec === "B" ? session.shortQuestions : session.longQuestions;
      const cap = sec === "A" ? session.mcqChoiceCap || list.length : sec === "B" ? session.shortChoiceCap || list.length : session.longChoiceCap || list.length;
      const c = { total: list.length, cap, answered: 0, notAnswered: 0, marked: 0, answeredMarked: 0, notVisited: 0 };
      for (let i = 0; i < list.length; i++) {
        const st = getCbtTileStatusPortal(session, sec, i);
        if (st === "answered") c.answered++;
        else if (st === "answered-marked") c.answeredMarked++;
        else if (st === "marked") c.marked++;
        else if (st === "not-answered") c.notAnswered++;
        else c.notVisited++;
      }
      c.totalAttempted = c.answered + c.answeredMarked;
      return c;
    }
    function appendDictatedTranscriptPortal(kind, idx, text) {
      if (!state.activeTest) return;
      const clean = String(text || "").trim();
      if (!clean) return;
      const map = kind === "short" ? state.activeTest.shortDrafts : state.activeTest.longDrafts;
      const prev = String(map[idx] || "").trim();
      map[idx] = prev ? `${prev} ${clean}` : clean;
      state.analytics.resumableTest = state.activeTest;
      persistAnalytics();
    }
    function stopCbtVoiceDictationPortal(silent) {
      if (portalWebSpeechRec) {
        try {
          portalWebSpeechRec.onresult = null;
          portalWebSpeechRec.onerror = null;
          portalWebSpeechRec.onend = null;
          portalWebSpeechRec.stop();
        } catch (_e) {
        }
        portalWebSpeechRec = null;
      }
      try {
        if (window.AndroidBridge && typeof window.AndroidBridge.stopVoiceDictation === "function") {
          window.AndroidBridge.stopVoiceDictation();
        }
      } catch (_e) {
      }
      const wasActive = Boolean(state.cbtVoiceActiveKey);
      state.cbtVoiceActiveKey = null;
      state.cbtVoiceInterim = "";
      if (!silent && wasActive && state.activeTest && !state.activeTest.submitted) {
        fn.renderLiveCbt();
      }
    }
    function resolveVoiceLocalePortal() {
      if (state.cbtVoiceLang && state.cbtVoiceLang !== "auto") return state.cbtVoiceLang;
      if (state.activeTest && fn.isUrduSubjectPortal(state.activeTest.subjectId)) return "ur-PK";
      if (state.activeTest && state.activeTest.subjectId === "english") return "en-IN";
      if (state.activeTest && state.activeTest.subjectId === "hindi") return "hi-IN";
      return state.cbtLangMode === "en" || state.studyMedium === "en" ? "en-IN" : "hi-IN";
    }
    function startCbtVoiceDictationPortal(kind, idx) {
      if (!state.activeTest || state.activeTest.submitted) return;
      const key = `${kind}_${idx}`;
      if (state.cbtVoiceActiveKey === key) {
        stopCbtVoiceDictationPortal(false);
        return;
      }
      stopCbtVoiceDictationPortal(true);
      const lang = resolveVoiceLocalePortal();
      state.cbtVoiceActiveKey = key;
      state.cbtVoiceInterim = "";
      state.cbtVoiceStatus = fn.t(`Listening (${lang})... Speak clearly`, `सुन रहा है (${lang})... स्पष्ट बोलें`);
      if (window.AndroidBridge && typeof window.AndroidBridge.startVoiceDictation === "function") {
        try {
          window.AndroidBridge.startVoiceDictation(key, lang);
          fn.renderLiveCbt();
          return;
        } catch (_e) {
        }
      }
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) {
        state.cbtVoiceActiveKey = null;
        state.cbtVoiceStatus = fn.t("Voice input requires Android mic permission or a SpeechRecognition-enabled browser.", "वॉइस इनपुट के लिए माइक अनुमति या समर्थित ब्राउज़र आवश्यक है।");
        fn.renderLiveCbt();
        return;
      }
      try {
        const rec = new SR();
        rec.lang = lang;
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = function(ev) {
          let interim = "";
          let finals = "";
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            const seg = ev.results[i][0] && ev.results[i][0].transcript ? ev.results[i][0].transcript : "";
            if (ev.results[i].isFinal) finals += (finals ? " " : "") + seg.trim();
            else interim += (interim ? " " : "") + seg.trim();
          }
          state.cbtVoiceInterim = interim;
          if (finals) {
            appendDictatedTranscriptPortal(kind, idx, finals);
            state.cbtVoiceStatus = fn.t("✓ Voice text added to your answer.", "✓ बोला गया उत्तर टेक्स्ट में जुड़ गया।");
          }
          fn.renderLiveCbt();
        };
        rec.onerror = function(ev) {
          state.cbtVoiceActiveKey = null;
          state.cbtVoiceInterim = "";
          portalWebSpeechRec = null;
          state.cbtVoiceStatus = fn.t(`Voice stopped (${ev && ev.error || "mic unavailable"}).`, `वॉइस रुकी (${ev && ev.error || "माइक अनुपलब्ध"})।`);
          fn.renderLiveCbt();
        };
        rec.onend = function() {
          if (portalWebSpeechRec === rec) {
            portalWebSpeechRec = null;
            state.cbtVoiceActiveKey = null;
            state.cbtVoiceInterim = "";
            fn.renderLiveCbt();
          }
        };
        portalWebSpeechRec = rec;
        rec.start();
      } catch (_e) {
        state.cbtVoiceActiveKey = null;
        state.cbtVoiceStatus = fn.t("Could not start voice dictation.", "वॉइस डिक्टेशन शुरू नहीं हो सका।");
      }
      fn.renderLiveCbt();
    }
    function defaultAnalytics() {
      return {
        history: [],
        streakDays: 1,
        lastPracticeDate: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
        chapterStats: {},
        subjectStats: {},
        resumableTest: null
      };
    }
    function showActionError(error) {
      const detail = error && error.message ? error.message : String(error || "Unknown error");
      const notice = document.createElement("div");
      notice.setAttribute("role", "alert");
      notice.textContent = "This action could not be completed. " + detail;
      Object.assign(notice.style, {
        position: "fixed",
        zIndex: "99999",
        left: "12px",
        right: "12px",
        bottom: "16px",
        padding: "12px 14px",
        borderRadius: "8px",
        background: "#7f1d1d",
        color: "#fff",
        font: "14px system-ui, sans-serif",
        boxShadow: "0 4px 18px rgba(0,0,0,.25)"
      });
      document.body.appendChild(notice);
      window.setTimeout(() => notice.remove(), 6e3);
      try {
        if (window.AndroidBridge && window.AndroidBridge.reportWebError) {
          window.AndroidBridge.reportWebError(detail, error && error.stack ? error.stack : "");
        }
      } catch (reportError) {
        console.error("Could not report portal error", reportError);
      }
    }
    function sanitizeMcq(question) {
      const safeQuestion = Object.assign({}, question);
      safeQuestion.question = typeof safeQuestion.question === "string" ? safeQuestion.question : "";
      safeQuestion.variants = Array.isArray(safeQuestion.variants) ? safeQuestion.variants.filter((item) => item && typeof item === "object") : [];
      safeQuestion.options = Array.isArray(safeQuestion.options) ? safeQuestion.options : [];
      safeQuestion.correctIndex = Number.isInteger(safeQuestion.correctIndex) ? safeQuestion.correctIndex : 0;
      safeQuestion.explanation = typeof safeQuestion.explanation === "string" ? safeQuestion.explanation : "";
      return safeQuestion;
    }
    function sanitizeSubjective(question) {
      const safeQuestion = Object.assign({}, question);
      safeQuestion.question = typeof safeQuestion.question === "string" ? safeQuestion.question : "";
      safeQuestion.variants = Array.isArray(safeQuestion.variants) ? safeQuestion.variants.filter((item) => item && typeof item === "object") : [];
      safeQuestion.answerPoints = Array.isArray(safeQuestion.answerPoints) ? safeQuestion.answerPoints : [];
      return safeQuestion;
    }
    window.addEventListener("error", (event) => {
      showActionError(event.error || event.message);
    });
    window.addEventListener("unhandledrejection", (event) => {
      showActionError(event.reason);
    });
    function loadAnalytics() {
      try {
        let raw = "";
        if (window.AndroidBridge && window.AndroidBridge.getAnalyticsJson) {
          raw = window.AndroidBridge.getAnalyticsJson() || "";
        } else {
          raw = localStorage.getItem(state.STORAGE_KEY) || "";
        }
        if (!raw) return defaultAnalytics();
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return defaultAnalytics();
        const loaded = Object.assign(defaultAnalytics(), parsed);
        loaded.history = Array.isArray(loaded.history) ? loaded.history.filter((entry) => entry && typeof entry === "object") : [];
        loaded.subjectStats = loaded.subjectStats && typeof loaded.subjectStats === "object" && !Array.isArray(loaded.subjectStats) ? loaded.subjectStats : {};
        loaded.chapterStats = loaded.chapterStats && typeof loaded.chapterStats === "object" && !Array.isArray(loaded.chapterStats) ? loaded.chapterStats : {};
        const validSubjectIds = new Set(loadSubjectsIndex().map((subject) => subject.id));
        loaded.history = loaded.history.filter((entry) => validSubjectIds.has(entry.subjectId));
        Object.keys(loaded.subjectStats).forEach((subjectId) => {
          if (!validSubjectIds.has(subjectId)) delete loaded.subjectStats[subjectId];
        });
        Object.keys(loaded.chapterStats).forEach((key) => {
          const stat = loaded.chapterStats[key];
          if (!stat || !validSubjectIds.has(stat.subjectId)) delete loaded.chapterStats[key];
        });
        const savedTest = loaded.resumableTest;
        if (!savedTest || typeof savedTest !== "object" || !validSubjectIds.has(savedTest.subjectId)) {
          loaded.resumableTest = null;
        } else {
          savedTest.mcqs = Array.isArray(savedTest.mcqs) ? savedTest.mcqs.filter((item) => item && typeof item === "object").map(sanitizeMcq) : [];
          savedTest.shortQuestions = Array.isArray(savedTest.shortQuestions) ? savedTest.shortQuestions.filter((item) => item && typeof item === "object").map(sanitizeSubjective) : [];
          savedTest.longQuestions = Array.isArray(savedTest.longQuestions) ? savedTest.longQuestions.filter((item) => item && typeof item === "object").map(sanitizeSubjective) : [];
          ["mcqAnswers", "shortDrafts", "shortScores", "shortRevealed", "longDrafts", "longScores", "longRevealed"].forEach((key) => {
            if (!savedTest[key] || typeof savedTest[key] !== "object" || Array.isArray(savedTest[key])) savedTest[key] = {};
          });
          delete savedTest.timerEndsAtMs;
          if (!savedTest.mcqs.length && !savedTest.shortQuestions.length && !savedTest.longQuestions.length) {
            loaded.resumableTest = null;
          }
        }
        return loaded;
      } catch (e) {
        console.error("Could not read saved analytics", e);
        return defaultAnalytics();
      }
    }
    function syncNativeCompletedTestsCountPortal() {
      try {
        if (window.AndroidBridge && typeof window.AndroidBridge.syncCompletedTestsCount === "function") {
          window.AndroidBridge.syncCompletedTestsCount(state.analytics && Array.isArray(state.analytics.history) ? state.analytics.history.length : 0);
        }
      } catch (_e) {
      }
    }
    function persistAnalytics() {
      if (state.analytics && Array.isArray(state.analytics.history)) {
        state.analytics.history.forEach(function(entry, idx) {
          if (idx >= 25 && entry && entry.reviewSnapshot) delete entry.reviewSnapshot;
        });
      }
      let json = JSON.stringify(state.analytics);
      try {
        if (window.AndroidBridge && window.AndroidBridge.saveAnalyticsJson) {
          window.AndroidBridge.saveAnalyticsJson(json);
        } else {
          localStorage.setItem(state.STORAGE_KEY, json);
        }
      } catch (e) {
        if (state.analytics && Array.isArray(state.analytics.history)) {
          for (let i = state.analytics.history.length - 1; i >= 0; i--) {
            if (state.analytics.history[i] && state.analytics.history[i].reviewSnapshot) {
              delete state.analytics.history[i].reviewSnapshot;
              try {
                json = JSON.stringify(state.analytics);
                if (window.AndroidBridge && window.AndroidBridge.saveAnalyticsJson) window.AndroidBridge.saveAnalyticsJson(json);
                else localStorage.setItem(state.STORAGE_KEY, json);
                break;
              } catch (_err) {
              }
            }
          }
        }
      }
      syncNativeCompletedTestsCountPortal();
    }
    function parseSubjectsIndexPayload(raw) {
      const parsed = JSON.parse(raw || "[]");
      return Array.isArray(parsed) ? parsed.filter((subject) => subject && typeof (subject.id || subject.i) === "string").map((subject) => {
        if (!subject.id) {
          subject = {
            id: subject.i,
            nameHindi: subject.h,
            nameEnglish: subject.e,
            shortCode: subject.s,
            totalMarksLabel: subject.t,
            subtitleHindi: subject.u,
            units: Array.isArray(subject.r) ? subject.r.map((unit) => ({
              id: unit[0],
              roman: unit[1],
              titleHindi: unit[2],
              titleEnglish: unit[3],
              bsebWeightage: unit[4],
              chapterIds: unit[5]
            })) : [],
            chapterSummaries: Array.isArray(subject.c) ? subject.c.map((chapter) => ({
              id: chapter.i,
              unitId: chapter.u,
              unitLabel: chapter.l,
              titleHindi: chapter.h,
              titleEnglish: chapter.e,
              bsebMarksRange: chapter.m,
              file: chapter.f
            })) : [],
            dir: subject.d,
            lang: subject.l
          };
        }
        subject.nameHindi = typeof subject.nameHindi === "string" ? subject.nameHindi : subject.id;
        subject.nameEnglish = typeof subject.nameEnglish === "string" ? subject.nameEnglish : subject.id;
        subject.chapterSummaries = Array.isArray(subject.chapterSummaries) ? subject.chapterSummaries.filter((chapter) => chapter && typeof chapter === "object") : [];
        return subject;
      }) : [];
    }
    function loadSubjectsIndex() {
      if (state.rawSubjectsIndex.length === 0) {
        try {
          const raw = window.AndroidBridge ? window.AndroidBridge.getSubjectsIndexJson() : "[]";
          state.rawSubjectsIndex = parseSubjectsIndexPayload(raw);
        } catch (e) {
          console.error("Could not load subjects index", e);
          state.rawSubjectsIndex = [];
        }
      }
      state.subjectsIndex = state.rawSubjectsIndex.filter((subject) => fn.isSubjectEnabled(subject.id));
      return state.subjectsIndex;
    }
    async function loadSubjectsIndexAsync() {
      if (state.rawSubjectsIndex.length > 0) return loadSubjectsIndex();
      if (window.AndroidBridge && typeof window.AndroidBridge.getSubjectsIndexJsonAsync === "function") {
        try {
          const raw = await fn.callPortalBridgeAsync((cbId) => window.AndroidBridge.getSubjectsIndexJsonAsync(cbId), "[]");
          state.rawSubjectsIndex = parseSubjectsIndexPayload(raw);
          state.subjectsIndex = state.rawSubjectsIndex.filter((subject) => fn.isSubjectEnabled(subject.id));
          return state.subjectsIndex;
        } catch (_e) {
        }
      }
      return loadSubjectsIndex();
    }
    async function loadModelPapersAsync() {
      if (state.modelPapers.length > 0) return state.modelPapers;
      if (window.AndroidBridge && typeof window.AndroidBridge.getModelPapersJsonAsync === "function") {
        try {
          const raw = await fn.callPortalBridgeAsync((cbId) => window.AndroidBridge.getModelPapersJsonAsync(cbId), "[]");
          const validSubjectIds = new Set((await loadSubjectsIndexAsync()).map((subject) => subject.id));
          const parsed = JSON.parse(raw || "[]");
          state.modelPapers = Array.isArray(parsed) ? parsed.filter((paper) => paper && typeof paper.id === "string" && validSubjectIds.has(paper.subjectId)).map((paper) => {
            paper.predictedTopics = Array.isArray(paper.predictedTopics) ? paper.predictedTopics.filter((item) => typeof item === "string") : [];
            paper.mcqCount = Number(paper.mcqCount) || 0;
            paper.shortCount = Number(paper.shortCount) || 0;
            paper.longCount = Number(paper.longCount) || 0;
            return paper;
          }) : [];
          return state.modelPapers;
        } catch (_e) {
        }
      }
      return loadModelPapers();
    }
    async function loadPracticeExtraBankAsync(subjectId) {
      if (!subjectId) return { mcqs: [], shortQuestions: [], longQuestions: [] };
      if (state.practiceExtraBank.has(subjectId)) return loadPracticeExtraBank(subjectId);
      if (window.AndroidBridge && typeof window.AndroidBridge.getPracticeBankJsonAsync === "function") {
        try {
          const raw = await fn.callPortalBridgeAsync((cbId) => window.AndroidBridge.getPracticeBankJsonAsync(subjectId, cbId), "{}");
          const parsed = JSON.parse(raw || "{}");
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            state.practiceExtraBank.set(subjectId, parsed);
          }
        } catch (_e) {
        }
      }
      return loadPracticeExtraBank(subjectId);
    }
    async function getSubjectFullAsync(subjectId, requestedChapterIds) {
      if (window.AndroidBridge && typeof window.AndroidBridge.getSubjectJsonAsync === "function") {
        try {
          const summary = (await loadSubjectsIndexAsync()).find((subject) => subject.id === subjectId);
          if (summary) {
            const allChapterIds = (summary.chapterSummaries || []).map((ch) => Number(ch.id)).filter((id) => id > 0);
            const chapterIds = Array.isArray(requestedChapterIds) && requestedChapterIds.length ? Array.from(new Set(requestedChapterIds.map(Number).filter((id) => allChapterIds.includes(id)))) : allChapterIds;
            const missingIds = chapterIds.filter((id) => !state.subjectChapterCache.has(subjectId + ":" + id));
            if (missingIds.length) {
              const raw = await fn.callPortalBridgeAsync((cbId) => window.AndroidBridge.getSubjectJsonAsync(subjectId, JSON.stringify(missingIds), cbId), "{}");
              const data = JSON.parse(raw || "{}");
              if (data && Array.isArray(data.chapters)) {
                data.chapters.forEach((ch) => {
                  if (ch && allChapterIds.includes(Number(ch.id))) {
                    ["mcqs", "shortQuestions", "longQuestions", "importantFacts", "keyPointGroups", "definitions"].forEach((k) => {
                      if (!Array.isArray(ch[k])) ch[k] = [];
                    });
                    ch.mcqs = ch.mcqs.filter((item) => item && typeof item === "object").map(sanitizeMcq);
                    ch.shortQuestions = ch.shortQuestions.filter((item) => item && typeof item === "object").map(sanitizeSubjective);
                    ch.longQuestions = ch.longQuestions.filter((item) => item && typeof item === "object").map(sanitizeSubjective);
                    state.subjectChapterCache.set(subjectId + ":" + Number(ch.id), ch);
                  }
                });
              }
            }
          }
        } catch (_e) {
        }
      }
      return getSubjectFull(subjectId, requestedChapterIds);
    }
    async function loadModelPaperAsync(paperId) {
      if (window.AndroidBridge && typeof window.AndroidBridge.getModelPaperJsonAsync === "function") {
        try {
          const raw = await fn.callPortalBridgeAsync((cbId) => window.AndroidBridge.getModelPaperJsonAsync(paperId, cbId), "{}");
          const paper = JSON.parse(raw || "{}");
          if (paper && paper.id === paperId) {
            paper.mcqs = Array.isArray(paper.mcqs) ? paper.mcqs.filter((item) => item && typeof item === "object").map(sanitizeMcq) : [];
            paper.shortQuestions = Array.isArray(paper.shortQuestions) ? paper.shortQuestions.filter((item) => item && typeof item === "object").map(sanitizeSubjective) : [];
            paper.longQuestions = Array.isArray(paper.longQuestions) ? paper.longQuestions.filter((item) => item && typeof item === "object").map(sanitizeSubjective) : [];
            return paper;
          }
        } catch (_e) {
        }
      }
      return loadModelPaper(paperId);
    }
    function loadModelPapers() {
      if (state.modelPapers.length > 0) return state.modelPapers;
      try {
        const raw = window.AndroidBridge ? window.AndroidBridge.getModelPapersJson() : "[]";
        const validSubjectIds = new Set(loadSubjectsIndex().map((subject) => subject.id));
        const parsed = JSON.parse(raw || "[]");
        state.modelPapers = Array.isArray(parsed) ? parsed.filter((paper) => paper && typeof paper.id === "string" && validSubjectIds.has(paper.subjectId)).map((paper) => {
          paper.predictedTopics = Array.isArray(paper.predictedTopics) ? paper.predictedTopics.filter((item) => typeof item === "string") : [];
          paper.mcqCount = Number(paper.mcqCount) || 0;
          paper.shortCount = Number(paper.shortCount) || 0;
          paper.longCount = Number(paper.longCount) || 0;
          return paper;
        }) : [];
      } catch (e) {
        console.error("Could not load model papers", e);
        state.modelPapers = [];
      }
      return state.modelPapers;
    }
    function loadPracticeExtraBank(subjectId) {
      if (!subjectId) return { mcqs: [], shortQuestions: [], longQuestions: [] };
      if (state.practiceExtraBank.has(subjectId)) {
        const cached = state.practiceExtraBank.get(subjectId);
        state.practiceExtraBank.delete(subjectId);
        state.practiceExtraBank.set(subjectId, cached);
        return cached;
      }
      try {
        const raw = window.AndroidBridge && window.AndroidBridge.getPracticeBankJson ? window.AndroidBridge.getPracticeBankJson(subjectId) : "{}";
        const parsed = JSON.parse(raw || "{}");
        const bank = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : { mcqs: [], shortQuestions: [], longQuestions: [] };
        const prefix = subjectId.slice(0, 3).toUpperCase() + "-PB-";
        const overridesAll = fn.getAdminQuestionOverridesMap();
        const subOverrides = overridesAll && overridesAll[subjectId] || {};
        const seenIds = /* @__PURE__ */ new Set();
        if (Array.isArray(bank.mcqs)) {
          bank.mcqs = bank.mcqs.map(function(m, idx) {
            const qid = m.id || prefix + String(idx + 1).padStart(4, "0");
            seenIds.add(qid);
            const ov = subOverrides[qid];
            if (ov) {
              let ovOpts = m.options;
              try {
                if (ov.optionsJson) ovOpts = JSON.parse(ov.optionsJson);
              } catch (_e) {
              }
              return Object.assign({}, m, {
                id: qid,
                chapterId: ov.chapterId || m.chapterId || 1,
                question: ov.question || m.question,
                options: Array.isArray(ovOpts) && ovOpts.length ? ovOpts : m.options,
                correctIndex: ov.correctIndex != null ? Number(ov.correctIndex) : m.correctIndex,
                explanation: ov.explanation != null ? ov.explanation : m.explanation,
                _overridden: true
              });
            }
            return m.id ? m : Object.assign({}, m, { id: qid });
          });
          Object.keys(subOverrides).forEach(function(qid) {
            if (seenIds.has(qid)) return;
            const ov = subOverrides[qid];
            if (!ov || !ov.question) return;
            let ovOpts = [];
            try {
              if (ov.optionsJson) ovOpts = JSON.parse(ov.optionsJson);
            } catch (_e) {
            }
            bank.mcqs.unshift({
              id: qid,
              chapterId: ov.chapterId || 1,
              question: ov.question,
              options: Array.isArray(ovOpts) ? ovOpts : [],
              correctIndex: Number(ov.correctIndex || 0),
              explanation: ov.explanation || "",
              isCustom: true,
              _overridden: true
            });
          });
        }
        state.practiceExtraBank.set(subjectId, bank);
        if (state.practiceExtraBank.size > 5) state.practiceExtraBank.delete(state.practiceExtraBank.keys().next().value);
        return bank;
      } catch (e) {
        console.error("Could not load supplementary practice questions", e);
        return { mcqs: [], shortQuestions: [], longQuestions: [] };
      }
    }
    function getSubjectFull(subjectId, requestedChapterIds) {
      try {
        const summary = loadSubjectsIndex().find((subject) => subject.id === subjectId) || (Array.isArray(state.rawSubjectsIndex) ? state.rawSubjectsIndex.find((subject) => subject.id === subjectId) : null);
        if (!summary) {
          throw new Error("Unsupported subject selection");
        }
        const allChapterIds = (summary.chapterSummaries || []).map((chapter) => Number(chapter.id)).filter((id) => id > 0);
        const chapterIds = Array.isArray(requestedChapterIds) && requestedChapterIds.length ? Array.from(new Set(requestedChapterIds.map(Number).filter((id) => allChapterIds.includes(id)))) : allChapterIds;
        const missingIds = chapterIds.filter((id) => !state.subjectChapterCache.has(subjectId + ":" + id));
        const newlyLoaded = /* @__PURE__ */ new Map();
        if (missingIds.length && !window.AndroidBridge?.getSubjectJson) {
          throw new Error("Chapter data is unavailable");
        }
        if (missingIds.length) {
          const raw = window.AndroidBridge.getSubjectJson(subjectId, JSON.stringify(missingIds));
          const data = JSON.parse(raw || "{}");
          if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Subject data is invalid");
          (Array.isArray(data.chapters) ? data.chapters : []).forEach((chapter) => {
            if (!chapter || typeof chapter !== "object" || !allChapterIds.includes(Number(chapter.id))) return;
            ["mcqs", "shortQuestions", "longQuestions", "importantFacts", "keyPointGroups", "definitions"].forEach((key2) => {
              if (!Array.isArray(chapter[key2])) chapter[key2] = [];
            });
            chapter.mcqs = chapter.mcqs.filter((item) => item && typeof item === "object").map(sanitizeMcq);
            try {
              const subOv = fn.getAdminQuestionOverridesMap()[subjectId] || {};
              const chNum = Number(chapter.id);
              const seenChIds = /* @__PURE__ */ new Set();
              chapter.mcqs = chapter.mcqs.map((m, idx) => {
                const qid = m.id || subjectId.slice(0, 3).toUpperCase() + "-CH" + String(chNum).padStart(2, "0") + "-Q" + String(idx + 1).padStart(2, "0");
                seenChIds.add(qid);
                const ov = subOv[qid];
                if (!ov) return m.id ? m : Object.assign({}, m, { id: qid });
                let ovOpts = m.options;
                try {
                  if (ov.optionsJson) ovOpts = JSON.parse(ov.optionsJson);
                } catch (_e) {
                }
                return Object.assign({}, m, {
                  id: qid,
                  question: ov.question || m.question,
                  options: Array.isArray(ovOpts) && ovOpts.length ? ovOpts : m.options,
                  correctIndex: ov.correctIndex != null ? Number(ov.correctIndex) : m.correctIndex,
                  explanation: ov.explanation != null ? ov.explanation : m.explanation,
                  _overridden: true
                });
              });
              Object.keys(subOv).forEach((qid) => {
                const ov = subOv[qid];
                if (!ov || !ov.question || seenChIds.has(qid) || Number(ov.chapterId || 1) !== chNum) return;
                let ovOpts = [];
                try {
                  if (ov.optionsJson) ovOpts = JSON.parse(ov.optionsJson);
                } catch (_e) {
                }
                chapter.mcqs.unshift(sanitizeMcq({
                  id: qid,
                  chapterId: chNum,
                  question: ov.question,
                  options: Array.isArray(ovOpts) ? ovOpts : [],
                  correctIndex: Number(ov.correctIndex || 0),
                  explanation: ov.explanation || "",
                  isCustom: true,
                  _overridden: true
                }));
              });
            } catch (_e) {
            }
            chapter.shortQuestions = chapter.shortQuestions.filter((item) => item && typeof item === "object").map(sanitizeSubjective);
            chapter.longQuestions = chapter.longQuestions.filter((item) => item && typeof item === "object").map(sanitizeSubjective);
            const key = subjectId + ":" + Number(chapter.id);
            newlyLoaded.set(Number(chapter.id), chapter);
            state.subjectChapterCache.delete(key);
            state.subjectChapterCache.set(key, chapter);
            if (state.subjectChapterCache.size > 18) state.subjectChapterCache.delete(state.subjectChapterCache.keys().next().value);
          });
        }
        const chapters = chapterIds.map((id) => newlyLoaded.get(id) || state.subjectChapterCache.get(subjectId + ":" + id)).filter(Boolean);
        return Object.assign({}, summary, { chapters });
      } catch (e) {
        console.error("Could not load subject data for " + subjectId, e);
        return { id: subjectId, chapterSummaries: [], chapters: [] };
      }
    }
    function loadSubjectFull(subjectId, requestedChapterIds) {
      return getSubjectFull(subjectId, requestedChapterIds);
    }
    function loadModelPaper(paperId) {
      try {
        if (!window.AndroidBridge || !window.AndroidBridge.getModelPaperJson) return null;
        const paper = JSON.parse(window.AndroidBridge.getModelPaperJson(paperId) || "{}");
        if (!paper || paper.id !== paperId) return null;
        paper.mcqs = Array.isArray(paper.mcqs) ? paper.mcqs.filter((item) => item && typeof item === "object").map(sanitizeMcq) : [];
        paper.shortQuestions = Array.isArray(paper.shortQuestions) ? paper.shortQuestions.filter((item) => item && typeof item === "object").map(sanitizeSubjective) : [];
        paper.longQuestions = Array.isArray(paper.longQuestions) ? paper.longQuestions.filter((item) => item && typeof item === "object").map(sanitizeSubjective) : [];
        return paper;
      } catch (e) {
        console.error("Could not load model paper " + paperId, e);
        return null;
      }
    }
    function esc2(str) {
      return _sharedEsc(str);
    }
    function escAttr2(str) {
      return _sharedEscAttr ? _sharedEscAttr(str) : String(str ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }
    function escMath2(str) {
      return String(_sharedEscMath(str) || "").replace(/&lt;(\/?(?:sup|sub))&gt;/gi, "<$1>").replace(/&lt;span\s+class=(?:&quot;|&#39;)math-(vec|frac|num|den)(?:&quot;|&#39;)&gt;([\s\S]*?)&lt;\/span&gt;/gi, '<span class="math-$1">$2</span>');
    }
    function sanitizeHttpUrlPortal(raw, fallback) {
      return _sharedSanitizeHttpUrl(raw, fallback);
    }
    function safeStorageGetPortal(key, fallback) {
      const v = _sharedSafeStorageGet(key);
      return v == null ? fallback === void 0 ? null : fallback : v;
    }
    function safeStorageSetPortal(key, val) {
      _sharedSafeStorageSet(key, String(val));
    }
    function safeJsonParsePortal(raw, fallback) {
      return _sharedSafeJsonParse(raw, fallback);
    }
    function subjectSummaryById(id) {
      return loadSubjectsIndex().find((s) => s.id === id) || loadSubjectsIndex()[0];
    }
    function isHundredMarkSubject2(subjectId) {
      return _sharedIsHundredMarkSubject(subjectId);
    }
    function getBoardBlueprint2(subjectId) {
      return _sharedGetBoardBlueprint(subjectId);
    }
    function seededShuffle2(arr, seedNum) {
      return _sharedSeededShuffle(arr, seedNum);
    }
    function hashStr2(str) {
      return _sharedHashStr(str);
    }
    function gatherSubjectPools(subjectId, chapterIds, difficultyFilter) {
      const sub = getSubjectFull(subjectId, chapterIds);
      const rawExtra = loadPracticeExtraBank(subjectId);
      const extra = rawExtra && typeof rawExtra === "object" && !Array.isArray(rawExtra) ? rawExtra : { mcqs: [], shortQuestions: [], longQuestions: [] };
      extra.mcqs = Array.isArray(extra.mcqs) ? extra.mcqs.filter((item) => item && typeof item === "object").map(sanitizeMcq) : [];
      extra.shortQuestions = Array.isArray(extra.shortQuestions) ? extra.shortQuestions.filter((item) => item && typeof item === "object").map(sanitizeSubjective) : [];
      extra.longQuestions = Array.isArray(extra.longQuestions) ? extra.longQuestions.filter((item) => item && typeof item === "object").map(sanitizeSubjective) : [];
      const chapters = (sub.chapters || []).filter((ch) => !chapterIds || chapterIds.length === 0 || chapterIds.includes(ch.id));
      const chMap = {};
      (sub.chapters || []).forEach((c) => {
        chMap[c.id] = c.titleHindi;
      });
      const allMcqs = [];
      const allShorts = [];
      const allLongs = [];
      const seenQ = /* @__PURE__ */ new Set();
      const seenS = /* @__PURE__ */ new Set();
      const seenL = /* @__PURE__ */ new Set();
      function pushMcq(m, cid, ctitle, srcTag, diffTag) {
        const key = (m.question || "").trim().slice(0, 85);
        if (!key || seenQ.has(key)) return;
        seenQ.add(key);
        allMcqs.push(Object.assign({}, m, {
          chapterId: cid || m.chapterId || 1,
          chapterTitle: ctitle || chMap[cid || m.chapterId || 1] || "Ch " + (cid || 1),
          _source: srcTag || m.source || "board",
          _difficulty: diffTag || m.difficulty || "board"
        }));
      }
      function pushShort(s, cid, ctitle) {
        const key = (s.question || "").trim().slice(0, 85);
        if (!key || seenS.has(key)) return;
        seenS.add(key);
        allShorts.push(Object.assign({}, s, { chapterId: cid || s.chapterId || 1, chapterTitle: ctitle || chMap[cid || s.chapterId || 1] || "", marks: 2 }));
      }
      function pushLong(l, cid, ctitle) {
        const key = (l.question || "").trim().slice(0, 85);
        if (!key || seenL.has(key)) return;
        seenL.add(key);
        allLongs.push(Object.assign({}, l, { chapterId: cid || l.chapterId || 1, chapterTitle: ctitle || chMap[cid || l.chapterId || 1] || "", marks: 5 }));
      }
      (extra.mcqs || []).forEach((m) => {
        if (!chapterIds || chapterIds.length === 0 || chapterIds.includes(m.chapterId)) {
          pushMcq(m, m.chapterId, chMap[m.chapterId], m.source, m.difficulty);
        }
      });
      (extra.shortQuestions || []).forEach((s) => {
        if (!chapterIds || chapterIds.length === 0 || chapterIds.includes(s.chapterId)) {
          pushShort(s, s.chapterId, chMap[s.chapterId]);
        }
      });
      (extra.longQuestions || []).forEach((l) => {
        if (!chapterIds || chapterIds.length === 0 || chapterIds.includes(l.chapterId)) {
          pushLong(l, l.chapterId, chMap[l.chapterId]);
        }
      });
      chapters.forEach((ch) => {
        (ch.mcqs || []).forEach((m) => {
          const yr = String(m.year || "");
          const isVvi = m.variants && m.variants.length > 0 || yr.split(",").length >= 2 || yr.includes("2025") || yr.includes("2026");
          pushMcq(m, ch.id, ch.titleHindi, "pyq", isVvi ? "vvi" : "board");
        });
        (ch.shortQuestions || []).forEach((s) => pushShort(s, ch.id, ch.titleHindi));
        (ch.longQuestions || []).forEach((l) => pushLong(l, ch.id, ch.titleHindi));
        if (ch.expected2027 && typeof ch.expected2027 === "object") {
          (ch.expected2027.mcqs || []).forEach((m) => pushMcq(sanitizeMcq(m), ch.id, ch.titleHindi, "vvi", "vvi"));
          (ch.expected2027.shortQuestions || []).forEach((s) => pushShort(sanitizeSubjective(s), ch.id, ch.titleHindi));
          (ch.expected2027.longQuestions || []).forEach((l) => pushLong(sanitizeSubjective(l), ch.id, ch.titleHindi));
        }
      });
      let rankedMcqs = allMcqs;
      if (difficultyFilter === "ncert") {
        const pref = allMcqs.filter((m) => m._difficulty === "ncert" || m._source === "ncert");
        const rest = allMcqs.filter((m) => !(m._difficulty === "ncert" || m._source === "ncert"));
        rankedMcqs = pref.concat(rest);
      } else if (difficultyFilter === "vvi") {
        const pref = allMcqs.filter((m) => m._difficulty === "vvi" || m._source === "vvi");
        const rest = allMcqs.filter((m) => !(m._difficulty === "vvi" || m._source === "vvi"));
        rankedMcqs = pref.concat(rest);
      }
      return { sub, mcqs: rankedMcqs, shorts: allShorts, longs: allLongs };
    }
    function buildQuestionPool(subjectId, chapterIds, mcqLimit, shortLimit, longLimit, title, durationMin, officialPattern, difficultyFilter, practiceMode, seedVal, selectedTopicIds, selectedSubTopicIds) {
      const pools = gatherSubjectPools(subjectId, chapterIds, difficultyFilter || "board");
      const tSet = new Set(Array.isArray(selectedTopicIds) ? selectedTopicIds : []);
      const stSet = new Set(Array.isArray(selectedSubTopicIds) ? selectedSubTopicIds : []);
      const hasTopicScope = tSet.size > 0 || stSet.size > 0;
      if (officialPattern && (!chapterIds || chapterIds.length === 0) && !hasTopicScope) {
        const seenM = new Set(pools.mcqs.map((x) => String(x.question || "").trim().toLowerCase().slice(0, 72)));
        const seenS = new Set(pools.shorts.map((x) => String(x.question || "").trim().toLowerCase().slice(0, 72)));
        const seenL = new Set(pools.longs.map((x) => String(x.question || "").trim().toLowerCase().slice(0, 72)));
        if (pools.mcqs.length < mcqLimit || pools.shorts.length < shortLimit || pools.longs.length < longLimit) {
          const subModels = loadModelPapers().filter((p) => p.subjectId === subjectId);
          subModels.forEach((p) => {
            (p.mcqs || []).forEach((m) => {
              const k = String(m.question || "").trim().toLowerCase().slice(0, 72);
              if (k && !seenM.has(k)) {
                seenM.add(k);
                pools.mcqs.push(sanitizeMcq(m));
              }
            });
            (p.shortQuestions || []).forEach((s) => {
              const k = String(s.question || "").trim().toLowerCase().slice(0, 72);
              if (k && !seenS.has(k)) {
                seenS.add(k);
                pools.shorts.push(sanitizeSubjective(s));
              }
            });
            (p.longQuestions || []).forEach((l) => {
              const k = String(l.question || "").trim().toLowerCase().slice(0, 72);
              if (k && !seenL.has(k)) {
                seenL.add(k);
                pools.longs.push(sanitizeSubjective(l));
              }
            });
          });
        }
      }
      const pick = (arr, limit, salt) => {
        if (limit <= 0 || arr.length === 0) return [];
        const list = seedVal != null ? seededShuffle2(arr, seedVal + salt) : seededShuffle2(arr, Date.now() + salt);
        return list.slice(0, Math.min(limit, list.length));
      };
      const pickScoped = (arr, limit, salt, textFn) => {
        if (!hasTopicScope) return pick(arr, limit, salt);
        const { matched, others } = fn.prioritizeItemsByTopicScopePortal(arr, textFn, (x) => x.chapterId, subjectId, tSet, stSet);
        if (matched.length >= limit) return pick(matched, limit, salt);
        return matched.concat(pick(others, Math.max(0, limit - matched.length), salt + 7));
      };
      let mcqs;
      if (difficultyFilter === "ncert" || difficultyFilter === "vvi") {
        const primary = pools.mcqs.filter((m) => m._difficulty === difficultyFilter || m._source === difficultyFilter);
        const secondary = pools.mcqs.filter((m) => !(m._difficulty === difficultyFilter || m._source === difficultyFilter));
        const combined = pickScoped(primary, mcqLimit, 11, (m) => `${m.question || ""} ${m.questionEn || ""} ${m.explanation || ""} ${m.explanationEn || ""}`).concat(pickScoped(secondary, Math.max(0, mcqLimit - primary.length), 23, (m) => `${m.question || ""} ${m.questionEn || ""} ${m.explanation || ""} ${m.explanationEn || ""}`));
        mcqs = combined.slice(0, Math.min(mcqLimit, pools.mcqs.length));
      } else {
        mcqs = pickScoped(pools.mcqs, mcqLimit, 17, (m) => `${m.question || ""} ${m.questionEn || ""} ${m.explanation || ""} ${m.explanationEn || ""}`);
      }
      const shorts = pickScoped(pools.shorts, shortLimit, 31, (s) => `${s.question || ""} ${s.questionEn || ""} ${(s.answerPoints || []).join(" ")} ${(s.answerPointsEn || []).join(" ")}`);
      const longs = pickScoped(pools.longs, longLimit, 47, (l) => `${l.question || ""} ${l.questionEn || ""} ${(l.answerPoints || []).join(" ")} ${(l.answerPointsEn || []).join(" ")}`);
      const is100 = isHundredMarkSubject2(subjectId);
      const mcqCap = officialPattern ? Math.min(mcqs.length, is100 ? 50 : 35) : mcqs.length;
      const shortCap = officialPattern ? Math.min(shorts.length, is100 ? 15 : 10) : shorts.length;
      const longCap = officialPattern ? Math.min(longs.length, is100 ? 4 : 3) : longs.length;
      return {
        id: "test-" + Date.now(),
        subjectId,
        subjectHindi: pools.sub && pools.sub.nameHindi || subjectId,
        title,
        durationMinutes: durationMin,
        remainingSec: durationMin * 60,
        practiceMode: practiceMode || "timed",
        mcqChoiceCap: Math.max(1, mcqCap),
        shortChoiceCap: Math.max(0, shortCap),
        longChoiceCap: Math.max(0, longCap),
        mcqs,
        shortQuestions: shorts,
        longQuestions: longs,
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
    const api = {
      loadSavedQuestions,
      persistSavedQuestions,
      savedQuestionKey,
      isQuestionSaved,
      toggleSavedQuestion,
      getSubjectChapterProgress,
      loadCbtExamThemePortal,
      saveCbtExamThemePortal,
      applyCbtExamThemePortalInPlace,
      isPortalExamActive,
      syncNativeExamModePortal,
      formatHalfMarkPortal,
      formatDurationShortPortal,
      countAnswerWordsPortal,
      ensureCbtMetaPortal,
      isSectionQuestionAnsweredPortal,
      getCbtTileStatusPortal,
      getCbtSectionCountsPortal,
      appendDictatedTranscriptPortal,
      stopCbtVoiceDictationPortal,
      resolveVoiceLocalePortal,
      startCbtVoiceDictationPortal,
      defaultAnalytics,
      showActionError,
      sanitizeMcq,
      sanitizeSubjective,
      loadAnalytics,
      syncNativeCompletedTestsCountPortal,
      persistAnalytics,
      loadSubjectsIndex,
      loadSubjectsIndexAsync,
      loadModelPapers,
      loadModelPapersAsync,
      loadPracticeExtraBank,
      loadPracticeExtraBankAsync,
      getSubjectFull,
      getSubjectFullAsync,
      loadSubjectFull,
      loadModelPaper,
      loadModelPaperAsync,
      esc: esc2,
      escAttr: escAttr2,
      escMath: escMath2,
      sanitizeHttpUrlPortal,
      safeStorageGetPortal,
      safeStorageSetPortal,
      safeJsonParsePortal,
      subjectSummaryById,
      isHundredMarkSubject: isHundredMarkSubject2,
      getBoardBlueprint: getBoardBlueprint2,
      seededShuffle: seededShuffle2,
      hashStr: hashStr2,
      gatherSubjectPools,
      buildQuestionPool
    };
    ctx.registerFn(api);
    return api;
  }
