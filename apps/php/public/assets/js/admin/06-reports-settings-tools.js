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
            el('span', { class: badgeClass, text: r.status.charAt(0).toUpperCase() + r.status.slice(1) }),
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
    ff.elements.maintenance_mode.checked = s.maintenance_mode === '1';
    ff.elements.countdown_banner_enabled.checked = s.countdown_banner_enabled !== '0';
    ff.elements.countdown_banner_text.value = s.countdown_banner_text || '';
    ff.elements.guest_access_enabled.checked = s.guest_access_enabled !== '0';
    ff.elements.default_cbt_tier.value = s.default_cbt_tier || 'board';
    ff.elements.default_cbt_count.value = s.default_cbt_count || '15';
    const sf = document.getElementById('wpSettingsForm');
    sf.elements.site_title.value = s.site_title || 'AbhyasOS';
    sf.elements.invite_base_url.value = s.invite_base_url || window.location.origin;
  } catch (err) { toast(err.message, 'error'); }
}

// ---- 9. Tools & Backup ----
async function loadTools() {
  const hb = document.getElementById('wpHealthTable');
  const ab = document.getElementById('wpAuditTable');
  renderSkeletonRows(hb, 3);
  renderSkeletonRows(ab, 4);
  try {
    const h = await api('/api/admin/tools/health');
    clear(hb);
    hb.appendChild(el('p', { class: 'wp-muted wp-tabular', text: `PHP ${h.phpVersion} · ${h.dbDriver} · SQLite ${Math.round((h.sqliteSizeBytes || 0) / 1024)} KB` }));
    for (const f of (h.dataFiles || [])) {
      hb.appendChild(el('div', { class: 'wp-item' },
        el('code', { class: 'wp-code', text: f.file }),
        el('span', { class: f.present ? 'wp-badge wp-badge-ok' : 'wp-badge wp-badge-danger', text: f.present ? 'Present' : 'Missing' })
      ));
    }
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
          el('thead', {}, el('tr', {}, el('th', { text: 'When' }), el('th', { text: 'Actor' }), el('th', { text: 'Action' }), el('th', { text: 'Target' }))),
          tbody
        )
      ));
    }
  } catch (err) {
    clear(hb);
    clear(ab);
    hb.appendChild(renderErrorEmpty('हेल्थ चेक विफल', err.message, loadTools));
    ab.appendChild(renderErrorEmpty('ऑडिट लॉग लोड नहीं हुए', err.message, loadTools));
    toast(err.message, 'error');
  }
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
      await api('/api/admin/settings', { method: 'POST', body: { settings: { site_title: f.elements.site_title.value, invite_base_url: f.elements.invite_base_url.value } } });
      toast('Settings saved.', 'ok');
    } catch (err) { toast(err.message, 'error'); }
  });

  // Tools Backup (uses persistent session cookie or Bearer token)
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
}
