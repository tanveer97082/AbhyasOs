// ---- Design Tokens editor (Phase 6.1) + live preview (Phase 6.2) ----
// Named, versioned, storable design token editor.
// Client validates locally against GET /api/v1/theme/tokens/schema, but the
// server remains authoritative (POST /api/v1/theme/tokens re-validates and
// returns 422 with {path, message} details on invalid input).
//
// Phase 6.2: edits are a draft until explicitly published. The editor works on
// the draft (draft tokens fall back to published), applies draft --tt-* vars to
// the live preview only, and exposes Publish / Reset draft / Discard. The
// published theme is never touched until Publish is clicked.

const TOKEN_GROUP_ORDER = ['color', 'typography', 'spacing', 'radius', 'shadow', 'layout'];
const TOKEN_GROUP_LABELS = {
  color: 'Colors',
  typography: 'Typography',
  spacing: 'Spacing',
  radius: 'Radius',
  shadow: 'Shadows',
  layout: 'Layout',
};

let themeTokensSchema = null;
let themeTokensValues = { version: '1.0.0', groups: {} };
let themeTokensPublished = { version: '1.0.0', groups: {} };
let themeTokensSource = 'defaults';
let themeTokenRoot = null;
let themeTokenErrors = {}; // 'groups.<group>.<key>' -> message
let themePreviewInputBound = false;

function initThemeTokens() {
  themeTokenRoot = document.getElementById('wpThemeTokensRoot');
  if (!themeTokenRoot) return;
  if (themeTokensSchema === null) {
    renderThemeTokensLoading();
    loadThemeTokensSchema().catch(function (err) {
      clear(themeTokenRoot);
      themeTokenRoot.appendChild(renderErrorEmpty(t('theme_tokens_title') + ' ' + t('theme_tokens_invalid'), err.message, initThemeTokens));
      toast('Failed to load token schema: ' + err.message, 'error');
    });
    return;
  }
  loadThemeTokensValues().then(renderThemeTokens).then(initThemePreview).catch(function (err) {
    toast('Failed to load tokens: ' + err.message, 'error');
    renderThemeTokens();
    initThemePreview();
  });
}

async function loadThemeTokensSchema() {
  var data = await api('/api/v1/theme/tokens/schema');
  var schema = data && data.schema ? data.schema : data;
  if (!schema || !Array.isArray(schema.groups)) {
    throw new Error('Invalid token schema response.');
  }
  themeTokensSchema = schema;
  return schema;
}

async function loadThemeTokensValues() {
  var data = await api('/api/v1/theme/tokens');
  themeTokensValues = data && data.tokens ? data.tokens : { version: '1.0.0', groups: {} };
  themeTokensPublished = data && data.published ? data.published : { version: '1.0.0', groups: {} };
  themeTokensSource = data && data.source ? data.source : 'defaults';
  themeTokenErrors = {};
}

function renderThemeTokensLoading() {
  clear(themeTokenRoot);
  themeTokenRoot.appendChild(el('div', { class: 'wp-card wp-stack' },
    el('div', { class: 'wp-skel wp-skel-card' }),
    el('div', { class: 'wp-skel wp-skel-row' }),
    el('div', { class: 'wp-skel wp-skel-row' })
  ));
}

function specForToken(groupKey, tokenKey) {
  if (!themeTokensSchema) return null;
  for (var g = 0; g < themeTokensSchema.groups.length; g++) {
    var group = themeTokensSchema.groups[g];
    if (group.key === groupKey) {
      for (var t = 0; t < group.tokens.length; t++) {
        if (group.tokens[t].key === tokenKey) return group.tokens[t];
      }
    }
  }
  return null;
}

function tokenValue(groupKey, tokenKey) {
  var g = (themeTokensValues.groups || {})[groupKey];
  if (!g) return undefined;
  return g[tokenKey];
}

