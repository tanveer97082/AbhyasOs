// Shared Exam-Pack UI orchestrator & public barrel (web main.ts + Android portalRuntime.js).
// Submodules live under ./examPack/ so each concern remains small and cohesive.

export type {
  ExamPackRenderOptions,
  QuestionMistakeItem,
  ExamPackBindCallbacks,
  AttemptRecord,
  WeakChapterGroup,
  DualProgressSummary,
  ExamDateKey,
  QuestionReportStatus,
  QuestionReport,
  OpenReportContext,
  TeamRoomMember,
  TeamTestConfig,
  TeamRoom,
  TeamTransport,
} from './examPack/shared';

export { renderExamPackHtml } from './examPack/examPackCard';
export { renderTimedMockSectionHtml } from './examPack/timedMock';
export {
  loadAttempts,
  recordAttempts,
  getWeakestChapterGroups,
  mergeAttempts,
  loadExamDates,
  saveExamDate,
  daysLeftForDate,
} from './examPack/attemptsAndDates';
export { type AnalysisRenderProps, renderAnalysisDashboardHtml } from './examPack/analysisDashboard';
export {
  saveQuestionReportLocal,
  loadQuestionReportsLocal,
  renderQuestionReportModalHtml,
  openQuestionReportModal,
  closeQuestionReportModal,
  bindQuestionReportEvents,
} from './examPack/questionReport';
export {
  makeTeamShortCode,
  encodeTeamCode,
  decodeTeamCode,
  encodeTeamResultCode,
  decodeTeamResultCode,
  renderTeamTestHubHtml,
} from './examPack/teamTestHub';
export { renderCompetitivePyqHtml, renderAbhyasChapterWiseHtml } from './examPack/abhyasBank';
export {
  type DualSubjectProgress,
  type DualExamProgress,
  type DualTargetItem,
  type DualDashboardProps,
  renderDualDashboardHtml,
} from './examPack/dualDashboard';
export {
  type JeeFeedNotification,
  type JeeFeedPaper,
  type JeeOfficialFeed,
  renderJeeOfficialCardHtml,
} from './examPack/officialFeedCard';

import type { ExamPackBindCallbacks } from './examPack/shared';
import { bindQuestionReportEvents } from './examPack/questionReport';
import { bindExamPackCardControls } from './examPack/examPackCard';
import { initAbhyasChapterWise } from './examPack/abhyasBank';
import { initTimedMockSection } from './examPack/timedMock';
import { initTeamTestHub } from './examPack/teamTestHub';
import { initDualSyllabus } from './examPack/dualDashboard';

/**
 * Bind all Exam-Pack interactions inside root. Call after every render
 * (elements are recreated each render, like the rest of the app binders).
 */
export function bindExamPackEvents(root: ParentNode, callbacks: ExamPackBindCallbacks = {}): void {
  const doc = (root as Document).querySelectorAll ? root : document;
  bindQuestionReportEvents(callbacks);
  bindExamPackCardControls(doc, callbacks);
  initAbhyasChapterWise(doc, callbacks);
  initTimedMockSection(doc, callbacks);
  initTeamTestHub(doc, callbacks);
  initDualSyllabus(doc, callbacks);
}
