// ---- Header, Footer & Nav editor (Phase 6.3) ----
// Edits are saved as drafts per-group or globally. Live preview integrates
// with the existing #wpThemePreview from Phase 6.2 so changes appear live
// in the preview shell (draft only; published untouched).

let themeLayoutSchema = {
  header: {
    logoUrl: { type: 'url', default: '', label: 'Logo URL' },
    siteTitle: { type: 'string', default: 'AbhyasOS', label: 'Site Title' },
    sticky: { type: 'boolean', default: false, label: 'Sticky header' },
    height: { type: 'length', default: '64px', label: 'Header height' },
    bgColor: { type: 'color', default: '#ffffff', label: 'Background color' },
    textColor: { type: 'color', default: '#1e293b', label: 'Text color' },
    brandColor: { type: 'color', default: '#059669', label: 'Brand color' },
  },
  footer: {
    copyright: { type: 'string', default: '&copy; 2026 AbhyasOS', label: 'Copyright text' },
    links: { type: 'array', default: [], label: 'Link rows', itemSchema: { label: { type: 'string', max: 100 }, url: { type: 'url' } } },
    bgColor: { type: 'color', default: '#f1f5f9', label: 'Background color' },
    textColor: { type: 'color', default: '#64748b', label: 'Text color' },
    height: { type: 'length', default: '40px', label: 'Footer height' },
  },
  navigation: {
    links: { type: 'array', default: [], label: 'Nav link rows', itemSchema: { label: { type: 'string', max: 100 }, url: { type: 'url' }, external: { type: 'boolean' } } },
    cta: { type: 'object', default: { label: 'Get Started', url: '', variant: 'primary', position: 'header' }, label: 'Call to Action', itemSchema: { label: { max: 50 }, url: { type: 'url' }, variant: { enum: ['primary', 'outline', 'ghost'] }, position: { enum: ['header', 'footer', 'nav'] } } },
    sticky: { type: 'boolean', default: false, label: 'Sticky navigation' },
    mobileBreakpoint: { type: 'string', default: '768px', label: 'Mobile breakpoint', enum: ['320px', '480px', '768px', '1024px'] },
  },
  cta: {
    label: { type: 'string', default: 'Get Started', max: 50, label: 'CTA label' },
    url: { type: 'url', default: '', label: 'CTA URL' },
    variant: { type: 'enum', default: 'primary', enum: ['primary', 'outline', 'ghost'], label: 'Variant' },
    position: { type: 'enum', default: 'header', enum: ['header', 'footer', 'nav'], label: 'Position' },
  },
};

let themeLayoutValues = {
  version: '1.0.0',
  groups: {
    header: { logoUrl: '', siteTitle: 'AbhyasOS', sticky: false, height: '64px', bgColor: '#ffffff', textColor: '#1e293b', brandColor: '#059669' },
    footer: { copyright: '&copy; 2026 AbhyasOS', links: [], bgColor: '#f1f5f9', textColor: '#64748b', height: '40px' },
    navigation: { links: [], cta: { label: 'Get Started', url: '', variant: 'primary', position: 'header' }, sticky: false, mobileBreakpoint: '768px' },
    cta: { label: 'Get Started', url: '', variant: 'primary', position: 'header' },
  },
};
let themeLayoutPublished = {
  version: '1.0.0',
  groups: {
    header: { logoUrl: '', siteTitle: 'AbhyasOS', sticky: false, height: '64px', bgColor: '#ffffff', textColor: '#1e293b', brandColor: '#059669' },
    footer: { copyright: '&copy; 2026 AbhyasOS', links: [], bgColor: '#f1f5f9', textColor: '#64748b', height: '40px' },
    navigation: { links: [], cta: { label: 'Get Started', url: '', variant: 'primary', position: 'header' }, sticky: false, mobileBreakpoint: '768px' },
    cta: { label: 'Get Started', url: '', variant: 'primary', position: 'header' },
  },
};
let themeLayoutSource = 'defaults';
let themeLayoutErrors = {};
let themeLayoutDraftPerGroup = {
  header: false,
  footer: false,
  navigation: false,
  cta: false,
};

