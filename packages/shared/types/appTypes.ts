import type { SubjectiveRubricResult } from '../data/examCalendarData';
import type { SpacedCardRecord } from '../data/examMasteryTools';
import type { NcertTopic } from '../data/topicTaxonomyTools';

export interface UnitModel {
  id: string;
  roman: string;
  titleHindi: string;
  titleEnglish: string;
  bsebWeightage: string;
  chapterIds: number[];
}

export interface ChapterSummary {
  id: number;
  unitId: string;
  unitLabel: string;
  titleHindi: string;
  titleEnglish: string;
  bsebMarksRange: string;
  file?: string;
}

export interface SubjectSummary {
  id: string;
  nameHindi: string;
  nameEnglish: string;
  shortCode: string;
  totalMarksLabel: string;
  subtitleHindi: string;
  units: UnitModel[];
  chapterSummaries: ChapterSummary[];
}

export interface QuestionVariant {
  question: string;
  year: string;
}

export type QuestionType = 'mcq' | 'assertion_reason' | 'match_following' | 'statement_based' | 'case_study';

export interface McqItem {
  id: string;
  /** Advanced question kind (Level 2). Absent in legacy JSON banks => treated as 'mcq'. */
  type?: QuestionType;
  year: string;
  question: string;
  questionEn?: string;
  variants?: QuestionVariant[];
  options: string[];
  optionsEn?: string[];
  correctIndex: number;
  explanation: string;
  explanationEn?: string;
  chapterId?: number;
  chapterTitle?: string;
  source?: string;
  difficulty?: string;
  layer?: 1 | 2 | 3 | 4;
  topicId?: string;
  topicCode?: string;
  subTopicId?: string;
  topicHi?: string;
  topicEn?: string;
  _source?: string;
  _difficulty?: string;
  // Specialized fields for advanced types
  assertion?: string;
  assertionEn?: string;
  reason?: string;
  reasonEn?: string;
  matchPairs?: Array<{ left: string; leftEn?: string; right: string; rightEn?: string }>;
  caseStudyContext?: string;
  caseStudyContextEn?: string;
}

export interface BankFlashcardItem {
  id: string;
  chapterId?: number;
  topicId?: string;
  topicCode?: string;
  subTopicId?: string;
  topicHi?: string;
  topicEn?: string;
  frontHi: string;
  frontEn?: string;
  backHi: string;
  backEn?: string;
  kind?: string;
}

export interface BankTrueFalseItem {
  id: string;
  chapterId?: number;
  topicId?: string;
  topicHi?: string;
  topicEn?: string;
  statementHi: string;
  statementEn?: string;
  isTrue: boolean;
  explanationHi?: string;
  explanationEn?: string;
}

export interface BankMatchPairItem {
  id: string;
  chapterId?: number;
  topicId?: string;
  leftHi: string;
  leftEn?: string;
  rightHi: string;
  rightEn?: string;
}

export interface BankQuickRevPoint {
  id: string;
  chapterId?: number;
  topicCode?: string;
  topicHi?: string;
  topicEn?: string;
  pointHi: string;
  pointEn?: string;
}

export interface PracticeExtraSubjectBank {
  mcqs?: McqItem[];
  shortQuestions?: SubjectiveItem[];
  longQuestions?: SubjectiveItem[];
  flashcards?: BankFlashcardItem[];
  bioDefinitions?: BankFlashcardItem[];
  quickRevisionPoints?: BankQuickRevPoint[];
  trueFalse?: BankTrueFalseItem[];
  matchPairs?: BankMatchPairItem[];
}

export type PracticeCategory = 'all' | 'models' | 'sentup' | 'ncert' | 'vvi' | 'pyq_builder';
export type DifficultyMode = 'board' | 'ncert' | 'vvi';
export type PracticeMode = 'timed' | 'instant';
export type StudyMedium = 'hi' | 'en';
export type ActiveLanguageSubject = 'hindi' | 'urdu';
export type PyqFilterMode = 'all' | 'repeated_vvi' | 'unique_only';

