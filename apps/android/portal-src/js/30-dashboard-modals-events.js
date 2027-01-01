  function createDashboardModalsAndEvents(ctx) {
    const { shared, state, fn } = ctx;
    const {
      portalSyncOnboardingSubjects,
      launchInTestsTab
    } = fn;
    const {
      getTracksForProfile: _sharedGetTracksForProfile,
      pickDefaultTrackForProfile: _sharedPickDefaultTrackForProfile,
      resolveSubjectsForStream: _sharedResolveSubjectsForStream,
      isOfficialNoticeAutofetchEligible: _sharedIsOfficialNoticeAutofetchEligible,
      bindExamPackEvents: _sharedBindExamPackEvents,
      renderJeeOfficialCardHtml: _sharedRenderJeeOfficialCardHtml,
      loadAttempts: _sharedLoadAttempts,
      loadExamDates: _sharedLoadExamDates,
      bindImeSafeSearchInput: _sharedBindImeSafeSearchInput
    } = shared;
    function renderPortalSubjectDetailModalHtml(subs, completedMap) {
      if (!state.portalSubjectDetailId) return "";
      if (state.portalSubjectDetailId === "__science__") {
        const sciSubs = (subs || []).filter((x) => {
          const base = fn.baseSubjectIdPortal(x.id);
          const lvl = Number(fn.portalClassLevelOf(x.id));
          return (base === "physics" || base === "chemistry" || base === "biology") && lvl >= 6 && lvl <= 10;
        });
        if (!sciSubs.length) return "";
        const sciDone = sciSubs.reduce((acc, s) => acc + fn.getSubjectCompletedNotesCount(completedMap, s), 0);
        const sciTot = sciSubs.reduce((acc, s) => acc + (s.chapterSummaries || []).length, 0);
        const sciPct = sciTot > 0 ? Math.round(sciDone / sciTot * 100) : 0;
        const sciBarCls = sciPct >= 75 ? "high" : sciPct >= 40 ? "mid" : "low";
        const sciIdSet = new Set(sciSubs.map((s) => s.id));
        const sciHist = (state.analytics && Array.isArray(state.analytics.history) ? state.analytics.history : []).filter((h) => h && sciIdSet.has(h.subjectId));
        const sciTests = sciHist.length;
        const sciAvg = sciTests > 0 ? Math.round(sciHist.reduce((acc, h) => acc + Number(h.percentage != null ? h.percentage : h.accuracyPct || 0), 0) / sciTests) : 0;
        const sciBest = sciTests > 0 ? Math.round(Math.max(...sciHist.map((h) => Number(h.percentage != null ? h.percentage : h.accuracyPct || 0)))) : sciAvg;
        const sciHistQs = sciHist.reduce((acc, h) => acc + (Number(h.questionsAttempted) || (Number(h.correctCount) || 0) + (Number(h.wrongCount) || 0)), 0);
        const sciRawTopics = Object.values(state.quickRev && state.quickRev.topicStats || {}).filter((x) => x && sciIdSet.has(x.subjectId) && x.total > 0);
        const sciRevQs = sciRawTopics.reduce((acc, x) => acc + (Number(x.total) || 0), 0);
        const sciQuestions = sciHistQs + sciRevQs;
        const sciGrouped = new Map();
        sciRawTopics.forEach((x) => {
          const rawTitle = String(x.topic || "").trim();
          if (!rawTitle) return;
          const normKey = rawTitle.toLowerCase();
          const prev = sciGrouped.get(normKey) || {
            topic: rawTitle,
            correct: 0,
            total: 0,
            sampleChapterId: Number(x.chapterId || 0),
            sampleSubjectId: x.subjectId || sciSubs[0].id
          };
          prev.correct += Number(x.correct || 0);
          prev.total += Number(x.total || 0);
          if (!prev.sampleChapterId && Number(x.chapterId || 0) > 0) prev.sampleChapterId = Number(x.chapterId || 0);
          sciGrouped.set(normKey, prev);
        });
        const sciScored = Array.from(sciGrouped.values()).map((t) => Object.assign({}, t, {
          pct: Math.round(t.correct / Math.max(1, t.total) * 100)
        }));
        const sciWeak = sciScored.filter((t) => t.pct < 75).sort((a, b) => a.pct - b.pct || b.total - a.total).slice(0, 6);
        const sciStrong = sciScored.filter((t) => t.pct >= 75).sort((a, b) => b.pct - a.pct || b.total - a.total).slice(0, 5);
        const sciFocusHist = state.portalFocusStore && Array.isArray(state.portalFocusStore.history) ? state.portalFocusStore.history : [];
        const sciFocusMins = sciFocusHist.filter((e) => e && sciIdSet.has(e.subjectId)).reduce((acc, e) => acc + Math.max(0, Number(e.minutes) || 0), 0);
        const sciMistakes = (state.quickRev && Array.isArray(state.quickRev.mistakes) ? state.quickRev.mistakes : []).filter((m) => m && sciIdSet.has(m.subjectId)).length;
        let firstUnreadSid = sciSubs[0].id;
        let firstUnreadCh = 1;
        let foundUnread = false;
        sciSubs.forEach((ss) => {
          (ss.chapterSummaries || []).forEach((ch) => {
            if (!foundUnread && !completedMap[`${ss.id}:${ch.id}`]) {
              foundUnread = true;
              firstUnreadSid = ss.id;
              firstUnreadCh = Number(ch.id || 1);
            }
          });
        });
        const sciTitle = fn.t("Science", "विज्ञान");
        return `
      <div class="onboarding-backdrop" id="portalSubjectDetailBackdrop" role="dialog" aria-modal="true" aria-label="${fn.esc(sciTitle)}">
        <div class="onboarding-modal sub-detail-modal-card">
          <div class="sub-detail-head">
            <div class="mastery-sub-left">
              <span class="mastery-sub-code">🧪</span>
              <div style="min-width:0;">
                <div class="sub-detail-title">${fn.esc(sciTitle)}</div>
                <div class="sub-detail-subtitle">${fn.t("Subject Performance & Topic Insights", "विषय प्रदर्शन व टॉपिक विश्लेषण")}</div>
              </div>
            </div>
            <button type="button" class="btn btn-sm" id="btnClosePortalSubjectDetail" aria-label="${fn.t("Close", "बंद करें")}">✕</button>
          </div>
          <div class="sub-detail-scroll">
            <div class="sub-detail-progress-box">
              <div class="sub-detail-progress-row">
                <span>${fn.t("Completion Progress", "पूर्णता प्रगति")}</span>
                <span class="mastery-pct-pill ${sciBarCls}">${sciPct}%</span>
              </div>
              <div class="mastery-bar-track"><div class="mastery-bar-fill ${sciBarCls}" style="width:${sciPct}%;"></div></div>
            </div>
            <div class="sub-detail-kpi-grid">
              <div class="dash-kpi-cell">
                <span class="dash-kpi-val">${sciTests}</span>
                <span class="dash-kpi-lbl">${fn.t("Tests Taken", "पूर्ण टेस्ट")}</span>
              </div>
              <div class="dash-kpi-cell">
                <span class="dash-kpi-val brand">${sciTests > 0 ? `${sciAvg}%` : "—"}</span>
                <span class="dash-kpi-lbl">${fn.t("Avg Score", "औसत स्कोर")}</span>
              </div>
              <div class="dash-kpi-cell">
                <span class="dash-kpi-val ok">${sciTests > 0 ? `${sciBest}%` : "—"}</span>
                <span class="dash-kpi-lbl">${fn.t("Best Score", "सर्वश्रेष्ठ स्कोर")}</span>
              </div>
              <div class="dash-kpi-cell">
                <span class="dash-kpi-val">${sciQuestions}</span>
                <span class="dash-kpi-lbl">${fn.t("Questions Solved", "हल प्रश्न")}</span>
              </div>
            </div>
            ${sciFocusMins > 0 || sciMistakes > 0 ? `
              <div class="sub-detail-meta-pills">
                ${sciFocusMins > 0 ? `<span class="sub-detail-meta-pill">⏱ ${sciFocusMins} ${fn.t("min focused", "मिनट फ़ोकस")}</span>` : ""}
                ${sciMistakes > 0 ? `<span class="sub-detail-meta-pill warn">📕 ${sciMistakes} ${sciMistakes === 1 ? fn.t("mistake logged", "गलती दर्ज") : fn.t("mistakes logged", "गलतियाँ दर्ज")}</span>` : ""}
              </div>
            ` : ""}
            <div class="sub-detail-section">
              <div class="topic-rank-head weak">⚠ ${fn.t("Weak Topics", "कमज़ोर टॉपिक")} (${sciWeak.length})</div>
              ${sciWeak.length === 0 ? `<div class="sub-detail-empty">${fn.t("No weak topics detected yet. Attempt quizzes or tests to see weak topics here.", "अभी कोई कमज़ोर टॉपिक नहीं मिला। क्विज़ या टेस्ट देने पर कमज़ोर टॉपिक यहाँ दिखेंगे।")}</div>` : `
                <div class="sub-detail-topic-list">
                  ${sciWeak.map((t) => `
                    <div class="topic-rank-item">
                      <div style="min-width:0;flex:1;">
                        <div class="sub-detail-topic-name">${fn.esc(t.topic)}</div>
                        <div class="sub-detail-topic-meta">${t.correct}/${t.total} ${fn.t("correct", "सही")}</div>
                        <div class="topic-meter-track"><div class="topic-meter-fill ${t.pct < 50 ? "weak" : "mid"}" style="width:${Math.max(8, t.pct)}%;"></div></div>
                      </div>
                      <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                        <span class="sub-detail-topic-pct weak">${t.pct}%</span>
                        <button type="button" class="btn btn-sm" data-portal-sub-weak-fix="${fn.esc(t.sampleSubjectId || sciSubs[0].id)}" data-portal-sub-weak-ch="${t.sampleChapterId}" style="padding:3px 8px;font-size:10.6px;">${fn.t("Fix", "अभ्यास")}</button>
                      </div>
                    </div>
                  `).join("")}
                </div>
              `}
            </div>
            <div class="sub-detail-section">
              <div class="topic-rank-head strong">🏆 ${fn.t("Strong Topics", "मज़बूत टॉपिक")} (${sciStrong.length})</div>
              ${sciStrong.length === 0 ? `<div class="sub-detail-empty">${fn.t("Score 75%+ on topics to build your strong topics list.", "75%+ सटीकता वाले मज़बूत टॉपिक यहाँ दिखेंगे।")}</div>` : `
                <div class="sub-detail-topic-list">
                  ${sciStrong.map((t) => `
                    <div class="topic-rank-item">
                      <div style="min-width:0;flex:1;">
                        <div class="sub-detail-topic-name">${fn.esc(t.topic)}</div>
                        <div class="sub-detail-topic-meta">${t.correct}/${t.total} ${fn.t("correct", "सही")}</div>
                        <div class="topic-meter-track"><div class="topic-meter-fill strong" style="width:${t.pct}%;"></div></div>
                      </div>
                      <span class="sub-detail-topic-pct strong">${t.pct}%</span>
                    </div>
                  `).join("")}
                </div>
              `}
            </div>
          </div>
          <div class="sub-detail-actions">
            <button type="button" class="btn btn-sm" data-portal-sub-modal-notes="${fn.esc(firstUnreadSid)}" data-portal-sub-modal-ch="${firstUnreadCh}">📖 ${fn.t("Notes", "नोट्स")}</button>
            <button type="button" class="btn btn-sm" data-portal-sub-modal-rev="${fn.esc(sciSubs[0].id)}">⚡ ${fn.t("Revision", "रिवीज़न")}</button>
            <button type="button" class="btn btn-primary btn-sm" data-portal-sub-modal-practice="${fn.esc(sciSubs[0].id)}">🎯 ${fn.t("Practice", "अभ्यास")}</button>
          </div>
        </div>
      </div>
    `;
      }
      const subObj = (subs || []).find((x) => x && x.id === state.portalSubjectDetailId);
      if (!subObj) return "";
      const isUr = fn.isUrduSubjectPortal(subObj.id);
      const subCode = String(subObj.id || "").slice(0, 3).toUpperCase();
      const subTitle = fn.formatSubjectName(subObj);
      const chSums = Array.isArray(subObj.chapterSummaries) ? subObj.chapterSummaries : [];
      const done = fn.getSubjectCompletedNotesCount(completedMap, subObj);
      const tot = chSums.length;
      const completionPct = tot > 0 ? Math.round(done / tot * 100) : 0;
      const barCls = completionPct >= 75 ? "high" : completionPct >= 40 ? "mid" : "low";
      const firstUnreadCh = chSums.find((c) => !completedMap[`${subObj.id}:${c.id}`]) || chSums[0];
      const openChId = firstUnreadCh ? Number(firstUnreadCh.id || 1) : 1;
      const subHist = (state.analytics && Array.isArray(state.analytics.history) ? state.analytics.history : []).filter((h) => h && h.subjectId === subObj.id);
      const subStat = state.analytics && state.analytics.subjectStats && state.analytics.subjectStats[subObj.id] || null;
      const testsTaken = subHist.length > 0 ? subHist.length : subStat && Number(subStat.attempts) > 0 ? Number(subStat.attempts) : 0;
      const avgScorePct = subHist.length > 0 ? Math.round(subHist.reduce((acc, h) => acc + Number(h.percentage != null ? h.percentage : h.accuracyPct || 0), 0) / subHist.length) : subStat && Number.isFinite(Number(subStat.avgPct)) ? Math.round(Number(subStat.avgPct)) : 0;
      const bestScorePct = subHist.length > 0 ? Math.round(Math.max(...subHist.map((h) => Number(h.percentage != null ? h.percentage : h.accuracyPct || 0)))) : subStat && Number.isFinite(Number(subStat.bestPct)) ? Math.round(Number(subStat.bestPct)) : avgScorePct;
      const histQs = subHist.reduce((acc, h) => acc + (Number(h.questionsAttempted) || (Number(h.correctCount) || 0) + (Number(h.wrongCount) || 0)), 0);
      const rawSubTopics = Object.values(state.quickRev && state.quickRev.topicStats || {}).filter((x) => x && x.subjectId === subObj.id && x.total > 0);
      const revQs = rawSubTopics.reduce((acc, x) => acc + (Number(x.total) || 0), 0);
      const questionsSolved = histQs + revQs;
      const groupedTopics = /* @__PURE__ */ new Map();
      rawSubTopics.forEach((x) => {
        const rawTitle = String(x.topic || "").trim();
        if (!rawTitle) return;
        const normKey = rawTitle.toLowerCase();
        const prev = groupedTopics.get(normKey) || {
          topic: rawTitle,
          correct: 0,
          total: 0,
          sampleChapterId: Number(x.chapterId || 0)
        };
        prev.correct += Number(x.correct || 0);
        prev.total += Number(x.total || 0);
        if (!prev.sampleChapterId && Number(x.chapterId || 0) > 0) prev.sampleChapterId = Number(x.chapterId || 0);
        groupedTopics.set(normKey, prev);
      });
      const scoredTopics = Array.from(groupedTopics.values()).map((t) => Object.assign({}, t, {
        pct: Math.round(t.correct / Math.max(1, t.total) * 100)
      }));
      const weakTopics = scoredTopics.filter((t) => t.pct < 75).sort((a, b) => a.pct - b.pct || b.total - a.total).slice(0, 6);
      const strongTopics = scoredTopics.filter((t) => t.pct >= 75).sort((a, b) => b.pct - a.pct || b.total - a.total).slice(0, 5);
      const focusHist = state.portalFocusStore && Array.isArray(state.portalFocusStore.history) ? state.portalFocusStore.history : [];
      const subjectFocusMins = focusHist.filter((e) => e && e.subjectId === subObj.id).reduce((acc, e) => acc + Math.max(0, Number(e.minutes) || 0), 0);
      const mistakeCount = (state.quickRev && Array.isArray(state.quickRev.mistakes) ? state.quickRev.mistakes : []).filter((m) => m && m.subjectId === subObj.id).length;
      return `
      <div class="onboarding-backdrop" id="portalSubjectDetailBackdrop" role="dialog" aria-modal="true" aria-label="${fn.esc(subTitle)}">
        <div class="onboarding-modal sub-detail-modal-card">
          <div class="sub-detail-head">
            <div class="mastery-sub-left">
              <span class="mastery-sub-code">${fn.esc(subCode)}</span>
              <div style="min-width:0;">
                <div class="sub-detail-title${isUr ? " rtl-urdu" : ""}"${isUr ? ' dir="rtl" lang="ur"' : ""}>${fn.esc(subTitle)}</div>
                <div class="sub-detail-subtitle">${fn.t("Subject Performance & Topic Insights", "विषय प्रदर्शन व टॉपिक विश्लेषण")}</div>
              </div>
            </div>
            <button type="button" class="btn btn-sm" id="btnClosePortalSubjectDetail" aria-label="${fn.t("Close", "बंद करें")}">✕</button>
          </div>
          <div class="sub-detail-scroll">
            <div class="sub-detail-progress-box">
              <div class="sub-detail-progress-row">
                <span>${fn.t("Completion Progress", "पूर्णता प्रगति")}</span>
                <span class="mastery-pct-pill ${barCls}">${completionPct}%</span>
              </div>
              <div class="mastery-bar-track"><div class="mastery-bar-fill ${barCls}" style="width:${completionPct}%;"></div></div>
            </div>
            <div class="sub-detail-kpi-grid">
              <div class="dash-kpi-cell">
                <span class="dash-kpi-val">${testsTaken}</span>
                <span class="dash-kpi-lbl">${fn.t("Tests Taken", "पूर्ण टेस्ट")}</span>
              </div>
              <div class="dash-kpi-cell">
                <span class="dash-kpi-val brand">${testsTaken > 0 ? `${avgScorePct}%` : "—"}</span>
                <span class="dash-kpi-lbl">${fn.t("Avg Score", "औसत स्कोर")}</span>
              </div>
              <div class="dash-kpi-cell">
                <span class="dash-kpi-val ok">${testsTaken > 0 ? `${bestScorePct}%` : "—"}</span>
                <span class="dash-kpi-lbl">${fn.t("Best Score", "सर्वश्रेष्ठ स्कोर")}</span>
              </div>
              <div class="dash-kpi-cell">
                <span class="dash-kpi-val">${questionsSolved}</span>
                <span class="dash-kpi-lbl">${fn.t("Questions Solved", "हल प्रश्न")}</span>
              </div>
            </div>
            ${subjectFocusMins > 0 || mistakeCount > 0 ? `
              <div class="sub-detail-meta-pills">
                ${subjectFocusMins > 0 ? `<span class="sub-detail-meta-pill">⏱ ${subjectFocusMins} ${fn.t("min focused", "मिनट फ़ोकस")}</span>` : ""}
                ${mistakeCount > 0 ? `<span class="sub-detail-meta-pill warn">📕 ${mistakeCount} ${mistakeCount === 1 ? fn.t("mistake logged", "गलती दर्ज") : fn.t("mistakes logged", "गलतियाँ दर्ज")}</span>` : ""}
              </div>
            ` : ""}
            <div class="sub-detail-section">
              <div class="topic-rank-head weak">⚠ ${fn.t("Weak Topics", "कमज़ोर टॉपिक")} (${weakTopics.length})</div>
              ${weakTopics.length === 0 ? `<div class="sub-detail-empty">${fn.t("No weak topics detected yet. Attempt quizzes or tests to see weak topics here.", "अभी कोई कमज़ोर टॉपिक नहीं मिला। क्विज़ या टेस्ट देने पर कमज़ोर टॉपिक यहाँ दिखेंगे।")}</div>` : `
                <div class="sub-detail-topic-list">
                  ${weakTopics.map((t) => `
                    <div class="topic-rank-item">
                      <div style="min-width:0;flex:1;">
                        <div class="sub-detail-topic-name${isUr ? " rtl-urdu" : ""}"${isUr ? ' dir="rtl" lang="ur"' : ""}>${fn.esc(t.topic)}</div>
                        <div class="sub-detail-topic-meta">${t.correct}/${t.total} ${fn.t("correct", "सही")}</div>
                        <div class="topic-meter-track"><div class="topic-meter-fill ${t.pct < 50 ? "weak" : "mid"}" style="width:${Math.max(8, t.pct)}%;"></div></div>
                      </div>
                      <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                        <span class="sub-detail-topic-pct weak">${t.pct}%</span>
                        <button type="button" class="btn btn-sm" data-portal-sub-weak-fix="${fn.esc(subObj.id)}" data-portal-sub-weak-ch="${t.sampleChapterId}" style="padding:3px 8px;font-size:10.6px;">${fn.t("Fix", "अभ्यास")}</button>
                      </div>
                    </div>
                  `).join("")}
                </div>
              `}
            </div>
            <div class="sub-detail-section">
              <div class="topic-rank-head strong">🏆 ${fn.t("Strong Topics", "मज़बूत टॉपिक")} (${strongTopics.length})</div>
              ${strongTopics.length === 0 ? `<div class="sub-detail-empty">${fn.t("Score 75%+ on topics to build your strong topics list.", "75%+ सटीकता वाले मज़बूत टॉपिक यहाँ दिखेंगे।")}</div>` : `
                <div class="sub-detail-topic-list">
                  ${strongTopics.map((t) => `
                    <div class="topic-rank-item">
                      <div style="min-width:0;flex:1;">
                        <div class="sub-detail-topic-name${isUr ? " rtl-urdu" : ""}"${isUr ? ' dir="rtl" lang="ur"' : ""}>${fn.esc(t.topic)}</div>
                        <div class="sub-detail-topic-meta">${t.correct}/${t.total} ${fn.t("correct", "सही")}</div>
                        <div class="topic-meter-track"><div class="topic-meter-fill strong" style="width:${t.pct}%;"></div></div>
                      </div>
                      <span class="sub-detail-topic-pct strong">${t.pct}%</span>
                    </div>
                  `).join("")}
                </div>
              `}
            </div>
          </div>
          <div class="sub-detail-actions">
            <button type="button" class="btn btn-sm" data-portal-sub-modal-notes="${fn.esc(subObj.id)}" data-portal-sub-modal-ch="${openChId}">📖 ${fn.t("Notes", "नोट्स")}</button>
            <button type="button" class="btn btn-sm" data-portal-sub-modal-rev="${fn.esc(subObj.id)}">⚡ ${fn.t("Revision", "रिवीज़न")}</button>
            <button type="button" class="btn btn-primary btn-sm" data-portal-sub-modal-practice="${fn.esc(subObj.id)}">🎯 ${fn.t("Practice", "अभ्यास")}</button>
          </div>
        </div>
      </div>
    `;
    }
    function renderPortalStreakModalHtml() {
      if (!state.portalStreakModalOpen) return "";
      const kpi = fn.computeOverallStats();
      const dp = fn.getDailyProgressPortal();
      const streak7 = fn.getSevenDayStreakPortal();
      const solvedToday = (dp.cardsReviewed || 0) + (dp.testsDone || 0) * 10;
      const pct = Math.min(100, Math.round(solvedToday / Math.max(1, state.targetDailyGoal) * 100));
      return `
      <div class="onboarding-backdrop" id="portalStreakBackdrop">
        <div class="onboarding-modal">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
            <div style="font-size:15.5px;font-weight:900;">🔥 ${Math.max(1, kpi.streakDays)} ${fn.t("Day Study Streak", "दिन लगातार अध्ययन")}</div>
            <button type="button" class="btn btn-sm" id="btnClosePortalStreak">✕</button>
          </div>
          <div class="streak-days" style="margin-bottom:12px;">
            ${streak7.map((d) => `<div class="streak-day ${d.active ? "active" : ""} ${d.isToday ? "today" : ""}"><span class="streak-day-lbl">${fn.esc(d.dayShort)}</span><span class="streak-day-dot">${d.active ? "🔥" : d.dateNum}</span></div>`).join("")}
          </div>
          <div style="padding:10px;border-radius:10px;border:1px solid var(--border);background:var(--bg);margin-bottom:10px;">
            <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:800;margin-bottom:5px;">
              <span>🎯 ${fn.t("Daily Goal Progress", "दैनिक लक्ष्य प्रगति")}</span>
              <span style="color:var(--brand);">${solvedToday}/${state.targetDailyGoal} (${pct}%)</span>
            </div>
            ${solvedToday === 0 ? `<div style="font-size:11.6px;color:var(--muted);padding:4px 0;">🌱 ${fn.t("0 questions/cards completed today — start a quick revision set or test to kick off today's streak!", "आज अभी तक 0 प्रश्न/कार्ड हुए हैं — स्ट्रीक शुरू करने के लिए तुरंत अभ्यास या टेस्ट खोलें!")}</div>` : `<div class="bar-track" style="margin:0;"><div class="bar-fill ${pct >= 100 ? "high" : "mid"}" style="width:${pct}%;"></div></div>`}
          </div>
          <div style="display:flex;justify-content:flex-end;">
            <button type="button" class="btn btn-primary btn-sm" id="btnStreakPracticeNow">🚀 ${fn.t("Practice Daily Target", "दैनिक लक्ष्य अभ्यास")}</button>
          </div>
        </div>
      </div>
    `;
    }
    function getPortalOnboardingStepKeys() {
      return ["profile", "medium", "goal", "boardClass", "target", "overview"];
    }
    const PORTAL_OB_DISTRICTS_BY_STATE = {
      "Bihar": ["Araria", "Arwal", "Aurangabad", "Banka", "Begusarai", "Bhagalpur", "Bhojpur", "Buxar", "Darbhanga", "East Champaran", "Gaya", "Gopalganj", "Jamui", "Jehanabad", "Kaimur", "Katihar", "Khagaria", "Kishanganj", "Lakhisarai", "Madhepura", "Madhubani", "Munger", "Muzaffarpur", "Nalanda", "Nawada", "Patna", "Purnia", "Rohtas", "Saharsa", "Samastipur", "Saran", "Sheikhpura", "Sheohar", "Sitamarhi", "Siwan", "Supaul", "Vaishali", "West Champaran"],
      "Delhi": ["Central Delhi", "East Delhi", "New Delhi", "North Delhi", "North East Delhi", "North West Delhi", "Shahdara", "South Delhi", "South East Delhi", "South West Delhi", "West Delhi"],
      "Jharkhand": ["Bokaro", "Chatra", "Deoghar", "Dhanbad", "Dumka", "East Singhbhum", "Garhwa", "Giridih", "Godda", "Gumla", "Hazaribag", "Jamtara", "Khunti", "Koderma", "Latehar", "Lohardaga", "Pakur", "Palamu", "Ramgarh", "Ranchi", "Sahibganj", "Seraikela Kharsawan", "Simdega", "West Singhbhum"],
      "West Bengal": ["Alipurduar", "Bankura", "Birbhum", "Cooch Behar", "Dakshin Dinajpur", "Darjeeling", "Hooghly", "Howrah", "Jalpaiguri", "Jhargram", "Kalimpong", "Kolkata", "Malda", "Murshidabad", "Nadia", "North 24 Parganas", "Paschim Bardhaman", "Paschim Medinipur", "Purba Bardhaman", "Purba Medinipur", "Purulia", "South 24 Parganas", "Uttar Dinajpur"],
      "Haryana": ["Ambala", "Bhiwani", "Charkhi Dadri", "Faridabad", "Fatehabad", "Gurugram", "Hisar", "Jhajjar", "Jind", "Kaithal", "Karnal", "Kurukshetra", "Mahendragarh", "Nuh", "Palwal", "Panchkula", "Panipat", "Rewari", "Rohtak", "Sirsa", "Sonipat", "Yamunanagar"],
      "Punjab": ["Amritsar", "Barnala", "Bathinda", "Faridkot", "Fatehgarh Sahib", "Fazilka", "Firozpur", "Gurdaspur", "Hoshiarpur", "Jalandhar", "Kapurthala", "Ludhiana", "Malerkotla", "Mansa", "Moga", "Muktsar", "Pathankot", "Patiala", "Rupnagar", "Sangrur", "SBS Nagar", "SAS Nagar", "Tarn Taran"],
      "Uttarakhand": ["Almora", "Bageshwar", "Chamoli", "Champawat", "Dehradun", "Haridwar", "Nainital", "Pauri Garhwal", "Pithoragarh", "Rudraprayag", "Tehri Garhwal", "Udham Singh Nagar", "Uttarkashi"],
      "Himachal Pradesh": ["Bilaspur", "Chamba", "Hamirpur", "Kangra", "Kinnaur", "Kullu", "Lahaul Spiti", "Mandi", "Shimla", "Sirmaur", "Solan", "Una"]
    };
    const PORTAL_OB_COMP_CLASS_LEVELS = {
      navodaya_jnvst: ["6th", "9th"],
      sainik_school: ["6th", "9th"],
      rms_cet: ["6th", "9th"],
      nmms_scholarship: ["8th"],
      junior_olympiads: ["8th", "9th", "10th"],
      ioqm_imo: ["8th", "9th", "10th", "11th", "12th"],
      simultala: ["6th"],
      amu_entrance: ["6th", "9th", "11th"],
      jmi_entrance: ["6th", "9th", "11th"],
      emrs_selection: ["6th", "9th"],
      private_school_olympiads: ["6th", "7th", "8th", "9th", "10th"]
    };
    const PORTAL_OB_SUBJECT_LABELS = {
      science: { en: "Science", hi: "विज्ञान", icon: "🔬" },
      socialscience: { en: "Social Science", hi: "सामाजिक विज्ञान", icon: "🌍" },
      sanskrit: { en: "Sanskrit", hi: "संस्कृत", icon: "🕉️" },
      physics: { en: "Physics", hi: "भौतिकी", icon: "⚡" },
      chemistry: { en: "Chemistry", hi: "रसायन विज्ञान", icon: "🧪" },
      mathematics: { en: "Mathematics", hi: "गणित", icon: "📐" },
      biology: { en: "Biology", hi: "जीव विज्ञान", icon: "🧬" },
      english: { en: "English", hi: "अंग्रेज़ी", icon: "📘" },
      hindi: { en: "Hindi", hi: "हिंदी", icon: "📙" },
      urdu: { en: "Urdu", hi: "اردو", icon: "📗" },
      history: { en: "History", hi: "इतिहास", icon: "📜" },
      politicalscience: { en: "Political Science", hi: "राजनीति विज्ञान", icon: "🗳️" },
      economics: { en: "Economics", hi: "अर्थशास्त्र", icon: "📈" },
      geography: { en: "Geography", hi: "भूगोल", icon: "🌍" },
      psychology: { en: "Psychology", hi: "मनोविज्ञान", icon: "🧠" },
      sociology: { en: "Sociology", hi: "समाजशास्त्र", icon: "👥" },
      philosophy: { en: "Philosophy", hi: "दर्शनशास्त्र", icon: "💭" },
      homescience: { en: "Home Science", hi: "गृह विज्ञान", icon: "🏠" },
      finearts: { en: "Fine Arts", hi: "चित्रकला", icon: "🎨" },
      accountancy: { en: "Accountancy", hi: "लेखाशास्त्र", icon: "🧾" },
      businessstudies: { en: "Business Studies", hi: "व्यावसायिक अध्ययन", icon: "💼" },
      computerscience: { en: "Computer Science", hi: "कंप्यूटर विज्ञान", icon: "💻" }
    };
    function portalObSubjectLabel(base, isEn) {
      const row = PORTAL_OB_SUBJECT_LABELS[base] || { en: base, hi: base, icon: "📘" };
      return `${row.icon} ${isEn ? row.en : row.hi}`;
    }
    // Maximum total subjects allowed for senior streams (Arts, Commerce, Science). Adjust as needed.
    const MAX_SUBJECTS = 8;
    function getPortalObStreamSpec(stream) {
      if (stream === "neet") return { locked: ["physics", "chemistry", "biology", "english"], checks: ["mathematics"], defaultChecks: [] };
      if (stream === "jee") return { locked: ["physics", "chemistry", "mathematics", "english"], checks: ["biology"], defaultChecks: [] };
      if (stream === "arts") return { locked: ["english", "history", "politicalscience", "economics"], checks: ["mathematics"], defaultChecks: [], comingSoon: ["geography", "psychology", "sociology", "philosophy", "homescience", "finearts"] };
      if (stream === "commerce") return { locked: ["english", "economics"], checks: ["mathematics"], defaultChecks: ["mathematics"], comingSoon: ["accountancy", "businessstudies", "computerscience"] };
      return { locked: ["physics", "chemistry", "english"], checks: ["mathematics", "biology"], defaultChecks: ["mathematics", "biology"] };
    }
    function portalObSubjectId(base, draft) {
      if (base === "history" || base === "politicalscience" || base === "economics") {
        return base + ((String((draft && draft.classLevel) || "12th").match(/\d+/) || ["12"])[0]);
      }
      return base + fn.portalClassSuffix(draft && draft.classLevel, draft && draft.board);
    }
    function buildPortalObBiharSubjects(draft) {
      if (!draft) return;
      const cNum = (String(draft.classLevel || "10th").match(/\d+/) || ["10"])[0];
      const bases = ["physics", "chemistry", "biology", "mathematics", "socialscience", "english"];
      if (draft.biharSecondLang === "sanskrit" || draft.biharSecondLang === "urdu") bases.push("hindi", draft.biharSecondLang);
      draft.enabledSubjects = bases.map((b) => b + cNum);
    }
    function buildPortalObStreamSubjects(draft, preserve) {
      if (!draft) return;
      const spec = getPortalObStreamSpec(draft.stream);
      const lang = draft.languageSubject === "urdu" ? "urdu" : "hindi";
      const prevBases = preserve && Array.isArray(draft.enabledSubjects) ? new Set(draft.enabledSubjects.map((id) => fn.baseSubjectIdPortal(id))) : null;
      const bases = [...spec.locked, lang];
      spec.checks.forEach((b) => {
        if (prevBases ? prevBases.has(b) : spec.defaultChecks.includes(b)) bases.push(b);
      });
      draft.enabledSubjects = [...new Set(bases)].map((b) => portalObSubjectId(b, draft));
    }
    function renderPortalOnboardingWizardHtml() {
      if (!state.portalOnboardingOpen) return "";
      if (fn.isPortalAuthGateRequired()) return "";
      const d = state.portalOnboardingDraft;
      const obT = (en, hi) => d.studyMedium === "en" ? en : hi;
      const stepKeys = getPortalOnboardingStepKeys();
      const totalSteps = stepKeys.length;
      if (state.portalOnboardingStep > totalSteps) state.portalOnboardingStep = totalSteps;
      if (state.portalOnboardingStep < 1) state.portalOnboardingStep = 1;
      const step = state.portalOnboardingStep;
      const stepKey = stepKeys[step - 1];
      const progressPct = Math.round(step / totalSteps * 100);
      if (state.portalObHistoryStep !== step) {
        const prevObHistoryStep = state.portalObHistoryStep || 0;
        state.portalObHistoryStep = step;
        if (step > prevObHistoryStep) {
          try { history.pushState({ portalObStep: step }, "", location.href); } catch (_e) {}
        }
      }
      const obSfx = fn.portalClassSuffix(d.classLevel, d.board);
      const isUnder10Ob = d.classLevel === "6th" || d.classLevel === "7th" || d.classLevel === "8th" || d.classLevel === "9th" || d.classLevel === "10th";
      const subOpts = isUnder10Ob ? [
        { id: `science${obSfx}`, lbl: obT("🔬 Science", "🔬 विज्ञान") },
        { id: `mathematics${obSfx}`, lbl: obT("📐 Mathematics", "📐 गणित") },
        { id: `social_science${obSfx}`, lbl: obT("🌍 Social Science", "🌍 सामाजिक विज्ञान") },
        { id: `english${obSfx}`, lbl: obT("📘 English", "📘 अंग्रेज़ी") },
        { id: `hindi${obSfx}`, lbl: obT("📙 Hindi", "📙 हिंदी") },
        { id: `urdu${obSfx}`, lbl: obT("📗 Urdu (اردو)", "📗 उर्दू (اردو)") }
      ] : [
        { id: `biology${obSfx}`, lbl: obT("🧬 Biology", "🧬 जीव विज्ञान") },
        { id: `mathematics${obSfx}`, lbl: obT("📐 Mathematics", "📐 गणित") },
        { id: `physics${obSfx}`, lbl: obT("⚡ Physics", "⚡ भौतिकी") },
        { id: `chemistry${obSfx}`, lbl: obT("🧪 Chemistry", "🧪 रसायन विज्ञान") },
        { id: `english${obSfx}`, lbl: obT("📘 English", "📘 अंग्रेज़ी") },
        { id: `hindi${obSfx}`, lbl: obT("📙 Hindi", "📙 हिंदी") },
        { id: `urdu${obSfx}`, lbl: obT("📗 Urdu (اردو)", "📗 उर्दू (اردو)") }
      ];
      const goalOpts = [
        { id: "board", title: obT("🏫 School Boards (Class 6–12)", "🏫 स्कूल बोर्ड (कक्षा 6–12)"), sub: "BSEB · CBSE · ICSE · State Board" },
        { id: "entrance", title: obT("🔬 Entrance: NEET / JEE / IAT / CUET", "🔬 प्रवेश परीक्षा: NEET / JEE / IAT / CUET"), sub: obT("Class 11–12+ Competitive Entrance", "कक्षा 11–12+ प्रवेश तैयारी") },
        { id: "competitive", title: obT("🏆 Competitive: Olympiads / JNVST / NTSE", "🏆 प्रतियोगी: ओलंपियाड / JNVST / NTSE"), sub: obT("Class 6–10 Scholarship & Exam Tracks", "छात्रवृत्ति एवं प्रतियोगी परीक्षा") }
      ];
      const boardOpts = ["BSEB", "CBSE", "ICSE", "State Board"];
      const classOpts = ["12th", "11th", "10th", "9th", "8th", "7th", "6th"];
      const streamOpts = isUnder10Ob ? [] : [
        { id: "pcmb", lbl: "PCMB" },
        { id: "pcm", lbl: "PCM" },
        { id: "pcb", lbl: "PCB" },
        { id: "custom", lbl: obT("Custom", "कस्टम") }
      ];
      const obTracks = _sharedGetTracksForProfile ? _sharedGetTracksForProfile(d.goalCategory || "board", d.classLevel || "12th", d.board || "BSEB") : [];
      const obAutoFetchOn = _sharedIsOfficialNoticeAutofetchEligible ? _sharedIsOfficialNoticeAutofetchEligible({ classLevel: d.classLevel || "12th", board: d.board || "BSEB", goalCategory: d.goalCategory || "board", targetTrackId: d.targetTrackId || "" }) : true;
      const obDistricts = ["Patna", "Gaya", "Muzaffarpur", "Bhagalpur", "Darbhanga", "Purnia", "Samastipur", "Begusarai", "Saran", "Nalanda", "Vaishali", "Rohtas", "Munger", "East Champaran", "West Champaran", "Madhubani", "Siwan", "Gopalganj", "Saharsa", "Katihar", "Bhojpur", "Aurangabad", "New Delhi", "Bengaluru", "Kota", "Prayagraj", "Other / India"];
      const obStates = ["Bihar", "Uttar Pradesh", "Madhya Pradesh", "Delhi", "Jharkhand", "West Bengal", "Odisha", "Assam", "Haryana", "Punjab", "Rajasthan", "Gujarat", "Maharashtra", "Chhattisgarh", "Uttarakhand", "Himachal Pradesh", "Karnataka", "Tamil Nadu", "Andhra Pradesh", "Telangana", "Kerala", "Goa", "Other / India"];
      const obDistrictOptions = PORTAL_OB_DISTRICTS_BY_STATE[d.studentState] || obDistricts;
      const qGoal = Math.max(10, Math.min(60, Number(d.dailyTargetGoal) || 10));
      const cGoal = Math.max(5, Math.min(40, Number(d.cardsGoal) || 5));
      const chGoal = Math.max(1, Math.min(3, Number(d.chaptersGoal) || 1));
      const estMins = Math.round(qGoal * 1.1 + cGoal * 0.5 + chGoal * 15);
      const tierLbl = qGoal >= 50 ? obT("🏆 Rank-1 Sprint", "🏆 रैंक-1 स्प्रिंट") : qGoal >= 35 ? obT("🔥 Topper 90%+", "🔥 टॉपर 90%+") : qGoal >= 20 ? obT("🎯 Board 85%+", "🎯 बोर्ड 85%+") : obT("🌱 Gentle Starter", "🌱 हल्की शुरुआत");
      let body = "";
      if (stepKey === "profile") {
        body = `
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px;">
          ${fn.renderPortalAvatarSvg(d.studentAvatar || "scholar")}
          <div style="min-width:0;">
            <div class="onboarding-title" style="font-size:15.5px;margin-bottom:2px;">${obT("Welcome to AbhyasOS!", "AbhyasOS में स्वागत है!")}</div>
            <div class="onboarding-sub" style="margin-bottom:0;">${obT("Set up your profile to start studying.", "पढ़ाई शुरू करने के लिए प्रोफ़ाइल सेट करें।")}</div>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px;">
          <div>
            <label style="display:block;font-size:11px;font-weight:800;color:var(--muted);margin-bottom:4px;">${obT("Full Name", "पूरा नाम")}</label>
            <input type="text" id="inputPortalObName" maxlength="48" value="${fn.esc(d.studentName)}" placeholder="${obT("Your full name", "आपका पूरा नाम")}" style="width:100%;min-height:44px;padding:9px 11px;border-radius:11px;border:1.5px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:14px;font-weight:600;" />
          </div>
          <div>
            <label style="display:block;font-size:11px;font-weight:800;color:var(--muted);margin-bottom:4px;">${obT("State", "राज्य")}</label>
            <select id="selectPortalObState" style="width:100%;min-height:44px;padding:9px 11px;border-radius:11px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:13.5px;font-weight:600;">
              <option value="" ${!d.studentState ? "selected" : ""}>${obT("Select state", "राज्य चुनें")}</option>
              ${obStates.map((st) => `<option value="${fn.esc(st)}" ${d.studentState === st ? "selected" : ""}>${fn.esc(st)}</option>`).join("")}
            </select>
          </div>
          <div>
            <label style="display:block;font-size:11px;font-weight:800;color:var(--muted);margin-bottom:4px;">${obT("District / City", "ज़िला / शहर")}</label>
            <input type="text" id="selectPortalObDistrict" list="portalObDistrictList" maxlength="48" value="${fn.esc(d.studentDistrict || "")}" placeholder="${obT("Your district / city", "अपना ज़िला / शहर")}" style="width:100%;min-height:44px;padding:9px 11px;border-radius:11px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:13.5px;font-weight:600;" />
            <datalist id="portalObDistrictList">${obDistrictOptions.map((dist) => `<option value="${fn.esc(dist)}"></option>`).join("")}</datalist>
          </div>
        </div>
      `;
      } else if (stepKey === "medium") {
        body = `
        <div class="onboarding-title">📚 ${obT("Study Medium", "अध्ययन माध्यम")}</div>
        <div class="onboarding-sub">${obT("Notes in which language do you want to read?", "आप किस भाषा में नोट्स पढ़ना चाहते हैं?")}</div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <button type="button" class="onboarding-choice-btn ${d.studyMedium === "en" ? "active" : ""}" data-p-ob-med="en" style="min-height:58px;"><strong style="font-size:14px;">English Medium</strong><span style="display:block;font-size:11px;color:var(--muted);margin-top:2px;">NCERT notes &amp; PYQs in English</span></button>
          <button type="button" class="onboarding-choice-btn ${d.studyMedium === "hi" ? "active" : ""}" data-p-ob-med="hi" style="min-height:58px;"><strong style="font-size:14px;">हिंदी माध्यम</strong><span style="display:block;font-size:11px;color:var(--muted);margin-top:2px;">NCERT नोट्स व PYQ हिंदी में</span></button>
        </div>
      `;
      } else if (stepKey === "goal") {
        body = `
        <div class="onboarding-title">🎯 ${obT("What's your goal?", "आपका लक्ष्य क्या है?")}</div>
        <div class="onboarding-sub">${obT("Pick the path that fits you — you can change it later in settings.", "अपने हिसाब का रास्ता चुनें — बाद में Settings से बदल सकते हैं।")}</div>
        <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:8px;">
          ${goalOpts.map(function(g) {
          return `<button type="button" class="onboarding-choice-btn ${d.goalCategory === g.id ? "active" : ""}" data-p-ob-goal="${g.id}"><strong>${fn.esc(g.title)}</strong><span style="display:block;font-size:10.6px;color:var(--muted);margin-top:2px;">${fn.esc(g.sub)}</span></button>`;
        }).join("")}
        </div>
      `;
      } else if (stepKey === "boardClass") {
        const obIsSenior = d.classLevel === "11th" || d.classLevel === "12th" || d.classLevel === "12th+";
        const obBoardChosen = !!state.portalObBoardChosen;
        const obClassChosen = !!state.portalObClassChosen;
        const obStreamChosen = !!state.portalObStreamChosen;
        const obEnabledBases = new Set((d.enabledSubjects || []).map((id) => fn.baseSubjectIdPortal(id)));
        const obSpec = getPortalObStreamSpec(d.stream);
        const obIsEn = d.studyMedium === "en";
        const obSelectStyle = "width:100%;min-height:48px;padding:10px 11px;border-radius:11px;border:1.5px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:14px;font-weight:700;";
        const obFieldLabel = "display:block;font-size:11px;font-weight:800;color:var(--muted);margin-bottom:4px;";
        const obIsEntrance = d.goalCategory === "entrance";
        const obIsCompetitive = d.goalCategory === "competitive";
        const obExamChosen = !!state.portalObExamChosen;
        const obCompTracks = _sharedGetTracksForProfile ? _sharedGetTracksForProfile("entrance", d.classLevel || "6th", d.board || "BSEB") : [];
        const obLockedRowsHtml = obSpec.locked.map((b) => `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:11px;border:1.5px solid var(--border);background:var(--bg);"><span style="font-size:13.5px;font-weight:700;">🔒 ${fn.esc(portalObSubjectLabel(b, obIsEn))}</span><input type="checkbox" checked disabled aria-label="${fn.esc(portalObSubjectLabel(b, obIsEn))}"></div>`).join("");
        const obCheckRowsHtml = obSpec.checks.map((b) => `<label style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:11px;border:1.5px solid var(--border);background:var(--bg);cursor:pointer;"><span style="font-size:13.5px;font-weight:700;">${fn.esc(portalObSubjectLabel(b, obIsEn))}</span><input type="checkbox" data-p-ob-subject-check="${b}" ${obEnabledBases.has(b) ? "checked" : ""} aria-label="${fn.esc(portalObSubjectLabel(b, obIsEn))}"></label>`).join("");
        const obComingSoonRowsHtml = (obSpec.comingSoon || []).map((b) => `<label style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:11px;border:1.5px dashed var(--border);background:var(--bg);cursor:pointer;"><span style="font-size:13.5px;font-weight:700;">${fn.esc(portalObSubjectLabel(b, obIsEn))} <span style="font-size:10px;font-weight:800;color:var(--muted);border:1px solid var(--border);border-radius:999px;padding:3px 8px;white-space:nowrap;margin-left:6px;">${obT("Notes not available", "Notes उपलब्ध नहीं")}</span></span><input type="checkbox" data-p-ob-comingsoon-check="${b}" ${(d.comingSoonSubjects || []).includes(b) ? "checked" : ""} aria-label="${fn.esc(portalObSubjectLabel(b, obIsEn))}"></label>`).join("");
        body = `
        <div class="onboarding-title">${obIsEntrance ? `🎯 ${obT("Entrance Exam & Subjects", "प्रवेश परीक्षा और विषय")}` : obIsCompetitive ? `🏆 ${obT("Olympiad / Competitive Exam", "ओलंपियाड / प्रतियोगी परीक्षा")}` : `🏫 ${obT("Board, Class & Subjects", "बोर्ड, कक्षा और विषय")}`}</div>
        <div class="onboarding-sub">${obIsEntrance ? obT("Exam chunein, fir class aur vishay set karein.", "परीक्षा चुनें, फिर कक्षा और विषय सेट करें।") : obIsCompetitive ? obT("Apna exam chunein — class aur subjects usi ke hisaab se auto-set honge.", "अपना एग्ज़ाम चुनें — कक्षा और विषय उसी के हिसाब से auto-set होंगे।") : obT("Board chunein, fir class — uske baad vishay isi page par set honge.", "बोर्ड चुनें, फिर कक्षा — उसके बाद विषय इसी पेज पर सेट होंगे।")}</div>
        ${obIsEntrance ? `
        <div style="margin-bottom:12px;">
          <label style="${obFieldLabel}">🎯 ${obT("Entrance Exam", "प्रवेश परीक्षा")}</label>
          <select id="selectPortalObExam" style="${obSelectStyle}">
            <option value="" ${!obExamChosen ? "selected" : ""}>${obT("Select exam", "परीक्षा चुनें")}</option>
            <option value="neet_ug" ${d.targetTrackId === "neet_ug" ? "selected" : ""}>🧬 NEET UG</option>
            <option value="jee_main_adv" ${d.targetTrackId === "jee_main_adv" ? "selected" : ""}>⚡ JEE Main &amp; Advanced</option>
            <option value="iiser_iat" ${d.targetTrackId === "iiser_iat" ? "selected" : ""}>🔬 IISER IAT</option>
            <option value="board_neet_jee" ${d.targetTrackId === "board_neet_jee" ? "selected" : ""}>🏫 ${obT("Board + NEET/JEE (Dual)", "बोर्ड + NEET/JEE (दोहरी तैयारी)")}</option>
          </select>
        </div>
        ${obExamChosen ? `
        <div style="margin-bottom:12px;">
          <label style="${obFieldLabel}">${obT("Class", "कक्षा")}</label>
          <select id="selectPortalObEntranceClass" style="${obSelectStyle}">
            <option value="" ${!obClassChosen ? "selected" : ""}>${obT("Select class", "कक्षा चुनें")}</option>
            <option value="11th" ${obClassChosen && d.classLevel === "11th" ? "selected" : ""}>11th</option>
            <option value="12th" ${obClassChosen && d.classLevel === "12th" ? "selected" : ""}>12th</option>
            <option value="12th+" ${obClassChosen && d.classLevel === "12th+" ? "selected" : ""}>12th+ ${obT("(Dropper — Complete)", "(ड्रॉपर — complete)")}</option>
          </select>
        </div>` : ""}
` : obIsCompetitive ? `
        <div style="margin-bottom:12px;">
          <label style="${obFieldLabel}">🏆 ${obT("Olympiad / Competitive Exam", "ओलंपियाड / प्रतियोगी परीक्षा")}</label>
          <select id="selectPortalObCompTrack" style="${obSelectStyle}">
            <option value="" ${!state.portalObCompChosen ? "selected" : ""}>${obT("Select exam", "परीक्षा चुनें")}</option>
            ${obCompTracks.map((tr) => `<option value="${fn.esc(tr.id)}" ${d.targetTrackId === tr.id ? "selected" : ""}>${fn.esc(tr.badge || "🏆")} ${fn.esc(tr.name || tr.id)}</option>`).join("")}
          </select>
        </div>
        ${state.portalObCompChosen ? `
        <div style="margin-bottom:12px;">
          <label style="${obFieldLabel}">${obT("Class", "कक्षा")}</label>
          <select id="selectPortalObCompClass" style="${obSelectStyle}">
            <option value="" ${!state.portalObCompClassChosen ? "selected" : ""}>${obT("Select class", "कक्षा चुनें")}</option>
            ${(PORTAL_OB_COMP_CLASS_LEVELS[d.targetTrackId] || []).map((c) => `<option value="${c}" ${d.classLevel === c ? "selected" : ""}>${c}</option>`).join("")}
          </select>
        </div>` : ""}` : `
        <div style="margin-bottom:12px;">
          <label style="${obFieldLabel}">${obT("Board", "बोर्ड")}</label>
          <select id="selectPortalObBoard" style="${obSelectStyle}">
            <option value="" ${!obBoardChosen ? "selected" : ""}>${obT("Select board", "बोर्ड चुनें")}</option>
            ${boardOpts.map((b) => `<option value="${fn.esc(b)}" ${obBoardChosen && d.board === b ? "selected" : ""}>${fn.esc(b)}</option>`).join("")}
          </select>
        </div>`}
        ${obBoardChosen && !obIsEntrance && !obIsCompetitive ? `
        <div style="margin-bottom:12px;">
          <label style="${obFieldLabel}">${obT("Class", "कक्षा")}</label>
          <select id="selectPortalObClass" style="${obSelectStyle}">
            <option value="" ${!obClassChosen ? "selected" : ""}>${obT("Select class", "कक्षा चुनें")}</option>
            ${classOpts.map((c) => `<option value="${fn.esc(c)}" ${obClassChosen && d.classLevel === c ? "selected" : ""}>${fn.esc(c)}</option>`).join("")}
          </select>
        </div>` : ""}
        ${obBoardChosen && !obIsEntrance && !obIsCompetitive && obClassChosen && obIsSenior ? `
        <div style="margin-bottom:12px;">
          <label style="${obFieldLabel}">🧪 ${obT("Stream (Class 11–12)", "संकाय (कक्षा 11–12)")}</label>
          <select id="selectPortalObStream" style="${obSelectStyle}">
            <option value="" ${!obStreamChosen ? "selected" : ""}>${obT("Select stream", "संकाय चुनें")}</option>
            <option value="science" ${obStreamChosen && d.stream === "science" ? "selected" : ""}>🔬 ${obT("Science", "विज्ञान")}</option>
            <option value="arts" ${obStreamChosen && d.stream === "arts" ? "selected" : ""}>📜 ${obT("Arts", "कला")}</option>
            <option value="commerce" ${obStreamChosen && d.stream === "commerce" ? "selected" : ""}>📈 ${obT("Commerce", "वाणिज्य")}</option>
          </select>
        </div>` : ""}
        ${obBoardChosen && !obIsEntrance && !obIsCompetitive && obClassChosen && obIsSenior && obStreamChosen ? `
        <div style="display:flex;flex-direction:column;gap:7px;margin-bottom:12px;">
          <div style="${obFieldLabel}">⚛️ ${obT("Subjects", "विषय")}</div>
          ${obLockedRowsHtml}
          ${obCheckRowsHtml}
          ${obComingSoonRowsHtml}
        </div>` : ""}
        ${obBoardChosen && !obIsEntrance && !obIsCompetitive && obClassChosen && !obIsSenior ? `
        ${d.board === "BSEB" ? `
        <div style="display:flex;flex-direction:column;gap:7px;margin-bottom:12px;">
          <div style="${obFieldLabel}">⚛️ ${obT("Subjects", "विषय")}</div>
          ${["science", "mathematics", "socialscience", "english"].map((b) => `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:11px;border:1.5px solid var(--border);background:var(--bg);"><span style="font-size:13.5px;font-weight:700;">🔒 ${fn.esc(portalObSubjectLabel(b, obIsEn))}</span><input type="checkbox" checked disabled aria-label="${fn.esc(portalObSubjectLabel(b, obIsEn))}"></div>`).join("")}
          ${state.portalObBiharLangChosen ? `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:11px;border:1.5px solid var(--border);background:var(--bg);"><span style="font-size:13.5px;font-weight:700;">🔒 ${fn.esc(portalObSubjectLabel("hindi", obIsEn))}</span><input type="checkbox" checked disabled aria-label="${fn.esc(portalObSubjectLabel("hindi", obIsEn))}"></div>` : ""}
        </div>
        <div>
          <label style="${obFieldLabel}">🗣️ ${obT("Second Language", "दूसरी भाषा")}</label>
          <select id="selectPortalObBiharLang" style="${obSelectStyle}">
            <option value="" selected>${obT("Select Sanskrit / Urdu", "संस्कृत / उर्दू चुनें")}</option>
            <option value="sanskrit">🕉️ ${obT("Sanskrit", "संस्कृत")}</option>
            <option value="urdu">📗 ${obT("Urdu", "اردو")}</option>
          </select>
        </div>` : `
        <div style="margin-bottom:12px;">
          <div style="${obFieldLabel}">⚛️ ${obT("Subjects — tap to select", "विषय — चुनने के लिए टैप करें")}</div>
          <div class="onboarding-choice-grid">
            ${subOpts.filter((s) => { const b = fn.baseSubjectIdPortal(s.id); return b !== "hindi" && b !== "urdu"; }).map((s) => `<button type="button" class="onboarding-choice-btn ${d.enabledSubjects.includes(s.id) ? "active" : ""}" data-p-ob-sub="${s.id}" style="min-height:50px;"><strong style="font-size:13px;">${d.enabledSubjects.includes(s.id) ? "✓ " : ""}${fn.esc(s.lbl)}</strong></button>`).join("")}
          </div>
        </div>`}` : ""}
        ${obBoardChosen && !obIsEntrance && !obIsCompetitive && obClassChosen && ((!obIsSenior && d.board !== "BSEB") || obStreamChosen) ? `
        <div>
          <label style="${obFieldLabel}">🗣️ ${obT("Language Subject", "भाषा विषय")}</label>
          <select id="selectPortalObLanguage" style="${obSelectStyle}">
            <option value="" selected>${obT("Select language to continue", "आगे बढ़ने के लिए भाषा चुनें")}</option>
            <option value="hindi">📙 ${obT("Hindi", "हिंदी")}</option>
            <option value="urdu">📗 ${obT("Urdu", "اردو")}</option>
          </select>
        </div>` : ""}
      `;
      } else if (stepKey === "target") {
        const obPresets = [
          { id: "gentle", icon: "🌱", en: "Gentle Starter", hi: "हल्का स्टार्टर", q: 10, cards: 5, ch: 1 },
          { id: "board", icon: "🎯", en: "Board 85%+", hi: "बोर्ड 85%+", q: 25, cards: 10, ch: 1 },
          { id: "topper", icon: "🔥", en: "Topper 90%+", hi: "टॉपर 90%+", q: 40, cards: 15, ch: 2 }
        ];
        const obIsCustomMode = !!state.portalObTargetCustom;
        const obPresetEst = (p) => Math.round(p.q * 1.1 + p.cards * 0.5 + p.ch * 15);
        body = `
        <div class="onboarding-title">🌱 ${obT("Your Daily Target", "आपका दैनिक लक्ष्य")}</div>
        <div class="onboarding-sub">${obT("Ek level chunein, ya custom target khud set karein.", "एक लेवल चुनें, या कस्टम लक्ष्य खुद सेट करें।")}</div>
        <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px;">
          ${obPresets.map((p) => { const isActive = !obIsCustomMode && qGoal === p.q && cGoal === p.cards && chGoal === p.ch; return `<button type="button" class="onboarding-choice-btn ${isActive ? "active" : ""}" data-p-ob-level="${p.id}" style="min-height:58px;"><strong style="font-size:14px;">${p.icon} ${obT(p.en, p.hi)}</strong><span style="display:block;font-size:11px;color:var(--muted);margin-top:2px;">${p.q} ${obT("Qs", "प्रश्न")} · ${p.cards} ${obT("cards", "कार्ड")} · ${p.ch} ${obT("chapter", "अध्याय")} · ⏱ ~${obPresetEst(p)} ${obT("min/day", "मिनट/दिन")}</span></button>`; }).join("")}
          <button type="button" class="onboarding-choice-btn ${obIsCustomMode ? "active" : ""}" data-p-ob-custom="1" style="min-height:58px;border-style:dashed;"><strong style="font-size:14px;">✏️ ${obT("Custom Target", "कस्टम लक्ष्य")}</strong><span style="display:block;font-size:11px;color:var(--muted);margin-top:2px;">${obT("Sliders se apna target khud set karein", "स्लाइडर से अपना लक्ष्य खुद सेट करें")}</span></button>
        </div>
        ${obIsCustomMode ? `
        <div class="onboarding-backdrop" id="portalObCustomBackdrop" style="z-index:2300;">
          <div class="onboarding-modal" style="max-width:400px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
              <div style="font-size:14.5px;font-weight:900;color:var(--ink);">✏️ ${obT("Custom Target", "कस्टम लक्ष्य")}</div>
              <button type="button" class="btn btn-sm" id="btnPortalObCustomClose" aria-label="${obT("Close", "बंद करें")}">✕</button>
            </div>
            <div class="ob-slider-card">
              <div class="ob-slider-header">
                <span class="ob-slider-title">🎯 ${obT("Daily Practice Questions", "दैनिक अभ्यास प्रश्न")}</span>
                <span class="ob-slider-val" id="pObValQuestions">${qGoal} ${obT("Qs/day", "प्रश्न/दिन")}</span>
              </div>
              <input type="range" class="ob-range-input" id="sliderPortalObQuestions" min="10" max="60" step="5" value="${qGoal}" />
            </div>
            <div class="ob-slider-card">
              <div class="ob-slider-header">
                <span class="ob-slider-title">⚡ ${obT("Revision Flashcards", "रिवीजन फ्लैशकार्ड")}</span>
                <span class="ob-slider-val" id="pObValCards">${cGoal} ${obT("cards/day", "कार्ड/दिन")}</span>
              </div>
              <input type="range" class="ob-range-input" id="sliderPortalObCards" min="5" max="40" step="5" value="${cGoal}" />
            </div>
            <div class="ob-slider-card">
              <div class="ob-slider-header">
                <span class="ob-slider-title">📖 ${obT("Unread Chapters Goal", "अपठित अध्याय लक्ष्य")}</span>
                <span class="ob-slider-val" id="pObValChapters">${chGoal} ${obT("ch/day", "अध्याय/दिन")}</span>
              </div>
              <input type="range" class="ob-range-input" id="sliderPortalObChapters" min="1" max="3" step="1" value="${chGoal}" />
            </div>
            <div class="ob-tier-banner">
              <span id="pObTierLabel">${tierLbl}</span>
              <span id="pObEstTime">⏱ ~${estMins} ${obT("min / day", "मिनट / दिन")}</span>
            </div>
          </div>
        </div>` : ""}
      `;
      } else {
        const obGoalLbl = (goalOpts.find((g) => g.id === d.goalCategory) || {}).title || d.goalCategory || "—";
        const obStreamLblMap = { science: obT("Science", "विज्ञान"), arts: obT("Arts", "कला"), commerce: obT("Commerce", "वाणिज्य"), neet: "NEET UG", jee: "JEE Main & Advanced", pcmb: "PCMB", pcm: "PCM", pcb: "PCB", custom: obT("Custom", "कस्टम") };
        const obStreamLbl = obStreamLblMap[d.stream] || d.stream || "";
        const obTrackId = d.targetTrackId || (_sharedPickDefaultTrackForProfile ? _sharedPickDefaultTrackForProfile(d.goalCategory || "board", d.board || "BSEB", d.classLevel || "12th") : "");
        let obTrackObj = obTracks.find((tr) => tr.id === obTrackId);
        if (!obTrackObj && d.goalCategory === "competitive" && _sharedGetTracksForProfile) {
          obTrackObj = _sharedGetTracksForProfile("entrance", d.classLevel || "6th", d.board || "BSEB").find((tr) => tr.id === d.targetTrackId);
        }
        const obSubjectLbls = (d.enabledSubjects || []).map((sid) => {
          const match = subOpts.find((s) => s.id === sid);
          return match ? match.lbl : portalObSubjectLabel(fn.baseSubjectIdPortal(sid), d.studyMedium === "en");
        });
        const obRows = [
          [obT("Name", "नाम"), d.studentName || "—"],
          [obT("State", "राज्य"), d.studentState || "—"],
          [obT("District", "ज़िला"), d.studentDistrict || "—"],
          [obT("Medium", "माध्यम"), d.studyMedium === "en" ? "English" : "हिंदी"],
          [obT("Goal", "लक्ष्य"), obGoalLbl]
        ];
        if (d.goalCategory !== "competitive") obRows.push([obT("Board", "बोर्ड"), d.board || "—"]);
        obRows.push([obT("Class", "कक्षा"), d.classLevel || "—"]);
        if (d.goalCategory === "board" && state.portalObStreamChosen && obStreamLbl) obRows.push([obT("Stream", "संकाय"), obStreamLbl]);
        if (obTrackObj) obRows.push([obT("Exam Track", "परीक्षा ट्रैक"), obTrackObj.name || obTrackObj.id]);
        obRows.push([obT("Subjects", "विषय"), obSubjectLbls.length > 0 ? obSubjectLbls.join(", ") : "—"]);
        obRows.push([obT("Daily Target", "दैनिक लक्ष्य"), `${qGoal} ${obT("Qs", "प्रश्न")} · ${cGoal} ${obT("cards", "कार्ड")} · ${chGoal} ${obT("chapters", "अध्याय")} (~${estMins} ${obT("min/day", "मिनट/दिन")})`]);
        body = `
        <div class="onboarding-title">✅ ${obT("Review Your Setup", "अपना सेटअप देखें")}</div>
        <div class="onboarding-sub">${obT("Sab sahi hai to Start dabao — peeche jaakar kabhi bhi badal sakte ho.", "सब सही है तो शुरू करें दबाएँ — पीछे जाकर कभी भी बदल सकते हैं।")}</div>
        <div style="border:1px solid var(--border);border-radius:12px;background:var(--bg);padding:2px 12px;">
          ${obRows.map((r, ri) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:9px 0;${ri < obRows.length - 1 ? "border-bottom:1px solid var(--border);" : ""}"><span style="font-size:12px;color:var(--muted);flex-shrink:0;">${fn.esc(r[0])}</span><span style="font-size:13px;font-weight:700;color:var(--ink);text-align:right;min-width:0;">${fn.esc(r[1])}</span></div>`).join("")}
        </div>
        <div class="ob-tier-banner" style="margin-top:10px;">
          <span>${fn.esc(tierLbl)}</span>
          <span>⏱ ~${estMins} ${obT("min / day", "मिनट / दिन")}</span>
        </div>
      `;
      }
      return `
      <div class="onboarding-backdrop" id="portalOnboardingBackdrop">
        <div class="onboarding-modal">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <span style="font-size:11px;font-weight:900;color:var(--brand);">${obT(`STEP ${step} OF ${totalSteps}`, `चरण ${step} / ${totalSteps}`)} · ${progressPct}%</span>
          </div>
          <div class="onboarding-progress-track"><div class="onboarding-progress-fill" style="width:${progressPct}%;"></div></div>
          ${step === 1 && state.portalGoogleAuth && state.portalGoogleAuth.signedIn ? `
            <div style="margin:8px 0 12px;padding:7px 11px;border-radius:999px;border:1px solid rgba(16,185,129,0.35);background:rgba(16,185,129,0.08);">
              <div style="font-size:12px;font-weight:700;color:#10b981;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">✓ ${obT("Signed in as", "लॉगिन है:")} ${fn.esc(state.portalGoogleAuth.email || state.portalGoogleAuth.displayName || "Student")}</div>
            </div>
          ` : step === 1 && !state.portalGuestMode ? `
            <div style="margin:8px 0 12px;padding:11px;border-radius:12px;border:1px solid var(--border);background:color-mix(in srgb, var(--brand) 6%, var(--bg));">
              <div style="font-size:12.5px;font-weight:800;color:var(--ink);margin-bottom:3px;">☁️ ${obT("Save your progress in the cloud", "अपनी प्रगति क्लाउड में सेव करें")}</div>
              <div style="font-size:11.5px;color:var(--muted);margin-bottom:9px;">${obT("Sign in so your chapters, XP, and tests stay safe on every device.", "साइन इन करें ताकि अध्याय, XP और टेस्ट हर डिवाइस पर सुरक्षित रहें।")}</div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="btn btn-primary btn-sm" id="btnPortalObGoogleSignIn" style="flex:1;">🔐 ${obT("Continue with Google", "Google से लॉगिन करें")}</button>
                <button type="button" class="btn btn-sm" id="btnPortalObOtherAuth">${obT("Other options", "अन्य विकल्प")}</button>
              </div>
            </div>
          ` : ""}
          <div class="onboarding-step-stage dir-${state.portalOnboardingStepDir}">${body}</div>
          ${stepKey === "overview" ? `<div style="margin-top:12px;padding:10px 12px;border-radius:11px;border:1.5px dashed var(--border);text-align:center;font-size:12px;font-weight:800;color:var(--muted);cursor:pointer;" id="portalObOverviewFinish" role="button" tabindex="0">${obT("👉 Tap here to start studying", "👉 पढ़ाई शुरू करने के लिए यहाँ टैप करें")}</div>` : ""}
        </div>
      </div>
    `;
    }
    function renderPortalTargetWizardControlsHtml(subs, isModal) {
      const p = state.portalTargetPlan;
      return `
      <div class="target-wizard-panel">
        <div class="target-wizard-step-label">1. ${fn.t("Quick Pace Preset", "त्वरित अभ्यास गति")}</div>
        <div class="target-wizard-chips">
          <button type="button" class="target-wizard-chip ${p.pacePreset === "sprint" ? "active" : ""}" data-ptw-preset="sprint">⚡ ${fn.t("30m Sprint (15Q)", "30m स्प्रिंट (15Q)")}</button>
          <button type="button" class="target-wizard-chip ${p.pacePreset === "standard" ? "active" : ""}" data-ptw-preset="standard">🎯 ${fn.t("60m Standard (25Q)", "60m मानक (25Q)")}</button>
          <button type="button" class="target-wizard-chip ${p.pacePreset === "topper" ? "active" : ""}" data-ptw-preset="topper">🏆 ${fn.t("90m Topper (40Q)", "90m टॉपर (40Q)")}</button>
        </div>
        <div class="target-wizard-step-label">2. ${fn.t("Focus Subject", "आज का मुख्य विषय")}</div>
        <div class="target-wizard-chips">
          <button type="button" class="target-wizard-chip ${p.focusSubjectId === "auto" ? "active" : ""}" data-ptw-sub="auto">✨ ${fn.t("Auto", "ऑटो")}</button>
          ${subs.map((s) => `<button type="button" class="target-wizard-chip ${p.focusSubjectId === s.id ? "active" : ""}" data-ptw-sub="${fn.esc(s.id)}">${fn.esc(fn.subjectShortLabel(s))}</button>`).join("")}
        </div>
        <div class="target-wizard-step-label">3. ${fn.t("Daily Volume & Layer", "दैनिक लक्ष्य व स्तर")}</div>
        <div class="target-wizard-chips">
          ${[1, 2, 3].map((n2) => `<button type="button" class="target-wizard-chip ${p.chaptersGoal === n2 ? "active" : ""}" data-ptw-ch="${n2}">${n2} Ch</button>`).join("")}
          ${[10, 20, 30].map((n2) => `<button type="button" class="target-wizard-chip ${p.cardsGoal === n2 ? "active" : ""}" data-ptw-cards="${n2}">${n2} ${fn.t("Cards", "कार्ड")}</button>`).join("")}
          ${[15, 25, 40, 60].map((n2) => `<button type="button" class="target-wizard-chip ${p.questionsGoal === n2 ? "active" : ""}" data-ptw-qs="${n2}">${n2} Q</button>`).join("")}
        </div>
        <div class="target-wizard-chips">
          ${[0, 1, 2, 3, 4].map((l) => `<button type="button" class="target-wizard-chip ${p.practiceLayer === l ? "active" : ""}" data-ptw-layer="${l}">${fn.esc(fn.getPortalTargetLayerLabel(l))}</button>`).join("")}
        </div>
        <div style="display:flex;justify-content:flex-end;">
          <button type="button" class="btn btn-primary btn-sm" id="${isModal ? "btnPortalApplyTargetModal" : "btnPortalSaveTargetWizard"}">✓ ${fn.t("Apply Target Plan", "लक्ष्य योजना लागू करें")}</button>
        </div>
      </div>
    `;
    }
    function renderPortalTargetModalHtml(subs, completedMap, stepsDone, chDone, cardsDone, step1Done, step2Done, step3Done) {
      if (!state.portalTargetModalOpen) return "";
      const p = state.portalTargetPlan;
      const tbPend = typeof fn.loadPortalGamification === "function" ? Number((fn.loadPortalGamification().buffs || {}).targetBonusXpPending || 0) : 0;
      const targetSubObj = fn.getPortalAutoShuffledSubject(subs, completedMap) || subs[0];
      const cdChs = targetSubObj && targetSubObj.chapterSummaries ? targetSubObj.chapterSummaries : [];
      const nextUnreadCh = cdChs.find((c) => !completedMap[`${targetSubObj.id}_${c.id}`]) || cdChs[0];
      const dueTodayCnt = fn.buildDueQueuePortal().length;
      const step1Pct = Math.min(100, Math.round(chDone / p.chaptersGoal * 100));
      const step2Pct = Math.min(100, Math.round(cardsDone / p.cardsGoal * 100));
      return `
      <div class="onboarding-backdrop" id="portalTargetBackdrop">
        <div class="onboarding-modal">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
            <div style="font-size:15px;font-weight:900;">🎯 ${fn.t("Today's 3-Step Target", "आज का 3-चरणीय लक्ष्य")} (${stepsDone}/3)</div>
            <button type="button" class="btn btn-sm" id="btnClosePortalTarget">✕</button>
          </div>
          <div style="font-size:11.2px;color:var(--muted);margin-bottom:10px;">
            🔀 ${fn.t("Auto-Shuffle Focus:", "ऑटो-शफ़ल विषय:")} <strong style="color:var(--brand);">${fn.esc(targetSubObj ? fn.subjectShortLabel(targetSubObj) : "Biology")}</strong>
            ${tbPend > 0 ? `<span style="margin-left:8px;color:var(--ok-ink);font-weight:800;">· 🎡 +${tbPend} XP ${fn.t("Target Boost active", "टारगेट बूस्ट सक्रिय")}</span>` : ""}
          </div>
          <div class="target-steps-timeline">
            <div class="target-step-card ${step1Done ? "done" : ""}">
              <span class="target-step-badge">${step1Done ? "✓" : "1"}</span>
              <div class="target-step-body">
                <div class="target-step-title"><span>${fn.t(`Read ${p.chaptersGoal} Unread Chapter`, `${p.chaptersGoal} अपठित अध्याय पढ़ें`).replace("Unread Chapter", p.chaptersGoal === 1 ? "Unread Chapter" : "Unread Chapters")}</span><span style="font-size:10.8px;color:var(--brand);">${chDone}/${p.chaptersGoal}</span></div>
                <div class="target-step-sub">${fn.esc(nextUnreadCh ? `${targetSubObj ? fn.formatSubjectName(targetSubObj) : ""} · Ch ${nextUnreadCh.id}: ${fn.chapterDisplayTitle(nextUnreadCh, fn.useEnglishFor(targetSubObj ? targetSubObj.id : "biology"))}` : fn.t("All chapters read!", "सभी अध्याय पूर्ण!"))}</div>
                <div class="target-step-mini-bar"><div class="target-step-mini-fill" style="width:${step1Pct}%;"></div></div>
              </div>
              <button type="button" class="btn btn-sm" id="btnPortalDaily1" data-dt-sub="${fn.esc(targetSubObj ? targetSubObj.id : "biology")}" data-dt-ch="${nextUnreadCh ? nextUnreadCh.id : 1}">📖 ${fn.t("Open", "खोलें")}</button>
            </div>

            <div class="target-step-card ${step2Done ? "done" : ""}">
              <span class="target-step-badge">${step2Done ? "✓" : "2"}</span>
              <div class="target-step-body">
                <div class="target-step-title"><span>${fn.t(`Revise ${p.cardsGoal} Weak / Due Cards`, `${p.cardsGoal} कमजोर / देय कार्ड`)}</span><span style="font-size:10.8px;color:var(--brand);">${cardsDone}/${p.cardsGoal}</span></div>
                <div class="target-step-sub">${dueTodayCnt > 0 ? `⏰ ${dueTodayCnt} ${fn.t("Due Today", "आज देय")}` : fn.t("Active recall flashcards & NCERT definitions", "फ्लैशकार्ड व NCERT परिभाषाएँ")}</div>
                <div class="target-step-mini-bar"><div class="target-step-mini-fill" style="width:${step2Pct}%;"></div></div>
              </div>
              <button type="button" class="btn btn-sm ${dueTodayCnt > 0 && !step2Done ? "btn-primary" : ""}" id="btnPortalDaily2" data-dt-sub="${fn.esc(targetSubObj ? targetSubObj.id : "biology")}">⚡ ${dueTodayCnt > 0 ? fn.t("Due", "देय") : fn.t("Start", "शुरू")}</button>
            </div>

            <div class="target-step-card ${step3Done ? "done" : ""}">
              <span class="target-step-badge">${step3Done ? "✓" : "3"}</span>
              <div class="target-step-body">
                <div class="target-step-title"><span>${fn.t(`${p.questionsGoal}-Q Target Practice`, `${p.questionsGoal}-प्रश्न टारगेट अभ्यास`)}</span><span style="font-size:10.8px;color:var(--brand);">${step3Done ? fn.t("Done", "पूर्ण") : fn.esc(fn.getPortalTargetLayerLabel(p.practiceLayer))}</span></div>
                <div class="target-step-sub">${step3Done ? fn.t("Completed today · launch more anytime", "आज पूर्ण · और अभ्यास शुरू करें") : fn.t("Anti-repetition NCERT & PYQ drill", "बिना दोहराव NCERT व PYQ अभ्यास")}</div>
                <div class="target-step-mini-bar"><div class="target-step-mini-fill" style="width:${step3Done ? 100 : 0}%;"></div></div>
              </div>
              <button type="button" class="btn btn-sm btn-primary" id="btnPortalDaily3" data-dt-sub="${fn.esc(targetSubObj ? targetSubObj.id : "biology")}">🎯 ${fn.t("Launch", "शुरू")}</button>
            </div>
          </div>
        </div>
      </div>
    `;
    }
    function bindDashboardEvents() {
      if (_sharedBindExamPackEvents) {
        _sharedBindExamPackEvents(document, {
          onTrackChange: function(tid) {
            state.portalExamPackTrackId = tid;
            try {
              window.localStorage.setItem("abhyasos_exam_pack_track_v1", tid);
            } catch (_e) {
            }
            fn.renderDashboard();
          },
          onOpenTab: function(tab) {
            try {
              const bridge = window.AndroidBridge;
              if (tab === "notes" && bridge && bridge.openChapterNotes) {
                bridge.openChapterNotes(state.qrSubjectId || "biology", 1);
              } else if (tab === "revision" && bridge && bridge.openRevisionTab) {
                bridge.openRevisionTab(state.qrSubjectId || "biology", 1);
              } else if (tab === "tests") {
                const quickTestBtn = document.getElementById("btnPortalQuickLiveTest");
                if (quickTestBtn) quickTestBtn.click();
              }
            } catch (_e) {
            }
          },
          onOpenNotes: function(subjectId, chapterId) {
            try {
              const bridge = window.AndroidBridge;
              if (bridge && bridge.openChapterNotes) bridge.openChapterNotes(subjectId, chapterId);
            } catch (_e) {
            }
          },
          onOpenRevision: function(subjectId) {
            try {
              const bridge = window.AndroidBridge;
              if (bridge && bridge.openRevisionTab) bridge.openRevisionTab(subjectId, 1);
            } catch (_e) {
            }
          },
          onQuestionMistakes: function(items) {
            try {
              (items || []).forEach(function(it) {
                fn.recordMistakeMcq(it.subjectId, it.chapterId, it, null);
              });
            } catch (_e) {
            }
          },
          onDataChanged: function() {
            fn.renderDashboard();
          },
          teamTransport: fn.portalTeamTransport
        });
      }
      const portalNoticesEntryBtn = document.getElementById("btnPortalOpenNoticesPage");
      if (portalNoticesEntryBtn) {
        portalNoticesEntryBtn.onclick = function() {
          fn.renderNoticesView();
        };
      }
      void (async function() {
        try {
          const badgeEl = document.querySelector("[data-portal-notices-badge]");
          if (!badgeEl) return;
          let total = 0;
          try {
            if (window.AndroidBridge && window.AndroidBridge.getUnreadNoticesCount) total += Number(window.AndroidBridge.getUnreadNoticesCount() || 0);
          } catch (e) {
          }
          const seen = /* @__PURE__ */ new Set();
          try {
            JSON.parse(window.localStorage.getItem("abhyasos_feed_notices_seen_v1") || "[]").forEach(function(u) {
              seen.add(u);
            });
          } catch (e) {
          }
          const feeds = await Promise.allSettled([
            state.portalJeeFeedCache ? Promise.resolve(state.portalJeeFeedCache) : fn.portalFetchOfficialFeed("JEE"),
            state.portalNeetFeedCache ? Promise.resolve(state.portalNeetFeedCache) : fn.portalFetchOfficialFeed("NEET")
          ]);
          feeds.forEach(function(r2) {
            if (r2.status !== "fulfilled") return;
            (r2.value && r2.value.notifications || []).forEach(function(n2) {
              if (!seen.has(n2.url)) total += 1;
            });
          });
          badgeEl.textContent = total > 0 ? " (" + (total > 9 ? "9+" : total) + ")" : "";
        } catch (e) {
        }
      })();
      document.querySelectorAll("[data-official-feed-card]").forEach(function(el) {
        if (el.dataset.jeeFeedLoaded) return;
        el.dataset.jeeFeedLoaded = "1";
        const kind = el.dataset.kind === "NEET" ? "NEET" : "JEE";
        (async function() {
          try {
            let feed = kind === "NEET" ? state.portalNeetFeedCache : state.portalJeeFeedCache;
            if (!feed) {
              feed = await fn.portalFetchOfficialFeed(kind);
              if (kind === "NEET") state.portalNeetFeedCache = feed;
              else state.portalJeeFeedCache = feed;
            }
            if (_sharedRenderJeeOfficialCardHtml) {
              el.outerHTML = _sharedRenderJeeOfficialCardHtml(feed, state.studyMedium === "en", kind, { attempts: _sharedLoadAttempts ? _sharedLoadAttempts() : [], completedKeys: Object.keys(fn.loadCompletedChaptersMap()), examDates: _sharedLoadExamDates ? _sharedLoadExamDates() : {} });
              const newCard = document.querySelector("[data-official-feed-card]");
              if (newCard && _sharedBindExamPackEvents) {
                _sharedBindExamPackEvents(newCard, {
                  onOpenNotes: function(subjectId, chapterId) {
                    try {
                      const bridge = window.AndroidBridge;
                      if (bridge && bridge.openChapterNotes) bridge.openChapterNotes(subjectId, chapterId);
                    } catch (_e) {
                    }
                  },
                  onOpenRevision: function(subjectId) {
                    try {
                      const bridge = window.AndroidBridge;
                      if (bridge && bridge.openRevisionTab) bridge.openRevisionTab(subjectId, 1);
                    } catch (_e) {
                    }
                  },
                  onOpenTab: function(tab) {
                    try {
                      const bridge = window.AndroidBridge;
                      if (tab === "notes" && bridge && bridge.openChapterNotes) {
                        bridge.openChapterNotes(state.qrSubjectId || "biology", 1);
                      } else if (tab === "revision" && bridge && bridge.openRevisionTab) {
                        bridge.openRevisionTab(state.qrSubjectId || "biology", 1);
                      } else if (tab === "tests") {
                        const quickTestBtn = document.getElementById("btnPortalQuickLiveTest");
                        if (quickTestBtn) quickTestBtn.click();
                      }
                    } catch (_e) {
                    }
                  },
                  onQuestionMistakes: function(items) {
                    try {
                      (items || []).forEach(function(it) {
                        fn.recordMistakeMcq(it.subjectId, it.chapterId, it, null);
                      });
                    } catch (_e) {
                    }
                  },
                  teamTransport: fn.portalTeamTransport
                });
              }
            }
          } catch (_e) {
          }
        })();
      });
      document.querySelectorAll("[data-cd-year]").forEach((btn) => {
        btn.onclick = function() {
          const yr = Number(this.getAttribute("data-cd-year"));
          if (Number.isFinite(yr) && yr >= 2027) {
            state.countdownExamYear = yr;
            fn.renderDashboard();
          }
        };
      });
      document.querySelectorAll("[data-cd-sub]").forEach((btn) => {
        btn.onclick = function() {
          const sid = this.getAttribute("data-cd-sub");
          if (sid) {
            state.countdownSubjectId = sid;
            fn.renderDashboard();
          }
        };
      });
      document.querySelectorAll("[data-dash-trend-sub]").forEach((btn) => {
        btn.onclick = function() {
          state.dashTrendSubject = this.getAttribute("data-dash-trend-sub") || "all";
          fn.renderDashboard();
        };
      });
      document.querySelectorAll("[data-dash-analytics-tab]").forEach((btn) => {
        btn.onclick = function() {
          state.dashAnalyticsTab = this.getAttribute("data-dash-analytics-tab") || "mastery";
          fn.renderDashboard();
        };
      });
      document.querySelectorAll("[data-open-subject-popup]").forEach((row) => {
        const openPopup = function() {
          const sid = row.getAttribute("data-open-subject-popup") || "";
          if (!sid) return;
          fn.closeAllPortalModals();
          state.portalSubjectDetailId = sid;
          fn.renderDashboard();
        };
        row.onclick = openPopup;
        row.onkeydown = function(e) {
          if (e && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            openPopup();
          }
        };
      });
      const closeSubDetailBtn = document.getElementById("btnClosePortalSubjectDetail");
      if (closeSubDetailBtn) closeSubDetailBtn.onclick = function() {
        state.portalSubjectDetailId = "";
        fn.renderDashboard();
      };
      fn.bindPortalBackdropClose("portalSubjectDetailBackdrop", function() {
        state.portalSubjectDetailId = "";
        fn.renderDashboard();
      });
      document.querySelectorAll("[data-portal-sub-modal-notes]").forEach((btn) => {
        btn.onclick = function() {
          const sid = this.getAttribute("data-portal-sub-modal-notes") || "biology";
          const cid = Number(this.getAttribute("data-portal-sub-modal-ch") || 1);
          state.portalSubjectDetailId = "";
          fn.renderDashboard();
          if (window.AndroidBridge && window.AndroidBridge.openChapterNotes) {
            window.AndroidBridge.openChapterNotes(sid, cid);
          }
        };
      });
      document.querySelectorAll("[data-portal-sub-modal-rev]").forEach((btn) => {
        btn.onclick = function() {
          const sid = this.getAttribute("data-portal-sub-modal-rev") || "biology";
          state.portalSubjectDetailId = "";
          fn.renderDashboard();
          if (window.AndroidBridge && window.AndroidBridge.openRevisionTab) {
            window.AndroidBridge.openRevisionTab(sid, 1);
          }
        };
      });
      document.querySelectorAll("[data-portal-sub-modal-practice]").forEach((btn) => {
        btn.onclick = function() {
          const sid = this.getAttribute("data-portal-sub-modal-practice") || "biology";
          state.portalSubjectDetailId = "";
          fn.renderDashboard();
          launchInTestsTab({ type: "custom", subjectId: sid, chapterIds: [], mcqCount: state.portalTargetPlan.questionsGoal || 25, shortCount: 0, longCount: 0, durationMin: Math.max(15, state.portalTargetPlan.questionsGoal || 25), difficulty: "board", practiceMode: "instant" });
        };
      });
      document.querySelectorAll("[data-portal-sub-weak-fix]").forEach((btn) => {
        btn.onclick = function() {
          const sid = this.getAttribute("data-portal-sub-weak-fix") || "biology";
          const cid = Number(this.getAttribute("data-portal-sub-weak-ch") || 0);
          state.portalSubjectDetailId = "";
          fn.renderDashboard();
          launchInTestsTab({ type: "custom", subjectId: sid, chapterIds: cid > 0 ? [cid] : [], mcqCount: 15, shortCount: 0, longCount: 0, durationMin: 18, difficulty: "board", practiceMode: "instant" });
        };
      });
      const heroStreakBtn = document.getElementById("btnPortalHeroStreak");
      if (heroStreakBtn) heroStreakBtn.onclick = function() {
        fn.closeAllPortalModals();
        state.portalStreakModalOpen = true;
        fn.renderDashboard();
      };
      document.querySelectorAll("[data-portal-sub-notes]").forEach((b) => {
        b.onclick = function() {
          const sid = this.getAttribute("data-portal-sub-notes") || "biology";
          const cid = Number(this.getAttribute("data-portal-sub-ch") || 1);
          if (window.AndroidBridge && window.AndroidBridge.openChapterNotes) {
            window.AndroidBridge.openChapterNotes(sid, cid);
          }
        };
      });
      document.querySelectorAll("[data-portal-sub-practice]").forEach((b) => {
        b.onclick = function() {
          const sid = this.getAttribute("data-portal-sub-practice") || "biology";
          launchInTestsTab({ type: "custom", subjectId: sid, chapterIds: [], mcqCount: state.portalTargetPlan.questionsGoal || 25, shortCount: 0, longCount: 0, durationMin: Math.max(15, state.portalTargetPlan.questionsGoal || 25), difficulty: "board", practiceMode: "instant" });
        };
      });
      const closeStreakBtn = document.getElementById("btnClosePortalStreak");
      if (closeStreakBtn) closeStreakBtn.onclick = function() {
        state.portalStreakModalOpen = false;
        fn.renderDashboard();
      };
      const streakPracticeBtn = document.getElementById("btnStreakPracticeNow");
      if (streakPracticeBtn) {
        streakPracticeBtn.onclick = function() {
          state.portalStreakModalOpen = false;
          state.portalTargetModalOpen = true;
          fn.renderDashboard();
        };
      }
      const kpiTargetBtn = document.getElementById("btnPortalKpiTarget");
      if (kpiTargetBtn) kpiTargetBtn.onclick = function() {
        fn.closeAllPortalModals();
        state.portalTargetModalOpen = true;
        fn.renderDashboard();
      };
      const xpDashBtn = document.getElementById("btnDashOpenXpBreakdown");
      if (xpDashBtn) {
        xpDashBtn.onclick = function() {
          if (typeof window.openXpBreakdownModal === "function") window.openXpBreakdownModal();
        };
      }
      const closeTargetBtn = document.getElementById("btnClosePortalTarget");
      if (closeTargetBtn) closeTargetBtn.onclick = function() {
        state.portalTargetModalOpen = false;
        fn.renderDashboard();
      };
      const toggleWizBtn = document.getElementById("btnPortalToggleTargetWizard");
      if (toggleWizBtn) toggleWizBtn.onclick = function() {
        state.portalTargetWizardOpen = !state.portalTargetWizardOpen;
        fn.renderDashboard();
      };
      document.querySelectorAll("[data-ptw-preset]").forEach((b) => {
        b.onclick = function() {
          const p = this.getAttribute("data-ptw-preset");
          if (p === "sprint") {
            state.portalTargetPlan.pacePreset = "sprint";
            state.portalTargetPlan.chaptersGoal = 1;
            state.portalTargetPlan.cardsGoal = 10;
            state.portalTargetPlan.questionsGoal = 15;
          } else if (p === "topper") {
            state.portalTargetPlan.pacePreset = "topper";
            state.portalTargetPlan.chaptersGoal = 2;
            state.portalTargetPlan.cardsGoal = 30;
            state.portalTargetPlan.questionsGoal = 40;
          } else {
            state.portalTargetPlan.pacePreset = "standard";
            state.portalTargetPlan.chaptersGoal = 1;
            state.portalTargetPlan.cardsGoal = 20;
            state.portalTargetPlan.questionsGoal = 25;
          }
          fn.savePortalTargetPlan();
          fn.renderDashboard();
        };
      });
      document.querySelectorAll("[data-ptw-sub]").forEach((b) => {
        b.onclick = function() {
          state.portalTargetPlan.focusSubjectId = this.getAttribute("data-ptw-sub") || "auto";
          fn.savePortalTargetPlan();
          fn.renderDashboard();
        };
      });
      document.querySelectorAll("[data-ptw-ch]").forEach((b) => {
        b.onclick = function() {
          state.portalTargetPlan.chaptersGoal = Number(this.getAttribute("data-ptw-ch") || 1);
          fn.savePortalTargetPlan();
          fn.renderDashboard();
        };
      });
      document.querySelectorAll("[data-ptw-cards]").forEach((b) => {
        b.onclick = function() {
          state.portalTargetPlan.cardsGoal = Number(this.getAttribute("data-ptw-cards") || 10);
          fn.savePortalTargetPlan();
          fn.renderDashboard();
        };
      });
      document.querySelectorAll("[data-ptw-qs]").forEach((b) => {
        b.onclick = function() {
          state.portalTargetPlan.questionsGoal = Number(this.getAttribute("data-ptw-qs") || 25);
          fn.savePortalTargetPlan();
          fn.renderDashboard();
        };
      });
      document.querySelectorAll("[data-ptw-layer]").forEach((b) => {
        b.onclick = function() {
          state.portalTargetPlan.practiceLayer = Number(this.getAttribute("data-ptw-layer") || 3);
          fn.savePortalTargetPlan();
          fn.renderDashboard();
        };
      });
      const saveTwBtn = document.getElementById("btnPortalSaveTargetWizard");
      if (saveTwBtn) saveTwBtn.onclick = function() {
        fn.savePortalTargetPlan();
        state.portalTargetWizardOpen = false;
        fn.renderDashboard();
      };
      const applyTwModal = document.getElementById("btnPortalApplyTargetModal");
      if (applyTwModal) applyTwModal.onclick = function() {
        fn.savePortalTargetPlan();
        state.portalTargetModalOpen = false;
        fn.renderDashboard();
      };
      const launchTargetModal = document.getElementById("btnPortalTargetLaunchNow");
      if (launchTargetModal) {
        launchTargetModal.onclick = function() {
          state.portalTargetModalOpen = false;
          const sid = state.portalTargetPlan.focusSubjectId && state.portalTargetPlan.focusSubjectId !== "auto" ? state.portalTargetPlan.focusSubjectId : state.countdownSubjectId || state.boardSubId || "biology";
          const diffMap = { 0: "board", 1: "easy", 2: "moderate", 3: "board", 4: "hard" };
          launchInTestsTab({ type: "custom", subjectId: sid, chapterIds: [], mcqCount: state.portalTargetPlan.questionsGoal || 25, shortCount: 0, longCount: 0, durationMin: Math.max(15, state.portalTargetPlan.questionsGoal || 25), difficulty: diffMap[state.portalTargetPlan.practiceLayer] || "board", practiceMode: "instant" });
        };
      }
      const trendStartBtn = document.getElementById("btnPortalTrendStart");
      if (trendStartBtn) {
        trendStartBtn.onclick = function() {
          launchInTestsTab({ type: "custom", subjectId: state.countdownSubjectId || state.boardSubId || "biology", chapterIds: [], mcqCount: state.portalTargetPlan.questionsGoal || 25, shortCount: 0, longCount: 0, durationMin: 25, difficulty: "board", practiceMode: "instant" });
        };
      }
      const obNameEl = document.getElementById("inputPortalObName");
      if (obNameEl) obNameEl.oninput = function() {
        state.portalOnboardingDraft.studentName = this.value.slice(0, 48);
      };
      const obDistEl = document.getElementById("selectPortalObDistrict");
      if (obDistEl) obDistEl.oninput = function() {
        state.portalOnboardingDraft.studentDistrict = this.value.slice(0, 48);
      };
      const obStateEl = document.getElementById("selectPortalObState");
      if (obStateEl) obStateEl.onchange = function() {
        state.portalOnboardingDraft.studentState = this.value;
        state.portalOnboardingDraft.studentDistrict = "";
        fn.renderDashboard();
      };
      if (state.portalOnboardingOpen && !state.portalApproxLocationRequested && typeof fetch === "function") {
        state.portalApproxLocationRequested = true;
        fetch("https://ipapi.co/json/").then(function(r) {
          return r && r.ok ? r.json() : null;
        }).then(function(geo) {
          if (!geo || geo.error) return;
          let region = String(geo.region || "").trim();
          if (region === "National Capital Territory of Delhi") region = "Delhi";
          const city = String(geo.city || "").trim();
          if (state.portalOnboardingDraft.studentState || state.portalOnboardingDraft.studentDistrict) return;
          if (region) state.portalOnboardingDraft.studentState = region;
          if (city) state.portalOnboardingDraft.studentDistrict = city;
          const stNow = document.getElementById("selectPortalObState");
          if (stNow && region) stNow.value = region;
          const distNow = document.getElementById("selectPortalObDistrict");
          if (distNow && city) distNow.value = city;
        }).catch(function() {
        });
      }
      fn.bindPortalCommunityEvents();
      const advancePortalOnboardingStep = function() {
        const keys = getPortalOnboardingStepKeys();
        if (state.portalOnboardingStep < keys.length) {
          state.portalOnboardingStepDir = "next";
          state.portalOnboardingStep++;
        }
      };
      const maybeAdvanceFromProfile = function() {
        const dr = state.portalOnboardingDraft;
        if (String(dr.studentName || "").trim() && String(dr.studentState || "").trim() && String(dr.studentDistrict || "").trim()) {
          advancePortalOnboardingStep();
          fn.renderDashboard();
        }
      };
      [obNameEl, obDistEl].forEach((el) => {
        if (!el) return;
        el.addEventListener("blur", maybeAdvanceFromProfile);
        el.addEventListener("keydown", function(ev) {
          if (ev.key === "Enter") maybeAdvanceFromProfile();
        });
      });
      if (obStateEl) obStateEl.addEventListener("change", maybeAdvanceFromProfile);
      document.querySelectorAll("[data-p-ob-med]").forEach((b) => {
        b.onclick = function() {
          state.portalOnboardingDraft.studyMedium = this.getAttribute("data-p-ob-med") === "en" ? "en" : "hi";
          advancePortalOnboardingStep();
          fn.renderDashboard();
        };
      });
      document.querySelectorAll("[data-p-ob-goal]").forEach((b) => {
        b.onclick = function() {
          state.portalOnboardingDraft.goalCategory = this.getAttribute("data-p-ob-goal") || "board";
          portalSyncOnboardingSubjects(state.portalOnboardingDraft);
          advancePortalOnboardingStep();
          fn.renderDashboard();
        };
      });
      const obBoardSel = document.getElementById("selectPortalObBoard");
      if (obBoardSel) obBoardSel.onchange = function() {
        if (!this.value) return;
        state.portalObBoardChosen = true;
        state.portalOnboardingDraft.board = this.value;
        const draftNow = state.portalOnboardingDraft;
        if ((draftNow.classLevel === "11th" || draftNow.classLevel === "12th" || draftNow.classLevel === "12th+") && state.portalObStreamChosen) buildPortalObStreamSubjects(draftNow, true);
        else if (state.portalObClassChosen && draftNow.classLevel !== "11th" && draftNow.classLevel !== "12th" && draftNow.classLevel !== "12th+") {
          if (draftNow.board === "BSEB") buildPortalObBiharSubjects(draftNow);
          else portalSyncOnboardingSubjects(draftNow);
        }
        fn.renderDashboard();
      };
      const obClassSel = document.getElementById("selectPortalObClass");
      if (obClassSel) obClassSel.onchange = function() {
        if (!this.value) return;
        state.portalObClassChosen = true;
        state.portalOnboardingDraft.classLevel = this.value;
        const draftNow = state.portalOnboardingDraft;
        if (draftNow.classLevel === "11th" || draftNow.classLevel === "12th" || draftNow.classLevel === "12th+") {
          if (state.portalObStreamChosen) buildPortalObStreamSubjects(draftNow, true);
        } else if (draftNow.board === "BSEB") {
          buildPortalObBiharSubjects(draftNow);
        } else {
          portalSyncOnboardingSubjects(draftNow);
        }
        fn.renderDashboard();
      };
      const obStreamSel = document.getElementById("selectPortalObStream");
      if (obStreamSel) obStreamSel.onchange = function() {
        if (!this.value) return;
        state.portalObStreamChosen = true;
        state.portalOnboardingDraft.stream = this.value;
        buildPortalObStreamSubjects(state.portalOnboardingDraft, false);
        // Initialize comingSoonSubjects with respect to max subject limit
        const spec = getPortalObStreamSpec(this.value);
        const lockedCount = (spec.locked || []).length;
        const defaultChecksCount = (spec.defaultChecks || []).length;
        const allowedComing = Math.max(0, MAX_SUBJECTS - lockedCount - defaultChecksCount);
        const comingList = (spec.comingSoon || []).slice(0, allowedComing);
        state.portalOnboardingDraft.comingSoonSubjects = [...comingList];
        fn.renderDashboard();
      };
      document.querySelectorAll("[data-p-ob-comingsoon-check]").forEach((b) => {
        b.onchange = function() {
          const base = this.getAttribute("data-p-ob-comingsoon-check");
          const draftNow = state.portalOnboardingDraft;
          const set = new Set(draftNow.comingSoonSubjects || []);
          const enabledCount = (draftNow.enabledSubjects || []).length;
          const maxComing = Math.max(0, MAX_SUBJECTS - enabledCount);
          if (this.checked) {
            if (set.size >= maxComing) {
              // Exceeds max allowed subjects, revert checkbox
              this.checked = false;
            } else {
              set.add(base);
            }
          } else {
            set.delete(base);
          }
          draftNow.comingSoonSubjects = Array.from(set);
          fn.renderDashboard();
        };
      });
      const obExamSel = document.getElementById("selectPortalObExam");
      if (obExamSel) obExamSel.onchange = function() {
        if (!this.value) return;
        state.portalObExamChosen = true;
        state.portalObStreamChosen = true;
        state.portalOnboardingDraft.targetTrackId = this.value;
        state.portalOnboardingDraft.board = "CBSE";
        state.portalOnboardingDraft.stream = this.value === "neet_ug" ? "neet" : this.value === "jee_main_adv" ? "jee" : "science";
        buildPortalObStreamSubjects(state.portalOnboardingDraft, false);
        fn.renderDashboard();
      };
      const obEntranceClassSel = document.getElementById("selectPortalObEntranceClass");
      if (obEntranceClassSel) obEntranceClassSel.onchange = function() {
        if (!this.value) return;
        state.portalObClassChosen = true;
        state.portalOnboardingDraft.classLevel = this.value;
        buildPortalObStreamSubjects(state.portalOnboardingDraft, true);
        advancePortalOnboardingStep();
        fn.renderDashboard();
      };
      const obCompTrackSel = document.getElementById("selectPortalObCompTrack");
      if (obCompTrackSel) obCompTrackSel.onchange = function() {
        if (!this.value) return;
        state.portalObCompChosen = true;
        state.portalObCompClassChosen = false;
        state.portalOnboardingDraft.targetTrackId = this.value;
        fn.renderDashboard();
      };
      const obCompClassSel = document.getElementById("selectPortalObCompClass");
      if (obCompClassSel) obCompClassSel.onchange = function() {
        if (!this.value) return;
        const draftNow = state.portalOnboardingDraft;
        state.portalObCompClassChosen = true;
        draftNow.classLevel = this.value;
        const compTrack = (_sharedGetTracksForProfile ? _sharedGetTracksForProfile("entrance", draftNow.classLevel, draftNow.board || "BSEB") : []).find((tr) => tr.id === draftNow.targetTrackId);
        const recBases = compTrack && Array.isArray(compTrack.recommendedSubjects) && compTrack.recommendedSubjects.length > 0 ? compTrack.recommendedSubjects : ["mathematics", "physics", "chemistry", "biology", "english"];
        const langBase = draftNow.languageSubject === "urdu" ? "urdu" : "hindi";
        draftNow.enabledSubjects = [...new Set([...recBases, langBase])].map((b) => portalObSubjectId(b, draftNow));
        advancePortalOnboardingStep();
        fn.renderDashboard();
      };
      document.querySelectorAll("[data-p-ob-subject-check]").forEach((b) => {
        b.onchange = function() {
          const base = this.getAttribute("data-p-ob-subject-check");
          const draftNow = state.portalOnboardingDraft;
          const sid = portalObSubjectId(base, draftNow);
          const set = new Set(draftNow.enabledSubjects || []);
          if (this.checked) set.add(sid);
          else set.delete(sid);
          draftNow.enabledSubjects = Array.from(set);
          fn.renderDashboard();
        };
      });
      const obLangSel = document.getElementById("selectPortalObLanguage");
      if (obLangSel) obLangSel.onchange = function() {
        if (!this.value) return;
        const draftNow = state.portalOnboardingDraft;
        draftNow.languageSubject = this.value;
        if (draftNow.classLevel === "11th" || draftNow.classLevel === "12th" || draftNow.classLevel === "12th+") {
          buildPortalObStreamSubjects(draftNow, true);
        } else {
          const set = new Set(draftNow.enabledSubjects || []);
          ["hindi", "urdu"].forEach((lb) => set.delete(portalObSubjectId(lb, draftNow)));
          set.add(portalObSubjectId(this.value, draftNow));
          draftNow.enabledSubjects = Array.from(set);
        }
        advancePortalOnboardingStep();
        fn.renderDashboard();
      };
      const obBiharLangSel = document.getElementById("selectPortalObBiharLang");
      if (obBiharLangSel) obBiharLangSel.onchange = function() {
        if (!this.value) return;
        const draftNow = state.portalOnboardingDraft;
        draftNow.biharSecondLang = this.value;
        draftNow.languageSubject = this.value;
        state.portalObBiharLangChosen = true;
        buildPortalObBiharSubjects(draftNow);
        fn.renderDashboard();
        setTimeout(function() {
          if (state.portalOnboardingOpen && state.portalOnboardingStep === getPortalOnboardingStepKeys().indexOf("boardClass") + 1) {
            advancePortalOnboardingStep();
            fn.renderDashboard();
          }
        }, 900);
      };
      document.querySelectorAll("[data-p-ob-sub]").forEach((b) => {
        b.onclick = function() {
          const sid = this.getAttribute("data-p-ob-sub");
          const set = new Set(state.portalOnboardingDraft.enabledSubjects);
          if (set.has(sid)) {
            if (set.size > 1) set.delete(sid);
          } else {
            set.add(sid);
          }
          state.portalOnboardingDraft.enabledSubjects = Array.from(set);
          state.portalOnboardingDraft.stream = "custom";
          fn.renderDashboard();
        };
      });
      const syncPortalObIntensityReadout = function() {
        const isEnOb = state.portalOnboardingDraft.studyMedium === "en";
        const qVal = Number(state.portalOnboardingDraft.dailyTargetGoal) || 10;
        const cVal = Number(state.portalOnboardingDraft.cardsGoal) || 5;
        const chVal = Number(state.portalOnboardingDraft.chaptersGoal) || 1;
        const elQ = document.getElementById("pObValQuestions");
        const elC = document.getElementById("pObValCards");
        const elCh = document.getElementById("pObValChapters");
        const elTier = document.getElementById("pObTierLabel");
        const elEst = document.getElementById("pObEstTime");
        if (elQ) elQ.textContent = `${qVal} ${isEnOb ? "Qs/day" : "प्रश्न/दिन"}`;
        if (elC) elC.textContent = `${cVal} ${isEnOb ? "cards/day" : "कार्ड/दिन"}`;
        if (elCh) elCh.textContent = `${chVal} ${isEnOb ? "ch/day" : "अध्याय/दिन"}`;
        const est = Math.round(qVal * 1.1 + cVal * 0.5 + chVal * 15);
        if (elTier) {
          elTier.textContent = qVal >= 50 ? isEnOb ? "🏆 Rank-1 Sprint" : "🏆 रैंक-1 स्प्रिंट" : qVal >= 35 ? isEnOb ? "🔥 Topper 90%+" : "🔥 टॉपर 90%+" : qVal >= 20 ? isEnOb ? "🎯 Board 85%+" : "🎯 बोर्ड 85%+" : isEnOb ? "🌱 Gentle Starter" : "🌱 हल्की शुरुआत";
        }
        if (elEst) elEst.textContent = `⏱ ~${est} ${isEnOb ? "min / day" : "मिनट / दिन"}`;
      };
      const slQ = document.getElementById("sliderPortalObQuestions");
      if (slQ) slQ.oninput = function() {
        state.portalOnboardingDraft.dailyTargetGoal = Number(this.value) || 10;
        syncPortalObIntensityReadout();
      };
      const slC = document.getElementById("sliderPortalObCards");
      if (slC) slC.oninput = function() {
        state.portalOnboardingDraft.cardsGoal = Number(this.value) || 5;
        syncPortalObIntensityReadout();
      };
      const slCh = document.getElementById("sliderPortalObChapters");
      if (slCh) slCh.oninput = function() {
        state.portalOnboardingDraft.chaptersGoal = Number(this.value) || 1;
        syncPortalObIntensityReadout();
      };
      if (slCh) slCh.onchange = function() {
        state.portalObTargetCustom = false;
        advancePortalOnboardingStep();
        fn.renderDashboard();
      };
      const obCustomClose = document.getElementById("btnPortalObCustomClose");
      if (obCustomClose) obCustomClose.onclick = function() {
        state.portalObTargetCustom = false;
        fn.renderDashboard();
      };
      const obCustomBackdrop = document.getElementById("portalObCustomBackdrop");
      if (obCustomBackdrop) obCustomBackdrop.onclick = function(ev) {
        if (ev.target === obCustomBackdrop) {
          state.portalObTargetCustom = false;
          fn.renderDashboard();
        }
      };
      document.querySelectorAll("[data-p-ob-level]").forEach((b) => {
        b.onclick = function() {
          const presets = { gentle: [10, 5, 1], board: [25, 10, 1], topper: [40, 15, 2] };
          const pr = presets[this.getAttribute("data-p-ob-level")];
          if (!pr) return;
          state.portalObTargetCustom = false;
          state.portalOnboardingDraft.dailyTargetGoal = pr[0];
          state.portalOnboardingDraft.cardsGoal = pr[1];
          state.portalOnboardingDraft.chaptersGoal = pr[2];
          advancePortalOnboardingStep();
          fn.renderDashboard();
        };
      });
      document.querySelectorAll("[data-p-ob-custom]").forEach((b) => {
        b.onclick = function() {
          state.portalObTargetCustom = true;
          fn.renderDashboard();
        };
      });
      const obPrev = document.getElementById("btnPortalObPrev");
      if (obPrev) obPrev.onclick = function() {
        if (state.portalOnboardingStep > 1) {
          state.portalOnboardingStepDir = "prev";
          state.portalOnboardingStep--;
          fn.renderDashboard();
        }
      };
      const obNext = document.getElementById("btnPortalObNext");
      if (obNext) obNext.onclick = function() {
        if (state.portalOnboardingStep < getPortalOnboardingStepKeys().length) {
          state.portalOnboardingStepDir = "next";
          state.portalOnboardingStep++;
          fn.renderDashboard();
        }
      };
      const obGoogle = document.getElementById("btnPortalObGoogleSignIn");
      if (obGoogle) {
        obGoogle.onclick = function() {
          if (window.AndroidBridge && window.AndroidBridge.requestGoogleSignIn) window.AndroidBridge.requestGoogleSignIn();
        };
      }
      const obOtherAuth = document.getElementById("btnPortalObOtherAuth");
      if (obOtherAuth) {
        obOtherAuth.onclick = function() {
          state.portalAuthModalOpen = true;
          state.portalAuthGateAutoOpened = false;
          state.portalAuthError = "";
          fn.renderDashboard();
        };
      }
      const obSkip = document.getElementById("btnPortalObSkip");
      if (obSkip) {
        obSkip.onclick = function() {
          state.portalOnboardingOpen = false;
          try {
            localStorage.setItem(fn.PORTAL_OB_KEY, "1");
          } catch (_e) {
          }
          if (window.AndroidBridge && window.AndroidBridge.setOnboardingDone) window.AndroidBridge.setOnboardingDone(true);
          fn.renderDashboard();
        };
      }
      const finishPortalOnboarding = function() {
        portalSyncOnboardingSubjects(state.portalOnboardingDraft);
        if ((state.portalOnboardingDraft.classLevel === "11th" || state.portalOnboardingDraft.classLevel === "12th" || state.portalOnboardingDraft.classLevel === "12th+") && ["science", "arts", "commerce", "neet", "jee"].includes(state.portalOnboardingDraft.stream)) {
          buildPortalObStreamSubjects(state.portalOnboardingDraft, true);
        }
        if (state.portalOnboardingDraft.board === "BSEB" && ["6th", "7th", "8th", "9th", "10th"].includes(state.portalOnboardingDraft.classLevel)) {
          buildPortalObBiharSubjects(state.portalOnboardingDraft);
        }
        if (typeof fn.getCompetitiveFixedSubjectBases === "function") {
          const fixedBases = fn.getCompetitiveFixedSubjectBases();
          if (fixedBases && fixedBases.length) {
            state.portalOnboardingDraft.enabledSubjects = (state.portalOnboardingDraft.enabledSubjects || []).filter((sid) => fixedBases.includes(fn.baseSubjectIdPortal(sid)));
          }
        }
        state.enabledSubjectsSet = new Set(state.portalOnboardingDraft.enabledSubjects);
        state.studyMedium = state.portalOnboardingDraft.studyMedium === "en" ? "en" : "hi";
        state.modelPapers = [];
        state.practiceSetsCatalogCache = null;
        state.rawSubjectsIndex = [];
        if (state.portalOnboardingDraft.targetTrackId) state.portalExamPackTrackId = state.portalOnboardingDraft.targetTrackId;
        state.portalOnboardingOpen = false;
        if (typeof history !== "undefined" && state.portalObHistoryStep > 0) {
          try { history.go(-state.portalObHistoryStep); } catch (_e) {}
          state.portalObHistoryStep = 0;
        }
        state.portalStudentAvatar = state.portalOnboardingDraft.studentAvatar || "scholar";
        const themeResOnb = fn.getPortalAllowedThemesResolution();
        let chosenTheme = fn.normalizePortalThemeId(
          state.portalOnboardingDraft.themeMode && state.portalOnboardingDraft.themeMode !== "system" ? state.portalOnboardingDraft.themeMode : window.AndroidBridge && window.AndroidBridge.getThemeMode && window.AndroidBridge.getThemeMode() || "abhyas-dark"
        );
        if (themeResOnb.pickerAllowed && themeResOnb.allowedThemes.length > 0 && themeResOnb.allowedThemes.indexOf(chosenTheme) === -1) {
          chosenTheme = themeResOnb.defaultTheme || "abhyas-dark";
        }
        state.portalOnboardingDraft.themeMode = chosenTheme;
        fn.applyAppAppearance(chosenTheme, "", true);
        state.targetDailyGoal = state.portalOnboardingDraft.dailyTargetGoal || 10;
        state.portalTargetPlan.questionsGoal = state.targetDailyGoal;
        state.portalTargetPlan.cardsGoal = state.portalOnboardingDraft.cardsGoal || 5;
        state.portalTargetPlan.chaptersGoal = state.portalOnboardingDraft.chaptersGoal || 1;
        state.portalTargetPlan.pacePreset = state.targetDailyGoal >= 35 ? "topper" : state.targetDailyGoal <= 15 ? "sprint" : "standard";
        fn.savePortalTargetPlan();
        try {
          localStorage.setItem(fn.PORTAL_OB_KEY, "1");
          localStorage.setItem("bseb_daily_target_goal_v1", String(state.targetDailyGoal));
          localStorage.setItem("bseb_student_avatar_v1", state.portalStudentAvatar);
          localStorage.setItem("bseb_onboarding_profile_v1", JSON.stringify({
            goalCategory: state.portalOnboardingDraft.goalCategory,
            board: state.portalOnboardingDraft.board,
            classLevel: state.portalOnboardingDraft.classLevel,
            stream: state.portalOnboardingDraft.stream || "pcmb",
            targetTrackId: state.portalOnboardingDraft.targetTrackId || "",
            district: state.portalOnboardingDraft.studentDistrict || "",
            studentState: state.portalOnboardingDraft.studentState || "",
            comingSoonSubjects: state.portalOnboardingDraft.comingSoonSubjects || []
          }));
        } catch (_e) {
        }
        if (window.AndroidBridge && window.AndroidBridge.applyOnboardingWizardJson) {
          window.AndroidBridge.applyOnboardingWizardJson(JSON.stringify(state.portalOnboardingDraft));
        }
        if (window.AndroidBridge && window.AndroidBridge.setOnboardingDone) {
          try {
            window.AndroidBridge.setOnboardingDone(true);
          } catch (_e) {
          }
        }
        fn.renderDashboard();
      };
      const obFinish = document.getElementById("btnPortalObFinish");
      if (obFinish) obFinish.onclick = finishPortalOnboarding;
      const obFinishZone = document.getElementById("portalObOverviewFinish");
      if (obFinishZone) obFinishZone.onclick = function() { finishPortalOnboarding(); };
      document.querySelectorAll("[data-portal-dismiss-note-sub]").forEach((b) => {
        b.onclick = function() {
          fn.clearPortalInProgressNote(this.getAttribute("data-portal-dismiss-note-sub") || "", Number(this.getAttribute("data-portal-dismiss-note-ch") || 0));
          fn.renderDashboard();
        };
      });
      const btnResumeRev = document.getElementById("btnPortalResumeRev");
      if (btnResumeRev) {
        btnResumeRev.onclick = function() {
          const rev = fn.loadPortalInProgressRev();
          if (rev && window.AndroidBridge && window.AndroidBridge.openRevisionTab) {
            window.AndroidBridge.openRevisionTab(rev.subjectId || "biology", rev.chapterId || 1);
          }
        };
      }
      const btnDismissRev = document.getElementById("btnPortalDismissRev");
      if (btnDismissRev) {
        btnDismissRev.onclick = function() {
          fn.clearPortalInProgressRev();
          fn.renderDashboard();
        };
      }
      const btnD1 = document.getElementById("btnPortalDaily1");
      if (btnD1) {
        btnD1.onclick = function() {
          state.portalTargetModalOpen = false;
          const sid = this.getAttribute("data-dt-sub") || "biology";
          const cid = Number(this.getAttribute("data-dt-ch") || 1);
          if (window.AndroidBridge && window.AndroidBridge.openChapterNotes) {
            window.AndroidBridge.openChapterNotes(sid, cid);
          }
        };
      }
      const btnD2 = document.getElementById("btnPortalDaily2");
      if (btnD2) {
        btnD2.onclick = function() {
          state.portalTargetModalOpen = false;
          const sid = this.getAttribute("data-dt-sub") || "biology";
          if (window.AndroidBridge && window.AndroidBridge.openRevisionTab) {
            window.AndroidBridge.openRevisionTab(sid, 1);
          }
        };
      }
      const btnD3 = document.getElementById("btnPortalDaily3");
      if (btnD3) {
        btnD3.onclick = function() {
          state.portalTargetModalOpen = false;
          const sid = this.getAttribute("data-dt-sub") || "biology";
          const diffMap = { 0: "board", 1: "easy", 2: "moderate", 3: "board", 4: "hard" };
          launchInTestsTab({
            type: "custom",
            subjectId: sid,
            chapterIds: [],
            mcqCount: state.portalTargetPlan.questionsGoal || 25,
            shortCount: 0,
            longCount: 0,
            durationMin: Math.max(15, state.portalTargetPlan.questionsGoal || 25),
            difficulty: diffMap[state.portalTargetPlan.practiceLayer] || "board",
            practiceMode: "instant"
          });
        };
      }
      document.querySelectorAll("[data-dash-tab]").forEach((btn) => {
        btn.onclick = function() {
          const next = this.getAttribute("data-dash-tab") || "board";
          state.dashTab = next === "custom" ? "custom" : "board";
          fn.renderDashboard();
        };
      });
      const btnToggleBuilder = document.getElementById("btnToggleCustomBuilder");
      if (btnToggleBuilder) {
        btnToggleBuilder.onclick = function() {
          state.builderExpanded = !state.builderExpanded;
          fn.renderDashboard();
        };
      }
      document.querySelectorAll("[data-bdiff]").forEach((btn) => {
        btn.onclick = function() {
          state.builderDifficulty = this.getAttribute("data-bdiff");
          fn.renderDashboard();
        };
      });
      document.querySelectorAll("[data-bmode]").forEach((btn) => {
        btn.onclick = function() {
          state.builderPracticeMode = this.getAttribute("data-bmode");
          fn.renderDashboard();
        };
      });
      const chSearch = document.getElementById("dashChSearch");
      if (chSearch) {
        _sharedBindImeSafeSearchInput(chSearch, function(val) {
          const pos = chSearch.selectionStart != null ? chSearch.selectionStart : val.length;
          state.builderChapterSearch = val;
          fn.renderDashboard();
          const el = document.getElementById("dashChSearch");
          if (el) {
            el.focus({ preventScroll: true });
            try {
              el.setSelectionRange(pos, pos);
            } catch (_e) {
            }
          }
        });
      }
      document.querySelectorAll("[data-toggle-ch]").forEach((btn) => {
        btn.onclick = function() {
          const id = Number(this.getAttribute("data-toggle-ch"));
          if (state.builderSelectedChapters.has(id)) state.builderSelectedChapters.delete(id);
          else state.builderSelectedChapters.add(id);
          fn.renderDashboard();
        };
      });
      document.querySelectorAll("[data-quick-mcq]").forEach((btn) => {
        btn.onclick = function() {
          state.builderMcqCount = Number(this.getAttribute("data-quick-mcq"));
          fn.renderDashboard();
        };
      });
      const sMcq = document.getElementById("sliderMcqCount");
      if (sMcq) sMcq.oninput = function() {
        state.builderMcqCount = Number(this.value);
        const lbl = document.getElementById("valMcqSlider");
        if (lbl) lbl.textContent = state.builderMcqCount + " MCQs";
      };
      const sShort = document.getElementById("sliderShortCount");
      if (sShort) sShort.oninput = function() {
        state.builderShortCount = Number(this.value);
        const lbl = document.getElementById("valShortSlider");
        if (lbl) lbl.textContent = String(state.builderShortCount);
      };
      const sLong = document.getElementById("sliderLongCount");
      if (sLong) sLong.oninput = function() {
        state.builderLongCount = Number(this.value);
        const lbl = document.getElementById("valLongSlider");
        if (lbl) lbl.textContent = String(state.builderLongCount);
      };
      const sTimer = document.getElementById("sliderTimerMin");
      if (sTimer) sTimer.oninput = function() {
        state.builderDurationMin = Number(this.value);
        const lbl = document.getElementById("valTimerSlider");
        if (lbl) lbl.textContent = state.builderDurationMin + " min";
      };
      document.querySelectorAll("[data-action]").forEach((btn) => {
        btn.onclick = function() {
          const act = this.getAttribute("data-action");
          if (act === "open-notes") {
            const sub = this.getAttribute("data-sub");
            const ch = Number(this.getAttribute("data-ch") || 1);
            if (window.AndroidBridge && window.AndroidBridge.openChapterNotes) {
              window.AndroidBridge.openChapterNotes(sub, ch);
            }
          } else if (act === "apply-board-preset") {
            const bp = fn.getBoardBlueprint(state.builderSubjectId);
            state.builderSelectedChapters.clear();
            state.builderMcqCount = bp.mcqTotal;
            state.builderShortCount = bp.shortTotal;
            state.builderLongCount = bp.longTotal;
            state.builderDurationMin = bp.durationMin;
            state.builderDifficulty = "board";
            state.builderPracticeMode = "timed";
            fn.renderDashboard();
          } else if (act === "ch-select-all") {
            const sub = fn.subjectSummaryById(state.builderSubjectId);
            state.builderSelectedChapters = new Set((sub && sub.chapterSummaries ? sub.chapterSummaries : []).map((c) => c.id));
            fn.renderDashboard();
          } else if (act === "ch-weak-only") {
            const stats = state.analytics.chapterStats || {};
            const weakIds = Object.values(stats).filter((st) => st && st.subjectId === state.builderSubjectId && st.total > 0 && st.correct / st.total < 0.75).map((st) => st.chapterId);
            if (weakIds.length > 0) {
              state.builderSelectedChapters = new Set(weakIds);
            } else {
              const sub = fn.subjectSummaryById(state.builderSubjectId);
              state.builderSelectedChapters = new Set((sub && sub.chapterSummaries ? sub.chapterSummaries.slice(0, 3) : []).map((c) => c.id));
            }
            fn.renderDashboard();
          } else if (act === "ch-clear") {
            state.builderSelectedChapters.clear();
            fn.renderDashboard();
          } else if (act === "launch-custom-test") {
            const bp = fn.getBoardBlueprint(state.builderSubjectId);
            const isExactBoard = state.builderSelectedChapters.size === 0 && state.builderMcqCount >= bp.mcqTotal;
            launchInTestsTab({
              type: "custom",
              subjectId: state.builderSubjectId,
              chapterIds: Array.from(state.builderSelectedChapters),
              mcqCount: state.builderMcqCount,
              shortCount: state.builderShortCount,
              longCount: state.builderLongCount,
              durationMin: state.builderDurationMin,
              difficulty: state.builderDifficulty,
              practiceMode: state.builderPracticeMode,
              officialPattern: isExactBoard
            });
          } else if (act === "export-custom-pdf") {
            const subObj = fn.subjectSummaryById(state.builderSubjectId);
            const chIds = Array.from(state.builderSelectedChapters);
            const bp = fn.getBoardBlueprint(state.builderSubjectId);
            const isExactBoard = chIds.length === 0 && state.builderMcqCount >= bp.mcqTotal;
            const title = `Custom Question Paper — ${subObj ? subObj.nameHindi : state.builderSubjectId}` + (chIds.length ? ` (${chIds.length} Ch)` : " (Full Syllabus)");
            const session = fn.buildQuestionPool(
              state.builderSubjectId,
              chIds,
              state.builderMcqCount,
              state.builderShortCount,
              state.builderLongCount,
              title,
              state.builderDurationMin,
              isExactBoard,
              state.builderDifficulty,
              "timed"
            );
            fn.printSessionAsA4Pdf(session);
          } else if (act === "practice-subject") {
            const sub = this.getAttribute("data-sub");
            const bp = fn.getBoardBlueprint(sub);
            launchInTestsTab({
              type: "custom",
              subjectId: sub,
              chapterIds: [],
              mcqCount: bp.mcqTotal,
              shortCount: bp.shortTotal,
              longCount: bp.longTotal,
              durationMin: bp.durationMin,
              difficulty: "board",
              practiceMode: "timed",
              officialPattern: true
            });
          } else if (act === "launch-official-latest") {
            const paperId = this.getAttribute("data-paper-id") || "bseb-biology-2026";
            launchInTestsTab({ type: "model", paperId });
          } else if (act === "browse-official-sets") {
            launchInTestsTab({ type: "browse" });
          } else if (act === "launch-pyq-vvi") {
            const sub = this.getAttribute("data-sub") || state.boardSubId || "biology";
            launchInTestsTab({
              type: "custom",
              subjectId: sub,
              chapterIds: [],
              mcqCount: 35,
              shortCount: 10,
              longCount: 3,
              durationMin: 60,
              difficulty: "vvi",
              practiceMode: "instant",
              officialPattern: false
            });
          } else if (act === "launch-pyq-unique") {
            const sub = this.getAttribute("data-sub") || state.boardSubId || "biology";
            launchInTestsTab({
              type: "custom",
              subjectId: sub,
              chapterIds: [],
              mcqCount: 35,
              shortCount: 8,
              longCount: 2,
              durationMin: 60,
              difficulty: "ncert",
              practiceMode: "instant",
              officialPattern: false
            });
          } else if (act === "launch-expected-2027") {
            const sub = this.getAttribute("data-sub") || state.boardSubId || "biology";
            const bp = fn.getBoardBlueprint(sub);
            launchInTestsTab({
              type: "custom",
              subjectId: sub,
              chapterIds: [],
              mcqCount: bp.mcqTotal,
              shortCount: bp.shortTotal,
              longCount: bp.longTotal,
              durationMin: bp.durationMin,
              difficulty: "vvi",
              practiceMode: "timed",
              officialPattern: true
            });
          } else if (act === "practice-chapter") {
            const sub = this.getAttribute("data-sub");
            const ch = Number(this.getAttribute("data-ch") || 1);
            launchInTestsTab({
              type: "custom",
              subjectId: sub,
              chapterIds: [ch],
              mcqCount: 20,
              shortCount: 5,
              longCount: 2,
              durationMin: 35,
              difficulty: "board",
              practiceMode: "instant",
              officialPattern: false
            });
          } else if (act === "resume-saved") {
            launchInTestsTab({ type: "resume" });
          } else if (act === "discard-saved") {
            state.analytics.resumableTest = null;
            fn.persistAnalytics();
            fn.renderDashboard();
          } else if (act === "remove-bookmark") {
            const sub = this.getAttribute("data-sub");
            const ch = Number(this.getAttribute("data-ch") || 1);
            if (window.AndroidBridge && window.AndroidBridge.removeBookmark) {
              window.AndroidBridge.removeBookmark(sub, ch);
            }
            fn.renderDashboard();
          }
        };
      });
    }
    const api = {
      renderPortalSubjectDetailModalHtml,
      renderPortalStreakModalHtml,
      renderPortalOnboardingWizardHtml,
      getPortalObStreamSpec,
      portalObSubjectLabel,
      portalObSubjectId,
      renderPortalTargetWizardControlsHtml,
      renderPortalTargetModalHtml,
      bindDashboardEvents
    };
    ctx.registerFn(api);
    return api;
  }
