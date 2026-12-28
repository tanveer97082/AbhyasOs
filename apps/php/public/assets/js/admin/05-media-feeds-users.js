// ---- 4. Media & Ebooks ----
function renderEbooksList() {
  const box = document.getElementById('ebooksList');
  const sel = document.getElementById('ebookSubjectSelect');
  if (!box || !sel) return;
  clear(box);
  const subjId = sel.value || 'physics';
  const subjects = (ebooksCache && ebooksCache.subjects) || {};
  const entry = subjects[subjId];
  const chapters = (entry && Array.isArray(entry.chapters)) ? entry.chapters : [];
  if (!chapters.length) {
    box.appendChild(renderEmpty('No ebook chapters yet', `Add a chapter link above for ${subjId}.`));
    return;
  }
  const form = document.getElementById('ebookSaveForm');
  for (const ch of chapters) {
    box.appendChild(el('div', { class: 'wp-item wp-ebook-card' },
      el('div', { class: 'wp-ebook-main' },
        el('span', { class: 'wp-ebook-chip', text: `Ch ${ch.ch || 1}` }),
        el('span', { class: 'wp-item-title', title: ch.titleEn || '', text: ch.titleEn || '' }),
        ch.titleHi ? el('span', { class: 'wp-muted wp-ebook-hi', text: ch.titleHi }) : null
      ),
      el('div', { class: 'wp-ebook-actions' },
        ch.urlEn ? el('span', { class: 'wp-badge wp-badge-ok wp-ebook-pill', text: t('media_en_pdf') }) : null,
        ch.urlHi ? el('span', { class: 'wp-badge wp-badge-ok wp-ebook-pill', text: t('media_hi_pdf') }) : null,
        el('button', {
          type: 'button',
          class: 'wp-btn wp-btn-sm wp-ebook-pill',
          onclick: () => {
            if (!form) return;
            form.elements.subjectId.value = subjId;
            form.elements.ch.value = String(ch.ch || 1);
            form.elements.titleEn.value = ch.titleEn || '';
            form.elements.titleHi.value = ch.titleHi || '';
            form.elements.urlEn.value = ch.urlEn || '';
            form.elements.urlHi.value = ch.urlHi || '';
            form.elements.titleEn.focus();
          },
        }, svgIcon('edit', 'wp-svg wp-svg-xs'), t('btn_edit'))
      )
    ));
  }
}

function formatMediaSize(bytes) {
  const n = Number(bytes || 0);
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  if (n >= 1024) return `${Math.round(n / 1024)} KB`;
  return `${n} B`;
}

let mediaViewMode = 'list';
const selectedMediaNames = new Set();
const selectedNoticeIds = new Set();

function safeMediaUrl(url) {
  const s = String(url || '').trim();
  return /^(https?:\/\/|\/uploads\/)/i.test(s) && !s.includes('..') ? s : '';
}

function copyMediaUrl(url) {
  const full = url.startsWith('/') ? `${window.location.origin}${url}` : url;
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    navigator.clipboard.writeText(full).then(() => toast('URL copied.', 'ok')).catch(() => toast('Could not copy URL.', 'error'));
  } else {
    toast(full, 'info');
  }
}

function updateMediaBulkBar() {
  const bar = document.getElementById('mediaBulkBar');
  const cnt = document.getElementById('mediaSelectedCount');
  if (cnt) cnt.textContent = `${selectedMediaNames.size} selected`;
  if (bar) bar.hidden = selectedMediaNames.size === 0;
}

function updateNoticeBulkBar() {
  const bar = document.getElementById('noticeBulkBar');
  const cnt = document.getElementById('noticeSelectedCount');
  if (cnt) cnt.textContent = `${selectedNoticeIds.size} selected`;
  if (bar) bar.hidden = selectedNoticeIds.size === 0;
}