function initThemeLayout() {
  const root = document.getElementById('wpThemeLayoutRoot');
  if (!root) return;
  loadThemeLayoutSchema()
    .then((schema) => {
      themeLayoutSchema = schema;
      return loadThemeLayoutValues();
    })
    .then(() => {
      renderThemeLayout();
      if (typeof initThemeLayoutPreview === 'function') initThemeLayoutPreview();
    })
    .catch((err) => {
      clear(root);
      root.appendChild(renderErrorEmpty('Header, Footer & Nav', err.message, initThemeLayout));
      toast('Failed to load layout: ' + err.message, 'error');
    });
}

async function loadThemeLayoutSchema() {
  var data = await api('/api/v1/theme/layout/schema');
  if (!data || !data.schema) throw new Error('Invalid layout schema response.');
  themeLayoutSchema = data.schema;
  return data.schema;
}

async function loadThemeLayoutValues() {
  var data = await api('/api/v1/theme/layout');
  themeLayoutValues = data && data.setting ? data.setting : { version: '1.0.0', groups: {} };
  themeLayoutPublished = data && data.published ? data.published : { version: '1.0.0', groups: {} };
  themeLayoutSource = data && data.source ? data.source : 'defaults';
  themeLayoutErrors = {};
  
  // Track draft per group
  if (data && data.draftPerGroup) {
    themeLayoutDraftPerGroup = data.draftPerGroup;
  }
}

function renderThemeLayout() {
  const root = document.getElementById('wpThemeLayoutRoot');
  if (!root) return;
  
  clear(root);
  
  var canSave = typeof can === 'function' && can('settings.save');
  // Determine which group is being edited (from URL hash or default to header)
  const hashGroup = window.location.hash.replace('#', '') || 'header';
  const allowedGroups = ['header', 'footer', 'navigation', 'cta'];
  const group = allowedGroups.includes(hashGroup) ? hashGroup : 'header';
  
  // Build source label
  var sourceLabel;
  var sourceClass = 'wp-badge-neutral';
  if (themeLayoutSource === 'draft') {
    sourceLabel = t('theme_preview_source_draft');
    sourceClass = 'wp-badge-warn';
  } else if (themeLayoutSource === 'settings') {
    sourceLabel = t('theme_tokens_source_stored');
  } else {
    sourceLabel = t('theme_tokens_source_defaults');
  }
  
  // Build form for the selected group
  var form = buildThemeLayoutForm(group);
  
  root.appendChild(el('div', { class: 'wp-card wp-stack' },
    el('div', { class: 'wp-card-head' },
      el('div', null,
        el('h2', null, t('theme_layout_title')),
        el('p', { class: 'wp-muted' }, t('theme_layout_desc'))
      ),
      el('div', { class: 'wp-toolbar' },
        el('span', { class: 'wp-badge ' + sourceClass, text: sourceLabel }),
        el('span', { class: 'wp-badge wp-badge-neutral', text: 'Version: ' + (themeLayoutValues.version || '1.0.0') })
      )
    ),
    el('div', { class: 'wp-card wp-stack' },
      el('div', { class: 'wp-row' },
        el('div', { class: 'wp-col3' },
          el('p', { class: 'wp-muted' }, t('theme_layout_source_' + themeLayoutSource)),
          el('p', { class: 'wp-muted' }, t('theme_layout_dirty_hint_' + (themeLayoutSource === 'draft' ? 'draft' : 'published')))
        ),
        el('div', { class: 'wp-col9' }, form)
      )
    ),
    // Action bar with per-group and global controls
    el('div', { class: 'wp-card wp-stack' },
      el('div', { class: 'wp-row-end' },
        // Per-group buttons
        el('button', {
          type: 'button',
          class: 'wp-btn wp-btn-sm wp-btn-outline',
          'data-group': 'header',
          onclick: function() { switchLayoutGroup('header'); },
          'data-active': (group === 'header') ? 'true' : 'false'
        }, 'Header'),
        el('button', {
          type: 'button',
          class: 'wp-btn wp-btn-sm wp-btn-outline',
          'data-group': 'footer',
          onclick: function() { switchLayoutGroup('footer'); },
          'data-active': (group === 'footer') ? 'true' : 'false'
        }, 'Footer'),
        el('button', {
          type: 'button',
          class: 'wp-btn wp-btn-sm wp-btn-outline',
          'data-group': 'navigation',
          onclick: function() { switchLayoutGroup('navigation'); },
          'data-active': (group === 'navigation') ? 'true' : 'false'
        }, 'Navigation'),
        el('button', {
          type: 'button',
          class: 'wp-btn wp-btn-sm wp-btn-outline',
          'data-group': 'cta',
          onclick: function() { switchLayoutGroup('cta'); },
          'data-active': (group === 'cta') ? 'true' : 'false'
        }, 'CTA'),
        el('button', {
          type: 'button',
          class: 'wp-btn wp-btn-sm wp-btn-primary',
          id: 'wpThemeLayoutSaveBtn',
          disabled: !canSave,
          onclick: saveThemeLayout
        }, t('theme_layout_save') || 'Save Draft'),
        // Global publish/reset/draft buttons
        el('button', {
          type: 'button',
          class: 'wp-btn wp-btn-sm wp-btn-outline',
          'data-action': 'publish-selected',
          disabled: !canSave || themeLayoutSource !== 'draft',
          onclick: publishLayoutGroup
        }, t('theme_preview_publish')),
        el('button', {
          type: 'button',
          class: 'wp-btn wp-btn-sm wp-btn-outline',
          'data-action': 'reset-draft-selected',
          disabled: !canSave || !themeLayoutDraftPerGroup[group],
          onclick: resetLayoutGroupDraft
        }, t('theme_preview_reset_draft')),
        el('button', {
          type: 'button',
          class: 'wp-btn wp-btn-sm wp-btn-outline',
          'data-action': 'discard-selected',
          disabled: !canSave || !themeLayoutDraftPerGroup[group],
          onclick: discardLayoutGroup
        }, t('theme_preview_discard')),
      ),
      el('div', { class: 'wp-toolbar' },
        el('span', { class: 'wp-badge ' + sourceClass, text: sourceLabel }),
        el('span', { class: 'wp-badge ' + (themeLayoutSource === 'draft' ? 'wp-badge-warn' : 'wp-badge-success'), text: themeLayoutSource === 'draft' ? t('theme_preview_status_dirty') : t('theme_preview_status_published') }),
        el('span', { class: 'wp-badge wp-badge-neutral', text: 'Version: ' + (themeLayoutValues.version || '1.0.0') })
      ),
      el('p', { class: 'wp-muted wp-theme-dirty-hint', id: 'wpThemeLayoutDirtyHint', hidden: themeLayoutSource !== 'draft' }, t('theme_preview_dirty')),
      el('p', { class: 'wp-muted' }, canSave ? t('theme_tokens_save_hint') : t('theme_tokens_save_no_cap'))
    )
  ));
  
  // Initialize color pickers, URL inputs, etc.
  if (typeof initThemeLayoutInputs === 'function') initThemeLayoutInputs(group);
  syncThemeLayoutDirty();
}

