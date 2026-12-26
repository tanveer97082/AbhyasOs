import type { AppState } from '../state/initialState';
import type { NativeAndroidBridge } from '../services/nativeBridge';
import type { UserRole } from '../services/masterFirebase';
import {
  APP_FEATURES_CATALOG,
  FEATURE_CONTROL_SCOPES,
  getFeatureRestrictionReason,
  type AppFeatureId,
  type FeatureControlsConfig,
} from '../services/featureControlService';
import { esc } from '@shared/utils/mathSanitizer';
import { resolveAllowedThemes, resolveFeatureAccess } from '@shared/utils/featureEntitlementsShared';
import {
  inferStreamFromSubjects,
  isOfficialNoticeAutofetchEligible,
  normalizeProfileBoard,
  normalizeProfileGoalCategory,
  normalizeProfileStream,
} from '@shared/utils/profileBuilderShared';
import { normalizeClassLevel } from '@shared/utils/subjectScopeShared';
import { normalizeThemeMode } from '@shared/utils/themeRegistry';
import { getLocalStudentDistrict } from '@shared/data/communitySync';
import { noticeSyncManager } from '@shared/data/noticeSyncManager';
import type { StoredSettings, ThemeMode } from '@shared/types/appTypes';

export type TopBarSheetId = 'daily-goal' | 'streak' | 'xp' | 'leaderboard' | 'account' | 'profile' | 'admin';

export interface ViewAsPerspective {
  id: string;
  labelEn: string;
  labelHi: string;
  role: UserRole | null;
  track?: string;
}

export const VIEW_AS_PERSPECTIVES: ViewAsPerspective[] = [
  { id: 'owner', labelEn: '👑 Owner', labelHi: 'ओनर', role: null },
  { id: 'admin', labelEn: '🛡️ Admin', labelHi: 'एडमिन', role: 'admin' },
  { id: 'tester', labelEn: '🧪 QA Tester', labelHi: 'टेस्टर', role: 'tester' },
  { id: 'tutor', labelEn: '👨‍🏫 Tutor', labelHi: 'ट्यूटर', role: 'tutor' },
  { id: 'mentor', labelEn: '🧭 Mentor', labelHi: 'मेंटर', role: 'mentor' },
  { id: 'free-student', labelEn: '🎓 Free Student', labelHi: 'मुफ़्त छात्र', role: 'student' },
  { id: 'verified-student', labelEn: '⭐ Verified Student', labelHi: 'सत्यापित छात्र', role: 'topper' },
  {
    id: 'entrance',
    labelEn: '🏫 Entrance 6–10 (JNV/Simultala/AMU/JMI)',
    labelHi: 'प्रवेश 6–10',
    role: 'student',
    track: 'entrance-jnv-simultala-amu-jmi',
  },
  { id: 'neet-jee', labelEn: '🔬 NEET/JEE/IISER Aspirant', labelHi: 'NEET/JEE अभ्यर्थी', role: 'student', track: 'neet-jee-iiser' },
];

export interface OverlayAccessDeps {
  state: AppState;
  ui: (_en: string, _hi: string) => string;
  renderApp: () => void;
  getNativeBridge: () => NativeAndroidBridge | undefined;
  isOwnerFrontProfile: () => boolean;
  saveSettings: (_s: StoredSettings) => void;
  applyDocumentTheme: (_mode: ThemeMode, _accentHex?: string, _uiScale?: number, _notifyNative?: boolean) => void;
  onResetModalChunkErrors: () => void;
}

let lastFocusedBeforeOverlay: HTMLElement | null = null;
let wasOverlayOpen = false;

export function hideViewAsMenu(): boolean {
  const menu = document.getElementById('viewAsPillMenu');
  const pillBtn = document.getElementById('btnViewAsPill');
  if (!menu || menu.hidden) return false;
  menu.hidden = true;
  pillBtn?.setAttribute('aria-expanded', 'false');
  return true;
}

