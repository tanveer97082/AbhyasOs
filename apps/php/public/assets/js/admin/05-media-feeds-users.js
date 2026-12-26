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
    box.appendChild(el('div', { class: 'wp-item' },
      el('div', { class: 'wp-item-main' },
        el('span', { class: 'wp-item-title', text: `Ch ${ch.ch}: ${ch.titleEn || ''}` }),
        el('span', { class: 'wp-muted', text: ch.titleHi || '' })
      ),
      el('div', { class: 'wp-toolbar' },
        ch.urlEn ? el('span', { class: 'wp-badge wp-badge-ok', text: t('media_en_pdf') }) : null,
        ch.urlHi ? el('span', { class: 'wp-badge wp-badge-ok', text: t('media_hi_pdf') }) : null,
        el('button', {
          type: 'button',
          class: 'wp-btn wp-btn-sm',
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

async function loadMedia() {
  const list = document.getElementById('mediaFilesList');
  const ebooksBox = document.getElementById('ebooksList');
  renderSkeletonRows(list, 3);
  if (ebooksBox) renderSkeletonRows(ebooksBox, 3);
  try {
    const data = await api('/api/admin/media/list');
    clear(list);
    for (const f of (data.files || [])) {
      list.appendChild(el('div', { class: 'wp-item' },
        el('div', { class: 'wp-toolbar' },
          svgIcon('file', 'wp-svg wp-svg-sm'),
          el('div', { class: 'wp-item-main' },
            el('span', { class: 'wp-item-title', text: f.name }),
            el('span', { class: 'wp-muted wp-tabular', text: `${Math.round(f.sizeBytes / 1024)} KB · ${f.modifiedAt || ''}` })
          )
        ),
        el('a', { class: 'wp-btn wp-btn-sm', href: f.url, target: '_blank', rel: 'noopener noreferrer' },
          svgIcon('external', 'wp-svg wp-svg-xs'), t('btn_open')
        )
      ));
    }
    if (!(data.files || []).length) list.appendChild(renderEmpty('No uploaded files yet', 'Upload a PDF or diagram above to reuse it across chapters.'));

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
      el('div', { class: 'wp-item-main' },
        el('span', { class: 'wp-item-title', text: n.titleEn || n.titleHi || '' }),
        el('span', { class: 'wp-muted', text: `${n.issuedDate || ''} · ${n.category || ''} · ${n.circularNo || ''}` })
      ),
      acts
    ));
  }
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
      if (currentUser?.role === 'super_admin') {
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
        el('td', {},
          el('div', { class: 'wp-user-name', text: r.display_name }),
          el('code', { class: 'wp-code wp-muted', text: r.role_key })
        ),
        el('td', {}, el('span', { class: r.is_system ? 'wp-badge wp-badge-neutral' : 'wp-badge', text: r.is_system ? t('users_type_system') : t('users_type_custom') })),
        el('td', { class: 'wp-muted', text: capsText }),
        el('td', {}, actions)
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
    if (currentCaps.includes('manage_users')) {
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
      el('td', {}, el('div', { class: 'wp-user-cell' },
        el('span', { class: 'wp-avatar', text: initials }),
        el('div', {},
          el('div', { class: 'wp-user-name', text: u.name }),
          el('div', { class: 'wp-user-sub', text: [u.student_class, u.board].filter(Boolean).join(' · ') || t('users_portal_user') })
        )
      )),
      el('td', { text: u.email }),
      el('td', {}, el('span', { class: u.is_banned ? 'wp-badge wp-badge-danger' : 'wp-badge wp-badge-ok', text: u.is_banned ? t('users_status_suspended') : t('users_status_active') })),
      el('td', {}, el('span', { class: 'wp-badge wp-badge-neutral', text: u.role })),
      el('td', {}, acts)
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
    renderUsersPage();
  });
}

async function loadUsers() {
  const q = document.getElementById('wpUserSearch').value.trim();
  const qs = new URLSearchParams();
  if (q) qs.set('q', q);
  if (userRoleFilter) qs.set('role', userRoleFilter);
  if (userStatusFilter !== '') qs.set('banned', userStatusFilter);
  const box = document.getElementById('wpUsersTable');
  renderSkeletonRows(box, 5);
  try {
    const data = await api(`/api/admin/users?${qs.toString()}`);
    allUsersLoaded = data.users || [];
    userPage = 1;
    renderUsersPage();
  } catch (err) {
    clear(box);
    box.appendChild(renderErrorEmpty('यूज़र्स लोड नहीं हुए', err.message, loadUsers));
    toast(err.message, 'error');
  }
}

function bindMediaAndUsersEvents() {
  // Media & Ebooks
  document.getElementById('mediaFileInput')?.addEventListener('change', (e) => {
    const f = e.target.files?.[0];
    document.getElementById('mediaFileName').textContent = f ? `${f.name} (${Math.round(f.size / 1024)} KB)` : t('media_no_file');
  });
  document.getElementById('mediaUploadForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = document.getElementById('mediaFileInput').files[0];
    if (!f) return;
    const fd = new FormData();
    fd.append('file', f);
    try {
      await api('/api/admin/media/upload', { method: 'POST', body: fd });
      e.target.reset();
      document.getElementById('mediaFileName').textContent = t('media_no_file');
      toast('Media uploaded.', 'ok');
      loadMedia();
    } catch (err) { toast(err.message, 'error'); }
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
  document.getElementById('wpNoticeSearch')?.addEventListener('input', renderNoticesList);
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
    userSearchTimer = setTimeout(loadUsers, 260);
  });
  document.querySelectorAll('#wpUserStatusSeg [data-user-status]').forEach((btn) => {
    btn.addEventListener('click', () => {
      userStatusFilter = btn.dataset.userStatus;
      document.querySelectorAll('#wpUserStatusSeg [data-user-status]').forEach((b) => b.classList.toggle('is-active', b === btn));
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
