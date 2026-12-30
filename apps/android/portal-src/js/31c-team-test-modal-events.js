  function createTeamTestModalEvents(ctx) {
    const { shared, state, fn } = ctx;
    const {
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
      startTeamModalPolling
    } = fn;
    const {
      makeTeamShortCode: _sharedMakeTeamShortCode,
      encodeTeamCode: _sharedEncodeTeamCode,
      decodeTeamCode: _sharedDecodeTeamCode,
      decodeTeamResultCode: _sharedDecodeTeamResultCode,
      buildTeamPool: _sharedBuildTeamPool
    } = shared;
    function bindTeamTestModalEvents(host) {
      const m = state.teamTestModal;
      if (!m || !m.open) return;
      const backdrop = document.getElementById("ttModalBackdrop");
      if (backdrop) {
        backdrop.onclick = function(ev) {
          if (ev.target === backdrop) closeTeamTestModal(false);
        };
      }
      const closeBtn = document.getElementById("btnTtModalClose");
      if (closeBtn) closeBtn.onclick = function() {
        closeTeamTestModal(false);
      };
      const backBtn = document.getElementById("btnTtModalBack");
      if (backBtn) {
        backBtn.onclick = function() {
          if (m.step === "create" || m.step === "join") {
            m.step = "choose";
            m.error = "";
          } else if (m.step === "lobby") {
            stopTeamTestTimers();
            m.step = "choose";
            m.ctx = null;
            m.error = "";
          } else if (m.step === "review") {
            m.step = "result";
          }
          fn.renderPortalFeatureOverlays();
        };
      }
      const elChooseCreate = document.getElementById("btnTtChooseCreate");
      if (elChooseCreate) {
        elChooseCreate.onclick = function() {
          m.step = "create";
          m.error = "";
          ensureTeamDesignerSubjectValid();
          fn.renderPortalFeatureOverlays();
        };
      }
      const elChooseJoin = document.getElementById("btnTtChooseJoin");
      if (elChooseJoin) {
        elChooseJoin.onclick = function() {
          m.step = "join";
          m.error = "";
          fn.renderPortalFeatureOverlays();
        };
      }
      const inpTitle = document.getElementById("ttInpTitle");
      if (inpTitle) {
        inpTitle.oninput = function() {
          m.draft.title = String(this.value || "");
        };
      }
      const selExam = document.getElementById("ttSelExam");
      if (selExam) {
        selExam.onchange = function() {
          m.draft.exam = this.value;
          m.draft.chapterIds = [];
          m.draft.subjectScopeMode = "all";
          ensureTeamDesignerSubjectValid();
          fn.renderPortalFeatureOverlays();
        };
      }
      const selClass = document.getElementById("ttSelClass");
      if (selClass) {
        selClass.onchange = function() {
          m.draft.classLevel = String(this.value || "12");
          m.draft.chapterIds = [];
          ensureTeamDesignerSubjectValid();
          fn.renderPortalFeatureOverlays();
        };
      }
      const selSubject = document.getElementById("ttSelSubject");
      if (selSubject) {
        selSubject.onchange = function() {
          m.draft.subjectValue = this.value;
          m.draft.chapterIds = [];
          if (this.value === "ALL") m.draft.subjectScopeMode = "all";
          fn.renderPortalFeatureOverlays();
        };
      }
      host.querySelectorAll("[data-tt-scope]").forEach((btn) => {
        btn.onclick = function() {
          m.draft.subjectScopeMode = this.getAttribute("data-tt-scope") || "all";
          fn.renderPortalFeatureOverlays();
        };
      });
      host.querySelectorAll("[data-tt-ch-key]").forEach((cb) => {
        cb.onchange = function() {
          const k = this.getAttribute("data-tt-ch-key") || "";
          const set = new Set((m.draft.chapterIds || []).map(String));
          if (this.checked) set.add(k);
          else set.delete(k);
          m.draft.chapterIds = Array.from(set);
          fn.renderPortalFeatureOverlays();
        };
      });
      const btnChAll = document.getElementById("btnTtChAll");
      if (btnChAll) {
        btnChAll.onclick = function() {
          m.draft.chapterIds = getTeamDesignerChapters(m.draft.exam, m.draft.subjectValue).map((c) => c.key);
          fn.renderPortalFeatureOverlays();
        };
      }
      const btnChClear = document.getElementById("btnTtChClear");
      if (btnChClear) {
        btnChClear.onclick = function() {
          m.draft.chapterIds = [];
          fn.renderPortalFeatureOverlays();
        };
      }
      host.querySelectorAll("[data-tt-level]").forEach((btn) => {
        btn.onclick = function() {
          m.draft.level = this.getAttribute("data-tt-level") || "all";
          fn.renderPortalFeatureOverlays();
        };
      });
      const selCount = document.getElementById("ttSelCount");
      if (selCount) {
        selCount.onchange = function() {
          m.draft.countMode = this.value || "30";
          fn.renderPortalFeatureOverlays();
        };
      }
      const selDuration = document.getElementById("ttSelDuration");
      if (selDuration) {
        selDuration.onchange = function() {
          m.draft.durationMin = this.value || "auto";
          fn.renderPortalFeatureOverlays();
        };
      }
      const selMarking = document.getElementById("ttSelMarking");
      if (selMarking) {
        selMarking.onchange = function() {
          m.draft.marking = this.value || "auto";
          fn.renderPortalFeatureOverlays();
        };
      }
      const selSize = document.getElementById("ttSelSize");
      if (selSize) {
        selSize.onchange = function() {
          m.draft.teamSize = Number(this.value || 4);
          fn.renderPortalFeatureOverlays();
        };
      }
      const btnCreate = document.getElementById("btnTtCreateSubmit");
      if (btnCreate) {
        btnCreate.onclick = function() {
          if (m.busy) return;
          void (async () => {
            m.busy = true;
            m.error = "";
            fn.renderPortalFeatureOverlays();
            try {
              const d = m.draft;
              const subOpts = getTeamDesignerSubjects(d.exam, d.classLevel);
              const pickedSub = subOpts.find((o) => o.value === d.subjectValue);
              const baseSubName = d.exam === "NEET" || d.exam === "JEE" ? d.subjectValue : pickedSub && pickedSub.plainName ? pickedSub.plainName : d.subjectValue;
              const cleanTitle = String(d.title || "").trim().replace(/\s+/g, " ");
              const fullSubjStr = cleanTitle ? `${baseSubName} · ${cleanTitle}`.slice(0, 62) : String(baseSubName || "").slice(0, 62);
              const resolvedCount = getResolvedTeamDesignerCount(d);
              const resolvedDurSec = Math.max(60, Math.min(86400, getResolvedTeamDesignerDurationMin(d) * 60));
              const resolvedMarking = getResolvedTeamDesignerMarking(d);
              const rawCountMode = String(d.countMode || "30");
              const encodedCountMode = resolvedMarking === "plus1" && (d.exam === "NEET" || d.exam === "JEE") || resolvedMarking === "plus4_minus1" && d.exam !== "NEET" && d.exam !== "JEE" || d.marking !== "auto" ? `${rawCountMode}|${resolvedMarking === "plus4_minus1" ? "m4" : "m1"}`.slice(0, 16) : rawCountMode.slice(0, 16);
              const subjectIdTok = encodeTeamDesignerSubjectId(d);
              const seed = Math.floor(Math.random() * 4294967295);
              const config = {
                v: 1,
                exam: d.exam,
                classLevel: String(d.classLevel || "12"),
                subject: fullSubjStr,
                level: d.level || "all",
                count: resolvedCount,
                countMode: encodedCountMode,
                durationSec: resolvedDurSec,
                seed,
                maxMembers: Math.max(2, Math.min(50, Number(d.teamSize || 4))),
                hostName: getTeamMyName()
              };
              if (subjectIdTok) config.subjectId = subjectIdTok;
              const code = _sharedMakeTeamShortCode ? _sharedMakeTeamShortCode(d.exam, d.classLevel) : `12N-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
              const myUid = getTeamMyUid();
              const room = Object.assign({}, config, {
                code,
                hostUid: myUid,
                status: "lobby",
                createdAt: Date.now(),
                expiresAt: Date.now() + 24 * 3600 * 1e3,
                members: { [myUid]: { name: getTeamMyName(), classLevel: getTeamMyClassDigits() || String(d.classLevel || "12"), joinedAt: Date.now() } }
              });
              let online = false;
              if (fn.portalTeamTransport && navigator.onLine !== false) {
                try {
                  online = await Promise.race([
                    fn.portalTeamTransport.createRoom(room),
                    new Promise((resolve) => setTimeout(() => resolve(false), 2500))
                  ]);
                } catch (_e) {
                  online = false;
                }
              }
              state.teamTestModal.ctx = { config: room, code, mode: online ? "online" : "offline", isHost: true };
              state.teamTestModal.busy = false;
              state.teamTestModal.step = "lobby";
              state.teamTestModal.copiedTag = "";
              state.teamTestModal.lastPollKey = "";
              fn.renderPortalFeatureOverlays();
              if (online) startTeamModalPolling();
            } catch (_e) {
              if (state.teamTestModal) {
                state.teamTestModal.busy = false;
                state.teamTestModal.error = fn.t("Failed to create room. Try again.", "टेस्ट बनाने में समस्या आई। फिर कोशिश करें।");
                fn.renderPortalFeatureOverlays();
              }
            }
          })();
        };
      }
      const inpJoin = document.getElementById("ttInpJoinCode");
      if (inpJoin) {
        inpJoin.oninput = function() {
          m.joinCode = String(this.value || "");
        };
      }
      const btnJoin = document.getElementById("btnTtJoinSubmit");
      if (btnJoin) {
        btnJoin.onclick = function() {
          if (m.busy) return;
          const raw = String(m.joinCode || "").trim();
          if (!raw) {
            m.error = fn.t("Enter a room code or offline T1 code.", "रूम कोड या ऑफ़लाइन T1 कोड डालें।");
            fn.renderPortalFeatureOverlays();
            return;
          }
          const myCls = getTeamMyClassDigits();
          const classMismatch = (cfgClass) => {
            const digits = String(cfgClass || "").replace(/[^0-9]/g, "");
            return !!(myCls && digits && digits !== myCls);
          };
          if (raw.toUpperCase().startsWith("T1.")) {
            const cfg = _sharedDecodeTeamCode ? _sharedDecodeTeamCode(raw) : null;
            if (!cfg) {
              m.error = fn.t("Invalid offline code. Copy the full T1 code carefully.", "गलत ऑफ़लाइन कोड। पूरा T1 कोड ध्यान से कॉपी करें।");
              fn.renderPortalFeatureOverlays();
              return;
            }
            if (classMismatch(cfg.classLevel)) {
              m.error = fn.t(`This test is for Class ${cfg.classLevel}, your profile class is different.`, `यह टेस्ट कक्षा ${cfg.classLevel} के लिए है, आपकी प्रोफ़ाइल कक्षा अलग है।`);
              fn.renderPortalFeatureOverlays();
              return;
            }
            m.error = "";
            m.ctx = { config: cfg, code: "offline", mode: "offline", isHost: false };
            m.ctx.config.members = { [getTeamMyUid()]: { name: getTeamMyName(), classLevel: myCls, joinedAt: Date.now() } };
            m.step = "lobby";
            fn.renderPortalFeatureOverlays();
            return;
          }
          const code = raw.toUpperCase().replace(/\s+/g, "");
          if (!fn.portalTeamTransport || navigator.onLine === false) {
            m.error = fn.t("Short room codes need internet. Turn on net or ask host for T1 offline code.", "छोटे कोड के लिए इंटरनेट चाहिए। नेट चालू करें या होस्ट से T1 ऑफ़लाइन कोड लें।");
            fn.renderPortalFeatureOverlays();
            return;
          }
          void (async () => {
            m.busy = true;
            m.error = "";
            fn.renderPortalFeatureOverlays();
            try {
              const room = await fn.portalTeamTransport.fetchRoom(code).catch(() => null);
              if (!state.teamTestModal || !state.teamTestModal.open) return;
              state.teamTestModal.busy = false;
              if (!room) {
                state.teamTestModal.error = fn.t("Room not found. Check code and try again.", "रूम नहीं मिला। कोड जाँचकर फिर कोशिश करें।");
                fn.renderPortalFeatureOverlays();
                return;
              }
              if (Date.now() > (room.expiresAt || 0)) {
                state.teamTestModal.error = fn.t("This room code has expired (24h limit).", "यह रूम कोड समाप्त हो गया है (24 घंटे वैधता)।");
                fn.renderPortalFeatureOverlays();
                return;
              }
              if (room.status !== "lobby") {
                state.teamTestModal.error = fn.t("This test has already started or finished.", "यह टेस्ट शुरू या समाप्त हो चुका है।");
                fn.renderPortalFeatureOverlays();
                return;
              }
              if (classMismatch(room.classLevel)) {
                state.teamTestModal.error = fn.t(`This room is for Class ${room.classLevel}, your profile class is different.`, `यह रूम कक्षा ${room.classLevel} के लिए है, आपकी प्रोफ़ाइल कक्षा अलग है।`);
                fn.renderPortalFeatureOverlays();
                return;
              }
              const uid = getTeamMyUid();
              const memberCount = Object.keys(room.members || {}).length;
              if (!(room.members && room.members[uid]) && memberCount >= (room.maxMembers || 4)) {
                state.teamTestModal.error = fn.t("Room is full.", "रूम भर चुका है।");
                fn.renderPortalFeatureOverlays();
                return;
              }
              if (!(room.members && room.members[uid])) {
                const updatedMembers = Object.assign({}, room.members || {}, { [uid]: { name: getTeamMyName(), classLevel: myCls, joinedAt: Date.now() } });
                room.members = updatedMembers;
                await fn.portalTeamTransport.updateRoom(code, { members: updatedMembers });
              }
              state.teamTestModal.ctx = { config: room, code, mode: "online", isHost: false };
              state.teamTestModal.step = "lobby";
              state.teamTestModal.lastPollKey = "";
              fn.renderPortalFeatureOverlays();
              startTeamModalPolling();
            } catch (_e) {
              if (state.teamTestModal) {
                state.teamTestModal.busy = false;
                state.teamTestModal.error = fn.t("Could not join room. Check connection.", "रूम में जुड़ नहीं सके। नेटवर्क जाँचें।");
                fn.renderPortalFeatureOverlays();
              }
            }
          })();
        };
      }
      const btnCopyShort = document.getElementById("btnTtCopyShortCode");
      if (btnCopyShort && m.ctx) {
        btnCopyShort.onclick = function() {
          teamCopyTextWithFeedback(m.ctx.code, "short");
        };
      }
      const btnCopyLong = document.getElementById("btnTtCopyLongCode");
      if (btnCopyLong && m.ctx) {
        btnCopyLong.onclick = function() {
          const longCode = _sharedEncodeTeamCode ? _sharedEncodeTeamCode(m.ctx.config || {}) : "";
          teamCopyTextWithFeedback(longCode, "long");
        };
      }
      const launchLocalPoolAndStart = async function() {
        if (!m.ctx || m.busy) return;
        m.busy = true;
        m.error = "";
        fn.renderPortalFeatureOverlays();
        try {
          const pool = _sharedBuildTeamPool ? await _sharedBuildTeamPool(m.ctx.config, loadTeamBankFallback) : [];
          if (!state.teamTestModal || !state.teamTestModal.open) return;
          state.teamTestModal.busy = false;
          if (!pool || !pool.length) {
            state.teamTestModal.error = fn.t("No questions found for this configuration. Try changing subject or level.", "इस सेटिंग के लिए प्रश्न नहीं मिले। विषय या स्तर बदलकर देखें।");
            fn.renderPortalFeatureOverlays();
            return;
          }
          state.teamTestModal.pool = pool;
          startTeamModalMockLocal(m.ctx.config.durationSec || 1800);
        } catch (_e) {
          if (state.teamTestModal) {
            state.teamTestModal.busy = false;
            state.teamTestModal.error = fn.t("Could not load questions.", "प्रश्न लोड नहीं हो सके।");
            fn.renderPortalFeatureOverlays();
          }
        }
      };
      const btnHostStart = document.getElementById("btnTtHostStart");
      if (btnHostStart && m.ctx && fn.portalTeamTransport) {
        btnHostStart.onclick = function() {
          if (m.busy) return;
          void (async () => {
            m.busy = true;
            m.error = "";
            fn.renderPortalFeatureOverlays();
            const ok = await fn.portalTeamTransport.updateRoom(m.ctx.code, { status: "live", startAt: Date.now() + 2e3 }).catch(() => false);
            if (!state.teamTestModal || !state.teamTestModal.open) return;
            if (!ok) {
              state.teamTestModal.busy = false;
              state.teamTestModal.error = fn.t("Could not start online. Use Start on My Phone or share Offline Code.", "ऑनलाइन शुरू नहीं हो सका। मेरे फोन पर शुरू करें या ऑफ़लाइन कोड भेजें।");
              fn.renderPortalFeatureOverlays();
              return;
            }
            m.ctx.config.status = "live";
            state.teamTestModal.busy = false;
            await launchLocalPoolAndStart();
          })();
        };
      }
      const btnLocalStart = document.getElementById("btnTtLocalStart");
      if (btnLocalStart) {
        btnLocalStart.onclick = function() {
          void launchLocalPoolAndStart();
        };
      }
      const btnHostEnd = document.getElementById("btnTtHostEnd");
      if (btnHostEnd && m.ctx && m.ctx.mode === "online" && fn.portalTeamTransport) {
        btnHostEnd.onclick = function() {
          stopTeamTestTimers();
          void fn.portalTeamTransport.updateRoom(m.ctx.code, { status: "finished" });
          m.step = "choose";
          m.ctx = null;
          fn.renderPortalFeatureOverlays();
        };
      }
      host.querySelectorAll("[data-tt-pal]").forEach((btn) => {
        btn.onclick = function() {
          const i = Number(this.getAttribute("data-tt-pal") || 0);
          if (m.qShownAt) m.qTimes[m.currentIdx] = (m.qTimes[m.currentIdx] || 0) + Math.max(0, (Date.now() - m.qShownAt) / 1e3);
          m.currentIdx = i;
          m.qShownAt = Date.now();
          fn.renderPortalFeatureOverlays();
        };
      });
      host.querySelectorAll("[data-tt-opt]").forEach((btn) => {
        btn.onclick = function() {
          if (m.submitted) return;
          const idx = Number(this.getAttribute("data-tt-opt") || 0);
          if (m.qShownAt) {
            m.qTimes[m.currentIdx] = (m.qTimes[m.currentIdx] || 0) + Math.max(0, (Date.now() - m.qShownAt) / 1e3);
            m.qShownAt = Date.now();
          }
          m.answers[m.currentIdx] = idx;
          fn.renderPortalFeatureOverlays();
        };
      });
      const btnPrev = document.getElementById("btnTtPrev");
      if (btnPrev) {
        btnPrev.onclick = function() {
          if (m.currentIdx > 0) {
            if (m.qShownAt) m.qTimes[m.currentIdx] = (m.qTimes[m.currentIdx] || 0) + Math.max(0, (Date.now() - m.qShownAt) / 1e3);
            m.currentIdx -= 1;
            m.qShownAt = Date.now();
            fn.renderPortalFeatureOverlays();
          }
        };
      }
      const btnNext = document.getElementById("btnTtNext");
      if (btnNext) {
        btnNext.onclick = function() {
          if (m.currentIdx < (m.pool || []).length - 1) {
            if (m.qShownAt) m.qTimes[m.currentIdx] = (m.qTimes[m.currentIdx] || 0) + Math.max(0, (Date.now() - m.qShownAt) / 1e3);
            m.currentIdx += 1;
            m.qShownAt = Date.now();
            fn.renderPortalFeatureOverlays();
          }
        };
      }
      const btnClearChoice = document.getElementById("btnTtClearChoice");
      if (btnClearChoice) {
        btnClearChoice.onclick = function() {
          delete m.answers[m.currentIdx];
          fn.renderPortalFeatureOverlays();
        };
      }
      const btnSubmitMock = document.getElementById("btnTtSubmitMock");
      if (btnSubmitMock) {
        btnSubmitMock.onclick = function() {
          void submitTeamModalMock(false);
        };
      }
      const btnLeaveCancel = document.getElementById("btnTtLeaveCancel");
      if (btnLeaveCancel) {
        btnLeaveCancel.onclick = function() {
          m.confirmLeaveLive = false;
          fn.renderPortalFeatureOverlays();
        };
      }
      const btnLeaveConfirm = document.getElementById("btnTtLeaveConfirm");
      if (btnLeaveConfirm) {
        btnLeaveConfirm.onclick = function() {
          closeTeamTestModal(true);
        };
      }
      const btnReview = document.getElementById("btnTtOpenReview");
      if (btnReview) {
        btnReview.onclick = function() {
          m.step = "review";
          fn.renderPortalFeatureOverlays();
        };
      }
      const btnNewTest = document.getElementById("btnTtNewTest");
      if (btnNewTest) {
        btnNewTest.onclick = function() {
          openTeamTestModal();
        };
      }
      const btnCopyResult = document.getElementById("btnTtCopyResult");
      if (btnCopyResult && m.resultSummary) {
        btnCopyResult.onclick = function() {
          teamCopyTextWithFeedback(m.resultSummary.resultCode, "result");
        };
      }
      const inpOffRes = document.getElementById("ttInpOfflineResult");
      if (inpOffRes) {
        inpOffRes.oninput = function() {
          m.offlineResultInput = String(this.value || "");
        };
      }
      const btnAddOffRes = document.getElementById("btnTtAddOfflineResult");
      if (btnAddOffRes) {
        btnAddOffRes.onclick = function() {
          const decoded = _sharedDecodeTeamResultCode ? _sharedDecodeTeamResultCode(m.offlineResultInput || "") : null;
          if (!decoded) {
            m.offlineResultError = fn.t("Invalid R1 result code.", "गलत R1 रिज़ल्ट कोड है।");
            fn.renderPortalFeatureOverlays();
            return;
          }
          m.offlineResultError = "";
          m.offlineResults = (m.offlineResults || []).concat([decoded]).slice(-20);
          m.offlineResultInput = "";
          fn.renderPortalFeatureOverlays();
        };
      }
    }
    const api = {
      bindTeamTestModalEvents
    };
    ctx.registerFn(api);
    return api;
  }
