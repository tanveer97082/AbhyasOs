import './portal.css';
import {
  THEME_PRESETS,
  normalizeThemeMode,
  resolveEffectiveThemeId,
  getThemePresetMeta,
} from '@shared/utils/themeRegistry';
import {
  esc,
  escMath,
  sanitizeHttpUrl,
  sanitizeHtmlAllowlist,
} from '@shared/utils/mathSanitizer';
import {
  safeStorageGet,
  safeStorageSet,
  safeJsonParse,
} from '@shared/utils/safeStorage';
import {
  isHundredMarkSubject,
  getBoardBlueprint,
  seededShuffle,
  hashStr,
} from '@shared/utils/bsebBlueprint';
import { BIHAR_DISTRICTS } from '@shared/utils/biharDistricts';
import {
  getAvailableExamYears,
  resolveActiveExamYear,
  getExamTimetableForSession,
  getActiveExamCalendar,
  computeExamCountdown,
  autoGradeSubjectiveAnswer,
} from '@shared/data/examCalendarData';
import {
  evaluateBsebChoiceRule,
  scheduleSpacedCard,
  isSpacedCardDue,
  getLocalDateKey,
  CURATED_NCERT_DIAGRAMS,
  getDiagramPartNote,
  buildInteractiveDiagramSvg,
  buildLastHourSubjectDigest,
  buildLastHourA4PrintHtml,
} from '@shared/data/examMasteryTools';
import {
  FORMULA_SUBJECT_TABS,
  CURATED_FORMULA_BANK,
  splitFormulaExpression,
} from '@shared/data/formulaPocketSheet';
import {
  openInAppPdfViewerShared,
  closeInAppPdfViewerShared,
  renderNativePdfPageShared,
  renderInAppPdfModalHtmlShared,
  bindInAppPdfModalEventsShared,
} from '@shared/utils/pdfViewerShared';
import {
  renderQrSubjectScopeRowHtml,
  renderRevisionModeStripHtml,
  renderFlashcardFilterBarHtml,
  renderFlashcardAntiRepeatBarHtml,
  renderCardPrevNextBarHtml,
  renderAutoPlayControlsHtml,
  attachSwipeableFlashcardShared,
  bindImeSafeSearchInput,
  captureHorizontalScrolls,
  restoreHorizontalScrolls,
} from '@shared/utils/revisionUiShared';
import {
  renderExamKpiGridHtml,
  renderQuestionStatusBadgeHtml,
  renderCbtPaletteLegendHtml,
  renderCbtSubmitSummaryTableHtml,
  renderHistoryAttemptCardHtml,
} from '@shared/utils/examUiShared';
import { EXAM_TRACK_PACKS, getExamTrackPackById } from '@shared/data/examTrackPacks';
import { renderExamPackHtml, bindExamPackEvents, renderJeeOfficialCardHtml, renderDualDashboardHtml, renderAnalysisDashboardHtml, renderTeamTestHubHtml, renderQuestionReportModalHtml, bindQuestionReportEvents, loadAttempts, recordAttempts, mergeAttempts, loadExamDates } from '@shared/utils/examPackUiShared';
import { getCompetitivePyqSet } from '@shared/data/competitivePyqSets';
import { classifySyllabusScope } from '@shared/data/syllabusScope';
import { ABHYAS_TRACKS } from '@web/ui/abhyasBrand';
import {
  renderCourseProfileChangerHtml,
  renderInfoPagesModalHtml,
} from '@shared/utils/courseAndInfoShared';
import {
  renderCountdownCardHtml,
  updateCountdownDom,
} from '@shared/utils/countdownShared';
import {
  renderBoardNoticeItemHtml,
  renderNoticeFeedCardHtml,
  renderNoticesFilterChipsHtml,
} from '@shared/utils/noticesUiShared';
import { matchExactNcertSubTopic } from '@shared/data/topicTaxonomyTools';
import {
  getChapterTopicListShared,
  inferTopicForTextShared,
} from '@shared/utils/topicInferenceShared';
import { buildContentPrefetchPlan } from '@shared/utils/contentPrefetchShared';
import {
  KNOWN_THEME_IDS,
  resolveAllowedThemes,
  resolveFeatureAccess,
  sanitizeAllowedThemesList,
  sanitizeFeatureGrantsMap,
} from '@shared/utils/featureEntitlementsShared';
import {
  subjectClassLevelOf,
  subjectBoardOf11,
  isUrduSubjectId,
  isSubjectEnabledForScope,
  CLASS11_BSEB_IDS,
  CLASS11_CBSE_IDS,
  LEGACY_CLASS11_IDS,
} from '@shared/utils/subjectScopeShared';
import {
  APP_FEATURES_CATALOG,
  FEATURE_CONTROL_SCOPES,
  DEFAULT_FEATURE_CONTROLS,
  PROFILE_BOARDS,
  PROFILE_CLASSES,
  getTracksForProfile,
  pickDefaultTrackForProfile,
  resolveSubjectsForStream,
  normalizeProfileBoard,
  normalizeProfileClassLevel,
  normalizeProfileGoalCategory,
  normalizeProfileStream,
  isOfficialNoticeAutofetchEligible,
  checkFeatureEnabledForProfile,
} from '@shared/utils/profileBuilderShared';
import { bootPortalRuntime } from './portalRuntime';

