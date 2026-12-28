// ---- 11.5 Staff Account Protection (Phase 9.1) ----
async function loadSecurity() {
  const statusBox = document.getElementById('secMfaStatus');
  const mfaToggle = document.getElementById('secMfaToggle');
  const mfaSaveBtn = document.getElementById('secMfaSaveBtn');
  const idleInput = document.getElementById('secIdleMinutes');
  const idleSaveBtn = document.getElementById('secIdleSaveBtn');
  const sessionsList = document.getElementById('secSessionsList');
  const alertsList = document.getElementById('secAlertsList');
  const revokeOthersBtn = document.getElementById('secRevokeOthersBtn');

  // MFA state
  try {
    const mfa = await api('/api/admin/staff/mfa');
    if (mfa && mfa.mfa) {
      mfaToggle.checked = !!mfa.mfa.enabled;
      statusBox.textContent = mfa.mfa.enabled
        ? 'Two-factor (TOTP) is enrolled for your account.'
        : 'Two-factor (TOTP) is not enrolled.';
    }
  } catch (err) {
    statusBox.textContent = 'Could not load MFA status: ' + err.message;
  }

  mfaSaveBtn?.addEventListener('click', async () => {
    mfaSaveBtn.disabled = true;
    try {
      await api('/api/admin/staff/mfa/toggle', {
        method: 'POST',
        body: { enable: mfaToggle.checked, method: 'totp' },
      });
      statusBox.textContent = mfaToggle.checked
        ? 'Two-factor (TOTP) enabled — a TOTP app will be required on next sign-in.'
        : 'Two-factor (TOTP) disabled.';
      toast(mfaToggle.checked ? 'MFA enabled.' : 'MFA disabled.', 'ok');
    } catch (err) { toast(err.message, 'error'); } finally { mfaSaveBtn.disabled = false; }
  });

  // Idle timeout
  try {
    const it = await api('/api/admin/staff/idle-timeout');
    if (it && it.idleTimeoutMinutes != null) idleInput.value = it.idleTimeoutMinutes;
  } catch (err) { /* keep default */ }

  idleSaveBtn?.addEventListener('click', async () => {
    idleSaveBtn.disabled = true;
    try {
      await api('/api/admin/settings', { method: 'POST', body: { admin_idle_timeout_minutes: String(idleInput.value) } });
      toast('Idle timeout saved.', 'ok');
    } catch (err) { toast(err.message, 'error'); } finally { idleSaveBtn.disabled = false; }
  });

  // Sessions
  async function renderSessions() {
    if (!sessionsList) return;
    clear(sessionsList);
    try {
      const data = await api('/api/admin/staff/sessions');
      const sessions = Array.isArray(data.sessions) ? data.sessions : [];
      if (!sessions.length) {
        sessionsList.appendChild(renderEmpty('No active sessions', 'Sign in on a device to see it here.'));
        return;
      }
      for (const s of sessions) {
        const row = el('div', { class: 'wp-item wp-stack' },
          el('div', { class: 'wp-item-main' },
            el('div', { class: 'wp-item-title', text: s.device_name || 'Unknown Device' }),
            el('span', { class: 'wp-muted wp-tabular', text: `${s.user_agent ? s.user_agent.slice(0, 60) : ''} · ${s.ip_hash ? s.ip_hash.slice(0, 12) : ''}` }),
            el('div', { class: 'wp-item-title wp-muted', text: `Last seen: ${s.last_seen_at || '—'} · Created: ${s.created_at || '—'}` })
          ),
          el('div', { class: 'wp-toolbar' },
            s.is_current
              ? el('span', { class: 'wp-badge wp-badge-ok', text: 'Current session' })
              : el('button', {
                  type: 'button',
                  class: 'wp-btn wp-btn-sm wp-btn-danger',
                  onclick: async () => {
                    try {
                      await api('/api/admin/staff/sessions/revoke', { method: 'POST', body: { sessionId: s.id } });
                      toast('Session revoked.', 'ok');
                      renderSessions();
                    } catch (e) { toast(e.message, 'error'); }
                  },
                  text: 'Revoke'
                })
          )
        );
        sessionsList.appendChild(row);
      }
    } catch (err) {
      sessionsList.appendChild(renderErrorEmpty('Sessions not loaded', err.message, renderSessions));
    }
  }

  revokeOthersBtn?.addEventListener('click', () => {
    askConfirm(
      'Revoke Other Sessions',
      'Revoke all other active sessions for your account? You will stay signed in on this device.',
      'Revoke',
      async () => {
        revokeOthersBtn.disabled = true;
        try {
          await api('/api/admin/staff/sessions/revoke', { method: 'POST', body: { revokeAllOthers: true } });
          toast('All other sessions revoked.', 'ok');
          renderSessions();
        } catch (err) { toast(err.message, 'error'); } finally { revokeOthersBtn.disabled = false; }
      }
    );
  });

  renderSessions();

  // Login alerts
  async function renderAlerts() {
    if (!alertsList) return;
    clear(alertsList);
    try {
      const data = await api('/api/admin/staff/alerts');
      const alerts = Array.isArray(data.alerts) ? data.alerts : [];
      if (!alerts.length) {
        alertsList.appendChild(renderEmpty('No login alerts', 'Sign-in alerts will appear here.'));
        return;
      }
      for (const a of alerts) {
        const row = el('div', { class: 'wp-item wp-stack' },
          el('div', { class: 'wp-item-main' },
            el('div', { class: 'wp-item-title', text: `${a.event} · ${a.device_name || 'Unknown device'}` }),
            el('span', { class: 'wp-muted wp-tabular', text: `${a.ip_hash ? a.ip_hash.slice(0, 12) : ''} · ${a.occurred_at || '—'}` })
          ),
          el('div', { class: 'wp-toolbar' },
            a.acknowledged
              ? el('span', { class: 'wp-badge wp-badge-ok', text: 'Acknowledged' })
              : el('button', {
                  type: 'button',
                  class: 'wp-btn wp-btn-sm wp-btn-primary',
                  onclick: async () => {
                    try {
                      await api('/api/admin/staff/alerts/ack', { method: 'POST', body: { alertId: Number(a.id) } });
                      toast('Alert acknowledged.', 'ok');
                      renderAlerts();
                    } catch (e) { toast(e.message, 'error'); }
                  },
                  text: 'Acknowledge'
                })
          )
        );
        alertsList.appendChild(row);
      }
    } catch (err) {
      alertsList.appendChild(renderErrorEmpty('Alerts not loaded', err.message, renderAlerts));
    }
  }
  renderAlerts();
}
