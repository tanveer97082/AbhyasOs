// ---- 7. Reports ----
// Report submission: jump to report submission panel
function openReportModal(targetType = 'mcq', subjectId = '', chapterId = '', itemRef = '') {
  const form = document.getElementById('wpReportModalForm');
  if (!form) return;
  form.reset();
  if (form.elements.targetType) form.elements.targetType.value = targetType;
  if (form.elements.subjectId) form.elements.subjectId.value = subjectId || '';
  if (form.elements.chapterId) form.elements.chapterId.value = chapterId || '';
  if (form.elements.itemRef) form.elements.itemRef.value = itemRef || '';
  switchTab('report-submission');
}

async function loadMyReports(status = 'all') {
  const box = document.getElementById('wpMyReportsBox');
  if (!box) return;
  renderSkeletonCards(box, 2);
  try {
    const data = await api(`/api/reports/my${status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : ''}`);
    clear(box);
    for (const r of (data.reports || [])) {
      const badgeClass = r.status === 'pending' ? 'wp-badge wp-badge-warn' : r.status === 'rejected' ? 'wp-badge wp-badge-danger' : 'wp-badge wp-badge-ok';
      box.appendChild(el('div', { class: 'wp-card wp-stack' },
        el('div', { class: 'wp-row' },
          el('div', { class: 'wp-toolbar' },
            el('span', { class: badgeClass, text: r.status.charAt(0).toUpperCase() + r.status.slice(1) }),
            el('span', { class: 'wp-muted', text: `${r.target_type} · ${r.subject_id || 'general'}${r.reason ? ` · ${r.reason}` : ''}` })
          ),
          el('span', { class: 'wp-muted wp-tabular', text: r.created_at || '' })
        ),
        el('p', { text: r.message, class: 'wp-item-title' })
      ));
    }
    if (!(data.reports || []).length) {
      box.appendChild(renderEmpty('No reports found', 'You have not submitted any reports yet.'));
    }
  } catch (err) {
    clear(box);
    box.appendChild(renderErrorEmpty('रिपोर्टें लोड नहीं हुईं', err.message, () => loadMyReports(status)));
    toast(err.message, 'error');
  }
}

// ---- 7.1 Content Quality Checks ----
// (rest of the file, keeping original loadReports function)

// Refresh reports list after submit
const loadReports = refreshReports;
async function refreshReports() {
  const st = document.getElementById('wpReportFilter')?.value;
  const box = document.getElementById('wpReportsBox');
  if (!box) return;
  renderSkeletonCards(box, 2);
  try {
    const data = await api(`/api/admin/reports${st ? `?status=${encodeURIComponent(st)}` : ''}`);
    clear(box);
    for (const r of (data.reports || [])) {
      const badgeClass = r.status === 'pending' ? 'wp-badge wp-badge-warn' : r.status === 'rejected' ? 'wp-badge wp-badge-danger' : 'wp-badge wp-badge-ok';
      const btns = el('div', { class: 'wp-toolbar' });
      for (const ns of ['approved', 'resolved', 'rejected']) {
        btns.appendChild(el('button', {
          type: 'button',
          class: `wp-btn wp-btn-sm${ns === 'resolved' ? ' wp-btn-primary' : ns === 'rejected' ? ' wp-btn-danger' : ''}`,
          text: ns.charAt(0).toUpperCase() + ns.slice(1),
          onclick: async () => {
            try {
              await api('/api/admin/reports/resolve', { method: 'POST', body: { reportId: r.id, status: ns } });
              toast(`Report #${r.id} marked ${ns}.`, 'ok');
              refreshReports();
            } catch (err) { toast(err.message, 'error'); }
          },
        }));
      }
      box.appendChild(el('div', { class: 'wp-card wp-stack' },
        el('div', { class: 'wp-row' },
          el('div', { class: 'wp-toolbar' },
            el('span', { class: badgeClass, text: ({ pending: t('reports_pending'), approved: t('reports_approved'), resolved: t('reports_resolved'), rejected: t('reports_rejected') })[r.status] || r.status.charAt(0).toUpperCase() + r.status.slice(1) }),
            el('span', { class: 'wp-muted', text: `${r.target_type} · ${r.subject_id || 'general'}${r.reporter_name ? ` · by ${r.reporter_name}` : ''}` })
          ),
          el('span', { class: 'wp-muted wp-tabular', text: r.created_at || '' })
        ),
        el('p', { text: r.message, class: 'wp-item-title' }),
        r.status === 'pending' ? btns : null
      ));
    }
    if (!(data.reports || []).length) box.appendChild(renderEmpty('No reports found', 'Switch status filters to view past moderation items.'));
  } catch (err) {
    clear(box);
    box.appendChild(renderErrorEmpty('रिपोर्टें लोड नहीं हुईं', err.message, loadReports));
    toast(err.message, 'error');
  }

  // Also load reported community doubts
  const commBox = document.getElementById('wpCommunityReportsBox');
  const commBadge = document.getElementById('wpCommReportsBadge');
  if (commBox) {
    try {
      const cdata = await api('/api/admin/community/reported');
      const msgs = Array.isArray(cdata.messages) ? cdata.messages : [];
      if (commBadge) commBadge.textContent = `${msgs.length} flagged`;
      clear(commBox);
      for (const m of msgs) {
        const actions = el('div', { class: 'wp-toolbar' },
          el('button', {
            type: 'button',
            class: 'wp-btn wp-btn-sm',
            text: 'Dismiss Report',
            onclick: async () => {
              try {
                await api('/api/admin/community/action', { method: 'POST', body: { messageId: m.id, action: 'dismiss' } });
                toast('Report dismissed.', 'ok');
                refreshReports();
              } catch (err) { toast(err.message, 'error'); }
            },
          }),
          el('button', {
            type: 'button',
            class: 'wp-btn wp-btn-sm wp-btn-danger',
            text: 'Delete Message',
            onclick: async () => {
              try {
                await api('/api/admin/community/action', { method: 'POST', body: { messageId: m.id, action: 'delete' } });
                toast('Community message deleted.', 'ok');
                refreshReports();
              } catch (err) { toast(err.message, 'error'); }
            },
          })
        );
        commBox.appendChild(el('div', { class: 'wp-card wp-stack' },
          el('div', { class: 'wp-row' },
            el('div', { class: 'wp-toolbar' },
              el('span', { class: 'wp-badge wp-badge-warn', text: `${m.report_count || 1} reports` }),
              el('span', { class: 'wp-muted', text: `${m.group_code || 'ROOM'} · by ${m.author_name || 'Student'}` })
            ),
            el('span', { class: 'wp-muted wp-tabular', text: m.created_at || '' })
          ),
          el('p', { class: 'wp-item-title', text: m.content || '' }),
          actions
        ));
      }
      if (!msgs.length) commBox.appendChild(renderEmpty('No flagged doubts', 'Reported community messages will appear here for moderation.'));
    } catch (_err) {
      clear(commBox);
      commBox.appendChild(renderEmpty('Unavailable', 'Could not load reported community messages right now.'));
    }
  }
}