export interface Expected2027Model {
  title?: string;
  titleEn?: string;
  mcqs?: McqItem[];
  shortQuestions?: SubjectiveItem[];
  longQuestions?: SubjectiveItem[];
}

export interface QuickRevMistake {
  id: string;
  subjectId: string;
  chapterId: number;
  kind?: 'mcq' | 'short' | 'long';
  question: string;
  questionEn?: string;
  options: string[];
  optionsEn?: string[];
  correctIndex: number;
  explanation?: string;
  explanationEn?: string;
  modelPoints?: string[];
  modelPointsEn?: string[];
  missedPoints?: string[];
  awardedScore?: number;
  maxMarks?: number;
  subTopicId?: string;
  subTopicCode?: string;
  subTopicLabel?: string;
  unitLabel?: string;
  year?: string;
  missedAt: number;
}

export interface TopicMasteryStat {
  subjectId: string;
  chapterId: number;
  topic: string;
  subTopicId?: string;
  subTopicCode?: string;
  unitLabel?: string;
  correct: number;
  total: number;
  errors?: number;
  lastSource?: 'mcq' | 'short' | 'long' | 'rev';
  lastSeenMs: number;
}

export interface QuickRevState {
  cardMastery: Record<string, SpacedCardRecord>;
  mistakes: QuickRevMistake[];
  sprintBestScore: number;
  sprintsCompleted: number;
  topicStats: Record<string, TopicMasteryStat>;
  dailyProgress?: {
    date: string;
    chaptersDone: string[];
    cardsReviewed: number;
    testsDone: number;
  };
}

export interface RapidSprintSession {
  subjectId: string;
  chapterId: number;
  mcqs: Array<McqItem & { _tag?: string }>;
  idx: number;
  answers: Record<number, number>;
  remainingSec: number;
  finished: boolean;
}

export interface PracticeCatalogItem {
  id: string;
  category: Exclude<PracticeCategory, 'all' | 'pyq_builder'>;
  categoryLabel: string;
  subjectId: string;
  subjectHindi: string;
  year: number;
  title: string;
  patternLabel: string;
  totalMarks: number;
  durationMinutes: number;
  predictedTopics: string[];
  mcqCount: number;
  shortCount: number;
  longCount: number;
  sourceType: 'model' | 'generated';
  paperRef?: ModelPaper;
  difficulty?: DifficultyMode;
  chapterIds?: number[];
  officialPattern?: boolean;
  seed?: number;
}

export interface SubjectiveItem {
  id: string;
  year: string;
  marks: number;
  question: string;
  questionEn?: string;
  variants?: QuestionVariant[];
  answerPoints?: string[];
  answerPointsEn?: string[];
  answer?: string;
  answerEn?: string;
  chapterId?: number;
  chapterTitle?: string;
}

export interface ChapterModel {
  id: number;
  unitId: string;
  unitLabel: string;
  unitLabelEn?: string;
  titleHindi: string;
  titleEnglish: string;
  bsebMarksRange: string;
  overview: string;
  overviewEn?: string;
  keyPointGroups?: Array<{ heading: string; points: string[] }>;
  keyPointGroupsEn?: Array<{ heading: string; points: string[] }>;
  definitions?: Array<{ term: string; englishTerm: string; definition: string }>;
  table?: { title: string; headers: string[]; rows: string[][] } | null;
  tableEn?: { title: string; headers: string[]; rows: string[][] } | null;
  importantFacts?: string[];
  importantFactsEn?: string[];
  mcqs?: McqItem[];
  shortQuestions?: SubjectiveItem[];
  longQuestions?: SubjectiveItem[];
  expected2027?: Expected2027Model;
  diagram?: { title?: string; titleEn?: string; caption?: string; svgMarkup?: string } | null;
  fullNotesHtml?: string;
  fullNotesHtmlEn?: string;
  ncertTopics?: NcertTopic[];
}