function clearTokenErrors() {
  themeTokenErrors = {};
  if (!themeTokenRoot) return;
  var inputs = themeTokenRoot.querySelectorAll('[aria-invalid="true"]');
  for (var i = 0; i < inputs.length; i++) {
    inputs[i].removeAttribute('aria-invalid');
  }
  var errs = themeTokenRoot.querySelectorAll('.wp-field-error');
  for (var i = 0; i < errs.length; i++) {
    errs[i].remove();
  }
}

function showTokenError(path, message) {
  // path: groups.<group>.<key>
  var parts = path.split('.');
  var group = parts[1];
  var key = parts.slice(2).join('.');
  var input = document.getElementById('wp-token-' + group + '-' + key);
  if (!input) return;
  input.setAttribute('aria-invalid', 'true');
  var wrap = input.closest('.wp-field');
  if (!wrap) {
    wrap = el('div', { class: 'wp-field' });
    if (input.parentNode) input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);
  }
  var existing = wrap.querySelector('.wp-field-error');
  if (existing) existing.remove();
  wrap.appendChild(el('span', { class: 'wp-field-error', role: 'alert', text: message }));
}

function renderThemeTokens() {
  clear(themeTokenRoot);
  var canSave = typeof can === 'function' && can('settings.save');

  var sourceLabel;
  var sourceClass = 'wp-badge-neutral';
  if (themeTokensSource === 'draft') {
    sourceLabel = t('theme_preview_source_draft');
    sourceClass = 'wp-badge-warn';
  } else if (themeTokensSource === 'settings') {
    sourceLabel = t('theme_tokens_source_stored');
  } else {
    sourceLabel = t('theme_tokens_source_defaults');
  }

  // Header card.
  var header = el('div', { class: 'wp-card wp-stack' },
    el('div', { class: 'wp-card-head' },
      el('div', null,
        el('h2', null, t('theme_tokens_title')),
        el('p', { class: 'wp-muted' }, t('theme_tokens_desc'))
      ),
      el('div', { class: 'wp-toolbar' },
        el('span', { class: 'wp-badge ' + sourceClass, text: sourceLabel }),
        el('span', { class: 'wp-badge wp-badge-neutral', text: 'Version: ' + (themeTokensValues.version || '1.0.0') })
      )
    ),
    el('p', { class: 'wp-muted' }, t('theme_tokens_server_authoritative'))
  );
  themeTokenRoot.appendChild(header);

  // Theme Revisions section
  var revisions = [];
  if (themeTokensSource === 'settings' && typeof api === 'function') {
    // Only load revisions when viewing stored tokens
    loadThemeTokenRevisions().then(r => {
      revisions = r;
      renderThemeTokenRevisionsSection(revisions);
    }).catch(() => {
      // revisions unavailable, skip section
    });
  } else if (themeTokensSource === 'settings') {
    // Load immediately if we already have the source
    loadThemeTokenRevisions().then(r => {
      revisions = r;
      renderThemeTokenRevisionsSection(revisions);
    }).catch(() => {
      // revisions unavailable, skip section
    });
  }

  if (themeTokensSource !== 'settings' && themeTokensSource !== 'draft') {
    themeTokenRoot.appendChild(el('div', { class: 'wp-card wp-stack' },
      el('p', { class: 'wp-muted' }, t('theme_tokens_not_saved_yet'))
    ));
  }

  // Token table.
  var wrap = el('div', { class: 'wp-table-wrap' });
  var table = el('table', { class: 'wp-table wp-tokens' });
  var thead = el('thead', {},
    el('tr', {},
      el('th', { text: t('theme_tokens_token') }),
      el('th', { text: t('theme_tokens_type') }),
      el('th', { text: t('theme_tokens_value') }),
      el('th', { text: t('theme_tokens_default') }),
      el('th', { style: 'width: 56px', text: '' })
    )
  );
  table.appendChild(thead);
  var tbody = el('tbody');
  for (var gi = 0; gi < TOKEN_GROUP_ORDER.length; gi++) {
    var gkey = TOKEN_GROUP_ORDER[gi];
    var group = null;
    for (var g = 0; g < themeTokensSchema.groups.length; g++) {
      if (themeTokensSchema.groups[g].key === gkey) { group = themeTokensSchema.groups[g]; break; }
    }
    if (!group) continue;
    tbody.appendChild(el('tr', {},
      el('td', { colSpan: 5, class: 'wp-muted', style: 'font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; padding: 10px 14px;' }, TOKEN_GROUP_LABELS[gkey] || gkey)
    ));
    for (var ti = 0; ti < group.tokens.length; ti++) {
      var spec = group.tokens[ti];
      var value = tokenValue(spec.group, spec.key);
      if (value === undefined) value = spec.default;
      var errPath = 'groups.' + spec.group + '.' + spec.key;
      var errMsg = themeTokenErrors[errPath];
      tbody.appendChild(el('tr', {},
        el('td', null,
          el('strong', { class: 'wp-code', text: spec.key }),
          el('span', { class: 'wp-muted', text: ' · ' + spec.group })
        ),
        el('td', { text: spec.type }),
        el('td', null, buildTokenInput(spec, value, errMsg, canSave)),
        el('td', null, el('code', { class: 'wp-code wp-muted', text: spec.default })),
        el('td', null, el('button', {
          type: 'button',
          class: 'wp-btn wp-btn-sm wp-btn-ghost',
          title: t('theme_tokens_reset_one'),
          'data-reset': spec.group + '|' + spec.key,
          disabled: !canSave,
          onclick: (function (g, k) { return function () { resetTokenToDefault(g, k); }; })(spec.group, spec.key)
        }, svgIcon('undo', 'wp-svg wp-svg-xs')))
      ));
    }
  }
  table.appendChild(tbody);
  wrap.appendChild(table);
  themeTokenRoot.appendChild(wrap);

  // Action bar.
  var dirty = !themeValuesEqual(themeTokensValues, themeTokensPublished);
  var statusLabel = dirty ? t('theme_preview_status_dirty') : t('theme_preview_status_published');
  var statusClass = dirty ? 'wp-badge-warn' : 'wp-badge-success';

  var actions = el('div', { class: 'wp-card wp-stack' },
    el('div', { class: 'wp-row-end' },
      el('button', {
        type: 'button',
        class: 'wp-btn wp-btn-sm wp-btn-outline',
        'data-action': 'reset-all',
        disabled: !canSave,
        onclick: resetAllTokensToDefaults
      }, svgIcon('undo', 'wp-svg wp-svg-sm'), t('theme_tokens_reset_all')),
      el('button', {
        type: 'button',
        class: 'wp-btn wp-btn-sm wp-btn-outline',
        'data-action': 'reset-draft',
        id: 'wpThemePreviewResetBtn',
        disabled: !canSave || !dirty,
        onclick: resetThemePreviewDraft
      }, svgIcon('refresh', 'wp-svg wp-svg-sm'), t('theme_preview_reset_draft')),
      el('button', {
        type: 'button',
        class: 'wp-btn wp-btn-sm wp-btn-ghost',
        'data-action': 'discard',
        id: 'wpThemePreviewDiscardBtn',
        disabled: !canSave || !dirty,
        onclick: discardThemePreview
      }, svgIcon('x', 'wp-svg wp-svg-sm'), t('theme_preview_discard')),
      el('button', {
        type: 'button',
        class: 'wp-btn wp-btn-primary',
        'data-action': 'publish',
        id: 'wpThemePreviewPublishBtn',
        disabled: !canSave || !dirty,
        onclick: publishThemePreview
      }, svgIcon('check-circle', 'wp-svg wp-svg-sm'), t('theme_preview_publish'))
    ),
    el('div', { class: 'wp-toolbar' },
      el('span', { class: 'wp-badge ' + sourceClass, text: sourceLabel }),
      el('span', { class: 'wp-badge ' + statusClass, text: statusLabel }),
      el('span', { class: 'wp-badge wp-badge-neutral', text: 'Version: ' + (themeTokensValues.version || '1.0.0') })
    ),
    el('p', { class: 'wp-muted' }, canSave ? t('theme_tokens_save_hint') : t('theme_tokens_save_no_cap')),
    el('p', { class: 'wp-muted wp-theme-dirty-hint', id: 'wpThemePreviewDirtyHint', hidden: !dirty }, t('theme_preview_dirty'))
  );
  themeTokenRoot.appendChild(actions);
  // Keep beforeunload protection in sync after server round-trips (publish / reset-draft).
  syncThemePreviewDirty();
}

