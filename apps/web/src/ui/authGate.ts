// Signed-out auth gate + guardian consent prompt + cookie banner extracted
// from src/main.ts (main.ts module split 3.4, docs/MAIN-TS-MODULE-SPLIT-PLAN.md).
// Eager (first paint for signed-out users), not lazy. Function bodies are
// moved verbatim; shell dependencies arrive through AuthGateDeps, and the
// gate window flags (card open, guest picker, suppressed popstate) stay
// module-owned behind accessors used by main.ts's popstate/nav code.
import type { ActiveTab, SubjectSummary } from '@shared/types/appTypes';
import {
  getThemePresetMeta,
  normalizeThemeMode,
  resolveEffectiveThemeId,
} from '@shared/utils/themeRegistry';
import { esc } from '@shared/utils/mathSanitizer';
import { normalizeClassLevel } from '@shared/utils/subjectScopeShared';
import {
  normalizeProfileStream,
  resolveSubjectsForStream,
} from '@shared/utils/profileBuilderShared';
import { hasLocalGuardianConsent, masterAuth } from '../services/masterFirebase';
import { applyDocumentTheme } from '../services/themeApply';
import {
  applyEyeShield,
  isEyeShieldOn,
  saveSettings,
} from '../services/storage/settingsStore';
import { renderAbhyasOsLogoHtml } from './abhyasBrand';
import { renderCookieConsentBannerHtml as renderCookieConsentBannerHtmlUi } from './cookieConsentBanner';
import type { AppState } from '../main';

export type AuthGateState = Pick<
  AppState,
  | 'activeSubjectId'
  | 'boardSubId'
  | 'builderSubjectId'
  | 'fb'
  | 'guestPreview'
  | 'pyqSubjectId'
  | 'qrSubjectId'
  | 'settings'
  | 'tab'
  | 'testHubSubjectId'
>;

export interface AuthGateDeps {
  state: AuthGateState;
  renderApp: () => void;
  ui: (en: string, hi: string) => string;
  getVisibleSubjects: () => SubjectSummary[];
  isSubjectEnabled: (subjectId: string) => boolean;
  ensureSubjectsIndexLoaded: () => Promise<void>;
  handleGoogleMasterSignIn: () => Promise<void>;
  renderGetAndroidAppCardHtml: () => string;
}

export function isAuthGateRequired(state: AuthGateState): boolean {
  return state.fb.authReady && !state.fb.profile && !state.fb.authProfileFetchFailed && !state.guestPreview;
}

export function renderAuthProfileRetryHtml(deps: AuthGateDeps): string {
  const { state, ui } = deps;
  return `
    <div class="auth-gate no-print">
      <div class="auth-gate-card" style="margin:auto;">
        <div class="auth-gate-card-head">
          ${renderAbhyasOsLogoHtml({ size: 40, showWordmark: true, showTagline: false })}
          <h2 class="auth-gate-card-title">${ui('Session Active — Syncing Profile', 'सत्र सक्रिय है — प्रोफ़ाइल सिंक हो रही है')}</h2>
          <p class="auth-gate-sub">${ui('You are signed in, but Firestore took too long to load your profile. Tap Retry without signing out.', 'आप साइन इन हैं, लेकिन Firestore से प्रोफ़ाइल लोड नहीं हो सकी। बिना साइन-आउट किए पुनः प्रयास करें।')}</p>
        </div>
        ${state.fb.authError ? `<div class="fb-inline-err">${esc(state.fb.authError)}</div>` : ''}
        <button type="button" class="btn btn-primary" id="btnRetryAuthProfile" style="width:100%;min-height:44px;font-weight:800;">🔄 ${ui('Retry Loading Profile', 'प्रोफ़ाइल पुनः लोड करें')}</button>
        <button type="button" class="auth-gate-guest-btn" id="btnRetryAuthGuest">📖 ${ui('Browse Offline Notes Meanwhile', 'तब तक ऑफ़लाइन नोट्स देखें')}</button>
        <button type="button" class="auth-gate-link" id="btnRetryAuthSignOut">${ui('Sign Out & Switch Account', 'साइन आउट करें')}</button>
      </div>
    </div>
  `;
}

// Sign-in card stays collapsed on the gate until the top-bar Sign In button is pressed.
let gateAuthCardOpen = false;
// Sign In / Create Account tab inside the card (persists across re-renders).
let gateAuthMode: 'signin' | 'signup' = 'signin';
// Guest preview: the hero buttons ask class & board instead of silently
// opening the last-saved (or default Class 12) syllabus.
let guestPickerOpen = false;
let guestPickerBoard: 'BSEB' | 'CBSE' = 'BSEB';
let guestPickerTargetTab: ActiveTab = 'notes';
// One browser-history entry per guest tab / gate window, so Back navigates
// inside the app instead of leaving the site.
let suppressNextPopstate = false;
export function pushGuestTabHistory(tab: ActiveTab): void {
  try {
    window.history.pushState({ abhyasGuestTab: tab }, '');
  } catch {
    // history unavailable
  }
}
// Entering the preview keeps the Home tab one step under the requested tab,
// so Back walks: previewed tab → Home → gate.
function enterGuestHistory(tab: ActiveTab): void {
  try {
    const cur = window.history.state as { abhyasGateWindow?: string; abhyasGuestTab?: string } | null;
    if (cur?.abhyasGateWindow) {
      // The open gate window becomes the Home entry.
      window.history.replaceState({ abhyasGuestTab: 'dashboard' }, '');
      if (tab !== 'dashboard') window.history.pushState({ abhyasGuestTab: tab }, '');
      return;
    }
    window.history.pushState({ abhyasGuestTab: 'dashboard' }, '');
    if (tab !== 'dashboard') window.history.pushState({ abhyasGuestTab: tab }, '');
  } catch {
    // history unavailable
  }
}

