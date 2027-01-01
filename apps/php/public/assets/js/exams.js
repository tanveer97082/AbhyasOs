'use strict';

(() => {
  const app = window.AbhyasApp;
  if (!app) return;

  const { el, clear, setStatus, sanitizeHtmlToFragment, renderMathInContainer, ensureKatexLoaded, getLang } = app;

  const CATEGORY_GROUPS = [
    {
      id: 'all',
      labelEn: 'All',
      labelHi: 'सभी',
      match: () => true,
    },
    {
      id: 'under10',
      labelEn: 'Under-10 Entrance',
      labelHi: 'कक्षा 10 से कम प्रवेश',
      match: (e) => Array.isArray(e.targetClasses) && e.targetClasses.some((c) => Number(c) <= 9),
    },
    {
      id: 'defense',
      labelEn: 'Sainik / RMS / RIMC / JNVST / Simutala',
      labelHi: 'सैनिक / RMS / RIMC / नवोदय / सिमुलतला',
      ids: new Set(['sainik', 'sainik-class9', 'rms', 'rms-class9', 'rimc', 'jnvst', 'simutala', 'simutala-class9']),
      match: function (e) { return this.ids.has(e.examId); },
    },
    {
      id: 'madarsa',
      labelEn: 'Bihar Madarsa Board',
      labelHi: 'बिहार मदरसा बोर्ड',
      ids: new Set(['madarsa-munshi', 'madarsa-maulvi', 'madarsa-alim', 'madarsa-kamil']),
      match: function (e) { return this.ids.has(e.examId); },
    },
    {
      id: 'cisce',
      labelEn: 'ICSE / ISC',
      labelHi: 'ICSE / ISC',
      ids: new Set(['icse-class10', 'isc-class11', 'isc-class12']),
      match: function (e) { return this.ids.has(e.examId); },
    },
    {
      id: 'other',
      labelEn: 'AMU / JMI / EMRS / KVS / NTSE / Olympiad',
      labelHi: 'AMU / JMI / EMRS / KVS / NTSE / ओलंपियाड',
      ids: new Set(['amu', 'amu-class9', 'amu-class11', 'jmi', 'jmi-class9', 'jmi-class11', 'emrs', 'kvs', 'ntse', 'olympiad', 'islamic']),
      match: function (e) { return this.ids.has(e.examId); },
    },
  ];

  const state = {
    allExams: [],
    category: 'all',
    classFilter: '',
    search: '',
    sort: 'date',
    // Drawer state
    activeExamId: null,
    activeOverview: null,
    activeSummaries: [],
    activeSubjectId: null,
    activeSection: 'notes',
    activeChapterId: 1,
    overviewCache: new Map(),
    sectionCache: new Map(),
    chapterCache: new Map(),
    quizAnswers: new Map(),
  };

  const dom = {
    eyebrow: document.getElementById('examsEyebrow'),
    title: document.getElementById('examsPageTitle'),
    subtitle: document.getElementById('examsPageSubtitle'),
    countBadge: document.getElementById('examsCountBadge'),
    categoryTabs: document.getElementById('examsCategoryTabs'),
    searchLabel: document.getElementById('examsSearchLabel'),
    searchInput: document.getElementById('examsSearchInput'),
    classLabel: document.getElementById('examsClassLabel'),
    classFilter: document.getElementById('examsClassFilter'),
    sortLabel: document.getElementById('examsSortLabel'),
    sortSelect: document.getElementById('examsSortSelect'),
    status: document.getElementById('examsStatus'),
    grid: document.getElementById('examsGrid'),
    backdrop: document.getElementById('examDrawerBackdrop'),
    panel: document.getElementById('examDrawerPanel'),
    closeBtn: document.getElementById('examDrawerCloseBtn'),
    drawerTier: document.getElementById('examDrawerTier'),
    drawerCountdown: document.getElementById('examDrawerCountdown'),
    drawerTitle: document.getElementById('examDrawerTitle'),
    drawerDesc: document.getElementById('examDrawerDesc'),
    drawerMeta: document.getElementById('examDrawerMeta'),
    subjectRail: document.getElementById('examSubjectRail'),
    drawerBody: document.getElementById('examDrawerBody'),
    tabNotes: document.getElementById('examTabNotes'),
    tabPyq: document.getElementById('examTabPyq'),
    tabTests: document.getElementById('examTabTests'),
    tabRev: document.getElementById('examTabRev'),
  };

  let searchTimer = null;

  function isHi() {
    return false;
  }

  function formatSubjectName(sid) {
    return String(sid || '')
      .split('-')
      .filter(Boolean)
      .map((part) => {
        if (part === 'gk') return 'GK';
        return part.charAt(0).toUpperCase() + part.slice(1);
      })
      .join(' ');
  }

  function formatClasses(classes) {
    if (!Array.isArray(classes) || classes.length === 0) return '';
    if (classes.length > 4) {
      return (isHi() ? 'कक्षा ' : 'Class ') + classes[0] + '–' + classes[classes.length - 1];
    }
    return (isHi() ? 'कक्षा ' : 'Class ') + classes.join(', ');
  }

  function countdownInfo(daysRemaining) {
    const hi = isHi();
    if (daysRemaining === null || daysRemaining === undefined || Number.isNaN(Number(daysRemaining))) {
      return { text: hi ? 'तिथि शीघ्र' : 'Date TBA', cls: 'exams-cd-badge is-past' };
    }
    const d = Number(daysRemaining);
    if (d < 0) {
      return { text: hi ? 'संपन्न' : 'Completed', cls: 'exams-cd-badge is-past' };
    }
    if (d === 0) {
      return { text: hi ? 'आज परीक्षा' : 'Today!', cls: 'exams-cd-badge is-soon' };
    }
    const cls = d <= 45 ? 'exams-cd-badge is-soon' : 'exams-cd-badge';
    return { text: hi ? `${d} दिन शेष` : `${d}d left`, cls };
  }

  function tierLabel(tier) {
    const hi = isHi();
    switch (String(tier || '').toLowerCase()) {
      case 'foundation': return hi ? 'फ़ाउंडेशन' : 'Foundation';
      case 'competitive': return hi ? 'प्रतियोगी' : 'Competitive';
      case 'board': return hi ? 'बोर्ड' : 'Board';
      default: return String(tier || 'Exam');
    }
  }

  function applyStaticLabels() {
    const hi = isHi();
    if (dom.eyebrow) dom.eyebrow.textContent = hi ? 'AbhyasOS v2 · प्रवेश, प्रतियोगी व अन्य बोर्ड' : 'AbhyasOS v2 · Entrance, Competitive & Additional Boards';
    if (dom.title) dom.title.textContent = hi ? 'प्रवेश व बोर्ड परीक्षाएँ' : 'Entrance & Board Exams';
    if (dom.subtitle) dom.subtitle.textContent = hi
      ? 'सभी 26 परीक्षाओं के लाइव 2027 काउंटडाउन, अध्याय-वार नोट्स, PYQ, अभ्यास टेस्ट और रिवीजन शीट देखें।'
      : 'Browse all 26 exams with live 2027 countdowns, chapter-wise notes, PYQs, practice tests, and revision sheets.';
    if (dom.searchLabel) dom.searchLabel.textContent = hi ? 'परीक्षा खोजें' : 'Search exams';
    if (dom.searchInput) dom.searchInput.placeholder = hi ? 'उदा. JNVST, सैनिक, मदरसा, ICSE, AMU, NTSE' : 'e.g. JNVST, Sainik, Madarsa, ICSE, AMU, NTSE';
    if (dom.classLabel) dom.classLabel.textContent = hi ? 'कक्षा' : 'Class';
    if (dom.sortLabel) dom.sortLabel.textContent = hi ? 'क्रम' : 'Sort';
    if (dom.tabNotes) dom.tabNotes.textContent = hi ? 'नोट्स' : 'Notes';
    if (dom.tabPyq) dom.tabPyq.textContent = hi ? 'PYQ' : 'PYQs';
    if (dom.tabTests) dom.tabTests.textContent = hi ? 'टेस्ट' : 'Tests';
    if (dom.tabRev) dom.tabRev.textContent = hi ? 'रिवीजन' : 'Revision';
  }

  const FETCH_TIMEOUT_MS = 15000;
  const FETCH_RETRY_MAX_ATTEMPTS = 3;
  const FETCH_RETRY_BASE_MS = 800;

  async function fetchJson(url) {
    let lastErr = null;
    for (let attempt = 1; attempt <= FETCH_RETRY_MAX_ATTEMPTS; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
      try {
        const res = await fetch(url, { headers: { Accept: 'application/json' }, signal: controller.signal });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data || data.ok === false) {
          throw new Error((data && data.error) || `HTTP ${res.status}`);
        }
        return data;
      } catch (err) {
        lastErr = err;
        if (
          attempt < FETCH_RETRY_MAX_ATTEMPTS
          && (err.name === 'AbortError' || /Failed to fetch/.test(err.message) || !navigator.onLine)
        ) {
          await new Promise((r) => setTimeout(r, FETCH_RETRY_BASE_MS * Math.pow(2, attempt - 1)));
          continue;
        }
        throw err;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastErr;
  }

  function renderCategoryTabs() {
    if (!dom.categoryTabs) return;
    clear(dom.categoryTabs);
    const hi = isHi();

    for (const cat of CATEGORY_GROUPS) {
      const count = state.allExams.filter((e) => cat.match(e)).length;
      const btn = el('button', {
        type: 'button',
        class: `exams-cat-pill${state.category === cat.id ? ' is-active' : ''}`,
        role: 'tab',
        'aria-selected': state.category === cat.id ? 'true' : 'false',
        text: `${hi ? cat.labelHi : cat.labelEn} (${count})`,
        onclick: () => {
          state.category = cat.id;
          renderCategoryTabs();
          renderExamGrid();
        },
      });
      dom.categoryTabs.appendChild(btn);
    }
  }

  function filteredExams() {
    const cat = CATEGORY_GROUPS.find((c) => c.id === state.category) || CATEGORY_GROUPS[0];
    const q = state.search.trim().toLowerCase();
    const cls = state.classFilter ? Number(state.classFilter) : null;

    const list = state.allExams.filter((exam) => {
      if (!cat.match(exam)) return false;
      if (cls !== null && (!Array.isArray(exam.targetClasses) || !exam.targetClasses.map(Number).includes(cls))) {
        return false;
      }
      if (q) {
        const hay = `${exam.examId || ''} ${exam.title || ''} ${exam.titleHi || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (state.sort === 'title') {
        const ta = isHi() ? (a.titleHi || a.title || '') : (a.title || '');
        const tb = isHi() ? (b.titleHi || b.title || '') : (b.title || '');
        return String(ta).localeCompare(String(tb));
      }
      if (state.sort === 'notes') {
        return Number(b.counts?.notes || 0) - Number(a.counts?.notes || 0);
      }
      const da = a.examDate || '9999-12-31';
      const db = b.examDate || '9999-12-31';
      return String(da).localeCompare(String(db));
    });

    return list;
  }

  function renderExamGrid() {
    if (!dom.grid) return;
    clear(dom.grid);
    const hi = isHi();
    const list = filteredExams();

    if (dom.countBadge) {
      dom.countBadge.textContent = hi ? `${list.length} परीक्षाएँ` : `${list.length} Exam${list.length === 1 ? '' : 's'}`;
    }

    if (list.length === 0) {
      dom.grid.appendChild(el('div', {
        class: 'card empty-state',
        style: 'grid-column: 1 / -1;',
        text: hi ? 'चुने हुए फ़िल्टर से कोई परीक्षा नहीं मिली।' : 'No exams match your current filters.',
      }));
      return;
    }

    for (const exam of list) {
      const cd = countdownInfo(exam.daysRemaining);
      const counts = exam.counts || {};
      const titleText = hi ? (exam.titleHi || exam.title || exam.examId) : (exam.title || exam.examId);
      const secondaryTitle = hi ? (exam.title || '') : (exam.titleHi || '');

      const card = el('button', {
        type: 'button',
        class: 'card subject-card exams-card',
        onclick: (e) => openExamDrawer(exam.examId, e.currentTarget),
      },
        el('div', { class: 'exams-card-head' },
          el('span', { class: 'exams-tier-badge', text: tierLabel(exam.tier) }),
          el('span', { class: cd.cls, text: cd.text }),
        ),
        el('h3', { class: 'exams-card-title', text: titleText }),
        secondaryTitle ? el('p', { class: 'muted', style: 'margin:0; font-size:12.5px;', text: secondaryTitle }) : null,
        el('div', { class: 'actions', style: 'gap:6px; margin-top:2px;' },
          el('span', { class: 'badge', text: formatClasses(exam.targetClasses) }),
          exam.examDate ? el('span', { class: 'muted', style: 'font-size:12px;', text: `📅 ${exam.examDate}` }) : null,
        ),
        el('div', { class: 'exams-card-meta' },
          el('span', { text: `${counts.subjects ?? exam.subjectCount ?? 0} ${hi ? 'विषय' : 'subjects'}` }),
          el('span', { text: `· ${counts.notes ?? 0} ${hi ? 'अध्याय' : 'chapters'}` }),
          el('span', { text: `· ${counts.pyqSets ?? 0} PYQ` }),
          el('span', { text: `· ${counts.testSets ?? 0} ${hi ? 'टेस्ट' : 'tests'}` }),
        ),
      );
      dom.grid.appendChild(card);
    }
  }

  async function loadExams() {
    setStatus(dom.status, isHi() ? 'परीक्षा सूची लोड हो रही है…' : 'Loading exams…');
    try {
      const data = await fetchJson('/api/exams');
      state.allExams = Array.isArray(data.exams) ? data.exams : [];
      setStatus(dom.status, '');
      renderCategoryTabs();
      renderExamGrid();
    } catch (err) {
      setStatus(dom.status, (isHi() ? 'परीक्षाएँ लोड करने में त्रुटि: ' : 'Failed to load exams: ') + err.message, 'error');
    }
  }

  function setDrawerTabActive(section) {
    state.activeSection = section;
    const map = [
      [dom.tabNotes, 'notes'],
      [dom.tabPyq, 'pyqSets'],
      [dom.tabTests, 'testSets'],
      [dom.tabRev, 'revisionSheets'],
    ];
    for (const [btn, key] of map) {
      if (!btn) continue;
      const active = key === section;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    }
  }

  function renderDrawerHeader() {
    const ov = state.activeOverview;
    if (!ov) return;
    const hi = isHi();
    const cd = countdownInfo(ov.daysRemaining);

    if (dom.drawerTier) dom.drawerTier.textContent = tierLabel(ov.tier);
    if (dom.drawerCountdown) {
      dom.drawerCountdown.textContent = cd.text;
      dom.drawerCountdown.className = cd.cls;
    }
    if (dom.drawerTitle) dom.drawerTitle.textContent = hi ? (ov.titleHi || ov.title) : (ov.title || ov.examId);
    if (dom.drawerDesc) dom.drawerDesc.textContent = hi ? (ov.descriptionHi || ov.description || '') : (ov.description || '');

    if (dom.drawerMeta) {
      clear(dom.drawerMeta);
      const clsTxt = formatClasses(ov.targetClasses);
      if (clsTxt) dom.drawerMeta.appendChild(el('span', { class: 'badge', text: clsTxt }));
      if (ov.examDate) dom.drawerMeta.appendChild(el('span', { class: 'badge', text: `${hi ? 'तिथि' : 'Date'}: ${ov.examDate}` }));
      if (ov.totalMarks) dom.drawerMeta.appendChild(el('span', { class: 'badge', text: `${ov.totalMarks} ${hi ? 'अंक' : 'marks'}` }));
      if (ov.durationMinutes) dom.drawerMeta.appendChild(el('span', { class: 'badge', text: `${ov.durationMinutes} ${hi ? 'मिनट' : 'min'}` }));
      if (ov.counts) {
        dom.drawerMeta.appendChild(el('span', {
          class: 'badge is-ok',
          text: `${ov.counts.notes} ${hi ? 'नोट्स' : 'notes'} · ${ov.counts.pyqMcqs} PYQ MCQ · ${ov.counts.testMcqs} ${hi ? 'टेस्ट MCQ' : 'test MCQ'}`,
        }));
      }
    }
  }

  function renderSubjectRail() {
    if (!dom.subjectRail) return;
    clear(dom.subjectRail);
    for (const s of state.activeSummaries) {
      const active = s.subjectId === state.activeSubjectId;
      dom.subjectRail.appendChild(el('button', {
        type: 'button',
        class: `topic-pill-btn${active ? ' active' : ''}`,
        role: 'tab',
        'aria-selected': active ? 'true' : 'false',
        text: `${formatSubjectName(s.subjectId)} (${s.chapterCount})`,
        onclick: () => {
          if (state.activeSubjectId === s.subjectId) return;
          state.activeSubjectId = s.subjectId;
          const firstCh = Array.isArray(s.chapters) && s.chapters[0] ? s.chapters[0].chapterId : 1;
          state.activeChapterId = firstCh;
          renderSubjectRail();
          loadActiveSection();
        },
      }));
    }
  }

  function activeSubjectSummary() {
    return state.activeSummaries.find((s) => s.subjectId === state.activeSubjectId) || null;
  }

  async function openExamDrawer(examId, triggerEl) {
    state.activeExamId = examId;
    state.activeSection = 'notes';
    setDrawerTabActive('notes');

    // Save the triggering element so focus can be restored on close (a11y).
    state._drawerTrigger = triggerEl || document.activeElement;
    if (state._drawerTrigger) {
      state._drawerTrigger.setAttribute('aria-expanded', 'true');
    }

    if (dom.backdrop) {
      dom.backdrop.hidden = false;
      dom.backdrop.setAttribute('aria-hidden', 'false');
    }
    document.body.style.overflow = 'hidden';

    // Focus trap: keep Tab cycling inside the drawer while open.
    const focusables = dom.backdrop ? dom.backdrop.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])') : [];
    if (focusables.length) {
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const trap = (ev) => {
        if (ev.key !== 'Tab') return;
        if (ev.shiftKey) {
          if (document.activeElement === first || document.activeElement === dom.backdrop) { ev.preventDefault(); last.focus(); }
        } else if (document.activeElement === last) {
          ev.preventDefault(); first.focus();
        }
      };
      dom.backdrop.addEventListener('keydown', trap, true);
      state._drawerTrap = trap;
    }
    const firstFocus = dom.backdrop ? (dom.backdrop.querySelector('button:not([disabled]), [href], input, select, textarea') || dom.closeBtn) : null;
    if (firstFocus) setTimeout(() => firstFocus.focus(), 20);

    if (dom.drawerTitle) dom.drawerTitle.textContent = isHi() ? 'लोड हो रहा है…' : 'Loading…';
    if (dom.drawerDesc) dom.drawerDesc.textContent = '';
    if (dom.drawerMeta) clear(dom.drawerMeta);
    if (dom.subjectRail) clear(dom.subjectRail);
    if (dom.drawerBody) {
      clear(dom.drawerBody);
      dom.drawerBody.appendChild(el('p', { class: 'muted', text: isHi() ? 'परीक्षा विवरण लोड हो रहा है…' : 'Loading exam overview…' }));
    }

    try {
      let data = state.overviewCache.get(examId);
      if (!data) {
        data = await fetchJson(`/api/exams/${encodeURIComponent(examId)}`);
        state.overviewCache.set(examId, data);
      }
      if (state.activeExamId !== examId) return;

      state.activeOverview = data.exam || null;
      state.activeSummaries = Array.isArray(data.subjectSummaries) ? data.subjectSummaries : [];
      const firstSubj = state.activeSummaries[0] || null;
      state.activeSubjectId = firstSubj ? firstSubj.subjectId : null;
      state.activeChapterId = firstSubj && Array.isArray(firstSubj.chapters) && firstSubj.chapters[0]
        ? firstSubj.chapters[0].chapterId
        : 1;

      renderDrawerHeader();
      renderSubjectRail();
      await loadActiveSection();
    } catch (err) {
      if (dom.drawerBody) {
        clear(dom.drawerBody);
        dom.drawerBody.appendChild(el('div', {
          class: 'card empty-state',
          text: (isHi() ? 'विवरण लोड नहीं हो सका: ' : 'Unable to load exam: ') + err.message,
        }));
      }
    }
  }

  function closeExamDrawer() {
    if (!dom.backdrop) return;
    if (state._drawerTrap) {
      dom.backdrop.removeEventListener('keydown', state._drawerTrap, true);
      state._drawerTrap = null;
    }
    dom.backdrop.hidden = true;
    dom.backdrop.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    state.activeExamId = null;
    // Restore focus to the trigger element (a11y).
    if (state._drawerTrigger) {
      state._drawerTrigger.setAttribute('aria-expanded', 'false');
      setTimeout(() => { if (typeof state._drawerTrigger.focus === 'function') state._drawerTrigger.focus(); }, 20);
      state._drawerTrigger = null;
    }
  }

  async function loadActiveSection() {
    if (!dom.drawerBody || !state.activeExamId || !state.activeSubjectId) return;
    if (state.activeSection === 'notes') {
      await loadNotesChapter();
      return;
    }

    const examId = state.activeExamId;
    const subjectId = state.activeSubjectId;
    const section = state.activeSection;
    const key = `${examId}|${section}|${subjectId}`;

    clear(dom.drawerBody);
    dom.drawerBody.appendChild(el('p', { class: 'muted', text: isHi() ? 'सामग्री लोड हो रही है…' : 'Loading content…' }));

    try {
      let data = state.sectionCache.get(key);
      if (!data) {
        data = await fetchJson(`/api/exams/${encodeURIComponent(examId)}?section=${encodeURIComponent(section)}&subject=${encodeURIComponent(subjectId)}`);
        state.sectionCache.set(key, data);
      }
      if (state.activeExamId !== examId || state.activeSubjectId !== subjectId || state.activeSection !== section) return;

      const items = Array.isArray(data.items) ? data.items : [];
      if (section === 'revisionSheets') {
        renderRevisionSheets(items);
      } else {
        renderQuestionSets(items, section === 'pyqSets' ? 'pyq' : 'test');
      }
    } catch (err) {
      clear(dom.drawerBody);
      dom.drawerBody.appendChild(el('div', {
        class: 'card empty-state',
        text: (isHi() ? 'सामग्री लोड नहीं हो सकी: ' : 'Failed to load section: ') + err.message,
      }));
    }
  }

  async function loadNotesChapter() {
    const examId = state.activeExamId;
    const subjectId = state.activeSubjectId;
    const chapterId = state.activeChapterId;
    const summary = activeSubjectSummary();
    const chapters = summary && Array.isArray(summary.chapters) ? summary.chapters : [];

    clear(dom.drawerBody);

    if (chapters.length > 0) {
      const chGrid = el('div', { class: 'exams-ch-grid' });
      for (const ch of chapters) {
        const active = Number(ch.chapterId) === Number(chapterId);
        chGrid.appendChild(el('button', {
          type: 'button',
          class: `exams-ch-btn${active ? ' is-active' : ''}`,
          text: `Ch ${ch.chapterId}`,
          title: isHi() ? (ch.titleHindi || ch.titleEnglish) : (ch.titleEnglish || ch.titleHindi),
          onclick: () => {
            state.activeChapterId = Number(ch.chapterId);
            loadNotesChapter();
          },
        }));
      }
      dom.drawerBody.appendChild(chGrid);
    }

    const holder = el('div', { class: 'stack' },
      el('p', { class: 'muted', text: isHi() ? 'अध्याय नोट्स लोड हो रहे हैं…' : 'Loading chapter notes…' }),
    );
    dom.drawerBody.appendChild(holder);

    const key = `${examId}|${subjectId}|${chapterId}`;
    try {
      let data = state.chapterCache.get(key);
      if (!data) {
        data = await fetchJson(`/api/exams/${encodeURIComponent(examId)}/chapter?subject=${encodeURIComponent(subjectId)}&chapter=${encodeURIComponent(chapterId)}`);
        state.chapterCache.set(key, data);
      }
      if (state.activeExamId !== examId || state.activeSubjectId !== subjectId || state.activeChapterId !== chapterId || state.activeSection !== 'notes') {
        return;
      }

      clear(holder);
      const ch = data.chapter || {};
      const hi = isHi();
      const chTitle = hi ? (ch.titleHindi || ch.titleEnglish || `Chapter ${chapterId}`) : (ch.titleEnglish || ch.titleHindi || `Chapter ${chapterId}`);
      const notesHtml = hi ? (ch.fullNotesHtml || ch.fullNotesHtmlEn || '') : (ch.fullNotesHtmlEn || ch.fullNotesHtml || '');

      const card = el('article', { class: 'card stack' },
        el('div', { class: 'section-head', style: 'margin-bottom:4px;' },
          el('div', {},
            el('span', { class: 'badge', text: `${formatSubjectName(subjectId)} · Ch ${chapterId}` }),
            el('h3', { style: 'margin:8px 0 0; font-size:1.15rem;', text: chTitle }),
          ),
        ),
      );

      if (notesHtml) {
        const prose = el('div', { class: 'notes-prose' });
        prose.appendChild(sanitizeHtmlToFragment(notesHtml));
        card.appendChild(prose);
        if (typeof ensureKatexLoaded === 'function' && typeof renderMathInContainer === 'function') {
          ensureKatexLoaded().then(() => renderMathInContainer(prose)).catch(() => {});
        }
      } else {
        card.appendChild(el('p', { class: 'muted', text: hi ? 'इस अध्याय के नोट्स अभी उपलब्ध नहीं हैं।' : 'Notes for this chapter are not available yet.' }));
      }

      const ids = Array.isArray(data.chapterIds) ? data.chapterIds.map(Number) : chapters.map((c) => Number(c.chapterId));
      const idx = ids.indexOf(Number(chapterId));
      const navRow = el('div', { class: 'actions', style: 'justify-content:space-between; padding-top:10px; border-top:1px solid var(--border);' },
        el('button', {
          type: 'button',
          class: 'btn btn-sm',
          disabled: idx <= 0 ? 'disabled' : null,
          text: hi ? '← पिछला अध्याय' : '← Previous Chapter',
          onclick: () => {
            if (idx > 0) {
              state.activeChapterId = ids[idx - 1];
              loadNotesChapter();
            }
          },
        }),
        el('button', {
          type: 'button',
          class: 'btn btn-sm btn-primary',
          disabled: idx === -1 || idx >= ids.length - 1 ? 'disabled' : null,
          text: hi ? 'अगला अध्याय →' : 'Next Chapter →',
          onclick: () => {
            if (idx >= 0 && idx < ids.length - 1) {
              state.activeChapterId = ids[idx + 1];
              loadNotesChapter();
            }
          },
        }),
      );
      card.appendChild(navRow);
      holder.appendChild(card);
    } catch (err) {
      clear(holder);
      holder.appendChild(el('div', {
        class: 'card empty-state',
        text: (isHi() ? 'अध्याय लोड नहीं हो सका: ' : 'Unable to load chapter: ') + err.message,
      }));
    }
  }

  function renderQuestionSets(sets, kind) {
    clear(dom.drawerBody);
    const hi = isHi();
    if (!Array.isArray(sets) || sets.length === 0) {
      dom.drawerBody.appendChild(el('div', {
        class: 'card empty-state',
        text: hi ? 'इस विषय के लिए कोई प्रश्न सेट उपलब्ध नहीं है।' : 'No question sets available for this subject.',
      }));
      return;
    }

    const wrap = el('div', { class: 'stack', style: 'gap:14px;' });

    for (const set of sets) {
      const mcqs = Array.isArray(set.mcqs) ? set.mcqs : [];
      const setTitle = hi ? (set.titleHi || set.title) : (set.title || set.titleHi);
      const header = el('div', { class: 'card stack', style: 'gap:6px; background:var(--elev);' },
        el('div', { class: 'actions', style: 'gap:6px;' },
          el('span', { class: 'badge', text: kind === 'pyq' ? 'PYQ Set' : (hi ? 'अभ्यास टेस्ट' : 'Practice Test') }),
          set.totalMarks ? el('span', { class: 'badge', text: `${set.totalMarks} ${hi ? 'अंक' : 'marks'}` }) : null,
          set.durationMinutes ? el('span', { class: 'badge', text: `${set.durationMinutes} ${hi ? 'मिनट' : 'min'}` }) : null,
          el('span', { class: 'badge is-ok', text: `${mcqs.length} MCQs` }),
        ),
        el('h3', { style: 'margin:2px 0 0; font-size:1.05rem;', text: setTitle || formatSubjectName(set.subjectId) }),
      );
      wrap.appendChild(header);

      const scoreBar = el('div', { class: 'muted', style: 'font-size:13px; font-weight:600;' });
      wrap.appendChild(scoreBar);

      const updateScore = () => {
        let answered = 0;
        let correct = 0;
        for (let i = 0; i < mcqs.length; i++) {
          const qKey = `${state.activeExamId}|${kind}|${mcqs[i].id || `${set.subjectId}-${i}`}`;
          if (state.quizAnswers.has(qKey)) {
            answered++;
            if (state.quizAnswers.get(qKey) === Number(mcqs[i].correctIndex)) {
              correct++;
            }
          }
        }
        scoreBar.textContent = hi
          ? `हल किए: ${answered}/${mcqs.length} · सही: ${correct}`
          : `Answered: ${answered}/${mcqs.length} · Correct: ${correct}`;
      };
      updateScore();

      mcqs.forEach((mcq, idx) => {
        const qKey = `${state.activeExamId}|${kind}|${mcq.id || `${set.subjectId}-${idx}`}`;
        const qText = hi ? (mcq.question || mcq.questionEn || '') : (mcq.questionEn || mcq.question || '');
        const opts = hi
          ? (Array.isArray(mcq.options) && mcq.options.length ? mcq.options : (mcq.optionsEn || []))
          : (Array.isArray(mcq.optionsEn) && mcq.optionsEn.length ? mcq.optionsEn : (mcq.options || []));
        const expText = hi ? (mcq.explanation || mcq.explanationEn || '') : (mcq.explanationEn || mcq.explanation || '');
        const correctIdx = Number(mcq.correctIndex);

        const card = el('div', { class: 'exams-mcq-card' });
        const metaRow = el('div', { class: 'actions', style: 'gap:6px;' },
          el('span', { class: 'badge', text: `Q${idx + 1}` }),
          mcq.year ? el('span', { class: 'muted', style: 'font-size:12px;', text: String(mcq.year) }) : null,
          mcq.difficulty ? el('span', { class: 'muted', style: 'font-size:12px;', text: String(mcq.difficulty) }) : null,
        );
        card.appendChild(metaRow);
        card.appendChild(el('div', { style: 'font-weight:600; color:var(--ink);', text: qText }));

        const optsGrid = el('div', { class: 'exams-mcq-opts' });
        const expBox = el('div', { class: 'exams-mcq-exp', hidden: 'hidden' });

        const paintOptions = () => {
          const picked = state.quizAnswers.has(qKey) ? state.quizAnswers.get(qKey) : null;
          Array.from(optsGrid.children).forEach((btn, oi) => {
            btn.classList.remove('is-selected', 'is-correct', 'is-wrong');
            if (picked !== null) {
              if (oi === correctIdx) btn.classList.add('is-correct');
              else if (oi === picked && picked !== correctIdx) btn.classList.add('is-wrong');
            }
          });
          if (picked !== null && expText) {
            expBox.hidden = false;
            expBox.textContent = (hi ? 'व्याख्या: ' : 'Explanation: ') + expText;
          } else {
            expBox.hidden = true;
          }
        };

        opts.forEach((optText, oi) => {
          const letter = String.fromCharCode(65 + oi);
          optsGrid.appendChild(el('button', {
            type: 'button',
            class: 'opt-btn',
            text: `${letter}. ${optText}`,
            onclick: () => {
              state.quizAnswers.set(qKey, oi);
              paintOptions();
              updateScore();
            },
          }));
        });

        card.appendChild(optsGrid);
        card.appendChild(expBox);
        paintOptions();
        wrap.appendChild(card);
      });
    }

    dom.drawerBody.appendChild(wrap);
  }

  function renderRevisionSheets(sheets) {
    clear(dom.drawerBody);
    const hi = isHi();
    if (!Array.isArray(sheets) || sheets.length === 0) {
      dom.drawerBody.appendChild(el('div', {
        class: 'card empty-state',
        text: hi ? 'इस विषय के लिए कोई रिवीजन शीट उपलब्ध नहीं है।' : 'No revision sheets available for this subject.',
      }));
      return;
    }

    const wrap = el('div', { class: 'stack', style: 'gap:14px;' });
    for (const sheet of sheets) {
      const card = el('article', { class: 'card stack' });
      card.appendChild(el('span', { class: 'badge', text: formatSubjectName(sheet.subjectId) }));
      card.appendChild(el('h3', { style: 'margin:0; font-size:1.1rem;', text: hi ? (sheet.titleHi || sheet.title) : (sheet.title || sheet.titleHi) }));

      const points = hi
        ? (Array.isArray(sheet.points) && sheet.points.length ? sheet.points : (sheet.pointsEn || []))
        : (Array.isArray(sheet.pointsEn) && sheet.pointsEn.length ? sheet.pointsEn : (sheet.points || []));
      if (points.length > 0) {
        card.appendChild(el('h4', { style: 'margin:6px 0 0; font-size:0.95rem;', text: hi ? 'मुख्य बिंदु' : 'Key Points' }));
        const ul = el('ul', { class: 'exams-rev-list' });
        for (const p of points) {
          ul.appendChild(el('li', { text: String(p) }));
        }
        card.appendChild(ul);
      }

      const formulas = Array.isArray(sheet.formulas) ? sheet.formulas : [];
      if (formulas.length > 0) {
        card.appendChild(el('h4', { style: 'margin:6px 0 0; font-size:0.95rem;', text: hi ? 'महत्वपूर्ण सूत्र' : 'Key Formulas' }));
        const fWrap = el('div', { class: 'stack', style: 'gap:6px;' });
        for (const f of formulas) {
          fWrap.appendChild(el('code', { class: 'exams-formula-chip', text: String(f) }));
        }
        card.appendChild(fWrap);
      }

      wrap.appendChild(card);
    }
    dom.drawerBody.appendChild(wrap);
  }

  function bindEvents() {
    if (dom.searchInput) {
      dom.searchInput.addEventListener('input', () => {
        state.search = dom.searchInput.value;
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => {
          renderExamGrid();
        }, 180);
      });
    }
    if (dom.classFilter) {
      dom.classFilter.addEventListener('change', () => {
        state.classFilter = dom.classFilter.value;
        renderExamGrid();
      });
    }
    if (dom.sortSelect) {
      dom.sortSelect.addEventListener('change', () => {
        state.sort = dom.sortSelect.value;
        renderExamGrid();
      });
    }
    if (dom.closeBtn) {
      dom.closeBtn.addEventListener('click', closeExamDrawer);
    }
    if (dom.backdrop) {
      dom.backdrop.addEventListener('click', (ev) => {
        if (ev.target === dom.backdrop) closeExamDrawer();
      });
    }
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && dom.backdrop && !dom.backdrop.hidden) {
        closeExamDrawer();
      }
    });

    for (const btn of [dom.tabNotes, dom.tabPyq, dom.tabTests, dom.tabRev]) {
      if (!btn) continue;
      btn.addEventListener('click', () => {
        const sec = btn.getAttribute('data-exam-section');
        if (!sec || sec === state.activeSection) return;
        setDrawerTabActive(sec);
        loadActiveSection();
      });
    }
  }

  applyStaticLabels();
  bindEvents();
  loadExams();
})();
