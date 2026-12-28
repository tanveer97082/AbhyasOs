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
    <div class="actions no-print">
      <a class="btn btn-primary" href="/notes">Open Notes Reader</a>
      <a class="btn btn-primary" href="/cbt">Start CBT Exam</a>
      <a class="btn btn-ghost" href="/team">Join Team Hub</a>
    </div>
  </div>
  <div class="kpi-grid">
    <div class="card kpi">
      <span class="muted" data-i18n="kpiIndexedSubjects">Indexed Subjects (All Classes)</span>
      <strong><?= Http::esc($subjectCount) ?></strong>
    </div>
    <div class="card kpi">
      <span class="muted" data-i18n="kpiTopics">Topics Tracked</span>
      <strong id="kpiTopics">0</strong>
    </div>
    <div class="card kpi">
      <span class="muted" data-i18n="kpiTests">Tests Completed</span>
      <strong id="kpiTests">0</strong>
    </div>
    <div class="card kpi">
      <span class="muted" data-i18n="kpiAccuracy">Average Accuracy</span>
      <strong id="kpiAccuracy">0%</strong>
    </div>
  </div>
</section>

<!-- Continue Learning (Phase 8.4) -->
<section class="section" id="dashContinueSection" hidden>
  <div class="section-head">
    <h2 data-i18n="continueLearning">Continue Learning</h2>
    <a class="btn btn-ghost btn-sm" href="/notes" data-i18n="openNotes">Open Notes Reader</a>
  </div>
  <div class="card stack continue-card" id="dashContinueCard">
    <div id="dashContinueEmpty" class="empty-state muted" data-i18n="continueEmpty">No recent chapter. Start reading from Notes.</div>
    <div id="dashContinueContent" hidden>
      <div class="continue-meta" id="dashContinueMeta"></div>
      <div class="actions no-print" style="margin-top:8px;">
        <a class="btn btn-sm btn-primary" id="dashContinueBtn" data-i18n="resumeChapter">Resume Chapter</a>
        <a class="btn btn-sm btn-ghost" href="/notes" data-i18n="openNotes">Open Notes Reader</a>
      </div>
    </div>
  </div>
</section>

<section class="section">
  <div class="section-head">
    <!-- Mobile: horizontally scrollable pill strip; hidden select kept for JS -->
    <div class="class-selector-pills-mobile" id="dashClassFilterPills" aria-label="Filter by class" role="grid">
      <?php foreach (Catalog::all() as $cls): ?>
        <div class="class-selector-pill <?= $cls['id'] === 'class12' ? 'active' : '' ?>" 
             data-value="<?= Http::esc($cls['id']) ?>" 
             role="button"
             tabindex="0"
             aria-label="<?= Http::esc($cls['label']) ?>">
          <?= Http::esc($cls['label']) ?>
        </div>
      <?php endforeach; ?>
    </div>
    <!-- Hidden select kept for JS change listeners -->
    <select id="dashClassFilter" class="select-sm" aria-label="Filter by class" style="display:none;">
      <?php foreach (Catalog::all() as $cls): ?>
        <option value="<?= Http::esc($cls['id']) ?>"<?= $cls['id'] === 'class12' ? ' selected' : '' ?>>
          <?= Http::esc($cls['label']) ?>
        </option>
      <?php endforeach; ?>
    </select>
  </div>

  <script type="text/javascript">
    // Handle pill clicks for mobile class selector
    document.addEventListener('DOMContentLoaded', function() {
      const pills = document.querySelectorAll('#dashClassFilterPills .class-selector-pill');
      const hiddenSelect = document.getElementById('dashClassFilter');

      if (pills.length > 0 && hiddenSelect) {
        const syncActivePill = (val) => {
          pills.forEach(p => p.classList.toggle('active', p.getAttribute('data-value') === val));
        };
        pills.forEach(pill => {
          pill.addEventListener('click', function() {
            const value = this.getAttribute('data-value');
            if (hiddenSelect.querySelector(`option[value="${value}"]`)) {
              hiddenSelect.value = value;
              syncActivePill(value);
              hiddenSelect.dispatchEvent(new Event('change', { bubbles: true }));
            }
          });

          pill.addEventListener('keydown', function(e) {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              this.click();
            }
          });
        });
        hiddenSelect.addEventListener('change', () => syncActivePill(hiddenSelect.value));

        if (hiddenSelect.value === '') {
          const firstPill = pills[0];
          if (firstPill) {
            firstPill.click();
          }
        }
      }
    });
  </script>
    <div id="dashSubjectsGrid" class="subject-grid">
    <div class="card empty-state" data-i18n="loadingSubjects">Loading subjects…</div>
  </div>
</section>