function buildTokenInput(spec, value, errMsg, canSave) {
  var input;
  var isColor = spec.type === 'color';
  var isEditable = canSave;
  var baseAttrs = {
    class: 'wp-token-input',
    id: 'wp-token-' + spec.group + '-' + spec.key,
    'data-group': spec.group,
    'data-key': spec.key,
    'data-type': spec.type,
    disabled: !isEditable
  };
  if (isColor && typeof value === 'string' && value.indexOf('#') === 0) {
    input = el('input', Object.assign({}, baseAttrs, { type: 'color', value: value }));
  } else if (isColor) {
    // rgba()/hsla()/named: text input + color swatch.
    var swatch = el('span', { class: 'wp-token-swatch', style: 'background: ' + value + ';' });
    var text = el('input', Object.assign({}, baseAttrs, { type: 'text', value: value }));
    input = el('div', { class: 'wp-token-color-wrap' }, swatch, text);
  } else if (spec.type === 'font-family') {
    var select = el('select', baseAttrs);
    select.appendChild(el('option', { value: '', text: t('theme_tokens_inherit') }));
    var families = [];
    if (themeTokensSchema && themeTokensSchema.rules && Array.isArray(themeTokensSchema.rules.fontFamilies)) {
      families = themeTokensSchema.rules.fontFamilies;
    }
    for (var i = 0; i < families.length; i++) {
      select.appendChild(el('option', { value: families[i], text: families[i] }));
    }
    select.value = value;
    input = select;
  } else {
    input = el('input', Object.assign({}, baseAttrs, { type: 'text', value: value }));
  }

  if (errMsg) {
    input.setAttribute('aria-invalid', 'true');
    var wrap = el('div', { class: 'wp-field' });
    wrap.appendChild(input);
    wrap.appendChild(el('span', { class: 'wp-field-error', role: 'alert', text: errMsg }));
    return wrap;
  }
  return input;
}

