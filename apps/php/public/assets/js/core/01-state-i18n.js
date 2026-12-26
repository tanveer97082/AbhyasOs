// Persistent login uses HttpOnly PHP session cookies + CSRF header (no tokens stored in web storage).
let authToken = null;
let csrfToken = null;
let currentUser = null;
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

let currentTheme = 'light';
try {
  const savedTheme = localStorage.getItem('abhyas_theme');
  if (savedTheme) {
    currentTheme = normalizeTheme(savedTheme);
    document.documentElement.setAttribute('data-theme', currentTheme);
  }
} catch { /* ignore */ }

const I18N = {
  en: {
    nav: { dashboard: 'Dashboard', notes: 'Notes', flashcards: 'Flashcards', revision: 'Revision', cbt: 'CBT', analytics: 'Analytics', feeds: 'Feeds', team: 'Team', syllabus: 'Syllabus', leaderboard: 'Leaderboard', settings: 'Settings', print: 'Print Studio', admin: 'Admin' },
    bottom: { dashboard: 'Home', notes: 'Notes', revision: 'Revise', cbt: 'CBT', team: 'Team', more: 'More' },
    signIn: 'Sign In', signOut: 'Sign Out', guest: 'Guest session',
    langBtn: 'EN → हिं',
    footer: 'AbhyasOS · Class 6–12 BSEB/CBSE & NEET/JEE Study Portal',
    readNotes: 'Read Notes', practice: 'Practice',
    heroEyebrow: 'AbhyasOS · Bilingual Study Portal',
    heroTitle: 'Focused Study, Topic-Scoped Practice & Timed CBT Mocks',
    heroLead: 'Browse bilingual Class 6–12 BSEB & CBSE notes, practice only the MCQs tied to your current topic and exam tier, and run shared team mock tests with server-side scoring.',
    heroNotes: 'Open Notes Reader', heroCbt: 'Start CBT Exam', heroTeam: 'Join Team Hub',
    browseSubjects: 'Browse Subjects', quickRevision: 'Quick Revision', recentCbt: 'Recent CBT Attempts',
    notesTitle: 'Notes Reader & Scoped Practice', cbtTitle: 'CBT Exam Studio',
    fcTitle: 'Formula Pocket & Flashcards', revTitle: 'Mistake Book & Revision Hub',
    anaTitle: 'Test History & Analytics', feedsTitle: 'Official Notices, Feeds & Ebooks',
    teamTitle: 'Team Study Hub',
    syllabusTitle: 'Exam Calendar & Syllabus Tracker', leaderboardTitle: 'Topper Leaderboard',
    settingsTitle: 'Account Settings', printTitle: 'Print Studio',
  },
  hi: {
    nav: { dashboard: 'डैशबोर्ड', notes: 'नोट्स', flashcards: 'फ़्लैशकार्ड', revision: 'रिवीज़न', cbt: 'CBT टेस्ट', analytics: 'एनालिटिक्स', feeds: 'सूचनाएँ', team: 'टीम हब', syllabus: 'पाठ्यक्रम', leaderboard: 'लीडरबोर्ड', settings: 'सेटिंग्स', print: 'प्रिंट स्टूडियो', admin: 'एडमिन' },
    bottom: { dashboard: 'होम', notes: 'नोट्स', revision: 'रिवीज़न', cbt: 'टेस्ट', team: 'टीम', more: 'और' },
    signIn: 'लॉग इन', signOut: 'लॉग आउट', guest: 'अतिथि सत्र',
    langBtn: 'हिं → EN',
    footer: 'AbhyasOS · कक्षा 6–12 BSEB/CBSE और NEET/JEE अध्ययन पोर्टल',
    readNotes: 'नोट्स पढ़ें', practice: 'अभ्यास',
    heroEyebrow: 'AbhyasOS · द्विभाषी अध्ययन पोर्टल',
    heroTitle: 'केंद्रित अध्ययन, टॉपिक-आधारित अभ्यास और CBT मॉक टेस्ट',
    heroLead: 'कक्षा 6–12 BSEB व CBSE के हिंदी/अंग्रेज़ी नोट्स पढ़ें, केवल चुने हुए टॉपिक और परीक्षा स्तर के प्रश्न हल करें, और सर्वर-आधारित स्कोरिंग के साथ टीम टेस्ट दें।',
    heroNotes: 'नोट्स रीडर खोलें', heroCbt: 'CBT टेस्ट शुरू करें', heroTeam: 'टीम हब से जुड़ें',
    browseSubjects: 'विषय देखें', quickRevision: 'त्वरित रिवीज़न', recentCbt: 'हाल के CBT प्रयास',
    notesTitle: 'नोट्स रीडर और टॉपिक अभ्यास', cbtTitle: 'CBT परीक्षा स्टूडियो',
    fcTitle: 'फ़ॉर्मूला पॉकेट और फ़्लैशकार्ड', revTitle: 'मिस्टेक बुक और रिवीज़न हब',
    anaTitle: 'टेस्ट इतिहास और एनालिटिक्स', feedsTitle: 'आधिकारिक सूचनाएँ और ईबुक',
    teamTitle: 'टीम स्टडी हब',
    syllabusTitle: 'परीक्षा कैलेंडर और पाठ्यक्रम', leaderboardTitle: 'टॉपर लीडरबोर्ड',
    settingsTitle: 'खाता सेटिंग्स', printTitle: 'प्रिंट स्टूडियो',
  },
};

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