function switchLayoutGroup(group) {
  window.location.hash = group;
  renderThemeLayout();
}

function buildThemeLayoutForm(group) {
  var spec = themeLayoutSchema[group];
  if (!spec) return el('p', { class: 'wp-muted' }, 'Unknown group: ' + group);
  
  var fields = [];
  var groupValues = (themeLayoutValues.groups || {})[group] || {};
  
  for (var key in spec) {
    if (!Object.prototype.hasOwnProperty.call(spec, key)) continue;
    var field = spec[key];
    var value = groupValues[key] !== undefined ? groupValues[key] : field.default;
    var errPath = 'groups.' + group + '.' + key;
    var errMsg = themeLayoutErrors[errPath];
    
    if (field.type === 'url') {
      fields.push(buildUrlInput(group, key, value, errMsg, errPath));
    } else if (field.type === 'string') {
      fields.push(buildStringInput(group, key, value, errMsg, errPath, field.max));
    } else if (field.type === 'boolean') {
      fields.push(buildToggleInput(group, key, value, errMsg, errPath));
    } else if (field.type === 'length') {
      fields.push(buildLengthInput(group, key, value, errMsg, errPath, field.constraints));
    } else if (field.type === 'color') {
      fields.push(buildColorInput(group, key, value, errMsg, errPath));
    } else if (field.type === 'array') {
      fields.push(buildArrayInput(group, key, value, errMsg, errPath, field.itemSchema));
    } else if (field.type === 'enum') {
      fields.push(buildEnumInput(group, key, value, errMsg, errPath, field.enum));
    }
  }
  
  // For navigation, add the CTA sub-object
  if (group === 'navigation') {
    var ctaSpec = themeLayoutSchema.cta;
    var ctaValue = groupValues.cta || {};
    var ctaFields = [];
    for (var ckey in ctaSpec) {
      if (!Object.prototype.hasOwnProperty.call(ctaSpec, ckey)) continue;
      var cfield = ctaSpec[ckey];
      var cvalue = ctaValue[ckey] !== undefined ? ctaValue[ckey] : cfield.default;
      var cerrPath = 'groups.navigation.cta.' + ckey;
      var cerrMsg = themeLayoutErrors[cerrPath];
      
      if (cfield.type === 'string') {
        ctaFields.push(buildStringInput('navigation-cta', ckey, cvalue, cerrMsg, cerrPath, cfield.max));
      } else if (cfield.type === 'enum') {
        ctaFields.push(buildEnumInput('navigation-cta', ckey, cvalue, cerrMsg, cerrPath, cfield.enum));
      }
    }
    fields.push(el('div', { class: 'wp-field' },
      el('label', { text: 'CTA' }),
      el('div', { class: 'wp-field-value' }, ctaFields)
    ));
  }
  
  return el('div', { class: 'wp-stack', id: 'wpThemeLayoutForm' }, ...fields);
}

