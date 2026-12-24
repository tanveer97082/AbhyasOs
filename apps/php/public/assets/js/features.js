(() => {
  'use strict';

  const PROFILE_KEY = 'abhyas_php_profile';
  const CLASS_LABELS = {
    class6: 'Class 6',
    class7: 'Class 7',
    class8: 'Class 8',
    class9: 'Class 9',
    class10: 'Class 10',
    class11: 'Class 11',
    class12: 'Class 12 BSEB',
    class12cbse: 'Class 12 CBSE',
    neet_jee: 'NEET / JEE',
  };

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

  function readProfile() {
    try {
      const parsed = JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null');
      if (parsed && typeof parsed.name === 'string' && typeof parsed.studentClass === 'string') {
        return parsed;
      }
    } catch (_e) { /* ignore */ }
    return null;
  }

  function saveProfile(profile) {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify({
        name: String(profile.name || '').trim().slice(0, 60),
        studentClass: CLASS_LABELS[profile.studentClass] ? profile.studentClass : 'class12',
      }));
    } catch (_e) { /* ignore */ }
  }

  function effectiveApiClass(track) {
    return track === 'neet_jee' ? 'class12' : (track || 'class12');
  }

  function applyClassSelection(track) {
    const apiClass = effectiveApiClass(track);
    const switcher = document.getElementById('quickClassSwitcher');
    if (switcher) switcher.value = CLASS_LABELS[track] ? track : 'class12';

    for (const id of ['dashClassFilter', 'notesClass', 'cbtClass', 'fcClass']) {
      const sel = document.getElementById(id);
      if (!sel) continue;
      if (Array.from(sel.options).some((o) => o.value === apiClass)) {
        sel.value = apiClass;
        sel.dispatchEvent(new Event('change'));
      }
    }
  }

  function initOnboardingAndSwitcher() {
    const switcher = document.getElementById('quickClassSwitcher');
    const wizardModal = document.getElementById('setupWizardModal');
    const wizardForm = document.getElementById('setupWizardForm');
    const welcome = document.getElementById('dashWelcomeName');

    const profile = readProfile();
    if (profile) {
      if (welcome) welcome.textContent = `Welcome, ${profile.name} · ${CLASS_LABELS[profile.studentClass] || ''}`;
      applyClassSelection(profile.studentClass);
    } else if (wizardModal) {
      wizardModal.hidden = false;
    }

    wizardForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(wizardForm);
      const name = String(fd.get('studentName') || '').trim();
      const studentClass = String(fd.get('studentClass') || 'class12');
      if (!name) return;
      saveProfile({ name, studentClass });
      if (wizardModal) wizardModal.hidden = true;
      if (welcome) welcome.textContent = `Welcome, ${name} · ${CLASS_LABELS[studentClass] || ''}`;
      applyClassSelection(studentClass);
    });

    switcher?.addEventListener('change', () => {
      const next = switcher.value;
      const cur = readProfile() || { name: 'Student', studentClass: next };
      saveProfile({ name: cur.name, studentClass: next });
      if (welcome) welcome.textContent = `Welcome, ${cur.name} · ${CLASS_LABELS[next] || ''}`;
      applyClassSelection(next);
    });
  }

  // ---------------- Flashcards & Formula Pocket ----------------
  function initFlashcards() {
    const { api, el, clear, setStatus, hasToken, openAuthModal } = ctx();
    const cls = document.getElementById('fcClass');
    const subj = document.getElementById('fcSubject');
    const chInput = document.getElementById('fcChapterId');
    const typeSel = document.getElementById('fcTypeFilter');
    const stage = document.getElementById('fcStage');
    const cardEl = document.getElementById('fcCard');
    const pocket = document.getElementById('fcPocket');
    const badge = document.getElementById('fcMasteryBadge');

    let allCards = [];
    let deck = [];
    let idx = 0;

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
      setStatus('fcStatus', 'Loading flashcards...');
      try {
        const qs = new URLSearchParams({
          class: cls.value,
          subject: subj.value,
          chapterId: String(Number(chInput.value || 1)),
        });
        const data = await api(`/api/revision/flashcards?${qs.toString()}`);
        allCards = data.cards || [];
        updateBadge();
        applyTypeFilter();
        renderPocket();
        setStatus('fcStatus', `Loaded ${allCards.length} cards from ${data.chapterTitle}.`, 'ok');
      } catch (err) {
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

    window.addEventListener('abhyas:lang', () => { renderCard(); renderPocket(); });
    loadDeck();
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

    async function loadTab(tab) {
      activeTab = tab;
      document.querySelectorAll('[data-feed-tab]').forEach((b) => b.classList.toggle('is-active', b.dataset.feedTab === tab));
      clear(box);
      setStatus('feedsStatus', 'Loading official feed...');
      try {
        const res = await api(`/api/feeds/official?type=${encodeURIComponent(tab)}`);
        const d = res.data;

        const lang = ctx().getLang ? ctx().getLang() : 'en';
        if (tab === 'notices' && Array.isArray(d)) {
          for (const n of d) {
            const href = safeUrl(n.pdfUrl || n.url);
            box.appendChild(el('div', { class: 'card stack' },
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
            box.appendChild(el('div', { class: 'card row-item' },
              el('div', {}, el('strong', { text: item.title || 'Official Notice' }), el('p', { class: 'muted', text: `${item.year || ''} · ${item.source || ''}` })),
              href ? el('a', { class: 'btn btn-sm btn-primary', href, target: '_blank', rel: 'noopener noreferrer', text: 'Open PDF' }) : null
            ));
          }
        } else if (tab === 'ebooks' && d && d.subjects) {
          for (const [subjId, info] of Object.entries(d.subjects)) {
            const list = el('div', { class: 'stack' });
            for (const ch of (info.chapters || []).slice(0, 16)) {
              const hiUrl = safeUrl(ch.urlHi);
              const enUrl = safeUrl(ch.urlEn);
              list.appendChild(el('div', { class: 'row-item' },
                el('span', { text: `Ch ${ch.ch}: ${lang === 'hi' ? (ch.titleHi || ch.titleEn || '') : (ch.titleEn || ch.titleHi || '')}` }),
                el('div', { class: 'actions' },
                  hiUrl ? el('a', { class: 'btn btn-sm btn-ghost', href: hiUrl, target: '_blank', rel: 'noopener noreferrer', text: 'Hindi PDF' }) : null,
                  enUrl ? el('a', { class: 'btn btn-sm', href: enUrl, target: '_blank', rel: 'noopener noreferrer', text: 'English PDF' }) : null
                )
              ));
            }
            box.appendChild(el('div', { class: 'card stack' },
              el('h3', { text: lang === 'hi' ? (info.bookTitleHi || info.bookTitleEn || subjId) : (info.bookTitleEn || info.bookTitleHi || subjId) }),
              list
            ));
          }
        }
        setStatus('feedsStatus', 'Loaded with ETag/gzip caching.', 'ok');
      } catch (err) {
        setStatus('feedsStatus', err.message, 'error');
      }
    }

    document.querySelectorAll('[data-feed-tab]').forEach((btn) => {
      btn.addEventListener('click', () => loadTab(btn.dataset.feedTab));
    });
    window.addEventListener('abhyas:lang', () => loadTab(activeTab));
    loadTab(activeTab);
  }

  // ---------------- Model Papers Browser inside CBT ----------------
  function initCbtPapers() {
    const { api, el, clear, setStatus } = ctx();
    const grid = document.getElementById('cbtPapersGrid');
    const search = document.getElementById('papersSearchInput');
    if (!grid) return;

    let cached = [];
    function render(filter = '') {
      clear(grid);
      const q = filter.trim().toLowerCase();
      const rows = cached.filter((p) => !q || String(p.subjectEnglish || p.subjectId || p.title || '').toLowerCase().includes(q)).slice(0, 24);
      for (const p of rows) {
        grid.appendChild(el('div', { class: 'card subject-card' },
          el('span', { class: 'badge', text: `${p.year || 2027} · ${p.totalMarks || 70}M` }),
          el('h3', { text: p.subjectEnglish || p.subjectId || p.title }),
          el('p', { class: 'muted', text: `${p.mcqCount || 0} MCQs · ${p.durationMinutes || 180} min` }),
          el('button', {
            type: 'button',
            class: 'btn btn-sm btn-primary',
            text: p.hasFullQuestions ? 'Start Paper Test' : 'Inspect Paper',
            onclick: async () => {
              try {
                if (p.hasFullQuestions) {
                  const res = await api('/api/quiz/generate-from-paper', {
                    method: 'POST',
                    body: { paperId: p.id },
                  });
                  ctx().setPendingPaperSession(res);
                  window.dispatchEvent(new CustomEvent('abhyas:paper-session'));
                  return;
                }
                const detail = await api(`/api/papers/get?id=${encodeURIComponent(p.id)}`);
                // Open blueprint metadata + subjective (short/long) paper view in the printable modal
                if (window.AbhyasApp && typeof window.AbhyasApp.openSubjectiveView === 'function') {
                  window.AbhyasApp.openSubjectiveView(detail);
                } else {
                  setStatus('papersStatus', `${p.title} — ${detail.hasFullQuestions ? 'Full pack ready' : 'Blueprint metadata loaded (' + (p.patternLabel || '') + ')'}`, 'ok');
                }
                const subjSel = document.getElementById('cbtSubject');
                if (subjSel && p.subjectId) {
                  if (!Array.from(subjSel.options).some((o) => o.value === p.subjectId)) {
                    subjSel.appendChild(el('option', { value: p.subjectId, text: p.subjectEnglish || p.subjectId }));
                  }
                  subjSel.value = p.subjectId;
                }
              } catch (err) {
                setStatus('papersStatus', err.message, 'error');
              }
            },
          })
        ));
      }
    }

    search?.addEventListener('input', () => render(search.value));
    api('/api/papers/list')
      .then((res) => {
        cached = res.papers || [];
        render('');
        setStatus('papersStatus', `${res.count || cached.length} official model papers indexed.`, 'ok');
      })
      .catch((err) => setStatus('papersStatus', err.message, 'error'));
  }

  // Boot
  initOnboardingAndSwitcher();
  const page = document.body.dataset.page;
  if (page === 'flashcards') initFlashcards();
  else if (page === 'revision') initRevision();
  else if (page === 'analytics') initAnalytics();
  else if (page === 'feeds') initFeeds();
  else if (page === 'cbt') initCbtPapers();
})();