export interface PortalSharedDeps {
  THEME_PRESETS: typeof THEME_PRESETS;
  normalizeThemeMode: typeof normalizeThemeMode;
  resolveEffectiveThemeId: typeof resolveEffectiveThemeId;
  getThemePresetMeta: typeof getThemePresetMeta;
  esc: typeof esc;
  escMath: typeof escMath;
  sanitizeHttpUrl: typeof sanitizeHttpUrl;
  sanitizeHtmlAllowlist: typeof sanitizeHtmlAllowlist;
  safeStorageGet: typeof safeStorageGet;
  safeStorageSet: typeof safeStorageSet;
  safeJsonParse: typeof safeJsonParse;
  isHundredMarkSubject: typeof isHundredMarkSubject;
  getBoardBlueprint: typeof getBoardBlueprint;
  seededShuffle: typeof seededShuffle;
  hashStr: typeof hashStr;
  BIHAR_DISTRICTS: typeof BIHAR_DISTRICTS;
  getAvailableExamYears: typeof getAvailableExamYears;
  resolveActiveExamYear: typeof resolveActiveExamYear;
  getExamTimetableForSession: typeof getExamTimetableForSession;
  getActiveExamCalendar: typeof getActiveExamCalendar;
  computeExamCountdown: typeof computeExamCountdown;
  autoGradeSubjectiveAnswer: typeof autoGradeSubjectiveAnswer;
  evaluateBsebChoiceRule: typeof evaluateBsebChoiceRule;
  scheduleSpacedCard: typeof scheduleSpacedCard;
  isSpacedCardDue: typeof isSpacedCardDue;
  getLocalDateKey: typeof getLocalDateKey;
  CURATED_NCERT_DIAGRAMS: typeof CURATED_NCERT_DIAGRAMS;
  getDiagramPartNote: typeof getDiagramPartNote;
  buildInteractiveDiagramSvg: typeof buildInteractiveDiagramSvg;
  buildLastHourSubjectDigest: typeof buildLastHourSubjectDigest;
  buildLastHourA4PrintHtml: typeof buildLastHourA4PrintHtml;
  FORMULA_SUBJECT_TABS: typeof FORMULA_SUBJECT_TABS;
  CURATED_FORMULA_BANK: typeof CURATED_FORMULA_BANK;
  splitFormulaExpression: typeof splitFormulaExpression;
  openInAppPdfViewerShared: typeof openInAppPdfViewerShared;
  closeInAppPdfViewerShared: typeof closeInAppPdfViewerShared;
  renderNativePdfPageShared: typeof renderNativePdfPageShared;
  renderInAppPdfModalHtmlShared: typeof renderInAppPdfModalHtmlShared;
  bindInAppPdfModalEventsShared: typeof bindInAppPdfModalEventsShared;
  renderQrSubjectScopeRowHtml: typeof renderQrSubjectScopeRowHtml;
  renderRevisionModeStripHtml: typeof renderRevisionModeStripHtml;
  renderFlashcardFilterBarHtml: typeof renderFlashcardFilterBarHtml;
  renderFlashcardAntiRepeatBarHtml: typeof renderFlashcardAntiRepeatBarHtml;
  renderCardPrevNextBarHtml: typeof renderCardPrevNextBarHtml;
  renderAutoPlayControlsHtml: typeof renderAutoPlayControlsHtml;
  attachSwipeableFlashcardShared: typeof attachSwipeableFlashcardShared;
  bindImeSafeSearchInput: typeof bindImeSafeSearchInput;
  captureHorizontalScrolls: typeof captureHorizontalScrolls;
  restoreHorizontalScrolls: typeof restoreHorizontalScrolls;
  renderExamKpiGridHtml: typeof renderExamKpiGridHtml;
  renderQuestionStatusBadgeHtml: typeof renderQuestionStatusBadgeHtml;
  renderCbtPaletteLegendHtml: typeof renderCbtPaletteLegendHtml;
  renderCbtSubmitSummaryTableHtml: typeof renderCbtSubmitSummaryTableHtml;
  renderHistoryAttemptCardHtml: typeof renderHistoryAttemptCardHtml;
  EXAM_TRACK_PACKS: typeof EXAM_TRACK_PACKS;
  getExamTrackPackById: typeof getExamTrackPackById;
  renderExamPackHtml: typeof renderExamPackHtml;
  bindExamPackEvents: typeof bindExamPackEvents;
  renderJeeOfficialCardHtml: typeof renderJeeOfficialCardHtml;
  renderDualDashboardHtml: typeof renderDualDashboardHtml;
  renderAnalysisDashboardHtml: typeof renderAnalysisDashboardHtml;
  loadAttempts: typeof loadAttempts;
  recordAttempts: typeof recordAttempts;
  mergeAttempts: typeof mergeAttempts;
  loadExamDates: typeof loadExamDates;
  getCompetitivePyqSet: typeof getCompetitivePyqSet;
  renderTeamTestHubHtml: typeof renderTeamTestHubHtml;
  renderQuestionReportModalHtml: typeof renderQuestionReportModalHtml;
  bindQuestionReportEvents: typeof bindQuestionReportEvents;
  classifySyllabusScope: typeof classifySyllabusScope;
  ABHYAS_TRACKS: typeof ABHYAS_TRACKS;
  APP_FEATURES_CATALOG: typeof APP_FEATURES_CATALOG;
  FEATURE_CONTROL_SCOPES: typeof FEATURE_CONTROL_SCOPES;
  DEFAULT_FEATURE_CONTROLS: typeof DEFAULT_FEATURE_CONTROLS;
  PROFILE_BOARDS: typeof PROFILE_BOARDS;
  PROFILE_CLASSES: typeof PROFILE_CLASSES;
  getTracksForProfile: typeof getTracksForProfile;
  pickDefaultTrackForProfile: typeof pickDefaultTrackForProfile;
  resolveSubjectsForStream: typeof resolveSubjectsForStream;
  normalizeProfileBoard: typeof normalizeProfileBoard;
  normalizeProfileClassLevel: typeof normalizeProfileClassLevel;
  normalizeProfileGoalCategory: typeof normalizeProfileGoalCategory;
  normalizeProfileStream: typeof normalizeProfileStream;
  isOfficialNoticeAutofetchEligible: typeof isOfficialNoticeAutofetchEligible;
  checkFeatureEnabledForProfile: typeof checkFeatureEnabledForProfile;
  renderCourseProfileChangerHtml: typeof renderCourseProfileChangerHtml;
  renderInfoPagesModalHtml: typeof renderInfoPagesModalHtml;
  renderCountdownCardHtml: typeof renderCountdownCardHtml;
  subjectClassLevelOf: typeof subjectClassLevelOf;
  subjectBoardOf11: typeof subjectBoardOf11;
  isUrduSubjectId: typeof isUrduSubjectId;
  isSubjectEnabledForScope: typeof isSubjectEnabledForScope;
  CLASS11_BSEB_IDS: typeof CLASS11_BSEB_IDS;
  CLASS11_CBSE_IDS: typeof CLASS11_CBSE_IDS;
  LEGACY_CLASS11_IDS: typeof LEGACY_CLASS11_IDS;
  updateCountdownDom: typeof updateCountdownDom;
  renderBoardNoticeItemHtml: typeof renderBoardNoticeItemHtml;
  renderNoticeFeedCardHtml: typeof renderNoticeFeedCardHtml;
  renderNoticesFilterChipsHtml: typeof renderNoticesFilterChipsHtml;
  matchExactNcertSubTopic: typeof matchExactNcertSubTopic;
  getChapterTopicListShared: typeof getChapterTopicListShared;
  inferTopicForTextShared: typeof inferTopicForTextShared;
  buildContentPrefetchPlan: typeof buildContentPrefetchPlan;
  KNOWN_THEME_IDS: typeof KNOWN_THEME_IDS;
  resolveAllowedThemes: typeof resolveAllowedThemes;
  resolveFeatureAccess: typeof resolveFeatureAccess;
  sanitizeAllowedThemesList: typeof sanitizeAllowedThemesList;
  sanitizeFeatureGrantsMap: typeof sanitizeFeatureGrantsMap;
}

