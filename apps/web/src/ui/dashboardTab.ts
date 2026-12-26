import type { AppState } from '../main';
import type { AppFeatureId } from '../services/featureControlService';
import type {
  DailyTargetPlan,
  SubjectSummary,
} from '@shared/types/appTypes';
import type {
  AttemptRecord,
  ExamDateKey,
  JeeOfficialFeed,
} from '@shared/utils/examPackUiShared';
import { getActiveExamCalendar, getAvailableExamYears, getRollingSevenDayStreak } from '@shared/data/examCalendarData';
import { getExamTrackPackById } from '@shared/data/examTrackPacks';
import { classifySyllabusScope } from '@shared/data/syllabusScope';
import { renderCountdownCardHtml } from '@shared/utils/countdownShared';
import { ABHYAS_TRACKS, getTrackMetaById } from './abhyasBrand';
import { renderAndroidAppDownloadCardHtml } from './androidAppDownloadCard';
import { computeDashboardStats } from './dashboardPage';
import { renderSubjectIndicatorBadgeHtml } from './studentAvatars';
import { fetchLatestGithubRelease, GITHUB_RELEASES_WEB_URL } from '../services/appDownloadService';
import { isMasterAdminEmail } from '../services/masterFirebase';
import { isUrduSubjectId } from '@shared/utils/subjectScopeShared';
import { baseSubjectIdOf } from '@shared/utils/bsebBlueprint';
import { esc } from '@shared/utils/mathSanitizer';

export interface DashboardTabDeps {
  state: AppState;
  ui: (_en: string, _hi: string) => string;
  useEnglishFor: (_subjectId: string) => boolean;
  formatSubjectDisplayName: (_s: SubjectSummary) => string;
  getVisibleSubjects: () => SubjectSummary[];
  isSubjectEnabled: (_subjectId: string) => boolean;
  isFeatureActive: (_featureId: AppFeatureId) => boolean;
  renderFeatureRestrictedCardHtml: (_featureId: AppFeatureId) => string;
  getDailyProgressToday: () => { chaptersDone: string[]; cardsReviewed: number; testsDone: number };
  getAutoShuffledTargetSubject: (_subs: SubjectSummary[]) => SubjectSummary | undefined;
  getSubjectCompletedChaptersCount: (_subjectId: string) => number;
  getOverallChapterCompletionProgress: (_enabledIds?: string[]) => { completed: number; total: number; pct: number };
  isChapterCompleted: (_subjectId: string, _chapterId: number) => boolean;
  getDisplayStudentName: () => string;
  renderCommunityLiveBannersHtml: () => string;
  renderRoleFrontPageHtml: (_role: string) => string;
  getExamPackUiModule: () => typeof import('@shared/utils/examPackUiShared') | null;
  renderExamPackUiLoadingHtml: () => string;
  getJeeOfficialFeedCache: () => JeeOfficialFeed | null;
  getNeetOfficialFeedCache: () => JeeOfficialFeed | null;
  loadAttempts: () => AttemptRecord[];
  loadExamDates: () => Record<ExamDateKey, string>;
  getNativeBridge: () => unknown;
  formatFileBytes: (_bytes: number) => string;
  renderApp: () => void;
}

export function getTodayTargetStatus(deps: Pick<DashboardTabDeps, 'state' | 'getDailyProgressToday'>): {
  step1Done: boolean;
  step2Done: boolean;
  step3Done: boolean;
  stepsDoneCount: number;
  chaptersDone: number;
  cardsReviewed: number;
  testsDone: number;
  plan: DailyTargetPlan;
} {
  const dp = deps.getDailyProgressToday();
  const plan = deps.state.targetPlan;
  const step1Done = dp.chaptersDone.length >= plan.chaptersGoal;
  const step2Done = dp.cardsReviewed >= plan.cardsGoal;
  const step3Done = dp.testsDone >= 1;
  const stepsDoneCount = (step1Done ? 1 : 0) + (step2Done ? 1 : 0) + (step3Done ? 1 : 0);
  return {
    step1Done,
    step2Done,
    step3Done,
    stepsDoneCount,
    chaptersDone: dp.chaptersDone.length,
    cardsReviewed: dp.cardsReviewed,
    testsDone: dp.testsDone,
    plan,
  };
}

export function getTargetLayerLabel(
  ui: (_en: string, _hi: string) => string,
  layer: 0 | 1 | 2 | 3 | 4,
): string {
  if (layer === 1) return ui('L1 Easy Foundation', 'L1 आसान नींव');
  if (layer === 2) return ui('L2 Moderate Concept', 'L2 मध्यम अवधारणा');
  if (layer === 3) return ui('L3 Board VVI / PYQ', 'L3 बोर्ड VVI / PYQ');
  if (layer === 4) return ui('L4 Hard / HOTS', 'L4 कठिन / HOTS');
  return ui('Balanced Mix (L1–L4)', 'संतुलित मिश्रण (L1–L4)');
}