export function closeAllOverlays(deps: OverlayAccessDeps): void {
  const { state, onResetModalChunkErrors } = deps;
  state.streakModalOpen = false;
  state.xpBreakdownModalOpen = false;
  state.targetModalOpen = false;
  state.targetWizardOpen = false;
  state.onboardingOpen = false;
  state.leaderboardModalOpen = false;
  state.profileModalOpen = false;
  state.settingsModalOpen = false;
  state.navDrawerOpen = false;
  state.noticesDrawerOpen = false;
  state.printModalOpen = false;
  state.shareApkModalOpen = false;
  state.unifiedUpdateModalOpen = false;
  state.chapterPickerOpen = false;
  state.sheetPicker = null;
  state.notesToolsDrawerOpen = false;
  state.livePopupOpen = false;
  state.liveTestSyllabusModalOpen = false;
  state.crashModalOpen = false;
  state.bookmarksDrawerOpen = false;
  state.snapFlashcardModalOpen = false;
  state.formulaSheetModalOpen = false;
  state.chapterFlashcardsOpen = false;
  state.chapterQuizModalOpen = false;
  state.testHistoryHubOpen = false;
  state.inAppPdfViewer = null;
  state.pendingExamSession = null;
  state.pendingSprintLaunch = null;
  state.topicRecallGate = null;
  state.fb.adminModalOpen = false;
  state.fb.topperModalOpen = false;
  state.fb.mentorModalOpen = false;
  state.fb.inspectorOpen = false;
  hideViewAsMenu();
  onResetModalChunkErrors();
}

export function openExclusiveOverlay(deps: OverlayAccessDeps, applyOpen: () => void, shouldRender = true): void {
  closeAllOverlays(deps);
  applyOpen();
  if (shouldRender) deps.renderApp();
}

export function closeActiveOverlay(deps: OverlayAccessDeps): boolean {
  const { state, renderApp } = deps;
  if (hideViewAsMenu()) return true;
  if (
    state.navDrawerOpen ||
    state.noticesDrawerOpen ||
    state.bookmarksDrawerOpen ||
    state.chapterPickerOpen ||
    state.sheetPicker ||
    state.settingsModalOpen ||
    state.profileModalOpen ||
    state.printModalOpen ||
    state.shareApkModalOpen ||
    state.unifiedUpdateModalOpen ||
    state.crashModalOpen ||
    state.inAppPdfViewer ||
    state.snapFlashcardModalOpen ||
    state.formulaSheetModalOpen ||
    state.chapterFlashcardsOpen ||
    state.chapterQuizModalOpen ||
    state.testHistoryHubOpen ||
    state.streakModalOpen ||
    state.xpBreakdownModalOpen ||
    state.targetModalOpen ||
    state.targetWizardOpen ||
    state.leaderboardModalOpen ||
    state.livePopupOpen ||
    state.liveTestSyllabusModalOpen ||
    state.pendingExamSession ||
    state.pendingSprintLaunch ||
    state.topicRecallGate ||
    state.fb.adminModalOpen ||
    state.fb.topperModalOpen ||
    state.fb.mentorModalOpen ||
    state.fb.inspectorOpen
  ) {
    closeAllOverlays(deps);
    renderApp();
    return true;
  }
  return false;
}

export function syncOverlayScrollLockAndFocus(state: AppState): void {
  const overlayOpen = Boolean(
    state.settingsModalOpen ||
      state.profileModalOpen ||
      state.navDrawerOpen ||
      state.noticesDrawerOpen ||
      state.printModalOpen ||
      state.shareApkModalOpen ||
      state.unifiedUpdateModalOpen ||
      state.chapterPickerOpen ||
      state.sheetPicker ||
      state.notesToolsDrawerOpen ||
      state.streakModalOpen ||
      state.xpBreakdownModalOpen ||
      state.targetModalOpen ||
      state.targetWizardOpen ||
      state.onboardingOpen ||
      state.leaderboardModalOpen ||
      state.livePopupOpen ||
      state.liveTestSyllabusModalOpen ||
      state.testHistoryHubOpen ||
      state.pendingExamSession ||
      state.pendingSprintLaunch ||
      state.inAppPdfViewer ||
      state.crashModalOpen ||
      state.bookmarksDrawerOpen ||
      state.snapFlashcardModalOpen ||
      state.formulaSheetModalOpen ||
      state.chapterFlashcardsOpen ||
      state.chapterQuizModalOpen ||
      state.topicRecallGate ||
      state.fb.topperModalOpen ||
      state.fb.mentorModalOpen ||
      state.fb.adminModalOpen ||
      state.fb.inspectorOpen,
  );
  document.documentElement.classList.toggle('overlay-scroll-lock', overlayOpen);
  document.body.classList.toggle('overlay-scroll-lock', overlayOpen);

  if (overlayOpen && !wasOverlayOpen) {
    const active = document.activeElement;
    lastFocusedBeforeOverlay = active instanceof HTMLElement && active !== document.body ? active : null;
  } else if (!overlayOpen && wasOverlayOpen) {
    const target = lastFocusedBeforeOverlay;
    lastFocusedBeforeOverlay = null;
    if (target && target.isConnected) {
      window.requestAnimationFrame(() => {
        try {
          target.focus({ preventScroll: true });
        } catch {
          // ignore unfocusable element
        }
      });
    }
  }
  wasOverlayOpen = overlayOpen;
}

