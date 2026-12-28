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

  // ---- Widget type registry (real widget renderers — sub-phase 5.2) ----
  // Each type: id, labelKey, defaultProps, settings (field descriptors), render(props) -> HTMLElement.
  var WIDGET_TYPES = [
    {
      id: 'heading',
      labelKey: 'widget_heading',
      defaultProps: { text: 'New Heading', level: '2', align: 'center' },
      settings: [
        { key: 'text', labelKey: 'prop_text', type: 'text' },
        { key: 'level', labelKey: 'prop_level', type: 'select', options: ['1', '2', '3', '4'] },
        { key: 'align', labelKey: 'prop_align', type: 'select', options: ['left', 'center', 'right'] },
      ],
      render: function (props) {
        var lvl = String(props.level || '2'); if (!/^[1-4]$/.test(lvl)) lvl = '2';
        var align = props.align === 'left' || props.align === 'right' ? props.align : 'center';
        var el = document.createElement('h' + lvl);
        el.className = 'wp-widget-heading wp-widget';
        el.style.textAlign = align;
        el.textContent = String(props.text || '');
        el.setAttribute('data-widget-type', 'heading');
        el.setAttribute('data-bw-prop', 'text');
        el.setAttribute('contenteditable', 'true');
        el.setAttribute('aria-label', t('builder_block_settings') + ' — heading');
        return el;
      },
    },
    {
      id: 'richtext',
      labelKey: 'widget_richtext',
      defaultProps: { html: '<p>Write something here...</p>' },
      settings: [{ key: 'html', labelKey: 'prop_body', type: 'textarea' }],
      render: function (props) {
        var wrap = document.createElement('div');
        wrap.className = 'wp-widget-richtext wp-widget wp-card';
        wrap.style.padding = '12px 16px';
        var root = document.createElement('div');
        try { root.appendChild(sanitizeHtmlToFragment(String(props.html || ''))); } catch { root.textContent = String(props.html || ''); }
        wrap.appendChild(root);
        wrap.setAttribute('data-widget-type', 'richtext');
        wrap.setAttribute('data-bw-prop', 'html');
        wrap.setAttribute('contenteditable', 'true');
        wrap.setAttribute('aria-label', t('builder_block_settings') + ' — rich text');
        return wrap;
      },
    },
    {
      id: 'image',
      labelKey: 'widget_image',
      defaultProps: { src: '', alt: 'Image', width: 'auto', caption: '' },
      settings: [
        { key: 'src', labelKey: 'prop_url', type: 'text' },
        { key: 'alt', labelKey: 'prop_alt', type: 'text' },
        { key: 'width', labelKey: 'prop_width', type: 'select', options: ['auto', '50%', '100%'] },
        { key: 'loading', labelKey: 'prop_loading', type: 'select', options: [
          { value: 'lazy', labelKey: 'loading_lazy' },
          { value: 'eager', labelKey: 'loading_eager' },
        ]},
        { key: 'caption', labelKey: 'prop_caption', type: 'text' },
      ],
      render: function (props) {
        var wrap = document.createElement('div');
        wrap.className = 'wp-widget-image wp-widget';
        wrap.style.textAlign = 'center';
        var img = document.createElement('img');
        img.alt = String(props.alt || 'Image');
        img.style.maxWidth = String(props.width === 'auto' ? '160px' : props.width);
        img.style.height = 'auto';
        img.style.border = '1px solid var(--wp-border)';
        img.style.borderRadius = 'var(--wp-radius-sm)';
        img.style.display = 'inline-block';
        img.loading = props.loading === 'lazy' ? 'lazy' : '';
        if (String(props.src || '').trim()) {
          img.src = String(props.src || '');
          wrap.appendChild(img);
        } else {
          img.style.display = 'none';
          var ph = document.createElement('div');
          ph.className = 'wp-builder-stub-placeholder';
          ph.textContent = t('widget_image');
          ph.style.padding = '24px 16px';
          ph.style.color = 'var(--wp-muted)';
          ph.style.border = '2px dashed var(--wp-border)';
          ph.style.borderRadius = 'var(--wp-radius-sm)';
          ph.style.display = 'inline-block';
          wrap.appendChild(ph);
        }
        if (String(props.caption || '').trim()) {
          var cap = document.createElement('div');
          cap.className = 'wp-widget-image-caption';
          cap.textContent = String(props.caption);
          cap.style.fontSize = '12.5px';
          cap.style.color = 'var(--wp-text-secondary)';
          cap.style.marginTop = '6px';
          wrap.appendChild(cap);
        }
        wrap.setAttribute('data-widget-type', 'image');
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
        btn.className = 'wp-widget-button wp-widget wp-btn' +
          (props.variant === 'primary' ? ' wp-btn-primary' : props.variant === 'outline' ? ' wp-btn-outline' : ' wp-btn-ghost');
        btn.textContent = String(props.text || 'Button');
        btn.onclick = function (e) { e.preventDefault(); };
        btn.setAttribute('data-widget-type', 'button');
        btn.setAttribute('data-bw-prop', 'text');
        btn.setAttribute('contenteditable', 'true');
        btn.setAttribute('aria-label', t('builder_block_settings') + ' — button');
        return btn;
      },
    },
    {
      id: 'card',
      labelKey: 'widget_card',
      defaultProps: { title: 'Card title', body: 'Card body text goes here.', image: '', footer: '' },
      settings: [
        { key: 'title', labelKey: 'prop_title', type: 'text' },
        { key: 'body', labelKey: 'prop_body', type: 'textarea' },
        { key: 'image', labelKey: 'prop_url', type: 'text' },
        { key: 'footer', labelKey: 'prop_footer', type: 'text' },
      ],
      render: function (props) {
        var el = document.createElement('div');
        el.className = 'wp-widget-card wp-widget wp-card';
        var html = '';
        if (String(props.image || '').trim()) {
          html += '<img src="' + escapeHtml(String(props.image)) + '" alt="" style="width:100%;height:120px;object-fit:cover;border-bottom:1px solid var(--wp-border);border-radius:var(--wp-radius-sm) var(--wp-radius-sm) 0 0;display:block;">';
        }
        html += '<div style="padding:10px 12px;">';
        if (String(props.title || '').trim()) {
          html += '<h4 style="margin:0 0 6px;font-size:15px;color:var(--wp-text);">' + escapeHtml(String(props.title)) + '</h4>';
        }
        if (String(props.body || '').trim()) {
          html += '<p style="margin:0 0 8px;color:var(--wp-text-secondary);font-size:13.5px;">' + escapeHtml(String(props.body)) + '</p>';
        }
        if (String(props.footer || '').trim()) {
          html += '<div style="margin:0;font-size:12px;color:var(--wp-muted);">' + escapeHtml(String(props.footer)) + '</div>';
        }
        html += '</div>';
        el.innerHTML = html;
        el.setAttribute('data-widget-type', 'card');
        el.setAttribute('aria-label', t('builder_block_settings') + ' — card');
        return el;
      },
    },
    {
      id: 'iconlist',
      labelKey: 'widget_iconlist',
      defaultProps: { items: '\ud83d\udcda Item one\n\ud83d\udcdd Item two\n\ud83d\udcdd Item three' },
      settings: [{ key: 'items', labelKey: 'prop_items', type: 'textarea' }],
      render: function (props) {
        var lines = String(props.items || '').split(/\n/).map(function (s) { return s.trim(); }).filter(Boolean);
        var el = document.createElement('ul');
        el.className = 'wp-widget-iconlist wp-widget';
        el.style.paddingLeft = '24px';
        el.style.margin = '0';
        lines.forEach(function (line) {
          var parts = line.split(/[\s\u25aa\u2022\-]+/, 2);
          var icon = parts[0] || '\u25aa';
          var text = parts[1] || line;
          var li = document.createElement('li');
          li.style.display = 'flex';
          li.style.alignItems = 'center';
          li.style.marginBottom = '6px';
          var ico = document.createElement('span');
          ico.textContent = icon;
          ico.style.marginRight = '8px';
          ico.style.fontSize = '16px';
          li.appendChild(ico);
          li.appendChild(document.createTextNode(text));
          el.appendChild(li);
        });
        if (!lines.length) {
          var li = document.createElement('li');
          li.textContent = '(no items)';
          li.style.color = 'var(--wp-muted)';
          el.appendChild(li);
        }
        el.setAttribute('data-widget-type', 'iconlist');
        el.setAttribute('aria-label', t('builder_block_settings') + ' — icon list');
        return el;
      },
    },
    {
      id: 'notice',
      labelKey: 'widget_notice',
      defaultProps: { type: 'info', message: 'This is a notice banner.' },
      settings: [
        { key: 'type', labelKey: 'prop_kind', type: 'select', options: [
          { value: 'info', labelKey: 'notice_info' },
          { value: 'warn', labelKey: 'notice_warn' },
          { value: 'danger', labelKey: 'notice_danger' },
          { value: 'success', labelKey: 'notice_success' },
        ]},
        { key: 'message', labelKey: 'prop_message', type: 'textarea' },
      ],
      render: function (props) {
        var kind = props.type === 'warn' || props.type === 'danger' || props.type === 'success' ? props.type : 'info';
        var badgeClass = { info: 'wp-badge-neutral', warn: 'wp-badge-warn', danger: 'wp-badge-danger', success: 'wp-badge-success' }[kind];
        var kindLabel = { info: 'Info', warn: 'Warning', danger: 'Danger', success: 'Success' }[kind];
        var el = document.createElement('div');
        el.className = 'wp-widget-notice wp-widget wp-notice wp-notice--' + kind;
        el.innerHTML = '<span class="wp-badge ' + badgeClass + '">' + escapeHtml(kindLabel) + '</span><span class="wp-notice-message">' + escapeHtml(String(props.message || '')) + '</span>';
        el.setAttribute('data-widget-type', 'notice');
        el.setAttribute('aria-label', t('builder_block_settings') + ' — notice');
        return el;
      },
    },
    {
      id: 'subjectgrid',
      labelKey: 'widget_subjectgrid',
      defaultProps: { subjects: 'Physics,Chemistry,Maths,Biology', cols: '3' },
      settings: [
        { key: 'subjects', labelKey: 'prop_subject', type: 'textarea' },
        { key: 'cols', labelKey: 'prop_cols', type: 'select', options: ['1', '2', '3', '4'] },
      ],
      render: function (props) {
        var subjects = String(props.subjects || '').split(/[,;\n]/).map(function (s) { return s.trim(); }).filter(Boolean);
        var cols = String(props.cols || '3'); if (!/^[1-4]$/.test(cols)) cols = '3';
        var wrap = document.createElement('div');
        wrap.className = 'wp-widget-subjectgrid wp-widget';
        wrap.style.display = 'grid';
        wrap.style.gridTemplateColumns = 'repeat(' + cols + ', minmax(0, 1fr))';
        wrap.style.gap = '10px';
        if (!subjects.length) {
          subjects = ['Subject'];
        }
        subjects.forEach(function (subj) {
          var chip = document.createElement('div');
          chip.className = 'wp-widget-subject-chip';
          chip.style.border = '1px solid var(--wp-border)';
          chip.style.borderRadius = 'var(--wp-radius-sm)';
          chip.style.background = 'var(--wp-surface)';
          chip.style.padding = '10px 8px';
          chip.style.textAlign = 'center';
          chip.style.fontSize = '13px';
          chip.style.color = 'var(--wp-text)';
          chip.textContent = subj;
          wrap.appendChild(chip);
        });
        wrap.setAttribute('data-widget-type', 'subjectgrid');
        wrap.setAttribute('aria-label', t('builder_block_settings') + ' — subject grid');
        return wrap;
      },
    },
    {
      id: 'faq',
      labelKey: 'widget_faq',
      defaultProps: { questions: 'What is the refund policy?::You can cancel within 7 days of purchase.\nHow do I reset my password?::Use the Forgot Password link on the sign-in screen.' },
      settings: [{ key: 'questions', labelKey: 'prop_question', type: 'textarea' }],
      render: function (props) {
        var raw = String(props.questions || '');
        var pairs = raw.split(/\n/).map(function (line) {
          line = line.trim();
          if (!line) return null;
          var sep = line.indexOf('::');
          if (sep === -1) return { q: line, a: '' };
          return { q: line.slice(0, sep).trim(), a: line.slice(sep + 2).trim() };
        }).filter(Boolean);
        var wrap = document.createElement('div');
        wrap.className = 'wp-widget-faq wp-widget';
        pairs.forEach(function (pair) {
          var item = document.createElement('div');
          item.className = 'wp-widget-faq-item';
          item.style.border = '1px solid var(--wp-border)';
          item.style.borderRadius = 'var(--wp-radius-sm)';
          item.style.marginBottom = '8px';
          item.style.background = 'var(--wp-surface)';
          var q = document.createElement('div');
          q.className = 'wp-widget-faq-q';
          q.style.fontWeight = '600';
          q.style.padding = '8px 10px';
          q.style.color = 'var(--wp-text)';
          q.textContent = 'Q. ' + pair.q;
          q.style.cursor = 'pointer';
          var a = document.createElement('div');
          a.className = 'wp-widget-faq-a';
          a.style.padding = '0 10px 10px';
          a.style.color = 'var(--wp-text-secondary)';
          a.style.fontSize = '13.5px';
          a.textContent = 'A. ' + pair.a;
          a.style.display = 'none';
          q.addEventListener('click', function () {
            var shown = a.style.display === 'block';
            a.style.display = shown ? 'none' : 'block';
          });
          item.appendChild(q);
          item.appendChild(a);
          wrap.appendChild(item);
        });
        if (!pairs.length) {
          var empty = document.createElement('div');
          empty.textContent = '(no FAQ items)';
          empty.style.color = 'var(--wp-muted)';
          empty.style.padding = '10px';
          wrap.appendChild(empty);
        }
        wrap.setAttribute('data-widget-type', 'faq');
        wrap.setAttribute('aria-label', t('builder_block_settings') + ' — faq');
        return wrap;
      },
    },
    {
      id: 'cta',
      labelKey: 'widget_cta',
      defaultProps: { title: 'Get started', body: 'Join thousands of students preparing for BSEB, NEET & JEE.', buttonText: 'Enroll now', buttonUrl: '#' },
      settings: [
        { key: 'title', labelKey: 'prop_title', type: 'text' },
        { key: 'body', labelKey: 'prop_body', type: 'textarea' },
        { key: 'buttonText', labelKey: 'prop_button_text', type: 'text' },
        { key: 'buttonUrl', labelKey: 'prop_url', type: 'text' },
      ],
      render: function (props) {
        var el = document.createElement('div');
        el.className = 'wp-widget-cta wp-widget wp-card';
        el.style.textAlign = 'center';
        el.style.background = 'var(--wp-primary-soft)';
        el.style.border = '1px solid var(--wp-primary-ring)';
        el.style.borderRadius = 'var(--wp-radius-sm)';
        el.style.padding = '16px 14px';
        el.innerHTML = '<h3 style="margin:0 0 8px;font-size:17px;color:var(--wp-text);">' + escapeHtml(String(props.title || '')) + '</h3><p style="margin:0 0 12px;color:var(--wp-text-secondary);font-size:13.5px;">' + escapeHtml(String(props.body || '')) + '</p><a href="' + escapeHtml(String(props.buttonUrl || '#')) + '" class="wp-btn wp-btn-primary wp-btn-sm" style="display:inline-block;" target="_blank" rel="noopener">' + escapeHtml(String(props.buttonText || 'Action')) + '</a>';
        el.setAttribute('data-widget-type', 'cta');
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
    expectedVersion: '',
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
      function () { builderState.widgets = JSON.parse(JSON.stringify(prev.widgets)); builderState.widgets.splice(index, 0, JSON.parse(JSON.stringify(block))); selectBlock(block.id); renderAll(); },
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

  function updateBlockProps(blockId, patch) {
    var idx = indexOfBlock(blockId);
    if (idx === -1) return;
    var prev = cloneLayout();
    var props = builderState.widgets[idx].props;
    for (var k in patch) {
      if (patch.hasOwnProperty(k)) props[k] = patch[k];
    }
    var nextWidgets = JSON.parse(JSON.stringify(builderState.widgets));
    pushCommand(
      function () { builderState.widgets = prev.widgets; renderAll(); },
      function () { builderState.widgets = JSON.parse(JSON.stringify(nextWidgets)); renderAll(); },
      'Update block'
    );
    renderAll();
  }

  function updateSelectedProps(patch) {
    if (builderState.selectedId) updateBlockProps(builderState.selectedId, patch);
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
        builderState.widgets = JSON.parse(JSON.stringify(prev.widgets));
        builderState.widgets.splice(idx, 1);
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
    var nextWidgets = JSON.parse(JSON.stringify(builderState.widgets));
    pushCommand(
      function () { builderState.widgets = prev.widgets; renderAll(); },
      function () { builderState.widgets = JSON.parse(JSON.stringify(nextWidgets)); renderAll(); },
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
      node.setAttribute('data-block-id', block.id);
      node.setAttribute('data-widget-type', block.type);
      node.classList.add('wp-builder-block');
      if (builderState.selectedId === block.id) {
        node.classList.add('is-selected');
        node.classList.add('wp-block--selected');
      }
      // inline property editing: any element with data-bw-prop syncs back on blur
      node.querySelectorAll('[data-bw-prop]').forEach(function (editable) {
        (function (bid, key) {
          editable.addEventListener('blur', function () {
            var patch = {}; patch[key] = editable.textContent;
            updateBlockProps(bid, patch);
            selectBlock(bid);
          });
        })(block.id, editable.getAttribute('data-bw-prop'));
      });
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
          var optRaw = field.options[o];
          var optVal = typeof optRaw === 'string' ? optRaw : optRaw.value;
          var optKey = typeof optRaw === 'string'
            ? (optRaw === 'left' ? 'align_left' : optRaw === 'center' ? 'align_center' : optRaw === 'right' ? 'align_right' : optRaw)
            : (optRaw.labelKey || String(optVal));
          input.appendChild(el('option', { value: optVal, text: t(optKey), selected: optVal === String(val) }));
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
    var body = {
      version: builderState.version,
      page: builderState.page,
      draft: !isPublish,
      layout: {
        version: builderState.version,
        page: builderState.page,
        widgets: builderState.widgets,
      },
    };
    if (builderState.expectedVersion) {
      body.expectedVersion = builderState.expectedVersion;
    }
    api('/api/v1/builder', {
      method: 'POST',
      body: body,
    }).then(function (data) {
      if (actionBtn) setBtnBusy(actionBtn, false);
      var b = data && data.builder ? data.builder : {};
      if (b.layoutVersion !== undefined && b.layoutVersion !== null) {
        builderState.expectedVersion = String(b.layoutVersion);
      } else if (b.revisionId) {
        builderState.expectedVersion = String(b.revisionId);
      }
      setDirty(false);
      showToast(isPublish ? t('builder_published') : t('builder_saved'), 'ok');
      if (opts.onSuccess) opts.onSuccess(data);
    }).catch(function (err) {
      if (actionBtn) setBtnBusy(actionBtn, false);
      showToast((err && err.message) || (isPublish ? t('builder_publish_failed') : t('builder_save_failed')), 'error');
    });
  }

  function showRevisionsDialog() {
    api('/api/v1/builder/revisions', { method: 'GET' }).then(function (data) {
      var revisions = Array.isArray(data && data.revisions) ? data.revisions : [];
      if (revisions.length === 0) {
        showToast(t('builder_revision_none') || 'No revisions yet.', 'info');
        return;
      }
      var sel = el('select', { class: 'wp-select', 'aria-label': 'Select builder revision' });
      revisions.forEach(function (rev) {
        var label = (rev.status || 'saved') + ' · v' + (rev.layoutVersion ?? '?') + ' · ' + String(rev.savedAt || '').slice(0, 19);
        sel.appendChild(el('option', { value: String(rev.revisionId || ''), text: label }));
      });
      var wrap = el('div', { class: 'wp-stack' },
        el('p', { class: 'wp-muted', text: 'Select a revision snapshot to restore into the builder:' }),
        sel
      );
      askConfirm(t('builder_revisions') || 'Revision History', '', 'Restore', function () {
        var revId = sel.value;
        if (!revId) return;
        api('/api/v1/builder/restore', {
          method: 'POST',
          body: { revisionId: revId },
        }).then(function (res) {
          var b = res && res.builder ? res.builder : {};
          var layout = b.layout || null;
          if (layout && Array.isArray(layout.widgets)) {
            builderState.widgets = layout.widgets.map(function (w) {
              return { id: w.id || newBlockId(), type: w.type || 'richtext', props: w.props || {} };
            });
            builderState.selectedId = builderState.widgets.length ? builderState.widgets[0].id : null;
          }
          if (b.revisionId) builderState.expectedVersion = String(b.revisionId);
          setDirty(false);
          persistLocal();
          renderAll();
          showToast('Builder restored from revision.', 'ok');
        }).catch(function (err) {
          showToast((err && err.message) || t('builder_save_failed'), 'error');
        });
      });
      var modalBody = document.getElementById('wpConfirmBody');
      if (modalBody) {
        clearChildren(modalBody);
        modalBody.appendChild(wrap);
        sel.focus();
      }
    }).catch(function (err) {
      showToast((err && err.message) || 'Failed to load revisions.', 'error');
    });
  }

  function startServerAutosave() {
    if (builderState.serverTimer) clearInterval(builderState.serverTimer);
    builderState.serverTimer = setInterval(function () {
      if (!builderState.dirty) return;
      saveToServer({ publish: false });
    }, AUTOSAVE_SERVER_MS);
  }

  // ---- Sub-phase 5.5 — Templates ----
  function showTemplateSaveDialog() {
    var nameInput = el('input', { type: 'text', placeholder: t('builder_template_name') });
    var catInput = el('input', { type: 'text', placeholder: t('builder_template_category') });
    var wrap = el('div', { class: 'wp-stack' }, nameInput, catInput);
    askConfirm(t('builder_template_save'), '', t('builder_template_save'), function () {
      var name = nameInput.value.trim();
      var category = catInput.value.trim() || 'untitled';
      if (!name) { showToast('Template name required', 'error'); return; }
      var payload = {
        name: name,
        category: category,
        layout: builderState.widgets,
      };
      api('/api/v1/builder/template/save', {
        method: 'POST',
        body: payload,
      }).then(function () {
        showToast(t('builder_template_saved'), 'ok');
      }).catch(function (err) {
        showToast(err.message || t('builder_save_failed'), 'error');
      });
    });
    // Replace confirm modal body with custom inputs
    var modalBody = document.getElementById('wpConfirmBody');
    if (modalBody) {
      modalBody.innerHTML = '';
      modalBody.appendChild(wrap);
      nameInput.focus();
    }
  }

  function showTemplateApplyDialog() {
    api('/api/v1/builder/templates', { method: 'GET' }).then(function (data) {
      var templates = Array.isArray(data && data.templates) ? data.templates : [];
      if (templates.length === 0) {
        showToast(t('builder_template_no_templates'), 'info');
        return;
      }
      var sel = el('select', { class: 'wp-select', 'aria-label': 'Select template to apply' });
      templates.forEach(function (tmpl) {
        sel.appendChild(el('option', {
          value: String(tmpl.templateId || ''),
          text: String(tmpl.name || tmpl.templateId) + ' [' + String(tmpl.category || 'general') + ']',
        }));
      });
      var wrap = el('div', { class: 'wp-stack' },
        el('p', { class: 'wp-muted', text: 'Choose a template to apply to the canvas:' }),
        sel
      );
      askConfirm(t('builder_template_apply_confirm'), '', t('builder_template_apply'), function () {
        if (sel.value) applyTemplateFromServer(sel.value);
      });
      var modalBody = document.getElementById('wpConfirmBody');
      if (modalBody) {
        clearChildren(modalBody);
        modalBody.appendChild(wrap);
        sel.focus();
      }
    }).catch(function () {
      showToast(t('builder_save_failed'), 'error');
    });
  }

  function showTemplateDeleteDialog() {
    api('/api/v1/builder/templates', { method: 'GET' }).then(function (data) {
      var templates = Array.isArray(data && data.templates) ? data.templates : [];
      if (templates.length === 0) {
        showToast(t('builder_template_no_templates'), 'info');
        return;
      }
      var sel = el('select', { class: 'wp-select', 'aria-label': 'Select template to delete' });
      templates.forEach(function (tmpl) {
        sel.appendChild(el('option', {
          value: String(tmpl.templateId || ''),
          text: String(tmpl.name || tmpl.templateId) + ' [' + String(tmpl.category || 'general') + ']',
        }));
      });
      var wrap = el('div', { class: 'wp-stack' },
        el('p', { class: 'wp-muted', text: 'Choose a template to permanently delete:' }),
        sel
      );
      askConfirm('Delete template?', '', t('builder_template_delete'), function () {
        if (!sel.value) return;
        api('/api/v1/builder/template/delete', {
          method: 'POST',
          body: { templateId: sel.value },
        }).then(function () {
          showToast(t('builder_template_deleted'), 'ok');
        }).catch(function () {
          showToast(t('builder_save_failed'), 'error');
        });
      });
      var modalBody = document.getElementById('wpConfirmBody');
      if (modalBody) {
        clearChildren(modalBody);
        modalBody.appendChild(wrap);
        sel.focus();
      }
    }).catch(function () {
      showToast(t('builder_save_failed'), 'error');
    });
  }

  function applyTemplateFromServer(templateId) {
    showToast(t('builder_template_creating'), 'info');
    api('/api/v1/builder/templates', { method: 'GET' }).then(function (data) {
      var templates = Array.isArray(data && data.templates) ? data.templates : [];
      var target = null;
      for (var i = 0; i < templates.length; i++) {
        if (templates[i].templateId === templateId) { target = templates[i]; break; }
      }
      if (!target || !target.layout) { showToast('Template has no layout', 'error'); return; }
      var layout = target.layout;
      var widgets = Array.isArray(layout.widgets) ? layout.widgets : [];
      builderState.widgets = widgets.map(function (w) {
        return { id: w.id || newBlockId(), type: w.type || 'richtext', props: w.props || {} };
      });
      builderState.selectedId = builderState.widgets.length ? builderState.widgets[0].id : null;
      builderState.dirty = true;
      renderAll();
      setDirty(true);
      showToast(t('builder_template_saved'), 'ok');
    }).catch(function () {
      showToast(t('builder_save_failed'), 'error');
    });
  }

  // ---- Sub-phase 5.6 — Consistent rendering (server layout fetch) ----
  function fetchLayoutFromServer() {
    var hasLocal = false;
    try { hasLocal = localStorage.getItem(BUILDER_STORAGE_KEY) !== null; } catch { hasLocal = false; }
    if (builderState.dirty || hasLocal) {
      return;
    }
    api('/api/v1/builder').then(function (data) {
      var b = data && data.builder ? data.builder : {};
      var layout = b.layout || null;
      if (builderState.dirty) return;
      if (layout && Array.isArray(layout.widgets)) {
        builderState.version = layout.version || BUILDER_VERSION;
        builderState.page = layout.page || 'home';
        if (layout.layoutVersion !== undefined && layout.layoutVersion !== null) {
          builderState.expectedVersion = String(layout.layoutVersion);
        } else if (layout.revisionId) {
          builderState.expectedVersion = String(layout.revisionId);
        }
        builderState.widgets = layout.widgets.map(function (w) {
          return { id: w.id || newBlockId(), type: w.type || 'richtext', props: w.props || {} };
        });
        builderState.selectedId = builderState.widgets.length ? builderState.widgets[0].id : null;
        renderAll();
      }
    }).catch(function () {
      // Server unavailable — keep local canvas
    });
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
        if (layout.layoutVersion !== undefined && layout.layoutVersion !== null) {
          builderState.expectedVersion = String(layout.layoutVersion);
        } else if (layout.revisionId) {
          builderState.expectedVersion = String(layout.revisionId);
        }
        // Only take server layout if localStorage is empty and canvas is not dirty.
        var hasLocal = false;
        try { hasLocal = localStorage.getItem(BUILDER_STORAGE_KEY) !== null; } catch { hasLocal = false; }
        if (!hasLocal && !builderState.dirty) {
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

    // Save / Publish / Revisions
    refs.saveBtn = el('button', { type: 'button', class: 'wp-btn wp-btn-primary', 'data-bw-save': '1', text: 'Save Draft' });
    refs.saveBtn.addEventListener('click', function () { saveToServer({ publish: false }); });
    refs.publishBtn = el('button', { type: 'button', class: 'wp-btn', 'data-bw-publish': '1', text: t('builder_publish') });
    refs.publishBtn.addEventListener('click', function () { saveToServer({ publish: true }); });
    refs.revisionsBtn = el('button', { type: 'button', class: 'wp-btn wp-btn-ghost', 'data-bw-revisions': '1', text: t('builder_revisions') || 'Revisions' });
    refs.revisionsBtn.addEventListener('click', showRevisionsDialog);
    refs.templateSaveBtn = el('button', { type: 'button', class: 'wp-btn wp-btn-ghost', 'data-bw-template-save': '1', text: t('builder_template_save') });
    refs.templateSaveBtn.addEventListener('click', showTemplateSaveDialog);
    refs.templateApplyBtn = el('button', { type: 'button', class: 'wp-btn wp-btn-ghost', 'data-bw-template-apply': '1', text: t('builder_template_apply') });
    refs.templateApplyBtn.addEventListener('click', showTemplateApplyDialog);
    refs.templateDeleteBtn = el('button', { type: 'button', class: 'wp-btn wp-btn-ghost', 'data-bw-template-delete': '1', text: t('builder_template_delete') });
    refs.templateDeleteBtn.addEventListener('click', showTemplateDeleteDialog);
    headRight.appendChild(refs.saveBtn);
    headRight.appendChild(refs.publishBtn);
    headRight.appendChild(refs.revisionsBtn);
    headRight.appendChild(refs.templateSaveBtn);
    headRight.appendChild(refs.templateApplyBtn);
    headRight.appendChild(refs.templateDeleteBtn);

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

  // ---- Published theme consistency (Phase 6.7) ----
  // The builder canvas previews the same published theme the portal emits in
  // views/layout.php: published design tokens (site_settings.theme_tokens) as
  // --tt-* custom properties scoped to the canvas, and the published custom
  // CSS (site_settings.theme_custom_css) scoped to the canvas as well, so the
  // admin chrome is never touched. Both come from the published source only
  // (?published=1) — drafts stay in the theme panels. Fallbacks match the
  // portal: no stored tokens → bundled defaults; no published CSS → no
  // overlay. The theme publish flows call refreshBuilderPublishedTheme() so
  // the canvas stays in sync after a publish.

  var BUILDER_THEME_VARS_STYLE_ID = 'wp-builder-theme-vars';
  var BUILDER_THEME_CSS_STYLE_ID = 'wp-builder-published-theme';

  function builderTokensToVarsCss(groups) {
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
    return '#wpBuilderCanvas { ' + css + '}';
  }

  function injectBuilderThemeStyle(styleId, cssText) {
    var canvas = refs.canvas;
    if (!canvas) return;
    // Styles live on the canvas wrapper, not the canvas itself: renderCanvas()
    // clears the canvas children on every re-render. Scoping is by the
    // #wpBuilderCanvas id selector, so placement does not matter.
    var host = canvas.parentNode || canvas;
    var existing = host.querySelector('#' + styleId);
    if (existing) existing.remove();
    if (!cssText) return;
    var style = document.createElement('style');
    style.id = styleId;
    style.textContent = cssText;
    host.appendChild(style);
  }

  function applyPublishedThemeToCanvas() {
    var canvas = refs.canvas;
    if (!canvas) return;

    // Published tokens → --tt-* custom properties scoped to the canvas.
    api('/api/v1/theme/tokens?published=1').then(function (data) {
      var groups = data && data.groups ? data.groups : {};
      injectBuilderThemeStyle(BUILDER_THEME_VARS_STYLE_ID, builderTokensToVarsCss(groups));
    }).catch(function () {
      // Tokens unavailable — canvas falls back to the bundled defaults.
    });

    // Published custom CSS → scoped to the canvas (same scoper as the theme
    // CSS preview in 14-theme-css.js). Without the scoper we skip injection
    // rather than apply unscoped CSS to the whole admin.
    api('/api/v1/theme/css?published=1').then(function (data) {
      var css = data && typeof data.css === 'string' ? String(data.css).trim() : '';
      if (css === '') {
        injectBuilderThemeStyle(BUILDER_THEME_CSS_STYLE_ID, '');
        return;
      }
      if (typeof themeCssScopeForPreview !== 'function' || typeof themeCssStripComments !== 'function') return;
      var scoped = themeCssScopeForPreview(themeCssStripComments(css), '#wpBuilderCanvas');
      injectBuilderThemeStyle(BUILDER_THEME_CSS_STYLE_ID, scoped);
    }).catch(function () {
      // Custom CSS unavailable — no overlay (bundled defaults apply).
    });
  }

  // Exposed so the theme publish flows (10-theme-preview.js, 12-theme-presets.js,
  // 14-theme-css.js) can refresh the canvas after a successful publish.
  window.refreshBuilderPublishedTheme = applyPublishedThemeToCanvas;

  // ---- Public entry ----
  window.initBuilder = function () {
    if (builderState.isMounted) return;
    buildUI();
    mountKeyboard();
    var restored = loadLayout();
    renderAll();
    if (!restored) fetchServerLayout();
    startServerAutosave();
    applyPublishedThemeToCanvas();
    builderState.isMounted = true;
    showToast(t('builder_title') + ' loaded.', 'ok', { dismissMs: 1500 });
  };

})();
