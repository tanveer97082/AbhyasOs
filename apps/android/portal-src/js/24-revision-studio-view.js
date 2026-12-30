  function createRevisionStudioView(ctx) {
    const { shared, state, fn } = ctx;
    const {
      captureHorizontalScrolls: _sharedCaptureHorizontalScrolls,
      classifySyllabusScope: _sharedClassifySyllabusScope,
      renderAutoPlayControlsHtml: _sharedRenderAutoPlayControlsHtml,
      renderCardPrevNextBarHtml: _sharedRenderCardPrevNextBarHtml,
      renderFlashcardFilterBarHtml: _sharedRenderFlashcardFilterBarHtml,
      renderQrSubjectScopeRowHtml: _sharedRenderQrSubjectScopeRowHtml,
      renderRevisionModeStripHtml: _sharedRenderRevisionModeStripHtml,
      restoreHorizontalScrolls: _sharedRestoreHorizontalScrolls
    } = shared;
    function renderRevisionView() {
      if (!fn.isPortalFeatureActive("revision_flashcards")) {
        fn.setPortalAppHtml(fn.renderPortalFeatureRestrictedHtml("revision_flashcards"));
        return;
      }
      try {
        const pendingMode = window.localStorage.getItem("abhyasos_portal_pending_qr_mode");
        if (pendingMode) {
          state.qrMode = pendingMode;
          window.localStorage.removeItem("abhyasos_portal_pending_qr_mode");
        }
      } catch (e) {
      }
      const subs = fn.loadSubjectsIndex();
      if ((!state.qrSubjectId || !fn.isSubjectEnabled(state.qrSubjectId)) && subs[0]) state.qrSubjectId = subs[0].id;
      const qrSubSummary = fn.subjectSummaryById(state.qrSubjectId) || subs[0];
      const chSummaries = qrSubSummary && qrSubSummary.chapterSummaries ? qrSubSummary.chapterSummaries : [];
      if (!chSummaries.some((c) => c.id === state.qrChapterId) && chSummaries[0]) state.qrChapterId = chSummaries[0].id;
      const isUrQr = fn.isUrduSubjectPortal(state.qrSubjectId);
      const useEnQr = fn.useEnglishFor(state.qrSubjectId);
      const activeChIds = fn.getQrActiveChapterIds(qrSubSummary);
      const missingQrIds = activeChIds.filter((cid) => !state.subjectChapterCache.has(state.qrSubjectId + ":" + Number(cid)));
      const hasAsyncBridge = typeof fn.getSubjectFullAsync === "function" && window.AndroidBridge && typeof window.AndroidBridge.getSubjectJsonAsync === "function";
      const qrAsyncFetchKey = `${state.qrSubjectId}:${activeChIds.join(",")}`;
      let activeChapters = [];
      if (missingQrIds.length > 0 && hasAsyncBridge && state.qrLoading !== qrAsyncFetchKey) {
        state.qrLoading = qrAsyncFetchKey;
        fn.getSubjectFullAsync(state.qrSubjectId, activeChIds).then(() => {
          if (state.qrLoading === qrAsyncFetchKey) state.qrLoading = false;
          if (MODE === "revision") renderRevisionView();
        }).catch(() => {
          if (state.qrLoading === qrAsyncFetchKey) state.qrLoading = false;
        });
      }
      const isQrFetching = missingQrIds.length > 0 && hasAsyncBridge && Boolean(state.qrLoading);
      if (!isQrFetching) {
        if (state.qrLoading) state.qrLoading = false;
        activeChapters = fn.getQrActiveChapters(state.qrSubjectId, qrSubSummary);
      }
      const activeCh = activeChapters[0];
      const cards = isQrFetching ? [] : fn.buildMultiChapterFlashcards(state.qrSubjectId, activeChapters, state.qrTopicFilter);
      if (state.qrCardIdx >= cards.length) state.qrCardIdx = 0;
      const knownCount = cards.filter((c) => state.quickRev.cardMastery[c.id] && state.quickRev.cardMastery[c.id].status === "known").length;
      const reviseCount = cards.filter((c) => state.quickRev.cardMastery[c.id] && state.quickRev.cardMastery[c.id].status === "revise").length;
      const mistakeCount = state.quickRev.mistakes.length;
      const dueQueue = fn.buildDueQueuePortal();
      const dueTodayCount = dueQueue.length;
      const activeChSum = chSummaries.find((c) => c.id === activeChIds[0]) || chSummaries[0];
      const qrScopeBadges = fn.getSelectedTopicBadgesPortal(state.qrSubjectId, state.qrSelectedTopicIds, state.qrSelectedSubTopicIds, useEnQr);
      const qrTopicCountTag = qrScopeBadges.length > 0 ? ` · 🎯 ${qrScopeBadges.length}` : "";
      const activeScopeKey = activeChIds.join(",") + "|" + Array.from(state.qrSelectedTopicIds).sort().join(".") + "|" + Array.from(state.qrSelectedSubTopicIds).sort().join(".");
      const chTriggerLbl = (activeChIds.length > 1 ? activeChIds.length >= chSummaries.length && chSummaries.length > 1 ? fn.t(`All ${chSummaries.length} Chapters`, `सभी ${chSummaries.length} अध्याय`) : fn.t(`${activeChIds.length} Chapters Selected`, `${activeChIds.length} अध्याय चयनित`) : activeChSum ? isUrQr ? `سبق ${activeChSum.id}: ${activeChSum.titleHindi}` : `Ch ${activeChSum.id}. ${fn.chapterDisplayTitle(activeChSum, useEnQr)}` : fn.t("Select Chapters", "अध्याय चुनें")) + qrTopicCountTag;
      const chCountBadge = chSummaries.length > 1 ? activeChIds.length >= chSummaries.length ? fn.t("All", "सभी") : `${activeChIds.length}/${chSummaries.length}` : "";
      const selectedChSums = activeChIds.map((cid) => chSummaries.find((c) => c.id === cid)).filter(Boolean);
      const chChipsBarHtml = chSummaries.length > 1 ? (
        activeChIds.length >= chSummaries.length ? `
      <div class="qr-ch-chips-bar">
        <span class="qr-ch-chip is-all"><span>✓ ${fn.t(`All ${chSummaries.length} chapters active`, `सभी ${chSummaries.length} अध्याय चयनित`)}</span></span>
        <button type="button" class="qr-ch-add-pill" data-open-sheet="qrChapter">${fn.t("Change", "बदलें")}</button>
        <button type="button" class="qr-ch-add-pill" data-rev-action="reset-ch-one">${fn.t("Ch 1 only", "केवल Ch 1")}</button>
      </div>` : activeChIds.length > 1 ? `
      <div class="qr-ch-chips-bar ${isUrQr ? "rtl-urdu" : ""}" ${isUrQr ? 'dir="rtl" lang="ur"' : ""}>
        ${selectedChSums.map((cs) => {
          const shortTitle = fn.chapterDisplayTitle(cs, useEnQr);
          const lbl = isUrQr ? `سبق ${cs.id}: ${cs.titleHindi}` : `Ch ${cs.id} · ${shortTitle}`;
          return `<span class="qr-ch-chip"><span class="qr-ch-chip-lbl">${fn.esc(lbl)}</span><button type="button" class="qr-ch-chip-x" data-rev-action="remove-ch" data-ch-id="${cs.id}" aria-label="${fn.t(`Remove Ch ${cs.id}`, `अध्याय ${cs.id} हटाएं`)}">✕</button></span>`;
        }).join("")}
        <button type="button" class="qr-ch-add-pill" data-open-sheet="qrChapter">+ ${fn.t("Add", "जोड़ें")}</button>
      </div>` : `
      <div class="qr-ch-chips-bar">
        <button type="button" class="qr-ch-add-pill" data-open-sheet="qrChapter">+ ${fn.t("Select multiple chapters", "एक से अधिक अध्याय चुनें")}</button>
      </div>`
      ) : "";
      const qrMultiScopeBannerHtml = qrScopeBadges.length > 0 ? `
      <div class="active-scope-banner" style="margin-bottom:10px;">
        <div class="active-scope-pills">
          ${qrScopeBadges.slice(0, 6).map((b) => `<span class="scope-chip-pill">🎯 ${fn.esc(b.label)}</span>`).join("")}
          ${qrScopeBadges.length > 6 ? `<span class="scope-chip-pill">+${qrScopeBadges.length - 6} ${fn.t("more", "और")}</span>` : ""}
        </div>
        <button type="button" class="btn btn-sm" id="btnClearQrMultiTopics" data-rev-action="clear-multi-topics">✕ ${fn.t("All Topics", "सभी टॉपिक")}</button>
      </div>` : "";
      const topicBannerHtml = state.qrTopicFilter ? `
      <div class="topic-filter-banner">
        <span>🎯 <strong>${fn.esc(state.qrTopicFilter)}</strong></span>
        <button type="button" class="btn btn-sm" id="btnClearQrTopicFilter" data-rev-action="clear-topic-filter">✕ ${fn.t("All Topics", "सभी विषय")}</button>
      </div>` : "";
      const portalDualRevBannerHtml = (() => {
        if (state.portalExamPackTrackId !== "board_neet_jee") return "";
        const dualGroups = [
          { subject: "Physics", neet: true, jee: true, ids: ["physicscb11", "physics"] },
          { subject: "Chemistry", neet: true, jee: true, ids: ["chemistrycb11", "chemistry"] },
          { subject: "Biology", neet: true, jee: false, ids: ["biologycb11", "biology"] },
          { subject: "Mathematics", neet: false, jee: true, ids: ["mathematicscb11", "mathematics"] }
        ];
        const groupOf = dualGroups.find((g) => g.ids.includes(state.qrSubjectId));
        const baseSubject = groupOf ? groupOf.subject : state.qrSubjectId;
        const tick = (ok, na) => na ? '<span style="color:var(--muted)">—</span>' : ok ? '<span style="color:var(--ok);font-weight:900">✓</span>' : '<span style="color:var(--danger);font-weight:900">✗</span>';
        let neetTick = false;
        let jeeTick = false;
        if (activeChSum && _sharedClassifySyllabusScope) {
          const titleEn = activeChSum.titleEnglish || activeChSum.titleHindi || "";
          try {
            neetTick = groupOf && groupOf.neet ? _sharedClassifySyllabusScope("NEET", baseSubject, titleEn) === "current" : false;
            jeeTick = groupOf && groupOf.jee ? _sharedClassifySyllabusScope("JEE", baseSubject, titleEn) === "current" : false;
          } catch (e) {
          }
        }
        const chips = dualGroups.map((g) => g.ids.map(
          (sid) => `<button type="button" class="btn btn-sm ${state.qrSubjectId === sid ? "btn-primary" : ""}" data-dual-rev-subject="${fn.esc(sid)}">${sid.includes("cb11") ? "11" : "12"} · ${fn.esc(g.subject)}</button>`
        ).join("")).join("");
        return `<div class="rev-dual-banner">
        <div class="rev-dual-title">🔀 ${fn.t("Dual Revision — Board + NEET/JEE (Class 11 + 12)", "Dual Revision — बोर्ड + NEET/JEE (कक्षा 11 + 12)")}</div>
        <div class="rev-dual-chips">${chips}</div>
        ${activeChSum ? `<div class="rev-dual-meta">${fn.t("Current chapter", "वर्तमान अध्याय")}: <strong>${fn.esc(fn.chapterDisplayTitle(activeChSum, useEnQr))}</strong> · Board ${tick(true, false)} · NEET ${tick(neetTick, !(groupOf && groupOf.neet))} · JEE ${tick(jeeTick, !(groupOf && groupOf.jee))}${groupOf && !neetTick && !jeeTick ? ` · <span style="color:var(--danger);font-weight:700">${fn.t("Extra-syllabus for entrance — revise only if board needs it", "Entrance के लिए extra-syllabus — केवल बोर्ड के लिए revision करें")}</span>` : ""}</div>` : ""}
      </div>`;
      })();
      let bodyHtml = "";
      if (isQrFetching) {
        bodyHtml = `<div class="qr-skeleton" aria-busy="true"><div class="qr-skeleton-avatar"></div><div class="qr-skeleton-line long"></div><div class="qr-skeleton-line short"></div><div class="qr-skeleton-line short"></div></div>`;
      } else if (state.qrMode === "chapter_quiz") {
        if (activeChapters.length > 0 && (!state.portalChapterQuiz || state.portalChapterQuiz.subjectId !== state.qrSubjectId || state.portalChapterQuiz.scopeKey !== activeScopeKey)) {
          state.portalChapterQuiz = fn.buildPortalChapter10Quiz(state.qrSubjectId, activeChapters);
        }
        bodyHtml = state.portalChapterQuiz ? fn.renderPortalChapterQuizHtml(state.portalChapterQuiz) : `<div class="weak-meta">${fn.t("Select a chapter to start the 10-question NCERT quiz.", "10-प्रश्न NCERT क्विज़ के लिए अध्याय चुनें।")}</div>`;
      } else if (state.qrMode === "flashcards") {
        const filterBar = _sharedRenderFlashcardFilterBarHtml({
          subjectId: state.qrSubjectId,
          bioDefsOnly: state.qrBioDefsOnly,
          searchQuery: state.qrFcSearch,
          activeFilter: state.qrFcFilter,
          t: fn.t
        });
        bodyHtml = `
        ${topicBannerHtml}
        ${filterBar}
        <div id="qrFcDeckArea">${fn.renderQrFlashcardDeckHtml(cards, knownCount, reviseCount, isUrQr)}</div>
      `;
      } else if (state.qrMode === "due_today") {
        if (dueQueue.length === 0) {
          bodyHtml = `
          <div class="rapid-sheet-box" style="text-align:center;padding:16px 10px;">
            <div style="font-size:24px;margin-bottom:4px;">🎉</div>
            <div style="font-weight:800;font-size:13.8px;color:var(--ok);margin-bottom:4px;">${fn.t("All Spaced Repetition Reviews Done Today!", "आज के सभी स्पेस्ड रिवीज़न कार्ड पूर्ण!")}</div>
            <div class="weak-meta" style="margin-bottom:10px;">${fn.t("Cards marked Hard or missed in tests appear here with 1d → 3d → 7d recall intervals.", '"कठिन" कार्ड या गलत हुए प्रश्न 1-दिन → 3-दिन → 7-दिन अंतराल पर यहाँ स्वतः जुड़ते हैं।')}</div>
            <button type="button" class="btn btn-primary btn-sm" data-qr-tab="flashcards">🃏 ${fn.t("Practice Flashcards", "फ्लैशकार्ड अभ्यास करें")}</button>
          </div>`;
        } else {
          if (state.qrDueIdx >= dueQueue.length) state.qrDueIdx = 0;
          const item = dueQueue[state.qrDueIdx] || dueQueue[0];
          const isUrDue = fn.isUrduSubjectPortal(item.subjectId) || fn.containsUrduScript(`${item.front} ${item.back}`);
          const nextDays = item.intervalDays < 1 ? 1 : item.intervalDays < 3 ? 3 : 7;
          bodyHtml = `
          <div class="qr-stat-strip">
            <span>⏰ ${fn.t("Due Queue", "आज देय")}: <strong>${state.qrDueIdx + 1}/${dueQueue.length}</strong> · ${fn.esc(item.tag)}</span>
            <span style="color:var(--brand);font-weight:800;">+${nextDays}d</span>
          </div>
          <div class="fc-swipe-wrap">
            <div class="fc-swipe-card-shell" id="qrDueSwipeShell">
              <div class="fc-swipe-stamp stamp-right">✓ ${fn.t("Easy", "आसान")}</div>
              <div class="fc-swipe-stamp stamp-left">↻ ${fn.t("Hard", "कठिन")}</div>
              <div class="fc-scene ${isUrDue ? "rtl-urdu urdu-text" : ""}" ${isUrDue ? 'dir="rtl" lang="ur"' : ""}>
                <div class="fc-card ${state.qrDueFlipped ? "flipped" : ""}" id="qrDueFlipCard" data-rev-action="due-flip" role="button" tabindex="0">
                  <div class="fc-face fc-front">
                    <div class="fc-tag">⏰ ${fn.esc(item.tag)}</div>
                    <div class="fc-body">${fn.escMath(item.front)}</div>
                    <div class="fc-hint"><span>${fn.t("Tap to flip · Swipe to rate", "पलटने हेतु टैप · रेट हेतु स्वाइप")}</span><span>↻</span></div>
                  </div>
                  <div class="fc-face fc-back">
                    <div class="fc-tag">${fn.t("Spaced Recall Key (1d · 3d · 7d)", "स्पेस्ड रिकॉल उत्तर (1d · 3d · 7d)")}</div>
                    <div class="fc-body">${fn.escMath(item.back)}</div>
                    <div class="fc-hint"><span>${fn.t(`Good/Easy → next in +${nextDays}d`, `ठीक/आसान → ${nextDays} दिन बाद`)}</span><span>✓</span></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div class="fc-rate-row">
            <button type="button" class="fc-rate-btn is-hard" data-rev-action="due-rate" data-due-rate="hard" data-due-kind="${fn.esc(item.kind)}" data-due-id="${fn.esc(item.id)}" data-due-sub="${fn.esc(item.subjectId)}" data-due-ch="${item.chapterId}" data-due-topic="${fn.esc(item.topic || "")}">↻ ${fn.t("Hard", "कठिन")}</button>
            <button type="button" class="fc-rate-btn is-good" data-rev-action="due-rate" data-due-rate="good" data-due-kind="${fn.esc(item.kind)}" data-due-id="${fn.esc(item.id)}" data-due-sub="${fn.esc(item.subjectId)}" data-due-ch="${item.chapterId}" data-due-topic="${fn.esc(item.topic || "")}">👍 ${fn.t(`Good (+${nextDays}d)`, `ठीक (+${nextDays}d)`)}</button>
            <button type="button" class="fc-rate-btn is-easy" data-rev-action="due-rate" data-due-rate="easy" data-due-kind="${fn.esc(item.kind)}" data-due-id="${fn.esc(item.id)}" data-due-sub="${fn.esc(item.subjectId)}" data-due-ch="${item.chapterId}" data-due-topic="${fn.esc(item.topic || "")}">✓ ${fn.t("Easy (+7d)", "आसान (+7d)")}</button>
          </div>
          ${_sharedRenderCardPrevNextBarHtml({
            flipAttr: 'data-rev-action="due-flip"',
            flipLabel: state.qrDueFlipped ? fn.t("Question", "प्रश्न") : fn.t("Flip", "पलटें"),
            prevAttr: 'data-rev-action="due-nav" data-due-nav="-1"',
            nextAttr: 'data-rev-action="due-nav" data-due-nav="1"',
            t: fn.t
          })}`;
        }
      } else if (state.qrMode === "diagram_quiz") {
        const scopedDiagrams = fn.extractDiagramsPortal(state.qrSubjectId, activeChapters, useEnQr);
        let usedDiagFallback = false;
        let diagrams = scopedDiagrams;
        if (diagrams.length === 0) {
          const allChs = (fn.loadSubjectFull(state.qrSubjectId) || {}).chapters || activeChapters;
          const allDiagrams = fn.extractDiagramsPortal(state.qrSubjectId, allChs, useEnQr);
          if (allDiagrams.length > 0) {
            diagrams = allDiagrams;
            usedDiagFallback = activeChIds.length < chSummaries.length;
          }
        }
        if (diagrams.length === 0) {
          bodyHtml = `
          <div class="rapid-sheet-box" style="text-align:center;padding:16px 12px;">
            <div style="font-size:22px;margin-bottom:4px;">🔬</div>
            <div style="font-weight:800;font-size:13.5px;color:var(--ink);margin-bottom:4px;">${fn.t("Interactive NCERT Diagrams Available in Science & Maths", "इंटरैक्टिव NCERT आरेख विज्ञान व गणित में उपलब्ध हैं")}</div>
            <div class="weak-meta" style="margin-bottom:10px;">${fn.t("Tap a subject below to practice labeled board diagrams:", "नामांकित बोर्ड आरेख अभ्यास के लिए विषय चुनें:")}</div>
            <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:8px;">
              <button type="button" class="btn btn-primary btn-sm" data-diag-switch-sub="biology">🧬 ${fn.t("Biology", "जीव विज्ञान")}</button>
              <button type="button" class="btn btn-sm" data-diag-switch-sub="physics">⚡ ${fn.t("Physics", "भौतिकी")}</button>
              <button type="button" class="btn btn-sm" data-diag-switch-sub="chemistry">🧪 ${fn.t("Chemistry", "रसायन विज्ञान")}</button>
              <button type="button" class="btn btn-sm" data-diag-switch-sub="mathematics">📐 ${fn.t("Mathematics", "गणित")}</button>
            </div>
          </div>`;
        } else {
          if (state.qrDiagramIdx >= diagrams.length) state.qrDiagramIdx = 0;
          const diag = diagrams[state.qrDiagramIdx] || diagrams[0];
          const dMode = state.qrDiagramMode || "explore";
          const baseLabels = fn.buildInteractiveDiagramPortal(diag.svgRaw, { mode: "explore", diagId: diag.id }).labels;
          const totalParts = baseLabels.length;
          if (!state.qrDiagramActivePin[diag.id] && totalParts > 0) state.qrDiagramActivePin[diag.id] = baseLabels[0].num;
          if (!state.qrDiagramMatchMatched[diag.id]) state.qrDiagramMatchMatched[diag.id] = {};
          const matchedMap = state.qrDiagramMatchMatched[diag.id];
          if (dMode === "match") {
            const curSelPin = state.qrDiagramMatchSelectedPin[diag.id];
            const curSelLbl = state.qrDiagramMatchSelectedLabel[diag.id];
            if (curSelPin && matchedMap[curSelPin]) state.qrDiagramMatchSelectedPin[diag.id] = null;
            if (curSelLbl && matchedMap[curSelLbl]) state.qrDiagramMatchSelectedLabel[diag.id] = null;
          }
          let qz = state.qrDiagramQuizState[diag.id];
          if (!qz || qz.order.length !== totalParts) {
            const seed = diag.id.split("").reduce((a, c) => a + c.charCodeAt(0), 0) + 17;
            qz = { order: fn.seededShuffle(baseLabels.map((l) => l.num), seed), idx: 0, results: {}, chosenOpt: null, score: 0 };
            state.qrDiagramQuizState[diag.id] = qz;
          }
          const activeQTarget = dMode === "quiz" && qz.idx < qz.order.length ? qz.order[qz.idx] : null;
          const wrongInfo = state.qrDiagramMatchWrong[diag.id] || null;
          const rendered = fn.buildInteractiveDiagramPortal(diag.svgRaw, {
            mode: dMode,
            diagId: diag.id,
            activePin: dMode === "explore" ? state.qrDiagramActivePin[diag.id] : dMode === "match" ? state.qrDiagramMatchSelectedPin[diag.id] : null,
            matchedPins: matchedMap,
            wrongPin: dMode === "match" && wrongInfo ? wrongInfo.pin : null,
            quizTargetPin: activeQTarget,
            quizResults: qz.results
          });
          const matchedCnt = baseLabels.filter((l) => matchedMap[l.num]).length;
          const qAnsweredCnt = Object.keys(qz.results).length;
          const dTitle = useEnQr && diag.titleEn ? diag.titleEn : diag.title;
          let labHtml = "";
          if (dMode === "explore") {
            const selPin = state.qrDiagramActivePin[diag.id] || (baseLabels[0] ? baseLabels[0].num : 1);
            const selLbl = baseLabels.find((l) => l.num === selPin) || baseLabels[0];
            const note = selLbl ? fn.getDiagramPartNotePortal(selLbl.text, state.qrSubjectId, useEnQr) : null;
            labHtml = `
            ${note ? `<div class="diag-inspect-card"><div class="diag-inspect-head"><span class="diag-inspect-badge">${selPin}</span><strong>${fn.esc(note.title)}</strong><span class="diag-inspect-tag">NCERT Ch ${diag.chapterId}</span></div><p class="diag-inspect-fn">${fn.esc(note.fn)}</p><div class="diag-inspect-tip">💡 ${fn.esc(note.examTip)}</div></div>` : ""}
            <div class="diag-part-pills">${baseLabels.map((lbl) => `<button type="button" class="diag-pin-chip ${lbl.num === selPin ? "active-inspect" : ""}" data-diagram-pin="${lbl.num}" data-diag-id="${fn.esc(diag.id)}"><span class="diag-pin-badge">${lbl.num}</span><span>${fn.esc(lbl.text)}</span></button>`).join("")}</div>`;
          } else if (dMode === "match") {
            const allDone = totalParts > 0 && matchedCnt === totalParts;
            const mistakes = state.qrDiagramMatchMistakes[diag.id] || 0;
            const acc = totalParts > 0 ? Math.max(0, Math.round(totalParts / Math.max(totalParts, totalParts + mistakes) * 100)) : 100;
            const selPin = state.qrDiagramMatchSelectedPin[diag.id] || null;
            const selLblNum = state.qrDiagramMatchSelectedLabel[diag.id] || null;
            const selLblObj = selLblNum ? baseLabels.find((l) => l.num === selLblNum) : null;
            const lastMatched = state.qrDiagramMatchLastMatched[diag.id] || null;
            const lastMatchedNote = lastMatched ? fn.getDiagramPartNotePortal(lastMatched.text, state.qrSubjectId, useEnQr) : null;
            const shuffledLbls = fn.seededShuffle(baseLabels, diag.id.split("").reduce((a, c) => a + c.charCodeAt(0), 0) + 53);
            const matchPrompt = selPin ? fn.t(`Pin (${selPin}) selected — tap matching NCERT label:`, `पिन (${selPin}) चयनित — सही NCERT लेबल टैप करें:`) : selLblObj ? fn.t(`"${selLblObj.text}" selected — tap its Pin on diagram or below:`, `"${selLblObj.text}" चयनित — आरेख या नीचे इसका पिन टैप करें:`) : fn.t("Tap any Pin OR any Label first to pair them.", "पहले किसी भी पिन या लेबल को टैप करके जोड़ी मिलाएँ।");
            labHtml = allDone ? `<div class="diag-complete-banner">
                 <div class="diag-complete-head"><div><div class="diag-complete-title">🎉 ${fn.t(`All ${totalParts}/${totalParts} Parts Matched!`, `सभी ${totalParts}/${totalParts} भाग सही मिले!`)}</div><div class="diag-complete-sub">${fn.t(`Accuracy: ${acc}% · Ready for 5M Board Diagram`, `सटीकता: ${acc}% · 5M बोर्ड आरेख तैयार`)}</div></div><span class="diag-acc-pill">${acc}%</span></div>
                 <div class="diag-complete-badges">${baseLabels.map((l) => `<span class="diag-matched-tag">✓ (${l.num}) ${fn.esc(l.text)}</span>`).join("")}</div>
                 <div class="diag-complete-actions"><button type="button" class="btn btn-sm" id="btnPortalDiagReset" data-diag-id="${fn.esc(diag.id)}">↻ ${fn.t("Retry", "पुनः प्रयास")}</button><button type="button" class="btn btn-primary btn-sm" id="btnPortalDiagNext" data-diag-total="${diagrams.length}">${fn.t("Next Diagram →", "अगला आरेख →")}</button></div>
               </div>` : `<div class="diag-match-instruction"><span>${fn.esc(matchPrompt)}</span><span class="diag-progress-pill">${fn.t("Matched", "मिले")}: ${matchedCnt} / ${totalParts} ✓</span></div>
               ${lastMatched && lastMatchedNote ? `<div class="diag-match-tooltip"><div class="diag-match-tooltip-title">✓ (${lastMatched.num}) ${fn.esc(lastMatchedNote.title)}</div><div>${fn.esc(lastMatchedNote.fn)}</div><div style="margin-top:3px;font-weight:700;font-size:11.2px;opacity:.92;">💡 ${fn.esc(lastMatchedNote.examTip)}</div></div>` : ""}
               <div class="diag-pin-slot-row">${baseLabels.map((l) => {
              const pinN = Number(l.num);
              const isM = Boolean(matchedMap[pinN] || matchedMap[String(pinN)]);
              const isSel = selPin !== null && Number(selPin) === pinN;
              const isW = Boolean(wrongInfo && Number(wrongInfo.pin) === pinN);
              const inlineStyle = isM ? "background:#047857 !important;border:2px solid #065f46 !important;color:#ffffff !important;opacity:1 !important;" : isW ? "background:#b91c1c !important;border:2px solid #991b1b !important;color:#ffffff !important;opacity:1 !important;" : isSel ? "background:rgba(59,130,246,0.22) !important;border:2px solid #3b82f6 !important;color:inherit !important;opacity:1 !important;" : "";
              return `<button type="button" class="diag-slot-btn ${isM ? "is-matched" : ""} ${isSel ? "is-selected" : ""} ${isW ? "is-wrong-shake" : ""}"${inlineStyle ? ` style="${inlineStyle}"` : ""} data-diagram-pin="${pinN}" data-diag-id="${fn.esc(diag.id)}" ${isM ? "disabled" : ""}>${isM ? "✓ " + pinN : "Pin " + pinN}</button>`;
            }).join("")}</div>
               <div class="diagram-pins-grid">${shuffledLbls.map((lbl) => {
              const lblN = Number(lbl.num);
              const isM = Boolean(matchedMap[lblN] || matchedMap[String(lblN)]);
              const isSel = selLblNum !== null && Number(selLblNum) === lblN;
              const isW = Boolean(wrongInfo && Number(wrongInfo.labelNum) === lblN);
              const inlineStyle = isM ? "background:#047857 !important;border:2px solid #065f46 !important;color:#ffffff !important;opacity:1 !important;" : isW ? "background:#b91c1c !important;border:2px solid #991b1b !important;color:#ffffff !important;opacity:1 !important;" : isSel ? "background:rgba(59,130,246,0.22) !important;border:2px solid #3b82f6 !important;color:inherit !important;opacity:1 !important;" : "";
              return `<button type="button" class="diag-match-pill ${isM ? "is-matched" : ""} ${isSel ? "is-selected" : ""} ${isW ? "is-wrong-shake" : ""}"${inlineStyle ? ` style="${inlineStyle}"` : ""} data-diagram-label="${lblN}" data-diag-match-label="${lblN}" data-diag-label-text="${fn.esc(lbl.text)}" data-diag-id="${fn.esc(diag.id)}" ${isM ? "disabled" : ""}><span>${isM ? "✓" : isW ? "✕" : isSel ? "●" : "•"}</span><span>${fn.esc(lbl.text)}</span></button>`;
            }).join("")}</div>`;
          } else {
            const qDone = totalParts > 0 && qAnsweredCnt >= totalParts;
            const qPct = totalParts > 0 ? Math.round(qz.score / totalParts * 100) : 0;
            if (qDone) {
              const missedCnt = baseLabels.filter((l) => qz.results[l.num] === "wrong").length;
              labHtml = `<div class="diag-complete-banner ${qPct >= 75 ? "" : "review"}">
              <div class="diag-complete-head"><div><div class="diag-complete-title">🏆 ${fn.t(`Diagram Quiz Complete · ${qz.score}/${totalParts}`, `आरेख क्विज़ पूर्ण · ${qz.score}/${totalParts}`)}</div><div class="diag-complete-sub">${missedCnt ? fn.t(`${missedCnt} missed part(s) logged to Weak Topics.`, `${missedCnt} छूटे भाग Weak Topics में सेव।`) : fn.t("Perfect recall on every NCERT label!", "हर NCERT लेबल बिल्कुल सही!")}</div></div><span class="diag-acc-pill">${qPct}%</span></div>
              <div class="diag-complete-badges">${baseLabels.map((l) => `<span class="${qz.results[l.num] === "correct" ? "diag-matched-tag" : "diag-missed-tag"}">${qz.results[l.num] === "correct" ? "✓" : "✕"} (${l.num}) ${fn.esc(l.text)}</span>`).join("")}</div>
              <div class="diag-complete-actions"><button type="button" class="btn btn-sm" id="btnPortalDiagReset" data-diag-id="${fn.esc(diag.id)}">↻ ${fn.t("Retry Quiz", "पुनः क्विज़")}</button><button type="button" class="btn btn-primary btn-sm" id="btnPortalDiagNext" data-diag-total="${diagrams.length}">${fn.t("Next Diagram →", "अगला आरेख →")}</button></div>
            </div>`;
            } else if (activeQTarget !== null) {
              const tLbl = baseLabels.find((l) => l.num === activeQTarget) || baseLabels[0];
              const dists = fn.seededShuffle(baseLabels.filter((l) => l.num !== tLbl.num), activeQTarget * 31 + diag.id.length * 13).slice(0, 3);
              const opts = fn.seededShuffle([tLbl].concat(dists), activeQTarget * 17 + 9);
              const ansState = qz.results[tLbl.num] || null;
              const note = fn.getDiagramPartNotePortal(tLbl.text, state.qrSubjectId, useEnQr);
              labHtml = `<div class="diag-quiz-box">
              <div class="diag-quiz-prompt-row"><span class="diag-quiz-qnum">Q ${qz.idx + 1}/${totalParts}</span><span class="diag-quiz-prompt">${fn.t("Identify the pulsing (?) structure on the diagram:", "आरेख पर चमकती (?) संरचना पहचानें:")}</span><span class="diag-quiz-score">${fn.t("Score", "स्कोर")}: <strong>${qz.score}/${qAnsweredCnt}</strong></span></div>
              <div class="diag-quiz-opts">${opts.map((op) => {
                let cls = "";
                if (ansState) {
                  if (op.num === tLbl.num) cls = "is-correct";
                  else if (qz.chosenOpt === op.num) cls = "is-wrong";
                }
                return `<button type="button" class="diag-quiz-opt ${cls}" data-diag-quiz-opt="${op.num}" data-diag-quiz-target="${tLbl.num}" data-diag-id="${fn.esc(diag.id)}" data-diag-ch="${diag.chapterId}" data-diag-target-text="${fn.esc(tLbl.text)}"><span>${fn.esc(op.text)}</span>${ansState && op.num === tLbl.num ? "<span>✓</span>" : ""}${ansState && qz.chosenOpt === op.num && op.num !== tLbl.num ? "<span>✕</span>" : ""}</button>`;
              }).join("")}</div>
              ${ansState ? `<div class="diag-quiz-feedback ${ansState === "correct" ? "is-correct" : "is-wrong"}"><div style="font-weight:800;margin-bottom:3px;">${ansState === "correct" ? "✓ " + fn.t("Correct!", "सही!") + " — " + fn.esc(tLbl.text) : "✕ " + fn.t("Correct:", "सही उत्तर:") + " " + fn.esc(tLbl.text)}</div><div style="font-size:11.5px;">${fn.esc(note.fn)}</div><div style="margin-top:8px;display:flex;justify-content:flex-end;"><button type="button" class="btn btn-primary btn-sm" id="btnPortalDiagQuizNext" data-diag-id="${fn.esc(diag.id)}">${qz.idx + 1 < totalParts ? fn.t("Next Part →", "अगला भाग →") : fn.t("View Result →", "परिणाम देखें →")}</button></div></div>` : ""}
            </div>`;
            }
          }
          bodyHtml = `
          ${usedDiagFallback ? `<div class="topic-filter-banner" style="margin-bottom:8px;"><span>ℹ️ ${fn.t("Showing subject diagrams (none mapped to current chapter selection).", "चयनित अध्याय में आरेख न मिलने पर विषय के अन्य आरेख दिखाए जा रहे हैं।")}</span></div>` : ""}
          <div class="qr-stat-strip">
            <span>🔬 <strong>${fn.esc(dTitle)}</strong></span>
            <span>${dMode === "explore" ? `${totalParts} ${fn.t("Parts", "भाग")}` : dMode === "match" ? `${fn.t("Matched", "मिले")}: <strong style="color:#10b981;">${matchedCnt}/${totalParts}</strong>` : `${fn.t("Score", "स्कोर")}: <strong style="color:#10b981;">${qz.score}/${totalParts}</strong>`}</span>
          </div>
          <div class="diagram-picker-strip">
            ${diagrams.slice(0, 24).map((d, di) => `<button type="button" class="d3-filter-chip ${di === state.qrDiagramIdx ? "active" : ""}" data-diag-select="${di}">${d.curated ? "⭐ " : ""}${fn.esc((useEnQr && d.titleEn ? d.titleEn : d.title).slice(0, 44))}</button>`).join("")}
          </div>
          <div class="diag-mode-bar" role="tablist">
            <button type="button" class="diag-mode-btn ${dMode === "explore" ? "active" : ""}" data-diag-mode="explore">🔍 ${fn.t("Explore Parts", "भाग जानें")}</button>
            <button type="button" class="diag-mode-btn ${dMode === "match" ? "active" : ""}" data-diag-mode="match">🧩 ${fn.t("Match Labels", "लेबल मिलाएँ")}</button>
            <button type="button" class="diag-mode-btn ${dMode === "quiz" ? "active" : ""}" data-diag-mode="quiz">🎯 ${fn.t("Diagram Quiz", "आरेख क्विज़")}</button>
            <button type="button" class="diag-mode-reset" id="btnPortalDiagResetTop" data-diag-id="${fn.esc(diag.id)}">↻ ${fn.t("Reset", "रीसेट")}</button>
          </div>
          <div class="diagram-quiz-stage" data-diag-id="${fn.esc(diag.id)}" data-diag-mode="${dMode}">${rendered.maskedSvg}</div>
          ${labHtml}`;
        }
      } else if (state.qrMode === "last_hour") {
        const digests = fn.buildLastHourDigestPortal(activeChapters, useEnQr);
        bodyHtml = `
        <div class="qr-stat-strip" style="align-items:center;">
          <div>
            <strong style="font-size:12.8px;color:var(--brand-dark);">⚡ ${fn.esc(qrSubSummary ? fn.formatSubjectName(qrSubSummary) : state.qrSubjectId)} — ${fn.t("1-Page Last-Hour Sheet", "1-पेज लास्ट-आवर शीट")}</strong>
            <div style="font-size:11px;color:var(--muted);">${fn.t(`${digests.length} chapter${digests.length === 1 ? "" : "s"} in 1 printable A4 pocket sheet.`, `${digests.length} ${digests.length === 1 ? "अध्याय" : "अध्यायों"} के सूत्र व नियम 1 प्रिंटेबल A4 शीट में।`)}</div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${activeChIds.length < chSummaries.length ? `<button type="button" class="btn btn-sm" data-rev-action="select-all-ch">${fn.t(`All ${chSummaries.length} Ch`, `सभी ${chSummaries.length} अध्याय`)}</button>` : ""}
            <button type="button" class="btn btn-primary btn-sm" id="btnPortalPrintLastHour" data-rev-action="print-last-hour">🖨️ ${fn.t("Print A4", "प्रिंट A4")}</button>
          </div>
        </div>
        <div class="last-hour-grid ${isUrQr ? "rtl-urdu" : ""}" ${isUrQr ? 'dir="rtl" lang="ur"' : ""}>
          ${digests.map((d) => `
            <div class="last-hour-card">
              <div class="last-hour-ch-title">Ch ${d.chapterId}. ${fn.esc(d.title)}</div>
              <ul class="last-hour-list">${d.items.map((it) => `<li>${fn.escMath(it)}</li>`).join("")}</ul>
            </div>`).join("")}
        </div>`;
      } else if (state.qrMode === "weak_topics") {
        const rows = [];
        const subSummariesCh = qrSubSummary && Array.isArray(qrSubSummary.chapterSummaries) ? qrSubSummary.chapterSummaries : [];
        activeChapters.forEach((ch) => {
          const chSum = subSummariesCh.find((c) => Number(c.id) === Number(ch.id));
          const unitLbl = chSum && chSum.unitLabel || ch.unitLabel || "";
          const chName = fn.chapterDisplayTitle(ch, useEnQr);
          const topics = fn.getChapterTopicList(ch, useEnQr, state.qrSubjectId);
          topics.forEach((tp) => {
            const key = `${state.qrSubjectId}:${ch.id}:${tp.slice(0, 80)}`;
            const stat = state.quickRev.topicStats && state.quickRev.topicStats[key] || null;
            const total = stat ? stat.total || 0 : 0;
            const correct = stat ? stat.correct || 0 : 0;
            const errors = stat && typeof stat.errors === "number" ? stat.errors : Math.max(0, total - correct);
            const pct = total > 0 ? Math.round(correct / total * 100) : -1;
            const status = pct < 0 ? "unrevised" : pct < 70 ? "weak" : pct >= 75 ? "strong" : "mid";
            rows.push({
              chId: ch.id,
              chPath: `${unitLbl ? unitLbl + " → " : ""}Ch ${ch.id}: ${String(chName || "").slice(0, 26)}`,
              topic: tp,
              total,
              correct,
              errors,
              pct,
              status
            });
          });
        });
        rows.sort((a, b) => {
          const rank = (s) => s === "weak" ? 0 : s === "unrevised" ? 1 : s === "mid" ? 2 : 3;
          if (rank(a.status) !== rank(b.status)) return rank(a.status) - rank(b.status);
          if (a.status === "weak" && b.status === "weak" && b.errors !== a.errors) return b.errors - a.errors;
          return a.pct - b.pct;
        });
        const weakCnt = rows.filter((r2) => r2.status === "weak").length;
        const strongCnt = rows.filter((r2) => r2.status === "strong").length;
        bodyHtml = `
        <div class="qr-stat-strip">
          <span>🎯 <strong>${fn.t("NCERT Sub-Topic Weakness Tracker", "NCERT उप-टॉपिक कमज़ोरी ट्रैकर")}</strong> (${rows.length})</span>
          <span>${fn.t("Weak", "कमज़ोर")}: <strong style="color:var(--danger);">${weakCnt}</strong> · ${fn.t("Strong", "मज़बूत")}: <strong style="color:var(--ok);">${strongCnt}</strong></span>
        </div>
        <div style="font-size:11.2px;color:var(--muted);margin-bottom:7px;">${fn.t("Auto-updates from wrong MCQs, <60% 2M/5M subjective scores, and Quick Revision drills.", "गलत MCQ व 60% से कम अंक वाले 2M/5M उत्तरों से संबंधित NCERT उप-टॉपिक स्वतः कमज़ोर चिह्नित होते हैं।")}</div>
        <div class="weak-topic-list ${isUrQr ? "rtl-urdu" : ""}" ${isUrQr ? 'dir="rtl" lang="ur"' : ""}>
          ${rows.slice(0, 30).map((r2) => {
          const errStr = r2.errors > 0 ? ` · ${r2.errors} ${fn.t("err", "त्रुटि")}` : "";
          const statusTxt = r2.pct < 0 ? fn.t("Unrevised · Practice now", "अपठित · अभी अभ्यास करें") : r2.status === "weak" ? `${r2.pct}% (${r2.correct}/${r2.total}${errStr}) · ${fn.t("Weak Topic", "कमज़ोर टॉपिक")}` : r2.status === "strong" ? `${r2.pct}% (${r2.correct}/${r2.total}) · ${fn.t("Strong", "मज़बूत")}` : `${r2.pct}% (${r2.correct}/${r2.total})`;
          return `
              <div class="weak-topic-row ${r2.status}">
                <div style="min-width:0;flex:1;">
                  <div class="weak-topic-title">${fn.esc(r2.topic)}</div>
                  <div class="weak-topic-meta">${fn.esc(r2.chPath)} · ${fn.esc(statusTxt)}</div>
                </div>
                <div style="display:flex;gap:6px;direction:ltr;">
                  <button type="button" class="btn btn-sm" data-rev-action="drill-topic-fc" data-drill-topic-fc="${fn.esc(r2.topic)}">🃏 ${fn.t("Cards", "कार्ड")}</button>
                  <button type="button" class="btn btn-primary btn-sm" data-rev-action="drill-topic-tf" data-drill-topic-tf="${fn.esc(r2.topic)}">✓/✕ ${fn.t("Drill", "ड्रिल")}</button>
                </div>
              </div>`;
        }).join("")}
        </div>
      `;
      } else if (state.qrMode === "rapid_sheet") {
        bodyHtml = activeChapters.map((chItem) => {
          const facts = useEnQr && Array.isArray(chItem.importantFactsEn) && chItem.importantFactsEn.length ? chItem.importantFactsEn : chItem.importantFacts || [];
          const keyGroups = useEnQr && Array.isArray(chItem.keyPointGroupsEn) && chItem.keyPointGroupsEn.length ? chItem.keyPointGroupsEn : chItem.keyPointGroups || [];
          const tbl = useEnQr && chItem.tableEn ? chItem.tableEn : chItem.table;
          const exp27 = chItem.expected2027 || null;
          const expMcqs = exp27 && Array.isArray(exp27.mcqs) ? exp27.mcqs : [];
          const expShorts = exp27 && Array.isArray(exp27.shortQuestions) ? exp27.shortQuestions : [];
          return `
          <div class="rapid-sheet-box ${isUrQr ? "rtl-urdu" : ""}" ${isUrQr ? 'dir="rtl" lang="ur"' : ""} style="margin-bottom:10px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
              <strong>⚡ Ch ${chItem.id}. ${fn.esc(fn.chapterDisplayTitle(chItem, useEnQr))}</strong>
              <button type="button" class="btn btn-sm" data-rev-action="open-notes" data-rev-open-notes="${fn.esc(state.qrSubjectId)}" data-rev-ch="${chItem.id}">📖 ${fn.t("Full A4 Notes", "पूर्ण A4 नोट्स")}</button>
            </div>
            ${facts.length ? `<h4>${isUrQr ? "اہم فارمولے اور VVI نکات" : fn.t("Key Formulas, Exceptions & VVI Facts", "मुख्य सूत्र, अपवाद और VVI तथ्य")}</h4><ul>${facts.slice(0, 6).map((f) => `<li>${fn.escMath(f)}</li>`).join("")}</ul>` : ""}
            ${keyGroups.length ? `<h4>${isUrQr ? "فوری نظرثانی خلاصہ" : fn.t("High-Yield Concept Summary", "त्वरित अवधारणा सारांश")}</h4><ul>${keyGroups.slice(0, 4).map((g) => `<li><strong>${fn.escMath(g.heading)}:</strong> ${fn.escMath((g.points || []).slice(0, 2).join(" · "))}</li>`).join("")}</ul>` : ""}
            ${tbl && Array.isArray(tbl.headers) && tbl.headers.length ? `
              <h4>${fn.escMath(tbl.title || fn.t("Quick Comparison Table", "त्वरित तुलना तालिका"))}</h4>
              <div style="overflow-x:auto;">
                <table class="rapid-sheet-table">
                  <thead><tr>${tbl.headers.map((h) => `<th>${fn.escMath(h)}</th>`).join("")}</tr></thead>
                  <tbody>${(tbl.rows || []).slice(0, 4).map((r2) => `<tr>${r2.map((c) => `<td>${fn.escMath(c)}</td>`).join("")}</tr>`).join("")}</tbody>
                </table>
              </div>` : ""}
            ${expMcqs.length || expShorts.length ? `
              <h4>🎯 ${isUrQr ? "2027 بورڈ متوقع نکات" : fn.t("2027 Board Expected Pointers", "2027 बोर्ड संभावित बिंदु")}</h4>
              <ul>
                ${expMcqs.slice(0, 3).map((m) => {
            const opts = fn.mcqOptionsList(m, useEnQr);
            return `<li><strong>${fn.escMath(fn.mcqQuestionText(m, useEnQr))}</strong> → ${fn.escMath(opts[Number(m.correctIndex) || 0] || "")}</li>`;
          }).join("")}
                ${expShorts.slice(0, 2).map((s) => `<li><strong>2M:</strong> ${fn.escMath(fn.subjQuestionText(s, useEnQr))}</li>`).join("")}
              </ul>` : ""}
          </div>`;
        }).join("");
      } else if (state.qrMode === "sprint") {
        if (!state.qrSprint) {
          bodyHtml = `
          <div class="rapid-sheet-box">
            <div style="font-weight:800;font-size:13.5px;color:var(--brand-dark);margin-bottom:4px;">🔥 ${fn.t("10-Question Timed Active Recall Sprint", "10-प्रश्न टाइम्ड एक्टिव रिकॉल स्प्रिंट")}</div>
            <div class="weak-meta" style="margin-bottom:10px;">
              ${fn.t(`5-minute timer · Mixes Mistake Book, 2027 Expected & VVI PYQs from ${activeChIds.length} selected chapter(s).`, `5 मिनट टाइमर · चुने हुए ${activeChIds.length} अध्याय, मिस्टेक बुक और 2027 संभावित VVI PYQ का अभ्यास।`)}
            </div>
            <div class="qr-stat-strip" style="padding-top:0;">
              <span>${fn.t("Sprints Done", "पूर्ण स्प्रिंट")}: <strong>${state.quickRev.sprintsCompleted || 0}</strong></span>
              <span>${fn.t("Best Accuracy", "सर्वश्रेष्ठ सटीकता")}: <strong style="color:var(--ok);">${state.quickRev.sprintBestScore || 0}%</strong></span>
            </div>
            <button type="button" class="btn btn-primary" style="width:100%;" id="btnStartQrSprint" data-rev-action="sprint-start">⚡ ${fn.t("Start 10Q Sprint (5:00)", "10 प्रश्न स्प्रिंट शुरू करें (5:00)")}</button>
          </div>
        `;
        } else if (state.qrSprint.finished) {
          let score = 0;
          state.qrSprint.mcqs.forEach((m, i) => {
            if (state.qrSprint.answers[i] === Number(m.correctIndex)) score++;
          });
          const total = Math.max(1, state.qrSprint.mcqs.length);
          const pct = Math.round(score / total * 100);
          bodyHtml = `
          <div class="rapid-sheet-box">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <strong style="font-size:14.5px;color:var(--brand-dark);">🏁 ${fn.t("Sprint Complete!", "स्प्रिंट पूर्ण!")}</strong>
              <strong style="font-size:18px;color:${pct >= 70 ? "var(--ok)" : "var(--warn)"};">${score}/${total} (${pct}%)</strong>
            </div>
            <div class="weak-meta" style="margin-bottom:10px;">
              ${fn.t("Missed questions were automatically added to your Mistake Book & Topic Tracker.", "गलत हुए प्रश्न स्वतः आपकी मिस्टेक बुक और टॉपिक ट्रैकर में अपडेट कर दिए गए हैं।")}
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-primary btn-sm" id="btnStartQrSprint" data-rev-action="sprint-start">↻ ${fn.t("New 10Q Sprint", "नया 10Q स्प्रिंट")}</button>
              <button type="button" class="btn btn-sm" data-qr-tab="weak_topics">🎯 ${fn.t("Weak Topics", "कमज़ोर टॉपिक")}</button>
              <button type="button" class="btn btn-sm" data-qr-tab="mistakes">📕 ${fn.t("Mistakes", "मिस्टेक")} (${state.quickRev.mistakes.length})</button>
            </div>
          </div>
        `;
        } else {
          const sp = state.qrSprint;
          const m = sp.mcqs[sp.idx];
          const isUrSp = fn.isUrduSubjectPortal(sp.subjectId);
          const useEnSp = fn.useEnglishFor(sp.subjectId);
          const opts = fn.mcqOptionsList(m, useEnSp);
          const labels = isUrSp ? ["الف", "ب", "ج", "د"] : ["A", "B", "C", "D"];
          const picked = sp.answers[sp.idx];
          const answered = picked !== void 0;
          const pctProg = Math.round((sp.idx + (answered ? 1 : 0)) / Math.max(1, sp.mcqs.length) * 100);
          bodyHtml = `
          <div class="qr-stat-strip">
            <span><strong>Q${sp.idx + 1}/${sp.mcqs.length}</strong> ${m._tag ? "· " + fn.esc(m._tag) : ""}</span>
            <span id="qrSprintTimerEl" class="timer-box ${sp.remainingSec <= 60 ? "low" : ""}">⏱ ${fn.formatTime(sp.remainingSec)}</span>
          </div>
          <div class="sprint-progress-track"><div class="sprint-progress-fill" style="width:${pctProg}%;"></div></div>
          <div class="${isUrSp ? "rtl-urdu" : ""}" ${isUrSp ? 'dir="rtl" lang="ur"' : ""}>
            <div class="q-head" style="margin-bottom:8px;">${fn.escMath(fn.mcqQuestionText(m, useEnSp))}</div>
            <div class="opt-list">
              ${opts.map((opt, oi) => {
            let cls = "opt-btn";
            let badge = "";
            if (answered) {
              if (oi === Number(m.correctIndex)) {
                cls += " correct";
                badge = " ✓";
              } else if (oi === picked) {
                cls += " wrong";
                badge = " ✗";
              }
            }
            return `<button type="button" class="${cls}" data-rev-action="sprint-opt" data-qr-sprint-opt="${oi}" ${answered ? "disabled" : ""}><strong>(${labels[oi] || oi})</strong><span>${fn.escMath(opt)}${badge}</span></button>`;
          }).join("")}
            </div>
            ${answered ? `<div class="explain-box"><strong>${isUrSp ? "درست جواب:" : fn.t("Correct:", "सही उत्तर:")} (${labels[m.correctIndex] || "A"}) ${fn.escMath(opts[m.correctIndex] || "")}</strong>${fn.mcqExplanationText(m, useEnSp) ? " — " + fn.escMath(fn.mcqExplanationText(m, useEnSp)) : ""}</div>` : ""}
          </div>
          <div style="display:flex;justify-content:space-between;gap:8px;margin-top:10px;">
            <button type="button" class="btn btn-sm" id="btnCancelQrSprint" data-rev-action="sprint-cancel">${fn.t("End Sprint", "समाप्त करें")}</button>
            ${answered ? `<button type="button" class="btn btn-primary btn-sm" id="btnNextQrSprint" data-rev-action="sprint-next">${sp.idx + 1 < sp.mcqs.length ? fn.t("Next Question →", "अगला प्रश्न →") : fn.t("View Result →", "परिणाम देखें →")}</button>` : ""}
          </div>
        `;
        }
      } else if (state.qrMode === "true_false") {
        const fullSubChsTf = (fn.loadSubjectFull(state.qrSubjectId) || {}).chapters || activeChapters;
        const scopedTf = fn.buildTrueFalseItems(state.qrSubjectId, activeChapters, state.qrTopicFilter);
        const tfItems = scopedTf.length ? scopedTf : fn.buildTrueFalseItems(state.qrSubjectId, fullSubChsTf, "");
        if (!tfItems.length) {
          bodyHtml = `${topicBannerHtml}<div class="weak-meta">${fn.t("No True/False statements available for this selection.", "इस चयन के लिए सत्य/असत्य कथन उपलब्ध नहीं हैं।")}</div>`;
        } else {
          if (state.qrTfIdx >= tfItems.length) state.qrTfIdx = 0;
          const curTf = tfItems[state.qrTfIdx];
          const picked = state.qrTfAnswers[curTf.id];
          const answered = picked !== void 0;
          const isRight = answered && picked === curTf.isTrue;
          const correctCount = tfItems.filter((it) => state.qrTfAnswers[it.id] === it.isTrue).length;
          const doneCount = tfItems.filter((it) => state.qrTfAnswers[it.id] !== void 0).length;
          const pct = Math.round((state.qrTfIdx + (answered ? 1 : 0)) / tfItems.length * 100);
          bodyHtml = `
          ${topicBannerHtml}
          <div class="qr-stat-strip">
            <span><strong>${state.qrTfIdx + 1}/${tfItems.length}</strong> · ${fn.esc(curTf.topic || "")}</span>
            <span>${fn.t("Score", "स्कोर")}: <strong style="color:var(--ok);">${correctCount}/${doneCount}</strong></span>
          </div>
          <div class="sprint-progress-track"><div class="sprint-progress-fill" style="width:${pct}%;"></div></div>
          <div class="${isUrQr ? "rtl-urdu urdu-text" : ""}" ${isUrQr ? 'dir="rtl" lang="ur"' : ""}>
            <div class="autoplay-card ${isUrQr ? "rtl-urdu" : ""}">
              <div class="autoplay-text">${fn.escMath(curTf.statement)}</div>
            </div>
            <div class="tf-btn-row">
              <button type="button" class="tf-choice-btn ${answered ? curTf.isTrue ? "correct" : picked === true ? "wrong" : "" : ""}" data-rev-action="tf-pick" data-tf-pick="true" data-tf-id="${fn.esc(curTf.id)}" data-tf-ans="${curTf.isTrue}" data-tf-ch="${curTf.chapterId}" data-tf-topic="${fn.esc(curTf.topic || "")}" ${answered ? "disabled" : ""}>✓ ${fn.t("TRUE", "सत्य")}</button>
              <button type="button" class="tf-choice-btn ${answered ? !curTf.isTrue ? "correct" : picked === false ? "wrong" : "" : ""}" data-rev-action="tf-pick" data-tf-pick="false" data-tf-id="${fn.esc(curTf.id)}" data-tf-ans="${curTf.isTrue}" data-tf-ch="${curTf.chapterId}" data-tf-topic="${fn.esc(curTf.topic || "")}" ${answered ? "disabled" : ""}>✕ ${fn.t("FALSE", "असत्य")}</button>
            </div>
            ${answered ? `<div class="explain-box" style="margin-top:10px;"><strong>${isRight ? "✓ " + fn.t("Correct!", "बिल्कुल सही!") : "✕ " + fn.t("Incorrect.", "गलत।")}</strong> ${fn.t("Correct answer:", "सही उत्तर:")} <strong>${fn.escMath(curTf.answerText)}</strong>${curTf.explanation ? " — " + fn.escMath(curTf.explanation) : ""}</div>` : ""}
          </div>
          <div style="display:flex;justify-content:space-between;gap:8px;margin-top:10px;">
            <button type="button" class="btn btn-sm" data-rev-action="tf-nav" data-tf-nav="-1">◀ ${fn.t("Prev", "पिछला")}</button>
            <button type="button" class="btn btn-sm" id="btnResetTfDrill" data-rev-action="tf-reset">↻ ${fn.t("Reset", "रीसेट")}</button>
            <button type="button" class="btn btn-primary btn-sm" data-rev-action="tf-nav" data-tf-nav="1">${fn.t("Next", "अगला")} ▶</button>
          </div>
        `;
        }
      } else if (state.qrMode === "fill_blank") {
        const fullSubChsFb = (fn.loadSubjectFull(state.qrSubjectId) || {}).chapters || activeChapters;
        const scopedFb = fn.buildFillBlankItems(state.qrSubjectId, activeChapters, state.qrTopicFilter);
        const fbItems = scopedFb.length ? scopedFb : fn.buildFillBlankItems(state.qrSubjectId, fullSubChsFb, "");
        if (!fbItems.length) {
          bodyHtml = `${topicBannerHtml}<div class="weak-meta">${fn.t("No Fill-in-the-Blank items available for this selection.", "इस चयन के लिए रिक्त स्थान अभ्यास उपलब्ध नहीं हैं।")}</div>`;
        } else {
          if (state.qrFillIdx >= fbItems.length) state.qrFillIdx = 0;
          const curFb = fbItems[state.qrFillIdx];
          const ansRec = state.qrFillAnswers[curFb.id] || null;
          const answered = !!ansRec;
          const isCorrect = answered && !!ansRec.ok;
          const correctCount = fbItems.filter((it) => state.qrFillAnswers[it.id] && state.qrFillAnswers[it.id].ok).length;
          const doneCount = fbItems.filter((it) => !!state.qrFillAnswers[it.id]).length;
          const pct = Math.round((state.qrFillIdx + (answered ? 1 : 0)) / fbItems.length * 100);
          const slotHtml = answered ? `<span class="fb-blank-slot ${isCorrect ? "is-correct" : "is-wrong"}">${isCorrect ? "✓ " : "✕ "}${fn.escMath(ansRec.picked)}</span>` : `<span class="fb-blank-slot">________</span>`;
          const promptParts = String(curFb.prompt || "").split("________");
          const renderedPrompt = promptParts.length > 1 ? promptParts.map((p) => fn.escMath(p)).join(slotHtml) : `${fn.escMath(curFb.prompt)} ${slotHtml}`;
          const choices = Array.isArray(curFb.choices) && curFb.choices.length ? curFb.choices : [curFb.answer];
          const labels = isUrQr ? ["الف", "ب", "ج", "د"] : ["A", "B", "C", "D"];
          bodyHtml = `
          ${topicBannerHtml}
          <div class="qr-stat-strip">
            <span><strong>${state.qrFillIdx + 1}/${fbItems.length}</strong> · ${fn.esc(curFb.topic || "")}</span>
            <span>${fn.t("Score", "स्कोर")}: <strong style="color:var(--ok);">${correctCount}/${doneCount}</strong></span>
          </div>
          <div class="sprint-progress-track"><div class="sprint-progress-fill" style="width:${pct}%;"></div></div>
          <div class="${isUrQr ? "rtl-urdu urdu-text" : ""}" ${isUrQr ? 'dir="rtl" lang="ur"' : ""}>
            <div class="autoplay-card ${isUrQr ? "rtl-urdu" : ""}">
              <div class="autoplay-text" style="line-height:1.65;">${renderedPrompt}</div>
            </div>
            <div class="opt-list" style="margin-top:10px;">
              ${choices.map((chOpt, ci) => {
            let cls = "opt-btn";
            let badge = "";
            const isExactAns = String(chOpt).trim().toLowerCase() === String(curFb.answer).trim().toLowerCase();
            const isPickedOpt = answered && String(ansRec.picked).trim().toLowerCase() === String(chOpt).trim().toLowerCase();
            if (answered) {
              if (isExactAns) {
                cls += " correct";
                badge = " ✓";
              } else if (isPickedOpt) {
                cls += " wrong";
                badge = " ✕";
              }
            }
            return `<button type="button" class="${cls}" data-rev-action="fb-pick" data-fb-id="${fn.esc(curFb.id)}" data-fb-choice="${fn.esc(chOpt)}" data-fb-answer="${fn.esc(curFb.answer)}" data-fb-ch="${curFb.chapterId}" data-fb-topic="${fn.esc(curFb.topic || "")}" ${answered ? "disabled" : ""}><strong>(${labels[ci] || ci + 1})</strong><span>${fn.escMath(chOpt)}${badge}</span></button>`;
          }).join("")}
            </div>
            ${!answered ? `
              <div class="fb-text-form">
                <input type="text" class="fb-text-input ${isUrQr ? "rtl-urdu" : ""}" dir="${isUrQr ? "rtl" : "ltr"}" ${isUrQr ? 'lang="ur"' : ""} id="inputPortalFbAnswer" placeholder="${fn.t("Or type exact answer here…", "या यहाँ सही उत्तर टाइप करें…")}" data-fb-id="${fn.esc(curFb.id)}" data-fb-answer="${fn.esc(curFb.answer)}" data-fb-ch="${curFb.chapterId}" data-fb-topic="${fn.esc(curFb.topic || "")}" />
                <button type="button" class="btn btn-primary btn-sm" data-rev-action="fb-submit-text" data-fb-id="${fn.esc(curFb.id)}" data-fb-answer="${fn.esc(curFb.answer)}" data-fb-ch="${curFb.chapterId}" data-fb-topic="${fn.esc(curFb.topic || "")}">${fn.t("Check", "जाँचें")} ✓</button>
              </div>` : ""}
            ${answered ? `<div class="explain-box" style="margin-top:10px;">
              <strong>${isCorrect ? "✓ " + fn.t("Correct!", "बिल्कुल सही!") : "✕ " + fn.t("Incorrect.", "गलत।")}</strong>
              ${fn.t("Right NCERT Answer:", "सही NCERT उत्तर:")} <strong>${fn.escMath(curFb.answer)}</strong>
              ${curFb.hint ? `<div style="margin-top:4px;font-size:11.6px;opacity:.92;">💡 ${fn.escMath(curFb.hint)}</div>` : ""}
            </div>` : ""}
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;justify-content:space-between;">
            <button type="button" class="btn btn-sm" data-rev-action="fb-nav" data-fb-nav="-1">◀ ${fn.t("Prev", "पिछला")}</button>
            ${answered ? `<button type="button" class="btn btn-sm" data-rev-action="fb-reset" data-fb-id="${fn.esc(curFb.id)}">↻ ${fn.t("Retry", "पुनः प्रयास")}</button>` : ""}
            <button type="button" class="btn btn-primary btn-sm" data-rev-action="fb-nav" data-fb-nav="1">${fn.t("Next", "अगला")} ▶</button>
          </div>
        `;
        }
      } else if (state.qrMode === "autoplay") {
        const fullSubChsAp = (fn.loadSubjectFull(state.qrSubjectId) || {}).chapters || activeChapters;
        const scopedStream = fn.buildMultiChapterOneLiners(state.qrSubjectId, activeChapters);
        const stream = scopedStream.length ? scopedStream : fn.buildMultiChapterOneLiners(state.qrSubjectId, fullSubChsAp);
        if (stream.length === 0) {
          bodyHtml = `<div class="weak-meta">${fn.t("No one-liners available for this selection.", "इस चयन के लिए वन-लाइनर उपलब्ध नहीं हैं।")}</div>`;
        } else {
          bodyHtml = `
          <div id="qrAutoPlayStage">${fn.renderQrAutoPlayStageHtml(stream, isUrQr)}</div>
          ${_sharedRenderAutoPlayControlsHtml({
            running: state.qrAutoPlayRunning,
            audioOn: state.qrAutoPlayAudio,
            showAudioBtn: true,
            audioActionAttr: "autoplay-audio",
            audioBtnId: "btnAutoPlayAudio",
            speedMs: state.qrAutoPlaySpeedMs,
            t: fn.t
          })}
        `;
        }
      } else if (state.qrMode === "match") {
        const fullSubChsM = (fn.loadSubjectFull(state.qrSubjectId) || {}).chapters || activeChapters;
        const round = fn.ensureMatchRound(state.qrSubjectId, activeChapters, false) || fn.ensureMatchRound(state.qrSubjectId, fullSubChsM, false);
        if (!round) {
          bodyHtml = `<div class="weak-meta">${fn.t("Not enough pairs in this selection for Match-the-Following.", "इस चयन में मिलान अभ्यास के लिए पर्याप्त जोड़े नहीं हैं।")}</div>`;
        } else {
          const matchedSet = new Set((round.matchedIds || []).map((id) => String(id == null ? "" : id).trim()));
          const selLeftId = round.selectedLeft != null ? String(round.selectedLeft).trim() : "";
          const selRightId = round.selectedRight != null ? String(round.selectedRight).trim() : "";
          const wrongLeftId = round.wrongPair ? String(round.wrongPair.left == null ? "" : round.wrongPair.left).trim() : "";
          const wrongRightId = round.wrongPair ? String(round.wrongPair.right == null ? "" : round.wrongPair.right).trim() : "";
          const doneAll = matchedSet.size >= round.leftItems.length;
          bodyHtml = `
          <div class="qr-stat-strip">
            <span>${fn.t("Matched", "सही मिलान")}: <strong style="color:var(--ok);">${matchedSet.size}/${round.leftItems.length}</strong> · ${fn.t("Tries", "प्रयास")}: <strong>${round.attempts}</strong></span>
            <button type="button" class="btn btn-sm" id="btnMatchShuffle">↻ ${fn.t("New Round", "नया सेट")}</button>
          </div>
          ${doneAll ? `<div class="explain-box" style="margin-bottom:10px;border-color:var(--ok);background:var(--ok-soft);color:var(--ok);"><strong>🎉 ${fn.t("All pairs matched accurately!", "सभी जोड़े सही मिलान हो गए!")}</strong></div>` : `<div class="weak-meta" style="margin-bottom:8px;">${fn.t("Tap any term on the left, then tap its matching answer on the right (either side works first).", "बाईं ओर एक विषय चुनें, फिर दाईं ओर उसका सही उत्तर टैप करें।")}</div>`}
          <div class="match-grid ${isUrQr ? "rtl-urdu" : ""}" ${isUrQr ? 'dir="rtl" lang="ur"' : ""}>
            <div class="match-col">
              ${round.leftItems.map((li) => {
            const itemId = String(li.id == null ? "" : li.id).trim();
            const isMatched = matchedSet.has(itemId);
            const isSel = !isMatched && selLeftId === itemId;
            const isWrong = !isMatched && wrongLeftId === itemId;
            const cls = `match-item ${isMatched ? "matched" : isWrong ? "wrong" : isSel ? "selected" : ""}`;
            const inlineStyle = isMatched ? "background:#047857 !important;border:2px solid #065f46 !important;color:#ffffff !important;opacity:1 !important;" : isWrong ? "background:#b91c1c !important;border:2px solid #991b1b !important;color:#ffffff !important;opacity:1 !important;" : isSel ? "background:rgba(59,130,246,0.22) !important;border:2px solid #3b82f6 !important;color:inherit !important;opacity:1 !important;" : "";
            return `<button type="button" class="${cls}"${inlineStyle ? ` style="${inlineStyle}"` : ""} data-match-left="${fn.esc(itemId)}" ${isMatched ? "disabled" : ""}>${isMatched ? "✓ " : ""}${fn.escMath(li.text)}</button>`;
          }).join("")}
            </div>
            <div class="match-col">
              ${round.rightItems.map((ri) => {
            const itemId = String(ri.id == null ? "" : ri.id).trim();
            const isMatched = matchedSet.has(itemId);
            const isSel = !isMatched && selRightId === itemId;
            const isWrong = !isMatched && wrongRightId === itemId;
            const cls = `match-item ${isMatched ? "matched" : isWrong ? "wrong" : isSel ? "selected" : ""}`;
            const inlineStyle = isMatched ? "background:#047857 !important;border:2px solid #065f46 !important;color:#ffffff !important;opacity:1 !important;" : isWrong ? "background:#b91c1c !important;border:2px solid #991b1b !important;color:#ffffff !important;opacity:1 !important;" : isSel ? "background:rgba(59,130,246,0.22) !important;border:2px solid #3b82f6 !important;color:inherit !important;opacity:1 !important;" : "";
            return `<button type="button" class="${cls}"${inlineStyle ? ` style="${inlineStyle}"` : ""} data-match-right="${fn.esc(itemId)}" ${isMatched ? "disabled" : ""}>${isMatched ? "✓ " : ""}${fn.escMath(ri.text)}</button>`;
          }).join("")}
            </div>
          </div>
        `;
        }
      } else {
        const drillRows = [];
        activeChapters.forEach((chItem) => {
          if (drillRows.length >= 6) return;
          const tbl = useEnQr && chItem.tableEn ? chItem.tableEn : chItem.table;
          if (tbl && Array.isArray(tbl.rows) && tbl.rows.length) {
            expandPairedTableRowsPortal(tbl).slice(0, 4).forEach((entry, ri) => {
              const r2 = entry.row;
              const hdrs = entry.headers;
              if (drillRows.length < 6) {
                drillRows.push({
                  id: `tbl_${state.qrSubjectId}_${chItem.id}_${ri}`,
                  prompt: `Ch ${chItem.id} · ${hdrs[0] || fn.t("Topic", "विषय")}: ${r2[0] || ""}`,
                  answer: hdrs.slice(1).map((h, hi) => `${h}: ${r2[hi + 1] || ""}`).join(" | ")
                });
              }
            });
          } else {
            const factsList = useEnQr && Array.isArray(chItem.importantFactsEn) && chItem.importantFactsEn.length ? chItem.importantFactsEn : chItem.importantFacts || [];
            factsList.slice(0, 2).forEach((f, fi) => {
              if (drillRows.length < 6) {
                drillRows.push({
                  id: `fact_${state.qrSubjectId}_${chItem.id}_${fi}`,
                  prompt: fn.t(`Ch ${chItem.id} · Recall Key Formula / Fact #${fi + 1}`, `Ch ${chItem.id} · मुख्य सूत्र / तथ्य #${fi + 1} याद करें`),
                  answer: f
                });
              }
            });
          }
        });
        const sortedMistakes = state.quickRev.mistakes.slice().sort((a, b) => {
          const aMatch = a.subjectId === state.qrSubjectId ? (activeChIds.includes(Number(a.chapterId)) ? 2 : 1) : 0;
          const bMatch = b.subjectId === state.qrSubjectId ? (activeChIds.includes(Number(b.chapterId)) ? 2 : 1) : 0;
          return bMatch - aMatch;
        });
        bodyHtml = `
        <div style="margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <strong style="font-size:12.6px;color:var(--brand-dark);">📕 ${fn.t("Mistake Book Auto-Queue", "मिस्टेक बुक ऑटो-क्यू")} (${mistakeCount})</strong>
            ${mistakeCount > 0 ? `<button type="button" class="btn btn-sm" id="btnClearAllMistakes" data-rev-action="mistakes-clear">${fn.t("Clear All", "सभी साफ करें")}</button>` : ""}
          </div>
          ${mistakeCount === 0 ? `<div class="weak-meta">${fn.t("No mistakes logged yet! Wrong MCQs or <60% 2M/5M subjective answers appear here automatically.", "अभी कोई गलती दर्ज नहीं है! गलत MCQ या 60% से कम अंक वाले 2M/5M उत्तर यहाँ स्वतः जुड़ते हैं।")}</div>` : sortedMistakes.slice(0, 12).map((mk) => {
          const isUrM = fn.isUrduSubjectPortal(mk.subjectId);
          const useEnM = fn.useEnglishFor(mk.subjectId);
          const isSubj = mk.kind === "short" || mk.kind === "long";
          const opts = fn.mcqOptionsList(mk, useEnM);
          const pts = useEnM && Array.isArray(mk.modelPointsEn) && mk.modelPointsEn.length ? mk.modelPointsEn : mk.modelPoints || [];
          const rev = !!state.qrDrillRevealed[mk.id];
          const kindBadge = isSubj ? `${mk.kind === "long" ? "5M" : "2M"} ${fn.t("Subjective", "सब्जेक्टिव")}${typeof mk.awardedScore === "number" && mk.maxMarks ? ` · ${mk.awardedScore}/${mk.maxMarks}` : ""}` : "MCQ";
          const topicTag = mk.subTopicLabel ? `${mk.unitLabel ? mk.unitLabel + " → " : ""}Ch ${mk.chapterId || 1} → ${mk.subTopicLabel}` : `Ch ${mk.chapterId || 1}`;
          return `
                  <div class="drill-item ${isUrM ? "rtl-urdu" : ""}" ${isUrM ? 'dir="rtl" lang="ur"' : ""}>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:4px;direction:ltr;">
                      <span class="rubric-engine-tag" style="${isSubj ? "background:rgba(220,38,38,.12);color:var(--danger);" : ""}">${fn.esc(kindBadge)}</span>
                      <span style="font-size:10.8px;color:var(--muted);font-weight:700;">🎯 ${fn.esc(topicTag)}</span>
                    </div>
                    <div style="font-weight:700;font-size:12.6px;">${fn.escMath(fn.mcqQuestionText(mk, useEnM))}</div>
                    ${isSubj && Array.isArray(mk.missedPoints) && mk.missedPoints.length ? `<div style="margin-top:4px;font-size:11.3px;color:var(--danger);"><strong>${fn.t("Missed NCERT Points:", "छूटे NCERT बिंदु:")}</strong> ${fn.escMath(mk.missedPoints.slice(0, 2).join(" · "))}</div>` : ""}
                    ${rev ? isSubj ? `<div class="drill-ans"><strong>✓ ${fn.t("Official NCERT Marking Key:", "आधिकारिक NCERT मार्किंग बिंदु:")}</strong><ul style="margin:4px 0 0 16px;padding:0;">${pts.map((p) => `<li>${fn.escMath(p)}</li>`).join("")}</ul></div>` : `<div class="drill-ans"><strong>✓ ${fn.escMath(opts[Number(mk.correctIndex) || 0] || "")}</strong>${fn.mcqExplanationText(mk, useEnM) ? " — " + fn.escMath(fn.mcqExplanationText(mk, useEnM)) : ""}</div>` : ""}
                    <div style="display:flex;gap:6px;margin-top:6px;direction:ltr;">
                      <button type="button" class="btn btn-sm" data-rev-action="drill-reveal" data-qr-reveal="${fn.esc(mk.id)}">${rev ? fn.t("Hide", "छुपाएं") : fn.t("Reveal Answer", "उत्तर देखें")}</button>
                      <button type="button" class="btn btn-ok btn-sm" data-rev-action="mistake-master" data-qr-master-mistake="${fn.esc(mk.id)}">✓ ${fn.t("Mastered", "याद हो गया")}</button>
                    </div>
                  </div>`;
        }).join("")}
        </div>
        <div>
          <strong style="font-size:12.6px;color:var(--brand-dark);display:block;margin-bottom:6px;">🧪 ${fn.t("Formula & Table Active-Recall Drill", "सूत्र एवं तालिका अभ्यास")}</strong>
          ${drillRows.map((dr) => {
          const rev = !!state.qrDrillRevealed[dr.id];
          return `
              <div class="drill-item ${isUrQr ? "rtl-urdu" : ""}" ${isUrQr ? 'dir="rtl" lang="ur"' : ""}>
                <div style="font-weight:700;font-size:12.4px;">${fn.escMath(dr.prompt)}</div>
                ${rev ? `<div class="drill-ans">${fn.escMath(dr.answer)}</div>` : ""}
                <div style="margin-top:6px;direction:ltr;">
                  <button type="button" class="btn btn-sm" data-rev-action="drill-reveal" data-qr-reveal="${fn.esc(dr.id)}">${rev ? fn.t("Hide Key", "छुपाएं") : fn.t("Check Answer", "उत्तर जांचें")}</button>
                </div>
              </div>`;
        }).join("")}
        </div>
      `;
      }
      const html = `
      <div class="subhdr-sticky rev-subhdr-minimal">
        <div class="subhdr-title-wrap">
          <div class="subhdr-title">⚡ ${fn.t("Smart Revision", "स्मार्ट रिवीज़न")}</div>
          <div class="subhdr-sub">${activeChIds.length} ${fn.t(activeChIds.length === 1 ? "Chapter" : "Chapters", "अध्याय")} · ${fn.t("Focused Recall", "सटीक अभ्यास")}</div>
        </div>
      </div>
      ${_sharedRenderQrSubjectScopeRowHtml({
        subjectLabel: qrSubSummary ? fn.formatSubjectName(qrSubSummary) : "",
        scopeLabel: chTriggerLbl,
        chapterCountBadge: chCountBadge,
        isMulti: activeChIds.length > 1,
        isUrdu: isUrQr,
        scopeTriggerAttr: 'data-open-sheet="qrChapter"',
        marginBottomPx: chSummaries.length > 1 ? 6 : 10,
        t: fn.t
      })}
      ${chChipsBarHtml}
      ${portalDualRevBannerHtml}
      ${qrMultiScopeBannerHtml}
      ${_sharedRenderRevisionModeStripHtml({
        qrMode: state.qrMode,
        dueTodayCount,
        weakTopicCount: 0,
        mistakeCount,
        tabAttr: "data-qr-tab",
        t: fn.t
      })}
      <div class="card rev-main-card">
        ${bodyHtml}
      </div>
      ${fn.renderBottomSheetHtml()}
      ${fn.renderPortalExtraModalsHtml()}
    `;
      const appEl = document.getElementById("app");
      const stayInRevision = !!(appEl && appEl.querySelector(".rev-mode-strip"));
      const prevAppScrollTop = appEl ? appEl.scrollTop : 0;
      const prevWinScrollY = window.scrollY || (document.documentElement ? document.documentElement.scrollTop : 0) || 0;
      const prevHorizontalRails = appEl ? _sharedCaptureHorizontalScrolls(appEl) : [];
      if (appEl) appEl.innerHTML = html;
      fn.bindRevisionEvents();
      document.querySelectorAll("[data-dual-rev-subject]").forEach(function(btn) {
        btn.onclick = function() {
          const sid = this.getAttribute("data-dual-rev-subject");
          if (!sid) return;
          state.qrSubjectId = sid;
          state.qrChapterId = 1;
          state.qrSelectedChapters = /* @__PURE__ */ new Set([1]);
          state.qrCardIdx = 0;
          fn.resetQrScopeState(true);
          renderRevisionView();
        };
      });
      fn.bindBottomSheetEvents();
      fn.bindPortalExtraModalEvents();
      if (stayInRevision) {
        if (appEl && prevAppScrollTop > 0) appEl.scrollTop = prevAppScrollTop;
        if (prevWinScrollY > 0) window.scrollTo(0, prevWinScrollY);
      }
      if (appEl) _sharedRestoreHorizontalScrolls(prevHorizontalRails, appEl);
      const activeModeTab = appEl ? appEl.querySelector(".rev-mode-btn.active") : null;
      if (activeModeTab && typeof activeModeTab.scrollIntoView === "function") {
        try {
          activeModeTab.scrollIntoView({ behavior: "auto", block: "nearest", inline: "nearest" });
        } catch (_e) {
        }
      }
    }
    const api = {
      renderRevisionView
    };
    ctx.registerFn(api);
    return api;
  }
