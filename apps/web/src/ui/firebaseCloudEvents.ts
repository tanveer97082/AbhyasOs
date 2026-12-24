import type { AppState, TopBarSheetId } from '../main';
import type { NativeAndroidBridge } from '../services/nativeBridge';
import type { AdminQuestionType } from '../services/adminQuestionSyncService';
import type { AppFeatureId, FeatureControlsConfig } from '../services/featureControlService';
import type { StorageMode, UserRole } from '../services/masterFirebase';
import type { StudentVaultSnapshot, VaultPushPayload } from '../services/studentVaultService';
import type { McqItem, SubjectFull } from '@shared/types/appTypes';
import type { AttemptRecord, ExamDateKey, ExamPackBindCallbacks, JeeOfficialFeed, QuestionReportStatus, TeamTransport } from '@shared/utils/examPackUiShared';
import type { FeatureGrantMap } from '@shared/utils/featureEntitlementsShared';
import {
  clearEdgeContentCache,
  getContentCdnConfigSync,
  loadContentCdnConfig,
  publishContentToCloudflare,
  saveContentCdnConfig,
  testCloudflareCdnHealth,
} from '@content-client/cloudflareContentService';
import { saveLeaderboardConfig } from '../services/leaderboardConfigService';
import {
  APP_FEATURES_CATALOG,
  DEFAULT_FEATURE_CONTROLS,
  writeCachedFeatureControls,
} from '../services/featureControlService';
import {
  addQuestionReport,
  deleteExamRoom,
  deleteQuestionReport,
  formatFirestoreErrorForUser,
  saveDiagnosticConsentToMaster,
  updateQuestionReportStatus,
} from '../services/masterFirebase';
import {
  exportVaultBackupJson,
  parseVaultBackupJson,
  pushVaultProgressNow,
  syncVaultDiagnosticConsent,
} from '../services/studentVaultService';
import { getMyLocalTopperNotes, fetchStrategyNotesFromTopper, publishTopperStrategyNote } from '../services/topperService';
import { esc } from '@shared/utils/mathSanitizer';
import { THEME_PRESETS } from '@shared/utils/themeRegistry';
import { getTrackMetaById, saveSelectedTrackId } from './abhyasBrand';
import * as vaultAndAuthSyncMod from '../services/vaultAndAuthSync';
import type { NoticesPageDeps } from './noticesPage';

export interface FirebaseCloudEventsDeps {
  state: AppState;
  ui: (en: string, hi: string) => string;
  renderApp: () => void;
  handleGoogleMasterSignIn: () => Promise<void>;
  handleGoogleMasterSignOut: () => Promise<void>;
  openTopperLoungeModal: (tab?: 'leaderboard' | 'hard_mock' | 'notes') => Promise<void>;
  openMentorHubModal: () => Promise<void>;
  openAdminDashboardModal: () => Promise<void>;
  applyViewAsPerspective: (perspectiveId: string) => void;
  bootstrapPublicAppConfigOnce: () => Promise<void>;
  loadAdminUsersPageAt: (pageIndex: number) => Promise<void>;
  loadAdminCrashReports: () => Promise<void>;
  rehydrateViewAsRoleFromStorage: () => void;
  scheduleBackgroundContentPrefetch: (uid: string) => void;
  getNativeBridge: () => NativeAndroidBridge | undefined;
  openModal: (modalId: TopBarSheetId) => void;
  openChapterQuiz: (subjectId: string, chapterId: number, asModal: boolean) => Promise<void>;
  refreshMentorDistrictRoster: () => Promise<void>;
  triggerCompletionPop: (label: string) => void;
  ensureSubjectLoaded: (subjectId: string) => Promise<SubjectFull>;
  recordQuickRevMistake: (subjectId: string, chapterId: number, m: McqItem) => void;
  mainTeamTransport: TeamTransport;
  requestExamPackDocBind: (callbacks: ExamPackBindCallbacks) => void;
  ensureExamPackUiLoaded: () => Promise<typeof import('@shared/utils/examPackUiShared')>;
  getExamPackUiModule: () => typeof import('@shared/utils/examPackUiShared') | null;
  getJeeOfficialFeedCache: () => JeeOfficialFeed | null;
  setJeeOfficialFeedCache: (feed: JeeOfficialFeed | null) => void;
  getNeetOfficialFeedCache: () => JeeOfficialFeed | null;
  setNeetOfficialFeedCache: (feed: JeeOfficialFeed | null) => void;
  fetchOfficialFeedJson: (kind: 'JEE' | 'NEET') => Promise<JeeOfficialFeed>;
  loadAttempts: () => AttemptRecord[];
  loadExamDates: () => Record<ExamDateKey, string>;
  getNoticesPageModule: () => typeof import('./noticesPage') | null;
  noticesPageDeps: () => NoticesPageDeps;
  loadFeedNoticesSeen: () => Set<string>;
  saveFeedNoticesSeen: (seen: Set<string>) => void;
  saveSeenNoticeIds: (ids: string[]) => void;
  loadAdminTeamRooms: () => Promise<void>;
  loadOfficialNotices: (force?: boolean) => Promise<void>;
  refreshTopperLeaderboard: () => Promise<void>;
  launchCommunityTestEvent: (opts: {
    eventId?: string;
    title: string;
    subjectId: string;
    chaptersCsv?: string;
    pattern?: string;
    questionCount?: number;
    durationMinutes: number;
    isLiveMega: boolean;
  }) => Promise<void>;
  closeVaultInspectorCleanly: () => Promise<void>;
  loadAdminDeletionRequests: () => Promise<void>;
  loadAdminAuditLogs: () => Promise<void>;
  buildCurrentVaultPushPayload: () => (Omit<VaultPushPayload, 'testsCompleted'> & { storageMode: StorageMode }) | null;
  enforceAllowedThemeIfNeeded: () => void;
  absorbRemoteVaultSnapshotIntoAppState: (snap: StudentVaultSnapshot) => void;
  queueFirebaseVaultSync: () => void;
}

