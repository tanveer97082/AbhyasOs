// ---------------- OpenCode BYO-API-Key, AI Online Class & Selected-Class Offline Manager ----------------
const OPENCODE_STORAGE_KEY = 'abhyas_opencode_cfg';
const OFFLINE_CLASS_CACHE = 'abhyasos-offline-class-v1';
const OFFLINE_META_KEY = 'abhyas_offline_class_meta';

const OPENCODE_PRESETS = {
  opencode_zen: {
    id: 'opencode_zen',
    label: 'OpenCode Zen',
    baseUrl: 'https://opencode.ai/zen/v1',
    defaultModel: 'qwen3-coder',
    useRelayFirst: true,
  },
  openrouter: {
    id: 'openrouter',
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'deepseek/deepseek-r1:free',
    useRelayFirst: false,
  },
  gemini: {
    id: 'gemini',
    label: 'Google Gemini (OpenAI API)',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    defaultModel: 'gemini-2.5-flash',
    useRelayFirst: false,
  },
  openai: {
    id: 'openai',
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    useRelayFirst: false,
  },
  groq: {
    id: 'groq',
    label: 'Groq (Ultra-Fast)',
    baseUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'llama-3.3-70b-versatile',
    useRelayFirst: false,
  },
  custom: {
    id: 'custom',
    label: 'Custom HTTPS Endpoint',
    baseUrl: '',
    defaultModel: '',
    useRelayFirst: false,
  },
};

function readOpenCodeConfig() {
  const def = {
    enabled: false,
    providerId: 'opencode_zen',
    baseUrl: 'https://opencode.ai/zen/v1',
    model: 'qwen3-coder',
    apiKey: '',
    preferOnline: true,
  };
  try {
    const raw = localStorage.getItem(OPENCODE_STORAGE_KEY);
    if (!raw) return def;
    const p = JSON.parse(raw);
    if (!p || typeof p !== 'object') return def;
    const preset = OPENCODE_PRESETS[p.providerId] || OPENCODE_PRESETS.opencode_zen;
    return {
      enabled: Boolean(p.enabled),
      providerId: preset.id,
      baseUrl: typeof p.baseUrl === 'string' && p.baseUrl.trim() ? p.baseUrl.trim() : preset.baseUrl,
      model: typeof p.model === 'string' && p.model.trim() ? p.model.trim() : preset.defaultModel,
      apiKey: typeof p.apiKey === 'string' ? p.apiKey.trim() : '',
      preferOnline: p.preferOnline !== false,
    };
  } catch {
    return def;
  }
}

