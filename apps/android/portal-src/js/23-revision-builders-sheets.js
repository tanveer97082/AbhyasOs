  function createRevisionBuildersAndSheets(ctx) {
    const { shared, state, fn, MODE } = ctx;
    const {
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
      bindSubHeaderQuickActions
    } = fn;
    const {
      bindImeSafeSearchInput: _sharedBindImeSafeSearchInput,
      renderCardPrevNextBarHtml: _sharedRenderCardPrevNextBarHtml,
      renderFlashcardAntiRepeatBarHtml: _sharedRenderFlashcardAntiRepeatBarHtml
    } = shared;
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
            <div class="fc-card ${state.qrCardFlipped ? "flipped" : ""}" id="qrFlipCard" data-rev-action="fc-flip" data-card-id="${fn.escAttr(card.id)}" role="button" tabindex="0">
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
        <button type="button" class="btn btn-sm btn-report-subtle" data-report-btn data-report-subject="${fn.escAttr(state.qrSubjectId)}" data-report-qtype="flashcard">🚩 ${fn.t("Report", "रिपोर्ट")}</button>
        <button type="button" class="btn btn-sm" id="btnQrListenCard" data-rev-action="fc-listen">${isSpeakingCard ? `⏹ ${fn.t("Stop", "रोकें")}` : `🔊 ${fn.t("Listen", "सुनें")}`}</button>
        <div class="tts-speed-group">
          ${fn.PORTAL_TTS_SPEEDS.map((sp) => `<button type="button" class="tts-speed-btn ${state.portalTtsRate === sp ? "active" : ""}" data-rev-action="tts-rate" data-portal-tts-rate="${sp}">${sp}x</button>`).join("")}
        </div>
        <button type="button" class="btn btn-sm tts-flip-btn" data-rev-action="fc-flip">↻ ${state.qrCardFlipped ? fn.t("Question", "प्रश्न") : fn.t("Answer", "उत्तर")}</button>
      </div>
      <div class="fc-rate-row">
        <button type="button" class="fc-rate-btn is-hard" data-rev-action="fc-rate" data-qr-rate="hard" data-qr-card="${fn.escAttr(card.id)}" data-qr-ch="${card.chapterId || state.qrChapterId}" data-qr-topic="${fn.escAttr(card.topic || "")}">↻ ${fn.t("Hard", "कठिन")}</button>
        <button type="button" class="fc-rate-btn is-good" data-rev-action="fc-rate" data-qr-rate="good" data-qr-card="${fn.escAttr(card.id)}" data-qr-ch="${card.chapterId || state.qrChapterId}" data-qr-topic="${fn.escAttr(card.topic || "")}">👍 ${fn.t("Good", "ठीक")}</button>
        <button type="button" class="fc-rate-btn is-easy" data-rev-action="fc-rate" data-qr-rate="easy" data-qr-card="${fn.escAttr(card.id)}" data-qr-ch="${card.chapterId || state.qrChapterId}" data-qr-topic="${fn.escAttr(card.topic || "")}">✓ ${fn.t("Easy", "आसान")}</button>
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
      buildMultiChapterFlashcards,
      buildMultiChapterOneLiners,
      buildTrueFalseItems,
      buildFillBlankItems,
      startQrAutoPlay,
      buildMatchPairs,
      ensureMatchRound,
      renderQrFlashcardDeckHtml,
      renderQrAutoPlayStageHtml
    };
    ctx.registerFn(api);
    return api;
  }
