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
    <div id="chatView" class="card community-panel" style="display:flex;flex-direction:column;">
      <input type="hidden" id="selectedGroupId" value="<?= $selectedGroupId > 0 ? $selectedGroupId : 0 ?>">

      <div id="chatEmpty" class="muted" style="padding:24px;text-align:center;">
        Select a group on the left to start chatting anonymously.
      </div>

      <div id="chatHeader" style="display:none;margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid var(--border, #e0e0e0);">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
          <div style="min-width:0;">
            <div id="chatGroupName" style="font-weight:700;font-size:15px;"></div>
            <div id="chatGroupInfo" class="muted" style="font-size:12px;"></div>
          </div>
          <button id="btnToggleLockGroup" type="button" class="btn btn-small" style="display:none;flex-shrink:0;">Lock</button>
        </div>
      </div>

      <div id="chatMessages" style="display:none;flex:1;overflow-y:auto;margin-bottom:8px;padding-right:4px;"></div>

      <div id="replyBanner" style="display:none;padding:6px 10px;margin-bottom:6px;border-radius:8px;background:rgba(25,118,210,0.08);font-size:12px;align-items:center;justify-content:space-between;gap:8px;">
        <span id="replyBannerText">Replying to message…</span>
        <button id="btnCancelReply" type="button" class="btn btn-small">Cancel</button>
      </div>

      <div id="imagePreview" style="display:none;margin-bottom:6px;align-items:center;gap:8px;">
        <img id="imgPreview" style="max-height:110px;border-radius:6px;" alt="Attached preview">
        <button id="btnClearImage" type="button" class="btn btn-small">Remove</button>
      </div>

      <div id="chatInputArea" style="display:none;">
        <textarea id="msgContent" rows="1" maxlength="2000" placeholder="Type an anonymous message…"></textarea>
        <button id="btnAttach" type="button" class="btn btn-small">Image</button>
        <button id="btnSend" type="button" class="btn btn-primary btn-small">Send</button>
        <input type="file" id="fileAttach" accept="image/jpeg,image/png,image/webp" style="display:none;">
      </div>
    </div>
  </div>
</section>

