// === core/01-state-i18n.js ===
const DARK_THEMES = new Set(['dark', 'cyber', 'eye-shield', 'midnight']);

const THEME_META_COLORS = {
  light: '#10B981',
  dark: '#09090B',
  sepia: '#F4ECD8',
  editorial: '#FAF8F5',
  midnight: '#0B1120',
  cyber: '#050505',
  'eye-shield': '#080705',
};

const THEME_LABELS = {
  light: { en: 'Theme: Studio Light', hi: 'थीम: स्टूडियो लाइट' },
  dark: { en: 'Theme: Obsidian Dark', hi: 'थीम: ऑब्सिडियन डार्क' },
  sepia: { en: 'Theme: Warm Sepia', hi: 'थीम: वार्म सेपिया' },
  editorial: { en: 'Theme: Editorial Paper', hi: 'थीम: एडिटोरियल पेपर' },
  midnight: { en: 'Theme: Midnight Slate', hi: 'थीम: मिडनाइट स्लेट' },
  cyber: { en: 'Theme: Cyber Contrast', hi: 'थीम: साइबर कॉन्ट्रास्ट' },
  'eye-shield': { en: 'Theme: Eye-Shield', hi: 'थीम: आई-शील्ड' },
};

function normalizeTheme(raw) {
  const clean = String(raw || '').trim().toLowerCase();
  const aliases = {
    'abhyas-light': 'light',
    'abhyas-dark': 'dark',
    amoled: 'dark',
    forest: 'dark',
    'high-contrast': 'cyber',
    navy: 'midnight',
    system: 'light',
  };
  const mapped = aliases[clean] || clean;
  return THEME_LABELS[mapped] ? mapped : 'light';
}