export function renderAuthGateHtml(deps: AuthGateDeps): string {
  const { renderGetAndroidAppCardHtml, state, ui } = deps;
  const effectiveGateTheme = resolveEffectiveThemeId(state.settings.themeMode);
  const gateIsLight = getThemePresetMeta(effectiveGateTheme).isLight;
  const whatsappEnabled = state.fb.authSettings?.whatsappOtpEnabled === true;
  const consented = state.fb.guardianConsentChecked === true;
  const pendingCls = consented ? '' : ' auth-gate-btn-pending';
  const langBtnLabel = state.settings.studyMedium === 'en' ? 'हिंदी' : 'English';
  const ico = (d: string, size = 18) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const iconBook = ico('<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>', 20);
  const iconTimer = ico('<line x1="10" y1="2" x2="14" y2="2"/><line x1="12" y1="14" x2="15" y2="11"/><circle cx="12" cy="14" r="8"/>', 20);
  const iconSpark = ico('<path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z"/>', 20);
  const iconPrinter = ico('<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>', 20);
  const iconWifiOff = ico('<path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M1.42 9a16 16 0 0 1 21.16 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" y1="20" x2="12.01" y2="20"/>', 18);
  const iconShield = ico('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>', 18);
  const iconCloud = ico('<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>', 18);
  const iconGlobe = ico('<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>', 14);
  const iconArrowRight = ico('<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>', 15);
  const iconGoogle = `<svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.49 12.27c0-.8-.07-1.57-.2-2.31H12v4.37h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.68Z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.29v3.1A12 12 0 0 0 12 24Z"/><path fill="#FBBC05" d="M5.28 14.29a7.2 7.2 0 0 1 0-4.58v-3.1H1.29a12 12 0 0 0 0 10.78l3.99-3.1Z"/><path fill="#EA4335" d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44A11.96 11.96 0 0 0 12 0 12 12 0 0 0 1.29 6.61l3.99 3.1C6.23 6.87 8.88 4.76 12 4.76Z"/></svg>`;
  return `
    <div class="auth-gate no-print${gateAuthCardOpen ? ' auth-card-open' : ''}">
      <header class="auth-gate-topbar">
        <div class="auth-gate-topbar-inner">
          <a href="#" class="auth-gate-brand" aria-label="AbhyasOS Home">
            ${renderAbhyasOsLogoHtml({ size: 32, showWordmark: true, showTagline: false })}
          </a>
          <nav class="auth-gate-topbar-links" aria-label="${ui('Front page navigation', 'मुख्य पृष्ठ नेविगेशन')}">
            <a class="auth-gate-nav-link" href="#courses">${ui('Courses', 'कोर्स')}</a>
            <a class="auth-gate-nav-link" href="#features">${ui('How It Works', 'कैसे काम करता है')}</a>
            <a class="auth-gate-nav-link" href="./about-us.html">${ui('About', 'हमारे बारे में')}</a>
            <a class="auth-gate-nav-link" href="./contact.html">${ui('Contact', 'संपर्क')}</a>
          </nav>
          <div class="auth-gate-topbar-actions">
            <button type="button" class="auth-gate-lang-btn" id="btnGateLangToggle" aria-label="${ui('Switch language', 'भाषा बदलें')}">${iconGlobe}<span>${langBtnLabel}</span></button>
            <a href="#authCard" class="auth-gate-signin-pill" id="btnGateSignInPill">${ui('Sign In', 'साइन इन')}</a>
          </div>
        </div>
        <div class="auth-gate-palette-row">
          <span class="auth-gate-palette-label">${ui('Theme', 'थीम')}</span>
          <button type="button" class="auth-gate-theme-toggle" id="btnGateThemeToggle" role="switch" aria-checked="${gateIsLight}" aria-label="${ui('Dark or light theme', 'डार्क या लाइट थीम')}">
            <span class="auth-gate-theme-track" aria-hidden="true"><span class="auth-gate-theme-thumb">${gateIsLight ? '☀️' : '🌙'}</span></span>
            <span>${gateIsLight ? ui('Light', 'लाइट') : ui('Dark', 'डार्क')}</span>
          </button>
          <button type="button" class="auth-gate-eye-shield-btn${isEyeShieldOn() ? ' active' : ''}" id="btnGateEyeShield" aria-pressed="${isEyeShieldOn()}">${iconShield}<span>${ui('Eye Shield', 'आँख सुरक्षा')}</span></button>
        </div>
      </header>

      <main class="auth-gate-container">
        <section class="auth-gate-shell" aria-label="${ui('Hero and Sign In', 'मुख्य भाग और साइन इन')}">
          <div class="auth-gate-hero-intro">
            <span class="auth-gate-badge">
              <span class="auth-gate-badge-dot" aria-hidden="true"></span>
              ${ui('Class 6–12 &amp; Entrances · Offline-First', 'कक्षा 6–12 व प्रवेश परीक्षा · ऑफ़लाइन-प्रथम')}
            </span>
            <h1 class="auth-gate-headline">${ui('Board &amp; Entrance Prep — <span class="auth-gate-hl-accent">Smarter, Faster, Distraction-Free.</span>', 'बोर्ड और प्रवेश परीक्षा की तैयारी — <span class="auth-gate-hl-accent">तेज़, साफ़ और बिना भटकाव के।</span>')}</h1>
            <p class="auth-gate-lead">${ui('Structured NCERT & Bihar Board chapter notes, timed CBT mock exams, AI/OCR doubt solver, and print-ready A4 PDF sheets in Hindi, English & Urdu.', 'NCERT और बिहार बोर्ड के अध्यायवार नोट्स, टाइम्ड CBT मॉक टेस्ट, AI/OCR डाउट सॉल्वर और प्रिंट-रेडी A4 PDF शीट्स हिंदी, अंग्रेजी व उर्दू में।')}</p>

            <div class="auth-gate-subj-chips" aria-label="${ui('Subjects', 'विषय')}">
              <span class="auth-gate-subj-chip">⚛️ ${ui('Physics', 'भौतिकी')}</span>
              <span class="auth-gate-subj-chip">⚗️ ${ui('Chemistry', 'रसायन विज्ञान')}</span>
              <span class="auth-gate-subj-chip">📐 ${ui('Maths', 'गणित')}</span>
              <span class="auth-gate-subj-chip">🧬 ${ui('Biology', 'जीव विज्ञान')}</span>
              <span class="auth-gate-subj-chip">📘 English</span>
              <span class="auth-gate-subj-chip">📙 हिंदी</span>
              <span class="auth-gate-subj-chip">📗 اردو</span>
            </div>

            <div class="auth-gate-preview-row">
              <button type="button" class="auth-gate-preview-btn" id="btnGateTryMock">
                <span>${ui('Try Free Mock Test', 'फ्री मॉक टेस्ट आज़माएँ')}</span>
                ${iconArrowRight}
              </button>
              <button type="button" class="auth-gate-preview-btn is-secondary" id="btnGatePreviewNotes">${ui('Preview Sample Notes', 'सैंपल नोट्स देखें')}</button>
            </div>

            <div class="auth-gate-stats" aria-label="${ui('Platform highlights', 'प्लेटफ़ॉर्म मुख्य आंकड़े')}">
              <div class="auth-gate-stat">
                <strong>${ui('Class 6–12', 'कक्षा 6–12')}</strong>
                <span>${ui('BSEB &amp; CBSE', 'BSEB व CBSE')}</span>
              </div>
              <div class="auth-gate-stat">
                <strong>1,100+</strong>
                <span>${ui('Notes &amp; Banks', 'नोट्स व बैंक')}</span>
              </div>
              <div class="auth-gate-stat">
                <strong>EN · HI · UR</strong>
                <span>${ui('3 Study Media', '3 अध्ययन माध्यम')}</span>
              </div>
              <div class="auth-gate-stat">
                <strong>100% ${ui('Free', 'निःशुल्क')}</strong>
                <span>${ui('Zero Ads', 'बिना विज्ञापन')}</span>
              </div>
            </div>
          </div>

          <button type="button" class="auth-gate-card-backdrop" id="btnGateAuthBackdrop" tabindex="-1" aria-hidden="true"></button>
          <div class="auth-gate-card" id="authCard" role="dialog" aria-modal="true" aria-labelledby="gateCardTitle">
            <button type="button" class="auth-gate-card-close" id="btnGateAuthClose" aria-label="${ui('Close sign in', 'साइन इन बंद करें')}">✕</button>

            <div class="auth-gate-card-head">
              <span class="auth-gate-card-emblem" aria-hidden="true">${renderAbhyasOsLogoHtml({ size: 40, showWordmark: false })}</span>
              <span class="auth-gate-card-eyebrow">${ui('Welcome to AbhyasOS', 'AbhyasOS में आपका स्वागत है')}</span>
              <h2 class="auth-gate-card-title" id="gateCardTitle">${gateAuthMode === 'signup' ? ui('Create your account', 'अपना खाता बनाएँ') : ui('Sign in to continue', 'जारी रखने के लिए साइन इन करें')}</h2>
              <p class="auth-gate-sub" id="gateCardSub">${gateAuthMode === 'signup' ? ui('Free forever · notes, mocks, streak &amp; cloud vault.', 'हमेशा मुफ़्त · नोट्स, मॉक, स्ट्रीक व क्लाउड वॉल्ट।') : ui('Pick up your streak, rank list &amp; cloud vault.', 'अपनी स्टडी स्ट्रीक, रैंक सूची और क्लाउड वॉल्ट से जुड़ें।')}</p>
            </div>

            <div class="auth-gate-auth-tabs" role="tablist" aria-label="${ui('Sign in or create account', 'साइन इन या खाता बनाएँ')}">
              <button type="button" role="tab" id="btnGateTabSignIn" aria-selected="${gateAuthMode !== 'signup'}">${ui('Sign In', 'साइन इन')}</button>
              <button type="button" role="tab" id="btnGateSignUp" aria-selected="${gateAuthMode === 'signup'}">${ui('Create Account', 'खाता बनाएँ')}</button>
            </div>

            <div class="auth-gate-field-group">
              <div class="auth-gate-field">
                <label class="auth-gate-field-label" for="inpGateEmail">${ui('Email address', 'ईमेल पता')}</label>
                <span class="auth-gate-input-wrap">
                  <span class="auth-gate-input-ico" aria-hidden="true">${ico('<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>', 16)}</span>
                  <input type="email" id="inpGateEmail" class="auth-gate-input" inputmode="email" placeholder="you@example.com" autocomplete="email" aria-label="${ui('Email address', 'ईमेल पता')}" />
                </span>
              </div>
              <div class="auth-gate-field">
                <span class="auth-gate-field-row">
                  <label class="auth-gate-field-label" for="inpGatePassword">${ui('Password', 'पासवर्ड')}</label>
                  <button type="button" class="auth-gate-link auth-gate-link-inline" id="btnGateForgot">${ui('Forgot password?', 'पासवर्ड भूल गए?')}</button>
                </span>
                <span class="auth-gate-input-wrap">
                  <span class="auth-gate-input-ico" aria-hidden="true">${ico('<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>', 16)}</span>
                  <input type="password" id="inpGatePassword" class="auth-gate-input" placeholder="${ui('At least 6 characters', 'कम से कम 6 अक्षर')}" autocomplete="current-password" aria-label="${ui('Password', 'पासवर्ड')}" />
                  <button type="button" class="auth-gate-pw-eye" id="btnGatePwEye" aria-label="${ui('Show password', 'पासवर्ड दिखाएँ')}">${ui('Show', 'दिखाएँ')}</button>
                </span>
              </div>
            </div>

            <button type="button" class="auth-gate-primary-btn${pendingCls}" id="btnGateSignIn">
              <span id="gatePrimaryLabel">${gateAuthMode === 'signup' ? ui('Create Account', 'खाता बनाएँ') : ui('Sign In', 'साइन इन करें')}</span>
              ${iconArrowRight}
            </button>

            <div id="gateAuthStatus" class="auth-gate-status${state.fb.authError ? ' is-error' : ''}" role="status">${esc(state.fb.authError || '')}</div>

            <div class="auth-gate-divider"><span>${ui('or continue with', 'या जारी रखें')}</span></div>

            <button type="button" class="auth-gate-google-btn${pendingCls}" id="btnAuthGateGoogle">
              ${iconGoogle}
              <span>${ui('Continue with Google', 'Google से जारी रखें')}</span>
            </button>

            ${
              whatsappEnabled
                ? `<div class="auth-gate-wa">
                     <div class="auth-gate-wa-title">💬 ${ui('WhatsApp OTP', 'WhatsApp OTP')}</div>
                     <div class="auth-gate-wa-row">
                       <span class="auth-gate-input auth-gate-wa-cc">+91</span>
                       <input type="tel" id="inpGatePhone" class="auth-gate-input" inputmode="tel" placeholder="${ui('10-digit mobile', '10-अंकों का मोबाइल')}" style="flex:1;" />
                       <button type="button" class="btn btn-sm${pendingCls}" id="btnGateSendWa">${ui('Send OTP', 'OTP भेजें')}</button>
                     </div>
                     <div class="auth-gate-wa-row" style="margin-top:8px;">
                       <input type="text" id="inpGateWaCode" class="auth-gate-input" inputmode="numeric" maxlength="10" placeholder="######" style="width:130px;" />
                       <button type="button" class="btn btn-sm${pendingCls}" id="btnGateVerifyWa">${ui('Verify WhatsApp', 'WhatsApp सत्यापित करें')}</button>
                     </div>
                   </div>`
                : ''
            }

            <label class="auth-guardian-consent">
              <input type="checkbox" id="chkGateGuardianConsent" ${consented ? 'checked' : ''} />
              <span>${ui('I am 18+ or have parent/guardian permission for cloud sync', 'मेरी उम्र 18+ है या मेरे पास क्लाउड सिंक के लिए अभिभावक की अनुमति है')}</span>
            </label>

            <div class="auth-gate-card-foot">
              <button type="button" class="auth-gate-guest-btn" id="btnGateGuestBrowse">${ui('Continue as guest', 'गेस्ट के रूप में जारी रखें')} →</button>
              <p class="auth-gate-legal-note">
                ${ui(
                  'By continuing, you agree to our <a href="./privacy-policy.html" target="_blank" rel="noopener noreferrer">Privacy Policy</a> &amp; <a href="./terms.html" target="_blank" rel="noopener noreferrer">Terms</a>.',
                  'जारी रखकर आप हमारी <a href="./privacy-policy.html" target="_blank" rel="noopener noreferrer">गोपनीयता नीति</a> और <a href="./terms.html" target="_blank" rel="noopener noreferrer">शर्तों</a> से सहमत होते हैं।',
                )}
              </p>
            </div>
          </div>

          ${
            guestPickerOpen
              ? `
          <button type="button" class="auth-gate-card-backdrop" id="btnGuestPickerBackdrop" tabindex="-1" aria-hidden="true"></button>
          <div class="auth-gate-card auth-gate-guest-card" id="guestPickerCard" role="dialog" aria-modal="true" aria-labelledby="guestPickerTitle">
            <button type="button" class="auth-gate-card-close" id="btnGuestPickerClose" aria-label="${ui('Close', 'बंद करें')}">✕</button>
            <div class="auth-gate-card-head">
              <span class="auth-gate-card-emblem" aria-hidden="true">${renderAbhyasOsLogoHtml({ size: 40, showWordmark: false })}</span>
              <span class="auth-gate-card-eyebrow">${ui('Guest preview', 'गेस्ट प्रीव्यू')}</span>
              <h2 class="auth-gate-card-title" id="guestPickerTitle">${ui('Which class are you in?', 'आप किस कक्षा में हैं?')}</h2>
              <p class="auth-gate-sub">${ui('Sample notes &amp; mock tests open for your class and board.', 'आपकी कक्षा व बोर्ड के सैंपल नोट्स और मॉक टेस्ट खुलेंगे।')}</p>
            </div>
            <div class="auth-gate-guest-board" role="group" aria-label="${ui('Board', 'बोर्ड')}">
              <button type="button" data-guest-board="BSEB" class="${guestPickerBoard === 'BSEB' ? 'active' : ''}" aria-pressed="${guestPickerBoard === 'BSEB'}">BSEB</button>
              <button type="button" data-guest-board="CBSE" class="${guestPickerBoard === 'CBSE' ? 'active' : ''}" aria-pressed="${guestPickerBoard === 'CBSE'}">CBSE</button>
            </div>
            <div class="auth-gate-guest-class-grid">
              ${[6, 7, 8, 9, 10, 11, 12].map((c) => `<button type="button" data-guest-class="${c}" class="${String(c) === state.settings.classLevel ? 'active' : ''}">${ui('Class', 'कक्षा')} ${c}</button>`).join('')}
            </div>
          </div>`
              : ''
          }
        </section>

        <section class="auth-gate-section-band" aria-label="${ui('Core Features', 'मुख्य विशेषताएं')}">
          <div class="auth-gate-features">
            <article class="auth-gate-feature">
              <div class="auth-gate-feat-icon">${iconBook}</div>
              <h3 class="auth-gate-feature-title">${ui('Smart Notes &amp; PYQs', 'स्मार्ट नोट्स व PYQs')}</h3>
              <p class="auth-gate-feature-desc">${ui('Bilingual chapter summaries, diagrams, formulas, and topic recall gates.', 'द्विभाषी अध्याय सारांश, आरेख, सूत्र और रिकॉल प्रश्न।')}</p>
            </article>
            <article class="auth-gate-feature">
              <div class="auth-gate-feat-icon">${iconTimer}</div>
              <h3 class="auth-gate-feature-title">${ui('CBT Mock Tests', 'CBT मॉक टेस्ट')}</h3>
              <p class="auth-gate-feature-desc">${ui('Timed model papers, live leaderboards, and weak-chapter analytics.', 'टाइम्ड मॉडल पेपर, लाइव लीडरबोर्ड और कमजोर अध्याय विश्लेषण।')}</p>
            </article>
            <article class="auth-gate-feature">
              <div class="auth-gate-feat-icon">${iconSpark}</div>
              <h3 class="auth-gate-feature-title">${ui('AI &amp; OCR Doubt Tutor', 'AI व OCR डाउट ट्यूटर')}</h3>
              <p class="auth-gate-feature-desc">${ui('Snap a question or highlight text for step-by-step explanations.', 'सवाल स्कैन करें या टेक्स्ट चुनें और चरण-दर-चरण हल पाएं।')}</p>
            </article>
            <article class="auth-gate-feature">
              <div class="auth-gate-feat-icon">${iconPrinter}</div>
              <h3 class="auth-gate-feature-title">${ui('Print Studio &amp; Vault', 'प्रिंट स्टूडियो व वॉल्ट')}</h3>
              <p class="auth-gate-feature-desc">${ui('Export crisp A4 revision sheets and sync your streak across devices.', 'साफ़ A4 रिवीजन शीट प्रिंट करें और सभी डिवाइस पर स्ट्रीक सिंक रखें।')}</p>
            </article>
          </div>

          <div class="auth-gate-app-wrap">
            ${renderGetAndroidAppCardHtml()}
          </div>
        </section>

        <section class="auth-gate-section-band" id="courses" aria-label="${ui('Explore Courses & Exam Tracks', 'कोर्स और परीक्षा ट्रैक')}">
          <div class="auth-gate-bottom-head">
            <div>
              <span class="auth-gate-eyebrow">${ui('SYLLABUS TRACKS', 'पाठ्यक्रम ट्रैक')}</span>
              <h2 class="auth-gate-bottom-title">${ui('Explore Courses &amp; Exam Prep', 'कोर्स और परीक्षा की तैयारी')}</h2>
            </div>
            <span class="auth-gate-meta-chip">${ui('100% Free · Bilingual · Offline-First', '100% निःशुल्क · द्विभाषी · ऑफ़लाइन-प्रथम')}</span>
          </div>
          <div class="auth-gate-course-grid">
            <article class="auth-gate-course-card">
              <span class="auth-gate-course-tag">${ui('Class 6–12', 'कक्षा 6–12')}</span>
              <strong>${ui('School Boards', 'स्कूल बोर्ड')}</strong>
              <p>${ui('BSEB &amp; CBSE · Science, Maths, SST, English, Hindi &amp; Urdu chapter notes + model papers.', 'BSEB व CBSE · विज्ञान, गणित, सामाजिक विज्ञान, हिंदी, अंग्रेजी व उर्दू नोट्स और मॉडल पेपर।')}</p>
            </article>
            <article class="auth-gate-course-card">
              <span class="auth-gate-course-tag">${ui('Medical &amp; Engineering', 'मेडिकल व इंजीनियरिंग')}</span>
              <strong>${ui('NEET / JEE', 'NEET / JEE')}</strong>
              <p>${ui('High-yield Physics, Chemistry, Biology &amp; Maths formula sheets, NCERT lines &amp; PYQ drills.', 'भौतिकी, रसायन, जीव विज्ञान व गणित के सूत्र, NCERT पंक्तियाँ और PYQ अभ्यास।')}</p>
            </article>
            <article class="auth-gate-course-card">
              <span class="auth-gate-course-tag">${ui('UG Entrances', 'स्नातक प्रवेश')}</span>
              <strong>${ui('CUET / IAT', 'CUET / IAT')}</strong>
              <p>${ui('Domain-subject concept boosters, timed mock tests, and instant accuracy analytics.', 'डोमेन विषय कॉन्सेप्ट बूस्टर, टाइम्ड मॉक टेस्ट और सटीकता विश्लेषण।')}</p>
            </article>
            <article class="auth-gate-course-card">
              <span class="auth-gate-course-tag">${ui('Scholarships', 'छात्रवृत्ति')}</span>
              <strong>${ui('Foundation', 'फाउंडेशन')}</strong>
              <p>${ui('Navodaya (JNVST), Sainik School (AISSEE), NMMS, RMS CET &amp; Junior Olympiads.', 'नवोदय (JNVST), सैनिक स्कूल (AISSEE), NMMS, RMS CET और जूनियर ओलंपियाड।')}</p>
            </article>
          </div>
        </section>

        <section class="auth-gate-section-band" id="features" aria-label="${ui('How AbhyasOS Works', 'AbhyasOS कैसे काम करता है')}">
          <div class="auth-gate-bottom-head">
            <div>
              <span class="auth-gate-eyebrow">${ui('WORKFLOW', 'कार्यप्रणाली')}</span>
              <h2 class="auth-gate-bottom-title">${ui('How AbhyasOS Works', 'AbhyasOS कैसे काम करता है')}</h2>
            </div>
            <span class="auth-gate-meta-chip">${ui('3 Simple Steps to Exam Readiness', 'परीक्षा तैयारी के 3 आसान चरण')}</span>
          </div>
          <div class="auth-gate-steps">
            <div class="auth-gate-step">
              <div class="auth-gate-step-top">
                <span class="auth-gate-step-num">01</span>
                <span class="auth-gate-step-line" aria-hidden="true"></span>
              </div>
              <strong>${ui('Pick Your Class &amp; Board', 'अपनी कक्षा और बोर्ड चुनें')}</strong>
              <p>${ui('Choose Class 6–12 (BSEB/CBSE) or your entrance target for an instant tailored syllabus.', 'तुरंत व्यक्तिगत पाठ्यक्रम के लिए कक्षा 6–12 (BSEB/CBSE) या प्रवेश परीक्षा चुनें।')}</p>
            </div>
            <div class="auth-gate-step">
              <div class="auth-gate-step-top">
                <span class="auth-gate-step-num">02</span>
                <span class="auth-gate-step-line" aria-hidden="true"></span>
              </div>
              <strong>${ui('Study &amp; Revise Offline', 'ऑफ़लाइन पढ़ें और दोहराएं')}</strong>
              <p>${ui('Read structured notes, diagrams, flashcards, and export crisp A4 PDFs anytime.', 'संरचित नोट्स, आरेख, फ़्लैशकार्ड पढ़ें और कभी भी A4 PDF एक्सपोर्ट करें।')}</p>
            </div>
            <div class="auth-gate-step">
              <div class="auth-gate-step-top">
                <span class="auth-gate-step-num">03</span>
              </div>
              <strong>${ui('Test, Track &amp; Rank', 'टेस्ट दें, ट्रैक करें व रैंक पाएं')}</strong>
              <p>${ui('Practice timed CBT papers, clear doubts with AI/OCR, and sync your streak to the cloud.', 'टाइम्ड CBT पेपर हल करें, AI/OCR से डाउट पूछें और क्लाउड पर स्ट्रीक सिंक रखें।')}</p>
            </div>
          </div>

          <div class="auth-gate-trust-grid">
            <div class="auth-gate-trust-item">
              <div class="auth-gate-trust-icon">${iconWifiOff}</div>
              <div>
                <strong>${ui('Works Offline', 'ऑफ़लाइन भी तेज़ चले')}</strong>
                <p>${ui('Read chapters, practice MCQs, and revise formulas even on slow or patchy connections.', 'धीमे नेटवर्क या बिना इंटरनेट के भी अध्याय पढ़ें, प्रश्न अभ्यास करें और सूत्र दोहराएं।')}</p>
              </div>
            </div>
            <div class="auth-gate-trust-item">
              <div class="auth-gate-trust-icon">${iconShield}</div>
              <div>
                <strong>${ui('Zero Ads', 'बिना विज्ञापन · सुरक्षित')}</strong>
                <p>${ui('No ad trackers, no data selling, and parent/guardian consent for cloud sync.', 'कोई विज्ञापन ट्रैकर नहीं, डेटा बिक्री नहीं, और क्लाउड सिंक के लिए अभिभावक सहमति।')}</p>
              </div>
            </div>
            <div class="auth-gate-trust-item">
              <div class="auth-gate-trust-icon">${iconCloud}</div>
              <div>
                <strong>${ui('Cloud Vault Sync', 'क्लाउड वॉल्ट सिंक')}</strong>
                <p>${ui('Sync your streak, bookmarks, and mock test rank securely across web and Android.', 'वेब और Android पर अपनी स्ट्रीक, बुकमार्क और मॉक टेस्ट रैंक सुरक्षित सिंक करें।')}</p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer class="auth-gate-footer">
        <div class="auth-gate-footer-inner">
          <div class="auth-gate-footer-grid">
            <div class="auth-gate-footer-col">
              ${renderAbhyasOsLogoHtml({ size: 28, showWordmark: true, showTagline: false })}
              <p class="auth-gate-footer-desc">
                ${ui('Science &amp; Entrance Operating System for focused Class 6–12, BSEB/CBSE, NEET, JEE, and Foundation preparation.', 'कक्षा 6–12, BSEB/CBSE, NEET, JEE और फाउंडेशन की केंद्रित तैयारी के लिए निर्मित।')}
              </p>
              <span class="auth-gate-footer-loc">AbhyasOS Education · Bihar, India</span>
            </div>
            <div class="auth-gate-footer-col">
              <h3>${ui('Platform', 'प्लेटफ़ॉर्म')}</h3>
              <a href="#authCard">${ui('Sign In / Create Account', 'साइन इन / नया खाता')}</a>
              <a href="#btnWebDownloadApk">${ui('Download Android App', 'Android ऐप डाउनलोड')}</a>
              <a href="./about-us.html">${ui('Courses &amp; About Us', 'कोर्स व हमारे बारे में')}</a>
            </div>
            <div class="auth-gate-footer-col">
              <h3>${ui('Legal', 'कानूनी')}</h3>
              <a href="./privacy-policy.html">${ui('Privacy Policy', 'गोपनीयता नीति')}</a>
              <a href="./terms.html">${ui('Terms &amp; Refund Policy', 'शर्तें व रिफंड नीति')}</a>
            </div>
            <div class="auth-gate-footer-col">
              <h3>${ui('Support', 'सहायता')}</h3>
              <a href="./contact.html">${ui('Contact &amp; Help Center', 'संपर्क व सहायता केंद्र')}</a>
              <a href="mailto:admin.abhyasos@gmail.com">admin.abhyasos@gmail.com</a>
              <a href="./contact.html#data-deletion">${ui('Data Deletion Request', 'डेटा हटाने का अनुरोध')}</a>
            </div>
          </div>
          <div class="auth-gate-footer-bar">
            <span>&copy; 2026 AbhyasOS Education · ${ui('All rights reserved.', 'सर्वाधिकार सुरक्षित।')}</span>
            <span>${ui('Independent study platform · Not affiliated with BSEB/CBSE/NTA.', 'स्वतंत्र अध्ययन प्लेटफ़ॉर्म · BSEB/CBSE/NTA से संबद्ध नहीं।')}</span>
          </div>
        </div>
      </footer>
    </div>
  `;
}

