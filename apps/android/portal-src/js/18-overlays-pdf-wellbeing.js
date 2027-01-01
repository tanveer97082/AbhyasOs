  function createOverlaysPdfAndWellbeing(ctx) {
    const { shared, state, fn, MODE } = ctx;
    const {
      sanitizeHttpUrl: _sharedSanitizeHttpUrl,
      openInAppPdfViewerShared: _sharedOpenInAppPdfViewerShared,
      closeInAppPdfViewerShared: _sharedCloseInAppPdfViewerShared,
      renderInAppPdfModalHtmlShared: _sharedRenderInAppPdfModalHtmlShared,
      bindInAppPdfModalEventsShared: _sharedBindInAppPdfModalEventsShared,
      renderQuestionReportModalHtml: _sharedRenderQuestionReportModalHtml,
      normalizeProfileClassLevel: _sharedNormalizeProfileClassLevel,
      normalizeProfileBoard: _sharedNormalizeProfileBoard,
      normalizeProfileGoalCategory: _sharedNormalizeProfileGoalCategory,
      normalizeProfileStream: _sharedNormalizeProfileStream
    } = shared;
    function isPortalAuthGateRequired() {
      if (MODE !== "dashboard") return false;
      fn.refreshPortalGoogleAuthSync();
      const a = state.portalGoogleAuth || {};
      return a.configured === true && !a.signedIn && !state.portalGuestMode;
    }
    let _lastChromeGateKey = "";
    let _lastChromeOnbKey = "";
    let _lastChromeGuestKey = "";
    function syncNativePreLoginAndGuestChrome() {
      if (MODE !== "dashboard") return;
      const bridge = window.AndroidBridge;
      const gateLocked = isPortalAuthGateRequired();
      const onboardingLocked = Boolean(state.portalOnboardingOpen) && !gateLocked;
      const a = state.portalGoogleAuth || {};
      const nextGuest = !gateLocked && !a.signedIn && Boolean(state.portalGuestMode);
      const onbKey = `${onboardingLocked}|${Boolean(a.signedIn)}`;
      if (onbKey !== _lastChromeOnbKey && bridge && typeof bridge.setOnboardingWizardOpen === "function") {
        _lastChromeOnbKey = onbKey;
        try {
          bridge.setOnboardingWizardOpen(onboardingLocked);
        } catch (_e) {
        }
      }
      const gateKey = `${gateLocked}|${nextGuest}|${Boolean(a.signedIn)}`;
      if (gateLocked) {
        state.portalAuthModalOpen = true;
        state.portalAuthGateAutoOpened = true;
        if (gateKey !== _lastChromeGateKey && bridge && typeof bridge.setPreLoginGateActive === "function") {
          _lastChromeGateKey = gateKey;
          try {
            bridge.setPreLoginGateActive(true);
          } catch (_e) {
          }
        }
        if (!state.portalAutoOneTapDone) {
          state.portalAutoOneTapDone = true;
          if (bridge && typeof bridge.triggerAutoGoogleOneTap === "function") {
            try {
              bridge.triggerAutoGoogleOneTap();
            } catch (_e) {
            }
          }
        }
      } else {
        if (gateKey !== _lastChromeGateKey && bridge && typeof bridge.setPreLoginGateActive === "function") {
          _lastChromeGateKey = gateKey;
          try {
            bridge.setPreLoginGateActive(false);
          } catch (_e) {
          }
        }
        const guestKey = `${nextGuest}|${Boolean(a.signedIn)}`;
        if (guestKey !== _lastChromeGuestKey && bridge && typeof bridge.setGuestModeActive === "function") {
          _lastChromeGuestKey = guestKey;
          try {
            bridge.setGuestModeActive(nextGuest);
          } catch (_e) {
          }
        }
      }
    }
    let lastFocusedBeforePortalOverlay = null;
    let wasPortalOverlayOpen = false;
    let portalGlobalOverlayListenersBound = false;
    function renderPortalModalHeadHtml(titleHtml, closeBtnId, subtitleHtml) {
      return `
      <div class="portal-modal-head">
        <div style="min-width:0;flex:1;">
          <div style="font-weight:900;font-size:14.2px;color:var(--brand-dark);">${titleHtml}</div>
          ${subtitleHtml ? `<div style="font-size:11.2px;color:var(--muted);margin-top:2px;">${subtitleHtml}</div>` : ""}
        </div>
        <button type="button" class="btn btn-sm" id="${fn.escAttr(closeBtnId)}" aria-label="${fn.t("Close", "बंद करें")}">✕</button>
      </div>
    `;
    }
    function renderPortalBottomSheetShellHtml(title, bodyHtml) {
      return `
      <div class="bs-backdrop" id="bsBackdrop">
        <div class="bs-sheet" role="dialog" aria-modal="true" aria-label="${fn.escAttr(title)}">
          <div class="bs-handle" aria-hidden="true"></div>
          <div class="bs-header">
            <div class="bs-title">${fn.esc(title)}</div>
            <button type="button" class="btn btn-sm" id="btnCloseBs" aria-label="${fn.t("Close", "बंद करें")}">✕</button>
          </div>
          ${bodyHtml}
        </div>
      </div>
    `;
    }
    function renderPortalEmptyStateHtml(message, isError) {
      return `<div class="bs-empty-state"${isError ? ' role="alert" style="color:var(--danger,#ef4444);"' : ""}>${fn.esc(message)}</div>`;
    }
    function bindPortalBackdropClose(backdropId, onClose, allowClose) {
      const el = document.getElementById(backdropId);
      if (!el) return;
      const canClose = allowClose === void 0 ? true : Boolean(allowClose);
      el.onclick = function(e) {
        if (canClose && e.target === el) onClose();
      };
    }
    let portalUninstallRequestReason = "";
    let portalUninstallReleasePopup = null;
    let portalUninstallPollTimer = null;
    state.portalDigitalWellbeingReport = null;
    let portalEbooksCatalog = null;
    let portalEbooksSubjectId = "biology";
    let portalPdfViewer = null;
    let portalToastTimer = null;
    function closeAllPortalModals() {
      state.snapModalOpen = false;
      state.formulaSheetOpen = false;
      state.portalLiveSyllabusModalOpen = false;
      state.portalSubjectDetailId = "";
      state.portalStreakModalOpen = false;
      state.portalTargetModalOpen = false;
      state.portalTargetWizardOpen = false;
      state.portalLeaderboardOpen = false;
      state.portalLeaderboardPageOpen = false;
      state.portalXpModalOpen = false;
      state.portalXpBadgesModalOpen = false;
      state.portalXpBadgeDetailOpen = false;
      state.portalXpBadgeDetailId = "";
      state.portalXpBuffSheetOpen = false;
      state.portalXpBuffSheetKind = "";
      state.portalSpinModalOpen = false;
      state.portalAuthModalOpen = false;
      state.portalAuthGateAutoOpened = false;
      state.portalInfoPagesOpen = false;
      state.portalUninstallModalOpen = false;
      state.portalViewAsMenuOpen = false;
      state.portalEbooksModalOpen = false;
      state.portalAdminModalOpen = false;
      state.portalLivePopupOpen = false;
      state.portalDemoBuilderOpen = false;
      if (state.teamTestModal && state.teamTestModal.open && state.teamTestModal.step !== "live") {
        if (typeof fn.closeTeamTestModal === "function") fn.closeTeamTestModal();
        else state.teamTestModal.open = false;
      }
      portalPdfViewer = null;
      portalUninstallReleasePopup = null;
      if (state.sheetPicker) state.sheetPicker = null;
      if (typeof state.portalMinimizeFaiDrawer === "function") state.portalMinimizeFaiDrawer();
    }
    window.closeAllPortalModals = closeAllPortalModals;
    function closeActivePortalOverlay() {
      // Policies/info sits above the auth modal: close only it (and keep the
      // typed auth form inputs) instead of closing every modal or exiting.
      if (state.portalInfoPagesOpen) {
        preservePortalAuthDraftInputs();
        state.portalInfoPagesOpen = false;
        if (MODE === "dashboard" && typeof fn.renderDashboard === "function") fn.renderDashboard();
        else renderPortalGlobalOverlays();
        return true;
      }
      if (state.portalViewAsMenuOpen) {
        state.portalViewAsMenuOpen = false;
        renderPortalGlobalOverlays();
        return true;
      }
      if (state.teamTestModal && state.teamTestModal.open) {
        if (state.teamTestModal.step === "create" || state.teamTestModal.step === "join") {
          state.teamTestModal.step = "choose";
          state.teamTestModal.error = "";
          if (typeof fn.renderPortalFeatureOverlays === "function") fn.renderPortalFeatureOverlays();
          return true;
        }
        if (state.teamTestModal.step === "review") {
          state.teamTestModal.step = "result";
          if (typeof fn.renderPortalFeatureOverlays === "function") fn.renderPortalFeatureOverlays();
          return true;
        }
        if (state.teamTestModal.step !== "live" || state.teamTestModal.submitted) {
          if (typeof fn.closeTeamTestModal === "function") fn.closeTeamTestModal();
          return true;
        }
        return false;
      }
      if (state.portalLeaderboardPageOpen) {
        state.portalLeaderboardPageOpen = false;
        if (window.AndroidBridge && typeof window.AndroidBridge.setLeaderboardPage === "function") {
          try { window.AndroidBridge.setLeaderboardPage(false); } catch (_e) {}
        }
        if (state.portalLeaderboardReturnTo === "xp") {
          state.portalXpModalOpen = true;
        }
        if (MODE === "dashboard" && typeof fn.renderDashboard === "function") fn.renderDashboard();
        return true;
      }
      const hasOpen = Boolean(
        state.snapModalOpen || state.formulaSheetOpen || state.portalLiveSyllabusModalOpen || state.portalSubjectDetailId || state.portalStreakModalOpen || state.portalTargetModalOpen || state.portalTargetWizardOpen || state.portalLeaderboardOpen || state.portalXpModalOpen || state.portalAuthModalOpen && !isPortalAuthGateRequired() || state.portalInfoPagesOpen || state.portalUninstallModalOpen || state.portalEbooksModalOpen || state.portalAdminModalOpen || state.portalLivePopupOpen || state.portalDemoBuilderOpen || portalPdfViewer || portalUninstallReleasePopup || state.sheetPicker || typeof state.portalIsFaiExpanded === "function" && state.portalIsFaiExpanded()
      );
      if (!hasOpen) return false;
      closeAllPortalModals();
      renderPortalGlobalOverlays();
      fn.renderActivePortalMode();
      return true;
    }
    function syncPortalOverlayScrollLockAndFocus() {
      const overlayOpen = Boolean(
        state.snapModalOpen || state.formulaSheetOpen || state.portalLiveSyllabusModalOpen || state.portalSubjectDetailId || state.portalStreakModalOpen || state.portalTargetModalOpen || state.portalTargetWizardOpen || state.portalLeaderboardOpen || state.portalXpModalOpen || state.portalAuthModalOpen || state.portalInfoPagesOpen || state.portalUninstallModalOpen || state.portalEbooksModalOpen || state.portalAdminModalOpen || state.portalLivePopupOpen || state.portalDemoBuilderOpen || portalPdfViewer || state.sheetPicker || state.teamTestModal && state.teamTestModal.open || typeof state.portalIsFaiExpanded === "function" && state.portalIsFaiExpanded()
      );
      document.documentElement.classList.toggle("overlay-scroll-lock", overlayOpen);
      document.body.classList.toggle("overlay-scroll-lock", overlayOpen);
      if (overlayOpen && !wasPortalOverlayOpen) {
        const act = document.activeElement;
        lastFocusedBeforePortalOverlay = act && act !== document.body && typeof act.focus === "function" ? act : null;
      } else if (!overlayOpen && wasPortalOverlayOpen) {
        const target = lastFocusedBeforePortalOverlay;
        lastFocusedBeforePortalOverlay = null;
        if (target && target.isConnected) {
          window.requestAnimationFrame(function() {
            try {
              target.focus({ preventScroll: true });
            } catch (_e) {
            }
          });
        }
      }
      wasPortalOverlayOpen = overlayOpen;
    }
    function ensurePortalGlobalOverlayListeners() {
      if (portalGlobalOverlayListenersBound) return;
      portalGlobalOverlayListenersBound = true;
      window.addEventListener("keydown", function(ev) {
        if (ev.key !== "Escape") return;
        if (closeActivePortalOverlay()) ev.preventDefault();
      });
      window.addEventListener("popstate", function(ev) {
        if (MODE !== "dashboard" || !state.portalOnboardingOpen) return;
        const targetStep = ev.state && typeof ev.state.portalObStep === "number" ? ev.state.portalObStep : 1;
        if (targetStep !== state.portalOnboardingStep) {
          state.portalOnboardingStepDir = "prev";
          state.portalOnboardingStep = targetStep;
          state.portalObHistoryStep = targetStep;
          if (typeof fn.renderDashboard === "function") fn.renderDashboard();
        }
      });
      document.addEventListener("click", function(ev) {
        if (!state.portalViewAsMenuOpen) return;
        const tEl = ev.target;
        if (!tEl || !tEl.closest || !tEl.closest("#portalViewAsPillWrap")) {
          state.portalViewAsMenuOpen = false;
          renderPortalGlobalOverlays();
        }
      });
    }
    const PORTAL_AUTH_SETTINGS_CACHE_KEY = "abhyasos_auth_settings_v1";
    const PORTAL_VIEW_AS_POLICY_CACHE_KEY = "abhyasos_view_as_policy_v1";
    const PORTAL_CUSTOM_ROLES_CACHE_KEY = "abhyasos_custom_roles_v1";
    const PORTAL_UPDATE_ROUTER_CACHE_KEY = "abhyasos_update_router_v1";
    const PORTAL_RULES_META_CACHE_KEY = "abhyasos_firebase_rules_meta_v1";
    const PORTAL_WA_CLOUD_CACHE_KEY = "abhyasos_wa_cloud_cfg_v1";
    const PORTAL_PENDING_OTP_KEY = "abhyasos.pendingOtp.v1";
    const PORTAL_DEMO_STUDENT_KEY = "abhyasos_demo_student_v1";
    const PORTAL_DEMO_BACKUP_KEY = "abhyasos_demo_real_backup_v1";
    const DEFAULT_PORTAL_AUTH_SETTINGS = {
      googleAuthEnabled: true,
      emailAuthEnabled: true,
      whatsappOtpEnabled: false,
      phoneSmsEnabled: true,
      whatsappProvider: "meta_cloud_api",
      whatsappPhoneNumberId: "",
      whatsappTemplateName: "abhyasos_otp_verify",
      whatsappWebhookUrl: ""
    };
    function normalizePortalAuthSettings(raw) {
      const d = raw && typeof raw === "object" ? raw : {};
      return {
        googleAuthEnabled: d.googleAuthEnabled !== false,
        emailAuthEnabled: d.emailAuthEnabled !== false,
        whatsappOtpEnabled: Boolean(d.whatsappOtpEnabled),
        phoneSmsEnabled: d.phoneSmsEnabled !== false,
        whatsappProvider: d.whatsappProvider === "webhook" ? "webhook" : "meta_cloud_api",
        whatsappPhoneNumberId: String(d.whatsappPhoneNumberId || ""),
        whatsappTemplateName: String(d.whatsappTemplateName || "abhyasos_otp_verify"),
        whatsappWebhookUrl: String(d.whatsappWebhookUrl || "")
      };
    }
    const DEFAULT_PORTAL_VIEW_AS_POLICY = {
      ownerOnlyRoles: ["owner"],
      adminAllowedViewAs: ["admin", "tutor", "mentor", "tester", "student", "topper"],
      testerAllowedViewAs: ["admin", "tutor", "mentor", "tester", "student", "topper"]
    };
    function normalizePortalViewAsPolicy(raw) {
      const d = raw && typeof raw === "object" ? raw : {};
      const toArr = function(v, fb) {
        return Array.isArray(v) ? v.map(String).filter(Boolean) : fb.slice();
      };
      return {
        ownerOnlyRoles: toArr(d.ownerOnlyRoles, DEFAULT_PORTAL_VIEW_AS_POLICY.ownerOnlyRoles),
        adminAllowedViewAs: toArr(d.adminAllowedViewAs, DEFAULT_PORTAL_VIEW_AS_POLICY.adminAllowedViewAs),
        testerAllowedViewAs: toArr(d.testerAllowedViewAs, DEFAULT_PORTAL_VIEW_AS_POLICY.testerAllowedViewAs)
      };
    }
    state.portalUpdateRouter = (function() {
      try {
        const raw = localStorage.getItem(PORTAL_UPDATE_ROUTER_CACHE_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        return parsed && typeof parsed === "object" && parsed.stores ? parsed : null;
      } catch (_e) {
        return null;
      }
    })();
    const PORTAL_REQUIRE_FOCUS_KEY = "bseb_portal_require_phone_focus_v1";
    const PORTAL_EBOOKS_STORAGE_KEY = "bseb_downloaded_ebooks_v1";
    function showPortalToast(message, tone) {
      const msg = String(message || "").trim();
      if (!msg) return;
      try {
        const prev = document.getElementById("portalFloatingToast");
        if (prev) prev.remove();
        if (portalToastTimer) {
          clearTimeout(portalToastTimer);
          portalToastTimer = null;
        }
        const el = document.createElement("div");
        el.id = "portalFloatingToast";
        el.className = "portal-toast-pill" + (tone === "ok" ? " is-ok" : tone === "warn" ? " is-warn" : "");
        el.setAttribute("role", "status");
        el.textContent = msg;
        document.body.appendChild(el);
        portalToastTimer = window.setTimeout(function() {
          if (el.parentNode) el.parentNode.removeChild(el);
        }, 3600);
      } catch (_e) {
      }
    }
    function savePortalDownloadedEbooks() {
      try {
        localStorage.setItem(PORTAL_EBOOKS_STORAGE_KEY, JSON.stringify(state.portalDownloadedEbooks));
      } catch (_e) {
      }
    }
    function buildPortalEbookId(subjectId, chNum) {
      return `${String(subjectId || "biology").trim().toLowerCase()}_ch${Number(chNum) || 1}`;
    }
    function isPortalEbookDownloaded(ebookId) {
      try {
        const bridge = window.AndroidBridge || window.NativeBridge;
        if (bridge && typeof bridge.isEbookDownloaded === "function") {
          return !!bridge.isEbookDownloaded(ebookId);
        }
      } catch (_e) {
      }
      return !!state.portalDownloadedEbooks[ebookId];
    }
    function loadPortalEbooksCatalog() {
      if (portalEbooksCatalog) return Promise.resolve(portalEbooksCatalog);
      return fetch("./notes_data/official_ebooks.json", { cache: "no-cache" }).then(function(r2) {
        return r2.ok ? r2.json() : null;
      }).then(function(data) {
        if (data && data.subjects) portalEbooksCatalog = data;
        return portalEbooksCatalog;
      }).catch(function() {
        return null;
      });
    }
    function getPortalDeviceOemInfo() {
      try {
        const bridge = window.AndroidBridge || window.NativeBridge;
        if (bridge && typeof bridge.getDeviceOemInfo === "function") {
          return JSON.parse(bridge.getDeviceOemInfo() || "{}");
        }
      } catch (_e) {
      }
      return {};
    }
    function getPortalUpdateRouterConfig() {
      if (state.portalUpdateRouter && typeof state.portalUpdateRouter === "object" && state.portalUpdateRouter.stores) {
        return state.portalUpdateRouter;
      }
      try {
        const cached = localStorage.getItem("abhyasos_update_router_v1");
        if (cached) {
          const parsedCache = JSON.parse(cached);
          if (parsedCache && typeof parsedCache === "object" && parsedCache.stores) return parsedCache;
        }
      } catch (_e) {
      }
      try {
        const bridge = window.AndroidBridge || window.NativeBridge;
        if (bridge && typeof bridge.getUpdateRouterConfigJson === "function") {
          const parsed = JSON.parse(bridge.getUpdateRouterConfigJson() || "{}");
          if (parsed && typeof parsed === "object") return parsed;
        }
      } catch (_e) {
      }
      return { globalOemRouterEnabled: false, stores: {} };
    }
    function resolveVisiblePortalOemStore() {
      const cfg = getPortalUpdateRouterConfig();
      if (!cfg || !cfg.globalOemRouterEnabled) return null;
      const oem = getPortalDeviceOemInfo();
      const key = String(oem.oemKey || "indus");
      const stores = cfg.stores || {};
      const store = stores[key] || stores.indus;
      if (!store || !store.published) return null;
      const labels = {
        vivo: "Vivo V-Appstore",
        xiaomi: "Xiaomi GetApps",
        samsung: "Samsung Galaxy Store",
        oppo_realme_oneplus: "Oppo / Realme App Market",
        indus: "Indus Appstore"
      };
      return {
        key,
        label: labels[key] || oem.storeName || "App Store",
        url: String(store.url || oem.deepLink || "market://details?id=com.abhyasos.prep"),
        packageName: String(store.packageName || oem.storePackage || "")
      };
    }
    function renderPortalOemStoreBannerHtml() {
      const visible = resolveVisiblePortalOemStore();
      if (!visible) return "";
      return `<section class="countdown-card" style="margin-bottom:10px;">
      <div class="countdown-head">
        <div style="min-width:0;">
          <div class="countdown-kicker">🏪 ${fn.esc(visible.label)}</div>
          <div class="countdown-sub">${fn.t("App Store update channel is live for your device.", "आपके डिवाइस के लिए ऐप स्टोर अपडेट उपलब्ध है।")}</div>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="btnPortalOemStoreUpdate" data-oem-pkg="${fn.escAttr(visible.packageName)}" data-oem-url="${fn.escAttr(visible.url)}">📲 ${fn.t("Update", "अपडेट")}</button>
      </div>
    </section>`;
    }
    function getPortalPhoneFocusState() {
      try {
        const bridge = window.AndroidBridge || window.NativeBridge;
        if (bridge && typeof bridge.getPhoneFocusState === "function") {
          return JSON.parse(bridge.getPhoneFocusState() || "{}");
        }
      } catch (_e) {
      }
      return { focusOff: true };
    }
    function isPortalUninstallActive() {
      try {
        const bridge = window.AndroidBridge || window.NativeBridge;
        if (bridge && typeof bridge.isUninstallProtectionActive === "function") {
          return !!bridge.isUninstallProtectionActive();
        }
      } catch (_e) {
      }
      return false;
    }
    function sha256HexPortal(str) {
      if (window.crypto && window.crypto.subtle && typeof TextEncoder !== "undefined") {
        return window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(str)).then(function(buf) {
          return Array.from(new Uint8Array(buf)).map(function(b) {
            return b.toString(16).padStart(2, "0");
          }).join("");
        }).catch(function() {
          return sha256FallbackPortal(str);
        });
      }
      return Promise.resolve(sha256FallbackPortal(str));
    }
    function sha256FallbackPortal(ascii) {
      function rightRotate(v, amount) {
        return v >>> amount | v << 32 - amount;
      }
      const mathPow = Math.pow;
      const maxWord = mathPow(2, 32);
      let result = "";
      const words = [];
      const asciiBitLength = ascii.length * 8;
      const hash = [];
      const k = [];
      let primeCounter = 0;
      const isComposite = {};
      for (let candidate = 2; primeCounter < 64; candidate++) {
        if (!isComposite[candidate]) {
          for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
          hash[primeCounter] = mathPow(candidate, 0.5) * maxWord | 0;
          k[primeCounter++] = mathPow(candidate, 1 / 3) * maxWord | 0;
        }
      }
      ascii += "";
      while (ascii.length % 64 - 56) ascii += "\0";
      for (let i = 0; i < ascii.length; i++) {
        const j = ascii.charCodeAt(i);
        words[i >> 2] |= j << (3 - i) % 4 * 8;
      }
      words[words.length] = asciiBitLength / maxWord | 0;
      words[words.length] = asciiBitLength;
      for (let j = 0; j < words.length; ) {
        const w = words.slice(j, j += 16);
        const oldHash = hash.slice(0);
        for (let i = 0; i < 64; i++) {
          const w15 = w[i - 15], w2 = w[i - 2];
          const a = hash[0], e = hash[4];
          const temp1 = hash[7] + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) + (e & hash[5] ^ ~e & hash[6]) + k[i] + (w[i] = i < 16 ? w[i] : w[i - 16] + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ w15 >>> 3) + w[i - 7] + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ w2 >>> 10) | 0);
          const temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) + (a & hash[1] ^ a & hash[2] ^ hash[1] & hash[2]);
          hash.unshift(temp1 + temp2 | 0);
          hash[4] = hash[4] + temp1 | 0;
          hash.pop();
        }
        for (let i = 0; i < 8; i++) hash[i] = hash[i] + oldHash[i] | 0;
      }
      for (let i = 0; i < 8; i++) {
        for (let j = 3; j + 1; j--) {
          const b = hash[i] >> j * 8 & 255;
          result += (b < 16 ? "0" : "") + b.toString(16);
        }
      }
      return result;
    }
    function renderPortalPendingSetupCardHtml() {
      fn.refreshPortalGoogleAuthSync();
      const a = state.portalGoogleAuth || {};
      let dist = "";
      try {
        if (window.AndroidBridge && window.AndroidBridge.getStudentIdentityJson) {
          dist = String(JSON.parse(window.AndroidBridge.getStudentIdentityJson() || "{}").district || "").trim();
        }
      } catch (_e) {
      }
      if (!dist) dist = String(state.portalOnboardingDraft && state.portalOnboardingDraft.studentDistrict || "").trim();
      const focusSt = getPortalPhoneFocusState();
      const guardOn = isPortalUninstallActive();
      const items = [
        {
          icon: "📍",
          label: fn.t("Add District for Rank List", "रैंक सूची के लिए ज़िला जोड़ें"),
          done: !!dist,
          action: "open-settings",
          actionLabel: fn.t("Settings", "सेटिंग्स")
        },
        {
          icon: "🔐",
          label: fn.t("Link Cloud Account / Phone", "क्लाउड अकाउंट / फ़ोन लिंक करें"),
          done: !!(a.signedIn && (a.email || a.hasPhone)),
          action: "open-auth",
          actionLabel: fn.t("Account", "खाता")
        },
        {
          icon: "🎯",
          label: fn.t("Link Phone Focus Mode", "Phone Focus Mode लिंक करें"),
          done: !!(focusSt && focusSt.focusOff === false),
          action: "open-focus",
          actionLabel: fn.t("Focus Panel", "Focus Panel")
        },
        {
          icon: "🔒",
          label: fn.t("Enable Uninstall Guard", "Uninstall Guard चालू करें"),
          done: guardOn,
          action: "open-guard",
          actionLabel: fn.t("Set Up Guard", "Guard सेट करें")
        }
      ];
      const remaining = items.filter(function(it) {
        return !it.done;
      }).length;
      if (remaining === 0 && !guardOn) return "";
      return `<section class="countdown-card" style="margin-bottom:10px;">
      <div class="countdown-head">
        <div style="min-width:0;">
          <div class="countdown-kicker">⏳ ${fn.t("Setup & Protection Checklist", "सेटअप और सुरक्षा चेकलिस्ट")}</div>
          <div class="countdown-sub">${remaining > 0 ? `${remaining} ${fn.t("step(s) left", "चरण शेष")}` : fn.t("All setup steps done · Uninstall Guard active", "सभी सेटअप पूर्ण · Uninstall Guard चालू")}</div>
        </div>
      </div>
      <div style="margin-top:8px;display:flex;flex-direction:column;gap:6px;">
        ${items.map(function(it) {
        return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 9px;border-radius:10px;border:1px solid var(--border);background:var(--bg);">
            <span style="font-size:12px;font-weight:700;color:var(--ink);">${it.done ? "✅" : it.icon} ${fn.esc(it.label)}</span>
            ${it.done && it.action !== "open-guard" ? `<span style="font-size:11px;font-weight:800;color:var(--ok);">Done</span>` : `<button type="button" class="btn btn-sm" data-portal-pending-action="${fn.escAttr(it.action)}">${fn.esc(it.done ? fn.t("Manage", "प्रबंधित करें") : it.actionLabel)}</button>`}
          </div>`;
      }).join("")}
      </div>
    </section>`;
    }
    const PORTAL_FIRESTORE_BASE = "https://firestore.googleapis.com/v1/projects/gen-lang-client-03527469-7aaf8/databases/(default)/documents";
    function portalToFirestoreFields(obj) {
      const fields = {};
      Object.keys(obj || {}).forEach(function(k) {
        const v = obj[k];
        if (v === void 0 || v === null) return;
        if (typeof v === "boolean") fields[k] = { booleanValue: v };
        else if (typeof v === "number" && Number.isFinite(v)) fields[k] = Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
        else fields[k] = { stringValue: String(v) };
      });
      return { fields };
    }
    function portalFromFirestoreFields(docJson) {
      const f = docJson && docJson.fields || {};
      const out = {};
      Object.keys(f).forEach(function(k) {
        const cell = f[k] || {};
        if ("stringValue" in cell) out[k] = cell.stringValue;
        else if ("integerValue" in cell) out[k] = Number(cell.integerValue);
        else if ("doubleValue" in cell) out[k] = Number(cell.doubleValue);
        else if ("booleanValue" in cell) out[k] = Boolean(cell.booleanValue);
        else if ("timestampValue" in cell) out[k] = cell.timestampValue;
      });
      return out;
    }
    function getPortalFirebaseIdToken() {
      fn.refreshPortalGoogleAuthSync();
      const a = state.portalGoogleAuth || {};
      if (a.idToken) return String(a.idToken);
      try {
        const bridge = window.AndroidBridge || window.NativeBridge;
        if (bridge && typeof bridge.getFirebaseIdToken === "function") {
          return String(bridge.getFirebaseIdToken() || "");
        }
      } catch (_e) {
      }
      return "";
    }
    async function getPortalFirebaseIdTokenAsync() {
      fn.refreshPortalGoogleAuthSync();
      const a = state.portalGoogleAuth || {};
      if (a.idToken) return String(a.idToken);
      try {
        const bridge = window.AndroidBridge || window.NativeBridge;
        if (bridge && typeof bridge.getFirebaseIdTokenAsync === "function") {
          const token = await fn.callPortalBridgeAsync(function(cbId) {
            bridge.getFirebaseIdTokenAsync(cbId);
          }, "");
          if (token) return String(token);
        }
        if (bridge && typeof bridge.getFirebaseIdToken === "function") {
          return String(bridge.getFirebaseIdToken() || "");
        }
      } catch (_e) {
      }
      return "";
    }
    function handlePortalUninstallLockDoc(lock) {
      if (!lock || typeof lock !== "object") return;
      const status = String(lock.status || "");
      const adminMessage = String(lock.adminMessage || "");
      const marker = `${status}|${adminMessage}`;
      if (!status || marker === state.portalLastUninstallMarker) return;
      if (status === "approved" || status === "admin_released") {
        state.portalLastUninstallMarker = marker;
        try {
          const bridge = window.AndroidBridge || window.NativeBridge;
          if (bridge && typeof bridge.releaseUninstallProtectionNatively === "function") {
            bridge.releaseUninstallProtectionNatively();
          }
        } catch (_e) {
        }
        state.portalUninstallModalOpen = false;
        state.portalUninstallStatus = fn.t("✓ Admin ne uninstall protection hata diya — app freely uninstall ho sakta hai.", "✓ एडमिन ने अनइंस्टॉल सुरक्षा हटा दी — ऐप अब अनइंस्टॉल हो सकता है।");
        portalUninstallReleasePopup = {
          title: fn.t("🎓 Target Completed / Approved by Admin", "🎓 लक्ष्य पूर्ण / एडमिन द्वारा स्वीकृत"),
          message: fn.t("Uninstall Protection has been removed. You can now manage or uninstall the app freely.", "अनइंस्टॉल सुरक्षा हटा दी गई है। अब आप ऐप को स्वतंत्र रूप से प्रबंधित या अनइंस्टॉल कर सकते हैं।"),
          adminMessage
        };
        renderPortalGlobalOverlays();
        if (MODE === "dashboard") fn.renderDashboard();
      } else if (status === "disapproved") {
        state.portalLastUninstallMarker = marker;
        portalUninstallReleasePopup = {
          title: fn.t("🛡️ Uninstall Request Declined", "🛡️ अनइंस्टॉल अनुरोध अस्वीकृत"),
          message: adminMessage || fn.t("Uninstall Request Declined — Stay focused until your exam target!", "अनइंस्टॉल अनुरोध अस्वीकृत — परीक्षा लक्ष्य तक फ़ोकस बनाए रखें!"),
          adminMessage
        };
        renderPortalGlobalOverlays();
        if (MODE === "dashboard") fn.renderDashboard();
      }
    }
    function pollPortalOwnUninstallLockOnce() {
      fn.refreshPortalGoogleAuthSync();
      const a = state.portalGoogleAuth || {};
      const uid = a.uid ? String(a.uid).trim() : "";
      if (!a.signedIn || !uid) return;
      if (window.AndroidBridge && typeof window.AndroidBridge.fetchOwnUninstallLockJson === "function") {
        try {
          const raw = window.AndroidBridge.fetchOwnUninstallLockJson();
          if (raw && typeof raw === "string") handlePortalUninstallLockDoc(JSON.parse(raw));
          return;
        } catch (_e) {
        }
      }
      getPortalFirebaseIdTokenAsync().then(function(token) {
        if (!token) return null;
        const headers = { Authorization: "Bearer " + token };
        return fetch(`${PORTAL_FIRESTORE_BASE}/users/${encodeURIComponent(uid)}/security_control/uninstall_lock`, { headers }).then(function(r2) {
          return r2.ok ? r2.json() : null;
        }).then(function(docJson) {
          if (docJson && docJson.fields) {
            handlePortalUninstallLockDoc(portalFromFirestoreFields(docJson));
            return null;
          }
          return fetch(`${PORTAL_FIRESTORE_BASE}/uninstall_requests/${encodeURIComponent(uid)}`, { headers }).then(function(r2) {
            return r2.ok ? r2.json() : null;
          }).then(function(doc2) {
            if (doc2 && doc2.fields) handlePortalUninstallLockDoc(portalFromFirestoreFields(doc2));
          });
        });
      }).catch(function() {
      });
    }
    function stopPortalUninstallLockListener() {
      if (portalUninstallPollTimer) {
        clearInterval(portalUninstallPollTimer);
        portalUninstallPollTimer = null;
      }
    }
    function startPortalUninstallLockListener() {
      fn.refreshPortalGoogleAuthSync();
      const a = state.portalGoogleAuth || {};
      if (!a.signedIn || !a.uid) {
        stopPortalUninstallLockListener();
        return;
      }
      pollPortalOwnUninstallLockOnce();
      if (!portalUninstallPollTimer) {
        portalUninstallPollTimer = window.setInterval(pollPortalOwnUninstallLockOnce, 15e3);
      }
    }
    function submitPortalUninstallRequest(reasonText) {
      fn.refreshPortalGoogleAuthSync();
      const a = state.portalGoogleAuth || {};
      const uid = a.uid ? String(a.uid).trim() : "";
      if (!a.signedIn || !uid) {
        state.portalUninstallStatus = fn.t("Please sign in with Google first — the request is sent with your account UID.", "Please sign in with Google first.");
        renderPortalGlobalOverlays();
        if (MODE === "dashboard") fn.renderDashboard();
        return Promise.resolve(false);
      }
      const cleanReason = String(reasonText || "").trim().slice(0, 240);
      if (window.AndroidBridge && typeof window.AndroidBridge.submitUninstallRequest === "function") {
        try {
          window.AndroidBridge.submitUninstallRequest(cleanReason);
          state.portalUninstallStatus = fn.t("✓ Request admin queue me bhej di gayi. Admin approve karega to popup + unlock hoga.", "✓ अनुरोध एडमिन कतार में भेज दिया गया है।");
          showPortalToast(fn.t("✓ Uninstall approval request submitted", "✓ अनइंस्टॉल अनुरोध भेजा गया"), "ok");
          renderPortalGlobalOverlays();
          if (MODE === "dashboard") fn.renderDashboard();
          return Promise.resolve(true);
        } catch (_e) {
        }
      }
      const stuName = (function() {
        try {
          if (window.AndroidBridge && window.AndroidBridge.getStudentName) return window.AndroidBridge.getStudentName() || "Student";
        } catch (_e) {
        }
        return a.displayName || "Student";
      })();
      const chProg = fn.getOverallChapterCompletionProgress();
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const payload = {
        uid,
        studentName: String(stuName || "Student").slice(0, 64),
        email: String(a.email || ""),
        examTrack: String(state.portalOnboardingDraft && state.portalOnboardingDraft.board || "BSEB"),
        progressPercent: Number(chProg.pct || 0),
        targetDate: "",
        reason: cleanReason,
        status: "requested",
        requestedAt: nowIso,
        updatedAt: nowIso
      };
      return getPortalFirebaseIdTokenAsync().then(function(token) {
        if (!token) {
          state.portalUninstallStatus = fn.t("Cloud auth token unavailable — please re-sign in or use Admin PIN.", "क्लाउड टोकन उपलब्ध नहीं — कृपया पुनः साइन-इन करें या Admin PIN उपयोग करें।");
          renderPortalGlobalOverlays();
          if (MODE === "dashboard") fn.renderDashboard();
          return false;
        }
        const body = JSON.stringify(portalToFirestoreFields(payload));
        const headers = { "Content-Type": "application/json", Authorization: "Bearer " + token };
        return Promise.all([
          fetch(`${PORTAL_FIRESTORE_BASE}/users/${encodeURIComponent(uid)}/security_control/uninstall_lock`, { method: "PATCH", headers, body }),
          fetch(`${PORTAL_FIRESTORE_BASE}/uninstall_requests/${encodeURIComponent(uid)}`, { method: "PATCH", headers, body })
        ]).then(function(resps) {
          if (resps.every(function(r2) {
            return r2.ok;
          })) {
            state.portalUninstallStatus = fn.t("✓ Request admin queue me bhej di gayi. Admin approve karega to popup + unlock hoga.", "✓ अनुरोध एडमिन कतार में भेज दिया गया है।");
            showPortalToast(fn.t("✓ Uninstall approval request submitted", "✓ अनइंस्टॉल अनुरोध भेजा गया"), "ok");
            renderPortalGlobalOverlays();
            if (MODE === "dashboard") fn.renderDashboard();
            return true;
          }
          throw new Error("HTTP " + resps.map(function(r2) {
            return r2.status;
          }).join("/"));
        });
      }).catch(function() {
        state.portalUninstallStatus = fn.t("Could not submit request. Please check your network and sign-in status.", "Could not submit request.");
        renderPortalGlobalOverlays();
        if (MODE === "dashboard") fn.renderDashboard();
        return false;
      });
    }
    function renderPortalUninstallReleasePopupHtml() {
      const popup = portalUninstallReleasePopup;
      if (!popup) return "";
      return `
      <div class="focus-gate-overlay no-print" id="portalUninstallReleasePopup" role="alertdialog" aria-label="${fn.escAttr(popup.title)}">
        <div class="focus-gate-card">
          <h3>${fn.esc(popup.title)}</h3>
          <p style="font-size:13px;line-height:1.5;margin:0 0 8px;">${fn.esc(popup.message)}</p>
          ${popup.adminMessage ? `<p style="font-size:12px;color:var(--muted);margin:0;">💬 ${fn.esc(popup.adminMessage)}</p>` : ""}
          <div class="focus-gate-actions">
            <button type="button" class="btn btn-primary btn-sm" id="btnClosePortalUninstallPopup">✓ ${fn.t("Got it", "समझ गया")}</button>
          </div>
        </div>
      </div>
    `;
    }
    function refreshPortalDigitalWellbeing() {
      const bridge = window.AndroidBridge || window.NativeBridge;
      try {
        const raw = bridge && typeof bridge.getNativeFocusReport === "function" && bridge.getNativeFocusReport() || bridge && typeof bridge.getDigitalWellbeingReport === "function" && bridge.getDigitalWellbeingReport();
        if (raw) {
          state.portalDigitalWellbeingReport = JSON.parse(raw);
        }
      } catch (_e) {
      }
      return state.portalDigitalWellbeingReport;
    }
    function formatWbDuration(ms) {
      const val = Number(ms || 0);
      return val >= 36e5 ? `${(val / 36e5).toFixed(1)}h` : `${Math.max(0, Math.round(val / 6e4))}m`;
    }
    function renderPortalDigitalWellbeingCardHtml() {
      const wb = state.portalDigitalWellbeingReport || refreshPortalDigitalWellbeing();
      const wbPct = function(part, total) {
        return total > 0 ? Math.max(2, Math.round(part / total * 100)) : 0;
      };
      const tot24 = wb ? Number(wb.studyMs24h || 0) + Number(wb.distractionMs24h || 0) : 0;
      const idx24 = wb ? Number(wb.focusIndex24h ?? 50) : 0;
      const idx7 = wb ? Number(wb.focusIndex7d ?? 50) : 0;
      const pausedList = wb && Array.isArray(wb.suspendedApps) ? wb.suspendedApps : [];
      return `
      <div class="focus-shield-wellbeing">
        <div class="focus-shield-wellbeing-head">
          <span>📊 ${fn.t("Digital Wellbeing — 24h vs 7d", "डिजिटल वेलबीइंग — 24घं बनाम 7दिन")}</span>
          <button type="button" class="btn btn-sm" id="btnPortalRefreshWellbeing">🔄 ${fn.t("Refresh", "रीफ़्रेश")}</button>
        </div>
        ${wb ? `
          <div class="wb-verdict ${idx24 >= 60 ? "is-focused" : idx24 >= 35 ? "is-moderate" : "is-alert"}">
            ${idx24 >= 60 ? "🟢 Focused Learner" : idx24 >= 35 ? "🟡 Moderate Distraction" : "🔴 High Time-Pass Alert"} · ${fn.t("Focus Index", "Focus Index")} ${idx24}/100
          </div>
          <div class="wb-bars">
            <div class="wb-bar-row"><span>📚 ${fn.t("Study (24h)", "पढ़ाई (24घं)")}</span><div class="wb-bar-track"><div class="wb-bar-study" style="width:${wbPct(Number(wb.studyMs24h || 0), tot24)}%"></div></div><strong>${formatWbDuration(wb.studyMs24h)}</strong></div>
            <div class="wb-bar-row"><span>🎮 ${fn.t("Time-Pass (24h)", "टाइम-पास (24घं)")}</span><div class="wb-bar-track"><div class="wb-bar-distraction" style="width:${wbPct(Number(wb.distractionMs24h || 0), tot24)}%"></div></div><strong>${formatWbDuration(wb.distractionMs24h)}</strong></div>
            <div style="font-size:11px;color:var(--muted);line-height:1.4;">${fn.t("7-day Focus Index", "7-दिन Focus Index")}: <strong>${idx7}/100</strong> · ${formatWbDuration(wb.studyMs7d)} study · ${formatWbDuration(wb.distractionMs7d)} time-pass${wb.hasUsageAccess ? "" : " · ⚠ " + fn.t("Grant Usage Access in Android Settings", "Android Settings में Usage Access अनुमति दें")}</div>
          </div>
          ${pausedList.length ? `
            <div class="focus-shield-paused">
              <div class="focus-shield-paused-title">🚫 ${fn.t("Distracting / Paused Apps", "रुके / विकर्षक ऐप्स")}</div>
              ${pausedList.slice(0, 6).map(function(a) {
        return `<div class="focus-shield-paused-row"><span>${fn.esc(a.label || a.packageName)} <span style="font-size:10px;color:var(--muted);">${fn.esc(a.packageName || "")}</span></span><span>${formatWbDuration(a.dailyMs)} · ${a.suspended ? "🔒 Paused" : ""}${a.blockedByShield ? " 🛡️ Shield" : ""}</span></div>`;
      }).join("")}
            </div>` : `<div style="font-size:11px;color:var(--muted);margin-top:6px;">🚫 ${fn.t("No apps currently paused by Focus Mode.", "अभी कोई ऐप Focus Mode में रुका नहीं है।")}</div>`}
        ` : `<div style="font-size:11px;color:var(--muted);">${fn.t("Wellbeing report unavailable in browser preview — tap Refresh inside Android APK.", "ब्राउज़र पूर्वावलोकन में उपलब्ध नहीं — Android APK में Refresh दबाएँ।")}</div>`}
      </div>
    `;
    }
    function renderPortalPhoneFocusGateHtml() {
      if (!state.portalRequirePhoneFocus) return "";
      if (state.activeTest || state.portalOnboardingOpen || portalPdfViewer || state.portalAuthModalOpen) return "";
      const focusSt = getPortalPhoneFocusState();
      if (!focusSt || !focusSt.focusOff) return "";
      return `
      <div class="focus-gate-overlay no-print" id="portalPhoneFocusGate" role="alertdialog" aria-label="${fn.t("Focus Mode Required", "फ़ोकस मोड आवश्यक")}">
        <div class="focus-gate-card">
          <h3>🔒 ${fn.t("Focus Mode Required", "फ़ोकस मोड आवश्यक")}</h3>
          <p style="font-size:13px;line-height:1.5;margin:0;">${fn.t("Turn on Focus / Do-Not-Disturb mode on your phone before opening AbhyasOS for distraction-free study.", "Turn on Focus / Do-Not-Disturb mode before opening AbhyasOS.")}</p>
          <div class="focus-gate-actions">
            <button type="button" class="btn btn-primary btn-sm" id="btnPortalGateOpenPhoneFocus">⚙️ ${fn.t("Open Phone Focus Mode", "Phone Focus Mode खोलें")}</button>
            <button type="button" class="btn btn-sm" id="btnPortalGateDisableReq">${fn.t("Turn Off Focus Gate", "फ़ोकस गेट बंद करें")}</button>
          </div>
        </div>
      </div>
    `;
    }
    const portalPdfAdapter = {
      getViewer: () => portalPdfViewer,
      setViewer: (next) => {
        portalPdfViewer = next;
      },
      getBridge: () => window.AndroidBridge || window.NativeBridge,
      isNightDefault: () => {
        const curTheme = document.documentElement.getAttribute("data-theme") || "abhyas-dark";
        const metaMap = state.PORTAL_THEME_META || {};
        return !(metaMap[curTheme] && metaMap[curTheme].isLight);
      },
      render: () => renderPortalGlobalOverlays(),
      t: (en, hi) => fn.t(en, hi),
      sanitizeUrl: (u) => _sharedSanitizeHttpUrl(String(u || ""), "")
    };
    function closePortalPdfViewer() {
      _sharedCloseInAppPdfViewerShared(portalPdfAdapter);
    }
    async function openPortalPdfViewer(ebookId, title, url) {
      await _sharedOpenInAppPdfViewerShared(portalPdfAdapter, ebookId, title, url);
    }
    function renderPortalPdfModalHtml() {
      return _sharedRenderInAppPdfModalHtmlShared(portalPdfViewer, fn.t);
    }
    function renderPortalEbooksModalHtml() {
      if (!state.portalEbooksModalOpen || !fn.isPortalFeatureActive("ebooks_pdf")) return "";
      const subs = fn.loadSubjectsIndex();
      const catSubjects = portalEbooksCatalog && portalEbooksCatalog.subjects || {};
      const activeSid = catSubjects[portalEbooksSubjectId] ? portalEbooksSubjectId : subs[0] && subs[0].id || "biology";
      const subCatalog = catSubjects[activeSid] || null;
      const chapters = subCatalog && Array.isArray(subCatalog.chapters) ? subCatalog.chapters : [];
      const needsSource = !!(portalEbooksCatalog && (subCatalog && subCatalog.mappingStatus === "needs-source" || chapters.length === 0));
      const useEn = activeSid === "english" || activeSid === "englishbseb11" || activeSid === "englishcb11" || state.studyMedium === "en" && activeSid !== "hindi" && activeSid !== "hindibseb11" && activeSid !== "hindicb11" && !fn.isUrduSubjectPortal(activeSid);
      return `
      <div class="onboarding-backdrop" id="portalEbooksBackdrop" style="z-index:1770;">
        <div class="onboarding-modal" style="max-width:540px;width:100%;max-height:88vh;display:flex;flex-direction:column;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;">
            <div style="font-weight:900;font-size:15px;color:var(--ink);">📚 ${fn.t("Official NCERT / BSEB E-Books", "आधिकारिक NCERT / BSEB ई-बुक")}</div>
            <button type="button" class="btn btn-sm" id="btnClosePortalEbooks">✕</button>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
            ${subs.map(function(s) {
        return `<button type="button" class="btn btn-sm ${s.id === activeSid ? "btn-primary" : ""}" data-pebook-sub="${fn.escAttr(s.id)}">${fn.esc(fn.subjectShortLabel(s))}</button>`;
      }).join("")}
          </div>
          <div style="flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:7px;">
            ${chapters.length === 0 ? needsSource ? `<div style="padding:18px;text-align:center;font-size:12.5px;color:var(--muted);">
                    <div style="font-weight:800;color:var(--ink);margin-bottom:4px;">⏳ ${fn.t("Official PDFs pending source", "आधिकारिक PDF स्रोत प्रतीक्षारत")}</div>
                    <div>${fn.t("Verified per-chapter official PDFs for this textbook are not yet available from official board portals.", "इस पाठ्यपुस्तक के सत्यापित अध्याय-वार आधिकारिक PDF अभी बोर्ड पोर्टल पर उपलब्ध नहीं हैं।")}</div>
                    ${subCatalog && subCatalog.sourceNote ? `<div style="margin-top:6px;font-size:11.5px;">${fn.esc(subCatalog.sourceNote)}</div>` : ""}
                  </div>` : `<div style="padding:18px;text-align:center;font-size:12.5px;color:var(--muted);">${fn.t("Loading official NCERT / BSEB E-Books...", "NCERT / BSEB ई-बुक लोड हो रही हैं...")}</div>` : chapters.map(function(ch) {
        const chNum = Number(ch.ch || 1);
        const ebookId = buildPortalEbookId(activeSid, chNum);
        const chTitle = useEn ? ch.titleEn || ch.titleHi : ch.titleHi || ch.titleEn;
        const pdfUrl = useEn ? ch.urlEn || ch.urlHi : ch.urlHi || ch.urlEn;
        const downloaded = isPortalEbookDownloaded(ebookId);
        const downloading = state.portalDownloadingEbooks.has(ebookId);
        return `<div class="portal-ebook-row">
                    <div style="min-width:0;flex:1;">
                      <div class="portal-ebook-row-title">Ch ${chNum}. ${fn.esc(chTitle)}</div>
                      <div class="portal-ebook-row-meta">${useEn ? "English" : fn.isUrduSubjectPortal(activeSid) ? "Urdu / BSEB" : "हिंदी"}${ch.bsebRationalized ? " · BSEB Archive" : ""}</div>
                    </div>
                    ${downloaded ? `<button type="button" class="btn btn-primary btn-sm" data-pebook-view="${fn.escAttr(ebookId)}" data-pebook-url="${fn.escAttr(pdfUrl)}" data-pebook-title="${fn.escAttr(chTitle)}">👁️ ${fn.t("Open PDF", "PDF खोलें")}</button>` : fn.isPortalFeatureActive("ebook_download") ? `<button type="button" class="btn btn-sm" data-pebook-dl="${fn.escAttr(ebookId)}" data-pebook-url="${fn.escAttr(pdfUrl)}" data-pebook-title="${fn.escAttr(chTitle)}" ${downloading ? "disabled" : ""}>${downloading ? "⏳ ..." : "⬇️ " + fn.t("Download", "डाउनलोड")}</button>` : `<span style="font-size:11px;color:var(--muted);">🔒 ${fn.t("Download Off", "डाउनलोड बंद")}</span>`}
                  </div>`;
      }).join("")}
          </div>
        </div>
      </div>
    `;
    }
    function renderPortalUninstallModalHtml() {
      if (!state.portalUninstallModalOpen) return "";
      fn.refreshPortalGoogleAuthSync();
      const active = isPortalUninstallActive();
      const isSignedIn = !!(state.portalGoogleAuth && state.portalGoogleAuth.signedIn);
      const inputSm = "width:100%;padding:9px 11px;border-radius:10px;border:1.5px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:13px;";
      return `<div class="onboarding-backdrop" id="portalUninstallBackdrop" style="z-index:1760;">
      <div class="onboarding-modal" style="max-width:420px;width:100%;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;">
          <div style="font-weight:900;font-size:15px;color:var(--ink);">🔒 ${fn.t("Uninstall Protection (Device Admin)", "Uninstall सुरक्षा (Device Admin)")}</div>
          <button type="button" class="btn btn-sm" id="btnClosePortalUninstall">✕</button>
        </div>
        <div style="padding:8px 10px;border-radius:10px;border:1px solid var(--border);background:var(--bg);font-size:12px;font-weight:800;margin-bottom:10px;color:${active ? "var(--ok)" : "var(--warn)"};">
          ${active ? "🛡️ " + fn.t("Status: Protected (Admin Approval required to uninstall)", "स्थिति: सुरक्षित (Uninstall के लिए Admin Approval जरूरी)") : "⚠️ " + fn.t("Status: Unprotected", "स्थिति: असुरक्षित")}
        </div>
        <p style="font-size:12px;color:var(--muted);margin:0 0 10px;">${fn.t("Device Admin ON hone par normal uninstall block hoga. Hatane ke liye Parent/Admin PIN, Owner ka 6-digit code, ya Cloud Admin Approval request lagega.", "Device Admin चालू होने पर सामान्य uninstall रुकेगा। हटाने के लिए PIN, Owner कोड या Cloud Admin Approval लगेगा।")}</p>
        ${!active ? `
          <label style="display:block;font-size:11.5px;font-weight:800;color:var(--muted);margin-bottom:4px;">${fn.t("Set Admin/Parent PIN (4+ digits)", "Admin/Parent PIN सेट करें (4+ अंक)")}</label>
          <input type="password" inputmode="numeric" id="inpPortalUninstallPin" placeholder="1234" style="${inputSm}margin-bottom:8px;" />
          <button type="button" class="btn btn-primary btn-sm" id="btnPortalEnableUninstallGuard" style="width:100%;">🛡️ ${fn.t("Enable Uninstall Protection", "Uninstall सुरक्षा चालू करें")}</button>
        ` : `
          <label style="display:block;font-size:11.5px;font-weight:800;color:var(--muted);margin-bottom:4px;">${fn.t("Enter Admin PIN or 6-digit Owner Code", "Admin PIN या 6-अंक का Owner कोड डालें")}</label>
          <input type="text" id="inpPortalUninstallCode" placeholder="${fn.t("PIN or Approval Code", "PIN या Approval कोड")}" style="${inputSm}margin-bottom:8px;" />
          <button type="button" class="btn btn-primary btn-sm" id="btnPortalUnlockUninstallGuard" style="width:100%;margin-bottom:10px;">🔑 ${fn.t("Verify & Remove Protection", "सत्यापित करें और सुरक्षा हटाएँ")}</button>
          <div style="padding-top:10px;border-top:1px dashed var(--border);">
            <label style="display:block;font-size:11.5px;font-weight:800;color:var(--muted);margin-bottom:4px;">${fn.t("Or Request Cloud Admin Approval", "या Cloud Admin Approval भेजें")}</label>
            <input type="text" id="inpPortalUninstallReason" value="${fn.escAttr(portalUninstallRequestReason)}" placeholder="${fn.t("Reason (optional) — e.g. target complete", "कारण (वैकल्पिक)")}" style="${inputSm}margin-bottom:8px;" />
            <button type="button" class="btn btn-sm" id="btnPortalSubmitUninstallCloud" style="width:100%;">☁️ ${isSignedIn ? fn.t("Submit Cloud Unlock Request", "Cloud Unlock अनुरोध भेजें") : fn.t("Sign In to Request Cloud Unlock", "Cloud Unlock के लिए साइन इन करें")}</button>
          </div>
        `}
        ${state.portalUninstallStatus ? `<div style="margin-top:8px;font-size:12px;font-weight:700;color:var(--brand);">${fn.esc(state.portalUninstallStatus)}</div>` : ""}
      </div>
    </div>`;
    }
    function bindPortalUninstallModalEvents() {
      const btnClose = document.getElementById("btnClosePortalUninstall");
      if (btnClose) btnClose.onclick = function() {
        state.portalUninstallModalOpen = false;
        renderPortalGlobalOverlays();
        if (MODE === "dashboard") fn.renderDashboard();
      };
      const bg = document.getElementById("portalUninstallBackdrop");
      if (bg) bg.onclick = function(e) {
        if (e.target === bg) {
          state.portalUninstallModalOpen = false;
          renderPortalGlobalOverlays();
          if (MODE === "dashboard") fn.renderDashboard();
        }
      };
      const btnEnable = document.getElementById("btnPortalEnableUninstallGuard");
      if (btnEnable) btnEnable.onclick = function() {
        const pinEl = document.getElementById("inpPortalUninstallPin");
        const pin = pinEl ? String(pinEl.value || "").trim() : "";
        if (!/^\d{4,}$/.test(pin)) {
          state.portalUninstallStatus = fn.t("Enter a 4+ digit numeric PIN.", "कम से कम 4 अंक का PIN डालें।");
          renderPortalGlobalOverlays();
          if (MODE === "dashboard") fn.renderDashboard();
          return;
        }
        const bridge = window.AndroidBridge || window.NativeBridge;
        if (!bridge || typeof bridge.enableUninstallProtection !== "function") {
          state.portalUninstallStatus = fn.t("Available only in Android app.", "यह केवल Android ऐप में चलता है।");
          renderPortalGlobalOverlays();
          if (MODE === "dashboard") fn.renderDashboard();
          return;
        }
        sha256HexPortal("pin:abhyasos-deviceadmin-v1:" + pin).then(function(hash) {
          const uid = state.portalGoogleAuth && state.portalGoogleAuth.uid ? String(state.portalGoogleAuth.uid) : "";
          bridge.enableUninstallProtection(hash, uid);
          state.portalUninstallStatus = fn.t("Opening Device Admin consent screen…", "Device Admin अनुमति स्क्रीन खुल रही है…");
          renderPortalGlobalOverlays();
          if (MODE === "dashboard") fn.renderDashboard();
          window.setTimeout(function() {
            renderPortalGlobalOverlays();
            if (MODE === "dashboard") fn.renderDashboard();
          }, 2500);
        });
      };
      const btnUnlock = document.getElementById("btnPortalUnlockUninstallGuard");
      if (btnUnlock) btnUnlock.onclick = function() {
        const codeEl = document.getElementById("inpPortalUninstallCode");
        const code = codeEl ? String(codeEl.value || "").trim() : "";
        const bridge = window.AndroidBridge || window.NativeBridge;
        let ok = false;
        try {
          if (bridge && typeof bridge.requestAdminUninstallApproval === "function") {
            ok = !!bridge.requestAdminUninstallApproval(code);
          }
        } catch (_e) {
          ok = false;
        }
        if (ok) {
          state.portalUninstallModalOpen = false;
          state.portalUninstallStatus = "";
          showPortalToast(fn.t("✓ Uninstall protection removed.", "✓ Uninstall सुरक्षा हटा दी गई।"), "ok");
        } else {
          state.portalUninstallStatus = fn.t("Incorrect PIN or approval code.", "गलत PIN या approval कोड।");
        }
        renderPortalGlobalOverlays();
        if (MODE === "dashboard") fn.renderDashboard();
      };
      const reasonEl = document.getElementById("inpPortalUninstallReason");
      if (reasonEl) reasonEl.oninput = function() {
        portalUninstallRequestReason = this.value;
      };
      const btnCloud = document.getElementById("btnPortalSubmitUninstallCloud");
      if (btnCloud) btnCloud.onclick = function() {
        fn.refreshPortalGoogleAuthSync();
        if (!state.portalGoogleAuth || !state.portalGoogleAuth.signedIn) {
          state.portalUninstallModalOpen = false;
          state.portalAuthModalOpen = true;
          renderPortalGlobalOverlays();
          if (MODE === "dashboard") fn.renderDashboard();
          return;
        }
        const rEl = document.getElementById("inpPortalUninstallReason");
        submitPortalUninstallRequest(rEl ? rEl.value : portalUninstallRequestReason);
      };
    }
    function bindPortalPdfModalEvents() {
      _sharedBindInAppPdfModalEventsShared(portalPdfAdapter);
    }
    function renderPortalGlobalOverlays() {
      ensurePortalGlobalOverlayListeners();
      let host = document.getElementById("portalGlobalOverlayHost");
      if (!host) {
        host = document.createElement("div");
        host.id = "portalGlobalOverlayHost";
        document.body.appendChild(host);
      }
      let out = _sharedRenderQuestionReportModalHtml ? _sharedRenderQuestionReportModalHtml(true) : "";
      if (MODE !== "dashboard") {
        const wantsCommModal = Boolean(
          state.portalAuthModalOpen ||
          state.portalLeaderboardOpen ||
          state.portalCourseChangerOpen ||
          state.portalInfoPagesOpen ||
          state.portalAdminModalOpen
        );
        if (typeof fn.renderPortalAuthModalHtml === "function") {
          out += fn.renderPortalAuthModalHtml();
          out += fn.renderPortalLeaderboardModalHtml();
          out += renderPortalUninstallModalHtml();
          out += fn.renderPortalCourseChangerModalHtml();
          out += fn.renderPortalInfoPagesModalHtml();
        } else {
          out += renderPortalUninstallModalHtml();
          if (wantsCommModal && window.__AbhyasPortal && typeof window.__AbhyasPortal.ensureCommAdmin === "function") {
            window.__AbhyasPortal.ensureCommAdmin().then(function() {
              if (typeof fn.renderPortalGlobalOverlays === "function") fn.renderPortalGlobalOverlays();
            }).catch(function() {
            });
          }
        }
      }
      out += renderPortalEbooksModalHtml();
      out += renderPortalPdfModalHtml();
      out += renderPortalUninstallReleasePopupHtml();
      out += renderPortalPhoneFocusGateHtml();
      out += fn.renderPortalViewAsPillHtml();
      host.innerHTML = out;
      if (MODE !== "dashboard") {
        if (typeof fn.bindPortalAuthModalEvents === "function") fn.bindPortalAuthModalEvents();
        bindPortalUninstallModalEvents();
      }
      const viewAsWrap = document.getElementById("portalViewAsPillWrap");
      const viewAsBtn = document.getElementById("btnPortalViewAsPill");
      if (viewAsWrap && viewAsBtn) {
        const VIEW_AS_POS_KEY = "abhyasos_viewas_pos_v1";
        const applyViewAsCoords = function(leftPx, topPx) {
          const rect = viewAsWrap.getBoundingClientRect();
          const w = Math.max(rect.width || 130, 120);
          const h = Math.max(rect.height || 34, 34);
          const maxLeft = Math.max(10, window.innerWidth - w - 10);
          const minTop = 58;
          const maxTop = Math.max(minTop, window.innerHeight - h - 66);
          const clLeft = Math.min(maxLeft, Math.max(10, Math.round(leftPx)));
          const clTop = Math.min(maxTop, Math.max(minTop, Math.round(topPx)));
          viewAsWrap.style.left = clLeft + "px";
          viewAsWrap.style.top = clTop + "px";
          viewAsWrap.style.right = "auto";
          viewAsWrap.style.bottom = "auto";
          viewAsWrap.classList.toggle("align-right", clLeft + w / 2 > window.innerWidth / 2);
          viewAsWrap.classList.toggle("menu-down", clTop < window.innerHeight * 0.45);
        };
        try {
          const savedPos = JSON.parse(localStorage.getItem(VIEW_AS_POS_KEY) || "null");
          if (savedPos && Number.isFinite(savedPos.left) && Number.isFinite(savedPos.top)) {
            applyViewAsCoords(savedPos.left, savedPos.top);
          }
        } catch (_e) {
        }
        let vDrag = false, vMoved = false, vSx = 0, vSy = 0, vOx = 0, vOy = 0;
        viewAsBtn.addEventListener("pointerdown", function(ev) {
          if (ev.button > 0) return;
          vDrag = true;
          vMoved = false;
          vSx = ev.clientX;
          vSy = ev.clientY;
          const rect = viewAsWrap.getBoundingClientRect();
          vOx = rect.left;
          vOy = rect.top;
        });
        viewAsBtn.addEventListener("pointermove", function(ev) {
          if (!vDrag) return;
          const dx = ev.clientX - vSx;
          const dy = ev.clientY - vSy;
          if (!vMoved && (Math.abs(dx) >= 8 || Math.abs(dy) >= 8)) {
            vMoved = true;
            viewAsWrap.classList.add("is-dragging");
            try {
              viewAsBtn.setPointerCapture(ev.pointerId);
            } catch (_e) {
            }
          }
          if (!vMoved) return;
          applyViewAsCoords(vOx + dx, vOy + dy);
        });
        const finishViewAsDrag = function() {
          if (!vDrag) return;
          vDrag = false;
          viewAsWrap.classList.remove("is-dragging");
          if (vMoved) {
            viewAsBtn.dataset.justDraggedAt = String(Date.now());
            const rPos = viewAsWrap.getBoundingClientRect();
            try {
              localStorage.setItem(VIEW_AS_POS_KEY, JSON.stringify({ left: Math.round(rPos.left), top: Math.round(rPos.top) }));
            } catch (_e) {
            }
          }
        };
        viewAsBtn.addEventListener("pointerup", finishViewAsDrag);
        viewAsBtn.addEventListener("pointercancel", finishViewAsDrag);
        viewAsBtn.onclick = function(e) {
          e.stopPropagation();
          const lastDrag = Number(viewAsBtn.dataset.justDraggedAt || 0);
          if (Date.now() - lastDrag < 260) return;
          state.portalViewAsMenuOpen = !state.portalViewAsMenuOpen;
          renderPortalGlobalOverlays();
        };
      }
      document.querySelectorAll("#portalViewAsPillMenu [data-portal-view-as]").forEach(function(b) {
        b.onclick = function() {
          fn.applyPortalViewAsRole(this.getAttribute("data-portal-view-as") || "");
        };
      });
      bindPortalBackdropClose("portalEbooksBackdrop", function() {
        state.portalEbooksModalOpen = false;
        renderPortalGlobalOverlays();
      });
      const ebClose = document.getElementById("btnClosePortalEbooks");
      if (ebClose) ebClose.onclick = function() {
        state.portalEbooksModalOpen = false;
        renderPortalGlobalOverlays();
      };
      document.querySelectorAll("[data-pebook-sub]").forEach(function(b) {
        b.onclick = function() {
          portalEbooksSubjectId = this.getAttribute("data-pebook-sub") || "biology";
          renderPortalGlobalOverlays();
        };
      });
      document.querySelectorAll("[data-pebook-dl]").forEach(function(b) {
        b.onclick = function() {
          if (!fn.isPortalFeatureActive("ebook_download")) return;
          const id = this.getAttribute("data-pebook-dl") || "";
          const url = this.getAttribute("data-pebook-url") || "";
          const title = this.getAttribute("data-pebook-title") || id;
          if (!id || !url) return;
          const bridge = window.AndroidBridge || window.NativeBridge;
          if (bridge && typeof bridge.downloadOfficialEbook === "function") {
            state.portalDownloadingEbooks.add(id);
            renderPortalGlobalOverlays();
            try {
              bridge.downloadOfficialEbook(id, url, title);
            } catch (_e) {
              state.portalDownloadingEbooks.delete(id);
              renderPortalGlobalOverlays();
            }
            return;
          }
          state.portalDownloadedEbooks[id] = true;
          savePortalDownloadedEbooks();
          openPortalPdfViewer(id, title, url);
        };
      });
      document.querySelectorAll("[data-pebook-view]").forEach(function(b) {
        b.onclick = function() {
          openPortalPdfViewer(this.getAttribute("data-pebook-view") || "", this.getAttribute("data-pebook-title") || "", this.getAttribute("data-pebook-url") || "");
        };
      });
      const closeRel = document.getElementById("btnClosePortalUninstallPopup");
      if (closeRel) closeRel.onclick = function() {
        portalUninstallReleasePopup = null;
        renderPortalGlobalOverlays();
      };
      const gateFocus = document.getElementById("btnPortalGateOpenPhoneFocus");
      if (gateFocus) gateFocus.onclick = function() {
        try {
          const bridge = window.AndroidBridge || window.NativeBridge;
          if (bridge && bridge.openPhoneFocusSettings) bridge.openPhoneFocusSettings();
        } catch (_e) {
        }
      };
      const gateOff = document.getElementById("btnPortalGateDisableReq");
      if (gateOff) gateOff.onclick = function() {
        state.portalRequirePhoneFocus = false;
        try {
          localStorage.setItem(PORTAL_REQUIRE_FOCUS_KEY, "0");
        } catch (_e) {
        }
        renderPortalGlobalOverlays();
        if (MODE === "dashboard") fn.renderDashboard();
      };
      bindPortalPdfModalEvents();
      bindPortalCourseChangerEvents();
      syncPortalOverlayScrollLockAndFocus();
    }
    function bindPortalCourseChangerEvents() {
      const btnClosePortalCourseChanger = document.getElementById("btnClosePortalCourseChanger");
      if (btnClosePortalCourseChanger) btnClosePortalCourseChanger.onclick = function() {
        state.portalCourseChangerOpen = false;
        if (MODE === "dashboard") fn.renderDashboard();
        else renderPortalGlobalOverlays();
      };
      document.querySelectorAll("[data-course-toggle-all]").forEach(function(btn) {
        btn.onclick = function() {
          state.portalCourseChangerShowAll = !state.portalCourseChangerShowAll;
          if (MODE === "dashboard") fn.renderDashboard();
          else renderPortalGlobalOverlays();
        };
      });
      document.querySelectorAll("[data-course-pick]").forEach(function(btn) {
        btn.onclick = function() {
          const cls = this.getAttribute("data-course-class") || "";
          const brd = this.getAttribute("data-course-board") || "";
          const goal = this.getAttribute("data-course-goal") || "";
          const track = this.getAttribute("data-course-track") || "";
          const stream = this.getAttribute("data-course-stream") || "";
          const med = this.getAttribute("data-course-medium") || "";
          const lang = this.getAttribute("data-course-lang") || "";
          if (med === "en" || med === "hi") {
            state.studyMedium = med;
            if (state.portalOnboardingDraft) state.portalOnboardingDraft.studyMedium = med;
            if (window.AndroidBridge && window.AndroidBridge.setStudyMedium) {
              try {
                window.AndroidBridge.setStudyMedium(med);
              } catch (_e) {
              }
            }
          }
          if (lang === "urdu" || lang === "hindi") {
            if (state.portalOnboardingDraft) state.portalOnboardingDraft.languageSubject = lang;
            if (window.AndroidBridge && window.AndroidBridge.setActiveLanguageSubject) {
              try {
                window.AndroidBridge.setActiveLanguageSubject(lang);
              } catch (_e) {
              }
            }
          }
          if (state.portalOnboardingDraft) {
            if (cls) state.portalOnboardingDraft.classLevel = _sharedNormalizeProfileClassLevel ? _sharedNormalizeProfileClassLevel(cls) : cls;
            if (brd) state.portalOnboardingDraft.board = _sharedNormalizeProfileBoard ? _sharedNormalizeProfileBoard(brd) : brd;
            if (goal) state.portalOnboardingDraft.goalCategory = _sharedNormalizeProfileGoalCategory ? _sharedNormalizeProfileGoalCategory(goal) : goal;
            if (stream) state.portalOnboardingDraft.stream = _sharedNormalizeProfileStream ? _sharedNormalizeProfileStream(stream) : stream;
            if (track) {
              state.portalOnboardingDraft.targetTrackId = track;
              state.portalExamPackTrackId = track;
            }
            try {
              fn.portalSyncOnboardingSubjects(state.portalOnboardingDraft);
            } catch (_e) {
            }
            try {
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
              try {
                window.AndroidBridge.applyOnboardingWizardJson(JSON.stringify(state.portalOnboardingDraft));
              } catch (_e) {
              }
            }
          }
          state.rawSubjectsIndex = [];
          state.portalCourseChangerOpen = false;
          fn.triggerCompletionPop(fn.t("✓ Course & Class switched!", "✓ कोर्स व कक्षा बदल गई!"));
          if (MODE === "dashboard") fn.renderDashboard();
          else renderPortalGlobalOverlays();
        };
      });
    }
    const api = {
      PORTAL_AUTH_SETTINGS_CACHE_KEY,
      PORTAL_VIEW_AS_POLICY_CACHE_KEY,
      PORTAL_CUSTOM_ROLES_CACHE_KEY,
      PORTAL_UPDATE_ROUTER_CACHE_KEY,
      PORTAL_RULES_META_CACHE_KEY,
      PORTAL_WA_CLOUD_CACHE_KEY,
      PORTAL_PENDING_OTP_KEY,
      PORTAL_DEMO_STUDENT_KEY,
      PORTAL_DEMO_BACKUP_KEY,
      DEFAULT_PORTAL_AUTH_SETTINGS,
      DEFAULT_PORTAL_VIEW_AS_POLICY,
      PORTAL_REQUIRE_FOCUS_KEY,
      PORTAL_EBOOKS_STORAGE_KEY,
      normalizePortalAuthSettings,
      normalizePortalViewAsPolicy,
      isPortalAuthGateRequired,
      syncNativePreLoginAndGuestChrome,
      renderPortalModalHeadHtml,
      renderPortalBottomSheetShellHtml,
      renderPortalEmptyStateHtml,
      bindPortalBackdropClose,
      closeAllPortalModals,
      closeActivePortalOverlay,
      syncPortalOverlayScrollLockAndFocus,
      ensurePortalGlobalOverlayListeners,
      showPortalToast,
      savePortalDownloadedEbooks,
      buildPortalEbookId,
      isPortalEbookDownloaded,
      loadPortalEbooksCatalog,
      getPortalDeviceOemInfo,
      getPortalUpdateRouterConfig,
      resolveVisiblePortalOemStore,
      renderPortalOemStoreBannerHtml,
      getPortalPhoneFocusState,
      isPortalUninstallActive,
      sha256HexPortal,
      sha256FallbackPortal,
      renderPortalPendingSetupCardHtml,
      portalToFirestoreFields,
      portalFromFirestoreFields,
      getPortalFirebaseIdToken,
      getPortalFirebaseIdTokenAsync,
      handlePortalUninstallLockDoc,
      pollPortalOwnUninstallLockOnce,
      stopPortalUninstallLockListener,
      startPortalUninstallLockListener,
      submitPortalUninstallRequest,
      renderPortalUninstallReleasePopupHtml,
      refreshPortalDigitalWellbeing,
      formatWbDuration,
      renderPortalDigitalWellbeingCardHtml,
      renderPortalPhoneFocusGateHtml,
      closePortalPdfViewer,
      openPortalPdfViewer,
      renderPortalPdfModalHtml,
      renderPortalEbooksModalHtml,
      renderPortalUninstallModalHtml,
      bindPortalUninstallModalEvents,
      bindPortalPdfModalEvents,
      renderPortalGlobalOverlays,
      bindPortalCourseChangerEvents
    };
    ctx.registerFn(api);
    return api;
  }