export function bindBackdropClose(backdropId: string, onClose: () => void, allowClose = true): void {
  const el = document.getElementById(backdropId);
  if (!el) return;
  el.addEventListener('click', (e) => {
    if (allowClose && e.target === el) onClose();
  });
}

export function renderModalHeadHtml(
  ui: (_en: string, _hi: string) => string,
  titleHtml: string,
  closeBtnId: string,
  subtitleHtml = '',
  extraClass = '',
): string {
  return `
    <div class="modal-head${extraClass ? ` ${extraClass}` : ''}">
      <div style="min-width:0;flex:1;">
        <div class="modal-title">${titleHtml}</div>
        ${subtitleHtml ? `<div style="font-size:11.5px;color:var(--muted);margin-top:2px;">${subtitleHtml}</div>` : ''}
      </div>
      <button type="button" class="modal-close" id="${esc(closeBtnId)}" aria-label="${ui('Close', 'बंद करें')}">✕</button>
    </div>
  `;
}

export function renderBottomSheetShellHtml(
  ui: (_en: string, _hi: string) => string,
  title: string,
  bodyHtml: string,
): string {
  return `
    <div class="bs-backdrop" id="bsBackdrop">
      <div class="bs-sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <div class="bs-handle" aria-hidden="true"></div>
        <div class="bs-header">
          <div class="bs-title">${esc(title)}</div>
          <button type="button" class="modal-close" id="btnCloseBs" aria-label="${ui('Close', 'बंद करें')}">✕</button>
        </div>
        ${bodyHtml}
      </div>
    </div>
  `;
}

export function renderEmptyStateHtml(message: string, isError = false, extraClass = 'saved-bm-empty'): string {
  return `<div class="${esc(extraClass)}"${isError ? ' role="alert" style="color:var(--danger,#ef4444);"' : ''}>${esc(message)}</div>`;
}

export function openModal(deps: OverlayAccessDeps, id: TopBarSheetId): void {
  const { state, renderApp } = deps;
  closeAllOverlays(deps);
  switch (id) {
    case 'daily-goal':
      state.targetModalOpen = true;
      break;
    case 'streak':
      state.streakModalOpen = true;
      break;
    case 'xp':
      state.xpBreakdownModalOpen = true;
      break;
    case 'leaderboard':
      state.leaderboardModalOpen = true;
      break;
    case 'account':
      state.settingsModalOpen = true;
      break;
    case 'profile':
      state.profileModalOpen = true;
      break;
    case 'admin':
      state.fb.adminModalOpen = true;
      break;
  }
  renderApp();
}

export function getRealPrivilegedRole(state: AppState): UserRole | null {
  const r = state.fb.profile?.role;
  return r === 'admin' || r === 'tester' ? r : null;
}

export function readViewAsPerspectiveId(): string {
  try {
    const raw = localStorage.getItem('abhyasos.viewAsPerspective.v1');
    if (!raw) return '';
    const parsed = JSON.parse(raw) as { id?: string };
    return typeof parsed?.id === 'string' ? parsed.id : '';
  } catch {
    return '';
  }
}

export function applyViewAsPerspective(deps: OverlayAccessDeps, id: string): void {
  const { state, renderApp } = deps;
  if (!getRealPrivilegedRole(state)) return;
  const perspective = VIEW_AS_PERSPECTIVES.find((p) => p.id === id);
  if (!perspective) return;
  state.fb.viewAsRole = perspective.role;
  try {
    localStorage.setItem(
      'abhyasos.viewAsPerspective.v1',
      JSON.stringify({ id: perspective.id, role: perspective.role, track: perspective.track ?? null, at: Date.now() }),
    );
    if (perspective.track) localStorage.setItem('abhyasos.viewAsTrack.v1', perspective.track);
    else localStorage.removeItem('abhyasos.viewAsTrack.v1');
    localStorage.setItem('abhyasos_view_as_role_v1', perspective.id);
  } catch {
    // storage unavailable
  }
  if (perspective.role && perspective.role !== 'admin') {
    state.fb.adminModalOpen = false;
  }
  if (perspective.role !== 'student' && perspective.role !== 'topper') {
    state.tab = 'dashboard';
  }
  renderApp();
}

