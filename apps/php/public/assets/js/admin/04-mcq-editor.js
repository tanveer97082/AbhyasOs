// ---- 3. Visual MCQ Card Editor ----
function resolveMcqTier(m) {
  if (TIER_LIST.includes(String(m.tier || '').toLowerCase())) return String(m.tier).toLowerCase();
  if (m.level === 'L1') return 'foundation';
  if (m.level === 'L2') return 'board';
  if (m.level === 'L3') return 'neet';
  if (m.level === 'L4') return 'jee';
  return 'board';
}

function extractTopicsForChapter(taxTopics, chId) {
  const out = [];
  const chList = taxTopics && (taxTopics[String(chId)] || taxTopics[chId]);
  if (!Array.isArray(chList)) return out;
  for (const t of chList) {
    if (!t || !t.id) continue;
    out.push({ id: String(t.id), label: `${t.code ? t.code + ' ' : ''}${t.titleEn || t.titleHi || t.id}` });
    if (Array.isArray(t.subTopics)) {
      for (const st of t.subTopics) {
        if (st && st.id) {
          out.push({ id: String(st.id), label: `  ↳ ${st.code ? st.code + ' ' : ''}${st.titleEn || st.titleHi || st.id}` });
        }
      }
    }
  }
  return out;
}

function populateTopicSelect(selectEl, currentVal, includeEmpty = true) {
  clear(selectEl);
  if (includeEmpty) selectEl.appendChild(el('option', { value: '', text: '— Unassigned topic —' }));
  let found = !currentVal;
  for (const t of mcqTopicsList) {
    const opt = el('option', { value: t.id, text: t.label });
    if (t.id === currentVal) { opt.selected = true; found = true; }
    selectEl.appendChild(opt);
  }
  if (!found && currentVal) {
    const custom = el('option', { value: currentVal, text: `${currentVal} (custom)` });
    custom.selected = true;
    selectEl.appendChild(custom);
  }
}

function filteredMcqs() {
  const q = mcqSearchQuery.trim().toLowerCase();
  return loadedMcqs.filter((m) => {
    if (mcqTierFilter && resolveMcqTier(m) !== mcqTierFilter) return false;
    if (!q) return true;
    return String(m.id || '').toLowerCase().includes(q)
      || String(m.question || '').toLowerCase().includes(q)
      || String(m.questionEn || '').toLowerCase().includes(q)
      || (m.options || []).some((o) => String(o).toLowerCase().includes(q))
      || (m.optionsEn || []).some((o) => String(o).toLowerCase().includes(q));
  });
}

function updateBulkBar() {
  const bar = document.getElementById('mcqBulkBar');
  const count = document.getElementById('mcqSelectedCount');
  if (!bar || !count) return;
  if (mcqSelectedIds.size > 0) {
    bar.hidden = false;
    count.textContent = uiLang === 'hi' ? `${mcqSelectedIds.size} चयनित` : `${mcqSelectedIds.size} selected`;
  } else {
    bar.hidden = true;
  }
  const selTopic = document.getElementById('mcqBulkTopicSel');
  if (selTopic && selTopic.options.length <= 1 && mcqTopicsList.length) {
    populateTopicSelect(selTopic, '', true);
    if (selTopic.options[0]) selTopic.options[0].textContent = t('mcq_bulk_topic');
  }
}

async function saveSingleChapterObject(successMsg) {
  if (!mcqChapterObj) {
    toast('Load a chapter first.', 'error');
    return;
  }
  const cls = document.getElementById('mcqClass').value;
  const subj = document.getElementById('mcqSubject').value;
  const chId = Number(document.getElementById('mcqChapterSelect').value || document.getElementById('mcqChapterId').value || 1);
  mcqChapterObj.mcqs = loadedMcqs;
  await api('/api/admin/content/chapter', {
    method: 'POST',
    body: { class: cls, subject: subj, chapterId: chId, chapter: mcqChapterObj },
  });
  toast(successMsg || 'Chapter MCQs saved.', 'ok');
}

