<?php
declare(strict_types=1);

use App\Support\Catalog;
use App\Support\Http;

/** @var array<int, array<string, mixed>> $subjects */
$subjectCount = count($subjects);
?>
<section class="hero">
  <div>
    <p class="eyebrow">AbhyasOS · Oracle Cloud PHP Portal</p>
    <h1>Focused Study, Topic-Scoped Practice &amp; Timed CBT Mocks</h1>
    <p class="lead">
      Browse bilingual Class 6–12 BSEB &amp; CBSE notes, practice only the MCQs tied to your current topic and exam tier,
      and run shared team mock tests with server-side scoring.
    </p>
    <div class="actions">
      <a class="btn btn-primary" href="/notes">Open Notes Reader</a>
      <a class="btn" href="/cbt">Start CBT Exam</a>
      <a class="btn btn-ghost" href="/team">Join Team Hub</a>
    </div>
  </div>
  <div class="kpi-grid">
    <div class="card kpi">
      <span class="muted">Indexed Subjects</span>
      <strong><?= Http::esc($subjectCount) ?></strong>
    </div>
    <div class="card kpi">
      <span class="muted">Topics Tracked</span>
      <strong id="kpiTopics">0</strong>
    </div>
    <div class="card kpi">
      <span class="muted">Tests Completed</span>
      <strong id="kpiTests">0</strong>
    </div>
    <div class="card kpi">
      <span class="muted">Average Accuracy</span>
      <strong id="kpiAccuracy">0%</strong>
    </div>
  </div>
</section>

<section class="section">
  <div class="section-head">
    <h2>Browse Subjects</h2>
    <select id="dashClassFilter" class="select-sm" aria-label="Filter by class">
      <?php foreach (Catalog::all() as $cls): ?>
        <option value="<?= Http::esc($cls['id']) ?>"<?= $cls['id'] === 'class12' ? ' selected' : '' ?>>
          <?= Http::esc($cls['label']) ?>
        </option>
      <?php endforeach; ?>
    </select>
  </div>
  <div id="dashSubjectsGrid" class="subject-grid"></div>
</section>

<section class="section">
  <div class="section-head">
    <h2>Quick Revision</h2>
    <span id="dashWelcomeName" class="muted"></span>
  </div>
  <div class="quick-rev-grid">
    <a class="card quick-rev-card" href="/flashcards">
      <span class="badge">Active Recall</span>
      <h3>Formula Pocket &amp; Flashcards</h3>
      <p class="muted">Flip formulas, definitions, and facts with mastered tracking.</p>
    </a>
    <a class="card quick-rev-card" href="/revision">
      <span class="badge">Recovery</span>
      <h3>Mistake Book &amp; Pinned Topics</h3>
      <p class="muted">Revisit missed questions, bookmarks, and high-priority topics.</p>
    </a>
    <a class="card quick-rev-card" href="/analytics">
      <span class="badge">Insights</span>
      <h3>Test History &amp; Analytics</h3>
      <p class="muted">Check chapter-wise accuracy bars and weak areas.</p>
    </a>
    <a class="card quick-rev-card" href="/feeds">
      <span class="badge">Official</span>
      <h3>Notices, JEE/NEET &amp; Ebooks</h3>
      <p class="muted">BSEB 2027 updates, NTA notices, and NCERT PDF links.</p>
    </a>
  </div>
</section>

<section class="section">
  <div class="section-head">
    <h2>Recent CBT Attempts</h2>
    <a class="btn btn-ghost btn-sm" href="/cbt">New Test</a>
  </div>
  <div id="dashHistory" class="card empty-state">Sign in to view synced mastery, bookmarks, and CBT history.</div>
</section>

<section class="section">
  <div class="section-head">
    <h2>Exam Countdown</h2>
    <a class="btn btn-ghost btn-sm" href="/syllabus">Full Calendar</a>
  </div>
  <div class="card stack exam-countdown-widget">
    <div id="dashCountdown" class="muted" style="font-size:13px;">Loading upcoming exams…</div>
    <div style="font-size:2rem; font-variant-numeric:tabular-nums; font-weight:800; color:var(--brand); margin:6px 0 4px;" id="dashCountdownDays">--</div>
    <div class="muted" id="dashCountdownTarget" style="font-size:12.5px;"></div>
  </div>
</section>

<section class="section">
  <div class="section-head">
    <div>
      <h2>AbhyasOS for Android</h2>
      <p class="muted">Install the Android APK for offline notes, flashcards, and CBT practice on your phone.</p>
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
    <p class="muted" style="margin:0 0 14px;">Study offline with synced notes, flashcards, formula pocket, and timed CBT mocks. Install the APK from the link below.</p>
    <a class="btn btn-primary" id="apkDownloadBtn" href="https://github.com/abhyasos/abhyasos/releases/latest" target="_blank" rel="noopener noreferrer" style="width:100%;">
      Download APK (latest)
    </a>
    <p class="muted" style="font-size:12px; margin:10px 0 0;">No account required. The APK opens AbhyasOS offline and syncs progress when you sign in.</p>
  </div>
</section>

<script>
(() => {
  'use strict';
  const daysNode = document.getElementById('dashCountdownDays');
  const targetNode = document.getElementById('dashCountdownTarget');
  const statusNode = document.getElementById('dashCountdown');
  if (!daysNode) return;
  const isHi = typeof AbhyasApp !== 'undefined' && AbhyasApp.getLang && AbhyasApp.getLang() === 'hi';
  async function load() {
    try {
      const res = await fetch('/api/feeds/exam-calendar', { credentials: 'same-origin', headers: { 'X-Requested-With': 'XMLHttpRequest' } });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'Failed to load exams.');
      const exams = (data.calendar || {}).exams || [];
      const now = new Date();
      let nearest = null;
      let nearestDays = Infinity;
      for (const e of exams) {
        const days = Math.ceil((new Date(e.date) - now) / (86400 * 1000));
        if (days >= 0 && days < nearestDays) { nearestDays = days; nearest = e; }
      }
      if (nearest) {
        daysNode.textContent = nearestDays;
        targetNode.textContent = nearest.title + ' · ' + nearest.date;
        if (statusNode) { statusNode.textContent = isHi ? 'आगामी परीक्षा' : 'Next exam'; statusNode.className = 'muted'; }
      } else {
        daysNode.textContent = '—';
        targetNode.textContent = isHi ? 'कोई आगामी परीक्षा नहीं।' : 'No upcoming exams.';
        if (statusNode) statusNode.textContent = '';
      }
    } catch (err) {
      if (statusNode) { statusNode.textContent = err.message; statusNode.className = 'status is-error'; }
    }
  }
  load();
})();
</script>