function renderMediaFiles() {
  const list = document.getElementById('mediaFilesList');
  const pag = document.getElementById('mediaPagination');
  const summary = document.getElementById('mediaAssetsSummary');
  if (!list) return;
  clear(list);
  list.className = mediaViewMode === 'grid' ? 'wp-media-grid' : 'wp-feed-list';

  const q = (document.getElementById('mediaFileSearch')?.value || '').trim().toLowerCase();
  const folderFilter = document.getElementById('mediaFolderFilter')?.value || '';
  const filtered = loadedMediaFiles.filter((f) => {
    if (folderFilter && (f.folder || '(root)') !== folderFilter) return false;
    if (q && !String(f.name || '').toLowerCase().includes(q) && !String(f.ext || '').toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });

  if (summary) {
    const sizeText = formatMediaSize(mediaTotalBytes);
    summary.textContent = filtered.length === loadedMediaFiles.length
      ? `${t('media_uploaded_assets')}: ${loadedMediaFiles.length} · ${sizeText}`
      : `${filtered.length} / ${loadedMediaFiles.length} · ${sizeText}`;
  }

  if (!loadedMediaFiles.length) {
    list.appendChild(renderEmpty('No uploaded files yet', 'Upload a PDF or diagram above to reuse it across chapters.'));
    clear(pag);
    return;
  }
  if (!filtered.length) {
    list.appendChild(renderEmpty(t('media_no_match'), 'Try a different filename or folder filter.'));
    clear(pag);
    return;
  }

  const totalPages = Math.max(1, Math.ceil(filtered.length / MEDIA_PER_PAGE));
  if (mediaPage > totalPages) mediaPage = totalPages;
  const slice = filtered.slice((mediaPage - 1) * MEDIA_PER_PAGE, mediaPage * MEDIA_PER_PAGE);

  for (const f of slice) {
    const folderLabel = f.folder || '(root)';
    const safeUrl = safeMediaUrl(f.url);
    const isImg = /\.(png|jpe?g|webp|gif)$/i.test(String(f.name || '')) && safeUrl !== '';
    const cb = el('input', {
      type: 'checkbox',
      'aria-label': `Select ${f.name}`,
      onchange: (e) => {
        if (e.target.checked) selectedMediaNames.add(f.name);
        else selectedMediaNames.delete(f.name);
        updateMediaBulkBar();
      },
    });
    cb.checked = selectedMediaNames.has(f.name);
    const thumb = isImg
      ? el('img', { class: 'wp-media-thumb', src: safeUrl, alt: f.name || '', loading: 'lazy', decoding: 'async' })
      : svgIcon('file', 'wp-svg wp-svg-sm');
    const acts = el('div', { class: 'wp-toolbar' },
      safeUrl ? el('button', {
        type: 'button',
        class: 'wp-btn wp-btn-sm wp-btn-ghost',
        text: 'Copy URL',
        onclick: () => copyMediaUrl(safeUrl),
      }) : null,
      safeUrl ? el('a', { class: 'wp-btn wp-btn-sm wp-media-open', href: safeUrl, target: '_blank', rel: 'noopener noreferrer' },
        svgIcon('external', 'wp-svg wp-svg-xs'), t('btn_open')
      ) : null
    );
    list.appendChild(el('div', { class: mediaViewMode === 'grid' ? 'wp-media-card-grid' : 'wp-item wp-media-card' },
      cb,
      thumb,
      el('div', { class: 'wp-item-main' },
        el('span', { class: 'wp-item-title', title: f.name, text: f.name }),
        el('span', { class: 'wp-muted wp-tabular wp-media-meta', text: `${folderLabel} · ${formatMediaSize(f.sizeBytes)} · ${f.modifiedAt || ''}` })
      ),
      acts
    ));
  }
  updateMediaBulkBar();
  renderPagination(pag, mediaPage, filtered.length, MEDIA_PER_PAGE, (p) => {
    mediaPage = p;
    saveMediaListState();
    renderMediaFiles();
  });
}

async function loadMedia() {
  const list = document.getElementById('mediaFilesList');
  const pag = document.getElementById('mediaPagination');
  const ebooksBox = document.getElementById('ebooksList');
  renderSkeletonRows(list, 3);
  clear(pag);
  if (ebooksBox) renderSkeletonRows(ebooksBox, 3);

  // Restore persisted media list state (search, folder filter, page).
  const mediaRestored = listRestorePending['media'] || ListState.load('media');
  const mediaSearchEl = document.getElementById('mediaFileSearch');
  const mediaFolderEl = document.getElementById('mediaFolderFilter');
  if (mediaRestored) {
    mediaPage = Number(mediaRestored.page) || 1;
    if (mediaSearchEl) mediaSearchEl.value = String(mediaRestored.search || '');
    if (mediaFolderEl) mediaFolderEl.value = String(mediaRestored.folder || '');
  } else {
    mediaPage = 1;
    if (mediaSearchEl) mediaSearchEl.value = '';
    if (mediaFolderEl) mediaFolderEl.value = '';
  }
  delete listRestorePending['media'];

  try {
    const data = await api('/api/admin/media/list');
    loadedMediaFiles = Array.isArray(data.files) ? data.files : [];
    mediaTotalBytes = Number(data.totalBytes || loadedMediaFiles.reduce((acc, f) => acc + Number(f.sizeBytes || 0), 0));

    const folderSel = document.getElementById('mediaFolderFilter');
    if (folderSel) {
      const prev = folderSel.value;
      const counts = new Map();
      for (const f of loadedMediaFiles) {
        const key = f.folder || '(root)';
        counts.set(key, (counts.get(key) || 0) + 1);
      }
      clear(folderSel);
      folderSel.appendChild(el('option', { value: '', text: `${t('media_all_folders')} (${loadedMediaFiles.length})` }));
      for (const [folder, cnt] of Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0]))) {
        const opt = el('option', { value: folder, text: `${folder} (${cnt})` });
        if (folder === prev) opt.selected = true;
        folderSel.appendChild(opt);
      }
    }
    renderMediaFiles();

    ebooksCache = data.ebooks || { subjects: {}, subjectIndex: [] };
    const sel = document.getElementById('ebookSubjectSelect');
    if (sel) {
      const prev = sel.value || 'physics';
      const idxList = Array.isArray(ebooksCache.subjectIndex) && ebooksCache.subjectIndex.length
        ? ebooksCache.subjectIndex
        : Object.keys(ebooksCache.subjects || {}).map((k) => ({
            subjectId: k,
            bookTitleEn: ebooksCache.subjects[k]?.bookTitleEn || k,
          }));
      if (idxList.length) {
        clear(sel);
        let matched = false;
        for (const s of idxList) {
          const opt = el('option', { value: s.subjectId, text: `${s.subjectId} — ${s.bookTitleEn || s.subjectId}` });
          if (s.subjectId === prev) { opt.selected = true; matched = true; }
          sel.appendChild(opt);
        }
        if (!matched && sel.options.length) sel.options[0].selected = true;
      }
      renderEbooksList();
    }
  } catch (err) {
    clear(list);
    list.appendChild(renderErrorEmpty('मीडिया फाइलें लोड नहीं हुईं', err.message, loadMedia));
    if (ebooksBox) {
      clear(ebooksBox);
      ebooksBox.appendChild(renderErrorEmpty('ईबुक सूची लोड नहीं हुई', err.message, loadMedia));
    }
    toast(err.message, 'error');
  }
}

function saveMediaListState() {
  ListState.save('media', {
    search: document.getElementById('mediaFileSearch')?.value || '',
    folder: document.getElementById('mediaFolderFilter')?.value || '',
    page: mediaPage,
  });
}

// ---- 5. Feeds ----
function openNoticeModal(notice) {
  const form = document.getElementById('wpNoticeModalForm');
  if (!form || !notice) return;
  form.reset();
  form.elements.id.value = notice.id || '';
  form.elements.titleEn.value = notice.titleEn || '';
  form.elements.titleHi.value = notice.titleHi || '';
  form.elements.category.value = notice.category || 'Official Update';
  form.elements.circularNo.value = notice.circularNo || '';
  form.elements.issuedDate.value = notice.issuedDate || '';
  form.elements.url.value = notice.url || '';
  form.elements.summaryEn.value = notice.summaryEn || '';
  openModal('wpNoticeModal');
}

