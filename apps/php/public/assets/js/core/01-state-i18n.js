// Persistent login uses HttpOnly PHP session cookies + CSRF header (no tokens stored in web storage).
let authToken = null;
let csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || null;
let currentUser = null;
try {
  const ssrSeedRaw = document.body?.dataset?.ssrUser;
  if (ssrSeedRaw) {
    const parsedSeed = JSON.parse(ssrSeedRaw);
    if (parsedSeed && typeof parsedSeed === 'object' && parsedSeed.id) {
      currentUser = parsedSeed;
    }
  }
} catch { /* ignore */ }
let medium = 'en';
try { medium = localStorage.getItem('abhyas_lang') === 'hi' ? 'hi' : 'en'; } catch { /* ignore */ }

const VALID_THEMES = ['light', 'dark', 'sepia', 'editorial', 'midnight', 'cyber', 'eye-shield'];
const DARK_THEMES = new Set(['dark', 'midnight', 'cyber', 'eye-shield']);
const THEME_META_COLORS = {
  light: '#10B981',
  dark: '#09090b',
  sepia: '#f4ecd8',
  editorial: '#faf8f5',
  midnight: '#0b1120',
  cyber: '#050505',
  'eye-shield': '#080705',
};
const THEME_LABELS = {
  light: { en: 'Studio Light', hi: 'स्टूडियो लाइट' },
  dark: { en: 'Obsidian Dark', hi: 'डार्क मोड' },
  sepia: { en: 'Warm Sepia', hi: 'सेपिया मोड' },
  editorial: { en: 'Editorial Paper', hi: 'एडिटोरियल पेपर' },
  midnight: { en: 'Midnight Slate', hi: 'मिडनाइट स्लेट' },
  cyber: { en: 'Cyber Contrast', hi: 'साइबर कॉन्ट्रास्ट' },
  'eye-shield': { en: 'Amber Eye-Shield', hi: 'आई-शील्ड मोड' },
};

function normalizeTheme(raw) {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'abhyas-light') return 'light';
  if (val === 'abhyas-dark' || val === 'amoled' || val === 'forest' || val === 'high-contrast') return 'dark';
  if (val === 'navy') return 'midnight';
  return VALID_THEMES.includes(val) ? val : 'light';
}

const _appEmbed = document.documentElement.dataset.appEmbed === '1';
const _embedParams = _appEmbed ? new URLSearchParams(window.location.search) : null;
const _embedLang = _embedParams?.get('lang');
if (_embedLang === 'hi' || _embedLang === 'en') {
  medium = _embedLang;
}

let currentTheme = 'light';
try {
  const _embedTheme = _embedParams?.get('theme');
  if (_appEmbed && _embedTheme) {
    currentTheme = normalizeTheme(_embedTheme);
    document.documentElement.setAttribute('data-theme', currentTheme);
  } else {
    const savedTheme = localStorage.getItem('abhyas_theme');
    if (savedTheme) {
      currentTheme = normalizeTheme(savedTheme);
      document.documentElement.setAttribute('data-theme', currentTheme);
    }
  }
} catch { /* ignore */ }
try {
  const savedScale = Number(localStorage.getItem('abhyas_text_scale'));
  if ([0.9, 1, 1.125, 1.25].includes(savedScale)) {
    document.documentElement.style.setProperty('--abhyas-text-scale', String(savedScale));
  }
} catch { /* ignore */ }

