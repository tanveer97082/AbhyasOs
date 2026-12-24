<?php
declare(strict_types=1);
?>
<section class="section">
  <div class="section-head">
    <div>
      <p class="eyebrow">Formula Pocket &amp; Active Recall</p>
      <h1>Flashcards &amp; Formula Pocket</h1>
    </div>
    <span id="fcMasteryBadge" class="badge">0 / 0 Mastered</span>
  </div>

  <div class="card filter-bar">
    <label class="field">
      <span>Class</span>
      <select id="fcClass" data-class-sync>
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
      <select id="fcSubject">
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
      <span>Chapter ID</span>
      <input type="number" id="fcChapterId" min="1" max="50" value="1" />
    </label>
    <label class="field">
      <span>Card Type</span>
      <select id="fcTypeFilter">
        <option value="all">All Cards</option>
        <option value="formula">Formulas</option>
        <option value="definition">Definitions</option>
        <option value="fact">Key Facts</option>
        <option value="point">Concepts</option>
      </select>
    </label>
    <button type="button" id="fcLoadBtn" class="btn btn-primary">Load Deck</button>
  </div>

  <p id="fcStatus" class="status" role="status"></p>

  <div id="fcStage" class="fc-stage section" hidden>
    <div id="fcCard" class="fc-card" tabindex="0" role="button" aria-label="Flip flashcard">
      <div class="fc-inner">
        <div class="fc-face fc-front">
          <span id="fcCardMeta" class="badge">Definition</span>
          <h2 id="fcFrontText"></h2>
          <p class="muted">Tap or press Enter to reveal answer</p>
        </div>
        <div class="fc-face fc-back">
          <span id="fcBackMeta" class="badge">Answer</span>
          <p id="fcBackText" class="fc-answer"></p>
        </div>
      </div>
    </div>

    <div class="actions fc-controls">
      <button type="button" id="fcPrevBtn" class="btn btn-ghost">Previous</button>
      <button type="button" id="fcFlipBtn" class="btn">Flip Card</button>
      <button type="button" id="fcMasterBtn" class="btn btn-primary">Mark as Mastered</button>
      <button type="button" id="fcNextBtn" class="btn btn-ghost">Next</button>
    </div>
  </div>

  <div id="fcPocket" class="section stack"></div>
</section>
