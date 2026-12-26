import type { AppState, TopBarSheetId } from '../../main';
import type { NativeAndroidBridge } from '../../services/nativeBridge';
import type { ActiveLanguageSubject, StoredSettings, SubjectFull, ThemeMode } from '@shared/types/appTypes';
import type { OfficialEbooksCatalog } from '@shared/data/examCalendarData';
import type { NoticeCategoryFilter } from '@shared/data/noticeSyncManager';
import type { PdfViewerHostAdapter } from '@shared/utils/pdfViewerShared';
import { noticeSyncManager } from '@shared/data/noticeSyncManager';
import { GITHUB_RELEASES_WEB_URL } from '../../services/appDownloadService';
import { saveSelectedTrackId } from '../abhyasBrand';
import { saveStudentIdentity } from '@shared/data/communitySync';
import {
  normalizeClassLevel,
} from '@shared/utils/subjectScopeShared';
import {
  normalizeProfileBoard,
  normalizeProfileGoalCategory,
  normalizeProfileStream,
  pickDefaultTrackForProfile,
  resolveSubjectsForStream,
} from '@shared/utils/profileBuilderShared';
import { normalizeThemeMode } from '@shared/utils/themeRegistry';
import {
  formatFirestoreErrorForUser,
  recordGuardianConsentOnProfile,
  submitDataDeletionRequest,
} from '../../services/masterFirebase';
import {
  buildManualGlitchDraft,
  clearPendingNativeCrashOnDevice,
  submitCrashReportToMasterVault,
} from '../../services/crashReporterService';
import { bindInAppPdfModalEventsShared } from '@shared/utils/pdfViewerShared';
import type { AppFeatureId } from '../../services/featureControlService';

export interface ProfileAndSettingsEventsDeps {
  state: AppState;
  ui: (_en: string, _hi: string) => string;
  renderApp: () => void;
  openModal: (_modalId: TopBarSheetId) => void;
  openExclusiveOverlay: (_openFn: () => void) => void;
  closeAllTopBarSheets: () => void;
  bindBackdropClose: (_backdropId: string, _onClose: () => void) => void;
  closeStudentProfileModalsLoading: () => void;
  retryStudentProfileModalsModule: () => void;
  closeSettingsModalsLoading: () => void;
  retrySettingsModalsModule: () => void;
  triggerPinCountdownWidget: (_source: 'profile' | 'settings') => void;
  sanitizeEnabledSubjects: (
    _raw: unknown,
    _activeLang: ActiveLanguageSubject,
    _classLevel?: string,
    _board?: string,
  ) => string[];
  isSubjectEnabled: (_subjectId: string) => boolean;
  getVisibleSubjects: () => Array<{ id: string }>;
  getNativeBridge: () => NativeAndroidBridge | undefined;
  isNoticeAutofetchActive: () => boolean;
  loadOfficialNotices: (_force?: boolean) => Promise<void>;
  triggerCompletionPop: (_label: string) => void;
  applyDocumentTheme: (_mode: ThemeMode, _accentColor: string, _uiScale: number, _animate?: boolean) => void;
  cycleStudyReadingTheme: () => void;
  ensureSubjectLoaded: (_subjectId: string) => Promise<SubjectFull>;
  useEnglishFor: (_subjectId: string) => boolean;
  queueFirebaseVaultSync: () => void;
  saveSeenNoticeIds: (_ids: string[]) => void;
  isFeatureActive: (_featureId: AppFeatureId) => boolean;
  isEbooksCatalogLoaded: () => boolean;
  loadOfficialEbooksCatalog: () => Promise<OfficialEbooksCatalog | null>;
  openInAppPdfViewer: (_id: string, _title: string, _url: string) => Promise<void> | void;
  webPdfViewerAdapter: PdfViewerHostAdapter;
  getOverallChapterCompletionProgress: () => { completed: number; total: number; pct: number };
  saveDailyTargetPlan: (_plan: AppState['targetPlan']) => void;
  saveDownloadedEbooks: (_map: Record<string, boolean>) => void;
  saveSettings: (_s: StoredSettings) => void;
}

