<?php
declare(strict_types=1);

use App\Support\Http;
?>
<section class="section">
  <div class="section-head">
    <div>
      <h1>Topper Leaderboard</h1>
      <p class="muted" id="leaderboardSubtitle">Public aggregate rankings from scored CBT attempts. No personal data is displayed.</p>
    </div>
  </div>

  <div id="leaderboardStatus" class="status" role="status"></div>

  <div class="card stack" id="leaderboardCard">
    <div class="table-wrap">
      <table id="leaderboardTable">
        <thead>
          <tr>
            <th style="width:48px;">#</th>
            <th data-lb-i18n="colHandle">Handle</th>
            <th style="width:140px;" data-lb-i18n="colClass">Class</th>
            <th style="width:140px;" class="num" data-lb-i18n="colBestScore">Best Score</th>
            <th style="width:120px;" class="num" data-lb-i18n="colTests">Tests</th>
            <th style="width:140px;" class="num" data-lb-i18n="colAvgAcc">Avg Accuracy</th>
            <th style="width:160px;" data-lb-i18n="colLastTest">Last Test</th>
          </tr>
        </thead>
        <tbody id="leaderboardBody"></tbody>
      </table>
    </div>
    <p id="leaderboardEmpty" class="muted empty-state" hidden>No submitted attempts yet. Take a CBT test to appear on the leaderboard.</p>
  </div>
</section>
