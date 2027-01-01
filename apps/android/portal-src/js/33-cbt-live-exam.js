  function createCbtLiveExamAndEvents(ctx) {
    const { shared, state, fn } = ctx;
    const {
      renderExamKpiGridHtml: _sharedRenderExamKpiGridHtml,
      renderQuestionStatusBadgeHtml: _sharedRenderQuestionStatusBadgeHtml,
      renderCbtPaletteLegendHtml: _sharedRenderCbtPaletteLegendHtml,
      renderCbtSubmitSummaryTableHtml: _sharedRenderCbtSubmitSummaryTableHtml
    } = shared;
    function renderCbtPaletteDrawerHtmlPortal(cur) {
      if (!state.cbtPaletteOpen || cur.submitted) return "";
      const secs = [];
      if (cur.mcqs.length) secs.push({ id: "A", label: fn.t("Sec A · MCQ", "खंड A · MCQ") });
      if (cur.shortQuestions.length) secs.push({ id: "B", label: fn.t("Sec B · 2M", "खंड B · 2M") });
      if (cur.longQuestions.length) secs.push({ id: "C", label: fn.t("Sec C · 5M", "खंड C · 5M") });
      const palSec = secs.some((s) => s.id === state.cbtPaletteSec) ? state.cbtPaletteSec : state.activeSection;
      const cnt = fn.getCbtSectionCountsPortal(cur, palSec);
      const curIdx = cur.currentIdx && cur.currentIdx[palSec] || 0;
      let tiles = "";
      for (let i = 0; i < cnt.total; i++) {
        const st = fn.getCbtTileStatusPortal(cur, palSec, i);
        const isCur = palSec === state.activeSection && i === curIdx;
        tiles += `<button type="button" class="cbt-tile st-${st} ${isCur ? "is-current" : ""}" data-pal-jump="${palSec}:${i}" aria-label="Q${i + 1} ${st}">${i + 1}${st === "answered-marked" ? '<span class="cbt-tile-check">✓</span>' : ""}</button>`;
      }
      return `
      <div class="cbt-palette-backdrop" id="cbtPaletteBackdrop" data-exam-theme="${state.cbtExamThemePortal}">
        <aside class="cbt-palette-drawer" role="dialog" aria-label="Question Palette">
          <div class="cbt-palette-head">
            <div>
              <div style="font-size:14px;font-weight:900;color:var(--ink);">⊞ ${fn.t("Question Palette", "प्रश्न पैलेट")}</div>
              <div style="font-size:11.2px;color:var(--muted);">${fn.t(`Attempted ${cnt.totalAttempted}/${cnt.cap} max`, `प्रयास ${cnt.totalAttempted}/${cnt.cap} अधिकतम`)}</div>
            </div>
            <button type="button" class="btn btn-sm" id="btnCloseCbtPalette">✕</button>
          </div>
          <div class="cbt-palette-body">
            ${_sharedRenderCbtPaletteLegendHtml(cnt, {
        answered: fn.t("Answered", "उत्तरित"),
        notAnswered: fn.t("Not Answered", "अनुत्तरित"),
        notVisited: fn.t("Not Visited", "अदेखा"),
        marked: fn.t("Marked Review", "समीक्षा चिह्नित"),
        answeredMarked: fn.t("Ans & Marked", "उत्तर+समीक्षा")
      }, "portal")}
            ${secs.length > 1 ? `<div class="cbt-sec-switcher" style="padding-top:0;margin-bottom:8px;">${secs.map((s) => `<button type="button" class="cbt-sec-tab ${s.id === palSec ? "active" : ""}" data-pal-sec="${s.id}">${s.label}</button>`).join("")}</div>` : ""}
            <div class="cbt-palette-grid">${tiles}</div>
          </div>
          <div class="cbt-palette-foot">
            <button type="button" class="btn btn-sm" style="flex:1;" id="btnPalSaveLater">⏸ ${fn.t("Save & Exit", "सेव व बाहर")}</button>
            <button type="button" class="cbt-submit-hdr-btn" style="flex:1;justify-content:center;" id="btnPalOpenSubmit">✓ ${fn.t("Submit Exam", "परीक्षा सबमिट")}</button>
          </div>
        </aside>
      </div>
    `;
    }
    function renderCbtSubmitConfirmModalHtmlPortal(cur) {
      if (!state.cbtSubmitConfirmOpen || cur.submitted) return "";
      const rows = [];
      if (cur.mcqs.length) rows.push({ label: fn.t("Sec A (Objective MCQ)", "खंड A (वस्तुनिष्ठ)"), c: fn.getCbtSectionCountsPortal(cur, "A") });
      if (cur.shortQuestions.length) rows.push({ label: fn.t("Sec B (2M Short)", "खंड B (2 अंक लघु)"), c: fn.getCbtSectionCountsPortal(cur, "B") });
      if (cur.longQuestions.length) rows.push({ label: fn.t("Sec C (5M Long)", "खंड C (5 अंक दीर्घ)"), c: fn.getCbtSectionCountsPortal(cur, "C") });
      return `
      <div class="cbt-submit-modal-backdrop" id="cbtSubmitBackdrop" data-exam-theme="${state.cbtExamThemePortal}">
        <div class="cbt-submit-modal" role="dialog" aria-label="Confirm Exam Submission">
          <div style="font-size:15.5px;font-weight:900;">✓ ${fn.t("Submit Exam for AI Evaluation?", "AI मूल्यांकन के लिए परीक्षा सबमिट करें?")}</div>
          <div style="font-size:12px;color:var(--muted);margin-top:4px;">${fn.t("All MCQ and written/scanned/dictated subjective answers will be automatically graded against NCERT marking keys.", "सभी वस्तुनिष्ठ और लिखित/स्कैन/बोलकर लिखे दीर्घ उत्तरों का NCERT अंकन कुंजी से स्वतः मूल्यांकन होगा।")}</div>
          ${_sharedRenderCbtSubmitSummaryTableHtml(
        rows.map((r2) => ({
          label: r2.label,
          capText: `max ${r2.c.cap}`,
          answered: r2.c.totalAttempted,
          unanswered: r2.c.notAnswered,
          marked: r2.c.marked + r2.c.answeredMarked,
          notVisited: r2.c.notVisited
        })),
        {
          section: fn.t("Section", "खंड"),
          answered: fn.t("Ans", "उत्तरित"),
          unanswered: fn.t("Unans", "अनुत्तरित"),
          marked: fn.t("Marked", "चिह्नित"),
          notVisited: fn.t("Not Visited", "अदेखा")
        }
      )}
          <div style="display:flex;flex-direction:column;gap:8px;">
            <button type="button" class="cbt-submit-hdr-btn" style="justify-content:center;min-height:44px;font-size:13.5px;" id="btnConfirmFinalSubmit">✓ ${fn.t("Confirm & Submit Exam Now", "पुष्टि करें और परीक्षा सबमिट करें")}</button>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-sm" style="flex:1;min-height:42px;" id="btnCancelSubmitModal">← ${fn.t("Return to Exam", "परीक्षा पर लौटें")}</button>
              <button type="button" class="btn btn-sm" style="flex:1;min-height:42px;" id="btnSaveResumeLater">⏸ ${fn.t("Save & Resume Later", "सेव करें (बाद में जारी)")}</button>
            </div>
          </div>
        </div>
      </div>
    `;
    }
    function renderPostSubmitAnalyticsHtmlPortal(cur, useEnCbt, showBothCbt, enPrimary, isUrdu) {
      const r2 = cur.resultSummary || {};
      const sortedBreakdown = (r2.chapterBreakdown || []).slice().sort((a, b) => a.correct / Math.max(1, a.total) - b.correct / Math.max(1, b.total));
      const weakChapterIds = sortedBreakdown.filter((cb) => Math.round(cb.correct / Math.max(1, cb.total) * 100) < 75).map((cb) => cb.chapterId);
      const secTimes = r2.sectionTimeSec || { A: 0, B: 0, C: 0 };
      const labels = isUrdu ? ["الف", "ب", "ج", "د"] : ["A", "B", "C", "D"];
      const mcqEvalP = fn.evaluateBsebChoicePortal(cur.mcqAnswers, cur.mcqChoiceCap);
      const reviewItems = [];
      cur.mcqs.forEach((m, idx) => {
        const picked = cur.mcqAnswers[idx];
        const isPicked = picked !== void 0 && picked !== null;
        const isCorrect = isPicked && Number(picked) === Number(m.correctIndex);
        const status = !isPicked ? "unattempted" : isCorrect ? "correct" : "wrong";
        reviewItems.push({ kind: "mcq", idx, item: m, status, picked, isPicked, isCorrect, isIgnored: mcqEvalP.ignoredSet.has(idx) });
      });
      cur.shortQuestions.forEach((s, idx) => {
        const draft = String(cur.shortDrafts && cur.shortDrafts[idx] || "").trim();
        const hasPhoto = Boolean(state.webOcrPreviews[`short_${idx}`]);
        const det = state.autoGradeDetails[`short_${idx}`];
        const attempted = draft.length > 0 || hasPhoto;
        const status = !attempted ? "unattempted" : det && det.percentage >= 60 ? "correct" : "wrong";
        reviewItems.push({ kind: "short", idx, item: s, status, draft, hasPhoto, det, maxMarks: 2 });
      });
      cur.longQuestions.forEach((l, idx) => {
        const draft = String(cur.longDrafts && cur.longDrafts[idx] || "").trim();
        const hasPhoto = Boolean(state.webOcrPreviews[`long_${idx}`]);
        const det = state.autoGradeDetails[`long_${idx}`];
        const attempted = draft.length > 0 || hasPhoto;
        const status = !attempted ? "unattempted" : det && det.percentage >= 60 ? "correct" : "wrong";
        reviewItems.push({ kind: "long", idx, item: l, status, draft, hasPhoto, det, maxMarks: 5 });
      });
      const countAll = reviewItems.length;
      const countWrong = reviewItems.filter((x) => x.status === "wrong").length;
      const countCorrect = reviewItems.filter((x) => x.status === "correct").length;
      const countSubj = reviewItems.filter((x) => x.kind !== "mcq").length;
      const countUnatt = reviewItems.filter((x) => x.status === "unattempted").length;
      const filtered = reviewItems.filter((x) => {
        if (state.cbtReviewFilter === "wrong") return x.status === "wrong";
        if (state.cbtReviewFilter === "correct") return x.status === "correct";
        if (state.cbtReviewFilter === "subjective") return x.kind !== "mcq";
        if (state.cbtReviewFilter === "unattempted") return x.status === "unattempted";
        return true;
      });
      let html = `
      <div class="subhdr-sticky" style="direction:ltr;">
        <div class="subhdr-title-wrap">
          <div class="subhdr-title">📊 ${fn.esc(cur.title)}</div>
          <div class="subhdr-sub">${fn.esc(cur.subjectHindi)} · ${fn.t("Exam Analytics & AI Solution Review", "परीक्षा विश्लेषण व AI उत्तर समीक्षा")}</div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm" id="btnPostSubmitOpenLeaderboard">🏆 ${fn.t("Bihar Rank", "बिहार रैंक")}</button>
          <button type="button" class="btn btn-sm" id="btnPostSubmitOpenHistory">📊 ${fn.t("Test History", "टेस्ट इतिहास")}</button>
          <button type="button" class="btn btn-sm" onclick="window.__portalPostJump && window.__portalPostJump('weak_topics')">🎯 ${fn.t("Weak Topics Revision", "कमज़ोर टॉपिक revision")}</button>
          <button type="button" class="btn btn-sm" onclick="window.__portalPostJump && window.__portalPostJump('mistakes')">📕 ${fn.t("Mistake Book", "मिस्टेक बुक")}</button>
          <button type="button" class="btn btn-sm" id="btnPrintActiveTest">📄 ${fn.t("Print A4", "प्रिंट A4")}</button>
          <button type="button" class="btn btn-primary btn-sm" id="btnBackToArchive">← ${state.directExamActivePortal ? fn.t("Dashboard", "डैशबोर्ड") : fn.t("Tests Hub", "टेस्ट हब")}</button>
        </div>
      </div>

      <div class="cbt-analytics-hero">
        <div class="cbt-analytics-head">
          <div>
            <div style="font-size:15.5px;font-weight:900;">${fn.t("Official Scorecard & Performance", "आधिकारिक स्कोरकार्ड व प्रदर्शन")}</div>
            <div style="font-size:11.8px;color:var(--muted);margin-top:2px;">${fn.t("MCQ + Automated On-Device Subjective Grading", "वस्तुनिष्ठ + स्वतः AI दीर्घ मूल्यांकन")}</div>
            <div class="integrity-shield-row">
              ${(r2.focusSwitches || 0) === 0 && !r2.autoSubmittedByProctor ? `<span class="integrity-badge verified">🔒 ${r2.wasOffline ? fn.t("100% Verified Offline · 0 Focus Switches", "100% ऑफ़लाइन सत्यापित · 0 स्विच") : fn.t("Exam Integrity Verified · 0 Focus Switches", "परीक्षा निष्ठा सत्यापित · 0 स्विच")}</span>` : r2.autoSubmittedByProctor ? `<span class="integrity-badge danger">🚨 ${fn.t(`Auto-Submitted by Proctor (${r2.focusSwitches || 3}/3)`, `प्रॉक्टर द्वारा स्वतः सबमिट (${r2.focusSwitches || 3}/3)`)}</span>` : `<span class="integrity-badge warn">⚠️ ${fn.t(`${r2.focusSwitches} Focus Switch${(r2.focusSwitches || 0) > 1 ? "es" : ""} Detected`, `${r2.focusSwitches} बार स्क्रीन छोड़ी गई`)}</span>`}
            </div>
          </div>
          <div class="cbt-score-big">${fn.formatHalfMarkPortal(r2.totalEarned)} / ${r2.totalMax} <span style="font-size:14px;">(${r2.percentage || 0}%)</span></div>
        </div>
        ${_sharedRenderExamKpiGridHtml([
        { label: fn.t("Overall Score", "कुल स्कोर"), value: `${r2.percentage || 0}%` },
        { label: fn.t("Accuracy", "सटीकता"), value: `${r2.accuracyPct || 0}%` },
        { label: fn.t("Total Time", "कुल समय"), value: fn.formatDurationShortPortal(r2.totalTimeSec || 0) },
        { label: fn.t("Mistakes Logged", "मिस्टेक बुक"), value: String(r2.mistakesAddedCount || 0), valueStyle: `color:${(r2.mistakesAddedCount || 0) > 0 ? "var(--danger)" : "var(--ok)"};` }
      ], "cbt-portal")}
        <div class="cbt-sec-time-grid">
          ${cur.mcqs.length ? `<div class="cbt-sec-time-card"><span><strong>Sec A (MCQ)</strong><br><span style="color:var(--muted);font-size:11px;">✓${r2.mcqCorrectCount || 0} · ✗${r2.mcqWrongCount || 0} · ⏱ ${fn.formatDurationShortPortal(secTimes.A)}</span></span><strong>${r2.mcqEarned}/${r2.mcqMax}</strong></div>` : ""}
          ${cur.shortQuestions.length ? `<div class="cbt-sec-time-card"><span><strong>Sec B (2M)</strong><br><span style="color:var(--muted);font-size:11px;">${fn.t("Attempted", "प्रयास")}: ${r2.shortAttemptedCount || 0} · ⏱ ${fn.formatDurationShortPortal(secTimes.B)}</span></span><strong>${fn.formatHalfMarkPortal(r2.shortEarned)}/${r2.shortMax}</strong></div>` : ""}
          ${cur.longQuestions.length ? `<div class="cbt-sec-time-card"><span><strong>Sec C (5M)</strong><br><span style="color:var(--muted);font-size:11px;">${fn.t("Attempted", "प्रयास")}: ${r2.longAttemptedCount || 0} · ⏱ ${fn.formatDurationShortPortal(secTimes.C)}</span></span><strong>${fn.formatHalfMarkPortal(r2.longEarned)}/${r2.longMax}</strong></div>` : ""}
        </div>
        ${(r2.mcqIgnoredExtra || 0) > 0 || (r2.shortIgnoredExtra || 0) > 0 || (r2.longIgnoredExtra || 0) > 0 ? `
          <div class="bseb-excess-alert" style="margin-top:8px;">
            <strong>📋 ${fn.t("BSEB 50% Rule Applied:", "BSEB 50% नियम लागू:")}</strong>
            ${(r2.mcqIgnoredExtra || 0) > 0 ? `<span>Sec A: ${r2.mcqIgnoredExtra} ${fn.t("extra ignored", "अतिरिक्त अमान्य")}</span>` : ""}
            ${(r2.shortIgnoredExtra || 0) > 0 ? `<span> · Sec B: ${r2.shortIgnoredExtra} ${fn.t("extra ignored", "अतिरिक्त अमान्य")}</span>` : ""}
            ${(r2.longIgnoredExtra || 0) > 0 ? `<span> · Sec C: ${r2.longIgnoredExtra} ${fn.t("extra ignored", "अतिरिक्त अमान्य")}</span>` : ""}
          </div>
        ` : ""}
        ${Array.isArray(r2.weakSubTopics) && r2.weakSubTopics.length ? `
          <div style="margin-top:10px;padding:9px 11px;border-radius:10px;border:1px solid rgba(220,38,38,.28);background:rgba(220,38,38,.06);">
            <div style="font-size:12.2px;font-weight:800;color:var(--danger);margin-bottom:5px;">🎯 ${fn.t("Weak NCERT Sub-Topics Added to Mistake Book", "कमज़ोर NCERT उप-टॉपिक (मिस्टेक बुक में जुड़े)")} (${r2.weakSubTopics.length})</div>
            <div style="display:flex;flex-wrap:wrap;gap:5px;">
              ${r2.weakSubTopics.slice(0, 10).map((wt) => `<span class="rubric-dim-chip"><strong>${wt.source === "mcq" ? "MCQ" : wt.source === "short" ? "2M" : "5M"}</strong> · Ch ${wt.chapterId}: ${fn.esc(wt.subTopicLabel)} (${fn.esc(wt.scoreText)})</span>`).join("")}
            </div>
          </div>
        ` : ""}
        ${weakChapterIds.length ? `<div style="margin-top:10px;"><button type="button" class="btn btn-primary btn-sm" id="btnRetryWeakTopics" data-weak-chs="${weakChapterIds.join(",")}">🎯 ${fn.t("Retry Weak Chapters Quiz", "कमज़ोर अध्यायों का पुनः टेस्ट दें")} (${weakChapterIds.length} Ch)</button></div>` : ""}
        ${sortedBreakdown.length ? `
          <div class="diag-list" style="margin-top:10px;">
            ${sortedBreakdown.map((cb) => {
        const p = Math.round(cb.correct / Math.max(1, cb.total) * 100);
        const cls = p < 50 ? "critical" : p < 75 ? "needs-practice" : "strong";
        const lbl = p < 50 ? fn.t("Critical Weak", "कमज़ोर") : p < 75 ? fn.t("Needs Practice", "अभ्यास आवश्यक") : fn.t("Strong", "मजबूत");
        return `
                <div class="diag-row">
                  <div class="diag-row-head">
                    <strong style="font-size:12.6px;">${isUrdu ? `سبق ${cb.chapterId}` : `Ch ${cb.chapterId}`}: ${fn.esc(cb.chapterTitle || "")}</strong>
                    <span class="diag-status ${cls}">${lbl} · ${p}% (${cb.correct}/${cb.total})</span>
                  </div>
                  <div class="diag-actions">
                    <button type="button" class="btn btn-sm" data-open-res-note="${cb.chapterId}">📖 ${fn.t("Revise Notes", "नोट्स पढ़ें")}</button>
                    <button type="button" class="btn btn-sm" data-open-res-rev="${cb.chapterId}">⚡ ${fn.t("5-Min Revision", "5-मिनट रिवीज़न")}</button>
                  </div>
                </div>
              `;
      }).join("")}
          </div>
        ` : ""}
      </div>

      <div class="cbt-review-filter-bar">
        <button type="button" class="cbt-review-tab ${state.cbtReviewFilter === "all" ? "active" : ""}" data-rev-filter="all">${fn.t("All", "सभी")} (${countAll})</button>
        <button type="button" class="cbt-review-tab ${state.cbtReviewFilter === "wrong" ? "active" : ""}" data-rev-filter="wrong">${fn.t("Wrong / Weak", "गलत / कमज़ोर")} (${countWrong})</button>
        <button type="button" class="cbt-review-tab ${state.cbtReviewFilter === "correct" ? "active" : ""}" data-rev-filter="correct">${fn.t("Correct", "सही")} (${countCorrect})</button>
        <button type="button" class="cbt-review-tab ${state.cbtReviewFilter === "subjective" ? "active" : ""}" data-rev-filter="subjective">${fn.t("Subjective AI", "दीर्घ AI")} (${countSubj})</button>
        <button type="button" class="cbt-review-tab ${state.cbtReviewFilter === "unattempted" ? "active" : ""}" data-rev-filter="unattempted">${fn.t("Unattempted", "छूटे हुए")} (${countUnatt})</button>
      </div>
      <div class="${isUrdu ? "rtl-urdu" : ""}" ${isUrdu ? 'dir="rtl" lang="ur"' : ""}>
    `;
      if (!filtered.length) {
        html += `<div class="card" style="text-align:center;color:var(--muted);">${fn.t("No questions match this filter.", "इस फ़िल्टर में कोई प्रश्न नहीं है।")}</div>`;
      } else {
        filtered.forEach((entry) => {
          if (entry.kind === "mcq") {
            const m = entry.item;
            const qHi = m.question || "";
            const qEn = m.questionEn && m.questionEn !== qHi ? m.questionEn : "";
            const qMain = showBothCbt ? enPrimary && qEn ? qEn : qHi : fn.mcqQuestionText(m, useEnCbt);
            const qAlt = showBothCbt ? enPrimary && qEn ? qHi : qEn : "";
            const optsHi = fn.mcqOptionsList(m, false);
            const optsEn = fn.mcqOptionsList(m, true);
            const opts = showBothCbt ? enPrimary ? optsEn : optsHi : useEnCbt ? optsEn : optsHi;
            const explMain = fn.mcqExplanationText(m, useEnCbt);
            const saved = fn.isQuestionSaved(cur.subjectId, "mcq", m.question);
            const badge = _sharedRenderQuestionStatusBadgeHtml(entry.status === "correct" ? "correct" : entry.status === "wrong" ? "wrong" : "unattempted", {
              label: entry.status === "correct" ? "✓ +1" : entry.status === "wrong" ? "✗ 0/1" : `— ${fn.t("Unattempted", "छूटा")}`,
              isExtraIgnored: Boolean(entry.isIgnored),
              ignoredLabel: fn.t("Extra · Ignored", "अतिरिक्त · अमान्य")
            });
            html += `
            <div class="cbt-review-q-card">
              <div class="q-card-top">
                <div style="flex:1;min-width:0;">
                  <div class="q-head">${isUrdu ? `سوال ${entry.idx + 1}. ` : `Q${entry.idx + 1}. `}${fn.escMath(qMain)} ${badge}</div>
                  ${qAlt && qAlt !== qMain ? `<div class="q-bilingual-sub">${fn.escMath(qAlt)}</div>` : ""}
                </div>
                <button type="button" class="btn-save-q ${saved ? "saved" : ""}" data-save-mcq="${entry.idx}">${saved ? "★" : "🔖"}</button>
              </div>
              ${opts.map((opt, oi) => {
              const isAns = oi === Number(m.correctIndex);
              const isUserWrong = entry.isPicked && Number(entry.picked) === oi && !isAns;
              return `<div class="cbt-review-opt ${isAns ? "is-correct" : isUserWrong ? "is-wrong" : ""}"><strong>(${labels[oi] || oi})</strong><span>${fn.escMath(opt)}${isAns ? " ✓" : isUserWrong ? " ✗" : ""}</span></div>`;
            }).join("")}
              <div class="explain-box"><strong>${fn.t("Correct Answer:", "सही उत्तर:")} (${labels[m.correctIndex] || "A"})</strong> ${explMain ? "— " + fn.escMath(explMain) : ""}</div>
            </div>
          `;
          } else {
            const q2 = entry.item;
            const cbId = `${entry.kind}_${entry.idx}`;
            const qHi = q2.question || "";
            const qEn = q2.questionEn && q2.questionEn !== qHi ? q2.questionEn : "";
            const qMain = showBothCbt ? enPrimary && qEn ? qEn : qHi : fn.subjQuestionText(q2, useEnCbt);
            const qAlt = showBothCbt ? enPrimary && qEn ? qHi : qEn : "";
            const ptsMain = fn.subjPointsList(q2, useEnCbt);
            const saved = fn.isQuestionSaved(cur.subjectId, entry.kind, q2.question);
            const photoThumb = state.webOcrPreviews[cbId];
            const isUrDraft = isUrdu || fn.containsUrduScript(entry.draft || "");
            html += `
            <div class="cbt-review-q-card">
              <div class="q-card-top">
                <div style="flex:1;min-width:0;">
                  <div class="q-head">${entry.kind === "short" ? `S${entry.idx + 1}. ` : `L${entry.idx + 1}. `}${fn.escMath(qMain)} <span class="q-year">[${entry.maxMarks}M]</span></div>
                  ${qAlt && qAlt !== qMain ? `<div class="q-bilingual-sub">${fn.escMath(qAlt)}</div>` : ""}
                </div>
                <button type="button" class="btn-save-q ${saved ? "saved" : ""}" data-save-${entry.kind}="${entry.idx}">${saved ? "★" : "🔖"}</button>
              </div>
              ${entry.draft ? `<div style="margin-top:8px;padding:9px 10px;border-radius:8px;border:1px solid var(--border);background:var(--bg);font-size:13px;white-space:pre-wrap;" class="${isUrDraft ? "rtl-urdu" : ""}" dir="${isUrDraft ? "rtl" : "ltr"}"><strong style="font-size:11.2px;color:var(--muted);display:block;margin-bottom:3px;direction:ltr;">${fn.t("Your Submitted Answer:", "आपका उत्तर:")}</strong>${fn.esc(entry.draft)}</div>` : `<div style="margin-top:6px;font-size:12px;color:var(--muted);">${entry.hasPhoto ? fn.t("📷 Handwritten answer photo submitted.", "📷 हस्तलिखित उत्तर फ़ोटो सबमिट की गई।") : fn.t("Unattempted subjective question.", "यह दीर्घ प्रश्न अनुत्तरित रहा।")}</div>`}
              ${photoThumb ? `<div class="ocr-photo-preview-row" style="direction:ltr;margin-top:6px;"><img src="${fn.escAttr(photoThumb)}" alt="Submitted handwritten answer" class="ocr-photo-thumb" /></div>` : ""}
              ${fn.renderPortalAutoGradeCard(cbId)}
              <div class="rubric-box" style="margin-top:8px;">
                <div style="font-weight:800;font-size:12.4px;color:var(--brand-dark);">${fn.t(`Official ${entry.maxMarks}-Mark NCERT Marking Key:`, `आधिकारिक ${entry.maxMarks}-अंक NCERT अंकन बिंदु:`)}</div>
                <ul class="rubric-points">${ptsMain.map((pt) => `<li>${fn.escMath(pt)}</li>`).join("")}</ul>
              </div>
            </div>
          `;
          }
        });
      }
      html += `</div>`;
      return html;
    }
    function renderLiveCbt() {
      const cur = state.activeTest;
      if (!cur) {
        fn.syncNativeExamModePortal(false);
        return;
      }
      fn.ensureCbtMetaPortal(cur);
      const isUrdu = fn.isUrduSubjectPortal(cur.subjectId);
      const isBilingualSub = !isUrdu && cur.subjectId !== "hindi" && cur.subjectId !== "english";
      const activeLangMode = isBilingualSub ? state.cbtLangMode : fn.useEnglishFor(cur.subjectId) ? "en" : "hi";
      const useEnCbt = activeLangMode === "en";
      const showBothCbt = isBilingualSub && activeLangMode === "both";
      const enPrimary = fn.useEnglishFor(cur.subjectId);
      if (cur.submitted) {
        fn.syncNativeExamModePortal(false);
        const lbHtml = typeof fn.renderPortalLeaderboardModalHtml === "function" ? fn.renderPortalLeaderboardModalHtml() : "";
        fn.setPortalAppHtml(renderPostSubmitAnalyticsHtmlPortal(cur, useEnCbt, showBothCbt, enPrimary, isUrdu) + lbHtml);
        bindLiveCbtEvents();
        if (state.portalLeaderboardOpen && typeof fn.renderPortalLeaderboardModalHtml !== "function" && window.__AbhyasPortal && typeof window.__AbhyasPortal.ensureCommAdmin === "function") {
          window.__AbhyasPortal.ensureCommAdmin().then(function() {
            if (typeof fn.renderPortalGlobalOverlays === "function") fn.renderPortalGlobalOverlays();
          }).catch(function() {
          });
        }
        return;
      }
      fn.syncNativeExamModePortal(true);
      const availSecs = [];
      if (cur.mcqs.length) availSecs.push("A");
      if (cur.shortQuestions.length) availSecs.push("B");
      if (cur.longQuestions.length) availSecs.push("C");
      if (!availSecs.includes(state.activeSection)) state.activeSection = availSecs[0] || "A";
      fn.ensureCbtMetaPortal(cur);
      const secA = fn.getCbtSectionCountsPortal(cur, "A");
      const secB = fn.getCbtSectionCountsPortal(cur, "B");
      const secC = fn.getCbtSectionCountsPortal(cur, "C");
      const curSecList = state.activeSection === "A" ? cur.mcqs : state.activeSection === "B" ? cur.shortQuestions : cur.longQuestions;
      const curIdx = Math.max(0, Math.min(Math.max(0, curSecList.length - 1), cur.currentIdx[state.activeSection] || 0));
      cur.currentIdx[state.activeSection] = curIdx;
      cur.visited[state.activeSection][curIdx] = true;
      const tileStatus = fn.getCbtTileStatusPortal(cur, state.activeSection, curIdx);
      const statusTextMap = {
        "answered": fn.t("Answered", "उत्तरित"),
        "not-answered": fn.t("Not Answered", "अनुत्तरित"),
        "marked": fn.t("Marked for Review", "समीक्षा चिह्नित"),
        "answered-marked": fn.t("Answered & Marked", "उत्तरित व समीक्षा"),
        "not-visited": fn.t("Not Visited", "अदेखा")
      };
      const isTimed = cur.durationMinutes > 0;
      const timerSec = isTimed ? cur.remainingSec || 0 : cur.elapsedSec || 0;
      const labels = isUrdu ? ["الف", "ب", "ج", "د"] : ["A", "B", "C", "D"];
      const hasPrev = curIdx > 0 || availSecs.indexOf(state.activeSection) > 0;
      const isLastOverall = curIdx >= curSecList.length - 1 && availSecs.indexOf(state.activeSection) === availSecs.length - 1;
      let questionStageHtml = "";
      if (state.activeSection === "A" && cur.mcqs[curIdx]) {
        const m = cur.mcqs[curIdx];
        const picked = cur.mcqAnswers[curIdx];
        const isPicked = picked !== void 0 && picked !== null;
        const isOmrPortal = Boolean(cur.omrBubbleMode);
        const isOmrLockedPortal = Boolean(isOmrPortal && cur.omrLockedMcqs && cur.omrLockedMcqs[curIdx] && isPicked);
        const omrCircles = isUrdu ? ["الف", "ب", "ج", "د"] : ["Ⓐ", "Ⓑ", "Ⓒ", "Ⓓ"];
        const qHi = m.question || "";
        const qEn = m.questionEn && m.questionEn !== qHi ? m.questionEn : "";
        const qMain = showBothCbt ? enPrimary && qEn ? qEn : qHi : fn.mcqQuestionText(m, useEnCbt);
        const qAlt = showBothCbt ? enPrimary && qEn ? qHi : qEn : "";
        const optsHi = fn.mcqOptionsList(m, false);
        const optsEn = fn.mcqOptionsList(m, true);
        const opts = showBothCbt ? enPrimary ? optsEn : optsHi : useEnCbt ? optsEn : optsHi;
        const optsAlt = showBothCbt ? enPrimary ? optsHi : optsEn : null;
        questionStageHtml = `
        <div class="cbt-q-card ${isUrdu ? "rtl-urdu" : ""}" ${isUrdu ? 'dir="rtl" lang="ur"' : ""}>
          ${isOmrPortal ? `<div class="omr-portal-bar" style="direction:ltr;">⚫ <strong>${fn.t("BSEB OMR Bubble Mode:", "BSEB OMR बबल मोड:")}</strong> ${isOmrLockedPortal ? fn.t("🔒 Filled bubble is permanently locked (no erasing).", "🔒 भरा गोला स्थायी रूप से लॉक है (मिटाना मना है)।") : fn.t("Once a bubble is darkened, it locks permanently.", "एक बार गोला भरने के बाद स्थायी रूप से लॉक हो जाएगा।")}</div>` : ""}
          <div class="cbt-q-stem">${fn.escMath(qMain)}${m.year ? ` <span class="q-year">[${fn.esc(m.year)}]</span>` : ""}</div>
          ${qAlt && qAlt !== qMain ? `<div class="cbt-q-stem-sub">${fn.escMath(qAlt)}</div>` : ""}
          <div class="cbt-radio-list" role="radiogroup" aria-label="Question ${curIdx + 1} Options">
            ${opts.map((opt, oi) => {
          const sel = isPicked && Number(picked) === oi;
          const altHtml = optsAlt && optsAlt[oi] && optsAlt[oi] !== opt ? `<span class="cbt-radio-alt">${fn.escMath(optsAlt[oi])}</span>` : "";
          if (isOmrPortal) {
            return `
                  <button type="button" class="omr-portal-opt ${sel ? "is-selected" : ""} ${isOmrLockedPortal && !sel ? "locked-dim" : ""}" data-cbt-opt="${oi}" role="radio" aria-checked="${sel ? "true" : "false"}">
                    <span class="omr-portal-circle ${sel ? "filled" : ""}">${sel ? "●" : omrCircles[oi] || labels[oi] || oi}</span>
                    <span class="cbt-radio-text">${fn.escMath(opt)}${altHtml}</span>
                    ${sel && isOmrLockedPortal ? `<span style="margin-left:auto;font-size:12px;">🔒</span>` : ""}
                  </button>
                `;
          }
          return `
                <button type="button" class="cbt-radio-card ${sel ? "is-selected" : ""}" data-cbt-opt="${oi}" role="radio" aria-checked="${sel ? "true" : "false"}">
                  <span class="cbt-radio-dot">${labels[oi] || oi}</span>
                  <span class="cbt-radio-text">${fn.escMath(opt)}${altHtml}</span>
                </button>
              `;
        }).join("")}
          </div>
        </div>
      `;
      } else if (state.activeSection === "B" && cur.shortQuestions[curIdx] || state.activeSection === "C" && cur.longQuestions[curIdx]) {
        const kind = state.activeSection === "B" ? "short" : "long";
        const q2 = kind === "short" ? cur.shortQuestions[curIdx] : cur.longQuestions[curIdx];
        const maxMarks = kind === "short" ? 2 : 5;
        const cbId = `${kind}_${curIdx}`;
        const draft = String(((kind === "short" ? cur.shortDrafts : cur.longDrafts) || {})[curIdx] || "");
        const photoThumb = state.webOcrPreviews[cbId];
        const qHi = q2.question || "";
        const qEn = q2.questionEn && q2.questionEn !== qHi ? q2.questionEn : "";
        const qMain = showBothCbt ? enPrimary && qEn ? qEn : qHi : fn.subjQuestionText(q2, useEnCbt);
        const qAlt = showBothCbt ? enPrimary && qEn ? qHi : qEn : "";
        const isUrEditor = isUrdu || fn.containsUrduScript(draft);
        const isListening = state.cbtVoiceActiveKey === cbId;
        const wordCount = fn.countAnswerWordsPortal(draft);
        const targetWords = kind === "short" ? "30–50" : "100–150";
        questionStageHtml = `
        <div class="cbt-q-card ${isUrdu ? "rtl-urdu" : ""}" ${isUrdu ? 'dir="rtl" lang="ur"' : ""}>
          <div class="cbt-q-stem">${fn.escMath(qMain)}${q2.year ? ` <span class="q-year">[${fn.esc(q2.year)}]</span>` : ""}</div>
          ${qAlt && qAlt !== qMain ? `<div class="cbt-q-stem-sub">${fn.escMath(qAlt)}</div>` : ""}
          <div class="cbt-subj-toolbar">
            ${fn.isPortalFeatureActive("ocr_tools") ? `<button type="button" class="cbt-tool-btn" data-cbt-photo="${cbId}">📷 ${fn.t("Photo / Scan Answer", "फ़ोटो / उत्तर स्कैन")}</button>` : ""}
            <button type="button" class="cbt-tool-btn cbt-voice-btn ${isListening ? "is-listening" : ""}" data-cbt-voice="${cbId}">
              ${isListening ? `⏹ ${fn.t("Stop Voice", "वॉइस रोकें")}` : `🎙️ ${fn.t("Voice Input (Bolkar Likhein)", "बोलकर लिखें")}`}
            </button>
            <select class="cbt-voice-lang-sel" id="cbtVoiceLangSel" aria-label="Voice Language">
              <option value="auto" ${state.cbtVoiceLang === "auto" ? "selected" : ""}>🌐 Auto</option>
              <option value="hi-IN" ${state.cbtVoiceLang === "hi-IN" ? "selected" : ""}>हिंदी (hi-IN)</option>
              <option value="en-IN" ${state.cbtVoiceLang === "en-IN" ? "selected" : ""}>English (en-IN)</option>
              <option value="ur-PK" ${state.cbtVoiceLang === "ur-PK" ? "selected" : ""}>اردو (ur-PK)</option>
            </select>
          </div>
          ${isListening ? `<div class="cbt-voice-live-banner">🔴 ${fn.t("Listening live...", "लाइव सुन रहा है...")} ${state.cbtVoiceInterim ? `<em>"${fn.esc(state.cbtVoiceInterim)}"</em>` : ""}</div>` : ""}
          ${state.cbtVoiceStatus ? `<div class="cbt-voice-status">${fn.esc(state.cbtVoiceStatus)}</div>` : ""}
          ${photoThumb ? `<div class="ocr-photo-preview-row" style="direction:ltr;margin-top:8px;"><img src="${fn.escAttr(photoThumb)}" alt="Scanned handwritten answer" class="ocr-photo-thumb" /><button type="button" class="btn btn-sm" data-cbt-clear-photo="${cbId}">✕ ${fn.t("Remove Photo", "फ़ोटो हटाएं")}</button></div>` : ""}
          <div class="cbt-editor-wrap">
            <textarea id="cbtSubjEditor" class="cbt-editor-ta ${isUrEditor ? "rtl-urdu" : ""}" dir="${isUrEditor ? "rtl" : "ltr"}" ${isUrEditor ? 'lang="ur"' : ""} data-cbt-subj-kind="${kind}" data-cbt-subj-idx="${curIdx}" placeholder="${isUrdu ? "اپنا جواب یہاں لکھیں یا 🎙️ بول کر / 📷 فوٹو اسکین کر کے درج کریں..." : fn.t(`Type your ${maxMarks}-mark answer here, or use 🎙️ Voice Input / 📷 Photo Scan. Auto-graded after exam submit.`, `अपना ${maxMarks}-अंक का उत्तर यहाँ लिखें, या 🎙️ बोलकर लिखें / 📷 फ़ोटो स्कैन करें। परीक्षा सबमिट पर AI द्वारा स्वतः मूल्यांकन होगा।`)}">${fn.esc(draft)}</textarea>
            <div class="cbt-editor-meta">
              <span id="cbtWordCount">⌨️ ${wordCount} ${fn.t("words", "शब्द")} · ${fn.t(`Ideal: ${targetWords} words`, `आदर्श: ${targetWords} शब्द`)}</span>
              <span>🔒 ${fn.t("Evaluated after Submit", "सबमिट के बाद मूल्यांकन")}</span>
            </div>
          </div>
        </div>
      `;
      }
      const isExamDarkPortal = state.cbtExamThemePortal === "dark";
      const html = `
      <div class="cbt-exam-shell" data-exam-theme="${state.cbtExamThemePortal}">
        <header class="cbt-exam-header">
          <div class="cbt-header-top">
            <div class="cbt-header-title-wrap">
              <div class="cbt-header-title">${fn.esc(cur.title)}</div>
              <div class="cbt-header-sub">${fn.esc(cur.subjectHindi)} · ${cur.examLocked ? `🔒 ${cur.wasOffline ? fn.t("Locked · Offline", "लॉक्ड · ऑफ़लाइन") : fn.t("Locked Exam", "लॉक्ड परीक्षा")}` : fn.t("Proctored CBT Mode", "प्रॉक्टर्ड CBT मोड")} · ${(cur.focusSwitches || 0) === 0 ? fn.t("0 Switches", "0 स्विच") : `⚠️ ${cur.focusSwitches}/${cur.maxFocusWarnings || 3}`}</div>
            </div>
            <div class="cbt-header-actions">
              ${isBilingualSub ? `
                <div class="cbt-lang-toggle" role="group" aria-label="Question Language">
                  <button type="button" class="cbt-lang-btn ${state.cbtLangMode === "hi" ? "active" : ""}" data-cbt-lang="hi">HI</button>
                  <button type="button" class="cbt-lang-btn ${state.cbtLangMode === "en" ? "active" : ""}" data-cbt-lang="en">EN</button>
                  <button type="button" class="cbt-lang-btn ${state.cbtLangMode === "both" ? "active" : ""}" data-cbt-lang="both">HI+EN</button>
                </div>
              ` : ""}
              <span id="liveTimerDisplay" class="cbt-timer-pill ${isTimed && timerSec <= 300 ? "low" : ""}">⏱ ${fn.formatTime(timerSec)}</span>
              ${cur.mcqs.length ? `<button type="button" class="cbt-omr-toggle-pill ${cur.omrBubbleMode ? "active" : ""}" id="btnToggleCbtOmrMode" aria-pressed="${cur.omrBubbleMode ? "true" : "false"}" title="${fn.t("Toggle Real BSEB OMR Bubble Practice", "असली BSEB OMR बबल अभ्यास मोड बदलें")}"><span>⚫</span><span>OMR</span></button>` : ""}
              <button type="button" class="cbt-theme-toggle-pill ${isExamDarkPortal ? "is-dark" : "is-light"}" id="btnToggleCbtExamTheme" aria-pressed="${isExamDarkPortal ? "true" : "false"}" aria-label="${isExamDarkPortal ? fn.t("Switch to White Exam Paper Theme", "श्वेत परीक्षा पेपर थीम पर बदलें") : fn.t("Switch to Dark AMOLED Exam Theme", "डार्क AMOLED परीक्षा थीम पर बदलें")}" title="${isExamDarkPortal ? fn.t("Switch to White Exam Paper", "व्हाइट पेपर मोड पर बदलें") : fn.t("Switch to Dark AMOLED Mode", "डार्क AMOLED मोड पर बदलें")}"><span class="cbt-theme-ico" aria-hidden="true">${isExamDarkPortal ? "☀️" : "🌙"}</span><span class="cbt-theme-lbl">${isExamDarkPortal ? fn.t("White", "श्वेत") : fn.t("Dark", "डार्क")}</span></button>
              <button type="button" class="cbt-palette-btn" id="btnOpenCbtPalette" aria-label="Open Question Palette">⊞ ${fn.t("Palette", "पैलेट")}</button>
              <button type="button" class="cbt-submit-hdr-btn" id="btnOpenSubmitConfirm">✓ ${fn.t("Submit", "सबमिट")}</button>
            </div>
          </div>
          <div class="cbt-sec-switcher" role="tablist">
            ${cur.mcqs.length ? `<button type="button" class="cbt-sec-tab ${state.activeSection === "A" ? "active" : ""}" data-sec="A">${fn.t("Section A: MCQs", "खंड A: वस्तुनिष्ठ")}<span class="cbt-sec-cap ${secA.totalAttempted >= secA.cap ? "is-capped" : ""}">${secA.totalAttempted}/${secA.cap} max</span></button>` : ""}
            ${cur.shortQuestions.length ? `<button type="button" class="cbt-sec-tab ${state.activeSection === "B" ? "active" : ""}" data-sec="B">${fn.t("Section B: 2M", "खंड B: 2M")}<span class="cbt-sec-cap ${secB.totalAttempted >= secB.cap ? "is-capped" : ""}">${secB.totalAttempted}/${secB.cap} max</span></button>` : ""}
            ${cur.longQuestions.length ? `<button type="button" class="cbt-sec-tab ${state.activeSection === "C" ? "active" : ""}" data-sec="C">${fn.t("Section C: 5M", "खंड C: 5M")}<span class="cbt-sec-cap ${secC.totalAttempted >= secC.cap ? "is-capped" : ""}">${secC.totalAttempted}/${secC.cap} max</span></button>` : ""}
          </div>
        </header>

        <main class="cbt-q-stage">
          ${(cur.focusSwitches || 0) > 0 && cur.proctorNotice ? `<div class="proctor-warning-banner ${(cur.focusSwitches || 0) >= 2 ? "critical" : ""}" role="alert"><div><strong>${fn.t(`⚠️ Focus Warning ${cur.focusSwitches}/${cur.maxFocusWarnings || 3}`, `⚠️ फ़ोकस चेतावनी ${cur.focusSwitches}/${cur.maxFocusWarnings || 3}`)}</strong><div>${fn.esc(cur.proctorNotice)}</div></div><button type="button" class="btn btn-sm" id="btnDismissProctorPortal">OK</button></div>` : ""}
          ${state.cbtChoiceNotice ? `<div class="cbt-limit-banner" role="alert"><span>⚠️ ${fn.esc(state.cbtChoiceNotice)}</span><button type="button" class="btn btn-sm" id="btnDismissChoiceNotice">✕</button></div>` : ""}
          <div class="cbt-q-meta-bar">
            <span class="cbt-q-num-badge">${state.activeSection === "A" ? `Q${curIdx + 1}` : state.activeSection === "B" ? `S${curIdx + 1}` : `L${curIdx + 1}`} / ${curSecList.length}</span>
            <div style="display:flex;align-items:center;gap:6px;">
              <span class="cbt-q-marks-pill">${state.activeSection === "A" ? "1 Mark" : state.activeSection === "B" ? "2 Marks" : "5 Marks"}</span>
              <span class="cbt-q-status-tag st-${tileStatus}">${statusTextMap[tileStatus] || ""}</span>
              <button type="button" class="btn btn-sm" data-report-btn data-report-subject="${fn.escAttr(state.activeTest.subjectId || "")}" data-report-chapter="${fn.escAttr((curSecList[curIdx] || {}).chapterTitle || "")}" data-report-qtype="${state.activeSection === "A" ? "mcq" : "subjective"}" data-report-qtext="${fn.escAttr(encodeURIComponent(String((curSecList[curIdx] || {}).questionEn || (curSecList[curIdx] || {}).question || "")))}" style="border:1.5px solid #fecaca;background:#fff1f2;color:#991b1b">🚩</button>
            </div>
          </div>
          ${questionStageHtml}
        </main>

        <footer class="cbt-bottom-bar">
          <div class="cbt-bottom-inner">
            <button type="button" class="cbt-nav-btn" id="btnCbtPrev" ${!hasPrev ? "disabled" : ""}>‹ ${fn.t("Prev", "पिछला")}</button>
            <button type="button" class="cbt-nav-btn" id="btnCbtClear">${fn.t("Clear", "साफ़ करें")}</button>
            <button type="button" class="cbt-nav-btn is-mark" id="btnCbtMarkNext">⚑ ${fn.t("Mark & Next", "समीक्षा व अगला")}</button>
            <button type="button" class="cbt-nav-btn is-primary" id="btnCbtSaveNext">${isLastOverall ? fn.t("Review & Submit ✓", "समीक्षा व सबमिट ✓") : fn.t("Save & Next →", "सेव व अगला →")}</button>
          </div>
        </footer>
      </div>
      ${renderCbtPaletteDrawerHtmlPortal(cur)}
      ${renderCbtSubmitConfirmModalHtmlPortal(cur)}
    `;
      fn.setPortalAppHtml(html);
      bindLiveCbtEvents();
    }
    function moveCbtQuestionPortal(step) {
      if (!state.activeTest || state.activeTest.submitted) return;
      fn.stopCbtVoiceDictationPortal(true);
      state.cbtVoiceStatus = "";
      const availSecs = [];
      if (state.activeTest.mcqs.length) availSecs.push("A");
      if (state.activeTest.shortQuestions.length) availSecs.push("B");
      if (state.activeTest.longQuestions.length) availSecs.push("C");
      const secLen = state.activeSection === "A" ? state.activeTest.mcqs.length : state.activeSection === "B" ? state.activeTest.shortQuestions.length : state.activeTest.longQuestions.length;
      const idx = state.activeTest.currentIdx[state.activeSection] || 0;
      const nextIdx = idx + step;
      if (nextIdx >= 0 && nextIdx < secLen) {
        state.activeTest.currentIdx[state.activeSection] = nextIdx;
      } else if (step > 0) {
        const pos = availSecs.indexOf(state.activeSection);
        if (pos >= 0 && pos < availSecs.length - 1) {
          state.activeSection = availSecs[pos + 1];
          state.activeTest.currentIdx[state.activeSection] = 0;
        } else {
          state.cbtSubmitConfirmOpen = true;
        }
      } else if (step < 0) {
        const pos = availSecs.indexOf(state.activeSection);
        if (pos > 0) {
          state.activeSection = availSecs[pos - 1];
          const prevLen = state.activeSection === "A" ? state.activeTest.mcqs.length : state.activeSection === "B" ? state.activeTest.shortQuestions.length : state.activeTest.longQuestions.length;
          state.activeTest.currentIdx[state.activeSection] = Math.max(0, prevLen - 1);
        }
      }
      fn.ensureCbtMetaPortal(state.activeTest);
      state.analytics.resumableTest = state.activeTest;
      fn.persistAnalytics();
      renderLiveCbt();
      window.scrollTo(0, 0);
    }
    function bindLiveCbtEvents() {
      if (!state.activeTest) return;
      document.querySelectorAll("[data-cbt-lang]").forEach((b) => {
        b.onclick = function() {
          state.cbtLangMode = this.getAttribute("data-cbt-lang") || "both";
          renderLiveCbt();
        };
      });
      const dismissNotice = document.getElementById("btnDismissChoiceNotice");
      if (dismissNotice) dismissNotice.onclick = function() {
        state.cbtChoiceNotice = "";
        renderLiveCbt();
      };
      if (!state.activeTest.submitted) {
        document.querySelectorAll("[data-sec]").forEach((b) => {
          b.onclick = function() {
            fn.stopCbtVoiceDictationPortal(true);
            state.activeSection = this.getAttribute("data-sec") || "A";
            state.cbtPaletteSec = state.activeSection;
            state.cbtChoiceNotice = "";
            state.cbtVoiceStatus = "";
            fn.ensureCbtMetaPortal(state.activeTest);
            renderLiveCbt();
            window.scrollTo(0, 0);
          };
        });
        const toggleExamTheme = document.getElementById("btnToggleCbtExamTheme");
        if (toggleExamTheme) toggleExamTheme.onclick = function() {
          const nextTheme = state.cbtExamThemePortal === "dark" ? "light" : "dark";
          fn.saveCbtExamThemePortal(nextTheme);
          fn.applyCbtExamThemePortalInPlace(nextTheme);
        };
        const openPal = document.getElementById("btnOpenCbtPalette");
        if (openPal) openPal.onclick = function() {
          state.cbtPaletteSec = state.activeSection;
          state.cbtPaletteOpen = true;
          renderLiveCbt();
        };
        const closePal = document.getElementById("btnCloseCbtPalette");
        if (closePal) closePal.onclick = function() {
          state.cbtPaletteOpen = false;
          renderLiveCbt();
        };
        const palBg = document.getElementById("cbtPaletteBackdrop");
        if (palBg) palBg.onclick = function(e) {
          if (e.target === palBg) {
            state.cbtPaletteOpen = false;
            renderLiveCbt();
          }
        };
        document.querySelectorAll("[data-pal-sec]").forEach((b) => {
          b.onclick = function() {
            state.cbtPaletteSec = this.getAttribute("data-pal-sec") || "A";
            renderLiveCbt();
          };
        });
        document.querySelectorAll("[data-pal-jump]").forEach((b) => {
          b.onclick = function() {
            const parts = String(this.getAttribute("data-pal-jump") || "").split(":");
            const sec = parts[0] || state.activeSection;
            const idx = Number(parts[1] || 0);
            fn.stopCbtVoiceDictationPortal(true);
            state.activeSection = sec;
            state.activeTest.currentIdx[sec] = idx;
            state.cbtPaletteOpen = false;
            state.cbtVoiceStatus = "";
            fn.ensureCbtMetaPortal(state.activeTest);
            state.analytics.resumableTest = state.activeTest;
            fn.persistAnalytics();
            renderLiveCbt();
            window.scrollTo(0, 0);
          };
        });
        const openSub = document.getElementById("btnOpenSubmitConfirm");
        if (openSub) openSub.onclick = function() {
          state.cbtSubmitConfirmOpen = true;
          renderLiveCbt();
        };
        const palOpenSub = document.getElementById("btnPalOpenSubmit");
        if (palOpenSub) palOpenSub.onclick = function() {
          state.cbtPaletteOpen = false;
          state.cbtSubmitConfirmOpen = true;
          renderLiveCbt();
        };
        const cancelSub = document.getElementById("btnCancelSubmitModal");
        if (cancelSub) cancelSub.onclick = function() {
          state.cbtSubmitConfirmOpen = false;
          renderLiveCbt();
        };
        const subBg = document.getElementById("cbtSubmitBackdrop");
        if (subBg) subBg.onclick = function(e) {
          if (e.target === subBg) {
            state.cbtSubmitConfirmOpen = false;
            renderLiveCbt();
          }
        };
        const confirmSub = document.getElementById("btnConfirmFinalSubmit");
        if (confirmSub) confirmSub.onclick = fn.submitActiveTest;
        const disProctor = document.getElementById("btnDismissProctorPortal");
        if (disProctor) disProctor.onclick = function() {
          if (state.activeTest) {
            state.activeTest.proctorNotice = "";
            renderLiveCbt();
          }
        };
        const doSaveExit = function() {
          fn.stopTimer();
          fn.stopCbtVoiceDictationPortal(true);
          fn.exitExamLockPortal();
          state.cbtPaletteOpen = false;
          state.cbtSubmitConfirmOpen = false;
          state.analytics.resumableTest = state.activeTest;
          fn.persistAnalytics();
          state.activeTest = null;
          state.cbtChoiceNotice = "";
          fn.syncNativeExamModePortal(false);
          if (state.directExamActivePortal) {
            state.directExamActivePortal = false;
            if (window.AndroidBridge && typeof window.AndroidBridge.returnToDashboardFromDirectTest === "function") {
              window.AndroidBridge.returnToDashboardFromDirectTest();
              return;
            }
          }
          fn.renderTestsView();
        };
        const palSave = document.getElementById("btnPalSaveLater");
        if (palSave) palSave.onclick = doSaveExit;
        const modalSave = document.getElementById("btnSaveResumeLater");
        if (modalSave) modalSave.onclick = doSaveExit;
        const omrToggleBtn = document.getElementById("btnToggleCbtOmrMode");
        if (omrToggleBtn) {
          omrToggleBtn.onclick = function() {
            state.activeTest.omrBubbleMode = !state.activeTest.omrBubbleMode;
            if (state.activeTest.omrBubbleMode) {
              state.activeTest.omrLockedMcqs = state.activeTest.omrLockedMcqs || {};
              Object.keys(state.activeTest.mcqAnswers || {}).forEach((k) => {
                state.activeTest.omrLockedMcqs[Number(k)] = true;
              });
            }
            state.cbtChoiceNotice = "";
            state.analytics.resumableTest = state.activeTest;
            fn.persistAnalytics();
            renderLiveCbt();
          };
        }
        document.querySelectorAll("[data-cbt-opt]").forEach((btn) => {
          btn.onclick = function() {
            const oi = Number(this.getAttribute("data-cbt-opt"));
            const qi = state.activeTest.currentIdx.A || 0;
            const prev = state.activeTest.mcqAnswers[qi];
            const already = prev !== void 0 && prev !== null;
            const cap = state.activeTest.mcqChoiceCap || state.activeTest.mcqs.length;
            const attemptedCount = Object.keys(state.activeTest.mcqAnswers || {}).length;
            if (state.activeTest.omrBubbleMode && state.activeTest.omrLockedMcqs && state.activeTest.omrLockedMcqs[qi] && already) {
              state.cbtChoiceNotice = fn.t(
                "🔒 BSEB OMR Rule: Filled OMR bubbles lock permanently (erasing or changing is disallowed).",
                "🔒 BSEB OMR नियम: एक बार भरा गया OMR गोला स्थायी रूप से लॉक हो जाता है (बदलना मना है)।"
              );
              renderLiveCbt();
              return;
            }
            if (already && Number(prev) === oi) {
              delete state.activeTest.mcqAnswers[qi];
              state.cbtChoiceNotice = "";
            } else if (!already && attemptedCount >= cap) {
              state.cbtChoiceNotice = fn.t(
                `BSEB Attempt Limit Reached (${cap}/${cap} max). Clear another MCQ response first to attempt Q${qi + 1}.`,
                `BSEB प्रयास सीमा पूर्ण (${cap}/${cap} अधिकतम)। प्रश्न ${qi + 1} भरने के लिए पहले किसी अन्य MCQ का उत्तर साफ़ करें।`
              );
              renderLiveCbt();
              return;
            } else {
              if (window.AndroidBridge && window.AndroidBridge.performOptionHapticFeedback) {
                window.AndroidBridge.performOptionHapticFeedback();
              }
              state.activeTest.mcqAnswers[qi] = oi;
              if (state.activeTest.omrBubbleMode) {
                state.activeTest.omrLockedMcqs = state.activeTest.omrLockedMcqs || {};
                state.activeTest.omrLockedMcqs[qi] = true;
              }
              state.cbtChoiceNotice = "";
            }
            state.analytics.resumableTest = state.activeTest;
            fn.persistAnalytics();
            renderLiveCbt();
          };
        });
        document.querySelectorAll("[data-cbt-photo]").forEach((btn) => {
          btn.onclick = function() {
            const cbId = this.getAttribute("data-cbt-photo");
            if (!cbId) return;
            if (window.AndroidBridge && typeof window.AndroidBridge.captureAndRecognizeAnswer === "function") {
              try {
                window.AndroidBridge.captureAndRecognizeAnswer(cbId);
                return;
              } catch (_e) {
              }
            }
            fn.triggerPortalWebImageOcrFallback(cbId);
          };
        });
        document.querySelectorAll("[data-cbt-clear-photo]").forEach((btn) => {
          btn.onclick = function() {
            const cbId = this.getAttribute("data-cbt-clear-photo");
            if (cbId) delete state.webOcrPreviews[cbId];
            renderLiveCbt();
          };
        });
        document.querySelectorAll("[data-cbt-voice]").forEach((btn) => {
          btn.onclick = function() {
            const cbId = String(this.getAttribute("data-cbt-voice") || "");
            const isShort = cbId.indexOf("short_") === 0;
            const idx = Number(cbId.slice(isShort ? 6 : 5));
            fn.startCbtVoiceDictationPortal(isShort ? "short" : "long", idx);
          };
        });
        const langSel = document.getElementById("cbtVoiceLangSel");
        if (langSel) {
          langSel.onchange = function() {
            state.cbtVoiceLang = this.value || "auto";
            if (state.cbtVoiceActiveKey) {
              const isShort = state.cbtVoiceActiveKey.indexOf("short_") === 0;
              const idx = Number(state.cbtVoiceActiveKey.slice(isShort ? 6 : 5));
              fn.stopCbtVoiceDictationPortal(true);
              fn.startCbtVoiceDictationPortal(isShort ? "short" : "long", idx);
            }
          };
        }
        const editor = document.getElementById("cbtSubjEditor");
        if (editor) {
          editor.oninput = function() {
            const kind = this.getAttribute("data-cbt-subj-kind");
            const idx = Number(this.getAttribute("data-cbt-subj-idx") || 0);
            const val = this.value;
            if (kind === "short") state.activeTest.shortDrafts[idx] = val;
            else state.activeTest.longDrafts[idx] = val;
            const isUr = fn.isUrduSubjectPortal(state.activeTest.subjectId) || fn.containsUrduScript(val);
            this.dir = isUr ? "rtl" : "ltr";
            this.classList.toggle("rtl-urdu", isUr);
            const wcEl = document.getElementById("cbtWordCount");
            if (wcEl) {
              const targetWords = kind === "short" ? "30–50" : "100–150";
              wcEl.textContent = `⌨️ ${fn.countAnswerWordsPortal(val)} ${fn.t("words", "शब्द")} · ${fn.t(`Ideal: ${targetWords} words`, `आदर्श: ${targetWords} शब्द`)}`;
            }
            state.analytics.resumableTest = state.activeTest;
          };
          editor.onblur = function() {
            fn.persistAnalytics();
          };
        }
        const btnPrev = document.getElementById("btnCbtPrev");
        if (btnPrev) btnPrev.onclick = function() {
          moveCbtQuestionPortal(-1);
        };
        const btnClear = document.getElementById("btnCbtClear");
        if (btnClear) {
          btnClear.onclick = function() {
            const qi = state.activeTest.currentIdx[state.activeSection] || 0;
            if (state.activeSection === "A") {
              if (state.activeTest.omrBubbleMode && state.activeTest.omrLockedMcqs && state.activeTest.omrLockedMcqs[qi] && state.activeTest.mcqAnswers[qi] !== void 0) {
                state.cbtChoiceNotice = fn.t(
                  "🔒 BSEB OMR Rule: Filled OMR bubbles cannot be cleared.",
                  "🔒 BSEB OMR नियम: भरा गया OMR गोला मिटाया नहीं जा सकता।"
                );
                renderLiveCbt();
                return;
              }
              delete state.activeTest.mcqAnswers[qi];
            } else if (state.activeSection === "B") {
              delete state.activeTest.shortDrafts[qi];
              delete state.webOcrPreviews[`short_${qi}`];
            } else {
              delete state.activeTest.longDrafts[qi];
              delete state.webOcrPreviews[`long_${qi}`];
            }
            if (state.activeTest.markedForReview && state.activeTest.markedForReview[state.activeSection]) {
              delete state.activeTest.markedForReview[state.activeSection][qi];
            }
            state.cbtChoiceNotice = "";
            state.analytics.resumableTest = state.activeTest;
            fn.persistAnalytics();
            renderLiveCbt();
          };
        }
        const btnMarkNext = document.getElementById("btnCbtMarkNext");
        if (btnMarkNext) {
          btnMarkNext.onclick = function() {
            const qi = state.activeTest.currentIdx[state.activeSection] || 0;
            state.activeTest.markedForReview[state.activeSection][qi] = true;
            moveCbtQuestionPortal(1);
          };
        }
        const btnSaveNext = document.getElementById("btnCbtSaveNext");
        if (btnSaveNext) {
          btnSaveNext.onclick = function() {
            const qi = state.activeTest.currentIdx[state.activeSection] || 0;
            if (state.activeTest.markedForReview && state.activeTest.markedForReview[state.activeSection]) {
              delete state.activeTest.markedForReview[state.activeSection][qi];
            }
            moveCbtQuestionPortal(1);
          };
        }
        return;
      }
      document.querySelectorAll("[data-rev-filter]").forEach((btn) => {
        btn.onclick = function() {
          state.cbtReviewFilter = this.getAttribute("data-rev-filter") || "all";
          renderLiveCbt();
        };
      });
      const openHistPost = document.getElementById("btnPostSubmitOpenHistory");
      if (openHistPost) openHistPost.onclick = function() {
        state.testHistoryHubOpenPortal = true;
        state.reviewingHistoryIdPortal = null;
        state.testHistoryTabPortal = "history";
        fn.renderPortalFeatureOverlays();
      };
      if (typeof fn.bindPortalCommunityEvents === "function") fn.bindPortalCommunityEvents();
      const printBtn = document.getElementById("btnPrintActiveTest");
      if (printBtn) printBtn.onclick = function() {
        if (state.activeTest) fn.printSessionAsA4Pdf(state.activeTest);
      };
      const backBtn = document.getElementById("btnBackToArchive");
      if (backBtn) {
        backBtn.onclick = function() {
          fn.exitExamLockPortal();
          state.activeTest = null;
          state.cbtChoiceNotice = "";
          fn.syncNativeExamModePortal(false);
          if (state.directExamActivePortal) {
            state.directExamActivePortal = false;
            if (window.AndroidBridge && typeof window.AndroidBridge.returnToDashboardFromDirectTest === "function") {
              window.AndroidBridge.returnToDashboardFromDirectTest();
              return;
            }
          }
          fn.renderTestsView();
        };
      }
      document.querySelectorAll("[data-save-mcq]").forEach((b) => {
        b.onclick = function() {
          const idx = Number(this.getAttribute("data-save-mcq"));
          const m = state.activeTest && state.activeTest.mcqs[idx];
          if (!m) return;
          fn.toggleSavedQuestion({
            subjectId: state.activeTest.subjectId,
            kind: "mcq",
            chapterId: m.chapterId || 1,
            question: m.question,
            questionEn: m.questionEn,
            options: m.options,
            optionsEn: m.optionsEn,
            correctIndex: m.correctIndex,
            explanation: m.explanation,
            explanationEn: m.explanationEn,
            year: m.year
          });
          renderLiveCbt();
        };
      });
      document.querySelectorAll("[data-save-short]").forEach((b) => {
        b.onclick = function() {
          const idx = Number(this.getAttribute("data-save-short"));
          const s = state.activeTest && state.activeTest.shortQuestions[idx];
          if (!s) return;
          fn.toggleSavedQuestion({
            subjectId: state.activeTest.subjectId,
            kind: "short",
            chapterId: s.chapterId || 1,
            question: s.question,
            questionEn: s.questionEn,
            answerPoints: s.answerPoints,
            answerPointsEn: s.answerPointsEn,
            year: s.year
          });
          renderLiveCbt();
        };
      });
      document.querySelectorAll("[data-save-long]").forEach((b) => {
        b.onclick = function() {
          const idx = Number(this.getAttribute("data-save-long"));
          const l = state.activeTest && state.activeTest.longQuestions[idx];
          if (!l) return;
          fn.toggleSavedQuestion({
            subjectId: state.activeTest.subjectId,
            kind: "long",
            chapterId: l.chapterId || 1,
            question: l.question,
            questionEn: l.questionEn,
            answerPoints: l.answerPoints,
            answerPointsEn: l.answerPointsEn,
            year: l.year
          });
          renderLiveCbt();
        };
      });
      const retryWeakBtn = document.getElementById("btnRetryWeakTopics");
      if (retryWeakBtn) {
        retryWeakBtn.onclick = function() {
          const ids = (this.getAttribute("data-weak-chs") || "").split(",").map(Number).filter(Boolean);
          if (!ids.length || !state.activeTest) return;
          const subId = state.activeTest.subjectId;
          const subObj = fn.subjectSummaryById(subId);
          const weakSess = fn.buildQuestionPool(subId, ids, Math.min(35, Math.max(15, ids.length * 8)), Math.min(8, Math.max(3, ids.length * 2)), Math.min(3, ids.length), `Weak Topics Drill — ${subObj && subObj.nameHindi || subId}`, 35, false, "vvi", "timed");
          fn.requestLaunchExamPortal(weakSess);
        };
      }
      document.querySelectorAll("[data-open-res-rev]").forEach((b) => {
        b.onclick = function() {
          const chId = Number(this.getAttribute("data-open-res-rev") || 1);
          if (window.AndroidBridge && window.AndroidBridge.openRevisionTab) {
            window.AndroidBridge.openRevisionTab(state.activeTest.subjectId, chId);
          }
        };
      });
      document.querySelectorAll("[data-open-res-note]").forEach((btn) => {
        btn.onclick = function() {
          const chId = Number(this.getAttribute("data-open-res-note") || 1);
          if (window.AndroidBridge && window.AndroidBridge.openChapterNotes) {
            window.AndroidBridge.openChapterNotes(state.activeTest.subjectId, chId);
          }
        };
      });
    }
    const api = {
      renderCbtPaletteDrawerHtmlPortal,
      renderCbtSubmitConfirmModalHtmlPortal,
      renderPostSubmitAnalyticsHtmlPortal,
      renderLiveCbt,
      moveCbtQuestionPortal,
      bindLiveCbtEvents
    };
    ctx.registerFn(api);
    return api;
  }
