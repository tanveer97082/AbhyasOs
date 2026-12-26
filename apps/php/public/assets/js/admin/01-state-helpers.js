const SECTION_TITLES = {
  dashboard: 'Dashboard',
  chapters: 'Chapters & Notes',
  mcqs: 'MCQ Bank & Tagger',
  media: 'Media & Ebooks',
  feeds: 'Feeds & Notices',
  teams: 'Teams & Batches',
  users: 'Users & Roles',
  reports: 'Reports & Moderation',
  appearance: 'Appearance & Flags',
  tools: 'Tools & Backup',
  settings: 'Settings',
};

const CAP_DESC = {
  manage_options: 'Site settings, flags, backups & audit logs',
  edit_chapters: 'Create and edit chapter notes, taxonomy & media',
  publish_chapters: 'Publish or unpublish chapters to learners',
  manage_mcqs: 'Edit MCQs, options, topics & difficulty tiers',
  manage_users: 'View users, reset progress & temporary passwords',
  moderate_reports: 'Review and resolve flagged questions & mistakes',
  manage_teams: 'Manage group batches and team test cohorts',
  view_analytics: 'Access system metrics and health diagnostics',
};

const TIER_LIST = ['foundation', 'board', 'neet', 'jee'];
const TIER_LABELS = { foundation: 'Foundation', board: 'Board', neet: 'NEET', jee: 'JEE' };
const TIER_LAYER = { foundation: 1, board: 2, neet: 3, jee: 4 };
const TIER_LEVEL = { foundation: 'L1', board: 'L2', neet: 'L3', jee: 'L4' };

const SVG_NS = 'http://www.w3.org/2000/svg';
const ICONS = {
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  alert: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
  edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>',
  key: '<path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>',
  save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>',
  external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
};

const SECTION_TITLES_HI = {
  dashboard: 'डैशबोर्ड',
  chapters: 'अध्याय और नोट्स',
  mcqs: 'MCQ बैंक और टैगर',
  media: 'मीडिया और ईबुक',
  feeds: 'फ़ीड्स और सूचनाएँ',
  teams: 'टीम्स और बैच',
  users: 'यूज़र्स और रोल्स',
  reports: 'रिपोर्ट और मॉडरेशन',
  appearance: 'फ़ीचर फ्लैग्स',
  tools: 'टूल्स और बैकअप',
  settings: 'सेटिंग्स',
};

const ADMIN_I18N = {
  en: {
    groups: { Overview: 'Overview', Content: 'Content', Community: 'Community', System: 'System' },
    newBtn: 'New',
    quick_chapters: 'Edit Chapter Notes',
    quick_mcqs: 'Tag MCQ Bank',
    quick_feeds: 'Publish Notice',
    quick_teams: 'New Team Test',
    ready: 'Ready',
    signIn: 'Sign In',
    logOut: 'Log Out',
    visitPortal: 'Visit Portal',
    breadcrumbPrefix: 'Admin /',
  },
  hi: {
    groups: { Overview: 'अवलोकन', Content: 'सामग्री', Community: 'समुदाय', System: 'सिस्टम' },
    newBtn: 'नया',
    quick_chapters: 'अध्याय नोट्स संपादित करें',
    quick_mcqs: 'MCQ बैंक टैग करें',
    quick_feeds: 'सूचना प्रकाशित करें',
    quick_teams: 'नया टीम टेस्ट',
    ready: 'तैयार',
    signIn: 'साइन इन',
    logOut: 'लॉग आउट',
    visitPortal: 'पोर्टल देखें',
    breadcrumbPrefix: 'एडमिन /',
  },
};

// In-memory state (login persists via HttpOnly PHP session cookie; zero tokens in web storage)
let authToken = null;
let csrfToken = null;
let currentUser = null;
let allowedTabs = [];
let currentCaps = [];
let allRoles = [];
let allCapabilities = [];
let activeTab = 'dashboard';
let uiLang = 'en';
try { uiLang = localStorage.getItem('abhyas_lang') === 'hi' ? 'hi' : 'en'; } catch { /* ignore */ }

