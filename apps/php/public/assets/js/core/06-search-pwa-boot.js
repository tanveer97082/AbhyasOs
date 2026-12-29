// ---------------- Global Search (chapters, topics, formulas, notices) ----------------
function initGlobalSearch() {
  const { api, el, clear } = ctx();
  const btn = document.getElementById('globalSearchBtn');
  const modal = document.getElementById('globalSearchModal');
  const input = document.getElementById('globalSearchInput');
  const results = document.getElementById('globalSearchResults');
  const empty = document.getElementById('globalSearchEmpty');
  const closeBtn = document.getElementById('searchModalClose');
  if (!btn || !modal || !input || !results) return;

  let cachedClass = null;
  let subjectsCache = null;
  let taxonomyCache = null;
  let noticesCache = null;
  let searchTimer = null;
  let searchAbort = null;

  function activeClass() {
    return document.getElementById('quickClassSwitcher')?.value || 'class12';
  }

  document.getElementById('quickClassSwitcher')?.addEventListener('change', () => {
    cachedClass = null;
    subjectsCache = null;
  });

  async function loadSubjects(signal) {
    const cls = activeClass();
    if (subjectsCache && cachedClass === cls) return subjectsCache;
    try {
      const res = await api(`/api/subjects?class=${encodeURIComponent(cls)}&compact=1&withChapters=1`, { signal });
      cachedClass = cls;
      subjectsCache = res.subjects || [];
    } catch (err) {
      if (err && err.name === 'AbortError') throw err;
      subjectsCache = [];
    }
    return subjectsCache;
  }

  async function loadTaxonomy(signal) {
    if (taxonomyCache) return taxonomyCache;
    try {
      const res = await api('/api/taxonomy?compact=1', { signal });
      taxonomyCache = res.taxonomy || {};
    } catch (err) {
      if (err && err.name === 'AbortError') throw err;
      taxonomyCache = {};
    }
    return taxonomyCache;
  }

  async function loadNotices(signal) {
    if (noticesCache) return noticesCache;
    try {
      const feed = await api('/api/feeds/official?type=notices', { signal });
      noticesCache = Array.isArray(feed.data) ? feed.data : (Array.isArray(feed.notices) ? feed.notices : []);
    } catch (err) {
      if (err && err.name === 'AbortError') throw err;
      noticesCache = [];
    }
    return noticesCache;
  }

  function renderResults(items) {
    clear(results);
    if (!items || items.length === 0) {
      results.hidden = true;
      if (empty) empty.hidden = false;
      return;
    }
    results.hidden = false;
    if (empty) empty.hidden = true;
    for (const it of items) {
      const card = el('div', { class: 'row-item' });
      const left = el('div', { style: 'flex:1; min-width:0;' });
      const title = el('strong', { text: it.title });
      const sub = el('p', { class: 'muted', style: 'font-size:12px; margin:2px 0 0;', text: it.subtitle || '' });
      left.appendChild(title);
      left.appendChild(sub);
      const right = el('div', { style: 'flex-shrink:0;' });
      if (it.url) {
        const isExternal = /^https?:\/\//i.test(it.url);
        right.appendChild(el('a', {
          class: 'btn btn-sm btn-primary',
          href: it.url,
          target: isExternal ? '_blank' : null,
          rel: isExternal ? 'noopener noreferrer' : null,
          text: medium === 'hi' ? 'खोलें' : 'Open',
        }));
      }
      card.appendChild(left);
      card.appendChild(right);
      results.appendChild(card);
    }
  }

  async function runSearch(q) {
    const term = q.trim().toLowerCase();
    if (searchAbort) searchAbort.abort();
    if (term === '') {
      results.hidden = true;
      if (empty) empty.hidden = true;
      return;
    }
    searchAbort = new AbortController();
    const { signal } = searchAbort;
    const cls = activeClass();
    const items = [];
    let subjects, taxonomy, notices;
    try {
      [subjects, taxonomy, notices] = await Promise.all([
        loadSubjects(signal),
        loadTaxonomy(signal),
        loadNotices(signal),
      ]);
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      return;
    }
    if (signal.aborted) return;

    // 1. Search chapters across active class subjects
    for (const s of subjects) {
      if (!Array.isArray(s.c)) continue;
      for (const ch of s.c) {
        if (!ch || typeof ch !== 'object') continue;
        const titleHi = ch.h || '';
        const titleEn = ch.e || '';
        const haystack = `${titleHi} ${titleEn} ${s.e || ''} ${s.h || ''}`.toLowerCase();
        if (haystack.includes(term)) {
          items.push({
            title: medium === 'hi' ? (titleHi || titleEn) : (titleEn || titleHi),
            subtitle: `${medium === 'hi' ? (s.h || s.e || '') : (s.e || s.h || '')} · Ch ${ch.i}${ch.m ? ` · ${ch.m}` : ''}`,
            url: `/notes?class=${encodeURIComponent(cls)}&subject=${encodeURIComponent(s.i)}&id=${encodeURIComponent(ch.i)}`,
          });
          if (items.length >= 25) break;
        }
      }
      if (items.length >= 25) break;
    }

    // 2. Search topics from topic_taxonomy.json for active subjects
    if (items.length < 25) {
      for (const s of subjects) {
        const baseKey = String(s.i || '').replace(/(cb12|cb11|bseb11|10|11|12|6|7|8|9)$/i, '');
        const taxChaps = taxonomy[s.i] || ((cls === 'class12' || cls === 'class12cbse' || cls === 'neet_jee') ? taxonomy[baseKey] : null);
        if (!taxChaps || typeof taxChaps !== 'object') continue;
        for (const [chId, tList] of Object.entries(taxChaps)) {
          if (!Array.isArray(tList)) continue;
          for (const t of tList) {
            if (!t || typeof t !== 'object') continue;
            const hay = `${t.code || ''} ${t.titleEn || ''} ${t.titleHi || ''}`.toLowerCase();
            if (hay.includes(term)) {
              items.push({
                title: `${t.code ? `${t.code} ` : ''}${medium === 'hi' ? (t.titleHi || t.titleEn) : (t.titleEn || t.titleHi)}`,
                subtitle: `${medium === 'hi' ? (s.h || s.e || s.i) : (s.e || s.h || s.i)} · Ch ${chId} · Topic`,
                url: `/notes?class=${encodeURIComponent(cls)}&subject=${encodeURIComponent(s.i)}&id=${encodeURIComponent(chId)}&topicId=${encodeURIComponent(t.id || '')}`,
              });
              if (items.length >= 25) break;
            }
            if (Array.isArray(t.subTopics)) {
              for (const st of t.subTopics) {
                const stHay = `${st.code || ''} ${st.titleEn || ''} ${st.titleHi || ''}`.toLowerCase();
                if (stHay.includes(term)) {
                  items.push({
                    title: `${st.code ? `${st.code} ` : ''}${medium === 'hi' ? (st.titleHi || st.titleEn) : (st.titleEn || st.titleHi)}`,
                    subtitle: `${medium === 'hi' ? (s.h || s.e || s.i) : (s.e || s.h || s.i)} · Ch ${chId} · Sub-topic`,
                    url: `/notes?class=${encodeURIComponent(cls)}&subject=${encodeURIComponent(s.i)}&id=${encodeURIComponent(chId)}&topicId=${encodeURIComponent(t.id || '')}`,
                  });
                  if (items.length >= 25) break;
                }
              }
            }
            if (items.length >= 25) break;
          }
          if (items.length >= 25) break;
        }
        if (items.length >= 25) break;
      }
    }

    // 3. Search BSEB/CBSE/NTA official notices
    if (items.length < 25) {
      for (const n of notices) {
        if (!n || typeof n !== 'object') continue;
        if (n.status === 'trash' || n.deletedAt) continue;
        const rawTitle = medium === 'hi' ? (n.titleHi || n.titleEn || 'Official Notice') : (n.titleEn || n.titleHi || 'Official Notice');
        const decodedTitle = decodeHtmlEntities(rawTitle);
        const haystack = `${decodeHtmlEntities(n.titleEn || '')} ${decodeHtmlEntities(n.titleHi || '')} ${decodeHtmlEntities(n.summaryEn || '')} ${decodeHtmlEntities(n.summaryHi || '')} ${n.category || ''} ${n.issuedDate || ''}`.toLowerCase();
        if (haystack.includes(term)) {
          const rawUrl = n.pdfUrl || n.url || '/feeds';
          const safeNoticeUrl = isSafeHref(rawUrl) ? rawUrl : '/feeds';
          items.push({
            title: decodedTitle,
            subtitle: `${n.category || 'Notice'}${n.issuedDate ? ` · ${n.issuedDate}` : ''}`,
            url: safeNoticeUrl,
          });
          if (items.length >= 25) break;
        }
      }
    }

    renderResults(items);
  }

  function open() {
    if (!modal.hidden) return;
    modal.hidden = false;
    input.value = '';
    clear(results);
    results.hidden = true;
    if (empty) empty.hidden = true;
    activateFocusTrap(modal, { initialFocus: input, onClose: close });
  }

  function close() {
    if (modal.hidden) return;
    modal.hidden = true;
    input.value = '';
    clear(results);
    results.hidden = true;
    if (empty) empty.hidden = true;
    deactivateFocusTrap(modal);
  }

  btn.addEventListener('click', open);
  closeBtn?.addEventListener('click', close);
  modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
  input.addEventListener('input', (e) => {
    const val = e.target.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => runSearch(val), 180);
  });
}

