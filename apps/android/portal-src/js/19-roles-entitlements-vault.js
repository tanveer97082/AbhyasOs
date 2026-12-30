  function createRolesEntitlementsAndVault(ctx) {
    const { shared, state, fn, MODE } = ctx;
    const {
      BIHAR_DISTRICTS: _SHARED_BIHAR_DISTRICTS,
      APP_FEATURES_CATALOG: _SHARED_APP_FEATURES_CATALOG,
      KNOWN_THEME_IDS: _SHARED_KNOWN_THEME_IDS,
      resolveAllowedThemes: _sharedResolveAllowedThemes,
      resolveFeatureAccess: _sharedResolveFeatureAccess,
      sanitizeFeatureGrantsMap: _sharedSanitizeFeatureGrantsMap
    } = shared;
    const PORTAL_SEEN_KEY = "bseb_seen_history_v1";
    const PORTAL_OB_KEY = "bseb_onboarding_done";
    const targetBlend = { l1: 25, l2: 30, l3: 30, l4: 15 };
    const PORTAL_TARGET_PLAN_KEY = "bseb_daily_target_plan_v1";
    const PORTAL_MIDWAY_NOTES_KEY = "bseb_in_progress_notes_v1";
    const PORTAL_MIDWAY_REV_KEY = "bseb_in_progress_rev_v1";
    function savePortalTargetPlan() {
      state.portalTargetPlan.focusSubjectId = "auto";
      try {
        localStorage.setItem(PORTAL_TARGET_PLAN_KEY, JSON.stringify(state.portalTargetPlan));
        localStorage.setItem("bseb_daily_target_goal_v1", String(state.portalTargetPlan.questionsGoal || 10));
      } catch (_e) {
      }
      state.targetDailyGoal = state.portalTargetPlan.questionsGoal || 10;
      if (window.AndroidBridge && window.AndroidBridge.setDailyTargetGoal) {
        window.AndroidBridge.setDailyTargetGoal(state.targetDailyGoal);
      }
    }
    function loadPortalInProgressNotes() {
      try {
        const raw = localStorage.getItem(PORTAL_MIDWAY_NOTES_KEY);
        const arr = raw ? JSON.parse(raw) : [];
        return Array.isArray(arr) ? arr.slice(0, 4) : [];
      } catch (_e) {
        return [];
      }
    }
    function clearPortalInProgressNote(subId, chId) {
      const next = loadPortalInProgressNotes().filter((it) => !(it && it.subjectId === subId && Number(it.chapterId) === Number(chId)));
      try {
        localStorage.setItem(PORTAL_MIDWAY_NOTES_KEY, JSON.stringify(next));
      } catch (_e) {
      }
    }
    function loadPortalInProgressRev() {
      try {
        const raw = localStorage.getItem(PORTAL_MIDWAY_REV_KEY);
        const p = raw ? JSON.parse(raw) : null;
        return p && p.subjectId && p.total > 1 ? p : null;
      } catch (_e) {
        return null;
      }
    }
    function clearPortalInProgressRev() {
      try {
        localStorage.removeItem(PORTAL_MIDWAY_REV_KEY);
      } catch (_e) {
      }
    }
    function getPortalAutoShuffledSubject(subs, completedMap) {
      if (!subs || !subs.length) return null;
      const withUnread = subs.filter((s) => (s.chapterSummaries || []).some((c) => !completedMap[`${s.id}_${c.id}`]));
      const pool = withUnread.length > 0 ? withUnread : subs;
      const d = /* @__PURE__ */ new Date();
      const key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
      let h = 0;
      for (let i = 0; i < key.length; i++) h = h * 31 + key.charCodeAt(i) >>> 0;
      const dp = fn.getDailyProgressPortal();
      const idx = (h + (dp.chaptersDone && dp.chaptersDone.length || 0) + (dp.testsDone || 0)) % pool.length;
      return pool[idx] || pool[0];
    }
    function getPortalTargetLayerLabel(l) {
      if (l === 1) return fn.t("L1 Easy", "L1 आसान");
      if (l === 2) return fn.t("L2 Moderate", "L2 मध्यम");
      if (l === 3) return fn.t("L3 Board VVI", "L3 बोर्ड VVI");
      if (l === 4) return fn.t("L4 Hard", "L4 कठिन");
      return fn.t("Mix L1–L4", "मिश्रण L1–L4");
    }
    const PORTAL_AVATARS = [
      { id: "scholar", labelEn: "Scholar", labelHi: "विद्वान", bg: "#0F4C5C", fg: "#E0F2FE", svg: '<path d="M24 10L6 18l18 8 18-8-18-8z" fill="#38BDF8"/><path d="M13 22v9c0 3 5 6 11 6s11-3 11-6v-9l-11 5-11-5z" fill="#E0F2FE"/><path d="M40 20v11" stroke="#FACC15" stroke-width="2.5" stroke-linecap="round"/>' },
      { id: "bio", labelEn: "Bio Lab", labelHi: "जीव विज्ञान", bg: "#065F46", fg: "#D1FAE5", svg: '<path d="M16 10c0 10 16 10 16 20M32 10c0 10-16 10-16 20" stroke="#34D399" stroke-width="3" fill="none" stroke-linecap="round"/><line x1="17" y1="15" x2="31" y2="15" stroke="#A7F3D0" stroke-width="2.2"/><line x1="19" y1="20" x2="29" y2="20" stroke="#A7F3D0" stroke-width="2.2"/><line x1="17" y1="25" x2="31" y2="25" stroke="#A7F3D0" stroke-width="2.2"/><circle cx="24" cy="36" r="3" fill="#6EE7B7"/>' },
      { id: "physics", labelEn: "Atom", labelHi: "भौतिकी", bg: "#1E3A8A", fg: "#DBEAFE", svg: '<ellipse cx="24" cy="24" rx="15" ry="6.5" fill="none" stroke="#60A5FA" stroke-width="2.2" transform="rotate(30 24 24)"/><ellipse cx="24" cy="24" rx="15" ry="6.5" fill="none" stroke="#38BDF8" stroke-width="2.2" transform="rotate(-30 24 24)"/><ellipse cx="24" cy="24" rx="15" ry="6.5" fill="none" stroke="#93C5FD" stroke-width="2.2" transform="rotate(90 24 24)"/><circle cx="24" cy="24" r="3.6" fill="#FACC15"/>' },
      { id: "chem", labelEn: "Flask", labelHi: "रसायन", bg: "#7C2D12", fg: "#FFEDD5", svg: '<path d="M19 10h10M21 10v8l-9 15a3 3 0 0 0 2.6 4.5h18.8A3 3 0 0 0 36 33l-9-15v-8" fill="none" stroke="#FDBA74" stroke-width="2.6" stroke-linejoin="round"/><path d="M15.5 29h17l3.2 5.2a1.8 1.8 0 0 1-1.5 2.8H13.8a1.8 1.8 0 0 1-1.5-2.8L15.5 29z" fill="#FB923C"/><circle cx="22" cy="25" r="1.6" fill="#FEF08A"/><circle cx="27" cy="22" r="1.3" fill="#FEF08A"/>' },
      { id: "math", labelEn: "Maths", labelHi: "गणित", bg: "#4C1D95", fg: "#EDE9FE", svg: '<text x="24" y="31" text-anchor="middle" fill="#C4B5FD" font-size="22" font-weight="900" font-family="serif">&pi;</text><circle cx="13" cy="14" r="2.2" fill="#F472B6"/><circle cx="35" cy="34" r="2.2" fill="#38BDF8"/>' },
      { id: "rocket", labelEn: "Topper", labelHi: "टॉपर", bg: "#9A3412", fg: "#FEF3C7", svg: '<path d="M24 9c6 5 8 12 8 19l-8 4-8-4c0-7 2-14 8-19z" fill="#FEF3C7"/><circle cx="24" cy="20" r="3.2" fill="#0F4C5C"/><path d="M16 25l-5 5 5 1M32 25l5 5-5 1" fill="#FB923C"/><path d="M21 33l3 6 3-6" fill="#FACC15"/>' },
      { id: "book", labelEn: "NCERT", labelHi: "NCERT", bg: "#0E7490", fg: "#CFFAFE", svg: '<path d="M10 14c5-2 10-1 14 2 4-3 9-4 14-2v20c-5-2-10-1-14 2-4-3-9-4-14-2V14z" fill="#ECFEFF"/><line x1="24" y1="16" x2="24" y2="36" stroke="#0E7490" stroke-width="2.2"/>' },
      { id: "owl", labelEn: "Night Owl", labelHi: "रात्रि अध्ययन", bg: "#1F2937", fg: "#FDE68A", svg: '<circle cx="24" cy="25" r="13" fill="#374151"/><circle cx="18.5" cy="23" r="4.5" fill="#FEF3C7"/><circle cx="29.5" cy="23" r="4.5" fill="#FEF3C7"/><circle cx="18.5" cy="23" r="2" fill="#111827"/><circle cx="29.5" cy="23" r="2" fill="#111827"/><path d="M22 28l2 3 2-3z" fill="#F59E0B"/>' }
    ];
    function renderPortalAvatarSvg(avatarId) {
      const av = PORTAL_AVATARS.find((a) => a.id === avatarId) || PORTAL_AVATARS[0];
      return `<svg viewBox="0 0 48 48" width="52" height="52" aria-hidden="true" style="display:block;flex-shrink:0;"><rect width="48" height="48" rx="14" fill="${av.bg}"/>${av.svg}</svg>`;
    }
    function getPortalSubjectAccent(subjectId) {
      const map = { biology: "#059669", physics: "#0284C7", chemistry: "#7C3AED", mathematics: "#D97706", english: "#E11D48", hindi: "#EA580C", urdu: "#0D9488" };
      return map[subjectId] || "#0F4C5C";
    }
    function renderPortalSubjectBadge(subjectId, useEn) {
      const id = String(subjectId || "").toLowerCase();
      const map = {
        physics: { en: "PHY", hi: "भौतिकी" },
        chemistry: { en: "CHEM", hi: "रसायन" },
        biology: { en: "BIO", hi: "जीव" },
        mathematics: { en: "MATH", hi: "गणित" },
        english: { en: "ENG", hi: "ENG" },
        hindi: { en: "HIN", hi: "हिंदी" },
        urdu: { en: "URD", hi: "اردو" }
      };
      const info = map[id] || { en: id.slice(0, 4).toUpperCase() || "SUB", hi: id.slice(0, 4).toUpperCase() || "विषय" };
      const lbl = fn.isUrduSubjectPortal(id) ? info.hi : useEn ? info.en : info.hi;
      const cls = map[id] ? `sub-ind-${id}` : "";
      return `<span class="sub-ind-badge ${cls}"><span class="sub-ind-swatch" aria-hidden="true"></span>${fn.esc(lbl)}</span>`;
    }
    function getPortalGreeting(isEn) {
      const hr = (/* @__PURE__ */ new Date()).getHours();
      if (hr < 12) return isEn ? "Good morning" : "सुप्रभात";
      if (hr < 17) return isEn ? "Good afternoon" : "नमस्कार";
      return isEn ? "Good evening" : "शुभ संध्या";
    }
    const portalAiModelStatus = {
      state: "RULE_BASED_ACTIVE",
      statusLabel: "Not Downloaded",
      progress: 0,
      downloadedMb: 0,
      totalMb: 180,
      modelTier: (function() {
        try {
          if (window.AndroidBridge && window.AndroidBridge.getAiModelTier) {
            return window.AndroidBridge.getAiModelTier() === "standard" ? "standard" : "lite";
          }
        } catch (_e) {
        }
        return "lite";
      })()
    };
    function refreshPortalAiModelStatusFromBridge(raw) {
      try {
        const src = raw || (window.AndroidBridge && window.AndroidBridge.getOfflineAiModelStatus ? window.AndroidBridge.getOfflineAiModelStatus() : "");
        if (!src) return;
        const d = typeof src === "string" ? JSON.parse(src) : src;
        if (!d || typeof d !== "object") return;
        if (d.state) portalAiModelStatus.state = String(d.state);
        if (d.statusLabel) portalAiModelStatus.statusLabel = String(d.statusLabel);
        if (Number.isFinite(Number(d.progress))) portalAiModelStatus.progress = Math.max(0, Math.min(100, Math.round(Number(d.progress))));
        if (Number.isFinite(Number(d.downloadedMb))) portalAiModelStatus.downloadedMb = Math.max(0, Math.round(Number(d.downloadedMb)));
        if (Number.isFinite(Number(d.totalMb || d.approxMb)) && Number(d.totalMb || d.approxMb) > 0) {
          portalAiModelStatus.totalMb = Math.round(Number(d.totalMb || d.approxMb));
        }
        if (d.modelTier === "lite" || d.modelTier === "standard") {
          portalAiModelStatus.modelTier = d.modelTier;
          state.portalOnboardingDraft.aiModelTier = d.modelTier;
        }
      } catch (_e) {
      }
    }
    const BIHAR_DISTRICTS_PORTAL = _SHARED_BIHAR_DISTRICTS.slice();
    function refreshPortalGoogleAuthSync() {
      try {
        if (window.AndroidBridge && typeof window.AndroidBridge.getGoogleAuthStateJson === "function") {
          const parsed = JSON.parse(window.AndroidBridge.getGoogleAuthStateJson() || "{}");
          if (parsed && typeof parsed.signedIn === "boolean") {
            const prevSignedIn = !!(state.portalGoogleAuth && state.portalGoogleAuth.signedIn);
            state.portalGoogleAuth = parsed;
            if (parsed.signedIn) {
              if (!prevSignedIn && state.portalAuthGateAutoOpened && state.portalAuthModalOpen) {
                state.portalAuthModalOpen = false;
                state.portalAuthGateAutoOpened = false;
                state.portalAuthGateJustSignedIn = true;
              }
              state.portalGuestMode = false;
              try {
                localStorage.removeItem(state.PORTAL_GUEST_MODE_KEY);
              } catch (_e) {
              }
            } else if (parsed.guestMode === true && !state.portalGuestMode) {
              state.portalGuestMode = true;
              try {
                localStorage.setItem(state.PORTAL_GUEST_MODE_KEY, "1");
              } catch (_e) {
              }
            }
            if (parsed.consentAccepted === true && !state.portalConsentDirty) {
              state.portalGuardianConsentChecked = true;
            }
          }
        }
      } catch (e) {
      }
    }
    function preservePortalAuthDraftInputs() {
      try {
        const nm = document.getElementById("portalAuthName");
        if (nm) state.portalAuthNameVal = String(nm.value || "");
        const em = document.getElementById("portalAuthEmail");
        if (em) state.portalAuthEmailVal = String(em.value || "");
        const ph = document.getElementById("portalAuthPhone");
        if (ph) state.portalPhoneNumberVal = String(ph.value || "");
        const dEm = document.getElementById("inpPortalDualOtpEmail");
        if (dEm) state.portalDualOtpEmailVal = String(dEm.value || "");
        const dPh = document.getElementById("inpPortalDualOtpPhone");
        if (dPh) state.portalDualOtpPhoneVal = String(dPh.value || "");
      } catch (_e) {
      }
    }
    function getPortalBaseRole() {
      refreshPortalGoogleAuthSync();
      const a = state.portalGoogleAuth || {};
      if (!a.signedIn) return "student";
      if (a.isOwner === true || String(a.role || "") === "owner") return "owner";
      if (a.isAdmin) return "admin";
      return String(a.role || "student");
    }
    function findPortalCustomRole(roleKey) {
      const slug = String(roleKey || "").indexOf("custom:") === 0 ? String(roleKey).slice(7) : String(roleKey || "");
      return (state.portalCustomRoles || []).find(function(r2) {
        return String(r2.roleId || r2.id || r2._docId || "") === slug;
      }) || null;
    }
    function getPortalAllowedViewAsRoles() {
      refreshPortalGoogleAuthSync();
      const a = state.portalGoogleAuth || {};
      if (!a.signedIn) return [];
      const base = getPortalBaseRole();
      const customDoc = base.indexOf("custom:") === 0 ? findPortalCustomRole(base) : null;
      const customCanSwitch = Boolean(customDoc && customDoc.permissions && customDoc.permissions.canUseViewAsSwitcher);
      if (base !== "owner" && base !== "admin" && base !== "tester" && !customCanSwitch) return [];
      const customs = (state.portalCustomRoles || []).map(function(r2) {
        const slug = String(r2.roleId || r2.id || r2._docId || "");
        return { id: "custom:" + slug, label: `${String(r2.icon || "🎭")} ${String(r2.label || r2.name || slug)}` };
      });
      const builtIns = [
        { id: "owner", label: "👑 Owner" },
        { id: "admin", label: "🛡️ Admin" },
        { id: "tutor", label: "👨‍🏫 Tutor" },
        { id: "mentor", label: "🧭 Mentor" },
        { id: "tester", label: "🧪 QA Tester" },
        { id: "topper", label: "⭐ Verified Topper" },
        { id: "student", label: "🎓 Student" }
      ];
      if (base === "owner") return builtIns.concat(customs);
      const allowedSet = new Set(
        base === "admin" ? state.portalViewAsPolicy.adminAllowedViewAs || fn.DEFAULT_PORTAL_VIEW_AS_POLICY.adminAllowedViewAs : base === "tester" ? state.portalViewAsPolicy.testerAllowedViewAs || fn.DEFAULT_PORTAL_VIEW_AS_POLICY.testerAllowedViewAs : ["student", "topper", base]
      );
      allowedSet.add(base);
      allowedSet.delete("owner");
      const out = builtIns.filter(function(b) {
        return allowedSet.has(b.id);
      });
      customs.forEach(function(c) {
        if (base === "admin" || allowedSet.has(c.id)) out.push(c);
      });
      return out;
    }
    function getPortalEffectiveRole() {
      const base = getPortalBaseRole();
      if (!state.portalRoleViewAs) return base;
      return getPortalAllowedViewAsRoles().some(function(x) {
        return x.id === state.portalRoleViewAs;
      }) ? state.portalRoleViewAs : base;
    }
    function applyPortalViewAsRole(nextRole) {
      let clean = String(nextRole || "").trim();
      if (clean && !getPortalAllowedViewAsRoles().some(function(x) {
        return x.id === clean;
      })) {
        clean = "";
      }
      state.portalRoleViewAs = clean;
      state.portalViewAsMenuOpen = false;
      try {
        if (clean) localStorage.setItem("abhyasos_view_as_role_v1", clean);
        else localStorage.removeItem("abhyasos_view_as_role_v1");
        if (clean) localStorage.setItem("abhyasos.viewAsPerspective.v1", JSON.stringify({ id: clean, role: clean === "owner" ? null : clean, track: null, at: Date.now() }));
        else localStorage.removeItem("abhyasos.viewAsPerspective.v1");
      } catch (_e) {
      }
      if (clean && clean !== "admin" && clean !== "owner") {
        state.portalAdminModalOpen = false;
      }
      if (MODE === "dashboard") fn.renderDashboard();
      else fn.renderPortalGlobalOverlays();
    }
    function renderPortalViewAsPillHtml() {
      if (MODE !== "dashboard") return "";
      if (state.activeTest || state.pendingExamPortal || state.pendingSprintPortal || fn.isPortalAuthGateRequired()) return "";
      const allowed = getPortalAllowedViewAsRoles();
      if (!allowed.length) return "";
      const base = getPortalBaseRole();
      const active = state.portalRoleViewAs || base;
      const activeMeta = allowed.find(function(x) {
        return x.id === active;
      }) || { label: active };
      return `
      <div class="viewas-pill-wrap no-print" id="portalViewAsPillWrap">
        <button type="button" class="viewas-pill" id="btnPortalViewAsPill" aria-expanded="${state.portalViewAsMenuOpen ? "true" : "false"}" aria-haspopup="true">👁️ ${fn.t("View As:", "व्यू:")} ${fn.esc(activeMeta.label)}</button>
        <div class="viewas-pill-menu" id="portalViewAsPillMenu" ${state.portalViewAsMenuOpen ? "" : "hidden"} role="menu">
          <button type="button" role="menuitem" class="viewas-pill-item ${!state.portalRoleViewAs ? "active" : ""}" data-portal-view-as="">↩ ${fn.t("My Real Role", "मेरी वास्तविक भूमिका")} (${fn.esc(base)})</button>
          ${allowed.map(function(item) {
        return `<button type="button" role="menuitem" class="viewas-pill-item ${state.portalRoleViewAs === item.id ? "active" : ""}" data-portal-view-as="${fn.esc(item.id)}">${fn.esc(item.label)}</button>`;
      }).join("")}
        </div>
      </div>
    `;
    }
    const PORTAL_STUDIO_RULES_TEMPLATES = {
      strict: [
        "rules_version = '2';",
        "service cloud.firestore {",
        "  match /databases/{database}/documents {",
        "    match /{document=**} { allow read, write: if false; }",
        "    function isSignedIn() { return request.auth != null; }",
        "    function isVerified() { return isSignedIn() && request.auth.token.email_verified == true; }",
        "    function isAdmin() { return isVerified() && exists(/databases/$(database)/documents/users/$(request.auth.uid)) && get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin'; }",
        "    match /app_config/{docId} { allow read: if true; allow write: if isAdmin(); }",
        "    match /system_config/{docId} { allow read, write: if isAdmin(); }",
        "    match /custom_roles/{roleId} { allow read: if isVerified(); allow write: if isAdmin(); }",
        "    match /users/{uid} {",
        "      allow get: if isVerified() && (request.auth.uid == uid || isAdmin());",
        "      allow list: if isAdmin();",
        "      allow create: if isVerified() && request.auth.uid == uid;",
        "      allow update: if isAdmin() || (isVerified() && request.auth.uid == uid);",
        "      allow delete: if false;",
        "      match /security_control/{docId} {",
        "        allow read: if isSignedIn() && (request.auth.uid == uid || isAdmin());",
        "        allow create, update: if isAdmin() || (isSignedIn() && request.auth.uid == uid && request.resource.data.status != 'approved' && request.resource.data.status != 'admin_released');",
        "        allow delete: if isAdmin();",
        "      }",
        "    }",
        "    match /uninstall_requests/{uid} { allow read, create, update: if isSignedIn() && (request.auth.uid == uid || isAdmin()); allow delete: if isAdmin(); }",
        "    match /crash_reports/{reportId} { allow create: if isSignedIn(); allow read, update, delete: if isAdmin(); }",
        "    match /question_overrides/{id} { allow read: if isSignedIn(); allow write: if isAdmin(); }",
        "    match /live_tests/{id} { allow read: if isSignedIn(); allow write: if isAdmin(); }",
        "    match /broadcasts/{id} { allow read: if isSignedIn(); allow write: if isAdmin(); }",
        "  }",
        "}"
      ].join("\n"),
      open: [
        "rules_version = '2';",
        "service cloud.firestore {",
        "  match /databases/{database}/documents {",
        "    function isSignedIn() { return request.auth != null; }",
        "    function isAdmin() { return isSignedIn() && exists(/databases/$(database)/documents/users/$(request.auth.uid)) && get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin'; }",
        "    match /{document=**} { allow read: if isSignedIn(); allow write: if isAdmin(); }",
        "  }",
        "}"
      ].join("\n"),
      maintenance: [
        "rules_version = '2';",
        "service cloud.firestore {",
        "  match /databases/{database}/documents {",
        "    function isAdmin() { return request.auth != null && exists(/databases/$(database)/documents/users/$(request.auth.uid)) && get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin'; }",
        "    match /{document=**} { allow read, write: if false; }",
        "    match /app_config/{docId} { allow read: if true; allow write: if isAdmin(); }",
        "    match /system_config/{docId} { allow read, write: if isAdmin(); }",
        "  }",
        "}"
      ].join("\n")
    };
    function portalSimpleHash(text) {
      let h = 2166136261;
      const s = String(text || "");
      for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
      }
      return h.toString(16).padStart(8, "0");
    }
    function renderPortalDemoBuilderHtml() {
      if (!state.portalDemoBuilderOpen) return "";
      const d = state.portalDemoStudent || {};
      return `
      <div class="demo-builder-card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <strong style="font-size:13px;">🎭 ${fn.t("Demo Student Builder (Isolated Local Sandbox)", "डेमो छात्र बिल्डर (स्थानीय सैंडबॉक्स)")}</strong>
          <button type="button" class="btn btn-sm" id="btnPortalCloseDemoBuilder">✕</button>
        </div>
        <div class="demo-builder-grid">
          <label style="font-size:11px;font-weight:700;">${fn.t("Student Name", "नाम")}
            <input type="text" id="inpPortalDemoName" value="${fn.esc(d.name || "Aarav Demo")}" style="width:100%;margin-top:3px;padding:7px 9px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:12px;" />
          </label>
          <label style="font-size:11px;font-weight:700;">${fn.t("Class / Track", "कक्षा / ट्रैक")}
            <select id="selPortalDemoTrack" style="width:100%;margin-top:3px;padding:7px 9px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:12px;">
              <option value="BSEB Class 12" ${d.track === "BSEB Class 12" ? "selected" : ""}>BSEB Class 12</option>
              <option value="CBSE Class 12" ${d.track === "CBSE Class 12" ? "selected" : ""}>CBSE Class 12</option>
              <option value="NEET / JEE / IISER" ${d.track === "NEET / JEE / IISER" ? "selected" : ""}>NEET / JEE / IISER</option>
              <option value="Class 6-10 Entrance" ${d.track === "Class 6-10 Entrance" ? "selected" : ""}>Class 6–10 Entrance</option>
            </select>
          </label>
          <label style="font-size:11px;font-weight:700;">${fn.t("Streak Days", "स्ट्रीक दिन")}
            <input type="number" id="inpPortalDemoStreak" min="0" max="365" value="${Number(d.streakDays != null ? d.streakDays : 14)}" style="width:100%;margin-top:3px;padding:7px 9px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:12px;" />
          </label>
          <label style="font-size:11px;font-weight:700;">${fn.t("Completed Chapters", "पूर्ण अध्याय")}
            <input type="number" id="inpPortalDemoChapters" min="0" max="60" value="${Number(d.chaptersCount != null ? d.chaptersCount : 12)}" style="width:100%;margin-top:3px;padding:7px 9px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:12px;" />
          </label>
          <label style="font-size:11px;font-weight:700;">${fn.t("Mock Exam Count", "मॉक टेस्ट संख्या")}
            <input type="number" id="inpPortalDemoTests" min="0" max="25" value="${Number(d.testsCount != null ? d.testsCount : 5)}" style="width:100%;margin-top:3px;padding:7px 9px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:12px;" />
          </label>
          <label style="font-size:11px;font-weight:700;">${fn.t("Avg Mock Score %", "औसत स्कोर %")}
            <input type="number" id="inpPortalDemoScore" min="20" max="100" value="${Number(d.avgScore != null ? d.avgScore : 86)}" style="width:100%;margin-top:3px;padding:7px 9px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:12px;" />
          </label>
        </div>
        <div class="demo-builder-actions">
          <button type="button" class="btn btn-primary btn-sm" id="btnPortalSeedDemoStudent">🚀 ${fn.t("Seed & Preview Student", "सीड करें व देखें")}</button>
          <button type="button" class="btn btn-sm" id="btnPortalResetDemoStudent">🔄 ${fn.t("Reset & Restore Real Data", "रीसेट करें")}</button>
        </div>
        <div style="font-size:10.8px;color:var(--muted);margin-top:6px;">${fn.t("Real progress is backed up locally and restored automatically when you exit Demo mode.", "आपकी वास्तविक प्रगति सुरक्षित बैकअप रहती है।")}</div>
      </div>
    `;
    }
    function seedPortalDemoStudentData(opts) {
      try {
        if (!localStorage.getItem(fn.PORTAL_DEMO_BACKUP_KEY)) {
          localStorage.setItem(fn.PORTAL_DEMO_BACKUP_KEY, JSON.stringify({
            analyticsJson: JSON.stringify(state.analytics),
            completedChaptersRaw: localStorage.getItem(state.COMPLETED_CHAPTERS_STORAGE_KEY) || "{}",
            activeDatesRaw: localStorage.getItem(state.ACTIVE_STUDY_DATES_KEY) || "[]"
          }));
        }
      } catch (_e) {
      }
      const streakDays = Math.max(0, Math.min(365, Number(opts.streakDays || 14)));
      const chaptersCount = Math.max(0, Math.min(60, Number(opts.chaptersCount || 12)));
      const testsCount = Math.max(0, Math.min(25, Number(opts.testsCount || 5)));
      const avgScore = Math.max(20, Math.min(100, Number(opts.avgScore || 86)));
      const subs = fn.loadSubjectsIndex();
      const chMap = {};
      let seededCh = 0;
      subs.forEach(function(s) {
        (s.chapterSummaries || []).forEach(function(ch) {
          if (seededCh < chaptersCount) {
            chMap[`${s.id}:${ch.id}`] = true;
            seededCh++;
          }
        });
      });
      try {
        localStorage.setItem(state.COMPLETED_CHAPTERS_STORAGE_KEY, JSON.stringify(chMap));
      } catch (_e) {
      }
      const dates = [];
      const now = /* @__PURE__ */ new Date();
      for (let i = Math.min(30, Math.max(1, streakDays)) - 1; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        dates.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
      }
      try {
        localStorage.setItem(state.ACTIVE_STUDY_DATES_KEY, JSON.stringify(dates));
      } catch (_e) {
      }
      const hist = [];
      const subPool = ["biology", "physics", "chemistry", "mathematics"];
      for (let tIdx = 0; tIdx < testsCount; tIdx++) {
        const sid = subPool[tIdx % subPool.length];
        const pct = Math.max(25, Math.min(100, avgScore + (tIdx % 3 - 1) * 4));
        const maxM = sid === "mathematics" ? 100 : 70;
        const sc = Math.round(pct / 100 * maxM);
        const dt = new Date(Date.now() - (testsCount - tIdx) * 864e5);
        hist.push({
          id: "demo_hist_" + (tIdx + 1),
          title: `Demo Mock #${tIdx + 1} (${sid.toUpperCase()})`,
          subjectId: sid,
          subjectHindi: sid.toUpperCase(),
          date: dt.toISOString(),
          timestampIso: dt.toISOString(),
          score: sc,
          maxMarks: maxM,
          percentage: pct,
          accuracyPct: pct,
          questionsAttempted: 35,
          modeTag: "demo"
        });
      }
      state.analytics.streakDays = streakDays;
      state.analytics.streak = streakDays;
      state.analytics.history = hist;
      state.analytics.lastStudyDate = fn.getTodayLocalIsoPortal();
      fn.persistAnalytics();
      state.portalDemoStudent = {
        active: true,
        name: String(opts.name || "Demo Student").trim() || "Demo Student",
        track: String(opts.track || "BSEB Class 12"),
        streakDays,
        chaptersCount: seededCh,
        testsCount,
        avgScore
      };
      try {
        localStorage.setItem(fn.PORTAL_DEMO_STUDENT_KEY, JSON.stringify(state.portalDemoStudent));
      } catch (_e) {
      }
      state.portalDemoBuilderOpen = false;
      applyPortalViewAsRole("student");
      fn.showPortalToast(fn.t("🎭 Demo Student seeded & active!", "🎭 डेमो छात्र डेटा सक्रिय!"), "ok");
    }
    function resetPortalDemoStudentData() {
      try {
        const raw = localStorage.getItem(fn.PORTAL_DEMO_BACKUP_KEY);
        if (raw) {
          const b = JSON.parse(raw);
          if (b.analyticsJson) {
            state.analytics = JSON.parse(b.analyticsJson);
            fn.persistAnalytics();
          }
          if (b.completedChaptersRaw != null) {
            localStorage.setItem(state.COMPLETED_CHAPTERS_STORAGE_KEY, b.completedChaptersRaw);
          }
          if (b.activeDatesRaw != null) {
            localStorage.setItem(state.ACTIVE_STUDY_DATES_KEY, b.activeDatesRaw);
          }
          localStorage.removeItem(fn.PORTAL_DEMO_BACKUP_KEY);
        }
        localStorage.removeItem(fn.PORTAL_DEMO_STUDENT_KEY);
      } catch (_e) {
      }
      state.portalDemoStudent = null;
      state.portalDemoBuilderOpen = false;
      applyPortalViewAsRole("");
      fn.showPortalToast(fn.t("✓ Demo cleared — real progress restored.", "✓ डेमो हटाया गया — वास्तविक डेटा बहाल।"), "ok");
    }
    function renderPortalKpiCellHtml(val, lbl, opts) {
      const o = opts || {};
      const cls = o.roleStyle ? "role-kpi-card" : "dash-kpi-cell";
      const valBase = o.roleStyle ? "role-kpi-val" : "dash-kpi-val";
      const lblBase = o.roleStyle ? "role-kpi-lbl" : "dash-kpi-lbl";
      const valCls = o.variant ? `${valBase} ${o.variant}` : valBase;
      const innerVal = o.skeleton ? `<span class="kpi-skeleton" role="status" aria-label="${fn.esc(fn.t("Loading", "लोड हो रहा है"))}"></span>` : fn.esc(val);
      const inner = `<div class="${valCls}">${innerVal}</div><div class="${lblBase}">${fn.esc(lbl)}</div>`;
      if (o.buttonId) {
        return `<button type="button" class="${cls} interactive" id="${fn.esc(o.buttonId)}">${inner}</button>`;
      }
      return `<div class="${cls}">${inner}</div>`;
    }
    function renderPortalKpiGridHtml(cells, gridClass) {
      return `<div class="${gridClass || "role-kpi-grid"}">${cells.join("")}</div>`;
    }
    function renderPortalRoleActionsRowHtml(itemsHtml) {
      return itemsHtml ? `<div class="role-actions-row">${itemsHtml}</div>` : "";
    }
    function renderPortalChartWrapHtml(title, metaHtml, svgHtml, extraStyle) {
      const styleAttr = extraStyle ? ` style="${extraStyle}"` : "";
      return `
      <div class="dash-svg-chart-wrap"${styleAttr}>
        <div class="dash-svg-chart-head">
          <span class="dash-svg-chart-title">${title}</span>
          <span class="dash-svg-chart-meta">${metaHtml}</span>
        </div>
        ${svgHtml}
      </div>
    `;
    }
    function renderPortalRoleFrontPageHtml() {
      refreshPortalGoogleAuthSync();
      const a = state.portalGoogleAuth || {};
      if (!a.signedIn) return "";
      const baseRole = getPortalBaseRole();
      if (baseRole === "student" || baseRole === "topper") return "";
      const activeRole = getPortalEffectiveRole();
      const demoBanner = state.portalDemoStudent && state.portalDemoStudent.active ? `
      <div class="demo-builder-banner">
        <span>🎭 ${fn.t("Demo Student Active:", "डेमो छात्र सक्रिय:")} <strong>${fn.esc(state.portalDemoStudent.name)}</strong> · ${fn.esc(state.portalDemoStudent.track)} · 🔥 ${state.portalDemoStudent.streakDays}d</span>
        <button type="button" class="btn btn-sm" id="btnPortalExitDemoStudent">↩ ${fn.t("Exit & Restore Real Data", "डेमो बंद करें")}</button>
      </div>
    ` : "";
      if (state.portalDemoStudent && state.portalDemoStudent.active) {
        return demoBanner;
      }
      if (activeRole === "student" || activeRole === "topper") {
        return `${demoBanner}<section class="countdown-card" style="margin-bottom:10px;">
        <div class="countdown-head">
          <div style="min-width:0;">
            <div class="countdown-kicker">👁️ ${activeRole === "topper" ? fn.t("Viewing as Verified Topper", "टॉपर व्यू में देख रहे हैं") : fn.t("Viewing as Student", "छात्र व्यू में देख रहे हैं")}</div>
            <div class="countdown-sub">${fn.esc(a.displayName || a.email || "")} · ${fn.esc(baseRole)}</div>
          </div>
          <button type="button" class="btn btn-sm" data-portal-view-as="">↩ ${fn.t("Back to Role", "Role पर लौटें")}</button>
        </div>
      </section>`;
      }
      const customDoc = activeRole.indexOf("custom:") === 0 ? findPortalCustomRole(activeRole) : null;
      if (a.isAdmin || activeRole === "admin" || activeRole === "owner" || activeRole === "mentor" || !!customDoc) {
        if (!state.portalAdminLoading && !state.portalAdminAttempted) {
          state.portalAdminAttempted = true;
          if (window.AndroidBridge && typeof window.AndroidBridge.adminFetchDashboard === "function") {
            state.portalAdminLoading = true;
            queueMicrotask(function() {
              try {
                window.AndroidBridge.adminFetchDashboard();
                if (window.AndroidBridge && typeof window.AndroidBridge.adminFetchSystemHealth === "function") {
                  state.portalAdminHealth.loading = true;
                  window.AndroidBridge.adminFetchSystemHealth("startup_health");
                  if (window.AndroidBridge && typeof window.AndroidBridge.adminFetchJobStatus === "function") {
                    state.portalAdminJobs.loading = true;
                    window.AndroidBridge.adminFetchJobStatus("startup_jobs");
                  }
                }
              } catch (_e) {
                state.portalAdminLoading = false;
                if (MODE === "dashboard") fn.renderDashboard();
              }
            });
          }
        }
      }
      const users = state.portalAdminData.users || [];
      const crashes = state.portalAdminData.crashReports || [];
      const openCrashes = crashes.filter(function(c) {
        return String(c.status || "open") === "open";
      }).length;
      const uninstallQueue = state.portalAdminData.uninstallRequests || [];
      const pendingUninstall = uninstallQueue.filter(function(u) {
        return String(u.status || "requested") === "requested";
      }).length;
      const overridesCount = Object.keys(getAdminQuestionOverridesMap() || {}).length;
      const waOn = state.portalAuthSettings.whatsappOtpEnabled === true;
      const kpiCard = function(val, lbl) {
        return renderPortalKpiCellHtml(val, lbl, { roleStyle: true });
      };
      const usersKpiHtml = function(lbl) {
        return renderPortalKpiCellHtml(String(users.length), lbl, {
          roleStyle: true,
          skeleton: state.portalAdminLoading && users.length === 0
        });
      };
      const name = a.displayName || a.email || fn.t("User", "उपयोगकर्ता");
      const titles = {
        admin: fn.t("🛡️ Admin Command Dashboard", "🛡️ एडमिन कमांड डैशबोर्ड"),
        owner: fn.t("👑 Owner Command Center", "👑 ओनर कमांड सेंटर"),
        tutor: fn.t("👨‍🏫 Tutor Studio Dashboard", "👨‍🏫 ट्यूटर स्टूडियो डैशबोर्ड"),
        mentor: fn.t("🧭 Mentor Batch Dashboard", "🧭 मेंटर बैच डैशबोर्ड"),
        tester: fn.t("🧪 QA Tester Lab", "🧪 QA टेस्टर लैब")
      };
      const title = customDoc ? `${String(customDoc.icon || "🎭")} ${String(customDoc.label || customDoc.name || activeRole)} ${fn.t("Dashboard", "डैशबोर्ड")}` : titles[activeRole] || fn.t("📊 Role Dashboard", "📊 रोल डैशबोर्ड");
      let kpiGrid = "";
      let extraControls = "";
      if (activeRole === "tutor") {
        const topicStats = state.quickRev && state.quickRev.topicStats || {};
        const covOf = function(sid) {
          const list = Object.values(topicStats).filter(function(x) {
            return x && x.subjectId === sid && x.total > 0;
          });
          if (!list.length) return "0%";
          const cor = list.reduce(function(s, x) {
            return s + (x.correct || 0);
          }, 0);
          const tot = list.reduce(function(s, x) {
            return s + (x.total || 0);
          }, 0);
          return (tot ? Math.round(cor / tot * 100) : 0) + "%";
        };
        kpiGrid = renderPortalKpiGridHtml([
          kpiCard(covOf("physics"), fn.t("Physics Mastery", "भौतिकी प्रवीणता")),
          kpiCard(covOf("chemistry"), fn.t("Chemistry Mastery", "रसायन प्रवीणता")),
          kpiCard(covOf("biology"), fn.t("Biology Mastery", "जीव विज्ञान प्रवीणता")),
          kpiCard(String(overridesCount), fn.t("Edited / Custom Qs", "संशोधित प्रश्न"))
        ]);
        extraControls = `
        ${renderPortalRoleActionsRowHtml(`
          <button type="button" class="btn btn-sm" data-portal-tutor-quiz="physics">⚡ ${fn.t("Physics Quiz", "भौतिकी क्विज़")}</button>
          <button type="button" class="btn btn-sm" data-portal-tutor-quiz="chemistry">🧪 ${fn.t("Chemistry Quiz", "रसायन क्विज़")}</button>
          <button type="button" class="btn btn-sm" data-portal-tutor-quiz="biology">🧬 ${fn.t("Biology Quiz", "जीव विज्ञान क्विज़")}</button>
          <button type="button" class="btn btn-sm" data-portal-tutor-quiz="mathematics">📐 ${fn.t("Maths Quiz", "गणित क्विज़")}</button>
          <button type="button" class="btn btn-primary btn-sm" id="btnPortalToggleTutorGen">📝 ${fn.t("Tutor Question Generator", "प्रश्न जनरेटर")}</button>
          ${a.isAdmin ? `<button type="button" class="btn btn-sm" data-portal-role-admin-tab="questions">📚 ${fn.t("Question Bank", "प्रश्न बैंक")}</button>` : ""}
        `)}
        ${state.portalTutorBuilderOpen ? `
          <div class="admin-card-box" style="margin-top:10px;">
            <div style="font-weight:800;font-size:12.5px;margin-bottom:6px;">📝 ${fn.t("Quick Tutor MCQ Generator", "त्वरित MCQ निर्माण")}</div>
            <div class="admin-subgrid" style="margin-bottom:6px;">
              <select id="selTutorGenSub" style="padding:7px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font-size:12px;">
                <option value="biology">${fn.t("Biology", "जीव विज्ञान")}</option><option value="physics">${fn.t("Physics", "भौतिकी")}</option><option value="chemistry">${fn.t("Chemistry", "रसायन विज्ञान")}</option><option value="mathematics">${fn.t("Mathematics", "गणित")}</option>
              </select>
              <input type="number" id="inpTutorGenCh" min="1" max="20" value="1" placeholder="${fn.t("Chapter #", "अध्याय #")}" style="padding:7px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font-size:12px;" />
            </div>
            <input type="text" id="inpTutorGenQ" placeholder="${fn.t("Enter MCQ question...", "MCQ प्रश्न लिखें...")}" style="width:100%;padding:7px 9px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font-size:12px;margin-bottom:6px;" />
            <div class="admin-subgrid" style="margin-bottom:6px;">
              <input type="text" id="inpTutorGenO0" placeholder="${fn.t("Option A", "विकल्प A")}" style="padding:6px 8px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font-size:12px;" />
              <input type="text" id="inpTutorGenO1" placeholder="${fn.t("Option B", "विकल्प B")}" style="padding:6px 8px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font-size:12px;" />
              <input type="text" id="inpTutorGenO2" placeholder="${fn.t("Option C", "विकल्प C")}" style="padding:6px 8px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font-size:12px;" />
              <input type="text" id="inpTutorGenO3" placeholder="${fn.t("Option D", "विकल्प D")}" style="padding:6px 8px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font-size:12px;" />
            </div>
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
              <select id="selTutorGenAns" style="padding:6px 8px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font-size:12px;">
                <option value="0">${fn.t("Ans: A", "उत्तर: A")}</option><option value="1">${fn.t("Ans: B", "उत्तर: B")}</option><option value="2">${fn.t("Ans: C", "उत्तर: C")}</option><option value="3">${fn.t("Ans: D", "उत्तर: D")}</option>
              </select>
              <button type="button" class="btn btn-primary btn-sm" id="btnPortalTutorSaveQ">💾 ${fn.t("Save Question", "प्रश्न सहेजें")}</button>
              <span class="fb-cell-sub" style="font-size:11px;">${fn.esc(state.portalTutorDraftStatus)}</span>
            </div>
          </div>
        ` : ""}
      `;
      } else if (activeRole === "mentor") {
        const wb = state.portalDigitalWellbeingReport || {};
        const lowStreak = users.filter(function(u) {
          return Number(u.streakDays || 0) > 0 && Number(u.streakDays || 0) < 3;
        }).length;
        const weakList = Object.values(state.quickRev && state.quickRev.topicStats || {}).filter(function(x) {
          return x && x.total > 0 && x.correct / x.total < 0.6;
        }).slice(0, 4);
        kpiGrid = renderPortalKpiGridHtml([
          usersKpiHtml(fn.t("Batch Students", "बैच छात्र")),
          kpiCard(String(lowStreak), fn.t("Low-Streak Alerts", "कम स्ट्रीक अलर्ट")),
          kpiCard(String(weakList.length), fn.t("Weak Topics", "कमज़ोर टॉपिक")),
          kpiCard(wb.focusIndex24h != null ? wb.focusIndex24h + "/100" : "—", fn.t("Focus Index", "फ़ोकस सूचकांक"))
        ]);
        const mentorBatchHint = state.portalAdminLoading && users.length === 0 ? fn.t("Loading batch students…", "बैच छात्र लोड हो रहे हैं…") : users.length === 0 ? fn.t("No batch students loaded yet. Tap Refresh Batch to check.", "अभी कोई बैच छात्र लोड नहीं है। जाँचने के लिए बैच रीफ़्रेश करें।") : "";
        extraControls = `
        <div class="admin-card-box" style="margin-top:9px;">
          <div style="font-weight:800;font-size:12px;margin-bottom:5px;">📣 ${fn.t("Mentor Batch Broadcast", "मेंटर बैच ब्रॉडकास्ट")}</div>
          ${mentorBatchHint ? `<div style="font-size:11px;color:var(--muted);margin-bottom:6px;">${fn.esc(mentorBatchHint)}</div>` : ""}
          <textarea id="txtPortalMentorBroadcast" rows="2" placeholder="${fn.t("Send daily study nudge or target reminder to batch...", "बैच के लिए संदेश लिखें...")}" style="width:100%;padding:7px 9px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:12px;"></textarea>
          ${renderPortalRoleActionsRowHtml(`
            <button type="button" class="btn btn-primary btn-sm" id="btnPortalMentorBroadcast">📣 ${fn.t("Save / Send Broadcast", "ब्रॉडकास्ट भेजें")}</button>
            ${a.isAdmin ? `<button type="button" class="btn btn-sm" id="btnPortalMentorRefreshBatch">🔄 ${fn.t("Refresh Batch", "बैच रीफ़्रेश")}</button>` : ""}
            <span style="font-size:11px;font-weight:700;color:var(--brand);">${fn.esc(state.portalMentorBroadcastStatus)}</span>
          `)}
        </div>
      `;
      } else if (activeRole === "tester") {
        const flags = [
          `Google Auth: ${state.portalAuthSettings.googleAuthEnabled ? "ON" : "OFF"}`,
          `Email Auth: ${state.portalAuthSettings.emailAuthEnabled ? "ON" : "OFF"}`,
          `WhatsApp OTP: ${waOn ? "ON" : "OFF"}`,
          `Phone SMS: ${state.portalAuthSettings.phoneSmsEnabled ? "ON" : "OFF"}`,
          `${fn.t("Focus Gate", "फ़ोकस गेट")}: ${state.portalRequirePhoneFocus ? "ON" : "OFF"}`
        ];
        kpiGrid = renderPortalKpiGridHtml([
          kpiCard(String(openCrashes), fn.t("Open Crashes", "सक्रिय क्रैश")),
          kpiCard(waOn ? "ON" : "OFF", "WhatsApp OTP"),
          kpiCard(state.portalRequirePhoneFocus ? "ON" : "OFF", fn.t("Focus Gate", "फ़ोकस गेट")),
          kpiCard(String(state.portalCustomRoles.length), fn.t("Custom Roles", "कस्टम रोल"))
        ]);
        extraControls = `
        ${renderPortalRoleActionsRowHtml(flags.map(function(f) {
          return `<span class="role-flag-pill">🚩 ${fn.esc(f)}</span>`;
        }).join(""))}
        ${renderPortalRoleActionsRowHtml(`
          <button type="button" class="btn btn-sm" id="btnPortalSimulateCrash">🧪 ${fn.t("Crash Sim", "क्रैश सिम्युलेटर")}</button>
          <button type="button" class="btn btn-sm" id="btnPortalTesterToggleFocusFlag">🎛️ ${fn.t("Toggle Focus Flag", "फ़ोकस फ़्लैग बदलें")}</button>
          <button type="button" class="btn btn-sm" id="btnPortalToggleDemoBuilder">🎭 ${fn.t("Demo Student Builder", "डेमो छात्र बिल्डर")}</button>
          <button type="button" class="btn btn-sm" data-portal-view-as="student">🎓 ${fn.t("View as Student", "छात्र व्यू")}</button>
        `)}
        ${state.portalTesterFlagMsg ? `<div style="font-size:11px;font-weight:700;color:var(--brand);margin-top:6px;">${fn.esc(state.portalTesterFlagMsg)}</div>` : ""}
        ${renderPortalDemoBuilderHtml()}
      `;
      } else if (customDoc) {
        const perms = customDoc.permissions || {};
        const grantedKeys = Object.keys(perms).filter(function(k) {
          return perms[k] === true;
        });
        kpiGrid = renderPortalKpiGridHtml([
          kpiCard(String(grantedKeys.length), fn.t("Capabilities", "क्षमताएँ")),
          kpiCard(String(customDoc.trackScope || fn.t("All", "सभी")), fn.t("Track Scope", "ट्रैक सीमा")),
          kpiCard(String(customDoc.frontPageMode || "custom"), fn.t("Workspace Mode", "कार्यक्षेत्र मोड")),
          usersKpiHtml(fn.t("Active Users", "सक्रिय छात्र"))
        ]);
        extraControls = `
        ${renderPortalRoleActionsRowHtml(grantedKeys.map(function(k) {
          return `<span class="role-badge-pill">✓ ${fn.esc(k)}</span>`;
        }).join("") || `<span style="font-size:11px;color:var(--muted);">${fn.t("No capabilities toggled yet.", "कोई क्षमता सक्रिय नहीं।")}</span>`)}
        ${renderPortalRoleActionsRowHtml(`
          ${perms.canEditQuestions ? `<button type="button" class="btn btn-sm" data-portal-role-admin-tab="questions">📚 ${fn.t("Questions", "प्रश्न")}</button>` : ""}
          ${perms.canLaunchLiveTests ? `<button type="button" class="btn btn-sm" data-portal-role-admin-tab="tests">🔴 ${fn.t("Live Tests", "लाइव टेस्ट")}</button>` : ""}
          ${perms.canViewCrashReports ? `<button type="button" class="btn btn-sm" data-portal-role-admin-tab="crashes">🐞 ${fn.t("Crashes", "क्रैश")}</button>` : ""}
          ${perms.canEditFirebaseRules ? `<button type="button" class="btn btn-sm" data-portal-role-admin-tab="studio">🔥 ${fn.t("Firebase Studio", "Firebase स्टूडियो")}</button>` : ""}
          ${perms.canCreateRoles ? `<button type="button" class="btn btn-sm" data-portal-role-admin-tab="roles">🎭 ${fn.t("Role Architect", "रोल प्रबंधन")}</button>` : ""}
          ${perms.canApproveUninstall ? `<button type="button" class="btn btn-sm" data-portal-role-admin-tab="uninstall">🔒 ${fn.t("Uninstall Queue", "अनइंस्टॉल कतार")}</button>` : ""}
          <button type="button" class="btn btn-sm" data-portal-view-as="student">🎓 ${fn.t("View as Student", "छात्र व्यू")}</button>
        `)}
      `;
      } else if (a.isAdmin || activeRole === "admin" || activeRole === "owner") {
        kpiGrid = renderPortalKpiGridHtml([
          usersKpiHtml(fn.t("Active Users", "सक्रिय छात्र")),
          kpiCard(String(pendingUninstall), fn.t("Uninstall Queue", "अनइंस्टॉल कतार")),
          kpiCard(String(openCrashes), fn.t("Open Crashes", "सक्रिय क्रैश")),
          kpiCard(waOn ? "WA ON" : "Email+Google", fn.t("Auth Gateway", "लॉगिन गेटवे"))
        ]);
        extraControls = `
        ${renderPortalRoleActionsRowHtml(`
          <button type="button" class="btn btn-sm" data-portal-role-admin-tab="studio">🔥 ${fn.t("Firebase Studio", "Firebase स्टूडियो")}</button>
          <button type="button" class="btn btn-sm" data-portal-role-admin-tab="roles">🎭 ${fn.t("Role Architect", "रोल प्रबंधन")}</button>
          <button type="button" class="btn btn-sm" data-portal-role-admin-tab="auth">🔐 ${fn.t("Auth & OTP", "लॉगिन व OTP")}</button>
          <button type="button" class="btn btn-sm" data-portal-role-admin-tab="updates">🏪 ${fn.t("Update Router", "अपडेट राउटर")}</button>
          <button type="button" class="btn btn-sm" data-portal-role-admin-tab="uninstall">🔒 ${fn.t("Uninstall Queue", "अनइंस्टॉल")} (${pendingUninstall})</button>
          <button type="button" class="btn btn-sm" id="btnPortalToggleDemoBuilder">🎭 ${fn.t("Demo Student Builder", "डेमो छात्र बिल्डर")}</button>
          <button type="button" class="btn btn-sm" data-portal-view-as="student">🎓 ${fn.t("View as Student", "छात्र व्यू")}</button>
        `)}
        ${renderPortalDemoBuilderHtml()}
        ${renderPortalAdminSystemHealthHtml()}
        ${renderPortalAdminJobStatusHtml()}
      `;
      }
      return `${demoBanner}<section class="countdown-card" style="margin-bottom:10px;">
      <div class="countdown-head">
        <div style="min-width:0;">
          <div class="countdown-kicker">${fn.esc(title)}</div>
          <div class="countdown-sub">${fn.esc(name)} · ${fn.esc(activeRole)}</div>
        </div>
        <div style="display:flex;gap:6px;align-items:center;flex-shrink:0;">
          ${a.isAdmin && window.AndroidBridge && typeof window.AndroidBridge.adminFetchDashboard === "function" ? `<button type="button" class="btn btn-sm" id="btnPortalRoleRefreshAdmin" title="${fn.t("Refresh users & live data", "उपयोगकर्ता व लाइव डेटा रीफ़्रेश करें")}">${state.portalAdminLoading ? "⏳" : "🔄"}</button>` : ""}
          ${a.isAdmin ? `<button type="button" class="btn btn-primary btn-sm" id="btnPortalOpenAdmin">👑 ${fn.t("Admin Panel", "एडमिन पैनल")}</button>` : ""}
        </div>
      </div>
      ${kpiGrid}
      ${extraControls}
    </section>`;
    }
    function formatAdminProbeError(rawErr) {
      const s = String(rawErr || "").trim();
      if (!s) return "";
      if (s.includes("(404)") || s.includes("Endpoint not available")) {
        return fn.t("Health endpoint not deployed on live server (HTTP 404).", "लाइव सर्वर पर हेल्थ एंडपॉइंट डिप्लॉय नहीं है (HTTP 404)।");
      }
      if (s.includes("(401)") || s.includes("Authentication required")) {
        return fn.t("Admin session token missing or expired — please sign in again (HTTP 401).", "एडमिन सेशन टोकन अनुपलब्ध या समाप्त — कृपया दोबारा साइन इन करें (HTTP 401)।");
      }
      return s;
    }

    function renderPortalAdminJobStatusHtml() {
      const j = state.portalAdminJobs || {};
      const jobs = Array.isArray(j.jobs) ? j.jobs : [];
      const ok = j.ok === true;
      const badge = ok ? "✅" : (jobs.length ? "⚠" : "➖");
      const title = ok ? fn.t("Background Jobs Healthy", "बैकग्राउंड जॉब्स ठीक") : fn.t("Background Jobs Unavailable", "बैकग्राउंड जॉब्स अनुपलब्ध");
      const loading = j.loading === true ? '<div style="font-size:12px;color:var(--muted);">Loading job status…</div>' : "";
      const errMsgClean = formatAdminProbeError(j.error);
      const err = errMsgClean ? '<div style="font-size:12px;color:#b00020;margin-top:4px;">' + fn.esc(errMsgClean) + '</div>' : "";
      const rows = jobs.map(function(job) {
        const st = String(job.status || "never_run").toLowerCase();
        const alert = job.alert ? " [" + fn.esc(String(job.alert)) + "]" : "";
        const icon = st === "ok" ? "✅" : (st === "failed" ? "❌" : "⚠");
        const lastRun = job.lastRun ? " · " + fn.esc(String(job.lastRun)) : "";
        const lastFinished = job.lastFinished ? " · finished " + fn.esc(String(job.lastFinished)) : "";
        const retries = job.retries != null ? " · retries: " + String(job.retries) : "";
        const errMsg = job.lastError ? " — " + fn.esc(String(job.lastError)) : "";
        return '<div style="display:flex;justify-content:space-between;font-size:12px;padding:4px 6px;border-bottom:1px solid var(--border);">' +
          '<span>' + icon + ' ' + fn.esc(String(job.name || "job")) + fn.esc(alert) + '</span>' +
          '<span style="font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + fn.esc(st) + lastRun + lastFinished + retries + errMsg + '</span>' +
          '</div>';
      }).join("");
      return '<div class="admin-card-box" style="margin-top:10px;">' +
        '<div style="font-weight:800;font-size:12.5px;margin-bottom:6px;">' + badge + ' ' + fn.esc(title) + '</div>' +
        loading +
        '<div style="font-size:11px;color:var(--muted);">' + (jobs.length ? jobs.length + " jobs" : "no jobs") + '</div>' +
        '<div style="max-height:180px;overflow-y:auto;border:1px solid var(--border);border-radius:8px;background:var(--bg);">' + rows + '</div>' +
        err +
        '</div>';
    }

    function renderPortalAdminSystemHealthHtml() {
      const h = state.portalAdminHealth || {};
      const checks = Array.isArray(h.checks) ? h.checks : [];
      const ok = h.ok === true;
      const badge = ok ? "\u2705" : (checks.length ? "\u26a0" : "\u2796");
      const title = ok ? fn.t("System Health OK", "सिस्टम ठीक") : fn.t("System Health Unavailable", "सिस्टम अनुपलब्ध");
      const rows = checks.map(function(c) {
        const st = String(c.status || "down").toLowerCase();
        const icon = st === "ok" ? "\u2705" : (st === "degraded" ? "\u26a0" : "\u274c");
        const lat = typeof c.latencyMs === "number" && c.latencyMs >= 0 ? " (" + c.latencyMs + " ms)" : "";
        const detail = c.detail ? " \u2014 " + fn.esc(String(c.detail)) : "";
        return '<div style="display:flex;justify-content:space-between;font-size:12px;padding:4px 6px;border-bottom:1px solid var(--border);">' +
          '<span>' + icon + ' ' + fn.esc(String(c.name || "check")) + '</span>' +
          '<span style="font-weight:800;">' + fn.esc(st) + lat + detail + '</span>' +
          '</div>';
      }).join("");
      const loading = h.loading === true ? '<div style="font-size:12px;color:var(--muted);">Loading system health…</div>' : "";
      const errClean = formatAdminProbeError(h.error);
      const err = errClean ? '<div style="font-size:12px;color:#b00020;margin-top:4px;">' + fn.esc(errClean) + '</div>' : "";
      return '<div class="admin-card-box" style="margin-top:10px;">' +
        '<div style="font-weight:800;font-size:12.5px;margin-bottom:6px;">' + badge + ' ' + fn.esc(title) + '</div>' +
        loading +
        '<div style="font-size:11px;color:var(--muted);">' + (checks.length ? checks.length + " " + (checks.length === 1 ? fn.t("check", "चेक") : fn.t("checks", "चेक")) : fn.t("no_checks", "कोई चेक नहीं")) + '</div>' +
        '<div style="max-height:180px;overflow-y:auto;border:1px solid var(--border);border-radius:8px;background:var(--bg);">' + rows + '</div>' +
        err +
        '</div>';
    }

    function formatPortalFirestoreError(raw, fallback) {
      const msg = String(raw || "").trim();
      const lower = msg.toLowerCase();
      if (lower.includes("permission-denied") || lower.includes("permission_denied") || lower.includes("insufficient permissions") || lower.includes("403")) {
        return fn.t("Permission denied — verify admin sign-in and Firestore rules.", "अनुमति अस्वीकृत — एडमिन साइन-इन और Firestore नियम जांचें।");
      }
      if (lower.includes("not-found") || lower.includes("not_found") || lower.includes("404")) {
        return fn.t("Requested cloud record was not found.", "अनुरोधित क्लाउड रिकॉर्ड नहीं मिला।");
      }
      if (lower.includes("failed-precondition") || lower.includes("failed_precondition") || lower.includes("index")) {
        return fn.t("Operation precondition/index check failed — check logs.", "प्रीकंडीशन/इंडेक्स जांच विफल — लॉग देखें।");
      }
      if (lower.includes("unavailable") || lower.includes("offline") || lower.includes("network") || lower.includes("503")) {
        return fn.t("Network unavailable — check your connection and retry.", "नेटवर्क उपलब्ध नहीं — कनेक्शन जांचें और पुनः प्रयास करें।");
      }
      if (lower.includes("deadline-exceeded") || lower.includes("deadline_exceeded") || lower.includes("timeout") || lower.includes("504")) {
        return fn.t("Request timed out — please try again.", "अनुरोध का समय समाप्त हो गया — कृपया पुनः प्रयास करें।");
      }
      if (lower.includes("already-exists") || lower.includes("already_exists") || lower.includes("409")) {
        return fn.t("This record already exists.", "यह रिकॉर्ड पहले से मौजूद है।");
      }
      return fallback;
    }
    const PORTAL_NJ_FILES = {
      neetjee_physics11: "neet-physics11",
      neetjee_physics12: "neet-physics12",
      neetjee_chemistry11: "neet-chemistry11",
      neetjee_chemistry12: "neet-chemistry12",
      neetjee_biology11: "neet-biology11",
      neetjee_biology12: "neet-biology12",
      jeejee_physics11: "jee-physics11",
      jeejee_physics12: "jee-physics12",
      jeejee_chemistry11: "jee-chemistry11",
      jeejee_chemistry12: "jee-chemistry12",
      jeejee_mathematics11: "jee-mathematics11",
      jeejee_mathematics12: "jee-mathematics12"
    };
    const PORTAL_FEATURE_CONTROLS_KEY = "abhyasos.featureControls.v1";
    function getPortalActiveProfileScope() {
      let savedMeta = {};
      try {
        const raw = localStorage.getItem("bseb_onboarding_profile_v1");
        if (raw) savedMeta = JSON.parse(raw) || {};
      } catch (_e) {
      }
      return {
        classLevel: fn.activePortalClassLevel(),
        board: savedMeta.board || (fn.activePortalBoard11() === "BSEB" ? "BSEB" : "CBSE"),
        goalCategory: savedMeta.goalCategory || "board",
        targetTrackId: savedMeta.targetTrackId || state.portalExamPackTrackId || "bseb_science"
      };
    }
    function getPortalFeatureGrantsMap(uid) {
      const cleanUid = String(uid || "").trim();
      if (!cleanUid) return {};
      try {
        if (window.AndroidBridge && typeof window.AndroidBridge.getFeatureGrantsJson === "function") {
          const rawBridge = window.AndroidBridge.getFeatureGrantsJson(cleanUid);
          if (rawBridge) return _sharedSanitizeFeatureGrantsMap(JSON.parse(rawBridge));
        }
      } catch (_e) {
      }
      try {
        const rawLs = localStorage.getItem("abhyasos.featureGrants.v1." + cleanUid);
        if (rawLs) return _sharedSanitizeFeatureGrantsMap(JSON.parse(rawLs));
      } catch (_e) {
      }
      return {};
    }
    function isPortalFeatureActive(featureId) {
      const uid = state.portalGoogleAuth && state.portalGoogleAuth.uid ? state.portalGoogleAuth.uid : "";
      return _sharedResolveFeatureAccess(featureId, {
        grants: getPortalFeatureGrantsMap(uid),
        profileScope: getPortalActiveProfileScope(),
        controls: state.portalFeatureControls,
        role: state.portalGoogleAuth && state.portalGoogleAuth.isAdmin ? "admin" : "student",
        viewAsRole: state.portalRoleViewAs || null
      });
    }
    function getPortalAllowedThemesResolution() {
      const uid = state.portalGoogleAuth && state.portalGoogleAuth.uid ? state.portalGoogleAuth.uid : "";
      if (typeof _sharedResolveAllowedThemes === "function") {
        return _sharedResolveAllowedThemes({
          grants: getPortalFeatureGrantsMap(uid),
          profileScope: getPortalActiveProfileScope(),
          controls: state.portalFeatureControls,
          role: state.portalGoogleAuth && state.portalGoogleAuth.isAdmin ? "admin" : "student",
          viewAsRole: state.portalRoleViewAs || null
        });
      }
      return { pickerAllowed: isPortalFeatureActive("theme_picker"), allowedThemes: _SHARED_KNOWN_THEME_IDS || [], defaultTheme: "abhyas-dark" };
    }
    function enforcePortalAllowedThemeIfNeeded() {
      const res = getPortalAllowedThemesResolution();
      if (!res.pickerAllowed || !Array.isArray(res.allowedThemes) || res.allowedThemes.length === 0) return;
      const curAttr = document.documentElement.getAttribute("data-theme") || "abhyas-dark";
      const curNorm = fn.normalizePortalThemeId(curAttr);
      if (res.allowedThemes.indexOf(curNorm) === -1) {
        fn.applyAppAppearance(res.defaultTheme || "abhyas-dark", "", true);
      }
    }
    function renderPortalFeatureRestrictedHtml(featureId) {
      const meta = (_SHARED_APP_FEATURES_CATALOG || []).find(function(f) {
        return f.id === featureId;
      });
      const msg = state.studyMedium === "en" ? state.portalFeatureControls && state.portalFeatureControls.restrictionMessageEn || "This feature is currently restricted by Admin." : state.portalFeatureControls && state.portalFeatureControls.restrictionMessageHi || "यह फ़ीचर अभी एडमिन द्वारा प्रतिबंधित है।";
      return '<div class="portal-wrap"><div class="card" style="text-align:center;padding:22px 16px;border:1.5px solid #EF4444;"><div style="font-size:30px;margin-bottom:6px;">🔒</div><h3 style="margin:0 0 6px;">' + fn.esc(meta ? state.studyMedium === "en" ? meta.labelEn : meta.labelHi : "Feature Restricted") + '</h3><p style="font-size:12.5px;color:var(--muted);margin:0;">' + fn.esc(msg) + "</p></div></div>";
    }
    function normalizePortalCollectionRows(rawPayload) {
      let parsed = rawPayload;
      if (typeof rawPayload === "string") {
        parsed = JSON.parse(rawPayload || "[]");
      }
      const arr = Array.isArray(parsed) ? parsed : parsed && Array.isArray(parsed.docs) ? parsed.docs : parsed && Array.isArray(parsed.rows) ? parsed.rows : parsed && Array.isArray(parsed.items) ? parsed.items : [];
      return arr.map(function(item, idx) {
        if (!item || typeof item !== "object") return { id: "doc_" + idx, data: { value: item } };
        if (item.data && typeof item.data === "object" && (item.id || item._docId)) {
          return { id: String(item.id || item._docId), data: item.data };
        }
        const docId = String(item._docId || item.id || item.roleId || item.uid || "doc_" + idx);
        return { id: docId, data: item };
      });
    }
    function applyPortalAppConfigPayload(docId, payloadObj) {
      if (!payloadObj || typeof payloadObj !== "object") return;
      if (docId === "auth_settings") {
        state.portalAuthSettings = fn.normalizePortalAuthSettings(payloadObj);
        try {
          localStorage.setItem(fn.PORTAL_AUTH_SETTINGS_CACHE_KEY, JSON.stringify(state.portalAuthSettings));
        } catch (_e) {
        }
      } else if (docId === "view_as_policy") {
        state.portalViewAsPolicy = fn.normalizePortalViewAsPolicy(payloadObj);
        try {
          localStorage.setItem(fn.PORTAL_VIEW_AS_POLICY_CACHE_KEY, JSON.stringify(state.portalViewAsPolicy));
        } catch (_e) {
        }
      } else if (docId === "update_router") {
        state.portalUpdateRouter = payloadObj;
        try {
          localStorage.setItem(fn.PORTAL_UPDATE_ROUTER_CACHE_KEY, JSON.stringify(payloadObj));
        } catch (_e) {
        }
      } else if (docId === "firebase_rules_meta") {
        if (payloadObj.rulesText) state.portalStudioRulesText = String(payloadObj.rulesText);
        if (payloadObj.note != null) state.portalStudioRulesNote = String(payloadObj.note);
        try {
          localStorage.setItem(fn.PORTAL_RULES_META_CACHE_KEY, JSON.stringify(payloadObj));
        } catch (_e) {
        }
      } else if (docId === "feature_controls") {
        state.portalFeatureControls = payloadObj;
        try {
          localStorage.setItem("abhyasos.featureControls.v1", JSON.stringify(payloadObj));
        } catch (_e) {
        }
        enforcePortalAllowedThemeIfNeeded();
        if (window.AndroidBridge && typeof window.AndroidBridge.setFeatureControlsJson === "function") {
          try {
            window.AndroidBridge.setFeatureControlsJson(JSON.stringify(payloadObj));
          } catch (_e) {
          }
        }
      } else if (docId === "leaderboard_config") {
        state.portalLeaderboardConfig = Object.assign({}, state.portalLeaderboardConfig, payloadObj || {});
        try {
          localStorage.setItem("abhyasos.leaderboardConfig.v1", JSON.stringify(state.portalLeaderboardConfig));
        } catch (_e) {
        }
      }
    }
    function fetchPortalRemoteConfigsOnStartup() {
      try {
        const rulesMetaRaw = localStorage.getItem(fn.PORTAL_RULES_META_CACHE_KEY);
        if (rulesMetaRaw) applyPortalAppConfigPayload("firebase_rules_meta", JSON.parse(rulesMetaRaw));
      } catch (_e) {
      }
      if (window.AndroidBridge && typeof window.AndroidBridge.fetchAppConfigJson === "function") {
        try {
          window.AndroidBridge.fetchAppConfigJson("auth_settings", "portal_auth_cfg");
        } catch (_e) {
        }
        try {
          window.AndroidBridge.fetchAppConfigJson("view_as_policy", "portal_policy_cfg");
        } catch (_e) {
        }
        try {
          window.AndroidBridge.fetchAppConfigJson("update_router", "portal_router_cfg");
        } catch (_e) {
        }
        try {
          window.AndroidBridge.fetchAppConfigJson("feature_controls", "portal_feature_cfg");
        } catch (_e) {
        }
        try {
          window.AndroidBridge.fetchAppConfigJson("leaderboard_config", "portal_lb_cfg");
        } catch (_e) {
        }
      }
      refreshPortalGoogleAuthSync();
      if (state.portalGoogleAuth && state.portalGoogleAuth.isAdmin && window.AndroidBridge && typeof window.AndroidBridge.adminFetchCustomRoles === "function") {
        try {
          window.AndroidBridge.adminFetchCustomRoles("startup_roles");
        } catch (_e) {
        }
      }
    }
    window.onNativeAppConfigResult = function(callbackId, docId, payloadJson) {
      try {
        const raw = typeof payloadJson === "string" ? JSON.parse(payloadJson || "{}") : payloadJson || {};
        if (raw && !raw.error) {
          const data = raw.data && typeof raw.data === "object" ? raw.data : raw;
          applyPortalAppConfigPayload(String(docId || ""), data);
          if (state.portalAuthModalOpen || MODE === "dashboard") {
            if (MODE === "dashboard") fn.renderDashboard();
            else fn.renderPortalGlobalOverlays();
          }
        }
      } catch (_e) {
      }
    };
    window.onNativeCustomRolesResult = function(callbackId, payloadJson) {
      try {
        const rows = normalizePortalCollectionRows(payloadJson).map(function(r2) {
          return Object.assign({ roleId: r2.id }, r2.data || {});
        });
        state.portalCustomRoles = rows;
        try {
          localStorage.setItem(fn.PORTAL_CUSTOM_ROLES_CACHE_KEY, JSON.stringify(rows));
        } catch (_e) {
        }
        if (MODE === "dashboard") fn.renderDashboard();
        else fn.renderPortalGlobalOverlays();
      } catch (_e) {
      }
    };
    window.onNativeAdminCollectionResult = function(callbackId, collectionName, payloadJson) {
      state.portalStudioLoading = false;
      try {
        const parsed = typeof payloadJson === "string" ? JSON.parse(payloadJson || "[]") : payloadJson;
        if (parsed && parsed.error) {
          state.portalStudioStatus = "✖ " + String(parsed.error);
        } else {
          const rows = normalizePortalCollectionRows(parsed);
          if (String(callbackId || "") === "admin_uninstall_list" || String(collectionName || "") === "uninstall_requests") {
            state.portalAdminData.uninstallRequests = rows.map(function(r2) {
              return Object.assign({ uid: r2.id, _docId: r2.id }, r2.data || {});
            });
            state.portalAdminUninstallStatus = `✓ ${rows.length} request(s) loaded.`;
          }
          if (String(callbackId || "").indexOf("studio") === 0 || String(collectionName || "") === state.portalStudioCollection) {
            state.portalStudioDocs = rows;
            state.portalStudioStatus = `✓ ${collectionName}: ${rows.length} document(s) loaded.`;
          }
        }
      } catch (_e) {
        state.portalStudioStatus = "✖ Failed to parse collection JSON.";
      }
      if (MODE === "dashboard") fn.renderDashboard();
    };
    window.onNativeAdminWriteResult = function(callbackId, relDocPath, resultJson) {
      let ok = true;
      let errMsg = "";
      try {
        const parsed = typeof resultJson === "string" ? JSON.parse(resultJson || "{}") : resultJson;
        if (parsed && (parsed.ok === false || parsed.error)) {
          ok = false;
          errMsg = String(parsed.error || parsed.message || "Write failed");
        }
      } catch (_e) {
        if (String(resultJson || "").toLowerCase().indexOf("error") >= 0) {
          ok = false;
          errMsg = String(resultJson);
        }
      }
      const cb = String(callbackId || "");
      const msg = ok ? `✓ Saved ${relDocPath || ""}` : `✖ ${errMsg || "Write failed"}`;
      if (cb.indexOf("studio") === 0) state.portalStudioStatus = msg;
      else if (cb.indexOf("role") === 0) {
        state.portalRoleBuilderStatus = msg;
        if (ok && window.AndroidBridge && typeof window.AndroidBridge.adminFetchCustomRoles === "function") {
          try {
            window.AndroidBridge.adminFetchCustomRoles("after_role_upsert");
          } catch (_e) {
          }
        }
      } else if (cb.indexOf("policy") === 0) state.portalPolicyStatus = msg;
      else if (cb.indexOf("auth_settings") === 0) state.portalAdminAuthStatus = msg;
      else if (cb.indexOf("wa_cloud") === 0) state.portalAdminWaCloudStatus = msg;
      else if (cb.indexOf("update_router") === 0) state.portalAdminRouterStatus = msg;
      else if (cb.indexOf("uninstall_resolve") === 0) {
        state.portalAdminUninstallStatus = msg;
        if (ok && window.AndroidBridge && typeof window.AndroidBridge.adminListCollection === "function") {
          try {
            window.AndroidBridge.adminListCollection("uninstall_requests", "admin_uninstall_list");
          } catch (_e) {
          }
        }
      }
      fn.showPortalToast(msg, ok ? "ok" : "warn");
      if (MODE === "dashboard") fn.renderDashboard();
    };
    function getAdminQuestionOverridesMap() {
      try {
        if (window.AndroidBridge && typeof window.AndroidBridge.getQuestionOverridesJson === "function") {
          return JSON.parse(window.AndroidBridge.getQuestionOverridesJson() || "{}") || {};
        }
      } catch (_e) {
      }
      return {};
    }
    window.onNativeQuestionOverridesUpdated = function() {
      try {
        state.practiceExtraBank.clear();
        state.subjectChapterCache.clear();
      } catch (_e) {
      }
      if (MODE === "dashboard" && typeof fn.renderDashboard === "function") fn.renderDashboard();
      else if (MODE === "tests" && typeof fn.renderTestsView === "function") fn.renderTestsView();
      else if (MODE === "revision" && typeof fn.renderRevisionView === "function") fn.renderRevisionView();
      else if (MODE === "notices" && typeof fn.renderNoticesView === "function") fn.renderNoticesView();
    };
    window.onNativeAdminData = function(payloadJson) {
      state.portalAdminLoading = false;
      state.portalAdminAttempted = true;
      try {
        const parsed = JSON.parse(String(payloadJson || "{}"));
        if (parsed && parsed.error) {
          state.portalAdminError = formatPortalFirestoreError(parsed.error, fn.t("Could not load admin data — please retry.", "एडमिन डेटा लोड नहीं हो सका।"));
        } else {
          state.portalAdminError = "";
          state.portalAdminData = {
            users: Array.isArray(parsed.users) ? parsed.users : [],
            crashReports: Array.isArray(parsed.crashReports) ? parsed.crashReports : [],
            liveTests: Array.isArray(parsed.liveTests) ? parsed.liveTests : [],
            uninstallRequests: Array.isArray(parsed.uninstallRequests) ? parsed.uninstallRequests : state.portalAdminData.uninstallRequests || [],
            auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
            deletionRequests: Array.isArray(parsed.deletionRequests) ? parsed.deletionRequests : []
          };
          if (Array.isArray(parsed.customRoles)) {
            state.portalCustomRoles = parsed.customRoles;
            try {
              localStorage.setItem(fn.PORTAL_CUSTOM_ROLES_CACHE_KEY, JSON.stringify(parsed.customRoles));
            } catch (_e) {
            }
          }
          if (parsed.authSettings && typeof parsed.authSettings === "object") {
            applyPortalAppConfigPayload("auth_settings", parsed.authSettings);
          }
          if (parsed.viewAsPolicy && typeof parsed.viewAsPolicy === "object") {
            applyPortalAppConfigPayload("view_as_policy", parsed.viewAsPolicy);
          }
          if (parsed.updateRouter && typeof parsed.updateRouter === "object") {
            applyPortalAppConfigPayload("update_router", parsed.updateRouter);
          }
        }
      } catch (_e) {
        state.portalAdminError = "Admin data parse error";
      }
      if (MODE === "dashboard") fn.renderDashboard();
    };
    window.onNativeAdminSystemHealthResult = function(callbackId, payloadJson) {
      state.portalAdminHealth.loading = false;
      try {
        const parsed = JSON.parse(String(payloadJson || "{}"));
        if (parsed && parsed.ok === false && parsed.error) {
          state.portalAdminHealth.error = parsed.error || "System health unavailable.";
          state.portalAdminHealth.checks = [];
        } else {
          state.portalAdminHealth.error = "";
          state.portalAdminHealth.ok = parsed.ok === true;
          state.portalAdminHealth.checks = Array.isArray(parsed.checks) ? parsed.checks : [];
        }
      } catch (_e) {
        state.portalAdminHealth.error = "System health parse error.";
        state.portalAdminHealth.checks = [];
      }
      if (MODE === "dashboard") fn.renderDashboard();
    };
    window.onNativeAdminJobStatusResult = function(callbackId, payloadJson) {
      state.portalAdminJobs.loading = false;
      try {
        const parsed = JSON.parse(String(payloadJson || "{}"));
        if (parsed && parsed.ok === false) {
          state.portalAdminJobs.error = parsed.error || "Job status unavailable.";
          state.portalAdminJobs.jobs = [];
        } else {
          state.portalAdminJobs.error = "";
          state.portalAdminJobs.ok = parsed.ok === true;
          state.portalAdminJobs.jobs = Array.isArray(parsed.jobs) ? parsed.jobs : [];
        }
      } catch (_e) {
        state.portalAdminJobs.error = "Job status parse error.";
        state.portalAdminJobs.jobs = [];
      }
      if (MODE === "dashboard") fn.renderDashboard();
    };

    window.onNativeAdminStudentVault = function(payloadJson) {
      try {
        const parsed = JSON.parse(String(payloadJson || "{}"));
        if (parsed && parsed.error) {
          state.portalAdminError = formatPortalFirestoreError(parsed.error, fn.t("Could not inspect student vault.", "छात्र वॉल्ट लोड नहीं हो सका।"));
        } else {
          state.portalAdminVault = parsed;
        }
      } catch (_e) {
      }
      if (MODE === "dashboard") fn.renderDashboard();
    };
    window.onNativeAdminChapterNotesResult = function(callbackId, payloadJson) {
      state.portalAdminNotesBusy = false;
      try {
        const parsed = JSON.parse(String(payloadJson || "{}"));
        if (parsed && parsed.ok === false) {
          const msg = parsed.cancelled ? fn.t("Save cancelled.", "सेव रद्द किया गया।") : (parsed.detail || parsed.error || fn.t("Chapter notes sync failed.", "अध्याय नोट्स सिंक विफल।"));
          state.portalAdminNotesStatus = "❌ " + String(msg);
        } else if (parsed && parsed.op === "fetch") {
          state.portalAdminNotesChapter = {
            titleEnglish: String(parsed.titleEnglish || ""),
            titleHindi: String(parsed.titleHindi || ""),
            overview: String(parsed.overview || ""),
            fullNotesHtml: String(parsed.fullNotesHtml || ""),
            fullNotesHtmlEn: String(parsed.fullNotesHtmlEn || ""),
            status: parsed.status,
            version: Number(parsed.version || 0),
            revisionId: String(parsed.revisionId || ""),
            updatedAt: String(parsed.updatedAt || ""),
            publishAt: parsed.publishAt || null
          };
          state.portalAdminNotesStatus = "✓ " + fn.t("Loaded", "लोड हो गया") + " · v" + String(state.portalAdminNotesChapter.version || 0) + (parsed.file ? " · " + String(parsed.file) : "");
        } else if (parsed && parsed.op === "save") {
          const draft = state.portalAdminNotesChapter && typeof state.portalAdminNotesChapter === "object" ? state.portalAdminNotesChapter : {};
          if (parsed.version != null) draft.version = Number(parsed.version || 0);
          if (parsed.revisionId) draft.revisionId = String(parsed.revisionId);
          if (parsed.status) draft.status = parsed.status;
          if (parsed.publishAt !== undefined) draft.publishAt = parsed.publishAt;
          state.portalAdminNotesChapter = draft;
          state.portalAdminNotesStatus = "✓ " + fn.t("Chapter notes saved", "अध्याय नोट्स सेव हो गए") + " · v" + String(draft.version || 0);
        } else {
          state.portalAdminNotesStatus = "❌ " + fn.t("Unexpected chapter notes reply.", "अध्याय नोट्स का अप्रत्याशित जवाब।");
        }
      } catch (_e) {
        state.portalAdminNotesStatus = "❌ " + fn.t("Chapter notes reply parse error.", "अध्याय नोट्स जवाब पार्स त्रुटि।");
      }
      if (MODE === "dashboard") fn.renderDashboard();
    };
    window.onNativeDeletionRequestResult = function(payloadJson) {
      state.portalDeletionRequestBusy = false;
      try {
        const parsed = JSON.parse(String(payloadJson || "{}"));
        if (parsed && parsed.ok) {
          state.portalDeletionRequestStatus = fn.t("✓ Deletion request submitted. Admin will process it shortly.", "✓ डिलीशन अनुरोध सबमिट हो गया। एडमिन शीघ्र प्रक्रिया करेगा।");
        } else {
          state.portalDeletionRequestStatus = formatPortalFirestoreError(parsed && parsed.error, fn.t("Could not submit deletion request.", "डिलीशन अनुरोध नहीं भेजा जा सका।"));
        }
      } catch (_e) {
        state.portalDeletionRequestStatus = fn.t("Could not submit deletion request.", "डिलीशन अनुरोध नहीं भेजा जा सका।");
      }
      if (MODE === "dashboard") fn.renderDashboard();
      else fn.renderPortalGlobalOverlays();
    };
    window.onNativeAdminDeletionResult = function(payloadJson) {
      state.portalAdminDeletionBusyUid = "";
      try {
        const parsed = JSON.parse(String(payloadJson || "{}"));
        if (parsed && parsed.ok) {
          state.portalAdminDeletionStatus = parsed.rejected ? fn.t("Request marked as rejected.", "अनुरोध अस्वीकृत चिह्नित किया गया।") : fn.t("✓ Deletion completed (" + (parsed.deletedDocs || 0) + " docs removed).", "✓ डेटा डिलीशन पूरा हुआ।");
        } else {
          state.portalAdminDeletionStatus = formatPortalFirestoreError(parsed && parsed.error, fn.t("Deletion failed — kept in processing for retry.", "डिलीशन विफल — पुनः प्रयास के लिए processing में रखा गया।"));
        }
      } catch (_e) {
        state.portalAdminDeletionStatus = fn.t("Deletion failed.", "डिलीशन विफल।");
      }
      if (MODE === "dashboard") fn.renderDashboard();
    };
    function openPortalAdminPanel() {
      // Refresh auth state first so a fresh login (or sign-out) is reflected
      // before opening the admin panel — avoids opening with a stale/cached role.
      try {
        if (typeof fn.refreshPortalGoogleAuthSync === "function") fn.refreshPortalGoogleAuthSync();
      } catch (_e) {
      }
      if (!state.portalGoogleAuth || !state.portalGoogleAuth.isAdmin) return;
      fn.closeAllPortalModals();
      state.portalAdminModalOpen = true;
      state.portalAdminLoading = true;
      state.portalAdminAttempted = true;
      state.portalAdminError = "";
      state.portalAdminVault = null;
      if (window.AndroidBridge && typeof window.AndroidBridge.adminFetchDashboard === "function") {
        window.AndroidBridge.adminFetchDashboard();
      } else {
        state.portalAdminLoading = false;
        state.portalAdminError = "Admin bridge unavailable (offline preview)";
      }
      if (window.AndroidBridge && typeof window.AndroidBridge.adminFetchCustomRoles === "function") {
        try {
          window.AndroidBridge.adminFetchCustomRoles("admin_open_roles");
        } catch (_e) {
        }
      }
      if (MODE === "dashboard") fn.renderDashboard();
    }
    let portalCloudSyncTimer = null;
    function collectPortalCloudPayload() {
      const completed = fn.loadCompletedChaptersMap();
      const chapterProgress = {};
      Object.keys(completed || {}).forEach(function(k) {
        chapterProgress[k] = { chapterKey: k, completed: true, updatedAt: Date.now() };
      });
      const hist = state.analytics && Array.isArray(state.analytics.history) ? state.analytics.history.slice(0, 50) : [];
      let bookmarks = [];
      try {
        if (window.AndroidBridge && window.AndroidBridge.getBookmarksJson) {
          bookmarks = JSON.parse(window.AndroidBridge.getBookmarksJson() || "[]") || [];
        } else {
          bookmarks = JSON.parse(localStorage.getItem("bseb_notes_studio_bookmarks_v1") || "[]") || [];
        }
      } catch (_e) {
      }
      const xpObj = computePortalStudyXp();
      const streakDaysVal = Number(state.analytics && (state.analytics.streakDays != null ? state.analytics.streakDays : state.analytics.streak) || 0);
      return JSON.stringify({
        xp: Number(xpObj && xpObj.totalXp || 0),
        streakDays: streakDaysVal,
        streak: streakDaysVal,
        chapterProgress,
        testHistory: hist,
        bookmarks: bookmarks.slice(0, 100)
      });
    }
    function triggerCloudVaultSync(immediate) {
      if (!state.portalGoogleAuth || !state.portalGoogleAuth.signedIn) return;
      if (!window.AndroidBridge || !window.AndroidBridge.syncCloudVault) return;
      if (portalCloudSyncTimer) clearTimeout(portalCloudSyncTimer);
      portalCloudSyncTimer = setTimeout(function() {
        try {
          window.AndroidBridge.syncCloudVault(collectPortalCloudPayload());
        } catch (_e) {
        }
      }, immediate ? 150 : 3500);
    }
    window.onNativeCloudVaultSynced = function(mergedJson) {
      try {
        const snap = JSON.parse(String(mergedJson || "{}"));
        if (snap && snap.chapterProgress) {
          const cur = fn.loadCompletedChaptersMap();
          let changed = false;
          Object.keys(snap.chapterProgress).forEach(function(k) {
            if (snap.chapterProgress[k] && snap.chapterProgress[k].completed && !cur[k]) {
              cur[k] = true;
              changed = true;
            }
          });
          if (changed) {
            localStorage.setItem(state.COMPLETED_CHAPTERS_STORAGE_KEY, JSON.stringify(cur));
          }
        }
        if (snap && Array.isArray(snap.testHistory) && state.analytics && Array.isArray(state.analytics.history)) {
          const seen = new Set(state.analytics.history.map(function(h) {
            return h.id || h.timestampIso;
          }));
          let added = false;
          snap.testHistory.forEach(function(tItem) {
            const key = tItem.id || tItem.timestampIso;
            if (key && !seen.has(key)) {
              state.analytics.history.push(tItem);
              seen.add(key);
              added = true;
            }
          });
          if (added) {
            try {
              localStorage.setItem(state.STORAGE_KEY, JSON.stringify(state.analytics));
            } catch (_e) {
            }
          }
        }
        if (MODE === "dashboard" && !state.portalOnboardingOpen && !state.portalAdminModalOpen && !state.portalAuthModalOpen) fn.renderDashboard();
      } catch (_e) {
      }
    };
    window.onNativeGoogleAuthResult = function(payloadJson) {
      const wasSignedIn = !!(state.portalGoogleAuth && state.portalGoogleAuth.signedIn);
      const gateJustSignedIn = state.portalAuthGateJustSignedIn === true;
      const gateAutoOpened = state.portalAuthGateAutoOpened === true;
      state.portalAuthGateJustSignedIn = false;
      try {
        state.portalGoogleAuth = JSON.parse(String(payloadJson || "{}")) || state.portalGoogleAuth;
      } catch (e) {
      }
      state.portalAuthBusy = false;
      if (state.portalGoogleAuth && state.portalGoogleAuth.signedIn) {
        state.portalGuestMode = false;
        try {
          localStorage.removeItem(state.PORTAL_GUEST_MODE_KEY);
        } catch (_e) {
        }
        state.portalAuthStep = "welcome";
        state.portalConsentHighlight = false;
        if (state.portalGoogleAuth.consentAccepted === true) {
          state.portalGuardianConsentChecked = true;
        }
        if (!wasSignedIn || gateJustSignedIn || gateAutoOpened) {
          state.portalAuthModalOpen = false;
          const typedName = String(state.portalAuthNameVal || "").trim();
          state.portalAuthNameVal = "";
          if (typedName && !state.portalGoogleAuth.displayName) {
            state.portalOnboardingDraft.studentName = typedName;
            if (window.AndroidBridge && typeof window.AndroidBridge.setStudentIdentity === "function") {
              try {
                window.AndroidBridge.setStudentIdentity(typedName, "");
              } catch (_e) {
              }
            }
          }
          triggerCloudVaultSync(true);
        }
        state.portalAuthGateAutoOpened = false;
        if (state.portalGoogleAuth.phoneLinkStep === "code_sent") {
          state.portalPhoneLinkStage = "code";
          state.portalAuthNotice = fn.t("OTP bhej diya hai — SMS me code dalen.", "OTP भेज दिया है — SMS वाला कोड डालें।");
        } else if (state.portalGoogleAuth.linkedProvider === "phone") {
          state.portalPhoneLinkStage = "enter";
          state.portalAuthNotice = fn.t("Phone number verify ho gaya!", "फ़ोन नंबर वेरिफ़ाई हो गया!");
        } else if (state.portalGoogleAuth.linkedProvider === "password") {
          state.portalAuthNotice = fn.t("Email aur password link ho gaya!", "ईमेल और पासवर्ड लिंक हो गया!");
        } else if (state.portalGoogleAuth.passwordUpdated) {
          state.portalAuthNotice = fn.t("Password update ho gaya!", "पासवर्ड अपडेट हो गया!");
        } else if (!state.portalGoogleAuth.error) {
          state.portalAuthNotice = "";
        }
        if (!state.portalGoogleAuth.error) state.portalAuthError = "";
        state.portalPhoneStage = "enter";
        fn.startPortalUninstallLockListener();
      } else if (state.portalGoogleAuth && state.portalGoogleAuth.phoneStep === "code_sent") {
        state.portalPhoneStage = "code";
        state.portalAuthError = "";
        state.portalAuthNotice = fn.t("OTP bhej diya hai — SMS me code dalen.", "OTP भेज दिया है — SMS वाला कोड डालें।");
      } else if (state.portalGoogleAuth && state.portalGoogleAuth.error) {
        state.portalAuthError = String(state.portalGoogleAuth.error);
        state.portalAuthNotice = "";
      }
      if (MODE === "dashboard") fn.renderDashboard();
    };
    window.onNativePasswordResetResult = function(ok, message) {
      state.portalAuthBusy = false;
      if (ok) {
        state.portalAuthError = "";
        state.portalAuthNotice = String(message || fn.t("Password reset email bhej diya — apna inbox check karo.", "पासवर्ड रीसेट ईमेल भेज दिया — इनबॉक्स चेक करो।"));
      } else {
        state.portalAuthNotice = "";
        state.portalAuthError = String(message || fn.t("Password reset email nahi bhej paya. Dobara try karo.", "पासवर्ड रीसेट ईमेल नहीं भेज पाया। दोबारा कोशिश करो।"));
      }
      if (MODE === "dashboard") fn.renderDashboard();
    };
    let lastPortalXpSig = "";
    let lastPortalXpAt = 0;
    function computePortalStudyXp() {
      const analytics = state.analytics;
      const quickRev = state.quickRev;
      const hist = analytics && Array.isArray(analytics.history) ? analytics.history : [];
      const avgScorePct = hist.length ? Math.round(hist.reduce((acc, h) => acc + Number(h.accuracyPct != null ? h.accuracyPct : h.percentage || 0), 0) / hist.length) : 0;
      const quickRevQs = Object.values(quickRev && quickRev.topicStats || {}).reduce((acc, tItem) => acc + (tItem.total || 0), 0);
      const testQs = hist.reduce((acc, h) => acc + (h.questionsAttempted || 0), 0);
      const cardsCount = Object.keys(quickRev && quickRev.cardMastery || {}).length;
      const practiceQuestions = quickRevQs + testQs + cardsCount;
      const focusMinutes = Object.values(state.portalFocusStore && state.portalFocusStore.byChapter || {}).reduce((acc, f) => acc + Math.max(0, Number(f.totalMinutes || 0)), 0);
      const completedChapters = Object.keys(fn.loadCompletedChaptersMap()).length;
      const streakDays = Math.max(1, analytics && analytics.streakDays || 1);
      const testsXp = Math.min(450, hist.length * 35 + (hist.length > 0 ? Math.round(avgScorePct * 1.5) : 0));
      const practiceXp = Math.min(350, practiceQuestions * 3);
      const focusXp = Math.min(250, Math.round(focusMinutes * 1.5));
      const chaptersXp = Math.min(200, completedChapters * 12);
      const streakXp = Math.min(150, streakDays * 10);
      const totalXp = testsXp + practiceXp + focusXp + chaptersXp + streakXp;
      return {
        testsXp,
        practiceXp,
        focusXp,
        chaptersXp,
        streakXp,
        totalXp,
        maxXp: 1400,
        practiceQuestions,
        focusMinutes,
        completedChapters,
        streakDays,
        avgScorePct
      };
    }
    function encodePortalStudyXpTag(xp) {
      return ("xp:" + Math.min(9999, xp.practiceQuestions) + ":" + Math.min(9999, xp.focusMinutes) + ":" + Math.min(999, xp.completedChapters) + ":" + Math.min(999, xp.streakDays)).slice(0, 32);
    }
    function parsePortalStudyXpTag(modeTag) {
      const raw = String(modeTag || "").trim();
      if (!raw.startsWith("xp:")) return { isXp: false, questions: 0, focusMinutes: 0, chapters: 0, streak: 0 };
      const parts = raw.split(":");
      return {
        isXp: true,
        questions: Math.max(0, Number(parts[1] || 0) || 0),
        focusMinutes: Math.max(0, Number(parts[2] || 0) || 0),
        chapters: Math.max(0, Number(parts[3] || 0) || 0),
        streak: Math.max(0, Number(parts[4] || 0) || 0)
      };
    }
    function syncPortalStudyXp(force) {
      const xp = computePortalStudyXp();
      const sig = `${xp.totalXp}|${xp.practiceQuestions}|${xp.focusMinutes}|${xp.completedChapters}|${xp.streakDays}`;
      if (!force && sig === lastPortalXpSig && Date.now() - lastPortalXpAt < 25e3) return;
      lastPortalXpSig = sig;
      lastPortalXpAt = Date.now();
      if (window.AndroidBridge && typeof window.AndroidBridge.submitLeaderboardResult === "function") {
        try {
          const subId = state.testHubSubjectId || state.boardSubId || state.qrSubjectId || "biology";
          const acc = xp.avgScorePct > 0 ? xp.avgScorePct : Math.min(100, Math.round(xp.totalXp / Math.max(1, xp.maxXp) * 100));
          window.AndroidBridge.submitLeaderboardResult(JSON.stringify({
            subjectId: subId,
            modeTag: encodePortalStudyXpTag(xp),
            score: xp.totalXp,
            maxMarks: xp.maxXp,
            accuracyPct: Math.max(0, Math.min(100, acc)),
            durationSec: Math.max(0, xp.focusMinutes * 60)
          }));
        } catch (_e) {
        }
      }
    }
    const api = {
      PORTAL_SEEN_KEY,
      PORTAL_OB_KEY,
      targetBlend,
      PORTAL_TARGET_PLAN_KEY,
      PORTAL_MIDWAY_NOTES_KEY,
      PORTAL_MIDWAY_REV_KEY,
      portalAiModelStatus,
      BIHAR_DISTRICTS_PORTAL,
      PORTAL_STUDIO_RULES_TEMPLATES,
      PORTAL_NJ_FILES,
      PORTAL_FEATURE_CONTROLS_KEY,
      savePortalTargetPlan,
      loadPortalInProgressNotes,
      clearPortalInProgressNote,
      loadPortalInProgressRev,
      clearPortalInProgressRev,
      getPortalAutoShuffledSubject,
      getPortalTargetLayerLabel,
      renderPortalAvatarSvg,
      getPortalSubjectAccent,
      renderPortalSubjectBadge,
      getPortalGreeting,
      refreshPortalAiModelStatusFromBridge,
      refreshPortalGoogleAuthSync,
      preservePortalAuthDraftInputs,
      getPortalBaseRole,
      findPortalCustomRole,
      getPortalAllowedViewAsRoles,
      getPortalEffectiveRole,
      applyPortalViewAsRole,
      renderPortalViewAsPillHtml,
      portalSimpleHash,
      renderPortalDemoBuilderHtml,
      seedPortalDemoStudentData,
      resetPortalDemoStudentData,
      renderPortalKpiCellHtml,
      renderPortalKpiGridHtml,
      renderPortalRoleActionsRowHtml,
      renderPortalChartWrapHtml,
      renderPortalRoleFrontPageHtml,
      formatPortalFirestoreError,
      getPortalActiveProfileScope,
      getPortalFeatureGrantsMap,
      isPortalFeatureActive,
      getPortalAllowedThemesResolution,
      enforcePortalAllowedThemeIfNeeded,
      renderPortalFeatureRestrictedHtml,
      normalizePortalCollectionRows,
      applyPortalAppConfigPayload,
      fetchPortalRemoteConfigsOnStartup,
      getAdminQuestionOverridesMap,
      openPortalAdminPanel,
      collectPortalCloudPayload,
      triggerCloudVaultSync,
      computePortalStudyXp,
      encodePortalStudyXpTag,
      parsePortalStudyXpTag,
      syncPortalStudyXp
    };
    ctx.registerFn(api);
    return api;
  }
