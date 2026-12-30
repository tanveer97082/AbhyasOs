  function createPortalCommunityEvents(ctx) {
    const { shared, state, fn, MODE } = ctx;
    const {
      KNOWN_THEME_IDS: _SHARED_KNOWN_THEME_IDS,
      normalizeProfileBoard: _sharedNormalizeProfileBoard,
      normalizeProfileClassLevel: _sharedNormalizeProfileClassLevel,
      normalizeProfileGoalCategory: _sharedNormalizeProfileGoalCategory,
      normalizeProfileStream: _sharedNormalizeProfileStream
    } = shared;
    let portalViewAsDelegationBound = false;
    function bindPortalCommunityEvents() {
      const btnPortalGoogleSignIn = document.getElementById("btnPortalGoogleSignIn");
      if (btnPortalGoogleSignIn) btnPortalGoogleSignIn.onclick = function() {
        if (window.AndroidBridge && window.AndroidBridge.requestGoogleSignIn) window.AndroidBridge.requestGoogleSignIn();
      };
      const clearPortalUserLocalDataOnSignOut = function() {
        const keysToClear = [
          "bseb_notes_studio_analytics_v2",
          "bseb_notes_studio_analytics_v1",
          "bseb_notes_studio_completed_chapters_v1",
          "bseb_completed_chapters_v1",
          "bseb_notes_studio_bookmarks_v1",
          "bseb_saved_questions_v1",
          "bseb_quick_revision_v1",
          "bseb_daily_target_plan_v1",
          "bseb_daily_target_goal_v1",
          "bseb_seen_history_v1",
          "bseb_active_study_dates_v1",
          "bseb_downloaded_ebooks_v1",
          "bseb_in_progress_notes_v1",
          "bseb_in_progress_rev_v1",
          "bseb_custom_flashcards_v1",
          "bseb_custom_snap_flashcards_v1",
          "bseb_chapter_focus_sessions_v1",
          "bseb_ncert_chapter_quiz_scores_v1",
          "bseb_student_district_v1",
          "bseb_student_avatar_v1",
          "bseb_onboarding_profile_v1",
          "bseb_local_topper_public_notes_v1",
          "bseb_saarthi_pending_crash_queue_v1",
          "bseb_cached_leaderboard_v1",
          "bseb_cached_community_state_v1",
          "abhyasos_attempt_history_v1",
          "abhyasos_target_track_v1",
          "abhyasos.cachedMasterProfile.v1",
          "abhyasos.questionBank.imported.v1",
          "abhyasos.questionOverrides.v1",
          "abhyasos.emailVerified.v1",
          "abhyasos.verifiedPhone.v1",
          "abhyasos.pendingOtp.v1.phone",
          "abhyasos.pendingOtp.v1.email",
          "abhyasos.viewAsPerspective.v1",
          "abhyasos.viewAsTrack.v1",
          "abhyasos_view_as_role_v1"
        ];
        try {
          keysToClear.forEach(function(k) {
            localStorage.removeItem(k);
          });
          for (let i = localStorage.length - 1; i >= 0; i--) {
            const k = localStorage.key(i);
            if (k && (k.startsWith("abhyasos.vault.v1.") || k.startsWith("abhyasos.featureGrants.v1."))) localStorage.removeItem(k);
          }
        } catch (_e) {
        }
      };
      const btnPortalGoogleSignOut = document.getElementById("btnPortalGoogleSignOut");
      if (btnPortalGoogleSignOut) btnPortalGoogleSignOut.onclick = function() {
        clearPortalUserLocalDataOnSignOut();
        if (window.AndroidBridge && window.AndroidBridge.requestGoogleSignOut) window.AndroidBridge.requestGoogleSignOut();
      };
      const btnPortalOpenAdmin = document.getElementById("btnPortalOpenAdmin");
      if (btnPortalOpenAdmin) btnPortalOpenAdmin.onclick = fn.openPortalAdminPanel;
      const btnPortalRoleRefreshAdmin = document.getElementById("btnPortalRoleRefreshAdmin");
      if (btnPortalRoleRefreshAdmin) btnPortalRoleRefreshAdmin.onclick = function() {
        if (window.AndroidBridge && typeof window.AndroidBridge.adminFetchDashboard === "function") {
          state.portalAdminLoading = true;
          state.portalAdminAttempted = true;
          fn.renderDashboard();
          try {
            window.AndroidBridge.adminFetchDashboard();
          } catch (_e) {
            state.portalAdminLoading = false;
            fn.renderDashboard();
          }
        }
      };
      document.querySelectorAll("[data-portal-role-admin-tab]").forEach(function(b) {
        b.onclick = function() {
          state.portalAdminTab = this.getAttribute("data-portal-role-admin-tab") || "users";
          fn.openPortalAdminPanel();
        };
      });
      if (!portalViewAsDelegationBound) {
        portalViewAsDelegationBound = true;
        document.addEventListener("click", function(ev) {
          var b = ev.target && ev.target.closest ? ev.target.closest("[data-portal-view-as]") : null;
          if (!b) return;
          fn.applyPortalViewAsRole(b.getAttribute("data-portal-view-as") || "");
        });
      }
      const btnToggleDemo = document.getElementById("btnPortalToggleDemoBuilder");
      if (btnToggleDemo) btnToggleDemo.onclick = function() {
        state.portalDemoBuilderOpen = !state.portalDemoBuilderOpen;
        fn.renderDashboard();
      };
      const btnCloseDemo = document.getElementById("btnPortalCloseDemoBuilder");
      if (btnCloseDemo) btnCloseDemo.onclick = function() {
        state.portalDemoBuilderOpen = false;
        fn.renderDashboard();
      };
      const btnSeedDemo = document.getElementById("btnPortalSeedDemoStudent");
      if (btnSeedDemo) btnSeedDemo.onclick = function() {
        fn.seedPortalDemoStudentData({
          name: document.getElementById("inpPortalDemoName") && document.getElementById("inpPortalDemoName").value || "Demo Student",
          track: document.getElementById("selPortalDemoTrack") && document.getElementById("selPortalDemoTrack").value || "BSEB Class 12",
          streakDays: document.getElementById("inpPortalDemoStreak") && document.getElementById("inpPortalDemoStreak").value || 14,
          chaptersCount: document.getElementById("inpPortalDemoChapters") && document.getElementById("inpPortalDemoChapters").value || 12,
          testsCount: document.getElementById("inpPortalDemoTests") && document.getElementById("inpPortalDemoTests").value || 5,
          avgScore: document.getElementById("inpPortalDemoScore") && document.getElementById("inpPortalDemoScore").value || 86
        });
      };
      const btnResetDemo = document.getElementById("btnPortalResetDemoStudent");
      if (btnResetDemo) btnResetDemo.onclick = fn.resetPortalDemoStudentData;
      const btnExitDemo = document.getElementById("btnPortalExitDemoStudent");
      if (btnExitDemo) btnExitDemo.onclick = fn.resetPortalDemoStudentData;
      const btnToggleTutorGen = document.getElementById("btnPortalToggleTutorGen");
      if (btnToggleTutorGen) btnToggleTutorGen.onclick = function() {
        state.portalTutorBuilderOpen = !state.portalTutorBuilderOpen;
        fn.renderDashboard();
      };
      const btnTutorSaveQ = document.getElementById("btnPortalTutorSaveQ");
      if (btnTutorSaveQ) btnTutorSaveQ.onclick = function() {
        const subId = document.getElementById("selTutorGenSub") && document.getElementById("selTutorGenSub").value || "biology";
        const chId = Number(document.getElementById("inpTutorGenCh") && document.getElementById("inpTutorGenCh").value || 1);
        const qTxt = String(document.getElementById("inpTutorGenQ") && document.getElementById("inpTutorGenQ").value || "").trim();
        const opts = [0, 1, 2, 3].map(function(i) {
          return String(document.getElementById("inpTutorGenO" + i) && document.getElementById("inpTutorGenO" + i).value || "").trim();
        });
        const ans = Number(document.getElementById("selTutorGenAns") && document.getElementById("selTutorGenAns").value || 0);
        if (!qTxt || opts.some(function(o) {
          return !o;
        })) {
          state.portalTutorDraftStatus = fn.t("Enter question and all 4 options.", "प्रश्न और चारों विकल्प भरें।");
          fn.renderDashboard();
          return;
        }
        const qid = subId.slice(0, 3).toUpperCase() + "-TUT-" + String(Date.now()).slice(-5);
        if (window.AndroidBridge && typeof window.AndroidBridge.adminSaveQuestionOverride === "function") {
          window.AndroidBridge.adminSaveQuestionOverride(JSON.stringify({
            subjectId: subId,
            questionId: qid,
            chapterId: chId,
            question: qTxt,
            options: opts,
            correctIndex: ans,
            explanation: "",
            isCustom: true
          }));
          state.portalTutorDraftStatus = `✓ Saved ${qid} via bridge.`;
        } else {
          try {
            const raw = localStorage.getItem("abhyasos_tutor_custom_qs_v1");
            const arr = raw ? JSON.parse(raw) : [];
            arr.push({ id: qid, subjectId: subId, chapterId: chId, question: qTxt, options: opts, correctIndex: ans });
            localStorage.setItem("abhyasos_tutor_custom_qs_v1", JSON.stringify(arr.slice(-100)));
          } catch (_e) {
          }
          state.portalTutorDraftStatus = `✓ Saved ${qid} locally.`;
        }
        fn.renderDashboard();
      };
      const btnMentorBc = document.getElementById("btnPortalMentorBroadcast");
      if (btnMentorBc) btnMentorBc.onclick = function() {
        const msg = String(document.getElementById("txtPortalMentorBroadcast") && document.getElementById("txtPortalMentorBroadcast").value || "").trim();
        if (!msg) {
          state.portalMentorBroadcastStatus = fn.t("Write a message first.", "पहले संदेश लिखें।");
          fn.renderDashboard();
          return;
        }
        try {
          localStorage.setItem("abhyasos.mentorBroadcastDraft.v1", JSON.stringify({ message: msg, at: (/* @__PURE__ */ new Date()).toISOString() }));
        } catch (_e) {
        }
        if (window.AndroidBridge && typeof window.AndroidBridge.adminPublishBroadcast === "function" && state.portalGoogleAuth && state.portalGoogleAuth.isAdmin) {
          window.AndroidBridge.adminPublishBroadcast(JSON.stringify({ title: "🧭 Mentor Note", message: msg, active: true }));
          state.portalMentorBroadcastStatus = fn.t("✓ Broadcast published.", "✓ ब्रॉडकास्ट भेजा गया।");
        } else {
          state.portalMentorBroadcastStatus = fn.t("✓ Mentor broadcast draft saved locally.", "✓ ड्राफ्ट सहेजा गया।");
        }
        fn.renderDashboard();
      };
      const btnMentorRef = document.getElementById("btnPortalMentorRefreshBatch");
      if (btnMentorRef) btnMentorRef.onclick = function() {
        if (window.AndroidBridge && typeof window.AndroidBridge.adminFetchDashboard === "function") {
          window.AndroidBridge.adminFetchDashboard();
          fn.showPortalToast(fn.t("Refreshing mentor batch…", "बैच रीफ़्रेश हो रहा है…"), "ok");
        }
      };
      const btnTesterFlag = document.getElementById("btnPortalTesterToggleFocusFlag");
      if (btnTesterFlag) btnTesterFlag.onclick = function() {
        state.portalRequirePhoneFocus = !state.portalRequirePhoneFocus;
        try {
          localStorage.setItem(fn.PORTAL_REQUIRE_FOCUS_KEY, state.portalRequirePhoneFocus ? "1" : "0");
        } catch (_e) {
        }
        state.portalTesterFlagMsg = `✓ Phone Focus Gate toggled: ${state.portalRequirePhoneFocus ? "ON" : "OFF"}`;
        fn.renderDashboard();
        fn.renderPortalGlobalOverlays();
      };
      document.querySelectorAll("[data-portal-tutor-quiz]").forEach(function(b) {
        b.onclick = function() {
          const sid = this.getAttribute("data-portal-tutor-quiz") || "biology";
          fn.launchInTestsTab({ type: "custom", subjectId: sid, chapterIds: [], mcqCount: 25, shortCount: 0, longCount: 0, durationMin: 25, difficulty: "board", practiceMode: "instant" });
        };
      });
      const btnPortalSimulateCrash = document.getElementById("btnPortalSimulateCrash");
      if (btnPortalSimulateCrash) btnPortalSimulateCrash.onclick = function() {
        try {
          if (window.AndroidBridge && window.AndroidBridge.reportWebError) {
            window.AndroidBridge.reportWebError("QA_SIMULATED_CRASH", "Simulated tester crash log for admin triage verification");
          }
          fn.showActionError(fn.t("Simulated test crash logged.", "टेस्ट क्रैश लॉग भेजा गया।"));
        } catch (_e) {
        }
      };
      const btnPortalOemStoreUpdate = document.getElementById("btnPortalOemStoreUpdate");
      if (btnPortalOemStoreUpdate) btnPortalOemStoreUpdate.onclick = function() {
        try {
          const pkg = this.getAttribute("data-oem-pkg") || "";
          const url = this.getAttribute("data-oem-url") || "";
          const bridge = window.AndroidBridge || window.NativeBridge;
          if (bridge && bridge.openOemStoreUpdate) bridge.openOemStoreUpdate(pkg, url);
        } catch (_e) {
        }
      };
      document.querySelectorAll("[data-portal-pending-action]").forEach((b) => {
        b.onclick = function() {
          const act = this.getAttribute("data-portal-pending-action");
          if (act === "open-settings" && window.AndroidBridge && window.AndroidBridge.openSettings) {
            window.AndroidBridge.openSettings();
          } else if (act === "open-auth") {
            state.portalAuthModalOpen = true;
            state.portalAuthGateAutoOpened = false;
            if (MODE === "dashboard") fn.renderDashboard();
          } else if (act === "open-focus" && window.AndroidBridge && window.AndroidBridge.openPhoneFocusSettings) {
            window.AndroidBridge.openPhoneFocusSettings();
          } else if (act === "open-guard") {
            state.portalUninstallStatus = "";
            state.portalUninstallModalOpen = true;
            if (MODE === "dashboard") fn.renderDashboard();
          }
        };
      });
      const btnPortalOpenUninstallGuard = document.getElementById("btnPortalOpenUninstallGuard");
      if (btnPortalOpenUninstallGuard) btnPortalOpenUninstallGuard.onclick = function() {
        state.portalUninstallStatus = "";
        state.portalUninstallModalOpen = true;
        if (MODE === "dashboard") fn.renderDashboard();
      };
      fn.bindPortalUninstallModalEvents();
      const btnPortalOpenPhoneFocusPanel = document.getElementById("btnPortalOpenPhoneFocusPanel");
      if (btnPortalOpenPhoneFocusPanel) btnPortalOpenPhoneFocusPanel.onclick = function() {
        try {
          if (window.AndroidBridge && window.AndroidBridge.openPhoneFocusSettings) window.AndroidBridge.openPhoneFocusSettings();
          else if (window.NativeBridge && window.NativeBridge.openPhoneFocusSettings) window.NativeBridge.openPhoneFocusSettings();
        } catch (_e) {
        }
      };
      const btnPortalRefreshWellbeing = document.getElementById("btnPortalRefreshWellbeing");
      if (btnPortalRefreshWellbeing) btnPortalRefreshWellbeing.onclick = function() {
        fn.refreshPortalDigitalWellbeing();
        if (MODE === "dashboard") fn.renderDashboard();
        fn.renderPortalGlobalOverlays();
      };
      const chkPortalRequirePhoneFocus = document.getElementById("chkPortalRequirePhoneFocus");
      if (chkPortalRequirePhoneFocus) chkPortalRequirePhoneFocus.onchange = function() {
        state.portalRequirePhoneFocus = Boolean(this.checked);
        try {
          localStorage.setItem(fn.PORTAL_REQUIRE_FOCUS_KEY, state.portalRequirePhoneFocus ? "1" : "0");
        } catch (_e) {
        }
        fn.renderPortalGlobalOverlays();
        if (MODE === "dashboard") fn.renderDashboard();
      };
      const btnPortalOpenEbooksLibrary = document.getElementById("btnPortalOpenEbooksLibrary");
      if (btnPortalOpenEbooksLibrary) btnPortalOpenEbooksLibrary.onclick = function() {
        fn.closeAllPortalModals();
        state.portalEbooksModalOpen = true;
        fn.renderPortalGlobalOverlays();
        fn.loadPortalEbooksCatalog().then(function() {
          fn.renderPortalGlobalOverlays();
        }).catch(function() {
        });
      };
      const btnClosePortalAdmin = document.getElementById("btnClosePortalAdmin");
      if (btnClosePortalAdmin) btnClosePortalAdmin.onclick = function() {
        state.portalAdminModalOpen = false;
        state.portalAdminVault = null;
        if (MODE === "dashboard") fn.renderDashboard();
      };
      const portalAdminBackdrop = document.getElementById("portalAdminBackdrop");
      if (portalAdminBackdrop) portalAdminBackdrop.onclick = function(e) {
        if (e.target === portalAdminBackdrop) {
          state.portalAdminModalOpen = false;
          state.portalAdminVault = null;
          if (MODE === "dashboard") fn.renderDashboard();
        }
      };
      const btnPortalAdminRefresh = document.getElementById("btnPortalAdminRefresh");
      if (btnPortalAdminRefresh) btnPortalAdminRefresh.onclick = fn.openPortalAdminPanel;
      document.querySelectorAll("[data-portal-grant-feat]").forEach(function(btn) {
        btn.onclick = function() {
          const uid = btn.getAttribute("data-portal-grant-uid") || "";
          const fid = btn.getAttribute("data-portal-grant-feat") || "";
          const val = btn.getAttribute("data-portal-grant-val") || "default";
          if (!uid || !fid) return;
          const nextMap = fn.getPortalFeatureGrantsMap(uid);
          if (val === "default") {
            delete nextMap[fid];
          } else {
            nextMap[fid] = { featureId: fid, enabled: val === "on" };
          }
          try {
            localStorage.setItem("abhyasos.featureGrants.v1." + uid, JSON.stringify(nextMap));
          } catch (_e) {
          }
          if (window.AndroidBridge && typeof window.AndroidBridge.setFeatureGrantJson === "function") {
            try {
              window.AndroidBridge.setFeatureGrantJson(uid, fid, val);
            } catch (_e) {
            }
          }
          if (MODE === "dashboard") fn.renderDashboard();
        };
      });
      document.querySelectorAll("[data-portal-process-deletion]").forEach(function(btn) {
        btn.onclick = function() {
          const uid = btn.getAttribute("data-portal-process-deletion") || "";
          if (!uid) return;
          state.portalAdminDeletionBusyUid = uid;
          state.portalAdminDeletionStatus = "";
          if (window.AndroidBridge && typeof window.AndroidBridge.adminProcessDeletionRequest === "function") {
            window.AndroidBridge.adminProcessDeletionRequest(uid);
          }
          if (MODE === "dashboard") fn.renderDashboard();
        };
      });
      document.querySelectorAll("[data-portal-reject-deletion]").forEach(function(btn) {
        btn.onclick = function() {
          const uid = btn.getAttribute("data-portal-reject-deletion") || "";
          if (!uid) return;
          state.portalAdminDeletionBusyUid = uid;
          state.portalAdminDeletionStatus = "";
          if (window.AndroidBridge && typeof window.AndroidBridge.adminRejectDeletionRequest === "function") {
            window.AndroidBridge.adminRejectDeletionRequest(uid);
          }
          if (MODE === "dashboard") fn.renderDashboard();
        };
      });
      ["users", "questions", "notes", "features", "leaderboard", "tests", "studio", "roles", "auth", "updates", "uninstall", "crashes", "audit", "deletions"].forEach(function(tabId) {
        const tabBtn = document.getElementById("btnAdminTab_" + tabId);
        if (tabBtn) tabBtn.onclick = function() {
          state.portalAdminTab = tabId;
          state.portalAdminVault = null;
          state.portalAdminEditQ = null;
          if (tabId === "features" && window.AndroidBridge && typeof window.AndroidBridge.fetchAppConfigJson === "function") {
            try {
              window.AndroidBridge.fetchAppConfigJson("feature_controls", "portal_feature_cfg");
            } catch (_e) {
            }
          } else if (tabId === "leaderboard" && window.AndroidBridge && typeof window.AndroidBridge.fetchAppConfigJson === "function") {
            try {
              window.AndroidBridge.fetchAppConfigJson("leaderboard_config", "portal_lb_cfg");
            } catch (_e) {
            }
          } else if (tabId === "studio" && window.AndroidBridge) {
            if (typeof window.AndroidBridge.fetchAppConfigJson === "function") {
              try {
                window.AndroidBridge.fetchAppConfigJson("firebase_rules_meta", "studio_rules_meta");
              } catch (_e) {
              }
            }
            if (!state.portalStudioDocs.length && typeof window.AndroidBridge.adminListCollection === "function") {
              state.portalStudioLoading = true;
              try {
                window.AndroidBridge.adminListCollection(state.portalStudioCollection, "studio_list");
              } catch (_e) {
                state.portalStudioLoading = false;
              }
            }
          } else if (tabId === "roles" && window.AndroidBridge) {
            if (typeof window.AndroidBridge.adminFetchCustomRoles === "function") {
              try {
                window.AndroidBridge.adminFetchCustomRoles("roles_tab");
              } catch (_e) {
              }
            }
            if (typeof window.AndroidBridge.fetchAppConfigJson === "function") {
              try {
                window.AndroidBridge.fetchAppConfigJson("view_as_policy", "roles_policy");
              } catch (_e) {
              }
            }
          } else if (tabId === "auth" && window.AndroidBridge && typeof window.AndroidBridge.fetchAppConfigJson === "function") {
            try {
              window.AndroidBridge.fetchAppConfigJson("auth_settings", "portal_auth_cfg");
            } catch (_e) {
            }
          } else if (tabId === "updates" && window.AndroidBridge && typeof window.AndroidBridge.fetchAppConfigJson === "function") {
            try {
              window.AndroidBridge.fetchAppConfigJson("update_router", "portal_router_cfg");
            } catch (_e) {
            }
          } else if (tabId === "uninstall" && window.AndroidBridge && typeof window.AndroidBridge.adminListCollection === "function") {
            try {
              window.AndroidBridge.adminListCollection("uninstall_requests", "admin_uninstall_list");
            } catch (_e) {
            }
          }
          if (MODE === "dashboard") fn.renderDashboard();
        };
      });
      const studioDownloadBlob = function(filename, content) {
        try {
          const blob = new Blob([content], { type: "application/json" });
          const url = URL.createObjectURL(blob);
          const aEl = document.createElement("a");
          aEl.href = url;
          aEl.download = filename;
          document.body.appendChild(aEl);
          aEl.click();
          aEl.remove();
          URL.revokeObjectURL(url);
        } catch (_e) {
        }
      };
      const btnStudioApplyTpl = document.getElementById("btnPortalStudioApplyTpl");
      if (btnStudioApplyTpl) btnStudioApplyTpl.onclick = function() {
        const k = document.getElementById("selPortalStudioRulesTpl") && document.getElementById("selPortalStudioRulesTpl").value || "strict";
        state.portalStudioRulesText = fn.PORTAL_STUDIO_RULES_TEMPLATES[k] || fn.PORTAL_STUDIO_RULES_TEMPLATES.strict;
        state.portalStudioStatus = `✓ Applied "${k}" rules template.`;
        fn.renderDashboard();
      };
      const btnStudioCopyRules = document.getElementById("btnPortalStudioCopyRules");
      if (btnStudioCopyRules) btnStudioCopyRules.onclick = function() {
        const ta = document.getElementById("txtPortalStudioRules");
        const txt = ta ? ta.value : state.portalStudioRulesText;
        state.portalStudioRulesText = txt;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(function() {
            state.portalStudioStatus = "✓ Rules copied to clipboard.";
            fn.renderDashboard();
          }).catch(function() {
            state.portalStudioStatus = "Clipboard blocked — select text to copy.";
            fn.renderDashboard();
          });
        } else {
          state.portalStudioStatus = "Clipboard unavailable.";
          fn.renderDashboard();
        }
      };
      const btnStudioDownloadRules = document.getElementById("btnPortalStudioDownloadRules");
      if (btnStudioDownloadRules) btnStudioDownloadRules.onclick = function() {
        const ta = document.getElementById("txtPortalStudioRules");
        state.portalStudioRulesText = ta ? ta.value : state.portalStudioRulesText;
        studioDownloadBlob("firestore.rules", state.portalStudioRulesText);
        state.portalStudioStatus = "✓ firestore.rules downloaded.";
        fn.renderDashboard();
      };
      const btnStudioSaveRules = document.getElementById("btnPortalStudioSaveRules");
      if (btnStudioSaveRules) btnStudioSaveRules.onclick = function() {
        const ta = document.getElementById("txtPortalStudioRules");
        const noteEl = document.getElementById("inpPortalStudioRulesNote");
        const tplEl = document.getElementById("selPortalStudioRulesTpl");
        state.portalStudioRulesText = ta ? ta.value : state.portalStudioRulesText;
        state.portalStudioRulesNote = noteEl ? noteEl.value.trim() : "";
        const payload = {
          template: tplEl ? tplEl.value : "strict",
          rulesHash: fn.portalSimpleHash(state.portalStudioRulesText),
          rulesText: state.portalStudioRulesText,
          note: state.portalStudioRulesNote,
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        try {
          localStorage.setItem(fn.PORTAL_RULES_META_CACHE_KEY, JSON.stringify(payload));
        } catch (_e) {
        }
        if (window.AndroidBridge && typeof window.AndroidBridge.adminUpsertDoc === "function") {
          window.AndroidBridge.adminUpsertDoc("app_config/firebase_rules_meta", JSON.stringify(payload), "studio_rules_save");
          state.portalStudioStatus = "⏳ Saving app_config/firebase_rules_meta…";
        } else {
          state.portalStudioStatus = `✓ Cached locally (hash ${payload.rulesHash}).`;
        }
        fn.renderDashboard();
      };
      const selStudioColl = document.getElementById("selPortalStudioCollection");
      if (selStudioColl) selStudioColl.onchange = function() {
        state.portalStudioCollection = String(this.value || "users");
        state.portalStudioDocs = [];
        state.portalStudioStatus = "";
        fn.renderDashboard();
      };
      const inpStudioSearch = document.getElementById("inpPortalStudioSearch");
      if (inpStudioSearch) inpStudioSearch.oninput = function() {
        state.portalStudioSearch = String(this.value || "");
        fn.renderDashboard();
      };
      const btnStudioList = document.getElementById("btnPortalStudioList");
      if (btnStudioList) btnStudioList.onclick = function() {
        if (window.AndroidBridge && typeof window.AndroidBridge.adminListCollection === "function") {
          state.portalStudioLoading = true;
          state.portalStudioStatus = `⏳ Fetching ${state.portalStudioCollection}…`;
          fn.renderDashboard();
          window.AndroidBridge.adminListCollection(state.portalStudioCollection, "studio_list");
        } else {
          state.portalStudioStatus = "WebAppBridge.adminListCollection unavailable in browser.";
          fn.renderDashboard();
        }
      };
      const btnStudioExport = document.getElementById("btnPortalStudioExport");
      if (btnStudioExport) btnStudioExport.onclick = function() {
        const exported = (state.portalStudioDocs || []).map(function(d) {
          return Object.assign({ id: d.id }, d.data || {});
        });
        studioDownloadBlob(`abhyasos_${state.portalStudioCollection}_export.json`, JSON.stringify(exported, null, 2));
        state.portalStudioStatus = `✓ Exported ${exported.length} doc(s) from ${state.portalStudioCollection}.`;
        fn.renderDashboard();
      };
      document.querySelectorAll("[data-portal-studio-edit]").forEach(function(btn) {
        btn.onclick = function() {
          const did = this.getAttribute("data-portal-studio-edit") || "";
          const found = (state.portalStudioDocs || []).find(function(d) {
            return d.id === did;
          });
          state.portalStudioDocId = did;
          state.portalStudioDocJson = found ? JSON.stringify(found.data || {}, null, 2) : "{}";
          fn.renderDashboard();
        };
      });
      const btnStudioUpsert = document.getElementById("btnPortalStudioUpsertDoc");
      if (btnStudioUpsert) btnStudioUpsert.onclick = function() {
        const idEl = document.getElementById("inpPortalStudioDocId");
        const jsonEl = document.getElementById("txtPortalStudioDocJson");
        state.portalStudioDocId = String(idEl && idEl.value || "").trim();
        state.portalStudioDocJson = String(jsonEl && jsonEl.value || "");
        if (!state.portalStudioDocId) {
          state.portalStudioStatus = "✖ Document ID required.";
          fn.renderDashboard();
          return;
        }
        let parsed = null;
        try {
          parsed = JSON.parse(state.portalStudioDocJson);
          if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("object");
        } catch (_e) {
          state.portalStudioStatus = "✖ Invalid JSON object.";
          fn.renderDashboard();
          return;
        }
        const relPath = state.portalStudioCollection + "/" + state.portalStudioDocId;
        if (window.AndroidBridge && typeof window.AndroidBridge.adminUpsertDoc === "function") {
          window.AndroidBridge.adminUpsertDoc(relPath, JSON.stringify(parsed), "studio_doc_upsert");
          state.portalStudioStatus = `⏳ Upserting ${relPath}…`;
        } else {
          state.portalStudioStatus = "WebAppBridge.adminUpsertDoc unavailable in browser.";
        }
        fn.renderDashboard();
      };
      const btnSaveRole = document.getElementById("btnPortalSaveCustomRole");
      if (btnSaveRole) btnSaveRole.onclick = function() {
        const rawSlug = String(document.getElementById("inpPortalRoleSlug") && document.getElementById("inpPortalRoleSlug").value || "").trim();
        const label = String(document.getElementById("inpPortalRoleName") && document.getElementById("inpPortalRoleName").value || "").trim();
        const cleanSlug = (rawSlug.indexOf("custom:") === 0 ? rawSlug.slice(7) : rawSlug || label).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32);
        if (!cleanSlug || !label) {
          state.portalRoleBuilderStatus = "✖ Slug and Label are required.";
          fn.renderDashboard();
          return;
        }
        const permissions = {};
        document.querySelectorAll('input[name="portalRoleCap"]:checked').forEach(function(el) {
          permissions[el.value] = true;
        });
        const roleDoc = {
          roleId: cleanSlug,
          name: label,
          label,
          icon: String(document.getElementById("inpPortalRoleIcon") && document.getElementById("inpPortalRoleIcon").value || "🎭").trim() || "🎭",
          color: String(document.getElementById("selPortalRoleColor") && document.getElementById("selPortalRoleColor").value || "#7C3AED"),
          frontPageMode: String(document.getElementById("selPortalRoleFrontMode") && document.getElementById("selPortalRoleFrontMode").value || "custom_dashboard"),
          trackScope: String(document.getElementById("inpPortalRoleTrack") && document.getElementById("inpPortalRoleTrack").value || "All").trim() || "All",
          permissions,
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        const idx = (state.portalCustomRoles || []).findIndex(function(r2) {
          return String(r2.roleId || r2.id || r2._docId || "") === cleanSlug;
        });
        if (idx >= 0) state.portalCustomRoles[idx] = roleDoc;
        else state.portalCustomRoles.push(roleDoc);
        try {
          localStorage.setItem(fn.PORTAL_CUSTOM_ROLES_CACHE_KEY, JSON.stringify(state.portalCustomRoles));
        } catch (_e) {
        }
        state.portalRoleEditSlug = "";
        if (window.AndroidBridge && typeof window.AndroidBridge.adminUpsertDoc === "function") {
          window.AndroidBridge.adminUpsertDoc("custom_roles/" + cleanSlug, JSON.stringify(roleDoc), "role_upsert");
          state.portalRoleBuilderStatus = `⏳ Saving custom_roles/${cleanSlug}…`;
        } else {
          state.portalRoleBuilderStatus = `✓ Saved custom:${cleanSlug} locally.`;
        }
        fn.renderDashboard();
      };
      const btnCancelEditRole = document.getElementById("btnPortalCancelEditRole");
      if (btnCancelEditRole) btnCancelEditRole.onclick = function() {
        state.portalRoleEditSlug = "";
        fn.renderDashboard();
      };
      document.querySelectorAll("[data-portal-edit-role]").forEach(function(b) {
        b.onclick = function() {
          state.portalRoleEditSlug = this.getAttribute("data-portal-edit-role") || "";
          fn.renderDashboard();
        };
      });
      const btnSavePolicy = document.getElementById("btnPortalSaveViewAsPolicy");
      if (btnSavePolicy) btnSavePolicy.onclick = function() {
        const adminAllowed = Array.from(document.querySelectorAll("[data-portal-policy-admin]:checked")).map(function(el) {
          return el.value;
        });
        const testerAllowed = Array.from(document.querySelectorAll("[data-portal-policy-tester]:checked")).map(function(el) {
          return el.value;
        });
        const policy = {
          ownerOnlyRoles: ["owner"],
          adminAllowedViewAs: adminAllowed,
          testerAllowedViewAs: testerAllowed,
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        fn.applyPortalAppConfigPayload("view_as_policy", policy);
        if (window.AndroidBridge && typeof window.AndroidBridge.adminUpsertDoc === "function") {
          window.AndroidBridge.adminUpsertDoc("app_config/view_as_policy", JSON.stringify(policy), "policy_save");
          state.portalPolicyStatus = "⏳ Saving app_config/view_as_policy…";
        } else {
          state.portalPolicyStatus = "✓ Delegation policy cached locally.";
        }
        fn.renderDashboard();
      };
      const btnAdminSaveAuth = document.getElementById("btnPortalAdminSaveAuthSettings");
      if (btnAdminSaveAuth) btnAdminSaveAuth.onclick = function() {
        const cfg = fn.normalizePortalAuthSettings({
          googleAuthEnabled: Boolean(document.getElementById("chkAdminAuthGoogle") && document.getElementById("chkAdminAuthGoogle").checked),
          emailAuthEnabled: Boolean(document.getElementById("chkAdminAuthEmail") && document.getElementById("chkAdminAuthEmail").checked),
          whatsappOtpEnabled: Boolean(document.getElementById("chkAdminAuthWa") && document.getElementById("chkAdminAuthWa").checked),
          phoneSmsEnabled: Boolean(document.getElementById("chkAdminAuthSms") && document.getElementById("chkAdminAuthSms").checked),
          whatsappProvider: document.getElementById("selAdminAuthWaProvider") && document.getElementById("selAdminAuthWaProvider").value || "meta_cloud_api",
          whatsappPhoneNumberId: String(document.getElementById("inpAdminAuthWaPhoneId") && document.getElementById("inpAdminAuthWaPhoneId").value || "").trim(),
          whatsappTemplateName: String(document.getElementById("inpAdminAuthWaTpl") && document.getElementById("inpAdminAuthWaTpl").value || "abhyasos_otp_verify").trim(),
          whatsappWebhookUrl: String(document.getElementById("inpAdminAuthWaWebhook") && document.getElementById("inpAdminAuthWaWebhook").value || "").trim()
        });
        fn.applyPortalAppConfigPayload("auth_settings", cfg);
        if (window.AndroidBridge && typeof window.AndroidBridge.adminUpsertDoc === "function") {
          window.AndroidBridge.adminUpsertDoc("app_config/auth_settings", JSON.stringify(cfg), "auth_settings_save");
          state.portalAdminAuthStatus = "⏳ Saving app_config/auth_settings…";
        } else {
          state.portalAdminAuthStatus = "✓ Saved to offline cache (abhyasos_auth_settings_v1).";
        }
        fn.renderDashboard();
      };
      const btnAdminSaveWaCloud = document.getElementById("btnPortalAdminSaveWaCloud");
      if (btnAdminSaveWaCloud) btnAdminSaveWaCloud.onclick = function() {
        const cfg = {
          enabled: Boolean(document.getElementById("chkAdminWaCloudEnabled") && document.getElementById("chkAdminWaCloudEnabled").checked),
          phoneNumberId: String(document.getElementById("inpAdminWaCloudPhoneId") && document.getElementById("inpAdminWaCloudPhoneId").value || "").trim(),
          whatsappBusinessAccountId: String(document.getElementById("inpAdminWaCloudWabaId") && document.getElementById("inpAdminWaCloudWabaId").value || "").trim(),
          accessToken: String(document.getElementById("inpAdminWaCloudToken") && document.getElementById("inpAdminWaCloudToken").value || "").trim(),
          templateName: String(document.getElementById("inpAdminWaCloudTpl") && document.getElementById("inpAdminWaCloudTpl").value || "abhyasos_otp").trim(),
          languageCode: "en_US"
        };
        state.portalWaCloudConfig = cfg;
        try {
          localStorage.setItem(fn.PORTAL_WA_CLOUD_CACHE_KEY, JSON.stringify(cfg));
        } catch (_e) {
        }
        if (window.AndroidBridge && typeof window.AndroidBridge.adminUpsertDoc === "function") {
          window.AndroidBridge.adminUpsertDoc("system_config/whatsapp_cloud", JSON.stringify(cfg), "wa_cloud_save");
          state.portalAdminWaCloudStatus = "⏳ Saving system_config/whatsapp_cloud…";
        } else {
          state.portalAdminWaCloudStatus = "✓ Cached locally.";
        }
        fn.renderDashboard();
      };
      const readPortalRouterAdminForm = function() {
        const stores = {};
        document.querySelectorAll("[data-admin-oem-pub]").forEach(function(el) {
          const k = el.getAttribute("data-admin-oem-pub") || "";
          const pkgEl = document.querySelector(`[data-admin-oem-pkg="${k}"]`);
          const urlEl = document.querySelector(`[data-admin-oem-url="${k}"]`);
          const verEl = document.querySelector(`[data-admin-oem-ver="${k}"]`);
          stores[k] = {
            published: Boolean(el.checked),
            packageName: String(pkgEl && pkgEl.value || "").trim(),
            url: String(urlEl && urlEl.value || "").trim(),
            latestVersion: String(verEl && verEl.value || "").trim()
          };
        });
        return {
          globalOemRouterEnabled: Boolean(document.getElementById("chkAdminOemRouterGlobal") && document.getElementById("chkAdminOemRouterGlobal").checked),
          stores,
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        };
      };
      const btnAdminSaveRouter = document.getElementById("btnPortalAdminSaveRouter");
      if (btnAdminSaveRouter) btnAdminSaveRouter.onclick = function() {
        const cfg = readPortalRouterAdminForm();
        fn.applyPortalAppConfigPayload("update_router", cfg);
        if (window.AndroidBridge && typeof window.AndroidBridge.adminUpsertDoc === "function") {
          window.AndroidBridge.adminUpsertDoc("app_config/update_router", JSON.stringify(cfg), "update_router_save");
          state.portalAdminRouterStatus = "⏳ Saving app_config/update_router…";
        } else {
          state.portalAdminRouterStatus = "✓ Saved locally.";
        }
        fn.renderDashboard();
      };
      const btnAdminDownloadRouter = document.getElementById("btnPortalAdminDownloadRouter");
      if (btnAdminDownloadRouter) btnAdminDownloadRouter.onclick = function() {
        studioDownloadBlob("update_router.json", JSON.stringify(readPortalRouterAdminForm(), null, 2));
        state.portalAdminRouterStatus = "✓ update_router.json downloaded.";
        fn.renderDashboard();
      };
      const btnAdminRefreshUninstall = document.getElementById("btnPortalAdminRefreshUninstall");
      if (btnAdminRefreshUninstall) btnAdminRefreshUninstall.onclick = function() {
        if (window.AndroidBridge && typeof window.AndroidBridge.adminListCollection === "function") {
          state.portalAdminUninstallStatus = "⏳ Refreshing queue…";
          fn.renderDashboard();
          window.AndroidBridge.adminListCollection("uninstall_requests", "admin_uninstall_list");
        } else if (window.AndroidBridge && typeof window.AndroidBridge.adminFetchDashboard === "function") {
          window.AndroidBridge.adminFetchDashboard();
        }
      };
      const resolveUninstallRow = function(uid, approve) {
        if (!uid) return;
        if (window.AndroidBridge && typeof window.AndroidBridge.adminResolveUninstallRequest === "function") {
          window.AndroidBridge.adminResolveUninstallRequest(uid, Boolean(approve), "uninstall_resolve_" + uid);
          state.portalAdminUninstallStatus = `⏳ ${approve ? "Approving" : "Rejecting"} ${uid}…`;
        } else {
          state.portalAdminUninstallStatus = "WebAppBridge.adminResolveUninstallRequest unavailable.";
        }
        (state.portalAdminData.uninstallRequests || []).forEach(function(r2) {
          if (String(r2.uid || r2._docId || "") === uid) r2.status = approve ? "approved" : "disapproved";
        });
        fn.renderDashboard();
      };
      document.querySelectorAll("[data-admin-uninstall-approve]").forEach(function(btn) {
        btn.onclick = function() {
          resolveUninstallRow(this.getAttribute("data-admin-uninstall-approve") || "", true);
        };
      });
      document.querySelectorAll("[data-admin-uninstall-reject]").forEach(function(btn) {
        btn.onclick = function() {
          resolveUninstallRow(this.getAttribute("data-admin-uninstall-reject") || "", false);
        };
      });
      document.querySelectorAll("[data-portal-admin-q-class]").forEach(function(btn) {
        btn.onclick = function() {
          state.portalAdminQClass = btn.getAttribute("data-portal-admin-q-class") || "all";
          state.portalAdminQUnit = "all";
          state.portalAdminQCh = "all";
          state.portalAdminQTopic = "all";
          state.portalAdminQPage = 0;
          state.portalAdminEditQ = null;
          if (MODE === "dashboard") fn.renderDashboard();
        };
      });
      const btnPortalAdminQPrev = document.getElementById("btnPortalAdminQPrev");
      if (btnPortalAdminQPrev) btnPortalAdminQPrev.onclick = function() {
        if (state.portalAdminQPage > 0) {
          state.portalAdminQPage--;
          if (MODE === "dashboard") fn.renderDashboard();
        }
      };
      const btnPortalAdminQNext = document.getElementById("btnPortalAdminQNext");
      if (btnPortalAdminQNext) btnPortalAdminQNext.onclick = function() {
        state.portalAdminQPage++;
        if (MODE === "dashboard") fn.renderDashboard();
      };
      const selPortalFeatureScope = document.getElementById("selPortalFeatureScope");
      if (selPortalFeatureScope) selPortalFeatureScope.onchange = function() {
        state.portalAdminFeatureScopeId = String(selPortalFeatureScope.value || "class_6");
        state.portalAdminFeatureStatus = "";
        if (MODE === "dashboard") fn.renderDashboard();
      };
      document.querySelectorAll("[data-portal-feat-toggle]").forEach(function(cb) {
        cb.onchange = function() {
          const fid = cb.getAttribute("data-portal-feat-toggle");
          if (!fid) return;
          const scopes = Object.assign({}, state.portalFeatureControls && state.portalFeatureControls.scopes || {});
          const sMap = Object.assign({}, scopes[state.portalAdminFeatureScopeId] || {});
          if (cb.checked) delete sMap[fid];
          else sMap[fid] = false;
          if (Object.keys(sMap).length === 0) delete scopes[state.portalAdminFeatureScopeId];
          else scopes[state.portalAdminFeatureScopeId] = sMap;
          state.portalFeatureControls = Object.assign({}, state.portalFeatureControls, { scopes });
          try {
            localStorage.setItem("abhyasos.featureControls.v1", JSON.stringify(state.portalFeatureControls));
          } catch (_e) {
          }
          if (MODE === "dashboard") fn.renderDashboard();
        };
      });
      const btnPortalEnableScopeFeatures = document.getElementById("btnPortalEnableScopeFeatures");
      if (btnPortalEnableScopeFeatures) btnPortalEnableScopeFeatures.onclick = function() {
        const scopes = Object.assign({}, state.portalFeatureControls && state.portalFeatureControls.scopes || {});
        delete scopes[state.portalAdminFeatureScopeId];
        state.portalFeatureControls = Object.assign({}, state.portalFeatureControls, { scopes });
        try {
          localStorage.setItem("abhyasos.featureControls.v1", JSON.stringify(state.portalFeatureControls));
        } catch (_e) {
        }
        if (MODE === "dashboard") fn.renderDashboard();
      };
      document.querySelectorAll("[data-portal-global-theme]").forEach(function(cb) {
        cb.onchange = function() {
          const tid = cb.getAttribute("data-portal-global-theme");
          if (!tid) return;
          const allIds = _SHARED_KNOWN_THEME_IDS || ["system", "abhyas-dark", "abhyas-light", "editorial", "sepia", "midnight", "cyber", "eye-shield"];
          const prev = Array.isArray(state.portalFeatureControls && state.portalFeatureControls.allowedThemes) && state.portalFeatureControls.allowedThemes.length > 0 ? state.portalFeatureControls.allowedThemes.slice() : allIds.slice();
          const set = new Set(prev);
          if (cb.checked) set.add(tid);
          else set.delete(tid);
          if (set.size === 0) set.add("abhyas-dark");
          const nextList = set.size === allIds.length ? [] : allIds.filter(function(id) {
            return set.has(id);
          });
          state.portalFeatureControls = Object.assign({}, state.portalFeatureControls, { allowedThemes: nextList });
          try {
            localStorage.setItem("abhyasos.featureControls.v1", JSON.stringify(state.portalFeatureControls));
          } catch (_e) {
          }
          if (MODE === "dashboard") fn.renderDashboard();
        };
      });
      document.querySelectorAll("[data-portal-scope-theme]").forEach(function(cb) {
        cb.onchange = function() {
          const tid = cb.getAttribute("data-portal-scope-theme");
          if (!tid) return;
          const allIds = _SHARED_KNOWN_THEME_IDS || ["system", "abhyas-dark", "abhyas-light", "editorial", "sepia", "midnight", "cyber", "eye-shield"];
          const scopes = Object.assign({}, state.portalFeatureControls && state.portalFeatureControls.scopes || {});
          const sMap = Object.assign({}, scopes[state.portalAdminFeatureScopeId] || {});
          const set = new Set(Array.isArray(sMap.allowedThemes) ? sMap.allowedThemes : []);
          if (cb.checked) set.add(tid);
          else set.delete(tid);
          if (set.size === 0) delete sMap.allowedThemes;
          else sMap.allowedThemes = allIds.filter(function(id) {
            return set.has(id);
          });
          if (Object.keys(sMap).length === 0) delete scopes[state.portalAdminFeatureScopeId];
          else scopes[state.portalAdminFeatureScopeId] = sMap;
          state.portalFeatureControls = Object.assign({}, state.portalFeatureControls, { scopes });
          try {
            localStorage.setItem("abhyasos.featureControls.v1", JSON.stringify(state.portalFeatureControls));
          } catch (_e) {
          }
          if (MODE === "dashboard") fn.renderDashboard();
        };
      });
      const btnPortalResetAllowedThemes = document.getElementById("btnPortalResetAllowedThemes");
      if (btnPortalResetAllowedThemes) btnPortalResetAllowedThemes.onclick = function() {
        const scopes = Object.assign({}, state.portalFeatureControls && state.portalFeatureControls.scopes || {});
        if (scopes[state.portalAdminFeatureScopeId]) {
          const sMap = Object.assign({}, scopes[state.portalAdminFeatureScopeId]);
          delete sMap.allowedThemes;
          if (Object.keys(sMap).length === 0) delete scopes[state.portalAdminFeatureScopeId];
          else scopes[state.portalAdminFeatureScopeId] = sMap;
        }
        state.portalFeatureControls = Object.assign({}, state.portalFeatureControls, { allowedThemes: [], scopes });
        try {
          localStorage.setItem("abhyasos.featureControls.v1", JSON.stringify(state.portalFeatureControls));
        } catch (_e) {
        }
        if (MODE === "dashboard") fn.renderDashboard();
      };
      const btnPortalSaveFeatures = document.getElementById("btnPortalSaveFeatures");
      if (btnPortalSaveFeatures) btnPortalSaveFeatures.onclick = function() {
        state.portalFeatureControls = Object.assign({}, state.portalFeatureControls, { version: 1, updatedAtIso: (/* @__PURE__ */ new Date()).toISOString() });
        const rawJson = JSON.stringify(state.portalFeatureControls);
        try {
          localStorage.setItem("abhyasos.featureControls.v1", rawJson);
        } catch (_e) {
        }
        fn.enforcePortalAllowedThemeIfNeeded();
        if (window.AndroidBridge && typeof window.AndroidBridge.setFeatureControlsJson === "function") {
          try {
            window.AndroidBridge.setFeatureControlsJson(rawJson);
          } catch (_e) {
          }
        }
        if (window.AndroidBridge && typeof window.AndroidBridge.adminUpsertDoc === "function") {
          try {
            window.AndroidBridge.adminUpsertDoc("app_config/feature_controls", rawJson, "portal_save_features");
          } catch (_e) {
          }
        }
        state.portalAdminFeatureStatus = fn.t("✓ Saved & synced!", "✓ सेव व सिंक हो गया!");
        if (MODE === "dashboard") fn.renderDashboard();
      };
      const adminQSubSelect = document.getElementById("adminQSubSelect");
      if (adminQSubSelect) adminQSubSelect.onchange = function() {
        state.portalAdminQSub = String(adminQSubSelect.value || "biology");
        state.portalAdminQUnit = "all";
        state.portalAdminQCh = "all";
        state.portalAdminQTopic = "all";
        state.portalAdminQPage = 0;
        state.portalAdminEditQ = null;
        if (MODE === "dashboard") fn.renderDashboard();
      };
      const adminQUnitSelect = document.getElementById("adminQUnitSelect");
      if (adminQUnitSelect) adminQUnitSelect.onchange = function() {
        state.portalAdminQUnit = String(adminQUnitSelect.value || "all");
        state.portalAdminQCh = "all";
        state.portalAdminQTopic = "all";
        state.portalAdminEditQ = null;
        if (MODE === "dashboard") fn.renderDashboard();
      };
      const adminQChSelect = document.getElementById("adminQChSelect");
      if (adminQChSelect) adminQChSelect.onchange = function() {
        state.portalAdminQCh = String(adminQChSelect.value || "all");
        state.portalAdminQTopic = "all";
        state.portalAdminEditQ = null;
        if (MODE === "dashboard") fn.renderDashboard();
      };
      const adminQTopicSelect = document.getElementById("adminQTopicSelect");
      if (adminQTopicSelect) adminQTopicSelect.onchange = function() {
        state.portalAdminQTopic = String(adminQTopicSelect.value || "all");
        state.portalAdminEditQ = null;
        if (MODE === "dashboard") fn.renderDashboard();
      };
      const adminQSearchInput = document.getElementById("adminQSearchInput");
      if (adminQSearchInput) adminQSearchInput.oninput = function(e) {
        state.portalAdminQSearch = String(e.target.value || "");
        if (MODE === "dashboard") fn.renderDashboard();
      };
      const btnAdminAddNewQ = document.getElementById("btnAdminAddNewQ");
      if (btnAdminAddNewQ) btnAdminAddNewQ.onclick = function() {
        const chNum = state.portalAdminQCh !== "all" ? Number(state.portalAdminQCh) : 1;
        const newId = state.portalAdminQSub.slice(0, 3).toUpperCase() + "-CH" + String(chNum).padStart(2, "0") + "-C" + String(Date.now()).slice(-4);
        state.portalAdminEditQ = { id: newId, chapterId: chNum, question: "", options: ["", "", "", ""], correctIndex: 0, explanation: "", isCustom: true };
        if (MODE === "dashboard") fn.renderDashboard();
      };
      const btnAdminCancelQEdit = document.getElementById("btnAdminCancelQEdit");
      if (btnAdminCancelQEdit) btnAdminCancelQEdit.onclick = function() {
        state.portalAdminEditQ = null;
        if (MODE === "dashboard") fn.renderDashboard();
      };
      document.querySelectorAll("[data-admin-edit-qid]").forEach(function(btn) {
        btn.onclick = function() {
          const qid = btn.getAttribute("data-admin-edit-qid");
          const qData = fn.getAdminQuestionsList(state.portalAdminQSub, state.portalAdminQUnit, state.portalAdminQCh, state.portalAdminQTopic);
          const found = (qData.items || []).find(function(m) {
            return m.id === qid;
          });
          if (found) {
            state.portalAdminEditQ = {
              id: qid,
              chapterId: found.chapterId || 1,
              question: found.question || found.q || "",
              options: Array.isArray(found.options) ? found.options.slice(0, 4) : ["", "", "", ""],
              correctIndex: Number(found.correctIndex != null ? found.correctIndex : found.ans || 0),
              explanation: found.explanation || found.exp || "",
              isCustom: !!found.isCustom
            };
            if (MODE === "dashboard") fn.renderDashboard();
          }
        };
      });
      const btnAdminSaveQEdit = document.getElementById("btnAdminSaveQEdit");
      if (btnAdminSaveQEdit) btnAdminSaveQEdit.onclick = function() {
        const qid = (document.getElementById("adminQEditId") && document.getElementById("adminQEditId").value || "").trim();
        const chId = Number(document.getElementById("adminQEditCh") && document.getElementById("adminQEditCh").value || 1);
        const qTxt = (document.getElementById("adminQEditText") && document.getElementById("adminQEditText").value || "").trim();
        const opts = [0, 1, 2, 3].map(function(i) {
          return (document.getElementById("adminQEditOpt_" + i) && document.getElementById("adminQEditOpt_" + i).value || "").trim();
        });
        const ansIdx = Number(document.getElementById("adminQEditAns") && document.getElementById("adminQEditAns").value || 0);
        const exp = (document.getElementById("adminQEditExp") && document.getElementById("adminQEditExp").value || "").trim();
        if (!qid || !qTxt) return;
        if (window.AndroidBridge && window.AndroidBridge.adminSaveQuestionOverride) {
          window.AndroidBridge.adminSaveQuestionOverride(JSON.stringify({
            subjectId: state.portalAdminQSub,
            questionId: qid,
            chapterId: chId,
            question: qTxt,
            options: opts,
            correctIndex: ansIdx,
            explanation: exp,
            isCustom: !!(state.portalAdminEditQ && state.portalAdminEditQ.isCustom)
          }));
          state.portalAdminEditQ = null;
        }
      };
      const syncAdminNotesDraftFromDom = function() {
        const draft = state.portalAdminNotesChapter && typeof state.portalAdminNotesChapter === "object" ? state.portalAdminNotesChapter : {};
        const titleEnEl = document.getElementById("adminNotesTitleEn");
        const titleHiEl = document.getElementById("adminNotesTitleHi");
        const overviewEl = document.getElementById("adminNotesOverview");
        const statusEl = document.getElementById("adminNotesStatusSel");
        const publishAtEl = document.getElementById("adminNotesPublishAt");
        const htmlHiEl = document.getElementById("adminNotesHtmlHi");
        const htmlEnEl = document.getElementById("adminNotesHtmlEn");
        if (titleEnEl) draft.titleEnglish = String(titleEnEl.value || "");
        if (titleHiEl) draft.titleHindi = String(titleHiEl.value || "");
        if (overviewEl) draft.overview = String(overviewEl.value || "");
        if (statusEl) draft.status = String(statusEl.value || "published");
        if (publishAtEl) draft.publishAt = String(publishAtEl.value || "");
        if (htmlHiEl) draft.fullNotesHtml = String(htmlHiEl.value || "");
        if (htmlEnEl) draft.fullNotesHtmlEn = String(htmlEnEl.value || "");
        state.portalAdminNotesChapter = draft;
        return draft;
      };
      const refreshAdminNotesPreview = function() {
        const previewEl = document.getElementById("adminNotesPreview");
        if (!previewEl) return;
        const activeId = state.portalAdminNotesLang === "en" ? "adminNotesHtmlEn" : "adminNotesHtmlHi";
        const activeEl = document.getElementById(activeId);
        previewEl.innerHTML = activeEl ? String(activeEl.value || "") : "";
      };
      const adminNotesTitleEls = [document.getElementById("adminNotesTitleEn"), document.getElementById("adminNotesTitleHi"), document.getElementById("adminNotesOverview"), document.getElementById("adminNotesHtmlHi"), document.getElementById("adminNotesHtmlEn")];
      adminNotesTitleEls.forEach(function(el) {
        if (el) el.oninput = function() {
          syncAdminNotesDraftFromDom();
          refreshAdminNotesPreview();
        };
      });
      refreshAdminNotesPreview();
      document.querySelectorAll("[data-admin-notes-lang]").forEach(function(btn) {
        btn.onclick = function() {
          syncAdminNotesDraftFromDom();
          state.portalAdminNotesLang = String(btn.getAttribute("data-admin-notes-lang") || "hi") === "en" ? "en" : "hi";
          if (MODE === "dashboard") fn.renderDashboard();
        };
      });
      document.querySelectorAll("[data-admin-notes-view]").forEach(function(btn) {
        btn.onclick = function() {
          syncAdminNotesDraftFromDom();
          const v = String(btn.getAttribute("data-admin-notes-view") || "split");
          state.portalAdminNotesView = ["edit", "split", "preview"].indexOf(v) >= 0 ? v : "split";
          if (MODE === "dashboard") fn.renderDashboard();
        };
      });
      document.querySelectorAll("[data-admin-notes-fmt]").forEach(function(btn) {
        btn.onclick = function() {
          const fmt = String(btn.getAttribute("data-admin-notes-fmt") || "");
          const activeId = state.portalAdminNotesLang === "en" ? "adminNotesHtmlEn" : "adminNotesHtmlHi";
          const ta = document.getElementById(activeId);
          if (!ta) return;
          const start = typeof ta.selectionStart === "number" ? ta.selectionStart : ta.value.length;
          const end = typeof ta.selectionEnd === "number" ? ta.selectionEnd : ta.value.length;
          const sel = String(ta.value.slice(start, end) || "");
          let insert = sel;
          let caretAfter = start + sel.length;
          if (fmt === "strong") insert = "<strong>" + sel + "</strong>";
          else if (fmt === "em") insert = "<em>" + sel + "</em>";
          else if (fmt === "h2") insert = "<h2>" + sel + "</h2>";
          else if (fmt === "h3") insert = "<h3>" + sel + "</h3>";
          else if (fmt === "p") insert = "<p>" + sel + "</p>";
          else if (fmt === "ul") insert = "<ul><li>" + sel + "</li></ul>";
          else if (fmt === "ol") insert = "<ol><li>" + sel + "</li></ol>";
          else if (fmt === "li") insert = "<li>" + sel + "</li>";
          else if (fmt === "br") insert = "<br>";
          else return;
          caretAfter = start + insert.length;
          ta.value = String(ta.value.slice(0, start) || "") + insert + String(ta.value.slice(end) || "");
          syncAdminNotesDraftFromDom();
          refreshAdminNotesPreview();
          try {
            ta.focus();
            ta.setSelectionRange(caretAfter, caretAfter);
          } catch (_e) {
          }
        };
      });
      const btnAdminNotesLoad = document.getElementById("btnAdminNotesLoad");
      if (btnAdminNotesLoad) btnAdminNotesLoad.onclick = function() {
        syncAdminNotesDraftFromDom();
        const cls = String(document.getElementById("adminNotesClass") && document.getElementById("adminNotesClass").value || "class12");
        const subj = String(document.getElementById("adminNotesSubject") && document.getElementById("adminNotesSubject").value || "physics").toLowerCase();
        const chId = Math.max(1, Math.min(200, Number(document.getElementById("adminNotesChapterId") && document.getElementById("adminNotesChapterId").value || 1) || 1));
        state.portalAdminNotesClass = cls;
        state.portalAdminNotesSubject = subj;
        state.portalAdminNotesChapterId = chId;
        if (!window.AndroidBridge || typeof window.AndroidBridge.adminFetchChapterNotes !== "function") {
          state.portalAdminNotesStatus = "❌ " + fn.t("Chapter notes bridge unavailable.", "नोट्स ब्रिज उपलब्ध नहीं है।");
          if (MODE === "dashboard") fn.renderDashboard();
          return;
        }
        state.portalAdminNotesBusy = true;
        state.portalAdminNotesStatus = "⏳ " + fn.t("Loading chapter...", "अध्याय लोड हो रहा है...");
        if (MODE === "dashboard") fn.renderDashboard();
        window.AndroidBridge.adminFetchChapterNotes(cls, subj, chId, "admin_chapter_notes");
      };
      const btnAdminNotesSave = document.getElementById("btnAdminNotesSave");
      if (btnAdminNotesSave) btnAdminNotesSave.onclick = function() {
        const draft = syncAdminNotesDraftFromDom();
        const cls = String(document.getElementById("adminNotesClass") && document.getElementById("adminNotesClass").value || "class12");
        const subj = String(document.getElementById("adminNotesSubject") && document.getElementById("adminNotesSubject").value || "physics").toLowerCase();
        const chId = Math.max(1, Math.min(200, Number(document.getElementById("adminNotesChapterId") && document.getElementById("adminNotesChapterId").value || 1) || 1));
        state.portalAdminNotesClass = cls;
        state.portalAdminNotesSubject = subj;
        state.portalAdminNotesChapterId = chId;
        if (!window.AndroidBridge || typeof window.AndroidBridge.adminSaveChapterNotes !== "function") {
          state.portalAdminNotesStatus = "❌ " + fn.t("Chapter notes bridge unavailable.", "नोट्स ब्रिज उपलब्ध नहीं है।");
          if (MODE === "dashboard") fn.renderDashboard();
          return;
        }
        state.portalAdminNotesBusy = true;
        state.portalAdminNotesStatus = "⏳ " + fn.t("Saving chapter notes...", "अध्याय नोट्स सेव हो रहे हैं...");
        if (MODE === "dashboard") fn.renderDashboard();
        window.AndroidBridge.adminSaveChapterNotes(JSON.stringify({
          class: cls,
          subject: subj,
          chapterId: chId,
          titleEnglish: String(draft.titleEnglish || ""),
          titleHindi: String(draft.titleHindi || ""),
          overview: String(draft.overview || ""),
          fullNotesHtml: String(draft.fullNotesHtml || ""),
          fullNotesHtmlEn: String(draft.fullNotesHtmlEn || ""),
          status: draft.status,
          publishAt: draft.publishAt
        }), "admin_chapter_notes");
      };
      const btnAdminLaunchLive = document.getElementById("btnAdminLaunchLive");
      if (btnAdminLaunchLive) btnAdminLaunchLive.onclick = function() {
        const title = (document.getElementById("adminLiveTestTitle") && document.getElementById("adminLiveTestTitle").value || "").trim();
        const sub = document.getElementById("adminLiveTestSub") && document.getElementById("adminLiveTestSub").value || "biology";
        const pat = document.getElementById("adminLiveTestPat") && document.getElementById("adminLiveTestPat").value || "70m";
        const dur = Number(document.getElementById("adminLiveTestDur") && document.getElementById("adminLiveTestDur").value || 60);
        if (window.AndroidBridge && window.AndroidBridge.adminPublishLiveTest) {
          window.AndroidBridge.adminPublishLiveTest(JSON.stringify({ title, subjectId: sub, pattern: pat, durationMinutes: dur }));
        }
      };
      const btnAdminPushBc = document.getElementById("btnAdminPushBc");
      if (btnAdminPushBc) btnAdminPushBc.onclick = function() {
        const title = (document.getElementById("adminBcTitle") && document.getElementById("adminBcTitle").value || "").trim();
        const msg = (document.getElementById("adminBcMsg") && document.getElementById("adminBcMsg").value || "").trim();
        if (window.AndroidBridge && window.AndroidBridge.adminPublishBroadcast) {
          window.AndroidBridge.adminPublishBroadcast(JSON.stringify({ title, message: msg, active: true }));
        }
      };
      const btnAdminClearBc = document.getElementById("btnAdminClearBc");
      if (btnAdminClearBc) btnAdminClearBc.onclick = function() {
        if (window.AndroidBridge && window.AndroidBridge.adminPublishBroadcast) {
          window.AndroidBridge.adminPublishBroadcast(JSON.stringify({ title: "", message: "", active: false }));
        }
      };
      const adminSearchInput = document.getElementById("portalAdminSearchInput");
      if (adminSearchInput) adminSearchInput.oninput = function(e) {
        state.portalAdminSearch = String(e.target.value || "");
        if (MODE === "dashboard") fn.renderDashboard();
      };
      document.querySelectorAll("[data-admin-inspect]").forEach(function(btn) {
        btn.onclick = function() {
          const uid = btn.getAttribute("data-admin-inspect");
          if (uid && window.AndroidBridge && window.AndroidBridge.adminInspectStudent) {
            state.portalAdminVault = { loading: true, uid };
            if (MODE === "dashboard") fn.renderDashboard();
            window.AndroidBridge.adminInspectStudent(uid);
          }
        };
      });
      document.querySelectorAll("[data-admin-role-uid]").forEach(function(sel) {
        sel.onchange = function() {
          const uid = sel.getAttribute("data-admin-role-uid");
          const role = sel.value;
          if (uid && role && window.AndroidBridge && window.AndroidBridge.adminUpdateUserRole) {
            window.AndroidBridge.adminUpdateUserRole(uid, role);
          }
        };
      });
      document.querySelectorAll("[data-admin-end-test]").forEach(function(btn) {
        btn.onclick = function() {
          const tid = btn.getAttribute("data-admin-end-test");
          if (tid && window.AndroidBridge && window.AndroidBridge.adminEndLiveTest) {
            window.AndroidBridge.adminEndLiveTest(tid);
          }
        };
      });
      document.querySelectorAll("[data-admin-crash-id]").forEach(function(btn) {
        btn.onclick = function() {
          const cid = btn.getAttribute("data-admin-crash-id");
          const st = btn.getAttribute("data-admin-crash-next") || "resolved";
          if (cid && window.AndroidBridge && window.AndroidBridge.adminUpdateCrashStatus) {
            window.AndroidBridge.adminUpdateCrashStatus(cid, st);
          }
        };
      });
      const btnPortalOpenAuth = document.getElementById("btnPortalOpenAuth");
      if (btnPortalOpenAuth) btnPortalOpenAuth.onclick = function() {
        fn.closeAllPortalModals();
        state.portalAuthModalOpen = true;
        state.portalAuthGateAutoOpened = false;
        state.portalAuthError = "";
        if (window.AndroidBridge && typeof window.AndroidBridge.fetchAppConfigJson === "function") {
          try {
            window.AndroidBridge.fetchAppConfigJson("auth_settings", "portal_auth_cfg");
          } catch (_e) {
          }
        }
        if (MODE === "dashboard") fn.renderDashboard();
        else fn.renderPortalGlobalOverlays();
      };
      fn.bindPortalAuthModalEvents();
      const openPortalLiveSylModal = function() {
        fn.closeAllPortalModals();
        state.portalLiveSyllabusModalOpen = true;
        if (MODE === "dashboard") fn.renderDashboard();
      };
      const btnLiveSyl = document.getElementById("btnPortalLiveOpenSyllabus");
      if (btnLiveSyl) btnLiveSyl.onclick = openPortalLiveSylModal;
      const btnMegaSyl = document.getElementById("btnPortalMegaOpenSyllabus");
      if (btnMegaSyl) btnMegaSyl.onclick = openPortalLiveSylModal;
      const closePortalSyl = document.getElementById("btnClosePortalLiveSyl");
      if (closePortalSyl) closePortalSyl.onclick = function() {
        state.portalLiveSyllabusModalOpen = false;
        if (MODE === "dashboard") fn.renderDashboard();
      };
      const cancelPortalSyl = document.getElementById("btnCancelPortalLiveSyl");
      if (cancelPortalSyl) cancelPortalSyl.onclick = function() {
        state.portalLiveSyllabusModalOpen = false;
        if (MODE === "dashboard") fn.renderDashboard();
      };
      const sylBg = document.getElementById("portalLiveSyllabusBackdrop");
      if (sylBg) sylBg.onclick = function(e) {
        if (e.target === sylBg) {
          state.portalLiveSyllabusModalOpen = false;
          if (MODE === "dashboard") fn.renderDashboard();
        }
      };
      document.querySelectorAll("[data-p-live-syl-read-sub]").forEach((btn) => {
        btn.onclick = function() {
          const sid = this.getAttribute("data-p-live-syl-read-sub") || state.countdownSubjectId || state.boardSubId || "biology";
          const cid = Number(this.getAttribute("data-p-live-syl-read-ch") || 1);
          state.portalLiveSyllabusModalOpen = false;
          if (window.AndroidBridge && window.AndroidBridge.openChapterNotes) {
            window.AndroidBridge.openChapterNotes(sid, cid);
          }
        };
      });
      const startPortalLiveFromDash = function() {
        state.portalLiveSyllabusModalOpen = false;
        const ev = state.portalCommunityState && state.portalCommunityState.activeLiveEvent;
        let payload;
        if (ev && ev.is_active) {
          fn.dismissPortalLivePopup(ev.id || "mega");
          state.portalActiveLiveEventId = ev.id || "mega";
          payload = fn.buildPortalLiveEventLaunchPayload(ev);
        } else {
          const subId = state.countdownSubjectId || state.boardSubId || "biology";
          const subs = fn.loadSubjectsIndex();
          const subObj = subs.find((s) => s.id === subId);
          const subLbl = subObj ? fn.formatSubjectName(subObj) : subId.toUpperCase();
          const is100 = subId === "mathematics" || subId === "hindi" || subId === "english" || fn.isUrduSubjectPortal(subId);
          const pat = is100 ? "100m" : "70m";
          payload = fn.buildPortalLiveEventLaunchPayload({
            id: "live-" + subId + "-" + Date.now(),
            title: subLbl + " Live Mock Test",
            subject_id: subId,
            pattern: pat,
            duration_minutes: 195
          });
        }
        if (window.AndroidBridge && window.AndroidBridge.launchTestFromDashboard) {
          window.AndroidBridge.launchTestFromDashboard(payload);
        } else {
          window.startConfiguredTest(payload);
        }
      };
      const quickLiveBtn = document.getElementById("btnPortalQuickLiveTest");
      if (quickLiveBtn) quickLiveBtn.onclick = startPortalLiveFromDash;
      const startFromSylBtn = document.getElementById("btnStartPortalLiveFromSyl");
      if (startFromSylBtn) startFromSylBtn.onclick = startPortalLiveFromDash;
      const closeXp = document.getElementById("btnClosePortalXp");
      if (closeXp) closeXp.onclick = function() {
        state.portalXpModalOpen = false;
        fn.renderDashboard();
      };
      const xpBg = document.getElementById("portalXpBackdrop");
      if (xpBg) xpBg.onclick = function(e) {
        if (e.target === xpBg) {
          state.portalXpModalOpen = false;
          fn.renderDashboard();
        }
      };
      const xpSyncBtn = document.getElementById("btnPortalXpSyncNow");
      if (xpSyncBtn) xpSyncBtn.onclick = function() {
        fn.syncPortalStudyXp(true);
        fn.triggerCompletionPop(fn.t("⭐ Study XP synced!", "⭐ Study XP सिंक हो गया!"));
        fn.renderDashboard();
      };
      const xpLbBtn = document.getElementById("btnPortalXpOpenLeaderboard");
      if (xpLbBtn) xpLbBtn.onclick = function() {
        state.portalXpModalOpen = false;
        fn.openPortalLeaderboard("all", "");
      };
      const postLb = document.getElementById("btnPostSubmitOpenLeaderboard");
      if (postLb) postLb.onclick = function() {
        const evId = state.activeTest && state.activeTest.eventId || state.portalLastSubmittedEventId || state.portalActiveLiveEventId || "";
        fn.openPortalLeaderboard(evId ? "mega" : "all", evId);
      };
      const closeLb = document.getElementById("btnClosePortalLb");
      if (closeLb) closeLb.onclick = function() {
        state.portalLeaderboardOpen = false;
        if (MODE === "dashboard") fn.renderDashboard();
        else if (state.activeTest && state.activeTest.submitted) fn.renderLiveCbt();
      };
      const lbBg = document.getElementById("portalLbBackdrop");
      if (lbBg) lbBg.onclick = function(e) {
        if (e.target === lbBg) {
          state.portalLeaderboardOpen = false;
          if (MODE === "dashboard") fn.renderDashboard();
          else if (state.activeTest && state.activeTest.submitted) fn.renderLiveCbt();
        }
      };
      const btnPortalSaveLbConfig = document.getElementById("btnPortalSaveLbConfig");
      if (btnPortalSaveLbConfig) btnPortalSaveLbConfig.onclick = function() {
        const nextCfg = {
          enabled: Boolean(document.getElementById("chkPortalLbEnabled") && document.getElementById("chkPortalLbEnabled").checked),
          allowGuestView: Boolean(document.getElementById("chkPortalLbGuestView") && document.getElementById("chkPortalLbGuestView").checked),
          showRank: Boolean(document.getElementById("chkPortalLbShowRank") && document.getElementById("chkPortalLbShowRank").checked),
          showScore: Boolean(document.getElementById("chkPortalLbShowScore") && document.getElementById("chkPortalLbShowScore").checked),
          showLocation: Boolean(document.getElementById("chkPortalLbShowLocation") && document.getElementById("chkPortalLbShowLocation").checked),
          showStreak: Boolean(document.getElementById("chkPortalLbShowStreak") && document.getElementById("chkPortalLbShowStreak").checked),
          showNotesButton: true,
          headline: String(document.getElementById("inpPortalLbHeadline") && document.getElementById("inpPortalLbHeadline").value || "").trim() || "Verified Gold Toppers across India (Zero-PII Showcase)",
          maxEntries: Number(document.getElementById("selPortalLbMaxEntries") && document.getElementById("selPortalLbMaxEntries").value || 25)
        };
        state.portalLeaderboardConfig = Object.assign({}, state.portalLeaderboardConfig, nextCfg);
        const rawLb = JSON.stringify(state.portalLeaderboardConfig);
        try {
          localStorage.setItem("abhyasos.leaderboardConfig.v1", rawLb);
        } catch (_e) {
        }
        if (window.AndroidBridge && typeof window.AndroidBridge.adminUpsertDoc === "function") {
          try {
            window.AndroidBridge.adminUpsertDoc("app_config/leaderboard_config", rawLb, "portal_save_lb_cfg");
          } catch (_e) {
          }
        }
        state.portalAdminLbStatus = fn.t("✓ Leaderboard controls saved!", "✓ लीडरबोर्ड नियंत्रण सेव हो गए!");
        if (MODE === "dashboard") fn.renderDashboard();
      };
      const btnPortalAuthOpenLb = document.getElementById("btnPortalAuthOpenLb");
      if (btnPortalAuthOpenLb) btnPortalAuthOpenLb.onclick = function() {
        state.portalLeaderboardOpen = true;
        fn.requestPortalLeaderboard();
        if (MODE === "dashboard") fn.renderDashboard();
        else fn.renderPortalGlobalOverlays();
      };
      const btnGuestBannerSignIn = document.getElementById("btnGuestBannerSignIn");
      if (btnGuestBannerSignIn) btnGuestBannerSignIn.onclick = function() {
        if (typeof window.openPortalAccountModal === "function") window.openPortalAccountModal();
      };
      const btnPortalLbSignInNow = document.getElementById("btnPortalLbSignInNow");
      if (btnPortalLbSignInNow) btnPortalLbSignInNow.onclick = function() {
        state.portalLeaderboardOpen = false;
        if (typeof window.openPortalAccountModal === "function") window.openPortalAccountModal();
      };
      document.querySelectorAll("[data-portal-open-info]").forEach(function(btn) {
        btn.onclick = function(ev) {
          if (ev && ev.preventDefault) ev.preventDefault();
          // Keep whatever the user typed in the auth form underneath before the
          // dashboard re-renders with the policies overlay on top.
          if (typeof fn.preservePortalAuthDraftInputs === "function") fn.preservePortalAuthDraftInputs();
          state.portalInfoPageActive = this.getAttribute("data-portal-open-info") || "privacy";
          state.portalInfoPagesOpen = true;
          if (MODE === "dashboard") fn.renderDashboard();
          else fn.renderPortalGlobalOverlays();
        };
      });
      const portalInfoBg = document.getElementById("portalInfoPagesBackdrop");
      if (portalInfoBg) portalInfoBg.onclick = function(e) {
        if (e.target === portalInfoBg) {
          if (typeof fn.preservePortalAuthDraftInputs === "function") fn.preservePortalAuthDraftInputs();
          state.portalInfoPagesOpen = false;
          if (MODE === "dashboard") fn.renderDashboard();
          else fn.renderPortalGlobalOverlays();
        }
      };
      document.querySelectorAll("[data-info-page-tab]").forEach(function(btn) {
        btn.onclick = function() {
          state.portalInfoPageActive = this.getAttribute("data-info-page-tab") || "privacy";
          if (MODE === "dashboard") fn.renderDashboard();
          else fn.renderPortalGlobalOverlays();
        };
      });
      const btnClosePortalInfoPages = document.getElementById("btnClosePortalInfoPages");
      if (btnClosePortalInfoPages) btnClosePortalInfoPages.onclick = function() {
        if (typeof fn.preservePortalAuthDraftInputs === "function") fn.preservePortalAuthDraftInputs();
        state.portalInfoPagesOpen = false;
        if (MODE === "dashboard") fn.renderDashboard();
        else fn.renderPortalGlobalOverlays();
      };
      const btnPortalOpenCourseChanger = document.getElementById("btnPortalOpenCourseChanger");
      if (btnPortalOpenCourseChanger) btnPortalOpenCourseChanger.onclick = function() {
        state.portalCourseChangerOpen = true;
        if (MODE === "dashboard") fn.renderDashboard();
        else fn.renderPortalGlobalOverlays();
      };
      const btnClosePortalCourseChanger = document.getElementById("btnClosePortalCourseChanger");
      if (btnClosePortalCourseChanger) btnClosePortalCourseChanger.onclick = function() {
        state.portalCourseChangerOpen = false;
        if (MODE === "dashboard") fn.renderDashboard();
        else fn.renderPortalGlobalOverlays();
      };
      document.querySelectorAll("[data-course-toggle-all]").forEach(function(btn) {
        btn.onclick = function() {
          state.portalCourseChangerShowAll = !state.portalCourseChangerShowAll;
          if (MODE === "dashboard") fn.renderDashboard();
          else fn.renderPortalGlobalOverlays();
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
            fn.portalSyncOnboardingSubjects(state.portalOnboardingDraft);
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
          else fn.renderPortalGlobalOverlays();
        };
      });
      const refLb = document.getElementById("btnRefreshPortalLb");
      if (refLb) refLb.onclick = function() {
        fn.requestPortalLeaderboard();
        if (MODE === "dashboard") fn.renderDashboard();
        else if (state.activeTest && state.activeTest.submitted) fn.renderLiveCbt();
      };
      const syncXpBtn = document.getElementById("btnPortalSyncXp");
      if (syncXpBtn) syncXpBtn.onclick = function() {
        fn.syncPortalStudyXp(true);
        fn.requestPortalLeaderboard();
        fn.triggerCompletionPop(fn.t("⭐ Study XP synced to leaderboard!", "⭐ आपका Study XP लीडरबोर्ड में सिंक हो गया!"));
        if (MODE === "dashboard") fn.renderDashboard();
        else if (state.activeTest && state.activeTest.submitted) fn.renderLiveCbt();
      };
      document.querySelectorAll("[data-p-lb-scope]").forEach((b) => {
        b.onclick = function() {
          state.portalLeaderboardScope = this.getAttribute("data-p-lb-scope") || "all";
          fn.requestPortalLeaderboard();
          if (MODE === "dashboard") fn.renderDashboard();
          else if (state.activeTest && state.activeTest.submitted) fn.renderLiveCbt();
        };
      });
      const distSel = document.getElementById("selectPortalLbDistrict");
      if (distSel) distSel.onchange = function() {
        state.portalLeaderboardDistrict = this.value || "all";
        fn.requestPortalLeaderboard();
        if (MODE === "dashboard") fn.renderDashboard();
        else if (state.activeTest && state.activeTest.submitted) fn.renderLiveCbt();
      };
      const reopenPopBtn = document.getElementById("btnPortalReopenLivePopup");
      if (reopenPopBtn) reopenPopBtn.onclick = function() {
        state.portalLivePopupOpen = true;
        fn.renderDashboard();
      };
      const launchActiveLiveEventDirect = function() {
        const ev = state.portalCommunityState.activeLiveEvent;
        if (!ev) return;
        fn.dismissPortalLivePopup(ev.id || "mega");
        state.portalActiveLiveEventId = ev.id || "mega";
        const payload = fn.buildPortalLiveEventLaunchPayload(ev);
        if (window.AndroidBridge && window.AndroidBridge.launchTestFromDashboard) {
          window.AndroidBridge.launchTestFromDashboard(payload);
        } else {
          window.startConfiguredTest(payload);
        }
      };
      const joinMega = document.getElementById("btnPortalJoinLiveMega");
      if (joinMega) joinMega.onclick = launchActiveLiveEventDirect;
      const popJoin = document.getElementById("btnPortalLivePopupJoin");
      if (popJoin) popJoin.onclick = launchActiveLiveEventDirect;
      const popLater = document.getElementById("btnPortalLivePopupLater");
      if (popLater) popLater.onclick = function() {
        const ev = state.portalCommunityState.activeLiveEvent;
        fn.dismissPortalLivePopup(ev && ev.id);
        fn.renderDashboard();
      };
      const popBg = document.getElementById("portalLivePopupBackdrop");
      if (popBg) popBg.onclick = function(e) {
        if (e.target === popBg) {
          const ev = state.portalCommunityState.activeLiveEvent;
          fn.dismissPortalLivePopup(ev && ev.id);
          fn.renderDashboard();
        }
      };
      const endLiveFn = function() {
        state.portalLivePopupOpen = false;
        if (state.portalCommunityState) state.portalCommunityState.activeLiveEvent = null;
        if (window.AndroidBridge && typeof window.AndroidBridge.closeActiveLiveTest === "function") {
          window.AndroidBridge.closeActiveLiveTest();
        }
        fn.renderDashboard();
      };
      const popEnd = document.getElementById("btnPortalLivePopupEndLive");
      if (popEnd) popEnd.onclick = endLiveFn;
      const bannerEnd = document.getElementById("btnPortalEndLiveMega");
      if (bannerEnd) bannerEnd.onclick = endLiveFn;
      const liveRank = document.getElementById("btnPortalLiveMegaRank");
      if (liveRank) liveRank.onclick = function() {
        const ev = state.portalCommunityState.activeLiveEvent;
        fn.openPortalLeaderboard("mega", ev ? ev.id : "");
      };
      document.querySelectorAll("[data-p-launch-mod]").forEach((b) => {
        b.onclick = function() {
          const id = this.getAttribute("data-p-launch-mod");
          const mod = (state.portalCommunityState.modularTests || []).find((m) => m.id === id);
          if (!mod) return;
          state.portalActiveLiveEventId = "";
          const payload = JSON.stringify({
            type: "custom",
            eventId: "",
            modeTag: "practice",
            modeLabel: "Modular Test",
            subjectId: mod.subject_id || "biology",
            chapterIds: String(mod.chapters_csv || "").split(",").map((x) => Number(x.trim())).filter((n2) => n2 > 0),
            mcqCount: Number(mod.question_count || 35),
            shortCount: 0,
            longCount: 0,
            durationMin: Number(mod.duration_minutes || 45),
            title: mod.title || "Modular Test",
            questionCount: Number(mod.question_count || 35),
            officialPattern: false,
            difficulty: "board",
            practiceMode: "timed",
            directExam: true,
            returnToDashboard: true
          });
          if (window.AndroidBridge && window.AndroidBridge.launchTestFromDashboard) {
            window.AndroidBridge.launchTestFromDashboard(payload);
          } else {
            window.startConfiguredTest(payload);
          }
        };
      });
    }
    const api = {
      bindPortalCommunityEvents
    };
    ctx.registerFn(api);
    return api;
  }