// ---------------- Offline Status Chip & PWA Update Toast ----------------
function initNetworkStatusBanner() {
  if (document.getElementById('offlineStatusChip')) return;
  const chip = el(
    'div',
    { id: 'offlineStatusChip', class: 'offline-status-bar no-print', role: 'status', 'aria-live': 'polite', hidden: true },
    el('span', { class: 'offline-status-dot', 'aria-hidden': 'true' }),
    el('span', {
      id: 'offlineStatusText',
      text: medium === 'hi'
        ? 'ऑफ़लाइन मोड — सहेजे गए नोट्स दिख रहे हैं'
        : 'Offline mode — showing saved notes',
    })
  );
  const main = document.querySelector('main.main-content');
  if (main && main.parentNode) {
    main.parentNode.insertBefore(chip, main);
  } else {
    document.body.appendChild(chip);
  }

  let wasOffline = false;
  function syncOnlineState() {
    const offline = navigator.onLine === false;
    chip.hidden = !offline;
    if (offline) {
      wasOffline = true;
    } else if (wasOffline) {
      wasOffline = false;
      toast(medium === 'hi' ? 'इंटरनेट वापस आ गया है।' : 'Back online.', 'ok');
    }
  }

  syncOnlineState();
  window.addEventListener('offline', syncOnlineState);
  window.addEventListener('online', syncOnlineState);
}