export function renderCookieConsentBannerHtml(ui: (en: string, hi: string) => string): string {
  return renderCookieConsentBannerHtmlUi(ui);
}

export function renderGuardianConsentPromptModalHtml(deps: AuthGateDeps): string {
  const { state, ui } = deps;
  const p = state.fb.profile;
  if (!p || !p.uid || p.guardianConsentAt || hasLocalGuardianConsent(p.uid)) return '';
  if (typeof window !== 'undefined' && (window as unknown as { AndroidBridge?: unknown }).AndroidBridge) return '';
  if (p.uid === 'e2e-student' || p.uid.startsWith('e2e-')) return '';
  const checked = state.fb.guardianConsentChecked === true;
  return `
    <div class="modal-backdrop open no-print" id="guardianConsentBackdrop" style="z-index:1750;">
      <div class="modal-card" role="dialog" aria-modal="true" aria-label="${esc(ui('Age & Parental Consent', 'आयु व अभिभावक अनुमति'))}" style="max-width:440px;">
        <div class="modal-head">
          <h3>🛡️ ${ui('One-Time Cloud Sync Consent', 'एक-बार क्लाउड सिंक सहमति')}</h3>
        </div>
        <div class="modal-body" style="padding:14px 16px;">
          <p style="font-size:13px;line-height:1.5;margin:0 0 12px;">
            ${ui(
              'To continue using AbhyasOS cloud sync, please confirm that you are 18+ or have parent/guardian permission.',
              'AbhyasOS क्लाउड सिंक जारी रखने के लिए कृपया पुष्टि करें कि आप 18+ हैं या आपके पास माता-पिता/अभिभावक की अनुमति है।',
            )}
          </p>
          <label style="display:flex;align-items:flex-start;gap:8px;font-size:12.5px;line-height:1.45;padding:10px;border-radius:10px;border:1px solid var(--border);cursor:pointer;">
            <input type="checkbox" id="chkExistingGuardianConsent" ${checked ? 'checked' : ''} style="margin-top:2px;flex-shrink:0;" />
            <span>${ui('I am 18 or older, or I have parent/guardian permission to use cloud sync', 'मेरी उम्र 18 वर्ष या अधिक है, या मुझे क्लाउड सिंक उपयोग करने के लिए माता-पिता/अभिभावक की अनुमति है')}</span>
          </label>
          ${state.fb.guardianPromptError ? `<div class="fb-inline-err" style="margin-top:8px;">${esc(state.fb.guardianPromptError)}</div>` : ''}
          <button type="button" class="btn btn-primary" id="btnConfirmExistingGuardianConsent" ${!checked || state.fb.guardianPromptSaving ? 'disabled' : ''} style="width:100%;margin-top:12px;">
            ${state.fb.guardianPromptSaving ? ui('Saving…', 'सहेजा जा रहा है…') : ui('Confirm & Continue', 'पुष्टि करें और जारी रखें')}
          </button>
        </div>
      </div>
    </div>
  `;
}