export function bindFirebaseCloudEvents(deps: FirebaseCloudEventsDeps): void {
  const {
    state,
    ui,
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
    triggerCompletionPop,
    ensureSubjectLoaded,
    recordQuickRevMistake,
    mainTeamTransport,
    requestExamPackDocBind,
    ensureExamPackUiLoaded,
    getExamPackUiModule,
    getJeeOfficialFeedCache,
    setJeeOfficialFeedCache,
    getNeetOfficialFeedCache,
    setNeetOfficialFeedCache,
    fetchOfficialFeedJson,
    loadAttempts,
    loadExamDates,
    getNoticesPageModule,
    noticesPageDeps,
    loadFeedNoticesSeen,
    saveFeedNoticesSeen,
    saveSeenNoticeIds,
    loadAdminTeamRooms,
    loadOfficialNotices,
    refreshTopperLeaderboard,
    launchCommunityTestEvent,
    closeVaultInspectorCleanly,
    loadAdminDeletionRequests,
    loadAdminAuditLogs,
    buildCurrentVaultPushPayload,
    enforceAllowedThemeIfNeeded,
    absorbRemoteVaultSnapshotIntoAppState,
    queueFirebaseVaultSync,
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
        (r) => String(r.roleId || '') === role.slice('custom:'.length)
      );
      if (!customExists) return;
      state.fb.viewAsRole = role as unknown as UserRole;
      state.fb.adminModalOpen = false;
      state.tab = 'dashboard';
      try {
        localStorage.setItem(
          'abhyasos.viewAsPerspective.v1',
          JSON.stringify({ id: role, role, track: null, at: Date.now() })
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
        JSON.stringify({ id: perspectiveId, role: state.fb.viewAsRole, track: null, at: Date.now() })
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
        const { getCachedMasterProfile } = await import('../services/masterFirebase');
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
      const svc = await import('../services/updateRouterService');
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
      const qb = await import('../services/questionBankService');
      qb.downloadTextFile(
        'update_router.json',
        JSON.stringify(readOemRouterForm(), null, 2),
        'application/json'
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
        const svc = await import('../services/updateRouterService');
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
        JSON.stringify({ message, at: new Date().toISOString() })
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
  document.querySelectorAll<HTMLButtonElement>('[data-select-abhyas-track]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tid = btn.dataset.selectAbhyasTrack || '';
      if (!tid) return;
      state.activeTrackId = saveSelectedTrackId(tid);
      state.onboardingDraft.targetTrackId = state.activeTrackId;
      const meta = getTrackMetaById(state.activeTrackId);
      state.trackPickerExpanded = false;
      triggerCompletionPop(`${meta.badge} ${meta.name}`);
      renderApp();
    });
  });
  const examPackDocBindCallbacks: ExamPackBindCallbacks = {
    onTrackChange: (tid) => {
      state.activeTrackId = saveSelectedTrackId(tid);
      state.onboardingDraft.targetTrackId = state.activeTrackId;
      renderApp();
    },
    onOpenTab: (tab) => {
      state.tab = tab === 'tests' ? 'tests' : tab === 'revision' ? 'revision' : 'notes';
      renderApp();
      window.scrollTo({ top: 0 });
    },
    onOpenNotes: (subjectId, chapterId) => {
      void (async () => {
        state.tab = 'notes';
        state.notesTopMode = 'notes';
        state.activeSubjectId = subjectId;
        state.qrSubjectId = subjectId;
        state.activeScope = 'single';
        state.activeChapterId = chapterId;
        state.activeSelectedChapterIds = new Set([chapterId]);
        try {
          const loaded = await ensureSubjectLoaded(subjectId);
          const foundCh = loaded.chapters.find((c) => c.id === chapterId);
          if (foundCh) state.activeUnitId = foundCh.unitId;
        } catch {
          // notes view will load on render
        }
        state.notesViewMode = 'reader';
        renderApp();
        document.getElementById('mainViewport')?.scrollTo(0, 0);
      })();
    },
    onOpenRevision: (subjectId) => {
      state.qrSubjectId = subjectId;
      state.activeSubjectId = subjectId;
      state.tab = 'revision';
      renderApp();
      window.scrollTo({ top: 0 });
    },
    onQuestionMistakes: (items) => {
      for (const it of items) {
        recordQuickRevMistake(it.subjectId, it.chapterId, it as never);
      }
    },
    onDataChanged: () => {
      renderApp();
    },
    teamTransport: mainTeamTransport,
    onSubmitReport: (report) => {
      void addQuestionReport(report);
    },
  };
  // bindExamPackEvents needs the lazily imported module; bind once it loads.
  requestExamPackDocBind(examPackDocBindCallbacks);
  document.querySelectorAll<HTMLElement>('[data-official-feed-card]').forEach((el) => {
    if (el.dataset.jeeFeedLoaded) return;
    el.dataset.jeeFeedLoaded = '1';
    const kind = el.dataset.kind === 'NEET' ? 'NEET' : 'JEE';
    void (async () => {
      try {
        // The exam-pack chunk must be here before the card can render; wait
        // for the lazy load (the feed fetch result is cached).
        const examPackUi = await ensureExamPackUiLoaded();
        let feed = kind === 'NEET' ? getNeetOfficialFeedCache() : getJeeOfficialFeedCache();
        if (!feed) {
          feed = await fetchOfficialFeedJson(kind);
          if (kind === 'NEET') setNeetOfficialFeedCache(feed);
          else setJeeOfficialFeedCache(feed);
        }
        el.outerHTML = examPackUi.renderJeeOfficialCardHtml(feed, state.settings.studyMedium === 'en', kind, { attempts: loadAttempts(), completedKeys: Object.keys(state.completedChapters), examDates: loadExamDates() });
        const newCard = document.querySelector<HTMLElement>('[data-official-feed-card]');
        if (newCard) {
          examPackUi.bindExamPackEvents(newCard, {
            onOpenTab: (tab) => {
              state.tab = tab === 'tests' ? 'tests' : tab === 'revision' ? 'revision' : 'notes';
              renderApp();
              window.scrollTo({ top: 0 });
            },
            onOpenNotes: (subjectId, chapterId) => {
              void (async () => {
                state.tab = 'notes';
                state.notesTopMode = 'notes';
                state.activeSubjectId = subjectId;
                state.qrSubjectId = subjectId;
                state.activeScope = 'single';
                state.activeChapterId = chapterId;
                state.activeSelectedChapterIds = new Set([chapterId]);
                try {
                  const loaded = await ensureSubjectLoaded(subjectId);
                  const foundCh = loaded.chapters.find((c) => c.id === chapterId);
                  if (foundCh) state.activeUnitId = foundCh.unitId;
                } catch {
                  // notes view will load on render
                }
                state.notesViewMode = 'reader';
                renderApp();
                document.getElementById('mainViewport')?.scrollTo(0, 0);
              })();
            },
            onOpenRevision: (subjectId) => {
              state.qrSubjectId = subjectId;
              state.activeSubjectId = subjectId;
              state.tab = 'revision';
              renderApp();
              window.scrollTo({ top: 0 });
            },
            onQuestionMistakes: (items) => {
              for (const it of items) {
                recordQuickRevMistake(it.subjectId, it.chapterId, it as never);
              }
            },
            onDataChanged: () => {
              renderApp();
            },
            teamTransport: mainTeamTransport,
            onSubmitReport: (report) => {
              void addQuestionReport(report);
            },
          });
        }
      } catch {
        // Keep the shell card with official source links.
      }
    })();
  });

  // Notices page: auto-fetch feeds on open + manual Refresh (both work; no admin needed)
  document.querySelectorAll<HTMLElement>('[data-notices-page-list]').forEach((listEl) => {
    if (listEl.dataset.noticesLoaded) return;
    listEl.dataset.noticesLoaded = '1';
    void (async () => {
      try {
        const [jeeRes, neetRes] = await Promise.allSettled([fetchOfficialFeedJson('JEE'), fetchOfficialFeedJson('NEET')]);
        if (jeeRes.status === 'fulfilled') setJeeOfficialFeedCache(jeeRes.value);
        if (neetRes.status === 'fulfilled') setNeetOfficialFeedCache(neetRes.value);
      } catch {
        // keep whatever is cached/bundled
      }
      listEl.innerHTML = getNoticesPageModule()?.renderNoticesPageListHtml(noticesPageDeps()) ?? '';
      {
        const seen = loadFeedNoticesSeen();
        for (const feed of [getJeeOfficialFeedCache(), getNeetOfficialFeedCache()]) {
          for (const n of feed?.notifications || []) seen.add(n.url);
        }
        saveFeedNoticesSeen(seen);
      }
      listEl.querySelectorAll<HTMLElement>('[data-notice-read]').forEach((card) => {
        card.addEventListener('click', () => {
          const id = card.dataset.noticeRead;
          if (id && !state.noticesSeenIds.includes(id)) {
            state.noticesSeenIds = [...state.noticesSeenIds, id];
            saveSeenNoticeIds(state.noticesSeenIds);
            card.classList.remove('unread');
            card.querySelector('[data-notice-new]')?.remove();
          }
        });
      });
    })();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-notices-page-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const f = btn.dataset.noticesPageFilter;
      if (f === 'all' || f === 'board' || f === 'jee' || f === 'neet') {
        state.noticesPageFilter = f;
        renderApp();
      }
    });
  });
  document.getElementById('btnAdminRefreshRooms')?.addEventListener('click', () => {
    void loadAdminTeamRooms();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-room-delete]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const code = btn.dataset.adminRoomDelete || '';
      if (!code) return;
      const ok = await deleteExamRoom(code).catch(() => false);
      state.fb.adminToast = ok
        ? ui(`Team room ${code} deleted.`, `टीम रूम ${code} हटा दिया गया।`)
        : ui('Could not delete room (already gone?).', 'रूम नहीं हट सका।');
      await loadAdminTeamRooms();
    });
  });
  document.getElementById('btnRefreshNoticesPage')?.addEventListener('click', () => {
    setJeeOfficialFeedCache(null);
    setNeetOfficialFeedCache(null);
    void loadOfficialNotices(true);
    renderApp();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-report-cbt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = state.activeTest;
      if (!t) return;
      const idx = Number(btn.dataset.reportCbt || 0);
      const m = t.mcqs[idx];
      if (!m) return;
      const openReport = (examPackUi: typeof import('@shared/utils/examPackUiShared')) => {
        examPackUi.openQuestionReportModal(document, {
          subjectId: t.subjectId,
          subject: t.subjectHindi || t.subjectId,
          chapterId: m.chapterId || 1,
          chapter: m.chapterTitle || '',
          qtype: 'mcq',
          questionText: state.settings.studyMedium === 'en' ? m.questionEn || m.question : m.question,
        });
      };
      const loadedMod = getExamPackUiModule();
      if (loadedMod) {
        openReport(loadedMod);
      } else {
        // ensureExamPackUiLoaded() re-renders once the chunk arrives (so the
        // modal markup exists), then this trailing open runs.
        void ensureExamPackUiLoaded().then(openReport).catch(() => undefined);
      }
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-dual-rev-subject]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sid = btn.dataset.dualRevSubject || '';
      if (!sid) return;
      void (async () => {
        state.qrSubjectId = sid;
        state.activeSubjectId = sid;
        state.qrSelectedChapters.clear();
        state.qrSelectedTopic = '';
        try {
          const loaded = await ensureSubjectLoaded(sid);
          state.qrChapterId = loaded.chapters[0]?.id || 1;
        } catch {
          state.qrChapterId = 1;
        }
        state.qrCardIdx = 0;
        renderApp();
      })();
    });
  });

  // Topper Lounge controls
  document.getElementById('btnCloseTopperLounge')?.addEventListener('click', () => {
    state.fb.topperModalOpen = false;
    renderApp();
  });
  document.getElementById('topperLoungeBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      state.fb.topperModalOpen = false;
      renderApp();
    }
  });
  document.querySelectorAll<HTMLButtonElement>('[data-topper-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.topperTab as 'leaderboard' | 'hard_mock' | 'notes';
      if (tab) {
        state.fb.topperTab = tab;
        renderApp();
      }
    });
  });
  document.getElementById('btnRefreshTopperLb')?.addEventListener('click', () => {
    void refreshTopperLeaderboard();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-read-topper-notes]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const uid = btn.dataset.readTopperNotes || '';
      const target = state.fb.topperLeaderboard.find((x) => x.uid === uid);
      if (!target) return;
      state.fb.topperTab = 'notes';
      state.fb.selectedTopperAuthor = target;
      state.fb.topperNotesLoading = true;
      renderApp();
      try {
        state.fb.topperNotes = await fetchStrategyNotesFromTopper(target);
      } finally {
        state.fb.topperNotesLoading = false;
        renderApp();
      }
    });
  });
  document.getElementById('btnClearTopperAuthor')?.addEventListener('click', () => {
    state.fb.selectedTopperAuthor = null;
    state.fb.topperNotes = getMyLocalTopperNotes();
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-launch-hard-mock]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const subId = btn.dataset.launchHardMock || 'biology';
      state.fb.topperModalOpen = false;
      void launchCommunityTestEvent({
        eventId: `topper_hard_${subId}_${Date.now()}`,
        title: `🏅 Topper Hard-Mode Mock (${subId.toUpperCase()})`,
        subjectId: subId,
        questionCount: 35,
        durationMinutes: 30,
        isLiveMega: false,
      });
    });
  });
  const selSub = document.getElementById('selTopperNoteSubject') as HTMLSelectElement | null;
  selSub?.addEventListener('change', () => {
    state.fb.noteSubjectDraft = selSub.value;
  });
  const inpTitle = document.getElementById('inpTopperNoteTitle') as HTMLInputElement | null;
  inpTitle?.addEventListener('input', () => {
    state.fb.noteTitleDraft = inpTitle.value;
  });
  const txtBody = document.getElementById('txtTopperNoteBody') as HTMLTextAreaElement | null;
  txtBody?.addEventListener('input', () => {
    state.fb.noteBodyDraft = txtBody.value;
  });
  const inpTags = document.getElementById('inpTopperNoteTags') as HTMLInputElement | null;
  inpTags?.addEventListener('input', () => {
    state.fb.noteTagsDraft = inpTags.value;
  });
  document.getElementById('btnPublishTopperNote')?.addEventListener('click', async () => {
    if (!state.fb.profile || state.fb.notePublishing) return;
    state.fb.notePublishing = true;
    state.fb.noteStatusToast = '';
    renderApp();
    try {
      const note = await publishTopperStrategyNote({
        profile: state.fb.profile,
        subjectId: state.fb.noteSubjectDraft,
        title: state.fb.noteTitleDraft,
        body: state.fb.noteBodyDraft,
        tags: state.fb.noteTagsDraft.split(','),
      });
      state.fb.noteTitleDraft = '';
      state.fb.noteBodyDraft = '';
      state.fb.noteTagsDraft = '';
      state.fb.selectedTopperAuthor = null;
      state.fb.topperNotes = getMyLocalTopperNotes();
      state.fb.noteStatusToast =
        note.source === 'personal_firebase'
          ? ui('Published directly to your Personal Firebase public_notes!', 'आपके पर्सनल Firebase public_notes पर प्रकाशित हुआ!')
          : ui('Published to local Topper Notes (connect Personal Firebase for pan-India public sharing).', 'लोकल टॉपर नोट्स में सहेजा गया।');
    } catch (err) {
      state.fb.noteStatusToast = err instanceof Error ? err.message : String(err);
    } finally {
      state.fb.notePublishing = false;
      renderApp();
    }
  });

  // Mentor Hub controls
  document.getElementById('btnCloseMentorHub')?.addEventListener('click', () => {
    state.fb.mentorModalOpen = false;
    renderApp();
  });
  document.getElementById('mentorHubBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      state.fb.mentorModalOpen = false;
      renderApp();
    }
  });
  const selMentorDist = document.getElementById('selMentorDistrict') as HTMLSelectElement | null;
  selMentorDist?.addEventListener('change', () => {
    state.fb.mentorDistrictFilter = selMentorDist.value;
    void refreshMentorDistrictRoster();
  });
  document.getElementById('btnRefreshMentorRoster')?.addEventListener('click', () => {
    void refreshMentorDistrictRoster();
  });

  // Pan-India Admin Dashboard & Live Student Vault Inspector controls
  const closeAdminAll = async () => {
    await closeVaultInspectorCleanly();
    state.fb.adminModalOpen = false;
    renderApp();
  };
  document.getElementById('btnCloseAdminDashboard')?.addEventListener('click', () => {
    void closeAdminAll();
  });
  document.getElementById('adminDashBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      void closeAdminAll();
    }
  });
  const inpAdminEmail = document.getElementById('inpAdminEmailSearch') as HTMLInputElement | null;
  inpAdminEmail?.addEventListener('input', () => {
    state.fb.adminEmailFilter = inpAdminEmail.value;
  });
  const selAdminDist = document.getElementById('selAdminDistrict') as HTMLSelectElement | null;
  selAdminDist?.addEventListener('change', () => {
    state.fb.adminDistrictFilter = selAdminDist.value;
  });
  const selAdminRole = document.getElementById('selAdminRole') as HTMLSelectElement | null;
  selAdminRole?.addEventListener('change', () => {
    state.fb.adminRoleFilter = selAdminRole.value as UserRole | 'all';
  });
  document.getElementById('btnAdminApplyFilters')?.addEventListener('click', () => {
    state.fb.adminCursorStack = [null];
    void loadAdminUsersPageAt(0);
  });
  document.getElementById('btnAdminRetryUsers')?.addEventListener('click', () => {
    void loadAdminUsersPageAt(state.fb.adminPageIndex || 0);
  });
  document.getElementById('btnGenUninstallApproval')?.addEventListener('click', async () => {
    const out = document.getElementById('adminApprovalOut');
    const uid =
      (document.getElementById('inpAdminApprovalUid') as HTMLInputElement | null)?.value.trim() ||
      '';
    if (!out) return;
    if (!uid) {
      out.textContent = 'Student UID daalo pehle.';
      return;
    }
    const { deriveUninstallApprovalCode } = await import('../services/uninstallProtectionService');
    const code = await deriveUninstallApprovalCode(uid);
    out.textContent = `🔑 Approval code for ${uid}: ${code} (aaj valid)`;
  });
  // --- Firebase Studio: rules editor/deploy, DB explorer, health monitor ---
  const studioLog = (line: string) => {
    const el = document.getElementById('firebaseDeployLog') as HTMLPreElement | null;
    if (el) el.textContent = `${el.textContent || ''}${new Date().toLocaleTimeString()}  ${line}\n`;
  };
  const applyRulesTemplate = async () => {
    const key =
      (document.getElementById('selRulesTemplate') as HTMLSelectElement | null)?.value || 'strict';
    const svc = await import('../services/firebaseStudioService');
    const tpl = svc.RULES_TEMPLATES[key];
    const ta = document.getElementById('txtFirestoreRules') as HTMLTextAreaElement | null;
    if (tpl && ta) ta.value = tpl;
  };
  document.getElementById('selRulesTemplate')?.addEventListener('change', () => {
    void applyRulesTemplate();
  });
  document.getElementById('btnApplyRulesTemplate')?.addEventListener('click', () => {
    void applyRulesTemplate();
  });
  document.getElementById('btnSaveDeployRules')?.addEventListener('click', async () => {
    const st = document.getElementById('firebaseDeployStatus');
    const ta = document.getElementById('txtFirestoreRules') as HTMLTextAreaElement | null;
    const text = ta?.value || '';
    if (!text.trim()) {
      if (st) st.textContent = 'Rules text khaali hai.';
      return;
    }
    const svc = await import('../services/firebaseStudioService');
    const hash = svc.simpleTextHash(text);
    const cmd = `npx firebase deploy --only firestore:rules --project ${svc.FIREBASE_PROJECT_ID || '<project-id>'}`;
    studioLog(`$ save rules draft (hash ${hash}, ${text.length} chars)`);
    studioLog('$ npm run deploy:rules   # firebase deploy --only firestore:rules');
    try {
      await svc.updateFirebaseDeployStatus(state.fb.profile, {
        status: 'deploy_requested',
        rulesHash: hash,
        rulesText: text,
        command: cmd,
      });
      studioLog('✓ Draft saved to Firestore system_config/firebase_status (status=deploy_requested)');
      studioLog(`$ ${cmd}`);
      studioLog('ℹ Terminal se deploy karo (repo root par) — WebView se direct CLI deploy possible nahi hai, isliye command copy karo.');
      if (st) st.textContent = `✓ Draft saved (hash ${hash}). Terminal command console me ready hai.`;
    } catch {
      studioLog('✖ Firestore status update failed — admin sign-in/network check karo.');
      if (st) st.textContent = 'Save failed — admin sign-in/network check karo.';
    }
  });
  document.getElementById('btnCopyDeployCommand')?.addEventListener('click', async () => {
    const st = document.getElementById('firebaseDeployStatus');
    const svc = await import('../services/firebaseStudioService');
    const cmd = `npm run deploy:rules  # or: npx firebase deploy --only firestore:rules --project ${svc.FIREBASE_PROJECT_ID}`;
    try {
      await navigator.clipboard.writeText(cmd);
      studioLog(`$ copy: ${cmd}`);
      if (st) st.textContent = '✓ Deploy command copied.';
    } catch {
      studioLog(`$ ${cmd}`);
      if (st) st.textContent = 'Clipboard unavailable — command console me dikh raha hai.';
    }
  });
  let studioDocsCache: Array<{ id: string; data: Record<string, unknown> }> = [];
  const renderStudioDocs = (filter: string) => {
    const listEl = document.getElementById('studioDocsList');
    if (!listEl) return;
    const q = filter.trim().toLowerCase();
    const rows = studioDocsCache.filter(
      (r) =>
        !q ||
        r.id.toLowerCase().includes(q) ||
        JSON.stringify(r.data).toLowerCase().includes(q)
    );
    listEl.innerHTML = rows.length
      ? rows
          .map(
            (r) =>
              `<div class="focus-shield-paused-row"><span><strong>${esc(r.id)}</strong> <span class="fb-cell-sub">${esc(JSON.stringify(r.data).slice(0, 140))}</span></span><span style="display:flex;gap:6px;"><button type="button" class="btn btn-sm" data-studio-edit="${esc(r.id)}">✏️ Edit</button><button type="button" class="btn btn-sm settings-danger-btn" data-studio-delete="${esc(r.id)}">🗑️</button></span></div>`
          )
          .join('')
      : `<div class="fb-cell-sub">Koi document nahi mila.</div>`;
  };
  const studioStatusEl = () => document.getElementById('studioStatus');
  const loadStudioDocs = async () => {
    const st = studioStatusEl();
    const coll =
      (document.getElementById('selStudioCollection') as HTMLSelectElement | null)?.value ||
      'users';
    try {
      const svc = await import('../services/firebaseStudioService');
      studioDocsCache = await svc.listStudioDocuments(coll, 25);
      renderStudioDocs(
        (document.getElementById('inpStudioSearch') as HTMLInputElement | null)?.value || ''
      );
      if (st) st.textContent = `✓ ${coll}: ${studioDocsCache.length} document(s) loaded.`;
    } catch {
      if (st) st.textContent = 'Load failed — permissions/network check karo.';
    }
  };
  document.getElementById('btnStudioList')?.addEventListener('click', () => {
    void loadStudioDocs();
  });
  document.getElementById('btnStudioSync')?.addEventListener('click', () => {
    void loadStudioDocs();
  });
  document.getElementById('inpStudioSearch')?.addEventListener('input', (ev) => {
    renderStudioDocs((ev.currentTarget as HTMLInputElement).value);
  });
  document.getElementById('studioDocsList')?.addEventListener('click', async (ev) => {
    const target = ev.target as HTMLElement;
    const editBtn = target.closest('[data-studio-edit]') as HTMLElement | null;
    const delBtn = target.closest('[data-studio-delete]') as HTMLElement | null;
    const coll =
      (document.getElementById('selStudioCollection') as HTMLSelectElement | null)?.value ||
      'users';
    if (editBtn) {
      const id = editBtn.dataset.studioEdit || '';
      const row = studioDocsCache.find((r) => r.id === id);
      const idInput = document.getElementById('inpStudioDocId') as HTMLInputElement | null;
      const jsonTa = document.getElementById('txtStudioJson') as HTMLTextAreaElement | null;
      if (idInput) idInput.value = id;
      if (jsonTa && row) jsonTa.value = JSON.stringify(row.data, null, 2);
      return;
    }
    if (delBtn) {
      const id = delBtn.dataset.studioDelete || '';
      const st = studioStatusEl();
      try {
        const svc = await import('../services/firebaseStudioService');
        await svc.deleteStudioDocument(coll, id);
        if (st) st.textContent = `✓ Deleted ${coll}/${id}.`;
      } catch {
        if (st) st.textContent = 'Delete failed — permissions check karo.';
      }
      void loadStudioDocs();
    }
  });
  document.getElementById('btnStudioSaveDoc')?.addEventListener('click', async () => {
    const st = studioStatusEl();
    const coll =
      (document.getElementById('selStudioCollection') as HTMLSelectElement | null)?.value ||
      'users';
    const id =
      (document.getElementById('inpStudioDocId') as HTMLInputElement | null)?.value.trim() ||
      '';
    const text =
      (document.getElementById('txtStudioJson') as HTMLTextAreaElement | null)?.value || '';
    try {
      const data = JSON.parse(text) as Record<string, unknown>;
      if (!data || typeof data !== 'object' || Array.isArray(data)) {
        throw new Error('object required');
      }
      const svc = await import('../services/firebaseStudioService');
      await svc.saveStudioDocument(coll, id, data);
      if (st) st.textContent = `✓ Saved ${coll}/${id}.`;
      void loadStudioDocs();
    } catch {
      if (st) st.textContent = 'Save failed — valid JSON object + doc id chahiye.';
    }
  });
  document.getElementById('btnStudioDeleteDoc')?.addEventListener('click', async () => {
    const st = studioStatusEl();
    const coll =
      (document.getElementById('selStudioCollection') as HTMLSelectElement | null)?.value ||
      'users';
    const id =
      (document.getElementById('inpStudioDocId') as HTMLInputElement | null)?.value.trim() ||
      '';
    if (!id) {
      if (st) st.textContent = 'Doc ID dalo pehle.';
      return;
    }
    try {
      const svc = await import('../services/firebaseStudioService');
      await svc.deleteStudioDocument(coll, id);
      if (st) st.textContent = `✓ Deleted ${coll}/${id}.`;
      void loadStudioDocs();
    } catch {
      if (st) st.textContent = 'Delete failed — permissions check karo.';
    }
  });
  document.getElementById('btnStudioExport')?.addEventListener('click', async () => {
    const st = studioStatusEl();
    const coll =
      (document.getElementById('selStudioCollection') as HTMLSelectElement | null)?.value ||
      'users';
    try {
      const svc = await import('../services/firebaseStudioService');
      const qb = await import('../services/questionBankService');
      const text = await svc.exportStudioCollection(coll);
      qb.downloadTextFile(`abhyasos_${coll}_export.json`, text, 'application/json');
      if (st) st.textContent = `✓ ${coll} export download ho gaya.`;
    } catch {
      if (st) st.textContent = 'Export failed — permissions/network check karo.';
    }
  });
  document.getElementById('fileStudioSeed')?.addEventListener('change', async (ev) => {
    const file = (ev.target as HTMLInputElement).files?.[0];
    const txt = document.getElementById('txtStudioJson') as HTMLTextAreaElement | null;
    if (file && txt) txt.value = await file.text();
  });
  document.getElementById('btnStudioSeed')?.addEventListener('click', async () => {
    const st = studioStatusEl();
    const coll =
      (document.getElementById('selStudioCollection') as HTMLSelectElement | null)?.value ||
      'users';
    const text =
      (document.getElementById('txtStudioJson') as HTMLTextAreaElement | null)?.value || '';
    try {
      const svc = await import('../services/firebaseStudioService');
      const count = await svc.seedStudioCollection(coll, text);
      if (st) st.textContent = `✓ Seed complete: ${count} document(s) into ${coll}.`;
      void loadStudioDocs();
    } catch {
      if (st) st.textContent = 'Seed failed — valid JSON array/map chahiye.';
    }
  });
  const studioHealthEl = document.getElementById('studioHealth');
  if (studioHealthEl && !studioHealthEl.dataset.loaded) {
    studioHealthEl.dataset.loaded = '1';
    void (async () => {
      try {
        const svc = await import('../services/firebaseStudioService');
        const ping = await svc.pingFirestore();
        const storage = await svc.getStorageEstimate();
        const authSvc = await import('../services/authConfigService');
        const auth = await authSvc.loadAuthSettings();
        studioHealthEl.textContent = `🔥 Project: ${svc.FIREBASE_PROJECT_ID || '—'} · Firestore ping: ${ping.ok ? `${ping.latencyMs}ms ✓` : `FAILED ${ping.error || ''}`} · Google: ${auth.googleAuthEnabled ? 'ON' : 'OFF'} · Email: ${auth.emailAuthEnabled ? 'ON' : 'OFF'} · WhatsApp OTP: ${auth.whatsappOtpEnabled ? 'ON' : 'OFF'}${storage ? ` · Storage: ${Math.round(storage.usageBytes / 1024)}KB / ${Math.max(1, Math.round(storage.quotaBytes / 1024 / 1024))}MB (${storage.usagePercent}%)` : ''}`;
      } catch {
        studioHealthEl.textContent = 'Health check failed.';
      }
    })();
  }
  // --- Role & Permission Architect + View-As delegation ---
  document.getElementById('btnCreateCustomRole')?.addEventListener('click', async () => {
    const st = document.getElementById('roleBuilderStatus');
    const val = (id: string) =>
      (document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null)?.value || '';
    const permissions = {} as Record<string, boolean>;
    document
      .querySelectorAll<HTMLInputElement>('input[name="rolePerm"]:checked')
      .forEach((el) => {
        permissions[el.value] = true;
      });
    try {
      const svc = await import('../services/roleBuilderService');
      const roleId = await svc.createCustomRole(state.fb.profile, {
        name: val('inpNewRoleName'),
        icon: val('inpNewRoleIcon') || '🎭',
        color: val('selNewRoleColor') || '#7C3AED',
        trackScope: val('selNewRoleTrack') || 'All',
        permissions: permissions as never,
      });
      if (st) st.textContent = `✓ Custom role created: ${roleId}`;
      renderApp();
    } catch (err) {
      if (st) {
        st.textContent = formatFirestoreErrorForUser(
          err,
          'Role create failed — admin sign-in check karo.',
          state.settings.studyMedium === 'en' ? 'en' : 'hi',
        );
      }
    }
  });
  document.querySelectorAll<HTMLButtonElement>('[data-delete-role]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const st = document.getElementById('roleBuilderStatus');
      try {
        const svc = await import('../services/roleBuilderService');
        await svc.deleteCustomRole(state.fb.profile, btn.dataset.deleteRole || '');
        if (st) st.textContent = '✓ Custom role deleted.';
        renderApp();
      } catch {
        if (st) st.textContent = 'Delete failed — admin rights check karo.';
      }
    });
  });
  document.getElementById('btnAssignRole')?.addEventListener('click', async () => {
    const st = document.getElementById('roleBuilderStatus');
    const uid =
      (document.getElementById('inpAssignUid') as HTMLInputElement | null)?.value.trim() || '';
    const selected =
      (document.getElementById('selAssignRole') as HTMLSelectElement | null)?.value || '';
    const roleId = selected.startsWith('custom:') ? selected.slice('custom:'.length) : selected;
    try {
      const svc = await import('../services/roleBuilderService');
      await svc.assignRoleToUser(state.fb.profile, uid, roleId);
      if (st) st.textContent = `✓ Role "${roleId}" assigned to ${uid}.`;
    } catch {
      if (st) st.textContent = 'Assign failed — UID/existence aur admin rights check karo.';
    }
  });
  document.getElementById('btnSaveViewAsPolicy')?.addEventListener('click', async () => {
    const st = document.getElementById('rolePolicyStatus');
    const gather = (attr: string) =>
      Array.from(
        document.querySelectorAll<HTMLInputElement>(`input[${attr}]:checked`)
      ).map((el) => el.value);
    try {
      const svc = await import('../services/roleBuilderService');
      await svc.saveViewAsPolicy(state.fb.profile, {
        ownerOnlyRoles: ['owner'],
        adminAllowedViewAs: gather('data-viewas-admin'),
        testerAllowedViewAs: gather('data-viewas-tester'),
      });
      if (st) st.textContent = '✓ View-As delegation saved (app_config/view_as_policy).';
    } catch {
      if (st) st.textContent = 'Save failed — sirf Owner (bootstrap admin) ye badal sakta hai.';
    }
  });
  const policyFirstBox = document.querySelector<HTMLInputElement>('[data-viewas-admin]');
  if (policyFirstBox && !policyFirstBox.dataset.loaded) {
    policyFirstBox.dataset.loaded = '1';
    void (async () => {
      try {
        const svc = await import('../services/roleBuilderService');
        const policy = await svc.loadViewAsPolicy();
        const applyChecked = (attr: string, allowed: string[]) => {
          document
            .querySelectorAll<HTMLInputElement>(`input[${attr}]`)
            .forEach((el) => {
              el.checked = allowed.includes(el.value);
            });
        };
        applyChecked('data-viewas-admin', policy.adminAllowedViewAs);
        applyChecked('data-viewas-tester', policy.testerAllowedViewAs);
      } catch {
        // leave checkboxes at rendered defaults
      }
    })();
  }
  document.getElementById('btnSaveWaCloudConfig')?.addEventListener('click', async () => {
    const st = document.getElementById('waCloudStatus');
    const { setWhatsAppCloudApiConfig } = await import('../services/otpVerificationService');
    const saved = setWhatsAppCloudApiConfig({
      enabled:
        (document.getElementById('chkWaCloudEnabled') as HTMLInputElement | null)?.checked ??
        false,
      phoneNumberId:
        (document.getElementById('inpWaPhoneNumberId') as HTMLInputElement | null)?.value.trim() ||
        '',
      accessToken:
        (document.getElementById('inpWaAccessToken') as HTMLInputElement | null)?.value.trim() ||
        '',
      templateName:
        (document.getElementById('inpWaTemplateName') as HTMLInputElement | null)?.value.trim() ||
        'abhyasos_otp',
    });
    if (st) {
      st.textContent = saved.enabled
        ? '✓ WhatsApp Cloud API ON — OTP templates ab directly fire honge (config is device par saved).'
        : 'WhatsApp Cloud API OFF — zero-cost wa.me deep-link active hai.';
    }
  });
  // --- Uninstall Control queue actions + Cloud OTP config (Firestore) ---
  const runUninstallAdminAction = async (
    uid: string,
    status: 'approved' | 'disapproved' | 'admin_released'
  ) => {
    const caller = state.fb.profile;
    if (!caller || !uid) return;
    const message =
      (document.getElementById('inpUninstallAdminMsg') as HTMLInputElement | null)?.value.trim() ||
      '';
    const svc = await import('../services/uninstallCloudService');
    try {
      await svc.setUninstallLockStatusAsAdmin(caller, uid, status, message);
      state.fb.adminToast =
        status === 'disapproved'
          ? `Uninstall request disapproved for ${uid}.`
          : `Uninstall lock ${status} for ${uid} — student device par popup jayega.`;
    } catch {
      state.fb.adminToast = 'Action failed — network/admin rights check karo.';
    }
    renderApp();
  };
  document.querySelectorAll<HTMLButtonElement>('[data-uninstall-approve]').forEach((btn) => {
    btn.addEventListener('click', () => {
      void runUninstallAdminAction(btn.dataset.uninstallApprove || '', 'approved');
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-uninstall-disapprove]').forEach((btn) => {
    btn.addEventListener('click', () => {
      void runUninstallAdminAction(btn.dataset.uninstallDisapprove || '', 'disapproved');
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-uninstall-release]').forEach((btn) => {
    btn.addEventListener('click', () => {
      void runUninstallAdminAction(btn.dataset.uninstallRelease || '', 'admin_released');
    });
  });
  document.getElementById('btnBulkReleaseUninstall')?.addEventListener('click', async () => {
    const caller = state.fb.profile;
    if (!caller) return;
    const svc = await import('../services/uninstallCloudService');
    const uids = state.fb.adminUsers.map((u) => u.uid);
    const released = await svc.bulkReleaseUninstallLocksAsAdmin(caller, uids);
    state.fb.adminToast = `✓ Bulk release: ${released}/${uids.length} student(s) ka lock hata diya.`;
    renderApp();
  });
  document.getElementById('btnSaveCloudOtpConfig')?.addEventListener('click', async () => {
    const st = document.getElementById('cloudOtpStatus');
    const val = (id: string) =>
      (document.getElementById(id) as HTMLInputElement | null)?.value.trim() || '';
    try {
      const svc = await import('../services/otpService');
      await svc.saveWhatsAppCloudConfig(state.fb.profile, {
        enabled: (document.getElementById('chkCloudEnabled') as HTMLInputElement | null)?.checked ?? false,
        phoneNumberId: val('inpCloudPhoneNumberId'),
        whatsappBusinessAccountId: val('inpCloudWabaId'),
        accessToken: val('inpCloudAccessToken'),
        templateName: val('inpCloudTemplateName') || 'abhyasos_otp',
        languageCode: 'en_US',
      });
      if (st) st.textContent = '✓ Saved to Firestore system_config/whatsapp_cloud — sab students par lagu.';
    } catch {
      if (st) st.textContent = 'Save failed — admin sign-in/network check karo.';
    }
  });
  // --- Auth & OTP Gateway (app_config/auth_settings, realtime) ---
  const readAuthGatewayForm = () => ({
    whatsappOtpEnabled:
      (document.getElementById('chkAuthWhatsappEnabled') as HTMLInputElement | null)?.checked ??
      false,
    emailAuthEnabled:
      (document.getElementById('chkAuthEmailEnabled') as HTMLInputElement | null)?.checked ??
      true,
    googleAuthEnabled:
      (document.getElementById('chkAuthGoogleEnabled') as HTMLInputElement | null)?.checked ??
      true,
    whatsappProvider: (
      (document.getElementById('selAuthWaProvider') as HTMLSelectElement | null)?.value ===
      'webhook'
        ? 'webhook'
        : 'meta_cloud_api'
    ) as 'meta_cloud_api' | 'webhook',
    whatsappPhoneNumberId:
      (document.getElementById('inpAuthWaPhoneId') as HTMLInputElement | null)?.value.trim() ||
      '',
    whatsappTemplateName:
      (document.getElementById('inpAuthWaTemplate') as HTMLInputElement | null)?.value.trim() ||
      'abhyasos_otp_verify',
    whatsappWebhookUrl:
      (document.getElementById('inpAuthWaWebhook') as HTMLInputElement | null)?.value.trim() ||
      '',
  });
  document.getElementById('btnSaveAuthSettings')?.addEventListener('click', async () => {
    const st = document.getElementById('authGatewayStatus');
    try {
      const svc = await import('../services/authConfigService');
      await svc.saveAuthSettings(state.fb.profile, readAuthGatewayForm());
      if (st) {
        st.textContent =
          '✓ Saved to app_config/auth_settings — sab student devices par live sync hoga (WhatsApp card auto show/hide).';
      }
    } catch {
      if (st) st.textContent = 'Save failed — admin sign-in/network check karo.';
    }
  });
  document.getElementById('btnTestWhatsAppOtp')?.addEventListener('click', async () => {
    const st = document.getElementById('authGatewayStatus');
    const phone =
      (document.getElementById('inpTestWaPhone') as HTMLInputElement | null)?.value.trim() || '';
    if (!st) return;
    if (!phone) {
      st.textContent = 'Test phone number dalo pehle.';
      return;
    }
    const testCode = String(Math.floor(100000 + Math.random() * 900000));
    const form = readAuthGatewayForm();
    const authSvc = await import('../services/authConfigService');
    const gateway = await authSvc.deliverWhatsAppOtpViaGateway(
      { ...form, whatsappOtpEnabled: true },
      phone,
      testCode
    );
    if (gateway.ok) {
      st.textContent = `✓ Test WhatsApp OTP bhej diya — code ${testCode}`;
      return;
    }
    // 10s timeout via AbortController so the test doesn't hang indefinitely
    const abortCtrl = new AbortController();
    const timeoutId = setTimeout(() => abortCtrl.abort(), 10_000);
    const otpSvc = await import('../services/otpVerificationService');
    let cloud: Awaited<ReturnType<typeof import('../services/otpService')['loadWhatsAppCloudConfig']>> = null;
    let workerSent: { ok: boolean; reason?: string } | null = null;
    try {
      const { loadWhatsAppCloudConfig, sendWhatsAppOtpViaWorker } = await import('../services/otpService');
      cloud = await loadWhatsAppCloudConfig();
      workerSent = await sendWhatsAppOtpViaWorker(phone, testCode, {
        phoneNumberId: form.whatsappPhoneNumberId || cloud?.phoneNumberId,
        templateName: form.whatsappTemplateName || cloud?.templateName,
      });
      if (workerSent.ok) {
        st.textContent = `✓ Test OTP Worker (META_WHATSAPP_TOKEN) se bhej diya — code ${testCode}`;
        return;
      }
    } catch {
      // timeout or fetch error — wa.me fallback active
    } finally {
      clearTimeout(timeoutId);
    }
    const cfg = cloud
      ? {
          enabled: true,
          phoneNumberId: cloud.phoneNumberId,
          accessToken: cloud.accessToken,
          templateName: form.whatsappTemplateName || cloud.templateName,
        }
      : otpSvc.getWhatsAppCloudApiConfig();
    const sent = await otpSvc.deliverViaWhatsAppCloudApi(phone, testCode, cfg);
    st.textContent = sent.ok
      ? `✓ Test OTP Cloud API se bhej diya — code ${testCode}`
      : `✖ Test bhej nahi paye: ${gateway.reason || ''} ${workerSent?.reason || ''} ${sent.reason || ''} — wa.me fallback student UI me active rahega.`;
  });
  const authPhoneInput = document.getElementById('inpAuthWaPhoneId') as HTMLInputElement | null;
  if (authPhoneInput && !authPhoneInput.dataset.loaded) {
    authPhoneInput.dataset.loaded = '1';
    void (async () => {
      try {
        const svc = await import('../services/authConfigService');
        const cfg = await svc.loadAuthSettings();
        const setChecked = (id: string, value: boolean) => {
          const el = document.getElementById(id) as HTMLInputElement | null;
          if (el) el.checked = value;
        };
        const setVal = (id: string, value: string) => {
          const el = document.getElementById(id) as HTMLInputElement | null;
          if (el) el.value = value;
        };
        setChecked('chkAuthWhatsappEnabled', cfg.whatsappOtpEnabled);
        setChecked('chkAuthEmailEnabled', cfg.emailAuthEnabled);
        setChecked('chkAuthGoogleEnabled', cfg.googleAuthEnabled);
        setVal('inpAuthWaPhoneId', cfg.whatsappPhoneNumberId);
        setVal('inpAuthWaTemplate', cfg.whatsappTemplateName);
        setVal('inpAuthWaWebhook', cfg.whatsappWebhookUrl);
        const providerEl = document.getElementById('selAuthWaProvider') as HTMLSelectElement | null;
        if (providerEl) providerEl.value = cfg.whatsappProvider;
      } catch {
        // leave form at defaults — Email/Google defaults remain active
      }
    })();
  }
  const cloudPhoneInput = document.getElementById('inpCloudPhoneNumberId') as HTMLInputElement | null;
  if (cloudPhoneInput && !cloudPhoneInput.dataset.loaded) {
    cloudPhoneInput.dataset.loaded = '1';
    void (async () => {
      try {
        const svc = await import('../services/otpService');
        const cfg = await svc.loadWhatsAppCloudConfig();
        if (!cfg) return;
        const setVal = (id: string, value: string) => {
          const el = document.getElementById(id) as HTMLInputElement | null;
          if (el) el.value = value;
        };
        cloudPhoneInput.value = cfg.phoneNumberId;
        setVal('inpCloudWabaId', cfg.whatsappBusinessAccountId);
        setVal('inpCloudAccessToken', cfg.accessToken);
        setVal('inpCloudTemplateName', cfg.templateName);
        const enabledEl = document.getElementById('chkCloudEnabled') as HTMLInputElement | null;
        if (enabledEl) enabledEl.checked = cfg.enabled;
      } catch {
        // leave form blank — fallback deep-link remains active
      }
    })();
  }
  // --- Admin Workspace panels: Questions / Mega Test / Alerts / AI Generator ---
  type QBValid = Awaited<
    ReturnType<typeof import('../services/questionBankService').validateQuestions>
  >['valid'];
  let pendingBankQuestions: QBValid | null = null;
  const qbStatusEl = (id: string) => document.getElementById(id);
  const qbSelectValue = (id: string) =>
    (document.getElementById(id) as HTMLSelectElement | null)?.value || '';
  const runBankValidation = async (text: string, statusId: string, publishBtnId: string) => {
    const st = qbStatusEl(statusId);
    const btn = document.getElementById(publishBtnId) as HTMLButtonElement | null;
    const qb = await import('../services/questionBankService');
    const trimmed = text.trim();
    const result =
      trimmed.startsWith('[') || trimmed.startsWith('{')
        ? (() => {
            try {
              return qb.validateQuestions(JSON.parse(trimmed));
            } catch {
              return { valid: [] as QBValid, errors: ['JSON parse failed — brackets/quotes check karo.'] };
            }
          })()
        : qb.validateCsvQuestions(trimmed);
    pendingBankQuestions = result.valid.length ? result.valid : null;
    if (btn) btn.disabled = !pendingBankQuestions;
    if (st) {
      st.textContent = result.errors.length
        ? `✓ ${result.valid.length} valid · ✖ ${result.errors.length} error(s): ${result.errors.slice(0, 4).join(' | ')}`
        : `✓ All ${result.valid.length} question(s) valid — publish karne ke liye ready.`;
    }
    return result;
  };
  const bindBankFileInput = (fileId: string, txtId: string) => {
    document.getElementById(fileId)?.addEventListener('change', async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      const txt = document.getElementById(txtId) as HTMLTextAreaElement | null;
      if (file && txt) txt.value = await file.text();
    });
  };
  bindBankFileInput('fileQbImport', 'txtQbImport');
  bindBankFileInput('fileAiImport', 'txtAiImport');
  document.getElementById('btnQbSampleJson')?.addEventListener('click', async () => {
    const qb = await import('../services/questionBankService');
    const subjectSel = qbSelectValue('selQbSubject') || 'Biology';
    const track = qbSelectValue('selQbTrack') || 'Class 12';
    const qs = qb.buildSampleQuestions(
      subjectSel === 'All' ? 'Biology' : subjectSel,
      track === 'All' ? 'Class 12' : track
    );
    qb.downloadTextFile(
      `abhyasos_sample_${subjectSel.toLowerCase()}.json`,
      qb.questionsToJson(qs),
      'application/json'
    );
  });
  document.getElementById('btnQbSampleCsv')?.addEventListener('click', async () => {
    const qb = await import('../services/questionBankService');
    const subjectSel = qbSelectValue('selQbSubject') || 'Biology';
    const track = qbSelectValue('selQbTrack') || 'Class 12';
    const qs = qb.buildSampleQuestions(
      subjectSel === 'All' ? 'Biology' : subjectSel,
      track === 'All' ? 'Class 12' : track
    );
    qb.downloadTextFile(
      `abhyasos_sample_${subjectSel.toLowerCase()}.csv`,
      qb.questionsToCsv(qs),
      'text/csv'
    );
  });
  document.getElementById('btnQbExport')?.addEventListener('click', async () => {
    const qb = await import('../services/questionBankService');
    const subjectSel = qbSelectValue('selQbSubject') || 'All';
    const track = qbSelectValue('selQbTrack') || 'All';
    const filtered = qb
      .loadImportedQuestions()
      .filter(
        (q) =>
          (subjectSel === 'All' || !q.subject || q.subject === subjectSel) &&
          (track === 'All' || !q.track || q.track === track)
      );
    const st = qbStatusEl('qbImportStatus');
    if (st) {
      st.textContent = filtered.length
        ? `Exporting ${filtered.length} filtered question(s)...`
        : 'Filtered bank khaali hai — pehle kuch questions publish karo.';
    }
    if (filtered.length) {
      qb.downloadTextFile('abhyasos_question_bank_export.json', qb.questionsToJson(filtered), 'application/json');
    }
  });
  document.getElementById('btnQbValidate')?.addEventListener('click', () => {
    const text = (document.getElementById('txtQbImport') as HTMLTextAreaElement | null)?.value || '';
    void runBankValidation(text, 'qbImportStatus', 'btnQbPublish');
  });
  document.getElementById('btnQbPublish')?.addEventListener('click', async () => {
    if (!pendingBankQuestions?.length) return;
    const qb = await import('../services/questionBankService');
    const total = qb.publishImportedQuestions(pendingBankQuestions);
    const st = qbStatusEl('qbImportStatus');
    if (st) st.textContent = `✓ Published ${pendingBankQuestions.length} question(s). Bank total: ${total}.`;
    pendingBankQuestions = null;
    const btn = document.getElementById('btnQbPublish') as HTMLButtonElement | null;
    if (btn) btn.disabled = true;
  });
  document.getElementById('btnCopyKaggleScript')?.addEventListener('click', async () => {
    const script = document.getElementById('kaggleScript')?.textContent || '';
    const st = qbStatusEl('aiImportStatus');
    try {
      await navigator.clipboard.writeText(script);
      if (st) st.textContent = '✓ Kaggle/Colab script copied — GPU notebook cell me paste karo.';
    } catch {
      if (st) st.textContent = 'Clipboard copy nahi hua — script ko manually select karke copy karo.';
    }
  });
  document.getElementById('btnAiValidate')?.addEventListener('click', () => {
    const text = (document.getElementById('txtAiImport') as HTMLTextAreaElement | null)?.value || '';
    void runBankValidation(text, 'aiImportStatus', 'btnAiPublish');
  });
  document.getElementById('btnAiPublish')?.addEventListener('click', async () => {
    if (!pendingBankQuestions?.length) return;
    const qb = await import('../services/questionBankService');
    const total = qb.publishImportedQuestions(pendingBankQuestions);
    const st = qbStatusEl('aiImportStatus');
    if (st) st.textContent = `✓ Published ${pendingBankQuestions.length} generated question(s). Bank total: ${total}.`;
    pendingBankQuestions = null;
    const btn = document.getElementById('btnAiPublish') as HTMLButtonElement | null;
    if (btn) btn.disabled = true;
  });
  document.getElementById('btnMtSave')?.addEventListener('click', () => {
    const st = qbStatusEl('mtStatus');
    const val = (id: string) =>
      (document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null)?.value || '';
    const subjects = Array.from(
      document.querySelectorAll<HTMLInputElement>('input[name="mtSubject"]:checked')
    ).map((i) => i.value);
    const config = {
      title: val('mtTitle'),
      track: val('mtTrack'),
      classLevel: val('mtClass'),
      subjects,
      questionCount: Number(val('mtCount')) || 0,
      scheme: val('mtScheme'),
      attemptCap: Number(val('mtAttempts')) || 1,
      durationMinutes: Number(val('mtDuration')) || 0,
      start: val('mtStart'),
      end: val('mtEnd'),
      proctoring: (document.getElementById('mtProctor') as HTMLInputElement | null)?.checked || false,
      liveLeaderboard:
        (document.getElementById('mtLeaderboard') as HTMLInputElement | null)?.checked || false,
      savedAt: new Date().toISOString(),
    };
    if (!config.title || !config.questionCount || !config.durationMinutes || subjects.length === 0) {
      if (st) st.textContent = 'Title, kam-se-kam 1 subject, question count aur duration zaroori hain.';
      return;
    }
    try {
      localStorage.setItem('abhyasos.megaTest.config.v1', JSON.stringify(config));
    } catch {
      // storage unavailable
    }
    if (st) {
      st.textContent = `✓ Saved: ${config.title} · ${config.track} · ${config.questionCount} Q · ${config.scheme} · ${config.subjects.join(', ')}${config.proctoring ? ' · Proctored/OMR' : ''}${config.liveLeaderboard ? ' · Live leaderboard' : ''}`;
    }
  });
  document.getElementById('btnAlertSend')?.addEventListener('click', () => {
    const st = qbStatusEl('alertStatus');
    const val = (id: string) =>
      (document.getElementById(id) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null)
        ?.value || '';
    const message = val('txtAlertMessage').trim();
    if (!message) {
      if (st) st.textContent = 'Alert message likho pehle.';
      return;
    }
    const audience = val('selAlertAudience');
    const mode = val('selAlertMode');
    const record = {
      id: `alert_${Date.now()}`,
      audience,
      audienceDetail:
        audience === 'Specific Class'
          ? val('inpAlertClass')
          : audience === 'Specific Exam Track'
            ? val('selAlertTrack')
            : '',
      type: val('selAlertType'),
      message,
      deeplink: val('inpAlertDeeplink'),
      mode,
      scheduledAt: mode === 'scheduled' ? val('inpAlertScheduleAt') : '',
      createdAt: Date.now(),
    };
    let list: unknown[] = [];
    try {
      const parsed = JSON.parse(localStorage.getItem('abhyasos.broadcastAlerts.v1') || '[]');
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      list = [];
    }
    list.push(record);
    try {
      localStorage.setItem('abhyasos.broadcastAlerts.v1', JSON.stringify(list));
    } catch {
      // storage unavailable
    }
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-alert-delete]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.alertDelete || -1);
      try {
        const parsed = JSON.parse(localStorage.getItem('abhyasos.broadcastAlerts.v1') || '[]');
        if (Array.isArray(parsed) && idx >= 0 && idx < parsed.length) {
          parsed.splice(idx, 1);
          localStorage.setItem('abhyasos.broadcastAlerts.v1', JSON.stringify(parsed));
        }
      } catch {
        // storage unavailable
      }
      renderApp();
    });
  });
  document.getElementById('btnAdminPrevPage')?.addEventListener('click', () => {
    if (state.fb.adminPageIndex > 0) {
      void loadAdminUsersPageAt(state.fb.adminPageIndex - 1);
    }
  });
  document.getElementById('btnAdminNextPage')?.addEventListener('click', () => {
    if (state.fb.adminHasMore) {
      void loadAdminUsersPageAt(state.fb.adminPageIndex + 1);
    }
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-save-role]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const targetUid = btn.dataset.adminSaveRole || '';
      const target = state.fb.adminUsers.find((u) => u.uid === targetUid);
      const sel = document.querySelector<HTMLSelectElement>(`[data-admin-role-select="${targetUid}"]`);
      if (!target || !sel || !state.fb.profile) return;
      const nextRole = sel.value as Exclude<UserRole, 'admin'>;
      state.fb.adminRoleSavingUid = targetUid;
      state.fb.adminToast = '';
      state.fb.adminError = '';
      renderApp();
      try {
        const { updateUserRoleAsAdmin } = await import('../services/adminInspectorService');
        await updateUserRoleAsAdmin({
          callerProfile: state.fb.profile,
          targetUser: target,
          nextRole,
        });
        target.role = nextRole;
        state.fb.adminToast = ui(
          `Updated ${target.name} to ${nextRole.toUpperCase()}.`,
          `${target.name} को ${nextRole.toUpperCase()} बनाया गया।`,
        );
      } catch (err) {
        state.fb.adminError = formatFirestoreErrorForUser(err, 'Failed to update user role.');
      } finally {
        state.fb.adminRoleSavingUid = '';
        renderApp();
      }
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-inspect-uid]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const targetUid = btn.dataset.adminInspectUid || '';
      const student = state.fb.adminUsers.find((u) => u.uid === targetUid);
      if (!student || !state.fb.profile) return;
      await closeVaultInspectorCleanly();
      state.fb.inspectorOpen = true;
      state.fb.inspectorLoading = true;
      state.fb.inspectorData = null;
      renderApp();
      try {
        const [{ inspectStudentPersonalVault }, { loadFeatureGrants }] = await Promise.all([
          import('../services/adminInspectorService'),
          import('../services/userEntitlementsService'),
        ]);
        const [res, grants] = await Promise.all([
          inspectStudentPersonalVault({
            callerProfile: state.fb.profile,
            student,
          }),
          loadFeatureGrants(student.uid).catch(() => ({} as FeatureGrantMap)),
        ]);
        state.fb.inspectorData = res.data;
        state.fb.adminInspectGrants = grants;
        const draft: Partial<Record<AppFeatureId, 'default' | 'on' | 'off'>> = {};
        for (const ft of APP_FEATURES_CATALOG) {
          const g = grants[ft.id];
          draft[ft.id] = g ? (g.enabled ? 'on' : 'off') : 'default';
        }
        state.fb.adminInspectGrantsDraft = draft;
        state.fb.adminInspectGrantsStatus = '';
        vaultAndAuthSyncMod.setActiveVaultInspectorCleanup(res.cleanup);
      } catch (err) {
        state.fb.adminError = formatFirestoreErrorForUser(err, 'Failed to inspect student vault.');
        state.fb.inspectorOpen = false;
      } finally {
        state.fb.inspectorLoading = false;
        renderApp();
      }
    });
  });
  document.getElementById('btnCloseVaultInspector')?.addEventListener('click', () => {
    void closeVaultInspectorCleanly().then(() => renderApp()).catch(() => renderApp());
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-grant-feat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const fid = btn.dataset.adminGrantFeat as AppFeatureId | undefined;
      const val = btn.dataset.adminGrantVal as 'default' | 'on' | 'off' | undefined;
      if (!fid || !val) return;
      state.fb.adminInspectGrantsDraft = {
        ...state.fb.adminInspectGrantsDraft,
        [fid]: val,
      };
      renderApp();
    });
  });
  document.getElementById('btnAdminPresetFullAccess')?.addEventListener('click', () => {
    const next: Partial<Record<AppFeatureId, 'default' | 'on' | 'off'>> = {};
    for (const ft of APP_FEATURES_CATALOG) next[ft.id] = 'on';
    state.fb.adminInspectGrantsDraft = next;
    renderApp();
  });
  document.getElementById('btnAdminPresetStudentDefault')?.addEventListener('click', () => {
    const next: Partial<Record<AppFeatureId, 'default' | 'on' | 'off'>> = {};
    for (const ft of APP_FEATURES_CATALOG) next[ft.id] = 'default';
    state.fb.adminInspectGrantsDraft = next;
    renderApp();
  });
  document.getElementById('btnAdminPresetClearAll')?.addEventListener('click', () => {
    const next: Partial<Record<AppFeatureId, 'default' | 'on' | 'off'>> = {};
    for (const ft of APP_FEATURES_CATALOG) next[ft.id] = 'default';
    state.fb.adminInspectGrantsDraft = next;
    renderApp();
  });
  document.getElementById('btnAdminSaveUserGrants')?.addEventListener('click', async () => {
    const targetUid = state.fb.inspectorData?.student?.uid;
    if (!targetUid || !state.fb.profile || state.fb.profile.role !== 'admin') return;
    state.fb.adminInspectGrantsBusy = true;
    state.fb.adminInspectGrantsStatus = ui('Saving per-user feature grants...', 'फ़ीचर अनुदान सहेजे जा रहे हैं...');
    renderApp();
    try {
      const { setFeatureGrant, clearFeatureGrant, loadFeatureGrants } = await import(
        '../services/userEntitlementsService'
      );
      const current = state.fb.adminInspectGrants || {};
      const draft = state.fb.adminInspectGrantsDraft || {};
      for (const ft of APP_FEATURES_CATALOG) {
        const desired = draft[ft.id] || 'default';
        const existing = current[ft.id];
        if (desired === 'default') {
          if (existing) {
            await clearFeatureGrant({
              callerProfile: state.fb.profile,
              targetUid,
              featureId: ft.id,
            });
          }
        } else {
          const wantBool = desired === 'on';
          if (!existing || existing.enabled !== wantBool) {
            await setFeatureGrant({
              callerProfile: state.fb.profile,
              targetUid,
              featureId: ft.id,
              enabled: wantBool,
            });
          }
        }
      }
      const fresh = await loadFeatureGrants(targetUid);
      state.fb.adminInspectGrants = fresh;
      if (state.fb.profile.uid === targetUid) {
        state.fb.userFeatureGrants = fresh;
        state.fb.userFeatureGrantsUid = targetUid;
      }
      state.fb.adminInspectGrantsStatus = ui('✓ Per-user feature access saved.', '✓ प्रति-यूज़र फ़ीचर एक्सेस सहेजा गया।');
    } catch (err) {
      state.fb.adminInspectGrantsStatus = formatFirestoreErrorForUser(err, 'Failed to save feature grants.');
    } finally {
      state.fb.adminInspectGrantsBusy = false;
      renderApp();
    }
  });

  // Admin Console Tab Switcher, Full Question Sync, Feature Controls & Crash Reports Triage Actions
  const runAdminFullQuestionSync = async () => {
    if (state.fb.adminQSyncing) return;
    state.fb.adminQSyncing = true;
    state.fb.adminQSyncStatus = ui('Syncing all Class 6–12 subjects, practice banks, exam packs & cloud overrides...', 'कक्षा 6–12, प्रैक्टिस बैंक व क्लाउड प्रश्न सिंक हो रहे हैं...');
    renderApp();
    try {
      const svc = await import('../services/adminQuestionSyncService');
      const res = await svc.syncAllQuestionBanks({
        onProgress: (_done, _total, label) => {
          state.fb.adminQSyncStatus = label;
        },
      });
      state.fb.adminQSubjects = res.subjects;
      state.fb.adminQItems = res.questions;
      state.fb.adminQCountsByClass = res.countsByClass;
      state.fb.adminQPage = 0;
      state.fb.adminQSyncStatus = ui(
        `✓ Synced ${res.questions.length} questions across ${res.subjects.length} subjects + Exam Packs (${res.overridesCount} cloud overrides).`,
        `✓ कुल ${res.questions.length} प्रश्न (${res.subjects.length} विषय + Exam Packs + ${res.overridesCount} क्लाउड ओवरराइड) सिंक हुए।`,
      );
    } catch (err) {
      state.fb.adminQSyncStatus = `Sync error: ${err instanceof Error ? err.message : String(err)}`;
    } finally {
      state.fb.adminQSyncing = false;
      renderApp();
    }
  };

  document.querySelectorAll<HTMLButtonElement>('[data-admin-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const validTabs = ['users', 'questions', 'features', 'leaderboard', 'megatest', 'alerts', 'aigen', 'uninstall', 'cloudotp', 'studio', 'roles', 'crashes', 'teamrooms', 'contentcdn', 'audit', 'deletions'];
      const nextTab = (
        validTabs.includes(btn.dataset.adminTab || '') ? btn.dataset.adminTab : 'users'
      ) as typeof state.fb.adminTab;
      state.fb.adminTab = nextTab;
      state.fb.adminToast = '';
      renderApp();
      if (nextTab === 'deletions') {
        void loadAdminDeletionRequests();
      }
      if (nextTab === 'audit') {
        void loadAdminAuditLogs();
      }
      if (nextTab === 'contentcdn') {
        void loadContentCdnConfig().then((cfg) => {
          state.fb.contentCdnConfig = cfg;
          renderApp();
        }).catch(() => undefined);
      }
      if (nextTab === 'crashes' && state.fb.adminCrashReports.length === 0 && !state.fb.adminCrashLoading) {
        void loadAdminCrashReports();
      }
      if (nextTab === 'teamrooms') {
        void loadAdminTeamRooms();
      }
      if (nextTab === 'questions' && (!state.fb.adminQItems || state.fb.adminQItems.length === 0) && !state.fb.adminQSyncing) {
        void runAdminFullQuestionSync();
      }
      if (nextTab === 'features') {
        void import('../services/featureControlService').then((svc) => svc.loadFeatureControls()).then((cfg) => {
          state.featureControls = cfg;
          state.fb.adminFeatureControls = cfg;
          renderApp();
        }).catch(() => undefined);
      }
    });
  });

  document.getElementById('btnAdminSyncFullBank')?.addEventListener('click', () => {
    void runAdminFullQuestionSync();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-q-class]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.fb.adminQClassFilter = btn.dataset.adminQClass || 'all';
      state.fb.adminQSubjectFilter = 'all';
      state.fb.adminQChapterFilter = 'all';
      state.fb.adminQPage = 0;
      renderApp();
    });
  });
  document.getElementById('selAdminQSubject')?.addEventListener('change', (ev) => {
    state.fb.adminQSubjectFilter = (ev.currentTarget as HTMLSelectElement).value || 'all';
    state.fb.adminQChapterFilter = 'all';
    state.fb.adminQPage = 0;
    renderApp();
  });
  document.getElementById('selAdminQChapter')?.addEventListener('change', (ev) => {
    state.fb.adminQChapterFilter = (ev.currentTarget as HTMLSelectElement).value || 'all';
    state.fb.adminQPage = 0;
    renderApp();
  });
  document.getElementById('selAdminQSource')?.addEventListener('change', (ev) => {
    state.fb.adminQSourceFilter = (ev.currentTarget as HTMLSelectElement).value || 'all';
    state.fb.adminQPage = 0;
    renderApp();
  });
  document.getElementById('selAdminQType')?.addEventListener('change', (ev) => {
    const val = (ev.currentTarget as HTMLSelectElement).value || 'all';
    state.fb.adminQTypeFilter = (
      val === 'mcq' || val === 'short' || val === 'long' || val === 'edited' ? val : 'all'
    );
    state.fb.adminQPage = 0;
    renderApp();
  });
  document.getElementById('inpAdminQSearch')?.addEventListener('input', (ev) => {
    state.fb.adminQSearch = (ev.currentTarget as HTMLInputElement).value || '';
    state.fb.adminQPage = 0;
    renderApp();
  });
  document.getElementById('btnAdminQPrevPage')?.addEventListener('click', () => {
    if ((state.fb.adminQPage || 0) > 0) {
      state.fb.adminQPage = (state.fb.adminQPage || 0) - 1;
      renderApp();
    }
  });
  document.getElementById('btnAdminQNextPage')?.addEventListener('click', () => {
    state.fb.adminQPage = (state.fb.adminQPage || 0) + 1;
    renderApp();
  });
  document.getElementById('btnAdminNewQOpen')?.addEventListener('click', () => {
    const defSub = state.fb.adminQSubjectFilter && state.fb.adminQSubjectFilter !== 'all' ? state.fb.adminQSubjectFilter : 'biology';
    state.fb.adminQEditItem = {
      subjectId: defSub,
      id: `custom-${Date.now()}`,
      chapterId: Number(state.fb.adminQChapterFilter) || 1,
      question: '',
      options: ['', '', '', ''],
      correctIndex: 0,
      explanation: '',
      qtype: 'mcq',
      isEdited: false,
      isCustom: true,
    };
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-q-edit-uid]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const uid = btn.dataset.adminQEditUid || '';
      const found = (state.fb.adminQItems || []).find((q) => q.uid === uid);
      if (!found) return;
      const qtype: AdminQuestionType = found.qtype || 'mcq';
      state.fb.adminQEditItem = {
        subjectId: found.subjectId,
        bankKey: found.bankKey,
        id: found.id,
        chapterId: found.chapterId,
        question: found.question,
        options: qtype === 'mcq' ? [...found.options] : [],
        correctIndex: qtype === 'mcq' ? Math.max(0, found.correctIndex) : -1,
        explanation: found.explanation,
        qtype,
        isEdited: Boolean(found.isEdited),
        isCustom: Boolean(found.isCustom),
      };
      renderApp();
    });
  });
  const revertAdminQuestionOverride = async (subjectId: string, qId: string, bankKey?: string) => {
    const targetNs = bankKey || subjectId;
    try {
      const svc = await import('../services/adminQuestionSyncService');
      await svc.deleteAdminQuestionOverride(state.fb.profile, targetNs, qId, bankKey ? subjectId : undefined);
      if (state.fb.adminQEditItem && state.fb.adminQEditItem.id === qId) {
        state.fb.adminQEditItem = null;
      }
      state.fb.adminQSyncStatus = ui(
        `↩ Reverted/deleted override for ${qId}. Re-syncing bank...`,
        `↩ ${qId} का ओवरराइड हटा दिया गया। पुनः सिंक हो रहा है...`,
      );
      await runAdminFullQuestionSync();
    } catch (err) {
      state.fb.adminQSyncStatus = `Revert failed: ${err instanceof Error ? err.message : String(err)}`;
      renderApp();
    }
  };
  document.querySelectorAll<HTMLButtonElement>('[data-admin-q-revert-uid]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const uid = btn.dataset.adminQRevertUid || '';
      const found = (state.fb.adminQItems || []).find((q) => q.uid === uid);
      if (!found) return;
      void revertAdminQuestionOverride(found.subjectId, found.id, found.bankKey);
    });
  });
  document.getElementById('selAdminQEditType')?.addEventListener('change', (ev) => {
    if (!state.fb.adminQEditItem) return;
    const nextType = ((ev.currentTarget as HTMLSelectElement).value || 'mcq') as AdminQuestionType;
    const curSub = ((document.getElementById('inpAdminQEditSub') as HTMLInputElement | null)?.value || state.fb.adminQEditItem.subjectId).trim();
    const curId = ((document.getElementById('inpAdminQEditId') as HTMLInputElement | null)?.value || state.fb.adminQEditItem.id).trim();
    const curCh = Number((document.getElementById('inpAdminQEditCh') as HTMLInputElement | null)?.value || state.fb.adminQEditItem.chapterId) || 1;
    const curText = (document.getElementById('txtAdminQEditText') as HTMLTextAreaElement | null)?.value ?? state.fb.adminQEditItem.question;
    const curExp = ((document.getElementById('inpAdminQEditExp') as HTMLInputElement | HTMLTextAreaElement | null)?.value) ?? state.fb.adminQEditItem.explanation;
    const curOpts =
      state.fb.adminQEditItem.qtype === 'mcq' || !state.fb.adminQEditItem.qtype
        ? [0, 1, 2, 3].map((i) => (document.getElementById(`inpAdminQEditOpt_${i}`) as HTMLInputElement | null)?.value ?? state.fb.adminQEditItem?.options[i] ?? '')
        : ['', '', '', ''];
    const curAns = Number((document.getElementById('selAdminQEditAns') as HTMLSelectElement | null)?.value ?? state.fb.adminQEditItem.correctIndex) || 0;
    state.fb.adminQEditItem = {
      ...state.fb.adminQEditItem,
      subjectId: curSub,
      id: curId,
      chapterId: curCh,
      question: curText,
      explanation: curExp,
      qtype: nextType,
      options: nextType === 'mcq' ? curOpts : [],
      correctIndex: nextType === 'mcq' ? Math.max(0, curAns) : -1,
    };
    renderApp();
  });
  document.getElementById('btnAdminQEditCancel')?.addEventListener('click', () => {
    state.fb.adminQEditItem = null;
    renderApp();
  });
  document.getElementById('btnAdminQEditRevert')?.addEventListener('click', () => {
    const ed = state.fb.adminQEditItem;
    if (!ed) return;
    void revertAdminQuestionOverride(ed.subjectId, ed.id, ed.bankKey);
  });
  document.getElementById('btnAdminQEditSave')?.addEventListener('click', async () => {
    const ed = state.fb.adminQEditItem;
    const subId = ((document.getElementById('inpAdminQEditSub') as HTMLInputElement | null)?.value || '').trim();
    const qId = ((document.getElementById('inpAdminQEditId') as HTMLInputElement | null)?.value || '').trim();
    const chId = Number((document.getElementById('inpAdminQEditCh') as HTMLInputElement | null)?.value || 1) || 1;
    const qtype = (((document.getElementById('selAdminQEditType') as HTMLSelectElement | null)?.value || ed?.qtype || 'mcq')) as AdminQuestionType;
    const isSubj = qtype === 'short' || qtype === 'long';
    const ans = isSubj ? -1 : Number((document.getElementById('selAdminQEditAns') as HTMLSelectElement | null)?.value || 0) || 0;
    const qText = ((document.getElementById('txtAdminQEditText') as HTMLTextAreaElement | null)?.value || '').trim();
    const opts = isSubj ? [] : [0, 1, 2, 3].map((i) => ((document.getElementById(`inpAdminQEditOpt_${i}`) as HTMLInputElement | null)?.value || '').trim());
    const exp = ((document.getElementById('inpAdminQEditExp') as HTMLInputElement | HTMLTextAreaElement | null)?.value || '').trim();
    if (!subId || !qId || !qText) {
      state.fb.adminQSyncStatus = 'Subject ID, Question ID, and question text are required.';
      renderApp();
      return;
    }
    const saveNamespace = ed?.bankKey && subId === ed.subjectId ? ed.bankKey : subId;
    try {
      const svc = await import('../services/adminQuestionSyncService');
      await svc.saveAdminQuestionOverride(state.fb.profile, {
        subjectId: saveNamespace,
        questionId: qId,
        chapterId: chId,
        question: qText,
        options: opts,
        correctIndex: ans,
        explanation: exp,
        qtype,
        isCustom: Boolean(ed?.isCustom),
      });
      state.fb.adminQEditItem = null;
      state.fb.adminQSyncStatus = ui(`✓ Saved & synced ${qId} to Cloud & App.`, `✓ ${qId} क्लाउड व ऐप में सेव हो गया।`);
      await runAdminFullQuestionSync();
    } catch (err) {
      state.fb.adminQSyncStatus = `Save failed: ${err instanceof Error ? err.message : String(err)}`;
      renderApp();
    }
  });

  // Feature Controls Matrix handlers
  document.getElementById('selAdminFeatureScope')?.addEventListener('change', (ev) => {
    state.fb.adminFeatureScopeId = (ev.currentTarget as HTMLSelectElement).value || 'class_6';
    state.fb.adminFeatureStatus = '';
    renderApp();
  });
  document.querySelectorAll<HTMLInputElement>('[data-feature-toggle]').forEach((cb) => {
    cb.addEventListener('change', () => {
      const featId = cb.dataset.featureToggle as AppFeatureId | undefined;
      if (!featId) return;
      const scopeId = state.fb.adminFeatureScopeId || 'class_6';
      const nextCfg: FeatureControlsConfig = {
        ...state.fb.adminFeatureControls,
        scopes: { ...state.fb.adminFeatureControls.scopes },
      };
      const curScope = { ...(nextCfg.scopes[scopeId] || {}) };
      if (cb.checked) {
        delete curScope[featId];
      } else {
        curScope[featId] = false;
      }
      if (Object.keys(curScope).length === 0) delete nextCfg.scopes[scopeId];
      else nextCfg.scopes[scopeId] = curScope;
      state.fb.adminFeatureControls = nextCfg;
      state.featureControls = nextCfg;
      writeCachedFeatureControls(nextCfg);
      renderApp();
    });
  });
  document.getElementById('btnFeatureEnableAllScope')?.addEventListener('click', () => {
    const scopeId = state.fb.adminFeatureScopeId || 'class_6';
    const nextCfg: FeatureControlsConfig = {
      ...state.fb.adminFeatureControls,
      scopes: { ...state.fb.adminFeatureControls.scopes },
    };
    delete nextCfg.scopes[scopeId];
    state.fb.adminFeatureControls = nextCfg;
    state.featureControls = nextCfg;
    writeCachedFeatureControls(nextCfg);
    renderApp();
  });
  document.getElementById('btnFeatureRestrictAllScope')?.addEventListener('click', () => {
    const scopeId = state.fb.adminFeatureScopeId || 'class_6';
    const nextCfg: FeatureControlsConfig = {
      ...state.fb.adminFeatureControls,
      scopes: { ...state.fb.adminFeatureControls.scopes },
    };
    const restrictedMap: Partial<Record<AppFeatureId, boolean>> = {};
    for (const f of APP_FEATURES_CATALOG) {
      if (f.id !== 'notes_reader' && f.id !== 'revision_flashcards' && f.id !== 'practice_tests') {
        restrictedMap[f.id] = false;
      }
    }
    nextCfg.scopes[scopeId] = restrictedMap;
    state.fb.adminFeatureControls = nextCfg;
    state.featureControls = nextCfg;
    writeCachedFeatureControls(nextCfg);
    renderApp();
  });
  document.querySelectorAll<HTMLInputElement>('[data-global-theme-allow]').forEach((cb) => {
    cb.addEventListener('change', () => {
      const themeId = cb.dataset.globalThemeAllow || '';
      if (!themeId) return;
      const allIds = ['system', ...THEME_PRESETS.map((p) => p.id)];
      const prev = Array.isArray(state.fb.adminFeatureControls.allowedThemes) && state.fb.adminFeatureControls.allowedThemes.length > 0
        ? [...state.fb.adminFeatureControls.allowedThemes]
        : [...allIds];
      const set = new Set(prev);
      if (cb.checked) set.add(themeId);
      else set.delete(themeId);
      if (set.size === 0) set.add('abhyas-dark');
      const nextList = set.size === allIds.length ? [] : allIds.filter((id) => set.has(id));
      const nextCfg: FeatureControlsConfig = {
        ...state.fb.adminFeatureControls,
        allowedThemes: nextList,
      };
      state.fb.adminFeatureControls = nextCfg;
      state.featureControls = nextCfg;
      writeCachedFeatureControls(nextCfg);
      renderApp();
    });
  });
  document.querySelectorAll<HTMLInputElement>('[data-scope-theme-allow]').forEach((cb) => {
    cb.addEventListener('change', () => {
      const themeId = cb.dataset.scopeThemeAllow || '';
      if (!themeId) return;
      const scopeId = state.fb.adminFeatureScopeId || 'class_6';
      const allIds = ['system', ...THEME_PRESETS.map((p) => p.id)];
      const nextCfg: FeatureControlsConfig = {
        ...state.fb.adminFeatureControls,
        scopes: { ...state.fb.adminFeatureControls.scopes },
      };
      const curScope = { ...(nextCfg.scopes[scopeId] || {}) };
      const set = new Set(Array.isArray(curScope.allowedThemes) ? curScope.allowedThemes : []);
      if (cb.checked) set.add(themeId);
      else set.delete(themeId);
      if (set.size === 0) {
        delete curScope.allowedThemes;
      } else {
        curScope.allowedThemes = allIds.filter((id) => set.has(id));
      }
      if (Object.keys(curScope).length === 0) delete nextCfg.scopes[scopeId];
      else nextCfg.scopes[scopeId] = curScope;
      state.fb.adminFeatureControls = nextCfg;
      state.featureControls = nextCfg;
      writeCachedFeatureControls(nextCfg);
      renderApp();
    });
  });
  document.getElementById('btnResetAllowedThemes')?.addEventListener('click', () => {
    const scopeId = state.fb.adminFeatureScopeId || 'class_6';
    const nextCfg: FeatureControlsConfig = {
      ...state.fb.adminFeatureControls,
      allowedThemes: [],
      scopes: { ...state.fb.adminFeatureControls.scopes },
    };
    if (nextCfg.scopes[scopeId]) {
      const curScope = { ...nextCfg.scopes[scopeId] };
      delete curScope.allowedThemes;
      if (Object.keys(curScope).length === 0) delete nextCfg.scopes[scopeId];
      else nextCfg.scopes[scopeId] = curScope;
    }
    state.fb.adminFeatureControls = nextCfg;
    state.featureControls = nextCfg;
    writeCachedFeatureControls(nextCfg);
    renderApp();
  });
  document.getElementById('btnSaveFeatureControls')?.addEventListener('click', async () => {
    const msgEn = (document.getElementById('inpFeatureMsgEn') as HTMLInputElement | null)?.value?.trim();
    const msgHi = (document.getElementById('inpFeatureMsgHi') as HTMLInputElement | null)?.value?.trim();
    const nextCfg: FeatureControlsConfig = {
      ...state.fb.adminFeatureControls,
      restrictionMessageEn: msgEn || DEFAULT_FEATURE_CONTROLS.restrictionMessageEn,
      restrictionMessageHi: msgHi || DEFAULT_FEATURE_CONTROLS.restrictionMessageHi,
    };
    state.fb.adminFeatureSaving = true;
    state.fb.adminFeatureStatus = '';
    renderApp();
    try {
      const svc = await import('../services/featureControlService');
      const saved = await svc.saveFeatureControls(state.fb.profile, nextCfg);
      state.fb.adminFeatureControls = saved;
      state.featureControls = saved;
      enforceAllowedThemeIfNeeded();
      try {
        const adminSvc = await import('../services/adminInspectorService');
        const scopeId = state.fb.adminFeatureScopeId || 'class_6';
        await adminSvc.writeAdminAuditLog({
          callerProfile: state.fb.profile,
          action: 'theme_allowlist',
          target: `app_config/feature_controls#${scopeId}`,
          before: `global=${(nextCfg.allowedThemes || []).join(',') || 'all'}`,
          after: `global=${(saved.allowedThemes || []).join(',') || 'all'}; scope=${(saved.scopes?.[scopeId]?.allowedThemes || []).join(',') || 'inherit'}`,
        });
      } catch {
        // non-blocking audit
      }
      state.fb.adminFeatureStatus = ui(
        '✓ Saved & synced to app_config/feature_controls for all student devices!',
        '✓ सभी डिवाइस के लिए फ़ीचर नियंत्रण सेव व सिंक हो गया!',
      );
    } catch (err) {
      state.fb.adminFeatureStatus = `Saved locally (Cloud sync error: ${err instanceof Error ? err.message : String(err)})`;
    } finally {
      state.fb.adminFeatureSaving = false;
      renderApp();
    }
  });
  document.getElementById('btnResetAllFeatureControls')?.addEventListener('click', async () => {
    const resetCfg: FeatureControlsConfig = { ...DEFAULT_FEATURE_CONTROLS, scopes: {} };
    state.fb.adminFeatureControls = resetCfg;
    state.featureControls = resetCfg;
    writeCachedFeatureControls(resetCfg);
    try {
      const svc = await import('../services/featureControlService');
      await svc.saveFeatureControls(state.fb.profile, resetCfg);
      state.fb.adminFeatureStatus = ui('✓ All features unlocked across all classes & exams.', '✓ सभी स्तरों पर सभी फ़ीचर अनलॉक हो गए।');
    } catch {
      state.fb.adminFeatureStatus = ui('✓ Reset locally.', '✓ लोकल स्तर पर रीसेट हो गया।');
    }
    renderApp();
  });
  document.getElementById('btnAdminRefreshCrashes')?.addEventListener('click', () => {
    void loadAdminCrashReports();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-crash-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const v = btn.dataset.adminCrashFilter;
      state.fb.adminCrashStatusFilter = v === 'open' || v === 'resolved' ? v : 'all';
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-qreport-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const v = btn.dataset.adminQreportFilter;
      state.fb.adminQuestionReportStatusFilter =
        v === 'open' || v === 'reviewing' || v === 'resolved' || v === 'dismissed' ? v : 'all';
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-qreport-status]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.adminQreportStatus || '';
      const next = btn.dataset.adminQreportNext as QuestionReportStatus | undefined;
      if (!id || !next || !state.fb.profile) return;
      state.fb.adminQuestionReportBusyId = id;
      state.fb.adminCrashError = '';
      renderApp();
      try {
        const ok = await updateQuestionReportStatus(id, next);
        if (ok) {
          state.fb.adminQuestionReports = (state.fb.adminQuestionReports || []).map((r) =>
            r.id === id ? { ...r, status: next } : r,
          );
          state.fb.adminToast = ui(
            `Question report marked as ${next}.`,
            `प्रश्न रिपोर्ट की स्थिति ${next} कर दी गई।`,
          );
        } else {
          state.fb.adminCrashError = ui(
            'Failed to update question report status.',
            'प्रश्न रिपोर्ट की स्थिति अपडेट नहीं हो सकी।',
          );
        }
      } finally {
        state.fb.adminQuestionReportBusyId = '';
        renderApp();
      }
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-qreport-delete]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.adminQreportDelete || '';
      if (!id || !state.fb.profile) return;
      state.fb.adminQuestionReportBusyId = id;
      state.fb.adminCrashError = '';
      renderApp();
      try {
        const ok = await deleteQuestionReport(id);
        if (ok) {
          state.fb.adminQuestionReports = (state.fb.adminQuestionReports || []).filter((r) => r.id !== id);
          state.fb.adminToast = ui('Question report deleted.', 'प्रश्न रिपोर्ट हटा दी गई।');
        } else {
          state.fb.adminCrashError = ui(
            'Failed to delete question report.',
            'प्रश्न रिपोर्ट हटाई नहीं जा सकी।',
          );
        }
      } finally {
        state.fb.adminQuestionReportBusyId = '';
        renderApp();
      }
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-crash-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.adminCrashToggle || '';
      state.fb.adminCrashExpandedId = state.fb.adminCrashExpandedId === id ? '' : id;
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-crash-resolve]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.adminCrashResolve || '';
      const nextResolved = btn.dataset.adminCrashNextResolved === 'true';
      if (!id || !state.fb.profile) return;
      state.fb.adminCrashActionBusyId = id;
      state.fb.adminCrashError = '';
      renderApp();
      try {
        const { markCrashReportResolvedAsAdmin } = await import('../services/adminInspectorService');
        await markCrashReportResolvedAsAdmin({
          callerProfile: state.fb.profile,
          reportId: id,
          resolved: nextResolved,
        });
        state.fb.adminCrashReports = state.fb.adminCrashReports.map((r) =>
          r.id === id ? { ...r, status: nextResolved ? 'resolved' : 'open' } : r,
        );
        state.fb.adminToast = nextResolved
          ? ui('Crash report marked as Resolved.', 'क्रैश रिपोर्ट हल चिह्नित हो गई।')
          : ui('Crash report reopened.', 'क्रैश रिपोर्ट पुनः खोली गई।');
      } catch (err) {
        state.fb.adminCrashError = formatFirestoreErrorForUser(
          err,
          'Failed to update crash report.',
          state.settings.studyMedium === 'en' ? 'en' : 'hi',
        );
      } finally {
        state.fb.adminCrashActionBusyId = '';
        renderApp();
      }
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-crash-delete]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.adminCrashDelete || '';
      if (!id || !state.fb.profile) return;
      state.fb.adminCrashActionBusyId = id;
      state.fb.adminCrashError = '';
      renderApp();
      try {
        const { deleteCrashReportAsAdmin } = await import('../services/adminInspectorService');
        await deleteCrashReportAsAdmin({
          callerProfile: state.fb.profile,
          reportId: id,
        });
        state.fb.adminCrashReports = state.fb.adminCrashReports.filter((r) => r.id !== id);
        state.fb.adminToast = ui('Crash report deleted.', 'क्रैश रिपोर्ट हटा दी गई।');
      } catch (err) {
        state.fb.adminCrashError = formatFirestoreErrorForUser(
          err,
          'Failed to delete crash report.',
          state.settings.studyMedium === 'en' ? 'en' : 'hi',
        );
      } finally {
        state.fb.adminCrashActionBusyId = '';
        renderApp();
      }
    });
  });

  // Settings Central Progress Sync & Admin Cloudflare CDN controls
  document.getElementById('btnSettingsSyncProgressNow')?.addEventListener('click', async () => {
    if (!state.fb.profile) return;
    const payload = buildCurrentVaultPushPayload();
    if (payload) {
      await pushVaultProgressNow({
        ...payload,
        testsCompleted: payload.testHistory.length,
      });
      state.fb.vaultSyncToast = ui('Progress synced to AbhyasOS Cloud!', 'प्रगति AbhyasOS क्लाउड पर सिंक हो गई!');
      renderApp();
    }
  });
  document.getElementById('btnSaveLbConfig')?.addEventListener('click', async () => {
    const enabled = Boolean((document.getElementById('chkLbEnabled') as HTMLInputElement | null)?.checked);
    const allowGuestView = Boolean((document.getElementById('chkLbGuestView') as HTMLInputElement | null)?.checked);
    const showRank = Boolean((document.getElementById('chkLbShowRank') as HTMLInputElement | null)?.checked);
    const showScore = Boolean((document.getElementById('chkLbShowScore') as HTMLInputElement | null)?.checked);
    const showLocation = Boolean((document.getElementById('chkLbShowLocation') as HTMLInputElement | null)?.checked);
    const showStreak = Boolean((document.getElementById('chkLbShowStreak') as HTMLInputElement | null)?.checked);
    const showNotesButton = Boolean((document.getElementById('chkLbShowNotesBtn') as HTMLInputElement | null)?.checked);
    const headline = ((document.getElementById('inpLbHeadline') as HTMLInputElement | null)?.value || '').trim();
    const maxEntries = Number((document.getElementById('selLbMaxEntries') as HTMLSelectElement | null)?.value || 25);
    state.fb.leaderboardAdminStatus = ui('Saving leaderboard settings...', 'लीडरबोर्ड सेटिंग्स सेव हो रही हैं...');
    renderApp();
    try {
      const saved = await saveLeaderboardConfig({
        enabled,
        allowGuestView,
        showRank,
        showScore,
        showLocation,
        showStreak,
        showNotesButton,
        headline,
        maxEntries,
      });
      state.fb.leaderboardConfig = saved;
      state.fb.leaderboardAdminStatus = ui('✓ Leaderboard controls saved live!', '✓ लीडरबोर्ड नियंत्रण लाइव सेव हो गए!');
    } catch (err) {
      state.fb.leaderboardAdminStatus = `Save failed: ${err instanceof Error ? err.message : String(err)}`;
    } finally {
      renderApp();
    }
  });
  document.getElementById('btnSaveContentCdnConfig')?.addEventListener('click', async () => {
    const workerUrl = ((document.getElementById('inpCdnWorkerUrl') as HTMLInputElement | null)?.value || '').trim();
    const r2Url = ((document.getElementById('inpCdnR2Url') as HTMLInputElement | null)?.value || '').trim();
    const ttl = Number((document.getElementById('inpCdnCacheTtl') as HTMLInputElement | null)?.value || 168);
    const enabled = Boolean((document.getElementById('chkCdnEnabled') as HTMLInputElement | null)?.checked);
    state.fb.contentCdnBusy = true;
    state.fb.contentCdnStatus = 'Saving to app_config/content_cdn...';
    renderApp();
    try {
      const saved = await saveContentCdnConfig({
        workerApiUrl: workerUrl,
        r2PublicUrl: r2Url,
        cacheTtlHours: ttl,
        enableEdgeCache: enabled,
      });
      state.fb.contentCdnConfig = saved;
      state.fb.contentCdnStatus = '✓ Saved to app_config/content_cdn!';
    } catch (err) {
      state.fb.contentCdnStatus = `Save failed: ${formatFirestoreErrorForUser(err, 'Unable to save CDN config.')}`;
    } finally {
      state.fb.contentCdnBusy = false;
      renderApp();
    }
  });
  document.getElementById('btnTestContentCdnHealth')?.addEventListener('click', async () => {
    const workerUrl = ((document.getElementById('inpCdnWorkerUrl') as HTMLInputElement | null)?.value || '').trim();
    const r2Url = ((document.getElementById('inpCdnR2Url') as HTMLInputElement | null)?.value || '').trim();
    state.fb.contentCdnBusy = true;
    state.fb.contentCdnHealth = 'Testing Cloudflare Worker & R2 endpoint...';
    renderApp();
    try {
      const res = await testCloudflareCdnHealth({ workerApiUrl: workerUrl, r2PublicUrl: r2Url });
      state.fb.contentCdnHealth = res.ok
        ? `✓ ${res.detail} (${res.status}, ${res.latencyMs}ms) — ${res.endpoint}`
        : `⚠️ ${res.detail} (${res.status}, ${res.latencyMs}ms) — ${res.endpoint}`;
    } finally {
      state.fb.contentCdnBusy = false;
      renderApp();
    }
  });
  document.getElementById('btnClearLocalEdgeCache')?.addEventListener('click', async () => {
    await clearEdgeContentCache();
    state.fb.contentCdnStatus = '✓ Cleared local IndexedDB & CacheStorage edge content cache.';
    renderApp();
  });
  document.getElementById('btnAdminRefreshAudit')?.addEventListener('click', () => {
    void loadAdminAuditLogs();
  });
  document.getElementById('btnAdminRefreshDeletions')?.addEventListener('click', () => {
    void loadAdminDeletionRequests();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-process-deletion]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const targetUid = btn.dataset.adminProcessDeletion || '';
      if (!targetUid || !state.fb.profile) return;
      const confirmed = window.confirm(
        ui(
          `Permanently delete all cloud data for ${targetUid} (vault, tests, progress, bookmarks, notes, profile)?`,
          `${targetUid} का सारा क्लाउड डेटा (वॉल्ट, टेस्ट, प्रगति, बुकमार्क, नोट्स, प्रोफ़ाइल) स्थायी रूप से हटाएं?`,
        ),
      );
      if (!confirmed) return;
      state.fb.adminDeletionBusyUid = targetUid;
      state.fb.adminDeletionStatus = '';
      renderApp();
      try {
        const { processDataDeletionRequest } = await import('../services/adminInspectorService');
        const res = await processDataDeletionRequest({
          callerProfile: state.fb.profile,
          targetUid,
        });
        state.fb.adminDeletionStatus = ui(
          `✓ Deletion completed (${res.deletedDocs} docs removed).`,
          `✓ डेटा डिलीशन पूरा हुआ (${res.deletedDocs} दस्तावेज़ हटाए गए)।`,
        );
        await loadAdminDeletionRequests();
      } catch (err) {
        state.fb.adminDeletionStatus = formatFirestoreErrorForUser(
          err,
          'Deletion failed — request kept in processing for retry.',
          state.settings.studyMedium === 'en' ? 'en' : 'hi',
        );
      } finally {
        state.fb.adminDeletionBusyUid = '';
        renderApp();
      }
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-reject-deletion]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const targetUid = btn.dataset.adminRejectDeletion || '';
      if (!targetUid || !state.fb.profile) return;
      state.fb.adminDeletionBusyUid = targetUid;
      state.fb.adminDeletionStatus = '';
      renderApp();
      try {
        const { rejectDataDeletionRequest } = await import('../services/adminInspectorService');
        await rejectDataDeletionRequest({
          callerProfile: state.fb.profile,
          targetUid,
        });
        state.fb.adminDeletionStatus = ui('Request marked as rejected.', 'अनुरोध अस्वीकृत चिह्नित किया गया।');
        await loadAdminDeletionRequests();
      } catch (err) {
        state.fb.adminDeletionStatus = formatFirestoreErrorForUser(
          err,
          'Failed to reject deletion request.',
          state.settings.studyMedium === 'en' ? 'en' : 'hi',
        );
      } finally {
        state.fb.adminDeletionBusyUid = '';
        renderApp();
      }
    });
  });
  document.getElementById('btnPublishContentToR2')?.addEventListener('click', async () => {
    const key = ((document.getElementById('inpCdnPublishKey') as HTMLInputElement | null)?.value || '').trim();
    const fileInput = document.getElementById('fileCdnPublishAsset') as HTMLInputElement | null;
    const file = fileInput?.files?.[0];
    if (!key || !file) {
      state.fb.contentCdnStatus = 'Provide an R2 object key and select a PDF or JSON file.';
      renderApp();
      return;
    }
    const shouldBump = (document.getElementById('chkCdnBumpVersion') as HTMLInputElement | null)?.checked !== false;
    state.fb.contentCdnBusy = true;
    state.fb.contentCdnStatus = `Publishing ${key} (${(file.size / 1024).toFixed(1)} KB)...`;
    renderApp();
    try {
      const out = await publishContentToCloudflare({
        path: key,
        content: file,
        contentType: file.type || (key.endsWith('.pdf') ? 'application/pdf' : 'application/json'),
      });
      let updatedCfg = getContentCdnConfigSync();
      if (shouldBump && updatedCfg.contentVersion) {
        updatedCfg = await saveContentCdnConfig({
          contentVersion: updatedCfg.contentVersion,
          lastPublishedKeys: updatedCfg.lastPublishedKeys,
        }).catch(() => updatedCfg);
      }
      state.fb.contentCdnConfig = updatedCfg;
      state.fb.contentCdnStatus = `✓ ${out.message} (${out.url})`;
    } catch (err) {
      state.fb.contentCdnStatus = `Publish failed: ${formatFirestoreErrorForUser(err, 'Publish failed.')}`;
    } finally {
      state.fb.contentCdnBusy = false;
      renderApp();
    }
  });
  document.getElementById('switchVaultDiagnosticConsent')?.addEventListener('change', async (ev) => {
    const profile = state.fb.profile;
    if (!profile) return;
    const checkbox = ev.currentTarget as HTMLInputElement;
    const granted = Boolean(checkbox.checked);
    checkbox.disabled = true;
    try {
      await saveDiagnosticConsentToMaster(profile.uid, granted);
      await syncVaultDiagnosticConsent(profile.uid, granted).catch(() => false);
      if (state.fb.profile && state.fb.profile.uid === profile.uid) {
        state.fb.profile = {
          ...state.fb.profile,
          diagnosticConsent: granted,
          diagnosticConsentUpdatedAt: new Date().toISOString(),
        };
      }
      state.fb.vaultSyncToast = granted
        ? ui('Diagnostic support consent enabled for verified admins.', 'एडमिन सपोर्ट डायग्नोस्टिक अनुमति सक्रिय हो गई।')
        : ui('Diagnostic support consent turned off — vault data is anonymized.', 'डायग्नोस्टिक अनुमति बंद — वॉल्ट डेटा अब गुमनाम है।');
    } catch (err) {
      checkbox.checked = !granted;
      state.fb.vaultSyncToast = err instanceof Error ? err.message : String(err);
    } finally {
      renderApp();
    }
  });
  document.getElementById('btnSettingsExportVaultJson')?.addEventListener('click', () => {
    const payload = buildCurrentVaultPushPayload();
    const snap: StudentVaultSnapshot = payload
      ? {
          storageMode: payload.storageMode,
          projectId: state.fb.profile?.personalFirebaseConfig?.projectId || state.fb.profile?.vaultProjectId || null,
          connected: true,
          lastSyncedAt: new Date().toISOString(),
          streakDays: payload.streakDays,
          avgScorePct: payload.avgScorePct,
          testsCompleted: payload.testHistory.length,
          dailyGoalQ: payload.dailyGoalQ,
          completedChapters: payload.completedChapters,
          testHistory: payload.testHistory,
          focusLogs: payload.focusLogs,
          bookmarks: payload.bookmarks,
        }
      : state.fb.vaultSnapshot;
    const json = exportVaultBackupJson(snap);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bseb-study-vault-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    state.fb.vaultSyncToast = ui('Vault backup JSON exported!', 'वॉल्ट बैकअप JSON डाउनलोड हो गया!');
    renderApp();
  });
  const hiddenImport = document.getElementById('hiddenVaultBackupImportInput') as HTMLInputElement | null;
  document.getElementById('btnSettingsImportVaultJson')?.addEventListener('click', () => {
    hiddenImport?.click();
  });
  hiddenImport?.addEventListener('change', async () => {
    const file = hiddenImport.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseVaultBackupJson(text);
      absorbRemoteVaultSnapshotIntoAppState({ ...parsed, storageMode: 'cloud_sync' });
      queueFirebaseVaultSync();
      state.fb.vaultSyncToast = ui('Study vault backup restored & synced!', 'स्टडी वॉल्ट बैकअप रिस्टोर व सिंक हुआ!');
    } catch {
      state.fb.vaultSyncToast = ui('Invalid study vault backup file.', 'अमान्य स्टडी वॉल्ट बैकअप फ़ाइल।');
    } finally {
      hiddenImport.value = '';
      renderApp();
    }
  });
}
