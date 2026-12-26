export function createDashboardModalsAndEvents(ctx) {
  const { shared, state, fn } = ctx;
  const {
    getTracksForProfile: _sharedGetTracksForProfile,
    pickDefaultTrackForProfile: _sharedPickDefaultTrackForProfile,
    resolveSubjectsForStream: _sharedResolveSubjectsForStream,
    isOfficialNoticeAutofetchEligible: _sharedIsOfficialNoticeAutofetchEligible,
    bindExamPackEvents: _sharedBindExamPackEvents,
    renderJeeOfficialCardHtml: _sharedRenderJeeOfficialCardHtml,
    loadAttempts: _sharedLoadAttempts,
    loadExamDates: _sharedLoadExamDates,
    bindImeSafeSearchInput: _sharedBindImeSafeSearchInput,
  } = shared;

  function renderPortalStreakModalHtml() {
    if (!state.portalStreakModalOpen) return '';
    const kpi = fn.computeOverallStats();
    const dp = fn.getDailyProgressPortal();
    const streak7 = fn.getSevenDayStreakPortal();
    const solvedToday = (dp.cardsReviewed || 0) + (dp.testsDone || 0) * 10;
    const pct = Math.min(100, Math.round((solvedToday / Math.max(1, state.targetDailyGoal)) * 100));
    return `
      <div class="onboarding-backdrop" id="portalStreakBackdrop">
        <div class="onboarding-modal">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
            <div style="font-size:15.5px;font-weight:900;">🔥 ${Math.max(1, kpi.streakDays)} ${fn.t('Day Study Streak', 'दिन लगातार अध्ययन')}</div>
            <button type="button" class="btn btn-sm" id="btnClosePortalStreak">✕</button>
          </div>
          <div class="streak-days" style="margin-bottom:12px;">
            ${streak7.map(d => `<div class="streak-day ${d.active ? 'active' : ''} ${d.isToday ? 'today' : ''}"><span class="streak-day-lbl">${fn.esc(d.dayShort)}</span><span class="streak-day-dot">${d.active ? '🔥' : d.dateNum}</span></div>`).join('')}
          </div>
          <div style="padding:10px;border-radius:10px;border:1px solid var(--border);background:var(--bg);margin-bottom:10px;">
            <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:800;margin-bottom:5px;">
              <span>🎯 ${fn.t('Daily Goal Progress', 'दैनिक लक्ष्य प्रगति')}</span>
              <span style="color:var(--brand);">${solvedToday}/${state.targetDailyGoal} (${pct}%)</span>
            </div>
            <div class="bar-track" style="margin:0;"><div class="bar-fill ${pct >= 100 ? 'high' : 'mid'}" style="width:${pct}%;"></div></div>
          </div>
          <div style="display:flex;justify-content:flex-end;">
            <button type="button" class="btn btn-primary btn-sm" id="btnStreakPracticeNow">🚀 ${fn.t('Practice Daily Target', 'दैनिक लक्ष्य अभ्यास')}</button>
          </div>
        </div>
      </div>
    `;
  }

  function portalSyncOnboardingSubjects(draftObj) {
    if (!draftObj) return;
    if (_sharedResolveSubjectsForStream) {
      draftObj.enabledSubjects = _sharedResolveSubjectsForStream(
        draftObj.classLevel || '12th',
        draftObj.board || 'BSEB',
        draftObj.stream || 'pcmb',
        draftObj.languageSubject || 'hindi',
        draftObj.enabledSubjects || []
      );
    } else {
      const sfx = fn.portalClassSuffix(draftObj.classLevel, draftObj.board);
      const mapped = Array.from(new Set((draftObj.enabledSubjects || []).map(function (id) { return fn.baseSubjectIdPortal(id) + sfx; })));
      draftObj.enabledSubjects = mapped.length > 0 ? mapped : ['biology', 'physics', 'chemistry', 'mathematics', 'english', 'hindi'].map(function (id) { return id + sfx; });
    }
    if (_sharedPickDefaultTrackForProfile && _sharedGetTracksForProfile) {
      const validTracks = _sharedGetTracksForProfile(draftObj.classLevel || '12th', draftObj.board || 'BSEB', draftObj.goalCategory || 'board');
      if (!validTracks.some(function (tr) { return tr.id === draftObj.targetTrackId; })) {
        draftObj.targetTrackId = _sharedPickDefaultTrackForProfile(draftObj.classLevel || '12th', draftObj.board || 'BSEB', draftObj.goalCategory || 'board');
      }
    }
  }

  function renderPortalOnboardingWizardHtml() {
    if (!state.portalOnboardingOpen) return '';
    if (fn.isPortalAuthGateRequired()) return '';
    const step = state.portalOnboardingStep;
    const d = state.portalOnboardingDraft;
    const obT = (en, hi) => (d.studyMedium === 'en' ? en : hi);
    const totalSteps = 3;
    const progressPct = Math.round((step / totalSteps) * 100);
    const obSfx = fn.portalClassSuffix(d.classLevel, d.board);
    const isUnder10Ob = d.classLevel === '6th' || d.classLevel === '7th' || d.classLevel === '8th' || d.classLevel === '9th' || d.classLevel === '10th';
    const subOpts = isUnder10Ob ? [
      { id: `science${obSfx}`, lbl: obT('🔬 Science', '🔬 विज्ञान') },
      { id: `mathematics${obSfx}`, lbl: obT('📐 Mathematics', '📐 गणित') },
      { id: `social_science${obSfx}`, lbl: obT('🌍 Social Science', '🌍 सामाजिक विज्ञान') },
      { id: `english${obSfx}`, lbl: obT('📘 English', '📘 अंग्रेज़ी') },
      { id: `hindi${obSfx}`, lbl: obT('📙 Hindi', '📙 हिंदी') },
      { id: `urdu${obSfx}`, lbl: obT('📗 Urdu (اردو)', '📗 उर्दू (اردو)') }
    ] : [
      { id: `biology${obSfx}`, lbl: obT('🧬 Biology', '🧬 जीव विज्ञान') },
      { id: `mathematics${obSfx}`, lbl: obT('📐 Mathematics', '📐 गणित') },
      { id: `physics${obSfx}`, lbl: obT('⚡ Physics', '⚡ भौतिकी') },
      { id: `chemistry${obSfx}`, lbl: obT('🧪 Chemistry', '🧪 रसायन विज्ञान') },
      { id: `english${obSfx}`, lbl: obT('📘 English', '📘 अंग्रेज़ी') },
      { id: `hindi${obSfx}`, lbl: obT('📙 Hindi', '📙 हिंदी') },
      { id: `urdu${obSfx}`, lbl: obT('📗 Urdu (اردو)', '📗 उर्दू (اردو)') }
    ];
    const goalOpts = [
      { id: 'board', title: obT('🏫 School Boards (Class 6–12)', '🏫 स्कूल बोर्ड (कक्षा 6–12)'), sub: 'BSEB · CBSE · ICSE · State Board' },
      { id: 'entrance', title: obT('🔬 Entrance: NEET / JEE / IAT / CUET', '🔬 प्रवेश परीक्षा: NEET / JEE / IAT / CUET'), sub: obT('Class 11–12+ Competitive Entrance', 'कक्षा 11–12+ प्रवेश तैयारी') },
      { id: 'competitive', title: obT('🏆 Competitive: Olympiads / JNVST / NTSE', '🏆 प्रतियोगी: ओलंपियाड / JNVST / NTSE'), sub: obT('Class 6–10 Scholarship & Exam Tracks', 'छात्रवृत्ति एवं प्रतियोगी परीक्षा') }
    ];
    const boardOpts = ['BSEB', 'CBSE', 'ICSE', 'State Board'];
    const classOpts = ['12th', '11th', '10th', '9th', '8th', '7th', '6th'];
    const streamOpts = isUnder10Ob ? [] : [
      { id: 'pcmb', lbl: 'PCMB' },
      { id: 'pcm', lbl: 'PCM' },
      { id: 'pcb', lbl: 'PCB' },
      { id: 'custom', lbl: obT('Custom', 'कस्टम') }
    ];
    const obTracks = _sharedGetTracksForProfile ? _sharedGetTracksForProfile(d.classLevel || '12th', d.board || 'BSEB', d.goalCategory || 'board') : [];
    const obAutoFetchOn = _sharedIsOfficialNoticeAutofetchEligible
      ? _sharedIsOfficialNoticeAutofetchEligible({ classLevel: d.classLevel || '12th', board: d.board || 'BSEB', goalCategory: d.goalCategory || 'board', targetTrackId: d.targetTrackId || '' })
      : true;
    const obDistricts = ['Patna', 'Gaya', 'Muzaffarpur', 'Bhagalpur', 'Darbhanga', 'Purnia', 'Samastipur', 'Begusarai', 'Saran', 'Nalanda', 'Vaishali', 'Rohtas', 'Munger', 'East Champaran', 'West Champaran', 'Madhubani', 'Siwan', 'Gopalganj', 'Saharsa', 'Katihar', 'Bhojpur', 'Aurangabad', 'New Delhi', 'Bengaluru', 'Kota', 'Prayagraj', 'Other / India'];
    const qGoal = Math.max(10, Math.min(60, Number(d.dailyTargetGoal) || 10));
    const cGoal = Math.max(5, Math.min(40, Number(d.cardsGoal) || 5));
    const chGoal = Math.max(1, Math.min(3, Number(d.chaptersGoal) || 1));
    const estMins = Math.round(qGoal * 1.1 + cGoal * 0.5 + chGoal * 15);
    const tierLbl = qGoal >= 50 ? obT('🏆 Rank-1 Sprint', '🏆 रैंक-1 स्प्रिंट')
      : qGoal >= 35 ? obT('🔥 Topper 90%+', '🔥 टॉपर 90%+')
      : qGoal >= 20 ? obT('🎯 Board 85%+', '🎯 बोर्ड 85%+')
      : obT('🌱 Gentle Starter', '🌱 हल्की शुरुआत');

    let body = '';
    if (step === 1) {
      body = `
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:10px;">
          ${fn.renderPortalAvatarSvg(d.studentAvatar || 'scholar')}
          <div style="min-width:0;">
            <div class="onboarding-title" style="margin-bottom:2px;">${obT('Welcome to AbhyasOS! Build Your Profile', 'AbhyasOS में स्वागत है! प्रोफ़ाइल बनाएँ')}</div>
            <div class="onboarding-sub" style="margin-bottom:0;">${obT('Enter your name, city/district, and study medium.', 'अपना नाम, ज़िला/शहर और अध्ययन माध्यम चुनें।')}</div>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1.2fr 0.8fr;gap:8px;">
          <div>
            <label style="display:block;font-size:11px;font-weight:800;color:var(--muted);margin-bottom:4px;">${obT('Full Name', 'पूरा नाम')}</label>
            <input type="text" id="inputPortalObName" maxlength="48" value="${fn.esc(d.studentName)}" placeholder="${obT('Your full name', 'आपका पूरा नाम')}" style="width:100%;min-height:40px;padding:8px 10px;border-radius:11px;border:1.5px solid var(--brand);background:var(--bg);color:var(--ink);font:inherit;font-size:14px;font-weight:700;" />
          </div>
          <div>
            <label style="display:block;font-size:11px;font-weight:800;color:var(--muted);margin-bottom:4px;">${obT('District / City', 'ज़िला / शहर')}</label>
            <select id="selectPortalObDistrict" style="width:100%;min-height:40px;padding:8px 8px;border-radius:11px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:13px;font-weight:700;">
              ${obDistricts.map(dist => `<option value="${fn.esc(dist)}" ${(d.studentDistrict || 'Patna') === dist ? 'selected' : ''}>${fn.esc(dist)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div style="font-size:11px;font-weight:800;color:var(--muted);margin-top:10px;">${obT('Study Medium', 'अध्ययन माध्यम')}</div>
        <div class="onboarding-choice-grid">
          <button type="button" class="onboarding-choice-btn ${d.studyMedium === 'en' ? 'active' : ''}" data-p-ob-med="en"><strong>English Medium</strong><span style="display:block;font-size:10.8px;color:var(--muted);margin-top:2px;">NCERT Science, PYQs &amp; Entrance Notes</span></button>
          <button type="button" class="onboarding-choice-btn ${d.studyMedium === 'hi' ? 'active' : ''}" data-p-ob-med="hi"><strong>हिंदी माध्यम</strong><span style="display:block;font-size:10.8px;color:var(--muted);margin-top:2px;">हिंदी साइंस नोट्स, PYQ व व्याख्या</span></button>
        </div>
      `;
    } else if (step === 2) {
      body = `
        <div class="onboarding-title">🎯 ${obT('Goal, Board, Class & Exam Track', 'लक्ष्य, बोर्ड, कक्षा और परीक्षा ट्रैक')}</div>
        <div class="onboarding-sub">${obT('Select your pathway, class (6–12), exam track & subjects.', 'अपना लक्ष्य वर्ग, कक्षा (6–12), परीक्षा ट्रैक और विषय चुनें।')}</div>
        <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:8px;">
          ${goalOpts.map(function (g) {
            return `<button type="button" class="onboarding-choice-btn ${d.goalCategory === g.id ? 'active' : ''}" data-p-ob-goal="${g.id}"><strong>${fn.esc(g.title)}</strong><span style="display:block;font-size:10.6px;color:var(--muted);margin-top:2px;">${fn.esc(g.sub)}</span></button>`;
          }).join('')}
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
          <div>
            <div style="font-size:11px;font-weight:800;color:var(--muted);margin-bottom:4px;">${obT('Board', 'बोर्ड')}</div>
            <div style="display:flex;gap:4px;flex-wrap:wrap;">
              ${boardOpts.map(function (b) {
                return `<button type="button" class="btn btn-sm ${d.board === b ? 'btn-primary' : ''}" data-p-ob-board="${b}">${fn.esc(b)}</button>`;
              }).join('')}
            </div>
          </div>
          <div>
            <div style="font-size:11px;font-weight:800;color:var(--muted);margin-bottom:4px;">${obT('Class', 'कक्षा')}</div>
            <div style="display:flex;gap:4px;flex-wrap:wrap;">
              ${classOpts.map(function (c) {
                return `<button type="button" class="btn btn-sm ${d.classLevel === c ? 'btn-primary' : ''}" data-p-ob-class="${c}">${fn.esc(c)}</button>`;
              }).join('')}
            </div>
          </div>
        </div>
        ${obTracks.length > 0 ? `
          <div style="margin-bottom:8px;">
            <div style="font-size:11px;font-weight:800;color:var(--muted);margin-bottom:4px;">🧭 ${obT('Target Exam Track', 'लक्ष्य परीक्षा ट्रैक')}</div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;">
              ${obTracks.map(tr => `<button type="button" class="btn btn-sm ${d.targetTrackId === tr.id ? 'btn-primary' : ''}" data-p-ob-track="${fn.esc(tr.id)}">${fn.esc(obT(tr.labelEn, tr.labelHi))}</button>`).join('')}
            </div>
          </div>
        ` : ''}
        ${streamOpts.length > 0 ? `
          <div style="margin-bottom:8px;">
            <div style="font-size:11px;font-weight:800;color:var(--muted);margin-bottom:4px;">🧪 ${obT('Stream', 'संकाय')}</div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;">
              ${streamOpts.map(st => `<button type="button" class="btn btn-sm ${(d.stream || 'pcmb') === st.id ? 'btn-primary' : ''}" data-p-ob-stream="${st.id}">${fn.esc(st.lbl)}</button>`).join('')}
            </div>
          </div>
        ` : ''}
        <div style="font-size:11px;font-weight:800;color:var(--muted);margin-bottom:4px;">⚛️ ${obT('Active Subjects', 'सक्रिय विषय')}</div>
        <div class="onboarding-choice-grid">
          ${subOpts.map(s => `<button type="button" class="onboarding-choice-btn ${d.enabledSubjects.includes(s.id) ? 'active' : ''}" data-p-ob-sub="${s.id}"><strong>${d.enabledSubjects.includes(s.id) ? '✓ ' : ''}${fn.esc(s.lbl)}</strong></button>`).join('')}
        </div>
        <div style="margin-top:8px;padding:7px 10px;border-radius:10px;font-size:11px;font-weight:700;background:${obAutoFetchOn ? 'rgba(16,185,129,0.10)' : 'rgba(100,116,139,0.12)'};color:${obAutoFetchOn ? '#10b981' : 'var(--muted)'};">
          ${obAutoFetchOn
            ? obT('🔔 Official Board/Exam Notices Auto-Fetch: ACTIVE (Class 9–12 / CBSE / BSEB / Competition)', '🔔 आधिकारिक बोर्ड/परीक्षा सूचना ऑटो-फ़ेच: सक्रिय (कक्षा 9–12 / CBSE / BSEB / प्रतियोगी)')
            : obT('🔕 Official Notice Auto-Fetch: OFF for regular Class 6–8 school tracks (switch to Competition to enable)', '🔕 आधिकारिक सूचना ऑटो-फ़ेच: सामान्य कक्षा 6–8 के लिए बंद (सक्रिय करने हेतु प्रतियोगी चुनें)')}
        </div>
      `;
    } else {
      body = `
        <div class="onboarding-title">🌱 ${obT('Your Lightweight Starter Goal', 'आपका हल्का स्टार्टर लक्ष्य')}</div>
        <div class="onboarding-sub">${obT('Chhoti shuruaat, roz consistency. Theme AbhyasOS Obsidian Dark rahega — Settings se Studio Light ya koi bhi theme badal sakte ho.', 'छोटी शुरुआत, रोज़ consistency। Theme AbhyasOS Obsidian Dark रहेगा — Settings से Studio Light या अन्य थीम चुनें।')}</div>
        <div class="ob-slider-card">
          <div class="ob-slider-header">
            <span class="ob-slider-title">🎯 ${obT('Daily Practice Questions', 'दैनिक अभ्यास प्रश्न')}</span>
            <span class="ob-slider-val" id="pObValQuestions">${qGoal} ${obT('Qs/day', 'प्रश्न/दिन')}</span>
          </div>
          <input type="range" class="ob-range-input" id="sliderPortalObQuestions" min="10" max="60" step="5" value="${qGoal}" />
        </div>
        <div class="ob-slider-card">
          <div class="ob-slider-header">
            <span class="ob-slider-title">⚡ ${obT('Revision Flashcards', 'रिवीजन फ्लैशकार्ड')}</span>
            <span class="ob-slider-val" id="pObValCards">${cGoal} ${obT('cards/day', 'कार्ड/दिन')}</span>
          </div>
          <input type="range" class="ob-range-input" id="sliderPortalObCards" min="5" max="40" step="5" value="${cGoal}" />
        </div>
        <div class="ob-slider-card">
          <div class="ob-slider-header">
            <span class="ob-slider-title">📖 ${obT('Unread Chapters Goal', 'अपठित अध्याय लक्ष्य')}</span>
            <span class="ob-slider-val" id="pObValChapters">${chGoal} ${obT('ch/day', 'अध्याय/दिन')}</span>
          </div>
          <input type="range" class="ob-range-input" id="sliderPortalObChapters" min="1" max="3" step="1" value="${chGoal}" />
        </div>
        <div class="ob-tier-banner">
          <span id="pObTierLabel">${tierLbl}</span>
          <span id="pObEstTime">⏱ ~${estMins} ${obT('min / day', 'मिनट / दिन')}</span>
        </div>
      `;
    }
    return `
      <div class="onboarding-backdrop" id="portalOnboardingBackdrop">
        <div class="onboarding-modal">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <span style="font-size:11px;font-weight:900;color:var(--brand);">${obT(`STEP ${step} OF ${totalSteps}`, `चरण ${step} / ${totalSteps}`)} · ${progressPct}%</span>
            <button type="button" class="btn btn-sm" id="btnPortalObSkip">${obT('Skip', 'छोड़ें')}</button>
          </div>
          <div class="onboarding-progress-track"><div class="onboarding-progress-fill" style="width:${progressPct}%;"></div></div>
          ${step === 1 ? `
            <div style="margin:10px 0 12px;padding:12px;border-radius:12px;border:1.5px solid rgba(37,99,235,0.28);background:rgba(37,99,235,0.06);">
              ${state.portalGoogleAuth && state.portalGoogleAuth.signedIn ? `
                <div style="font-size:12.5px;font-weight:800;color:#16a34a;">✓ ${obT('Signed in as', 'लॉगिन है:')} ${fn.esc(state.portalGoogleAuth.email || state.portalGoogleAuth.displayName || 'Student')}</div>
              ` : `
                <div style="font-size:12.5px;font-weight:900;color:var(--ink);margin-bottom:4px;">☁️ ${obT('Save your study progress in Cloud', 'अपनी पढ़ाई का प्रोग्रेस क्लाउड में सेव करें')}</div>
                <div style="font-size:11.5px;color:var(--muted);margin-bottom:10px;">${obT('Sign in with Google so your chapters, XP, and tests stay safe across devices.', 'Google से लॉगिन करें ताकि आपके अध्याय, XP और टेस्ट सुरक्षित रहें।')}</div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-primary btn-sm" id="btnPortalObGoogleSignIn" style="flex:1;">🔐 ${obT('Continue with Google', 'Google से लॉगिन करें')}</button>
                  <button type="button" class="btn btn-sm" id="btnPortalObOtherAuth">${obT('Other options', 'अन्य विकल्प')}</button>
                </div>
              `}
            </div>
          ` : ''}
          <div class="onboarding-step-stage dir-${state.portalOnboardingStepDir}">${body}</div>
          <div class="onboarding-footer">
            ${step > 1 ? `<button type="button" class="btn btn-sm" id="btnPortalObPrev">← ${obT('Back', 'पीछे')}</button>` : '<span></span>'}
            <div style="display:flex;gap:8px;align-items:center;">
              ${step < totalSteps ? `<button type="button" class="btn btn-primary btn-sm" id="btnPortalObNext">${obT('Continue →', 'आगे बढ़ें →')}</button>` : `<button type="button" class="btn btn-primary btn-sm" id="btnPortalObFinish">✓ ${obT('Start Studying', 'शुरू करें')}</button>`}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderPortalTargetWizardControlsHtml(subs, isModal) {
    const p = state.portalTargetPlan;
    return `
      <div class="target-wizard-panel">
        <div class="target-wizard-step-label">1. ${fn.t('Quick Pace Preset', 'त्वरित अभ्यास गति')}</div>
        <div class="target-wizard-chips">
          <button type="button" class="target-wizard-chip ${p.pacePreset === 'sprint' ? 'active' : ''}" data-ptw-preset="sprint">⚡ ${fn.t('30m Sprint (15Q)', '30m स्प्रिंट (15Q)')}</button>
          <button type="button" class="target-wizard-chip ${p.pacePreset === 'standard' ? 'active' : ''}" data-ptw-preset="standard">🎯 ${fn.t('60m Standard (25Q)', '60m मानक (25Q)')}</button>
          <button type="button" class="target-wizard-chip ${p.pacePreset === 'topper' ? 'active' : ''}" data-ptw-preset="topper">🏆 ${fn.t('90m Topper (40Q)', '90m टॉपर (40Q)')}</button>
        </div>
        <div class="target-wizard-step-label">2. ${fn.t('Focus Subject', 'आज का मुख्य विषय')}</div>
        <div class="target-wizard-chips">
          <button type="button" class="target-wizard-chip ${p.focusSubjectId === 'auto' ? 'active' : ''}" data-ptw-sub="auto">✨ ${fn.t('Auto', 'ऑटो')}</button>
          ${subs.map(s => `<button type="button" class="target-wizard-chip ${p.focusSubjectId === s.id ? 'active' : ''}" data-ptw-sub="${fn.esc(s.id)}">${fn.esc(fn.subjectShortLabel(s))}</button>`).join('')}
        </div>
        <div class="target-wizard-step-label">3. ${fn.t('Daily Volume & Layer', 'दैनिक लक्ष्य व स्तर')}</div>
        <div class="target-wizard-chips">
          ${[1, 2, 3].map(n => `<button type="button" class="target-wizard-chip ${p.chaptersGoal === n ? 'active' : ''}" data-ptw-ch="${n}">${n} Ch</button>`).join('')}
          ${[10, 20, 30].map(n => `<button type="button" class="target-wizard-chip ${p.cardsGoal === n ? 'active' : ''}" data-ptw-cards="${n}">${n} ${fn.t('Cards', 'कार्ड')}</button>`).join('')}
          ${[15, 25, 40, 60].map(n => `<button type="button" class="target-wizard-chip ${p.questionsGoal === n ? 'active' : ''}" data-ptw-qs="${n}">${n} Q</button>`).join('')}
        </div>
        <div class="target-wizard-chips">
          ${[0, 1, 2, 3, 4].map(l => `<button type="button" class="target-wizard-chip ${p.practiceLayer === l ? 'active' : ''}" data-ptw-layer="${l}">${fn.esc(fn.getPortalTargetLayerLabel(l))}</button>`).join('')}
        </div>
        <div style="display:flex;justify-content:flex-end;">
          <button type="button" class="btn btn-primary btn-sm" id="${isModal ? 'btnPortalApplyTargetModal' : 'btnPortalSaveTargetWizard'}">✓ ${fn.t('Apply Target Plan', 'लक्ष्य योजना लागू करें')}</button>
        </div>
      </div>
    `;
  }

  function renderPortalTargetModalHtml(subs, completedMap, stepsDone, chDone, cardsDone, step1Done, step2Done, step3Done) {
    if (!state.portalTargetModalOpen) return '';
    const p = state.portalTargetPlan;
    const targetSubObj = fn.getPortalAutoShuffledSubject(subs, completedMap) || subs[0];
    const cdChs = (targetSubObj && targetSubObj.chapterSummaries) ? targetSubObj.chapterSummaries : [];
    const nextUnreadCh = cdChs.find(c => !completedMap[`${targetSubObj.id}_${c.id}`]) || cdChs[0];
    const dueTodayCnt = fn.buildDueQueuePortal().length;
    const step1Pct = Math.min(100, Math.round((chDone / p.chaptersGoal) * 100));
    const step2Pct = Math.min(100, Math.round((cardsDone / p.cardsGoal) * 100));
    return `
      <div class="onboarding-backdrop" id="portalTargetBackdrop">
        <div class="onboarding-modal">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
            <div style="font-size:15px;font-weight:900;">🎯 ${fn.t("Today's 3-Step Target", 'आज का 3-चरणीय लक्ष्य')} (${stepsDone}/3)</div>
            <button type="button" class="btn btn-sm" id="btnClosePortalTarget">✕</button>
          </div>
          <div style="font-size:11.2px;color:var(--muted);margin-bottom:10px;">
            🔀 ${fn.t('Auto-Shuffle Focus:', 'ऑटो-शफ़ल विषय:')} <strong style="color:var(--brand);">${fn.esc(targetSubObj ? fn.subjectShortLabel(targetSubObj) : 'Biology')}</strong>
          </div>
          <div class="target-steps-timeline">
            <div class="target-step-card ${step1Done ? 'done' : ''}">
              <span class="target-step-badge">${step1Done ? '✓' : '1'}</span>
              <div class="target-step-body">
                <div class="target-step-title"><span>${fn.t(`Read ${p.chaptersGoal} Unread Chapter`, `${p.chaptersGoal} अपठित अध्याय पढ़ें`)}</span><span style="font-size:10.8px;color:var(--brand);">${chDone}/${p.chaptersGoal}</span></div>
                <div class="target-step-sub">${fn.esc(nextUnreadCh ? `${targetSubObj ? fn.formatSubjectName(targetSubObj) : ''} · Ch ${nextUnreadCh.id}: ${fn.chapterDisplayTitle(nextUnreadCh, fn.useEnglishFor(targetSubObj ? targetSubObj.id : 'biology'))}` : fn.t('All chapters read!', 'सभी अध्याय पूर्ण!'))}</div>
                <div class="target-step-mini-bar"><div class="target-step-mini-fill" style="width:${step1Pct}%;"></div></div>
              </div>
              <button type="button" class="btn btn-sm" id="btnPortalDaily1" data-dt-sub="${fn.esc(targetSubObj ? targetSubObj.id : 'biology')}" data-dt-ch="${nextUnreadCh ? nextUnreadCh.id : 1}">📖 ${fn.t('Open', 'खोलें')}</button>
            </div>

            <div class="target-step-card ${step2Done ? 'done' : ''}">
              <span class="target-step-badge">${step2Done ? '✓' : '2'}</span>
              <div class="target-step-body">
                <div class="target-step-title"><span>${fn.t(`Revise ${p.cardsGoal} Weak / Due Cards`, `${p.cardsGoal} कमजोर / देय कार्ड`)}</span><span style="font-size:10.8px;color:var(--brand);">${cardsDone}/${p.cardsGoal}</span></div>
                <div class="target-step-sub">${dueTodayCnt > 0 ? `⏰ ${dueTodayCnt} ${fn.t('Due Today', 'आज देय')}` : fn.t('Active recall flashcards & NCERT definitions', 'फ्लैशकार्ड व NCERT परिभाषाएँ')}</div>
                <div class="target-step-mini-bar"><div class="target-step-mini-fill" style="width:${step2Pct}%;"></div></div>
              </div>
              <button type="button" class="btn btn-sm ${dueTodayCnt > 0 && !step2Done ? 'btn-primary' : ''}" id="btnPortalDaily2" data-dt-sub="${fn.esc(targetSubObj ? targetSubObj.id : 'biology')}">⚡ ${dueTodayCnt > 0 ? fn.t('Due', 'देय') : fn.t('Start', 'शुरू')}</button>
            </div>

            <div class="target-step-card ${step3Done ? 'done' : ''}">
              <span class="target-step-badge">${step3Done ? '✓' : '3'}</span>
              <div class="target-step-body">
                <div class="target-step-title"><span>${fn.t(`${p.questionsGoal}-Q Target Practice`, `${p.questionsGoal}-प्रश्न टारगेट अभ्यास`)}</span><span style="font-size:10.8px;color:var(--brand);">${step3Done ? fn.t('Done', 'पूर्ण') : fn.esc(fn.getPortalTargetLayerLabel(p.practiceLayer))}</span></div>
                <div class="target-step-sub">${step3Done ? fn.t('Completed today · launch more anytime', 'आज पूर्ण · और अभ्यास शुरू करें') : fn.t('Anti-repetition NCERT & PYQ drill', 'बिना दोहराव NCERT व PYQ अभ्यास')}</div>
                <div class="target-step-mini-bar"><div class="target-step-mini-fill" style="width:${step3Done ? 100 : 0}%;"></div></div>
              </div>
              <button type="button" class="btn btn-sm btn-primary" id="btnPortalDaily3" data-dt-sub="${fn.esc(targetSubObj ? targetSubObj.id : 'biology')}">🎯 ${fn.t('Launch', 'शुरू')}</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function launchInTestsTab(payload) {
    if (!payload || typeof payload !== 'object') {
      fn.showActionError('Test configuration is unavailable.');
      return;
    }
    if (window.AndroidBridge && window.AndroidBridge.launchTestFromDashboard) {
      window.AndroidBridge.launchTestFromDashboard(JSON.stringify(payload));
    } else {
      window.startConfiguredTest(JSON.stringify(payload));
    }
  }

  function bindDashboardEvents() {
    if (_sharedBindExamPackEvents) {
      _sharedBindExamPackEvents(document, {
        onTrackChange: function (tid) {
          state.portalExamPackTrackId = tid;
          try { window.localStorage.setItem('abhyasos_exam_pack_track_v1', tid); } catch (_e) {}
          fn.renderDashboard();
        },
        onOpenTab: function (tab) {
          try {
            const bridge = window.AndroidBridge;
            if (tab === 'notes' && bridge && bridge.openChapterNotes) {
              bridge.openChapterNotes(state.qrSubjectId || 'biology', 1);
            } else if (tab === 'revision' && bridge && bridge.openRevisionTab) {
              bridge.openRevisionTab(state.qrSubjectId || 'biology', 1);
            } else if (tab === 'tests') {
              const quickTestBtn = document.getElementById('btnPortalQuickLiveTest');
              if (quickTestBtn) quickTestBtn.click();
            }
          } catch (_e) {}
        },
        onOpenNotes: function (subjectId, chapterId) {
          try {
            const bridge = window.AndroidBridge;
            if (bridge && bridge.openChapterNotes) bridge.openChapterNotes(subjectId, chapterId);
          } catch (_e) {}
        },
        onOpenRevision: function (subjectId) {
          try {
            const bridge = window.AndroidBridge;
            if (bridge && bridge.openRevisionTab) bridge.openRevisionTab(subjectId, 1);
          } catch (_e) {}
        },
        onQuestionMistakes: function (items) {
          try {
            (items || []).forEach(function (it) { fn.recordMistakeMcq(it.subjectId, it.chapterId, it, null); });
          } catch (_e) {}
        },
        onDataChanged: function () { fn.renderDashboard(); },
        teamTransport: fn.portalTeamTransport,
      });
    }
    const portalNoticesEntryBtn = document.getElementById('btnPortalOpenNoticesPage');
    if (portalNoticesEntryBtn) {
      portalNoticesEntryBtn.onclick = function () { fn.renderNoticesView(); };
    }
    void (async function () {
      try {
        const badgeEl = document.querySelector('[data-portal-notices-badge]');
        if (!badgeEl) return;
        let total = 0;
        try {
          if (window.AndroidBridge && window.AndroidBridge.getUnreadNoticesCount) total += Number(window.AndroidBridge.getUnreadNoticesCount() || 0);
        } catch (e) {}
        const seen = new Set();
        try { JSON.parse(window.localStorage.getItem('abhyasos_feed_notices_seen_v1') || '[]').forEach(function (u) { seen.add(u); }); } catch (e) {}
        const feeds = await Promise.allSettled([
          state.portalJeeFeedCache ? Promise.resolve(state.portalJeeFeedCache) : fn.portalFetchOfficialFeed('JEE'),
          state.portalNeetFeedCache ? Promise.resolve(state.portalNeetFeedCache) : fn.portalFetchOfficialFeed('NEET'),
        ]);
        feeds.forEach(function (r) {
          if (r.status !== 'fulfilled') return;
          ((r.value && r.value.notifications) || []).forEach(function (n) { if (!seen.has(n.url)) total += 1; });
        });
        badgeEl.textContent = total > 0 ? ' (' + (total > 9 ? '9+' : total) + ')' : '';
      } catch (e) {}
    })();
    document.querySelectorAll('[data-official-feed-card]').forEach(function (el) {
      if (el.dataset.jeeFeedLoaded) return;
      el.dataset.jeeFeedLoaded = '1';
      const kind = el.dataset.kind === 'NEET' ? 'NEET' : 'JEE';
      (async function () {
        try {
          let feed = kind === 'NEET' ? state.portalNeetFeedCache : state.portalJeeFeedCache;
          if (!feed) {
            feed = await fn.portalFetchOfficialFeed(kind);
            if (kind === 'NEET') state.portalNeetFeedCache = feed;
            else state.portalJeeFeedCache = feed;
          }
          if (_sharedRenderJeeOfficialCardHtml) {
            el.outerHTML = _sharedRenderJeeOfficialCardHtml(feed, state.studyMedium === 'en', kind, { attempts: _sharedLoadAttempts ? _sharedLoadAttempts() : [], completedKeys: Object.keys(fn.loadCompletedChaptersMap()), examDates: _sharedLoadExamDates ? _sharedLoadExamDates() : {} });
            const newCard = document.querySelector('[data-official-feed-card]');
            if (newCard && _sharedBindExamPackEvents) {
              _sharedBindExamPackEvents(newCard, {
                onOpenNotes: function (subjectId, chapterId) {
                  try {
                    const bridge = window.AndroidBridge;
                    if (bridge && bridge.openChapterNotes) bridge.openChapterNotes(subjectId, chapterId);
                  } catch (_e) {}
                },
                onOpenRevision: function (subjectId) {
                  try {
                    const bridge = window.AndroidBridge;
                    if (bridge && bridge.openRevisionTab) bridge.openRevisionTab(subjectId, 1);
                  } catch (_e) {}
                },
                onOpenTab: function (tab) {
                  try {
                    const bridge = window.AndroidBridge;
                    if (tab === 'notes' && bridge && bridge.openChapterNotes) {
                      bridge.openChapterNotes(state.qrSubjectId || 'biology', 1);
                    } else if (tab === 'revision' && bridge && bridge.openRevisionTab) {
                      bridge.openRevisionTab(state.qrSubjectId || 'biology', 1);
                    } else if (tab === 'tests') {
                      const quickTestBtn = document.getElementById('btnPortalQuickLiveTest');
                      if (quickTestBtn) quickTestBtn.click();
                    }
                  } catch (_e) {}
                },
                onQuestionMistakes: function (items) {
                  try {
                    (items || []).forEach(function (it) { fn.recordMistakeMcq(it.subjectId, it.chapterId, it, null); });
                  } catch (_e) {}
                },
                teamTransport: fn.portalTeamTransport,
              });
            }
          }
        } catch (_e) {}
      })();
    });
    document.querySelectorAll('[data-cd-year]').forEach(btn => {
      btn.onclick = function () {
        const yr = Number(this.getAttribute('data-cd-year'));
        if (Number.isFinite(yr) && yr >= 2027) {
          state.countdownExamYear = yr;
          fn.renderDashboard();
        }
      };
    });

    document.querySelectorAll('[data-cd-sub]').forEach(btn => {
      btn.onclick = function () {
        const sid = this.getAttribute('data-cd-sub');
        if (sid) {
          state.countdownSubjectId = sid;
          fn.renderDashboard();
        }
      };
    });

    document.querySelectorAll('[data-dash-trend-sub]').forEach(btn => {
      btn.onclick = function () {
        state.dashTrendSubject = this.getAttribute('data-dash-trend-sub') || 'all';
        fn.renderDashboard();
      };
    });
    document.querySelectorAll('[data-dash-analytics-tab]').forEach(btn => {
      btn.onclick = function () {
        state.dashAnalyticsTab = this.getAttribute('data-dash-analytics-tab') || 'mastery';
        fn.renderDashboard();
      };
    });
    document.querySelectorAll('[data-toggle-mastery-sub]').forEach(row => {
      row.onclick = function (e) {
        if (e && e.target && e.target.closest && e.target.closest('button, a, select')) return;
        const sid = this.getAttribute('data-toggle-mastery-sub') || '';
        state.dashExpandedMasterySub = state.dashExpandedMasterySub === sid ? '' : sid;
        fn.renderDashboard();
      };
    });
    document.querySelectorAll('[data-portal-unit-study]').forEach(btn => {
      btn.onclick = function (e) {
        if (e) e.stopPropagation();
        const sid = this.getAttribute('data-portal-unit-study') || 'biology';
        const cid = Number(this.getAttribute('data-portal-unit-ch') || 1);
        if (window.AndroidBridge && window.AndroidBridge.openChapterNotes) {
          window.AndroidBridge.openChapterNotes(sid, cid);
        }
      };
    });
    document.querySelectorAll('[data-portal-unit-quiz]').forEach(btn => {
      btn.onclick = function (e) {
        if (e) e.stopPropagation();
        const sid = this.getAttribute('data-portal-unit-quiz') || 'biology';
        const chIds = String(this.getAttribute('data-portal-unit-chs') || '').split(',').map(x => Number(x.trim())).filter(n => n > 0);
        const qCnt = Math.min(35, Math.max(15, chIds.length * 6));
        launchInTestsTab({ type: 'custom', subjectId: sid, chapterIds: chIds, mcqCount: qCnt, shortCount: 0, longCount: 0, durationMin: Math.max(15, qCnt), difficulty: 'board', practiceMode: 'instant' });
      };
    });
    const heroStreakBtn = document.getElementById('btnPortalHeroStreak');
    if (heroStreakBtn) heroStreakBtn.onclick = function () { fn.closeAllPortalModals(); state.portalStreakModalOpen = true; fn.renderDashboard(); };
    document.querySelectorAll('[data-portal-sub-notes]').forEach(b => {
      b.onclick = function () {
        const sid = this.getAttribute('data-portal-sub-notes') || 'biology';
        const cid = Number(this.getAttribute('data-portal-sub-ch') || 1);
        if (window.AndroidBridge && window.AndroidBridge.openChapterNotes) {
          window.AndroidBridge.openChapterNotes(sid, cid);
        }
      };
    });
    document.querySelectorAll('[data-portal-sub-practice]').forEach(b => {
      b.onclick = function () {
        const sid = this.getAttribute('data-portal-sub-practice') || 'biology';
        launchInTestsTab({ type: 'custom', subjectId: sid, chapterIds: [], mcqCount: state.portalTargetPlan.questionsGoal || 25, shortCount: 0, longCount: 0, durationMin: Math.max(15, state.portalTargetPlan.questionsGoal || 25), difficulty: 'board', practiceMode: 'instant' });
      };
    });
    const closeStreakBtn = document.getElementById('btnClosePortalStreak');
    if (closeStreakBtn) closeStreakBtn.onclick = function () { state.portalStreakModalOpen = false; fn.renderDashboard(); };
    const streakPracticeBtn = document.getElementById('btnStreakPracticeNow');
    if (streakPracticeBtn) {
      streakPracticeBtn.onclick = function () {
        state.portalStreakModalOpen = false;
        state.portalTargetModalOpen = true;
        fn.renderDashboard();
      };
    }
    const kpiTargetBtn = document.getElementById('btnPortalKpiTarget');
    if (kpiTargetBtn) kpiTargetBtn.onclick = function () { fn.closeAllPortalModals(); state.portalTargetModalOpen = true; fn.renderDashboard(); };
    const closeTargetBtn = document.getElementById('btnClosePortalTarget');
    if (closeTargetBtn) closeTargetBtn.onclick = function () { state.portalTargetModalOpen = false; fn.renderDashboard(); };
    const toggleWizBtn = document.getElementById('btnPortalToggleTargetWizard');
    if (toggleWizBtn) toggleWizBtn.onclick = function () { state.portalTargetWizardOpen = !state.portalTargetWizardOpen; fn.renderDashboard(); };
    document.querySelectorAll('[data-ptw-preset]').forEach(b => {
      b.onclick = function () {
        const p = this.getAttribute('data-ptw-preset');
        if (p === 'sprint') { state.portalTargetPlan.pacePreset = 'sprint'; state.portalTargetPlan.chaptersGoal = 1; state.portalTargetPlan.cardsGoal = 10; state.portalTargetPlan.questionsGoal = 15; }
        else if (p === 'topper') { state.portalTargetPlan.pacePreset = 'topper'; state.portalTargetPlan.chaptersGoal = 2; state.portalTargetPlan.cardsGoal = 30; state.portalTargetPlan.questionsGoal = 40; }
        else { state.portalTargetPlan.pacePreset = 'standard'; state.portalTargetPlan.chaptersGoal = 1; state.portalTargetPlan.cardsGoal = 20; state.portalTargetPlan.questionsGoal = 25; }
        fn.savePortalTargetPlan();
        fn.renderDashboard();
      };
    });
    document.querySelectorAll('[data-ptw-sub]').forEach(b => { b.onclick = function () { state.portalTargetPlan.focusSubjectId = this.getAttribute('data-ptw-sub') || 'auto'; fn.savePortalTargetPlan(); fn.renderDashboard(); }; });
    document.querySelectorAll('[data-ptw-ch]').forEach(b => { b.onclick = function () { state.portalTargetPlan.chaptersGoal = Number(this.getAttribute('data-ptw-ch') || 1); fn.savePortalTargetPlan(); fn.renderDashboard(); }; });
    document.querySelectorAll('[data-ptw-cards]').forEach(b => { b.onclick = function () { state.portalTargetPlan.cardsGoal = Number(this.getAttribute('data-ptw-cards') || 10); fn.savePortalTargetPlan(); fn.renderDashboard(); }; });
    document.querySelectorAll('[data-ptw-qs]').forEach(b => { b.onclick = function () { state.portalTargetPlan.questionsGoal = Number(this.getAttribute('data-ptw-qs') || 25); fn.savePortalTargetPlan(); fn.renderDashboard(); }; });
    document.querySelectorAll('[data-ptw-layer]').forEach(b => { b.onclick = function () { state.portalTargetPlan.practiceLayer = Number(this.getAttribute('data-ptw-layer') || 3); fn.savePortalTargetPlan(); fn.renderDashboard(); }; });
    const saveTwBtn = document.getElementById('btnPortalSaveTargetWizard');
    if (saveTwBtn) saveTwBtn.onclick = function () { fn.savePortalTargetPlan(); state.portalTargetWizardOpen = false; fn.renderDashboard(); };
    const applyTwModal = document.getElementById('btnPortalApplyTargetModal');
    if (applyTwModal) applyTwModal.onclick = function () { fn.savePortalTargetPlan(); state.portalTargetModalOpen = false; fn.renderDashboard(); };
    const launchTargetModal = document.getElementById('btnPortalTargetLaunchNow');
    if (launchTargetModal) {
      launchTargetModal.onclick = function () {
        state.portalTargetModalOpen = false;
        const sid = (state.portalTargetPlan.focusSubjectId && state.portalTargetPlan.focusSubjectId !== 'auto') ? state.portalTargetPlan.focusSubjectId : (state.countdownSubjectId || state.boardSubId || 'biology');
        const diffMap = { 0: 'board', 1: 'easy', 2: 'moderate', 3: 'board', 4: 'hard' };
        launchInTestsTab({ type: 'custom', subjectId: sid, chapterIds: [], mcqCount: state.portalTargetPlan.questionsGoal || 25, shortCount: 0, longCount: 0, durationMin: Math.max(15, state.portalTargetPlan.questionsGoal || 25), difficulty: diffMap[state.portalTargetPlan.practiceLayer] || 'board', practiceMode: 'instant' });
      };
    }
    const trendStartBtn = document.getElementById('btnPortalTrendStart');
    if (trendStartBtn) {
      trendStartBtn.onclick = function () {
        launchInTestsTab({ type: 'custom', subjectId: state.countdownSubjectId || state.boardSubId || 'biology', chapterIds: [], mcqCount: state.portalTargetPlan.questionsGoal || 25, shortCount: 0, longCount: 0, durationMin: 25, difficulty: 'board', practiceMode: 'instant' });
      };
    }
    document.querySelectorAll('[data-portal-weak-fix-sub]').forEach(b => {
      b.onclick = function () {
        const sid = this.getAttribute('data-portal-weak-fix-sub') || 'biology';
        const cid = Number(this.getAttribute('data-portal-weak-fix-ch') || 0);
        launchInTestsTab({ type: 'custom', subjectId: sid, chapterIds: cid > 0 ? [cid] : [], mcqCount: 15, shortCount: 0, longCount: 0, durationMin: 18, difficulty: 'board', practiceMode: 'instant' });
      };
    });
    const obNameEl = document.getElementById('inputPortalObName');
    if (obNameEl) obNameEl.oninput = function () { state.portalOnboardingDraft.studentName = this.value.slice(0, 48); };
    const obDistEl = document.getElementById('selectPortalObDistrict');
    if (obDistEl) obDistEl.onchange = function () { state.portalOnboardingDraft.studentDistrict = this.value || 'Patna'; };
    fn.bindPortalCommunityEvents();
    document.querySelectorAll('[data-p-ob-med]').forEach(b => { b.onclick = function () { state.portalOnboardingDraft.studyMedium = this.getAttribute('data-p-ob-med') === 'en' ? 'en' : 'hi'; fn.renderDashboard(); }; });
    document.querySelectorAll('[data-p-ob-goal]').forEach(b => { b.onclick = function () { state.portalOnboardingDraft.goalCategory = this.getAttribute('data-p-ob-goal') || 'board'; portalSyncOnboardingSubjects(state.portalOnboardingDraft); fn.renderDashboard(); }; });
    document.querySelectorAll('[data-p-ob-board]').forEach(b => { b.onclick = function () { state.portalOnboardingDraft.board = this.getAttribute('data-p-ob-board') || 'BSEB'; portalSyncOnboardingSubjects(state.portalOnboardingDraft); fn.renderDashboard(); }; });
    document.querySelectorAll('[data-p-ob-class]').forEach(b => { b.onclick = function () { state.portalOnboardingDraft.classLevel = this.getAttribute('data-p-ob-class') || '12th'; portalSyncOnboardingSubjects(state.portalOnboardingDraft); fn.renderDashboard(); }; });
    document.querySelectorAll('[data-p-ob-track]').forEach(b => { b.onclick = function () { state.portalOnboardingDraft.targetTrackId = this.getAttribute('data-p-ob-track') || ''; fn.renderDashboard(); }; });
    document.querySelectorAll('[data-p-ob-stream]').forEach(b => {
      b.onclick = function () {
        state.portalOnboardingDraft.stream = this.getAttribute('data-p-ob-stream') || 'pcmb';
        portalSyncOnboardingSubjects(state.portalOnboardingDraft);
        fn.renderDashboard();
      };
    });
    document.querySelectorAll('[data-p-ob-sub]').forEach(b => {
      b.onclick = function () {
        const sid = this.getAttribute('data-p-ob-sub');
        const set = new Set(state.portalOnboardingDraft.enabledSubjects);
        if (set.has(sid)) { if (set.size > 1) set.delete(sid); } else { set.add(sid); }
        state.portalOnboardingDraft.enabledSubjects = Array.from(set);
        state.portalOnboardingDraft.stream = 'custom';
        fn.renderDashboard();
      };
    });
    const syncPortalObIntensityReadout = function () {
      const isEnOb = state.portalOnboardingDraft.studyMedium === 'en';
      const qVal = Number(state.portalOnboardingDraft.dailyTargetGoal) || 10;
      const cVal = Number(state.portalOnboardingDraft.cardsGoal) || 5;
      const chVal = Number(state.portalOnboardingDraft.chaptersGoal) || 1;
      const elQ = document.getElementById('pObValQuestions');
      const elC = document.getElementById('pObValCards');
      const elCh = document.getElementById('pObValChapters');
      const elTier = document.getElementById('pObTierLabel');
      const elEst = document.getElementById('pObEstTime');
      if (elQ) elQ.textContent = `${qVal} ${isEnOb ? 'Qs/day' : 'प्रश्न/दिन'}`;
      if (elC) elC.textContent = `${cVal} ${isEnOb ? 'cards/day' : 'कार्ड/दिन'}`;
      if (elCh) elCh.textContent = `${chVal} ${isEnOb ? 'ch/day' : 'अध्याय/दिन'}`;
      const est = Math.round(qVal * 1.1 + cVal * 0.5 + chVal * 15);
      if (elTier) {
        elTier.textContent = qVal >= 50 ? (isEnOb ? '🏆 Rank-1 Sprint' : '🏆 रैंक-1 स्प्रिंट')
          : qVal >= 35 ? (isEnOb ? '🔥 Topper 90%+' : '🔥 टॉपर 90%+')
          : qVal >= 20 ? (isEnOb ? '🎯 Board 85%+' : '🎯 बोर्ड 85%+')
          : (isEnOb ? '🌱 Gentle Starter' : '🌱 हल्की शुरुआत');
      }
      if (elEst) elEst.textContent = `⏱ ~${est} ${isEnOb ? 'min / day' : 'मिनट / दिन'}`;
    };
    const slQ = document.getElementById('sliderPortalObQuestions');
    if (slQ) slQ.oninput = function () { state.portalOnboardingDraft.dailyTargetGoal = Number(this.value) || 10; syncPortalObIntensityReadout(); };
    const slC = document.getElementById('sliderPortalObCards');
    if (slC) slC.oninput = function () { state.portalOnboardingDraft.cardsGoal = Number(this.value) || 5; syncPortalObIntensityReadout(); };
    const slCh = document.getElementById('sliderPortalObChapters');
    if (slCh) slCh.oninput = function () { state.portalOnboardingDraft.chaptersGoal = Number(this.value) || 1; syncPortalObIntensityReadout(); };
    const obPrev = document.getElementById('btnPortalObPrev');
    if (obPrev) obPrev.onclick = function () { if (state.portalOnboardingStep > 1) { state.portalOnboardingStepDir = 'prev'; state.portalOnboardingStep--; fn.renderDashboard(); } };
    const obNext = document.getElementById('btnPortalObNext');
    if (obNext) obNext.onclick = function () { if (state.portalOnboardingStep < 3) { state.portalOnboardingStepDir = 'next'; state.portalOnboardingStep++; fn.renderDashboard(); } };
    const obGoogle = document.getElementById('btnPortalObGoogleSignIn');
    if (obGoogle) {
      obGoogle.onclick = function () {
        if (window.AndroidBridge && window.AndroidBridge.requestGoogleSignIn) window.AndroidBridge.requestGoogleSignIn();
      };
    }
    const obOtherAuth = document.getElementById('btnPortalObOtherAuth');
    if (obOtherAuth) {
      obOtherAuth.onclick = function () {
        state.portalAuthModalOpen = true;
        state.portalAuthError = '';
        fn.renderDashboard();
      };
    }
    const obSkip = document.getElementById('btnPortalObSkip');
    if (obSkip) {
      obSkip.onclick = function () {
        state.portalOnboardingOpen = false;
        try { localStorage.setItem(fn.PORTAL_OB_KEY, '1'); } catch (_e) {}
        if (window.AndroidBridge && window.AndroidBridge.setOnboardingDone) window.AndroidBridge.setOnboardingDone(true);
        fn.renderDashboard();
      };
    }
    const finishPortalOnboarding = function () {
      portalSyncOnboardingSubjects(state.portalOnboardingDraft);
      state.enabledSubjectsSet = new Set(state.portalOnboardingDraft.enabledSubjects);
      state.studyMedium = state.portalOnboardingDraft.studyMedium === 'en' ? 'en' : 'hi';
      state.modelPapers = [];
      state.practiceSetsCatalogCache = null;
      state.rawSubjectsIndex = [];
      if (state.portalOnboardingDraft.targetTrackId) state.portalExamPackTrackId = state.portalOnboardingDraft.targetTrackId;
      state.portalOnboardingOpen = false;
      state.portalStudentAvatar = state.portalOnboardingDraft.studentAvatar || 'scholar';
      const themeResOnb = fn.getPortalAllowedThemesResolution();
      let chosenTheme = fn.normalizePortalThemeId(
        (state.portalOnboardingDraft.themeMode && state.portalOnboardingDraft.themeMode !== 'system')
          ? state.portalOnboardingDraft.themeMode
          : ((window.AndroidBridge && window.AndroidBridge.getThemeMode && window.AndroidBridge.getThemeMode()) || 'abhyas-dark')
      );
      if (themeResOnb.pickerAllowed && themeResOnb.allowedThemes.length > 0 && themeResOnb.allowedThemes.indexOf(chosenTheme) === -1) {
        chosenTheme = themeResOnb.defaultTheme || 'abhyas-dark';
      }
      state.portalOnboardingDraft.themeMode = chosenTheme;
      fn.applyAppAppearance(chosenTheme, '', true);
      state.targetDailyGoal = state.portalOnboardingDraft.dailyTargetGoal || 10;
      state.portalTargetPlan.questionsGoal = state.targetDailyGoal;
      state.portalTargetPlan.cardsGoal = state.portalOnboardingDraft.cardsGoal || 5;
      state.portalTargetPlan.chaptersGoal = state.portalOnboardingDraft.chaptersGoal || 1;
      state.portalTargetPlan.pacePreset = state.targetDailyGoal >= 35 ? 'topper' : state.targetDailyGoal <= 15 ? 'sprint' : 'standard';
      fn.savePortalTargetPlan();
      try {
        localStorage.setItem(fn.PORTAL_OB_KEY, '1');
        localStorage.setItem('bseb_daily_target_goal_v1', String(state.targetDailyGoal));
        localStorage.setItem('bseb_student_avatar_v1', state.portalStudentAvatar);
        localStorage.setItem('bseb_onboarding_profile_v1', JSON.stringify({
          goalCategory: state.portalOnboardingDraft.goalCategory,
          board: state.portalOnboardingDraft.board,
          classLevel: state.portalOnboardingDraft.classLevel,
          stream: state.portalOnboardingDraft.stream || 'pcmb',
          targetTrackId: state.portalOnboardingDraft.targetTrackId || '',
          district: state.portalOnboardingDraft.studentDistrict || 'Patna'
        }));
      } catch (_e) {}
      if (window.AndroidBridge && window.AndroidBridge.applyOnboardingWizardJson) {
        window.AndroidBridge.applyOnboardingWizardJson(JSON.stringify(state.portalOnboardingDraft));
      }
      fn.renderDashboard();
    };
    const obFinish = document.getElementById('btnPortalObFinish');
    if (obFinish) obFinish.onclick = finishPortalOnboarding;
    document.querySelectorAll('[data-portal-dismiss-note-sub]').forEach(b => {
      b.onclick = function () {
        fn.clearPortalInProgressNote(this.getAttribute('data-portal-dismiss-note-sub') || '', Number(this.getAttribute('data-portal-dismiss-note-ch') || 0));
        fn.renderDashboard();
      };
    });
    const btnResumeRev = document.getElementById('btnPortalResumeRev');
    if (btnResumeRev) {
      btnResumeRev.onclick = function () {
        const rev = fn.loadPortalInProgressRev();
        if (rev && window.AndroidBridge && window.AndroidBridge.openRevisionTab) {
          window.AndroidBridge.openRevisionTab(rev.subjectId || 'biology', rev.chapterId || 1);
        }
      };
    }
    const btnDismissRev = document.getElementById('btnPortalDismissRev');
    if (btnDismissRev) {
      btnDismissRev.onclick = function () {
        fn.clearPortalInProgressRev();
        fn.renderDashboard();
      };
    }
    const btnD1 = document.getElementById('btnPortalDaily1');
    if (btnD1) {
      btnD1.onclick = function () {
        state.portalTargetModalOpen = false;
        const sid = this.getAttribute('data-dt-sub') || 'biology';
        const cid = Number(this.getAttribute('data-dt-ch') || 1);
        if (window.AndroidBridge && window.AndroidBridge.openChapterNotes) {
          window.AndroidBridge.openChapterNotes(sid, cid);
        }
      };
    }
    const btnD2 = document.getElementById('btnPortalDaily2');
    if (btnD2) {
      btnD2.onclick = function () {
        state.portalTargetModalOpen = false;
        const sid = this.getAttribute('data-dt-sub') || 'biology';
        if (window.AndroidBridge && window.AndroidBridge.openRevisionTab) {
          window.AndroidBridge.openRevisionTab(sid, 1);
        }
      };
    }
    const btnD3 = document.getElementById('btnPortalDaily3');
    if (btnD3) {
      btnD3.onclick = function () {
        state.portalTargetModalOpen = false;
        const sid = this.getAttribute('data-dt-sub') || 'biology';
        const diffMap = { 0: 'board', 1: 'easy', 2: 'moderate', 3: 'board', 4: 'hard' };
        launchInTestsTab({
          type: 'custom',
          subjectId: sid,
          chapterIds: [],
          mcqCount: state.portalTargetPlan.questionsGoal || 25,
          shortCount: 0,
          longCount: 0,
          durationMin: Math.max(15, state.portalTargetPlan.questionsGoal || 25),
          difficulty: diffMap[state.portalTargetPlan.practiceLayer] || 'board',
          practiceMode: 'instant'
        });
      };
    }

    document.querySelectorAll('[data-dash-tab]').forEach(btn => {
      btn.onclick = function () {
        const next = this.getAttribute('data-dash-tab') || 'board';
        state.dashTab = next === 'custom' ? 'custom' : 'board';
        fn.renderDashboard();
      };
    });

    const btnToggleBuilder = document.getElementById('btnToggleCustomBuilder');
    if (btnToggleBuilder) {
      btnToggleBuilder.onclick = function () {
        state.builderExpanded = !state.builderExpanded;
        fn.renderDashboard();
      };
    }

    document.querySelectorAll('[data-bdiff]').forEach(btn => {
      btn.onclick = function () {
        state.builderDifficulty = this.getAttribute('data-bdiff');
        fn.renderDashboard();
      };
    });

    document.querySelectorAll('[data-bmode]').forEach(btn => {
      btn.onclick = function () {
        state.builderPracticeMode = this.getAttribute('data-bmode');
        fn.renderDashboard();
      };
    });

    const chSearch = document.getElementById('dashChSearch');
    if (chSearch) {
      _sharedBindImeSafeSearchInput(chSearch, function (val) {
        const pos = chSearch.selectionStart != null ? chSearch.selectionStart : val.length;
        state.builderChapterSearch = val;
        fn.renderDashboard();
        const el = document.getElementById('dashChSearch');
        if (el) {
          el.focus({ preventScroll: true });
          try { el.setSelectionRange(pos, pos); } catch (_e) {}
        }
      });
    }

    document.querySelectorAll('[data-toggle-ch]').forEach(btn => {
      btn.onclick = function () {
        const id = Number(this.getAttribute('data-toggle-ch'));
        if (state.builderSelectedChapters.has(id)) state.builderSelectedChapters.delete(id);
        else state.builderSelectedChapters.add(id);
        fn.renderDashboard();
      };
    });

    document.querySelectorAll('[data-quick-mcq]').forEach(btn => {
      btn.onclick = function () {
        state.builderMcqCount = Number(this.getAttribute('data-quick-mcq'));
        fn.renderDashboard();
      };
    });

    const sMcq = document.getElementById('sliderMcqCount');
    if (sMcq) sMcq.oninput = function () {
      state.builderMcqCount = Number(this.value);
      const lbl = document.getElementById('valMcqSlider');
      if (lbl) lbl.textContent = state.builderMcqCount + ' MCQs';
    };
    const sShort = document.getElementById('sliderShortCount');
    if (sShort) sShort.oninput = function () {
      state.builderShortCount = Number(this.value);
      const lbl = document.getElementById('valShortSlider');
      if (lbl) lbl.textContent = String(state.builderShortCount);
    };
    const sLong = document.getElementById('sliderLongCount');
    if (sLong) sLong.oninput = function () {
      state.builderLongCount = Number(this.value);
      const lbl = document.getElementById('valLongSlider');
      if (lbl) lbl.textContent = String(state.builderLongCount);
    };
    const sTimer = document.getElementById('sliderTimerMin');
    if (sTimer) sTimer.oninput = function () {
      state.builderDurationMin = Number(this.value);
      const lbl = document.getElementById('valTimerSlider');
      if (lbl) lbl.textContent = state.builderDurationMin + ' min';
    };

    document.querySelectorAll('[data-action]').forEach(btn => {
      btn.onclick = function () {
        const act = this.getAttribute('data-action');
        if (act === 'open-notes') {
          const sub = this.getAttribute('data-sub');
          const ch = Number(this.getAttribute('data-ch') || 1);
          if (window.AndroidBridge && window.AndroidBridge.openChapterNotes) {
            window.AndroidBridge.openChapterNotes(sub, ch);
          }
        } else if (act === 'apply-board-preset') {
          const bp = fn.getBoardBlueprint(state.builderSubjectId);
          state.builderSelectedChapters.clear();
          state.builderMcqCount = bp.mcqTotal;
          state.builderShortCount = bp.shortTotal;
          state.builderLongCount = bp.longTotal;
          state.builderDurationMin = bp.durationMin;
          state.builderDifficulty = 'board';
          state.builderPracticeMode = 'timed';
          fn.renderDashboard();
        } else if (act === 'ch-select-all') {
          const sub = fn.subjectSummaryById(state.builderSubjectId);
          state.builderSelectedChapters = new Set((sub && sub.chapterSummaries ? sub.chapterSummaries : []).map(c => c.id));
          fn.renderDashboard();
        } else if (act === 'ch-weak-only') {
          const stats = state.analytics.chapterStats || {};
          const weakIds = Object.values(stats)
            .filter(st => st && st.subjectId === state.builderSubjectId && st.total > 0 && (st.correct / st.total) < 0.75)
            .map(st => st.chapterId);
          if (weakIds.length > 0) {
            state.builderSelectedChapters = new Set(weakIds);
          } else {
            const sub = fn.subjectSummaryById(state.builderSubjectId);
            state.builderSelectedChapters = new Set((sub && sub.chapterSummaries ? sub.chapterSummaries.slice(0, 3) : []).map(c => c.id));
          }
          fn.renderDashboard();
        } else if (act === 'ch-clear') {
          state.builderSelectedChapters.clear();
          fn.renderDashboard();
        } else if (act === 'launch-custom-test') {
          const bp = fn.getBoardBlueprint(state.builderSubjectId);
          const isExactBoard = state.builderSelectedChapters.size === 0 && state.builderMcqCount >= bp.mcqTotal;
          launchInTestsTab({
            type: 'custom',
            subjectId: state.builderSubjectId,
            chapterIds: Array.from(state.builderSelectedChapters),
            mcqCount: state.builderMcqCount,
            shortCount: state.builderShortCount,
            longCount: state.builderLongCount,
            durationMin: state.builderDurationMin,
            difficulty: state.builderDifficulty,
            practiceMode: state.builderPracticeMode,
            officialPattern: isExactBoard
          });
        } else if (act === 'export-custom-pdf') {
          const subObj = fn.subjectSummaryById(state.builderSubjectId);
          const chIds = Array.from(state.builderSelectedChapters);
          const bp = fn.getBoardBlueprint(state.builderSubjectId);
          const isExactBoard = chIds.length === 0 && state.builderMcqCount >= bp.mcqTotal;
          const title = `Custom Question Paper — ${subObj ? subObj.nameHindi : state.builderSubjectId}` + (chIds.length ? ` (${chIds.length} Ch)` : ' (Full Syllabus)');
          const session = fn.buildQuestionPool(
            state.builderSubjectId,
            chIds,
            state.builderMcqCount,
            state.builderShortCount,
            state.builderLongCount,
            title,
            state.builderDurationMin,
            isExactBoard,
            state.builderDifficulty,
            'timed'
          );
          fn.printSessionAsA4Pdf(session);
        } else if (act === 'practice-subject') {
          const sub = this.getAttribute('data-sub');
          const bp = fn.getBoardBlueprint(sub);
          launchInTestsTab({
            type: 'custom',
            subjectId: sub,
            chapterIds: [],
            mcqCount: bp.mcqTotal,
            shortCount: bp.shortTotal,
            longCount: bp.longTotal,
            durationMin: bp.durationMin,
            difficulty: 'board',
            practiceMode: 'timed',
            officialPattern: true
          });
        } else if (act === 'launch-official-latest') {
          const paperId = this.getAttribute('data-paper-id') || 'bseb-biology-2026';
          launchInTestsTab({ type: 'model', paperId: paperId });
        } else if (act === 'browse-official-sets') {
          launchInTestsTab({ type: 'browse' });
        } else if (act === 'launch-pyq-vvi') {
          const sub = this.getAttribute('data-sub') || state.boardSubId || 'biology';
          launchInTestsTab({
            type: 'custom',
            subjectId: sub,
            chapterIds: [],
            mcqCount: 35,
            shortCount: 10,
            longCount: 3,
            durationMin: 60,
            difficulty: 'vvi',
            practiceMode: 'instant',
            officialPattern: false
          });
        } else if (act === 'launch-pyq-unique') {
          const sub = this.getAttribute('data-sub') || state.boardSubId || 'biology';
          launchInTestsTab({
            type: 'custom',
            subjectId: sub,
            chapterIds: [],
            mcqCount: 35,
            shortCount: 8,
            longCount: 2,
            durationMin: 60,
            difficulty: 'ncert',
            practiceMode: 'instant',
            officialPattern: false
          });
        } else if (act === 'launch-expected-2027') {
          const sub = this.getAttribute('data-sub') || state.boardSubId || 'biology';
          const bp = fn.getBoardBlueprint(sub);
          launchInTestsTab({
            type: 'custom',
            subjectId: sub,
            chapterIds: [],
            mcqCount: bp.mcqTotal,
            shortCount: bp.shortTotal,
            longCount: bp.longTotal,
            durationMin: bp.durationMin,
            difficulty: 'vvi',
            practiceMode: 'timed',
            officialPattern: true
          });
        } else if (act === 'practice-chapter') {
          const sub = this.getAttribute('data-sub');
          const ch = Number(this.getAttribute('data-ch') || 1);
          launchInTestsTab({
            type: 'custom',
            subjectId: sub,
            chapterIds: [ch],
            mcqCount: 20,
            shortCount: 5,
            longCount: 2,
            durationMin: 35,
            difficulty: 'board',
            practiceMode: 'instant',
            officialPattern: false
          });
        } else if (act === 'resume-saved') {
          launchInTestsTab({ type: 'resume' });
        } else if (act === 'discard-saved') {
          state.analytics.resumableTest = null;
          fn.persistAnalytics();
          fn.renderDashboard();
        } else if (act === 'remove-bookmark') {
          const sub = this.getAttribute('data-sub');
          const ch = Number(this.getAttribute('data-ch') || 1);
          if (window.AndroidBridge && window.AndroidBridge.removeBookmark) {
            window.AndroidBridge.removeBookmark(sub, ch);
          }
          fn.renderDashboard();
        }
      };
    });
  }

  const api = {
    renderPortalStreakModalHtml,
    portalSyncOnboardingSubjects,
    renderPortalOnboardingWizardHtml,
    renderPortalTargetWizardControlsHtml,
    renderPortalTargetModalHtml,
    launchInTestsTab,
    bindDashboardEvents,
  };
  ctx.registerFn(api);
  return api;
}
