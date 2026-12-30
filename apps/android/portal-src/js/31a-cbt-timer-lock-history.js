  function createCbtTimerLockAndHistory(ctx) {
    const { state, fn } = ctx;
    const {
      stopTimer,
      formatTime,
      readExamEnvPortal,
      exitExamLockPortal
    } = fn;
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
      fn.renderPortalFeatureOverlays();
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
      fn.renderPortalFeatureOverlays();
    }
    function confirmLaunchPendingExamPortal(withLock) {
      const useLock = withLock !== false;
      const env = readExamEnvPortal();
      state.examEnvPortal = env;
      if (state.pendingSprintPortal) {
        const spReq = state.pendingSprintPortal;
        state.pendingSprintPortal = null;
        state.examOfflineHelpPortal = false;
        fn.renderPortalFeatureOverlays();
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
      fn.renderPortalFeatureOverlays();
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
    const api = {
      startTimer,
      enterExamLockPortal,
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
      exportHistoryScorecardPdfPortal
    };
    ctx.registerFn(api);
    return api;
  }