// ---- 8. Settings & Flags ----
async function loadSettings() {
  try {
    const data = await api('/api/admin/settings');
    const s = data.settings || {};
    const ff = document.getElementById('wpFlagsForm');
    if (ff) {
      ff.elements.maintenance_mode.checked = s.maintenance_mode === '1';
      ff.elements.countdown_banner_enabled.checked = s.countdown_banner_enabled !== '0';
      ff.elements.countdown_banner_text.value = s.countdown_banner_text || '';
      if (ff.elements.countdown_banner_text_hi) ff.elements.countdown_banner_text_hi.value = s.countdown_banner_text_hi || '';
      if (ff.elements.countdown_target_date) ff.elements.countdown_target_date.value = s.countdown_target_date || '';
      if (ff.elements.default_theme) ff.elements.default_theme.value = s.default_theme || 'system';
      ff.elements.guest_access_enabled.checked = s.guest_access_enabled !== '0';
      ff.elements.default_cbt_tier.value = s.default_cbt_tier || 'board';
      ff.elements.default_cbt_count.value = s.default_cbt_count || '15';
    }
    const sf = document.getElementById('wpSettingsForm');
    if (sf) {
      sf.elements.site_title.value = s.site_title || 'AbhyasOS';
      sf.elements.invite_base_url.value = s.invite_base_url || window.location.origin;
      if (sf.elements.site_logo) sf.elements.site_logo.value = s.site_logo || '';
      if (sf.elements.site_favicon) sf.elements.site_favicon.value = s.site_favicon || '';
      if (sf.elements.default_language) sf.elements.default_language.value = s.default_language || 'hi';
      if (sf.elements['EMAIL_FROM']) sf.elements['EMAIL_FROM'].value = s.EMAIL_FROM || '';
      if (sf.elements['EMAIL_FROM_NAME']) sf.elements['EMAIL_FROM_NAME'].value = s.EMAIL_FROM_NAME || 'AbhyasOS';
      if (sf.elements['EMAIL_ADMIN_NOTIFY']) sf.elements['EMAIL_ADMIN_NOTIFY'].value = s.EMAIL_ADMIN_NOTIFY || '';
      if (sf.elements['EMAIL_SUBJECT_PREFIX']) sf.elements['EMAIL_SUBJECT_PREFIX'].value = s.EMAIL_SUBJECT_PREFIX || '[AbhyasOS]';
      if (sf.elements['fcm_title']) sf.elements['fcm_title'].value = s.fcm_title || '';
      if (sf.elements['fcm_body']) sf.elements['fcm_body'].value = s.fcm_body || '';
      if (sf.elements['fcm_token']) sf.elements['fcm_token'].value = s.fcm_token || '';
      if (sf.elements['fcm_topic']) sf.elements['fcm_topic'].value = s.fcm_topic || '';
    }
  } catch (err) { toast(err.message, 'error'); }
}

// ---- 9. Tools & Backup ----
async function loadToolHealth() {
  const hb = document.getElementById('wpHealthTable');
  if (!hb) return;
  renderSkeletonRows(hb, 3);
  try {
    const h = await api('/api/admin/tools/health');
    clear(hb);
    const filesList = Array.isArray(h.dataFiles) ? h.dataFiles : [];
    const presentCount = filesList.filter((f) => f && f.present).length;
    const summaryTxt = (typeof uiLang === 'string' && uiLang === 'hi')
      ? `डेटाबेस स्वस्थ · ${presentCount}/${filesList.length} डेटा फ़ाइलें उपलब्ध`
      : `Database healthy · ${presentCount}/${filesList.length} data files present`;
    hb.appendChild(el('p', { class: 'wp-muted wp-tabular', text: summaryTxt }));
    for (const f of (h.dataFiles || [])) {
      hb.appendChild(el('div', { class: 'wp-item' },
        el('code', { class: 'wp-code', text: f.file }),
        el('span', { class: f.present ? 'wp-badge wp-badge-ok' : 'wp-badge wp-badge-danger', text: f.present ? t('tools_present') : t('tools_missing') })
      ));
    }
  } catch (err) {
    clear(hb);
    hb.appendChild(renderErrorEmpty('हेल्थ चेक विफल', err.message, loadToolHealth));
    toast(err.message, 'error');
  }
}

async function loadAuditLogs() {
  const ab = document.getElementById('wpAuditTable');
  if (!ab) return;
  renderSkeletonRows(ab, 4);
  try {
    const logs = await api('/api/admin/audit-logs');
    clear(ab);
    if (!(logs.logs || []).length) {
      ab.appendChild(renderEmpty('No audit logs yet', 'Actions performed by staff accounts will be recorded here.'));
    } else {
      const tbody = el('tbody');
      for (const l of logs.logs) {
        tbody.appendChild(el('tr', {},
          el('td', { class: 'wp-tabular wp-muted', text: l.created_at || '' }),
          el('td', {}, el('span', { text: l.actor_name || String(l.actor_user_id) }), el('span', { class: 'wp-muted', text: ` · ${l.actor_role}` })),
          el('td', {}, el('code', { class: 'wp-code', text: l.action })),
          el('td', { class: 'wp-muted', text: `${l.target_type}:${l.target_id}` })
        ));
      }
      ab.appendChild(el('div', { class: 'wp-table-wrap' },
        el('table', { class: 'wp-table', 'aria-label': t('tools_audit_title') },
          el('caption', { class: 'wp-sr-only', text: t('tools_audit_title') }),
          el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: t('tools_audit_when') }), el('th', { scope: 'col', text: t('tools_audit_actor') }), el('th', { scope: 'col', text: t('tools_audit_action') }), el('th', { scope: 'col', text: t('tools_audit_target') }))),
          tbody
        )
      ));
    }
  } catch (err) {
    clear(ab);
    ab.appendChild(renderErrorEmpty('ऑडिट लॉग लोड नहीं हुए', err.message, loadAuditLogs));
    toast(err.message, 'error');
  }
}

// ---- 7.1 Content Quality Checks ----
let checksPage = 1;
const CHECKS_PER_PAGE = 50;

const CHECKS_CLASS_LABELS = {
  class6: 'Class 6', class7: 'Class 7', class8: 'Class 8', class9: 'Class 9', class10: 'Class 10',
  class11: 'Class 11 (BSEB)', class11cbse: 'Class 11 (CBSE)', class12: 'Class 12 (BSEB)',
  class12cbse: 'Class 12 (CBSE)', neet_jee: 'NEET / JEE'
};

