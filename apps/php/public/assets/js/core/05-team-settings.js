// ---------------- Team Study Hub ----------------
function initTeam() {
  const details = document.getElementById('teamDetails');
  const codeInput = document.getElementById('teamCodeInput');
  const teamClassSel = document.getElementById('teamCreateClass');
  const teamSubjSel = document.getElementById('teamCreateSubject');

  let teamSubjectsAbort = null;
  async function refreshTeamSubjects() {
    if (!teamClassSel || !teamSubjSel) return;
    if (teamSubjectsAbort) teamSubjectsAbort.abort();
    teamSubjectsAbort = new AbortController();
    try {
      const res = await api(`/api/subjects?class=${encodeURIComponent(teamClassSel.value)}&compact=1`, { signal: teamSubjectsAbort.signal });
      const list = res.subjects || [];
      clear(teamSubjSel);
      teamSubjSel.appendChild(el('option', { value: '', text: medium === 'hi' ? 'विषय चुनें…' : 'Select subject…' }));
      for (const s of list) {
        const label = medium === 'hi' ? `${s.h || s.e} (${s.e || s.i})` : `${s.e || s.h}`;
        teamSubjSel.appendChild(el('option', { value: s.i, text: label }));
      }
    } catch (_e) { /* keep existing */ }
  }

  if (teamClassSel) {
    const resolveTeamClass = () => (currentUser?.student_class && document.getElementById('quickClassSwitcher')?.value !== currentUser.student_class && !localStorage.getItem('abhyas_selected_class') ? currentUser.student_class : '')
      || (typeof readSelectedClass === 'function' ? readSelectedClass() : '')
      || currentUser?.student_class
      || document.getElementById('quickClassSwitcher')?.value;
    const syncedClass = resolveTeamClass();
    if (syncedClass && Array.from(teamClassSel.options).some((o) => o.value === syncedClass)) {
      teamClassSel.value = syncedClass;
    }
    teamClassSel.addEventListener('change', refreshTeamSubjects);
    window.addEventListener('abhyas:class', (e) => {
      if (e?.detail?.sourceId === 'teamCreateClass') return;
      const cls = e?.detail?.classId;
      if (cls && Array.from(teamClassSel.options).some((o) => o.value === cls) && teamClassSel.value !== cls) {
        teamClassSel.value = cls;
        refreshTeamSubjects();
      }
    });
    window.addEventListener('abhyas:auth', () => {
      const nextCls = resolveTeamClass();
      if (nextCls && Array.from(teamClassSel.options).some((o) => o.value === nextCls) && teamClassSel.value !== nextCls) {
        teamClassSel.value = nextCls;
        refreshTeamSubjects();
      }
      loadMyTeams();
    });
  }
  refreshTeamSubjects();

  const myTeamsSection = document.getElementById('myTeamsSection');
  const myTeamsList = document.getElementById('myTeamsList');
  async function loadMyTeams() {
    if (!myTeamsSection || !myTeamsList) return;
    if (!authToken && !currentUser) {
      myTeamsSection.hidden = true;
      clear(myTeamsList);
      return;
    }
    const isHi = medium === 'hi';
    myTeamsSection.hidden = false;
    clear(myTeamsList);
    myTeamsList.appendChild(el('p', { class: 'muted', text: isHi ? 'आपके टीम रूम लोड हो रहे हैं...' : 'Loading your team rooms…' }));
    try {
      const res = await api('/api/team/my');
      const teams = Array.isArray(res?.teams) ? res.teams : [];
      clear(myTeamsList);
      if (teams.length === 0) {
        myTeamsList.appendChild(el('p', {
          class: 'muted',
          text: isHi ? 'अभी आपने कोई टीम रूम नहीं बनाया या ज्वाइन किया है।' : 'You have not created or joined any team rooms yet.',
        }));
        return;
      }
      for (const tm of teams) {
        const clsLabel = (typeof getClassLabel === 'function' ? getClassLabel(tm.classId) : tm.classId) || tm.classId;
        const roleBadge = el('span', {
          class: tm.role === 'owner' ? 'badge is-ok' : 'badge',
          text: tm.role === 'owner' ? (isHi ? 'होस्ट' : 'Host') : (isHi ? 'सदस्य' : 'Member'),
        });
        const codeBadge = el('span', { class: 'badge badge-spark', text: tm.code });
        myTeamsList.appendChild(el('div', { class: 'row-item' },
          el('div', { class: 'stack', style: 'gap:4px;' },
            el('div', { class: 'actions' }, roleBadge, codeBadge, el('strong', { text: tm.name })),
            el('p', {
              class: 'muted',
              style: 'margin:0; font-size:12.5px;',
              text: `${clsLabel} · ${tm.subjectId} · ${String(tm.tier || 'board').toUpperCase()} · ${tm.memberCount}/${tm.maxMembers} ${isHi ? 'सदस्य' : 'students'}`,
            })
          ),
          el('div', { class: 'actions no-print' },
            el('button', {
              type: 'button',
              class: 'btn btn-sm',
              text: isHi ? 'लॉबी खोलें' : 'Open Lobby',
              onclick: () => {
                if (codeInput) codeInput.value = tm.code;
                lookup(tm.code);
              },
            }),
            el('a', {
              class: 'btn btn-sm btn-primary',
              href: `/cbt?team=${encodeURIComponent(tm.code)}&class=${encodeURIComponent(tm.classId)}&subject=${encodeURIComponent(tm.subjectId)}&tier=${encodeURIComponent(tm.tier)}`,
              text: isHi ? 'टेस्ट शुरू करें' : 'Start Test',
            })
          )
        ));
      }
    } catch (_e) {
      clear(myTeamsList);
      myTeamsList.appendChild(el('p', { class: 'muted', text: isHi ? 'टीम रूम सूची लोड नहीं हो सकी।' : 'Unable to load your team rooms.' }));
    }
  }
  document.getElementById('myTeamsRefreshBtn')?.addEventListener('click', loadMyTeams);
  loadMyTeams();

  function buildLiveInviteUrl(t) {
    if (t.inviteUrl && /^https?:\/\//i.test(t.inviteUrl)) return t.inviteUrl;
    const origin = (t.appOrigin || window.location.origin).replace(/\/+$/, '');
    return `${origin}/?team=${encodeURIComponent(t.code)}`;
  }

  function renderTeam(data) {
    const t = data.team;
    const inviteUrl = buildLiveInviteUrl(t);
    const isHi = medium === 'hi';
    details.hidden = false;
    clear(details);

    const inviteCard = el('div', { class: 'team-invite-card' },
      el('div', { class: 'team-invite-top' },
        el('div', { class: 'stack', style: 'gap:4px;' },
          el('div', { class: 'actions' },
            el('span', { class: 'badge', text: isHi ? `टीम लॉबी · ${t.memberCount ?? 1}/${t.maxMembers ?? 50}` : `LIVE LOBBY · ${t.memberCount ?? 1}/${t.maxMembers ?? 50} Joined` }),
            el('span', { class: 'badge badge-spark', text: `${t.classId} · ${t.subjectId} · ${String(t.tier).toUpperCase()}` })
          ),
          el('h2', { style: 'margin:4px 0 0;', text: t.name }),
          t.ownerName ? el('p', { class: 'muted', style: 'margin:0;', text: `${isHi ? 'होस्ट' : 'Host'}: ${t.ownerName}` }) : null
        ),
        el('a', {
          class: 'btn btn-primary',
          href: `/cbt?team=${encodeURIComponent(t.code)}&class=${encodeURIComponent(t.classId)}&subject=${encodeURIComponent(t.subjectId)}&tier=${encodeURIComponent(t.tier)}`,
          text: isHi ? '▶ टीम टेस्ट शुरू करें' : '▶ Start Team Test',
        })
      ),
      el('div', { class: 'team-code-banner' },
        el('div', {},
          el('div', { class: 'muted', style: 'font-size:11px;font-weight:700;text-transform:uppercase;', text: isHi ? 'रूम कोड' : 'Room Code' }),
          el('div', { class: 'team-code-mono', text: t.code })
        ),
        el('div', { class: 'team-invite-url', text: inviteUrl }),
        el('div', { class: 'actions no-print' },
          el('button', {
            type: 'button',
            class: 'btn btn-sm btn-primary',
            text: isHi ? 'लिंक कॉपी करें' : 'Copy Invite Link',
            onclick: () => copyText(inviteUrl, isHi ? 'टीम इनवाइट लिंक कॉपी हुआ!' : 'Invite link copied!'),
          }),
          el('button', {
            type: 'button',
            class: 'btn btn-sm',
            text: isHi ? 'कोड कॉपी' : 'Copy Code',
            onclick: () => copyText(t.code, isHi ? `कोड ${t.code} कॉपी हुआ!` : `Code ${t.code} copied!`),
          }),
          el('a', {
            class: 'btn btn-sm',
            href: `https://wa.me/?text=${encodeURIComponent(`Join my AbhyasOS Team Test (${t.name} · ${t.subjectId} ${String(t.tier).toUpperCase()})! Code: ${t.code}\n${inviteUrl}`)}`,
            target: '_blank',
            rel: 'noopener noreferrer',
            text: isHi ? 'WhatsApp पर भेजें' : 'WhatsApp Share',
          }),
          el('button', {
            type: 'button',
            class: 'btn btn-sm',
            text: isHi ? 'शेयर करें' : 'Share',
            onclick: async () => {
              const msg = `Join my AbhyasOS Team Test (${t.name} · ${t.subjectId} ${String(t.tier).toUpperCase()})! Code: ${t.code}\n${inviteUrl}`;
              if (navigator.share) {
                try { await navigator.share({ title: `AbhyasOS Team: ${t.name}`, text: msg, url: inviteUrl }); return; } catch { /* fall through */ }
              }
              copyText(msg, isHi ? 'शेयर संदेश कॉपी किया गया!' : 'Share message copied!');
            },
          })
        )
      )
    );

    if (Array.isArray(data.leaderboard)) {
      const tbody = el('tbody');
      data.leaderboard.forEach((m, i) => {
        tbody.appendChild(el('tr', {},
          el('td', { text: `#${i + 1}` }),
          el('td', { text: m.name }),
          el('td', { text: m.role }),
          el('td', { text: String(m.best_score) }),
          el('td', { text: String(m.tests_taken) })
        ));
      });
      inviteCard.appendChild(el('div', { class: 'table-wrap' },
        el('table', {},
          el('thead', {}, el('tr', {},
            el('th', { text: 'Rank' }),
            el('th', { text: 'Student' }),
            el('th', { text: 'Role' }),
            el('th', { text: 'Best Score' }),
            el('th', { text: 'Tests' })
          )),
          tbody
        )
      ));
    }

    details.appendChild(inviteCard);
  }

  async function lookup(code) {
    if (!code) return;
    try {
      const data = await api(`/api/team/${encodeURIComponent(code)}`);
      renderTeam(data);
      setStatus('teamStatus', `Loaded team lobby ${data.team.code}.`, 'ok');
    } catch (err) {
      setStatus('teamStatus', err.message, 'error');
    }
  }

  document.getElementById('teamCreateForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!authToken && !currentUser) { openAuthModal(); return; }
    const fd = new FormData(e.target);
    try {
      const data = await api('/api/team/create', {
        method: 'POST',
        body: {
          name: String(fd.get('name')),
          class: String(fd.get('class')),
          subject: String(fd.get('subject')),
          tier: String(fd.get('tier')),
          maxMembers: Number(fd.get('maxMembers') || 50),
        },
      });
      codeInput.value = data.team.code;
      await lookup(data.team.code);
      loadMyTeams();
      toast(medium === 'hi' ? `टीम रूम ${data.team.code} तैयार है!` : `Team room ${data.team.code} created!`, 'ok');
    } catch (err) {
      setStatus('teamStatus', err.message, 'error');
    }
  });

  document.getElementById('teamJoinForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!authToken && !currentUser) { openAuthModal(); return; }
    const code = codeInput.value.trim().toUpperCase();
    try {
      await api('/api/team/join', { method: 'POST', body: { code } });
      await lookup(code);
      loadMyTeams();
      toast(medium === 'hi' ? `टीम ${code} से जुड़े!` : `Joined team ${code}!`, 'ok');
    } catch (err) {
      setStatus('teamStatus', err.message, 'error');
    }
  });

  document.getElementById('teamLookupBtn')?.addEventListener('click', () => lookup(codeInput.value.trim().toUpperCase()));
  if (codeInput.value.trim()) lookup(codeInput.value.trim().toUpperCase());
}

