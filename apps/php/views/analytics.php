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

  <div class="card stack section" id="anaTagIntelCard">
    <div class="actions" style="justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
      <h2 id="anaTagIntelHeading" style="margin:0;">Tag &amp; Hierarchy Intelligence</h2>
      <span class="muted" id="anaTagIntelSub" style="font-size:12.5px;">Level · PYQ · Subtype · Skill · Exam Alignment · Medium · Topic / Sub-Topic</span>
    </div>
    <div id="anaTagIntelBody" class="grid-2" style="gap:16px; margin-top:10px;">
      <p class="muted">Sign in and complete a CBT mock to unlock tag &amp; hierarchy accuracy analytics.</p>
    </div>
  </div>

  <div class="card stack section">
    <h2 id="anaAttemptsHeading">Past Quiz Attempts</h2>
    <p class="muted" id="anaAttemptsHint" style="margin:0; font-size:12.5px;">Click any attempt row to review questions, answers, and solutions.</p>
    <div id="anaAttempts" class="stack">Sign in above to load your submitted quiz history.</div>
  </div>
</section>

<div id="anaReviewModal" class="modal" hidden role="dialog" aria-modal="true" aria-labelledby="anaReviewTitle">
  <div class="modal-card modal-card-wide" style="max-width:780px; max-height:88vh; overflow-y:auto;">
    <div class="modal-head">
      <div>
        <h2 id="anaReviewTitle" style="margin:0;">Test Solutions Review</h2>
        <p id="anaReviewMeta" class="muted" style="margin:4px 0 0; font-size:12.5px;"></p>
      </div>
      <button type="button" id="anaReviewCloseBtn" class="icon-btn" aria-label="Close">×</button>
    </div>
    <div id="anaReviewFilters" class="actions" style="margin:10px 0;"></div>
    <div id="anaReviewBody" class="stack"></div>
  </div>
</div>