async function loadContentChecks() {
  const box = document.getElementById('wpContentChecksBox');
  const subjEl = document.getElementById('wpChecksSubject');
  const clsEl = document.getElementById('wpChecksClass');
  if (!box) return;
  renderSkeletonCards(box, 3);
  try {
    const params = new URLSearchParams();
    const subject = (subjEl && subjEl.value) ? String(subjEl.value).trim() : '';
    const cls = (clsEl && clsEl.value) ? String(clsEl.value).trim() : '';
    const sevBtn = document.querySelector('#wpChecksSeveritySeg .is-active');
    const sev = sevBtn ? String(sevBtn.dataset.checksSev || 'all') : 'all';
    if (subject !== '') params.set('subject', subject);
    if (cls !== '') params.set('class', cls);
    if (sev !== '' && sev !== 'all') params.set('severity', sev);
    params.set('page', String(checksPage));
    params.set('limit', String(CHECKS_PER_PAGE));
    const data = await api(`/api/admin/content/checks?${params.toString()}`);
    clear(box);
    const summary = data.summary || {};
    checksPage = (data.meta && data.meta.page) || 1;

    // Summary strip.
    const strip = el('div', { class: 'wp-grid-4 wp-stack' },
      statCard(t('content_checks_summary_total'), summary.totalChapters ?? 0, 'neutral'),
      statCard(t('content_checks_summary_checked'), summary.checked ?? 0, 'neutral'),
      statCard(t('content_checks_summary_passed'), summary.passed ?? 0, 'ok'),
      statCard(t('content_checks_summary_failed'), summary.failed ?? 0, summary.failed > 0 ? 'danger' : 'ok')
    );
    box.appendChild(strip);
    const strip2 = el('div', { class: 'wp-grid-4 wp-stack' },
      statCard(t('content_checks_summary_errors'), summary.errors ?? 0, summary.errors > 0 ? 'danger' : 'ok'),
      statCard(t('content_checks_summary_warnings'), summary.warnings ?? 0, summary.warnings > 0 ? 'warn' : 'ok')
    );
    box.appendChild(strip2);

    const items = data.items || [];
    if (items.length === 0) {
      box.appendChild(renderEmpty(t('content_checks_empty'), t('content_checks_empty_desc')));
    } else {
      const tableWrap = el('div', { class: 'wp-table-wrap' });
      const table = el('table', { class: 'wp-table', 'aria-label': t('content_checks_title') });
      table.appendChild(el('caption', { class: 'wp-sr-only', text: t('content_checks_title') }));
      table.appendChild(el('thead', {}, el('tr', {},
        el('th', { scope: 'col', text: t('content_checks_file') }),
        el('th', { scope: 'col', text: t('content_checks_class') }),
        el('th', { scope: 'col', text: t('content_checks_subject') }),
        el('th', { scope: 'col', text: t('content_checks_chapter') }),
        el('th', { scope: 'col', text: t('content_checks_status') }),
        el('th', { scope: 'col', text: t('content_checks_issues') })
      )));
      const tbody = el('tbody');
      for (const it of items) {
        const hasError = (it.issues || []).some((i) => i.severity === 'error');
        tbody.appendChild(el('tr', {},
          el('td', { class: 'wp-tabular wp-code', text: it.file || '' }),
          el('td', { class: 'wp-tabular', text: it.class || '' }),
          el('td', { class: 'wp-tabular', text: `${it.subject || ''}${it.subjectEn ? ' · ' + it.subjectEn : ''}` }),
          el('td', { class: 'wp-tabular', text: it.titleEn || `Ch ${it.chapterId}` }),
          el('td', {}, el('span', { class: `wp-badge ${hasError ? 'wp-badge-danger' : 'wp-badge-ok'}`, text: hasError ? t('content_checks_failed') : t('content_checks_passed') })),
          el('td', {}, renderIssueList(it.issues || []))
        ));
      }
      table.appendChild(tbody);
      tableWrap.appendChild(table);
      box.appendChild(tableWrap);
      const pg = el('div', { class: 'wp-stack' });
      renderPagination(pg, checksPage, data.meta ? data.meta.total : 0, CHECKS_PER_PAGE, (p) => { checksPage = p; loadContentChecks(); });
      box.appendChild(pg);
    }
  } catch (err) {
    clear(box);
    box.appendChild(renderErrorEmpty(t('content_checks_empty'), err.message, loadContentChecks));
    toast(err.message, 'error');
  }
}

// ---- 7.2 Bilingual Completeness / Missing-Field Report (sub-phase 7.3) ----
let bilingualPage = 1;
const BILINGUAL_PER_PAGE = 50;

const BILINGUAL_STATUS_LABELS = {
  fullyBilingual: t('bilingual_fully_bilingual'),
  partiallyBilingual: t('bilingual_partially'),
  enOnly: t('bilingual_en_only'),
  hiOnly: t('bilingual_hi_only'),
  missingBoth: t('bilingual_missing_both'),
};

function bilingualBadge(pct, kind) {
  const cls = pct === 100 ? 'wp-badge-ok' : pct > 0 ? 'wp-badge-warn' : 'wp-badge-danger';
  return el('span', { class: `wp-badge ${cls}`, text: `${pct}%` });
}

function bilingualClassBadge(kind) {
  const cls = {
    fullyBilingual: 'wp-badge-ok',
    partiallyBilingual: 'wp-badge-warn',
    enOnly: 'wp-badge-warn',
    hiOnly: 'wp-badge-warn',
    missingBoth: 'wp-badge-danger',
  }[kind] || 'wp-badge-neutral';
  return el('span', { class: `wp-badge ${cls}`, text: BILINGUAL_STATUS_LABELS[kind] || kind });
}

function bilingualKind(enPct, hiPct) {
  if (enPct === 100 && hiPct === 100) return 'fullyBilingual';
  if (enPct === 0 && hiPct === 0) return 'missingBoth';
  if (enPct === 100 && hiPct === 0) return 'enOnly';
  if (hiPct === 100 && enPct === 0) return 'hiOnly';
  return 'partiallyBilingual';
}