function renderNoticesList() {
  const box = document.getElementById('wpNoticesList');
  if (!box) return;
  clear(box);
  const q = String(document.getElementById('wpNoticeSearch')?.value || '').trim().toLowerCase();
  const filtered = loadedNotices.filter((n) => {
    if (!q) return true;
    return String(n.titleEn || '').toLowerCase().includes(q)
      || String(n.titleHi || '').toLowerCase().includes(q)
      || String(n.category || '').toLowerCase().includes(q)
      || String(n.circularNo || '').toLowerCase().includes(q);
  });
  for (const n of filtered) {
    const nId = String(n.id || '');
    const cb = nId ? el('input', {
      type: 'checkbox',
      'aria-label': `Select notice ${n.titleEn || nId}`,
      onchange: (e) => {
        if (e.target.checked) selectedNoticeIds.add(nId);
        else selectedNoticeIds.delete(nId);
        updateNoticeBulkBar();
      },
    }) : null;
    if (cb) cb.checked = selectedNoticeIds.has(nId);
    const acts = el('div', { class: 'wp-toolbar' },
      el('button', {
        type: 'button',
        class: 'wp-btn wp-btn-sm',
        onclick: () => openNoticeModal(n),
      }, svgIcon('edit', 'wp-svg wp-svg-xs'), t('btn_edit')),
      el('button', {
        type: 'button',
        class: 'wp-btn wp-btn-sm wp-btn-danger',
        onclick: () => askConfirm(
          'Delete notice?',
          `Remove "${n.titleEn || n.titleHi || n.id}" from bseb_2027_notices.json?`,
          'Delete Notice',
          async () => {
            try {
              await api('/api/admin/feeds/item/delete', { method: 'POST', body: { type: 'notices', id: n.id } });
              toast('Notice deleted.', 'ok');
              loadFeeds();
            } catch (err) { toast(err.message, 'error'); }
          }
        ),
      }, svgIcon('trash', 'wp-svg wp-svg-xs'), t('btn_delete')),
      n.url ? el('a', { class: 'wp-btn wp-btn-sm', href: n.url, target: '_blank', rel: 'noopener noreferrer' },
        svgIcon('external', 'wp-svg wp-svg-xs'), t('feeds_source')
      ) : null
    );
    box.appendChild(el('div', { class: 'wp-item' },
      cb,
      el('div', { class: 'wp-item-main' },
        el('span', { class: 'wp-item-title', text: n.titleEn || n.titleHi || '' }),
        el('span', { class: 'wp-muted', text: `${n.issuedDate || ''} · ${n.category || ''} · ${n.circularNo || ''}` })
      ),
      acts
    ));
  }
  updateNoticeBulkBar();
  if (!filtered.length) {
    box.appendChild(renderEmpty(
      loadedNotices.length ? 'No matching notices' : 'No notices published',
      loadedNotices.length ? 'Try another search keyword.' : 'Use Quick Notice on the dashboard to post an update.'
    ));
  }
}

async function loadFeeds() {
  const box = document.getElementById('wpNoticesList');
  renderSkeletonRows(box, 4);
  try {
    // Feed response is cached for 30 min; cache-bust so admin sees edits immediately.
    const res = await api(`/api/feeds/official?type=notices&_=${Date.now()}`);
    loadedNotices = Array.isArray(res.data) ? res.data : [];
    renderNoticesList();
  } catch (err) {
    clear(box);
    box.appendChild(renderErrorEmpty('सूचनाएं लोड नहीं हुईं', err.message, loadFeeds));
    toast(err.message, 'error');
  }
}

// ---- 6. Users & Custom Role Builder (with Filter Pills, Pagination & Modals) ----
function openRoleModal(role = null) {
  const form = document.getElementById('wpRoleBuilderForm');
  const title = document.getElementById('wpRoleModalTitle');
  form.reset();
  const keyInput = form.elements.roleKey;
  if (role) {
    title.textContent = uiLang === 'hi' ? `भूमिका संपादित करें: ${role.display_name}` : `Edit Role: ${role.display_name}`;
    keyInput.value = role.role_key;
    keyInput.readOnly = true;
    form.elements.displayName.value = role.display_name;
    form.querySelectorAll('input[name="cap"]').forEach((cb) => {
      cb.checked = (role.capabilities || []).includes(cb.value);
    });
  } else {
    title.textContent = t('users_new_role');
    keyInput.readOnly = false;
    form.querySelectorAll('input[name="cap"]').forEach((cb) => { cb.checked = false; });
  }
  openModal('wpRoleModal');
}

function renderRoleFilterPills() {
  const bar = document.getElementById('wpRoleFilterPills');
  if (!bar) return;
  clear(bar);
  const makePill = (val, label) => el('button', {
    type: 'button',
    class: `wp-filter-pill${userRoleFilter === val ? ' is-active' : ''}`,
    text: label,
    onclick: () => {
      userRoleFilter = val;
      userPage = 1;
      renderRoleFilterPills();
      saveUsersListState();
      loadUsers();
    },
  });
  bar.appendChild(makePill('', t('users_all_roles')));
  for (const r of allRoles) bar.appendChild(makePill(r.role_key, r.display_name));
}

