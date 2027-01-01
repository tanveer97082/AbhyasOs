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
      <h1 id="settingsPageHeading">Settings</h1>
      <p class="muted" id="settingsPageSub">Manage theme, complete offline class downloads &amp; storage, OpenCode AI classes, and your account.</p>
    </div>
    <div class="actions no-print">
      <a class="btn btn-sm btn-primary" href="/ai-class">🎓 AI Online Class</a>
    </div>
  </div>

  <div id="settingsStatus" class="status" role="status"></div>

  <!-- 1. APPEARANCE & THEME MANAGEMENT -->
  <p class="settings-cat-label" id="webCatAppearance">APPEARANCE &amp; THEME</p>
  <div class="card settings-group-card">
    <div class="settings-row settings-row-static">
      <div class="settings-row-icon" aria-hidden="true">🎨</div>
      <div class="settings-row-body">
        <div class="settings-row-title" id="webThemeTitle">App &amp; Portal Theme</div>
        <div class="settings-row-sub" id="webThemeSub">Choose from 7 reading-calibrated themes or set an accent color</div>
      </div>
      <select id="settingsThemeSelect" class="select-sm" aria-label="Appearance Theme">
        <option value="light">Studio Light</option>
        <option value="dark">Obsidian Dark</option>
        <option value="sepia">Warm Sepia</option>
        <option value="editorial">Editorial Paper</option>
        <option value="midnight">Midnight Slate</option>
        <option value="cyber">Cyber High-Contrast</option>
        <option value="eye-shield">Amber Eye-Shield</option>
      </select>
    </div>

    <div class="settings-subpanel">
      <div class="theme-swatch-grid settings-theme-grid" role="radiogroup" aria-label="Theme Gallery">
        <button type="button" class="theme-swatch" data-theme="light" aria-label="Studio Light">
          <span class="swatch-pair"><span class="swatch-dot" style="background:#f8fafc;border-color:#cbd5e1;"></span><span class="swatch-accent" style="background:#059669;"></span></span>
          <span class="swatch-label">Studio Light</span>
        </button>
        <button type="button" class="theme-swatch" data-theme="dark" aria-label="Obsidian Dark">
          <span class="swatch-pair"><span class="swatch-dot" style="background:#09090b;border-color:#334155;"></span><span class="swatch-accent" style="background:#10b981;"></span></span>
          <span class="swatch-label">Obsidian Dark</span>
        </button>
        <button type="button" class="theme-swatch" data-theme="sepia" aria-label="Warm Sepia">
          <span class="swatch-pair"><span class="swatch-dot" style="background:#f4ecd8;border-color:#d1bfa0;"></span><span class="swatch-accent" style="background:#1d4ed8;"></span></span>
          <span class="swatch-label">Warm Sepia</span>
        </button>
        <button type="button" class="theme-swatch" data-theme="editorial" aria-label="Editorial Paper">
          <span class="swatch-pair"><span class="swatch-dot" style="background:#faf8f5;border-color:#d6d3d1;"></span><span class="swatch-accent" style="background:#2563eb;"></span></span>
          <span class="swatch-label">Editorial Paper</span>
        </button>
        <button type="button" class="theme-swatch" data-theme="midnight" aria-label="Midnight Slate">
          <span class="swatch-pair"><span class="swatch-dot" style="background:#0b1120;border-color:#334155;"></span><span class="swatch-accent" style="background:#3b82f6;"></span></span>
          <span class="swatch-label">Midnight Slate</span>
        </button>
        <button type="button" class="theme-swatch" data-theme="cyber" aria-label="Cyber High-Contrast">
          <span class="swatch-pair"><span class="swatch-dot" style="background:#050505;border-color:#3f3f46;"></span><span class="swatch-accent" style="background:#facc15;"></span></span>
          <span class="swatch-label">Cyber Contrast</span>
        </button>
        <button type="button" class="theme-swatch" data-theme="eye-shield" aria-label="Amber Eye-Shield">
          <span class="swatch-pair"><span class="swatch-dot" style="background:#080705;border-color:#3a3226;"></span><span class="swatch-accent" style="background:#d97706;"></span></span>
          <span class="swatch-label">Eye-Shield</span>
        </button>
      </div>
    </div>

    <div class="settings-divider"></div>

    <div class="settings-row settings-row-static" style="flex-wrap:wrap;">
      <div class="settings-row-icon" aria-hidden="true">✨</div>
      <div class="settings-row-body">
        <div class="settings-row-title" id="webAccentTitle">Accent Color</div>
        <div class="settings-row-sub" id="webAccentSub">Override buttons, badges &amp; focus highlights with contrast safety</div>
      </div>
      <div class="accent-chip-row" id="webAccentRow">
        <button type="button" class="accent-chip" data-accent="" title="Theme Default">Default</button>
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
        <div class="settings-row-title" id="webScaleTitle">Text Size</div>
        <div class="settings-row-sub" id="webScaleSub">Scales reading text across the portal</div>
      </div>
      <div class="tier-seg-rail" role="group" aria-label="Text size">
        <button type="button" class="tier-seg-btn" data-scale="0.90" title="90%">90%</button>
        <button type="button" class="tier-seg-btn" data-scale="1.00" title="100%">100%</button>
        <button type="button" class="tier-seg-btn" data-scale="1.125" title="112%">112%</button>
        <button type="button" class="tier-seg-btn" data-scale="1.25" title="125%">125%</button>
      </div>
    </div>
  </div>

  <!-- 2. STUDY & OFFLINE LIBRARY (SELECTED CLASS + STORAGE MANAGEMENT) -->
  <p class="settings-cat-label" id="webCatOffline">STUDY &amp; OFFLINE LIBRARY (SELECTED CLASS)</p>
  <div class="card settings-group-card">
    <div class="settings-row settings-row-static" style="flex-wrap:wrap;">
      <div class="settings-row-icon" aria-hidden="true">📥</div>
      <div class="settings-row-body">
        <div class="settings-row-title" id="webOfflineClassTitle">Complete Offline Mode · <span id="webOfflineClassLabel"><?= Http::esc($ssrClassLbl) ?></span></div>
        <div class="settings-row-sub" id="webOfflineClassSub">Download all notes, topics, papers &amp; study pages for your selected class so you can read without internet</div>
      </div>
      <div class="actions">
        <span class="badge" id="webOfflinePackBadge">NOT SAVED</span>
        <button type="button" id="webOfflineDownloadBtn" class="btn btn-sm btn-primary">Download Class</button>
        <button type="button" id="webOfflineCancelBtn" class="btn btn-sm btn-ghost" hidden>Cancel</button>
      </div>
    </div>

    <div id="webOfflineProgressWrap" class="settings-subpanel" hidden>
      <div class="offline-progress-track">
        <div id="webOfflineProgressBar" class="offline-progress-fill" style="width:0%;"></div>
      </div>
      <p id="webOfflineProgressText" class="muted" style="font-size:12px; margin:6px 0 0;">Preparing offline pack…</p>
    </div>

    <div class="settings-divider"></div>

    <!-- Storage Management inside the same Offline Class card -->
    <div class="settings-row settings-row-static" style="flex-wrap:wrap;">
      <div class="settings-row-icon" aria-hidden="true">💾</div>
      <div class="settings-row-body">
        <div class="settings-row-title" id="webStorageTitle">Storage Management</div>
        <div class="settings-row-sub" id="webStorageSummary">Calculating browser offline &amp; cache storage…</div>
      </div>
      <div class="actions">
        <button type="button" id="webClearTempCacheBtn" class="btn btn-sm btn-ghost">Clear Temp Cache</button>
        <button type="button" id="webClearOfflinePackBtn" class="btn btn-sm btn-ghost">Remove Offline Class</button>
      </div>
    </div>
    <div class="settings-subpanel" id="webStorageBreakdownBox" style="padding-top:4px;">
      <div class="storage-stat-grid">
        <div class="storage-stat-pill"><span class="muted">Offline Class Pack</span><strong id="stOfflineCount">0 files</strong></div>
        <div class="storage-stat-pill"><span class="muted">Temporary Page/Data Cache</span><strong id="stTempCacheCount">0 entries</strong></div>
        <div class="storage-stat-pill"><span class="muted">Total Site Storage</span><strong id="stEstimatedUsage">--</strong></div>
      </div>
    </div>
  </div>

  <!-- 3. AI TUTOR & OPENCODE -->
  <p class="settings-cat-label" id="webCatAi">AI TUTOR &amp; OPENCODE</p>
  <div class="card settings-group-card" id="settingsOpenCodeSection">
    <div class="settings-row settings-row-static" style="flex-wrap:wrap;">
      <div class="settings-row-icon" aria-hidden="true">🌐</div>
      <div class="settings-row-body">
        <div class="settings-row-title">OpenCode Online AI (BYO API Key)</div>
        <div class="settings-row-sub" id="settingsOpenCodeSub">Use your own OpenCode Zen, OpenRouter, Gemini, OpenAI, or Groq key</div>
      </div>
      <span class="badge" id="settingsOpenCodeBadge">SETUP</span>
    </div>

    <div class="settings-subpanel stack" style="gap:10px;">
      <div class="grid-2">
        <label class="field">
          <span>Provider Preset</span>
          <select id="webOcProvider">
            <option value="opencode_zen">OpenCode Zen</option>
            <option value="openrouter">OpenRouter</option>
            <option value="gemini">Google Gemini (OpenAI API)</option>
            <option value="openai">OpenAI</option>
            <option value="groq">Groq (Ultra-Fast)</option>
            <option value="custom">Custom HTTPS Endpoint</option>
          </select>
        </label>
        <label class="field">
          <span>Model ID</span>
          <input type="text" id="webOcModel" list="webOcModelsList" placeholder="qwen3-coder" autocomplete="off" />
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
          <input type="url" id="webOcBaseUrl" placeholder="https://opencode.ai/zen/v1" autocomplete="off" />
        </label>
        <label class="field">
          <span>API Key (<span id="webOcKeyMask">Not set</span>)</span>
          <input type="password" id="webOcApiKey" placeholder="Enter API key (saved locally only)" autocomplete="off" />
        </label>
      </div>
      <div style="display:flex; gap:14px; flex-wrap:wrap;">
        <label style="display:flex; align-items:center; gap:8px; cursor:pointer; font-size:13px;">
          <input type="checkbox" id="webOcEnabled" class="checkbox" />
          <span>Enable OpenCode Online AI</span>
        </label>
        <label style="display:flex; align-items:center; gap:8px; cursor:pointer; font-size:13px;">
          <input type="checkbox" id="webOcPreferOnline" class="checkbox" checked />
          <span>Prefer Online when connected</span>
        </label>
      </div>
      <div id="webOcStatus" class="status" role="status" data-auto-hide="1" hidden></div>
      <div class="actions" style="flex-wrap:wrap;">
        <button type="button" id="webOcSaveBtn" class="btn btn-sm btn-primary">Save OpenCode Settings</button>
        <button type="button" id="webOcTestBtn" class="btn btn-sm btn-ghost">⚡ Test Connection</button>
        <button type="button" id="webOcClearBtn" class="btn btn-sm btn-ghost">Clear Key</button>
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
  <p class="settings-cat-label" id="webCatAccount">EXPERIENCE, PROFILE &amp; SECURITY</p>
  <div class="card settings-group-card">
    <div class="settings-row settings-row-static" style="flex-wrap:wrap;">
      <div class="settings-row-icon" aria-hidden="true">🔔</div>
      <div class="settings-row-body">
        <div class="settings-row-title">Study Reminders &amp; Quiet Hours</div>
        <div class="settings-row-sub">Opt-in reminders to keep up with your daily study goal</div>
      </div>
      <div style="display:flex; align-items:center; gap:10px;">
        <span id="notifyRemindersValue" class="badge" style="font-size:11px;">Off</span>
        <label class="toggle-switch" aria-label="Enable study reminders">
          <input type="checkbox" id="notifyReminders" name="notifyReminders" class="toggle-switch-input" role="switch" />
          <span class="toggle-switch-track" aria-hidden="true"></span>
        </label>
      </div>
    </div>
    <div class="settings-subpanel">
      <div class="grid-2">
        <label class="field">
          <span>Quiet Hours From</span>
          <input type="time" name="notifyQuietStart" id="notifyQuietStart" />
        </label>
        <label class="field">
          <span>Quiet Hours To</span>
          <input type="time" name="notifyQuietEnd" id="notifyQuietEnd" />
        </label>
      </div>
    </div>

    <div class="settings-divider"></div>

    <!-- Collapsible Student Profile & Avatar -->
    <details class="settings-details" open>
      <summary class="settings-row">
        <div class="settings-row-icon" aria-hidden="true">👤</div>
        <div class="settings-row-body">
          <div class="settings-row-title">Student Profile, Class &amp; Avatar</div>
          <div class="settings-row-sub">Selected class/board updates both Portal &amp; Complete Offline downloads</div>
        </div>
        <span class="settings-chevron" aria-hidden="true">▾</span>
      </summary>
      <div class="settings-subpanel">
        <form id="profileForm" class="stack" novalidate>
        <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
          <div class="grid-2">
            <label class="field">
              <span>Full Name</span>
              <input type="text" name="name" maxlength="120" placeholder="Your name" />
            </label>
            <label class="field">
              <span>Email</span>
              <input type="email" name="email" maxlength="190" readonly placeholder="you@example.com" />
            </label>
            <label class="field">
              <span>Class / Exam Track</span>
              <select name="studentClass">
                <?php foreach (Catalog::all() as $cls): ?>
                  <option value="<?= Http::esc($cls['id']) ?>"<?= $cls['id'] === $ssrClassVal ? ' selected' : '' ?>><?= Http::esc($cls['label']) ?></option>
                <?php endforeach; ?>
              </select>
            </label>
            <label class="field">
              <span>Board</span>
              <select name="board">
                <option value="bseb">BSEB (Bihar Board)</option>
                <option value="cbse">CBSE</option>
                <option value="neet">NEET</option>
                <option value="jee">JEE</option>
              </select>
            </label>
            <label class="field">
              <span>Medium</span>
              <select name="medium">
                <option value="hi">Hindi</option>
                <option value="en">English</option>
              </select>
            </label>
            <label class="field">
              <span>Target Exam</span>
              <input type="text" name="targetExam" maxlength="80" placeholder="e.g. BSEB 2027 Board, NEET 2027" />
            </label>
            <label class="field">
              <span>Bihar District</span>
              <select name="biharDistrict" id="biharDistrictSelect">
                <option value="">Select Bihar District…</option>
                <?php foreach (Catalog::biharDistricts() as $dist): ?>
                  <option value="<?= Http::esc($dist) ?>"><?= Http::esc($dist) ?></option>
                <?php endforeach; ?>
              </select>
            </label>
            <label class="field">
              <span>Daily Goal (minutes)</span>
              <input type="number" name="dailyGoal" min="0" max="600" placeholder="60" />
            </label>
            <label class="field">
              <span>Phone</span>
              <input type="tel" name="phone" maxlength="30" placeholder="+91 ..." />
            </label>
            <label class="field">
              <span>City</span>
              <input type="text" name="city" maxlength="80" placeholder="Your city" />
            </label>
          </div>

          <div class="field" style="margin-top:6px;">
            <span>Student Avatar</span>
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
                    <g color="<?= Http::esc($av['fg']) ?>"><?= $av['glyph'] ?></g>
                  </svg>
                  <span><?= Http::esc($av['labelEn']) ?></span>
                </button>
              <?php endforeach; ?>
            </div>
          </div>

          <div class="actions no-print" style="margin-top:10px;">
            <button type="submit" id="profileSaveBtn" class="btn btn-primary">Save Profile</button>
            <button type="button" id="profileResetBtn" class="btn btn-ghost">Revert Changes</button>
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
          <div class="settings-row-title">Change Password</div>
          <div class="settings-row-sub">Request a password reset token via email</div>
        </div>
        <span class="settings-chevron" aria-hidden="true">▾</span>
      </summary>
      <div class="settings-subpanel stack">
        <form id="resetRequestForm" class="stack" novalidate>
        <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
          <label class="field">
            <span>Email</span>
            <input type="email" name="email" required maxlength="190" placeholder="you@example.com" />
          </label>
          <button type="submit" id="resetRequestBtn" class="btn btn-primary btn-sm">Send Reset Link</button>
        </form>
        <div id="resetRequestMsg" class="status" role="status" style="margin-top:6px;"></div>

        <form id="resetForm" class="stack" hidden novalidate>
        <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
          <label class="field">
            <span>Reset Token</span>
            <input type="text" name="token" required maxlength="120" placeholder="Paste the reset token" />
          </label>
          <label class="field">
            <span>New Password</span>
            <input type="password" name="password" required minlength="8" maxlength="128" placeholder="New password" />
          </label>
          <button type="submit" id="resetBtn" class="btn btn-primary btn-sm">Reset Password</button>
          <button type="button" id="resetCancelBtn" class="btn btn-ghost btn-sm">Cancel</button>
        </form>
        <div id="resetMsg" class="status" role="status" style="margin-top:6px;"></div>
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
            <h3 class="apk-banner-title" style="margin:0; font-size:15px;">Get the AbhyasOS Android App</h3>
            <span class="badge apk-version-pill" id="apkReleaseBadgeSettings">Android 7.0+</span>
          </div>
          <p class="apk-banner-desc muted" style="margin:4px 0 0; font-size:13px;">
            Offline notes, timed CBT exams, OpenCode AI online class, and print studio — one signed APK for Android phones.
          </p>
        </div>
      </div>
    </div>
    <div class="apk-banner-actions">
      <a class="btn btn-primary apk-dl-btn" id="apkDownloadBtnSettings" href="https://github.com/abhyasos/abhyasos/releases/latest" target="_blank" rel="noopener noreferrer">
        Download APK
      </a>
      <div class="apk-banner-sublinks">
        <details class="apk-install-help">
          <summary>How to install</summary>
          <ol class="apk-install-steps">
            <li><strong>01</strong> <span>Tap Download APK above</span></li>
            <li><strong>02</strong> <span>Allow “Install via browser” &amp; open</span></li>
          </ol>
        </details>
        <a href="https://github.com/abhyasos/abhyasos/releases" target="_blank" rel="noopener noreferrer" class="apk-releases-link">All releases ↗</a>
      </div>
    </div>
  </div>
</section>