// ---------------- Cookie / Privacy Consent Banner ----------------
function syncCookieBannerVisibility() {
  const banner = document.getElementById('cookieBanner');
  if (!banner) return;
  try {
    if (localStorage.getItem('abhyas_cookie_consent') === 'true') {
      banner.hidden = true;
      return;
    }
  } catch { /* localStorage unavailable */ }
  const hasBlockingDialog = Boolean(
    document.querySelector('.modal:not([hidden]), .nav-drawer-backdrop:not([hidden])')
  );
  banner.hidden = hasBlockingDialog;
}

function initCookieBanner() {
  const banner = document.getElementById('cookieBanner');
  const acceptBtn = document.getElementById('cookieAcceptBtn');
  if (!banner || !acceptBtn) return;

  if (typeof MutationObserver === 'function' && banner.dataset.observed !== '1') {
    banner.dataset.observed = '1';
    const observer = new MutationObserver(syncCookieBannerVisibility);
    document.querySelectorAll('.modal, #navDrawerBackdrop').forEach((node) => {
      observer.observe(node, { attributes: true, attributeFilter: ['hidden'] });
    });
  }

  acceptBtn.addEventListener('click', () => {
    try { localStorage.setItem('abhyas_cookie_consent', 'true'); } catch { /* ignore */ }
    banner.hidden = true;
  });
  syncCookieBannerVisibility();
}

