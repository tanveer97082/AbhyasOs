// ---- AI Console (Personal BYO Key + Super Admin Global & Exam Cron) ----
let aiState = {
  isSuperAdmin: false,
  scope: 'personal',
  presets: [],
  personal: {},
  global: {},
  wired: false,
};

function renderAiScopeForm() {
  const cfg = aiState.scope === 'global' ? (aiState.global || {}) : (aiState.personal || {});
  const baseUrlEl = document.getElementById('wpAiBaseUrl');
  const modelEl = document.getElementById('wpAiModelInput');
  const presetEl = document.getElementById('wpAiModelPreset');
  const keyEl = document.getElementById('wpAiApiKey');
  const keyStatusEl = document.getElementById('wpAiKeyStatus');
  const globalOnlyEl = document.getElementById('wpAiGlobalOnlyFields');
  const geminiEl = document.getElementById('wpAiGeminiKey');
  const geminiStatusEl = document.getElementById('wpAiGeminiStatus');
  const autoPubEl = document.getElementById('wpAiAutoPublish');

  if (baseUrlEl) baseUrlEl.value = cfg.base_url || '';
  if (modelEl) modelEl.value = cfg.model || '';
  if (presetEl) presetEl.value = aiState.presets.some((p) => p.id === cfg.model) ? cfg.model : '';
  if (keyEl) keyEl.value = '';
  if (keyStatusEl) {
    keyStatusEl.textContent = cfg.has_key
      ? `(Configured: ${cfg.key_mask || '••••'})`
      : '(Not set)';
  }
  if (globalOnlyEl) globalOnlyEl.hidden = aiState.scope !== 'global';
  if (geminiEl) geminiEl.value = '';
  if (geminiStatusEl) {
    geminiStatusEl.textContent = cfg.has_gemini_key
      ? `(Configured: ${cfg.gemini_key_mask || '••••'})`
      : '(Not set)';
  }
  if (autoPubEl) autoPubEl.checked = Boolean(cfg.auto_publish);

  document.querySelectorAll('#wpAiScopeSeg [data-ai-scope]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.aiScope === aiState.scope);
  });
}

