import type { UserRole } from '../../services/masterFirebase';
import { saveSelectedTrackId } from '../abhyasBrand';
import type { FirebaseCloudEventsDeps } from './types';

export function bindAuthAndRoleEvents(deps: FirebaseCloudEventsDeps): void {
  const {
    state,
    renderApp,
    handleGoogleMasterSignIn,
    handleGoogleMasterSignOut,
    openTopperLoungeModal,
    openMentorHubModal,
    openAdminDashboardModal,
    applyViewAsPerspective,
    bootstrapPublicAppConfigOnce,
    loadAdminUsersPageAt,
    loadAdminCrashReports,
    rehydrateViewAsRoleFromStorage,
    scheduleBackgroundContentPrefetch,
    getNativeBridge,
    openModal,
    openChapterQuiz,
    refreshMentorDistrictRoster,
  } = deps;

  // Google Sign-In buttons (Top bar, Nav drawer, Dashboard, Settings)
  ['btnTopBarGoogleSignIn', 'btnNavGoogleSignIn', 'btnDashGoogleSignIn', 'btnSettingsGoogleSignIn', 'btnAuthGateGoogle'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', () => {
      state.navDrawerOpen = false;
      void handleGoogleMasterSignIn();
    });
  });

  // Google Sign-Out buttons
  ['btnNavFirebaseSignOut', 'btnSettingsGoogleSignOut'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', () => {
      state.navDrawerOpen = false;
      void handleGoogleMasterSignOut();
    });
  });

  document.getElementById('btnNavOpenTopperLoungeFromCard')?.addEventListener('click', () => {
    state.navDrawerOpen = false;
    void openTopperLoungeModal('leaderboard');
  });

  // Topper Lounge openers
  ['btnTopBarOpenTopperLounge', 'btnNavOpenTopperLounge', 'btnDashOpenTopperLounge', 'btnSettingsOpenTopperLounge'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', () => {
      state.navDrawerOpen = false;
      state.settingsModalOpen = false;
      void openTopperLoungeModal('leaderboard');
    });
  });

  // Mentor Hub openers
  ['btnTopBarOpenMentor', 'btnNavOpenMentorHub', 'btnDashOpenMentorHub'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', () => {
      state.navDrawerOpen = false;
      void openMentorHubModal();
    });
  });

  // Pan-India Admin Dashboard openers (strictly role === 'admin')
  ['btnTopBarOpenAdmin', 'btnNavOpenAdminDashboard', 'btnDashOpenAdminDashboard', 'btnSettingsOpenAdminDash'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', () => {
      state.navDrawerOpen = false;
      state.settingsModalOpen = false;
      void openAdminDashboardModal();
    });
  });

  // Owner/Admin 1-Tap View As Role Switcher (shared by buttons + Admin header select)
  const applyViewAsRoleSelection = (role: UserRole) => {
    if (state.fb.profile?.role !== 'admin' && state.fb.profile?.role !== 'tester') return;
    if (role.startsWith('custom:')) {
      const customExists = (state.fb.customRoles || []).some(
        (r) => String(r.roleId || '') === role.slice('custom:'.length),
      );
      if (!customExists) return;
      state.fb.viewAsRole = role as unknown as UserRole;
      state.fb.adminModalOpen = false;
      state.tab = 'dashboard';
      try {
        localStorage.setItem(
          'abhyasos.viewAsPerspective.v1',
          JSON.stringify({ id: role, role, track: null, at: Date.now() }),
        );
        localStorage.removeItem('abhyasos.viewAsTrack.v1');
        localStorage.setItem('abhyasos_view_as_role_v1', role);
      } catch {
        // storage unavailable — perspective still applies for this session
      }
      renderApp();
      return;
    }
    if (!role || !['admin', 'mentor', 'topper', 'student', 'tester', 'tutor'].includes(role)) return;
    state.fb.viewAsRole = role === 'admin' ? null : role;
    if (role !== 'admin') {
      state.fb.adminModalOpen = false;
    }
    if (role !== 'student' && role !== 'topper') {
      state.tab = 'dashboard';
    }
    const perspectiveId =
      role === 'student'
        ? 'free-student'
        : role === 'topper'
          ? 'verified-student'
          : role;
    try {
      localStorage.setItem(
        'abhyasos.viewAsPerspective.v1',
        JSON.stringify({ id: perspectiveId, role: state.fb.viewAsRole, track: null, at: Date.now() }),
      );
      localStorage.removeItem('abhyasos.viewAsTrack.v1');
      localStorage.setItem('abhyasos_view_as_role_v1', perspectiveId);
    } catch {
      // storage unavailable — perspective still applies for this session
    }
    renderApp();
  };
  document.querySelectorAll<HTMLButtonElement>('[data-set-view-as-role]').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyViewAsRoleSelection(btn.dataset.setViewAsRole as UserRole);
    });
  });
  const selAdminViewAsRole = document.getElementById('selAdminViewAsRole') as HTMLSelectElement | null;
  selAdminViewAsRole?.addEventListener('change', () => {
    applyViewAsRoleSelection(selAdminViewAsRole.value as UserRole);
  });
  document.getElementById('btnExitViewAsRole')?.addEventListener('click', () => {
    if (state.fb.profile?.role !== 'admin' && state.fb.profile?.role !== 'tester') return;
    state.fb.viewAsRole = null;
    state.tab = 'dashboard';
    try {
      localStorage.removeItem('abhyasos.viewAsPerspective.v1');
      localStorage.removeItem('abhyasos.viewAsTrack.v1');
      localStorage.removeItem('abhyasos_view_as_role_v1');
    } catch {
      // storage unavailable
    }
    renderApp();
  });
  // View As switcher (owner/admin/tester only; simulation stays local).
  document.getElementById('btnViewAsPill')?.addEventListener('click', (ev) => {
    ev.stopPropagation();
    const menu = document.getElementById('viewAsPillMenu');
    const pillBtn = document.getElementById('btnViewAsPill');
    if (menu) {
      const opening = menu.hidden;
      menu.hidden = !opening;
      pillBtn?.setAttribute('aria-expanded', String(opening));
    }
  });
  document.querySelectorAll<HTMLButtonElement>('[data-set-view-as-perspective]').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyViewAsPerspective(btn.dataset.setViewAsPerspective || '');
    });
  });
  document.getElementById('btnCloseUninstallPopup')?.addEventListener('click', () => {
    state.uninstallReleasePopup = null;
    renderApp();
  });
  void bootstrapPublicAppConfigOnce();
  try {
    const demoRaw = localStorage.getItem('abhyasos.demoStudentProfile.v1');
    if (demoRaw) state.demoStudentProfile = JSON.parse(demoRaw);
    if (localStorage.getItem('abhyasos.demoStudentMode.v1') === '1' && state.demoStudentProfile) {
      state.demoStudentMode = true;
    }
  } catch {
    // ignore malformed demo storage
  }
  if (state.fb.profile?.role === 'admin') {
    void loadAdminUsersPageAt(0);
    void loadAdminCrashReports();
  }
  // Offline first-launch: seed role-gated UI from the cached profile until
  // Firebase Auth + Firestore sync completes (or confirms signed-out).
  if (!state.fb.profile) {
    void (async () => {
      try {
        const { getCachedMasterProfile } = await import('../../services/masterFirebase');
        const cachedProfile = getCachedMasterProfile();
        if (cachedProfile && !state.fb.profile) {
          state.fb.profile = cachedProfile;
          rehydrateViewAsRoleFromStorage();
          renderApp();
          scheduleBackgroundContentPrefetch(cachedProfile.uid);
        }
      } catch {
        // no cache (first-ever launch) — guest UI until auth resolves
      }
    })();
  }

  // Dashboard Pure Science & Entrance Track Selector
  document.getElementById('btnToggleTrackPicker')?.addEventListener('click', () => {
    state.trackPickerExpanded = !state.trackPickerExpanded;
    renderApp();
  });
  // OEM store update routing (visible only when admin published that store).
  document.querySelectorAll<HTMLButtonElement>('[data-oem-store-update]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pkg = btn.dataset.oemPkg || '';
      const url = btn.dataset.oemUrl || '';
      const bridge = getNativeBridge();
      try {
        if (bridge?.openOemStoreUpdate) bridge.openOemStoreUpdate(pkg, url);
        else if (url) window.open(url, '_blank');
      } catch {
        if (url) window.open(url, '_blank');
      }
    });
  });
  const readOemRouterForm = () => {
    const stores: Record<string, { published: boolean; url: string; packageName: string }> = {};
    document.querySelectorAll<HTMLInputElement>('[data-oem-published]').forEach((el) => {
      const key = el.dataset.oemPublished || '';
      const urlEl = document.querySelector<HTMLInputElement>(`[data-oem-url="${key}"]`);
      const pkgEl = document.querySelector<HTMLInputElement>(`[data-oem-pkg="${key}"]`);
      stores[key] = {
        published: el.checked,
        url: urlEl?.value.trim() || '',
        packageName: pkgEl?.value.trim() || '',
      };
    });
    return {
      globalOemRouterEnabled:
        (document.getElementById('chkOemRouterEnabled') as HTMLInputElement | null)?.checked ??
        false,
      stores,
    };
  };
  const refreshOemStatusPills = () => {
    const cfg = readOemRouterForm();
    document.querySelectorAll<HTMLElement>('[data-oem-status]').forEach((pill) => {
      const key = pill.dataset.oemStatus || '';
      const live = cfg.globalOemRouterEnabled && cfg.stores[key]?.published;
      pill.textContent = live ? '🟢 Live via OTA' : '🔒 Hidden (Draft)';
    });
  };
  document.querySelectorAll<HTMLInputElement>('[data-oem-published]').forEach((el) => {
    el.addEventListener('change', () => refreshOemStatusPills());
  });
  document.getElementById('chkOemRouterEnabled')?.addEventListener('change', () => {
    refreshOemStatusPills();
  });
  document.getElementById('btnPublishOemRouter')?.addEventListener('click', async () => {
    const st = document.getElementById('oemRouterStatus');
    try {
      const svc = await import('../../services/updateRouterService');
      await svc.saveUpdateRouterConfig(state.fb.profile, readOemRouterForm());
      refreshOemStatusPills();
      if (st) {
        st.textContent =
          '✓ Published: Firestore app_config/update_router saved. Student devices par realtime reveal hoga; OTA manifest mirror ke liye update_router.json commit karke sync chalao.';
      }
    } catch {
      if (st) st.textContent = 'Publish failed — admin sign-in/network check karo.';
    }
  });
  document.getElementById('btnDownloadOemRouterJson')?.addEventListener('click', async () => {
    const st = document.getElementById('oemRouterStatus');
    try {
      const qb = await import('../../services/questionBankService');
      qb.downloadTextFile(
        'update_router.json',
        JSON.stringify(readOemRouterForm(), null, 2),
        'application/json',
      );
      if (st) {
        st.textContent =
          '✓ update_router.json download — repo root par commit karke sync:android chalao, OTA manifest mirror ho jayega.';
      }
    } catch {
      if (st) st.textContent = 'Download failed.';
    }
  });
  const oemMasterEl = document.getElementById('chkOemRouterEnabled') as HTMLInputElement | null;
  if (oemMasterEl && !oemMasterEl.dataset.loaded) {
    oemMasterEl.dataset.loaded = '1';
    void (async () => {
      try {
        const svc = await import('../../services/updateRouterService');
        const cfg = await svc.loadUpdateRouterConfig();
        oemMasterEl.checked = cfg.globalOemRouterEnabled;
        for (const [key, store] of Object.entries(cfg.stores)) {
          const pub = document.querySelector<HTMLInputElement>(`[data-oem-published="${key}"]`);
          if (pub) pub.checked = store.published;
          const urlEl = document.querySelector<HTMLInputElement>(`[data-oem-url="${key}"]`);
          if (urlEl) urlEl.value = store.url;
          const pkgEl = document.querySelector<HTMLInputElement>(`[data-oem-pkg="${key}"]`);
          if (pkgEl) pkgEl.value = store.packageName;
        }
        refreshOemStatusPills();
      } catch {
        // leave router hidden — defaults remain unpublished
      }
    })();
  }
  // Role front-page dashboards: demo builder, admin tabs, tutor/mentor/tester tools.
  document.getElementById('btnToggleDemoBuilder')?.addEventListener('click', () => {
    state.demoBuilderOpen = !state.demoBuilderOpen;
    renderApp();
  });
  document.getElementById('btnCreateDemoStudent')?.addEventListener('click', () => {
    const name =
      (document.getElementById('inpDemoName') as HTMLInputElement | null)?.value.trim() ||
      'Demo Student';
    const classLevel =
      (document.getElementById('selDemoClass') as HTMLSelectElement | null)?.value || '10';
    const trackId =
      (document.getElementById('selDemoTrack') as HTMLSelectElement | null)?.value ||
      state.activeTrackId;
    const demo = { name, classLevel, trackId };
    state.demoStudentProfile = demo;
    state.demoStudentMode = true;
    state.demoBuilderOpen = false;
    try {
      localStorage.setItem('abhyasos.demoStudentProfile.v1', JSON.stringify(demo));
      localStorage.setItem('abhyasos.demoStudentMode.v1', '1');
    } catch {
      // storage unavailable — demo still applies this session
    }
    state.activeTrackId = saveSelectedTrackId(trackId);
    state.tab = 'dashboard';
    renderApp();
  });
  document.getElementById('btnExitDemoStudent')?.addEventListener('click', () => {
    state.demoStudentMode = false;
    try {
      localStorage.removeItem('abhyasos.demoStudentMode.v1');
    } catch {
      // ignore
    }
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-role-admin-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.roleAdminTab;
      if (tab) state.fb.adminTab = tab as typeof state.fb.adminTab;
      void openAdminDashboardModal();
    });
  });
  document.getElementById('btnRoleOpenSettings')?.addEventListener('click', () => {
    openModal('account');
  });
  document.querySelectorAll<HTMLButtonElement>('[data-subject-quiz]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const subjectId = btn.dataset.subjectQuiz || 'physics';
      state.qrSubjectId = subjectId;
      void openChapterQuiz(subjectId, 1, true).catch(() => undefined);
    });
  });
  document.getElementById('btnLoadMentorBatch')?.addEventListener('click', () => {
    void refreshMentorDistrictRoster();
  });
  document.getElementById('btnMentorBroadcastSend')?.addEventListener('click', () => {
    const st = document.getElementById('mentorBroadcastStatus');
    const message =
      (document.getElementById('txtMentorBroadcast') as HTMLTextAreaElement | null)?.value.trim() ||
      '';
    if (!message) {
      if (st) st.textContent = 'Pehle message likho.';
      return;
    }
    try {
      localStorage.setItem(
        'abhyasos.mentorBroadcastDraft.v1',
        JSON.stringify({ message, at: new Date().toISOString() }),
      );
    } catch {
      // storage unavailable
    }
    if (st) st.textContent = '✓ Broadcast draft saved (device-local).';
  });
  document.getElementById('btnSimulateCrash')?.addEventListener('click', () => {
    const st = document.getElementById('simulateCrashStatus');
    try {
      const raw = localStorage.getItem('abhyasos.simulatedCrashes.v1');
      const list = raw ? (JSON.parse(raw) as unknown[]) : [];
      const entries = Array.isArray(list) ? list : [];
      entries.push({ at: new Date().toISOString(), source: 'tester-dashboard-simulator' });
      localStorage.setItem('abhyasos.simulatedCrashes.v1', JSON.stringify(entries.slice(-20)));
      if (st) st.textContent = `✓ Simulated test crash recorded locally (${entries.length}).`;
    } catch {
      if (st) st.textContent = 'Simulation failed — storage unavailable.';
    }
  });
}
