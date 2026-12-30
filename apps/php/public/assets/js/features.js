(() => {
  'use strict';

  function ctx() {
    return window.AbhyasApp;
  }

  function safeUrl(raw) {
    if (typeof raw !== 'string') return null;
    try {
      const u = new URL(raw, window.location.origin);
      return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
    } catch (_e) {
      return null;
    }
  }

  const CLASS_LABELS_I18N = {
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

  function formatClassLabel(classId, lang = 'en') {
    const key = String(classId || '').trim();
    const meta = CLASS_LABELS_I18N[key];
    if (!meta) return key;
    return lang === 'hi' ? meta.hi : meta.en;
  }

  function formatDateMedium(isoDate, lang = 'en') {
    if (!isoDate) return '';
    const d = new Date(isoDate);
    if (Number.isNaN(d.getTime())) return String(isoDate);
    try {
      return new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(d);
    } catch (_e) {
      return String(isoDate);
    }
  }

  function getActiveClassTrack() {
    const switcher = document.getElementById('quickClassSwitcher');
    if (switcher && switcher.value && CLASS_LABELS_I18N[switcher.value]) return switcher.value;
    try {
      const sel = localStorage.getItem('abhyas_selected_class');
      if (sel && CLASS_LABELS_I18N[sel]) return sel;
      const p = JSON.parse(localStorage.getItem('abhyas_php_profile') || 'null');
      if (p && p.studentClass && CLASS_LABELS_I18N[p.studentClass]) return p.studentClass;
    } catch (_e) { /* ignore */ }
    const u = ctx().getUser ? ctx().getUser() : null;
    if (u && u.student_class && CLASS_LABELS_I18N[u.student_class]) return u.student_class;
    return 'class12';
  }

  function decodeHtml(raw) {
    if (ctx().decodeHtmlEntities) return ctx().decodeHtmlEntities(raw);
    return String(raw || '');
  }

  function resolveDefEn(ch, d) {
    if (!d) return '';
    const hasDeva = (s) => /[\u0900-\u097F]/.test(String(s || ''));
    const directEn = String(d.definitionEn || '').trim();
    if (directEn && !hasDeva(directEn)) return directEn;
    const enTerm = String(d.englishTerm || d.term || '').trim().toLowerCase();
    const tRows = Array.isArray(ch?.tableEn?.rows) ? ch.tableEn.rows : [];
    if (enTerm && tRows.length > 0) {
      const hit = tRows.find((r) => Array.isArray(r) && r.length >= 2 && String(r[0] || '').trim().toLowerCase() === enTerm && !hasDeva(r[1]));
      if (hit) return String(hit[1]).trim();
    }
    const kpgEn = Array.isArray(ch?.keyPointGroupsEn) ? ch.keyPointGroupsEn : [];
    if (enTerm && kpgEn.length > 0) {
      for (const g of kpgEn) {
        for (const pt of (Array.isArray(g?.points) ? g.points : [])) {
          const m = String(pt).match(/^([^:—–]{2,80}?)\s*[:—–]\s*(.+)$/);
          if (m && m[1].trim().toLowerCase() === enTerm && !hasDeva(m[2])) return m[2].trim();
        }
      }
    }
    return directEn || String(d.definition || d.def || '').trim();
  }

  function formatNeetJeeSubjectName(s, clsId, lang) {
    const isBareBseb12 = clsId === 'neet_jee' && /^(physics|chemistry|mathematics|biology)$/.test(String(s?.i || ''));
    if (lang === 'hi') {
      const base = s.h || s.e || s.i;
      return isBareBseb12 && !String(base).includes('BSEB') ? `${base} (कक्षा 12 · BSEB)` : base;
    }
    const base = s.e || s.h || s.i;
    return isBareBseb12 && !String(base).includes('BSEB') ? `${base} (Class 12 · BSEB)` : base;
  }

  function formatSubjectLabel(subjId, nameEn, nameHi, lang = 'en') {
    const isHi = lang === 'hi';
    const explicit = isHi ? (nameHi || nameEn) : (nameEn || nameHi);
    if (explicit && explicit.trim()) return explicit.trim();
    const cleaned = String(subjId || '').replace(/(cb12|cb11|bseb11|\d+)$/i, '').replace(/[-_]+/g, ' ').trim();
    return cleaned ? cleaned.replace(/\b\w/g, (c) => c.toUpperCase()) : String(subjId || '');
  }

  function renderSkeleton(box, lines = 3) {
    if (!box) return;
    const { el, clear } = ctx();
    clear(box);
    const wrap = el('div', { class: 'skeleton-stack', 'aria-busy': 'true' });
    const widths = ['is-wide', 'is-mid', 'is-short', 'is-wide', 'is-mid'];
    for (let i = 0; i < lines; i++) {
      wrap.appendChild(el('div', { class: `skeleton-line ${widths[i % widths.length]}` }));
    }
    box.appendChild(wrap);
  }

  // ---------------- Flashcards & Formula Pocket ----------------
  function initFlashcards() {
    const { api, el, clear, setStatus, hasToken, openAuthModal } = ctx();
    const cls = document.getElementById('fcClass');
    const subj = document.getElementById('fcSubject');
    const chSel = document.getElementById('fcChapterSelect');
    const chInput = document.getElementById('fcChapterId');
    const typeSel = document.getElementById('fcTypeFilter');
    const stage = document.getElementById('fcStage');
    const cardEl = document.getElementById('fcCard');
    const pocket = document.getElementById('fcPocket');
    const badge = document.getElementById('fcMasteryBadge');

    let allCards = [];
    let deck = [];
    let idx = 0;
    let cachedSubjects = [];
    let fcSubjectsAbort = null;
    let fcDeckAbort = null;

    if (cls) {
      const fcUrlCls = new URLSearchParams(window.location.search).get('class');
      if (fcUrlCls && Array.from(cls.options).some((o) => o.value === fcUrlCls)) {
        cls.value = fcUrlCls;
      } else {
        const synced = getActiveClassTrack();
        if (synced && Array.from(cls.options).some((o) => o.value === synced)) {
          cls.value = synced;
        }
      }
    }

    function refreshFcChapters() {
      if (!chSel) return;
      const subjObj = cachedSubjects.find((s) => s.i === subj?.value);
      const chapters = Array.isArray(subjObj?.c) ? subjObj.c : [];
      const lang = ctx().getLang ? ctx().getLang() : 'en';
      const curId = String(chInput?.value || chSel.value || '1');
      clear(chSel);
      if (chapters.length === 0) {
        chSel.appendChild(el('option', { value: curId, text: `Chapter ${curId}` }));
        return;
      }
      for (const ch of chapters) {
        if (!ch || typeof ch !== 'object') continue;
        const lbl = lang === 'hi' ? (ch.h || ch.e) : (ch.e || ch.h);
        chSel.appendChild(el('option', { value: String(ch.i), text: `Ch ${ch.i}: ${lbl || ''}` }));
      }
      if (Array.from(chSel.options).some((o) => o.value === curId)) {
        chSel.value = curId;
      } else if (chSel.options.length > 0) {
        chSel.value = chSel.options[0].value;
        if (chInput) chInput.value = chSel.value;
      }
    }

    async function refreshFcSubjects() {
      if (!cls || !subj) return;
      if (fcSubjectsAbort) fcSubjectsAbort.abort();
      fcSubjectsAbort = new AbortController();
      const lang = ctx().getLang ? ctx().getLang() : 'en';
      try {
        const res = await api(`/api/subjects?class=${encodeURIComponent(cls.value)}&compact=1&withChapters=1`, { signal: fcSubjectsAbort.signal });
        cachedSubjects = res.subjects || [];
        if (cachedSubjects.length > 0) {
          const prev = subj.value;
          clear(subj);
          for (const s of cachedSubjects) {
            const enName = formatNeetJeeSubjectName(s, cls.value, 'en');
            const hiName = formatNeetJeeSubjectName(s, cls.value, 'hi');
            const label = lang === 'hi' ? `${hiName} (${enName})` : enName;
            subj.appendChild(el('option', { value: s.i, text: label }));
          }
          if (prev && Array.from(subj.options).some((o) => o.value === prev)) {
            subj.value = prev;
          }
        }
        ctx().ensureUrduFontLoaded?.(subj.value);
        refreshFcChapters();
        return !!subj.value;
      } catch (err) {
        if (err && err.name === 'AbortError') return false;
        refreshFcChapters();
        return !!subj.value;
      }
    }

    function updateBadge() {
      const mastered = allCards.filter((c) => c.mastered).length;
      if (badge) badge.textContent = `${mastered} / ${allCards.length} Mastered`;
    }

    function renderCard() {
      if (deck.length === 0) {
        stage.hidden = true;
        return;
      }
      stage.hidden = false;
      const c = deck[idx];
      cardEl.classList.remove('is-flipped');
      document.getElementById('fcCardMeta').textContent = `${c.type.toUpperCase()} · ${idx + 1}/${deck.length}`;
      document.getElementById('fcBackMeta').textContent = c.mastered ? 'Mastered' : 'Answer';
      const lang = ctx().getLang ? ctx().getLang() : 'en';
      const frontTxt = lang === 'hi' ? (c.front || c.frontEn) : (c.frontEn || c.front);
      const backTxt = lang === 'hi' ? (c.back || c.backEn) : (c.backEn || c.back);
      const frontEl = document.getElementById('fcFrontText');
      const backEl = document.getElementById('fcBackText');
      if (ctx().renderSafeInline) {
        ctx().renderSafeInline(frontEl, frontTxt);
        ctx().renderSafeInline(backEl, backTxt);
      } else {
        frontEl.textContent = frontTxt;
        backEl.textContent = backTxt;
      }
      document.getElementById('fcMasterBtn').textContent = c.mastered ? 'Unmark Mastered' : 'Mark as Mastered';
    }

    function renderPocket() {
      clear(pocket);
      const lang = ctx().getLang ? ctx().getLang() : 'en';
      const formulas = allCards.filter((c) => c.type === 'formula' || c.type === 'definition').slice(0, 18);
      if (formulas.length === 0) return;
      pocket.appendChild(el('h2', { text: lang === 'hi' ? 'त्वरित फ़ॉर्मूला व परिभाषा पॉकेट' : 'Quick Formula & Definition Pocket' }));
      const grid = el('div', { class: 'subject-grid' });
      for (const f of formulas) {
        const fTitle = el('strong');
        const fBody = el('p', { class: 'muted' });
        const ft = lang === 'hi' ? (f.front || f.frontEn) : (f.frontEn || f.front);
        const fb = lang === 'hi' ? (f.back || f.backEn) : (f.backEn || f.back);
        if (ctx().renderSafeInline) {
          ctx().renderSafeInline(fTitle, ft);
          ctx().renderSafeInline(fBody, fb);
        } else {
          fTitle.textContent = ft;
          fBody.textContent = fb;
        }
        grid.appendChild(el('div', { class: 'card stack' },
          el('span', { class: 'badge', text: f.mastered ? `${f.type} · Mastered` : f.type }),
          fTitle,
          fBody
        ));
      }
      pocket.appendChild(grid);
    }

    function applyTypeFilter() {
      const t = typeSel.value;
      deck = t === 'all' ? allCards.slice() : allCards.filter((c) => c.type === t);
      idx = 0;
      renderCard();
    }

    async function loadDeck() {
      if (!subj?.value) return;
      if (fcDeckAbort) fcDeckAbort.abort();
      fcDeckAbort = new AbortController();
      const { signal } = fcDeckAbort;
      ctx().ensureUrduFontLoaded?.(subj?.value || '');
      setStatus('fcStatus', 'Loading flashcards...');
      try {
        const langNow = ctx().getLang ? ctx().getLang() : 'en';
        const qs = new URLSearchParams({
          class: cls.value,
          subject: subj.value,
          chapterId: String(Number(chInput.value || 1)),
          lang: langNow,
        });
        const data = await api(`/api/revision/flashcards?${qs.toString()}`, { signal });
        if (signal.aborted) return;
        allCards = data.cards || [];
        updateBadge();
        applyTypeFilter();
        renderPocket();
        const chLabel = (ctx().getLang ? ctx().getLang() : 'en') === 'hi'
          ? (data.chapterTitleHi || data.chapterTitle)
          : (data.chapterTitle || data.chapterTitleHi);
        setStatus('fcStatus', `Loaded ${allCards.length} cards from ${chLabel}.`, 'ok');
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        stage.hidden = true;
        clear(pocket);
        setStatus('fcStatus', err.message, 'error');
      }
    }

    const flip = () => cardEl.classList.toggle('is-flipped');
    cardEl?.addEventListener('click', flip);
    cardEl?.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
    document.getElementById('fcFlipBtn')?.addEventListener('click', flip);
    document.getElementById('fcPrevBtn')?.addEventListener('click', () => { if (deck.length) { idx = (idx - 1 + deck.length) % deck.length; renderCard(); } });
    document.getElementById('fcNextBtn')?.addEventListener('click', () => { if (deck.length) { idx = (idx + 1) % deck.length; renderCard(); } });
    typeSel?.addEventListener('change', applyTypeFilter);
    document.getElementById('fcLoadBtn')?.addEventListener('click', loadDeck);
    cls?.addEventListener('change', async () => { await refreshFcSubjects(); await loadDeck(); });
    subj?.addEventListener('change', async () => {
      refreshFcChapters();
      if (chSel && chInput && chSel.value) chInput.value = chSel.value;
      await loadDeck();
    });
    chSel?.addEventListener('change', () => {
      if (chInput) chInput.value = chSel.value;
      loadDeck();
    });
    chInput?.addEventListener('change', () => {
      if (chSel && Array.from(chSel.options).some((o) => o.value === String(chInput.value))) {
        chSel.value = String(chInput.value);
      }
    });

    document.getElementById('fcMasterBtn')?.addEventListener('click', async () => {
      if (!deck.length) return;
      if (!hasToken()) {
        setStatus('fcStatus', 'Sign in to sync mastered flashcards to your account.', 'error');
        openAuthModal();
        return;
      }
      const c = deck[idx];
      const nextState = !c.mastered;
      try {
        await api('/api/revision/flashcards/master', {
          method: 'POST',
          body: {
            cardKey: c.key,
            class: cls.value,
            subjectId: subj.value,
            chapterId: Number(chInput.value || 1),
            type: c.type,
            mastered: nextState,
          },
        });
        c.mastered = nextState;
        updateBadge();
        renderCard();
        renderPocket();
        setStatus('fcStatus', nextState ? 'Card marked as mastered.' : 'Card unmarked.', 'ok');
      } catch (err) {
        setStatus('fcStatus', err.message, 'error');
      }
    });

    window.addEventListener('abhyas:lang', async () => {
      await refreshFcSubjects();
      renderCard();
      renderPocket();
    });
    refreshFcSubjects().then((ready) => { if (ready) loadDeck(); });
  }

  // ---------------- Revision: Mistake Book, Bookmarks & Pinned Topics ----------------
  function initRevision() {
    const { api, el, clear, setStatus, hasToken, openAuthModal } = ctx();
    const pinnedBox = document.getElementById('revPinnedList');
    const mistakesBox = document.getElementById('revMistakesList');
    const bookmarksBox = document.getElementById('revBookmarksList');
    const authGate = document.getElementById('revAuthGate');
    const pinForm = document.getElementById('pinTopicForm');
    const pinGuestNote = document.getElementById('pinFormGuestNote');
    const subjSel = document.getElementById('revSubject');
    const topicSel = document.getElementById('revTopicSelect');
    const topicInput = document.getElementById('revTopicIdInput');
    const topicList = document.getElementById('revTopicList');
    const titleInput = document.getElementById('revTitleInput');

    const FALLBACK_SUBJECTS = [
      { i: 'physics', e: 'Physics', h: 'भौतिक विज्ञान' },
      { i: 'chemistry', e: 'Chemistry', h: 'रसायन विज्ञान' },
      { i: 'biology', e: 'Biology', h: 'जीव विज्ञान' },
      { i: 'mathematics', e: 'Mathematics', h: 'गणित' },
      { i: 'hindi', e: 'Hindi', h: 'हिंदी' },
      { i: 'english', e: 'English', h: 'अंग्रेज़ी' },
    ];
    let topicMetaById = {};
    let subjectsAbort = null;
    let taxonomyAbort = null;

    function getLang() {
      return ctx().getLang ? ctx().getLang() : 'en';
    }

    function applyRevisionStaticI18n() {
      const isHi = getLang() === 'hi';
      const setText = (id, en, hi) => {
        const node = document.getElementById(id);
        if (node) node.textContent = isHi ? hi : en;
      };
      setText('revEyebrow', 'Targeted Recovery', 'लक्षित सुधार');
      setText('revRefreshBtn', 'Refresh Revision', 'रिवीज़न रीफ़्रेश करें');
      setText('revGateTitle', 'Sign in to sync your Mistake Book & Pinned Topics', 'अपनी मिस्टेक बुक व पिन किए गए टॉपिक सिंक करने के लिए साइन इन करें');
      setText('revGateDesc', 'Save weak topics, review CBT mistakes, and keep chapter bookmarks synced across devices.', 'कमज़ोर टॉपिक सहेजें, CBT त्रुटियों की समीक्षा करें और बुकमार्क सिंक रखें।');
      setText('revSignInBtn', 'Sign In', 'लॉग इन करें');
      setText('revGateCbtLink', 'Start CBT Mock', 'CBT मॉक शुरू करें');
      setText('revPinHeading', 'Pin a Topic for Fast Recall', 'त्वरित दोहराव के लिए टॉपिक पिन करें');
      setText('pinFormGuestMsg', 'Sign in to pin topics to your personal recall list.', 'अपनी व्यक्तिगत सूची में टॉपिक पिन करने के लिए साइन इन करें।');
      setText('revPinSignInBtn', 'Sign In to Pin Topics', 'टॉपिक पिन करने के लिए साइन इन करें');
      setText('revSubjectLabel', 'Subject', 'विषय');
      setText('revTopicPickerLabel', 'Topic', 'टॉपिक चुनें');
      setText('revTopicIdLabel', 'Topic ID (searchable)', 'टॉपिक ID (खोजें या चुनें)');
      setText('revTitleLabel', 'Display Title', 'शीर्षक');
      setText('revPinSubmitBtn', 'Pin Topic', 'टॉपिक पिन करें');
      setText('revPinnedHeading', 'Pinned Topics', 'पिन किए गए टॉपिक');
      setText('revMistakesHeading', 'Mistake Book (Wrong & Skipped Topics)', 'मिस्टेक बुक (गलत और छूटे हुए टॉपिक)');
      setText('revBookmarksHeading', 'Saved Bookmarks', 'सहेजे गए बुकमार्क');

      if (topicInput) {
        topicInput.placeholder = isHi ? 'टॉपिक खोजें या ID लिखें (जैसे physics-1-t2)' : 'Search or enter topic ID (e.g. physics-1-t2)';
      }
      if (titleInput) {
        titleInput.placeholder = isHi ? 'कूलाम का नियम और अध्यारोपण' : "Coulomb's Law & Superposition";
      }
    }

    function renderGuestPrompt(container, msgEn, msgHi) {
      if (!container) return;
      const isHi = getLang() === 'hi';
      clear(container);
      container.appendChild(el('p', { class: 'muted', style: 'margin:0;', text: isHi ? msgHi : msgEn }));
    }

    function syncAuthGate() {
      const signedIn = hasToken();
      if (authGate) authGate.hidden = signedIn;
      if (pinGuestNote) pinGuestNote.hidden = signedIn;
      if (pinForm) pinForm.hidden = !signedIn;
    }

    async function loadTopicsForSubject() {
      if (!subjSel || (!topicSel && !topicList)) return;
      const subjId = subjSel.value || 'physics';
      const cls = getActiveClassTrack();
      const isHi = getLang() === 'hi';
      if (taxonomyAbort) taxonomyAbort.abort();
      taxonomyAbort = new AbortController();
      const { signal } = taxonomyAbort;

      if (topicSel) {
        clear(topicSel);
        topicSel.appendChild(el('option', { value: '', text: isHi ? 'टॉपिक लोड हो रहे हैं...' : 'Loading topics…' }));
      }
      if (topicList) clear(topicList);
      topicMetaById = {};

      let topics = [];
      try {
        const tax = await api(`/api/taxonomy?class=${encodeURIComponent(cls)}&subject=${encodeURIComponent(subjId)}&compact=1`, { signal });
        if (signal.aborted) return;
        const chaptersMap = tax.chapters || {};
        const chKeys = Object.keys(chaptersMap).sort((a, b) => Number(a) - Number(b));
        for (const cid of chKeys) {
          const list = Array.isArray(chaptersMap[cid]) ? chaptersMap[cid] : [];
          for (const t of list) {
            if (!t || !t.id) continue;
            topics.push({
              id: String(t.id),
              code: String(t.code || ''),
              chapterId: cid,
              titleEn: String(t.titleEn || t.titleHi || t.id),
              titleHi: String(t.titleHi || t.titleEn || t.id),
            });
          }
        }
        if (topics.length === 0) {
          const chRes = await api(`/api/chapter?class=${encodeURIComponent(cls)}&subject=${encodeURIComponent(subjId)}&id=1`, { signal }).catch(() => null);
          if (signal.aborted) return;
          const ncertTopics = Array.isArray(chRes?.chapter?.ncertTopics) ? chRes.chapter.ncertTopics : [];
          for (const t of ncertTopics) {
            if (!t || !t.id) continue;
            topics.push({
              id: String(t.id),
              code: String(t.code || ''),
              chapterId: '1',
              titleEn: String(t.titleEn || t.titleHi || t.id),
              titleHi: String(t.titleHi || t.titleEn || t.id),
            });
          }
        }
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }

      if (topicSel) {
        clear(topicSel);
        topicSel.appendChild(el('option', {
          value: '',
          text: topics.length > 0
            ? (isHi ? '-- टॉपिक चुनें --' : '-- Choose a topic --')
            : (isHi ? 'कोई प्रीसेट टॉपिक नहीं (ID लिखें)' : 'No preset topics (enter ID below)'),
        }));
      }

      for (const t of topics) {
        const title = isHi ? t.titleHi : t.titleEn;
        topicMetaById[t.id] = { ...t, title };
        const optLabel = `${isHi ? 'अध्याय' : 'Ch'} ${t.chapterId} · ${t.code ? `${t.code} ` : ''}${title}`;
        if (topicSel) {
          topicSel.appendChild(el('option', { value: t.id, text: optLabel }));
        }
        if (topicList) {
          topicList.appendChild(el('option', { value: t.id, label: optLabel }));
        }
      }
      if (topicSel && topicInput && topicInput.value && topicMetaById[topicInput.value]) {
        topicSel.value = topicInput.value;
      }
    }

    async function loadSubjects() {
      if (!subjSel) return;
      const cls = getActiveClassTrack();
      const isHi = getLang() === 'hi';
      if (subjectsAbort) subjectsAbort.abort();
      subjectsAbort = new AbortController();
      const { signal } = subjectsAbort;

      let list = [];
      try {
        let res = await api(`/api/subjects?class=${encodeURIComponent(cls)}&compact=1`, { signal });
        if (signal.aborted) return;
        list = Array.isArray(res?.subjects) ? res.subjects : [];
        if (list.length === 0) {
          res = await api('/api/subjects?compact=1', { signal });
          if (signal.aborted) return;
          list = Array.isArray(res?.subjects) ? res.subjects : [];
        }
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        list = FALLBACK_SUBJECTS;
      }
      if (list.length === 0) list = FALLBACK_SUBJECTS;

      const prev = subjSel.value;
      clear(subjSel);
      for (const s of list) {
        const label = isHi ? `${s.h || s.e} (${s.e || s.i})` : (s.e || s.h || s.i);
        subjSel.appendChild(el('option', { value: s.i, text: label }));
      }
      const prevBase = prev.replace(/(cb12|cb11|bseb11|\d+)$/i, '');
      if (prev && Array.from(subjSel.options).some((o) => o.value === prev)) {
        subjSel.value = prev;
      } else if (prevBase) {
        const baseMatch = Array.from(subjSel.options).find((o) => o.value.replace(/(cb12|cb11|bseb11|\d+)$/i, '') === prevBase);
        if (baseMatch) subjSel.value = baseMatch.value;
      }
      await loadTopicsForSubject();
    }

    async function load() {
      const isHi = getLang() === 'hi';
      syncAuthGate();
      if (!hasToken()) {
        const mBadge = document.getElementById('revBadgeMistakes');
        if (mBadge) mBadge.textContent = '0';
        setStatus('revStatus', isHi ? 'अपनी मिस्टेक बुक, बुकमार्क और पिन किए गए टॉपिक सिंक करने के लिए साइन इन करें।' : 'Sign in to view and sync your Mistake Book, bookmarks, and pinned topics.', '');
        renderGuestPrompt(pinnedBox, 'Sign in above to view and sync pinned topics.', 'पिन किए गए टॉपिक देखने व सिंक करने के लिए ऊपर साइन इन करें।');
        renderGuestPrompt(mistakesBox, 'Sign in above to load topics where you missed questions in CBT tests.', 'CBT टेस्ट में गलत या छूटे प्रश्नों वाले टॉपिक देखने के लिए ऊपर साइन इन करें।');
        renderGuestPrompt(bookmarksBox, 'Sign in above to view your saved chapter bookmarks.', 'अपने सहेजे गए अध्याय बुकमार्क देखने के लिए ऊपर साइन इन करें।');
        return;
      }
      setStatus('revStatus', isHi ? 'रिवीज़न हब लोड हो रहा है...' : 'Loading revision hub...');
      renderSkeleton(pinnedBox, 2);
      renderSkeleton(mistakesBox, 3);
      renderSkeleton(bookmarksBox, 2);
      try {
        const data = await api('/api/revision/mistakes');
        const mBadge = document.getElementById('revBadgeMistakes');
        if (mBadge) mBadge.textContent = String(data.mistakes?.length || 0);

        clear(pinnedBox);
        if (!data.pinnedTopics?.length) {
          pinnedBox.appendChild(el('p', { class: 'muted', text: isHi ? 'अभी कोई टॉपिक पिन नहीं किया गया है।' : 'No pinned topics yet.' }));
        } else {
          for (const p of data.pinnedTopics) {
            const pSubj = formatSubjectLabel(p.subject_id, p.subjectNameEn, p.subjectNameHi, getLang());
            const pTopic = (isHi ? p.topicTitleHi : p.topicTitleEn) || p.title || p.topic_id;
            const pCh = p.chapter_id || (String(p.topic_id || '').match(/^[a-z0-9]+-(\d+)/i)?.[1]) || '';
            const cbtUrl = `/cbt?class=${encodeURIComponent(p.class_id || getActiveClassTrack())}&subject=${encodeURIComponent(p.subject_id || 'physics')}${pCh ? `&chapter=${encodeURIComponent(pCh)}` : ''}&topicId=${encodeURIComponent(p.topic_id || '')}`;
            pinnedBox.appendChild(el('div', { class: 'row-item' },
              el('div', {},
                el('strong', { text: p.title || pTopic }),
                el('p', { class: 'muted', text: `${pSubj} · ${pTopic}` })
              ),
              el('div', { class: 'actions no-print' },
                el('a', { class: 'btn btn-sm', href: cbtUrl, text: isHi ? 'अभ्यास' : 'Practice' }),
                el('button', {
                  type: 'button',
                  class: 'btn btn-ghost btn-sm',
                  text: isHi ? 'हटाएँ' : 'Unpin',
                  onclick: async () => {
                    await api('/api/revision/bookmark', { method: 'POST', body: { kind: 'pin', action: 'remove', topicId: p.topic_id } });
                    load();
                  },
                })
              )
            ));
          }
        }

        clear(mistakesBox);
        if (!data.mistakes?.length) {
          mistakesBox.appendChild(el('div', { class: 'stack' },
            el('p', { class: 'muted', text: isHi ? 'अभी कोई त्रुटि दर्ज नहीं है। मिस्टेक बुक भरने के लिए एक CBT मॉक टेस्ट दें।' : 'No mistakes recorded yet. Take a CBT mock to populate your Mistake Book.' }),
            el('div', {}, el('a', { class: 'btn btn-primary btn-sm', href: '/cbt', text: isHi ? 'CBT मॉक शुरू करें' : 'Start CBT Mock' }))
          ));
        } else {
          const tbody = el('tbody');
          for (const m of data.mistakes) {
            const subjName = formatSubjectLabel(m.subject_id, m.subjectNameEn, m.subjectNameHi, getLang());
            const topicName = (isHi ? m.topicTitleHi : m.topicTitleEn) || m.topic_id;
            const chNum = m.chapterId || (String(m.topic_id || '').match(/^[a-z0-9]+-(\d+)/i)?.[1]) || '';
            const cbtHref = `/cbt?class=${encodeURIComponent(m.classId || getActiveClassTrack())}&subject=${encodeURIComponent(m.subject_id)}${chNum ? `&chapter=${encodeURIComponent(chNum)}` : ''}&topicId=${encodeURIComponent(m.topic_id)}`;
            tbody.appendChild(el('tr', {},
              el('td', { text: subjName }),
              el('td', {}, el('strong', { text: topicName })),
              el('td', { text: String(m.tier).toUpperCase() }),
              el('td', { text: String(m.wrong_count) }),
              el('td', { text: String(m.skipped_count) }),
              el('td', {}, el('a', { class: 'btn btn-sm', href: cbtHref, text: isHi ? 'पुनः अभ्यास' : 'Re-Practice' }))
            ));
          }
          mistakesBox.appendChild(el('div', { class: 'table-wrap' },
            el('table', {},
              el('thead', {}, el('tr', {},
                el('th', { text: isHi ? 'विषय' : 'Subject' }),
                el('th', { text: isHi ? 'टॉपिक' : 'Topic' }),
                el('th', { text: isHi ? 'स्तर' : 'Tier' }),
                el('th', { text: isHi ? 'गलत' : 'Wrong' }),
                el('th', { text: isHi ? 'छूटे' : 'Skipped' }),
                el('th', { text: isHi ? 'कार्रवाई' : 'Action' })
              )),
              tbody
            )
          ));
        }

        clear(bookmarksBox);
        if (!data.bookmarks?.length) {
          bookmarksBox.appendChild(el('div', { class: 'stack' },
            el('p', { class: 'muted', text: isHi ? 'अभी कोई बुकमार्क नहीं है। नोट्स रीडर से अध्याय बुकमार्क करें।' : 'No saved bookmarks yet. Bookmark chapters from Notes Reader.' }),
            el('div', {}, el('a', { class: 'btn btn-sm', href: '/notes', text: isHi ? 'नोट्स रीडर खोलें' : 'Open Notes Reader' }))
          ));
        } else {
          for (const b of data.bookmarks) {
            bookmarksBox.appendChild(el('div', { class: 'row-item' },
              el('div', {}, el('strong', { text: b.title }), el('p', { class: 'muted', text: `${formatClassLabel(b.class_id, getLang())} · ${b.subject_id} · ${isHi ? 'अध्याय' : 'Ch'} ${b.chapter_id}` })),
              el('button', {
                type: 'button',
                class: 'btn btn-ghost btn-sm',
                text: isHi ? 'हटाएँ' : 'Remove',
                onclick: async () => {
                  await api('/api/revision/bookmark', { method: 'POST', body: { kind: 'bookmark', action: 'remove', itemKey: b.item_key } });
                  load();
                },
              })
            ));
          }
        }
        setStatus('revStatus', isHi ? 'रिवीज़न हब सिंक हो गया।' : 'Revision hub synced.', 'ok');
      } catch (err) {
        const mBadge = document.getElementById('revBadgeMistakes');
        if (mBadge) mBadge.textContent = '0';
        setStatus('revStatus', err.message, 'error');
      }
    }

    subjSel?.addEventListener('change', () => {
      if (topicInput) topicInput.value = '';
      if (titleInput) titleInput.value = '';
      loadTopicsForSubject();
    });

    topicSel?.addEventListener('change', () => {
      const tid = topicSel.value;
      if (topicInput) topicInput.value = tid;
      if (tid && topicMetaById[tid] && titleInput) {
        titleInput.value = topicMetaById[tid].title;
      }
    });

    topicInput?.addEventListener('input', () => {
      const tid = topicInput.value.trim();
      if (topicSel && Array.from(topicSel.options).some((o) => o.value === tid)) {
        topicSel.value = tid;
      }
      if (tid && topicMetaById[tid] && titleInput && !titleInput.value.trim()) {
        titleInput.value = topicMetaById[tid].title;
      }
    });

    pinForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!hasToken()) { openAuthModal(); return; }
      const fd = new FormData(e.target);
      try {
        await api('/api/revision/bookmark', {
          method: 'POST',
          body: {
            kind: 'pin',
            action: 'add',
            class: getActiveClassTrack(),
            topicId: String(fd.get('topicId') || '').trim(),
            subjectId: String(fd.get('subjectId') || 'physics'),
            title: String(fd.get('title') || '').trim(),
          },
        });
        const keptSubj = subjSel?.value || '';
        e.target.reset();
        if (subjSel && keptSubj) subjSel.value = keptSubj;
        if (topicSel) topicSel.value = '';
        load();
      } catch (err) {
        setStatus('revStatus', err.message, 'error');
      }
    });

    document.getElementById('revSignInBtn')?.addEventListener('click', openAuthModal);
    document.getElementById('revRefreshBtn')?.addEventListener('click', load);
    document.getElementById('quickClassSwitcher')?.addEventListener('change', loadSubjects);
    document.getElementById('revClass')?.addEventListener('change', loadSubjects);
    window.addEventListener('abhyas:class', loadSubjects);
    window.addEventListener('abhyas:auth', () => {
      loadSubjects();
      load();
    });
    window.addEventListener('abhyas:lang', () => {
      applyRevisionStaticI18n();
      loadSubjects();
      load();
    });

    applyRevisionStaticI18n();
    loadSubjects();
    load();
  }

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

  // ---------------- Test History & Analytics ----------------
  function initAnalytics() {
    const { api, el, clear, setStatus, hasToken, openAuthModal } = ctx();
    const guestBanner = document.getElementById('anaGuestBanner');
    const kpis = document.getElementById('anaKpis');
    const chBox = document.getElementById('anaChapters');
    const weakBox = document.getElementById('anaWeakAreas');
    const attBox = document.getElementById('anaAttempts');

    function getLang() {
      return ctx().getLang ? ctx().getLang() : 'en';
    }

    function applyAnalyticsStaticI18n() {
      const isHi = getLang() === 'hi';
      const setText = (id, en, hi) => {
        const node = document.getElementById(id);
        if (node) node.textContent = isHi ? hi : en;
      };
      setText('anaEyebrow', 'Performance Intelligence', 'प्रदर्शन विश्लेषण');
      setText('anaRefreshBtn', 'Refresh Analytics', 'एनालिटिक्स रीफ़्रेश करें');
      setText('anaGateTitle', 'Sign in to unlock personal test analytics', 'व्यक्तिगत टेस्ट एनालिटिक्स देखने के लिए साइन इन करें');
      setText('anaGateDesc', 'Track chapter-wise accuracy, weak topics, and scored CBT history across devices.', 'अध्याय-वार सटीकता, कमज़ोर टॉपिक और CBT इतिहास ट्रैक करें।');
      setText('anaSignInBtn', 'Sign In', 'लॉग इन करें');
      setText('anaGateCbtLink', 'Start CBT Mock', 'CBT मॉक शुरू करें');
      setText('anaChaptersHeading', 'Chapter-Wise Accuracy', 'अध्याय-वार सटीकता');
      setText('anaWeakHeading', 'Weak Areas (< 60% Accuracy)', 'कमज़ोर क्षेत्र (< 60% सटीकता)');
      setText('anaAttemptsHeading', 'Past Quiz Attempts', 'पिछले क्विज़ प्रयास');
    }

    function renderEmptyCard(container, msgEn, msgHi, { showSignIn = false, showCbt = true } = {}) {
      if (!container) return;
      const isHi = getLang() === 'hi';
      clear(container);
      const actions = el('div', { class: 'actions', style: 'margin-top:8px;' });
      if (showSignIn) {
        actions.appendChild(el('button', {
          type: 'button',
          class: 'btn btn-primary btn-sm',
          text: isHi ? 'लॉग इन करें' : 'Sign In',
          onclick: () => openAuthModal(),
        }));
      }
      if (showCbt) {
        actions.appendChild(el('a', {
          class: showSignIn ? 'btn btn-ghost btn-sm' : 'btn btn-primary btn-sm',
          href: '/cbt',
          text: isHi ? 'CBT मॉक शुरू करें' : 'Start CBT Mock',
        }));
      }
      container.appendChild(el('div', { class: 'stack' },
        el('p', { class: 'muted', text: isHi ? msgHi : msgEn }),
        actions
      ));
    }

    async function load() {
      const isHi = getLang() === 'hi';
      if (!hasToken()) {
        if (guestBanner) guestBanner.hidden = false;
        clear(kpis);
        setStatus('anaStatus', '', '');
        renderEmptyCard(chBox, 'Sign in to view your chapter-wise accuracy bars.', 'अपने अध्याय-वार सटीकता बार देखने के लिए साइन इन करें।', { showSignIn: false, showCbt: true });
        renderEmptyCard(weakBox, 'Sign in and complete a CBT mock to identify weak topics automatically.', 'कमज़ोर टॉपिक अपने आप पहचानने के लिए साइन इन करें और CBT मॉक दें।', { showSignIn: false, showCbt: true });
        renderEmptyCard(attBox, 'Sign in to load your submitted quiz history.', 'अपना सबमिट किया गया क्विज़ इतिहास देखने के लिए साइन इन करें।', { showSignIn: false, showCbt: true });
        return;
      }
      if (guestBanner) guestBanner.hidden = true;
      try {
        const data = await api('/api/analytics/history');
        const s = data.summary || {};
        clear(kpis);
        for (const [label, val] of [
          [isHi ? 'पूर्ण टेस्ट' : 'Tests Completed', s.totalTests ?? 0],
          [isHi ? 'औसत सटीकता' : 'Avg Accuracy', `${s.avgAccuracyPct ?? 0}%`],
          [isHi ? 'प्रयास किए गए प्रश्न' : 'Questions Attempted', `${s.totalAttempted ?? ((s.totalCorrect ?? 0) + (s.totalWrong ?? 0))} / ${s.totalQuestions ?? 0}`],
          [isHi ? 'कमज़ोर टॉपिक' : 'Weak Topics', s.weakAreasCount ?? 0],
        ]) {
          kpis.appendChild(el('div', { class: 'card kpi' },
            el('span', { class: 'muted', text: label }),
            el('strong', { text: String(val) })
          ));
        }

        clear(chBox);
        if (!data.chapterBreakdown?.length) {
          renderEmptyCard(chBox, 'No chapter data yet. Take a CBT mock to unlock chapter accuracy.', 'अभी कोई अध्याय डेटा नहीं है। अध्याय सटीकता देखने के लिए CBT मॉक दें।', { showSignIn: false, showCbt: true });
        } else {
          for (const c of data.chapterBreakdown) {
            const pct = Math.max(0, Math.min(100, Number(c.accuracyPct || 0)));
            const fill = el('div', { class: 'progress-fill' + (pct < 60 ? ' is-warn' : '') });
            fill.style.width = `${pct}%`;
            const subjName = formatSubjectLabel(c.subjectId, c.subjectNameEn, c.subjectNameHi, getLang());
            const chTitle = isHi ? (c.chapterHi || c.chapter) : (c.chapter || c.chapterHi);
            chBox.appendChild(el('div', { class: 'progress-row' },
              el('div', { class: 'progress-label' },
                el('span', { text: `${subjName} · ${chTitle}` }),
                el('strong', { text: `${pct}%` })
              ),
              el('div', { class: 'progress-track' }, fill)
            ));
          }
        }

        clear(weakBox);
        if (!data.weakAreas?.length) {
          renderEmptyCard(weakBox, 'No weak areas flagged yet. Attempt a CBT mock to diagnose weak topics.', 'अभी कोई कमज़ोर क्षेत्र नहीं मिला। निदान के लिए CBT मॉक दें।', { showSignIn: false, showCbt: true });
        } else {
          for (const w of data.weakAreas) {
            const subjName = formatSubjectLabel(w.subjectId, w.subjectNameEn, w.subjectNameHi, getLang());
            const topicName = (isHi ? w.topicTitleHi : w.topicTitleEn) || w.topicId;
            const chNum = w.chapterId || (String(w.topicId || '').match(/^[a-z0-9]+-(\d+)/i)?.[1]) || '';
            const cbtHref = `/cbt?class=${encodeURIComponent(w.classId || getActiveClassTrack())}&subject=${encodeURIComponent(w.subjectId)}${chNum ? `&chapter=${encodeURIComponent(chNum)}` : ''}&topicId=${encodeURIComponent(w.topicId)}`;
            weakBox.appendChild(el('div', { class: 'row-item' },
              el('div', {},
                el('strong', { text: `${subjName} · ${topicName}` }),
                el('p', { class: 'muted', text: `${w.correct}/${w.attempted} ${isHi ? 'सही' : 'correct'} (${w.accuracyPct}%)` })
              ),
              el('a', { class: 'btn btn-sm', href: cbtHref, text: isHi ? 'दोहराएँ' : 'Revise' })
            ));
          }
        }

        const reviewModal = document.getElementById('anaReviewModal');
        const reviewTitle = document.getElementById('anaReviewTitle');
        const reviewMeta = document.getElementById('anaReviewMeta');
        const reviewFilters = document.getElementById('anaReviewFilters');
        const reviewBody = document.getElementById('anaReviewBody');
        const closeReviewModal = () => {
          if (!reviewModal || reviewModal.hidden) return;
          reviewModal.hidden = true;
          ctx().deactivateFocusTrap?.(reviewModal);
        };
        if (reviewModal && reviewModal.dataset.bound !== '1') {
          reviewModal.dataset.bound = '1';
          document.getElementById('anaReviewCloseBtn')?.addEventListener('click', closeReviewModal);
          reviewModal.addEventListener('click', (e) => { if (e.target === reviewModal) closeReviewModal(); });
        }

        async function openAttemptReview(attemptRow) {
          if (!reviewModal || !reviewBody) return;
          const langNow = getLang();
          const hiNow = langNow === 'hi';
          const subjLabel = formatSubjectLabel(attemptRow.subject_id, attemptRow.subjectNameEn, attemptRow.subjectNameHi, langNow);
          if (reviewTitle) reviewTitle.textContent = hiNow ? `${subjLabel} · समाधान समीक्षा` : `${subjLabel} · Test Solutions Review`;
          if (reviewMeta) reviewMeta.textContent = `${formatClassLabel(attemptRow.class_id, langNow)} · ${String(attemptRow.tier).toUpperCase()} · ${attemptRow.score}/${attemptRow.max_score} (${attemptRow.accuracy_pct}%)`;
          if (reviewFilters) clear(reviewFilters);
          renderSkeleton(reviewBody, 4);
          reviewModal.hidden = false;
          ctx().activateFocusTrap?.(reviewModal, {
            initialFocus: document.getElementById('anaReviewCloseBtn'),
            onClose: closeReviewModal,
          });
          try {
            const detail = await api(`/api/analytics/attempt?id=${encodeURIComponent(attemptRow.id)}`);
            const items = Array.isArray(detail?.reviewData) ? detail.reviewData : [];
            let activeFilter = 'all';
            const paintItems = () => {
              clear(reviewBody);
              const visible = items.filter((it) => activeFilter === 'all' || it.outcome === activeFilter);
              if (visible.length === 0) {
                reviewBody.appendChild(el('p', { class: 'muted', text: hiNow ? 'इस फ़िल्टर में कोई प्रश्न नहीं।' : 'No questions match this filter.' }));
                return;
              }
              items.forEach((it, idx) => { it._qNo = idx + 1; });
              for (const r of visible) {
                const badgeCls = r.outcome === 'correct' ? 'badge is-ok' : (r.outcome === 'wrong' ? 'badge is-error' : 'badge');
                const outcomeText = r.outcome === 'correct' ? (hiNow ? 'सही' : 'CORRECT')
                  : r.outcome === 'wrong' ? (hiNow ? 'गलत' : 'WRONG')
                  : r.outcome === 'skipped' ? (hiNow ? 'छूटा' : 'SKIPPED')
                  : (hiNow ? 'समीक्षित' : 'SOLUTION');
                const qStem = hiNow ? (r.question || r.questionEn || r.id) : (r.questionEn || r.question || r.id);
                const opts = hiNow
                  ? (Array.isArray(r.options) && r.options.length ? r.options : (r.optionsEn || []))
                  : (Array.isArray(r.optionsEn) && r.optionsEn.length ? r.optionsEn : (r.options || []));
                const qEl = el('strong');
                ctx().renderSafeInline?.(qEl, `Q${r._qNo}. ${qStem}`);
                const card = el('div', { class: 'card mcq-card stack', style: 'gap:6px;' },
                  el('div', { class: 'actions', style: 'justify-content:space-between;' },
                    el('span', { class: badgeCls, text: outcomeText }),
                    r.topicTitleEn || r.topicTitleHi ? el('span', { class: 'muted', style: 'font-size:12px;', text: hiNow ? (r.topicTitleHi || r.topicTitleEn) : (r.topicTitleEn || r.topicTitleHi) }) : null
                  ),
                  qEl
                );
                if (opts.length > 0) {
                  const ul = el('div', { class: 'stack', style: 'gap:4px; margin:4px 0;' });
                  opts.forEach((optText, oIdx) => {
                    const letter = String.fromCharCode(65 + oIdx);
                    const isCor = oIdx === Number(r.correctIndex);
                    const isSel = r.selectedIndex !== null && oIdx === Number(r.selectedIndex);
                    const mark = isCor ? '✓ ' : (isSel ? '✕ ' : '');
                    const style = isCor
                      ? 'padding:6px 10px; border-radius:6px; background:var(--ok-soft, var(--brand-soft)); border:1px solid var(--ok, var(--brand)); font-weight:600;'
                      : (isSel ? 'padding:6px 10px; border-radius:6px; background:var(--danger-soft, rgba(239,68,68,0.12)); border:1px solid var(--danger, #ef4444);'
                        : 'padding:5px 10px; border-radius:6px; background:var(--elev);');
                    const row = el('div', { style });
                    ctx().renderSafeInline?.(row, `${mark}${letter}. ${optText}`);
                    ul.appendChild(row);
                  });
                  card.appendChild(ul);
                } else {
                  const corL = String.fromCharCode(65 + Number(r.correctIndex || 0));
                  const selL = r.selectedIndex !== null && r.selectedIndex !== undefined ? String.fromCharCode(65 + Number(r.selectedIndex)) : '—';
                  card.appendChild(el('p', { class: 'muted', style: 'margin:0;', text: hiNow ? `सही उत्तर: ${corL} · आपका उत्तर: ${selL}` : `Correct: ${corL} · Your answer: ${selL}` }));
                }
                const expTxt = hiNow ? (r.explanation || r.explanationEn || '') : (r.explanationEn || r.explanation || '');
                if (expTxt) {
                  const expEl = el('p', { class: 'muted', style: 'margin:2px 0 0; font-size:13px;' });
                  ctx().renderSafeInline?.(expEl, `${hiNow ? 'व्याख्या: ' : 'Solution: '}${expTxt}`);
                  card.appendChild(expEl);
                }
                reviewBody.appendChild(card);
              }
            };
            if (reviewFilters) {
              for (const [fk, fl] of [['all', hiNow ? 'सभी' : 'All'], ['correct', hiNow ? 'सही' : 'Correct'], ['wrong', hiNow ? 'गलत' : 'Wrong'], ['skipped', hiNow ? 'छूटे' : 'Skipped']]) {
                const cnt = fk === 'all' ? items.length : items.filter((it) => it.outcome === fk).length;
                if (fk !== 'all' && cnt === 0) continue;
                const btn = el('button', {
                  type: 'button',
                  class: `btn btn-sm ${activeFilter === fk ? 'btn-primary' : 'btn-ghost'}`,
                  text: `${fl} (${cnt})`,
                  onclick: () => {
                    activeFilter = fk;
                    Array.from(reviewFilters.querySelectorAll('button')).forEach((b) => {
                      b.className = `btn btn-sm ${b === btn ? 'btn-primary' : 'btn-ghost'}`;
                    });
                    paintItems();
                  },
                });
                reviewFilters.appendChild(btn);
              }
            }
            paintItems();
          } catch (err) {
            clear(reviewBody);
            reviewBody.appendChild(el('p', { class: 'muted', text: err.message || 'Unable to load test review.' }));
          }
        }

        clear(attBox);
        if (!data.attempts?.length) {
          renderEmptyCard(attBox, 'No completed CBT attempts yet. Launch your first timed mock now.', 'अभी कोई पूर्ण CBT प्रयास नहीं है। अभी अपना पहला मॉक टेस्ट शुरू करें।', { showSignIn: false, showCbt: true });
        } else {
          const tbody = el('tbody');
          for (const a of data.attempts) {
            const subjName = formatSubjectLabel(a.subject_id, a.subjectNameEn, a.subjectNameHi, getLang());
            const trRow = el('tr', {
              class: 'is-clickable',
              tabindex: '0',
              title: isHi ? 'समाधान देखने के लिए क्लिक करें' : 'Click to review test solutions',
              onclick: () => openAttemptReview(a),
              onkeydown: (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openAttemptReview(a);
                }
              },
            },
              el('td', { text: `${subjName} (${formatClassLabel(a.class_id, getLang())})` }),
              el('td', { text: String(a.tier).toUpperCase() }),
              el('td', { text: `${a.score} / ${a.max_score}` }),
              el('td', { text: `${a.accuracy_pct}%` }),
              el('td', { text: a.submitted_at ? formatDateMedium(a.submitted_at, getLang()) : '' }),
              el('td', {}, el('button', {
                type: 'button',
                class: 'btn btn-sm btn-ghost',
                text: isHi ? 'समीक्षा' : 'Review',
                onclick: (e) => {
                  e.stopPropagation();
                  openAttemptReview(a);
                },
              }))
            );
            tbody.appendChild(trRow);
          }
          attBox.appendChild(el('div', { class: 'table-wrap' },
            el('table', {},
              el('thead', {}, el('tr', {},
                el('th', { text: isHi ? 'विषय' : 'Subject' }),
                el('th', { text: isHi ? 'स्तर' : 'Tier' }),
                el('th', { text: isHi ? 'स्कोर' : 'Score' }),
                el('th', { text: isHi ? 'सटीकता' : 'Accuracy' }),
                el('th', { text: isHi ? 'सबमिट तिथि' : 'Submitted' }),
                el('th', { text: isHi ? 'समाधान' : 'Solutions' })
              )),
              tbody
            )
          ));
        }
        setStatus('anaStatus', isHi ? 'एनालिटिक्स अपडेट हो गया।' : 'Analytics updated.', 'ok');
      } catch (err) {
        setStatus('anaStatus', err.message, 'error');
      }
    }

    document.getElementById('anaSignInBtn')?.addEventListener('click', openAuthModal);
    document.getElementById('anaRefreshBtn')?.addEventListener('click', load);
    window.addEventListener('abhyas:auth', load);
    window.addEventListener('abhyas:lang', () => {
      applyAnalyticsStaticI18n();
      load();
    });
    applyAnalyticsStaticI18n();
    load();
  }

  // ---------------- Official Feeds & Ebooks ----------------
  function initFeeds() {
    const { api, el, clear, setStatus } = ctx();
    const box = document.getElementById('feedsContent');
    let activeTab = 'notices';
    let feedsAbort = null;
    const tabCache = {};

    const decodeText = (v) => (ctx().decodeHtmlEntities ? ctx().decodeHtmlEntities(v) : String(v ?? ''));
    let activeEbookClass = 'all';

    function isBrokenNoticeTitle(title) {
      const t = String(title || '').trim();
      return !t || /^(?:view|download)\s*\([^)]*\)\s*$/i.test(t);
    }

    function resolveNoticeYear(rawTitle, url, fallbackYear) {
      const title = String(rawTitle || '');
      const u = String(url || '');
      const explicitExam = title.match(/\b(?:JEE|NEET|CBSE|BSEB|NTA)[\s\-–—()A-Za-z]*(202[0-9]|203[0-5])\b/i)
        || title.match(/\b(202[0-9]|203[0-5])\s*(?:Session|Re-?Exam|Result|Admit|Bulletin|Syllabus)/i);
      if (explicitExam) return explicitExam[1];
      const upMatch = u.match(/\/uploads\/(20\d{2})\//);
      if (upMatch) return upMatch[1];
      const anyYear = title.match(/\b(202[0-9]|203[0-5])\b/);
      if (anyYear) return anyYear[1];
      return String(fallbackYear || '');
    }

    function formatOfficialNoticeTitle(item, tab, yr) {
      let t = decodeText(item.title || '').replace(/\s+/g, ' ').trim();
      if (/^(?:f\.?a\.?q\.?s?|information bulletin|syllabus|public notice)$/i.test(t)) {
        const exam = tab === 'neet' ? 'NEET (UG)' : 'JEE (Main)';
        t = `${exam} ${yr ? yr + ' — ' : ''}${t}`;
      }
      return t;
    }

    function getEbookClassBucket(subjId, info) {
      const id = String(subjId || '').toLowerCase();
      const title = `${info?.bookTitleEn || ''} ${info?.bookTitleHi || ''}`;
      if (/(?:^|\D)(?:cb|bseb)?12$/.test(id) || /Class\s*12|कक्षा\s*12/i.test(title) || ['biology', 'physics', 'chemistry', 'mathematics', 'hindi', 'english', 'urdu'].includes(id)) return '12';
      if (/(?:^|\D)(?:cb|bseb)?11$/.test(id) || /Class\s*11|कक्षा\s*11/i.test(title)) return '11';
      if (/10$/.test(id) || /Class\s*10|कक्षा\s*10/i.test(title)) return '10';
      if (/9$/.test(id) || /Class\s*9|कक्षा\s*9/i.test(title)) return '9';
      if (/8$/.test(id) || /Class\s*8|कक्षा\s*8/i.test(title)) return '8';
      if (/7$/.test(id) || /Class\s*7|कक्षा\s*7/i.test(title)) return '7';
      if (/6$/.test(id) || /Class\s*6|कक्षा\s*6/i.test(title)) return '6';
      return 'other';
    }

    function shortEbookLabel(subjId, info, isHi) {
      const raw = decodeText(isHi ? (info.bookTitleHi || info.bookTitleEn || subjId) : (info.bookTitleEn || info.bookTitleHi || subjId));
      return raw.replace(/^NCERT\s+/i, '').replace(/^BSEB\s+/i, '').replace(/\s*\+\s*(?:BSEB|CBSE).*$/i, '').replace(/\s*—\s*.*$/, '').trim();
    }

    function renderEbooksSection(subjectsObj, isHi) {
      clear(box);
      const entries = Object.entries(subjectsObj || {});
      const classOrder = ['12', '11', '10', '9', '8', '7', '6'];
      const buckets = {};
      for (const c of classOrder) buckets[c] = [];
      for (const pair of entries) {
        const cls = getEbookClassBucket(pair[0], pair[1]);
        if (!buckets[cls]) buckets[cls] = [];
        buckets[cls].push(pair);
      }

      const bar = el('div', { class: 'card ebook-filter-bar' });
      const filterRow = el('div', { class: 'ebook-filter-row', role: 'group', 'aria-label': isHi ? 'कक्षा फ़िल्टर' : 'Class Filter' });
      const addFilterBtn = (key, label) => {
        const btn = el('button', {
          type: 'button',
          class: `btn btn-sm ${activeEbookClass === key ? 'btn-primary is-active' : 'btn-ghost'}`,
          'data-ebook-class': key,
          'aria-pressed': activeEbookClass === key ? 'true' : 'false',
          text: label,
        });
        btn.addEventListener('click', () => {
          activeEbookClass = key;
          renderEbooksSection(subjectsObj, isHi);
        });
        filterRow.appendChild(btn);
      };
      addFilterBtn('all', isHi ? `सभी (${entries.length})` : `All (${entries.length})`);
      for (const c of classOrder) {
        if (buckets[c] && buckets[c].length) {
          addFilterBtn(c, isHi ? `कक्षा ${c} (${buckets[c].length})` : `Class ${c} (${buckets[c].length})`);
        }
      }
      bar.appendChild(filterRow);

      const filtered = activeEbookClass === 'all' ? entries : (buckets[activeEbookClass] || []);
      const jumpRow = el('div', { class: 'ebook-jump-row', 'aria-label': isHi ? 'त्वरित जंप लिंक' : 'Quick Jump Links' });
      jumpRow.appendChild(el('span', { class: 'muted ebook-jump-label', text: isHi ? 'त्वरित जंप:' : 'Quick jump:' }));
      if (activeEbookClass === 'all') {
        for (const c of classOrder) {
          if (buckets[c] && buckets[c].length) {
            jumpRow.appendChild(el('a', {
              class: 'badge badge-accent',
              href: `#ebook-class-${c}`,
              text: isHi ? `कक्षा ${c} ↓` : `Class ${c} ↓`,
            }));
          }
        }
      } else {
        for (const [subjId, info] of filtered) {
          jumpRow.appendChild(el('a', {
            class: 'badge badge-accent',
            href: `#ebook-subj-${subjId}`,
            text: shortEbookLabel(subjId, info, isHi),
          }));
        }
      }
      bar.appendChild(jumpRow);
      box.appendChild(bar);

      const renderClassGroup = (clsKey, groupEntries) => {
        if (!groupEntries.length) return;
        if (activeEbookClass === 'all') {
          box.appendChild(el('div', { class: 'ebook-class-anchor', id: `ebook-class-${clsKey}` },
            el('h3', { text: isHi ? `कक्षा ${clsKey} पाठ्यपुस्तकें (${groupEntries.length})` : `Class ${clsKey} Textbooks (${groupEntries.length})` })
          ));
        }
        for (const [subjId, info] of groupEntries) {
          const list = el('div', { class: 'stack' });
          const chapters = Array.isArray(info.chapters) ? info.chapters : [];
          const needsSource = info.mappingStatus === 'needs-source' || chapters.length === 0;
          if (needsSource) {
            list.appendChild(el('div', { class: 'row-item' },
              el('div', {},
                el('span', { class: 'badge', text: isHi ? 'स्रोत प्रतीक्षारत' : 'Pending Source' }),
                el('p', {
                  class: 'muted',
                  text: decodeText(info.sourceNote || (isHi
                    ? 'इस पाठ्यपुस्तक के सत्यापित अध्याय-वार आधिकारिक PDF अभी उपलब्ध नहीं हैं।'
                    : 'Official per-chapter PDFs for this textbook are pending source verification.'))
                })
              )
            ));
          } else {
            for (const ch of chapters.slice(0, 16)) {
              const hiUrl = safeUrl(ch.urlHi);
              const enUrl = safeUrl(ch.urlEn);
              list.appendChild(el('div', { class: 'row-item' },
                el('span', { text: `${isHi ? 'अध्याय' : 'Ch'} ${ch.ch}: ${decodeText(isHi ? (ch.titleHi || ch.titleEn || '') : (ch.titleEn || ch.titleHi || ''))}` }),
                el('div', { class: 'actions no-print' },
                  hiUrl ? el('a', { class: 'btn btn-sm btn-ghost', href: hiUrl, target: '_blank', rel: 'noopener noreferrer', text: isHi ? 'हिंदी PDF' : 'Hindi PDF' }) : null,
                  enUrl ? el('a', { class: 'btn btn-sm', href: enUrl, target: '_blank', rel: 'noopener noreferrer', text: isHi ? 'अंग्रेज़ी PDF' : 'English PDF' }) : null
                )
              ));
            }
          }
          box.appendChild(el('div', { class: 'card notice-card stack', id: `ebook-subj-${subjId}` },
            el('h3', { text: decodeText(isHi ? (info.bookTitleHi || info.bookTitleEn || subjId) : (info.bookTitleEn || info.bookTitleHi || subjId)) }),
            list
          ));
        }
      };

      if (activeEbookClass === 'all') {
        for (const c of classOrder) renderClassGroup(c, buckets[c] || []);
        if (buckets.other && buckets.other.length) renderClassGroup('other', buckets.other);
      } else {
        renderClassGroup(activeEbookClass, filtered);
      }
      setStatus('feedsStatus', isHi ? `${filtered.length} आधिकारिक पाठ्यपुस्तक संग्रह लोड हुए` : `Loaded ${filtered.length} official textbook collections`, 'ok');
    }

    function applyFeedsStaticI18n() {
      const lang = ctx().getLang ? ctx().getLang() : 'en';
      const isHi = lang === 'hi';
      const eyebrow = document.getElementById('feedsEyebrow');
      if (eyebrow) eyebrow.textContent = isHi ? 'सत्यापित अपडेट और पाठ्यपुस्तकें' : 'Verified Updates & Textbooks';
      const tabLabels = {
        notices: isHi ? 'BSEB 2027 सूचनाएँ' : 'BSEB 2027 Notices',
        cbse: isHi ? 'CBSE एवं प्रवेश सूचनाएँ' : 'CBSE & Entrance Notices',
        jee: isHi ? 'JEE आधिकारिक फ़ीड' : 'JEE Official Feed',
        neet: isHi ? 'NEET आधिकारिक फ़ीड' : 'NEET Official Feed',
        ebooks: isHi ? 'आधिकारिक ईबुक' : 'Official Ebooks',
      };
      document.querySelectorAll('[data-feed-tab]').forEach((b) => {
        const key = b.dataset.feedTab;
        if (key && tabLabels[key]) b.textContent = tabLabels[key];
      });
    }

    async function loadTab(tab) {
      activeTab = tab;
      if (feedsAbort) feedsAbort.abort();
      feedsAbort = new AbortController();
      const { signal } = feedsAbort;

      applyFeedsStaticI18n();
      document.querySelectorAll('[data-feed-tab]').forEach((b) => {
        const active = b.dataset.feedTab === tab;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
        b.setAttribute('tabindex', active ? '0' : '-1');
      });
      clear(box);
      const lang = ctx().getLang ? ctx().getLang() : 'en';
      const isHi = lang === 'hi';
      setStatus('feedsStatus', isHi ? 'आधिकारिक फ़ीड लोड हो रही है...' : 'Loading official feed...');
      try {
        const apiType = tab === 'notices' ? 'bseb' : tab;
        let res = tabCache[apiType];
        if (!res) {
          res = await api(`/api/feeds/official?type=${encodeURIComponent(apiType)}`, { signal });
          if (signal.aborted) return;
          tabCache[apiType] = res;
        }
        const d = res.data;
        let loadedCount = 0;

        if ((tab === 'notices' || tab === 'bseb' || tab === 'cbse') && Array.isArray(d)) {
          const items = d.filter((n) => {
            if (!n || typeof n !== 'object') return false;
            if (n.status === 'trash' || n.deletedAt) return false;
            const scope = String(n.scope || '').toLowerCase();
            if (tab === 'notices' || tab === 'bseb') return !scope || scope === 'bseb';
            return scope && scope !== 'bseb';
          });
          loadedCount = items.length;
          if (!items.length) {
            box.appendChild(el('div', { class: 'card notice-card stack' },
              el('p', { class: 'muted', text: isHi ? 'इस श्रेणी में कोई सूचना उपलब्ध नहीं है।' : 'No notices available in this category yet.' })
            ));
          }
          for (const n of items) {
            const href = safeUrl(n.url || n.pdfUrl);
            const title = decodeText(isHi ? (n.titleHi || n.titleEn || '') : (n.titleEn || n.titleHi || ''));
            const summary = decodeText(isHi ? (n.summaryHi || n.summaryEn || '') : (n.summaryEn || n.summaryHi || ''));
            box.appendChild(el('div', { class: 'card notice-card stack' },
              el('div', { class: 'actions' },
                el('span', { class: 'badge', text: decodeText(n.category || (isHi ? 'सूचना' : 'Notice')) }),
                el('span', { class: 'muted', text: `${n.issuedDate ? formatDateMedium(n.issuedDate, lang) : ''}${n.circularNo ? ` · ${decodeText(n.circularNo)}` : ''}` })
              ),
              el('h3', { text: title }),
              el('p', { class: 'muted', text: summary }),
              href ? el('a', { class: 'btn btn-sm', href, target: '_blank', rel: 'noopener noreferrer', text: isHi ? 'आधिकारिक परिपत्र खोलें' : 'Open Official Circular' }) : null
            ));
          }
          setStatus('feedsStatus', isHi ? `${loadedCount} आधिकारिक सूचनाएँ लोड हुईं` : `Loaded ${loadedCount} official notices`, 'ok');
        } else if ((tab === 'jee' || tab === 'neet') && d) {
          if (d.history) {
            const vals = Object.values(d.history).filter((v) => typeof v === 'string').map(decodeText);
            if (vals.length) box.appendChild(el('div', { class: 'card' }, el('p', { class: 'muted', text: vals.join(' · ') })));
          }
          const seen = new Set();
          const cleaned = [];
          for (const item of (d.notifications || [])) {
            const rawTitle = decodeText(item.title || '').replace(/\s+/g, ' ').trim();
            if (isBrokenNoticeTitle(rawTitle)) continue;
            const href = safeUrl(item.url);
            const yr = resolveNoticeYear(rawTitle, href, item.year);
            const title = formatOfficialNoticeTitle(item, tab, yr);
            const key = `${title.toLowerCase()}::${href || yr}`;
            if (seen.has(key)) continue;
            seen.add(key);
            cleaned.push({ ...item, title, year: yr, href });
          }
          const items = cleaned.slice(0, 30);
          loadedCount = items.length;
          for (const item of items) {
            box.appendChild(el('div', { class: 'card notice-card row-item' },
              el('div', { class: 'notice-meta' },
                el('strong', { text: item.title || (isHi ? 'आधिकारिक सूचना' : 'Official Notice') }),
                el('p', { class: 'muted', text: `${item.year || ''} · ${decodeText(item.source || '')}` })
              ),
              item.href ? el('a', { class: 'btn btn-sm btn-primary', href: item.href, target: '_blank', rel: 'noopener noreferrer', text: isHi ? 'PDF खोलें' : 'Open PDF' }) : null
            ));
          }
          setStatus('feedsStatus', isHi ? `${loadedCount} आधिकारिक सूचनाएँ लोड हुईं` : `Loaded ${loadedCount} official notices`, 'ok');
        } else if (tab === 'ebooks' && d && d.subjects) {
          loadedCount = Object.keys(d.subjects).length;
          renderEbooksSection(d.subjects, isHi);
        } else {
          setStatus('feedsStatus', isHi ? 'आधिकारिक फ़ीड लोड हुई।' : 'Official feed loaded.', 'ok');
        }
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        setStatus('feedsStatus', err.message, 'error');
      }
    }

    document.querySelectorAll('[data-feed-tab]').forEach((btn) => {
      btn.addEventListener('click', () => loadTab(btn.dataset.feedTab));
    });
    window.addEventListener('abhyas:lang', () => loadTab(activeTab));
    loadTab(activeTab);
  }

  // ---------------- Exam Calendar, Syllabus Tracker & BSEB Blueprint ----------------
  function initSyllabus() {
    const { api, el, clear, setStatus } = ctx();
    const calGrid = document.getElementById('examCalendarGrid');
    const syllabusGrid = document.getElementById('syllabusGrid');
    const blueprintGrid = document.getElementById('syllabusBlueprintGrid');
    const classFilter = document.getElementById('syllabusClassFilter');
    const countdownDays = document.getElementById('countdownDays');
    const countdownTarget = document.getElementById('countdownTarget');
    if (!calGrid && !syllabusGrid && !blueprintGrid) return;

    const CLASS_PRIORITY_EXAMS = {
      class12: ['bseb-2027-board'],
      class11: ['bseb-2027-board'],
      class10: ['bseb-2027-class10'],
      class12cbse: ['cbse-2027-board'],
      class11cbse: ['cbse-2027-board'],
      neet_jee: ['jee-main-2027', 'neet-2027'],
      class6: ['jnvst-2027'],
      class7: ['jnvst-2027', 'bseb-2027-class10'],
      class8: ['jnvst-2027', 'bseb-2027-class10'],
      class9: ['bseb-2027-class10', 'jnvst-2027'],
    };

    function applySyllabusStaticI18n(lang) {
      const isHi = lang === 'hi';
      const setText = (id, en, hi) => {
        const node = document.getElementById(id);
        if (node) node.textContent = isHi ? hi : en;
      };
      setText('syllabusSubtitle', 'Upcoming board and competitive exam dates, plus chapter-wise syllabus coverage.', 'आगामी बोर्ड व प्रतियोगी परीक्षाओं की तिथियाँ और अध्याय-वार पाठ्यक्रम कवरेज।');
      setText('syUpcomingTitle', 'Upcoming Exams', 'आगामी परीक्षाएँ');
      setText('syCountdownTitle', 'Countdown', 'परीक्षा उलटी गिनती');
      setText('countdownUnitLabel', 'days until the next exam', 'अगली परीक्षा तक शेष दिन');
      setText('syCoverageTitle', 'Syllabus Coverage', 'पाठ्यक्रम कवरेज');
      setText('syCoverageNote', "Coverage % is based on topics you've attempted in CBT tests. Start a test to begin tracking.", 'कवरेज % आपके द्वारा CBT टेस्ट में हल किए गए टॉपिक पर आधारित है। ट्रैकिंग शुरू करने के लिए टेस्ट दें।');
      setText('syBlueprintTitle', 'BSEB Exam Blueprint', 'BSEB परीक्षा ब्लूप्रिंट');

      if (classFilter) {
        classFilter.setAttribute('aria-label', isHi ? 'कक्षा के अनुसार पाठ्यक्रम फ़िल्टर करें' : 'Filter syllabus by class');
        Array.from(classFilter.options).forEach((opt) => {
          opt.textContent = formatClassLabel(opt.value, lang);
        });
      }
    }

    let syllabusAbort = null;
    async function load() {
      if (syllabusAbort) syllabusAbort.abort();
      syllabusAbort = new AbortController();
      const { signal } = syllabusAbort;
      const lang = ctx().getLang ? ctx().getLang() : 'en';
      const isHi = lang === 'hi';
      applySyllabusStaticI18n(lang);

      const activeCls = (classFilter && classFilter.value) ? classFilter.value : getActiveClassTrack();
      const clsParam = activeCls ? `?class=${encodeURIComponent(activeCls)}` : '';
      try {
        const [calData, syData, bpData] = await Promise.all([
          api('/api/feeds/exam-calendar', { signal }),
          api(`/api/feeds/syllabus-scope${clsParam}`, { signal }),
          blueprintGrid ? api('/api/feeds/bseb-blueprint', { signal }).catch(() => null) : Promise.resolve(null),
        ]);
        if (signal.aborted) return;

        const exams = (calData.calendar || {}).exams || [];
        const now = new Date();
        const preferredIds = CLASS_PRIORITY_EXAMS[activeCls] || [];
        const enriched = exams.map((e) => {
          const days = typeof e.daysFromNow === 'number'
            ? e.daysFromNow
            : Math.ceil((new Date(e.date) - now) / (86400 * 1000));
          return { ...e, _days: days };
        }).sort((a, b) => new Date(a.date) - new Date(b.date));

        const upcoming = enriched.filter((e) => e._days >= 0);
        const classMatched = upcoming.filter((e) => preferredIds.includes(e.id));
        const nearest = classMatched[0] || upcoming[0] || null;
        const nearestDays = nearest ? nearest._days : Infinity;

        if (calGrid) {
          clear(calGrid);
          for (const e of enriched) {
            const days = e._days;
            const isTarget = nearest && e.id === nearest.id;
            const typeMap = {
              Board: isHi ? 'बोर्ड' : 'Board',
              Competitive: isHi ? 'प्रतियोगी' : 'Competitive',
              School: isHi ? 'प्रवेश परीक्षा' : 'School',
            };
            const badgeText = isTarget
              ? `${typeMap[e.type] || e.type || (isHi ? 'परीक्षा' : 'Exam')} · ${isHi ? 'लक्ष्य' : 'Target'}`
              : (typeMap[e.type] || e.type || (isHi ? 'परीक्षा' : 'Exam'));
            calGrid.appendChild(el('div', { class: 'card subject-card exam-card' },
              el('span', { class: isTarget ? 'badge is-ok' : 'badge', text: badgeText }),
              el('h3', { text: isHi ? (e.titleHi || e.title) : e.title }),
              el('p', { class: 'muted', text: `${formatDateMedium(e.date, lang)} · ${e.subject || ''}` }),
              el('div', { class: 'muted', style: 'font-size:12.5px;', text: days > 0 ? `${days} ${isHi ? 'दिन शेष' : 'days left'}` : (days === 0 ? (isHi ? 'आज!' : 'Today!') : (isHi ? 'संपन्न' : 'Passed')) })
            ));
          }
        }

        if (nearest) {
          if (countdownDays) countdownDays.textContent = String(nearestDays);
          if (countdownTarget) countdownTarget.textContent = `${isHi ? (nearest.titleHi || nearest.title) : nearest.title} · ${formatDateMedium(nearest.date, lang)}`;
        } else {
          if (countdownDays) countdownDays.textContent = '—';
          if (countdownTarget) countdownTarget.textContent = isHi ? 'कोई आगामी परीक्षा नहीं।' : 'No upcoming exams.';
        }

        if (syllabusGrid) {
          clear(syllabusGrid);
          const subjects = (syData.syllabus || {}).subjects || [];
          if (subjects.length === 0) {
            syllabusGrid.appendChild(el('div', { class: 'card empty-state', text: isHi ? 'चयनित कक्षा के लिए कोई विषय नहीं मिला।' : 'No subjects found for this class.' }));
          } else {
            for (const s of subjects) {
              const total = s.chapters ? s.chapters.length : (s.totalChapters || 0);
              const covered = s.chapters ? s.chapters.filter((c) => (c.coveragePct || 0) > 0).length : (s.completedChapters || 0);
              const pct = total > 0 ? Math.round((covered / total) * 100) : 0;
              const fill = el('div', { class: 'progress-fill' + (pct < 40 ? ' is-warn' : '') });
              fill.style.width = `${pct}%`;
              syllabusGrid.appendChild(el('div', { class: 'card stack', style: 'padding:12px 16px;' },
                el('div', { style: 'display:flex; justify-content:space-between; align-items:baseline; gap:8px;' },
                  el('strong', { text: isHi ? (s.subjectHindi || s.subjectEnglish) : s.subjectEnglish }),
                  el('span', { class: 'badge', style: 'font-size:11px;', text: `${pct}% ${isHi ? 'पूर्ण' : 'covered'}` })
                ),
                el('div', { class: 'progress-track' }, fill),
                el('div', { class: 'progress-label muted', style: 'font-size:12px;', text: `${covered} / ${total} ${isHi ? 'अध्याय' : 'chapters'} · ${formatClassLabel(s.classId || activeCls, lang)}` })
              ));
            }
          }
        }

        if (blueprintGrid && bpData && bpData.patterns) {
          clear(blueprintGrid);
          const p100 = bpData.patterns['100M'];
          const p70 = bpData.patterns['70M'];
          for (const [label, bp] of [
            [isHi ? 'BSEB 100 अंक पैटर्न (गणित, हिंदी, अंग्रेज़ी, उर्दू)' : 'BSEB 100-Mark Pattern (Maths, Languages)', p100],
            [isHi ? 'BSEB 70 अंक पैटर्न (भौतिकी, रसायन, जीव विज्ञान)' : 'BSEB 70-Mark Pattern (Physics, Chemistry, Biology)', p70],
          ]) {
            if (!bp) continue;
            blueprintGrid.appendChild(el('div', { class: 'card stack' },
              el('span', { class: 'badge', text: isHi ? `${bp.totalMarks} अंक · ${bp.durationMin} मिनट` : `${bp.totalMarks} Marks · ${bp.durationMin} min` }),
              el('h3', { text: label }),
              el('p', {
                class: 'muted',
                text: isHi
                  ? `MCQ: ${bp.mcqTotal} में से ${bp.mcqCap} हल करें (प्रत्येक 1 अंक)`
                  : `MCQ: Attempt ${bp.mcqCap} of ${bp.mcqTotal} (1M each)`,
              }),
              el('p', {
                class: 'muted',
                text: isHi
                  ? `लघु (2 अंक): ${bp.shortTotal} में से ${bp.shortCap} · दीर्घ (5 अंक): ${bp.longTotal} में से ${bp.longCap}`
                  : `Short (2M): Attempt ${bp.shortCap} of ${bp.shortTotal} · Long (5M): Attempt ${bp.longCap} of ${bp.longTotal}`,
              })
            ));
          }
        }

        setStatus('syllabusStatus', isHi ? 'कैलेंडर और पाठ्यक्रम लोड हुआ।' : 'Calendar and syllabus loaded.', 'ok');
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        setStatus('syllabusStatus', err.message, 'error');
      }
    }

    if (classFilter && !classFilter.dataset.bound) {
      classFilter.dataset.bound = '1';
      classFilter.addEventListener('change', load);
    }
    window.addEventListener('abhyas:lang', load);
    load();
  }

  // ---------------- Public Topper Leaderboard ----------------
  function initLeaderboard() {
    const { api, el, clear, setStatus } = ctx();
    const body = document.getElementById('leaderboardBody');
    const empty = document.getElementById('leaderboardEmpty');
    const classSel = document.getElementById('leaderboardClass');
    const subjSel = document.getElementById('leaderboardSubject');
    if (!body) return;

    function applyLeaderboardStaticI18n(lang) {
      const isHi = lang === 'hi';
      const sub = document.getElementById('leaderboardSubtitle');
      if (sub) {
        sub.textContent = isHi
          ? 'स्कोर किए गए CBT प्रयासों की सार्वजनिक रैंकिंग। कोई व्यक्तिगत डेटा प्रदर्शित नहीं होता।'
          : 'Public aggregate rankings from scored CBT attempts. No personal data is displayed.';
      }
      const clsLbl = document.getElementById('leaderboardClassLbl');
      if (clsLbl) clsLbl.textContent = isHi ? 'कक्षा / ट्रैक' : 'Class / Track';
      const subjLbl = document.getElementById('leaderboardSubjectLbl');
      if (subjLbl) subjLbl.textContent = isHi ? 'विषय' : 'Subject';
      if (classSel && classSel.options[0] && classSel.options[0].value === '') {
        classSel.options[0].textContent = isHi ? 'सभी कक्षाएँ' : 'All Classes';
      }
      const headers = {
        colHandle: isHi ? 'हैंडल' : 'Handle',
        colClass: isHi ? 'कक्षा' : 'Class',
        colBestScore: isHi ? 'सर्वश्रेष्ठ स्कोर' : 'Best Score',
        colTests: isHi ? 'टेस्ट' : 'Tests',
        colAvgAcc: isHi ? 'औसत सटीकता' : 'Avg Accuracy',
        colLastTest: isHi ? 'अंतिम टेस्ट' : 'Last Test',
      };
      document.querySelectorAll('[data-lb-i18n]').forEach((th) => {
        const k = th.getAttribute('data-lb-i18n');
        if (k && headers[k]) th.textContent = headers[k];
      });
      if (empty) {
        empty.textContent = isHi
          ? 'अभी कोई सबमिट किया गया प्रयास नहीं है। लीडरबोर्ड में आने के लिए CBT टेस्ट दें।'
          : 'No submitted attempts yet. Take a CBT test to appear on the leaderboard.';
      }
    }

    async function refreshSubjects() {
      if (!subjSel) return;
      const lang = ctx().getLang ? ctx().getLang() : 'en';
      const isHi = lang === 'hi';
      const prev = subjSel.value;
      const clsVal = classSel?.value || '';
      try {
        const res = await api(`/api/subjects${clsVal ? `?class=${encodeURIComponent(clsVal)}&compact=1` : '?compact=1'}`);
        const list = Array.isArray(res?.subjects) ? res.subjects : [];
        clear(subjSel);
        subjSel.appendChild(el('option', { value: '', text: isHi ? 'सभी विषय' : 'All Subjects' }));
        for (const s of list) {
          subjSel.appendChild(el('option', { value: s.i, text: formatNeetJeeSubjectName(s, clsVal, lang) }));
        }
        if (prev && Array.from(subjSel.options).some((o) => o.value === prev)) {
          subjSel.value = prev;
        }
      } catch {
        clear(subjSel);
        subjSel.appendChild(el('option', { value: '', text: isHi ? 'सभी विषय' : 'All Subjects' }));
      }
    }

    async function load() {
      const lang = ctx().getLang ? ctx().getLang() : 'en';
      const isHi = lang === 'hi';
      applyLeaderboardStaticI18n(lang);
      try {
        const qs = new URLSearchParams();
        if (classSel?.value) qs.set('class', classSel.value);
        if (subjSel?.value) qs.set('subject', subjSel.value);
        const qStr = qs.toString();
        const data = await api(`/api/leaderboard${qStr ? `?${qStr}` : ''}`);
        const rows = data.leaderboard || [];
        clear(body);
        if (rows.length === 0) {
          if (empty) empty.hidden = false;
          setStatus('leaderboardStatus', isHi ? 'अभी कोई प्रयास दर्ज नहीं है।' : 'No attempts recorded yet.');
          return;
        }
        if (empty) empty.hidden = true;
        for (const r of rows) {
          const dt = r.lastTest ? formatDateMedium(r.lastTest, lang) : '—';
          const handleCell = el('td', {}, el('strong', { text: r.handle }));
          if (r.isSelf) {
            handleCell.appendChild(el('span', {
              class: 'badge is-ok',
              style: 'margin-left:6px;',
              text: isHi ? 'आप' : 'You',
            }));
          }
          body.appendChild(el('tr', { class: r.isSelf ? 'is-self-row' : null },
            el('td', { class: 'num', text: String(r.rank) }),
            handleCell,
            el('td', { text: formatClassLabel(r.classId || '', lang) }),
            el('td', { class: 'num', text: Number(r.bestScore || 0).toFixed(2) }),
            el('td', { class: 'num', text: String(r.testsTaken) }),
            el('td', { class: 'num', text: `${Number(r.avgAccuracyPct || 0).toFixed(1)}%` }),
            el('td', { text: dt })
          ));
        }
        setStatus('leaderboardStatus', isHi ? `${rows.length} रैंक किए गए छात्र।` : `${rows.length} ranked ${rows.length === 1 ? 'student' : 'students'}.`, 'ok');
      } catch (err) {
        setStatus('leaderboardStatus', err.message, 'error');
      }
    }
    classSel?.addEventListener('change', async () => { await refreshSubjects(); load(); });
    subjSel?.addEventListener('change', load);
    window.addEventListener('abhyas:auth', load);
    window.addEventListener('abhyas:lang', async () => { await refreshSubjects(); load(); });
    refreshSubjects().then(load);
  }

  // ---------------- Community Chat (CSP-safe external module) ----------------
  function initCommunity() {
    const { el, clear, toast } = ctx();
    const T = (en, hi) => {
      const lang = (typeof ctx().getLang === 'function' ? ctx().getLang() : '') || (document.documentElement.lang === 'hi' ? 'hi' : 'en');
      return lang === 'hi' ? hi : en;
    };
    const statusEl = document.getElementById('communityStatus');
    const groupListEl = document.getElementById('groupList');
    const createForm = document.getElementById('createGroupForm');
    const selectedGroupInput = document.getElementById('selectedGroupId');
    const chatEmptyEl = document.getElementById('chatEmpty');
    const chatHeaderEl = document.getElementById('chatHeader');
    const chatMessagesEl = document.getElementById('chatMessages');
    const chatInputAreaEl = document.getElementById('chatInputArea');
    const msgContentEl = document.getElementById('msgContent');
    const replyBannerEl = document.getElementById('replyBanner');
    const replyBannerTextEl = document.getElementById('replyBannerText');
    const imagePreviewEl = document.getElementById('imagePreview');
    const imgPreviewEl = document.getElementById('imgPreview');
    const fileAttachEl = document.getElementById('fileAttach');
    const lockGroupBtn = document.getElementById('btnToggleLockGroup');
    if (!groupListEl || !selectedGroupInput) return;

    let activeGroupId = parseInt(selectedGroupInput.value, 10) || 0;
    let activeGroup = null;
    let isStaff = false;
    let replyToMessageId = null;
    let uploadedImageUrl = '';
    let pollTimer = null;
    const expandedReplies = new Set();

    function setCommStatus(msg, isError = false) {
      if (!statusEl) return;
      statusEl.textContent = msg || '';
      statusEl.className = isError ? 'status is-error' : 'muted';
    }

    function safeImageSrc(url) {
      if (!url || typeof url !== 'string') return '';
      const trimmed = url.trim();
      if (trimmed.includes('..') || trimmed.startsWith('//') || trimmed.includes('\\')) return '';
      if (trimmed.startsWith('/uploads/') || trimmed.startsWith('https://')) return trimmed;
      return '';
    }

    async function checkStaffRole() {
      try {
        const data = typeof ctx === 'function' && ctx().api
          ? await ctx().api('/api/auth/me')
          : await fetch('/api/auth/me', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null));
        isStaff = Boolean(data && data.ok && Array.isArray(data.capabilities) && data.capabilities.length > 0);
      } catch {
        isStaff = false;
      }
      if (activeGroup) updateChatHeader(activeGroup);
    }

    function formatTime(isoStr) {
      if (!isoStr) return '';
      const normalized = isoStr.includes('T') ? isoStr : isoStr.replace(' ', 'T') + 'Z';
      const ms = new Date(normalized).getTime();
      if (Number.isNaN(ms)) return isoStr;
      const diff = Math.max(0, Date.now() - ms);
      const min = Math.floor(diff / 60000);
      const hour = Math.floor(diff / 3600000);
      const day = Math.floor(diff / 86400000);
      if (day > 0) return T(`${day} day${day === 1 ? '' : 's'} ago`, `${day} दिन पहले`);
      if (hour > 0) return T(`${hour} hour${hour === 1 ? '' : 's'} ago`, `${hour} घंटे पहले`);
      if (min > 0) return T(`${min} min ago`, `${min} मिनट पहले`);
      return T('just now', 'अभी');
    }

    function csrfHeaders(extra = {}) {
      const liveToken = typeof ctx === 'function' && typeof ctx().getCsrfToken === 'function'
        ? ctx().getCsrfToken()
        : '';
      const meta = document.querySelector('meta[name="csrf-token"]');
      const token = liveToken || (meta ? meta.getAttribute('content') : '');
      return token ? { ...extra, 'X-CSRF-Token': token } : extra;
    }

    function updateChatHeader(g) {
      activeGroup = g;
      const nameEl = document.getElementById('chatGroupName');
      const infoEl = document.getElementById('chatGroupInfo');
      if (nameEl) nameEl.textContent = g.name + (g.isLocked ? T(' (Locked)', ' (लॉक्ड)') : '');
      if (infoEl) infoEl.textContent = `${T('Class', 'कक्षा')}: ${g.classId} • ${T('Subject', 'विषय')}: ${g.subjectId} • ${T('Tier', 'स्तर')}: ${g.tier}`;
      if (lockGroupBtn) {
        lockGroupBtn.hidden = !isStaff;
        lockGroupBtn.textContent = g.isLocked ? T('Unlock', 'अनलॉक') : T('Lock', 'लॉक');
      }
      if (chatEmptyEl) chatEmptyEl.hidden = true;
      if (chatHeaderEl) chatHeaderEl.hidden = false;
      if (chatMessagesEl) chatMessagesEl.hidden = false;
      if (chatInputAreaEl) chatInputAreaEl.hidden = Boolean(g.isLocked && !isStaff);
    }

    function setReply(msgId, previewText) {
      replyToMessageId = msgId;
      if (replyBannerTextEl) replyBannerTextEl.textContent = T(`Replying to #${msgId}: ${(previewText || 'image').slice(0, 60)}`, `#${msgId} का उत्तर: ${(previewText || 'छवि').slice(0, 60)}`);
      if (replyBannerEl) replyBannerEl.hidden = false;
      msgContentEl?.focus();
    }

    function clearReply() {
      replyToMessageId = null;
      if (replyBannerEl) replyBannerEl.hidden = true;
    }

    function clearImage() {
      uploadedImageUrl = '';
      imgPreviewEl?.removeAttribute('src');
      if (imagePreviewEl) imagePreviewEl.hidden = true;
      if (fileAttachEl) fileAttachEl.value = '';
    }

    async function loadGroups() {
      try {
        const res = await fetch('/api/v1/community/groups', { credentials: 'same-origin' });
        const data = await res.json();
        clear(groupListEl);
        if (!data.ok) {
          groupListEl.appendChild(el('p', { class: 'muted', text: data.error || T('Could not load groups.', 'समूह लोड नहीं हो सके।') }));
          return;
        }
        const groups = Array.isArray(data.groups) ? data.groups : [];
        if (groups.length === 0) {
          groupListEl.appendChild(el('p', { class: 'muted', text: T('No groups yet. Create one above.', 'अभी कोई समूह नहीं है। ऊपर से नया समूह बनाएँ।') }));
          return;
        }
        groups.forEach((g) => {
          const item = el('div', {
            class: `group-item${g.id === activeGroupId ? ' selected' : ''}`,
            'data-group-id': String(g.id),
            role: 'button',
            tabindex: '0',
          },
            el('div', { class: 'group-class', text: `${g.classId} · ${g.subjectId} · ${g.tier}${g.isLocked ? T(' · Locked', ' · लॉक्ड') : ''}` }),
            el('div', { class: 'group-name', text: g.name }),
            el('div', { class: 'group-count', text: `${Number(g.messageCount || 0)} ${T('messages', 'संदेश')}` })
          );
          item.addEventListener('click', () => selectGroup(g));
          item.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              selectGroup(g);
            }
          });
          groupListEl.appendChild(item);
          if (g.id === activeGroupId) updateChatHeader(g);
        });
      } catch {
        clear(groupListEl);
        groupListEl.appendChild(el('p', { class: 'muted', text: T('Network error loading groups.', 'समूह लोड करने में नेटवर्क त्रुटि।') }));
      }
    }

    function selectGroup(g) {
      activeGroupId = g.id;
      selectedGroupInput.value = String(g.id);
      clearReply();
      clearImage();
      document.querySelectorAll('.group-item').forEach((node) => {
        node.classList.toggle('selected', Number(node.dataset.groupId) === g.id);
      });
      updateChatHeader(g);
      fetchMessages(g.id, true);
    }

    async function fetchReplies(groupId, parentId, containerEl) {
      try {
        const res = await fetch(`/api/v1/community/messages?group=${groupId}&parent=${parentId}&limit=100`, {
          credentials: 'same-origin',
        });
        const data = await res.json();
        if (!data.ok) return;
        clear(containerEl);
        (data.messages || []).forEach((r) => {
          const imgSrc = safeImageSrc(r.imageUrl);
          const meta = el('div', { class: 'msg-meta' },
            el('span', { class: 'msg-time', text: formatTime(r.createdAt) }),
            el('button', { type: 'button', class: 'msg-action', text: T('Report', 'रिपोर्ट'), onclick: () => reportMessage(r.id) }),
            isStaff ? el('button', { type: 'button', class: 'msg-action msg-action-danger', text: T('Delete', 'हटाएँ'), onclick: () => deleteMessage(r.id) }) : null
          );
          containerEl.appendChild(el('div', { class: 'message-item reply-item' },
            r.content ? el('p', { class: 'msg-text', text: r.content }) : null,
            imgSrc ? el('img', { src: imgSrc, class: 'msg-image', alt: T('Reply image', 'उत्तर की छवि'), loading: 'lazy' }) : null,
            meta
          ));
        });
      } catch { /* ignore transient poll failures */ }
    }

    async function fetchMessages(groupId, forceScrollBottom = false) {
      if (!groupId || !chatMessagesEl) return;
      const nearBottom = forceScrollBottom ||
        (chatMessagesEl.scrollHeight - chatMessagesEl.scrollTop - chatMessagesEl.clientHeight) < 80;
      try {
        const res = await fetch(`/api/v1/community/messages?group=${groupId}&limit=50`, {
          credentials: 'same-origin',
        });
        const data = await res.json();
        if (!data.ok) {
          setCommStatus(data.error || T('Failed to fetch messages.', 'संदेश लोड नहीं हो सके।'), true);
          return;
        }
        const messages = Array.isArray(data.messages) ? data.messages : [];
        clear(chatMessagesEl);
        if (messages.length === 0) {
          chatMessagesEl.appendChild(el('p', { class: 'muted', style: 'padding:12px;', text: T('No messages yet. Say hello anonymously!', 'अभी कोई संदेश नहीं है। अपना पहला सवाल लिखें!') }));
          return;
        }
        for (const msg of messages) {
          const imgSrc = safeImageSrc(msg.imageUrl);
          const replyCount = Number(msg.replyCount || 0);
          const repliesWrap = el('div', { class: 'replies-wrap', id: `replies-${msg.id}`, hidden: !expandedReplies.has(msg.id) });
          let toggleBtn = null;
          if (replyCount > 0) {
            toggleBtn = el('button', {
              type: 'button',
              class: 'msg-action',
              text: `${expandedReplies.has(msg.id) ? T('Hide', 'छुपाएँ') : T('View', 'देखें')} ${T('replies', 'उत्तर')} (${replyCount})`,
            });
            toggleBtn.addEventListener('click', () => {
              if (expandedReplies.has(msg.id)) {
                expandedReplies.delete(msg.id);
                repliesWrap.hidden = true;
                toggleBtn.textContent = `${T('View', 'देखें')} ${T('replies', 'उत्तर')} (${replyCount})`;
              } else {
                expandedReplies.add(msg.id);
                repliesWrap.hidden = false;
                toggleBtn.textContent = `${T('Hide', 'छुपाएँ')} ${T('replies', 'उत्तर')} (${replyCount})`;
                fetchReplies(groupId, msg.id, repliesWrap);
              }
            });
          }
          const msgDiv = el('div', { class: 'message-item' },
            msg.content ? el('p', { class: 'msg-text', text: msg.content }) : null,
            imgSrc ? el('img', { src: imgSrc, class: 'msg-image', alt: T('Chat image', 'चैट छवि'), loading: 'lazy' }) : null,
            el('div', { class: 'msg-meta' },
              el('span', { class: 'msg-time', text: formatTime(msg.createdAt) }),
              el('button', { type: 'button', class: 'msg-action', text: T('Reply', 'उत्तर दें'), onclick: () => setReply(msg.id, msg.content) }),
              toggleBtn,
              el('button', { type: 'button', class: 'msg-action', text: T('Report', 'रिपोर्ट'), onclick: () => reportMessage(msg.id) }),
              isStaff ? el('button', { type: 'button', class: 'msg-action msg-action-danger', text: T('Delete', 'हटाएँ'), onclick: () => deleteMessage(msg.id) }) : null
            ),
            repliesWrap
          );
          if (expandedReplies.has(msg.id)) {
            fetchReplies(groupId, msg.id, repliesWrap);
          }
          chatMessagesEl.appendChild(msgDiv);
        }
        if (nearBottom) {
          chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
        }
      } catch {
        setCommStatus(T('Network error fetching messages.', 'संदेश लाने में नेटवर्क त्रुटि।'), true);
      }
    }

    async function reportMessage(messageId) {
      try {
        const res = await fetch(`/api/v1/community/messages/${messageId}/report`, {
          method: 'POST',
          credentials: 'same-origin',
          headers: csrfHeaders(),
        });
        const data = await res.json();
        setCommStatus(data.ok ? T('Message reported for review.', 'संदेश समीक्षा के लिए रिपोर्ट किया गया।') : (data.error || T('Could not report message.', 'संदेश रिपोर्ट नहीं हो सका।')), !data.ok);
      } catch {
        setCommStatus(T('Network error reporting message.', 'रिपोर्ट करने में नेटवर्क त्रुटि।'), true);
      }
    }

    async function deleteMessage(messageId) {
      if (!isStaff || !window.confirm(T('Delete this message?', 'क्या यह संदेश हटाएँ?'))) return;
      try {
        const res = await fetch(`/api/v1/community/messages/${messageId}`, {
          method: 'DELETE',
          credentials: 'same-origin',
          headers: csrfHeaders(),
        });
        const data = await res.json();
        if (!data.ok) {
          setCommStatus(data.error || T('Could not delete message.', 'संदेश हटाया नहीं जा सका।'), true);
          return;
        }
        setCommStatus(T('Message deleted.', 'संदेश हटाया गया।'));
        await fetchMessages(activeGroupId, false);
        loadGroups();
      } catch {
        setCommStatus(T('Network error deleting message.', 'संदेश हटाने में नेटवर्क त्रुटि।'), true);
      }
    }

    async function toggleLockGroup() {
      if (!isStaff || !activeGroup) return;
      const nextLocked = !activeGroup.isLocked;
      try {
        const res = await fetch(`/api/v1/community/groups/${activeGroup.id}`, {
          method: 'PATCH',
          credentials: 'same-origin',
          headers: csrfHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ isLocked: nextLocked }),
        });
        const data = await res.json();
        if (!data.ok) {
          setCommStatus(data.error || T('Could not update group lock state.', 'समूह की स्थिति नहीं बदल सकी।'), true);
          return;
        }
        activeGroup.isLocked = nextLocked;
        updateChatHeader(activeGroup);
        setCommStatus(nextLocked ? T('Group locked.', 'समूह लॉक किया गया।') : T('Group unlocked.', 'समूह अनलॉक किया गया।'));
        loadGroups();
      } catch {
        setCommStatus(T('Network error updating group.', 'समूह अपडेट करने में नेटवर्क त्रुटि।'), true);
      }
    }

    async function sendMessage() {
      if (!activeGroupId) {
        setCommStatus(T('Select a group first.', 'पहले एक समूह चुनें।'), true);
        return;
      }
      const content = (msgContentEl?.value || '').trim();
      if (!content && !uploadedImageUrl) return;
      const payload = { groupId: activeGroupId, content };
      if (replyToMessageId) payload.parentMessageId = replyToMessageId;
      if (uploadedImageUrl) payload.imageUrl = uploadedImageUrl;

      try {
        const endpoint = replyToMessageId
          ? `/api/v1/community/messages/${replyToMessageId}/reply`
          : '/api/v1/community/messages';
        const res = await fetch(endpoint, {
          method: 'POST',
          credentials: 'same-origin',
          headers: csrfHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!data.ok) {
          setCommStatus(data.error || T('Failed to send message.', 'संदेश भेजना विफल।'), true);
          return;
        }
        const repliedTo = replyToMessageId;
        if (msgContentEl) msgContentEl.value = '';
        clearReply();
        clearImage();
        setCommStatus('');
        if (repliedTo) expandedReplies.add(repliedTo);
        await fetchMessages(activeGroupId, true);
        loadGroups();
      } catch {
        setCommStatus(T('Network error sending message.', 'संदेश भेजने में नेटवर्क त्रुटि।'), true);
      }
    }

    document.getElementById('btnToggleCreateGroup')?.addEventListener('click', () => {
      if (createForm) createForm.hidden = !createForm.hidden;
    });

    createForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        name: (document.getElementById('newGroupName')?.value || '').trim(),
        classId: document.getElementById('newGroupClass')?.value || 'class12',
        subjectId: (document.getElementById('newGroupSubject')?.value || '').trim() || 'physics',
        tier: document.getElementById('newGroupTier')?.value || 'board',
      };
      try {
        const res = await fetch('/api/v1/community/groups', {
          method: 'POST',
          credentials: 'same-origin',
          headers: csrfHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!data.ok) {
          setCommStatus(data.error || T('Could not create group (sign in required).', 'समूह नहीं बन सका (लॉगिन आवश्यक)।'), true);
          return;
        }
        const nameInput = document.getElementById('newGroupName');
        if (nameInput) nameInput.value = '';
        createForm.hidden = true;
        setCommStatus(T('Group created.', 'समूह बन गया।'));
        toast(T('Group created.', 'समूह बन गया।'), 'ok');
        await loadGroups();
        if (data.group) selectGroup(data.group);
      } catch {
        setCommStatus(T('Network error creating group.', 'समूह बनाने में नेटवर्क त्रुटि।'), true);
      }
    });

    document.getElementById('btnSend')?.addEventListener('click', sendMessage);
    document.getElementById('btnCancelReply')?.addEventListener('click', clearReply);
    document.getElementById('btnClearImage')?.addEventListener('click', clearImage);
    document.getElementById('btnAttach')?.addEventListener('click', () => fileAttachEl?.click());
    lockGroupBtn?.addEventListener('click', toggleLockGroup);
    msgContentEl?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    });

    fileAttachEl?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const formData = new FormData();
      formData.append('file', file);
      setCommStatus(T('Uploading image…', 'छवि अपलोड हो रही है…'));
      try {
        const res = await fetch('/api/v1/uploads', {
          method: 'POST',
          credentials: 'same-origin',
          headers: csrfHeaders(),
          body: formData,
        });
        const data = await res.json();
        if (!data.ok || !data.url) {
          clearImage();
          setCommStatus(data.error || T('Upload failed.', 'अपलोड विफल रहा।'), true);
          return;
        }
        uploadedImageUrl = data.url;
        if (imgPreviewEl) imgPreviewEl.src = data.url;
        if (imagePreviewEl) imagePreviewEl.hidden = false;
        setCommStatus(T('Image ready to send.', 'छवि भेजने के लिए तैयार है।'));
      } catch {
        clearImage();
        setCommStatus(T('Network error uploading image.', 'छवि अपलोड करने में नेटवर्क त्रुटि।'), true);
      }
    });

    window.addEventListener('abhyas:lang', () => {
      if (activeGroup) updateChatHeader(activeGroup);
      loadGroups();
      if (activeGroupId > 0) fetchMessages(activeGroupId, false);
    });

    window.communityPageLoaded = async () => {
      await checkStaffRole();
      loadGroups();
      if (activeGroupId > 0) fetchMessages(activeGroupId, false);
    };
    window.addEventListener('abhyas:auth', () => {
      checkStaffRole();
    });

    checkStaffRole().finally(() => {
      loadGroups();
      if (activeGroupId > 0) fetchMessages(activeGroupId, true);
    });

    pollTimer = setInterval(() => {
      if (activeGroupId > 0) fetchMessages(activeGroupId, false);
    }, 10000);
    window.addEventListener('beforeunload', () => {
      if (pollTimer) clearInterval(pollTimer);
    });
  }

  function bootFeatures() {
    if (window.AbhyasApp) {
      window.AbhyasApp.initSyllabus = initSyllabus;
      window.AbhyasApp.initLeaderboard = initLeaderboard;
    }
    const page = document.body.dataset.page;
    if (page === 'flashcards') initFlashcards();
    else if (page === 'revision') { initRevision(); initRevisionStudio(); }
    else if (page === 'analytics') initAnalytics();
    else if (page === 'feeds') initFeeds();
    else if (page === 'syllabus') initSyllabus();
    else if (page === 'leaderboard') initLeaderboard();
    else if (page === 'community') initCommunity();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootFeatures);
  } else {
    bootFeatures();
  }
})();