export function rehydrateViewAsRoleFromStorage(state: AppState): void {
  if (state.fb.viewAsRole) return;
  const real = state.fb.profile?.role;
  if (real !== 'admin' && real !== 'tester') return;
  try {
    const savedId = readViewAsPerspectiveId();
    if (savedId) {
      const saved = VIEW_AS_PERSPECTIVES.find((p) => p.id === savedId);
      if (saved) {
        state.fb.viewAsRole = saved.role;
        return;
      }
      if (savedId.startsWith('custom:')) {
        state.fb.viewAsRole = savedId as unknown as UserRole;
        return;
      }
    }
    const portalRole = (localStorage.getItem('abhyasos_view_as_role_v1') || '').trim();
    if (!portalRole) return;
    if (portalRole.startsWith('custom:')) {
      state.fb.viewAsRole = portalRole as unknown as UserRole;
      return;
    }
    const byId = VIEW_AS_PERSPECTIVES.find((p) => p.id === portalRole);
    if (byId) {
      state.fb.viewAsRole = byId.role;
    } else if (['mentor', 'topper', 'student', 'tester', 'tutor'].includes(portalRole)) {
      state.fb.viewAsRole = portalRole as UserRole;
    }
  } catch {
    // storage unavailable
  }
}

export function renderViewAsPillHtml(
  deps: Pick<OverlayAccessDeps, 'state' | 'ui' | 'isOwnerFrontProfile'>,
  placement: 'inline' | 'floating' = 'floating',
): string {
  const { state, ui, isOwnerFrontProfile } = deps;
  const realRole = getRealPrivilegedRole(state);
  if (!realRole) return '';
  const activeId = readViewAsPerspectiveId();
  const active = VIEW_AS_PERSPECTIVES.find((p) => p.id === activeId);
  const customActive = (state.fb.customRoles || []).find(
    (r) => `custom:${String(r.roleId || '')}` === state.fb.viewAsRole,
  ) as Record<string, unknown> | undefined;
  const activeLabel = active
    ? active.labelEn
    : customActive
      ? `${String(customActive.icon || '🎭')} ${String(customActive.name || customActive.roleId || 'Custom Role')}`
      : realRole === 'admin'
        ? isOwnerFrontProfile()
          ? '👑 Owner'
          : '🛡️ Admin'
        : '🧪 QA Tester';
  return `
    <div class="viewas-pill-wrap ${placement === 'inline' ? 'is-inline' : 'is-floating'} no-print" id="viewAsPillWrap">
      <button type="button" class="viewas-pill" id="btnViewAsPill" aria-expanded="false" aria-haspopup="true" title="${ui('Switch simulated View As role (test only — real profile untouched)', 'सिम्युलेटेड रोल बदलें (टेस्ट मात्र)')}"><span class="viewas-pill-label">👁️ ${ui('View As:', 'देखें:')} ${esc(activeLabel)}</span> <span aria-hidden="true">▾</span></button>
      <div class="viewas-pill-menu" id="viewAsPillMenu" hidden role="menu">
        ${VIEW_AS_PERSPECTIVES.map(
          (p) =>
            `<button type="button" role="menuitem" class="viewas-pill-item ${p.id === activeId ? 'active' : ''}" data-set-view-as-perspective="${esc(p.id)}">${esc(p.labelEn)}</button>`,
        ).join('')}
        ${(state.fb.customRoles || []).map((r) => `<button type="button" role="menuitem" class="viewas-pill-item ${state.fb.viewAsRole === 'custom:' + String(r.roleId || '') ? 'active' : ''}" data-set-view-as-role="custom:${esc(String(r.roleId || ''))}">${esc(String(r.icon || '🎭'))} ${esc(String(r.name || r.roleId || ''))}</button>`).join('')}
      </div>
    </div>
  `;
}

