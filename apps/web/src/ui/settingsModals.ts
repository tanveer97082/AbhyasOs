// Settings, Share-APK and crash-reporter modals extracted from src/main.ts
// (bundle split Part 2, docs/BUNDLE-SPLIT-PLAN.md). Function bodies are moved
// verbatim; every shell dependency arrives through SettingsModalsDeps, and
// the chunk loads on demand via getSettingsModalsModule() in main.ts. The
// wrappers only trigger the import while the matching modal/banner is
// actually visible, so the default dashboard first paint never pays for it.
import type { ThemeMode } from '@shared/types/appTypes';
import { GITHUB_RELEASES_WEB_URL } from '../services/appDownloadService';
import { buildManualGlitchDraft } from '../services/crashReporterService';
import { esc, sanitizeHttpUrl } from '@shared/utils/mathSanitizer';
import { normalizeThemeMode, THEME_PRESETS } from '@shared/utils/themeRegistry';
import { ABHYAS_TRACK_CATEGORIES, ABHYAS_TRACKS, getTrackMetaById } from './abhyasBrand';
import { renderFirebaseVaultSettingsCardHtml } from './firebaseCloudPanels';
import { renderStudentAvatarSvg } from './studentAvatars';
import type { AppState, SettingsModalsShellFns } from '../main';

export type SettingsModalsState = Pick<
  AppState,
  | 'activeSubjectId'
  | 'activeTrackId'
  | 'appVersion'
  | 'crashBannerDraft'
  | 'crashModalDraft'
  | 'crashModalOpen'
  | 'crashSubmitFeedback'
  | 'crashSubmitting'
  | 'crashUserNote'
  | 'fb'
  | 'latestRelease'
  | 'otaChecking'
  | 'otaProgress'
  | 'otaStatusText'
  | 'settings'
  | 'settingsDropdownOpen'
  | 'settingsModalOpen'
  | 'settingsToastText'
  | 'shareApkModalOpen'
  | 'shareApkStatusText'
  | 'tab'
  | 'targetPlan'
  | 'uninstallDialogOpen'
  | 'uninstallProtectionActive'
  | 'uninstallStatus'
  | 'updateStatusText'
>;

export interface SettingsModalsDeps extends SettingsModalsShellFns {
  state: SettingsModalsState;
}

export function renderShareApkModalHtml(deps: SettingsModalsDeps): string {
  const { state, ui } = deps;
  const apkUrl = state.latestRelease?.apkDownloadUrl || GITHUB_RELEASES_WEB_URL;
  return `
    <div class="modal-backdrop ${state.shareApkModalOpen ? 'open' : ''}" id="shareApkModalBackdrop">
      <div class="settings-modal" role="dialog" aria-label="${ui('Share App (APK)', 'ऐप शेयर करें (APK)')}">
        <div class="modal-head">
          <div class="modal-title">📤 ${ui('Share AbhyasOS (APK)', 'AbhyasOS शेयर करें (APK)')}</div>
          <button type="button" class="modal-close" id="btnCloseShareApkModal">✕</button>
        </div>
        <div class="settings-card" style="margin-bottom:0;">
          <h3>${ui('Share with Classmates Offline or Online', 'दोस्तों के साथ ऑफ़लाइन या ऑनलाइन शेयर करें')}</h3>
          <div style="font-size:12px;color:var(--muted);margin:6px 0 10px;line-height:1.5;">
            ${ui(
              'On Android, tapping Share App (APK) packages your installed offline app directly so classmates can install it via WhatsApp, Telegram, Nearby Share, or Bluetooth without internet. On Web, share or download the latest Android APK below:',
              'Android ऐप में Share App (APK) सीधे इंस्टॉल ऐप की APK फ़ाइल पैकेज कर WhatsApp, Telegram, Nearby Share या Bluetooth से बिना इंटरनेट भेजता है। वेब पर नीचे से नवीनतम APK लिंक शेयर या डाउनलोड करें:',
            )}
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;">
            <button type="button" class="btn btn-primary" id="btnWebNativeShareApk">📤 ${ui('Share APK Link', 'APK लिंक शेयर करें')}</button>
            <button type="button" class="btn" id="btnWebCopyApkLink">📋 ${ui('Copy Official APK Release Link', 'आधिकारिक APK लिंक कॉपी करें')}</button>
            <a href="${esc(sanitizeHttpUrl(apkUrl, GITHUB_RELEASES_WEB_URL))}" target="_blank" rel="noopener noreferrer" class="btn btn-ok" style="text-decoration:none;">⬇ ${ui('Download Latest Android APK', 'नवीनतम Android APK डाउनलोड करें')}</a>
          </div>
          ${state.shareApkStatusText ? `<div style="margin-top:8px;font-size:12px;font-weight:700;color:var(--ok);">${esc(state.shareApkStatusText)}</div>` : ''}
        </div>
      </div>
    </div>
  `;
}

