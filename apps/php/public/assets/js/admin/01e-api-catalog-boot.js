// ---- API Wrapper (Persistent PHP Session Cookie + CSRF + 15s Timeout) ----
async function api(path, opts = {}) {
  const method = (opts.method || 'GET').toUpperCase();
  const headers = Object.assign({ 'X-Requested-With': 'XMLHttpRequest' }, opts.headers || {});
  if (!(opts.body instanceof FormData)) headers['Content-Type'] = 'application/json';
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  if (csrfToken && !['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    headers['X-CSRF-Token'] = csrfToken;
  }
  const isIdempotent = method === 'GET' || method === 'HEAD';
  const timeoutMs = Number(opts.timeoutMs) > 0 ? Number(opts.timeoutMs) : 15000;
  const skipCache = opts.skipCache === true;
  const startMs = Date.now();
  let lastErr = null;

  // Offline: serve cached GET response if available (unless cache bypassed).
  if (isIdempotent && !navigator.onLine && !skipCache) {
    const cached = getCachedGetResponse(path);
    if (cached !== null) {
      toast('Loading from offline cache', 'info');
      return cached;
    }
    throw new Error('Offline and no cached data available.');
  }

  const runAttempt = async (attemptNo) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(path, {
        method,
        credentials: 'same-origin',
        headers,
        signal: controller.signal,
        body: opts.body ? (opts.body instanceof FormData ? opts.body : JSON.stringify(opts.body)) : undefined,
      });
      const rtt = Date.now() - startMs;
      if (rtt > SLOW_RTT_MS && networkState === 'online') {
        networkState = 'slow';
        const dict = ADMIN_I18N.en;
        toast(dict.slow_network || 'Slow network', 'warn');
      }
      const data = await res.json().catch(() => ({ ok: false, error: 'Invalid JSON response.' }));
      if (data && typeof data.csrfToken === 'string' && data.csrfToken) {
        csrfToken = data.csrfToken;
      }
      if (!res.ok || (data && data.ok === false)) {
        throw new Error((data && data.error) || `HTTP ${res.status}`);
      }
      // Cache successful idempotent GET responses for offline use.
      if (isIdempotent && res.ok && !(opts.body instanceof FormData)) {
        cacheGetResponse(path, data);
      }
      return data;
    } catch (err) {
      lastErr = err;
      // Retry idempotent GETs on timeout / network failure with backoff.
      if (
        isIdempotent
        && attemptNo < RETRY_MAX_ATTEMPTS
        && (err.name === 'AbortError' || /Failed to fetch/.test(err.message) || !navigator.onLine)
      ) {
        const backoff = RETRY_BASE_MS * Math.pow(2, attemptNo - 1);
        await new Promise((r) => setTimeout(r, backoff));
        return runAttempt(attemptNo + 1);
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    return await runAttempt(1);
  } catch (err) {
    // Last resort: offline GET cache.
    if (isIdempotent && !skipCache) {
      const cached = getCachedGetResponse(path);
      if (cached !== null) {
        toast('Network error — showing cached data', 'warn');
        return cached;
      }
    }
    throw err;
  }
}

function applyAdminLang() {
  const dict = ADMIN_I18N[uiLang] ?? ADMIN_I18N.en;
  const titles = SECTION_TITLES;
  document.documentElement.dir = uiLang === 'ur' ? 'rtl' : 'ltr';
  document.documentElement.lang = uiLang;
  document.getElementById('wpSectionTitle').textContent = titles[activeTab] || activeTab;
  document.getElementById('wpBreadcrumbLeaf').textContent = titles[activeTab] || activeTab;

  const prefixEl = document.getElementById('wpBreadcrumbPrefix');
  if (prefixEl) prefixEl.textContent = dict.breadcrumbPrefix;

  const newBtnLabel = document.getElementById('wpNewBtnLabel');
  if (newBtnLabel) newBtnLabel.textContent = dict.newBtn;

  const healthLabel = document.getElementById('wpHealthLabel');
  if (healthLabel) healthLabel.textContent = dict.ready;

  const visitLabel = document.getElementById('wpVisitPortalLabel');
  if (visitLabel) visitLabel.textContent = dict.visitPortal;

  const authLabel = document.getElementById('wpAuthBtnLabel');
  if (authLabel) authLabel.textContent = currentUser ? dict.logOut : dict.signIn;

  document.querySelectorAll('[data-i18n]').forEach((node) => {
    const key = node.dataset.i18n;
    if (key && dict[key]) node.textContent = dict[key];
  });
  document.querySelectorAll('.wp-menu-group[data-i18n-group]').forEach((grp) => {
    const key = grp.dataset.i18nGroup;
    if (key && dict.groups[key]) grp.textContent = dict.groups[key];
  });
  document.querySelectorAll('[data-wp-nav]').forEach((b) => {
    const lbl = b.querySelector('.wp-menu-label');
    if (lbl && titles[b.dataset.wpNav]) lbl.textContent = titles[b.dataset.wpNav];
  });

  // Keep the top-bar language selector in sync with the current uiLang.
  const langSel = document.getElementById('wpAdminLangSelect');
  if (langSel) langSel.value = uiLang;
}

// ---- Catalog Cascading Dropdowns (Class -> Subject -> Chapter) ----
async function fetchSubjectsForClass(classId) {
  if (subjectsCache[classId]) return subjectsCache[classId];
  try {
    const data = await api(`/api/subjects?class=${encodeURIComponent(classId)}`);
    const list = Array.isArray(data.subjects) ? data.subjects : [];
    subjectsCache[classId] = list;
    return list;
  } catch {
    return [];
  }
}

function baseSubjectKey(subjectId) {
  return String(subjectId || 'physics')
    .toLowerCase()
    .replace(/(bseb|cb)?(6|7|8|9|10|11|12)$/, '');
}

function renderChapterOptions(selectEl, chapters, filterText, preferredId) {
  clear(selectEl);
  const q = String(filterText || '').trim().toLowerCase();
  const matches = chapters.filter((ch) => {
    if (!q) return true;
    return String(ch.i).includes(q)
      || String(ch.e || '').toLowerCase().includes(q)
      || String(ch.h || '').toLowerCase().includes(q);
  });
  if (!matches.length) {
    selectEl.appendChild(el('option', { value: '1', text: t('cms_no_chapters') }));
    return;
  }
  let foundPreferred = false;
  for (const ch of matches) {
    const title = ch.e || ch.h || `Chapter ${ch.i}`;
    const opt = el('option', { value: String(ch.i), text: `Ch ${ch.i}: ${title}` });
    if (String(ch.i) === String(preferredId)) {
      opt.selected = true;
      foundPreferred = true;
    }
    selectEl.appendChild(opt);
  }
  if (!foundPreferred && selectEl.options.length > 0) selectEl.options[0].selected = true;
}

async function syncSubjectAndChapters(prefix, autoLoadFn) {
  const clsEl = document.getElementById(`${prefix}Class`);
  const subjEl = document.getElementById(`${prefix}Subject`);
  const chSel = document.getElementById(`${prefix}ChapterSelect`);
  const chHidden = document.getElementById(`${prefix}ChapterId`);
  const searchEl = document.getElementById(`${prefix}ChapterSearch`);
  if (!clsEl || !subjEl || !chSel) return;

  const list = await fetchSubjectsForClass(clsEl.value);
  const prevSubj = subjEl.value;
  if (list.length) {
    clear(subjEl);
    let matched = false;
    for (const s of list) {
      const label = s.e || s.i;
      const opt = el('option', { value: s.i, text: label });
      if (s.i === prevSubj) { opt.selected = true; matched = true; }
      subjEl.appendChild(opt);
    }
    if (!matched) subjEl.options[0].selected = true;
  }

  const activeEntry = list.find((s) => s.i === subjEl.value) || list[0];
  const chapters = activeEntry && Array.isArray(activeEntry.c) ? activeEntry.c : [{ i: 1, e: 'Chapter 1' }];
  if (prefix === 'cms') cmsChaptersList = chapters;
  else mcqChaptersList = chapters;

  renderChapterOptions(chSel, chapters, searchEl?.value || '', chHidden?.value || '1');
  if (chHidden) chHidden.value = chSel.value || '1';
  if (autoLoadFn) autoLoadFn();
}

function updateChaptersForSubject(prefix) {
  const clsEl = document.getElementById(`${prefix}Class`);
  const subjEl = document.getElementById(`${prefix}Subject`);
  const chSel = document.getElementById(`${prefix}ChapterSelect`);
  const chHidden = document.getElementById(`${prefix}ChapterId`);
  const searchEl = document.getElementById(`${prefix}ChapterSearch`);
  const list = subjectsCache[clsEl?.value] || [];
  const entry = list.find((s) => s.i === subjEl?.value);
  const chapters = entry && Array.isArray(entry.c) ? entry.c : [{ i: 1, e: 'Chapter 1' }];
  if (prefix === 'cms') cmsChaptersList = chapters;
  else mcqChaptersList = chapters;
  renderChapterOptions(chSel, chapters, searchEl?.value || '', '1');
  if (chHidden) chHidden.value = chSel?.value || '1';
}

// Initialize network state (online/slow/offline) and start listening for
// connectivity changes so the admin UI can show slow/offline indicators.
classifyNetworkState();
registerNetworkListeners();

// ---- KaTeX (math rendering) — loaded on demand, never on every admin page ----
// Used by the Chapters & Notes CMS math preview. Imported as classic scripts so
// window.katex / window.renderMathInElement are populated for the chunk code.
let katexReady = null;
async function ensureKatexLoaded() {
  if (window.katex && window.renderMathInElement) return true;
  if (katexReady) return katexReady;
  katexReady = (async () => {
    try {
      if (!document.querySelector('link[data-abhyas-katex]')) {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = '/assets/vendor/katex/katex.min.css';
        link.setAttribute('data-abhyas-katex', '1');
        document.head.appendChild(link);
      }
      await import('/assets/vendor/katex/katex.min.js');
      await import('/assets/vendor/katex/auto-render.min.js');
      return Boolean(window.katex && window.renderMathInElement);
    } catch (err) {
      console.warn('[Admin] KaTeX failed to load:', err);
      return false;
    }
  })();
  return katexReady;
}
