<?php
declare(strict_types=1);

use App\Support\Catalog;
use App\Support\SessionService;

$selectedGroupId = isset($_GET['group']) ? (int) $_GET['group'] : 0;
$classes = Catalog::all();
?>
<section class="section community-section">
  <div class="section-head">
    <div>
      <h1 data-i18n="communityTitle">Class-wise Anonymous Groups</h1>
    </div>
    <p id="communityStatus" class="muted" role="status" aria-live="polite" style="margin:0;font-size:12px;"></p>
  </div>

  <div class="community-grid">
    <!-- LEFT: Group Browser -->
    <div class="card community-panel">
      <div class="section-head" style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <h2 style="margin:0;font-size:15px;" data-i18n="commGroupsTitle">Subject Channels &amp; Rooms</h2>
        <button id="btnToggleCreateGroup" type="button" class="btn btn-small" data-i18n="commNewGroup" hidden>+ New Group</button>
      </div>

      <form id="createGroupForm" class="mini-form" hidden method="post" action="/api/v1/community/groups">
      <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
        <input type="text" name="name" id="newGroupName" required minlength="2" maxlength="120"
               data-i18n-placeholder="commGroupNamePh" placeholder="e.g. Patna Physics Batch" />
        <div class="community-form-row">
          <select id="newGroupClass" name="class" aria-label="Class">
            <?php foreach ($classes as $c): ?>
              <option value="<?= htmlspecialchars($c['id'], ENT_QUOTES, 'UTF-8') ?>">
                <?= htmlspecialchars($c['label'], ENT_QUOTES, 'UTF-8') ?>
              </option>
            <?php endforeach; ?>
          </select>
          <input type="text" name="subject" id="newGroupSubject" value="physics" maxlength="64" data-i18n-placeholder="commGroupSubPh" placeholder="Subject (e.g. physics)" />
          <select id="newGroupTier" name="tier" aria-label="Tier">
            <option value="board" data-i18n="commTierBoard">Board</option>
            <option value="foundation" data-i18n="commTierFoundation">Foundation</option>
            <option value="neet" data-i18n="commTierNeet">NEET</option>
            <option value="jee" data-i18n="commTierJee">JEE</option>
          </select>
        </div>
        <button type="submit" class="btn btn-small btn-primary" style="width:100%;" data-i18n="commCreateGroup">Create Group</button>
      </form>

      <div id="groupList" class="list-view">
        <p class="muted" data-i18n="commLoadingGroups">Loading groups…</p>
      </div>
    </div>

    <!-- RIGHT: Chat View -->
    <div id="chatView" class="card community-panel community-chat-view">
      <input type="hidden" id="selectedGroupId" value="<?= Http::esc($selectedGroupId > 0 ? $selectedGroupId : 0) ?>">

      <div id="chatEmpty" class="muted empty-state" data-i18n="commEmpty">
        Select a group on the left to start chatting anonymously.
      </div>

      <div id="chatHeader" class="community-chat-header" hidden>
        <div class="community-chat-header-row">
          <div style="min-width:0;">
            <div id="chatGroupName" class="community-chat-title"></div>
            <div id="chatGroupInfo" class="muted" style="font-size:12px;"></div>
          </div>
          <button id="btnToggleLockGroup" type="button" class="btn btn-sm" hidden style="flex-shrink:0;" data-i18n="commLock">Lock</button>
        </div>
      </div>

      <div id="chatMessages" class="community-messages" hidden></div>

      <div id="replyBanner" class="community-reply-banner" hidden>
        <span id="replyBannerText" data-i18n="commReplyingTo">Replying to message…</span>
        <button id="btnCancelReply" type="button" class="btn btn-sm" data-i18n="commCancel">Cancel</button>
      </div>

      <div id="imagePreview" class="community-image-preview" hidden>
        <img id="imgPreview" alt="Attached preview">
        <button id="btnClearImage" type="button" class="btn btn-sm" data-i18n="commRemove">Remove</button>
      </div>

      <div id="chatInputArea" class="community-input-area" hidden>
        <textarea id="msgContent" rows="1" maxlength="2000" data-i18n-placeholder="commMsgPh" placeholder="Type an anonymous message…"></textarea>
        <button id="btnAttach" type="button" class="btn btn-sm" data-i18n="commImage">Image</button>
        <button id="btnSend" type="button" class="btn btn-primary btn-sm" data-i18n="commSend">Send</button>
        <input type="file" id="fileAttach" accept="image/jpeg,image/png,image/webp" hidden>
      </div>
    </div>
  </div>
</section>
