<?php
declare(strict_types=1);

use App\Support\Http;

/** @var string $teamCode */
?>
<section class="section">
  <div class="section-head">
    <div>
      <p class="eyebrow">Server-Scored Simulator</p>
      <h1>CBT Exam Studio</h1>
    </div>
    <div id="cbtTimer" class="timer" hidden>00:00</div>
  </div>

  <form id="cbtSetupForm" class="card filter-bar">
    <label class="field">
      <span>Class</span>
      <select name="class" id="cbtClass">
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
    </label>
    <label class="field">
      <span>Subject</span>
      <select name="subject" id="cbtSubject">
        <option value="physics">Physics</option>
        <option value="chemistry">Chemistry</option>
        <option value="biology">Biology</option>
        <option value="mathematics">Mathematics</option>
        <option value="hindi">Hindi</option>
        <option value="english">English</option>
        <option value="urdu">Urdu</option>
      </select>
    </label>
    <label class="field">
      <span>Chapter IDs (comma)</span>
      <input type="text" name="chapterIds" value="1" placeholder="1,2,3" />
    </label>
    <label class="field">
      <span>Topic IDs (optional)</span>
      <input type="text" name="topicIds" placeholder="physics-1-t2" />
    </label>
    <label class="field">
      <span>Tier</span>
      <select name="tier">
        <option value="board">Board (+1 / 0)</option>
        <option value="foundation">Foundation (+1 / 0)</option>
        <option value="neet">NEET (+4 / -1)</option>
        <option value="jee">JEE (+4 / -1)</option>
      </select>
    </label>
    <label class="field">
      <span>Count</span>
      <input type="number" name="count" min="1" max="60" value="10" />
    </label>
    <label class="field">
      <span>Team Code (optional)</span>
      <input type="text" name="teamCode" maxlength="12" value="<?= Http::esc($teamCode) ?>" placeholder="ABC123" />
    </label>
    <button type="submit" class="btn btn-primary">Generate Test</button>
  </form>

  <p id="cbtStatus" class="status" role="status"></p>

  <div id="cbtWorkspace" hidden class="cbt-layout">
    <div class="card stack">
      <div class="cbt-q-head">
        <span id="cbtQMeta" class="muted">Question 1</span>
      </div>
      <h2 id="cbtQuestionText"></h2>
      <div id="cbtOptions" class="stack"></div>
      <div class="actions">
        <button type="button" id="cbtPrevBtn" class="btn btn-ghost">Previous</button>
        <button type="button" id="cbtClearBtn" class="btn btn-ghost">Clear</button>
        <button type="button" id="cbtReviewBtn" class="btn btn-ghost" title="Mark for Review">★ Review</button>
        <button type="button" id="cbtPauseBtn" class="btn btn-ghost" title="Pause / Resume">⏸ Pause</button>
        <button type="button" id="cbtNextBtn" class="btn">Next</button>
        <button type="button" id="cbtSubmitBtn" class="btn btn-primary">Submit Test</button>
      </div>
    </div>
    <aside class="card stack">
      <h3>Question Palette</h3>
      <div id="cbtPalette" class="palette-grid"></div>
    </aside>
  </div>

  <div id="cbtResult" hidden class="card stack"></div>

  <!-- Pause / Resume overlay -->
  <div id="cbtPauseOverlay" hidden class="cbt-pause-overlay">
    <div class="cbt-pause-card card stack">
      <h2>Test Paused</h2>
      <p class="muted" id="cbtPauseMsg">Your timer is stopped. Resume when you are ready to continue.</p>
      <div class="actions" style="justify-content:center; gap:8px; margin-top:12px;">
        <button type="button" id="cbtResumeBtn" class="btn btn-primary">Resume Test</button>
        <button type="button" id="cbtSubmitPausedBtn" class="btn btn-ghost">Submit &amp; Score</button>
      </div>
    </div>
  </div>

  <!-- Subjective Paper View (printable) -->
  <div id="cbtSubjectiveModal" hidden class="cbt-subjective-modal">
    <div class="cbt-subjective-backdrop"></div>
    <div class="cbt-subjective-panel card stack">
      <div class="cbt-subjective-head">
        <h2 id="cbtSubjTitle">Subjective Paper</h2>
        <button type="button" id="cbtSubjClose" class="btn btn-ghost btn-sm">Close</button>
        <button type="button" id="cbtSubjPrint" class="btn btn-primary btn-sm">Print</button>
      </div>
      <div id="cbtSubjContent" class="cbt-subjective-content stack"></div>
    </div>
  </div>

  <div class="card stack section">
    <div class="section-head">
      <div>
        <h2>Official Model Papers &amp; Exam Packs</h2>
        <p class="muted">Browse BSEB 2027 blueprint sets and launch matching timed CBT mocks.</p>
      </div>
      <div class="toolbar">
        <input type="text" id="papersSearchInput" class="select-sm" placeholder="Filter subject..." aria-label="Filter model papers" />
        <a class="btn btn-ghost btn-sm" href="/analytics">View Analytics</a>
      </div>
    </div>
    <p id="papersStatus" class="status" role="status"></p>
    <div id="cbtPapersGrid" class="subject-grid"></div>
  </div>
</section>
