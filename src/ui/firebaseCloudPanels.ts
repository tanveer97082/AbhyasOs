import type { MasterUserProfile, UserRole } from '../services/masterFirebase';
import type { ProvisioningOutcome, ProvisioningProgressEvent } from '../services/byobProvisioner';
import type { StudentVaultSnapshot } from '../services/studentVaultService';
import type {
  MentorDistrictStudent,
  RoadToTopperProgress,
  TopperShowcaseEntry,
  TopperStrategyNote,
} from '../services/topperService';
import type { InspectedStudentVaultData } from '../services/adminInspectorService';
import type { CrashReportRecord } from '../services/crashReporterService';
import type { FeatureControlsConfig } from '../services/featureControlService';
import type { SyncedAdminQuestion } from '../services/adminQuestionSyncService';
import type { QuestionReport, TeamRoom } from '../utils/examPackUiShared';

export interface FirebaseUiContext {
  isEn: boolean;
  authReady: boolean;
  authBusy: boolean;
  authError: string;
  profile: MasterUserProfile | null;
  viewAsRole: UserRole | null;
  viewAsPerspectiveId?: string;
  vaultSnapshot: StudentVaultSnapshot;
  vaultSyncToast: string;
  manualConfigOpen: boolean;
  manualConfigDraft: string;

  // BYOB Onboarding Progress Modal
  byobModalOpen: boolean;
  byobProgress: ProvisioningProgressEvent | null;
  byobOutcome: ProvisioningOutcome | null;

  // Topper Lounge Modal
  topperModalOpen: boolean;
  topperTab: 'leaderboard' | 'hard_mock' | 'notes';
  topperLoading: boolean;
  topperLeaderboard: TopperShowcaseEntry[];
  selectedTopperAuthor: TopperShowcaseEntry | null;
  topperNotesLoading: boolean;
  topperNotes: TopperStrategyNote[];
  noteSubjectDraft: string;
  noteTitleDraft: string;
  noteBodyDraft: string;
  noteTagsDraft: string;
  notePublishing: boolean;
  noteStatusToast: string;
  roadToTopper: RoadToTopperProgress;

  // Mentor Hub Modal
  mentorModalOpen: boolean;
  mentorLoading: boolean;
  mentorDistrictFilter: string;
  mentorStudents: MentorDistrictStudent[];
  adminTeamRooms?: TeamRoom[];
  mentorError: string;

  // Admin Dashboard & Live Student Vault Inspector
  adminModalOpen: boolean;
  adminTab: 'users' | 'questions' | 'features' | 'megatest' | 'alerts' | 'aigen' | 'uninstall' | 'cloudotp' | 'studio' | 'roles' | 'crashes' | 'teamrooms';
  adminLoading: boolean;
  adminQSyncing?: boolean;
  adminQSyncStatus?: string;
  adminQSubjects?: Array<{ id: string; nameEnglish: string; classTag: string; boardTag: string; chapters: Array<{ id: number; title: string }> }>;
  adminQItems?: SyncedAdminQuestion[];
  adminQClassFilter?: string;
  adminQSubjectFilter?: string;
  adminQChapterFilter?: string;
  adminQSourceFilter?: string;
  adminQSearch?: string;
  adminQPage?: number;
  adminQEditItem?: {
    subjectId: string;
    id: string;
    chapterId: number;
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
    isCustom: boolean;
  } | null;
  adminQCountsByClass?: Record<string, number>;
  adminFeatureControls?: FeatureControlsConfig;
  adminFeatureScopeId?: string;
  adminFeatureSaving?: boolean;
  adminFeatureStatus?: string;
  adminError: string;
  adminEmailFilter: string;
  adminDistrictFilter: string;
  adminRoleFilter: UserRole | 'all';
  adminUsers: MasterUserProfile[];
  adminPageIndex: number;
  adminHasMore: boolean;
  adminRoleSavingUid: string;
  adminToast: string;
  adminCrashReports: CrashReportRecord[];
  adminQuestionReports?: QuestionReport[];
  uninstallRequests: Array<Record<string, unknown>>;
  customRoles?: Array<Record<string, unknown>>;
  googleAuthEnabled?: boolean;
  adminCrashLoading: boolean;
  adminCrashError: string;
  adminCrashExpandedId: string;
  adminCrashActionBusyId: string;
  inspectorOpen: boolean;
  inspectorLoading: boolean;
  inspectorData: InspectedStudentVaultData | null;
}

