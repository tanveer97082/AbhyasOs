export function createDashboardView(ctx) {
  const { shared, state, fn } = ctx;
  const {
    getAvailableExamYears: _sharedGetAvailableExamYears,
    getActiveExamCalendar: _sharedGetActiveExamCalendar,
    renderCountdownCardHtml: _sharedRenderCountdownCardHtml,
    getExamTrackPackById: _sharedGetExamTrackPackById,
    renderExamPackHtml: _sharedRenderExamPackHtml,
    renderJeeOfficialCardHtml: _sharedRenderJeeOfficialCardHtml,
    renderDualDashboardHtml: _sharedRenderDualDashboardHtml,
    loadAttempts: _sharedLoadAttempts,
    loadExamDates: _sharedLoadExamDates,
    renderTeamTestHubHtml: _sharedRenderTeamTestHubHtml,
    classifySyllabusScope: _sharedClassifySyllabusScope,
  } = shared;

  function computeOverallStats() {
    const hist = state.analytics.history || [];
    const totalTests = hist.length;
    let totalAccPct = 0;
    let totalScorePct = 0;
    let totalSolved = 0;
    hist.forEach(h => {
      const scorePct = Number(h.percentage || 0);
      const accPct = h.accuracyPct != null ? Number(h.accuracyPct) : scorePct;
      totalAccPct += accPct;
      totalScorePct += scorePct;
      totalSolved += (h.questionsAttempted || 0);
    });
    let mastered = 0;
    Object.values(state.analytics.chapterStats || {}).forEach(st => {
      mastered += (st.correct || 0);
    });
    const avgAccuracy = totalTests > 0 ? Math.round(totalAccPct / totalTests) : 0;
    const avgScorePct = totalTests > 0 ? Math.round(totalScorePct / totalTests) : 0;
    return {
      totalTests,
      avgAccuracy,
      avgScorePct,
      masteredQ: Math.max(mastered, totalSolved),
      streakDays: state.analytics.streakDays || 1
    };
  }

  function computeWeakChapters() {
    const subs = fn.loadSubjectsIndex();
    const weak = [];
    const stats = state.analytics.chapterStats || {};
    const validSubjectIds = new Set(subs.map(subject => subject.id));
    Object.keys(stats).forEach(key => {
      const st = stats[key];
      if (!validSubjectIds.has(st.subjectId)) return;
      if (st.total > 0) {
        const acc = Math.round((st.correct / st.total) * 100);
        if (acc < 75) {
          weak.push({
            subjectId: st.subjectId,
            subjectHindi: st.subjectHindi,
            chapterId: st.chapterId,
            chapterTitle: st.chapterTitle,
            accuracy: acc,
            practiced: st.total
          });
        }
      }
    });
    weak.sort((a, b) => a.accuracy - b.accuracy);
    if (weak.length > 0) return weak.slice(0, 6);

    const recommended = [];
    subs.slice(0, 5).forEach(sub => {
      const ch = (sub.chapterSummaries || [])[0];
      if (ch) {
        recommended.push({
          subjectId: sub.id,
          subjectHindi: sub.nameHindi,
          chapterId: ch.id,
          chapterTitle: ch.titleHindi,
          accuracy: null,
          practiced: 0,
          marksRange: ch.bsebMarksRange || ''
        });
      }
    });
    return recommended;
  }

  function getSubjectMasteredChaptersCount(subjectId) {
    const stats = state.analytics.chapterStats || {};
    let count = 0;
    Object.values(stats).forEach(st => {
      if (st.subjectId === subjectId && st.total > 0) count++;
    });
    return count;
  }

  function loadCompletedChaptersMap() {
    const result = {};
    const absorb = (raw) => {
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          parsed.forEach(k => { if (typeof k === 'string' && k.includes(':')) result[k] = Date.now(); });
        } else if (parsed && typeof parsed === 'object') {
          Object.keys(parsed).forEach(k => {
            if (k.includes(':') && parsed[k]) result[k] = Number(parsed[k]) || Date.now();
          });
        }
      } catch (e) {}
    };
    try { absorb(localStorage.getItem(state.COMPLETED_CHAPTERS_STORAGE_KEY)); } catch (e) {}
    if (window.AndroidBridge && window.AndroidBridge.getCompletedChaptersJson) {
      try {
        const nativeRaw = window.AndroidBridge.getCompletedChaptersJson() || '{}';
        absorb(nativeRaw);
        if (Object.keys(result).length > 0) {
          try { localStorage.setItem(state.COMPLETED_CHAPTERS_STORAGE_KEY, JSON.stringify(result)); } catch (e) {}
        }
      } catch (e) {}
    }
    return result;
  }

  function getSubjectCompletedNotesCount(completedMap, subjectSummary) {
    if (!subjectSummary || !Array.isArray(subjectSummary.chapterSummaries)) return 0;
    let count = 0;
    subjectSummary.chapterSummaries.forEach(ch => {
      if (completedMap[subjectSummary.id + ':' + ch.id]) count++;
    });
    return count;
  }

  function getOverallCompletedChaptersProgress(completedMap, subs) {
    let total = 0;
    let completed = 0;
    (subs || []).forEach(s => {
      const chs = s.chapterSummaries || [];
      total += chs.length;
      chs.forEach(ch => {
        if (completedMap[s.id + ':' + ch.id]) completed++;
      });
    });
    return {
      completed,
      total,
      pct: total > 0 ? Math.round((completed / total) * 100) : 0
    };
  }

  function getSubjectCompletedChaptersCount(subjectId) {
    const subs = fn.loadSubjectsIndex();
    const sub = subs.find(s => s.id === subjectId);
    if (!sub) return 0;
    return getSubjectCompletedNotesCount(loadCompletedChaptersMap(), sub);
  }

  function getOverallChapterCompletionProgress() {
    return getOverallCompletedChaptersProgress(loadCompletedChaptersMap(), fn.loadSubjectsIndex());
  }

  function renderDashboard() {
    if (fn.isPortalAuthGateRequired()) state.portalAuthModalOpen = true;
    const subs = fn.loadSubjectsIndex();
    if ((!state.boardSubId || !fn.isSubjectEnabled(state.boardSubId)) && subs[0]) {
      state.boardSubId = subs[0].id;
    }
    if ((!state.qrSubjectId || !fn.isSubjectEnabled(state.qrSubjectId)) && subs[0]) {
      state.qrSubjectId = subs[0].id;
    }
    if (state.countdownExamYear < 2027) state.countdownExamYear = 2027;
    const activeCal = _sharedGetActiveExamCalendar(state.countdownExamYear);
    state.countdownExamYear = Math.max(2027, activeCal.year);
    const availYears = _sharedGetAvailableExamYears().filter(yr => yr >= 2027);
    const sessionSlots = fn.getPortalCountdownSlots(state.countdownExamYear);
    if (!sessionSlots.some(x => x.subjectId === state.countdownSubjectId && fn.isSubjectEnabled(x.subjectId))) {
      const firstCd = sessionSlots.find(x => fn.isSubjectEnabled(x.subjectId)) || sessionSlots[0];
      state.countdownSubjectId = firstCd ? firstCd.subjectId : 'biology';
    }
    const activeCd = sessionSlots.find(x => x.subjectId === state.countdownSubjectId) || sessionSlots[0];
    const cdPills = sessionSlots.filter(x => fn.isSubjectEnabled(x.subjectId));
    const streakDays7 = fn.getSevenDayStreakPortal();

    const kpi = computeOverallStats();
    const resumable = state.analytics.resumableTest;
    const completedChaptersMap = loadCompletedChaptersMap();
    const chProg = getOverallCompletedChaptersProgress(completedChaptersMap, subs);
    const dpToday = fn.getDailyProgressPortal();
    const step1Done = (dpToday.chaptersDone && dpToday.chaptersDone.length >= state.portalTargetPlan.chaptersGoal);
    const step2Done = (dpToday.cardsReviewed || 0) >= state.portalTargetPlan.cardsGoal;
    const step3Done = (dpToday.testsDone || 0) >= 1;
    const stepsDone = (step1Done ? 1 : 0) + (step2Done ? 1 : 0) + (step3Done ? 1 : 0);
    const portalEffectiveRole = fn.getPortalEffectiveRole();
    const portalStudentFacing = !!(state.portalDemoStudent && state.portalDemoStudent.active)
      || portalEffectiveRole === 'student' || portalEffectiveRole === 'topper';
    if (window.AndroidBridge && typeof window.AndroidBridge.syncRoleChrome === 'function') {
      try {
        window.AndroidBridge.syncRoleChrome(
          portalEffectiveRole,
          !!(state.portalDemoStudent && state.portalDemoStudent.active)
        );
      } catch (_e) {}
    }
    if (portalStudentFacing) {
      if (window.AndroidBridge && window.AndroidBridge.updateTopBarTargetBadge) {
        try { window.AndroidBridge.updateTopBarTargetBadge(stepsDone, 3); } catch (_e) {}
      }
      if (window.AndroidBridge && window.AndroidBridge.syncWidgetTargetProgress) {
        try { window.AndroidBridge.syncWidgetTargetProgress(stepsDone); } catch (_e) {}
      }
    }
    const syllabusPct = chProg.total > 0 ? Math.round((chProg.completed / chProg.total) * 100) : 0;
    const ringR = 34;
    const ringCirc = 2 * Math.PI * ringR;
    const ringOffset = ringCirc * (1 - syllabusPct / 100);

    (function () {
      try {
        if (window.AndroidBridge && window.AndroidBridge.getStudentName) {
          return (window.AndroidBridge.getStudentName() || '').trim() || 'Student';
        }
      } catch (_e) {}
      return (state.portalOnboardingDraft.studentName || 'Student').trim() || 'Student';
    })();
    const streakCount = Math.max(1, kpi.streakDays || 1);
    const portalXp = portalStudentFacing ? fn.computePortalStudyXp() : { totalXp: 0 };
    if (portalStudentFacing) {
      const bridgeRef = window.AndroidBridge || window.NativeBridge;
      if (bridgeRef && bridgeRef.updateTopBarStreakBadge) {
        try { bridgeRef.updateTopBarStreakBadge(streakCount); } catch (_e) {}
      }
      if (bridgeRef && bridgeRef.updateTopBarXpBadge) {
        try { bridgeRef.updateTopBarXpBadge(portalXp.totalXp); } catch (_e) {}
      }
      if (bridgeRef && bridgeRef.syncCountdownWidget) {
        try { bridgeRef.syncCountdownWidget(JSON.stringify({ stepsDone: stepsDone, studyMedium: state.studyMedium })); } catch (_e) {}
      }
    }

    let html = '<div class="dash-ambient-canvas">';
    html += fn.renderPortalRoleFrontPageHtml();
    html += `<div style="margin:10px 16px 0;"><button type="button" data-open-sheet="bundleLibrary" class="btn btn-primary btn-sm" style="width:100%;">📥 ${fn.t('Offline Library', 'ऑफ़लाइन लाइब्रेरी')} — ${fn.t('Download class packs for offline study', 'ऑफ़लाइन पढ़ाई के लिए क्लास पैक डाउनलोड करें')}</button></div>`;

    if (!portalStudentFacing) {
      html += '</div>';
      html += fn.renderPortalAdminModalHtml();
      html += fn.renderPortalAuthModalHtml();
      html += fn.renderPortalUninstallModalHtml();
      fn.setPortalAppHtml(html);
      fn.bindDashboardEvents();
      fn.bindBottomSheetEvents();
      fn.renderPortalGlobalOverlays();
      return;
    }

    html += fn.renderPortalOemStoreBannerHtml();
    html += fn.renderPortalCommunityBannersHtml();

    html += _sharedRenderCountdownCardHtml({
      year: activeCal.year,
      availYears,
      activeSlot: activeCd,
      pills: cdPills,
      selectedSubjectId: state.countdownSubjectId,
      useEn: state.studyMedium === 'en',
      daysId: 'pCdDays',
      hoursId: 'pCdHours',
      minsId: 'pCdMins',
      kickerText: fn.t(`AbhyasOS · Board Exam ${activeCal.year}`, `AbhyasOS · बोर्ड परीक्षा ${activeCal.year}`),
      yearAriaLabel: fn.t('Exam Session Year', 'परीक्षा सत्र वर्ष'),
      daysLabel: fn.t('DAYS', 'दिन'),
      hoursLabel: fn.t('HOURS', 'घंटे'),
      minsLabel: fn.t('MINS', 'मिनट'),
    });

    if ((fn.isPortalFeatureActive('practice_tests') || fn.isPortalFeatureActive('exam_packs')) && _sharedRenderTeamTestHubHtml) {
      const portalTeamPreset = state.portalExamPackTrackId.startsWith('neet') ? 'NEET' : state.portalExamPackTrackId.startsWith('jee') ? 'JEE' : state.portalExamPackTrackId === 'board_neet_jee' ? 'board' : 'competitive';
      html += _sharedRenderTeamTestHubHtml({ isEn: state.studyMedium === 'en', presetExam: portalTeamPreset });
    }

    if (fn.isPortalFeatureActive('exam_packs') && _sharedGetExamTrackPackById && _sharedRenderExamPackHtml) {
      const portalExamPack = _sharedGetExamTrackPackById(state.portalExamPackTrackId);
      if (portalExamPack) {
        html += _sharedRenderExamPackHtml(portalExamPack, {
          isEn: state.studyMedium === 'en',
          selectedTrackId: state.portalExamPackTrackId,
        });
      } else if (state.portalExamPackTrackId === 'jee_main_adv' && _sharedRenderJeeOfficialCardHtml) {
        html += _sharedRenderJeeOfficialCardHtml(state.portalJeeFeedCache, state.studyMedium === 'en', 'JEE', { attempts: _sharedLoadAttempts ? _sharedLoadAttempts() : [], completedKeys: Object.keys(completedChaptersMap || {}), examDates: _sharedLoadExamDates ? _sharedLoadExamDates() : {} });
      } else if (state.portalExamPackTrackId === 'neet_ug' && _sharedRenderJeeOfficialCardHtml) {
        html += _sharedRenderJeeOfficialCardHtml(state.portalNeetFeedCache, state.studyMedium === 'en', 'NEET', { attempts: _sharedLoadAttempts ? _sharedLoadAttempts() : [], completedKeys: Object.keys(completedChaptersMap || {}), examDates: _sharedLoadExamDates ? _sharedLoadExamDates() : {} });
      } else if (state.portalExamPackTrackId === 'board_neet_jee' && _sharedRenderDualDashboardHtml) {
        const dualGroups = [
          { subject: 'Physics', neet: true, jee: true, ids: ['physicscb11', 'physics'] },
          { subject: 'Chemistry', neet: true, jee: true, ids: ['chemistrycb11', 'chemistry'] },
          { subject: 'Biology', neet: true, jee: false, ids: ['biologycb11', 'biology'] },
          { subject: 'Mathematics', neet: false, jee: true, ids: ['mathematicscb11', 'mathematics'] },
        ];
        let dualDoneAll = 0;
        let dualTotalAll = 0;
        const examAgg = { board: { done: 0, total: 0 }, neet: { done: 0, total: 0 }, jee: { done: 0, total: 0 } };
        const dualSubjects = dualGroups.map(function (g) {
          let done = 0;
          let total = 0;
          g.ids.forEach(function (sid) {
            const sub = subs.find(function (s) { return s.id === sid; });
            if (!sub || !Array.isArray(sub.chapterSummaries)) return;
            total += sub.chapterSummaries.length;
            sub.chapterSummaries.forEach(function (ch) {
              const isDone = !!completedChaptersMap[sid + ':' + ch.id];
              if (isDone) done += 1;
              examAgg.board.total += 1;
              if (isDone) examAgg.board.done += 1;
              const titleEn = ch.titleEnglish || ch.titleHindi || '';
              let neetCurrent = true;
              let jeeCurrent = true;
              try {
                if (_sharedClassifySyllabusScope) {
                  neetCurrent = _sharedClassifySyllabusScope('NEET', g.subject, titleEn) === 'current';
                  jeeCurrent = _sharedClassifySyllabusScope('JEE', g.subject, titleEn) === 'current';
                }
              } catch (e) {}
              if (g.neet && neetCurrent) {
                examAgg.neet.total += 1;
                if (isDone) examAgg.neet.done += 1;
              }
              if (g.jee && jeeCurrent) {
                examAgg.jee.total += 1;
                if (isDone) examAgg.jee.done += 1;
              }
            });
          });
          dualDoneAll += done;
          dualTotalAll += total;
          return {
            subject: g.subject,
            neet: g.neet,
            jee: g.jee,
            pct: total > 0 ? Math.round((done / total) * 100) : 0,
            done: done,
            total: total,
            defaultSubjectId: g.ids[0],
          };
        });
        const examProgress = [
          { key: 'board', labelEn: 'Board', labelHi: 'बोर्ड', color: '#2563eb' },
          { key: 'neet', labelEn: 'NEET', labelHi: 'NEET', color: '#16a34a' },
          { key: 'jee', labelEn: 'JEE', labelHi: 'JEE', color: '#7c3aed' },
        ].map(function (e) {
          const agg = examAgg[e.key];
          return {
            key: e.key,
            labelEn: e.labelEn,
            labelHi: e.labelHi,
            color: e.color,
            pct: agg.total > 0 ? Math.round((agg.done / agg.total) * 100) : 0,
            done: agg.done,
            total: agg.total,
          };
        });
        const dualIdsFlat = dualGroups.reduce(function (acc, g) { return acc.concat(g.ids); }, []);
        const chaptersTodayDual = ((dpToday && dpToday.chaptersDone) || []).filter(function (k) {
          return dualIdsFlat.some(function (id) { return String(k).startsWith(id + ':'); });
        }).length;
        const dualTargets = [
          {
            labelEn: 'Board chapter (Notes)',
            labelHi: 'बोर्ड chapter (Notes)',
            done: chaptersTodayDual >= 1,
            detailEn: chaptersTodayDual + ' done today',
            detailHi: 'आज ' + chaptersTodayDual + ' पूर्ण',
          },
          {
            labelEn: 'Entrance practice (test / mock)',
            labelHi: 'प्रवेश अभ्यास (test / mock)',
            done: !!dpToday && (dpToday.testsDone || 0) >= 1,
            detailEn: ((dpToday && dpToday.testsDone) || 0) + ' test(s) today',
            detailHi: 'आज ' + ((dpToday && dpToday.testsDone) || 0) + ' test',
          },
          {
            labelEn: 'Revision cards',
            labelHi: 'Revision cards',
            done: !!dpToday && (dpToday.cardsReviewed || 0) >= (state.portalTargetPlan.cardsGoal || 10),
            detailEn: ((dpToday && dpToday.cardsReviewed) || 0) + '/' + (state.portalTargetPlan.cardsGoal || 10) + ' cards',
            detailHi: ((dpToday && dpToday.cardsReviewed) || 0) + '/' + (state.portalTargetPlan.cardsGoal || 10) + ' cards',
          },
        ];
        html += _sharedRenderDualDashboardHtml({
          isEn: state.studyMedium === 'en',
          overallPct: dualTotalAll > 0 ? Math.round((dualDoneAll / dualTotalAll) * 100) : 0,
          overallDone: dualDoneAll,
          overallTotal: dualTotalAll,
          subjects: dualSubjects,
          examProgress: examProgress,
          dualTargets: dualTargets,
          attempts: _sharedLoadAttempts ? _sharedLoadAttempts() : [],
          completedKeys: Object.keys(completedChaptersMap || {}),
          examDates: _sharedLoadExamDates ? _sharedLoadExamDates() : {},
        });
      }
    } else if (portalStudentFacing) {
      html += `<div class="card" style="margin:10px 0;">🔒 ${fn.t('Exam Packs are currently restricted by Admin for your level.', 'Exam Packs अभी admin द्वारा आपके स्तर के लिए बंद हैं।')}</div>`;
    }

    if (fn.isPortalFeatureActive('official_notices') || fn.isPortalFeatureActive('exam_packs')) {
      html += `<div style="border:1.5px solid var(--border,#e2e8f0);border-radius:14px;padding:11px;margin:10px 0;background:#fff">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
          <b style="font-size:14px">🔔 ${fn.t('Official Notices — Board + JEE + NEET', 'आधिकारिक सूचनाएँ — बोर्ड + JEE + NEET')}</b>
          <button type="button" class="btn btn-primary btn-sm" id="btnPortalOpenNoticesPage">${fn.t('Open Notices Page', 'सूचना पेज खोलें')}<span data-portal-notices-badge></span> →</button>
        </div>
        <div style="font-size:12px;color:#64748b;margin-top:4px">${fn.t('Full details + official PDF source link on every notice. Auto-fetches on open; Refresh button inside.', 'हर सूचना में पूरी जानकारी + आधिकारिक PDF source link। खुलने पर auto-fetch; अंदर Refresh button है।')}</div>
      </div>`;
    }

    html += `
      <div class="dash-hero-overview">
        <div class="dash-hero-grid-inner">
          <div class="dash-readiness-ring-box">
            <svg class="dash-ring-svg" viewBox="0 0 84 84">
              <circle cx="42" cy="42" r="${ringR}" fill="none" stroke="var(--border)" stroke-width="7"></circle>
              <circle cx="42" cy="42" r="${ringR}" fill="none" stroke="var(--brand)" stroke-width="7" stroke-linecap="round"
                stroke-dasharray="${ringCirc.toFixed(1)}" stroke-dashoffset="${ringOffset.toFixed(1)}"
                transform="rotate(-90 42 42)"></circle>
              <text x="42" y="40" text-anchor="middle" fill="var(--ink)" font-size="15" font-weight="900">${syllabusPct}%</text>
              <text x="42" y="53" text-anchor="middle" fill="var(--muted)" font-size="8" font-weight="700">${fn.t('SYLLABUS', 'सिलेबस')}</text>
            </svg>
            <div>
              <div class="dash-ring-title">${fn.t('Board Readiness', 'बोर्ड तैयारी')}</div>
              <div class="dash-ring-sub">${chProg.completed}/${chProg.total} ${fn.t('chapters done', 'अध्याय पूर्ण')}</div>
            </div>
          </div>
          ${fn.renderPortalKpiGridHtml([
            fn.renderPortalKpiCellHtml(kpi.totalTests > 0 ? kpi.avgAccuracy + '%' : '0%', fn.t('Avg Accuracy', 'औसत सटीकता'), { variant: 'brand' }),
            fn.renderPortalKpiCellHtml(String(kpi.totalTests), fn.t('Tests Taken', 'पूर्ण टेस्ट')),
            fn.renderPortalKpiCellHtml(String(kpi.masteredQ), fn.t('Questions Solved', 'हल प्रश्न')),
            fn.renderPortalKpiCellHtml(`${stepsDone}/3`, `🎯 ${fn.t("Today's Target", 'आज का लक्ष्य')}`, {
              variant: stepsDone === 3 ? 'ok' : 'brand',
              buttonId: 'btnPortalKpiTarget'
            })
          ], 'dash-kpi-grid-4')}
        </div>
      </div>
    `;

    const topicRows = Object.values((state.quickRev && state.quickRev.topicStats) || {}).filter(x => x && fn.isSubjectEnabled(x.subjectId) && x.total > 0);
    const scoredTopics = topicRows.map(x => Object.assign({}, x, { pct: Math.round((x.correct / Math.max(1, x.total)) * 100) }));
    const weakestTopics = scoredTopics.filter(x => x.pct < 75).sort((a, b) => a.pct - b.pct || b.total - a.total).slice(0, 6);
    const strongestTopics = scoredTopics.filter(x => x.pct >= 75).sort((a, b) => b.pct - a.pct || b.total - a.total).slice(0, 6);
    const focusHist = (state.portalFocusStore && Array.isArray(state.portalFocusStore.history)) ? state.portalFocusStore.history : [];
    const focusByDay = streakDays7.map(d => {
      const mins = focusHist
        .filter(e => e && e.endedAt && String(e.endedAt).slice(0, 10) === d.iso)
        .reduce((acc, e) => acc + Math.max(0, Number(e.minutes) || 0), 0);
      return { label: d.dayShort, mins, active: d.active, isToday: d.isToday };
    });
    const totalFocusMinsWeek = focusByDay.reduce((a, b) => a + b.mins, 0);
    const activeDaysWeek = focusByDay.filter(d => d.active || d.mins > 0).length;
    const maxFocusDay = Math.max(30, ...focusByDay.map(d => d.mins));

    let analyticsBody = '';
    if (state.dashAnalyticsTab === 'mastery') {
      analyticsBody = `
        <div class="dash-mastery-unified-card">
          <div class="dash-mastery-unified-head">
            <div>
              <span class="dash-svg-chart-title">📚 ${fn.t('Subject Progress & Units', 'विषयवार अध्याय व इकाई प्रगति')}</span>
              <div class="dash-mastery-unified-hint">${fn.t('Tap any subject to open unit progress, notes & unit quizzes', 'इकाई प्रगति, नोट्स और क्विज़ के लिए विषय पर टैप करें')}</div>
            </div>
            <span class="dash-mastery-overall-pill">${chProg.completed}/${chProg.total} ${fn.t('Ch', 'अध्याय')} · ${syllabusPct}%</span>
          </div>
          <div class="mastery-subjects-stack">
            ${subs.map(s => {
              const done = getSubjectCompletedChaptersCount(s.id);
              const tot = (s.chapterSummaries || []).length;
              const pct = tot > 0 ? Math.round((done / tot) * 100) : 0;
              const subStat = (state.analytics && state.analytics.subjectStats && state.analytics.subjectStats[s.id]) || null;
              const isExp = state.dashExpandedMasterySub === s.id;
              const barCls = pct >= 75 ? 'high' : pct >= 40 ? 'mid' : 'low';
              const subCode = String(s.id || '').slice(0, 3).toUpperCase();
              return `
                <div class="mastery-subject-row ${isExp ? 'expanded' : ''}" data-toggle-mastery-sub="${fn.esc(s.id)}" role="button" tabindex="0" aria-expanded="${isExp ? 'true' : 'false'}">
                  <div class="mastery-sub-top">
                    <div class="mastery-sub-left">
                      <span class="mastery-sub-code">${fn.esc(subCode)}</span>
                      <div class="mastery-sub-titles">
                        <span class="mastery-sub-name">${fn.esc(fn.subjectShortLabel(s))}</span>
                        ${subStat ? `<span class="mastery-sub-avg">${fn.t('Test Avg', 'औसत')}: ${subStat.avgPct}%</span>` : ''}
                      </div>
                    </div>
                    <div class="mastery-sub-right">
                      <span class="mastery-sub-chcount">${done}/${tot} ${fn.t('Ch', 'अध्याय')}</span>
                      <span class="mastery-pct-pill ${barCls}">${pct}%</span>
                      <span class="mastery-chevron">${isExp ? '▴' : '▾'}</span>
                    </div>
                  </div>
                  <div class="mastery-bar-track"><div class="mastery-bar-fill ${barCls}" style="width:${pct}%;"></div></div>
                  ${isExp ? `<div class="mastery-unit-list">
                    ${(s.units || []).map(u => {
                      const chIds = u.chapterIds || [];
                      const uDone = chIds.filter(cid => completedChaptersMap[`${s.id}:${cid}`]).length;
                      const uTot = chIds.length;
                      const uPct = uTot > 0 ? Math.round((uDone / uTot) * 100) : 0;
                      const uCls = uPct >= 75 ? 'high' : uPct >= 40 ? 'mid' : 'low';
                      const firstCh = chIds[0] || 1;
                      const chCsv = chIds.join(',');
                      return `
                        <div class="mastery-unit-card ${uPct === 100 && uTot > 0 ? 'complete' : ''}">
                          <div class="mastery-unit-card-head">
                            <span class="mastery-unit-roman">${fn.esc(u.roman)}</span>
                            <span class="mastery-unit-status ${uCls}">${uPct === 100 && uTot > 0 ? `✓ ${uDone}/${uTot}` : `${uDone}/${uTot} (${uPct}%)`}</span>
                          </div>
                          <div class="mastery-unit-title">${fn.esc(fn.useEnglishFor(s.id) && u.titleEnglish ? u.titleEnglish : u.titleHindi)}</div>
                          <div class="mastery-unit-bar-track"><div class="mastery-unit-bar-fill ${uCls}" style="width:${uPct}%;"></div></div>
                          <div class="mastery-unit-actions">
                            <button type="button" class="btn btn-sm mastery-unit-btn" data-portal-unit-study="${fn.esc(s.id)}" data-portal-unit-ch="${firstCh}">📖 ${fn.t('Study', 'पढ़ें')}</button>
                            <button type="button" class="btn btn-sm btn-primary mastery-unit-btn" data-portal-unit-quiz="${fn.esc(s.id)}" data-portal-unit-chs="${fn.esc(chCsv)}">⚡ ${fn.t('Unit Quiz', 'इकाई क्विज़')}</button>
                          </div>
                        </div>
                      `;
                    }).join('')}
                  </div>` : ''}
                </div>`;
            }).join('')}
          </div>
        </div>
      `;
    } else if (state.dashAnalyticsTab === 'topics') {
      analyticsBody = `
        <div class="weak-strong-grid">
          <div class="topic-rank-col">
            <div class="topic-rank-head weak">⚠ ${fn.t('Weakest NCERT Topics', 'कमजोर NCERT विषय')} (${weakestTopics.length})</div>
            ${weakestTopics.length === 0
              ? `<div style="font-size:11.5px;color:var(--muted);padding:8px 0;">${fn.t('No weak topics yet. Attempt quizzes to detect gaps.', 'अभी कोई कमजोर विषय नहीं। क्विज़ अभ्यास से कमजोर विषय दिखेंगे।')}</div>`
              : weakestTopics.map(x => `
                <div class="topic-rank-item">
                  <div style="min-width:0;flex:1;">
                    <div style="font-weight:700;">${fn.esc(x.topic)}</div>
                    <div style="font-size:10.4px;color:var(--muted);">${fn.esc(x.subjectId.toUpperCase())} · Ch ${x.chapterId} · ${x.correct}/${x.total}</div>
                    <div class="topic-meter-track"><div class="topic-meter-fill ${x.pct < 50 ? 'weak' : 'mid'}" style="width:${Math.max(8, x.pct)}%;"></div></div>
                  </div>
                  <div style="display:flex;align-items:center;gap:5px;flex-shrink:0;">
                    <span style="font-weight:900;color:var(--danger);">${x.pct}%</span>
                    <button type="button" class="btn btn-sm" data-portal-weak-fix-sub="${fn.esc(x.subjectId)}" data-portal-weak-fix-ch="${x.chapterId}" style="padding:3px 7px;font-size:10.4px;">${fn.t('Fix', 'अभ्यास')}</button>
                  </div>
                </div>`).join('')}
          </div>
          <div class="topic-rank-col">
            <div class="topic-rank-head strong">🏆 ${fn.t('Strongest NCERT Topics', 'सबसे मज़बूत NCERT विषय')} (${strongestTopics.length})</div>
            ${strongestTopics.length === 0
              ? `<div style="font-size:11.5px;color:var(--muted);padding:8px 0;">${fn.t('Score 75%+ on topics to build your mastery list.', '75%+ स्कोर करते ही मज़बूत विषय यहाँ जुड़ेंगे।')}</div>`
              : strongestTopics.map(x => `
                <div class="topic-rank-item">
                  <div style="min-width:0;flex:1;">
                    <div style="font-weight:700;">${fn.esc(x.topic)}</div>
                    <div style="font-size:10.4px;color:var(--muted);">${fn.esc(x.subjectId.toUpperCase())} · Ch ${x.chapterId} · ${x.correct}/${x.total}</div>
                    <div class="topic-meter-track"><div class="topic-meter-fill strong" style="width:${x.pct}%;"></div></div>
                  </div>
                  <span style="font-weight:900;color:var(--ok);">${x.pct}%</span>
                </div>`).join('')}
          </div>
        </div>
      `;
    } else if (state.dashAnalyticsTab === 'trend') {
      const enabledHist = (state.analytics.history || []).filter(h => h && fn.isSubjectEnabled(h.subjectId));
      const histSubs = [];
      enabledHist.forEach(h => { if (histSubs.indexOf(h.subjectId) === -1) histSubs.push(h.subjectId); });
      const fHist = (state.dashTrendSubject === 'all' ? enabledHist : enabledHist.filter(h => h.subjectId === state.dashTrendSubject)).slice(0, 10).reverse();
      let trendSvg = '';
      if (fHist.length === 0) {
        trendSvg = `
          <div class="dash-svg-chart-wrap" style="text-align:center;padding:18px 12px;">
            <div style="font-size:12.8px;font-weight:800;margin-bottom:4px;">${fn.t('No test attempts recorded yet', 'अभी तक कोई टेस्ट दर्ज नहीं है')}</div>
            <div style="font-size:11.2px;color:var(--muted);margin-bottom:9px;">${fn.t('Complete a practice set to chart your score against the 75% board distinction goal.', '75% लक्ष्य के विरुद्ध स्कोर ग्राफ़ देखने के लिए पहला प्रैक्टिस सेट पूरा करें।')}</div>
            <button type="button" class="btn btn-primary btn-sm" id="btnPortalTrendStart">🎯 ${fn.t('Start Target Practice', 'टारगेट अभ्यास शुरू करें')}</button>
          </div>
        `;
      } else {
        const W = 500, H = 165, pL = 32, pR = 16, pT = 18, pB = 26, pW = W - pL - pR, pH = H - pT - pB;
        const pts = fHist.map((h, i) => ({
          x: fHist.length === 1 ? pL + pW / 2 : pL + (i / (fHist.length - 1)) * pW,
          y: pT + pH * (1 - Math.max(0, Math.min(100, Number(h.percentage) || 0)) / 100),
          pct: Math.max(0, Math.min(100, Number(h.percentage) || 0)),
          lbl: `#${i + 1}`
        }));
        const y75 = pT + pH * 0.25;
        const lp = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
        const ap = pts.length > 1 ? `${lp} L ${pts[pts.length - 1].x.toFixed(1)} ${(pT + pH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(pT + pH).toFixed(1)} Z` : '';
        trendSvg = fn.renderPortalChartWrapHtml(
          `${fn.t('Score Trajectory', 'स्कोर प्रगति ग्राफ़')} (${fHist.length})`,
          `${fn.t('Latest:', 'नवीनतम:')} <strong style="color:var(--brand);">${pts[pts.length - 1].pct}%</strong> · 75% ${fn.t('Target', 'लक्ष्य')}`,
          `<svg viewBox="0 0 ${W} ${H}">
            <defs><linearGradient id="pTrendGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--brand)" stop-opacity="0.28"></stop><stop offset="100%" stop-color="var(--brand)" stop-opacity="0.02"></stop></linearGradient></defs>
            <line x1="${pL}" y1="${y75.toFixed(1)}" x2="${W - pR}" y2="${y75.toFixed(1)}" stroke="var(--ok)" stroke-width="1.2" stroke-dasharray="4 4"></line>
            ${ap ? `<path d="${ap}" fill="url(#pTrendGrad)"></path>` : ''}
            ${pts.length > 1 ? `<path d="${lp}" fill="none" stroke="var(--brand)" stroke-width="2.5" stroke-linecap="round"></path>` : ''}
            ${pts.map(p => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.2" fill="var(--card)" stroke="var(--brand)" stroke-width="2.4"></circle><text x="${p.x.toFixed(1)}" y="${(p.y - 8).toFixed(1)}" text-anchor="middle" fill="var(--ink)" font-size="9.8" font-weight="800">${p.pct}%</text><text x="${p.x.toFixed(1)}" y="${H - 6}" text-anchor="middle" fill="var(--muted)" font-size="9.5" font-weight="700">${p.lbl}</text>`).join('')}
          </svg>`
        );
      }
      analyticsBody = `
        ${histSubs.length > 1 ? `<div class="d3-trend-filters" style="margin-bottom:7px;"><button type="button" class="d3-filter-chip ${state.dashTrendSubject === 'all' ? 'active' : ''}" data-dash-trend-sub="all">${fn.t('All', 'सभी')}</button>${histSubs.map(sid => {
          const sObj = subs.find(x => x.id === sid);
          return `<button type="button" class="d3-filter-chip ${state.dashTrendSubject === sid ? 'active' : ''}" data-dash-trend-sub="${fn.esc(sid)}">${fn.esc(sObj ? fn.subjectShortLabel(sObj) : sid)}</button>`;
        }).join('')}</div>` : ''}
        ${trendSvg}
      `;
    } else {
      const W = 500, H = 152, pL = 22, pR = 14, pT = 22, pB = 24, pW = W - pL - pR, pH = H - pT - pB, cW = pW / 7;
      const goalY = pT + pH * (1 - Math.min(1, 30 / maxFocusDay));
      analyticsBody = fn.renderPortalChartWrapHtml(
        `⏱ ${fn.t('7-Day Focus Minutes', '7-दिवसीय फ़ोकस समय')}`,
        `${totalFocusMinsWeek} ${fn.t('min/wk', 'मिनट/सप्ताह')} · ${activeDaysWeek}/7 ${fn.t('active', 'सक्रिय')}`,
        `<svg viewBox="0 0 ${W} ${H}">
          <line x1="${pL}" y1="${goalY.toFixed(1)}" x2="${W - pR}" y2="${goalY.toFixed(1)}" stroke="var(--brand)" stroke-width="1" stroke-dasharray="4 4" opacity="0.55"></line>
          ${focusByDay.map((d, i) => {
            const cx = pL + i * cW + cW / 2;
            const bW = Math.min(32, cW * 0.52);
            const hPx = d.mins > 0 ? Math.max(12, Math.round((d.mins / maxFocusDay) * pH)) : (d.active ? 10 : 4);
            const y = pT + pH - hPx;
            const fill = d.isToday ? 'var(--brand)' : (d.mins > 0 ? 'var(--ok)' : 'var(--border)');
            return `<rect x="${(cx - bW / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${bW.toFixed(1)}" height="${hPx}" rx="5" fill="${fill}" opacity="${d.mins > 0 || d.active ? 1 : 0.45}"></rect><text x="${cx.toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle" fill="var(--ink)" font-size="9.6" font-weight="800">${d.mins > 0 ? `${d.mins}m` : (d.active ? '✓' : '0')}</text><text x="${cx.toFixed(1)}" y="${H - 6}" text-anchor="middle" fill="${d.isToday ? 'var(--brand)' : 'var(--muted)'}" font-size="10" font-weight="${d.isToday ? 900 : 700}">${fn.esc(d.label)}</text>`;
          }).join('')}
        </svg>`,
        'margin-bottom:0;'
      );
    }

    html += `
      <section class="dash-analytics-card">
        <div class="dash-analytics-tabs" role="tablist">
          <button type="button" class="dash-analytics-tab ${state.dashAnalyticsTab === 'mastery' ? 'active' : ''}" data-dash-analytics-tab="mastery">📊 ${fn.t('Subject Mastery', 'विषय दक्षता')}</button>
          <button type="button" class="dash-analytics-tab ${state.dashAnalyticsTab === 'topics' ? 'active' : ''}" data-dash-analytics-tab="topics">🎯 ${fn.t('Weak vs Strong', 'कमजोर / मज़बूत')}</button>
          <button type="button" class="dash-analytics-tab ${state.dashAnalyticsTab === 'trend' ? 'active' : ''}" data-dash-analytics-tab="trend">📈 ${fn.t('Score Trend', 'स्कोर ट्रेंड')}</button>
          <button type="button" class="dash-analytics-tab ${state.dashAnalyticsTab === 'focus' ? 'active' : ''}" data-dash-analytics-tab="focus">⏱ ${fn.t('Focus Time', 'फ़ोकस समय')}</button>
        </div>
        ${analyticsBody}
      </section>
    `;

    const chDoneToday = (dpToday.chaptersDone && dpToday.chaptersDone.length) || 0;
    const cardsDoneToday = dpToday.cardsReviewed || 0;

    const midwayNotes = fn.loadPortalInProgressNotes().filter(it => it && fn.isSubjectEnabled(it.subjectId) && !completedChaptersMap[`${it.subjectId}:${it.chapterId}`]);
    const midwayRev = fn.loadPortalInProgressRev();
    const validMidwayRev = (midwayRev && fn.isSubjectEnabled(midwayRev.subjectId)) ? midwayRev : null;
    const continueItems = [];

    if (resumable && !resumable.submitted) {
      const ansCount = Object.keys(resumable.mcqAnswers || {}).length + Object.keys(resumable.shortScores || {}).length + Object.keys(resumable.longScores || {}).length;
      const minsLeft = Math.max(1, Math.ceil((resumable.remainingSec || 600) / 60));
      continueItems.push(`
        <div class="continue-study-item">
          <div style="min-width:0;flex:1;">
            <div class="continue-study-badge">🎯 ${fn.t('Unfinished Practice Test', 'अधूरा प्रैक्टिस टेस्ट')}</div>
            <div style="font-weight:800;font-size:12.6px;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${fn.esc(resumable.title)}</div>
            <div style="font-size:10.8px;color:var(--muted);margin-top:2px;">${fn.esc(resumable.subjectHindi)} · ${ansCount} ${fn.t('answered', 'हल')} · ${minsLeft}m ${fn.t('left', 'शेष')}</div>
          </div>
          <div style="display:flex;gap:6px;flex-shrink:0;">
            <button type="button" class="btn btn-primary btn-sm" data-action="resume-saved">▶ ${fn.t('Resume', 'जारी रखें')}</button>
            <button type="button" class="btn btn-sm" data-action="discard-saved">✕</button>
          </div>
        </div>
      `);
    }

    midwayNotes.slice(0, 3).forEach(it => {
      const isUrN = fn.isUrduSubjectPortal(it.subjectId);
      continueItems.push(`
        <div class="continue-study-item" data-sub-id="${fn.esc(it.subjectId)}">
          <div ${isUrN ? 'class="rtl-urdu" dir="rtl" lang="ur" style="min-width:0;flex:1;"' : 'style="min-width:0;flex:1;"'}>
            <div class="continue-study-badge">${fn.renderPortalSubjectBadge(it.subjectId, fn.useEnglishFor(it.subjectId))} <span>${fn.t('Reading in Progress', 'अधूरा अध्याय पठन')}</span></div>
            <div style="font-weight:800;font-size:12.4px;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${isUrN ? `${fn.esc(it.subjectName || 'उर्दू')} · سبق ${it.chapterId}: ${fn.esc(it.chapterTitle || '')}` : `${fn.esc(it.subjectName || it.subjectId)} · Ch ${it.chapterId}: ${fn.esc(it.chapterTitle || '')}`}</div>
          </div>
          <div style="display:flex;gap:6px;flex-shrink:0;">
            <button type="button" class="btn btn-primary btn-sm" data-action="open-notes" data-sub="${fn.esc(it.subjectId)}" data-ch="${it.chapterId}">▶ ${fn.t('Continue', 'जारी रखें')}</button>
            <button type="button" class="btn btn-sm" data-portal-dismiss-note-sub="${fn.esc(it.subjectId)}" data-portal-dismiss-note-ch="${it.chapterId}">✕</button>
          </div>
        </div>
      `);
    });

    if (validMidwayRev) {
      const revSubObj = fn.subjectSummaryById(validMidwayRev.subjectId);
      continueItems.push(`
        <div class="continue-study-item" data-sub-id="${fn.esc(validMidwayRev.subjectId)}">
          <div style="min-width:0;flex:1;">
            <div class="continue-study-badge">${fn.renderPortalSubjectBadge(validMidwayRev.subjectId, fn.useEnglishFor(validMidwayRev.subjectId))} <span>${fn.t('Unfinished Revision', 'अधूरा रिवीज़न')}</span></div>
            <div style="font-weight:800;font-size:12.4px;color:var(--ink);">${fn.esc(revSubObj ? fn.subjectShortLabel(revSubObj) : validMidwayRev.subjectId)} · Ch ${validMidwayRev.chapterId}</div>
            <div style="font-size:10.8px;color:var(--muted);margin-top:2px;">${fn.t('Card', 'कार्ड')} ${(validMidwayRev.currentIdx || 0) + 1} / ${validMidwayRev.total}</div>
          </div>
          <div style="display:flex;gap:6px;flex-shrink:0;">
            <button type="button" class="btn btn-primary btn-sm" id="btnPortalResumeRev">▶ ${fn.t('Resume', 'जारी रखें')}</button>
            <button type="button" class="btn btn-sm" id="btnPortalDismissRev">✕</button>
          </div>
        </div>
      `);
    }

    html += `
      <section class="continue-study-card">
        <div class="continue-study-head">
          <span class="continue-study-title">⏳ ${fn.t('Continue Where You Left Off', 'अधूरी पढ़ाई व अभ्यास जारी रखें')}</span>
          ${continueItems.length > 0 ? `<span style="font-size:10.8px;font-weight:800;color:var(--brand);">${continueItems.length} ${fn.t('pending', 'शेष')}</span>` : ''}
        </div>
        ${continueItems.length > 0
          ? `<div class="continue-study-list">${continueItems.join('')}</div>`
          : `<div class="continue-study-empty">✨ ${fn.t('No paused reading or unfinished practice right now. Any chapter or test left midway will appear here automatically.', 'अभी कोई अधूरा अध्याय या अभ्यास नहीं है। जो भी पढ़ना या प्रैक्टिस बीच में छूटेगा, वह यहाँ दिखाई देगा।')}</div>`}
      </section>
      <section class="continue-study-card" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:space-between;">
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          <button type="button" class="btn btn-primary btn-sm" id="btnPortalOpenCourseChanger">🎯 ${fn.t('Change Class / Course', 'कक्षा / कोर्स बदलें')}</button>
          ${(state.portalLeaderboardConfig.enabled !== false)
            ? `<button type="button" class="btn btn-sm" id="btnPortalAuthOpenLb">🏆 ${fn.t('Leaderboard', 'लीडरबोर्ड')}</button>`
            : ''}
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          <button type="button" class="btn btn-sm" data-portal-open-info="privacy">🔒 ${fn.t('Privacy', 'गोपनीयता')}</button>
          <button type="button" class="btn btn-sm" data-portal-open-info="about">ℹ️ ${fn.t('About Us', 'हमारे बारे में')}</button>
          <button type="button" class="btn btn-sm" data-portal-open-info="terms">📜 ${fn.t('Terms', 'नियम')}</button>
          <button type="button" class="btn btn-sm" data-portal-open-info="robots">🤖 robots.txt</button>
        </div>
      </section>
    `;

    html += '</div>';
    html += fn.renderBottomSheetHtml();
    html += fn.renderPortalStreakModalHtml();
    html += fn.renderPortalXpBreakdownModalHtml();
    html += fn.renderPortalTargetModalHtml(subs, completedChaptersMap, stepsDone, chDoneToday, cardsDoneToday, step1Done, step2Done, step3Done);
    html += fn.renderPortalLeaderboardModalHtml();
    html += fn.renderPortalLiveTestPopupHtml();
    html += fn.renderPortalLiveSyllabusModalHtml();
    html += fn.renderPortalAuthModalHtml();
    html += fn.renderPortalAdminModalHtml();
    html += fn.renderPortalUninstallModalHtml();
    html += fn.renderPortalCourseChangerModalHtml();
    html += fn.renderPortalInfoPagesModalHtml();
    html += fn.renderPortalOnboardingWizardHtml();
    fn.setPortalAppHtml(html);
    fn.bindDashboardEvents();
    fn.bindBottomSheetEvents();
    fn.renderPortalGlobalOverlays();
  }

  const api = {
    computeOverallStats,
    computeWeakChapters,
    getSubjectMasteredChaptersCount,
    loadCompletedChaptersMap,
    getSubjectCompletedNotesCount,
    getOverallCompletedChaptersProgress,
    getSubjectCompletedChaptersCount,
    getOverallChapterCompletionProgress,
    renderDashboard,
  };
  ctx.registerFn(api);
  return api;
}
