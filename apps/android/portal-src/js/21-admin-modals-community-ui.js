  function createAdminModalsAndCommunityUi(ctx) {
    const { shared, state, fn } = ctx;
    const {
      APP_FEATURES_CATALOG: _SHARED_APP_FEATURES_CATALOG,
      EXAM_TRACK_PACKS: _SHARED_EXAM_TRACK_PACKS,
      FEATURE_CONTROL_SCOPES: _SHARED_FEATURE_CONTROL_SCOPES,
      KNOWN_THEME_IDS: _SHARED_KNOWN_THEME_IDS,
      getCompetitivePyqSet: _sharedGetCompetitivePyqSet,
      getExamTrackPackById: _sharedGetExamTrackPackById,
      renderCourseProfileChangerHtml: _sharedRenderCourseProfileChangerHtml,
      renderInfoPagesModalHtml: _sharedRenderInfoPagesModalHtml
    } = shared;
    function getAdminQuestionsList(subId, unitId, chId, topicFilter) {
      if (subId === "neetpyq" || subId === "jeepyq") {
        const examName = subId === "neetpyq" ? "NEET" : "JEE";
        const set = _sharedGetCompetitivePyqSet ? _sharedGetCompetitivePyqSet(examName) : [];
        const items = (set || []).map(function(pq, idx) {
          return {
            id: "CPYQ-" + examName + "-Q" + String(idx + 1).padStart(2, "0"),
            chapterId: 1,
            question: pq.qEn || pq.qHi || "",
            options: pq.options || ["", "", "", ""],
            correctIndex: Number(pq.answer || 0),
            explanation: pq.explainEn || pq.explainHi || "",
            _unitLabel: examName + " PYQ",
            _topicKey: pq.subject || "General",
            _topicLabel: pq.subject || "General"
          };
        });
        return { summary: { id: subId, nameEnglish: examName + " PYQ Set" }, units: [], chSums: [], unitChIds: [], topicsMap: {}, items };
      }
      if (String(subId || "").startsWith("neetjee_")) {
        const file = fn.PORTAL_NJ_FILES[subId];
        const cached = file ? state.portalAdminNJCache[file] : null;
        if (!cached) {
          if (file) {
            fn.portalFetchEdgeJson("notes_data/neet_jee_bank/" + file + ".json").then(function(bank) {
              if (bank && Array.isArray(bank.mcqs)) {
                state.portalAdminNJCache[file] = bank.mcqs.map(function(m, idx) {
                  return Object.assign({}, m, {
                    id: m.id || file + "-Q" + (idx + 1),
                    chapterId: Number(m.chapterId || 1),
                    _unitLabel: file,
                    _topicKey: m.topicCode || m.topicId || m.qtype || "",
                    _topicLabel: m.qtype || m.topicCode || m.topicId || "General"
                  });
                });
                fn.renderDashboard();
              }
            }).catch(function() {
            });
          }
          return { summary: { id: subId, nameEnglish: subId }, units: [], chSums: [], unitChIds: [], topicsMap: {}, items: [] };
        }
        return { summary: { id: subId, nameEnglish: subId }, units: [], chSums: [], unitChIds: [], topicsMap: {}, items: cached };
      }
      if (String(subId || "").startsWith("pack_")) {
        const tid = String(subId).replace(/^pack_/, "");
        const pack = _sharedGetExamTrackPackById ? _sharedGetExamTrackPackById(tid) : null;
        const packItems = pack && Array.isArray(pack.pyq) ? pack.pyq.map(function(pq, idx) {
          return {
            id: "PACK-" + tid.toUpperCase() + "-Q" + String(idx + 1).padStart(2, "0"),
            chapterId: 1,
            question: pq.qEn || pq.qHi || "",
            options: pq.options || ["", "", "", ""],
            correctIndex: Number(pq.answer || 0),
            explanation: pq.explainEn || pq.explainHi || "",
            _unitLabel: "Exam Pack",
            _topicKey: pq.subject || "General",
            _topicLabel: pq.subject || "Exam Pack"
          };
        }) : [];
        return { summary: { id: subId, nameEnglish: pack ? pack.titleEn : subId }, units: [], chSums: [], unitChIds: [], topicsMap: {}, items: packItems };
      }
      const summary = fn.loadSubjectsIndex().find(function(s) {
        return s.id === subId;
      }) || {};
      const units = Array.isArray(summary.units) ? summary.units : [];
      const chSums = Array.isArray(summary.chapterSummaries) ? summary.chapterSummaries : [];
      const unitChIds = unitId && unitId !== "all" ? (units.find(function(u) {
        return u.id === unitId;
      }) || {}).chapterIds || [] : chSums.map(function(c) {
        return Number(c.id);
      });
      const targetChIds = chId && chId !== "all" ? [Number(chId)] : unitChIds;
      const full = fn.getSubjectFull(subId, targetChIds) || { chapters: [] };
      const chapters = Array.isArray(full.chapters) ? full.chapters : [];
      const topicsMap = {};
      const out = [];
      const subPrefix = subId.slice(0, 4).toUpperCase();
      chapters.forEach(function(ch) {
        const chNum = Number(ch.id || 1);
        const unitObj = units.find(function(u) {
          return (u.chapterIds || []).indexOf(chNum) >= 0;
        });
        const uLabel = unitObj ? unitObj.roman || unitObj.id : ch.unitLabel || ch.unitId || "";
        (Array.isArray(ch.ncertTopics) ? ch.ncertTopics : []).forEach(function(tp) {
          if (tp && (tp.id || tp.code)) {
            topicsMap[tp.id || tp.code] = (tp.code ? tp.code + " " : "") + (tp.titleHindi || tp.titleEnglish || tp.title || tp.id);
          }
        });
        (Array.isArray(ch.mcqs) ? ch.mcqs : []).forEach(function(m, idx) {
          const tKey = m.topicCode || m.topicId || "";
          if (tKey && !topicsMap[tKey]) topicsMap[tKey] = tKey;
          const qid = m.id || subPrefix + "-CH" + String(chNum).padStart(2, "0") + "-Q" + String(idx + 1).padStart(2, "0");
          out.push(Object.assign({}, m, {
            id: qid,
            chapterId: chNum,
            _unitLabel: uLabel,
            _topicKey: tKey,
            _topicLabel: topicsMap[tKey] || tKey || "General"
          }));
        });
      });
      chapters.forEach(function(ch) {
        const chNum = Number(ch.id || 1);
        [["shortQuestions", "Short 2M", "S"], ["longQuestions", "Long 5M", "L"]].forEach(function(cfg) {
          const arr = Array.isArray(ch[cfg[0]]) ? ch[cfg[0]] : [];
          arr.forEach(function(m, idx) {
            const qText = String(m.questionEn || m.question || "").trim();
            if (!qText) return;
            out.push(Object.assign({}, m, {
              id: m.id || subPrefix + "-CH" + String(chNum).padStart(2, "0") + "-" + cfg[2] + String(idx + 1).padStart(2, "0"),
              chapterId: chNum,
              question: qText,
              options: [],
              correctIndex: -1,
              explanation: (m.answerPointsEn || m.answerPoints || []).join(" "),
              _unitLabel: cfg[1],
              _topicKey: m.topicCode || m.topicId || "",
              _topicLabel: m.topicCode || m.topicId || cfg[1]
            }));
          });
        });
      });
      chapters.forEach(function(ch) {
        const expMcqs = ch && ch.expected2027 && Array.isArray(ch.expected2027.mcqs) ? ch.expected2027.mcqs : [];
        expMcqs.forEach(function(m, idx) {
          const qid = m.id || subPrefix + "-EXP" + String(idx + 1).padStart(2, "0");
          out.push(Object.assign({}, m, {
            id: qid,
            chapterId: Number(ch.id || 1),
            _unitLabel: "Expected 2027",
            _topicKey: m.topicCode || m.topicId || "",
            _topicLabel: m.topicCode || m.topicId || "Expected"
          }));
        });
      });
      try {
        const bank = fn.loadPracticeExtraBank(subId);
        const bankMcqs = bank && Array.isArray(bank.mcqs) ? bank.mcqs : [];
        bankMcqs.forEach(function(m, idx) {
          out.push(Object.assign({}, m, {
            id: m.id || subPrefix + "-PB" + String(idx + 1).padStart(3, "0"),
            chapterId: Number(m.chapterId || 1),
            _unitLabel: "Practice Bank",
            _topicKey: m.topicCode || m.topicId || "",
            _topicLabel: m.topicCode || m.topicId || "Practice"
          }));
        });
      } catch (e) {
      }
      const finalItems = topicFilter && topicFilter !== "all" ? out.filter(function(m) {
        return m._topicKey === topicFilter || m.topicId === topicFilter || m.topicCode === topicFilter;
      }) : out;
      return { summary, units, chSums, unitChIds, topicsMap, items: finalItems };
    }
    function renderPortalAdminModalHtml() {
      if (!state.portalAdminModalOpen || !state.portalGoogleAuth || !state.portalGoogleAuth.isAdmin) return "";
      const users = state.portalAdminData.users || [];
      const crashes = state.portalAdminData.crashReports || [];
      const tests = state.portalAdminData.liveTests || [];
      const q2 = (state.portalAdminSearch || "").trim().toLowerCase();
      const filteredUsers = q2 ? users.filter(function(u) {
        return String(u.email || "").toLowerCase().includes(q2) || String(u.name || "").toLowerCase().includes(q2) || String(u._docId || "").toLowerCase().includes(q2);
      }) : users;
      let tabBody = "";
      if (state.portalAdminLoading) {
        tabBody = `<div style="padding:32px 16px;text-align:center;color:var(--muted);font-size:13px;">⏳ ${fn.t("Loading Admin data...", "एडमिन डेटा लोड हो रहा है...")}</div>`;
      } else if (state.portalAdminTab === "users") {
        const vaultIsAnonymized = Boolean(state.portalAdminVault && (state.portalAdminVault.anonymized || state.portalAdminVault.consentGranted === false));
        const vaultBox = state.portalAdminVault ? state.portalAdminVault.loading ? `<div style="padding:10px;border-radius:10px;background:var(--bg-elevated, var(--surface-subtle));margin-bottom:10px;font-size:12px;">⏳ Loading student vault...</div>` : `<div style="padding:12px;border-radius:12px;border:1.5px solid ${vaultIsAnonymized ? "#64748B" : "#2563EB"};background:${vaultIsAnonymized ? "rgba(100,116,139,0.08)" : "rgba(37,99,235,0.06)"};margin-bottom:10px;">
               <div style="font-weight:900;font-size:12.5px;color:var(--ink);margin-bottom:4px;">${vaultIsAnonymized ? `🔒 Anonymized Diagnostics: ${fn.esc(state.portalAdminVault.anonymizedLabel || "STU-ANON")}` : `📊 Student Vault: ${fn.esc(state.portalAdminVault.uid || "")}`}</div>
               <div style="font-size:12px;color:var(--muted);">XP: <b>${fn.esc(String(state.portalAdminVault.summary && state.portalAdminVault.summary.xp || 0))}</b> · Streak: <b>${fn.esc(String(state.portalAdminVault.summary && state.portalAdminVault.summary.streak || 0))}</b> · Chapters: <b>${fn.esc(String(state.portalAdminVault.completedChaptersCount || 0))}</b> · Bookmarks: <b>${fn.esc(String(state.portalAdminVault.bookmarksCount || 0))}</b> · Tests: <b>${fn.esc(String(state.portalAdminVault.testsCompletedCount != null ? state.portalAdminVault.testsCompletedCount : (state.portalAdminVault.testHistory || []).length))}</b></div>
               ${state.portalAdminVault.notice ? `<div style="font-size:11px;color:var(--muted);margin-top:4px;">${fn.esc(state.portalAdminVault.notice)}</div>` : ""}
               <div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--border);">
                 <div style="font-weight:800;font-size:11.5px;margin-bottom:4px;">🎛️ ${fn.t("Feature Access", "फ़ीचर एक्सेस")}</div>
                 <div style="display:flex;flex-direction:column;gap:4px;max-height:140px;overflow-y:auto;">
                   ${(function() {
          const targetUid = String(state.portalAdminVault.uid || "");
          const gMap = fn.getPortalFeatureGrantsMap(targetUid);
          return (_SHARED_APP_FEATURES_CATALOG || []).map(function(ft) {
            const g = gMap[ft.id];
            const st = g ? g.enabled ? "on" : "off" : "default";
            return `<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:11px;">
                         <span>${ft.icon} ${fn.esc(ft.labelEn)}</span>
                         <span style="display:flex;gap:3px;">
                           <button type="button" class="btn btn-sm ${st === "default" ? "btn-primary" : ""}" data-portal-grant-uid="${fn.esc(targetUid)}" data-portal-grant-feat="${fn.esc(ft.id)}" data-portal-grant-val="default">Def</button>
                           <button type="button" class="btn btn-sm ${st === "on" ? "btn-primary" : ""}" data-portal-grant-uid="${fn.esc(targetUid)}" data-portal-grant-feat="${fn.esc(ft.id)}" data-portal-grant-val="on">ON</button>
                           <button type="button" class="btn btn-sm ${st === "off" ? "btn-primary" : ""}" data-portal-grant-uid="${fn.esc(targetUid)}" data-portal-grant-feat="${fn.esc(ft.id)}" data-portal-grant-val="off">OFF</button>
                         </span>
                       </div>`;
          }).join("");
        })()}
                 </div>
               </div>
             </div>` : "";
        tabBody = `
        <input type="text" id="portalAdminSearchInput" value="${fn.esc(state.portalAdminSearch || "")}" placeholder="${fn.t("Search by email, name, or UID...", "ईमेल, नाम या UID से खोजें...")}" style="width:100%;padding:9px 11px;border-radius:10px;border:1.5px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:13px;margin-bottom:10px;" />
        ${vaultBox}
        <div style="font-size:11.5px;color:var(--muted);margin-bottom:8px;">${filteredUsers.length} ${fn.t("users", "यूज़र")}</div>
        <div style="max-height:320px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;">
          ${filteredUsers.map(function(u) {
          const uid = u._docId || u.uid || "";
          const role = u.role || "student";
          const roleChoices = ["student", "topper", "tutor", "mentor", "tester", "admin"].concat(
            (state.portalCustomRoles || []).map(function(cr) {
              return String(cr.roleId || cr.id || cr._docId || "");
            }).filter(Boolean)
          );
          return `<div style="padding:10px;border-radius:10px;border:1px solid var(--border);background:var(--bg);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <div style="min-width:0;flex:1;">
                <div style="font-weight:800;font-size:12.5px;color:var(--ink);overflow:hidden;text-overflow:ellipsis;">${fn.esc(u.name || "Student")} <span style="font-size:10.5px;color:var(--muted);">(${fn.esc(role)})</span></div>
                <div style="font-size:11px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;">${fn.esc(u.email || uid)}</div>
              </div>
              <div style="display:flex;gap:6px;align-items:center;">
                <select data-admin-role-uid="${fn.esc(uid)}" style="padding:4px 6px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font-size:11.5px;">
                  ${roleChoices.map(function(r2) {
            return `<option value="${fn.esc(r2)}" ${role === r2 ? "selected" : ""}>${fn.esc(r2)}</option>`;
          }).join("")}
                </select>
                <button type="button" class="btn btn-sm" data-admin-inspect="${fn.esc(uid)}">🔍</button>
              </div>
            </div>`;
        }).join("") || `<div style="padding:16px;text-align:center;color:var(--muted);font-size:12.5px;">${fn.t("No users found.", "कोई यूज़र नहीं मिला।")}</div>`}
        </div>
      `;
      } else if (state.portalAdminTab === "questions") {
        const inputSm = "width:100%;padding:7px 9px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:12px;";
        const allIndexSubs = fn.loadSubjectsIndex();
        const packOptions = (_SHARED_EXAM_TRACK_PACKS || []).map(function(p) {
          return { id: "pack_" + p.trackId, label: "🏅 " + p.titleEn + " (Pack)", classTag: "Exam Pack" };
        });
        const subPool = allIndexSubs.map(function(s) {
          const lvl = fn.portalClassLevelOf(s.id);
          const brd = lvl === "11" ? " " + fn.portalBoardOf11(s.id) : "";
          return { id: s.id, label: (s.nameEnglish || s.nameHindi || s.id) + " (Cl " + lvl + brd + ")", classTag: lvl };
        }).concat(packOptions).concat([
          { id: "neetjee_physics11", label: "🎯 NEET Physics 11 (Bank)", classTag: "11" },
          { id: "neetjee_physics12", label: "🎯 NEET Physics 12 (Bank)", classTag: "12" },
          { id: "neetjee_chemistry11", label: "🎯 NEET Chemistry 11 (Bank)", classTag: "11" },
          { id: "neetjee_chemistry12", label: "🎯 NEET Chemistry 12 (Bank)", classTag: "12" },
          { id: "neetjee_biology11", label: "🎯 NEET Biology 11 (Bank)", classTag: "11" },
          { id: "neetjee_biology12", label: "🎯 NEET Biology 12 (Bank)", classTag: "12" },
          { id: "jeejee_physics11", label: "🚀 JEE Physics 11 (Bank)", classTag: "11" },
          { id: "jeejee_physics12", label: "🚀 JEE Physics 12 (Bank)", classTag: "12" },
          { id: "jeejee_chemistry11", label: "🚀 JEE Chemistry 11 (Bank)", classTag: "11" },
          { id: "jeejee_chemistry12", label: "🚀 JEE Chemistry 12 (Bank)", classTag: "12" },
          { id: "jeejee_mathematics11", label: "🚀 JEE Mathematics 11 (Bank)", classTag: "11" },
          { id: "jeejee_mathematics12", label: "🚀 JEE Mathematics 12 (Bank)", classTag: "12" },
          { id: "neetpyq", label: "🏆 NEET PYQ Set", classTag: "Exam Pack" },
          { id: "jeepyq", label: "🏆 JEE PYQ Set", classTag: "Exam Pack" }
        ]);
        const classFilteredSubs = state.portalAdminQClass === "all" ? subPool : subPool.filter(function(s) {
          return s.classTag === state.portalAdminQClass;
        });
        if (classFilteredSubs.length > 0 && !classFilteredSubs.some(function(s) {
          return s.id === state.portalAdminQSub;
        })) {
          state.portalAdminQSub = classFilteredSubs[0].id;
        }
        const qData = getAdminQuestionsList(state.portalAdminQSub, state.portalAdminQUnit, state.portalAdminQCh, state.portalAdminQTopic);
        const visibleChs = qData.chSums.filter(function(c) {
          return state.portalAdminQUnit === "all" || qData.unitChIds.indexOf(Number(c.id)) >= 0;
        });
        const topicKeys = Object.keys(qData.topicsMap || {});
        const allMcqs = qData.items || [];
        const qq = (state.portalAdminQSearch || "").trim().toLowerCase();
        const filteredQs = qq ? allMcqs.filter(function(m) {
          return String(m.id || "").toLowerCase().includes(qq) || String(m.question || m.q || "").toLowerCase().includes(qq) || String(m._topicLabel || "").toLowerCase().includes(qq);
        }) : allMcqs;
        const pageSize = 25;
        const totalQPages = Math.max(1, Math.ceil(filteredQs.length / pageSize));
        const curQPage = Math.max(0, Math.min(totalQPages - 1, state.portalAdminQPage || 0));
        state.portalAdminQPage = curQPage;
        const shownQs = filteredQs.slice(curQPage * pageSize, (curQPage + 1) * pageSize);
        const editForm = state.portalAdminEditQ ? `
        <div style="padding:10px;border-radius:12px;border:1.5px solid #2563EB;background:rgba(37,99,235,0.06);margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <span style="font-weight:900;font-size:12px;color:var(--ink);">✏️ ${state.portalAdminEditQ.isCustom ? fn.t("Add Question", "नया प्रश्न जोड़ें") : fn.t("Edit Question", "प्रश्न अपडेट करें")}</span>
            <button type="button" class="btn btn-sm" id="btnAdminCancelQEdit">✕</button>
          </div>
          <div style="display:flex;gap:6px;margin-bottom:6px;">
            <input type="text" id="adminQEditId" value="${fn.esc(state.portalAdminEditQ.id || "")}" placeholder="Question ID (e.g. ch1-m1)" style="${inputSm}flex:2;" ${state.portalAdminEditQ.isCustom ? "" : "readonly"} />
            <input type="number" id="adminQEditCh" value="${fn.esc(String(state.portalAdminEditQ.chapterId || 1))}" min="1" placeholder="Ch" style="${inputSm}width:60px;" />
          </div>
          <textarea id="adminQEditText" rows="2" placeholder="${fn.t("Question text...", "प्रश्न लिखें...")}" style="${inputSm}margin-bottom:6px;resize:vertical;">${fn.esc(state.portalAdminEditQ.question || "")}</textarea>
          ${[0, 1, 2, 3].map(function(idx) {
          const opts = state.portalAdminEditQ.options || ["", "", "", ""];
          return `<input type="text" id="adminQEditOpt_${idx}" value="${fn.esc(opts[idx] || "")}" placeholder="Option ${String.fromCharCode(65 + idx)}" style="${inputSm}margin-bottom:4px;" />`;
        }).join("")}
          <div style="display:flex;gap:6px;margin-top:4px;margin-bottom:6px;align-items:center;">
            <span style="font-size:11.5px;font-weight:700;color:var(--muted);">Ans:</span>
            <select id="adminQEditAns" style="${inputSm}width:80px;">
              ${[0, 1, 2, 3].map(function(idx) {
          return `<option value="${idx}" ${Number(state.portalAdminEditQ.correctIndex || 0) === idx ? "selected" : ""}>${String.fromCharCode(65 + idx)}</option>`;
        }).join("")}
            </select>
            <input type="text" id="adminQEditExp" value="${fn.esc(state.portalAdminEditQ.explanation || "")}" placeholder="${fn.t("Explanation (optional)", "व्याख्या (वैकल्पिक)")}" style="${inputSm}flex:1;" />
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="btnAdminSaveQEdit" style="width:100%;">💾 ${fn.t("Save Question Update", "प्रश्न सेव करें")}</button>
        </div>
      ` : "";
        tabBody = `
        <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:6px;">
          ${["all", "6", "7", "8", "9", "10", "11", "12", "Exam Pack"].map(function(ct) {
          return `<button type="button" class="btn btn-sm ${state.portalAdminQClass === ct ? "btn-primary" : ""}" data-portal-admin-q-class="${fn.esc(ct)}">${ct === "all" ? "All" : ct === "Exam Pack" ? "Packs" : "Cl " + ct}</button>`;
        }).join("")}
        </div>
        <div style="display:flex;gap:6px;margin-bottom:6px;">
          <select id="adminQSubSelect" style="${inputSm}flex:1;">
            ${classFilteredSubs.map(function(s) {
          return `<option value="${fn.esc(s.id)}" ${state.portalAdminQSub === s.id ? "selected" : ""}>${fn.esc(s.label)}</option>`;
        }).join("")}
          </select>
          <select id="adminQUnitSelect" style="${inputSm}flex:1;">
            <option value="all">${fn.t("All Units", "सभी इकाइयाँ")}</option>
            ${qData.units.map(function(u) {
          return `<option value="${fn.esc(u.id)}" ${state.portalAdminQUnit === u.id ? "selected" : ""}>${fn.esc((u.roman || u.id) + " · " + (u.titleEnglish || u.titleHindi || "").slice(0, 18))}</option>`;
        }).join("")}
          </select>
        </div>
        <div style="display:flex;gap:6px;margin-bottom:6px;">
          <select id="adminQChSelect" style="${inputSm}flex:1;">
            <option value="all">${fn.t("All Chapters", "सभी अध्याय")}</option>
            ${visibleChs.map(function(c) {
          return `<option value="${fn.esc(String(c.id))}" ${String(state.portalAdminQCh) === String(c.id) ? "selected" : ""}>Ch ${fn.esc(String(c.id))}: ${fn.esc((c.titleEnglish || c.titleHindi || "").slice(0, 22))}</option>`;
        }).join("")}
          </select>
          <select id="adminQTopicSelect" style="${inputSm}flex:1;">
            <option value="all">${fn.t("All Topics", "सभी टॉपिक")}</option>
            ${topicKeys.map(function(tk) {
          return `<option value="${fn.esc(tk)}" ${state.portalAdminQTopic === tk ? "selected" : ""}>${fn.esc(String(qData.topicsMap[tk] || tk).slice(0, 26))}</option>`;
        }).join("")}
          </select>
        </div>
        <div style="display:flex;gap:6px;margin-bottom:8px;">
          <input type="text" id="adminQSearchInput" value="${fn.esc(state.portalAdminQSearch || "")}" placeholder="${fn.t("Search Question ID or text...", "Question ID या टेक्स्ट खोजें...")}" style="${inputSm}flex:1;" />
          <button type="button" class="btn btn-primary btn-sm" id="btnAdminAddNewQ">➕ ${fn.t("New Q", "नया")}</button>
        </div>
        ${editForm}
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;color:var(--muted);margin-bottom:6px;">
          <span>${filteredQs.length} ${fn.t("synced questions", "सिंक प्रश्न")} · ${fn.t("Page", "पृष्ठ")} ${curQPage + 1}/${totalQPages}</span>
          <div style="display:flex;gap:4px;">
            <button type="button" class="btn btn-sm" id="btnPortalAdminQPrev" ${curQPage <= 0 ? "disabled" : ""}>←</button>
            <button type="button" class="btn btn-sm" id="btnPortalAdminQNext" ${curQPage >= totalQPages - 1 ? "disabled" : ""}>→</button>
          </div>
        </div>
        <div style="max-height:220px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;">
          ${shownQs.map(function(m) {
          const qid = m.id;
          const qTxt = m.question || m.q || "";
          return `<div style="padding:8px 10px;border-radius:10px;border:1px solid var(--border);background:var(--bg);display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
              <div style="min-width:0;flex:1;">
                <div style="display:flex;gap:5px;align-items:center;flex-wrap:wrap;margin-bottom:3px;">
                  <span style="padding:1px 6px;border-radius:6px;background:rgba(37,99,235,0.14);color:#3B82F6;font-size:10px;font-weight:900;">ID: ${fn.esc(qid)}</span>
                  ${m._unitLabel ? `<span style="font-size:10px;color:var(--muted);">${fn.esc(m._unitLabel)}</span>` : ""}
                  <span style="font-size:10px;color:var(--muted);">Ch ${fn.esc(String(m.chapterId))}</span>
                  ${m._topicLabel ? `<span style="font-size:10px;color:var(--brand);font-weight:700;">${fn.esc(String(m._topicLabel).slice(0, 28))}</span>` : ""}
                  ${m._overridden ? `<span style="font-size:10px;color:#16a34a;font-weight:800;">✓ Edited</span>` : ""}
                </div>
                <div style="font-size:11.5px;color:var(--ink);font-weight:600;line-height:1.35;">${fn.esc(qTxt.slice(0, 120))}${qTxt.length > 120 ? "…" : ""}</div>
              </div>
              <button type="button" class="btn btn-sm" data-admin-edit-qid="${fn.esc(qid)}">✏️</button>
            </div>`;
        }).join("") || `<div style="padding:12px;text-align:center;color:var(--muted);font-size:12px;">${fn.t("No questions found.", "कोई प्रश्न नहीं मिला।")}</div>`}
        </div>
      `;
      } else if (state.portalAdminTab === "notes") {
        const inputSm = "width:100%;padding:7px 9px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:12px;";
        const escHtmlSrc = function(v) {
          return String(v || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
        };
        const notesDraft = state.portalAdminNotesChapter && typeof state.portalAdminNotesChapter === "object" ? state.portalAdminNotesChapter : {};
        const notesLang = state.portalAdminNotesLang === "en" ? "en" : "hi";
        const notesView = ["edit", "split", "preview"].indexOf(state.portalAdminNotesView) >= 0 ? state.portalAdminNotesView : "split";
        const showTa = notesView !== "preview";
        const showPv = notesView !== "edit";
        const notesMeta = notesDraft.version ? " · v" + String(notesDraft.version) + (notesDraft.revisionId ? " · " + String(notesDraft.revisionId).slice(0, 8) : "") : "";
        tabBody = `
        <div style="display:flex;gap:6px;margin-bottom:6px;">
          <select id="adminNotesClass" style="${inputSm}flex:1;">
            ${["class6", "class7", "class8", "class9", "class10", "class11", "class12"].map(function(cl) {
          return `<option value="${fn.esc(cl)}" ${state.portalAdminNotesClass === cl ? "selected" : ""}>${fn.esc(cl)}</option>`;
        }).join("")}
          </select>
          <input type="text" id="adminNotesSubject" value="${fn.esc(state.portalAdminNotesSubject || "physics")}" placeholder="physics / physics10 / biology" style="${inputSm}flex:1;" />
          <input type="number" id="adminNotesChapterId" value="${fn.esc(String(state.portalAdminNotesChapterId || 1))}" min="1" max="200" placeholder="Ch" style="${inputSm}width:64px;" />
          <button type="button" class="btn btn-primary btn-sm" id="btnAdminNotesLoad" ${state.portalAdminNotesBusy ? "disabled" : ""}>${state.portalAdminNotesBusy ? "⏳" : "⬇"} ${fn.t("Load", "लोड")}</button>
        </div>
        <div style="font-size:11px;color:var(--muted);margin-bottom:6px;">${fn.esc(state.portalAdminNotesStatus || "")}${fn.esc(notesMeta)}</div>
        <input type="text" id="adminNotesTitleEn" value="${fn.esc(notesDraft.titleEnglish || "")}" placeholder="${fn.t("Title (English)", "शीर्षक (English)")}" style="${inputSm}margin-bottom:6px;" />
        <input type="text" id="adminNotesTitleHi" value="${fn.esc(notesDraft.titleHindi || "")}" placeholder="${fn.t("शीर्षक (Hindi)", "शीर्षक (Hindi)")}" style="${inputSm}margin-bottom:6px;" />
        <textarea id="adminNotesOverview" rows="2" placeholder="${fn.t("Overview", "परिचय")}" style="${inputSm}margin-bottom:6px;resize:vertical;">${escHtmlSrc(notesDraft.overview || "")}</textarea>
        <div style="display:flex;gap:6px;align-items:center;margin-bottom:6px;flex-wrap:wrap;">
          <select id="adminNotesStatusSel" style="${inputSm}width:130px;">
            <option value="draft" ${notesDraft.status === "draft" ? "selected" : ""}>${fn.t("Draft", "ड्राफ्ट")}</option>
            <option value="in-review" ${notesDraft.status === "in-review" ? "selected" : ""}>${fn.t("In-Review", "समीक्षा")}</option>
            <option value="approved" ${notesDraft.status === "approved" ? "selected" : ""}>${fn.t("Approved", "स्वीकृत")}</option>
            <option value="published" ${notesDraft.status === "published" ? "selected" : ""}>${fn.t("Published", "प्रकाशित")}</option>
            <option value="scheduled" ${notesDraft.status === "scheduled" ? "selected" : ""}>${fn.t("Scheduled", "शेड्यूल किया गया")}</option>
            <option value="archived" ${notesDraft.status === "archived" ? "selected" : ""}>${fn.t("Archived", "आर्काइव किया गया")}</option>
            <option value="trash" ${notesDraft.status === "trash" ? "selected" : ""}>${fn.t("Trash", "कूड़ा दान")}</option>
          </select>
          ${notesDraft.status === "scheduled" ? `
            <input type="datetime-local" id="adminNotesPublishAt" style="${inputSm}width:160px;" value="${fn.esc(String(state.portalAdminNotesPublishAt || ""))}" placeholder="Publish At" />
          ` : ``}
          <button type="button" class="btn btn-sm ${notesLang === "hi" ? "btn-primary" : ""}" data-admin-notes-lang="hi">हिंदी HTML</button>
          <button type="button" class="btn btn-sm ${notesLang === "en" ? "btn-primary" : ""}" data-admin-notes-lang="en">English HTML</button>
          <button type="button" class="btn btn-sm ${notesView === "edit" ? "btn-primary" : ""}" data-admin-notes-view="edit">${fn.t("Edit", "एडिट")}</button>
          <button type="button" class="btn btn-sm ${notesView === "split" ? "btn-primary" : ""}" data-admin-notes-view="split">${fn.t("Split", "स्प्लिट")}</button>
          <button type="button" class="btn btn-sm ${notesView === "preview" ? "btn-primary" : ""}" data-admin-notes-view="preview">${fn.t("Preview", "प्रीव्यू")}</button>
        </div>
        <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:6px;">
          <button type="button" class="btn btn-sm" data-admin-notes-fmt="strong"><b>B</b></button>
          <button type="button" class="btn btn-sm" data-admin-notes-fmt="em"><i>I</i></button>
          <button type="button" class="btn btn-sm" data-admin-notes-fmt="h2">H2</button>
          <button type="button" class="btn btn-sm" data-admin-notes-fmt="h3">H3</button>
          <button type="button" class="btn btn-sm" data-admin-notes-fmt="p">¶</button>
          <button type="button" class="btn btn-sm" data-admin-notes-fmt="ul">• List</button>
          <button type="button" class="btn btn-sm" data-admin-notes-fmt="ol">1. List</button>
          <button type="button" class="btn btn-sm" data-admin-notes-fmt="li">LI</button>
          <button type="button" class="btn btn-sm" data-admin-notes-fmt="br">BR</button>
        </div>
        <textarea id="adminNotesHtmlHi" rows="12" spellcheck="false" placeholder="${fn.t("Hindi full-notes HTML (&lt;section class=&quot;chapter-notes&quot;&gt;…)", "हिंदी HTML")}" style="${inputSm}margin-bottom:6px;resize:vertical;font-family:monospace;font-size:11px;${notesLang === "hi" && showTa ? "" : "display:none;"}}">${escHtmlSrc(notesDraft.fullNotesHtml || "")}</textarea>
        <textarea id="adminNotesHtmlEn" rows="12" spellcheck="false" placeholder="${fn.t("English full-notes HTML", "English HTML")}" style="${inputSm}margin-bottom:6px;resize:vertical;font-family:monospace;font-size:11px;${notesLang === "en" && showTa ? "" : "display:none;"}}">${escHtmlSrc(notesDraft.fullNotesHtmlEn || "")}</textarea>
        <div id="adminNotesPreview" style="padding:10px;border-radius:10px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font-size:12.5px;line-height:1.55;max-height:340px;overflow-y:auto;margin-bottom:8px;${showPv ? "" : "display:none;"}"></div>
        <button type="button" class="btn btn-primary btn-sm" id="btnAdminNotesSave" style="width:100%;" ${state.portalAdminNotesBusy ? "disabled" : ""}>💾 ${fn.t("Save Chapter Notes", "अध्याय नोट्स सेव करें")}</button>
      `;
      } else if (state.portalAdminTab === "features") {
        const inputSm = "width:100%;padding:7px 9px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:12px;";
        const curScopes = state.portalFeatureControls && state.portalFeatureControls.scopes || {};
        const curFlags = curScopes[state.portalAdminFeatureScopeId] || {};
        const globalAllowedThemes = Array.isArray(state.portalFeatureControls && state.portalFeatureControls.allowedThemes) ? state.portalFeatureControls.allowedThemes : [];
        const scopeAllowedThemes = Array.isArray(curFlags.allowedThemes) ? curFlags.allowedThemes : [];
        const portalThemeIds = _SHARED_KNOWN_THEME_IDS || ["system", "abhyas-dark", "abhyas-light", "editorial", "sepia", "midnight", "cyber", "eye-shield"];
        tabBody = `
        <div style="font-size:11.5px;color:var(--muted);margin-bottom:6px;">🎛️ ${fn.t("Enable or restrict every feature per Class / Board / Competition Level.", "कक्षा, बोर्ड और प्रतियोगी स्तर के अनुसार हर फ़ीचर चालू या बंद करें।")}</div>
        <select id="selPortalFeatureScope" style="${inputSm}margin-bottom:8px;">
          ${(_SHARED_FEATURE_CONTROL_SCOPES || []).map(function(sc) {
          return `<option value="${fn.esc(sc.id)}" ${state.portalAdminFeatureScopeId === sc.id ? "selected" : ""}>${fn.esc(sc.labelEn)}</option>`;
        }).join("")}
        </select>
        <div style="max-height:190px;overflow-y:auto;display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px;">
          ${(_SHARED_APP_FEATURES_CATALOG || []).map(function(ft) {
          const on = curFlags[ft.id] !== false;
          return `<label style="padding:6px 8px;border-radius:8px;border:1px solid ${on ? "var(--border)" : "#EF4444"};font-size:11.5px;display:flex;align-items:center;justify-content:space-between;gap:6px;">
              <span>${ft.icon} ${fn.esc(ft.labelEn)}</span>
              <input type="checkbox" data-portal-feat-toggle="${fn.esc(ft.id)}" ${on ? "checked" : ""} />
            </label>`;
        }).join("")}
        </div>
        <div style="padding:8px;border:1px solid var(--border);border-radius:8px;margin-bottom:8px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;">
            <strong style="font-size:11.5px;">🎨 ${fn.t("Allowed Themes (empty = all)", "अनुमत थीम (खाली = सभी)")}</strong>
            <button type="button" class="btn btn-sm" id="btnPortalResetAllowedThemes">↺ ${fn.t("Themes: all allowed", "थीम: सभी अनुमत")}</button>
          </div>
          <div style="font-size:10.5px;color:var(--muted);margin-bottom:4px;">${fn.t("Global:", "ग्लोबल:")} ${globalAllowedThemes.length === 0 ? fn.t("All", "सभी") : fn.esc(globalAllowedThemes.join(", "))}</div>
          <div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:6px;">
            ${portalThemeIds.map(function(tid) {
          const chk = globalAllowedThemes.length === 0 || globalAllowedThemes.indexOf(tid) !== -1;
          return `<label style="display:inline-flex;align-items:center;gap:3px;font-size:10.5px;padding:3px 6px;border:1px solid var(--border);border-radius:6px;"><input type="checkbox" data-portal-global-theme="${fn.esc(tid)}" ${chk ? "checked" : ""} />${fn.esc(tid)}</label>`;
        }).join("")}
          </div>
          <div style="font-size:10.5px;color:var(--muted);margin-bottom:4px;">${fn.t("Scope Override:", "स्कोप ओवरराइड:")} ${scopeAllowedThemes.length === 0 ? fn.t("Inherits Global", "ग्लोबल के अनुसार") : fn.esc(scopeAllowedThemes.join(", "))}</div>
          <div style="display:flex;flex-wrap:wrap;gap:4px;">
            ${portalThemeIds.map(function(tid) {
          const chk = scopeAllowedThemes.indexOf(tid) !== -1;
          return `<label style="display:inline-flex;align-items:center;gap:3px;font-size:10.5px;padding:3px 6px;border:1px solid var(--border);border-radius:6px;"><input type="checkbox" data-portal-scope-theme="${fn.esc(tid)}" ${chk ? "checked" : ""} />${fn.esc(tid)}</label>`;
        }).join("")}
          </div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          <button type="button" class="btn btn-primary btn-sm" id="btnPortalSaveFeatures">💾 ${fn.t("Save & Sync Features", "फ़ीचर नियंत्रण सेव करें")}</button>
          <button type="button" class="btn btn-sm" id="btnPortalEnableScopeFeatures">✅ ${fn.t("Enable All", "सब चालू")}</button>
          ${state.portalAdminFeatureStatus ? `<span style="font-size:11px;color:var(--brand);font-weight:700;">${fn.esc(state.portalAdminFeatureStatus)}</span>` : ""}
        </div>
      `;
      } else if (state.portalAdminTab === "leaderboard") {
        const lb = state.portalLeaderboardConfig || {};
        tabBody = `
        <div style="font-weight:900;font-size:12.5px;color:var(--ink);margin-bottom:6px;">🏆 ${fn.t("Leaderboard Display Controls", "लीडरबोर्ड डिस्प्ले नियंत्रण")}</div>
        <div style="font-size:11px;color:var(--muted);margin-bottom:8px;">${fn.t("Control what students & guests see on the Leaderboard without login (app_config/leaderboard_config).", "बिना लॉगिन के लीडरबोर्ड पर क्या-क्या दिखे, यहाँ से नियंत्रित करें।")}</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:6px;margin-bottom:10px;font-size:11.5px;">
          <label style="display:flex;align-items:center;gap:6px;"><input type="checkbox" id="chkPortalLbEnabled" ${lb.enabled !== false ? "checked" : ""} /> <span>${fn.t("Enable Leaderboard", "लीडरबोर्ड चालू रखें")}</span></label>
          <label style="display:flex;align-items:center;gap:6px;"><input type="checkbox" id="chkPortalLbGuestView" ${lb.allowGuestView !== false ? "checked" : ""} /> <span>${fn.t("Allow Guest View (No Login)", "बिना लॉगिन देखने की अनुमति")}</span></label>
          <label style="display:flex;align-items:center;gap:6px;"><input type="checkbox" id="chkPortalLbShowRank" ${lb.showRank !== false ? "checked" : ""} /> <span>${fn.t("Show Rank (🥇 / #N)", "रैंक दिखाएँ")}</span></label>
          <label style="display:flex;align-items:center;gap:6px;"><input type="checkbox" id="chkPortalLbShowScore" ${lb.showScore !== false ? "checked" : ""} /> <span>${fn.t("Show Score / XP", "स्कोर / XP दिखाएँ")}</span></label>
          <label style="display:flex;align-items:center;gap:6px;"><input type="checkbox" id="chkPortalLbShowLocation" ${lb.showLocation !== false ? "checked" : ""} /> <span>${fn.t("Show District / City", "ज़िला दिखाएँ")}</span></label>
          <label style="display:flex;align-items:center;gap:6px;"><input type="checkbox" id="chkPortalLbShowStreak" ${lb.showStreak !== false ? "checked" : ""} /> <span>${fn.t("Show Streak (🔥)", "स्ट्रीक (🔥) दिखाएँ")}</span></label>
        </div>
        <div style="display:grid;grid-template-columns:1fr 110px;gap:6px;margin-bottom:8px;">
          <input type="text" id="inpPortalLbHeadline" maxlength="120" value="${fn.esc(lb.headline || "")}" placeholder="Leaderboard headline" style="padding:7px 9px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:12px;" />
          <select id="selPortalLbMaxEntries" style="padding:7px 6px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:12px;">
            ${[5, 10, 25, 50].map(function(n2) {
          return `<option value="${n2}" ${(Number(lb.maxEntries) || 25) === n2 ? "selected" : ""}>Top ${n2}</option>`;
        }).join("")}
          </select>
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <button type="button" class="btn btn-primary btn-sm" id="btnPortalSaveLbConfig">💾 ${fn.t("Save Leaderboard Controls", "लीडरबोर्ड नियंत्रण सेव करें")}</button>
          ${state.portalAdminLbStatus ? `<span style="font-size:11px;color:var(--brand);font-weight:700;">${fn.esc(state.portalAdminLbStatus)}</span>` : ""}
        </div>
      `;
      } else if (state.portalAdminTab === "tests") {
        const inputSm = "width:100%;padding:7px 9px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:12px;";
        tabBody = `
        <div style="padding:10px;border-radius:12px;border:1px solid var(--border);background:var(--bg-elevated, var(--surface-subtle));margin-bottom:10px;">
          <div style="font-weight:900;font-size:12px;color:var(--ink);margin-bottom:6px;">🚀 ${fn.t("Launch Live Mega Test", "लाइव मेगा टेस्ट शुरू करें")}</div>
          <input type="text" id="adminLiveTestTitle" placeholder="${fn.t("Title (e.g. Sunday All-Bihar Mega Test)", "शीर्षक")}" style="${inputSm}margin-bottom:6px;" />
          <div style="display:flex;gap:6px;margin-bottom:6px;">
            <select id="adminLiveTestSub" style="${inputSm}flex:1;">
              ${["biology", "physics", "chemistry", "mathematics", "hindi", "english", "urdu"].map(function(sid) {
          return `<option value="${sid}">${sid.toUpperCase()}</option>`;
        }).join("")}
            </select>
            <select id="adminLiveTestPat" style="${inputSm}flex:1;">
              <option value="70m">70M (35 Cap)</option>
              <option value="100m">100M (50 Cap)</option>
              <option value="chapter_sprint">Sprint (25Q)</option>
            </select>
            <input type="number" id="adminLiveTestDur" value="60" min="5" max="195" style="${inputSm}width:64px;" />
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="btnAdminLaunchLive" style="width:100%;">🔴 ${fn.t("Go Live Now", "अभी लाइव करें")}</button>
        </div>
        <div style="max-height:180px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;">
          ${tests.map(function(lt) {
          const tid = lt._docId || lt.id || "";
          const isActive = lt.active === true || lt.status === "live" || lt.is_active === true;
          return `<div style="padding:10px;border-radius:10px;border:1px solid var(--border);background:var(--bg);display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <div style="min-width:0;flex:1;">
                <div style="font-weight:800;font-size:12.5px;color:var(--ink);">${isActive ? "🔴 " : ""}${fn.esc(lt.title || tid)}</div>
                <div style="font-size:11px;color:var(--muted);">${fn.esc(lt.subject_id || lt.subject || "")} · ${fn.esc(lt.status || (isActive ? "live" : "ended"))}</div>
              </div>
              ${isActive ? `<button type="button" class="btn btn-sm" data-admin-end-test="${fn.esc(tid)}">⏹ ${fn.t("End", "रोकें")}</button>` : ""}
            </div>`;
        }).join("") || `<div style="padding:12px;text-align:center;color:var(--muted);font-size:12px;">${fn.t("No live mega tests found.", "कोई लाइव टेस्ट नहीं मिला।")}</div>`}
        </div>
      `;
      } else if (state.portalAdminTab === "studio") {
        const inputSm = "padding:7px 9px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:12px;";
        const studioCollections = ["users", "leaderboard", "live_tests", "question_overrides", "crash_reports", "broadcasts", "custom_roles", "app_config", "uninstall_requests"];
        const sq = (state.portalStudioSearch || "").trim().toLowerCase();
        const filteredDocs = (state.portalStudioDocs || []).filter(function(d) {
          return !sq || String(d.id || "").toLowerCase().includes(sq) || JSON.stringify(d.data || {}).toLowerCase().includes(sq);
        });
        tabBody = `
        <div class="admin-studio-panel">
          <div class="admin-card-box">
            <div style="font-weight:900;font-size:12.5px;margin-bottom:6px;">📝 ${fn.t("Firestore Security Rules Viewer / Editor", "Firestore सुरक्षा नियम")}</div>
            <div class="admin-studio-toolbar" style="margin-bottom:6px;">
              <select id="selPortalStudioRulesTpl" style="${inputSm}">
                <option value="strict">Strict Production</option>
                <option value="open">Open Read / Admin Write</option>
                <option value="maintenance">Maintenance Lock</option>
              </select>
              <button type="button" class="btn btn-sm" id="btnPortalStudioApplyTpl">${fn.t("Apply Template", "टेम्पलेट लगाएँ")}</button>
              <button type="button" class="btn btn-sm" id="btnPortalStudioCopyRules">📋 ${fn.t("Copy", "कॉपी")}</button>
              <button type="button" class="btn btn-sm" id="btnPortalStudioDownloadRules">📥 .rules</button>
              <button type="button" class="btn btn-primary btn-sm" id="btnPortalStudioSaveRules">💾 ${fn.t("Save Rules Meta", "नियम सेव करें")}</button>
            </div>
            <input type="text" id="inpPortalStudioRulesNote" value="${fn.esc(state.portalStudioRulesNote || "")}" placeholder="${fn.t("Optional deployment note / audit tag...", "नोट (वैकल्पिक)...")}" style="${inputSm}width:100%;margin-bottom:6px;" />
            <textarea id="txtPortalStudioRules" class="admin-studio-rules-ta" rows="8" spellcheck="false">${fn.esc(state.portalStudioRulesText || fn.PORTAL_STUDIO_RULES_TEMPLATES.strict)}</textarea>
          </div>
          <div class="admin-card-box">
            <div style="font-weight:900;font-size:12.5px;margin-bottom:6px;">🗂️ ${fn.t("Database Collection Explorer", "डेटाबेस कलेक्शन एक्सप्लोरर")}</div>
            <div class="admin-studio-toolbar" style="margin-bottom:6px;">
              <select id="selPortalStudioCollection" style="${inputSm}flex:1;">
                ${studioCollections.map(function(c) {
          return `<option value="${fn.esc(c)}" ${state.portalStudioCollection === c ? "selected" : ""}>${fn.esc(c)}</option>`;
        }).join("")}
              </select>
              <input type="search" id="inpPortalStudioSearch" value="${fn.esc(state.portalStudioSearch || "")}" placeholder="${fn.t("Filter docs...", "खोजें...")}" style="${inputSm}flex:1;" />
              <button type="button" class="btn btn-primary btn-sm" id="btnPortalStudioList" ${state.portalStudioLoading ? "disabled" : ""}>🔄 ${state.portalStudioLoading ? "..." : fn.t("Load", "लोड")}</button>
              <button type="button" class="btn btn-sm" id="btnPortalStudioExport">📥 JSON</button>
            </div>
            <div class="admin-studio-doc-list">
              ${filteredDocs.map(function(d) {
          return `<div class="admin-studio-doc-row">
                  <div class="admin-studio-doc-meta">
                    <div style="font-weight:800;font-size:12px;color:var(--ink);">${fn.esc(d.id)}</div>
                    <div class="admin-studio-doc-preview">${fn.esc(JSON.stringify(d.data || {}).slice(0, 120))}</div>
                  </div>
                  <button type="button" class="btn btn-sm" data-portal-studio-edit="${fn.esc(d.id)}">✏️</button>
                </div>`;
        }).join("") || `<div style="padding:10px;text-align:center;color:var(--muted);font-size:11.5px;">${fn.t("Tap Load to fetch collection docs via WebAppBridge.", "कलेक्शन लोड करने के लिए लोड दबाएँ।")}</div>`}
            </div>
            <div class="admin-studio-toolbar" style="margin-top:8px;">
              <input type="text" id="inpPortalStudioDocId" value="${fn.esc(state.portalStudioDocId || "")}" placeholder="${fn.t("Document ID", "Document ID")}" style="${inputSm}flex:1;" />
              <button type="button" class="btn btn-primary btn-sm" id="btnPortalStudioUpsertDoc">💾 ${fn.t("Upsert Doc", "सेव करें")}</button>
            </div>
            <textarea id="txtPortalStudioDocJson" class="admin-studio-json-ta" rows="6" style="margin-top:6px;" placeholder='{"field":"value"}'>${fn.esc(state.portalStudioDocJson || "")}</textarea>
            <div class="admin-studio-status" role="status">${fn.esc(state.portalStudioStatus)}</div>
          </div>
        </div>
      `;
      } else if (state.portalAdminTab === "roles") {
        const inputSm = "width:100%;padding:7px 9px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:12px;";
        const capKeys = [
          "canManageUsers",
          "canCreateRoles",
          "canEditQuestions",
          "canLaunchLiveTests",
          "canApproveUninstall",
          "canViewCrashReports",
          "canEditFirebaseRules",
          "canUseViewAsSwitcher",
          "canAccessPaidContent"
        ];
        const editRole = state.portalRoleEditSlug ? fn.findPortalCustomRole(state.portalRoleEditSlug) : null;
        const editPerms = editRole && editRole.permissions || {};
        const allViewAsCandidates = [
          { id: "admin", label: "🛡️ Admin" },
          { id: "tutor", label: "👨‍🏫 Tutor" },
          { id: "mentor", label: "🧭 Mentor" },
          { id: "tester", label: "🧪 QA Tester" },
          { id: "student", label: "🎓 Student" },
          { id: "topper", label: "⭐ Topper" }
        ].concat((state.portalCustomRoles || []).map(function(r2) {
          const sl = String(r2.roleId || r2.id || r2._docId || "");
          return { id: "custom:" + sl, label: `${String(r2.icon || "🎭")} ${String(r2.label || r2.name || sl)}` };
        }));
        const polAdmin = new Set(state.portalViewAsPolicy.adminAllowedViewAs || []);
        const polTester = new Set(state.portalViewAsPolicy.testerAllowedViewAs || []);
        tabBody = `
        <div class="admin-card-box">
          <div style="font-weight:900;font-size:12.5px;margin-bottom:6px;">🎭 ${editRole ? fn.t("Edit Custom Role", "कस्टम रोल संपादित करें") : fn.t("Role Architect — Create Custom Role", "कस्टम रोल बनाएँ")}</div>
          <div class="admin-subgrid">
            <label style="font-size:11px;font-weight:700;">${fn.t("Slug (custom:<slug>)", "स्लग")}<input type="text" id="inpPortalRoleSlug" value="${fn.esc(editRole && (editRole.roleId || editRole.id) || "")}" placeholder="e.g. paper-setter" style="${inputSm}" /></label>
            <label style="font-size:11px;font-weight:700;">${fn.t("Label", "नाम")}<input type="text" id="inpPortalRoleName" value="${fn.esc(editRole && (editRole.label || editRole.name) || "")}" placeholder="Paper Setter" style="${inputSm}" /></label>
            <label style="font-size:11px;font-weight:700;">${fn.t("Badge Icon", "आइकन")}<input type="text" id="inpPortalRoleIcon" value="${fn.esc(editRole && editRole.icon || "🎭")}" style="${inputSm}" /></label>
            <label style="font-size:11px;font-weight:700;">${fn.t("Front Page Mode", "फ्रंट पेज मोड")}
              <select id="selPortalRoleFrontMode" style="${inputSm}">
                ${["custom_dashboard", "tutor", "mentor", "tester", "student", "admin"].map(function(m) {
          return `<option value="${m}" ${editRole && editRole.frontPageMode === m ? "selected" : ""}>${m}</option>`;
        }).join("")}
              </select>
            </label>
            <label style="font-size:11px;font-weight:700;">${fn.t("Track Scope", "ट्रैक")}<input type="text" id="inpPortalRoleTrack" value="${fn.esc(editRole && editRole.trackScope || "All")}" style="${inputSm}" /></label>
            <label style="font-size:11px;font-weight:700;">${fn.t("Color", "रंग")}
              <select id="selPortalRoleColor" style="${inputSm}">
                ${["#7C3AED", "#2563EB", "#059669", "#D97706", "#DC2626"].map(function(c) {
          return `<option value="${c}" ${editRole && editRole.color === c ? "selected" : ""}>${c}</option>`;
        }).join("")}
              </select>
            </label>
          </div>
          <div style="font-size:11.5px;font-weight:800;margin:8px 0 4px;">${fn.t("Capabilities", "क्षमताएँ")}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;font-size:11px;">
            ${capKeys.map(function(k) {
          return `<label style="display:inline-flex;align-items:center;gap:4px;"><input type="checkbox" name="portalRoleCap" value="${fn.esc(k)}" ${editPerms[k] ? "checked" : ""} /> ${fn.esc(k)}</label>`;
        }).join("")}
          </div>
          <div class="role-actions-row">
            <button type="button" class="btn btn-primary btn-sm" id="btnPortalSaveCustomRole">💾 ${fn.t("Save Custom Role", "रोल सेव करें")}</button>
            ${editRole ? `<button type="button" class="btn btn-sm" id="btnPortalCancelEditRole">${fn.t("New Role", "नया रोल")}</button>` : ""}
            <span class="admin-studio-status">${fn.esc(state.portalRoleBuilderStatus)}</span>
          </div>
        </div>
        <div class="admin-card-box">
          <div style="font-weight:900;font-size:12px;margin-bottom:6px;">📋 ${fn.t("Saved Custom Roles", "कस्टम रोल्स")} (${(state.portalCustomRoles || []).length})</div>
          ${(state.portalCustomRoles || []).map(function(r2) {
          const slug = String(r2.roleId || r2.id || r2._docId || "");
          return `<div class="admin-studio-doc-row" style="margin-bottom:5px;">
              <div class="admin-studio-doc-meta">
                <div style="font-weight:800;font-size:12px;">${fn.esc(String(r2.icon || "🎭"))} ${fn.esc(String(r2.label || r2.name || slug))} <span style="font-size:10.5px;color:var(--muted);">custom:${fn.esc(slug)}</span></div>
                <div class="admin-studio-doc-preview">${fn.esc(String(r2.frontPageMode || "custom_dashboard"))} · ${fn.esc(String(r2.trackScope || "All"))}</div>
              </div>
              <div style="display:flex;gap:4px;">
                <button type="button" class="btn btn-sm" data-portal-edit-role="${fn.esc(slug)}">✏️</button>
                <button type="button" class="btn btn-sm" data-portal-view-as="custom:${fn.esc(slug)}">👁️</button>
              </div>
            </div>`;
        }).join("") || `<div style="font-size:11.5px;color:var(--muted);">${fn.t("No custom roles saved yet.", "अभी कोई कस्टम रोल नहीं।")}</div>`}
        </div>
        <div class="admin-card-box">
          <div style="font-weight:900;font-size:12px;margin-bottom:4px;">👁️ ${fn.t("View-As Delegation Policy (app_config/view_as_policy)", "View-As डेलिगेशन नीति")}</div>
          <div class="admin-subgrid" style="margin-top:6px;">
            <div>
              <div style="font-size:11px;font-weight:800;margin-bottom:4px;">🛡️ Admin can View As</div>
              ${allViewAsCandidates.map(function(c) {
          return `<label style="display:block;font-size:11px;"><input type="checkbox" data-portal-policy-admin="${fn.esc(c.id)}" value="${fn.esc(c.id)}" ${polAdmin.has(c.id) ? "checked" : ""} /> ${fn.esc(c.label)}</label>`;
        }).join("")}
            </div>
            <div>
              <div style="font-size:11px;font-weight:800;margin-bottom:4px;">🧪 Tester can View As</div>
              ${allViewAsCandidates.map(function(c) {
          return `<label style="display:block;font-size:11px;"><input type="checkbox" data-portal-policy-tester="${fn.esc(c.id)}" value="${fn.esc(c.id)}" ${polTester.has(c.id) ? "checked" : ""} /> ${fn.esc(c.label)}</label>`;
        }).join("")}
            </div>
          </div>
          <div class="role-actions-row">
            <button type="button" class="btn btn-primary btn-sm" id="btnPortalSaveViewAsPolicy">💾 ${fn.t("Save Delegation Policy", "नीति सहेजें")}</button>
            <span class="admin-studio-status">${fn.esc(state.portalPolicyStatus)}</span>
          </div>
        </div>
      `;
      } else if (state.portalAdminTab === "auth") {
        const inputSm = "width:100%;padding:7px 9px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:12px;";
        const ac = state.portalAuthSettings || fn.DEFAULT_PORTAL_AUTH_SETTINGS;
        const wc = state.portalWaCloudConfig || {};
        tabBody = `
        <div class="admin-card-box">
          <div style="font-weight:900;font-size:12.5px;margin-bottom:6px;">🔐 ${fn.t("Hybrid Auth Settings (app_config/auth_settings)", "हाइब्रिड Auth सेटिंग्स")}</div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;font-size:11.5px;margin-bottom:8px;">
            <label><input type="checkbox" id="chkAdminAuthGoogle" ${ac.googleAuthEnabled !== false ? "checked" : ""} /> Google Auth</label>
            <label><input type="checkbox" id="chkAdminAuthEmail" ${ac.emailAuthEnabled !== false ? "checked" : ""} /> Email Auth</label>
            <label><input type="checkbox" id="chkAdminAuthWa" ${ac.whatsappOtpEnabled ? "checked" : ""} /> WhatsApp OTP</label>
            <label><input type="checkbox" id="chkAdminAuthSms" ${ac.phoneSmsEnabled !== false ? "checked" : ""} /> Phone SMS OTP</label>
          </div>
          <div class="admin-subgrid">
            <label style="font-size:11px;font-weight:700;">WhatsApp Provider
              <select id="selAdminAuthWaProvider" style="${inputSm}">
                <option value="meta_cloud_api" ${ac.whatsappProvider === "meta_cloud_api" ? "selected" : ""}>Meta Cloud API</option>
                <option value="webhook" ${ac.whatsappProvider === "webhook" ? "selected" : ""}>Webhook (Server-Side)</option>
              </select>
            </label>
            <label style="font-size:11px;font-weight:700;">Phone Number ID<input type="text" id="inpAdminAuthWaPhoneId" value="${fn.esc(ac.whatsappPhoneNumberId || "")}" style="${inputSm}" /></label>
            <label style="font-size:11px;font-weight:700;">OTP Template<input type="text" id="inpAdminAuthWaTpl" value="${fn.esc(ac.whatsappTemplateName || "abhyasos_otp_verify")}" style="${inputSm}" /></label>
            <label style="font-size:11px;font-weight:700;">Webhook URL<input type="text" id="inpAdminAuthWaWebhook" value="${fn.esc(ac.whatsappWebhookUrl || "")}" placeholder="https://..." style="${inputSm}" /></label>
          </div>
          <div class="role-actions-row">
            <button type="button" class="btn btn-primary btn-sm" id="btnPortalAdminSaveAuthSettings">💾 ${fn.t("Save auth_settings", "Auth सेटिंग्स सेव करें")}</button>
            <span class="admin-studio-status">${fn.esc(state.portalAdminAuthStatus)}</span>
          </div>
        </div>
        <div class="admin-card-box">
          <div style="font-weight:900;font-size:12.5px;margin-bottom:6px;">☁️ ${fn.t("Meta WhatsApp Cloud API (system_config/whatsapp_cloud)", "Meta WhatsApp Cloud API")}</div>
          <label style="display:block;font-size:11.5px;margin-bottom:6px;"><input type="checkbox" id="chkAdminWaCloudEnabled" ${wc.enabled ? "checked" : ""} /> ${fn.t("Enable Meta Cloud API Delivery", "Cloud API चालू करें")}</label>
          <div class="admin-subgrid">
            <label style="font-size:11px;font-weight:700;">Phone Number ID<input type="text" id="inpAdminWaCloudPhoneId" value="${fn.esc(wc.phoneNumberId || "")}" style="${inputSm}" /></label>
            <label style="font-size:11px;font-weight:700;">WABA ID<input type="text" id="inpAdminWaCloudWabaId" value="${fn.esc(wc.whatsappBusinessAccountId || "")}" style="${inputSm}" /></label>
            <label style="font-size:11px;font-weight:700;">Access Token<input type="password" id="inpAdminWaCloudToken" value="${fn.esc(wc.accessToken || "")}" autocomplete="off" style="${inputSm}" /></label>
            <label style="font-size:11px;font-weight:700;">Template Name<input type="text" id="inpAdminWaCloudTpl" value="${fn.esc(wc.templateName || "abhyasos_otp")}" style="${inputSm}" /></label>
          </div>
          <div class="role-actions-row">
            <button type="button" class="btn btn-primary btn-sm" id="btnPortalAdminSaveWaCloud">💾 ${fn.t("Save whatsapp_cloud", "Cloud OTP सेव करें")}</button>
            <span class="admin-studio-status">${fn.esc(state.portalAdminWaCloudStatus)}</span>
          </div>
        </div>
      `;
      } else if (state.portalAdminTab === "updates") {
        const inputSm = "padding:6px 8px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:11.5px;";
        const routerCfg = fn.getPortalUpdateRouterConfig() || { globalOemRouterEnabled: false, stores: {} };
        const stores = routerCfg.stores || {};
        const oemList = [
          { k: "vivo", label: "Vivo / iQOO V-Appstore", pkg: "com.bbk.appstore" },
          { k: "xiaomi", label: "Xiaomi / Redmi GetApps", pkg: "com.xiaomi.mipicks" },
          { k: "samsung", label: "Samsung Galaxy Store", pkg: "com.sec.android.app.samsungapps" },
          { k: "oppo_realme_oneplus", label: "Oppo / Realme / OnePlus Market", pkg: "com.heytap.market" },
          { k: "indus", label: "Indus Appstore", pkg: "com.indus.appstore" }
        ];
        tabBody = `
        <div class="admin-card-box">
          <div style="font-weight:900;font-size:12.5px;margin-bottom:6px;">🏪 ${fn.t("OEM Store & Update Router (app_config/update_router)", "OEM अपडेट राउटर")}</div>
          <label style="display:block;font-size:12px;font-weight:800;margin-bottom:8px;">
            <input type="checkbox" id="chkAdminOemRouterGlobal" ${routerCfg.globalOemRouterEnabled ? "checked" : ""} /> ${fn.t("Enable Global OEM Update Router", "ग्लोबल OEM राउटर चालू करें")}
          </label>
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${oemList.map(function(o) {
          const s = stores[o.k] || {};
          return `<div style="padding:8px;border-radius:9px;border:1px solid var(--border);background:var(--bg);">
                <label style="font-size:11.5px;font-weight:800;display:block;margin-bottom:5px;">
                  <input type="checkbox" data-admin-oem-pub="${fn.esc(o.k)}" ${s.published ? "checked" : ""} /> ${fn.esc(o.label)}
                </label>
                <div class="admin-subgrid">
                  <input type="text" data-admin-oem-pkg="${fn.esc(o.k)}" value="${fn.esc(s.packageName || o.pkg)}" placeholder="Package" style="${inputSm}" />
                  <input type="text" data-admin-oem-ver="${fn.esc(o.k)}" value="${fn.esc(s.latestVersion || "")}" placeholder="Latest Version (e.g. 2.4.0)" style="${inputSm}" />
                </div>
                <input type="text" data-admin-oem-url="${fn.esc(o.k)}" value="${fn.esc(s.url || "market://details?id=com.abhyasos.prep")}" placeholder="Store URL" style="${inputSm}width:100%;margin-top:5px;" />
              </div>`;
        }).join("")}
          </div>
          <div class="role-actions-row">
            <button type="button" class="btn btn-primary btn-sm" id="btnPortalAdminSaveRouter">🚀 ${fn.t("Save Update Router", "अपडेट राउटर सेव करें")}</button>
            <button type="button" class="btn btn-sm" id="btnPortalAdminDownloadRouter">📥 update_router.json</button>
            <span class="admin-studio-status">${fn.esc(state.portalAdminRouterStatus)}</span>
          </div>
        </div>
      `;
      } else if (state.portalAdminTab === "uninstall") {
        const reqs = state.portalAdminData.uninstallRequests || [];
        tabBody = `
        <div class="admin-card-box">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
            <strong style="font-size:12.5px;">🔒 ${fn.t("Uninstall Approval Queue", "अनइंस्टॉल स्वीकृति कतार")} (${reqs.length})</strong>
            <button type="button" class="btn btn-sm" id="btnPortalAdminRefreshUninstall">🔄 ${fn.t("Refresh", "रीफ़्रेश")}</button>
          </div>
          ${state.portalAdminUninstallStatus ? `<div class="admin-studio-status" style="margin-bottom:6px;">${fn.esc(state.portalAdminUninstallStatus)}</div>` : ""}
          <div style="max-height:280px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;">
            ${reqs.map(function(r2) {
          const uid = String(r2.uid || r2._docId || "");
          const st = String(r2.status || "requested");
          return `<div class="admin-studio-doc-row" style="flex-direction:column;align-items:stretch;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
                  <strong style="font-size:12.5px;">${fn.esc(r2.studentName || uid)}</strong>
                  <span class="role-badge-pill">${fn.esc(st)}</span>
                </div>
                <div style="font-size:11px;color:var(--muted);">${fn.esc(uid)} · ${fn.esc(r2.email || "")} · ${fn.esc(r2.examTrack || "")} · ${fn.esc(String(r2.progressPercent != null ? r2.progressPercent : "—"))}%</div>
                ${r2.reason ? `<div style="font-size:11.5px;color:var(--ink);">💬 ${fn.esc(r2.reason)}</div>` : ""}
                <div class="role-actions-row" style="margin-top:4px;">
                  <button type="button" class="btn btn-primary btn-sm" data-admin-uninstall-approve="${fn.esc(uid)}">✅ ${fn.t("Approve Release", "स्वीकृत करें")}</button>
                  <button type="button" class="btn btn-sm" data-admin-uninstall-reject="${fn.esc(uid)}">❌ ${fn.t("Reject", "अस्वीकार करें")}</button>
                </div>
              </div>`;
        }).join("") || `<div style="padding:14px;text-align:center;color:var(--muted);font-size:12px;">${fn.t("No pending uninstall requests.", "कोई अनइंस्टॉल अनुरोध नहीं।")}</div>`}
          </div>
        </div>
      `;
      } else if (state.portalAdminTab === "deletions") {
        const delRows = Array.isArray(state.portalAdminData.deletionRequests) ? state.portalAdminData.deletionRequests : [];
        tabBody = `
        <div style="font-size:11.5px;color:var(--muted);margin-bottom:8px;">${fn.t("Deletes subcollections, roster, showcase, public_notes, uninstall_requests, then users/{uid}.", "सब-कलेक्शन, रोस्टर, शोकेस, पब्लिक नोट्स, अनइंस्टॉल और users/{uid} क्रम से हटाता है।")}</div>
        ${state.portalAdminDeletionStatus ? `<div style="margin-bottom:8px;padding:7px 9px;border-radius:8px;background:rgba(37,99,235,0.10);font-size:12px;font-weight:700;">${fn.esc(state.portalAdminDeletionStatus)}</div>` : ""}
        <div style="max-height:240px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;">
          ${delRows.map(function(r2) {
          const uid = String(r2.uid || r2._docId || "");
          const st = String(r2.status || "requested");
          const done = st === "completed" || st === "rejected";
          const busyRow = state.portalAdminDeletionBusyUid === uid;
          return `<div style="padding:8px 10px;border-radius:10px;border:1px solid var(--border);background:var(--bg);font-size:11.5px;">
              <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">
                <strong>${fn.esc(r2.name || r2.email || uid)}</strong>
                <span style="font-size:10.5px;font-weight:800;">${fn.esc(st.toUpperCase())}</span>
              </div>
              <div style="color:var(--muted);margin-top:2px;"><code>${fn.esc(uid)}</code> · ${fn.esc(r2.email || "")}</div>
              ${!done ? `<div style="display:flex;gap:6px;margin-top:6px;">
                <button type="button" class="btn btn-primary btn-sm" data-portal-process-deletion="${fn.esc(uid)}" ${busyRow ? "disabled" : ""}>${busyRow ? "…" : fn.t("Process Delete", "डिलीट पूरा करें")}</button>
                <button type="button" class="btn btn-sm" data-portal-reject-deletion="${fn.esc(uid)}" ${busyRow ? "disabled" : ""}>${fn.t("Reject", "अस्वीकार")}</button>
              </div>` : ""}
            </div>`;
        }).join("") || `<div style="padding:12px;text-align:center;color:var(--muted);font-size:12px;">${fn.t("No deletion requests yet.", "अभी कोई डेटा डिलीट अनुरोध नहीं है।")}</div>`}
        </div>
      `;
      } else if (state.portalAdminTab === "audit") {
        const auditLogs = Array.isArray(state.portalAdminData.auditLogs) ? state.portalAdminData.auditLogs : [];
        tabBody = `
        <div style="font-size:11.5px;color:var(--muted);margin-bottom:8px;">${fn.t("Last 50 immutable admin actions from admin_audit.", "admin_audit से अंतिम 50 कार्य।")}</div>
        <div style="max-height:240px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;">
          ${auditLogs.slice(0, 50).map(function(row) {
          const ts = String(row.timestampIso || row.timestamp || "").slice(0, 19).replace("T", " ");
          return `<div style="padding:8px 10px;border-radius:10px;border:1px solid var(--border);background:var(--bg);font-size:11.5px;">
              <div style="display:flex;justify-content:space-between;gap:8px;">
                <strong><code>${fn.esc(row.action || "")}</code></strong>
                <span style="color:var(--muted);">${fn.esc(ts || "—")}</span>
              </div>
              <div style="color:var(--muted);margin-top:2px;">${fn.esc(row.actorEmail || row.actorUid || "")} · <code>${fn.esc(row.target || "")}</code></div>
              <div style="margin-top:2px;">${fn.esc(row.before || "—")} → <strong>${fn.esc(row.after || "—")}</strong></div>
            </div>`;
        }).join("") || `<div style="padding:12px;text-align:center;color:var(--muted);font-size:12px;">${fn.t("No audit entries yet.", "अभी कोई ऑडिट प्रविष्टि नहीं है।")}</div>`}
        </div>
      `;
      } else {
        const inputSm = "width:100%;padding:7px 9px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:12px;";
        tabBody = `
        <div style="padding:10px;border-radius:12px;border:1px solid var(--border);background:var(--bg-elevated, var(--surface-subtle));margin-bottom:10px;">
          <div style="font-weight:900;font-size:12px;color:var(--ink);margin-bottom:6px;">📢 ${fn.t("Broadcast Announcement", "सभी यूज़र्स को सूचना भेजें")}</div>
          <input type="text" id="adminBcTitle" placeholder="${fn.t("Title", "शीर्षक")}" style="${inputSm}margin-bottom:6px;" />
          <textarea id="adminBcMsg" rows="2" placeholder="${fn.t("Message for all students...", "संदेश...")}" style="${inputSm}margin-bottom:6px;resize:vertical;"></textarea>
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn btn-primary btn-sm" id="btnAdminPushBc" style="flex:1;">📢 ${fn.t("Push Notice", "सूचना भेजें")}</button>
            <button type="button" class="btn btn-sm" id="btnAdminClearBc">🔕 ${fn.t("Clear", "हटाएं")}</button>
          </div>
        </div>
        <div style="max-height:190px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;">
          ${crashes.map(function(c) {
          const cid = c._docId || c.id || "";
          const st = c.status || "open";
          const nextSt = st === "resolved" ? "open" : "resolved";
          return `<div style="padding:10px;border-radius:10px;border:1px solid var(--border);background:var(--bg);">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px;">
                <span style="font-weight:800;font-size:12px;color:var(--ink);">${fn.esc(c.platform || "android")} · ${fn.esc(st)}</span>
                <button type="button" class="btn btn-sm" data-admin-crash-id="${fn.esc(cid)}" data-admin-crash-next="${nextSt}">${st === "resolved" ? "Reopen" : "✓ Resolve"}</button>
              </div>
              <div style="font-size:11.5px;color:var(--muted);word-break:break-word;">${fn.esc(c.message || c.error || cid)}</div>
            </div>`;
        }).join("") || `<div style="padding:12px;text-align:center;color:var(--muted);font-size:12px;">${fn.t("No crash reports.", "कोई क्रैश रिपोर्ट नहीं।")}</div>`}
        </div>
      `;
      }
      const pendingUninstallCount = (state.portalAdminData.uninstallRequests || []).filter(function(r2) {
        return String(r2.status || "requested") === "requested";
      }).length;
      return `
      <div id="portalAdminBackdrop" style="position:fixed;inset:0;z-index:1750;background:var(--bg);color:var(--ink);display:flex;flex-direction:column;width:100vw;height:100vh;overflow:hidden;">
        <header style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px;border-bottom:1px solid var(--border);background:var(--card, var(--surface, var(--bg)));flex-shrink:0;">
          <div style="display:flex;align-items:center;gap:10px;min-width:0;">
            <button type="button" class="btn btn-sm" id="btnClosePortalAdmin" title="${fn.t("Back to Dashboard", "डैशबोर्ड पर वापस")}" style="flex-shrink:0;">←</button>
            <div style="min-width:0;">
              <div style="font-weight:900;font-size:15px;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">👑 ${fn.t("AbhyasOS Admin Console", "AbhyasOS एडमिन कंसोल")}</div>
              <div style="font-size:11px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${fn.esc(state.portalGoogleAuth.name || state.portalGoogleAuth.email || "Admin")} · ${fn.esc(state.portalGoogleAuth.role || "admin")}</div>
            </div>
          </div>
          <div style="display:flex;gap:6px;flex-shrink:0;">
            <button type="button" class="btn btn-sm" id="btnPortalAdminRefresh" title="${fn.t("Refresh", "रीफ़्रेश")}">↻</button>
          </div>
        </header>
        <div style="display:flex;flex:1;min-height:0;overflow:hidden;flex-direction:column;">
          <nav aria-label="Admin Navigation" class="admin-tabs-strip-top" style="display:flex;gap:6px;overflow-x:auto;padding:8px 16px 8px 12px;border-bottom:1px solid var(--border);background:var(--bg-elevated, var(--surface-subtle, var(--bg)));flex-shrink:0;-webkit-overflow-scrolling:touch;">
            <button type="button" class="btn btn-sm ${state.portalAdminTab === "users" ? "btn-primary" : ""}" id="btnAdminTab_users" style="white-space:nowrap;">👥 ${fn.t("Users", "यूज़र्स")} (${users.length})</button>
            <button type="button" class="btn btn-sm ${state.portalAdminTab === "questions" ? "btn-primary" : ""}" id="btnAdminTab_questions" style="white-space:nowrap;">📚 ${fn.t("Questions", "प्रश्न")}</button>
            <button type="button" class="btn btn-sm ${state.portalAdminTab === "notes" ? "btn-primary" : ""}" id="btnAdminTab_notes" style="white-space:nowrap;">📝 ${fn.t("Chapter Notes", "अध्याय नोट्स")}</button>
            <button type="button" class="btn btn-sm ${state.portalAdminTab === "features" ? "btn-primary" : ""}" id="btnAdminTab_features" style="white-space:nowrap;">🎛️ ${fn.t("Features", "फ़ीचर्स")}</button>
            <button type="button" class="btn btn-sm ${state.portalAdminTab === "leaderboard" ? "btn-primary" : ""}" id="btnAdminTab_leaderboard" style="white-space:nowrap;">🏆 ${fn.t("Leaderboard", "लीडरबोर्ड")}</button>
            <button type="button" class="btn btn-sm ${state.portalAdminTab === "tests" ? "btn-primary" : ""}" id="btnAdminTab_tests" style="white-space:nowrap;">🔴 ${fn.t("Live", "लाइव")}</button>
            <button type="button" class="btn btn-sm ${state.portalAdminTab === "studio" ? "btn-primary" : ""}" id="btnAdminTab_studio" style="white-space:nowrap;">🔥 ${fn.t("Studio", "स्टूडियो")}</button>
            <button type="button" class="btn btn-sm ${state.portalAdminTab === "roles" ? "btn-primary" : ""}" id="btnAdminTab_roles" style="white-space:nowrap;">🎭 ${fn.t("Roles", "रोल्स")}</button>
            <button type="button" class="btn btn-sm ${state.portalAdminTab === "auth" ? "btn-primary" : ""}" id="btnAdminTab_auth" style="white-space:nowrap;">🔐 ${fn.t("Auth & OTP", "Auth & OTP")}</button>
            <button type="button" class="btn btn-sm ${state.portalAdminTab === "updates" ? "btn-primary" : ""}" id="btnAdminTab_updates" style="white-space:nowrap;">🏪 ${fn.t("Updates", "अपडेट्स")}</button>
            <button type="button" class="btn btn-sm ${state.portalAdminTab === "uninstall" ? "btn-primary" : ""}" id="btnAdminTab_uninstall" style="white-space:nowrap;">🔒 ${fn.t("Uninstall", "अनइंस्टॉल")} (${pendingUninstallCount})</button>
            <button type="button" class="btn btn-sm ${state.portalAdminTab === "crashes" ? "btn-primary" : ""}" id="btnAdminTab_crashes" style="white-space:nowrap;">🔔 ${fn.t("Alerts", "अलर्ट")} (${crashes.length})</button>
            <button type="button" class="btn btn-sm ${state.portalAdminTab === "audit" ? "btn-primary" : ""}" id="btnAdminTab_audit" style="white-space:nowrap;">📜 ${fn.t("Audit", "ऑडिट")}</button>
            <button type="button" class="btn btn-sm ${state.portalAdminTab === "deletions" ? "btn-primary" : ""}" id="btnAdminTab_deletions" style="white-space:nowrap;">🗑️ ${fn.t("Deletions", "डिलीशन")}</button>
          </nav>
          <main style="flex:1;min-height:0;overflow-y:auto;padding:14px 14px 40px;">
            <div style="max-width:960px;margin:0 auto;">
              ${state.portalAdminError ? `<div style="margin-bottom:12px;padding:10px 12px;border-radius:10px;background:rgba(220,38,38,0.10);border:1px solid rgba(220,38,38,0.28);color:#dc2626;font-size:12.5px;font-weight:700;">${fn.esc(state.portalAdminError)}</div>` : ""}
              ${tabBody}
            </div>
          </main>
        </div>
      </div>
    `;
    }
    function renderPortalCommunityBannersHtml() {
      const bc = state.portalCommunityState.broadcastNotice;
      const ev = state.portalCommunityState.activeLiveEvent;
      const mods = Array.isArray(state.portalCommunityState.modularTests) ? state.portalCommunityState.modularTests : [];
      let out = "";
      if (bc && bc.is_active && (bc.title || bc.message)) {
        out += `<section class="community-broadcast-banner"><div style="font-size:18px;">📢</div><div style="flex:1;min-width:0;"><div style="font-weight:900;font-size:12.6px;">${fn.esc(bc.title || "Notice")}</div>${bc.message ? `<div style="font-size:11.4px;color:var(--muted);margin-top:2px;">${fn.esc(bc.message)}</div>` : ""}</div></section>`;
      }
      const subsAll = fn.loadSubjectsIndex();
      if (ev && ev.is_active) {
        const rem = fn.formatPortalLiveRemaining(ev.ends_at);
        const evSubId = ev.subject_id || "biology";
        const evSubObj = subsAll.find((s) => s.id === evSubId) || fn.subjectSummaryById(evSubId);
        const evSubLbl = evSubObj ? fn.formatSubjectName(evSubObj) : String(evSubId).toUpperCase();
        const rawEvChs = String(ev.chapters_csv || "").split(",").map((x) => Number(x.trim())).filter((n2) => Number.isFinite(n2) && n2 > 0);
        const evTotChs = rawEvChs.length > 0 ? rawEvChs.length : (evSubObj && evSubObj.chapterSummaries || []).length;
        out += `
        <section class="live-mega-banner">
          <div class="live-mega-head">
            <span class="live-mega-pulse">🔴 ${fn.t("LIVE TEST NOW", "अभी लाइव टेस्ट चालू")}</span>
            <span style="font-size:11px;font-weight:800;">⏱ ${Number(ev.duration_minutes || 60)} min${rem ? ` · ${fn.esc(rem)}` : ""}</span>
          </div>
          <div style="font-size:14px;font-weight:900;">${fn.esc(ev.title || "BSEB Live Test")}</div>
          <div style="font-size:11.2px;color:var(--muted);margin-top:2px;">${fn.esc(evSubLbl)} · ${evTotChs} ${fn.t("Ch", "अध्याय")} · ${fn.t("All-Bihar Live Ranking", "अखिल बिहार लाइव रैंक")}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
            <button type="button" class="btn btn-primary btn-sm" id="btnPortalJoinLiveMega">🚀 ${fn.t("Join Live Test Now", "अभी लाइव टेस्ट शुरू करें")}</button>
            <button type="button" class="btn btn-sm" id="btnPortalMegaOpenSyllabus">📋 ${fn.t("Test Syllabus", "टेस्ट सिलेबस")}</button>
            <button type="button" class="btn btn-sm sb-live-btn" id="btnPortalReopenLivePopup">🔔 ${fn.t("Live Alert", "लाइव अलर्ट")}</button>
            ${state.portalGoogleAuth && state.portalGoogleAuth.isAdmin ? `<button type="button" class="btn btn-sm" id="btnPortalEndLiveMega">⏹ ${fn.t("End", "रोकें")}</button>` : ""}
          </div>
        </section>
      `;
      }
      if (mods.length > 0) {
        out += `
        <section class="modular-tests-strip">
          <div style="font-weight:900;font-size:12.4px;">📅 ${fn.t("Upcoming & Live Subject Tests", "आगामी और लाइव विषय टेस्ट")} (${mods.length})</div>
          <div class="modular-tests-list" style="display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:6px;-webkit-overflow-scrolling:touch;">
            ${mods.map((m) => `
              <div class="modular-test-card" style="flex:0 0 260px;scroll-snap-align:start;">
                <div style="min-width:0;flex:1;">
                  <div style="font-weight:800;font-size:12.4px;">${fn.esc(m.title)}</div>
                  <div style="font-size:10.8px;color:var(--muted);">${fn.esc(String(m.subject_id || "").toUpperCase())} · ${m.question_count || 35} Qs · ${m.duration_minutes || 45} min</div>
                </div>
                <button type="button" class="btn btn-sm btn-primary" data-p-launch-mod="${fn.esc(m.id)}">▶ ${fn.t("Start", "शुरू")}</button>
              </div>
            `).join("")}
          </div>
        </section>
      `;
      }
      return out;
    }
    function renderPortalLiveSyllabusModalHtml() {
      if (!state.portalLiveSyllabusModalOpen) return "";
      const ev = state.portalCommunityState && state.portalCommunityState.activeLiveEvent;
      const isLive = Boolean(ev && ev.is_active);
      const subsAll = fn.loadSubjectsIndex();
      const subId = isLive && ev.subject_id || state.countdownSubjectId || state.boardSubId || "biology";
      const subObj = subsAll.find((s) => s.id === subId) || subsAll[0];
      const subLbl = subObj ? fn.formatSubjectName(subObj) : String(subId).toUpperCase();
      const rawEvChs = isLive && ev.chapters_csv ? String(ev.chapters_csv).split(",").map((x) => Number(x.trim())).filter((n2) => Number.isFinite(n2) && n2 > 0) : [];
      const allChSums = subObj && subObj.chapterSummaries || [];
      const includedSet = new Set(rawEvChs.length > 0 ? rawEvChs : allChSums.map((c) => c.id));
      const chDoneMap = fn.loadCompletedChaptersMap();
      const includedCount = includedSet.size;
      const doneCount = Array.from(includedSet).filter((cid) => chDoneMap[`${subId}:${cid}`]).length;
      const readyPct = includedCount > 0 ? Math.round(doneCount / includedCount * 100) : 0;
      const is100 = subId === "mathematics" || subId === "hindi" || subId === "english" || fn.isUrduSubjectPortal(subId);
      const pat = String(isLive && ev.pattern || (is100 ? "100m" : "70m")).toLowerCase();
      const patMatch = pat.match(/^custom_(\d+)$/);
      const qCount = patMatch ? Number(patMatch[1]) : pat === "100m" ? 100 : pat === "chapter_sprint" ? 25 : 70;
      const durMin = Number(isLive && ev.duration_minutes || 195);
      const testTitle = isLive && ev.title ? ev.title : `${subLbl} · ${fn.t("AbhyasOS Live Mock Test", "AbhyasOS लाइव मॉक टेस्ट")}`;
      const units = (subObj && subObj.units || []).filter((u) => (u.chapterIds || []).some((cid) => includedSet.has(cid)));
      const chById = new Map(allChSums.map((c) => [c.id, c]));
      return `
      <div class="onboarding-backdrop" id="portalLiveSyllabusBackdrop">
        <div class="onboarding-modal live-syl-modal-card">
          <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-bottom:10px;">
            <div>
              <div style="font-size:10.8px;font-weight:900;color:#dc2626;letter-spacing:0.35px;">📋 ${fn.t("TEST SYLLABUS", "टेस्ट सिलेबस")}</div>
              <div style="font-size:15.5px;font-weight:900;color:var(--ink);margin-top:2px;">${fn.esc(testTitle)}</div>
            </div>
            <button type="button" class="btn btn-sm" id="btnClosePortalLiveSyl">✕</button>
          </div>
          <div class="live-syl-summary-grid">
            <div class="live-syl-stat"><span>${fn.t("Questions", "प्रश्न")}</span><strong>${qCount} MCQs</strong></div>
            <div class="live-syl-stat"><span>${fn.t("Duration", "समय")}</span><strong>${durMin} ${fn.t("min", "मिनट")}</strong></div>
            <div class="live-syl-stat"><span>${fn.t("Chapters", "अध्याय")}</span><strong>${includedCount} ${fn.t("Ch", "अध्याय")}</strong></div>
            <div class="live-syl-stat"><span>${fn.t("Prepared", "तैयारी")}</span><strong>${doneCount}/${includedCount} (${readyPct}%)</strong></div>
          </div>
          <div class="live-syl-units-scroll">
            ${units.length > 0 ? units.map((u) => {
        const uChs = (u.chapterIds || []).filter((cid) => includedSet.has(cid));
        const uDone = uChs.filter((cid) => chDoneMap[`${subId}:${cid}`]).length;
        const uLbl = fn.useEnglishFor(subId) && u.titleEnglish ? u.titleEnglish : u.titleHindi;
        return `
                    <div class="live-syl-unit-block">
                      <div class="live-syl-unit-head">
                        <span><strong>${fn.esc(u.roman)}:</strong> ${fn.esc(uLbl)}</span>
                        <span class="live-syl-unit-cnt">${uDone}/${uChs.length} ✓</span>
                      </div>
                      <div class="live-syl-ch-list">
                        ${uChs.map((cid) => {
          const c = chById.get(cid);
          const cTitle = c ? fn.useEnglishFor(subId) && c.titleEnglish ? c.titleEnglish : c.titleHindi : "Chapter " + cid;
          const done = chDoneMap[`${subId}:${cid}`];
          return `
                            <div class="live-syl-ch-row">
                              <span class="live-syl-ch-name">${done ? "✅" : "▫️"} <strong>Ch ${cid}.</strong> ${fn.esc(cTitle)}</span>
                              <button type="button" class="btn btn-sm live-syl-ch-read" data-p-live-syl-read-sub="${fn.esc(subId)}" data-p-live-syl-read-ch="${cid}">📖 ${fn.t("Read", "पढ़ें")}</button>
                            </div>
                          `;
        }).join("")}
                      </div>
                    </div>
                  `;
      }).join("") : allChSums.filter((c) => includedSet.has(c.id)).map((c) => {
        const cTitle = fn.useEnglishFor(subId) && c.titleEnglish ? c.titleEnglish : c.titleHindi;
        const done = chDoneMap[`${subId}:${c.id}`];
        return `
                    <div class="live-syl-ch-row">
                      <span class="live-syl-ch-name">${done ? "✅" : "▫️"} <strong>Ch ${c.id}.</strong> ${fn.esc(cTitle)}</span>
                      <button type="button" class="btn btn-sm live-syl-ch-read" data-p-live-syl-read-sub="${fn.esc(subId)}" data-p-live-syl-read-ch="${c.id}">📖 ${fn.t("Read", "पढ़ें")}</button>
                    </div>
                  `;
      }).join("")}
          </div>
          <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:12px;">
            <button type="button" class="btn btn-sm" id="btnCancelPortalLiveSyl">${fn.t("Close", "बंद करें")}</button>
            <button type="button" class="btn btn-primary btn-sm" id="btnStartPortalLiveFromSyl">🚀 ${isLive ? fn.t("Join Live Test Now", "अभी लाइव टेस्ट शुरू करें") : fn.t("Start Live Test", "लाइव टेस्ट शुरू करें")}</button>
          </div>
        </div>
      </div>
    `;
    }
    function renderPortalXpBreakdownModalHtml() {
      if (!state.portalXpModalOpen) return "";
      const xp = fn.computePortalStudyXp();
      const hist = state.analytics && Array.isArray(state.analytics.history) ? state.analytics.history : [];
      const quickRevQs = Object.values(state.quickRev && state.quickRev.topicStats || {}).reduce((acc, item) => acc + (item.total || 0), 0);
      const testQs = hist.reduce((acc, h) => acc + (h.questionsAttempted || 0), 0);
      const cardsCount = Object.keys(state.quickRev && state.quickRev.cardMastery || {}).length;
      const pctTotal = Math.min(100, Math.round(xp.totalXp / Math.max(1, xp.maxXp) * 100));
      const rows = [
        {
          ico: "📝",
          title: fn.t("Mock & Board Tests", "मॉक व बोर्ड टेस्ट"),
          sub: `${hist.length} ${fn.t("Tests", "टेस्ट")} · ${xp.avgScorePct}% ${fn.t("Avg Accuracy", "औसत सटीकता")}`,
          formula: fn.t("35 XP/test + 1.5×accuracy", "35 XP/टेस्ट + 1.5×सटीकता"),
          earned: xp.testsXp,
          cap: 450
        },
        {
          ico: "⚡",
          title: fn.t("Practice Qs & Flashcards", "अभ्यास प्रश्न व फ़्लैशकार्ड"),
          sub: `${quickRevQs} ${fn.t("QuickRev", "क्विक-रिवीज़न")} · ${testQs} ${fn.t("Test Qs", "टेस्ट प्रश्न")} · ${cardsCount} ${fn.t("Cards", "कार्ड")}`,
          formula: fn.t("3 XP per solved item", "प्रति प्रश्न/कार्ड 3 XP"),
          earned: xp.practiceXp,
          cap: 350
        },
        {
          ico: "⏱",
          title: fn.t("Reading & Focus Timer", "अध्ययन व फ़ोकस समय"),
          sub: `${xp.focusMinutes} ${fn.t("min focused study logged", "मिनट फ़ोकस अध्ययन")}`,
          formula: fn.t("1.5 XP per minute", "1.5 XP प्रति मिनट"),
          earned: xp.focusXp,
          cap: 250
        },
        {
          ico: "📖",
          title: fn.t("Completed Chapters", "पूर्ण किए गए अध्याय"),
          sub: `${xp.completedChapters} ${fn.t("chapters marked complete", "अध्याय पूर्ण चिह्नित")}`,
          formula: fn.t("12 XP per chapter", "12 XP प्रति अध्याय"),
          earned: xp.chaptersXp,
          cap: 200
        },
        {
          ico: "🔥",
          title: fn.t("Daily Study Streak", "लगातार अध्ययन स्ट्रीक"),
          sub: fn.t(`${xp.streakDays}-day continuous streak`, `${xp.streakDays} दिन की सक्रिय स्ट्रीक`),
          formula: fn.t("10 XP per streak day", "10 XP प्रति दिन"),
          earned: xp.streakXp,
          cap: 150
        }
      ];
      return `
      <div class="onboarding-backdrop" id="portalXpBackdrop">
        <div class="onboarding-modal" style="max-width:480px;max-height:86vh;overflow-y:auto;">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
            <div style="font-size:15.5px;font-weight:900;">⭐ ${fn.t("Study XP Breakdown", "स्टडी XP पॉइंट्स विवरण")}</div>
            <button type="button" class="btn btn-sm" id="btnClosePortalXp">✕</button>
          </div>
          <div class="xp-total-summary-card">
            <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:6px;">
              <span style="font-size:11.6px;font-weight:800;color:var(--muted);">${fn.t("TOTAL STUDY XP EARNED", "कुल अर्जित स्टडी XP")}</span>
              <span style="font-size:19px;font-weight:900;color:var(--brand);font-variant-numeric:tabular-nums;">⭐ ${xp.totalXp} <span style="font-size:11.5px;color:var(--muted);font-weight:700;">/ ${xp.maxXp} XP</span></span>
            </div>
            <div class="bar-track" style="margin:0;"><div class="bar-fill ${pctTotal >= 70 ? "high" : "mid"}" style="width:${pctTotal}%;"></div></div>
          </div>
          <div class="xp-source-list">
            ${rows.map((r2) => {
        const rPct = Math.min(100, Math.round(r2.earned / Math.max(1, r2.cap) * 100));
        return `
                <div class="xp-source-row">
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                    <div style="min-width:0;flex:1;">
                      <div style="font-size:12.6px;font-weight:900;color:var(--ink);">${r2.ico} ${fn.esc(r2.title)}</div>
                      <div style="font-size:11px;color:var(--muted);margin-top:1px;">${fn.esc(r2.sub)}</div>
                      <div style="font-size:10.4px;color:var(--brand);font-weight:700;margin-top:2px;">${fn.esc(r2.formula)}</div>
                    </div>
                    <div style="text-align:right;flex-shrink:0;">
                      <span class="xp-source-val">+${r2.earned} XP</span>
                      <div style="font-size:10.4px;color:var(--muted);font-variant-numeric:tabular-nums;">/ ${r2.cap}</div>
                    </div>
                  </div>
                  <div class="bar-track" style="margin:6px 0 0;height:5px;"><div class="bar-fill ${rPct >= 70 ? "high" : "mid"}" style="width:${rPct}%;"></div></div>
                </div>
              `;
      }).join("")}
          </div>
          <div style="display:flex;justify-content:space-between;gap:8px;margin-top:12px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm" id="btnPortalXpSyncNow">🔄 ${fn.t("Sync XP", "XP सिंक करें")}</button>
            <button type="button" class="btn btn-primary btn-sm" id="btnPortalXpOpenLeaderboard">🏆 ${fn.t("View Leaderboard", "लीडरबोर्ड देखें")}</button>
          </div>
        </div>
      </div>
    `;
    }
    function renderPortalLeaderboardModalHtml() {
      if (!state.portalLeaderboardOpen || !fn.isPortalFeatureActive("leaderboard")) return "";
      const lbCfg = state.portalLeaderboardConfig || {};
      const data = state.portalLeaderboardData || {};
      const maxN = Math.max(5, Math.min(50, Number(lbCfg.maxEntries) || 25));
      const entries = (Array.isArray(data.entries) ? data.entries : []).slice(0, maxN);
      const myEntry = data.myEntry;
      const sc = state.portalLeaderboardScope;
      const myXp = fn.computePortalStudyXp();
      const isSignedIn = Boolean(state.portalGoogleAuth && state.portalGoogleAuth.signedIn);
      return `
      <div class="onboarding-backdrop" id="portalLbBackdrop" style="z-index:1750;">
        <div class="onboarding-modal" style="max-width:540px;max-height:86vh;display:flex;flex-direction:column;">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
            <div style="font-size:15.5px;font-weight:900;">🏆 ${fn.t("AbhyasOS Topper Leaderboard", "AbhyasOS टॉपर लीडरबोर्ड")}</div>
            <button type="button" class="btn btn-sm" id="btnClosePortalLb">✕</button>
          </div>
          ${lbCfg.enabled === false ? `<div style="padding:20px;text-align:center;color:var(--muted);font-size:12.5px;">${fn.t("Leaderboard is currently hidden by the Administrator.", "लीडरबोर्ड अभी एडमिन द्वारा छिपाया गया है।")}</div>` : !isSignedIn && lbCfg.allowGuestView === false ? `<div style="padding:20px;text-align:center;color:var(--muted);font-size:12.5px;">${fn.t("Sign in to view the Leaderboard.", "लीडरबोर्ड देखने के लिए साइन इन करें।")}</div>` : `
          ${lbCfg.headline ? `<div style="font-size:11.5px;font-weight:700;color:var(--muted);margin-bottom:6px;">${fn.esc(lbCfg.headline)}</div>` : ""}
          <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
            <div style="display:flex;gap:5px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm ${sc === "all" ? "btn-primary" : ""}" data-p-lb-scope="all">${fn.t("All-Bihar XP", "संपूर्ण बिहार XP")}</button>
              <button type="button" class="btn btn-sm ${sc === "weekly" ? "btn-primary" : ""}" data-p-lb-scope="weekly">${fn.t("Weekly XP", "साप्ताहिक XP")}</button>
              <button type="button" class="btn btn-sm ${sc === "mega" ? "btn-primary" : ""}" data-p-lb-scope="mega">${fn.t("Mega Test", "मेगा टेस्ट")}</button>
            </div>
            <div style="display:flex;gap:5px;align-items:center;">
              <select id="selectPortalLbDistrict" style="min-height:30px;padding:3px 6px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:11.5px;font-weight:700;">
                <option value="all" ${state.portalLeaderboardDistrict === "all" ? "selected" : ""}>${fn.t("All 38 Districts", "सभी 38 जिले")}</option>
                ${fn.BIHAR_DISTRICTS_PORTAL.map((d) => `<option value="${fn.esc(d)}" ${state.portalLeaderboardDistrict === d ? "selected" : ""}>${fn.esc(d)}</option>`).join("")}
              </select>
              <button type="button" class="btn btn-sm" id="btnPortalSyncXp" title="${fn.t("Sync your Study XP now", "अपना Study XP अभी सिंक करें")}">⭐ ${myXp.totalXp}</button>
              <button type="button" class="btn btn-sm" id="btnRefreshPortalLb">🔄</button>
            </div>
          </div>
          <div style="display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap;font-size:11px;color:var(--muted);margin-bottom:6px;">
            <span>${data.source === "firebase_live" ? "🔥 Live Firebase" : "🟡 Local Offline Cache"} · ${sc === "mega" ? fn.t("Ranked by Mega Test Score", "मेगा टेस्ट स्कोर आधारित रैंक") : fn.t("Tests + Practice + Reading/Focus + Chapters + Streak", "टेस्ट + अभ्यास + पढ़ाई समय + अध्याय + स्ट्रीक")}</span>
            ${data.pendingQueueCount > 0 ? `<span>⏳ ${data.pendingQueueCount} queued</span>` : ""}
          </div>
          <div style="flex:1;overflow-y:auto;min-height:160px;max-height:44vh;">
            ${state.portalLeaderboardLoading ? `<div style="padding:20px;text-align:center;color:var(--muted);">⏳ ${fn.t("Loading rankings...", "रैंक लोड हो रही है...")}</div>` : entries.length === 0 ? `<div style="padding:20px;text-align:center;color:var(--muted);font-size:12px;">${fn.t("No scores recorded yet. Study, practice, or tap ⭐ Sync XP to claim Rank #1!", "अभी कोई स्कोर दर्ज नहीं है। अभ्यास करें या ⭐ दबाकर रैंक #1 पाएँ!")}</div>` : entries.map((row) => {
        const medal = row.rank === 1 ? "🥇" : row.rank === 2 ? "🥈" : row.rank === 3 ? "🥉" : `#${row.rank}`;
        const xpTag = fn.parsePortalStudyXpTag(row.mode_tag);
        const isXpRow = sc !== "mega";
        const scoreLabel = isXpRow ? `${Math.round(row.composite_xp != null ? row.composite_xp : row.score || 0)} XP` : `${fn.formatHalfMarkPortal(row.score)}/${Math.round(row.max_marks || 70)}`;
        return `<div class="lb-row ${row.isMe ? "me" : ""}">${lbCfg.showRank !== false ? `<div style="width:32px;text-align:center;font-weight:900;">${medal}</div>` : ""}<div style="flex:1;min-width:0;"><div style="font-weight:800;font-size:12.4px;">${fn.esc(row.student_name)} ${row.isMe ? `<span style="font-size:9.5px;padding:1px 5px;border-radius:4px;background:var(--brand);color:var(--brand-ink,#fff);">${fn.t("YOU", "आप")}</span>` : ""}</div>${lbCfg.showLocation !== false ? `<div style="font-size:10.6px;color:var(--muted);">${fn.esc(row.district)} · ${fn.esc(String(row.subject_id || "").toUpperCase())}</div>` : ""}${isXpRow && xpTag.isXp ? `<div class="lb-xp-breakdown"><span>⚡ ${xpTag.questions} Qs</span><span>⏱ ${xpTag.focusMinutes}m</span><span>📖 ${xpTag.chapters} Ch</span>${lbCfg.showStreak !== false ? `<span>🔥 ${xpTag.streak}d</span>` : ""}</div>` : ""}</div>${lbCfg.showScore !== false ? `<div style="text-align:right;"><div style="font-weight:900;font-size:12.5px;">${scoreLabel}</div><div style="font-size:10.5px;color:var(--ok-ink,var(--ok));font-weight:700;">${row.accuracy_pct || 0}% ${fn.t("acc", "सटीकता")}</div></div>` : ""}</div>`;
      }).join("")}
          </div>
          <div class="lb-pinned-me">
            <div style="font-size:10.5px;font-weight:800;opacity:0.85;">${isSignedIn ? `${fn.t("YOUR PINNED RANK", "आपकी पिन की गई रैंक")} · ${myXp.totalXp} XP (${myXp.practiceQuestions} Qs · ${myXp.focusMinutes}m · ${myXp.completedChapters} Ch)` : fn.t("GUEST PREVIEW · SIGN IN TO SYNC YOUR RANK", "गेस्ट प्रीव्यू · अपनी रैंक सिंक करने के लिए साइन इन करें")}</div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:4px;flex-wrap:wrap;">
              <div><strong>${isSignedIn ? data.myRank > 0 ? `#${data.myRank}` : "Unranked" : fn.t("Guest", "अतिथि")}</strong> · ${fn.esc(data.myName || "Student")} (${fn.esc(data.myDistrict || "Patna")})</div>
              <div style="display:flex;align-items:center;gap:8px;">
                <span style="font-weight:900;">${myEntry && isSignedIn ? sc !== "mega" ? `${Math.round(myEntry.composite_xp != null ? myEntry.composite_xp : myEntry.score || 0)} XP · ${myEntry.accuracy_pct || 0}%` : `${fn.formatHalfMarkPortal(myEntry.score)}/${Math.round(myEntry.max_marks || 70)} · ${myEntry.accuracy_pct || 0}%` : `${myXp.totalXp} XP`}</span>
                ${!isSignedIn ? `<button type="button" class="btn btn-primary btn-sm" id="btnPortalLbSignInNow">${fn.t("Sign In", "साइन इन")}</button>` : ""}
              </div>
            </div>
          </div>
          `}
        </div>
      </div>
    `;
    }
    function renderPortalCourseChangerModalHtml() {
      if (!state.portalCourseChangerOpen) return "";
      const scope = fn.getPortalActiveProfileScope();
      return `
      <div class="onboarding-backdrop" id="portalCourseChangerBackdrop" style="z-index:1760;">
        <div class="onboarding-modal" style="max-width:680px;max-height:88vh;overflow-y:auto;">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
            <div style="font-size:15.5px;font-weight:900;">🎯 ${fn.t("Switch Course & Class", "कोर्स व कक्षा बदलें")}</div>
            <button type="button" class="btn btn-sm" id="btnClosePortalCourseChanger">✕</button>
          </div>
          ${_sharedRenderCourseProfileChangerHtml ? _sharedRenderCourseProfileChangerHtml({
        isEn: state.studyMedium === "en",
        activeClassLevel: scope.classLevel,
        activeBoard: scope.board,
        activeTrackId: scope.targetTrackId,
        activeStream: state.portalOnboardingDraft && state.portalOnboardingDraft.stream ? state.portalOnboardingDraft.stream : "pcmb",
        showAllCourses: state.portalCourseChangerShowAll
      }) : ""}
        </div>
      </div>
    `;
    }
    function renderPortalInfoPagesModalHtml() {
      if (!state.portalInfoPagesOpen) return "";
      return `
      <div class="onboarding-backdrop" id="portalInfoPagesBackdrop" style="z-index:1780;">
        <div class="onboarding-modal" style="max-width:600px;max-height:86vh;overflow-y:auto;">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
            <div>
              <div style="font-size:15.5px;font-weight:900;">🛡️ ${fn.t("Policies, Rules & About", "नीतियाँ, नियम व परिचय")}</div>
              <div style="font-size:11.5px;color:var(--muted);">${fn.t("AbhyasOS Offline-First Student Guidelines", "AbhyasOS छात्र मार्गदर्शिका व नियम")}</div>
            </div>
            <button type="button" class="btn btn-sm portal-info-close" id="btnClosePortalInfoPages" aria-label="${fn.t("Close", "बंद करें")}">✕</button>
          </div>
          ${_sharedRenderInfoPagesModalHtml ? _sharedRenderInfoPagesModalHtml(state.portalInfoPageActive, state.studyMedium === "en") : ""}
        </div>
      </div>
    `;
    }
    const api = {
      getAdminQuestionsList,
      renderPortalAdminModalHtml,
      renderPortalCommunityBannersHtml,
      renderPortalLiveSyllabusModalHtml,
      renderPortalXpBreakdownModalHtml,
      renderPortalLeaderboardModalHtml,
      renderPortalCourseChangerModalHtml,
      renderPortalInfoPagesModalHtml
    };
    ctx.registerFn(api);
    return api;
  }
