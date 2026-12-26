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
      } catch { /* keep existing options */ }
      refreshFcChapters();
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
        setStatus('fcStatus', `Loaded ${allCards.length} cards from ${data.chapterTitle}.`, 'ok');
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
    refreshFcSubjects().then(() => loadDeck());
  }

  // ---------------- Revision: Mistake Book, Bookmarks & Pinned Topics ----------------
  function initRevision() {
    const { api, el, clear, setStatus, hasToken, openAuthModal } = ctx();
    const pinnedBox = document.getElementById('revPinnedList');
    const mistakesBox = document.getElementById('revMistakesList');
    const bookmarksBox = document.getElementById('revBookmarksList');

    async function load() {
      if (!hasToken()) {
        setStatus('revStatus', 'Sign in to view and sync your Mistake Book, bookmarks, and pinned topics.', '');
        return;
      }
      setStatus('revStatus', 'Loading revision hub...');
      try {
        const data = await api('/api/revision/mistakes');

        clear(pinnedBox);
        if (!data.pinnedTopics?.length) {
          pinnedBox.appendChild(el('p', { class: 'muted', text: 'No pinned topics yet.' }));
        } else {
          for (const p of data.pinnedTopics) {
            pinnedBox.appendChild(el('div', { class: 'row-item' },
              el('div', {}, el('strong', { text: p.title }), el('p', { class: 'muted', text: `${p.subject_id} · ${p.topic_id}` })),
              el('button', {
                type: 'button',
                class: 'btn btn-ghost btn-sm',
                text: 'Unpin',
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
          mistakesBox.textContent = 'No mistakes recorded yet. Take a CBT mock to populate your Mistake Book.';
        } else {
          const tbody = el('tbody');
          for (const m of data.mistakes) {
            tbody.appendChild(el('tr', {},
              el('td', { text: m.subject_id }),
              el('td', { text: m.topic_id }),
              el('td', { text: String(m.tier).toUpperCase() }),
              el('td', { text: String(m.wrong_count) }),
              el('td', { text: String(m.skipped_count) }),
              el('td', {}, el('a', { class: 'btn btn-sm', href: `/cbt?subject=${encodeURIComponent(m.subject_id)}`, text: 'Re-Practice' }))
            ));
          }
          mistakesBox.appendChild(el('div', { class: 'table-wrap' },
            el('table', {},
              el('thead', {}, el('tr', {}, el('th', { text: 'Subject' }), el('th', { text: 'Topic' }), el('th', { text: 'Tier' }), el('th', { text: 'Wrong' }), el('th', { text: 'Skipped' }), el('th', { text: 'Action' }))),
              tbody
            )
          ));
        }

        clear(bookmarksBox);
        if (!data.bookmarks?.length) {
          bookmarksBox.textContent = 'No saved bookmarks yet. Bookmark chapters from Notes Reader.';
        } else {
          for (const b of data.bookmarks) {
            bookmarksBox.appendChild(el('div', { class: 'row-item' },
              el('div', {}, el('strong', { text: b.title }), el('p', { class: 'muted', text: `${b.class_id} · ${b.subject_id} · Ch ${b.chapter_id}` })),
              el('button', {
                type: 'button',
                class: 'btn btn-ghost btn-sm',
                text: 'Remove',
                onclick: async () => {
                  await api('/api/revision/bookmark', { method: 'POST', body: { kind: 'bookmark', action: 'remove', itemKey: b.item_key } });
                  load();
                },
              })
            ));
          }
        }
        setStatus('revStatus', 'Revision hub synced.', 'ok');
      } catch (err) {
        setStatus('revStatus', err.message, 'error');
      }
    }

    document.getElementById('pinTopicForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!hasToken()) { openAuthModal(); return; }
      const fd = new FormData(e.target);
      try {
        await api('/api/revision/bookmark', {
          method: 'POST',
          body: {
            kind: 'pin',
            action: 'add',
            topicId: String(fd.get('topicId') || '').trim(),
            subjectId: String(fd.get('subjectId') || 'physics'),
            title: String(fd.get('title') || '').trim(),
          },
        });
        e.target.reset();
        load();
      } catch (err) {
        setStatus('revStatus', err.message, 'error');
      }
    });

    document.getElementById('revRefreshBtn')?.addEventListener('click', load);
    window.addEventListener('abhyas:auth', load);
    load();
  }

  // ---------------- Test History & Analytics ----------------
  function initAnalytics() {
    const { api, el, clear, setStatus, hasToken } = ctx();
    const kpis = document.getElementById('anaKpis');
    const chBox = document.getElementById('anaChapters');
    const weakBox = document.getElementById('anaWeakAreas');
    const attBox = document.getElementById('anaAttempts');

    async function load() {
      if (!hasToken()) {
        setStatus('anaStatus', 'Sign in to load your test history and chapter-wise analytics.', '');
        return;
      }
      try {
        const data = await api('/api/analytics/history');
        const s = data.summary || {};
        clear(kpis);
        for (const [label, val] of [
          ['Tests Completed', s.totalTests ?? 0],
          ['Avg Accuracy', `${s.avgAccuracyPct ?? 0}%`],
          ['Questions Solved', `${s.totalCorrect ?? 0} / ${s.totalQuestions ?? 0}`],
          ['Weak Topics', s.weakAreasCount ?? 0],
        ]) {
          kpis.appendChild(el('div', { class: 'card kpi' },
            el('span', { class: 'muted', text: label }),
            el('strong', { text: String(val) })
          ));
        }

        clear(chBox);
        if (!data.chapterBreakdown?.length) {
          chBox.appendChild(el('p', { class: 'muted', text: 'No chapter data yet.' }));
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
          weakBox.appendChild(el('p', { class: 'muted', text: 'No weak areas flagged yet.' }));
        } else {
          for (const w of data.weakAreas) {
            weakBox.appendChild(el('div', { class: 'row-item' },
              el('div', {}, el('strong', { text: `${w.subjectId} · ${w.topicId}` }), el('p', { class: 'muted', text: `${w.correct}/${w.attempted} correct (${w.accuracyPct}%)` })),
              el('a', { class: 'btn btn-sm', href: `/cbt?subject=${encodeURIComponent(w.subjectId)}`, text: 'Revise' })
            ));
          }
        }

        clear(attBox);
        if (!data.attempts?.length) {
          attBox.textContent = 'No completed CBT attempts yet.';
        } else {
          const tbody = el('tbody');
          for (const a of data.attempts) {
            tbody.appendChild(el('tr', {},
              el('td', { text: `${a.subject_id} (${a.class_id})` }),
              el('td', { text: String(a.tier).toUpperCase() }),
              el('td', { text: `${a.score} / ${a.max_score}` }),
              el('td', { text: `${a.accuracy_pct}%` }),
              el('td', { text: a.submitted_at || '' })
            ));
          }
          attBox.appendChild(el('div', { class: 'table-wrap' },
            el('table', {},
              el('thead', {}, el('tr', {}, el('th', { text: 'Subject' }), el('th', { text: 'Tier' }), el('th', { text: 'Score' }), el('th', { text: 'Accuracy' }), el('th', { text: 'Submitted' }))),
              tbody
            )
          ));
        }
        setStatus('anaStatus', 'Analytics updated.', 'ok');
      } catch (err) {
        setStatus('anaStatus', err.message, 'error');
      }
    }

    document.getElementById('anaRefreshBtn')?.addEventListener('click', load);
    window.addEventListener('abhyas:auth', load);
    load();
  }

  // ---------------- Official Feeds & Ebooks ----------------
  function initFeeds() {
    const { api, el, clear, setStatus } = ctx();
    const box = document.getElementById('feedsContent');
    let activeTab = 'notices';
    let feedsAbort = null;
    const tabCache = {};

    async function loadTab(tab) {
      activeTab = tab;
      if (feedsAbort) feedsAbort.abort();
      feedsAbort = new AbortController();
      const { signal } = feedsAbort;

      document.querySelectorAll('[data-feed-tab]').forEach((b) => {
        const active = b.dataset.feedTab === tab;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
        b.setAttribute('tabindex', active ? '0' : '-1');
      });
      clear(box);
      setStatus('feedsStatus', 'Loading official feed...');
      try {
        let res = tabCache[tab];
        if (!res) {
          res = await api(`/api/feeds/official?type=${encodeURIComponent(tab)}`, { signal });
          if (signal.aborted) return;
          tabCache[tab] = res;
        }
        const d = res.data;

        const lang = ctx().getLang ? ctx().getLang() : 'en';
        if ((tab === 'notices' || tab === 'bseb') && Array.isArray(d)) {
          for (const n of d) {
            const href = safeUrl(n.pdfUrl || n.url);
            box.appendChild(el('div', { class: 'card notice-card stack' },
              el('div', { class: 'actions' },
                el('span', { class: 'badge', text: n.category || 'Notice' }),
                el('span', { class: 'muted', text: `${n.issuedDate || ''} · ${n.circularNo || ''}` })
              ),
              el('h3', { text: lang === 'hi' ? (n.titleHi || n.titleEn || '') : (n.titleEn || n.titleHi || '') }),
              el('p', { class: 'muted', text: lang === 'hi' ? (n.summaryHi || n.summaryEn || '') : (n.summaryEn || n.summaryHi || '') }),
              href ? el('a', { class: 'btn btn-sm', href, target: '_blank', rel: 'noopener noreferrer', text: lang === 'hi' ? 'आधिकारिक परिपत्र खोलें' : 'Open Official Circular' }) : null
            ));
          }
        } else if ((tab === 'jee' || tab === 'neet') && d) {
          if (d.history) {
            const vals = Object.values(d.history).filter((v) => typeof v === 'string');
            if (vals.length) box.appendChild(el('div', { class: 'card' }, el('p', { class: 'muted', text: vals.join(' · ') })));
          }
          for (const item of (d.notifications || []).slice(0, 30)) {
            const href = safeUrl(item.url);
            box.appendChild(el('div', { class: 'card notice-card row-item' },
              el('div', {}, el('strong', { text: item.title || 'Official Notice' }), el('p', { class: 'muted', text: `${item.year || ''} · ${item.source || ''}` })),
              href ? el('a', { class: 'btn btn-sm btn-primary', href, target: '_blank', rel: 'noopener noreferrer', text: 'Open PDF' }) : null
            ));
          }
        } else if (tab === 'ebooks' && d && d.subjects) {
          for (const [subjId, info] of Object.entries(d.subjects)) {
            const list = el('div', { class: 'stack' });
            const chapters = Array.isArray(info.chapters) ? info.chapters : [];
            const needsSource = info.mappingStatus === 'needs-source' || chapters.length === 0;
            if (needsSource) {
              list.appendChild(el('div', { class: 'row-item' },
                el('div', {},
                  el('span', { class: 'badge', text: lang === 'hi' ? 'स्रोत प्रतीक्षारत' : 'Pending Source' }),
                  el('p', {
                    class: 'muted',
                    text: info.sourceNote || (lang === 'hi'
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
                  el('span', { text: `Ch ${ch.ch}: ${lang === 'hi' ? (ch.titleHi || ch.titleEn || '') : (ch.titleEn || ch.titleHi || '')}` }),
                  el('div', { class: 'actions no-print' },
                    hiUrl ? el('a', { class: 'btn btn-sm btn-ghost', href: hiUrl, target: '_blank', rel: 'noopener noreferrer', text: 'Hindi PDF' }) : null,
                    enUrl ? el('a', { class: 'btn btn-sm', href: enUrl, target: '_blank', rel: 'noopener noreferrer', text: 'English PDF' }) : null
                  )
                ));
              }
            }
            box.appendChild(el('div', { class: 'card notice-card stack' },
              el('h3', { text: lang === 'hi' ? (info.bookTitleHi || info.bookTitleEn || subjId) : (info.bookTitleEn || info.bookTitleHi || subjId) }),
              list
            ));
          }
        }
        setStatus('feedsStatus', 'Loaded with ETag/gzip caching.', 'ok');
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

    let syllabusAbort = null;
    async function load() {
      if (syllabusAbort) syllabusAbort.abort();
      syllabusAbort = new AbortController();
      const { signal } = syllabusAbort;
      const lang = ctx().getLang ? ctx().getLang() : 'en';
      const isHi = lang === 'hi';
      const clsParam = classFilter && classFilter.value ? `?class=${encodeURIComponent(classFilter.value)}` : '';
      try {
        const [calData, syData, bpData] = await Promise.all([
          api('/api/feeds/exam-calendar', { signal }),
          api(`/api/feeds/syllabus-scope${clsParam}`, { signal }),
          blueprintGrid ? api('/api/feeds/bseb-blueprint', { signal }).catch(() => null) : Promise.resolve(null),
        ]);
        if (signal.aborted) return;

        const exams = (calData.calendar || {}).exams || [];
        const now = new Date();
        let nearest = null;
        let nearestDays = Infinity;

        if (calGrid) {
          clear(calGrid);
          const sorted = [...exams].sort((a, b) => new Date(a.date) - new Date(b.date));
          for (const e of sorted) {
            const days = typeof e.daysFromNow === 'number'
              ? e.daysFromNow
              : Math.ceil((new Date(e.date) - now) / (86400 * 1000));
            if (days >= 0 && days < nearestDays) { nearestDays = days; nearest = e; }
            calGrid.appendChild(el('div', { class: 'card subject-card exam-card' },
              el('span', { class: 'badge', text: e.type || 'Exam' }),
              el('h3', { text: isHi ? (e.titleHi || e.title) : e.title }),
              el('p', { class: 'muted', text: `${e.date} · ${e.subject || ''}` }),
              el('div', { class: 'muted', style: 'font-size:12.5px;', text: days > 0 ? `${days} ${isHi ? 'दिन शेष' : 'days left'}` : (days === 0 ? (isHi ? 'आज!' : 'Today!') : (isHi ? 'संपन्न' : 'Passed')) })
            ));
          }
        }

        if (nearest) {
          if (countdownDays) countdownDays.textContent = String(nearestDays);
          if (countdownTarget) countdownTarget.textContent = `${isHi ? (nearest.titleHi || nearest.title) : nearest.title} · ${nearest.date}`;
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
                el('div', { class: 'progress-label muted', style: 'font-size:12px;', text: `${covered} / ${total} ${isHi ? 'अध्याय' : 'chapters'} · ${s.classId || ''}` })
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
              el('span', { class: 'badge', text: `${bp.totalMarks} Marks · ${bp.durationMin} min` }),
              el('h3', { text: label }),
              el('p', { class: 'muted', text: `MCQ: Attempt ${bp.mcqCap} of ${bp.mcqTotal} (1M each)` }),
              el('p', { class: 'muted', text: `Short (2M): Attempt ${bp.shortCap} of ${bp.shortTotal} · Long (5M): Attempt ${bp.longCap} of ${bp.longTotal}` })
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

    async function load() {
      const lang = ctx().getLang ? ctx().getLang() : 'en';
      const isHi = lang === 'hi';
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
          const dt = r.lastTest ? new Date(r.lastTest).toLocaleDateString(undefined, { dateStyle: 'medium' }) : '—';
          body.appendChild(el('tr', {},
            el('td', { class: 'num', text: String(r.rank) }),
            el('td', {}, el('strong', { text: r.handle })),
            el('td', { class: 'num', text: r.classId || '' }),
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