function renderMcqCards() {
  const box = document.getElementById('mcqCardsBox');
  const pag = document.getElementById('mcqPagination');
  clear(box);

  const list = filteredMcqs();
  if (!list.length) {
    box.appendChild(renderEmpty('No MCQs match your filter', 'Try clearing the search query, selecting another tier, or loading a different chapter.'));
    clear(pag);
    updateBulkBar();
    return;
  }

  const totalPages = Math.max(1, Math.ceil(list.length / MCQ_PER_PAGE));
  if (mcqPage > totalPages) mcqPage = totalPages;
  const slice = list.slice((mcqPage - 1) * MCQ_PER_PAGE, mcqPage * MCQ_PER_PAGE);

  const pageCb = document.getElementById('mcqSelectPage');
  if (pageCb) pageCb.checked = slice.length > 0 && slice.every((m) => mcqSelectedIds.has(m.id));

  slice.forEach((m) => {
    const mId = String(m.id || '');
    if (!Array.isArray(m.options)) m.options = ['', '', '', ''];
    if (!Array.isArray(m.optionsEn)) m.optionsEn = ['', '', '', ''];
    while (m.options.length < 4) m.options.push('');
    while (m.optionsEn.length < 4) m.optionsEn.push('');
    if (typeof m.correctIndex !== 'number') m.correctIndex = Number(m.correct ?? 0) || 0;
    const curTier = resolveMcqTier(m);

    const card = el('article', { class: `wp-mcq-card${mcqSelectedIds.has(mId) ? ' is-selected' : ''}` });

    const selCb = el('input', {
      type: 'checkbox',
      checked: mcqSelectedIds.has(mId),
      'aria-label': `Select ${mId}`,
      onchange: (e) => {
        if (e.target.checked) mcqSelectedIds.add(mId);
        else mcqSelectedIds.delete(mId);
        card.classList.toggle('is-selected', e.target.checked);
        updateBulkBar();
      },
    });

    const tierWrap = el('div', { class: 'wp-tier-pills', role: 'group', 'aria-label': `Tier for ${mId}` });
    for (const t of TIER_LIST) {
      const pill = el('button', {
        type: 'button',
        class: `wp-tier-pill${curTier === t ? ' is-active' : ''}`,
        'data-tier': t,
        text: TIER_LABELS[t],
        onclick: () => {
          m.tier = t;
          m.layer = TIER_LAYER[t];
          m.level = TIER_LEVEL[t];
          tierWrap.querySelectorAll('.wp-tier-pill').forEach((b) => b.classList.toggle('is-active', b.dataset.tier === t));
        },
      });
      tierWrap.appendChild(pill);
    }

    const head = el('div', { class: 'wp-mcq-head' },
      el('div', { class: 'wp-toolbar' },
        el('label', { class: 'wp-check' }, selCb, el('span', { class: 'wp-mcq-id', text: mId })),
        m.year ? el('span', { class: 'wp-mcq-meta', text: `· ${m.year}` }) : null
      ),
      tierWrap
    );

    const qHi = el('textarea', { rows: '2', placeholder: 'प्रश्न (हिंदी)...' });
    qHi.value = m.question || '';
    qHi.addEventListener('input', () => { m.question = qHi.value; });

    const qEn = el('textarea', { rows: '2', placeholder: 'Question (English)...' });
    qEn.value = m.questionEn || '';
    qEn.addEventListener('input', () => { m.questionEn = qEn.value; });

    const optsHiCol = el('div', { class: 'wp-opt-col' }, el('span', { class: 'wp-opt-col-head', text: t('mcq_options_hi') }));
    const optsEnCol = el('div', { class: 'wp-opt-col' }, el('span', { class: 'wp-opt-col-head', text: t('mcq_options_en') }));
    const hiRows = [];
    const enRows = [];
    ['A', 'B', 'C', 'D'].forEach((letter, idx) => {
      const makeRow = (langKey, arr, rowList, placeholder) => {
        const radio = el('input', {
          type: 'radio',
          name: `correct-${langKey}-${mId}`,
          checked: m.correctIndex === idx,
          'aria-label': `Mark ${letter} (${langKey}) correct for ${mId}`,
        });
        const optText = el('input', { type: 'text', placeholder });
        optText.value = arr[idx] || '';
        optText.addEventListener('input', () => { arr[idx] = optText.value; });
        const row = el('div', { class: `wp-opt-row${m.correctIndex === idx ? ' is-correct' : ''}` },
          radio,
          el('span', { class: 'wp-opt-letter', text: letter }),
          optText
        );
        radio.addEventListener('change', () => {
          m.correctIndex = idx;
          hiRows.forEach((r, rIdx) => {
            r.classList.toggle('is-correct', rIdx === idx);
            const rb = r.querySelector('input[type="radio"]');
            if (rb) rb.checked = rIdx === idx;
          });
          enRows.forEach((r, rIdx) => {
            r.classList.toggle('is-correct', rIdx === idx);
            const rb = r.querySelector('input[type="radio"]');
            if (rb) rb.checked = rIdx === idx;
          });
        });
        rowList.push(row);
        return row;
      };
      optsHiCol.appendChild(makeRow('hi', m.options, hiRows, `विकल्प ${letter}`));
      optsEnCol.appendChild(makeRow('en', m.optionsEn, enRows, `Option ${letter}`));
    });
    const optsGrid = el('div', { class: 'wp-bilingual-opts' }, optsHiCol, optsEnCol);

    const expHi = el('textarea', { rows: '2', placeholder: 'व्याख्या (हिंदी)...' });
    expHi.value = m.explanation || '';
    expHi.addEventListener('input', () => { m.explanation = expHi.value; });

    const expEn = el('textarea', { rows: '2', placeholder: 'Explanation (English)...' });
    expEn.value = m.explanationEn || '';
    expEn.addEventListener('input', () => { m.explanationEn = expEn.value; });

    const topicSel = el('select', { 'aria-label': `topicId for ${mId}` });
    populateTopicSelect(topicSel, m.topicId || '', true);
    topicSel.addEventListener('change', () => { m.topicId = topicSel.value; });

    const delBtn = el('button', {
      type: 'button',
      class: 'wp-btn wp-btn-sm wp-btn-danger',
      onclick: () => askConfirm(
        `Delete MCQ ${mId}?`,
        'This removes the question from the chapter JSON immediately after confirmation.',
        'Delete MCQ',
        async () => {
          loadedMcqs = loadedMcqs.filter((item) => item !== m);
          mcqSelectedIds.delete(mId);
          renderMcqCards();
          try { await saveSingleChapterObject(`Deleted ${mId} from chapter.`); }
          catch (err) { toast(err.message, 'error'); }
        }
      ),
    }, svgIcon('trash', 'wp-svg wp-svg-xs'), t('mcq_delete'));

    const saveBtn = el('button', {
      type: 'button',
      class: 'wp-btn wp-btn-sm wp-btn-primary',
      title: 'Save MCQ (Ctrl+S / Cmd+S)',
      onclick: async () => {
        saveBtn.disabled = true;
        try {
          await saveSingleChapterObject(`Saved ${mId} in chapter JSON.`);
        } catch (err) {
          toast(err.message, 'error');
        } finally {
          saveBtn.disabled = false;
        }
      },
    }, svgIcon('save', 'wp-svg wp-svg-xs'), t('mcq_save'));

    card.appendChild(head);
    card.appendChild(el('div', { class: 'wp-grid-2' },
      el('label', { class: 'wp-field' }, el('span', { text: t('mcq_question_hi') }), qHi),
      el('label', { class: 'wp-field' }, el('span', { text: t('mcq_question_en') }), qEn)
    ));
    card.appendChild(el('div', { class: 'wp-field' },
      el('span', { text: t('mcq_options_bilingual') }),
      optsGrid
    ));
    card.appendChild(el('div', { class: 'wp-grid-2' },
      el('label', { class: 'wp-field' }, el('span', { text: t('mcq_explanation_hi') }), expHi),
      el('label', { class: 'wp-field' }, el('span', { text: t('mcq_explanation_en') }), expEn)
    ));
    card.appendChild(el('div', { class: 'wp-mcq-foot' },
      el('label', { class: 'wp-field wp-mcq-topic-wrap' }, el('span', { text: t('mcq_topic') }), topicSel),
      el('div', { class: 'wp-toolbar' }, delBtn, saveBtn)
    ));
    box.appendChild(card);
  });

  renderPagination(pag, mcqPage, list.length, MCQ_PER_PAGE, (p) => {
    mcqPage = p;
    saveMcqListState();
    renderMcqCards();
    document.getElementById('mcqCardsBox')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  updateBulkBar();
}

async function loadMcqs() {
  const cls = document.getElementById('mcqClass').value;
  const subj = document.getElementById('mcqSubject').value;
  const chId = Number(document.getElementById('mcqChapterSelect').value || document.getElementById('mcqChapterId').value || 1);
  document.getElementById('mcqChapterId').value = String(chId);
  const box = document.getElementById('mcqCardsBox');
  renderSkeletonCards(box, 3);
  mcqSelectedIds.clear();

  // Restore persisted list state (search, tier filter, page) before loading.
  const restored = listRestorePending['mcqs'] || ListState.load('mcqs');
  if (restored) {
    mcqSearchQuery = String(restored.search || '');
    mcqTierFilter = String(restored.tier || '');
    mcqPage = Number(restored.page) || 1;
    const searchEl = document.getElementById('mcqSearchInput');
    if (searchEl) searchEl.value = mcqSearchQuery;
    document.querySelectorAll('#mcqTierFilter [data-tier-filter]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.tierFilter === mcqTierFilter);
    });
  } else {
    mcqSearchQuery = '';
    mcqTierFilter = '';
    mcqPage = 1;
    const searchEl = document.getElementById('mcqSearchInput');
    if (searchEl) searchEl.value = '';
  }
  delete listRestorePending['mcqs'];

  try {
    const [data, tax] = await Promise.all([
      api(`/api/admin/content/chapter-full?class=${encodeURIComponent(cls)}&subject=${encodeURIComponent(subj)}&chapterId=${chId}`),
      api(`/api/admin/content/taxonomy?class=${encodeURIComponent(cls)}&subject=${encodeURIComponent(subj)}`).catch(() => ({ topics: {} })),
    ]);
    mcqChapterObj = data.chapter || {};
    loadedMcqs = Array.isArray(mcqChapterObj.mcqs) ? mcqChapterObj.mcqs : [];
    mcqTopicsList = extractTopicsForChapter(tax.topics || {}, chId);
    const bulkTopic = document.getElementById('mcqBulkTopicSel');
    if (bulkTopic) {
      populateTopicSelect(bulkTopic, '', true);
      if (bulkTopic.options[0]) bulkTopic.options[0].textContent = t('mcq_bulk_topic');
    }
    renderMcqCards();
    toast(`Loaded ${loadedMcqs.length} MCQs.`, 'ok');
  } catch (err) {
    clear(box);
    clear(document.getElementById('mcqPagination'));
    box.appendChild(renderErrorEmpty('MCQ लोड नहीं हुए', err.message, loadMcqs));
    toast(err.message, 'error');
  }
}

function saveMcqListState() {
  ListState.save('mcqs', {
    search: mcqSearchQuery,
    tier: mcqTierFilter,
    page: mcqPage,
  });
}

// MCQ Add, Delete, CSV/JSON Export & Import Helpers
function csvCell(v) {
  const s = String(v ?? '').replace(/\r?\n/g, ' ');
  return `"${s.replace(/"/g, '""')}"`;
}

function downloadBlob(content, mime, filename) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}

