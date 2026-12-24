<?php
declare(strict_types=1);

use App\Support\Http;

/** @var string $teamCode */
?>
<section class="section">
  <div class="section-head">
    <div>
      <p class="eyebrow">Collaborative Practice Lobby</p>
      <h1>Team Study Hub</h1>
    </div>
  </div>

  <div class="grid-2">
    <form id="teamCreateForm" class="card stack">
      <span class="badge">TEAM TEST HUB</span>
      <h2>Create a Team Room</h2>
      <p class="muted">Create a synced quiz lobby and share the live invite link or 6-character code with classmates.</p>
      <label class="field">
        <span>Team / Batch Name</span>
        <input type="text" name="name" required minlength="2" maxlength="120" placeholder="Patna Physics Batch 2027" />
      </label>
      <div class="grid-2">
        <label class="field">
          <span>Class</span>
          <select name="class" id="teamCreateClass">
            <option value="class12">Class 12 BSEB</option>
            <option value="class12cbse">Class 12 CBSE</option>
            <option value="class11">Class 11</option>
            <option value="class10">Class 10</option>
            <option value="class9">Class 9</option>
            <option value="neet_jee">NEET / JEE</option>
          </select>
        </label>
        <label class="field">
          <span>Subject</span>
          <select name="subject" id="teamCreateSubject">
            <option value="physics">Physics</option>
            <option value="chemistry">Chemistry</option>
            <option value="biology">Biology</option>
            <option value="mathematics">Mathematics</option>
          </select>
        </label>
      </div>
      <div class="grid-2">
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

    <form id="teamJoinForm" class="card stack">
      <span class="badge badge-spark">JOIN BY CODE</span>
      <h2>Join or View Lobby</h2>
      <p class="muted">Enter a 6-character room code or open an invite link (`/?team=CODE`) to enter the lobby and leaderboard.</p>
      <label class="field">
        <span>Team Invite Code</span>
        <input type="text" name="code" id="teamCodeInput" required maxlength="12" value="<?= Http::esc($teamCode) ?>" placeholder="ABC234" style="font-family:'JetBrains Mono',monospace;text-transform:uppercase;letter-spacing:0.08em;" />
      </label>
      <div class="actions">
        <button type="submit" class="btn btn-primary">Join Room</button>
        <button type="button" id="teamLookupBtn" class="btn">View Lobby &amp; Leaderboard</button>
      </div>
      <p id="teamStatus" class="status" role="status"></p>
    </form>
  </div>

  <div id="teamDetails" class="section" hidden></div>
</section>