let uninstallLockListenerStarted = false;
let adminUninstallQueueStarted = false;
let lastHandledUninstallMarker = '';
let unsubOwnUninstallLock: (() => void) | null = null;
let unsubAdminUninstallQueue: (() => void) | null = null;
let authSettingsListenerStarted = false;
let unsubAuthSettings: (() => void) | null = null;
let publicConfigBootstrapped = false;
let customRolesListenerStarted = false;
let lastCustomRolesSignature = '';
let unsubCustomRoles: (() => void) | null = null;
let updateRouterListenerStarted = false;
let unsubUpdateRouter: (() => void) | null = null;
let featureControlsListenerStarted = false;
let unsubFeatureControls: (() => void) | null = null;

export async function startOwnUninstallLockListener(deps: OverlayAccessDeps): Promise<void> {
  const { state, renderApp, getNativeBridge } = deps;
  if (uninstallLockListenerStarted) return;
  const uid = state.fb.profile?.uid || '';
  if (!uid) return;
  uninstallLockListenerStarted = true;
  const svc = await import('../services/uninstallCloudService');
  if (!uninstallLockListenerStarted || state.fb.profile?.uid !== uid) return;
  try {
    unsubOwnUninstallLock?.();
  } catch {
    /* ignore */
  }
  unsubOwnUninstallLock = svc.listenOwnUninstallLock(uid, (lock) => {
    if (!lock) return;
    const status = String(lock.status || '');
    const adminMessage = String(lock.adminMessage || '');
    const marker = `${status}|${adminMessage}`;
    if (marker === lastHandledUninstallMarker) return;
    if (status === 'approved' || status === 'admin_released') {
      lastHandledUninstallMarker = marker;
      const bridge = getNativeBridge();
      try {
        bridge?.releaseUninstallProtectionNatively?.();
      } catch {
        // popup below still informs the student
      }
      state.uninstallProtectionActive = false;
      state.uninstallStatus = '✓ Admin ne uninstall protection hata diya — app freely uninstall ho sakta hai.';
      state.uninstallReleasePopup = {
        title: '🎓 Target Completed / Approved by Admin',
        message: 'Uninstall Protection has been removed. You can now manage or uninstall the app freely.',
        adminMessage,
      };
      renderApp();
    } else if (status === 'disapproved') {
      lastHandledUninstallMarker = marker;
      state.uninstallReleasePopup = {
        title: '🛡️ Uninstall Request Declined',
        message: adminMessage || 'Uninstall Request Declined — Stay focused until your exam target!',
        adminMessage,
      };
      renderApp();
    }
  });
}

export async function startAdminUninstallQueueListener(deps: OverlayAccessDeps): Promise<void> {
  const { state, renderApp } = deps;
  if (adminUninstallQueueStarted) return;
  if (state.fb.profile?.role !== 'admin') return;
  adminUninstallQueueStarted = true;
  const svc = await import('../services/uninstallCloudService');
  unsubAdminUninstallQueue = svc.listenUninstallRequestsQueue((rows) => {
    state.fb.uninstallRequests = rows as unknown as Array<Record<string, unknown>>;
    if (state.fb.adminModalOpen) renderApp();
  });
}

export function renderUninstallReleasePopupHtml(
  state: AppState,
  ui: (_en: string, _hi: string) => string,
): string {
  const popup = state.uninstallReleasePopup;
  if (!popup) return '';
  return `
    <div class="focus-gate-overlay no-print" id="uninstallReleasePopup" role="alertdialog" aria-label="${esc(popup.title)}">
      <div class="focus-gate-card">
        <h3>${esc(popup.title)}</h3>
        <p>${esc(popup.message)}</p>
        ${popup.adminMessage ? `<p class="fb-cell-sub">💬 ${esc(popup.adminMessage)}</p>` : ''}
        <div class="focus-gate-actions">
          <button type="button" class="btn btn-primary btn-sm" id="btnCloseUninstallPopup">✓ ${ui('Got it', 'समझ गया')}</button>
        </div>
      </div>
    </div>
  `;
}