async function loadContentBilingualReport() {
  const box = document.getElementById('wpBilingualBox');
  const subjEl = document.getElementById('wpBilingualSubject');
  const clsEl = document.getElementById('wpBilingualClass');
  const missingOnly = document.getElementById('wpBilingualMissingOnly')?.checked === true;
  const statusBtn = document.querySelector('#wpBilingualStatusSeg .is-active');
  const status = statusBtn ? String(statusBtn.dataset.bilingualSt || '') : '';
  if (!box) return;
  renderSkeletonCards(box, 3);
  try {
    const params = new URLSearchParams();
    if (subjEl && subjEl.value) params.set('subject', String(subjEl.value).trim());
    if (clsEl && clsEl.value) params.set('class', String(clsEl.value).trim());
    if (status !== '' && status !== 'all') params.set('status', status);
    if (missingOnly) params.set('missing', '1');
    params.set('page', String(bilingualPage));
    params.set('limit', String(BILINGUAL_PER_PAGE));
    const data = await api(`/api/admin/content/bilingual-report?${params.toString()}`);
    clear(box);
    const summary = data.summary || {};
    bilingualPage = (data.meta && data.meta.page) || 1;

    // Summary strip.
    const strip = el('div', { class: 'wp-grid-4 wp-stack' },
      statCard(t('bilingual_title'), summary.totalChapters ?? 0, 'neutral'),
      statCard(t('bilingual_fully_bilingual'), summary.fullyBilingual ?? 0, summary.fullyBilingual > 0 ? 'ok' : 'neutral'),
      statCard(t('bilingual_partially'), summary.partiallyBilingual ?? 0, summary.partiallyBilingual > 0 ? 'warn' : 'neutral'),
      statCard(t('bilingual_missing_both'), summary.missingBoth ?? 0, summary.missingBoth > 0 ? 'danger' : 'ok')
    );
    box.appendChild(strip);
    const strip2 = el('div', { class: 'wp-grid-4 wp-stack' },
      statCard(t('bilingual_en_only'), summary.enOnly ?? 0, 'neutral'),
      statCard(t('bilingual_hi_only'), summary.hiOnly ?? 0, 'neutral'),
      statCard(t('content_checks_summary_errors'), 0, 'neutral'),
      statCard(t('content_checks_summary_warnings'), 0, 'neutral')
    );
    box.appendChild(strip2);

    // Filter bar.
    const filterBar = el('div', { class: 'wp-toolbar wp-stack', style: 'gap:8px; align-items:flex-start;' });
    const subjInput = el('input', {
      type: 'text', placeholder: t('bilingual_subject'), value: subjEl ? subjEl.value : '',
      style: 'min-width:140px;',
    });
    const clsInput = el('input', {
      type: 'text', placeholder: t('bilingual_class'), value: clsEl ? clsEl.value : '',
      style: 'min-width:120px;',
    });
    const statusSeg = el('div', { class: 'wp-seg', role: 'group', 'aria-label': 'Status filter' });
    const statuses = [
      { label: t('content_checks_severity_all'), value: 'all' },
      { label: 'Draft', value: 'draft' },
      { label: 'Published', value: 'published' },
      { label: 'In Review', value: 'in-review' },
      { label: 'Approved', value: 'approved' },
      { label: 'Archived', value: 'archived' },
    ];
    for (const s of statuses) {
      const btn = el('button', {
        type: 'button',
        class: `wp-seg-btn${status === s.value ? ' is-active' : ''}`,
        'data-bilingual-st': s.value,
        text: s.label,
      });
      btn.addEventListener('click', () => {
        document.querySelectorAll('#wpBilingualStatusSeg [data-bilingual-st]').forEach((b) => b.classList.toggle('is-active', b === btn));
        bilingualPage = 1;
        loadContentBilingualReport();
      });
      statusSeg.appendChild(btn);
    }
    const missingChk = el('input', { type: 'checkbox', checked: missingOnly });
    missingChk.addEventListener('change', () => { bilingualPage = 1; loadContentBilingualReport(); });
    filterBar.appendChild(el('span', { class: 'wp-muted', text: t('bilingual_subject') + ':' }), subjInput);
    filterBar.appendChild(el('span', { class: 'wp-muted', text: t('bilingual_class') + ':' }), clsInput);
    filterBar.appendChild(statusSeg);
    filterBar.appendChild(el('label', { class: 'wp-check', style: 'display:flex;align-items:center;gap:6px;margin:0;' },
      missingChk, el('span', { text: t('bilingual_filter_missing') })));
    const runBtn = el('button', { type: 'button', class: 'wp-btn wp-btn-sm wp-btn-primary', text: t('content_checks_run'), onclick: () => { bilingualPage = 1; loadContentBilingualReport(); } });
    filterBar.appendChild(runBtn);
    subjInput.addEventListener('change', () => { bilingualPage = 1; loadContentBilingualReport(); });
    clsInput.addEventListener('change', () => { bilingualPage = 1; loadContentBilingualReport(); });
    box.appendChild(filterBar);

    // RTL preview toggle (UI-only, no PHP).
    const rtlWrap = el('div', { class: 'wp-item', style: 'margin-top:8px;' });
    const rtlBtn = el('button', {
      type: 'button',
      class: 'wp-btn wp-btn-ghost wp-btn-sm',
      text: t('bilingual_rtl_preview_off'),
      title: t('bilingual_rtl_preview_desc'),
      'aria-pressed': 'false',
    });
    let rtlOn = false;
    rtlBtn.addEventListener('click', () => {
      rtlOn = !rtlOn;
      rtlBtn.setAttribute('aria-pressed', String(rtlOn));
      rtlBtn.textContent = rtlOn ? t('bilingual_rtl_preview_on') : t('bilingual_rtl_preview_off');
      document.querySelectorAll('.wp-bilingual-rtl').forEach((n) => {
        n.style.direction = rtlOn ? 'rtl' : 'ltr';
      });
    });
    rtlWrap.appendChild(rtlBtn);
    rtlWrap.appendChild(el('span', { class: 'wp-muted wp-tabular', text: t('bilingual_rtl_preview_desc') }));
    box.appendChild(rtlWrap);

    const items = data.items || [];
    const missingReport = data.missingReport || [];
    if (items.length === 0) {
      box.appendChild(renderEmpty(t('content_checks_empty'), t('content_checks_empty_desc')));
    } else {
      // Chapter table with EN/HI completion badges.
      const tableWrap = el('div', { class: 'wp-table-wrap' });
      const table = el('table', { class: 'wp-table' });
      table.appendChild(el('thead', {}, el('tr', {},
        el('th', { text: t('bilingual_file') }),
        el('th', { text: t('bilingual_class') }),
        el('th', { text: t('bilingual_subject') }),
        el('th', { text: t('bilingual_chapter') }),
        el('th', { text: t('bilingual_title_en') }),
        el('th', { text: t('bilingual_title_hi') }),
        el('th', { text: t('bilingual_notes_hi') }),
        el('th', { text: t('bilingual_notes_en') }),
        el('th', { text: t('bilingual_overview') }),
        el('th', { text: t('bilingual_completion') + ' EN' }),
        el('th', { text: t('bilingual_completion') + ' HI' }),
        el('th', { text: t('bilingual_missing') })
      )));
      const tbody = el('tbody');
      for (const it of items) {
        const kind = bilingualKind(it.completionEnPct ?? 0, it.completionHiPct ?? 0);
        const missingHtml = (it.missingFields || []).map((f) => el('span', { class: 'wp-badge wp-badge-warn', style: 'font-size:11px;', text: f }));
        const row = el('tr', { class: 'wp-bilingual-rtl' },
          el('td', { class: 'wp-tabular wp-code', text: it.file || '' }),
          el('td', { class: 'wp-tabular', text: it.class || '' }),
          el('td', { class: 'wp-tabular', text: `${it.subject || ''}${it.subjectEn ? ' · ' + it.subjectEn : ''}` }),
          el('td', { class: 'wp-tabular', text: it.titleEn || `Ch ${it.chapterId}` }),
          el('td', {}, el('span', { class: it.titleEnglishPresent ? 'wp-badge wp-badge-ok' : 'wp-badge wp-badge-danger', text: it.titleEnglishPresent ? t('bilingual_complete_en') : '—' })),
          el('td', {}, el('span', { class: it.titleHindiPresent ? 'wp-badge wp-badge-ok' : 'wp-badge wp-badge-danger', text: it.titleHindiPresent ? t('bilingual_complete_hi') : '—' })),
          el('td', {}, el('span', { class: it.fullNotesHtmlPresent ? 'wp-badge wp-badge-ok' : 'wp-badge wp-badge-danger', text: it.fullNotesHtmlPresent ? t('bilingual_complete_hi') : '—' })),
          el('td', {}, el('span', { class: it.fullNotesHtmlEnPresent ? 'wp-badge wp-badge-ok' : 'wp-badge wp-badge-danger', text: it.fullNotesHtmlEnPresent ? t('bilingual_complete_en') : '—' })),
          el('td', {}, el('span', { class: it.overviewPresent ? 'wp-badge wp-badge-ok' : 'wp-badge wp-badge-danger', text: it.overviewPresent ? t('bilingual_complete_hi') : '—' })),
          el('td', { class: 'wp-tabular', style: 'text-align:center;' }, bilingualBadge(it.completionEnPct ?? 0, 'en')),
          el('td', { class: 'wp-tabular', style: 'text-align:center;' }, bilingualBadge(it.completionHiPct ?? 0, 'hi')),
          el('td', {}, missingHtml.length ? missingHtml : el('span', { class: 'wp-badge wp-badge-ok', text: t('content_checks_no_issues') }))
        );
        // Add kind badge to first cell.
        row.children[0].appendChild(el('span', { class: 'wp-badge wp-badge-sm', style: 'margin-left:6px;float:none;display:inline-block;' }, bilingualClassBadge(kind)));
        tbody.appendChild(row);
      }
      table.appendChild(tbody);
      tableWrap.appendChild(table);
      box.appendChild(tableWrap);
      const pg = el('div', { class: 'wp-stack' });
      renderPagination(pg, bilingualPage, data.meta ? data.meta.total : 0, BILINGUAL_PER_PAGE, (p) => { bilingualPage = p; loadContentBilingualReport(); });
      box.appendChild(pg);
    }

    // Missing-field report section.
    if (missingReport.length > 0) {
      box.appendChild(el('h3', { text: t('bilingual_missing_report') }));
      box.appendChild(el('p', { class: 'wp-muted', text: t('bilingual_missing_report_desc') }));
      const mWrap = el('div', { class: 'wp-table-wrap' });
      const mTable = el('table', { class: 'wp-table' });
      mTable.appendChild(el('thead', {}, el('tr', {},
        el('th', { text: t('bilingual_file') }),
        el('th', { text: t('bilingual_class') }),
        el('th', { text: t('bilingual_subject') }),
        el('th', { text: t('bilingual_chapter') }),
        el('th', { text: t('bilingual_missing') })
      )));
      const mtbody = el('tbody');
      for (const it of missingReport) {
        mtbody.appendChild(el('tr', {},
          el('td', { class: 'wp-tabular wp-code', text: it.file || '' }),
          el('td', { class: 'wp-tabular', text: it.class || '' }),
          el('td', { class: 'wp-tabular', text: `${it.subject || ''}${it.subjectEn ? ' · ' + it.subjectEn : ''}` }),
          el('td', { class: 'wp-tabular', text: String(it.chapterId || '') }),
          el('td', {}, (it.missingFields || []).map((f) => el('span', { class: 'wp-badge wp-badge-warn', style: 'font-size:11px;', text: f })))
        ));
      }
      mTable.appendChild(mtbody);
      mWrap.appendChild(mTable);
      box.appendChild(mWrap);
    }
  } catch (err) {
    clear(box);
    box.appendChild(renderErrorEmpty(t('bilingual_title'), err.message, loadContentBilingualReport));
    toast(err.message, 'error');
  }
}

