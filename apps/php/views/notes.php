<?php
declare(strict_types=1);
?>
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
    </div>
  </div>

  <div class="card filter-bar">
    <label class="field">
      <span>Class</span>
      <select id="notesClass">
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
      <select id="notesSubject">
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