export async function bootstrapPublicAppConfigOnce(deps: OverlayAccessDeps): Promise<void> {
  const { state, renderApp, getNativeBridge } = deps;
  if (publicConfigBootstrapped) return;
  publicConfigBootstrapped = true;
  try {
    const bridge = getNativeBridge();
    const raw = bridge?.getDeviceOemInfo?.();
    if (raw) {
      state.fb.deviceOemInfo = JSON.parse(raw) as typeof state.fb.deviceOemInfo;
    }
  } catch {
    // browser preview
  }
  try {
    const [authSvc, routerSvc] = await Promise.all([
      import('../services/authConfigService'),
      import('../services/updateRouterService'),
    ]);
    const [settings, cfg] = await Promise.all([authSvc.loadAuthSettings(), routerSvc.loadUpdateRouterConfig()]);
    const prevWhatsOn = state.fb.authSettings?.whatsappOtpEnabled === true;
    const prevRouterJson = JSON.stringify(state.fb.updateRouterConfig || {});
    state.fb.authSettings = settings;
    state.fb.updateRouterConfig = cfg;
    const onSignedOutGate = !state.fb.profile && !state.guestPreview;
    const whatsChanged = prevWhatsOn !== (settings.whatsappOtpEnabled === true);
    const routerChanged = !onSignedOutGate && prevRouterJson !== JSON.stringify(cfg);
    if (whatsChanged || routerChanged) {
      renderApp();
    }
  } catch {
    // offline cache / defaults already apply
  }
}

export async function startAuthSettingsListener(deps: OverlayAccessDeps): Promise<void> {
  const { state, renderApp } = deps;
  if (authSettingsListenerStarted || !state.fb.profile?.uid) return;
  authSettingsListenerStarted = true;
  const svc = await import('../services/authConfigService');
  if (!authSettingsListenerStarted || !state.fb.profile?.uid) return;
  try {
    unsubAuthSettings?.();
  } catch {
    /* ignore */
  }
  unsubAuthSettings = svc.listenAuthSettings((settings) => {
    const prevWhatsOn = state.fb.authSettings?.whatsappOtpEnabled === true;
    state.fb.authSettings = settings;
    const nowOn = settings.whatsappOtpEnabled === true;
    if (prevWhatsOn !== nowOn) renderApp();
  });
}

export async function startCustomRolesListener(deps: OverlayAccessDeps): Promise<void> {
  const { state, renderApp } = deps;
  if (customRolesListenerStarted || !state.fb.profile?.uid) return;
  customRolesListenerStarted = true;
  const svc = await import('../services/roleBuilderService');
  if (!customRolesListenerStarted || !state.fb.profile?.uid) return;
  try {
    unsubCustomRoles?.();
  } catch {
    /* ignore */
  }
  unsubCustomRoles = svc.listenCustomRoles((roles) => {
    const signature = roles.map((r) => `${r.roleId}:${r.name}`).join('|');
    state.fb.customRoles = roles as unknown as Array<Record<string, unknown>>;
    if (signature !== lastCustomRolesSignature) {
      lastCustomRolesSignature = signature;
      renderApp();
    }
  });
}

export function getActiveStudentProfileScope(state: AppState) {
  const board = state.settings.board || (state.settings.classLevel === '11' ? state.settings.board11 : 'BSEB');
  return {
    classLevel: state.settings.classLevel || '12',
    board,
    goalCategory: state.settings.goalCategory || 'board',
    targetTrackId: state.activeTrackId || state.settings.targetTrackId || 'bseb_science',
  };
}

export function isFeatureActive(state: AppState, featureId: AppFeatureId): boolean {
  return resolveFeatureAccess(featureId, {
    grants: state.fb.userFeatureGrants,
    profileScope: getActiveStudentProfileScope(state),
    controls: state.featureControls,
    role: state.fb.profile?.role,
    viewAsRole: state.fb.viewAsRole,
  });
}

export function getAllowedThemesResolution(state: AppState) {
  return resolveAllowedThemes({
    grants: state.fb.userFeatureGrants,
    profileScope: getActiveStudentProfileScope(state),
    controls: state.featureControls,
    role: state.fb.profile?.role,
    viewAsRole: state.fb.viewAsRole,
  });
}

export function enforceAllowedThemeIfNeeded(deps: OverlayAccessDeps): void {
  const { state, saveSettings, applyDocumentTheme } = deps;
  const res = getAllowedThemesResolution(state);
  if (!res.pickerAllowed || res.allowedThemes.length === 0) return;
  const current = normalizeThemeMode(state.settings.themeMode);
  if (!res.allowedThemes.includes(current)) {
    const fallback = normalizeThemeMode(res.defaultTheme);
    state.settings.themeMode = fallback;
    saveSettings(state.settings);
    applyDocumentTheme(fallback, state.settings.accentColor, state.settings.uiScale, true);
  }
}