// ---- 7.4 MCQ QA Report ----
let mcqQaPage = 1;
const MCQ_QA_PER_PAGE = 50;

const QA_ISSUE_LABELS = {
  missing_answer_key: 'Missing answer key',
  missing_explanation: 'Missing explanation',
  missing_difficulty: 'Missing difficulty',
  missing_topic: 'Missing topic mapping',
  duplicate_question: 'Duplicate question',
};

function qaIssueBadge(issueCode) {
  return el('span', { class: 'wp-badge wp-badge-warn', style: 'font-size:11px;margin:2px 4px 2px 0;', text: QA_ISSUE_LABELS[issueCode] || issueCode });
}

function qaPassBadge() {
  return el('span', { class: 'wp-badge wp-badge-ok', text: t('mcq_qa_fully_passed') });
}

async function loadContentMcqQaReport() {
  const box = document.getElementById('wpQaBox');
  const subjEl = document.getElementById('wpQaSubject');
  const clsEl = document.getElementById('wpQaClass');
  const issueBtn = document.querySelector('#wpQaIssueSeg .is-active');
  const qaIssue = issueBtn ? String(issueBtn.dataset.qaIssue || '') : '';
  if (!box) return;
  renderSkeletonCards(box, 3);
  try {
    const params = new URLSearchParams();
    if (subjEl && subjEl.value) params.set('subject', String(subjEl.value).trim());
    if (clsEl && clsEl.value) params.set('class', String(clsEl.value).trim());
    if (qaIssue !== '' && qaIssue !== 'all') params.set('qaIssue', qaIssue);
    params.set('page', String(mcqQaPage));
    params.set('limit', String(MCQ_QA_PER_PAGE));
    const data = await api(`/api/admin/content/mcqs/qa-report?${params.toString()}`);
    clear(box);
    const summary = data.summary || {};
    mcqQaPage = (data.meta && data.meta.page) || 1;

    // Summary strip.
    const strip = el('div', { class: 'wp-grid-4 wp-stack' },
      statCard(t('content_checks_summary_total'), summary.totalMcqs ?? 0, 'neutral'),
      statCard(t('mcq_qa_missing_answer_key'), summary.missingAnswerKey ?? 0, summary.missingAnswerKey > 0 ? 'danger' : 'ok'),
      statCard(t('mcq_qa_missing_explanation'), summary.missingExplanation ?? 0, summary.missingExplanation > 0 ? 'danger' : 'ok'),
      statCard(t('mcq_qa_missing_difficulty'), summary.missingDifficulty ?? 0, summary.missingDifficulty > 0 ? 'danger' : 'ok')
    );
    box.appendChild(strip);
    const strip2 = el('div', { class: 'wp-grid-4 wp-stack' },
      statCard(t('mcq_qa_missing_topic'), summary.missingTopic ?? 0, summary.missingTopic > 0 ? 'danger' : 'ok'),
      statCard(t('mcq_qa_duplicate'), summary.duplicates ?? 0, summary.duplicates > 0 ? 'warn' : 'ok'),
      statCard(t('mcq_qa_fully_passed'), summary.fullyQaPassed ?? 0, summary.fullyQaPassed > 0 ? 'ok' : 'neutral')
    );
    box.appendChild(strip2);

    // Filter bar.
    const filterBar = el('div', { class: 'wp-toolbar wp-stack', style: 'gap:8px; align-items:flex-start;' });
    const subjInput = el('input', {
      type: 'text', placeholder: 'Filter by subject (e.g. physics)', value: subjEl ? subjEl.value : '', style: 'min-width:170px;',
    });
    const clsInput = el('input', {
      type: 'text', placeholder: 'Filter by class (e.g. class12)', value: clsEl ? clsEl.value : '', style: 'min-width:130px;',
    });
    const issueSeg = el('div', { class: 'wp-seg', role: 'group', 'aria-label': 'QA issue filter' });
    const issues = [
      { label: t('content_checks_severity_all'), value: '' },
      { label: t('mcq_qa_missing_answer_key'), value: 'missing_answer_key' },
      { label: t('mcq_qa_missing_explanation'), value: 'missing_explanation' },
      { label: t('mcq_qa_missing_difficulty'), value: 'missing_difficulty' },
      { label: t('mcq_qa_missing_topic'), value: 'missing_topic' },
      { label: t('mcq_qa_duplicate'), value: 'duplicate_question' },
    ];
    for (const iss of issues) {
      const btn = el('button', {
        type: 'button',
        class: `wp-seg-btn${qaIssue === iss.value ? ' is-active' : ''}`,
        'data-qa-issue': iss.value,
        text: iss.label,
      });
      btn.addEventListener('click', () => {
        document.querySelectorAll('#wpQaIssueSeg [data-qa-issue]').forEach((b) => b.classList.toggle('is-active', b === btn));
        mcqQaPage = 1;
        loadContentMcqQaReport();
      });
      issueSeg.appendChild(btn);
    }
    const runBtn = el('button', { type: 'button', class: 'wp-btn wp-btn-sm wp-btn-primary', text: t('mcq_qa_run'), onclick: () => { mcqQaPage = 1; loadContentMcqQaReport(); } });
    filterBar.appendChild(el('span', { class: 'wp-muted', text: 'Subject:' }), subjInput);
    filterBar.appendChild(el('span', { class: 'wp-muted', text: 'Class:' }), clsInput);
    filterBar.appendChild(issueSeg);
    filterBar.appendChild(runBtn);
    subjInput.addEventListener('change', () => { mcqQaPage = 1; loadContentMcqQaReport(); });
    clsInput.addEventListener('change', () => { mcqQaPage = 1; loadContentMcqQaReport(); });
    box.appendChild(filterBar);

    const items = data.items || [];
    if (items.length === 0) {
      box.appendChild(renderEmpty('No MCQs found', 'No chapter MCQs match the selected filters. Try a different subject, class, or QA issue.'));
    } else {
      const tableWrap = el('div', { class: 'wp-table-wrap' });
      const table = el('table', { class: 'wp-table' });
      table.appendChild(el('thead', {}, el('tr', {},
        el('th', { text: 'MCQ ID' }),
        el('th', { text: 'Chapter' }),
        el('th', { text: 'Subject / Class' }),
        el('th', { text: 'Question (EN)' }),
        el('th', { text: 'QA Checks' }),
        el('th', { text: 'Tier / Difficulty' }),
        el('th', { text: 'Actions' })
      )));
      const tbody = el('tbody');
      for (const it of items) {
        const hasIssues = (it.issues || []).length > 0;
        const issueCells = (it.issues || []).map((code) => qaIssueBadge(code));
        const actions = el('div', { class: 'wp-toolbar', style: 'gap:4px;' });
        actions.appendChild(el('button', {
          type: 'button',
          class: 'wp-btn wp-btn-sm wp-btn-outline',
          'aria-label': `Approve ${it.mcqId}`,
          title: t('mcq_qa_approve'),
          onclick: () => doMcqQaAction(it.class, it.subjectId, it.chapterId, it.mcqId, 'approve'),
        }, svgIcon('check', 'wp-svg wp-svg-xs'), t('mcq_qa_approve')));
        actions.appendChild(el('button', {
          type: 'button',
          class: 'wp-btn wp-btn-sm wp-btn-outline',
          'aria-label': `Reject ${it.mcqId}`,
          title: t('mcq_qa_reject'),
          onclick: () => doMcqQaAction(it.class, it.subjectId, it.chapterId, it.mcqId, 'reject'),
        }, svgIcon('x', 'wp-svg wp-svg-xs'), t('mcq_qa_reject')));
        actions.appendChild(el('button', {
          type: 'button',
          class: 'wp-btn wp-btn-sm wp-btn-outline',
          'aria-label': `Flag ${it.mcqId}`,
          title: t('mcq_qa_flag'),
          onclick: () => doMcqQaAction(it.class, it.subjectId, it.chapterId, it.mcqId, 'flag'),
        }, svgIcon('alert', 'wp-svg wp-svg-xs'), t('mcq_qa_flag')));
        const row = el('tr', { class: hasIssues ? 'wp-row-warn' : '' },
          el('td', { class: 'wp-tabular wp-code', text: it.mcqId || '' }),
          el('td', { class: 'wp-tabular', text: `${it.chapterTitleEn || `Ch ${it.chapterId}`}` }),
          el('td', { class: 'wp-tabular', text: `${it.subjectId || ''} / ${it.class || ''}` }),
          el('td', {}, el('span', { class: 'wp-tabular', title: it.questionEn || '' }, it.questionEn || '')),
          el('td', {}, issueCells.length ? issueCells : qaPassBadge()),
          el('td', { class: 'wp-tabular', style: 'text-align:center;' }, `${it.tier || '—'} · ${it.difficulty || '—'}`),
          el('td', {}, actions)
        );
        tbody.appendChild(row);
      }
      table.appendChild(tbody);
      tableWrap.appendChild(table);
      box.appendChild(tableWrap);
      const pg = el('div', { class: 'wp-stack' });
      renderPagination(pg, mcqQaPage, data.meta ? data.meta.total : 0, MCQ_QA_PER_PAGE, (p) => { mcqQaPage = p; loadContentMcqQaReport(); });
      box.appendChild(pg);
    }
  } catch (err) {
    clear(box);
    box.appendChild(renderErrorEmpty(t('mcq_qa_title'), err.message, loadContentMcqQaReport));
    toast(err.message, 'error');
  }
}

