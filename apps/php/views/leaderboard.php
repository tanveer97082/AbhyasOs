<?php
declare(strict_types=1);

use App\Support\Http;
?>
<section class="section">
  <div class="section-head">
    <div>
      <h1>Topper Leaderboard</h1>
      <p class="muted">Public aggregate rankings from scored CBT attempts. No personal data is displayed.</p>
    </div>
  </div>

  <div id="leaderboardStatus" class="status" role="status"></div>

  <div class="card stack" id="leaderboardCard">
    <div class="table-wrap">
      <table id="leaderboardTable">
        <thead>
          <tr>
            <th style="width:48px;">#</th>
            <th>Handle</th>
            <th style="width:120px;">Class</th>
            <th style="width:140px;" class="num">Best Score</th>
            <th style="width:120px;" class="num">Tests</th>
            <th style="width:140px;" class="num">Avg Accuracy</th>
            <th style="width:160px;">Last Test</th>
          </tr>
        </thead>
        <tbody id="leaderboardBody"></tbody>
      </table>
    </div>
    <p id="leaderboardEmpty" class="muted empty-state" hidden>No submitted attempts yet. Take a CBT test to appear on the leaderboard.</p>
  </div>
</section>
