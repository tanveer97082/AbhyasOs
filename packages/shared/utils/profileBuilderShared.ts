import { ABHYAS_TRACKS, type AbhyasTrackMeta, type TrackCategoryId } from '@web/ui/abhyasBrand';

export type ProfileGoalCategory = 'board' | 'entrance' | 'competitive';
export type ProfileBoardId = 'CBSE' | 'BSEB' | 'ICSE' | 'State Board';
export type ProfileClassLevel = '6' | '7' | '8' | '9' | '10' | '11' | '12';
export type ProfileStreamId = 'pcmb' | 'pcm' | 'pcb' | 'custom';
export type ProfileLanguageId = 'hindi' | 'urdu';

export interface UnifiedStudentProfile {
  studentName: string;
  studentDistrict: string;
  studentAvatar: string;
  studyMedium: 'en' | 'hi';
  activeLanguageSubject: ProfileLanguageId;
  goalCategory: ProfileGoalCategory;
  board: ProfileBoardId;
  classLevel: ProfileClassLevel;
  stream: ProfileStreamId;
  targetTrackId: string;
  enabledSubjects: string[];
  targetBoardScore: number;
  dailyTargetGoal: number;
  cardsGoal: number;
  chaptersGoal: number;
  themeMode: string;
  aiModelTier: 'lite' | 'standard';
}

export const PROFILE_CLASSES: ProfileClassLevel[] = ['6', '7', '8', '9', '10', '11', '12'];
export const PROFILE_BOARDS: ProfileBoardId[] = ['BSEB', 'CBSE', 'ICSE', 'State Board'];

export const COMPETITION_TRACK_IDS = new Set<string>(
  ABHYAS_TRACKS.filter(
    (t) => t.category === 'top_level_under10' || t.category === 'foundation_6_10' || t.category === 'competitive_entrances',
  ).map((t) => t.id),
);

export function normalizeProfileClassLevel(raw: unknown): ProfileClassLevel {
  const s = String(raw ?? '12')
    .trim()
    .replace(/th$/i, '');
  if (s === '6' || s === '7' || s === '8' || s === '9' || s === '10' || s === '11' || s === '12') {
    return s;
  }
  return '12';
}

export function normalizeProfileBoard(raw: unknown): ProfileBoardId {
  const s = String(raw ?? 'BSEB').trim().toUpperCase();
  if (s === 'CBSE') return 'CBSE';
  if (s === 'ICSE') return 'ICSE';
  if (s === 'STATE BOARD' || s === 'STATE') return 'State Board';
  if (s === 'NCERT') return 'CBSE';
  return 'BSEB';
}

export function normalizeProfileGoalCategory(raw: unknown): ProfileGoalCategory {
  const s = String(raw ?? 'board').trim().toLowerCase();
  if (s === 'entrance' || s === 'top_level_under10' || s === 'foundation_6_10') return 'entrance';
  if (s === 'competitive' || s === 'competitive_entrances') return 'competitive';
  return 'board';
}

export function normalizeProfileStream(raw: unknown): ProfileStreamId {
  const s = String(raw ?? 'pcmb').trim().toLowerCase();
  if (s === 'pcm' || s === 'pcb' || s === 'pcmb' || s === 'custom') return s;
  return 'pcmb';
}

export function baseSubjectOfId(subjectId: string): string {
  const m = String(subjectId || '').match(
    /^(physics|chemistry|mathematics|biology|english|hindi|urdu|socialscience|sanskrit)(10|[6-9]|(cb|bseb)?11)$/,
  );
  return m ? m[1] : String(subjectId || '');
}

export function classBoardSuffix(classLevel: unknown, board: unknown): string {
  const lvl = normalizeProfileClassLevel(classLevel);
  if (lvl === '6' || lvl === '7' || lvl === '8' || lvl === '9' || lvl === '10') return lvl;
  if (lvl === '11') {
    return normalizeProfileBoard(board) === 'BSEB' ? 'bseb11' : 'cb11';
  }
  return '';
}

export function mapSubjectsToClassBoard(
  subjectIds: string[],
  classLevel: unknown,
  board: unknown,
): string[] {
  const sfx = classBoardSuffix(classLevel, board);
  const out: string[] = [];
  const seen = new Set<string>();
  for (const rawId of subjectIds) {
    const base = baseSubjectOfId(rawId);
    if (!base) continue;
    const mapped = `${base}${sfx}`;
    if (!seen.has(mapped)) {
      seen.add(mapped);
      out.push(mapped);
    }
  }
  return out;
}

