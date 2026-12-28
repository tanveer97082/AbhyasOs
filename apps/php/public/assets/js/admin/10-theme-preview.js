// ---- Design Tokens live preview (Phase 6.2) ----
// Viewport-aware theme preview rendered inside the Design Tokens panel.
// Draft token edits are applied live as --tt-* custom properties on the
// preview root only; the published theme (:root vars emitted by PHP) is not
// touched until Publish is clicked.
//
// Preview shell: header, hero, cards, notices, chips, typography — each part
// keyed to the tokens that drive it (bg/surface/ink/border/brand/radius/
// shadow/spacing/typography).

let themePreviewShell = null;
let themePreviewFrame = null;
let themePreviewViewport = 'desktop';
let themePreviewDirty = false;
let themePreviewBeforeUnload = false;

const THEME_PREVIEW_VIEWPORTS = [
  { id: 'desktop', label: 'Desktop', width: 1024 },
  { id: 'tablet', label: 'Tablet', width: 768 },
  { id: 'mobile', label: 'Mobile', width: 375 },
];

function initThemePreview() {
  var container = document.getElementById('wpThemePreview');
  if (!container || themePreviewShell) return;
  clear(container);

  var canSave = typeof can === 'function' && can('settings.save');

  container.appendChild(el('div', { class: 'wp-theme-preview-head' },
    el('div', { class: 'wp-theme-preview-title' },
      el('span', { class: 'wp-badge wp-badge-neutral', text: 'PREVIEW' }),
      el('h2', null, t('theme_preview_title')),
      el('p', { class: 'wp-muted' }, t('theme_preview_desc'))
    ),
    el('div', { class: 'wp-toolbar' },
      el('span', { class: 'wp-badge wp-badge-neutral', id: 'wpThemePreviewSourceBadge', text: previewSourceLabel() }),
      el('span', { class: 'wp-badge wp-badge-neutral', id: 'wpThemePreviewStatusBadge', text: themePreviewDirty ? t('theme_preview_status_dirty') : t('theme_preview_status_published') }),
      el('span', { class: 'wp-badge wp-badge-neutral', text: 'Version: ' + (themeTokensValues.version || '1.0.0') })
    )
  ));

  container.appendChild(el('div', { class: 'wp-theme-preview-controls', id: 'wpThemePreviewControls' },
    el('div', { class: 'wp-seg', role: 'group', 'aria-label': t('theme_preview_size') },
      el('button', { type: 'button', class: 'wp-seg-btn is-active', 'data-vp': 'desktop', onclick: function () { setThemePreviewViewport('desktop'); } }, t('theme_preview_desktop')),
      el('button', { type: 'button', class: 'wp-seg-btn', 'data-vp': 'tablet', onclick: function () { setThemePreviewViewport('tablet'); } }, t('theme_preview_tablet')),
      el('button', { type: 'button', class: 'wp-seg-btn', 'data-vp': 'mobile', onclick: function () { setThemePreviewViewport('mobile'); } }, t('theme_preview_mobile'))
    ),
    el('div', { class: 'wp-row-end' },
      el('button', { type: 'button', class: 'wp-btn wp-btn-sm wp-btn-outline', id: 'wpThemePreviewRefreshBtn', onclick: refreshThemePreview }, svgIcon('refresh', 'wp-svg wp-svg-xs'), t('theme_preview_refresh')),
      el('button', { type: 'button', class: 'wp-btn wp-btn-sm wp-btn-outline', id: 'wpThemePreviewResetBtn', disabled: !canSave || !themePreviewDirty, onclick: resetThemePreviewDraft }, svgIcon('refresh', 'wp-svg wp-svg-sm'), t('theme_preview_reset_draft')),
      el('button', { type: 'button', class: 'wp-btn wp-btn-sm wp-btn-ghost', id: 'wpThemePreviewDiscardBtn', disabled: !canSave || !themePreviewDirty, onclick: discardThemePreview }, svgIcon('x', 'wp-svg wp-svg-xs'), t('theme_preview_discard')),
      el('button', { type: 'button', class: 'wp-btn wp-btn-primary', id: 'wpThemePreviewPublishBtn', disabled: !canSave || !themePreviewDirty, onclick: publishThemePreview }, svgIcon('check-circle', 'wp-svg wp-svg-sm'), t('theme_preview_publish'))
    )
  ));

  container.appendChild(el('div', { class: 'wp-theme-preview-wrap' },
    el('div', { class: 'wp-theme-preview-frame wp-theme-preview-frame--desktop', id: 'wpThemePreviewFrame' },
      el('div', { class: 'tp-page wp-theme-preview-root', id: 'wpThemePreviewRoot' }, renderPreviewShell())
    )
  ));

  container.appendChild(el('p', { class: 'wp-muted wp-theme-dirty-hint', id: 'wpThemePreviewDirtyHint', hidden: !themePreviewDirty }, t('theme_preview_dirty')));

  themePreviewShell = document.getElementById('wpThemePreviewRoot');
  window.themePreviewShell = themePreviewShell;
  themePreviewFrame = document.getElementById('wpThemePreviewFrame');

  // Live edit → preview: delegate input/change events from the token table.
  if (themeTokenRoot && !themePreviewInputBound) {
    themePreviewInputBound = true;
    themeTokenRoot.addEventListener('input', onThemeTokenInput);
    themeTokenRoot.addEventListener('change', onThemeTokenInput);
  }

  applyThemePreview(themeTokensValues);
  syncThemePreviewDirty();
}