async function loadRoles() {
  const matrix = document.getElementById('wpRolesMatrix');
  if (matrix) renderSkeletonRows(matrix, 4);
  try {
    const data = await api('/api/admin/roles');
    allRoles = data.roles || [];
    allCapabilities = data.allCapabilities || [];
    // Restore persisted role filter so pills reflect the saved selection.
    const usersRestored = listRestorePending['users'] || ListState.load('users');
    if (usersRestored) {
      userRoleFilter = String(usersRestored.role || '');
    }
    delete listRestorePending['users'];
    renderRoleFilterPills();

    const cloneSel = document.getElementById('wpCloneFrom');
    if (cloneSel) {
      clear(cloneSel);
      cloneSel.appendChild(el('option', { value: '', text: t('users_clone_placeholder') }));
      for (const r of allRoles) cloneSel.appendChild(el('option', { value: r.role_key, text: `${t('users_clone_label')} ${r.display_name}` }));
    }

    const createRoleSel = document.getElementById('wpCreateUserRole');
    if (createRoleSel) {
      clear(createRoleSel);
      for (const r of allRoles) {
        if (r.role_key !== 'student' && currentUser?.role !== 'super_admin') continue;
        const opt = el('option', { value: r.role_key, text: r.display_name });
        if (r.role_key === 'student') opt.selected = true;
        createRoleSel.appendChild(opt);
      }
    }

    const capBox = document.getElementById('wpCapCheckboxes');
    if (capBox) {
      clear(capBox);
      for (const cap of allCapabilities) {
        capBox.appendChild(el('label', { class: 'wp-cap-card' },
          el('input', { type: 'checkbox', name: 'cap', value: cap }),
          el('div', {},
            el('strong', { text: cap }),
            el('small', { text: CAP_DESC[cap] || 'Admin capability' })
          )
        ));
      }
    }

    if (!matrix) return;
    clear(matrix);
    if (!allRoles.length) {
      matrix.appendChild(renderEmpty('No roles defined', 'Create a custom role using the button above.'));
      return;
    }
    const tbody = el('tbody');
    for (const r of allRoles) {
      const actions = el('div', { class: 'wp-toolbar' });
      if (can('users.role_change')) {
        actions.appendChild(el('button', {
          type: 'button',
          class: 'wp-btn wp-btn-sm',
          onclick: () => openRoleModal(r),
        }, svgIcon('edit', 'wp-svg wp-svg-xs'), t('btn_edit')));
        if (!r.is_system) {
          actions.appendChild(el('button', {
            type: 'button',
            class: 'wp-btn wp-btn-sm wp-btn-danger',
            onclick: () => askConfirm(
              `Delete role "${r.display_name}"?`,
              'Users currently assigned to this custom role will be reassigned to student.',
              'Delete Role',
              async () => {
                try {
                  await api('/api/admin/roles/delete', { method: 'POST', body: { roleKey: r.role_key } });
                  toast(`Deleted custom role ${r.role_key}.`, 'ok');
                  loadRoles();
                  loadUsers();
                } catch (err) { toast(err.message, 'error'); }
              }
            ),
          }, svgIcon('trash', 'wp-svg wp-svg-xs'), t('btn_delete')));
        }
      }
      const capsText = (r.capabilities || []).length ? r.capabilities.join(' · ') : t('users_no_admin_access');
      tbody.appendChild(el('tr', {},
        el('td', { 'data-label': t('users_table_role') },
          el('div', { class: 'wp-user-name', text: r.display_name }),
          el('code', { class: 'wp-code wp-muted', text: r.role_key })
        ),
        el('td', { 'data-label': t('users_table_type') }, el('span', { class: r.is_system ? 'wp-badge wp-badge-neutral' : 'wp-badge', text: r.is_system ? t('users_type_system') : t('users_type_custom') })),
        el('td', { 'data-label': t('users_table_caps'), class: 'wp-muted' }, { text: capsText }),
        el('td', { 'data-label': t('users_table_actions') }, actions)
      ));
    }
    matrix.appendChild(el('div', { class: 'wp-table-wrap' },
      el('table', { class: 'wp-table' },
        el('thead', {}, el('tr', {},
          el('th', { text: t('users_table_role') }),
          el('th', { text: t('users_table_type') }),
          el('th', { text: t('users_table_caps') }),
          el('th', { text: t('users_table_actions') })
        )),
        tbody
      )
    ));
  } catch (err) {
    if (matrix) {
      clear(matrix);
      matrix.appendChild(renderErrorEmpty('रोल्स लोड नहीं हुए', err.message, loadRoles));
    }
    toast(err.message, 'error');
  }
}

function openUserEditModal(u) {
  document.getElementById('wpModalUserId').value = String(u.id);
  document.getElementById('wpUserModalTitle').textContent = u.name || t('users_manage_user');
  document.getElementById('wpUserModalSub').textContent = u.email || '';
  const sel = document.getElementById('wpModalUserRole');
  clear(sel);
  for (const r of allRoles) {
    const opt = el('option', { value: r.role_key, text: r.display_name });
    if (r.role_key === u.role) opt.selected = true;
    sel.appendChild(opt);
  }
  const banCb = document.getElementById('wpModalUserBanned');
  banCb.checked = !!u.is_banned;
  const reason = document.getElementById('wpModalBanReason');
  reason.value = u.ban_reason || '';
  document.getElementById('wpModalBanReasonWrap').hidden = !banCb.checked;
  openModal('wpUserModal');
}

function openPasswordModal(u) {
  document.getElementById('wpPwUserId').value = String(u.id);
  document.getElementById('wpPwModalSub').textContent = `${u.name} (${u.email})`;
  document.getElementById('wpPwInput').value = '';
  openModal('wpPasswordModal');
}

