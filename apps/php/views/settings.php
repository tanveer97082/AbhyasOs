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
        <input type="text" name="biharDistrict" maxlength="80" placeholder="e.g. Patna, Muzaffarpur" />
      </label>
      <label class="field">
        <span>Daily Goal (minutes)</span>
        <input type="number" name="dailyGoal" min="0" max="20" placeholder="60" />
        <p class="muted" style="font-size:12px; margin:4px 0 0;">Daily study goal in minutes (0–20 for UI cap).</p>
      </label>
      <label class="field">
        <span>Avatar URL</span>
        <input type="url" name="avatar" maxlength="255" placeholder="https://..." />
        <p class="muted" style="font-size:12px; margin:4px 0 0;">Profile picture URL.</p>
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

    <div class="actions" style="margin-top:12px;">
      <button type="submit" id="profileSaveBtn" class="btn btn-primary">Save Profile</button>
      <button type="button" id="profileResetBtn" class="btn btn-ghost">Reset Form</button>
    </div>
    <p id="profileMsg" class="muted" style="font-size:12.5px; margin:8px 0 0;"></p>
  </form>

  <!-- Password reset (self-service) -->
  <section class="section" style="margin-top:26px;">
    <div class="section-head"><h2>Change Password</h2></div>
    <div class="card stack">
      <p class="muted">Forgot your password? Request a reset token (emailed to you in production; shown inline here for local testing).</p>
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
    <div class="card apk-download-card stack">
      <div class="apk-brand-row" style="display:flex; align-items:center; gap:12px; margin-bottom:10px;">
        <span class="brand-emblem"><?= portalSvg('brand', 'abhyas-logo-svg') ?></span>
        <div>
          <div style="font-weight:700; font-size:14px;">AbhyasOS Android</div>
          <div class="muted" style="font-size:12px;">v1.0.0 · APK · Class 6–12 · BSEB/CBSE &amp; NEET/JEE</div>
        </div>
      </div>
      <p class="muted" style="margin:0 0 14px;">Study offline with synced notes, flashcards, formula pocket, and timed CBT mocks.</p>
      <a class="btn btn-primary" id="apkDownloadBtnSettings" href="https://github.com/abhyasos/abhyasos/releases/latest" target="_blank" rel="noopener noreferrer" style="width:100%;">
        Download APK (latest)
      </a>
      <p class="muted" style="font-size:12px; margin:10px 0 0;">No account required. The APK opens AbhyasOS offline and syncs progress when you sign in.</p>
    </div>
  </section>
</section>
