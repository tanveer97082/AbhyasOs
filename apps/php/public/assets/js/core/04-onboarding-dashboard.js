// ---------------- Shared Android APK Release Lookup ----------------
let apkReleasePromise = null;
function fetchLatestApkRelease() {
  if (apkReleasePromise) return apkReleasePromise;
  const fallback = {
    tag: 'Android 7.0+',
    url: 'https://github.com/abhyasos/abhyasos/releases/latest',
    isFallback: true,
  };
  apkReleasePromise = fetch('/api/feeds/app-release', {
    headers: { Accept: 'application/json' },
  })
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (!data || typeof data !== 'object') return fallback;
      const tag = typeof data.tag === 'string' && data.tag.trim() ? data.tag.trim() : fallback.tag;
      const url = typeof data.url === 'string' && /^https:\/\//i.test(data.url) ? data.url : fallback.url;
      return {
        tag,
        url,
        isFallback: Boolean(data.isFallback),
      };
    })
    .catch(() => fallback);
  return apkReleasePromise;
}

async function hydrateApkCards() {
  const pairs = [
    { badge: document.getElementById('apkReleaseBadge'), btn: document.getElementById('apkDownloadBtn') },
    { badge: document.getElementById('apkReleaseBadgeSettings'), btn: document.getElementById('apkDownloadBtnSettings') },
  ];
  if (!pairs.some((p) => p.badge || p.btn)) return;
  const rel = await fetchLatestApkRelease();
  for (const p of pairs) {
    if (p.badge) p.badge.textContent = rel.tag;
    if (p.btn) {
      p.btn.setAttribute('href', rel.url);
      if (!rel.isFallback) {
        p.btn.textContent = medium === 'hi' ? `APK डाउनलोड करें (${rel.tag})` : `Download APK (${rel.tag})`;
      }
    }
  }
}

// ---------------- Onboarding & Global Class Switcher ----------------
const PROFILE_KEY = 'abhyas_php_profile';
const SELECTED_CLASS_KEY = 'abhyas_selected_class';
const SETUP_SKIPPED_KEY = 'abhyas_setup_skipped';
const CLASS_LABELS = {
  class6: 'Class 6',
  class7: 'Class 7',
  class8: 'Class 8',
  class9: 'Class 9',
  class10: 'Class 10',
  class11: 'Class 11 BSEB',
  class11cbse: 'Class 11 CBSE',
  class12: 'Class 12 BSEB',
  class12cbse: 'Class 12 CBSE',
  neet_jee: 'NEET / JEE',
};
const CLASS_LABELS_HI = {
  class6: 'कक्षा 6',
  class7: 'कक्षा 7',
  class8: 'कक्षा 8',
  class9: 'कक्षा 9',
  class10: 'कक्षा 10',
  class11: 'कक्षा 11 BSEB',
  class11cbse: 'कक्षा 11 CBSE',
  class12: 'कक्षा 12 BSEB',
  class12cbse: 'कक्षा 12 CBSE',
  neet_jee: 'NEET / JEE',
};

function getClassLabel(track) {
  const dict = medium === 'hi' ? CLASS_LABELS_HI : CLASS_LABELS;
  return dict[track] || CLASS_LABELS[track] || track || '';
}

