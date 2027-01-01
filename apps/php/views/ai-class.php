<?php
declare(strict_types=1);

use App\Support\Catalog;
use App\Support\Http;
use App\Support\SessionService;
?>
<section class="section aiclass-section">
  <div class="section-head">
    <div>
      <h1 id="aiClassHeading" data-i18n="aiclassTitle">AI Online Class</h1>
      <p class="muted" id="aiClassLead" data-i18n="aiclassLead">Start an interactive chapter-grounded lecture, doubt-clearing session, board exam practice, or quick revision class using your OpenCode / OpenRouter / Gemini / OpenAI / Groq API key — with instant Offline NCERT Tutor fallback.</p>
    </div>
    <div class="actions no-print">
      <button type="button" id="aiClassSetupBtn" class="btn btn-sm btn-primary" data-i18n="aiclassBtnSetupKey">⚙ Configure OpenCode Key</button>
      <button type="button" id="aiClassResetBtn" class="btn btn-sm btn-outline-secondary" data-i18n="aiclassBtnNewClass">↺ New Class</button>
    </div>
  </div>

  <!-- Live Engine Status & API Key Banner -->
  <div id="aiClassKeyBanner" class="card aiclass-key-banner" style="margin-bottom:14px;">
    <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap;">
      <div style="min-width:0; flex:1;">
        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
          <span class="badge badge-spark" id="aiClassEngineBadge" data-i18n="aiclassEngineBadge">Offline NCERT Tutor</span>
          <strong id="aiClassKeyTitle" style="font-size:14px;">Add your OpenCode / OpenRouter / Gemini API key</strong>
        </div>
        <p class="muted" id="aiClassKeySub" style="margin:4px 0 0; font-size:12.5px;" data-i18n="aiclassKeySub">
          Keys stay locally in your browser (localStorage) — never stored in AbhyasOS server database.
        </p>
      </div>
      <div class="actions">
        <a href="/settings#settingsOpenCodeSection" class="btn btn-sm btn-outline-secondary" data-i18n="aiclassLinkSettings">Settings</a>
        <button type="button" id="aiClassQuickKeyBtn" class="btn btn-sm btn-primary" data-i18n="aiclassBtnAddKey">Add Key</button>
      </div>
    </div>
  </div>

  <!-- Class / Subject / Chapter Context Picker -->
  <div class="card stack" style="margin-bottom:14px;">
    <div class="grid-2" style="grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));">
      <label class="field">
        <span id="aiLblClass" data-i18n="aiclassLblClass">Class / Exam Track</span>
        <select id="aiClassSelect">
          <?php foreach (Catalog::all() as $cls): ?>
            <option value="<?= Http::esc($cls['id']) ?>"<?= $cls['id'] === 'class12' ? ' selected' : '' ?>>
              <?= Http::esc($cls['label']) ?>
            </option>
          <?php endforeach; ?>
        </select>
      </label>
      <label class="field">
        <span id="aiLblSubject">Subject</span>
        <select id="aiSubjectSelect">
          <option value="" data-i18n="aiclassSubjectAll">All Subjects / General</option>
        </select>
      </label>
      <label class="field">
        <span id="aiLblChapter" data-i18n="aiclassLblChapter">Chapter (NCERT Context)</span>
        <select id="aiChapterSelect">
          <option value="" data-i18n="aiclassChapterEntire">Entire Subject / Custom Topic</option>
        </select>
      </label>
    </div>

    <div class="aiclass-mode-chips" id="aiClassModeChips" role="group" aria-label="Class teaching mode">
      <button type="button" class="seg-btn active" data-ai-mode="lecture" data-i18n="aiclassModeLecture">📚 Full Lecture</button>
      <button type="button" class="seg-btn" data-ai-mode="doubt" data-i18n="aiclassModeDoubt">❓ Clear Doubt</button>
      <button type="button" class="seg-btn" data-ai-mode="board_qa" data-i18n="aiclassModeBoardQa">📝 2M/5M Exam Practice</button>
      <button type="button" class="seg-btn" data-ai-mode="mindmap" data-i18n="aiclassModeMindmap">⚡ Key Formulas &amp; Tricks</button>
      <button type="button" class="seg-btn" data-ai-mode="viva" data-i18n="aiclassModeViva">🎯 Quick Quiz / Viva</button>
    </div>
  </div>

  <!-- Interactive Chat Classroom -->
  <div class="card aiclass-classroom">
    <div id="aiClassMessages" class="aiclass-messages" aria-live="polite"></div>

    <form id="aiClassComposerForm" class="aiclass-composer" method="post" action="/api/ai/opencode-chat">
    <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
      <textarea id="aiClassPromptInput" rows="2" maxlength="4000" placeholder="Ask any concept, numerical, or click a mode above to start class…"></textarea>
      <div class="actions" style="justify-content:space-between; align-items:center;">
        <span id="aiClassContextHint" class="muted" style="font-size:12px;" data-i18n="aiclassContextHint">Ready</span>
        <button type="submit" id="aiClassSendBtn" class="btn btn-primary" data-i18n="aiclassBtnSend">Send / Teach ➤</button>
      </div>
    </form>
  </div>
