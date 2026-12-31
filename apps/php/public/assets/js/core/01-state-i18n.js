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
  hi: {
    langBtn: 'HI / EN',
    footer: 'AbhyasOS · कक्षा 6–12 BSEB/CBSE व NEET/JEE अध्ययन पोर्टल',
    signIn: 'साइन इन',
    signOut: 'साइन आउट',
    guest: 'अतिथि सत्र',
    guestLabel: 'अतिथि',
    welcomePrefix: 'स्वागत है',
    showPassword: 'पासवर्ड दिखाएँ',
    hidePassword: 'पासवर्ड छिपाएँ',
    heroEyebrow: 'AbhyasOS · Oracle Cloud PHP पोर्टल',
    heroTitle: 'केंद्रित अध्ययन, टॉपिक-वार अभ्यास और समयबद्ध CBT मॉक टेस्ट',
    heroLead: 'कक्षा 6–12 BSEB और CBSE द्विभाषी नोट्स पढ़ें, केवल अपने टॉपिक व परीक्षा स्तर से जुड़े MCQs का अभ्यास करें और टीम मॉक टेस्ट दें।',
    browseSubjects: 'विषय चुनें',
    quickRevision: 'त्वरित रिवीज़न',
    recentCbt: 'हाल के CBT प्रयास',
    loadingSubjects: 'विषय लोड हो रहे हैं…',
    noSubjects: 'इस कक्षा के लिए कोई विषय नहीं मिला।',
    chaptersLabel: 'अध्याय',
    readNotes: 'नोट्स पढ़ें',
    practice: 'अभ्यास',
    nextExam: 'अगली परीक्षा',
    noUpcomingExams: 'कोई आगामी परीक्षा निर्धारित नहीं है।',
    dashHistoryGuest: 'सिंक की गई प्रोग्रेस, बुकमार्क और CBT इतिहास देखने के लिए साइन इन करें।',
    dashHistoryEmpty: 'अभी कोई CBT प्रयास नहीं है। पहला मॉक टेस्ट शुरू करें!',
    dashHistoryError: 'टेस्ट इतिहास लोड नहीं हो सका।',
    tblDate: 'तिथि',
    tblSubject: 'विषय',
    tblTier: 'स्तर',
    tblScore: 'स्कोर',
    tblAccuracy: 'सटीकता',
    authTitleLogin: 'AbhyasOS में साइन इन करें',
    authTitleRegister: 'AbhyasOS खाता बनाएँ',
    authCreateAccount: 'खाता बनाएँ',
    authGoogleBtn: 'Google से जारी रखें',
    authOrEmail: 'या नीचे ईमेल से साइन इन करें',
    authFullName: 'पूरा नाम',
    authFullNamePh: 'छात्र का नाम',
    authEmail: 'ईमेल',
    authEmailPh: 'student@example.com',
    authPassword: 'पासवर्ड',
    authPasswordPh: 'कम से कम 8 अक्षर',
    authMfaCode: 'ऑथेंटिकेटर कोड (6 अंक)',
    authMfaCodePh: '6-अंकीय कोड दर्ज करें',
    authClass: 'कक्षा',
    authMedium: 'माध्यम',
    optHindi: 'हिंदी',
    optEnglish: 'English',
    authForgot: 'पासवर्ड भूल गए?',
    authSigningIn: 'साइन इन हो रहा है…',
    authCreating: 'खाता बन रहा है…',
    authVerifyingCode: 'कोड जाँचा जा रहा है…',
    authMfaPrompt: 'अपने ऑथेंटिकेटर ऐप का 6-अंकीय कोड दर्ज करें।',
    googleSigningIn: 'Google साइन-इन खुल रहा है…',
    googleVerifying: 'Google खाता सत्यापित हो रहा है…',
    googleSuccess: 'Google से साइन इन हो गया।',
    googleUnavailable: 'इस वातावरण में Google साइन-इन उपलब्ध नहीं है। ईमेल से साइन इन करें।',
    googleError: 'Google साइन-इन विफल रहा। पुनः प्रयास करें।',
    guestGateTitle: 'साइन इन आवश्यक है',
    guestGateDesc: 'एडमिन द्वारा अतिथि पहुँच अभी बंद है। जारी रखने के लिए साइन इन करें।',
    drawerStudy: 'अध्ययन कार्यक्षेत्र',
    drawerPortal: 'पोर्टल और टूल्स',
    drawerTheme: 'थीम',
    searchTitle: 'ग्लोबल खोज',
    searchLabel: 'अध्याय, टॉपिक, सूत्र, सूचनाएँ खोजें',
    searchPh: 'जैसे: Electrostatics, प्रकाश संश्लेषण, BSEB नोटिस',
    searchEmpty: 'कोई परिणाम नहीं मिला।',
    cookieText: 'AbhyasOS आपके सत्र, टेस्ट प्रगति और भाषा/थीम पसंद के लिए आवश्यक कुकीज़ का उपयोग करता है।',
    cookiePrivacy: 'गोपनीयता नीति',
    cookieAgree: 'मैं सहमत हूँ',
    setupTitle: 'त्वरित सेटअप',
    setupDesc: 'नोट्स, फ्लैशकार्ड और टेस्ट को अपने अनुसार सेट करने के लिए नाम और कक्षा चुनें।',
    setupNameLabel: 'आपका नाम',
    setupNamePh: 'अपना नाम लिखें',
    setupClassLabel: 'कक्षा / परीक्षा ट्रैक',
    setupSkip: 'छोड़ें',
    setupSubmit: 'पढ़ाई शुरू करें',
    notesTitle: 'नोट्स रीडर',
    cbtTitle: 'CBT परीक्षा स्टूडियो',
    fcTitle: 'फ्लैशकार्ड और फ़ॉर्मूला पॉकेट',
    revTitle: 'त्वरित रिवीज़न और मिस्टेक बुक',
    anaTitle: 'टेस्ट इतिहास और एनालिटिक्स',
    feedsTitle: 'आधिकारिक सूचनाएँ और ई-बुक',
    communityTitle: 'कम्युनिटी चैट',
    teamTitle: 'टीम हब',
    syllabusTitle: 'पाठ्यक्रम और परीक्षा कैलेंडर',
    leaderboardTitle: 'टॉपर लीडरबोर्ड',
    aiClassTitle: 'AI ऑनलाइन क्लास',
    settingsTitle: 'सेटिंग्स और प्रोफ़ाइल',
    printTitle: 'प्रिंट स्टूडियो',
    nav: {
      dashboard: 'डैशबोर्ड',
      notes: 'नोट्स',
      flashcards: 'फ्लैशकार्ड',
      revision: 'रिवीज़न',
      cbt: 'CBT',
      community: 'कम्युनिटी',
      analytics: 'एनालिटिक्स',
      feeds: 'फ़ीड्स',
      team: 'टीम',
      admin: 'एडमिन',
      exams: 'प्रवेश व बोर्ड परीक्षाएँ',
      syllabus: 'पाठ्यक्रम व कैलेंडर',
      leaderboard: 'लीडरबोर्ड',
      bookmarks: 'बुकमार्क',
      'ai-class': 'AI ऑनलाइन क्लास',
      print: 'प्रिंट स्टूडियो',
      settings: 'सेटिंग्स व प्रोफ़ाइल',
    },
    bottom: {
      dashboard: 'डैशबोर्ड',
      notes: 'नोट्स व ई-बुक',
      revision: 'रिवीज़न',
      cbt: 'CBT / टेस्ट',
      community: 'कम्युनिटी',
    },
  },
};

function readInitialLang() {
  try {
    const saved = localStorage.getItem('abhyas_lang');
    if (saved === 'hi' || saved === 'en') return saved;
  } catch { /* ignore */ }
  return document.documentElement?.lang === 'hi' ? 'hi' : 'en';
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
  const dict = I18N[medium] || I18N.en;
  if (Object.prototype.hasOwnProperty.call(dict, key)) return dict[key];
  if (Object.prototype.hasOwnProperty.call(I18N.en, key)) return I18N.en[key];
  return key;
}