let allowSwReload = false;
function showSwUpdateToast(waitingWorker) {
  if (!waitingWorker) return;
  const region = document.getElementById('appToastRegion');
  if (!region || region.querySelector('[data-sw-update="1"]')) return;

  const isHi = medium === 'hi';
  const card = el('div', {
    class: 'toast toast-update',
    role: 'status',
    'data-sw-update': '1',
  });
  const msg = el('span', {
    class: 'toast-update-msg',
    text: isHi ? 'नया अपडेट तैयार है — रीफ़्रेश करें' : 'New update ready — Refresh',
  });
  const actions = el('div', { class: 'toast-update-actions' });
  const refreshBtn = el('button', {
    type: 'button',
    class: 'btn btn-sm btn-primary toast-update-btn',
    text: isHi ? 'रीफ़्रेश' : 'Refresh',
  });
  const dismissBtn = el('button', {
    type: 'button',
    class: 'btn btn-sm btn-ghost toast-update-dismiss',
    'aria-label': isHi ? 'बंद करें' : 'Dismiss',
    text: '×',
  });

  refreshBtn.addEventListener('click', () => {
    allowSwReload = true;
    refreshBtn.disabled = true;
    refreshBtn.textContent = isHi ? 'अपडेट हो रहा है…' : 'Updating…';
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
  });
  dismissBtn.addEventListener('click', () => {
    card.classList.remove('is-open');
    setTimeout(() => card.remove(), 200);
  });

  actions.appendChild(refreshBtn);
  actions.appendChild(dismissBtn);
  card.appendChild(msg);
  card.appendChild(actions);
  region.appendChild(card);
  requestAnimationFrame(() => card.classList.add('is-open'));
}

async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') return;

  const hadController = Boolean(navigator.serviceWorker.controller);
  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if ((!hadController && !allowSwReload) || refreshing) return;
    refreshing = true;
    window.location.reload();
  });

  try {
    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    if (reg.waiting && navigator.serviceWorker.controller) {
      showSwUpdateToast(reg.waiting);
    }
    reg.addEventListener('updatefound', () => {
      const installing = reg.installing;
      if (!installing) return;
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed' && navigator.serviceWorker.controller) {
          showSwUpdateToast(reg.waiting || installing);
        }
      });
    });
  } catch { /* ignore */ }
}

