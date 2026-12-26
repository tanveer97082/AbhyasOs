import { createPortalContext } from './runtime/context.js';
import {
  initBasePortalState,
  hydrateOverlayConfigState,
  initPortalOnboardingDraft,
} from './runtime/portalStateBindings.js';
import { createCoreHelpers } from './runtime/coreHelpers.js';
import { createQuickRevCoreAndAudio } from './runtime/quickRevCoreAndAudio.js';
import { createFocusTimerAndScope } from './runtime/focusTimerAndScope.js';
import { createOverlaysPdfAndWellbeing } from './runtime/overlaysPdfAndWellbeing.js';
import { createRolesEntitlementsAndVault } from './runtime/rolesEntitlementsAndVault.js';
import { createCommunityAndAuthOtp } from './runtime/communityAndAuthOtp.js';
import { createAdminModalsAndCommunityUi } from './runtime/adminModalsAndCommunityUi.js';
import { createPortalCommunityEvents } from './runtime/portalCommunityEvents.js';
import { createRevisionBuildersAndSheets } from './runtime/revisionBuildersAndSheets.js';
import { createRevisionStudioView } from './runtime/revisionStudioView.js';
import { createContentBundlesAndNotices } from './runtime/contentBundlesAndNotices.js';
import { createRevisionStudioEvents } from './runtime/revisionStudioEvents.js';
import { createCbtHelpersDataLoadersAndPool } from './runtime/cbtHelpersDataLoadersAndPool.js';
import { createPaperGeneratorAndPracticeSets } from './runtime/paperGeneratorAndPracticeSets.js';
import { createDashboardView } from './runtime/dashboardView.js';
import { createDashboardModalsAndEvents } from './runtime/dashboardModalsAndEvents.js';
import { createCbtTimersProctoringAndHistory } from './runtime/cbtTimersProctoringAndHistory.js';
import { createCbtSubmissionTestsAndEvents } from './runtime/cbtSubmissionTestsAndEvents.js';
import { createCbtLiveExamAndEvents } from './runtime/cbtLiveExamAndEvents.js';
import { createThemeAndNativeBridgeCallbacks } from './runtime/themeAndNativeBridgeCallbacks.js';
import { createFloatingAiTutorAndBoot } from './runtime/floatingAiTutorAndBoot.js';

export function bootPortalRuntime(shared) {
  const params = new URLSearchParams(window.location.search);
  const MODE = params.get('mode') || 'dashboard';
  const ctx = createPortalContext(shared, MODE);

  initBasePortalState(ctx);
  createCoreHelpers(ctx);

  createQuickRevCoreAndAudio(ctx);
  ctx.state.quickRev = ctx.fn.loadQuickRev();

  createFocusTimerAndScope(ctx);
  ctx.state.portalFocusStore = ctx.fn.loadPortalFocusStore();

  createOverlaysPdfAndWellbeing(ctx);
  hydrateOverlayConfigState(ctx);

  const rolesEntitlementsAndVault = createRolesEntitlementsAndVault(ctx);
  ctx.state.portalStudioRulesText = rolesEntitlementsAndVault.PORTAL_STUDIO_RULES_TEMPLATES.strict;

  createCommunityAndAuthOtp(ctx);
  createAdminModalsAndCommunityUi(ctx);
  createPortalCommunityEvents(ctx);
  createRevisionBuildersAndSheets(ctx);
  createRevisionStudioView(ctx);
  createContentBundlesAndNotices(ctx);
  createRevisionStudioEvents(ctx);

  createCbtHelpersDataLoadersAndPool(ctx);
  ctx.state.analytics = ctx.fn.loadAnalytics();
  ctx.state.savedQuestions = ctx.fn.loadSavedQuestions();
  ctx.state.cbtExamThemePortal = ctx.fn.loadCbtExamThemePortal();

  createPaperGeneratorAndPracticeSets(ctx);
  createDashboardView(ctx);
  createDashboardModalsAndEvents(ctx);
  createCbtTimersProctoringAndHistory(ctx);
  createCbtSubmissionTestsAndEvents(ctx);
  createCbtLiveExamAndEvents(ctx);

  const themeAndBridge = createThemeAndNativeBridgeCallbacks(ctx);
  initPortalOnboardingDraft(ctx);

  const floatingAi = createFloatingAiTutorAndBoot(ctx);
  themeAndBridge.registerNativeBridgeWindowCallbacks();
  floatingAi.bootPortalRuntimeLifecycle();
}