async function doMcqQaAction(classId, subjectId, chapterId, mcqId, action) {
  let comment = '';
  if (action === 'reject' || action === 'flag') {
    comment = await askPrompt(`MCQ QA: ${action}`, t('mcq_qa_comment'), {
      placeholder: 'Reason / reviewer note',
      maxLength: 500,
      okLabel: action === 'reject' ? 'Reject' : 'Flag',
    });
    if (comment === null) return;
    if (String(comment).trim() === '') { toast('A comment is required for ' + action + '.', 'error'); return; }
  }
  const changeSummary = `MCQ QA: ${action}`;
  try {
    await api('/api/admin/content/mcqs/qa-action', {
      method: 'POST',
      body: { class: classId, subject: subjectId, chapterId: Number(chapterId), mcqId, action, comment, changeSummary },
    });
    toast(`MCQ ${mcqId} ${action}d.`, 'ok');
    loadContentMcqQaReport();
  } catch (err) {
    toast(err.message, 'error');
  }
}

function statCard(label, value, kind) {
  const kindClass = {
    ok: 'wp-badge wp-badge-ok',
    warn: 'wp-badge wp-badge-warn',
    danger: 'wp-badge wp-badge-danger',
    neutral: 'wp-badge wp-badge-neutral',
  }[kind] || 'wp-badge wp-badge-ok';
  return el('div', { class: 'wp-card wp-stack' },
    el('span', { class: 'wp-muted wp-tabular', text: label }),
    el('strong', { class: 'wp-kpi-val', text: String(value) }),
    el('span', { class: kindClass, text: kind === 'neutral' ? '' : String(value) })
  );
}

function renderIssueList(issues) {
  if (!issues || issues.length === 0) {
    return el('span', { class: 'wp-badge wp-badge-ok', text: t('content_checks_no_issues') });
  }
  const wrap = el('div', { class: 'wp-stack' });
  for (const it of issues) {
    const cls = it.severity === 'error' ? 'wp-badge wp-badge-danger' : 'wp-badge wp-badge-warn';
    wrap.appendChild(el('div', { class: 'wp-item', style: 'padding:2px 4px;' },
      el('span', { class: cls, text: it.code }),
      el('span', { class: 'wp-muted wp-tabular', text: it.message })
    ));
  }
  return wrap;
}