export function renderTargetSetupWizardControlsHtml(
  deps: Pick<DashboardTabDeps, 'state' | 'ui' | 'getAutoShuffledTargetSubject' | 'formatSubjectDisplayName'>,
  subs: SubjectSummary[],
): string {
  const { ui } = deps;
  const plan = deps.state.targetPlan;
  const autoSub = deps.getAutoShuffledTargetSubject(subs);
  const presets: Array<{ id: 'sprint' | 'standard' | 'topper'; title: string; meta: string }> = [
    { id: 'sprint', title: ui('⚡ 30m Sprint', '⚡ 30 मि. स्प्रिंट'), meta: ui('1 Ch · 10 Cards · 15 Qs', '1 Ch · 10 कार्ड · 15 Q') },
    { id: 'standard', title: ui('🎯 60m Standard', '🎯 60 मि. मानक'), meta: ui('1 Ch · 20 Cards · 25 Qs', '1 Ch · 20 कार्ड · 25 Q') },
    { id: 'topper', title: ui('🏆 90m Topper', '🏆 90 मि. टॉपर'), meta: ui('2 Ch · 30 Cards · 40 Qs', '2 Ch · 30 कार्ड · 40 Q') },
  ];
  const layers: Array<{ id: 0 | 1 | 2 | 3 | 4; label: string }> = [
    { id: 0, label: ui('Mix L1–L4', 'मिश्रण L1–L4') },
    { id: 1, label: ui('L1 Easy', 'L1 आसान') },
    { id: 2, label: ui('L2 Moderate', 'L2 मध्यम') },
    { id: 3, label: ui('L3 Board VVI', 'L3 बोर्ड VVI') },
    { id: 4, label: ui('L4 Hard', 'L4 कठिन') },
  ];
  return `
    <div class="target-wizard-panel" aria-label="${ui('Target Setup Wizard', 'लक्ष्य सेटअप विज़ार्ड')}" style="margin-bottom:0;">
      <div class="target-wizard-step-label">1. ${ui('Quick Pace Preset', 'त्वरित अभ्यास गति चुनें')}</div>
      <div class="target-wizard-chips">
        ${presets
          .map(
            (pr) => `
            <button type="button" class="target-wizard-chip ${plan.pacePreset === pr.id ? 'active' : ''}" data-tw-preset="${pr.id}">
              ${esc(pr.title)} · <span style="opacity:0.82;font-weight:600;">${esc(pr.meta)}</span>
            </button>
          `,
          )
          .join('')}
      </div>

      <div class="target-wizard-step-label">2. ${ui('Subject Mode', 'विषय मोड')}</div>
      <div style="padding:8px 10px;border-radius:9px;border:1px solid var(--brand);background:var(--brand-soft);font-size:11.4px;font-weight:800;color:var(--ink);margin-bottom:10px;">
        🔀 ${ui('Auto-Shuffle Mode Active', 'ऑटो-शफ़ल मोड सक्रिय')} ·
        <span style="font-weight:700;color:var(--brand);">${esc(autoSub ? deps.formatSubjectDisplayName(autoSub) : ui('All Subjects', 'सभी विषय'))}</span>
        <div style="font-size:10.4px;font-weight:600;color:var(--muted);margin-top:2px;">
          ${ui('Subjects rotate automatically across your active Class 12 syllabus.', 'आपके सक्रिय कक्षा 12 के विषय अपने-आप शफ़ल होकर बदलते रहते हैं।')}
        </div>
      </div>

      <div class="target-wizard-step-label">3. ${ui('Fine-Tune Daily Goals & Difficulty Layer', 'दैनिक लक्ष्य और स्तर अनुकूलित करें')}</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;margin-bottom:8px;">
        <div>
          <div style="font-size:10.6px;font-weight:700;color:var(--muted);margin-bottom:4px;">${ui('Chapters / Day', 'अध्याय / दिन')}</div>
          <div class="target-wizard-chips" style="margin-bottom:0;">
            ${([1, 2, 3] as const)
              .map((n) => `<button type="button" class="target-wizard-chip ${plan.chaptersGoal === n ? 'active' : ''}" data-tw-ch="${n}">${n} Ch</button>`)
              .join('')}
          </div>
        </div>
        <div>
          <div style="font-size:10.6px;font-weight:700;color:var(--muted);margin-bottom:4px;">${ui('Revision Cards', 'रिवीज़न कार्ड')}</div>
          <div class="target-wizard-chips" style="margin-bottom:0;">
            ${([10, 20, 30] as const)
              .map((n) => `<button type="button" class="target-wizard-chip ${plan.cardsGoal === n ? 'active' : ''}" data-tw-cards="${n}">${n}</button>`)
              .join('')}
          </div>
        </div>
        <div>
          <div style="font-size:10.6px;font-weight:700;color:var(--muted);margin-bottom:4px;">${ui('Practice Questions', 'अभ्यास प्रश्न')}</div>
          <div class="target-wizard-chips" style="margin-bottom:0;">
            ${([15, 25, 40, 60] as const)
              .map((n) => `<button type="button" class="target-wizard-chip ${plan.questionsGoal === n ? 'active' : ''}" data-tw-qs="${n}">${n} Q</button>`)
              .join('')}
          </div>
        </div>
      </div>

      <div style="font-size:10.6px;font-weight:700;color:var(--muted);margin-bottom:4px;">${ui('Practice Layer (Step 3)', 'अभ्यास स्तर (चरण 3)')}</div>
      <div class="target-wizard-chips" style="margin-bottom:10px;">
        ${layers
          .map((l) => `<button type="button" class="target-wizard-chip ${plan.practiceLayer === l.id ? 'active' : ''}" data-tw-layer="${l.id}">${esc(l.label)}</button>`)
          .join('')}
      </div>

      <div style="display:flex;align-items:center;justify-content:flex-end;gap:8px;padding-top:8px;border-top:1px solid var(--border-subtle, var(--border));">
        <button type="button" class="btn btn-primary btn-sm" id="btnSaveTargetWizard">✓ ${ui('Save Target Settings', 'लक्ष्य सेटिंग सहेजें')}</button>
      </div>
    </div>
  `;
}

export function isOwnerFrontProfile(state: Pick<AppState, 'fb'>): boolean {
  return isMasterAdminEmail(state.fb.profile?.email);
}

export function getFrontPageRole(state: Pick<AppState, 'demoStudentMode' | 'demoStudentProfile' | 'fb'>): string {
  if (state.demoStudentMode && state.demoStudentProfile) return 'student';
  const real = state.fb.profile?.role;
  if (!real) return 'student';
  if ((real === 'admin' || real === 'tester') && state.fb.viewAsRole) {
    return state.fb.viewAsRole;
  }
  if (real === 'admin') return isOwnerFrontProfile(state) ? 'owner' : 'admin';
  return real;
}

export function readImportedBankCountBySubject(): Record<string, number> {
  try {
    const parsed = JSON.parse(
      localStorage.getItem('abhyasos.questionBank.imported.v1') || '[]',
    ) as Array<{ subject?: string }>;
    const counts: Record<string, number> = {};
    if (Array.isArray(parsed)) {
      for (const q of parsed) {
        const subject = String(q?.subject || 'Other');
        counts[subject] = (counts[subject] || 0) + 1;
      }
    }
    return counts;
  } catch {
    return {};
  }
}

export function renderDemoStudentBuilderHtml(
  state: Pick<AppState, 'demoBuilderOpen'>,
  ui: (_en: string, _hi: string) => string,
): string {
  if (!state.demoBuilderOpen) return '';
  return `
    <div class="settings-card">
      <div class="settings-card-head"><h3>🎭 ${ui('Demo Student Profile Builder', 'Demo Student Profile Builder')}</h3></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input type="text" id="inpDemoName" class="fb-input" placeholder="${ui('Demo student name', 'Demo छात्र नाम')}" style="flex:1;min-width:160px;" />
        <select id="selDemoClass" class="fb-input">${[6, 7, 8, 9, 10, 11, 12].map((c) => `<option value="${c}" ${c === 10 ? 'selected' : ''}>Class ${c}</option>`).join('')}</select>
        <select id="selDemoTrack" class="fb-input">${ABHYAS_TRACKS.map((tr) => `<option value="${esc(tr.id)}">${esc(tr.badge)} ${esc(tr.name)}</option>`).join('')}</select>
        <button type="button" class="btn btn-primary btn-sm" id="btnCreateDemoStudent">🎭 ${ui('Create & View Demo Student', 'Demo Student बनाएँ व देखें')}</button>
      </div>
      <p class="fb-cell-sub" style="margin-top:6px;">${ui('Demo profile sirf is device par simulated hai — real Firestore profile/settings untouched rehte hain.', 'Demo profile केवल इस device पर simulated है।')}</p>
    </div>`;
}

export function renderDashKpiCellHtml(
  ui: (_en: string, _hi: string) => string,
  val: string,
  lbl: string,
  opts?: { variant?: 'brand' | 'ok' | 'warn' | 'info' | 'muted'; badge?: string; skeleton?: boolean; buttonId?: string },
): string {
  const valCls = opts?.variant ? `dash-kpi-val ${opts.variant}` : 'dash-kpi-val';
  const innerVal = opts?.skeleton
    ? `<span class="kpi-skeleton" role="status" aria-label="${esc(ui('Loading', 'लोड हो रहा है'))}"></span>`
    : esc(val);
  const badgeHtml = opts?.badge
    ? `<span class="dash-kpi-badge ${opts.variant || 'muted'}">${esc(opts.badge)}</span>`
    : '';
  const content = `<div class="dash-kpi-top"><div class="${valCls}">${innerVal}</div>${badgeHtml}</div><div class="dash-kpi-lbl">${esc(lbl)}</div>`;
  if (opts?.buttonId) {
    return `<button type="button" class="dash-kpi-cell interactive" id="${esc(opts.buttonId)}">${content}</button>`;
  }
  return `<div class="dash-kpi-cell">${content}</div>`;
}

export function renderDashKpiGridHtml(cells: string[], variant: 'role' | 'dash' = 'dash'): string {
  const cls = variant === 'role' ? 'role-kpi-grid' : 'dash-kpi-grid-4';
  return `<div class="${cls}">${cells.join('')}</div>`;
}

export function renderRoleActionCardHtml(title: string, bodyHtml: string, actionsHtml = ''): string {
  return `<div class="settings-card"><h3>${title}</h3>${bodyHtml}${actionsHtml ? `<div class="role-actions-row">${actionsHtml}</div>` : ''}</div>`;
}