function previewSourceLabel() {
  if (themeTokensSource === 'draft') return t('theme_preview_source_draft');
  if (themeTokensSource === 'settings') return t('theme_tokens_source_stored');
  return t('theme_tokens_source_defaults');
}

function renderPreviewShell() {
  return [
    el('header', { class: 'tp-header' },
      el('div', { class: 'tp-brand', text: 'AbhyasOS' }),
      el('nav', { class: 'tp-nav' },
        el('span', { text: 'Learn' }),
        el('span', { text: 'Tests' }),
        el('span', { text: 'Feeds' })
      )
    ),
    el('main', { class: 'tp-main' },
      el('section', { class: 'tp-hero' },
        el('span', { class: 'tp-kicker', text: 'Class 12 • Physics' }),
        el('h1', { class: 'tp-h1', text: 'Electric Charges and Fields' }),
        el('p', { class: 'tp-lead', text: "Coulomb's law, electric field, and electric flux — notes and live MCQs." }),
        el('div', { class: 'tp-btns' },
          el('button', { class: 'tp-btn tp-btn--primary', text: 'Start chapter' }),
          el('button', { class: 'tp-btn tp-btn--outline', text: 'Browse all' })
        )
      ),
      el('div', { class: 'tp-grid' },
        el('article', { class: 'tp-card' },
          el('div', { class: 'tp-card-body' },
            el('h3', { class: 'tp-h3', text: 'Chapter card' }),
            el('p', { class: 'tp-p', text: 'Card body text showing surface, border, radius and shadow tokens.' })
          )
        ),
        el('article', { class: 'tp-card' },
          el('div', { class: 'tp-card-body' },
            el('h3', { class: 'tp-h3', text: 'Practice card' }),
            el('p', { class: 'tp-p', text: 'Another card to see repetition of surface and spacing tokens.' })
          )
        )
      ),
      el('div', { class: 'tp-notices' },
        el('div', { class: 'tp-notice tp-notice--success' },
          el('strong', { text: '✔' }),
          el('span', { class: 'tp-notice-message', text: 'Changes saved successfully.' })
        ),
        el('div', { class: 'tp-notice tp-notice--warn' },
          el('strong', { text: '!' }),
          el('span', { class: 'tp-notice-message', text: 'Draft is not yet published.' })
        ),
        el('div', { class: 'tp-notice tp-notice--danger' },
          el('strong', { text: '×' }),
          el('span', { class: 'tp-notice-message', text: 'Unable to reach the server.' })
        )
      ),
      el('div', { class: 'tp-chips' },
        el('span', { class: 'tp-chip', text: 'NEET' }),
        el('span', { class: 'tp-chip', text: 'JEE' }),
        el('span', { class: 'tp-chip', text: 'Board' })
      ),
      el('div', { class: 'tp-type' },
        el('h2', { class: 'tp-h2', text: 'Heading 2' }),
        el('h3', { class: 'tp-h3', text: 'Heading 3' }),
        el('p', { class: 'tp-p', text: 'Body paragraph at the base font scale, with a line-height token.' }),
        el('p', { class: 'tp-caption', text: 'Caption text — smaller and muted.' })
      )
    )
  ];
}

// ---- Live preview application ----

function onThemeTokenInput(e) {
  var input = e.target;
  var wrapEl = input.closest ? input.closest('[data-group][data-key]') : null;
  if (!wrapEl) return;
  var group = wrapEl.getAttribute('data-group');
  var key = wrapEl.getAttribute('data-key');
  var actual = wrapEl.tagName === 'DIV' ? wrapEl.querySelector('input[type="text"]') : wrapEl;
  if (!actual || !group || !key) return;
  var g = (themeTokensValues.groups || {})[group];
  if (g) {
    g[key] = actual.value;
    applyThemePreview(themeTokensValues);
    syncThemePreviewDirty();
  }
}