<script type="module">
(() => {
  const statusEl = document.getElementById('communityStatus');
  const groupListEl = document.getElementById('groupList');
  const createForm = document.getElementById('createGroupForm');
  const selectedGroupInput = document.getElementById('selectedGroupId');
  const chatEmptyEl = document.getElementById('chatEmpty');
  const chatHeaderEl = document.getElementById('chatHeader');
  const chatMessagesEl = document.getElementById('chatMessages');
  const chatInputAreaEl = document.getElementById('chatInputArea');
  const msgContentEl = document.getElementById('msgContent');
  const replyBannerEl = document.getElementById('replyBanner');
  const replyBannerTextEl = document.getElementById('replyBannerText');
  const imagePreviewEl = document.getElementById('imagePreview');
  const imgPreviewEl = document.getElementById('imgPreview');
  const fileAttachEl = document.getElementById('fileAttach');

  let activeGroupId = parseInt(selectedGroupInput.value, 10) || 0;
  let activeGroup = null;
  let isStaff = false;
  let replyToMessageId = null;
  let uploadedImageUrl = '';
  let pollTimer = null;
  const expandedReplies = new Set();
  const lockGroupBtn = document.getElementById('btnToggleLockGroup');

  function setStatus(msg, isError = false) {
    statusEl.textContent = msg || '';
    statusEl.style.color = isError ? '#dc2626' : '';
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text == null ? '' : String(text);
    return div.innerHTML;
  }

  function safeImageSrc(url) {
    if (!url || typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (trimmed.includes('..') || trimmed.startsWith('//') || trimmed.includes('\\')) return '';
    if (trimmed.startsWith('/uploads/') || trimmed.startsWith('https://')) return trimmed;
    return '';
  }

  async function checkStaffRole() {
    try {
      const res = await fetch('/api/auth/me', { credentials: 'same-origin' });
      if (!res.ok) {
        isStaff = false;
      } else {
        const data = await res.json();
        isStaff = Boolean(data && data.ok && Array.isArray(data.capabilities) && data.capabilities.length > 0);
      }
    } catch {
      isStaff = false;
    }
    if (activeGroup) updateChatHeader(activeGroup);
  }

  function formatTime(isoStr) {
    if (!isoStr) return '';
    const normalized = isoStr.includes('T') ? isoStr : isoStr.replace(' ', 'T') + 'Z';
    const ms = new Date(normalized).getTime();
    if (Number.isNaN(ms)) return isoStr;
    const diff = Math.max(0, Date.now() - ms);
    const min = Math.floor(diff / 60000);
    const hour = Math.floor(diff / 3600000);
    const day = Math.floor(diff / 86400000);
    if (day > 0) return `${day} day${day === 1 ? '' : 's'} ago`;
    if (hour > 0) return `${hour} hour${hour === 1 ? '' : 's'} ago`;
    if (min > 0) return `${min} min ago`;
    return 'just now';
  }

  function csrfHeaders(extra = {}) {
    const meta = document.querySelector('meta[name="csrf-token"]');
    const token = meta ? meta.getAttribute('content') : '';
    return token ? { ...extra, 'X-CSRF-Token': token } : extra;
  }

  async function loadGroups() {
    try {
      const res = await fetch('/api/v1/community/groups', { credentials: 'same-origin' });
      const data = await res.json();
      if (!data.ok) {
        groupListEl.innerHTML = `<p class="muted">${escapeHtml(data.error || 'Could not load groups.')}</p>`;
        return;
      }
      const groups = Array.isArray(data.groups) ? data.groups : [];
      if (groups.length === 0) {
        groupListEl.innerHTML = '<p class="muted">No groups yet. Create one above.</p>';
        return;
      }
      groupListEl.innerHTML = '';
      groups.forEach((g) => {
        const el = document.createElement('div');
        el.className = 'group-item' + (g.id === activeGroupId ? ' selected' : '');
        el.dataset.groupId = String(g.id);
        el.innerHTML = `
          <div class="group-class">${escapeHtml(g.classId)} · ${escapeHtml(g.subjectId)} · ${escapeHtml(g.tier)}${g.isLocked ? ' · Locked' : ''}</div>
          <div class="group-name">${escapeHtml(g.name)}</div>
          <div class="group-count">${Number(g.messageCount || 0)} messages</div>
        `;
        el.addEventListener('click', () => selectGroup(g));
        groupListEl.appendChild(el);
        if (g.id === activeGroupId) {
          updateChatHeader(g);
        }
      });
    } catch (err) {
      groupListEl.innerHTML = '<p class="muted">Network error loading groups.</p>';
    }
  }

  function updateChatHeader(g) {
    activeGroup = g;
    document.getElementById('chatGroupName').textContent = g.name + (g.isLocked ? ' (Locked)' : '');
    document.getElementById('chatGroupInfo').textContent = `Class: ${g.classId} • Subject: ${g.subjectId} • Tier: ${g.tier}`;
    if (lockGroupBtn) {
      lockGroupBtn.style.display = isStaff ? 'inline-flex' : 'none';
      lockGroupBtn.textContent = g.isLocked ? 'Unlock' : 'Lock';
    }
    chatEmptyEl.style.display = 'none';
    chatHeaderEl.style.display = 'block';
    chatMessagesEl.style.display = 'block';
    chatInputAreaEl.style.display = (g.isLocked && !isStaff) ? 'none' : 'flex';
  }

  function selectGroup(g) {
    activeGroupId = g.id;
    selectedGroupInput.value = String(g.id);
    clearReply();
    clearImage();
    document.querySelectorAll('.group-item').forEach((node) => {
      node.classList.toggle('selected', Number(node.dataset.groupId) === g.id);
    });
    updateChatHeader(g);
    fetchMessages(g.id, true);
  }

  function setReply(msgId, previewText) {
    replyToMessageId = msgId;
    replyBannerTextEl.textContent = `Replying to #${msgId}: ${(previewText || 'image').slice(0, 60)}`;
    replyBannerEl.style.display = 'flex';
    msgContentEl.focus();
  }

  function clearReply() {
    replyToMessageId = null;
    replyBannerEl.style.display = 'none';
  }

  function clearImage() {
    uploadedImageUrl = '';
    imgPreviewEl.removeAttribute('src');
    imagePreviewEl.style.display = 'none';
    fileAttachEl.value = '';
  }

  async function fetchReplies(groupId, parentId, containerEl) {
    try {
      const res = await fetch(`/api/v1/community/messages?group=${groupId}&parent=${parentId}&limit=100`, {
        credentials: 'same-origin',
      });
      const data = await res.json();
      if (!data.ok) return;
      containerEl.innerHTML = '';
      (data.messages || []).forEach((r) => {
        const div = document.createElement('div');
        div.className = 'message-item reply-item';
        const imgSrc = safeImageSrc(r.imageUrl);
        div.innerHTML = `
          ${r.content ? `<p class="msg-text">${escapeHtml(r.content)}</p>` : ''}
          ${imgSrc ? `<img src="${escapeHtml(imgSrc)}" class="msg-image" alt="Reply image" loading="lazy">` : ''}
          <div class="msg-meta">
            <span class="msg-time">${formatTime(r.createdAt)}</span>
            <button type="button" class="msg-action" data-report="${r.id}">Report</button>
            ${isStaff ? `<button type="button" class="msg-action msg-action-danger" data-delete="${r.id}">Delete</button>` : ''}
          </div>
        `;
        div.querySelector('[data-report]')?.addEventListener('click', () => reportMessage(r.id));
        div.querySelector('[data-delete]')?.addEventListener('click', () => deleteMessage(r.id));
        containerEl.appendChild(div);
      });
    } catch {
      // Keep UI responsive on transient polling failures.
    }
  }

  async function fetchMessages(groupId, forceScrollBottom = false) {
    if (!groupId) return;
    const nearBottom = forceScrollBottom ||
      (chatMessagesEl.scrollHeight - chatMessagesEl.scrollTop - chatMessagesEl.clientHeight) < 80;
    try {
      const res = await fetch(`/api/v1/community/messages?group=${groupId}&limit=50`, {
        credentials: 'same-origin',
      });
      const data = await res.json();
      if (!data.ok) {
        setStatus(data.error || 'Failed to fetch messages.', true);
        return;
      }
      const messages = Array.isArray(data.messages) ? data.messages : [];
      chatMessagesEl.innerHTML = '';
      if (messages.length === 0) {
        chatMessagesEl.innerHTML = '<p class="muted" style="padding:12px;">No messages yet. Say hello anonymously!</p>';
        return;
      }
      for (const msg of messages) {
        const msgDiv = document.createElement('div');
        msgDiv.className = 'message-item';
        const imgSrc = safeImageSrc(msg.imageUrl);
        const replyCount = Number(msg.replyCount || 0);
        msgDiv.innerHTML = `
          ${msg.content ? `<p class="msg-text">${escapeHtml(msg.content)}</p>` : ''}
          ${imgSrc ? `<img src="${escapeHtml(imgSrc)}" class="msg-image" alt="Chat image" loading="lazy">` : ''}
          <div class="msg-meta">
            <span class="msg-time">${formatTime(msg.createdAt)}</span>
            <button type="button" class="msg-action" data-reply="${msg.id}">Reply</button>
            ${replyCount > 0 ? `<button type="button" class="msg-action" data-toggle-replies="${msg.id}">${expandedReplies.has(msg.id) ? 'Hide' : 'View'} replies (${replyCount})</button>` : ''}
            <button type="button" class="msg-action" data-report="${msg.id}">Report</button>
            ${isStaff ? `<button type="button" class="msg-action msg-action-danger" data-delete="${msg.id}">Delete</button>` : ''}
          </div>
          <div class="replies-wrap" id="replies-${msg.id}" style="display:${expandedReplies.has(msg.id) ? 'block' : 'none'};"></div>
        `;
        msgDiv.querySelector('[data-reply]')?.addEventListener('click', () => setReply(msg.id, msg.content));
        msgDiv.querySelector('[data-report]')?.addEventListener('click', () => reportMessage(msg.id));
        msgDiv.querySelector('[data-delete]')?.addEventListener('click', () => deleteMessage(msg.id));
        const toggleBtn = msgDiv.querySelector('[data-toggle-replies]');
        const repliesWrap = msgDiv.querySelector(`#replies-${msg.id}`);
        if (toggleBtn && repliesWrap) {
          toggleBtn.addEventListener('click', () => {
            if (expandedReplies.has(msg.id)) {
              expandedReplies.delete(msg.id);
              repliesWrap.style.display = 'none';
              toggleBtn.textContent = `View replies (${replyCount})`;
            } else {
              expandedReplies.add(msg.id);
              repliesWrap.style.display = 'block';
              toggleBtn.textContent = `Hide replies (${replyCount})`;
              fetchReplies(groupId, msg.id, repliesWrap);
            }
          });
          if (expandedReplies.has(msg.id)) {
            fetchReplies(groupId, msg.id, repliesWrap);
          }
        }
        chatMessagesEl.appendChild(msgDiv);
      }
      if (nearBottom) {
        chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
      }
    } catch {
      setStatus('Network error fetching messages.', true);
    }
  }

  async function reportMessage(messageId) {
    try {
      const res = await fetch(`/api/v1/community/messages/${messageId}/report`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: csrfHeaders(),
      });
      const data = await res.json();
      setStatus(data.ok ? 'Message reported for review.' : (data.error || 'Could not report message.'), !data.ok);
    } catch {
      setStatus('Network error reporting message.', true);
    }
  }

  async function deleteMessage(messageId) {
    if (!isStaff || !window.confirm('Delete this message?')) return;
    try {
      const res = await fetch(`/api/v1/community/messages/${messageId}`, {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: csrfHeaders(),
      });
      const data = await res.json();
      if (!data.ok) {
        setStatus(data.error || 'Could not delete message.', true);
        return;
      }
      setStatus('Message deleted.');
      await fetchMessages(activeGroupId, false);
      loadGroups();
    } catch {
      setStatus('Network error deleting message.', true);
    }
  }

  async function toggleLockGroup() {
    if (!isStaff || !activeGroup) return;
    const nextLocked = !activeGroup.isLocked;
    try {
      const res = await fetch(`/api/v1/community/groups/${activeGroup.id}`, {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: csrfHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ isLocked: nextLocked }),
      });
      const data = await res.json();
      if (!data.ok) {
        setStatus(data.error || 'Could not update group lock state.', true);
        return;
      }
      activeGroup.isLocked = nextLocked;
      updateChatHeader(activeGroup);
      setStatus(nextLocked ? 'Group locked.' : 'Group unlocked.');
      loadGroups();
    } catch {
      setStatus('Network error updating group.', true);
    }
  }

  async function sendMessage() {
    if (!activeGroupId) {
      setStatus('Select a group first.', true);
      return;
    }
    const content = msgContentEl.value.trim();
    if (!content && !uploadedImageUrl) {
      return;
    }
    const payload = { groupId: activeGroupId, content };
    if (replyToMessageId) payload.parentMessageId = replyToMessageId;
    if (uploadedImageUrl) payload.imageUrl = uploadedImageUrl;

    try {
      const endpoint = replyToMessageId
        ? `/api/v1/community/messages/${replyToMessageId}/reply`
        : '/api/v1/community/messages';
      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'same-origin',
        headers: csrfHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!data.ok) {
        setStatus(data.error || 'Failed to send message.', true);
        return;
      }
      const repliedTo = replyToMessageId;
      msgContentEl.value = '';
      clearReply();
      clearImage();
      setStatus('');
      if (repliedTo) expandedReplies.add(repliedTo);
      await fetchMessages(activeGroupId, true);
      loadGroups();
    } catch {
      setStatus('Network error sending message.', true);
    }
  }

  document.getElementById('btnToggleCreateGroup').addEventListener('click', () => {
    createForm.hidden = !createForm.hidden;
  });

  createForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      name: document.getElementById('newGroupName').value.trim(),
      classId: document.getElementById('newGroupClass').value,
      subjectId: document.getElementById('newGroupSubject').value.trim() || 'physics',
      tier: document.getElementById('newGroupTier').value,
    };
    try {
      const res = await fetch('/api/v1/community/groups', {
        method: 'POST',
        credentials: 'same-origin',
        headers: csrfHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!data.ok) {
        setStatus(data.error || 'Could not create group (sign in required).', true);
        return;
      }
      document.getElementById('newGroupName').value = '';
      createForm.hidden = true;
      setStatus('Group created.');
      await loadGroups();
      if (data.group) selectGroup(data.group);
    } catch {
      setStatus('Network error creating group.', true);
    }
  });

  document.getElementById('btnSend').addEventListener('click', sendMessage);
  document.getElementById('btnCancelReply').addEventListener('click', clearReply);
  document.getElementById('btnClearImage').addEventListener('click', clearImage);
  document.getElementById('btnAttach').addEventListener('click', () => fileAttachEl.click());
  lockGroupBtn?.addEventListener('click', toggleLockGroup);
  msgContentEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });

  fileAttachEl.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    setStatus('Uploading image…');
    try {
      const res = await fetch('/api/v1/uploads', {
        method: 'POST',
        credentials: 'same-origin',
        headers: csrfHeaders(),
        body: formData,
      });
      const data = await res.json();
      if (!data.ok || !data.url) {
        clearImage();
        setStatus(data.error || 'Upload failed.', true);
        return;
      }
      uploadedImageUrl = data.url;
      imgPreviewEl.src = data.url;
      imagePreviewEl.style.display = 'flex';
      setStatus('Image ready to send.');
    } catch {
      clearImage();
      setStatus('Network error uploading image.', true);
    }
  });

  window.communityPageLoaded = async () => {
    await checkStaffRole();
    loadGroups();
    if (activeGroupId > 0) fetchMessages(activeGroupId, false);
  };

  checkStaffRole().finally(() => {
    loadGroups();
    if (activeGroupId > 0) {
      fetchMessages(activeGroupId, true);
    }
  });

  pollTimer = setInterval(() => {
    if (activeGroupId > 0) fetchMessages(activeGroupId, false);
  }, 10000);
  window.addEventListener('beforeunload', () => {
    if (pollTimer) clearInterval(pollTimer);
  });
})();
</script>