async function loadTools() {
  await Promise.allSettled([loadToolHealth(), loadAuditLogs(), loadContentChecks()]);
}

function bindReportsSettingsToolsEvents() {
  // Reports
  document.querySelectorAll('#wpReportFilterSeg [data-report-st]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById('wpReportFilter').value = btn.dataset.reportSt;
      document.querySelectorAll('#wpReportFilterSeg [data-report-st]').forEach((b) => b.classList.toggle('is-active', b === btn));
      ListState.save('reports', { status: btn.dataset.reportSt });
      loadReports();
    });
  });
  document.getElementById('wpReportLoadBtn')?.addEventListener('click', loadReports);

  // My Reports status filter buttons
  document.querySelectorAll('#wpMyReportsSeg [data-report-st]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#wpMyReportsSeg [data-report-st]').forEach((b) => b.classList.toggle('is-active', b === btn));
      loadMyReports(btn.dataset.reportSt);
    });
  });

  document.getElementById('wpReportCancelBtn')?.addEventListener('click', () => {
    document.getElementById('wpReportModalForm')?.reset();
    switchTab(allowedTabs.includes('my-reports') ? 'my-reports' : 'dashboard');
  });

  // Report submission form (sends JSON object expected by AdminController::submitReport)
  document.getElementById('wpReportModalForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = {
      targetType: String(fd.get('targetType') || 'mcq'),
      subjectId: String(fd.get('subjectId') || '').trim(),
      chapterId: Number(fd.get('chapterId') || 0) || 0,
      itemRef: String(fd.get('itemRef') || '').trim(),
      reason: String(fd.get('reason') || 'mistake').trim(),
      message: String(fd.get('message') || '').trim(),
    };
    try {
      const res = await api('/api/reports/submit', {
        method: 'POST',
        body: payload,
      });
      e.target.reset();
      toast('Report submitted. Report ID: ' + res.reportId, 'ok');
      switchTab(allowedTabs.includes('my-reports') ? 'my-reports' : 'dashboard');
    } catch (err) { toast(err.message, 'error'); }
  });

  // Flags & Settings
  document.getElementById('wpFlagsForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    try {
      await api('/api/admin/settings', {
        method: 'POST',
        body: {
          settings: {
            maintenance_mode: f.elements.maintenance_mode.checked ? '1' : '0',
            countdown_banner_enabled: f.elements.countdown_banner_enabled.checked ? '1' : '0',
            countdown_banner_text: f.elements.countdown_banner_text.value,
            countdown_banner_text_hi: f.elements.countdown_banner_text_hi?.value || '',
            countdown_target_date: f.elements.countdown_target_date?.value || '',
            default_theme: f.elements.default_theme?.value || 'system',
            guest_access_enabled: f.elements.guest_access_enabled.checked ? '1' : '0',
            default_cbt_tier: f.elements.default_cbt_tier.value,
            default_cbt_count: f.elements.default_cbt_count.value,
          },
        },
      });
      toast('Feature flags saved.', 'ok');
    } catch (err) { toast(err.message, 'error'); }
  });

  document.getElementById('wpSettingsForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    try {
      await api('/api/admin/settings', {
        method: 'POST',
        body: {
          settings: {
            site_title: f.elements.site_title.value,
            invite_base_url: f.elements.invite_base_url.value,
            site_logo: f.elements.site_logo?.value || '',
            site_favicon: f.elements.site_favicon?.value || '',
            default_language: f.elements.default_language?.value || 'hi',
            'EMAIL_FROM': f.elements['EMAIL_FROM']?.value || '',
            'EMAIL_FROM_NAME': f.elements['EMAIL_FROM_NAME']?.value || 'AbhyasOS',
            'EMAIL_ADMIN_NOTIFY': f.elements['EMAIL_ADMIN_NOTIFY']?.value || '',
            'EMAIL_SUBJECT_PREFIX': f.elements['EMAIL_SUBJECT_PREFIX']?.value || '[AbhyasOS]',
          },
        },
      });
      toast('Settings saved.', 'ok');
    } catch (err) { toast(err.message, 'error'); }
  });

  // FCM Send Button
  document.getElementById('wpFcmSendBtn')?.addEventListener('click', async () => {
    const form = document.getElementById('wpSettingsForm');
    const statusEl = document.getElementById('wpFcmStatus');
    const title = (document.getElementById('fcm_title')?.value || form?.elements['fcm_title']?.value || '').trim();
    const body = (document.getElementById('fcm_body')?.value || form?.elements['fcm_body']?.value || '').trim();
    const token = (document.getElementById('fcm_token')?.value || form?.elements['fcm_token']?.value || '').trim();
    const sendToTopic = Boolean(form?.elements['fcm_send_to_topic']?.checked || document.querySelector('input[name="fcm_send_to_topic"]')?.checked);
    const topic = (document.getElementById('fcm_topic')?.value || form?.elements['fcm_topic']?.value || '').trim();
    const setFcmStatus = (msg, isWarn = false) => {
      if (!statusEl) return;
      statusEl.textContent = msg;
      statusEl.style.color = isWarn ? 'var(--wp-danger, #b91c1c)' : 'var(--wp-ok, #059669)';
    };

    if (title === '' || body === '') {
      const msg = 'Title and body are required.';
      setFcmStatus(msg, true);
      toast(msg, 'error');
      return;
    }
    if (sendToTopic) {
      if (topic === '') {
        const msg = 'Topic is required when sending to a topic.';
        setFcmStatus(msg, true);
        toast(msg, 'error');
        return;
      }
    } else if (token === '') {
      const msg = 'FCM device token is required.';
      setFcmStatus(msg, true);
      toast(msg, 'error');
      return;
    }

    try {
      const payload = sendToTopic ? { title, body, topic } : { title, body, token };
      const data = await api('/api/fcm/send', {
        method: 'POST',
        body: payload,
      });
      const msg = data.message || 'Notification sent.';
      setFcmStatus(msg, false);
      toast(msg, 'ok');
    } catch (err) {
      const msg = err.message || 'Failed to send notification.';
      setFcmStatus(msg, true);
      toast(msg, 'error');
    }
  });

  // Tools Backup Export & Import (uses persistent session cookie or Bearer token)
  document.getElementById('wpExportBtn')?.addEventListener('click', async () => {
    try {
      const headers = authToken ? { Authorization: `Bearer ${authToken}` } : {};
      const res = await fetch('/api/admin/tools/export', { credentials: 'same-origin', headers });
      if (!res.ok) throw new Error(`Export failed (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'abhyasos-backup.json';
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
      toast('Backup downloaded.', 'ok');
    } catch (err) { toast(err.message, 'error'); }
  });

  document.getElementById('wpImportBackupBtn')?.addEventListener('click', async () => {
    const fileInput = document.getElementById('wpImportBackupFile');
    const file = fileInput?.files?.[0];
    if (!file) { toast('Choose a backup JSON file first.', 'error'); return; }
    let parsed;
    try {
      parsed = JSON.parse(await file.text());
    } catch (err) {
      toast(`Invalid JSON file: ${err.message}`, 'error');
      return;
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      toast('Invalid backup JSON file.', 'error');
      return;
    }
    let sections = [];
    let isLegacy = false;
    if (parsed.manifest && Array.isArray(parsed.manifest.sections)) {
      sections = parsed.manifest.sections.filter(s =>
        ['database', 'settings', 'notes_content', 'media', 'layouts', 'theme'].includes(s)
      );
    } else if (parsed.tables && typeof parsed.tables === 'object' && !Array.isArray(parsed.tables)) {
      isLegacy = true;
      sections = Object.keys(parsed.tables).filter(t =>
        ['users', 'role_permissions', 'site_settings', 'teams', 'content_reports', 'admin_audit_logs'].includes(t)
      );
    }
    if (sections.length === 0) {
      toast('Invalid backup JSON: no restorable sections found.', 'error');
      return;
    }
    const selected = new Set(sections);
    const ok = await showBackupPreviewDialog(parsed, isLegacy, sections, selected);
    if (!ok) return;
    const sel = Array.from(selected);
    try {
      const res = isLegacy
        ? await api('/api/admin/tools/import', { method: 'POST', body: { tables: parsed.tables } })
        : await api('/api/admin/tools/import', { method: 'POST', body: { backup: parsed, sections: sel } });
      if (fileInput) fileInput.value = '';
      const imp = res.imported || {};
      const parts = Object.entries(imp).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`);
      toast(`Restored${parts.length ? ' — ' + parts.join(', ') : ''}.`, 'ok');
      loadTools();
    } catch (err) { toast(err.message, 'error'); }
  });

  // ----- Backup preview / selective restore dialog -----
  const BACKUP_SECTION_LABELS = {
    database: t('tools_section_database'),
    settings: t('tools_section_settings'),
    layouts: t('tools_section_layouts'),
    theme: t('tools_section_theme'),
    notes_content: t('tools_section_notes_content'),
    media: t('tools_section_media'),
  };

  function backupSectionCount(parsed, sec) {
    if (sec === 'database') {
      const db = parsed.database || {};
      const per = Object.entries(db).map(([t, r]) => `${t}: ${Array.isArray(r) ? r.length : 0}`).join(', ');
      const total = Object.values(db).reduce((s, r) => s + (Array.isArray(r) ? r.length : 0), 0);
      return `${total} rows${per ? ' (' + per + ')' : ''}`;
    }
    if (sec === 'settings') return `${Object.keys(parsed.settings || {}).length} settings`;
    if (sec === 'layouts') return '1 layout';
    if (sec === 'theme') return `${Object.keys(parsed.theme || {}).length} theme keys`;
    if (sec === 'notes_content') return `${Object.keys(parsed.notes_content || {}).length} files`;
    if (sec === 'media') return `${(parsed.media || []).length} files`;
    return '';
  }

  function showBackupPreviewDialog(parsed, isLegacy, sections, selectedSet) {
    const host = document.createElement('div');
    host.innerHTML = `
      <div class="wp-modal" id="wpBackupPreviewModal" role="dialog" aria-modal="true" aria-label="${t('tools_preview_title')}">
        <div class="wp-modal-backdrop" data-close-modal="wpBackupPreviewModal"></div>
        <div class="wp-modal-card">
          <div class="wp-modal-head">
            <h2>${t('tools_preview_title')}</h2>
            <button type="button" class="wp-modal-close" data-close-modal="wpBackupPreviewModal">${svgIcon('x').outerHTML}</button>
          </div>
          <div class="wp-stack" style="max-height:340px;overflow:auto;border:1px solid var(--wp-border,#e5e7ea);border-radius:8px;padding:10px;">
            ${sections.map(sec => {
              const checked = selectedSet.has(sec) ? 'checked' : '';
              return `<label class="wp-check" style="display:flex;align-items:center;gap:10px;padding:6px 4px;">
                <input type="checkbox" data-section="${escHtml(sec)}" ${checked} />
                <span style="flex:1;"><strong>${escHtml(BACKUP_SECTION_LABELS[sec] || sec)}</strong><br/><span class="wp-muted" style="font-size:12.5px;">${escHtml(backupSectionCount(parsed, sec))}</span></span>
              </label>`;
            }).join('')}
            ${isLegacy ? '<p class="wp-muted" style="font-size:12.5px;">Legacy backup: all available tables will be restored.</p>' : ''}
          </div>
          <div class="wp-modal-foot">
            <button type="button" class="wp-btn wp-btn-ghost" data-close-modal="wpBackupPreviewModal">${t('users_cancel')}</button>
            <button type="button" class="wp-btn wp-btn-danger" id="wpBackupPreviewConfirm">${t('tools_preview_confirm')}</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(host);
    const modal = host.firstElementChild;
    const close = () => {
      modal.remove();
    };
    return new Promise((resolve) => {
      const apply = () => {
        modal.querySelectorAll('input[data-section]').forEach((cb) => {
          if (cb.checked) selectedSet.add(cb.dataset.section);
          else selectedSet.delete(cb.dataset.section);
        });
        close();
        resolve(true);
      };
      const cancel = () => { close(); resolve(false); };
      modal.querySelectorAll('[data-close-modal="wpBackupPreviewModal"]').forEach((b) => { b.addEventListener('click', cancel); });
      document.getElementById('wpBackupPreviewConfirm')?.addEventListener('click', apply);
    });
  }

  // Content Quality Checks (sub-phase 7.1)
  document.getElementById('wpChecksRunBtn')?.addEventListener('click', () => {
    checksPage = 1;
    loadContentChecks();
  });
  document.querySelectorAll('#wpChecksSeveritySeg [data-checks-sev]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#wpChecksSeveritySeg [data-checks-sev]').forEach((b) => b.classList.toggle('is-active', b === btn));
      ListState.save('content_checks', { severity: btn.dataset.checksSev });
      checksPage = 1;
      loadContentChecks();
    });
  });
  document.getElementById('wpChecksSubject')?.addEventListener('change', () => { checksPage = 1; loadContentChecks(); });
  document.getElementById('wpChecksClass')?.addEventListener('change', () => { checksPage = 1; loadContentChecks(); });

  // MCQ QA Report (sub-phase 7.4)
  document.getElementById('wpQaRunBtn')?.addEventListener('click', () => { mcqQaPage = 1; loadContentMcqQaReport(); });
  document.querySelectorAll('#wpQaIssueSeg [data-qa-issue]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#wpQaIssueSeg [data-qa-issue]').forEach((b) => b.classList.toggle('is-active', b === btn));
      mcqQaPage = 1;
      loadContentMcqQaReport();
    });
  });
  document.getElementById('wpQaSubject')?.addEventListener('change', () => { mcqQaPage = 1; loadContentMcqQaReport(); });
  document.getElementById('wpQaClass')?.addEventListener('change', () => { mcqQaPage = 1; loadContentMcqQaReport(); });

  function escHtml(str) {
    const d = document.createElement('div');
    d.textContent = str;
    return d.innerHTML;
  }
}
