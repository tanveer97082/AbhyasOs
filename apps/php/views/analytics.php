<?php
declare(strict_types=1);
?>
<section class="section">
  <div class="section-head">
    <div>
      <p class="eyebrow" id="anaEyebrow">Performance Intelligence</p>
      <h1>Test History &amp; Analytics</h1>
    </div>
    <button type="button" id="anaRefreshBtn" class="btn btn-sm">Refresh Analytics</button>
  </div>

  <p id="anaStatus" class="status" role="status"></p>

  <div id="anaGuestBanner" class="card stack" hidden style="margin-bottom:16px; border:1px dashed var(--brand); background:var(--brand-soft);">
    <div class="actions" style="justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
      <div>
        <strong id="anaGateTitle">Sign in to unlock personal test analytics</strong>
        <p class="muted" id="anaGateDesc" style="margin:4px 0 0;">Track chapter-wise accuracy, weak topics, and scored CBT history across devices.</p>
      </div>
      <div class="actions">
        <button type="button" id="anaSignInBtn" class="btn btn-primary btn-sm">Sign In</button>
        <a href="/cbt" id="anaGateCbtLink" class="btn btn-ghost btn-sm">Start CBT Mock</a>
      </div>
    </div>
  </div>

  <div id="anaKpis" class="kpi-grid-4"></div>

  <div class="grid-2 section">
    <div class="card stack">
      <h2 id="anaChaptersHeading">Chapter-Wise Accuracy</h2>
      <div id="anaChapters" class="stack">
        <p class="muted">Sign in to view your chapter-wise accuracy bars.</p>
      </div>
    </div>
    <div class="card stack">
      <h2 id="anaWeakHeading">Weak Areas (&lt; 60% Accuracy)</h2>
      <div id="anaWeakAreas" class="stack">
        <p class="muted">Complete a CBT mock to identify weak topics automatically.</p>
      </div>
    </div>
  </div>

  <div class="card stack section">
    <h2 id="anaAttemptsHeading">Past Quiz Attempts</h2>
    <div id="anaAttempts" class="empty-state">Sign in to load your submitted quiz history.</div>
  </div>
</section>