const sharedDeps: PortalSharedDeps = {
  THEME_PRESETS,
  normalizeThemeMode,
  resolveEffectiveThemeId,
  getThemePresetMeta,
  esc,
  escMath,
  sanitizeHttpUrl,
  sanitizeHtmlAllowlist,
  safeStorageGet,
  safeStorageSet,
  safeJsonParse,
  isHundredMarkSubject,
  getBoardBlueprint,
  seededShuffle,
  hashStr,
  BIHAR_DISTRICTS,
  getAvailableExamYears,
  resolveActiveExamYear,
  getExamTimetableForSession,
  getActiveExamCalendar,
  computeExamCountdown,
  autoGradeSubjectiveAnswer,
  evaluateBsebChoiceRule,
  scheduleSpacedCard,
  isSpacedCardDue,
  getLocalDateKey,
  CURATED_NCERT_DIAGRAMS,
  getDiagramPartNote,
  buildInteractiveDiagramSvg,
  buildLastHourSubjectDigest,
  buildLastHourA4PrintHtml,
  FORMULA_SUBJECT_TABS,
  CURATED_FORMULA_BANK,
  splitFormulaExpression,
  openInAppPdfViewerShared,
  closeInAppPdfViewerShared,
  renderNativePdfPageShared,
  renderInAppPdfModalHtmlShared,
  bindInAppPdfModalEventsShared,
  renderQrSubjectScopeRowHtml,
  renderRevisionModeStripHtml,
  renderFlashcardFilterBarHtml,
  renderFlashcardAntiRepeatBarHtml,
  renderCardPrevNextBarHtml,
  renderAutoPlayControlsHtml,
  attachSwipeableFlashcardShared,
  bindImeSafeSearchInput,
  captureHorizontalScrolls,
  restoreHorizontalScrolls,
  renderExamKpiGridHtml,
  renderQuestionStatusBadgeHtml,
  renderCbtPaletteLegendHtml,
  renderCbtSubmitSummaryTableHtml,
  renderHistoryAttemptCardHtml,
  EXAM_TRACK_PACKS,
  getExamTrackPackById,
  renderExamPackHtml,
  bindExamPackEvents,
  renderJeeOfficialCardHtml,
  renderDualDashboardHtml,
  renderAnalysisDashboardHtml,
  loadAttempts,
  recordAttempts,
  mergeAttempts,
  loadExamDates,
  getCompetitivePyqSet,
  renderTeamTestHubHtml,
  renderQuestionReportModalHtml,
  bindQuestionReportEvents,
  classifySyllabusScope,
  ABHYAS_TRACKS,
  APP_FEATURES_CATALOG,
  FEATURE_CONTROL_SCOPES,
  DEFAULT_FEATURE_CONTROLS,
  PROFILE_BOARDS,
  PROFILE_CLASSES,
  getTracksForProfile,
  pickDefaultTrackForProfile,
  resolveSubjectsForStream,
  normalizeProfileBoard,
  normalizeProfileClassLevel,
  normalizeProfileGoalCategory,
  normalizeProfileStream,
  isOfficialNoticeAutofetchEligible,
  checkFeatureEnabledForProfile,
  renderCourseProfileChangerHtml,
  renderInfoPagesModalHtml,
  renderCountdownCardHtml,
  subjectClassLevelOf,
  subjectBoardOf11,
  isUrduSubjectId,
  isSubjectEnabledForScope,
  CLASS11_BSEB_IDS,
  CLASS11_CBSE_IDS,
  LEGACY_CLASS11_IDS,
  updateCountdownDom,
  renderBoardNoticeItemHtml,
  renderNoticeFeedCardHtml,
  renderNoticesFilterChipsHtml,
  matchExactNcertSubTopic,
  getChapterTopicListShared,
  inferTopicForTextShared,
  buildContentPrefetchPlan,
  KNOWN_THEME_IDS,
  resolveAllowedThemes,
  resolveFeatureAccess,
  sanitizeAllowedThemesList,
  sanitizeFeatureGrantsMap,
};

bootPortalRuntime(sharedDeps);
