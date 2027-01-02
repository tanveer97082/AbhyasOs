  function initCbt() {
    const setupForm = document.getElementById('cbtSetupForm');
    if (!setupForm || setupForm.dataset.cbtBound === '1') return;
    setupForm.dataset.cbtBound = '1';

    let session = null;
    let currentIdx = 0;
    let answers = {};
    let reviewed = new Set();
    let visited = new Set([0]);
    let timerId = null;
    let remainingSec = 0;
    let isPaused = false;
    let cachedSubjects = [];
    let subjectsAbort = null;
    let saveStateTimer = null;
    let quotaToastShown = false;
    let lastResultData = null;

    const ACTIVE_CBT_KEY = 'abhyas_cbt_active';
    const CBT_TTL_MS = 86400 * 1000;
    const timerNode = document.getElementById('cbtTimer');
    const activeBar = document.getElementById('cbtActiveBar');
    const stickyProgress = document.getElementById('cbtStickyProgress');
    const stickyAnswered = document.getElementById('cbtStickyAnswered');
    const mobilePalToggle = document.getElementById('cbtMobilePalToggle');
    const palAside = document.getElementById('cbtPaletteAside');
    const palBackdrop = document.getElementById('cbtPalBackdrop');
    const palCloseBtn = document.getElementById('cbtPalCloseBtn');
    const toggleSetupBtn = document.getElementById('cbtToggleSetupBtn');
    const workspace = document.getElementById('cbtWorkspace');
    const resultBox = document.getElementById('cbtResult');

    const CBT_CLASS_LABELS = {
      class6: { en: 'Class 6', hi: 'कक्षा 6' },
      class7: { en: 'Class 7', hi: 'कक्षा 7' },
      class8: { en: 'Class 8', hi: 'कक्षा 8' },
      class9: { en: 'Class 9', hi: 'कक्षा 9' },
      class10: { en: 'Class 10', hi: 'कक्षा 10' },
      class11: { en: 'Class 11 BSEB', hi: 'कक्षा 11 BSEB' },
      class11cbse: { en: 'Class 11 CBSE', hi: 'कक्षा 11 CBSE' },
      class12: { en: 'Class 12 BSEB', hi: 'कक्षा 12 BSEB' },
      class12cbse: { en: 'Class 12 CBSE', hi: 'कक्षा 12 CBSE' },
      neet_jee: { en: 'NEET / JEE', hi: 'NEET / JEE' },
    };

    function applyCbtStaticI18n() {
      const isHi = medium === 'hi';
      const setText = (id, en, hi) => {
        const node = document.getElementById(id);
        if (node) node.textContent = isHi ? hi : en;
      };
      setText('cbtEyebrow', 'Server-Scored Simulator', 'सर्वर-स्कोर सिमुलेटर');

      const setupLabels = {
        lblClass: isHi ? 'कक्षा' : 'Class',
        lblSubject: isHi ? 'विषय' : 'Subject',
        lblChapter: isHi ? 'अध्याय' : 'Chapter',
        lblChapterIds: isHi ? 'अध्याय ID (कॉमा से)' : 'Chapter IDs (comma)',
        lblTopicIds: isHi ? 'टॉपिक ID (वैकल्पिक)' : 'Topic IDs (optional)',
        lblTier: isHi ? 'परीक्षा स्तर' : 'Tier',
        lblCount: isHi ? 'प्रश्न संख्या' : 'Count',
        lblBsebChoice: isHi ? 'BSEB 50% विकल्प' : 'BSEB 50% Choice',
        lblTeamCode: isHi ? 'टीम कोड (वैकल्पिक)' : 'Team Code (optional)',
      };
      document.querySelectorAll('[data-cbt-i18n]').forEach((node) => {
        const key = node.getAttribute('data-cbt-i18n');
        if (key && setupLabels[key]) node.textContent = setupLabels[key];
      });

      const clsSel = document.getElementById('cbtClass');
      if (clsSel) {
        Array.from(clsSel.options).forEach((opt) => {
          const meta = CBT_CLASS_LABELS[opt.value];
          if (meta) opt.textContent = isHi ? meta.hi : meta.en;
        });
      }
      const tierSel = document.getElementById('cbtTier');
      if (tierSel) {
        const tierMap = {
          board: isHi ? 'बोर्ड (+1 / 0)' : 'Board (+1 / 0)',
          foundation: isHi ? 'फ़ाउंडेशन (+1 / 0)' : 'Foundation (+1 / 0)',
          neet: 'NEET (+4 / -1)',
          jee: 'JEE (+4 / -1)',
          jee_adv: 'JEE Advanced (+4 / -1)',
        };
        Array.from(tierSel.options).forEach((opt) => {
          if (tierMap[opt.value]) opt.textContent = tierMap[opt.value];
        });
      }
      setText('cbtGenerateBtn', 'Generate Test', 'टेस्ट शुरू करें');

      setText('cbtPrevBtn', 'Previous', 'पिछला');
      setText('cbtClearBtn', 'Clear', 'साफ़ करें');
      const revBtn = document.getElementById('cbtReviewBtn');
      if (revBtn) {
        revBtn.textContent = isHi ? '★ समीक्षा' : '★ Review';
        revBtn.setAttribute('title', isHi ? 'समीक्षा के लिए चिह्नित करें' : 'Mark for Review');
      }
      const pauseBtn = document.getElementById('cbtPauseBtn');
      if (pauseBtn) {
        pauseBtn.setAttribute('title', isHi ? 'रोकें / जारी रखें' : 'Pause / Resume');
      }
      renderPauseBtn();
      setText('cbtNextBtn', 'Next', 'अगला');
      setText('cbtSubmitBtn', 'Submit Test', 'टेस्ट सबमिट करें');

      setText('cbtPaletteTitle', 'Question Palette', 'प्रश्न पैलेट');
      if (palAside) palAside.setAttribute('aria-label', isHi ? 'प्रश्न पैलेट' : 'Question Palette');
      if (palCloseBtn) palCloseBtn.setAttribute('aria-label', isHi ? 'प्रश्न ग्रिड बंद करें' : 'Close Question Grid');

      setText('cbtPauseTitle', 'Test Paused', 'टेस्ट रोका गया');
      setText('cbtPauseMsg', 'Your timer is stopped. Resume when you are ready to continue.', 'आपका टाइमर रुका हुआ है। जारी रखने के लिए तैयार होने पर रिज़्यूम करें।');
      setText('cbtResumeBtn', 'Resume Test', 'टेस्ट जारी रखें');
      setText('cbtSubmitPausedBtn', 'Submit & Score', 'सबमिट करें व स्कोर देखें');

      setText('cbtSubjClose', 'Close', 'बंद करें');
      setText('cbtSubjPrint', 'Print', 'प्रिंट करें');

      setText('cbtPapersTitle', 'Official Model Papers & Exam Packs', 'आधिकारिक मॉडल पेपर और परीक्षा पैक');
      setText('cbtPapersSubtitle', 'Browse BSEB 2027 blueprint sets and launch matching timed CBT mocks.', 'BSEB 2027 ब्लूप्रिंट सेट देखें और समयबद्ध CBT मॉक टेस्ट शुरू करें।');
      const searchInput = document.getElementById('papersSearchInput');
      if (searchInput) {
        searchInput.placeholder = isHi ? 'विषय खोजें...' : 'Filter subject...';
        searchInput.setAttribute('aria-label', isHi ? 'मॉडल पेपर फ़िल्टर करें' : 'Filter model papers');
      }
      setText('cbtViewAnalyticsLink', 'View Analytics', 'एनालिटिक्स देखें');

      setText('cbtPyqTitle', 'PYQ & Exam Track Packs', 'PYQ और परीक्षा ट्रैक पैक');
      setText('cbtPyqSubtitle', 'Launch curated previous-year question banks for competitive, JNVST, and Class 6–10 entrance tracks.', 'प्रतियोगी, JNVST और कक्षा 6–10 प्रवेश परीक्षाओं के लिए पिछले वर्षों के प्रश्न बैंक शुरू करें।');
      const pyqTabLabels = {
        competitive: isHi ? 'प्रतियोगी PYQ' : 'Competitive PYQs',
        jnvst: isHi ? 'JNVST PYQ' : 'JNVST PYQs',
        under10: isHi ? 'कक्षा 6–10 PYQ' : 'Class 6–10 PYQs',
        'exam-track': isHi ? 'परीक्षा ट्रैक' : 'Exam Tracks',
      };
      document.querySelectorAll('[data-pyq-pack]').forEach((tab) => {
        const key = tab.dataset.pyqPack;
        if (key && pyqTabLabels[key]) tab.textContent = pyqTabLabels[key];
      });
    }

    function setSetupCollapsed(collapsed) {
      if (setupForm) setupForm.hidden = collapsed;
      if (toggleSetupBtn) {
        toggleSetupBtn.hidden = false;
        toggleSetupBtn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
        toggleSetupBtn.textContent = collapsed
          ? (medium === 'hi' ? 'टेस्ट सेटिंग्स बदलें' : 'Change Test Settings')
          : (medium === 'hi' ? 'सेटिंग्स छिपाएँ' : 'Hide Test Settings');
      }
    }

    toggleSetupBtn?.addEventListener('click', () => {
      if (!setupForm) return;
      setSetupCollapsed(!setupForm.hidden);
    });

    function openMobilePalette() {
      if (!palAside || !window.matchMedia('(max-width: 860px)').matches) return;
      palAside.classList.add('is-open');
      if (palBackdrop) palBackdrop.hidden = false;
      if (mobilePalToggle) mobilePalToggle.setAttribute('aria-expanded', 'true');
      ctx().activateFocusTrap?.(palAside, {
        initialFocus: palCloseBtn || palAside.querySelector('.pal-btn'),
        onClose: closeMobilePalette,
      });
    }

    function closeMobilePalette() {
      if (!palAside) return;
      const wasOpen = palAside.classList.contains('is-open');
      palAside.classList.remove('is-open');
      if (palBackdrop) palBackdrop.hidden = true;
      if (mobilePalToggle) mobilePalToggle.setAttribute('aria-expanded', 'false');
      if (wasOpen) ctx().deactivateFocusTrap?.(palAside);
    }

    mobilePalToggle?.addEventListener('click', () => {
      if (palAside?.classList.contains('is-open')) closeMobilePalette();
      else openMobilePalette();
    });
    palCloseBtn?.addEventListener('click', closeMobilePalette);
    palBackdrop?.addEventListener('click', closeMobilePalette);

    function openCbtConfirmModal({ title, message, stats = [], confirmText, cancelText }) {
      const modal = document.getElementById('cbtConfirmModal');
      const titleEl = document.getElementById('cbtConfirmTitle');
      const msgEl = document.getElementById('cbtConfirmMessage');
      const statsEl = document.getElementById('cbtConfirmStats');
      const okBtn = document.getElementById('cbtConfirmOkBtn');
      const cancelBtn = document.getElementById('cbtConfirmCancelBtn');
      const closeBtn = document.getElementById('cbtConfirmCloseBtn');
      if (!modal || !okBtn || !cancelBtn) return Promise.resolve(true);

      if (titleEl) titleEl.textContent = title || (medium === 'hi' ? 'पुष्टि करें' : 'Confirm');
      if (msgEl) msgEl.textContent = message || '';
      if (statsEl) {
        clear(statsEl);
        statsEl.hidden = stats.length === 0;
        for (const st of stats) {
          statsEl.appendChild(el('div', { class: 'cbt-confirm-stat' },
            el('strong', { text: String(st.value) }),
            el('span', { text: String(st.label) })
          ));
        }
      }
      okBtn.textContent = confirmText || (medium === 'hi' ? 'पुष्टि करें' : 'Confirm');
      cancelBtn.textContent = cancelText || (medium === 'hi' ? 'रद्द करें' : 'Cancel');

      return new Promise((resolve) => {
        let settled = false;
        const finish = (val) => {
          if (settled) return;
          settled = true;
          okBtn.removeEventListener('click', onOk);
          cancelBtn.removeEventListener('click', onCancel);
          closeBtn?.removeEventListener('click', onCancel);
          modal.removeEventListener('click', onBackdrop);
          modal.hidden = true;
          ctx().deactivateFocusTrap?.(modal);
          resolve(val);
        };
        const onOk = () => finish(true);
        const onCancel = () => finish(false);
        const onBackdrop = (e) => { if (e.target === modal) finish(false); };

        okBtn.addEventListener('click', onOk);
        cancelBtn.addEventListener('click', onCancel);
        closeBtn?.addEventListener('click', onCancel);
        modal.addEventListener('click', onBackdrop);
        modal.hidden = false;
        ctx().activateFocusTrap?.(modal, {
          initialFocus: cancelBtn,
          onClose: () => finish(false),
        });
      });
    }

    const cbtParams = new URLSearchParams(window.location.search);
    const cbtClass = document.getElementById('cbtClass');
    const cbtSubj = document.getElementById('cbtSubject');
    const cbtChapSel = document.getElementById('cbtChapter');
    const cbtChapIdsInput = document.querySelector('#cbtSetupForm input[name="chapterIds"]');
    const cbtTopicsInput = document.querySelector('#cbtSetupForm input[name="topicIds"]');
    const cbtTier = document.querySelector('#cbtSetupForm select[name="tier"]');
    const cbtTeam = document.querySelector('#cbtSetupForm input[name="teamCode"]');
    if (cbtParams.get('class') && cbtClass && Array.from(cbtClass.options).some((o) => o.value === cbtParams.get('class'))) {
      cbtClass.value = cbtParams.get('class');
    } else if (cbtClass) {
      let syncedCls = document.getElementById('quickClassSwitcher')?.value || '';
      if (!syncedCls) {
        try {
          syncedCls = localStorage.getItem('abhyas_selected_class')
            || JSON.parse(localStorage.getItem('abhyas_php_profile') || 'null')?.studentClass
            || '';
        } catch { /* ignore */ }
      }
      if (syncedCls && Array.from(cbtClass.options).some((o) => o.value === syncedCls)) {
        cbtClass.value = syncedCls;
      }
    }
    const cbtUrlSubj = cbtParams.get('subject') || '';
    const cbtUrlChapter = (cbtParams.get('chapter') || cbtParams.get('chapterIds') || '').trim();
    const cbtUrlTopic = (cbtParams.get('topicId') || cbtParams.get('topicIds') || '').trim();
    if (cbtChapIdsInput && cbtUrlChapter) {
      cbtChapIdsInput.value = cbtUrlChapter;
    }
    if (cbtTopicsInput && cbtUrlTopic) {
      cbtTopicsInput.value = cbtUrlTopic;
    }
    if (cbtParams.get('tier') && cbtTier && Array.from(cbtTier.options).some((o) => o.value === cbtParams.get('tier'))) {
      cbtTier.value = cbtParams.get('tier');
    }
    if (cbtParams.get('team') && cbtTeam) {
      cbtTeam.value = String(cbtParams.get('team')).toUpperCase();
    }

    function refreshCbtChapters(preferredChapter = '') {
      if (!cbtChapSel) return;
      const subjId = cbtSubj?.value || '';
      const subjObj = cachedSubjects.find((s) => s.i === subjId);
      const chapters = Array.isArray(subjObj?.c) ? subjObj.c : [];
      const prev = preferredChapter || cbtChapSel.value || '';
      clear(cbtChapSel);
      cbtChapSel.appendChild(el('option', { value: '', text: medium === 'hi' ? 'सभी अध्याय / कस्टम ID' : 'All / Custom Chapter IDs' }));
      for (const ch of chapters) {
        if (!ch || typeof ch !== 'object') continue;
        const lbl = medium === 'hi' ? (ch.h || ch.e) : (ch.e || ch.h);
        cbtChapSel.appendChild(el('option', { value: String(ch.i), text: `Ch ${ch.i}: ${lbl || ''}` }));
      }
      if (prev && Array.from(cbtChapSel.options).some((o) => o.value === String(prev))) {
        cbtChapSel.value = String(prev);
      }
    }

    function applySubjectsToDropdown(list, preferredSubject = '') {
      if (!cbtSubj || !Array.isArray(list) || list.length === 0) return;
      const prev = preferredSubject || cbtSubj.value;
      const isNeetJee = cbtClass?.value === 'neet_jee';
      clear(cbtSubj);
      for (const s of list) {
        const isBareBseb12 = isNeetJee && /^(physics|chemistry|mathematics|biology)$/.test(String(s.i || ''));
        const enName = isBareBseb12 && !String(s.e || '').includes('BSEB') ? `${s.e || s.h} (Class 12 · BSEB)` : (s.e || s.h || s.i);
        const hiName = isBareBseb12 && !String(s.h || '').includes('BSEB') ? `${s.h || s.e} (कक्षा 12 · BSEB)` : (s.h || s.e || s.i);
        const label = medium === 'hi' ? `${hiName} (${enName})` : enName;
        cbtSubj.appendChild(el('option', { value: s.i, text: label }));
      }
      if (prev && Array.from(cbtSubj.options).some((o) => o.value === prev)) {
        cbtSubj.value = prev;
      } else if (cbtSubj.options.length > 0) {
        cbtSubj.value = cbtSubj.options[0].value;
      }
    }

    async function refreshCbtSubjects(preferredSubject = '') {
      if (!cbtClass || !cbtSubj) return;
      if (subjectsAbort) subjectsAbort.abort();
      subjectsAbort = new AbortController();
      const clsVal = cbtClass.value || 'class12';
      const cacheKey = `abhyas_cbt_subj_cache:${clsVal}`;
      try {
        const res = await api(`/api/subjects?class=${encodeURIComponent(clsVal)}&compact=1&withChapters=1`, { signal: subjectsAbort.signal });
        cachedSubjects = res.subjects || [];
        try { sessionStorage.setItem(cacheKey, JSON.stringify(cachedSubjects)); } catch { /* ignore */ }
        applySubjectsToDropdown(cachedSubjects, preferredSubject);
        ctx().ensureUrduFontLoaded?.(cbtSubj.value);
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        try {
          const cached = JSON.parse(sessionStorage.getItem(cacheKey) || '[]');
          if (Array.isArray(cached) && cached.length > 0) {
            cachedSubjects = cached;
            applySubjectsToDropdown(cachedSubjects, preferredSubject);
          }
        } catch { /* ignore */ }
      }
      refreshCbtChapters((preferredSubject && preferredSubject === cbtUrlSubj && cbtUrlChapter) ? cbtUrlChapter.split(',')[0].trim() : '');
    }

    cbtClass?.addEventListener('change', () => refreshCbtSubjects());
    cbtSubj?.addEventListener('change', () => {
      ctx().ensureUrduFontLoaded?.(cbtSubj.value);
      refreshCbtChapters((preferredSubject && preferredSubject === cbtUrlSubj && cbtUrlChapter) ? cbtUrlChapter.split(',')[0].trim() : '');
      if (cbtChapIdsInput && cbtChapSel && cbtChapSel.value) {
        cbtChapIdsInput.value = cbtChapSel.value;
      }
    });
    cbtChapSel?.addEventListener('change', () => {
      if (cbtChapIdsInput) {
        cbtChapIdsInput.value = cbtChapSel.value || '';
      }
    });
    window.addEventListener('abhyas:lang', async () => {
      applyCbtStaticI18n();
      refreshCbtSubjects();
      if (toggleSetupBtn && !toggleSetupBtn.hidden && setupForm) {
        setSetupCollapsed(setupForm.hidden);
      }
      if (session) {
        const q0 = session.questions[0];
        const missingTarget = (medium === 'hi' && q0 && !q0.question) || (medium === 'en' && q0 && !q0.questionEn);
        if (missingTarget && session.lang && session.lang !== medium) {
          try {
            const loc = await api('/api/quiz/localize', {
              method: 'POST',
              body: {
                class: session.class || cbtClass?.value || 'class12',
                subject: session.subjectId || cbtSubj?.value || 'physics',
                paperId: session.paperId || '',
                questionIds: session.questions.map((qq) => qq.id),
                lang: medium,
              },
            });
            if (loc && loc.questions) {
              session.questions = session.questions.map((qq) => loc.questions[qq.id] ? Object.assign({}, qq, loc.questions[qq.id]) : qq);
              session.lang = loc.lang || medium;
              saveCbtQuestionsOnce(session);
            }
          } catch { /* keep loaded language on failure */ }
        }
        renderPaperBanner(session);
        renderQuestionOnly();
        renderPalette();
      }
      if (lastResultData && resultBox && !resultBox.hidden) {
        renderResultCard(lastResultData);
      }
    });

    function renderPaperBanner(sess) {
      const banner = document.getElementById('cbtPaperBanner');
      if (!banner) return;
      clear(banner);
      const isHi = medium === 'hi';
      const hasPaperMeta = Boolean(sess && (sess.paperId || sess.patternLabel || sess.totalMarks || sess.source === 'practice_bank_fallback'));
      if (!hasPaperMeta) {
        banner.hidden = true;
        return;
      }
      const parts = [];
      if (sess.patternLabel) parts.push(sess.patternLabel);
      if (sess.totalMarks) parts.push(`${sess.totalMarks} ${isHi ? 'अंक' : 'Marks'}`);
      if (sess.paperId) parts.push(sess.paperId);
      banner.appendChild(el('div', { class: 'actions', style: 'justify-content:space-between;' },
        el('strong', { text: parts.join(' · ') || (isHi ? 'मॉडल पेपर मॉक' : 'Model Paper Mock') }),
        sess.source === 'practice_bank_fallback'
          ? el('span', { class: 'badge badge-spark', text: isHi ? 'प्रैक्टिस बैंक फ़ॉलबैक (ब्लूप्रिंट मिलान)' : 'Practice Bank Fallback (Blueprint Matched)' })
          : el('span', { class: 'badge is-ok', text: isHi ? 'पूर्ण पेपर पैक' : 'Full Paper Pack' })
      ));
      banner.hidden = false;
    }

    function startTimer() {
      if (timerId) clearInterval(timerId);
      if (activeBar) activeBar.hidden = false;
      if (timerNode) {
        timerNode.hidden = false;
        timerNode.textContent = fmtTime(remainingSec);
      }
      timerId = setInterval(() => {
        if (isPaused) return;
        remainingSec = Math.max(0, remainingSec - 1);
        if (timerNode) timerNode.textContent = fmtTime(remainingSec);
        if (remainingSec === 0) submitTest();
      }, 1000);
    }

    // Auto-start a CBT session from a model paper (generate-from-paper)
    window.addEventListener('abhyas:paper-session', async () => {
      const sess = ctx().consumePendingPaperSession();
      if (!sess || !sess.ok) return;
      setSetupCollapsed(true);
      session = {
        attemptId: sess.attemptId,
        questions: sess.questions || [],
        durationSec: sess.durationSec,
        persisted: sess.persisted,
        class: sess.class,
        subjectId: sess.subjectId,
        tier: sess.tier,
        lang: sess.lang || medium,
        paperId: sess.paperId || null,
        source: sess.source || null,
        patternLabel: sess.patternLabel || '',
        totalMarks: sess.totalMarks || null,
      };
      ctx().ensureUrduFontLoaded?.(session.subjectId);
      const resumed = await maybeResumeSaved(session);
      if (!resumed) {
        answers = {};
        reviewed = new Set();
        visited = new Set([0]);
        currentIdx = 0;
        remainingSec = sess.durationSec;
      }
      isPaused = false;
      renderPauseBtn();
      hidePauseOverlay();
      renderPaperBanner(session);
      startTimer();
      if (workspace) workspace.hidden = false;
      if (resultBox) resultBox.hidden = true;
      saveCbtQuestionsOnce(session);
      saveCbtState();
      renderQuestion();
      renderPalette();
      setStatus('papersStatus', '');
      setStatus('cbtPyqStatus', '');
      const status = document.getElementById('cbtStatus');
      if (status) {
        const isHi = medium === 'hi';
        const fallbackNote = sess.source === 'practice_bank_fallback'
          ? (isHi ? ' (प्रैक्टिस बैंक फ़ॉलबैक)' : ' (Practice Bank fallback)')
          : '';
        const msg = sess.persisted
          ? (isHi ? 'लाइव टेस्ट सक्रिय (सर्वर द्वारा स्कोर किया जाएगा)।' : 'Live test active (server-scored).')
          : (isHi ? 'अतिथि पूर्वावलोकन सक्रिय। स्कोर सहेजने के लिए साइन इन करें।' : 'Guest preview active. Sign in to persist score.');
        setStatus('cbtStatus', msg + fallbackNote, 'ok');
      }
      (activeBar || workspace)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    });

    function fmtTime(sec) {
      const m = Math.floor(sec / 60);
      const s = sec % 60;
      return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }

    // ---------------- CBT auto-save / resume (localStorage + sessionStorage + IndexedDB fallback) ----------------
    const CBT_IDB_NAME = 'abhyasos_cbt_db';
    const CBT_IDB_STORE = 'cbt_state';

    function openCbtIdb() {
      return new Promise((resolve, reject) => {
        if (typeof indexedDB === 'undefined') { reject(new Error('No IndexedDB')); return; }
        try {
          const req = indexedDB.open(CBT_IDB_NAME, 1);
          req.onupgradeneeded = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains(CBT_IDB_STORE)) {
              db.createObjectStore(CBT_IDB_STORE);
            }
          };
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error || new Error('IDB open failed'));
        } catch (err) {
          reject(err);
        }
      });
    }

    async function cbtIdbPut(key, value) {
      try {
        const db = await openCbtIdb();
        await new Promise((resolve, reject) => {
          const tx = db.transaction(CBT_IDB_STORE, 'readwrite');
          tx.objectStore(CBT_IDB_STORE).put(value, key);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => reject(tx.error);
        });
        db.close();
        return true;
      } catch {
        return false;
      }
    }

    async function cbtIdbGet(key) {
      try {
        const db = await openCbtIdb();
        const val = await new Promise((resolve, reject) => {
          const tx = db.transaction(CBT_IDB_STORE, 'readonly');
          const req = tx.objectStore(CBT_IDB_STORE).get(key);
          req.onsuccess = () => resolve(req.result ?? null);
          req.onerror = () => reject(req.error);
        });
        db.close();
        return val;
      } catch {
        return null;
      }
    }

    async function cbtIdbDelete(key) {
      try {
        const db = await openCbtIdb();
        await new Promise((resolve) => {
          const tx = db.transaction(CBT_IDB_STORE, 'readwrite');
          tx.objectStore(CBT_IDB_STORE).delete(key);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        });
        db.close();
      } catch { /* ignore */ }
    }

    function cbtStorageKey(attemptId) {
      return `abhyas_cbt_${attemptId}`;
    }

    function cbtQuestionsKey(attemptId) {
      return `abhyas_cbt_q_${attemptId}`;
    }

    function isQuotaExceeded(err) {
      return Boolean(err && (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED' || err.code === 22));
    }

    function pruneExpiredCbtStorage(keepAttemptId = '', aggressive = false) {
      const now = Date.now();
      const keepKeys = keepAttemptId
        ? new Set([cbtStorageKey(keepAttemptId), cbtQuestionsKey(keepAttemptId), ACTIVE_CBT_KEY])
        : new Set([ACTIVE_CBT_KEY]);
      for (const store of [(() => { try { return localStorage; } catch { return null; } })(), (() => { try { return sessionStorage; } catch { return null; } })()]) {
        if (!store) continue;
        try {
          const toRemove = [];
          for (let i = 0; i < store.length; i++) {
            const k = store.key(i);
            if (!k) continue;
            if (k.startsWith('abhyas_cbt_') && !keepKeys.has(k)) {
              if (keepAttemptId || aggressive) {
                toRemove.push(k);
                continue;
              }
              try {
                const parsed = JSON.parse(store.getItem(k) || 'null');
                const ts = parsed && (parsed.updatedAt || parsed.createdAt);
                if (!parsed || (ts && (now - ts) > CBT_TTL_MS)) {
                  toRemove.push(k);
                }
              } catch {
                toRemove.push(k);
              }
            } else if (aggressive && (k.startsWith('abhyas_rev_cache:') || k.startsWith('abhyas_rev_subjects:') || k.startsWith('abhyas_cbt_subj_cache:'))) {
              toRemove.push(k);
            }
          }
          for (const k of toRemove) store.removeItem(k);
        } catch { /* ignore */ }
      }
    }

    function writeStorageWithPrune(key, jsonStr, attemptId = '') {
      let savedLocal = false;
      try {
        localStorage.setItem(key, jsonStr);
        savedLocal = true;
      } catch (err) {
        if (isQuotaExceeded(err)) {
          pruneExpiredCbtStorage(attemptId, true);
          try {
            localStorage.setItem(key, jsonStr);
            savedLocal = true;
          } catch (_err2) {
            savedLocal = false;
          }
        }
      }
      if (savedLocal) return true;

      // Fallback 1: sessionStorage (separate per-tab quota)
      let savedSession = false;
      try {
        sessionStorage.setItem(key, jsonStr);
        savedSession = true;
      } catch (err) {
        if (isQuotaExceeded(err)) {
          pruneExpiredCbtStorage(attemptId, true);
          try {
            sessionStorage.setItem(key, jsonStr);
            savedSession = true;
          } catch { /* try IDB */ }
        }
      }

      // Fallback 2: IndexedDB (large persistent async storage)
      cbtIdbPut(key, jsonStr).then((okIdb) => {
        if (!okIdb && !savedSession && !quotaToastShown) {
          quotaToastShown = true;
          ctx().toast?.(medium === 'hi' ? 'ब्राउज़र स्टोरेज भर गया है — स्थानीय ऑटो-सेव सीमित है।' : 'Browser storage full — CBT auto-save is limited.', 'error');
        }
      });
      return savedSession;
    }

    function readRawStorageItem(key) {
      try {
        const v = localStorage.getItem(key);
        if (v !== null) return v;
      } catch { /* ignore */ }
      try {
        const s = sessionStorage.getItem(key);
        if (s !== null) return s;
      } catch { /* ignore */ }
      return null;
    }

    async function readRawStorageItemAsync(key) {
      const syncVal = readRawStorageItem(key);
      if (syncVal !== null) return syncVal;
      const idbVal = await cbtIdbGet(key);
      return typeof idbVal === 'string' ? idbVal : (idbVal ? JSON.stringify(idbVal) : null);
    }

    function saveCbtQuestionsOnce(sess) {
      if (!sess || !sess.attemptId || !Array.isArray(sess.questions)) return;
      pruneExpiredCbtStorage(sess.attemptId, false);
      const metaPayload = {
        attemptId: sess.attemptId,
        questions: sess.questions,
        durationSec: sess.durationSec,
        persisted: sess.persisted,
        class: sess.class || '',
        subjectId: sess.subjectId || '',
        tier: sess.tier || '',
        lang: sess.lang || medium,
        paperId: sess.paperId || null,
        source: sess.source || null,
        patternLabel: sess.patternLabel || '',
        totalMarks: sess.totalMarks || null,
        createdAt: Date.now(),
      };
      writeStorageWithPrune(cbtQuestionsKey(sess.attemptId), JSON.stringify(metaPayload), sess.attemptId);
    }

    function saveCbtState() {
      if (!session || !session.attemptId) return;
      if (saveStateTimer) {
        clearTimeout(saveStateTimer);
        saveStateTimer = null;
      }
      const now = Date.now();
      const lightState = {
        attemptId: session.attemptId,
        answers,
        reviewed: Array.from(reviewed),
        visited: Array.from(visited),
        currentIdx,
        remainingSec,
        updatedAt: now,
      };
      writeStorageWithPrune(cbtStorageKey(session.attemptId), JSON.stringify(lightState), session.attemptId);
      writeStorageWithPrune(ACTIVE_CBT_KEY, JSON.stringify({ attemptId: session.attemptId, updatedAt: now }), session.attemptId);
    }

    function scheduleSaveCbtState() {
      if (saveStateTimer) clearTimeout(saveStateTimer);
      saveStateTimer = setTimeout(() => {
        saveStateTimer = null;
        saveCbtState();
      }, 400);
    }

    async function loadCbtStateAsync(attemptId) {
      try {
        const raw = await readRawStorageItemAsync(cbtStorageKey(attemptId));
        if (!raw) return null;
        const payload = JSON.parse(raw);
        if (!payload || payload.attemptId !== attemptId) return null;
        if (!Array.isArray(payload.questions)) {
          const qRaw = await readRawStorageItemAsync(cbtQuestionsKey(attemptId));
          if (qRaw) {
            const qMeta = JSON.parse(qRaw);
            if (qMeta && qMeta.attemptId === attemptId) {
              Object.assign(payload, {
                questions: qMeta.questions,
                durationSec: qMeta.durationSec,
                persisted: qMeta.persisted,
                class: qMeta.class,
                subjectId: qMeta.subjectId,
                tier: qMeta.tier,
                lang: qMeta.lang,
                paperId: qMeta.paperId,
                source: qMeta.source,
                patternLabel: qMeta.patternLabel,
                totalMarks: qMeta.totalMarks,
              });
            }
          }
        }
        return payload;
      } catch { return null; }
    }

    function clearCbtState(attemptId) {
      if (saveStateTimer) {
        clearTimeout(saveStateTimer);
        saveStateTimer = null;
      }
      for (const store of [(() => { try { return localStorage; } catch { return null; } })(), (() => { try { return sessionStorage; } catch { return null; } })()]) {
        if (!store) continue;
        try {
          if (attemptId) {
            store.removeItem(cbtStorageKey(attemptId));
            store.removeItem(cbtQuestionsKey(attemptId));
          }
          store.removeItem(ACTIVE_CBT_KEY);
        } catch { /* ignore */ }
      }
      if (attemptId) {
        cbtIdbDelete(cbtStorageKey(attemptId));
        cbtIdbDelete(cbtQuestionsKey(attemptId));
      }
      cbtIdbDelete(ACTIVE_CBT_KEY);
    }

    /**
     * If a saved in-progress state exists for this attempt, ask the user whether
     * to resume it. Restores answers, reviewed flags, visited indices, current index, and timer.
     * Returns true if resumed; false if starting fresh (and clears stale state).
     */
    async function maybeResumeSaved(sess) {
      const saved = await loadCbtStateAsync(sess.attemptId);
      if (!saved) return false;
      const answeredCount = Array.isArray(saved.answers) ? saved.answers.length : Object.keys(saved.answers || {}).length;
      const isHi = medium === 'hi';
      const want = await openCbtConfirmModal({
        title: isHi ? 'सेव किया गया टेस्ट दोबारा शुरू करें?' : 'Resume Saved Test?',
        message: isHi
          ? `पिछला सत्र मिला। प्रश्न ${(saved.currentIdx ?? 0) + 1} / ${sess.questions.length} से जारी रखें?`
          : `Saved progress found. Resume from Question ${(saved.currentIdx ?? 0) + 1} of ${sess.questions.length}?`,
        stats: [
          { label: isHi ? 'उत्तरित' : 'Answered', value: answeredCount },
          { label: isHi ? 'समीक्षा' : 'Marked', value: Array.isArray(saved.reviewed) ? saved.reviewed.length : 0 },
          { label: isHi ? 'शेष समय' : 'Time Left', value: fmtTime(saved.remainingSec ?? sess.durationSec) },
        ],
        confirmText: isHi ? 'जारी रखें' : 'Resume Test',
        cancelText: isHi ? 'नया शुरू करें' : 'Start Fresh',
      });
      if (!want) {
        clearCbtState(sess.attemptId);
        return false;
      }
      answers = { ...(saved.answers || {}) };
      reviewed = new Set(saved.reviewed || []);
      visited = new Set(Array.isArray(saved.visited) && saved.visited.length ? saved.visited : [saved.currentIdx ?? 0]);
      currentIdx = Math.max(0, Math.min(saved.currentIdx ?? 0, sess.questions.length - 1));
      remainingSec = Math.max(0, Math.min(saved.remainingSec ?? sess.durationSec, sess.durationSec));
      saveCbtState();
      return true;
    }

    async function checkAndOfferPageReloadResume() {
      if (session || ctx().getPendingPaperSession?.()) return;
      let activeRef = null;
      try {
        const rawActive = await readRawStorageItemAsync(ACTIVE_CBT_KEY);
        activeRef = JSON.parse(rawActive || 'null');
      } catch { activeRef = null; }
      if (!activeRef || !activeRef.attemptId) return;
      if (activeRef.updatedAt && (Date.now() - activeRef.updatedAt) > CBT_TTL_MS) {
        clearCbtState(activeRef.attemptId);
        return;
      }
      const saved = Array.isArray(activeRef.questions) ? activeRef : await loadCbtStateAsync(activeRef.attemptId);
      if (!saved || !saved.attemptId || !Array.isArray(saved.questions) || saved.questions.length === 0) return;
      // Ignore sessions older than 24 hours
      if (saved.updatedAt && (Date.now() - saved.updatedAt) > CBT_TTL_MS) {
        clearCbtState(saved.attemptId);
        return;
      }
      const answeredCount = Object.keys(saved.answers || {}).length;
      const isHi = medium === 'hi';
      const want = await openCbtConfirmModal({
        title: isHi ? 'पिछला अधूरा टेस्ट जारी रखें?' : 'Resume In-Progress Test?',
        message: isHi
          ? `प्रश्न ${(saved.currentIdx ?? 0) + 1} / ${saved.questions.length} पर सहेजा गया सत्र मिला।`
          : `Found an unfinished attempt at Question ${(saved.currentIdx ?? 0) + 1} of ${saved.questions.length}.`,
        stats: [
          { label: isHi ? 'उत्तरित' : 'Answered', value: answeredCount },
          { label: isHi ? 'समीक्षा' : 'Marked', value: Array.isArray(saved.reviewed) ? saved.reviewed.length : 0 },
          { label: isHi ? 'शेष समय' : 'Time Left', value: fmtTime(saved.remainingSec ?? saved.durationSec ?? 600) },
        ],
        confirmText: isHi ? 'टेस्ट जारी रखें' : 'Resume Test',
        cancelText: isHi ? 'हटाएँ' : 'Discard',
      });
      if (!want) {
        clearCbtState(saved.attemptId);
        return;
      }
      session = {
        attemptId: saved.attemptId,
        questions: saved.questions,
        durationSec: saved.durationSec || 600,
        persisted: Boolean(saved.persisted),
        class: saved.class || '',
        subjectId: saved.subjectId || '',
        tier: saved.tier || '',
        lang: saved.lang || '',
        paperId: saved.paperId || null,
        source: saved.source || null,
        patternLabel: saved.patternLabel || '',
        totalMarks: saved.totalMarks || null,
      };
      ctx().ensureUrduFontLoaded?.(session.subjectId);
      answers = { ...(saved.answers || {}) };
      reviewed = new Set(saved.reviewed || []);
      visited = new Set(Array.isArray(saved.visited) && saved.visited.length ? saved.visited : [saved.currentIdx ?? 0]);
      currentIdx = Math.max(0, Math.min(saved.currentIdx ?? 0, session.questions.length - 1));
      remainingSec = Math.max(1, Math.min(saved.remainingSec ?? session.durationSec, session.durationSec));
      isPaused = false;
      setSetupCollapsed(true);
      renderPauseBtn();
      hidePauseOverlay();
      renderPaperBanner(session);
      startTimer();
      if (workspace) workspace.hidden = false;
      if (resultBox) resultBox.hidden = true;
      saveCbtQuestionsOnce(session);
      renderQuestion();
      renderPalette();
      setStatus('cbtStatus', medium === 'hi' ? 'अधूरा टेस्ट पुनः लोड किया गया।' : 'In-progress test resumed.', 'ok');
    }

    function renderPauseBtn() {
      const btn = document.getElementById('cbtPauseBtn');
      if (!btn) return;
      btn.textContent = isPaused ? (medium === 'hi' ? '▶ रिज़्यूम करें' : '▶ Resume') : (medium === 'hi' ? '⏸ रोकें' : '⏸ Pause');
    }

    function showPauseOverlay() {
      const ov = document.getElementById('cbtPauseOverlay');
      if (!ov || !ov.hidden) return;
      ov.hidden = false;
      ctx().activateFocusTrap?.(ov, {
        initialFocus: document.getElementById('cbtResumeBtn'),
        onClose: resumeTest,
      });
    }

    function hidePauseOverlay() {
      const ov = document.getElementById('cbtPauseOverlay');
      if (!ov || ov.hidden) return;
      ov.hidden = true;
      ctx().deactivateFocusTrap?.(ov);
    }

    function pauseTest() {
      if (!session || isPaused) return;
      isPaused = true;
      if (timerId) { clearInterval(timerId); timerId = null; }
      saveCbtState();
      renderPauseBtn();
      showPauseOverlay();
      setStatus('cbtStatus', medium === 'hi' ? 'परीक्षा रोक दी गई है।' : 'Test paused. Timer stopped.', 'info');
    }

    function resumeTest() {
      if (!session || !isPaused) return;
      isPaused = false;
      renderPauseBtn();
      hidePauseOverlay();
      if (timerId) clearInterval(timerId);
      timerId = setInterval(() => {
        if (isPaused) return;
        remainingSec = Math.max(0, remainingSec - 1);
        const tn = document.getElementById('cbtTimer');
        if (tn) tn.textContent = fmtTime(remainingSec);
        if (remainingSec === 0) submitTest();
      }, 1000);
      setStatus('cbtStatus', medium === 'hi' ? 'परीक्षा पुनः शुरू हुई।' : 'Test resumed.', 'ok');
    }

    function paletteButtonState(i) {
      const q = session.questions[i];
      const isAns = answers[q.id] !== undefined;
      const isRev = reviewed.has(q.id);
      const isVis = visited.has(i);
      const isSkp = isVis && !isAns && !isRev;
      const cls = 'pal-btn'
        + (i === currentIdx ? ' is-current' : '')
        + (isAns ? ' is-answered' : '')
        + (isRev ? ' is-reviewed' : '')
        + (isSkp ? ' is-skipped' : '')
        + (isVis && !isAns && !isRev && !isSkp ? ' is-visited' : '');
      return { isAns, isRev, isVis, isSkp, cls };
    }

    function updatePaletteButton(i) {
      const pal = document.getElementById('cbtPalette');
      if (!pal || !session || i < 0 || i >= session.questions.length) return;
      const btn = pal.querySelector(`.pal-btn[data-idx="${i}"]`);
      if (!btn) return;
      const st = paletteButtonState(i);
      const isHi = medium === 'hi';
      btn.className = st.cls;
      btn.textContent = st.isRev ? `★${i + 1}` : String(i + 1);
      btn.title = st.isRev
        ? (isHi ? `प्रश्न ${i + 1} — समीक्षा के लिए चिह्नित` : `Question ${i + 1} — Marked for Review`)
        : (isHi ? `प्रश्न ${i + 1}` : `Question ${i + 1}`);
    }

    function updatePaletteSummary() {
      if (!session) return;
      const countsBox = document.getElementById('cbtPalCounts');
      let answeredCount = 0;
      let markedCount = 0;
      let notVisitedCount = 0;
      let skippedCount = 0;

      session.questions.forEach((q, i) => {
        const isAns = answers[q.id] !== undefined;
        const isRev = reviewed.has(q.id);
        const isVis = visited.has(i);
        const isSkp = isVis && !isAns && !isRev;
        if (isAns) answeredCount++;
        if (isRev) markedCount++;
        if (!isVis && !isAns) notVisitedCount++;
        else if (isSkp) skippedCount++;
      });

      const totalCount = session.questions.length;
      const isHi = medium === 'hi';
      if (stickyProgress) stickyProgress.textContent = isHi ? `प्रश्न ${currentIdx + 1} / ${totalCount}` : `Q ${currentIdx + 1} / ${totalCount}`;
      if (stickyAnswered) stickyAnswered.textContent = `${answeredCount} ${isHi ? 'उत्तरित' : 'answered'}`;
      if (mobilePalToggle) {
        mobilePalToggle.textContent = `${isHi ? 'प्रश्न ग्रिड' : 'Question Grid'} (${answeredCount}/${totalCount})`;
      }

      if (countsBox) {
        clear(countsBox);
        const isHi = medium === 'hi';
        const items = [
          ['is-answered', `${isHi ? 'उत्तरित' : 'Answered'}: ${answeredCount}`],
          ['is-reviewed', `${isHi ? 'समीक्षा' : 'Marked'}: ${markedCount}`],
          ['', `${isHi ? 'अनदेखे' : 'Not Visited'}: ${notVisitedCount}`],
          ['is-skipped', `${isHi ? 'छोड़े गए' : 'Skipped'}: ${skippedCount}`],
        ];
        for (const [dotCls, text] of items) {
          countsBox.appendChild(el('span', { class: 'cbt-pal-legend-item' },
            el('span', { class: `cbt-pal-dot${dotCls ? ` ${dotCls}` : ''}` }),
            el('span', { text })
          ));
        }
      }
    }

    function navigateToQuestion(nextIdx) {
      if (!session || nextIdx < 0 || nextIdx >= session.questions.length) return;
      const prevIdx = currentIdx;
      currentIdx = nextIdx;
      visited.add(currentIdx);
      renderQuestionOnly();
      if (prevIdx !== currentIdx) updatePaletteButton(prevIdx);
      updatePaletteButton(currentIdx);
      updatePaletteSummary();
      saveCbtState();
    }

    function renderPalette() {
      const pal = document.getElementById('cbtPalette');
      if (!pal || !session) return;
      clear(pal);

      const isHi = medium === 'hi';
      session.questions.forEach((_q, i) => {
        const st = paletteButtonState(i);
        pal.appendChild(el('button', {
          type: 'button',
          class: st.cls,
          'data-idx': String(i),
          text: st.isRev ? `★${i + 1}` : String(i + 1),
          title: st.isRev
            ? (isHi ? `प्रश्न ${i + 1} — समीक्षा के लिए चिह्नित` : `Question ${i + 1} — Marked for Review`)
            : (isHi ? `प्रश्न ${i + 1}` : `Question ${i + 1}`),
          onclick: () => {
            navigateToQuestion(i);
            closeMobilePalette();
          },
        }));
      });

      updatePaletteSummary();
    }

    // ---- Quick Exam Presets & OMR Bubble Sheet Simulator ----
    const omrSheet = document.getElementById('cbtOmrSheet');
    const omrGrid = document.getElementById('cbtOmrGrid');
    const omrMeta = document.getElementById('cbtOmrMeta');
    const omrToggleBtn = document.getElementById('cbtOmrToggleBtn');
    const printOmrBtn = document.getElementById('cbtPrintOmrBtn');
    const omrPrintInner = document.getElementById('cbtOmrPrintInner');
    const omrCloseBtn = document.getElementById('cbtOmrCloseBtn');

    function getChoiceCap() {
      return Number((session && session.choiceCap) || 0);
    }

    function answeredCount() {
      if (!session || !Array.isArray(session.questions)) return 0;
      let n = 0;
      for (const q of session.questions) {
        if (answers[q.id] !== undefined && answers[q.id] !== null) n++;
      }
      return n;
    }

    function canSelectAnswer(qid) {
      const cap = getChoiceCap();
      if (cap <= 0) return true;
      if (answers[qid] !== undefined && answers[qid] !== null) return true;
      if (answeredCount() >= cap) {
        setStatus('cbtStatus', medium === 'hi'
          ? `BSEB 50% नियम: अधिकतम ${cap} प्रश्न ही हल किए जा सकते हैं। किसी पुराने उत्तर को साफ़ करके नया चुनें।`
          : `BSEB 50% Rule: Maximum ${cap} questions can be attempted. Clear an answered question first.`, 'error');
        return false;
      }
      return true;
    }

    function renderOmrSheet() {
      if (!omrGrid || !session) return;
      clear(omrGrid);
      const cap = getChoiceCap();
      const ansCount = answeredCount();
      if (omrMeta) {
        omrMeta.textContent = cap > 0
          ? `Attempted: ${ansCount} / ${cap} allowed (BSEB 50% choice out of ${session.questions.length}) · Click Q# to jump.`
          : `Attempted: ${ansCount} / ${session.questions.length} · Click any bubble or Q# to sync live.`;
      }
      session.questions.forEach((q, idx) => {
        const row = el('div', { class: 'cbt-omr-row' + (idx === currentIdx ? ' is-current' : '') });
        const qnum = el('span', {
          class: 'cbt-omr-qnum',
          text: `${idx + 1}.`,
          title: `Jump to Q${idx + 1}`,
          onclick: () => {
            navigateToQuestion(idx);
            renderOmrSheet();
          },
        });
        row.appendChild(qnum);
        const optCount = Math.min(4, Math.max(4, ((q.options || q.optionsEn || []).length) || 4));
        for (let oi = 0; oi < optCount; oi++) {
          const letter = String.fromCharCode(65 + oi);
          const filled = answers[q.id] === oi;
          row.appendChild(el('button', {
            type: 'button',
            class: 'cbt-omr-bubble' + (filled ? ' is-filled' : ''),
            text: letter,
            'aria-label': `Q${idx + 1} option ${letter}`,
            onclick: () => {
              if (answers[q.id] === oi) {
                delete answers[q.id];
              } else {
                if (!canSelectAnswer(q.id)) return;
                answers[q.id] = oi;
              }
              if (idx === currentIdx) renderQuestionOnly();
              updatePaletteButton(idx);
              updatePaletteSummary();
              renderOmrSheet();
              scheduleSaveCbtState();
            },
          }));
        }
        omrGrid.appendChild(row);
      });
    }

    function printOmrSheet() {
      if (!session) return;
      renderOmrSheet();
      const wasHidden = omrSheet ? omrSheet.hidden : true;
      if (omrSheet) omrSheet.hidden = false;
      document.body.classList.add('print-omr-mode');
      try {
        window.print();
      } finally {
        setTimeout(() => {
          document.body.classList.remove('print-omr-mode');
          if (omrSheet && wasHidden) omrSheet.hidden = true;
        }, 300);
      }
    }

    omrToggleBtn?.addEventListener('click', () => {
      if (!omrSheet) return;
      const open = omrSheet.hidden;
      omrSheet.hidden = !open;
      omrToggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) renderOmrSheet();
    });
    omrCloseBtn?.addEventListener('click', () => {
      if (omrSheet) omrSheet.hidden = true;
      omrToggleBtn?.setAttribute('aria-expanded', 'false');
    });
    printOmrBtn?.addEventListener('click', printOmrSheet);
    omrPrintInner?.addEventListener('click', printOmrSheet);

    document.querySelectorAll('[data-cbt-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.cbtPreset;
        document.querySelectorAll('[data-cbt-preset]').forEach((b) => b.classList.toggle('is-active', b === btn));
        const tierEl = document.getElementById('cbtTier');
        const countEl = document.getElementById('cbtCount');
        const bsebEl = document.getElementById('cbtBsebChoice');
        if (key === 'bseb50') {
          if (tierEl) tierEl.value = 'board';
          if (countEl) countEl.value = '100';
          if (bsebEl) bsebEl.checked = true;
          setStatus('cbtStatus', 'Preset applied: BSEB 50% Choice (attempt any 50 out of 100 questions).', 'ok');
        } else if (key === 'board100') {
          if (tierEl) tierEl.value = 'board';
          if (countEl) countEl.value = '100';
          if (bsebEl) bsebEl.checked = false;
          setStatus('cbtStatus', 'Preset applied: Full 100-question Board Mock (+1 / 0).', 'ok');
        } else if (key === 'neet') {
          if (tierEl) tierEl.value = 'neet';
          if (countEl) countEl.value = '45';
          if (bsebEl) bsebEl.checked = false;
          setStatus('cbtStatus', 'Preset applied: NEET UG pattern (45 questions, +4 / -1).', 'ok');
        } else if (key === 'jee') {
          if (tierEl) tierEl.value = 'jee';
          if (countEl) countEl.value = '30';
          if (bsebEl) bsebEl.checked = false;
          setStatus('cbtStatus', 'Preset applied: JEE Main pattern (30 questions, +4 / -1).', 'ok');
        } else if (key === 'jee_adv') {
          if (tierEl) tierEl.value = 'jee_adv';
          if (countEl) countEl.value = '30';
          if (bsebEl) bsebEl.checked = false;
          setStatus('cbtStatus', 'Preset applied: JEE Advanced pattern (30 questions, +4 / -1).', 'ok');
        }
      });
    });

    function renderQuestionOnly() {
      visited.add(currentIdx);
      const q = session.questions[currentIdx];
      const isHi = medium === 'hi';
      const cap = getChoiceCap();
      const capTag = cap > 0 ? ` · ${answeredCount()}/${cap} cap` : '';
      document.getElementById('cbtQMeta').textContent = isHi
        ? `प्रश्न ${currentIdx + 1} / ${session.questions.length}${q.topicCode ? ` · टॉपिक ${q.topicCode}` : ''}${capTag}`
        : `Question ${currentIdx + 1} of ${session.questions.length}${q.topicCode ? ` · Topic ${q.topicCode}` : ''}${capTag}`;
      const qTextNode = document.getElementById('cbtQuestionText');
      renderSafeInline(qTextNode, medium === 'hi' ? (q.question || q.questionEn) : (q.questionEn || q.question));
      const optsWrap = document.getElementById('cbtOptions');
      clear(optsWrap);
      const opts = (medium === 'hi' ? (q.options || q.optionsEn) : (q.optionsEn || q.options)) || [];
      opts.forEach((opt, oi) => {
        const btn = el('button', {
          type: 'button',
          class: 'opt-btn' + (answers[q.id] === oi ? ' is-selected' : ''),
          onclick: () => {
            if (!canSelectAnswer(q.id)) return;
            answers[q.id] = oi;
            Array.from(optsWrap.querySelectorAll('.opt-btn')).forEach((b, bi) => {
              b.classList.toggle('is-selected', bi === oi);
            });
            updatePaletteButton(currentIdx);
            updatePaletteSummary();
            if (omrSheet && !omrSheet.hidden) renderOmrSheet();
            scheduleSaveCbtState();
          },
        });
        renderSafeInline(btn, `${String.fromCharCode(65 + oi)}. ${opt}`);
        optsWrap.appendChild(btn);
      });
      if (omrSheet && !omrSheet.hidden) renderOmrSheet();
    }

    function renderQuestion() {
      renderQuestionOnly();
      const pal = document.getElementById('cbtPalette');
      if (!pal || pal.children.length !== (session?.questions?.length || 0)) {
        renderPalette();
      } else {
        updatePaletteButton(currentIdx);
        updatePaletteSummary();
      }
    }

    function renderResultCard(res) {
      if (!resultBox || !res) return;
      clear(resultBox);
      const isHi = medium === 'hi';
      resultBox.appendChild(el('div', { class: 'actions', style: 'justify-content:space-between;' },
        el('h2', {
          style: 'margin:0;',
          text: isHi
            ? `स्कोर: ${res.score} / ${res.maxScore} (${res.accuracyPct}% सटीकता)`
            : `Score: ${res.score} / ${res.maxScore} (${res.accuracyPct}% accuracy)`,
        }),
        el('button', {
          type: 'button',
          id: 'cbtPrintResultBtn',
          class: 'btn btn-sm no-print',
          text: isHi ? 'स्कोरकार्ड प्रिंट करें' : 'Print Scorecard',
          onclick: () => window.print(),
        })
      ));
      resultBox.appendChild(el('p', {
        class: 'muted',
        text: isHi
          ? `सही: ${res.correct} · गलत: ${res.wrong} · छूटे: ${res.skipped} · समय: ${fmtTime(res.durationSec)}`
          : `Correct: ${res.correct} · Wrong: ${res.wrong} · Skipped: ${res.skipped} · Time: ${fmtTime(res.durationSec)}`,
      }));

      // ---- Review filter tabs + list ----
      const filterBar = el('div', { class: 'stack', style: 'margin:10px 0 8px;' });
      const filterWrap = el('div', { class: 'stack', role: 'tablist', 'aria-label': isHi ? 'समीक्षा फ़िल्टर' : 'Review filter', style: 'display:flex; flex-direction:row; gap:6px; flex-wrap:wrap; align-items:center;' });
      let filter = 'all';
      const filterBtns = [];
      const tabs = [
        { key: 'all', label: isHi ? 'सभी' : 'All' },
        { key: 'correct', label: isHi ? 'सही' : 'Correct' },
        { key: 'wrong', label: isHi ? 'गलत' : 'Wrong' },
        { key: 'skipped', label: isHi ? 'छूटे' : 'Skipped' },
      ];
      const setFilter = (f) => {
        filter = f;
        filterBtns.forEach((b) => {
          const act = b.dataset.f === f;
          b.classList.toggle('is-active', act);
          b.setAttribute('aria-selected', act ? 'true' : 'false');
          b.setAttribute('tabindex', act ? '0' : '-1');
        });
        renderReview();
      };
      for (const t of tabs) {
        const isAct = filter === t.key;
        const b = el('button', {
          type: 'button',
          class: 'btn btn-sm btn-ghost' + (isAct ? ' is-active' : ''),
          role: 'tab',
          'aria-selected': isAct ? 'true' : 'false',
          tabindex: isAct ? '0' : '-1',
          text: t.label,
          'data-f': t.key,
          onclick: () => setFilter(t.key),
        });
        filterBtns.push(b);
        filterWrap.appendChild(b);
      }
      filterBar.appendChild(filterWrap);
      resultBox.appendChild(filterBar);

      const reviewList = el('div', { class: 'stack', style: 'margin-top:8px;' });
      resultBox.appendChild(reviewList);

      const reviewData = res.reviewData || [];
      const weakItems = reviewData.filter((r) => r.outcome === 'wrong' || r.outcome === 'skipped');
      let showSolutions = true;

      // Action bar: Retry Wrong/Weak + Toggle Step-by-Step Solutions
      const extraBar = el('div', { class: 'actions no-print', style: 'margin-bottom:8px; flex-wrap:wrap;' });
      if (weakItems.length > 0) {
        extraBar.appendChild(el('button', {
          type: 'button',
          class: 'btn btn-sm btn-primary',
          text: isHi ? `कमज़ोर / गलत प्रश्न दोहराएँ (${weakItems.length})` : `Retry Weak / Wrong (${weakItems.length})`,
          onclick: () => {
            const weakIds = new Set(weakItems.map((w) => w.id));
            const retryQs = (session?.questions || []).filter((q) => weakIds.has(q.id));
            if (!retryQs.length) {
              setStatus('cbtStatus', 'No retry questions available in memory.', 'error');
              return;
            }
            const retrySession = {
              ...session,
              attemptId: 'retry-' + Date.now(),
              choiceCap: 0,
              durationSec: Math.max(180, retryQs.length * 45),
              questions: retryQs,
              isLocalRetry: true,
              localReviewKey: weakItems.reduce((acc, w) => { acc[w.id] = w; return acc; }, {}),
            };
            session = retrySession;
            answers = {};
            reviewed = new Set();
            visited = new Set([0]);
            currentIdx = 0;
            remainingSec = session.durationSec;
            isPaused = false;
            resultBox.hidden = true;
            workspace.hidden = false;
            if (activeBar) activeBar.hidden = false;
            if (timerNode) timerNode.hidden = false;
            startTimer();
            renderQuestion();
            renderPalette();
            if (omrSheet && !omrSheet.hidden) renderOmrSheet();
            setStatus('cbtStatus', isHi ? `${retryQs.length} कमज़ोर प्रश्नों का अभ्यास शुरू हुआ।` : `Retry quiz started with ${retryQs.length} weak/missed questions.`, 'ok');
          },
        }));
      }
      const solToggleBtn = el('button', {
        type: 'button',
        class: 'btn btn-sm btn-ghost',
        text: isHi ? 'हल छिपाएँ' : 'Hide Step-by-Step Solutions',
        onclick: () => {
          showSolutions = !showSolutions;
          solToggleBtn.textContent = showSolutions
            ? (isHi ? 'हल छिपाएँ' : 'Hide Step-by-Step Solutions')
            : (isHi ? 'हल दिखाएँ' : 'Show Step-by-Step Solutions');
          renderReview();
        },
      });
      extraBar.appendChild(solToggleBtn);
      resultBox.appendChild(extraBar);

      const outcomeLabels = isHi
        ? { correct: 'सही', wrong: 'गलत', skipped: 'छूटा' }
        : { correct: 'CORRECT', wrong: 'WRONG', skipped: 'SKIPPED' };

      function renderReview() {
        clear(reviewList);
        const pred = reviewData.filter((r) => filter === 'all' || r.outcome === filter);
        if (pred.length === 0) {
          reviewList.appendChild(el('p', { class: 'muted', text: isHi ? 'इस फ़िल्टर में कोई प्रश्न नहीं।' : 'No questions for this filter.' }));
          return;
        }
        for (const r of pred) {
          const chip = el('span', {
            class: 'badge' + (r.outcome === 'correct' ? ' is-ok' : r.outcome === 'wrong' ? ' is-error' : ''),
            text: outcomeLabels[r.outcome] || String(r.outcome || '').toUpperCase(),
          });
          const title = el('strong');
          const qLabel = isHi ? (r.question || r.questionEn || r.id) : (r.questionEn || r.question || r.id);
          const correctLetter = String.fromCharCode(65 + r.correctIndex);
          renderSafeInline(title, isHi ? `${qLabel} · सही उत्तर: ${correctLetter}` : `${qLabel} · Correct: ${correctLetter}`);
          const sel = r.selectedIndex !== null ? String.fromCharCode(65 + r.selectedIndex) : '—';
          const meta = el('p', { class: 'muted', text: isHi ? `आपका उत्तर: ${sel}` : `Your answer: ${sel}` });
          let solBox = null;
          if (showSolutions) {
            const expText = (isHi ? (r.explanation || r.explanationEn) : (r.explanationEn || r.explanation)) || '';
            const optsArr = (isHi ? (r.options || r.optionsEn) : (r.optionsEn || r.options)) || [];
            const correctOptText = optsArr[r.correctIndex] || '';
            solBox = el('div', { class: 'cbt-sol-box' });
            if (correctOptText) {
              const ansLine = el('div', { style: 'font-weight:600; margin-bottom:4px;' });
              renderSafeInline(ansLine, `${isHi ? 'सही विकल्प' : 'Correct Option'} ${correctLetter}: ${correctOptText}`);
              solBox.appendChild(ansLine);
            }
            const expLine = el('div', { class: 'muted' });
            renderSafeInline(expLine, expText || (isHi ? 'स्टेप-बाय-स्टेप व्याख्या इस प्रश्न के लिए जल्द उपलब्ध होगी।' : 'No extra explanation attached for this question.'));
            solBox.appendChild(expLine);
          }
          reviewList.appendChild(el('div', { class: 'card mcq-card' }, chip, title, meta, solBox));
        }
      }

      // ---- Chapter-wise diagnostic bars ----
      const chapMap = {};
      for (const r of reviewData) {
        const cid = r.chapterId || 0;
        if (!chapMap[cid]) chapMap[cid] = { total: 0, correct: 0, wrong: 0, skipped: 0 };
        chapMap[cid].total++;
        if (r.outcome === 'correct') chapMap[cid].correct++;
        else if (r.outcome === 'wrong') chapMap[cid].wrong++;
        else if (r.outcome === 'skipped') chapMap[cid].skipped++;
      }
      const chapEntries = Object.entries(chapMap).sort((a, b) => a[0] - b[0]);
      if (chapEntries.length > 0) {
        const chapBox = el('div', { class: 'stack', style: 'margin-top:14px;' });
        chapBox.appendChild(el('h3', { text: isHi ? 'अध्यायवार निदान' : 'Chapter-wise Diagnostic' }));
        const bars = el('div', { class: 'stack', style: 'display:flex; flex-direction:column; gap:6px;' });
        for (const [cid, d] of chapEntries) {
          const pct = d.total > 0 ? Math.round((d.correct / d.total) * 100) : 0;
          const row = el('div', { class: 'stack', style: 'display:flex; align-items:center; gap:8px;' });
          row.appendChild(el('span', { style: 'min-width:90px; font-size:0.85rem;', text: isHi ? `अध्याय ${cid}` : `Chapter ${cid}` }));
          const barWrap = el('div', { style: 'flex:1; height:10px; background:var(--elev); border-radius:5px; overflow:hidden;' });
          const bar = el('div', { style: `height:100%; width:${pct}%; background:${pct >= 70 ? '#22c55e' : pct >= 40 ? '#eab308' : '#ef4444'};` });
          barWrap.appendChild(bar);
          row.appendChild(barWrap);
          row.appendChild(el('span', { style: 'min-width:44px; font-size:0.85rem; font-variant-numeric:tabular-nums;', text: `${d.correct}/${d.total} (${pct}%)` }));
          bars.appendChild(row);
        }
        chapBox.appendChild(bars);
        resultBox.appendChild(chapBox);
      }

      renderReview();
    }

    async function submitTest() {
      if (!session) return;
      if (timerId) { clearInterval(timerId); timerId = null; }
      if (!session.isLocalRetry && !authToken && !currentUser) {
        setStatus('cbtStatus', medium === 'hi' ? 'सर्वर पर टेस्ट सबमिट और स्कोर करने के लिए कृपया साइन इन करें।' : 'Please sign in to submit and score your attempt on the server.', 'error');
        openAuthModal();
        return;
      }
      if (session.isLocalRetry && session.localReviewKey) {
        const elapsed = Math.max(1, session.durationSec - remainingSec);
        let correct = 0; let wrong = 0; let skipped = 0;
        const reviewData = session.questions.map((q) => {
          const ref = session.localReviewKey[q.id] || {};
          const sel = answers[q.id] !== undefined ? Number(answers[q.id]) : null;
          let outcome = 'skipped';
          if (sel === null) skipped++;
          else if (sel === Number(ref.correctIndex)) { correct++; outcome = 'correct'; }
          else { wrong++; outcome = 'wrong'; }
          return { ...ref, selectedIndex: sel, outcome, chapterId: q.chapterId, topicId: q.topicId };
        });
        const acc = (correct + wrong) > 0 ? Math.round((correct / (correct + wrong)) * 1000) / 10 : 0;
        isPaused = false; hidePauseOverlay(); closeMobilePalette();
        if (activeBar) activeBar.hidden = true;
        if (timerNode) timerNode.hidden = true;
        if (omrSheet) omrSheet.hidden = true;
        workspace.hidden = true;
        resultBox.hidden = false;
        lastResultData = { score: correct, maxScore: reviewData.length, correct, wrong, skipped, total: reviewData.length, accuracyPct: acc, durationSec: elapsed, reviewData };
        renderResultCard(lastResultData);
        setStatus('cbtStatus', medium === 'hi' ? 'रि-प्रैक्टिस क्विज़ का परिणाम तैयार है।' : 'Retry practice quiz scored.', 'ok');
        return;
      }
      try {
        const elapsed = Math.max(1, session.durationSec - remainingSec);
        const res = await api('/api/quiz/submit', {
          method: 'POST',
          body: { attemptId: session.attemptId, answers, durationSec: elapsed },
        });
        // Clear saved in-progress state since the test is now complete
        clearCbtState(session.attemptId);
        isPaused = false;
        hidePauseOverlay();
        closeMobilePalette();
        if (activeBar) activeBar.hidden = true;
        if (timerNode) timerNode.hidden = true;
        if (omrSheet) omrSheet.hidden = true;

        workspace.hidden = true;
        resultBox.hidden = false;

        const reviewData = (res.review || []).map((r) => {
          const q = session.questions.find((qq) => qq.id === r.id) || {};
          return { ...r, chapterId: q.chapterId, topicId: q.topicId };
        });
        lastResultData = { ...res, reviewData };
        renderResultCard(lastResultData);
        setStatus('cbtStatus', medium === 'hi' ? 'टेस्ट का स्कोर हो गया और एनालिटिक्स में सहेजा गया।' : 'Test scored and saved to your analytics.', 'ok');
      } catch (err) {
        setStatus('cbtStatus', err.message, 'error');
      }
    }

    document.getElementById('cbtSetupForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const chapterIds = String(fd.get('chapterIds') || '').split(',').map((s) => Number(s.trim())).filter((n) => n > 0);
      const topicIds = String(fd.get('topicIds') || '').split(',').map((s) => s.trim()).filter(Boolean);
      const isHi = medium === 'hi';
      setStatus('cbtStatus', isHi ? 'टेस्ट तैयार हो रहा है...' : 'Generating test...');
      resultBox.hidden = true;
      lastResultData = null;
      try {
        session = await api('/api/quiz/generate', {
          method: 'POST',
          body: {
            class: String(fd.get('class')),
            subject: String(fd.get('subject')),
            chapterIds,
            topicIds,
            tier: String(fd.get('tier')),
            count: Number(fd.get('count') || 10),
            bsebChoice: !!fd.get('bsebChoice'),
            teamCode: String(fd.get('teamCode') || '').trim(),
            lang: medium,
          },
        });
        ctx().ensureUrduFontLoaded?.(session.subjectId);
        const resumed = await maybeResumeSaved(session);
        if (!resumed) {
          answers = {};
          reviewed = new Set();
          visited = new Set([0]);
          currentIdx = 0;
          remainingSec = session.durationSec;
        }
        isPaused = false;
        setSetupCollapsed(true);
        renderPauseBtn();
        hidePauseOverlay();
        renderPaperBanner(session);
        startTimer();
        workspace.hidden = false;
        saveCbtQuestionsOnce(session);
        saveCbtState();
        renderQuestion();
        renderPalette();
        const activeNowHi = medium === 'hi';
        setStatus('papersStatus', '');
        setStatus('cbtPyqStatus', '');
        setStatus('cbtStatus', session.persisted
          ? (activeNowHi ? 'लाइव टेस्ट सक्रिय (सर्वर द्वारा स्कोर किया जाएगा)।' : 'Live test active (server-scored).')
          : (activeNowHi ? 'अतिथि पूर्वावलोकन सक्रिय। स्कोर सहेजने के लिए साइन इन करें।' : 'Guest preview active. Sign in to persist score.'), 'ok');
      } catch (err) {
        setStatus('cbtStatus', err.message, 'error');
      }
    });

    async function confirmAndSubmit() {
      if (!session) return;
      const total = session.questions.length;
      let answeredCount = 0;
      let markedCount = 0;
      for (const q of session.questions) {
        if (answers[q.id] !== undefined) answeredCount++;
        if (reviewed.has(q.id)) markedCount++;
      }
      const unansweredCount = Math.max(0, total - answeredCount);
      const isHi = medium === 'hi';
      const confirmed = await openCbtConfirmModal({
        title: isHi ? 'क्या आप टेस्ट सबमिट करना चाहते हैं?' : 'Submit Test?',
        message: isHi
          ? `शेष समय: ${fmtTime(remainingSec)}। सबमिट करने के बाद आप उत्तर नहीं बदल सकेंगे।`
          : `Time remaining: ${fmtTime(remainingSec)}. You cannot change answers after submitting.`,
        stats: [
          { label: isHi ? 'उत्तरित' : 'Answered', value: answeredCount },
          { label: isHi ? 'समीक्षा' : 'Marked', value: markedCount },
          { label: isHi ? 'अनुत्तरित' : 'Unanswered', value: unansweredCount },
        ],
        confirmText: isHi ? 'टेस्ट सबमिट करें' : 'Submit Test',
        cancelText: isHi ? 'टेस्ट जारी रखें' : 'Continue Test',
      });
      if (!confirmed) return;
      hidePauseOverlay();
      await submitTest();
    }

    document.getElementById('cbtPrevBtn')?.addEventListener('click', () => { if (session && currentIdx > 0) navigateToQuestion(currentIdx - 1); });
    document.getElementById('cbtNextBtn')?.addEventListener('click', () => { if (session && currentIdx < session.questions.length - 1) navigateToQuestion(currentIdx + 1); });
    document.getElementById('cbtClearBtn')?.addEventListener('click', () => {
      if (!session) return;
      delete answers[session.questions[currentIdx].id];
      document.querySelectorAll('#cbtOptions .opt-btn').forEach((b) => b.classList.remove('is-selected'));
      updatePaletteButton(currentIdx);
      updatePaletteSummary();
      scheduleSaveCbtState();
    });
    document.getElementById('cbtReviewBtn')?.addEventListener('click', () => {
      if (!session) return;
      const q = session.questions[currentIdx];
      if (reviewed.has(q.id)) reviewed.delete(q.id); else reviewed.add(q.id);
      updatePaletteButton(currentIdx);
      updatePaletteSummary();
      scheduleSaveCbtState();
      toast(reviewed.has(q.id) ? (medium === 'hi' ? 'समीक्षा के लिए चिह्नित' : 'Marked for review') : (medium === 'hi' ? 'समीक्षा चिह्न हटाया गया' : 'Review mark removed'), 'info');
    });
    document.getElementById('cbtPauseBtn')?.addEventListener('click', () => {
      if (isPaused) resumeTest(); else pauseTest();
    });
    document.getElementById('cbtResumeBtn')?.addEventListener('click', resumeTest);
    document.getElementById('cbtSubmitPausedBtn')?.addEventListener('click', confirmAndSubmit);
    document.getElementById('cbtSubmitBtn')?.addEventListener('click', confirmAndSubmit);

    // Auto-save on page refresh / close so a live test is not lost
    window.addEventListener('beforeunload', () => {
      if (session) saveCbtState();
    });

    // ---------------- Subjective Paper View (short / long questions, printable) ----------------
    const subjModal = document.getElementById('cbtSubjectiveModal');
    const subjContent = document.getElementById('cbtSubjContent');
    const subjTitle = document.getElementById('cbtSubjTitle');
    function closeSubjectiveView() {
      if (!subjModal || subjModal.hidden) return;
      subjModal.hidden = true;
      document.body.classList.remove('printing-subjective');
      ctx().deactivateFocusTrap?.(subjModal);
    }
    window.addEventListener('afterprint', () => {
      document.body.classList.remove('printing-subjective');
    });
    if (subjModal) {
      document.getElementById('cbtSubjClose')?.addEventListener('click', closeSubjectiveView);
      document.getElementById('cbtSubjPrint')?.addEventListener('click', () => {
        document.body.classList.add('printing-subjective');
        window.print();
      });
      subjModal.querySelector('.cbt-subjective-backdrop')?.addEventListener('click', closeSubjectiveView);
    }
    function openSubjectiveView(paper) {
      if (!subjModal || !subjContent || !subjTitle) return;
      const isHi = medium === 'hi';
      const meta = (paper && paper.meta) || {};
      const p = (paper && paper.paper) || {};
      clear(subjContent);
      subjTitle.textContent = meta.title || p.title || (isHi ? 'वर्णनात्मक प्रश्नपत्र' : 'Subjective Paper');
      const metaCard = el('div', { class: 'card stack', style: 'margin-bottom:12px;' });
      metaCard.appendChild(el('p', {
        class: 'muted',
        text: `${meta.patternLabel || ''} · ${meta.totalMarks || p.totalMarks || 0} ${isHi ? 'अंक' : 'Marks'} · ${meta.durationMinutes || p.durationMinutes || 0} ${isHi ? 'मिनट' : 'min'}`,
      }));
      if (meta.shortChoiceCap || p.shortCount) {
        const sCap = meta.shortChoiceCap || p.shortChoiceCap || 0;
        const sTot = meta.shortCount || p.shortCount || 0;
        metaCard.appendChild(el('p', {
          class: 'muted',
          text: isHi ? `लघु (2 अंक): ${sTot} में से ${sCap} हल करें` : `Short (2M): Attempt ${sCap} of ${sTot}`,
        }));
      }
      if (meta.longChoiceCap || p.longCount) {
        const lCap = meta.longChoiceCap || p.longChoiceCap || 0;
        const lTot = meta.longCount || p.longCount || 0;
        metaCard.appendChild(el('p', {
          class: 'muted',
          text: isHi ? `दीर्घ (5 अंक): ${lTot} में से ${lCap} हल करें` : `Long (5M): Attempt ${lCap} of ${lTot}`,
        }));
      }
      subjContent.appendChild(metaCard);
      const renderBlock = (title, items, markLabel) => {
        if (!items || items.length === 0) return;
        subjContent.appendChild(el('h3', { text: title }));
        for (const q of items) {
          const card = el('div', { class: 'card mcq-card stack' });
          const head = el('strong');
          renderSafeInline(head, `${q.id || 'Q'} · ${q.marks || markLabel || ''}${isHi ? ' अंक' : 'M'}`);
          const qText = el('p');
          renderSafeInline(qText, (isHi ? (q.question || q.questionEn) : (q.questionEn || q.question)) || '');
          const ans = el('p', { class: 'muted' });
          const pts = isHi ? (q.answerPoints || q.answerPointsEn || []) : (q.answerPointsEn || q.answerPoints || []);
          renderSafeInline(ans, (isHi ? 'उत्तर बिंदु: ' : 'Answer points: ') + (Array.isArray(pts) ? pts.join(' ') : String(pts || '')));
          card.appendChild(head);
          card.appendChild(qText);
          card.appendChild(ans);
          subjContent.appendChild(card);
        }
      };
      renderBlock(isHi ? 'लघु उत्तरीय प्रश्न (2 अंक)' : 'Short Answer Questions (2M)', p.shortQuestions, 2);
      renderBlock(isHi ? 'दीर्घ उत्तरीय प्रश्न (5 अंक)' : 'Long Answer Questions (5M)', p.longQuestions, 5);
      subjModal.hidden = false;
      ctx().activateFocusTrap?.(subjModal, {
        initialFocus: document.getElementById('cbtSubjClose'),
        onClose: closeSubjectiveView,
      });
    }
    window.AbhyasApp.openSubjectiveView = openSubjectiveView;
    applyCbtStaticI18n();
    pruneExpiredCbtStorage();
    initCbtPapers();
    initPyqPacks();
    refreshCbtSubjects(cbtUrlSubj).then(() => checkAndOfferPageReloadResume());
  }

  // ---------------- Model Papers Browser inside CBT ----------------
  function initCbtPapers() {
    const { api, el, clear, setStatus } = ctx();
    const grid = document.getElementById('cbtPapersGrid');
    const search = document.getElementById('papersSearchInput');
    if (!grid) return;

    let cached = [];
    let totalPapersCount = null;
    let searchTimer = null;
    let paperDetailAbort = null;

    function updatePapersStatus() {
      if (totalPapersCount === null) return;
      const isHi = (ctx().getLang ? ctx().getLang() : 'en') === 'hi';
      setStatus('papersStatus', isHi ? `${totalPapersCount} आधिकारिक मॉडल पेपर सूचीबद्ध हैं।` : `${totalPapersCount} official model papers indexed.`, 'ok');
    }

    function render(filter = '') {
      clear(grid);
      const lang = ctx().getLang ? ctx().getLang() : 'en';
      const isHi = lang === 'hi';
      const q = filter.trim().toLowerCase();
      const rows = cached.filter((p) => !q || String(p.subjectEnglish || p.subjectHindi || p.subjectId || p.title || '').toLowerCase().includes(q)).slice(0, 24);
      for (const p of rows) {
        grid.appendChild(el('div', { class: 'card subject-card' },
          el('div', { class: 'actions', style: 'justify-content:space-between;' },
            el('span', { class: 'badge', text: `${p.year || 2027} · ${p.totalMarks || 70}${isHi ? ' अंक' : 'M'}` }),
            el('span', { class: 'badge badge-spark', text: p.hasFullQuestions ? (isHi ? 'पूर्ण पैक' : 'Full Pack') : (isHi ? 'ब्लूप्रिंट' : 'Blueprint') })
          ),
          el('h3', { text: isHi ? (p.subjectHindi || p.subjectEnglish || p.title) : (p.subjectEnglish || p.subjectId || p.title) }),
          el('p', { class: 'muted', text: `${p.mcqCount || p.mcqChoiceCap || 0} MCQs · ${p.durationMinutes || 180} ${isHi ? 'मिनट' : 'min'}${p.patternLabel ? ` · ${p.patternLabel}` : ''}` }),
          el('div', { class: 'actions no-print' },
            el('button', {
              type: 'button',
              class: 'btn btn-sm btn-primary',
              text: isHi ? 'CBT शुरू करें' : 'Start CBT',
              onclick: async () => {
                setStatus('papersStatus', isHi ? 'पेपर CBT तैयार हो रहा है...' : 'Launching paper CBT...');
                try {
                  const res = await api('/api/quiz/generate-from-paper', {
                    method: 'POST',
                    body: { paperId: p.id, lang },
                  });
                  setStatus('papersStatus', '');
                  ctx().setPendingPaperSession(res);
                  window.dispatchEvent(new CustomEvent('abhyas:paper-session'));
                } catch (err) {
                  setStatus('papersStatus', err.message, 'error');
                }
              },
            }),
            el('button', {
              type: 'button',
              class: 'btn btn-sm',
              text: isHi ? 'पेपर जानकारी / वर्णनात्मक' : 'Paper Info / Subjective',
              onclick: async () => {
                if (paperDetailAbort) paperDetailAbort.abort();
                paperDetailAbort = new AbortController();
                try {
                  const detail = await api(`/api/papers/get?id=${encodeURIComponent(p.id)}`, { signal: paperDetailAbort.signal });
                  if (window.AbhyasApp && typeof window.AbhyasApp.openSubjectiveView === 'function') {
                    window.AbhyasApp.openSubjectiveView(detail);
                  } else {
                    setStatus('papersStatus', isHi ? `${p.title} — ${detail.hasFullQuestions ? 'पूर्ण पेपर सेट तैयार' : 'ब्लूप्रिंट लोड हो गया (' + (p.patternLabel || '') + ')'}` : `${p.title} — ${detail.hasFullQuestions ? 'Full pack ready' : 'Blueprint metadata loaded (' + (p.patternLabel || '') + ')'}`, 'ok');
                  }
                  const subjSel = document.getElementById('cbtSubject');
                  if (subjSel && p.subjectId) {
                    if (!Array.from(subjSel.options).some((o) => o.value === p.subjectId)) {
                      subjSel.appendChild(el('option', { value: p.subjectId, text: p.subjectEnglish || p.subjectId }));
                    }
                    subjSel.value = p.subjectId;
                  }
                } catch (err) {
                  if (err && err.name === 'AbortError') return;
                  setStatus('papersStatus', err.message, 'error');
                }
              },
            })
          )
        ));
      }
    }

    search?.addEventListener('input', () => {
      const val = search.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => render(val), 180);
    });
    window.addEventListener('abhyas:lang', () => {
      render(search?.value || '');
      updatePapersStatus();
    });
    api('/api/papers/list')
      .then((res) => {
        cached = res.papers || [];
        totalPapersCount = res.count || cached.length;
        render('');
        updatePapersStatus();
      })
      .catch((err) => setStatus('papersStatus', err.message, 'error'));
  }

  // ---------------- Competitive, JNVST, Under-10 & Exam-Track PYQ Packs ----------------
  function initPyqPacks() {
    const { api, el, clear, setStatus } = ctx();
    const grid = document.getElementById('cbtPyqGrid');
    const tabs = document.querySelectorAll('[data-pyq-pack]');
    if (!grid || tabs.length === 0) return;

    let activePack = tabs[0].dataset.pyqPack || 'competitive';
    let pyqAbort = null;

    async function loadPack(packName) {
      activePack = packName;
      if (pyqAbort) pyqAbort.abort();
      pyqAbort = new AbortController();
      const { signal } = pyqAbort;
      const lang = ctx().getLang ? ctx().getLang() : 'en';
      const isHi = lang === 'hi';
      tabs.forEach((b) => {
        const active = b.dataset.pyqPack === packName;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
        b.setAttribute('tabindex', active ? '0' : '-1');
      });
      clear(grid);
      setStatus('cbtPyqStatus', isHi ? 'PYQ पैक लोड हो रहा है...' : 'Loading PYQ pack...');
      try {
        const res = await api(`/api/papers/${encodeURIComponent(packName)}`, { signal });
        if (signal.aborted) return;
        const pack = res.pack || {};
        const items = Array.isArray(pack.sets) ? pack.sets : (Array.isArray(pack.tracks) ? pack.tracks : []);
        if (items.length === 0) {
          grid.appendChild(el('div', { class: 'card empty-state', text: isHi ? 'इस श्रेणी में कोई पैक उपलब्ध नहीं है।' : 'No packs available in this category.' }));
          setStatus('cbtPyqStatus', isHi ? 'कोई सेट नहीं मिला।' : 'No sets found.');
          return;
        }
        for (const item of items) {
          const mcqs = Array.isArray(item.mcqs) ? item.mcqs : [];
          const shortQs = Array.isArray(item.shortQuestions) ? item.shortQuestions : [];
          const longQs = Array.isArray(item.longQuestions) ? item.longQuestions : [];
          const title = isHi ? (item.titleHi || item.title || pack.titleHi || pack.title) : (item.title || item.titleHi || pack.title);
          const subjId = item.subjectId || pack.subjectId || 'physics';
          const clsId = item.classId || pack.classId || 'class12';
          const tier = item.tier || pack.tier || 'board';
          const totalMarks = item.totalMarks || pack.totalMarks || 70;
          const durMin = item.durationMinutes || pack.durationMinutes || 60;

          grid.appendChild(el('div', { class: 'card subject-card' },
            el('div', { class: 'actions', style: 'justify-content:space-between;' },
              el('span', { class: 'badge', text: `${item.year || 2026} · ${totalMarks}M` }),
              el('span', { class: 'badge badge-spark', text: item.source || String(tier).toUpperCase() })
            ),
            el('h3', { text: title }),
            el('p', { class: 'muted', text: `${mcqs.length} MCQs · ${shortQs.length + longQs.length} Subjective · ${durMin} min` }),
            el('div', { class: 'actions no-print' },
              el('button', {
                type: 'button',
                class: 'btn btn-sm btn-primary',
                text: isHi ? 'अभ्यास / CBT शुरू करें' : 'Start Practice',
                onclick: async () => {
                  try {
                    const chIds = Array.isArray(item.chapters) && item.chapters.length ? item.chapters : (item.chapterId ? [item.chapterId] : [1]);
                    const resQuiz = await api('/api/quiz/generate', {
                      method: 'POST',
                      body: {
                        class: clsId,
                        subject: subjId,
                        chapterIds: chIds,
                        tier,
                        count: Math.min(30, item.mcqChoiceCap || mcqs.length || 10),
                        lang,
                      },
                    });
                    resQuiz.patternLabel = title;
                    resQuiz.totalMarks = totalMarks;
                    ctx().setPendingPaperSession(resQuiz);
                    window.dispatchEvent(new CustomEvent('abhyas:paper-session'));
                  } catch (_err) {
                    if (mcqs.length > 0) {
                      ctx().setPendingPaperSession({
                        ok: true,
                        attemptId: `pyq-${item.id || Date.now()}`,
                        persisted: false,
                        class: clsId,
                        subjectId: subjId,
                        tier,
                        paperId: item.id || packName,
                        source: 'pyq_pack_preview',
                        patternLabel: title,
                        totalMarks,
                        durationSec: Math.max(180, durMin * 60),
                        questions: mcqs.map((m, idx) => ({
                          id: m.id || `pyq-q-${idx}`,
                          chapterId: m.chapterId || 1,
                          topicId: m.topicId || '',
                          topicCode: m.topicCode || '',
                          question: m.question || '',
                          questionEn: m.questionEn || '',
                          options: Array.isArray(m.options) ? m.options : [],
                          optionsEn: Array.isArray(m.optionsEn) ? m.optionsEn : [],
                        })),
                      });
                      window.dispatchEvent(new CustomEvent('abhyas:paper-session'));
                    } else {
                      setStatus('cbtPyqStatus', isHi ? 'इस सेट के लिए प्रश्न उपलब्ध नहीं हैं।' : 'No questions available for this set.', 'error');
                    }
                  }
                },
              }),
              (shortQs.length > 0 || longQs.length > 0) ? el('button', {
                type: 'button',
                class: 'btn btn-sm',
                text: isHi ? 'वर्णनात्मक प्रश्न' : 'Subjective Qs',
                onclick: () => {
                  if (window.AbhyasApp && typeof window.AbhyasApp.openSubjectiveView === 'function') {
                    window.AbhyasApp.openSubjectiveView({
                      meta: { title, patternLabel: item.source || pack.title, totalMarks, durationMinutes: durMin },
                      paper: { title, totalMarks, durationMinutes: durMin, shortQuestions: shortQs, longQuestions: longQs },
                    });
                  }
                },
              }) : null
            )
          ));
        }
        setStatus('cbtPyqStatus', `${items.length} ${isHi ? 'सेट लोड हुए' : 'pack set(s) loaded'}: ${isHi ? (pack.titleHi || pack.title) : (pack.title || packName)}`, 'ok');
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        setStatus('cbtPyqStatus', err.message, 'error');
      }
    }

    tabs.forEach((btn) => {
      btn.addEventListener('click', () => loadPack(btn.dataset.pyqPack));
    });
    window.addEventListener('abhyas:lang', () => loadPack(activePack));
    loadPack(activePack);
  }

  // ---------------- Team Hub & Lobby Invite Card ----------------
  async function copyText(text, successMsg) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        toast(successMsg, 'ok');
        return true;
      }
    } catch { /* fallback below */ }
    const ta = el('textarea', { readonly: true, text });
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    if (ok) toast(successMsg, 'ok');
    return ok;
  }

  if (document.readyState !== 'loading' && document.body?.dataset?.page === 'cbt' && window.AbhyasApp) {
    initCbt();
  }

