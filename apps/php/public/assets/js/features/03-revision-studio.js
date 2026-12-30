  // ---------------- Revision Studio: 13 modes + focus timer + TTS ----------------
  function initRevisionStudio() {
    const { api, el, clear, setStatus, toast, hasToken, openAuthModal, renderSafeInline, getLang } = ctx();
    const modeStrip = document.getElementById('revModeStrip');
    const panels = document.getElementById('revStudioPanels');
    const statusNode = document.getElementById('revStudioStatus');
    if (!modeStrip || !panels) return;

    const isHi = () => getLang() === 'hi';
    const T = (en, hi) => (isHi() ? hi : en);

    const clsSel = document.getElementById('revClass');
    const subjSel = document.getElementById('revSubjectSel');
    const chSel = document.getElementById('revChapterSelect');
    const chInput = document.getElementById('revChapterId');
    const loadBtn = document.getElementById('revLoadChapterBtn');

    const urlParams = new URLSearchParams(window.location.search || '');
    const initClassParam = urlParams.get('class');
    const initSubjParam = urlParams.get('subject') || '';
    const initChapterParam = urlParams.get('chapter');
    if (clsSel && initClassParam && Array.from(clsSel.options).some((o) => o.value === initClassParam)) {
      clsSel.value = initClassParam;
    } else if (clsSel) {
      const synced = getActiveClassTrack();
      if (synced && Array.from(clsSel.options).some((o) => o.value === synced)) {
        clsSel.value = synced;
      }
    }
    if (chInput && initChapterParam && /^\d+$/.test(initChapterParam) && Number(initChapterParam) > 0) {
      chInput.value = initChapterParam;
    }

    let subjects = [];
    let currentChapter = null;
    let currentCards = [];
    let isLoadingChapter = true;
    let activeMode = 'chapter_quiz';
    let sprintTick = null;
    let sprintAutoTimeout = null;
    let fcFilter = 'all';
    let fcSearch = '';
    let fcShuffled = false;
    let fcFilteredCards = [];
    let fcIdx = 0;

    const MODES = [
      { id: 'chapter_quiz', icon: '✓', en: '10-Q Chapter Quiz', hi: '10-Q अध्याय क्विज़' },
      { id: 'due_today', icon: '⏰', en: 'Due Today', hi: 'आज देय' },
      { id: 'flashcards', icon: '🃏', en: 'Flashcards', hi: 'फ्लैशकार्ड' },
      { id: 'diagram_quiz', icon: '🔬', en: 'Diagram Quiz', hi: 'आरेख क्विज़', conditional: true },
      { id: 'last_hour', icon: '⚡', en: 'Last-Hour Sheet', hi: '1-पेज शीट' },
      { id: 'weak_topics', icon: '🎯', en: 'Weak Topics', hi: 'कमज़ोर टॉपिक' },
      { id: 'rapid_sheet', icon: '📄', en: '5-Min Sheet', hi: '5-मिनट शीट' },
      { id: 'sprint', icon: '🔥', en: '10-Q Sprint', hi: '10-Q स्प्रिंट' },
      { id: 'true_false', icon: '✓/✕', en: 'True/False', hi: 'सत्य/असत्य' },
      { id: 'fill_blank', icon: '✎', en: 'Fill Blanks', hi: 'रिक्त स्थान' },
      { id: 'autoplay', icon: '▶', en: 'Auto / Audio', hi: 'ऑटो / ऑडियो' },
      { id: 'match', icon: '🔗', en: 'Match Pairs', hi: 'मिलान करें' },
      { id: 'mistakes', icon: '📕', en: 'Mistakes', hi: 'गलतियाँ' },
    ];

    function cleanupSprint() {
      if (sprintTick) { clearInterval(sprintTick); sprintTick = null; }
      if (sprintAutoTimeout) { clearTimeout(sprintAutoTimeout); sprintAutoTimeout = null; }
    }

    function applyStudioI18n() {
      const setTxt = (id, en, hi) => { const n = document.getElementById(id); if (n) n.textContent = T(en, hi); };
      setTxt('revClassLabel', 'Class', 'कक्षा');
      setTxt('revSubjectSelLabel', 'Subject', 'विषय');
      setTxt('revChapterLabel', 'Chapter', 'अध्याय');
      setTxt('revLoadChapterBtn', 'Load Chapter', 'अध्याय लोड करें');
      setTxt('revOfflineHint', '📱 Offline · deck cached in browser', '📱 ऑफ़लाइन · डेक ब्राउज़र में कैश्ड');
      setTxt('revFcLoadBtn', 'Reload Deck', 'डेक पुनः लोड करें');
      setTxt('revFcPrevBtn', 'Previous', 'पिछला');
      setTxt('revFcFlipBtn', 'Flip Card', 'पलटें');
      setTxt('revFcNextBtn', 'Next', 'अगला');
      setTxt('revFcMasterBtn', 'Toggle Mastered', 'मास्टर्ड बदलें');
      setTxt('revAudioToggle', '🔊 Read VVI', '🔊 VVI सुनें');
      updateAutoBtn();

      for (const m of MODES) {
        const btn = modeStrip.querySelector(`[data-rev-mode="${m.id}"] .rev-mode-label`);
        if (btn) btn.textContent = T(m.en, m.hi);
        const title = document.querySelector(`#revPanel-${m.id} .rev-panel-title`);
        if (title) title.textContent = T(m.en, m.hi);
      }
      const timerTitle = document.getElementById('revTimerHeading');
      if (timerTitle) timerTitle.textContent = T('Focus Session Timer', 'ध्यान सत्र टाइमर');
      const timerBtn = document.getElementById('revTimerBtn');
      if (timerBtn && !focusTick) timerBtn.textContent = focusSeconds > 0 ? T('Resume', 'जारी रखें') : T('Start', 'प्रारंभ');
      else if (timerBtn) timerBtn.textContent = T('Pause', 'रोकें');
      const timerResetBtn = document.getElementById('revTimerResetBtn');
      if (timerResetBtn) timerResetBtn.textContent = T('Reset', 'रीसेट');
      const fcSearchInput = document.getElementById('revFcSearchInput');
      if (fcSearchInput) fcSearchInput.placeholder = T('Search cards…', 'कार्ड खोजें…');
      const fcShuffleBtn = document.getElementById('revFcShuffleBtn');
      if (fcShuffleBtn) fcShuffleBtn.textContent = T(fcShuffled ? 'Unshuffle' : 'Shuffle', fcShuffled ? 'क्रम से' : 'मिलाएँ');
      const fcSpeakBtn = document.getElementById('revFcSpeakBtn');
      if (fcSpeakBtn) fcSpeakBtn.textContent = T('🔊 Speak', '🔊 सुनें');
      const filterLabels = { all: ['All', 'सभी'], new: ['New', 'नए'], review: ['Review', 'दोहराएँ'], mastered: ['Mastered', 'मास्टर्ड'] };
      document.querySelectorAll('[data-rev-fc-filter]').forEach((b) => {
        const lbl = filterLabels[b.dataset.revFcFilter];
        if (lbl) b.textContent = T(lbl[0], lbl[1]);
      });
    }

    function panelId(mode) { return `revPanel-${mode}`; }

    function setMode(mode) {
      cleanupSprint();
      if (activeMode === 'autoplay' && mode !== 'autoplay') cancelTTS();
      Array.from(modeStrip.querySelectorAll('.rev-mode-btn')).forEach((b) => {
        const active = b.dataset.revMode === mode;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
        b.setAttribute('tabindex', active ? '0' : '-1');
      });
      Array.from(panels.children).forEach((p) => { p.hidden = p.id !== panelId(mode); });
      activeMode = mode;
      renderMode(mode);
      setStatus('revStudioStatus', '', '');
    }

    function renderMode(mode) {
      switch (mode) {
        case 'chapter_quiz': renderChapterQuiz(); break;
        case 'due_today': renderDueToday(); break;
        case 'flashcards': renderEmbeddedFlashcards(); break;
        case 'diagram_quiz': renderDiagramQuiz(); break;
        case 'last_hour': renderLastHour(); break;
        case 'weak_topics': renderWeakTopics(); break;
        case 'rapid_sheet': renderRapidSheet(); break;
        case 'sprint': renderSprint(); break;
        case 'true_false': renderTrueFalse(); break;
        case 'fill_blank': renderFillBlank(); break;
        case 'autoplay': renderAutoplay(); break;
        case 'match': renderMatch(); break;
        case 'mistakes': break; // rendered by initRevision
      }
    }

    // ---------- header selector: subjects / chapters / chapter data ----------
    async function loadSubjects() {
      if (!clsSel || !subjSel) return;
      const clsVal = clsSel.value || '12';
      const prev = subjSel.value || initSubjParam;
      setStatus('revStudioStatus', T('Loading subjects…', 'विषय लोड हो रहे हैं…'));
      const subjCacheKey = `abhyas_rev_subjects:${clsVal}`;
      try {
        const res = await api(`/api/subjects?class=${encodeURIComponent(clsVal)}&compact=1&withChapters=1`);
        subjects = Array.isArray(res.subjects) ? res.subjects : [];
        try { localStorage.setItem(subjCacheKey, JSON.stringify(subjects)); } catch { /* ignore */ }
      } catch (err) {
        try {
          const cached = JSON.parse(localStorage.getItem(subjCacheKey) || '[]');
          subjects = Array.isArray(cached) ? cached : [];
        } catch { subjects = []; }
        if (subjects.length === 0) {
          setStatus('revStudioStatus', err.message, 'error');
          return;
        }
      }
      clear(subjSel);
      if (subjects.length === 0) {
        subjSel.appendChild(el('option', { value: '', text: T('No subjects found', 'कोई विषय नहीं मिला') }));
      } else {
        for (const s of subjects) {
          const label = formatNeetJeeSubjectName(s, clsVal, isHi() ? 'hi' : 'en');
          subjSel.appendChild(el('option', { value: s.i, text: label }));
        }
        if (prev && Array.from(subjSel.options).some((o) => o.value === prev)) {
          subjSel.value = prev;
        } else {
          subjSel.value = subjects[0].i;
        }
      }
      refreshChapters();
    }

    function refreshChapters() {
      if (!chSel || !subjSel) return;
      const subjObj = subjects.find((s) => s.i === subjSel.value);
      const chapters = Array.isArray(subjObj?.c) ? subjObj.c : [];
      clear(chSel);
      if (chapters.length === 0) {
        chSel.appendChild(el('option', { value: String(chInput.value || 1), text: `${T('Chapter', 'अध्याय')} ${chInput.value || 1}` }));
        return;
      }
      for (const ch of chapters) {
        const chName = isHi() ? (ch.h || ch.e || '') : (ch.e || ch.h || '');
        chSel.appendChild(el('option', { value: String(ch.i), text: `${T('Ch', 'अध्याय')} ${ch.i} · ${chName}` }));
      }
      const cur = String(chInput.value || 1);
      if (Array.from(chSel.options).some((o) => o.value === cur)) chSel.value = cur;
      else if (chSel.options.length > 0) { chSel.value = chSel.options[0].value; chInput.value = chSel.value; }
    }

    function syncLoadedChapterUi(fromCache) {
      const chTitle = (isHi()
        ? (currentChapter && (currentChapter.titleHindi || currentChapter.titleEnglish))
        : (currentChapter && (currentChapter.titleEnglish || currentChapter.titleHindi))) || '';
      const cacheTag = fromCache ? T(' (offline cache)', ' (ऑफ़लाइन कैश)') : '';
      setStatus('revStudioStatus', `${T('Loaded', 'लोड हुआ')} ${currentCards.length} ${T('cards · ', 'कार्ड · ')}${chTitle}${cacheTag}`, 'ok');
      updateDueBadge();
      const diagramBtn = modeStrip.querySelector('[data-rev-mode="diagram_quiz"]');
      if (diagramBtn) {
        const hasDiagram = currentChapter && (
          (Array.isArray(currentChapter.diagrams) && currentChapter.diagrams.length > 0) ||
          typeof currentChapter.image === 'string' ||
          (Array.isArray(currentChapter.images) && currentChapter.images.length > 0)
        );
        diagramBtn.style.display = hasDiagram ? '' : 'none';
      }
      refreshMode(activeMode);
    }

    function pruneRevCacheKeys(keepKey = '') {
      try {
        const revEntries = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith('abhyas_rev_cache:') && k !== keepKey) {
            let savedAt = 0;
            try { savedAt = JSON.parse(localStorage.getItem(k) || 'null')?.savedAt || 0; } catch { /* ignore */ }
            revEntries.push({ key: k, savedAt });
          }
        }
        revEntries.sort((a, b) => b.savedAt - a.savedAt);
        for (const stale of revEntries.slice(2)) {
          localStorage.removeItem(stale.key);
        }
      } catch { /* ignore */ }
    }

    async function loadChapterData() {
      cleanupSprint();
      if (!subjSel?.value) {
        isLoadingChapter = false;
        setStatus('revStudioStatus', T('Select a subject first.', 'पहले विषय चुनें।'), 'error');
        return;
      }
      isLoadingChapter = true;
      if (activeMode === 'chapter_quiz') renderChapterQuiz();
      const chId = String(chInput?.value || 1);
      const cacheKey = `abhyas_rev_cache:${clsSel.value}:${subjSel.value}:${chId}`;
      setStatus('revStudioStatus', T('Loading chapter…', 'अध्याय लोड हो रहा है…'));
      try {
        const [chData, fcData] = await Promise.all([
          api(`/api/chapter?class=${encodeURIComponent(clsSel.value)}&subject=${encodeURIComponent(subjSel.value)}&id=${encodeURIComponent(chId)}`),
          api(`/api/revision/flashcards?class=${encodeURIComponent(clsSel.value)}&subject=${encodeURIComponent(subjSel.value)}&chapterId=${encodeURIComponent(chId)}&lang=${encodeURIComponent(getLang())}`),
        ]);
        currentChapter = chData.chapter || null;
        currentCards = Array.isArray(fcData.cards) ? fcData.cards : [];
        isLoadingChapter = false;
        try {
          pruneRevCacheKeys(cacheKey);
          const slimChapter = currentChapter ? {
            id: currentChapter.id,
            titleHindi: currentChapter.titleHindi,
            titleEnglish: currentChapter.titleEnglish,
            mcqs: currentChapter.mcqs,
            importantFacts: currentChapter.importantFacts,
            importantFactsEn: currentChapter.importantFactsEn,
            definitions: currentChapter.definitions,
            tableEn: currentChapter.tableEn,
            keyPointGroups: currentChapter.keyPointGroups,
            keyPointGroupsEn: currentChapter.keyPointGroupsEn,
            diagrams: currentChapter.diagrams,
            image: currentChapter.image,
            images: currentChapter.images,
          } : null;
          localStorage.setItem(cacheKey, JSON.stringify({ chapter: slimChapter, cards: currentCards, savedAt: Date.now() }));
        } catch { /* ignore quota */ }
        syncLoadedChapterUi(false);
      } catch (err) {
        try {
          const cached = JSON.parse(localStorage.getItem(cacheKey) || 'null');
          if (cached && (cached.chapter || Array.isArray(cached.cards))) {
            currentChapter = cached.chapter || null;
            currentCards = Array.isArray(cached.cards) ? cached.cards : [];
            isLoadingChapter = false;
            syncLoadedChapterUi(true);
            return;
          }
        } catch { /* ignore */ }
        isLoadingChapter = false;
        setStatus('revStudioStatus', err.message, 'error');
        refreshMode(activeMode);
      }
    }

    function refreshMode(mode) {
      updateDueBadge();
      if (mode === 'mistakes') return;
      renderMode(mode);
    }

    function updateDueBadge() {
      const badge = document.getElementById('revBadgeDueToday');
      if (!badge) return;
      let due = 0;
      for (const c of currentCards) {
        if (isDue(c.key)) due++;
      }
      badge.textContent = String(due);
    }

    clsSel?.addEventListener('change', async () => { await loadSubjects(); if (subjSel.value) await loadChapterData(); });
    subjSel?.addEventListener('change', async () => { refreshChapters(); if (subjSel.value) await loadChapterData(); });
    chSel?.addEventListener('change', () => { if (chInput) chInput.value = chSel.value; loadChapterData(); });
    loadBtn?.addEventListener('click', loadChapterData);

    Array.from(modeStrip.querySelectorAll('.rev-mode-btn')).forEach((b) => {
      b.addEventListener('click', () => setMode(b.dataset.revMode));
    });

    // ---------- helpers ----------
    function shuffle(arr) {
      return arr.map((v) => ({ v, sort: Math.random() })).sort((a, b) => a.sort - b.sort).map((p) => p.v);
    }
    function normalizeMcq(m) {
      const langHi = isHi();
      const text = String((langHi
        ? (m.qHi || m.question || m.q || m.questionEn || m.qEn || m.text)
        : (m.questionEn || m.qEn || m.q || m.question || m.text)) || '');
      let opts = [];
      if (langHi) {
        if (Array.isArray(m.options) && m.options.length) opts = m.options.map(String);
        else if (Array.isArray(m.optionsEn) && m.optionsEn.length) opts = m.optionsEn.map(String);
      } else {
        if (Array.isArray(m.optionsEn) && m.optionsEn.length) opts = m.optionsEn.map(String);
        else if (Array.isArray(m.options) && m.options.length) opts = m.options.map(String);
      }
      if (!opts.length) opts = [m.a, m.b, m.c, m.d].filter((o) => o !== undefined && o !== null && String(o) !== '');
      let correct = m.correctIndex ?? m.answerIndex ?? m.answer ?? m.correct ?? m.correctAnswer;
      if (typeof correct === 'string') {
        const idx = opts.findIndex((o) => String(o).trim() === String(correct).trim());
        const lc = correct.trim().toLowerCase();
        correct = idx >= 0 ? idx : (lc === 'a' ? 0 : lc === 'b' ? 1 : lc === 'c' ? 2 : lc === 'd' ? 3 : Number(lc) || 0);
      }
      correct = Number(correct) || 0;
      if (correct < 0 || correct >= opts.length) correct = 0;
      return { text, opts, correct };
    }
    function isSrsReviewed(cardKey) {
      try {
        return Boolean(localStorage.getItem('abhyas_rev_srs:' + String(cardKey)));
      } catch { return false; }
    }
    function isDue(cardKey) {
      try {
        const raw = localStorage.getItem('abhyas_rev_srs:' + String(cardKey));
        if (!raw) return true;
        const s = JSON.parse(raw);
        const now = Date.now();
        const intervalMs = Number(s.interval || 1) * 86400000;
        return now >= Number(s.last || 0) + intervalMs;
      } catch (e) { return true; }
    }
    function markReviewed(cardKey) {
      try {
        const now = Date.now();
        const raw = localStorage.getItem('abhyas_rev_srs:' + String(cardKey));
        let s = raw ? JSON.parse(raw) : { interval: 1 };
        s.last = now;
        s.interval = Number(s.interval || 1) * (s.ease || 2);
        localStorage.setItem('abhyas_rev_srs:' + String(cardKey), JSON.stringify(s));
      } catch (e) { /* ignore */ }
    }
    function speakSingleText(text) {
      if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
        toast(T('Audio playback not supported in this browser.', 'यह ब्राउज़र ऑडियो प्लेबैक का समर्थन नहीं करता।'), 'error');
        return;
      }
      try {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(String(text || ''));
        u.rate = ttsRate;
        u.lang = isHi() ? 'hi-IN' : 'en-US';
        speechSynthesis.speak(u);
      } catch { /* ignore */ }
    }

    // ---------- 1. chapter_quiz ----------
    function renderChapterQuiz() {
      const box = document.getElementById('revQuizDeck');
      clear(box);
      if (isLoadingChapter && !currentChapter) {
        renderSkeleton(box, 4);
        return;
      }
      const mcqs = Array.isArray(currentChapter?.mcqs) ? currentChapter.mcqs : [];
      if (mcqs.length === 0) {
        box.appendChild(el('p', { class: 'muted', text: isHi() ? 'इस अध्याय में कोई MCQ नहीं मिला।' : 'No MCQs found for this chapter.' }));
        return;
      }
      const questions = shuffle(mcqs).slice(0, 10).map(normalizeMcq).filter((q) => q.text && q.opts.length >= 2);
      if (questions.length === 0) {
        box.appendChild(el('p', { class: 'muted', text: T('No valid MCQs found for this chapter.', 'इस अध्याय में कोई मान्य MCQ नहीं मिला।') }));
        return;
      }
      let qi = 0, score = 0, answered = false;
      const meta = el('p', { class: 'muted rev-q-meta' });
      box.appendChild(meta);
      const qText = el('p', { class: 'rev-q-text' });
      box.appendChild(qText);
      const optsGrid = el('div', { class: 'rev-q-options' });
      box.appendChild(optsGrid);
      const fb = el('div', { class: 'rev-q-feedback' });
      box.appendChild(fb);
      const nav = el('div', { class: 'actions', style: 'margin-top:10px; justify-content:flex-end; gap:8px;' });
      const nextBtn = el('button', { class: 'btn btn-primary', text: T('Next', 'अगला'), type: 'button', disabled: true });
      nav.appendChild(nextBtn);
      box.appendChild(nav);
      function render() {
        answered = false;
        nextBtn.disabled = true;
        const q = questions[qi];
        meta.textContent = `${T('Question', 'प्रश्न')} ${qi + 1}/${questions.length} · ${score} ${T('correct', 'सही')}`;
        qText.textContent = q.text;
        clear(optsGrid);
        for (let i = 0; i < q.opts.length; i++) {
          optsGrid.appendChild(el('button', {
            class: 'rev-q-opt', text: q.opts[i], type: 'button',
            onclick: () => pick(i, q),
          }));
        }
        fb.textContent = '';
      }
      function pick(i, q) {
        if (answered) return;
        answered = true;
        const correct = i === q.correct;
        if (correct) score++;
        Array.from(optsGrid.children).forEach((btn, idx) => {
          if (idx === q.correct) btn.classList.add('is-correct');
          if (idx === i && !correct) btn.classList.add('is-wrong');
          btn.disabled = true;
        });
        fb.textContent = correct ? T('Correct!', 'सही उत्तर!') : T(`Wrong answer. Correct: ${q.opts[q.correct]}`, `गलत उत्तर। सही: ${q.opts[q.correct]}`);
        fb.style.color = correct ? 'var(--ok)' : 'var(--danger)';
        nextBtn.disabled = false;
        markReviewed(q.text);
      }
      function nextQ() {
        qi++;
        if (qi >= questions.length) {
          clear(box);
          box.appendChild(el('h3', { text: T('Quiz Complete', 'क्विज़ पूरा हुआ') }));
          box.appendChild(el('p', { class: 'muted', text: `${score} / ${questions.length} ${T('correct', 'सही')}` }));
          box.appendChild(el('button', { class: 'btn btn-primary', text: T('Retry', 'फिर से'), type: 'button', onclick: () => renderChapterQuiz() }));
          return;
        }
        render();
      }
      nextBtn.addEventListener('click', nextQ);
      render();
    }

    // ---------- 2. due_today ----------
    function renderDueToday() {
      const box = document.getElementById('revDueList');
      clear(box);
      const due = currentCards.filter((c) => isDue(c.key));
      updateDueBadge();
      if (due.length === 0) {
        box.appendChild(el('p', { class: 'muted', text: T('No cards due today.', 'आज कोई कार्ड देय नहीं है।') }));
        return;
      }
      for (const c of due) {
        const front = isHi() ? (c.front || c.frontEn) : (c.frontEn || c.front);
        const back = isHi() ? (c.back || c.backEn) : (c.backEn || c.back);
        const ansNode = el('p', { class: 'muted', text: back, hidden: true });
        const btn = el('button', {
          class: 'btn btn-sm', type: 'button',
          text: T('Reveal & Mark Done', 'उत्तर देखें व पूर्ण करें'),
          onclick: () => {
            if (ansNode.hidden) {
              ansNode.hidden = false;
              btn.textContent = T('Mark Done ✓', 'पूर्ण ✓');
            } else {
              markReviewed(c.key);
              updateDueBadge();
              renderDueToday();
            }
          },
        });
        box.appendChild(el('div', { class: 'row-item' },
          el('div', {}, el('strong', { text: front }), ansNode),
          btn
        ));
      }
    }

    // ---------- 3. flashcards (embedded deck: Search + Filter + Shuffle + Swipe + Audio) ----------
    function ensureFcToolbar() {
      const panel = document.getElementById('revPanel-flashcards');
      const statusEl = document.getElementById('revFcStatus');
      if (!panel || document.getElementById('revFcToolbar')) return;
      const toolbar = el('div', { id: 'revFcToolbar', class: 'rev-fc-toolbar' });
      const searchIn = el('input', {
        id: 'revFcSearchInput', type: 'search', class: 'rev-fc-search',
        placeholder: T('Search cards…', 'कार्ड खोजें…'), value: fcSearch,
      });
      searchIn.addEventListener('input', () => {
        fcSearch = searchIn.value;
        fcIdx = 0;
        renderEmbeddedFlashcards();
      });
      const filterWrap = el('div', { class: 'rev-fc-filters' });
      for (const [key, en, hi] of [['all', 'All', 'सभी'], ['new', 'New', 'नए'], ['review', 'Review', 'दोहराएँ'], ['mastered', 'Mastered', 'मास्टर्ड']]) {
        const fb = el('button', {
          type: 'button', class: `rev-fc-filter-btn${fcFilter === key ? ' is-active' : ''}`,
          'data-rev-fc-filter': key, text: T(en, hi),
          onclick: () => {
            fcFilter = key;
            fcIdx = 0;
            filterWrap.querySelectorAll('.rev-fc-filter-btn').forEach((x) => x.classList.toggle('is-active', x === fb));
            renderEmbeddedFlashcards();
          },
        });
        filterWrap.appendChild(fb);
      }
      const shuffleBtn = el('button', {
        id: 'revFcShuffleBtn', type: 'button', class: 'btn btn-sm btn-ghost',
        text: T(fcShuffled ? 'Unshuffle' : 'Shuffle', fcShuffled ? 'क्रम से' : 'मिलाएँ'),
        onclick: () => {
          fcShuffled = !fcShuffled;
          fcIdx = 0;
          shuffleBtn.textContent = T(fcShuffled ? 'Unshuffle' : 'Shuffle', fcShuffled ? 'क्रम से' : 'मिलाएँ');
          renderEmbeddedFlashcards();
        },
      });
      const speakBtn = el('button', {
        id: 'revFcSpeakBtn', type: 'button', class: 'btn btn-sm btn-ghost',
        text: T('🔊 Speak', '🔊 सुनें'),
        onclick: () => {
          const c = fcFilteredCards[fcIdx];
          if (!c) return;
          const front = isHi() ? (c.front || c.frontEn) : (c.frontEn || c.front);
          const back = isHi() ? (c.back || c.backEn) : (c.backEn || c.back);
          speakSingleText(`${front}. ${back}`);
        },
      });
      toolbar.appendChild(searchIn);
      toolbar.appendChild(filterWrap);
      toolbar.appendChild(shuffleBtn);
      toolbar.appendChild(speakBtn);
      if (statusEl) statusEl.insertAdjacentElement('beforebegin', toolbar);
      else panel.prepend(toolbar);
    }

    function paintCurrentFlashcard() {
      const stage = document.getElementById('revFcStage');
      const cardEl = document.getElementById('revFcCard');
      const frontEl = document.getElementById('revFcFrontText');
      const backEl = document.getElementById('revFcBackText');
      const metaEl = document.getElementById('revFcCardMeta');
      const backMetaEl = document.getElementById('revFcBackMeta');
      if (!stage || !cardEl || !fcFilteredCards.length) return;
      if (fcIdx >= fcFilteredCards.length) fcIdx = 0;
      if (fcIdx < 0) fcIdx = fcFilteredCards.length - 1;
      const c = fcFilteredCards[fcIdx];
      cardEl.classList.remove('is-flipped');
      if (metaEl) metaEl.textContent = `${(c.type || 'point').toUpperCase()} · ${fcIdx + 1}/${fcFilteredCards.length}`;
      if (backMetaEl) backMetaEl.textContent = c.mastered ? T('Mastered', 'मास्टर्ड') : T('Answer', 'उत्तर');
      const masterBtn = document.getElementById('revFcMasterBtn');
      if (masterBtn) masterBtn.textContent = c.mastered ? T('Unmark Mastered', 'मास्टर्ड हटाएँ') : T('Mark as Mastered', 'मास्टर्ड चिह्नित करें');
      const lang = isHi();
      const front = lang ? (c.front || c.frontEn) : (c.frontEn || c.front);
      const back = lang ? (c.back || c.backEn) : (c.backEn || c.back);
      if (renderSafeInline) { renderSafeInline(frontEl, front); renderSafeInline(backEl, back); }
      else { frontEl.textContent = front; backEl.textContent = back; }
    }

    function bindFlashcardControlsOnce() {
      const cardEl = document.getElementById('revFcCard');
      const flip = () => cardEl && cardEl.classList.toggle('is-flipped');
      let touchStartX = 0;
      if (cardEl && !cardEl.dataset.fcBound) {
        cardEl.dataset.fcBound = '1';
        cardEl.addEventListener('click', flip);
        cardEl.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); }
          else if (e.key === 'ArrowLeft' && fcFilteredCards.length) { fcIdx = (fcIdx - 1 + fcFilteredCards.length) % fcFilteredCards.length; paintCurrentFlashcard(); }
          else if (e.key === 'ArrowRight' && fcFilteredCards.length) { fcIdx = (fcIdx + 1) % fcFilteredCards.length; paintCurrentFlashcard(); }
        });
        cardEl.addEventListener('touchstart', (e) => {
          if (e.changedTouches && e.changedTouches[0]) touchStartX = e.changedTouches[0].clientX;
        }, { passive: true });
        cardEl.addEventListener('touchend', (e) => {
          if (!fcFilteredCards.length || !e.changedTouches || !e.changedTouches[0]) return;
          const dx = e.changedTouches[0].clientX - touchStartX;
          if (Math.abs(dx) > 48) {
            fcIdx = dx < 0 ? (fcIdx + 1) % fcFilteredCards.length : (fcIdx - 1 + fcFilteredCards.length) % fcFilteredCards.length;
            paintCurrentFlashcard();
          }
        }, { passive: true });
      }
      const flipBtn = document.getElementById('revFcFlipBtn');
      if (flipBtn && !flipBtn.dataset.fcBound) { flipBtn.dataset.fcBound = '1'; flipBtn.addEventListener('click', flip); }
      const prevBtn = document.getElementById('revFcPrevBtn');
      if (prevBtn && !prevBtn.dataset.fcBound) {
        prevBtn.dataset.fcBound = '1';
        prevBtn.addEventListener('click', () => {
          if (!fcFilteredCards.length) return;
          fcIdx = (fcIdx - 1 + fcFilteredCards.length) % fcFilteredCards.length;
          paintCurrentFlashcard();
        });
      }
      const nextBtn = document.getElementById('revFcNextBtn');
      if (nextBtn && !nextBtn.dataset.fcBound) {
        nextBtn.dataset.fcBound = '1';
        nextBtn.addEventListener('click', () => {
          if (!fcFilteredCards.length) return;
          fcIdx = (fcIdx + 1) % fcFilteredCards.length;
          paintCurrentFlashcard();
        });
      }
      const masterBtn = document.getElementById('revFcMasterBtn');
      if (masterBtn && !masterBtn.dataset.fcBound) {
        masterBtn.dataset.fcBound = '1';
        masterBtn.addEventListener('click', async () => {
          if (!fcFilteredCards.length) return;
          if (!hasToken()) { setStatus('revFcStatus', T('Sign in to sync mastered flashcards.', 'मास्टर्ड फ्लैशकार्ड सिंक करने के लिए साइन इन करें।'), 'error'); openAuthModal(); return; }
          const c = fcFilteredCards[fcIdx];
          const nextState = !c.mastered;
          try {
            await api('/api/revision/flashcards/master', {
              method: 'POST', body: {
                cardKey: c.key, class: clsSel.value, subjectId: subjSel.value,
                chapterId: Number(chInput.value || 1), type: c.type, mastered: nextState,
              },
            });
            c.mastered = nextState;
            renderEmbeddedFlashcards();
            setStatus('revFcStatus', nextState ? T('Marked mastered.', 'मास्टर्ड चिह्नित किया गया।') : T('Unmarked.', 'चिह्न हटाया गया।'), 'ok');
          } catch (err) { setStatus('revFcStatus', err.message, 'error'); }
        });
      }
      const fcLoadBtn = document.getElementById('revFcLoadBtn');
      if (fcLoadBtn && !fcLoadBtn.dataset.fcBound) {
        fcLoadBtn.dataset.fcBound = '1';
        fcLoadBtn.addEventListener('click', () => loadChapterData());
      }
    }

    function renderEmbeddedFlashcards() {
      ensureFcToolbar();
      bindFlashcardControlsOnce();
      const stage = document.getElementById('revFcStage');
      const pocket = document.getElementById('revFcPocket');
      const q = fcSearch.trim().toLowerCase();
      let pool = currentCards.filter((c) => {
        if (fcFilter === 'mastered' && !c.mastered) return false;
        if (fcFilter === 'new' && (c.mastered || isSrsReviewed(c.key))) return false;
        if (fcFilter === 'review' && (c.mastered || !isSrsReviewed(c.key))) return false;
        if (q) {
          const hay = `${c.frontEn || ''} ${c.front || ''} ${c.backEn || ''} ${c.back || ''} ${c.type || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      if (fcShuffled) pool = shuffle(pool);
      fcFilteredCards = pool;
      if (fcFilteredCards.length === 0) {
        if (stage) stage.hidden = true;
        setStatus('revFcStatus', currentCards.length
          ? T('No flashcards match the current filter.', 'वर्तमान फ़िल्टर से कोई फ्लैशकार्ड नहीं मिला।')
          : T('No flashcards available for this chapter.', 'इस अध्याय के लिए कोई फ्लैशकार्ड उपलब्ध नहीं है।'), '');
        clear(pocket);
        return;
      }
      setStatus('revFcStatus', '', '');
      if (stage) stage.hidden = false;
      paintCurrentFlashcard();
      // pocket: formulas & definitions
      clear(pocket);
      const formulas = fcFilteredCards.filter((c) => c.type === 'formula' || c.type === 'definition').slice(0, 12);
      if (formulas.length) {
        pocket.appendChild(el('h2', { text: T('Quick Formula & Definition Pocket', 'त्वरित सूत्र व परिभाषा पॉकेट') }));
        const grid = el('div', { class: 'subject-grid' });
        for (const f of formulas) {
          const lang = isHi();
          const ft = lang ? (f.front || f.frontEn) : (f.frontEn || f.front);
          const fb = lang ? (f.back || f.backEn) : (f.backEn || f.back);
          const fTitleEl = el('strong');
          const fBodyEl = el('p', { class: 'muted' });
          if (renderSafeInline) {
            renderSafeInline(fTitleEl, ft);
            renderSafeInline(fBodyEl, fb);
          } else {
            fTitleEl.textContent = ft;
            fBodyEl.textContent = fb;
          }
          grid.appendChild(el('div', { class: 'card stack' },
            el('span', { class: 'badge', text: f.mastered ? `${f.type} · ${T('Mastered', 'मास्टर्ड')}` : f.type }),
            fTitleEl,
            fBodyEl
          ));
        }
        pocket.appendChild(grid);
      }
    }

    // ---------- 4. diagram_quiz ----------
    function renderDiagramQuiz() {
      const box = document.getElementById('revDiagramPanel');
      clear(box);
      const diagrams = Array.isArray(currentChapter?.diagrams) ? currentChapter.diagrams : [];
      const src = (diagrams.length && (diagrams[0].url || diagrams[0].image || diagrams[0].src))
        || (typeof currentChapter?.image === 'string' ? currentChapter.image : null)
        || (Array.isArray(currentChapter?.images) && currentChapter.images.length ? currentChapter.images[0] : null);
      if (!src) {
        box.appendChild(el('p', { class: 'muted', text: T('No labeled diagrams in this chapter.', 'इस अध्याय में कोई लेबल किया गया आरेख नहीं है।') }));
        return;
      }
      box.appendChild(el('img', {
        src, alt: T('Diagram', 'आरेख'),
        style: 'max-width:100%; max-height:260px; border-radius:8px; border:1px solid var(--border); display:block; margin:0 auto 8px;',
      }));
      const d0 = diagrams[0] || {};
      const expected = String(d0.answer || d0.expected || d0.label || d0.title || d0.caption || '').trim();
      const promptText = d0.question || d0.prompt || d0.label || d0.caption || T('Identify the labeled parts of the diagram', 'आरेख में चिह्नित भागों की पहचान करें');
      box.appendChild(el('p', { class: 'rev-q-text', text: String(promptText) }));
      const input = el('input', { type: 'text', placeholder: T('Type your answer', 'अपना उत्तर लिखें'), class: 'rev-fb-input' });
      const fb = el('div', { class: 'rev-q-feedback' });
      const submit = () => {
        const val = input.value.trim();
        if (!val) {
          fb.textContent = T('Please enter an observation or label first.', 'कृपया पहले अपना उत्तर लिखें।');
          fb.style.color = 'var(--danger)';
          return;
        }
        if (expected && expected.toLowerCase() !== String(promptText).toLowerCase()) {
          const ok = val.toLowerCase() === expected.toLowerCase() || expected.toLowerCase().includes(val.toLowerCase());
          fb.textContent = ok
            ? T(`Correct! (${expected})`, `सही! (${expected})`)
            : T(`Recorded. Key label: ${expected}`, `दर्ज किया गया। मुख्य संकेत: ${expected}`);
          fb.style.color = ok ? 'var(--ok)' : 'var(--muted)';
        } else {
          fb.textContent = T('Response recorded for self-check.', 'स्व-मूल्यांकन के लिए उत्तर दर्ज किया गया।');
          fb.style.color = 'var(--ok)';
        }
      };
      const btn = el('button', { class: 'btn btn-primary btn-sm', type: 'button', text: T('Submit', 'जमा करें'), onclick: submit });
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
      box.appendChild(input);
      box.appendChild(btn);
      box.appendChild(fb);
    }

    // ---------- 5. last_hour ----------
    function renderLastHour() {
      const box = document.getElementById('revLastHour');
      clear(box);
      const hi = isHi();
      const facts = (hi
        ? (Array.isArray(currentChapter?.importantFacts) && currentChapter.importantFacts.length ? currentChapter.importantFacts : currentChapter?.importantFactsEn)
        : (Array.isArray(currentChapter?.importantFactsEn) && currentChapter.importantFactsEn.length ? currentChapter.importantFactsEn : currentChapter?.importantFacts)) || [];
      const defs = Array.isArray(currentChapter?.definitions) ? currentChapter.definitions : [];
      const groups = (hi
        ? (Array.isArray(currentChapter?.keyPointGroups) && currentChapter.keyPointGroups.length ? currentChapter.keyPointGroups : currentChapter?.keyPointGroupsEn)
        : (Array.isArray(currentChapter?.keyPointGroupsEn) && currentChapter.keyPointGroupsEn.length ? currentChapter.keyPointGroupsEn : currentChapter?.keyPointGroups)) || [];
      box.appendChild(el('h3', { text: T('Key Formulas & Definitions', 'मुख्य सूत्र और परिभाषाएँ') }));
      let shown = 0;
      for (const f of facts) {
        if (shown >= 6) break;
        box.appendChild(el('p', { class: 'muted', text: String(f) }));
        shown++;
      }
      for (const d of defs) {
        if (shown >= 10) break;
        const term = hi ? (d.term || d.englishTerm || '') : (d.englishTerm || d.term || '');
        const def = hi ? (d.definition || d.def || d.definitionEn || '') : resolveDefEn(currentChapter, d);
        if (!term && !def) continue;
        box.appendChild(el('p', { class: 'muted', text: `${term}: ${def}` }));
        shown++;
      }
      if (groups.length) {
        box.appendChild(el('h3', { text: T('Quick Summary', 'त्वरित सारांश') }));
        for (const g of groups.slice(0, 3)) {
          box.appendChild(el('p', { class: 'muted', text: `${g.heading || T('Key Concept', 'मुख्य अवधारणा')}: ${(g.points || []).slice(0, 2).join(' · ')}` }));
        }
      }
      if (shown === 0) box.appendChild(el('p', { class: 'muted', text: T('No summary available for this chapter.', 'इस अध्याय के लिए कोई सारांश उपलब्ध नहीं।') }));
    }

    // ---------- 6. weak_topics ----------
    async function renderWeakTopics() {
      const box = document.getElementById('revWeakList');
      clear(box);
      const badge = document.getElementById('revBadgeWeakTopics');
      if (!hasToken()) {
        box.appendChild(el('p', { class: 'muted', text: T('Sign in to view weak topics.', 'कमज़ोर टॉपिक देखने के लिए साइन इन करें।') }));
        if (badge) badge.textContent = '0';
        return;
      }
      renderSkeleton(box, 3);
      if (badge) badge.textContent = '…';
      setStatus('revWeakStatus', T('Loading weak topics…', 'कमज़ोर टॉपिक लोड हो रहे हैं…'));
      try {
        const [histData, revData] = await Promise.all([
          api('/api/analytics/history').catch(() => ({})),
          api('/api/revision/mistakes').catch(() => ({})),
        ]);
        const cb = Array.isArray(histData.chapterBreakdown) ? histData.chapterBreakdown : [];
        const weak = cb.filter((c) => Number(c.accuracyPct || 0) < 60);
        const mistakes = Array.isArray(revData.mistakes) ? revData.mistakes : [];
        const pins = Array.isArray(revData.pinnedTopics) ? revData.pinnedTopics : [];
        const totalWeak = weak.length + mistakes.length + pins.length;
        clear(box);
        if (badge) badge.textContent = String(totalWeak);
        setStatus('revWeakStatus', '', '');
        if (totalWeak === 0) {
          box.appendChild(el('p', { class: 'muted', text: T('No weak topics found.', 'कोई कमज़ोर टॉपिक नहीं मिला।') }));
          return;
        }
        const langNow = getLang();
        for (const w of weak) {
          const sLabel = formatSubjectLabel(w.subjectId, w.subjectNameEn, w.subjectNameHi, langNow);
          const chTitle = isHi() ? (w.chapterHi || w.chapter) : (w.chapter || w.chapterHi);
          const cbtHref = `/cbt?class=${encodeURIComponent(clsSel?.value || getActiveClassTrack())}&subject=${encodeURIComponent(w.subjectId)}${w.chapterId ? `&chapter=${encodeURIComponent(w.chapterId)}` : ''}`;
          box.appendChild(el('div', { class: 'row-item' },
            el('div', {},
              el('strong', { text: `${sLabel} · ${chTitle}` }),
              el('p', { class: 'muted', text: `${w.accuracyPct}% ${T('accuracy', 'सटीकता')} (${w.correct || 0}/${w.attempted || 0})` })
            ),
            el('a', { class: 'btn btn-sm', href: cbtHref, text: T('Revise', 'दोहराएँ') })
          ));
        }
        for (const m of mistakes) {
          const sLabel = formatSubjectLabel(m.subject_id, m.subjectNameEn, m.subjectNameHi, langNow);
          const tTitle = (isHi() ? m.topicTitleHi : m.topicTitleEn) || m.topic_id;
          const chNum = m.chapterId || (String(m.topic_id || '').match(/^[a-z0-9]+-(\d+)/i)?.[1]) || '';
          const cbtHref = `/cbt?class=${encodeURIComponent(m.classId || getActiveClassTrack())}&subject=${encodeURIComponent(m.subject_id)}${chNum ? `&chapter=${encodeURIComponent(chNum)}` : ''}&topicId=${encodeURIComponent(m.topic_id)}`;
          box.appendChild(el('div', { class: 'row-item' },
            el('div', {},
              el('strong', { text: `${sLabel} · ${tTitle}` }),
              el('p', { class: 'muted', text: `${T('Wrong', 'गलत')}: ${m.wrong_count || 0} · ${T('Skipped', 'छूटे')}: ${m.skipped_count || 0}` })
            ),
            el('a', { class: 'btn btn-sm', href: cbtHref, text: T('Practice', 'अभ्यास') })
          ));
        }
        for (const p of pins) {
          const sLabel = formatSubjectLabel(p.subject_id, p.subjectNameEn, p.subjectNameHi, langNow);
          const tTitle = (isHi() ? p.topicTitleHi : p.topicTitleEn) || p.title || p.topic_id;
          const chNum = p.chapter_id || (String(p.topic_id || '').match(/^[a-z0-9]+-(\d+)/i)?.[1]) || '';
          const cbtHref = `/cbt?class=${encodeURIComponent(p.class_id || getActiveClassTrack())}&subject=${encodeURIComponent(p.subject_id || 'physics')}${chNum ? `&chapter=${encodeURIComponent(chNum)}` : ''}&topicId=${encodeURIComponent(p.topic_id || '')}`;
          box.appendChild(el('div', { class: 'row-item' },
            el('div', {},
              el('strong', { text: `📌 ${p.title || tTitle}` }),
              el('p', { class: 'muted', text: `${sLabel} · ${tTitle}` })
            ),
            el('a', { class: 'btn btn-sm', href: cbtHref, text: T('Revise', 'दोहराएँ') })
          ));
        }
      } catch (err) {
        clear(box);
        if (badge && badge.textContent === '…') badge.textContent = '0';
        setStatus('revWeakStatus', err.message, 'error');
        box.appendChild(el('p', { class: 'muted', text: T('Unable to load weak topics.', 'कमज़ोर टॉपिक लोड नहीं हो सके।') }));
      }
    }

    // ---------- 7. rapid_sheet ----------
    function renderRapidSheet() {
      const box = document.getElementById('revRapidSheet');
      clear(box);
      const hi = isHi();
      const groups = (hi
        ? (Array.isArray(currentChapter?.keyPointGroups) && currentChapter.keyPointGroups.length ? currentChapter.keyPointGroups : currentChapter?.keyPointGroupsEn)
        : (Array.isArray(currentChapter?.keyPointGroupsEn) && currentChapter.keyPointGroupsEn.length ? currentChapter.keyPointGroupsEn : currentChapter?.keyPointGroups)) || [];
      if (groups.length === 0) {
        box.appendChild(el('p', { class: 'muted', text: T('No quick points found.', 'त्वरित पढ़ने योग्य बिंदु नहीं मिले।') }));
        return;
      }
      for (const g of groups.slice(0, 8)) {
        box.appendChild(el('h3', { text: g.heading || T('Key Concept', 'मुख्य अवधारणा') }));
        const ul = el('ul');
        for (const pt of (g.points || []).slice(0, 4)) {
          ul.appendChild(el('li', { text: pt }));
        }
        box.appendChild(ul);
      }
    }

    // ---------- 8. sprint ----------
    function renderSprint() {
      cleanupSprint();
      const box = document.getElementById('revSprintDeck');
      clear(box);
      const timerEl = document.getElementById('revSprintTimer');
      const mcqs = Array.isArray(currentChapter?.mcqs) ? currentChapter.mcqs : [];
      if (mcqs.length === 0) {
        if (timerEl) timerEl.textContent = '⏱ 05:00';
        box.appendChild(el('p', { class: 'muted', text: T('No MCQs for sprint.', 'स्प्रिंट के लिए कोई MCQ नहीं मिला।') }));
        return;
      }
      const questions = shuffle(mcqs).slice(0, 10).map(normalizeMcq).filter((q) => q.text && q.opts.length >= 2);
      if (questions.length === 0) {
        box.appendChild(el('p', { class: 'muted', text: T('No valid MCQs for sprint.', 'स्प्रिंट के लिए कोई मान्य MCQ नहीं मिला।') }));
        return;
      }
      let qi = 0, score = 0, answered = false, timeLeft = 300, finished = false;
      const meta = el('p', { class: 'muted rev-q-meta' });
      box.appendChild(meta);
      const qText = el('p', { class: 'rev-q-text' });
      box.appendChild(qText);
      const optsGrid = el('div', { class: 'rev-q-options' });
      box.appendChild(optsGrid);
      const fb = el('div', { class: 'rev-q-feedback' });
      box.appendChild(fb);
      const nav = el('div', { class: 'actions', style: 'margin-top:10px; justify-content:flex-end; gap:8px;' });
      const nextBtn = el('button', { class: 'btn btn-primary', text: T('Next', 'अगला'), type: 'button', disabled: true });
      nav.appendChild(nextBtn);
      box.appendChild(nav);
      function startTimer() {
        cleanupSprint();
        timeLeft = 300;
        if (timerEl) timerEl.textContent = '⏱ 05:00';
        sprintTick = setInterval(() => {
          timeLeft--;
          if (timerEl) timerEl.textContent = `⏱ ${String(Math.floor(timeLeft / 60)).padStart(2, '0')}:${String(timeLeft % 60).padStart(2, '0')}`;
          if (timeLeft <= 0) { cleanupSprint(); finish(); }
        }, 1000);
      }
      function finish() {
        if (finished) return;
        finished = true;
        answered = true;
        cleanupSprint();
        clear(box);
        box.appendChild(el('h3', { text: T('Sprint Finished', 'स्प्रिंट समाप्त') }));
        box.appendChild(el('p', { class: 'muted', text: `${score} / ${questions.length} ${T('correct', 'सही')}` }));
        box.appendChild(el('button', { class: 'btn btn-primary', text: T('Retry', 'फिर से'), type: 'button', onclick: () => renderSprint() }));
      }
      function render() {
        answered = false;
        nextBtn.disabled = true;
        const q = questions[qi];
        meta.textContent = `${T('Question', 'प्रश्न')} ${qi + 1}/${questions.length} · ${score} ${T('correct', 'सही')}`;
        qText.textContent = q.text;
        clear(optsGrid);
        for (let i = 0; i < q.opts.length; i++) {
          optsGrid.appendChild(el('button', { class: 'rev-q-opt', text: q.opts[i], type: 'button', onclick: () => pick(i, q) }));
        }
        fb.textContent = '';
      }
      function pick(i, q) {
        if (answered || finished) return;
        answered = true;
        const correct = i === q.correct;
        if (correct) score++;
        Array.from(optsGrid.children).forEach((btn, idx) => {
          if (idx === q.correct) btn.classList.add('is-correct');
          if (idx === i && !correct) btn.classList.add('is-wrong');
          btn.disabled = true;
        });
        fb.textContent = correct ? T('Correct!', 'सही!') : T(`Wrong. Correct: ${q.opts[q.correct]}`, `गलत। सही: ${q.opts[q.correct]}`);
        fb.style.color = correct ? 'var(--ok)' : 'var(--danger)';
        nextBtn.disabled = false;
        if (qi + 1 >= questions.length) {
          sprintAutoTimeout = setTimeout(finish, 700);
        }
      }
      nextBtn.addEventListener('click', () => {
        if (sprintAutoTimeout) { clearTimeout(sprintAutoTimeout); sprintAutoTimeout = null; }
        qi++;
        if (qi >= questions.length) finish();
        else render();
      });
      startTimer();
      render();
    }

    // ---------- 9. true_false ----------
    function renderTrueFalse() {
      const box = document.getElementById('revTfDeck');
      clear(box);
      const mcqs = Array.isArray(currentChapter?.mcqs) ? currentChapter.mcqs : [];
      let questions = [];
      if (mcqs.length > 0) {
        questions = mcqs.slice(0, 10).map(normalizeMcq).filter((q) => q.text && q.opts.length >= 2).map((q, i) => {
          const correctOpt = q.opts[q.correct] || '';
          const wrongOpt = q.opts.find((_, idx) => idx !== q.correct) || correctOpt;
          const makeTrue = i % 2 === 0;
          const shown = makeTrue ? correctOpt : wrongOpt;
          return {
            text: `${q.text} → ${shown}`,
            answer: makeTrue || shown === correctOpt,
            answerText: correctOpt,
          };
        });
      } else {
        const hi = isHi();
        const facts = (hi
          ? (Array.isArray(currentChapter?.importantFacts) && currentChapter.importantFacts.length ? currentChapter.importantFacts : currentChapter?.importantFactsEn)
          : (Array.isArray(currentChapter?.importantFactsEn) && currentChapter.importantFactsEn.length ? currentChapter.importantFactsEn : currentChapter?.importantFacts)) || [];
        questions = facts.slice(0, 10).map((f) => ({ text: String(f), answer: true, answerText: T('True', 'सत्य') }));
      }
      if (questions.length === 0) {
        box.appendChild(el('p', { class: 'muted', text: T('No statements for True/False.', 'सत्य/असत्य के लिए कोई कथन नहीं मिला।') }));
        return;
      }
      let qi = 0, score = 0, answered = false;
      const meta = el('p', { class: 'muted rev-q-meta' });
      box.appendChild(meta);
      const qText = el('p', { class: 'rev-q-text' });
      box.appendChild(qText);
      const nav = el('div', { class: 'actions', style: 'margin-top:10px; gap:8px;' });
      const trueBtn = el('button', { class: 'btn btn-ghost', text: T('True', 'सत्य'), type: 'button' });
      const falseBtn = el('button', { class: 'btn btn-ghost', text: T('False', 'असत्य'), type: 'button' });
      const nextBtn = el('button', { class: 'btn btn-primary', text: T('Next', 'अगला'), type: 'button', disabled: true });
      nav.appendChild(trueBtn); nav.appendChild(falseBtn); nav.appendChild(nextBtn);
      box.appendChild(nav);
      const fb = el('div', { class: 'rev-q-feedback' });
      box.appendChild(fb);
      function render() {
        answered = false;
        trueBtn.disabled = false;
        falseBtn.disabled = false;
        trueBtn.classList.remove('is-correct', 'is-wrong');
        falseBtn.classList.remove('is-correct', 'is-wrong');
        nextBtn.disabled = true;
        const q = questions[qi];
        meta.textContent = `${T('Question', 'प्रश्न')} ${qi + 1}/${questions.length} · ${score} ${T('correct', 'सही')}`;
        qText.textContent = q.text;
        fb.textContent = '';
      }
      function pick(ans) {
        if (answered) return;
        answered = true;
        const q = questions[qi];
        const correct = ans === q.answer;
        if (correct) score++;
        trueBtn.classList.toggle('is-correct', q.answer);
        trueBtn.classList.toggle('is-wrong', !q.answer && ans === true);
        falseBtn.classList.toggle('is-correct', !q.answer);
        falseBtn.classList.toggle('is-wrong', q.answer && ans === false);
        trueBtn.disabled = true; falseBtn.disabled = true;
        fb.textContent = (correct ? T('Correct!', 'सही!') : T('Wrong.', 'गलत।')) + (q.answerText ? ` (${T('Answer', 'उत्तर')}: ${q.answerText})` : '');
        fb.style.color = correct ? 'var(--ok)' : 'var(--danger)';
        nextBtn.disabled = false;
      }
      function nextQ() {
        qi++;
        if (qi >= questions.length) {
          clear(box);
          box.appendChild(el('h3', { text: T('Complete', 'पूरा हुआ') }));
          box.appendChild(el('p', { class: 'muted', text: `${score} / ${questions.length} ${T('correct', 'सही')}` }));
          box.appendChild(el('button', { class: 'btn btn-primary', text: T('Retry', 'फिर से'), type: 'button', onclick: () => renderTrueFalse() }));
          return;
        }
        render();
      }
      trueBtn.addEventListener('click', () => pick(true));
      falseBtn.addEventListener('click', () => pick(false));
      nextBtn.addEventListener('click', nextQ);
      render();
    }

    // ---------- 10. fill_blank ----------
    function renderFillBlank() {
      const box = document.getElementById('revFbDeck');
      clear(box);
      const hi = isHi();
      const rawFacts = (hi
        ? (Array.isArray(currentChapter?.importantFacts) && currentChapter.importantFacts.length ? currentChapter.importantFacts : currentChapter?.importantFactsEn)
        : (Array.isArray(currentChapter?.importantFactsEn) && currentChapter.importantFactsEn.length ? currentChapter.importantFactsEn : currentChapter?.importantFacts)) || [];
      const defs = Array.isArray(currentChapter?.definitions) ? currentChapter.definitions : [];
      const sourceLines = rawFacts.length
        ? rawFacts.map(String)
        : defs.map((d) => `${hi ? (d.term || d.englishTerm || '') : (d.englishTerm || d.term || '')}: ${hi ? (d.definition || d.def || d.definitionEn || '') : resolveDefEn(currentChapter, d)}`).filter((s) => s.length > 3);
      const facts = sourceLines.slice(0, 10);
      if (facts.length === 0) {
        box.appendChild(el('p', { class: 'muted', text: T('No fill-blank lines.', 'रिक्त-स्थान के लिए कोई पंक्ति नहीं मिली।') }));
        return;
      }
      let qi = 0, score = 0, answered = false, currentAnswer = '';
      const meta = el('p', { class: 'muted rev-q-meta' });
      box.appendChild(meta);
      const qText = el('p', { class: 'rev-q-text' });
      box.appendChild(qText);
      const input = el('input', { type: 'text', placeholder: T('Type answer', 'उत्तर लिखें'), class: 'rev-fb-input' });
      box.appendChild(input);
      const checkBtn = el('button', { class: 'btn btn-primary', text: T('Check', 'जाँचें'), type: 'button', disabled: true });
      const nextBtn = el('button', { class: 'btn btn-primary', text: T('Next', 'अगला'), type: 'button', disabled: true });
      const nav = el('div', { class: 'actions', style: 'margin-top:10px; gap:8px;' });
      nav.appendChild(checkBtn); nav.appendChild(nextBtn);
      box.appendChild(nav);
      const fb = el('div', { class: 'rev-q-feedback' });
      box.appendChild(fb);
      function blankLine(f) {
        let answer = '', prompt = f;
        const m = f.match(/^([^:=।?!]{3,40}?)\s*[:=]\s*/);
        if (m) { answer = m[1].trim(); prompt = f.replace(m[0], '____ : '); }
        else { const words = f.split(/\s+/); answer = (words[0] || '').replace(/[.,;:!?]+$/, ''); words[0] = '____'; prompt = words.join(' '); }
        return { answer, prompt };
      }
      function render() {
        answered = false;
        input.disabled = false;
        checkBtn.disabled = true; nextBtn.disabled = true; input.value = ''; fb.textContent = '';
        const { answer, prompt } = blankLine(String(facts[qi]));
        currentAnswer = answer;
        meta.textContent = `${T('Question', 'प्रश्न')} ${qi + 1}/${facts.length} · ${score} ${T('correct', 'सही')}`;
        qText.textContent = prompt;
        input.focus();
      }
      function check() {
        if (answered || !input.value.trim()) return;
        answered = true;
        const norm = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
        const correct = norm(input.value) === norm(currentAnswer);
        if (correct) score++;
        fb.textContent = correct ? T('Correct!', 'सही!') : `${T('Wrong. Answer: ', 'गलत। उत्तर: ')}${currentAnswer}`;
        fb.style.color = correct ? 'var(--ok)' : 'var(--danger)';
        input.disabled = true; checkBtn.disabled = true; nextBtn.disabled = false;
      }
      function nextQ() {
        qi++;
        if (qi >= facts.length) {
          clear(box);
          box.appendChild(el('h3', { text: T('Complete', 'पूरा हुआ') }));
          box.appendChild(el('p', { class: 'muted', text: `${score} / ${facts.length} ${T('correct', 'सही')}` }));
          box.appendChild(el('button', { class: 'btn btn-primary', text: T('Retry', 'फिर से'), type: 'button', onclick: () => renderFillBlank() }));
          return;
        }
        render();
      }
      checkBtn.addEventListener('click', check);
      nextBtn.addEventListener('click', nextQ);
      input.addEventListener('input', () => { checkBtn.disabled = !input.value.trim() || answered; });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (!answered && input.value.trim()) check();
          else if (answered) nextQ();
        }
      });
      render();
    }

    // ---------- 11. autoplay (TTS cycling) ----------
    function buildAudioItems() {
      const items = [];
      const hi = isHi();
      for (const c of currentCards) {
        const front = hi ? (c.front || c.frontEn) : (c.frontEn || c.front);
        if (front) items.push({ text: front, type: c.type });
      }
      const facts = (hi
        ? (Array.isArray(currentChapter?.importantFacts) && currentChapter.importantFacts.length ? currentChapter.importantFacts : currentChapter?.importantFactsEn)
        : (Array.isArray(currentChapter?.importantFactsEn) && currentChapter.importantFactsEn.length ? currentChapter.importantFactsEn : currentChapter?.importantFacts)) || [];
      for (const f of facts) items.push({ text: String(f), type: 'vvi' });
      return items;
    }

    function renderAutoplay() {
      const box = document.getElementById('revAutoDeck');
      clear(box);
      const items = buildAudioItems();
      box.appendChild(el('p', { class: 'muted', text: `${items.length} ${T('items ready for auto-play', 'आइटम ऑटो-प्ले के लिए तैयार हैं')}` }));
      const actions = el('div', { class: 'actions', style: 'gap:8px; margin-top:6px;' });
      const speakAllBtn = el('button', { class: 'btn btn-primary btn-sm', type: 'button', text: T('▶ Speak All', '▶ सभी सुनें'), onclick: () => startAutoplay(items) });
      const stopBtn = el('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: T('■ Stop', '■ रोकें'), onclick: () => cancelTTS() });
      actions.appendChild(speakAllBtn);
      actions.appendChild(stopBtn);
      box.appendChild(actions);
      if (!('speechSynthesis' in window)) {
        box.appendChild(el('p', { class: 'muted', text: T('Speech synthesis not supported in this browser.', 'यह ब्राउज़र ऑडियो प्लेबैक का समर्थन नहीं करता।') }));
      }
    }

    let ttsPlaying = false;
    let ttsQueue = [];
    let ttsRate = 1;
    function startAutoplay(items) {
      if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
        toast(T('Speech synthesis not supported in this browser.', 'यह ब्राउज़र ऑडियो प्लेबैक का समर्थन नहीं करता।'), 'error');
        return;
      }
      speechSynthesis.cancel();
      ttsQueue = items.slice();
      ttsPlaying = ttsQueue.length > 0;
      const btn = document.getElementById('revAutoToggle');
      if (btn && ttsPlaying) btn.textContent = T('⏸ Pause', '⏸ रोकें');
      speakNext();
    }
    function speakNext() {
      if (!('speechSynthesis' in window)) return;
      if (!ttsPlaying || ttsQueue.length === 0) { ttsPlaying = false; updateAutoBtn(); return; }
      const item = ttsQueue.shift();
      const u = new SpeechSynthesisUtterance(String(item.text));
      u.rate = ttsRate;
      u.lang = isHi() ? 'hi-IN' : 'en-US';
      u.onend = () => { speakNext(); };
      u.onerror = () => { speakNext(); };
      speechSynthesis.speak(u);
    }
    function cancelTTS() {
      if ('speechSynthesis' in window) speechSynthesis.cancel();
      ttsPlaying = false; ttsQueue = [];
      updateAutoBtn();
    }
    function updateAutoBtn() {
      const btn = document.getElementById('revAutoToggle');
      if (btn) btn.textContent = ttsPlaying ? T('⏸ Pause', '⏸ रोकें') : T('▶ Auto-Play', '▶ ऑटो-प्ले');
    }
    document.getElementById('revAutoToggle')?.addEventListener('click', () => {
      if (ttsPlaying) { cancelTTS(); } else { startAutoplay(buildAudioItems()); }
    });
    document.getElementById('revAudioToggle')?.addEventListener('click', () => {
      startAutoplay(buildAudioItems());
    });
    document.querySelectorAll('[data-rev-tts-rate]').forEach((b) => {
      b.addEventListener('click', () => {
        ttsRate = Number(b.dataset.revTtsRate) || 1;
        document.querySelectorAll('[data-rev-tts-rate]').forEach((x) => x.classList.toggle('active', x === b));
      });
    });

    // ---------- 12. match ----------
    function renderMatch() {
      const box = document.getElementById('revMatchBoard');
      clear(box);
      const hi = isHi();
      const defs = Array.isArray(currentChapter?.definitions) ? currentChapter.definitions : [];
      const pairs = defs.map((d, idx) => ({
        pairId: String(idx),
        term: hi ? (d.term || d.englishTerm || '') : (d.englishTerm || d.term || ''),
        def: hi ? String(d.definition || d.def || d.definitionEn || '') : resolveDefEn(currentChapter, d),
      })).filter((p) => p.term && p.def).slice(0, 6);
      if (pairs.length === 0) {
        box.appendChild(el('p', { class: 'muted', text: T('No definitions to match.', 'मिलान के लिए परिभाषाएँ नहीं मिलीं।') }));
        return;
      }
      const shuffledDefs = shuffle(pairs.slice());
      let first = null;
      let busy = false;
      function makeTile(text, pairId, kind) {
        const node = el('button', {
          type: 'button', class: 'rev-match-tile', text,
          'data-pair-id': pairId, 'data-kind': kind,
        });
        node.addEventListener('click', () => selectTile(node, pairId, kind));
        return node;
      }
      function selectTile(node, pairId, kind) {
        if (busy || node.classList.contains('paired')) return;
        if (first && first.node === node) {
          node.classList.remove('is-selected');
          first = null;
          return;
        }
        if (first && first.kind === kind) {
          first.node.classList.remove('is-selected');
          first = { node, pairId, kind };
          node.classList.add('is-selected');
          return;
        }
        if (!first) {
          first = { node, pairId, kind };
          node.classList.add('is-selected');
          return;
        }
        const prevNode = first.node;
        const ok = first.pairId === pairId;
        first = null;
        if (ok) {
          prevNode.classList.remove('is-selected');
          node.classList.remove('is-selected');
          prevNode.classList.add('paired');
          node.classList.add('paired');
          prevNode.disabled = true;
          node.disabled = true;
          if (box.querySelectorAll('.rev-match-tile.paired').length === pairs.length * 2) {
            toast(T('All pairs matched!', 'सभी जोड़ी मिल गईं!'), 'ok');
            box.appendChild(el('div', { style: 'grid-column:1 / -1; text-align:center; margin-top:6px;' },
              el('button', { type: 'button', class: 'btn btn-primary btn-sm', text: T('Play Again', 'फिर से खेलें'), onclick: () => renderMatch() })
            ));
          }
        } else {
          busy = true;
          prevNode.classList.remove('is-selected');
          prevNode.classList.add('is-wrong');
          node.classList.add('is-wrong');
          setTimeout(() => {
            prevNode.classList.remove('is-wrong');
            node.classList.remove('is-wrong');
            busy = false;
          }, 420);
        }
      }
      const termsWrap = el('div', { class: 'stack' });
      for (const p of pairs) termsWrap.appendChild(makeTile(p.term, p.pairId, 'term'));
      const defsWrap = el('div', { class: 'stack' });
      for (const p of shuffledDefs) defsWrap.appendChild(makeTile(p.def, p.pairId, 'def'));
      box.appendChild(termsWrap);
      box.appendChild(defsWrap);
    }

    // ---------- focus session timer widget ----------
    let focusSeconds = 0, focusEnd = 0, focusTick = null, focusMins = 25;
    function mountFocusTimer() {
      const wrap = el('div', { class: 'card stack rev-focus-timer', style: 'margin-top:10px;' });
      wrap.appendChild(el('h3', { id: 'revTimerHeading', text: T('Focus Session Timer', 'ध्यान सत्र टाइमर') }));
      const presets = el('div', { class: 'rev-timer-presets' });
      for (const mins of [15, 25, 45, 60]) {
        presets.appendChild(el('button', {
          class: 'btn btn-sm btn-ghost', text: `${mins}m`, type: 'button',
          onclick: () => startFocusTimer(mins),
        }));
      }
      wrap.appendChild(presets);
      wrap.appendChild(el('div', { class: 'timer', id: 'revTimerDisplay', text: '25:00' }));
      const ctrl = el('div', { class: 'actions', style: 'margin-top:8px; gap:8px;' });
      ctrl.appendChild(el('button', { class: 'btn btn-sm', text: T('Start', 'प्रारंभ'), type: 'button', id: 'revTimerBtn', onclick: toggleFocusTimer }));
      ctrl.appendChild(el('button', { class: 'btn btn-sm btn-ghost', text: T('Reset', 'रीसेट'), type: 'button', id: 'revTimerResetBtn', onclick: resetFocusTimer }));
      wrap.appendChild(ctrl);
      wrap.appendChild(el('div', { class: 'rev-timer-log', id: 'revTimerLog' }));
      statusNode.insertAdjacentElement('afterend', wrap);
      renderTimerLog();
    }
    function formatTimerDisplay(sec) {
      const m = Math.floor(sec / 60), s = sec % 60;
      return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    }
    function startFocusTimer(mins, resumeFromRemaining = false) {
      if (focusTick) { clearInterval(focusTick); focusTick = null; }
      if (!resumeFromRemaining) {
        focusMins = mins;
        focusSeconds = mins * 60;
      } else if (focusSeconds <= 0) {
        focusSeconds = (focusMins || 25) * 60;
      }
      focusEnd = Date.now() + focusSeconds * 1000;
      const d = document.getElementById('revTimerDisplay');
      if (d) d.textContent = formatTimerDisplay(focusSeconds);
      const btn = document.getElementById('revTimerBtn');
      if (btn) btn.textContent = T('Pause', 'रोकें');
      tickFocusTimer();
    }
    function toggleFocusTimer() {
      if (focusTick) {
        focusSeconds = Math.max(0, Math.ceil((focusEnd - Date.now()) / 1000));
        clearInterval(focusTick);
        focusTick = null;
        const btn = document.getElementById('revTimerBtn');
        if (btn) btn.textContent = T('Resume', 'जारी रखें');
      } else {
        startFocusTimer(focusMins || 25, focusSeconds > 0);
      }
    }
    function resetFocusTimer() {
      if (focusTick) { clearInterval(focusTick); focusTick = null; }
      focusSeconds = 0;
      focusMins = 25;
      const d = document.getElementById('revTimerDisplay');
      if (d) d.textContent = '25:00';
      const btn = document.getElementById('revTimerBtn');
      if (btn) btn.textContent = T('Start', 'प्रारंभ');
    }
    function tickFocusTimer() {
      focusTick = setInterval(() => {
        const rem = Math.max(0, Math.ceil((focusEnd - Date.now()) / 1000));
        focusSeconds = rem;
        const d = document.getElementById('revTimerDisplay');
        if (d) d.textContent = formatTimerDisplay(rem);
        if (rem <= 0) { clearInterval(focusTick); focusTick = null; finishFocusTimer(); }
      }, 1000);
    }
    function finishFocusTimer() {
      focusSeconds = 0;
      const btn = document.getElementById('revTimerBtn');
      if (btn) btn.textContent = T('Start', 'प्रारंभ');
      toast(T('Focus session complete.', 'ध्यान सत्र पूरा हुआ।'), 'ok');
      addFocusLog(focusMins);
      renderTimerLog();
    }
    function addFocusLog(mins) {
      try {
        let log = JSON.parse(localStorage.getItem('abhyas_rev_timer_log') || '[]');
        log.push({ mode: activeMode, mins, at: Date.now() });
        localStorage.setItem('abhyas_rev_timer_log', JSON.stringify(log.slice(-50)));
      } catch (e) { /* ignore */ }
    }
    function renderTimerLog() {
      const box = document.getElementById('revTimerLog');
      if (!box) return;
      let log = [];
      try { log = JSON.parse(localStorage.getItem('abhyas_rev_timer_log') || '[]'); } catch { /* ignore */ }
      clear(box);
      box.appendChild(el('h3', { text: T('Session Log', 'सत्र लॉग') }));
      const ul = el('ul');
      for (const e of log.slice().reverse().slice(0, 8)) {
        const mDef = MODES.find((m) => m.id === e.mode);
        const mLabel = mDef ? T(mDef.en, mDef.hi) : (e.mode || 'Studio');
        ul.appendChild(el('li', { text: `${e.mins || 0}min · ${mLabel} · ${new Date(e.at).toLocaleString()}` }));
      }
      box.appendChild(ul);
    }

    // ---------- mount UI + boot ----------
    mountFocusTimer();
    applyStudioI18n();
    window.addEventListener('abhyas:lang', async () => {
      applyStudioI18n();
      renderTimerLog();
      await loadSubjects();
      if (subjSel?.value) await loadChapterData();
      else refreshMode(activeMode);
    });
    window.addEventListener('abhyas:auth', () => {
      if (activeMode === 'weak_topics' || hasToken()) renderWeakTopics();
    });
    window.addEventListener('abhyas:class', async (e) => {
      const next = e?.detail?.classId;
      if (clsSel && next && Array.from(clsSel.options).some((o) => o.value === next) && clsSel.value !== next) {
        clsSel.value = next;
        await loadSubjects();
        if (subjSel?.value) await loadChapterData();
      }
    });
    loadSubjects().then(() => {
      if (subjSel?.value) return loadChapterData();
      isLoadingChapter = false;
      refreshMode(activeMode);
      return null;
    });
    if (hasToken()) renderWeakTopics();
    setMode('chapter_quiz');
  }