// Catalog state for cascading Class -> Subject -> Chapter selectors
const subjectsCache = {};
let cmsChaptersList = [];
let mcqChaptersList = [];
let cmsActiveLang = 'hi';
let cmsPreviewMode = 'katex';
let cmsChapterObj = null;
let cmsTaxSubjectKey = 'physics';
let previewTimer = null;
let ebooksCache = { subjects: {}, subjectIndex: [] };
let loadedNotices = [];
let loadedTeams = [];

// MCQ editor state
let mcqChapterObj = null;
let loadedMcqs = [];
let mcqTopicsList = [];
let mcqTierFilter = '';
let mcqSearchQuery = '';
let mcqPage = 1;
const MCQ_PER_PAGE = 10;
const mcqSelectedIds = new Set();

// Users pagination & filter state
let allUsersLoaded = [];
let userRoleFilter = '';
let userStatusFilter = '';
let userPage = 1;
const USERS_PER_PAGE = 12;
let userSearchTimer = null;

// Modal state
let confirmCallback = null;
let lastFocusedEl = null;

// ---- Safe DOM Helpers ----
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = String(v);
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    node.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
  return node;
}

function svgIcon(name, sizeClass = 'wp-svg wp-svg-sm') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', sizeClass);
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  const raw = ICONS[name] || ICONS.alert;
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<svg xmlns="${SVG_NS}">${raw}</svg>`, 'image/svg+xml');
  Array.from(doc.documentElement.childNodes).forEach((n) => svg.appendChild(document.importNode(n, true)));
  return svg;
}

function clear(node) {
  if (!node) return;
  while (node.firstChild) node.removeChild(node.firstChild);
}

// ---- Toast Notifications ----
function toast(msg, type = 'info') {
  const sr = document.getElementById('wpStatus');
  if (sr) sr.textContent = msg;

  const region = document.getElementById('wpToastRegion');
  if (!region) return;
  const iconName = type === 'ok' ? 'check' : type === 'error' ? 'alert' : 'alert';
  const closeBtn = el('button', { type: 'button', class: 'wp-toast-close', 'aria-label': 'Dismiss' }, svgIcon('x', 'wp-svg wp-svg-sm'));
  const card = el(
    'div',
    { class: `wp-toast${type === 'ok' ? ' is-ok' : type === 'error' ? ' is-error' : ''}`, role: 'status' },
    svgIcon(iconName, 'wp-svg wp-svg-sm'),
    el('div', { class: 'wp-toast-msg', text: msg }),
    closeBtn
  );
  const remove = () => {
    card.classList.remove('is-open');
    setTimeout(() => card.remove(), 220);
  };
  closeBtn.addEventListener('click', remove);
  region.appendChild(card);
  requestAnimationFrame(() => card.classList.add('is-open'));
  setTimeout(remove, type === 'error' ? 6800 : 4200);
}

function setStatus(msg, type = '') {
  toast(msg, type || 'info');
}

// ---- Skeletons & Empty States ----
function renderSkeletonRows(container, count = 5) {
  clear(container);
  const wrap = el('div', { class: 'wp-stack' });
  for (let i = 0; i < count; i++) wrap.appendChild(el('div', { class: 'wp-skel wp-skel-row' }));
  container.appendChild(wrap);
}

function renderSkeletonCards(container, count = 3) {
  clear(container);
  const wrap = el('div', { class: 'wp-stack' });
  for (let i = 0; i < count; i++) wrap.appendChild(el('div', { class: 'wp-skel wp-skel-card' }));
  container.appendChild(wrap);
}

function renderEmpty(title, desc, actionNode = null) {
  return el('div', { class: 'wp-empty' }, el('strong', { text: title }), el('span', { text: desc }), actionNode);
}

function renderErrorEmpty(title, desc, onRetry) {
  const retry = el('button', {
    type: 'button',
    class: 'wp-btn wp-btn-sm wp-btn-primary',
    text: 'Retry',
    onclick: onRetry ? () => { onRetry(); } : undefined,
  });
  return el('div', { class: 'wp-empty' },
    el('strong', { text: title }),
    el('span', { text: desc }),
    retry
  );
}

function renderPagination(container, page, total, perPage, onPage) {
  clear(container);
  if (total <= 0) return;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const start = (page - 1) * perPage + 1;
  const end = Math.min(total, page * perPage);
  const info = el('span', { class: 'wp-tabular', text: `Showing ${start}–${end} of ${total}` });
  const btns = el('div', { class: 'wp-page-btns' });

  const addBtn = (label, target, disabled, active) => {
    btns.appendChild(el('button', {
      type: 'button',
      class: `wp-page-btn${active ? ' is-active' : ''}`,
      text: label,
      disabled,
      onclick: () => onPage(target),
    }));
  };

  addBtn('Prev', page - 1, page <= 1, false);
  const from = Math.max(1, page - 2);
  const to = Math.min(totalPages, from + 4);
  for (let p = from; p <= to; p++) addBtn(String(p), p, false, p === page);
  addBtn('Next', page + 1, page >= totalPages, false);

  container.appendChild(info);
  container.appendChild(btns);
}

// ---- Modals ----
function openModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  lastFocusedEl = document.activeElement;
  modal.hidden = false;
  const firstInput = modal.querySelector('input:not([type="hidden"]), select, textarea, button:not(.wp-modal-close)');
  if (firstInput) setTimeout(() => firstInput.focus(), 20);
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.hidden = true;
  if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
    lastFocusedEl.focus();
    lastFocusedEl = null;
  }
}

function askConfirm(title, message, okLabel, onConfirm) {
  document.getElementById('wpConfirmTitle').textContent = title;
  document.getElementById('wpConfirmBody').textContent = message;
  const okBtn = document.getElementById('wpConfirmOkBtn');
  okBtn.textContent = okLabel || 'Confirm';
  confirmCallback = onConfirm;
  openModal('wpConfirmModal');
}

// ---- Mobile Drawer Helpers ----
function setMobileDrawer(open) {
  const sb = document.getElementById('wpSidebar');
  const bd = document.getElementById('wpSidebarBackdrop');
  const toggle = document.getElementById('wpSidebarToggle');
  sb?.classList.toggle('is-open', open);
  toggle?.setAttribute('aria-expanded', open ? 'true' : 'false');
  if (bd) {
    if (open) {
      bd.hidden = false;
      requestAnimationFrame(() => bd.classList.add('is-visible'));
    } else {
      bd.classList.remove('is-visible');
      setTimeout(() => { bd.hidden = true; }, 200);
    }
  }
}

// ---- API Wrapper (Persistent PHP Session Cookie + CSRF + 15s Timeout) ----
async function api(path, opts = {}) {
  const method = (opts.method || 'GET').toUpperCase();
  const headers = Object.assign({ 'X-Requested-With': 'XMLHttpRequest' }, opts.headers || {});
  if (!(opts.body instanceof FormData)) headers['Content-Type'] = 'application/json';
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  if (csrfToken && !['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    headers['X-CSRF-Token'] = csrfToken;
  }
  const controller = new AbortController();
  const timeoutMs = Number(opts.timeoutMs) > 0 ? Number(opts.timeoutMs) : 15000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res;
  try {
    res = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers,
      signal: controller.signal,
      body: opts.body ? (opts.body instanceof FormData ? opts.body : JSON.stringify(opts.body)) : undefined,
    });
  } catch (err) {
    if (err && err.name === 'AbortError') {
      throw new Error('Request timed out after 15 seconds. Please try again.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
  const data = await res.json().catch(() => ({ ok: false, error: 'Invalid JSON response.' }));
  if (data && typeof data.csrfToken === 'string' && data.csrfToken) {
    csrfToken = data.csrfToken;
  }
  if (!res.ok || (data && data.ok === false)) {
    throw new Error((data && data.error) || `HTTP ${res.status}`);
  }
  return data;
}

function applyAdminLang() {
  const dict = ADMIN_I18N[uiLang] || ADMIN_I18N.en;
  const titles = uiLang === 'hi' ? SECTION_TITLES_HI : SECTION_TITLES;
  document.getElementById('wpLangToggle').textContent = uiLang === 'hi' ? 'हिं → EN' : 'EN → हिं';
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
    selectEl.appendChild(el('option', { value: '1', text: 'No matching chapters' }));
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