export function bindProfileAndSettingsEvents(deps: ProfileAndSettingsEventsDeps): void {
  const {
    state,
    ui,
    renderApp,
    openModal,
    openExclusiveOverlay,
    closeAllTopBarSheets,
    bindBackdropClose,
    closeStudentProfileModalsLoading,
    retryStudentProfileModalsModule,
    closeSettingsModalsLoading,
    retrySettingsModalsModule,
    triggerPinCountdownWidget,
    sanitizeEnabledSubjects,
    isSubjectEnabled,
    getVisibleSubjects,
    getNativeBridge,
    isNoticeAutofetchActive,
    loadOfficialNotices,
    triggerCompletionPop,
    applyDocumentTheme,
    cycleStudyReadingTheme,
    ensureSubjectLoaded,
    useEnglishFor,
    queueFirebaseVaultSync,
    saveSeenNoticeIds,
    isFeatureActive,
    isEbooksCatalogLoaded,
    loadOfficialEbooksCatalog,
    openInAppPdfViewer,
    webPdfViewerAdapter,
    getOverallChapterCompletionProgress,
    saveDailyTargetPlan,
    saveDownloadedEbooks,
    saveSettings,
  } = deps;

  // Dedicated Student Profile Modal events
  const closeStudentProfile = () => {
    state.profileModalOpen = false;
    renderApp();
  };
  document.getElementById('btnCloseStudentProfile')?.addEventListener('click', closeStudentProfile);
  document.getElementById('studentProfileBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeStudentProfile();
  });
  document.getElementById('btnCloseStudentProfileModalsLoading')?.addEventListener('click', closeStudentProfileModalsLoading);
  document.getElementById('btnRetryStudentProfileModalsModule')?.addEventListener('click', retryStudentProfileModalsModule);
  bindBackdropClose('studentProfileModalsLoadingBackdrop', closeStudentProfileModalsLoading);
  document.getElementById('btnProfileSwitchStudentView')?.addEventListener('click', () => {
    state.forceStudentProfileView = true;
    renderApp();
  });
  document.getElementById('btnProfileSwitchAdminView')?.addEventListener('click', () => {
    state.forceStudentProfileView = false;
    renderApp();
  });
  document.getElementById('btnProfileOpenAdminWorkspace')?.addEventListener('click', () => {
    openModal('admin');
  });
  document.querySelectorAll<HTMLButtonElement>('[data-pending-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.profileModalOpen = false;
      openModal('account');
    });
  });
  // Phone OTP verification (WhatsApp primary, SMS/email fallback).
  const otpStatusEl = () => document.getElementById('otpVerifyStatus');
  const otpPhoneValue = () =>
    (document.getElementById('inpOtpPhone') as HTMLInputElement | null)?.value || '';
  document.getElementById('btnSendWhatsappOtp')?.addEventListener('click', async () => {
    const st = otpStatusEl();
    if (!st) return;
    const svc = await import('../../services/otpVerificationService');
    const res = await svc.issueWhatsAppQuickVerifyToken(otpPhoneValue());
    if (!res.ok) {
      st.textContent = res.reason;
      return;
    }
    // 60-second resend timer on the send button itself.
    const waSendBtn = document.getElementById('btnSendWhatsappOtp') as HTMLButtonElement | null;
    if (waSendBtn) {
      let remaining = 60;
      const originalLabel = waSendBtn.textContent;
      waSendBtn.disabled = true;
      waSendBtn.textContent = `⏳ Resend in ${remaining}s`;
      const waTimer = window.setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
          window.clearInterval(waTimer);
          waSendBtn.disabled = false;
          waSendBtn.textContent = originalLabel;
        } else {
          waSendBtn.textContent = `⏳ Resend in ${remaining}s`;
        }
      }, 1000);
    }
    // Remote gateway first (webhook holds the Meta token server-side).
    const authSvc = await import('../../services/authConfigService');
    const authSettingsNow = state.fb.authSettings ?? (await authSvc.loadAuthSettings());
    if (authSettingsNow.whatsappOtpEnabled) {
      if (authSettingsNow.whatsappProvider === 'webhook') {
        const gatewaySent = await authSvc.deliverWhatsAppOtpViaGateway(
          authSettingsNow,
          otpPhoneValue(),
          res.token,
        );
        if (gatewaySent.ok) {
          st.textContent = `💬 WhatsApp OTP bhej diya gaya — token ${res.token} enter karein (10 min valid).`;
          return;
        }
      } else {
        const { sendWhatsAppOtpViaWorker } = await import('../../services/otpService');
        const workerSent = await sendWhatsAppOtpViaWorker(otpPhoneValue(), res.token, {
          phoneNumberId: authSettingsNow.whatsappPhoneNumberId,
          templateName: authSettingsNow.whatsappTemplateName,
        });
        if (workerSent.ok) {
          st.textContent = `💬 WhatsApp OTP Worker se bhej diya gaya — token ${res.token} enter karein (10 min valid).`;
          return;
        }
      }
    }
    // Fallback: zero-cost wa.me deep-link when Worker/gateway is unconfigured or unreachable.
    // Note: localStorage OTP verified flags never gate anything sensitive.
    window.open(res.deepLink, '_blank');
    st.textContent = `💬 WhatsApp Quick-Verify khul gaya — token bhej kar wapas aake token ${res.token} enter karein (10 min valid).`;
  });
  document.getElementById('btnSendSmsOtp')?.addEventListener('click', async () => {
    const st = otpStatusEl();
    if (!st) return;
    const { issueSmsEmailOtp } = await import('../../services/otpVerificationService');
    const res = await issueSmsEmailOtp(otpPhoneValue());
    if (!res.ok) {
      st.textContent = res.reason;
      return;
    }
    if (res.smsLink) window.location.href = res.smsLink;
    st.textContent = '📩 SMS/Email OTP तैयार है (10 मिनट मान्य)। SMS composer open हुआ है।';
  });
  document.getElementById('btnVerifyPhoneOtp')?.addEventListener('click', async () => {
    const st = otpStatusEl();
    if (!st) return;
    const code = (document.getElementById('inpOtpCode') as HTMLInputElement | null)?.value || '';
    const { verifyOtp, describeOtpVerifyFailure } = await import(
      '../../services/otpVerificationService'
    );
    const vr = await verifyOtp(otpPhoneValue(), code);
    st.textContent = vr.ok
      ? `✓ Phone verified: ${vr.phone}`
      : describeOtpVerifyFailure(vr);
  });
  document.getElementById('btnSendEmailOtp')?.addEventListener('click', async () => {
    const st = otpStatusEl();
    if (!st) return;
    const email =
      (document.getElementById('inpOtpEmail') as HTMLInputElement | null)?.value || '';
    const svc = await import('../../services/otpVerificationService');
    const res = await svc.issueEmailOtp(email);
    if (!res.ok) {
      st.textContent = res.reason;
      return;
    }
    window.location.href = svc.buildEmailOtpLink(email, res.code);
    st.textContent = '📧 Email OTP तैयार है (10 मिनट मान्य)। Mail app खुल गया है।';
  });
  document.getElementById('btnVerifyEmailOtp')?.addEventListener('click', async () => {
    const st = otpStatusEl();
    if (!st) return;
    const email =
      (document.getElementById('inpOtpEmail') as HTMLInputElement | null)?.value || '';
    const code = (document.getElementById('inpOtpCode') as HTMLInputElement | null)?.value || '';
    const { verifyEmailOtp, describeOtpVerifyFailure } = await import(
      '../../services/otpVerificationService'
    );
    const vr = await verifyEmailOtp(email, code);
    if (vr.ok) {
      try {
        localStorage.setItem('abhyasos.emailVerified.v1', '1');
      } catch {
        // storage unavailable
      }
      st.textContent = `✓ Email verified: ${vr.phone}`;
    } else {
      st.textContent = describeOtpVerifyFailure(vr);
    }
  });
  const otpEmailValue = () =>
    (document.getElementById('inpOtpEmail') as HTMLInputElement | null)?.value || '';
  const issueEmailOtpToStatus = async () => {
    const st = otpStatusEl();
    if (!st) return;
    const svc = await import('../../services/otpVerificationService');
    const res = await svc.issueEmailOtp(otpEmailValue());
    if (!res.ok) {
      st.textContent = res.reason;
      return;
    }
    window.location.href = svc.buildEmailOtpLink(otpEmailValue(), res.code);
    st.textContent = '📧 Email OTP तैयार है (10 मिनट मान्य)।';
  };
  document.getElementById('btnResendEmailOtp')?.addEventListener('click', () => {
    void issueEmailOtpToStatus();
  });
  document.getElementById('btnForgotPassword')?.addEventListener('click', async () => {
    const st = otpStatusEl();
    if (!st) return;
    const email = otpEmailValue().trim();
    if (!email) {
      st.textContent = 'Pehle email address dalo.';
      return;
    }
    try {
      const { masterAuth } = await import('../../services/masterFirebase');
      if (!masterAuth) throw new Error('auth unavailable');
      const { sendPasswordResetEmail } = await import('firebase/auth');
      await sendPasswordResetEmail(masterAuth, email);
      st.textContent = `✓ Password reset email ${email} par bhej diya gaya.`;
    } catch {
      st.textContent = 'Password reset nahi ja paya — email check karke dobara try karo.';
    }
  });
  const runEmailPasswordAuth = async (signUp: boolean) => {
    const st = otpStatusEl();
    if (!st) return;
    const email = otpEmailValue().trim();
    const password =
      (document.getElementById('inpAuthPassword') as HTMLInputElement | null)?.value || '';
    if (!email || password.length < 6) {
      st.textContent = 'Valid email aur kam-se-kam 6 character ka password dalo.';
      return;
    }
    try {
      const { masterAuth } = await import('../../services/masterFirebase');
      if (!masterAuth) throw new Error('auth unavailable');
      const fbAuth = await import('firebase/auth');
      const cred = signUp
        ? await fbAuth.createUserWithEmailAndPassword(masterAuth, email, password)
        : await fbAuth.signInWithEmailAndPassword(masterAuth, email, password);
      st.textContent = `✓ ${signUp ? 'Account ban gaya' : 'Signed in'}: ${cred.user.email || email}`;
    } catch {
      st.textContent = signUp
        ? 'Sign-up fail — email/password check karo.'
        : 'Sign-in fail — credentials ya network check karo.';
    }
  };
  document.getElementById('btnEmailPasswordSignIn')?.addEventListener('click', () => {
    void runEmailPasswordAuth(false);
  });
  document.getElementById('btnEmailPasswordSignUp')?.addEventListener('click', () => {
    void runEmailPasswordAuth(true);
  });
  document.getElementById('btnResendVerification')?.addEventListener('click', async () => {
    const st = otpStatusEl();
    if (!st) return;
    try {
      const { masterAuth } = await import('../../services/masterFirebase');
      const currentUser = masterAuth?.currentUser;
      if (currentUser) {
        const { sendEmailVerification } = await import('firebase/auth');
        await sendEmailVerification(currentUser);
        st.textContent = `✓ Verification email ${currentUser.email || ''} par dobara bhej diya.`;
        return;
      }
    } catch {
      // fall through to email OTP resend below
    }
    void issueEmailOtpToStatus();
  });
  const profNameInput = document.getElementById('inputProfileStudentName') as HTMLInputElement | null;
  if (profNameInput) {
    profNameInput.addEventListener('input', () => {
      state.profileDraft.studentName = profNameInput.value.slice(0, 48);
    });
  }
  document.querySelectorAll<HTMLButtonElement>('[data-profile-avatar]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.profileDraft.studentAvatar = btn.dataset.profileAvatar || 'scholar';
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-profile-score]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sc = Number(btn.dataset.profileScore || 90);
      if ([75, 85, 90, 95].includes(sc)) {
        state.profileDraft.targetBoardScore = sc;
        renderApp();
      }
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-profile-medium]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.profileDraft.studyMedium = btn.dataset.profileMedium === 'en' ? 'en' : 'hi';
      renderApp();
    });
  });
  const profDistSel = document.getElementById('selectProfileDistrict') as HTMLSelectElement | null;
  if (profDistSel) {
    profDistSel.addEventListener('change', () => {
      state.profileDraft.studentDistrict = profDistSel.value || 'Patna';
    });
  }
  document.querySelectorAll<HTMLButtonElement>('[data-profile-goalcat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const goal = normalizeProfileGoalCategory(btn.dataset.profileGoalcat);
      state.profileDraft.goalCategory = goal;
      state.profileDraft.targetTrackId = pickDefaultTrackForProfile(
        goal,
        normalizeProfileBoard(state.profileDraft.board),
        normalizeClassLevel(state.profileDraft.classLevel),
      );
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-profile-board]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextBoard = normalizeProfileBoard(btn.dataset.profileBoard);
      state.profileDraft.board = nextBoard;
      state.profileDraft.board11 = nextBoard === 'BSEB' ? 'BSEB' : 'CBSE';
      state.profileDraft.enabledSubjects = resolveSubjectsForStream({
        classLevel: state.profileDraft.classLevel,
        board: nextBoard,
        stream: normalizeProfileStream(state.profileDraft.stream),
        activeLanguage: state.profileDraft.activeLanguageSubject,
        customSubjects: state.profileDraft.enabledSubjects,
      });
      if (state.profileDraft.goalCategory === 'board') {
        state.profileDraft.targetTrackId = pickDefaultTrackForProfile(
          'board',
          nextBoard,
          normalizeClassLevel(state.profileDraft.classLevel),
        );
      }
      renderApp();
    });
  });
  document.getElementById('selectProfileTrack')?.addEventListener('change', (ev) => {
    state.profileDraft.targetTrackId = (ev.currentTarget as HTMLSelectElement).value || 'bseb_science';
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-profile-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const lang: ActiveLanguageSubject = btn.dataset.profileLang === 'urdu' ? 'urdu' : 'hindi';
      state.profileDraft.activeLanguageSubject = lang;
      state.profileDraft.enabledSubjects = resolveSubjectsForStream({
        classLevel: state.profileDraft.classLevel,
        board: state.profileDraft.board,
        stream: normalizeProfileStream(state.profileDraft.stream),
        activeLanguage: lang,
        customSubjects: state.profileDraft.enabledSubjects,
      });
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-profile-stream]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const st = normalizeProfileStream(btn.dataset.profileStream);
      state.profileDraft.stream = st;
      state.profileDraft.enabledSubjects = resolveSubjectsForStream({
        classLevel: state.profileDraft.classLevel,
        board: state.profileDraft.board,
        stream: st,
        activeLanguage: state.profileDraft.activeLanguageSubject,
        customSubjects: state.profileDraft.enabledSubjects,
      });
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-profile-class]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextClass = normalizeClassLevel(btn.dataset.profileClass);
      state.profileDraft.classLevel = nextClass;
      // Remap the CURRENT selection to the new class (keeps extra subjects like
      // Social Science/Sanskrit) instead of resetting to the stream list.
      state.profileDraft.enabledSubjects = resolveSubjectsForStream({
        classLevel: nextClass,
        board: state.profileDraft.board,
        stream: 'custom',
        activeLanguage: state.profileDraft.activeLanguageSubject,
        customSubjects: state.profileDraft.enabledSubjects,
      });
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-profile-sub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sid = btn.dataset.profileSub || '';
      if (!sid) return;
      const cur = new Set(state.profileDraft.enabledSubjects);
      if (cur.has(sid)) {
        if (cur.size > 1) cur.delete(sid);
      } else {
        cur.add(sid);
      }
      state.profileDraft.stream = 'custom';
      state.profileDraft.enabledSubjects = Array.from(cur);
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-profile-goal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const g = Number(btn.dataset.profileGoal || 25);
      if ([15, 25, 40, 60].includes(g)) {
        state.profileDraft.dailyTargetGoal = g;
        renderApp();
      }
    });
  });
  document.getElementById('btnProfilePinWidget')?.addEventListener('click', () => {
    triggerPinCountdownWidget('profile');
  });
  document.getElementById('btnProfileOpenSettings')?.addEventListener('click', () => {
    closeAllTopBarSheets();
    state.settingsModalOpen = true;
    renderApp();
  });
  document.getElementById('btnSaveStudentProfile')?.addEventListener('click', () => {
    const d = state.profileDraft;
    const cleanName = d.studentName.trim().slice(0, 48) || 'Student';
    const cleanDist = (d.studentDistrict || 'Patna').trim();
    const langSub: ActiveLanguageSubject = d.activeLanguageSubject === 'urdu' ? 'urdu' : 'hindi';
    const normCls = normalizeClassLevel(d.classLevel);
    const normBrd = normalizeProfileBoard(d.board);
    const normGoal = normalizeProfileGoalCategory(d.goalCategory);
    const normStream = normalizeProfileStream(d.stream);
    state.settings.classLevel = normCls;
    state.settings.board = normBrd;
    state.settings.board11 = normBrd === 'BSEB' ? 'BSEB' : 'CBSE';
    state.settings.board12 = normBrd === 'CBSE' ? 'CBSE' : 'BSEB';
    state.settings.goalCategory = normGoal;
    state.settings.stream = normStream;
    state.settings.targetTrackId = d.targetTrackId || state.activeTrackId;
    state.activeTrackId = saveSelectedTrackId(state.settings.targetTrackId);
    const enabled = sanitizeEnabledSubjects(d.enabledSubjects, langSub, state.settings.classLevel, state.settings.board11);
    state.settings.studentName = cleanName;
    state.settings.studentAvatar = d.studentAvatar || 'scholar';
    state.settings.targetBoardScore = d.targetBoardScore || 90;
    state.settings.studyMedium = d.studyMedium;
    state.settings.activeLanguageSubject = langSub;
    state.settings.enabledSubjects = enabled;
    state.settings.dailyTargetGoal = d.dailyTargetGoal || 25;
    state.targetDailyGoal = state.settings.dailyTargetGoal;
    const snappedQ = ([15, 25, 40, 60].includes(state.settings.dailyTargetGoal) ? state.settings.dailyTargetGoal : 25) as 15 | 25 | 40 | 60;
    state.targetPlan = {
      ...state.targetPlan,
      questionsGoal: snappedQ,
      pacePreset: snappedQ >= 40 ? 'topper' : snappedQ <= 15 ? 'sprint' : 'standard',
    };
    saveDailyTargetPlan(state.targetPlan);
    if (!isSubjectEnabled(state.activeSubjectId)) {
      const firstVisible = getVisibleSubjects()[0]?.id;
      state.activeSubjectId = firstVisible || enabled[0] || 'biology';
      state.qrSubjectId = state.activeSubjectId;
      state.boardSubId = state.activeSubjectId;
      state.builderSubjectId = state.activeSubjectId;
      state.pyqSubjectId = state.activeSubjectId;
      state.testHubSubjectId = state.activeSubjectId;
    }
    saveSettings(state.settings);
    saveStudentIdentity(cleanName, cleanDist);
    try {
      localStorage.setItem(
        'abhyasos.onboardingBoardClass.v1',
        JSON.stringify({
          goalCategory: normGoal,
          board: normBrd,
          classLevel: normCls,
          stream: normStream,
          targetTrackId: state.activeTrackId,
        }),
      );
    } catch {
      // ignore storage error
    }
    const bridge = getNativeBridge();
    try {
      bridge?.setStudentName?.(cleanName);
      bridge?.setTargetBoardScore?.(state.settings.targetBoardScore);
      bridge?.applyOnboardingWizardJson?.(
        JSON.stringify({
          studentName: cleanName,
          studentDistrict: cleanDist,
          studentAvatar: state.settings.studentAvatar,
          studyMedium: state.settings.studyMedium,
          activeLanguageSubject: langSub,
          goalCategory: normGoal,
          board: normBrd,
          classLevel: normCls,
          stream: normStream,
          targetTrackId: state.activeTrackId,
          targetBoardScore: state.settings.targetBoardScore,
          dailyTargetGoal: state.settings.dailyTargetGoal,
          enabledSubjects: enabled,
        }),
      );
    } catch {
      // ignore bridge error
    }
    if (isNoticeAutofetchActive()) {
      void loadOfficialNotices(false);
    } else {
      state.notices = [];
      noticeSyncManager.stopBackgroundPolling();
    }
    state.profileModalOpen = false;
    triggerCompletionPop(ui(`✓ Profile saved (Class ${normCls} · ${normBrd})!`, `✓ प्रोफ़ाइल सहेजी गई (कक्षा ${normCls} · ${normBrd})!`));
    renderApp();
  });

  document.getElementById('btnOpenSettings')?.addEventListener('click', () => {
    state.settingsModalOpen = true;
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-quick-cycle-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      cycleStudyReadingTheme();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-quick-open-settings]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openExclusiveOverlay(() => {
        state.settingsModalOpen = true;
      });
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-quick-open-notices]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openExclusiveOverlay(() => {
        state.noticesDrawerOpen = true;
      });
      void loadOfficialNotices(false);
    });
  });

  // Share APK Modal Events
  const closeShareApk = () => {
    state.shareApkModalOpen = false;
    renderApp();
  };
  document.getElementById('btnCloseShareApkModal')?.addEventListener('click', closeShareApk);
  bindBackdropClose('shareApkModalBackdrop', closeShareApk);
  document.getElementById('btnSettingsShareApk')?.addEventListener('click', () => {
    openExclusiveOverlay(() => {
      state.shareApkStatusText = '';
      state.shareApkModalOpen = true;
    });
  });
  document.getElementById('btnWebNativeShareApk')?.addEventListener('click', async () => {
    const shareUrl = state.latestRelease?.apkDownloadUrl || GITHUB_RELEASES_WEB_URL;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'AbhyasOS — Class 12 Offline APK',
          text: 'Download AbhyasOS (Science & Entrance OS — NCERT Notes, PYQs, Expected Questions & CBT Tests APK):',
          url: shareUrl,
        });
        state.shareApkStatusText = ui('Share sheet opened!', 'शेयर शीट खुल गई!');
      } catch {
        // user cancelled share
      }
    } else if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(shareUrl);
      state.shareApkStatusText = ui('APK release link copied to clipboard!', 'APK लिंक क्लिपबोर्ड पर कॉपी हो गया!');
    }
    renderApp();
  });
  document.getElementById('btnWebCopyApkLink')?.addEventListener('click', async () => {
    const shareUrl = state.latestRelease?.apkDownloadUrl || GITHUB_RELEASES_WEB_URL;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        state.shareApkStatusText = ui('Official APK link copied!', 'आधिकारिक APK लिंक कॉपी हो गया!');
      } else {
        state.shareApkStatusText = shareUrl;
      }
    } catch {
      state.shareApkStatusText = shareUrl;
    }
    renderApp();
  });

  // Settings Modal Events (Theme Selector, Study Prefs, Manual GitHub Release Check)
  const closeSettings = () => {
    state.settingsModalOpen = false;
    renderApp();
  };
  document.getElementById('btnCloseSettingsModal')?.addEventListener('click', closeSettings);
  document.querySelectorAll<HTMLElement>('.settings-modal .settings-card').forEach((card) => {
    const head = card.querySelector('.settings-card-head');
    if (!head || head.querySelector('.settings-collapse-btn')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'settings-collapse-btn';
    btn.textContent = '▾';
    btn.setAttribute('aria-expanded', 'true');
    btn.setAttribute('aria-label', ui('Collapse section', 'सेक्शन समेटें'));
    btn.addEventListener('click', () => {
      const collapsed = card.classList.toggle('settings-collapsed');
      btn.textContent = collapsed ? '▸' : '▾';
      btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      btn.setAttribute('aria-label', collapsed ? ui('Expand section', 'सेक्शन खोलें') : ui('Collapse section', 'सेक्शन समेटें'));
    });
    head.appendChild(btn);
  });
  document.getElementById('settingsModalBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeSettings();
  });
  document.getElementById('btnCloseSettingsModalsLoading')?.addEventListener('click', closeSettingsModalsLoading);
  document.getElementById('btnRetrySettingsModalsModule')?.addEventListener('click', retrySettingsModalsModule);
  bindBackdropClose('settingsModalsLoadingBackdrop', closeSettingsModalsLoading);
  document.querySelectorAll<HTMLButtonElement>('[data-toggle-settings-dd]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.toggleSettingsDd as 'theme' | 'medium' | 'subjects' | 'evaluator' | 'target' | 'track';
      state.settingsDropdownOpen = state.settingsDropdownOpen === target ? null : target;
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-def-evaluator]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.settings.subjectiveEvaluator = 'rubric';
      state.settingsDropdownOpen = null;
      saveSettings(state.settings);
      state.settingsToastText = ui('2M/5M Evaluator set to NCERT Rubric (0 MB).', '2M/5M मूल्यांकन: NCERT रुब्रिक (0 MB) सक्रिय।');
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-theme-pill]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextMode = normalizeThemeMode(btn.dataset.themePill);
      state.settings.themeMode = nextMode;
      saveSettings(state.settings);
      applyDocumentTheme(nextMode, state.settings.accentColor, state.settings.uiScale, true);
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-accent-pick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.settings.accentColor = btn.dataset.accentPick || '';
      saveSettings(state.settings);
      applyDocumentTheme(state.settings.themeMode, state.settings.accentColor, state.settings.uiScale);
      renderApp();
    });
  });
  document.getElementById('inputCustomAccent')?.addEventListener('input', (e) => {
    const val = (e.currentTarget as HTMLInputElement).value;
    if (/^#[0-9a-fA-F]{6}$/.test(val)) {
      state.settings.accentColor = val;
      saveSettings(state.settings);
      applyDocumentTheme(state.settings.themeMode, val, state.settings.uiScale);
    }
  });
  document.getElementById('inputCustomAccent')?.addEventListener('change', () => {
    renderApp();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-ui-scale]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextScale = Number(btn.dataset.uiScale || 1);
      state.settings.uiScale = [0.9, 1, 1.12, 1.25].includes(nextScale) ? nextScale : 1;
      saveSettings(state.settings);
      applyDocumentTheme(state.settings.themeMode, state.settings.accentColor, state.settings.uiScale);
      renderApp();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-def-medium]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.settings.studyMedium = btn.dataset.defMedium === 'en' ? 'en' : 'hi';
      state.settingsDropdownOpen = null;
      saveSettings(state.settings);
      state.qrMatch = null;
      renderApp();
    });
  });
  document.querySelectorAll<HTMLInputElement>('.settings-sub-check').forEach((cb) => {
    cb.addEventListener('change', async () => {
      const subId = cb.value;
      const current = new Set(state.settings.enabledSubjects);
      if (cb.checked) {
        current.add(subId);
      } else {
        if (current.size <= 1) {
          cb.checked = true;
          state.settingsToastText = ui('Keep at least 1 subject active.', 'कम से कम 1 विषय सक्रिय रखें।');
          renderApp();
          return;
        }
        current.delete(subId);
      }
      state.settings.enabledSubjects = Array.from(current);
      if (current.has('urdu') && !current.has('hindi')) {
        state.settings.activeLanguageSubject = 'urdu';
      } else if (current.has('hindi') && !current.has('urdu')) {
        state.settings.activeLanguageSubject = 'hindi';
      }
      const fallbackSub = state.settings.enabledSubjects[0] || 'biology';
      if (!current.has(state.settings.defaultSubjectId)) state.settings.defaultSubjectId = fallbackSub;
      if (!current.has(state.builderSubjectId)) {
        state.builderSubjectId = fallbackSub;
        state.builderSelectedChapters.clear();
      }
      if (!current.has(state.qrSubjectId)) {
        state.qrSubjectId = fallbackSub;
        state.qrChapterId = 1;
        state.qrSelectedChapters.clear();
        state.qrMatch = null;
      }
      if (!current.has(state.boardSubId)) state.boardSubId = fallbackSub;
      if (!current.has(state.pyqSubjectId)) state.pyqSubjectId = fallbackSub;
      if (!current.has(state.activeSubjectId)) {
        state.activeSubjectId = fallbackSub;
        const loaded = await ensureSubjectLoaded(fallbackSub);
        state.activeChapterId = loaded.chapters[0]?.id || 1;
        state.activeUnitId = loaded.units[0]?.id || '';
      }
      state.practiceSetsCatalogCache = null;
      state.settingsToastText = '';
      saveSettings(state.settings);
      renderApp();
    });
  });
  // Manual & Automatic Crash / Glitch Reporter + Quick Topic Pin + Saved Bookmarks Drawer + Exam Day Checklist
  document.getElementById('btnSettingsOpenGlitchReporter')?.addEventListener('click', () => {
    state.settingsModalOpen = false;
    state.crashModalDraft = buildManualGlitchDraft(`${state.tab}/${state.activeSubjectId || 'home'}`);
    state.crashUserNote = '';
    state.crashSubmitFeedback = '';
    state.crashModalOpen = true;
    renderApp();
  });
  document.getElementById('btnSettingsRequestDeletion')?.addEventListener('click', async () => {
    const profile = state.fb.profile;
    if (!profile || state.fb.deletionRequestBusy) return;
    const confirmed = window.confirm(
      ui(
        'Request permanent deletion of your cloud account & data? Scope: cloud profile, vault sync, test history, chapter progress, bookmarks, focus logs, feature grants, and published topper notes. Local offline notes on this device are not deleted.',
        'क्या आप अपने क्लाउड खाते व डेटा को स्थायी रूप से हटाने का अनुरोध भेजना चाहते हैं? इसमें क्लाउड प्रोफ़ाइल, वॉल्ट, टेस्ट इतिहास, प्रगति, बुकमार्क, फ़ोकस लॉग व टॉपर नोट्स शामिल हैं।',
      ),
    );
    if (!confirmed) return;
    state.fb.deletionRequestBusy = true;
    state.fb.deletionRequestStatus = '';
    renderApp();
    try {
      const req = await submitDataDeletionRequest({
        uid: profile.uid,
        email: profile.email,
        name: profile.name,
      });
      state.fb.ownDeletionRequest = req;
      state.fb.deletionRequestStatus = ui(
        '✓ Deletion request submitted. Admin will process it shortly.',
        '✓ डिलीशन अनुरोध सबमिट हो गया। एडमिन शीघ्र प्रक्रिया करेगा।',
      );
    } catch (err) {
      state.fb.deletionRequestStatus = formatFirestoreErrorForUser(
        err,
        'Could not submit deletion request.',
        state.settings.studyMedium === 'en' ? 'en' : 'hi',
      );
    } finally {
      state.fb.deletionRequestBusy = false;
      renderApp();
    }
  });
  document.getElementById('chkExistingGuardianConsent')?.addEventListener('change', (ev) => {
    state.fb.guardianConsentChecked = Boolean((ev.currentTarget as HTMLInputElement).checked);
    const btn = document.getElementById('btnConfirmExistingGuardianConsent') as HTMLButtonElement | null;
    if (btn) btn.disabled = !state.fb.guardianConsentChecked || state.fb.guardianPromptSaving;
  });
  document.getElementById('btnConfirmExistingGuardianConsent')?.addEventListener('click', async () => {
    const profile = state.fb.profile;
    if (!profile || !state.fb.guardianConsentChecked || state.fb.guardianPromptSaving) return;
    state.fb.guardianPromptSaving = true;
    state.fb.guardianPromptError = '';
    renderApp();
    try {
      await recordGuardianConsentOnProfile(profile.uid);
      profile.guardianConsentAt = new Date().toISOString();
      profile.consentMethod = 'self_attestation_v1';
    } catch (err) {
      state.fb.guardianPromptError = formatFirestoreErrorForUser(
        err,
        'Could not save consent — please retry.',
        state.settings.studyMedium === 'en' ? 'en' : 'hi',
      );
    } finally {
      state.fb.guardianPromptSaving = false;
      renderApp();
    }
  });
  document.getElementById('btnCrashBannerOpenModal')?.addEventListener('click', () => {
    state.crashModalDraft = state.crashBannerDraft || buildManualGlitchDraft(`${state.tab}/${state.activeSubjectId || 'home'}`);
    state.crashUserNote = '';
    state.crashSubmitFeedback = '';
    state.crashModalOpen = true;
    renderApp();
  });
  document.getElementById('btnCrashBannerDismiss')?.addEventListener('click', () => {
    if (state.crashBannerDraft?.source === 'android_native') {
      clearPendingNativeCrashOnDevice();
    }
    state.crashBannerDraft = null;
    renderApp();
  });
  const closeCrashModal = () => {
    state.crashModalOpen = false;
    state.crashSubmitFeedback = '';
    renderApp();
  };
  document.getElementById('btnCloseCrashModal')?.addEventListener('click', closeCrashModal);
  document.getElementById('btnCloseCrashModalSecondary')?.addEventListener('click', closeCrashModal);
  document.getElementById('crashModalBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeCrashModal();
  });
  const txtCrashNote = document.getElementById('txtCrashUserNote') as HTMLTextAreaElement | null;
  txtCrashNote?.addEventListener('input', () => {
    state.crashUserNote = txtCrashNote.value.slice(0, 600);
  });
  document.getElementById('btnSubmitCrashReport')?.addEventListener('click', async () => {
    if (state.crashSubmitting) return;
    const draft = state.crashModalDraft || buildManualGlitchDraft(`${state.tab}/${state.activeSubjectId || 'home'}`);
    state.crashSubmitting = true;
    state.crashSubmitFeedback = '';
    renderApp();
    try {
      const res = await submitCrashReportToMasterVault({
        draft,
        userNote: state.crashUserNote,
        profile: state.fb.profile,
      });
      state.crashSubmitFeedback = res.message;
      if (res.ok && !res.savedLocally) {
        state.crashBannerDraft = null;
        triggerCompletionPop(ui('✓ Crash log sent to Admin!', '✓ क्रैश लॉग एडमिन को भेज दिया गया!'));
        window.setTimeout(() => {
          state.crashModalOpen = false;
          renderApp();
        }, 1200);
      } else if (res.ok && res.savedLocally) {
        state.crashBannerDraft = null;
      }
    } finally {
      state.crashSubmitting = false;
      renderApp();
    }
  });

  // Quick Topic Bookmark / Pin toggle
  document.getElementById('btnPinActiveTopic')?.addEventListener('click', () => {
    const btn = document.getElementById('btnPinActiveTopic') as HTMLButtonElement | null;
    if (!btn) return;
    const subId = btn.dataset.pinSub || state.activeSubjectId;
    const chId = Number(btn.dataset.pinCh || state.activeChapterId);
    const topicIdx = Number(btn.dataset.pinTopicIdx || state.notesActiveTopicIdx || 0);
    const topicTitle = (btn.dataset.pinTopicTitle || `Topic ${topicIdx + 1}`).trim();
    const key = `${subId}:${chId}:${topicIdx}`;
    const existingIdx = state.pinnedTopics.findIndex((pt) => pt.key === key);
    if (existingIdx >= 0) {
      state.pinnedTopics.splice(existingIdx, 1);
      triggerCompletionPop(ui('Unpinned topic', 'टॉपिक अनपिन किया गया'));
    } else {
      const subObj = state.subjectCache.get(subId);
      const chObj = subObj?.chapters.find((c) => c.id === chId);
      state.pinnedTopics.unshift({
        key,
        subjectId: subId,
        subjectName: subObj ? (useEnglishFor(subId) ? subObj.nameEnglish : subObj.nameHindi) : subId,
        chapterId: chId,
        chapterTitle: chObj ? (useEnglishFor(subId) ? chObj.titleEnglish || chObj.titleHindi : chObj.titleHindi) : `Ch ${chId}`,
        topicIdx,
        topicTitle: topicTitle.slice(0, 120),
        savedAt: Date.now(),
      });
      state.pinnedTopics = state.pinnedTopics.slice(0, 60);
      triggerCompletionPop(ui('📌 Topic pinned for quick revision!', '📌 टॉपिक त्वरित रिवीज़न के लिए पिन हो गया!'));
    }
    try {
      localStorage.setItem('bseb_saarthi_pinned_topics_v1', JSON.stringify(state.pinnedTopics));
    } catch {
      // ignore
    }
    queueFirebaseVaultSync();
    renderApp();
  });

  // Saved Bookmarks & Pinned Topics Drawer
  document.getElementById('btnOpenBookmarksDrawer')?.addEventListener('click', () => {
    openExclusiveOverlay(() => {
      state.bookmarksDrawerOpen = true;
    });
  });
  const closeBookmarksDrawer = () => {
    state.bookmarksDrawerOpen = false;
    renderApp();
  };
  document.getElementById('btnCloseBookmarksDrawer')?.addEventListener('click', closeBookmarksDrawer);
  bindBackdropClose('bookmarksDrawerBackdrop', closeBookmarksDrawer);
  document.querySelectorAll<HTMLButtonElement>('[data-jump-pinned-sub]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const subId = btn.dataset.jumpPinnedSub || 'biology';
      const chId = Number(btn.dataset.jumpPinnedCh || 1);
      const tIdx = Number(btn.dataset.jumpPinnedIdx || 0);
      state.bookmarksDrawerOpen = false;
      state.navDrawerOpen = false;
      state.tab = 'notes';
      state.notesTopMode = 'notes';
      state.activeSubjectId = subId;
      state.activeScope = 'single';
      state.activeChapterId = chId;
      state.activeSelectedChapterIds = new Set([chId]);
      state.notesTopicMode = true;
      state.notesActiveTopicIdx = Math.max(0, tIdx);
      const loaded = await ensureSubjectLoaded(subId);
      const foundCh = loaded.chapters.find((c) => c.id === chId);
      if (foundCh) state.activeUnitId = foundCh.unitId;
      state.notesViewMode = 'reader';
      renderApp();
      document.getElementById('mainViewport')?.scrollTo(0, 0);
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-remove-pinned-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.removePinnedKey || '';
      state.pinnedTopics = state.pinnedTopics.filter((pt) => pt.key !== key);
      try {
        localStorage.setItem('bseb_saarthi_pinned_topics_v1', JSON.stringify(state.pinnedTopics));
      } catch {
        // ignore
      }
      renderApp();
    });
  });

  // Exam Day Readiness Checklist
  document.querySelectorAll<HTMLButtonElement>('[data-exam-check-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.examCheckId || '';
      if (!id) return;
      state.examDayChecklist[id] = !state.examDayChecklist[id];
      try {
        localStorage.setItem('bseb_saarthi_exam_day_checklist_v1', JSON.stringify(state.examDayChecklist));
      } catch {
        // ignore
      }
      renderApp();
    });
  });
  document.getElementById('btnResetExamDayChecklist')?.addEventListener('click', () => {
    state.examDayChecklist = {};
    try {
      localStorage.setItem('bseb_saarthi_exam_day_checklist_v1', '{}');
    } catch {
      // ignore
    }
    renderApp();
  });

  document.getElementById('btnOpenNoticeDrawer')?.addEventListener('click', () => {
    openExclusiveOverlay(() => {
      state.noticesDrawerOpen = true;
    });
    void loadOfficialNotices(true);
  });

  document.getElementById('btnCloseNoticeDrawer')?.addEventListener('click', () => {
    state.noticesDrawerOpen = false;
    renderApp();
  });

  bindBackdropClose('noticeDrawerBackdrop', () => {
    state.noticesDrawerOpen = false;
    renderApp();
  });

  document.getElementById('btnRefreshNotices')?.addEventListener('click', () => {
    void loadOfficialNotices(true);
  });

  document.getElementById('btnMarkAllNoticesRead')?.addEventListener('click', () => {
    const allIds = Array.from(new Set([...state.noticesSeenIds, ...state.notices.map((n) => n.id)]));
    state.noticesSeenIds = allIds;
    saveSeenNoticeIds(allIds);
    renderApp();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-notice-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.noticeCat as NoticeCategoryFilter | undefined;
      if (cat) {
        state.noticesCategoryFilter = cat;
        renderApp();
      }
    });
  });

  document.querySelectorAll<HTMLElement>('[data-notice-read]').forEach((card) => {
    card.addEventListener('click', () => {
      const id = card.dataset.noticeRead;
      if (id && !state.noticesSeenIds.includes(id)) {
        state.noticesSeenIds = [...state.noticesSeenIds, id];
        saveSeenNoticeIds(state.noticesSeenIds);
        renderApp();
      }
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-cd-year]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const yr = Number(btn.dataset.cdYear || 0);
      if (yr >= 2026 && yr <= 2100 && yr !== state.countdownExamYear) {
        state.countdownExamYear = yr;
        renderApp();
      }
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-cd-sub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sid = btn.dataset.cdSub;
      if (sid) {
        state.countdownSubjectId = sid;
        renderApp();
      }
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-notes-top-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = btn.dataset.notesTopMode === 'ebooks' ? 'ebooks' : 'notes';
      state.notesTopMode = m;
      state.ebookSelectedSubjectId = null;
      renderApp();
      if (m === 'ebooks' && !isEbooksCatalogLoaded()) {
        void loadOfficialEbooksCatalog().then(() => {
          if (state.tab === 'notes' && state.notesTopMode === 'ebooks') renderApp();
        });
      }
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-ebook-pick-subject]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sid = btn.dataset.ebookPickSubject;
      if (sid) {
        state.ebookSelectedSubjectId = sid;
        renderApp();
        if (!isEbooksCatalogLoaded()) {
          void loadOfficialEbooksCatalog().then(() => {
            if (state.tab === 'notes' && state.notesTopMode === 'ebooks') renderApp();
          });
        }
      }
    });
  });

  document.getElementById('btnEbookSubpageBack')?.addEventListener('click', () => {
    state.ebookSelectedSubjectId = null;
    renderApp();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-ebook-dl]').forEach((btn) => {
    btn.addEventListener('click', (ev) => {
      ev.preventDefault();
      if (!isFeatureActive('ebook_download')) return;
      const ebookId = btn.dataset.ebookDl || '';
      const url = btn.dataset.ebookUrl || '';
      const title = btn.dataset.ebookTitle || ebookId;
      if (!ebookId || !url) return;
      const bridge = getNativeBridge();
      if (bridge && typeof bridge.downloadOfficialEbook === 'function') {
        if (bridge.isEbookDownloaded?.(ebookId)) {
          state.downloadingEbookIds.delete(ebookId);
          state.downloadedEbookIds[ebookId] = true;
          saveDownloadedEbooks(state.downloadedEbookIds);
          renderApp();
          return;
        }
        state.downloadingEbookIds.add(ebookId);
        renderApp();
        try {
          bridge.downloadOfficialEbook(ebookId, url, title);
        } catch {
          state.downloadingEbookIds.delete(ebookId);
          renderApp();
        }
        return;
      }
      // Web browser: mark saved and open strictly inside the In-App PDF Reader (NO window.open / external redirect)
      state.downloadedEbookIds[ebookId] = true;
      saveDownloadedEbooks(state.downloadedEbookIds);
      void openInAppPdfViewer(ebookId, title, url);
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-ebook-view]').forEach((btn) => {
    btn.addEventListener('click', (ev) => {
      ev.preventDefault();
      const ebookId = btn.dataset.ebookView || '';
      const url = btn.dataset.ebookUrl || '';
      const title =
        btn.dataset.ebookTitle ||
        btn.closest('.ebook-chapter-row, .ebook-row')?.querySelector('.ebook-chapter-name, .ebook-title')?.textContent?.trim() ||
        ebookId;
      void openInAppPdfViewer(ebookId, title, url);
    });
  });

  // In-App NCERT PDF Reader Modal controls (shared with Portal)
  bindInAppPdfModalEventsShared(webPdfViewerAdapter);

  // Uninstall Prevention (native Device Admin; PIN hash encrypted on-device).
  const uninstallBridge = () => getNativeBridge();
  if (state.uninstallProtectionActive === null) {
    try {
      const activeNow = uninstallBridge()?.isUninstallProtectionActive?.();
      if (typeof activeNow === 'boolean') {
        state.uninstallProtectionActive = activeNow;
        renderApp();
      }
    } catch {
      // browser preview — badge stays at Checking/Unprotected
    }
  }
  document.getElementById('btnOpenPhoneFocusPanelMain')?.addEventListener('click', () => {
    const bridge = getNativeBridge() as unknown as { openPhoneFocusSettings?: () => void } | null;
    try {
      bridge?.openPhoneFocusSettings?.();
    } catch {
      // browser preview — no native bridge
    }
  });
  document.getElementById('btnEnableUninstallProtection')?.addEventListener('click', async () => {
    const st = document.getElementById('uninstallStatus');
    const pin =
      (document.getElementById('inpUninstallPin') as HTMLInputElement | null)?.value || '';
    if (!/^\d{4,}$/.test(pin)) {
      if (st) st.textContent = 'Kam se kam 4 digit ka Admin/Parent PIN dalo.';
      return;
    }
    const bridge = uninstallBridge();
    if (!bridge?.enableUninstallProtection) {
      if (st) st.textContent = 'Native bridge unavailable (browser preview) — Android app me chalega.';
      return;
    }
    const { hashAdminPin } = await import('../../services/uninstallProtectionService');
    const hash = await hashAdminPin(pin);
    bridge.enableUninstallProtection(hash, state.fb.profile?.uid || '');
    if (st) {
      st.textContent = 'Android Device Admin consent screen khul raha hai — Allow karo to protection ON hoga.';
    }
    window.setTimeout(() => {
      try {
        state.uninstallProtectionActive =
          bridge.isUninstallProtectionActive?.() ?? state.uninstallProtectionActive;
      } catch {
        // ignore
      }
      renderApp();
    }, 2500);
  });
  document.getElementById('btnOpenUninstallApproval')?.addEventListener('click', () => {
    state.uninstallDialogOpen = true;
    renderApp();
  });
  document.getElementById('btnSubmitUninstallRequestCloud')?.addEventListener('click', async () => {
    const st = document.getElementById('uninstallStatus');
    const uid = state.fb.profile?.uid || '';
    if (!uid) {
      if (st) st.textContent = 'Pehle sign-in karo (Google) — request tumhare UID se jayegi.';
      return;
    }
    const svc = await import('../../services/uninstallCloudService');
    try {
      await svc.submitUninstallRequest(uid, {
        studentName: state.settings.studentName,
        email: state.fb.profile?.email || '',
        examTrack: state.activeTrackId || '',
        progressPercent: getOverallChapterCompletionProgress().pct,
        targetDate: '',
        reason:
          (document.getElementById('inpUninstallRequestReason') as HTMLInputElement | null)
            ?.value || '',
      });
      if (st) {
        st.textContent =
          '✓ Request admin queue me bhej di gayi. Admin approve karega to popup + unlock hoga.';
      }
    } catch {
      if (st) st.textContent = 'Request nahi ja payi (network/sign-in check karo).';
    }
  });
  document.getElementById('btnCloseUninstallApproval')?.addEventListener('click', () => {
    state.uninstallDialogOpen = false;
    renderApp();
  });
  document.getElementById('uninstallApprovalBackdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      state.uninstallDialogOpen = false;
      renderApp();
    }
  });
  document.getElementById('btnSubmitUninstallApproval')?.addEventListener('click', () => {
    const code =
      (document.getElementById('inpUninstallApprovalCode') as HTMLInputElement | null)?.value ||
      '';
    const st = document.getElementById('uninstallDialogStatus');
    let ok = false;
    try {
      ok = uninstallBridge()?.requestAdminUninstallApproval?.(code) ?? false;
    } catch {
      ok = false;
    }
    if (ok) {
      state.uninstallProtectionActive = false;
      state.uninstallDialogOpen = false;
      state.uninstallStatus = '✓ Protection removed — ab app uninstall ho sakta hai.';
      renderApp();
    } else if (st) {
      st.textContent = '✖ Galat PIN/approval code. Dobara try karo.';
    }
  });
  document.getElementById('btnSettingsPinWidget')?.addEventListener('click', () => {
    triggerPinCountdownWidget('settings');
  });
}