function buildUrlInput(group, key, value, errMsg, errPath) {
  var input = el('input', {
    class: 'wp-token-input',
    id: 'wp-layout-' + group + '-' + key,
    'data-group': group,
    'data-key': key,
    'data-type': 'url',
    value: value,
    placeholder: 'https://example.com/logo.png'
  });
  if (errMsg) {
    input.setAttribute('aria-invalid', 'true');
    var wrap = el('div', { class: 'wp-field' });
    wrap.appendChild(input);
    wrap.appendChild(el('span', { class: 'wp-field-error', role: 'alert', text: errMsg }));
    return wrap;
  }
  return input;
}

function buildStringInput(group, key, value, errMsg, errPath, maxLength) {
  var input = el('input', {
    class: 'wp-token-input',
    id: 'wp-layout-' + group + '-' + key,
    'data-group': group,
    'data-key': key,
    'data-type': 'string',
    value: value,
    maxLength: maxLength || 100,
    placeholder: key
  });
  if (errMsg) {
    input.setAttribute('aria-invalid', 'true');
    var wrap = el('div', { class: 'wp-field' });
    wrap.appendChild(input);
    wrap.appendChild(el('span', { class: 'wp-field-error', role: 'alert', text: errMsg }));
    return wrap;
  }
  return input;
}

function buildToggleInput(group, key, value, errMsg, errPath) {
  var input = el('input', {
    class: 'wp-switch',
    id: 'wp-layout-' + group + '-' + key,
    'data-group': group,
    'data-key': key,
    'data-type': 'boolean',
    type: 'checkbox',
    checked: value === true || value === 1 || value === '1',
    'aria-checked': value === true || value === 1 || value === '1'
  });
  var label = el('label', { 'for': 'wp-layout-' + group + '-' + key });
  if (errMsg) {
    input.setAttribute('aria-invalid', 'true');
    var wrap = el('div', { class: 'wp-field' });
    wrap.appendChild(input);
    wrap.appendChild(label);
    wrap.appendChild(el('span', { class: 'wp-field-error', role: 'alert', text: errMsg }));
    return wrap;
  }
  var wrap = el('div', { class: 'wp-field' });
  wrap.appendChild(input);
  wrap.appendChild(label);
  return wrap;
}

function buildLengthInput(group, key, value, errMsg, errPath, constraints) {
  var min = constraints && constraints.min !== undefined ? constraints.min : 0;
  var max = constraints && constraints.max !== undefined ? constraints.max : 1000;
  var unit = constraints && constraints.unit ? constraints.unit : 'px';
  
  var input = el('input', {
    class: 'wp-token-input',
    id: 'wp-layout-' + group + '-' + key,
    'data-group': group,
    'data-key': key,
    'data-type': 'length',
    type: 'text',
    value: value,
    placeholder: min + unit + ' – ' + max + unit
  });
  
  // Simple unit selector
  var unitSelect = el('select', { 'data-type': 'length-unit' });
  ['px', 'rem', '%'].forEach(function(u) {
    var opt = el('option', { value: u, selected: u === unit ? 'selected' : null });
    opt.text = u;
    unitSelect.appendChild(opt);
  });
  
  if (errMsg) {
    input.setAttribute('aria-invalid', 'true');
    var wrap = el('div', { class: 'wp-field' });
    wrap.appendChild(input);
    wrap.appendChild(unitSelect);
    wrap.appendChild(el('span', { class: 'wp-field-error', role: 'alert', text: errMsg }));
    return wrap;
  }
  var wrap = el('div', { class: 'wp-field' });
  wrap.appendChild(input);
  wrap.appendChild(el('span', { class: 'wp-muted' }, ' (' + unit + ')'));
  return wrap;
}

