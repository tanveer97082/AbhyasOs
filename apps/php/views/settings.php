<?php
declare(strict_types=1);

use App\Support\Catalog;
use App\Support\Http;
use App\Support\SessionService;
$ssrClassVal = (string) ($ssrClass ?? 'class12');
$ssrClassLbl = 'Class 12 BSEB';
foreach (Catalog::all() as $cItem) {
    if (($cItem['id'] ?? '') === $ssrClassVal) {
        $ssrClassLbl = (string) $cItem['label'];
        break;
    }
}
?>
<section class="section settings-simple-page">
  <div class="section-head">
    <div>
      <h1 id="settingsPageHeading" data-i18n="settingsTitle">Settings</h1>
      <p class="muted" id="settingsPageSub" data-i18n="settingsSub">Manage theme, complete offline class downloads &amp; storage, OpenCode AI classes, and your account.</p>
    </div>
    <div class="actions no-print">
      <a class="btn btn-sm btn-primary" href="/ai-class" data-i18n="settingsLinkAiClass">🎓 AI Online Class</a>
    </div>
  </div>

  <div id="settingsStatus" class="status alert alert-secondary" role="status"></div>

  <!-- 1. APPEARANCE & THEME MANAGEMENT -->
  <p class="settings-cat-label" id="webCatAppearance" data-i18n="settingsCatAppearance">APPEARANCE &amp; THEME</p>
  <div class="card settings-group-card">
    <div class="settings-row settings-row-static">
      <div class="settings-row-icon" aria-hidden="true">🎨</div>
      <div class="settings-row-body">
        <div class="settings-row-title" id="webThemeTitle" data-i18n="settingsThemeTitle">App &amp; Portal Theme</div>
        <div class="settings-row-sub" id="webThemeSub" data-i18n="settingsThemeSub">Choose from 7 reading-calibrated themes or set an accent color</div>
      </div>
      <select id="settingsThemeSelect" class="form-select form-select-sm" aria-label="Appearance Theme">
        <option value="light" data-i18n="settingsThemeLight">Studio Light</option>
        <option value="dark" data-i18n="settingsThemeDark">Obsidian Dark</option>
        <option value="sepia" data-i18n="settingsThemeSepia">Warm Sepia</option>
        <option value="editorial" data-i18n="settingsThemeEditorial">Editorial Paper</option>
        <option value="midnight" data-i18n="settingsThemeMidnight">Midnight Slate</option>
        <option value="cyber" data-i18n="settingsThemeCyber">Cyber High-Contrast</option>
        <option value="eye-shield" data-i18n="settingsThemeEyeShield">Amber Eye-Shield</option>
      </select>
    </div>

    <div class="settings-subpanel">
      <div class="theme-swatch-grid settings-theme-grid" role="radiogroup" aria-label="Theme Gallery">
        <button type="button" class="theme-swatch" data-theme="light" aria-label="Studio Light">
          <span class="swatch-pair"><span class="swatch-dot" style="background:#f8fafc;border-color:#cbd5e1;"></span><span class="swatch-accent" style="background:#059669;"></span></span>
          <span class="swatch-label" data-i18n="settingsSwatchLight">Studio Light</span>
        </button>
        <button type="button" class="theme-swatch" data-theme="dark" aria-label="Obsidian Dark">
          <span class="swatch-pair"><span class="swatch-dot" style="background:#09090b;border-color:#334155;"></span><span class="swatch-accent" style="background:#10b981;"></span></span>
          <span class="swatch-label" data-i18n="settingsSwatchDark">Obsidian Dark</span>
        </button>
        <button type="button" class="theme-swatch" data-theme="sepia" aria-label="Warm Sepia">
          <span class="swatch-pair"><span class="swatch-dot" style="background:#f4ecd8;border-color:#d1bfa0;"></span><span class="swatch-accent" style="background:#1d4ed8;"></span></span>
          <span class="swatch-label" data-i18n="settingsSwatchSepia">Warm Sepia</span>
        </button>
        <button type="button" class="theme-swatch" data-theme="editorial" aria-label="Editorial Paper">
          <span class="swatch-pair"><span class="swatch-dot" style="background:#faf8f5;border-color:#d6d3d1;"></span><span class="swatch-accent" style="background:#2563eb;"></span></span>
          <span class="swatch-label" data-i18n="settingsSwatchEditorial">Editorial Paper</span>
        </button>
        <button type="button" class="theme-swatch" data-theme="midnight" aria-label="Midnight Slate">
          <span class="swatch-pair"><span class="swatch-dot" style="background:#0b1120;border-color:#334155;"></span><span class="swatch-accent" style="background:#3b82f6;"></span></span>
          <span class="swatch-label" data-i18n="settingsSwatchMidnight">Midnight Slate</span>
        </button>
        <button type="button" class="theme-swatch" data-theme="cyber" aria-label="Cyber High-Contrast">
          <span class="swatch-pair"><span class="swatch-dot" style="background:#050505;border-color:#3f3f46;"></span><span class="swatch-accent" style="background:#facc15;"></span></span>
          <span class="swatch-label" data-i18n="settingsSwatchCyber">Cyber Contrast</span>
        </button>
        <button type="button" class="theme-swatch" data-theme="eye-shield" aria-label="Amber Eye-Shield">
          <span class="swatch-pair"><span class="swatch-dot" style="background:#080705;border-color:#3a3226;"></span><span class="swatch-accent" style="background:#d97706;"></span></span>
          <span class="swatch-label" data-i18n="settingsSwatchEyeShield">Eye-Shield</span>
        </button>
      </div>
    </div>

    <div class="settings-divider"></div>

    <div class="settings-row settings-row-static" style="flex-wrap:wrap;">
      <div class="settings-row-icon" aria-hidden="true">✨</div>
      <div class="settings-row-body">
        <div class="settings-row-title" id="webAccentTitle" data-i18n="settingsAccentTitle">Accent Color</div>
        <div class="settings-row-sub" id="webAccentSub" data-i18n="settingsAccentSub">Override buttons, badges &amp; focus highlights with contrast safety</div>
      </div>
      <div class="accent-chip-row" id="webAccentRow">
        <button type="button" class="accent-chip" data-accent="" title="Theme Default" data-i18n="settingsAccentDefault">Default</button>
        <button type="button" class="accent-chip accent-dot-btn" data-accent="#10B981" title="Emerald" style="background:#10B981;" aria-label="Emerald accent"></button>
        <button type="button" class="accent-chip accent-dot-btn" data-accent="#2563EB" title="Blue" style="background:#2563EB;" aria-label="Blue accent"></button>
        <button type="button" class="accent-chip accent-dot-btn" data-accent="#7C3AED" title="Violet" style="background:#7C3AED;" aria-label="Violet accent"></button>
        <button type="button" class="accent-chip accent-dot-btn" data-accent="#D97706" title="Amber" style="background:#D97706;" aria-label="Amber accent"></button>
        <button type="button" class="accent-chip accent-dot-btn" data-accent="#E11D48" title="Rose" style="background:#E11D48;" aria-label="Rose accent"></button>
        <input type="color" id="webAccentColorInput" value="#10B981" aria-label="Custom Accent Color" style="width:34px; height:32px; border:1px solid var(--border); border-radius:8px; padding:2px; background:transparent; cursor:pointer;" />
      </div>
    </div>

    <div class="settings-divider"></div>

    <div class="settings-row settings-row-static" style="flex-wrap:wrap;">
      <div class="settings-row-icon" aria-hidden="true">🔤</div>
      <div class="settings-row-body">
        <div class="settings-row-title" id="webScaleTitle" data-i18n="settingsTextSizeTitle">Text Size</div>
        <div class="settings-row-sub" id="webScaleSub" data-i18n="settingsTextSizeSub">Scales reading text across the portal</div>
      </div>
      <div class="tier-seg-rail" role="group" aria-label="Text size">
        <button type="button" class="tier-seg-btn" data-scale="0.90" title="90%" data-i18n="settingsScale90">90%</button>
        <button type="button" class="tier-seg-btn" data-scale="1.00" title="100%" data-i18n="settingsScale100">100%</button>
        <button type="button" class="tier-seg-btn" data-scale="1.125" title="112%" data-i18n="settingsScale112">112%</button>
        <button type="button" class="tier-seg-btn" data-scale="1.25" title="125%" data-i18n="settingsScale125">125%</button>
      </div>
    </div>
  </div>

  <!-- 2. STUDY & OFFLINE LIBRARY (SELECTED CLASS + STORAGE MANAGEMENT) -->
  <p class="settings-cat-label" id="webCatOffline" data-i18n="settingsCatOffline">STUDY &amp; OFFLINE LIBRARY (SELECTED CLASS)</p>
  <div class="card settings-group-card">
    <div class="settings-row settings-row-static" style="flex-wrap:wrap;">
      <div class="settings-row-icon" aria-hidden="true">📥</div>
      <div class="settings-row-body">
        <div class="settings-row-title" id="webOfflineClassTitle">Complete Offline Mode · <span id="webOfflineClassLabel"><?= Http::esc($ssrClassLbl) ?></span></div>
        <div class="settings-row-sub" id="webOfflineClassSub" data-i18n="settingsOfflineClassSub">Download all notes, topics, papers &amp; study pages for your selected class so you can read without internet</div>
      </div>
      <div class="actions">
        <span class="badge" id="webOfflinePackBadge" data-i18n="settingsOfflinePackBadge">NOT SAVED</span>
        <button type="button" id="webOfflineDownloadBtn" class="btn btn-sm btn-primary" data-i18n="settingsBtnDownloadClass">Download Class</button>
        <button type="button" id="webOfflineCancelBtn" class="btn btn-sm btn-outline-secondary" hidden data-i18n="settingsBtnCancel">Cancel</button>
      </div>
    </div>

    <div id="webOfflineProgressWrap" class="settings-subpanel" hidden>
      <div class="offline-progress-track">
        <div id="webOfflineProgressBar" class="offline-progress-fill" style="width:0%;"></div>
      </div>
      <p id="webOfflineProgressText" class="muted" style="font-size:12px; margin:6px 0 0;" data-i18n="settingsOfflineProgressText">Preparing offline pack…</p>
    </div>

    <div class="settings-divider"></div>

    <!-- Storage Management inside the same Offline Class card -->
    <div class="settings-row settings-row-static" style="flex-wrap:wrap;">
      <div class="settings-row-icon" aria-hidden="true">💾</div>
      <div class="settings-row-body">
        <div class="settings-row-title" id="webStorageTitle" data-i18n="settingsStorageTitle">Storage Management</div>
        <div class="settings-row-sub" id="webStorageSummary" data-i18n="settingsStorageSummary">Calculating browser offline &amp; cache storage…</div>
      </div>
      <div class="actions">
        <button type="button" id="webClearTempCacheBtn" class="btn btn-sm btn-outline-secondary" data-i18n="settingsBtnClearTempCache">Clear Temp Cache</button>
        <button type="button" id="webClearOfflinePackBtn" class="btn btn-sm btn-outline-secondary" data-i18n="settingsBtnRemoveOfflineClass">Remove Offline Class</button>
      </div>
    </div>
    <div class="settings-subpanel" id="webStorageBreakdownBox" style="padding-top:4px;">
      <div class="storage-stat-grid">
        <div class="storage-stat-pill"><span class="muted" data-i18n="settingsStorageOfflinePack">Offline Class Pack</span><strong id="stOfflineCount">0 files</strong></div>
        <div class="storage-stat-pill"><span class="muted" data-i18n="settingsStorageTempCache">Temporary Page/Data Cache</span><strong id="stTempCacheCount">0 entries</strong></div>
        <div class="storage-stat-pill"><span class="muted" data-i18n="settingsStorageTotal">Total Site Storage</span><strong id="stEstimatedUsage">--</strong></div>
      </div>
    </div>
  </div>

  <!-- 3. AI TUTOR & OPENCODE -->
  <p class="settings-cat-label" id="webCatAi" data-i18n="settingsCatAi">AI TUTOR &amp; OPENCODE</p>
  <div class="card settings-group-card" id="settingsOpenCodeSection">
    <div class="settings-row settings-row-static" style="flex-wrap:wrap;">
      <div class="settings-row-icon" aria-hidden="true">🌐</div>
      <div class="settings-row-body">
        <div class="settings-row-title" data-i18n="settingsOpenCodeTitle">OpenCode Online AI (BYO API Key)</div>
        <div class="settings-row-sub" id="settingsOpenCodeSub" data-i18n="settingsOpenCodeSub">Use your own OpenCode Zen, OpenRouter, Gemini, OpenAI, or Groq key</div>
      </div>
      <span class="badge" id="settingsOpenCodeBadge" data-i18n="settingsOpenCodeBadge">SETUP</span>
    </div>

    <div class="settings-subpanel stack" style="gap:10px;">
      <div class="grid-2">
        <label class="field">
          <span>Provider Preset</span>
          <select id="webOcProvider" class="form-select">
            <option value="opencode_zen" data-i18n="settingsOcProviderZen">OpenCode Zen</option>
            <option value="openrouter" data-i18n="settingsOcProviderOpenrouter">OpenRouter</option>
            <option value="gemini" data-i18n="settingsOcProviderGemini">Google Gemini (OpenAI API)</option>
            <option value="openai" data-i18n="settingsOcProviderOpenai">OpenAI</option>
            <option value="groq" data-i18n="settingsOcProviderGroq">Groq (Ultra-Fast)</option>
            <option value="custom" data-i18n="settingsOcProviderCustom">Custom HTTPS Endpoint</option>
          </select>
        </label>
        <label class="field">
          <span>Model ID</span>
          <input type="text" class="form-control" id="webOcModel" list="webOcModelsList" placeholder="qwen3-coder" autocomplete="off" />
          <datalist id="webOcModelsList">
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
        <label class="field">
          <span>Base URL (HTTPS only)</span>
          <input type="url" class="form-control" id="webOcBaseUrl" placeholder="https://opencode.ai/zen/v1" autocomplete="off" />
        </label>
        <label class="field">
          <span>API Key (<span id="webOcKeyMask">Not set</span>)</span>
          <input type="password" class="form-control" id="webOcApiKey" placeholder="Enter API key (saved locally only)" autocomplete="off" />
        </label>
      </div>
      <div class="d-flex gap-3 flex-wrap" style="margin-top:4px;">
        <div class="form-check">
          <input type="checkbox" class="form-check-input checkbox" id="webOcEnabled" />
          <label class="form-check-label" for="webOcEnabled" style="cursor:pointer; font-size:13px; margin-bottom:0;">
            <span data-i18n="settingsOcEnableLabel">Enable OpenCode Online AI</span>
          </label>
        </div>
        <div class="form-check">
          <input type="checkbox" class="form-check-input checkbox" id="webOcPreferOnline" checked />
          <label class="form-check-label" for="webOcPreferOnline" style="cursor:pointer; font-size:13px; margin-bottom:0;">
            <span data-i18n="settingsOcPreferOnlineLabel">Prefer Online when connected</span>
          </label>
        </div>
      </div>
      <div id="webOcStatus" class="status alert alert-secondary" role="status" data-auto-hide="1" hidden></div>
      <div class="actions" style="flex-wrap:wrap;">
        <button type="button" id="webOcSaveBtn" class="btn btn-sm btn-primary" data-i18n="settingsOcBtnSave">Save OpenCode Settings</button>
        <button type="button" id="webOcTestBtn" class="btn btn-sm btn-outline-secondary" data-i18n="settingsOcBtnTest">⚡ Test Connection</button>
        <button type="button" id="webOcClearBtn" class="btn btn-sm btn-outline-secondary" data-i18n="settingsOcBtnClear">Clear Key</button>
      </div>
    </div>

    <div class="settings-divider"></div>

    <a class="settings-row settings-row-link" href="/ai-class">
      <div class="settings-row-icon" aria-hidden="true">🎓</div>
      <div class="settings-row-body">
        <div class="settings-row-title">Open AI Online Class</div>
        <div class="settings-row-sub">Interactive chapter-grounded lectures, doubts, formulas &amp; viva with AI</div>
      </div>
      <span class="settings-chevron" aria-hidden="true">›</span>
    </a>
  </div>

  <!-- 4. EXPERIENCE, PROFILE & ACCOUNT -->
  <p class="settings-cat-label" id="webCatAccount" data-i18n="settingsCatAccount">EXPERIENCE, PROFILE &amp; SECURITY</p>
  <div class="card settings-group-card">
    <div class="settings-row settings-row-static" style="flex-wrap:wrap;">
      <div class="settings-row-icon" aria-hidden="true">🔔</div>
      <div class="settings-row-body">
        <div class="settings-row-title" data-i18n="settingsRemindersTitle">Study Reminders &amp; Quiet Hours</div>
        <div class="settings-row-sub" data-i18n="settingsRemindersSub">Opt-in reminders to keep up with your daily study goal</div>
      </div>
      <div style="display:flex; align-items:center; gap:10px;">
        <span id="notifyRemindersValue" class="badge" style="font-size:11px;" data-i18n="settingsRemindersValue">Off</span>
        <div class="form-check form-switch">
          <input type="checkbox" class="form-check-input toggle-switch-input" id="notifyReminders" name="notifyReminders" role="switch" />
          <label class="form-check-label" for="notifyReminders" style="margin-bottom:0;">Enable study reminders</label>
        </div>
      </div>
    </div>
    <div class="settings-subpanel">
      <div class="grid-2">
        <label class="field">
          <span data-i18n="settingsQuietFrom">Quiet Hours From</span>
          <input type="time" class="form-control" name="notifyQuietStart" id="notifyQuietStart" />
        </label>
        <label class="field">
          <span data-i18n="settingsQuietTo">Quiet Hours To</span>
          <input type="time" class="form-control" name="notifyQuietEnd" id="notifyQuietEnd" />
        </label>
      </div>
    </div>

    <div class="settings-divider"></div>

    <!-- Collapsible Student Profile & Avatar -->
    <details class="settings-details" open>
      <summary class="settings-row">
        <div class="settings-row-icon" aria-hidden="true">👤</div>
        <div class="settings-row-body">
          <div class="settings-row-title" data-i18n="settingsProfileTitle">Student Profile, Class &amp; Avatar</div>
          <div class="settings-row-sub" data-i18n="settingsProfileSub">Selected class/board updates both Portal &amp; Complete Offline downloads</div>
        </div>
        <span class="settings-chevron" aria-hidden="true">▾</span>
      </summary>
      <div class="settings-subpanel">
        <form id="profileForm" class="stack" novalidate method="post" action="/api/profile">
        <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
          <div class="grid-2">
            <label class="field">
              <span data-i18n="settingsLblFullName">Full Name</span>
              <input type="text" class="form-control" name="name" maxlength="120" placeholder="Your name" />
            </label>
            <label class="field">
              <span data-i18n="settingsLblEmail">Email</span>
              <input type="email" class="form-control" name="email" maxlength="190" readonly placeholder="you@example.com" />
            </label>
            <label class="field">
              <span data-i18n="settingsLblClassTrack">Class / Exam Track</span>
              <select name="studentClass" class="form-select">
                <?php foreach (Catalog::all() as $cls): ?>
                  <option value="<?= Http::esc($cls['id']) ?>"<?= $cls['id'] === $ssrClassVal ? ' selected' : '' ?>><?= Http::esc($cls['label']) ?></option>
                <?php endforeach; ?>
              </select>
            </label>
            <label class="field">
              <span data-i18n="settingsLblBoard">Board</span>
              <select name="board" class="form-select">
                <option value="bseb" data-i18n="settingsBoardBseb">BSEB (Bihar Board)</option>
                <option value="cbse" data-i18n="settingsBoardCbse">CBSE</option>
                <option value="neet" data-i18n="settingsBoardNeet">NEET</option>
                <option value="jee" data-i18n="settingsBoardJee">JEE</option>
              </select>
            </label>
            <label class="field">
              <span data-i18n="settingsLblMedium">Medium</span>
              <select name="medium" class="form-select">
                <option value="hi" data-i18n="settingsMediumHi">Hindi</option>
                <option value="en" data-i18n="settingsMediumEn">English</option>
              </select>
            </label>
            <label class="field">
              <span data-i18n="settingsLblTargetExam">Target Exam</span>
              <input type="text" class="form-control" name="targetExam" maxlength="80" placeholder="e.g. BSEB 2027 Board, NEET 2027" />
            </label>
            <label class="field">
              <span data-i18n="settingsLblBiharDistrict">Bihar District</span>
              <select name="biharDistrict" id="biharDistrictSelect" class="form-select">
                <option value="" data-i18n="settingsDistrictSelect">Select Bihar District…</option>
                <?php foreach (Catalog::biharDistricts() as $dist): ?>
                  <option value="<?= Http::esc($dist) ?>"><?= Http::esc($dist) ?></option>
                <?php endforeach; ?>
              </select>
            </label>
            <label class="field">
              <span data-i18n="settingsLblDailyGoal">Daily Goal (minutes)</span>
              <input type="number" class="form-control" name="dailyGoal" min="0" max="600" placeholder="60" />
            </label>
            <label class="field">
              <span data-i18n="settingsLblPhone">Phone</span>
              <input type="tel" class="form-control" name="phone" maxlength="30" placeholder="+91 ..." />
            </label>
            <label class="field">
              <span data-i18n="settingsLblCity">City</span>
              <input type="text" class="form-control" name="city" maxlength="80" placeholder="Your city" />
            </label>
          </div>

          <div class="field" style="margin-top:6px;">
            <span data-i18n="settingsLblAvatar">Student Avatar</span>
            <input type="hidden" name="avatar" id="avatarInput" value="scholar" />
            <div id="avatarPicker" class="avatar-picker" role="radiogroup" aria-label="Choose Student Avatar">
              <?php foreach (Catalog::studentAvatars() as $av): ?>
                <?php $isDefaultAvatar = ($av['id'] === 'scholar'); ?>
                <button type="button"
                        class="avatar-option<?= $isDefaultAvatar ? ' is-selected' : '' ?>"
                        data-avatar-id="<?= Http::esc($av['id']) ?>"
                        role="radio"
                        aria-checked="<?= $isDefaultAvatar ? 'true' : 'false' ?>"
                        tabindex="<?= $isDefaultAvatar ? '0' : '-1' ?>"
                        title="<?= Http::esc($av['labelEn']) ?>"
                        aria-label="<?= Http::esc($av['labelEn']) ?>">
                  <svg viewBox="0 0 40 40" width="36" height="36" aria-hidden="true">
                    <defs>
                      <linearGradient id="av-g-<?= Http::esc($av['id']) ?>" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stop-color="<?= Http::esc($av['bgA']) ?>" />
                        <stop offset="100%" stop-color="<?= Http::esc($av['bgB']) ?>" />
                      </linearGradient>
                    </defs>
                    <circle cx="20" cy="20" r="19" fill="url(#av-g-<?= Http::esc($av['id']) ?>)" />
                    <g color="<?= Http::esc($av['fg']) ?>"><?= Http::esc($av['glyph']) ?></g>
                  </svg>
                  <span><?= Http::esc($av['labelEn']) ?></span>
                </button>
              <?php endforeach; ?>
            </div>
          </div>

          <div class="actions no-print" style="margin-top:10px;">
            <button type="submit" id="profileSaveBtn" class="btn btn-primary" data-i18n="settingsBtnSaveProfile">Save Profile</button>
            <button type="button" id="profileResetBtn" class="btn btn-outline-secondary" data-i18n="settingsBtnRevertProfile">Revert Changes</button>
          </div>
          <p id="profileMsg" class="muted" style="font-size:12.5px; margin:6px 0 0;"></p>
        </form>
      </div>
    </details>

    <div class="settings-divider"></div>

    <!-- Collapsible Password Reset -->
    <details class="settings-details">
      <summary class="settings-row">
        <div class="settings-row-icon" aria-hidden="true">🔐</div>
        <div class="settings-row-body">
          <div class="settings-row-title" data-i18n="settingsPasswordTitle">Change Password</div>
          <div class="settings-row-sub" data-i18n="settingsPasswordSub">Request a password reset token via email</div>
        </div>
        <span class="settings-chevron" aria-hidden="true">▾</span>
      </summary>
      <div class="settings-subpanel stack">
        <form id="resetRequestForm" class="stack" novalidate method="post" action="/api/auth/password-reset-request">
        <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
          <label class="field">
            <span data-i18n="settingsResetLblEmail">Email</span>
            <input type="email" class="form-control" name="email" required maxlength="190" placeholder="you@example.com" />
          </label>
          <button type="submit" id="resetRequestBtn" class="btn btn-primary btn-sm" data-i18n="settingsBtnSendResetLink">Send Reset Link</button>
        </form>
        <div id="resetRequestMsg" class="status alert alert-secondary" role="status" style="margin-top:6px;"></div>

        <form id="resetForm" class="stack" hidden novalidate method="post" action="/api/auth/password-reset">
        <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
          <label class="field">
            <span data-i18n="settingsResetLblToken">Reset Token</span>
            <input type="text" class="form-control" name="token" required maxlength="120" placeholder="Paste the reset token" />
          </label>
          <label class="field">
            <span data-i18n="settingsResetLblNewPassword">New Password</span>
            <input type="password" class="form-control" name="password" required minlength="8" maxlength="128" placeholder="New password" />
          </label>
          <button type="submit" id="resetBtn" class="btn btn-primary btn-sm" data-i18n="settingsBtnResetPassword">Reset Password</button>
          <button type="button" id="resetCancelBtn" class="btn btn-outline-secondary btn-sm" data-i18n="settingsBtnResetCancel">Cancel</button>
        </form>
        <div id="resetMsg" class="status alert alert-secondary" role="status" style="margin-top:6px;"></div>
      </div>
    </details>
  </div>

  <!-- 5. ANDROID APP & UPDATES -->
  <p class="settings-cat-label" id="webCatApp">ABHYASOS ANDROID APP</p>
  <div class="card apk-download-card apk-banner stack">
    <div class="apk-banner-main">
      <div class="apk-brand-row" style="display:flex; align-items:center; gap:12px;">
        <span class="brand-emblem"><?= portalSvg('brand', 'abhyas-logo-svg') ?></span>
        <div class="apk-banner-copy">
          <div class="apk-banner-title-row" style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <h3 class="apk-banner-title" style="margin:0; font-size:15px;" data-i18n="settingsApkTitle">Get the AbhyasOS Android App</h3>
            <span class="badge apk-version-pill" id="apkReleaseBadgeSettings">Android 7.0+</span>
          </div>
          <p class="apk-banner-desc muted" style="margin:4px 0 0; font-size:13px;">
            Offline notes, timed CBT exams, OpenCode AI online class, and print studio — one signed APK for Android phones.
          </p>
        </div>
      </div>
    </div>
    <div class="apk-banner-actions">
      <a class="btn btn-primary apk-dl-btn" id="apkDownloadBtnSettings" href="https://github.com/abhyasos/abhyasos/releases/latest" target="_blank" rel="noopener noreferrer" data-i18n="settingsApkDownload">
        Download APK
      </a>
      <div class="apk-banner-sublinks">
        <details class="apk-install-help">
          <summary>How to install</summary>
          <ol class="apk-install-steps">
            <li><strong>01</strong> <span data-i18n="settingsApkInstallStep1">Tap Download APK above</span></li>
            <li><strong>02</strong> <span data-i18n="settingsApkInstallStep2">Allow “Install via browser” &amp; open</span></li>
          </ol>
        </details>
        <a href="https://github.com/abhyasos/abhyasos/releases" target="_blank" rel="noopener noreferrer" class="apk-releases-link" data-i18n="settingsApkAllReleases">All releases ↗</a>
      </div>
    </div>
  </div>

  <!-- 6. SOURCE & SUPPORT (GitHub links) -->
  <p class="settings-cat-label" id="webCatSource" data-i18n="settingsCatSource">SOURCE &amp; SUPPORT</p>
  <div class="card settings-group-card">
    <div class="settings-row settings-row-static" style="flex-wrap:wrap; align-items:center;">
      <div class="settings-row-icon" aria-hidden="true">🔗</div>
      <div class="settings-row-body">
        <div class="settings-row-title" id="webSourceTitle" data-i18n="settingsSourceTitle">View on GitHub</div>
        <div class="settings-row-sub" id="webSourceSub" data-i18n="settingsSourceSub">Browse the AbhyasOS source code, releases, and issue tracker on GitHub.</div>
      </div>
      <div class="actions" style="flex-wrap:wrap; gap:8px;">
        <a href="<?= Http::esc(\App\Config\Env::get('GITHUB_REPO', 'https://github.com/abhyasos/abhyasos')) ?>" target="_blank" rel="noopener noreferrer" class="btn btn-primary" data-i18n="settingsBtnViewGithub">View on GitHub ↗</a>
        <a href="<?= Http::esc(\App\Config\Env::get('GITHUB_REPO', 'https://github.com/abhyasos/abhyasos')) ?>/issues/new/choose" target="_blank" rel="noopener noreferrer" class="btn btn-outline-secondary" data-i18n="settingsBtnReportIssue">Report an Issue ↗</a>
      </div>
    </div>
  </div>

  <!-- 6. FIREBASE CLOUD MESSAGING -->
  <p class="settings-cat-label" id="webCatFcm" data-i18n="settingsCatFcm">FIREBASE CLOUD MESSAGING</p>
  <div class="card settings-group-card">
    <div class="settings-subpanel stack">
      <form id="fcmForm" class="stack" novalidate method="post" action="/api/fcm/settings">
        <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
        <div class="grid-2">
          <label class="field">
            <span data-i18n="settingsFcmLblServerKey">FCM Server Key</span>
            <input type="text" class="form-control" name="fcmServerKey" maxlength="255" placeholder="AAA... (from Firebase Console)" />
            <p class="muted small" style="margin-top:4px;">Server key used to send push notifications to devices.</p>
          </label>
          <label class="field">
            <span data-i18n="settingsFcmLblSenderId">FCM Sender ID</span>
            <input type="text" class="form-control" name="fcmSenderId" maxlength="120" placeholder="123456789012" />
            <p class="muted small" style="margin-top:4px;">Sender ID from Firebase Project Settings → Cloud Messaging.</p>
          </label>
        </div>
        <div class="field">
          <label class="field">
            <span data-i18n="settingsFcmLblTopic">Default Topic</span>
            <input type="text" class="form-control" name="fcmTopic" maxlength="120" placeholder="all-students" />
            <p class="muted small" style="margin-top:4px;">Topic devices subscribe to for broadcast notices.</p>
          </label>
        </div>
        <div class="form-check">
          <input type="checkbox" class="form-check-input" id="fcmEnabled" name="fcmEnabled" />
          <label class="form-check-label" for="fcmEnabled">Enable Firebase Cloud Messaging notifications</label>
        </div>
        <div class="actions" style="flex-wrap:wrap; gap:8px; margin-top:10px;">
          <button type="submit" id="fcmSaveBtn" class="btn btn-primary" data-i18n="settingsBtnSaveFcm">Save FCM Settings</button>
          <button type="button" id="fcmTestBtn" class="btn btn-outline-secondary" data-i18n="settingsBtnTestFcm">📬 Send Test Notification</button>
        </div>
        <div id="fcmMsg" class="status alert alert-secondary" role="status" style="margin-top:8px;"></div>
      </form>
    </div>
  </div>

  <!-- 7. ADSENSE -->
  <p class="settings-cat-label" id="webCatAdsense" data-i18n="settingsCatAdsense">GOOGLE ADSENSE</p>
  <div class="card settings-group-card">
    <div class="settings-subpanel stack">
      <form id="adsenseForm" class="stack" novalidate method="post" action="/api/adsense/settings">
        <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
        <div class="grid-2">
          <label class="field">
            <span data-i18n="settingsAdsenseLblPublisherId">Publisher ID</span>
            <input type="text" class="form-control" name="adsensePublisherId" maxlength="64" placeholder="pub-1234567890abcdef" />
            <p class="muted small" style="margin-top:4px;">Your AdSense publisher ID (e.g. pub-XXXXXXXXXXXXXXXX).</p>
          </label>
          <label class="field">
            <span data-i18n="settingsAdsenseLblSlotId">Ad Slot ID</span>
            <input type="text" class="form-control" name="adsenseSlotId" maxlength="64" placeholder="1234567890" />
            <p class="muted small" style="margin-top:4px;">Ad unit / slot ID for banner placements.</p>
          </label>
        </div>
        <div class="form-check">
          <input type="checkbox" class="form-check-input" id="adsenseEnabled" name="adsenseEnabled" />
          <label class="form-check-label" for="adsenseEnabled">Enable AdSense ads on the portal</label>
        </div>
        <div class="actions" style="margin-top:10px;">
          <button type="submit" id="adsenseSaveBtn" class="btn btn-primary" data-i18n="settingsBtnSaveAdsense">Save AdSense Settings</button>
        </div>
        <div id="adsenseMsg" class="status alert alert-secondary" role="status" style="margin-top:8px;"></div>
      </form>
    </div>
  </div>

  <!-- 8. SEO -->
  <p class="settings-cat-label" id="webCatSeo" data-i18n="settingsCatSeo">SEO &amp; META TAGS</p>
  <div class="card settings-group-card">
    <div class="settings-subpanel stack">
      <form id="seoForm" class="stack" novalidate method="post" action="/api/seo/settings">
        <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
        <div class="grid-2">
          <label class="field">
            <span data-i18n="settingsSeoLblSiteTitle">Site Title</span>
            <input type="text" class="form-control" name="seoSiteTitle" maxlength="160" placeholder="AbhyasOS — Class 6–12 Study Portal" />
          </label>
          <label class="field">
            <span data-i18n="settingsSeoLblCanonicalUrl">Canonical URL</span>
            <input type="url" class="form-control" name="seoCanonicalUrl" maxlength="255" placeholder="https://abhyasos.example.com" />
          </label>
        </div>
        <label class="field">
          <span data-i18n="settingsSeoLblMetaDesc">Meta Description</span>
          <textarea class="form-control" name="seoMetaDescription" rows="3" maxlength="320" placeholder="BSEB/CBSE + NEET/JEE bilingual notes, MCQs, CBT mocks, flashcards, and offline study app."></textarea>
        </label>
        <label class="field">
          <span data-i18n="settingsSeoLblKeywords">Keywords</span>
          <input type="text" class="form-control" name="seoKeywords" maxlength="255" placeholder="BSEB, CBSE, NEET, JEE, study notes, mock tests" />
        </label>
        <div class="actions" style="margin-top:10px;">
          <button type="submit" id="seoSaveBtn" class="btn btn-primary" data-i18n="settingsBtnSaveSeo">Save SEO Settings</button>
        </div>
        <div id="seoMsg" class="status alert alert-secondary" role="status" style="margin-top:8px;"></div>
      </form>
    </div>
  </div>

  <!-- 9. GOOGLE ANALYTICS -->
  <p class="settings-cat-label" id="webCatGa" data-i18n="settingsCatGa">GOOGLE ANALYTICS</p>
  <div class="card settings-group-card">
    <div class="settings-subpanel stack">
      <form id="gaForm" class="stack" novalidate method="post" action="/api/analytics/settings">
        <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
        <div class="grid-2">
          <label class="field">
            <span data-i18n="settingsGaLblMeasurementId">GA Measurement ID</span>
            <input type="text" class="form-control" name="gaMeasurementId" maxlength="32" placeholder="G-XXXXXXXXXX" />
            <p class="muted small" style="margin-top:4px;">Google Analytics 4 measurement ID (e.g. G-XXXXXXXXXX).</p>
          </label>
          <label class="field">
            <span data-i18n="settingsGaLblApiSecret">Measurement Protocol API Secret</span>
            <input type="text" class="form-control" name="gaApiSecret" maxlength="128" placeholder="Optional — for server-side events" />
          </label>
        </div>
        <div class="form-check">
          <input type="checkbox" class="form-check-input" id="gaEnabled" name="gaEnabled" />
          <label class="form-check-label" for="gaEnabled">Enable Google Analytics 4 page-view tracking</label>
        </div>
        <div class="actions" style="margin-top:10px;">
          <button type="submit" id="gaSaveBtn" class="btn btn-primary" data-i18n="settingsBtnSaveGa">Save Analytics Settings</button>
        </div>
        <div id="gaMsg" class="status alert alert-secondary" role="status" style="margin-top:8px;"></div>
      </form>
    </div>
  </div>
</section>
