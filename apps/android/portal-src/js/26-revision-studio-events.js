  function createRevisionStudioEvents(ctx) {
    const { shared, state, fn } = ctx;
    const {
      attachSwipeableFlashcardShared: _sharedAttachSwipeableFlashcardShared,
      bindImeSafeSearchInput: _sharedBindImeSafeSearchInput,
      buildLastHourA4PrintHtml: _sharedBuildLastHourA4PrintHtml
    } = shared;
    const ONE_DAY_MS_PORTAL = 864e5;
    let portalQrDelegatedBound = false;
    function bindRevisionEvents() {
      fn.bindSubHeaderQuickActions();
      const portalAppRoot = document.getElementById("app");
      if (portalAppRoot && !portalQrDelegatedBound) {
        portalQrDelegatedBound = true;
        const getCurActiveChapterIds = () => {
          const s = fn.subjectSummaryById(state.qrSubjectId) || fn.loadSubjectsIndex()[0];
          return fn.getQrActiveChapterIds(s);
        };
        const getCurActiveChapters = () => {
          const s = fn.subjectSummaryById(state.qrSubjectId) || fn.loadSubjectsIndex()[0];
          return fn.getQrActiveChapters(state.qrSubjectId, s);
        };
        const getCurAutoPlayStream = () => {
          const actChs = getCurActiveChapters();
          const fullSubChs = (fn.loadSubjectFull(state.qrSubjectId) || {}).chapters || actChs;
          const scoped = fn.buildMultiChapterOneLiners(state.qrSubjectId, actChs);
          return scoped.length ? scoped : fn.buildMultiChapterOneLiners(state.qrSubjectId, fullSubChs);
        };
        const resetPortalDiag = (diagId) => {
          if (!diagId) return;
          if (state.portalDiagWrongTimer) {
            clearTimeout(state.portalDiagWrongTimer);
            state.portalDiagWrongTimer = null;
          }
          state.qrDiagramRevealed[diagId] = {};
          state.qrDiagramMatchMatched[diagId] = {};
          state.qrDiagramMatchSelectedPin[diagId] = null;
          state.qrDiagramMatchSelectedLabel[diagId] = null;
          state.qrDiagramMatchLastMatched[diagId] = null;
          state.qrDiagramMatchWrong[diagId] = null;
          state.qrDiagramMatchMistakes[diagId] = 0;
          delete state.qrDiagramQuizState[diagId];
          fn.renderRevisionView();
        };
        const evaluatePortalDiagPair = (diagId, pinNum, labelNum, labelTextHint) => {
          const pNum = Number(pinNum);
          const lNum = Number(labelNum);
          if (!diagId || !pNum || !lNum) return;
          if (!state.qrDiagramMatchMatched[diagId]) state.qrDiagramMatchMatched[diagId] = {};
          const mm = state.qrDiagramMatchMatched[diagId];
          if (mm[pNum] || mm[lNum]) return;
          if (state.portalDiagWrongTimer) {
            clearTimeout(state.portalDiagWrongTimer);
            state.portalDiagWrongTimer = null;
          }
          if (pNum === lNum) {
            mm[pNum] = true;
            state.qrDiagramMatchWrong[diagId] = null;
            state.qrDiagramMatchSelectedPin[diagId] = null;
            state.qrDiagramMatchSelectedLabel[diagId] = null;
            let resolvedTxt = labelTextHint || "";
            if (!resolvedTxt) {
              const pillEl = portalAppRoot.querySelector(`[data-diagram-label="${lNum}"][data-diag-id="${diagId}"]`);
              resolvedTxt = pillEl ? pillEl.getAttribute("data-diag-label-text") || "" : "";
            }
            state.qrDiagramMatchLastMatched[diagId] = { num: pNum, text: resolvedTxt || "Part " + pNum };
            fn.recordTodayStudyDatePortal();
            fn.triggerCompletionPop(fn.t("Pin Matched!", "पिन सही मिलान!"));
            fn.renderRevisionView();
          } else {
            state.qrDiagramMatchWrong[diagId] = { pin: pNum, labelNum: lNum };
            state.qrDiagramMatchMistakes[diagId] = (state.qrDiagramMatchMistakes[diagId] || 0) + 1;
            state.qrDiagramMatchSelectedPin[diagId] = null;
            state.qrDiagramMatchSelectedLabel[diagId] = null;
            fn.renderRevisionView();
            state.portalDiagWrongTimer = setTimeout(() => {
              state.portalDiagWrongTimer = null;
              const cw = state.qrDiagramMatchWrong[diagId];
              if (cw && Number(cw.pin) === pNum && Number(cw.labelNum) === lNum) {
                state.qrDiagramMatchWrong[diagId] = null;
                fn.renderRevisionView();
              }
            }, 600);
          }
        };
        const evaluatePortalMatch = (leftId, rightId) => {
          if (!state.qrMatch) return;
          const normLeft = String(leftId == null ? "" : leftId).trim();
          const normRight = String(rightId == null ? "" : rightId).trim();
          if (!normLeft || !normRight) return;
          if (state.portalMatchWrongTimer) {
            clearTimeout(state.portalMatchWrongTimer);
            state.portalMatchWrongTimer = null;
          }
          state.qrMatch.attempts += 1;
          if (normLeft === normRight) {
            const existing = new Set((state.qrMatch.matchedIds || []).map((id) => String(id == null ? "" : id).trim()));
            if (!existing.has(normLeft)) {
              state.qrMatch.matchedIds = (state.qrMatch.matchedIds || []).map((id) => String(id == null ? "" : id).trim()).concat([normLeft]);
            }
            state.qrMatch.selectedLeft = null;
            state.qrMatch.selectedRight = null;
            state.qrMatch.wrongPair = null;
            fn.recordTodayStudyDatePortal();
            const doneAll = state.qrMatch.matchedIds.length >= state.qrMatch.leftItems.length;
            fn.triggerCompletionPop(doneAll ? fn.t("All Pairs Matched!", "सभी जोड़े सही मिलान!") : fn.t("Matched!", "सही मिलान!"));
            fn.renderRevisionView();
          } else {
            state.qrMatch.wrongPair = { left: normLeft, right: normRight };
            state.qrMatch.selectedLeft = null;
            state.qrMatch.selectedRight = null;
            fn.renderRevisionView();
            state.portalMatchWrongTimer = setTimeout(() => {
              state.portalMatchWrongTimer = null;
              if (state.qrMatch && state.qrMatch.wrongPair && String(state.qrMatch.wrongPair.left).trim() === normLeft && String(state.qrMatch.wrongPair.right).trim() === normRight) {
                state.qrMatch.wrongPair = null;
                document.querySelectorAll(".match-item.wrong").forEach((btn) => {
                  btn.classList.remove("wrong");
                  btn.removeAttribute("style");
                });
              }
            }, 600);
          }
        };
        const normFbStr = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9\u0900-\u097f\u0600-\u06ff]+/g, " ").replace(/\s+/g, " ").trim();
        const gradePortalFillBlank = (id, pickedVal, answerVal, chNum, topic) => {
          if (!id || !String(pickedVal || "").trim()) return;
          const nPick = normFbStr(pickedVal);
          const nAns = normFbStr(answerVal);
          const ok = nPick === nAns || nPick.length >= 4 && nAns.includes(nPick) || nAns.length >= 4 && nPick.includes(nAns);
          state.qrFillAnswers[id] = { picked: String(pickedVal).trim(), ok };
          state.qrFillRevealed[id] = true;
          state.qrFillGraded[id] = ok ? "ok" : "miss";
          if (topic) fn.recordTopicAttempt(state.qrSubjectId, chNum, topic, ok);
          fn.recordTodayStudyDatePortal();
          if (ok) fn.triggerCompletionPop(fn.t("Spot On!", "बिल्कुल सही!"));
          fn.renderRevisionView();
        };
        const ratePortalFlashcard = (rawRate, cid, chNum, topic) => {
          const status = rawRate === "hard" || rawRate === "revise" ? "revise" : "known";
          const actChs = getCurActiveChapters();
          const curCards = fn.buildMultiChapterFlashcards(state.qrSubjectId, actChs, state.qrTopicFilter);
          const curC = curCards.find((c) => c.id === cid) || curCards[state.qrCardIdx];
          if (cid) {
            const sched = fn.scheduleSpacedPortal(state.quickRev.cardMastery[cid], status, {
              subjectId: state.qrSubjectId,
              chapterId: chNum,
              front: curC ? curC.front : "",
              back: curC ? curC.back : "",
              tag: curC ? curC.tag : "",
              topic
            });
            if (rawRate === "easy") {
              sched.intervalDays = 7;
              sched.nextReviewAt = Date.now() + 7 * ONE_DAY_MS_PORTAL;
            }
            state.quickRev.cardMastery[cid] = sched;
            const dp = fn.getDailyProgressPortal();
            dp.cardsReviewed += 1;
            fn.persistQuickRev();
            fn.recordTodayStudyDatePortal();
            // Mark the card as seen so the "नए कार्ड बाकी" counter decrements on rating,
            // not only when the card body is tapped/flipped.
            if (cid) fn.recordSeenPortal(`fc_${state.qrSubjectId}`, cid);
            if (status === "known") {
              fn.triggerCompletionPop(dp.cardsReviewed === 10 ? fn.t("Daily 10-Card Goal Done!", "दैनिक 10 कार्ड लक्ष्य पूर्ण!") : rawRate === "easy" ? fn.t("Easy (+7d)!", "आसान (+7 दिन)!") : fn.t("Card Mastered!", "कार्ड याद हो गया!"));
            }
          }
          if (topic) fn.recordTopicAttempt(state.qrSubjectId, chNum, topic, status === "known");
          state.qrCardFlipped = false;
          state.qrCardIdx++;
          fn.renderRevisionView();
        };
        const ratePortalDueCard = (rawRate, kind, id, subId, chNum, topic) => {
          const status = rawRate === "hard" || rawRate === "revise" ? "revise" : "known";
          if (kind === "mistake") {
            if (status === "known") fn.clearMistakeById(id);
          } else if (id) {
            const sched = fn.scheduleSpacedPortal(state.quickRev.cardMastery[id], status);
            if (rawRate === "easy") {
              sched.intervalDays = 7;
              sched.nextReviewAt = Date.now() + 7 * ONE_DAY_MS_PORTAL;
            }
            state.quickRev.cardMastery[id] = sched;
          }
          const dp = fn.getDailyProgressPortal();
          dp.cardsReviewed += 1;
          fn.persistQuickRev();
          fn.recordTodayStudyDatePortal();
          if (status === "known") fn.triggerCompletionPop(fn.t("Review Complete!", "रिवीज़न पूर्ण!"));
          if (topic) fn.recordTopicAttempt(subId, chNum, topic, status === "known");
          state.qrDueFlipped = false;
          const nextTotal = fn.buildDueQueuePortal().length;
          if (nextTotal === 0) {
            state.qrDueIdx = 0;
          } else if (status === "revise") {
            state.qrDueIdx = (state.qrDueIdx + 1) % nextTotal;
          } else if (state.qrDueIdx >= nextTotal) {
            state.qrDueIdx = 0;
          }
          fn.renderRevisionView();
        };
        portalAppRoot.addEventListener("keydown", (ev) => {
          if (ev.key !== "Enter") return;
          const inp = ev.target && ev.target.closest ? ev.target.closest("#inputPortalFbAnswer") : null;
          if (!inp) return;
          ev.preventDefault();
          gradePortalFillBlank(
            inp.getAttribute("data-fb-id") || "",
            inp.value || "",
            inp.getAttribute("data-fb-answer") || "",
            Number(inp.getAttribute("data-fb-ch") || state.qrChapterId),
            inp.getAttribute("data-fb-topic") || ""
          );
        });
        portalAppRoot.addEventListener("click", (ev) => {
          const rawTarget = ev.target && ev.target.nodeType === 3 ? ev.target.parentElement : ev.target;
          if (!rawTarget || typeof rawTarget.closest !== "function") return;
          const qrTabBtn = rawTarget.closest("[data-qr-tab]");
          if (qrTabBtn) {
            const nextMode = qrTabBtn.getAttribute("data-qr-tab") || "flashcards";
            if (state.qrMode === "sprint" && nextMode !== "sprint") fn.stopQrSprintTimer();
            if (state.qrMode === "autoplay" && nextMode !== "autoplay") {
              fn.stopQrAutoPlay();
              fn.stopSpeechReadAloud();
            }
            state.qrMode = nextMode;
            fn.renderRevisionView();
            return;
          }
          const diagSubSwitch = rawTarget.closest("[data-diag-switch-sub]");
          if (diagSubSwitch) {
            state.qrSubjectId = diagSubSwitch.getAttribute("data-diag-switch-sub") || "biology";
            state.qrDiagramIdx = 0;
            state.qrSelectedChapters.clear();
            state.qrTopicFilter = "";
            fn.renderRevisionView();
            return;
          }
          const diagSelBtn = rawTarget.closest("[data-diag-select]");
          if (diagSelBtn) {
            state.qrDiagramIdx = Number(diagSelBtn.getAttribute("data-diag-select") || 0);
            fn.renderRevisionView();
            return;
          }
          const diagModeBtn = rawTarget.closest("[data-diag-mode]");
          if (diagModeBtn) {
            const m = diagModeBtn.getAttribute("data-diag-mode");
            if (m === "explore" || m === "match" || m === "quiz") {
              state.qrDiagramMode = m;
              fn.renderRevisionView();
            }
            return;
          }
          const diagPinEl = rawTarget.closest("[data-diagram-pin]");
          if (diagPinEl) {
            const pin = Number(diagPinEl.getAttribute("data-diagram-pin") || 0);
            const host = diagPinEl.closest("[data-diag-id]");
            const diagId = diagPinEl.getAttribute("data-diag-id") || (host ? host.getAttribute("data-diag-id") : "");
            if (!pin || !diagId) return;
            if (state.qrDiagramMode === "explore") {
              state.qrDiagramActivePin[diagId] = pin;
              fn.renderRevisionView();
            } else if (state.qrDiagramMode === "match") {
              const mm = state.qrDiagramMatchMatched[diagId] || {};
              if (mm[pin]) return;
              const pendingLabel = state.qrDiagramMatchSelectedLabel[diagId];
              if (pendingLabel) {
                evaluatePortalDiagPair(diagId, pin, pendingLabel, "");
              } else {
                state.qrDiagramMatchSelectedPin[diagId] = state.qrDiagramMatchSelectedPin[diagId] === pin ? null : pin;
                state.qrDiagramMatchWrong[diagId] = null;
                fn.renderRevisionView();
              }
            }
            return;
          }
          const diagLblBtn = rawTarget.closest("[data-diagram-label], [data-diag-match-label]");
          if (diagLblBtn) {
            const lblNum = Number(diagLblBtn.getAttribute("data-diagram-label") || diagLblBtn.getAttribute("data-diag-match-label") || 0);
            const diagId = diagLblBtn.getAttribute("data-diag-id") || "";
            const lblText = diagLblBtn.getAttribute("data-diag-label-text") || "";
            if (!lblNum || !diagId) return;
            const mm = state.qrDiagramMatchMatched[diagId] || {};
            if (mm[lblNum]) return;
            const targetPin = state.qrDiagramMatchSelectedPin[diagId];
            if (targetPin) {
              evaluatePortalDiagPair(diagId, targetPin, lblNum, lblText);
            } else {
              state.qrDiagramMatchSelectedLabel[diagId] = state.qrDiagramMatchSelectedLabel[diagId] === lblNum ? null : lblNum;
              state.qrDiagramMatchWrong[diagId] = null;
              fn.renderRevisionView();
            }
            return;
          }
          const diagQOpt = rawTarget.closest("[data-diag-quiz-opt]");
          if (diagQOpt) {
            const optNum = Number(diagQOpt.getAttribute("data-diag-quiz-opt") || 0);
            const targetNum = Number(diagQOpt.getAttribute("data-diag-quiz-target") || 0);
            const diagId = diagQOpt.getAttribute("data-diag-id") || "";
            const chId = Number(diagQOpt.getAttribute("data-diag-ch") || 1);
            const targetTxt = diagQOpt.getAttribute("data-diag-target-text") || "Diagram Part " + targetNum;
            const qz = state.qrDiagramQuizState[diagId];
            if (!qz || qz.results[targetNum]) return;
            const isOk = optNum === targetNum;
            qz.chosenOpt = optNum;
            qz.results[targetNum] = isOk ? "correct" : "wrong";
            if (isOk) {
              qz.score += 1;
              fn.triggerCompletionPop(fn.t("Correct Part!", "सही भाग!"));
            }
            fn.recordTopicAttempt(state.qrSubjectId, chId, "Diagram: " + targetTxt, isOk, { lastSource: "rev" });
            fn.recordTodayStudyDatePortal();
            fn.renderRevisionView();
            return;
          }
          const btnDiagQNext = rawTarget.closest("#btnPortalDiagQuizNext");
          if (btnDiagQNext) {
            const diagId = btnDiagQNext.getAttribute("data-diag-id") || "";
            const qz = state.qrDiagramQuizState[diagId];
            if (!qz) return;
            qz.idx += 1;
            qz.chosenOpt = null;
            fn.renderRevisionView();
            return;
          }
          const btnDiagResetAny = rawTarget.closest("#btnPortalDiagReset, #btnPortalDiagResetTop");
          if (btnDiagResetAny) {
            resetPortalDiag(btnDiagResetAny.getAttribute("data-diag-id") || "");
            return;
          }
          const btnDiagNextAny = rawTarget.closest("#btnPortalDiagNext");
          if (btnDiagNextAny) {
            const total = Number(btnDiagNextAny.getAttribute("data-diag-total") || 1);
            state.qrDiagramIdx = (state.qrDiagramIdx + 1) % Math.max(1, total);
            fn.renderRevisionView();
            return;
          }
          if (rawTarget.closest("#btnMatchShuffle")) {
            const curActiveChs = getCurActiveChapters();
            const fullSubChs = (fn.loadSubjectFull(state.qrSubjectId) || {}).chapters || curActiveChs;
            if (!fn.ensureMatchRound(state.qrSubjectId, curActiveChs, true)) {
              fn.ensureMatchRound(state.qrSubjectId, fullSubChs, true);
            }
            fn.renderRevisionView();
            return;
          }
          const mLeft = rawTarget.closest("[data-match-left]");
          if (mLeft) {
            if (!state.qrMatch) return;
            const lid = String(mLeft.getAttribute("data-match-left") || "").trim();
            if (!lid || (state.qrMatch.matchedIds || []).some((id) => String(id == null ? "" : id).trim() === lid)) return;
            const curRight = state.qrMatch.selectedRight != null ? String(state.qrMatch.selectedRight).trim() : "";
            if (curRight) {
              evaluatePortalMatch(lid, curRight);
            } else {
              const curLeft = state.qrMatch.selectedLeft != null ? String(state.qrMatch.selectedLeft).trim() : "";
              state.qrMatch.selectedLeft = curLeft === lid ? null : lid;
              state.qrMatch.wrongPair = null;
              fn.renderRevisionView();
            }
            return;
          }
          const mRight = rawTarget.closest("[data-match-right]");
          if (mRight) {
            if (!state.qrMatch) return;
            const rid = String(mRight.getAttribute("data-match-right") || "").trim();
            if (!rid || (state.qrMatch.matchedIds || []).some((id) => String(id == null ? "" : id).trim() === rid)) return;
            const curLeft = state.qrMatch.selectedLeft != null ? String(state.qrMatch.selectedLeft).trim() : "";
            if (curLeft) {
              evaluatePortalMatch(curLeft, rid);
            } else {
              const curRight = state.qrMatch.selectedRight != null ? String(state.qrMatch.selectedRight).trim() : "";
              state.qrMatch.selectedRight = curRight === rid ? null : rid;
              state.qrMatch.wrongPair = null;
              fn.renderRevisionView();
            }
            return;
          }
          const actEl = rawTarget.closest("[data-rev-action]");
          if (!actEl) return;
          const act = actEl.getAttribute("data-rev-action") || "";
          const actChs = getCurActiveChapters();
          if (act === "cq-retake") {
            if (!actChs.length) return;
            fn.stopSpeechReadAloud();
            state.portalChapterQuiz = fn.buildPortalChapter10Quiz(state.qrSubjectId, actChs);
            fn.renderRevisionView();
            return;
          }
          if (act === "remove-ch") {
            const remId = Number(actEl.getAttribute("data-ch-id") || 0);
            const curIds = getCurActiveChapterIds();
            if (remId && curIds.length > 1) {
              const nextIds = curIds.filter((id) => id !== remId);
              const remTopics = fn.getChapterNcertTopicsPortal(state.qrSubjectId, remId, null) || [];
              remTopics.forEach((tp) => {
                if (tp && tp.id) state.qrSelectedTopicIds.delete(tp.id);
                (tp && tp.subTopics || []).forEach((st) => {
                  if (st && st.id) state.qrSelectedSubTopicIds.delete(st.id);
                });
              });
              state.qrSelectedChapters = new Set(nextIds);
              state.qrChapterId = nextIds[0] || state.qrChapterId;
              fn.resetQrScopeState(true);
              fn.renderRevisionView();
            }
            return;
          }
          if (act === "reset-ch-one") {
            const sub = fn.subjectSummaryById(state.qrSubjectId);
            const firstId = sub && sub.chapterSummaries && sub.chapterSummaries[0] ? sub.chapterSummaries[0].id : 1;
            state.qrChapterId = firstId;
            state.qrSelectedChapters = /* @__PURE__ */ new Set([firstId]);
            state.qrSelectedTopicIds.clear();
            state.qrSelectedSubTopicIds.clear();
            fn.resetQrScopeState(true);
            fn.renderRevisionView();
            return;
          }
          if (act === "select-all-ch") {
            const sub = fn.subjectSummaryById(state.qrSubjectId);
            const allIds = (sub && sub.chapterSummaries || []).map((c) => c.id);
            if (allIds.length) {
              state.qrSelectedChapters = new Set(allIds);
              state.qrChapterId = allIds[0];
              state.qrSelectedTopicIds.clear();
              state.qrSelectedSubTopicIds.clear();
              fn.resetQrScopeState(true);
              fn.renderRevisionView();
            }
            return;
          }
          if (act === "cq-next-ch") {
            const nextId = Number(actEl.getAttribute("data-next-ch") || 1);
            state.qrChapterId = nextId;
            state.qrSelectedChapters = /* @__PURE__ */ new Set([nextId]);
            state.portalChapterQuiz = null;
            fn.renderRevisionView();
            return;
          }
          if (act === "cq-jump") {
            if (!state.portalChapterQuiz) return;
            state.portalChapterQuiz.idx = Number(actEl.getAttribute("data-portal-cq-jump") || 0);
            fn.renderRevisionView();
            return;
          }
          if (act === "cq-pick") {
            if (!state.portalChapterQuiz) return;
            const oi = Number(actEl.getAttribute("data-portal-cq-pick"));
            if (!Number.isFinite(oi)) return;
            fn.evaluatePortalChapterQuizPick(state.portalChapterQuiz, state.portalChapterQuiz.idx, oi);
            fn.renderRevisionView();
            return;
          }
          if (act === "cq-prev") {
            if (state.portalChapterQuiz && state.portalChapterQuiz.idx > 0) {
              state.portalChapterQuiz.idx--;
              fn.renderRevisionView();
            }
            return;
          }
          if (act === "cq-next") {
            if (state.portalChapterQuiz && state.portalChapterQuiz.idx < state.portalChapterQuiz.questions.length - 1) {
              state.portalChapterQuiz.idx++;
              fn.renderRevisionView();
            }
            return;
          }
          if (act === "cq-finish") {
            if (!state.portalChapterQuiz) return;
            fn.finalizePortalChapterQuiz(state.portalChapterQuiz);
            fn.renderRevisionView();
            return;
          }
          if (act === "cq-filter") {
            if (!state.portalChapterQuiz) return;
            state.portalChapterQuiz.reviewFilter = actEl.getAttribute("data-portal-cq-filter") === "missed" ? "missed" : "all";
            fn.renderRevisionView();
            return;
          }
          if (act === "cq-listen") {
            if (state.portalTtsPlaying && state.portalTtsSource === "portal_cq") {
              fn.stopSpeechReadAloud();
              fn.renderRevisionView();
              return;
            }
            if (!state.portalChapterQuiz) return;
            const q2 = state.portalChapterQuiz.questions[state.portalChapterQuiz.idx];
            if (!q2) return;
            const ans = state.portalChapterQuiz.answers[state.portalChapterQuiz.idx] !== void 0;
            const speech = ans ? `${q2.question}. ${q2.explanation}` : `${q2.question}. ${q2.options.join(". ")}`;
            const lang = state.portalChapterQuiz.isUrdu ? "ur" : fn.useEnglishFor(state.portalChapterQuiz.subjectId) ? "en" : "hi";
            fn.speakPortalOffline(speech, lang, "portal_cq");
            fn.renderRevisionView();
            return;
          }
          if (act === "fc-flip") {
            const shellEl = document.getElementById("qrSwipeShell");
            const lastTs = shellEl ? Number(shellEl.dataset.justHandledAt || 0) : 0;
            if (actEl.id === "qrFlipCard" && Date.now() - lastTs < 360) return;
            const flipCard = document.getElementById("qrFlipCard");
            if (!flipCard) return;
            state.qrCardFlipped = !state.qrCardFlipped;
            flipCard.classList.toggle("flipped", state.qrCardFlipped);
            const cid = flipCard.getAttribute("data-card-id") || "";
            if (cid && state.qrCardFlipped) fn.recordSeenPortal(`fc_${state.qrSubjectId}`, cid);
            return;
          }
          if (act === "fc-deck") {
            state.qrBioDefsOnly = actEl.getAttribute("data-qr-deck-mode") === "bio_defs";
            state.qrCardIdx = 0;
            state.qrCardFlipped = false;
            fn.renderRevisionView();
            return;
          }
          if (act === "fc-filter") {
            state.qrFcFilter = actEl.getAttribute("data-qr-fc-filter") || "all";
            state.qrCardIdx = 0;
            state.qrCardFlipped = false;
            fn.renderRevisionView();
            return;
          }
          if (act === "fc-shuffle") {
            state.qrFcShuffleSeed = Date.now();
            state.qrCardIdx = 0;
            state.qrCardFlipped = false;
            fn.renderRevisionView();
            return;
          }
          if (act === "fc-reset-seen") {
            fn.resetSeenHistoryPortal(`fc_${state.qrSubjectId}::`);
            state.qrCardIdx = 0;
            state.qrCardFlipped = false;
            fn.renderRevisionView();
            return;
          }
          if (act === "fc-listen") {
            if (state.portalTtsPlaying && state.portalTtsSource === "flashcard") {
              fn.stopSpeechReadAloud();
              fn.renderRevisionView();
              return;
            }
            const curCards = fn.buildMultiChapterFlashcards(state.qrSubjectId, actChs, state.qrTopicFilter);
            const c = curCards[state.qrCardIdx] || curCards[0];
            if (!c) return;
            const txt = state.qrCardFlipped ? `${c.back}` : `${c.front}. ${c.back}`;
            const lang = fn.isUrduSubjectPortal(state.qrSubjectId) || fn.containsUrduScript(txt) ? "ur" : fn.useEnglishFor(state.qrSubjectId) ? "en" : "hi";
            fn.speakPortalOffline(txt, lang, "flashcard");
            fn.renderRevisionView();
            return;
          }
          if (act === "tts-rate") {
            fn.setPortalTtsRate(Number(actEl.getAttribute("data-portal-tts-rate") || 1));
            fn.renderRevisionView();
            return;
          }
          if (act === "fc-rate") {
            ratePortalFlashcard(
              actEl.getAttribute("data-qr-rate") || "good",
              actEl.getAttribute("data-qr-card") || "",
              Number(actEl.getAttribute("data-qr-ch") || state.qrChapterId),
              actEl.getAttribute("data-qr-topic") || ""
            );
            return;
          }
          if (act === "fc-nav") {
            const delta = Number(actEl.getAttribute("data-qr-nav") || 1);
            const total = Math.max(1, fn.buildMultiChapterFlashcards(state.qrSubjectId, actChs, state.qrTopicFilter).length);
            state.qrCardIdx = (state.qrCardIdx + delta + total) % total;
            state.qrCardFlipped = false;
            fn.renderRevisionView();
            return;
          }
          if (act === "due-flip") {
            const shellEl = document.getElementById("qrDueSwipeShell");
            const lastTs = shellEl ? Number(shellEl.dataset.justHandledAt || 0) : 0;
            if (actEl.id === "qrDueFlipCard" && Date.now() - lastTs < 360) return;
            const dueFlipCard = document.getElementById("qrDueFlipCard");
            if (!dueFlipCard) return;
            state.qrDueFlipped = !state.qrDueFlipped;
            dueFlipCard.classList.toggle("flipped", state.qrDueFlipped);
            return;
          }
          if (act === "due-rate") {
            ratePortalDueCard(
              actEl.getAttribute("data-due-rate") || "good",
              actEl.getAttribute("data-due-kind") || "card",
              actEl.getAttribute("data-due-id") || "",
              actEl.getAttribute("data-due-sub") || state.qrSubjectId,
              Number(actEl.getAttribute("data-due-ch") || 1),
              actEl.getAttribute("data-due-topic") || ""
            );
            return;
          }
          if (act === "due-nav") {
            const delta = Number(actEl.getAttribute("data-due-nav") || 1);
            const total = Math.max(1, fn.buildDueQueuePortal().length);
            state.qrDueIdx = (state.qrDueIdx + delta + total) % total;
            state.qrDueFlipped = false;
            fn.renderRevisionView();
            return;
          }
          if (act === "tf-pick") {
            const id = actEl.getAttribute("data-tf-id");
            const pick = actEl.getAttribute("data-tf-pick") === "true";
            const expected = actEl.getAttribute("data-tf-ans") === "true";
            const chNum = Number(actEl.getAttribute("data-tf-ch") || state.qrChapterId);
            const topic = actEl.getAttribute("data-tf-topic") || "";
            state.qrTfAnswers[id] = pick;
            if (topic) fn.recordTopicAttempt(state.qrSubjectId, chNum, topic, pick === expected);
            fn.recordTodayStudyDatePortal();
            if (pick === expected) fn.triggerCompletionPop(fn.t("Correct Answer!", "सही उत्तर!"));
            fn.renderRevisionView();
            return;
          }
          if (act === "tf-nav") {
            const delta = Number(actEl.getAttribute("data-tf-nav") || 1);
            const fullSubChs = (fn.loadSubjectFull(state.qrSubjectId) || {}).chapters || actChs;
            const scoped = fn.buildTrueFalseItems(state.qrSubjectId, actChs, state.qrTopicFilter);
            const pool = scoped.length ? scoped : fn.buildTrueFalseItems(state.qrSubjectId, fullSubChs, "");
            const total = Math.max(1, pool.length);
            state.qrTfIdx = (state.qrTfIdx + delta + total) % total;
            fn.renderRevisionView();
            return;
          }
          if (act === "tf-reset") {
            state.qrTfAnswers = {};
            state.qrTfIdx = 0;
            fn.renderRevisionView();
            return;
          }
          if (act === "fb-pick") {
            gradePortalFillBlank(
              actEl.getAttribute("data-fb-id") || "",
              actEl.getAttribute("data-fb-choice") || "",
              actEl.getAttribute("data-fb-answer") || "",
              Number(actEl.getAttribute("data-fb-ch") || state.qrChapterId),
              actEl.getAttribute("data-fb-topic") || ""
            );
            return;
          }
          if (act === "fb-submit-text") {
            const inp = document.getElementById("inputPortalFbAnswer");
            const val = inp ? inp.value : "";
            gradePortalFillBlank(
              actEl.getAttribute("data-fb-id") || "",
              val,
              actEl.getAttribute("data-fb-answer") || "",
              Number(actEl.getAttribute("data-fb-ch") || state.qrChapterId),
              actEl.getAttribute("data-fb-topic") || ""
            );
            return;
          }
          if (act === "fb-reset") {
            const id = actEl.getAttribute("data-fb-id") || "";
            if (id) {
              delete state.qrFillAnswers[id];
              delete state.qrFillRevealed[id];
              delete state.qrFillGraded[id];
            }
            fn.renderRevisionView();
            return;
          }
          if (act === "fb-nav") {
            const delta = Number(actEl.getAttribute("data-fb-nav") || 1);
            const fullSubChs = (fn.loadSubjectFull(state.qrSubjectId) || {}).chapters || actChs;
            const scoped = fn.buildFillBlankItems(state.qrSubjectId, actChs, state.qrTopicFilter);
            const pool = scoped.length ? scoped : fn.buildFillBlankItems(state.qrSubjectId, fullSubChs, "");
            const total = Math.max(1, pool.length);
            state.qrFillIdx = (state.qrFillIdx + delta + total) % total;
            fn.renderRevisionView();
            return;
          }
          if (act === "sprint-start") {
            if (typeof fn.exitExamLockPortal === "function" && state.examLockEnteredPortal) fn.exitExamLockPortal();
            fn.startRapidFireSprint(state.qrSubjectId, getCurActiveChapterIds());
            return;
          }
          if (act === "sprint-cancel") {
            fn.stopQrSprintTimer();
            state.qrSprint = null;
            if (typeof fn.exitExamLockPortal === "function") fn.exitExamLockPortal();
            fn.renderRevisionView();
            return;
          }
          if (act === "sprint-next") {
            if (!state.qrSprint) return;
            if (state.qrSprint.idx + 1 < state.qrSprint.mcqs.length) {
              state.qrSprint.idx++;
              fn.renderRevisionView();
            } else fn.finishRapidFireSprint();
            return;
          }
          if (act === "sprint-opt") {
            if (!state.qrSprint || state.qrSprint.finished) return;
            const oi = Number(actEl.getAttribute("data-qr-sprint-opt"));
            if (state.qrSprint.answers[state.qrSprint.idx] !== void 0) return;
            state.qrSprint.answers[state.qrSprint.idx] = oi;
            const curM = state.qrSprint.mcqs[state.qrSprint.idx];
            const isCorrect = oi === Number(curM.correctIndex);
            const chObj = actChs.find((c) => c.id === (curM.chapterId || state.qrSprint.chapterId)) || actChs[0];
            if (chObj) {
              const tp = fn.inferTopicForText(chObj, fn.mcqQuestionText(curM, fn.useEnglishFor(state.qrSprint.subjectId)), fn.useEnglishFor(state.qrSprint.subjectId));
              fn.recordTopicAttempt(state.qrSprint.subjectId, chObj.id, tp, isCorrect);
            }
            if (!isCorrect) fn.recordMistakeMcq(state.qrSprint.subjectId, curM.chapterId || state.qrSprint.chapterId, curM);
            else {
              fn.clearMistakeById(`${state.qrSprint.subjectId}_${curM.chapterId || 1}_${fn.hashStr(String(curM.question).slice(0, 80))}`);
              fn.triggerCompletionPop(fn.t("Correct!", "सही उत्तर!"));
            }
            fn.recordTodayStudyDatePortal();
            fn.renderRevisionView();
            return;
          }
          if (act === "clear-topic-filter") {
            state.qrTopicFilter = "";
            state.qrCardIdx = 0;
            state.qrTfIdx = 0;
            state.qrFillIdx = 0;
            fn.renderRevisionView();
            return;
          }
          if (act === "clear-multi-topics") {
            state.qrSelectedTopicIds.clear();
            state.qrSelectedSubTopicIds.clear();
            state.qrCardIdx = 0;
            state.qrTfIdx = 0;
            state.qrFillIdx = 0;
            state.qrMatch = null;
            fn.renderRevisionView();
            return;
          }
          if (act === "drill-topic-fc") {
            state.qrTopicFilter = actEl.getAttribute("data-drill-topic-fc") || "";
            state.qrCardIdx = 0;
            state.qrCardFlipped = false;
            state.qrMode = "flashcards";
            fn.renderRevisionView();
            return;
          }
          if (act === "drill-topic-tf") {
            state.qrTopicFilter = actEl.getAttribute("data-drill-topic-tf") || "";
            state.qrTfIdx = 0;
            state.qrMode = "true_false";
            fn.renderRevisionView();
            return;
          }
          if (act === "open-notes") {
            const sub = actEl.getAttribute("data-rev-open-notes");
            const ch = Number(actEl.getAttribute("data-rev-ch") || 1);
            if (window.AndroidBridge && window.AndroidBridge.openChapterNotes) {
              window.AndroidBridge.openChapterNotes(sub, ch);
            }
            return;
          }
          if (act === "print-last-hour") {
            const isUr = fn.isUrduSubjectPortal(state.qrSubjectId);
            const useEn = fn.useEnglishFor(state.qrSubjectId);
            const digests = fn.buildLastHourDigestPortal(actChs, useEn);
            const subObj = fn.subjectSummaryById(state.qrSubjectId);
            const subName = subObj ? fn.formatSubjectName(subObj) : state.qrSubjectId;
            const docHtml = _sharedBuildLastHourA4PrintHtml(subName, digests, useEn, isUr);
            if (window.AndroidBridge && window.AndroidBridge.printCustomHtmlDocument) {
              window.AndroidBridge.printCustomHtmlDocument(docHtml, `AbhyasOS_LastHour_${state.qrSubjectId}`);
            } else if (window.AndroidBridge && typeof window.AndroidBridge.exportPdfReport === "function") {
              window.AndroidBridge.exportPdfReport(`AbhyasOS_LastHour_${state.qrSubjectId}`);
            } else {
              window.print();
            }
            return;
          }
          if (act === "drill-reveal") {
            const id = actEl.getAttribute("data-qr-reveal");
            if (id) {
              state.qrDrillRevealed[id] = !state.qrDrillRevealed[id];
              fn.renderRevisionView();
            }
            return;
          }
          if (act === "mistake-master") {
            fn.clearMistakeById(actEl.getAttribute("data-qr-master-mistake"));
            fn.triggerCompletionPop(fn.t("Mistake Mastered!", "त्रुटि सुधार पूर्ण!"));
            fn.renderRevisionView();
            return;
          }
          if (act === "mistakes-clear") {
            state.quickRev.mistakes = [];
            fn.persistQuickRev();
            fn.renderRevisionView();
            return;
          }
          if (act === "autoplay-toggle") {
            const stream = getCurAutoPlayStream();
            if (state.qrAutoPlayRunning) {
              fn.stopQrAutoPlay();
              fn.stopSpeechReadAloud();
            } else fn.startQrAutoPlay(stream.length, stream);
            fn.renderRevisionView();
            return;
          }
          if (act === "autoplay-audio") {
            state.qrAutoPlayAudio = !state.qrAutoPlayAudio;
            if (!state.qrAutoPlayAudio) {
              fn.stopSpeechReadAloud();
            } else {
              const stream = getCurAutoPlayStream();
              if (stream[state.qrAutoPlayIdx]) fn.speakAutoPlayItem(stream[state.qrAutoPlayIdx], state.qrSubjectId);
            }
            fn.renderRevisionView();
            return;
          }
          if (act === "autoplay-nav") {
            const delta = Number(actEl.getAttribute("data-autoplay-nav") || 1);
            const stream = getCurAutoPlayStream();
            const total = Math.max(1, stream.length);
            state.qrAutoPlayIdx = (state.qrAutoPlayIdx + delta + total) % total;
            if (state.qrAutoPlayAudio && stream[state.qrAutoPlayIdx]) fn.speakAutoPlayItem(stream[state.qrAutoPlayIdx], state.qrSubjectId);
            fn.renderRevisionView();
            return;
          }
          if (act === "autoplay-speed") {
            state.qrAutoPlaySpeedMs = Number(actEl.getAttribute("data-autoplay-speed") || 4e3);
            if (state.qrAutoPlayRunning) {
              const stream = getCurAutoPlayStream();
              fn.startQrAutoPlay(stream.length, stream);
            }
            fn.renderRevisionView();
            return;
          }
          if (act === "podcast-toggle") {
            const chPod = actChs[0];
            fn.togglePortalPodcast(state.qrSubjectId, chPod);
            return;
          }
          if (act === "podcast-prev") {
            if (state.portalChapterPodcast.index > 0) fn.playPortalPodcastAt(state.portalChapterPodcast.index - 1);
            return;
          }
          if (act === "podcast-next") {
            if (state.portalChapterPodcast.index + 1 < state.portalChapterPodcast.items.length) fn.playPortalPodcastAt(state.portalChapterPodcast.index + 1);
            return;
          }
          if (act === "podcast-stop") {
            fn.stopPortalPodcast(false);
            return;
          }
          if (act === "podcast-speed") {
            fn.setPortalPodcastSpeed(Number(actEl.getAttribute("data-podcast-speed") || 1));
            return;
          }
        });
      }
      fn.bindPortalChapterQuizEvents();
      fn.bindPortalFocusEvents();
      const attachPortalSwipeCard = (shellEl, onTapFlip, onSwipeLeft, onSwipeRight) => {
        _sharedAttachSwipeableFlashcardShared(shellEl, onTapFlip, onSwipeLeft, onSwipeRight, 265);
      };
      const bindQrFlashcardSwipe = () => {
        attachPortalSwipeCard(
          document.getElementById("qrSwipeShell"),
          () => {
            const flipCard = document.getElementById("qrFlipCard");
            if (!flipCard) return;
            state.qrCardFlipped = !state.qrCardFlipped;
            flipCard.classList.toggle("flipped", state.qrCardFlipped);
            const cid = flipCard.getAttribute("data-card-id") || "";
            if (cid && state.qrCardFlipped) fn.recordSeenPortal(`fc_${state.qrSubjectId}`, cid);
          },
          () => {
            const b = document.querySelector('[data-qr-rate="hard"]');
            if (b) b.click();
          },
          () => {
            const b = document.querySelector('[data-qr-rate="easy"]');
            if (b) b.click();
          }
        );
      };
      bindQrFlashcardSwipe();
      const fcSearchEl = document.getElementById("inputQrFcSearch");
      if (fcSearchEl) {
        _sharedBindImeSafeSearchInput(fcSearchEl, function(val) {
          state.qrFcSearch = val;
          state.qrCardIdx = 0;
          state.qrCardFlipped = false;
          const deckArea = document.getElementById("qrFcDeckArea");
          if (deckArea) {
            const subSum = fn.subjectSummaryById(state.qrSubjectId) || fn.loadSubjectsIndex()[0];
            const actChs = fn.getQrActiveChapters(state.qrSubjectId, subSum);
            const nextCards = fn.buildMultiChapterFlashcards(state.qrSubjectId, actChs, state.qrTopicFilter);
            const nextKnown = nextCards.filter((c) => state.quickRev.cardMastery[c.id] && state.quickRev.cardMastery[c.id].status === "known").length;
            const nextRevise = nextCards.filter((c) => state.quickRev.cardMastery[c.id] && state.quickRev.cardMastery[c.id].status === "revise").length;
            deckArea.innerHTML = fn.renderQrFlashcardDeckHtml(nextCards, nextKnown, nextRevise, fn.isUrduSubjectPortal(state.qrSubjectId));
            bindQrFlashcardSwipe();
          } else {
            const pos = fcSearchEl.selectionStart != null ? fcSearchEl.selectionStart : val.length;
            fn.renderRevisionView();
            const ref = document.getElementById("inputQrFcSearch");
            if (ref) {
              ref.focus({ preventScroll: true });
              try {
                ref.setSelectionRange(pos, pos);
              } catch (_e) {
              }
            }
          }
        });
      }
      attachPortalSwipeCard(
        document.getElementById("qrDueSwipeShell"),
        () => {
          const dueFlipCard = document.getElementById("qrDueFlipCard");
          if (!dueFlipCard) return;
          state.qrDueFlipped = !state.qrDueFlipped;
          dueFlipCard.classList.toggle("flipped", state.qrDueFlipped);
        },
        () => {
          const b = document.querySelector('[data-due-rate="hard"]');
          if (b) b.click();
        },
        () => {
          const b = document.querySelector('[data-due-rate="easy"]');
          if (b) b.click();
        }
      );
    }
    const api = {
      bindRevisionEvents
    };
    ctx.registerFn(api);
    return api;
  }
