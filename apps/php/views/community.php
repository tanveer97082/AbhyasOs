<?php
declare(strict_types=1);

use App\Support\Catalog;

$selectedGroupId = isset($_GET['group']) ? (int) $_GET['group'] : 0;
$classes = Catalog::all();
?>
<section class="section community-section">
  <div class="section-head">
    <div>
      <p class="eyebrow">Community Chat</p>
      <h1>Class-wise Anonymous Groups</h1>
    </div>
    <p id="communityStatus" class="muted" role="status" aria-live="polite" style="margin:0;font-size:12px;"></p>
  </div>

  <div class="community-grid">
    <!-- LEFT: Group Browser -->
    <div class="card community-panel">
      <div class="section-head" style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <h2 style="margin:0;font-size:15px;">Active Groups</h2>
        <button id="btnToggleCreateGroup" type="button" class="btn btn-small">+ New Group</button>
      </div>

      <form id="createGroupForm" class="mini-form" hidden>
        <input type="text" name="name" id="newGroupName" required minlength="2" maxlength="120"
               placeholder="e.g. Patna Physics Batch" />
        <div class="community-form-row">
          <select id="newGroupClass" aria-label="Class">
            <?php foreach ($classes as $c): ?>
              <option value="<?= htmlspecialchars($c['id'], ENT_QUOTES, 'UTF-8') ?>">
                <?= htmlspecialchars($c['label'], ENT_QUOTES, 'UTF-8') ?>
              </option>
            <?php endforeach; ?>
          </select>
          <input type="text" id="newGroupSubject" value="physics" maxlength="64" placeholder="Subject (e.g. physics)" />
          <select id="newGroupTier" aria-label="Tier">
            <option value="board">Board</option>
            <option value="foundation">Foundation</option>
            <option value="neet">NEET</option>
            <option value="jee">JEE</option>
          </select>
        </div>
        <button type="submit" class="btn btn-small btn-primary" style="width:100%;">Create Group</button>
      </form>

      <div id="groupList" class="list-view">
        <p class="muted">Loading groups…</p>
      </div>
    </div>

    <!-- RIGHT: Chat View -->
    <div id="chatView" class="card community-panel community-chat-view">
      <input type="hidden" id="selectedGroupId" value="<?= $selectedGroupId > 0 ? $selectedGroupId : 0 ?>">

      <div id="chatEmpty" class="muted empty-state">
        Select a group on the left to start chatting anonymously.
      </div>

      <div id="chatHeader" class="community-chat-header" hidden>
        <div class="community-chat-header-row">
          <div style="min-width:0;">
            <div id="chatGroupName" class="community-chat-title"></div>
            <div id="chatGroupInfo" class="muted" style="font-size:12px;"></div>
          </div>
          <button id="btnToggleLockGroup" type="button" class="btn btn-sm" hidden style="flex-shrink:0;">Lock</button>
        </div>
      </div>

      <div id="chatMessages" class="community-messages" hidden></div>

      <div id="replyBanner" class="community-reply-banner" hidden>
        <span id="replyBannerText">Replying to message…</span>
        <button id="btnCancelReply" type="button" class="btn btn-sm">Cancel</button>
      </div>

      <div id="imagePreview" class="community-image-preview" hidden>
        <img id="imgPreview" alt="Attached preview">
        <button id="btnClearImage" type="button" class="btn btn-sm">Remove</button>
      </div>

      <div id="chatInputArea" class="community-input-area" hidden>
        <textarea id="msgContent" rows="1" maxlength="2000" placeholder="Type an anonymous message…"></textarea>
        <button id="btnAttach" type="button" class="btn btn-sm">Image</button>
        <button id="btnSend" type="button" class="btn btn-primary btn-sm">Send</button>
        <input type="file" id="fileAttach" accept="image/jpeg,image/png,image/webp" hidden>
      </div>
    </div>
  </div>
</section>