export function isNoticeAutofetchActive(state: AppState): boolean {
  return isOfficialNoticeAutofetchEligible(getActiveStudentProfileScope(state)) && isFeatureActive(state, 'official_notices');
}

export function renderFeatureRestrictedCardHtml(state: AppState, featureId: AppFeatureId): string {
  const meta = APP_FEATURES_CATALOG.find((f) => f.id === featureId);
  const { restrictedByScope } = getFeatureRestrictionReason(
    featureId,
    getActiveStudentProfileScope(state),
    state.featureControls,
  );
  const scopeLabel =
    FEATURE_CONTROL_SCOPES.find((s) => s.id === restrictedByScope)?.labelEn || restrictedByScope || 'this level';
  const msg =
    state.settings.studyMedium === 'en'
      ? state.featureControls.restrictionMessageEn
      : state.featureControls.restrictionMessageHi;
  return `
    <div class="portal-wrap">
      <div class="settings-card" style="text-align:center;padding:24px 18px;border:1.5px solid #EF4444;">
        <div style="font-size:32px;margin-bottom:8px;">🔒</div>
        <h3 style="margin:0 0 6px;">${esc(meta ? (state.settings.studyMedium === 'en' ? meta.labelEn : meta.labelHi) : 'Feature Restricted')}</h3>
        <p style="font-size:13px;color:var(--muted);margin:0 0 8px;">${esc(msg)}</p>
        <span class="fb-tag-pill">Scope: ${esc(scopeLabel)}</span>
      </div>
    </div>
  `;
}

export async function startFeatureControlsListener(deps: OverlayAccessDeps): Promise<void> {
  const { state, renderApp, getNativeBridge } = deps;
  if (featureControlsListenerStarted || !state.fb.profile?.uid) return;
  featureControlsListenerStarted = true;
  try {
    const bridge = getNativeBridge() as { getFeatureControlsJson?: () => string } | undefined;
    const raw = bridge?.getFeatureControlsJson?.();
    if (raw && raw.trim().startsWith('{')) {
      const parsed = JSON.parse(raw) as FeatureControlsConfig;
      state.featureControls = parsed;
      state.fb.adminFeatureControls = parsed;
    }
  } catch {
    // ignore native read errors
  }
  const svc = await import('../services/featureControlService');
  if (!featureControlsListenerStarted || !state.fb.profile?.uid) return;
  try {
    unsubFeatureControls?.();
  } catch {
    /* ignore */
  }
  unsubFeatureControls = svc.listenFeatureControls((cfg) => {
    const prevSig = JSON.stringify({
      scopes: state.featureControls.scopes || {},
      allowedThemes: state.featureControls.allowedThemes || [],
    });
    state.featureControls = cfg;
    state.fb.adminFeatureControls = cfg;
    enforceAllowedThemeIfNeeded(deps);
    const nextSig = JSON.stringify({
      scopes: cfg.scopes || {},
      allowedThemes: cfg.allowedThemes || [],
    });
    if (prevSig !== nextSig) {
      if (!isNoticeAutofetchActive(state)) {
        noticeSyncManager.stopBackgroundPolling();
        state.notices = [];
      }
      renderApp();
    }
  });
}

export async function startUpdateRouterListener(deps: OverlayAccessDeps): Promise<void> {
  const { state, renderApp, getNativeBridge } = deps;
  if (updateRouterListenerStarted || !state.fb.profile?.uid) return;
  updateRouterListenerStarted = true;
  try {
    const bridge = getNativeBridge();
    const raw = bridge?.getDeviceOemInfo?.();
    if (raw) {
      state.fb.deviceOemInfo = JSON.parse(raw) as typeof state.fb.deviceOemInfo;
    }
  } catch {
    // browser preview
  }
  const svc = await import('../services/updateRouterService');
  if (!updateRouterListenerStarted || !state.fb.profile?.uid) return;
  try {
    unsubUpdateRouter?.();
  } catch {
    /* ignore */
  }
  unsubUpdateRouter = svc.listenUpdateRouterConfig((cfg) => {
    const prev = state.fb.updateRouterConfig;
    state.fb.updateRouterConfig = cfg;
    if (JSON.stringify(prev || {}) !== JSON.stringify(cfg)) renderApp();
  });
}