const I18N = {
  en: {
    nav: { dashboard: 'Dashboard', notes: 'Notes', flashcards: 'Flashcards', revision: 'Revision', cbt: 'CBT', community: 'Community', analytics: 'Analytics', feeds: 'Feeds', bookmarks: 'Saved Bookmarks', team: 'Team', syllabus: 'Syllabus', leaderboard: 'Leaderboard', 'ai-class': 'AI Online Class', settings: 'Settings', print: 'Print Studio', admin: 'Admin' },
    bottom: { dashboard: 'Dashboard', notes: 'Notes & Ebooks', revision: 'Revision', cbt: 'CBT / Tests', community: 'Community' },
    signIn: 'Sign In', signOut: 'Sign Out', guest: 'Guest session',
    langBtn: 'EN → हिं',
    footer: 'AbhyasOS · Class 6–12 BSEB/CBSE & NEET/JEE Study Portal',
    readNotes: 'Read Notes', practice: 'Practice',
    heroEyebrow: 'AbhyasOS · Bilingual Study Portal',
    heroTitle: 'Focused Study, Topic-Scoped Practice & Timed CBT Mocks',
    heroLead: 'Browse bilingual Class 6–12 BSEB & CBSE notes, practice only the MCQs tied to your current topic and exam tier, and run shared team mock tests with server-side scoring.',
    heroNotes: 'Open Notes Reader', heroCbt: 'Start CBT Exam', heroTeam: 'Join Team Hub', heroAiClass: 'AI Online Class',
    browseSubjects: 'Browse Subjects', quickRevision: 'Quick Revision', recentCbt: 'Recent CBT Attempts',
    continueLearning: 'Continue Learning', openNotes: 'Open Notes Reader',
    continueEmpty: 'No recent chapter. Start reading from Notes.', resumeChapter: 'Resume Chapter',
    notesTitle: 'Notes Reader & Scoped Practice', cbtTitle: 'CBT Exam Studio',
    fcTitle: 'Formula Pocket & Flashcards', revTitle: 'Mistake Book & Revision Hub',
    anaTitle: 'Test History & Analytics', feedsTitle: 'Official Notices, Feeds & Ebooks',
    communityTitle: 'Class-wise Anonymous Groups',
    teamTitle: 'Team Study Hub',
    syllabusTitle: 'Exam Calendar & Syllabus Tracker', leaderboardTitle: 'Topper Leaderboard',
    aiClassTitle: 'AI Online Class (OpenCode)',
    settingsTitle: 'Settings', printTitle: 'Print Studio',
    drawerUtilities: 'Quick Utilities', drawerNotifications: 'Notifications & Updates', drawerBookmarks: 'Saved Bookmarks', drawerTestHistory: 'Test History & Analytics',
    drawerStudy: 'Study Workspace', drawerPortal: 'Portal & Tools', drawerTheme: 'Theme',
    searchTitle: 'Global Search', searchLabel: 'Search chapters, topics, formulas, notices',
    searchPh: 'e.g. Electrostatics, Photosynthesis, BSEB notice', searchEmpty: 'No results found.',
    cookieText: 'AbhyasOS uses essential cookies to keep your session, test progress, and preferences (language, theme) working. No personal data is shared with third parties.',
    cookiePrivacy: 'Privacy Policy', cookieAgree: 'I Agree',
    guestGateTitle: 'Sign in required',
    guestGateDesc: 'Guest access is currently disabled by the administrator. Please sign in to continue.',
    authTitleLogin: 'Sign in to AbhyasOS', authTitleRegister: 'Create Student Account',
    authCreateAccount: 'Create Account', authGoogleBtn: 'Continue with Google',
    authOrEmail: 'or sign in with email below',
    authFullName: 'Full Name', authFullNamePh: 'Student name',
    authEmail: 'Email', authEmailPh: 'student@example.com',
    authPassword: 'Password', authPasswordPh: 'Minimum 8 characters',
    authMfaCode: 'Authenticator Code (6 digits)', authMfaCodePh: 'Enter 6-digit code',
    authMfaPrompt: 'Two-factor authentication required. Enter the 6-digit code from your authenticator app.',
    authSigningIn: 'Signing in…', authCreating: 'Creating account…', authVerifyingCode: 'Verifying code…',
    authClass: 'Class', authMedium: 'Medium', optHindi: 'Hindi', optEnglish: 'English',
    authForgot: 'Forgot password?', showPassword: 'Show password', hidePassword: 'Hide password',
    googleSigningIn: 'Signing in with Google…', googleVerifying: 'Verifying account…',
    googleSuccess: 'Signed in successfully.', googleError: 'Google sign-in failed.',
    googleUnavailable: 'Google sign-in is unavailable right now. Please sign in with email.',
    setupTitle: 'Quick Setup',
    setupDesc: 'Tell us your name and class to personalize notes, flashcards, and tests. Switch anytime from the top bar.',
    setupNameLabel: 'Your Name', setupNamePh: 'Enter your name',
    setupClassLabel: 'Class / Exam Track', setupSkip: 'Skip', setupSubmit: 'Start Studying',
    kpiIndexedSubjects: 'Indexed Subjects (All Classes)', kpiTopics: 'Topics Tracked',
    kpiTests: 'Tests Completed', kpiAccuracy: 'Average Accuracy',
    loadingSubjects: 'Loading subjects…', noSubjects: 'No subjects found for this class.',
    chaptersLabel: 'chapters', welcomePrefix: 'Welcome', guestLabel: 'Guest',
    syllabusCalendar: 'Syllabus & Calendar', leaderboardLink: 'Leaderboard',
    badgeActiveRecall: 'Active Recall',
    quickFcTitle: 'Formula Pocket & Flashcards',
    quickFcDesc: 'Flip formulas, definitions, and facts with mastered tracking.',
    badgeRecovery: 'Recovery',
    quickRevTitle: 'Mistake Book & Pinned Topics',
    quickRevDesc: 'Revisit missed questions, bookmarks, and high-priority topics.',
    badgeInsights: 'Insights',
    quickAnaTitle: 'Test History & Analytics',
    quickAnaDesc: 'Check chapter-wise accuracy bars and weak areas.',
    badgeOfficial: 'Official',
    quickFeedsTitle: 'Notices, JEE/NEET & Ebooks',
    quickFeedsDesc: 'BSEB 2027 updates, NTA notices, and NCERT PDF links.',
    badgeAiClass: 'OpenCode AI',
    quickAiClassTitle: 'AI Online Class',
    quickAiClassDesc: 'Interactive syllabus lectures & chapter doubts using your API key or offline tutor.',
    newTest: 'New Test',
    dashHistoryGuest: 'Sign in to view synced mastery, bookmarks, and CBT history.',
    dashHistoryEmpty: 'No completed CBT attempts yet.',
    dashHistoryError: 'Unable to load progress right now.',
    examCountdown: 'Exam Countdown', fullCalendar: 'Full Calendar', topperLeaderboard: 'Topper Leaderboard',
    loadingExams: 'Loading upcoming exams…', nextExam: 'Next exam', noUpcomingExams: 'No upcoming exams.',
    apkSectionTitle: 'AbhyasOS for Android',
    apkSectionDesc: 'Install the Android APK for offline notes, flashcards, and CBT practice on your phone.',
    apkCardTitle: 'Get the AbhyasOS Android App',
    apkCardDesc: 'Offline notes, timed CBT exams, AI/OCR tutor and print studio — one signed universal APK for Android phones.',
    apkDownload: 'Download APK', apkHowToInstall: 'How to install',
    apkStep1: 'Tap Download APK above', apkStep2: 'Allow “Install via browser” & open',
    apkAllReleases: 'All releases ↗',
    apkFooterNote: 'No account required. The APK opens AbhyasOS offline and syncs progress when you sign in.',
    tblSubject: 'Subject', tblTier: 'Tier', tblScore: 'Score', tblAccuracy: 'Accuracy', tblDate: 'Date',
    commEyebrow: 'Community Chat',
    commGroupsTitle: 'Active Groups',
    commNewGroup: '+ New Group',
    commGroupNamePh: 'e.g. Patna Physics Batch',
    commGroupSubPh: 'Subject (e.g. physics)',
    commCreateGroup: 'Create Group',
    commLoadingGroups: 'Loading groups…',
    commEmpty: 'Select a group on the left to start chatting anonymously.',
    commLock: 'Lock',
    commCancel: 'Cancel',
    commRemove: 'Remove',
    commMsgPh: 'Type an anonymous message…',
    commImage: 'Image',
    commSend: 'Send',
  },
  hi: {
    nav: { dashboard: 'डैशबोर्ड', notes: 'नोट्स', flashcards: 'फ़्लैशकार्ड', revision: 'रिवीज़न', cbt: 'CBT टेस्ट', community: 'कम्युनिटी', analytics: 'एनालिटिक्स', feeds: 'सूचनाएँ', bookmarks: 'सहेजे गए बुकमार्क', team: 'टीम हब', syllabus: 'पाठ्यक्रम', leaderboard: 'लीडरबोर्ड', 'ai-class': 'AI ऑनलाइन क्लास', settings: 'सेटिंग्स', print: 'प्रिंट स्टूडियो', admin: 'एडमिन' },
    bottom: { dashboard: 'डैशबोर्ड', notes: 'नोट्स व ई-बुक', revision: 'रिवीज़न', cbt: 'CBT / टेस्ट', community: 'कम्युनिटी' },
    signIn: 'लॉग इन', signOut: 'लॉग आउट', guest: 'अतिथि सत्र',
    langBtn: 'हिं → EN',
    footer: 'AbhyasOS · कक्षा 6–12 BSEB/CBSE और NEET/JEE अध्ययन पोर्टल',
    readNotes: 'नोट्स पढ़ें', practice: 'अभ्यास',
    heroEyebrow: 'AbhyasOS · द्विभाषी अध्ययन पोर्टल',
    heroTitle: 'केंद्रित अध्ययन, टॉपिक-आधारित अभ्यास और CBT मॉक टेस्ट',
    heroLead: 'कक्षा 6–12 BSEB व CBSE के हिंदी/अंग्रेज़ी नोट्स पढ़ें, केवल चुने हुए टॉपिक और परीक्षा स्तर के प्रश्न हल करें, और सर्वर-आधारित स्कोरिंग के साथ टीम टेस्ट दें।',
    heroNotes: 'नोट्स रीडर खोलें', heroCbt: 'CBT टेस्ट शुरू करें', heroTeam: 'टीम हब से जुड़ें', heroAiClass: 'AI ऑनलाइन क्लास',
    browseSubjects: 'विषय देखें', quickRevision: 'त्वरित रिवीज़न', recentCbt: 'हाल के CBT प्रयास',
    continueLearning: 'अध्ययन जारी रखें', openNotes: 'नोट्स रीडर खोलें',
    continueEmpty: 'कोई हालिया अध्याय नहीं। नोट्स से पढ़ना शुरू करें।', resumeChapter: 'अध्याय फिर शुरू करें',
    notesTitle: 'नोट्स रीडर और टॉपिक अभ्यास', cbtTitle: 'CBT परीक्षा स्टूडियो',
    fcTitle: 'फ़ॉर्मूला पॉकेट और फ़्लैशकार्ड', revTitle: 'मिस्टेक बुक और रिवीज़न हब',
    anaTitle: 'टेस्ट इतिहास और एनालिटिक्स', feedsTitle: 'आधिकारिक सूचनाएँ और ईबुक',
    communityTitle: 'कक्षा-वार गुमनाम समूह चैट',
    teamTitle: 'टीम स्टडी हब',
    syllabusTitle: 'परीक्षा कैलेंडर और पाठ्यक्रम', leaderboardTitle: 'टॉपर लीडरबोर्ड',
    aiClassTitle: 'AI ऑनलाइन क्लास (OpenCode)',
    settingsTitle: 'सेटिंग्स', printTitle: 'प्रिंट स्टूडियो',
    drawerUtilities: 'त्वरित उपयोगिताएँ', drawerNotifications: 'सूचनाएँ व अपडेट्स', drawerBookmarks: 'सहेजे गए बुकमार्क', drawerTestHistory: 'टेस्ट इतिहास व विश्लेषण',
    drawerStudy: 'अध्ययन कार्यक्षेत्र', drawerPortal: 'पोर्टल और टूल', drawerTheme: 'थीम',
    searchTitle: 'ग्लोबल खोज', searchLabel: 'अध्याय, टॉपिक, सूत्र और सूचनाएँ खोजें',
    searchPh: 'उदा. स्थिरवैद्युत, प्रकाश संश्लेषण, BSEB सूचना', searchEmpty: 'कोई परिणाम नहीं मिला।',
    cookieText: 'AbhyasOS आपके सत्र, टेस्ट प्रगति और प्राथमिकताओं (भाषा, थीम) को सुरक्षित रखने के लिए आवश्यक कुकीज़ का उपयोग करता है। किसी तीसरे पक्ष के साथ कोई व्यक्तिगत डेटा साझा नहीं किया जाता।',
    cookiePrivacy: 'गोपनीयता नीति', cookieAgree: 'सहमत हूँ',
    guestGateTitle: 'लॉग इन आवश्यक है',
    guestGateDesc: 'एडमिन द्वारा अतिथि पहुँच अभी बंद है। जारी रखने के लिए कृपया लॉग इन करें।',
    authTitleLogin: 'AbhyasOS में साइन इन करें', authTitleRegister: 'छात्र खाता बनाएँ',
    authCreateAccount: 'खाता बनाएँ', authGoogleBtn: 'Google के साथ जारी रखें',
    authOrEmail: 'या नीचे ईमेल से साइन इन करें',
    authFullName: 'पूरा नाम', authFullNamePh: 'छात्र का नाम',
    authEmail: 'ईमेल', authEmailPh: 'student@example.com',
    authPassword: 'पासवर्ड', authPasswordPh: 'कम से कम 8 अक्षर',
    authMfaCode: 'ऑथेंटिकेटर कोड (6 अंक)', authMfaCodePh: '6 अंकों का कोड दर्ज करें',
    authMfaPrompt: 'दो-चरणीय सत्यापन आवश्यक है। अपने ऑथेंटिकेटर ऐप से 6 अंकों का कोड दर्ज करें।',
    authSigningIn: 'साइन इन हो रहा है…', authCreating: 'खाता बनाया जा रहा है…', authVerifyingCode: 'कोड सत्यापित हो रहा है…',
    authClass: 'कक्षा', authMedium: 'माध्यम', optHindi: 'हिंदी', optEnglish: 'अंग्रेज़ी',
    authForgot: 'पासवर्ड भूल गए?', showPassword: 'पासवर्ड दिखाएँ', hidePassword: 'पासवर्ड छिपाएँ',
    googleSigningIn: 'Google से साइन इन हो रहा है…', googleVerifying: 'खाता सत्यापित हो रहा है…',
    googleSuccess: 'सफलतापूर्वक साइन इन हुआ।', googleError: 'Google साइन इन विफल रहा।',
    googleUnavailable: 'Google साइन इन अभी उपलब्ध नहीं है। कृपया ईमेल से लॉग इन करें।',
    setupTitle: 'त्वरित सेटअप',
    setupDesc: 'नोट्स, फ़्लैशकार्ड और टेस्ट को अनुकूलित करने के लिए अपनी कक्षा चुनें। आप इसे कभी भी ऊपर बार से बदल सकते हैं।',
    setupNameLabel: 'आपका नाम', setupNamePh: 'अपना नाम लिखें',
    setupClassLabel: 'कक्षा / परीक्षा ट्रैक', setupSkip: 'छोड़ें', setupSubmit: 'अध्ययन शुरू करें',
    kpiIndexedSubjects: 'सूचीबद्ध विषय (सभी कक्षाएँ)', kpiTopics: 'ट्रैक किए गए टॉपिक',
    kpiTests: 'पूर्ण टेस्ट', kpiAccuracy: 'औसत सटीकता',
    loadingSubjects: 'विषय लोड हो रहे हैं…', noSubjects: 'इस कक्षा के लिए कोई विषय नहीं मिला।',
    chaptersLabel: 'अध्याय', welcomePrefix: 'स्वागत है', guestLabel: 'अतिथि',
    syllabusCalendar: 'पाठ्यक्रम और कैलेंडर', leaderboardLink: 'लीडरबोर्ड',
    badgeActiveRecall: 'सक्रिय अभ्यास',
    quickFcTitle: 'फ़ॉर्मूला पॉकेट और फ़्लैशकार्ड',
    quickFcDesc: 'मास्टरी ट्रैकिंग के साथ सूत्र, परिभाषाएँ और तथ्य दोहराएँ।',
    badgeRecovery: 'सुधार',
    quickRevTitle: 'मिस्टेक बुक और पिन टॉपिक',
    quickRevDesc: 'गलत हुए प्रश्न, बुकमार्क और मुख्य टॉपिक फिर से देखें।',
    badgeInsights: 'विश्लेषण',
    quickAnaTitle: 'टेस्ट इतिहास और एनालिटिक्स',
    quickAnaDesc: 'अध्याय-वार सटीकता बार और कमज़ोर विषय देखें।',
    badgeOfficial: 'आधिकारिक',
    quickFeedsTitle: 'सूचनाएँ, JEE/NEET और ईबुक',
    quickFeedsDesc: 'BSEB 2027 अपडेट, NTA सूचनाएँ और NCERT PDF लिंक।',
    badgeAiClass: 'OpenCode AI',
    quickAiClassTitle: 'AI ऑनलाइन क्लास',
    quickAiClassDesc: 'अपनी API key से फुल चैप्टर लेक्चर व डाउट क्लास — या ऑफ़लाइन NCERT ट्यूटर।',
    newTest: 'नया टेस्ट',
    dashHistoryGuest: 'सिंक की गई प्रोग्रेस, बुकमार्क और CBT इतिहास देखने के लिए साइन इन करें।',
    dashHistoryEmpty: 'अभी कोई पूर्ण CBT प्रयास नहीं है।',
    dashHistoryError: 'अभी प्रोग्रेस लोड नहीं हो सकी।',
    examCountdown: 'परीक्षा उलटी गिनती', fullCalendar: 'पूरा कैलेंडर', topperLeaderboard: 'टॉपर लीडरबोर्ड',
    loadingExams: 'आगामी परीक्षाएँ लोड हो रही हैं…', nextExam: 'आगामी परीक्षा', noUpcomingExams: 'कोई आगामी परीक्षा नहीं।',
    apkSectionTitle: 'Android के लिए AbhyasOS',
    apkSectionDesc: 'ऑफ़लाइन नोट्स, फ़्लैशकार्ड और CBT अभ्यास के लिए Android APK इंस्टॉल करें।',
    apkCardTitle: 'AbhyasOS Android ऐप प्राप्त करें',
    apkCardDesc: 'ऑफ़लाइन नोट्स, टाइम्ड CBT परीक्षा, AI/OCR ट्यूटर और प्रिंट स्टूडियो — Android फ़ोन के लिए एक APK।',
    apkDownload: 'APK डाउनलोड करें', apkHowToInstall: 'इंस्टॉल कैसे करें',
    apkStep1: 'ऊपर APK डाउनलोड करें पर टैप करें', apkStep2: '“ब्राउज़र से इंस्टॉल” की अनुमति दें और खोलें',
    apkAllReleases: 'सभी रिलीज़ ↗',
    apkFooterNote: 'खाते की आवश्यकता नहीं। APK ऑफ़लाइन चलता है और साइन इन करने पर प्रोग्रेस सिंक करता है।',
    tblSubject: 'विषय', tblTier: 'स्तर', tblScore: 'स्कोर', tblAccuracy: 'सटीकता', tblDate: 'दिनांक',
    commEyebrow: 'कम्युनिटी चैट',
    commGroupsTitle: 'सक्रिय समूह',
    commNewGroup: '+ नया समूह',
    commGroupNamePh: 'उदा. पटना भौतिकी बैच',
    commGroupSubPh: 'विषय (उदा. physics)',
    commCreateGroup: 'समूह बनाएँ',
    commLoadingGroups: 'समूह लोड हो रहे हैं…',
    commEmpty: 'गुमनाम चैट शुरू करने के लिए बाईं ओर से एक समूह चुनें।',
    commLock: 'लॉक',
    commCancel: 'रद्द करें',
    commRemove: 'हटाएँ',
    commMsgPh: 'अपना प्रश्न या संदेश लिखें…',
    commImage: 'छवि',
    commSend: 'भेजें',
  },
};

