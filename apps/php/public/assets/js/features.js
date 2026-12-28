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
    const u = ctx().getUser ? ctx().getUser() : null;
    if (u && u.student_class && CLASS_LABELS_I18N[u.student_class]) return u.student_class;
    try {
      const p = JSON.parse(localStorage.getItem('abhyas_php_profile') || 'null');
      if (p && p.studentClass && CLASS_LABELS_I18N[p.studentClass]) return p.studentClass;
    } catch (_e) { /* ignore */ }
    return 'class12';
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
            const label = lang === 'hi' ? `${s.h || s.e} (${s.e || s.i})` : `${s.e || s.h}`;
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
        const qs = new URLSearchParams({
          class: cls.value,
          subject: subj.value,
          chapterId: String(Number(chInput.value || 1)),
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

    function renderGuestPrompt(container, msgEn, msgHi, includeCbt = false) {
      if (!container) return;
      const isHi = getLang() === 'hi';
      clear(container);
      const actions = el('div', { class: 'actions', style: 'margin-top:8px;' },
        el('button', {
          type: 'button',
          class: 'btn btn-primary btn-sm',
          text: isHi ? 'लॉग इन करें' : 'Sign In',
          onclick: () => openAuthModal(),
        })
      );
      if (includeCbt) {
        actions.appendChild(el('a', {
          class: 'btn btn-ghost btn-sm',
          href: '/cbt',
          text: isHi ? 'CBT मॉक शुरू करें' : 'Start CBT Mock',
        }));
      }
      container.appendChild(el('div', { class: 'stack' },
        el('p', { class: 'muted', text: isHi ? msgHi : msgEn }),
        actions
      ));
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
      if (prev && Array.from(subjSel.options).some((o) => o.value === prev)) {
        subjSel.value = prev;
      }
      await loadTopicsForSubject();
    }

    async function load() {
      const isHi = getLang() === 'hi';
      syncAuthGate();
      if (!hasToken()) {
        setStatus('revStatus', isHi ? 'अपनी मिस्टेक बुक, बुकमार्क और पिन किए गए टॉपिक सिंक करने के लिए साइन इन करें।' : 'Sign in to view and sync your Mistake Book, bookmarks, and pinned topics.', '');
        renderGuestPrompt(pinnedBox, 'Sign in to view and sync pinned topics.', 'पिन किए गए टॉपिक देखने व सिंक करने के लिए साइन इन करें।');
        renderGuestPrompt(mistakesBox, 'Sign in to load topics where you missed questions in CBT tests.', 'CBT टेस्ट में गलत या छूटे प्रश्नों वाले टॉपिक देखने के लिए साइन इन करें।', true);
        renderGuestPrompt(bookmarksBox, 'Sign in to view your saved chapter bookmarks.', 'अपने सहेजे गए अध्याय बुकमार्क देखने के लिए साइन इन करें।');
        return;
      }
      setStatus('revStatus', isHi ? 'रिवीज़न हब लोड हो रहा है...' : 'Loading revision hub...');
      try {
        const data = await api('/api/revision/mistakes');

        clear(pinnedBox);
        if (!data.pinnedTopics?.length) {
          pinnedBox.appendChild(el('p', { class: 'muted', text: isHi ? 'अभी कोई टॉपिक पिन नहीं किया गया है।' : 'No pinned topics yet.' }));
        } else {
          for (const p of data.pinnedTopics) {
            pinnedBox.appendChild(el('div', { class: 'row-item' },
              el('div', {}, el('strong', { text: p.title }), el('p', { class: 'muted', text: `${p.subject_id} · ${p.topic_id}` })),
              el('button', {
                type: 'button',
                class: 'btn btn-ghost btn-sm',
                text: isHi ? 'हटाएँ' : 'Unpin',
                onclick: async () => {
                  await api('/api/revision/bookmark', { method: 'POST', body: { kind: 'pin', action: 'remove', topicId: p.topic_id } });
                  load();
                },
              })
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
            tbody.appendChild(el('tr', {},
              el('td', { text: m.subject_id }),
              el('td', { text: m.topic_id }),
              el('td', { text: String(m.tier).toUpperCase() }),
              el('td', { text: String(m.wrong_count) }),
              el('td', { text: String(m.skipped_count) }),
              el('td', {}, el('a', { class: 'btn btn-sm', href: `/cbt?subject=${encodeURIComponent(m.subject_id)}`, text: isHi ? 'पुनः अभ्यास' : 'Re-Practice' }))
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
    document.getElementById('revPinSignInBtn')?.addEventListener('click', openAuthModal);
    document.getElementById('revRefreshBtn')?.addEventListener('click', load);
    document.getElementById('quickClassSwitcher')?.addEventListener('change', loadSubjects);
    window.addEventListener('abhyas:auth', load);
    window.addEventListener('abhyas:lang', () => {
      applyRevisionStaticI18n();
      loadSubjects();
      load();
    });

    applyRevisionStaticI18n();
    loadSubjects();
    load();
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
        setStatus('anaStatus', isHi ? 'अपना टेस्ट इतिहास और अध्याय-वार एनालिटिक्स देखने के लिए साइन इन करें।' : 'Sign in to load your test history and chapter-wise analytics.', '');
        renderEmptyCard(chBox, 'Sign in to view your chapter-wise accuracy bars.', 'अपने अध्याय-वार सटीकता बार देखने के लिए साइन इन करें।', { showSignIn: true, showCbt: true });
        renderEmptyCard(weakBox, 'Sign in and complete a CBT mock to identify weak topics automatically.', 'कमज़ोर टॉपिक अपने आप पहचानने के लिए साइन इन करें और CBT मॉक दें।', { showSignIn: true, showCbt: true });
        renderEmptyCard(attBox, 'Sign in to load your submitted quiz history.', 'अपना सबमिट किया गया क्विज़ इतिहास देखने के लिए साइन इन करें।', { showSignIn: true, showCbt: true });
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
          [isHi ? 'हल किए गए प्रश्न' : 'Questions Solved', `${s.totalCorrect ?? 0} / ${s.totalQuestions ?? 0}`],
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
            chBox.appendChild(el('div', { class: 'progress-row' },
              el('div', { class: 'progress-label' },
                el('span', { text: `${c.subjectId} · ${c.chapter}` }),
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
            weakBox.appendChild(el('div', { class: 'row-item' },
              el('div', {}, el('strong', { text: `${w.subjectId} · ${w.topicId}` }), el('p', { class: 'muted', text: `${w.correct}/${w.attempted} ${isHi ? 'सही' : 'correct'} (${w.accuracyPct}%)` })),
              el('a', { class: 'btn btn-sm', href: `/cbt?subject=${encodeURIComponent(w.subjectId)}`, text: isHi ? 'दोहराएँ' : 'Revise' })
            ));
          }
        }

        clear(attBox);
        if (!data.attempts?.length) {
          renderEmptyCard(attBox, 'No completed CBT attempts yet. Launch your first timed mock now.', 'अभी कोई पूर्ण CBT प्रयास नहीं है। अभी अपना पहला मॉक टेस्ट शुरू करें।', { showSignIn: false, showCbt: true });
        } else {
          const tbody = el('tbody');
          for (const a of data.attempts) {
            tbody.appendChild(el('tr', {},
              el('td', { text: `${a.subject_id} (${formatClassLabel(a.class_id, getLang())})` }),
              el('td', { text: String(a.tier).toUpperCase() }),
              el('td', { text: `${a.score} / ${a.max_score}` }),
              el('td', { text: `${a.accuracy_pct}%` }),
              el('td', { text: a.submitted_at ? formatDateMedium(a.submitted_at, getLang()) : '' })
            ));
          }
          attBox.appendChild(el('div', { class: 'table-wrap' },
            el('table', {},
              el('thead', {}, el('tr', {},
                el('th', { text: isHi ? 'विषय' : 'Subject' }),
                el('th', { text: isHi ? 'स्तर' : 'Tier' }),
                el('th', { text: isHi ? 'स्कोर' : 'Score' }),
                el('th', { text: isHi ? 'सटीकता' : 'Accuracy' }),
                el('th', { text: isHi ? 'सबमिट तिथि' : 'Submitted' })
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

    function applyFeedsStaticI18n() {
      const lang = ctx().getLang ? ctx().getLang() : 'en';
      const isHi = lang === 'hi';
      const eyebrow = document.getElementById('feedsEyebrow');
      if (eyebrow) eyebrow.textContent = isHi ? 'सत्यापित अपडेट और पाठ्यपुस्तकें' : 'Verified Updates & Textbooks';
      const tabLabels = {
        notices: isHi ? 'BSEB 2027 सूचनाएँ' : 'BSEB 2027 Notices',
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
        let res = tabCache[tab];
        if (!res) {
          res = await api(`/api/feeds/official?type=${encodeURIComponent(tab)}`, { signal });
          if (signal.aborted) return;
          tabCache[tab] = res;
        }
        const d = res.data;
        let loadedCount = 0;

        if ((tab === 'notices' || tab === 'bseb') && Array.isArray(d)) {
          loadedCount = d.length;
          for (const n of d) {
            const href = safeUrl(n.url || n.pdfUrl);
            box.appendChild(el('div', { class: 'card notice-card stack' },
              el('div', { class: 'actions' },
                el('span', { class: 'badge', text: n.category || (isHi ? 'सूचना' : 'Notice') }),
                el('span', { class: 'muted', text: `${n.issuedDate ? formatDateMedium(n.issuedDate, lang) : ''} · ${n.circularNo || ''}` })
              ),
              el('h3', { text: isHi ? (n.titleHi || n.titleEn || '') : (n.titleEn || n.titleHi || '') }),
              el('p', { class: 'muted', text: isHi ? (n.summaryHi || n.summaryEn || '') : (n.summaryEn || n.summaryHi || '') }),
              href ? el('a', { class: 'btn btn-sm', href, target: '_blank', rel: 'noopener noreferrer', text: isHi ? 'आधिकारिक परिपत्र खोलें' : 'Open Official Circular' }) : null
            ));
          }
          setStatus('feedsStatus', isHi ? `${loadedCount} आधिकारिक सूचनाएँ लोड हुईं` : `Loaded ${loadedCount} official notices`, 'ok');
        } else if ((tab === 'jee' || tab === 'neet') && d) {
          if (d.history) {
            const vals = Object.values(d.history).filter((v) => typeof v === 'string');
            if (vals.length) box.appendChild(el('div', { class: 'card' }, el('p', { class: 'muted', text: vals.join(' · ') })));
          }
          const items = (d.notifications || []).slice(0, 30);
          loadedCount = items.length;
          for (const item of items) {
            const href = safeUrl(item.url);
            box.appendChild(el('div', { class: 'card notice-card row-item' },
              el('div', {}, el('strong', { text: item.title || (isHi ? 'आधिकारिक सूचना' : 'Official Notice') }), el('p', { class: 'muted', text: `${item.year || ''} · ${item.source || ''}` })),
              href ? el('a', { class: 'btn btn-sm btn-primary', href, target: '_blank', rel: 'noopener noreferrer', text: isHi ? 'PDF खोलें' : 'Open PDF' }) : null
            ));
          }
          setStatus('feedsStatus', isHi ? `${loadedCount} आधिकारिक सूचनाएँ लोड हुईं` : `Loaded ${loadedCount} official notices`, 'ok');
        } else if (tab === 'ebooks' && d && d.subjects) {
          const entries = Object.entries(d.subjects);
          loadedCount = entries.length;
          for (const [subjId, info] of entries) {
            const list = el('div', { class: 'stack' });
            const chapters = Array.isArray(info.chapters) ? info.chapters : [];
            const needsSource = info.mappingStatus === 'needs-source' || chapters.length === 0;
            if (needsSource) {
              list.appendChild(el('div', { class: 'row-item' },
                el('div', {},
                  el('span', { class: 'badge', text: isHi ? 'स्रोत प्रतीक्षारत' : 'Pending Source' }),
                  el('p', {
                    class: 'muted',
                    text: info.sourceNote || (isHi
                      ? 'इस पाठ्यपुस्तक के सत्यापित अध्याय-वार आधिकारिक PDF अभी उपलब्ध नहीं हैं।'
                      : 'Official per-chapter PDFs for this textbook are pending source verification.')
                  })
                )
              ));
            } else {
              for (const ch of chapters.slice(0, 16)) {
                const hiUrl = safeUrl(ch.urlHi);
                const enUrl = safeUrl(ch.urlEn);
                list.appendChild(el('div', { class: 'row-item' },
                  el('span', { text: `${isHi ? 'अध्याय' : 'Ch'} ${ch.ch}: ${isHi ? (ch.titleHi || ch.titleEn || '') : (ch.titleEn || ch.titleHi || '')}` }),
                  el('div', { class: 'actions no-print' },
                    hiUrl ? el('a', { class: 'btn btn-sm btn-ghost', href: hiUrl, target: '_blank', rel: 'noopener noreferrer', text: isHi ? 'हिंदी PDF' : 'Hindi PDF' }) : null,
                    enUrl ? el('a', { class: 'btn btn-sm', href: enUrl, target: '_blank', rel: 'noopener noreferrer', text: isHi ? 'अंग्रेज़ी PDF' : 'English PDF' }) : null
                  )
                ));
              }
            }
            box.appendChild(el('div', { class: 'card notice-card stack' },
              el('h3', { text: isHi ? (info.bookTitleHi || info.bookTitleEn || subjId) : (info.bookTitleEn || info.bookTitleHi || subjId) }),
              list
            ));
          }
          setStatus('feedsStatus', isHi ? `${loadedCount} आधिकारिक पाठ्यपुस्तक संग्रह लोड हुए` : `Loaded ${loadedCount} official textbook collections`, 'ok');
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
    if (!body) return;

    function applyLeaderboardStaticI18n(lang) {
      const isHi = lang === 'hi';
      const sub = document.getElementById('leaderboardSubtitle');
      if (sub) {
        sub.textContent = isHi
          ? 'स्कोर किए गए CBT प्रयासों की सार्वजनिक रैंकिंग। कोई व्यक्तिगत डेटा प्रदर्शित नहीं होता।'
          : 'Public aggregate rankings from scored CBT attempts. No personal data is displayed.';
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

    async function load() {
      const lang = ctx().getLang ? ctx().getLang() : 'en';
      const isHi = lang === 'hi';
      applyLeaderboardStaticI18n(lang);
      try {
        const data = await api('/api/leaderboard');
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
          body.appendChild(el('tr', {},
            el('td', { class: 'num', text: String(r.rank) }),
            el('td', {}, el('strong', { text: r.handle })),
            el('td', { text: formatClassLabel(r.classId || '', lang) }),
            el('td', { class: 'num', text: Number(r.bestScore || 0).toFixed(2) }),
            el('td', { class: 'num', text: String(r.testsTaken) }),
            el('td', { class: 'num', text: `${Number(r.avgAccuracyPct || 0).toFixed(1)}%` }),
            el('td', { text: dt })
          ));
        }
        setStatus('leaderboardStatus', `${rows.length} ${isHi ? 'रैंक किए गए छात्र।' : 'ranked students.'}`, 'ok');
      } catch (err) {
        setStatus('leaderboardStatus', err.message, 'error');
      }
    }
    window.addEventListener('abhyas:lang', load);
    load();
  }

  function bootFeatures() {
    if (window.AbhyasApp) {
      window.AbhyasApp.initSyllabus = initSyllabus;
      window.AbhyasApp.initLeaderboard = initLeaderboard;
    }
    const page = document.body.dataset.page;
    if (page === 'flashcards') initFlashcards();
    else if (page === 'revision') initRevision();
    else if (page === 'analytics') initAnalytics();
    else if (page === 'feeds') initFeeds();
    else if (page === 'syllabus') initSyllabus();
    else if (page === 'leaderboard') initLeaderboard();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootFeatures);
  } else {
    bootFeatures();
  }
})();