// ---------------- Settings / Profile Page ----------------
function initSettings() {
  const { api, el, clear, setStatus, toast } = ctx();
  const form = document.getElementById('profileForm');
  const msg = document.getElementById('profileMsg');
  const saveBtn = document.getElementById('profileSaveBtn');
  const status = document.getElementById('settingsStatus');
  const districtSel = document.getElementById('biharDistrictSelect');
  const avatarPicker = document.getElementById('avatarPicker');
  const avatarInput = document.getElementById('avatarInput');
  const settingsThemeSel = document.getElementById('settingsThemeSelect');
  const isHi = medium === 'hi';
  if (!form || !saveBtn) return;

  const GUEST_PROFILE_KEY = 'abhyas_php_profile';

  function setFormVal(name, value) {
    const input = form.elements[name];
    if (!input) return;
    if (input.type === 'checkbox') input.checked = !!value;
    else input.value = value ?? '';
  }

  function syncAvatarSelection(val) {
    const target = String(val || '').trim();
    if (avatarInput && avatarInput.value !== target) avatarInput.value = target;
    if (!avatarPicker) return;
    const radios = Array.from(avatarPicker.querySelectorAll('[data-avatar-id]'));
    let anyChecked = false;
    radios.forEach((btn) => {
      const selected = btn.dataset.avatarId === target;
      if (selected) anyChecked = true;
      btn.classList.toggle('is-selected', selected);
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', selected ? 'true' : 'false');
      btn.setAttribute('tabindex', selected ? '0' : '-1');
    });
    if (!anyChecked && radios.length > 0) {
      radios[0].setAttribute('tabindex', '0');
    }
  }

  if (avatarPicker) {
    const selectAvatarBtn = (btn) => {
      if (!btn) return;
      const id = btn.dataset.avatarId || '';
      if (avatarInput) avatarInput.value = id;
      setFormVal('avatar', id);
      syncAvatarSelection(id);
    };
    avatarPicker.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-avatar-id]');
      if (btn) selectAvatarBtn(btn);
    });
    avatarPicker.addEventListener('keydown', (e) => {
      const btn = e.target.closest('[data-avatar-id]');
      if (!btn) return;
      const radios = Array.from(avatarPicker.querySelectorAll('[data-avatar-id]'));
      const curIdx = radios.indexOf(btn);
      if (curIdx === -1 || radios.length === 0) return;
      let nextIdx = curIdx;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') nextIdx = (curIdx + 1) % radios.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') nextIdx = (curIdx - 1 + radios.length) % radios.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = radios.length - 1;
      else return;
      e.preventDefault();
      selectAvatarBtn(radios[nextIdx]);
      radios[nextIdx].focus();
    });
  }

  if (settingsThemeSel) {
    settingsThemeSel.value = currentTheme;
    settingsThemeSel.addEventListener('change', (e) => {
      applyTheme(e.target.value);
    });
  }

  // Text Size selector (0.90 / 1.00 / 1.125 / 1.25)
  const scaleBtns = Array.from(document.querySelectorAll('.tier-seg-btn[data-scale]'));
  const applyTextScale = (rawScale, persist = false) => {
    const val = Number(rawScale);
    const scale = [0.9, 1, 1.125, 1.25].includes(val) ? val : 1;
    document.documentElement.style.setProperty('--abhyas-text-scale', String(scale));
    scaleBtns.forEach((b) => {
      const active = Math.abs(Number(b.dataset.scale) - scale) < 0.001;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    if (persist) {
      try { localStorage.setItem('abhyas_text_scale', String(scale)); } catch { /* ignore */ }
    }
  };
  if (scaleBtns.length > 0) {
    let initialScale = 1;
    try {
      const stored = Number(localStorage.getItem('abhyas_text_scale'));
      if ([0.9, 1, 1.125, 1.25].includes(stored)) initialScale = stored;
    } catch { /* ignore */ }
    applyTextScale(initialScale, false);
    scaleBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        applyTextScale(btn.dataset.scale, true);
        toast(isHi ? `फ़ॉन्ट आकार: ${btn.textContent.trim()}` : `Text size set to ${btn.textContent.trim()}`, 'info');
      });
    });
  }

  // Notification Preferences (localStorage persisted)
  const NOTIFY_PREFS_KEY = 'abhyas_notify_prefs';
  const notifyCheck = document.getElementById('notifyReminders');
  const notifyBadge = document.getElementById('notifyRemindersValue');
  const notifyQuietStart = document.getElementById('notifyQuietStart');
  const notifyQuietEnd = document.getElementById('notifyQuietEnd');
  const syncNotifyUi = (prefs) => {
    const enabled = Boolean(prefs?.enabled);
    if (notifyCheck) notifyCheck.checked = enabled;
    if (notifyBadge) {
      notifyBadge.textContent = enabled ? (isHi ? 'चालू' : 'On') : (isHi ? 'बंद' : 'Off');
      notifyBadge.className = enabled ? 'badge is-ok' : 'badge';
    }
    if (notifyQuietStart && typeof prefs?.quietStart === 'string') notifyQuietStart.value = prefs.quietStart;
    if (notifyQuietEnd && typeof prefs?.quietEnd === 'string') notifyQuietEnd.value = prefs.quietEnd;
  };
  if (notifyCheck || notifyQuietStart || notifyQuietEnd) {
    let prefs = { enabled: false, quietStart: '22:00', quietEnd: '06:00' };
    try {
      const parsed = JSON.parse(localStorage.getItem(NOTIFY_PREFS_KEY) || 'null');
      if (parsed && typeof parsed === 'object') {
        prefs = {
          enabled: Boolean(parsed.enabled),
          quietStart: typeof parsed.quietStart === 'string' && parsed.quietStart ? parsed.quietStart : '22:00',
          quietEnd: typeof parsed.quietEnd === 'string' && parsed.quietEnd ? parsed.quietEnd : '06:00',
        };
      }
    } catch { /* ignore */ }
    syncNotifyUi(prefs);
    const saveNotifyPrefs = () => {
      prefs = {
        enabled: Boolean(notifyCheck?.checked),
        quietStart: notifyQuietStart?.value || '22:00',
        quietEnd: notifyQuietEnd?.value || '06:00',
      };
      try { localStorage.setItem(NOTIFY_PREFS_KEY, JSON.stringify(prefs)); } catch { /* ignore */ }
      syncNotifyUi(prefs);
    };
    notifyCheck?.addEventListener('change', () => {
      saveNotifyPrefs();
      toast(prefs.enabled ? (isHi ? 'अध्ययन रिमाइंडर चालू' : 'Study reminders enabled') : (isHi ? 'अध्ययन रिमाइंडर बंद' : 'Study reminders paused'), 'info');
    });
    notifyQuietStart?.addEventListener('change', saveNotifyPrefs);
    notifyQuietEnd?.addEventListener('change', saveNotifyPrefs);
  }

  async function loadProfileOptions() {
    try {
      const opts = await api('/api/profile/options');
      if (districtSel && districtSel.tagName === 'SELECT' && Array.isArray(opts.biharDistricts) && districtSel.options.length <= 1) {
        const curVal = districtSel.value;
        clear(districtSel);
        districtSel.appendChild(el('option', { value: '', text: isHi ? 'ज़िला चुनें…' : 'Select Bihar district…' }));
        for (const d of opts.biharDistricts) {
          districtSel.appendChild(el('option', { value: d, text: d }));
        }
        if (curVal) districtSel.value = curVal;
      }
      if (avatarPicker && Array.isArray(opts.avatars) && !avatarPicker.querySelector('[data-avatar-id]')) {
        clear(avatarPicker);
        for (const av of opts.avatars) {
          const btn = el('button', {
            type: 'button',
            class: 'avatar-choice-btn',
            'data-avatar-id': av.id,
            role: 'radio',
            'aria-checked': 'false',
            tabindex: '-1',
          });
          const badge = el('span', { class: 'avatar-badge', style: `background:linear-gradient(135deg,${av.bgA},${av.bgB});color:${av.fg};` });
          badge.appendChild(sanitizeHtmlToFragment(`<svg viewBox="0 0 40 40" width="32" height="32" aria-hidden="true">${av.glyph || ''}</svg>`));
          btn.appendChild(badge);
          btn.appendChild(el('span', { text: isHi ? (av.labelHi || av.labelEn) : (av.labelEn || av.id) }));
          avatarPicker.appendChild(btn);
        }
      }
    } catch { /* options optional */ }
  }

  function readGuestProfile() {
    try {
      return JSON.parse(localStorage.getItem(GUEST_PROFILE_KEY) || 'null') || {};
    } catch { return {}; }
  }

  function writeGuestProfile(payload) {
    try {
      const prev = readGuestProfile();
      localStorage.setItem(GUEST_PROFILE_KEY, JSON.stringify({ ...prev, ...payload }));
    } catch { /* ignore */ }
  }

  async function loadProfile() {
    await loadProfileOptions();
    if (!authToken && !currentUser) {
      const gp = readGuestProfile();
      setFormVal('name', gp.name || '');
      setFormVal('email', gp.email || '');
      setFormVal('studentClass', gp.studentClass || gp.student_class || 'class12');
      setFormVal('board', gp.board || 'bseb');
      setFormVal('medium', gp.medium || medium);
      setFormVal('targetExam', gp.targetExam || gp.target_exam || '');
      setFormVal('biharDistrict', gp.biharDistrict || gp.bihar_district || '');
      setFormVal('dailyGoal', gp.dailyGoal ?? gp.daily_goal ?? '');
      setFormVal('avatar', gp.avatar || '');
      setFormVal('phone', gp.phone || '');
      setFormVal('city', gp.city || '');
      syncAvatarSelection(gp.avatar || '');
      if (status) setStatus('settingsStatus', isHi ? 'अतिथि प्रोफ़ाइल (स्थानीय रूप से सहेजा गया)। सिंक करने के लिए साइन इन करें।' : 'Guest mode: profile loads and saves locally. Sign in to sync across devices.', '');
      return;
    }
    try {
      const res = await api('/api/profile');
      const p = res.profile || {};
      setFormVal('name', p.name);
      setFormVal('email', p.email);
      setFormVal('studentClass', p.student_class);
      setFormVal('board', p.board);
      setFormVal('medium', p.medium);
      setFormVal('targetExam', p.target_exam);
      setFormVal('biharDistrict', p.bihar_district);
      setFormVal('dailyGoal', p.daily_goal);
      setFormVal('avatar', p.avatar);
      setFormVal('phone', p.phone);
      setFormVal('city', p.city);
      syncAvatarSelection(p.avatar);
      if (p.student_class) {
        if (currentUser) currentUser.student_class = p.student_class;
        if (typeof saveSelectedClass === 'function') saveSelectedClass(p.student_class);
        if (typeof applyClassSelection === 'function') applyClassSelection(p.student_class, 'profileLoad');
        window.dispatchEvent(new CustomEvent('abhyas:profile', { detail: { studentClass: p.student_class } }));
      }
      if (status) setStatus('settingsStatus', isHi ? 'प्रोफ़ाइल लोड हो गया है।' : 'Profile loaded.', 'ok');
    } catch (err) {
      if (err.status === 401) {
        const gp = readGuestProfile();
        setFormVal('name', gp.name || '');
        setFormVal('studentClass', gp.studentClass || 'class12');
        setFormVal('board', gp.board || 'bseb');
        setFormVal('medium', gp.medium || medium);
        setFormVal('targetExam', gp.targetExam || '');
        setFormVal('biharDistrict', gp.biharDistrict || '');
        setFormVal('dailyGoal', gp.dailyGoal ?? '');
        setFormVal('avatar', gp.avatar || '');
        setFormVal('phone', gp.phone || '');
        setFormVal('city', gp.city || '');
        syncAvatarSelection(gp.avatar || '');
        if (status) setStatus('settingsStatus', isHi ? 'अतिथि प्रोफ़ाइल स्थानीय ब्राउज़र में सहेजा जाएगा।' : 'Guest mode: changes save locally in this browser.', '');
        return;
      }
      if (status) setStatus('settingsStatus', err.message, 'error');
    }
  }

  saveBtn.addEventListener('click', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const payload = {
      name: String(fd.get('name') || '').trim(),
      studentClass: String(fd.get('studentClass') || 'class12').trim(),
      board: String(fd.get('board') || 'bseb').trim(),
      medium: String(fd.get('medium') || 'hi').trim(),
      targetExam: String(fd.get('targetExam') || '').trim(),
      biharDistrict: String(fd.get('biharDistrict') || '').trim(),
      dailyGoal: String(fd.get('dailyGoal') || '').trim(),
      avatar: String(avatarInput?.value || fd.get('avatar') || '').trim(),
      phone: String(fd.get('phone') || '').trim(),
      city: String(fd.get('city') || '').trim(),
    };
    if (!authToken && !currentUser) {
      writeGuestProfile(payload);
      updateSessionUi();
      if (msg) { msg.textContent = isHi ? 'अतिथि प्रोफ़ाइल इस ब्राउज़र में सेव हो गया।' : 'Guest profile saved locally in this browser.'; msg.className = 'muted'; }
      toast(isHi ? 'प्रोफ़ाइल स्थानीय रूप से सेव हुआ।' : 'Profile saved locally.', 'ok');
      if (status) setStatus('settingsStatus', isHi ? 'स्थानीय प्रोफ़ाइल अपडेट हुआ।' : 'Local profile updated.', 'ok');
      return;
    }
    try {
      await api('/api/profile', { method: 'PUT', body: payload });
      writeGuestProfile(payload);
      if (currentUser) {
        if (payload.name) currentUser.name = payload.name;
        if (payload.studentClass) currentUser.student_class = payload.studentClass;
        if (typeof saveSelectedClass === 'function') saveSelectedClass(payload.studentClass);
        if (typeof applyClassSelection === 'function') applyClassSelection(payload.studentClass, 'profileSave');
        updateSessionUi();
        window.dispatchEvent(new CustomEvent('abhyas:profile', { detail: { studentClass: payload.studentClass } }));
      }
      if (msg) { msg.textContent = isHi ? 'प्रोफ़ाइल सेव कर दिया गया है।' : 'Profile saved.'; msg.className = 'muted'; }
      toast(isHi ? 'प्रोफ़ाइल सेव हो गया।' : 'Profile saved.', 'ok');
      if (status) setStatus('settingsStatus', isHi ? 'प्रोफ़ाइल अपडेट हुआ।' : 'Profile updated.', 'ok');
    } catch (err) {
      if (err.status === 401) {
        writeGuestProfile(payload);
        updateSessionUi();
        if (msg) { msg.textContent = isHi ? 'अतिथि प्रोफ़ाइल स्थानीय रूप से सेव हुआ।' : 'Saved locally (guest session).'; msg.className = 'muted'; }
        toast(isHi ? 'स्थानीय रूप से सेव हुआ।' : 'Saved locally.', 'ok');
        return;
      }
      if (msg) { msg.textContent = err.message; msg.className = 'muted is-error'; }
      if (status) setStatus('settingsStatus', err.message, 'error');
      toast(err.message, 'error');
    }
  });

  document.getElementById('profileResetBtn')?.addEventListener('click', () => { form.reset(); loadProfile(); });

  // ---- Self-service password reset ----
  const reqForm = document.getElementById('resetRequestForm');
  const resetForm = document.getElementById('resetForm');
  const reqMsg = document.getElementById('resetRequestMsg');
  const resetMsg = document.getElementById('resetMsg');
  const resetCancel = document.getElementById('resetCancelBtn');

  if (reqForm) {
    reqForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(reqForm);
      try {
        const res = await api('/api/auth/password-reset-request', { method: 'POST', body: { email: String(fd.get('email') || '') } });
        if (reqMsg) { reqMsg.textContent = res.message || (isHi ? 'रिसेट लिंक भेज दिया गया है।' : 'Reset link issued.'); reqMsg.className = 'status is-ok'; }
        if (resetForm) {
          resetForm.hidden = false;
          const devTok = res.dev_reset_token || res.reset_token || '';
          const tokInput = resetForm.elements['token'];
          if (tokInput && devTok) tokInput.value = devTok;
        }
        toast(isHi ? 'रीसेट अनुरोध स्वीकार किया गया।' : 'Password reset requested.', 'ok');
      } catch (err) {
        if (reqMsg) { reqMsg.textContent = err.message; reqMsg.className = 'status is-error'; }
        toast(err.message, 'error');
      }
    });
  }

  if (resetForm) {
    resetForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(resetForm);
      try {
        const res = await api('/api/auth/password-reset', { method: 'POST', body: { token: String(fd.get('token') || ''), password: String(fd.get('password') || '') } });
        if (resetMsg) { resetMsg.textContent = res.message || (isHi ? 'पासवर्ड रिसेट हो गया है।' : 'Password reset.'); resetMsg.className = 'status is-ok'; }
        resetForm.reset();
        resetForm.hidden = true;
        toast(isHi ? 'पासवर्ड रिसेट हो गया।' : 'Password reset.', 'ok');
      } catch (err) {
        if (resetMsg) { resetMsg.textContent = err.message; resetMsg.className = 'status is-error'; }
        toast(err.message, 'error');
      }
    });
    resetCancel?.addEventListener('click', () => { resetForm.reset(); resetForm.hidden = true; if (resetMsg) resetMsg.textContent = ''; });
  }

  loadProfile();
  hydrateApkCards();
  if (typeof initSettingsExtensions === 'function') {
    initSettingsExtensions();
  }
}