function renderUsersPage() {
  const box = document.getElementById('wpUsersTable');
  const pag = document.getElementById('wpUsersPagination');
  clear(box);

  if (!allUsersLoaded.length) {
    box.appendChild(renderEmpty('No users found', 'Try adjusting your search query or role/status filters.'));
    clear(pag);
    return;
  }

  const totalPages = Math.max(1, Math.ceil(allUsersLoaded.length / USERS_PER_PAGE));
  if (userPage > totalPages) userPage = totalPages;
  const slice = allUsersLoaded.slice((userPage - 1) * USERS_PER_PAGE, userPage * USERS_PER_PAGE);

  const tbody = el('tbody');
  for (const u of slice) {
    const initials = String(u.name || 'U').trim().split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase() || 'U';
    const acts = el('div', { class: 'wp-toolbar' });
    if (currentUser?.role === 'super_admin') {
      acts.appendChild(el('button', {
        type: 'button', class: 'wp-btn wp-btn-sm',
        onclick: () => openUserEditModal(u),
      }, svgIcon('edit', 'wp-svg wp-svg-xs'), t('btn_manage')));
    }
    if (can('users.reset_password')) {
      acts.appendChild(el('button', {
        type: 'button', class: 'wp-btn wp-btn-sm',
        title: 'Reset password',
        onclick: () => openPasswordModal(u),
      }, svgIcon('key', 'wp-svg wp-svg-xs'), t('btn_password')));
      acts.appendChild(el('button', {
        type: 'button', class: 'wp-btn wp-btn-sm wp-btn-danger',
        onclick: () => askConfirm(
          `Reset progress for ${u.name}?`,
          'This clears saved quiz mastery and flashcard mastery for this learner.',
          'Reset Progress',
          async () => {
            try {
              await api('/api/admin/users/reset-progress', { method: 'POST', body: { userId: u.id } });
              toast(`Progress reset for ${u.email}.`, 'ok');
            } catch (err) { toast(err.message, 'error'); }
          }
        ),
      }, t('btn_reset')));
    }

    tbody.appendChild(el('tr', {},
      el('td', { 'data-label': t('users_table_user') }, el('div', { class: 'wp-user-cell' },
        el('span', { class: 'wp-avatar', text: initials }),
        el('div', {},
          el('div', { class: 'wp-user-name', text: u.name }),
          el('div', { class: 'wp-user-sub', text: [u.student_class, u.board].filter(Boolean).join(' · ') || t('users_portal_user') })
        )
      )),
      el('td', { 'data-label': t('users_table_email'), text: u.email }),
      el('td', { 'data-label': t('users_table_status') }, el('span', { class: u.is_banned ? 'wp-badge wp-badge-danger' : 'wp-badge wp-badge-ok', text: u.is_banned ? t('users_status_suspended') : t('users_status_active') })),
      el('td', { 'data-label': t('users_table_role') }, el('span', { class: 'wp-badge wp-badge-neutral', text: u.role })),
      el('td', { 'data-label': t('users_table_actions') }, acts)
    ));
  }

  box.appendChild(el('div', { class: 'wp-table-wrap' },
    el('table', { class: 'wp-table' },
      el('thead', {}, el('tr', {},
        el('th', { text: t('users_table_user') }),
        el('th', { text: t('users_table_email') }),
        el('th', { text: t('users_table_status') }),
        el('th', { text: t('users_table_role') }),
        el('th', { text: t('users_table_actions') })
      )),
      tbody
    )
  ));
  renderPagination(pag, userPage, allUsersLoaded.length, USERS_PER_PAGE, (p) => {
    userPage = p;
    saveUsersListState();
    renderUsersPage();
  });
}

async function loadUsers() {
  const userSearchEl = document.getElementById('wpUserSearch');

  // Restore persisted users list state (search, role/status filter, page).
  const usersRestored = listRestorePending['users'] || ListState.load('users');
  if (usersRestored) {
    userRoleFilter = String(usersRestored.role || '');
    userStatusFilter = String(usersRestored.status !== undefined ? usersRestored.status : '');
    userPage = Number(usersRestored.page) || 1;
    if (userSearchEl) userSearchEl.value = String(usersRestored.search || '');
  } else {
    userRoleFilter = '';
    userStatusFilter = '';
    userPage = 1;
    if (userSearchEl) userSearchEl.value = '';
  }
  delete listRestorePending['users'];

  const q = userSearchEl ? userSearchEl.value.trim() : '';
  const qs = new URLSearchParams();
  if (q) qs.set('q', q);
  if (userRoleFilter) qs.set('role', userRoleFilter);
  if (userStatusFilter !== '') qs.set('banned', userStatusFilter);
  const box = document.getElementById('wpUsersTable');
  renderSkeletonRows(box, 5);
  try {
    const data = await api(`/api/admin/users?${qs.toString()}`);
    allUsersLoaded = data.users || [];
    renderUsersPage();
  } catch (err) {
    clear(box);
    box.appendChild(renderErrorEmpty('यूज़र्स लोड नहीं हुए', err.message, loadUsers));
    toast(err.message, 'error');
  }
}

function saveUsersListState() {
  ListState.save('users', {
    search: document.getElementById('wpUserSearch')?.value || '',
    role: userRoleFilter,
    status: userStatusFilter,
    page: userPage,
  });
}

