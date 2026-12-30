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