export function stopAuthenticatedCloudListeners(): void {
  uninstallLockListenerStarted = false;
  adminUninstallQueueStarted = false;
  authSettingsListenerStarted = false;
  customRolesListenerStarted = false;
  updateRouterListenerStarted = false;
  featureControlsListenerStarted = false;
  lastHandledUninstallMarker = '';
  lastCustomRolesSignature = '';
  try { unsubOwnUninstallLock?.(); } catch { /* ignore */ }
  try { unsubAdminUninstallQueue?.(); } catch { /* ignore */ }
  try { unsubAuthSettings?.(); } catch { /* ignore */ }
  try { unsubCustomRoles?.(); } catch { /* ignore */ }
  try { unsubUpdateRouter?.(); } catch { /* ignore */ }
  try { unsubFeatureControls?.(); } catch { /* ignore */ }
  unsubOwnUninstallLock = null;
  unsubAdminUninstallQueue = null;
  unsubAuthSettings = null;
  unsubCustomRoles = null;
  unsubUpdateRouter = null;
  unsubFeatureControls = null;
}

export function resolveVisibleOemStoreLocal(state: AppState): {
  key: string;
  label: string;
  url: string;
  packageName: string;
} | null {
  const cfg = state.fb.updateRouterConfig;
  if (!cfg?.globalOemRouterEnabled) return null;
  const key = String(state.fb.deviceOemInfo?.oemKey || 'indus');
  const store = cfg.stores[key] || cfg.stores.indus;
  if (!store?.published) return null;
  const labels: Record<string, string> = {
    vivo: 'Vivo V-Appstore',
    xiaomi: 'Xiaomi GetApps',
    samsung: 'Samsung Galaxy Store',
    oppo_realme_oneplus: 'Oppo / Realme App Market',
    indus: 'Indus Appstore',
  };
  return { key, label: labels[key] || 'App Store', url: store.url, packageName: store.packageName };
}

export function renderOemStoreUpdateButtonHtml(
  state: AppState,
  ui: (_en: string, _hi: string) => string,
): string {
  const visible = resolveVisibleOemStoreLocal(state);
  if (!visible) return '';
  return `<button type="button" class="btn btn-primary btn-sm" style="width:100%;margin-top:8px;" data-oem-store-update data-oem-pkg="${esc(visible.packageName)}" data-oem-url="${esc(visible.url)}">🏪 ${ui(`Update via ${visible.label}`, `${visible.label} से अपडेट करें`)}</button>`;
}

export function openStudentProfileModal(deps: OverlayAccessDeps): void {
  const { state, renderApp, getNativeBridge } = deps;
  const bridge = getNativeBridge();
  if (bridge && typeof bridge.openStudentProfile === 'function') {
    try {
      bridge.openStudentProfile();
      return;
    } catch {
      // fall through to web profile modal
    }
  }
  closeAllOverlays(deps);
  const resolvedClass = normalizeClassLevel(state.settings.classLevel);
  const resolvedBoard = normalizeProfileBoard(
    state.settings.board || (state.settings.board11 === 'BSEB' ? 'BSEB' : 'CBSE'),
  );
  state.profileDraft = {
    studentName: state.settings.studentName || '',
    studentDistrict: getLocalStudentDistrict(),
    studentAvatar: state.settings.studentAvatar || 'scholar',
    targetBoardScore: state.settings.targetBoardScore || 90,
    studyMedium: state.settings.studyMedium,
    activeLanguageSubject: state.settings.activeLanguageSubject || 'hindi',
    goalCategory: normalizeProfileGoalCategory(state.settings.goalCategory),
    board: resolvedBoard,
    classLevel: resolvedClass,
    board11: resolvedBoard === 'BSEB' ? 'BSEB' : 'CBSE',
    stream: normalizeProfileStream(state.settings.stream || inferStreamFromSubjects(state.settings.enabledSubjects)),
    targetTrackId: state.activeTrackId || state.settings.targetTrackId || 'bseb_science',
    enabledSubjects: [...state.settings.enabledSubjects],
    dailyTargetGoal: state.settings.dailyTargetGoal || 25,
  };
  state.profileToastText = '';
  state.navDrawerOpen = false;
  closeAllOverlays(deps);
  state.profileModalOpen = true;
  renderApp();
}