function readProfile() {
  try {
    const parsed = JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null');
    if (parsed && typeof parsed.studentClass === 'string') {
      return {
        name: typeof parsed.name === 'string' ? parsed.name : '',
        studentClass: parsed.studentClass,
      };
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

function readSelectedClass() {
  if (currentUser?.id && currentUser?.student_class && CLASS_LABELS[currentUser.student_class]) {
    try {
      const uidOwner = localStorage.getItem('abhyas_class_uid') || '';
      if (uidOwner && uidOwner !== String(currentUser.id)) {
        // Stale guest/other-user class stored in localStorage: prefer logged-in user's profile class
        saveSelectedClass(currentUser.student_class);
        return currentUser.student_class;
      }
    } catch (_e) { /* ignore */ }
  }
  try {
    const val = localStorage.getItem(SELECTED_CLASS_KEY);
    if (val && CLASS_LABELS[val]) return val;
  } catch (_e) { /* ignore */ }
  if (currentUser?.student_class && CLASS_LABELS[currentUser.student_class]) {
    return currentUser.student_class;
  }
  const ssrCls = document.body?.dataset?.ssrClass;
  if (ssrCls && CLASS_LABELS[ssrCls]) return ssrCls;
  const p = readProfile();
  return (p && CLASS_LABELS[p.studentClass]) ? p.studentClass : '';
}

function saveSelectedClass(track) {
  if (!CLASS_LABELS[track]) return;
  try {
    localStorage.setItem(SELECTED_CLASS_KEY, track);
    localStorage.setItem('abhyas_class_uid', currentUser?.id ? String(currentUser.id) : 'guest');
  } catch (_e) { /* ignore */ }
}

function hasExplicitClassSelection() {
  try {
    if (currentUser?.id) {
      const uidOwner = localStorage.getItem('abhyas_class_uid') || '';
      if (uidOwner !== String(currentUser.id)) return false;
    }
    if (localStorage.getItem(SELECTED_CLASS_KEY)) return true;
  } catch (_e) { /* ignore */ }
  return Boolean(!currentUser && readProfile()?.studentClass);
}

function updateDashWelcome(trackOverride) {
  const welcome = document.getElementById('dashWelcomeName');
  if (!welcome) return;
  const profile = readProfile();
  const track = trackOverride
    || document.getElementById('quickClassSwitcher')?.value
    || readSelectedClass()
    || document.getElementById('dashClassFilter')?.value
    || (currentUser && currentUser.student_class)
    || profile?.studentClass
    || '';
  const classText = track ? getClassLabel(track) : '';
  const isSignedIn = Boolean(currentUser && currentUser.name);
  const displayName = isSignedIn ? currentUser.name : tr('guestLabel');
  welcome.textContent = classText
    ? `${tr('welcomePrefix')}, ${displayName} · ${classText}`
    : `${tr('welcomePrefix')}, ${displayName}`;
}

let isSyncingClass = false;
function applyClassSelection(track, sourceId = '') {
  if (isSyncingClass) return;
  isSyncingClass = true;
  try {
    const apiClass = CLASS_LABELS[track] ? track : 'class12';
    const urlClassParam = (() => {
      try { return new URLSearchParams(window.location.search).get('class') || ''; } catch { return ''; }
    })();
    const allowOverrideUrlClass = sourceId === 'quickClassSwitcher' || sourceId === 'authLogin' || sourceId === 'setupWizard';

    const switcher = document.getElementById('quickClassSwitcher');
    if (switcher && sourceId !== 'quickClassSwitcher' && Array.from(switcher.options).some((o) => o.value === apiClass)) {
      switcher.value = apiClass;
    }

    const targetIds = new Set([
      'dashClassFilter', 'notesClass', 'cbtClass', 'fcClass',
      'revClass', 'teamCreateClass', 'syllabusClassFilter',
      'printClass', 'aiClassSelect', 'newGroupClass',
    ]);
    document.querySelectorAll('[data-class-sync]').forEach((node) => {
      if (node.id) targetIds.add(node.id);
    });

    for (const id of targetIds) {
      if (id === sourceId) continue;
      if (urlClassParam && CLASS_LABELS[urlClassParam] && !allowOverrideUrlClass && id !== 'dashClassFilter') continue;
      const sel = document.getElementById(id);
      if (!sel) continue;
      if (Array.from(sel.options).some((o) => o.value === apiClass) && sel.value !== apiClass) {
        sel.value = apiClass;
        sel.dispatchEvent(new CustomEvent('change', { detail: { fromSync: true } }));
      }
    }
    updateDashWelcome(apiClass);
    if (typeof updateSessionUi === 'function') updateSessionUi();
    window.dispatchEvent(new CustomEvent('abhyas:class', { detail: { classId: apiClass, sourceId } }));
  } finally {
    isSyncingClass = false;
  }
}

function closeSetupWizard(skipped = false) {
  const wizardModal = document.getElementById('setupWizardModal');
  const wizardForm = document.getElementById('setupWizardForm');
  const switcher = document.getElementById('quickClassSwitcher');
  if (skipped) {
    try { localStorage.setItem(SETUP_SKIPPED_KEY, '1'); } catch (_e) { /* ignore */ }
    if (!readProfile()) {
      const cls = wizardForm?.querySelector('select[name="studentClass"]')?.value || switcher?.value || 'class12';
      saveProfile({ name: '', studentClass: cls });
    }
  }
  if (!wizardModal || wizardModal.hidden) return;
  wizardModal.hidden = true;
  deactivateFocusTrap(wizardModal);
}

function maybeOpenSetupWizard() {
  const wizardModal = document.getElementById('setupWizardModal');
  const skipBtn = document.getElementById('setupWizardSkipBtn');
  if (!wizardModal || !wizardModal.hidden) return;
  const authModalOpen = !document.getElementById('authModal')?.hidden;
  const isAppEmbed = document.documentElement.dataset.appEmbed === '1';
  const wantsSignIn = new URLSearchParams(window.location.search).get('signin') === '1';
  let setupSkipped = false;
  try { setupSkipped = localStorage.getItem(SETUP_SKIPPED_KEY) === '1'; } catch (_e) { /* ignore */ }
  const profile = readProfile();
  const isSignedIn = Boolean(currentUser || authToken);
  if (isAppEmbed || wantsSignIn || authModalOpen || profile || setupSkipped || isSignedIn) return;
  wizardModal.hidden = false;
  activateFocusTrap(wizardModal, {
    initialFocus: wizardModal.querySelector('input[name="studentName"]') || skipBtn,
    onClose: () => closeSetupWizard(true),
  });
}

function initOnboardingAndSwitcher() {
  const switcher = document.getElementById('quickClassSwitcher');
  const wizardModal = document.getElementById('setupWizardModal');
  const wizardForm = document.getElementById('setupWizardForm');
  const skipBtn = document.getElementById('setupWizardSkipBtn');
  const closeBtn = document.getElementById('setupWizardCloseBtn');
  if (switcher && switcher.dataset.bound === '1') return;
  if (switcher) switcher.dataset.bound = '1';

  const initialClass = readSelectedClass() || currentUser?.student_class || document.body?.dataset?.ssrClass || switcher?.value || 'class12';
  updateDashWelcome(initialClass);
  if (initialClass) {
    applyClassSelection(initialClass);
  }

  skipBtn?.addEventListener('click', () => closeSetupWizard(true));
  closeBtn?.addEventListener('click', () => closeSetupWizard(true));
  wizardModal?.addEventListener('click', (e) => {
    if (e.target === wizardModal) closeSetupWizard(true);
  });

  wizardForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(wizardForm);
    const name = String(fd.get('studentName') || '').trim();
    const studentClass = String(fd.get('studentClass') || 'class12');
    saveProfile({ name, studentClass });
    saveSelectedClass(studentClass);
    try { localStorage.setItem(SETUP_SKIPPED_KEY, '1'); } catch (_e) { /* ignore */ }
    closeSetupWizard(false);
    applyClassSelection(studentClass, 'setupWizard');
    if (typeof updateSessionUi === 'function') updateSessionUi();
  });

  switcher?.addEventListener('change', () => {
    const next = switcher.value;
    const cur = readProfile() || { name: '', studentClass: next };
    saveProfile({ name: cur.name, studentClass: next });
    saveSelectedClass(next);
    applyClassSelection(next, 'quickClassSwitcher');
    if (typeof updateSessionUi === 'function') updateSessionUi();
  });

  for (const syncId of ['notesClass', 'cbtClass', 'fcClass', 'revClass', 'teamCreateClass', 'syllabusClassFilter', 'printClass', 'aiClassSelect']) {
    const sel = document.getElementById(syncId);
    if (!sel || sel.dataset.globalSyncBound === '1') continue;
    sel.dataset.globalSyncBound = '1';
    sel.addEventListener('change', (e) => {
      if (e?.detail?.fromSync) return;
      const next = sel.value;
      if (!CLASS_LABELS[next]) return;
      const cur = readProfile() || { name: '', studentClass: next };
      saveProfile({ name: cur.name, studentClass: next });
      saveSelectedClass(next);
      applyClassSelection(next, syncId);
    });
  }

  window.addEventListener('abhyas:auth', () => {
    if (currentUser && wizardModal && !wizardModal.hidden) {
      closeSetupWizard(false);
    }
    updateDashWelcome();
  });
}

// ---------------- Dashboard ----------------
let dashSubjectsAbort = null;
let dashCalendarAbort = null;

async function initDashboard() {
  const classSel = document.getElementById('dashClassFilter');
  const grid = document.getElementById('dashSubjectsGrid');
  const historyBox = document.getElementById('dashHistory');

  async function loadSubjects() {
    if (!grid || !classSel) return;
    if (dashSubjectsAbort) dashSubjectsAbort.abort();
    dashSubjectsAbort = new AbortController();
    const { signal } = dashSubjectsAbort;
    clear(grid);
    grid.appendChild(el('div', { class: 'card empty-state', text: tr('loadingSubjects') }));
    try {
      const data = await api(`/api/subjects?class=${encodeURIComponent(classSel.value)}&compact=1`, { signal });
      if (signal.aborted) return;
      clear(grid);
      const list = data.subjects || [];
      if (list.length === 0) {
        grid.appendChild(el('div', { class: 'card empty-state', text: tr('noSubjects') }));
        return;
      }
      for (const s of list) {
        const chaptersCount = typeof s.chapterCount === 'number' ? s.chapterCount : (Array.isArray(s.c) ? s.c.length : 0);
        const isBareBseb12 = classSel.value === 'neet_jee' && /^(physics|chemistry|mathematics|biology)$/.test(String(s.i || ''));
        const enTitle = isBareBseb12 && !String(s.e || '').includes('BSEB') ? `${s.e || s.h} (Class 12 · BSEB)` : (s.e || s.h);
        const hiTitle = isBareBseb12 && !String(s.h || '').includes('BSEB') ? `${s.h || s.e} (कक्षा 12 · BSEB)` : (s.h || s.e);
        const badgeText = isBareBseb12 ? `${s.s || s.i} · BSEB 12` : (s.s || s.i);
        const card = el(
          'div',
          { class: 'card subject-card' },
          el('span', { class: 'badge', text: badgeText }),
          el('h3', { text: medium === 'hi' ? hiTitle : enTitle }),
          el('p', { class: 'muted', text: `${chaptersCount} ${tr('chaptersLabel')} · ${medium === 'hi' ? enTitle : hiTitle}` }),
          el('div', { class: 'actions no-print' },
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
      if (err && err.name === 'AbortError') return;
      clear(grid);
      grid.appendChild(el('div', { class: 'card empty-state', text: err.message }));
    }
  }

  function formatExamDate(rawDate, isHi) {
    if (!rawDate) return '';
    try {
      const parsed = new Date(`${rawDate}T00:00:00`);
      if (Number.isNaN(parsed.getTime())) return rawDate;
      return new Intl.DateTimeFormat(isHi ? 'hi-IN' : 'en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(parsed);
    } catch {
      return rawDate;
    }
  }

  async function loadExamCountdown() {
    const daysNode = document.getElementById('dashCountdownDays');
    const targetNode = document.getElementById('dashCountdownTarget');
    const statusNode = document.getElementById('dashCountdown');
    if (!daysNode) return;
    if (dashCalendarAbort) dashCalendarAbort.abort();
    dashCalendarAbort = new AbortController();
    const { signal } = dashCalendarAbort;
    const isHi = medium === 'hi';
    const activeClass = classSel?.value || document.getElementById('quickClassSwitcher')?.value || 'class12';
    try {
      const data = await api(`/api/feeds/exam-calendar?class=${encodeURIComponent(activeClass)}`, { signal });
      if (signal.aborted) return;
      const exams = (data.calendar || {}).exams || [];
      const now = new Date();
      const upcoming = [];
      for (const e of exams) {
        const days = typeof e.daysFromNow === 'number'
          ? e.daysFromNow
          : Math.ceil((new Date(e.date) - now) / (86400 * 1000));
        if (days >= 0) upcoming.push({ exam: e, days });
      }
      const classMatched = upcoming.filter(({ exam }) => exam.matchesClass === true || (Array.isArray(exam.classes) && exam.classes.includes(activeClass)));
      const pool = classMatched.length > 0 ? classMatched : upcoming;
      pool.sort((a, b) => a.days - b.days);
      const chosen = pool[0] || null;
      if (chosen) {
        const nearest = chosen.exam;
        const nearestDays = chosen.days;
        const unit = isHi ? 'दिन' : (nearestDays === 1 ? 'day' : 'days');
        daysNode.textContent = `${nearestDays} ${unit}`;
        const formattedDate = formatExamDate(nearest.date, isHi);
        if (targetNode) targetNode.textContent = `${isHi ? (nearest.titleHi || nearest.title) : nearest.title} · ${formattedDate}`;
        if (statusNode) { statusNode.textContent = tr('nextExam'); statusNode.className = 'muted'; }
      } else {
        daysNode.textContent = '—';
        if (targetNode) targetNode.textContent = tr('noUpcomingExams');
        if (statusNode) statusNode.textContent = '';
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      if (statusNode) { statusNode.textContent = err.message; statusNode.className = 'status is-error'; }
    }
  }

  if (classSel && !classSel.dataset.pillsBound) {
    classSel.dataset.pillsBound = '1';
    const pills = document.querySelectorAll('#dashClassFilterPills .class-selector-pill');
    const syncActivePill = (val) => {
      pills.forEach((p) => p.classList.toggle('active', p.getAttribute('data-value') === val));
    };
    pills.forEach((pill) => {
      pill.addEventListener('click', () => {
        const value = pill.getAttribute('data-value');
        if (value && Array.from(classSel.options).some((o) => o.value === value)) {
          classSel.value = value;
          syncActivePill(value);
          classSel.dispatchEvent(new Event('change', { bubbles: true }));
        }
      });
      pill.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          pill.click();
        }
      });
    });
    classSel.addEventListener('change', () => syncActivePill(classSel.value));
    syncActivePill(classSel.value);
  }
  if (classSel && !classSel.dataset.bound) {
    classSel.dataset.bound = '1';
    classSel.addEventListener('change', (e) => {
      const next = classSel.value;
      if (!e?.detail?.fromSync) {
        const cur = readProfile() || { name: '', studentClass: next };
        saveProfile({ name: cur.name, studentClass: next });
        saveSelectedClass(next);
        applyClassSelection(next, 'dashClassFilter');
        if (typeof updateSessionUi === 'function') updateSessionUi();
      }
      loadSubjects();
      loadExamCountdown();
    });
  }
  updateDashWelcome(currentUser?.student_class || classSel?.value);
  loadSubjects();
  loadExamCountdown();
  hydrateApkCards();

  if (!authToken && !currentUser) {
    if (historyBox) historyBox.textContent = tr('dashHistoryGuest');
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
        historyBox.textContent = tr('dashHistoryEmpty');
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
              el('th', { text: tr('tblSubject') }),
              el('th', { text: tr('tblTier') }),
              el('th', { text: tr('tblScore') }),
              el('th', { text: tr('tblAccuracy') }),
              el('th', { text: tr('tblDate') })
            )),
            tbody
          )
        ));
      }
    }
  } catch (_err) {
    if (historyBox) historyBox.textContent = tr('dashHistoryError');
  }
}
