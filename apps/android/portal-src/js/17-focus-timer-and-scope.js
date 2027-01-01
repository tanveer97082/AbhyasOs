  function createFocusTimerAndScope(ctx) {
    const { shared, state, fn } = ctx;
    const {
      matchExactNcertSubTopic: _sharedMatchExactNcertSubTopic,
      getChapterTopicListShared: _sharedGetChapterTopicListShared,
      inferTopicForTextShared: _sharedInferTopicForTextShared
    } = shared;
    const PORTAL_FOCUS_STORAGE_KEY = "bseb_chapter_focus_sessions_v1";
    function loadPortalFocusStore() {
      try {
        const raw = localStorage.getItem(PORTAL_FOCUS_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === "object") {
            return {
              byChapter: parsed.byChapter && typeof parsed.byChapter === "object" ? parsed.byChapter : {},
              history: Array.isArray(parsed.history) ? parsed.history.slice(0, 50) : []
            };
          }
        }
      } catch {
      }
      return { byChapter: {}, history: [] };
    }
    function savePortalFocusStore() {
      try {
        localStorage.setItem(PORTAL_FOCUS_STORAGE_KEY, JSON.stringify(state.portalFocusStore));
      } catch {
      }
    }
    const portalFocusTimer = {
      logOpen: false,
      subjectId: "",
      chapterId: 1,
      chapterTitle: "",
      durationMin: 25,
      remainingSec: 25 * 60,
      elapsedSec: 0,
      running: false,
      handle: null,
      statusMsg: ""
    };
    function getPortalChapterFocusStat(subjectId, chapterId) {
      const key = `${subjectId}_${chapterId}`;
      const existing = state.portalFocusStore.byChapter[key];
      if (existing) return existing;
      return { totalMinutes: 0, sessionsCount: 0, lastFocusedAt: "" };
    }
    function getPortalTodayFocusMin() {
      const todayPrefix = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
      return state.portalFocusStore.history.filter((h) => h && typeof h.endedAt === "string" && h.endedAt.startsWith(todayPrefix)).reduce((sum, h) => sum + (Number(h.minutes) || 0), 0);
    }
    function formatPortalFocusClock(sec) {
      const s = Math.max(0, Math.floor(sec));
      const m = Math.floor(s / 60);
      const r2 = s % 60;
      return `${String(m).padStart(2, "0")}:${String(r2).padStart(2, "0")}`;
    }
    function playPortalFocusChime() {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const audioCtx = new AudioCtx();
        const now = audioCtx.currentTime;
        [523.25, 659.25, 783.99].forEach((freq, idx) => {
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = "sine";
          osc.frequency.value = freq;
          gain.gain.setValueAtTime(1e-3, now + idx * 0.14);
          gain.gain.exponentialRampToValueAtTime(0.11, now + idx * 0.14 + 0.03);
          gain.gain.exponentialRampToValueAtTime(1e-3, now + idx * 0.14 + 0.34);
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.start(now + idx * 0.14);
          osc.stop(now + idx * 0.14 + 0.36);
        });
      } catch {
      }
    }
    function stopPortalFocusInterval() {
      if (portalFocusTimer.handle !== null) {
        clearInterval(portalFocusTimer.handle);
        portalFocusTimer.handle = null;
      }
      portalFocusTimer.running = false;
      try {
        if (window.AndroidBridge && window.AndroidBridge.setFocusTimerActive) {
          window.AndroidBridge.setFocusTimerActive(false);
        }
      } catch (_e) {
      }
    }
    function updatePortalFocusDomLive() {
      const totalSec = Math.max(60, portalFocusTimer.durationMin * 60);
      const pct = Math.min(100, Math.max(0, Math.round((totalSec - portalFocusTimer.remainingSec) / totalSec * 100)));
      const formatted = formatPortalFocusClock(portalFocusTimer.remainingSec);
      document.querySelectorAll("[data-portal-focus-clock]").forEach((el) => {
        el.textContent = formatted;
        el.classList.toggle("running", portalFocusTimer.running && portalFocusTimer.remainingSec > 60);
        el.classList.toggle("low", portalFocusTimer.running && portalFocusTimer.remainingSec <= 60);
      });
      document.querySelectorAll("[data-portal-focus-progress]").forEach((el) => {
        el.style.width = `${pct}%`;
      });
    }
    function logPortalFocusSession(autoCompleted) {
      const ft = portalFocusTimer;
      const mins = autoCompleted ? ft.durationMin : Math.max(1, Math.round(ft.elapsedSec / 60));
      if (!ft.subjectId || mins <= 0) return;
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const key = `${ft.subjectId}_${ft.chapterId}`;
      const store = state.portalFocusStore;
      const prev = store.byChapter[key] || { totalMinutes: 0, sessionsCount: 0 };
      store.byChapter[key] = {
        totalMinutes: (Number(prev.totalMinutes) || 0) + mins,
        sessionsCount: (Number(prev.sessionsCount) || 0) + 1,
        lastFocusedAt: nowIso
      };
      store.history = [
        {
          id: `pf_${Date.now()}`,
          subjectId: ft.subjectId,
          chapterId: ft.chapterId,
          chapterTitle: ft.chapterTitle || `Ch ${ft.chapterId}`,
          minutes: mins,
          targetMinutes: ft.durationMin,
          completed: !!autoCompleted,
          endedAt: nowIso
        },
        ...store.history
      ].slice(0, 50);
      savePortalFocusStore();
      fn.recordTodayStudyDatePortal();
      fn.syncPortalStudyXp();
      stopPortalFocusInterval();
      ft.remainingSec = ft.durationMin * 60;
      ft.elapsedSec = 0;
      ft.statusMsg = autoCompleted ? fn.t(`Focus session completed: +${mins} min logged for Ch ${ft.chapterId}`, `फ़ोकस सत्र पूरा: अध्याय ${ft.chapterId} के +${mins} मिनट दर्ज`) : fn.t(`Logged ${mins} min focus for Ch ${ft.chapterId}`, `अध्याय ${ft.chapterId} का ${mins} मिनट फ़ोकस दर्ज`);
      if (autoCompleted) playPortalFocusChime();
      fn.renderRevisionView();
    }
    function startPortalFocusCountdown(subjectId, chapterId, chapterTitle) {
      const ft = portalFocusTimer;
      const switched = ft.subjectId !== subjectId || ft.chapterId !== chapterId;
      if (switched) {
        stopPortalFocusInterval();
        ft.subjectId = subjectId;
        ft.chapterId = chapterId;
        ft.chapterTitle = chapterTitle;
        ft.remainingSec = ft.durationMin * 60;
        ft.elapsedSec = 0;
      } else {
        ft.chapterTitle = chapterTitle;
      }
      if (ft.remainingSec <= 0) {
        ft.remainingSec = ft.durationMin * 60;
        ft.elapsedSec = 0;
      }
      ft.statusMsg = "";
      ft.running = true;
      try {
        if (window.AndroidBridge && window.AndroidBridge.setFocusTimerActive) {
          window.AndroidBridge.setFocusTimerActive(true);
        }
      } catch (_e) {
      }
      if (ft.handle !== null) clearInterval(ft.handle);
      ft.handle = setInterval(function() {
        if (!portalFocusTimer.running) return;
        portalFocusTimer.remainingSec = Math.max(0, portalFocusTimer.remainingSec - 1);
        portalFocusTimer.elapsedSec += 1;
        updatePortalFocusDomLive();
        if (portalFocusTimer.remainingSec <= 0) {
          logPortalFocusSession(true);
        }
      }, 1e3);
      fn.renderRevisionView();
    }
    function renderPortalFocusBarHtml(subjectId, chapterId, chapterTitle) {
      const ft = portalFocusTimer;
      const isSameChapter = ft.subjectId === subjectId && ft.chapterId === chapterId;
      const activeDuration = ft.durationMin;
      const displayRemaining = isSameChapter ? ft.remainingSec : activeDuration * 60;
      const totalSec = Math.max(60, activeDuration * 60);
      const pct = isSameChapter ? Math.min(100, Math.max(0, Math.round((totalSec - displayRemaining) / totalSec * 100))) : 0;
      const isRunningHere = isSameChapter && ft.running;
      const hasProgressHere = isSameChapter && ft.elapsedSec >= 10;
      const chStat = getPortalChapterFocusStat(subjectId, chapterId);
      const todayMin = getPortalTodayFocusMin();
      const chHistory = state.portalFocusStore.history.filter((h) => h.subjectId === subjectId && Number(h.chapterId) === Number(chapterId)).slice(0, 6);
      const presets = [15, 25, 45, 60];
      return `
      <div class="focus-session-bar" data-portal-focus-bar="1">
        <div class="focus-top-row">
          <div class="focus-left-meta">
            <div class="focus-title">
              <span>⏱ ${fn.t("Chapter Focus Session", "अध्याय फ़ोकस सत्र")}</span>
              <span style="font-weight:600;color:var(--muted);">· ${fn.esc(chapterTitle)}</span>
            </div>
            <div class="focus-sub-meta">
              ${fn.t("This chapter:", "इस अध्याय में:")} <strong>${chStat.totalMinutes} ${fn.t("min", "मिनट")}</strong> (${chStat.sessionsCount} ${fn.t(chStat.sessionsCount === 1 ? "session" : "sessions", "सत्र")}) · ${fn.t("Today:", "आज:")} <strong>${todayMin} ${fn.t("min", "मिनट")}</strong>
            </div>
          </div>
          <div class="focus-clock-group">
            <div class="focus-clock-readout ${isRunningHere ? displayRemaining <= 60 ? "low" : "running" : ""}" data-portal-focus-clock>${formatPortalFocusClock(displayRemaining)}</div>
            <button type="button" class="btn ${isRunningHere ? "" : "btn-primary"} btn-sm" id="btnPortalFocusStartPause" data-sub="${fn.escAttr(subjectId)}" data-ch="${chapterId}" data-title="${fn.escAttr(chapterTitle)}">
              ${isRunningHere ? `⏸ ${fn.t("Pause", "रोकें")}` : hasProgressHere ? `▶ ${fn.t("Resume", "जारी रखें")}` : `▶ ${fn.t("Start", "शुरू करें")}`}
            </button>
          </div>
        </div>
        <div class="focus-progress-track">
          <div class="focus-progress-fill" data-portal-focus-progress style="width:${pct}%"></div>
        </div>
        ${ft.statusMsg ? `<div class="focus-status-note">✓ ${fn.esc(ft.statusMsg)}</div>` : ""}
        <div class="focus-controls-row">
          <div class="focus-preset-group" role="group" aria-label="${fn.t("Timer duration", "टाइमर अवधि")}">
            ${presets.map((m) => `<button type="button" class="focus-preset-btn ${activeDuration === m ? "active" : ""}" data-portal-focus-preset="${m}" data-sub="${fn.escAttr(subjectId)}" data-ch="${chapterId}" data-title="${fn.escAttr(chapterTitle)}">${m}m</button>`).join("")}
          </div>
          <div class="focus-action-btns">
            ${hasProgressHere ? `<button type="button" class="btn btn-ok btn-sm" id="btnPortalFocusLogNow">✓ ${fn.t("Complete & Log", "सत्र दर्ज करें")}</button>` : ""}
            ${hasProgressHere || isRunningHere ? `<button type="button" class="btn btn-sm" id="btnPortalFocusReset">↺ ${fn.t("Reset", "रीसेट")}</button>` : ""}
            <button type="button" class="btn btn-sm" id="btnPortalFocusToggleLog">${ft.logOpen ? fn.t("Hide Log", "लॉग छुपाएं") : `${fn.t("Session Log", "सत्र लॉग")} (${chStat.sessionsCount})`}</button>
          </div>
        </div>
        ${ft.logOpen ? `
          <div class="focus-log-panel">
            <div class="focus-log-head">
              <span>${fn.t("Recent Sessions · This Chapter", "हाल के सत्र · यह अध्याय")}</span>
              ${chHistory.length > 0 ? `<button type="button" class="btn btn-sm" id="btnPortalFocusClearLog" data-sub="${fn.escAttr(subjectId)}" data-ch="${chapterId}">${fn.t("Clear Chapter Log", "लॉग हटाएं")}</button>` : ""}
            </div>
            ${chHistory.length === 0 ? `<div style="font-size:11.6px;color:var(--muted);">${fn.t("No focus sessions logged for this chapter yet. Start the countdown to record your first revision block.", "इस अध्याय के लिए अभी कोई फ़ोकस सत्र दर्ज नहीं है। पहला रिवीज़न ब्लॉक रिकॉर्ड करने के लिए टाइमर शुरू करें।")}</div>` : `<div class="focus-log-list">
                  ${chHistory.map((entry) => {
        const dt = new Date(entry.endedAt);
        const when = isNaN(dt.getTime()) ? "" : dt.toLocaleString(state.studyMedium !== "en" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
        return `
                      <div class="focus-log-row">
                        <span>${entry.completed ? "✓" : "•"} <strong>${entry.minutes} ${fn.t("min", "मिनट")}</strong> <span style="color:var(--muted);">/ ${entry.targetMinutes}m · ${entry.completed ? fn.t("Completed", "पूर्ण") : fn.t("Logged", "दर्ज")}</span></span>
                        <span style="color:var(--muted);">${fn.esc(when)}</span>
                      </div>
                    `;
      }).join("")}
                </div>`}
          </div>
        ` : ""}
      </div>
    `;
    }
    function bindPortalFocusEvents() {
      const btnStartPause = document.getElementById("btnPortalFocusStartPause");
      if (btnStartPause) {
        btnStartPause.onclick = function() {
          const sub = this.getAttribute("data-sub") || state.qrSubjectId;
          const ch = Number(this.getAttribute("data-ch") || state.qrChapterId || 1);
          const title = this.getAttribute("data-title") || `Ch ${ch}`;
          const isSame = portalFocusTimer.subjectId === sub && portalFocusTimer.chapterId === ch;
          if (isSame && portalFocusTimer.running) {
            stopPortalFocusInterval();
            fn.renderRevisionView();
          } else {
            startPortalFocusCountdown(sub, ch, title);
          }
        };
      }
      document.querySelectorAll("[data-portal-focus-preset]").forEach((btn) => {
        btn.onclick = function() {
          const mins = Number(this.getAttribute("data-portal-focus-preset") || 25);
          const sub = this.getAttribute("data-sub") || state.qrSubjectId;
          const ch = Number(this.getAttribute("data-ch") || state.qrChapterId || 1);
          const title = this.getAttribute("data-title") || `Ch ${ch}`;
          stopPortalFocusInterval();
          portalFocusTimer.subjectId = sub;
          portalFocusTimer.chapterId = ch;
          portalFocusTimer.chapterTitle = title;
          portalFocusTimer.durationMin = mins;
          portalFocusTimer.remainingSec = mins * 60;
          portalFocusTimer.elapsedSec = 0;
          portalFocusTimer.statusMsg = "";
          fn.renderRevisionView();
        };
      });
      const btnReset = document.getElementById("btnPortalFocusReset");
      if (btnReset) {
        btnReset.onclick = function() {
          stopPortalFocusInterval();
          portalFocusTimer.remainingSec = portalFocusTimer.durationMin * 60;
          portalFocusTimer.elapsedSec = 0;
          portalFocusTimer.statusMsg = "";
          fn.renderRevisionView();
        };
      }
      const btnLogNow = document.getElementById("btnPortalFocusLogNow");
      if (btnLogNow) {
        btnLogNow.onclick = function() {
          logPortalFocusSession(false);
        };
      }
      const btnToggleLog = document.getElementById("btnPortalFocusToggleLog");
      if (btnToggleLog) {
        btnToggleLog.onclick = function() {
          portalFocusTimer.logOpen = !portalFocusTimer.logOpen;
          fn.renderRevisionView();
        };
      }
      const btnClearLog = document.getElementById("btnPortalFocusClearLog");
      if (btnClearLog) {
        btnClearLog.onclick = function() {
          const sub = this.getAttribute("data-sub") || state.qrSubjectId;
          const ch = Number(this.getAttribute("data-ch") || state.qrChapterId || 1);
          delete state.portalFocusStore.byChapter[`${sub}_${ch}`];
          state.portalFocusStore.history = state.portalFocusStore.history.filter((h) => !(h.subjectId === sub && Number(h.chapterId) === ch));
          savePortalFocusStore();
          portalFocusTimer.statusMsg = "";
          fn.renderRevisionView();
        };
      }
    }
    function getQrActiveChapterIds(subSummary) {
      const chSums = subSummary && subSummary.chapterSummaries ? subSummary.chapterSummaries : [];
      const validIds = new Set(chSums.map((c) => c.id));
      const chosen = Array.from(state.qrSelectedChapters).filter((id) => validIds.has(id));
      if (chosen.length > 0) return chosen.sort((a, b) => a - b);
      const fallback = validIds.has(state.qrChapterId) ? state.qrChapterId : chSums[0] ? chSums[0].id : 1;
      return [fallback];
    }
    function getQrActiveChapters(subjectId, subSummary) {
      const ids = getQrActiveChapterIds(subSummary);
      const fullSub = fn.getSubjectFull(subjectId, ids);
      const chs = (fullSub.chapters || []).filter((c) => ids.includes(c.id));
      if (chs.length > 0) return chs;
      return (fullSub.chapters || []).slice(0, 1);
    }
    function getChapterNcertTopicsPortal(subjectId, chapterId, chapterObj) {
      if (chapterObj && Array.isArray(chapterObj.ncertTopics) && chapterObj.ncertTopics.length) {
        state.portalChapterTopicsCache.set(subjectId + ":" + chapterId, chapterObj.ncertTopics);
        return chapterObj.ncertTopics;
      }
      const cached = state.portalChapterTopicsCache.get(subjectId + ":" + chapterId);
      if (cached && cached.length) return cached;
      const fromTax = state.portalTopicTaxonomy && state.portalTopicTaxonomy[subjectId] && state.portalTopicTaxonomy[subjectId][String(chapterId)];
      if (Array.isArray(fromTax) && fromTax.length) return fromTax;
      try {
        const chCached = state.subjectChapterCache.get(subjectId + ":" + chapterId);
        if (chCached && Array.isArray(chCached.ncertTopics) && chCached.ncertTopics.length) {
          state.portalChapterTopicsCache.set(subjectId + ":" + chapterId, chCached.ncertTopics);
          return chCached.ncertTopics;
        }
      } catch (e) {
      }
      return [];
    }
    function ensureChapterTopicsLoadedPortal(subjectId, chapterId) {
      const existing = getChapterNcertTopicsPortal(subjectId, chapterId, null);
      if (existing.length) return existing;
      try {
        const full = fn.getSubjectFull(subjectId, [chapterId]);
        const ch = full && full.chapters && full.chapters.find((c) => Number(c.id) === Number(chapterId));
        if (ch) return getChapterNcertTopicsPortal(subjectId, chapterId, ch);
      } catch (e) {
      }
      return [];
    }
    const PORTAL_STOP_WORDS = /* @__PURE__ */ new Set(["the", "and", "for", "with", "from", "into", "that", "this", "their", "about", "between", "based", "basic", "part", "unit", "chapter", "ncert", "bseb", "class", "एवं", "और", "के", "का", "की", "में", "पर", "से", "को", "द्वारा", "एक", "तथा", "व"]);
    function tokenizeTopicPortal(raw) {
      return String(raw || "").toLowerCase().replace(/[()[\]{}.,;:!?—–\-/'"+=<>•·|]/g, " ").split(/\s+/).map((w) => w.trim()).filter((w) => w.length >= 3 && !PORTAL_STOP_WORDS.has(w));
    }
    function buildSelectedTopicBucketsPortal(subjectId, topicIdsSet, subTopicIdsSet) {
      const buckets = /* @__PURE__ */ new Map();
      if ((!topicIdsSet || topicIdsSet.size === 0) && (!subTopicIdsSet || subTopicIdsSet.size === 0)) return buckets;
      const sub = fn.subjectSummaryById(subjectId);
      const chIds = (sub && sub.chapterSummaries || []).map((c) => c.id);
      chIds.forEach((chId) => {
        const topics = getChapterNcertTopicsPortal(subjectId, chId, null);
        const kws = /* @__PURE__ */ new Set();
        const phrases = [];
        const matchedTopicIds = /* @__PURE__ */ new Set();
        const matchedSubTopicIds = /* @__PURE__ */ new Set();
        topics.forEach((t) => {
          const tSel = topicIdsSet && topicIdsSet.has(t.id);
          const subs = Array.isArray(t.subTopics) ? t.subTopics : [];
          const pickedSubs = subs.filter((st) => subTopicIdsSet && subTopicIdsSet.has(st.id));
          if (pickedSubs.length > 0) {
            if (subs.length > 0 && pickedSubs.length === subs.length) matchedTopicIds.add(t.id);
            pickedSubs.forEach((st) => {
              matchedSubTopicIds.add(st.id);
              if (st.titleEn) phrases.push(st.titleEn.toLowerCase());
              if (st.titleHi) phrases.push(st.titleHi.toLowerCase());
              tokenizeTopicPortal(`${st.titleEn || ""} ${st.titleHi || ""}`).forEach((w) => kws.add(w));
            });
            tokenizeTopicPortal(`${t.titleEn || ""} ${t.titleHi || ""}`).forEach((w) => kws.add(w));
          } else if (tSel) {
            matchedTopicIds.add(t.id);
            if (t.titleEn) phrases.push(t.titleEn.toLowerCase());
            if (t.titleHi) phrases.push(t.titleHi.toLowerCase());
            tokenizeTopicPortal(`${t.titleEn || ""} ${t.titleHi || ""}`).forEach((w) => kws.add(w));
            subs.forEach((st) => {
              matchedSubTopicIds.add(st.id);
              tokenizeTopicPortal(`${st.titleEn || ""} ${st.titleHi || ""}`).forEach((w) => kws.add(w));
            });
          }
        });
        if (matchedTopicIds.size > 0 || matchedSubTopicIds.size > 0 || kws.size > 0 || phrases.length > 0) {
          buckets.set(chId, { topicIds: matchedTopicIds, subTopicIds: matchedSubTopicIds, keywords: Array.from(kws), phrases });
        }
      });
      return buckets;
    }
    function scoreTextAgainstTopicBucketsPortal(text, chapterId, buckets, itemTopicId, itemSubTopicId) {
      if (!buckets || buckets.size === 0) return 1;
      const targets = [];
      if (chapterId !== void 0 && chapterId !== null && buckets.has(Number(chapterId))) {
        targets.push(buckets.get(Number(chapterId)));
      } else if (chapterId === void 0 || chapterId === null) {
        buckets.forEach((b) => targets.push(b));
      } else {
        return 1;
      }
      const cleanSubId = String(itemSubTopicId || "").trim();
      const cleanTopId = String(itemTopicId || "").trim();
      if (cleanSubId || cleanTopId) {
        for (let i = 0; i < targets.length; i++) {
          const b = targets[i];
          if (cleanSubId && b.subTopicIds && b.subTopicIds.has(cleanSubId)) return 200;
          if (cleanTopId && b.topicIds && b.topicIds.has(cleanTopId)) return 150;
        }
        if (chapterId !== void 0 && chapterId !== null) return 0;
      }
      const hay = String(text || "").toLowerCase();
      if (!hay) return 0;
      let best = 0;
      targets.forEach((b) => {
        let sc = 0;
        b.phrases.forEach((ph) => {
          if (ph.length >= 4 && hay.includes(ph)) sc += 6;
        });
        b.keywords.forEach((kw) => {
          if (hay.includes(kw)) sc += kw.length >= 6 ? 2 : 1;
        });
        if (sc > best) best = sc;
      });
      return best;
    }
    function filterItemsByTopicScopePortal(items, getText, getChId, subjectId, topicSet, subTopicSet, minFallback) {
      const buckets = buildSelectedTopicBucketsPortal(subjectId, topicSet, subTopicSet);
      if (buckets.size === 0) return items;
      const scored = items.map((item, idx) => ({
        item,
        idx,
        score: scoreTextAgainstTopicBucketsPortal(getText(item), getChId(item), buckets, item && item.topicId, item && item.subTopicId)
      }));
      const matched = scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score || a.idx - b.idx);
      if (matched.length > 0 && matched.length >= (minFallback || 0)) return matched.map((m) => m.item);
      if (matched.length > 0 && minFallback > 0) {
        const rest = scored.filter((s) => s.score === 0).slice(0, Math.max(0, minFallback - matched.length));
        return matched.concat(rest).map((m) => m.item);
      }
      return minFallback > 0 ? items.slice(0, minFallback) : [];
    }
    function prioritizeItemsByTopicScopePortal(items, getText, getChId, subjectId, topicSet, subTopicSet) {
      const buckets = buildSelectedTopicBucketsPortal(subjectId, topicSet, subTopicSet);
      if (buckets.size === 0) return { matched: items, others: [] };
      const matched = [];
      const others = [];
      items.forEach((item) => {
        const sc = scoreTextAgainstTopicBucketsPortal(getText(item), getChId(item), buckets, item && item.topicId, item && item.subTopicId);
        if (sc > 0) matched.push({ item, sc });
        else others.push(item);
      });
      matched.sort((a, b) => b.sc - a.sc);
      return { matched: matched.map((m) => m.item), others };
    }
    function expandHierarchyDraftPortal(subjectId, chIds, tIds, stIds) {
      const chSet = new Set(Array.from(chIds || []).map(Number).filter((n2) => n2 > 0));
      const tSet = new Set(Array.from(tIds || []));
      const sSet = new Set(Array.from(stIds || []));
      const sub = fn.subjectSummaryById(subjectId);
      const allCids = (sub && sub.chapterSummaries || []).map((c) => c.id);
      chSet.forEach((cid) => {
        if (!allCids.includes(cid)) allCids.push(cid);
      });
      allCids.forEach((cid) => {
        const chTopics = getChapterNcertTopicsPortal(subjectId, cid, null);
        const hasExplicitChild = chTopics.some((tp) => tSet.has(tp.id) || (tp.subTopics || []).some((st) => sSet.has(st.id)));
        if (hasExplicitChild) {
          chSet.add(cid);
          chTopics.forEach((tp) => {
            const subs = tp.subTopics || [];
            if (subs.length > 0) {
              const picked = subs.filter((st) => sSet.has(st.id)).length;
              if (tSet.has(tp.id) && picked === 0) subs.forEach((st) => sSet.add(st.id));
              else if (picked === subs.length) tSet.add(tp.id);
              else if (picked > 0) tSet.delete(tp.id);
            }
          });
        } else if (chSet.has(cid)) {
          chTopics.forEach((tp) => {
            tSet.add(tp.id);
            (tp.subTopics || []).forEach((st) => sSet.add(st.id));
          });
        }
      });
      return { chSet, tSet, sSet };
    }
    function computeTreeSelectionStatesPortal(subjectId, units, chIds, tIds, stIds) {
      const chSet = new Set(Array.from(chIds || []).map(Number));
      const tSet = new Set(Array.from(tIds || []));
      const sSet = new Set(Array.from(stIds || []));
      const unitStates = /* @__PURE__ */ new Map();
      const chapterStates = /* @__PURE__ */ new Map();
      const topicStates = /* @__PURE__ */ new Map();
      const allCids = /* @__PURE__ */ new Set();
      (units || []).forEach((u) => (u.chapterIds || []).forEach((cid) => allCids.add(cid)));
      chSet.forEach((cid) => allCids.add(cid));
      allCids.forEach((cid) => {
        const chTopics = getChapterNcertTopicsPortal(subjectId, cid, null);
        if (chTopics.length === 0) {
          const on = chSet.has(cid);
          chapterStates.set(cid, { checked: on, indeterminate: false, selectedCount: on ? 1 : 0, totalCount: 1 });
          return;
        }
        const hasExplicit = chTopics.some((tp) => tSet.has(tp.id) || (tp.subTopics || []).some((st) => sSet.has(st.id)));
        const fullFallback = chSet.has(cid) && !hasExplicit;
        let selLeaves = 0, totalLeaves = 0;
        chTopics.forEach((tp) => {
          const subs = tp.subTopics || [];
          if (subs.length > 0) {
            const picked = fullFallback ? subs.length : subs.filter((st) => sSet.has(st.id) || tSet.has(tp.id) && !subs.some((x) => sSet.has(x.id))).length;
            topicStates.set(tp.id, { checked: picked === subs.length, indeterminate: picked > 0 && picked < subs.length, selectedCount: picked, totalCount: subs.length });
            selLeaves += picked;
            totalLeaves += subs.length;
          } else {
            const on = fullFallback || tSet.has(tp.id);
            topicStates.set(tp.id, { checked: on, indeterminate: false, selectedCount: on ? 1 : 0, totalCount: 1 });
            selLeaves += on ? 1 : 0;
            totalLeaves += 1;
          }
        });
        chapterStates.set(cid, {
          checked: totalLeaves > 0 && selLeaves === totalLeaves,
          indeterminate: selLeaves > 0 && selLeaves < totalLeaves,
          selectedCount: selLeaves,
          totalCount: totalLeaves
        });
      });
      (units || []).forEach((u) => {
        const cids = u.chapterIds || [];
        let fullCnt = 0, anyActive = false;
        cids.forEach((cid) => {
          const cs = chapterStates.get(cid);
          if (cs && cs.checked) {
            fullCnt++;
            anyActive = true;
          } else if (cs && cs.indeterminate) {
            anyActive = true;
          }
        });
        const checked = cids.length > 0 && fullCnt === cids.length;
        unitStates.set(u.id, { checked, indeterminate: anyActive && !checked, selectedCount: fullCnt, totalCount: cids.length });
      });
      return { units: unitStates, chapters: chapterStates, topics: topicStates };
    }
    function toggleHierarchyNodePortal(subjectId, units, chSetIn, tSetIn, sSetIn, action) {
      const exp = expandHierarchyDraftPortal(subjectId, chSetIn, tSetIn, sSetIn);
      const { chSet, tSet, sSet } = exp;
      const setChapterAll = (cid, on) => {
        const chTopics = getChapterNcertTopicsPortal(subjectId, cid, null);
        if (on) {
          chSet.add(cid);
          chTopics.forEach((tp) => {
            tSet.add(tp.id);
            (tp.subTopics || []).forEach((st) => sSet.add(st.id));
          });
        } else {
          chSet.delete(cid);
          chTopics.forEach((tp) => {
            tSet.delete(tp.id);
            (tp.subTopics || []).forEach((st) => sSet.delete(st.id));
          });
        }
      };
      const syncChapterParent = (cid) => {
        const chTopics = getChapterNcertTopicsPortal(subjectId, cid, null);
        const anySel = chTopics.some((tp) => tSet.has(tp.id) || (tp.subTopics || []).some((st) => sSet.has(st.id)));
        if (anySel) chSet.add(cid);
        else chSet.delete(cid);
      };
      if (action.kind === "unit") {
        const u = (units || []).find((x) => x.id === action.unitId);
        if (u) (u.chapterIds || []).forEach((cid) => setChapterAll(cid, action.checked));
      } else if (action.kind === "chapter") {
        setChapterAll(action.chapterId, action.checked);
      } else if (action.kind === "topic") {
        const chTopics = ensureChapterTopicsLoadedPortal(subjectId, action.chapterId);
        const tp = chTopics.find((x) => x.id === action.topicId);
        if (action.checked) {
          tSet.add(action.topicId);
          if (tp && Array.isArray(tp.subTopics)) tp.subTopics.forEach((st) => sSet.add(st.id));
        } else {
          tSet.delete(action.topicId);
          if (tp && Array.isArray(tp.subTopics)) tp.subTopics.forEach((st) => sSet.delete(st.id));
        }
        syncChapterParent(action.chapterId);
      } else if (action.kind === "subtopic") {
        const chTopics = ensureChapterTopicsLoadedPortal(subjectId, action.chapterId);
        const tp = chTopics.find((x) => x.id === action.topicId);
        const subs = tp && Array.isArray(tp.subTopics) ? tp.subTopics : [];
        if (action.checked) {
          sSet.add(action.subTopicId);
          if (subs.length > 0 && subs.every((st) => sSet.has(st.id))) tSet.add(action.topicId);
        } else {
          sSet.delete(action.subTopicId);
          tSet.delete(action.topicId);
        }
        syncChapterParent(action.chapterId);
      }
      return { chSet, tSet, sSet };
    }
    function compactHierarchyForApplyPortal(subjectId, chSetIn, tSetIn, sSetIn) {
      const exp = expandHierarchyDraftPortal(subjectId, chSetIn, tSetIn, sSetIn);
      const outT = /* @__PURE__ */ new Set();
      const outS = /* @__PURE__ */ new Set();
      exp.chSet.forEach((cid) => {
        const chTopics = getChapterNcertTopicsPortal(subjectId, cid, null);
        if (chTopics.length === 0) return;
        let sel = 0, tot = 0;
        chTopics.forEach((tp) => {
          const subs = tp.subTopics || [];
          if (subs.length > 0) {
            tot += subs.length;
            sel += subs.filter((st) => exp.sSet.has(st.id)).length;
          } else {
            tot += 1;
            sel += exp.tSet.has(tp.id) ? 1 : 0;
          }
        });
        if (sel > 0 && sel < tot) {
          chTopics.forEach((tp) => {
            const subs = tp.subTopics || [];
            if (subs.length > 0) {
              const picked = subs.filter((st) => exp.sSet.has(st.id));
              if (picked.length === subs.length) {
                outT.add(tp.id);
                picked.forEach((st) => outS.add(st.id));
              } else picked.forEach((st) => outS.add(st.id));
            } else if (exp.tSet.has(tp.id)) {
              outT.add(tp.id);
            }
          });
        }
      });
      return {
        chapters: Array.from(exp.chSet).sort((a, b) => a - b),
        topics: outT,
        subTopics: outS
      };
    }
    function getSelectedTopicBadgesPortal(subjectId, topicSet, subTopicSet, useEn) {
      if ((!topicSet || topicSet.size === 0) && (!subTopicSet || subTopicSet.size === 0)) return [];
      const sub = fn.subjectSummaryById(subjectId);
      const badges = [];
      (sub && sub.chapterSummaries || []).forEach((c) => {
        const topics = getChapterNcertTopicsPortal(subjectId, c.id, null);
        topics.forEach((tp) => {
          const subs = Array.isArray(tp.subTopics) ? tp.subTopics : [];
          const pickedSubs = subs.filter((st) => subTopicSet && subTopicSet.has(st.id));
          if (pickedSubs.length > 0 && pickedSubs.length < subs.length) {
            pickedSubs.forEach((st) => badges.push({ id: st.id, code: st.code, chapterId: c.id, label: `${st.code} ${useEn ? st.titleEn : st.titleHi || st.titleEn}` }));
          } else if (topicSet && topicSet.has(tp.id) || subs.length > 0 && pickedSubs.length === subs.length) {
            badges.push({ id: tp.id, code: tp.code, chapterId: c.id, label: `${tp.code} ${useEn ? tp.titleEn : tp.titleHi || tp.titleEn}` });
          }
        });
      });
      return badges;
    }
    function resolveQuestionSubTopicPortal(subjectId, chapterId, questionText, useEn) {
      const cid = chapterId || 1;
      const subObj = fn.subjectSummaryById(subjectId);
      const chSum = subObj && Array.isArray(subObj.chapterSummaries) ? subObj.chapterSummaries.find((c) => Number(c.id) === Number(cid)) : null;
      const unitLabel = chSum && chSum.unitLabel ? chSum.unitLabel : "";
      const chapterTitle = chSum && (useEn ? chSum.titleEnglish || chSum.titleHindi : chSum.titleHindi) || "Chapter " + cid;
      const cachedTopics = getChapterNcertTopicsPortal(subjectId, cid, null);
      const chStub = cachedTopics.length ? { id: cid, ncertTopics: cachedTopics } : null;
      const matched = _sharedMatchExactNcertSubTopic(state.portalTopicTaxonomy, subjectId, cid, questionText, useEn, chStub);
      if (matched) {
        return {
          subTopicId: matched.id,
          subTopicCode: matched.code,
          subTopicLabel: String(matched.label || "").trim(),
          unitLabel,
          chapterTitle
        };
      }
      return {
        subTopicId: `${subjectId}_c${cid}_general`,
        subTopicCode: `${cid}.1`,
        subTopicLabel: `${cid}.1 ${chapterTitle}`,
        unitLabel,
        chapterTitle
      };
    }
    function getChapterTopicList(chapter, useEn, subjectIdOverride) {
      if (!chapter) return [];
      const sid = subjectIdOverride || state.qrSubjectId;
      const ncertTopicsOverride = getChapterNcertTopicsPortal(sid, chapter.id, chapter);
      return _sharedGetChapterTopicListShared(
        chapter,
        useEn,
        state.portalTopicTaxonomy,
        sid,
        { chapterDisplayTitle: fn.chapterDisplayTitle },
        { includeCode: true, sanitizeHeadings: false, ncertTopicsOverride }
      );
    }
    function inferTopicForText(chapter, text, useEn, subjectIdOverride) {
      const sid = subjectIdOverride || state.qrSubjectId;
      const ncertTopicsOverride = chapter ? getChapterNcertTopicsPortal(sid, chapter.id, chapter) : [];
      return _sharedInferTopicForTextShared(
        chapter,
        text,
        useEn,
        { topicTaxonomy: state.portalTopicTaxonomy, subjectId: sid, fallbackIdx: 0, ncertTopicsOverride },
        { chapterDisplayTitle: fn.chapterDisplayTitle },
        { includeCode: true, sanitizeHeadings: false, emptyFallback: "Core Concept" }
      );
    }
    function recordTopicAttempt(subjectId, chapterId, topicTitle, isCorrect, meta) {
      const cleanTopic = String(topicTitle || "").trim();
      if (!cleanTopic) return;
      const quickRev = state.quickRev;
      if (!quickRev.topicStats || typeof quickRev.topicStats !== "object") quickRev.topicStats = {};
      const key = `${subjectId}:${chapterId}:${cleanTopic.slice(0, 80)}`;
      const prev = quickRev.topicStats[key] || {
        subjectId,
        chapterId,
        topic: cleanTopic,
        subTopicId: meta && meta.subTopicId || "",
        subTopicCode: meta && meta.subTopicCode || "",
        unitLabel: meta && meta.unitLabel || "",
        correct: 0,
        total: 0,
        errors: 0,
        lastSource: meta && meta.lastSource || "rev",
        updatedAt: 0
      };
      prev.total = (prev.total || 0) + 1;
      if (isCorrect) {
        prev.correct = (prev.correct || 0) + 1;
      } else {
        prev.errors = (typeof prev.errors === "number" ? prev.errors : Math.max(0, prev.total - 1 - (prev.correct || 0))) + 1;
      }
      if (meta && meta.subTopicId) prev.subTopicId = meta.subTopicId;
      if (meta && meta.subTopicCode) prev.subTopicCode = meta.subTopicCode;
      if (meta && meta.unitLabel) prev.unitLabel = meta.unitLabel;
      if (meta && meta.lastSource) prev.lastSource = meta.lastSource;
      prev.updatedAt = Date.now();
      quickRev.topicStats[key] = prev;
      fn.persistQuickRev();
    }
    const api = {
      portalFocusTimer,
      loadPortalFocusStore,
      savePortalFocusStore,
      getPortalChapterFocusStat,
      getPortalTodayFocusMin,
      formatPortalFocusClock,
      playPortalFocusChime,
      stopPortalFocusInterval,
      updatePortalFocusDomLive,
      logPortalFocusSession,
      startPortalFocusCountdown,
      renderPortalFocusBarHtml,
      bindPortalFocusEvents,
      getQrActiveChapterIds,
      getQrActiveChapters,
      getChapterNcertTopicsPortal,
      ensureChapterTopicsLoadedPortal,
      tokenizeTopicPortal,
      buildSelectedTopicBucketsPortal,
      scoreTextAgainstTopicBucketsPortal,
      filterItemsByTopicScopePortal,
      prioritizeItemsByTopicScopePortal,
      expandHierarchyDraftPortal,
      computeTreeSelectionStatesPortal,
      toggleHierarchyNodePortal,
      compactHierarchyForApplyPortal,
      getSelectedTopicBadgesPortal,
      resolveQuestionSubTopicPortal,
      getChapterTopicList,
      inferTopicForText,
      recordTopicAttempt
    };
    ctx.registerFn(api);
    return api;
  }