function bindMediaAndUsersEvents() {
  // Media & Ebooks
  document.getElementById('mediaFileInput')?.addEventListener('change', (e) => {
    const files = Array.from(e.target.files || []);
    const label = files.length === 0
      ? t('media_no_file')
      : files.length === 1
        ? `${files[0].name} (${Math.round(files[0].size / 1024)} KB)`
        : `${files.length} files selected (${Math.round(files.reduce((s, f) => s + f.size, 0) / 1024)} KB)`;
    document.getElementById('mediaFileName').textContent = label;
  });
  document.getElementById('mediaUploadForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const files = Array.from(document.getElementById('mediaFileInput').files || []);
    if (!files.length) return;
    const fd = new FormData();
    files.forEach((f) => fd.append('media[]', f));
    const wrap = document.getElementById('mediaUploadProgressWrap');
    const bar = document.getElementById('mediaUploadProgress');
    const txt = document.getElementById('mediaUploadProgressText');
    const submitBtn = document.getElementById('mediaUploadSubmitBtn');
    if (wrap) wrap.hidden = false;
    if (bar) bar.value = 0;
    if (txt) txt.textContent = '0%';
    setBtnBusy(submitBtn, true);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/admin/media/upload', true);
    xhr.withCredentials = true;
    xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
    if (authToken) xhr.setRequestHeader('Authorization', `Bearer ${authToken}`);
    if (csrfToken) xhr.setRequestHeader('X-CSRF-Token', csrfToken);
    xhr.upload.onprogress = (ev) => {
      if (!ev.lengthComputable) return;
      const pct = Math.min(100, Math.round((ev.loaded / ev.total) * 100));
      if (bar) bar.value = pct;
      if (txt) txt.textContent = `${pct}%`;
    };
    xhr.onload = () => {
      setBtnBusy(submitBtn, false);
      let data = {};
      try { data = JSON.parse(xhr.responseText || '{}'); } catch { data = {}; }
      if (xhr.status >= 200 && xhr.status < 300 && data.ok !== false) {
        if (bar) bar.value = 100;
        if (txt) txt.textContent = '100%';
        e.target.reset();
        document.getElementById('mediaFileName').textContent = t('media_no_file');
        toast(`Uploaded ${files.length} file${files.length === 1 ? '' : 's'}.`, 'ok');
        loadMedia();
        setTimeout(() => { if (wrap) wrap.hidden = true; }, 800);
      } else {
        if (wrap) wrap.hidden = true;
        toast(data.error || `Upload failed (${xhr.status}).`, 'error');
      }
    };
    xhr.onerror = () => {
      setBtnBusy(submitBtn, false);
      if (wrap) wrap.hidden = true;
      toast('Network error uploading media.', 'error');
    };
    xhr.send(fd);
  });
  document.querySelectorAll('#mediaViewToggle [data-media-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      mediaViewMode = btn.dataset.mediaView === 'grid' ? 'grid' : 'list';
      document.querySelectorAll('#mediaViewToggle [data-media-view]').forEach((b) => b.classList.toggle('is-active', b === btn));
      renderMediaFiles();
    });
  });
  document.getElementById('mediaBulkClearBtn')?.addEventListener('click', () => {
    selectedMediaNames.clear();
    updateMediaBulkBar();
    renderMediaFiles();
  });
  document.getElementById('mediaBulkMoveBtn')?.addEventListener('click', async () => {
    if (!selectedMediaNames.size) return;
    const targetStatus = document.getElementById('mediaBulkStatusSel')?.value || 'published';
    try {
      const data = await api('/api/admin/content/bulk-move-media', {
        method: 'POST',
        body: { filenameCommaSeparated: Array.from(selectedMediaNames).join(','), targetStatus },
      });
      const results = Array.isArray(data.results) ? data.results : [];
      const okCount = results.filter((r) => r.ok).length;
      toast(`Moved ${okCount} file${okCount === 1 ? '' : 's'} to ${targetStatus}.`, 'ok');
      selectedMediaNames.clear();
      updateMediaBulkBar();
      loadMedia();
    } catch (err) { toast(err.message || 'Bulk move failed.', 'error'); }
  });
  document.getElementById('noticeBulkClearBtn')?.addEventListener('click', () => {
    selectedNoticeIds.clear();
    updateNoticeBulkBar();
    renderNoticesList();
  });
  document.getElementById('noticeBulkTagBtn')?.addEventListener('click', async () => {
    if (!selectedNoticeIds.size) return;
    const topicIds = String(document.getElementById('noticeBulkTopics')?.value || '')
      .split(',').map((s) => s.trim()).filter(Boolean);
    const tier = document.getElementById('noticeBulkTier')?.value || 'board';
    if (!topicIds.length) {
      toast('Enter at least one topicId to bulk tag.', 'error');
      return;
    }
    try {
      await api('/api/admin/content/bulk-tag-notices', {
        method: 'POST',
        body: { noticeIds: Array.from(selectedNoticeIds), topicIds, tier },
      });
      toast(`Tagged ${selectedNoticeIds.size} notice${selectedNoticeIds.size === 1 ? '' : 's'}.`, 'ok');
      selectedNoticeIds.clear();
      updateNoticeBulkBar();
      loadFeeds();
    } catch (err) { toast(err.message || 'Bulk tag failed.', 'error'); }
  });
  document.getElementById('mediaFileSearch')?.addEventListener('input', () => {
    const input = document.getElementById('mediaFileSearch');
    const clear = document.getElementById('mediaFileSearchClear');
    if (clear) clear.hidden = !input?.value;
    mediaPage = 1;
    saveMediaListState();
    renderMediaFiles();
  });
  document.getElementById('mediaFileSearchClear')?.addEventListener('click', () => {
    const input = document.getElementById('mediaFileSearch');
    const clear = document.getElementById('mediaFileSearchClear');
    if (!input) return;
    input.value = '';
    if (clear) clear.hidden = true;
    mediaPage = 1;
    saveMediaListState();
    renderMediaFiles();
    input.focus();
  });
  document.getElementById('mediaFolderFilter')?.addEventListener('change', () => {
    mediaPage = 1;
    saveMediaListState();
    renderMediaFiles();
  });
  document.getElementById('ebookSubjectSelect')?.addEventListener('change', renderEbooksList);
  document.getElementById('ebookSaveForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const subj = String(fd.get('subjectId'));
    try {
      await api('/api/admin/media/ebook', {
        method: 'POST',
        body: {
          subjectId: subj,
          ch: Number(fd.get('ch')),
          titleEn: String(fd.get('titleEn')),
          titleHi: String(fd.get('titleHi') || ''),
          urlEn: String(fd.get('urlEn')),
          urlHi: String(fd.get('urlHi')),
        },
      });
      e.target.reset();
      if (document.getElementById('ebookSubjectSelect')) {
        document.getElementById('ebookSubjectSelect').value = subj;
      }
      toast('Ebook entry saved.', 'ok');
      loadMedia();
    } catch (err) { toast(err.message, 'error'); }
  });

  // Feeds Search & Edit Modal
  document.getElementById('wpNoticeSearch')?.addEventListener('input', () => {
    ListState.save('feeds', { search: document.getElementById('wpNoticeSearch')?.value || '' });
    renderNoticesList();
  });
  document.getElementById('wpNoticeModalForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api('/api/admin/feeds/item/update', {
        method: 'POST',
        body: {
          type: 'notices',
          item: {
            id: String(fd.get('id') || ''),
            titleEn: String(fd.get('titleEn') || ''),
            titleHi: String(fd.get('titleHi') || ''),
            category: String(fd.get('category') || ''),
            circularNo: String(fd.get('circularNo') || ''),
            issuedDate: String(fd.get('issuedDate') || ''),
            url: String(fd.get('url') || ''),
            summaryEn: String(fd.get('summaryEn') || ''),
          },
        },
      });
      closeModal('wpNoticeModal');
      toast('Notice updated.', 'ok');
      loadFeeds();
    } catch (err) { toast(err.message, 'error'); }
  });

  // Create User Modal
  document.getElementById('wpOpenCreateUserBtn')?.addEventListener('click', () => {
    const form = document.getElementById('wpCreateUserForm');
    if (form) form.reset();
    const sel = document.getElementById('wpCreateUserRole');
    if (sel && !sel.options.length) {
      sel.appendChild(el('option', { value: 'student', text: 'Student' }));
    }
    openModal('wpCreateUserModal');
  });
  document.getElementById('wpCreateUserForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api('/api/admin/users', {
        method: 'POST',
        body: {
          name: String(fd.get('name') || ''),
          email: String(fd.get('email') || ''),
          password: String(fd.get('password') || ''),
          role: String(fd.get('role') || 'student'),
          studentClass: String(fd.get('studentClass') || 'class12'),
          board: String(fd.get('board') || 'bseb'),
        },
      });
      closeModal('wpCreateUserModal');
      toast('User created.', 'ok');
      loadUsers();
    } catch (err) { toast(err.message, 'error'); }
  });

  // Users, Roles & Modals
  document.getElementById('wpUserFilterBtn')?.addEventListener('click', loadUsers);
  document.getElementById('wpUserSearch')?.addEventListener('input', () => {
    clearTimeout(userSearchTimer);
    userSearchTimer = setTimeout(() => {
      saveUsersListState();
      loadUsers();
    }, 260);
  });
  document.querySelectorAll('#wpUserStatusSeg [data-user-status]').forEach((btn) => {
    btn.addEventListener('click', () => {
      userStatusFilter = btn.dataset.userStatus;
      document.querySelectorAll('#wpUserStatusSeg [data-user-status]').forEach((b) => b.classList.toggle('is-active', b === btn));
      saveUsersListState();
      loadUsers();
    });
  });

  document.getElementById('wpModalUserBanned')?.addEventListener('change', (e) => {
    document.getElementById('wpModalBanReasonWrap').hidden = !e.target.checked;
  });
  document.getElementById('wpUserModalForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const userId = Number(document.getElementById('wpModalUserId').value);
    const role = document.getElementById('wpModalUserRole').value;
    const banned = document.getElementById('wpModalUserBanned').checked;
    const reason = document.getElementById('wpModalBanReason').value.trim();
    const target = allUsersLoaded.find((u) => Number(u.id) === userId);
    try {
      if (target && target.role !== role) {
        await api('/api/admin/users/role', { method: 'POST', body: { userId, role } });
      }
      if (target && !!target.is_banned !== banned) {
        await api('/api/admin/users/ban', { method: 'POST', body: { userId, banned, reason } });
      }
      closeModal('wpUserModal');
      toast('User account updated.', 'ok');
      loadUsers();
    } catch (err) { toast(err.message, 'error'); }
  });

  document.getElementById('wpPasswordForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const userId = Number(document.getElementById('wpPwUserId').value);
    const newPassword = document.getElementById('wpPwInput').value;
    try {
      await api('/api/admin/users/reset-password', { method: 'POST', body: { userId, newPassword } });
      closeModal('wpPasswordModal');
      toast('Password updated successfully.', 'ok');
    } catch (err) { toast(err.message, 'error'); }
  });

  document.getElementById('wpOpenCreateRoleBtn')?.addEventListener('click', () => openRoleModal(null));
  document.getElementById('wpCloneFrom')?.addEventListener('change', (e) => {
    const key = e.target.value;
    if (!key) return;
    const r = allRoles.find((item) => item.role_key === key);
    if (!r) return;
    document.querySelectorAll('#wpCapCheckboxes input[name="cap"]').forEach((cb) => {
      cb.checked = (r.capabilities || []).includes(cb.value);
    });
  });
  document.getElementById('wpRoleBuilderForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const caps = Array.from(e.target.querySelectorAll('input[name="cap"]:checked')).map((c) => c.value);
    try {
      await api('/api/admin/roles/save', {
        method: 'POST',
        body: { roleKey: String(fd.get('roleKey')), displayName: String(fd.get('displayName')), cloneFrom: String(fd.get('cloneFrom') || ''), capabilities: caps },
      });
      closeModal('wpRoleModal');
      toast('Role saved.', 'ok');
      loadRoles();
      loadUsers();
    } catch (err) { toast(err.message, 'error'); }
  });
}

