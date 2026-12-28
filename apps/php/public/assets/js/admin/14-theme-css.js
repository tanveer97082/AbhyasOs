// ---- Custom CSS editor (Phase 6.6 — safe customization) ----
// Optional custom CSS for the theme: restricted, size-limited (10 KB),
// sanitized, previewable and revisioned — without exposing source/theme file
// editing. The server remains authoritative (POST /api/v1/theme/css
// re-validates and returns 422 with {path, code, message} details); the
// client mirrors the same rules for immediate feedback.
//
// Flow: edits save as a draft (theme_custom_css_draft); the preview injects
// the CSS scoped to the preview root only (<style id="wp-theme-custom-css">);
// Publish promotes the draft to the published theme_custom_css (previous
// published CSS is revisioned server-side). The tokens publish flow
// (POST /api/v1/theme/tokens/publish) also promotes a pending CSS draft.

const THEME_CSS_MAX_BYTES = 10240;
const THEME_CSS_STYLE_ID = 'wp-theme-custom-css';

let themeCssRoot = null;
let themeCssPreviewRoot = null;
let themeCssValue = '';      // current textarea content
let themeCssSaved = '';      // last server-returned css (draft or published)
let themeCssSource = 'none'; // none | draft | published
let themeCssDirty = false;
let themeCssBeforeUnload = false;

function initThemeCss() {
  themeCssRoot = document.getElementById('wpThemeCssRoot');
  if (!themeCssRoot) return;
  loadThemeCss().then(renderThemeCss).catch(function (err) {
    clear(themeCssRoot);
    themeCssRoot.appendChild(renderErrorEmpty(t('theme_css_title'), err.message, initThemeCss));
    toast('Failed to load custom CSS: ' + err.message, 'error');
  });
}

async function loadThemeCss() {
  var data = await api('/api/v1/theme/css');
  themeCssValue = data && typeof data.css === 'string' ? data.css : '';
  themeCssSaved = themeCssValue;
  themeCssSource = data && data.source ? data.source : 'none';
  syncThemeCssDirty();
}

function themeCssByteLength(s) {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(s).length;
  }
  // Fallback for very old browsers: UTF-8 byte length via encodeURIComponent.
  return encodeURIComponent(s).replace(/%[A-Fa-f0-9]{2}/g, 'aa').length;
}

function themeCssFormatBytes(n) {
  if (n < 1024) return n + ' B';
  return (n / 1024).toFixed(1) + ' KB';
}

// ---- Client-side validation mirroring ThemeCss.php (server authoritative) ----