const I18N = {
  en: {
    langBtn: 'HI / EN',
    footer: 'AbhyasOS · Class 6–12 BSEB/CBSE & NEET/JEE Study Portal',
    signIn: 'Sign In',
    signOut: 'Sign Out',
    guest: 'Guest session',
    guestLabel: 'Guest',
    welcomePrefix: 'Welcome',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    heroEyebrow: 'AbhyasOS · Oracle Cloud PHP Portal',
    heroTitle: 'Focused Study, Topic-Scoped Practice & Timed CBT Mocks',
    heroLead: 'Browse bilingual Class 6–12 BSEB & CBSE notes, practice only the MCQs tied to your current topic and exam tier, and run shared team mock tests with server-side scoring.',
    browseSubjects: 'Browse Subjects',
    quickRevision: 'Quick Revision',
    recentCbt: 'Recent CBT Attempts',
    loadingSubjects: 'Loading subjects…',
    noSubjects: 'No subjects found for this class.',
    chaptersLabel: 'chapters',
    readNotes: 'Read Notes',
    practice: 'Practice',
    nextExam: 'Next Exam',
    noUpcomingExams: 'No upcoming exams scheduled.',
    dashHistoryGuest: 'Sign in to view synced mastery, bookmarks, and CBT history.',
    dashHistoryEmpty: 'No CBT attempts yet. Start your first mock test!',
    dashHistoryError: 'Unable to load recent test history.',
    tblDate: 'Date',
    tblSubject: 'Subject',
    tblTier: 'Tier',
    tblScore: 'Score',
    tblAccuracy: 'Accuracy',
    authTitleLogin: 'Sign in to AbhyasOS',
    authTitleRegister: 'Create AbhyasOS Account',
    authCreateAccount: 'Create Account',
    authGoogleBtn: 'Continue with Google',
    authOrEmail: 'or sign in with email below',
    authFullName: 'Full Name',
    authFullNamePh: 'Student name',
    authEmail: 'Email',
    authEmailPh: 'student@example.com',
    authPassword: 'Password',
    authPasswordPh: 'Minimum 8 characters',
    authMfaCode: 'Authenticator Code (6 digits)',
    authMfaCodePh: 'Enter 6-digit code',
    authClass: 'Class',
    authMedium: 'Medium',
    optHindi: 'Hindi',
    optEnglish: 'English',
    authForgot: 'Forgot password?',
    authSigningIn: 'Signing in…',
    authCreating: 'Creating account…',
    authVerifyingCode: 'Verifying code…',
    authMfaPrompt: 'Enter the 6-digit code from your authenticator app.',
    googleSigningIn: 'Opening Google Sign-In…',
    googleVerifying: 'Verifying Google account…',
    googleSuccess: 'Signed in with Google.',
    googleUnavailable: 'Google Sign-In is unavailable in this environment. Use email below.',
    googleError: 'Google Sign-In failed. Please try again.',
    guestGateTitle: 'Sign in required',
    guestGateDesc: 'Guest access is currently disabled by the administrator. Please sign in to continue.',
    drawerStudy: 'Study Workspace',
    drawerPortal: 'Portal & Tools',
    drawerTheme: 'Theme',
    searchTitle: 'Global Search',
    searchLabel: 'Search chapters, topics, formulas, notices',
    searchPh: 'e.g. Electrostatics, Photosynthesis, BSEB notice',
    searchEmpty: 'No results found.',
    cookieText: 'AbhyasOS uses essential cookies to keep your session, test progress, and preferences (language, theme) working. No personal data is shared with third parties.',
    cookiePrivacy: 'Privacy Policy',
    cookieAgree: 'I Agree',
    setupTitle: 'Quick Setup',
    setupDesc: 'Tell us your name and class to personalize notes, flashcards, and tests. Switch anytime from the top bar.',
    setupNameLabel: 'Your Name',
    setupNamePh: 'Enter your name',
    setupClassLabel: 'Class / Exam Track',
    setupSkip: 'Skip',
    setupSubmit: 'Start Studying',
    notesTitle: 'Notes Reader',
    cbtTitle: 'CBT Exam Studio',
    fcTitle: 'Flashcards & Formula Pocket',
    revTitle: 'Quick Revision & Mistake Book',
    anaTitle: 'Test History & Analytics',
    feedsTitle: 'Official Notices & Ebooks',
    communityTitle: 'Community Chat',
    teamTitle: 'Team Hub',
    syllabusTitle: 'Syllabus & Exam Calendar',
    leaderboardTitle: 'Topper Leaderboard',
    aiClassTitle: 'AI Online Class',
    settingsTitle: 'Settings & Profile',
    printTitle: 'Print Studio',
    nav: {
      dashboard: 'Dashboard',
      notes: 'Notes',
      flashcards: 'Flashcards',
      revision: 'Revision',
      cbt: 'CBT',
      community: 'Community',
      analytics: 'Analytics',
      feeds: 'Feeds',
      team: 'Team',
      admin: 'Admin',
      exams: 'Entrance & Board Exams',
      syllabus: 'Syllabus & Calendar',
      leaderboard: 'Leaderboard',
      bookmarks: 'Saved Bookmarks',
      'ai-class': 'AI Online Class',
      print: 'Print Studio',
      settings: 'Settings & Profile',
    },
    bottom: {
      dashboard: 'Dashboard',
      notes: 'Notes & Ebooks',
      revision: 'Revision',
      cbt: 'CBT / Tests',
      community: 'Community',
    },
  },
};

function readInitialLang() {
  try {
    const saved = localStorage.getItem('abhyas_lang');
    if (saved === 'hi' || saved === 'en') return saved;
  } catch { /* ignore */ }
  return 'en';
}

function readInitialTheme() {
  try {
    const saved = localStorage.getItem('abhyas_theme');
    if (saved) return normalizeTheme(saved);
  } catch { /* ignore */ }
  return normalizeTheme(document.documentElement?.getAttribute('data-theme') || 'light');
}

function readInitialUser() {
  try {
    const raw = document.body?.dataset?.ssrUser;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch { /* ignore */ }
  return null;
}

let medium = readInitialLang();
let currentTheme = readInitialTheme();
let csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || null;
let authToken = null;
let currentUser = readInitialUser();

function tr(key) {
  if (Object.prototype.hasOwnProperty.call(I18N.en, key)) return I18N.en[key];
  return key;
}
