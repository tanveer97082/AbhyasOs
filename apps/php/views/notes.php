<?php
declare(strict_types=1);
?>
<?php use App\Support\Catalog; ?>
<section class="section">
  <div class="section-head">
    <div>
      <p class="eyebrow">Topic-Locked Bilingual Reader</p>
      <h1>Notes Reader &amp; Scoped Practice</h1>
    </div>
    <div class="toolbar">
      <button type="button" id="notesModeToggleBtn" class="btn btn-sm" aria-pressed="true">Topic-by-Topic</button>
      <button type="button" id="langToggleBtn" class="btn btn-ghost btn-sm">Medium: Hindi / English</button>
      <button type="button" id="bookmarkChapterBtn" class="btn btn-sm">Bookmark Chapter</button>
      <button type="button" id="notesPrintBtn" class="btn btn-sm btn-ghost no-print">Print</button>
    </div>
  </div>

  <div class="card filter-bar">
    <label class="field">
      <span>Class</span>
      <select id="notesClass">
        <?php foreach (Catalog::all() as $cls): ?>
          <option value="<?= Http::esc($cls['id']) ?>"<?= $cls['id'] === 'class12' ? ' selected' : '' ?>>
            <?= Http::esc($cls['label']) ?>
          </option>
        <?php endforeach; ?>
      </select>
    </label>
    <label class="field">
      <span>Subject</span>
      <select id="notesSubject">
        <option value="">Select subject…</option>
      </select>
    </label>
    <label class="field">
      <span>Chapter</span>
      <select id="notesChapter">
        <option value="1">Chapter 1</option>
      </select>
    </label>
    <label class="field">
      <span>Topic Filter</span>
      <select id="notesTopic">
        <option value="">All Topics</option>
      </select>
    </label>
    <label class="field">
      <span>Exam Tier</span>
      <select id="notesTier">
        <option value="">All Tiers</option>
        <option value="foundation">Foundation</option>
        <option value="board">Board</option>
        <option value="neet">NEET</option>
        <option value="jee">JEE</option>
      </select>
    </label>
    <button type="button" id="loadChapterBtn" class="btn btn-primary">Load Notes</button>
  </div>

  <p id="notesStatus" class="status" role="status"></p>

  <article id="notesReader" class="stack">
    <div class="card empty-state">Select class, subject, and chapter to read bilingual notes with topic-by-topic navigation and inline tier recall.</div>
  </article>
</section>