export function resolveSubjectsForStream(options: {
  classLevel: unknown;
  board: unknown;
  stream: ProfileStreamId;
  activeLanguage?: ProfileLanguageId;
  customSubjects?: string[];
}): string[] {
  const lang: ProfileLanguageId = options.activeLanguage === 'urdu' ? 'urdu' : 'hindi';
  if (options.stream === 'custom' && Array.isArray(options.customSubjects) && options.customSubjects.length > 0) {
    return mapSubjectsToClassBoard(options.customSubjects, options.classLevel, options.board);
  }
  const baseList =
    options.stream === 'pcm'
      ? ['physics', 'chemistry', 'mathematics', 'english', lang]
      : options.stream === 'pcb'
        ? ['biology', 'physics', 'chemistry', 'english', lang]
        : ['biology', 'physics', 'chemistry', 'mathematics', 'english', lang];
  return mapSubjectsToClassBoard(baseList, options.classLevel, options.board);
}

export function getTracksForProfile(
  goalCategory: ProfileGoalCategory,
  classLevel: ProfileClassLevel,
  board: ProfileBoardId,
): AbhyasTrackMeta[] {
  if (goalCategory === 'entrance') {
    return ABHYAS_TRACKS.filter(
      (t) => t.category === 'top_level_under10' || t.category === 'foundation_6_10',
    );
  }
  if (goalCategory === 'competitive') {
    return ABHYAS_TRACKS.filter((t) => t.category === 'competitive_entrances');
  }
  // School board mode: match board first, then show board + bridge tracks
  const prioritizedCategories: TrackCategoryId[] =
    Number(classLevel) <= 9
      ? ['foundation_6_10', 'boards_10_12']
      : ['boards_10_12', 'competitive_entrances'];
  const list = ABHYAS_TRACKS.filter((t) => prioritizedCategories.includes(t.category));
  const boardNeedle = board.toLowerCase();
  return [...list].sort((a, b) => {
    const aMatch = a.id.includes(boardNeedle) || a.name.toLowerCase().includes(boardNeedle) ? 0 : 1;
    const bMatch = b.id.includes(boardNeedle) || b.name.toLowerCase().includes(boardNeedle) ? 0 : 1;
    return aMatch - bMatch;
  });
}

export function pickDefaultTrackForProfile(
  goalCategory: ProfileGoalCategory,
  board: ProfileBoardId,
  classLevel: ProfileClassLevel,
): string {
  if (goalCategory === 'entrance') {
    return Number(classLevel) >= 8 ? 'junior_olympiads' : 'navodaya_jnvst';
  }
  if (goalCategory === 'competitive') {
    return 'neet_ug';
  }
  if (board === 'CBSE') return 'cbse_science';
  if (board === 'ICSE') return 'icse_science';
  if (board === 'State Board') return 'state_boards_science';
  return 'bseb_science';
}

export function inferStreamFromSubjects(subjectIds: string[]): ProfileStreamId {
  const bases = new Set(subjectIds.map((id) => baseSubjectOfId(id)));
  const hasBio = bases.has('biology');
  const hasMath = bases.has('mathematics');
  const hasPhy = bases.has('physics');
  const hasChem = bases.has('chemistry');
  if (hasBio && hasMath && hasPhy && hasChem) return 'pcmb';
  if (!hasBio && hasMath && hasPhy && hasChem) return 'pcm';
  if (hasBio && !hasMath && hasPhy && hasChem) return 'pcb';
  return 'custom';
}

/**
 * Official notification auto-fetch rule:
 * Enabled ONLY for:
 * - Class 9, 10, 11, 12 (CBSE, BSEB, ICSE, State Boards)
 * - Competition Exams (all competitive & under-10/school entrance tracks across any class)
 * Disabled for regular Class 6–8 school board profiles.
 */
export function isOfficialNoticeAutofetchEligible(profile: {
  classLevel?: unknown;
  board?: unknown;
  goalCategory?: unknown;
  targetTrackId?: unknown;
}): boolean {
  const cls = normalizeProfileClassLevel(profile.classLevel);
  if (cls === '9' || cls === '10' || cls === '11' || cls === '12') {
    return true;
  }
  const goal = normalizeProfileGoalCategory(profile.goalCategory);
  if (goal === 'competitive' || goal === 'entrance') {
    return true;
  }
  const tid = String(profile.targetTrackId || '').trim();
  if (tid && COMPETITION_TRACK_IDS.has(tid)) {
    return true;
  }
  return false;
}

