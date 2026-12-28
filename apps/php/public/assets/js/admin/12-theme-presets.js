// ---- Theme Presets (sub-phase 6.4) ----
// Manage presets (Corporate, Educational, Minimal) and import/export.
// Apply a preset as draft, then publish. Server is authoritative.

(function () {
  'use strict';

  const PRESET_STORAGE_KEY = 'abhyas:theme:presets';
  const DEFAULT_PRESET_COOKIE = 'abhyas:theme:preset-default';

  // ---- Preset types (light/dark) ----
  const PRESET_TYPES = ['light', 'dark'];

  // ---- UI refs ----
  var refs = {};

  // ---- Preset data (loaded from server) ----
  var presetData = {
    presets: [],   // all presets {id, name, type, tokensSnapshot, createdAt, modifiedAt}
    currentLightPresetId: null,
    currentDarkPresetId: null,
    isDirty: false,
    isMounted: false
  };

  // ---- Helpers ----
  function uuid4() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0, v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  function t(key) {
    var d = ADMIN_I18N[uiLang] || ADMIN_I18N.en;
    return d[key] ?? ADMIN_I18N.en[key] ?? key;
  }

  // ---- Load presets from server ----
  function loadPresets() {
    api('/api/v1/theme/presets').then(function (data) {
      var p = data && data.presets ? data.presets : [];
      presetData.presets = p.map(function (pr) {
        return {
          id: pr.id || uuid4(),
          name: pr.name || 'Unnamed',
          type: pr.type || 'light',
          tokensSnapshot: pr.tokensSnapshot || {},
          createdAt: pr.createdAt,
          modifiedAt: pr.modifiedAt
        };
      });
      // Determine current active presets (most recent light/dark)
      var light = p.filter(function (pr) { return pr.type === 'light'; }).sort(function (a, b) { return (b.modifiedAt || 0) - (a.modifiedAt || 0); } );
      var dark = p.filter(function (pr) { return pr.type === 'dark'; }).sort(function (a, b) { return (b.modifiedAt || 0) - (a.modifiedAt || 0); } );
      presetData.currentLightPresetId = light.length ? light[0].id : null;
      presetData.currentDarkPresetId = dark.length ? dark[0].id : null;
      renderPresetList();
      updateApplyButtons();
      showToast(t('presets_loaded'), 'ok', { dismissMs: 1500 });
    }).catch(function () {
      showToast(t('presets_load_failed'), 'error', { dismissMs: 3000 });
    });
  }

  // ---- Render preset list ----
  function renderPresetList() {
    var list = $('#wpPresetList');
    if (!list) return;
    list.empty();
    if (presetData.presets.length === 0) {
      list.append($('<li/>', { text: t('presets_no_presets') }));
      $('#wpPresetApplyBtn, #wpPresetPublishBtn, #wpPresetResetBtn').prop('disabled', true);
      return;
    }
    var lightPresets = presetData.presets.filter(function (p) { return p.type === 'light'; });
    var darkPresets = presetData.presets.filter(function (p) { return p.type === 'dark'; });

    // Light presets
    var lightHtml = '<h4>' + t('presets_light') + '</h4>';
    lightHtml += '<ul class="wp-preset-list">';
    lightPresets.forEach(function (pr) {
      var swatch = '';
      if (pr.tokensSnapshot && pr.tokensSnapshot.color) {
        var c = pr.tokensSnapshot.color.brand || '';
        swatch = '<span style="display:inline-block; width:12px; height:12px; background:' + c + '; margin-left:4px; border-radius:3px;"></span>';
      }
      lightHtml += '<li>';
      lightHtml += '<button class="wp-preset-btn wp-btn wp-btn-ghost wp-preset-select" data-preset-id="' + pr.id + '" title="' + pr.name + '">';
      lightHtml += '<span class="wp-preset-btn-label">' + pr.name + '</span>' + swatch;
      lightHtml += '</button>';
      lightHtml += '</li>';
    });
    lightHtml += '</ul>';

    // Dark presets
    var darkHtml = '<h4>' + t('presets_dark') + '</h4>';
    darkHtml += '<ul class="wp-preset-list">';
    darkPresets.forEach(function (pr) {
      var swatch = '';
      if (pr.tokensSnapshot && pr.tokensSnapshot.color) {
        var c = pr.tokensSnapshot.color.brand || '';
        swatch = '<span style="display:inline-block; width:12px; height:12px; background:' + c + '; margin-left:4px; border-radius:3px;"></span>';
      }
      darkHtml += '<li>';
      darkHtml += '<button class="wp-preset-btn wp-btn wp-btn-ghost wp-preset-select" data-preset-id="' + pr.id + '" title="' + pr.name + '">';
      darkHtml += '<span class="wp-preset-btn-label">' + pr.name + '</span>' + swatch;
      darkHtml += '</button>';
      darkHtml += '</li>';
    });
    darkHtml += '</ul>';

    list.append(lightHtml);
    list.append(darkHtml);

    // Attach select handlers
    list.find('.wp-preset-select').on('click', function () {
      var id = $(this).data('preset-id');
      selectPreset(id);
    });
    // Set initial state
    if (presetData.currentLightPresetId) {
      $('.wp-preset-select[data-preset-id="' + presetData.currentLightPresetId + '"]').addClass('is-selected');
    }
    if (presetData.currentDarkPresetId) {
      $('.wp-preset-select[data-preset-id="' + presetData.currentDarkPresetId + '"]').addClass('is-selected');
    }

    // Enable action buttons
    $('#wpPresetApplyBtn, #wpPresetPublishBtn, #wpPresetResetBtn').prop('disabled', false);
  }

  // ---- Select a preset ----
  function selectPreset(id) {
    var preset = presetData.presets.filter(function (p) { return p.id === id; })[0];
    if (!preset) return;
    // Apply as draft
    applyPresetAsDraft(preset);
    // Update selected visual state
    $('.wp-preset-select').removeClass('is-selected');
    $('.wp-preset-select[data-preset-id="' + id + '"]').addClass('is-selected');
    showToast(t('preset_applied'), 'ok', { dismissMs: 1500 });
  }

  // ---- Apply preset as draft ----
  function applyPresetAsDraft(preset) {
    // Send to server to set as draft
    api('/api/v1/theme/presets/publish', {
      method: 'POST',
      body: { presetId: preset.id }
    }).then(function (data) {
      // Refresh presets list
      loadPresets();
      // Apply the tokens to the preview
      applyPresetTokens(preset.tokensSnapshot);
      showToast(t('preset_applied'), 'ok', { dismissMs: 1500 });
    }).catch(function (err) {
      showToast(t('preset_apply_failed'), 'error', { dismissMs: 3000 });
    });
  }

  // ---- Apply preset tokens to preview ----
  function applyPresetTokens(tokens) {
    var root = $('#wpThemePreviewRoot');
    if (!root.length) return;
    // Apply each token as inline CSS var
    var css = '';
    for (var key in tokens) {
      if (tokens.hasOwnProperty(key)) {
        css += '--tt-' + key + ': ' + tokens[key] + ';';
      }
    }
    root.attr('style', css);
    showToast(t('preset_tokens_applied'), 'ok', { dismissMs: 1000 });
  }

  // ---- Import preset ----
  function importPreset() {
    var json = $('#wpPresetImportText').val() || '';
    if (json.trim() === '') {
      showToast(t('preset_import_empty'), 'warn');
      return;
    }
    api('/api/v1/theme/presets/import', {
      method: 'POST',
      body: { json: json }
    }).then(function (data) {
      loadPresets();
      $('#wpPresetImportModal').modal('hide');
      showToast(t('preset_imported'), 'ok', { dismissMs: 1500 });
    }).catch(function () {
      showToast(t('preset_import_failed'), 'error', { dismissMs: 3000 });
    });
  }

  // ---- Export preset JSON ----
  function exportPreset(id) {
    api('/api/v1/theme/presets/export', {
      method: 'GET',
      body: { presetId: id }
    }).then(function (data) {
      var preset = data && data.preset ? data.preset : {};
      $('#wpPresetExportText').val(JSON.stringify(preset, null, 2));
      $('#wpPresetExportModal').modal('show');
    }).catch(function () {
      showToast(t('preset_export_failed'), 'error', { dismissMs: 3000 });
    });
  }

  // ---- Reset draft ----
  function resetDraft() {
    api('/api/v1/theme/presets/reset-draft', {
      method: 'POST',
      body: { presetId: '' }
    }).then(function () {
      loadPresets();
      applyPresetTokens({});
      showToast(t('preset_reset'), 'ok', { dismissMs: 1500 });
    }).catch(function () {
      showToast(t('preset_reset_failed'), 'error', { dismissMs: 3000 });
    });
  }

  // ---- UI construction ----
  function buildUI() {
    var panel = $('#wpThemeLayoutPanel');
    if (!panel.length) return;
    panel.empty();

    var presetHeader = $('<div/>', { class: 'wp-card wp-stack wp-preset-header' });
    presetHeader.append($('<h3/>', { text: t('presets_title') }));
    var presetToolbar = $('<div/>', { class: 'wp-toolbar' });
    presetToolbar.append($('<button/>', {
      'class': 'wp-btn wp-btn-ghost',
      'data-bw-preset-import': '1',
      text: t('presets_import'),
      click: function () { $('#wpPresetImportModal').modal('show'); }
    }));
    presetToolbar.append($('<button/>', {
      'class': 'wp-btn wp-btn-primary',
      'data-bw-preset-apply': '1',
      text: t('presets_apply'),
      click: function () { selectPreset($('.wp-preset-select.is-selected').data('preset-id') || ''); }
    }));
    presetToolbar.append($('<button/>', {
      'class': 'wp-btn',
      'data-bw-preset-reset': '1',
      text: t('presets_reset'),
      click: resetDraft
    }));
    presetHeader.append(presetToolbar);
    panel.append(presetHeader);

    // Preset list
    var listCard = $('<div/>', { class: 'wp-card wp-stack' });
    listCard.append($('<h4/>', { text: t('presets_your_presets') }));
    var listWrap = $('<div/>', { id: 'wpPresetList', class: 'wp-preset-list-container' });
    listCard.append(listWrap);
    panel.append(listCard);

    // Apply / Publish / Reset section
    var actionsCard = $('<div/>', { class: 'wp-card wp-stack' });
    actionsCard.append($('<h4/>', { text: t('presets_actions') }));
    var actions = $('<div/>', { class: 'wp-toolbar' });
    $('<button/>', {
      'class': 'wp-btn wp-btn-primary',
      'data-bw-preset-apply': '1',
      text: t('presets_apply')
    }).on('click', function () { selectPreset($('.wp-preset-select.is-selected').data('preset-id') || ''); }).appendTo(actions);
    $('<button/>', {
      'class': 'wp-btn',
      'data-bw-preset-publish': '1',
      text: t('presets_publish')
    }).on('click', function () {
      var selectedId = $('.wp-preset-select.is-selected').data('preset-id');
      if (!selectedId) {
        showToast(t('preset_select_first'), 'warn');
        return;
      }
      api('/api/v1/theme/presets/publish', { method: 'POST', body: { presetId: selectedId } }).then(function () {
        loadPresets();
        showToast(t('preset_published'), 'ok', { dismissMs: 1500 });
        // Phase 6.7: keep the builder canvas in sync with the newly published theme.
        if (typeof window.refreshBuilderPublishedTheme === 'function') window.refreshBuilderPublishedTheme();
      });
    }).appendTo(actions);
    $('<button/>', {
      'class': 'wp-btn',
      'data-bw-preset-reset': '1',
      text: t('presets_reset')
    }).on('click', resetDraft).appendTo(actions);
    actionsCard.append(actions);
    panel.append(actionsCard);

    // Import/Export section
    var ioCard = $('<div/>', { class: 'wp-card wp-stack' });
    ioCard.append($('<h4/>', { text: t('presets_import_export') }));
    var ioToolbar = $('<div/>', { class: 'wp-toolbar' });
    $('<button/>', {
      'class': 'wp-btn wp-btn-ghost',
      text: t('presets_import'),
      click: function () { $('#wpPresetImportModal').modal('show'); }
    }).appendTo(ioToolbar);
    $('<button/>', {
      'class': 'wp-btn wp-btn-ghost',
      text: t('presets_export'),
      click: function () {
        var selectedId = $('.wp-preset-select.is-selected').data('preset-id');
        if (!selectedId) {
          showToast(t('preset_select_first'), 'warn');
          return;
        }
        exportPreset(selectedId);
      }
    }).appendTo(ioToolbar);
    ioCard.append(ioToolbar);

    // Import modal
    var importModalBody = $('<div/>', { class: 'wp-modal-body' });
    importModalBody.append($('<textarea/>', { id: 'wpPresetImportText', rows: 10, placeholder: t('preset_import_json_placeholder') }));
    var importModalFooter = $('<div/>', { class: 'wp-modal-footer' });
    importModalFooter.append($('<button/>', { 'class': 'wp-btn wp-btn-primary', text: t('import'), click: importPreset }));
    importModalFooter.append($('<button/>', { 'class': 'wp-btn', text: t('cancel'), click: function () { $('#wpPresetImportModal').modal('hide'); } }));
    var importModal = $('<div/>', { id: 'wpPresetImportModal', class: 'wp-modal' });
    importModal.append(importModalBody);
    importModal.append(importModalFooter);
    $('body').append(importModal);

    // Export modal
    var exportModalBody = $('<div/>', { class: 'wp-modal-body' });
    exportModalBody.append($('<textarea/>', { id: 'wpPresetExportText', rows: 10 }));
    var exportModalFooter = $('<div/>', { class: 'wp-modal-footer' });
    exportModalFooter.append($('<button/>', { 'class': 'wp-btn wp-btn-primary', text: t('export'), click: function () { $('#wpPresetExportModal').modal('hide'); } }));
    exportModalFooter.append($('<button/>', { 'class': 'wp-btn', text: t('cancel'), click: function () { $('#wpPresetExportModal').modal('hide'); } }));
    var exportModal = $('<div/>', { id: 'wpPresetExportModal', class: 'wp-modal' });
    exportModal.append(exportModalBody);
    exportModal.append(exportModalFooter);
    $('body').append(exportModal);

    // Initialize: load presets from server
    loadPresets();
  }

  // ---- Public entry ----
  window.initPresets = function () {
    if (presetData.isMounted) return;
    buildUI();
    presetData.isMounted = true;
    showToast(t('presets_title') + ' loaded.', 'ok', { dismissMs: 1500 });
  };

})();