function parseCsvRows(text) {
  const rows = [];
  let cur = []; let val = ''; let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') { val += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else val += ch;
    } else {
      if (ch === '"') inQuotes = true;
      else if (ch === ',') { cur.push(val); val = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        cur.push(val); val = '';
        if (cur.some((c) => c.trim() !== '')) rows.push(cur);
        cur = [];
      } else val += ch;
    }
  }
  if (val !== '' || cur.length) { cur.push(val); if (cur.some((c) => c.trim() !== '')) rows.push(cur); }
  return rows;
}

function normalizeImportedMcq(raw, fallbackIdx) {
  const tier = TIER_LIST.includes(String(raw.tier || '').toLowerCase()) ? String(raw.tier).toLowerCase() : 'board';
  const optsHi = Array.isArray(raw.options) ? raw.options.slice(0, 4) : [raw.optA || '', raw.optB || '', raw.optC || '', raw.optD || ''];
  const optsEn = Array.isArray(raw.optionsEn) ? raw.optionsEn.slice(0, 4) : [raw.optAEn || '', raw.optBEn || '', raw.optCEn || '', raw.optDEn || ''];
  while (optsHi.length < 4) optsHi.push('');
  while (optsEn.length < 4) optsEn.push('');
  return {
    id: String(raw.id || `imp-${Date.now()}-${fallbackIdx}`).slice(0, 64),
    question: String(raw.question || raw.questionEn || ''),
    questionEn: String(raw.questionEn || raw.question || ''),
    options: optsHi.map(String),
    optionsEn: optsEn.map(String),
    correctIndex: Math.max(0, Math.min(3, Number(raw.correctIndex ?? raw.correct ?? 0) || 0)),
    explanation: String(raw.explanation || ''),
    explanationEn: String(raw.explanationEn || ''),
    topicId: String(raw.topicId || ''),
    tier,
    layer: TIER_LAYER[tier],
    level: TIER_LEVEL[tier],
  };
}