function t(isEn: boolean, en: string, hi: string): string {
  return isEn ? en : hi;
}

function escHtml(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function roleBadgeMeta(role: UserRole): { icon: string; labelEn: string; labelHi: string; cls: string } {
  if (role === 'admin') return { icon: '👑', labelEn: 'ADMIN', labelHi: 'एडमिन', cls: 'role-admin' };
  if (role === 'topper') return { icon: '🏅', labelEn: 'TOPPER', labelHi: 'टॉपर', cls: 'role-topper' };
  if (role === 'mentor') return { icon: '🧭', labelEn: 'MENTOR', labelHi: 'मेंटर', cls: 'role-mentor' };
  if (role === 'tutor') return { icon: '👨‍🏫', labelEn: 'TUTOR', labelHi: 'ट्यूटर', cls: 'role-tutor' };
  if (role === 'tester') return { icon: '🧪', labelEn: 'TESTER', labelHi: 'टेस्टर', cls: 'role-tester' };
  return { icon: '🎓', labelEn: 'STUDENT', labelHi: 'छात्र', cls: 'role-student' };
}

function resolveEffectiveRole(ctx: FirebaseUiContext): UserRole | null {
  if (!ctx.profile) return null;
  if ((ctx.profile.role === 'admin' || ctx.profile.role === 'tester') && ctx.viewAsRole) return ctx.viewAsRole;
  return ctx.profile.role;
}

export function renderViewAsRoleBannerHtml(ctx: FirebaseUiContext): string {
  if (!ctx.profile || (ctx.profile.role !== 'admin' && ctx.profile.role !== 'tester') || !ctx.viewAsRole || ctx.viewAsRole === 'admin') {
    return '';
  }
  const rb = roleBadgeMeta(ctx.viewAsRole);
  const perspId = ctx.viewAsPerspectiveId || '';
  const activePerspectiveLabel =
    perspId === 'entrance'
      ? t(ctx.isEn, 'Entrance 6–10', 'प्रवेश 6–10')
      : perspId === 'neet-jee'
        ? 'NEET/JEE'
        : t(ctx.isEn, rb.labelEn, rb.labelHi);
  const roles: UserRole[] = ['admin', 'mentor', 'topper', 'student', 'tester', 'tutor'];
  return `
    <div class="abhyas-viewas-banner no-print" id="abhyasViewAsBanner" role="status">
      <span>👁️ ${escHtml(t(ctx.isEn, `Admin Preview Mode · Viewing as ${activePerspectiveLabel}`, `एडमिन प्रीव्यू मोड · ${activePerspectiveLabel} के रूप में देख रहे हैं`))}</span>
      <div class="abhyas-viewas-controls">
        ${roles
          .map((r) => {
            const m = roleBadgeMeta(r);
            const active = r === 'student'
              ? ctx.viewAsRole === 'student' && perspId !== 'entrance' && perspId !== 'neet-jee'
              : ctx.viewAsRole === r;
            return `<button type="button" class="abhyas-viewas-chip ${active ? 'active' : ''}" data-set-view-as-role="${r}">${m.icon} ${escHtml(m.labelEn)}</button>`;
          })
          .join('')}
        <button type="button" class="abhyas-viewas-chip ${perspId === 'entrance' ? 'active' : ''}" data-set-view-as-perspective="entrance">🏫 ${escHtml(t(ctx.isEn, 'Entrance 6–10', 'प्रवेश 6–10'))}</button>
        <button type="button" class="abhyas-viewas-chip ${perspId === 'neet-jee' ? 'active' : ''}" data-set-view-as-perspective="neet-jee">🔬 NEET/JEE</button>
        <button type="button" class="abhyas-viewas-chip" id="btnExitViewAsRole">✕ ${escHtml(t(ctx.isEn, 'Restore Admin', 'एडमिन वापस'))}</button>
      </div>
    </div>
  `;
}

export function renderTopBarAccountChipHtml(ctx: FirebaseUiContext): string {
  if (!ctx.profile) {
    return `
      <button type="button" class="topbar-auth-btn" id="btnTopBarGoogleSignIn" ${ctx.authBusy ? 'disabled' : ''} title="${escHtml(t(ctx.isEn, 'Sign in with Google for Personal Cloud Study Vault', 'पर्सनल क्लाउड स्टडी वॉल्ट के लिए Google से साइन इन करें'))}">
        <span class="topbar-auth-dot">G</span>
        <span>${ctx.authBusy ? escHtml(t(ctx.isEn, 'Signing in...', 'लॉगिन...')) : escHtml(t(ctx.isEn, 'Sign In', 'लॉगिन'))}</span>
      </button>
    `;
  }
  const effRole = resolveEffectiveRole(ctx) || ctx.profile.role;
  const rb = roleBadgeMeta(effRole);
  const vaultIcon = ctx.profile.storageMode === 'personal_firebase' ? '☁️' : '🔒';
  const targetId =
    effRole === 'admin'
      ? 'btnTopBarOpenAdmin'
      : effRole === 'mentor'
        ? 'btnTopBarOpenMentor'
        : 'btnTopBarOpenTopperLounge';
  const tip =
    effRole === 'admin'
      ? t(ctx.isEn, 'Open AbhyasOS Owner Admin Console', 'AbhyasOS ओनर एडमिन कंसोल खोलें')
      : effRole === 'mentor'
        ? t(ctx.isEn, 'Open Mentor District Hub', 'मेंटर ज़िला हब खोलें')
        : t(ctx.isEn, 'Open Topper Lounge & Cloud Vault', 'टॉपर लाउंज व क्लाउड वॉल्ट खोलें');

  return `
    <button type="button" class="topbar-role-chip ${rb.cls}" id="${targetId}" title="${escHtml(tip)}">
      <span>${ctx.profile.role === 'admin' && ctx.viewAsRole && ctx.viewAsRole !== 'admin' ? '👁️' : rb.icon}</span>
      <span>${escHtml(t(ctx.isEn, rb.labelEn, rb.labelHi))}</span>
      <span class="topbar-vault-mini">${vaultIcon}</span>
    </button>
  `;
}

export function renderNavDrawerCloudSectionHtml(ctx: FirebaseUiContext): string {
  const p = ctx.profile;
  const effRole = resolveEffectiveRole(ctx);
  const rb = effRole ? roleBadgeMeta(effRole) : null;
  const isTrueAdmin = p?.role === 'admin';
  return `
    <div class="nav-drawer-section-label">${escHtml(t(ctx.isEn, 'AbhyasOS Cloud Vault & Roles', 'AbhyasOS क्लाउड वॉल्ट व भूमिकाएँ'))}</div>

    ${
      p
        ? `
      <div class="fb-drawer-account-card">
        <div class="fb-drawer-account-top">
          <div style="min-width:0;flex:1;">
            <div class="fb-drawer-account-name">${escHtml(p.name)}</div>
            <div class="fb-drawer-account-email">${escHtml(p.email)}</div>
          </div>
          <span class="fb-role-pill ${rb!.cls}">${rb!.icon} ${escHtml(t(ctx.isEn, rb!.labelEn, rb!.labelHi))}</span>
        </div>
        <div class="fb-drawer-account-meta">
          <span>${p.storageMode === 'personal_firebase' ? `☁️ ${escHtml(p.personalFirebaseConfig?.projectId || 'Personal Vault')}` : `🔒 ${escHtml(t(ctx.isEn, 'Encrypted Local Vault', 'एन्क्रिप्टेड लोकल वॉल्ट'))}`}</span>
          <span>📍 ${escHtml(p.district)}</span>
        </div>
        <div class="fb-drawer-account-actions">
          <button type="button" class="btn btn-sm" id="btnNavOpenVaultSettings">⚙️ ${escHtml(t(ctx.isEn, 'Vault Settings', 'वॉल्ट सेटिंग्स'))}</button>
          <button type="button" class="btn btn-sm" id="btnNavFirebaseSignOut">${escHtml(t(ctx.isEn, 'Sign Out', 'साइन आउट'))}</button>
        </div>
      </div>
    `
        : `
      <button type="button" class="nav-drawer-item fb-signin-drawer-btn" id="btnNavGoogleSignIn" ${ctx.authBusy ? 'disabled' : ''}>
        <span class="nav-drawer-item-left">
          <span class="nav-drawer-ico">☁️</span>
          <span>${escHtml(t(ctx.isEn, 'Sign in with Google (Free Cloud Vault)', 'Google से साइन इन करें (मुफ़्त क्लाउड वॉल्ट)'))}</span>
        </span>
        <span class="nav-drawer-item-meta">${ctx.authBusy ? '...' : '→'}</span>
      </button>
    `
    }

    <button type="button" class="nav-drawer-item" id="btnNavOpenTopperLounge">
      <span class="nav-drawer-item-left">
        <span class="nav-drawer-ico">🏅</span>
        <span>${escHtml(t(ctx.isEn, 'Topper Lounge & Strategy Notes', 'टॉपर लाउंज व रणनीति नोट्स'))}</span>
      </span>
      <span class="nav-drawer-item-meta">${effRole === 'topper' || effRole === 'admin' ? 'VIP' : `${ctx.roadToTopper.overallPct}%`}</span>
    </button>

    ${
      p && (effRole === 'mentor' || effRole === 'admin')
        ? `
      <button type="button" class="nav-drawer-item" id="btnNavOpenMentorHub">
        <span class="nav-drawer-item-left">
          <span class="nav-drawer-ico">🧭</span>
          <span>${escHtml(t(ctx.isEn, 'Mentor District Hub', 'मेंटर ज़िला हब'))}</span>
        </span>
        <span class="nav-drawer-item-meta">${escHtml(p.district)}</span>
      </button>
    `
        : ''
    }

    ${
      isTrueAdmin
        ? `
      <button type="button" class="nav-drawer-item fb-admin-nav-btn" id="btnNavOpenAdminDashboard">
        <span class="nav-drawer-item-left">
          <span class="nav-drawer-ico">👑</span>
          <span>${escHtml(t(ctx.isEn, 'Owner Admin Console & View As', 'ओनर एडमिन कंसोल व व्यू-एज़'))}</span>
        </span>
        <span class="nav-drawer-item-meta">ADMIN</span>
      </button>
    `
        : ''
    }
  `;
}

export function renderRoadToTopperCardHtml(ctx: FirebaseUiContext): string {
  const p = ctx.profile;
  const r = ctx.roadToTopper;
  const effRole = resolveEffectiveRole(ctx);
  const isTopperOrAdmin = effRole === 'topper' || effRole === 'admin';
  const isMentor = effRole === 'mentor';

  return `
    <section class="fb-topper-road-card" aria-label="${escHtml(t(ctx.isEn, 'Cloud Vault & Road to Topper', 'क्लाउड वॉल्ट व टॉपर पथ'))}">
      <div class="fb-topper-road-head">
        <div class="fb-topper-road-title-wrap">
          <span class="fb-topper-road-ico">${isTopperOrAdmin ? '🏅' : '🚀'}</span>
          <div>
            <div class="fb-topper-road-title">
              ${
                isTopperOrAdmin
                  ? escHtml(t(ctx.isEn, 'Verified Gold Topper Lounge Unlocked', 'वेरिफ़ाइड गोल्ड टॉपर लाउंज अनलॉक'))
                  : escHtml(t(ctx.isEn, 'Road to Verified Topper Badge', 'वेरिफ़ाइड टॉपर बैज का सफ़र'))
              }
            </div>
            <div class="fb-topper-road-sub">
              ${
                p
                  ? p.storageMode === 'personal_firebase'
                    ? escHtml(t(ctx.isEn, `Real-time sync active · ${p.personalFirebaseConfig?.projectId || 'Personal Vault'}`, `रीयलटाइम सिंक सक्रिय · ${p.personalFirebaseConfig?.projectId || 'पर्सनल वॉल्ट'}`))
                    : escHtml(t(ctx.isEn, 'Signed in · Encrypted Local Vault active (multi-device cloud ready in Settings)', 'लॉगिन सक्रिय · एन्क्रिप्टेड लोकल वॉल्ट चालू'))
                  : escHtml(t(ctx.isEn, 'Sign in with Google for a free personal Firebase cloud vault & All-India Topper access', 'मुफ़्त पर्सनल Firebase क्लाउड वॉल्ट व ऑल-इंडिया टॉपर एक्सेस के लिए Google से साइन इन करें'))
              }
            </div>
          </div>
        </div>
        <div class="fb-topper-road-btns">
          <button type="button" class="btn btn-sm fb-gold-btn" id="btnDashOpenTopperLounge">🏅 ${escHtml(t(ctx.isEn, 'Topper Lounge', 'टॉपर लाउंज'))}</button>
          ${
            isMentor || effRole === 'admin'
              ? `<button type="button" class="btn btn-sm" id="btnDashOpenMentorHub">🧭 ${escHtml(t(ctx.isEn, 'Mentor Hub', 'मेंटर हब'))}</button>`
              : ''
          }
          ${
            effRole === 'admin'
              ? `<button type="button" class="btn btn-primary btn-sm" id="btnDashOpenAdminDashboard">👑 ${escHtml(t(ctx.isEn, 'Admin Console', 'एडमिन कंसोल'))}</button>`
              : ''
          }
        </div>
      </div>

      ${
        !isTopperOrAdmin
          ? `
        <div class="fb-road-progress-wrap">
          <div class="fb-road-bar-head">
            <span>${escHtml(t(ctx.isEn, 'Topper Eligibility Progress', 'टॉपर पात्रता प्रगति'))}</span>
            <strong>${r.overallPct}%</strong>
          </div>
          <div class="fb-road-track">
            <div class="fb-road-fill" style="width:${r.overallPct}%;"></div>
          </div>
          <div class="fb-road-milestones">
            <span class="fb-road-chip ${r.accuracyDone ? 'done' : ''}">${r.accuracyDone ? '✓' : '○'} ${escHtml(t(ctx.isEn, `Accuracy ${r.accuracyPct}% / ${r.targetAccuracyPct}%`, `सटीकता ${r.accuracyPct}% / ${r.targetAccuracyPct}%`))}</span>
            <span class="fb-road-chip ${r.streakDone ? 'done' : ''}">${r.streakDone ? '✓' : '○'} ${escHtml(t(ctx.isEn, `Streak ${r.streakDays}d / ${r.targetStreakDays}d`, `स्ट्रीक ${r.streakDays} / ${r.targetStreakDays} दिन`))}</span>
            <span class="fb-road-chip ${r.testsDone ? 'done' : ''}">${r.testsDone ? '✓' : '○'} ${escHtml(t(ctx.isEn, `Tests ${r.testsCompleted} / ${r.targetTests}`, `टेस्ट ${r.testsCompleted} / ${r.targetTests}`))}</span>
          </div>
        </div>
      `
          : `
        <div class="fb-topper-vip-strip">
          <span>✨ ${escHtml(t(ctx.isEn, 'Gold Badge Active · Hard-Mode Mocks · Publish Strategy Notes directly to your Personal Firebase', 'गोल्ड बैज सक्रिय · हार्ड-मोड मॉक · अपने पर्सनल Firebase पर रणनीति नोट्स प्रकाशित करें'))}</span>
        </div>
      `
      }
      ${ctx.authError ? `<div class="fb-inline-err">${escHtml(ctx.authError)}</div>` : ''}
    </section>
  `;
}

export function renderFirebaseVaultSettingsCardHtml(ctx: FirebaseUiContext): string {
  const p = ctx.profile;
  const rb = p ? roleBadgeMeta(p.role) : null;
  const isCloud = p?.storageMode === 'personal_firebase';

  return `
    <div class="settings-card">
      <div class="settings-card-head">
        <h3>☁️ ${escHtml(t(ctx.isEn, 'Pure Firebase Personal Study Vault', 'Firebase पर्सनल स्टडी वॉल्ट'))}</h3>
        <span class="ai-model-status-pill ${isCloud ? 'active' : ''}">
          ${
            !p
              ? escHtml(t(ctx.isEn, 'Signed Out', 'साइन आउट'))
              : isCloud
                ? escHtml(t(ctx.isEn, 'Personal Cloud Live', 'पर्सनल क्लाउड लाइव'))
                : escHtml(t(ctx.isEn, 'Encrypted Local Vault', 'एन्क्रिप्टेड लोकल'))
          }
        </span>
      </div>

      <div style="font-size:11.4px;color:var(--muted);margin-bottom:8px;line-height:1.45;">
        ${escHtml(t(ctx.isEn, '100% Pure Firebase BYOB sync: Master Firebase stores only your login & role while all heavy test history, chapters, streaks, and bookmarks sync in real time inside your personal Google Firebase vault (or AES-GCM encrypted local storage).', '100% Pure Firebase BYOB सिंक: आपकी सभी टेस्ट हिस्ट्री, अध्याय, स्ट्रीक व बुकमार्क आपके पर्सनल Firebase वॉल्ट (या AES-GCM एन्क्रिप्टेड लोकल वॉल्ट) में रीयलटाइम सिंक होते हैं।'))}
      </div>

      ${
        p
          ? `
        <div class="fb-settings-account-summary">
          <div>
            <strong>${escHtml(p.name)}</strong> · <span class="fb-role-pill ${rb!.cls}">${rb!.icon} ${escHtml(t(ctx.isEn, rb!.labelEn, rb!.labelHi))}</span>
            <div class="fb-cell-sub">${escHtml(p.email)} · 📍 ${escHtml(p.district)}, ${escHtml(p.state)}</div>
            <div class="fb-cell-sub">
              ${
                isCloud
                  ? `☁️ Project: ${escHtml(p.personalFirebaseConfig?.projectId || p.vaultProjectId || '')} · ${ctx.vaultSnapshot.lastSyncedAt ? `Synced ${escHtml(ctx.vaultSnapshot.lastSyncedAt.slice(11, 19))}` : 'Listening live'}`
                  : `🔒 ${escHtml(t(ctx.isEn, 'Encrypted Local Vault active (AES-GCM)', 'एन्क्रिप्टेड लोकल वॉल्ट सक्रिय (AES-GCM)'))}`
              }
            </div>
          </div>
        </div>

        <div class="settings-grid-2" style="margin-top:8px;">
          <button type="button" class="btn btn-primary btn-sm" id="btnSettingsRetryByob">⚡ ${escHtml(t(ctx.isEn, isCloud ? 'Re-Sync Vault' : 'Auto-Provision Cloud Vault', isCloud ? 'वॉल्ट री-सिंक' : 'क्लाउड वॉल्ट बनाएँ'))}</button>
          <button type="button" class="btn btn-sm" id="btnSettingsToggleManualVault">🔧 ${escHtml(t(ctx.isEn, 'Link Manual Config', 'मैन्युअल कॉन्फ़िग'))}</button>
          <button type="button" class="btn btn-sm" id="btnSettingsExportVaultJson">📦 ${escHtml(t(ctx.isEn, 'Export Vault JSON', 'वॉल्ट बैकअप लें'))}</button>
          <button type="button" class="btn btn-sm" id="btnSettingsImportVaultJson">📥 ${escHtml(t(ctx.isEn, 'Import Vault JSON', 'वॉल्ट रिस्टोर करें'))}</button>
        </div>
        <input type="file" id="hiddenVaultBackupImportInput" accept=".json,application/json" style="display:none;" />

        <label class="settings-toggle-row" style="margin-top:8px;display:flex;align-items:flex-start;gap:10px;padding:10px;border-radius:10px;border:1px solid var(--border);background:var(--bg-elevated,var(--surface-subtle));cursor:pointer;">
          <input type="checkbox" id="switchVaultDiagnosticConsent" ${p.diagnosticConsent === true ? 'checked' : ''} style="margin-top:3px;" />
          <div style="min-width:0;flex:1;">
            <div style="font-size:12px;font-weight:800;">🔒 ${escHtml(t(ctx.isEn, 'Allow Admin Support Diagnostic View', 'सपोर्ट हेतु एडमिन डायग्नोस्टिक अनुमति'))}</div>
            <div style="font-size:11px;color:var(--muted);line-height:1.4;">
              ${escHtml(t(ctx.isEn, 'Off by default: Admin Vault Inspector only sees anonymized aggregate metrics unless you opt in here.', 'डिफ़ॉल्ट रूप से बंद: अनुमति देने पर ही एडमिन आपका विस्तृत टेस्ट व फ़ोकस इतिहास देख पाएगा।'))}
            </div>
          </div>
        </label>

        ${
          ctx.manualConfigOpen
            ? `
          <div class="fb-manual-cfg-box">
            <div style="font-size:11.2px;color:var(--muted);margin-bottom:4px;">
              ${escHtml(t(ctx.isEn, 'Paste your personal Firebase Web App config JSON (apiKey, authDomain, projectId, appId):', 'अपना पर्सनल Firebase Web App JSON कॉन्फ़िग पेस्ट करें:'))}
            </div>
            <textarea id="txtManualPersonalFirebaseJson" class="fb-textarea" rows="4" placeholder='{"apiKey":"...","authDomain":"...","projectId":"...","appId":"..."}'>${escHtml(ctx.manualConfigDraft)}</textarea>
            <div style="display:flex;gap:8px;margin-top:6px;">
              <button type="button" class="btn btn-primary btn-sm" id="btnSaveManualPersonalVault">💾 ${escHtml(t(ctx.isEn, 'Connect Personal Vault', 'पर्सनल वॉल्ट जोड़ें'))}</button>
              <button type="button" class="btn btn-sm" id="btnSwitchToLocalFallback">🔒 ${escHtml(t(ctx.isEn, 'Use Local Fallback', 'लोकल मोड चुनें'))}</button>
            </div>
          </div>
        `
            : ''
        }

        <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm" id="btnSettingsOpenTopperLounge">🏅 ${escHtml(t(ctx.isEn, 'Topper Lounge', 'टॉपर लाउंज'))}</button>
          ${p.role === 'admin' ? `<button type="button" class="btn btn-sm" id="btnSettingsOpenAdminDash">👑 ${escHtml(t(ctx.isEn, 'Admin Console', 'एडमिन कंसोल'))}</button>` : ''}
          <button type="button" class="btn btn-sm settings-danger-btn" id="btnSettingsGoogleSignOut">🚪 ${escHtml(t(ctx.isEn, 'Sign Out', 'साइन आउट'))}</button>
        </div>
      `
          : `
        ${ctx.googleAuthEnabled !== false ? `
        <button type="button" class="btn btn-primary" id="btnSettingsGoogleSignIn" style="width:100%;" ${ctx.authBusy ? 'disabled' : ''}>
          ☁️ ${ctx.authBusy ? escHtml(t(ctx.isEn, 'Signing in with Google...', 'Google से लॉगिन हो रहा है...')) : escHtml(t(ctx.isEn, 'Sign in with Google to Activate Personal Cloud Vault', 'पर्सनल क्लाउड वॉल्ट के लिए Google से साइन इन करें'))}
        </button>` : `<p class="fb-cell-sub">☁️ ${escHtml(t(ctx.isEn, 'Google sign-in is currently disabled by admin — use Email sign-in above.', 'Google sign-in अभी admin द्वारा बंद है — Email से sign-in करें।'))}</p>`}
      `
      }
      ${ctx.vaultSyncToast ? `<div style="margin-top:6px;font-size:11.4px;font-weight:700;color:var(--brand);">${escHtml(ctx.vaultSyncToast)}</div>` : ''}
      ${ctx.authError ? `<div class="fb-inline-err" style="margin-top:6px;">${escHtml(ctx.authError)}</div>` : ''}
    </div>
  `;
}
