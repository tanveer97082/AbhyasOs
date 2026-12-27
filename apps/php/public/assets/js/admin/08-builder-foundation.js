// ---- Page Builder foundation (sub-phase 5.1) ----
// Visual page builder: canvas, widget palette, outline/layers, settings,
// command-pattern undo/redo, autosave (localStorage + server), preview toggles.
// Real widget rendering is a stub here; widget implementations arrive in 5.2.

(function () {
  'use strict';

  const BUILDER_STORAGE_KEY = 'abhyas:builder:layout';
  const BUILDER_VERSION = '1.0.0';
  const AUTOSAVE_SERVER_MS = 30000; // periodic push to /api/v1/builder
  const AUTOSAVE_DEBOUNCE_MS = 1500; // debounced localStorage write

  // ---- Widget type registry (stub rendering; real widgets in 5.2) ----
  // Each type: id, labelKey, defaultProps, settings (field descriptors), render(props) -> HTML string.
  var WIDGET_TYPES = [
    {
      id: 'heading',
      labelKey: 'widget_heading',
      defaultProps: { text: 'New Heading', level: 2, align: 'center' },
      settings: [
        { key: 'text', labelKey: 'prop_text', type: 'text' },
        { key: 'level', labelKey: 'prop_level', type: 'select', options: ['1', '2', '3', '4', '5', '6'] },
        { key: 'align', labelKey: 'prop_align', type: 'select', options: ['left', 'center', 'right'] },
      ],
      render: function (props) {
        var lvl = props.level && String(props.level).match(/^[1-6]$/) ? String(props.level) : '2';
        var align = props.align === 'left' || props.align === 'right' ? props.align : 'center';
        var el = document.createElement('h' + lvl);
        el.className = 'wp-builder-stub wp-builder-stub-heading';
        el.style.textAlign = align;
        el.textContent = String(props.text || '');
        el.setAttribute('data-bw-type', 'heading');
        el.setAttribute('contenteditable', 'true');
        el.setAttribute('aria-label', t('builder_block_settings') + ' — heading');
        return el;
      },
    },
    {
      id: 'richtext',
      labelKey: 'widget_richtext',
      defaultProps: { body: 'Write something here...' },
      settings: [{ key: 'body', labelKey: 'prop_body', type: 'textarea' }],
      render: function (props) {
        var el = document.createElement('div');
        el.className = 'wp-builder-stub wp-builder-stub-richtext wp-card';
        el.style.padding = '12px 16px';
        el.innerHTML = '<p>' + String(props.body || '').replace(/\n/g, '</p><p>') + '</p>';
        el.setAttribute('data-bw-type', 'richtext');
        el.setAttribute('contenteditable', 'true');
        el.setAttribute('aria-label', t('builder_block_settings') + ' — rich text');
        return el;
      },
    },
    {
      id: 'image',
      labelKey: 'widget_image',
      defaultProps: { url: '', alt: 'Image', width: 'auto' },
      settings: [
        { key: 'url', labelKey: 'prop_url', type: 'text' },
        { key: 'alt', labelKey: 'prop_alt', type: 'text' },
        { key: 'width', labelKey: 'prop_width', type: 'select', options: ['auto', '50%', '100%'] },
      ],
      render: function (props) {
        var wrap = document.createElement('div');
        wrap.className = 'wp-builder-stub wp-builder-stub-image';
        wrap.style.textAlign = 'center';
        var img = document.createElement('img');
        img.src = String(props.url || '');
        img.alt = String(props.alt || 'Image');
        img.style.maxWidth = String(props.width === 'auto' ? '160px' : props.width);
        img.style.height = 'auto';
        img.style.border = '1px solid var(--wp-border)';
        img.style.borderRadius = 'var(--wp-radius-sm)';
        img.style.display = 'inline-block';
        if (!props.url) {
          img.style.display = 'none';
          var ph = document.createElement('div');
          ph.className = 'wp-builder-stub-placeholder';
          ph.textContent = t('widget_image');
          ph.style.padding = '24px';
          ph.style.color = 'var(--wp-muted)';
          ph.style.border = '2px dashed var(--wp-border)';
          ph.style.borderRadius = 'var(--wp-radius-sm)';
          ph.style.display = 'inline-block';
          wrap.appendChild(ph);
        } else {
          wrap.appendChild(img);
        }
        wrap.setAttribute('data-bw-type', 'image');
        wrap.setAttribute('aria-label', t('builder_block_settings') + ' — image');
        return wrap;
      },
    },
    {
      id: 'button',
      labelKey: 'widget_button',
      defaultProps: { text: 'Click me', url: '#', variant: 'primary' },
      settings: [
        { key: 'text', labelKey: 'prop_button_text', type: 'text' },
        { key: 'url', labelKey: 'prop_url', type: 'text' },
        { key: 'variant', labelKey: 'prop_variant', type: 'select', options: ['primary', 'outline', 'ghost'] },
      ],
      render: function (props) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'wp-btn' + (props.variant === 'primary' ? ' wp-btn-primary' : props.variant === 'outline' ? ' wp-btn-outline' : ' wp-btn-ghost');
        btn.textContent = String(props.text || 'Button');
        btn.onclick = function (e) { e.preventDefault(); };
        btn.setAttribute('data-bw-type', 'button');
        btn.setAttribute('aria-label', t('builder_block_settings') + ' — button');
        return btn;
      },
    },
    {
      id: 'card',
      labelKey: 'widget_card',
      defaultProps: { title: 'Card title', body: 'Card body text goes here.' },
      settings: [
        { key: 'title', labelKey: 'prop_title', type: 'text' },
        { key: 'body', labelKey: 'prop_body', type: 'textarea' },
      ],
      render: function (props) {
        var el = document.createElement('div');
        el.className = 'wp-builder-stub wp-builder-stub-card wp-card';
        el.innerHTML = '<h4 style="margin:0 0 8px;font-size:15px;">' + escapeHtml(String(props.title || '')) + '</h4><p style="margin:0;color:var(--wp-text-secondary);">' + escapeHtml(String(props.body || '')) + '</p>';
        el.setAttribute('data-bw-type', 'card');
        el.setAttribute('aria-label', t('builder_block_settings') + ' — card');
        return el;
      },
    },
    {
      id: 'iconlist',
      labelKey: 'widget_iconlist',
      defaultProps: { items: 'Item one,Item two,Item three' },
      settings: [{ key: 'items', labelKey: 'prop_items', type: 'textarea' }],
      render: function (props) {
        var items = String(props.items || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
        var el = document.createElement('ul');
        el.className = 'wp-builder-stub wp-builder-stub-iconlist';
        el.style.paddingLeft = '20px';
        el.style.margin = '0';
        items.forEach(function (it) {
          var li = document.createElement('li');
          li.textContent = it;
          li.style.marginBottom = '6px';
          el.appendChild(li);
        });
        if (!items.length) {
          var li = document.createElement('li');
          li.textContent = '(no items)';
          li.style.color = 'var(--wp-muted)';
          el.appendChild(li);
        }
        el.setAttribute('data-bw-type', 'iconlist');
        el.setAttribute('aria-label', t('builder_block_settings') + ' — icon list');
        return el;
      },
    },
    {
      id: 'notice',
      labelKey: 'widget_notice',
      defaultProps: { kind: 'info', message: 'This is a notice banner.' },
      settings: [
        { key: 'kind', labelKey: 'prop_kind', type: 'select', options: ['info', 'warn', 'danger'] },
        { key: 'message', labelKey: 'prop_message', type: 'textarea' },
      ],
      render: function (props) {
        var kind = props.kind === 'warn' || props.kind === 'danger' ? props.kind : 'info';
        var badge = { info: 'wp-badge-neutral', warn: 'wp-badge-warn', danger: 'wp-badge-danger' }[kind];
        var el = document.createElement('div');
        el.className = 'wp-builder-stub wp-builder-stub-notice wp-item';
        el.innerHTML = '<span class="wp-badge ' + badge + '">' + escapeHtml(kind.charAt(0).toUpperCase() + kind.slice(1)) + '</span><span class="wp-item-main wp-item-title" style="margin-left:8px;">' + escapeHtml(String(props.message || '')) + '</span>';
        el.setAttribute('data-bw-type', 'notice');
        el.setAttribute('aria-label', t('builder_block_settings') + ' — notice');
        return el;
      },
    },
    {
      id: 'subjectgrid',
      labelKey: 'widget_subjectgrid',
      defaultProps: { subject: 'Physics', class: 'class12' },
      settings: [
        { key: 'subject', labelKey: 'prop_subject', type: 'text' },
        { key: 'class', labelKey: 'prop_class', type: 'text' },
      ],
      render: function (props) {
        var el = document.createElement('div');
        el.className = 'wp-builder-stub wp-builder-stub-subjectgrid wp-card';
        el.style.textAlign = 'center';
        el.innerHTML = '<div style="font-weight:700;color:var(--wp-primary);margin-bottom:6px;">' + escapeHtml(String(props.subject || 'Subject')) + '</div><div style="font-size:12.5px;color:var(--wp-muted);">' + escapeHtml(String(props.class || 'Class')) + '</div>';
        el.setAttribute('data-bw-type', 'subjectgrid');
        el.setAttribute('aria-label', t('builder_block_settings') + ' — subject grid');
        return el;
      },
    },
    {
      id: 'faq',
      labelKey: 'widget_faq',
      defaultProps: { question: 'Frequently asked question?', answer: 'The answer goes here.' },
      settings: [
        { key: 'question', labelKey: 'prop_question', type: 'text' },
        { key: 'answer', labelKey: 'prop_answer', type: 'textarea' },
      ],
      render: function (props) {
        var el = document.createElement('div');
        el.className = 'wp-builder-stub wp-builder-stub-faq wp-card';
        el.innerHTML = '<div style="font-weight:600;margin-bottom:4px;">Q. ' + escapeHtml(String(props.question || '')) + '</div><div style="color:var(--wp-text-secondary);">A. ' + escapeHtml(String(props.answer || '')) + '</div>';
        el.setAttribute('data-bw-type', 'faq');
        el.setAttribute('aria-label', t('builder_block_settings') + ' — faq');
        return el;
      },
    },
    {
      id: 'cta',
      labelKey: 'widget_cta',
      defaultProps: { title: 'Get started', body: 'Join thousands of students preparing for BSEB, NEET & JEE.', btnText: 'Enroll now', btnUrl: '#' },
      settings: [
        { key: 'title', labelKey: 'prop_title', type: 'text' },
        { key: 'body', labelKey: 'prop_body', type: 'textarea' },
        { key: 'btnText', labelKey: 'prop_button_text', type: 'text' },
        { key: 'btnUrl', labelKey: 'prop_url', type: 'text' },
      ],
      render: function (props) {
        var el = document.createElement('div');
        el.className = 'wp-builder-stub wp-builder-stub-cta wp-card';
        el.style.textAlign = 'center';
        el.style.background = 'var(--wp-primary-soft)';
        el.style.border = '1px solid var(--wp-primary-ring)';
        el.innerHTML = '<h3 style="margin:0 0 8px;font-size:17px;color:var(--wp-text);">' + escapeHtml(String(props.title || '')) + '</h3><p style="margin:0 0 12px;color:var(--wp-text-secondary);font-size:13.5px;">' + escapeHtml(String(props.body || '')) + '</p><a href="' + escapeHtml(String(props.btnUrl || '#')) + '" class="wp-btn wp-btn-primary wp-btn-sm" style="display:inline-block;" target="_blank" rel="noopener">' + escapeHtml(String(props.btnText || 'Action')) + '</a>';
        el.setAttribute('data-bw-type', 'cta');
        el.setAttribute('aria-label', t('builder_block_settings') + ' — call to action');
        return el;
      },
    },
  ];

  function widgetTypeById(id) {
    for (var i = 0; i < WIDGET_TYPES.length; i++) {
      if (WIDGET_TYPES[i].id === id) return WIDGET_TYPES[i];
    }
    return null;
  }

  // ---- State ----
  var builderState = {
    version: BUILDER_VERSION,
    page: 'home',
    widgets: [],
    selectedId: null,
    previewSize: 'desktop',
    dirty: false,
    undoStack: [],
    redoStack: [],
    saveTimer: null,
    serverTimer: null,
    isBuilt: false,
    isMounted: false,
  };

  // ---- DOM refs ----
  var refs = {};

  // ---- Helpers ----
  function newBlockId() {
    return 'bw_' + Date.now().toString(36) + '_' + Math.floor(Math.random() * 1000).toString(36);
  }

  function cloneLayout() {
    return JSON.parse(JSON.stringify({ version: builderState.version, page: builderState.page, widgets: builderState.widgets }));
  }

  function setDirty(dirty) {
    builderState.dirty = !!dirty;
    var btn = refs.saveBtn;
    if (btn) {
      if (builderState.dirty) btn.classList.add('is-dirty');
      else btn.classList.remove('is-dirty');
    }
    scheduleAutosave();
  }

  function scheduleAutosave() {
    if (builderState.saveTimer) clearTimeout(builderState.saveTimer);
    builderState.saveTimer = setTimeout(function () {
      persistLocal();
    }, AUTOSAVE_DEBOUNCE_MS);
  }

  function persistLocal() {
    try {
      localStorage.setItem(BUILDER_STORAGE_KEY, JSON.stringify(cloneLayout()));
    } catch { /* ignore storage errors */ }
    showToast(t('builder_saved'), 'ok', { dismissMs: 1500 });
    setDirty(false);
  }

  // ---- Command pattern (undo/redo) ----
  function pushCommand(undoFn, redoFn, label) {
    builderState.undoStack.push({ undo: undoFn, redo: redoFn, label: label });
    builderState.redoStack = [];
    if (builderState.undoStack.length > 50) builderState.undoStack.shift();
    updateUndoRedoButtons();
    setDirty(true);
  }

  function undo() {
    var cmd = builderState.undoStack.pop();
    if (!cmd) { showToast(t('builder_undone'), 'info'); return; }
    cmd.undo();
    builderState.redoStack.push(cmd);
    updateUndoRedoButtons();
    setDirty(true);
    showToast(t('builder_undone'), 'ok', { dismissMs: 1500 });
  }

  function redo() {
    var cmd = builderState.redoStack.pop();
    if (!cmd) { showToast(t('builder_redone'), 'info'); return; }
    cmd.redo();
    builderState.undoStack.push(cmd);
    updateUndoRedoButtons();
    setDirty(true);
    showToast(t('builder_redone'), 'ok', { dismissMs: 1500 });
  }

  function updateUndoRedoButtons() {
    if (refs.undoBtn) refs.undoBtn.disabled = builderState.undoStack.length === 0;
    if (refs.redoBtn) refs.redoBtn.disabled = builderState.redoStack.length === 0;
  }

  // ---- Layout mutations (with command wrapping) ----
  function addWidget(typeId) {
    var wtype = widgetTypeById(typeId);
    if (!wtype) return;
    var block = { id: newBlockId(), type: typeId, props: JSON.parse(JSON.stringify(wtype.defaultProps)) };
    var index = builderState.selectedId ? indexOfBlock(builderState.selectedId) + 1 : builderState.widgets.length;
    if (index < 0) index = builderState.widgets.length;
    var prev = cloneLayout();
    builderState.widgets.splice(index, 0, block);
    selectBlock(block.id);
    pushCommand(
      function () { builderState.widgets = prev.widgets; selectBlock(null); renderAll(); },
      function () { builderState.widgets = JSON.parse(JSON.stringify(prev.widgets)).widgets; selectBlock(block.id); renderAll(); },
      t('builder_block_added')
    );
    renderAll();
    showToast(t('builder_block_added'), 'ok', { dismissMs: 1500 });
  }

  function indexOfBlock(id) {
    for (var i = 0; i < builderState.widgets.length; i++) {
      if (builderState.widgets[i].id === id) return i;
    }
    return -1;
  }

  function selectBlock(id) {
    builderState.selectedId = id;
    renderCanvas();
    renderOutline();
    renderSettings();
  }

  function getSelectedBlock() {
    if (!builderState.selectedId) return null;
    var idx = indexOfBlock(builderState.selectedId);
    return idx === -1 ? null : builderState.widgets[idx];
  }

  function updateSelectedProps(patch) {
    var idx = indexOfBlock(builderState.selectedId);
    if (idx === -1) return;
    var prev = cloneLayout();
    var props = builderState.widgets[idx].props;
    for (var k in patch) {
      if (patch.hasOwnProperty(k)) props[k] = patch[k];
    }
    pushCommand(
      function () { builderState.widgets = prev.widgets; renderAll(); },
      function () { builderState.widgets = JSON.parse(JSON.stringify(prev.widgets)).widgets; renderAll(); },
      'Update block'
    );
    renderAll();
  }

  function deleteBlock(id) {
    var idx = indexOfBlock(id);
    if (idx === -1) return;
    var prev = cloneLayout();
    var removed = builderState.widgets[idx];
    builderState.widgets.splice(idx, 1);
    if (builderState.selectedId === id) builderState.selectedId = null;
    pushCommand(
      function () {
        builderState.widgets = prev.widgets;
        if (removed) selectBlock(removed.id);
        renderAll();
      },
      function () {
        builderState.widgets = JSON.parse(JSON.stringify(prev.widgets)).widgets;
        builderState.widgets.splice(idx, 0, JSON.parse(JSON.stringify(removed)));
        if (builderState.selectedId === id) builderState.selectedId = null;
        renderAll();
      },
      t('builder_block_removed')
    );
    renderAll();
    showToast(t('builder_block_removed'), 'ok', { dismissMs: 1500 });
  }

  function moveBlock(fromIndex, toIndex) {
    if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) return;
    if (toIndex >= builderState.widgets.length) toIndex = builderState.widgets.length - 1;
    var prev = cloneLayout();
    var block = builderState.widgets[fromIndex];
    builderState.widgets.splice(fromIndex, 1);
    builderState.widgets.splice(toIndex, 0, block);
    pushCommand(
      function () { builderState.widgets = prev.widgets; renderAll(); },
      function () { builderState.widgets = JSON.parse(JSON.stringify(prev.widgets)).widgets; renderAll(); },
      'Reorder block'
    );
    renderAll();
  }

  // ---- Rendering ----
  function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function renderAll() {
    renderCanvas();
    renderOutline();
    renderSettings();
  }

  function renderCanvas() {
    var canvas = refs.canvas;
    if (!canvas) return;
    clearChildren(canvas);
    canvas.setAttribute('data-bw-preview', builderState.previewSize);
    if (builderState.widgets.length === 0) {
      canvas.appendChild(el('div', { class: 'wp-builder-canvas-empty' }, t('builder_canvas_empty')));
      return;
    }
    var frag = document.createDocumentFragment();
    for (var i = 0; i < builderState.widgets.length; i++) {
      var block = builderState.widgets[i];
      var wtype = widgetTypeById(block.type);
      var node = wtype ? wtype.render(block.props) : el('div', { text: 'Unknown widget: ' + block.type });
      node.setAttribute('data-bw-id', block.id);
      node.classList.add('wp-builder-block');
      if (builderState.selectedId === block.id) node.classList.add('is-selected');
      node.setAttribute('aria-selected', builderState.selectedId === block.id ? 'true' : 'false');
      node.setAttribute('role', 'button');
      node.setAttribute('tabindex', '0');
      node.setAttribute('aria-label', 'Block ' + (i + 1) + ': ' + (wtype ? t(wtype.labelKey) : block.type));
      var handle = el('div', { class: 'wp-builder-block-handle', 'aria-hidden': 'true' },
        el('span', { class: 'wp-builder-handle-dots', 'aria-hidden': 'true' }, '\u00B7\u00B7\u00B7')
      );
      // selection click
      (function (bid) {
        node.addEventListener('click', function (e) {
          if (e.target.closest && e.target.closest('[contenteditable="true"]')) return;
          selectBlock(bid);
        });
        node.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectBlock(bid); }
          if (e.key === 'Delete') { askConfirm(t('builder_delete'), t('builder_delete_confirm'), t('btn_delete'), function () { deleteBlock(bid); }); }
        });
      })(block.id);
      node.appendChild(handle);
      frag.appendChild(node);
    }
    canvas.appendChild(frag);
  }

  function renderOutline() {
    var box = refs.outline;
    if (!box) return;
    clearChildren(box);
    if (builderState.widgets.length === 0) {
      box.appendChild(el('div', { class: 'wp-builder-outline-empty' }, t('builder_canvas_empty')));
      return;
    }
    var frag = document.createDocumentFragment();
    for (var i = 0; i < builderState.widgets.length; i++) {
      var block = builderState.widgets[i];
      var wtype = widgetTypeById(block.type);
      var label = wtype ? t(wtype.labelKey) : block.type;
      var item = el('div', { class: 'wp-builder-outline-item' + (builderState.selectedId === block.id ? ' is-selected' : '') },
        el('span', { class: 'wp-builder-outline-handle' }, '\u22EF\u22EF\u22EF'),
        el('span', { class: 'wp-builder-outline-label', text: label }),
        el('div', { class: 'wp-builder-outline-actions' },
          el('button', { type: 'button', class: 'wp-btn wp-btn-sm wp-btn-ghost', 'aria-label': 'Move up', onclick: (function (idx) { return function () { moveBlock(idx, idx - 1); }; })(i) },
            svgIcon('arrowUp', 'wp-svg wp-svg-xs')
          ),
          el('button', { type: 'button', class: 'wp-btn wp-btn-sm wp-btn-ghost', 'aria-label': 'Move down', onclick: (function (idx) { return function () { moveBlock(idx, idx + 1); }; })(i) },
            svgIcon('arrowDown', 'wp-svg wp-svg-xs')
          ),
          el('button', { type: 'button', class: 'wp-btn wp-btn-sm wp-btn-ghost wp-btn-danger', 'aria-label': t('builder_delete'), onclick: (function (bid) { return function () { askConfirm(t('builder_delete'), t('builder_delete_confirm'), t('btn_delete'), function () { deleteBlock(bid); }); }; })(block.id) },
            svgIcon('trash', 'wp-svg wp-svg-xs')
          )
        )
      );
      (function (bid) {
        item.addEventListener('click', function (e) {
          if (e.target.tagName === 'BUTTON') return;
          selectBlock(bid);
        });
      })(block.id);
      frag.appendChild(item);
    }
    box.appendChild(frag);
  }

  function renderSettings() {
    var box = refs.settings;
    if (!box) return;
    clearChildren(box);
    var block = getSelectedBlock();
    box.appendChild(el('h3', { text: t('builder_block_settings') }));
    if (!block) {
      box.appendChild(el('p', { class: 'wp-muted', text: t('builder_no_selection') }));
      return;
    }
    var wtype = widgetTypeById(block.type);
    var typeName = wtype ? t(wtype.labelKey) : block.type;
    box.appendChild(el('span', { class: 'wp-muted', text: typeName }));
    if (!wtype || !wtype.settings || !wtype.settings.length) {
      box.appendChild(el('p', { class: 'wp-muted', text: 'No editable properties.' }));
      return;
    }
    var form = el('form', { class: 'wp-stack' });
    for (var s = 0; s < wtype.settings.length; s++) {
      var field = wtype.settings[s];
      var val = block.props[field.key] !== undefined ? block.props[field.key] : '';
      var labelEl = el('label', { class: 'wp-field' });
      labelEl.appendChild(el('span', { text: t(field.labelKey || field.key) }));
      var input = null;
      if (field.type === 'textarea') {
        input = el('textarea', { rows: 2, text: val });
        input.addEventListener('change', makePropsUpdater(block.id, field.key));
        input.addEventListener('blur', makePropsUpdater(block.id, field.key));
      } else if (field.type === 'select') {
        input = el('select');
        for (var o = 0; o < field.options.length; o++) {
          var opt = field.options[o];
          input.appendChild(el('option', { value: opt, text: t(opt === 'left' ? 'align_left' : opt === 'center' ? 'align_center' : opt === 'right' ? 'align_right' : opt)), selected: opt === String(val) });
        }
        input.addEventListener('change', makePropsUpdater(block.id, field.key));
      } else {
        input = el('input', { type: 'text', value: val });
        input.addEventListener('change', makePropsUpdater(block.id, field.key));
        input.addEventListener('blur', makePropsUpdater(block.id, field.key));
      }
      labelEl.appendChild(input);
      form.appendChild(labelEl);
    }
    box.appendChild(form);
  }

  function makePropsUpdater(blockId, key) {
    return function (e) {
      var val = e.target.value;
      // coalesce across listeners: apply immediately on blur/change
      var idx = indexOfBlock(blockId);
      if (idx === -1) return;
      var patch = {}; patch[key] = val;
      updateSelectedProps(patch);
    };
  }

  // ---- Persistence (server) ----
  function saveToServer(opts) {
    opts = opts || {};
    var btn = refs.saveBtn;
    var isPublish = opts.publish === true;
    var actionBtn = isPublish ? refs.publishBtn : btn;
    if (actionBtn) setBtnBusy(actionBtn, true);
    api('/api/v1/builder', {
      method: 'POST',
      body: {
        version: builderState.version,
        page: builderState.page,
        layout: builderState.widgets,
      },
    }).then(function (data) {
      if (actionBtn) setBtnBusy(actionBtn, false);
      setDirty(false);
      showToast(isPublish ? t('builder_published') : t('builder_saved'), 'ok');
      if (opts.onSuccess) opts.onSuccess();
    }).catch(function (err) {
      if (actionBtn) setBtnBusy(actionBtn, false);
      showToast(isPublish ? t('builder_publish_failed') : t('builder_save_failed'), 'error');
    });
  }

  function startServerAutosave() {
    if (builderState.serverTimer) clearInterval(builderState.serverTimer);
    builderState.serverTimer = setInterval(function () {
      if (!builderState.dirty) return;
      saveToServer({ publish: false });
    }, AUTOSAVE_SERVER_MS);
  }

  // ---- Load / restore ----
  function loadLayout() {
    var layout = null;
    try {
      var raw = localStorage.getItem(BUILDER_STORAGE_KEY);
      if (raw) layout = JSON.parse(raw);
    } catch { layout = null; }
    if (layout && Array.isArray(layout.widgets)) {
      builderState.version = layout.version || BUILDER_VERSION;
      builderState.page = layout.page || 'home';
      builderState.widgets = layout.widgets.map(function (w) { return { id: w.id || newBlockId(), type: w.type || 'richtext', props: w.props || {} }; });
      builderState.selectedId = builderState.widgets.length ? builderState.widgets[0].id : null;
      return true;
    }
    return false;
  }

  function fetchServerLayout() {
    api('/api/v1/builder').then(function (data) {
      var b = data && data.builder ? data.builder : {};
      var layout = b.layout || null;
      if (layout && Array.isArray(layout.widgets)) {
        // Only take server layout if localStorage is empty (server wins on first load).
        var hasLocal = false;
        try { hasLocal = localStorage.getItem(BUILDER_STORAGE_KEY) !== null; } catch { hasLocal = false; }
        if (!hasLocal) {
          builderState.version = layout.version || BUILDER_VERSION;
          builderState.page = layout.page || 'home';
          builderState.widgets = layout.widgets.map(function (w) { return { id: w.id || newBlockId(), type: w.type || 'richtext', props: w.props || {} }; });
          builderState.selectedId = builderState.widgets.length ? builderState.widgets[0].id : null;
        }
      }
      renderAll();
    }).catch(function () {
      // Server unavailable — fall back to localStorage/default already loaded.
      renderAll();
    });
  }

  // ---- UI construction ----
  function clearChildren(node) {
    if (!node) return;
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function buildUI() {
    var root = document.getElementById('wpBuilderRoot');
    if (!root) return;
    clearChildren(root);

    var shell = el('div', { class: 'wp-builder' });

    // Header
    var header = el('div', { class: 'wp-builder-header wp-card wp-stack' });
    var headTop = el('div', { class: 'wp-row' });
    var headLeft = el('div', { class: 'wp-toolbar' });
    headLeft.appendChild(el('h2', { text: t('builder_title') }));
    headLeft.appendChild(el('span', { class: 'wp-muted', text: t('builder_desc') }));
    headTop.appendChild(headLeft);

    var headRight = el('div', { class: 'wp-toolbar' });
    // Preview seg
    var previewSeg = el('div', { class: 'wp-seg', role: 'group', 'aria-label': 'Preview size' });
    ['desktop', 'tablet', 'mobile'].forEach(function (size) {
      var btn = el('button', { type: 'button', class: 'wp-seg-btn' + (builderState.previewSize === size ? ' is-active' : ''), 'data-bw-preview': size, text: t(size === 'desktop' ? 'builder_preview_desktop' : size === 'tablet' ? 'builder_preview_tablet' : 'builder_preview_mobile') });
      btn.addEventListener('click', function (sz) { return function () { setPreviewSize(sz); }; }(size));
      previewSeg.appendChild(btn);
    });
    headRight.appendChild(previewSeg);

    // Undo/redo
    refs.undoBtn = el('button', { type: 'button', class: 'wp-btn wp-btn-sm', 'data-bw-undo': '1', disabled: true, title: t('builder_undo') }, svgIcon('undo', 'wp-svg wp-svg-sm'), el('span', { text: t('builder_undo') }));
    refs.undoBtn.addEventListener('click', undo);
    refs.redoBtn = el('button', { type: 'button', class: 'wp-btn wp-btn-sm', 'data-bw-redo': '1', disabled: true, title: t('builder_redo') }, svgIcon('redo', 'wp-svg wp-svg-sm'), el('span', { text: t('builder_redo') }));
    refs.redoBtn.addEventListener('click', redo);
    headRight.appendChild(refs.undoBtn);
    headRight.appendChild(refs.redoBtn);

    // Save / Publish
    refs.saveBtn = el('button', { type: 'button', class: 'wp-btn wp-btn-primary', 'data-bw-save': '1', text: t('builder_save') });
    refs.saveBtn.addEventListener('click', function () { saveToServer({ publish: false }); });
    refs.publishBtn = el('button', { type: 'button', class: 'wp-btn', 'data-bw-publish': '1', text: t('builder_publish') });
    refs.publishBtn.addEventListener('click', function () { saveToServer({ publish: true }); });
    headRight.appendChild(refs.saveBtn);
    headRight.appendChild(refs.publishBtn);

    headTop.appendChild(headRight);
    header.appendChild(headTop);
    shell.appendChild(header);

    // Body: palette | canvas | sidebar
    var body = el('div', { class: 'wp-builder-body' });

    // Palette
    var palette = el('aside', { class: 'wp-builder-palette wp-card wp-stack' });
    palette.appendChild(el('h3', { text: t('builder_widgets') }));
    var paletteList = el('div', { class: 'wp-builder-palette-list' });
    for (var w = 0; w < WIDGET_TYPES.length; w++) {
      var wt = WIDGET_TYPES[w];
      var item = el('button', { type: 'button', class: 'wp-builder-palette-item wp-btn wp-btn-ghost wp-btn-block', 'data-bw-add': wt.id, title: t(wt.labelKey) },
        el('span', { class: 'wp-builder-palette-item-label', text: t(wt.labelKey) }),
        el('span', { class: 'wp-builder-palette-item-add', text: '+' })
      );
      item.addEventListener('click', (function (tid) { return function () { addWidget(tid); }; })(wt.id));
      paletteList.appendChild(item);
    }
    palette.appendChild(paletteList);
    body.appendChild(palette);

    // Canvas
    var canvasWrap = el('section', { class: 'wp-builder-canvas-wrap wp-card' });
    var canvasToolbar = el('div', { class: 'wp-builder-canvas-toolbar wp-toolbar' });
    canvasToolbar.appendChild(el('span', { class: 'wp-muted', text: 'Canvas' }));
    canvasWrap.appendChild(canvasToolbar);
    refs.canvas = el('div', { class: 'wp-builder-canvas', id: 'wpBuilderCanvas' });
    canvasWrap.appendChild(refs.canvas);
    body.appendChild(canvasWrap);

    // Sidebar: outline + settings
    var sidebar = el('aside', { class: 'wp-builder-sidebar wp-stack' });
    // Outline
    var outlineCard = el('div', { class: 'wp-card wp-stack' });
    outlineCard.appendChild(el('h3', { text: t('builder_outline') }));
    refs.outline = el('div', { class: 'wp-builder-outline', id: 'wpBuilderOutline' });
    outlineCard.appendChild(refs.outline);
    sidebar.appendChild(outlineCard);
    // Settings
    var settingsCard = el('div', { class: 'wp-card wp-stack' });
    refs.settings = el('div', { class: 'wp-builder-settings', id: 'wpBuilderSettings' });
    settingsCard.appendChild(refs.settings);
    sidebar.appendChild(settingsCard);
    body.appendChild(sidebar);

    shell.appendChild(body);
    root.appendChild(shell);

    refs.isBuilt = true;
  }

  function setPreviewSize(size) {
    builderState.previewSize = size;
    document.querySelectorAll('[data-bw-preview]').forEach(function (b) {
      b.classList.toggle('is-active', b.dataset.bwPreview === size);
    });
    if (refs.canvas) refs.canvas.setAttribute('data-bw-preview', size);
  }

  function mountKeyboard() {
    document.addEventListener('keydown', function (e) {
      if (!(e.ctrlKey || e.metaKey)) return;
      var active = document.activeElement;
      if (active && (active.isContentEditable || active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT')) return;
      if (e.key === 'z' || e.key === 'Z') { e.preventDefault(); undo(); return; }
      if (e.key === 'y' || e.key === 'Y') { e.preventDefault(); redo(); return; }
    });
  }

  // ---- Public entry ----
  window.initBuilder = function () {
    if (builderState.isMounted) return;
    buildUI();
    mountKeyboard();
    var restored = loadLayout();
    renderAll();
    if (!restored) fetchServerLayout();
    startServerAutosave();
    builderState.isMounted = true;
    showToast(t('builder_title') + ' loaded.', 'ok', { dismissMs: 1500 });
  };

})();
