<?php
declare(strict_types=1);

use App\Support\Catalog;
use App\Support\Http;
use App\Support\SessionService;

/** @var string $teamCode */
$classes = Catalog::all();
$ssrClassVal = (string) ($ssrClass ?? 'class12');
?>
<section class="section">
  <div class="section-head">
    <div>
      <h1>Team Study Hub</h1>
    </div>
  </div>

  <div class="grid-2 team-hub-grid">
    <form id="teamCreateForm" class="card stack" method="post" action="/api/team/create">
    <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
      <span class="badge">TEAM TEST HUB</span>
      <h2>Create a Team Room</h2>
      <p class="muted">Create a synced quiz lobby and share the live invite link or 6-character code with classmates.</p>
      <label class="field">
        <span>Team / Batch Name</span>
        <input type="text" name="name" required minlength="2" maxlength="120" placeholder="Patna Physics Batch 2027" />
      </label>
      <div class="grid-2 team-hub-grid">
        <label class="field">
          <span>Class / Exam Track</span>
          <select name="class" id="teamCreateClass" data-class-sync>
            <?php foreach ($classes as $cls): ?>
              <option value="<?= Http::esc($cls['id']) ?>"<?= $cls['id'] === $ssrClassVal ? ' selected' : '' ?>><?= Http::esc($cls['label']) ?></option>
            <?php endforeach; ?>
          </select>
        </label>
        <label class="field">
          <span>Subject</span>
          <select name="subject" id="teamCreateSubject">
            <option value="">Select subject…</option>
          </select>
        </label>
      </div>
      <div class="grid-2 team-hub-grid">
        <label class="field">
          <span>Exam Tier</span>
          <select name="tier">
            <option value="board">Board</option>
            <option value="neet">NEET (UG)</option>
            <option value="jee">JEE (Main)</option>
            <option value="foundation">Foundation</option>
          </select>
        </label>
        <label class="field">
          <span>Max Members</span>
          <select name="maxMembers">
            <option value="10">10 Students</option>
            <option value="25">25 Students</option>
            <option value="50" selected>50 Students</option>
            <option value="100">100 Students</option>
          </select>
        </label>
      </div>
      <button type="submit" class="btn btn-primary">Create Team &amp; Get Invite Link</button>
    </form>

    <form id="teamJoinForm" class="card stack" method="post" action="/api/team/join">
    <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
      <span class="badge badge-spark">JOIN BY CODE</span>
      <h2>Join or View Lobby</h2>
      <p class="muted">Enter a 6-character room code or open an invite link (<code>/?team=CODE</code>) to enter the lobby and leaderboard.</p>
      <label class="field">
        <span>Team Invite Code</span>
        <input type="text" name="code" id="teamCodeInput" required maxlength="12" value="<?= Http::esc($teamCode) ?>" placeholder="ABC234" style="font-family:'JetBrains Mono',monospace;text-transform:uppercase;letter-spacing:0.08em;" />
      </label>
      <div class="actions no-print">
        <button type="submit" class="btn btn-primary">Join Room</button>
        <button type="button" id="teamLookupBtn" class="btn">View Lobby &amp; Leaderboard</button>
      </div>
      <p id="teamStatus" class="status alert alert-secondary" role="status"></p>
    </form>
  </div>

  <div id="myTeamsSection" class="card stack section" hidden>
    <div class="section-head" style="margin-bottom:4px;">
      <div>
        <h2 id="myTeamsHeading" style="margin:0;">My Team Rooms</h2>
        <p class="muted" id="myTeamsSub" style="margin:2px 0 0;">Rooms you created or joined — open a lobby or launch a synced team test in one tap.</p>
      </div>
      <button type="button" id="myTeamsRefreshBtn" class="btn btn-sm btn-outline-secondary">Refresh</button>
    </div>
    <div id="myTeamsList" class="stack"></div>
  </div>

  <div id="teamDetails" class="section" hidden></div>
</section>
