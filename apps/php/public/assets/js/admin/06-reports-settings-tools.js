// ---- 7. Reports ----
async function loadReports() {
  const st = document.getElementById('wpReportFilter').value;
  const box = document.getElementById('wpReportsBox');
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
              loadReports();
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
    hb.appendChild(el('p', { class: 'wp-muted wp-tabular', text: `PHP ${h.phpVersion} · ${h.dbDriver} · SQLite ${Math.round((h.sqliteSizeBytes || 0) / 1024)} KB` }));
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
        el('table', { class: 'wp-table' },
          el('thead', {}, el('tr', {}, el('th', { text: t('tools_audit_when') }), el('th', { text: t('tools_audit_actor') }), el('th', { text: t('tools_audit_action') }), el('th', { text: t('tools_audit_target') }))),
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

async function loadTools() {
  await Promise.allSettled([loadToolHealth(), loadAuditLogs()]);
}

function bindReportsSettingsToolsEvents() {
  // Reports
  document.querySelectorAll('#wpReportFilterSeg [data-report-st]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById('wpReportFilter').value = btn.dataset.reportSt;
      document.querySelectorAll('#wpReportFilterSeg [data-report-st]').forEach((b) => b.classList.toggle('is-active', b === btn));
      loadReports();
    });
  });
  document.getElementById('wpReportLoadBtn')?.addEventListener('click', loadReports);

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
          },
        },
      });
      toast('Settings saved.', 'ok');
    } catch (err) { toast(err.message, 'error'); }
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
    if (!parsed || typeof parsed !== 'object' || !parsed.tables || typeof parsed.tables !== 'object') {
      toast('Invalid backup JSON: missing "tables" object.', 'error');
      return;
    }
    askConfirm(
      'Restore from Backup JSON?',
      'This will import settings, custom roles, teams, and report statuses from the selected file.',
      'Restore Backup',
      async () => {
        try {
          const res = await api('/api/admin/tools/import', { method: 'POST', body: { tables: parsed.tables } });
          if (fileInput) fileInput.value = '';
          const imp = res.imported || {};
          toast(`Restored: ${imp.site_settings ?? 0} settings, ${imp.role_permissions ?? 0} roles, ${imp.teams ?? 0} teams, ${imp.content_reports ?? 0} reports.`, 'ok');
          loadTools();
        } catch (err) { toast(err.message, 'error'); }
      }
    );
  });
}