export interface SubjectFull extends SubjectSummary {
  chapters: ChapterModel[];
}

export interface ModelPaper {
  id: string;
  subjectId: string;
  subjectHindi: string;
  subjectEnglish: string;
  year: number;
  title: string;
  patternLabel: string;
  totalMarks: number;
  durationMinutes: number;
  mcqChoiceCap: number;
  shortChoiceCap: number;
  longChoiceCap: number;
  predictedTopics: string[];
  mcqCount?: number;
  shortCount?: number;
  longCount?: number;
  mcqs?: McqItem[];
  shortQuestions?: SubjectiveItem[];
  longQuestions?: SubjectiveItem[];
}

export type ExamSectionId = 'A' | 'B' | 'C';

export interface TestRules {
  /** Positive marks awarded per counted correct MCQ (default 1; e.g. 4 for NEET/JEE). */
  marksPerCorrect?: number;
  /** Penalty subtracted per counted wrong MCQ (default 0; e.g. 1 for +4/-1). Never applied to skipped questions. */
  negativeMark?: number;
  /** Optional per-section time budgets in seconds (auto-locks and advances/submits at 0). */
  sectionTimers?: Partial<Record<ExamSectionId, number>>;
  /** Optional per-section BSEB choice caps (defaulting to session caps). */
  choiceCap?: Partial<Record<ExamSectionId, number>>;
  /** Whether post-submit analytics panels are rendered (default true). */
  showAnalytics?: boolean;
}

export interface TestResultSummary {
  mcqEarned: number;
  mcqMax: number;
  mcqAttempted?: number;
  mcqCorrectCount?: number;
  mcqWrongCount?: number;
  mcqUnattemptedCount?: number;
  mcqIgnoredExtra?: number;
  negativePenalty?: number;
  marksPerCorrect?: number;
  negativeMarkPerWrong?: number;
  showAnalytics?: boolean;
  shortEarned: number;
  shortMax: number;
  shortAttemptedCount?: number;
  shortIgnoredExtra?: number;
  longEarned: number;
  longMax: number;
  longAttemptedCount?: number;
  longIgnoredExtra?: number;
  totalEarned: number;
  totalMax: number;
  percentage: number;
  accuracyPct?: number;
  totalTimeSec?: number;
  sectionTimeSec?: { A: number; B: number; C: number };
  chapterBreakdown: Array<{
    subjectId: string;
    subjectHindi: string;
    chapterId: number;
    chapterTitle: string;
    correct: number;
    total: number;
  }>;
  weakSubTopics?: Array<{
    subjectId: string;
    chapterId: number;
    unitLabel: string;
    subTopicCode: string;
    subTopicLabel: string;
    source: 'mcq' | 'short' | 'long';
    scoreText: string;
  }>;
  mistakesAddedCount?: number;
  focusSwitches?: number;
  integrityVerified?: boolean;
  examLocked?: boolean;
  wasOffline?: boolean;
  autoSubmittedByProctor?: boolean;
}