// ---- Client-side validation mirroring the server ----

function isValidColorClient(v) {
  if (typeof v !== 'string') return false;
  var s = v.trim();
  if (s === '') return false;
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(s)) return true;
  var lower = s.toLowerCase();
  if (/^[a-z][a-z-]*$/.test(lower)) return true; // named CSS color (server allowlist is authoritative)
  if (/^(rgb|rgba|hsl|hsla)\(\s*[^)]*\)\s*$/i.test(lower)) {
    var inner = lower.replace(/^(rgb|rgba|hsl|hsla)\s*\(\s*|\s*\)\s*$/i, '');
    return /^[\d.,\s\/%]+$/.test(inner);
  }
  return false;
}

function splitShadowLayersClient(s) {
  var layers = [];
  var current = '';
  var depth = 0;
  for (var i = 0; i < s.length; i++) {
    var ch = s[i];
    if (ch === '(') { depth++; current += ch; continue; }
    if (ch === ')') { depth--; current += ch; continue; }
    if (ch === ',' && depth === 0) {
      var t = current.trim();
      if (t !== '') layers.push(t);
      current = '';
      continue;
    }
    current += ch;
  }
  var t = current.trim();
  if (t !== '') layers.push(t);
  return layers;
}

function isValidShadowClient(v) {
  if (typeof v !== 'string') return false;
  var s = v.trim();
  if (s === '') return false;
  var lower = s.toLowerCase();
  if (/(javascript|vbscript|data):|url\s*\(|expression\s*\(|calc\s*\(|var\s*\(|env\s*\(/.test(lower)) return false;
  var layers = splitShadowLayersClient(s);
  if (layers.length === 0) return false;
  var layerRe = /^(?:inset\s+)?(-?\d+(?:\.\d+)?)(px|rem|%)?\s+(-?\d+(?:\.\d+)?)(px|rem|%)?\s+((-?\d+(?:\.\d+)?)(px|rem|%)?\s+)?((-?\d+(?:\.\d+)?)(px|rem|%)?\s+)?(.+)\s*$/;
  var colorRe = /^(#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|[a-z][a-z-]*|(?:rgb|rgba|hsl|hsla)\([^)]*\))$/i;
  for (var i = 0; i < layers.length; i++) {
    var m = layers[i].match(layerRe);
    if (!m) return false;
    var lens = [[m[1] || '', m[2] || ''], [m[3] || '', m[4] || ''], [m[6] || '', m[7] || ''], [m[9] || '', m[10] || '']];
    for (var li = 0; li < lens.length; li++) {
      if (lens[li][0] !== '' && lens[li][1] === '' && parseFloat(lens[li][0]) !== 0) {
        return false; // unitless non-zero length is invalid CSS
      }
    }
    var color = (m[11] || '').trim();
    if (color === '' || !colorRe.test(color)) return false;
  }
  return true;
}

function validateTokenValueClient(spec, value) {
  if (spec.type === 'color') {
    if (!isValidColorClient(value)) return 'Expected a valid color (hex, named CSS color, or rgb()/rgba()/hsl()/hsla()).';
  } else if (spec.type === 'length') {
    if (typeof value !== 'string') return 'Expected a length string (px/rem/%/auto).';
    var s = value.trim();
    if (s === 'auto') return null;
    var m = s.match(/^(-?\d+(?:\.\d+)?)(px|rem|%)$/);
    if (!m) return 'Expected a length like 16px, 1rem, 50% or auto.';
    var num = parseFloat(m[1]);
    var c = spec.constraints || {};
    if (c.min != null && num < c.min) return 'Value must be at least ' + c.min + c.unit + '.';
    if (c.max != null && num > c.max) return 'Value must be at most ' + c.max + c.unit + '.';
  } else if (spec.type === 'number') {
    if (typeof value === 'boolean' || typeof value !== 'number' && typeof value !== 'string') return 'Expected a number.';
    var num = parseFloat(value);
    if (isNaN(num)) return 'Expected a number.';
    var c = spec.constraints || {};
    if (c.min != null && num < c.min) return 'Value must be at least ' + c.min + '.';
    if (c.max != null && num > c.max) return 'Value must be at most ' + c.max + '.';
  } else if (spec.type === 'font-family') {
    var families = themeTokensSchema && themeTokensSchema.rules && Array.isArray(themeTokensSchema.rules.fontFamilies) ? themeTokensSchema.rules.fontFamilies : [];
    if (typeof value !== 'string' || families.indexOf(value) < 0) return 'Disallowed font-family.';
  } else if (spec.type === 'shadow') {
    if (!isValidShadowClient(value)) return 'Expected a safe CSS box-shadow (lengths + color only).';
  }
  return null;
}

function validateTokens(values) {
  var details = [];
  if (!values || typeof values !== 'object') {
    details.push({ path: 'groups', message: 'groups must be an object.' });
    return { valid: false, details: details };
  }
  var groups = values.groups;
  if (!groups || typeof groups !== 'object') {
    details.push({ path: 'groups', message: 'groups must be an object.' });
    return { valid: false, details: details };
  }
  var specsByGroup = {};
  for (var gi = 0; gi < themeTokensSchema.groups.length; gi++) {
    var group = themeTokensSchema.groups[gi];
    specsByGroup[group.key] = group.tokens;
  }
  for (var gkey in groups) {
    if (!Object.prototype.hasOwnProperty.call(groups, gkey)) continue;
    if (!specsByGroup[gkey]) {
      details.push({ path: 'groups.' + gkey, message: 'Unknown token group.' });
      continue;
    }
    var groupValues = groups[gkey];
    if (!groupValues || typeof groupValues !== 'object') {
      details.push({ path: 'groups.' + gkey, message: 'Token group must be an object.' });
      continue;
    }
    var specs = specsByGroup[gkey];
    for (var tkey in groupValues) {
      if (!Object.prototype.hasOwnProperty.call(groupValues, tkey)) continue;
      var spec = null;
      for (var s = 0; s < specs.length; s++) {
        if (specs[s].key === tkey) { spec = specs[s]; break; }
      }
      if (!spec) {
        details.push({ path: 'groups.' + gkey + '.' + tkey, message: 'Unknown token.' });
        continue;
      }
      var msg = validateTokenValueClient(spec, groupValues[tkey]);
      if (msg) {
        details.push({ path: 'groups.' + gkey + '.' + tkey, message: msg });
      }
    }
  }
  return { valid: details.length === 0, details: details };
}

function collectTokenValues() {
  var groups = {};
  for (var gi = 0; gi < themeTokensSchema.groups.length; gi++) {
    var group = themeTokensSchema.groups[gi];
    var gvalues = {};
    for (var ti = 0; ti < group.tokens.length; ti++) {
      var spec = group.tokens[ti];
      var input = document.getElementById('wp-token-' + spec.group + '-' + spec.key);
      // Wrapped color inputs (rgba()/named) render the id on the outer div;
      // read the inner text input in that case.
      if (input && input.tagName === 'DIV') {
        input = input.querySelector('input[type="text"]') || input;
      }
      gvalues[spec.key] = input ? input.value : spec.default;
    }
    groups[group.key] = gvalues;
  }
  return { version: themeTokensValues.version || '1.0.0', groups: groups };
}

// ---- Draft / preview helpers (Phase 6.2) ----

function themeValuesEqual(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) || Array.isArray(b)) {
    return false;
  }
  var ka = Object.keys(a), kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  for (var i = 0; i < ka.length; i++) {
    if (!Object.prototype.hasOwnProperty.call(b, ka[i])) return false;
    if (!themeValuesEqual(a[ka[i]], b[ka[i]])) return false;
  }
  return true;
}

function themeValuesClone(v) {
  try { return JSON.parse(JSON.stringify(v || { version: '1.0.0', groups: {} })); } catch (e) { return { version: '1.0.0', groups: {} }; }
}

function syncDraftAndPreview() {
  themeTokensValues = collectTokenValues();
  applyThemePreview(themeTokensValues);
  syncThemePreviewDirty();
}

function resetTokenToDefault(groupKey, tokenKey) {
  var spec = specForToken(groupKey, tokenKey);
  if (!spec) return;
  var input = document.getElementById('wp-token-' + groupKey + '-' + tokenKey);
  if (!input) return;
  // For wrapped color (swatch + text), the actual input is the text element.
  var actual = input.tagName === 'DIV' ? input.querySelector('input[type="text"]') : input;
  if (actual) actual.value = spec.default;
  // clear error
  actual.removeAttribute('aria-invalid');
  var wrap = actual.closest('.wp-field');
  if (wrap) {
    var err = wrap.querySelector('.wp-field-error');
    if (err) err.remove();
  }
  delete themeTokenErrors['groups.' + groupKey + '.' + tokenKey];
  syncDraftAndPreview();
}

function resetAllTokensToDefaults() {
  askConfirm(t('theme_tokens_reset_all'), t('theme_tokens_reset_confirm'), t('theme_tokens_reset_all'), function () {
    if (!themeTokensSchema) return;
    for (var gi = 0; gi < themeTokensSchema.groups.length; gi++) {
      var group = themeTokensSchema.groups[gi];
      for (var ti = 0; ti < group.tokens.length; ti++) {
        var spec = group.tokens[ti];
        var input = document.getElementById('wp-token-' + spec.group + '-' + spec.key);
        if (!input) continue;
        var actual = input.tagName === 'DIV' ? input.querySelector('input[type="text"]') : input;
        if (actual) actual.value = spec.default;
        actual.removeAttribute('aria-invalid');
        var wrap = actual.closest('.wp-field');
        if (wrap) {
          var err = wrap.querySelector('.wp-field-error');
          if (err) err.remove();
        }
      }
    }
    themeTokenErrors = {};
    toast('Tokens reset to defaults.', 'ok');
    syncDraftAndPreview();
  });
}

async function saveThemeTokens() {
  var btn = document.getElementById('wpThemeTokensSaveBtn');
  setBtnBusy(btn, true);
  clearTokenErrors();
  try {
    var values = collectTokenValues();
    var check = validateTokens(values);
    if (!check.valid) {
      for (var i = 0; i < check.details.length; i++) {
        var d = check.details[i];
        themeTokenErrors[d.path] = d.message;
        showTokenError(d.path, d.message);
      }
      toast(t('theme_tokens_invalid'), 'error');
      return;
    }
    var data = await api('/api/v1/theme/tokens', { method: 'POST', body: values });
    themeTokensValues = data && data.tokens ? data.tokens : values;
    themeTokensSource = data && data.source ? data.source : 'draft';
    toast(t('theme_tokens_saved'), 'ok');
    renderThemeTokens();
  } catch (err) {
    var details = err && err.details ? err.details : [];
    if (details.length > 0) {
      for (var i = 0; i < details.length; i++) {
        var d = details[i];
        themeTokenErrors[d.path] = d.message;
      }
      renderThemeTokens();
      for (var i = 0; i < details.length; i++) {
        var d2 = details[i];
        showTokenError(d2.path, d2.message);
      }
    }
    toast(err && err.message ? err.message : 'Failed to save tokens.', 'error');
  } finally {
    setBtnBusy(btn, false);
  }
}

async function loadThemeTokenRevisions() {
  try {
    var data = await api('/api/v1/theme/tokens/revisions');
    return data && data.revisions ? data.revisions : [];
  } catch (err) {
    console.error('Failed to load theme token revisions:', err);
    return [];
  }
}

function renderThemeTokenRevisionsSection(revisions) {
  var revSection = el('div', { class: 'wp-card wp-stack wp-theme-revisions' },
    el('div', { class: 'wp-card-head' },
      el('div', null,
        el('h3', null, t('theme_revisions_title')),
        el('p', { class: 'wp-muted' }, t('theme_revisions_desc'))
      )
    ),
    el('div', { class: 'wp-revisions-list' },
      revisions.length === 0
        ? el('p', { class: 'wp-muted' }, t('theme_revisions_none'))
        : null
    ),
    el('div', { class: 'wp-revision-actions' },
      revisions.length > 0
        ? (function () {
            var buttons = [];
            revisions.forEach(function (rev, idx) {
              var date = rev.timestamp ? rev.timestamp.substring(0, 16) : 'unknown date';
              var actor = rev.actor ? rev.actor.substring(0, 8) : 'admin';
              buttons.push(el('button', {
                type: 'button',
                class: 'wp-btn wp-btn-sm wp-btn-ghost wp-revision-btn',
                'data-index': idx,
                title: t('theme_revisions_restore', { date: date, actor: actor }),
                onclick: (function (i) { return function () { restoreThemeTokenRevision(i); }; })(idx)
              },
                el('svg', { class: 'wp-svg wp-svg-xs', width: '1em', height: '1em', viewBox: '0 0 24 24' },
                  el('path', { fill: 'currentColor', d: 'M19 13h-6v6h-2v-6H5c-1.1 0-2 .9-2 2v6h6v-4h2v4h4v-6h2zM7 3v2h10V3H7zM7 9v2h10V9H7zM7 15v2h10v-2H7z'})
                )
              ));
            });
            el('div', { class: 'wp-toolbar' }, buttons);
          })()
        : null
    )
  );
  themeTokenRoot.appendChild(revSection);
}

function restoreThemeTokenRevision(index) {
  if (confirm(t('theme_revisions_restore_confirm'))) {
    api('/api/v1/theme/tokens/restore-revision', { method: 'POST', body: { index: index } })
      .then(function (response) {
        if (response && response.ok) {
          themeTokensValues = response.tokens;
          themeTokensSource = 'draft';
          toast(t('theme_revisions_restored'), 'ok');
          renderThemeTokens();
        } else {
          toast(response && response.message ? response.message : t('theme_revisions_restore_failed'), 'error');
        }
      })
      .catch(function (err) {
        toast(err && err.message ? err.message : t('theme_revisions_restore_failed'), 'error');
      });
  }
}
