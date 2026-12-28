// ---- Safe Import & Provenance (sub-phase 7.5) ----
let importLastSnapshotId = null;
let importLastTarget = null;

async function loadImportProvenance() {
  const box = document.getElementById('wpProvBox');
  if (!box) return;
  renderSkeletonCards(box, 3);
  const target = document.getElementById('wpProvTargetFilter')?.value || '';
  try {
    const params = new URLSearchParams();
    if (target !== '') params.set('target', target);
    const data = await api(`/api/admin/content/provenance?${params.toString()}`);
    clear(box);
    const items = data.provenance || data.items || [];
    if (items.length === 0) {
      box.appendChild(renderEmpty(t('import_provenance_empty') || 'No import batches yet', 'Imported batches will appear here with source, citation, and provenance details.'));
      return;
    }
    const tableWrap = el('div', { class: 'wp-table-wrap' });
    const table = el('table', { class: 'wp-table' });
    table.appendChild(el('thead', {}, el('tr', {},
      el('th', { text: t('import_prov_when') || 'Imported At' }),
      el('th', { text: t('import_prov_target') || 'Target' }),
      el('th', { text: t('import_prov_source') || 'Source' }),
      el('th', { text: t('import_prov_by') || 'Imported By' }),
      el('th', { text: t('import_prov_citation') || 'Citation' }),
      el('th', { text: t('import_prov_syllabus') || 'Syllabus Version' }),
      el('th', { text: t('import_prov_verified') || 'Last Verified' }),
      el('th', { text: t('import_prov_rows') || 'Rows' }),
      el('th', { text: t('import_prov_errors') || 'Errors' }),
      el('th', { text: t('import_prov_snapshot') || 'Snapshot ID' })
    )));
    const tbody = el('tbody');
    for (const it of items) {
      tbody.appendChild(el('tr', {},
        el('td', { class: 'wp-tabular wp-muted', text: it.importedAt || '' }),
        el('td', { class: 'wp-tabular wp-code', text: it.target || '' }),
        el('td', { class: 'wp-tabular', text: it.source || '' }),
        el('td', { class: 'wp-tabular', text: it.importedByName || String(it.importedBy || '') }),
        el('td', {}, el('span', { class: 'wp-tabular', title: it.citation || '' }, it.citation || '—')),
        el('td', { class: 'wp-tabular', text: it.syllabusVersion || '—' }),
        el('td', { class: 'wp-tabular', text: it.lastVerified || '—' }),
        el('td', { class: 'wp-tabular wp-num-col', text: String(it.rowCount ?? 0) }),
        el('td', { class: 'wp-tabular wp-num-col', text: String(it.errorCount ?? 0) }),
        el('td', { class: 'wp-tabular wp-code', text: it.snapshotId || '—' })
      ));
    }
    table.appendChild(tbody);
    tableWrap.appendChild(table);
    box.appendChild(tableWrap);
  } catch (err) {
    clear(box);
    box.appendChild(renderErrorEmpty(t('import_provenance_title') || 'Provenance', err.message, loadImportProvenance));
    toast(err.message, 'error');
  }
}

