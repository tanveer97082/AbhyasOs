  function createThemeAndNativeBridgeCallbacks(ctx) {
    const { shared, state, fn, MODE } = ctx;
    const { normalizeThemeMode: _sharedNormalizeThemeMode } = shared;
    function normalizePortalThemeId(raw) {
      return _sharedNormalizeThemeMode(raw);
    }
    function applyAppAppearance(themeMode, accentHex, notifyNative) {
      const root = document.documentElement;
      const body = document.body;
      const resolved = themeMode === "system" ? window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "abhyas-dark" : "abhyas-light" : normalizePortalThemeId(themeMode);
      const meta = state.PORTAL_THEME_META[resolved] || state.PORTAL_THEME_META["abhyas-dark"];
      root.setAttribute("data-theme", resolved);
      root.style.colorScheme = meta.isLight ? "light" : "dark";
      if (body) {
        body.setAttribute("data-theme", resolved);
        ["theme-abhyas-dark", "theme-abhyas-light", "theme-editorial", "theme-light", "theme-sepia", "theme-midnight", "theme-amoled", "theme-cyber", "theme-eye-shield", "dark", "light"].forEach((cls) => {
          body.classList.remove(cls);
        });
        body.classList.add("theme-" + resolved);
        body.classList.add(meta.isLight ? "light" : "dark");
      }
      const cleanHex = String(accentHex || "").trim();
      if (/^#[0-9A-Fa-f]{6}$/.test(cleanHex)) {
        root.style.setProperty("--accent-primary", cleanHex);
        root.style.setProperty("--brand", cleanHex);
        root.style.setProperty("--brand-dark", cleanHex);
        const r2 = parseInt(cleanHex.slice(1, 3), 16);
        const g = parseInt(cleanHex.slice(3, 5), 16);
        const b = parseInt(cleanHex.slice(5, 7), 16);
        const lum = 0.299 * r2 + 0.587 * g + 0.114 * b;
        root.style.setProperty("--brand-ink", lum > 165 ? "#0F172A" : "#FFFFFF");
      } else {
        root.style.removeProperty("--accent-primary");
        root.style.removeProperty("--brand");
        root.style.removeProperty("--brand-dark");
        root.style.removeProperty("--brand-ink");
      }
      if (notifyNative === true) {
        try {
          if (window.AndroidBridge && typeof window.AndroidBridge.syncAppTheme === "function") {
            window.AndroidBridge.syncAppTheme(resolved, meta.statusBarHex, meta.isLight);
          }
        } catch (_e) {
        }
      }
    }
    function registerNativeBridgeWindowCallbacks() {
      window.openStreakBreakdownModal = function() {
        fn.closeAllPortalModals();
        state.portalStreakModalOpen = true;
        if (MODE === "dashboard") fn.renderDashboard();
      };
      window.openTargetSetupModal = function() {
        fn.closeAllPortalModals();
        state.portalTargetModalOpen = true;
        if (MODE === "dashboard") fn.renderDashboard();
      };
      window.openPortalSyllabusModal = function() {
        fn.closeAllPortalModals();
        state.portalLiveSyllabusModalOpen = true;
        if (MODE === "dashboard") fn.renderDashboard();
      };
      window.openPortalFlashcards = function() {
        fn.closeAllPortalModals();
        state.formulaSheetOpen = false;
        state.qrMode = "flashcards";
        if (MODE === "revision") fn.renderRevisionView();
      };
      window.refreshDashboard = function() {
        state.analytics = fn.loadAnalytics();
        state.quickRev = fn.loadQuickRev();
        state.portalFocusStore = fn.loadPortalFocusStore();
        if (MODE === "dashboard") {
          fn.syncPortalStudyXp(false);
          if (typeof fn.renderDashboard === "function") fn.renderDashboard();
          if (typeof fn.requestPortalCommunitySync === "function") fn.requestPortalCommunitySync();
        } else if (MODE === "revision") {
          if (typeof fn.renderRevisionView === "function") fn.renderRevisionView();
        } else if (MODE === "notices") {
          if (typeof fn.renderNoticesView === "function") fn.renderNoticesView();
        }
      };
      window.openRevisionContext = function(subjectId, chapterId) {
        if (subjectId && fn.isSubjectEnabled(subjectId)) state.qrSubjectId = subjectId;
        if (chapterId) {
          state.qrChapterId = Number(chapterId) || 1;
          state.qrSelectedChapters = /* @__PURE__ */ new Set([state.qrChapterId]);
        }
        state.qrCardIdx = 0;
        state.qrCardFlipped = false;
        state.qrAutoPlayIdx = 0;
        state.qrMatch = null;
        state.quickRev = fn.loadQuickRev();
        if (MODE === "revision") fn.renderRevisionView();
      };
      window.startConfiguredTest = function(jsonStr) {
        try {
          const cfg = JSON.parse(jsonStr);
          if (!cfg || typeof cfg !== "object" || Array.isArray(cfg)) throw new Error("Test configuration is invalid");
          state.directExamActivePortal = Boolean(cfg.directExam || cfg.returnToDashboard);
          state.analytics = fn.loadAnalytics();
          if (cfg.type === "resume" && state.analytics.resumableTest) {
            state.activeTest = Object.assign({
              mcqs: [],
              shortQuestions: [],
              longQuestions: [],
              mcqAnswers: {},
              shortDrafts: {},
              shortScores: {},
              shortRevealed: {},
              longDrafts: {},
              longScores: {},
              longRevealed: {},
              submitted: false
            }, state.analytics.resumableTest);
            state.activeSection = state.activeTest.mcqs.length ? "A" : state.activeTest.shortQuestions.length ? "B" : "C";
            state.cbtPaletteOpen = false;
            state.cbtSubmitConfirmOpen = false;
            state.cbtChoiceNotice = "";
            fn.ensureCbtMetaPortal(state.activeTest);
            fn.startTimer();
            fn.renderTestsView();
          } else if (cfg.type === "browse") {
            fn.stopTimer();
            fn.stopCbtVoiceDictationPortal(true);
            state.activeTest = null;
            state.directExamActivePortal = false;
            fn.syncNativeExamModePortal(false);
            fn.renderTestsView();
          } else if (cfg.type === "model") {
            fn.startCatalogSetById(cfg.paperId);
          } else if (cfg.type === "custom" || !cfg.type && cfg.subjectId) {
            const subObj = fn.subjectSummaryById(cfg.subjectId);
            const chIds = Array.isArray(cfg.chapterIds) ? cfg.chapterIds : Array.isArray(cfg.chapters) ? cfg.chapters : [];
            const pat = String(cfg.pattern || "").toLowerCase();
            const customMatch = pat.match(/^custom_(\d+)$/);
            const inferredMcq = cfg.mcqCount != null ? cfg.mcqCount : cfg.questionCount != null ? Number(cfg.questionCount) : customMatch ? Math.max(10, Math.min(100, Number(customMatch[1]))) : pat === "chapter_sprint" ? 25 : pat === "100m" ? 100 : pat === "70m" ? 70 : 35;
            const title = cfg.title && String(cfg.title).trim() ? String(cfg.title).trim() : `Custom Test — ${subObj ? subObj.nameHindi : cfg.subjectId}` + (chIds.length ? ` (${chIds.length} Ch)` : " (Full Syllabus)");
            const customSess = fn.buildQuestionPool(
              cfg.subjectId,
              chIds,
              inferredMcq,
              cfg.shortCount != null ? cfg.shortCount : cfg.eventId || cfg.questionCount != null ? 0 : 10,
              cfg.longCount != null ? cfg.longCount : cfg.eventId || cfg.questionCount != null ? 0 : 3,
              title,
              cfg.durationMin || cfg.durationMinutes || 90,
              cfg.officialPattern != null ? !!cfg.officialPattern : pat === "70m" || pat === "100m",
              cfg.difficulty || "board",
              cfg.practiceMode || "timed"
            );
            customSess.modeLabel = cfg.modeLabel || (cfg.eventId ? "Live Mega Test" : "Custom Exam");
            if (cfg.eventId) customSess.eventId = String(cfg.eventId);
            if (cfg.modeTag) customSess.modeTag = String(cfg.modeTag);
            fn.requestLaunchExamPortal(customSess);
          }
        } catch (e) {
          fn.showActionError(e);
        }
      };
      window.setAppTheme = function(themeOrDark) {
        const nextMode = typeof themeOrDark === "string" ? themeOrDark : themeOrDark ? "abhyas-dark" : "abhyas-light";
        applyAppAppearance(nextMode, "", false);
      };
      window.setStudyMedium = function(mediumCode) {
        const next = mediumCode === "en" ? "en" : "hi";
        if (next === state.studyMedium) return;
        state.studyMedium = next;
        state.qrMatch = null;
        fn.renderActivePortalMode();
      };
      window.setActiveLanguageSubject = function(langCode) {
        const next = fn.isUrduSubjectPortal(langCode) ? "urdu" : "hindi";
        if (next === state.activeLanguageSubject) return;
        state.activeLanguageSubject = next;
        state.modelPapers = [];
        state.practiceSetsCatalogCache = null;
        if (state.builderSubjectId && !fn.isSubjectEnabled(state.builderSubjectId)) {
          state.builderSubjectId = next;
          state.builderSelectedChapters.clear();
        }
        if (state.qrSubjectId && !fn.isSubjectEnabled(state.qrSubjectId)) {
          state.qrSubjectId = next;
          state.qrChapterId = 1;
          state.qrSelectedChapters.clear();
          state.qrMatch = null;
        }
        if (state.boardSubId && !fn.isSubjectEnabled(state.boardSubId)) {
          state.boardSubId = next;
        }
        if (MODE === "tests") fn.loadModelPapers();
        fn.renderActivePortalMode();
      };
      window.refreshPhoneFocusGate = function() {
        fn.refreshPortalDigitalWellbeing();
        fn.renderPortalGlobalOverlays();
        if (MODE === "dashboard" && !state.portalAuthModalOpen && !state.portalOnboardingOpen) fn.renderDashboard();
      };
      window.syncFromNative = function(payloadJson) {
        try {
          const data = typeof payloadJson === "string" ? JSON.parse(payloadJson) : payloadJson || {};
          const nextTheme = data.themeMode || (data.dark ? "amoled" : "light");
          const prevThemeAttr = document.documentElement.getAttribute("data-theme") || "";
          applyAppAppearance(nextTheme, data.accentColor || "", false);
          let changed = false;
          if (Array.isArray(data.enabledSubjects) && data.enabledSubjects.length > 0) {
            const nextKey = data.enabledSubjects.slice().sort().join(",");
            const prevKey = state.enabledSubjectsSet ? Array.from(state.enabledSubjectsSet).sort().join(",") : "";
            if (nextKey !== prevKey) {
              state.enabledSubjectsSet = new Set(data.enabledSubjects);
              state.modelPapers = [];
              state.practiceSetsCatalogCache = null;
              changed = true;
            }
          }
          if (data.studyMedium) {
            const nextMed = data.studyMedium === "en" ? "en" : "hi";
            if (nextMed !== state.studyMedium) {
              state.studyMedium = nextMed;
              state.qrMatch = null;
              changed = true;
            }
          }
          if (data.activeLanguageSubject) {
            const nextLang = fn.isUrduSubjectPortal(data.activeLanguageSubject) ? "urdu" : "hindi";
            if (nextLang !== state.activeLanguageSubject) {
              state.activeLanguageSubject = nextLang;
              state.modelPapers = [];
              state.practiceSetsCatalogCache = null;
              changed = true;
            }
          }
          const subs = fn.loadSubjectsIndex();
          const fallbackSub = subs[0] && subs[0].id || "biology";
          if (state.builderSubjectId && !fn.isSubjectEnabled(state.builderSubjectId)) {
            state.builderSubjectId = fallbackSub;
            state.builderSelectedChapters.clear();
            changed = true;
          }
          if (state.qrSubjectId && !fn.isSubjectEnabled(state.qrSubjectId)) {
            state.qrSubjectId = fallbackSub;
            state.qrChapterId = 1;
            state.qrSelectedChapters.clear();
            state.qrMatch = null;
            changed = true;
          }
          if (state.boardSubId && !fn.isSubjectEnabled(state.boardSubId)) {
            state.boardSubId = fallbackSub;
            changed = true;
          }
          if (state.testHubSubjectId && !fn.isSubjectEnabled(state.testHubSubjectId)) {
            state.testHubSubjectId = null;
            changed = true;
          }
          if (data.goalCategory) state.portalOnboardingDraft.goalCategory = String(data.goalCategory);
          if (data.board) state.portalOnboardingDraft.board = String(data.board);
          if (data.classLevel) state.portalOnboardingDraft.classLevel = String(data.classLevel);
          if (data.stream) state.portalOnboardingDraft.stream = String(data.stream);
          if (data.targetTrackId) {
            const nextTrack = String(data.targetTrackId);
            if (state.portalOnboardingDraft.targetTrackId !== nextTrack || state.portalExamPackTrackId !== nextTrack) {
              state.portalOnboardingDraft.targetTrackId = nextTrack;
              state.portalExamPackTrackId = nextTrack;
              changed = true;
            }
          }
          if (typeof data.featureControlsJson === "string" && data.featureControlsJson && !state.portalAdminFeatureDirty) {
            try {
              const parsedFc = JSON.parse(data.featureControlsJson);
              if (parsedFc && typeof parsedFc === "object") {
                const nextFcStr = JSON.stringify(parsedFc);
                const prevFcStr = JSON.stringify(state.portalFeatureControls || {});
                if (nextFcStr !== prevFcStr) {
                  state.portalFeatureControls = parsedFc;
                  fn.enforcePortalAllowedThemeIfNeeded();
                  try {
                    localStorage.setItem(fn.PORTAL_FEATURE_CONTROLS_KEY, nextFcStr);
                  } catch (_e) {
                  }
                  changed = true;
                }
              }
            } catch (_e) {
            }
          }
          if (typeof data.floatingAiBubbleEnabled === "boolean" && typeof window.setPortalFloatingAiEnabled === "function") {
            window.setPortalFloatingAiEnabled(data.floatingAiBubbleEnabled);
          }
          if (typeof data.ttsSpeechRate === "number" && (data.ttsSpeechRate === 0.85 || data.ttsSpeechRate === 1 || data.ttsSpeechRate === 1.25)) {
            fn.setPortalTtsRate(data.ttsSpeechRate);
          }
          if (typeof data.guestMode === "boolean" && data.signedIn !== true) {
            if (data.guestMode && !state.portalGuestMode) {
              state.portalGuestMode = true;
              try {
                localStorage.setItem(state.PORTAL_GUEST_MODE_KEY, "1");
              } catch (_e) {
              }
              if (state.portalAuthModalOpen && document.querySelector(".portal-auth-fullscreen")) {
                state.portalAuthModalOpen = false;
              }
              changed = true;
            }
          }
          if (changed && prevThemeAttr !== void 0) {
            if (MODE === "tests") fn.loadModelPapers();
            fn.renderActivePortalMode();
          }
        } catch (e) {
          console.error("syncFromNative failed", e);
        }
      };
      const prevOcrCb = window.onNativeOcrResult;
      window.onNativeOcrResult = function(callbackId, text) {
        const cleaned = String(text || "").trim();
        if (callbackId === "snap_flashcard") {
          state.snapModalOpen = true;
          if (cleaned) {
            const lines = cleaned.split(/\r?\n/).map(function(l) {
              return l.trim();
            }).filter(Boolean);
            if (!state.snapFront.trim() && lines.length >= 2) {
              state.snapFront = lines[0].slice(0, 140);
              state.snapBack = lines.slice(1).join("\n");
            } else {
              state.snapBack = state.snapBack.trim() ? state.snapBack.trim() + "\n" + cleaned : cleaned;
            }
            state.snapStatus = fn.containsUrduScript(cleaned) ? fn.t("✓ Urdu (RTL) OCR scanned! Edit & save.", "✓ उर्दू (RTL) OCR स्कैन पूरा! संपादित कर सहेजें।") : fn.t("✓ Photo OCR scanned! Edit & save.", "✓ फ़ोटो OCR स्कैन पूरा! संपादित कर सहेजें।");
          } else {
            state.snapStatus = fn.t("No text detected — try clearer lighting.", "टेक्स्ट नहीं मिला — स्पष्ट फ़ोटो लें।");
          }
          fn.renderActivePortalMode();
          return;
        }
        if (callbackId && (callbackId.indexOf("short_") === 0 || callbackId.indexOf("long_") === 0) && state.activeTest) {
          const isShort = callbackId.indexOf("short_") === 0;
          const idx = Number(callbackId.slice(isShort ? 6 : 5));
          const list = isShort ? state.activeTest.shortQuestions : state.activeTest.longQuestions;
          const drafts = isShort ? state.activeTest.shortDrafts : state.activeTest.longDrafts;
          if (Number.isFinite(idx) && list[idx]) {
            if (cleaned) {
              drafts[idx] = drafts[idx] ? drafts[idx] + "\n" + cleaned : cleaned;
              state.cbtVoiceStatus = fn.containsUrduScript(cleaned) ? fn.t("✓ Urdu (RTL) handwritten answer scanned! Will be graded on Submit.", "✓ उर्दू (RTL) हस्तलिखित उत्तर स्कैन हुआ! सबमिट पर मूल्यांकन होगा।") : fn.t("✓ Handwritten answer scanned & added! Will be graded on Submit.", "✓ हस्तलिखित उत्तर स्कैन होकर जुड़ गया! सबमिट पर मूल्यांकन होगा।");
            } else {
              state.cbtVoiceStatus = fn.t("No text detected — try clearer lighting or type/dictate your answer.", "टेक्स्ट नहीं मिला — स्पष्ट प्रकाश में पुनः स्कैन करें या बोलकर लिखें।");
            }
            if (state.activeTest.submitted) {
              const useEnSubj = state.cbtLangMode === "en" || state.cbtLangMode !== "hi" && fn.useEnglishFor(state.activeTest.subjectId);
              fn.evaluateSingleSubjectivePortal(isShort ? "short" : "long", idx, useEnSubj, false);
              fn.recalculateSubmittedSummaryPortal();
            }
            state.analytics.resumableTest = state.activeTest;
            fn.persistAnalytics();
            fn.renderLiveCbt();
            return;
          }
        }
        if (callbackId === "screen_crop_tutor" || callbackId === "floating_tutor" || !callbackId) {
          ensureAiTutor();
          state.fai.minimized = false;
          fn.closeAllPortalModals();
          state.fai.open = true;
          state.fai.minimized = false;
          if (cleaned) {
            state.fai.input = "";
            state.fai.status = "";
            fn.sendPortalAiMessage(cleaned, "ocr");
          } else {
            state.fai.status = state.studyMedium === "en" ? "No text detected — try clearer lighting." : "टेक्स्ट नहीं मिला — कृपया स्पष्ट फ़ोटो लें।";
            fn.renderFai();
          }
          return;
        }
        if (typeof prevOcrCb === "function") prevOcrCb(callbackId, text);
      };
      window.onNativeVoiceDictationState = function(callbackId, listening, statusText) {
        if (callbackId === "floating_tutor") {
          const isListeningFai = listening === true || listening === "listening";
          state.fai.voiceListening = isListeningFai;
          if (isListeningFai) {
            state.fai.status = state.studyMedium === "en" ? "🎙️ Listening… speak in Hindi, English, or Urdu" : "🎙️ सुन रहे हैं… हिंदी, English या उर्दू में बोलें";
          } else {
            state.fai.status = statusText ? String(statusText) : "";
          }
          fn.renderFai();
          return;
        }
        const isListening = Boolean(listening);
        if (isListening) {
          state.cbtVoiceActiveKey = String(callbackId || state.cbtVoiceActiveKey || "");
          if (statusText) state.cbtVoiceStatus = String(statusText);
        } else {
          if (!callbackId || state.cbtVoiceActiveKey === callbackId) {
            state.cbtVoiceActiveKey = null;
            state.cbtVoiceInterim = "";
          }
          if (statusText) state.cbtVoiceStatus = String(statusText);
        }
        if (state.activeTest && !state.activeTest.submitted) fn.renderLiveCbt();
      };
      window.onNativeVoiceDictationResult = function(callbackId, transcript, isFinal) {
        const clean = String(transcript || "").trim();
        if (callbackId === "floating_tutor") {
          ensureAiTutor();
          if (!clean) return;
          if (isFinal) {
            state.fai.voiceListening = false;
            state.fai.input = state.fai.input.trim() ? state.fai.input.trim() + " " + clean : clean;
            state.fai.status = state.studyMedium === "en" ? "✓ Voice captured! Tap ➤ to ask." : "✓ प्रश्न लिख लिया गया! भेजने के लिए ➤ दबाएँ।";
            fn.renderFai();
          } else {
            const stEl = document.getElementById("faiStatusBar");
            if (stEl) stEl.textContent = "🎙️ " + clean;
          }
          return;
        }
        if (!state.activeTest || state.activeTest.submitted || !callbackId) return;
        const isShort = callbackId.indexOf("short_") === 0;
        const isLong = callbackId.indexOf("long_") === 0;
        if (!isShort && !isLong) return;
        const idx = Number(callbackId.slice(isShort ? 6 : 5));
        if (!isFinal) {
          state.cbtVoiceInterim = clean;
          fn.renderLiveCbt();
          return;
        }
        state.cbtVoiceInterim = "";
        state.cbtVoiceActiveKey = null;
        if (clean) {
          fn.appendDictatedTranscriptPortal(isShort ? "short" : "long", idx, clean);
          state.cbtVoiceStatus = fn.t("✓ Voice answer transcribed! Edit freely or submit when ready.", "✓ बोलकर लिखा उत्तर जुड़ गया! आवश्यकतानुसार संपादित करें।");
        }
        fn.renderLiveCbt();
      };
      window.onNativeExamBackPressed = function() {
        if (!state.activeTest || state.activeTest.submitted) {
          fn.syncNativeExamModePortal(false);
          return;
        }
        if (state.cbtPaletteOpen) {
          state.cbtPaletteOpen = false;
          fn.renderLiveCbt();
          return;
        }
        state.cbtSubmitConfirmOpen = !state.cbtSubmitConfirmOpen;
        fn.renderLiveCbt();
      };
      window.onNativeTestsBackPressed = function() {
        if (state.teamTestModal && state.teamTestModal.open) {
          if (state.teamTestModal.step === "create" || state.teamTestModal.step === "join") {
            state.teamTestModal.step = "choose";
            state.teamTestModal.error = "";
            fn.renderPortalFeatureOverlays();
            return true;
          }
          if (state.teamTestModal.step === "lobby") {
            fn.stopTeamTestTimers();
            state.teamTestModal.step = "choose";
            state.teamTestModal.ctx = null;
            state.teamTestModal.error = "";
            fn.renderPortalFeatureOverlays();
            return true;
          }
          if (state.teamTestModal.step === "review") {
            state.teamTestModal.step = "result";
            fn.renderPortalFeatureOverlays();
            return true;
          }
          fn.closeTeamTestModal(false);
          return true;
        }
        if (state.reviewingHistoryIdPortal) {
          state.reviewingHistoryIdPortal = null;
          fn.renderPortalFeatureOverlays();
          return true;
        }
        if (state.testHistoryHubOpenPortal) {
          state.testHistoryHubOpenPortal = false;
          fn.renderPortalFeatureOverlays();
          return true;
        }
        if (state.testHubScopeOpen) {
          state.testHubScopeOpen = false;
          fn.renderTestsView();
          return true;
        }
        if (state.testHubSubjectId) {
          state.testHubSubjectId = null;
          if (state.testHubSelectedChapters && typeof state.testHubSelectedChapters.clear === "function") state.testHubSelectedChapters.clear();
          if (state.testHubSelectedTopicIds && typeof state.testHubSelectedTopicIds.clear === "function") state.testHubSelectedTopicIds.clear();
          if (state.testHubSelectedSubTopicIds && typeof state.testHubSelectedSubTopicIds.clear === "function") state.testHubSelectedSubTopicIds.clear();
          if (state.testHubExpandedUnits && typeof state.testHubExpandedUnits.clear === "function") state.testHubExpandedUnits.clear();
          fn.renderTestsView();
          return true;
        }
        if (state.pendingExamPortal) {
          state.pendingExamPortal = null;
          fn.renderPortalFeatureOverlays();
          return !state.directExamActivePortal;
        }
        return false;
      };
      window.onNativeDirectExamExit = function() {
        fn.stopTimer();
        fn.stopCbtVoiceDictationPortal(true);
        fn.exitExamLockPortal();
        state.directExamActivePortal = false;
        state.pendingExamPortal = null;
        state.pendingSprintPortal = null;
        state.activeTest = null;
        state.cbtChoiceNotice = "";
        fn.syncNativeExamModePortal(false);
        if (typeof fn.renderPortalFeatureOverlays === "function") fn.renderPortalFeatureOverlays();
      };
      window.onNativeExamFocusLost = function(reason) {
        fn.recordExamFocusViolationPortal(reason || "app_switched");
      };
      window.onNativeExamEnvStatus = function(payloadJson) {
        try {
          const p = JSON.parse(String(payloadJson || "{}"));
          const resolvedOnline = typeof p.isOffline === "boolean" ? !p.isOffline : typeof p.isOnline === "boolean" ? p.isOnline : state.examEnvPortal.isOnline;
          state.examEnvPortal = Object.assign({}, state.examEnvPortal, {
            isOnline: resolvedOnline,
            networkType: p.networkType ? String(p.networkType) : state.examEnvPortal.networkType,
            dndGranted: typeof p.dndGranted === "boolean" ? p.dndGranted : state.examEnvPortal.dndGranted,
            dndActive: typeof p.isDndEnabled === "boolean" ? p.isDndEnabled : typeof p.dndActive === "boolean" ? p.dndActive : state.examEnvPortal.dndActive,
            screenPinned: typeof p.isScreenPinned === "boolean" ? p.isScreenPinned : typeof p.screenPinned === "boolean" ? p.screenPinned : state.examEnvPortal.screenPinned,
            fullscreenActive: Boolean(p.isImmersive || p.fullscreenActive || p.isLocked),
            isLocked: typeof p.isLocked === "boolean" ? p.isLocked : state.examEnvPortal.isLocked,
            isNativeAndroid: true
          });
          if ((state.pendingExamPortal || state.pendingSprintPortal) && typeof fn.renderPortalFeatureOverlays === "function") fn.renderPortalFeatureOverlays();
        } catch (_e) {
        }
      };
      window.onNativeBridgeEvent = function(eventType, payloadJson) {
        const type = String(eventType || "").trim().toUpperCase();
        let p = {};
        try {
          p = payloadJson ? JSON.parse(String(payloadJson)) : {};
        } catch (_e) {
        }
        if (type === "VOICE_RESULT" && window.onNativeVoiceDictationResult) {
          window.onNativeVoiceDictationResult(String(p.callbackId || state.cbtVoiceActiveKey || "voice_subj"), String(p.transcript || p.text || ""), true);
        } else if (type === "VOICE_PARTIAL" && window.onNativeVoiceDictationResult) {
          window.onNativeVoiceDictationResult(String(p.callbackId || state.cbtVoiceActiveKey || "voice_subj"), String(p.transcript || p.text || ""), false);
        } else if (type === "OCR_RESULT" && window.onNativeOcrResult) {
          window.onNativeOcrResult(String(p.callbackId || "floating_tutor"), String(p.text || p.recognizedText || ""));
        } else if (type === "AI_DOWNLOAD_PROGRESS" && window.onOfflineAiModelStatus) {
          window.onOfflineAiModelStatus(typeof payloadJson === "string" ? payloadJson : JSON.stringify(p));
        } else if (type === "EXAM_FOCUS_LOST" && window.onNativeExamFocusLost) {
          window.onNativeExamFocusLost(String(p.reason || "app_switched"));
        } else if (type === "PROTECTION_STATE_CHANGED" && window.onNativeExamEnvStatus) {
          window.onNativeExamEnvStatus(typeof payloadJson === "string" ? payloadJson : JSON.stringify(p));
        }
      };
      window.__portalPostJump = function(mode) {
        try {
          window.localStorage.setItem("abhyasos_portal_pending_qr_mode", String(mode || "weak_topics"));
        } catch (e) {
        }
        try {
          if (window.AndroidBridge && window.AndroidBridge.openRevisionTab) {
            window.AndroidBridge.openRevisionTab(state.qrSubjectId || "biology", 1);
          }
        } catch (e) {
        }
      };
      window.openTestHistoryHub = function() {
        if (state.activeTest && !state.activeTest.submitted) return;
        state.testHistoryHubOpenPortal = true;
        state.reviewingHistoryIdPortal = null;
        state.testHistoryTabPortal = "history";
        fn.renderPortalFeatureOverlays();
      };
      window.onNativeTtsState = function(speaking) {
        const wasPodcast = state.portalTtsSource === "chapter_podcast";
        state.portalTtsPlaying = Boolean(speaking);
        if (!speaking) {
          if (wasPodcast && state.portalChapterPodcast.playing && !state.portalChapterPodcast.paused) {
            fn.advancePortalPodcastItem();
            return;
          }
          state.portalTtsSource = "";
        }
        fn.renderFai();
        if (MODE === "revision") fn.renderRevisionView();
      };
      window.openUninstallApprovalDialog = function() {
        fn.closeAllPortalModals();
        state.portalUninstallStatus = "";
        state.portalUninstallModalOpen = true;
        fn.renderPortalGlobalOverlays();
        if (MODE === "dashboard") fn.renderDashboard();
      };
      window.openPortalAccountModal = function() {
        fn.refreshPortalGoogleAuthSync();
        if (window.AndroidBridge && typeof window.AndroidBridge.fetchAppConfigJson === "function") {
          try {
            window.AndroidBridge.fetchAppConfigJson("auth_settings", "portal_auth_cfg");
          } catch (_e) {
          }
        }
        fn.closeAllPortalModals();
        state.portalAuthStep = "welcome";
        state.portalAuthModalOpen = true;
        state.portalAuthGateAutoOpened = false;
        state.portalAuthError = "";
        state.portalAuthNotice = "";
        state.portalConsentHighlight = false;
        fn.renderPortalGlobalOverlays();
        if (MODE === "dashboard") fn.renderDashboard();
      };
      window.onOfficialEbookStatus = function(ebookId, status, detail) {
        const id = String(ebookId || "").trim();
        const st = String(status || "").trim().toLowerCase();
        if (!id) return;
        if (st === "downloading" || st === "started" || st === "queued") {
          state.portalDownloadingEbooks.add(id);
        } else if (st === "downloaded" || st === "ready" || st === "completed") {
          state.portalDownloadingEbooks.delete(id);
          state.portalDownloadedEbooks[id] = true;
          fn.savePortalDownloadedEbooks();
          fn.showPortalToast(fn.t("✓ Official E-Book downloaded for offline reading!", "✓ आधिकारिक ई-बुक ऑफ़लाइन पढ़ने के लिए तैयार!"), "ok");
        } else if (st === "error" || st === "failed" || st === "cancelled") {
          state.portalDownloadingEbooks.delete(id);
          fn.showPortalToast(String(detail || fn.t("E-Book download failed.", "ई-बुक डाउनलोड विफल।")), "warn");
        }
        fn.renderPortalGlobalOverlays();
        if (MODE === "dashboard") fn.renderDashboard();
      };
      window.onNativeSignedOut = function() {
        const curRecentEmail = state.portalGoogleAuth && state.portalGoogleAuth.recentEmail || "";
        const curRecentName = state.portalGoogleAuth && state.portalGoogleAuth.recentName || "";
        const curRecentProvider = state.portalGoogleAuth && state.portalGoogleAuth.recentProvider || "";
        const curConsent = Boolean(state.portalGoogleAuth && state.portalGoogleAuth.consentAccepted);
        state.portalGoogleAuth = {
          configured: !!(state.portalGoogleAuth && state.portalGoogleAuth.configured),
          signedIn: false,
          isAdmin: false,
          role: "student",
          uid: "",
          email: "",
          displayName: "",
          photoUrl: "",
          recentEmail: curRecentEmail,
          recentName: curRecentName,
          recentProvider: curRecentProvider,
          consentAccepted: curConsent
        };
        state.portalGuestMode = false;
        try {
          localStorage.removeItem(state.PORTAL_GUEST_MODE_KEY);
        } catch (_e) {
        }
        state.portalAuthStep = "welcome";
        state.portalAuthBusy = false;
        state.portalAuthError = "";
        state.portalAuthNotice = "";
        state.portalAuthNameVal = "";
        state.portalAuthEmailVal = "";
        state.portalPhoneStage = "enter";
        state.portalPhoneNumberVal = "";
        state.portalPhoneLinkStage = "enter";
        state.portalConsentHighlight = false;
        state.portalAdminModalOpen = false;
        state.portalAdminLoading = false;
        state.portalAdminAttempted = false;
        state.portalAdminData = { users: [], crashReports: [], liveTests: [], uninstallRequests: [] };
        state.portalAdminVault = null;
        state.portalRoleViewAs = "";
        try {
          localStorage.removeItem("abhyasos_view_as_role_v1");
          localStorage.removeItem("abhyasos.viewAsPerspective.v1");
          localStorage.removeItem("abhyasos.viewAsTrack.v1");
          localStorage.removeItem("abhyasos.emailVerified.v1");
          localStorage.removeItem("abhyasos.verifiedPhone.v1");
          localStorage.removeItem("abhyasos.pendingOtp.v1.phone");
          localStorage.removeItem("abhyasos.pendingOtp.v1.email");
        } catch (_e) {
        }
        state.portalLastUninstallMarker = "";
        fn.stopPortalUninstallLockListener();
        if (fn.isPortalAuthGateRequired()) {
          state.portalAuthModalOpen = true;
          fn.syncNativePreLoginAndGuestChrome();
        } else if (window.AndroidBridge && typeof window.AndroidBridge.syncRoleChrome === "function") {
          try {
            window.AndroidBridge.syncRoleChrome("student", false);
          } catch (_e) {
          }
        }
        fn.renderPortalGlobalOverlays();
        fn.renderActivePortalMode();
      };
      window.onNativeUninstallLockUpdate = function(lockJson) {
        try {
          const parsed = typeof lockJson === "string" ? JSON.parse(lockJson || "{}") : lockJson;
          fn.handlePortalUninstallLockDoc(parsed);
        } catch (_e) {
        }
      };
      window.openPortalPdfViewer = fn.openPortalPdfViewer;
      window.onNativeSubjectiveEvalResult = function(callbackId, payloadJson) {
        if (!state.activeTest || !callbackId) return;
        try {
          const parsed = typeof payloadJson === "string" ? JSON.parse(payloadJson) : payloadJson;
          const isShort = callbackId.indexOf("short_") === 0;
          const isLong = callbackId.indexOf("long_") === 0;
          if (!isShort && !isLong) return;
          const idx = Number(callbackId.slice(isShort ? 6 : 5));
          const maxMarks = isShort ? 2 : 5;
          const prevDet = state.autoGradeDetails[callbackId];
          const rawVal = Number(parsed && parsed.score !== void 0 ? parsed.score : prevDet ? prevDet.score : 0);
          const sc = Math.max(0, Math.min(maxMarks, Math.round(rawVal * 2) / 2));
          const pct = Math.round(sc / maxMarks * 100);
          if (isShort) state.activeTest.shortScores[idx] = sc;
          else state.activeTest.longScores[idx] = sc;
          if (prevDet) {
            state.autoGradeDetails[callbackId] = Object.assign({}, prevDet, {
              score: sc,
              percentage: pct,
              feedback: parsed && parsed.feedback ? String(parsed.feedback) : prevDet.feedback,
              missedPoints: parsed && Array.isArray(parsed.missedPoints) ? parsed.missedPoints.map(String) : prevDet.missedPoints,
              engine: parsed && parsed.engine === "small_ai" ? "On-Device AI Tutor" : prevDet.engine,
              weakTagged: pct < 60
            });
          }
          state.autoGradeFeedback[callbackId] = `[On-Device AI Tutor] ${fn.formatHalfMarkPortal(sc)}/${maxMarks} (${pct}%) · ${parsed && parsed.feedback || ""}`;
          if (state.activeTest.submitted) fn.recalculateSubmittedSummaryPortal();
          state.analytics.resumableTest = state.activeTest;
          fn.persistAnalytics();
          fn.renderLiveCbt();
        } catch (_e) {
        }
      };
      window.onAasanBhashaResult = function(_reqId, answer) {
        state.fai.busy = false;
        const reply = fn.sanitizePortalAasanReply(String(answer || ""));
        if (reply) {
          state.fai.messages.push({
            id: "ai_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
            role: "ai",
            text: reply,
            isUrdu: fn.containsUrduScript(reply)
          });
          if (state.fai.messages.length > 40) state.fai.messages = state.fai.messages.slice(-40);
        }
        state.fai.status = "";
        fn.renderFai();
        fn.scrollFaiFeed();
      };
      window.onOfflineAiModelStatus = function(payload) {
        fn.refreshPortalAiModelStatusFromBridge(payload);
        fn.renderFai();
        if (state.portalOnboardingOpen && typeof fn.renderDashboard === "function") {
          fn.renderDashboard();
        }
      };
      window.setPortalFloatingAiEnabled = function(enabled) {
        const next = Boolean(enabled);
        state.fai.open = next;
        if (!next) {
          state.fai.minimized = true;
          state.fai.fullscreen = false;
          fn.stopPortalVoice(true);
          fn.stopSpeechReadAloud();
        }
        fn.renderFai();
      };
      window.openPortalFloatingAiTutor = function() {
        ensureAiTutor();
        fn.closeAllPortalModals();
        state.fai.open = true;
        state.fai.minimized = false;
        fn.renderPortalGlobalOverlays();
        fn.renderActivePortalMode();
        fn.renderFai();
        fn.scrollFaiFeed();
      };
    }
    const api = {
      normalizePortalThemeId,
      applyAppAppearance,
      registerNativeBridgeWindowCallbacks
    };
    ctx.registerFn(api);
    return api;
  }
