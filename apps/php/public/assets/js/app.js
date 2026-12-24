(() => {
  'use strict';

  // Persistent login uses HttpOnly PHP session cookies + CSRF header (no tokens stored in web storage).
  let authToken = null;
  let csrfToken = null;
  let currentUser = null;
  let medium = 'en';
  try { medium = localStorage.getItem('abhyas_lang') === 'hi' ? 'hi' : 'en'; } catch { /* ignore */ }

  const THEMES = ['light', 'dark', 'sepia'];
  let themeIdx = 0;
  try {
    const savedTheme = localStorage.getItem('abhyas_theme');
    if (savedTheme && THEMES.includes(savedTheme)) {
      themeIdx = THEMES.indexOf(savedTheme);
      document.documentElement.setAttribute('data-theme', savedTheme);
    }
  } catch { /* ignore */ }

  const I18N = {
    en: {
      nav: { dashboard: 'Dashboard', notes: 'Notes', flashcards: 'Flashcards', revision: 'Revision', cbt: 'CBT', analytics: 'Analytics', feeds: 'Feeds', team: 'Team', admin: 'Admin' },
      signIn: 'Sign In', signOut: 'Sign Out', guest: 'Guest session',
      langBtn: 'EN → हिं',
      footer: 'AbhyasOS · Class 6–12 BSEB/CBSE & NEET/JEE Study Portal',
      readNotes: 'Read Notes', practice: 'Practice',
      heroEyebrow: 'AbhyasOS · Bilingual Study Portal',
      heroTitle: 'Focused Study, Topic-Scoped Practice & Timed CBT Mocks',
      heroLead: 'Browse bilingual Class 6–12 BSEB & CBSE notes, practice only the MCQs tied to your current topic and exam tier, and run shared team mock tests with server-side scoring.',
      heroNotes: 'Open Notes Reader', heroCbt: 'Start CBT Exam', heroTeam: 'Join Team Hub',
      browseSubjects: 'Browse Subjects', quickRevision: 'Quick Revision', recentCbt: 'Recent CBT Attempts',
      notesTitle: 'Notes Reader & Scoped Practice', cbtTitle: 'CBT Exam Studio',
      fcTitle: 'Formula Pocket & Flashcards', revTitle: 'Mistake Book & Revision Hub',
      anaTitle: 'Test History & Analytics', feedsTitle: 'Official Notices, Feeds & Ebooks',
      teamTitle: 'Team Study Hub',
    },
    hi: {
      nav: { dashboard: 'डैशबोर्ड', notes: 'नोट्स', flashcards: 'फ़्लैशकार्ड', revision: 'रिवीज़न', cbt: 'CBT टेस्ट', analytics: 'एनालिटिक्स', feeds: 'सूचनाएँ', team: 'टीम हब', admin: 'एडमिन' },
      signIn: 'लॉग इन', signOut: 'लॉग आउट', guest: 'अतिथि सत्र',
      langBtn: 'हिं → EN',
      footer: 'AbhyasOS · कक्षा 6–12 BSEB/CBSE और NEET/JEE अध्ययन पोर्टल',
      readNotes: 'नोट्स पढ़ें', practice: 'अभ्यास',
      heroEyebrow: 'AbhyasOS · द्विभाषी अध्ययन पोर्टल',
      heroTitle: 'केंद्रित अध्ययन, टॉपिक-आधारित अभ्यास और CBT मॉक टेस्ट',
      heroLead: 'कक्षा 6–12 BSEB व CBSE के हिंदी/अंग्रेज़ी नोट्स पढ़ें, केवल चुने हुए टॉपिक और परीक्षा स्तर के प्रश्न हल करें, और सर्वर-आधारित स्कोरिंग के साथ टीम टेस्ट दें।',
      heroNotes: 'नोट्स रीडर खोलें', heroCbt: 'CBT टेस्ट शुरू करें', heroTeam: 'टीम हब से जुड़ें',
      browseSubjects: 'विषय देखें', quickRevision: 'त्वरित रिवीज़न', recentCbt: 'हाल के CBT प्रयास',
      notesTitle: 'नोट्स रीडर और टॉपिक अभ्यास', cbtTitle: 'CBT परीक्षा स्टूडियो',
      fcTitle: 'फ़ॉर्मूला पॉकेट और फ़्लैशकार्ड', revTitle: 'मिस्टेक बुक और रिवीज़न हब',
      anaTitle: 'टेस्ट इतिहास और एनालिटिक्स', feedsTitle: 'आधिकारिक सूचनाएँ और ईबुक',
      teamTitle: 'टीम स्टडी हब',
    },
  };

  function tr(key) {
    return (I18N[medium] && I18N[medium][key]) || I18N.en[key] || key;
  }

  function toast(message, type = 'info') {
    const region = document.getElementById('appToastRegion');
    if (!region || !message) return;
    const card = el('div', { class: `toast${type === 'ok' ? ' is-ok' : type === 'error' ? ' is-error' : ''}`, role: 'status', text: message });
    region.appendChild(card);
    requestAnimationFrame(() => card.classList.add('is-open'));
    setTimeout(() => {
      card.classList.remove('is-open');
      setTimeout(() => card.remove(), 220);
    }, type === 'error' ? 6000 : 3800);
  }

  function applyGlobalLang() {
    document.documentElement.lang = medium;
    const lbl = document.getElementById('globalLangLabel');
    if (lbl) lbl.textContent = tr('langBtn');
    const fc = document.getElementById('footerCopy');
    if (fc) fc.textContent = tr('footer');
    const navDict = I18N[medium]?.nav || I18N.en.nav;
    document.querySelectorAll('[data-nav-key]').forEach((a) => {
      const span = a.querySelector('.nav-text');
      if (span && navDict[a.dataset.navKey]) span.textContent = navDict[a.dataset.navKey];
    });
    const page = document.body.dataset.page;
    const h1 = document.querySelector('main h1');
    if (page === 'dashboard') {
      const ey = document.querySelector('.hero .eyebrow');
      const ld = document.querySelector('.hero .lead');
      if (ey) ey.textContent = tr('heroEyebrow');
      if (h1) h1.textContent = tr('heroTitle');
      if (ld) ld.textContent = tr('heroLead');
      const ctas = document.querySelectorAll('.hero .actions a');
      if (ctas[0]) ctas[0].textContent = tr('heroNotes');
      if (ctas[1]) ctas[1].textContent = tr('heroCbt');
      if (ctas[2]) ctas[2].textContent = tr('heroTeam');
      const heads = document.querySelectorAll('.section-head h2');
      if (heads[0]) heads[0].textContent = tr('browseSubjects');
      if (heads[1]) heads[1].textContent = tr('quickRevision');
      if (heads[2]) heads[2].textContent = tr('recentCbt');
    } else if (h1) {
      const titleMap = { notes: 'notesTitle', cbt: 'cbtTitle', flashcards: 'fcTitle', revision: 'revTitle', analytics: 'anaTitle', feeds: 'feedsTitle', team: 'teamTitle' };
      if (titleMap[page]) h1.textContent = tr(titleMap[page]);
    }
    updateSessionUi();
  }

  function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = String(v);
      else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v === true ? '' : String(v));
    }
    for (const child of children) {
      if (child === null || child === undefined || child === false) continue;
      node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
    }
    return node;
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function setStatus(id, message, type = '') {
    const node = document.getElementById(id);
    if (!node) return;
    node.textContent = message;
    node.className = 'status' + (type ? ` is-${type}` : '');
  }

  async function api(path, options = {}) {
    const method = (options.method || 'GET').toUpperCase();
    const headers = Object.assign({ 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' }, options.headers || {});
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    if (csrfToken && !['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      headers['X-CSRF-Token'] = csrfToken;
    }
    const res = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    const data = await res.json().catch(() => ({ ok: false, error: 'Invalid server response.' }));
    if (data && typeof data.csrfToken === 'string' && data.csrfToken) {
      csrfToken = data.csrfToken;
    }
    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  function updateSessionUi() {
    const indicator = document.getElementById('sessionIndicator');
    const authBtn = document.getElementById('authBtn');
    if (currentUser) {
      if (indicator) indicator.textContent = `${currentUser.name} (${currentUser.role})`;
      if (authBtn) authBtn.textContent = tr('signOut');
    } else {
      if (indicator) indicator.textContent = tr('guest');
      if (authBtn) authBtn.textContent = tr('signIn');
    }
  }

  function openAuthModal() {
    const modal = document.getElementById('authModal');
    if (modal) modal.hidden = false;
  }

  function closeAuthModal() {
    const modal = document.getElementById('authModal');
    if (modal) modal.hidden = true;
  }

  function initChrome() {
    document.getElementById('mobileNavToggle')?.addEventListener('click', (e) => {
      const nav = document.getElementById('primaryNav');
      if (!nav) return;
      const open = nav.classList.toggle('is-open');
      e.currentTarget.setAttribute('aria-expanded', open ? 'true' : 'false');
    });

    document.getElementById('globalLangToggle')?.addEventListener('click', () => {
      medium = medium === 'hi' ? 'en' : 'hi';
      try { localStorage.setItem('abhyas_lang', medium); } catch { /* ignore */ }
      applyGlobalLang();
      window.dispatchEvent(new CustomEvent('abhyas:lang', { detail: { lang: medium } }));
      if (document.body.dataset.page === 'dashboard') initDashboard();
      toast(medium === 'hi' ? 'भाषा: हिंदी' : 'Language: English', 'info');
    });

    document.getElementById('themeToggle')?.addEventListener('click', () => {
      themeIdx = (themeIdx + 1) % THEMES.length;
      const next = THEMES[themeIdx];
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('abhyas_theme', next); } catch { /* ignore */ }
      toast(`Theme: ${next.charAt(0).toUpperCase() + next.slice(1)}`, 'info');
    });

    document.getElementById('authBtn')?.addEventListener('click', async () => {
      if (currentUser) {
        try { await api('/api/auth/logout', { method: 'POST' }); } catch { /* ignore */ }
        authToken = null;
        csrfToken = null;
        currentUser = null;
        updateSessionUi();
        toast(medium === 'hi' ? 'सफलतापूर्वक लॉग आउट हुए।' : 'Signed out.', 'info');
        window.dispatchEvent(new CustomEvent('abhyas:auth', { detail: { user: null } }));
        if (document.body.dataset.page === 'dashboard') initDashboard();
      } else {
        openAuthModal();
      }
    });

    document.getElementById('authModalClose')?.addEventListener('click', closeAuthModal);

    let authMode = 'login';
    document.querySelectorAll('[data-auth-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        authMode = btn.dataset.authTab === 'register' ? 'register' : 'login';
        document.querySelectorAll('[data-auth-tab]').forEach((b) => b.classList.toggle('is-active', b === btn));
        document.getElementById('authNameWrap').hidden = authMode !== 'register';
        document.getElementById('authExtraWrap').hidden = authMode !== 'register';
        document.getElementById('authSubmitBtn').textContent = authMode === 'register' ? 'Create Account' : 'Sign In';
        document.getElementById('authModalTitle').textContent = authMode === 'register' ? 'Create Student Account' : 'Sign in to AbhyasOS';
        setStatus('authStatus', '');
      });
    });

    document.getElementById('authForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const payload = {
        email: String(fd.get('email') || '').trim(),
        password: String(fd.get('password') || ''),
      };
      if (authMode === 'register') {
        payload.name = String(fd.get('name') || '').trim();
        payload.class = String(fd.get('class') || 'class12');
        payload.medium = String(fd.get('medium') || 'hi');
      }
      try {
        const res = await api(authMode === 'register' ? '/api/auth/register' : '/api/auth/login', {
          method: 'POST',
          body: payload,
        });
        authToken = res.token;
        currentUser = res.user;
        updateSessionUi();
        closeAuthModal();
        window.dispatchEvent(new CustomEvent('abhyas:auth', { detail: { user: currentUser } }));
        const page = document.body.dataset.page;
        if (page === 'dashboard') initDashboard();
      } catch (err) {
        setStatus('authStatus', err.message, 'error');
      }
    });
  }

  window.AbhyasApp = {
    api,
    el,
    clear,
    setStatus,
    toast,
    openAuthModal,
    getLang: () => medium,
    hasToken: () => Boolean(authToken || currentUser),
    getUser: () => currentUser,
  };

  // ---------------- Dashboard ----------------
  async function initDashboard() {
    const classSel = document.getElementById('dashClassFilter');
    const grid = document.getElementById('dashSubjectsGrid');
    const historyBox = document.getElementById('dashHistory');

    async function loadSubjects() {
      if (!grid) return;
      clear(grid);
      try {
        const data = await api(`/api/subjects?class=${encodeURIComponent(classSel.value)}`);
        for (const s of data.subjects || []) {
          const chaptersCount = Array.isArray(s.c) ? s.c.length : 0;
          const card = el(
            'div',
            { class: 'card subject-card' },
            el('span', { class: 'badge', text: s.s || s.i }),
            el('h3', { text: medium === 'hi' ? (s.h || s.e) : (s.e || s.h) }),
            el('p', { class: 'muted', text: `${chaptersCount} chapters · ${s.e || ''}` }),
            el('div', { class: 'actions' },
              el('a', {
                class: 'btn btn-sm btn-primary',
                href: `/notes?class=${encodeURIComponent(classSel.value)}&subject=${encodeURIComponent(s.i)}`,
                text: tr('readNotes'),
              }),
              el('a', {
                class: 'btn btn-sm',
                href: `/cbt?class=${encodeURIComponent(classSel.value)}&subject=${encodeURIComponent(s.i)}`,
                text: tr('practice'),
              })
            )
          );
          grid.appendChild(card);
        }
      } catch (err) {
        grid.appendChild(el('div', { class: 'card empty-state', text: err.message }));
      }
    }

    if (classSel && !classSel.dataset.bound) {
      classSel.dataset.bound = '1';
      classSel.addEventListener('change', loadSubjects);
    }
    await loadSubjects();

    if (!authToken && !currentUser) {
      if (historyBox) historyBox.textContent = medium === 'hi'
        ? 'सिंक की गई प्रोग्रेस, बुकमार्क और CBT इतिहास देखने के लिए साइन इन करें।'
        : 'Sign in to view synced mastery, bookmarks, and CBT history.';
      return;
    }

    try {
      const prog = await api('/api/progress');
      document.getElementById('kpiTopics').textContent = String(prog.summary?.topicsTracked ?? 0);
      document.getElementById('kpiTests').textContent = String(prog.summary?.testsCompleted ?? 0);
      document.getElementById('kpiAccuracy').textContent = `${prog.summary?.avgAccuracyPct ?? 0}%`;

      if (historyBox) {
        clear(historyBox);
        const rows = prog.history || [];
        if (rows.length === 0) {
          historyBox.textContent = 'No completed CBT attempts yet.';
        } else {
          const tbody = el('tbody');
          for (const h of rows) {
            tbody.appendChild(el('tr', {},
              el('td', { text: `${h.subject_id} (${h.class_id})` }),
              el('td', { text: String(h.tier).toUpperCase() }),
              el('td', { text: `${h.score} / ${h.max_score}` }),
              el('td', { text: `${h.accuracy_pct}%` }),
              el('td', { text: h.submitted_at || '' })
            ));
          }
          historyBox.appendChild(el('div', { class: 'table-wrap' },
            el('table', {},
              el('thead', {}, el('tr', {},
                el('th', { text: 'Subject' }),
                el('th', { text: 'Tier' }),
                el('th', { text: 'Score' }),
                el('th', { text: 'Accuracy' }),
                el('th', { text: 'Date' })
              )),
              tbody
            )
          ));
        }
      }
    } catch (_err) {
      if (historyBox) historyBox.textContent = 'Unable to load progress right now.';
    }
  }

  // ---------------- Notes Reader ----------------
  function initNotes() {
    const cls = document.getElementById('notesClass');
    const subj = document.getElementById('notesSubject');
    const chSel = document.getElementById('notesChapter');
    const topicSel = document.getElementById('notesTopic');
    const tierSel = document.getElementById('notesTier');
    const reader = document.getElementById('notesReader');
    let lastChapterData = null;

    const params = new URLSearchParams(window.location.search);
    if (params.get('class')) cls.value = params.get('class');
    const urlSubj = params.get('subject');
    if (urlSubj) {
      if (!Array.from(subj.options).some((o) => o.value === urlSubj)) {
        subj.appendChild(el('option', { value: urlSubj, text: urlSubj }));
      }
      subj.value = urlSubj;
    }

    async function refreshChaptersAndTopics() {
      try {
        const tax = await api(`/api/taxonomy?class=${encodeURIComponent(cls.value)}&subject=${encodeURIComponent(subj.value)}`);
        clear(topicSel);
        topicSel.appendChild(el('option', { value: '', text: 'All Topics' }));
        const chaptersMap = tax.chapters || {};
        const chKeys = Object.keys(chaptersMap);
        const curCh = chSel.value || '1';
        if (chKeys.length > 0 && chSel.options.length <= 1) {
          clear(chSel);
          for (const k of chKeys) chSel.appendChild(el('option', { value: k, text: `Chapter ${k}` }));
          chSel.value = curCh;
        }
        const topicList = chaptersMap[chSel.value] || [];
        for (const t of topicList) {
          topicSel.appendChild(el('option', {
            value: t.id,
            text: `${t.code || ''} ${medium === 'hi' ? (t.titleHi || t.titleEn) : (t.titleEn || t.titleHi)}`,
          }));
        }
      } catch (_e) { /* keep defaults */ }
    }

    function renderChapter(payload) {
      clear(reader);
      const ch = payload.chapter || {};
      const title = medium === 'hi' ? (ch.titleHindi || ch.titleEnglish) : (ch.titleEnglish || ch.titleHindi);
      const overview = medium === 'hi' ? (ch.overview || ch.overviewEn || '') : (ch.overviewEn || ch.overview || '');

      reader.appendChild(el('div', { class: 'card stack' },
        el('span', { class: 'badge', text: `${payload.subjectId} · Ch ${payload.chapterId} · ${ch.bsebMarksRange || ''}` }),
        el('h2', { text: title || `Chapter ${payload.chapterId}` }),
        overview ? el('p', { text: overview }) : null
      ));

      const groups = (medium === 'hi' ? ch.keyPointGroups : (ch.keyPointGroupsEn || ch.keyPointGroups)) || [];
      for (const g of groups) {
        const list = el('ul', { class: 'point-list' });
        for (const p of (g.points || [])) list.appendChild(el('li', { text: p }));
        reader.appendChild(el('div', { class: 'card' },
          el('h3', { text: g.heading || 'Key Points' }),
          list
        ));
      }

      const mcqs = Array.isArray(ch.mcqs) ? ch.mcqs : [];
      const filterMeta = ch.mcqFilter || {};
      reader.appendChild(el('div', { class: 'card' },
        el('h3', { text: `Scoped Practice MCQs (${mcqs.length} shown of ${filterMeta.totalChapterMcqs ?? mcqs.length})` }),
        mcqs.length === 0
          ? el('p', { class: 'muted', text: 'No MCQs match this topic and tier filter.' })
          : el('p', { class: 'muted', text: 'Click an option to check your answer immediately.' })
      ));

      mcqs.forEach((m, idx) => {
        const qText = medium === 'hi' ? (m.question || m.questionEn) : (m.questionEn || m.question);
        const opts = (medium === 'hi' ? m.options : (m.optionsEn || m.options)) || [];
        const expl = medium === 'hi' ? (m.explanation || m.explanationEn || '') : (m.explanationEn || m.explanation || '');
        const feedback = el('p', { class: 'status' });
        const card = el('div', { class: 'card mcq-card stack' },
          el('span', { class: 'muted', text: `Q${idx + 1} · ${m.topicCode || m.topicId || ''} · ${m.level || ''}` }),
          el('strong', { text: qText || '' })
        );
        opts.forEach((opt, oi) => {
          card.appendChild(el('button', {
            type: 'button',
            class: 'opt-btn',
            text: `${String.fromCharCode(65 + oi)}. ${opt}`,
            onclick: () => {
              const ok = oi === Number(m.correctIndex);
              feedback.className = ok ? 'answer-ok' : 'answer-bad';
              feedback.textContent = (ok ? 'Correct! ' : `Incorrect (Answer: ${String.fromCharCode(65 + Number(m.correctIndex))}). `) + expl;
            },
          }));
        });
        card.appendChild(feedback);
        reader.appendChild(card);
      });
    }

    async function loadChapter() {
      setStatus('notesStatus', 'Loading chapter...');
      try {
        const qs = new URLSearchParams({
          class: cls.value,
          subject: subj.value,
          id: chSel.value || '1',
        });
        if (topicSel.value) qs.set('topicId', topicSel.value);
        if (tierSel.value) qs.set('tier', tierSel.value);
        const data = await api(`/api/chapter?${qs.toString()}`);
        lastChapterData = data;
        renderChapter(data);
        setStatus('notesStatus', 'Loaded with ETag/gzip caching.', 'ok');
      } catch (err) {
        setStatus('notesStatus', err.message, 'error');
      }
    }

    document.getElementById('loadChapterBtn')?.addEventListener('click', loadChapter);
    cls.addEventListener('change', refreshChaptersAndTopics);
    subj.addEventListener('change', () => { clear(chSel); chSel.appendChild(el('option', { value: '1', text: 'Chapter 1' })); refreshChaptersAndTopics(); });
    chSel.addEventListener('change', refreshChaptersAndTopics);

    document.getElementById('langToggleBtn')?.addEventListener('click', () => {
      medium = medium === 'hi' ? 'en' : 'hi';
      try { localStorage.setItem('abhyas_lang', medium); } catch { /* ignore */ }
      applyGlobalLang();
      if (lastChapterData) renderChapter(lastChapterData);
      refreshChaptersAndTopics();
      window.dispatchEvent(new CustomEvent('abhyas:lang', { detail: { lang: medium } }));
    });
    window.addEventListener('abhyas:lang', () => {
      if (lastChapterData) renderChapter(lastChapterData);
      refreshChaptersAndTopics();
    });

    document.getElementById('bookmarkChapterBtn')?.addEventListener('click', async () => {
      if (!authToken && !currentUser) { openAuthModal(); return; }
      if (!lastChapterData) return;
      const ch = lastChapterData.chapter || {};
      try {
        await api('/api/progress/sync', {
          method: 'POST',
          body: {
            bookmarks: [{
              itemKey: `${lastChapterData.class}:${lastChapterData.subjectId}:${lastChapterData.chapterId}`,
              classId: lastChapterData.class,
              subjectId: lastChapterData.subjectId,
              chapterId: lastChapterData.chapterId,
              title: ch.titleEnglish || ch.titleHindi || `Chapter ${lastChapterData.chapterId}`,
            }],
          },
        });
        setStatus('notesStatus', 'Chapter bookmarked to your account.', 'ok');
      } catch (err) {
        setStatus('notesStatus', err.message, 'error');
      }
    });

    refreshChaptersAndTopics();
  }

  // ---------------- CBT Exam ----------------
  function initCbt() {
    let session = null;
    let currentIdx = 0;
    let answers = {};
    let timerId = null;
    let remainingSec = 0;

    const timerNode = document.getElementById('cbtTimer');
    const workspace = document.getElementById('cbtWorkspace');
    const resultBox = document.getElementById('cbtResult');

    const cbtParams = new URLSearchParams(window.location.search);
    const cbtClass = document.getElementById('cbtClass');
    const cbtSubj = document.getElementById('cbtSubject');
    if (cbtParams.get('class') && cbtClass) cbtClass.value = cbtParams.get('class');
    const cbtUrlSubj = cbtParams.get('subject');
    if (cbtUrlSubj && cbtSubj) {
      if (!Array.from(cbtSubj.options).some((o) => o.value === cbtUrlSubj)) {
        cbtSubj.appendChild(el('option', { value: cbtUrlSubj, text: cbtUrlSubj }));
      }
      cbtSubj.value = cbtUrlSubj;
    }

    function fmtTime(sec) {
      const m = Math.floor(sec / 60);
      const s = sec % 60;
      return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }

    function renderPalette() {
      const pal = document.getElementById('cbtPalette');
      clear(pal);
      session.questions.forEach((q, i) => {
        const cls = 'pal-btn' + (i === currentIdx ? ' is-current' : '') + (answers[q.id] !== undefined ? ' is-answered' : '');
        pal.appendChild(el('button', {
          type: 'button',
          class: cls,
          text: String(i + 1),
          onclick: () => { currentIdx = i; renderQuestion(); },
        }));
      });
    }

    function renderQuestion() {
      const q = session.questions[currentIdx];
      document.getElementById('cbtQMeta').textContent = `Question ${currentIdx + 1} of ${session.questions.length} · ${q.topicCode || ''}`;
      document.getElementById('cbtQuestionText').textContent = medium === 'hi' ? (q.question || q.questionEn) : (q.questionEn || q.question);
      const optsWrap = document.getElementById('cbtOptions');
      clear(optsWrap);
      const opts = (medium === 'hi' ? q.options : (q.optionsEn || q.options)) || [];
      opts.forEach((opt, oi) => {
        optsWrap.appendChild(el('button', {
          type: 'button',
          class: 'opt-btn' + (answers[q.id] === oi ? ' is-selected' : ''),
          text: `${String.fromCharCode(65 + oi)}. ${opt}`,
          onclick: () => { answers[q.id] = oi; renderQuestion(); },
        }));
      });
      renderPalette();
    }

    async function submitTest() {
      if (!session) return;
      if (timerId) { clearInterval(timerId); timerId = null; }
      if (!authToken && !currentUser) {
        setStatus('cbtStatus', 'Please sign in to submit and score your attempt on the server.', 'error');
        openAuthModal();
        return;
      }
      try {
        const elapsed = Math.max(1, session.durationSec - remainingSec);
        const res = await api('/api/quiz/submit', {
          method: 'POST',
          body: { attemptId: session.attemptId, answers, durationSec: elapsed },
        });
        workspace.hidden = true;
        resultBox.hidden = false;
        clear(resultBox);
        resultBox.appendChild(el('h2', { text: `Score: ${res.score} / ${res.maxScore} (${res.accuracyPct}% accuracy)` }));
        resultBox.appendChild(el('p', {
          class: 'muted',
          text: `Correct: ${res.correct} · Wrong: ${res.wrong} · Skipped: ${res.skipped} · Time: ${fmtTime(res.durationSec)}`,
        }));
        for (const r of (res.review || [])) {
          resultBox.appendChild(el('div', { class: 'card mcq-card' },
            el('strong', { text: `${r.id} — ${r.outcome.toUpperCase()} (Correct: ${String.fromCharCode(65 + r.correctIndex)})` }),
            el('p', { class: 'muted', text: r.explanationEn || r.explanation || '' })
          ));
        }
        setStatus('cbtStatus', 'Test scored and saved to your analytics.', 'ok');
      } catch (err) {
        setStatus('cbtStatus', err.message, 'error');
      }
    }

    document.getElementById('cbtSetupForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const chapterIds = String(fd.get('chapterIds') || '').split(',').map((s) => Number(s.trim())).filter((n) => n > 0);
      const topicIds = String(fd.get('topicIds') || '').split(',').map((s) => s.trim()).filter(Boolean);
      setStatus('cbtStatus', 'Generating test...');
      resultBox.hidden = true;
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
            teamCode: String(fd.get('teamCode') || '').trim(),
          },
        });
        answers = {};
        currentIdx = 0;
        remainingSec = session.durationSec;
        timerNode.hidden = false;
        timerNode.textContent = fmtTime(remainingSec);
        if (timerId) clearInterval(timerId);
        timerId = setInterval(() => {
          remainingSec = Math.max(0, remainingSec - 1);
          timerNode.textContent = fmtTime(remainingSec);
          if (remainingSec === 0) submitTest();
        }, 1000);
        workspace.hidden = false;
        renderQuestion();
        setStatus('cbtStatus', session.persisted ? 'Live test active (server-scored).' : 'Guest preview active. Sign in to persist score.', 'ok');
      } catch (err) {
        setStatus('cbtStatus', err.message, 'error');
      }
    });

    document.getElementById('cbtPrevBtn')?.addEventListener('click', () => { if (session && currentIdx > 0) { currentIdx--; renderQuestion(); } });
    document.getElementById('cbtNextBtn')?.addEventListener('click', () => { if (session && currentIdx < session.questions.length - 1) { currentIdx++; renderQuestion(); } });
    document.getElementById('cbtClearBtn')?.addEventListener('click', () => { if (session) { delete answers[session.questions[currentIdx].id]; renderQuestion(); } });
    document.getElementById('cbtSubmitBtn')?.addEventListener('click', submitTest);
  }

  // ---------------- Team Hub ----------------
  function initTeam() {
    const details = document.getElementById('teamDetails');
    const codeInput = document.getElementById('teamCodeInput');

    function renderTeam(data) {
      const t = data.team;
      details.hidden = false;
      clear(details);
      details.appendChild(el('div', { class: 'section-head' },
        el('div', {},
          el('span', { class: 'badge', text: `Code: ${t.code}` }),
          el('h2', { text: t.name }),
          el('p', { class: 'muted', text: `${t.classId} · ${t.subjectId} · ${String(t.tier).toUpperCase()} · Invite: ${t.inviteUrl}` })
        ),
        el('a', { class: 'btn btn-primary btn-sm', href: `/cbt?team=${encodeURIComponent(t.code)}`, text: 'Start Team Test' })
      ));

      if (Array.isArray(data.leaderboard)) {
        const tbody = el('tbody');
        data.leaderboard.forEach((m, i) => {
          tbody.appendChild(el('tr', {},
            el('td', { text: `#${i + 1}` }),
            el('td', { text: m.name }),
            el('td', { text: m.role }),
            el('td', { text: String(m.best_score) }),
            el('td', { text: String(m.tests_taken) })
          ));
        });
        details.appendChild(el('div', { class: 'table-wrap' },
          el('table', {},
            el('thead', {}, el('tr', {},
              el('th', { text: 'Rank' }),
              el('th', { text: 'Student' }),
              el('th', { text: 'Role' }),
              el('th', { text: 'Best Score' }),
              el('th', { text: 'Tests' })
            )),
            tbody
          )
        ));
      }
    }

    async function lookup(code) {
      if (!code) return;
      try {
        const data = await api(`/api/team/${encodeURIComponent(code)}`);
        renderTeam(data);
        setStatus('teamStatus', `Loaded team ${data.team.code}.`, 'ok');
      } catch (err) {
        setStatus('teamStatus', err.message, 'error');
      }
    }

    document.getElementById('teamCreateForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!authToken && !currentUser) { openAuthModal(); return; }
      const fd = new FormData(e.target);
      try {
        const data = await api('/api/team/create', {
          method: 'POST',
          body: {
            name: String(fd.get('name')),
            class: String(fd.get('class')),
            subject: String(fd.get('subject')),
            tier: String(fd.get('tier')),
          },
        });
        codeInput.value = data.team.code;
        await lookup(data.team.code);
      } catch (err) {
        setStatus('teamStatus', err.message, 'error');
      }
    });

    document.getElementById('teamJoinForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!authToken && !currentUser) { openAuthModal(); return; }
      const code = codeInput.value.trim().toUpperCase();
      try {
        await api('/api/team/join', { method: 'POST', body: { code } });
        await lookup(code);
      } catch (err) {
        setStatus('teamStatus', err.message, 'error');
      }
    });

    document.getElementById('teamLookupBtn')?.addEventListener('click', () => lookup(codeInput.value.trim().toUpperCase()));
    if (codeInput.value.trim()) lookup(codeInput.value.trim().toUpperCase());
  }

  // ---------------- Admin Console ----------------
  async function initAdmin() {
    const setupForm = document.getElementById('adminSetupForm');
    const metricsBox = document.getElementById('adminMetrics');
    const tablesBox = document.getElementById('adminTables');
    const tokenWrap = document.getElementById('adminSetupTokenWrap');

    try {
      const setup = await api('/api/auth/admin-status');
      if (setup.needsSetup) {
        setupForm.hidden = false;
        tokenWrap.hidden = !setup.requiresSetupToken;
        metricsBox.hidden = true;
        tablesBox.hidden = true;
        setStatus('adminStatus', 'Complete first-run admin setup below.', '');
      } else {
        setupForm.hidden = true;
      }
    } catch (err) {
      setStatus('adminStatus', err.message, 'error');
    }

    if (setupForm && !setupForm.dataset.bound) {
      setupForm.dataset.bound = '1';
      setupForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(setupForm);
        try {
          const res = await api('/api/auth/claim-admin', {
            method: 'POST',
            body: {
              name: String(fd.get('name')),
              email: String(fd.get('email')),
              password: String(fd.get('password')),
              setupToken: String(fd.get('setupToken') || ''),
            },
          });
          authToken = res.token;
          currentUser = res.user;
          updateSessionUi();
          setupForm.hidden = true;
          await loadOverview();
        } catch (err) {
          setStatus('adminStatus', err.message, 'error');
        }
      });
    }

    async function loadOverview() {
      if (!authToken) {
        setStatus('adminStatus', 'Sign in with an admin account to view metrics.', '');
        return;
      }
      try {
        const data = await api('/api/admin/overview');
        metricsBox.hidden = false;
        tablesBox.hidden = false;
        clear(metricsBox);
        clear(tablesBox);
        const m = data.metrics;
        for (const [label, value] of [
          ['Users', m.users],
          ['Submitted Quizzes', m.submittedQuizzes],
          ['Teams', m.teams],
          ['Avg Accuracy', `${m.avgAccuracyPct}%`],
          ['Indexed Subjects', m.indexedSubjects],
          ['Database Driver', m.dbDriver],
        ]) {
          metricsBox.appendChild(el('div', { class: 'card kpi' },
            el('span', { class: 'muted', text: label }),
            el('strong', { text: String(value) })
          ));
        }
        const uBody = el('tbody');
        for (const u of (data.users || [])) {
          uBody.appendChild(el('tr', {},
            el('td', { text: u.name }),
            el('td', { text: u.email }),
            el('td', { text: u.role }),
            el('td', { text: u.student_class })
          ));
        }
        tablesBox.appendChild(el('div', { class: 'card' },
          el('h3', { text: 'Recent Users' }),
          el('div', { class: 'table-wrap' },
            el('table', {},
              el('thead', {}, el('tr', {}, el('th', { text: 'Name' }), el('th', { text: 'Email' }), el('th', { text: 'Role' }), el('th', { text: 'Class' }))),
              uBody
            )
          )
        ));
        setStatus('adminStatus', 'Overview loaded.', 'ok');
      } catch (err) {
        setStatus('adminStatus', err.message, 'error');
      }
    }

    document.getElementById('adminRefreshBtn')?.addEventListener('click', loadOverview);
    if (authToken) await loadOverview();
  }

  // Boot: restore persistent HttpOnly PHP session cookie automatically across page refreshes
  async function bootApp() {
    initChrome();
    applyGlobalLang();
    try {
      const me = await api('/api/auth/me');
      if (me && me.user) {
        currentUser = me.user;
        updateSessionUi();
        window.dispatchEvent(new CustomEvent('abhyas:auth', { detail: { user: currentUser } }));
      }
    } catch {
      // Guest session is expected when not logged in
    }
    const page = document.body.dataset.page;
    if (page === 'dashboard') initDashboard();
    else if (page === 'notes') initNotes();
    else if (page === 'cbt') initCbt();
    else if (page === 'team') initTeam();
  }
  bootApp();
})();