async function doImportDryRun() {
  const source = document.getElementById('wpImportSource')?.value || 'csv';
  const target = document.getElementById('wpImportTarget')?.value || 'chapters';
  const classId = document.getElementById('wpImportClass')?.value || 'class12';
  const subject = document.getElementById('wpImportSubject')?.value || 'physics';
  const chapter = document.getElementById('wpImportChapter')?.value || '1';
  const dup = document.getElementById('wpImportDupStrategy')?.value || 'skip';
  const citation = document.getElementById('wpImportCitation')?.value || '';
  const syllabus = document.getElementById('wpImportSyllabus')?.value || '';
  const lastVerified = document.getElementById('wpImportLastVerified')?.value || '';
  const fileInput = document.getElementById('wpImportFile');
  const textArea = document.getElementById('wpImportText');
  const resultsBox = document.getElementById('wpImportResultsBox');
  const summaryBox = document.getElementById('wpImportSummary');

  let dataPayload = null;
  if (fileInput?.files?.[0]) {
    try {
      dataPayload = await fileInput.files[0].text();
    } catch (err) { toast('Failed to read file: ' + err.message, 'error'); return; }
  } else if (textArea?.value && textArea.value.trim() !== '') {
    dataPayload = textArea.value;
  } else {
    toast(t('import_no_data') || 'Please choose a file or paste content.', 'error');
    return;
  }

  clear(resultsBox);
  clear(summaryBox);
  resultsBox.appendChild(renderSkeletonCards(resultsBox, 2));

  try {
    const data = await api('/api/admin/content/import-dry-run', {
      method: 'POST',
      body: { source, target, class: classId, subject, chapterId: Number(chapter), duplicateStrategy: dup, citation, syllabusVersion: syllabus, lastVerified, data: dataPayload, dryRun: 1 },
    });
    clear(resultsBox);
    clear(summaryBox);

    // Summary strip.
    summaryBox.appendChild(el('div', { class: 'wp-grid-4 wp-stack' },
      statCard(t('import_summary_rows') || 'Rows', data.rowCount ?? 0, 'neutral'),
      statCard(t('import_summary_would_affect') || 'Would Affect', data.wouldAffect ?? 0, data.wouldAffect > 0 ? 'ok' : 'neutral'),
      statCard(t('import_summary_duplicates') || 'Duplicates', data.duplicateCount ?? 0, data.duplicateCount > 0 ? 'warn' : 'ok'),
      statCard(t('import_summary_errors') || 'Errors', data.errorCount ?? 0, data.errorCount > 0 ? 'danger' : 'ok')
    ));
    summaryBox.appendChild(el('div', { class: 'wp-grid-4 wp-stack' },
      statCard(t('import_summary_skipped') || 'Skipped', data.skippedCount ?? 0, data.skippedCount > 0 ? 'warn' : 'ok')
    ));

    const rows = data.rows || [];
    if (rows.length === 0) {
      resultsBox.appendChild(renderEmpty(t('import_no_rows') || 'No rows found', 'No importable rows were detected in the provided data.'));
    } else {
      const tableWrap = el('div', { class: 'wp-table-wrap' });
      const table = el('table', { class: 'wp-table' });
      table.appendChild(el('thead', {}, el('tr', {},
        el('th', { text: t('import_col_row') || 'Row' }),
        el('th', { text: t('import_col_status') || 'Status' }),
        el('th', { text: t('import_col_id') || 'ID' }),
        el('th', { text: t('import_col_errors') || 'Errors' })
      )));
      const tbody = el('tbody');
      for (const r of rows) {
        const statusCls = r.status === 'ok' ? 'wp-badge-ok' : (r.status === 'skipped' ? 'wp-badge-warn' : 'wp-badge-danger');
        const errHtml = (r.errors || []).map((e) => el('span', { class: 'wp-badge wp-badge-warn', style: 'font-size:11px; display:block; margin:2px 0;' }, e));
        tbody.appendChild(el('tr', {},
          el('td', { class: 'wp-tabular wp-num-col', text: String(r.row ?? '') }),
          el('td', {}, el('span', { class: `wp-badge ${statusCls}`, text: r.status || '' })),
          el('td', { class: 'wp-tabular wp-code', text: r.id || '' }),
          el('td', {}, errHtml.length ? errHtml : el('span', { class: 'wp-badge wp-badge-ok', text: t('content_checks_no_issues') || '—' }))
        ));
      }
      table.appendChild(tbody);
      tableWrap.appendChild(table);
      resultsBox.appendChild(tableWrap);
    }

    // Remember last dry-run for import/rollback
    importLastTarget = target;
    const lastRow = rows.filter((r) => r.status === 'ok').pop();
    importLastSnapshotId = null;

    document.getElementById('wpImportRollbackBtn')?.setAttribute('hidden', '');
    toast(t('import_dryrun_done') || 'Dry-run complete.', 'ok');
  } catch (err) {
    clear(resultsBox);
    resultsBox.appendChild(renderErrorEmpty(t('import_dryrun_title') || 'Dry-Run', err.message, doImportDryRun));
    toast(err.message, 'error');
  }
}