function parseImportPayload(text) {
  const trimmed = String(text || '').replace(/^\uFEFF/, '').trim();
  if (!trimmed) return [];
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    const parsed = JSON.parse(trimmed);
    const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.mcqs) ? parsed.mcqs : []);
    return arr.map(normalizeImportedMcq);
  }
  const rows = parseCsvRows(trimmed);
  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.trim());
  return rows.slice(1).map((r, i) => {
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = r[idx] ?? ''; });
    return normalizeImportedMcq(obj, i + 1);
  });
}

function bindMcqEvents() {
  // MCQ Bank cascading selectors + filters + bulk tools
  document.getElementById('mcqClass')?.addEventListener('change', () => syncSubjectAndChapters('mcq', loadMcqs));
  document.getElementById('mcqSubject')?.addEventListener('change', () => { updateChaptersForSubject('mcq'); loadMcqs(); });
  document.getElementById('mcqChapterSearch')?.addEventListener('input', (e) => {
    renderChapterOptions(document.getElementById('mcqChapterSelect'), mcqChaptersList, e.target.value, document.getElementById('mcqChapterSelect').value);
  });
  document.getElementById('mcqChapterSelect')?.addEventListener('change', (e) => {
    document.getElementById('mcqChapterId').value = e.target.value;
    loadMcqs();
  });
  document.getElementById('mcqLoadBtn')?.addEventListener('click', loadMcqs);
  document.getElementById('mcqSearchInput')?.addEventListener('input', (e) => {
    mcqSearchQuery = e.target.value;
    mcqPage = 1;
    saveMcqListState();
    renderMcqCards();
  });
  document.querySelectorAll('#mcqTierFilter [data-tier-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      mcqTierFilter = btn.dataset.tierFilter;
      mcqPage = 1;
      document.querySelectorAll('#mcqTierFilter [data-tier-filter]').forEach((b) => b.classList.toggle('is-active', b === btn));
      saveMcqListState();
      renderMcqCards();
    });
  });

  document.getElementById('mcqSelectPage')?.addEventListener('change', (e) => {
    const slice = filteredMcqs().slice((mcqPage - 1) * MCQ_PER_PAGE, mcqPage * MCQ_PER_PAGE);
    slice.forEach((m) => { if (e.target.checked) mcqSelectedIds.add(String(m.id)); else mcqSelectedIds.delete(String(m.id)); });
    renderMcqCards();
  });
  document.getElementById('mcqClearSelBtn')?.addEventListener('click', () => {
    mcqSelectedIds.clear();
    renderMcqCards();
  });
  document.getElementById('mcqApplyBulkBtn')?.addEventListener('click', () => {
    const topic = document.getElementById('mcqBulkTopicSel').value;
    const tier = document.getElementById('mcqBulkTierSel').value;
    if (!topic && !tier) { toast('Choose a topicId or tier to apply.', 'error'); return; }
    let count = 0;
    for (const m of loadedMcqs) {
      if (!mcqSelectedIds.has(String(m.id))) continue;
      if (topic) m.topicId = topic;
      if (tier) {
        m.tier = tier;
        m.layer = TIER_LAYER[tier];
        m.level = TIER_LEVEL[tier];
      }
      count++;
    }
    renderMcqCards();
    toast(`Updated ${count} selected MCQs. Click Save Tags or Save Full Chapter to persist.`, 'ok');
  });

  document.getElementById('mcqBulkSaveBtn')?.addEventListener('click', async () => {
    if (!loadedMcqs.length) { toast('No MCQs loaded.', 'error'); return; }
    const tags = loadedMcqs.slice(0, 200).map((m) => ({ mcqId: m.id, topicId: m.topicId || '', tier: resolveMcqTier(m) }));
    try {
      const res = await api('/api/admin/content/mcqs/bulk-tag', {
        method: 'POST',
        body: {
          class: document.getElementById('mcqClass').value,
          subject: document.getElementById('mcqSubject').value,
          chapterId: Number(document.getElementById('mcqChapterSelect').value || 1),
          tags,
        },
      });
      toast(`Saved tags for ${res.updatedCount} MCQs.`, 'ok');
    } catch (err) { toast(err.message, 'error'); }
  });
  document.getElementById('mcqAddBtn')?.addEventListener('click', () => {
    const chId = Number(document.getElementById('mcqChapterSelect').value || 1);
    const subj = baseSubjectKey(document.getElementById('mcqSubject').value).slice(0, 3) || 'mcq';
    const newId = `${subj}${chId}-m${Date.now().toString().slice(-4)}`;
    const newMcq = {
      id: newId,
      question: '',
      questionEn: '',
      options: ['', '', '', ''],
      optionsEn: ['', '', '', ''],
      correctIndex: 0,
      explanation: '',
      explanationEn: '',
      topicId: mcqTopicsList[0]?.id || '',
      tier: mcqTierFilter || 'board',
      layer: TIER_LAYER[mcqTierFilter || 'board'],
      level: TIER_LEVEL[mcqTierFilter || 'board'],
    };
    if (!mcqChapterObj) mcqChapterObj = { id: chId, mcqs: [] };
    loadedMcqs.unshift(newMcq);
    mcqPage = 1;
    mcqSearchQuery = '';
    document.getElementById('mcqSearchInput').value = '';
    renderMcqCards();
    toast(`Added draft MCQ ${newId}. Fill details and save.`, 'ok');
  });

  document.getElementById('mcqExportJsonBtn')?.addEventListener('click', () => {
    if (!loadedMcqs.length) { toast('No MCQs to export.', 'error'); return; }
    const subj = document.getElementById('mcqSubject').value;
    const chId = document.getElementById('mcqChapterSelect').value || '1';
    downloadBlob(JSON.stringify(loadedMcqs, null, 2), 'application/json;charset=utf-8', `${subj}-ch${chId}-mcqs.json`);
    toast(`Exported ${loadedMcqs.length} MCQs as JSON.`, 'ok');
  });

  document.getElementById('mcqExportCsvBtn')?.addEventListener('click', () => {
    if (!loadedMcqs.length) { toast('No MCQs to export.', 'error'); return; }
    const headers = ['id', 'question', 'questionEn', 'optA', 'optB', 'optC', 'optD', 'optAEn', 'optBEn', 'optCEn', 'optDEn', 'correctIndex', 'explanation', 'explanationEn', 'topicId', 'tier'];
    const lines = [headers.join(',')];
    for (const m of loadedMcqs) {
      const hi = Array.isArray(m.options) ? m.options : [];
      const en = Array.isArray(m.optionsEn) ? m.optionsEn : [];
      lines.push([
        m.id, m.question, m.questionEn,
        hi[0], hi[1], hi[2], hi[3],
        en[0], en[1], en[2], en[3],
        m.correctIndex ?? 0, m.explanation, m.explanationEn, m.topicId, resolveMcqTier(m),
      ].map(csvCell).join(','));
    }
    const subj = document.getElementById('mcqSubject').value;
    const chId = document.getElementById('mcqChapterSelect').value || '1';
    downloadBlob('\uFEFF' + lines.join('\r\n'), 'text/csv;charset=utf-8', `${subj}-ch${chId}-mcqs.csv`);
    toast(`Exported ${loadedMcqs.length} MCQs as CSV.`, 'ok');
  });

  document.getElementById('mcqImportBtn')?.addEventListener('click', () => {
    document.getElementById('wpMcqImportFile').value = '';
    document.getElementById('wpMcqImportText').value = '';
    document.getElementById('wpMcqImportPreview').textContent = '';
    openModal('wpMcqImportModal');
  });
  document.getElementById('wpMcqImportFile')?.addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const txt = await f.text();
    document.getElementById('wpMcqImportText').value = txt;
    try {
      const parsed = parseImportPayload(txt);
      document.getElementById('wpMcqImportPreview').textContent = `Ready to import ${parsed.length} MCQs.`;
    } catch (err) {
      document.getElementById('wpMcqImportPreview').textContent = `Parse error: ${err.message}`;
    }
  });
  document.getElementById('wpMcqImportText')?.addEventListener('input', (e) => {
    try {
      const parsed = parseImportPayload(e.target.value);
      document.getElementById('wpMcqImportPreview').textContent = parsed.length ? `Ready to import ${parsed.length} MCQs.` : '';
    } catch (err) {
      document.getElementById('wpMcqImportPreview').textContent = `Parse error: ${err.message}`;
    }
  });
  document.getElementById('wpMcqImportForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const imported = parseImportPayload(document.getElementById('wpMcqImportText').value);
      if (!imported.length) { toast('No valid MCQs found to import.', 'error'); return; }
      const mode = document.getElementById('wpImportMode').value;
      const chId = Number(document.getElementById('mcqChapterSelect').value || 1);
      if (!mcqChapterObj) mcqChapterObj = { id: chId, mcqs: [] };
      if (mode === 'replace') loadedMcqs = imported;
      else loadedMcqs = loadedMcqs.concat(imported);
      closeModal('wpMcqImportModal');
      mcqPage = 1;
      renderMcqCards();
      await saveSingleChapterObject(`Imported ${imported.length} MCQs (${mode}).`);
    } catch (err) { toast(`Import failed: ${err.message}`, 'error'); }
  });

  document.getElementById('mcqSaveAllBtn')?.addEventListener('click', async () => {
    try { await saveSingleChapterObject(`Saved all ${loadedMcqs.length} MCQs to chapter JSON.`); }
    catch (err) { toast(err.message, 'error'); }
  });
}
