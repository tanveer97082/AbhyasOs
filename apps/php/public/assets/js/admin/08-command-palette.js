// ---- Command Palette (sub-phase 4.2) ----
// Ctrl+K / Cmd+K quick jump to admin panels (chapters, users, settings, notices,
// teams, media, reports, appearance, tools, dashboard). Selecting a target reuses
// the existing sidebar navigation (switchTab), so palette jumps equal sidebar clicks.

const CMD_PALETTE_TARGETS = [
  { id: 'dashboard', icon: 'dashboard', hint: 'Admin home' },
  { id: 'chapters', icon: 'chapters', hint: 'Content · Notes' },
  { id: 'search', icon: 'search', hint: 'Search all content' },
  { id: 'users', icon: 'users', hint: 'Community · Roles' },
  { id: 'access-reviews', icon: 'shield', hint: 'Community · Grants' },
  { id: 'settings', icon: 'settings', hint: 'System' },
  { id: 'security', icon: 'shield', hint: 'System · MFA & sessions' },
  { id: 'ai', icon: 'ai', hint: 'System · AI Console' },
  { id: 'builder', icon: 'layout', hint: 'System · Page Builder' },
  { id: 'theme-tokens', icon: 'appearance', hint: 'System · Design Tokens' },
  { id: 'theme-layout', icon: 'layout', hint: 'System · Header & Nav' },
  { id: 'theme-presets', icon: 'appearance', hint: 'System · Theme Presets' },
  { id: 'theme-css', icon: 'code', hint: 'System · Custom CSS' },
  { id: 'feeds', icon: 'feeds', hint: 'Content · Notices' },
  { id: 'mcqs', icon: 'mcqs', hint: 'Content · Question bank' },
  { id: 'mcq-qa-report', icon: 'mcq-qa-report', hint: 'Content · QA Report' },
  { id: 'media', icon: 'media', hint: 'Content · Ebooks' },
  { id: 'teams', icon: 'teams', hint: 'Community · Batches' },
  { id: 'reports', icon: 'reports', hint: 'Community · Moderation' },
  { id: 'my-reports', icon: 'reports', hint: 'Community · My reports' },
  { id: 'report-submission', icon: 'reports', hint: 'Community · Submit report' },
  { id: 'bilingual-report', icon: 'bilingual-report', hint: 'Community · Bilingual' },
  { id: 'import-provenance', icon: 'upload', hint: 'Community · Import' },
  { id: 'appearance', icon: 'appearance', hint: 'System · Flags' },
  { id: 'tools', icon: 'tools', hint: 'System · Backup' },
];

let cmdPaletteIsOpen = false;
let cmdPaletteLastFocus = null;
let cmdPaletteIndex = -1;
let cmdPaletteItems = [];

function cmdPaletteLabel(target) {
  const titles = uiLang === 'hi' ? SECTION_TITLES_HI : SECTION_TITLES;
  return titles[target.id] || target.label || target.id;
}

function cmdPaletteVisibleTargets() {
  return CMD_PALETTE_TARGETS.filter((t) => allowedTabs.includes(t.id));
}

function cmdPaletteHighlightParts(label, q) {
  const lower = String(label).toLowerCase();
  const i = q.length > 0 ? lower.indexOf(q) : -1;
  if (i < 0) return [el('span', { text: String(label) })];
  const parts = [];
  if (i > 0) parts.push(el('span', { text: String(label).slice(0, i) }));
  parts.push(el('em', { text: String(label).slice(i, i + q.length) }));
  if (i + q.length < String(label).length) parts.push(el('span', { text: String(label).slice(i + q.length) }));
  return parts;
}

function setCmdPaletteHighlight(index) {
  cmdPaletteItems.forEach((item, i) => {
    const active = i === index;
    item.classList.toggle('is-active', active);
    item.setAttribute('aria-selected', active ? 'true' : 'false');
    if (active) item.scrollIntoView({ block: 'nearest' });
  });
  cmdPaletteIndex = index;
}