export function bindAuthGateEvents(deps: AuthGateDeps): void {
  const { ensureSubjectsIndexLoaded, getVisibleSubjects, handleGoogleMasterSignIn, isSubjectEnabled, renderApp, renderGetAndroidAppCardHtml, state, ui } = deps;
  document.getElementById('btnGateLangToggle')?.addEventListener('click', () => {
    state.settings.studyMedium = state.settings.studyMedium === 'en' ? 'hi' : 'en';
    saveSettings(state.settings);
    renderApp();
  });
  // Pre-login Dark/Light toggle switch — same flow as Settings theme pills.
  // (Full 7-palette picker stays inside the app; the gate offers one toggle.)
  document.getElementById('btnGateThemeToggle')?.addEventListener('click', () => {
    const isLight = getThemePresetMeta(resolveEffectiveThemeId(state.settings.themeMode)).isLight;
    const nextMode = normalizeThemeMode(isLight ? 'abhyas-dark' : 'abhyas-light');
    state.settings.themeMode = nextMode;
    saveSettings(state.settings);
    applyDocumentTheme(nextMode, state.settings.accentColor, state.settings.uiScale, true);
    renderApp();
  });
  // Eye Shield is a comfort layer, not a theme: it never flips Dark/Light.
  document.getElementById('btnGateEyeShield')?.addEventListener('click', (ev) => {
    const next = !document.documentElement.classList.contains('eye-shield-active');
    applyEyeShield(next);
    const btn = ev.currentTarget as HTMLButtonElement;
    btn.classList.toggle('active', next);
    btn.setAttribute('aria-pressed', String(next));
  });
  // Sign-in card is collapsed by default; the top-bar Sign In button opens it as a centered window.
  // Each gate window owns one history entry so Back closes it instead of leaving the site.
  const pushOrReplaceGateWindow = (name: 'auth' | 'guest-picker') => {
    try {
      const st = window.history.state as { abhyasGateWindow?: string } | null;
      if (st?.abhyasGateWindow) window.history.replaceState({ abhyasGateWindow: name }, '');
      else window.history.pushState({ abhyasGateWindow: name }, '');
    } catch {
      // history unavailable
    }
  };
  const openAuthCard = () => {
    if (!gateAuthCardOpen) pushOrReplaceGateWindow('auth');
    gateAuthCardOpen = true;
    guestPickerOpen = false;
    document.querySelector('.auth-gate')?.classList.add('auth-card-open');
    (document.getElementById('inpGateEmail') as HTMLInputElement | null)?.focus({ preventScroll: true });
  };
  const closeAuthCard = (fromPop = false) => {
    gateAuthCardOpen = false;
    document.querySelector('.auth-gate')?.classList.remove('auth-card-open');
    if (!fromPop && (window.history.state as { abhyasGateWindow?: string } | null)?.abhyasGateWindow === 'auth') {
      suppressNextPopstate = true;
      window.history.back();
    }
  };
  document.querySelectorAll<HTMLAnchorElement>('.auth-gate a[href="#authCard"]').forEach((link) => {
    link.addEventListener('click', (ev) => {
      ev.preventDefault();
      openAuthCard();
    });
  });
  document.getElementById('btnGateAuthClose')?.addEventListener('click', () => closeAuthCard());
  document.getElementById('btnGateAuthBackdrop')?.addEventListener('click', () => closeAuthCard());
  document.querySelector('.auth-gate')?.addEventListener('keydown', (ev) => {
    if ((ev as KeyboardEvent).key !== 'Escape') return;
    if (gateAuthCardOpen) closeAuthCard();
    if (guestPickerOpen) closeGuestPicker();
  });
  document.getElementById('btnGatePwEye')?.addEventListener('click', (ev) => {
    const inp = document.getElementById('inpGatePassword') as HTMLInputElement | null;
    if (!inp) return;
    const btn = ev.currentTarget as HTMLButtonElement;
    const show = inp.type === 'password';
    inp.type = show ? 'text' : 'password';
    btn.textContent = show ? ui('Hide', 'छिपाएँ') : ui('Show', 'दिखाएँ');
    btn.setAttribute('aria-label', show ? ui('Hide password', 'पासवर्ड छिपाएँ') : ui('Show password', 'पासवर्ड दिखाएँ'));
  });
  const enterGuestPreview = (targetTab: ActiveTab) => {
    state.guestPreview = true;
    state.tab = targetTab;
    enterGuestHistory(targetTab);
    renderApp();
  };
  // Ask class/board before opening class-specific sample content.
  const openGuestPicker = (targetTab: ActiveTab) => {
    pushOrReplaceGateWindow('guest-picker');
    gateAuthCardOpen = false;
    guestPickerTargetTab = targetTab;
    guestPickerBoard = state.settings.board === 'CBSE' ? 'CBSE' : 'BSEB';
    guestPickerOpen = true;
    renderApp();
  };
  const closeGuestPicker = (fromPop = false) => {
    if (!guestPickerOpen) return;
    guestPickerOpen = false;
    renderApp();
    if (!fromPop && (window.history.state as { abhyasGateWindow?: string } | null)?.abhyasGateWindow === 'guest-picker') {
      suppressNextPopstate = true;
      window.history.back();
    }
  };
  document.getElementById('btnGatePreviewNotes')?.addEventListener('click', () => openGuestPicker('notes'));
  document.getElementById('btnGateGuestBrowse')?.addEventListener('click', () => openGuestPicker('notes'));
  document.getElementById('btnGateTryMock')?.addEventListener('click', () => openGuestPicker('tests'));
  document.querySelectorAll<HTMLButtonElement>('[data-guest-board]').forEach((btn) => {
    btn.addEventListener('click', () => {
      guestPickerBoard = btn.dataset.guestBoard === 'CBSE' ? 'CBSE' : 'BSEB';
      document.querySelectorAll<HTMLButtonElement>('[data-guest-board]').forEach((b) => {
        const on = b === btn;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', String(on));
      });
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-guest-class]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const cls = normalizeClassLevel(btn.dataset.guestClass || '12');
      state.settings.classLevel = cls;
      state.settings.board = guestPickerBoard;
      state.settings.board11 = guestPickerBoard;
      state.settings.board12 = guestPickerBoard;
      state.settings.enabledSubjects = resolveSubjectsForStream({
        classLevel: cls,
        board: guestPickerBoard,
        stream: normalizeProfileStream(state.settings.stream),
        activeLanguage: state.settings.activeLanguageSubject,
        customSubjects: state.settings.enabledSubjects,
      });
      saveSettings(state.settings);
      await ensureSubjectsIndexLoaded();
      guestPickerOpen = false;
      state.guestPreview = true;
      state.tab = guestPickerTargetTab;
      // Reuse the picker's history entry for the guest preview it opens.
      enterGuestHistory(guestPickerTargetTab);
      const firstVisible = getVisibleSubjects()[0]?.id;
      if (firstVisible && !isSubjectEnabled(state.activeSubjectId)) {
        state.activeSubjectId = firstVisible;
        state.qrSubjectId = firstVisible;
        state.boardSubId = firstVisible;
        state.builderSubjectId = firstVisible;
        state.pyqSubjectId = firstVisible;
        state.testHubSubjectId = firstVisible;
      }
      renderApp();
    });
  });
  document.getElementById('btnGuestPickerBackdrop')?.addEventListener('click', () => closeGuestPicker());
  document.getElementById('btnGuestPickerClose')?.addEventListener('click', () => closeGuestPicker());

  const setGateStatus = (msg: string, isError = false) => {
    const el = document.getElementById('gateAuthStatus');
    if (el) {
      el.textContent = msg;
      el.classList.toggle('is-error', isError && Boolean(msg));
    }
  };
  const showConsentRequiredHint = () => {
    setGateStatus(
      ui(
        'Please tick the 18+ / parent-guardian permission checkbox above before signing in.',
        'कृपया साइन इन करने से पहले ऊपर 18+ / माता-पिता अनुमति बॉक्स पर टिक करें।',
      ),
      true,
    );
    const consentLabel = document.querySelector<HTMLElement>('.auth-guardian-consent');
    if (consentLabel) {
      consentLabel.classList.add('needs-attention');
      window.setTimeout(() => consentLabel.classList.remove('needs-attention'), 1600);
    }
    (document.getElementById('chkGateGuardianConsent') as HTMLInputElement | null)?.focus();
  };
  const syncGateConsentButtons = () => {
    const ok = state.fb.guardianConsentChecked === true;
    ['btnAuthGateGoogle', 'btnGateSignIn', 'btnGateSendWa', 'btnGateVerifyWa'].forEach((id) => {
      const btn = document.getElementById(id) as HTMLButtonElement | null;
      if (btn) btn.classList.toggle('auth-gate-btn-pending', !ok);
    });
    if (ok) {
      document.querySelector('.auth-guardian-consent')?.classList.remove('needs-attention');
      if (document.getElementById('gateAuthStatus')?.classList.contains('is-error')) {
        setGateStatus('');
      }
    }
  };
  document.getElementById('chkGateGuardianConsent')?.addEventListener('change', (ev) => {
    state.fb.guardianConsentChecked = Boolean((ev.currentTarget as HTMLInputElement).checked);
    syncGateConsentButtons();
  });
  syncGateConsentButtons();
  const gateEmail = () =>
    (document.getElementById('inpGateEmail') as HTMLInputElement | null)?.value.trim() || '';
  const gatePassword = () =>
    (document.getElementById('inpGatePassword') as HTMLInputElement | null)?.value || '';
  document.getElementById('btnAuthGateGoogle')?.addEventListener('click', () => {
    if (!state.fb.guardianConsentChecked) {
      showConsentRequiredHint();
      return;
    }
    void handleGoogleMasterSignIn();
  });
  const runGateAuth = async (signUp: boolean) => {
    if (!state.fb.guardianConsentChecked) {
      showConsentRequiredHint();
      return;
    }
    const email = gateEmail();
    const password = gatePassword();
    if (!email || password.length < 6) {
      setGateStatus('Valid email aur kam-se-kam 6 character password dalo.');
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setGateStatus(ui('You are offline — connect to the internet and try again.', 'आप ऑफ़लाइन हैं — इंटरनेट से जुड़कर दोबारा कोशिश करें।'), true);
      return;
    }
    // Busy state + timeout so a slow/unreachable auth server never looks like a frozen page.
    const cta = document.getElementById('btnGateSignIn') as HTMLButtonElement | null;
    const labelEl = document.getElementById('gatePrimaryLabel');
    const prevLabel = labelEl?.textContent || '';
    if (cta) cta.disabled = true;
    if (labelEl) labelEl.textContent = ui('Signing in…', 'साइन इन हो रहा है…');
    setGateStatus('');
    let timedOut = false;
    let timeoutHandle = 0;
    try {
      const authWork = (async () => {
        if (!masterAuth) throw new Error('auth unavailable');
        const fbAuth = await import('firebase/auth');
        const cred = signUp
          ? await fbAuth.createUserWithEmailAndPassword(masterAuth, email, password)
          : await fbAuth.signInWithEmailAndPassword(masterAuth, email, password);
        if (signUp) {
          try {
            await fbAuth.sendEmailVerification(cred.user);
          } catch {
            // verification email best-effort; OTP path remains available
          }
        }
        return cred;
      })();
      const timeoutWork = new Promise<never>((_, reject) => {
        timeoutHandle = window.setTimeout(() => {
          timedOut = true;
          reject(new Error('auth-timeout'));
        }, 25000);
      });
      const cred = await Promise.race([authWork, timeoutWork]);
      setGateStatus(`✓ ${signUp ? 'Account ban gaya' : 'Signed in'}: ${cred.user.email || email}`);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (timedOut) {
        setGateStatus(ui('Server ne 25 second me jawab nahi diya. Internet check karke dobara try karo.', 'सर्वर ने 25 सेकंड में जवाब नहीं दिया। इंटरनेट जाँचकर दोबारा कोशिश करें।'), true);
      } else {
        setGateStatus(
          code === 'auth/operation-not-allowed'
            ? 'Email sign-in Firebase Console me disabled hai — Google Sign-In use karo.'
            : code === 'auth/invalid-credential' || code === 'auth/wrong-password'
              ? 'Email ya password galat hai. Dobara try karo ya Forgot Password use karo.'
              : code === 'auth/network-request-failed'
                ? ui('Network error — internet check karke dobara try karo.', 'नेटवर्क त्रुटि — इंटरनेट जाँचकर दोबारा कोशिश करें।')
                : 'Sign-in fail ho gaya. Dobara try karo.',
          true,
        );
      }
    } finally {
      window.clearTimeout(timeoutHandle);
      if (cta) cta.disabled = false;
      if (labelEl) labelEl.textContent = prevLabel || (gateAuthMode === 'signup' ? ui('Create Account', 'खाता बनाएँ') : ui('Sign In', 'साइन इन करें'));
    }
  };
  // Sign In / Create Account tabs: DOM-only switch so typed email/password survive.
  const applyGateAuthMode = () => {
    const isUp = gateAuthMode === 'signup';
    document.getElementById('btnGateTabSignIn')?.setAttribute('aria-selected', String(!isUp));
    document.getElementById('btnGateSignUp')?.setAttribute('aria-selected', String(isUp));
    const title = document.getElementById('gateCardTitle');
    if (title) title.textContent = isUp ? ui('Create your account', 'अपना खाता बनाएँ') : ui('Sign in to continue', 'जारी रखने के लिए साइन इन करें');
    const sub = document.getElementById('gateCardSub');
    if (sub) sub.textContent = isUp ? ui('Free forever · notes, mocks, streak & cloud vault.', 'हमेशा मुफ़्त · नोट्स, मॉक, स्ट्रीक व क्लाउड वॉल्ट।') : ui('Pick up your streak, rank list & cloud vault.', 'अपनी स्टडी स्ट्रीक, रैंक सूची और क्लाउड वॉल्ट से जुड़ें।');
    const label = document.getElementById('gatePrimaryLabel');
    if (label) label.textContent = isUp ? ui('Create Account', 'खाता बनाएँ') : ui('Sign In', 'साइन इन करें');
    const pw = document.getElementById('inpGatePassword');
    if (pw instanceof HTMLInputElement) pw.autocomplete = isUp ? 'new-password' : 'current-password';
  };
  const setGateAuthMode = (mode: 'signin' | 'signup') => {
    gateAuthMode = mode;
    applyGateAuthMode();
  };
  document.getElementById('btnGateTabSignIn')?.addEventListener('click', () => setGateAuthMode('signin'));
  document.getElementById('btnGateSignUp')?.addEventListener('click', () => setGateAuthMode('signup'));
  document.getElementById('btnGateSignIn')?.addEventListener('click', () => {
    void runGateAuth(gateAuthMode === 'signup');
  });
  applyGateAuthMode();
  document.getElementById('btnGateForgot')?.addEventListener('click', async () => {
    const email = gateEmail();
    if (!email) {
      setGateStatus('Pehle email address dalo, phir Forgot Password dabao.');
      return;
    }
    try {
      if (!masterAuth) throw new Error('auth unavailable');
      const { sendPasswordResetEmail } = await import('firebase/auth');
      await sendPasswordResetEmail(masterAuth, email);
      setGateStatus(`✓ Password reset email ${email} par bhej diya gaya.`);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      setGateStatus(
        code === 'auth/operation-not-allowed'
          ? 'Password reset Firebase Console me disabled hai — Google Sign-In use karo.'
          : 'Password reset nahi ja paya — email check karke dobara try karo.'
      );
    }
  });
  document.getElementById('btnGateSendWa')?.addEventListener('click', async () => {
    if (!state.fb.guardianConsentChecked) {
      showConsentRequiredHint();
      return;
    }
    const phone =
      (document.getElementById('inpGatePhone') as HTMLInputElement | null)?.value || '';
    const svc = await import('../services/otpVerificationService');
    const res = await svc.issueWhatsAppQuickVerifyToken(phone);
    if (!res.ok) {
      setGateStatus(res.reason);
      return;
    }
    window.open(res.deepLink, '_blank');
    setGateStatus(`💬 WhatsApp token ${res.token} bhej kar neeche wahi token enter karo (10 min valid).`);
  });
  document.getElementById('btnGateVerifyWa')?.addEventListener('click', async () => {
    if (!state.fb.guardianConsentChecked) {
      showConsentRequiredHint();
      return;
    }
    const phone =
      (document.getElementById('inpGatePhone') as HTMLInputElement | null)?.value || '';
    const code =
      (document.getElementById('inpGateWaCode') as HTMLInputElement | null)?.value || '';
    const svc = await import('../services/otpVerificationService');
    const vr = await svc.verifyOtp(phone, code);
    setGateStatus(
      vr.ok ? `✓ WhatsApp verified: ${vr.phone}` : svc.describeOtpVerifyFailure(vr)
    );
  });
  document.getElementById('btnAuthGateGoogle')?.addEventListener('click', () => {
    // Google handler above already attached once via first listener.
  });
}

// Gate window flags stay module-owned (they were top-level lets in main.ts);
// the shell reads/writes them through these accessors so there is exactly
// one owner after the move.
export function getGateAuthCardOpen(): boolean {
  return gateAuthCardOpen;
}

export function setGateAuthCardOpen(open: boolean): void {
  gateAuthCardOpen = open;
}

export function getGuestPickerOpen(): boolean {
  return guestPickerOpen;
}

export function setGuestPickerOpen(open: boolean): void {
  guestPickerOpen = open;
}

export function getGuestPickerTargetTab(): ActiveTab {
  return guestPickerTargetTab;
}

export function consumeSuppressNextPopstate(): boolean {
  if (!suppressNextPopstate) return false;
  suppressNextPopstate = false;
  return true;
}
