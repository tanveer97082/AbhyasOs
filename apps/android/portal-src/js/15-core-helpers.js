  function createCoreHelpers(ctx) {
    const { shared, state } = ctx;
    const {
      subjectBoardOf11: _sharedSubjectBoardOf11,
      isUrduSubjectId: _sharedIsUrduSubjectId,
      subjectClassLevelOf: _sharedSubjectClassLevelOf,
      isSubjectEnabledForScope: _sharedIsSubjectEnabledForScope,
      CLASS11_BSEB_IDS: _SHARED_CLASS11_BSEB_IDS,
      CLASS11_CBSE_IDS: _SHARED_CLASS11_CBSE_IDS,
      LEGACY_CLASS11_IDS: _SHARED_LEGACY_CLASS11_IDS,
      getExamTimetableForSession: _sharedGetExamTimetableForSession,
      evaluateBsebChoiceRule: _sharedEvaluateBsebChoiceRule,
      scheduleSpacedCard: _sharedScheduleSpacedCard,
      isSpacedCardDue: _sharedIsSpacedCardDue,
      getLocalDateKey: _sharedGetLocalDateKey,
      CURATED_NCERT_DIAGRAMS: _SHARED_CURATED_NCERT_DIAGRAMS,
      getDiagramPartNote: _sharedGetDiagramPartNote,
      sanitizeHtmlAllowlist: _sharedSanitizeHtmlAllowlist,
      buildInteractiveDiagramSvg: _sharedBuildInteractiveDiagramSvg,
      buildLastHourSubjectDigest: _sharedBuildLastHourSubjectDigest,
      computeExamCountdown: _sharedComputeExamCountdown,
      autoGradeSubjectiveAnswer: _sharedAutoGradeSubjectiveAnswer,
      escAttr: _sharedEscAttr
    } = shared;
    const ACTIVE_STUDY_DATES_KEY = "bseb_active_study_dates_v1";
    const CURATED_DIAGRAMS_PORTAL = _SHARED_CURATED_NCERT_DIAGRAMS.slice();
    function setPortalAppHtml(nextHtml) {
      const root = document.getElementById("app");
      if (!root) return;
      const skipScroll = Boolean(window.__portalSkipScrollRestoreOnce);
      window.__portalSkipScrollRestoreOnce = false;
      const winX = window.scrollX || window.pageXOffset || 0;
      const winY = window.scrollY || document.documentElement.scrollTop || window.pageYOffset || 0;
      const savedScrolls = [];
      if (!skipScroll) {
        try {
          root.querySelectorAll("*").forEach(function(el, idx) {
            if (!el || (el.scrollTop === 0 && el.scrollLeft === 0)) return;
            const key = el.id ? "#" + el.id : el.getAttribute("data-scroll-key") ? "[data-scroll-key='" + el.getAttribute("data-scroll-key") + "']" : "";
            if (key) {
              savedScrolls.push({ key: key, top: el.scrollTop, left: el.scrollLeft });
            } else if (el.className && typeof el.className === "string") {
              savedScrolls.push({ cls: el.className, idx: idx, top: el.scrollTop, left: el.scrollLeft });
            }
          });
        } catch (_e) {
        }
      }
      let focusState = null;
      try {
        const ae = document.activeElement;
        if (ae && root.contains(ae) && ae.id && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA")) {
          focusState = {
            id: ae.id,
            start: typeof ae.selectionStart === "number" ? ae.selectionStart : null,
            end: typeof ae.selectionEnd === "number" ? ae.selectionEnd : null
          };
        }
      } catch (_e) {
      }
      root.innerHTML = nextHtml;
      if (!skipScroll) {
        const restoreScrolls = function() {
          try {
            if (winY > 0 || winX > 0) window.scrollTo(winX, winY);
            savedScrolls.forEach(function(s) {
              let target = null;
              if (s.key) {
                target = root.querySelector(s.key);
              } else if (s.cls) {
                const all = root.querySelectorAll("*");
                const cand = all[s.idx];
                if (cand && cand.className === s.cls) target = cand;
              }
              if (target) {
                target.scrollTop = s.top;
                target.scrollLeft = s.left;
              }
            });
          } catch (_e) {
          }
        };
        restoreScrolls();
        if (typeof window.requestAnimationFrame === "function") {
          window.requestAnimationFrame(restoreScrolls);
        }
      }
      if (focusState && focusState.id) {
        try {
          const nextEl = document.getElementById(focusState.id);
          if (nextEl && document.activeElement !== nextEl) {
            nextEl.focus({ preventScroll: true });
            if (focusState.start != null && typeof nextEl.setSelectionRange === "function") {
              nextEl.setSelectionRange(focusState.start, focusState.end != null ? focusState.end : focusState.start);
            }
          }
        } catch (_e) {
        }
      }
    }
    const pendingBridgePromises = /* @__PURE__ */ new Map();
    let bridgePromiseSeq = 0;
    window.__resolveBridgePromise = function(callbackId, payloadOrOk, maybePayload) {
      const key = String(callbackId || "");
      const entry = pendingBridgePromises.get(key);
      if (!entry) return;
      pendingBridgePromises.delete(key);
      clearTimeout(entry.timer);
      const resolvedPayload = arguments.length >= 3 ? maybePayload : payloadOrOk;
      entry.resolve(resolvedPayload);
    };
    function callPortalBridgeAsync(invokeFn, fallbackValue, timeoutMs = 15e3) {
      return new Promise((resolve) => {
        const cbId = "bp_" + ++bridgePromiseSeq + "_" + Date.now();
        const timer = setTimeout(() => {
          pendingBridgePromises.delete(cbId);
          resolve(fallbackValue);
        }, timeoutMs);
        pendingBridgePromises.set(cbId, { resolve, timer });
        try {
          invokeFn(cbId);
        } catch (_e) {
          pendingBridgePromises.delete(cbId);
          clearTimeout(timer);
          resolve(fallbackValue);
        }
      });
    }
    function baseSubjectIdPortal(subjectId) {
      var m = String(subjectId || "").match(/^(physics|chemistry|mathematics|biology|english|hindi|urdu|socialscience|sanskrit|history|politicalscience|economics)(10|[6-9]|(cb|bseb)?1[12])$/);
      return m ? m[1] : subjectId;
    }
    function portalClassSuffix(classLevel, board11) {
      var lvl = String(classLevel || "").replace(/th$/, "");
      if (lvl === "6" || lvl === "7" || lvl === "8" || lvl === "9") return lvl;
      if (lvl === "10") return "10";
      if (lvl === "11") return board11 === "BSEB" ? "bseb11" : "cb11";
      if (lvl === "12") return board11 === "BSEB" ? "" : "cb12";
      return "";
    }
    function portalBoardOf11(subjectId) {
      return _sharedSubjectBoardOf11(subjectId);
    }
    function activePortalBoard11() {
      const enabledSubjectsSet = state.enabledSubjectsSet;
      if (enabledSubjectsSet && enabledSubjectsSet.size > 0) {
        var bseb = 0, cbse = 0;
        enabledSubjectsSet.forEach(function(id) {
          if (_SHARED_CLASS11_BSEB_IDS.indexOf(id) >= 0) bseb++;
          else if (_SHARED_CLASS11_CBSE_IDS.indexOf(id) >= 0 || _SHARED_LEGACY_CLASS11_IDS.indexOf(id) >= 0) cbse++;
        });
        return bseb > cbse ? "BSEB" : "CBSE";
      }
      return "CBSE";
    }
    function isUrduSubjectPortal(subjectId) {
      return _sharedIsUrduSubjectId(subjectId);
    }
    function portalClassLevelOf(subjectId) {
      return _sharedSubjectClassLevelOf(subjectId);
    }
    function activePortalClassLevel() {
      const enabledSubjectsSet = state.enabledSubjectsSet;
      if (enabledSubjectsSet && enabledSubjectsSet.size > 0) {
        const counts = {};
        enabledSubjectsSet.forEach(function(id) {
          const lvl = portalClassLevelOf(id);
          counts[lvl] = (counts[lvl] || 0) + 1;
        });
        let best = "12", bestN = counts["12"] || 0;
        ["11", "10", "9", "8", "7", "6"].forEach(function(lvl) {
          if ((counts[lvl] || 0) > bestN) {
            best = lvl;
            bestN = counts[lvl];
          }
        });
        return best;
      }
      return "12";
    }
    function activePortalBoard12() {
      const enabledSubjectsSet = state.enabledSubjectsSet;
      if (enabledSubjectsSet && enabledSubjectsSet.size > 0) {
        // Only board-marked ids vote: cb12 ids vs unsuffixed BSEB-12 core
        // ids. Board-neutral humanities ids (history12 etc.) must not
        // outvote cb12 subjects in Arts/Commerce profiles.
        var BSEB12_CORE = ["physics", "chemistry", "mathematics", "biology", "english", "hindi", "urdu"];
        var cb = 0, other = 0;
        enabledSubjectsSet.forEach(function(id) {
          if (/cb12$/.test(id)) cb++;
          else if (BSEB12_CORE.indexOf(id) >= 0) other++;
        });
        return cb > 0 && cb >= other ? "CBSE" : "BSEB";
      }
      return "BSEB";
    }
    function isSubjectEnabled(subjectId) {
      const enabledSubjectsSet = state.enabledSubjectsSet;
      return _sharedIsSubjectEnabledForScope(subjectId, {
        classLevel: activePortalClassLevel(),
        board11: activePortalBoard11(),
        board12: activePortalBoard12(),
        enabledSubjects: enabledSubjectsSet ? Array.from(enabledSubjectsSet) : null,
        activeLanguageSubject: state.activeLanguageSubject
      });
    }
    function t(en, _hi) {
      // App UI chrome stays strictly in English; subject content still follows studyMedium.
      return en;
    }
    function supportsMediumToggle(subjectId) {
      const base = baseSubjectIdPortal(subjectId);
      return base === "biology" || base === "physics" || base === "chemistry" || base === "mathematics";
    }
    function useEnglishFor(subjectId) {
      return state.studyMedium === "en" && supportsMediumToggle(subjectId);
    }
    function formatSubjectName(s) {
      if (!s) return "";
      if (isUrduSubjectPortal(s.id)) return state.studyMedium === "en" ? "Urdu" : "उर्दू";
      if (state.studyMedium === "en") return `${s.nameEnglish} (${s.nameHindi})`;
      return `${s.nameHindi} (${s.nameEnglish})`;
    }
    function subjectShortLabel(s) {
      if (!s) return "";
      if (isUrduSubjectPortal(s.id)) return state.studyMedium === "en" ? "Urdu" : "उर्दू";
      return state.studyMedium === "en" ? s.nameEnglish : s.nameHindi;
    }
    function getPortalCountdownSlots(year) {
      const lvlNow = activePortalClassLevel();
      // Board for countdown slots: Class 11/12 from enabled-subject board
      // markers; Class <=10 ids carry no board suffix, so use the saved
      // onboarding profile (wizard/course-changer) first, then the draft.
      let boardNow = "BSEB";
      if (lvlNow === "12") boardNow = activePortalBoard12();
      else if (lvlNow === "11") boardNow = activePortalBoard11();
      else {
        try {
          const prof = JSON.parse(localStorage.getItem("bseb_onboarding_profile_v1") || "{}");
          const profBoard = prof && prof.board ? String(prof.board) : "";
          const draftBoard = state.portalOnboardingDraft && state.portalOnboardingDraft.board ? String(state.portalOnboardingDraft.board) : "";
          boardNow = (profBoard || draftBoard).toUpperCase() === "CBSE" ? "CBSE" : "BSEB";
        } catch (_e) {}
      }
      // CBSE Class 10/12: exact official 2027 routine only (CBSE Date Sheet
      // X-XII/2026-27 dated 06.11.2026, exams from 16 Feb 2027 at 10:30 AM).
      // No other year's dates are shown until announced. The BSEB template
      // below must NOT be used for CBSE profiles.
      if ((lvlNow === "10" || lvlNow === "12") && boardNow === "CBSE") {
        if (Number(year) !== 2027) return [];
        /* CBSE Date Sheet X-XII/2026-27 dated 06.11.2026 — exams from
           16 Feb 2027 at 10:30 AM. Sources: cbse.gov.in official PDF.
           Only 2027 dates are shown; other years return []. */
        const monHi = { 2: "फरवरी", 3: "मार्च", 4: "अप्रैल" };
        const monEn = { 2: "Feb", 3: "Mar", 4: "Apr" };
        const slot = (sid, hi, en, m, d) => ({
          year: 2027, subjectId: sid, labelHi: hi, labelEn: en,
          examIso: `2027-${String(m).padStart(2,"0")}-${String(d).padStart(2,"0")}T10:30:00+05:30`,
          dateHi: `${d} ${monHi[m]} 2027 · 10:30 AM`,
          dateEn: `${monEn[m]} ${d}, 2027 · 10:30 AM`
        });
        const exactCb = lvlNow === "10" ? [
          /* Class 10 — confirmed from official date sheet */
          slot("mathematics10", "गणित", "Mathematics", 2, 17),
          slot("hindi10", "हिंदी", "Hindi", 3, 3),
          slot("socialscience10", "सामाजिक विज्ञान", "Social Science", 3, 8),
          slot("sanskrit10", "संस्कृत", "Sanskrit", 3, 1),
          slot("urdu10", "उर्दू", "Urdu", 3, 4),
          slot("english10", "अंग्रेज़ी", "English", 3, 10),
          slot("science10", "विज्ञान", "Science", 2, 22)
        ] : [
          /* Class 12 — confirmed from official date sheet */
          slot("physicscb12", "भौतिकी", "Physics", 2, 16),
          slot("accountancycb12", "लेखा शास्त्र", "Accountancy", 2, 23),
          slot("geography12", "भूगोल", "Geography", 2, 25),
          slot("chemistrycb12", "रसायन विज्ञान", "Chemistry", 2, 27),
          slot("urducb12", "उर्दू", "Urdu", 3, 1),
          slot("psychology12", "मनोविज्ञान", "Psychology", 3, 2),
          slot("englishcb12", "अंग्रेज़ी", "English", 3, 5),
          slot("mathematicscb12", "गणित", "Mathematics", 3, 9),
          slot("hindicb12", "हिंदी", "Hindi", 3, 13),
          slot("economicscb12", "अर्थशास्त्र", "Economics", 3, 16),
          slot("politicalsciencecb12", "राजनीति विज्ञान", "Political Science", 3, 19),
          slot("biologycb12", "जीव विज्ञान", "Biology", 3, 24),
          slot("historycb12", "इतिहास", "History", 3, 27),
          slot("geographycb12", "भूगोल", "Geography", 3, 25),
          slot("psychologycb12", "मनोविज्ञान", "Psychology", 3, 2),
          slot("sociologycb12", "समाजशास्त्र", "Sociology", 3, 30),
          slot("businessstudiescb12", "व्यवसाय अध्ययन", "Business Studies", 4, 1)
        ];
        return exactCb;
      }
      // Class 10 (BSEB Matric): exact official 2027 routine only — no other
      // year's dates are shown until announced. Sources: BSEB Annual
      // Secondary Exam 2027 timetable (Feb 17-26, both shifts same subject):
      // Feb 17 Mother Tongue, Feb 18 Mathematics, Feb 19 Second Indian
      // Language, Feb 22 Social Science, Feb 23 Science (Phy+Chem+Bio),
      // Feb 24 English. In-app mapping: hindi10 = Mother Tongue (17),
      // sanskrit10/urdu10 = Second Indian Language (19).
      if (lvlNow === "10") {
        if (Number(year) !== 2027) return [];
        const exact10 = [
          ["hindi10", "हिंदी", "Hindi", 17],
          ["mathematics10", "गणित", "Mathematics", 18],
          ["sanskrit10", "संस्कृत", "Sanskrit", 19],
          ["urdu10", "उर्दू", "Urdu", 19],
          ["socialscience10", "सामाजिक विज्ञान", "Social Science", 22],
          ["physics10", "विज्ञान", "Science", 23],
          ["english10", "अंग्रेज़ी", "English", 24]
        ];
        return exact10.map((row) => {
          const dayPadded = String(row[3]).padStart(2, "0");
          return {
            year: 2027,
            subjectId: row[0],
            labelHi: row[1],
            labelEn: row[2],
            examIso: `2027-02-${dayPadded}T09:30:00+05:30`,
            dateHi: `${row[3]} फरवरी 2027 · 09:30 AM`,
            dateEn: `Feb ${row[3]}, 2027 · 09:30 AM`
          };
        });
      }
      // Timetable templates carry unsuffixed (Class 12 BSEB) subject ids.
      // Map each base subject to the active class's id (e.g. biology ->
      // biology10 for Class 10, biologycb12 for CBSE 12) so countdown pills
      // match enabled subjects and stay subject-wise for every class.
      const lvl = activePortalClassLevel();
      const sfx = lvl === "12" ? (activePortalBoard12() === "CBSE" ? "cb12" : "") : portalClassSuffix(lvl, activePortalBoard11());
      return _sharedGetExamTimetableForSession(year).map((slot) => {
        // Humanities ids carry no board suffix (history11/history12 for
        // both BSEB and CBSE), matching portalObSubjectId in the wizard.
        const isHumanities = slot.subjectId === "history" || slot.subjectId === "politicalscience" || slot.subjectId === "economics";
        return {
          year: slot.year,
          subjectId: isHumanities ? slot.subjectId + lvl : slot.subjectId + sfx,
          labelHi: slot.labelHi,
          labelEn: slot.labelEn,
          examIso: slot.examIso,
          dateHi: slot.dateLabelHi,
          dateEn: slot.dateLabelEn
        };
      });
    }
    // Fixed (compulsory) subject bases for competitive exams. Pattern for
    // every competitive track: dashboard/notes show ONLY these subjects.
    // Mirrors ABHYAS_TRACKS recommendedSubjects (13-tracks-catalog-info.js);
    // under-10 tracks additionally keep the active language subject.
    function getCompetitiveFixedSubjectBases() {
      const FIXED = {
        neet_ug: ["biology", "chemistry", "physics"],
        jee_main_adv: ["physics", "chemistry", "mathematics"],
        iiser_iat: ["physics", "chemistry", "mathematics", "biology"],
        iat_iiser: ["physics", "chemistry", "mathematics", "biology"],
        cuet_ug: ["physics", "chemistry", "mathematics", "biology", "english"],
        board_neet_jee: ["physics", "chemistry", "mathematics", "biology"],
        senior_olympiads: ["physics", "chemistry", "mathematics", "biology"],
        olympiad_pcmb: ["physics", "chemistry", "mathematics", "biology"],
        ioqm_imo: ["mathematics"]
      };
      const UNDER10 = ["navodaya_jnvst", "sainik_school", "rms_cet", "nmms_scholarship", "junior_olympiads", "simultala", "amu_entrance", "jmi_entrance", "emrs_selection", "private_school_olympiads"];
      const CORE4 = ["physics", "chemistry", "biology", "mathematics"];
      const draft = state.portalOnboardingDraft || {};
      const goal = draft.goalCategory || "";
      const langBase = state.activeLanguageSubject === "urdu" ? "urdu" : "hindi";
      const withLang = (bases) => bases.includes(langBase) ? bases.slice() : [...bases, langBase];
      const draftTrack = draft.targetTrackId || "";
      if (goal === "entrance" || goal === "competitive") {
        if (draft.stream === "neet") return FIXED.neet_ug.slice();
        if (draft.stream === "jee") return FIXED.jee_main_adv.slice();
        if (FIXED[draftTrack]) return FIXED[draftTrack].slice();
        if (UNDER10.includes(draftTrack)) return withLang(["mathematics", "physics", "chemistry", "biology"]);
        return goal === "competitive" ? withLang(CORE4) : CORE4.slice();
      }
      const pack = state.portalExamPackTrackId || "";
      if (["neet_ug", "jee_main_adv", "iiser_iat", "cuet_ug", "board_neet_jee", "senior_olympiads"].includes(pack) && FIXED[pack]) {
        return FIXED[pack].slice();
      }
      return null;
    }
    function evaluateBsebChoicePortal(answeredMap, choiceCap) {
      return _sharedEvaluateBsebChoiceRule(answeredMap || {}, choiceCap);
    }
    function scheduleSpacedPortal(prev, outcome, meta) {
      return _sharedScheduleSpacedCard(prev, outcome, meta);
    }
    function isSpacedDuePortal(entry) {
      return _sharedIsSpacedCardDue(entry);
    }
    function getDailyProgressPortal() {
      const todayKey = getTodayLocalIsoPortal();
      const quickRev = state.quickRev;
      if (!quickRev.dailyProgress || quickRev.dailyProgress.date !== todayKey) {
        quickRev.dailyProgress = { date: todayKey, chaptersDone: [], cardsReviewed: 0, testsDone: 0 };
      }
      return quickRev.dailyProgress;
    }
    function buildDueQueuePortal() {
      const out = [];
      const seen = /* @__PURE__ */ new Set();
      const quickRev = state.quickRev;
      const cm = quickRev.cardMastery || {};
      Object.keys(cm).forEach((cid) => {
        const entry = cm[cid];
        if (!isSpacedDuePortal(entry) || seen.has(cid)) return;
        if (entry.front && entry.back) {
          seen.add(cid);
          out.push({
            id: cid,
            kind: "card",
            subjectId: entry.subjectId || state.qrSubjectId || "biology",
            chapterId: entry.chapterId || 1,
            tag: entry.tag || "Spaced Recall (" + (entry.intervalDays || 1) + "d)",
            front: entry.front,
            back: entry.back,
            topic: entry.topic || "",
            intervalDays: entry.intervalDays || 0
          });
        }
      });
      (quickRev.mistakes || []).forEach((mk) => {
        const k = "mk_" + mk.id;
        if (seen.has(k)) return;
        seen.add(k);
        const useEnM = useEnglishFor(mk.subjectId);
        const opts = mcqOptionsList(mk, useEnM);
        out.push({
          id: mk.id,
          kind: "mistake",
          subjectId: mk.subjectId,
          chapterId: mk.chapterId || 1,
          tag: t("Missed in Test · Ch " + (mk.chapterId || 1), "टेस्ट में गलत · Ch " + (mk.chapterId || 1)),
          front: mcqQuestionText(mk, useEnM),
          back: "✓ " + (opts[Number(mk.correctIndex) || 0] || "") + (mcqExplanationText(mk, useEnM) ? " — " + mcqExplanationText(mk, useEnM) : ""),
          topic: "",
          intervalDays: 0
        });
      });
      return out;
    }
    function getDiagramPartNotePortal(labelText, subId, useEn) {
      return _sharedGetDiagramPartNote(labelText, subId, useEn);
    }
    function balanceHtmlContainerTags(html) {
      if (!html) return html;
      const tagRe = /<\/?(div|section)\b[^>]*>/gi;
      let divDepth = 0;
      let secDepth = 0;
      let out = "";
      let last = 0;
      let m;
      while ((m = tagRe.exec(html)) !== null) {
        const tag = m[0];
        const name = m[1].toLowerCase();
        const isClose = tag.startsWith("</");
        out += html.slice(last, m.index);
        if (name === "div") {
          if (!isClose) {
            divDepth++;
            out += tag;
          } else if (divDepth > 0) {
            divDepth--;
            out += tag;
          }
        } else if (name === "section") {
          if (!isClose) {
            secDepth++;
            out += tag;
          } else if (secDepth > 0) {
            secDepth--;
            out += tag;
          }
        }
        last = tagRe.lastIndex;
      }
      out += html.slice(last);
      while (divDepth-- > 0) out += "</div>";
      while (secDepth-- > 0) out += "</section>";
      return out;
    }
    function sanitizePortalHtml(html) {
      return typeof _sharedSanitizeHtmlAllowlist === "function" ? _sharedSanitizeHtmlAllowlist(html || "") : html;
    }
    function extractDiagramsPortal(subId, chapters, useEn) {
      const out = [];
      const seen = /* @__PURE__ */ new Set();
      const normSub = subId === "maths" ? "mathematics" : subId;
      const chIdSet = new Set((chapters || []).map((c) => Number(c.id)).filter(Boolean));
      CURATED_DIAGRAMS_PORTAL.filter((d) => d.subjectId === normSub && (chIdSet.size === 0 || !d.chapterId || chIdSet.has(Number(d.chapterId)))).forEach((d) => {
        out.push(d);
        seen.add(d.id);
      });
      (chapters || []).forEach((ch) => {
        const chTitle = chapterDisplayTitle(ch, useEn);
        if (ch.diagram && typeof ch.diagram.svgMarkup === "string" && ch.diagram.svgMarkup.indexOf("<svg") !== -1) {
          const cleanSvg = sanitizePortalHtml(ch.diagram.svgMarkup);
          const sig = cleanSvg.slice(0, 100);
          if (!seen.has(sig)) {
            seen.add(sig);
            out.push({ id: `ch_${subId}_${ch.id}_d`, subjectId: subId, chapterId: ch.id, title: `Ch ${ch.id}: ${ch.diagram.title || chTitle}`, titleEn: `Ch ${ch.id}: ${ch.diagram.titleEn || chTitle}`, svgRaw: cleanSvg });
          }
        }
        const htmlSrc = balanceHtmlContainerTags(useEn && ch.fullNotesHtmlEn ? ch.fullNotesHtmlEn : ch.fullNotesHtml || "");
        if (htmlSrc && htmlSrc.indexOf("<svg") !== -1) {
          const re = /<svg\b[\s\S]*?<\/svg>/gi;
          let m, cnt = 0;
          while ((m = re.exec(htmlSrc)) !== null && cnt < 3) {
            const s = sanitizePortalHtml(m[0]);
            const texts = s.match(/<text\b[^>]*>[\s\S]*?<\/text>/gi) || [];
            if (texts.length < 3) continue;
            const sig = s.slice(0, 100);
            if (seen.has(sig)) continue;
            seen.add(sig);
            cnt++;
            const firstTxt = (texts[0] || "").replace(/<[^>]+>/g, "").trim();
            out.push({ id: `ch_${subId}_${ch.id}_h_${cnt}`, subjectId: subId, chapterId: ch.id, title: `Ch ${ch.id}: ${firstTxt.length >= 4 && firstTxt.length <= 60 ? firstTxt : chTitle + " #" + cnt}`, titleEn: `Ch ${ch.id}: ${firstTxt.length >= 4 && firstTxt.length <= 60 ? firstTxt : chTitle + " #" + cnt}`, svgRaw: s });
          }
        }
      });
      return out;
    }
    function buildInteractiveDiagramPortal(svgRaw, opts) {
      return _sharedBuildInteractiveDiagramSvg(svgRaw, opts || { mode: "explore" });
    }
    function buildLastHourDigestPortal(chapters, useEn) {
      return _sharedBuildLastHourSubjectDigest(chapters || [], useEn);
    }
    function getTodayLocalIsoPortal() {
      return _sharedGetLocalDateKey();
    }
    function recordTodayStudyDatePortal() {
      try {
        const raw = localStorage.getItem(ACTIVE_STUDY_DATES_KEY);
        const list = raw ? JSON.parse(raw) : [];
        const arr = Array.isArray(list) ? list : [];
        const today = getTodayLocalIsoPortal();
        if (arr.indexOf(today) === -1) arr.push(today);
        localStorage.setItem(ACTIVE_STUDY_DATES_KEY, JSON.stringify(arr.slice(-45)));
        return arr.slice(-45);
      } catch (e) {
        return [getTodayLocalIsoPortal()];
      }
    }
    function computeCountdownPortal(examIso) {
      return _sharedComputeExamCountdown(examIso);
    }
    function getSevenDayStreakPortal() {
      const dates = recordTodayStudyDatePortal();
      const activeSet = new Set(dates);
      const daysEn = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
      const daysHi = ["रवि", "सोम", "मंगल", "बुध", "गुरु", "शुक्र", "शनि"];
      const today = /* @__PURE__ */ new Date();
      const out = [];
      for (let off = 6; off >= 0; off--) {
        const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - off);
        const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        out.push({
          iso,
          dayShort: daysEn[d.getDay()],
          dateNum: d.getDate(),
          active: activeSet.has(iso) || off === 0,
          isToday: off === 0
        });
      }
      return out;
    }
    function autoGradeSubjectivePortal(answerText, modelPoints, maxMarks, questionText) {
      return _sharedAutoGradeSubjectiveAnswer(answerText, modelPoints, maxMarks, questionText);
    }
    function mcqQuestionText(m, useEn) {
      return useEn && m.questionEn && String(m.questionEn).trim() ? m.questionEn : m.question || "";
    }
    function mcqOptionsList(m, useEn) {
      return useEn && Array.isArray(m.optionsEn) && m.optionsEn.length >= 2 ? m.optionsEn : m.options || [];
    }
    function mcqExplanationText(m, useEn) {
      return useEn && m.explanationEn && String(m.explanationEn).trim() ? m.explanationEn : m.explanation || "";
    }
    function subjQuestionText(s, useEn) {
      return useEn && s.questionEn && String(s.questionEn).trim() ? s.questionEn : s.question || "";
    }
    function subjPointsList(s, useEn) {
      if (useEn) {
        if (Array.isArray(s.answerPointsEn) && s.answerPointsEn.length > 0) return s.answerPointsEn;
        if (typeof s.answerEn === "string" && s.answerEn.trim()) {
          return s.answerEn.split(/\r?\n+/).map((x) => x.trim()).filter(Boolean);
        }
      }
      if (Array.isArray(s.answerPoints) && s.answerPoints.length > 0) return s.answerPoints;
      if (typeof s.answer === "string" && s.answer.trim()) {
        return s.answer.split(/\r?\n+/).map((x) => x.trim()).filter(Boolean);
      }
      return [];
    }
    function chapterDisplayTitle(ch, useEn) {
      if (!ch) return "";
      if (useEn) {
        const en = ch.titleEnglish || ch.titleEn || "";
        if (String(en).trim()) return en;
      }
      return ch.titleHindi || ch.title || "";
    }
    state.ACTIVE_STUDY_DATES_KEY = ACTIVE_STUDY_DATES_KEY;
    const api = {
      ACTIVE_STUDY_DATES_KEY,
      CURATED_DIAGRAMS_PORTAL,
      setPortalAppHtml,
      callPortalBridgeAsync,
      baseSubjectIdPortal,
      portalClassSuffix,
      portalBoardOf11,
      activePortalBoard11,
      isUrduSubjectPortal,
      portalClassLevelOf,
      activePortalClassLevel,
      activePortalBoard12,
      isSubjectEnabled,
      t,
      supportsMediumToggle,
      useEnglishFor,
      formatSubjectName,
      subjectShortLabel,
      getPortalCountdownSlots,
      getCompetitiveFixedSubjectBases,
      evaluateBsebChoicePortal,
      scheduleSpacedPortal,
      isSpacedDuePortal,
      getDailyProgressPortal,
      buildDueQueuePortal,
      getDiagramPartNotePortal,
      balanceHtmlContainerTags,
      sanitizePortalHtml,
      extractDiagramsPortal,
      buildInteractiveDiagramPortal,
      buildLastHourDigestPortal,
      getTodayLocalIsoPortal,
      recordTodayStudyDatePortal,
      computeCountdownPortal,
      getSevenDayStreakPortal,
      autoGradeSubjectivePortal,
      mcqQuestionText,
      mcqOptionsList,
      mcqExplanationText,
      subjQuestionText,
      subjPointsList,
      chapterDisplayTitle,
      escAttr: _sharedEscAttr
    };
    ctx.registerFn(api);
    return api;
  }