<section class="section">
  <div class="section-head">
    <h2>Quick Revision</h2>
    <div class="actions">
      <span id="dashWelcomeName" class="muted"></span>
      <a class="btn btn-ghost btn-sm" href="/syllabus" data-i18n="syllabusCalendar">Syllabus &amp; Calendar</a>
      <a class="btn btn-ghost btn-sm" href="/leaderboard" data-i18n="leaderboardLink">Leaderboard</a>
    </div>
  </div>
  <div class="quick-rev-grid">
    <a class="card quick-rev-card" href="/flashcards">
      <span class="badge" data-i18n="badgeActiveRecall">Active Recall</span>
      <h3 data-i18n="quickFcTitle">Formula Pocket &amp; Flashcards</h3>
      <p class="muted" data-i18n="quickFcDesc">Flip formulas, definitions, and facts with mastered tracking.</p>
    </a>
    <a class="card quick-rev-card" href="/revision">
      <span class="badge" data-i18n="badgeRecovery">Recovery</span>
      <h3 data-i18n="quickRevTitle">Mistake Book &amp; Pinned Topics</h3>
      <p class="muted" data-i18n="quickRevDesc">Revisit missed questions, bookmarks, and high-priority topics.</p>
    </a>
    <a class="card quick-rev-card" href="/analytics">
      <span class="badge" data-i18n="badgeInsights">Insights</span>
      <h3 data-i18n="quickAnaTitle">Test History &amp; Analytics</h3>
      <p class="muted" data-i18n="quickAnaDesc">Check chapter-wise accuracy bars and weak areas.</p>
    </a>
    <a class="card quick-rev-card" href="/feeds">
      <span class="badge" data-i18n="badgeOfficial">Official</span>
      <h3 data-i18n="quickFeedsTitle">Notices, JEE/NEET &amp; Ebooks</h3>
      <p class="muted" data-i18n="quickFeedsDesc">BSEB 2027 updates, NTA notices, and NCERT PDF links.</p>
    </a>
  </div>
</section>

<section class="section">
  <div class="section-head">
    <h2>Recent CBT Attempts</h2>
    <a class="btn btn-ghost btn-sm" href="/cbt" data-i18n="newTest">New Test</a>
  </div>
  <div id="dashHistory" class="card empty-state" data-i18n="dashHistoryGuest">Sign in to view synced mastery, bookmarks, and CBT history.</div>
</section>

<section class="section">
  <div class="section-head">
    <h2 data-i18n="examCountdown">Exam Countdown</h2>
    <div class="actions no-print">
      <a class="btn btn-ghost btn-sm" href="/syllabus" data-i18n="fullCalendar">Full Calendar</a>
      <a class="btn btn-ghost btn-sm" href="/leaderboard" data-i18n="topperLeaderboard">Topper Leaderboard</a>
    </div>
  </div>
  <div class="card stack exam-countdown-widget">
    <div id="dashCountdown" class="muted" data-i18n="loadingExams" style="font-size:13px;">Loading upcoming exams…</div>
    <div style="font-size:2rem; font-variant-numeric:tabular-nums; font-weight:800; color:var(--brand); margin:6px 0 4px;" id="dashCountdownDays">--</div>
    <div class="muted" id="dashCountdownTarget" style="font-size:12.5px;"></div>
  </div>
</section>

<section class="section">
  <div class="section-head">
    <div>
      <h2 data-i18n="apkSectionTitle">AbhyasOS for Android</h2>
      <p class="muted" data-i18n="apkSectionDesc">Install the Android APK for offline notes, flashcards, and CBT practice on your phone.</p>
    </div>
  </div>
  <div class="card apk-download-card apk-banner stack">
    <div class="apk-banner-main">
      <div class="apk-brand-row" style="display:flex; align-items:center; gap:12px;">
        <span class="brand-emblem"><?= portalSvg('brand', 'abhyas-logo-svg') ?></span>
        <div class="apk-banner-copy">
          <div class="apk-banner-title-row" style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <h3 class="apk-banner-title" data-i18n="apkCardTitle" style="margin:0; font-size:15px;">Get the AbhyasOS Android App</h3>
            <span class="badge apk-version-pill" id="apkReleaseBadge">Android 7.0+</span>
          </div>
          <p class="apk-banner-desc muted" data-i18n="apkCardDesc" style="margin:4px 0 0; font-size:13px;">
            Offline notes, timed CBT exams, AI/OCR tutor and print studio — one signed universal APK for Android phones.
          </p>
        </div>
      </div>
    </div>
    <div class="apk-banner-actions">
      <a class="btn btn-primary apk-dl-btn" id="apkDownloadBtn" data-i18n="apkDownload" href="https://github.com/abhyasos/abhyasos/releases/latest" target="_blank" rel="noopener noreferrer">
        Download APK
      </a>
      <div class="apk-banner-sublinks">
        <details class="apk-install-help">
          <summary data-i18n="apkHowToInstall">How to install</summary>
          <ol class="apk-install-steps">
            <li><strong>01</strong> <span data-i18n="apkStep1">Tap Download APK above</span></li>
            <li><strong>02</strong> <span data-i18n="apkStep2">Allow "Install via browser" &amp; open</span></li>
          </ol>
        </details>
        <a href="https://github.com/abhyasos/abhyasos/releases" target="_blank" rel="noopener noreferrer" class="apk-releases-link" data-i18n="apkAllReleases">All releases ↗</a>
      </div>
    </div>
    <p class="muted" data-i18n="apkFooterNote" style="font-size:12px; margin:0;">No account required. The APK opens AbhyasOS offline and syncs progress when you sign in.</p>
  </div>
</section>