function buildColorInput(group, key, value, errMsg, errPath) {
  var input = el('input', {
    class: 'wp-token-input',
    id: 'wp-layout-' + group + '-' + key,
    'data-group': group,
    'data-key': key,
    'data-type': 'color',
    type: 'color',
    value: value
  });
  if (errMsg) {
    input.setAttribute('aria-invalid', 'true');
    var wrap = el('div', { class: 'wp-field' });
    wrap.appendChild(input);
    wrap.appendChild(el('span', { class: 'wp-field-error', role: 'alert', text: errMsg }));
    return wrap;
  }
  // Add swatch preview
  var swatch = el('span', { class: 'wp-token-swatch', style: 'background: ' + value + ';' });
  var wrap = el('div', { class: 'wp-field wp-color-wrap' }, swatch, input);
  return wrap;
}

function buildArrayInput(group, key, value, errMsg, errPath, itemSchema) {
  var items = Array.isArray(value) ? value : [];
  var rows = [];
  for (var i = 0; i < items.length; i++) {
    var item = items[i] || {};
    var rowInputs = [];
    for (var sk in itemSchema) {
      if (!Object.prototype.hasOwnProperty.call(itemSchema, sk)) continue;
      var ischema = itemSchema[sk];
      var val = item[sk] || '';
      rowInputs.push(el('input', {
        class: 'wp-token-input',
        'data-group': group + '-item-' + key + '-' + sk,
        'data-key': sk,
        'data-type': ischema.type || 'string',
        value: val
      }));
    }
    rows.push(el('div', { class: 'wp-row' }, ...rowInputs));
  }
  return el('div', { class: 'wp-stack' },
    el('p', { class: 'wp-muted', text: t('theme_layout_links_label') || 'Links' }),
    ...rows
  );
}

function buildEnumInput(group, key, value, errMsg, errPath, enumValues) {
  var select = el('select', {
    'data-group': group,
    'data-key': key,
    'data-type': 'enum',
    id: 'wp-layout-' + group + '-' + key
  });
  enumValues.forEach(function(v) {
    var opt = el('option', { value: v, selected: v === value ? 'selected' : null });
    opt.text = v;
    select.appendChild(opt);
  });
  if (errMsg) {
    select.setAttribute('aria-invalid', 'true');
    var wrap = el('div', { class: 'wp-field' });
    wrap.appendChild(select);
    wrap.appendChild(el('span', { class: 'wp-field-error', role: 'alert', text: errMsg }));
    return wrap;
  }
  var wrap = el('div', { class: 'wp-field' });
  wrap.appendChild(select);
  return wrap;
}

// ---- Live preview integration ----

function initThemeLayoutPreview() {
  var preview = document.getElementById('wpThemePreview');
  if (!preview || !window.themePreviewShell) return;
  
  // Apply draft header/footer/nav to the preview
  applyThemeLayoutPreview(themeLayoutValues);
  syncThemeLayoutDirty();
}

function applyThemeLayoutPreview(values) {
  if (!window.themePreviewShell) return;
  var css = '';
  var groups = values.groups || {};
  
  // Header styles
  var header = groups.header;
  if (header) {
    css += '--tt-header-height: ' + (header.height || '64px') + '; ';
    css += '--tt-header-bgcolor: ' + (header.bgColor || '#ffffff') + '; ';
    css += '--tt-header-textcolor: ' + (header.textColor || '#1e293b') + '; ';
    css += '--tt-header-brandcolor: ' + (header.brandColor || '#059669') + '; ';
    css += '--tt-header-sticky: ' + (header.sticky ? '1' : '0') + '; ';
  }
  
  // Footer styles
  var footer = groups.footer;
  if (footer) {
    css += '--tt-footer-height: ' + (footer.height || '40px') + '; ';
    css += '--tt-footer-bgcolor: ' + (footer.bgColor || '#f1f5f9') + '; ';
    css += '--tt-footer-textcolor: ' + (footer.textColor || '#64748b') + '; ';
  }
  
  // Navigation styles
  var nav = groups.navigation;
  if (nav) {
    css += '--tt-nav-sticky: ' + (nav.sticky ? '1' : '0') + '; ';
    css += '--tt-nav-mobile-breakpoint: ' + (nav.mobileBreakpoint || '768px') + '; ';
  }
  
  // CTA styles
  var cta = groups.cta;
  if (cta) {
    css += '--tt-cta-label: ' + (cta.label || 'Get Started') + '; ';
    css += '--tt-cta-url: ' + (cta.url || '') + '; ';
    css += '--tt-cta-variant: ' + (cta.variant || 'primary') + '; ';
    css += '--tt-cta-position: ' + (cta.position || 'header') + '; ';
  }
  
  window.themePreviewShell.style.cssText = css;
}

