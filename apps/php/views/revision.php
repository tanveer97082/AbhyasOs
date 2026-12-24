<?php
declare(strict_types=1);
?>
<section class="section">
  <div class="section-head">
    <div>
      <p class="eyebrow">Targeted Recovery</p>
      <h1>Quick Revision &amp; Mistake Book</h1>
    </div>
    <button type="button" id="revRefreshBtn" class="btn btn-sm">Refresh Revision</button>
  </div>

  <p id="revStatus" class="status" role="status"></p>

  <div class="grid-2">
    <div class="card stack">
      <h2>Pin a Topic for Fast Recall</h2>
      <form id="pinTopicForm" class="stack">
        <div class="grid-2">
          <label class="field">
            <span>Topic ID</span>
            <input type="text" name="topicId" required maxlength="120" placeholder="physics-1-t2" />
          </label>
          <label class="field">
            <span>Subject</span>
            <select name="subjectId">
              <option value="physics">Physics</option>
              <option value="chemistry">Chemistry</option>
              <option value="biology">Biology</option>
              <option value="mathematics">Mathematics</option>
            </select>
          </label>
        </div>
        <label class="field">
          <span>Display Title</span>
          <input type="text" name="title" required maxlength="255" placeholder="Coulomb's Law &amp; Superposition" />
        </label>
        <button type="submit" class="btn btn-primary btn-sm">Pin Topic</button>
      </form>
    </div>

    <div class="card stack">
      <h2>Pinned Topics</h2>
      <div id="revPinnedList" class="stack">
        <p class="muted">Sign in to view and sync pinned topics.</p>
      </div>
    </div>
  </div>

  <div class="card stack section">
    <h2>Mistake Book (Wrong &amp; Skipped Topics)</h2>
    <div id="revMistakesList" class="empty-state">Sign in to load topics where you missed questions in CBT tests.</div>
  </div>

  <div class="card stack section">
    <h2>Saved Bookmarks</h2>
    <div id="revBookmarksList" class="empty-state">Sign in to view your saved chapter bookmarks.</div>
  </div>
</section>