export interface ActiveTestSession {
  id: string;
  subjectId: string;
  subjectHindi: string;
  title: string;
  durationMinutes: number;
  remainingSec: number;
  practiceMode?: PracticeMode;
  modeLabel?: string;
  mcqChoiceCap: number;
  shortChoiceCap: number;
  longChoiceCap: number;
  mcqs: McqItem[];
  shortQuestions: SubjectiveItem[];
  longQuestions: SubjectiveItem[];
  mcqAnswers: Record<number, number>;
  shortDrafts: Record<number, string>;
  shortScores: Record<number, number>;
  shortRevealed: Record<number, boolean>;
  longDrafts: Record<number, string>;
  longScores: Record<number, number>;
  longRevealed: Record<number, boolean>;
  currentIndex?: { A: number; B: number; C: number };
  visited?: { A: Record<number, boolean>; B: Record<number, boolean>; C: Record<number, boolean> };
  markedForReview?: { A: Record<number, boolean>; B: Record<number, boolean>; C: Record<number, boolean> };
  sectionTimeSec?: { A: number; B: number; C: number };
  elapsedSec?: number;
  focusSwitches?: number;
  maxFocusWarnings?: number;
  examLocked?: boolean;
  dndEnabled?: boolean;
  wasOffline?: boolean;
  autoSubmittedByProctor?: boolean;
  proctorNotice?: string;
  eventId?: string;
  modeTag?: string;
  directFromDashboard?: boolean;
  returnToTab?: 'dashboard' | 'notes' | 'revision' | 'tests';
  omrBubbleMode?: boolean;
  omrLockedMcqs?: Record<number, boolean>;
  rules?: TestRules;
  sectionRemainingSec?: Partial<Record<ExamSectionId, number>>;
  lockedSections?: Partial<Record<ExamSectionId, boolean>>;
  submitted: boolean;
  resultSummary: TestResultSummary | null;
}

export type AutoGradeDetail = SubjectiveRubricResult & {
  engine: string;
  subTopicLabel?: string;
  weakTagged?: boolean;
};

export interface TestHistoryReviewSnapshot {
  mcqs: McqItem[];
  shortQuestions: SubjectiveItem[];
  longQuestions: SubjectiveItem[];
  mcqAnswers: Record<number, number>;
  shortDrafts: Record<number, string>;
  longDrafts: Record<number, string>;
  shortScores: Record<number, number>;
  longScores: Record<number, number>;
  mcqChoiceCap: number;
  shortChoiceCap: number;
  longChoiceCap: number;
  autoGradeDetails?: Record<string, AutoGradeDetail>;
}

export interface TestHistoryEntry {
  id: string;
  title: string;
  subjectId: string;
  subjectHindi: string;
  modeLabel?: string;
  practiceMode?: PracticeMode;
  mcqEarned: number;
  mcqMax: number;
  shortEarned?: number;
  shortMax?: number;
  longEarned?: number;
  longMax?: number;
  subjEarned: number;
  subjMax: number;
  totalEarned?: number;
  totalMax?: number;
  percentage: number;
  accuracyPct?: number;
  questionsAttempted: number;
  choiceCapTotal?: number;
  correctCount?: number;
  wrongCount?: number;
  unattemptedCount?: number;
  totalQuestions?: number;
  durationSec?: number;
  sectionTimeSec?: { A: number; B: number; C: number };
  date: string;
  timestampIso?: string;
  focusSwitches?: number;
  integrityVerified?: boolean;
  examLocked?: boolean;
  wasOffline?: boolean;
  autoSubmittedByProctor?: boolean;
  weakChapters?: Array<{ subjectId: string; chapterId: number; chapterTitle: string; pct: number }>;
  reviewSnapshot?: TestHistoryReviewSnapshot;
  eventId?: string;
  modeTag?: string;
  isLiveTest?: boolean;
}

export interface LiveSystemEventArchiveItem {
  eventId: string;
  title: string;
  subjectId: string;
  pattern: string;
  durationMinutes: number;
  chaptersCsv?: string;
  startedAtIso: string;
  endsAtIso?: string;
  lastSeenAtIso: string;
}

export interface ExamEnvironmentStatus {
  isOnline: boolean;
  networkType: string;
  dndGranted: boolean;
  dndActive?: boolean;
  screenPinned?: boolean;
  fullscreenActive?: boolean;
  isLocked: boolean;
  isNativeAndroid: boolean;
}

export interface AnalyticsState {
  history: TestHistoryEntry[];
  streakDays: number;
  lastPracticeDate: string;
  chapterStats: Record<
    string,
    {
      subjectId: string;
      subjectHindi: string;
      chapterId: number;
      chapterTitle: string;
      correct: number;
      total: number;
    }
  >;
  subjectStats: Record<string, { attempts: number; avgPct: number }>;
  resumableTest: ActiveTestSession | null;
}

