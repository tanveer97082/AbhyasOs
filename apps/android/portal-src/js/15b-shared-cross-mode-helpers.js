  function createSharedCrossModeHelpers(ctx) {
    const { shared, state, fn, MODE } = ctx;
    const {
      bindImeSafeSearchInput: _sharedBindImeSafeSearchInput,
      resolveSubjectsForStream: _sharedResolveSubjectsForStream,
      pickDefaultTrackForProfile: _sharedPickDefaultTrackForProfile,
      getTracksForProfile: _sharedGetTracksForProfile
    } = shared;
    function loadPortalSeenHistory() {
      try {
        const raw = localStorage.getItem(fn.PORTAL_SEEN_KEY);
        const p = raw ? JSON.parse(raw) : {};
        return p && typeof p === "object" ? p : {};
      } catch (_e) {
        return {};
      }
    }
    let portalSeenHistory = loadPortalSeenHistory();
    function savePortalSeenHistory() {
      try {
        const entries = Object.entries(portalSeenHistory);
        const trimmed = entries.length > 1800 ? Object.fromEntries(entries.sort((a, b) => b[1] - a[1]).slice(0, 1500)) : portalSeenHistory;
        localStorage.setItem(fn.PORTAL_SEEN_KEY, JSON.stringify(trimmed));
      } catch (_e) {
      }
    }
    function recordSeenPortal(scopeKey, itemId) {
      if (!itemId) return;
      portalSeenHistory[`${scopeKey}::${itemId}`] = Date.now();
      savePortalSeenHistory();
    }
    function recordSeenBatchPortal(scopeKey, ids) {
      const now = Date.now();
      (ids || []).forEach((id, i) => {
        if (id) portalSeenHistory[`${scopeKey}::${id}`] = now + i;
      });
      savePortalSeenHistory();
    }
    function getSeenTsPortal(scopeKey, itemId) {
      return Number(portalSeenHistory[`${scopeKey}::${itemId}`] || 0);
    }
    function sortByAntiRepetitionPortal(items, scopeKey, getId, shuffleSeed) {
      const unseen = [];
      const seen = [];
      (items || []).forEach((it) => {
        const ts = getSeenTsPortal(scopeKey, getId(it));
        if (ts === 0) unseen.push(it);
        else seen.push({ it, ts });
      });
      const orderedUnseen = shuffleSeed > 0 ? fn.seededShuffle(unseen, shuffleSeed) : unseen;
      seen.sort((a, b) => a.ts - b.ts);
      return { ordered: orderedUnseen.concat(seen.map((s) => s.it)), unseenCount: unseen.length };
    }
    function resetSeenHistoryPortal(prefix) {
      Object.keys(portalSeenHistory).forEach((k) => {
        if (k.indexOf(prefix) === 0) delete portalSeenHistory[k];
      });
      savePortalSeenHistory();
    }
    function classifyMcqLayerPortal(m) {
      if (m && (m.layer === 1 || m.layer === 2 || m.layer === 3 || m.layer === 4)) return m.layer;
      const src = String(m && (m._source || m.source) || "").toLowerCase();
      const diff = String(m && (m._difficulty || m.difficulty) || "").toLowerCase();
      const qText = `${m && m.question || ""} ${m && m.questionEn || ""}`.toLowerCase();
      const yr = String(m && m.year || "");
      if (diff.includes("hard") || diff.includes("hots") || src.includes("hots") || /assertion|अभिकथन|calculate|गणना|numerical|evaluate|ज्ञात करें/.test(qText)) return 4;
      if (diff === "vvi" || src === "expected2027" || src === "pyq" || m && m.variants && m.variants.length > 0 || yr.split(",").length >= 2 || /202[1-7]/.test(yr)) return 3;
      if (diff === "easy" || diff === "foundation" || /si\s*(unit|मात्रक)|मात्रक|इकाई|definition|परिभाषा|कहलाता है|is called|formula|सूत्र/.test(qText)) return 1;
      return 2;
    }
    function openSheetPicker(target) {
      fn.closeAllPortalModals();
      const subs = fn.loadSubjectsIndex();
      const subOpts = subs.map((s) => ({
        value: s.id,
        label: fn.formatSubjectName(s),
        sublabel: `${(s.units || []).length} ${fn.t("Units", "इकाई")} · ${(s.chapterSummaries || []).length} ${fn.t("Chapters", "अध्याय")}`
      }));
      if (target === "dashBoardSubject") {
        state.sheetPicker = { target, title: fn.t("Select Board Subject", "बोर्ड विषय चुनें"), searchable: false, searchQuery: "", selectedValue: state.boardSubId, options: subOpts };
      } else if (target === "dashBoardYear") {
        const allPapers = fn.loadModelPapers().filter((p) => fn.isSubjectEnabled(p.subjectId) && p.subjectId === state.boardSubId);
        const yrs = allPapers.length ? allPapers.map((p) => p.year) : [2027, 2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018];
        state.sheetPicker = {
          target,
          title: fn.t("Official BSEB Year", "आधिकारिक BSEB वर्ष"),
          searchable: false,
          searchQuery: "",
          selectedValue: String(state.boardModelYear),
          options: yrs.map((y) => ({ value: String(y), label: `BSEB ${y} ${fn.t("Model Set", "मॉडल सेट")}` }))
        };
      } else if (target === "dashBuilderSubject") {
        state.sheetPicker = { target, title: fn.t("Custom Test Subject", "कस्टम टेस्ट विषय"), searchable: false, searchQuery: "", selectedValue: state.builderSubjectId, options: subOpts };
      } else if (target === "qrSubject") {
        state.sheetPicker = { target, title: fn.t("Revision Subject", "रिवीज़न विषय"), searchable: false, searchQuery: "", selectedValue: state.qrSubjectId, options: subOpts };
      } else if (target === "qrChapter") {
        const sub = fn.subjectSummaryById(state.qrSubjectId) || subs[0];
        const sid = sub ? sub.id : state.qrSubjectId;
        const activeIds = fn.getQrActiveChapterIds(sub);
        const expanded = fn.expandHierarchyDraftPortal(sid, activeIds, state.qrSelectedTopicIds, state.qrSelectedSubTopicIds);
        const expUnits = new Set(state.qrExpandedUnits);
        (sub && sub.units || []).forEach((u) => {
          if ((u.chapterIds || []).some((cid) => expanded.chSet.has(cid))) expUnits.add(u.id);
        });
        if (expUnits.size === 0 && sub && Array.isArray(sub.units) && sub.units[0]) {
          expUnits.add(sub.units[0].id);
        }
        state.sheetPicker = {
          target: "qrHierarchy",
          mode: "hierarchy",
          subjectId: sid,
          title: fn.t("Select Chapters (Single or Multiple)", "अध्याय चुनें (एक या अनेक)"),
          searchable: true,
          searchQuery: "",
          draftSelected: expanded.chSet,
          draftTopics: expanded.tSet,
          draftSubTopics: expanded.sSet,
          expandedUnits: expUnits,
          expandedChapters: new Set(state.qrExpandedChapters),
          expandedTopics: new Set(state.qrExpandedTopics)
        };
      } else if (target === "testsHierarchy") {
        const sub = fn.subjectSummaryById(state.testHubSubjectId) || subs[0];
        const sid = sub ? sub.id : state.testHubSubjectId;
        const expanded = fn.expandHierarchyDraftPortal(sid, state.testHubSelectedChapters, state.testHubSelectedTopicIds, state.testHubSelectedSubTopicIds);
        const expUnits = new Set(state.testHubExpandedUnits);
        (sub && sub.units || []).forEach((u) => {
          if ((u.chapterIds || []).some((cid) => expanded.chSet.has(cid))) expUnits.add(u.id);
        });
        if (expUnits.size === 0 && sub && Array.isArray(sub.units) && sub.units[0]) {
          expUnits.add(sub.units[0].id);
        }
        state.sheetPicker = {
          target: "testsHierarchy",
          mode: "hierarchy",
          subjectId: sid,
          title: fn.t("Units · Chapters · Topics · Sub-Topics", "इकाई · अध्याय · टॉपिक · सब-टॉपिक"),
          searchable: true,
          searchQuery: "",
          draftSelected: expanded.chSet,
          draftTopics: expanded.tSet,
          draftSubTopics: expanded.sSet,
          expandedUnits: expUnits,
          expandedChapters: new Set(Array.from(expanded.chSet).slice(0, 1)),
          expandedTopics: /* @__PURE__ */ new Set()
        };
      } else if (target === "filterSubSel") {
        state.sheetPicker = {
          target,
          title: fn.t("Filter by Subject", "विषय फ़िल्टर"),
          searchable: false,
          searchQuery: "",
          selectedValue: state.filterSubject,
          options: [{ value: "all", label: fn.t("All Active Subjects", "सभी सक्रिय विषय") }].concat(subOpts)
        };
      } else if (target === "filterYearSel") {
        state.sheetPicker = {
          target,
          title: fn.t("Filter by Year", "वर्ष फ़िल्टर"),
          searchable: false,
          searchQuery: "",
          selectedValue: String(state.filterYear),
          options: [{ value: "all", label: fn.t("All Years (2018–2027)", "सभी वर्ष (2018–2027)") }].concat(
            [2027, 2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018].map((y) => ({ value: String(y), label: `BSEB ${y}` }))
          )
        };
      } else if (target === "launchModeSel") {
        state.sheetPicker = {
          target,
          title: fn.t("Practice Launch Mode", "अभ्यास मोड चुनें"),
          searchable: false,
          searchQuery: "",
          selectedValue: state.launchPracticeMode,
          options: [
            { value: "timed", label: `⏱ ${fn.t("Timed Exam Mode", "टाइम्ड परीक्षा मोड")}`, sublabel: fn.t("Real BSEB countdown & final score", "वास्तविक बोर्ड टाइमर और अंतिम स्कोर") },
            { value: "instant", label: `⚡ ${fn.t("Instant Feedback Mode", "तुरंत उत्तर अभ्यास")}`, sublabel: fn.t("Immediate answer & explanation per question", "प्रत्येक प्रश्न के तुरंत बाद सही उत्तर") }
          ]
        };
      } else if (target === "pyqSubSel") {
        state.sheetPicker = { target, title: fn.t("PYQ Test Subject", "PYQ टेस्ट विषय"), searchable: false, searchQuery: "", selectedValue: state.pyqSubjectId, options: subOpts };
      } else if (target === "pyqModeSel") {
        state.sheetPicker = {
          target,
          title: fn.t("PYQ Scope", "PYQ दायरा"),
          searchable: false,
          searchQuery: "",
          selectedValue: state.pyqChapterMode,
          options: [
            { value: "full", label: fn.t("Full Syllabus 2011–2026 PYQs", "पूर्ण पाठ्यक्रम 2011–2026 PYQ") },
            { value: "specific", label: fn.t("Selected Chapters Only", "केवल चयनित अध्याय") }
          ]
        };
      } else if (target === "pyqTimerSel") {
        state.sheetPicker = {
          target,
          title: fn.t("CBT Timer Duration", "CBT टाइमर अवधि"),
          searchable: false,
          searchQuery: "",
          selectedValue: String(state.pyqTimerMin),
          options: [
            { value: "30", label: `30 Min (${fn.t("Quick Sprint", "त्वरित स्प्रिंट")})` },
            { value: "60", label: `60 Min (${fn.t("Chapter Mastery", "अध्याय अभ्यास")})` },
            { value: "120", label: `120 Min (${fn.t("Half-Syllabus", "अर्ध-पाठ्यक्रम")})` },
            { value: "195", label: `195 Min (${fn.t("Full Board 3h 15m", "पूर्ण बोर्ड 3 घंटे 15 मिनट")})` }
          ]
        };
      }
      fn.renderActivePortalMode();
    }
    function applySheetChoice(target, val) {
      state.sheetPicker = null;
      if (target === "dashBoardSubject") {
        state.boardSubId = val;
      } else if (target === "dashBoardYear") {
        state.boardModelYear = val;
      } else if (target === "dashBuilderSubject") {
        state.builderSubjectId = val;
        state.builderSelectedChapters.clear();
        state.builderChapterSearch = "";
        const bp = fn.getBoardBlueprint(state.builderSubjectId);
        state.builderMcqCount = bp.mcqTotal;
        state.builderShortCount = bp.shortTotal;
        state.builderLongCount = bp.longTotal;
        state.builderDurationMin = bp.durationMin;
      } else if (target === "qrSubject") {
        state.qrSubjectId = val;
        const sub = fn.subjectSummaryById(state.qrSubjectId);
        state.qrChapterId = sub && sub.chapterSummaries && sub.chapterSummaries[0] ? sub.chapterSummaries[0].id : 1;
        state.qrSelectedChapters = new Set([state.qrChapterId]);
        state.qrSelectedTopicIds.clear();
        state.qrSelectedSubTopicIds.clear();
        state.qrExpandedUnits.clear();
        state.qrExpandedChapters.clear();
        state.qrExpandedTopics.clear();
        fn.resetQrScopeState(true);
      } else if (target === "qrChapter") {
        state.qrChapterId = Number(val || 1);
        state.qrSelectedChapters = /* @__PURE__ */ new Set([state.qrChapterId]);
        state.qrSelectedTopicIds.clear();
        state.qrSelectedSubTopicIds.clear();
        fn.resetQrScopeState(true);
      } else if (target === "filterSubSel") {
        state.filterSubject = val;
      } else if (target === "filterYearSel") {
        state.filterYear = val;
      } else if (target === "launchModeSel") {
        state.launchPracticeMode = val;
      } else if (target === "pyqSubSel") {
        state.pyqSubjectId = val;
        state.pyqSelectedChapters.clear();
      } else if (target === "pyqModeSel") {
        state.pyqChapterMode = val;
      } else if (target === "pyqTimerSel") {
        state.pyqTimerMin = Number(val || 60);
      }
      fn.renderActivePortalMode();
    }
    function renderBottomSheetHtml() {
      if (!state.sheetPicker) return "";
      if (state.sheetPicker.mode === "hierarchy" && (state.sheetPicker.target === "qrHierarchy" || state.sheetPicker.target === "testsHierarchy")) {
        const targetSubId = state.sheetPicker.subjectId || (state.sheetPicker.target === "testsHierarchy" ? state.testHubSubjectId : state.qrSubjectId);
        const sub = fn.subjectSummaryById(targetSubId) || fn.loadSubjectsIndex()[0];
        const isUr = fn.isUrduSubjectPortal(targetSubId);
        const useEn = fn.useEnglishFor(targetSubId);
        const draft = state.sheetPicker.draftSelected || /* @__PURE__ */ new Set();
        const draftTopics = state.sheetPicker.draftTopics || /* @__PURE__ */ new Set();
        const draftSubs = state.sheetPicker.draftSubTopics || /* @__PURE__ */ new Set();
        const expUnits = state.sheetPicker.expandedUnits || state.qrExpandedUnits;
        const expChs = state.sheetPicker.expandedChapters || /* @__PURE__ */ new Set();
        const expTopics = state.sheetPicker.expandedTopics || /* @__PURE__ */ new Set();
        const units = sub && sub.units || [];
        const chSums = sub && sub.chapterSummaries || [];
        const sq = (state.sheetPicker.searchQuery || "").trim().toLowerCase();
        const treeStates = fn.computeTreeSelectionStatesPortal(targetSubId, units, draft, draftTopics, draftSubs);
        let selUnitCount = 0;
        units.forEach((u) => {
          const us = treeStates.units.get(u.id);
          if (us && (us.checked || us.indeterminate)) selUnitCount += 1;
        });
        const chSelCount = draft.size;
        const partialChCount = Array.from(draft).filter((cid) => {
          const cs = treeStates.chapters.get(cid);
          return Boolean(cs && cs.indeterminate);
        }).length;
        const hasAnySel = chSelCount > 0 || draftTopics.size > 0 || draftSubs.size > 0;
        const applyLabel = !hasAnySel
          ? fn.t("Select Chapters", "अध्याय चुनें")
          : partialChCount > 0
            ? fn.t(`Apply (${chSelCount} Ch · Filtered)`, `लागू करें (${chSelCount} अध्याय · फ़िल्टर)`)
            : chSelCount >= chSums.length && chSums.length > 1
              ? `✓ ${fn.t(`Apply All (${chSelCount} Ch)`, `सभी लागू करें (${chSelCount})`)}`
              : `✓ ${fn.t(`Apply ${chSelCount} ${chSelCount === 1 ? "Chapter" : "Chapters"}`, `${chSelCount} अध्याय लागू करें`)}`;
        return fn.renderPortalBottomSheetShellHtml(
          state.sheetPicker.title,
          `
            <div class="bs-scope-summary">
              <span class="scope-count-badge is-primary">${chSelCount}/${chSums.length} ${fn.t("Chapters Selected", "अध्याय चयनित")}</span>
              <span class="scope-count-badge">${selUnitCount}/${units.length} ${fn.t("Units", "इकाई")}</span>
              ${partialChCount > 0 ? `<span class="scope-count-badge">🎯 ${partialChCount} ${fn.t("Topic Filtered", "टॉपिक फ़िल्टर")}</span>` : ""}
            </div>
            <div class="bs-search-wrap">
              <input type="text" class="bs-search-input" id="bsSearchInput" placeholder="${fn.t("Search chapter, unit or topic...", "अध्याय, इकाई या टॉपिक खोजें...")}" value="${fn.escAttr(state.sheetPicker.searchQuery || "")}" />
            </div>
            <div class="bs-list ${isUr ? "rtl-urdu urdu-text" : ""}" ${isUr ? 'dir="rtl" lang="ur"' : ""}>
              ${units.map((u) => {
            const uChsAll = chSums.filter((c) => (u.chapterIds || []).includes(c.id));
            const uTitle = isUr ? `${u.roman} — ${u.titleHindi}` : `${u.roman} · ${useEn && u.titleEnglish ? u.titleEnglish : u.titleHindi}`;
            const unitMatchesSq = !sq || uTitle.toLowerCase().includes(sq) || String(u.titleEnglish || "").toLowerCase().includes(sq) || String(u.titleHindi || "").toLowerCase().includes(sq);
            const renderedChapters = uChsAll.map((ch) => {
              const chLbl = isUr ? `سبق ${ch.id}: ${ch.titleHindi}` : `Ch ${ch.id}. ${fn.chapterDisplayTitle(ch, useEn)}`;
              const chMatchesSq = !sq || unitMatchesSq || chLbl.toLowerCase().includes(sq) || String(ch.titleEnglish || "").toLowerCase().includes(sq) || String(ch.titleHindi || "").toLowerCase().includes(sq);
              const isChExp = expChs.has(ch.id) || Boolean(sq);
              const chTopics = isChExp || sq ? fn.ensureChapterTopicsLoadedPortal(targetSubId, ch.id) : fn.getChapterNcertTopicsPortal(targetSubId, ch.id, null);
              const matchingTopics = chTopics.filter((tp) => {
                if (!sq || chMatchesSq) return true;
                const tpTxt = `${tp.code || ""} ${tp.titleEn || ""} ${tp.titleHi || ""}`.toLowerCase();
                if (tpTxt.includes(sq)) return true;
                return (tp.subTopics || []).some((st) => `${st.code || ""} ${st.titleEn || ""} ${st.titleHi || ""}`.toLowerCase().includes(sq));
              });
              if (sq && !chMatchesSq && matchingTopics.length === 0) return "";
              const chSt = treeStates.chapters.get(ch.id);
              const chChecked = Boolean(chSt && chSt.checked);
              const chIndet = Boolean(chSt && chSt.indeterminate);
              const chTopicSelCount = chTopics.filter((tp) => {
                const ts = treeStates.topics.get(tp.id);
                return Boolean(ts && (ts.checked || ts.indeterminate));
              }).length;
              return `
                    <div class="bs-ch-wrap ${chChecked || chIndet ? "is-selected" : ""}">
                      <div class="bs-ch-head">
                        <label class="bs-ch-label" style="text-align:${isUr ? "right" : "left"};">
                          <input type="checkbox" class="bs-hier-ch-chk" value="${ch.id}" ${chChecked ? "checked" : ""} ${chIndet ? 'data-indeterminate="true"' : ""} />
                          <span class="bs-ch-title-text">${fn.esc(chLbl)}</span>
                        </label>
                        ${chTopics.length > 0 ? `<button type="button" class="bs-ch-topic-btn" data-bs-toggle-ch="${ch.id}" aria-expanded="${isChExp ? "true" : "false"}">${chIndet && chTopicSelCount > 0 ? `${chTopicSelCount}/${chTopics.length}` : fn.t("Topics", "टॉपिक")} ${isChExp ? "▾" : "▸"}</button>` : ""}
                      </div>
                      ${isChExp ? `<div class="bs-topic-list">
                        ${matchingTopics.length === 0 ? `<div style="font-size:11px;color:var(--muted);padding:3px 6px;">${fn.t("All core concepts of this chapter included.", "इस अध्याय के सभी मुख्य टॉपिक शामिल हैं।")}</div>` : matchingTopics.map((tp) => {
                const tpSubs = Array.isArray(tp.subTopics) ? tp.subTopics : [];
                const filteredSubs = sq && !chMatchesSq && !`${tp.code || ""} ${tp.titleEn || ""} ${tp.titleHi || ""}`.toLowerCase().includes(sq) ? tpSubs.filter((st) => `${st.code || ""} ${st.titleEn || ""} ${st.titleHi || ""}`.toLowerCase().includes(sq)) : tpSubs;
                const isTpExp = expTopics.has(tp.id) || Boolean(sq) && filteredSubs.length > 0;
                const tpTitle = useEn ? tp.titleEn || tp.titleHi : tp.titleHi || tp.titleEn;
                const tpSt = treeStates.topics.get(tp.id);
                const tpChecked = Boolean(tpSt && tpSt.checked);
                const tpIndet = Boolean(tpSt && tpSt.indeterminate);
                const pickedSubsCnt = tpSt ? tpSt.selectedCount : 0;
                return `
                                <div class="bs-topic-wrap">
                                  <div class="bs-topic-head">
                                    <input type="checkbox" class="bs-hier-topic-chk" data-ch-id="${ch.id}" value="${fn.escAttr(tp.id)}" ${tpChecked ? "checked" : ""} ${tpIndet ? 'data-indeterminate="true"' : ""} />
                                    <button type="button" class="bs-topic-toggle" data-bs-toggle-topic="${fn.escAttr(tp.id)}" style="text-align:${isUr ? "right" : "left"};">
                                      <span><span class="bs-topic-code">${fn.esc(tp.code || "")}</span> ${fn.esc(tpTitle)}</span>
                                      ${tpSubs.length > 0 ? `<span style="font-size:10.5px;color:${pickedSubsCnt > 0 ? "var(--brand)" : "var(--muted)"};flex-shrink:0;">${pickedSubsCnt > 0 ? `${pickedSubsCnt}/${tpSubs.length}` : tpSubs.length} ${isTpExp ? "▾" : "▸"}</span>` : ""}
                                    </button>
                                  </div>
                                  ${isTpExp && filteredSubs.length > 0 ? `<div class="bs-subtopic-list">
                                    ${filteredSubs.map((st) => {
                  const stTitle = useEn ? st.titleEn || st.titleHi : st.titleHi || st.titleEn;
                  const stChecked = draftSubs.has(st.id) || tpChecked;
                  return `<label class="bs-subtopic-row"><input type="checkbox" class="bs-hier-subtopic-chk" data-ch-id="${ch.id}" data-topic-id="${fn.escAttr(tp.id)}" value="${fn.escAttr(st.id)}" ${stChecked ? "checked" : ""} /><span><span class="bs-topic-code">${fn.esc(st.code || "")}</span> ${fn.esc(stTitle)}</span></label>`;
                }).join("")}
                                  </div>` : ""}
                                </div>`;
              }).join("")}
                      </div>` : ""}
                    </div>`;
            }).filter(Boolean);
            if (sq && !unitMatchesSq && renderedChapters.length === 0) return "";
            const uSt = treeStates.units.get(u.id);
            const allChecked = Boolean(uSt && uSt.checked);
            const unitIndet = Boolean(uSt && uSt.indeterminate);
            const selCnt = uChsAll.filter((c) => {
              const cs = treeStates.chapters.get(c.id);
              return Boolean(cs && (cs.checked || cs.indeterminate) || draft.has(c.id));
            }).length;
            const exp = expUnits.has(u.id) || Boolean(sq);
            return `
                  <div class="bs-hier-unit">
                    <div class="bs-hier-head">
                      <input type="checkbox" class="bs-hier-unit-chk" data-bs-unit="${fn.escAttr(u.id)}" ${allChecked ? "checked" : ""} ${unitIndet ? 'data-indeterminate="true"' : ""} />
                      <button type="button" class="unit-expand-btn" data-bs-toggle-unit="${fn.escAttr(u.id)}" style="flex:1;text-align:${isUr ? "right" : "left"};">
                        <div>
                          <div style="font-size:12.8px;font-weight:800;color:var(--ink);">${fn.esc(uTitle)}</div>
                          <div style="font-size:11px;color:var(--muted);">${selCnt}/${uChsAll.length} ${fn.t("chapters selected", "अध्याय चयनित")}</div>
                        </div>
                        <span style="font-size:11.5px;color:var(--muted);">${exp ? "▲" : "▼"}</span>
                      </button>
                    </div>
                    ${exp ? `<div class="bs-hier-chs">${renderedChapters.join("")}</div>` : ""}
                  </div>`;
          }).join("")}
            </div>
            <div class="bs-footer-actions">
              <button type="button" class="btn btn-sm" id="btnBsSelectAllCh" style="flex:1;">${fn.t("Select All", "सभी चुनें")}</button>
              <button type="button" class="btn btn-sm" id="btnBsClearAllCh" style="flex:0.8;">${fn.t("Clear", "साफ करें")}</button>
              <button type="button" class="btn btn-primary btn-sm" id="btnBsApplyHierarchy" style="flex:1.5;" ${!hasAnySel ? "disabled" : ""}>${applyLabel}</button>
            </div>
        `
        );
      }
      const q2 = (state.sheetPicker.searchQuery || "").trim().toLowerCase();
      const filtered = (state.sheetPicker.options || []).filter(
        (o) => !q2 || (o.label || "").toLowerCase().includes(q2) || (o.sublabel || "").toLowerCase().includes(q2)
      );
      return fn.renderPortalBottomSheetShellHtml(
        state.sheetPicker.title,
        `
          ${state.sheetPicker.searchable ? `<div class="bs-search-wrap"><input type="text" class="bs-search-input" id="bsSearchInput" placeholder="${fn.t("Search...", "खोजें...")}" value="${fn.escAttr(state.sheetPicker.searchQuery)}" /></div>` : ""}
          <div class="bs-list">
            ${filtered.length === 0 ? fn.renderPortalEmptyStateHtml(fn.t("No matching options.", "कोई विकल्प नहीं मिला।")) : filtered.map((o) => {
          const sel = String(o.value) === String(state.sheetPicker.selectedValue);
          return `
                    <button type="button" class="bs-option ${sel ? "selected" : ""}" data-bs-opt="${fn.escAttr(o.value)}">
                      <span style="min-width:0;flex:1;">
                        <span>${fn.esc(o.label)}</span>
                        ${o.sublabel ? `<span class="bs-option-sub">${fn.esc(o.sublabel)}</span>` : ""}
                      </span>
                      <span style="flex-shrink:0;color:var(--brand);font-weight:800;">${sel ? "✓" : ""}</span>
                    </button>`;
        }).join("")}
          </div>
      `
      );
    }
    function bindBottomSheetEvents() {
      document.querySelectorAll("[data-open-sheet]").forEach((btn) => {
        btn.onclick = function() {
          openSheetPicker(this.getAttribute("data-open-sheet"));
        };
      });
      const closeBs = () => {
        state.sheetPicker = null;
        fn.renderActivePortalMode();
      };
      const btnClose = document.getElementById("btnCloseBs");
      if (btnClose) btnClose.onclick = closeBs;
      fn.bindPortalBackdropClose("bsBackdrop", closeBs);
      const inp = document.getElementById("bsSearchInput");
      if (inp && state.sheetPicker) {
        _sharedBindImeSafeSearchInput(inp, function(val) {
          if (!state.sheetPicker) return;
          const pos = inp.selectionStart != null ? inp.selectionStart : val.length;
          state.sheetPicker.searchQuery = val;
          fn.rerenderPortalPreservingScroll(".bs-list");
          const el = document.getElementById("bsSearchInput");
          if (el) {
            el.focus({ preventScroll: true });
            try {
              el.setSelectionRange(pos, pos);
            } catch (_e) {
            }
          }
        });
      }
      document.querySelectorAll("[data-bs-opt]").forEach((btn) => {
        btn.onclick = function() {
          if (!state.sheetPicker) return;
          applySheetChoice(state.sheetPicker.target, this.getAttribute("data-bs-opt"));
        };
      });
      document.querySelectorAll("[data-bs-toggle-unit]").forEach((btn) => {
        btn.onclick = function() {
          if (!state.sheetPicker) return;
          const uid = this.getAttribute("data-bs-toggle-unit");
          const set = state.sheetPicker.expandedUnits || state.qrExpandedUnits;
          if (set.has(uid)) set.delete(uid);
          else set.add(uid);
          fn.rerenderPortalPreservingScroll(".bs-list");
        };
      });
      document.querySelectorAll("[data-bs-toggle-ch]").forEach((btn) => {
        btn.onclick = function() {
          if (!state.sheetPicker) return;
          const cid = Number(this.getAttribute("data-bs-toggle-ch"));
          if (!state.sheetPicker.expandedChapters) state.sheetPicker.expandedChapters = /* @__PURE__ */ new Set();
          if (state.sheetPicker.expandedChapters.has(cid)) {
            state.sheetPicker.expandedChapters.delete(cid);
          } else {
            state.sheetPicker.expandedChapters.add(cid);
            fn.ensureChapterTopicsLoadedPortal(state.sheetPicker.subjectId || state.qrSubjectId, cid);
          }
          fn.rerenderPortalPreservingScroll(".bs-list");
        };
      });
      document.querySelectorAll("[data-bs-toggle-topic]").forEach((btn) => {
        btn.onclick = function() {
          if (!state.sheetPicker) return;
          const tid = this.getAttribute("data-bs-toggle-topic");
          if (!state.sheetPicker.expandedTopics) state.sheetPicker.expandedTopics = /* @__PURE__ */ new Set();
          if (state.sheetPicker.expandedTopics.has(tid)) state.sheetPicker.expandedTopics.delete(tid);
          else state.sheetPicker.expandedTopics.add(tid);
          fn.rerenderPortalPreservingScroll(".bs-list");
        };
      });
      document.querySelectorAll(".bs-hier-unit-chk").forEach((chk) => {
        chk.onchange = function() {
          if (!state.sheetPicker || !state.sheetPicker.draftSelected) return;
          const uid = this.getAttribute("data-bs-unit");
          const targetSubId = state.sheetPicker.subjectId || state.qrSubjectId;
          const sub = fn.subjectSummaryById(targetSubId);
          const next = fn.toggleHierarchyNodePortal(targetSubId, sub && sub.units || [], state.sheetPicker.draftSelected, state.sheetPicker.draftTopics, state.sheetPicker.draftSubTopics, { kind: "unit", unitId: uid, checked: this.checked });
          state.sheetPicker.draftSelected = next.chSet;
          state.sheetPicker.draftTopics = next.tSet;
          state.sheetPicker.draftSubTopics = next.sSet;
          fn.rerenderPortalPreservingScroll(".bs-list");
        };
      });
      document.querySelectorAll(".bs-hier-ch-chk").forEach((chk) => {
        chk.onchange = function() {
          if (!state.sheetPicker || !state.sheetPicker.draftSelected) return;
          const cid = Number(this.value);
          const targetSubId = state.sheetPicker.subjectId || state.qrSubjectId;
          const sub = fn.subjectSummaryById(targetSubId);
          const next = fn.toggleHierarchyNodePortal(targetSubId, sub && sub.units || [], state.sheetPicker.draftSelected, state.sheetPicker.draftTopics, state.sheetPicker.draftSubTopics, { kind: "chapter", chapterId: cid, checked: this.checked });
          state.sheetPicker.draftSelected = next.chSet;
          state.sheetPicker.draftTopics = next.tSet;
          state.sheetPicker.draftSubTopics = next.sSet;
          fn.rerenderPortalPreservingScroll(".bs-list");
        };
      });
      document.querySelectorAll(".bs-hier-topic-chk").forEach((chk) => {
        chk.onchange = function() {
          if (!state.sheetPicker || !state.sheetPicker.draftSelected) return;
          const tid = this.value;
          const cid = Number(this.getAttribute("data-ch-id") || 0);
          const targetSubId = state.sheetPicker.subjectId || state.qrSubjectId;
          const sub = fn.subjectSummaryById(targetSubId);
          const next = fn.toggleHierarchyNodePortal(targetSubId, sub && sub.units || [], state.sheetPicker.draftSelected, state.sheetPicker.draftTopics, state.sheetPicker.draftSubTopics, { kind: "topic", chapterId: cid, topicId: tid, checked: this.checked });
          state.sheetPicker.draftSelected = next.chSet;
          state.sheetPicker.draftTopics = next.tSet;
          state.sheetPicker.draftSubTopics = next.sSet;
          fn.rerenderPortalPreservingScroll(".bs-list");
        };
      });
      document.querySelectorAll(".bs-hier-subtopic-chk").forEach((chk) => {
        chk.onchange = function() {
          if (!state.sheetPicker || !state.sheetPicker.draftSelected) return;
          const stid = this.value;
          const tid = this.getAttribute("data-topic-id");
          const cid = Number(this.getAttribute("data-ch-id") || 0);
          const targetSubId = state.sheetPicker.subjectId || state.qrSubjectId;
          const sub = fn.subjectSummaryById(targetSubId);
          const next = fn.toggleHierarchyNodePortal(targetSubId, sub && sub.units || [], state.sheetPicker.draftSelected, state.sheetPicker.draftTopics, state.sheetPicker.draftSubTopics, { kind: "subtopic", chapterId: cid, topicId: tid, subTopicId: stid, checked: this.checked });
          state.sheetPicker.draftSelected = next.chSet;
          state.sheetPicker.draftTopics = next.tSet;
          state.sheetPicker.draftSubTopics = next.sSet;
          fn.rerenderPortalPreservingScroll(".bs-list");
        };
      });
      const btnAllCh = document.getElementById("btnBsSelectAllCh");
      if (btnAllCh) {
        btnAllCh.onclick = function() {
          if (!state.sheetPicker || !state.sheetPicker.draftSelected) return;
          const targetSubId = state.sheetPicker.subjectId || state.qrSubjectId;
          const sub = fn.subjectSummaryById(targetSubId);
          const allCids = (sub && sub.chapterSummaries || []).map((c) => c.id);
          const exp = fn.expandHierarchyDraftPortal(targetSubId, allCids, [], []);
          state.sheetPicker.draftSelected = exp.chSet;
          state.sheetPicker.draftTopics = exp.tSet;
          state.sheetPicker.draftSubTopics = exp.sSet;
          fn.rerenderPortalPreservingScroll(".bs-list");
        };
      }
      const btnClearAllCh = document.getElementById("btnBsClearAllCh");
      if (btnClearAllCh) {
        btnClearAllCh.onclick = function() {
          if (!state.sheetPicker) return;
          if (state.sheetPicker.draftSelected) state.sheetPicker.draftSelected.clear();
          if (state.sheetPicker.draftTopics) state.sheetPicker.draftTopics.clear();
          if (state.sheetPicker.draftSubTopics) state.sheetPicker.draftSubTopics.clear();
          fn.rerenderPortalPreservingScroll(".bs-list");
        };
      }
      const btnApplyH = document.getElementById("btnBsApplyHierarchy");
      if (btnApplyH) {
        btnApplyH.onclick = function() {
          if (!state.sheetPicker || !state.sheetPicker.draftSelected) return;
          const targetSubId = state.sheetPicker.subjectId || (state.sheetPicker.target === "testsHierarchy" ? state.testHubSubjectId : state.qrSubjectId);
          const compacted = fn.compactHierarchyForApplyPortal(targetSubId, state.sheetPicker.draftSelected, state.sheetPicker.draftTopics, state.sheetPicker.draftSubTopics);
          const arr = compacted.chapters;
          const tSet = compacted.topics;
          const stSet = compacted.subTopics;
          if (state.sheetPicker.target === "testsHierarchy") {
            state.testHubSelectedChapters = new Set(arr);
            state.testHubSelectedTopicIds = tSet;
            state.testHubSelectedSubTopicIds = stSet;
            if (state.sheetPicker.expandedUnits) state.testHubExpandedUnits = new Set(state.sheetPicker.expandedUnits);
            state.sheetPicker = null;
            fn.renderActivePortalMode();
            return;
          }
          state.qrSelectedChapters = new Set(arr.length ? arr : [state.qrChapterId]);
          state.qrChapterId = arr[0] || state.qrChapterId;
          state.qrSelectedTopicIds = tSet;
          state.qrSelectedSubTopicIds = stSet;
          if (state.sheetPicker.expandedUnits) state.qrExpandedUnits = new Set(state.sheetPicker.expandedUnits);
          if (state.sheetPicker.expandedChapters) state.qrExpandedChapters = new Set(state.sheetPicker.expandedChapters);
          if (state.sheetPicker.expandedTopics) state.qrExpandedTopics = new Set(state.sheetPicker.expandedTopics);
          fn.resetQrScopeState(true);
          state.sheetPicker = null;
          fn.renderActivePortalMode();
        };
      }
    }
    let portalPopTimer = null;
    let portalPopRemoveTimer = null;
    function triggerCompletionPop(label) {
      if (portalPopTimer) {
        clearTimeout(portalPopTimer);
        portalPopTimer = null;
      }
      if (portalPopRemoveTimer) {
        clearTimeout(portalPopRemoveTimer);
        portalPopRemoveTimer = null;
      }
      document.querySelectorAll(".completion-pop-toast").forEach((el) => el.remove());
      const toast = document.createElement("div");
      toast.className = "completion-pop-toast";
      toast.setAttribute("role", "status");
      toast.innerHTML = `
      <span class="completion-pop-icon" aria-hidden="true">
        <span class="completion-pop-ring"></span>
        <span class="completion-pop-circle">
          <svg class="completion-pop-svg" viewBox="0 0 24 24"><path class="completion-pop-path" d="M5 13l4.2 4.2L19 7.5"></path></svg>
        </span>
      </span>
      <span>${fn.esc(label)}</span>`;
      document.body.appendChild(toast);
      portalPopTimer = setTimeout(() => {
        toast.classList.add("exiting");
        portalPopRemoveTimer = setTimeout(() => {
          toast.remove();
        }, 230);
      }, 1e3);
    }
    function renderSubHeaderQuickActionsHtml() {
      let unread = 0;
      try {
        if (window.AndroidBridge && typeof window.AndroidBridge.getUnreadNoticesCount === "function") {
          unread = Number(window.AndroidBridge.getUnreadNoticesCount()) || 0;
        }
      } catch (e) {
      }
      return `
      <div class="subhdr-quick-actions">
        <span class="portal-offline-badge">${fn.t("Offline library", "ऑफ़लाइन लाइब्रेरी")}</span>
        <button type="button" class="subhdr-icon-btn" data-quick-open-drawer="1" aria-label="${fn.t("Open Navigation Menu", "नेविगेशन मेन्यू खोलें")}">
          ☰${unread > 0 ? `<span class="subhdr-badge">${unread > 9 ? "9+" : unread}</span>` : ""}
        </button>
      </div>`;
    }
    function bindSubHeaderQuickActions() {
      document.querySelectorAll("[data-quick-open-drawer]").forEach((btn) => {
        btn.onclick = function() {
          if (window.AndroidBridge && typeof window.AndroidBridge.openNavigationDrawer === "function") {
            window.AndroidBridge.openNavigationDrawer();
          } else if (window.AndroidBridge && typeof window.AndroidBridge.openSettings === "function") {
            window.AndroidBridge.openSettings();
          }
        };
      });
      document.querySelectorAll("[data-quick-open-notices]").forEach((btn) => {
        btn.onclick = function() {
          if (window.AndroidBridge && typeof window.AndroidBridge.openNotices === "function") {
            window.AndroidBridge.openNotices();
          }
        };
      });
      document.querySelectorAll("[data-quick-open-settings]").forEach((btn) => {
        btn.onclick = function() {
          if (window.AndroidBridge && typeof window.AndroidBridge.openSettings === "function") {
            window.AndroidBridge.openSettings();
          } else if (window.AndroidBridge && typeof window.AndroidBridge.openSettingsFromWeb === "function") {
            window.AndroidBridge.openSettingsFromWeb();
          }
        };
      });
    }
    function loadCompletedChaptersMap() {
      const result = {};
      const absorb = (raw) => {
        if (!raw) return;
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            parsed.forEach((k) => {
              if (typeof k === "string" && k.includes(":")) result[k] = Date.now();
            });
          } else if (parsed && typeof parsed === "object") {
            Object.keys(parsed).forEach((k) => {
              if (k.includes(":") && parsed[k]) result[k] = Number(parsed[k]) || Date.now();
            });
          }
        } catch (e) {
        }
      };
      try {
        absorb(localStorage.getItem(state.COMPLETED_CHAPTERS_STORAGE_KEY));
      } catch (e) {
      }
      if (window.AndroidBridge && window.AndroidBridge.getCompletedChaptersJson) {
        try {
          const nativeRaw = window.AndroidBridge.getCompletedChaptersJson() || "{}";
          absorb(nativeRaw);
          if (Object.keys(result).length > 0) {
            try {
              localStorage.setItem(state.COMPLETED_CHAPTERS_STORAGE_KEY, JSON.stringify(result));
            } catch (e) {
            }
          }
        } catch (e) {
        }
      }
      return result;
    }
    function getSubjectCompletedNotesCount(completedMap, subjectSummary) {
      if (!subjectSummary || !Array.isArray(subjectSummary.chapterSummaries)) return 0;
      let count = 0;
      subjectSummary.chapterSummaries.forEach((ch) => {
        if (completedMap[subjectSummary.id + ":" + ch.id]) count++;
      });
      return count;
    }
    function getOverallCompletedChaptersProgress(completedMap, subs) {
      let total = 0;
      let completed = 0;
      (subs || []).forEach((s) => {
        const chs = s.chapterSummaries || [];
        total += chs.length;
        chs.forEach((ch) => {
          if (completedMap[s.id + ":" + ch.id]) completed++;
        });
      });
      return {
        completed,
        total,
        pct: total > 0 ? Math.round(completed / total * 100) : 0
      };
    }
    function getSubjectCompletedChaptersCount(subjectId) {
      const subs = fn.loadSubjectsIndex();
      const sub = subs.find((s) => s.id === subjectId);
      if (!sub) return 0;
      return getSubjectCompletedNotesCount(loadCompletedChaptersMap(), sub);
    }
    function getOverallChapterCompletionProgress() {
      return getOverallCompletedChaptersProgress(loadCompletedChaptersMap(), fn.loadSubjectsIndex());
    }
    function portalSyncOnboardingSubjects(draftObj) {
      if (!draftObj) return;
      if (_sharedResolveSubjectsForStream) {
        draftObj.enabledSubjects = _sharedResolveSubjectsForStream(
          draftObj.classLevel || "12th",
          draftObj.board || "BSEB",
          draftObj.stream || "pcmb",
          draftObj.languageSubject || "hindi",
          draftObj.enabledSubjects || []
        );
      } else {
        const sfx = fn.portalClassSuffix(draftObj.classLevel, draftObj.board);
        const mapped = Array.from(new Set((draftObj.enabledSubjects || []).map(function(id) {
          return fn.baseSubjectIdPortal(id) + sfx;
        })));
        draftObj.enabledSubjects = mapped.length > 0 ? mapped : ["biology", "physics", "chemistry", "mathematics", "english", "hindi"].map(function(id) {
          return id + sfx;
        });
      }
      if (_sharedPickDefaultTrackForProfile && _sharedGetTracksForProfile) {
        const validTracks = _sharedGetTracksForProfile(draftObj.goalCategory || "board", draftObj.classLevel || "12th", draftObj.board || "BSEB");
        if (!validTracks.some(function(tr) {
          return tr.id === draftObj.targetTrackId;
        })) {
          // Wizard "entrance" goal means NEET/JEE/IAT/CUET, but
          // getTracksForProfile("entrance") only returns under-10 tracks —
          // never reset an explicitly picked competitive-entrance track.
          const COMPETITIVE_ENTRANCE_IDS = ["neet_ug", "jee_main_adv", "iiser_iat", "iat_iiser", "cuet_ug", "board_neet_jee", "senior_olympiads", "olympiad_pcmb"];
          if (!COMPETITIVE_ENTRANCE_IDS.includes(draftObj.targetTrackId)) {
            draftObj.targetTrackId = _sharedPickDefaultTrackForProfile(draftObj.goalCategory || "board", draftObj.board || "BSEB", draftObj.classLevel || "12th");
          }
        }
      }
    }
    function launchInTestsTab(payload) {
      if (!payload || typeof payload !== "object") {
        fn.showActionError("Test configuration is unavailable.");
        return;
      }
      if (window.AndroidBridge && window.AndroidBridge.launchTestFromDashboard) {
        window.AndroidBridge.launchTestFromDashboard(JSON.stringify(payload));
      } else {
        window.startConfiguredTest(JSON.stringify(payload));
      }
    }
    function stopTimer() {
      if (state.timerInterval) {
        clearInterval(state.timerInterval);
        state.timerInterval = null;
      }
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
    const api = {
      loadPortalSeenHistory,
      savePortalSeenHistory,
      recordSeenPortal,
      recordSeenBatchPortal,
      getSeenTsPortal,
      sortByAntiRepetitionPortal,
      resetSeenHistoryPortal,
      classifyMcqLayerPortal,
      openSheetPicker,
      applySheetChoice,
      renderBottomSheetHtml,
      bindBottomSheetEvents,
      triggerCompletionPop,
      renderSubHeaderQuickActionsHtml,
      bindSubHeaderQuickActions,
      loadCompletedChaptersMap,
      getSubjectCompletedNotesCount,
      getOverallCompletedChaptersProgress,
      getSubjectCompletedChaptersCount,
      getOverallChapterCompletionProgress,
      portalSyncOnboardingSubjects,
      launchInTestsTab,
      stopTimer,
      formatTime,
      readExamEnvPortal,
      exitExamLockPortal,
      recordExamFocusViolationPortal
    };
    ctx.registerFn(api);
    return api;
  }