function matchExamTarget(clsId, targetExam) {
  const t = String(targetExam || 'all').toLowerCase();
  if (!t || t === 'all') return true;
  const c = String(clsId || 'class12').toLowerCase();
  if (c.includes('neet')) return ['neet', 'competitive', 'iiser_iat'].includes(t);
  if (c.includes('jee')) return ['jee', 'competitive', 'iiser_iat'].includes(t);
  if (c.includes('cbse')) return ['cbse', 'jee', 'neet', 'competitive'].includes(t);
  if (c === 'class11' || c === 'class12') return ['bseb', 'jee', 'neet', 'competitive', 'iiser_iat'].includes(t);
  if (/class(6|7|8|9|10)/.test(c)) return ['under10_entrance', 'bseb', 'cbse'].includes(t);
  return true;
}

function isRelevantExamPopupNotice(item) {
  if (!item || typeof item !== 'object') return false;
  const title = decodeHtmlEntities(item.title || '').trim();
  const url = String(item.url || '');
  const hay = `${title} ${item.source || ''} ${url}`;
  if (!title || /^(?:view|download)\s*\(/i.test(title)) return false;
  // Filter out unrelated / legacy NTA archive exams (e.g. DUET-2020, UGC-NET 2019, JNUEE, CEEB, NCHM)
  if (/\b(DUET|UGC[\s-]?NET|JNUEE|CEEB|NCHM|IGNOU|CMAT|GPAT|CUET[\s-]?PG|CSIR)\b/i.test(hay)) return false;
  // Filter out notices explicitly mentioning outdated years (< currentYear - 1, min 2025)
  const minYear = Math.max(2025, new Date().getFullYear() - 1);
  const titleYears = (title.match(/\b(20\d{2})\b/g) || []).map(Number);
  if (titleYears.length > 0 && Math.max(...titleYears) < minYear) return false;
  return true;
}

function showExamPopupBanner(item) {
  const mainEl = document.querySelector('main.main-content');
  if (!mainEl || !item || document.querySelector('[data-exam-popup="1"]')) return;

  const isHi = medium === 'hi';
  const cleanTitle = decodeHtmlEntities(item.title || '').slice(0, 140);
  const banner = el('div', {
    class: 'exam-notice-banner no-print',
    role: 'status',
    'data-exam-popup': '1',
  });
  const textWrap = el('div', { class: 'exam-notice-banner-msg' });
  const badge = el('strong', {
    text: `${decodeHtmlEntities(item.badge || 'Exam Alert')}${item.source ? ` • ${decodeHtmlEntities(item.source)}` : ''}: `,
  });
  const headline = el('span', { text: cleanTitle });
  textWrap.appendChild(badge);
  textWrap.appendChild(headline);

  const actions = el('div', { class: 'exam-notice-banner-actions' });
  if (item.url && /^https?:\/\//i.test(item.url)) {
    const viewLink = el('a', {
      href: item.url,
      target: '_blank',
      rel: 'noopener noreferrer',
      class: 'btn btn-sm btn-primary',
      text: isHi ? 'खोलें' : 'View',
    });
    viewLink.addEventListener('click', () => {
      markSeen(false);
    });
    actions.appendChild(viewLink);
  }
  const dismissBtn = el('button', {
    type: 'button',
    class: 'btn btn-sm btn-ghost',
    'aria-label': isHi ? 'बंद करें' : 'Dismiss',
    text: '×',
  });

  const markSeen = (dismissSession = true) => {
    try {
      const seen = JSON.parse(localStorage.getItem('abhyasos_seen_popup_ids') || '[]');
      if (Array.isArray(seen) && item.id && !seen.includes(item.id)) {
        seen.unshift(item.id);
        localStorage.setItem('abhyasos_seen_popup_ids', JSON.stringify(seen.slice(0, 50)));
      }
    } catch { /* ignore */ }
    if (dismissSession) {
      try { sessionStorage.setItem('abhyasos_exam_banner_dismissed', '1'); } catch { /* ignore */ }
    }
  };

  dismissBtn.addEventListener('click', () => {
    markSeen(true);
    banner.remove();
  });

  actions.appendChild(dismissBtn);
  banner.appendChild(textWrap);
  banner.appendChild(actions);
  const gate = document.getElementById('guestGateBanner');
  if (gate && gate.parentNode === mainEl) {
    gate.insertAdjacentElement('afterend', banner);
  } else {
    mainEl.prepend(banner);
  }
}

async function checkTargetedExamPopup() {
  try {
    try {
      if (sessionStorage.getItem('abhyasos_exam_banner_dismissed') === '1') return;
    } catch { /* ignore */ }
    const res = await fetch('/api/feeds/notifications', { cache: 'no-cache' });
    if (!res.ok) return;
    const data = await res.json();
    const items = Array.isArray(data?.items) ? data.items : [];
    if (!items.length) return;

    let seen = [];
    try {
      const parsed = JSON.parse(localStorage.getItem('abhyasos_seen_popup_ids') || '[]');
      if (Array.isArray(parsed)) seen = parsed;
    } catch { /* ignore */ }

    const activeCls = document.getElementById('quickClassSwitcher')?.value
      || (typeof readSelectedClass === 'function' ? readSelectedClass() : '')
      || (typeof readProfile === 'function' ? readProfile()?.studentClass : '')
      || 'class12';
    const match = items.find((it) => it && it.id && !seen.includes(it.id) && isRelevantExamPopupNotice(it) && matchExamTarget(activeCls, it.target_exam));
    if (match) {
      showExamPopupBanner(match);
    }
  } catch { /* ignore offline or absent feed */ }
}

// Boot: restore persistent HttpOnly PHP session cookie automatically across page refreshes
async function bootApp() {
  const isAppEmbed = document.documentElement.dataset.appEmbed === '1';
  initChrome();
  initNetworkStatusBanner();
  initGlobalSearch();
  applyGlobalLang();
  initOnboardingAndSwitcher();
  if (!isAppEmbed) {
    initCookieBanner();
    setTimeout(checkTargetedExamPopup, 1500);
  }
  ensureUrduFontLoaded();
  registerServiceWorker();

  const page = document.body.dataset.page;
  if (page === 'dashboard') initDashboard();
  else if (page === 'notes' && typeof initNotes === 'function') initNotes();
  else if (page === 'cbt' && typeof initCbt === 'function') initCbt();
  else if (page === 'team') initTeam();
  else if (page === 'settings') initSettings();
  else if (page === 'ai-class' && typeof initAiClass === 'function') initAiClass();
  else if (page === 'print' && typeof window.AbhyasPrint?.initPrintStudio === 'function') window.AbhyasPrint.initPrintStudio();

  try {
    const me = await api('/api/auth/me');
    if (me && me.user) {
      currentUser = me.user;
      const uidStr = String(currentUser.id || '');
      let storedUid = '';
      try { storedUid = localStorage.getItem('abhyas_class_uid') || ''; } catch { /* ignore */ }
      const hasSaved = typeof hasExplicitClassSelection === 'function' ? hasExplicitClassSelection() : false;
      if ((!hasSaved || storedUid !== uidStr) && currentUser.student_class && typeof applyClassSelection === 'function') {
        if (typeof saveSelectedClass === 'function') saveSelectedClass(currentUser.student_class);
        applyClassSelection(currentUser.student_class);
      }
      try { if (uidStr) localStorage.setItem('abhyas_class_uid', uidStr); } catch { /* ignore */ }
      updateSessionUi();
      window.dispatchEvent(new CustomEvent('abhyas:auth', { detail: { user: currentUser } }));
      if (page === 'dashboard') initDashboard();
    }
  } catch {
    // Guest session is expected when not logged in
  }
  if (!currentUser && typeof handleFirebaseRedirectResult === 'function') {
    await handleFirebaseRedirectResult();
  }
  if (!currentUser && typeof initGoogleOneTap === 'function') {
    initGoogleOneTap();
  }
  enforceGuestGate();

  const authParams = new URLSearchParams(window.location.search);
  const nextPath = String(authParams.get('next') || '').trim();
  if (currentUser) {
    const isAdminTarget = nextPath === '/admin' || nextPath.startsWith('/admin/');
    const userRole = String(currentUser.role || 'student').toLowerCase();
    const allowNext = nextPath.startsWith('/') && !nextPath.startsWith('//') && nextPath !== window.location.pathname + window.location.search
      && (!isAdminTarget || !['student', 'topper', 'guest'].includes(userRole));
    if (allowNext) {
      location.assign(nextPath);
      return;
    }
    if (typeof stripSigninQueryParam === 'function') stripSigninQueryParam();
  } else if (authParams.get('signin') === '1' && typeof openAuthModal === 'function') {
    openAuthModal();
  } else if (typeof maybeOpenSetupWizard === 'function') {
    maybeOpenSetupWizard();
  }
}

if (document.readyState !== 'complete') {
  document.addEventListener('DOMContentLoaded', bootApp, { once: true });
} else {
  bootApp();
}
