  function createCbtTimersProctoringAndHistory(ctx) {
    const { shared, state, fn, MODE } = ctx;
    const {
      renderQuestionStatusBadgeHtml: _sharedRenderQuestionStatusBadgeHtml,
      renderHistoryAttemptCardHtml: _sharedRenderHistoryAttemptCardHtml,
      renderExamKpiGridHtml: _sharedRenderExamKpiGridHtml,
      makeTeamShortCode: _sharedMakeTeamShortCode,
      encodeTeamCode: _sharedEncodeTeamCode,
      decodeTeamCode: _sharedDecodeTeamCode,
      encodeTeamResultCode: _sharedEncodeTeamResultCode,
      decodeTeamResultCode: _sharedDecodeTeamResultCode,
      encodeTeamChapterMask: _sharedEncodeTeamChapterMask,
      parseTeamSubjectToken: _sharedParseTeamSubjectToken,
      parseTeamCountMode: _sharedParseTeamCountMode,
      teamSubjectOptions: _sharedTeamSubjectOptions,
      buildTeamPool: _sharedBuildTeamPool,
      recordAttempts: _sharedRecordAttempts,
      formatMockClock: _sharedFormatMockClock,
      bankItemToMistake: _sharedBankItemToMistake,
      ABHYAS_SUBJECT_BANKS: _sharedAbhyasSubjectBanks
    } = shared;
    function stopTimer() {
      if (state.timerInterval) {
        clearInterval(state.timerInterval);
        state.timerInterval = null;
      }
    }
    function startTimer() {
      stopTimer();
      if (!state.activeTest || state.activeTest.submitted) return;
      fn.ensureCbtMetaPortal(state.activeTest);
      if (state.activeTest.durationMinutes > 0 && !state.activeTest.timerEndsAtMs) {
        state.activeTest.timerEndsAtMs = Date.now() + Math.max(0, state.activeTest.remainingSec || 0) * 1e3;
      }
      if (!state.activeTest.timerStartedAtMs) {
        state.activeTest.timerStartedAtMs = Date.now() - Math.max(0, state.activeTest.elapsedSec || 0) * 1e3;
      }
      state.timerInterval = setInterval(() => {
        if (!state.activeTest || state.activeTest.submitted) {
          stopTimer();
          return;
        }
        fn.ensureCbtMetaPortal(state.activeTest);
        const prevElapsed = state.activeTest.elapsedSec || 0;
        state.activeTest.elapsedSec = Math.max(prevElapsed, Math.round((Date.now() - state.activeTest.timerStartedAtMs) / 1e3));
        const deltaSec = Math.max(1, state.activeTest.elapsedSec - prevElapsed);
        state.activeTest.sectionTimeSec[state.activeSection] = (state.activeTest.sectionTimeSec[state.activeSection] || 0) + deltaSec;
        const isTimed = state.activeTest.durationMinutes > 0;
        if (isTimed) {
          if (state.activeTest.timerEndsAtMs) {
            state.activeTest.remainingSec = Math.max(0, Math.round((state.activeTest.timerEndsAtMs - Date.now()) / 1e3));
          } else {
            state.activeTest.remainingSec = Math.max(0, (state.activeTest.remainingSec || 0) - 1);
          }
        }
        const el = document.getElementById("liveTimerDisplay");
        if (el) {
          el.textContent = "⏱ " + formatTime(isTimed ? state.activeTest.remainingSec : state.activeTest.elapsedSec);
          if (isTimed && state.activeTest.remainingSec <= 300) el.classList.add("low");
        }
        if (state.activeTest.elapsedSec % 15 === 0) {
          state.analytics.resumableTest = state.activeTest;
          fn.persistAnalytics();
        }
        if (isTimed && state.activeTest.remainingSec <= 0) {
          fn.submitActiveTest();
        }
      }, 1e3);
    }
    function formatTime(sec) {
      const s = Math.max(0, sec | 0);
      const h = Math.floor(s / 3600);
      const m = Math.floor(s % 3600 / 60);
      const r2 = s % 60;
      const pad = (n2) => n2 < 10 ? "0" + n2 : "" + n2;
      return h > 0 ? `${h}:${pad(m)}:${pad(r2)}` : `${pad(m)}:${pad(r2)}`;
    }
    function readExamEnvPortal() {
      const fallbackOnline = navigator.onLine !== false;
      const webFs = Boolean(document.fullscreenElement);
      const fallback = {
        isOnline: fallbackOnline,
        networkType: fallbackOnline ? "Wi-Fi / Mobile Data" : "Offline",
        dndGranted: false,
        dndActive: false,
        screenPinned: false,
        fullscreenActive: webFs || state.examLockEnteredPortal,
        isLocked: state.examLockEnteredPortal,
        isNativeAndroid: Boolean(window.AndroidBridge && window.AndroidBridge.enterExamLockMode)
      };
      try {
        const bridge = window.AndroidBridge || window.NativeBridge;
        const raw = bridge && typeof bridge.getDeviceProtectionStatus === "function" ? bridge.getDeviceProtectionStatus() : bridge && typeof bridge.getExamEnvironmentStatus === "function" ? bridge.getExamEnvironmentStatus() : "";
        if (raw) {
          const p = JSON.parse(raw);
          const resolvedOnline = typeof p.isOffline === "boolean" ? !p.isOffline : typeof p.isOnline === "boolean" ? p.isOnline : fallback.isOnline;
          return {
            isOnline: resolvedOnline,
            networkType: p.networkType ? String(p.networkType) : fallback.networkType,
            dndGranted: Boolean(p.dndGranted),
            dndActive: Boolean(p.isDndEnabled != null ? p.isDndEnabled : p.dndActive),
            screenPinned: Boolean(p.isScreenPinned != null ? p.isScreenPinned : p.screenPinned),
            fullscreenActive: Boolean(p.isImmersive || p.fullscreenActive || p.isLocked || webFs),
            isLocked: Boolean(p.isLocked != null ? p.isLocked : p.isImmersive),
            isNativeAndroid: true
          };
        }
      } catch (_e) {
      }
      return fallback;
    }
    function enterExamLockPortal(enablePinning, enableDnd, enableImmersive) {
      const wantImm = enableImmersive !== false;
      state.examLockEnteredPortal = true;
      try {
        if (window.AndroidBridge && typeof window.AndroidBridge.enterExamLockMode === "function") {
          window.AndroidBridge.enterExamLockMode(Boolean(enablePinning), Boolean(enableDnd));
        } else if ((wantImm || enablePinning) && document.documentElement && document.documentElement.requestFullscreen && !document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch(function() {
          });
        }
      } catch (_e) {
      }
    }
    function exitExamLockPortal() {
      state.examLockEnteredPortal = false;
      try {
        if (window.AndroidBridge && typeof window.AndroidBridge.exitExamLockMode === "function") {
          window.AndroidBridge.exitExamLockMode();
        }
      } catch (_e) {
      }
      try {
        if (document.fullscreenElement && document.exitFullscreen) {
          document.exitFullscreen().catch(function() {
          });
        }
      } catch (_e) {
      }
    }
    function recordExamFocusViolationPortal(_reason) {
      if (!state.activeTest || state.activeTest.submitted) return;
      const now = Date.now();
      if (now - state.lastExamFocusViolationPortalMs < 1800) return;
      state.lastExamFocusViolationPortalMs = now;
      const maxW = state.activeTest.maxFocusWarnings || 3;
      const nextCount = (state.activeTest.focusSwitches || 0) + 1;
      state.activeTest.focusSwitches = nextCount;
      state.activeTest.maxFocusWarnings = maxW;
      if (nextCount >= maxW) {
        state.activeTest.autoSubmittedByProctor = true;
        state.activeTest.proctorNotice = fn.t(
          `Focus left exam screen ${nextCount}/${maxW} times. Exam auto-submitted by Integrity Shield.`,
          `परीक्षा स्क्रीन से ${nextCount}/${maxW} बार बाहर गए। परीक्षा स्वतः सबमिट हो गई।`
        );
        fn.triggerCompletionPop(fn.t(`🚨 Auto-Submitted · ${nextCount}/${maxW} Focus Switches`, `🚨 स्वतः सबमिट · ${nextCount}/${maxW} फ़ोकस स्विच`));
        fn.submitActiveTest();
        return;
      }
      state.activeTest.proctorNotice = nextCount === maxW - 1 ? fn.t(`⚠️ Focus Left Exam Screen — Warning ${nextCount}/${maxW} (Final Warning! Next switch auto-submits exam.)`, `⚠️ परीक्षा स्क्रीन छोड़ी — चेतावनी ${nextCount}/${maxW} (अंतिम चेतावनी! अगली बार परीक्षा स्वतः सबमिट हो जाएगी।)`) : fn.t(`⚠️ Focus Left Exam Screen — Warning ${nextCount}/${maxW}. Stay inside the exam screen.`, `⚠️ परीक्षा स्क्रीन छोड़ी — चेतावनी ${nextCount}/${maxW}। परीक्षा स्क्रीन पर बने रहें।`);
      state.analytics.resumableTest = state.activeTest;
      fn.persistAnalytics();
      fn.renderLiveCbt();
    }
    function ensurePortalOverlayRoot() {
      let el = document.getElementById("portalFeatureOverlayRoot");
      if (!el) {
        el = document.createElement("div");
        el.id = "portalFeatureOverlayRoot";
        document.body.appendChild(el);
      }
      return el;
    }
    function requestLaunchExamPortal(session) {
      if (!session || !(session.mcqs.length + session.shortQuestions.length + session.longQuestions.length)) {
        fn.showActionError("This test has no questions available yet.");
        return;
      }
      state.examEnvPortal = readExamEnvPortal();
      state.examOfflineHelpPortal = false;
      state.examInstructionsAckPortal = true;
      state.pendingSprintPortal = null;
      state.pendingExamPortal = session;
      state.testHistoryHubOpenPortal = false;
      state.reviewingHistoryIdPortal = null;
      renderPortalFeatureOverlays();
    }
    function requestLaunchSprintPortal(subjectId, chapterId) {
      state.examEnvPortal = readExamEnvPortal();
      state.examOfflineHelpPortal = false;
      state.examInstructionsAckPortal = true;
      state.pendingExamPortal = null;
      const subObj = fn.subjectSummaryById(subjectId);
      const subLbl = subObj ? state.studyMedium === "en" ? subObj.nameEnglish : subObj.nameHindi : subjectId;
      state.pendingSprintPortal = {
        subjectId,
        chapterId,
        title: `⚡ ${fn.t("Quick Revision 10Q Sprint", "क्विक रिवीज़न 10Q स्प्रिंट")} · ${subLbl}`
      };
      renderPortalFeatureOverlays();
    }
    function confirmLaunchPendingExamPortal(withLock) {
      const useLock = withLock !== false;
      const env = readExamEnvPortal();
      state.examEnvPortal = env;
      if (state.pendingSprintPortal) {
        const spReq = state.pendingSprintPortal;
        state.pendingSprintPortal = null;
        state.examOfflineHelpPortal = false;
        renderPortalFeatureOverlays();
        if (useLock) {
          state.lastExamFocusViolationPortalMs = Date.now();
          enterExamLockPortal(state.examLockPinningPortal, state.examLockDndPortal, state.examLockImmersivePortal);
        } else if (state.examLockEnteredPortal) {
          exitExamLockPortal();
        }
        fn.startRapidFireSprint(spReq.subjectId, spReq.chapterId);
        return;
      }
      const s = state.pendingExamPortal;
      if (!s) return;
      const usePin = useLock && Boolean(state.examLockPinningPortal);
      const useImm = useLock && Boolean(state.examLockImmersivePortal || state.examLockPinningPortal);
      const useDnd = useLock && Boolean(state.examLockDndPortal);
      s.focusSwitches = 0;
      s.maxFocusWarnings = 3;
      s.wasOffline = !env.isOnline;
      s.examLocked = usePin || useImm;
      s.dndEnabled = useDnd;
      s.autoSubmittedByProctor = false;
      s.proctorNotice = "";
      state.pendingExamPortal = null;
      state.examOfflineHelpPortal = false;
      renderPortalFeatureOverlays();
      fn.stopCbtVoiceDictationPortal(true);
      state.activeTest = s;
      state.activeSection = state.activeTest.mcqs.length > 0 ? "A" : state.activeTest.shortQuestions.length > 0 ? "B" : "C";
      state.cbtPaletteOpen = false;
      state.cbtPaletteSec = state.activeSection;
      state.cbtSubmitConfirmOpen = false;
      state.cbtReviewFilter = "all";
      state.cbtChoiceNotice = "";
      state.cbtVoiceStatus = "";
      fn.ensureCbtMetaPortal(state.activeTest);
      state.analytics.resumableTest = state.activeTest;
      fn.persistAnalytics();
      state.lastExamFocusViolationPortalMs = Date.now();
      if (useLock && (usePin || useImm || useDnd)) {
        enterExamLockPortal(usePin, useDnd, useImm);
      } else if (!useLock && state.examLockEnteredPortal) {
        exitExamLockPortal();
      }
      startTimer();
      fn.renderTestsView();
    }
    function scoreTierPortal(pct) {
      if (pct >= 80) return { cls: "high", label: fn.t("Excellent", "उत्कृष्ट") };
      if (pct >= 60) return { cls: "mid", label: fn.t("Good", "अच्छा") };
      return { cls: "low", label: fn.t("Needs Review", "सुधार आवश्यक") };
    }
    function formatHistTimePortal(entry) {
      if (entry && entry.timestampIso) {
        try {
          const d = new Date(entry.timestampIso);
          if (!isNaN(d.getTime())) {
            return d.toLocaleDateString(state.studyMedium === "en" ? "en-IN" : "hi-IN", { day: "2-digit", month: "short", year: "numeric" }) + " · " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
          }
        } catch (_e) {
        }
      }
      return entry && entry.date || "";
    }
    function renderScoreTrendSvgPortal(historyDesc) {
      const recent = historyDesc.slice(0, 12).reverse();
      if (!recent.length) return "";
      const w = 520, h = 156, padL = 34, padR = 16, padT = 16, padB = 26;
      const plotW = w - padL - padR, plotH = h - padT - padB;
      const stepX = recent.length > 1 ? plotW / (recent.length - 1) : 0;
      const pts = recent.map((item, i) => {
        const x = recent.length === 1 ? padL + plotW / 2 : padL + i * stepX;
        const pct = Math.max(0, Math.min(100, Math.round(item.percentage || 0)));
        const y = padT + plotH - pct / 100 * plotH;
        return { x, y, pct, label: item.date ? item.date.slice(5) : `T${i + 1}` };
      });
      const linePts = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
      const areaPts = pts.length > 1 ? `${pts[0].x.toFixed(1)},${(padT + plotH).toFixed(1)} ${linePts} ${pts[pts.length - 1].x.toFixed(1)},${(padT + plotH).toFixed(1)}` : "";
      return `<svg class="th-trend-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Score trend">
      ${[0, 50, 80, 100].map((lv) => {
        const gy = padT + plotH - lv / 100 * plotH;
        return `<line x1="${padL}" y1="${gy.toFixed(1)}" x2="${w - padR}" y2="${gy.toFixed(1)}" class="th-grid-line ${lv === 80 ? "target" : ""}" /><text x="${padL - 6}" y="${(gy + 3.5).toFixed(1)}" text-anchor="end" class="th-axis-text">${lv}%</text>`;
      }).join("")}
      ${areaPts ? `<polygon points="${areaPts}" class="th-trend-area" />` : ""}
      ${pts.length > 1 ? `<polyline points="${linePts}" fill="none" class="th-trend-line" />` : ""}
      ${pts.map((p) => `<g><circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.2" class="th-trend-dot ${p.pct >= 80 ? "high" : p.pct >= 60 ? "mid" : "low"}" /><text x="${p.x.toFixed(1)}" y="${Math.max(11, p.y - 8).toFixed(1)}" text-anchor="middle" class="th-dot-val">${p.pct}%</text><text x="${p.x.toFixed(1)}" y="${h - 7}" text-anchor="middle" class="th-axis-text">${fn.esc(p.label)}</text></g>`).join("")}
    </svg>`;
    }
    function retryWrongQuestionsPortal(entryId) {
      const entry = (state.analytics.history || []).find((h) => h.id === entryId);
      if (!entry || !entry.reviewSnapshot) {
        fn.triggerCompletionPop(fn.t("Full question snapshot unavailable for this older attempt.", "इस पुराने प्रयास का प्रश्न स्नैपशॉट उपलब्ध नहीं है।"));
        return;
      }
      const snap = entry.reviewSnapshot;
      const wrongMcqs = (snap.mcqs || []).filter((m, idx) => {
        const picked = snap.mcqAnswers ? snap.mcqAnswers[idx] : void 0;
        return picked === void 0 || Number(picked) !== Number(m.correctIndex);
      });
      const weakShorts = (snap.shortQuestions || []).filter((_, idx) => {
        const sc = snap.shortScores ? snap.shortScores[idx] : void 0;
        return sc === void 0 || Number(sc) < 1.2;
      });
      const weakLongs = (snap.longQuestions || []).filter((_, idx) => {
        const sc = snap.longScores ? snap.longScores[idx] : void 0;
        return sc === void 0 || Number(sc) < 3;
      });
      if (!wrongMcqs.length && !weakShorts.length && !weakLongs.length) {
        fn.triggerCompletionPop(fn.t("🎉 Perfect score! Zero wrong questions to retry.", "🎉 शत-प्रतिशत सही! कोई गलत प्रश्न नहीं।"));
        return;
      }
      const durMin = Math.max(10, Math.round(wrongMcqs.length * 1.2) + weakShorts.length * 4 + weakLongs.length * 8);
      requestLaunchExamPortal({
        id: "retry-wrong-" + Date.now(),
        subjectId: entry.subjectId,
        subjectHindi: entry.subjectHindi,
        title: `🔁 ${fn.t("Wrong Questions Retry", "गलत प्रश्न पुनः अभ्यास")} · ${entry.subjectHindi}`,
        modeLabel: "Wrong-Questions Recovery",
        durationMinutes: durMin,
        remainingSec: durMin * 60,
        practiceMode: "timed",
        mcqChoiceCap: wrongMcqs.length,
        shortChoiceCap: weakShorts.length,
        longChoiceCap: weakLongs.length,
        mcqs: wrongMcqs,
        shortQuestions: weakShorts,
        longQuestions: weakLongs,
        mcqAnswers: {},
        shortDrafts: {},
        shortScores: {},
        shortRevealed: {},
        longDrafts: {},
        longScores: {},
        longRevealed: {},
        submitted: false,
        resultSummary: null
      });
    }
    function practiceWeakChaptersPortal() {
      const weak = Object.values(state.analytics.chapterStats || {}).filter((st) => st.total > 0 && fn.isSubjectEnabled(st.subjectId)).map((st) => Object.assign({}, st, { pct: Math.round(st.correct / Math.max(1, st.total) * 100) })).filter((st) => st.pct < 75).sort((a, b) => a.pct - b.pct);
      if (!weak.length) {
        fn.triggerCompletionPop(fn.t("No weak chapters found yet — complete a test first!", "अभी कोई कमज़ोर अध्याय नहीं मिला — पहले एक टेस्ट दें।"));
        return;
      }
      const primarySub = weak[0].subjectId;
      const chIds = Array.from(new Set(weak.filter((w) => w.subjectId === primarySub).slice(0, 5).map((w) => w.chapterId)));
      const subObj = fn.subjectSummaryById(primarySub);
      const sess = fn.buildQuestionPool(primarySub, chIds, 25, 4, 1, `⚡ ${fn.t("Weak Chapters Recovery", "कमज़ोर अध्याय रिकवरी")} · ${subObj && subObj.nameHindi || primarySub}`, 35, false, "board", "timed");
      sess.modeLabel = "Weak Chapters Recovery";
      requestLaunchExamPortal(sess);
    }
    function computeEntryCapStatsPortal(entry) {
      const snap = entry && entry.reviewSnapshot;
      const cC = entry.correctCount != null ? Number(entry.correctCount) : Number(entry.mcqEarned || 0);
      const wC = entry.wrongCount != null ? Number(entry.wrongCount) : Math.max(0, Number(entry.mcqAttempted || 0) - Number(entry.mcqEarned || 0));
      const mcqCap = Number(entry.choiceCapTotal || snap && snap.mcqChoiceCap || entry.mcqMax || cC + wC);
      const shortCapCnt = Math.round(Number(snap && snap.shortChoiceCap || (entry.shortMax || 0) / 2));
      const longCapCnt = Math.round(Number(snap && snap.longChoiceCap || (entry.longMax || 0) / 5));
      const capTotal = Math.max(1, mcqCap + shortCapCnt + longCapCnt);
      const poolTotal = Math.max(capTotal, Number(entry.totalQuestions || snap && (snap.mcqs || []).length + (snap.shortQuestions || []).length + (snap.longQuestions || []).length || capTotal));
      const attemptedItems = snap ? Object.keys(snap.mcqAnswers || {}).length + Object.values(snap.shortDrafts || {}).filter((v) => String(v || "").trim().length > 0).length + Object.values(snap.longDrafts || {}).filter((v) => String(v || "").trim().length > 0).length : entry.questionsAttempted != null ? Number(entry.questionsAttempted) : cC + wC;
      const mcqAttempted = snap ? Object.keys(snap.mcqAnswers || {}).length : Math.min(mcqCap, Math.max(0, cC + wC));
      const capLeft = Math.max(0, capTotal - attemptedItems);
      const rawPoolLeft = entry.unattemptedCount != null ? Number(entry.unattemptedCount) : Math.max(0, poolTotal - attemptedItems);
      return { cC, wC, capTotal, poolTotal, mcqCap, mcqAttempted, attemptedItems, capLeft, rawPoolLeft };
    }
    function exportHistoryScorecardPdfPortal(entryId) {
      const entry = (state.analytics.history || []).find((h) => h.id === entryId);
      if (!entry) return;
      const tier = scoreTierPortal(entry.percentage || 0);
      const totalEarned = entry.totalEarned != null ? entry.totalEarned : Math.round(((entry.mcqEarned || 0) + (entry.subjEarned || 0)) * 2) / 2;
      const totalMax = entry.totalMax != null ? entry.totalMax : Math.max(1, (entry.mcqMax || 0) + (entry.subjMax || 0));
      const durStr = entry.durationSec ? fn.formatDurationShortPortal(entry.durationSec) : "—";
      const secT = entry.sectionTimeSec || { A: 0, B: 0, C: 0 };
      const switches = entry.focusSwitches || 0;
      const accPct = entry.accuracyPct != null ? entry.accuracyPct : entry.percentage || 0;
      const capStats = computeEntryCapStatsPortal(entry);
      const pOk = Math.round(capStats.cC / capStats.capTotal * 100);
      const pBad = Math.round(capStats.wC / capStats.capTotal * 100);
      const pLeft = Math.max(0, 100 - pOk - pBad);
      const avgSecMcq = capStats.mcqAttempted > 0 && (secT.A || 0) > 0 ? Math.round((secT.A || 0) / capStats.mcqAttempted) : capStats.attemptedItems > 0 && entry.durationSec > 0 ? Math.round(entry.durationSec / capStats.attemptedItems) : 0;
      let studentName = "Student";
      let studentDistrict = "Patna";
      try {
        if (window.AndroidBridge && typeof window.AndroidBridge.getStudentIdentityJson === "function") {
          const idObj = JSON.parse(window.AndroidBridge.getStudentIdentityJson() || "{}");
          if (idObj.studentName) studentName = idObj.studentName;
          if (idObj.district) studentDistrict = idObj.district;
        } else if (state.portalOnboardingDraft && state.portalOnboardingDraft.studentName) {
          studentName = state.portalOnboardingDraft.studentName;
          studentDistrict = state.portalOnboardingDraft.studentDistrict || "Patna";
        }
      } catch (_e) {
      }
      const shortEarnedVal = entry.shortEarned != null ? entry.shortEarned : entry.subjEarned || 0;
      const shortMaxVal = entry.shortMax != null ? entry.shortMax : entry.subjMax || 0;
      const longEarnedVal = entry.longEarned || 0;
      const longMaxVal = entry.longMax || 0;
      const showSecB = shortMaxVal > 0 || shortEarnedVal > 0;
      const showSecC = longMaxVal > 0 || longEarnedVal > 0;
      const intTxt = switches === 0 && !entry.autoSubmittedByProctor ? entry.wasOffline ? "100% Verified Offline · 0 Switches" : "Exam Integrity Verified · 0 Switches" : entry.autoSubmittedByProctor ? `Auto-Submitted by Proctor (${switches}/3)` : `${switches} Focus Switch(es)`;
      const snap = entry.reviewSnapshot;
      const useEn = fn.useEnglishFor(entry.subjectId);
      const isUr = fn.isUrduSubjectPortal(entry.subjectId);
      const optLbls = isUr ? ["الف", "ب", "ج", "د"] : ["A", "B", "C", "D"];
      const chMap = {};
      const mistakeItems = [];
      if (snap && Array.isArray(snap.mcqs)) {
        snap.mcqs.forEach((m, idx) => {
          const picked = snap.mcqAnswers ? snap.mcqAnswers[idx] : void 0;
          if (picked === void 0 || picked === null) return;
          const cid = m.chapterId || 1;
          const cKey = String(cid);
          if (!chMap[cKey]) chMap[cKey] = { chapterId: cid, title: m.chapterTitle || "Chapter " + cid, ok: 0, tot: 0 };
          chMap[cKey].tot += 1;
          const isOk = Number(picked) === Number(m.correctIndex);
          if (isOk) chMap[cKey].ok += 1;
          else {
            const opts = fn.mcqOptionsList(m, useEn);
            mistakeItems.push({
              qNum: idx + 1,
              stem: fn.mcqQuestionText(m, useEn),
              pickedTxt: opts[Number(picked)] || optLbls[Number(picked)] || "",
              correctTxt: opts[Number(m.correctIndex)] || optLbls[Number(m.correctIndex)] || "",
              correctOpt: optLbls[Number(m.correctIndex)] || "A"
            });
          }
        });
      }
      const chRows = Object.values(chMap).map((r2) => Object.assign({}, r2, { pct: Math.round(r2.ok / Math.max(1, r2.tot) * 100) })).sort((a, b) => a.pct - b.pct);
      const fallbackWeak = Array.isArray(entry.weakChapters) ? entry.weakChapters : [];
      const chapterCardHtml = chRows.length > 0 ? `<div style="margin-top:12px;border:1px solid #CBD5E1;border-radius:10px;padding:10px 12px;">
           <div style="font-size:11px;font-weight:800;color:#0F172A;letter-spacing:0.4px;margin-bottom:6px;">CHAPTER-WISE ACCURACY BREAKDOWN</div>
           <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px 14px;">
             ${chRows.slice(0, 8).map((r2) => `<div style="font-size:10.5px;">
               <div style="display:flex;justify-content:space-between;font-weight:700;margin-bottom:2px;"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:74%;">Ch ${r2.chapterId}: ${fn.esc(r2.title)}</span><span style="color:${r2.pct >= 75 ? "#15803D" : r2.pct >= 50 ? "#B45309" : "#DC2626"};">${r2.ok}/${r2.tot} (${r2.pct}%)</span></div>
               <div style="height:5px;background:#E2E8F0;border-radius:99px;overflow:hidden;"><div style="height:100%;width:${r2.pct}%;background:${r2.pct >= 75 ? "#10B981" : r2.pct >= 50 ? "#F59E0B" : "#EF4444"};"></div></div>
             </div>`).join("")}
           </div>
         </div>` : fallbackWeak.length > 0 ? `<div style="margin-top:12px;border:1px solid #CBD5E1;border-radius:10px;padding:10px 12px;">
             <div style="font-size:11px;font-weight:800;color:#0F172A;margin-bottom:6px;">CHAPTERS NEEDING REVISION</div>
             ${fallbackWeak.slice(0, 6).map((w) => `<div style="display:flex;justify-content:space-between;font-size:10.8px;padding:3px 0;border-bottom:0.5px dotted #CBD5E1;"><span>Ch ${w.chapterId}: ${fn.esc(w.chapterTitle)}</span><strong style="color:${w.pct < 50 ? "#DC2626" : "#B45309"};">${w.pct}%</strong></div>`).join("")}
           </div>` : `<div style="margin-top:12px;padding:9px 12px;border:1px solid #BBF7D0;border-radius:8px;background:#F0FDF4;color:#166534;font-size:11px;font-weight:700;">✓ All attempted chapters achieved strong mastery (75%+). Keep revising daily!</div>`;
      const page1Mistakes = mistakeItems.slice(0, 5);
      const page2Mistakes = mistakeItems.slice(5, 17);
      const mistakesHtmlPage1 = page1Mistakes.length > 0 ? `<div style="margin-top:12px;border:1px solid #FECACA;border-radius:10px;background:#FEF2F2;padding:10px 12px;">
           <div style="font-size:11px;font-weight:800;color:#991B1B;letter-spacing:0.4px;margin-bottom:6px;">KEY MISTAKES & CORRECTION NOTES (${mistakeItems.length} Total Errors)</div>
           ${page1Mistakes.map((m) => `<div style="padding:5px 0;border-bottom:0.5px dashed #FECACA;font-size:10.3px;line-height:1.4;">
             <div style="font-weight:700;color:#0F172A;">Q${m.qNum}. ${fn.esc(String(m.stem).slice(0, 145))}${String(m.stem).length > 145 ? "…" : ""}</div>
             <div style="margin-top:2px;"><span style="color:#B91C1C;">✗ Your Pick: ${fn.esc(String(m.pickedTxt).slice(0, 55))}</span> &nbsp;|&nbsp; <strong style="color:#15803D;">✓ Correct (${fn.esc(m.correctOpt)}): ${fn.esc(String(m.correctTxt).slice(0, 65))}</strong></div>
           </div>`).join("")}
         </div>` : `<div style="margin-top:12px;padding:10px 12px;border:1px solid #BBF7D0;border-radius:10px;background:#F0FDF4;color:#166534;font-size:11px;font-weight:700;">🎯 Zero wrong answers in this test! Outstanding accuracy — challenge a full 3h 15m BSEB Mock Paper next.</div>`;
      const page2Html = page2Mistakes.length > 0 ? `<div class="preview-page">
           <div>
             <div style="border-bottom:2px solid #0F172A;padding-bottom:8px;margin-bottom:12px;display:flex;justify-content:space-between;align-items:center;">
               <div><div style="font-size:10px;font-weight:800;color:#475569;">BSEB TOPPER STUDIO · SCORECARD CONTINUATION</div><div style="font-size:14px;font-weight:900;color:#0F172A;">${fn.esc(entry.title)} — Remaining Mistake Review</div></div>
               <div style="font-size:10.5px;font-weight:700;color:#334155;">Page 2 · ${fn.esc(studentName)}</div>
             </div>
             <div style="border:1px solid #CBD5E1;border-radius:10px;padding:10px 12px;">
               ${page2Mistakes.map((m) => `<div style="padding:7px 0;border-bottom:0.5px solid #E2E8F0;font-size:10.8px;line-height:1.45;">
                 <div style="font-weight:700;color:#0F172A;">Q${m.qNum}. ${fn.esc(String(m.stem).slice(0, 190))}</div>
                 <div style="margin-top:3px;"><span style="color:#B91C1C;">✗ Your Pick: ${fn.esc(String(m.pickedTxt).slice(0, 75))}</span> &nbsp;|&nbsp; <strong style="color:#15803D;">✓ Correct (${fn.esc(m.correctOpt)}): ${fn.esc(String(m.correctTxt).slice(0, 85))}</strong></div>
               </div>`).join("")}
             </div>
           </div>
           <div style="border-top:1px solid #CBD5E1;padding-top:8px;display:flex;justify-content:space-between;font-size:9.8px;color:#64748B;">
             <span>BSEB Class 12 Topper Studio · Mistake Correction Sheet</span>
             <span>${fn.esc(formatHistTimePortal(entry))}</span>
           </div>
         </div>` : "";
      const scorecardPagesHtml = `
      <div class="preview-page">
        <div>
          <div style="border:2px solid #0F172A;border-radius:10px;padding:12px 14px;margin-bottom:12px;background:#F8FAFC;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <div style="font-size:10px;font-weight:900;letter-spacing:0.6px;color:#0F4C5C;">BSEB CLASS 12 TOPPER STUDIO — OFFICIAL PERFORMANCE SCORECARD</div>
              <span style="font-size:9.5px;font-weight:800;padding:2px 8px;border-radius:99px;background:#0F4C5C;color:#FFFFFF;">${fn.esc(entry.modeLabel || "CBT Exam")}</span>
            </div>
            <div style="font-size:17px;font-weight:900;margin-top:5px;color:#0F172A;">${fn.esc(entry.title)}</div>
            <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:4px 12px;margin-top:8px;padding-top:8px;border-top:1px solid #CBD5E1;font-size:11px;color:#334155;">
              <span><strong>Student:</strong> ${fn.esc(studentName)} (${fn.esc(studentDistrict)})</span>
              <span><strong>Subject:</strong> ${fn.esc(entry.subjectHindi)}</span>
              <span><strong>Attempted On:</strong> ${fn.esc(formatHistTimePortal(entry))}</span>
              <span><strong>Total Duration:</strong> ${fn.esc(durStr)} · <strong>Avg Speed:</strong> ${avgSecMcq > 0 ? avgSecMcq + "s / Q" : "—"}</span>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:12px;">
            <div style="border:1.5px solid #CBD5E1;border-radius:8px;padding:9px 8px;text-align:center;background:#FFFFFF;">
              <div style="font-size:9.5px;font-weight:800;color:#475569;text-transform:uppercase;">Final Score</div>
              <div style="font-size:18px;font-weight:900;color:#0F172A;margin-top:2px;">${fn.formatHalfMarkPortal(totalEarned)}/${totalMax}</div>
              <div style="font-size:9.5px;font-weight:700;color:#64748B;margin-top:1px;">Marks Earned</div>
            </div>
            <div style="border:1.5px solid #CBD5E1;border-radius:8px;padding:9px 8px;text-align:center;background:#FFFFFF;">
              <div style="font-size:9.5px;font-weight:800;color:#475569;text-transform:uppercase;">Board Score %</div>
              <div style="font-size:18px;font-weight:900;color:${(entry.percentage || 0) >= 75 ? "#15803D" : (entry.percentage || 0) >= 50 ? "#B45309" : "#DC2626"};margin-top:2px;">${entry.percentage || 0}%</div>
              <div style="font-size:9.5px;font-weight:800;color:#334155;margin-top:1px;">${fn.esc(tier.label)}</div>
            </div>
            <div style="border:1.5px solid #CBD5E1;border-radius:8px;padding:9px 8px;text-align:center;background:#FFFFFF;">
              <div style="font-size:9.5px;font-weight:800;color:#475569;text-transform:uppercase;">Attempt Accuracy</div>
              <div style="font-size:18px;font-weight:900;color:#0F4C5C;margin-top:2px;">${accPct}%</div>
              <div style="font-size:9.5px;font-weight:700;color:#64748B;margin-top:1px;">${capStats.cC}/${Math.max(1, capStats.attemptedItems)} attempted</div>
            </div>
            <div style="border:1.5px solid #CBD5E1;border-radius:8px;padding:9px 8px;text-align:center;background:#FFFFFF;">
              <div style="font-size:9.5px;font-weight:800;color:#475569;text-transform:uppercase;">Exam Integrity</div>
              <div style="font-size:10.5px;font-weight:900;margin-top:4px;color:${switches === 0 ? "#15803D" : "#B91C1C"};line-height:1.25;">${fn.esc(intTxt)}</div>
            </div>
          </div>

          <div style="border:1px solid #CBD5E1;border-radius:10px;padding:10px 12px;margin-bottom:12px;">
            <div style="font-size:11px;font-weight:800;color:#0F172A;letter-spacing:0.4px;margin-bottom:6px;">SECTION-WISE SCORE SUMMARY</div>
            <table style="width:100%;border-collapse:collapse;font-size:11px;">
              <thead>
                <tr style="background:#F1F5F9;">
                  <th style="border:1px solid #CBD5E1;padding:6px 8px;text-align:left;">Section</th>
                  <th style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">Attempted</th>
                  <th style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">Earned</th>
                  <th style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">Max Marks</th>
                  <th style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">Time</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style="border:1px solid #CBD5E1;padding:6px 8px;">Section A — Objective MCQ (1M)</td>
                  <td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${capStats.mcqAttempted} / ${capStats.mcqCap}${capStats.poolTotal > capStats.mcqCap ? ` (Pool ${capStats.poolTotal})` : ""}</td>
                  <td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${entry.mcqEarned || 0}</td>
                  <td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${entry.mcqMax || 0}</td>
                  <td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${fn.formatDurationShortPortal(secT.A || 0)}</td>
                </tr>
                ${showSecB ? `<tr><td style="border:1px solid #CBD5E1;padding:6px 8px;">Section B — Short Answer (2M)</td><td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">—</td><td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${fn.formatHalfMarkPortal(shortEarnedVal)}</td><td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${shortMaxVal}</td><td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${fn.formatDurationShortPortal(secT.B || 0)}</td></tr>` : ""}
                ${showSecC ? `<tr><td style="border:1px solid #CBD5E1;padding:6px 8px;">Section C — Long Answer (5M)</td><td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">—</td><td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${fn.formatHalfMarkPortal(longEarnedVal)}</td><td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${longMaxVal}</td><td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${fn.formatDurationShortPortal(secT.C || 0)}</td></tr>` : ""}
                <tr style="font-weight:900;background:#F8FAFC;">
                  <td style="border:1px solid #CBD5E1;padding:6px 8px;">Total</td>
                  <td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${capStats.attemptedItems} / ${capStats.capTotal}</td>
                  <td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${fn.formatHalfMarkPortal(totalEarned)}</td>
                  <td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${totalMax}</td>
                  <td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${fn.esc(durStr)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div style="border:1px solid #CBD5E1;border-radius:10px;padding:10px 12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:800;color:#0F172A;margin-bottom:6px;">
              <span>RESPONSE &amp; ACCURACY RATIO (TARGET CAP: ${capStats.capTotal} Qs)</span>
              <span style="color:#475569;font-weight:700;">Attempted: ${capStats.attemptedItems}/${capStats.capTotal}</span>
            </div>
            <div style="height:12px;border-radius:99px;overflow:hidden;display:flex;background:#E2E8F0;margin-bottom:7px;">
              <div style="width:${pOk}%;background:#10B981;"></div>
              <div style="width:${pBad}%;background:#EF4444;"></div>
              <div style="width:${pLeft}%;background:#94A3B8;"></div>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:14px;font-size:10.8px;font-weight:700;">
              <span style="color:#15803D;">● Correct: ${capStats.cC} (${pOk}%)</span>
              <span style="color:#DC2626;">● Wrong: ${capStats.wC} (${pBad}%)</span>
              <span style="color:#475569;">● Remaining of Cap: ${capStats.capLeft} (${pLeft}%)${capStats.poolTotal > capStats.capTotal ? ` · Optional Pool: ${capStats.poolTotal}` : ""}</span>
            </div>
          </div>

          ${chapterCardHtml}
          ${mistakesHtmlPage1}
        </div>

        <div style="border-top:1px solid #CBD5E1;padding-top:8px;margin-top:12px;display:flex;justify-content:space-between;align-items:center;font-size:9.8px;color:#64748B;">
          <span>BSEB Class 12 Topper Studio · Official Performance Scorecard</span>
          <span>Target 2027 · ${page2Html ? "Page 1 of 2" : "Page 1 of 1"} · Verified Offline</span>
        </div>
      </div>
      ${page2Html}
    `;
      const docHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="color-scheme" content="light only"><title>${fn.esc(entry.title)}</title><style>
      :root{color-scheme:light only;}
      @page{size:A4 portrait;margin:0;}
      *{box-sizing:border-box;}
      html,body{font-family:system-ui,-apple-system,sans-serif;background:#FFFFFF !important;color:#000000 !important;margin:0;padding:0;line-height:1.42;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
      .preview-page{width:210mm;min-height:296.5mm;padding:13mm 14mm;background:#FFFFFF !important;color:#000000 !important;display:flex;flex-direction:column;justify-content:space-between;page-break-after:always;}
      .preview-page:last-child{page-break-after:auto;}
    </style></head><body>${scorecardPagesHtml}</body></html>`;
      const fileName = `BSEB_Scorecard_${entry.subjectId}_${entry.date || "report"}.pdf`;
      if (window.AndroidBridge && typeof window.AndroidBridge.saveSilentPdf === "function") {
        window.AndroidBridge.saveSilentPdf(docHtml, fileName);
        fn.triggerCompletionPop(fn.t("📥 Saving A4 Scorecard PDF…", "📥 A4 स्कोरकार्ड PDF सहेजा जा रहा है…"));
      } else {
        let printHost = document.getElementById("portalPrintHost");
        if (!printHost) {
          printHost = document.createElement("div");
          printHost.id = "portalPrintHost";
          document.body.appendChild(printHost);
        }
        printHost.innerHTML = `<style>#portalPrintHost .preview-page{width:100%;padding:3mm 4mm;background:#FFFFFF !important;color:#000000 !important;display:flex;flex-direction:column;justify-content:space-between;box-sizing:border-box;}</style>${scorecardPagesHtml}`;
        document.body.classList.add("printing-portal-pdf");
        const cleanupPrint = () => {
          document.body.classList.remove("printing-portal-pdf");
          window.removeEventListener("afterprint", cleanupPrint);
        };
        window.addEventListener("afterprint", cleanupPrint);
        setTimeout(() => {
          if (window.AndroidBridge && typeof window.AndroidBridge.exportPdfReport === "function") {
            window.AndroidBridge.exportPdfReport(`AbhyasOS_Scorecard_${entry.subjectId}`);
          } else {
            window.print();
          }
          setTimeout(cleanupPrint, 1200);
        }, 80);
      }
    }
    function stopTeamTestTimers() {
      const m = state.teamTestModal;
      if (!m) return;
      if (m.timerId) {
        clearInterval(m.timerId);
        m.timerId = null;
      }
      if (m.pollId) {
        clearInterval(m.pollId);
        m.pollId = null;
      }
    }
    function getTeamMyUid() {
      try {
        if (fn.portalTeamTransport && typeof fn.portalTeamTransport.userId === "function") {
          return fn.portalTeamTransport.userId();
        }
      } catch (_e) {
      }
      return "u-local";
    }
    function getTeamMyName() {
      try {
        if (fn.portalTeamTransport && typeof fn.portalTeamTransport.userName === "function") {
          return fn.portalTeamTransport.userName();
        }
      } catch (_e) {
      }
      return "Student";
    }
    function getTeamMyClassDigits() {
      try {
        const cls = fn.portalTeamTransport && typeof fn.portalTeamTransport.userClass === "function" ? fn.portalTeamTransport.userClass() : fn.activePortalClassLevel();
        return String(cls || "").replace(/[^0-9]/g, "");
      } catch (_e) {
        return "";
      }
    }
    function getTeamDesignerSubjects(exam, classLevel) {
      if (exam === "NEET" || exam === "JEE") {
        return (_sharedTeamSubjectOptions ? _sharedTeamSubjectOptions(exam, classLevel) : []).map((o) => Object.assign({}, o, { plainName: o.value === "ALL" ? fn.t("All Subjects", "सभी विषय") : o.label }));
      }
      const cls = String(classLevel || "12").replace(/[^0-9]/g, "") || "12";
      const raw = Array.isArray(state.rawSubjectsIndex) ? state.rawSubjectsIndex : [];
      if (raw.length > 0) {
        const matched = raw.filter((s) => fn.portalClassLevelOf(s.id) === cls);
        if (matched.length > 0) {
          const isEn = state.studyMedium === "en";
          const sorted = matched.slice().sort((a, b) => {
            const ae = fn.isSubjectEnabled(a.id) ? 0 : 1;
            const be = fn.isSubjectEnabled(b.id) ? 0 : 1;
            if (ae !== be) return ae - be;
            return String(a.id || "").localeCompare(String(b.id || ""));
          });
          return sorted.map((s) => {
            const enName = fn.isUrduSubjectPortal && fn.isUrduSubjectPortal(s.id) ? "Urdu" : String(s.nameEnglish || s.id);
            const hiName = fn.isUrduSubjectPortal && fn.isUrduSubjectPortal(s.id) ? "उर्दू" : String(s.nameHindi || s.nameEnglish || s.id);
            const chCount = Array.isArray(s.chapterSummaries) ? s.chapterSummaries.length : 0;
            const boardTag = /cb1[12]$/.test(s.id) ? "CBSE" : cls === "11" || cls === "12" ? "BSEB" : "";
            const baseLbl = isEn ? enName : hiName;
            return {
              value: s.id,
              label: `${baseLbl}${boardTag ? ` (${boardTag})` : ""}${chCount ? ` · ${chCount} Ch` : ""}`,
              plainName: isEn ? enName : hiName
            };
          });
        }
      }
      const fallback = _sharedTeamSubjectOptions ? _sharedTeamSubjectOptions(exam, cls) : [];
      return fallback.map((o) => Object.assign({}, o, { plainName: o.label }));
    }
    function ensureTeamDesignerSubjectValid() {
      const m = state.teamTestModal;
      if (!m || !m.draft) return;
      const d = m.draft;
      const opts = getTeamDesignerSubjects(d.exam, d.classLevel);
      if (opts.length && !opts.some((o) => o.value === d.subjectValue)) {
        d.subjectValue = opts[0].value;
        d.chapterIds = [];
        d.subjectScopeMode = "all";
      }
    }
    function getTeamDesignerChapters(exam, subjectValue) {
      const raw = Array.isArray(state.rawSubjectsIndex) ? state.rawSubjectsIndex : [];
      const isEn = state.studyMedium === "en";
      if (!raw.length || !subjectValue) return [];
      if (exam === "NEET" || exam === "JEE") {
        if (subjectValue === "ALL") return [];
        const entry = _sharedAbhyasSubjectBanks && _sharedAbhyasSubjectBanks[exam] ? _sharedAbhyasSubjectBanks[exam].find((e) => e.subject === subjectValue) : null;
        if (!entry || !Array.isArray(entry.banks)) return [];
        const out = [];
        entry.banks.forEach((b) => {
          const idxId = String(b.indexId || "");
          const is11 = idxId.includes("cb11");
          const clsTag = is11 ? "11" : "12";
          const subObj = raw.find((s) => s.id === idxId);
          if (!subObj || !Array.isArray(subObj.chapterSummaries)) return;
          subObj.chapterSummaries.forEach((ch) => {
            const cid = Number(ch.id || 0);
            if (!cid) return;
            const title = fn.chapterDisplayTitle(ch, isEn) || `Ch ${cid}`;
            out.push({
              key: `${clsTag}:${cid}`,
              id: cid,
              classTag: clsTag,
              title: `[Class ${clsTag}] Ch ${cid}: ${title}`
            });
          });
        });
        return out;
      }
      const subObj = raw.find((s) => s.id === subjectValue);
      if (!subObj || !Array.isArray(subObj.chapterSummaries)) return [];
      const useEn = isEn && fn.useEnglishFor(subjectValue) || isEn;
      return subObj.chapterSummaries.map((ch) => {
        const cid = Number(ch.id || 0);
        const title = fn.chapterDisplayTitle(ch, useEn) || `Ch ${cid}`;
        return {
          key: String(cid),
          id: cid,
          classTag: "",
          title: `Ch ${cid}: ${title}`
        };
      });
    }
    function getResolvedTeamDesignerMarking(draft) {
      if (draft.marking === "plus1" || draft.marking === "plus4_minus1") return draft.marking;
      return draft.exam === "NEET" || draft.exam === "JEE" ? "plus4_minus1" : "plus1";
    }
    function getResolvedTeamDesignerCount(draft) {
      if (draft.countMode === "full") {
        if (draft.exam === "NEET") return 180;
        if (draft.exam === "JEE") return 75;
        const bp = draft.subjectValue && fn.getBoardBlueprint ? fn.getBoardBlueprint(draft.subjectValue) : null;
        return bp && bp.mcqTotal ? Number(bp.mcqTotal) : 50;
      }
      const n = Number(draft.countMode || 30);
      return Number.isFinite(n) && n > 0 ? Math.min(500, Math.round(n)) : 30;
    }
    function getResolvedTeamDesignerDurationMin(draft) {
      if (draft.durationMin !== "auto") {
        const n = Number(draft.durationMin || 0);
        if (Number.isFinite(n) && n >= 1 && n <= 180) return Math.round(n);
      }
      if (draft.countMode === "full" && (draft.exam === "NEET" || draft.exam === "JEE")) return 180;
      return Math.max(5, Math.min(180, getResolvedTeamDesignerCount(draft)));
    }
    function encodeTeamDesignerSubjectId(draft) {
      const chKeys = Array.isArray(draft.chapterIds) ? draft.chapterIds : [];
      if (draft.exam === "NEET" || draft.exam === "JEE") {
        if (draft.subjectValue === "ALL" || draft.subjectScopeMode !== "chapters" || !chKeys.length) return void 0;
        const arr11 = [];
        const arr12 = [];
        chKeys.forEach((k) => {
          const s = String(k || "");
          if (s.startsWith("11:")) arr11.push(Number(s.slice(3)));
          else if (s.startsWith("12:")) arr12.push(Number(s.slice(3)));
        });
        const m11 = _sharedEncodeTeamChapterMask ? _sharedEncodeTeamChapterMask(arr11) : "";
        const m12 = _sharedEncodeTeamChapterMask ? _sharedEncodeTeamChapterMask(arr12) : "";
        if (!m11 && !m12) return void 0;
        const tok = `nj~${[m11 ? `11:${m11}` : "", m12 ? `12:${m12}` : ""].filter(Boolean).join("|")}`;
        return tok.length <= 64 ? tok : void 0;
      }
      const base = String(draft.subjectValue || "").trim();
      if (!base) return "";
      if (draft.subjectScopeMode !== "chapters" || !chKeys.length || !_sharedEncodeTeamChapterMask) return base.slice(0, 64);
      const mask = _sharedEncodeTeamChapterMask(chKeys.map((k) => Number(k)));
      if (!mask) return base.slice(0, 64);
      const combined = `${base}~${mask}`;
      return combined.length <= 64 ? combined : base.slice(0, 64);
    }
    async function loadTeamBankFallback(subjectId, chapterIds) {
      const merged = [];
      try {
        if (fn.loadPracticeExtraBankAsync) {
          const extra = await fn.loadPracticeExtraBankAsync(subjectId);
          const list = Array.isArray(extra) ? extra : extra && Array.isArray(extra.mcqs) ? extra.mcqs : [];
          list.forEach((m) => {
            if (m && (m.question || m.questionEn)) merged.push(fn.sanitizeMcq(m));
          });
        }
      } catch (_e) {
      }
      if (merged.length < 15 && fn.getSubjectFullAsync) {
        try {
          const reqCh = Array.isArray(chapterIds) && chapterIds.length ? chapterIds : void 0;
          const sub = await fn.getSubjectFullAsync(subjectId, reqCh);
          const chs = sub && Array.isArray(sub.chapters) ? sub.chapters : [];
          chs.forEach((ch) => {
            const cTitleEn = ch.titleEnglish || ch.titleEn || "";
            const cTitleHi = ch.titleHindi || ch.title || "";
            const mcqs = Array.isArray(ch.mcqs) ? ch.mcqs : [];
            mcqs.forEach((m) => {
              const s = fn.sanitizeMcq(m);
              if (s && (s.question || s.questionEn)) {
                merged.push(Object.assign({}, s, {
                  chapterId: s.chapterId || ch.id || 0,
                  chapterTitleEn: s.chapterTitleEn || cTitleEn,
                  chapterTitle: s.chapterTitle || cTitleHi
                }));
              }
            });
          });
        } catch (_e) {
        }
      }
      return merged;
    }
    function teamCopyTextWithFeedback(text, tag) {
      if (!text) return;
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
          navigator.clipboard.writeText(text).catch(() => {});
        }
      } catch (_e) {
      }
      if (state.teamTestModal) {
        state.teamTestModal.copiedTag = tag || "copied";
        renderPortalFeatureOverlays();
      }
    }
    function openTeamTestModal() {
      stopTeamTestTimers();
      const cls = fn.activePortalClassLevel ? fn.activePortalClassLevel() : "12";
      const opts = getTeamDesignerSubjects("board", cls);
      state.teamTestModal = {
        open: true,
        step: "choose",
        busy: false,
        error: "",
        confirmLeaveLive: false,
        draft: {
          title: "",
          exam: "board",
          classLevel: String(cls || "12"),
          subjectValue: opts[0] ? opts[0].value : "biology",
          subjectScopeMode: "all",
          chapterIds: [],
          level: "all",
          countMode: "30",
          durationMin: "auto",
          marking: "auto",
          teamSize: 4
        },
        joinCode: "",
        ctx: null,
        pool: [],
        currentIdx: 0,
        answers: {},
        qTimes: {},
        qShownAt: 0,
        remainingSec: 0,
        timerId: null,
        pollId: null,
        lastPollKey: "",
        mockStarted: false,
        submitted: false,
        resultSummary: null,
        offlineResults: [],
        offlineResultInput: "",
        offlineResultError: "",
        copiedTag: ""
      };
      if ((!Array.isArray(state.rawSubjectsIndex) || !state.rawSubjectsIndex.length) && fn.loadSubjectsIndex) {
        try {
          Promise.resolve(fn.loadSubjectsIndex()).then(() => {
            if (state.teamTestModal && state.teamTestModal.open) {
              ensureTeamDesignerSubjectValid();
              renderPortalFeatureOverlays();
            }
          }).catch(() => {});
        } catch (_e) {
        }
      }
      renderPortalFeatureOverlays();
      if (typeof fn.syncPortalOverlayScrollLockAndFocus === "function") fn.syncPortalOverlayScrollLockAndFocus();
    }
    function closeTeamTestModal(force) {
      const m = state.teamTestModal;
      if (!m || !m.open) return;
      if (!force && m.step === "live" && !m.submitted) {
        m.confirmLeaveLive = true;
        renderPortalFeatureOverlays();
        return;
      }
      stopTeamTestTimers();
      m.open = false;
      m.confirmLeaveLive = false;
      m.error = "";
      renderPortalFeatureOverlays();
      if (typeof fn.syncPortalOverlayScrollLockAndFocus === "function") fn.syncPortalOverlayScrollLockAndFocus();
    }
    async function submitTeamModalMock(auto) {
      const m = state.teamTestModal;
      if (!m || m.submitted || !m.ctx) return;
      m.submitted = true;
      m.confirmLeaveLive = false;
      stopTeamTestTimers();
      const cfg = m.ctx.config || {};
      const parsedCount = _sharedParseTeamCountMode ? _sharedParseTeamCountMode(cfg.countMode, cfg.exam) : { countMode: "30", marking: "plus1" };
      const isPlus4 = parsedCount.marking === "plus4_minus1";
      let correct = 0;
      let wrong = 0;
      const batchId = `team-${m.ctx.code}-${Date.now()}`;
      const batchAttempts = [];
      (m.pool || []).forEach((item, idx) => {
        const chosen = m.answers[idx];
        const hasChosen = chosen !== void 0 && chosen !== null;
        const cIdx = Number(item.raw && item.raw.correctIndex !== void 0 ? item.raw.correctIndex : 0);
        const isCorrect = hasChosen && Number(chosen) === cIdx;
        if (isCorrect) correct += 1;
        else if (hasChosen) {
          wrong += 1;
          try {
            fn.recordMistakeMcq(item.subjectId, item.chapterId, item.raw, { source: "team_test" });
          } catch (_e) {
          }
        }
        batchAttempts.push({
          id: `${batchId}-${idx}`,
          ts: Date.now(),
          scope: cfg.exam === "NEET" ? "NEET" : cfg.exam === "JEE" ? "JEE" : "board",
          source: "mock",
          subject: item.subject,
          subjectId: item.subjectId,
          chapterId: item.chapterId,
          chapterTitle: item.chapterLabel,
          correct: isCorrect,
          attempted: hasChosen,
          timeSec: m.qTimes[idx] || 0,
          topic: item.raw && (item.raw.topicCode || item.raw.topicId) || "",
          batchId,
          batchPct: 0
        });
      });
      const totalQ = (m.pool || []).length;
      const score = isPlus4 ? correct * 4 - wrong : correct;
      const maxMarks = isPlus4 ? totalQ * 4 : totalQ;
      const batchPct = maxMarks > 0 ? Math.max(0, Math.round(score / maxMarks * 100)) : 0;
      batchAttempts.forEach((ba) => {
        ba.batchPct = batchPct;
      });
      if (_sharedRecordAttempts) {
        try {
          _sharedRecordAttempts(batchAttempts);
        } catch (_e) {
        }
      }
      const timeSec = Math.max(0, Number(cfg.durationSec || 0) - Number(m.remainingSec || 0));
      const myResult = {
        name: getTeamMyName(),
        score,
        correct,
        wrong,
        skipped: Math.max(0, totalQ - correct - wrong),
        total: totalQ,
        timeSec
      };
      if (m.ctx.mode === "online" && fn.portalTeamTransport) {
        try {
          await fn.portalTeamTransport.submitResult(m.ctx.code, getTeamMyUid(), myResult);
        } catch (_e) {
        }
      }
      const resultCode = _sharedEncodeTeamResultCode ? _sharedEncodeTeamResultCode({
        n: myResult.name,
        s: score,
        c: correct,
        w: wrong,
        t: totalQ,
        tm: timeSec,
        mx: maxMarks
      }) : "";
      m.resultSummary = {
        auto: !!auto,
        score,
        maxMarks,
        correct,
        wrong,
        skipped: myResult.skipped,
        totalQ,
        pct: batchPct,
        timeSec,
        isPlus4,
        resultCode
      };
      m.step = "result";
      renderPortalFeatureOverlays();
      if (m.ctx.mode === "online") startTeamModalPolling();
    }
    function startTeamModalMockLocal(durationSec) {
      const m = state.teamTestModal;
      if (!m || !m.ctx) return;
      stopTeamTestTimers();
      m.step = "live";
      m.mockStarted = true;
      m.submitted = false;
      m.confirmLeaveLive = false;
      m.error = "";
      m.answers = {};
      m.qTimes = {};
      m.currentIdx = 0;
      m.qShownAt = Date.now();
      m.remainingSec = Math.max(10, Math.floor(Number(durationSec) || 600));
      m.timerId = setInterval(() => {
        const cur = state.teamTestModal;
        if (!cur || !cur.open || cur.step !== "live" || cur.submitted) {
          stopTeamTestTimers();
          return;
        }
        cur.remainingSec = Math.max(0, cur.remainingSec - 1);
        const timerEl = document.getElementById("ttLiveTimerEl");
        if (timerEl && _sharedFormatMockClock) {
          timerEl.textContent = _sharedFormatMockClock(cur.remainingSec);
        }
        if (cur.remainingSec <= 0) {
          void submitTeamModalMock(true);
        }
      }, 1e3);
      renderPortalFeatureOverlays();
    }
    function startTeamModalPolling() {
      const m = state.teamTestModal;
      if (!m || m.pollId || !m.ctx || m.ctx.mode !== "online" || !fn.portalTeamTransport) return;
      m.pollId = setInterval(() => {
        const cur = state.teamTestModal;
        if (!cur || !cur.open || !cur.ctx || cur.ctx.mode !== "online") {
          if (cur && cur.pollId) {
            clearInterval(cur.pollId);
            cur.pollId = null;
          }
          return;
        }
        void (async () => {
          const room = await fn.portalTeamTransport.fetchRoom(cur.ctx.code).catch(() => null);
          if (!room || !state.teamTestModal || !state.teamTestModal.open || !state.teamTestModal.ctx) return;
          state.teamTestModal.ctx = Object.assign({}, state.teamTestModal.ctx, { config: room });
          const membersObj = room.members || {};
          const pollKey = JSON.stringify({
            st: room.status,
            sa: room.startAt || 0,
            mb: Object.keys(membersObj).sort().map((k) => [k, membersObj[k] && membersObj[k].result ? membersObj[k].result.score : null])
          });
          if (room.status === "live" && room.startAt && !state.teamTestModal.mockStarted && state.teamTestModal.step === "lobby") {
            const remaining = room.durationSec - Math.floor((Date.now() - room.startAt) / 1e3);
            if (remaining > 0 && _sharedBuildTeamPool) {
              const pool = await _sharedBuildTeamPool(room, loadTeamBankFallback);
              if (pool && pool.length && state.teamTestModal && state.teamTestModal.open && !state.teamTestModal.mockStarted) {
                state.teamTestModal.pool = pool;
                startTeamModalMockLocal(remaining);
                return;
              }
            }
          }
          if (pollKey !== state.teamTestModal.lastPollKey) {
            state.teamTestModal.lastPollKey = pollKey;
            if (state.teamTestModal.step === "lobby" || state.teamTestModal.step === "result") {
              renderPortalFeatureOverlays();
            }
          }
        })();
      }, 3e3);
    }
    function renderTeamTestModalHtml() {
      const m = state.teamTestModal;
      if (!m || !m.open) return "";
      const step = m.step || "choose";
      const d = m.draft || {};
      let titleText = fn.t("Team Test", "Team Test");
      let subText = fn.t("Create a test or join with code", "नया टेस्ट बनाएँ या कोड से जुड़ें");
      let showBack = false;
      if (step === "create") {
        titleText = fn.t("Design Team Test", "टीम टेस्ट डिज़ाइन करें");
        subText = fn.t("Customize syllabus, chapters, marking & timer", "विषय, अध्याय, अंक व समय चुनें");
        showBack = true;
      } else if (step === "join") {
        titleText = fn.t("Join Team Test", "टीम टेस्ट में जुड़ें");
        subText = fn.t("Enter room code or paste offline T1 code", "Live room कोड या T1 ऑफ़लाइन कोड डालें");
        showBack = true;
      } else if (step === "lobby") {
        titleText = fn.t("Team Lobby", "टीम लॉबी");
        subText = m.ctx && m.ctx.mode === "online" ? fn.t("Live synced room", "लाइव सिंक्ड रूम") : fn.t("Offline code mode", "ऑफ़लाइन कोड मोड");
        showBack = true;
      } else if (step === "live") {
        const cfg = m.ctx && m.ctx.config ? m.ctx.config : {};
        titleText = cfg.subject || fn.t("Team Test Live", "टीम टेस्ट जारी");
        subText = `${cfg.exam || ""} · ${(m.pool || []).length} ${fn.t("Questions", "प्रश्न")}`;
      } else if (step === "result") {
        titleText = fn.t("Team Test Result", "टीम टेस्ट परिणाम");
        subText = fn.t("Compare scores & review solutions", "स्कोर देखें व उत्तर जाँचें");
      } else if (step === "review") {
        titleText = fn.t("Answer Review", "उत्तर समीक्षा");
        subText = fn.t("All questions with explanations", "सभी प्रश्नों की व्याख्या");
        showBack = true;
      }
      let bodyHtml = "";
      if (step === "choose") {
        bodyHtml = `
          <div class="tt-choice-grid">
            <button type="button" class="tt-choice-card is-primary" id="btnTtChooseCreate">
              <span class="tt-choice-ico" aria-hidden="true">✨</span>
              <span class="tt-choice-copy">
                <div class="tt-choice-title">${fn.t("Create Team Test", "Team Test बनाएँ")}</div>
                <div class="tt-choice-sub">${fn.t("Design exam, subject, chapters, difficulty, marking & timer", "परीक्षा, विषय, अध्याय, कठिनता, अंक व समय खुद चुनें")}</div>
              </span>
            </button>
            <button type="button" class="tt-choice-card" id="btnTtChooseJoin">
              <span class="tt-choice-ico" aria-hidden="true">🔗</span>
              <span class="tt-choice-copy">
                <div class="tt-choice-title">${fn.t("Join Team Test", "Team Test में Join करें")}</div>
                <div class="tt-choice-sub">${fn.t("Enter friend's 12N room code or offline test code", "दोस्त का 12N room कोड या ऑफ़लाइन कोड डालें")}</div>
              </span>
            </button>
          </div>
          <div class="tt-hint-note">
            ${fn.t("Works both Online (live lobby + synced start) and Offline (shareable test & result codes).", "ऑनलाइन (लाइव लॉबी) और ऑफ़लाइन (शेयर करने योग्य कोड) दोनों में काम करता है।")}
          </div>
        `;
      } else if (step === "create") {
        const subOpts = getTeamDesignerSubjects(d.exam, d.classLevel);
        const chapters = getTeamDesignerChapters(d.exam, d.subjectValue);
        const allowChapters = d.exam !== "NEET" && d.exam !== "JEE" || d.subjectValue !== "ALL";
        const chSet = new Set((d.chapterIds || []).map(String));
        const countRes = getResolvedTeamDesignerCount(d);
        const durRes = getResolvedTeamDesignerDurationMin(d);
        const markRes = getResolvedTeamDesignerMarking(d);
        const maxMarks = markRes === "plus4_minus1" ? countRes * 4 : countRes;
        const markLabel = markRes === "plus4_minus1" ? "+4 / -1" : "+1 / 0";
        const scopeText = !allowChapters || d.subjectScopeMode !== "chapters" || !chSet.size ? fn.t("Full Syllabus", "पूरा सिलेबस") : `${chSet.size} ${fn.t("Chapters", "अध्याय")}`;
        bodyHtml = `
          ${m.error ? `<div class="tt-alert is-err">${fn.esc(m.error)}</div>` : ""}
          <div class="tt-field">
            <label class="tt-label" for="ttInpTitle"><span>${fn.t("Test Name (Optional)", "टेस्ट का नाम (ऐच्छिक)")}</span></label>
            <input type="text" class="tt-input" id="ttInpTitle" maxlength="32" value="${fn.esc(d.title || "")}" placeholder="${fn.t("e.g. Sunday Biology Mock", "जैसे: Sunday Biology Mock")}">
          </div>
          <div class="tt-grid-2">
            <div class="tt-field">
              <label class="tt-label" for="ttSelExam"><span>${fn.t("Exam Track", "परीक्षा")}</span></label>
              <select class="tt-select" id="ttSelExam">
                <option value="board" ${d.exam === "board" ? "selected" : ""}>${fn.t("Board Exam", "बोर्ड परीक्षा")}</option>
                <option value="NEET" ${d.exam === "NEET" ? "selected" : ""}>NEET (UG)</option>
                <option value="JEE" ${d.exam === "JEE" ? "selected" : ""}>JEE (Main)</option>
                <option value="competitive" ${d.exam === "competitive" ? "selected" : ""}>${fn.t("Competitive / Foundation", "प्रतियोगी / फाउंडेशन")}</option>
              </select>
            </div>
            <div class="tt-field">
              <label class="tt-label" for="ttSelClass"><span>${fn.t("Class", "कक्षा")}</span></label>
              <select class="tt-select" id="ttSelClass">
                ${[6, 7, 8, 9, 10, 11, 12].map((c) => `<option value="${c}" ${String(d.classLevel) === String(c) ? "selected" : ""}>${fn.t(`Class ${c}`, `कक्षा ${c}`)}</option>`).join("")}
              </select>
            </div>
          </div>
          <div class="tt-field">
            <label class="tt-label" for="ttSelSubject"><span>${fn.t("Subject / Pattern", "विषय / पैटर्न")}</span></label>
            <select class="tt-select" id="ttSelSubject">
              ${subOpts.map((o) => `<option value="${fn.esc(o.value)}" ${d.subjectValue === o.value ? "selected" : ""}>${fn.esc(o.label)}</option>`).join("")}
            </select>
          </div>
          ${allowChapters ? `<div class="tt-field">
            <div class="tt-label"><span>${fn.t("Chapter Scope", "अध्याय चयन")}</span></div>
            <div class="tt-chip-row">
              <button type="button" class="tt-chip ${d.subjectScopeMode !== "chapters" ? "active" : ""}" data-tt-scope="all">${fn.t("Full Syllabus", "पूरा सिलेबस")}</button>
              <button type="button" class="tt-chip ${d.subjectScopeMode === "chapters" ? "active" : ""}" data-tt-scope="chapters">${fn.t("Pick Chapters", "अध्याय चुनें")}${d.subjectScopeMode === "chapters" && chSet.size ? ` (${chSet.size})` : ""}</button>
            </div>
            ${d.subjectScopeMode === "chapters" ? `<div class="tt-chapter-box">
              <div class="tt-chapter-bar">
                <span style="font-size:11.5px;font-weight:700;color:var(--muted);">${chSet.size} / ${chapters.length} ${fn.t("selected", "चयनित")}</span>
                <div style="display:flex;gap:6px;">
                  <button type="button" class="tt-chip" id="btnTtChAll">${fn.t("All", "सभी")}</button>
                  <button type="button" class="tt-chip" id="btnTtChClear">${fn.t("Clear", "हटाएँ")}</button>
                </div>
              </div>
              <div class="tt-chapter-scroll">
                ${chapters.length ? chapters.map((ch) => `<label class="tt-chapter-item"><input type="checkbox" data-tt-ch-key="${fn.esc(ch.key)}" ${chSet.has(ch.key) ? "checked" : ""}><span>${fn.esc(ch.title)}</span></label>`).join("") : `<div style="font-size:12px;color:var(--muted);padding:6px;">${fn.t("No chapter list loaded yet; full subject pool will be used.", "अध्याय सूची उपलब्ध नहीं है; पूरे विषय से प्रश्न लिए जाएँगे।")}</div>`}
              </div>
            </div>` : ""}
          </div>` : ""}
          <div class="tt-field">
            <div class="tt-label"><span>${fn.t("Difficulty Level", "कठिनता स्तर")}</span></div>
            <div class="tt-chip-row">
              <button type="button" class="tt-chip ${d.level === "all" ? "active" : ""}" data-tt-level="all">${fn.t("All", "सभी")}</button>
              <button type="button" class="tt-chip ${d.level === "easy" ? "active" : ""}" data-tt-level="easy">${fn.t("Easy", "आसान")}</button>
              <button type="button" class="tt-chip ${d.level === "normal" ? "active" : ""}" data-tt-level="normal">${fn.t("Normal", "सामान्य")}</button>
              <button type="button" class="tt-chip ${d.level === "hard" ? "active" : ""}" data-tt-level="hard">${fn.t("Hard", "कठिन")}</button>
            </div>
          </div>
          <div class="tt-grid-2">
            <div class="tt-field">
              <label class="tt-label" for="ttSelCount"><span>${fn.t("Questions", "प्रश्नों की संख्या")}</span></label>
              <select class="tt-select" id="ttSelCount">
                ${["10", "20", "30", "45", "60", "90", "full"].map((v) => `<option value="${v}" ${String(d.countMode) === v ? "selected" : ""}>${v === "full" ? fn.t("Full Pattern", "पूरा पैटर्न") : v}</option>`).join("")}
              </select>
            </div>
            <div class="tt-field">
              <label class="tt-label" for="ttSelDuration"><span>${fn.t("Timer", "समय सीमा")}</span></label>
              <select class="tt-select" id="ttSelDuration">
                <option value="auto" ${d.durationMin === "auto" ? "selected" : ""}>${fn.t("Auto (1 min/Q)", "ऑटो (1 min/Q)")}</option>
                ${["10", "15", "30", "45", "60", "90", "180"].map((v) => `<option value="${v}" ${String(d.durationMin) === v ? "selected" : ""}>${v} min</option>`).join("")}
              </select>
            </div>
          </div>
          <div class="tt-grid-2">
            <div class="tt-field">
              <label class="tt-label" for="ttSelMarking"><span>${fn.t("Marking Scheme", "अंक योजना")}</span></label>
              <select class="tt-select" id="ttSelMarking">
                <option value="auto" ${d.marking === "auto" ? "selected" : ""}>${fn.t("Auto (Exam default)", "ऑटो (परीक्षा नियम)")}</option>
                <option value="plus1" ${d.marking === "plus1" ? "selected" : ""}>${fn.t("+1 / 0 (No Negative)", "+1 / 0 (कोई नेगेटिव नहीं)")}</option>
                <option value="plus4_minus1" ${d.marking === "plus4_minus1" ? "selected" : ""}>${fn.t("+4 / -1 (Negative)", "+4 / -1 (नेगेटिव मार्किंग)")}</option>
              </select>
            </div>
            <div class="tt-field">
              <label class="tt-label" for="ttSelSize"><span>${fn.t("Team Size", "टीम सदस्य सीमा")}</span></label>
              <select class="tt-select" id="ttSelSize">
                ${[2, 3, 4, 6, 10].map((v) => `<option value="${v}" ${Number(d.teamSize || 4) === v ? "selected" : ""}>${v} ${fn.t("Players", "सदस्य")}</option>`).join("")}
              </select>
            </div>
          </div>
          <div class="tt-summary-strip">
            ${countRes} Q · ${durRes} min · ${markLabel} (${fn.t("Max", "कुल")} ${maxMarks}) · ${fn.esc(scopeText)} · ${Number(d.teamSize || 4)} ${fn.t("Players", "सदस्य")}
          </div>
          <button type="button" class="tt-primary-btn" id="btnTtCreateSubmit" ${m.busy ? "disabled" : ""}>
            ${m.busy ? fn.t("Creating Team Test…", "टीम टेस्ट बन रहा है…") : `👥 ${fn.t("Create Test & Generate Code", "टेस्ट बनाएँ और कोड पाएँ")}`}
          </button>
        `;
      } else if (step === "join") {
        bodyHtml = `
          ${m.error ? `<div class="tt-alert is-err">${fn.esc(m.error)}</div>` : ""}
          <div class="tt-field">
            <label class="tt-label" for="ttInpJoinCode"><span>${fn.t("Room Code or Offline T1 Code", "रूम कोड या T1 ऑफ़लाइन कोड")}</span></label>
            <input type="text" class="tt-input" id="ttInpJoinCode" value="${fn.esc(m.joinCode || "")}" placeholder="${fn.t("e.g. 12N-XXXXXX or T1...", "जैसे: 12N-XXXXXX या T1...")}">
          </div>
          <button type="button" class="tt-primary-btn" id="btnTtJoinSubmit" ${m.busy ? "disabled" : ""}>
            ${m.busy ? fn.t("Joining…", "जुड़ रहे हैं…") : `🔗 ${fn.t("Join Team Test", "टेस्ट में जुड़ें")}`}
          </button>
          <div class="tt-hint-note">
            ${fn.t("Ask your host to share the short code (for internet live room) or long T1 code (for offline testing).", "लाइव रूम के लिए होस्ट से छोटा कोड लें, या बिना इंटरनेट के लिए लंबा T1 कोड लें।")}
          </div>
        `;
      } else if (step === "lobby" && m.ctx) {
        const room = m.ctx.config || {};
        const longCode = _sharedEncodeTeamCode ? _sharedEncodeTeamCode(room) : "";
        const members = room.members || {};
        const parsedCount = _sharedParseTeamCountMode ? _sharedParseTeamCountMode(room.countMode, room.exam) : { marking: "plus1" };
        const markLbl = parsedCount.marking === "plus4_minus1" ? "+4 / -1" : "+1 / 0";
        const memberRows = Object.entries(members).map(([uid, mb]) => {
          const res = mb && mb.result;
          return `<div class="tt-member-row">
            <span>👤 <strong>${fn.esc(mb && mb.name || uid)}</strong>${mb && mb.classLevel ? ` · ${fn.t("Class", "कक्षा")} ${fn.esc(mb.classLevel)}` : ""}</span>
            <span>${res ? `<strong>${res.score}</strong> (${res.correct}✓)` : fn.t("Ready", "तैयार")}</span>
          </div>`;
        }).join("");
        bodyHtml = `
          ${m.error ? `<div class="tt-alert is-err">${fn.esc(m.error)}</div>` : ""}
          <div class="tt-lobby-box">
            <div style="font-size:11.2px;font-weight:900;color:var(--brand);letter-spacing:0.04em;">
              ${m.ctx.mode === "online" ? fn.t("LIVE ROOM CODE (SHARE WITH FRIENDS)", "लाइव रूम कोड (दोस्तों को भेजें)") : fn.t("OFFLINE CODE MODE READY", "ऑफ़लाइन कोड मोड तैयार")}
            </div>
            <div class="tt-lobby-code">${m.ctx.mode === "online" ? fn.esc(m.ctx.code) : fn.t("OFFLINE", "ऑफ़लाइन")}</div>
            <div style="font-size:12px;color:var(--muted);line-height:1.45;">
              <strong>${fn.esc(room.subject || "")}</strong> · ${fn.esc(room.exam || "")} · ${fn.t("Class", "कक्षा")} ${fn.esc(room.classLevel || "")} · ${room.count || 30} Q · ${Math.round((room.durationSec || 1800) / 60)} min · ${markLbl}
            </div>
            <div class="tt-member-list">${memberRows}</div>
            <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:4px;">
              ${m.ctx.isHost && m.ctx.mode === "online" ? `<button type="button" class="tt-primary-btn" id="btnTtHostStart" style="flex:1;min-width:170px;" ${m.busy ? "disabled" : ""}>▶ ${fn.t("Start for Everyone", "सबके लिए शुरू करें")}</button>` : ""}
              <button type="button" class="${m.ctx.isHost && m.ctx.mode === "online" ? "tt-secondary-btn" : "tt-primary-btn"}" id="btnTtLocalStart" ${m.busy ? "disabled" : ""}>▶ ${fn.t("Start on My Phone", "मेरे फोन पर शुरू करें")}</button>
              ${m.ctx.mode === "online" ? `<button type="button" class="tt-secondary-btn" id="btnTtCopyShortCode">${m.copiedTag === "short" ? fn.t("Copied ✓", "कॉपी हुआ ✓") : fn.t("Copy Room Code", "कोड कॉपी करें")}</button>` : ""}
              <button type="button" class="tt-secondary-btn" id="btnTtCopyLongCode">${m.copiedTag === "long" ? fn.t("Copied ✓", "कॉपी हुआ ✓") : fn.t("Copy Offline Code", "ऑफ़लाइन कोड कॉपी करें")}</button>
              ${m.ctx.isHost && m.ctx.mode === "online" ? `<button type="button" class="tt-secondary-btn" id="btnTtHostEnd" style="color:var(--danger);">${fn.t("End Room", "रूम बंद करें")}</button>` : ""}
            </div>
            <div class="tt-field" style="margin-top:4px;">
              <label class="tt-label"><span>${fn.t("Offline Shareable Code (works without internet)", "ऑफ़लाइन कोड (बिना इंटरनेट दोस्तों को भेजें)")}</span></label>
              <textarea readonly class="tt-code-textarea" rows="2">${fn.esc(longCode)}</textarea>
            </div>
          </div>
        `;
      } else if (step === "live" && m.ctx) {
        const pool = m.pool || [];
        const item = pool[m.currentIdx] || null;
        const cfg = m.ctx.config || {};
        const useEn = state.studyMedium === "en";
        const parsedCount = _sharedParseTeamCountMode ? _sharedParseTeamCountMode(cfg.countMode, cfg.exam) : { marking: "plus1" };
        const ansCount = Object.keys(m.answers || {}).length;
        const timerTxt = _sharedFormatMockClock ? _sharedFormatMockClock(Math.max(0, m.remainingSec || 0)) : "0:00";
        const palHtml = pool.map((_, i) => {
          const isCur = i === m.currentIdx;
          const isAns = m.answers[i] !== void 0;
          return `<button type="button" class="tt-pal-btn ${isCur ? "is-current" : isAns ? "is-answered" : ""}" data-tt-pal="${i}">${i + 1}</button>`;
        }).join("");
        const raw = item && item.raw ? item.raw : {};
        const qText = fn.mcqQuestionText(raw, useEn);
        const optsList = fn.mcqOptionsList(raw, useEn);
        const chosenIdx = m.answers[m.currentIdx];
        const labels = ["A", "B", "C", "D"];
        bodyHtml = `
          ${m.confirmLeaveLive ? `<div class="tt-alert is-err" style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <span>${fn.t("Test is in progress. Submit or discard?", "टेस्ट अभी चालू है। सबमिट करें या छोड़ें?")}</span>
            <div style="display:flex;gap:6px;">
              <button type="button" class="tt-secondary-btn" id="btnTtLeaveCancel" style="min-height:34px;">${fn.t("Continue", "जारी रखें")}</button>
              <button type="button" class="tt-secondary-btn" id="btnTtLeaveConfirm" style="min-height:34px;color:var(--danger);">${fn.t("Exit Test", "छोड़ें")}</button>
            </div>
          </div>` : ""}
          <div class="tt-live-bar">
            <span style="font-size:12.5px;font-weight:800;color:var(--muted);">Q ${m.currentIdx + 1}/${pool.length} · ${fn.t("Answered", "हल")}: ${ansCount}</span>
            <span class="tt-timer-pill" id="ttLiveTimerEl">${fn.esc(timerTxt)}</span>
            <button type="button" class="tt-secondary-btn" id="btnTtSubmitMock" style="min-height:34px;background:var(--danger);border-color:var(--danger);color:#fff;">${fn.t("Submit", "सबमिट")}</button>
          </div>
          <div class="tt-palette-strip">${palHtml}</div>
          ${item ? `<div class="tt-q-card">
            <div class="tt-q-meta">
              <span>${fn.esc(item.subject || "")}</span>
              ${item.chapterLabel ? `<span>· ${fn.esc(item.chapterLabel)}</span>` : ""}
              <span>· ${parsedCount.marking === "plus4_minus1" ? "+4 / -1" : "+1 / 0"}</span>
            </div>
            <p class="tt-q-text">${fn.escMath(qText)}</p>
            <div class="tt-opts">
              ${optsList.map((op, idx) => `<button type="button" class="tt-opt-btn ${chosenIdx === idx ? "is-chosen" : ""}" data-tt-opt="${idx}"><strong>${labels[idx] || idx + 1}.</strong> ${fn.escMath(op)}</button>`).join("")}
            </div>
          </div>` : ""}
          <div style="display:flex;justify-content:space-between;gap:8px;">
            <button type="button" class="tt-secondary-btn" id="btnTtPrev" ${m.currentIdx <= 0 ? "disabled" : ""}>◀ ${fn.t("Previous", "पिछला")}</button>
            <button type="button" class="tt-secondary-btn" id="btnTtClearChoice">${fn.t("Clear Option", "उत्तर हटाएँ")}</button>
            <button type="button" class="tt-primary-btn" id="btnTtNext" style="width:auto;flex:1;" ${m.currentIdx >= pool.length - 1 ? "disabled" : ""}>${fn.t("Next", "अगला")} ▶</button>
          </div>
        `;
      } else if (step === "result" && m.resultSummary) {
        const rs = m.resultSummary;
        const room = m.ctx && m.ctx.config ? m.ctx.config : {};
        const onlineEntries = m.ctx && m.ctx.mode === "online" ? Object.values(room.members || {}).filter((mb) => mb && mb.result) : [];
        const offlineList = Array.isArray(m.offlineResults) ? m.offlineResults : [];
        const offTotal = offlineList.reduce((acc, r) => acc + Number(r.s || 0), 0);
        bodyHtml = `
          <div class="tt-result-hero">
            ${rs.auto ? `<div style="font-size:11.5px;font-weight:800;color:var(--danger);margin-bottom:4px;">${fn.t("Time Over — Auto Submitted", "समय समाप्त — ऑटो सबमिट")}</div>` : ""}
            <div class="tt-result-score">${rs.score} / ${rs.maxMarks} <span style="font-size:15px;color:var(--brand);">(${rs.pct}%)</span></div>
            <div class="tt-result-stats">
              <span style="color:var(--ok);">✓ ${fn.t("Correct", "सही")}: ${rs.correct}</span>
              <span style="color:var(--danger);">✗ ${fn.t("Wrong", "गलत")}: ${rs.wrong}</span>
              <span>• ${fn.t("Skipped", "छोड़े")}: ${rs.skipped}</span>
              <span>⏱ ${Math.floor(rs.timeSec / 60)}m ${rs.timeSec % 60}s</span>
            </div>
          </div>
          <div class="tt-grid-2">
            <button type="button" class="tt-primary-btn" id="btnTtOpenReview">📖 ${fn.t("Answer Review", "उत्तर व व्याख्या देखें")}</button>
            <button type="button" class="tt-secondary-btn" id="btnTtNewTest">✨ ${fn.t("New Team Test", "नया टीम टेस्ट")}</button>
          </div>
          ${rs.resultCode ? `<div class="tt-field">
            <label class="tt-label">
              <span>${fn.t("Your Result Code (share with teammates)", "आपका रिज़ल्ट कोड (दोस्तों को भेजें)")}</span>
              <button type="button" class="tt-chip" id="btnTtCopyResult">${m.copiedTag === "result" ? fn.t("Copied ✓", "कॉपी हुआ ✓") : fn.t("Copy", "कॉपी")}</button>
            </label>
            <textarea readonly class="tt-code-textarea" rows="2">${fn.esc(rs.resultCode)}</textarea>
          </div>` : ""}
          ${onlineEntries.length ? `<div class="tt-field">
            <div class="tt-label"><span>${fn.t("Live Room Leaderboard", "लाइव रूम लीडरबोर्ड")} (${onlineEntries.reduce((a, mb) => a + Number(mb.result.score || 0), 0)} ${fn.t("Team Total", "कुल अंक")})</span></div>
            <div class="tt-member-list">
              ${onlineEntries.map((mb) => `<div class="tt-member-row"><span>👤 <strong>${fn.esc(mb.name || "")}</strong></span><strong>${mb.result.score} / ${rs.maxMarks} (${mb.result.correct}✓ ${mb.result.wrong}✗)</strong></div>`).join("")}
            </div>
          </div>` : ""}
          <div class="tt-field">
            <label class="tt-label" for="ttInpOfflineResult"><span>${fn.t("Add Friend's Result Code (R1...)", "दोस्त का रिज़ल्ट कोड जोड़ें (R1...)")}</span></label>
            ${m.offlineResultError ? `<div class="tt-alert is-err">${fn.esc(m.offlineResultError)}</div>` : ""}
            <div class="tt-join-row">
              <input type="text" class="tt-input" id="ttInpOfflineResult" value="${fn.esc(m.offlineResultInput || "")}" placeholder="R1...">
              <button type="button" class="tt-secondary-btn" id="btnTtAddOfflineResult">${fn.t("Add", "जोड़ें")}</button>
            </div>
            ${offlineList.length ? `<div class="tt-member-list" style="margin-top:6px;">
              ${offlineList.map((r) => `<div class="tt-member-row"><span>👤 <strong>${fn.esc(r.n || "Player")}</strong></span><strong>${r.s}${r.mx ? ` / ${r.mx}` : ""} (${r.c}✓ ${r.w}✗)</strong></div>`).join("")}
              <div class="tt-summary-strip">${fn.t("Added Players Total", "कुल टीम स्कोर")}: ${offTotal}</div>
            </div>` : ""}
          </div>
        `;
      } else if (step === "review") {
        const useEn = state.studyMedium === "en";
        const labels = ["A", "B", "C", "D"];
        bodyHtml = (m.pool || []).map((item, idx) => {
          const raw = item.raw || {};
          const qText = fn.mcqQuestionText(raw, useEn);
          const optsList = fn.mcqOptionsList(raw, useEn);
          const expText = fn.mcqExplanationText(raw, useEn);
          const correctIdx = Number(raw.correctIndex !== void 0 ? raw.correctIndex : 0);
          const chosen = m.answers[idx];
          const hasChosen = chosen !== void 0 && chosen !== null;
          const isOk = hasChosen && Number(chosen) === correctIdx;
          return `<div class="tt-q-card">
            <div class="tt-q-meta">
              <span>Q${idx + 1}</span>
              ${item.chapterLabel ? `<span>· ${fn.esc(item.chapterLabel)}</span>` : ""}
              <span style="color:${isOk ? "var(--ok)" : hasChosen ? "var(--danger)" : "var(--muted)"};">${isOk ? fn.t("✓ Correct", "✓ सही") : hasChosen ? fn.t("✗ Wrong", "✗ गलत") : fn.t("• Skipped", "• छोड़ा")}</span>
            </div>
            <p class="tt-q-text">${fn.escMath(qText)}</p>
            <div class="tt-opts">
              ${optsList.map((op, oIdx) => {
                const cls = oIdx === correctIdx ? "is-correct" : hasChosen && Number(chosen) === oIdx ? "is-wrong" : "";
                return `<div class="tt-opt-btn ${cls}" style="cursor:default;"><strong>${labels[oIdx] || oIdx + 1}.</strong> ${fn.escMath(op)}</div>`;
              }).join("")}
            </div>
            ${expText ? `<div style="font-size:12px;color:var(--muted);line-height:1.45;padding-top:4px;border-top:1px dashed var(--border);"><strong>${fn.t("Explanation", "व्याख्या")}:</strong> ${fn.escMath(expText)}</div>` : ""}
          </div>`;
        }).join("");
      }
      return `
        <div class="tt-modal-backdrop" id="ttModalBackdrop" role="dialog" aria-modal="true" aria-label="${fn.esc(titleText)}">
          <div class="tt-modal-card" id="ttModalCard">
            <header class="tt-modal-head">
              <div class="tt-modal-head-left">
                ${showBack ? `<button type="button" class="tt-icon-btn" id="btnTtModalBack" aria-label="${fn.t("Back", "वापस")}">←</button>` : ""}
                <div class="tt-modal-title-wrap">
                  <div class="tt-modal-title">${fn.esc(titleText)}</div>
                  <div class="tt-modal-sub">${fn.esc(subText)}</div>
                </div>
              </div>
              <button type="button" class="tt-icon-btn" id="btnTtModalClose" aria-label="${fn.t("Close", "बंद करें")}">✕</button>
            </header>
            <div class="tt-modal-body">${bodyHtml}</div>
          </div>
        </div>
      `;
    }
    function bindTeamTestModalEvents(host) {
      const m = state.teamTestModal;
      if (!m || !m.open) return;
      const backdrop = document.getElementById("ttModalBackdrop");
      if (backdrop) {
        backdrop.onclick = function(ev) {
          if (ev.target === backdrop) closeTeamTestModal(false);
        };
      }
      const closeBtn = document.getElementById("btnTtModalClose");
      if (closeBtn) closeBtn.onclick = function() {
        closeTeamTestModal(false);
      };
      const backBtn = document.getElementById("btnTtModalBack");
      if (backBtn) {
        backBtn.onclick = function() {
          if (m.step === "create" || m.step === "join") {
            m.step = "choose";
            m.error = "";
          } else if (m.step === "lobby") {
            stopTeamTestTimers();
            m.step = "choose";
            m.ctx = null;
            m.error = "";
          } else if (m.step === "review") {
            m.step = "result";
          }
          renderPortalFeatureOverlays();
        };
      }
      const elChooseCreate = document.getElementById("btnTtChooseCreate");
      if (elChooseCreate) {
        elChooseCreate.onclick = function() {
          m.step = "create";
          m.error = "";
          ensureTeamDesignerSubjectValid();
          renderPortalFeatureOverlays();
        };
      }
      const elChooseJoin = document.getElementById("btnTtChooseJoin");
      if (elChooseJoin) {
        elChooseJoin.onclick = function() {
          m.step = "join";
          m.error = "";
          renderPortalFeatureOverlays();
        };
      }
      const inpTitle = document.getElementById("ttInpTitle");
      if (inpTitle) {
        inpTitle.oninput = function() {
          m.draft.title = String(this.value || "");
        };
      }
      const selExam = document.getElementById("ttSelExam");
      if (selExam) {
        selExam.onchange = function() {
          m.draft.exam = this.value;
          m.draft.chapterIds = [];
          m.draft.subjectScopeMode = "all";
          ensureTeamDesignerSubjectValid();
          renderPortalFeatureOverlays();
        };
      }
      const selClass = document.getElementById("ttSelClass");
      if (selClass) {
        selClass.onchange = function() {
          m.draft.classLevel = String(this.value || "12");
          m.draft.chapterIds = [];
          ensureTeamDesignerSubjectValid();
          renderPortalFeatureOverlays();
        };
      }
      const selSubject = document.getElementById("ttSelSubject");
      if (selSubject) {
        selSubject.onchange = function() {
          m.draft.subjectValue = this.value;
          m.draft.chapterIds = [];
          if (this.value === "ALL") m.draft.subjectScopeMode = "all";
          renderPortalFeatureOverlays();
        };
      }
      host.querySelectorAll("[data-tt-scope]").forEach((btn) => {
        btn.onclick = function() {
          m.draft.subjectScopeMode = this.getAttribute("data-tt-scope") || "all";
          renderPortalFeatureOverlays();
        };
      });
      host.querySelectorAll("[data-tt-ch-key]").forEach((cb) => {
        cb.onchange = function() {
          const k = this.getAttribute("data-tt-ch-key") || "";
          const set = new Set((m.draft.chapterIds || []).map(String));
          if (this.checked) set.add(k);
          else set.delete(k);
          m.draft.chapterIds = Array.from(set);
          renderPortalFeatureOverlays();
        };
      });
      const btnChAll = document.getElementById("btnTtChAll");
      if (btnChAll) {
        btnChAll.onclick = function() {
          m.draft.chapterIds = getTeamDesignerChapters(m.draft.exam, m.draft.subjectValue).map((c) => c.key);
          renderPortalFeatureOverlays();
        };
      }
      const btnChClear = document.getElementById("btnTtChClear");
      if (btnChClear) {
        btnChClear.onclick = function() {
          m.draft.chapterIds = [];
          renderPortalFeatureOverlays();
        };
      }
      host.querySelectorAll("[data-tt-level]").forEach((btn) => {
        btn.onclick = function() {
          m.draft.level = this.getAttribute("data-tt-level") || "all";
          renderPortalFeatureOverlays();
        };
      });
      const selCount = document.getElementById("ttSelCount");
      if (selCount) {
        selCount.onchange = function() {
          m.draft.countMode = this.value || "30";
          renderPortalFeatureOverlays();
        };
      }
      const selDuration = document.getElementById("ttSelDuration");
      if (selDuration) {
        selDuration.onchange = function() {
          m.draft.durationMin = this.value || "auto";
          renderPortalFeatureOverlays();
        };
      }
      const selMarking = document.getElementById("ttSelMarking");
      if (selMarking) {
        selMarking.onchange = function() {
          m.draft.marking = this.value || "auto";
          renderPortalFeatureOverlays();
        };
      }
      const selSize = document.getElementById("ttSelSize");
      if (selSize) {
        selSize.onchange = function() {
          m.draft.teamSize = Number(this.value || 4);
          renderPortalFeatureOverlays();
        };
      }
      const btnCreate = document.getElementById("btnTtCreateSubmit");
      if (btnCreate) {
        btnCreate.onclick = function() {
          if (m.busy) return;
          void (async () => {
            m.busy = true;
            m.error = "";
            renderPortalFeatureOverlays();
            try {
              const d = m.draft;
              const subOpts = getTeamDesignerSubjects(d.exam, d.classLevel);
              const pickedSub = subOpts.find((o) => o.value === d.subjectValue);
              const baseSubName = d.exam === "NEET" || d.exam === "JEE" ? d.subjectValue : pickedSub && pickedSub.plainName ? pickedSub.plainName : d.subjectValue;
              const cleanTitle = String(d.title || "").trim().replace(/\s+/g, " ");
              const fullSubjStr = cleanTitle ? `${baseSubName} · ${cleanTitle}`.slice(0, 62) : String(baseSubName || "").slice(0, 62);
              const resolvedCount = getResolvedTeamDesignerCount(d);
              const resolvedDurSec = Math.max(60, Math.min(86400, getResolvedTeamDesignerDurationMin(d) * 60));
              const resolvedMarking = getResolvedTeamDesignerMarking(d);
              const rawCountMode = String(d.countMode || "30");
              const encodedCountMode = resolvedMarking === "plus1" && (d.exam === "NEET" || d.exam === "JEE") || resolvedMarking === "plus4_minus1" && d.exam !== "NEET" && d.exam !== "JEE" || d.marking !== "auto" ? `${rawCountMode}|${resolvedMarking === "plus4_minus1" ? "m4" : "m1"}`.slice(0, 16) : rawCountMode.slice(0, 16);
              const subjectIdTok = encodeTeamDesignerSubjectId(d);
              const seed = Math.floor(Math.random() * 4294967295);
              const config = {
                v: 1,
                exam: d.exam,
                classLevel: String(d.classLevel || "12"),
                subject: fullSubjStr,
                level: d.level || "all",
                count: resolvedCount,
                countMode: encodedCountMode,
                durationSec: resolvedDurSec,
                seed,
                maxMembers: Math.max(2, Math.min(50, Number(d.teamSize || 4))),
                hostName: getTeamMyName()
              };
              if (subjectIdTok) config.subjectId = subjectIdTok;
              const code = _sharedMakeTeamShortCode ? _sharedMakeTeamShortCode(d.exam, d.classLevel) : `12N-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
              const myUid = getTeamMyUid();
              const room = Object.assign({}, config, {
                code,
                hostUid: myUid,
                status: "lobby",
                createdAt: Date.now(),
                expiresAt: Date.now() + 24 * 3600 * 1e3,
                members: { [myUid]: { name: getTeamMyName(), classLevel: getTeamMyClassDigits() || String(d.classLevel || "12"), joinedAt: Date.now() } }
              });
              let online = false;
              if (fn.portalTeamTransport && navigator.onLine !== false) {
                try {
                  online = await Promise.race([
                    fn.portalTeamTransport.createRoom(room),
                    new Promise((resolve) => setTimeout(() => resolve(false), 2500))
                  ]);
                } catch (_e) {
                  online = false;
                }
              }
              state.teamTestModal.ctx = { config: room, code, mode: online ? "online" : "offline", isHost: true };
              state.teamTestModal.busy = false;
              state.teamTestModal.step = "lobby";
              state.teamTestModal.copiedTag = "";
              state.teamTestModal.lastPollKey = "";
              renderPortalFeatureOverlays();
              if (online) startTeamModalPolling();
            } catch (_e) {
              if (state.teamTestModal) {
                state.teamTestModal.busy = false;
                state.teamTestModal.error = fn.t("Failed to create room. Try again.", "टेस्ट बनाने में समस्या आई। फिर कोशिश करें।");
                renderPortalFeatureOverlays();
              }
            }
          })();
        };
      }
      const inpJoin = document.getElementById("ttInpJoinCode");
      if (inpJoin) {
        inpJoin.oninput = function() {
          m.joinCode = String(this.value || "");
        };
      }
      const btnJoin = document.getElementById("btnTtJoinSubmit");
      if (btnJoin) {
        btnJoin.onclick = function() {
          if (m.busy) return;
          const raw = String(m.joinCode || "").trim();
          if (!raw) {
            m.error = fn.t("Enter a room code or offline T1 code.", "रूम कोड या ऑफ़लाइन T1 कोड डालें।");
            renderPortalFeatureOverlays();
            return;
          }
          const myCls = getTeamMyClassDigits();
          const classMismatch = (cfgClass) => {
            const digits = String(cfgClass || "").replace(/[^0-9]/g, "");
            return !!(myCls && digits && digits !== myCls);
          };
          if (raw.toUpperCase().startsWith("T1.")) {
            const cfg = _sharedDecodeTeamCode ? _sharedDecodeTeamCode(raw) : null;
            if (!cfg) {
              m.error = fn.t("Invalid offline code. Copy the full T1 code carefully.", "गलत ऑफ़लाइन कोड। पूरा T1 कोड ध्यान से कॉपी करें।");
              renderPortalFeatureOverlays();
              return;
            }
            if (classMismatch(cfg.classLevel)) {
              m.error = fn.t(`This test is for Class ${cfg.classLevel}, your profile class is different.`, `यह टेस्ट कक्षा ${cfg.classLevel} के लिए है, आपकी प्रोफ़ाइल कक्षा अलग है।`);
              renderPortalFeatureOverlays();
              return;
            }
            m.error = "";
            m.ctx = { config: cfg, code: "offline", mode: "offline", isHost: false };
            m.ctx.config.members = { [getTeamMyUid()]: { name: getTeamMyName(), classLevel: myCls, joinedAt: Date.now() } };
            m.step = "lobby";
            renderPortalFeatureOverlays();
            return;
          }
          const code = raw.toUpperCase().replace(/\s+/g, "");
          if (!fn.portalTeamTransport || navigator.onLine === false) {
            m.error = fn.t("Short room codes need internet. Turn on net or ask host for T1 offline code.", "छोटे कोड के लिए इंटरनेट चाहिए। नेट चालू करें या होस्ट से T1 ऑफ़लाइन कोड लें।");
            renderPortalFeatureOverlays();
            return;
          }
          void (async () => {
            m.busy = true;
            m.error = "";
            renderPortalFeatureOverlays();
            try {
              const room = await fn.portalTeamTransport.fetchRoom(code).catch(() => null);
              if (!state.teamTestModal || !state.teamTestModal.open) return;
              state.teamTestModal.busy = false;
              if (!room) {
                state.teamTestModal.error = fn.t("Room not found. Check code and try again.", "रूम नहीं मिला। कोड जाँचकर फिर कोशिश करें।");
                renderPortalFeatureOverlays();
                return;
              }
              if (Date.now() > (room.expiresAt || 0)) {
                state.teamTestModal.error = fn.t("This room code has expired (24h limit).", "यह रूम कोड समाप्त हो गया है (24 घंटे वैधता)।");
                renderPortalFeatureOverlays();
                return;
              }
              if (room.status !== "lobby") {
                state.teamTestModal.error = fn.t("This test has already started or finished.", "यह टेस्ट शुरू या समाप्त हो चुका है।");
                renderPortalFeatureOverlays();
                return;
              }
              if (classMismatch(room.classLevel)) {
                state.teamTestModal.error = fn.t(`This room is for Class ${room.classLevel}, your profile class is different.`, `यह रूम कक्षा ${room.classLevel} के लिए है, आपकी प्रोफ़ाइल कक्षा अलग है।`);
                renderPortalFeatureOverlays();
                return;
              }
              const uid = getTeamMyUid();
              const memberCount = Object.keys(room.members || {}).length;
              if (!(room.members && room.members[uid]) && memberCount >= (room.maxMembers || 4)) {
                state.teamTestModal.error = fn.t("Room is full.", "रूम भर चुका है।");
                renderPortalFeatureOverlays();
                return;
              }
              if (!(room.members && room.members[uid])) {
                const updatedMembers = Object.assign({}, room.members || {}, { [uid]: { name: getTeamMyName(), classLevel: myCls, joinedAt: Date.now() } });
                room.members = updatedMembers;
                await fn.portalTeamTransport.updateRoom(code, { members: updatedMembers });
              }
              state.teamTestModal.ctx = { config: room, code, mode: "online", isHost: false };
              state.teamTestModal.step = "lobby";
              state.teamTestModal.lastPollKey = "";
              renderPortalFeatureOverlays();
              startTeamModalPolling();
            } catch (_e) {
              if (state.teamTestModal) {
                state.teamTestModal.busy = false;
                state.teamTestModal.error = fn.t("Could not join room. Check connection.", "रूम में जुड़ नहीं सके। नेटवर्क जाँचें।");
                renderPortalFeatureOverlays();
              }
            }
          })();
        };
      }
      const btnCopyShort = document.getElementById("btnTtCopyShortCode");
      if (btnCopyShort && m.ctx) {
        btnCopyShort.onclick = function() {
          teamCopyTextWithFeedback(m.ctx.code, "short");
        };
      }
      const btnCopyLong = document.getElementById("btnTtCopyLongCode");
      if (btnCopyLong && m.ctx) {
        btnCopyLong.onclick = function() {
          const longCode = _sharedEncodeTeamCode ? _sharedEncodeTeamCode(m.ctx.config || {}) : "";
          teamCopyTextWithFeedback(longCode, "long");
        };
      }
      const launchLocalPoolAndStart = async function() {
        if (!m.ctx || m.busy) return;
        m.busy = true;
        m.error = "";
        renderPortalFeatureOverlays();
        try {
          const pool = _sharedBuildTeamPool ? await _sharedBuildTeamPool(m.ctx.config, loadTeamBankFallback) : [];
          if (!state.teamTestModal || !state.teamTestModal.open) return;
          state.teamTestModal.busy = false;
          if (!pool || !pool.length) {
            state.teamTestModal.error = fn.t("No questions found for this configuration. Try changing subject or level.", "इस सेटिंग के लिए प्रश्न नहीं मिले। विषय या स्तर बदलकर देखें।");
            renderPortalFeatureOverlays();
            return;
          }
          state.teamTestModal.pool = pool;
          startTeamModalMockLocal(m.ctx.config.durationSec || 1800);
        } catch (_e) {
          if (state.teamTestModal) {
            state.teamTestModal.busy = false;
            state.teamTestModal.error = fn.t("Could not load questions.", "प्रश्न लोड नहीं हो सके।");
            renderPortalFeatureOverlays();
          }
        }
      };
      const btnHostStart = document.getElementById("btnTtHostStart");
      if (btnHostStart && m.ctx && fn.portalTeamTransport) {
        btnHostStart.onclick = function() {
          if (m.busy) return;
          void (async () => {
            m.busy = true;
            m.error = "";
            renderPortalFeatureOverlays();
            const ok = await fn.portalTeamTransport.updateRoom(m.ctx.code, { status: "live", startAt: Date.now() + 2e3 }).catch(() => false);
            if (!state.teamTestModal || !state.teamTestModal.open) return;
            if (!ok) {
              state.teamTestModal.busy = false;
              state.teamTestModal.error = fn.t("Could not start online. Use Start on My Phone or share Offline Code.", "ऑनलाइन शुरू नहीं हो सका। मेरे फोन पर शुरू करें या ऑफ़लाइन कोड भेजें।");
              renderPortalFeatureOverlays();
              return;
            }
            m.ctx.config.status = "live";
            state.teamTestModal.busy = false;
            await launchLocalPoolAndStart();
          })();
        };
      }
      const btnLocalStart = document.getElementById("btnTtLocalStart");
      if (btnLocalStart) {
        btnLocalStart.onclick = function() {
          void launchLocalPoolAndStart();
        };
      }
      const btnHostEnd = document.getElementById("btnTtHostEnd");
      if (btnHostEnd && m.ctx && m.ctx.mode === "online" && fn.portalTeamTransport) {
        btnHostEnd.onclick = function() {
          stopTeamTestTimers();
          void fn.portalTeamTransport.updateRoom(m.ctx.code, { status: "finished" });
          m.step = "choose";
          m.ctx = null;
          renderPortalFeatureOverlays();
        };
      }
      host.querySelectorAll("[data-tt-pal]").forEach((btn) => {
        btn.onclick = function() {
          const i = Number(this.getAttribute("data-tt-pal") || 0);
          if (m.qShownAt) m.qTimes[m.currentIdx] = (m.qTimes[m.currentIdx] || 0) + Math.max(0, (Date.now() - m.qShownAt) / 1e3);
          m.currentIdx = i;
          m.qShownAt = Date.now();
          renderPortalFeatureOverlays();
        };
      });
      host.querySelectorAll("[data-tt-opt]").forEach((btn) => {
        btn.onclick = function() {
          if (m.submitted) return;
          const idx = Number(this.getAttribute("data-tt-opt") || 0);
          if (m.qShownAt) {
            m.qTimes[m.currentIdx] = (m.qTimes[m.currentIdx] || 0) + Math.max(0, (Date.now() - m.qShownAt) / 1e3);
            m.qShownAt = Date.now();
          }
          m.answers[m.currentIdx] = idx;
          renderPortalFeatureOverlays();
        };
      });
      const btnPrev = document.getElementById("btnTtPrev");
      if (btnPrev) {
        btnPrev.onclick = function() {
          if (m.currentIdx > 0) {
            if (m.qShownAt) m.qTimes[m.currentIdx] = (m.qTimes[m.currentIdx] || 0) + Math.max(0, (Date.now() - m.qShownAt) / 1e3);
            m.currentIdx -= 1;
            m.qShownAt = Date.now();
            renderPortalFeatureOverlays();
          }
        };
      }
      const btnNext = document.getElementById("btnTtNext");
      if (btnNext) {
        btnNext.onclick = function() {
          if (m.currentIdx < (m.pool || []).length - 1) {
            if (m.qShownAt) m.qTimes[m.currentIdx] = (m.qTimes[m.currentIdx] || 0) + Math.max(0, (Date.now() - m.qShownAt) / 1e3);
            m.currentIdx += 1;
            m.qShownAt = Date.now();
            renderPortalFeatureOverlays();
          }
        };
      }
      const btnClearChoice = document.getElementById("btnTtClearChoice");
      if (btnClearChoice) {
        btnClearChoice.onclick = function() {
          delete m.answers[m.currentIdx];
          renderPortalFeatureOverlays();
        };
      }
      const btnSubmitMock = document.getElementById("btnTtSubmitMock");
      if (btnSubmitMock) {
        btnSubmitMock.onclick = function() {
          void submitTeamModalMock(false);
        };
      }
      const btnLeaveCancel = document.getElementById("btnTtLeaveCancel");
      if (btnLeaveCancel) {
        btnLeaveCancel.onclick = function() {
          m.confirmLeaveLive = false;
          renderPortalFeatureOverlays();
        };
      }
      const btnLeaveConfirm = document.getElementById("btnTtLeaveConfirm");
      if (btnLeaveConfirm) {
        btnLeaveConfirm.onclick = function() {
          closeTeamTestModal(true);
        };
      }
      const btnReview = document.getElementById("btnTtOpenReview");
      if (btnReview) {
        btnReview.onclick = function() {
          m.step = "review";
          renderPortalFeatureOverlays();
        };
      }
      const btnNewTest = document.getElementById("btnTtNewTest");
      if (btnNewTest) {
        btnNewTest.onclick = function() {
          openTeamTestModal();
        };
      }
      const btnCopyResult = document.getElementById("btnTtCopyResult");
      if (btnCopyResult && m.resultSummary) {
        btnCopyResult.onclick = function() {
          teamCopyTextWithFeedback(m.resultSummary.resultCode, "result");
        };
      }
      const inpOffRes = document.getElementById("ttInpOfflineResult");
      if (inpOffRes) {
        inpOffRes.oninput = function() {
          m.offlineResultInput = String(this.value || "");
        };
      }
      const btnAddOffRes = document.getElementById("btnTtAddOfflineResult");
      if (btnAddOffRes) {
        btnAddOffRes.onclick = function() {
          const decoded = _sharedDecodeTeamResultCode ? _sharedDecodeTeamResultCode(m.offlineResultInput || "") : null;
          if (!decoded) {
            m.offlineResultError = fn.t("Invalid R1 result code.", "गलत R1 रिज़ल्ट कोड है।");
            renderPortalFeatureOverlays();
            return;
          }
          m.offlineResultError = "";
          m.offlineResults = (m.offlineResults || []).concat([decoded]).slice(-20);
          m.offlineResultInput = "";
          renderPortalFeatureOverlays();
        };
      }
    }
    function renderPortalFeatureOverlays() {
      const host = ensurePortalOverlayRoot();
      let html = "";
      if (MODE !== "revision" && (state.pendingExamPortal || state.pendingSprintPortal)) {
        const s = state.pendingExamPortal;
        const sp = state.pendingSprintPortal;
        const env = state.examEnvPortal;
        const examTitle = s ? s.title : sp.title;
        const mcqCount = s ? s.mcqs ? s.mcqs.length : 0 : 10;
        const shortCount = s ? s.shortQuestions ? s.shortQuestions.length : 0 : 0;
        const longCount = s ? s.longQuestions ? s.longQuestions.length : 0 : 0;
        const totalQ = mcqCount + shortCount + longCount;
        const mcqCap = s ? Math.min(mcqCount, Math.max(1, s.mcqChoiceCap || mcqCount)) : 10;
        const shortCap = s ? Math.min(shortCount, Math.max(0, s.shortChoiceCap || shortCount)) : 0;
        const longCap = s ? Math.min(longCount, Math.max(0, s.longChoiceCap || longCount)) : 0;
        const totalMarks = mcqCap * 1 + shortCap * 2 + longCap * 5;
        const durLbl = s ? s.durationMinutes > 0 ? s.durationMinutes >= 60 ? `${Math.floor(s.durationMinutes / 60)}h ${s.durationMinutes % 60 ? `${s.durationMinutes % 60}m` : ""}`.trim() : `${s.durationMinutes} min` : fn.t("Untimed", "असीमित") : "5 min";
        const markingLbl = fn.t(`${totalMarks} Marks · No -ve`, `${totalMarks} अंक · कोई -ve नहीं`);
        const sectionPartsEn = [];
        const sectionPartsHi = [];
        if (mcqCount > 0) {
          sectionPartsEn.push(mcqCap < mcqCount ? `Section A: any <strong>${mcqCap} of ${mcqCount} MCQs</strong> (1M)` : `Section A: <strong>${mcqCount} MCQs</strong> (1M)`);
          sectionPartsHi.push(mcqCap < mcqCount ? `खंड A: <strong>${mcqCount} में से कोई ${mcqCap} MCQ</strong> (1M)` : `खंड A: <strong>${mcqCount} MCQ</strong> (1M)`);
        }
        if (shortCount > 0) {
          sectionPartsEn.push(shortCap < shortCount ? `Section B: any <strong>${shortCap} of ${shortCount} Short</strong> (2M)` : `Section B: <strong>${shortCount} Short</strong> (2M)`);
          sectionPartsHi.push(shortCap < shortCount ? `खंड B: <strong>${shortCount} में से ${shortCap} लघु</strong> (2M)` : `खंड B: <strong>${shortCount} लघु</strong> (2M)`);
        }
        if (longCount > 0) {
          sectionPartsEn.push(longCap < longCount ? `Section C: any <strong>${longCap} of ${longCount} Long</strong> (5M)` : `Section C: <strong>${longCount} Long</strong> (5M)`);
          sectionPartsHi.push(longCap < longCount ? `खंड C: <strong>${longCount} में से ${longCap} दीर्घ</strong> (5M)` : `खंड C: <strong>${longCount} दीर्घ</strong> (5M)`);
        }
        const patternCopy = fn.t(
          `${sectionPartsEn.join(" · ")}. Attempt caps are strictly enforced with zero negative marking.`,
          `${sectionPartsHi.join(" · ")}। प्रश्न सीमा सख्ती से लागू रहेगी और कोई ऋणात्मक अंकन नहीं है।`
        );
        const readyLbl = fn.t("✓ Ready", "✓ तैयार");
        const tapLbl = fn.t("Tap to Set", "सेट करें");
        const offlineReady = !env.isOnline;
        const dndReady = env.dndActive || state.examLockDndPortal && (env.dndGranted || !env.isNativeAndroid);
        const pinReady = env.screenPinned || state.examLockPinningPortal;
        const immReady = env.fullscreenActive || state.examLockImmersivePortal;
        const ackChecked = state.examInstructionsAckPortal;
        const shieldSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>';
        const wifiOffSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="2" y1="2" x2="22" y2="22"/><path d="M8.5 16.5a5 5 0 0 1 7 0"/><path d="M2 8.82a15 15 0 0 1 4.17-2.65"/><path d="M10.66 5c4.01-.36 8.14.9 11.34 3.76"/><path d="M16.85 11.25a10 10 0 0 1 2.22 1.68"/><path d="M5 13a10 10 0 0 1 5.24-2.76"/><line x1="12" y1="20" x2="12.01" y2="20"/></svg>';
        const bellOffSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.7 3A6 6 0 0 1 18 8a21.3 21.3 0 0 0 .6 5"/><path d="M17 17H3s3-2 3-9a4.67 4.67 0 0 1 .3-1.7"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><line x1="2" y1="2" x2="22" y2="22"/></svg>';
        const lockSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>';
        const screenSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>';
        const clipboardSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="2" width="8" height="4" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M9 12h6"/><path d="M9 16h6"/></svg>';
        html += `
        <div class="exam-precheck-backdrop" id="portalPreExamBackdrop" role="dialog" aria-modal="true" aria-label="${fn.t("Exam Protection & Lock Shield", "परीक्षा सुरक्षा व लॉक शील्ड")}">
          <div class="exam-precheck-sheet">
            <div class="precheck-header">
              <div class="precheck-shield-badge" aria-hidden="true">${shieldSvg}</div>
              <div class="precheck-header-copy">
                <h2 class="precheck-title">${fn.t("Exam Protection & Lock Shield", "परीक्षा सुरक्षा व लॉक शील्ड")}</h2>
                <p class="precheck-subtitle">${fn.esc(examTitle)}</p>
              </div>
              <button type="button" class="precheck-close-btn" id="btnPortalClosePreExam" aria-label="${fn.t("Close", "बंद करें")}">✕</button>
            </div>

            <div class="precheck-blueprint-strip" aria-label="${fn.t("Exam Blueprint", "परीक्षा रूपरेखा")}">
              <div class="precheck-bp-pill">
                <span class="precheck-bp-lbl">${fn.t("Total Questions", "कुल प्रश्न")}</span>
                <span class="precheck-bp-val">${totalQ} ${fn.t("Qs", "प्रश्न")}</span>
              </div>
              <div class="precheck-bp-pill">
                <span class="precheck-bp-lbl">${fn.t("Duration", "अवधि")}</span>
                <span class="precheck-bp-val">${durLbl}</span>
              </div>
              <div class="precheck-bp-pill">
                <span class="precheck-bp-lbl">${fn.t("Marking Scheme", "अंकन योजना")}</span>
                <span class="precheck-bp-val">${markingLbl}</span>
              </div>
            </div>

            <div class="precheck-body">
              <div class="precheck-grid-2x2" role="group" aria-label="${fn.t("Protection Controls", "सुरक्षा नियंत्रण")}">
                <button type="button" class="precheck-tile-btn ${offlineReady ? "is-ready" : "is-pending"}" id="btnPortalTileOffline">
                  <div class="precheck-tile-top">
                    <span class="precheck-tile-ico-badge ${offlineReady ? "ready" : "pending"}">${wifiOffSvg}</span>
                    <span class="precheck-tile-state ${offlineReady ? "ready" : "pending"}">${offlineReady ? readyLbl : tapLbl}</span>
                  </div>
                  <div class="precheck-tile-title">${fn.t("Offline Mode", "ऑफ़लाइन मोड")}</div>
                  <div class="precheck-tile-meta">${offlineReady ? fn.t("Airplane / Offline", "ऑफ़लाइन सुरक्षित") : fn.t("Pause Wi-Fi & Data", "इंटरनेट बंद करें")}</div>
                </button>

                <button type="button" class="precheck-tile-btn ${dndReady ? "is-ready" : "is-pending"}" id="btnPortalTileDnd">
                  <div class="precheck-tile-top">
                    <span class="precheck-tile-ico-badge ${dndReady ? "ready" : "pending"}">${bellOffSvg}</span>
                    <span class="precheck-tile-state ${dndReady ? "ready" : "pending"}">${dndReady ? readyLbl : tapLbl}</span>
                  </div>
                  <div class="precheck-tile-title">${fn.t("Mute Alerts (DND)", "अलर्ट म्यूट (DND)")}</div>
                  <div class="precheck-tile-meta">${dndReady ? fn.t("Do Not Disturb On", "DND सक्रिय") : fn.t("Silence Popups", "नोटिफिकेशन रोकें")}</div>
                </button>

                <button type="button" class="precheck-tile-btn ${pinReady ? "is-ready" : "is-pending"}" id="btnPortalTilePin">
                  <div class="precheck-tile-top">
                    <span class="precheck-tile-ico-badge ${pinReady ? "ready" : "pending"}">${lockSvg}</span>
                    <span class="precheck-tile-state ${pinReady ? "ready" : "pending"}">${pinReady ? readyLbl : tapLbl}</span>
                  </div>
                  <div class="precheck-tile-title">${fn.t("App Screen Pin", "ऐप स्क्रीन पिन")}</div>
                  <div class="precheck-tile-meta">${pinReady ? fn.t("Screen Lock Armed", "स्क्रीन लॉक तैयार") : fn.t("Lock to Exam App", "ऐप लॉक चालू करें")}</div>
                </button>

                <button type="button" class="precheck-tile-btn ${immReady ? "is-ready" : "is-pending"}" id="btnPortalTileImmersive">
                  <div class="precheck-tile-top">
                    <span class="precheck-tile-ico-badge ${immReady ? "ready" : "pending"}">${screenSvg}</span>
                    <span class="precheck-tile-state ${immReady ? "ready" : "pending"}">${immReady ? readyLbl : tapLbl}</span>
                  </div>
                  <div class="precheck-tile-title">${fn.t("Immersive View", "फ़ुलस्क्रीन व्यू")}</div>
                  <div class="precheck-tile-meta">${immReady ? fn.t("System Bars Hidden", "सिस्टम बार छिपे") : fn.t("Hide Status & Nav", "बार छिपाएँ")}</div>
                </button>
              </div>

              ${state.examOfflineHelpPortal ? `<div class="precheck-web-guide"><span>${fn.t("Swipe down your status bar to enable Airplane Mode or turn off Wi-Fi/Data. Exams work 100% offline.", "स्टेटस बार नीचे खींचकर एयरप्लेन मोड या Wi-Fi/डेटा बंद करें। सभी परीक्षाएँ 100% ऑफ़लाइन चलती हैं।")}</span><button type="button" class="precheck-recheck-link" id="btnPortalRecheckNet">↻ ${fn.t("Recheck", "पुनः जांचें")}</button></div>` : ""}

              <div class="precheck-instructions-card" role="region" aria-label="${fn.t("Official CBT Exam Instructions", "आधिकारिक CBT परीक्षा निर्देश")}">
                <div class="precheck-instructions-head">
                  <span class="precheck-instructions-title">${clipboardSvg}<span>${fn.t("Exam Mode Instructions", "परीक्षा मोड निर्देश")}</span></span>
                  <span class="precheck-instructions-hint">${fn.t("Official CBT Rules", "आधिकारिक CBT नियम")}</span>
                </div>
                <div class="precheck-instructions-scroll">
                  <div class="precheck-rule-row">
                    <span class="precheck-rule-num">1</span>
                    <div class="precheck-rule-copy"><strong>${fn.t("BSEB Pattern & Attempt Cap:", "BSEB पैटर्न व प्रश्न सीमा:")}</strong> ${patternCopy}</div>
                  </div>
                  <div class="precheck-rule-row">
                    <span class="precheck-rule-num">2</span>
                    <div class="precheck-rule-copy">
                      <strong>${fn.t("CBT Palette Color Guide:", "CBT पैलेट रंग मार्गदर्शिका:")}</strong>
                      <div class="precheck-palette-guide">
                        <span class="precheck-pal-item"><span class="precheck-pal-dot not-visited"></span>${fn.t("Not Visited", "अदेखा")}</span>
                        <span class="precheck-pal-item"><span class="precheck-pal-dot unanswered"></span>${fn.t("Unanswered", "अनुत्तरित")}</span>
                        <span class="precheck-pal-item"><span class="precheck-pal-dot answered"></span>${fn.t("Answered", "उत्तरित")}</span>
                        <span class="precheck-pal-item"><span class="precheck-pal-dot marked"></span>${fn.t("Marked for Review", "समीक्षा हेतु")}</span>
                      </div>
                    </div>
                  </div>
                  <div class="precheck-rule-row">
                    <span class="precheck-rule-num">3</span>
                    <div class="precheck-rule-copy"><strong>${fn.t("Subjective Input & AI Grading:", "सब्जेक्टिव उत्तर व AI मूल्यांकन:")}</strong> ${fn.t("2M/5M answers accept <strong>Photo Scan (OCR)</strong>, <strong>Voice Dictation</strong>, or <strong>Text</strong>. Automated AI evaluation & full analytics appear immediately upon submission.", "2M/5M उत्तरों में <strong>फ़ोटो स्कैन (OCR)</strong>, <strong>वॉइस डिक्टेशन</strong> या <strong>टेक्स्ट</strong> लिखें। सबमिट करते ही स्वचालित AI मूल्यांकन व संपूर्ण विश्लेषण दिखेगा।")}</div>
                  </div>
                  <div class="precheck-rule-row">
                    <span class="precheck-rule-num">4</span>
                    <div class="precheck-rule-copy"><strong>${fn.t("Anti-Cheat Integrity Rule:", "एंटी-चीट अखंडता नियम:")}</strong> ${fn.t("Screenshots & screen recording are blocked. Leaving the exam screen or opening other apps logs a focus warning and <strong>auto-submits on the 3rd switch</strong>.", "स्क्रीनशॉट व स्क्रीन रिकॉर्डिंग ब्लॉक रहेंगे। परीक्षा स्क्रीन छोड़ने या अन्य ऐप खोलने पर चेतावनी दर्ज होगी और <strong>तीसरी बार ऐप बदलने पर परीक्षा स्वतः सबमिट</strong> हो जाएगी।")}</div>
                  </div>
                </div>
              </div>
            </div>

            <div class="precheck-footer">
              <label class="precheck-ack-row ${ackChecked ? "is-checked" : ""}" for="chkPortalPreExamAck">
                <input type="checkbox" class="precheck-ack-input" id="chkPortalPreExamAck" ${ackChecked ? "checked" : ""} />
                <span>${fn.t("I have read the exam instructions", "मैंने परीक्षा के सभी निर्देश पढ़ लिए हैं")}</span>
              </label>
              <button type="button" class="precheck-primary-cta" id="btnPortalStartLocked" ${ackChecked ? "" : "disabled"}>${shieldSvg}<span>${fn.t("Enable Protections & Start Exam", "सुरक्षा सक्रिय करें व परीक्षा शुरू करें")}</span></button>
              <button type="button" class="precheck-secondary-text-btn" id="btnPortalStartWithoutLock" ${ackChecked ? "" : "disabled"}>${fn.t("Start Without Lock", "बिना लॉक शुरू करें")}</button>
            </div>
          </div>
        </div>
      `;
      }
      if (state.testHistoryHubOpenPortal) {
        const allHist = state.analytics.history || [];
        const reviewing = state.reviewingHistoryIdPortal ? allHist.find((h) => h.id === state.reviewingHistoryIdPortal) : null;
        const subs = fn.loadSubjectsIndex();
        const chips = [{ id: "all", label: fn.t("All", "सभी") }].concat(subs.map((s) => ({ id: s.id, label: s.id === "mathematics" ? "Maths" : s.nameEnglish })));
        const filteredHist = allHist.filter((h) => state.testHistorySubFilterPortal === "all" || h.subjectId === state.testHistorySubFilterPortal).slice().sort((a, b) => {
          if (state.testHistorySortPortal === "highest") return (b.percentage || 0) - (a.percentage || 0);
          if (state.testHistorySortPortal === "review") return (a.percentage || 0) - (b.percentage || 0);
          const ta = a.timestampIso ? Date.parse(a.timestampIso) : Date.parse(a.date || "") || 0;
          const tb = b.timestampIso ? Date.parse(b.timestampIso) : Date.parse(b.date || "") || 0;
          return tb - ta;
        });
        let bodyHtml = "";
        if (reviewing) {
          const snap = reviewing.reviewSnapshot;
          const isUr = fn.isUrduSubjectPortal(reviewing.subjectId);
          const useEn = fn.useEnglishFor(reviewing.subjectId);
          const labels = isUr ? ["الف", "ب", "ج", "د"] : ["A", "B", "C", "D"];
          const tier = scoreTierPortal(reviewing.percentage || 0);
          const earned = reviewing.totalEarned != null ? reviewing.totalEarned : Math.round(((reviewing.mcqEarned || 0) + (reviewing.subjEarned || 0)) * 2) / 2;
          const maxM = reviewing.totalMax != null ? reviewing.totalMax : Math.max(1, (reviewing.mcqMax || 0) + (reviewing.subjMax || 0));
          const cards = [];
          if (snap) {
            (snap.mcqs || []).forEach((m, idx) => {
              const picked = snap.mcqAnswers ? snap.mcqAnswers[idx] : void 0;
              const ans = picked !== void 0 && picked !== null;
              const ok = ans && Number(picked) === Number(m.correctIndex);
              const bad = ans && Number(picked) !== Number(m.correctIndex);
              if (state.historyReviewFilterPortal === "wrong" && !bad) return;
              if (state.historyReviewFilterPortal === "correct" && !ok) return;
              if (state.historyReviewFilterPortal === "subjective") return;
              if (state.historyReviewFilterPortal === "unattempted" && ans) return;
              const opts = fn.mcqOptionsList(m, useEn);
              const expl = fn.mcqExplanationText(m, useEn);
              const mcqBadge = _sharedRenderQuestionStatusBadgeHtml(ok ? "correct" : bad ? "wrong" : "skipped", {
                label: ok ? "✓ +1" : bad ? "✗ 0" : "○ Skipped"
              });
              cards.push(`<div class="cbt-review-q-card ${isUr ? "rtl-urdu" : ""}" ${isUr ? 'dir="rtl" lang="ur"' : ""}>
              <div class="cbt-review-badges" style="direction:ltr;margin-bottom:4px;"><span class="cbt-review-sec-tag">Sec A · Q${idx + 1}</span>${mcqBadge}</div>
              <div class="q-head">${fn.escMath(fn.mcqQuestionText(m, useEn))}</div>
              ${opts.map((opt, oi) => `<div class="cbt-review-opt ${oi === Number(m.correctIndex) ? "is-correct" : ans && Number(picked) === oi ? "is-wrong" : ""}"><strong>(${labels[oi] || oi})</strong><span>${fn.escMath(opt)}</span></div>`).join("")}
              <div class="explain-box"><strong>${fn.t("Correct:", "सही:")} (${labels[m.correctIndex] || "A"})</strong> ${expl ? "— " + fn.escMath(expl) : ""}</div>
            </div>`);
            });
            ["short", "long"].forEach((kind) => {
              const list = kind === "short" ? snap.shortQuestions || [] : snap.longQuestions || [];
              const drafts = kind === "short" ? snap.shortDrafts || {} : snap.longDrafts || {};
              const scores = kind === "short" ? snap.shortScores || {} : snap.longScores || {};
              const maxMarks = kind === "short" ? 2 : 5;
              list.forEach((q2, idx) => {
                const dr = String(drafts[idx] || "").trim();
                const att = dr.length > 0 || scores[idx] !== void 0;
                const sc = typeof scores[idx] === "number" ? scores[idx] : 0;
                const p = Math.round(sc / maxMarks * 100);
                if (state.historyReviewFilterPortal === "wrong" && !(att && p < 60)) return;
                if (state.historyReviewFilterPortal === "correct" && !(att && p >= 60)) return;
                if (state.historyReviewFilterPortal === "unattempted" && att) return;
                const aiDet = snap.autoGradeDetails ? snap.autoGradeDetails[`${kind}_${idx}`] : null;
                const pts = fn.subjPointsList(q2, useEn);
                const subjBadge = _sharedRenderQuestionStatusBadgeHtml(!att ? "skipped" : p >= 60 ? "correct" : "wrong", {
                  label: att ? `${fn.formatHalfMarkPortal(sc)}/${maxMarks} (${p}%)` : "○ Skipped"
                });
                cards.push(`<div class="cbt-review-q-card ${isUr ? "rtl-urdu" : ""}" ${isUr ? 'dir="rtl" lang="ur"' : ""}>
                <div class="cbt-review-badges" style="direction:ltr;margin-bottom:4px;"><span class="cbt-review-sec-tag">${kind === "short" ? "Sec B (2M)" : "Sec C (5M)"} · Q${idx + 1}</span>${subjBadge}</div>
                <div class="q-head">${fn.escMath(fn.subjQuestionText(q2, useEn))}</div>
                ${dr ? `<div style="margin:6px 0;padding:8px 10px;border-radius:8px;border:1px solid var(--border);background:var(--bg);font-size:12.2px;"><strong>${fn.t("Your Answer:", "आपका उत्तर:")}</strong> ${fn.esc(dr)}</div>` : ""}
                ${aiDet ? `<div style="margin:6px 0;padding:8px 10px;border-radius:8px;background:var(--brand-soft);font-size:12px;"><strong style="display:inline-flex;align-items:center;gap:5px;"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 2.4L14.42 9.08L21.1 11.5L14.42 13.92L12 20.6L9.58 13.92L2.9 11.5L9.58 9.08L12 2.4Z" fill="currentColor"/><path d="M18.9 3.4L19.78 5.62L22 6.5L19.78 7.38L18.9 9.6L18.02 7.38L15.8 6.5L18.02 5.62L18.9 3.4Z" fill="currentColor" opacity="0.88"/></svg> ${fn.esc(aiDet.engine || "AI Evaluator")}:</strong> ${fn.esc(aiDet.feedback || "")}</div>` : ""}
                <div class="rubric-box"><ul class="rubric-points">${pts.map((pt) => `<li>${fn.escMath(pt)}</li>`).join("")}</ul></div>
              </div>`);
              });
            });
          }
          bodyHtml = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm" id="btnPortalBackHistList" style="min-height:40px;">‹ ${fn.t("All Attempts", "सभी टेस्ट")}</button>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm" data-pth-retry="${fn.esc(reviewing.id)}" style="min-height:40px;">🔁 ${fn.t("Retry Mistakes", "गलत दोहराएँ")}</button>
              <button type="button" class="btn btn-primary btn-sm" data-pth-pdf="${fn.esc(reviewing.id)}" style="min-height:40px;">📥 ${fn.t("Export PDF", "PDF एक्सपोर्ट")}</button>
            </div>
          </div>
          <div class="th-attempt-card">
            <div class="th-attempt-top">
              <div class="th-attempt-info"><div class="th-attempt-title">${fn.esc(reviewing.title)}</div><div class="th-attempt-meta"><span>${fn.esc(reviewing.subjectHindi)}</span><span>·</span><span>${fn.esc(formatHistTimePortal(reviewing))}</span></div></div>
              <div class="th-score-chip ${tier.cls}"><span class="th-score-val">${fn.formatHalfMarkPortal(earned)}/${maxM} (${reviewing.percentage || 0}%)</span><span class="th-score-lbl">${tier.label}</span></div>
            </div>
          </div>
          ${snap ? `<div class="th-filter-row">${["all", "wrong", "correct", "subjective", "unattempted"].map((f) => `<button type="button" class="th-seg-btn ${state.historyReviewFilterPortal === f ? "active" : ""}" data-pth-rev-f="${f}">${f === "all" ? fn.t("All", "सभी") : f === "wrong" ? fn.t("Wrong", "गलत") : f === "correct" ? fn.t("Correct", "सही") : f === "subjective" ? "2M/5M" : fn.t("Skipped", "छोड़े")}</button>`).join("")}</div>${cards.length ? cards.join("") : `<div class="th-empty-box">${fn.t("No questions match this filter.", "इस फ़िल्टर के लिए कोई प्रश्न नहीं।")}</div>`}` : `<div class="th-empty-box">${fn.t("Summary saved for this older attempt. Newly submitted tests include full Q-by-Q review & AI remarks.", "इस पुराने प्रयास का सारांश सहेजा गया है। नए टेस्ट में पूरा समाधान समीक्षा सहित मिलता है।")}</div>`}
        `;
        } else if (state.testHistoryTabPortal === "history") {
          bodyHtml = `
          <div style="display:flex;flex-direction:column;gap:8px;">
            <div class="th-filter-row">${chips.map((c) => `<button type="button" class="th-seg-btn ${state.testHistorySubFilterPortal === c.id ? "active" : ""}" data-pth-sub="${fn.esc(c.id)}">${fn.esc(c.label)}</button>`).join("")}</div>
            <div class="th-sort-row">
              <span style="font-size:11.6px;font-weight:800;color:var(--muted);flex-shrink:0;">${fn.t("Sort:", "क्रम:")}</span>
              <button type="button" class="th-seg-btn ${state.testHistorySortPortal === "latest" ? "active" : ""}" data-pth-sort="latest">${fn.t("Latest", "नवीनतम")}</button>
              <button type="button" class="th-seg-btn ${state.testHistorySortPortal === "highest" ? "active" : ""}" data-pth-sort="highest">${fn.t("Highest Score", "सर्वोच्च")}</button>
              <button type="button" class="th-seg-btn ${state.testHistorySortPortal === "review" ? "active" : ""}" data-pth-sort="review">${fn.t("Needs Review", "सुधार आवश्यक")}</button>
            </div>
          </div>
          ${filteredHist.length === 0 ? `<div class="th-empty-box"><div style="font-size:28px;">📝</div><div style="font-weight:800;margin-top:6px;font-size:15px;">${fn.t("No completed tests yet", "अभी कोई टेस्ट पूरा नहीं हुआ")}</div><div style="font-size:12.4px;color:var(--muted);margin-top:4px;line-height:1.5;">${fn.t("Finish any test to unlock solution review, wrong-question retry & PDF scorecards.", "उत्तर समीक्षा, गलत प्रश्न अभ्यास व PDF स्कोरकार्ड के लिए कोई भी टेस्ट पूरा करें।")}</div></div>` : `<div class="th-attempt-list">` + filteredHist.map((item) => {
            const tier = scoreTierPortal(item.percentage || 0);
            const earned = item.totalEarned != null ? item.totalEarned : Math.round(((item.mcqEarned || 0) + (item.subjEarned || 0)) * 2) / 2;
            const maxM = item.totalMax != null ? item.totalMax : Math.max(1, (item.mcqMax || 0) + (item.subjMax || 0));
            const dur = item.durationSec ? fn.formatDurationShortPortal(item.durationSec) : "—";
            const capStats = computeEntryCapStatsPortal(item);
            const sw = item.focusSwitches || 0;
            const intTxt = sw === 0 && !item.autoSubmittedByProctor ? item.wasOffline ? fn.t("🔒 Verified Offline · 0 Switches", "🔒 ऑफ़लाइन सत्यापित · 0 स्विच") : fn.t("🔒 Verified · 0 Switches", "🔒 सत्यापित · 0 स्विच") : item.autoSubmittedByProctor ? `🚨 Auto-Submitted (${sw}/3)` : `⚠️ ${sw} Switches`;
            const intCls = sw === 0 && !item.autoSubmittedByProctor ? "verified" : item.autoSubmittedByProctor ? "danger" : "warn";
            const poolNote = capStats.poolTotal > capStats.capTotal ? ` (${capStats.attemptedItems}/${capStats.capTotal})` : "";
            return _sharedRenderHistoryAttemptCardHtml({
              id: item.id,
              title: item.title,
              subjectHindi: item.subjectHindi,
              modeLabel: item.modeLabel || "",
              timestampText: formatHistTimePortal(item),
              durationText: dur,
              percentage: item.percentage || 0,
              scoreText: `${fn.formatHalfMarkPortal(earned)}/${maxM}`,
              tierClass: tier.cls,
              tierLabel: tier.label,
              correctCount: capStats.cC,
              wrongCount: capStats.wC,
              leftCount: capStats.capLeft,
              poolNote,
              integrityText: intTxt,
              integrityClass: intCls,
              correctLabel: fn.t("Correct", "सही"),
              wrongLabel: fn.t("Wrong", "गलत"),
              leftLabel: fn.t("Left", "शेष"),
              reviewLabel: fn.t("Review Solutions", "उत्तर समीक्षा"),
              retryLabel: fn.t("Retry Mistakes", "गलत दोहराएँ"),
              exportPdfLabel: fn.t("Export PDF", "PDF एक्सपोर्ट"),
              attrPrefix: "pth"
            });
          }).join("") + `</div>`}
        `;
        } else {
          const totalT = allHist.length;
          const overallAcc = totalT ? Math.round(allHist.reduce((s, h) => s + (h.accuracyPct != null ? h.accuracyPct : h.percentage || 0), 0) / totalT) : 0;
          const bestSc = totalT ? Math.max.apply(null, allHist.map((h) => h.percentage || 0)) : 0;
          let totSec = 0, totQ = 0, cAll = 0, wAll = 0, skAll = 0, mcqT = 0, mcqQ = 0, subT = 0, subQ = 0;
          allHist.forEach((h) => {
            const cs = computeEntryCapStatsPortal(h);
            totSec += h.durationSec || 0;
            totQ += Math.max(0, cs.attemptedItems || cs.capTotal || 0);
            cAll += cs.cC;
            wAll += cs.wC;
            skAll += cs.capLeft;
            if (h.sectionTimeSec) {
              mcqT += h.sectionTimeSec.A || 0;
              mcqQ += cs.mcqAttempted;
              subT += (h.sectionTimeSec.B || 0) + (h.sectionTimeSec.C || 0);
              const snapSubjAtt = h.reviewSnapshot ? Object.values(h.reviewSnapshot.shortDrafts || {}).filter((v) => String(v || "").trim().length > 0).length + Object.values(h.reviewSnapshot.longDrafts || {}).filter((v) => String(v || "").trim().length > 0).length : Math.round((h.shortMax || 0) / 2) + Math.round((h.longMax || 0) / 5);
              subQ += Math.max(0, snapSubjAtt);
            }
          });
          const avgQ = totQ > 0 && totSec > 0 ? Math.round(totSec / totQ) : 0;
          const avgMcq = mcqQ > 0 && mcqT > 0 ? Math.round(mcqT / mcqQ) : 0;
          const avgSub = subQ > 0 && subT > 0 ? Math.round(subT / subQ) : 0;
          const dTot = Math.max(1, cAll + wAll + skAll);
          const pOk = Math.round(cAll / dTot * 100), pBad = Math.round(wAll / dTot * 100), pSk = Math.max(0, 100 - pOk - pBad);
          const subRows = subs.map((s) => {
            const items = allHist.filter((h) => h.subjectId === s.id);
            const st = (state.analytics.subjectStats || {})[s.id];
            const att = items.length || (st ? st.attempts : 0);
            const avg = items.length ? Math.round(items.reduce((a, b) => a + (b.percentage || 0), 0) / items.length) : Math.round(st ? st.avgPct : 0);
            return { sub: s, att, avg };
          }).filter((r2) => r2.att > 0).sort((a, b) => b.avg - a.avg);
          const weakRows = Object.values(state.analytics.chapterStats || {}).filter((st) => st.total > 0 && fn.isSubjectEnabled(st.subjectId)).map((st) => Object.assign({}, st, { pct: Math.round(st.correct / Math.max(1, st.total) * 100) })).sort((a, b) => a.pct - b.pct).slice(0, 6);
          bodyHtml = `
          ${_sharedRenderExamKpiGridHtml([
            { label: fn.t("Tests Taken", "कुल टेस्ट"), value: String(totalT) },
            { label: fn.t("Accuracy", "सटीकता"), value: `${overallAcc}%` },
            { label: fn.t("Avg Time/Q", "औसत समय"), value: avgQ > 0 ? avgQ + "s" : "—" },
            { label: fn.t("Best Score", "सर्वोच्च"), value: `${bestSc}%` }
          ], "history")}
          <section class="th-section-card">
            <div class="th-sec-head"><strong>📈 ${fn.t("Score Trend (Recent Tests)", "स्कोर ट्रेंड")}</strong><span style="font-size:11.6px;color:var(--muted);">${fn.t("Target: 80%+", "लक्ष्य: 80%+")}</span></div>
            ${totalT > 0 ? renderScoreTrendSvgPortal(allHist) : `<div style="font-size:12.4px;color:var(--muted);">${fn.t("Complete your first test to see your score progression.", "स्कोर ट्रेंड देखने के लिए पहला टेस्ट दें।")}</div>`}
          </section>
          <div class="th-analytics-cols">
            <section class="th-section-card">
              <div class="th-sec-head"><strong>📚 ${fn.t("Subject Accuracy", "विषय-वार सटीकता")}</strong></div>
              ${subRows.length ? subRows.map((r2) => {
            const tm = scoreTierPortal(r2.avg);
            return `<div><div class="th-mastery-head"><strong>${fn.esc(r2.sub.nameHindi)} (${fn.esc(r2.sub.nameEnglish)})</strong><span>${r2.avg}% · ${r2.att} ${fn.t("tests", "टेस्ट")}</span></div><div class="th-bar-track"><div class="th-bar-fill ${tm.cls}" style="width:${r2.avg}%;"></div></div></div>`;
          }).join("") : `<div style="font-size:12.4px;color:var(--muted);">${fn.t("Subject accuracy bars appear once you complete a test.", "टेस्ट पूरा करने पर विषय-वार प्रगति दिखेगी।")}</div>`}
            </section>
            <section class="th-section-card">
              <div class="th-sec-head"><strong>⚡ ${fn.t("Time & Error Breakdown", "समय व त्रुटि विश्लेषण")}</strong></div>
              <div class="th-ratio-bar"><div class="th-ratio-seg ok" style="width:${pOk}%;"></div><div class="th-ratio-seg bad" style="width:${pBad}%;"></div><div class="th-ratio-seg skip" style="width:${pSk}%;"></div></div>
              <div style="display:flex;flex-wrap:wrap;gap:8px 12px;font-size:11.8px;font-weight:700;">
                <span style="color:#059669;">● ${fn.t("Correct", "सही")}: ${cAll} (${pOk}%)</span>
                <span style="color:#dc2626;">● ${fn.t("Incorrect", "गलत")}: ${wAll} (${pBad}%)</span>
                <span style="color:var(--muted);">● ${fn.t("Skipped", "छोड़े")}: ${skAll} (${pSk}%)</span>
              </div>
              <div class="th-speed-row">
                <div class="th-speed-box"><span>${fn.t("Avg Time / MCQ", "औसत / MCQ")}</span><strong>${avgMcq > 0 ? avgMcq + "s" : "—"}</strong></div>
                <div class="th-speed-box"><span>${fn.t("Avg Time / Subj", "औसत / दीर्घ")}</span><strong>${avgSub > 0 ? fn.formatDurationShortPortal(avgSub) : "—"}</strong></div>
              </div>
            </section>
          </div>
          <section class="th-section-card">
            <div class="th-sec-head">
              <strong>🎯 ${fn.t("Weak Chapters Radar", "कमज़ोर अध्याय रडार")}</strong>
              ${weakRows.length ? `<button type="button" class="btn btn-primary btn-sm" id="btnPortalPracticeWeak" style="min-height:40px;">⚡ ${fn.t("Practice Weak Chapters", "कमज़ोर अध्याय अभ्यास करें")}</button>` : ""}
            </div>
            ${weakRows.length ? weakRows.map((w) => `<div><div class="th-mastery-head"><span>${fn.esc(w.subjectHindi)} · Ch ${w.chapterId}: ${fn.esc(w.chapterTitle)}</span><strong>${w.pct}% (${w.correct}/${w.total})</strong></div><div class="th-bar-track"><div class="th-bar-fill ${w.pct < 50 ? "low" : w.pct < 75 ? "mid" : "high"}" style="width:${w.pct}%;"></div></div></div>`).join("") : `<div style="font-size:12.4px;color:var(--muted);">${fn.t("Complete tests to surface weak chapters for 1-tap practice.", "कमज़ोर अध्यायों की पहचान के लिए टेस्ट दें।")}</div>`}
          </section>
        `;
        }
        html += `
        <div class="th-fullscreen-page" id="portalHistFullscreenPage" role="region" aria-label="${fn.t("Test History & Analytics", "टेस्ट इतिहास व विश्लेषण")}">
          <header class="th-fs-header">
            <div class="th-fs-header-inner">
              <div class="th-fs-top-row">
                <button type="button" class="th-fs-back-btn" id="btnPortalCloseHist"><span aria-hidden="true">‹</span><span>${fn.t("Back", "वापस")}</span></button>
                <div class="th-fs-title-wrap">
                  <h1 class="th-fs-title">📊 ${fn.t("Test History & Analytics", "टेस्ट इतिहास व विश्लेषण")}</h1>
                  <div class="th-fs-sub">${allHist.length} ${fn.t("Completed Tests · Offline Saved", "पूर्ण टेस्ट · ऑफ़लाइन सहेजे गए")}</div>
                </div>
              </div>
              ${!reviewing ? `<div class="th-tab-bar" role="tablist">
                <button type="button" class="th-tab-btn ${state.testHistoryTabPortal === "history" ? "active" : ""}" data-pth-tab="history">📋 ${fn.t("Attempt History", "टेस्ट इतिहास")} (${allHist.length})</button>
                <button type="button" class="th-tab-btn ${state.testHistoryTabPortal === "analytics" ? "active" : ""}" data-pth-tab="analytics">📈 ${fn.t("Performance Analytics", "प्रदर्शन विश्लेषण")}</button>
              </div>` : ""}
            </div>
          </header>
          <div class="th-fs-scroll">
            <div class="th-fs-container">${bodyHtml}</div>
          </div>
        </div>
      `;
      }
      html += renderTeamTestModalHtml();
      host.innerHTML = html;
      const closePre = function() {
        state.pendingExamPortal = null;
        state.pendingSprintPortal = null;
        state.examOfflineHelpPortal = false;
        if (!state.activeTest && !state.qrSprint && state.examLockEnteredPortal) {
          exitExamLockPortal();
        }
        renderPortalFeatureOverlays();
        if (state.directExamActivePortal && !state.activeTest) {
          state.directExamActivePortal = false;
          if (window.AndroidBridge && typeof window.AndroidBridge.returnToDashboardFromDirectTest === "function") {
            window.AndroidBridge.returnToDashboardFromDirectTest();
          }
        }
      };
      const elClosePre = document.getElementById("btnPortalClosePreExam");
      if (elClosePre) elClosePre.onclick = closePre;
      const elPreBg = document.getElementById("portalPreExamBackdrop");
      if (elPreBg) elPreBg.onclick = function(e) {
        if (e.target === elPreBg) closePre();
      };
      const elRecheck = document.getElementById("btnPortalRecheckNet");
      if (elRecheck) elRecheck.onclick = function() {
        state.examEnvPortal = readExamEnvPortal();
        renderPortalFeatureOverlays();
      };
      const elTileOffline = document.getElementById("btnPortalTileOffline");
      if (elTileOffline) elTileOffline.onclick = function() {
        if (state.examEnvPortal.isOnline) {
          if (window.AndroidBridge && typeof window.AndroidBridge.openInternetConnectivityPanel === "function") {
            window.AndroidBridge.openInternetConnectivityPanel();
            return;
          }
          if (window.AndroidBridge && typeof window.AndroidBridge.openAirplaneModeSettings === "function") {
            window.AndroidBridge.openAirplaneModeSettings();
            return;
          }
          state.examOfflineHelpPortal = !state.examOfflineHelpPortal;
        } else {
          state.examOfflineHelpPortal = false;
        }
        state.examEnvPortal = readExamEnvPortal();
        renderPortalFeatureOverlays();
      };
      const elTileDnd = document.getElementById("btnPortalTileDnd");
      if (elTileDnd) elTileDnd.onclick = function() {
        if (state.examEnvPortal.isNativeAndroid) {
          if (!state.examEnvPortal.dndActive && (!state.examEnvPortal.dndGranted || !state.examLockDndPortal)) {
            state.examLockDndPortal = true;
            if (window.AndroidBridge && typeof window.AndroidBridge.enableDndNow === "function") {
              window.AndroidBridge.enableDndNow();
              state.examEnvPortal = readExamEnvPortal();
              renderPortalFeatureOverlays();
              return;
            }
            if (window.AndroidBridge && typeof window.AndroidBridge.openDndPermissionSettings === "function") {
              window.AndroidBridge.openDndPermissionSettings();
              return;
            }
          } else {
            state.examLockDndPortal = !state.examLockDndPortal;
          }
        } else {
          state.examLockDndPortal = !state.examLockDndPortal;
        }
        renderPortalFeatureOverlays();
      };
      const elTilePin = document.getElementById("btnPortalTilePin");
      if (elTilePin) elTilePin.onclick = function() {
        state.examLockPinningPortal = !state.examLockPinningPortal;
        if (window.AndroidBridge && typeof window.AndroidBridge.enterExamLockMode === "function") {
          try {
            if (state.examLockPinningPortal) {
              window.AndroidBridge.enterExamLockMode(true, Boolean(state.examLockDndPortal));
              state.examLockEnteredPortal = true;
            } else if (state.examEnvPortal.screenPinned && typeof window.AndroidBridge.exitExamLockMode === "function") {
              window.AndroidBridge.exitExamLockMode();
              state.examLockEnteredPortal = false;
            }
          } catch (_e) {
          }
          state.examEnvPortal = readExamEnvPortal();
        }
        renderPortalFeatureOverlays();
      };
      const elTileImm = document.getElementById("btnPortalTileImmersive");
      if (elTileImm) elTileImm.onclick = function() {
        state.examLockImmersivePortal = !state.examLockImmersivePortal;
        if (window.AndroidBridge && typeof window.AndroidBridge.enterExamLockMode === "function") {
          try {
            if (state.examLockImmersivePortal) {
              window.AndroidBridge.enterExamLockMode(Boolean(state.examLockPinningPortal), Boolean(state.examLockDndPortal));
              state.examLockEnteredPortal = true;
            } else if (state.examEnvPortal.fullscreenActive && typeof window.AndroidBridge.exitExamLockMode === "function") {
              window.AndroidBridge.exitExamLockMode();
              state.examLockEnteredPortal = false;
            }
          } catch (_e) {
          }
          state.examEnvPortal = readExamEnvPortal();
        } else {
          try {
            if (state.examLockImmersivePortal && document.documentElement && document.documentElement.requestFullscreen && !document.fullscreenElement) {
              document.documentElement.requestFullscreen().then(function() {
                state.examEnvPortal = readExamEnvPortal();
                renderPortalFeatureOverlays();
              }).catch(function() {
              });
            } else if (!state.examLockImmersivePortal && document.fullscreenElement && document.exitFullscreen) {
              document.exitFullscreen().then(function() {
                state.examEnvPortal = readExamEnvPortal();
                renderPortalFeatureOverlays();
              }).catch(function() {
              });
            }
          } catch (_e) {
          }
        }
        renderPortalFeatureOverlays();
      };
      const elStartLocked = document.getElementById("btnPortalStartLocked");
      const elStartNoLock = document.getElementById("btnPortalStartWithoutLock");
      const elAck = document.getElementById("chkPortalPreExamAck");
      if (elAck) elAck.onchange = function() {
        state.examInstructionsAckPortal = Boolean(this.checked);
        const row = this.closest(".precheck-ack-row");
        if (row) row.classList.toggle("is-checked", state.examInstructionsAckPortal);
        if (elStartLocked) elStartLocked.disabled = !state.examInstructionsAckPortal;
        if (elStartNoLock) elStartNoLock.disabled = !state.examInstructionsAckPortal;
      };
      if (elStartLocked) elStartLocked.onclick = function() {
        if (!state.examInstructionsAckPortal) return;
        confirmLaunchPendingExamPortal(true);
      };
      if (elStartNoLock) elStartNoLock.onclick = function() {
        if (!state.examInstructionsAckPortal) return;
        confirmLaunchPendingExamPortal(false);
      };
      const closeHist = function() {
        state.testHistoryHubOpenPortal = false;
        state.reviewingHistoryIdPortal = null;
        renderPortalFeatureOverlays();
      };
      const elCloseH = document.getElementById("btnPortalCloseHist");
      if (elCloseH) elCloseH.onclick = closeHist;
      host.querySelectorAll("[data-pth-tab]").forEach((b) => {
        b.onclick = function() {
          state.testHistoryTabPortal = this.getAttribute("data-pth-tab") || "history";
          state.reviewingHistoryIdPortal = null;
          renderPortalFeatureOverlays();
        };
      });
      host.querySelectorAll("[data-pth-sub]").forEach((b) => {
        b.onclick = function() {
          state.testHistorySubFilterPortal = this.getAttribute("data-pth-sub") || "all";
          renderPortalFeatureOverlays();
        };
      });
      host.querySelectorAll("[data-pth-sort]").forEach((b) => {
        b.onclick = function() {
          state.testHistorySortPortal = this.getAttribute("data-pth-sort") || "latest";
          renderPortalFeatureOverlays();
        };
      });
      host.querySelectorAll("[data-pth-review]").forEach((b) => {
        b.onclick = function() {
          state.reviewingHistoryIdPortal = this.getAttribute("data-pth-review");
          state.historyReviewFilterPortal = "all";
          renderPortalFeatureOverlays();
        };
      });
      host.querySelectorAll("[data-pth-rev-f]").forEach((b) => {
        b.onclick = function() {
          state.historyReviewFilterPortal = this.getAttribute("data-pth-rev-f") || "all";
          renderPortalFeatureOverlays();
        };
      });
      const elBackL = document.getElementById("btnPortalBackHistList");
      if (elBackL) elBackL.onclick = function() {
        state.reviewingHistoryIdPortal = null;
        renderPortalFeatureOverlays();
      };
      host.querySelectorAll("[data-pth-retry]").forEach((b) => {
        b.onclick = function() {
          retryWrongQuestionsPortal(this.getAttribute("data-pth-retry"));
        };
      });
      host.querySelectorAll("[data-pth-pdf]").forEach((b) => {
        b.onclick = function() {
          exportHistoryScorecardPdfPortal(this.getAttribute("data-pth-pdf"));
        };
      });
      const elPracWeak = document.getElementById("btnPortalPracticeWeak");
      if (elPracWeak) elPracWeak.onclick = practiceWeakChaptersPortal;
      bindTeamTestModalEvents(host);
    }
    const api = {
      stopTimer,
      startTimer,
      stopTeamTestTimers,
      openTeamTestModal,
      closeTeamTestModal,
      formatTime,
      readExamEnvPortal,
      enterExamLockPortal,
      exitExamLockPortal,
      recordExamFocusViolationPortal,
      ensurePortalOverlayRoot,
      requestLaunchExamPortal,
      requestLaunchSprintPortal,
      confirmLaunchPendingExamPortal,
      scoreTierPortal,
      formatHistTimePortal,
      renderScoreTrendSvgPortal,
      retryWrongQuestionsPortal,
      practiceWeakChaptersPortal,
      computeEntryCapStatsPortal,
      exportHistoryScorecardPdfPortal,
      renderPortalFeatureOverlays
    };
    ctx.registerFn(api);
    return api;
  }
