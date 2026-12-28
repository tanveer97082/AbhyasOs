<?php
declare(strict_types=1);

use App\Support\Catalog;
use App\Support\Http;
?>
<section class="section">
  <div class="section-head">
    <div>
      <h1>Account Settings</h1>
      <p class="muted">Manage your profile, exam target, and preferences. Changes sync across devices when signed in.</p>
    </div>
  </div>

  <div id="settingsStatus" class="status" role="status"></div>

  <form id="profileForm" class="card stack" novalidate>
    <div class="grid-2">
      <label class="field">
        <span>Full Name</span>
        <input type="text" name="name" maxlength="120" placeholder="Your name" />
      </label>
      <label class="field">
        <span>Email</span>
        <input type="email" name="email" maxlength="190" readonly placeholder="you@example.com" />
        <p class="muted" style="font-size:12px; margin:4px 0 0;">Email cannot be changed here.</p>
      </label>
      <label class="field">
        <span>Class / Exam Track</span>
        <select name="studentClass">
          <?php foreach (Catalog::all() as $cls): ?>
            <option value="<?= Http::esc($cls['id']) ?>"><?= Http::esc($cls['label']) ?></option>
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
        <p class="muted" style="font-size:12px; margin:4px 0 0;">Daily study goal in minutes (0–600).</p>
      </label>
      <label class="field">
        <span>Appearance Theme</span>
        <select id="settingsThemeSelect">
          <option value="light">Studio Light</option>
          <option value="dark">Obsidian Dark</option>
          <option value="sepia">Warm Sepia</option>
          <option value="editorial">Editorial Paper</option>
          <option value="midnight">Midnight Slate</option>
          <option value="cyber">Cyber High-Contrast</option>
          <option value="eye-shield">Amber Eye-Shield</option>
        </select>
      </label>
      <label class="field">
        <span>Text Size</span>
        <div class="tier-seg-rail" role="group" aria-label="Text size">
          <button type="button" class="tier-seg-btn" data-scale="0.90" title="90%">90%</button>
          <button type="button" class="tier-seg-btn" data-scale="1.00" title="100%">100%</button>
          <button type="button" class="tier-seg-btn" data-scale="1.125" title="112%">112%</button>
          <button type="button" class="tier-seg-btn" data-scale="1.25" title="125%">125%</button>
        </div>
        <p class="muted" style="font-size:12px; margin:4px 0 0;">Scales reading text across the portal.</p>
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

    <div class="actions no-print" style="margin-top:12px;">
      <button type="submit" id="profileSaveBtn" class="btn btn-primary">Save Profile</button>
      <button type="button" id="profileResetBtn" class="btn btn-ghost">Reset Form</button>
    </div>
    <p id="profileMsg" class="muted" style="font-size:12.5px; margin:8px 0 0;"></p>
  </form>

  <!-- Notification Preferences (Phase 8.4) -->
  <section class="section" style="margin-top:26px;">
    <div class="section-head"><h2>Notification Preferences</h2></div>
    <div class="card stack">
      <div class="field" style="display:flex; align-items:center; gap:10px; margin-bottom:10px;">
        <input type="checkbox" id="notifyReminders" name="notifyReminders" class="checkbox" />
        <label for="notifyReminders" style="flex:1; font-weight:600;">Study Reminders</label>
        <span id="notifyRemindersValue" class="badge" style="font-size:11px;">Off</span>
      </div>
      <p class="muted" style="font-size:12.5px; margin:0 0 10px;">Opt-in reminders to keep up with your daily study goal.</p>
      <div class="grid-2" style="margin-top:8px;">
        <label class="field">
          <span>Quiet Hours From</span>
          <input type="time" name="notifyQuietStart" id="notifyQuietStart" />
        </label>
        <label class="field">
          <span>Quiet Hours To</span>
          <input type="time" name="notifyQuietEnd" id="notifyQuietEnd" />
        </label>
      </div>
      <p class="muted" style="font-size:12px; margin:6px 0 0;">No reminders during your do-not-disturb window.</p>
    </div>
  </section>

  <!-- Password reset (self-service) -->
  <section class="section" style="margin-top:26px;">
    <div class="section-head"><h2>Change Password</h2></div>
    <div class="card stack">
      <p class="muted">Request a password reset token. In production, tokens are delivered securely (never exposed publicly in the API response).</p>
      <form id="resetRequestForm" class="stack" novalidate>
        <label class="field">
          <span>Email</span>
          <input type="email" name="email" required maxlength="190" placeholder="you@example.com" />
        </label>
        <button type="submit" id="resetRequestBtn" class="btn btn-primary btn-sm">Send Reset Link</button>
      </form>
      <div id="resetRequestMsg" class="status" role="status" style="margin-top:8px;"></div>

      <form id="resetForm" class="stack" hidden novalidate>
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
      <div id="resetMsg" class="status" role="status" style="margin-top:8px;"></div>
    </div>
  </section>

  <!-- Android APK download card -->
  <section class="section">
    <div class="section-head">
      <div>
        <h2>AbhyasOS for Android</h2>
        <p class="muted">Install the APK for offline notes, flashcards, and CBT practice.</p>
      </div>
    </div>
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
              Offline notes, timed CBT exams, AI/OCR tutor and print studio — one signed universal APK for Android phones.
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
      <p class="muted" style="font-size:12px; margin:0;">No account required. The APK opens AbhyasOS offline and syncs progress when you sign in.</p>
    </div>
  </section>
</section>