export function renderViewAsSwitcherCardHtml(ui: (_en: string, _hi: string) => string): string {
  const roles = [
    { id: 'admin', label: '👑 Owner/Admin' },
    { id: 'tutor', label: '👨‍🏫 Tutor' },
    { id: 'mentor', label: '🧭 Mentor' },
    { id: 'student', label: '🎓 Student' },
    { id: 'tester', label: '🧪 Tester' },
  ];
  return renderRoleActionCardHtml(
    `👁️ ${ui('View As Switcher', 'View As Switcher')}`,
    '',
    roles
      .map((r) => `<button type="button" class="btn btn-sm" data-set-view-as-role="${esc(r.id)}">${esc(r.label)}</button>`)
      .join(''),
  );
}

export function renderDashSvgChartWrapHtml(
  title: string,
  metaHtml: string,
  svgBodyHtml: string,
  extraStyle = '',
): string {
  const styleAttr = extraStyle ? ` style="${extraStyle}"` : '';
  return `
    <div class="dash-svg-chart-wrap"${styleAttr}>
      <div class="dash-svg-chart-head">
        <span class="dash-svg-chart-title">${title}</span>
        <span class="dash-svg-chart-meta">${metaHtml}</span>
      </div>
      ${svgBodyHtml}
    </div>
  `;
}

let latestReleaseAutoChecked = false;
let latestReleaseAutoCooldownUntil = 0;

export function ensureLatestReleaseLoadedSilent(
  deps: Pick<DashboardTabDeps, 'state' | 'getNativeBridge' | 'renderApp'>,
): void {
  const { state } = deps;
  if (
    deps.getNativeBridge() ||
    state.latestRelease ||
    state.updateChecking ||
    latestReleaseAutoChecked ||
    Date.now() < latestReleaseAutoCooldownUntil
  ) {
    return;
  }
  latestReleaseAutoChecked = true;
  queueMicrotask(() => {
    void (async () => {
      state.updateChecking = true;
      try {
        const result = await fetchLatestGithubRelease();
        if (result.ok) {
          state.latestRelease = result.rel;
          state.updateStatusText = `Release ${result.rel.tagName} found on GitHub Releases.`;
        } else {
          state.updateStatusText = result.message;
          latestReleaseAutoChecked = false;
          latestReleaseAutoCooldownUntil = Date.now() + 30_000;
        }
      } catch (err) {
        state.updateStatusText = `Unable to reach GitHub API: ${String(err)}`;
        latestReleaseAutoChecked = false;
        latestReleaseAutoCooldownUntil = Date.now() + 30_000;
      } finally {
        state.updateChecking = false;
        deps.renderApp();
      }
    })();
  });
}

export function renderGetAndroidAppCardHtml(
  deps: Pick<DashboardTabDeps, 'state' | 'getNativeBridge' | 'renderApp' | 'formatFileBytes' | 'ui'>,
): string {
  if (deps.getNativeBridge()) return '';
  ensureLatestReleaseLoadedSilent(deps);
  return renderAndroidAppDownloadCardHtml({
    latestRelease: deps.state.latestRelease,
    checking: deps.state.updateChecking,
    releasesWebUrl: GITHUB_RELEASES_WEB_URL,
    formatFileBytes: deps.formatFileBytes,
    ui: deps.ui,
  });
}

const TEAM_TEST_SUBJECT_LABELS_EN: Record<string, string> = {
  physics: 'Physics',
  chemistry: 'Chemistry',
  mathematics: 'Mathematics',
  biology: 'Biology',
  english: 'English',
  hindi: 'Hindi',
};
const TEAM_TEST_SUBJECT_LABELS_HI: Record<string, string> = {
  physics: 'भौतिक विज्ञान',
  chemistry: 'रसायन विज्ञान',
  mathematics: 'गणित',
  biology: 'जीव विज्ञान',
  english: 'अंग्रेजी',
  hindi: 'हिन्दी',
};

function teamTestSubjectLabel(base: string, isEn: boolean): string {
  return isEn ? (TEAM_TEST_SUBJECT_LABELS_EN[base] || base) : (TEAM_TEST_SUBJECT_LABELS_HI[base] || base);
}

/** Build Team Test Subject/Pattern dropdown options from the visible subject scope for the
 *  selected Exam + Class (state.activeTrackId → exam, state.settings.classLevel → class),
 *  with a sensible built-in fallback so the dropdown never shows 0 options. */
export function computeTeamTestSubjectScope(
  exam: string,
  classLevel: string,
  visibleSubjects: SubjectSummary[],
  isEn: boolean,
): Array<{ value: string; label: string }> {
  const cls = String(classLevel || '').replace(/[^0-9]/g, '') || '12';
  const boardSubjectId = (base: string): string =>
    cls === '12' ? base : cls === '11' ? `${base}cb11` : `${base}${cls || '12'}`;
  const visibleBases = new Set(visibleSubjects.map((s) => baseSubjectIdOf(s.id)));
  const allLabel = isEn ? 'All Subjects (Full Pattern)' : 'सभी विषय (पूर्ण पैटर्न)';

  const fromBases = (entries: Array<{ base: string; value: string }>): Array<{ value: string; label: string }> =>
    entries
      .filter((e) => visibleBases.has(e.base))
      .map((e) => ({ value: e.value, label: teamTestSubjectLabel(e.base, isEn) }));

  if (exam === 'NEET') {
    const opts = [{ value: 'ALL', label: allLabel }, ...fromBases([
      { base: 'physics', value: 'Physics' },
      { base: 'chemistry', value: 'Chemistry' },
      { base: 'biology', value: 'Biology' },
    ])];
    return opts.length > 1 ? opts : [{ value: 'ALL', label: allLabel }];
  }
  if (exam === 'JEE') {
    const opts = [{ value: 'ALL', label: allLabel }, ...fromBases([
      { base: 'physics', value: 'Physics' },
      { base: 'chemistry', value: 'Chemistry' },
      { base: 'mathematics', value: 'Mathematics' },
    ])];
    return opts.length > 1 ? opts : [{ value: 'ALL', label: allLabel }];
  }
  // Board / competitive — one option per visible subject for this class.
  const seen = new Set<string>();
  const opts: Array<{ value: string; label: string }> = [];
  for (const s of visibleSubjects) {
    const base = baseSubjectIdOf(s.id);
    if (base !== 'physics' && base !== 'chemistry' && base !== 'mathematics' && base !== 'biology' && base !== 'english' && base !== 'hindi') continue;
    const value = boardSubjectId(base);
    if (seen.has(value)) continue;
    seen.add(value);
    opts.push({ value, label: teamTestSubjectLabel(base, isEn) });
  }
  return opts.length ? opts : [{ value: boardSubjectId('physics'), label: teamTestSubjectLabel('physics', isEn) }];
}

