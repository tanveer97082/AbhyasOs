// ---- Theme Presets (sub-phase 6.4) — Vanilla JS (no jQuery) ----
// Manage presets (light/dark), apply as draft/publish, import/export JSON.

(function () {
  'use strict';

  var presetState = {
    presets: [],
    selectedId: null,
    loading: false,
  };

  function tr(key, fallback) {
    try {
      var val = t(key);
      if (val && val !== key) return val;
    } catch (_) {}
    return fallback;
  }

  function renderPresetsUi() {
    var root = document.getElementById('wpThemePresetsRoot');
    if (!root) return;
    clear(root);

    var toolbar = el('div', { class: 'wp-toolbar' },
      el('button', {
        type: 'button',
        class: 'wp-btn wp-btn-sm wp-btn-primary',
        id: 'wpPresetApplyBtn',
        disabled: !presetState.selectedId,
        onclick: function () { applySelectedPreset(false); },
      }, tr('preset_apply_draft', 'Apply as Draft')),
      el('button', {
        type: 'button',
        class: 'wp-btn wp-btn-sm wp-btn-outline',
        id: 'wpPresetPublishBtn',
        disabled: !presetState.selectedId,
        onclick: function () { applySelectedPreset(true); },
      }, tr('preset_publish', 'Publish Selected')),
      el('button', {
        type: 'button',
        class: 'wp-btn wp-btn-sm wp-btn-outline',
        id: 'wpPresetResetBtn',
        onclick: resetPresetDraft,
      }, tr('preset_reset', 'Reset Draft')),
      el('button', {
        type: 'button',
        class: 'wp-btn wp-btn-sm wp-btn-ghost',
        onclick: exportPresets,
      }, tr('export', 'Export JSON')),
      el('button', {
        type: 'button',
        class: 'wp-btn wp-btn-sm wp-btn-ghost',
        onclick: loadPresets,
      }, tr('btn_refresh', 'Refresh'))
    );

    var listBox = el('div', { class: 'wp-stack', id: 'wpPresetList' });
    if (presetState.loading) {
      listBox.appendChild(el('div', { class: 'wp-skel wp-skel-card' }));
    } else if (!presetState.presets.length) {
      listBox.appendChild(renderEmpty(
        tr('presets_no_presets', 'No presets yet'),
        'Theme presets returned by /api/v1/theme/presets will appear here.'
      ));
    } else {
      var grid = el('div', { class: 'wp-grid-2' });
      presetState.presets.forEach(function (pr) {
        var isSel = pr.id === presetState.selectedId;
        var brandColor = (pr.tokensSnapshot && pr.tokensSnapshot.color && pr.tokensSnapshot.color.brand) || '#059669';
        var swatch = el('span', {
          class: 'wp-badge',
          style: 'background:' + brandColor + ';color:#fff;border:none;',
          text: (pr.type || 'light').toUpperCase(),
        });
        var card = el('button', {
          type: 'button',
          class: 'wp-card wp-item' + (isSel ? ' is-selected' : ''),
          style: 'text-align:left;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:12px;' + (isSel ? 'border-color:var(--wp-primary);box-shadow:0 0 0 2px var(--wp-primary-ring);' : ''),
          onclick: function () {
            presetState.selectedId = pr.id;
            renderPresetsUi();
          },
        },
          el('div', { class: 'wp-item-main' },
            el('div', { class: 'wp-item-title', text: pr.name || pr.id || 'Unnamed Preset' }),
            el('span', { class: 'wp-muted', text: pr.description || ('Preset ID: ' + (pr.id || '—')) })
          ),
          swatch
        );
        grid.appendChild(card);
      });
      listBox.appendChild(grid);
    }

    var importArea = el('textarea', {
      id: 'wpPresetImportText',
      rows: '4',
      placeholder: '{"name": "My Preset", "type": "light", "tokensSnapshot": {}}',
      style: 'width:100%;font-family:monospace;font-size:12px;',
    });

    root.appendChild(el('div', { class: 'wp-card wp-stack' },
      el('div', { class: 'wp-card-head' },
        el('div', {},
          el('h2', { text: tr('presets_title', 'Theme Presets') }),
          el('p', { class: 'wp-muted', text: tr('presets_desc', 'Select a light or dark theme preset, apply it as draft, or publish it live.') })
        ),
        toolbar
      ),
      listBox
    ));

    root.appendChild(el('div', { class: 'wp-card wp-stack' },
      el('div', { class: 'wp-card-head' },
        el('div', {},
          el('h3', { text: tr('preset_import', 'Import Preset JSON') }),
          el('p', { class: 'wp-muted', text: 'Paste a preset JSON object to import into the library.' })
        ),
        el('button', {
          type: 'button',
          class: 'wp-btn wp-btn-sm wp-btn-outline',
          onclick: function () { importPresetJson(importArea.value); },
        }, tr('import', 'Import'))
      ),
      importArea
    ));
  }

  function loadPresets() {
    var root = document.getElementById('wpThemePresetsRoot');
    if (!root) return;
    presetState.loading = true;
    renderPresetsUi();
    api('/api/v1/theme/presets')
      .then(function (data) {
        var list = Array.isArray(data && data.presets) ? data.presets : [];
        presetState.presets = list;
        if (!presetState.selectedId && list.length) {
          presetState.selectedId = list[0].id;
        }
        presetState.loading = false;
        renderPresetsUi();
      })
      .catch(function (err) {
        presetState.loading = false;
        clear(root);
        root.appendChild(renderErrorEmpty(tr('presets_title', 'Theme Presets'), err.message || 'Failed to load presets', loadPresets));
        toast('Failed to load presets: ' + (err.message || err), 'error');
      });
  }

  function applySelectedPreset(publishNow) {
    if (!presetState.selectedId) {
      toast('Select a preset first.', 'warn');
      return;
    }
    var endpoint = publishNow ? '/api/v1/theme/presets/publish' : '/api/v1/theme/presets';
    api(endpoint, {
      method: 'POST',
      body: { presetId: presetState.selectedId },
    })
      .then(function () {
        toast(publishNow ? 'Preset published live.' : 'Preset applied as draft.', 'ok');
        loadPresets();
      })
      .catch(function (err) {
        toast('Preset action failed: ' + (err.message || err), 'error');
      });
  }

  function resetPresetDraft() {
    api('/api/v1/theme/presets/reset-draft', { method: 'POST', body: {} })
      .then(function () {
        toast('Preset draft reset.', 'ok');
        loadPresets();
      })
      .catch(function (err) {
        toast('Failed to reset draft: ' + (err.message || err), 'error');
      });
  }

  function exportPresets() {
    api('/api/v1/theme/presets/export')
      .then(function (data) {
        var box = document.getElementById('wpPresetImportText');
        if (box) box.value = JSON.stringify(data, null, 2);
        toast('Presets exported into JSON box below.', 'ok');
      })
      .catch(function (err) {
        toast('Export failed: ' + (err.message || err), 'error');
      });
  }

  function importPresetJson(raw) {
    if (!raw || !raw.trim()) {
      toast('Paste preset JSON first.', 'warn');
      return;
    }
    var parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (e) {
      toast('Invalid JSON: ' + e.message, 'error');
      return;
    }
    api('/api/v1/theme/presets/import', { method: 'POST', body: parsed })
      .then(function () {
        toast('Preset imported.', 'ok');
        loadPresets();
      })
      .catch(function (err) {
        toast('Import failed: ' + (err.message || err), 'error');
      });
  }

  window.initPresets = function () {
    loadPresets();
  };
})();