function themeCssDangerPatterns() {
  return [
    { re: /@import\b/i, code: 'import', message: '@import is not allowed in custom CSS.' },
    { re: /@charset\b|@namespace\b|@document\b/i, code: 'at_rule', message: 'Only @media, @supports, @keyframes and @font-face at-rules are allowed.' },
    { re: /url\s*\(\s*(?:"|')?\s*(?:javascript|vbscript|data)\s*:/i, code: 'dangerous_url', message: 'url() may not reference javascript:, vbscript: or data: URIs.' },
    { re: /(?:javascript|vbscript)\s*:/i, code: 'dangerous_scheme', message: 'javascript: and vbscript: URIs are not allowed in custom CSS.' },
    { re: /expression\s*\(/i, code: 'expression', message: 'expression() is not allowed in custom CSS.' },
    { re: /-moz-binding/i, code: 'moz_binding', message: '-moz-binding is not allowed in custom CSS.' },
    { re: /behavior\s*:/i, code: 'behavior', message: 'behavior: is not allowed in custom CSS.' },
    { re: /<\s*(?:script|iframe|object|embed|applet)\b/i, code: 'tag', message: 'HTML tags (script, iframe, object, embed, applet) are not allowed in custom CSS.' },
  ];
}

function validateThemeCssClient(css) {
  var details = [];
  var bytes = themeCssByteLength(css);
  if (bytes > THEME_CSS_MAX_BYTES) {
    details.push({ path: 'css', code: 'too_large', message: 'Custom CSS exceeds the 10 KB limit (' + bytes + ' bytes given, ' + THEME_CSS_MAX_BYTES + ' allowed).' });
  }
  if (/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(css)) {
    details.push({ path: 'css', code: 'control_chars', message: 'Custom CSS contains control characters.' });
  }
  // Strip comments before pattern checks (mirrors the server).
  var stripped = css.replace(/\/\*[\s\S]*?\*\//g, '');
  var patterns = themeCssDangerPatterns();
  for (var i = 0; i < patterns.length; i++) {
    if (patterns[i].re.test(stripped)) {
      details.push({ path: 'css', code: patterns[i].code, message: patterns[i].message });
    }
  }
  // Brace balance (light structural check; the server does the full parse).
  var depth = 0;
  for (var j = 0; j < stripped.length; j++) {
    if (stripped[j] === '{') depth++;
    if (stripped[j] === '}') depth--;
    if (depth < 0) break;
  }
  if (depth !== 0) {
    details.push({ path: 'css', code: 'unbalanced', message: 'CSS contains unbalanced braces.' });
  }
  return { valid: details.length === 0, details: details };
}

// ---- Preview scoping ----
// The injected <style> must affect the preview only, never the whole admin.
// Every rule selector is prefixed with the preview root selector; @media and
// @supports recurse; @keyframes/@font-face pass through unchanged (keyframe
// steps and font descriptors are not selectors).

function themeCssStripComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

function themeCssScopeForPreview(css, prefix) {
  var out = '';
  var i = 0;
  var n = css.length;
  var prelude = '';
  while (i < n) {
    var ch = css[i];
    if (ch === '{') {
      var trimmed = prelude.trim();
      prelude = '';
      // Find the matching close brace.
      var depth = 1;
      var j = i + 1;
      while (j < n && depth > 0) {
        if (css[j] === '{') depth++;
        else if (css[j] === '}') depth--;
        j++;
      }
      var inner = css.slice(i + 1, j - 1);
      if (trimmed.charAt(0) === '@') {
        var atName = (trimmed.replace(/^@\s*([a-zA-Z-]+).*/, '$1') || '').toLowerCase();
        if (atName === 'media' || atName === 'supports') {
          out += trimmed + ' {\n' + themeCssScopeForPreview(inner, prefix) + '}\n';
        } else {
          // @keyframes, @font-face and friends: keep verbatim.
          out += trimmed + ' {' + inner + '}\n';
        }
      } else if (trimmed !== '') {
        var selectors = trimmed.split(',');
        var scoped = [];
        for (var s = 0; s < selectors.length; s++) {
          var sel = selectors[s].trim();
          if (sel !== '') scoped.push(prefix + ' ' + sel);
        }
        out += scoped.join(',\n') + ' {' + inner + '}\n';
      }
      i = j;
      continue;
    }
    prelude += ch;
    i++;
  }
  return out;
}

function themeCssInjectPreview(css) {
  if (!themeCssPreviewRoot) return;
  var existing = themeCssPreviewRoot.querySelector('#' + THEME_CSS_STYLE_ID);
  if (existing) existing.remove();
  var clean = String(css || '').trim();
  if (clean === '') return;
  var scoped = themeCssScopeForPreview(themeCssStripComments(clean), '#wpThemeCssPreviewRoot');
  var style = document.createElement('style');
  style.id = THEME_CSS_STYLE_ID;
  style.textContent = scoped;
  themeCssPreviewRoot.appendChild(style);
}

function themeCssRemovePreview() {
  if (!themeCssPreviewRoot) return;
  var existing = themeCssPreviewRoot.querySelector('#' + THEME_CSS_STYLE_ID);
  if (existing) existing.remove();
}

// ---- Token variables for the preview shell (same --tt-* contract as 6.2) ----

function themeCssApplyTokenVars() {
  if (!themeCssPreviewRoot) return;
  api('/api/v1/theme/tokens').then(function (data) {
    var groups = data && data.groups ? data.groups : {};
    var css = '';
    for (var gkey in groups) {
      if (!Object.prototype.hasOwnProperty.call(groups, gkey)) continue;
      var group = groups[gkey];
      if (!group || typeof group !== 'object') continue;
      for (var tkey in group) {
        if (!Object.prototype.hasOwnProperty.call(group, tkey)) continue;
        css += '--tt-' + gkey + '-' + tkey + ': ' + String(group[tkey] || '') + '; ';
      }
    }
    themeCssPreviewRoot.style.cssText = css;
  }).catch(function () {
    // Tokens unavailable — preview falls back to bundled tp-* defaults.
  });
}

// ---- Rendering ----

function renderThemeCss() {
  if (!themeCssRoot) return;
  clear(themeCssRoot);
  var canSave = typeof can === 'function' && can('settings.save');

  var sourceLabel;
  var sourceClass = 'wp-badge-neutral';
  if (themeCssSource === 'draft') {
    sourceLabel = t('theme_css_source_draft');
    sourceClass = 'wp-badge-warn';
  } else if (themeCssSource === 'published') {
    sourceLabel = t('theme_css_source_published');
    sourceClass = 'wp-badge-success';
  } else {
    sourceLabel = t('theme_css_source_none');
  }

  // Editor card.
  var textarea = el('textarea', {
    class: 'wp-theme-css-textarea wp-code',
    id: 'wpThemeCssInput',
    spellcheck: 'false',
    autocomplete: 'off',
    disabled: !canSave,
    placeholder: '.tp-card {\n  border: 1px solid #e2e8f0;\n}\n\n.tp-h1:hover {\n  color: #059669;\n}',
  });
  textarea.value = themeCssValue;

  var sizeEl = el('span', { class: 'wp-theme-css-size', id: 'wpThemeCssSize', text: themeCssSizeText(themeCssValue) });
  var errEl = el('div', { class: 'wp-stack', id: 'wpThemeCssErrors' });

  // The textarea is a fresh element on every render, so bind unconditionally
  // (no duplicate-listener risk).
  textarea.addEventListener('input', function () {
    themeCssValue = textarea.value;
    updateThemeCssSize();
    syncThemeCssDirty();
  });

  themeCssRoot.appendChild(el('div', { class: 'wp-card wp-stack' },
    el('div', { class: 'wp-card-head' },
      el('div', null,
        el('h2', null, t('theme_css_title')),
        el('p', { class: 'wp-muted' }, t('theme_css_desc'))
      ),
      el('div', { class: 'wp-toolbar' },
        el('span', { class: 'wp-badge ' + sourceClass, id: 'wpThemeCssSourceBadge', text: sourceLabel }),
        sizeEl
      )
    ),
    el('p', { class: 'wp-muted' }, t('theme_css_server_authoritative')),
    el('label', { class: 'wp-field' },
      el('span', { text: t('theme_css_input') }),
      textarea,
      el('div', { class: 'wp-row-between' },
        el('span', { class: 'wp-muted', text: t('theme_css_hint') }),
        el('span', { class: 'wp-muted', id: 'wpThemeCssSizeMirror', text: themeCssSizeText(themeCssValue) })
      )
    ),
    errEl,
    el('div', { class: 'wp-row-end' },
      el('button', {
        type: 'button', class: 'wp-btn wp-btn-sm wp-btn-outline', id: 'wpThemeCssResetBtn',
        disabled: !canSave, onclick: resetThemeCss,
      }, svgIcon('undo', 'wp-svg wp-svg-sm'), t('theme_css_reset')),
      el('button', {
        type: 'button', class: 'wp-btn wp-btn-sm wp-btn-outline', id: 'wpThemeCssPreviewBtn',
        disabled: !canSave, onclick: previewThemeCss,
      }, svgIcon('eye', 'wp-svg wp-svg-sm'), t('theme_css_preview')),
      el('button', {
        type: 'button', class: 'wp-btn wp-btn-sm wp-btn-outline', id: 'wpThemeCssPublishBtn',
        disabled: !canSave || themeCssSource !== 'draft', onclick: publishThemeCss,
      }, svgIcon('check-circle', 'wp-svg wp-svg-sm'), t('theme_css_publish')),
      el('button', {
        type: 'button', class: 'wp-btn wp-btn-primary', id: 'wpThemeCssSaveBtn',
        disabled: !canSave, onclick: saveThemeCss,
      }, svgIcon('save', 'wp-svg wp-svg-sm'), t('theme_css_save'))
    ),
    el('p', { class: 'wp-muted wp-theme-dirty-hint', id: 'wpThemeCssDirtyHint', hidden: !themeCssDirty }, t('theme_css_dirty')),
    el('p', { class: 'wp-muted' }, canSave ? t('theme_css_save_hint') : t('theme_css_save_no_cap'))
  ));

  // Preview card.
  var shellChildren = [];
  if (typeof renderPreviewShell === 'function') {
    shellChildren = renderPreviewShell();
  } else {
    shellChildren = [
      el('header', { class: 'tp-header' }, el('div', { class: 'tp-brand', text: 'AbhyasOS' })),
      el('main', { class: 'tp-main' },
        el('section', { class: 'tp-hero' },
          el('h1', { class: 'tp-h1', text: 'Electric Charges and Fields' }),
          el('p', { class: 'tp-lead', text: 'Preview shell for custom CSS.' })
        )
      ),
    ];
  }
  themeCssRoot.appendChild(el('div', { class: 'wp-card wp-stack' },
    el('div', { class: 'wp-card-head' },
      el('div', null,
        el('h3', null, t('theme_css_preview_title')),
        el('p', { class: 'wp-muted' }, t('theme_css_preview_desc'))
      )
    ),
    el('div', { class: 'wp-theme-css-preview' },
      el('div', { class: 'tp-page', id: 'wpThemeCssPreviewRoot' }, shellChildren)
    ),
    el('p', { class: 'wp-muted' }, t('theme_css_preview_hint'))
  ));

  themeCssRoot.appendChild(el('div', { class: 'wp-card wp-stack' },
    el('div', { class: 'wp-card-head' },
      el('div', null,
        el('h3', { text: 'Custom CSS Revisions' }),
        el('p', { class: 'wp-muted', text: 'Restore a previous custom CSS snapshot as draft.' })
      ),
      el('button', {
        type: 'button', class: 'wp-btn wp-btn-sm wp-btn-outline', id: 'wpThemeCssRevisionsRefreshBtn',
        onclick: loadAndRenderThemeCssRevisions,
      }, svgIcon('refresh', 'wp-svg wp-svg-xs'), 'Load Revisions')
    ),
    el('div', { class: 'wp-feed-list', id: 'wpThemeCssRevisionsList' },
      el('p', { class: 'wp-muted', text: 'Click "Load Revisions" to view saved CSS snapshots.' })
    )
  ));

  themeCssPreviewRoot = document.getElementById('wpThemeCssPreviewRoot');
  themeCssApplyTokenVars();
  // Re-apply any CSS that is already saved/published so the preview is live.
  if (themeCssSaved.trim() !== '') {
    themeCssInjectPreview(themeCssSaved);
  }
  updateThemeCssSize();
  syncThemePreviewButtons();
}

function themeCssSizeText(css) {
  var bytes = themeCssByteLength(css);
  return themeCssFormatBytes(bytes) + ' / ' + themeCssFormatBytes(THEME_CSS_MAX_BYTES);
}

function updateThemeCssSize() {
  var bytes = themeCssByteLength(themeCssValue);
  var text = themeCssSizeText(themeCssValue);
  var over = bytes > THEME_CSS_MAX_BYTES;
  var sizeEl = document.getElementById('wpThemeCssSize');
  if (sizeEl) {
    sizeEl.textContent = text;
    sizeEl.classList.toggle('is-over', over);
  }
  var mirror = document.getElementById('wpThemeCssSizeMirror');
  if (mirror) {
    mirror.textContent = text;
    mirror.classList.toggle('is-over', over);
  }
}

function showThemeCssErrors(details) {
  var box = document.getElementById('wpThemeCssErrors');
  if (!box) return;
  clear(box);
  if (!details || details.length === 0) return;
  var list = el('div', { class: 'wp-card wp-stack', style: 'border-color: var(--wp-danger);' });
  for (var i = 0; i < details.length; i++) {
    list.appendChild(el('span', { class: 'wp-field-error', role: 'alert', text: details[i].message }));
  }
  box.appendChild(list);
}

function syncThemeCssDirty() {
  themeCssDirty = themeCssValue !== themeCssSaved;
  var hint = document.getElementById('wpThemeCssDirtyHint');
  if (hint) hint.hidden = !themeCssDirty;
  syncThemePreviewButtons();
  setThemeCssBeforeUnload(themeCssDirty);
}

function syncThemePreviewButtons() {
  var canSave = typeof can === 'function' && can('settings.save');
  var saveBtn = document.getElementById('wpThemeCssSaveBtn');
  var previewBtn = document.getElementById('wpThemeCssPreviewBtn');
  var resetBtn = document.getElementById('wpThemeCssResetBtn');
  var publishBtn = document.getElementById('wpThemeCssPublishBtn');
  var overLimit = themeCssByteLength(themeCssValue) > THEME_CSS_MAX_BYTES;
  if (saveBtn) saveBtn.disabled = !canSave;
  if (previewBtn) previewBtn.disabled = !canSave || overLimit;
  if (resetBtn) resetBtn.disabled = !canSave;
  if (publishBtn) publishBtn.disabled = !canSave || themeCssSource !== 'draft';
}

// ---- Actions ----

async function saveThemeCss() {
  var btn = document.getElementById('wpThemeCssSaveBtn');
  setBtnBusy(btn, true);
  showThemeCssErrors([]);
  try {
    var check = validateThemeCssClient(themeCssValue);
    if (!check.valid) {
      showThemeCssErrors(check.details);
      toast(t('theme_css_invalid'), 'error');
      return;
    }
    var data = await api('/api/v1/theme/css', { method: 'POST', body: { css: themeCssValue } });
    themeCssSaved = data && typeof data.css === 'string' ? data.css : themeCssValue;
    themeCssValue = themeCssSaved;
    themeCssSource = 'draft';
    var input = document.getElementById('wpThemeCssInput');
    if (input) input.value = themeCssValue;
    var badge = document.getElementById('wpThemeCssSourceBadge');
    if (badge) {
      badge.textContent = t('theme_css_source_draft');
      badge.className = 'wp-badge wp-badge-warn';
    }
    themeCssInjectPreview(themeCssSaved);
    toast(t('theme_css_saved'), 'ok');
    syncThemeCssDirty();
  } catch (err) {
    var details = err && err.details ? err.details : [];
    if (details.length > 0) showThemeCssErrors(details);
    toast(err && err.message ? err.message : 'Failed to save custom CSS.', 'error');
  } finally {
    setBtnBusy(btn, false);
  }
}

function previewThemeCss() {
  showThemeCssErrors([]);
  var check = validateThemeCssClient(themeCssValue);
  if (!check.valid) {
    showThemeCssErrors(check.details);
    toast(t('theme_css_invalid'), 'error');
    return;
  }
  themeCssInjectPreview(themeCssValue);
  toast(t('theme_css_preview_applied'), 'ok');
}

function resetThemeCss() {
  askConfirm(t('theme_css_reset'), t('theme_css_reset_confirm'), t('theme_css_reset'), async function () {
    try {
      var data = await api('/api/v1/theme/css', { method: 'POST', body: { css: '' } });
      themeCssValue = '';
      themeCssSaved = data && typeof data.css === 'string' ? data.css : '';
      themeCssSource = 'draft';
      var input = document.getElementById('wpThemeCssInput');
      if (input) input.value = '';
      var badge = document.getElementById('wpThemeCssSourceBadge');
      if (badge) {
        badge.textContent = t('theme_css_source_draft');
        badge.className = 'wp-badge wp-badge-warn';
      }
      themeCssRemovePreview();
      showThemeCssErrors([]);
      toast(t('theme_css_reset_done'), 'ok');
      syncThemeCssDirty();
    } catch (err) {
      toast(err && err.message ? err.message : 'Failed to reset custom CSS.', 'error');
    }
  });
}

function publishThemeCss() {
  askConfirm(t('theme_css_publish'), t('theme_css_publish_confirm'), t('theme_css_publish'), async function () {
    var btn = document.getElementById('wpThemeCssPublishBtn');
    setBtnBusy(btn, true);
    try {
      var data = await api('/api/v1/theme/css/publish', { method: 'POST', body: {} });
      themeCssSource = 'published';
      if (data && typeof data.css === 'string') {
        themeCssSaved = data.css;
        themeCssValue = data.css;
        var input = document.getElementById('wpThemeCssInput');
        if (input) input.value = themeCssValue;
      }
      var badge = document.getElementById('wpThemeCssSourceBadge');
      if (badge) {
        badge.textContent = t('theme_css_source_published');
        badge.className = 'wp-badge wp-badge-success';
      }
      themeCssInjectPreview(themeCssSaved);
      toast(t('theme_css_published'), 'ok');
      syncThemeCssDirty();
      // Phase 6.7: keep the builder canvas in sync with the newly published CSS.
      if (typeof window.refreshBuilderPublishedTheme === 'function') window.refreshBuilderPublishedTheme();
    } catch (err) {
      toast(err && err.message ? err.message : 'Failed to publish custom CSS.', 'error');
    } finally {
      setBtnBusy(btn, false);
    }
  });
}

function setThemeCssBeforeUnload(on) {
  if (on === themeCssBeforeUnload) return;
  themeCssBeforeUnload = on;
  if (on) {
    window.addEventListener('beforeunload', onThemeCssBeforeUnload);
  } else {
    window.removeEventListener('beforeunload', onThemeCssBeforeUnload);
  }
}

function onThemeCssBeforeUnload(e) {
  e.preventDefault();
  e.returnValue = '';
  return t('theme_css_beforeunload');
}

async function loadAndRenderThemeCssRevisions() {
  var list = document.getElementById('wpThemeCssRevisionsList');
  if (!list) return;
  clear(list);
  list.appendChild(el('p', { class: 'wp-muted', text: 'Loading revisions...' }));
  try {
    var data = await api('/api/v1/theme/css/revisions');
    var revisions = data && Array.isArray(data.revisions) ? data.revisions : [];
    clear(list);
    if (!revisions.length) {
      list.appendChild(el('p', { class: 'wp-muted', text: 'No custom CSS revisions saved yet.' }));
      return;
    }
    var canSave = typeof can === 'function' && can('settings.save');
    revisions.forEach(function (rev, idx) {
      var ts = rev && (rev.timestamp || rev.savedAt || rev.createdAt) ? String(rev.timestamp || rev.savedAt || rev.createdAt).slice(0, 19) : 'Revision #' + (idx + 1);
      var bytes = rev && typeof rev.css === 'string' ? themeCssFormatBytes(themeCssByteLength(rev.css)) : '';
      list.appendChild(el('div', { class: 'wp-item' },
        el('div', { class: 'wp-item-main' },
          el('span', { class: 'wp-item-title', text: 'Revision #' + (idx + 1) }),
          el('span', { class: 'wp-muted wp-tabular', text: ts + (bytes ? ' · ' + bytes : '') })
        ),
        el('button', {
          type: 'button',
          class: 'wp-btn wp-btn-sm wp-btn-outline',
          disabled: !canSave,
          text: 'Restore',
          onclick: function () { restoreThemeCssRevision(idx); },
        })
      ));
    });
  } catch (err) {
    clear(list);
    list.appendChild(el('p', { class: 'wp-muted', text: (err && err.message) || 'Failed to load CSS revisions.' }));
    toast((err && err.message) || 'Failed to load CSS revisions.', 'error');
  }
}

function restoreThemeCssRevision(index) {
  askConfirm('Restore CSS revision?', 'Restore this custom CSS snapshot into your draft?', 'Restore', async function () {
    try {
      var data = await api('/api/v1/theme/css/restore-revision', { method: 'POST', body: { index: index } });
      themeCssSaved = data && typeof data.css === 'string' ? data.css : '';
      themeCssValue = themeCssSaved;
      themeCssSource = 'draft';
      var input = document.getElementById('wpThemeCssInput');
      if (input) input.value = themeCssValue;
      var badge = document.getElementById('wpThemeCssSourceBadge');
      if (badge) {
        badge.textContent = t('theme_css_source_draft');
        badge.className = 'wp-badge wp-badge-warn';
      }
      themeCssInjectPreview(themeCssSaved);
      updateThemeCssSize();
      syncThemeCssDirty();
      toast('Custom CSS revision restored to draft.', 'ok');
    } catch (err) {
      toast((err && err.message) || 'Failed to restore CSS revision.', 'error');
    }
  });
}