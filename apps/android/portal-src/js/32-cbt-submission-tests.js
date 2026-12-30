  function createCbtSubmissionTestsAndEvents(ctx) {
    const { shared, state, fn } = ctx;
    const {
      resolveActiveExamYear: _sharedResolveActiveExamYear,
      renderTeamTestHubHtml: _sharedRenderTeamTestHubHtml,
      renderAnalysisDashboardHtml: _sharedRenderAnalysisDashboardHtml,
      loadAttempts: _sharedLoadAttempts
    } = shared;
    function startCatalogSetById(setId) {
      const catalog = fn.getPracticeSetsCatalog();
      const item = catalog.find((x) => x.id === setId);
      if (!item) {
        fn.showActionError(catalog.length ? "The selected practice set is unavailable." : "No practice sets are available.");
        return;
      }
      if (item.sourceType === "model") {
        item.paperRef = fn.loadModelPaper(item.id);
        if (!item.paperRef) {
          fn.showActionError("The selected model paper could not be loaded.");
          return;
        }
      }
      const sess = fn.buildSessionFromCatalogItem(item, state.launchPracticeMode);
      if (!sess || !(sess.mcqs.length + sess.shortQuestions.length + sess.longQuestions.length)) {
        fn.showActionError("This set has no questions available yet.");
        return;
      }
      sess.modeLabel = item.categoryLabel || "BSEB Model Set";
      fn.requestLaunchExamPortal(sess);
    }
    function evaluateSingleSubjectivePortal(kind, idx, useEnSubj, autoRouteWeak) {
      if (!state.activeTest) return null;
      const q2 = kind === "short" ? state.activeTest.shortQuestions[idx] : state.activeTest.longQuestions[idx];
      if (!q2) return null;
      const maxMarks = kind === "short" ? 2 : 5;
      const cbId = `${kind}_${idx}`;
      const draft = String(((kind === "short" ? state.activeTest.shortDrafts : state.activeTest.longDrafts) || {})[idx] || "").trim();
      const hasPhoto = Boolean(state.webOcrPreviews[cbId]);
      const pts = fn.subjPointsList(q2, useEnSubj);
      const qText = fn.subjQuestionText(q2, useEnSubj);
      const g = fn.autoGradeSubjectivePortal(draft, pts, maxMarks, qText);
      if (!draft && hasPhoto) {
        g.score = Math.min(maxMarks, 0.5);
        g.percentage = Math.round(g.score / maxMarks * 100);
        g.feedback = fn.t(
          "Handwritten answer photo submitted (no OCR text extracted — base attempt credit awarded; verify against NCERT marking points).",
          "हस्तलिखित उत्तर फ़ोटो सबमिट हुई (OCR टेक्स्ट नहीं निकला — आधार अंक दिए गए; NCERT अंकन बिंदुओं से मिलान करें)।"
        );
      }
      const cid = q2.chapterId || 1;
      const subTopic = fn.resolveQuestionSubTopicPortal(state.activeTest.subjectId, cid, `${q2.question || ""} ${q2.questionEn || ""}`, useEnSubj);
      let smallAiActive = false;
      try {
        if (window.AndroidBridge && typeof window.AndroidBridge.getOfflineAiModelStatus === "function") {
          const st = JSON.parse(window.AndroidBridge.getOfflineAiModelStatus() || "{}");
          smallAiActive = Boolean(st && (st.state === "SMALL_MODEL_ACTIVE" || st.smallModelReady));
        }
      } catch (_e) {
      }
      const engineLabel = smallAiActive ? "On-Device AI Tutor" : "Offline NCERT Rubric";
      const scoresMap = kind === "short" ? state.activeTest.shortScores : state.activeTest.longScores;
      const revMap = kind === "short" ? state.activeTest.shortRevealed : state.activeTest.longRevealed;
      const cap = kind === "short" ? state.activeTest.shortChoiceCap : state.activeTest.longChoiceCap;
      const attempted = draft.length > 0 || hasPhoto;
      if (attempted && (state.activeTest.submitted || scoresMap[idx] !== void 0 || Object.keys(scoresMap || {}).length < cap)) {
        scoresMap[idx] = g.score;
      }
      revMap[idx] = true;
      const effScore = typeof scoresMap[idx] === "number" ? scoresMap[idx] : g.score;
      const effPct = Math.round(effScore / maxMarks * 100);
      const weakTagged = attempted && effPct < 60;
      state.autoGradeDetails[cbId] = Object.assign({}, g, {
        score: effScore,
        percentage: effPct,
        engine: engineLabel,
        subTopicLabel: subTopic.subTopicLabel,
        weakTagged
      });
      state.autoGradeFeedback[cbId] = `[${engineLabel}] ${fn.formatHalfMarkPortal(effScore)}/${maxMarks} (${effPct}%) · ${g.feedback}`;
      if (autoRouteWeak && attempted) {
        const subjMistakeId = `subj_${kind}_${state.activeTest.subjectId}_${cid}_${fn.hashStr(String(q2.question || "").slice(0, 80))}`;
        if (effPct < 60) {
          fn.recordTopicAttempt(state.activeTest.subjectId, cid, subTopic.subTopicLabel, false, Object.assign({}, subTopic, { lastSource: kind }));
          fn.recordSubjectiveMistakePortal(state.activeTest.subjectId, cid, q2, kind, Object.assign({}, g, { score: effScore, percentage: effPct }), subTopic);
        } else {
          fn.recordTopicAttempt(state.activeTest.subjectId, cid, subTopic.subTopicLabel, true, Object.assign({}, subTopic, { lastSource: kind }));
          fn.clearMistakeById(subjMistakeId);
        }
      }
      if (smallAiActive && draft.length > 0 && window.AndroidBridge && typeof window.AndroidBridge.evaluateSubjectiveAnswer === "function") {
        try {
          window.AndroidBridge.evaluateSubjectiveAnswer(cbId, qText, draft, JSON.stringify(pts), maxMarks);
        } catch (_e) {
        }
      }
      return { graded: Object.assign({}, g, { score: effScore, percentage: effPct }), subTopic, weakTagged };
    }
    function recalculateSubmittedSummaryPortal() {
      if (!state.activeTest || !state.activeTest.submitted || !state.activeTest.resultSummary) return;
      const shortCap = state.activeTest.shortChoiceCap || state.activeTest.shortQuestions.length;
      const longCap = state.activeTest.longChoiceCap || state.activeTest.longQuestions.length;
      const shortEval = fn.evaluateBsebChoicePortal(state.activeTest.shortScores || {}, shortCap);
      const longEval = fn.evaluateBsebChoicePortal(state.activeTest.longScores || {}, longCap);
      let shortEarned = 0;
      shortEval.countedSet.forEach((idx) => {
        shortEarned += Number(state.activeTest.shortScores[idx] || 0);
      });
      let longEarned = 0;
      longEval.countedSet.forEach((idx) => {
        longEarned += Number(state.activeTest.longScores[idx] || 0);
      });
      const rs = state.activeTest.resultSummary;
      rs.shortEarned = Math.round(shortEarned * 2) / 2;
      rs.longEarned = Math.round(longEarned * 2) / 2;
      rs.totalEarned = Math.round((rs.mcqEarned + rs.shortEarned + rs.longEarned) * 2) / 2;
      rs.percentage = Math.round(rs.totalEarned / Math.max(1, rs.totalMax) * 100);
      const attemptedMax = (rs.mcqAttempted || 0) + shortEval.countedSet.size * 2 + longEval.countedSet.size * 5;
      rs.accuracyPct = attemptedMax > 0 ? Math.min(100, Math.round(rs.totalEarned / attemptedMax * 100)) : 0;
    }
    function renderPortalAutoGradeCard(cbId) {
      const det = state.autoGradeDetails[cbId];
      if (!det) {
        return state.autoGradeFeedback[cbId] ? `<div class="auto-grade-feedback" style="direction:ltr;">✨ ${fn.esc(state.autoGradeFeedback[cbId])}</div>` : "";
      }
      const pct = det.percentage;
      const tone = pct >= 80 ? "var(--ok)" : pct >= 60 ? "var(--brand-dark)" : "var(--danger)";
      const dims = det.breakdown || {};
      return `
      <div class="rubric-eval-card" style="direction:ltr;">
        <div class="rubric-eval-head">
          <span style="font-weight:900;color:${tone};">✨ ${fn.t("AI Graded", "AI मूल्यांकन")}: ${fn.formatHalfMarkPortal(det.score)}/${det.maxMarks} (${pct}%)</span>
          <span class="rubric-engine-tag">${fn.esc(det.engine || "Offline NCERT Rubric")}</span>
          ${det.weakTagged ? `<span class="rubric-weak-tag">⚠ ${fn.t("Weak Topic (<60%) · Added to Mistake Book", "कमज़ोर टॉपिक (<60%) · मिस्टेक बुक में जुड़ा")}</span>` : ""}
        </div>
        <div class="rubric-eval-sub">${fn.esc(det.feedback || "")}${det.subTopicLabel ? " · 🎯 " + fn.esc(det.subTopicLabel) : ""}</div>
        <div class="rubric-dim-row">
          <span class="rubric-dim-chip ${dims.concepts ? "hit" : ""}">${dims.concepts ? "✓" : "○"} ${fn.t("Key Concepts", "मुख्य अवधारणा")}</span>
          <span class="rubric-dim-chip ${dims.definitions ? "hit" : ""}">${dims.definitions ? "✓" : "○"} ${fn.t("Definitions", "परिभाषा")}</span>
          <span class="rubric-dim-chip ${dims.equationsUnits ? "hit" : ""}">${dims.equationsUnits ? "✓" : "○"} ${fn.t("Equations/Units", "सूत्र/मात्रक")}</span>
          <span class="rubric-dim-chip ${dims.diagramsExamples ? "hit" : ""}">${dims.diagramsExamples ? "✓" : "○"} ${fn.t("Diagrams/Examples", "आरेख/उदाहरण")}</span>
        </div>
        ${Array.isArray(det.missedPoints) && det.missedPoints.length ? `<div class="rubric-missed-box"><div class="rubric-missed-title">✗ ${fn.t("Missed NCERT Marking Points:", "छूटे हुए NCERT अंकन बिंदु:")}</div><ul>${det.missedPoints.slice(0, 4).map((mp) => `<li>${fn.escMath(mp)}</li>`).join("")}</ul></div>` : `<div style="font-size:11.4px;font-weight:700;color:var(--ok);margin-top:4px;">✓ ${fn.t("All key NCERT marking points covered!", "सभी प्रमुख NCERT अंकन बिंदु शामिल हैं!")}</div>`}
      </div>`;
    }
    function triggerPortalWebImageOcrFallback(cbId) {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = "image/*";
      input.setAttribute("capture", "environment");
      input.style.display = "none";
      document.body.appendChild(input);
      const cleanup = () => {
        try {
          input.remove();
        } catch (_e) {
        }
      };
      input.onchange = async function() {
        const file = input.files && input.files[0];
        cleanup();
        if (!file) return;
        const dataUrl = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
          reader.onerror = () => resolve("");
          reader.readAsDataURL(file);
        });
        if (dataUrl) state.webOcrPreviews[cbId] = dataUrl;
        let extracted = "";
        try {
          if (typeof window.TextDetector === "function" && typeof createImageBitmap === "function") {
            const bitmap = await createImageBitmap(file);
            const detector = new window.TextDetector();
            const blocks = await detector.detect(bitmap);
            extracted = (blocks || []).map((b) => String(b.rawValue || "").trim()).filter(Boolean).join("\n").trim();
            if (bitmap && bitmap.close) bitmap.close();
          }
        } catch (_e) {
          extracted = "";
        }
        if (state.activeTest && (cbId.indexOf("short_") === 0 || cbId.indexOf("long_") === 0)) {
          const kind = cbId.indexOf("short_") === 0 ? "short" : "long";
          const idx = Number(cbId.slice(kind === "short" ? 6 : 5));
          if (extracted) {
            const map = kind === "short" ? state.activeTest.shortDrafts : state.activeTest.longDrafts;
            map[idx] = map[idx] ? map[idx] + "\n" + extracted : extracted;
            state.cbtVoiceStatus = fn.t("✓ Photo scanned & text extracted. Will be auto-graded on Submit.", "✓ फ़ोटो स्कैन होकर टेक्स्ट जुड़ गया। सबमिट पर स्वतः मूल्यांकन होगा।");
          } else {
            state.cbtVoiceStatus = fn.t("✓ Handwritten answer photo attached. Will be evaluated after Submit.", "✓ हस्तलिखित उत्तर फ़ोटो संलग्न हो गई। सबमिट पर स्वतः मूल्यांकन होगा।");
          }
          if (state.activeTest.submitted) {
            const useEnSubj = state.cbtLangMode === "en" || state.cbtLangMode !== "hi" && fn.useEnglishFor(state.activeTest.subjectId);
            evaluateSingleSubjectivePortal(kind, idx, useEnSubj, false);
            recalculateSubmittedSummaryPortal();
          }
          state.analytics.resumableTest = state.activeTest;
          fn.persistAnalytics();
          fn.renderLiveCbt();
        }
      };
      input.click();
    }
    function submitActiveTest() {
      if (!state.activeTest || state.activeTest.submitted) return;
      fn.stopTimer();
      fn.stopCbtVoiceDictationPortal(true);
      state.cbtPaletteOpen = false;
      state.cbtSubmitConfirmOpen = false;
      state.cbtReviewFilter = "all";
      state.cbtChoiceNotice = "";
      fn.ensureCbtMetaPortal(state.activeTest);
      state.activeTest.submitted = true;
      fn.syncNativeExamModePortal(false);
      const useEnSubj = state.cbtLangMode === "en" || state.cbtLangMode !== "hi" && fn.useEnglishFor(state.activeTest.subjectId);
      const mcqCap = state.activeTest.mcqChoiceCap || state.activeTest.mcqs.length;
      const mcqEval = fn.evaluateBsebChoicePortal(state.activeTest.mcqAnswers, mcqCap);
      let mcqCorrect = 0;
      let mcqWrong = 0;
      let mcqUnattempted = 0;
      let mistakesAddedCount = 0;
      const chapterDelta = {};
      const weakSubTopics = [];
      const seenWeakKeys = /* @__PURE__ */ new Set();
      const pushWeakSubTopic = (cid, subTopic, source, scoreText) => {
        const wk = `${cid}::${subTopic.subTopicCode}::${source}`;
        if (seenWeakKeys.has(wk)) return;
        seenWeakKeys.add(wk);
        weakSubTopics.push({
          subjectId: state.activeTest.subjectId,
          chapterId: cid,
          unitLabel: subTopic.unitLabel || "",
          subTopicCode: subTopic.subTopicCode || "",
          subTopicLabel: subTopic.subTopicLabel || "",
          source,
          scoreText
        });
      };
      const boardAttempts = [];
      state.activeTest.mcqs.forEach((m, idx) => {
        const picked = state.activeTest.mcqAnswers[idx];
        if (picked !== void 0 && picked !== null) {
          const isCounted = mcqEval.countedSet.has(idx);
          const ok = Number(picked) === Number(m.correctIndex);
          if (isCounted) {
            if (ok) mcqCorrect++;
            else mcqWrong++;
          }
          const cid = m.chapterId || 1;
          const subTopic = fn.resolveQuestionSubTopicPortal(state.activeTest.subjectId, cid, `${m.question || ""} ${m.questionEn || ""}`, useEnSubj);
          fn.recordTopicAttempt(state.activeTest.subjectId, cid, subTopic.subTopicLabel, ok, Object.assign({}, subTopic, { lastSource: "mcq" }));
          if (isCounted) {
            boardAttempts.push({
              id: "board-" + Date.now() + "-" + idx,
              ts: Date.now(),
              scope: "board",
              source: "boardtest",
              subject: state.activeTest.subjectHindi || state.activeTest.subjectId,
              subjectId: state.activeTest.subjectId,
              chapterId: cid,
              chapterTitle: m.chapterTitle || subTopic.chapterTitle || "Chapter " + cid,
              correct: ok,
              attempted: true,
              topic: subTopic.subTopicCode || subTopic.subTopicLabel || ""
            });
          }
          if (!ok) {
            fn.recordMistakeMcq(state.activeTest.subjectId, cid, m, subTopic);
            mistakesAddedCount++;
            pushWeakSubTopic(cid, subTopic, "mcq", "0/1 MCQ");
          } else {
            fn.clearMistakeById(`${state.activeTest.subjectId}_${cid}_${fn.hashStr(String(m.question || "").slice(0, 80))}`);
          }
          const chKey = `${state.activeTest.subjectId}_${cid}`;
          if (!chapterDelta[chKey]) {
            chapterDelta[chKey] = {
              subjectId: state.activeTest.subjectId,
              subjectHindi: state.activeTest.subjectHindi,
              chapterId: cid,
              chapterTitle: m.chapterTitle || subTopic.chapterTitle || "Chapter " + cid,
              correct: 0,
              total: 0
            };
          }
          chapterDelta[chKey].total += 1;
          if (ok) chapterDelta[chKey].correct += 1;
        } else {
          mcqUnattempted++;
        }
      });
      const shortCap = state.activeTest.shortChoiceCap || state.activeTest.shortQuestions.length;
      let shortAttemptedCount = 0;
      state.activeTest.shortQuestions.forEach((s, idx) => {
        const draft = String(state.activeTest.shortDrafts && state.activeTest.shortDrafts[idx] || "").trim();
        const hasPhoto = Boolean(state.webOcrPreviews[`short_${idx}`]);
        if (draft.length > 0 || hasPhoto) {
          shortAttemptedCount++;
          const res = evaluateSingleSubjectivePortal("short", idx, useEnSubj, true);
          if (res) {
            const cid = s.chapterId || 1;
            const chKey = `${state.activeTest.subjectId}_${cid}`;
            if (!chapterDelta[chKey]) {
              chapterDelta[chKey] = {
                subjectId: state.activeTest.subjectId,
                subjectHindi: state.activeTest.subjectHindi,
                chapterId: cid,
                chapterTitle: s.chapterTitle || res.subTopic.chapterTitle || "Chapter " + cid,
                correct: 0,
                total: 0
              };
            }
            chapterDelta[chKey].total += 1;
            if (res.graded.percentage >= 60) {
              chapterDelta[chKey].correct += 1;
            } else {
              mistakesAddedCount++;
              pushWeakSubTopic(cid, res.subTopic, "short", `${fn.formatHalfMarkPortal(res.graded.score)}/2 (${res.graded.percentage}%)`);
            }
          }
        }
      });
      const shortEval = fn.evaluateBsebChoicePortal(state.activeTest.shortScores, shortCap);
      let shortEarned = 0;
      shortEval.countedSet.forEach((idx) => {
        shortEarned += Number(state.activeTest.shortScores[idx] || 0);
      });
      shortEarned = Math.round(shortEarned * 2) / 2;
      const longCap = state.activeTest.longChoiceCap || state.activeTest.longQuestions.length;
      let longAttemptedCount = 0;
      state.activeTest.longQuestions.forEach((l, idx) => {
        const draft = String(state.activeTest.longDrafts && state.activeTest.longDrafts[idx] || "").trim();
        const hasPhoto = Boolean(state.webOcrPreviews[`long_${idx}`]);
        if (draft.length > 0 || hasPhoto) {
          longAttemptedCount++;
          const res = evaluateSingleSubjectivePortal("long", idx, useEnSubj, true);
          if (res) {
            const cid = l.chapterId || 1;
            const chKey = `${state.activeTest.subjectId}_${cid}`;
            if (!chapterDelta[chKey]) {
              chapterDelta[chKey] = {
                subjectId: state.activeTest.subjectId,
                subjectHindi: state.activeTest.subjectHindi,
                chapterId: cid,
                chapterTitle: l.chapterTitle || res.subTopic.chapterTitle || "Chapter " + cid,
                correct: 0,
                total: 0
              };
            }
            chapterDelta[chKey].total += 1;
            if (res.graded.percentage >= 60) {
              chapterDelta[chKey].correct += 1;
            } else {
              mistakesAddedCount++;
              pushWeakSubTopic(cid, res.subTopic, "long", `${fn.formatHalfMarkPortal(res.graded.score)}/5 (${res.graded.percentage}%)`);
            }
          }
        }
      });
      const longEval = fn.evaluateBsebChoicePortal(state.activeTest.longScores, longCap);
      let longEarned = 0;
      longEval.countedSet.forEach((idx) => {
        longEarned += Number(state.activeTest.longScores[idx] || 0);
      });
      longEarned = Math.round(longEarned * 2) / 2;
      fn.recordTodayStudyDatePortal();
      const dpTest = fn.getDailyProgressPortal();
      dpTest.testsDone = (dpTest.testsDone || 0) + 1;
      fn.persistQuickRev();
      const mcqMax = Math.min(mcqCap, state.activeTest.mcqs.length);
      const shortMax = Math.min(shortCap, state.activeTest.shortQuestions.length) * 2;
      const longMax = Math.min(longCap, state.activeTest.longQuestions.length) * 5;
      const totalEarned = Math.round((mcqCorrect + shortEarned + longEarned) * 2) / 2;
      const totalMax = Math.max(1, mcqMax + shortMax + longMax);
      const pct = Math.round(totalEarned / totalMax * 100);
      const attemptedMax = mcqEval.countedSet.size + shortEval.countedSet.size * 2 + longEval.countedSet.size * 5;
      const accuracyPct = attemptedMax > 0 ? Math.min(100, Math.round(totalEarned / attemptedMax * 100)) : 0;
      state.activeTest.resultSummary = {
        mcqEarned: mcqCorrect,
        mcqMax,
        mcqAttempted: mcqEval.attemptedCount,
        mcqCorrectCount: mcqCorrect,
        mcqWrongCount: mcqWrong,
        mcqUnattemptedCount: mcqUnattempted,
        mcqIgnoredExtra: mcqEval.excessCount,
        shortEarned,
        shortMax,
        shortAttemptedCount,
        shortIgnoredExtra: shortEval.excessCount,
        longEarned,
        longMax,
        longAttemptedCount,
        longIgnoredExtra: longEval.excessCount,
        totalEarned,
        totalMax,
        percentage: pct,
        accuracyPct,
        totalTimeSec: state.activeTest.elapsedSec || 0,
        sectionTimeSec: Object.assign({ A: 0, B: 0, C: 0 }, state.activeTest.sectionTimeSec || {}),
        chapterBreakdown: Object.values(chapterDelta),
        weakSubTopics,
        mistakesAddedCount,
        focusSwitches: state.activeTest.focusSwitches || 0,
        integrityVerified: (state.activeTest.focusSwitches || 0) === 0 && !state.activeTest.autoSubmittedByProctor,
        examLocked: Boolean(state.activeTest.examLocked),
        wasOffline: Boolean(state.activeTest.wasOffline),
        autoSubmittedByProctor: Boolean(state.activeTest.autoSubmittedByProctor)
      };
      const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
      if (state.analytics.lastPracticeDate !== today) {
        state.analytics.streakDays = (state.analytics.streakDays || 1) + 1;
        state.analytics.lastPracticeDate = today;
      }
      let subjStrongP = 0, subjWeakP = 0;
      shortEval.countedSet.forEach((idx) => {
        if (Number(state.activeTest.shortScores[idx] || 0) >= 1.2) subjStrongP++;
        else subjWeakP++;
      });
      longEval.countedSet.forEach((idx) => {
        if (Number(state.activeTest.longScores[idx] || 0) >= 3) subjStrongP++;
        else subjWeakP++;
      });
      const totQPortal = state.activeTest.mcqs.length + state.activeTest.shortQuestions.length + state.activeTest.longQuestions.length;
      const weakChHist = Object.values(chapterDelta).map((cb) => ({ subjectId: cb.subjectId, chapterId: cb.chapterId, chapterTitle: cb.chapterTitle, pct: Math.round(cb.correct / Math.max(1, cb.total) * 100) })).filter((c) => c.pct < 75).sort((a, b) => a.pct - b.pct);
      state.analytics.history = state.analytics.history || [];
      state.analytics.history.unshift({
        id: `${state.activeTest.id}-${Date.now()}`,
        title: state.activeTest.title,
        subjectId: state.activeTest.subjectId,
        subjectHindi: state.activeTest.subjectHindi,
        modeLabel: state.activeTest.modeLabel || (state.activeTest.durationMinutes > 0 ? "Timed CBT Exam" : "Practice Test"),
        practiceMode: state.activeTest.practiceMode || "timed",
        mcqEarned: mcqCorrect,
        mcqMax,
        shortEarned,
        shortMax,
        longEarned,
        longMax,
        subjEarned: Math.round((shortEarned + longEarned) * 2) / 2,
        subjMax: shortMax + longMax,
        totalEarned,
        totalMax,
        percentage: pct,
        accuracyPct,
        questionsAttempted: mcqEval.attemptedCount + shortEval.countedSet.size + longEval.countedSet.size,
        choiceCapTotal: (state.activeTest.mcqChoiceCap || mcqMax) + (state.activeTest.shortChoiceCap || Math.round(shortMax / 2)) + (state.activeTest.longChoiceCap || Math.round(longMax / 5)),
        correctCount: mcqCorrect + subjStrongP,
        wrongCount: mcqWrong + subjWeakP,
        unattemptedCount: Math.max(0, totQPortal - (mcqEval.attemptedCount + shortAttemptedCount + longAttemptedCount)),
        totalQuestions: totQPortal,
        durationSec: state.activeTest.elapsedSec || 0,
        sectionTimeSec: Object.assign({ A: 0, B: 0, C: 0 }, state.activeTest.sectionTimeSec || {}),
        date: today,
        timestampIso: (/* @__PURE__ */ new Date()).toISOString(),
        focusSwitches: state.activeTest.focusSwitches || 0,
        integrityVerified: (state.activeTest.focusSwitches || 0) === 0 && !state.activeTest.autoSubmittedByProctor,
        examLocked: Boolean(state.activeTest.examLocked),
        wasOffline: Boolean(state.activeTest.wasOffline),
        autoSubmittedByProctor: Boolean(state.activeTest.autoSubmittedByProctor),
        weakChapters: weakChHist,
        reviewSnapshot: {
          mcqs: state.activeTest.mcqs,
          shortQuestions: state.activeTest.shortQuestions,
          longQuestions: state.activeTest.longQuestions,
          mcqAnswers: Object.assign({}, state.activeTest.mcqAnswers),
          shortDrafts: Object.assign({}, state.activeTest.shortDrafts),
          longDrafts: Object.assign({}, state.activeTest.longDrafts),
          shortScores: Object.assign({}, state.activeTest.shortScores),
          longScores: Object.assign({}, state.activeTest.longScores),
          mcqChoiceCap: state.activeTest.mcqChoiceCap,
          shortChoiceCap: state.activeTest.shortChoiceCap,
          longChoiceCap: state.activeTest.longChoiceCap,
          autoGradeDetails: Object.assign({}, state.autoGradeDetails)
        }
      });
      state.analytics.history = state.analytics.history.slice(0, 80);
      state.analytics.subjectStats = state.analytics.subjectStats || {};
      const prevSub = state.analytics.subjectStats[state.activeTest.subjectId] || { attempts: 0, avgPct: 0 };
      const newAttempts = prevSub.attempts + 1;
      state.analytics.subjectStats[state.activeTest.subjectId] = {
        attempts: newAttempts,
        avgPct: (prevSub.avgPct * prevSub.attempts + pct) / newAttempts
      };
      state.analytics.chapterStats = state.analytics.chapterStats || {};
      Object.keys(chapterDelta).forEach((k) => {
        const d = chapterDelta[k];
        const prev = state.analytics.chapterStats[k] || {
          subjectId: d.subjectId,
          subjectHindi: d.subjectHindi,
          chapterId: d.chapterId,
          chapterTitle: d.chapterTitle,
          correct: 0,
          total: 0
        };
        prev.correct += d.correct;
        prev.total += d.total;
        state.analytics.chapterStats[k] = prev;
      });
      state.analytics.resumableTest = null;
      const submittedEventId = state.activeTest.eventId || state.portalActiveLiveEventId || "";
      const submittedModeTag = state.activeTest.modeTag || (submittedEventId ? "mega" : "practice");
      state.portalLastSubmittedEventId = submittedEventId;
      if (window.AndroidBridge && typeof window.AndroidBridge.submitLeaderboardResult === "function") {
        try {
          window.AndroidBridge.submitLeaderboardResult(JSON.stringify({
            subjectId: state.activeTest.subjectId,
            eventId: submittedEventId,
            modeTag: submittedModeTag,
            score: totalEarned,
            maxMarks: totalMax,
            accuracyPct: Math.max(0, Math.min(100, accuracyPct)),
            durationSec: Number(state.activeTest.elapsedSec || 0)
          }));
        } catch (_e) {
        }
      }
      state.portalActiveLiveEventId = "";
      fn.exitExamLockPortal();
      fn.persistAnalytics();
      fn.syncPortalStudyXp(true);
      fn.triggerCompletionPop(state.activeTest.autoSubmittedByProctor ? fn.t(`Auto-Submitted · ${pct}%`, `स्वतः सबमिट · ${pct}%`) : fn.t(`Exam Submitted · ${pct}%`, `परीक्षा सबमिट · ${pct}%`));
      renderTestsView();
    }
    function renderTestsView() {
      if (!fn.isPortalFeatureActive("practice_tests")) {
        fn.setPortalAppHtml(fn.renderPortalFeatureRestrictedHtml("practice_tests"));
        return;
      }
      if (state.activeTest) {
        fn.renderLiveCbt();
        return;
      }
      fn.syncNativeExamModePortal(false);
      fn.exitExamLockPortal();
      if (state.directExamActivePortal) {
        fn.setPortalAppHtml(`<div style="padding:36px 16px;text-align:center;color:var(--muted);font-weight:700;">⏳ ${fn.t("Preparing live exam...", "लाइव परीक्षा तैयार हो रही है...")}</div>`);
        return;
      }
      const subs = fn.loadSubjectsIndex();
      const catalog = fn.getPracticeSetsCatalog();
      if (!subs.length || !catalog.length) {
        fn.setPortalAppHtml('<div class="card">Practice sets are temporarily unavailable. Please try again later.</div>');
        return;
      }
      if (!state.testHubSubjectId || !fn.isSubjectEnabled(state.testHubSubjectId)) {
        const savedTotal = state.savedQuestions.filter((q2) => fn.isSubjectEnabled(q2.subjectId)).length;
        const showTeamTestCard = fn.isPortalFeatureActive("practice_tests") || fn.isPortalFeatureActive("exam_packs");
        let html2 = `
        <div class="subhdr-sticky">
          <div class="subhdr-title-wrap">
            <div class="subhdr-title">📝 ${fn.t("Tests & Exam Sets", "टेस्ट व परीक्षा सेट")}</div>
            <div class="subhdr-sub">${fn.t("Choose a subject to start", "शुरू करने के लिए विषय चुनें")}</div>
          </div>
        </div>
        ${showTeamTestCard ? `<button type="button" class="tt-entry-card" id="btnOpenTeamTestModal">
          <div class="tt-entry-left">
            <span class="tt-entry-ico" aria-hidden="true">👥</span>
            <div class="tt-entry-copy">
              <div class="tt-entry-title">${fn.t("Team Test", "Team Test")}</div>
              <div class="tt-entry-sub">${fn.t("Create a custom test or join with code", "कस्टम टेस्ट बनाएँ या कोड से जुड़ें")}</div>
            </div>
          </div>
          <span class="tt-entry-cta">${fn.t("Open", "खोलें")} →</span>
        </button>` : ""}
        <div class="test-sub-grid">
      `;
        subs.forEach((sub2) => {
          const isUr2 = fn.isUrduSubjectPortal(sub2.id);
          const bp2 = fn.getBoardBlueprint(sub2.id);
          const subSetsCount = catalog.filter((c) => c.subjectId === sub2.id).length;
          const subSavedCount = state.savedQuestions.filter((q2) => q2.subjectId === sub2.id).length;
          const prog2 = fn.getSubjectChapterProgress(sub2);
          const displayTitle = isUr2 ? fn.subjectShortLabel(sub2) : `${sub2.nameHindi} (${sub2.nameEnglish})`;
          html2 += `
          <button type="button" class="test-sub-card" data-open-test-sub="${fn.esc(sub2.id)}">
            <div class="test-sub-title">${fn.esc(displayTitle)}</div>
            <div class="test-sub-blueprint">${bp2.totalMarks} ${fn.t("Marks", "अंक")} · 3h 15m · ${bp2.mcqTotal}→${bp2.mcqCap} MCQ · ${bp2.shortTotal}→${bp2.shortCap} (2M) · ${bp2.longTotal}→${bp2.longCap} (5M)</div>
            <div class="test-sub-meta">${(sub2.units || []).length} ${fn.t("Units", "इकाइयाँ")} · ${(sub2.chapterSummaries || []).length} ${fn.t("Chapters", "अध्याय")} · ${subSetsCount} ${fn.t("Offline Sets", "ऑफ़लाइन सेट")}${subSavedCount ? ` · ★ ${subSavedCount} ${fn.t("Saved", "सहेजे")}` : ""}</div>
            <div class="sub-progress-wrap" aria-label="${prog2.completedCount} of ${prog2.totalChapters} chapters tested">
              <div class="sub-progress-head">
                <span>${fn.t("Chapter Progress", "अध्याय प्रगति")}: ${prog2.completedCount} / ${prog2.totalChapters} ${fn.t("Tested", "पूर्ण")}${prog2.avgAccuracy > 0 ? ` · ${prog2.avgAccuracy}% ${fn.t("Acc", "सटीकता")}` : ""}</span>
                <span class="sub-progress-pct">${prog2.pct}%</span>
              </div>
              <div class="sub-progress-track">
                <div class="sub-progress-fill ${prog2.pct >= 100 ? "complete" : ""}" style="width:${prog2.pct}%;"></div>
              </div>
            </div>
          </button>
        `;
        });
        html2 += "</div>";
        if (savedTotal > 0) {
          html2 += `
          <div class="card" style="margin-top:12px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
            <div>
              <div style="font-size:13.6px;font-weight:800;color:var(--ink);">★ ${fn.t("Saved Questions for Revision", "रिवीज़न के लिए सहेजे गए प्रश्न")} (${savedTotal})</div>
              <div style="font-size:11.6px;color:var(--muted);">${fn.t("Offline bookmarked MCQs, 2M & 5M questions from your tests", "आपके टेस्ट से ऑफ़लाइन सहेजे गए MCQ, 2M व 5M प्रश्न")}</div>
            </div>
            <button type="button" class="btn btn-primary btn-sm" id="btnPracticeAllSaved">▶ ${fn.t("Practice Saved", "सहेजे प्रश्नों का अभ्यास")}</button>
          </div>
        `;
        }
        fn.setPortalAppHtml(html2);
        bindArchiveEvents();
        return;
      }
      const sub = subs.find((s) => s.id === state.testHubSubjectId) || subs[0];
      const isUr = fn.isUrduSubjectPortal(sub.id);
      const useEn = fn.useEnglishFor(sub.id);
      const bp = fn.getBoardBlueprint(sub.id);
      const prog = fn.getSubjectChapterProgress(sub);
      const subCatalog = catalog.filter((c) => c.subjectId === sub.id);
      const subSaved = state.savedQuestions.filter((q2) => q2.subjectId === sub.id);
      const selectedChCount = state.testHubSelectedChapters.size;
      const testScopeBadges = fn.getSelectedTopicBadgesPortal(sub.id, state.testHubSelectedTopicIds, state.testHubSelectedSubTopicIds, useEn);
      const scopeLabel = (selectedChCount === 0 ? fn.t(`Full Syllabus (${(sub.chapterSummaries || []).length} Chapters)`, `पूर्ण पाठ्यक्रम (${(sub.chapterSummaries || []).length} अध्याय)`) : fn.t(`${selectedChCount} Selected Chapter${selectedChCount > 1 ? "s" : ""}`, `${selectedChCount} चयनित अध्याय`)) + (testScopeBadges.length > 0 ? ` · 🎯 ${testScopeBadges.length} ${fn.t("Topics/Sub-Topics", "टॉपिक/सब-टॉपिक")}` : "");
      const subTabs = [
        { id: "setup2027", label: fn.t("2027 Board Setup", "2027 बोर्ड सेटअप") },
        { id: "models", label: fn.t("Official Models (2018–2027)", "मॉडल पेपर (2018–2027)") },
        { id: "sentup", label: fn.t("Sent-Up Papers", "सेंट-अप पेपर") },
        { id: "ncert", label: fn.t("NCERT Master", "NCERT मास्टर") },
        { id: "vvi", label: fn.t("VVI & Rapid", "VVI व रैपिड") },
        { id: "saved", label: `★ ${fn.t("Saved", "सहेजे")} (${subSaved.length})` }
      ];
      let listHtml = "";
      if (state.testHubSubTab === "saved") {
        if (!subSaved.length) {
          listHtml = `<div class="card" style="text-align:center;color:var(--muted);font-size:12.6px;">${fn.t('No questions saved in this subject yet. Tap "Save" on any question during a test to bookmark it offline.', 'इस विषय में अभी कोई प्रश्न सहेजा नहीं गया है। किसी भी टेस्ट के दौरान "Save" टैप करें।')}</div>`;
        } else {
          listHtml = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap;">
            <span style="font-size:12px;color:var(--muted);font-weight:700;">${subSaved.length} ${fn.t("Bookmarked Questions Offline", "ऑफ़लाइन सहेजे प्रश्न")}</span>
            <button type="button" class="btn btn-primary btn-sm" id="btnPracticeSubSaved">▶ ${fn.t("Start Revision Quiz", "सहेजे प्रश्नों का टेस्ट दें")}</button>
          </div>
          ${subSaved.map((sq) => {
            const qText = useEn && sq.questionEn ? sq.questionEn : sq.question;
            const kindLbl = sq.kind === "mcq" ? "MCQ (1M)" : sq.kind === "short" ? "Short (2M)" : "Long (5M)";
            return `
              <div class="q-card ${isUr ? "rtl-urdu" : ""}" ${isUr ? 'dir="rtl" lang="ur"' : ""}>
                <div class="q-card-top">
                  <div>
                    <div style="font-size:11.2px;color:var(--brand-dark);font-weight:800;">${kindLbl} · Ch ${sq.chapterId || 1}${sq.year ? ` · ${fn.esc(sq.year)}` : ""}</div>
                    <div style="font-weight:700;font-size:13.2px;margin-top:3px;">${fn.escMath(qText)}</div>
                  </div>
                  <button type="button" class="btn btn-sm" data-remove-saved-q="${fn.esc(sq.key)}">✕</button>
                </div>
                ${sq.kind === "mcq" && sq.options && sq.correctIndex !== void 0 ? `<div class="explain-box" style="margin-top:7px;"><strong>${fn.t("Answer:", "उत्तर:")}</strong> ${fn.escMath(useEn && sq.optionsEn && sq.optionsEn[sq.correctIndex] || sq.options[sq.correctIndex] || "")}</div>` : sq.answerPoints && sq.answerPoints.length ? `<div class="explain-box" style="margin-top:7px;">${(useEn && sq.answerPointsEn && sq.answerPointsEn.length ? sq.answerPointsEn : sq.answerPoints).map((pt) => `<div>• ${fn.escMath(pt)}</div>`).join("")}</div>` : ""}
              </div>
            `;
          }).join("")}
        `;
        }
      } else {
        const filteredSets = subCatalog.filter((item) => state.testHubSubTab === "setup2027" ? item.year === 2027 : item.category === state.testHubSubTab);
        const bestForSet = (titleStr) => {
          const needle = String(titleStr || "").toLowerCase().slice(0, 26);
          const ms = (state.analytics.history || []).filter((h) => h.subjectId === sub.id && String(h.title || "").toLowerCase().indexOf(needle) !== -1);
          return ms.length ? Math.max(...ms.map((x) => Number(x.percentage || 0))) : null;
        };
        listHtml = `<div class="paper-grid">${filteredSets.map((item) => {
          const bestPct = bestForSet(item.title);
          return `
        <div class="paper-card ${isUr ? "rtl-urdu" : ""}" ${isUr ? 'dir="rtl" lang="ur"' : ""}>
          <div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
              <div class="paper-meta-line">${fn.esc(item.categoryLabel)} · ${item.year} · ${item.totalMarks} ${fn.t("Marks", "अंक")} · ${item.durationMinutes === 195 ? "3h 15m" : item.durationMinutes + "m"}</div>
              ${bestPct !== null ? `<span class="best-score-badge">🏆 ${fn.t("Best", "सर्वश्रेष्ठ")} ${bestPct}%</span>` : ""}
            </div>
            <div class="paper-title">${fn.esc(item.title)}</div>
            <div class="paper-pattern">${fn.esc(item.patternLabel)}</div>
            ${item.predictedTopics && item.predictedTopics.length ? `<div class="predicted-line"><strong>${isUr ? "اہم عنوانات:" : fn.t("Focus:", "मुख्य विषय:")}</strong> ${fn.esc(item.predictedTopics.join(" · "))}</div>` : ""}
          </div>
          <div class="row-actions" style="margin-top:4px;direction:ltr;">
            <span class="weak-meta">${item.mcqCount} MCQs${item.shortCount ? ` · ${item.shortCount} (2M)` : ""}${item.longCount ? ` · ${item.longCount} (5M)` : ""}</span>
            <div style="display:flex;gap:6px;">
              <button type="button" class="btn btn-sm" data-print-set="${fn.esc(item.id)}">📄 ${fn.t("Print A4", "प्रिंट A4")}</button>
              <button type="button" class="btn btn-primary btn-sm" data-start-set="${fn.esc(item.id)}">${isUr ? "▶ شروع کریں" : "▶ " + fn.t("Start Test", "टेस्ट शुरू करें")}</button>
            </div>
          </div>
        </div>`;
        }).join("")}</div>`;
      }
      const previewPool = fn.gatherSubjectPools(sub.id, Array.from(state.testHubSelectedChapters), "board");
      const hasHubTopicScope = state.testHubSelectedTopicIds.size > 0 || state.testHubSelectedSubTopicIds.size > 0;
      const effectivePreviewMcqs = hasHubTopicScope ? fn.prioritizeItemsByTopicScopePortal(
        previewPool.allMcqs || [],
        (m) => `${m.question || ""} ${m.questionEn || ""} ${(m.options || []).join(" ")} ${m.explanation || ""}`,
        (m) => m.chapterId,
        sub.id,
        state.testHubSelectedTopicIds,
        state.testHubSelectedSubTopicIds
      ).matched : previewPool.allMcqs || [];
      const liveAvailCount = effectivePreviewMcqs.length;
      const mcqScopeKey = `mcq_${sub.id}`;
      const liveUnseenCount = effectivePreviewMcqs.filter((m) => fn.getSeenTsPortal(mcqScopeKey, m.id || String(m.question || "").slice(0, 64)) === 0).length;
      const hubTreeStates = fn.computeTreeSelectionStatesPortal(sub.id, sub.units || [], state.testHubSelectedChapters, state.testHubSelectedTopicIds, state.testHubSelectedSubTopicIds);
      const isFullScope = selectedChCount === 0 && testScopeBadges.length === 0;
      const subHist = (state.analytics.history || []).filter((h) => h.subjectId === sub.id);
      const subBestPct = subHist.length ? Math.max(...subHist.map((h) => Number(h.percentage || 0))) : null;
      const resumableSub = state.analytics.resumableTest && !state.analytics.resumableTest.submitted && state.analytics.resumableTest.subjectId === sub.id ? state.analytics.resumableTest : null;
      const practicePanelHtml = `
      <div class="test-scope-card">
        <div class="test-scope-toggle-bar">
          <button type="button" class="scope-seg-pill ${isFullScope && !state.testHubScopeOpen ? "active" : ""}" id="btnHubSelectAllCh">🌐 ${fn.t(`Full Syllabus (${(sub.chapterSummaries || []).length} Ch)`, `पूर्ण पाठ्यक्रम (${(sub.chapterSummaries || []).length} Ch)`)}</button>
          <button type="button" class="scope-seg-pill ${!isFullScope || state.testHubScopeOpen ? "active" : ""}" id="btnPortalToggleScope">🎯 ${isFullScope ? fn.t("Pick Units / Chapters / Sub-Topics", "इकाई / अध्याय / उप-टॉपिक चुनें") : fn.esc(scopeLabel)} ${state.testHubScopeOpen ? "▴" : "▾"}</button>
        </div>
        ${testScopeBadges.length > 0 ? `
          <div class="active-scope-banner" style="margin-top:8px;">
            <div class="active-scope-pills">
              ${testScopeBadges.slice(0, 6).map((b) => `<span class="scope-chip-pill">🎯 ${fn.esc(b.label)}</span>`).join("")}
              ${testScopeBadges.length > 6 ? `<span class="scope-chip-pill">+${testScopeBadges.length - 6}</span>` : ""}
            </div>
            <button type="button" class="btn btn-sm" id="btnClearTestsMultiTopics">✕</button>
          </div>
        ` : ""}
        ${state.testHubScopeOpen ? `
          <div class="test-scope-drawer">
            <div class="test-scope-drawer-bar">
              <span style="font-size:11px;font-weight:700;color:var(--muted);">📊 ${liveAvailCount} ${fn.t("Qs available", "प्रश्न उपलब्ध")}</span>
              <div style="display:flex;gap:5px;flex-wrap:wrap;">
                <button type="button" class="btn btn-sm" data-open-sheet="testsHierarchy">🔬 ${fn.t("Sub-Topics", "उप-टॉपिक")}</button>
                <button type="button" class="btn btn-sm" id="btnPortalSelectEveryCh">${fn.t("Select All", "सभी चुनें")}</button>
                ${!isFullScope ? `<button type="button" class="btn btn-sm" id="btnHubClearCh">${fn.t("Clear", "साफ")}</button>` : ""}
              </div>
            </div>
            <div class="test-scope-scroll ${isUr ? "rtl-urdu urdu-text" : ""}" ${isUr ? 'dir="rtl" lang="ur"' : ""}>
              ${(sub.units || []).map((unit) => {
        const unitChapters = (sub.chapterSummaries || []).filter((c) => (unit.chapterIds || []).includes(c.id));
        const expanded = state.testHubExpandedUnits.has(unit.id);
        const uSt = hubTreeStates.units.get(unit.id);
        const selectedInUnit = unitChapters.filter((c) => {
          const cs = hubTreeStates.chapters.get(c.id);
          return Boolean(cs && (cs.checked || cs.indeterminate) || state.testHubSelectedChapters.has(c.id));
        }).length;
        const allInUnitSelected = Boolean(uSt && uSt.checked);
        const unitIndet = Boolean(uSt && uSt.indeterminate);
        const unitTitle = isUr ? `${unit.roman} — ${unit.titleHindi}` : `${unit.roman} · ${useEn && unit.titleEnglish ? unit.titleEnglish : unit.titleHindi}`;
        return `
                  <div class="unit-accordion">
                    <div class="unit-check-row">
                      <input type="checkbox" class="hub-unit-check" data-hub-unit="${fn.esc(unit.id)}" ${allInUnitSelected ? "checked" : ""} ${unitIndet ? 'data-indeterminate="true"' : ""} />
                      <button type="button" class="unit-expand-btn" data-toggle-hub-unit="${fn.esc(unit.id)}">
                        <div style="min-width:0;flex:1;">
                          <div style="font-size:12.6px;font-weight:800;color:var(--ink);line-height:1.4;word-break:break-word;">${fn.esc(unitTitle)}</div>
                          <div style="font-size:10.8px;color:var(--muted);margin-top:2px;">${unitChapters.length} Ch · ${fn.esc(unit.bsebWeightage || "")}${selectedInUnit > 0 ? ` · ${selectedInUnit} ${fn.t("selected", "चयनित")}` : ""}</div>
                        </div>
                        <span style="font-size:11px;color:var(--muted);font-weight:800;flex-shrink:0;margin-top:2px;">${expanded ? "▲" : "▼"}</span>
                      </button>
                    </div>
                    ${expanded ? `<div class="unit-acc-body">
                      ${unitChapters.map((ch) => {
          const chSt = hubTreeStates.chapters.get(ch.id);
          const checked = Boolean(chSt && chSt.checked);
          const chIndet = Boolean(chSt && chSt.indeterminate);
          const chProg = prog.byChapter[ch.id];
          const chName = isUr ? `سبق ${ch.id}: ${ch.titleHindi}` : `Ch ${ch.id}: ${fn.chapterDisplayTitle(ch, useEn)}`;
          return `<label class="ch-check-item" data-sub-id="${fn.esc(sub.id)}"><span class="ch-check-main"><input type="checkbox" class="hub-ch-check" value="${ch.id}" ${checked ? "checked" : ""} ${chIndet ? 'data-indeterminate="true"' : ""} /><span style="min-width:0;flex:1;word-break:break-word;"><strong>${fn.esc(chName)}</strong>${chIndet && chSt ? ` <small style="color:var(--brand);font-weight:700;">(${chSt.selectedCount}/${chSt.totalCount})</small>` : ""}</span></span>${chProg ? `<span class="ch-done-tag ${chProg.pct >= 75 ? "strong" : chProg.pct >= 50 ? "practice" : "weak"}">✓ ${chProg.pct}%</span>` : ""}</label>`;
        }).join("")}
                    </div>` : ""}
                  </div>`;
      }).join("")}
            </div>
          </div>
        ` : ""}
      </div>

      <section class="smart-builder-card">
        <div class="sb-section-label">${fn.t("1-Tap Smart Presets", "1-टैप स्मार्ट प्रीसेट")}</div>
        <div class="sb-preset-rail">
          <button type="button" class="sb-preset-pill ${state.testBuilderPreset === "weak" ? "active" : ""}" data-p-sb-preset="weak">⚡ ${fn.t("Weak Topics Fix", "कमज़ोर टॉपिक सुधार")}</button>
          <button type="button" class="sb-preset-pill ${state.testBuilderPreset === "unseen" ? "active" : ""}" data-p-sb-preset="unseen">🆕 ${fn.t("Unseen Only", "केवल नए प्रश्न")}</button>
          <button type="button" class="sb-preset-pill ${state.testBuilderPreset === "board_vvi" ? "active" : ""}" data-p-sb-preset="board_vvi">🔥 ${fn.t("2011–2026 Board VVI", "2011–2026 बोर्ड VVI")}</button>
          <button type="button" class="sb-preset-pill ${state.testBuilderPreset === "blitz" ? "active" : ""}" data-p-sb-preset="blitz">⏱ ${fn.t("15-Min Blitz", "15-मिनट ब्लिट्ज़")}</button>
        </div>

        <div class="sb-section-label" style="margin-top:10px;">${fn.t("Difficulty Layer", "कठिनाई स्तर")}</div>
        <div class="sb-layer-pills">
          <button type="button" class="sb-pill ${state.targetLayerMode === "progressive" && state.targetActiveLayer === 1 ? "active" : ""}" data-p-sb-layer="1">L1 ${fn.t("Easy", "आसान")}</button>
          <button type="button" class="sb-pill ${state.targetLayerMode === "progressive" && state.targetActiveLayer === 2 ? "active" : ""}" data-p-sb-layer="2">L2 NCERT</button>
          <button type="button" class="sb-pill ${state.targetLayerMode === "progressive" && state.targetActiveLayer === 3 ? "active" : ""}" data-p-sb-layer="3">L3 ${fn.t("Board VVI", "बोर्ड VVI")}</button>
          <button type="button" class="sb-pill ${state.targetLayerMode === "progressive" && state.targetActiveLayer === 4 ? "active" : ""}" data-p-sb-layer="4">L4 ${fn.t("Hard/HOTS", "कठिन/HOTS")}</button>
          <button type="button" class="sb-pill ${state.targetLayerMode === "blend" ? "active" : ""}" data-p-sb-layer="blend">⚖️ ${fn.t("Smart Blend", "स्मार्ट ब्लेंड")}</button>
        </div>

        ${state.targetLayerMode === "blend" ? `
          <div class="target-blend-panel" style="margin-top:8px;">
            <div class="target-slider-row"><label>L1 ${fn.t("Easy", "आसान")}</label><input type="range" min="0" max="100" step="5" value="${fn.targetBlend.l1}" data-p-blend="l1" /><span>${fn.targetBlend.l1}%</span></div>
            <div class="target-slider-row"><label>L2 NCERT</label><input type="range" min="0" max="100" step="5" value="${fn.targetBlend.l2}" data-p-blend="l2" /><span>${fn.targetBlend.l2}%</span></div>
            <div class="target-slider-row"><label>L3 ${fn.t("Board VVI", "बोर्ड VVI")}</label><input type="range" min="0" max="100" step="5" value="${fn.targetBlend.l3}" data-p-blend="l3" /><span>${fn.targetBlend.l3}%</span></div>
            <div class="target-slider-row"><label>L4 ${fn.t("Hard", "कठिन")}</label><input type="range" min="0" max="100" step="5" value="${fn.targetBlend.l4}" data-p-blend="l4" /><span>${fn.targetBlend.l4}%</span></div>
          </div>` : ""}

        <div class="sb-config-grid">
          <div>
            <div class="sb-config-lbl">${fn.t("Question Format", "प्रश्न प्रारूप")}</div>
            <div class="sb-chip-row">
              <button type="button" class="sb-mini-chip ${state.testBuilderFormat === "mcq" ? "active" : ""}" data-p-sb-format="mcq">${fn.t("MCQs Only", "केवल MCQ")}</button>
              <button type="button" class="sb-mini-chip ${state.testBuilderFormat === "mcq_ar" ? "active" : ""}" data-p-sb-format="mcq_ar">${fn.t("MCQs + A-R", "MCQ + A-R")}</button>
              <button type="button" class="sb-mini-chip ${state.testBuilderFormat === "full_subj" ? "active" : ""}" data-p-sb-format="full_subj">${fn.t("Full + 2M/5M", "पूर्ण + 2M/5M")}</button>
            </div>
          </div>
          <div>
            <div class="sb-config-lbl">${fn.t("Grading Mode", "मूल्यांकन मोड")}</div>
            <div class="sb-chip-row">
              <button type="button" class="sb-mini-chip ${state.testBuilderGrading === "instant" ? "active" : ""}" data-p-sb-grading="instant">⚡ ${fn.t("Instant Feedback", "तुरंत उत्तर")}</button>
              <button type="button" class="sb-mini-chip ${state.testBuilderGrading === "exam" ? "active" : ""}" data-p-sb-grading="exam">📋 ${fn.t("Exam Simulation", "परीक्षा मोड")}</button>
            </div>
          </div>
          <div>
            <div class="sb-config-lbl">${fn.t("Question Count", "प्रश्नों की संख्या")}</div>
            <div class="sb-chip-row">
              ${[10, 20, 35, 50, 70].map((g) => `<button type="button" class="sb-mini-chip ${state.targetDailyGoal === g ? "active" : ""}" data-p-target-goal="${g}">${g} Q</button>`).join("")}
            </div>
          </div>
          <div>
            <div class="sb-config-lbl">${fn.t("Timer", "समय सीमा")}</div>
            <div class="sb-chip-row">
              <button type="button" class="sb-mini-chip ${state.testBuilderTimer === "auto" ? "active" : ""}" data-p-sb-timer="auto">${fn.t("Auto Pace", "ऑटो")}</button>
              <button type="button" class="sb-mini-chip ${state.testBuilderTimer === "custom_15" ? "active" : ""}" data-p-sb-timer="custom_15">15m</button>
              <button type="button" class="sb-mini-chip ${state.testBuilderTimer === "custom_30" ? "active" : ""}" data-p-sb-timer="custom_30">30m</button>
              <button type="button" class="sb-mini-chip ${state.testBuilderTimer === "custom_60" ? "active" : ""}" data-p-sb-timer="custom_60">60m</button>
              <button type="button" class="sb-mini-chip ${state.testBuilderTimer === "untimed" ? "active" : ""}" data-p-sb-timer="untimed">∞ ${fn.t("Untimed", "असीमित")}</button>
            </div>
          </div>
        </div>

        <div class="sb-launch-footer">
          <span class="sb-unseen-badge">✨ ${liveUnseenCount} ${fn.t("unseen questions ready", "नए प्रश्न तैयार")}</span>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-left:auto;">
            <button type="button" class="btn sb-live-btn" id="btnPortalGoLiveSection" title="${fn.t("Publish this selected section live with a Dashboard popup alert", "इस चयनित खंड को डैशबोर्ड पॉपअप के साथ लाइव करें")}">🔴 ${fn.t("Go Live", "लाइव टेस्ट बनाएँ")}</button>
            <button type="button" class="btn btn-primary sb-start-cta" id="btnPortalLaunchLayeredTarget">🚀 ${fn.t("Start Custom Test", "कस्टम टेस्ट शुरू करें")}</button>
          </div>
        </div>
      </section>

      <div class="test-mode-grid-2" style="margin-top:10px;">
        <button type="button" class="test-mode-card primary-mode" id="btnHubLaunchBoard">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;width:100%;">
            <span class="test-mode-title">🎯 ${fn.t(`Live ${bp.totalMarks}M Board Exam`, `लाइव ${bp.totalMarks}M बोर्ड परीक्षा`)}</span>
            ${subBestPct !== null ? `<span class="best-score-badge">🏆 ${subBestPct}%</span>` : ""}
          </div>
          <span class="test-mode-sub">3h 15m · ${bp.mcqTotal}→${bp.mcqCap} MCQ · ${bp.shortTotal}→${bp.shortCap} (2M) · ${bp.longTotal}→${bp.longCap} (5M)</span>
        </button>
        <button type="button" class="test-mode-card" data-test-hub-panel="series">
          <span class="test-mode-title">📚 ${fn.t("2018–2027 Official Papers", "2018–2027 मॉडल व बोर्ड पेपर")}</span>
          <span class="test-mode-sub">${subCatalog.length} ${fn.t("exam sets", "परीक्षा सेट्स")} →</span>
        </button>
      </div>
    `;
      const seriesPanelHtml = `
      <div class="cat-strip" role="tablist" style="margin-top:2px;">
        ${subTabs.map((st) => `<button type="button" class="cat-chip ${state.testHubSubTab === st.id ? "active" : ""}" data-hub-subtab="${st.id}">${fn.esc(st.label)}</button>`).join("")}
      </div>
      ${listHtml}
    `;
      const html = `
      <div class="test-hub-compact-hdr">
        <button type="button" class="th-back-btn" id="btnTestBackSubjects" aria-label="${fn.t("Back", "वापस")}">‹</button>
        <div class="th-title-wrap">
          <div class="th-title-main">${fn.esc(isUr ? fn.subjectShortLabel(sub) : useEn ? sub.nameEnglish : sub.nameHindi)}</div>
          <span class="th-mastery-pill">${prog.completedCount}/${prog.totalChapters}${prog.avgAccuracy > 0 ? ` · ${prog.avgAccuracy}%` : ""}</span>
        </div>
        <button type="button" class="th-print-btn" id="btnTestHubPrintScope" title="${fn.t("Print A4 Paper", "A4 पेपर प्रिंट")}">🖨</button>
      </div>

      ${resumableSub ? `
        <div class="th-resume-banner">
          <div style="min-width:0;flex:1;">
            <div style="font-size:12px;font-weight:800;color:var(--brand-dark);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">⏸ ${fn.esc(resumableSub.title)}</div>
            <div style="font-size:11px;color:var(--muted);">${Object.keys(resumableSub.mcqAnswers || {}).length}/${(resumableSub.mcqs || []).length} ${fn.t("answered", "हल")}${resumableSub.durationMinutes > 0 ? ` · ⏱ ${Math.max(1, Math.ceil((resumableSub.remainingSec || 0) / 60))}m` : ""}</div>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="btnPortalHubResume">▶ ${fn.t("Resume", "जारी रखें")}</button>
        </div>` : ""}

      <div class="test-panel-seg" role="tablist">
        <button type="button" class="test-panel-btn ${state.testHubPanel === "practice" ? "active" : ""}" data-test-hub-panel="practice">🎯 ${fn.t("Smart Practice & Exam", "स्मार्ट अभ्यास व परीक्षा")}</button>
        <button type="button" class="test-panel-btn ${state.testHubPanel === "series" ? "active" : ""}" data-test-hub-panel="series">📚 ${fn.t("Test Series & Papers", "टेस्ट सीरीज़ व मॉडल पेपर")}</button>
      </div>

      ${state.testHubPanel === "practice" ? practicePanelHtml : seriesPanelHtml}
      ${fn.renderBottomSheetHtml()}
    `;
      fn.setPortalAppHtml(html);
      bindArchiveEvents();
      fn.bindBottomSheetEvents();
      document.querySelectorAll("[data-analysis-notes]").forEach(function(btn) {
        btn.onclick = function() {
          try {
            const parts = String(this.getAttribute("data-analysis-notes") || "").split("|");
            if (window.AndroidBridge && window.AndroidBridge.openChapterNotes) window.AndroidBridge.openChapterNotes(parts[0], Number(parts[1]) || 1);
          } catch (e) {
          }
        };
      });
      document.querySelectorAll("[data-analysis-revision]").forEach(function(btn) {
        btn.onclick = function() {
          try {
            const sid = this.getAttribute("data-analysis-revision");
            if (window.AndroidBridge && window.AndroidBridge.openRevisionTab) window.AndroidBridge.openRevisionTab(sid, 1);
          } catch (e) {
          }
        };
      });
    }
    function launchSavedQuestionsQuiz(subjectFilter) {
      const list = state.savedQuestions.filter((q2) => fn.isSubjectEnabled(q2.subjectId) && (!subjectFilter || q2.subjectId === subjectFilter));
      if (!list.length) return;
      const primarySubId = subjectFilter || list[0].subjectId;
      const subObj = fn.subjectSummaryById(primarySubId);
      const mcqs = list.filter((x) => x.kind === "mcq").map((x) => fn.sanitizeMcq({
        question: x.question,
        questionEn: x.questionEn,
        options: x.options || ["A", "B", "C", "D"],
        optionsEn: x.optionsEn,
        correctIndex: x.correctIndex || 0,
        explanation: x.explanation || "",
        explanationEn: x.explanationEn || "",
        year: x.year || "",
        chapterId: x.chapterId || 1
      }));
      const shorts = list.filter((x) => x.kind === "short").map((x) => fn.sanitizeSubjective({
        question: x.question,
        questionEn: x.questionEn,
        answerPoints: x.answerPoints || [],
        answerPointsEn: x.answerPointsEn || [],
        year: x.year || "",
        chapterId: x.chapterId || 1
      }));
      const longs = list.filter((x) => x.kind === "long").map((x) => fn.sanitizeSubjective({
        question: x.question,
        questionEn: x.questionEn,
        answerPoints: x.answerPoints || [],
        answerPointsEn: x.answerPointsEn || [],
        year: x.year || "",
        chapterId: x.chapterId || 1
      }));
      const savedSess = {
        id: "saved-" + Date.now(),
        subjectId: primarySubId,
        subjectHindi: subObj && subObj.nameHindi || primarySubId,
        title: fn.t("Saved Questions Revision Quiz", "सहेजे गए प्रश्नों का रिवीज़न टेस्ट") + (subObj ? " — " + subObj.nameHindi : ""),
        durationMinutes: Math.max(15, Math.ceil((mcqs.length + shorts.length * 2 + longs.length * 4) * 1.2)),
        remainingSec: Math.max(15, Math.ceil((mcqs.length + shorts.length * 2 + longs.length * 4) * 1.2)) * 60,
        practiceMode: "instant",
        mcqChoiceCap: Math.max(1, mcqs.length),
        shortChoiceCap: shorts.length,
        longChoiceCap: longs.length,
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
      fn.requestLaunchExamPortal(savedSess);
    }
    function bindArchiveEvents() {
      fn.bindSubHeaderQuickActions();
      const openTeamBtn = document.getElementById("btnOpenTeamTestModal");
      if (openTeamBtn) {
        openTeamBtn.onclick = function() {
          fn.openTeamTestModal();
        };
      }
      document.querySelectorAll("[data-open-test-sub]").forEach((btn) => {
        btn.onclick = function() {
          state.testHubSubjectId = this.getAttribute("data-open-test-sub");
          state.testHubSubTab = "setup2027";
          state.testHubSelectedChapters.clear();
          state.testHubSelectedTopicIds.clear();
          state.testHubSelectedSubTopicIds.clear();
          state.testHubExpandedUnits.clear();
          renderTestsView();
          window.scrollTo(0, 0);
        };
      });
      const backSubBtn = document.getElementById("btnTestBackSubjects");
      if (backSubBtn) {
        backSubBtn.onclick = function() {
          state.testHubSubjectId = null;
          state.testHubSelectedChapters.clear();
          state.testHubSelectedTopicIds.clear();
          state.testHubSelectedSubTopicIds.clear();
          renderTestsView();
        };
      }
      const allSavedBtn = document.getElementById("btnPracticeAllSaved");
      if (allSavedBtn) allSavedBtn.onclick = function() {
        launchSavedQuestionsQuiz(null);
      };
      const subSavedBtn = document.getElementById("btnPracticeSubSaved");
      if (subSavedBtn) subSavedBtn.onclick = function() {
        launchSavedQuestionsQuiz(state.testHubSubjectId);
      };
      document.querySelectorAll("[data-remove-saved-q]").forEach((btn) => {
        btn.onclick = function() {
          const k = this.getAttribute("data-remove-saved-q");
          state.savedQuestions = state.savedQuestions.filter((x) => x.key !== k);
          fn.persistSavedQuestions();
          renderTestsView();
        };
      });
      fn.syncIndeterminateCheckboxesPortal();
      document.querySelectorAll("[data-toggle-hub-unit]").forEach((btn) => {
        btn.onclick = function() {
          const uid = this.getAttribute("data-toggle-hub-unit");
          if (state.testHubExpandedUnits.has(uid)) state.testHubExpandedUnits.delete(uid);
          else state.testHubExpandedUnits.add(uid);
          fn.rerenderPortalPreservingScroll(".test-scope-scroll");
        };
      });
      document.querySelectorAll(".hub-unit-check").forEach((chk) => {
        chk.onchange = function() {
          const uid = this.getAttribute("data-hub-unit");
          const sub = fn.subjectSummaryById(state.testHubSubjectId);
          if (!sub) return;
          const toggled = fn.toggleHierarchyNodePortal(state.testHubSubjectId, sub.units || [], state.testHubSelectedChapters, state.testHubSelectedTopicIds, state.testHubSelectedSubTopicIds, { kind: "unit", unitId: uid, checked: this.checked });
          const compacted = fn.compactHierarchyForApplyPortal(state.testHubSubjectId, toggled.chSet, toggled.tSet, toggled.sSet);
          state.testHubSelectedChapters = new Set(compacted.chapters);
          state.testHubSelectedTopicIds = compacted.topics;
          state.testHubSelectedSubTopicIds = compacted.subTopics;
          fn.rerenderPortalPreservingScroll(".test-scope-scroll");
        };
      });
      document.querySelectorAll(".hub-ch-check").forEach((chk) => {
        chk.onchange = function() {
          const cid = Number(this.value);
          const sub = fn.subjectSummaryById(state.testHubSubjectId);
          if (!sub) return;
          const toggled = fn.toggleHierarchyNodePortal(state.testHubSubjectId, sub.units || [], state.testHubSelectedChapters, state.testHubSelectedTopicIds, state.testHubSelectedSubTopicIds, { kind: "chapter", chapterId: cid, checked: this.checked });
          const compacted = fn.compactHierarchyForApplyPortal(state.testHubSubjectId, toggled.chSet, toggled.tSet, toggled.sSet);
          state.testHubSelectedChapters = new Set(compacted.chapters);
          state.testHubSelectedTopicIds = compacted.topics;
          state.testHubSelectedSubTopicIds = compacted.subTopics;
          fn.rerenderPortalPreservingScroll(".test-scope-scroll");
        };
      });
      const selAllBtn = document.getElementById("btnHubSelectAllCh");
      if (selAllBtn) selAllBtn.onclick = function() {
        state.testHubSelectedChapters.clear();
        state.testHubSelectedTopicIds.clear();
        state.testHubSelectedSubTopicIds.clear();
        state.testHubScopeOpen = false;
        renderTestsView();
      };
      const toggleScopeBtn = document.getElementById("btnPortalToggleScope");
      if (toggleScopeBtn) toggleScopeBtn.onclick = function() {
        state.testHubScopeOpen = !state.testHubScopeOpen;
        renderTestsView();
      };
      const selEveryBtn = document.getElementById("btnPortalSelectEveryCh");
      if (selEveryBtn) selEveryBtn.onclick = function() {
        const sub = fn.subjectSummaryById(state.testHubSubjectId);
        if (!sub) return;
        (sub.chapterSummaries || []).forEach((c) => state.testHubSelectedChapters.add(c.id));
        renderTestsView();
      };
      const resumeBtn = document.getElementById("btnPortalHubResume");
      if (resumeBtn) resumeBtn.onclick = function() {
        if (!state.analytics.resumableTest) return;
        state.activeTest = state.analytics.resumableTest;
        state.activeSection = "A";
        if (state.activeTest.practiceMode === "timed" && state.activeTest.durationMinutes > 0) fn.startTimer();
        renderTestsView();
      };
      const clearChBtn = document.getElementById("btnHubClearCh");
      if (clearChBtn) clearChBtn.onclick = function() {
        state.testHubSelectedChapters.clear();
        state.testHubSelectedTopicIds.clear();
        state.testHubSelectedSubTopicIds.clear();
        renderTestsView();
      };
      const clearTestsMultiTopicsBtn = document.getElementById("btnClearTestsMultiTopics");
      if (clearTestsMultiTopicsBtn) clearTestsMultiTopicsBtn.onclick = function() {
        state.testHubSelectedTopicIds.clear();
        state.testHubSelectedSubTopicIds.clear();
        renderTestsView();
      };
      const launchBoard = document.getElementById("btnHubLaunchBoard");
      if (launchBoard) {
        launchBoard.onclick = function() {
          const sub = fn.subjectSummaryById(state.testHubSubjectId);
          if (!sub) return;
          const bp = fn.getBoardBlueprint(sub.id);
          const chIds = Array.from(state.testHubSelectedChapters);
          const topicIds = Array.from(state.testHubSelectedTopicIds);
          const subTopicIds = Array.from(state.testHubSelectedSubTopicIds);
          const isFull = chIds.length === 0 && topicIds.length === 0 && subTopicIds.length === 0;
          const topicSuffix = topicIds.length + subTopicIds.length > 0 ? ` · ${topicIds.length + subTopicIds.length} Topics` : "";
          const activeYr = _sharedResolveActiveExamYear();
          const title = (isFull ? `AbhyasOS ${activeYr} Live Board Exam — ` : "Selected Scope Board Test — ") + sub.nameHindi + (isFull ? "" : ` (${chIds.length || "All"} Ch${topicSuffix})`);
          const sess = fn.buildQuestionPool(sub.id, chIds, isFull ? bp.mcqTotal : Math.min(bp.mcqTotal, Math.max(20, (chIds.length || 2) * 12)), isFull ? bp.shortTotal : Math.min(bp.shortTotal, Math.max(6, (chIds.length || 2) * 4)), isFull ? bp.longTotal : Math.min(bp.longTotal, Math.max(2, (chIds.length || 1) * 2)), title, isFull ? bp.durationMin : Math.min(180, Math.max(30, (chIds.length || 2) * 25)), isFull, "board", "timed", null, topicIds, subTopicIds);
          sess.modeLabel = isFull ? `${activeYr} Live Board Exam` : "Selected Scope Board Test";
          fn.requestLaunchExamPortal(sess);
        };
      }
      document.querySelectorAll("[data-test-hub-panel]").forEach((btn) => {
        btn.onclick = function() {
          const p = this.getAttribute("data-test-hub-panel");
          state.testHubPanel = p === "series" ? "series" : "practice";
          renderTestsView();
        };
      });
      document.querySelectorAll("[data-p-sb-preset]").forEach((btn) => {
        btn.onclick = function() {
          const p = this.getAttribute("data-p-sb-preset") || "";
          state.testBuilderPreset = state.testBuilderPreset === p ? "" : p;
          if (state.testBuilderPreset === "blitz") {
            state.testBuilderTimer = "custom_15";
            state.targetDailyGoal = 20;
          } else if (state.testBuilderPreset === "board_vvi") {
            state.targetLayerMode = "progressive";
            state.targetActiveLayer = 3;
          }
          renderTestsView();
        };
      });
      document.querySelectorAll("[data-p-sb-layer]").forEach((btn) => {
        btn.onclick = function() {
          const v = this.getAttribute("data-p-sb-layer") || "1";
          state.testBuilderPreset = "";
          if (v === "blend") state.targetLayerMode = "blend";
          else {
            state.targetLayerMode = "progressive";
            state.targetActiveLayer = Math.max(1, Math.min(4, Number(v) || 1));
          }
          renderTestsView();
        };
      });
      document.querySelectorAll("[data-p-sb-format]").forEach((btn) => {
        btn.onclick = function() {
          state.testBuilderFormat = this.getAttribute("data-p-sb-format") || "mcq";
          renderTestsView();
        };
      });
      document.querySelectorAll("[data-p-sb-grading]").forEach((btn) => {
        btn.onclick = function() {
          state.testBuilderGrading = this.getAttribute("data-p-sb-grading") === "exam" ? "exam" : "instant";
          renderTestsView();
        };
      });
      document.querySelectorAll("[data-p-sb-timer]").forEach((btn) => {
        btn.onclick = function() {
          state.testBuilderTimer = this.getAttribute("data-p-sb-timer") || "auto";
          renderTestsView();
        };
      });
      document.querySelectorAll("[data-p-target-goal]").forEach((btn) => {
        btn.onclick = function() {
          state.targetDailyGoal = Number(this.getAttribute("data-p-target-goal") || 20);
          try {
            localStorage.setItem("bseb_daily_target_goal_v1", String(state.targetDailyGoal));
          } catch (_e) {
          }
          if (window.AndroidBridge && window.AndroidBridge.setDailyTargetGoal) window.AndroidBridge.setDailyTargetGoal(state.targetDailyGoal);
          renderTestsView();
        };
      });
      document.querySelectorAll("[data-p-blend]").forEach((inp) => {
        inp.oninput = function() {
          const k = this.getAttribute("data-p-blend");
          if (k && k in fn.targetBlend) {
            fn.targetBlend[k] = Number(this.value || 0);
            renderTestsView();
          }
        };
      });
      const launchLayered = document.getElementById("btnPortalLaunchLayeredTarget");
      if (launchLayered) {
        launchLayered.onclick = function() {
          const sub = fn.subjectSummaryById(state.testHubSubjectId);
          if (!sub) return;
          const chIds = Array.from(state.testHubSelectedChapters);
          const pool = fn.gatherSubjectPools(sub.id, chIds, "board");
          const allMcqs = pool.allMcqs || [];
          const goal = Math.max(10, Math.min(70, state.targetDailyGoal || 20));
          const mcqScope = `mcq_${sub.id}`;
          let workingPool = allMcqs;
          let presetLabel = "";
          if (state.testBuilderPreset === "weak") {
            const weakChs = /* @__PURE__ */ new Set();
            Object.values(state.quickRev && state.quickRev.topicStats || {}).forEach((st) => {
              if (st.subjectId === sub.id && ((st.errors || 0) > 0 || st.total > 0 && st.correct / st.total < 0.7)) weakChs.add(st.chapterId);
            });
            Object.values(state.analytics && state.analytics.chapterStats || {}).forEach((cs) => {
              if (cs.subjectId === sub.id && cs.total > 0 && cs.correct / cs.total < 0.75) weakChs.add(cs.chapterId);
            });
            if (weakChs.size > 0) {
              const wm = allMcqs.filter((m) => m.chapterId && weakChs.has(m.chapterId));
              if (wm.length >= Math.min(8, goal)) workingPool = wm;
            }
            presetLabel = fn.t("Weak Topics Fix", "कमज़ोर टॉपिक सुधार");
          } else if (state.testBuilderPreset === "unseen") {
            const uo = allMcqs.filter((m) => fn.getSeenTsPortal(mcqScope, m.id || String(m.question || "").slice(0, 64)) === 0);
            if (uo.length > 0) workingPool = uo;
            presetLabel = fn.t("Unseen Only", "केवल नए प्रश्न");
          } else if (state.testBuilderPreset === "board_vvi") {
            const vv = allMcqs.filter((m) => fn.classifyMcqLayerPortal(m) === 3 || Boolean(m.year));
            if (vv.length >= Math.min(10, goal)) workingPool = vv;
            presetLabel = fn.t("2011–2026 Board VVI", "2011–2026 बोर्ड VVI");
          } else if (state.testBuilderPreset === "blitz") {
            const re = /\d|unit|si|formula|law|value|ratio|नियम|मात्रक|मान|सूत्र|अभिक्रिया/i;
            const bl = allMcqs.filter((m) => re.test(`${m.question || ""} ${m.questionEn || ""}`));
            if (bl.length >= Math.min(10, goal)) workingPool = bl;
            presetLabel = fn.t("15-Min Blitz", "15-मिनट ब्लिट्ज़");
          }
          if (state.testBuilderFormat === "mcq_ar") {
            const arRe = /assertion|reason|statement|कथन|कारण|अभिकथन|सत्य|असत्य/i;
            workingPool = workingPool.filter((m) => arRe.test(`${m.question || ""} ${m.questionEn || ""}`)).concat(workingPool.filter((m) => !arRe.test(`${m.question || ""} ${m.questionEn || ""}`)));
          }
          const byLayer = { 1: [], 2: [], 3: [], 4: [] };
          workingPool.forEach((m) => {
            byLayer[fn.classifyMcqLayerPortal(m)].push(m);
          });
          const pickL = (ln, cnt) => cnt <= 0 ? [] : fn.sortByAntiRepetitionPortal(byLayer[ln], mcqScope, (m) => m.id || String(m.question || "").slice(0, 64), Date.now() + ln * 73).ordered.slice(0, cnt);
          let picked = [];
          let label = "";
          if (presetLabel) {
            picked = fn.sortByAntiRepetitionPortal(workingPool, mcqScope, (m) => m.id || String(m.question || "").slice(0, 64), Date.now() + 131).ordered.slice(0, goal);
            if (picked.length < goal) {
              const seenIds = new Set(picked.map((m) => m.id || m.question));
              const rest = fn.sortByAntiRepetitionPortal(allMcqs.filter((m) => !seenIds.has(m.id || m.question)), mcqScope, (m) => m.id || String(m.question || "").slice(0, 64), Date.now() + 277).ordered;
              picked = picked.concat(rest.slice(0, goal - picked.length));
            }
            label = presetLabel;
          } else if (state.targetLayerMode === "progressive") {
            label = `L${state.targetActiveLayer} Target`;
            picked = pickL(state.targetActiveLayer, goal);
            if (picked.length < goal) {
              const seenIds = new Set(picked.map((m) => m.id || m.question));
              const rest = fn.sortByAntiRepetitionPortal(allMcqs.filter((m) => !seenIds.has(m.id || m.question)), mcqScope, (m) => m.id || String(m.question || "").slice(0, 64), Date.now() + 211).ordered;
              picked = picked.concat(rest.slice(0, goal - picked.length));
            }
          } else {
            const sum = Math.max(1, fn.targetBlend.l1 + fn.targetBlend.l2 + fn.targetBlend.l3 + fn.targetBlend.l4);
            const c1 = Math.round(goal * fn.targetBlend.l1 / sum);
            const c2 = Math.round(goal * fn.targetBlend.l2 / sum);
            const c3 = Math.round(goal * fn.targetBlend.l3 / sum);
            const c4 = Math.max(0, goal - c1 - c2 - c3);
            label = `Smart Blend (${fn.targetBlend.l1}/${fn.targetBlend.l2}/${fn.targetBlend.l3}/${fn.targetBlend.l4})`;
            picked = pickL(1, c1).concat(pickL(2, c2), pickL(3, c3), pickL(4, c4));
            if (picked.length < goal) {
              const seenIds = new Set(picked.map((m) => m.id || m.question));
              const rest = fn.sortByAntiRepetitionPortal(allMcqs.filter((m) => !seenIds.has(m.id || m.question)), mcqScope, (m) => m.id || String(m.question || "").slice(0, 64), Date.now() + 311).ordered;
              picked = picked.concat(rest.slice(0, goal - picked.length));
            }
          }
          let shorts = [];
          let longs = [];
          if (state.testBuilderFormat === "full_subj") {
            shorts = fn.seededShuffle(pool.allShorts || [], Date.now() + 55).slice(0, Math.min(8, (pool.allShorts || []).length));
            longs = fn.seededShuffle(pool.allLongs || [], Date.now() + 89).slice(0, Math.min(3, (pool.allLongs || []).length));
          }
          fn.recordSeenBatchPortal(mcqScope, picked.map((m) => m.id || String(m.question || "").slice(0, 64)));
          let durMin = Math.max(10, Math.round(picked.length * 1.1) + shorts.length * 3 + longs.length * 7);
          if (state.testBuilderTimer === "custom_15" || state.testBuilderPreset === "blitz") durMin = 15;
          else if (state.testBuilderTimer === "custom_30") durMin = 30;
          else if (state.testBuilderTimer === "custom_60") durMin = 60;
          else if (state.testBuilderTimer === "untimed") durMin = 0;
          const pMode = state.testBuilderGrading === "exam" ? "timed" : "instant";
          fn.requestLaunchExamPortal({
            id: `target-${Date.now()}`,
            subjectId: sub.id,
            subjectHindi: sub.nameHindi,
            title: `🎯 ${label} · ${sub.nameHindi} (${picked.length} Q${shorts.length ? ` + ${shorts.length}S/${longs.length}L` : ""})`,
            modeLabel: pMode === "timed" ? "Smart Timed Exam" : "Smart Practice",
            durationMinutes: durMin,
            remainingSec: durMin * 60,
            practiceMode: pMode,
            mcqChoiceCap: picked.length,
            shortChoiceCap: shorts.length,
            longChoiceCap: longs.length,
            mcqs: picked,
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
          });
        };
      }
      const goLiveBtn = document.getElementById("btnPortalGoLiveSection");
      if (goLiveBtn) {
        goLiveBtn.onclick = function() {
          const sub = fn.subjectSummaryById(state.testHubSubjectId);
          if (!sub) return;
          const chIds = Array.from(state.testHubSelectedChapters);
          const goal = Math.max(10, Math.min(70, state.targetDailyGoal || 20));
          let durMin = Math.max(15, Math.round(goal * 1.1));
          if (state.testBuilderTimer === "custom_15" || state.testBuilderPreset === "blitz") durMin = 15;
          else if (state.testBuilderTimer === "custom_30") durMin = 30;
          else if (state.testBuilderTimer === "custom_60") durMin = 60;
          const subName = state.studyMedium === "en" ? sub.nameEnglish : sub.nameHindi;
          const scopeLbl = chIds.length ? `Ch ${chIds.slice(0, 4).join(",")}${chIds.length > 4 ? "…" : ""}` : fn.t("Full Syllabus", "पूर्ण पाठ्यक्रम");
          const nowMs = Date.now();
          const livePayload = {
            id: `sec_${nowMs}`,
            title: `🔴 Live ${subName} (${scopeLbl} · ${goal} Qs)`,
            subject_id: sub.id,
            pattern: `custom_${goal}`,
            chapters_csv: chIds.join(","),
            duration_minutes: durMin,
            starts_at: new Date(nowMs).toISOString(),
            ends_at: new Date(nowMs + 90 * 6e4).toISOString(),
            is_active: true,
            updated_at: new Date(nowMs).toISOString()
          };
          state.portalDismissedLivePopupId = "";
          try {
            sessionStorage.removeItem("bseb_portal_dismissed_live_popup_id");
          } catch (_e) {
          }
          if (window.AndroidBridge && typeof window.AndroidBridge.publishSectionLiveTest === "function") {
            window.AndroidBridge.publishSectionLiveTest(JSON.stringify(livePayload));
          }
          fn.triggerCompletionPop(fn.t("🔴 Selected section is now LIVE! Dashboard popup alert triggered.", "🔴 चयनित खंड अब लाइव है! डैशबोर्ड पर पॉपअप अलर्ट दिखेगा।"));
        };
      }
      const printScopeBtn = document.getElementById("btnTestHubPrintScope");
      if (printScopeBtn) {
        printScopeBtn.onclick = function() {
          const sub = fn.subjectSummaryById(state.testHubSubjectId);
          if (!sub) return;
          const bp = fn.getBoardBlueprint(sub.id);
          const chIds = Array.from(state.testHubSelectedChapters);
          const topicIds = Array.from(state.testHubSelectedTopicIds);
          const subTopicIds = Array.from(state.testHubSelectedSubTopicIds);
          const isFull = chIds.length === 0 && topicIds.length === 0 && subTopicIds.length === 0;
          const activeYr = _sharedResolveActiveExamYear();
          const title = `AbhyasOS ${activeYr} Question Paper — ${sub.nameHindi}` + (isFull ? " (Full Board)" : ` (Ch ${chIds.join(", ") || "Scoped"})`);
          const sess = fn.buildQuestionPool(sub.id, chIds, isFull ? bp.mcqTotal : Math.min(bp.mcqTotal, Math.max(20, (chIds.length || 2) * 12)), isFull ? bp.shortTotal : Math.min(bp.shortTotal, Math.max(6, (chIds.length || 2) * 3)), isFull ? bp.longTotal : Math.min(bp.longTotal, Math.max(2, chIds.length || 1)), title, isFull ? bp.durationMin : 90, isFull, "board", "timed", null, topicIds, subTopicIds);
          fn.printSessionAsA4Pdf(sess);
        };
      }
      document.querySelectorAll("[data-hub-subtab]").forEach((b) => {
        b.onclick = function() {
          state.testHubSubTab = this.getAttribute("data-hub-subtab");
          renderTestsView();
        };
      });
      document.querySelectorAll("[data-start-set]").forEach((b) => {
        b.onclick = function() {
          startCatalogSetById(this.getAttribute("data-start-set"));
        };
      });
      document.querySelectorAll("[data-print-set]").forEach((b) => {
        b.onclick = function() {
          const id = this.getAttribute("data-print-set");
          const item = fn.getPracticeSetsCatalog().find((x) => x.id === id);
          if (item) {
            const session = fn.buildSessionFromCatalogItem(item, "timed");
            fn.printSessionAsA4Pdf(session);
          }
        };
      });
    }
    const api = {
      startCatalogSetById,
      evaluateSingleSubjectivePortal,
      recalculateSubmittedSummaryPortal,
      renderPortalAutoGradeCard,
      triggerPortalWebImageOcrFallback,
      submitActiveTest,
      renderTestsView,
      launchSavedQuestionsQuiz,
      bindArchiveEvents
    };
    ctx.registerFn(api);
    return api;
  }
