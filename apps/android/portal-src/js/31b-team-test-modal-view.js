  function createTeamTestControllerAndView(ctx) {
    const { shared, state, fn } = ctx;
    const {
      encodeTeamCode: _sharedEncodeTeamCode,
      encodeTeamResultCode: _sharedEncodeTeamResultCode,
      encodeTeamChapterMask: _sharedEncodeTeamChapterMask,
      parseTeamCountMode: _sharedParseTeamCountMode,
      teamSubjectOptions: _sharedTeamSubjectOptions,
      buildTeamPool: _sharedBuildTeamPool,
      recordAttempts: _sharedRecordAttempts,
      formatMockClock: _sharedFormatMockClock,
      ABHYAS_SUBJECT_BANKS: _sharedAbhyasSubjectBanks
    } = shared;
    function stopTeamTestTimers() {
      const m = state.teamTestModal;
      if (!m) return;
      if (m.timerId) {
        clearInterval(m.timerId);
        m.timerId = null;
      }
      if (m.pollId) {
        clearInterval(m.pollId);
        m.pollId = null;
      }
    }
    function getTeamMyUid() {
      try {
        if (fn.portalTeamTransport && typeof fn.portalTeamTransport.userId === "function") {
          return fn.portalTeamTransport.userId();
        }
      } catch (_e) {
      }
      return "u-local";
    }
    function getTeamMyName() {
      try {
        if (fn.portalTeamTransport && typeof fn.portalTeamTransport.userName === "function") {
          return fn.portalTeamTransport.userName();
        }
      } catch (_e) {
      }
      return "Student";
    }
    function getTeamMyClassDigits() {
      try {
        const cls = fn.portalTeamTransport && typeof fn.portalTeamTransport.userClass === "function" ? fn.portalTeamTransport.userClass() : fn.activePortalClassLevel();
        return String(cls || "").replace(/[^0-9]/g, "");
      } catch (_e) {
        return "";
      }
    }
    function getTeamDesignerSubjects(exam, classLevel) {
      if (exam === "NEET" || exam === "JEE") {
        return (_sharedTeamSubjectOptions ? _sharedTeamSubjectOptions(exam, classLevel) : []).map((o) => Object.assign({}, o, { plainName: o.value === "ALL" ? fn.t("All Subjects", "सभी विषय") : o.label }));
      }
      const cls = String(classLevel || "12").replace(/[^0-9]/g, "") || "12";
      const raw = Array.isArray(state.rawSubjectsIndex) ? state.rawSubjectsIndex : [];
      if (raw.length > 0) {
        const matched = raw.filter((s) => fn.portalClassLevelOf(s.id) === cls);
        if (matched.length > 0) {
          const isEn = state.studyMedium === "en";
          const sorted = matched.slice().sort((a, b) => {
            const ae = fn.isSubjectEnabled(a.id) ? 0 : 1;
            const be = fn.isSubjectEnabled(b.id) ? 0 : 1;
            if (ae !== be) return ae - be;
            return String(a.id || "").localeCompare(String(b.id || ""));
          });
          return sorted.map((s) => {
            const enName = fn.isUrduSubjectPortal && fn.isUrduSubjectPortal(s.id) ? "Urdu" : String(s.nameEnglish || s.id);
            const hiName = fn.isUrduSubjectPortal && fn.isUrduSubjectPortal(s.id) ? "उर्दू" : String(s.nameHindi || s.nameEnglish || s.id);
            const chCount = Array.isArray(s.chapterSummaries) ? s.chapterSummaries.length : 0;
            const boardTag = /cb1[12]$/.test(s.id) ? "CBSE" : cls === "11" || cls === "12" ? "BSEB" : "";
            const baseLbl = isEn ? enName : hiName;
            return {
              value: s.id,
              label: `${baseLbl}${boardTag ? ` (${boardTag})` : ""}${chCount ? ` · ${chCount} Ch` : ""}`,
              plainName: isEn ? enName : hiName
            };
          });
        }
      }
      const fallback = _sharedTeamSubjectOptions ? _sharedTeamSubjectOptions(exam, cls) : [];
      return fallback.map((o) => Object.assign({}, o, { plainName: o.label }));
    }
    function ensureTeamDesignerSubjectValid() {
      const m = state.teamTestModal;
      if (!m || !m.draft) return;
      const d = m.draft;
      const opts = getTeamDesignerSubjects(d.exam, d.classLevel);
      if (opts.length && !opts.some((o) => o.value === d.subjectValue)) {
        d.subjectValue = opts[0].value;
        d.chapterIds = [];
        d.subjectScopeMode = "all";
      }
    }
    function getTeamDesignerChapters(exam, subjectValue) {
      const raw = Array.isArray(state.rawSubjectsIndex) ? state.rawSubjectsIndex : [];
      const isEn = state.studyMedium === "en";
      if (!raw.length || !subjectValue) return [];
      if (exam === "NEET" || exam === "JEE") {
        if (subjectValue === "ALL") return [];
        const entry = _sharedAbhyasSubjectBanks && _sharedAbhyasSubjectBanks[exam] ? _sharedAbhyasSubjectBanks[exam].find((e) => e.subject === subjectValue) : null;
        if (!entry || !Array.isArray(entry.banks)) return [];
        const out = [];
        entry.banks.forEach((b) => {
          const idxId = String(b.indexId || "");
          const is11 = idxId.includes("cb11");
          const clsTag = is11 ? "11" : "12";
          const subObj = raw.find((s) => s.id === idxId);
          if (!subObj || !Array.isArray(subObj.chapterSummaries)) return;
          subObj.chapterSummaries.forEach((ch) => {
            const cid = Number(ch.id || 0);
            if (!cid) return;
            const title = fn.chapterDisplayTitle(ch, isEn) || `Ch ${cid}`;
            out.push({
              key: `${clsTag}:${cid}`,
              id: cid,
              classTag: clsTag,
              title: `[Class ${clsTag}] Ch ${cid}: ${title}`
            });
          });
        });
        return out;
      }
      const subObj = raw.find((s) => s.id === subjectValue);
      if (!subObj || !Array.isArray(subObj.chapterSummaries)) return [];
      const useEn = isEn && fn.useEnglishFor(subjectValue) || isEn;
      return subObj.chapterSummaries.map((ch) => {
        const cid = Number(ch.id || 0);
        const title = fn.chapterDisplayTitle(ch, useEn) || `Ch ${cid}`;
        return {
          key: String(cid),
          id: cid,
          classTag: "",
          title: `Ch ${cid}: ${title}`
        };
      });
    }
    function getResolvedTeamDesignerMarking(draft) {
      if (draft.marking === "plus1" || draft.marking === "plus4_minus1") return draft.marking;
      return draft.exam === "NEET" || draft.exam === "JEE" ? "plus4_minus1" : "plus1";
    }
    function getResolvedTeamDesignerCount(draft) {
      if (draft.countMode === "full") {
        if (draft.exam === "NEET") return 180;
        if (draft.exam === "JEE") return 75;
        const bp = draft.subjectValue && fn.getBoardBlueprint ? fn.getBoardBlueprint(draft.subjectValue) : null;
        return bp && bp.mcqTotal ? Number(bp.mcqTotal) : 50;
      }
      const n = Number(draft.countMode || 30);
      return Number.isFinite(n) && n > 0 ? Math.min(500, Math.round(n)) : 30;
    }
    function getResolvedTeamDesignerDurationMin(draft) {
      if (draft.durationMin !== "auto") {
        const n = Number(draft.durationMin || 0);
        if (Number.isFinite(n) && n >= 1 && n <= 180) return Math.round(n);
      }
      if (draft.countMode === "full" && (draft.exam === "NEET" || draft.exam === "JEE")) return 180;
      return Math.max(5, Math.min(180, getResolvedTeamDesignerCount(draft)));
    }
    function encodeTeamDesignerSubjectId(draft) {
      const chKeys = Array.isArray(draft.chapterIds) ? draft.chapterIds : [];
      if (draft.exam === "NEET" || draft.exam === "JEE") {
        if (draft.subjectValue === "ALL" || draft.subjectScopeMode !== "chapters" || !chKeys.length) return void 0;
        const arr11 = [];
        const arr12 = [];
        chKeys.forEach((k) => {
          const s = String(k || "");
          if (s.startsWith("11:")) arr11.push(Number(s.slice(3)));
          else if (s.startsWith("12:")) arr12.push(Number(s.slice(3)));
        });
        const m11 = _sharedEncodeTeamChapterMask ? _sharedEncodeTeamChapterMask(arr11) : "";
        const m12 = _sharedEncodeTeamChapterMask ? _sharedEncodeTeamChapterMask(arr12) : "";
        if (!m11 && !m12) return void 0;
        const tok = `nj~${[m11 ? `11:${m11}` : "", m12 ? `12:${m12}` : ""].filter(Boolean).join("|")}`;
        return tok.length <= 64 ? tok : void 0;
      }
      const base = String(draft.subjectValue || "").trim();
      if (!base) return "";
      if (draft.subjectScopeMode !== "chapters" || !chKeys.length || !_sharedEncodeTeamChapterMask) return base.slice(0, 64);
      const mask = _sharedEncodeTeamChapterMask(chKeys.map((k) => Number(k)));
      if (!mask) return base.slice(0, 64);
      const combined = `${base}~${mask}`;
      return combined.length <= 64 ? combined : base.slice(0, 64);
    }
    async function loadTeamBankFallback(subjectId, chapterIds) {
      const merged = [];
      try {
        if (fn.loadPracticeExtraBankAsync) {
          const extra = await fn.loadPracticeExtraBankAsync(subjectId);
          const list = Array.isArray(extra) ? extra : extra && Array.isArray(extra.mcqs) ? extra.mcqs : [];
          list.forEach((m) => {
            if (m && (m.question || m.questionEn)) merged.push(fn.sanitizeMcq(m));
          });
        }
      } catch (_e) {
      }
      if (merged.length < 15 && fn.getSubjectFullAsync) {
        try {
          const reqCh = Array.isArray(chapterIds) && chapterIds.length ? chapterIds : void 0;
          const sub = await fn.getSubjectFullAsync(subjectId, reqCh);
          const chs = sub && Array.isArray(sub.chapters) ? sub.chapters : [];
          chs.forEach((ch) => {
            const cTitleEn = ch.titleEnglish || ch.titleEn || "";
            const cTitleHi = ch.titleHindi || ch.title || "";
            const mcqs = Array.isArray(ch.mcqs) ? ch.mcqs : [];
            mcqs.forEach((m) => {
              const s = fn.sanitizeMcq(m);
              if (s && (s.question || s.questionEn)) {
                merged.push(Object.assign({}, s, {
                  chapterId: s.chapterId || ch.id || 0,
                  chapterTitleEn: s.chapterTitleEn || cTitleEn,
                  chapterTitle: s.chapterTitle || cTitleHi
                }));
              }
            });
          });
        } catch (_e) {
        }
      }
      return merged;
    }
    function teamCopyTextWithFeedback(text, tag) {
      if (!text) return;
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
          navigator.clipboard.writeText(text).catch(() => {});
        }
      } catch (_e) {
      }
      if (state.teamTestModal) {
        state.teamTestModal.copiedTag = tag || "copied";
        fn.renderPortalFeatureOverlays();
      }
    }
    function openTeamTestModal() {
      stopTeamTestTimers();
      const cls = fn.activePortalClassLevel ? fn.activePortalClassLevel() : "12";
      const opts = getTeamDesignerSubjects("board", cls);
      state.teamTestModal = {
        open: true,
        step: "choose",
        busy: false,
        error: "",
        confirmLeaveLive: false,
        draft: {
          title: "",
          exam: "board",
          classLevel: String(cls || "12"),
          subjectValue: opts[0] ? opts[0].value : "biology",
          subjectScopeMode: "all",
          chapterIds: [],
          level: "all",
          countMode: "30",
          durationMin: "auto",
          marking: "auto",
          teamSize: 4
        },
        joinCode: "",
        ctx: null,
        pool: [],
        currentIdx: 0,
        answers: {},
        qTimes: {},
        qShownAt: 0,
        remainingSec: 0,
        timerId: null,
        pollId: null,
        lastPollKey: "",
        mockStarted: false,
        submitted: false,
        resultSummary: null,
        offlineResults: [],
        offlineResultInput: "",
        offlineResultError: "",
        copiedTag: ""
      };
      if ((!Array.isArray(state.rawSubjectsIndex) || !state.rawSubjectsIndex.length) && fn.loadSubjectsIndex) {
        try {
          Promise.resolve(fn.loadSubjectsIndex()).then(() => {
            if (state.teamTestModal && state.teamTestModal.open) {
              ensureTeamDesignerSubjectValid();
              fn.renderPortalFeatureOverlays();
            }
          }).catch(() => {});
        } catch (_e) {
        }
      }
      fn.renderPortalFeatureOverlays();
      if (typeof fn.syncPortalOverlayScrollLockAndFocus === "function") fn.syncPortalOverlayScrollLockAndFocus();
    }
    function closeTeamTestModal(force) {
      const m = state.teamTestModal;
      if (!m || !m.open) return;
      if (!force && m.step === "live" && !m.submitted) {
        m.confirmLeaveLive = true;
        fn.renderPortalFeatureOverlays();
        return;
      }
      stopTeamTestTimers();
      m.open = false;
      m.confirmLeaveLive = false;
      m.error = "";
      fn.renderPortalFeatureOverlays();
      if (typeof fn.syncPortalOverlayScrollLockAndFocus === "function") fn.syncPortalOverlayScrollLockAndFocus();
    }
    async function submitTeamModalMock(auto) {
      const m = state.teamTestModal;
      if (!m || m.submitted || !m.ctx) return;
      m.submitted = true;
      m.confirmLeaveLive = false;
      stopTeamTestTimers();
      const cfg = m.ctx.config || {};
      const parsedCount = _sharedParseTeamCountMode ? _sharedParseTeamCountMode(cfg.countMode, cfg.exam) : { countMode: "30", marking: "plus1" };
      const isPlus4 = parsedCount.marking === "plus4_minus1";
      let correct = 0;
      let wrong = 0;
      const batchId = `team-${m.ctx.code}-${Date.now()}`;
      const batchAttempts = [];
      (m.pool || []).forEach((item, idx) => {
        const chosen = m.answers[idx];
        const hasChosen = chosen !== void 0 && chosen !== null;
        const cIdx = Number(item.raw && item.raw.correctIndex !== void 0 ? item.raw.correctIndex : 0);
        const isCorrect = hasChosen && Number(chosen) === cIdx;
        if (isCorrect) correct += 1;
        else if (hasChosen) {
          wrong += 1;
          try {
            fn.recordMistakeMcq(item.subjectId, item.chapterId, item.raw, { source: "team_test" });
          } catch (_e) {
          }
        }
        batchAttempts.push({
          id: `${batchId}-${idx}`,
          ts: Date.now(),
          scope: cfg.exam === "NEET" ? "NEET" : cfg.exam === "JEE" ? "JEE" : "board",
          source: "mock",
          subject: item.subject,
          subjectId: item.subjectId,
          chapterId: item.chapterId,
          chapterTitle: item.chapterLabel,
          correct: isCorrect,
          attempted: hasChosen,
          timeSec: m.qTimes[idx] || 0,
          topic: item.raw && (item.raw.topicCode || item.raw.topicId) || "",
          batchId,
          batchPct: 0
        });
      });
      const totalQ = (m.pool || []).length;
      const score = isPlus4 ? correct * 4 - wrong : correct;
      const maxMarks = isPlus4 ? totalQ * 4 : totalQ;
      const batchPct = maxMarks > 0 ? Math.max(0, Math.round(score / maxMarks * 100)) : 0;
      batchAttempts.forEach((ba) => {
        ba.batchPct = batchPct;
      });
      if (_sharedRecordAttempts) {
        try {
          _sharedRecordAttempts(batchAttempts);
        } catch (_e) {
        }
      }
      const timeSec = Math.max(0, Number(cfg.durationSec || 0) - Number(m.remainingSec || 0));
      const myResult = {
        name: getTeamMyName(),
        score,
        correct,
        wrong,
        skipped: Math.max(0, totalQ - correct - wrong),
        total: totalQ,
        timeSec
      };
      if (m.ctx.mode === "online" && fn.portalTeamTransport) {
        try {
          await fn.portalTeamTransport.submitResult(m.ctx.code, getTeamMyUid(), myResult);
        } catch (_e) {
        }
      }
      const resultCode = _sharedEncodeTeamResultCode ? _sharedEncodeTeamResultCode({
        n: myResult.name,
        s: score,
        c: correct,
        w: wrong,
        t: totalQ,
        tm: timeSec,
        mx: maxMarks
      }) : "";
      m.resultSummary = {
        auto: !!auto,
        score,
        maxMarks,
        correct,
        wrong,
        skipped: myResult.skipped,
        totalQ,
        pct: batchPct,
        timeSec,
        isPlus4,
        resultCode
      };
      m.step = "result";
      fn.renderPortalFeatureOverlays();
      if (m.ctx.mode === "online") startTeamModalPolling();
    }
    function startTeamModalMockLocal(durationSec) {
      const m = state.teamTestModal;
      if (!m || !m.ctx) return;
      stopTeamTestTimers();
      m.step = "live";
      m.mockStarted = true;
      m.submitted = false;
      m.confirmLeaveLive = false;
      m.error = "";
      m.answers = {};
      m.qTimes = {};
      m.currentIdx = 0;
      m.qShownAt = Date.now();
      m.remainingSec = Math.max(10, Math.floor(Number(durationSec) || 600));
      m.timerId = setInterval(() => {
        const cur = state.teamTestModal;
        if (!cur || !cur.open || cur.step !== "live" || cur.submitted) {
          stopTeamTestTimers();
          return;
        }
        cur.remainingSec = Math.max(0, cur.remainingSec - 1);
        const timerEl = document.getElementById("ttLiveTimerEl");
        if (timerEl && _sharedFormatMockClock) {
          timerEl.textContent = _sharedFormatMockClock(cur.remainingSec);
        }
        if (cur.remainingSec <= 0) {
          void submitTeamModalMock(true);
        }
      }, 1e3);
      fn.renderPortalFeatureOverlays();
    }
    function startTeamModalPolling() {
      const m = state.teamTestModal;
      if (!m || m.pollId || !m.ctx || m.ctx.mode !== "online" || !fn.portalTeamTransport) return;
      m.pollId = setInterval(() => {
        const cur = state.teamTestModal;
        if (!cur || !cur.open || !cur.ctx || cur.ctx.mode !== "online") {
          if (cur && cur.pollId) {
            clearInterval(cur.pollId);
            cur.pollId = null;
          }
          return;
        }
        void (async () => {
          const room = await fn.portalTeamTransport.fetchRoom(cur.ctx.code).catch(() => null);
          if (!room || !state.teamTestModal || !state.teamTestModal.open || !state.teamTestModal.ctx) return;
          state.teamTestModal.ctx = Object.assign({}, state.teamTestModal.ctx, { config: room });
          const membersObj = room.members || {};
          const pollKey = JSON.stringify({
            st: room.status,
            sa: room.startAt || 0,
            mb: Object.keys(membersObj).sort().map((k) => [k, membersObj[k] && membersObj[k].result ? membersObj[k].result.score : null])
          });
          if (room.status === "live" && room.startAt && !state.teamTestModal.mockStarted && state.teamTestModal.step === "lobby") {
            const remaining = room.durationSec - Math.floor((Date.now() - room.startAt) / 1e3);
            if (remaining > 0 && _sharedBuildTeamPool) {
              const pool = await _sharedBuildTeamPool(room, loadTeamBankFallback);
              if (pool && pool.length && state.teamTestModal && state.teamTestModal.open && !state.teamTestModal.mockStarted) {
                state.teamTestModal.pool = pool;
                startTeamModalMockLocal(remaining);
                return;
              }
            }
          }
          if (pollKey !== state.teamTestModal.lastPollKey) {
            state.teamTestModal.lastPollKey = pollKey;
            if (state.teamTestModal.step === "lobby" || state.teamTestModal.step === "result") {
              fn.renderPortalFeatureOverlays();
            }
          }
        })();
      }, 3e3);
    }
    function renderTeamTestModalHtml() {
      const m = state.teamTestModal;
      if (!m || !m.open) return "";
      const step = m.step || "choose";
      const d = m.draft || {};
      let titleText = fn.t("Team Test", "Team Test");
      let subText = fn.t("Create a test or join with code", "नया टेस्ट बनाएँ या कोड से जुड़ें");
      let showBack = false;
      if (step === "create") {
        titleText = fn.t("Design Team Test", "टीम टेस्ट डिज़ाइन करें");
        subText = fn.t("Customize syllabus, chapters, marking & timer", "विषय, अध्याय, अंक व समय चुनें");
        showBack = true;
      } else if (step === "join") {
        titleText = fn.t("Join Team Test", "टीम टेस्ट में जुड़ें");
        subText = fn.t("Enter room code or paste offline T1 code", "Live room कोड या T1 ऑफ़लाइन कोड डालें");
        showBack = true;
      } else if (step === "lobby") {
        titleText = fn.t("Team Lobby", "टीम लॉबी");
        subText = m.ctx && m.ctx.mode === "online" ? fn.t("Live synced room", "लाइव सिंक्ड रूम") : fn.t("Offline code mode", "ऑफ़लाइन कोड मोड");
        showBack = true;
      } else if (step === "live") {
        const cfg = m.ctx && m.ctx.config ? m.ctx.config : {};
        titleText = cfg.subject || fn.t("Team Test Live", "टीम टेस्ट जारी");
        subText = `${cfg.exam || ""} · ${(m.pool || []).length} ${fn.t("Questions", "प्रश्न")}`;
      } else if (step === "result") {
        titleText = fn.t("Team Test Result", "टीम टेस्ट परिणाम");
        subText = fn.t("Compare scores & review solutions", "स्कोर देखें व उत्तर जाँचें");
      } else if (step === "review") {
        titleText = fn.t("Answer Review", "उत्तर समीक्षा");
        subText = fn.t("All questions with explanations", "सभी प्रश्नों की व्याख्या");
        showBack = true;
      }
      let bodyHtml = "";
      if (step === "choose") {
        bodyHtml = `
          <div class="tt-choice-grid">
            <button type="button" class="tt-choice-card is-primary" id="btnTtChooseCreate">
              <span class="tt-choice-ico" aria-hidden="true">✨</span>
              <span class="tt-choice-copy">
                <div class="tt-choice-title">${fn.t("Create Team Test", "Team Test बनाएँ")}</div>
                <div class="tt-choice-sub">${fn.t("Design exam, subject, chapters, difficulty, marking & timer", "परीक्षा, विषय, अध्याय, कठिनता, अंक व समय खुद चुनें")}</div>
              </span>
            </button>
            <button type="button" class="tt-choice-card" id="btnTtChooseJoin">
              <span class="tt-choice-ico" aria-hidden="true">🔗</span>
              <span class="tt-choice-copy">
                <div class="tt-choice-title">${fn.t("Join Team Test", "Team Test में Join करें")}</div>
                <div class="tt-choice-sub">${fn.t("Enter friend's 12N room code or offline test code", "दोस्त का 12N room कोड या ऑफ़लाइन कोड डालें")}</div>
              </span>
            </button>
          </div>
          <div class="tt-hint-note">
            ${fn.t("Works both Online (live lobby + synced start) and Offline (shareable test & result codes).", "ऑनलाइन (लाइव लॉबी) और ऑफ़लाइन (शेयर करने योग्य कोड) दोनों में काम करता है।")}
          </div>
        `;
      } else if (step === "create") {
        const subOpts = getTeamDesignerSubjects(d.exam, d.classLevel);
        const chapters = getTeamDesignerChapters(d.exam, d.subjectValue);
        const allowChapters = d.exam !== "NEET" && d.exam !== "JEE" || d.subjectValue !== "ALL";
        const chSet = new Set((d.chapterIds || []).map(String));
        const countRes = getResolvedTeamDesignerCount(d);
        const durRes = getResolvedTeamDesignerDurationMin(d);
        const markRes = getResolvedTeamDesignerMarking(d);
        const maxMarks = markRes === "plus4_minus1" ? countRes * 4 : countRes;
        const markLabel = markRes === "plus4_minus1" ? "+4 / -1" : "+1 / 0";
        const scopeText = !allowChapters || d.subjectScopeMode !== "chapters" || !chSet.size ? fn.t("Full Syllabus", "पूरा सिलेबस") : `${chSet.size} ${fn.t("Chapters", "अध्याय")}`;
        bodyHtml = `
          ${m.error ? `<div class="tt-alert is-err">${fn.esc(m.error)}</div>` : ""}
          <div class="tt-field">
            <label class="tt-label" for="ttInpTitle"><span>${fn.t("Test Name (Optional)", "टेस्ट का नाम (ऐच्छिक)")}</span></label>
            <input type="text" class="tt-input" id="ttInpTitle" maxlength="32" value="${fn.escAttr(d.title || "")}" placeholder="${fn.t("e.g. Sunday Biology Mock", "जैसे: Sunday Biology Mock")}">
          </div>
          <div class="tt-grid-2">
            <div class="tt-field">
              <label class="tt-label" for="ttSelExam"><span>${fn.t("Exam Track", "परीक्षा")}</span></label>
              <select class="tt-select" id="ttSelExam">
                <option value="board" ${d.exam === "board" ? "selected" : ""}>${fn.t("Board Exam", "बोर्ड परीक्षा")}</option>
                <option value="NEET" ${d.exam === "NEET" ? "selected" : ""}>NEET (UG)</option>
                <option value="JEE" ${d.exam === "JEE" ? "selected" : ""}>JEE (Main)</option>
                <option value="competitive" ${d.exam === "competitive" ? "selected" : ""}>${fn.t("Competitive / Foundation", "प्रतियोगी / फाउंडेशन")}</option>
              </select>
            </div>
            <div class="tt-field">
              <label class="tt-label" for="ttSelClass"><span>${fn.t("Class", "कक्षा")}</span></label>
              <select class="tt-select" id="ttSelClass">
                ${[6, 7, 8, 9, 10, 11, 12].map((c) => `<option value="${c}" ${String(d.classLevel) === String(c) ? "selected" : ""}>${fn.t(`Class ${c}`, `कक्षा ${c}`)}</option>`).join("")}
              </select>
            </div>
          </div>
          <div class="tt-field">
            <label class="tt-label" for="ttSelSubject"><span>${fn.t("Subject / Pattern", "विषय / पैटर्न")}</span></label>
            <select class="tt-select" id="ttSelSubject">
              ${subOpts.map((o) => `<option value="${fn.escAttr(o.value)}" ${d.subjectValue === o.value ? "selected" : ""}>${fn.esc(o.label)}</option>`).join("")}
            </select>
          </div>
          ${allowChapters ? `<div class="tt-field">
            <div class="tt-label"><span>${fn.t("Chapter Scope", "अध्याय चयन")}</span></div>
            <div class="tt-chip-row">
              <button type="button" class="tt-chip ${d.subjectScopeMode !== "chapters" ? "active" : ""}" data-tt-scope="all">${fn.t("Full Syllabus", "पूरा सिलेबस")}</button>
              <button type="button" class="tt-chip ${d.subjectScopeMode === "chapters" ? "active" : ""}" data-tt-scope="chapters">${fn.t("Pick Chapters", "अध्याय चुनें")}${d.subjectScopeMode === "chapters" && chSet.size ? ` (${chSet.size})` : ""}</button>
            </div>
            ${d.subjectScopeMode === "chapters" ? `<div class="tt-chapter-box">
              <div class="tt-chapter-bar">
                <span style="font-size:11.5px;font-weight:700;color:var(--muted);">${chSet.size} / ${chapters.length} ${fn.t("selected", "चयनित")}</span>
                <div style="display:flex;gap:6px;">
                  <button type="button" class="tt-chip" id="btnTtChAll">${fn.t("All", "सभी")}</button>
                  <button type="button" class="tt-chip" id="btnTtChClear">${fn.t("Clear", "हटाएँ")}</button>
                </div>
              </div>
              <div class="tt-chapter-scroll">
                ${chapters.length ? chapters.map((ch) => `<label class="tt-chapter-item"><input type="checkbox" data-tt-ch-key="${fn.escAttr(ch.key)}" ${chSet.has(ch.key) ? "checked" : ""}><span>${fn.esc(ch.title)}</span></label>`).join("") : `<div style="font-size:12px;color:var(--muted);padding:6px;">${fn.t("No chapter list loaded yet; full subject pool will be used.", "अध्याय सूची उपलब्ध नहीं है; पूरे विषय से प्रश्न लिए जाएँगे।")}</div>`}
              </div>
            </div>` : ""}
          </div>` : ""}
          <div class="tt-field">
            <div class="tt-label"><span>${fn.t("Difficulty Level", "कठिनता स्तर")}</span></div>
            <div class="tt-chip-row">
              <button type="button" class="tt-chip ${d.level === "all" ? "active" : ""}" data-tt-level="all">${fn.t("All", "सभी")}</button>
              <button type="button" class="tt-chip ${d.level === "easy" ? "active" : ""}" data-tt-level="easy">${fn.t("Easy", "आसान")}</button>
              <button type="button" class="tt-chip ${d.level === "normal" ? "active" : ""}" data-tt-level="normal">${fn.t("Normal", "सामान्य")}</button>
              <button type="button" class="tt-chip ${d.level === "hard" ? "active" : ""}" data-tt-level="hard">${fn.t("Hard", "कठिन")}</button>
            </div>
          </div>
          <div class="tt-grid-2">
            <div class="tt-field">
              <label class="tt-label" for="ttSelCount"><span>${fn.t("Questions", "प्रश्नों की संख्या")}</span></label>
              <select class="tt-select" id="ttSelCount">
                ${["10", "20", "30", "45", "60", "90", "full"].map((v) => `<option value="${v}" ${String(d.countMode) === v ? "selected" : ""}>${v === "full" ? fn.t("Full Pattern", "पूरा पैटर्न") : v}</option>`).join("")}
              </select>
            </div>
            <div class="tt-field">
              <label class="tt-label" for="ttSelDuration"><span>${fn.t("Timer", "समय सीमा")}</span></label>
              <select class="tt-select" id="ttSelDuration">
                <option value="auto" ${d.durationMin === "auto" ? "selected" : ""}>${fn.t("Auto (1 min/Q)", "ऑटो (1 min/Q)")}</option>
                ${["10", "15", "30", "45", "60", "90", "180"].map((v) => `<option value="${v}" ${String(d.durationMin) === v ? "selected" : ""}>${v} min</option>`).join("")}
              </select>
            </div>
          </div>
          <div class="tt-grid-2">
            <div class="tt-field">
              <label class="tt-label" for="ttSelMarking"><span>${fn.t("Marking Scheme", "अंक योजना")}</span></label>
              <select class="tt-select" id="ttSelMarking">
                <option value="auto" ${d.marking === "auto" ? "selected" : ""}>${fn.t("Auto (Exam default)", "ऑटो (परीक्षा नियम)")}</option>
                <option value="plus1" ${d.marking === "plus1" ? "selected" : ""}>${fn.t("+1 / 0 (No Negative)", "+1 / 0 (कोई नेगेटिव नहीं)")}</option>
                <option value="plus4_minus1" ${d.marking === "plus4_minus1" ? "selected" : ""}>${fn.t("+4 / -1 (Negative)", "+4 / -1 (नेगेटिव मार्किंग)")}</option>
              </select>
            </div>
            <div class="tt-field">
              <label class="tt-label" for="ttSelSize"><span>${fn.t("Team Size", "टीम सदस्य सीमा")}</span></label>
              <select class="tt-select" id="ttSelSize">
                ${[2, 3, 4, 6, 10].map((v) => `<option value="${v}" ${Number(d.teamSize || 4) === v ? "selected" : ""}>${v} ${fn.t("Players", "सदस्य")}</option>`).join("")}
              </select>
            </div>
          </div>
          <div class="tt-summary-strip">
            ${countRes} Q · ${durRes} min · ${markLabel} (${fn.t("Max", "कुल")} ${maxMarks}) · ${fn.esc(scopeText)} · ${Number(d.teamSize || 4)} ${fn.t("Players", "सदस्य")}
          </div>
          <button type="button" class="tt-primary-btn" id="btnTtCreateSubmit" ${m.busy ? "disabled" : ""}>
            ${m.busy ? fn.t("Creating Team Test…", "टीम टेस्ट बन रहा है…") : `👥 ${fn.t("Create Test & Generate Code", "टेस्ट बनाएँ और कोड पाएँ")}`}
          </button>
        `;
      } else if (step === "join") {
        bodyHtml = `
          ${m.error ? `<div class="tt-alert is-err">${fn.esc(m.error)}</div>` : ""}
          <div class="tt-field">
            <label class="tt-label" for="ttInpJoinCode"><span>${fn.t("Room Code or Offline T1 Code", "रूम कोड या T1 ऑफ़लाइन कोड")}</span></label>
            <input type="text" class="tt-input" id="ttInpJoinCode" value="${fn.escAttr(m.joinCode || "")}" placeholder="${fn.t("e.g. 12N-XXXXXX or T1...", "जैसे: 12N-XXXXXX या T1...")}">
          </div>
          <button type="button" class="tt-primary-btn" id="btnTtJoinSubmit" ${m.busy ? "disabled" : ""}>
            ${m.busy ? fn.t("Joining…", "जुड़ रहे हैं…") : `🔗 ${fn.t("Join Team Test", "टेस्ट में जुड़ें")}`}
          </button>
          <div class="tt-hint-note">
            ${fn.t("Ask your host to share the short code (for internet live room) or long T1 code (for offline testing).", "लाइव रूम के लिए होस्ट से छोटा कोड लें, या बिना इंटरनेट के लिए लंबा T1 कोड लें।")}
          </div>
        `;
      } else if (step === "lobby" && m.ctx) {
        const room = m.ctx.config || {};
        const longCode = _sharedEncodeTeamCode ? _sharedEncodeTeamCode(room) : "";
        const members = room.members || {};
        const parsedCount = _sharedParseTeamCountMode ? _sharedParseTeamCountMode(room.countMode, room.exam) : { marking: "plus1" };
        const markLbl = parsedCount.marking === "plus4_minus1" ? "+4 / -1" : "+1 / 0";
        const memberRows = Object.entries(members).map(([uid, mb]) => {
          const res = mb && mb.result;
          return `<div class="tt-member-row">
            <span>👤 <strong>${fn.esc(mb && mb.name || uid)}</strong>${mb && mb.classLevel ? ` · ${fn.t("Class", "कक्षा")} ${fn.esc(mb.classLevel)}` : ""}</span>
            <span>${res ? `<strong>${res.score}</strong> (${res.correct}✓)` : fn.t("Ready", "तैयार")}</span>
          </div>`;
        }).join("");
        bodyHtml = `
          ${m.error ? `<div class="tt-alert is-err">${fn.esc(m.error)}</div>` : ""}
          <div class="tt-lobby-box">
            <div style="font-size:11.2px;font-weight:900;color:var(--brand);letter-spacing:0.04em;">
              ${m.ctx.mode === "online" ? fn.t("LIVE ROOM CODE (SHARE WITH FRIENDS)", "लाइव रूम कोड (दोस्तों को भेजें)") : fn.t("OFFLINE CODE MODE READY", "ऑफ़लाइन कोड मोड तैयार")}
            </div>
            <div class="tt-lobby-code">${m.ctx.mode === "online" ? fn.esc(m.ctx.code) : fn.t("OFFLINE", "ऑफ़लाइन")}</div>
            <div style="font-size:12px;color:var(--muted);line-height:1.45;">
              <strong>${fn.esc(room.subject || "")}</strong> · ${fn.esc(room.exam || "")} · ${fn.t("Class", "कक्षा")} ${fn.esc(room.classLevel || "")} · ${room.count || 30} Q · ${Math.round((room.durationSec || 1800) / 60)} min · ${markLbl}
            </div>
            <div class="tt-member-list">${memberRows}</div>
            <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:4px;">
              ${m.ctx.isHost && m.ctx.mode === "online" ? `<button type="button" class="tt-primary-btn" id="btnTtHostStart" style="flex:1;min-width:170px;" ${m.busy ? "disabled" : ""}>▶ ${fn.t("Start for Everyone", "सबके लिए शुरू करें")}</button>` : ""}
              <button type="button" class="${m.ctx.isHost && m.ctx.mode === "online" ? "tt-secondary-btn" : "tt-primary-btn"}" id="btnTtLocalStart" ${m.busy ? "disabled" : ""}>▶ ${fn.t("Start on My Phone", "मेरे फोन पर शुरू करें")}</button>
              ${m.ctx.mode === "online" ? `<button type="button" class="tt-secondary-btn" id="btnTtCopyShortCode">${m.copiedTag === "short" ? fn.t("Copied ✓", "कॉपी हुआ ✓") : fn.t("Copy Room Code", "कोड कॉपी करें")}</button>` : ""}
              <button type="button" class="tt-secondary-btn" id="btnTtCopyLongCode">${m.copiedTag === "long" ? fn.t("Copied ✓", "कॉपी हुआ ✓") : fn.t("Copy Offline Code", "ऑफ़लाइन कोड कॉपी करें")}</button>
              ${m.ctx.isHost && m.ctx.mode === "online" ? `<button type="button" class="tt-secondary-btn" id="btnTtHostEnd" style="color:var(--danger);">${fn.t("End Room", "रूम बंद करें")}</button>` : ""}
            </div>
            <div class="tt-field" style="margin-top:4px;">
              <label class="tt-label"><span>${fn.t("Offline Shareable Code (works without internet)", "ऑफ़लाइन कोड (बिना इंटरनेट दोस्तों को भेजें)")}</span></label>
              <textarea readonly class="tt-code-textarea" rows="2">${fn.esc(longCode)}</textarea>
            </div>
          </div>
        `;
      } else if (step === "live" && m.ctx) {
        const pool = m.pool || [];
        const item = pool[m.currentIdx] || null;
        const cfg = m.ctx.config || {};
        const useEn = state.studyMedium === "en";
        const parsedCount = _sharedParseTeamCountMode ? _sharedParseTeamCountMode(cfg.countMode, cfg.exam) : { marking: "plus1" };
        const ansCount = Object.keys(m.answers || {}).length;
        const timerTxt = _sharedFormatMockClock ? _sharedFormatMockClock(Math.max(0, m.remainingSec || 0)) : "0:00";
        const palHtml = pool.map((_, i) => {
          const isCur = i === m.currentIdx;
          const isAns = m.answers[i] !== void 0;
          return `<button type="button" class="tt-pal-btn ${isCur ? "is-current" : isAns ? "is-answered" : ""}" data-tt-pal="${i}">${i + 1}</button>`;
        }).join("");
        const raw = item && item.raw ? item.raw : {};
        const qText = fn.mcqQuestionText(raw, useEn);
        const optsList = fn.mcqOptionsList(raw, useEn);
        const chosenIdx = m.answers[m.currentIdx];
        const labels = ["A", "B", "C", "D"];
        bodyHtml = `
          ${m.confirmLeaveLive ? `<div class="tt-alert is-err" style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <span>${fn.t("Test is in progress. Submit or discard?", "टेस्ट अभी चालू है। सबमिट करें या छोड़ें?")}</span>
            <div style="display:flex;gap:6px;">
              <button type="button" class="tt-secondary-btn" id="btnTtLeaveCancel" style="min-height:34px;">${fn.t("Continue", "जारी रखें")}</button>
              <button type="button" class="tt-secondary-btn" id="btnTtLeaveConfirm" style="min-height:34px;color:var(--danger);">${fn.t("Exit Test", "छोड़ें")}</button>
            </div>
          </div>` : ""}
          <div class="tt-live-bar">
            <span style="font-size:12.5px;font-weight:800;color:var(--muted);">Q ${m.currentIdx + 1}/${pool.length} · ${fn.t("Answered", "हल")}: ${ansCount}</span>
            <span class="tt-timer-pill" id="ttLiveTimerEl">${fn.esc(timerTxt)}</span>
            <button type="button" class="tt-secondary-btn" id="btnTtSubmitMock" style="min-height:34px;background:var(--danger);border-color:var(--danger);color:#fff;">${fn.t("Submit", "सबमिट")}</button>
          </div>
          <div class="tt-palette-strip">${palHtml}</div>
          ${item ? `<div class="tt-q-card">
            <div class="tt-q-meta">
              <span>${fn.esc(item.subject || "")}</span>
              ${item.chapterLabel ? `<span>· ${fn.esc(item.chapterLabel)}</span>` : ""}
              <span>· ${parsedCount.marking === "plus4_minus1" ? "+4 / -1" : "+1 / 0"}</span>
            </div>
            <p class="tt-q-text">${fn.escMath(qText)}</p>
            <div class="tt-opts">
              ${optsList.map((op, idx) => `<button type="button" class="tt-opt-btn ${chosenIdx === idx ? "is-chosen" : ""}" data-tt-opt="${idx}"><strong>${labels[idx] || idx + 1}.</strong> ${fn.escMath(op)}</button>`).join("")}
            </div>
          </div>` : ""}
          <div style="display:flex;justify-content:space-between;gap:8px;">
            <button type="button" class="tt-secondary-btn" id="btnTtPrev" ${m.currentIdx <= 0 ? "disabled" : ""}>◀ ${fn.t("Previous", "पिछला")}</button>
            <button type="button" class="tt-secondary-btn" id="btnTtClearChoice">${fn.t("Clear Option", "उत्तर हटाएँ")}</button>
            <button type="button" class="tt-primary-btn" id="btnTtNext" style="width:auto;flex:1;" ${m.currentIdx >= pool.length - 1 ? "disabled" : ""}>${fn.t("Next", "अगला")} ▶</button>
          </div>
        `;
      } else if (step === "result" && m.resultSummary) {
        const rs = m.resultSummary;
        const room = m.ctx && m.ctx.config ? m.ctx.config : {};
        const onlineEntries = m.ctx && m.ctx.mode === "online" ? Object.values(room.members || {}).filter((mb) => mb && mb.result) : [];
        const offlineList = Array.isArray(m.offlineResults) ? m.offlineResults : [];
        const offTotal = offlineList.reduce((acc, r) => acc + Number(r.s || 0), 0);
        bodyHtml = `
          <div class="tt-result-hero">
            ${rs.auto ? `<div style="font-size:11.5px;font-weight:800;color:var(--danger);margin-bottom:4px;">${fn.t("Time Over — Auto Submitted", "समय समाप्त — ऑटो सबमिट")}</div>` : ""}
            <div class="tt-result-score">${rs.score} / ${rs.maxMarks} <span style="font-size:15px;color:var(--brand);">(${rs.pct}%)</span></div>
            <div class="tt-result-stats">
              <span style="color:var(--ok);">✓ ${fn.t("Correct", "सही")}: ${rs.correct}</span>
              <span style="color:var(--danger);">✗ ${fn.t("Wrong", "गलत")}: ${rs.wrong}</span>
              <span>• ${fn.t("Skipped", "छोड़े")}: ${rs.skipped}</span>
              <span>⏱ ${Math.floor(rs.timeSec / 60)}m ${rs.timeSec % 60}s</span>
            </div>
          </div>
          <div class="tt-grid-2">
            <button type="button" class="tt-primary-btn" id="btnTtOpenReview">📖 ${fn.t("Answer Review", "उत्तर व व्याख्या देखें")}</button>
            <button type="button" class="tt-secondary-btn" id="btnTtNewTest">✨ ${fn.t("New Team Test", "नया टीम टेस्ट")}</button>
          </div>
          ${rs.resultCode ? `<div class="tt-field">
            <label class="tt-label">
              <span>${fn.t("Your Result Code (share with teammates)", "आपका रिज़ल्ट कोड (दोस्तों को भेजें)")}</span>
              <button type="button" class="tt-chip" id="btnTtCopyResult">${m.copiedTag === "result" ? fn.t("Copied ✓", "कॉपी हुआ ✓") : fn.t("Copy", "कॉपी")}</button>
            </label>
            <textarea readonly class="tt-code-textarea" rows="2">${fn.esc(rs.resultCode)}</textarea>
          </div>` : ""}
          ${onlineEntries.length ? `<div class="tt-field">
            <div class="tt-label"><span>${fn.t("Live Room Leaderboard", "लाइव रूम लीडरबोर्ड")} (${onlineEntries.reduce((a, mb) => a + Number(mb.result.score || 0), 0)} ${fn.t("Team Total", "कुल अंक")})</span></div>
            <div class="tt-member-list">
              ${onlineEntries.map((mb) => `<div class="tt-member-row"><span>👤 <strong>${fn.esc(mb.name || "")}</strong></span><strong>${mb.result.score} / ${rs.maxMarks} (${mb.result.correct}✓ ${mb.result.wrong}✗)</strong></div>`).join("")}
            </div>
          </div>` : ""}
          <div class="tt-field">
            <label class="tt-label" for="ttInpOfflineResult"><span>${fn.t("Add Friend's Result Code (R1...)", "दोस्त का रिज़ल्ट कोड जोड़ें (R1...)")}</span></label>
            ${m.offlineResultError ? `<div class="tt-alert is-err">${fn.esc(m.offlineResultError)}</div>` : ""}
            <div class="tt-join-row">
              <input type="text" class="tt-input" id="ttInpOfflineResult" value="${fn.escAttr(m.offlineResultInput || "")}" placeholder="R1...">
              <button type="button" class="tt-secondary-btn" id="btnTtAddOfflineResult">${fn.t("Add", "जोड़ें")}</button>
            </div>
            ${offlineList.length ? `<div class="tt-member-list" style="margin-top:6px;">
              ${offlineList.map((r) => `<div class="tt-member-row"><span>👤 <strong>${fn.esc(r.n || "Player")}</strong></span><strong>${r.s}${r.mx ? ` / ${r.mx}` : ""} (${r.c}✓ ${r.w}✗)</strong></div>`).join("")}
              <div class="tt-summary-strip">${fn.t("Added Players Total", "कुल टीम स्कोर")}: ${offTotal}</div>
            </div>` : ""}
          </div>
        `;
      } else if (step === "review") {
        const useEn = state.studyMedium === "en";
        const labels = ["A", "B", "C", "D"];
        bodyHtml = (m.pool || []).map((item, idx) => {
          const raw = item.raw || {};
          const qText = fn.mcqQuestionText(raw, useEn);
          const optsList = fn.mcqOptionsList(raw, useEn);
          const expText = fn.mcqExplanationText(raw, useEn);
          const correctIdx = Number(raw.correctIndex !== void 0 ? raw.correctIndex : 0);
          const chosen = m.answers[idx];
          const hasChosen = chosen !== void 0 && chosen !== null;
          const isOk = hasChosen && Number(chosen) === correctIdx;
          return `<div class="tt-q-card">
            <div class="tt-q-meta">
              <span>Q${idx + 1}</span>
              ${item.chapterLabel ? `<span>· ${fn.esc(item.chapterLabel)}</span>` : ""}
              <span style="color:${isOk ? "var(--ok)" : hasChosen ? "var(--danger)" : "var(--muted)"};">${isOk ? fn.t("✓ Correct", "✓ सही") : hasChosen ? fn.t("✗ Wrong", "✗ गलत") : fn.t("• Skipped", "• छोड़ा")}</span>
            </div>
            <p class="tt-q-text">${fn.escMath(qText)}</p>
            <div class="tt-opts">
              ${optsList.map((op, oIdx) => {
                const cls = oIdx === correctIdx ? "is-correct" : hasChosen && Number(chosen) === oIdx ? "is-wrong" : "";
                return `<div class="tt-opt-btn ${cls}" style="cursor:default;"><strong>${labels[oIdx] || oIdx + 1}.</strong> ${fn.escMath(op)}</div>`;
              }).join("")}
            </div>
            ${expText ? `<div style="font-size:12px;color:var(--muted);line-height:1.45;padding-top:4px;border-top:1px dashed var(--border);"><strong>${fn.t("Explanation", "व्याख्या")}:</strong> ${fn.escMath(expText)}</div>` : ""}
          </div>`;
        }).join("");
      }
      return `
        <div class="tt-modal-backdrop" id="ttModalBackdrop" role="dialog" aria-modal="true" aria-label="${fn.escAttr(titleText)}">
          <div class="tt-modal-card" id="ttModalCard">
            <header class="tt-modal-head">
              <div class="tt-modal-head-left">
                ${showBack ? `<button type="button" class="tt-icon-btn" id="btnTtModalBack" aria-label="${fn.t("Back", "वापस")}">←</button>` : ""}
                <div class="tt-modal-title-wrap">
                  <div class="tt-modal-title">${fn.esc(titleText)}</div>
                  <div class="tt-modal-sub">${fn.esc(subText)}</div>
                </div>
              </div>
              <button type="button" class="tt-icon-btn" id="btnTtModalClose" aria-label="${fn.t("Close", "बंद करें")}">✕</button>
            </header>
            <div class="tt-modal-body">${bodyHtml}</div>
          </div>
        </div>
      `;
    }
    const api = {
      stopTeamTestTimers,
      getTeamMyUid,
      getTeamMyName,
      getTeamMyClassDigits,
      getTeamDesignerSubjects,
      ensureTeamDesignerSubjectValid,
      getTeamDesignerChapters,
      getResolvedTeamDesignerMarking,
      getResolvedTeamDesignerCount,
      getResolvedTeamDesignerDurationMin,
      encodeTeamDesignerSubjectId,
      loadTeamBankFallback,
      teamCopyTextWithFeedback,
      openTeamTestModal,
      closeTeamTestModal,
      submitTeamModalMock,
      startTeamModalMockLocal,
      startTeamModalPolling,
      renderTeamTestModalHtml
    };
    ctx.registerFn(api);
    return api;
  }