/* ---- 7.6 Better Search Panel ----
 * Search panel handles: query input, filter chips (type/subject),
 * results table with relevance score, and per-result actions.
 * Ctrl+K already opens the command palette; selecting "Search"
 * focuses this panel instead of switching tabs.
 */

/** Perform a search via the PHP /api/search endpoint. */
async function wpSearch(q, type = 'all', subject = '') {
  const params = new URLSearchParams();
  params.set('q', q.trim());
  if (type && type !== 'all') params.set('type', type);
  if (subject) params.set('subject', subject);
  if (type !== 'learner') params.set('class', document.getElementById('wpSearchClassInput')?.value || '');
  const query = params.toString();
  const token = await maybeGetAdminToken();
  const url = `/api/search?${query}`;
  const conn = (await fetch(url, {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
    credentials: 'same-origin',
  })).ok ? url : null;
  // We'll use a simpler approach: fetch directly
}

/** Fetch search results from the PHP backend. */
async function fetchSearchResults(q, type = 'all', subject = '') {
  const form = document.getElementById('wpSearchForm') || {};
  const classVal = document.getElementById('wpSearchClassInput')?.value || '';
  const url = `/api/search?q=${encodeURIComponent(q.trim())}${
    type && type !== 'all' ? `&type=${type}` : ''
  }${
    subject ? `&subject=${encodeURIComponent(subject)}` : ''
  }${
    type !== 'learner' && classVal ? `&class=${encodeURIComponent(classVal)}` : ''
  }`;
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
      credentials: 'same-origin',
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return data.ok ? data.items : [];
  } catch (err) {
    console.error('Search failed:', err);
    return [];
  }
}

/** Escape HTML entities safely for template rendering. */
function escapeSearchHtml(str) {
  const d = document.createElement('div');
  d.textContent = str == null ? '' : String(str);
  return d.innerHTML;
}