function saveOpenCodeConfig(cfg) {
  const cur = readOpenCodeConfig();
  const preset = OPENCODE_PRESETS[cfg.providerId] || OPENCODE_PRESETS[cur.providerId] || OPENCODE_PRESETS.opencode_zen;
  const cleanUrl = String(cfg.baseUrl ?? cur.baseUrl ?? '').trim().replace(/\/+$/, '');
  if (cleanUrl && !/^https:\/\//i.test(cleanUrl)) {
    throw new Error(medium === 'hi' ? 'Base URL https:// से शुरू होना चाहिए।' : 'Base URL must start with https://');
  }
  const next = {
    enabled: Boolean(cfg.enabled),
    providerId: preset.id,
    baseUrl: cleanUrl,
    model: String(cfg.model ?? cur.model ?? '').trim(),
    apiKey: cfg.clearKey ? '' : (cfg.apiKey && String(cfg.apiKey).trim() ? String(cfg.apiKey).trim() : cur.apiKey),
    preferOnline: cfg.preferOnline !== false,
  };
  try { localStorage.setItem(OPENCODE_STORAGE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  return next;
}

function maskKeyString(key) {
  const k = String(key || '').trim();
  if (!k) return medium === 'hi' ? 'सेट नहीं' : 'Not set';
  if (k.length <= 4) return '••••';
  return `••••${k.slice(-4)}`;
}

function extractOpenAiContent(data) {
  const raw = data?.choices?.[0]?.message?.content;
  if (typeof raw === 'string') return raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  if (Array.isArray(raw)) {
    return raw.map((x) => (x && typeof x.text === 'string' ? x.text : '')).filter(Boolean).join('\n')
      .replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  }
  return '';
}

async function sendOpenCodeChat({ messages, systemPrompt = '', temperature = 0.35, maxTokens = 1200 }) {
  const cfg = readOpenCodeConfig();
  if (!cfg.enabled) throw new Error(medium === 'hi' ? 'OpenCode Online AI बंद है।' : 'OpenCode Online AI is disabled.');
  if (!cfg.apiKey) throw new Error(medium === 'hi' ? 'कृपया अपनी OpenCode / AI API Key जोड़ें।' : 'Please add your OpenCode / AI API key.');
  if (!cfg.model) throw new Error(medium === 'hi' ? 'Model ID आवश्यक है।' : 'Model ID is required.');
  if (!/^https:\/\//i.test(cfg.baseUrl)) throw new Error('HTTPS Base URL is required.');

  const fullMessages = [];
  if (systemPrompt) fullMessages.push({ role: 'system', content: systemPrompt });
  for (const m of (messages || []).slice(-14)) {
    fullMessages.push({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || '') });
  }

  const preset = OPENCODE_PRESETS[cfg.providerId] || OPENCODE_PRESETS.custom;
  const started = Date.now();

  async function callViaRelay() {
    const res = await fetch('/api/ai/opencode-chat', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
      },
      body: JSON.stringify({
        baseUrl: cfg.baseUrl,
        model: cfg.model,
        apiKey: cfg.apiKey,
        messages: fullMessages,
        temperature,
        maxTokens,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.ok) {
      throw new Error(data?.error || `HTTP ${res.status}`);
    }
    return { text: String(data.reply || ''), model: cfg.model, latencyMs: data.latencyMs || (Date.now() - started) };
  }

  async function callDirect() {
    const clean = cfg.baseUrl.replace(/\/+$/, '');
    const endpoint = clean.toLowerCase().endsWith('/chat/completions') ? clean : `${clean}/chat/completions`;
    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${cfg.apiKey}`,
    };
    if (clean.includes('openrouter.ai')) {
      headers['HTTP-Referer'] = 'https://abhyasos.dpdns.org';
      headers['X-Title'] = 'AbhyasOS';
    }
    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({ model: cfg.model, messages: fullMessages, temperature, max_tokens: maxTokens }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data?.error?.message || data?.message || `HTTP ${res.status}`;
      throw new Error(msg);
    }
    const text = extractOpenAiContent(data);
    if (!text) throw new Error('Provider returned an empty reply.');
    return { text, model: cfg.model, latencyMs: Date.now() - started };
  }

  if (preset.useRelayFirst) {
    return callViaRelay();
  }
  try {
    return await callDirect();
  } catch (err) {
    // Browser CORS / network fallback through allowlisted stateless relay if applicable
    if (cfg.providerId !== 'custom' && err instanceof TypeError) {
      return callViaRelay();
    }
    throw err;
  }
}

window.AbhyasOpenCode = {
  PRESETS: OPENCODE_PRESETS,
  readConfig: readOpenCodeConfig,
  saveConfig: saveOpenCodeConfig,
  sendChat: sendOpenCodeChat,
  maskKey: maskKeyString,
  isReady: () => {
    const c = readOpenCodeConfig();
    return Boolean(c.enabled && c.apiKey && /^https:\/\//i.test(c.baseUrl) && c.model);
  },
};

function resolveSelectedClassTrack() {
  const fromUser = currentUser && currentUser.student_class ? currentUser.student_class : '';
  const fromSwitcher = document.getElementById('quickClassSwitcher')?.value || '';
  const fromSelected = typeof readSelectedClass === 'function' ? readSelectedClass() : '';
  const fromSsr = document.body?.dataset?.ssrClass || '';
  const fromProfile = typeof readProfile === 'function' ? readProfile()?.studentClass : '';
  const fromProfileForm = document.querySelector('#profileForm select[name="studentClass"]')?.value || '';
  return fromSelected || fromUser || fromSwitcher || fromSsr || fromProfile || fromProfileForm || 'class12';
}

function formatBytesWeb(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

// ---------------- Settings Extensions (Theme Accent, Selected-Class Offline, Storage, OpenCode) ----------------
function initSettingsExtensions() {
  const isHi = medium === 'hi';
  // 1. Custom Accent Picker
  const accentColorInput = document.getElementById('webAccentColorInput');
  let curAccent = '';
  try { curAccent = localStorage.getItem('abhyas_accent') || ''; } catch { /* ignore */ }
  if (typeof applyCustomAccent === 'function') applyCustomAccent(curAccent, false);
  if (accentColorInput && /^#[0-9a-f]{6}$/i.test(curAccent)) {
    accentColorInput.value = curAccent;
  }
  document.querySelectorAll('.accent-chip[data-accent]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = btn.dataset.accent || '';
      if (accentColorInput && /^#[0-9a-f]{6}$/i.test(val)) accentColorInput.value = val;
      if (typeof applyCustomAccent === 'function') applyCustomAccent(val, true);
      toast(val ? (isHi ? `एक्सेंट रंग लागू: ${val}` : `Accent updated: ${val}`) : (isHi ? 'थीम का डिफ़ॉल्ट रंग बहाल' : 'Reset to theme default accent'), 'info');
    });
  });
  accentColorInput?.addEventListener('change', (e) => {
    const val = String(e.target.value || '').trim();
    if (typeof applyCustomAccent === 'function') applyCustomAccent(val, true);
    toast(isHi ? `कस्टम रंग लागू: ${val}` : `Custom accent applied: ${val}`, 'info');
  });

  // 2. Selected Class Complete Offline Mode & Browser Storage Management
  const classLabelEl = document.getElementById('webOfflineClassLabel');
  const packBadgeEl = document.getElementById('webOfflinePackBadge');
  const subTextEl = document.getElementById('webOfflineClassSub');
  const downloadBtn = document.getElementById('webOfflineDownloadBtn');
  const cancelBtn = document.getElementById('webOfflineCancelBtn');
  const progressWrap = document.getElementById('webOfflineProgressWrap');
  const progressBar = document.getElementById('webOfflineProgressBar');
  const progressText = document.getElementById('webOfflineProgressText');
  const storageSummaryEl = document.getElementById('webStorageSummary');
  const stOfflineEl = document.getElementById('stOfflineCount');
  const stTempEl = document.getElementById('stTempCacheCount');
  const stUsageEl = document.getElementById('stEstimatedUsage');
  const clearTempBtn = document.getElementById('webClearTempCacheBtn');
  const clearOfflineBtn = document.getElementById('webClearOfflinePackBtn');

  let offlineAbort = null;

  async function refreshStorageAndOfflineUi() {
    const clsTrack = resolveSelectedClassTrack();
    if (classLabelEl && typeof getClassLabel === 'function') {
      classLabelEl.textContent = getClassLabel(clsTrack);
    }
    let offlineKeysCount = 0;
    let tempKeysCount = 0;
    if ('caches' in window) {
      try {
        const offCache = await caches.open(OFFLINE_CLASS_CACHE);
        offlineKeysCount = (await offCache.keys()).length;
        const dataCache = await caches.open('abhyasos-data-v1');
        const pagesCache = await caches.open('abhyasos-pages-v3');
        tempKeysCount = (await dataCache.keys()).length + (await pagesCache.keys()).length;
      } catch { /* ignore */ }
    }

    let meta = null;
    try { meta = JSON.parse(localStorage.getItem(OFFLINE_META_KEY) || 'null'); } catch { /* ignore */ }
    if (packBadgeEl) {
      if (offlineKeysCount > 0 && meta?.class === clsTrack) {
        packBadgeEl.textContent = isHi ? 'ऑफ़लाइन तैयार' : 'OFFLINE READY';
        packBadgeEl.className = 'badge is-ok';
      } else if (offlineKeysCount > 0) {
        packBadgeEl.textContent = isHi ? 'आंशिक' : 'SAVED';
        packBadgeEl.className = 'badge';
      } else {
        packBadgeEl.textContent = isHi ? 'सेव नहीं' : 'NOT SAVED';
        packBadgeEl.className = 'badge';
      }
    }
    if (subTextEl && offlineKeysCount > 0 && meta?.class === clsTrack) {
      subTextEl.textContent = isHi
        ? `${meta.label || clsTrack} की ${offlineKeysCount} फ़ाइलें व पेज ऑफ़लाइन उपलब्ध हैं।`
        : `${offlineKeysCount} files & study pages saved offline for ${meta.label || clsTrack}.`;
    }

    if (stOfflineEl) stOfflineEl.textContent = isHi ? `${offlineKeysCount} फ़ाइलें` : `${offlineKeysCount} files`;
    if (stTempEl) stTempEl.textContent = isHi ? `${tempKeysCount} एंट्रीज़` : `${tempKeysCount} entries`;

    if (navigator.storage?.estimate) {
      try {
        const est = await navigator.storage.estimate();
        const used = formatBytesWeb(est.usage || 0);
        const quota = est.quota ? formatBytesWeb(est.quota) : '--';
        if (stUsageEl) stUsageEl.textContent = used;
        if (storageSummaryEl) {
          storageSummaryEl.textContent = isHi
            ? `कुल उपयोग: ${used} (सीमा ${quota}) · ऑफ़लाइन और अस्थायी कैश अलग-अलग प्रबंधित हैं`
            : `Used: ${used} of ${quota} · Manage offline class pack and temp cache independently`;
        }
      } catch { /* ignore */ }
    } else if (storageSummaryEl) {
      storageSummaryEl.textContent = isHi
        ? `ऑफ़लाइन फ़ाइलें: ${offlineKeysCount} · कैश एंट्रीज़: ${tempKeysCount}`
        : `Offline files: ${offlineKeysCount} · Cache entries: ${tempKeysCount}`;
    }
  }

  document.querySelector('#profileForm select[name="studentClass"]')?.addEventListener('change', refreshStorageAndOfflineUi);
  document.getElementById('quickClassSwitcher')?.addEventListener('change', refreshStorageAndOfflineUi);
  window.addEventListener('abhyas:profile', refreshStorageAndOfflineUi);
  window.addEventListener('abhyas:auth', refreshStorageAndOfflineUi);
  window.addEventListener('abhyas:class', refreshStorageAndOfflineUi);

  downloadBtn?.addEventListener('click', async () => {
    if (!('caches' in window)) {
      toast(isHi ? 'यह ब्राउज़र ऑफ़लाइन कैश स्टोरेज सपोर्ट नहीं करता।' : 'Browser Cache Storage is unavailable here.', 'error');
      return;
    }
    const clsTrack = resolveSelectedClassTrack();
    if (offlineAbort) offlineAbort.abort();
    offlineAbort = new AbortController();
    const { signal } = offlineAbort;

    downloadBtn.disabled = true;
    if (cancelBtn) cancelBtn.hidden = false;
    if (progressWrap) progressWrap.hidden = false;
    if (progressBar) progressBar.style.width = '5%';
    if (progressText) progressText.textContent = isHi ? 'क्लास मेटाडेटा प्राप्त हो रहा है…' : 'Resolving class syllabus manifest…';

    try {
      const manifest = await api(`/api/offline/manifest?class=${encodeURIComponent(clsTrack)}`, { signal });
      const urls = [...(manifest.pages || []), ...(manifest.apis || [])];
      if (!urls.length) throw new Error('No offline URLs found for selected class.');

      const offCache = await caches.open(OFFLINE_CLASS_CACHE);
      let done = 0;
      let failed = 0;
      const total = urls.length;
      const concurrency = 6;
      let cursor = 0;

      async function worker() {
        while (cursor < urls.length) {
          if (signal.aborted) return;
          const idx = cursor++;
          const u = urls[idx];
          try {
            const resp = await fetch(u, { signal, credentials: 'same-origin' });
            if (resp && resp.ok && resp.status === 200) {
              await offCache.put(u, resp.clone());
            } else {
              failed++;
            }
          } catch (err) {
            if (err && err.name === 'AbortError') throw err;
            failed++;
          } finally {
            done++;
            const pct = Math.min(100, Math.round((done / total) * 100));
            if (progressBar) progressBar.style.width = `${pct}%`;
            if (progressText) {
              progressText.textContent = isHi
                ? `${done}/${total} फ़ाइलें सेव हो गईं (${pct}%)`
                : `Saved ${done}/${total} files (${pct}%)`;
            }
          }
        }
      }

      await Promise.all(Array.from({ length: Math.min(concurrency, urls.length) }, () => worker()));
      if (signal.aborted) return;

      const label = isHi ? (manifest.classLabelHi || clsTrack) : (manifest.classLabel || clsTrack);
      try {
        localStorage.setItem(OFFLINE_META_KEY, JSON.stringify({
          class: clsTrack,
          label,
          savedCount: done - failed,
          totalCount: total,
          updatedAt: Date.now(),
        }));
      } catch { /* ignore */ }

      toast(
        isHi
          ? `${label} की ${done - failed} फ़ाइलें ऑफ़लाइन सेव हो गईं!`
          : `Saved ${done - failed} offline files for ${label}!`,
        'ok'
      );
    } catch (err) {
      if (err && err.name === 'AbortError') {
        toast(isHi ? 'डाउनलोड रद्द किया गया।' : 'Offline download cancelled.', 'info');
      } else {
        toast(err?.message || (isHi ? 'ऑफ़लाइन डाउनलोड विफल रहा।' : 'Offline download failed.'), 'error');
      }
    } finally {
      downloadBtn.disabled = false;
      if (cancelBtn) cancelBtn.hidden = true;
      await refreshStorageAndOfflineUi();
    }
  });

  cancelBtn?.addEventListener('click', () => {
    if (offlineAbort) offlineAbort.abort();
  });

  clearTempBtn?.addEventListener('click', async () => {
    if ('caches' in window) {
      await Promise.all([
        caches.delete('abhyasos-data-v1').catch(() => false),
        caches.delete('abhyasos-pages-v3').catch(() => false),
      ]);
    }
    toast(isHi ? 'अस्थायी कैश साफ़ हो गया (ऑफ़लाइन क्लास सुरक्षित है)।' : 'Temporary cache cleared (Offline Class kept safe).', 'ok');
    refreshStorageAndOfflineUi();
  });

  clearOfflineBtn?.addEventListener('click', async () => {
    if ('caches' in window) {
      await caches.delete(OFFLINE_CLASS_CACHE).catch(() => false);
    }
    try { localStorage.removeItem(OFFLINE_META_KEY); } catch { /* ignore */ }
    if (progressWrap) progressWrap.hidden = true;
    toast(isHi ? 'ऑफ़लाइन क्लास पैक हटा दिया गया।' : 'Offline class pack removed.', 'info');
    refreshStorageAndOfflineUi();
  });

  // 3. OpenCode Online AI Setup inside Settings
  const ocProvSel = document.getElementById('webOcProvider');
  const ocModelIn = document.getElementById('webOcModel');
  const ocUrlIn = document.getElementById('webOcBaseUrl');
  const ocKeyIn = document.getElementById('webOcApiKey');
  const ocKeyMask = document.getElementById('webOcKeyMask');
  const ocEnabledCheck = document.getElementById('webOcEnabled');
  const ocPreferCheck = document.getElementById('webOcPreferOnline');
  const ocSaveBtn = document.getElementById('webOcSaveBtn');
  const ocTestBtn = document.getElementById('webOcTestBtn');
  const ocClearBtn = document.getElementById('webOcClearBtn');
  const ocBadge = document.getElementById('settingsOpenCodeBadge');
  const ocSub = document.getElementById('settingsOpenCodeSub');

  function syncSettingsOpenCodeUi() {
    const cfg = readOpenCodeConfig();
    if (ocProvSel) ocProvSel.value = cfg.providerId;
    if (ocModelIn) ocModelIn.value = cfg.model;
    if (ocUrlIn) ocUrlIn.value = cfg.baseUrl;
    if (ocKeyMask) ocKeyMask.textContent = maskKeyString(cfg.apiKey);
    if (ocEnabledCheck) ocEnabledCheck.checked = cfg.enabled;
    if (ocPreferCheck) ocPreferCheck.checked = cfg.preferOnline;
    const ready = window.AbhyasOpenCode.isReady();
    if (ocBadge) {
      ocBadge.textContent = ready ? (isHi ? 'कनेक्टेड' : 'READY') : (isHi ? 'सेटअप' : 'SETUP');
      ocBadge.className = ready ? 'badge is-ok' : 'badge';
    }
    if (ocSub) {
      const pLabel = OPENCODE_PRESETS[cfg.providerId]?.label || 'OpenCode';
      ocSub.textContent = ready
        ? `${pLabel} · ${cfg.model} (${maskKeyString(cfg.apiKey)})`
        : (isHi ? 'ऑनलाइन AI क्लास के लिए अपनी OpenCode / OpenRouter / Gemini Key जोड़ें' : 'Add your own OpenCode Zen, OpenRouter, Gemini, OpenAI, or Groq key');
    }
  }

  ocProvSel?.addEventListener('change', () => {
    const preset = OPENCODE_PRESETS[ocProvSel.value];
    if (preset && preset.id !== 'custom') {
      if (ocUrlIn) ocUrlIn.value = preset.baseUrl;
      if (ocModelIn && preset.defaultModel) ocModelIn.value = preset.defaultModel;
    }
  });

  function readOpenCodeFormInputs(clearKey = false) {
    return saveOpenCodeConfig({
      enabled: ocEnabledCheck ? ocEnabledCheck.checked : true,
      providerId: ocProvSel?.value || 'opencode_zen',
      baseUrl: ocUrlIn?.value || '',
      model: ocModelIn?.value || '',
      apiKey: ocKeyIn?.value || '',
      clearKey,
      preferOnline: ocPreferCheck ? ocPreferCheck.checked : true,
    });
  }

  ocSaveBtn?.addEventListener('click', () => {
    try {
      const saved = readOpenCodeFormInputs(false);
      if (ocKeyIn) ocKeyIn.value = '';
      if (saved.apiKey && !saved.enabled && ocEnabledCheck) {
        ocEnabledCheck.checked = true;
        saveOpenCodeConfig({ ...saved, enabled: true });
      }
      syncSettingsOpenCodeUi();
      setStatus('webOcStatus', isHi ? 'OpenCode सेटिंग्स इस ब्राउज़र में सेव हो गईं।' : 'OpenCode settings saved locally in this browser.', 'ok');
      toast(isHi ? 'OpenCode सेटिंग्स सेव हो गईं।' : 'OpenCode settings saved.', 'ok');
    } catch (err) {
      setStatus('webOcStatus', err.message, 'error');
    }
  });

  ocTestBtn?.addEventListener('click', async () => {
    try {
      const saved = readOpenCodeFormInputs(false);
      if (ocKeyIn) ocKeyIn.value = '';
      if (!saved.enabled) {
        saveOpenCodeConfig({ ...saved, enabled: true });
      }
      syncSettingsOpenCodeUi();
      ocTestBtn.disabled = true;
      setStatus('webOcStatus', isHi ? 'OpenCode कनेक्शन जाँचा जा रहा है…' : 'Testing OpenCode API connection…');
      const reply = await sendOpenCodeChat({
        messages: [{ role: 'user', content: 'Reply with: AbhyasOS OpenCode Connected' }],
        systemPrompt: 'Reply in one short line.',
        temperature: 0,
        maxTokens: 48,
      });
      setStatus('webOcStatus', `✅ Connected (${reply.latencyMs} ms · ${reply.model}): ${reply.text.slice(0, 80)}`, 'ok');
    } catch (err) {
      setStatus('webOcStatus', `❌ ${err.message}`, 'error');
    } finally {
      if (ocTestBtn) ocTestBtn.disabled = false;
    }
  });

  ocClearBtn?.addEventListener('click', () => {
    saveOpenCodeConfig({ ...readOpenCodeConfig(), clearKey: true, enabled: false });
    if (ocKeyIn) ocKeyIn.value = '';
    syncSettingsOpenCodeUi();
    setStatus('webOcStatus', isHi ? 'API key हटा दी गई।' : 'API key cleared from this browser.', 'info');
  });

  syncSettingsOpenCodeUi();
  refreshStorageAndOfflineUi();
}

// ---------------- Interactive AI Online Class (/ai-class) ----------------
function initAiClass() {
  const classSel = document.getElementById('aiClassSelect');
  const subjSel = document.getElementById('aiSubjectSelect');
  const chSel = document.getElementById('aiChapterSelect');
  const msgBox = document.getElementById('aiClassMessages');
  const form = document.getElementById('aiClassComposerForm');
  const promptIn = document.getElementById('aiClassPromptInput');
  const sendBtn = document.getElementById('aiClassSendBtn');
  const ctxHint = document.getElementById('aiClassContextHint');
  const engineBadge = document.getElementById('aiClassEngineBadge');
  const keyTitle = document.getElementById('aiClassKeyTitle');
  const quickKeyBtn = document.getElementById('aiClassQuickKeyBtn');
  const setupBtn = document.getElementById('aiClassSetupBtn');
  const resetBtn = document.getElementById('aiClassResetBtn');

  if (!classSel || !subjSel || !chSel || !msgBox || !form || !promptIn) return;

  const modal = document.getElementById('openCodeConfigModal');
  const modalClose = document.getElementById('openCodeModalClose');
  const ocProv = document.getElementById('ocProviderSelect');
  const ocModel = document.getElementById('ocModelInput');
  const ocUrl = document.getElementById('ocBaseUrlInput');
  const ocKey = document.getElementById('ocApiKeyInput');
  const ocMask = document.getElementById('ocKeyMaskLabel');
  const ocEn = document.getElementById('ocEnabledCheck');
  const ocPref = document.getElementById('ocPreferOnlineCheck');
  const ocSave = document.getElementById('ocSaveBtn');
  const ocTest = document.getElementById('ocTestBtn');
  const ocClear = document.getElementById('ocClearKeyBtn');

  let activeMode = 'lecture';
  let history = [];
  let cachedChapterData = null;

  const activeCls = resolveSelectedClassTrack();
  if (Array.from(classSel.options).some((o) => o.value === activeCls)) {
    classSel.value = activeCls;
  }

  function syncAiClassEngineUi() {
    const isHi = medium === 'hi';
    const ready = window.AbhyasOpenCode.isReady();
    const cfg = readOpenCodeConfig();
    if (engineBadge) {
      engineBadge.textContent = ready
        ? `OpenCode (${cfg.model})`
        : (isHi ? 'ऑफ़लाइन NCERT ट्यूटर' : 'Offline NCERT Tutor');
      engineBadge.className = ready ? 'badge is-ok' : 'badge badge-spark';
    }
    if (keyTitle) {
      keyTitle.textContent = ready
        ? (isHi ? `ऑनलाइन AI क्लास सक्रिय · ${cfg.model}` : `Online AI Class Active · ${cfg.model}`)
        : (isHi ? 'फ़ुल AI क्लास के लिए OpenCode / OpenRouter / Gemini API key जोड़ें' : 'Add your OpenCode / OpenRouter / Gemini API key for full online classes');
    }
    if (quickKeyBtn) {
      quickKeyBtn.textContent = ready ? (isHi ? 'Key बदलें' : 'Edit Key') : (isHi ? 'Key जोड़ें' : 'Add Key');
    }
  }

  function openOcModal() {
    if (!modal) return;
    const cfg = readOpenCodeConfig();
    if (ocProv) ocProv.value = cfg.providerId;
    if (ocModel) ocModel.value = cfg.model;
    if (ocUrl) ocUrl.value = cfg.baseUrl;
    if (ocKey) ocKey.value = '';
    if (ocMask) ocMask.textContent = maskKeyString(cfg.apiKey);
    if (ocEn) ocEn.checked = cfg.enabled || !cfg.apiKey;
    if (ocPref) ocPref.checked = cfg.preferOnline;
    setStatus('ocModalStatus', '');
    modal.hidden = false;
    if (typeof activateFocusTrap === 'function') activateFocusTrap(modal, { initialFocus: ocProv, onClose: closeOcModal });
  }

  function closeOcModal() {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    if (typeof deactivateFocusTrap === 'function') deactivateFocusTrap(modal);
  }

  ocProv?.addEventListener('change', () => {
    const preset = OPENCODE_PRESETS[ocProv.value];
    if (preset && preset.id !== 'custom') {
      if (ocUrl) ocUrl.value = preset.baseUrl;
      if (ocModel && preset.defaultModel) ocModel.value = preset.defaultModel;
    }
  });
  quickKeyBtn?.addEventListener('click', openOcModal);
  setupBtn?.addEventListener('click', openOcModal);
  modalClose?.addEventListener('click', closeOcModal);
  modal?.addEventListener('click', (e) => { if (e.target === modal) closeOcModal(); });

  ocSave?.addEventListener('click', () => {
    try {
      saveOpenCodeConfig({
        enabled: ocEn ? ocEn.checked : true,
        providerId: ocProv?.value || 'opencode_zen',
        baseUrl: ocUrl?.value || '',
        model: ocModel?.value || '',
        apiKey: ocKey?.value || '',
        preferOnline: ocPref ? ocPref.checked : true,
      });
      syncAiClassEngineUi();
      closeOcModal();
      toast(medium === 'hi' ? 'OpenCode सेटअप लागू हो गया!' : 'OpenCode configured!', 'ok');
    } catch (err) {
      setStatus('ocModalStatus', err.message, 'error');
    }
  });

  ocTest?.addEventListener('click', async () => {
    try {
      saveOpenCodeConfig({
        enabled: true,
        providerId: ocProv?.value || 'opencode_zen',
        baseUrl: ocUrl?.value || '',
        model: ocModel?.value || '',
        apiKey: ocKey?.value || '',
        preferOnline: true,
      });
      if (ocKey) ocKey.value = '';
      syncAiClassEngineUi();
      ocTest.disabled = true;
      setStatus('ocModalStatus', medium === 'hi' ? 'कनेक्शन जाँचा जा रहा है…' : 'Testing API connection…');
      const rep = await sendOpenCodeChat({
        messages: [{ role: 'user', content: 'Reply with: AbhyasOS Connected' }],
        systemPrompt: 'One concise line.',
        temperature: 0,
        maxTokens: 48,
      });
      setStatus('ocModalStatus', `✅ Connected (${rep.latencyMs} ms): ${rep.text.slice(0, 70)}`, 'ok');
    } catch (err) {
      setStatus('ocModalStatus', `❌ ${err.message}`, 'error');
    } finally {
      if (ocTest) ocTest.disabled = false;
    }
  });

  ocClear?.addEventListener('click', () => {
    saveOpenCodeConfig({ ...readOpenCodeConfig(), clearKey: true, enabled: false });
    if (ocKey) ocKey.value = '';
    if (ocMask) ocMask.textContent = maskKeyString('');
    syncAiClassEngineUi();
    setStatus('ocModalStatus', medium === 'hi' ? 'API key हटाई गई।' : 'API key cleared.', 'info');
  });

  async function loadSubjectsForClass() {
    const cls = classSel.value || 'class12';
    clear(subjSel);
    subjSel.appendChild(el('option', { value: '', text: medium === 'hi' ? 'सभी विषय / सामान्य' : 'All Subjects / General' }));
    try {
      const res = await api(`/api/subjects?class=${encodeURIComponent(cls)}&compact=1&withChapters=1`);
      for (const s of (res.subjects || [])) {
        const label = medium === 'hi' ? `${s.h || s.e}` : `${s.e || s.h}`;
        const opt = el('option', { value: s.i, text: label });
        opt.dataset.chapters = JSON.stringify(s.c || []);
        subjSel.appendChild(opt);
      }
      if (subjSel.options.length > 1) subjSel.selectedIndex = 1;
      syncChaptersForSubject();
    } catch { /* offline or empty */ }
  }

  function syncChaptersForSubject() {
    clear(chSel);
    chSel.appendChild(el('option', { value: '', text: medium === 'hi' ? 'पूरा विषय / कस्टम टॉपिक' : 'Entire Subject / Custom Topic' }));
    cachedChapterData = null;
    const opt = subjSel.options[subjSel.selectedIndex];
    let chs = [];
    try { chs = JSON.parse(opt?.dataset?.chapters || '[]'); } catch { chs = []; }
    for (const ch of chs) {
      const title = medium === 'hi' ? (ch.h || ch.e) : (ch.e || ch.h);
      chSel.appendChild(el('option', { value: String(ch.i), text: `Ch ${ch.i}: ${title}` }));
    }
    if (chs.length > 0) chSel.selectedIndex = 1;
    preloadSelectedChapter();
  }

  async function preloadSelectedChapter() {
    const cls = classSel.value || 'class12';
    const sid = subjSel.value || '';
    const cid = chSel.value || '';
    cachedChapterData = null;
    if (!sid || !cid) {
      if (ctxHint) ctxHint.textContent = getClassLabel ? getClassLabel(cls) : cls;
      return;
    }
    try {
      const res = await api(`/api/chapter?class=${encodeURIComponent(cls)}&subject=${encodeURIComponent(sid)}&id=${encodeURIComponent(cid)}`);
      cachedChapterData = res.chapter || null;
      if (ctxHint) {
        const chTitle = medium === 'hi' ? (cachedChapterData?.title || cachedChapterData?.titleEn || `Ch ${cid}`) : (cachedChapterData?.titleEn || cachedChapterData?.title || `Ch ${cid}`);
        ctxHint.textContent = `${getClassLabel ? getClassLabel(cls) : cls} · ${chTitle}`;
      }
    } catch {
      cachedChapterData = null;
    }
  }

  classSel.addEventListener('change', loadSubjectsForClass);
  subjSel.addEventListener('change', syncChaptersForSubject);
  chSel.addEventListener('change', preloadSelectedChapter);

  function appendChatBubble(role, text, badgeLabel = '') {
    const isUser = role === 'user';
    const card = el('div', { class: `aiclass-msg ${isUser ? 'is-user' : 'is-ai'}` });
    const head = el('div', { class: 'aiclass-msg-head' },
      el('strong', { text: isUser ? (medium === 'hi' ? 'आप' : 'You') : (badgeLabel || 'AbhyasOS AI Teacher') })
    );
    const body = el('div', { class: 'aiclass-msg-body' });
    // Escape HTML before rendering lightweight bold/linebreaks + KaTeX safely
    const safeEscaped = String(text || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\n/g, '<br>');
    if (typeof renderSafeInline === 'function') {
      renderSafeInline(body, safeEscaped);
    } else {
      body.textContent = text;
    }
    card.appendChild(head);
    card.appendChild(body);
    if (!isUser) {
      const actions = el('div', { class: 'actions aiclass-msg-actions' },
        el('button', {
          type: 'button',
          class: 'btn btn-sm btn-ghost',
          text: medium === 'hi' ? 'कॉपी' : 'Copy',
          onclick: () => copyText(text, medium === 'hi' ? 'उत्तर कॉपी हुआ!' : 'Copied reply!'),
        })
      );
      if ('speechSynthesis' in window) {
        actions.appendChild(el('button', {
          type: 'button',
          class: 'btn btn-sm btn-ghost',
          text: medium === 'hi' ? '🔊 सुनें' : '🔊 Listen',
          onclick: () => {
            try {
              window.speechSynthesis.cancel();
              const utt = new SpeechSynthesisUtterance(text.replace(/[*`$]/g, ' ').slice(0, 1200));
              utt.lang = medium === 'hi' ? 'hi-IN' : 'en-IN';
              window.speechSynthesis.speak(utt);
            } catch { /* ignore */ }
          },
        }));
      }
      card.appendChild(actions);
    }
    msgBox.appendChild(card);
    msgBox.scrollTop = msgBox.scrollHeight;
  }

  function buildSystemPromptAndContext() {
    const cls = getClassLabel ? getClassLabel(classSel.value) : classSel.value;
    const subjLabel = subjSel.options[subjSel.selectedIndex]?.textContent || 'General';
    const chLabel = chSel.options[chSel.selectedIndex]?.textContent || '';
    const langPref = medium === 'hi'
      ? 'Respond in clear simple Hindi + Hinglish with standard English scientific terms in brackets where helpful.'
      : 'Respond in clear, encouraging English with step-by-step explanations.';
    const parts = [
      `You are an expert AbhyasOS Online Class Teacher for ${cls}.`,
      `Subject: ${subjLabel}${chLabel ? ` · Chapter: ${chLabel}` : ''}.`,
      langPref,
      'Use clean headings, bullet points, key formulas ($...$), solved examples, and NCERT board tips.',
    ];
    if (cachedChapterData) {
      const ov = cachedChapterData.overview || cachedChapterData.overviewEn || '';
      const facts = (cachedChapterData.importantFacts || cachedChapterData.importantFactsEn || []).slice(0, 5);
      if (ov) parts.push(`NCERT Chapter Overview: ${String(ov).slice(0, 500)}`);
      if (facts.length) parts.push(`Key NCERT Points: ${facts.join(' | ').slice(0, 600)}`);
    }
    return parts.join('\n');
  }

  function buildOfflineFallbackReply(userPrompt) {
    const subjLabel = subjSel.options[subjSel.selectedIndex]?.textContent || 'NCERT Syllabus';
    const chLabel = chSel.options[chSel.selectedIndex]?.textContent || '';
    const lines = [];
    if (cachedChapterData) {
      const ov = medium === 'hi'
        ? (cachedChapterData.overview || cachedChapterData.overviewEn || '')
        : (cachedChapterData.overviewEn || cachedChapterData.overview || '');
      const facts = (medium === 'hi'
        ? (cachedChapterData.importantFacts || cachedChapterData.importantFactsEn)
        : (cachedChapterData.importantFactsEn || cachedChapterData.importantFacts)) || [];
      lines.push(`**${subjLabel}${chLabel ? ` — ${chLabel}` : ''}**`);
      if (ov) lines.push(String(ov).slice(0, 550));
      if (facts.length) {
        lines.push(medium === 'hi' ? '**मुख्य NCERT बिंदु:**' : '**Key NCERT Points:**');
        facts.slice(0, 5).forEach((f) => lines.push(`• ${f}`));
      }
    } else {
      lines.push(
        medium === 'hi'
          ? `**ऑफ़लाइन NCERT गाइड (${subjLabel})** — "${userPrompt.slice(0, 80)}"`
          : `**Offline NCERT Guide (${subjLabel})** — "${userPrompt.slice(0, 80)}"`
      );
      lines.push(
        medium === 'hi'
          ? '• फ़ुल इंटरैक्टिव ऑनलाइन AI लेक्चर के लिए ऊपर "Add Key" दबाकर OpenCode / OpenRouter / Gemini API key जोड़ें।'
          : '• Add your OpenCode / OpenRouter / Gemini API key via "Add Key" above for full live interactive AI classes.'
      );
    }
    return lines.join('\n\n');
  }

  async function submitPrompt(rawPrompt) {
    const text = String(rawPrompt || '').trim();
    if (!text) return;
    history.push({ role: 'user', content: text });
    appendChatBubble('user', text);
    promptIn.value = '';
    if (sendBtn) sendBtn.disabled = true;

    const cfg = readOpenCodeConfig();
    const useOnline = navigator.onLine !== false && window.AbhyasOpenCode.isReady() && cfg.preferOnline;
    if (useOnline) {
      try {
        const res = await sendOpenCodeChat({
          messages: history,
          systemPrompt: buildSystemPromptAndContext(),
          temperature: 0.35,
          maxTokens: 1300,
        });
        history.push({ role: 'assistant', content: res.text });
        appendChatBubble('assistant', res.text, `OpenCode · ${res.model} (${res.latencyMs} ms)`);
        if (sendBtn) sendBtn.disabled = false;
        return;
      } catch (err) {
        toast(`OpenCode fallback: ${err.message}`, 'info');
      }
    }

    const offlineText = buildOfflineFallbackReply(text);
    history.push({ role: 'assistant', content: offlineText });
    appendChatBubble('assistant', offlineText, medium === 'hi' ? 'ऑफ़लाइन NCERT ट्यूटर' : 'Offline NCERT Tutor');
    if (sendBtn) sendBtn.disabled = false;
  }

  const MODE_PROMPTS = {
    lecture: (ctxTxt) => medium === 'hi'
      ? `${ctxTxt} पर एक पूरा और आसान ऑनलाइन क्लास लेक्चर शुरू करें — मुख्य परिभाषाएँ, सूत्र और 1 हल उदाहरण सहित।`
      : `Start a complete, easy-to-follow online class lecture on ${ctxTxt} with key definitions, formulas, and 1 solved example.`,
    doubt: (ctxTxt) => medium === 'hi'
      ? `${ctxTxt} के सबसे कठिन टॉपिक्स को आसान भाषा और दैनिक जीवन के उदाहरणों से समझाएँ।`
      : `Explain the most confusing concepts in ${ctxTxt} in simple language with everyday analogies.`,
    board_qa: (ctxTxt) => medium === 'hi'
      ? `${ctxTxt} से परीक्षा के लिए 2 संक्षिप्त (2M) और 1 दीर्घ (5M) मॉडल प्रश्न व अंक-वितरण उत्तर लिखें।`
      : `Provide 2 high-yield 2-mark questions and 1 5-mark model question with marking-scheme points from ${ctxTxt}.`,
    mindmap: (ctxTxt) => medium === 'hi'
      ? `${ctxTxt} के सभी महत्वपूर्ण फ़ॉर्मूले, याद रखने की ट्रिक्स और वन-लाइनर नोट्स दें।`
      : `Give a crisp formula cheat-sheet, memory tricks, and quick-revision one-liners for ${ctxTxt}.`,
    viva: (ctxTxt) => medium === 'hi'
      ? `${ctxTxt} पर मुझसे 3 इंटरैक्टिव प्रश्न पूछें (अभी उत्तर मत बताएं — मेरे जवाब की जाँच करें)।`
      : `Ask me 3 interactive quiz/viva questions from ${ctxTxt} (wait for my answers before grading).`,
  };

  document.querySelectorAll('#aiClassModeChips [data-ai-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#aiClassModeChips [data-ai-mode]').forEach((b) => b.classList.toggle('active', b === btn));
      activeMode = btn.dataset.aiMode || 'lecture';
      const subjLabel = subjSel.options[subjSel.selectedIndex]?.textContent || 'Science';
      const chLabel = chSel.options[chSel.selectedIndex]?.textContent || '';
      const ctxTxt = chSel.value ? `${subjLabel} (${chLabel})` : subjLabel;
      const fn = MODE_PROMPTS[activeMode] || MODE_PROMPTS.lecture;
      submitPrompt(fn(ctxTxt));
    });
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    submitPrompt(promptIn.value);
  });

  resetBtn?.addEventListener('click', () => {
    history = [];
    clear(msgBox);
    appendChatBubble(
      'assistant',
      medium === 'hi'
        ? 'नमस्ते! ऊपर विषय व अध्याय चुनें और कोई भी मोड बटन दबाएँ या अपना सवाल पूछें।'
        : 'Welcome to AI Online Class! Choose a Subject & Chapter above, tap any mode chip, or ask your own question below.'
    );
  });

  syncAiClassEngineUi();
  loadSubjectsForClass();
  appendChatBubble(
    'assistant',
    medium === 'hi'
      ? 'नमस्ते! अपनी कक्षा और विषय चुनकर इंटरैक्टिव AI क्लास शुरू करें। आप अपनी OpenCode / OpenRouter / Gemini / OpenAI / Groq API key भी जोड़ सकते हैं।'
      : 'Welcome! Select your Class, Subject & Chapter to start an interactive AI class. Connect OpenCode Zen, OpenRouter, Gemini, OpenAI, or Groq via your own key anytime.'
  );
}
