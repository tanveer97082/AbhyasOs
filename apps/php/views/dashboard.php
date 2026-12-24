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
    <h2>Recent CBT Attempts</h2>
    <a class="btn btn-ghost btn-sm" href="/cbt">New Test</a>
  </div>
  <div id="dashHistory" class="card empty-state">Sign in to view synced mastery, bookmarks, and CBT history.</div>
</section>