export function resolveFeatureRestrictionScopes(profile: {
  classLevel?: unknown;
  board?: unknown;
  goalCategory?: unknown;
  targetTrackId?: unknown;
}): string[] {
  const cls = normalizeProfileClassLevel(profile.classLevel);
  const board = normalizeProfileBoard(profile.board);
  const goal = normalizeProfileGoalCategory(profile.goalCategory);
  const tid = String(profile.targetTrackId || '').trim();
  const scopes = [`class_${cls}`];
  if (board === 'BSEB') scopes.push('board_bseb');
  else if (board === 'CBSE') scopes.push('board_cbse');
  else if (board === 'ICSE') scopes.push('board_icse');
  else scopes.push('board_state');

  const trackMeta = ABHYAS_TRACKS.find((t) => t.id === tid);
  if (
    goal === 'entrance' ||
    trackMeta?.category === 'top_level_under10' ||
    trackMeta?.category === 'foundation_6_10'
  ) {
    scopes.push('comp_under10');
  }
  if (goal === 'competitive' || trackMeta?.category === 'competitive_entrances') {
    scopes.push('comp_senior');
  }
  return scopes;
}

export type AppFeatureId =
  | 'notes_reader'
  | 'ebooks_pdf'
  | 'ebook_download'
  | 'print_export'
  | 'quick_pdf_export'
  | 'revision_flashcards'
  | 'diagram_lab'
  | 'formula_sheet'
  | 'practice_tests'
  | 'cbt_model_papers'
  | 'live_mega_test'
  | 'exam_packs'
  | 'ai_tutor'
  | 'ai_model_download'
  | 'ocr_tools'
  | 'official_notices'
  | 'leaderboard'
  | 'focus_shield'
  | 'voice_tts'
  | 'bookmarks_notes'
  | 'theme_picker';

export interface AppFeatureMeta {
  id: AppFeatureId;
  icon: string;
  labelEn: string;
  labelHi: string;
  group: 'study' | 'practice' | 'tools' | 'community';
}

export const APP_FEATURES_CATALOG: AppFeatureMeta[] = [
  { id: 'notes_reader', icon: '📖', labelEn: 'Notes Reader & NCERT Topics', labelHi: 'नोट्स रीडर व NCERT टॉपिक', group: 'study' },
  { id: 'ebooks_pdf', icon: '📚', labelEn: 'Official E-Books & PDF Viewer', labelHi: 'आधिकारिक ई-बुक व PDF व्यूअर', group: 'study' },
  { id: 'ebook_download', icon: '⬇️', labelEn: 'Official E-Book Offline Download', labelHi: 'ई-बुक ऑफ़लाइन डाउनलोड', group: 'study' },
  { id: 'print_export', icon: '🖨️', labelEn: 'A4 Print & PDF Export Studio', labelHi: 'प्रिंट व PDF एक्सपोर्ट स्टूडियो', group: 'tools' },
  { id: 'quick_pdf_export', icon: '📥', labelEn: 'Quick Reader PDF Download', labelHi: 'क्विक रीडर PDF डाउनलोड', group: 'tools' },
  { id: 'revision_flashcards', icon: '⚡', labelEn: 'Quick Revision & Flashcards', labelHi: 'क्विक रिवीज़न व फ़्लैशकार्ड', group: 'study' },
  { id: 'diagram_lab', icon: '🔬', labelEn: 'Interactive Diagram Lab', labelHi: 'इंटरैक्टिव डायग्राम लैब', group: 'study' },
  { id: 'formula_sheet', icon: '📐', labelEn: 'Formula Pocket Sheet', labelHi: 'फ़ॉर्मूला पॉकेट शीट', group: 'study' },
  { id: 'practice_tests', icon: '📝', labelEn: 'Chapter MCQ, Sprint & Builder', labelHi: 'अध्याय MCQ, स्प्रिंट व बिल्डर', group: 'practice' },
  { id: 'cbt_model_papers', icon: '🖥️', labelEn: 'Full CBT Mock & Model Papers', labelHi: 'पूर्ण CBT मॉक व मॉडल पेपर', group: 'practice' },
  { id: 'live_mega_test', icon: '🔴', labelEn: 'Simultaneous Live Mega Tests', labelHi: 'लाइव मेगा टेस्ट', group: 'practice' },
  { id: 'exam_packs', icon: '🏅', labelEn: 'Competition / Under-10 Exam Packs', labelHi: 'प्रतियोगी / अंडर-10 परीक्षा पैक', group: 'practice' },
  { id: 'ai_tutor', icon: '🤖', labelEn: 'Floating & Offline AI Tutor', labelHi: 'फ़्लोटिंग व ऑफ़लाइन AI ट्यूटर', group: 'tools' },
  { id: 'ai_model_download', icon: '🧠', labelEn: 'Offline AI Model Download', labelHi: 'ऑफ़लाइन AI मॉडल डाउनलोड', group: 'tools' },
  { id: 'ocr_tools', icon: '📷', labelEn: 'Camera / Gallery / Screen-Crop OCR', labelHi: 'कैमरा / गैलरी / स्क्रीन-क्रॉप OCR', group: 'tools' },
  { id: 'official_notices', icon: '🔔', labelEn: 'Official Notices Auto-Fetch', labelHi: 'आधिकारिक सूचना ऑटो-फ़ेच', group: 'community' },
  { id: 'leaderboard', icon: '🏆', labelEn: 'District & All-India Leaderboard', labelHi: 'ज़िला व ऑल-इंडिया लीडरबोर्ड', group: 'community' },
  { id: 'focus_shield', icon: '🛡️', labelEn: 'Focus Shield & Reels Blocker', labelHi: 'फ़ोकस शील्ड व रील्स ब्लॉकर', group: 'tools' },
  { id: 'voice_tts', icon: '🔊', labelEn: 'Read Aloud / Audio Revision', labelHi: 'ऑडियो रिवीज़न (TTS)', group: 'tools' },
  { id: 'bookmarks_notes', icon: '🔖', labelEn: 'Bookmarks, Pinned & Snap Cards', labelHi: 'बुकमार्क, पिन व स्नैप कार्ड', group: 'tools' },
  { id: 'theme_picker', icon: '🎨', labelEn: 'Theme & Accent Picker', labelHi: 'थीम व एक्सेंट चयनकर्ता', group: 'tools' },
];