function syncThemeLayoutDirty() {
  var dirty = !themeValuesEqual(themeLayoutValues, themeLayoutPublished);
  themeLayoutSource = dirty ? 'draft' : 'settings';
  
  var publishBtn = document.querySelector('[data-action="publish-selected"]');
  var resetBtn = document.querySelector('[data-action="reset-draft-selected"]');
  var discardBtn = document.querySelector('[data-action="discard-selected"]');
  var canSave = typeof can === 'function' && can('settings.save');
  var disabled = !canSave || !dirty;
  
  if (publishBtn) publishBtn.disabled = disabled;
  if (resetBtn) resetBtn.disabled = disabled;
  if (discardBtn) discardBtn.disabled = disabled;
  
  var hint = document.getElementById('wpThemeLayoutDirtyHint');
  if (hint) hint.hidden = !dirty;
}

// ---- Draft/publish/reset/discard ----

async function saveThemeLayout() {
  var btn = document.getElementById('wpThemeLayoutSaveBtn');
  if (btn) setBtnBusy(btn, true);
  clearErrors();
  
  // Simple collection: read directly from form inputs
  var values = collectThemeLayoutValues();
  
  // Validate
  var check = validateLayoutValues(values);
  if (!check.valid) {
    for (var i = 0; i < check.details.length; i++) {
      var d = check.details[i];
      themeLayoutErrors[d.path] = d.message;
      showLayoutError(d.path, d.message);
    }
    toast(t('theme_tokens_invalid'), 'error');
    if (btn) setBtnBusy(btn, false);
    return;
  }
  
  try {
    var data = await api('/api/v1/theme/layout', { method: 'POST', body: values });
    themeLayoutValues = data && data.setting ? data.setting : values;
    themeLayoutSource = data && data.source ? data.source : 'draft';
    themeLayoutDraftPerGroup = data && data.draftPerGroup ? data.draftPerGroup : themeLayoutDraftPerGroup;
    toast(t('theme_layout_saved'), 'ok');
    renderThemeLayout();
  } catch (err) {
    var details = err && err.details ? err.details : [];
    if (details.length > 0) {
      for (var i = 0; i < details.length; i++) {
        var d = details[i];
        themeLayoutErrors[d.path] = d.message;
      }
      renderThemeLayout();
      for (var i = 0; i < details.length; i++) {
        var d2 = details[i];
        showLayoutError(d2.path, d2.message);
      }
    }
    toast(err && err.message ? err.message : 'Failed to save layout.', 'error');
  } finally {
    if (btn) setBtnBusy(btn, false);
  }
}

