  function initNotes() {
    const cls = document.getElementById('notesClass');
    if (!cls || cls.dataset.notesBound === '1') return;
    cls.dataset.notesBound = '1';
    const subj = document.getElementById('notesSubject');
    const chSel = document.getElementById('notesChapter');
    const topicSel = document.getElementById('notesTopic');
    const tierSel = document.getElementById('notesTier');
    const modeBtn = document.getElementById('notesModeToggleBtn');
    const langBtn = document.getElementById('langToggleBtn');
    const filterBar = document.getElementById('notesFilterBar');
    const filterSummary = document.getElementById('notesFilterSummary');
    const filterToggleBtn = document.getElementById('notesFilterToggleBtn');
    const filterSummaryText = document.getElementById('notesFilterSummaryText');
    const filterSummaryAction = document.getElementById('notesFilterSummaryAction');
    const reader = document.getElementById('notesReader');
    if (!reader) return;

    function syncLangBtn() {
      if (!langBtn) return;
      langBtn.textContent = medium === 'hi' ? 'Medium: Hindi' : 'Medium: English';
      langBtn.setAttribute('aria-label', medium === 'hi' ? 'Switch medium (currently Hindi)' : 'Switch medium (currently English)');
    }

    function setFilterCollapsed(collapsed) {
      if (!filterBar || !filterToggleBtn) return;
      filterBar.classList.toggle('is-collapsed-mobile', collapsed);
      filterToggleBtn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      if (filterSummaryAction) {
        filterSummaryAction.textContent = collapsed
          ? (medium === 'hi' ? 'बदलें' : 'Change')
          : (medium === 'hi' ? 'बंद करें' : 'Done');
      }
    }

    function updateFilterSummary() {
      if (!filterSummary || !filterSummaryText) return;
      const clsLabel = cls?.options[cls.selectedIndex]?.textContent?.trim() || cls?.value || '';
      const subjLabel = subj?.options[subj.selectedIndex]?.textContent?.trim() || subj?.value || '';
      const chVal = chSel?.value ? `Ch ${chSel.value}` : '';
      const medLabel = medium === 'hi' ? 'Hindi' : 'English';
      const parts = [clsLabel, subjLabel, chVal, medLabel].filter(Boolean);
      filterSummaryText.textContent = parts.join(' · ') || 'Filters';
      filterSummary.hidden = false;
    }

    function isUrduSubjectId(raw) {
      const s = String(raw || '').trim().toLowerCase();
      return s === 'urdu' || s === 'cb-urdu' || /^urdu/i.test(s);
    }

    function hasUrduScript(txt) {
      return /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/.test(String(txt || ''));
    }

    function allowedExamTiers(classId, subjectId) {
      const s = String(subjectId || '').trim().toLowerCase();
      const c = String(classId || '').trim().toLowerCase();
      const isLowerClass = /^class(6|7|8|9|10)$/.test(c) || /(6|7|8|9|10)$/.test(s);
      const isNonStem = /^(urdu|hindi|english|sanskrit|socialscience|history|politicalscience|economics|cb-urdu|bseb-hindi|bseb-english)/.test(s);
      return {
        neet: !isLowerClass && !isNonStem && /^(physics|chemistry|biology)/.test(s),
        jee: !isLowerClass && !isNonStem && /^(physics|chemistry|mathematics)/.test(s),
      };
    }

    function syncTierFilterOptions(classId, subjectId) {
      if (!tierSel) return;
      const { neet, jee } = allowedExamTiers(classId, subjectId);
      for (const opt of Array.from(tierSel.options)) {
        if (opt.value === 'neet') {
          opt.hidden = !neet;
          opt.disabled = !neet;
        } else if (opt.value === 'jee') {
          opt.hidden = !jee;
          opt.disabled = !jee;
        }
      }
      if ((tierSel.value === 'neet' && !neet) || (tierSel.value === 'jee' && !jee)) {
        tierSel.value = '';
        inlineTierFilter = '';
      }
    }

    syncLangBtn();
    filterToggleBtn?.addEventListener('click', () => {
      const currentlyCollapsed = filterBar?.classList.contains('is-collapsed-mobile');
      setFilterCollapsed(!currentlyCollapsed);
    });

    let lastChapterData = null;
    let lastChapterLang = '';
    let topicMode = true;
    let activeTopicIdx = 0;
    let inlineTierFilter = '';
    let currentChaptersMeta = [];
    let loadedWithTopicFilter = false;
    let subjectsAbort = null;
    let taxonomyAbort = null;
    let chapterAbort = null;

    const params = new URLSearchParams(window.location.search);
    if (params.get('class') && Array.from(cls.options).some((o) => o.value === params.get('class'))) {
      cls.value = params.get('class');
    } else if (!params.get('subject')) {
      let syncedCls = document.getElementById('quickClassSwitcher')?.value || '';
      if (!syncedCls) {
        try {
          syncedCls = localStorage.getItem('abhyas_selected_class')
            || JSON.parse(localStorage.getItem('abhyas_php_profile') || 'null')?.studentClass
            || '';
        } catch { /* ignore */ }
      }
      if (syncedCls && Array.from(cls.options).some((o) => o.value === syncedCls)) {
        cls.value = syncedCls;
      }
    }
    const rawUrlSubj = (params.get('subject') || '').trim();
    const subjectAliases = {
      'cb-urdu': 'urducb11',
      'bseb-hindi': 'hindibseb11',
      'bseb-english': 'englishbseb11',
      maths: 'mathematics',
      sst: 'socialscience',
      social: 'socialscience',
      bio: 'biology',
      phy: 'physics',
      chem: 'chemistry',
    };
    const urlSubj = subjectAliases[rawUrlSubj.toLowerCase()] || rawUrlSubj;
    const classForSubjectId = (sid) => {
      const s = String(sid || '').toLowerCase();
      if (/cb11$/.test(s)) return 'class11cbse';
      if (/cb12$/.test(s)) return 'class12cbse';
      if (/bseb11$/.test(s)) return 'class11';
      const low = s.match(/(10|9|8|7|6)$/);
      return low ? `class${low[1]}` : '';
    };
    if (urlSubj) {
      const impliedClass = classForSubjectId(urlSubj);
      if (impliedClass && impliedClass !== cls.value && Array.from(cls.options).some((o) => o.value === impliedClass)) {
        cls.value = impliedClass;
      }
    }
    const urlCh = params.get('id') || params.get('chapter') || '';
    const urlTopic = params.get('topicId') || '';
    const bookmarkedKeys = new Set();

    function currentBookmarkKey() {
      if (!lastChapterData) return '';
      return `${lastChapterData.class}:${lastChapterData.subjectId}:${lastChapterData.chapterId}`;
    }

    function syncBookmarkBtnState() {
      const btn = document.getElementById('bookmarkChapterBtn');
      if (!btn) return;
      const isHi = medium === 'hi';
      const key = currentBookmarkKey();
      const saved = Boolean(key && bookmarkedKeys.has(key));
      btn.classList.toggle('is-saved', saved);
      btn.setAttribute('aria-pressed', saved ? 'true' : 'false');
      btn.title = saved
        ? (isHi ? 'बुकमार्क हटाएँ' : 'Remove Bookmark')
        : (isHi ? 'अध्याय बुकमार्क करें' : 'Bookmark Chapter');
      clear(btn);
      if (saved) {
        btn.appendChild(el('span', { class: 'bm-saved-lbl', text: isHi ? '✓ बुकमार्क किया गया' : '✓ Bookmarked' }));
        btn.appendChild(el('span', { class: 'bm-remove-lbl', text: isHi ? 'बुकमार्क हटाएँ' : 'Remove Bookmark' }));
      } else {
        btn.textContent = isHi ? 'अध्याय बुकमार्क करें' : 'Bookmark Chapter';
      }
    }

    async function refreshUserBookmarks() {
      if (!authToken && !currentUser) {
        bookmarkedKeys.clear();
        syncBookmarkBtnState();
        return;
      }
      try {
        const res = await api('/api/revision/mistakes');
        bookmarkedKeys.clear();
        if (Array.isArray(res?.bookmarks)) {
          for (const b of res.bookmarks) {
            if (b && b.item_key) bookmarkedKeys.add(String(b.item_key));
          }
        }
      } catch { /* ignore */ }
      syncBookmarkBtnState();
    }

    function buildStructuredProseHtml(ch, isHi, isUrdu) {
      const htmlSrc = isHi
        ? (ch.fullNotesHtml || ch.fullNotesHtmlEn || '')
        : (ch.fullNotesHtmlEn || ch.fullNotesHtml || '');
      if (htmlSrc && String(htmlSrc).trim().length > 0) {
        return String(htmlSrc);
      }
      // Fallback: synthesize structured sections from overview + keyPointGroups + importantFacts + table
      const parts = [];
      const overview = isHi ? (ch.overview || ch.overviewEn || '') : (ch.overviewEn || ch.overview || '');
      if (overview) {
        parts.push(`<section class="ncert-subtopic"><h2>${isHi ? 'अध्याय सारांश' : 'Chapter Overview'}</h2><p>${overview}</p></section>`);
      }
      const groups = (isHi ? (ch.keyPointGroups || ch.keyPointGroupsEn) : (ch.keyPointGroupsEn || ch.keyPointGroups)) || [];
      for (const g of groups) {
        const lis = (g.points || []).map((pt) => `<li>${pt}</li>`).join('');
        parts.push(`<section class="ncert-subtopic"><h2>${g.heading || (isHi ? 'मुख्य बिंदु' : 'Key Points')}</h2><ul>${lis}</ul></section>`);
      }
      const tbl = isHi ? (ch.table || ch.tableEn) : (ch.tableEn || ch.table);
      if (tbl && Array.isArray(tbl.headers) && tbl.headers.length > 0) {
        const ths = tbl.headers.map((h) => `<th>${h}</th>`).join('');
        const trs = (tbl.rows || []).map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('');
        parts.push(`<section class="ncert-subtopic"><h2>${tbl.title || (isHi ? 'मुख्य तालिका' : 'Summary Table')}</h2><table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></section>`);
      }
      const facts = (isHi ? (ch.importantFacts || ch.importantFactsEn) : (ch.importantFactsEn || ch.importantFacts)) || [];
      if (facts.length > 0) {
        const flis = facts.map((f) => `<li>${f}</li>`).join('');
        const useUrduHeading = isUrdu && (isHi || hasUrduScript(facts[0]));
        parts.push(`<section class="ncert-subtopic"><div class="vvi-box"><h3>${useUrduHeading ? 'امتحان کے اہم نکات' : isHi ? 'परीक्षा-उपयोगी मुख्य तथ्य' : 'High-Yield Board & Exam Facts'}</h3><ul>${flis}</ul></div></section>`);
      }
      return parts.join('');
    }

    function extractTopics(ch, payload, isHi) {
      const isUrdu = isUrduSubjectId(payload.subjectId || subj.value);
      const rawHtml = buildStructuredProseHtml(ch, isHi, isUrdu);
      const isUrduRtl = isUrdu && (isHi || hasUrduScript(rawHtml));
      const safeDoc = sanitizeHtmlToFragment(rawHtml);
      const host = document.createElement('div');
      host.appendChild(safeDoc);

      // Some chapter files wrap the entire notes body in a single
      // <section class="chapter-notes">; unwrap it so H2/H3 topic splitting works.
      while (host.children.length === 1) {
        const only = host.firstElementChild;
        if (!only || only.tagName !== 'SECTION' || only.classList.contains('ncert-subtopic')) break;
        while (only.firstChild) host.insertBefore(only.firstChild, only);
        only.remove();
      }

      const sections = Array.from(host.querySelectorAll('section.ncert-subtopic'));
      const ncertTopics = Array.isArray(ch.ncertTopics) ? ch.ncertTopics : [];
      const topics = [];

      const matchTaxonomyForHeading = (headingText) => {
        const codeMatch = String(headingText || '').match(/\b(\d+\.\d+)\b/);
        const code = codeMatch ? codeMatch[1] : '';
        if (code) {
          const hit = ncertTopics.find((nt) => String(nt.code || '') === code);
          return hit ? { topicId: hit.id, topicCode: hit.code || code } : { topicId: '', topicCode: code };
        }
        const lower = String(headingText || '').toLowerCase();
        const byTitle = ncertTopics.find((nt) => {
          const en = String(nt.titleEn || '').trim().toLowerCase();
          const hi = String(nt.titleHi || '').trim().toLowerCase();
          return (en.length >= 5 && lower.includes(en)) || (hi.length >= 4 && lower.includes(hi));
        });
        return byTitle ? { topicId: byTitle.id || '', topicCode: byTitle.code || '' } : { topicId: '', topicCode: '' };
      };

      if (sections.length > 0) {
        sections.forEach((sec, idx) => {
          const headingEl = sec.querySelector('h2, h3');
          const title = (headingEl?.textContent || '').replace(/\s+/g, ' ').trim() || `${isHi ? 'टॉपिक' : 'Topic'} ${idx + 1}`;
          const taxMeta = matchTaxonomyForHeading(title);
          topics.push({
            index: idx,
            title,
            topicId: taxMeta.topicId,
            topicCode: taxMeta.topicCode,
            fragmentNode: sec,
          });
        });
      } else {
        // Fallback split by top-level H2/H3 nodes
        let currentWrap = document.createElement('div');
        let currentTitle = '';
        const flush = () => {
          if (currentWrap.childNodes.length === 0) return;
          if (!currentWrap.textContent.trim() && !currentWrap.querySelector('img, svg, table, figure')) {
            currentWrap = document.createElement('div');
            return;
          }
          const idx = topics.length;
          const title = currentTitle || `${isHi ? 'अध्याय' : 'Topic'} ${idx + 1}`;
          const taxMeta = matchTaxonomyForHeading(title);
          topics.push({ index: idx, title, topicId: taxMeta.topicId, topicCode: taxMeta.topicCode, fragmentNode: currentWrap });
          currentWrap = document.createElement('div');
        };
        for (const child of Array.from(host.childNodes)) {
          if (child.nodeType === Node.ELEMENT_NODE && (child.tagName === 'H2' || child.tagName === 'H3')) {
            if (currentWrap.childNodes.length > 0) flush();
            currentTitle = (child.textContent || '').replace(/\s+/g, ' ').trim();
          }
          currentWrap.appendChild(child);
        }
        flush();
      }

      if (topics.length === 0) {
        topics.push({
          index: 0,
          title: (isHi ? (ch.titleHindi || ch.titleEnglish) : (ch.titleEnglish || ch.titleHindi)) || `Chapter ${payload.chapterId}`,
          topicId: '',
          topicCode: '',
          fragmentNode: host,
        });
      }
      return { topics, fullFragment: host, isUrdu, isUrduRtl };
    }

    function mcqTierOf(m, subjectId = '', classId = '') {
      const layer = Number(m.layer || 0);
      const level = String(m.level || '').toUpperCase();
      const diff = String(m.difficulty || '').toLowerCase();
      const source = String(m.source || '').toLowerCase();
      const effSubj = subjectId || lastChapterData?.subjectId || subj.value || '';
      const effCls = classId || lastChapterData?.class || cls.value || '';
      const { neet: allowNeet, jee: allowJee } = allowedExamTiers(effCls, effSubj);

      if (layer === 1 || level === 'L1' || diff === 'easy' || diff === 'foundation') return 'foundation';
      if (layer === 2 || level === 'L2') return 'board';
      if (layer === 4 || level === 'L4' || diff === 'jee' || source === 'jee' || source === 'advanced') {
        return allowJee ? 'jee' : (allowNeet && source !== 'jee' ? 'neet' : 'board');
      }
      if (layer === 3 || level === 'L3' || diff === 'neet' || source === 'neet' || source === 'pyq') {
        return allowNeet ? 'neet' : (allowJee && source !== 'neet' ? 'jee' : 'board');
      }
      if (diff === 'hard') {
        if (allowJee) return 'jee';
        if (allowNeet) return 'neet';
        return 'board';
      }
      return 'board';
    }

    const PHP_TOPIC_STOPWORDS = new Set([
      'the', 'and', 'for', 'with', 'from', 'that', 'this', 'what', 'which', 'when', 'where', 'how', 'why',
      'unit', 'units', 'formula', 'value', 'following', 'dimensional', 'dimension', 'properties', 'property',
      'introduction', 'overview', 'example', 'examples', 'solved', 'exercise', 'final', 'law', 'type', 'types',
      'topic', 'chapter', 'ncert', 'bseb', 'between', 'due', 'body', 'point', 'space', 'free', 'form', 'placed',
      'एवं', 'और', 'के', 'का', 'की', 'में', 'पर', 'से', 'को', 'द्वारा', 'एक', 'तथा', 'है', 'हैं', 'होता', 'होती',
      'क्या', 'कौन', 'क्यों', 'निम्न', 'निम्नलिखित', 'मात्रक', 'विमा', 'विमीय', 'सूत्र', 'मान', 'अध्याय', 'टॉपिक',
      'भूमिका', 'परिचय', 'उदाहरण', 'अभ्यास', 'प्रश्न', 'गुण', 'नियम', 'परिभाषा', 'सही', 'बीच', 'क्रमशः', 'अंतिम',
    ]);

    function topicTokensOf(raw) {
      return String(raw || '')
        .replace(/<[^>]*>/g, ' ')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 3 && !PHP_TOPIC_STOPWORDS.has(w));
    }

    function filterInlineMcqs(allMcqs, topicObj, wantTier) {
      let pool = Array.isArray(allMcqs) ? allMcqs.slice() : [];
      if (topicSel.value) {
        const want = topicSel.value;
        pool = pool.filter((m) => String(m.topicId || '') === want || String(m.subTopicId || '') === want || String(m.topicId || '').startsWith(`${want}-`));
      } else if (topicMode && topicObj) {
        const targetId = String(topicObj.topicId || '').trim();
        const targetCode = String(topicObj.topicCode || '').trim();
        const titleToks = Array.from(new Set(topicTokensOf(topicObj.title || '')));
        pool = pool.filter((m) => {
          const mid = String(m.topicId || '').trim();
          const msub = String(m.subTopicId || '').trim();
          const mcode = String(m.topicCode || '').trim();
          const idMatch = targetId && (mid === targetId || msub === targetId || mid.startsWith(`${targetId}-`));
          const codeMatch = targetCode && (mcode === targetCode || mcode.startsWith(`${targetCode}.`));
          if (idMatch || codeMatch) return true;
          const mRootCode = mcode.split('.').slice(0, 2).join('.');
          const hasDifferentTag = (targetId && mid && mid.includes('-t')) || (targetCode && mRootCode && mRootCode !== targetCode);
          const qHay = `${m.question || ''} ${m.questionEn || ''} ${(m.options || []).join(' ')} ${(m.optionsEn || []).join(' ')}`.replace(/<[^>]*>/g, ' ').toLowerCase();
          let hits = 0;
          let score = 0;
          for (const w of titleToks) {
            if (qHay.includes(w)) { hits++; score += w.length >= 6 ? 6 : 4; }
          }
          if (hasDifferentTag) return hits >= 2 || score >= 6;
          return score >= 4;
        });
      }

      if (wantTier) {
        pool = pool.filter((m) => mcqTierOf(m) === wantTier);
      }
      return pool;
    }

    function isMcqUntagged(m) {
      const hasTopic = Boolean(m && (m.topicId || m.subTopicId || m.topicCode));
      const hasTier = Boolean(m && (m.layer || m.level || m.difficulty || m.source));
      return !hasTopic || !hasTier;
    }

    // -------- Chapter section tab state (lazy + memoized) --------
    let activeChapterTab = 'fullnotes';
    let renderState = null;

    function buildMcqCard(m, idx, isHi, optsCfg = {}) {
      const qText = isHi ? (m.question || m.questionEn) : (m.questionEn || m.question);
      const opts = (isHi ? (m.options || m.optionsEn) : (m.optionsEn || m.options)) || [];
      const expl = isHi ? (m.explanation || m.explanationEn || '') : (m.explanationEn || m.explanation || '');
      const mTier = mcqTierOf(m).toUpperCase();
      const untagged = isMcqUntagged(m);
      const rtlCard = Boolean(optsCfg.isUrduRtl)
        || (isUrduSubjectId(lastChapterData?.subjectId || subj.value) && hasUrduScript(qText));

      const qNode = el('strong');
      renderSafeInline(qNode, qText || '');
      const feedback = el('p', { class: 'status' });
      const metaLabel = `Q${idx + 1}`
        + (optsCfg.showTopicCode && m.topicCode ? ` · Topic ${m.topicCode}` : '')
        + (optsCfg.showYear && m.year ? ` · ${m.year}` : '');
      const card = el('div', {
        class: `card mcq-card stack${rtlCard ? ' rtl-urdu' : ''}`,
        dir: rtlCard ? 'rtl' : null,
      },
        el('div', { class: 'actions', style: 'justify-content:space-between;' },
          el('span', { class: 'muted', dir: 'ltr', text: metaLabel }),
          el('div', { class: 'actions' },
            untagged ? el('span', { class: 'badge badge-spark', text: isHi ? 'अटैग्ड (अध्याय-स्तरीय)' : 'Untagged (chapter-level)' }) : null,
            el('span', { class: 'badge', dir: 'ltr', text: mTier })
          )
        ),
        qNode
      );

      const optBtns = [];
      opts.forEach((opt, oi) => {
        const btn = el('button', {
          type: 'button',
          class: 'opt-btn',
          onclick: () => {
            const ok = oi === Number(m.correctIndex);
            optBtns.forEach((b, bi) => {
              b.classList.remove('is-selected', 'is-correct', 'is-wrong');
              if (bi === Number(m.correctIndex)) b.classList.add('is-correct');
              else if (bi === oi && !ok) b.classList.add('is-wrong');
            });
            feedback.className = ok ? 'answer-ok' : 'answer-bad';
            const prefix = ok
              ? (isHi ? 'सही उत्तर! ' : 'Correct! ')
              : (isHi ? `गलत (सही: ${String.fromCharCode(65 + Number(m.correctIndex))}). ` : `Incorrect (Answer: ${String.fromCharCode(65 + Number(m.correctIndex))}). `);
            renderSafeInline(feedback, `${prefix}${expl}`);
          },
        });
        renderSafeInline(btn, `${String.fromCharCode(65 + oi)}. ${opt}`);
        optBtns.push(btn);
        card.appendChild(btn);
      });
      card.appendChild(feedback);
      return card;
    }

    function switchChapterTab(tab) {
      activeChapterTab = tab;
      document.querySelectorAll('.chapter-tabs [data-chapter-tab]').forEach((btn) => {
        const isSel = btn.dataset.chapterTab === tab;
        btn.classList.toggle('is-active', isSel);
        btn.setAttribute('aria-selected', isSel ? 'true' : 'false');
        btn.setAttribute('tabindex', isSel ? '0' : '-1');
      });

      if (renderState && !renderState.tabPanelCache.has(tab)) {
        const builder = renderState.tabBuilders[tab];
        const built = typeof builder === 'function' ? builder() : [];
        const nodes = (Array.isArray(built) ? built : [built]).filter(Boolean);
        renderState.tabPanelCache.set(tab, nodes);
        for (const panel of nodes) {
          reader.appendChild(panel);
          renderMathInContainer(panel);
        }
        if (tab === 'mcqs' && lastChapterData) {
          renderState.mcqsDirty = false;
        }
      }

      document.querySelectorAll('.chapter-panel').forEach((panel) => {
        panel.hidden = panel.dataset.chapterTab !== tab;
      });

      if (tab === 'mcqs' && lastChapterData && renderState?.mcqsDirty) {
        renderInlineMcqsOnly(lastChapterData);
        renderState.mcqsDirty = false;
      }
    }

    function renderKeyPointsSection(ch, isHi, isUrduRtl) {
      const groups = (isHi ? (ch.keyPointGroups || ch.keyPointGroupsEn) : (ch.keyPointGroupsEn || ch.keyPointGroups)) || [];
      const facts = (isHi ? (ch.importantFacts || ch.importantFactsEn) : (ch.importantFactsEn || ch.importantFacts)) || [];
      if (groups.length === 0 && facts.length === 0) return null;
      const rtl = Boolean(isUrduRtl)
        || (isUrduSubjectId(lastChapterData?.subjectId || subj.value) && (hasUrduScript(groups[0]?.heading) || hasUrduScript(facts[0])));

      const panel = el('div', {
        class: `card stack chapter-panel${rtl ? ' rtl-urdu urdu-text' : ''}`,
        role: 'tabpanel',
        'data-chapter-tab': 'keypoints',
        hidden: true,
        dir: rtl ? 'rtl' : null,
        lang: rtl ? 'ur' : null,
      },
        el('div', { class: 'section-head' },
          el('h3', { text: isHi ? 'मुख्य बिंदु व परीक्षा तथ्य' : 'Key Points & Important Facts' })
        )
      );

      for (const g of groups) {
        const ul = el('ul', { class: 'point-list' });
        for (const pt of (Array.isArray(g.points) ? g.points : [])) {
          const li = el('li');
          renderSafeInline(li, pt);
          ul.appendChild(li);
        }
        panel.appendChild(el('div', { class: 'def-item stack' },
          el('strong', { text: g.heading || (isHi ? 'मुख्य बिंदु' : 'Key Points') }),
          ul
        ));
      }

      if (facts.length > 0) {
        const ul = el('ul', { class: 'point-list' });
        for (const f of facts) {
          const li = el('li');
          renderSafeInline(li, f);
          ul.appendChild(li);
        }
        panel.appendChild(el('div', { class: 'vvi-box stack' },
          el('div', { class: 'ncert-intext-head', text: rtl ? 'امتحان کے اہم نکات' : isHi ? 'परीक्षा-उपयोगी मुख्य तथ्य' : 'Important Exam Facts' }),
          ul
        ));
      }
      return panel;
    }

    function resolveDefEnglishText(ch, d) {
      if (!d) return '';
      const directEn = String(d.definitionEn || '').trim();
      const hasDeva = (s) => /[\u0900-\u097F]/.test(String(s || ''));
      if (directEn && !hasDeva(directEn)) return directEn;
      const enTerm = String(d.englishTerm || d.term || '').trim().toLowerCase();
      const tRows = Array.isArray(ch?.tableEn?.rows) ? ch.tableEn.rows : [];
      if (enTerm && tRows.length > 0) {
        const hit = tRows.find((r) => Array.isArray(r) && r.length >= 2 && String(r[0] || '').trim().toLowerCase() === enTerm && !hasDeva(r[1]));
        if (hit) return String(hit[1]).trim();
      }
      return directEn || String(d.definition || d.def || '').trim();
    }

    function renderDefinitionsSection(ch, isHi, isUrduRtl) {
      const defs = Array.isArray(ch.definitions) ? ch.definitions : [];
      if (defs.length === 0) return null;
      const isUrduSubj = isUrduSubjectId(lastChapterData?.subjectId || subj.value);
      const items = [];
      for (const d of defs) {
        const term = isHi ? (d.term || d.englishTerm || '') : (d.englishTerm || d.term || '');
        const defText = isHi
          ? (d.definition || d.def || d.definitionEn || '')
          : resolveDefEnglishText(ch, d);
        const itemRtl = Boolean(isUrduRtl) || (isUrduSubj && hasUrduScript(defText));
        const termRtl = !itemRtl && isUrduSubj && hasUrduScript(term);
        const item = el('div', {
          class: `def-item stack${itemRtl ? ' rtl-urdu urdu-text' : ''}`,
          dir: itemRtl ? 'rtl' : null,
        },
          el('strong', { dir: termRtl ? 'rtl' : null, text: term }),
          el('p', { class: 'muted', text: defText })
        );
        items.push(item);
      }
      const panel = el('div', {
        class: `card stack chapter-panel${isUrduRtl ? ' rtl-urdu urdu-text' : ''}`,
        role: 'tabpanel',
        'data-chapter-tab': 'definitions',
        hidden: true,
        dir: isUrduRtl ? 'rtl' : null,
        lang: isUrduRtl ? 'ur' : null,
      },
        el('div', { class: 'section-head' },
          el('h3', { text: isHi ? 'परिभाषाएँ' : 'Definitions' })
        ),
        ...items
      );
      return panel;
    }

    function renderTablesSection(ch, isHi, isUrduRtl) {
      const panels = [];
      const tableSpecs = [
        { key: 'table', keyEn: 'tableEn', label: isHi ? 'मुख्य तालिका' : 'Summary Table', labelEn: isHi ? 'मुख्य तालिका' : 'Summary Table' },
        { key: 'secondaryTable', keyEn: 'secondaryTableEn', label: isHi ? 'द्वितीयक तालिका' : 'Secondary Table', labelEn: isHi ? 'द्वितीयक तालिका' : 'Secondary Table' },
      ];
      let hasAny = false;
      let hasUrduContent = Boolean(isUrduRtl);
      const isUrduSubj = isUrduSubjectId(lastChapterData?.subjectId || subj.value);
      for (const spec of tableSpecs) {
        const tbl = isHi ? (ch[spec.key] || {}) : (ch[spec.keyEn] || ch[spec.key] || {});
        if (!tbl || !Array.isArray(tbl.headers) || tbl.headers.length === 0) continue;
        hasAny = true;
        if (isUrduSubj && !hasUrduContent && (hasUrduScript(tbl.headers.join(' ')) || hasUrduScript((tbl.rows?.[0] || []).join(' ')))) {
          hasUrduContent = true;
        }
        const ths = tbl.headers.map((h) => {
          const th = el('th');
          renderSafeInline(th, h);
          return th;
        });
        const trs = (tbl.rows || []).map((r) =>
          el('tr', {}, ...(Array.isArray(r) ? r : []).map((c) => {
            const td = el('td');
            renderSafeInline(td, c);
            return td;
          }))
        );
        panels.push(el('div', { class: 'table-item stack' },
          el('h4', { text: tbl.title || spec.label }),
          el('div', { class: 'table-scroll-wrap' },
            el('table', {},
              el('thead', {}, el('tr', {}, ...ths)),
              el('tbody', {}, ...trs)
            )
          )
        ));
      }
      if (!hasAny) return null;
      return el('div', {
        class: `card stack chapter-panel${hasUrduContent ? ' rtl-urdu urdu-text' : ''}`,
        role: 'tabpanel',
        'data-chapter-tab': 'definitions',
        hidden: true,
        dir: hasUrduContent ? 'rtl' : null,
        lang: hasUrduContent ? 'ur' : null,
      },
        el('div', { class: 'section-head' },
          el('h3', { text: isHi ? 'परिभाषाएँ व तालिकाएँ' : 'Definitions & Tables' })
        ),
        ...panels
      );
    }

    function renderDiagramSection(ch, isHi, isUrduRtl) {
      const dia = ch.diagram;
      if (!dia || !dia.svgMarkup) return null;
      const rtl = Boolean(isUrduRtl)
        || (isUrduSubjectId(lastChapterData?.subjectId || subj.value) && (hasUrduScript(dia.title) || hasUrduScript(dia.caption)));
      const panel = el('div', { class: 'card stack chapter-panel', role: 'tabpanel', 'data-chapter-tab': 'diagrams', hidden: true },
        el('div', { class: 'section-head' },
          el('h3', { text: isHi ? 'आरेख' : 'Diagrams' })
        ),
        el('div', { class: `diagram-wrap${rtl ? ' rtl-urdu' : ''}`, dir: rtl ? 'rtl' : null },
          dia.title ? el('h4', { text: dia.title }) : null,
          sanitizeHtmlToFragment(dia.svgMarkup),
          dia.caption ? el('p', { class: 'muted', text: dia.caption }) : null
        )
      );
      return panel;
    }

    function renderSubjectiveSection(ch, isHi, isUrduRtl) {
      const shortQs = Array.isArray(ch.shortQuestions) ? ch.shortQuestions : [];
      const longQs = Array.isArray(ch.longQuestions) ? ch.longQuestions : [];
      if (shortQs.length === 0 && longQs.length === 0) return null;
      const panel = el('div', {
        class: `card stack chapter-panel${isUrduRtl ? ' rtl-urdu urdu-text' : ''}`,
        role: 'tabpanel',
        'data-chapter-tab': 'subjective',
        hidden: true,
        dir: isUrduRtl ? 'rtl' : null,
        lang: isUrduRtl ? 'ur' : null,
      },
        el('div', { class: 'section-head' },
          el('h3', { text: isHi ? 'लघु व दीर्घ उत्तरीय प्रश्न' : 'Short & Long Questions' })
        )
      );
      if (shortQs.length > 0) {
        panel.appendChild(el('h4', { text: isHi ? 'लघु उत्तरीय (2 अंक)' : 'Short Answer (2M)' }));
        for (const q of shortQs) {
          panel.appendChild(renderSubjectiveCard(q, isHi, isUrduRtl));
        }
      }
      if (longQs.length > 0) {
        panel.appendChild(el('h4', { text: isHi ? 'दीर्घ उत्तरीय (5 अंक)' : 'Long Answer (5M)' }));
        for (const q of longQs) {
          panel.appendChild(renderSubjectiveCard(q, isHi, isUrduRtl));
        }
      }
      return panel;
    }

    function renderSubjectiveCard(q, isHi, isUrduRtl = false) {
      const qText = isHi ? (q.question || q.questionEn) : (q.questionEn || q.question);
      const answerPoints = isHi
        ? (Array.isArray(q.answerPoints) ? q.answerPoints : (Array.isArray(q.answerPointsEn) ? q.answerPointsEn : []))
        : (Array.isArray(q.answerPointsEn) ? q.answerPointsEn : (Array.isArray(q.answerPoints) ? q.answerPoints : []));
      const rtlCard = Boolean(isUrduRtl)
        || (isUrduSubjectId(lastChapterData?.subjectId || subj.value) && hasUrduScript(qText));
      const marks = q.marks || 2;
      const year = q.year ? ` · ${q.year}` : '';
      const qStrong = el('strong');
      renderSafeInline(qStrong, qText || '');
      const card = el('div', {
        class: `card subjective-card stack${rtlCard ? ' rtl-urdu urdu-text' : ''}`,
        dir: rtlCard ? 'rtl' : null,
      },
        el('div', { class: 'actions', style: 'justify-content:space-between;' },
          el('span', { class: 'badge', dir: 'ltr', text: `${marks}M${year}` }),
          el('button', {
            type: 'button',
            class: 'btn btn-sm btn-ghost no-print',
            text: isHi ? 'उत्तर दिखाएँ' : 'Show Answer',
            onclick: (e) => {
              const ansWrap = e.currentTarget.closest('.subjective-card').querySelector('.subjective-answer');
              const isHidden = ansWrap.hidden;
              ansWrap.hidden = !isHidden;
              e.currentTarget.textContent = isHidden ? (isHi ? 'उत्तर छिपाएँ' : 'Hide Answer') : (isHi ? 'उत्तर दिखाएँ' : 'Show Answer');
            },
          })
        ),
        qStrong,
        el('div', { class: 'subjective-answer', hidden: true },
          el('h5', { text: isHi ? 'मुख्य बिंदु' : 'Model Answer Points', style: 'margin:8px 0 4px;' }),
          el('ul', {}, ...answerPoints.map((pt) => {
            const li = el('li');
            renderSafeInline(li, pt);
            return li;
          }))
        )
      );
      return card;
    }

    function renderExpected2027Section(ch, isHi, isUrduRtl) {
      const exp = ch.expected2027;
      if (!exp || (!exp.mcqs || exp.mcqs.length === 0) && (!exp.shortQuestions || exp.shortQuestions.length === 0) && (!exp.longQuestions || exp.longQuestions.length === 0)) return null;
      const panel = el('div', {
        class: `card stack chapter-panel${isUrduRtl ? ' rtl-urdu urdu-text' : ''}`,
        role: 'tabpanel',
        'data-chapter-tab': 'expected2027',
        hidden: true,
        dir: isUrduRtl ? 'rtl' : null,
        lang: isUrduRtl ? 'ur' : null,
      },
        el('div', { class: 'section-head' },
          el('h3', { text: 'Expected 2027' })
        )
      );
      if (Array.isArray(exp.mcqs) && exp.mcqs.length > 0) {
        panel.appendChild(el('h4', { text: 'Expected 2027 — MCQs' }));
        const mcqBox = el('div', { class: 'expected-mcq-box' });
        exp.mcqs.slice(0, 12).forEach((m) => {
          const qText = isHi ? (m.question || m.questionEn) : (m.questionEn || m.question);
          const opts = (isHi ? (m.options || m.optionsEn) : (m.optionsEn || m.options)) || [];
          const rtlMcq = Boolean(isUrduRtl)
            || (isUrduSubjectId(lastChapterData?.subjectId || subj.value) && hasUrduScript(qText));
          const qNode = el('strong');
          renderSafeInline(qNode, qText || '');
          const feedback = el('p', { class: 'status' });
          const mcqCard = el('div', {
            class: `card mcq-card stack${rtlMcq ? ' rtl-urdu' : ''}`,
            dir: rtlMcq ? 'rtl' : null,
          },
            qNode
          );
          const optBtns = [];
          opts.forEach((opt, oi) => {
            const btn = el('button', {
              type: 'button',
              class: 'opt-btn',
              onclick: () => {
                const ok = oi === Number(m.correctIndex);
                optBtns.forEach((b, bi) => {
                  b.classList.remove('is-selected', 'is-correct', 'is-wrong');
                  if (bi === Number(m.correctIndex)) b.classList.add('is-correct');
                  else if (bi === oi && !ok) b.classList.add('is-wrong');
                });
                feedback.className = ok ? 'answer-ok' : 'answer-bad';
                const expl = isHi ? (m.explanation || m.explanationEn || '') : (m.explanationEn || m.explanation || '');
                const prefix = ok ? (isHi ? 'सही उत्तर! ' : 'Correct! ') : (isHi ? `गलत (सही: ${String.fromCharCode(65 + Number(m.correctIndex))}). ` : `Incorrect (Answer: ${String.fromCharCode(65 + Number(m.correctIndex))}). `);
                renderSafeInline(feedback, `${prefix}${expl}`);
              },
            });
            renderSafeInline(btn, `${String.fromCharCode(65 + oi)}. ${opt}`);
            optBtns.push(btn);
            mcqCard.appendChild(btn);
          });
          mcqCard.appendChild(feedback);
          mcqBox.appendChild(mcqCard);
        });
        panel.appendChild(mcqBox);
      }
      if (Array.isArray(exp.shortQuestions) && exp.shortQuestions.length > 0) {
        panel.appendChild(el('h4', { text: isHi ? 'लघु उत्तरीय (2M)' : 'Short Answer (2M)' }));
        for (const q of exp.shortQuestions.slice(0, 6)) {
          panel.appendChild(renderSubjectiveCard(q, isHi, isUrduRtl));
        }
      }
      if (Array.isArray(exp.longQuestions) && exp.longQuestions.length > 0) {
        panel.appendChild(el('h4', { text: isHi ? 'दीर्घ उत्तरीय (5M)' : 'Long Answer (5M)' }));
        for (const q of exp.longQuestions.slice(0, 4)) {
          panel.appendChild(renderSubjectiveCard(q, isHi, isUrduRtl));
        }
      }
      return panel;
    }

    function renderAllMcqsSection(ch, isHi, isUrduRtl) {
      const allMcqs = Array.isArray(ch.mcqs) ? ch.mcqs : [];
      if (allMcqs.length === 0) return null;
      const panel = el('div', {
        class: `card stack chapter-panel${isUrduRtl ? ' rtl-urdu' : ''}`,
        role: 'tabpanel',
        'data-chapter-tab': 'mcqs',
        hidden: true,
        dir: isUrduRtl ? 'rtl' : null,
      },
        el('div', { class: 'section-head' },
          el('h3', { text: isHi ? 'अध्याय के सभी बहुविकल्पी प्रश्न' : 'All Chapter MCQs' }),
          el('p', { id: 'allMcqsCountText', class: 'muted', dir: 'ltr', text: `${allMcqs.length} ${isHi ? 'प्रश्न' : 'Questions'}` })
        ),
        el('div', { class: 'all-mcqs-grid', id: 'allMcqsGrid' })
      );
      const grid = panel.querySelector('#allMcqsGrid');
      const activeTier = tierSel.value || inlineTierFilter;
      const scopedAllTiers = filterInlineMcqs(allMcqs, null, '');
      const visibleMcqs = activeTier ? scopedAllTiers.filter((m) => mcqTierOf(m) === activeTier) : scopedAllTiers;
      const cntEl = panel.querySelector('#allMcqsCountText');
      if (cntEl) cntEl.textContent = `${visibleMcqs.length} ${isHi ? 'प्रश्न' : 'Questions'}`;
      visibleMcqs.slice(0, 30).forEach((m, idx) => {
        grid.appendChild(buildMcqCard(m, idx, isHi, { isUrduRtl }));
      });
      return panel;
    }

    function renderInlineMcqsOnly(payload) {
      const ch = payload.chapter || {};
      const isHi = medium === 'hi';
      const isUrduRtl = isUrduSubjectId(payload.subjectId || subj.value) && isHi;
      const allChapterMcqs = Array.isArray(ch.mcqs) ? ch.mcqs : [];
      const activeTier = tierSel.value || inlineTierFilter;
      const scopedAllTiers = filterInlineMcqs(allChapterMcqs, null, '');
      const visibleMcqs = activeTier ? scopedAllTiers.filter((m) => mcqTierOf(m) === activeTier) : scopedAllTiers;
      const grid = document.getElementById('allMcqsGrid');
      if (!grid) return;
      const cntEl = document.getElementById('allMcqsCountText');
      if (cntEl) cntEl.textContent = `${visibleMcqs.length} ${isHi ? 'प्रश्न' : 'Questions'}`;
      clear(grid);
      visibleMcqs.slice(0, 30).forEach((m, idx) => {
        grid.appendChild(buildMcqCard(m, idx, isHi, { isUrduRtl }));
      });
      renderMathInContainer(grid);
    }

    function renderTopicBodyInto(target, topics, activeTopic, canStep, isHi, isUrduRtl = false) {
      if (!target) return;
      clear(target);
      if (canStep && activeTopic) {
        target.appendChild(activeTopic.fragmentNode.cloneNode(true));
      } else {
        for (const t of topics) {
          target.appendChild(t.fragmentNode.cloneNode(true));
        }
      }
      if (canStep && renderState) {
        const navBar = el('div', { class: 'topic-bottom-nav', dir: isUrduRtl ? 'rtl' : null },
          el('button', {
            type: 'button',
            class: 'btn btn-sm',
            disabled: activeTopicIdx <= 0,
            text: isUrduRtl ? 'پچھلا عنوان →' : (isHi ? '← पिछला टॉपिक' : '← Prev Topic'),
            onclick: () => {
              if (activeTopicIdx > 0) {
                activeTopicIdx--;
                updateTopicViewOnly();
                window.scrollTo({ top: 120, behavior: 'smooth' });
              }
            },
          }),
          el('span', { class: 'muted', text: activeTopic.title }),
          el('button', {
            type: 'button',
            class: 'btn btn-primary btn-sm',
            disabled: activeTopicIdx >= topics.length - 1,
            text: isUrduRtl ? '← اگلا عنوان' : (isHi ? 'अगला टॉपिक →' : 'Next Topic →'),
            onclick: () => {
              if (activeTopicIdx < topics.length - 1) {
                activeTopicIdx++;
                updateTopicViewOnly();
                window.scrollTo({ top: 120, behavior: 'smooth' });
              }
            },
          })
        );
        target.appendChild(navBar);
      }
      renderMathInContainer(target);
    }

    function renderRecallBodyInto(state) {
      if (!state || !state.recallBody || !state.tierRail) return;
      const { ch, isHi, isUrduRtl, subjectId, topics, recallBody, tierRail, recallHeading } = state;
      const canStep = topicMode && topics.length > 1;
      const activeTopic = topics[activeTopicIdx] || topics[0];
      const allChapterMcqs = Array.isArray(ch.mcqs) ? ch.mcqs : [];
      const { neet: allowNeet, jee: allowJee } = allowedExamTiers(cls.value, subjectId || subj.value);
      let activeTier = tierSel.value || inlineTierFilter;
      if ((activeTier === 'neet' && !allowNeet) || (activeTier === 'jee' && !allowJee)) {
        activeTier = '';
      }
      const scopedAllTiers = filterInlineMcqs(allChapterMcqs, canStep ? activeTopic : null, '');
      const visibleMcqs = activeTier ? scopedAllTiers.filter((m) => mcqTierOf(m, subjectId, cls.value) === activeTier) : scopedAllTiers;

      const tierCounts = { all: scopedAllTiers.length, foundation: 0, board: 0, neet: 0, jee: 0 };
      scopedAllTiers.forEach((m) => { const k = mcqTierOf(m, subjectId, cls.value); tierCounts[k] = (tierCounts[k] || 0) + 1; });

      const tierTabs = [
        ['', isHi ? 'सभी स्तर' : 'All Tiers'],
        ['foundation', isHi ? 'फ़ाउंडेशन' : 'Foundation'],
        ['board', isHi ? 'बोर्ड' : 'Board'],
        ...(allowNeet ? [['neet', 'NEET']] : []),
        ...(allowJee ? [['jee', 'JEE']] : []),
      ];

      clear(tierRail);
      for (const [key, label] of tierTabs) {
        const cnt = key === '' ? tierCounts.all : tierCounts[key];
        const isSel = activeTier === key;
        tierRail.appendChild(el('button', {
          type: 'button',
          class: `tier-seg-btn${isSel ? ' is-active' : ''}`,
          role: 'tab',
          'aria-selected': isSel ? 'true' : 'false',
          tabindex: isSel ? '0' : '-1',
          text: `${label} (${cnt})`,
          onclick: () => {
            inlineTierFilter = key;
            if (tierSel) tierSel.value = key;
            updateTierViewOnly();
          },
        }));
      }

      if (recallHeading) {
        recallHeading.textContent = canStep
          ? `${activeTopic.title} · (${visibleMcqs.length} MCQs)`
          : `${isHi ? 'अध्याय अभ्यास प्रश्न' : 'Chapter Recall Practice'} (${visibleMcqs.length} MCQs)`;
      }

      clear(recallBody);
      if (visibleMcqs.length === 0) {
        recallBody.appendChild(el('p', {
          class: 'muted',
          text: isHi
            ? 'इस टॉपिक और परीक्षा स्तर के लिए कोई प्रश्न नहीं मिला। अन्य स्तर चुनें या फुल CBT टेस्ट चलाएँ।'
            : 'No recall MCQs matched this topic & tier combination. Switch tier above or practice all chapter tiers.',
        }));
      } else {
        visibleMcqs.slice(0, 20).forEach((m, idx) => {
          recallBody.appendChild(buildMcqCard(m, idx, isHi, { showTopicCode: true, showYear: true, isUrduRtl }));
        });
      }
      renderMathInContainer(recallBody);
    }

    function updateTopicViewOnly() {
      if (!renderState) return;
      const { topics, isHi, isUrduRtl, stepperLabel, stepperPct, stepperFill, stepperModeBtn, pillBtns, notesTopicBody } = renderState;
      if (activeTopicIdx >= topics.length) activeTopicIdx = 0;
      const canStep = topicMode && topics.length > 1;
      const activeTopic = topics[activeTopicIdx] || topics[0];

      if (stepperLabel && stepperPct && stepperFill) {
        const pct = canStep ? Math.round(((activeTopicIdx + 1) / topics.length) * 100) : 100;
        stepperFill.style.width = `${pct}%`;
        stepperLabel.textContent = canStep
          ? (isHi ? `टॉपिक ${activeTopicIdx + 1} / ${topics.length}` : `Topic ${activeTopicIdx + 1} of ${topics.length}`)
          : (isHi ? `पूरा अध्याय (${topics.length} टॉपिक)` : `Full Chapter (${topics.length} Topics)`);
        stepperPct.textContent = `${pct}%`;
      }
      if (stepperModeBtn) {
        stepperModeBtn.textContent = canStep ? (isHi ? 'पूरा अध्याय स्क्रॉल' : 'Full Chapter Scroll') : (isHi ? 'टॉपिक-दर-टॉपिक मोड' : 'Topic-by-Topic Mode');
      }
      if (Array.isArray(pillBtns)) {
        pillBtns.forEach((btn, idx) => {
          const isSel = canStep && idx === activeTopicIdx;
          btn.classList.toggle('active', isSel);
          btn.setAttribute('aria-selected', isSel ? 'true' : 'false');
          btn.setAttribute('tabindex', (isSel || (!canStep && idx === 0)) ? '0' : '-1');
        });
      }

      if (notesTopicBody) {
        renderTopicBodyInto(notesTopicBody, topics, activeTopic, canStep, isHi, isUrduRtl);
      }
      renderRecallBodyInto(renderState);

      if (renderState.tabPanelCache.has('mcqs')) {
        if (activeChapterTab === 'mcqs' && lastChapterData) {
          renderInlineMcqsOnly(lastChapterData);
          renderState.mcqsDirty = false;
        } else {
          renderState.mcqsDirty = true;
        }
      }
    }

    function updateTierViewOnly() {
      if (!renderState) return;
      renderRecallBodyInto(renderState);
      if (renderState.tabPanelCache.has('mcqs')) {
        if (activeChapterTab === 'mcqs' && lastChapterData) {
          renderInlineMcqsOnly(lastChapterData);
          renderState.mcqsDirty = false;
        } else {
          renderState.mcqsDirty = true;
        }
      }
    }

    function renderChapter(payload) {
      clear(reader);
      const ch = payload.chapter || {};
      const isHi = medium === 'hi';
      const title = isHi ? (ch.titleHindi || ch.titleEnglish) : (ch.titleEnglish || ch.titleHindi);
      const extracted = extractTopics(ch, payload, isHi);
      const topics = extracted.topics;
      const isUrdu = extracted.isUrdu;
      const isUrduRtl = extracted.isUrduRtl;
      const subjectId = payload.subjectId || subj.value;

      syncTierFilterOptions(payload.class || cls.value, subjectId);

      if (isUrdu && typeof ctx().ensureUrduFontLoaded === 'function') {
        ctx().ensureUrduFontLoaded(subjectId);
      }

      if (activeTopicIdx >= topics.length) activeTopicIdx = 0;
      const canStep = topicMode && topics.length > 1;

      renderState = {
        ch,
        isHi,
        isUrdu,
        isUrduRtl,
        subjectId,
        topics,
        tabPanelCache: new Map(),
        tabBuilders: {},
        mcqsDirty: false,
        notesTopicBody: null,
        recallBody: null,
        tierRail: null,
        recallHeading: null,
        stepperLabel: null,
        stepperPct: null,
        stepperFill: null,
        stepperModeBtn: null,
        pillBtns: [],
      };

      // Chapter Header Banner + Section Tabs
      const chapterTabSpecs = [
        { key: 'fullnotes', label: isHi ? 'पूर्ण नोट्स' : 'Full Notes' },
        { key: 'keypoints', label: isHi ? 'मुख्य बिंदु' : 'Key Points' },
        { key: 'definitions', label: isHi ? 'परिभाषाएँ व तालिकाएँ' : 'Definitions & Tables' },
        { key: 'diagrams', label: isHi ? 'आरेख' : 'Diagrams' },
        { key: 'subjective', label: isHi ? 'लघु व दीर्घ उत्तरीय' : 'Short & Long Questions' },
        { key: 'expected2027', label: 'Expected 2027' },
        { key: 'mcqs', label: isHi ? 'सभी MCQs' : 'All MCQs' },
      ];
      const tabBar = el('div', { class: 'chapter-tabs', role: 'tablist', 'aria-label': 'Chapter sections' },
        ...chapterTabSpecs.map((spec) => {
          const isSel = activeChapterTab === spec.key;
          return el('button', {
            type: 'button',
            class: `tab-btn${isSel ? ' is-active' : ''}`,
            role: 'tab',
            'aria-selected': isSel ? 'true' : 'false',
            tabindex: isSel ? '0' : '-1',
            'data-chapter-tab': spec.key,
            text: spec.label,
            onclick: () => switchChapterTab(spec.key),
          });
        })
      );

      const unitLabel = isHi ? (ch.unitLabel || ch.unitLabelEn || '') : (ch.unitLabelEn || ch.unitLabel || '');
      const overviewText = isHi ? (ch.overview || ch.overviewEn || '') : (ch.overviewEn || ch.overview || '');
      const overviewNode = overviewText ? el('p', { class: 'muted', style: 'margin:0;' }) : null;
      if (overviewNode) renderSafeInline(overviewNode, overviewText);
      const headerRtl = isUrduRtl || (isUrdu && hasUrduScript(title));

      const marksBadge = ch.bsebMarksRange
        ? (isHi
          ? String(ch.bsebMarksRange).trim()
          : String(ch.bsebMarksRange).trim().replace(/अंक|نمبر/g, /^\s*1\s*(?:अंक|نمبر)\s*$/.test(String(ch.bsebMarksRange)) ? 'Mark' : 'Marks'))
        : '';

      reader.appendChild(el('div', { class: `card stack${headerRtl ? ' rtl-urdu' : ''}`, dir: headerRtl ? 'rtl' : null },
        el('div', { class: 'actions', style: 'justify-content:space-between;' },
          el('div', { class: 'actions' },
            el('span', { class: 'badge', dir: 'ltr', text: `${subjectId} · Ch ${payload.chapterId}${marksBadge ? ` · ${marksBadge}` : ''}` }),
            unitLabel ? el('span', { class: 'badge badge-spark', text: unitLabel }) : null
          ),
          el('span', { class: 'muted', dir: 'ltr', text: `${topics.length} ${isHi ? 'टॉपिक' : 'Topics'} · ${Array.isArray(ch.mcqs) ? ch.mcqs.length : 0} MCQs` })
        ),
        el('h2', { text: title || `Chapter ${payload.chapterId}` }),
        overviewNode,
        tabBar
      ));

      // Topic-by-Topic Progress Strip
      if (topics.length > 1) {
        const pct = canStep ? Math.round(((activeTopicIdx + 1) / topics.length) * 100) : 100;
        const fill = el('div', { class: 'topic-progress-fill' });
        fill.style.width = `${pct}%`;
        const stepperLabelEl = el('span', { text: canStep ? (isHi ? `टॉपिक ${activeTopicIdx + 1} / ${topics.length}` : `Topic ${activeTopicIdx + 1} of ${topics.length}`) : (isHi ? `पूरा अध्याय (${topics.length} टॉपिक)` : `Full Chapter (${topics.length} Topics)`) });
        const stepperPctEl = el('span', { class: 'topic-step-pct', dir: 'ltr', text: `${pct}%` });
        const stepperModeBtnEl = el('button', {
          type: 'button',
          class: 'btn btn-sm',
          text: canStep ? (isHi ? 'पूरा अध्याय स्क्रॉल' : 'Full Chapter Scroll') : (isHi ? 'टॉपिक-दर-टॉपिक मोड' : 'Topic-by-Topic Mode'),
          onclick: () => {
            topicMode = !topicMode;
            if (modeBtn) {
              modeBtn.textContent = topicMode ? (isHi ? 'टॉपिक-दर-टॉपिक' : 'Topic-by-Topic') : (isHi ? 'पूरा अध्याय' : 'Full Chapter');
              modeBtn.setAttribute('aria-pressed', topicMode ? 'true' : 'false');
            }
            updateTopicViewOnly();
          },
        });

        renderState.stepperLabel = stepperLabelEl;
        renderState.stepperPct = stepperPctEl;
        renderState.stepperFill = fill;
        renderState.stepperModeBtn = stepperModeBtnEl;

        const pillRail = el('div', {
          class: 'topic-pills-rail',
          role: 'tablist',
          'aria-label': 'Chapter topics',
          dir: isUrduRtl ? 'rtl' : null,
        });
        topics.forEach((t, idx) => {
          const cleanTitle = t.title.replace(/^\d+\.(?!\d)\s*/, '').replace(/^\d+\.(?!\d)\s*/, '').trim() || t.title;
          const shortTitle = cleanTitle.length > 34 ? `${cleanTitle.slice(0, 34)}…` : cleanTitle;
          const isSel = canStep && idx === activeTopicIdx;
          const pillBtn = el('button', {
            type: 'button',
            class: `topic-pill-btn${isSel ? ' active' : ''}`,
            role: 'tab',
            'aria-selected': isSel ? 'true' : 'false',
            tabindex: (isSel || (!canStep && idx === 0)) ? '0' : '-1',
            title: t.title,
            text: `${idx + 1}. ${shortTitle}`,
            onclick: () => {
              topicMode = true;
              activeTopicIdx = idx;
              if (modeBtn) {
                modeBtn.textContent = isHi ? 'टॉपिक-दर-टॉपिक' : 'Topic-by-Topic';
                modeBtn.setAttribute('aria-pressed', 'true');
              }
              updateTopicViewOnly();
            },
          });
          renderState.pillBtns.push(pillBtn);
          pillRail.appendChild(pillBtn);
        });

        reader.appendChild(el('div', { class: `topic-stepper-card${isUrduRtl ? ' rtl-urdu' : ''}`, dir: isUrduRtl ? 'rtl' : null },
          el('div', { class: 'topic-stepper-top' },
            el('div', { class: 'topic-stepper-label' }, stepperLabelEl, stepperPctEl),
            stepperModeBtnEl
          ),
          el('div', { class: 'topic-progress-track' }, fill),
          pillRail
        ));
      }

      // Lazy tab builders: only the active tab is constructed immediately; others build on first click & memoize
      renderState.tabBuilders = {
        fullnotes: () => {
          const activeTopic = topics[activeTopicIdx] || topics[0];
          const stepActive = topicMode && topics.length > 1;
          const topicBody = el('div', { id: 'notesTopicBody' });
          const proseCard = el('div', {
            class: `card notes-prose chapter-panel${isUrduRtl ? ' rtl-urdu urdu-text' : ''}`,
            role: 'tabpanel',
            'data-chapter-tab': 'fullnotes',
            hidden: false,
            dir: isUrduRtl ? 'rtl' : null,
            lang: isUrduRtl ? 'ur' : medium,
          }, topicBody);

          const tierRail = el('div', { class: 'tier-seg-rail', role: 'tablist', 'aria-label': 'Recall Tier Filter', dir: 'ltr' });
          const recallHeading = el('h3', { style: 'margin:0;' });
          const recallBody = el('div', { class: 'stack' });
          const recallShell = el('section', {
            class: `inline-recall-shell chapter-panel${isUrduRtl ? ' rtl-urdu' : ''}`,
            role: 'tabpanel',
            'data-chapter-tab': 'fullnotes',
            dir: isUrduRtl ? 'rtl' : null,
          },
            el('div', { class: 'section-head', style: 'margin-bottom:4px;' },
              el('div', {},
                el('p', { class: 'eyebrow', text: isHi ? 'इनलाइन रिकॉल जाँच' : 'Inline Topic Recall Check' }),
                recallHeading
              ),
              tierRail
            ),
            recallBody
          );

          renderState.notesTopicBody = topicBody;
          renderState.tierRail = tierRail;
          renderState.recallHeading = recallHeading;
          renderState.recallBody = recallBody;

          renderTopicBodyInto(topicBody, topics, activeTopic, stepActive, isHi, isUrduRtl);
          renderRecallBodyInto(renderState);
          return [proseCard, recallShell];
        },
        keypoints: () => [renderKeyPointsSection(ch, isHi, isUrduRtl)].filter(Boolean),
        definitions: () => [renderDefinitionsSection(ch, isHi, isUrduRtl), renderTablesSection(ch, isHi, isUrduRtl)].filter(Boolean),
        diagrams: () => [renderDiagramSection(ch, isHi, isUrduRtl)].filter(Boolean),
        subjective: () => [renderSubjectiveSection(ch, isHi, isUrduRtl)].filter(Boolean),
        expected2027: () => [renderExpected2027Section(ch, isHi, isUrduRtl)].filter(Boolean),
        mcqs: () => [renderAllMcqsSection(ch, isHi, isUrduRtl)].filter(Boolean),
      };

      switchChapterTab(activeChapterTab);
    }

    async function refreshSubjectsForClass(preferredSubject = '') {
      if (subjectsAbort) subjectsAbort.abort();
      subjectsAbort = new AbortController();
      try {
        const res = await api(`/api/subjects?class=${encodeURIComponent(cls.value)}&compact=1`, { signal: subjectsAbort.signal });
        const list = res.subjects || [];
        if (list.length > 0) {
          const prev = preferredSubject || subj.value;
          const isNeetJee = cls.value === 'neet_jee';
          clear(subj);
          for (const s of list) {
            const isBareBseb12 = isNeetJee && /^(physics|chemistry|mathematics|biology)$/.test(String(s.i || ''));
            const enName = isBareBseb12 && !String(s.e || '').includes('BSEB') ? `${s.e || s.h} (Class 12 · BSEB)` : (s.e || s.h);
            const hiName = isBareBseb12 && !String(s.h || '').includes('BSEB') ? `${s.h || s.e} (कक्षा 12 · BSEB)` : (s.h || s.e);
            const label = medium === 'hi' ? `${hiName} (${enName || s.i})` : enName;
            subj.appendChild(el('option', { value: s.i, text: label }));
          }
          const wanted = String(prev || '').trim().toLowerCase();
          let resolved = Array.from(subj.options).some((o) => o.value === prev) ? prev : '';
          if (!resolved && wanted) {
            const exact = list.find((s) => String(s.i || '').toLowerCase() === wanted);
            const prefixed = exact || list.find((s) => String(s.i || '').toLowerCase().startsWith(wanted));
            if (prefixed) resolved = prefixed.i;
          }
          if (resolved) subj.value = resolved;
        }
        syncTierFilterOptions(cls.value, subj.value);
        ctx().ensureUrduFontLoaded?.(subj.value);
      } catch (_e) { /* keep existing options */ }
    }

    async function refreshChaptersAndTopics(preferredCh = '', preferredTopic = '') {
      if (taxonomyAbort) taxonomyAbort.abort();
      taxonomyAbort = new AbortController();
      try {
        const tax = await api(`/api/taxonomy?class=${encodeURIComponent(cls.value)}&subject=${encodeURIComponent(subj.value)}&compact=1`, { signal: taxonomyAbort.signal });
        const chaptersMap = tax.chapters || {};
        currentChaptersMeta = Array.isArray(tax.chaptersMeta) ? tax.chaptersMeta : [];

        const prevCh = preferredCh || chSel.value || '1';
        clear(chSel);
        if (currentChaptersMeta.length > 0) {
          for (const cm of currentChaptersMeta) {
            const chLabel = medium === 'hi' ? (cm.titleHi || cm.titleEn) : (cm.titleEn || cm.titleHi);
            chSel.appendChild(el('option', { value: String(cm.id), text: `Ch ${cm.id}: ${chLabel}` }));
          }
        } else {
          const chKeys = Object.keys(chaptersMap);
          for (const k of (chKeys.length ? chKeys : ['1'])) {
            chSel.appendChild(el('option', { value: k, text: `Chapter ${k}` }));
          }
        }
        if (Array.from(chSel.options).some((o) => o.value === String(prevCh))) {
          chSel.value = String(prevCh);
        }

        const prevTopic = preferredTopic || topicSel.value || '';
        clear(topicSel);
        topicSel.appendChild(el('option', { value: '', text: medium === 'hi' ? 'सभी टॉपिक' : 'All Topics' }));
        const topicList = chaptersMap[chSel.value] || [];
        for (const t of topicList) {
          topicSel.appendChild(el('option', {
            value: t.id,
            text: `${t.code || ''} ${medium === 'hi' ? (t.titleHi || t.titleEn) : (t.titleEn || t.titleHi)}`,
          }));
        }
        if (prevTopic && Array.from(topicSel.options).some((o) => o.value === prevTopic)) {
          topicSel.value = prevTopic;
        }
      } catch (_e) { /* keep defaults */ }
    }

    // Phase 8.4: remember where the learner left off so the dashboard can offer a continue entry.
    function saveContinuePosition() {
      if (!lastChapterData) return;
      const ch = lastChapterData.chapter || {};
      const pos = {
        classId: cls.value,
        subjectId: subj.value,
        chapterId: chSel.value || '1',
        chapterTitle: ch.titleEnglish || ch.titleHindi || `Chapter ${chSel.value || '1'}`,
        subjectHindi: subj.options[subj.selectedIndex]?.textContent || subj.value,
        lang: medium,
        scroll: window.scrollY,
        ts: Date.now()
      };
      try { localStorage.setItem('abhyas_continue', JSON.stringify(pos)); } catch { /* ignore */ }
    }

    async function loadChapter() {
      if (chapterAbort) chapterAbort.abort();
      chapterAbort = new AbortController();
      const { signal } = chapterAbort;
      const reqLang = medium;
      ctx().ensureUrduFontLoaded?.(subj.value);
      setStatus('notesStatus', reqLang === 'hi' ? 'अध्याय लोड हो रहा है...' : 'Loading chapter...');
      try {
        const qs = new URLSearchParams({
          class: cls.value,
          subject: subj.value,
          id: chSel.value || '1',
          lang: reqLang,
        });
        if (topicSel.value) {
          qs.set('topicId', topicSel.value);
          loadedWithTopicFilter = true;
        } else {
          loadedWithTopicFilter = false;
        }
        const data = await api(`/api/chapter?${qs.toString()}`, { signal });
        if (signal.aborted) return;
        lastChapterData = data;
        saveContinuePosition();
        lastChapterLang = reqLang;
        activeTopicIdx = 0;
        activeChapterTab = 'fullnotes';
        renderChapter(data);
        syncBookmarkBtnState();
        updateFilterSummary();
        setFilterCollapsed(true);
        setStatus('notesStatus', medium === 'hi' ? 'नोट्स व टॉपिक अभ्यास लोड हुए।' : 'Chapter & topic recall loaded.', 'ok');
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        clear(reader);
        reader.appendChild(el('div', { class: 'card empty-state', text: err.message }));
        setStatus('notesStatus', err.message, 'error');
      }
    }

    document.getElementById('loadChapterBtn')?.addEventListener('click', loadChapter);
    cls.addEventListener('change', async () => {
      await refreshSubjectsForClass();
      await refreshChaptersAndTopics('1');
      await loadChapter();
    });
    subj.addEventListener('change', async () => {
      syncTierFilterOptions(cls.value, subj.value);
      await refreshChaptersAndTopics('1');
      await loadChapter();
    });
    chSel.addEventListener('change', async () => {
      await refreshChaptersAndTopics(chSel.value);
      await loadChapter();
    });
    topicSel.addEventListener('change', async () => {
      if (loadedWithTopicFilter || !lastChapterData) {
        await loadChapter();
      } else {
        updateTopicViewOnly();
      }
    });
    tierSel.addEventListener('change', () => {
      inlineTierFilter = tierSel.value;
      if (lastChapterData) updateTierViewOnly();
    });
    modeBtn?.addEventListener('click', () => {
      topicMode = !topicMode;
      modeBtn.textContent = topicMode ? (medium === 'hi' ? 'टॉपिक-दर-टॉपिक' : 'Topic-by-Topic') : (medium === 'hi' ? 'पूरा अध्याय' : 'Full Chapter');
      modeBtn.setAttribute('aria-pressed', topicMode ? 'true' : 'false');
      if (lastChapterData) updateTopicViewOnly();
    });

    document.getElementById('langToggleBtn')?.addEventListener('click', () => {
      medium = medium === 'hi' ? 'en' : 'hi';
      try { localStorage.setItem('abhyas_lang', medium); } catch { /* ignore */ }
      applyGlobalLang();
      window.dispatchEvent(new CustomEvent('abhyas:lang', { detail: { lang: medium } }));
    });
    document.getElementById('notesPrintBtn')?.addEventListener('click', () => { window.print(); });
    window.addEventListener('abhyas:lang', async () => {
      syncLangBtn();
      await Promise.all([
        refreshSubjectsForClass(),
        refreshChaptersAndTopics(chSel.value),
      ]);
        if (lastChapterData) {
          if (lastChapterLang !== medium) {
            await loadChapter();
          } else {
            renderChapter(lastChapterData);
            syncBookmarkBtnState();
          }
        }
      updateFilterSummary();
    });

    window.addEventListener('abhyas:auth', refreshUserBookmarks);

    document.getElementById('bookmarkChapterBtn')?.addEventListener('click', async () => {
      if (!authToken && !currentUser) { openAuthModal(); return; }
      if (!lastChapterData) return;
      const ch = lastChapterData.chapter || {};
      const itemKey = `${lastChapterData.class}:${lastChapterData.subjectId}:${lastChapterData.chapterId}`;
      const isCurrentlySaved = bookmarkedKeys.has(itemKey);
      const isHi = medium === 'hi';
      try {
        if (isCurrentlySaved) {
          await api('/api/progress/sync', {
            method: 'POST',
            body: { removeBookmarks: [itemKey] },
          });
          bookmarkedKeys.delete(itemKey);
          syncBookmarkBtnState();
          toast(isHi ? 'बुकमार्क हटाया गया।' : 'Bookmark removed.', 'info');
          setStatus('notesStatus', isHi ? 'बुकमार्क हटाया गया।' : 'Bookmark removed from your account.', 'ok');
        } else {
          await api('/api/progress/sync', {
            method: 'POST',
            body: {
              bookmarks: [{
                itemKey,
                classId: lastChapterData.class,
                subjectId: lastChapterData.subjectId,
                chapterId: lastChapterData.chapterId,
                title: ch.titleEnglish || ch.titleHindi || `Chapter ${lastChapterData.chapterId}`,
              }],
            },
          });
          bookmarkedKeys.add(itemKey);
          syncBookmarkBtnState();
          toast(isHi ? 'अध्याय बुकमार्क किया गया।' : 'Chapter bookmarked.', 'ok');
          setStatus('notesStatus', isHi ? 'अध्याय आपके खाते में बुकमार्क किया गया।' : 'Chapter bookmarked to your account.', 'ok');
        }
      } catch (err) {
        setStatus('notesStatus', err.message, 'error');
      }
    });

    // Keep the resume position fresh as the learner reads (scroll + chapter).
    let continueSaveTimer = null;
    function saveContinuePositionNow() {
      if (!lastChapterData) return;
      try {
        const pos = JSON.parse(localStorage.getItem('abhyas_continue') || '{}');
        pos.scroll = window.scrollY;
        pos.ts = Date.now();
        localStorage.setItem('abhyas_continue', JSON.stringify(pos));
      } catch { /* ignore */ }
    }
    const saveContinueOnScroll = () => {
      if (!lastChapterData) return;
      if (continueSaveTimer) clearTimeout(continueSaveTimer);
      continueSaveTimer = setTimeout(saveContinuePositionNow, 800);
    };
    window.addEventListener('scroll', saveContinueOnScroll, { passive: true });
    document.addEventListener('visibilitychange', saveContinuePositionNow);

    (async () => {
      await Promise.all([
        refreshSubjectsForClass(urlSubj),
        refreshUserBookmarks(),
      ]);
      await refreshChaptersAndTopics(urlCh || '1', urlTopic);
      await loadChapter();
    })();
  }

  if (document.readyState !== 'loading' && document.body?.dataset?.page === 'notes' && window.AbhyasApp) {
    initNotes();
  }

  // ---------------- CBT Exam ----------------