function renderCmdPalette(query) {
  const q = String(query || '').trim().toLowerCase();
  const list = document.getElementById('wpCmdPaletteResults');
  const empty = document.getElementById('wpCmdPaletteEmpty');
  if (!list) return;
  clear(list);
  const matches = cmdPaletteVisibleTargets().filter((t) => q === '' || cmdPaletteLabel(t).toLowerCase().includes(q));
  // Targets whose label starts with the query float to the top.
  matches.sort((a, b) => {
    const la = cmdPaletteLabel(a).toLowerCase();
    const lb = cmdPaletteLabel(b).toLowerCase();
    const sa = la.startsWith(q);
    const sb = lb.startsWith(q);
    if (sa && !sb) return -1;
    if (!sa && sb) return 1;
    return 0;
  });
  cmdPaletteItems = [];
  for (const t of matches) {
    const item = el('li', {
      role: 'option',
      'aria-selected': 'false',
      tabindex: '-1',
      class: 'wp-cmd-palette-item',
      'data-target': t.id,
    },
      el('span', { class: 'wp-cmd-palette-icon' }, svgIcon(t.icon, 'wp-svg wp-svg-sm')),
      el('span', { class: 'wp-cmd-palette-label' }, ...cmdPaletteHighlightParts(cmdPaletteLabel(t), q)),
      el('span', { class: 'wp-cmd-palette-hint', text: t.hint })
    );
    item.addEventListener('click', () => cmdPaletteSelect(t));
    list.appendChild(item);
    cmdPaletteItems.push(item);
  }
  const hasMatches = matches.length > 0;
  list.hidden = !hasMatches && q.length > 0;
  empty.hidden = hasMatches || q.length === 0;
  setCmdPaletteHighlight(hasMatches ? 0 : -1);
}

function cmdPaletteSelect(target) {
  if (!target || !allowedTabs.includes(target.id)) return;
  cmdPaletteClose();
  switchTab(target.id);
  setStatus('Jumped to ' + cmdPaletteLabel(target), 'ok');
}

function cmdPaletteOpen() {
  if (cmdPaletteIsOpen) return;
  const palette = document.getElementById('wpCmdPalette');
  const input = document.getElementById('wpCmdPaletteInput');
  if (!palette || !input) return;
  // Close the "New" quick actions dropdown if open.
  const newList = document.getElementById('wpNewList');
  const newBtn = document.getElementById('wpNewBtn');
  if (newList && !newList.hidden) {
    newList.hidden = true;
    if (newBtn) newBtn.setAttribute('aria-expanded', 'false');
  }
  cmdPaletteLastFocus = document.activeElement;
  palette.hidden = false;
  cmdPaletteIsOpen = true;
  cmdPaletteIndex = -1;
  cmdPaletteItems = [];
  input.value = '';
  renderCmdPalette('');
  setTimeout(function () { input.focus(); }, 20);
}

function cmdPaletteClose() {
  if (!cmdPaletteIsOpen) return;
  const palette = document.getElementById('wpCmdPalette');
  if (palette) palette.hidden = true;
  cmdPaletteIsOpen = false;
  cmdPaletteIndex = -1;
  cmdPaletteItems = [];
  const lastFocus = cmdPaletteLastFocus;
  cmdPaletteLastFocus = null;
  if (lastFocus && typeof lastFocus.focus === 'function') {
    setTimeout(function () {
      if (document.contains(lastFocus)) lastFocus.focus();
    }, 20);
  }
}

function cmdPaletteToggle() {
  if (cmdPaletteIsOpen) cmdPaletteClose(); else cmdPaletteOpen();
}

document.addEventListener('keydown', function (e) {
  if (!cmdPaletteIsOpen) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    cmdPaletteClose();
    return;
  }
  if (e.key === 'Tab') {
    e.preventDefault();
    const palette = document.getElementById('wpCmdPalette');
    var focusables = Array.from(palette.querySelectorAll('input, button'));
    var cur = focusables.indexOf(document.activeElement);
    var dir = e.shiftKey ? -1 : 1;
    var next = focusables[(cur + dir + focusables.length) % focusables.length];
    if (next) next.focus();
    return;
  }
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    if (cmdPaletteItems.length === 0) return;
    setCmdPaletteHighlight((cmdPaletteIndex + 1) % cmdPaletteItems.length);
    return;
  }
  if (e.key === 'ArrowUp') {
    e.preventDefault();
    if (cmdPaletteItems.length === 0) return;
    setCmdPaletteHighlight(cmdPaletteIndex - 1 < 0 ? cmdPaletteItems.length - 1 : cmdPaletteIndex - 1);
    return;
  }
  if (e.key === 'Enter') {
    e.preventDefault();
    if (cmdPaletteIndex >= 0) {
      var item = cmdPaletteItems[cmdPaletteIndex];
      cmdPaletteSelect({ id: item.getAttribute('data-target') });
    }
    return;
  }
});

document.getElementById('wpCmdPaletteToggle')?.addEventListener('click', function () {
  cmdPaletteToggle();
});
document.getElementById('wpCmdPaletteInput')?.addEventListener('input', function (e) {
  renderCmdPalette(e.target.value);
});
document.querySelectorAll('[data-close-cmd-palette]').forEach(function (btn) {
  btn.addEventListener('click', cmdPaletteClose);
});

window.wpCmdPalette = {
  open: cmdPaletteOpen,
  close: cmdPaletteClose,
  toggle: cmdPaletteToggle,
  isOpen: function () { return cmdPaletteIsOpen; },
};