function collectThemeLayoutValues() {
  var next = themeValuesClone(themeLayoutValues && typeof themeLayoutValues === 'object' ? themeLayoutValues : { version: '1.0.0', groups: {} });
  if (!next.groups || typeof next.groups !== 'object') next.groups = {};
  var form = document.getElementById('wpThemeLayoutForm');
  if (!form) return { version: next.version || '1.0.0', groups: next.groups };

  var inputs = form.querySelectorAll('[data-group][data-key]');
  for (var i = 0; i < inputs.length; i++) {
    var input = inputs[i];
    var group = input.getAttribute('data-group');
    var key = input.getAttribute('data-key');
    var type = input.getAttribute('data-type') || 'string';
    if (!group || !key) continue;

    if (group === 'navigation-cta') {
      if (!next.groups.navigation || typeof next.groups.navigation !== 'object') next.groups.navigation = {};
      if (!next.groups.navigation.cta || typeof next.groups.navigation.cta !== 'object') next.groups.navigation.cta = {};
      next.groups.navigation.cta[key] = input.value;
      continue;
    }

    var itemMatch = group.match(/^([a-z]+)-item-([a-zA-Z0-9_]+)-([a-zA-Z0-9_]+)$/);
    if (itemMatch) {
      var arrGroup = itemMatch[1];
      var arrKey = itemMatch[2];
      if (!next.groups[arrGroup] || typeof next.groups[arrGroup] !== 'object') next.groups[arrGroup] = {};
      if (!Array.isArray(next.groups[arrGroup][arrKey])) next.groups[arrGroup][arrKey] = [];
      var row = input.closest('.wp-row');
      var rows = row && row.parentNode ? Array.prototype.slice.call(row.parentNode.querySelectorAll('.wp-row')) : [];
      var rowIdx = rows.indexOf(row);
      if (rowIdx >= 0) {
        if (!next.groups[arrGroup][arrKey][rowIdx] || typeof next.groups[arrGroup][arrKey][rowIdx] !== 'object') {
          next.groups[arrGroup][arrKey][rowIdx] = {};
        }
        next.groups[arrGroup][arrKey][rowIdx][key] = type === 'boolean' ? (input.checked ? true : false) : input.value;
      }
      continue;
    }

    if (!next.groups[group] || typeof next.groups[group] !== 'object') next.groups[group] = {};
    if (type === 'boolean') {
      next.groups[group][key] = input.checked ? 1 : 0;
    } else {
      next.groups[group][key] = input.value;
    }
  }

  return { version: next.version || '1.0.0', groups: next.groups };
}

function validateLayoutValues(values) {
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
  
  // Validate each group
  for (var gkey in groups) {
    if (!Object.prototype.hasOwnProperty.call(groups, gkey)) continue;
    var groupValues = groups[gkey];
    if (!groupValues || typeof groupValues !== 'object') {
      details.push({ path: 'groups.' + gkey, message: 'Token group must be an object.' });
      continue;
    }
    
    // Basic validation per group
    if (gkey === 'header') {
      var header = groupValues;
      if (header.logoUrl && !/^https?:\/\/.+\.(png|jpe?g|gif|svg|webp)/i.test(header.logoUrl)) {
        details.push({ path: 'groups.header.logoUrl', message: 'logoUrl must be a valid URL ending in png/jpg/jpeg/gif/svg/webp.' });
      }
      if (header.sticky !== undefined && (header.sticky !== 0 && header.sticky !== 1)) {
        details.push({ path: 'groups.header.sticky', message: 'sticky must be 0 or 1.' });
      }
      if (header.height) {
        var m = header.height.match(/^(-?\d+(?:\.\d+)?)(px|rem|%)$/);
        if (!m) {
          details.push({ path: 'groups.header.height', message: 'height must be a valid length.' });
        }
      }
    }
    if (gkey === 'footer') {
      var footer = groupValues;
      if (footer.links && !Array.isArray(footer.links)) {
        details.push({ path: 'groups.footer.links', message: 'links must be an array.' });
      }
    }
    if (gkey === 'navigation') {
      var nav = groupValues;
      if (nav.links && !Array.isArray(nav.links)) {
        details.push({ path: 'groups.navigation.links', message: 'links must be an array.' });
      }
      if (nav.cta) {
        var cta = nav.cta;
        if (cta.variant && !['primary', 'outline', 'ghost'].includes(cta.variant)) {
          details.push({ path: 'groups.navigation.cta.variant', message: 'variant must be primary|outline|ghost.' });
        }
        if (cta.position && !['header', 'footer', 'nav'].includes(cta.position)) {
          details.push({ path: 'groups.navigation.cta.position', message: 'position must be header|footer|nav.' });
        }
      }
    }
    if (gkey === 'cta') {
      var cta = groupValues;
      if (cta.variant && !['primary', 'outline', 'ghost'].includes(cta.variant)) {
        details.push({ path: 'groups.cta.variant', message: 'variant must be primary|outline|ghost.' });
      }
      if (cta.position && !['header', 'footer', 'nav'].includes(cta.position)) {
        details.push({ path: 'groups.cta.position', message: 'position must be header|footer|nav.' });
      }
    }
  }
  
  return { valid: details.length === 0, details: details };
}

function clearErrors() {
  themeLayoutErrors = {};
  var inputs = document.querySelectorAll('#wpThemeLayoutRoot [aria-invalid="true"]');
  for (var i = 0; i < inputs.length; i++) {
    inputs[i].removeAttribute('aria-invalid');
  }
  var errs = document.querySelectorAll('.wp-field-error');
  for (var i = 0; i < errs.length; i++) {
    errs[i].remove();
  }
}

