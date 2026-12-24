<?php
declare(strict_types=1);
?>
<section class="section">
  <div class="section-head">
    <div>
      <p class="eyebrow">Performance Intelligence</p>
      <h1>Test History &amp; Analytics</h1>
    </div>
    <button type="button" id="anaRefreshBtn" class="btn btn-sm">Refresh Analytics</button>
  </div>

  <p id="anaStatus" class="status" role="status"></p>

  <div id="anaKpis" class="kpi-grid-4"></div>

  <div class="grid-2 section">
    <div class="card stack">
      <h2>Chapter-Wise Accuracy</h2>
      <div id="anaChapters" class="stack">
        <p class="muted">Sign in to view your chapter-wise accuracy bars.</p>
      </div>
    </div>
    <div class="card stack">
      <h2>Weak Areas (&lt; 60% Accuracy)</h2>
      <div id="anaWeakAreas" class="stack">
        <p class="muted">Complete a CBT mock to identify weak topics automatically.</p>
      </div>
    </div>
  </div>

  <div class="card stack section">
    <h2>Past Quiz Attempts</h2>
    <div id="anaAttempts" class="empty-state">Sign in to load your submitted quiz history.</div>
  </div>
</section>
