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

  if (mfaSaveBtn && !mfaSaveBtn.dataset.bound) {
    mfaSaveBtn.dataset.bound = '1';
    mfaSaveBtn.addEventListener('click', async () => {
      mfaSaveBtn.disabled = true;
      try {
        const res = await api('/api/admin/staff/mfa/toggle', {
          method: 'POST',
          body: { enable: mfaToggle.checked, method: 'totp' },
        });
        const secretBase32 = res?.mfa?.secretBase32 ? ` Setup key (Base32): ${res.mfa.secretBase32}` : '';
        statusBox.textContent = mfaToggle.checked
          ? `Two-factor (TOTP) enabled — a TOTP app will be required on next sign-in.${secretBase32}`
          : 'Two-factor (TOTP) disabled.';
        toast(mfaToggle.checked ? 'MFA enabled.' : 'MFA disabled.', 'ok');
      } catch (err) { toast(err.message, 'error'); } finally { mfaSaveBtn.disabled = false; }
    });
  }

  // Idle timeout
  try {
    const it = await api('/api/admin/staff/idle-timeout');
    if (it && it.idleTimeoutMinutes != null) idleInput.value = it.idleTimeoutMinutes;
  } catch (err) { /* keep default */ }

  if (idleSaveBtn && !idleSaveBtn.dataset.bound) {
    idleSaveBtn.dataset.bound = '1';
    idleSaveBtn.addEventListener('click', async () => {
      idleSaveBtn.disabled = true;
      try {
        await api('/api/admin/settings', { method: 'POST', body: { settings: { admin_idle_timeout_minutes: String(idleInput.value) } } });
        toast('Idle timeout saved.', 'ok');
      } catch (err) { toast(err.message, 'error'); } finally { idleSaveBtn.disabled = false; }
    });
  }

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

  if (revokeOthersBtn && !revokeOthersBtn.dataset.bound) {
    revokeOthersBtn.dataset.bound = '1';
    revokeOthersBtn.addEventListener('click', () => {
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
  }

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

// ---- 9.2 Access Reviews ----
let selectedAccessPresetKey = '';
let cachedStaffGrants = [];
let accessReviewsSeq = 0;

async function loadAccessReviews() {
  const reqSeq = ++accessReviewsSeq;
  const presetsBox = document.getElementById('wpPresetsList');
  const grantsBox = document.getElementById('wpGrantsList');
  const reviewsBox = document.getElementById('wpReviewsList');
  const decisionsBox = document.getElementById('wpReviewDecisionsBox');
  const applyPresetBtn = document.getElementById('wpBtnApplyPreset');
  const setExpiryBtn = document.getElementById('wpBtnSetExpiry');
  const clearExpiryBtn = document.getElementById('wpBtnClearExpiry');
  const newReviewBtn = document.getElementById('wpBtnNewReview');
  const refreshReviewsBtn = document.getElementById('wpBtnRefreshReviews');
  if (!presetsBox || !grantsBox || !reviewsBox) return;

  async function renderPresets() {
    if (!presetsBox.children.length) {
      presetsBox.appendChild(el('div', { class: 'wp-muted', text: 'Loading presets…' }));
    }
    try {
      const data = await api('/api/admin/access/presets');
      if (reqSeq !== accessReviewsSeq) return;
      clear(presetsBox);
      const presets = Array.isArray(data.presets) ? data.presets : [];
      if (!selectedAccessPresetKey && presets[0]) selectedAccessPresetKey = presets[0].role_key;
      if (!presets.length) {
        presetsBox.appendChild(renderEmpty('No presets available', 'Built-in least-privilege presets appear here.'));
        return;
      }
      presets.forEach((pr) => {
        const active = pr.role_key === selectedAccessPresetKey;
        const btn = el('button', {
          type: 'button',
          class: `wp-item wp-stack${active ? ' is-active' : ''}`,
          style: `width:100%;text-align:left;cursor:pointer;${active ? 'border-color:var(--wp-primary);background:var(--wp-primary-soft);' : ''}`,
          onclick: () => {
            selectedAccessPresetKey = pr.role_key;
            renderPresets();
          },
        },
          el('div', { class: 'wp-row' },
            el('strong', { class: 'wp-item-title', text: pr.display_name || pr.role_key }),
            el('span', { class: 'wp-badge wp-badge-neutral', text: pr.role_key })
          ),
          el('p', { class: 'wp-muted', text: pr.description || '' }),
          el('span', { class: 'wp-muted wp-code', text: (pr.capabilities || []).join(', ') })
        );
        presetsBox.appendChild(btn);
      });
    } catch (err) {
      if (reqSeq !== accessReviewsSeq) return;
      clear(presetsBox);
      presetsBox.appendChild(renderErrorEmpty('Presets failed', err.message, renderPresets));
    }
  }

  async function renderGrants() {
    clear(grantsBox);
    try {
      const data = await api('/api/admin/access/grants');
      const all = Array.isArray(data.grants) ? data.grants : [];
      cachedStaffGrants = all;
      const staffOnly = all.filter((g) => g.is_staff);
      if (!staffOnly.length) {
        grantsBox.appendChild(renderEmpty('No staff grants', 'Staff role assignments appear here.'));
        return;
      }
      staffOnly.slice(0, 30).forEach((g) => {
        const expText = g.grant_expires_at
          ? `${g.grant_expired ? 'Expired' : 'Expires'}: ${g.grant_expires_at}`
          : 'Permanent grant';
        grantsBox.appendChild(el('div', { class: 'wp-item' },
          el('div', { class: 'wp-item-main' },
            el('span', { class: 'wp-item-title', text: `#${g.id} ${g.name} (${g.email})` }),
            el('span', { class: 'wp-muted', text: `${g.role} · ${expText}` })
          ),
          el('button', {
            type: 'button',
            class: 'wp-btn wp-btn-sm',
            text: 'Select',
            onclick: () => {
              const applyIn = document.getElementById('wpApplyPresetUser');
              const expIn = document.getElementById('wpExpiryUserId');
              if (applyIn) applyIn.value = String(g.id);
              if (expIn) expIn.value = String(g.id);
            },
          })
        ));
      });
    } catch (err) {
      grantsBox.appendChild(renderErrorEmpty('Grants failed', err.message, renderGrants));
    }
  }

  async function openReviewDecisions(reviewId) {
    if (!decisionsBox) return;
    clear(decisionsBox);
    try {
      const data = await api(`/api/admin/access/reviews/${reviewId}/decisions`);
      const items = Array.isArray(data.decisions) ? data.decisions : [];
      const rev = data.review || {};
      decisionsBox.appendChild(el('div', { class: 'wp-row' },
        el('strong', { text: `Review #${reviewId}: ${rev.title || ''} (${rev.status || 'open'})` }),
        rev.status === 'open' ? el('button', {
          type: 'button',
          class: 'wp-btn wp-btn-sm wp-btn-primary',
          text: 'Complete Review',
          onclick: async () => {
            try {
              await api(`/api/admin/access/reviews/${reviewId}/complete`, { method: 'POST', body: { status: 'completed' } });
              toast('Access review completed.', 'ok');
              await renderReviews();
              clear(decisionsBox);
            } catch (e) { toast(e.message, 'error'); }
          },
        }) : null
      ));
      items.forEach((d) => {
        const actions = el('div', { class: 'wp-toolbar' });
        if (rev.status === 'open') {
          ['confirm', 'revoke', 'defer'].forEach((dec) => {
            actions.appendChild(el('button', {
              type: 'button',
              class: `wp-btn wp-btn-sm${d.decision === dec ? ' wp-btn-primary' : ''}`,
              text: dec.charAt(0).toUpperCase() + dec.slice(1),
              onclick: async () => {
                try {
                  await api(`/api/admin/access/reviews/${reviewId}/decision`, {
                    method: 'POST',
                    body: { userId: d.userId, decision: dec },
                  });
                  toast(`Recorded "${dec}" for ${d.name}.`, 'ok');
                  openReviewDecisions(reviewId);
                } catch (e) { toast(e.message, 'error'); }
              },
            }));
          });
        }
        decisionsBox.appendChild(el('div', { class: 'wp-item' },
          el('div', { class: 'wp-item-main' },
            el('span', { class: 'wp-item-title', text: `${d.name} (${d.email})` }),
            el('span', { class: 'wp-muted', text: `Role: ${d.currentRole} · Decision: ${d.decision || 'pending'}` })
          ),
          actions
        ));
      });
    } catch (err) {
      decisionsBox.appendChild(renderErrorEmpty('Decisions failed', err.message, () => openReviewDecisions(reviewId)));
    }
  }

  async function renderReviews() {
    clear(reviewsBox);
    try {
      const data = await api('/api/admin/access/reviews');
      const reviews = Array.isArray(data.reviews) ? data.reviews : [];
      if (!reviews.length) {
        reviewsBox.appendChild(renderEmpty('No access reviews yet', 'Click "New Access Review" to start a review cycle.'));
        return;
      }
      reviews.forEach((r) => {
        reviewsBox.appendChild(el('div', { class: 'wp-item' },
          el('div', { class: 'wp-item-main' },
            el('span', { class: 'wp-item-title', text: r.title }),
            el('span', { class: 'wp-muted', text: `${r.status} · ${r.decision_count} decisions · Started ${r.started_at}` })
          ),
          el('button', {
            type: 'button',
            class: 'wp-btn wp-btn-sm',
            text: 'Review',
            onclick: () => openReviewDecisions(r.id),
          })
        ));
      });
    } catch (err) {
      reviewsBox.appendChild(renderErrorEmpty('Reviews failed', err.message, renderReviews));
    }
  }

  if (applyPresetBtn && !applyPresetBtn.dataset.bound) {
    applyPresetBtn.dataset.bound = '1';
    applyPresetBtn.addEventListener('click', async () => {
      const raw = (document.getElementById('wpApplyPresetUser')?.value || '').trim().toLowerCase();
      if (!raw || !selectedAccessPresetKey) { toast('Pick a preset and enter a user ID or email.', 'error'); return; }
      const matched = cachedStaffGrants.find((g) => String(g.id) === raw || g.email.toLowerCase() === raw);
      const userId = matched ? matched.id : Number(raw);
      if (!userId) { toast('User not found.', 'error'); return; }
      try {
        await api('/api/admin/access/presets/apply', {
          method: 'POST',
          body: { userId, role_key: selectedAccessPresetKey },
        });
        toast(`Applied preset ${selectedAccessPresetKey} to user #${userId}.`, 'ok');
        renderGrants();
      } catch (err) { toast(err.message, 'error'); }
    });
  }

  const updateExpiry = async (clearVal) => {
    const rawId = (document.getElementById('wpExpiryUserId')?.value || '').trim();
    const userId = Number(rawId);
    const matched = cachedStaffGrants.find((g) => g.id === userId);
    const roleKey = matched?.role || '';
    const expiresAt = clearVal ? '' : (document.getElementById('wpExpiryDate')?.value || '').trim();
    if (!userId || !roleKey) { toast('Select a staff user ID first.', 'error'); return; }
    if (!clearVal && !expiresAt) { toast('Enter expiry timestamp (YYYY-MM-DD HH:MM).', 'error'); return; }
    try {
      await api('/api/admin/access/grants/expiry', {
        method: 'POST',
        body: { userId, role_key: roleKey, expiresAt },
      });
      toast(clearVal ? 'Grant expiry cleared.' : 'Grant expiry updated.', 'ok');
      renderGrants();
    } catch (err) { toast(err.message, 'error'); }
  };

  if (setExpiryBtn && !setExpiryBtn.dataset.bound) {
    setExpiryBtn.dataset.bound = '1';
    setExpiryBtn.addEventListener('click', () => updateExpiry(false));
  }
  if (clearExpiryBtn && !clearExpiryBtn.dataset.bound) {
    clearExpiryBtn.dataset.bound = '1';
    clearExpiryBtn.addEventListener('click', () => updateExpiry(true));
  }
  if (newReviewBtn && !newReviewBtn.dataset.bound) {
    newReviewBtn.dataset.bound = '1';
    newReviewBtn.addEventListener('click', async () => {
      const title = await askPrompt('New Access Review', 'Enter a title for this access review cycle:', {
        placeholder: `Quarterly Review ${new Date().toISOString().slice(0, 10)}`,
        okLabel: 'Create Review',
      });
      if (!title) return;
      try {
        await api('/api/admin/access/reviews', { method: 'POST', body: { title, scope: 'all_staff' } });
        toast('Access review cycle created.', 'ok');
        renderReviews();
      } catch (err) { toast(err.message, 'error'); }
    });
  }
  if (refreshReviewsBtn && !refreshReviewsBtn.dataset.bound) {
    refreshReviewsBtn.dataset.bound = '1';
    refreshReviewsBtn.addEventListener('click', () => { renderPresets(); renderGrants(); renderReviews(); });
  }

  await Promise.allSettled([renderPresets(), renderGrants(), renderReviews()]);
}
