// ---- 2. Chapters & Notes CMS (Rich Toolbar + Side-by-Side Sandboxed Preview) ----
function activeCmsTextarea() {
  return document.getElementById(cmsActiveLang === 'en' ? 'cmsHtmlEn' : 'cmsHtml');
}

function buildPreviewSrcdoc(html) {
  const safeBody = String(html || '').trim() || '<p style="color:#64748b">Start writing HTML notes on the left to preview them here.</p>';
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    body{margin:0;padding:18px 20px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:14.5px;line-height:1.65;color:#0f172a;background:#fff}
    h1,h2,h3{line-height:1.3;margin:1.1em 0 .45em;color:#0f172a}
    h2{font-size:19px;border-bottom:1px solid #e2e8f0;padding-bottom:6px}
    h3{font-size:16px}
    p{margin:.55em 0}
    ul,ol{padding-left:22px;margin:.5em 0}
    table{width:100%;border-collapse:collapse;margin:.8em 0;font-size:13.5px}
    th,td{border:1px solid #cbd5e1;padding:7px 10px;text-align:left}
    th{background:#f1f5f9;font-weight:600}
    code,.formula-box{font-family:ui-monospace,Consolas,monospace;background:#f1f5f9;padding:2px 6px;border-radius:4px;font-size:13px}
    .formula-box{display:block;padding:10px 14px;margin:.7em 0;border:1px solid #cbd5e1;border-radius:6px;background:#f8fafc}
    .callout-box{padding:10px 14px;margin:.7em 0;border:1px solid #bfdbfe;background:#eff6ff;border-radius:6px}
    img{max-width:100%;height:auto;border-radius:6px;margin:.5em 0}
    a{color:#2271b1}
  </style></head><body>${safeBody}</body></html>`;
}

// Allowlist HTML sanitizer for safe KaTeX DOM rendering (strips scripts, handlers, iframes, unsafe URLs)
function sanitizeHtmlToFragment(rawHtml) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(String(rawHtml || ''), 'text/html');
  const ALLOWED_TAGS = new Set([
    'H1', 'H2', 'H3', 'H4', 'P', 'BR', 'HR', 'STRONG', 'B', 'EM', 'I', 'U', 'SUB', 'SUP',
    'UL', 'OL', 'LI', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD', 'DIV', 'SPAN', 'CODE',
    'PRE', 'BLOCKQUOTE', 'FIGURE', 'FIGCAPTION', 'IMG', 'A',
  ]);
  const ALLOWED_ATTRS = new Set(['class', 'href', 'src', 'alt', 'title', 'loading', 'colspan', 'rowspan', 'target', 'rel']);

  function cleanNode(srcNode) {
    if (srcNode.nodeType === Node.TEXT_NODE) return document.createTextNode(srcNode.textContent || '');
    if (srcNode.nodeType !== Node.ELEMENT_NODE) return null;
    const tag = srcNode.tagName.toUpperCase();
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'IFRAME' || tag === 'OBJECT' || tag === 'EMBED') return null;

    const target = ALLOWED_TAGS.has(tag) ? document.createElement(tag.toLowerCase()) : document.createDocumentFragment();
    if (target.nodeType === Node.ELEMENT_NODE) {
      for (const attr of Array.from(srcNode.attributes)) {
        const name = attr.name.toLowerCase();
        if (!ALLOWED_ATTRS.has(name) || name.startsWith('on')) continue;
        const val = attr.value.trim();
        if ((name === 'href' || name === 'src') && !/^(https?:\/\/|\/uploads\/)/i.test(val)) continue;
        target.setAttribute(name, val);
      }
      if (tag === 'A') {
        target.setAttribute('rel', 'noopener noreferrer');
        target.setAttribute('target', '_blank');
      }
    }
    for (const child of Array.from(srcNode.childNodes)) {
      const cleaned = cleanNode(child);
      if (cleaned) target.appendChild(cleaned);
    }
    return target;
  }

  const frag = document.createDocumentFragment();
  for (const child of Array.from(doc.body.childNodes)) {
    const cleaned = cleanNode(child);
    if (cleaned) frag.appendChild(cleaned);
  }
  return frag;
}

function renderKatexPreview(html) {
  const box = document.getElementById('cmsKatexPreview');
  if (!box) return;
  clear(box);
  const trimmed = String(html || '').trim();
  if (!trimmed) {
    box.appendChild(el('p', { class: 'wp-muted', text: 'Start writing HTML or LaTeX ($...$, $$...$$) on the left to preview rendered math here.' }));
    return;
  }
  box.appendChild(sanitizeHtmlToFragment(trimmed));
  if (typeof window.renderMathInElement === 'function') {
    try {
      window.renderMathInElement(box, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false },
          { left: '\\(', right: '\\)', display: false },
          { left: '\\[', right: '\\]', display: true },
        ],
        throwOnError: false,
        trust: false,
      });
    } catch { /* ignore malformed draft LaTeX */ }
  }
}

function updateCmsPreview(immediate = false) {
  const ta = activeCmsTextarea();
  const wc = document.getElementById('cmsWordCount');
  if (wc && ta) wc.textContent = `${ta.value.length.toLocaleString()} chars`;
  const run = () => {
    const katexBox = document.getElementById('cmsKatexPreview');
    const frame = document.getElementById('cmsPreviewFrame');
    if (!ta) return;
    if (cmsPreviewMode === 'sandbox') {
      if (katexBox) katexBox.hidden = true;
      if (frame) { frame.hidden = false; frame.setAttribute('srcdoc', buildPreviewSrcdoc(ta.value)); }
    } else {
      if (frame) frame.hidden = true;
      if (katexBox) katexBox.hidden = false;
      renderKatexPreview(ta.value);
    }
  };
  if (immediate) { clearTimeout(previewTimer); run(); return; }
  clearTimeout(previewTimer);
  previewTimer = setTimeout(run, 180);
}

function insertIntoEditor(before, after = '', placeholder = '') {
  const ta = activeCmsTextarea();
  if (!ta) return;
  const start = ta.selectionStart ?? ta.value.length;
  const end = ta.selectionEnd ?? ta.value.length;
  const selected = ta.value.slice(start, end) || placeholder;
  const inserted = `${before}${selected}${after}`;
  ta.value = ta.value.slice(0, start) + inserted + ta.value.slice(end);
  ta.focus();
  ta.setSelectionRange(start + before.length, start + before.length + selected.length);
  updateCmsPreview(true);
}

function handleRteAction(action) {
  if (action === 'bold') insertIntoEditor('<strong>', '</strong>', 'bold text');
  else if (action === 'italic') insertIntoEditor('<em>', '</em>', 'italic text');
  else if (action === 'h2') insertIntoEditor('\n<h2>', '</h2>\n', 'Section Heading');
  else if (action === 'h3') insertIntoEditor('\n<h3>', '</h3>\n', 'Subheading');
  else if (action === 'formula') insertIntoEditor('\n<div class="formula-box">', '</div>\n', 'F = (1 / 4πε₀) · (q₁q₂ / r²)');
  else if (action === 'callout') insertIntoEditor('\n<div class="callout-box"><strong>Key Point:</strong> ', '</div>\n', 'Important concept to remember for Board & NEET/JEE.');
  else if (action === 'ul') insertIntoEditor('\n<ul>\n  <li>', '</li>\n  <li>Second point</li>\n</ul>\n', 'First point');
  else if (action === 'table') insertIntoEditor('\n<table>\n  <thead><tr><th>Quantity</th><th>SI Unit</th><th>Dimension</th></tr></thead>\n  <tbody>\n    <tr><td>', '</td><td>N/C</td><td>[MLT⁻³A⁻¹]</td></tr>\n  </tbody>\n</table>\n', 'Electric Field');
  else if (action === 'link') insertIntoEditor('<a href="https://example.com" target="_blank" rel="noopener noreferrer">', '</a>', 'Reference link');
  else if (action === 'image') openImageInsertModal();
}

async function openImageInsertModal() {
  document.getElementById('wpImgUrl').value = '';
  document.getElementById('wpImgAlt').value = '';
  const lib = document.getElementById('wpImgLibrary');
  clear(lib);
  lib.appendChild(el('p', { class: 'wp-muted', text: 'Loading uploaded media...' }));
  openModal('wpImageModal');
  try {
    const data = await api('/api/admin/media/list');
    clear(lib);
    const imgs = (data.files || []).filter((f) => /\.(png|jpe?g|webp)$/i.test(f.name));
    if (!imgs.length) {
      lib.appendChild(el('p', { class: 'wp-muted', text: 'No uploaded images yet. Upload diagrams in Media & Ebooks.' }));
      return;
    }
    for (const f of imgs) {
      lib.appendChild(el('button', {
        type: 'button',
        class: 'wp-img-choice',
        onclick: () => {
          document.getElementById('wpImgUrl').value = f.url;
          if (!document.getElementById('wpImgAlt').value) {
            document.getElementById('wpImgAlt').value = f.name.replace(/\.[^.]+$/, '').replace(/_/g, ' ');
          }
        },
      },
        el('img', { src: f.url, alt: f.name, loading: 'lazy' }),
        el('span', { text: f.name.slice(0, 18) })
      ));
    }
  } catch {
    clear(lib);
    lib.appendChild(el('p', { class: 'wp-muted', text: 'Could not load media library.' }));
  }
}

async function loadChapterCms() {
  const cls = document.getElementById('cmsClass').value;
  const subj = document.getElementById('cmsSubject').value;
  const chId = Number(document.getElementById('cmsChapterSelect').value || document.getElementById('cmsChapterId').value || 1);
  document.getElementById('cmsChapterId').value = String(chId);
  const meta = document.getElementById('cmsChapterMeta');
  if (meta) meta.textContent = 'Loading chapter...';

  try {
    const data = await api(`/api/admin/content/chapter-full?class=${encodeURIComponent(cls)}&subject=${encodeURIComponent(subj)}&chapterId=${chId}`);
    cmsChapterObj = data.chapter || {};
    document.getElementById('cmsTitleEn').value = cmsChapterObj.titleEnglish || '';
    document.getElementById('cmsTitleHi').value = cmsChapterObj.titleHindi || '';
    document.getElementById('cmsOverview').value = cmsChapterObj.overview || '';
    document.getElementById('cmsHtml').value = cmsChapterObj.fullNotesHtml || '';
    document.getElementById('cmsHtmlEn').value = cmsChapterObj.fullNotesHtmlEn || '';
    document.getElementById('cmsStatus').value = cmsChapterObj.publishStatus === 'draft' ? 'draft' : 'published';
    if (meta) meta.textContent = `${data.file} · ${(cmsChapterObj.mcqs || []).length} MCQs`;
    updateCmsPreview(true);

    const taxKey = baseSubjectKey(subj);
    const tax = await api(`/api/admin/content/taxonomy?subject=${encodeURIComponent(taxKey)}`);
    document.getElementById('cmsTaxJson').value = JSON.stringify(tax.topics || {}, null, 2);
    toast(`Loaded ${data.file}`, 'ok');
  } catch (err) {
    if (meta) meta.textContent = '';
    toast(err.message, 'error');
  }
}

function bindCmsEvents() {
  // Chapters & Notes cascading selectors + Rich Editor
  document.getElementById('cmsClass')?.addEventListener('change', () => syncSubjectAndChapters('cms', loadChapterCms));
  document.getElementById('cmsSubject')?.addEventListener('change', () => { updateChaptersForSubject('cms'); loadChapterCms(); });
  document.getElementById('cmsChapterSearch')?.addEventListener('input', (e) => {
    renderChapterOptions(document.getElementById('cmsChapterSelect'), cmsChaptersList, e.target.value, document.getElementById('cmsChapterSelect').value);
  });
  document.getElementById('cmsChapterSelect')?.addEventListener('change', (e) => {
    document.getElementById('cmsChapterId').value = e.target.value;
    loadChapterCms();
  });
  document.getElementById('cmsLoadBtn')?.addEventListener('click', loadChapterCms);
  document.getElementById('cmsPreviewBtn')?.addEventListener('click', () => updateCmsPreview(true));
  document.getElementById('cmsHtml')?.addEventListener('input', () => updateCmsPreview(false));
  document.getElementById('cmsHtmlEn')?.addEventListener('input', () => updateCmsPreview(false));

  document.querySelectorAll('[data-cms-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      cmsActiveLang = btn.dataset.cmsLang;
      document.querySelectorAll('[data-cms-lang]').forEach((b) => {
        const active = b.dataset.cmsLang === cmsActiveLang;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      document.getElementById('cmsHtml').hidden = cmsActiveLang !== 'hi';
      document.getElementById('cmsHtmlEn').hidden = cmsActiveLang !== 'en';
      updateCmsPreview(true);
    });
  });

  document.querySelectorAll('[data-cms-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.cmsView;
      document.querySelectorAll('[data-cms-view]').forEach((b) => b.classList.toggle('is-active', b.dataset.cmsView === mode));
      const split = document.getElementById('cmsEditorSplit');
      split.classList.remove('is-edit', 'is-split', 'is-preview');
      split.classList.add(`is-${mode}`);
    });
  });

  document.querySelectorAll('[data-rte]').forEach((btn) => {
    btn.addEventListener('click', () => handleRteAction(btn.dataset.rte));
  });

  document.getElementById('wpImageForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const url = document.getElementById('wpImgUrl').value.trim();
    const alt = document.getElementById('wpImgAlt').value.trim();
    if (!url || !/^(https?:\/\/|\/uploads\/)/i.test(url)) {
      toast('Enter a valid https:// or /uploads/ image URL.', 'error');
      return;
    }
    const safeUrl = url.replace(/"/g, '&quot;');
    const safeAlt = alt.replace(/"/g, '&quot;');
    closeModal('wpImageModal');
    insertIntoEditor(`\n<figure><img src="${safeUrl}" alt="${safeAlt}" loading="lazy" /><figcaption>`, '</figcaption></figure>\n', alt || 'Diagram');
  });

  document.getElementById('cmsSaveForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api('/api/admin/content/chapter-notes', {
        method: 'POST',
        body: {
          class: document.getElementById('cmsClass').value,
          subject: document.getElementById('cmsSubject').value,
          chapterId: Number(document.getElementById('cmsChapterSelect').value || document.getElementById('cmsChapterId').value || 1),
          titleEnglish: document.getElementById('cmsTitleEn').value,
          titleHindi: document.getElementById('cmsTitleHi').value,
          overview: document.getElementById('cmsOverview').value,
          fullNotesHtml: document.getElementById('cmsHtml').value,
          fullNotesHtmlEn: document.getElementById('cmsHtmlEn').value,
          status: document.getElementById('cmsStatus').value,
        },
      });
      toast('Chapter notes saved.', 'ok');
    } catch (err) { toast(err.message, 'error'); }
  });

  document.getElementById('cmsFormatTaxBtn')?.addEventListener('click', () => {
    try {
      const parsed = JSON.parse(document.getElementById('cmsTaxJson').value || '{}');
      document.getElementById('cmsTaxJson').value = JSON.stringify(parsed, null, 2);
      toast('Taxonomy JSON is valid and formatted.', 'ok');
    } catch (err) { toast(`Invalid JSON: ${err.message}`, 'error'); }
  });
  document.getElementById('cmsSaveTaxBtn')?.addEventListener('click', async () => {
    try {
      const topics = JSON.parse(document.getElementById('cmsTaxJson').value || '{}');
      await api('/api/admin/content/taxonomy', { method: 'POST', body: { subject: baseSubjectKey(document.getElementById('cmsSubject').value), topics } });
      toast('Taxonomy saved.', 'ok');
    } catch (err) { toast(err.message, 'error'); }
  });
}
