<?php
declare(strict_types=1);
?>
<section class="section">
  <div class="section-head">
    <div>
      <p class="eyebrow" id="revEyebrow">Targeted Recovery</p>
      <h1>Quick Revision &amp; Mistake Book</h1>
    </div>
    <button type="button" id="revRefreshBtn" class="btn btn-sm">Refresh Revision</button>
  </div>

  <p id="revStatus" class="status" role="status"></p>

  <div id="revAuthGate" class="card stack" hidden style="margin-bottom:16px; border:1px dashed var(--brand); background:var(--brand-soft);">
    <div class="actions" style="justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
      <div>
        <strong id="revGateTitle">Sign in to sync your Mistake Book &amp; Pinned Topics</strong>
        <p class="muted" id="revGateDesc" style="margin:4px 0 0;">Save weak topics, review CBT mistakes, and keep chapter bookmarks synced across devices.</p>
      </div>
      <div class="actions">
        <button type="button" id="revSignInBtn" class="btn btn-primary btn-sm">Sign In</button>
        <a href="/cbt" id="revGateCbtLink" class="btn btn-ghost btn-sm">Start CBT Mock</a>
      </div>
    </div>
  </div>

  <div class="grid-2">
    <div class="card stack" id="revPinCard">
      <h2 id="revPinHeading">Pin a Topic for Fast Recall</h2>
      <div id="pinFormGuestNote" class="stack" hidden>
        <p class="muted" id="pinFormGuestMsg">Sign in to pin topics to your personal recall list.</p>
        <div>
          <button type="button" id="revPinSignInBtn" class="btn btn-primary btn-sm">Sign In to Pin Topics</button>
        </div>
      </div>
      <form id="pinTopicForm" class="stack">
        <div class="grid-2">
          <label class="field">
            <span id="revSubjectLabel">Subject</span>
            <select name="subjectId" id="revSubject">
              <option value="physics">Physics</option>
              <option value="chemistry">Chemistry</option>
              <option value="biology">Biology</option>
              <option value="mathematics">Mathematics</option>
            </select>
          </label>
          <label class="field">
            <span id="revTopicPickerLabel">Topic</span>
            <select id="revTopicSelect" aria-label="Select topic">
              <option value="">Loading topics…</option>
            </select>
          </label>
        </div>
        <label class="field">
          <span id="revTopicIdLabel">Topic ID (searchable)</span>
          <input type="text" id="revTopicIdInput" name="topicId" list="revTopicList" required maxlength="120" placeholder="Search or enter topic ID (e.g. physics-1-t2)" autocomplete="off" />
          <datalist id="revTopicList"></datalist>
        </label>
        <label class="field">
          <span id="revTitleLabel">Display Title</span>
          <input type="text" id="revTitleInput" name="title" required maxlength="255" placeholder="Coulomb's Law &amp; Superposition" />
        </label>
        <button type="submit" id="revPinSubmitBtn" class="btn btn-primary btn-sm">Pin Topic</button>
      </form>
    </div>

    <div class="card stack">
      <h2 id="revPinnedHeading">Pinned Topics</h2>
      <div id="revPinnedList" class="stack">
        <p class="muted">Sign in to view and sync pinned topics.</p>
      </div>
    </div>
  </div>

  <div class="card stack section">
    <h2 id="revMistakesHeading">Mistake Book (Wrong &amp; Skipped Topics)</h2>
    <div id="revMistakesList" class="empty-state">Sign in to load topics where you missed questions in CBT tests.</div>
  </div>

  <div class="card stack section">
    <h2 id="revBookmarksHeading">Saved Bookmarks</h2>
    <div id="revBookmarksList" class="empty-state">Sign in to view your saved chapter bookmarks.</div>
  </div>
</section>
