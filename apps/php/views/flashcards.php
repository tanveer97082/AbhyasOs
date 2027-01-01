<?php
declare(strict_types=1);

use App\Support\Catalog;
use App\Support\Http;
?>
<section class="section">
  <div class="section-head">
    <div>
      <h1 data-i18n="fcTitle">Flashcards &amp; Concept Pocket</h1>
    </div>
    <span id="fcMasteryBadge" class="badge" data-i18n="fcMasteryBadge">0 / 0 Mastered</span>
  </div>

  <div class="card filter-bar">
    <label class="field">
      <span data-i18n="fcLblClass">Class</span>
      <select id="fcClass" data-class-sync>
        <?php foreach (Catalog::all() as $cls): ?>
          <option value="<?= Http::esc($cls['id']) ?>"<?= $cls['id'] === 'class12' ? ' selected' : '' ?>>
            <?= Http::esc($cls['label']) ?>
          </option>
        <?php endforeach; ?>
      </select>
    </label>
    <label class="field">
      <span data-i18n="fcLblSubject">Subject</span>
      <select id="fcSubject">
        <option value="">Select subject…</option>
      </select>
    </label>
    <label class="field">
      <span data-i18n="fcLblChapter">Chapter</span>
      <select id="fcChapterSelect">
        <option value="1" data-i18n="fcChapter1">Chapter 1</option>
      </select>
      <input type="hidden" id="fcChapterId" value="1" />
    </label>
    <label class="field">
      <span data-i18n="fcLblCardType">Card Type</span>
      <select id="fcTypeFilter">
        <option value="all" data-i18n="fcTypeAll">All Cards</option>
        <option value="formula" data-i18n="fcTypeFormula">Formulas &amp; Key Concepts</option>
        <option value="definition" data-i18n="fcTypeDefinition">Definitions</option>
        <option value="fact" data-i18n="fcTypeFact">Key Facts</option>
        <option value="point" data-i18n="fcTypeConcept">Concepts</option>
      </select>
    </label>
    <button type="button" id="fcLoadBtn" class="btn btn-primary" data-i18n="fcBtnLoadDeck">Load Deck</button>
  </div>

  <p id="fcStatus" class="status alert alert-secondary" role="status"></p>

  <div id="fcStage" class="fc-stage section" hidden>
    <div id="fcCard" class="fc-card" tabindex="0" role="button" aria-label="Flip flashcard">
      <div class="fc-inner">
        <div class="fc-face fc-front">
          <span id="fcCardMeta" class="badge" data-i18n="fcMetaDefinition">Definition</span>
          <h2 id="fcFrontText"></h2>
          <p class="muted" data-i18n="fcTapReveal">Tap or press Enter to reveal answer</p>
        </div>
        <div class="fc-face fc-back">
          <span id="fcBackMeta" class="badge" data-i18n="fcMetaAnswer">Answer</span>
          <p id="fcBackText" class="fc-answer"></p>
        </div>
      </div>
    </div>

    <div class="actions fc-controls no-print">
      <button type="button" id="fcPrevBtn" class="btn btn-outline-secondary" data-i18n="fcBtnPrevious">Previous</button>
      <button type="button" id="fcFlipBtn" class="btn" data-i18n="fcBtnFlip">Flip Card</button>
      <button type="button" id="fcMasterBtn" class="btn btn-primary" data-i18n="fcBtnMastered">Mark as Mastered</button>
      <button type="button" id="fcNextBtn" class="btn btn-outline-secondary" data-i18n="fcBtnNext">Next</button>
    </div>
  </div>

  <div id="fcPocket" class="section stack"></div>
</section>