export interface FeatureScopeOption {
  id: string;
  labelEn: string;
  labelHi: string;
  group: 'class' | 'board' | 'competition';
}

export const FEATURE_CONTROL_SCOPES: FeatureScopeOption[] = [
  { id: 'class_6', labelEn: 'Class 6', labelHi: 'कक्षा 6', group: 'class' },
  { id: 'class_7', labelEn: 'Class 7', labelHi: 'कक्षा 7', group: 'class' },
  { id: 'class_8', labelEn: 'Class 8', labelHi: 'कक्षा 8', group: 'class' },
  { id: 'class_9', labelEn: 'Class 9', labelHi: 'कक्षा 9', group: 'class' },
  { id: 'class_10', labelEn: 'Class 10', labelHi: 'कक्षा 10', group: 'class' },
  { id: 'class_11', labelEn: 'Class 11', labelHi: 'कक्षा 11', group: 'class' },
  { id: 'class_12', labelEn: 'Class 12', labelHi: 'कक्षा 12', group: 'class' },
  { id: 'board_cbse', labelEn: 'CBSE Board', labelHi: 'CBSE बोर्ड', group: 'board' },
  { id: 'board_bseb', labelEn: 'BSEB Board', labelHi: 'BSEB बोर्ड', group: 'board' },
  { id: 'board_icse', labelEn: 'ICSE Board', labelHi: 'ICSE बोर्ड', group: 'board' },
  { id: 'board_state', labelEn: 'State Board', labelHi: 'राज्य बोर्ड', group: 'board' },
  { id: 'comp_under10', labelEn: 'Competition: Under-10 / School Entrances', labelHi: 'प्रतियोगी: अंडर-10 प्रवेश परीक्षाएँ', group: 'competition' },
  { id: 'comp_senior', labelEn: 'Competition: NEET / JEE / IAT / Olympiad', labelHi: 'प्रतियोगी: NEET / JEE / IAT / ओलंपियाड', group: 'competition' },
];

export type ScopeFeatureFlags = Partial<Record<AppFeatureId, boolean>> & {
  allowedThemes?: string[];
};

export interface FeatureControlsConfig {
  version: number;
  updatedAtIso: string;
  restrictionMessageEn: string;
  restrictionMessageHi: string;
  allowedThemes?: string[];
  scopes: Record<string, ScopeFeatureFlags>;
}

export const DEFAULT_FEATURE_CONTROLS: FeatureControlsConfig = {
  version: 1,
  updatedAtIso: '',
  restrictionMessageEn: 'This feature is currently restricted for your selected Class / Competition level by Admin.',
  restrictionMessageHi: 'यह फ़ीचर अभी एडमिन द्वारा आपकी चयनित कक्षा / प्रतियोगी स्तर के लिए प्रतिबंधित है।',
  allowedThemes: [],
  scopes: {},
};

export function checkFeatureEnabledForProfile(
  featureId: AppFeatureId,
  profile: {
    classLevel?: unknown;
    board?: unknown;
    goalCategory?: unknown;
    targetTrackId?: unknown;
  },
  cfg: FeatureControlsConfig,
): { enabled: boolean; restrictedByScope: string | null } {
  const scopes = resolveFeatureRestrictionScopes(profile);
  const scopeMap = cfg?.scopes || {};
  for (const scopeId of scopes) {
    const map = scopeMap[scopeId];
    if (map && map[featureId] === false) {
      return { enabled: false, restrictedByScope: scopeId };
    }
  }
  return { enabled: true, restrictedByScope: null };
}