export interface PrintState {
  fontSizePx: number;
  lineHeight: number;
  marginMm: number;
  columnCount: 1 | 2 | 3;
  orientation: 'portrait' | 'landscape';
  inkMode: 'full' | 'eco' | 'bw';
  hideAnswers: boolean;
  includeTheory: boolean;
  includeDiagrams: boolean;
  includeTables: boolean;
  includeSolvedExamples: boolean;
  includeVvi: boolean;
  includeObjectivePyqs: boolean;
  includeShortPyqs: boolean;
  includeLongPyqs: boolean;
  includeExpected2027: boolean;
  includePageHeader: boolean;
  useHandwrittenFont: boolean;
  pyqFilterMode: PyqFilterMode;
  realPhysicalScale: boolean;
}

export type ActiveTab = 'dashboard' | 'notes' | 'revision' | 'tests' | 'notices';
export type ExportScope = 'single' | 'unit' | 'custom' | 'book';
export type ThemeMode =
  | 'abhyas-dark'
  | 'abhyas-light'
  | 'editorial'
  | 'sepia'
  | 'midnight'
  | 'cyber'
  | 'eye-shield'
  | 'system';
export type PresetPref = 'pocket' | 'exam' | 'large';
export type QrMode =
  | 'chapter_quiz'
  | 'flashcards'
  | 'due_today'
  | 'weak_topics'
  | 'diagram_quiz'
  | 'last_hour'
  | 'rapid_sheet'
  | 'sprint'
  | 'true_false'
  | 'fill_blank'
  | 'autoplay'
  | 'match'
  | 'mistakes';

export interface SubTopicRouteMeta {
  subTopicId?: string;
  subTopicCode?: string;
  subTopicLabel?: string;
  unitLabel?: string;
}

export interface ChapterQuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  subTopicLabel: string;
  subTopicMeta?: SubTopicRouteMeta;
  year?: string;
  rawMcq: McqItem;
}

export interface ChapterQuizSession {
  subjectId: string;
  chapterId: number;
  chapterTitle: string;
  isUrdu: boolean;
  questions: ChapterQuizQuestion[];
  idx: number;
  answers: Record<number, number>;
  startedAt: number;
  finishedAt: number | null;
  finished: boolean;
  reviewFilter: 'all' | 'missed';
}

export interface ChapterQuizScoreRecord {
  bestScore: number;
  total: number;
  attempts: number;
  lastScore: number;
  lastPlayedAt: number;
}

export interface ChapterFocusStat {
  totalMinutes: number;
  sessionsCount: number;
  lastFocusedAt: number;
}

export interface FocusSessionLogEntry {
  id: string;
  subjectId: string;
  chapterId: number;
  chapterTitle: string;
  plannedMin: number;
  actualMin: number;
  completed: boolean;
  endedAt: number;
}

export interface FocusTrackerStore {
  byChapter: Record<string, ChapterFocusStat>;
  history: FocusSessionLogEntry[];
}

export type NotesViewMode = 'subjects' | 'units' | 'reader';

export interface BottomSheetOption {
  value: string;
  label: string;
  sublabel?: string;
}

export interface BottomSheetState {
  mode: 'single' | 'hierarchy';
  target: string;
  title: string;
  searchable?: boolean;
  searchQuery: string;
  selectedValue: string;
  options: BottomSheetOption[];
  subjectId?: string;
  lockedSubject?: boolean;
  returnToPdfBuilder?: boolean;
  selectedChapterIds?: number[];
  expandedUnitIds?: string[];
  selectedTopicIds?: string[];
  selectedSubTopicIds?: string[];
  expandedChapterIds?: number[];
  expandedTopicIds?: string[];
}

