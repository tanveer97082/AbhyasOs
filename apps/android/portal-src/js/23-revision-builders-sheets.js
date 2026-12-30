  function createRevisionBuildersAndSheets(ctx) {
    const { shared, state, fn, MODE } = ctx;
    const {
      bindImeSafeSearchInput: _sharedBindImeSafeSearchInput,
      renderCardPrevNextBarHtml: _sharedRenderCardPrevNextBarHtml,
      renderFlashcardAntiRepeatBarHtml: _sharedRenderFlashcardAntiRepeatBarHtml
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
    function buildMultiChapterFlashcards(subjectId, chapters, topicFilter) {
      const useEn = fn.useEnglishFor(subjectId);
      const all = [];
      const seenFronts = /* @__PURE__ */ new Set();
      const pushCard = (c) => {
        const key = `${c.chapterId || 0}::${String(c.front || "").trim().toLowerCase().slice(0, 72)}`;
        if (!c.front || !c.back || seenFronts.has(key)) return;
        seenFronts.add(key);
        all.push(c);
      };
      const activeChIdSet = new Set((chapters || []).map((ch) => Number(ch.id)));
      const extraBank = fn.loadPracticeExtraBank(subjectId);
      if (subjectId === "biology" && state.qrBioDefsOnly) {
        (Array.isArray(extraBank.bioDefinitions) ? extraBank.bioDefinitions : []).forEach((bd) => {
          if (activeChIdSet.size && bd.chapterId && !activeChIdSet.has(Number(bd.chapterId))) return;
          pushCard({
            id: bd.id,
            tag: `🧬 ${useEn ? "Bio NCERT Term" : "जीव विज्ञान NCERT परिभाषा"}${bd.chapterId ? ` · Ch ${bd.chapterId}` : ""}${bd.topicCode ? ` (${bd.topicCode})` : ""}`,
            front: useEn && bd.frontEn ? bd.frontEn : bd.frontHi,
            back: useEn && bd.backEn ? bd.backEn : bd.backHi,
            chapterId: Number(bd.chapterId || 1),
            topic: (useEn ? bd.topicEn : bd.topicHi) || bd.topicHi || "",
            isBioDef: true
          });
        });
        (chapters || []).forEach((ch) => {
          (ch.definitions || []).forEach((d, i) => {
            if (!d || !d.term || !d.definition) return;
            pushCard({
              id: `bio_def_c${ch.id}_${i}`,
              tag: `🧬 Ch ${ch.id} · ${useEn ? "NCERT Definition" : "NCERT परिभाषा"}`,
              front: useEn && d.englishTerm ? `${d.englishTerm} (${d.term})` : d.englishTerm ? `${d.term} (${d.englishTerm})` : d.term,
              back: d.definition,
              chapterId: ch.id,
              topic: fn.inferTopicForText(ch, `${d.term} ${d.definition}`, useEn),
              isBioDef: true
            });
          });
        });
      } else {
        const customCards = fn.loadCustomFlashcardsPortal().filter((fc) => fc.subjectId === subjectId && (!activeChIdSet.size || activeChIdSet.has(Number(fc.chapterId))));
        customCards.forEach((fc) => {
          pushCard({
            id: fc.id,
            tag: fc.tag || "📷 Snap Card",
            front: fc.front,
            back: fc.back,
            chapterId: Number(fc.chapterId || 1),
            topic: "Personal Snap Card",
            isCustomSnap: true
          });
        });
        if (extraBank && Array.isArray(extraBank.flashcards)) {
          extraBank.flashcards.forEach((bf) => {
            if (activeChIdSet.size && bf.chapterId && !activeChIdSet.has(Number(bf.chapterId))) return;
            const isDef = bf.kind === "definition" || bf.kind === "bio_definition";
            pushCard({
              id: bf.id,
              tag: `${bf.chapterId ? `Ch ${bf.chapterId} · ` : ""}${isDef ? useEn ? "NCERT Definition" : "NCERT परिभाषा" : useEn ? "NCERT Concept" : "NCERT अवधारणा"}${bf.topicCode ? ` (${bf.topicCode})` : ""}`,
              front: useEn && bf.frontEn ? bf.frontEn : bf.frontHi,
              back: useEn && bf.backEn ? bf.backEn : bf.backHi,
              chapterId: Number(bf.chapterId || 1),
              topic: (useEn ? bf.topicEn : bf.topicHi) || bf.topicHi || "",
              isBioDef: subjectId === "biology" && isDef
            });
          });
        }
        (chapters || []).forEach((ch) => {
          const list = fn.buildChapterFlashcards(subjectId, ch);
          list.forEach((card) => {
            const topic = fn.inferTopicForText(ch, `${card.front} ${card.back}`, useEn);
            pushCard(Object.assign({}, card, { chapterId: ch.id, topic }));
          });
        });
      }
      const scoped = state.qrSelectedTopicIds.size > 0 || state.qrSelectedSubTopicIds.size > 0 ? fn.filterItemsByTopicScopePortal(all, (c) => `${c.tag || ""} ${c.front || ""} ${c.back || ""} ${c.topic || ""}`, (c) => c.chapterId, subjectId, state.qrSelectedTopicIds, state.qrSelectedSubTopicIds, 3) : all;
      const topicFiltered = topicFilter ? scoped.filter((c) => String(c.topic || "").toLowerCase() === String(topicFilter).toLowerCase()) : scoped;
      let result = topicFiltered.length ? topicFiltered : scoped;
      const sq = String(state.qrFcSearch || "").trim().toLowerCase();
      if (sq) {
        result = result.filter(
          (c) => String(c.front || "").toLowerCase().includes(sq) || String(c.back || "").toLowerCase().includes(sq) || String(c.tag || "").toLowerCase().includes(sq) || String(c.topic || "").toLowerCase().includes(sq)
        );
      }
      const fcScope = `fc_${subjectId}`;
      if (state.qrFcFilter === "unseen") {
        result = result.filter((c) => getSeenTsPortal(fcScope, c.id) === 0 && !state.quickRev.cardMastery[c.id]);
      } else if (state.qrFcFilter === "revise") {
        result = result.filter((c) => state.quickRev.cardMastery[c.id] && state.quickRev.cardMastery[c.id].status === "revise");
      } else if (state.qrFcFilter === "known") {
        result = result.filter((c) => state.quickRev.cardMastery[c.id] && state.quickRev.cardMastery[c.id].status === "known");
      }
      const ordered = sortByAntiRepetitionPortal(result, fcScope, (c) => c.id, state.qrFcShuffleSeed).ordered;
      const priority = (card) => {
        const st = state.quickRev.cardMastery[card.id];
        const ts = getSeenTsPortal(fcScope, card.id);
        if (st && st.status === "revise") return 0;
        if (ts === 0 && !st) return 1;
        if (!st) return 2;
        return 3;
      };
      return ordered.sort((a, b) => priority(a) - priority(b));
    }
    function buildMultiChapterOneLiners(subjectId, chapters) {
      const out = [];
      (chapters || []).forEach((ch) => {
        const list = fn.buildOneLiners(subjectId, ch);
        list.forEach((item) => out.push(item));
      });
      if (state.qrSelectedTopicIds.size > 0 || state.qrSelectedSubTopicIds.size > 0) {
        return fn.filterItemsByTopicScopePortal(out, (it) => `${it.tag || ""} ${it.lead || ""} ${it.detail || ""}`, (it) => it.chapterId, subjectId, state.qrSelectedTopicIds, state.qrSelectedSubTopicIds, 4);
      }
      return out;
    }
    function buildTrueFalseItems(subjectId, chapters, topicFilter) {
      const useEn = fn.useEnglishFor(subjectId);
      const items = [];
      (chapters || []).forEach((ch) => {
        (ch.mcqs || []).slice(0, 10).forEach((m, i) => {
          const q2 = fn.mcqQuestionText(m, useEn);
          const opts = fn.mcqOptionsList(m, useEn);
          const ci = Number(m.correctIndex) || 0;
          const correctOpt = opts[ci] || "";
          if (!q2 || !correctOpt) return;
          const makeTrue = (i + ch.id) % 2 === 0;
          const wrongOpt = opts.find((_, idx) => idx !== ci) || correctOpt;
          const shownOpt = makeTrue ? correctOpt : wrongOpt;
          const topic = fn.inferTopicForText(ch, q2, useEn);
          items.push({
            id: `tf_${subjectId}_${ch.id}_${i}`,
            chapterId: ch.id,
            topic,
            statement: `${q2} → ${shownOpt}`,
            isTrue: makeTrue || shownOpt === correctOpt,
            answerText: correctOpt,
            explanation: fn.mcqExplanationText(m, useEn)
          });
        });
      });
      const scoped = state.qrSelectedTopicIds.size > 0 || state.qrSelectedSubTopicIds.size > 0 ? fn.filterItemsByTopicScopePortal(items, (x) => `${x.topic || ""} ${x.statement || ""} ${x.explanation || ""}`, (x) => x.chapterId, subjectId, state.qrSelectedTopicIds, state.qrSelectedSubTopicIds, 3) : items;
      const filtered = topicFilter ? scoped.filter((x) => String(x.topic || "").toLowerCase() === String(topicFilter).toLowerCase()) : scoped;
      return filtered.length ? filtered : scoped;
    }
    function buildFillBlankItems(subjectId, chapters, topicFilter) {
      const useEn = fn.useEnglishFor(subjectId);
      const items = [];
      const distractorPool = [];
      (chapters || []).forEach((ch) => {
        (ch.mcqs || []).forEach((m) => {
          fn.mcqOptionsList(m, useEn).forEach((opt) => {
            const c = String(opt || "").trim();
            if (c && c.length >= 2 && c.length <= 72 && !distractorPool.includes(c)) distractorPool.push(c);
          });
        });
        (ch.definitions || []).forEach((d) => {
          const tm = String(useEn && d.englishTerm ? d.englishTerm : d.term || "").trim();
          if (tm && tm.length >= 2 && tm.length <= 60 && !distractorPool.includes(tm)) distractorPool.push(tm);
        });
      });
      const makeChoices = (ans, seedBase, preferredOpts) => {
        const cleanAns = String(ans || "").trim();
        const chosen = [cleanAns];
        const seen = /* @__PURE__ */ new Set([cleanAns.toLowerCase()]);
        const addCand = (cand) => {
          const s = String(cand || "").trim();
          if (!s || seen.has(s.toLowerCase())) return;
          seen.add(s.toLowerCase());
          chosen.push(s);
        };
        if (Array.isArray(preferredOpts)) {
          preferredOpts.forEach((o) => {
            if (chosen.length < 4) addCand(o);
          });
        }
        const shuffledPool = fn.seededShuffle(distractorPool, seedBase);
        for (let pi = 0; pi < shuffledPool.length && chosen.length < 4; pi++) {
          addCand(shuffledPool[pi]);
        }
        return fn.seededShuffle(chosen, seedBase + 19);
      };
      (chapters || []).forEach((ch) => {
        const facts = useEn && Array.isArray(ch.importantFactsEn) && ch.importantFactsEn.length ? ch.importantFactsEn : Array.isArray(ch.importantFacts) ? ch.importantFacts : [];
        facts.slice(0, 8).forEach((f, i) => {
          const raw = String(f || "").trim();
          if (raw.length < 12) return;
          const sep = raw.indexOf(":") > 2 && raw.indexOf(":") < 55 ? raw.indexOf(":") : raw.indexOf("=") > 1 && raw.indexOf("=") < 45 ? raw.indexOf("=") : -1;
          let prompt = "";
          let blank = "";
          if (sep > 0) {
            prompt = raw.slice(0, sep + 1) + " ________";
            blank = raw.slice(sep + 1).trim();
          } else {
            const words = raw.split(/\s+/);
            if (words.length < 4) return;
            const targetIdx = Math.max(1, Math.min(words.length - 1, Math.floor(words.length * 0.6)));
            blank = words[targetIdx];
            const masked = words.slice();
            masked[targetIdx] = "________";
            prompt = masked.join(" ");
          }
          if (!blank) return;
          const tp = fn.inferTopicForText(ch, raw, useEn);
          items.push({
            id: `fb_${subjectId}_${ch.id}_f${i}`,
            chapterId: ch.id,
            topic: tp,
            prompt,
            answer: blank,
            choices: makeChoices(blank, ch.id * 97 + i * 31 + 7, null),
            hint: `NCERT Ch ${ch.id} · ${tp}`,
            fullText: raw
          });
        });
        (ch.mcqs || []).slice(0, 6).forEach((m, i) => {
          const q2 = fn.mcqQuestionText(m, useEn);
          const opts = fn.mcqOptionsList(m, useEn);
          const ans = opts[Number(m.correctIndex) || 0] || "";
          if (!q2 || !ans) return;
          const tp = fn.inferTopicForText(ch, q2, useEn);
          items.push({
            id: `fb_${subjectId}_${ch.id}_m${i}`,
            chapterId: ch.id,
            topic: tp,
            prompt: `${q2} → ________`,
            answer: ans,
            choices: makeChoices(ans, ch.id * 113 + i * 29 + 13, opts),
            hint: fn.mcqExplanationText(m, useEn) || `NCERT Ch ${ch.id} · ${tp}`,
            fullText: `${q2} → ${ans}`
          });
        });
      });
      const scoped = state.qrSelectedTopicIds.size > 0 || state.qrSelectedSubTopicIds.size > 0 ? fn.filterItemsByTopicScopePortal(items, (x) => `${x.topic || ""} ${x.prompt || ""} ${x.answer || ""} ${x.fullText || ""}`, (x) => x.chapterId, subjectId, state.qrSelectedTopicIds, state.qrSelectedSubTopicIds, 3) : items;
      const filtered = topicFilter ? scoped.filter((x) => String(x.topic || "").toLowerCase() === String(topicFilter).toLowerCase()) : scoped;
      return filtered.length ? filtered : scoped;
    }
    function startQrAutoPlay(totalItems, streamRef) {
      fn.stopQrAutoPlay();
      if (totalItems <= 1) return;
      state.qrAutoPlayRunning = true;
      if (state.qrAutoPlayAudio && streamRef && streamRef[state.qrAutoPlayIdx]) {
        fn.speakAutoPlayItem(streamRef[state.qrAutoPlayIdx], state.qrSubjectId);
      }
      state.qrAutoPlayTimer = setInterval(function() {
        if (!state.qrAutoPlayRunning || MODE !== "revision" || state.qrMode !== "autoplay") {
          fn.stopQrAutoPlay();
          fn.stopSpeechReadAloud();
          return;
        }
        state.qrAutoPlayIdx = (state.qrAutoPlayIdx + 1) % totalItems;
        const stageEl = document.getElementById("qrAutoPlayStage");
        if (stageEl && Array.isArray(streamRef) && streamRef.length) {
          stageEl.innerHTML = renderQrAutoPlayStageHtml(streamRef, fn.isUrduSubjectPortal(state.qrSubjectId));
        } else {
          fn.renderRevisionView();
        }
        if (state.qrAutoPlayAudio && streamRef && streamRef[state.qrAutoPlayIdx]) {
          fn.speakAutoPlayItem(streamRef[state.qrAutoPlayIdx], state.qrSubjectId);
        }
      }, state.qrAutoPlaySpeedMs);
    }
    function buildMatchPairs(subjectId, chaptersOrCh) {
      const chapters = Array.isArray(chaptersOrCh) ? chaptersOrCh : chaptersOrCh ? [chaptersOrCh] : [];
      if (!chapters.length) return [];
      const useEn = fn.useEnglishFor(subjectId);
      const pairs = [];
      const seenLeft = /* @__PURE__ */ new Set();
      const seenRight = /* @__PURE__ */ new Set();
      const addPair = (id, left, right, chapterId) => {
        const normId = String(id == null ? "" : id).trim();
        const l = String(left || "").trim();
        const r2 = String(right || "").trim();
        if (!normId || !l || !r2 || l.toLowerCase() === r2.toLowerCase()) return;
        const dispL = l.length > 72 ? l.slice(0, 69) + "…" : l;
        const dispR = r2.length > 78 ? r2.slice(0, 75) + "…" : r2;
        const keyL = dispL.toLowerCase();
        const keyR = dispR.toLowerCase();
        if (seenLeft.has(keyL) || seenRight.has(keyR)) return;
        seenLeft.add(keyL);
        seenRight.add(keyR);
        pairs.push({
          id: normId,
          chapterId,
          left: dispL,
          right: dispR
        });
      };
      chapters.forEach((chapter) => {
        if (!useEn && Array.isArray(chapter.definitions)) {
          chapter.definitions.forEach((d, i) => {
            if (d && d.term && d.definition) addPair(`def_${chapter.id}_${i}`, d.term, d.definition, chapter.id);
          });
        }
        const tbl = useEn && chapter.tableEn ? chapter.tableEn : chapter.table;
        if (tbl && Array.isArray(tbl.rows)) {
          expandPairedTableRowsPortal(tbl).forEach((entry, i) => {
            const row = entry.row;
            if (row && row.length >= 2) addPair(`tbl_${chapter.id}_${i}`, row[0], row[1], chapter.id);
          });
        }
        const facts = useEn && Array.isArray(chapter.importantFactsEn) && chapter.importantFactsEn.length ? chapter.importantFactsEn : Array.isArray(chapter.importantFacts) ? chapter.importantFacts : [];
        facts.forEach((f, i) => {
          const txt = String(f || "");
          const sep = txt.indexOf(":") > 2 && txt.indexOf(":") < 55 ? txt.indexOf(":") : txt.indexOf("—");
          if (sep > 2 && sep < 55) addPair(`fact_${chapter.id}_${i}`, txt.slice(0, sep), txt.slice(sep + 1), chapter.id);
        });
        (chapter.mcqs || []).slice(0, 10).forEach((m, i) => {
          const opts = fn.mcqOptionsList(m, useEn);
          const ans = opts[Number(m.correctIndex) || 0] || "";
          if (ans) addPair(`mcq_${chapter.id}_${i}`, fn.mcqQuestionText(m, useEn), ans, chapter.id);
        });
      });
      if (state.qrSelectedTopicIds.size > 0 || state.qrSelectedSubTopicIds.size > 0) {
        return fn.filterItemsByTopicScopePortal(pairs, (p) => `${p.left || ""} ${p.right || ""}`, (p) => p.chapterId, subjectId, state.qrSelectedTopicIds, state.qrSelectedSubTopicIds, 5);
      }
      return pairs;
    }
    function ensureMatchRound(subjectId, chaptersOrCh, forceNew) {
      const chapters = Array.isArray(chaptersOrCh) ? chaptersOrCh : chaptersOrCh ? [chaptersOrCh] : [];
      const idsKey = chapters.map((c) => c.id).join(",") + "_" + Array.from(state.qrSelectedTopicIds).sort().join(".") + "_" + Array.from(state.qrSelectedSubTopicIds).sort().join(".");
      const key = `${subjectId}_${idsKey}_${state.studyMedium}`;
      if (!forceNew && state.qrMatch && state.qrMatch.key === key) return state.qrMatch;
      const allPairs = buildMatchPairs(subjectId, chapters);
      if (allPairs.length < 2) {
        state.qrMatch = null;
        return null;
      }
      const seed = Date.now();
      const picked = fn.seededShuffle(allPairs, seed).slice(0, Math.min(5, allPairs.length));
      state.qrMatch = {
        key,
        leftItems: picked.map((p) => ({ id: String(p.id).trim(), text: p.left })),
        rightItems: fn.seededShuffle(picked.map((p) => ({ id: String(p.id).trim(), text: p.right })), seed + 37),
        selectedLeft: null,
        selectedRight: null,
        matchedIds: [],
        wrongPair: null,
        attempts: 0
      };
      return state.qrMatch;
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
              <input type="text" class="bs-search-input" id="bsSearchInput" placeholder="${fn.t("Search chapter, unit or topic...", "अध्याय, इकाई या टॉपिक खोजें...")}" value="${fn.esc(state.sheetPicker.searchQuery || "")}" />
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
                                    <input type="checkbox" class="bs-hier-topic-chk" data-ch-id="${ch.id}" value="${fn.esc(tp.id)}" ${tpChecked ? "checked" : ""} ${tpIndet ? 'data-indeterminate="true"' : ""} />
                                    <button type="button" class="bs-topic-toggle" data-bs-toggle-topic="${fn.esc(tp.id)}" style="text-align:${isUr ? "right" : "left"};">
                                      <span><span class="bs-topic-code">${fn.esc(tp.code || "")}</span> ${fn.esc(tpTitle)}</span>
                                      ${tpSubs.length > 0 ? `<span style="font-size:10.5px;color:${pickedSubsCnt > 0 ? "var(--brand)" : "var(--muted)"};flex-shrink:0;">${pickedSubsCnt > 0 ? `${pickedSubsCnt}/${tpSubs.length}` : tpSubs.length} ${isTpExp ? "▾" : "▸"}</span>` : ""}
                                    </button>
                                  </div>
                                  ${isTpExp && filteredSubs.length > 0 ? `<div class="bs-subtopic-list">
                                    ${filteredSubs.map((st) => {
                  const stTitle = useEn ? st.titleEn || st.titleHi : st.titleHi || st.titleEn;
                  const stChecked = draftSubs.has(st.id) || tpChecked;
                  return `<label class="bs-subtopic-row"><input type="checkbox" class="bs-hier-subtopic-chk" data-ch-id="${ch.id}" data-topic-id="${fn.esc(tp.id)}" value="${fn.esc(st.id)}" ${stChecked ? "checked" : ""} /><span><span class="bs-topic-code">${fn.esc(st.code || "")}</span> ${fn.esc(stTitle)}</span></label>`;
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
                      <input type="checkbox" class="bs-hier-unit-chk" data-bs-unit="${fn.esc(u.id)}" ${allChecked ? "checked" : ""} ${unitIndet ? 'data-indeterminate="true"' : ""} />
                      <button type="button" class="unit-expand-btn" data-bs-toggle-unit="${fn.esc(u.id)}" style="flex:1;text-align:${isUr ? "right" : "left"};">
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
          ${state.sheetPicker.searchable ? `<div class="bs-search-wrap"><input type="text" class="bs-search-input" id="bsSearchInput" placeholder="${fn.t("Search...", "खोजें...")}" value="${fn.esc(state.sheetPicker.searchQuery)}" /></div>` : ""}
          <div class="bs-list">
            ${filtered.length === 0 ? fn.renderPortalEmptyStateHtml(fn.t("No matching options.", "कोई विकल्प नहीं मिला।")) : filtered.map((o) => {
          const sel = String(o.value) === String(state.sheetPicker.selectedValue);
          return `
                    <button type="button" class="bs-option ${sel ? "selected" : ""}" data-bs-opt="${fn.esc(o.value)}">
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
    function renderQrFlashcardDeckHtml(cards, knownCount, reviseCount, isUrQr) {
      const fcScope = `fc_${state.qrSubjectId}`;
      const unseenFcCount = cards.filter((c) => getSeenTsPortal(fcScope, c.id) === 0).length;
      const masteredPct = cards.length > 0 ? Math.round(knownCount / cards.length * 100) : 0;
      const metaHtml = _sharedRenderFlashcardAntiRepeatBarHtml({
        unseenCount: unseenFcCount,
        totalCount: cards.length,
        masteredPct,
        t: fn.t
      });
      if (state.qrLoading && cards.length === 0) {
        return `${metaHtml}<div class="qr-skeleton"><div class="qr-skeleton-avatar"></div><div class="qr-skeleton-line long"></div><div class="qr-skeleton-line short"></div><div class="qr-skeleton-line short"></div></div>`;
      }
      if (cards.length === 0) {
        return `${metaHtml}<div class="weak-meta">${fn.t("No flashcards match this filter.", "इस फ़िल्टर के लिए कोई फ्लैशकार्ड नहीं मिला।")}</div>`;
      }
      if (state.qrCardIdx >= cards.length) state.qrCardIdx = 0;
      const card = cards[state.qrCardIdx] || cards[0];
      const isCardUrdu = isUrQr || fn.containsUrduScript(`${card.front} ${card.back}`);
      const mState = state.quickRev.cardMastery[card.id];
      const statusLbl = mState ? mState.status === "known" ? fn.t("✓ Mastered", "✓ याद है") : fn.t("↻ Revise Queue", "↻ दोहराएं") : fn.t("New Card", "नया कार्ड");
      const isSpeakingCard = state.portalTtsPlaying && state.portalTtsSource === "flashcard";
      return `
      ${metaHtml}
      <div class="qr-stat-strip">
        <span>${fn.t("Card", "कार्ड")} <strong>${state.qrCardIdx + 1}/${cards.length}</strong> · ${statusLbl}</span>
        <span>${fn.t("Known", "याद")}: <strong style="color:var(--ok);">${knownCount}</strong> · ${fn.t("Revise", "दोहराएं")}: <strong style="color:var(--warn);">${reviseCount}</strong></span>
      </div>
      <div class="fc-swipe-gesture-hint" aria-hidden="true">
        <span class="hint-left">← ${fn.t("Swipe Left: Hard", "बाएँ स्वाइप: कठिन")}</span>
        <span>${fn.t("Tap Card: Flip", "टैप: पलटें")}</span>
        <span class="hint-right">${fn.t("Swipe Right: Easy", "दाएँ स्वाइप: आसान")} →</span>
      </div>
      <div class="fc-swipe-wrap">
        <div class="fc-swipe-card-shell" id="qrSwipeShell">
          <div class="fc-swipe-stamp stamp-right">✓ ${fn.t("Easy", "आसान")}</div>
          <div class="fc-swipe-stamp stamp-left">↻ ${fn.t("Hard", "कठिन")}</div>
          <div class="fc-scene ${isCardUrdu ? "rtl-urdu urdu-text" : ""}" ${isCardUrdu ? 'dir="rtl" lang="ur"' : ""}>
            <div class="fc-card ${state.qrCardFlipped ? "flipped" : ""}" id="qrFlipCard" data-rev-action="fc-flip" data-card-id="${fn.esc(card.id)}" role="button" tabindex="0">
              <div class="fc-face fc-front">
                <div class="fc-tag">${fn.esc(card.tag)}${card.topic ? " · " + fn.esc(card.topic.slice(0, 32)) : ""}</div>
                <div class="fc-body">${fn.escMath(card.front)}</div>
                <div class="fc-hint"><span>${isCardUrdu ? "جواب دیکھنے کے لیے ٹیپ یا سوائپ کریں" : fn.t("Tap to flip · Swipe left/right to rate", "पलटने हेतु टैप · रेट हेतु स्वाइप करें")}</span><span>↻</span></div>
              </div>
              <div class="fc-face fc-back">
                <div class="fc-tag">${isCardUrdu ? "درست جواب / وضاحت" : card.isBioDef ? fn.t("🧬 NCERT Official Definition", "🧬 NCERT आधिकारिक परिभाषा") : fn.t("Answer / Board Key", "उत्तर / बोर्ड कुंजी")}</div>
                <div class="fc-body">${fn.escMath(card.back)}</div>
                <div class="fc-hint"><span>${isCardUrdu ? "دائیں سوائپ: یاد · بائیں سوائپ: دوبارہ" : fn.t("Rate below: Hard / Good / Easy", "नीचे रेट करें: कठिन / ठीक / आसान")}</span><span>✓</span></div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div class="tts-audio-bar">
        <button type="button" class="btn btn-sm btn-report-subtle" data-report-btn data-report-subject="${fn.esc(state.qrSubjectId)}" data-report-qtype="flashcard">🚩 ${fn.t("Report", "रिपोर्ट")}</button>
        <button type="button" class="btn btn-sm" id="btnQrListenCard" data-rev-action="fc-listen">${isSpeakingCard ? `⏹ ${fn.t("Stop", "रोकें")}` : `🔊 ${fn.t("Listen", "सुनें")}`}</button>
        <div class="tts-speed-group">
          ${fn.PORTAL_TTS_SPEEDS.map((sp) => `<button type="button" class="tts-speed-btn ${state.portalTtsRate === sp ? "active" : ""}" data-rev-action="tts-rate" data-portal-tts-rate="${sp}">${sp}x</button>`).join("")}
        </div>
        <button type="button" class="btn btn-sm tts-flip-btn" data-rev-action="fc-flip">↻ ${state.qrCardFlipped ? fn.t("Question", "प्रश्न") : fn.t("Answer", "उत्तर")}</button>
      </div>
      <div class="fc-rate-row">
        <button type="button" class="fc-rate-btn is-hard" data-rev-action="fc-rate" data-qr-rate="hard" data-qr-card="${fn.esc(card.id)}" data-qr-ch="${card.chapterId || state.qrChapterId}" data-qr-topic="${fn.esc(card.topic || "")}">↻ ${fn.t("Hard", "कठिन")}</button>
        <button type="button" class="fc-rate-btn is-good" data-rev-action="fc-rate" data-qr-rate="good" data-qr-card="${fn.esc(card.id)}" data-qr-ch="${card.chapterId || state.qrChapterId}" data-qr-topic="${fn.esc(card.topic || "")}">👍 ${fn.t("Good", "ठीक")}</button>
        <button type="button" class="fc-rate-btn is-easy" data-rev-action="fc-rate" data-qr-rate="easy" data-qr-card="${fn.esc(card.id)}" data-qr-ch="${card.chapterId || state.qrChapterId}" data-qr-topic="${fn.esc(card.topic || "")}">✓ ${fn.t("Easy", "आसान")}</button>
      </div>
      ${_sharedRenderCardPrevNextBarHtml({
        prevAttr: 'data-rev-action="fc-nav" data-qr-nav="-1"',
        nextAttr: 'data-rev-action="fc-nav" data-qr-nav="1"',
        t: fn.t
      })}
    `;
    }
    function renderQrAutoPlayStageHtml(stream, isUrQr) {
      if (state.qrAutoPlayIdx >= stream.length) state.qrAutoPlayIdx = 0;
      const item = stream[state.qrAutoPlayIdx];
      const pct = Math.round((state.qrAutoPlayIdx + 1) / stream.length * 100);
      return `
      <div class="qr-stat-strip">
        <span><strong>${state.qrAutoPlayIdx + 1} / ${stream.length}</strong> · ${fn.esc(item.tag)}</span>
        <span style="font-size:11.2px;color:var(--brand);font-weight:800;">${state.qrAutoPlayRunning ? fn.t("▶ Playing", "▶ चालू") : fn.t("⏸ Paused", "⏸ रुका")}</span>
      </div>
      <div class="sprint-progress-track"><div class="sprint-progress-fill" style="width:${pct}%;"></div></div>
      <div class="autoplay-card ${isUrQr ? "rtl-urdu" : ""}" ${isUrQr ? 'dir="rtl" lang="ur"' : ""}>
        <div class="autoplay-text">${fn.escMath(item.lead)}</div>
        <div class="autoplay-sub">${fn.escMath(item.detail)}</div>
      </div>
    `;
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
      buildMultiChapterFlashcards,
      buildMultiChapterOneLiners,
      buildTrueFalseItems,
      buildFillBlankItems,
      startQrAutoPlay,
      buildMatchPairs,
      ensureMatchRound,
      openSheetPicker,
      applySheetChoice,
      renderBottomSheetHtml,
      bindBottomSheetEvents,
      triggerCompletionPop,
      renderSubHeaderQuickActionsHtml,
      bindSubHeaderQuickActions,
      renderQrFlashcardDeckHtml,
      renderQrAutoPlayStageHtml
    };
    ctx.registerFn(api);
    return api;
  }