function showLayoutError(path, message) {
  var parts = path.split('.');
  var group = parts[1];
  var key = parts.slice(2).join('.');
  var input = document.getElementById('wp-layout-' + group + '-' + key);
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

function publishLayoutGroup() {
  var group = window.location.hash.replace('#', '') || 'header';
  askConfirm(t('theme_preview_publish'), 'Publish draft changes for "' + group + '" layout?', t('theme_preview_publish'), async function () {
    var btn = document.querySelector('[data-action="publish-selected"]');
    if (btn) setBtnBusy(btn, true);
    try {
      await api('/api/v1/theme/layout/' + encodeURIComponent(group) + '/publish', { method: 'POST' });
      toast(t('theme_published'), 'ok');
      await loadThemeLayoutValues();
      renderThemeLayout();
      applyThemeLayoutPreview(themeLayoutValues);
      syncThemeLayoutDirty();
    } catch (err) {
      toast(err && err.message ? err.message : t('theme_publish_failed'), 'error');
    } finally {
      if (btn) setBtnBusy(btn, false);
    }
  });
}

function resetLayoutGroupDraft() {
  var group = window.location.hash.replace('#', '') || 'header';
  askConfirm(t('theme_draft_reset'), 'Reset unpublished draft changes for "' + group + '"?', t('theme_preview_reset_draft'), async function () {
    var btn = document.querySelector('[data-action="reset-draft-selected"]');
    if (btn) setBtnBusy(btn, true);
    try {
      await api('/api/v1/theme/layout/' + encodeURIComponent(group) + '/reset-draft', { method: 'POST' });
      toast(t('theme_draft_reset'), 'ok');
      await loadThemeLayoutValues();
      renderThemeLayout();
      applyThemeLayoutPreview(themeLayoutValues);
      syncThemeLayoutDirty();
    } catch (err) {
      toast(err && err.message ? err.message : 'Failed to reset draft.', 'error');
    } finally {
      if (btn) setBtnBusy(btn, false);
    }
  });
}

function discardLayoutGroup() {
  askConfirm(t('theme_discard_title'), t('theme_discard_body'), t('theme_preview_discard'), function () {
    themeLayoutValues = themeValuesClone(themeLayoutPublished);
    renderThemeLayout();
    applyThemeLayoutPreview(themeLayoutValues);
    syncThemeLayoutDirty();
    toast(t('theme_discarded'), 'ok');
  });
}

// Delegated live-preview input/change binding (works even after dynamic re-renders)
function onThemeLayoutInputEvent(e) {
  var root = document.getElementById('wpThemeLayoutRoot');
  if (!root || !root.contains(e.target)) return;
  var input = e.target;
  if (!input.getAttribute('data-group') || !input.getAttribute('data-key')) return;
  themeLayoutValues = collectThemeLayoutValues();
  applyThemeLayoutPreview(themeLayoutValues);
  syncThemeLayoutDirty();
}
document.addEventListener('input', onThemeLayoutInputEvent);
document.addEventListener('change', onThemeLayoutInputEvent);

// i18n strings (will be provided by the PHP locale system)
t('theme_layout_title', 'Header, Footer & Navigation');
t('theme_layout_desc', 'Editable header/footer/navigation settings with live preview.');
t('theme_layout_source_draft', 'Draft (unpublished)');
t('theme_layout_source_settings', 'Stored in settings');
t('theme_layout_source_defaults', 'Bundled defaults');
t('theme_layout_dirty_hint_draft', 'Unpublished changes — preview only. Publish to make them live.');
t('theme_layout_dirty_hint_published', 'Published');
t('theme_layout_saved', 'Layout saved.');
t('theme_tokens_invalid', 'Please fix the highlighted errors before saving.');
t('theme_preview_publish', 'Publish');
t('theme_preview_reset_draft', 'Reset draft');
t('theme_preview_discard', 'Discard');
t('theme_published', 'Theme published.');
t('theme_publish_failed', 'Failed to publish theme.');
t('theme_draft_reset', 'Draft reset.');
t('theme_discard_title', 'Discard edits?');
t('theme_discard_body', 'Unpublished edits will be reverted to the last published tokens. Continue?');
t('theme_discarded', 'Edits discarded.');