function applyThemePreview(values) {
  if (!themePreviewShell) return;
  var css = '';
  var groups = values.groups || {};
  for (var gkey in groups) {
    if (!Object.prototype.hasOwnProperty.call(groups, gkey)) continue;
    var group = groups[gkey];
    if (!group || typeof group !== 'object') continue;
    for (var tkey in group) {
      if (!Object.prototype.hasOwnProperty.call(group, tkey)) continue;
      css += '--tt-' + gkey + '-' + tkey + ': ' + String(group[tkey] || '') + '; ';
    }
  }
  themePreviewShell.style.cssText = css;
}

// ---- Publish / reset-draft / discard ----

async function publishThemePreview() {
  var btn = document.getElementById('wpThemePreviewPublishBtn');
  setBtnBusy(btn, true);
  try {
    await api('/api/v1/theme/tokens/publish', { method: 'POST' });
    toast(t('theme_published'), 'ok');
    await loadThemeTokensValues();
    renderThemeTokens();
    applyThemePreview(themeTokensValues);
    syncThemePreviewDirty();
    // Phase 6.7: keep the builder canvas in sync with the newly published theme.
    if (typeof window.refreshBuilderPublishedTheme === 'function') window.refreshBuilderPublishedTheme();
  } catch (err) {
    toast(err && err.message ? err.message : t('theme_publish_failed'), 'error');
  } finally {
    setBtnBusy(btn, false);
  }
}

async function resetThemePreviewDraft() {
  var btn = document.getElementById('wpThemePreviewResetBtn');
  setBtnBusy(btn, true);
  try {
    await api('/api/v1/theme/tokens/reset-draft', { method: 'POST' });
    toast(t('theme_draft_reset'), 'ok');
    await loadThemeTokensValues();
    renderThemeTokens();
    applyThemePreview(themeTokensValues);
    syncThemePreviewDirty();
  } catch (err) {
    toast(err && err.message ? err.message : 'Failed to reset draft.', 'error');
  } finally {
    setBtnBusy(btn, false);
  }
}

function discardThemePreview() {
  askConfirm(t('theme_discard_title'), t('theme_discard_body'), t('theme_preview_discard'), function () {
    themeTokensValues = themeValuesClone(themeTokensPublished);
    renderThemeTokens();
    applyThemePreview(themeTokensValues);
    syncThemePreviewDirty();
    toast(t('theme_discarded'), 'ok');
  });
}

async function refreshThemePreview() {
  var btn = document.getElementById('wpThemePreviewRefreshBtn');
  setBtnBusy(btn, true);
  try {
    await loadThemeTokensValues();
    renderThemeTokens();
    applyThemePreview(themeTokensValues);
    syncThemePreviewDirty();
    toast('Tokens refreshed.', 'ok');
  } catch (err) {
    toast(err && err.message ? err.message : 'Failed to refresh tokens.', 'error');
  } finally {
    setBtnBusy(btn, false);
  }
}

// ---- Dirty state & viewport ----

function syncThemePreviewDirty() {
  var dirty = !themeValuesEqual(themeTokensValues, themeTokensPublished);
  themePreviewDirty = dirty;

  var publishBtn = document.getElementById('wpThemePreviewPublishBtn');
  var resetBtn = document.getElementById('wpThemePreviewResetBtn');
  var discardBtn = document.getElementById('wpThemePreviewDiscardBtn');
  var canSave = typeof can === 'function' && can('settings.save');
  var disabled = !canSave || !dirty;
  if (publishBtn) publishBtn.disabled = disabled;
  if (resetBtn) resetBtn.disabled = disabled;
  if (discardBtn) discardBtn.disabled = disabled;

  var hint = document.getElementById('wpThemePreviewDirtyHint');
  if (hint) hint.hidden = !dirty;

  var status = document.getElementById('wpThemePreviewStatusBadge');
  if (status) status.textContent = dirty ? t('theme_preview_status_dirty') : t('theme_preview_status_published');

  setThemePreviewBeforeUnload(dirty);
}

function setThemePreviewViewport(id) {
  themePreviewViewport = id;
  var frame = document.getElementById('wpThemePreviewFrame');
  if (!frame) return;
  THEME_PREVIEW_VIEWPORTS.forEach(function (vp) {
    frame.classList.toggle('wp-theme-preview-frame--' + vp.id, vp.id === id);
  });
  var seg = document.getElementById('wpThemePreviewControls');
  if (seg) {
    document.querySelectorAll('#wpThemePreviewControls [data-vp]').forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-vp') === id);
    });
  }
}

function setThemePreviewBeforeUnload(on) {
  if (on === themePreviewBeforeUnload) return;
  themePreviewBeforeUnload = on;
  if (on) {
    window.addEventListener('beforeunload', onThemePreviewBeforeUnload);
  } else {
    window.removeEventListener('beforeunload', onThemePreviewBeforeUnload);
  }
}

function onThemePreviewBeforeUnload(e) {
  e.preventDefault();
  e.returnValue = '';
  return t('theme_preview_beforeunload');
}
