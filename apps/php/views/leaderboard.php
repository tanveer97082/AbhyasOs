<?php
declare(strict_types=1);

use App\Support\Catalog;
use App\Support\Http;
?>
<section class="section">
  <div class="section-head">
    <div>
      <h1 data-i18n="lbTitle">Topper Leaderboard</h1>
      <p class="muted" id="leaderboardSubtitle" data-i18n="lbSubtitle">Public aggregate rankings from scored CBT attempts. No personal data is displayed.</p>
    </div>
  </div>

  <div class="card filter-bar" id="leaderboardFilters" style="margin-bottom:14px;">
    <label class="field field-compact">
      <span id="leaderboardClassLbl" data-i18n="lbLblClassTrack">Class / Track</span>
      <select id="leaderboardClass">
        <option value="" data-i18n="lbAllClasses">All Classes</option>
        <?php foreach (Catalog::all() as $cls): ?>
          <option value="<?= Http::esc($cls['id']) ?>"><?= Http::esc($cls['label']) ?></option>
        <?php endforeach; ?>
      </select>
    </label>
    <label class="field field-wide">
      <span id="leaderboardSubjectLbl" data-i18n="lbLblSubject">Subject</span>
      <select id="leaderboardSubject">
        <option value="" data-i18n="lbAllSubjects">All Subjects</option>
      </select>
    </label>
  </div>

  <div id="leaderboardStatus" class="status alert alert-secondary" role="status"></div>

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
    <p id="leaderboardEmpty" class="muted empty-state" hidden data-i18n="lbEmpty">No submitted attempts yet. Take a CBT test to appear on the leaderboard.</p>
  </div>
</section>
