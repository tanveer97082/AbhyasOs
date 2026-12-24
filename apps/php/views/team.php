<?php
declare(strict_types=1);

use App\Support\Http;

/** @var string $teamCode */
?>
<section class="section">
  <div class="section-head">
    <div>
      <p class="eyebrow">Collaborative Practice</p>
      <h1>Team Hub &amp; Group Tests</h1>
    </div>
  </div>

  <div class="grid-2">
    <form id="teamCreateForm" class="card stack">
      <h2>Create a Team Room</h2>
      <label class="field">
        <span>Team Name</span>
        <input type="text" name="name" required minlength="2" maxlength="120" placeholder="Patna Physics Batch 2027" />
      </label>
      <div class="grid-2">
        <label class="field">
          <span>Class</span>
          <select name="class">
            <option value="class12">Class 12 BSEB</option>
            <option value="class12cbse">Class 12 CBSE</option>
            <option value="class11">Class 11</option>
            <option value="class10">Class 10</option>
          </select>
        </label>
        <label class="field">
          <span>Subject</span>
          <select name="subject">
            <option value="physics">Physics</option>
            <option value="chemistry">Chemistry</option>
            <option value="biology">Biology</option>
            <option value="mathematics">Mathematics</option>
          </select>
        </label>
      </div>
      <label class="field">
        <span>Target Tier</span>
        <select name="tier">
          <option value="board">Board</option>
          <option value="neet">NEET</option>
          <option value="jee">JEE</option>
          <option value="foundation">Foundation</option>
        </select>
      </label>
      <button type="submit" class="btn btn-primary">Create Team &amp; Get Link</button>
    </form>

    <form id="teamJoinForm" class="card stack">
      <h2>Join or View Team</h2>
      <label class="field">
        <span>Team Code</span>
        <input type="text" name="code" id="teamCodeInput" required maxlength="12" value="<?= Http::esc($teamCode) ?>" placeholder="ABC123" />
      </label>
      <div class="actions">
        <button type="submit" class="btn btn-primary">Join Team</button>
        <button type="button" id="teamLookupBtn" class="btn">View Leaderboard</button>
      </div>
      <p id="teamStatus" class="status" role="status"></p>
    </form>
  </div>

  <div id="teamDetails" class="card stack section" hidden></div>
</section>