</section>

<!-- OpenCode BYO-API-Key Setup Modal -->
<div id="openCodeConfigModal" class="modal" hidden role="dialog" aria-modal="true" aria-labelledby="openCodeModalTitle">
  <div class="modal-card stack" style="max-width:540px;">
    <div class="modal-head">
      <h2 id="openCodeModalTitle" style="margin:0;" data-i18n="aiclassModalTitle">OpenCode AI Setup (BYO Key)</h2>
      <button type="button" id="openCodeModalClose" class="icon-btn" aria-label="Close">
        <?= portalSvg('x', 'ui-svg ui-svg-sm') ?>
      </button>
    </div>
    <p class="muted" style="margin:0; font-size:12.5px;" data-i18n="aiclassModalSub">
      Use your own OpenAI-compatible key (OpenCode Zen, OpenRouter, Gemini, OpenAI, Groq, or Custom HTTPS URL). Stored privately in your browser.
    </p>
    <div class="grid-2">
      <label class="field">
        <span data-i18n="aiclassModalLblProvider">Provider Preset</span>
        <select id="ocProviderSelect">
          <option value="opencode_zen">OpenCode Zen</option>
          <option value="openrouter">OpenRouter</option>
          <option value="gemini">Google Gemini (OpenAI API)</option>
          <option value="openai">OpenAI</option>
          <option value="groq">Groq (Ultra-Fast)</option>
          <option value="custom">Custom HTTPS Endpoint</option>
        </select>
      </label>
      <label class="field">
        <span data-i18n="aiclassModalLblModel">Model ID</span>
        <input type="text" id="ocModelInput" list="ocModelSuggestions" placeholder="qwen3-coder" autocomplete="off" />
        <datalist id="ocModelSuggestions">
          <option value="qwen3-coder" />
          <option value="claude-sonnet-4-5" />
          <option value="deepseek-r1" />
          <option value="deepseek/deepseek-r1:free" />
          <option value="meta-llama/llama-3.3-70b-instruct:free" />
          <option value="gemini-2.5-flash" />
          <option value="gpt-4o-mini" />
          <option value="llama-3.3-70b-versatile" />
        </datalist>
      </label>
    </div>
    <label class="field">
      <span data-i18n="aiclassModalLblBaseUrl">API Base URL (HTTPS only)</span>
      <input type="url" id="ocBaseUrlInput" placeholder="https://opencode.ai/zen/v1" autocomplete="off" />
    </label>
    <label class="field">
      <span>API Key (<span id="ocKeyMaskLabel">Not set</span>)</span>
      <input type="password" id="ocApiKeyInput" placeholder="Paste sk-... / AIza... (leave blank to keep existing)" autocomplete="off" />
    </label>
    <div style="display:flex; flex-direction:column; gap:8px;">
      <label style="display:flex; align-items:center; gap:8px; cursor:pointer; font-size:13.5px;">
        <input type="checkbox" id="ocEnabledCheck" class="checkbox" checked />
        <span data-i18n="aiclassModalEnableLabel">Enable OpenCode Online AI</span>
      </label>
      <label style="display:flex; align-items:center; gap:8px; cursor:pointer; font-size:13.5px;">
        <input type="checkbox" id="ocPreferOnlineCheck" class="checkbox" checked />
        <span data-i18n="aiclassModalPreferOnlineLabel">Prefer Online AI when connected (automatic Offline fallback)</span>
      </label>
    </div>
    <div id="ocModalStatus" class="status alert alert-secondary" role="status" data-auto-hide="1" hidden></div>
    <div class="actions" style="justify-content:space-between; flex-wrap:wrap;">
      <div class="actions">
        <button type="button" id="ocClearKeyBtn" class="btn btn-sm btn-outline-secondary" data-i18n="aiclassModalBtnClear">Clear Key</button>
        <button type="button" id="ocTestBtn" class="btn btn-sm btn-outline-secondary" data-i18n="aiclassModalBtnTest">⚡ Test Connection</button>
      </div>
      <button type="button" id="ocSaveBtn" class="btn btn-primary" data-i18n="aiclassModalBtnSave">Save &amp; Apply</button>
    </div>
  </div>
</div>
