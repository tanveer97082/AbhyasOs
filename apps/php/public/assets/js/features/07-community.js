  // ---------------- Community Chat (CSP-safe external module) ----------------
  function initCommunity() {
    const { el, clear, toast } = ctx();
    const T = (en, hi) => {
      const lang = (typeof ctx().getLang === 'function' ? ctx().getLang() : '') || (document.documentElement.lang === 'hi' ? 'hi' : 'en');
      return lang === 'hi' ? hi : en;
    };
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
    const lockGroupBtn = document.getElementById('btnToggleLockGroup');
    if (!groupListEl || !selectedGroupInput) return;

    let activeGroupId = parseInt(selectedGroupInput.value, 10) || 0;
    let activeGroup = null;
    let isStaff = false;
    let replyToMessageId = null;
    let uploadedImageUrl = '';
    let pollTimer = null;
    const expandedReplies = new Set();

    function setCommStatus(msg, isError = false) {
      if (!statusEl) return;
      statusEl.textContent = msg || '';
      statusEl.className = isError ? 'status is-error' : 'muted';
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
        const data = typeof ctx === 'function' && ctx().api
          ? await ctx().api('/api/auth/me')
          : await fetch('/api/auth/me', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null));
        isStaff = Boolean(data && data.ok && Array.isArray(data.capabilities) && data.capabilities.length > 0);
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
      if (day > 0) return T(`${day} day${day === 1 ? '' : 's'} ago`, `${day} दिन पहले`);
      if (hour > 0) return T(`${hour} hour${hour === 1 ? '' : 's'} ago`, `${hour} घंटे पहले`);
      if (min > 0) return T(`${min} min ago`, `${min} मिनट पहले`);
      return T('just now', 'अभी');
    }

    function csrfHeaders(extra = {}) {
      const liveToken = typeof ctx === 'function' && typeof ctx().getCsrfToken === 'function'
        ? ctx().getCsrfToken()
        : '';
      const meta = document.querySelector('meta[name="csrf-token"]');
      const token = liveToken || (meta ? meta.getAttribute('content') : '');
      return token ? { ...extra, 'X-CSRF-Token': token } : extra;
    }

    function updateChatHeader(g) {
      activeGroup = g;
      const nameEl = document.getElementById('chatGroupName');
      const infoEl = document.getElementById('chatGroupInfo');
      if (nameEl) nameEl.textContent = g.name + (g.isLocked ? T(' (Locked)', ' (लॉक्ड)') : '');
      if (infoEl) infoEl.textContent = `${T('Class', 'कक्षा')}: ${g.classId} • ${T('Subject', 'विषय')}: ${g.subjectId} • ${T('Tier', 'स्तर')}: ${g.tier}`;
      if (lockGroupBtn) {
        lockGroupBtn.hidden = !isStaff;
        lockGroupBtn.textContent = g.isLocked ? T('Unlock', 'अनलॉक') : T('Lock', 'लॉक');
      }
      if (chatEmptyEl) chatEmptyEl.hidden = true;
      if (chatHeaderEl) chatHeaderEl.hidden = false;
      if (chatMessagesEl) chatMessagesEl.hidden = false;
      if (chatInputAreaEl) chatInputAreaEl.hidden = Boolean(g.isLocked && !isStaff);
    }

    function setReply(msgId, previewText) {
      replyToMessageId = msgId;
      if (replyBannerTextEl) replyBannerTextEl.textContent = T(`Replying to #${msgId}: ${(previewText || 'image').slice(0, 60)}`, `#${msgId} का उत्तर: ${(previewText || 'छवि').slice(0, 60)}`);
      if (replyBannerEl) replyBannerEl.hidden = false;
      msgContentEl?.focus();
    }

    function clearReply() {
      replyToMessageId = null;
      if (replyBannerEl) replyBannerEl.hidden = true;
    }

    function clearImage() {
      uploadedImageUrl = '';
      imgPreviewEl?.removeAttribute('src');
      if (imagePreviewEl) imagePreviewEl.hidden = true;
      if (fileAttachEl) fileAttachEl.value = '';
    }

    async function loadGroups() {
      try {
        const res = await fetch('/api/v1/community/groups', { credentials: 'same-origin' });
        const data = await res.json();
        clear(groupListEl);
        if (!data.ok) {
          groupListEl.appendChild(el('p', { class: 'muted', text: data.error || T('Could not load groups.', 'समूह लोड नहीं हो सके।') }));
          return;
        }
        const groups = Array.isArray(data.groups) ? data.groups : [];
        if (groups.length === 0) {
          groupListEl.appendChild(el('p', { class: 'muted', text: T('No groups yet. Create one above.', 'अभी कोई समूह नहीं है। ऊपर से नया समूह बनाएँ।') }));
          return;
        }
        groups.forEach((g) => {
          const item = el('div', {
            class: `group-item${g.id === activeGroupId ? ' selected' : ''}`,
            'data-group-id': String(g.id),
            role: 'button',
            tabindex: '0',
          },
            el('div', { class: 'group-class', text: `${g.classId} · ${g.subjectId} · ${g.tier}${g.isLocked ? T(' · Locked', ' · लॉक्ड') : ''}` }),
            el('div', { class: 'group-name', text: g.name }),
            el('div', { class: 'group-count', text: `${Number(g.messageCount || 0)} ${T('messages', 'संदेश')}` })
          );
          item.addEventListener('click', () => selectGroup(g));
          item.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              selectGroup(g);
            }
          });
          groupListEl.appendChild(item);
          if (g.id === activeGroupId) updateChatHeader(g);
        });
      } catch {
        clear(groupListEl);
        groupListEl.appendChild(el('p', { class: 'muted', text: T('Network error loading groups.', 'समूह लोड करने में नेटवर्क त्रुटि।') }));
      }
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

    async function fetchReplies(groupId, parentId, containerEl) {
      try {
        const res = await fetch(`/api/v1/community/messages?group=${groupId}&parent=${parentId}&limit=100`, {
          credentials: 'same-origin',
        });
        const data = await res.json();
        if (!data.ok) return;
        clear(containerEl);
        (data.messages || []).forEach((r) => {
          const imgSrc = safeImageSrc(r.imageUrl);
          const meta = el('div', { class: 'msg-meta' },
            el('span', { class: 'msg-time', text: formatTime(r.createdAt) }),
            el('button', { type: 'button', class: 'msg-action', text: T('Report', 'रिपोर्ट'), onclick: () => reportMessage(r.id) }),
            isStaff ? el('button', { type: 'button', class: 'msg-action msg-action-danger', text: T('Delete', 'हटाएँ'), onclick: () => deleteMessage(r.id) }) : null
          );
          containerEl.appendChild(el('div', { class: 'message-item reply-item' },
            r.content ? el('p', { class: 'msg-text', text: r.content }) : null,
            imgSrc ? el('img', { src: imgSrc, class: 'msg-image', alt: T('Reply image', 'उत्तर की छवि'), loading: 'lazy' }) : null,
            meta
          ));
        });
      } catch { /* ignore transient poll failures */ }
    }

    async function fetchMessages(groupId, forceScrollBottom = false) {
      if (!groupId || !chatMessagesEl) return;
      const nearBottom = forceScrollBottom ||
        (chatMessagesEl.scrollHeight - chatMessagesEl.scrollTop - chatMessagesEl.clientHeight) < 80;
      try {
        const res = await fetch(`/api/v1/community/messages?group=${groupId}&limit=50`, {
          credentials: 'same-origin',
        });
        const data = await res.json();
        if (!data.ok) {
          setCommStatus(data.error || T('Failed to fetch messages.', 'संदेश लोड नहीं हो सके।'), true);
          return;
        }
        const messages = Array.isArray(data.messages) ? data.messages : [];
        clear(chatMessagesEl);
        if (messages.length === 0) {
          chatMessagesEl.appendChild(el('p', { class: 'muted', style: 'padding:12px;', text: T('No messages yet. Say hello anonymously!', 'अभी कोई संदेश नहीं है। अपना पहला सवाल लिखें!') }));
          return;
        }
        for (const msg of messages) {
          const imgSrc = safeImageSrc(msg.imageUrl);
          const replyCount = Number(msg.replyCount || 0);
          const repliesWrap = el('div', { class: 'replies-wrap', id: `replies-${msg.id}`, hidden: !expandedReplies.has(msg.id) });
          let toggleBtn = null;
          if (replyCount > 0) {
            toggleBtn = el('button', {
              type: 'button',
              class: 'msg-action',
              text: `${expandedReplies.has(msg.id) ? T('Hide', 'छुपाएँ') : T('View', 'देखें')} ${T('replies', 'उत्तर')} (${replyCount})`,
            });
            toggleBtn.addEventListener('click', () => {
              if (expandedReplies.has(msg.id)) {
                expandedReplies.delete(msg.id);
                repliesWrap.hidden = true;
                toggleBtn.textContent = `${T('View', 'देखें')} ${T('replies', 'उत्तर')} (${replyCount})`;
              } else {
                expandedReplies.add(msg.id);
                repliesWrap.hidden = false;
                toggleBtn.textContent = `${T('Hide', 'छुपाएँ')} ${T('replies', 'उत्तर')} (${replyCount})`;
                fetchReplies(groupId, msg.id, repliesWrap);
              }
            });
          }
          const msgDiv = el('div', { class: 'message-item' },
            msg.content ? el('p', { class: 'msg-text', text: msg.content }) : null,
            imgSrc ? el('img', { src: imgSrc, class: 'msg-image', alt: T('Chat image', 'चैट छवि'), loading: 'lazy' }) : null,
            el('div', { class: 'msg-meta' },
              el('span', { class: 'msg-time', text: formatTime(msg.createdAt) }),
              el('button', { type: 'button', class: 'msg-action', text: T('Reply', 'उत्तर दें'), onclick: () => setReply(msg.id, msg.content) }),
              toggleBtn,
              el('button', { type: 'button', class: 'msg-action', text: T('Report', 'रिपोर्ट'), onclick: () => reportMessage(msg.id) }),
              isStaff ? el('button', { type: 'button', class: 'msg-action msg-action-danger', text: T('Delete', 'हटाएँ'), onclick: () => deleteMessage(msg.id) }) : null
            ),
            repliesWrap
          );
          if (expandedReplies.has(msg.id)) {
            fetchReplies(groupId, msg.id, repliesWrap);
          }
          chatMessagesEl.appendChild(msgDiv);
        }
        if (nearBottom) {
          chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
        }
      } catch {
        setCommStatus(T('Network error fetching messages.', 'संदेश लाने में नेटवर्क त्रुटि।'), true);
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
        setCommStatus(data.ok ? T('Message reported for review.', 'संदेश समीक्षा के लिए रिपोर्ट किया गया।') : (data.error || T('Could not report message.', 'संदेश रिपोर्ट नहीं हो सका।')), !data.ok);
      } catch {
        setCommStatus(T('Network error reporting message.', 'रिपोर्ट करने में नेटवर्क त्रुटि।'), true);
      }
    }

    async function deleteMessage(messageId) {
      if (!isStaff || !window.confirm(T('Delete this message?', 'क्या यह संदेश हटाएँ?'))) return;
      try {
        const res = await fetch(`/api/v1/community/messages/${messageId}`, {
          method: 'DELETE',
          credentials: 'same-origin',
          headers: csrfHeaders(),
        });
        const data = await res.json();
        if (!data.ok) {
          setCommStatus(data.error || T('Could not delete message.', 'संदेश हटाया नहीं जा सका।'), true);
          return;
        }
        setCommStatus(T('Message deleted.', 'संदेश हटाया गया।'));
        await fetchMessages(activeGroupId, false);
        loadGroups();
      } catch {
        setCommStatus(T('Network error deleting message.', 'संदेश हटाने में नेटवर्क त्रुटि।'), true);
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
          setCommStatus(data.error || T('Could not update group lock state.', 'समूह की स्थिति नहीं बदल सकी।'), true);
          return;
        }
        activeGroup.isLocked = nextLocked;
        updateChatHeader(activeGroup);
        setCommStatus(nextLocked ? T('Group locked.', 'समूह लॉक किया गया।') : T('Group unlocked.', 'समूह अनलॉक किया गया।'));
        loadGroups();
      } catch {
        setCommStatus(T('Network error updating group.', 'समूह अपडेट करने में नेटवर्क त्रुटि।'), true);
      }
    }

    async function sendMessage() {
      if (!activeGroupId) {
        setCommStatus(T('Select a group first.', 'पहले एक समूह चुनें।'), true);
        return;
      }
      const content = (msgContentEl?.value || '').trim();
      if (!content && !uploadedImageUrl) return;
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
          setCommStatus(data.error || T('Failed to send message.', 'संदेश भेजना विफल।'), true);
          return;
        }
        const repliedTo = replyToMessageId;
        if (msgContentEl) msgContentEl.value = '';
        clearReply();
        clearImage();
        setCommStatus('');
        if (repliedTo) expandedReplies.add(repliedTo);
        await fetchMessages(activeGroupId, true);
        loadGroups();
      } catch {
        setCommStatus(T('Network error sending message.', 'संदेश भेजने में नेटवर्क त्रुटि।'), true);
      }
    }

    document.getElementById('btnToggleCreateGroup')?.addEventListener('click', () => {
      if (createForm) createForm.hidden = !createForm.hidden;
    });

    createForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        name: (document.getElementById('newGroupName')?.value || '').trim(),
        classId: document.getElementById('newGroupClass')?.value || 'class12',
        subjectId: (document.getElementById('newGroupSubject')?.value || '').trim() || 'physics',
        tier: document.getElementById('newGroupTier')?.value || 'board',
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
          setCommStatus(data.error || T('Could not create group (sign in required).', 'समूह नहीं बन सका (लॉगिन आवश्यक)।'), true);
          return;
        }
        const nameInput = document.getElementById('newGroupName');
        if (nameInput) nameInput.value = '';
        createForm.hidden = true;
        setCommStatus(T('Group created.', 'समूह बन गया।'));
        toast(T('Group created.', 'समूह बन गया।'), 'ok');
        await loadGroups();
        if (data.group) selectGroup(data.group);
      } catch {
        setCommStatus(T('Network error creating group.', 'समूह बनाने में नेटवर्क त्रुटि।'), true);
      }
    });

    document.getElementById('btnSend')?.addEventListener('click', sendMessage);
    document.getElementById('btnCancelReply')?.addEventListener('click', clearReply);
    document.getElementById('btnClearImage')?.addEventListener('click', clearImage);
    document.getElementById('btnAttach')?.addEventListener('click', () => fileAttachEl?.click());
    lockGroupBtn?.addEventListener('click', toggleLockGroup);
    msgContentEl?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    });

    fileAttachEl?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const formData = new FormData();
      formData.append('file', file);
      setCommStatus(T('Uploading image…', 'छवि अपलोड हो रही है…'));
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
          setCommStatus(data.error || T('Upload failed.', 'अपलोड विफल रहा।'), true);
          return;
        }
        uploadedImageUrl = data.url;
        if (imgPreviewEl) imgPreviewEl.src = data.url;
        if (imagePreviewEl) imagePreviewEl.hidden = false;
        setCommStatus(T('Image ready to send.', 'छवि भेजने के लिए तैयार है।'));
      } catch {
        clearImage();
        setCommStatus(T('Network error uploading image.', 'छवि अपलोड करने में नेटवर्क त्रुटि।'), true);
      }
    });

    window.addEventListener('abhyas:lang', () => {
      if (activeGroup) updateChatHeader(activeGroup);
      loadGroups();
      if (activeGroupId > 0) fetchMessages(activeGroupId, false);
    });

    window.communityPageLoaded = async () => {
      await checkStaffRole();
      loadGroups();
      if (activeGroupId > 0) fetchMessages(activeGroupId, false);
    };
    window.addEventListener('abhyas:auth', () => {
      checkStaffRole();
    });

    checkStaffRole().finally(() => {
      loadGroups();
      if (activeGroupId > 0) fetchMessages(activeGroupId, true);
    });

    pollTimer = setInterval(() => {
      if (activeGroupId > 0) fetchMessages(activeGroupId, false);
    }, 10000);
    window.addEventListener('beforeunload', () => {
      if (pollTimer) clearInterval(pollTimer);
    });
  }