export function renderDashboardTabHtml(deps: DashboardTabDeps): string {
  const { state, ui } = deps;
  const frontRole = getFrontPageRole(state);
  if (frontRole !== 'student' && frontRole !== 'topper') {
    return deps.renderRoleFrontPageHtml(frontRole);
  }
  const subs = deps.getVisibleSubjects();
  if ((!state.qrSubjectId || !deps.isSubjectEnabled(state.qrSubjectId)) && subs[0]) {
    state.qrSubjectId = subs[0].id;
  }
  const examCalendar = getActiveExamCalendar(state.countdownExamYear);
  state.countdownExamYear = examCalendar.year;
  const availableExamYears = getAvailableExamYears();
  const enabledSlots = examCalendar.slots.filter((slot) => deps.isSubjectEnabled(slot.subjectId));
  const countdownSlots = enabledSlots.length > 0 ? enabledSlots : examCalendar.slots;
  if (!countdownSlots.some((slot) => slot.subjectId === state.countdownSubjectId)) {
    state.countdownSubjectId = countdownSlots[0].subjectId;
  }
  const activeSlot = countdownSlots.find((slot) => slot.subjectId === state.countdownSubjectId) || countdownSlots[0];
  const kpi = computeDashboardStats({
    history: state.analytics.history || [],
    chapterStats: state.analytics.chapterStats || {},
    streakDays: state.analytics.streakDays || 1,
    effectiveStreakDays: state.streakFreezeInfo?.effectiveStreakDays || 1,
  });
  const resumable = state.analytics.resumableTest;
  const chProg = deps.getOverallChapterCompletionProgress();
  const isEn = state.settings.studyMedium === 'en';
  const sevenDays = getRollingSevenDayStreak(
    state.activeStudyDates,
    isEn,
    state.streakFreezeInfo?.state.frozenDates || [],
  );
  const targetStatus = getTodayTargetStatus(deps);
  const syllabusPct = chProg.total > 0 ? Math.round((chProg.completed / chProg.total) * 100) : 0;
  const ringR = 36;
  const ringCirc = 2 * Math.PI * ringR;
  const ringOffset = ringCirc * (1 - syllabusPct / 100);

  const activeTrack = getTrackMetaById(state.activeTrackId);
  let html = `<div class="portal-wrap dash-ambient-canvas">`;
  html += deps.renderCommunityLiveBannersHtml();
  if (state.demoStudentMode && state.demoStudentProfile) {
    html += `<div class="settings-card" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">🎭 ${ui('Demo Student:', 'Demo Student:')} <strong>${esc(state.demoStudentProfile.name)}</strong> · Class ${esc(state.demoStudentProfile.classLevel)} · ${esc(getTrackMetaById(state.demoStudentProfile.trackId).shortName)} <button type="button" class="btn btn-sm" id="btnExitDemoStudent">✕ ${ui('Exit Demo', 'Demo बंद करें')}</button></div>`;
  }

  html += `
    <section class="dash-hero" aria-label="${ui('Study overview', 'अध्ययन सारांश')}">
      <div class="dash-hero-text">
        <h2>${ui('Welcome back', 'वापस स्वागत है')}, ${esc(deps.getDisplayStudentName())}</h2>
        <p>${esc(new Date().toLocaleDateString(isEn ? 'en-IN' : 'hi-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))} · ${ui('Target', 'लक्ष्य')} ${state.settings.targetBoardScore || 90}%+</p>
      </div>
      <button type="button" class="dash-hero-streak" id="btnDashHeroStreak" aria-label="${ui('Study Streak & Daily Goal Breakdown', 'अध्ययन स्ट्रीक और दैनिक लक्ष्य विवरण')}">🔥 ${isEn ? `${kpi.streak}d` : `${kpi.streak} दिन`} · ${ui('day streak', 'दिन की स्ट्रीक')}</button>
    </section>
    <nav class="dash-quick-actions" aria-label="${ui('Quick actions', 'त्वरित कार्रवाइयाँ')}">
      ${deps.isFeatureActive('print_export') ? `<button type="button" id="btnDashPrintStudio">🖨️ ${ui('Print Studio', 'प्रिंट स्टूडियो')}</button>` : ''}
      <button type="button" data-tab="tests">📝 ${ui('CBT / Quiz', 'सीबीटी / क्विज़')}</button>
      <button type="button" data-tab="revision">⚡ ${ui('Quick Revision', 'त्वरित रिविज़न')}</button>
      <button type="button" data-tab="notes">📚 ${ui('Library', 'लाइब्रेरी')}</button>
    </nav>`;

  html += renderCountdownCardHtml({
    year: examCalendar.year,
    availYears: availableExamYears.filter((yr) => yr >= 2027),
    activeSlot,
    pills: countdownSlots,
    selectedSubjectId: activeSlot.subjectId,
    useEn: isEn,
    daysId: 'cdDays',
    hoursId: 'cdHours',
    minsId: 'cdMins',
    kickerText: `${activeTrack.shortName} · ${ui(`Exam Countdown ${examCalendar.year}`, `परीक्षा काउंटडाउन ${examCalendar.year}`)}`,
    yearAriaLabel: ui('Exam Session Year', 'परीक्षा सत्र वर्ष'),
    daysLabel: ui('DAYS', 'दिन'),
    hoursLabel: ui('HOURS', 'घंटे'),
    minsLabel: ui('MINS', 'मिनट'),
    padDays: true,
  });

  if (deps.isFeatureActive('practice_tests')) {
    const teamPreset = state.activeTrackId.startsWith('neet') ? 'NEET' : state.activeTrackId.startsWith('jee') ? 'JEE' : state.activeTrackId === 'board_neet_jee' ? 'board' : 'competitive';
    const classLevel = state.settings.classLevel || '12';
    const subjectScope = computeTeamTestSubjectScope(teamPreset, classLevel, deps.getVisibleSubjects(), state.settings.studyMedium === 'en');
    const examPackUi = deps.getExamPackUiModule();
    if (examPackUi) html += examPackUi.renderTeamTestHubHtml({ isEn: state.settings.studyMedium === 'en', presetExam: teamPreset, classLevel, subjectScope });
    else html += deps.renderExamPackUiLoadingHtml();
  }

  {
    const examPack = getExamTrackPackById(state.activeTrackId);
    if (examPack) {
      if (deps.isFeatureActive('exam_packs')) {
        const examPackUi = deps.getExamPackUiModule();
        if (examPackUi) html += examPackUi.renderExamPackHtml(examPack, {
          isEn: state.settings.studyMedium === 'en',
          selectedTrackId: state.activeTrackId,
        });
        else html += deps.renderExamPackUiLoadingHtml();
      } else {
        html += deps.renderFeatureRestrictedCardHtml('exam_packs');
      }
    } else if (state.activeTrackId === 'jee_main_adv') {
      if (deps.isFeatureActive('exam_packs')) {
        const examPackUi = deps.getExamPackUiModule();
        if (examPackUi) html += examPackUi.renderJeeOfficialCardHtml(deps.getJeeOfficialFeedCache(), state.settings.studyMedium === 'en', 'JEE', { attempts: deps.loadAttempts(), completedKeys: Object.keys(state.completedChapters), examDates: deps.loadExamDates() });
        else html += deps.renderExamPackUiLoadingHtml();
      } else {
        html += deps.renderFeatureRestrictedCardHtml('exam_packs');
      }
    } else if (state.activeTrackId === 'neet_ug') {
      if (deps.isFeatureActive('exam_packs')) {
        const examPackUi = deps.getExamPackUiModule();
        if (examPackUi) html += examPackUi.renderJeeOfficialCardHtml(deps.getNeetOfficialFeedCache(), state.settings.studyMedium === 'en', 'NEET', { attempts: deps.loadAttempts(), completedKeys: Object.keys(state.completedChapters), examDates: deps.loadExamDates() });
        else html += deps.renderExamPackUiLoadingHtml();
      } else {
        html += deps.renderFeatureRestrictedCardHtml('exam_packs');
      }
    } else if (state.activeTrackId === 'board_neet_jee') {
      if (deps.isFeatureActive('exam_packs')) {
        const dualGroups: Array<{ subject: string; neet: boolean; jee: boolean; ids: string[] }> = [
          { subject: 'Physics', neet: true, jee: true, ids: ['physicscb11', 'physics'] },
          { subject: 'Chemistry', neet: true, jee: true, ids: ['chemistrycb11', 'chemistry'] },
          { subject: 'Biology', neet: true, jee: false, ids: ['biologycb11', 'biology'] },
          { subject: 'Mathematics', neet: false, jee: true, ids: ['mathematicscb11', 'mathematics'] },
        ];
        let dualDone = 0;
        let dualTotal = 0;
        const examAgg: Record<'board' | 'neet' | 'jee', { done: number; total: number }> = {
          board: { done: 0, total: 0 },
          neet: { done: 0, total: 0 },
          jee: { done: 0, total: 0 },
        };
        const dualSubjects = dualGroups.map((g) => {
          let done = 0;
          let total = 0;
          for (const sid of g.ids) {
            const summary = state.subjectsIndex.find((s) => s.id === sid);
            if (!summary) continue;
            total += summary.chapterSummaries.length;
            done += deps.getSubjectCompletedChaptersCount(sid);
            for (const ch of summary.chapterSummaries) {
              const isDone = deps.isChapterCompleted(sid, ch.id);
              examAgg.board.total += 1;
              if (isDone) examAgg.board.done += 1;
              const titleEn = ch.titleEnglish || ch.titleHindi || '';
              if (g.neet && classifySyllabusScope('NEET', g.subject, titleEn) === 'current') {
                examAgg.neet.total += 1;
                if (isDone) examAgg.neet.done += 1;
              }
              if (g.jee && classifySyllabusScope('JEE', g.subject, titleEn) === 'current') {
                examAgg.jee.total += 1;
                if (isDone) examAgg.jee.done += 1;
              }
            }
          }
          dualDone += done;
          dualTotal += total;
          return {
            subject: g.subject,
            neet: g.neet,
            jee: g.jee,
            pct: total > 0 ? Math.round((done / total) * 100) : 0,
            done,
            total,
            defaultSubjectId: g.ids[0],
          };
        });
        const examProgress = (
          [
            { key: 'board', labelEn: 'Board', labelHi: 'बोर्ड', color: '#2563eb' },
            { key: 'neet', labelEn: 'NEET', labelHi: 'NEET', color: '#16a34a' },
            { key: 'jee', labelEn: 'JEE', labelHi: 'JEE', color: '#7c3aed' },
          ] as const
        ).map((e) => ({
          key: e.key,
          labelEn: e.labelEn,
          labelHi: e.labelHi,
          color: e.color,
          pct: examAgg[e.key].total > 0 ? Math.round((examAgg[e.key].done / examAgg[e.key].total) * 100) : 0,
          done: examAgg[e.key].done,
          total: examAgg[e.key].total,
        }));
        const todayProg = deps.getDailyProgressToday();
        const dualIdsFlat = dualGroups.flatMap((g) => g.ids);
        const chaptersToday = todayProg.chaptersDone.filter((k) => dualIdsFlat.some((id) => k.startsWith(id + ':'))).length;
        const dualTargets = [
          {
            labelEn: 'Board chapter (Notes)',
            labelHi: 'बोर्ड chapter (Notes)',
            done: chaptersToday >= 1,
            detailEn: `${chaptersToday} done today`,
            detailHi: `आज ${chaptersToday} पूर्ण`,
          },
          {
            labelEn: 'Entrance practice (test / mock)',
            labelHi: 'प्रवेश अभ्यास (test / mock)',
            done: todayProg.testsDone >= 1,
            detailEn: `${todayProg.testsDone} test(s) today`,
            detailHi: `आज ${todayProg.testsDone} test`,
          },
          {
            labelEn: 'Revision cards',
            labelHi: 'Revision cards',
            done: todayProg.cardsReviewed >= state.targetPlan.cardsGoal,
            detailEn: `${todayProg.cardsReviewed}/${state.targetPlan.cardsGoal} cards`,
            detailHi: `${todayProg.cardsReviewed}/${state.targetPlan.cardsGoal} cards`,
          },
        ];
        const examPackUi = deps.getExamPackUiModule();
        if (examPackUi) html += examPackUi.renderDualDashboardHtml({
          isEn: state.settings.studyMedium === 'en',
          overallPct: dualTotal > 0 ? Math.round((dualDone / dualTotal) * 100) : 0,
          overallDone: dualDone,
          overallTotal: dualTotal,
          subjects: dualSubjects,
          examProgress,
          dualTargets,
          attempts: deps.loadAttempts(),
          completedKeys: Object.keys(state.completedChapters),
          examDates: deps.loadExamDates(),
        });
        else html += deps.renderExamPackUiLoadingHtml();
      } else {
        html += deps.renderFeatureRestrictedCardHtml('exam_packs');
      }
    }
  }

  html += `
    <div class="dash-hero-overview" aria-label="${ui('Board Readiness Overview', 'बोर्ड तैयारी सारांश')}">
      <div class="dash-readiness-ring-box">
        <svg class="dash-ring-svg" viewBox="0 0 88 88" role="img" aria-label="${syllabusPct}% ${ui('syllabus completed', 'पाठ्यक्रम पूर्ण')}">
          <circle cx="44" cy="44" r="${ringR}" fill="none" stroke="var(--border)" stroke-width="7"></circle>
          <circle cx="44" cy="44" r="${ringR}" fill="none" stroke="var(--brand)" stroke-width="7" stroke-linecap="round"
            stroke-dasharray="${ringCirc.toFixed(1)}" stroke-dashoffset="${ringOffset.toFixed(1)}"
            transform="rotate(-90 44 44)"></circle>
          <text x="44" y="42" text-anchor="middle" fill="var(--ink)" font-size="16" font-weight="900">${syllabusPct}%</text>
          <text x="44" y="55" text-anchor="middle" fill="var(--muted)" font-size="8.5" font-weight="700">${ui('SYLLABUS', 'सिलेबस')}</text>
        </svg>
        <div class="dash-ring-meta">
          <div class="dash-ring-title">${ui('Board Readiness', 'बोर्ड तैयारी')}</div>
          <div class="dash-ring-sub">${chProg.completed}/${chProg.total} ${ui('chapters done', 'अध्याय पूर्ण')}</div>
        </div>
      </div>
      ${renderDashKpiGridHtml(
        [
          renderDashKpiCellHtml(ui, kpi.totalTests > 0 ? `${kpi.avgAccuracy}%` : '0%', ui('Avg Accuracy', 'औसत सटीकता'), { variant: 'brand' }),
          renderDashKpiCellHtml(ui, String(kpi.totalTests), ui('Tests Taken', 'पूर्ण टेस्ट')),
          renderDashKpiCellHtml(ui, String(kpi.masteredQ), ui('Questions Solved', 'हल प्रश्न')),
          renderDashKpiCellHtml(ui, `${targetStatus.stepsDoneCount}/3`, `🎯 ${ui("Today's Target", 'आज का लक्ष्य')}`, {
            variant: targetStatus.stepsDoneCount === 3 ? 'ok' : 'brand',
            buttonId: 'btnKpiOpenTargetModal',
          }),
        ],
        'dash',
      )}
    </div>
  `;

  const topicEntries = Object.values(state.quickRev.topicStats || {}).filter(
    (t) => deps.isSubjectEnabled(t.subjectId) && t.total > 0,
  );
  const scoredTopics = topicEntries.map((t) => ({
    ...t,
    pct: Math.round((t.correct / Math.max(1, t.total)) * 100),
  }));
  const weakestTopics = [...scoredTopics]
    .filter((t) => t.pct < 75)
    .sort((a, b) => a.pct - b.pct || b.total - a.total)
    .slice(0, 6);
  const strongestTopics = [...scoredTopics]
    .filter((t) => t.pct >= 75)
    .sort((a, b) => b.pct - a.pct || b.total - a.total)
    .slice(0, 6);

  const focusByDay: Array<{ dateIso: string; label: string; mins: number; active: boolean; isToday: boolean }> = sevenDays.map((d) => {
    const mins = (state.focusStore.history || [])
      .filter((entry) => {
        if (!entry.endedAt) return false;
        const iso = new Date(entry.endedAt).toISOString().slice(0, 10);
        return iso === d.iso;
      })
      .reduce((acc, entry) => acc + Math.max(0, Number(entry.actualMin) || 0), 0);
    return { dateIso: d.iso, label: d.dayShort, mins, active: d.active, isToday: d.isToday };
  });
  const totalFocusMinsWeek = focusByDay.reduce((a, b) => a + b.mins, 0);
  const activeDaysWeek = focusByDay.filter((d) => d.active || d.mins > 0).length;
  const maxFocusMinDay = Math.max(30, ...focusByDay.map((d) => d.mins));

  let analyticsBodyHtml = '';
  if (state.dashAnalyticsTab === 'mastery') {
    analyticsBodyHtml = `
      <div class="dash-mastery-unified-card">
        <div class="dash-mastery-unified-head">
          <div>
            <span class="dash-svg-chart-title">📚 ${ui('Subject Progress & Units', 'विषयवार अध्याय व इकाई प्रगति')}</span>
            <div class="dash-mastery-unified-hint">${ui('Tap any subject to open unit progress, notes & unit quizzes', 'इकाई प्रगति, नोट्स और क्विज़ के लिए विषय पर टैप करें')}</div>
          </div>
          <span class="dash-mastery-overall-pill">${chProg.completed}/${chProg.total} ${ui('Ch', 'अध्याय')} · ${syllabusPct}%</span>
        </div>
        <div class="mastery-subjects-stack">
          ${subs
            .map((s) => {
              const done = deps.getSubjectCompletedChaptersCount(s.id);
              const total = s.chapterSummaries.length;
              const pct = total > 0 ? Math.round((done / total) * 100) : 0;
              const subTestStat = state.analytics.subjectStats[s.id];
              const isExp = state.dashExpandedMasterySub === s.id;
              const barCls = pct >= 75 ? 'high' : pct >= 40 ? 'mid' : 'low';
              const subCode = s.id.slice(0, 3).toUpperCase();
              return `
                <div class="mastery-subject-row ${isExp ? 'expanded' : ''}" data-toggle-mastery-sub="${esc(s.id)}" role="button" tabindex="0" aria-expanded="${isExp ? 'true' : 'false'}">
                  <div class="mastery-sub-top">
                    <div class="mastery-sub-left">
                      <span class="mastery-sub-code">${esc(subCode)}</span>
                      <div class="mastery-sub-titles">
                        <span class="mastery-sub-name">${esc(deps.formatSubjectDisplayName(s))}</span>
                        ${subTestStat ? `<span class="mastery-sub-avg">${ui('Test Avg', 'औसत')}: ${subTestStat.avgPct}%</span>` : ''}
                      </div>
                    </div>
                    <div class="mastery-sub-right">
                      <span class="mastery-sub-chcount">${done}/${total} ${ui('Ch', 'अध्याय')}</span>
                      <span class="mastery-pct-pill ${barCls}">${pct}%</span>
                      <span class="mastery-chevron">${isExp ? '▴' : '▾'}</span>
                    </div>
                  </div>
                  <div class="mastery-bar-track"><div class="mastery-bar-fill ${barCls}" style="width:${pct}%;"></div></div>
                  ${
                    isExp
                      ? `<div class="mastery-unit-list">
                          ${s.units
                            .map((u) => {
                              const chIds = u.chapterIds || [];
                              const uDone = chIds.filter((cid) => deps.isChapterCompleted(s.id, cid)).length;
                              const uTot = chIds.length;
                              const uPct = uTot > 0 ? Math.round((uDone / uTot) * 100) : 0;
                              const uCls = uPct >= 75 ? 'high' : uPct >= 40 ? 'mid' : 'low';
                              const uLbl = deps.useEnglishFor(s.id) && u.titleEnglish ? u.titleEnglish : u.titleHindi;
                              const firstCh = chIds[0] || 1;
                              const chCsv = chIds.join(',');
                              return `
                                <div class="mastery-unit-card ${uPct === 100 && uTot > 0 ? 'complete' : ''}">
                                  <div class="mastery-unit-card-head">
                                    <span class="mastery-unit-roman">${esc(u.roman)}</span>
                                    <span class="mastery-unit-status ${uCls}">${uPct === 100 && uTot > 0 ? `✓ ${uDone}/${uTot}` : `${uDone}/${uTot} (${uPct}%)`}</span>
                                  </div>
                                  <div class="mastery-unit-title">${esc(uLbl)}</div>
                                  <div class="mastery-unit-bar-track"><div class="mastery-unit-bar-fill ${uCls}" style="width:${uPct}%;"></div></div>
                                  <div class="mastery-unit-actions">
                                    <button type="button" class="btn btn-sm mastery-unit-btn" data-dash-unit-study-sub="${esc(s.id)}" data-dash-unit-ch="${firstCh}" data-dash-unit-id="${esc(u.id)}">📖 ${ui('Study', 'पढ़ें')}</button>
                                    <button type="button" class="btn btn-sm btn-primary mastery-unit-btn" data-dash-unit-quiz-sub="${esc(s.id)}" data-dash-unit-chs="${esc(chCsv)}">⚡ ${ui('Unit Quiz', 'इकाई क्विज़')}</button>
                                  </div>
                                </div>
                              `;
                            })
                            .join('')}
                        </div>`
                      : ''
                  }
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `;
  } else if (state.dashAnalyticsTab === 'topics') {
    analyticsBodyHtml = `
      <div class="weak-strong-grid">
        <div class="topic-rank-col">
          <div class="topic-rank-head weak">⚠ ${ui('Weakest NCERT Topics', 'कमजोर NCERT विषय')} (${weakestTopics.length})</div>
          ${
            weakestTopics.length === 0
              ? `<div style="font-size:11.6px;color:var(--muted);padding:10px 0;">${ui('No weak topics yet. Attempt a chapter quiz or flashcards to map weak NCERT concepts.', 'अभी कोई कमजोर विषय नहीं। क्विज़ या फ्लैशकार्ड अभ्यास से कमजोर विषय यहाँ दिखेंगे।')}</div>`
              : weakestTopics
                  .map(
                    (t) => `
                  <div class="topic-rank-item">
                    <div style="min-width:0;flex:1;">
                      <div style="font-weight:700;font-size:12px;color:var(--ink);">${esc(t.topic)}</div>
                      <div style="font-size:10.5px;color:var(--muted);">${esc(t.subjectId.toUpperCase())} · Ch ${t.chapterId} · ${t.correct}/${t.total}</div>
                      <div class="topic-meter-track"><div class="topic-meter-fill ${t.pct < 50 ? 'weak' : 'mid'}" style="width:${Math.max(8, t.pct)}%;"></div></div>
                    </div>
                    <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                      <span style="font-weight:900;color:var(--danger);font-variant-numeric:tabular-nums;">${t.pct}%</span>
                      <button type="button" class="btn btn-sm" data-weak-practice-sub="${esc(t.subjectId)}" data-weak-practice-ch="${t.chapterId}" style="min-height:28px;padding:3px 7px;font-size:10.6px;">${ui('Fix', 'अभ्यास')}</button>
                    </div>
                  </div>
                `,
                  )
                  .join('')
          }
        </div>
        <div class="topic-rank-col">
          <div class="topic-rank-head strong">🏆 ${ui('Strongest NCERT Topics', 'सबसे मज़बूत NCERT विषय')} (${strongestTopics.length})</div>
          ${
            strongestTopics.length === 0
              ? `<div style="font-size:11.6px;color:var(--muted);padding:10px 0;">${ui('Score 75%+ on any NCERT topic to build your mastery list.', '75%+ स्कोर करते ही आपके मज़बूत NCERT विषय यहाँ जुड़ेंगे।')}</div>`
              : strongestTopics
                  .map(
                    (t) => `
                  <div class="topic-rank-item">
                    <div style="min-width:0;flex:1;">
                      <div style="font-weight:700;font-size:12px;color:var(--ink);">${esc(t.topic)}</div>
                      <div style="font-size:10.5px;color:var(--muted);">${esc(t.subjectId.toUpperCase())} · Ch ${t.chapterId} · ${t.correct}/${t.total}</div>
                      <div class="topic-meter-track"><div class="topic-meter-fill strong" style="width:${t.pct}%;"></div></div>
                    </div>
                    <span style="font-weight:900;color:var(--ok);font-variant-numeric:tabular-nums;flex-shrink:0;">${t.pct}%</span>
                  </div>
                `,
                  )
                  .join('')
          }
        </div>
      </div>
    `;
  } else if (state.dashAnalyticsTab === 'trend') {
    const enabledHist = state.analytics.history.filter((h) => deps.isSubjectEnabled(h.subjectId));
    const histSubs = Array.from(new Set(enabledHist.map((h) => h.subjectId)));
    const filteredHist = (
      state.dashTrendSubject === 'all'
        ? enabledHist
        : enabledHist.filter((h) => h.subjectId === state.dashTrendSubject)
    )
      .slice(0, 10)
      .reverse();

    let trendVisualHtml = '';
    if (filteredHist.length === 0) {
      trendVisualHtml = `
        <div class="dash-svg-chart-wrap" style="text-align:center;padding:22px 14px;">
          <div style="font-size:13.2px;font-weight:800;color:var(--ink);margin-bottom:4px;">${ui('No test attempts recorded yet', 'अभी तक कोई टेस्ट दर्ज नहीं है')}</div>
          <div style="font-size:11.6px;color:var(--muted);margin-bottom:10px;">${ui('Complete your first practice set to plot your board score curve against the 75% distinction line.', '75% बोर्ड विशिष्टता लक्ष्य के विरुद्ध अपना स्कोर ग्राफ़ देखने के लिए पहला अभ्यास सेट पूरा करें।')}</div>
          <button type="button" class="btn btn-primary btn-sm" id="btnTrendStartFirstTest">🎯 ${ui('Start First Target Set', 'पहला प्रैक्टिस सेट शुरू करें')}</button>
        </div>
      `;
    } else {
      const W = 520;
      const H = 175;
      const padL = 34;
      const padR = 18;
      const padT = 18;
      const padB = 28;
      const plotW = W - padL - padR;
      const plotH = H - padT - padB;
      const pts = filteredHist.map((h, i) => {
        const x = filteredHist.length === 1 ? padL + plotW / 2 : padL + (i / (filteredHist.length - 1)) * plotW;
        const pct = Math.max(0, Math.min(100, Number(h.percentage) || 0));
        const y = padT + plotH * (1 - pct / 100);
        return { x, y, pct, label: `#${i + 1}`, date: h.date || '' };
      });
      const y75 = padT + plotH * (1 - 0.75);
      const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
      const areaPath =
        pts.length > 1
          ? `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
          : '';
      const latestPct = pts[pts.length - 1].pct;
      trendVisualHtml = renderDashSvgChartWrapHtml(
        `${ui('Score Trajectory', 'स्कोर प्रगति ग्राफ़')} (${filteredHist.length} ${ui('tests', 'टेस्ट')})`,
        `${ui('Latest:', 'नवीनतम:')} <strong style="color:var(--brand);">${latestPct}%</strong> · ${ui('Target 75%', 'लक्ष्य 75%')}`,
        `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${ui('Score Trend Line Chart', 'स्कोर ट्रेंड चार्ट')}">
          <defs>
            <linearGradient id="trendGradWeb" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="var(--brand)" stop-opacity="0.28"></stop>
              <stop offset="100%" stop-color="var(--brand)" stop-opacity="0.02"></stop>
            </linearGradient>
          </defs>
          ${[0, 50, 100]
            .map((v) => {
              const gy = padT + plotH * (1 - v / 100);
              return `<line x1="${padL}" y1="${gy.toFixed(1)}" x2="${W - padR}" y2="${gy.toFixed(1)}" stroke="var(--border)" stroke-width="1"></line>
                      <text x="${padL - 6}" y="${(gy + 3).toFixed(1)}" text-anchor="end" fill="var(--muted)" font-size="9.5" font-weight="700">${v}%</text>`;
            })
            .join('')}
          <line x1="${padL}" y1="${y75.toFixed(1)}" x2="${W - padR}" y2="${y75.toFixed(1)}" stroke="var(--ok)" stroke-width="1.2" stroke-dasharray="4 4"></line>
          <text x="${W - padR}" y="${(y75 - 4).toFixed(1)}" text-anchor="end" fill="var(--ok)" font-size="9.5" font-weight="800">75% ${ui('Distinction', 'लक्ष्य')}</text>
          ${areaPath ? `<path d="${areaPath}" fill="url(#trendGradWeb)"></path>` : ''}
          ${pts.length > 1 ? `<path d="${linePath}" fill="none" stroke="var(--brand)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"></path>` : ''}
          ${pts
            .map(
              (p) => `
              <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.5" fill="var(--bg-card)" stroke="var(--brand)" stroke-width="2.5"></circle>
              <text x="${p.x.toFixed(1)}" y="${(p.y - 9).toFixed(1)}" text-anchor="middle" fill="var(--ink)" font-size="10" font-weight="800">${p.pct}%</text>
              <text x="${p.x.toFixed(1)}" y="${H - 6}" text-anchor="middle" fill="var(--muted)" font-size="9.5" font-weight="700">${esc(p.label)}</text>
            `,
            )
            .join('')}
        </svg>`,
      );
    }

    analyticsBodyHtml = `
      ${
        histSubs.length > 1
          ? `<div class="d3-trend-filters" role="group" aria-label="Filter test trend by subject" style="margin-bottom:8px;">
              <button type="button" class="d3-filter-chip ${state.dashTrendSubject === 'all' ? 'active' : ''}" data-dash-trend-sub="all">${ui('All', 'सभी')}</button>
              ${histSubs
                .map((sid) => {
                  const sObj = subs.find((x) => x.id === sid);
                  const lbl = sObj ? deps.formatSubjectDisplayName(sObj) : sid;
                  return `<button type="button" class="d3-filter-chip ${state.dashTrendSubject === sid ? 'active' : ''}" data-dash-trend-sub="${esc(sid)}">${esc(lbl)}</button>`;
                })
                .join('')}
            </div>`
          : ''
      }
      ${trendVisualHtml}
    `;
  } else {
    const W = 520;
    const H = 160;
    const padL = 26;
    const padR = 16;
    const padT = 22;
    const padB = 26;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const colW = plotW / 7;
    const goalY = padT + plotH * (1 - Math.min(1, 30 / maxFocusMinDay));
    const barsSvg = focusByDay
      .map((d, idx) => {
        const cx = padL + idx * colW + colW / 2;
        const barW = Math.min(34, colW * 0.52);
        const hPx = d.mins > 0 ? Math.max(12, Math.round((d.mins / maxFocusMinDay) * plotH)) : d.active ? 10 : 4;
        const y = padT + plotH - hPx;
        const fill = d.isToday ? 'var(--brand)' : d.mins > 0 ? 'var(--ok)' : 'var(--border)';
        const valText = d.mins > 0 ? `${d.mins}m` : d.active ? '✓' : '0';
        return `
          <rect x="${(cx - barW / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${hPx}" rx="5" fill="${fill}" opacity="${d.mins > 0 || d.active ? 1 : 0.45}"></rect>
          <text x="${cx.toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle" fill="var(--ink)" font-size="10" font-weight="800">${valText}</text>
          <text x="${cx.toFixed(1)}" y="${H - 7}" text-anchor="middle" fill="${d.isToday ? 'var(--brand)' : 'var(--muted)'}" font-size="10.5" font-weight="${d.isToday ? 900 : 700}">${esc(d.label)}</text>
        `;
      })
      .join('');

    analyticsBodyHtml = renderDashSvgChartWrapHtml(
      `⏱ ${ui('7-Day Focus Minutes & Consistency', '7-दिवसीय फ़ोकस समय और निरंतरता')}`,
      `${totalFocusMinsWeek} ${ui('min/wk', 'मिनट/सप्ताह')} · ${activeDaysWeek}/7 ${ui('days active', 'दिन सक्रिय')}`,
      `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${ui('7-Day Focus Bar Chart', '7-दिन फ़ोकस चार्ट')}">
        <line x1="${padL}" y1="${goalY.toFixed(1)}" x2="${W - padR}" y2="${goalY.toFixed(1)}" stroke="var(--brand)" stroke-width="1" stroke-dasharray="4 4" opacity="0.55"></line>
        <text x="${W - padR}" y="${(goalY - 4).toFixed(1)}" text-anchor="end" fill="var(--brand)" font-size="9" font-weight="700">30m ${ui('goal', 'लक्ष्य')}</text>
        ${barsSvg}
      </svg>`,
      'margin-bottom:0;',
    );
  }

  html += `
    <section class="dash-analytics-card" aria-label="${ui('4-Method Study Analytics', '4-आयामी अध्ययन विश्लेषण')}">
      <div class="dash-analytics-tabs" role="tablist">
        <button type="button" class="dash-analytics-tab ${state.dashAnalyticsTab === 'mastery' ? 'active' : ''}" data-dash-analytics-tab="mastery">📊 ${ui('Subject Mastery', 'विषय दक्षता')}</button>
        <button type="button" class="dash-analytics-tab ${state.dashAnalyticsTab === 'topics' ? 'active' : ''}" data-dash-analytics-tab="topics">🎯 ${ui('Weak vs Strong', 'कमजोर / मज़बूत')}</button>
        <button type="button" class="dash-analytics-tab ${state.dashAnalyticsTab === 'trend' ? 'active' : ''}" data-dash-analytics-tab="trend">📈 ${ui('Score Trend', 'स्कोर ट्रेंड')}</button>
        <button type="button" class="dash-analytics-tab ${state.dashAnalyticsTab === 'focus' ? 'active' : ''}" data-dash-analytics-tab="focus">⏱ ${ui('Focus Time', 'फ़ोकस समय')}</button>
      </div>
      ${analyticsBodyHtml}
    </section>
  `;

  const activeMidwayNotes = state.inProgressNotes.filter(
    (it) => deps.isSubjectEnabled(it.subjectId) && !deps.isChapterCompleted(it.subjectId, it.chapterId),
  );
  const activeMidwayRev =
    state.inProgressRevision && deps.isSubjectEnabled(state.inProgressRevision.subjectId)
      ? state.inProgressRevision
      : null;
  const hasPausedTest = Boolean(resumable && !resumable.submitted);
  const continueItemsHtml: string[] = [];

  if (hasPausedTest && resumable) {
    const savedAns =
      Object.keys(resumable.mcqAnswers).length +
      Object.keys(resumable.shortScores).length +
      Object.keys(resumable.longScores).length;
    const minsLeft = Math.max(1, Math.ceil(resumable.remainingSec / 60));
    continueItemsHtml.push(`
      <div class="continue-study-item">
        <div style="min-width:0;flex:1;">
          <div class="continue-study-badge">🎯 ${ui('Unfinished Practice Test', 'अधूरा प्रैक्टिस टेस्ट')}</div>
          <div style="font-weight:800;font-size:13px;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(resumable.title)}</div>
          <div style="font-size:11px;color:var(--muted);margin-top:2px;">${esc(resumable.subjectHindi)} · ${savedAns} ${ui('answered', 'हल')} · ${minsLeft} ${ui('min left', 'मिनट शेष')}</div>
        </div>
        <div style="display:flex;gap:6px;flex-shrink:0;">
          <button type="button" class="btn btn-primary btn-sm" data-dash-act="resume-test">▶ ${ui('Resume', 'जारी रखें')}</button>
          <button type="button" class="btn btn-sm" data-dash-act="discard-resume" aria-label="${ui('Dismiss', 'हटाएँ')}">✕</button>
        </div>
      </div>
    `);
  }

  activeMidwayNotes.slice(0, 3).forEach((it) => {
    const isUrNote = isUrduSubjectId(it.subjectId);
    continueItemsHtml.push(`
      <div class="continue-study-item" data-sub-id="${esc(it.subjectId)}">
        <div ${isUrNote ? 'class="rtl-urdu" dir="rtl" lang="ur" style="min-width:0;flex:1;"' : 'style="min-width:0;flex:1;"'}>
          <div class="continue-study-badge">${renderSubjectIndicatorBadgeHtml(it.subjectId, deps.useEnglishFor(it.subjectId))} <span>${ui('Reading in Progress', 'अधूरा अध्याय पठन')}</span></div>
          <div style="font-weight:800;font-size:12.8px;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${isUrNote ? `${esc(it.subjectName)} · سبق ${it.chapterId}: ${esc(it.chapterTitle)}` : `${esc(it.subjectName)} · Ch ${it.chapterId}: ${esc(it.chapterTitle)}`}</div>
        </div>
        <div style="display:flex;gap:6px;flex-shrink:0;">
          <button type="button" class="btn btn-primary btn-sm" data-open-notes-sub="${esc(it.subjectId)}" data-open-notes-ch="${it.chapterId}">▶ ${ui('Continue', 'जारी रखें')}</button>
          <button type="button" class="btn btn-sm" data-dismiss-note-sub="${esc(it.subjectId)}" data-dismiss-note-ch="${it.chapterId}" aria-label="${ui('Dismiss', 'हटाएँ')}">✕</button>
        </div>
      </div>
    `);
  });

  if (activeMidwayRev) {
    const revSub = subs.find((s) => s.id === activeMidwayRev.subjectId);
    const revSubLbl = revSub ? deps.formatSubjectDisplayName(revSub) : activeMidwayRev.subjectId;
    continueItemsHtml.push(`
      <div class="continue-study-item" data-sub-id="${esc(activeMidwayRev.subjectId)}">
        <div style="min-width:0;flex:1;">
          <div class="continue-study-badge">${renderSubjectIndicatorBadgeHtml(activeMidwayRev.subjectId, deps.useEnglishFor(activeMidwayRev.subjectId))} <span>${ui('Unfinished Revision', 'अधूरा रिवीज़न')}</span></div>
          <div style="font-weight:800;font-size:12.8px;color:var(--ink);">${esc(revSubLbl)} · Ch ${activeMidwayRev.chapterId}</div>
          <div style="font-size:11px;color:var(--muted);margin-top:2px;">${ui('Card', 'कार्ड')} ${activeMidwayRev.currentIdx + 1} / ${activeMidwayRev.total}</div>
        </div>
        <div style="display:flex;gap:6px;flex-shrink:0;">
          <button type="button" class="btn btn-primary btn-sm" id="btnResumeMidwayRev">▶ ${ui('Resume', 'जारी रखें')}</button>
          <button type="button" class="btn btn-sm" id="btnDismissMidwayRev" aria-label="${ui('Dismiss', 'हटाएँ')}">✕</button>
        </div>
      </div>
    `);
  }

  html += `
    <section class="continue-study-card" aria-label="${ui('Continue Where You Left Off', 'अधूरी पढ़ाई जारी रखें')}">
      <div class="continue-study-head">
        <span class="continue-study-title">⏳ ${ui('Continue Where You Left Off', 'अधूरी पढ़ाई व अभ्यास जारी रखें')}</span>
        ${continueItemsHtml.length > 0 ? `<span style="font-size:11px;font-weight:800;color:var(--brand);font-variant-numeric:tabular-nums;">${continueItemsHtml.length} ${ui('pending', 'शेष')}</span>` : ''}
      </div>
      ${
        continueItemsHtml.length > 0
          ? `<div class="continue-study-list">${continueItemsHtml.join('')}</div>`
          : `<div class="continue-study-empty">✨ ${ui('No paused reading or unfinished practice right now. Any chapter or test you leave midway will appear here automatically.', 'अभी कोई अधूरा अध्याय या अभ्यास नहीं है। जो भी पढ़ना या प्रैक्टिस आप बीच में छोड़ेंगे, वह अपने-आप यहाँ दिखाई देगा।')}</div>`
      }
    </section>
  `;

  html += `</div>`;
  return html;
}