<style>
.community-section { padding: 12px 0; }
.community-grid { display: grid; grid-template-columns: 320px 1fr; gap: 12px; min-height: 75vh; }
@media (max-width: 780px) {
  .community-grid { grid-template-columns: 1fr; }
}
.community-panel { background: var(--card, #fff); border-radius: 12px; padding: 12px; box-shadow: 0 2px 8px rgba(0,0,0,.04); max-height: 82vh; overflow-y: auto; }
.community-form-row { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 6px; margin: 6px 0; }
.community-form-row select, .community-form-row input { padding: 6px; border: 1px solid var(--border, #ddd); border-radius: 6px; font-size: 12px; }
.group-item { padding: 8px 10px; margin: 4px 0; border-radius: 8px; cursor: pointer; transition: background .15s; border: 1px solid transparent; }
.group-item.selected { background: rgba(25,118,210,0.1); border-color: rgba(25,118,210,0.3); }
.group-item:hover { background: rgba(0,0,0,0.03); }
.group-class { font-size: 10px; color: var(--muted, #666); text-transform: uppercase; letter-spacing: .3px; }
.group-name { font-weight: 600; font-size: 13px; margin-top: 2px; }
.group-count { font-size: 11px; color: var(--muted, #888); margin-top: 2px; }
.mini-form { margin: 8px 0; padding: 8px; border: 1px solid var(--border, #e5e5e5); border-radius: 8px; }
.mini-form input[type="text"] { width: 100%; padding: 6px 8px; border: 1px solid var(--border, #ddd); border-radius: 6px; font-size: 13px; box-sizing: border-box; }
.message-item { margin-bottom: 10px; padding: 8px 10px; border-radius: 10px; background: rgba(25,118,210,0.06); }
.reply-item { margin: 6px 0 0 16px; background: rgba(0,0,0,0.035); }
.msg-text { font-size: 13px; line-height: 1.45; margin: 0 0 4px 0; white-space: pre-wrap; word-break: break-word; }
.msg-image { max-width: 100%; max-height: 240px; border-radius: 6px; margin-top: 4px; object-fit: contain; display: block; }
.msg-meta { display: flex; align-items: center; gap: 10px; margin-top: 4px; flex-wrap: wrap; }
.msg-time { font-size: 10px; color: var(--muted, #888); }
.msg-action { background: none; border: none; padding: 0; font-size: 11px; color: #1976d2; cursor: pointer; }
.msg-action-danger { color: #dc2626; }
.replies-wrap { margin-top: 6px; }
#chatInputArea { padding-top: 8px; border-top: 1px solid var(--border, #e0e0e0); gap: 8px; align-items: flex-end; }
#msgContent { flex: 1; padding: 8px; border: 1px solid var(--border, #ddd); border-radius: 6px; min-height: 36px; max-height: 120px; resize: vertical; font-size: 13px; }
</style>