async function doImport() {
  const source = document.getElementById('wpImportSource')?.value || 'csv';
  const target = document.getElementById('wpImportTarget')?.value || 'chapters';
  const classId = document.getElementById('wpImportClass')?.value || 'class12';
  const subject = document.getElementById('wpImportSubject')?.value || 'physics';
  const chapter = document.getElementById('wpImportChapter')?.value || '1';
  const dup = document.getElementById('wpImportDupStrategy')?.value || 'skip';
  const citation = document.getElementById('wpImportCitation')?.value || '';
  const syllabus = document.getElementById('wpImportSyllabus')?.value || '';
  const lastVerified = document.getElementById('wpImportLastVerified')?.value || '';
  const fileInput = document.getElementById('wpImportFile');
  const textArea = document.getElementById('wpImportText');

  let dataPayload = null;
  if (fileInput?.files?.[0]) {
    try { dataPayload = await fileInput.files[0].text(); }
    catch (err) { toast('Failed to read file: ' + err.message, 'error'); return; }
  } else if (textArea?.value && textArea.value.trim() !== '') {
    dataPayload = textArea.value;
  } else {
    toast(t('import_no_data') || 'Please choose a file or paste content.', 'error');
    return;
  }

  const confirmed = await askConfirm(
    t('import_confirm_title') || 'Confirm Import?',
    t('import_confirm_body') || 'This will write imported rows to the target. A rollback snapshot is recorded first.',
    t('import_btn_import') || 'Import',
    null
  );
  if (!confirmed) return;

  try {
    const data = await api('/api/admin/content/import', {
      method: 'POST',
      body: { source, target, class: classId, subject, chapterId: Number(chapter), duplicateStrategy: dup, citation, syllabusVersion: syllabus, lastVerified, data: dataPayload },
    });
    importLastSnapshotId = data.snapshotId || null;
    importLastTarget = target;
    document.getElementById('wpImportRollbackBtn')?.removeAttribute('hidden');
    toast(`Imported ${data.importedCount ?? 0} rows (skipped: ${data.skippedCount ?? 0}, errors: ${data.errorCount ?? 0}).`, 'ok');
    const fi = document.getElementById('wpImportFile');
    if (fi) fi.value = '';
    const ta = document.getElementById('wpImportText');
    if (ta) ta.value = '';
    loadImportProvenance();
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function doImportRollback() {
  const target = importLastTarget || (document.getElementById('wpImportTarget')?.value || 'chapters');
  const snapshotId = importLastSnapshotId || '';
  if (snapshotId === '') {
    toast(t('import_no_snapshot') || 'No rollback snapshot available.', 'error');
    return;
  }
  const confirmed = await askConfirm(
    t('import_rollback_title') || 'Confirm Rollback?',
    t('import_rollback_body') || 'This will restore the target to its state before the last import. This cannot be undone.',
    t('import_btn_rollback') || 'Rollback',
    null
  );
  if (!confirmed) return;
  try {
    const data = await api('/api/admin/content/import-rollback', {
      method: 'POST',
      body: { snapshotId, target },
    });
    toast(data.ok ? t('import_rollback_done') || 'Rollback complete.' : t('import_rollback_failed') || 'Rollback completed with errors.', data.ok ? 'ok' : 'error');
    importLastSnapshotId = null;
    document.getElementById('wpImportRollbackBtn')?.setAttribute('hidden', '');
    loadImportProvenance();
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function runImportPanelContentChecks() {
  const box = document.getElementById('wpProvChecksBox');
  const btn = document.getElementById('wpProvChecksBtn');
  if (!box) return;
  box.hidden = false;
  clear(box);
  renderSkeletonCards(box, 2);
  setBtnBusy(btn, true);
  try {
    const classId = document.getElementById('wpImportClass')?.value || '';
    const subject = document.getElementById('wpImportSubject')?.value || '';
    const params = new URLSearchParams();
    if (classId.trim()) params.set('class', classId.trim());
    if (subject.trim()) params.set('subject', subject.trim());
    params.set('limit', '50');
    const data = await api(`/api/admin/content/checks?${params.toString()}`);
    clear(box);
    const s = data.summary || {};
    box.appendChild(el('div', { class: 'wp-grid-4 wp-stack' },
      statCard('Total', s.totalChapters ?? 0, 'neutral'),
      statCard('Passed', s.passed ?? 0, 'ok'),
      statCard('Failed', s.failed ?? 0, (s.failed || 0) > 0 ? 'danger' : 'ok'),
      statCard('Errors', s.errors ?? 0, (s.errors || 0) > 0 ? 'danger' : 'ok')
    ));
    const items = Array.isArray(data.items) ? data.items : [];
    const flagged = items.filter((it) => Array.isArray(it.issues) && it.issues.length > 0);
    if (!flagged.length) {
      box.appendChild(el('p', { class: 'wp-muted', text: 'All checked chapters passed with no issues.' }));
    } else {
      const list = el('div', { class: 'wp-feed-list' });
      for (const it of flagged.slice(0, 20)) {
        const msg = (it.issues || []).map((iss) => `[${iss.severity}] ${iss.message || iss.code}`).join(' · ');
        list.appendChild(el('div', { class: 'wp-item' },
          el('div', { class: 'wp-item-main' },
            el('span', { class: 'wp-item-title', text: `${it.class || ''} / ${it.subject || ''} · Ch ${it.chapterId ?? ''}` }),
            el('span', { class: 'wp-muted', text: msg })
          )
        ));
      }
      box.appendChild(list);
    }
    toast('Content checks completed.', 'ok');
  } catch (err) {
    clear(box);
    box.appendChild(renderErrorEmpty('Content Checks', err.message, runImportPanelContentChecks));
    toast(err.message || 'Content checks failed.', 'error');
  } finally {
    setBtnBusy(btn, false);
  }
}

function bindImportProvenanceEvents() {
  document.getElementById('wpImportDryRunBtn')?.addEventListener('click', doImportDryRun);
  document.getElementById('wpImportBtn')?.addEventListener('click', doImport);
  document.getElementById('wpImportRollbackBtn')?.addEventListener('click', doImportRollback);
  document.getElementById('wpProvLoadBtn')?.addEventListener('click', () => loadImportProvenance());
  document.getElementById('wpProvChecksBtn')?.addEventListener('click', runImportPanelContentChecks);
  document.getElementById('wpProvTargetFilter')?.addEventListener('change', () => loadImportProvenance());
  document.getElementById('wpImportFile')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const prev = document.getElementById('wpImportPreview');
    if (prev) prev.textContent = `Selected: ${file.name} (${Math.round(file.size / 1024)} KB)`;
  });
}

// ---- small local helpers used by this module ----
function renderSkeletonCards(box, count) {
  clear(box);
  for (let i = 0; i < count; i++) {
    box.appendChild(el('div', { class: 'wp-skel wp-skel-card' }));
  }
}
function statCard(label, value, kind) {
  const kindClass = { ok: 'wp-badge wp-badge-ok', warn: 'wp-badge wp-badge-warn', danger: 'wp-badge wp-badge-danger', neutral: 'wp-badge wp-badge-neutral' }[kind] || 'wp-badge wp-badge-ok';
  return el('div', { class: 'wp-card wp-stack' },
    el('span', { class: 'wp-muted wp-tabular', text: label }),
    el('strong', { class: 'wp-kpi-val', text: String(value) }),
    el('span', { class: kindClass, text: kind === 'neutral' ? '' : String(value) })
  );
}
