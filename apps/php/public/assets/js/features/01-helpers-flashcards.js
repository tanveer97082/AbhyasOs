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