export function renderSettingsModalHtml(deps: SettingsModalsDeps): string {
  const { buildFirebaseUiCtx, formatFileBytes, formatVersionMetaLine, getAllowedThemesResolution, getDisplayStudentName, getVisibleSubjects, renderOemStoreUpdateButtonHtml, renderTargetSetupWizardControlsHtml, state, ui } = deps;
  const s = state.settings;
  const rel = state.latestRelease;
  const themeRes = getAllowedThemesResolution();
  const allowedThemeSet = new Set(themeRes.allowedThemes);
  const allThemeChoices: Array<{ id: ThemeMode; label: string; dot: string; acc2: string; bg: string }> = [
    ...THEME_PRESETS.map((tp) => ({
      id: tp.id as ThemeMode,
      label: `${tp.icon} ${s.studyMedium === 'en' ? tp.labelEn : tp.labelHi}`,
      dot: tp.accentPrimary,
      acc2: tp.accentSecondary,
      bg: tp.bgHex,
    })),
    { id: 'system', label: `🌓 ${ui('System Auto', 'सिस्टम ऑटो')}`, dot: '#64748B', acc2: '#3B82F6', bg: '#E2E8F0' },
  ];
  const themeChoices = themeRes.pickerAllowed
    ? allThemeChoices.filter((tc) => allowedThemeSet.has(tc.id))
    : [];
  const normalizedTheme = normalizeThemeMode(s.themeMode);
  const activeThemeMeta =
    themeChoices.find((t) => t.id === normalizedTheme) ||
    allThemeChoices.find((t) => t.id === normalizedTheme) ||
    allThemeChoices[0];
  const accentPresets = [
    { hex: '', label: ui('Default', 'डिफ़ॉल्ट'), swatch: activeThemeMeta.dot },
    { hex: '#0F4C5C', label: 'Teal', swatch: '#0F4C5C' },
    { hex: '#2563EB', label: 'Blue', swatch: '#2563EB' },
    { hex: '#059669', label: 'Emerald', swatch: '#059669' },
    { hex: '#7C3AED', label: 'Violet', swatch: '#7C3AED' },
    { hex: '#D97706', label: 'Amber', swatch: '#D97706' },
    { hex: '#E11D48', label: 'Rose', swatch: '#E11D48' },
  ];
  const scaleOptions = [
    { val: 0.9, label: '90%' },
    { val: 1, label: '100%' },
    { val: 1.12, label: '112%' },
    { val: 1.25, label: '125%' },
  ];
  const otaStatusLabel = state.otaChecking
    ? ui('Syncing...', 'सिंक हो रहा...')
    : rel
      ? ui('New APK Available', 'नया APK उपलब्ध')
      : state.appVersion.otaLastSyncedMs > 0
        ? ui('Synced', 'सिंक है')
        : ui('Offline Ready', 'ऑफ़लाइन तैयार');
  const appVerStr = state.appVersion.versionName
    ? `App APK: v${state.appVersion.versionName.replace(/^[vV]/, '')}${state.appVersion.versionCode ? ` (Build ${state.appVersion.versionCode})` : ''}`
    : formatVersionMetaLine();
  const bundleStr = state.appVersion.otaBundleVersion
    ? `OTA Bundle: ${state.appVersion.otaBundleVersion}${state.appVersion.otaFileCount ? ` · ${state.appVersion.otaFileCount} files` : ''}`
    : ui('OTA Bundle: Offline Bundled', 'OTA बंडल: ऑफ़लाइन बंडल्ड');

  const authWhatsappEnabled = state.fb.authSettings?.whatsappOtpEnabled === true;
  const authEmailEnabled = state.fb.authSettings ? state.fb.authSettings.emailAuthEnabled !== false : true;

  return `
    <div class="modal-backdrop ${state.settingsModalOpen ? 'open' : ''}" id="settingsModalBackdrop">
      <div class="settings-modal settings-compact" role="dialog" aria-label="${ui('Settings', 'सेटिंग्स')}">
        <div class="modal-head" style="margin-bottom:8px;">
          <div class="modal-title">⚙ ${ui('Settings', 'सेटिंग्स')}</div>
          <button type="button" class="modal-close" id="btnCloseSettingsModal">✕</button>
        </div>

        ${state.settingsToastText ? `<div class="settings-toast">${esc(state.settingsToastText)}</div>` : ''}

        <!-- Account Verification: compact summary when signed in; full sign-in/OTP controls when signed out -->
        ${(() => {
          const signedInProfile = state.fb.profile;
          const isEmailVerified = Boolean(state.fb.emailVerified);
          const verificationControlsHtml = `
            ${authWhatsappEnabled ? `
            <div style="display:flex;gap:8px;align-items:center;margin-bottom:8px;">
              <span class="fb-input" style="width:54px;text-align:center;font-weight:800;">+91</span>
              <input type="tel" id="inpOtpPhone" class="fb-input" inputmode="tel" placeholder="${ui('10-digit mobile number', '10-अंकों का मोबाइल नंबर')}" style="flex:1;" />
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-primary btn-sm" id="btnSendWhatsappOtp">💬 ${ui('Send WhatsApp OTP', 'WhatsApp OTP भेजें')}</button>
              <button type="button" class="btn btn-sm" id="btnSendSmsOtp">📩 ${ui('SMS OTP (fallback)', 'SMS OTP (फ़ॉलबैक)')}</button>
            </div>` : `<p class="fb-cell-sub" style="margin:2px 0 8px;">💬 ${ui('WhatsApp OTP abhi admin dwara band hai — Email/Google se verify karo.', 'WhatsApp OTP अभी admin द्वारा बंद है — Email/Google से सत्यापन करें।')}</p>`}
            ${authEmailEnabled ? `
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;align-items:center;">
              <input type="email" id="inpOtpEmail" class="fb-input" inputmode="email" value="${esc(signedInProfile?.email || '')}" placeholder="${ui('Email address', 'ईमेल पता')}" style="flex:1;min-width:180px;" />
              <button type="button" class="btn btn-sm" id="btnSendEmailOtp">📧 ${ui('Send Email OTP', 'Email OTP भेजें')}</button>
              <button type="button" class="btn btn-sm" id="btnResendEmailOtp">🔄 ${ui('Resend', 'पुनः भेजें')}</button>
              <button type="button" class="btn btn-sm" id="btnForgotPassword">❓ ${ui('Forgot Password', 'पासवर्ड भूल गए')}</button>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;align-items:center;">
              <input type="password" id="inpAuthPassword" class="fb-input" placeholder="${ui('Password', 'पासवर्ड')}" style="width:170px;" autocomplete="current-password" />
              <button type="button" class="btn btn-sm" id="btnEmailPasswordSignIn">${ui('Sign In with Email', 'Email से Sign In')}</button>
              <button type="button" class="btn btn-sm" id="btnEmailPasswordSignUp">${ui('Create Account', 'खाता बनाएँ')}</button>
              ${!signedInProfile ? `<button type="button" class="btn btn-sm" id="btnResendVerification">✉️ ${ui('Resend Verification', 'Verification फिर भेजें')}</button>` : ''}
            </div>` : ''}
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;align-items:center;">
              <input type="text" id="inpOtpCode" class="fb-input" inputmode="numeric" maxlength="10" placeholder="######" style="width:140px;" />
              ${authWhatsappEnabled ? `<button type="button" class="btn btn-sm" id="btnVerifyPhoneOtp">✓ ${ui('Verify WhatsApp Code', 'WhatsApp कोड सत्यापित करें')}</button>` : ''}
              <button type="button" class="btn btn-sm" id="btnVerifyEmailOtp">✓ ${ui('Verify Email Code', 'Email कोड सत्यापित करें')}</button>
            </div>
          `;
          if (signedInProfile) {
            return `
              <div class="settings-card">
                <div class="settings-card-head">
                  <h3>🔐 ${ui('Account Verification', 'खाता सत्यापन')}</h3>
                  <span class="focus-shield-pill ${isEmailVerified ? 'is-ok' : 'is-warn'}">${isEmailVerified ? `✅ ${ui('Verified', 'सत्यापित')}` : `⚠️ ${ui('Unverified', 'असत्यापित')}`}</span>
                </div>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:4px;">
                  <span style="font-size:12px;color:var(--muted);min-width:0;overflow:hidden;text-overflow:ellipsis;">${esc(signedInProfile.email || signedInProfile.name || 'Signed in')}</span>
                  ${!isEmailVerified ? `<button type="button" class="btn btn-sm" id="btnResendVerification">✉️ ${ui('Resend Verification', 'Verification फिर भेजें')}</button>` : ''}
                </div>
                <div id="otpVerifyStatus" style="font-size:11.5px;color:var(--muted);margin-top:6px;" role="status"></div>
                <details style="margin-top:8px;">
                  <summary style="cursor:pointer;font-size:11.8px;font-weight:700;color:var(--muted);">${ui('Manage OTP & Password Actions', 'OTP व पासवर्ड विकल्प')}</summary>
                  <div style="margin-top:8px;">${verificationControlsHtml}</div>
                </details>
              </div>
            `;
          }
          return `
            <div class="settings-card">
              <div class="settings-card-head">
                <h3>🔐 ${ui('Account Verification', 'खाता सत्यापन')}</h3>
              </div>
              <p style="font-size:11.5px;color:var(--muted);margin:4px 0 8px;">${ui('1-Tap Google (neeche vault card) ya Email OTP se verify karo — koi SIM nahi chahiye. WhatsApp OTP admin enable karega to yahan card dikhega.', 'Google ya Email OTP से सत्यापन करें — SIM नहीं चाहिए। WhatsApp OTP admin चालू करेगा तो यहाँ दिखेगा।')}</p>
              ${verificationControlsHtml}
              <div id="otpVerifyStatus" style="font-size:11.5px;color:var(--muted);margin-top:6px;" role="status"></div>
            </div>
          `;
        })()}

        <!-- 0. Quick Shortcuts: Dedicated Student Profile + Onboarding Wizard -->
        <div class="settings-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
            <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;">
              ${renderStudentAvatarSvg(s.studentAvatar || 'scholar', 'sm')}
              <div style="min-width:0;">
                <div style="font-size:13.2px;font-weight:900;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(getDisplayStudentName())}</div>
                <div style="font-size:11.2px;color:var(--muted);">${ui('Target', 'लक्ष्य')} ${s.targetBoardScore || 90}%+ · ${state.targetPlan.questionsGoal} Q/day</div>
              </div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-primary btn-sm" id="btnSettingsOpenProfile">👤 ${ui('Edit Profile', 'प्रोफ़ाइल बदलें')}</button>
              <button type="button" class="btn btn-sm" id="btnRelaunchOnboardingWizard">✨ ${ui('Setup Wizard', 'सेटअप विज़ार्ड')}</button>
            </div>
          </div>
        </div>

        <!-- 0A. Active Science & Entrance Track Selector -->
        ${(() => {
          const settingsTrack = getTrackMetaById(state.activeTrackId);
          const isEnTrack = s.studyMedium === 'en';
          return `
            <div class="settings-card">
              <div class="settings-card-head">
                <h3>⚛️ ${ui('Active Exam Track (PCMB)', 'सक्रिय परीक्षा ट्रैक (PCMB)')}</h3>
              </div>
              <button type="button" class="settings-dd-trigger" data-toggle-settings-dd="track">
                <span class="settings-dd-left">
                  <strong>${settingsTrack.badge} ${esc(settingsTrack.name)}</strong>
                  <span class="settings-dd-sub">${esc(isEnTrack ? settingsTrack.focusEn : settingsTrack.focusHi)}</span>
                </span>
                <span class="settings-dd-caret">${state.settingsDropdownOpen === 'track' ? '▴' : '▾'}</span>
              </button>
              ${
                state.settingsDropdownOpen === 'track'
                  ? `<div class="abhyas-track-groups" style="margin-top:8px;">
                      ${ABHYAS_TRACK_CATEGORIES.map((cat) => {
                        const tracks = ABHYAS_TRACKS.filter((tr) => tr.category === cat.id);
                        return `
                          <div>
                            <div class="abhyas-track-group-title">${esc(isEnTrack ? cat.labelEn : cat.labelHi)}</div>
                            <div class="abhyas-track-pills">
                              ${tracks
                                .map(
                                  (tr) => `
                                <button type="button" class="abhyas-track-pill ${tr.id === state.activeTrackId ? 'active' : ''}" data-select-abhyas-track="${esc(tr.id)}">
                                  <span>${tr.badge}</span>
                                  <span>${esc(tr.name)}</span>
                                </button>
                              `,
                                )
                                .join('')}
                            </div>
                          </div>
                        `;
                      }).join('')}
                    </div>`
                  : ''
              }
            </div>
          `;
        })()}

        <!-- 0B. Daily Target Setup Wizard -->
        <div class="settings-card">
          <div class="settings-card-head">
            <h3>🎯 ${ui('Daily Target Setup Wizard', 'दैनिक लक्ष्य सेटअप विज़ार्ड')}</h3>
          </div>
          <button type="button" class="settings-dd-trigger" data-toggle-settings-dd="target">
            <span class="settings-dd-left">
              <span><strong>${ui('Plan:', 'योजना:')}</strong> ${state.targetPlan.chaptersGoal} Ch · ${state.targetPlan.cardsGoal} ${ui('Cards', 'कार्ड')} · ${state.targetPlan.questionsGoal} Qs · 🔀 ${ui('Auto-Shuffle', 'ऑटो-शफ़ल')}</span>
            </span>
            <span class="settings-dd-caret">${state.settingsDropdownOpen === 'target' ? '▴' : '▾'}</span>
          </button>
          ${
            state.settingsDropdownOpen === 'target'
              ? `<div class="settings-dd-panel" style="padding:8px;">
                  ${renderTargetSetupWizardControlsHtml(getVisibleSubjects())}
                </div>`
              : ''
          }
        </div>

        <!-- 1. Appearance, Multi-Theme & Global Text Scale -->
        <div class="settings-card">
          <div class="settings-card-head">
            <h3>${ui('Appearance & Theme', 'थीम और दिखावट')}</h3>
          </div>

          ${
            themeRes.pickerAllowed
              ? `<button type="button" class="settings-dd-trigger" data-toggle-settings-dd="theme">
                  <span class="settings-dd-left">
                    <span class="theme-swatch-cluster">
                      <span class="sw-bg" style="background:${activeThemeMeta.bg};"></span>
                      <span class="sw-acc" style="background:${s.accentColor || activeThemeMeta.dot};"></span>
                    </span>
                    <span><strong>${ui('Theme:', 'थीम:')}</strong> ${esc(activeThemeMeta.label)}</span>
                  </span>
                  <span class="settings-dd-caret">${state.settingsDropdownOpen === 'theme' ? '▴' : '▾'}</span>
                </button>

                ${
                  state.settingsDropdownOpen === 'theme'
                    ? `<div class="settings-dd-panel">
                        <div class="theme-palette-grid">
                          ${themeChoices
                            .map(
                              (tc) => `
                                <button type="button" class="theme-opt-btn ${normalizedTheme === tc.id ? 'active' : ''}" data-theme-pill="${tc.id}">
                                  <span class="theme-swatch-cluster">
                                    <span class="sw-bg" style="background:${tc.bg};"></span>
                                    <span class="sw-acc" style="background:${tc.dot};"></span>
                                  </span>
                                  <span>${esc(tc.label)}</span>
                                </button>
                              `,
                            )
                            .join('')}
                        </div>
                        <div class="accent-picker-row">
                          <span class="settings-field-label" style="margin:0;">${ui('Accent Color', 'एक्सेंट रंग')}</span>
                          <div class="accent-swatches">
                            ${accentPresets
                              .map(
                                (ap) => `
                                  <button type="button" class="accent-swatch-btn ${s.accentColor === ap.hex ? 'active' : ''}" data-accent-pick="${ap.hex}" title="${esc(ap.label)}" style="background:${ap.swatch};">${ap.hex === '' ? '↺' : ''}</button>
                                `,
                              )
                              .join('')}
                            <label class="accent-custom-label" title="${ui('Custom Color Picker', 'कस्टम रंग चुनें')}">
                              <input type="color" id="inputCustomAccent" value="${esc(s.accentColor || activeThemeMeta.dot)}" />
                              <span>🎨</span>
                            </label>
                          </div>
                        </div>
                      </div>`
                    : ''
                }`
              : `<div class="fb-tag-pill" style="margin-bottom:8px;">🔒 ${ui('Theme & Accent picker is restricted by Admin.', 'थीम व एक्सेंट चयनकर्ता एडमिन द्वारा प्रतिबंधित है।')}</div>`
          }

          <div class="settings-scale-row">
            <span class="settings-field-label" style="margin:0;">${ui('Text Size & Scale', 'टेक्स्ट साइज व स्केल')}</span>
            <div class="scale-seg-4" role="radiogroup" aria-label="${ui('UI Scale', 'UI स्केल')}">
              ${scaleOptions
                .map(
                  (opt) =>
                    `<button type="button" class="scale-seg-btn ${s.uiScale === opt.val ? 'active' : ''}" data-ui-scale="${opt.val}">${opt.label}</button>`,
                )
                .join('')}
            </div>
          </div>
        </div>

        <!-- 2. 2M / 5M Answer Evaluator -->
        <div class="settings-card">
          <div class="settings-card-head">
            <h3>${ui('2M / 5M Answer Evaluator', '2M / 5M उत्तर मूल्यांकन')}</h3>
          </div>

          <button type="button" class="settings-dd-trigger" data-toggle-settings-dd="evaluator">
            <span class="settings-dd-left">
              <span><strong>${ui('2M/5M Evaluator:', '2M/5M मूल्यांकन:')}</strong> ${esc(ui('NCERT Rubric (0 MB)', 'NCERT रुब्रिक (0 MB)'))}</span>
            </span>
            <span class="settings-dd-caret">${state.settingsDropdownOpen === 'evaluator' ? '▴' : '▾'}</span>
          </button>
          ${
            state.settingsDropdownOpen === 'evaluator'
              ? `<div class="settings-dd-panel">
                  <button type="button" class="dd-choice-row active" data-def-evaluator="rubric">
                    <span style="text-align:left;">
                      ${ui('NCERT Rubric (0 MB)', 'NCERT रुब्रिक (0 MB)')}
                      <span class="settings-eval-meta">${ui('Instant offline keyword & concept marking for 2M/5M', '2M/5M के लिए तुरंत ऑफ़लाइन NCERT कुंजी मूल्यांकन')}</span>
                    </span>
                    <span>✓</span>
                  </button>
                </div>`
              : ''
          }
        </div>

        <!-- Native Android Focus Panel (Android Digital Wellbeing) -->
        <div class="settings-card">
          <div class="settings-card-head">
            <h3>📱 ${ui('Phone Focus Mode', 'फ़ोन फ़ोकस मोड')}</h3>
          </div>
          <p style="font-size:11.5px;color:var(--muted);margin:4px 0 8px;">${ui('App blocking uses Android’s built-in Digital Wellbeing Focus. This button opens the native Focus panel.', 'ऐप ब्लॉकिंग Android के Digital Wellbeing Focus से होती है। यह बटन नेटिव Focus पैनल खोलता है।')}</p>
          <button type="button" class="btn btn-primary btn-sm" id="btnOpenPhoneFocusPanelMain">⚙️ ${ui('Open Phone Focus Panel', 'Phone Focus Panel खोलें')}</button>
        </div>

        <!-- Uninstall Prevention (Device Admin, Admin Approval required) -->
        <div class="settings-card">
          <div class="settings-card-head">
            <h3>🔒 ${ui('Uninstall Prevention (Admin Approval Required)', 'Uninstall Prevention (Admin Approval आवश्यक)')}</h3>
            <span class="focus-shield-pill ${state.uninstallProtectionActive ? 'is-ok' : 'is-warn'}">
              ${state.uninstallProtectionActive === null ? ui('Checking…', 'जाँच रहे…') : state.uninstallProtectionActive ? ui('🛡️ Protected', '🛡️ सुरक्षित') : ui('Unprotected', 'असुरक्षित')}
            </span>
          </div>
          <p style="font-size:11.5px;color:var(--muted);margin:4px 0 8px;">${ui('Device Admin ON hone par normal uninstall block hoga. Hatane ke liye Parent/Admin PIN ya Owner ka approval code lagega.', 'Device Admin चालू होने पर सामान्य uninstall रुकेगा। हटाने के लिए PIN या approval code लगेगा।')}</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <input type="password" id="inpUninstallPin" class="fb-input" inputmode="numeric" placeholder="${ui('Admin/Parent PIN (4+ digits)', 'Admin/Parent PIN (4+ अंक)')}" style="width:200px;" />
            <button type="button" class="btn btn-primary btn-sm" id="btnEnableUninstallProtection">🛡️ ${ui('Enable Protection', 'Protection चालू करें')}</button>
            <input type="text" id="inpUninstallRequestReason" class="fb-input" placeholder="${ui('Reason (optional) — e.g. target complete, device change', 'कारण (वैकल्पिक)')}" style="flex:1;min-width:180px;" />
            <button type="button" class="btn btn-sm" id="btnSubmitUninstallRequestCloud">☁️ ${ui('Request Admin Approval (Cloud)', 'Admin Approval भेजें (Cloud)')}</button>
            <button type="button" class="btn btn-sm" id="btnOpenUninstallApproval">🔑 ${ui('Request Admin Approval to Unlock', 'Unlock हेतु Admin Approval लें')}</button>
          </div>
          <div id="uninstallStatus" style="font-size:11.5px;color:var(--muted);margin-top:6px;" role="status">${esc(state.uninstallStatus)}</div>
        </div>

        ${state.uninstallDialogOpen ? `
        <div class="modal-backdrop open no-print" id="uninstallApprovalBackdrop">
          <div class="settings-modal" role="dialog" aria-modal="true" aria-label="${ui('Admin Approval Required', 'Admin Approval आवश्यक')}">
            <div class="modal-head" style="margin-bottom:8px;">
              <div class="modal-title">🔑 ${ui('Admin Approval Required', 'Admin Approval आवश्यक')}</div>
              <button type="button" class="modal-close" id="btnCloseUninstallApproval" aria-label="${ui('Close', 'बंद करें')}">✕</button>
            </div>
            <p style="font-size:12px;color:var(--muted);">${ui('Parent/Admin PIN ya Owner ka 6-digit approval code dalo — sahi hone par hi Device Admin hatega aur app uninstall ho payega.', 'Parent/Admin PIN या Owner approval code डालें — सही होने पर ही uninstall होगा।')}</p>
            <input type="text" id="inpUninstallApprovalCode" class="fb-input" placeholder="${ui('PIN or Approval Code', 'PIN या Approval Code')}" style="width:100%;" />
            <div style="display:flex;gap:8px;margin-top:10px;">
              <button type="button" class="btn btn-primary btn-sm" id="btnSubmitUninstallApproval">✓ ${ui('Verify & Remove Protection', 'सत्यापित कर Protection हटाएँ')}</button>
            </div>
            <div id="uninstallDialogStatus" class="fb-cell-sub" style="margin-top:8px;" role="status"></div>
          </div>
        </div>` : ''}

        <!-- 2D. Pure Firebase Personal Cloud Vault & Encrypted Backup -->
        ${renderFirebaseVaultSettingsCardHtml(buildFirebaseUiCtx())}

        <!-- 4. Modernized App Share, Live OTA Sync & Update Center -->
        <div class="settings-card">
          <div class="settings-card-head">
            <h3>📦 ${ui('App Share & Live Updates', 'ऐप शेयर एवं लाइव अपडेट')}</h3>
            <span class="settings-inline-status">${esc(otaStatusLabel)}</span>
          </div>

          <div class="settings-version-box" aria-label="${ui('App Version Info', 'ऐप वर्ज़न जानकारी')}">
            <div class="settings-version-main">${esc(appVerStr)}</div>
            <div class="settings-version-sub">${esc(bundleStr)}</div>
          </div>
          ${renderOemStoreUpdateButtonHtml()}

          <div class="settings-share-grid">
            <button type="button" class="btn btn-ok btn-sm" style="grid-column:1/-1;" id="btnSettingsShareApk">📤 ${ui('Share App (APK)', 'ऐप शेयर करें (APK)')}</button>
            <button type="button" class="btn btn-sm" id="btnWebOtaCheck" ${state.otaChecking ? 'disabled' : ''} style="color:var(--brand);border-color:var(--brand);">
              ${state.otaChecking ? `⏳ ${ui('Syncing...', 'सिंक...')}` : `⚡ ${ui('Live OTA Sync', 'लाइव OTA सिंक')}`}
            </button>
            <button type="button" class="btn btn-primary btn-sm" id="btnOpenUnifiedUpdatePopup">
              📦 ${ui('Update Center', 'अपडेट सेंटर')}
            </button>
            <button type="button" class="btn btn-sm" style="grid-column:1/-1;" id="btnSettingsOpenGlitchReporter">
              🐞 ${ui('Report a Glitch / Submit Crash Log', 'ग्लिच रिपोर्ट करें / क्रैश लॉग भेजें')}
            </button>
          </div>

          ${
            state.otaChecking || state.otaProgress > 0
              ? `<div class="ota-progress-track"><div class="ota-progress-fill" style="width:${Math.min(100, Math.max(8, state.otaProgress))}%;"></div></div>`
              : ''
          }
          ${state.otaStatusText ? `<div style="margin-top:6px;font-size:11.4px;font-weight:700;color:var(--brand);">${esc(state.otaStatusText)}</div>` : ''}
          ${state.updateStatusText ? `<div style="margin-top:4px;font-size:11.4px;color:var(--muted);">${esc(state.updateStatusText)}</div>` : ''}

          ${
            rel
              ? `<div class="settings-version-box" style="margin-top:8px;">
                  <div style="font-weight:800;font-size:12.4px;">${esc(rel.releaseName)} (${esc(rel.tagName)})${rel.publishedAt ? ` · ${esc(rel.publishedAt)}` : ''}</div>
                  <div style="font-size:11.2px;color:var(--brand);font-weight:700;">APK: ${esc(rel.apkName)} (${formatFileBytes(rel.apkSizeBytes)})</div>
                  <button type="button" class="btn btn-ok btn-sm" id="btnDownloadApkBgSettings" style="width:100%;margin-top:6px;">
                    ⬇ ${ui('Prepare Update (.apk)', 'अपडेट डाउनलोड करें (.apk)')}
                  </button>
                </div>`
              : ''
          }
          ${
            state.fb.profile
              ? `<div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border);display:flex;flex-direction:column;gap:6px;">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                    <span style="font-size:12px;font-weight:800;color:var(--ink);">🗑️ ${ui('Account & Cloud Data Deletion', 'खाता व क्लाउड डेटा डिलीशन')}</span>
                    ${
                      state.fb.ownDeletionRequest
                        ? `<span class="focus-shield-pill ${state.fb.ownDeletionRequest.status === 'completed' ? 'is-ok' : 'is-warn'}">${esc(state.fb.ownDeletionRequest.status.toUpperCase())}</span>`
                        : ''
                    }
                  </div>
                  <div style="font-size:11.2px;color:var(--muted);">${ui('Deletes your cloud profile, vault sync, test history, bookmarks, and topper notes.', 'आपकी क्लाउड प्रोफ़ाइल, वॉल्ट, टेस्ट इतिहास, बुकमार्क व नोट्स हटाता है।')}</div>
                  <button type="button" class="btn btn-sm" id="btnSettingsRequestDeletion" ${state.fb.deletionRequestBusy || (state.fb.ownDeletionRequest && state.fb.ownDeletionRequest.status !== 'rejected') ? 'disabled' : ''} style="color:#dc2626;border-color:rgba(220,38,38,0.4);">
                    🗑️ ${
                      state.fb.ownDeletionRequest && state.fb.ownDeletionRequest.status !== 'rejected'
                        ? ui(`Deletion ${state.fb.ownDeletionRequest.status}`, `डिलीशन स्थिति: ${state.fb.ownDeletionRequest.status}`)
                        : ui('Request account & data deletion', 'खाता व डेटा डिलीट अनुरोध भेजें')
                    }
                  </button>
                  ${state.fb.deletionRequestStatus ? `<div style="font-size:11.4px;color:var(--brand);" role="status">${esc(state.fb.deletionRequestStatus)}</div>` : ''}
                </div>`
              : ''
          }
        </div>
      </div>
    </div>
  `;
}