/** Render a single search result item. */
function renderSearchResult(item) {
  const safeType = escapeSearchHtml(item.type || '');
  const safeId = escapeSearchHtml(item.id || '');
  const actions = [];
  if (item.type === 'chapter') {
    actions.push(`<button class="wp-btn wp-btn-sm wp-btn-outline wp-icon-btn" data-chapter-id="${safeId}" data-i18n="btn_open" title="Open chapter"></button>`);
  } else if (item.type === 'mcq') {
    actions.push(`<button class="wp-btn wp-btn-sm wp-btn-outline wp-icon-btn" data-mcq-id="${safeId}" data-i18n="mcq_view" title="View MCQ"></button>`);
  } else if (item.type === 'notice') {
    actions.push(`<button class="wp-btn wp-btn-sm wp-btn-outline wp-icon-btn" data-notice-id="${safeId}" data-i18n="btn_open" title="View notice"></button>`);
  } else if (item.type === 'user') {
    actions.push(`<span class="wp-muted"></span>`);
  }

  const iconHtml = svgIcon(item.type, 'wp-svg wp-svg-sm').outerHTML;
  const label = escapeSearchHtml(t(`search_${item.type}`));
  const primaryTitle = escapeSearchHtml(item.titleEn || item.titleHi || '');
  const secondaryTitle = escapeSearchHtml(item.titleHi || item.titleEn || '');
  const score = escapeSearchHtml(item.relevanceScore ?? '');

  return `
    <div class="wp-feed-item" data-item-id="${safeId}" data-item-type="${safeType}">
      <div class="wp-feed-left">
        <span class="wp-feed-icon">${iconHtml}</span>
        <span class="wp-feed-label">${label}:</span>
      </div>
      <div class="wp-feed-right">
        <strong>${primaryTitle}</strong>
        <span class="wp-muted">${secondaryTitle}</span>
      </div>
      <span class="wp-feed-relevance">${score}</span>
      <div class="wp-feed-actions">${actions.join('')}</div>
    </div>
  `;
}

/** Update the subject filter chips based on available subjects. */
function updateSubjectChips(subjects) {
  const seg = document.getElementById('wpSearchSubjectSeg');
  if (!seg) return;
  clear(seg);
  if (!subjects || !subjects.length) {
    seg.hidden = true;
    return;
  }
  seg.hidden = false;
  subjects.forEach((subj) => {
    const btn = el('button', {
      type: 'button',
      class: 'wp-seg-btn',
      'data-subject': subj.i || subj.subjectId || '',
      text: subj.e ? `${subj.e} (${subj.h || ''})` : subj.h || subj.i || '',
    });
    btn.addEventListener('click', () => {
      document.getElementById('wpSearchSubjectInput').value = btn.dataset.subject;
      wpSearchInput.focus();
    });
    seg.appendChild(btn);
  });
}

/** Initialize the search panel event listeners. */
function initSearchPanel() {
  const searchInput = document.getElementById('wpSearchInput');
  const filterSeg = document.getElementById('wpSearchFilterSeg');
  const subjectSeg = document.getElementById('wpSearchSubjectSeg');
  const resultsBox = document.getElementById('wpSearchResults');
  const noResults = document.getElementById('wpSearchNoResults');
  const searchForm = document.getElementById('wpSearchForm') || {};

  if (!searchInput) return;

  // Subject filter dynamic loading
  searchInput.addEventListener('input', async (e) => {
    const q = e.target.value.trim();
    const type = filterSeg.querySelector('.is-active')?.dataset.searchType || 'all';

    if (q === '') {
      resultsBox.innerHTML = '';
      resultsBox.hidden = true;
      noResults.hidden = true;
      return;
    }

    // Show loading state
    resultsBox.innerHTML = `<div class="wp-muted">Searching...</div>`;
    resultsBox.hidden = false;
    noResults.hidden = true;

    try {
      const items = await fetchSearchResults(q, type);
      if (!items.length) {
        resultsBox.innerHTML = '';
        noResults.hidden = false;
        resultsBox.hidden = true;
        return;
      }
      resultsBox.innerHTML = items.map(renderSearchResult).join('');
      resultsBox.hidden = false;
      noResults.hidden = true;
    } catch (err) {
      console.error('Search error:', err);
      resultsBox.innerHTML = '<div class="wp-muted">Search failed. Try again.</div>';
    }
  });

  // Filter chip clicks
  if (filterSeg) {
    filterSeg.addEventListener('click', (e) => {
      const btn = e.target.closest('.wp-seg-btn');
      if (!btn || !btn.dataset.searchType) return;
      const wasActive = btn.classList.contains('is-active');
      // Toggle off if same button clicked twice (or always switch to first)
      document.querySelectorAll('.wp-seg-btn', filterSeg).forEach((b) => b.classList.remove('is-active'));
      if (!wasActive) btn.classList.add('is-active');
      // Reset results and search with new filter
      searchInput.value = '';
      resultsBox.innerHTML = '';
      resultsBox.hidden = true;
      noResults.hidden = true;
    });
  }

  // Subject chip clicks
  if (subjectSeg) {
    subjectSeg.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-subject]');
      if (!btn) return;
      const subjId = btn.dataset.subject;
      document.getElementById('wpSearchSubjectInput').value = subjId;
      searchInput.focus();
    });
  }

  // Keyboard navigation within results
  resultsBox.addEventListener('keydown', (e) => {
    const items = resultsBox.querySelectorAll('.wp-feed-item');
    if (!items.length) return;
    let focused = -1;
    items.forEach((it, i) => {
      if (it.matches(':focus')) focused = i;
    });
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      focused = (focused + 1) % items.length;
      items[focused].focus();
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      focused = (focused - 1 + items.length) % items.length;
      items[focused].focus();
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (focused >= 0) {
        const item = items[focused];
        const action = item.dataset.action;
        if (action === 'open') window.location.href = `/chapter/${item.dataset.chapterId}`;
        if (action === 'mcq') window.location.href = `/mcq/${item.dataset.mcqId}`;
      }
    }
  });
}

// Initialize when the search panel is visible
document.addEventListener('DOMContentLoaded', () => {
  // Inject search CSS
  const style = document.createElement('style');
  style.textContent = `
    .wp-search-toolbar { align-items: center; flex-wrap: wrap; gap: 8px; }
    .wp-search-grow { flex: 1; min-width: 200px; }
    .wp-feed-item { display: flex; align-items: center; padding: 6px 8px; border-bottom: 1px solid #e2e8f0; }
    .wp-feed-item:hover { background: #f8fafc; }
    .wp-feed-relevance { color: #64748b; font-size: 12px; margin-left: 8px; }
    .wp-feed-actions { margin-left: auto; display: flex; gap: 4px; }
    .wp-feed-actions button { opacity: 0; transition: opacity .15s; }
    .wp-feed-item:hover .wp-feed-actions button { opacity: 1; }
  `;
  document.head.appendChild(style);

  initSearchPanel();
});
