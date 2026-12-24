<?php
declare(strict_types=1);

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
      <option value="class12">Class 12 BSEB</option>
      <option value="class12cbse">Class 12 CBSE</option>
      <option value="class11">Class 11 BSEB</option>
      <option value="class11cbse">Class 11 CBSE</option>
      <option value="class10">Class 10</option>
      <option value="class9">Class 9</option>
      <option value="class8">Class 8</option>
      <option value="class7">Class 7</option>
      <option value="class6">Class 6</option>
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