export function renderCrashReporterUiHtml(deps: SettingsModalsDeps): string {
  const { state, ui } = deps;
  const bannerHtml =
    state.crashBannerDraft && !state.crashModalOpen
      ? `
      <div class="crash-alert-banner no-print" role="alert">
        <div class="crash-alert-left">
          <span class="crash-alert-ico" aria-hidden="true">🐞</span>
          <div style="min-width:0;flex:1;">
            <div class="crash-alert-title">${ui('Unexpected glitch detected', 'एक तकनीकी त्रुटि (Glitch) पकड़ी गई')}</div>
            <div class="crash-alert-msg">${esc(state.crashBannerDraft.message.slice(0, 110))}</div>
          </div>
        </div>
        <div class="crash-alert-actions">
          <button type="button" class="btn btn-primary btn-sm" id="btnCrashBannerOpenModal">📤 ${ui('Report Glitch', 'रिपोर्ट भेजें')}</button>
          <button type="button" class="btn btn-sm" id="btnCrashBannerDismiss" aria-label="${ui('Dismiss', 'बंद करें')}">✕</button>
        </div>
      </div>
    `
      : '';

  const modalHtml = state.crashModalOpen
    ? (() => {
        const draft = state.crashModalDraft || buildManualGlitchDraft(`${state.tab}/${state.activeSubjectId || 'home'}`);
        const isSignedIn = Boolean(state.fb.profile);
        return `
        <div class="modal-backdrop open no-print" id="crashModalBackdrop">
          <div class="settings-modal crash-report-modal" role="dialog" aria-modal="true" aria-label="${ui('Report a Glitch or Crash', 'ग्लिच या क्रैश रिपोर्ट करें')}">
            <div class="modal-head">
              <div class="modal-title">🐞 ${ui('Report Glitch / Submit Crash Log', 'ग्लिच रिपोर्ट / क्रैश लॉग भेजें')}</div>
              <button type="button" class="modal-close" id="btnCloseCrashModal">✕</button>
            </div>
            <div style="font-size:12px;color:var(--muted);line-height:1.45;margin-bottom:10px;">
              ${ui(
                'Send the captured crash diagnostics, active screen, and your short note directly to the AbhyasOS Admin Dashboard so we can fix it quickly.',
                'पकड़ी गई क्रैश जानकारी, वर्तमान स्क्रीन और अपना संक्षिप्त विवरण सीधे AbhyasOS एडमिन डैशबोर्ड पर भेजें ताकि हम तुरंत ठीक कर सकें।',
              )}
            </div>

            <div class="crash-diag-preview">
              <div><strong>${ui('Screen:', 'स्क्रीन:')}</strong> ${esc(draft.screen)} · <strong>${ui('Version:', 'वर्ज़न:')}</strong> ${esc(draft.appVersion)}</div>
              <div style="margin-top:3px;word-break:break-word;"><strong>${ui('Details:', 'विवरण:')}</strong> ${esc(draft.message.slice(0, 220))}</div>
            </div>

            <label class="crash-note-label" for="txtCrashUserNote">${ui('What happened? (optional 1-line note)', 'क्या समस्या आई? (वैकल्पिक 1-लाइन नोट)')}</label>
            <textarea id="txtCrashUserNote" class="fb-textarea" rows="3" maxlength="600" placeholder="${esc(ui('e.g., Table looked blank in Print Preview on dark theme...', 'जैसे: डार्क थीम में प्रिंट प्रीव्यू की टेबल साफ़ नहीं दिख रही थी...'))}">${esc(state.crashUserNote)}</textarea>

            ${
              !isSignedIn
                ? `<div style="font-size:11.4px;color:var(--muted);margin-top:6px;">ℹ️ ${ui('Tip: Sign in with Google in Settings so reports upload directly to the Admin Console.', 'सुझाव: सीधे एडमिन कंसोल पर सिंक करने हेतु सेटिंग्स में Google से साइन इन करें।')}</div>`
                : ''
            }
            ${state.crashSubmitFeedback ? `<div class="crash-feedback-box">${esc(state.crashSubmitFeedback)}</div>` : ''}

            <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;">
              <button type="button" class="btn btn-sm" id="btnCloseCrashModalSecondary">${ui('Cancel', 'रद्द करें')}</button>
              <button type="button" class="btn btn-primary btn-sm" id="btnSubmitCrashReport" ${state.crashSubmitting ? 'disabled' : ''}>
                ${state.crashSubmitting ? `⏳ ${ui('Submitting...', 'भेजा जा रहा है...')}` : `📤 ${ui('Submit Crash Log to Admin', 'एडमिन को रिपोर्ट भेजें')}`}
              </button>
            </div>
          </div>
        </div>
      `;
      })()
    : '';

  return bannerHtml + modalHtml;
}