export interface MatchPairItem {
  id: string;
  left: string;
  right: string;
}

export interface MatchRoundState {
  key: string;
  leftItems: Array<{ id: string; text: string }>;
  rightItems: Array<{ id: string; text: string }>;
  selectedLeft: string | null;
  selectedRight?: string | null;
  matchedIds: string[];
  wrongPair: { left: string; right: string } | null;
  attempts: number;
}

export interface WebReleaseInfo {
  tagName: string;
  releaseName: string;
  releaseNotes: string;
  publishedAt: string;
  apkName: string;
  apkDownloadUrl: string;
  apkSizeBytes: number;
  htmlUrl: string;
}

export interface AppVersionInfo {
  versionName: string;
  versionCode: number;
  otaBundleVersion: string;
  otaGeneratedAt: string;
  otaFileCount: number;
  otaLastSyncedMs: number;
  readyApkTag: string;
  isAndroidApp: boolean;
}

export interface SavedQuestionBookmark {
  key: string;
  kind: 'mcq' | 'short' | 'long';
  subjectId: string;
  subjectHindi: string;
  chapterId: number;
  chapterTitle: string;
  question: string;
  questionEn?: string;
  options?: string[];
  optionsEn?: string[];
  correctIndex?: number;
  explanation?: string;
  explanationEn?: string;
  answerPoints?: string[];
  answerPointsEn?: string[];
  year?: string;
  savedAt: number;
}

export interface ChapterBookmark {
  subjectId: string;
  subjectHindi: string;
  chapterId: number;
  chapterTitle: string;
  savedAt: number;
}

export interface StoredSettings {
  themeMode: ThemeMode;
  accentColor: string;
  uiScale: number;
  classLevel: '6' | '7' | '8' | '9' | '10' | '11' | '12';
  board11: 'CBSE' | 'BSEB';
  /** Class 12 board set selector: CBSE shows the *cb12 subjects, BSEB (default) the classic set. */
  board12?: 'CBSE' | 'BSEB';
  goalCategory?: 'board' | 'entrance' | 'competitive';
  board?: 'BSEB' | 'CBSE' | 'ICSE' | 'State Board';
  stream?: 'pcmb' | 'pcm' | 'pcb' | 'custom';
  targetTrackId?: string;
  enabledSubjects: string[];
  defaultSubjectId: string;
  defaultPrintPreset: PresetPref;
  studyMedium: StudyMedium;
  activeLanguageSubject: ActiveLanguageSubject;
  subjectiveEvaluator: 'rubric';
  ttsSpeechRate: number;
  useHandwrittenFont: boolean;
  pyqFilterMode: PyqFilterMode;
  studentName: string;
  studentAvatar: string;
  dailyTargetGoal: number;
  targetBoardScore: number;
}

export interface CustomSnapFlashcard {
  id: string;
  subjectId: string;
  chapterId: number;
  front: string;
  back: string;
  isUrdu?: boolean;
  createdAt: number;
}

export interface DailyTargetPlan {
  focusSubjectId: string;
  chaptersGoal: 1 | 2 | 3;
  cardsGoal: 5 | 10 | 20 | 30;
  questionsGoal: 10 | 15 | 25 | 40 | 60;
  practiceLayer: 0 | 1 | 2 | 3 | 4;
  pacePreset: 'sprint' | 'standard' | 'topper';
}

export interface InProgressNoteEntry {
  subjectId: string;
  chapterId: number;
  subjectName: string;
  chapterTitle: string;
  updatedAt: number;
}

export interface InProgressRevisionEntry {
  subjectId: string;
  chapterId: number;
  mode: string;
  currentIdx: number;
  total: number;
  updatedAt: number;
}

export interface BoardBlueprint {
  is100: boolean;
  totalMarks: number;
  durationMin: number;
  mcqTotal: number;
  mcqCap: number;
  shortTotal: number;
  shortCap: number;
  longTotal: number;
  longCap: number;
}
