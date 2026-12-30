  function createContentBundlesAndNotices(ctx) {
    const { shared, state, fn } = ctx;
    const {
      renderBoardNoticeItemHtml: _sharedRenderBoardNoticeItemHtml,
      renderNoticeFeedCardHtml: _sharedRenderNoticeFeedCardHtml,
      renderNoticesFilterChipsHtml: _sharedRenderNoticesFilterChipsHtml
    } = shared;
    function portalEdgeCdnConfig() {
      let workerBase = "https://abhyasos.dpdns.org/api/content";
        let enabled = true;
      let ttlMs = 168 * 3600 * 1e3;
      try {
        const rawCfg = localStorage.getItem("abhyasos_content_cdn_v1") || localStorage.getItem("abhyasos.contentCdnConfig.v1");
        if (rawCfg) {
          const parsed = JSON.parse(rawCfg);
          if (parsed && (parsed.enabled === false || parsed.enableEdgeCache === false)) enabled = false;
          const w = String(parsed?.workerApiUrl || parsed?.workerApiBaseUrl || "").trim().replace(/\/+$/, "");
          if (/^https:\/\//i.test(w)) workerBase = w;
          if (parsed && parsed.cacheTtlHours) {
            ttlMs = Math.max(1, Math.min(720, Number(parsed.cacheTtlHours))) * 3600 * 1e3;
          }
        }
      } catch (e) {
      }
      return { workerBase, enabled, ttlMs };
    }
    async function portalFetchEdgeJson(relPath, externalSignal) {
      const fullRel = String(relPath || "").replace(/^\.\//, "").replace(/^\/+/, "");
      const cfg = portalEdgeCdnConfig();
      const workerBase = cfg.workerBase;
      const enabled = cfg.enabled;
      const ttlMs = cfg.ttlMs;
      const urls = [];
      if (enabled) {
        if (workerBase) urls.push(workerBase + "/" + fullRel);
      }
      urls.push("./" + fullRel);
      for (let i = 0; i < urls.length; i++) {
        const url = urls[i];
        try {
          const cache = typeof caches !== "undefined" ? await caches.open("abhyasos-edge-content-v1").catch(function() {
            return null;
          }) : null;
          if (cache) {
            const hit = await cache.match(url).catch(function() {
              return null;
            });
            if (hit && hit.ok) {
              const cachedAt = Number(hit.headers.get("X-Abhyas-Cached-At") || 0);
              if (cachedAt && Date.now() - cachedAt <= ttlMs) {
                return await hit.json();
              }
            }
          }
          const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
          const onExtAbort = function() {
            if (ctrl) ctrl.abort();
          };
          if (externalSignal && ctrl) {
            if (externalSignal.aborted) ctrl.abort();
            else externalSignal.addEventListener("abort", onExtAbort, { once: true });
          }
          const timer = ctrl ? setTimeout(function() {
            ctrl.abort();
          }, 8e3) : null;
          let res;
          try {
            res = await fetch(url, ctrl ? { signal: ctrl.signal } : void 0);
          } finally {
            if (timer) clearTimeout(timer);
            if (externalSignal) externalSignal.removeEventListener("abort", onExtAbort);
          }
          if (!res.ok) continue;
          const data = await res.json();
          if (cache) {
            const cachedResp = new Response(JSON.stringify(data), {
              headers: {
                "Content-Type": "application/json; charset=utf-8",
                "X-Abhyas-Cached-At": String(Date.now())
              }
            });
            cache.put(url, cachedResp).catch(function() {
            });
          }
          return data;
        } catch (e) {
        }
      }
      return null;
    }
    async function portalFetchOfficialFeed(kind) {
      const file = kind === "NEET" ? "neet_official_feed.json" : "jee_official_feed.json";
      const data = await portalFetchEdgeJson("notes_data/" + file);
      if (data) return data;
      throw new Error(kind + " feed unavailable");
    }
    const teamRoomPending = /* @__PURE__ */ new Map();
    if (typeof window !== "undefined" && !window.onTeamRoomResult) {
      window.onTeamRoomResult = function(cbId, payloadJson) {
        try {
          const entry = teamRoomPending.get(cbId);
          if (!entry) return;
          teamRoomPending.delete(cbId);
          const parsed = typeof payloadJson === "string" ? JSON.parse(payloadJson || "{}") : payloadJson;
          entry(parsed);
        } catch (e) {
        }
      };
    }
    function portalTeamBridgeCall(kind, code, payload, collectionName) {
      return new Promise(function(resolve) {
        const bridge = window.AndroidBridge;
        const method = kind === "fetch" ? bridge?.teamRoomFetch : collectionName ? bridge?.teamDocUpsert : bridge?.teamRoomUpsert;
        if (!bridge || typeof method !== "function") {
          resolve(null);
          return;
        }
        const cbId = "team_" + kind + "_" + Date.now() + "_" + Math.floor(Math.random() * 1e6);
        teamRoomPending.set(cbId, resolve);
        try {
          if (kind === "fetch") bridge.teamRoomFetch(code, cbId);
          else if (collectionName) bridge.teamDocUpsert(collectionName, code, JSON.stringify(payload || {}), cbId);
          else bridge.teamRoomUpsert(code, JSON.stringify(payload || {}), cbId);
        } catch (e) {
          teamRoomPending.delete(cbId);
          resolve(null);
          return;
        }
        setTimeout(function() {
          if (teamRoomPending.has(cbId)) {
            teamRoomPending.delete(cbId);
            resolve(null);
          }
        }, 6e3);
      });
    }
    function portalTeamDocUpsert(collectionName, docId, payload) {
      return portalTeamBridgeCall("upsert", docId, payload, collectionName);
    }
    const portalTeamTransport = {
      userName: function() {
        try {
          const fromBridge = window.AndroidBridge && window.AndroidBridge.getStudentName ? String(window.AndroidBridge.getStudentName() || "").trim() : "";
          return fromBridge || String(state.portalOnboardingDraft.studentName || "").trim() || "Student";
        } catch (e) {
          return "Student";
        }
      },
      userClass: function() {
        return String(state.portalOnboardingDraft.classLevel || "");
      },
      userId: function() {
        try {
          if (window.AndroidBridge && window.AndroidBridge.getStudentIdentityJson) {
            const ident = JSON.parse(window.AndroidBridge.getStudentIdentityJson() || "{}");
            const guid = String(ident.googleUid || "").trim();
            if (guid) return guid;
          }
        } catch (e) {
        }
        try {
          let id = window.localStorage.getItem("abhyasos_team_uid") || "";
          if (!id) {
            id = "u-" + Date.now().toString(36) + "-" + Math.floor(Math.random() * 1e6).toString(36);
            window.localStorage.setItem("abhyasos_team_uid", id);
          }
          return id;
        } catch (e) {
          return "u-local";
        }
      },
      // Native Firebase bridge (no admin gate): signed-in student creates/joins
      // rooms in the shared exam_rooms collection. Without bridge/sign-in this
      // returns false and the shared hub automatically uses offline codes.
      createRoom: async function(room) {
        try {
          if (window.AndroidBridge && typeof window.AndroidBridge.getGoogleAuthStateJson === "function") {
            const a = JSON.parse(window.AndroidBridge.getGoogleAuthStateJson() || "{}");
            if (a && a.configured === true && !a.signedIn) return false;
          }
        } catch (_e) {
        }
        const res = await portalTeamBridgeCall("upsert", room.code, room);
        if (!res || !res.ok) return false;
        await new Promise(function(r2) {
          setTimeout(r2, 700);
        });
        const fetched = await portalTeamBridgeCall("fetch", room.code);
        return !!(fetched && fetched.exists);
      },
      fetchRoom: async function(code) {
        const res = await portalTeamBridgeCall("fetch", code);
        return res && res.exists ? res.room : null;
      },
      updateRoom: async function(code, partial) {
        const res = await portalTeamBridgeCall("upsert", code, partial);
        return !!(res && res.ok);
      },
      submitResult: async function(code, uid, result) {
        const res = await portalTeamBridgeCall("upsert", code, { members: { [uid]: { result } }, results: { [uid]: result } });
        return !!(res && res.ok);
      }
    };
    function portalNoticeFeedCardHtml(item, kindLabel) {
      return _sharedRenderNoticeFeedCardHtml(item, kindLabel, state.studyMedium === "en");
    }
    let portalBoardNoticesCache = null;
    function fetchPortalBoardNoticesAsync() {
      if (portalBoardNoticesCache) return Promise.resolve(portalBoardNoticesCache);
      const bridge = window.AndroidBridge;
      if (!bridge) return Promise.resolve([]);
      if (typeof bridge.fetchOfficialBsebNoticesAsync === "function") {
        return new Promise(function(resolve) {
          const cbId = "portal_bseb_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8);
          const prev = window.onNativeOfficialBsebNoticesResult;
          const timer = setTimeout(function() {
            window.onNativeOfficialBsebNoticesResult = prev;
            try {
              const raw = typeof bridge.fetchOfficialBsebNotices === "function" ? bridge.fetchOfficialBsebNotices() : "[]";
              const parsed = JSON.parse(raw || "[]");
              resolve(Array.isArray(parsed) ? parsed : []);
            } catch (_e) {
              resolve([]);
            }
          }, 15e3);
          window.onNativeOfficialBsebNoticesResult = function(id, json) {
            if (id !== cbId) {
              if (typeof prev === "function") prev(id, json);
              return;
            }
            clearTimeout(timer);
            window.onNativeOfficialBsebNoticesResult = prev;
            try {
              const parsed = JSON.parse(json || "[]");
              resolve(Array.isArray(parsed) ? parsed : []);
            } catch (_e) {
              resolve([]);
            }
          };
          try {
            bridge.fetchOfficialBsebNoticesAsync(cbId);
          } catch (_e) {
            clearTimeout(timer);
            window.onNativeOfficialBsebNoticesResult = prev;
            resolve([]);
          }
        });
      }
      if (typeof bridge.fetchOfficialBsebNotices === "function") {
        try {
          const parsed = JSON.parse(bridge.fetchOfficialBsebNotices() || "[]");
          return Promise.resolve(Array.isArray(parsed) ? parsed : []);
        } catch (_e) {
          return Promise.resolve([]);
        }
      }
      return Promise.resolve([]);
    }
    async function fillPortalNoticesList() {
      const listEl = document.querySelector("[data-portal-notices-list]");
      if (!listEl) return;
      try {
        const [jeeRes, neetRes, boardRes] = await Promise.allSettled([
          state.portalJeeFeedCache ? Promise.resolve(state.portalJeeFeedCache) : portalFetchOfficialFeed("JEE"),
          state.portalNeetFeedCache ? Promise.resolve(state.portalNeetFeedCache) : portalFetchOfficialFeed("NEET"),
          fetchPortalBoardNoticesAsync()
        ]);
        if (jeeRes.status === "fulfilled") state.portalJeeFeedCache = jeeRes.value;
        if (neetRes.status === "fulfilled") state.portalNeetFeedCache = neetRes.value;
        if (boardRes.status === "fulfilled" && Array.isArray(boardRes.value)) portalBoardNoticesCache = boardRes.value;
      } catch (e) {
      }
      const f = state.portalNoticesFilter;
      const parts = [];
      if (f === "all" || f === "board") {
        const boardItems = Array.isArray(portalBoardNoticesCache) ? portalBoardNoticesCache.slice(0, 5) : [];
        parts.push(`<article style="border:1px solid var(--border,#e2e8f0);border-radius:14px;padding:12px;margin:10px 0;background:#fff">
        <div style="font-weight:800;font-size:14px;color:#0f172a">📋 ${fn.t("Board Notices (BSEB / CBSE)", "बोर्ड सूचनाएँ (BSEB / CBSE)")}</div>
        <div style="font-size:13px;color:#334155;line-height:1.55;margin:5px 0">${fn.t("Board circulars with full details and PDF source are shown in the official board notices drawer.", "पूरी जानकारी और PDF source के साथ बोर्ड परिपत्र आधिकारिक बोर्ड notices drawer में दिखते हैं।")}</div>
        ${boardItems.length ? boardItems.map((bn) => _sharedRenderBoardNoticeItemHtml(bn || {}, state.studyMedium === "en", false)).join("") : ""}
        <button type="button" class="btn btn-primary btn-sm" id="btnPortalOpenBoardNotices">${fn.t("Open Board Notices", "बोर्ड सूचनाएँ खोलें")}</button>
      </article>`);
      }
      if (f === "all" || f === "jee") {
        const items = state.portalJeeFeedCache && Array.isArray(state.portalJeeFeedCache.notifications) ? state.portalJeeFeedCache.notifications : [];
        parts.push(...items.slice(0, 15).map((it) => portalNoticeFeedCardHtml(it, "JEE")));
      }
      if (f === "all" || f === "neet") {
        const items = state.portalNeetFeedCache && Array.isArray(state.portalNeetFeedCache.notifications) ? state.portalNeetFeedCache.notifications : [];
        parts.push(...items.slice(0, 15).map((it) => portalNoticeFeedCardHtml(it, "NEET")));
      }
      try {
        const seenSet = /* @__PURE__ */ new Set();
        try {
          JSON.parse(window.localStorage.getItem("abhyasos_feed_notices_seen_v1") || "[]").forEach(function(u) {
            seenSet.add(u);
          });
        } catch (e) {
        }
        [state.portalJeeFeedCache, state.portalNeetFeedCache].forEach(function(feed) {
          (feed && feed.notifications || []).forEach(function(n2) {
            if (n2 && n2.url) seenSet.add(n2.url);
          });
        });
        window.localStorage.setItem("abhyasos_feed_notices_seen_v1", JSON.stringify([...seenSet].slice(-500)));
      } catch (e) {
      }
      listEl.innerHTML = parts.length ? parts.join("") : `<div style="padding:18px;text-align:center;color:var(--muted)">${fn.t("No notices in this section yet. Tap Refresh to fetch again.", "इस भाग में अभी कोई सूचना नहीं है। फिर fetch करने के लिए Refresh दबाएँ।")}</div>`;
      const boardBtn = document.getElementById("btnPortalOpenBoardNotices");
      if (boardBtn) {
        boardBtn.onclick = function() {
          try {
            if (window.AndroidBridge && window.AndroidBridge.openNotices) window.AndroidBridge.openNotices();
          } catch (e) {
          }
        };
      }
    }
    function renderNoticesView() {
      if (!fn.isPortalFeatureActive("official_notices")) {
        fn.setPortalAppHtml(fn.renderPortalFeatureRestrictedHtml("official_notices"));
        return;
      }
      const chips = [
        { key: "all", en: "All", hi: "सभी" },
        { key: "board", en: "Board", hi: "बोर्ड" },
        { key: "jee", en: "JEE", hi: "JEE" },
        { key: "neet", en: "NEET", hi: "NEET" }
      ];
      const html = `<div class="portal-wrap">
      <div class="subhdr-sticky">
        <div class="subhdr-title-wrap">
          <div class="subhdr-title">🔔 ${fn.t("Official Notices", "आधिकारिक सूचनाएँ")}</div>
          <button type="button" class="btn btn-sm" id="btnPortalNoticesBack">← ${fn.t("Dashboard", "डैशबोर्ड")}</button>
          <div class="subhdr-sub">${fn.t("Board + JEE + NEET — one page", "बोर्ड + JEE + NEET — एक पेज")}</div>
        </div>
        <button type="button" class="btn btn-sm" id="btnPortalNoticesRefresh">🔄 ${fn.t("Refresh / Fetch Now", "Refresh करें")}</button>
      </div>
      <p style="font-size:12.5px;color:var(--muted);line-height:1.55;margin:8px 2px">${fn.t(
        "This page auto-fetches on open from official sources (daily sync). Tap Refresh anytime to fetch again right now. Every notice shows full details with the official PDF source link at the bottom.",
        "यह पेज खुलने पर आधिकारिक स्रोतों से auto-fetch करता है (रोज़ sync)। कभी भी Refresh दबाकर अभी फिर fetch कर सकते हैं। हर सूचना में पूरी जानकारी और नीचे आधिकारिक PDF source link दिखता है।"
      )}</p>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0">
        ${_sharedRenderNoticesFilterChipsHtml(chips, state.portalNoticesFilter, state.studyMedium === "en", "data-portal-notices-filter", "btn-primary", "btn btn-sm")}
      </div>
      <div data-portal-notices-list>${fn.t("Loading notices…", "सूचनाएँ लोड हो रही हैं…")}</div>
    </div>`;
      const appEl = document.getElementById("app");
      if (appEl) appEl.innerHTML = html;
      document.querySelectorAll("[data-portal-notices-filter]").forEach((btn) => {
        btn.onclick = function() {
          state.portalNoticesFilter = this.getAttribute("data-portal-notices-filter") || "all";
          renderNoticesView();
        };
      });
      const backBtn = document.getElementById("btnPortalNoticesBack");
      if (backBtn) {
        backBtn.onclick = function() {
          if (typeof fn.renderDashboard === "function") {
            fn.renderDashboard();
          } else if (window.AndroidBridge && typeof window.AndroidBridge.openDashboard === "function") {
            window.AndroidBridge.openDashboard();
          } else {
            window.location.href = "./exam_portal.html?mode=dashboard";
          }
        };
      }
      const refreshBtn = document.getElementById("btnPortalNoticesRefresh");
      if (refreshBtn) {
        refreshBtn.onclick = function() {
          state.portalJeeFeedCache = null;
          state.portalNeetFeedCache = null;
          fillPortalNoticesList();
        };
      }
      fillPortalNoticesList();
    }
    const api = {
      portalEdgeCdnConfig,
      portalFetchEdgeJson,
      portalFetchOfficialFeed,
      portalTeamBridgeCall,
      portalTeamDocUpsert,
      portalTeamTransport,
      portalNoticeFeedCardHtml,
      fetchPortalBoardNoticesAsync,
      fillPortalNoticesList,
      renderNoticesView
    };
    ctx.registerFn(api);
    return api;
  }