function wireAiConsoleEvents() {
  if (aiState.wired) return;
  aiState.wired = true;

  document.querySelectorAll('#wpAiScopeSeg [data-ai-scope]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.aiScope;
      if (target === 'global' && !aiState.isSuperAdmin) return;
      aiState.scope = target;
      renderAiScopeForm();
    });
  });

  const presetEl = document.getElementById('wpAiModelPreset');
  const modelEl = document.getElementById('wpAiModelInput');
  if (presetEl && modelEl) {
    presetEl.addEventListener('change', () => {
      if (presetEl.value) modelEl.value = presetEl.value;
    });
  }

  document.querySelectorAll('[data-ai-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pEl = document.getElementById('wpAiPrompt');
      if (pEl) pEl.value = btn.dataset.aiPreset || '';
    });
  });

  const settingsForm = document.getElementById('wpAiSettingsForm');
  if (settingsForm) {
    settingsForm.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      try {
        const payload = {
          scope: aiState.scope,
          base_url: document.getElementById('wpAiBaseUrl')?.value.trim() || '',
          model: document.getElementById('wpAiModelInput')?.value.trim() || '',
          api_key: document.getElementById('wpAiApiKey')?.value.trim() || '',
        };
        if (aiState.scope === 'global') {
          payload.gemini_api_key = document.getElementById('wpAiGeminiKey')?.value.trim() || '';
          payload.auto_publish = Boolean(document.getElementById('wpAiAutoPublish')?.checked);
        }
        const res = await api('/api/admin/ai/settings', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        if (aiState.scope === 'global') aiState.global = res.settings || {};
        else aiState.personal = res.settings || {};
        renderAiScopeForm();
        toast('AI settings saved.', 'ok');
      } catch (err) {
        toast(err.message || 'Failed to save AI settings', 'error');
      }
    });
  }

  const cronBtn = document.getElementById('wpAiCronBtn');
  if (cronBtn) {
    cronBtn.addEventListener('click', async () => {
      cronBtn.disabled = true;
      try {
        const res = await api('/api/admin/ai/cron-run', { method: 'POST', body: '{}' });
        const outEl = document.getElementById('wpAiOutput');
        const provEl = document.getElementById('wpAiProviderLabel');
        if (provEl) provEl.textContent = `(Exam Cron — ${res.feed_count || 0} live notices)`;
        if (outEl) outEl.value = res.log || 'Cron finished.';
        toast(`Exam cron completed (${res.feed_count || 0} live notices)`, 'ok');
      } catch (err) {
        toast(err.message || 'Exam cron failed', 'error');
      } finally {
        cronBtn.disabled = false;
      }
    });
  }

  const runForm = document.getElementById('wpAiRunForm');
  if (runForm) {
    runForm.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const prompt = document.getElementById('wpAiPrompt')?.value.trim() || '';
      if (!prompt) return;
      const runBtn = document.getElementById('wpAiRunBtn');
      const outEl = document.getElementById('wpAiOutput');
      const provEl = document.getElementById('wpAiProviderLabel');
      if (runBtn) runBtn.disabled = true;
      if (outEl) outEl.value = 'Running...';
      try {
        const res = await api('/api/admin/ai/run', {
          method: 'POST',
          body: JSON.stringify({
            prompt,
            scope: aiState.scope,
            model: document.getElementById('wpAiModelInput')?.value.trim() || '',
          }),
        });
        if (provEl) provEl.textContent = `(${res.provider || res.scope})`;
        if (outEl) outEl.value = res.output || '';
        const titleEl = document.getElementById('wpAiNoticeTitle');
        const sumEl = document.getElementById('wpAiNoticeSummary');
        if (titleEl && !titleEl.value && res.output) {
          const lines = res.output.split('\n').map((s) => s.trim()).filter(Boolean);
          if (lines[0]) titleEl.value = lines[0].slice(0, 140);
          if (lines[1] && sumEl && !sumEl.value) sumEl.value = lines[1].slice(0, 260);
        }
        toast('AI response ready.', 'ok');
      } catch (err) {
        if (outEl) outEl.value = err.message || 'AI run failed.';
        toast(err.message || 'AI run failed', 'error');
      } finally {
        if (runBtn) runBtn.disabled = false;
      }
    });
  }

  const pubForm = document.getElementById('wpAiPublishNoticeForm');
  if (pubForm) {
    pubForm.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      try {
        const res = await api('/api/admin/ai/publish-notice', {
          method: 'POST',
          body: JSON.stringify({
            title: document.getElementById('wpAiNoticeTitle')?.value.trim() || '',
            summary: document.getElementById('wpAiNoticeSummary')?.value.trim() || '',
            target_exam: document.getElementById('wpAiNoticeTarget')?.value || 'all',
            category: document.getElementById('wpAiNoticeCat')?.value || 'exam_notice',
            priority: document.getElementById('wpAiNoticePriority')?.value || 'high',
            url: document.getElementById('wpAiNoticeUrl')?.value.trim() || '',
          }),
        });
        pubForm.reset();
        toast(`Popup notification published (${res.count || 0} active)`, 'ok');
      } catch (err) {
        toast(err.message || 'Failed to publish notice', 'error');
      }
    });
  }
}

async function loadAiConsole() {
  wireAiConsoleEvents();
  try {
    const res = await api('/api/admin/ai/settings');
    aiState.isSuperAdmin = Boolean(res.is_super_admin);
    aiState.presets = Array.isArray(res.presets) ? res.presets : [];
    aiState.personal = res.personal || {};
    aiState.global = res.global || {};
    if (aiState.isSuperAdmin && !aiState.personal.has_key) {
      aiState.scope = 'global';
    }

    const globalBtn = document.getElementById('wpAiGlobalScopeBtn');
    const cronBtn = document.getElementById('wpAiCronBtn');
    const pubWrap = document.getElementById('wpAiPublishWrap');
    if (globalBtn) globalBtn.hidden = !aiState.isSuperAdmin;
    if (cronBtn) cronBtn.hidden = !aiState.isSuperAdmin;
    if (pubWrap) pubWrap.hidden = !aiState.isSuperAdmin;

    const presetEl = document.getElementById('wpAiModelPreset');
    if (presetEl) {
      presetEl.innerHTML = '<option value="">-- Pick preset or enter custom --</option>'
        + aiState.presets.map((p) => `<option value="${esc(p.id)}">${esc(p.label)}</option>`).join('');
    }
    renderAiScopeForm();
  } catch (err) {
    toast(err.message || 'Unable to load AI settings', 'error');
  }
}
