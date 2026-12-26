<?php
declare(strict_types=1);

use App\Support\Catalog;
use App\Support\Http;
?>
<section class="section">
  <div class="section-head">
    <div>
      <p class="eyebrow">Concept &amp; Formula Pocket · Active Recall</p>
      <h1>Flashcards &amp; Concept Pocket</h1>
    </div>
    <span id="fcMasteryBadge" class="badge">0 / 0 Mastered</span>
  </div>

  <div class="card filter-bar">
    <label class="field">
      <span>Class</span>
      <select id="fcClass" data-class-sync>
        <?php foreach (Catalog::all() as $cls): ?>
          <option value="<?= Http::esc($cls['id']) ?>"<?= $cls['id'] === 'class12' ? ' selected' : '' ?>>
            <?= Http::esc($cls['label']) ?>
          </option>
        <?php endforeach; ?>
      </select>
    </label>
    <label class="field">
      <span>Subject</span>
      <select id="fcSubject">
        <option value="">Select subject…</option>
      </select>
    </label>
    <label class="field">
      <span>Chapter</span>
      <select id="fcChapterSelect">
        <option value="1">Chapter 1</option>
      </select>
      <input type="hidden" id="fcChapterId" value="1" />
    </label>
    <label class="field">
      <span>Card Type</span>
      <select id="fcTypeFilter">
        <option value="all">All Cards</option>
        <option value="formula">Formulas &amp; Key Concepts</option>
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

    <div class="actions fc-controls no-print">
      <button type="button" id="fcPrevBtn" class="btn btn-ghost">Previous</button>
      <button type="button" id="fcFlipBtn" class="btn">Flip Card</button>
      <button type="button" id="fcMasterBtn" class="btn btn-primary">Mark as Mastered</button>
      <button type="button" id="fcNextBtn" class="btn btn-ghost">Next</button>
    </div>
  </div>

  <div id="fcPocket" class="section stack"></div>
</section>
