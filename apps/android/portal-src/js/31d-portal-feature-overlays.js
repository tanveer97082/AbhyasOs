  function createPortalFeatureOverlays(ctx) {
    const { shared, state, fn, MODE } = ctx;
    const {
      readExamEnvPortal,
      exitExamLockPortal,
      ensurePortalOverlayRoot,
      confirmLaunchPendingExamPortal,
      scoreTierPortal,
      formatHistTimePortal,
      renderScoreTrendSvgPortal,
      retryWrongQuestionsPortal,
      practiceWeakChaptersPortal,
      computeEntryCapStatsPortal,
      exportHistoryScorecardPdfPortal,
      renderTeamTestModalHtml,
      bindTeamTestModalEvents
    } = fn;
    const {
      renderQuestionStatusBadgeHtml: _sharedRenderQuestionStatusBadgeHtml,
      renderHistoryAttemptCardHtml: _sharedRenderHistoryAttemptCardHtml,
      renderExamKpiGridHtml: _sharedRenderExamKpiGridHtml
    } = shared;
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
              <button type="button" class="btn btn-sm" data-pth-retry="${fn.escAttr(reviewing.id)}" style="min-height:40px;">🔁 ${fn.t("Retry Mistakes", "गलत दोहराएँ")}</button>
              <button type="button" class="btn btn-primary btn-sm" data-pth-pdf="${fn.escAttr(reviewing.id)}" style="min-height:40px;">📥 ${fn.t("Export PDF", "PDF एक्सपोर्ट")}</button>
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
            <div class="th-filter-row">${chips.map((c) => `<button type="button" class="th-seg-btn ${state.testHistorySubFilterPortal === c.id ? "active" : ""}" data-pth-sub="${fn.escAttr(c.id)}">${fn.esc(c.label)}</button>`).join("")}</div>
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
      renderPortalFeatureOverlays
    };
    ctx.registerFn(api);
    return api;
  }