const HTML_NAMED_ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”',
  hellip: '…', bull: '•', middot: '·', copy: '©', reg: '®', trade: '™',
};

function decodeHtmlEntities(raw) {
  let str = String(raw || '');
  if (!str || !str.includes('&')) return str;
  for (let pass = 0; pass < 3; pass++) {
    const next = str.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (full, ent) => {
      const lower = ent.toLowerCase();
      if (lower.startsWith('#x')) {
        const cp = parseInt(lower.slice(2), 16);
        return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : full;
      }
      if (lower.startsWith('#')) {
        const cp = parseInt(lower.slice(1), 10);
        return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : full;
      }
      return HTML_NAMED_ENTITIES[lower] || full;
    });
    if (next === str) break;
    str = next;
  }
  return str.replace(/\u00A0/g, ' ');
}

function tr(key) {
  return (I18N[medium] && I18N[medium][key]) || I18N.en[key] || key;
}

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = String(v);
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : String(v));
  }
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}

function clear(node) {
  if (!node) return;
  while (node.firstChild) node.removeChild(node.firstChild);
}

function setStatus(id, message, type = '') {
  const node = document.getElementById(id);
  if (!node) return;
  node.textContent = message;
  node.className = 'status' + (type ? ` is-${type}` : '');
  if (node.dataset.autoHide === '1') {
    node.hidden = !message;
  }
}

function toast(message, type = 'info') {
  const region = document.getElementById('appToastRegion');
  if (!region || !message) return;
  const card = el('div', { class: `toast${type === 'ok' ? ' is-ok' : type === 'error' ? ' is-error' : ''}`, role: 'status', text: message });
  region.appendChild(card);
  requestAnimationFrame(() => card.classList.add('is-open'));
  setTimeout(() => {
    card.classList.remove('is-open');
    setTimeout(() => card.remove(), 220);
  }, type === 'error' ? 6000 : 3800);
}
