export interface AbhyasLogoOptions {
  size?: 28 | 32 | 40 | 48;
  showWordmark?: boolean;
  showTagline?: boolean;
  compact?: boolean;
}

let abhyasEmblemSeq = 0;

export function renderAbhyasOsEmblemSvg(size: number = 32): string {
  const rx = Math.max(12, Math.round(Math.round(size * 0.25 * 10) / 10 * 1.9));
  // Unique gradient id per instance (a page can render several logos at once).
  const gradId = `abh-emblem-g${++abhyasEmblemSeq}`;
  return `
    <svg class="abhyas-logo-svg" width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="${gradId}" x1="10" y1="6" x2="54" y2="56" gradientUnits="userSpaceOnUse">
          <stop stop-color="var(--ag-brand, var(--brand, #10B981))" />
          <stop offset="1" stop-color="var(--ag-accent-spark, var(--accent-spark, #06B6D4))" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="62" height="62" rx="${rx}" fill="var(--ag-bg, var(--bg, #09090B))" stroke="var(--ag-border, var(--border, #1E293B))" stroke-width="2" />
      <!-- Open book base -->
      <path d="M9 45C17 41.5 25 41.5 32 45.5C39 41.5 47 41.5 55 45V53.5C47 50 39 50 32 54C25 50 17 50 9 53.5V45Z" fill="url(#${gradId})" />
      <path d="M31 45.8H33V53.2H31V45.8Z" fill="var(--ag-accent-spark, var(--accent-spark, #06B6D4))" />
      <!-- Letter A -->
      <path fill-rule="evenodd" d="M32 12L45 44H38.2L35.8 36H28.2L25.8 44H19L32 12ZM32 24L34.2 30.5H29.8L32 24Z" fill="url(#${gradId})" />
      <path d="M26.8 35H37.2L38.6 39H25.4L26.8 35Z" fill="var(--ag-accent-spark, var(--accent-spark, #06B6D4))" />
      <!-- Spark -->
      <path d="M32 4L33.4 8.6L38 10L33.4 11.4L32 16L30.6 11.4L26 10L30.6 8.6L32 4Z" fill="var(--ag-accent-spark, var(--accent-spark, #06B6D4))" />
    </svg>
  `.trim();
}

export function renderAbhyasOsLogoHtml(options: AbhyasLogoOptions = {}): string {
  const { size = 32, showWordmark = true, showTagline = false, compact = false } = options;
  return `
    <span class="abhyas-brand-lockup ${compact ? 'compact' : ''}">
      ${renderAbhyasOsEmblemSvg(size)}
      ${
        showWordmark
          ? `<span class="abhyas-brand-text">
               <span class="abhyas-wordmark">Abhyas<span class="abhyas-wordmark-os">OS</span></span>
               ${showTagline ? `<span class="abhyas-tagline">Science &amp; Entrance Operating System</span>` : ''}
             </span>`
          : ''
      }
    </span>
  `.trim();
}

export type TrackCategoryId = 'top_level_under10' | 'foundation_6_10' | 'boards_10_12' | 'competitive_entrances';

export interface AbhyasTrackMeta {
  id: string;
  category: TrackCategoryId;
  name: string;
  shortName: string;
  badge: string;
  focusEn: string;
  focusHi: string;
  recommendedSubjects: string[];
}

export const ABHYAS_TRACK_CATEGORIES: Array<{
  id: TrackCategoryId;
  labelEn: string;
  labelHi: string;
  gradeTag: string;
}> = [
  {
    id: 'top_level_under10',
    labelEn: '⭐ Top Level — Under-10 National Exams',
    labelHi: '⭐ टॉप लेवल — 10वीं से नीचे राष्ट्रीय परीक्षाएँ',
    gradeTag: 'Class 6–10',
  },
  {
    id: 'foundation_6_10',
    labelEn: 'Class 6–10 Foundation, State & School Olympiads',
    labelHi: 'कक्षा 6–10 फाउंडेशन, राज्य व स्कूल ओलंपियाड',
    gradeTag: 'Class 6–10',
  },
  {
    id: 'boards_10_12',
    labelEn: 'Class 10–12 Science Boards (PCMB)',
    labelHi: 'कक्षा 10–12 साइंस बोर्ड (PCMB)',
    gradeTag: 'Class 10–12',
  },
  {
    id: 'competitive_entrances',
    labelEn: 'Competitive Science Entrances',
    labelHi: 'प्रतियोगी साइंस प्रवेश परीक्षाएँ',
    gradeTag: 'All-India',
  },
];

export const ABHYAS_TRACKS: AbhyasTrackMeta[] = [
  // ⭐ Top Level — Under-10 National Exams (Class 6–10)
  {
    id: 'navodaya_jnvst',
    category: 'top_level_under10',
    name: 'Navodaya JNVST',
    shortName: 'JNVST',
    badge: '🏫',
    focusEn: 'JNVST Class 6 & 9 — Mental Ability, Maths & Language',
    focusHi: 'JNVST कक्षा 6 व 9 — मानसिक योग्यता, गणित व भाषा',
    recommendedSubjects: ['mathematics', 'physics', 'chemistry', 'biology'],
  },
  {
    id: 'sainik_school',
    category: 'top_level_under10',
    name: 'Sainik School (AISSEE)',
    shortName: 'AISSEE',
    badge: '🛡️',
    focusEn: 'AISSEE Class 6 & 9 Maths, Science & Intelligence',
    focusHi: 'सैनिक स्कूल AISSEE कक्षा 6 व 9 गणित, साइंस व इंटेलिजेंस',
    recommendedSubjects: ['mathematics', 'physics', 'chemistry', 'biology'],
  },
  {
    id: 'rms_cet',
    category: 'top_level_under10',
    name: 'Rashtriya Military School',
    shortName: 'RMS CET',
    badge: '🎖️',
    focusEn: 'RMS CET Class 6 & 9 — English, Intelligence, Maths, GK & Science',
    focusHi: 'RMS CET कक्षा 6 व 9 — अंग्रेज़ी, इंटेलिजेंस, गणित, GK व साइंस',
    recommendedSubjects: ['mathematics', 'physics', 'chemistry', 'biology'],
  },
  {
    id: 'nmms_scholarship',
    category: 'top_level_under10',
    name: 'NMMS Scholarship',
    shortName: 'NMMS',
    badge: '🏅',
    focusEn: 'NMMS Class 8 — MAT & SAT, ₹12,000/year for Class 9–12',
    focusHi: 'NMMS कक्षा 8 — MAT व SAT, कक्षा 9–12 के लिए ₹12,000/साल',
    recommendedSubjects: ['mathematics', 'physics', 'chemistry', 'biology'],
  },
  {
    id: 'junior_olympiads',
    category: 'top_level_under10',
    name: 'NSEJS → IJSO (Junior Science)',
    shortName: 'NSEJS / IJSO',
    badge: '🌟',
    focusEn: 'NSEJS Class 8–10 (CBSE Class 10 level) → INJSO → IJSO pathway',
    focusHi: 'NSEJS कक्षा 8–10 → INJSO → IJSO जूनियर साइंस ओलंपियाड',
    recommendedSubjects: ['physics', 'chemistry', 'mathematics', 'biology'],
  },
  {
    id: 'ioqm_imo',
    category: 'top_level_under10',
    name: 'IOQM → INMO (Maths Olympiad)',
    shortName: 'IOQM / INMO',
    badge: '🧮',
    focusEn: 'IOQM Class 8–12 eligible → RMO → INMO → IMO pathway',
    focusHi: 'IOQM कक्षा 8–12 → RMO → INMO → IMO गणित ओलंपियाड',
    recommendedSubjects: ['mathematics'],
  },

  // Class 6–10 Foundation, State & School Olympiads
  {
    id: 'simultala',
    category: 'foundation_6_10',
    name: 'Simultala',
    shortName: 'Simultala',
    badge: '🏛️',
    focusEn: 'Simultala Awasiya Vidyalaya Entrance (Maths & Science)',
    focusHi: 'सिमुलतला आवासीय विद्यालय प्रवेश परीक्षा',
    recommendedSubjects: ['mathematics', 'physics', 'chemistry', 'biology'],
  },
  {
    id: 'amu_entrance',
    category: 'foundation_6_10',
    name: 'AMU Entrance',
    shortName: 'AMU',
    badge: '🎓',
    focusEn: 'AMU Class 6 / 9 / 11 Science & Maths',
    focusHi: 'AMU कक्षा 6 / 9 / 11 साइंस व गणित',
    recommendedSubjects: ['physics', 'chemistry', 'mathematics', 'biology'],
  },
  {
    id: 'jmi_entrance',
    category: 'foundation_6_10',
    name: 'JMI Entrance',
    shortName: 'JMI',
    badge: '📘',
    focusEn: 'Jamia Millia Islamia School Science Track',
    focusHi: 'जामिया मिलिया इस्लामिया साइंस ट्रैक',
    recommendedSubjects: ['physics', 'chemistry', 'mathematics', 'biology'],
  },
  {
    id: 'emrs_selection',
    category: 'foundation_6_10',
    name: 'EMRS Selection Test',
    shortName: 'EMRS',
    badge: '🌿',
    focusEn: 'Eklavya Model Residential School Class 6 & 9 selection (ST students)',
    focusHi: 'एकलव्य मॉडल आवासीय विद्यालय कक्षा 6 व 9 चयन परीक्षा',
    recommendedSubjects: ['mathematics', 'physics', 'chemistry', 'biology'],
  },
  {
    id: 'private_school_olympiads',
    category: 'foundation_6_10',
    name: 'School Olympiads (SOF etc.)',
    shortName: 'SOF / SilverZone',
    badge: '🥇',
    focusEn: 'SOF IMO/NSO/IEO/IGKO, SilverZone, Unified Council NSTSE, Kangaroo & Bebras (Class 1–10)',
    focusHi: 'SOF, SilverZone, Unified Council, Kangaroo व Bebras स्कूल ओलंपियाड',
    recommendedSubjects: ['physics', 'chemistry', 'mathematics', 'biology'],
  },

  // Class 10–12 Science Boards (PCMB)
  {
    id: 'bseb_science',
    category: 'boards_10_12',
    name: 'BSEB Science (PCMB)',
    shortName: 'BSEB',
    badge: '⚡',
    focusEn: 'Bihar Board Class 10–12 NCERT PCMB + 2011–2026 PYQs',
    focusHi: 'बिहार बोर्ड कक्षा 10–12 NCERT PCMB व PYQ',
    recommendedSubjects: ['physics', 'chemistry', 'mathematics', 'biology'],
  },
  {
    id: 'cbse_science',
    category: 'boards_10_12',
    name: 'CBSE Science (PCMB)',
    shortName: 'CBSE',
    badge: '📗',
    focusEn: 'CBSE Class 10–12 NCERT Concepts, Derivations & Case Studies',
    focusHi: 'CBSE कक्षा 10–12 NCERT कॉन्सेप्ट व केस स्टडी',
    recommendedSubjects: ['physics', 'chemistry', 'mathematics', 'biology'],
  },
  {
    id: 'icse_science',
    category: 'boards_10_12',
    name: 'ICSE / ISC Science',
    shortName: 'ICSE',
    badge: '📐',
    focusEn: 'ICSE / ISC Rigorous Physics, Chemistry, Maths & Bio',
    focusHi: 'ICSE / ISC भौतिकी, रसायन, गणित व जीव विज्ञान',
    recommendedSubjects: ['physics', 'chemistry', 'mathematics', 'biology'],
  },
  {
    id: 'state_boards_science',
    category: 'boards_10_12',
    name: 'State Boards (PCMB)',
    shortName: 'State Board',
    badge: '🗺️',
    focusEn: 'UP, MP, RBSE, JAC & State NCERT Science Boards',
    focusHi: 'राज्य बोर्ड NCERT साइंस (PCMB)',
    recommendedSubjects: ['physics', 'chemistry', 'mathematics', 'biology'],
  },

  // Competitive Science Entrances
  {
    id: 'neet_ug',
    category: 'competitive_entrances',
    name: 'NEET UG',
    shortName: 'NEET',
    badge: '🧬',
    focusEn: 'NCERT Line-by-Line Biology, Chemistry & Physics Drills',
    focusHi: 'NCERT बायोलॉजी, केमिस्ट्री व फ़िज़िक्स NEET अभ्यास',
    recommendedSubjects: ['biology', 'chemistry', 'physics'],
  },
  {
    id: 'jee_main_adv',
    category: 'competitive_entrances',
    name: 'JEE Main & Adv',
    shortName: 'JEE',
    badge: '⚛️',
    focusEn: 'High-Speed Physics, Chemistry & Mathematics Problem Sets',
    focusHi: 'फ़िज़िक्स, केमिस्ट्री व मैथ्स JEE प्रैक्टिस',
    recommendedSubjects: ['physics', 'chemistry', 'mathematics'],
  },
  {
    id: 'iiser_iat',
    category: 'competitive_entrances',
    name: 'IISER IAT',
    shortName: 'IISER IAT',
    badge: '🔬',
    focusEn: 'IISER Aptitude Test Pure PCMB Research-Grade Concepts',
    focusHi: 'IISER एप्टीट्यूड टेस्ट शुद्ध PCMB तैयारी',
    recommendedSubjects: ['physics', 'chemistry', 'mathematics', 'biology'],
  },
  {
    id: 'senior_olympiads',
    category: 'competitive_entrances',
    name: 'Senior Olympiads',
    shortName: 'NSEP / NSEC / NSEB',
    badge: '🏆',
    focusEn: 'NSEP, NSEC, NSEB, INPhO, INChO & INBO Deep Practice',
    focusHi: 'NSEP, NSEC, NSEB व सीनियर साइंस ओलंपियाड',
    recommendedSubjects: ['physics', 'chemistry', 'mathematics', 'biology'],
  },
  {
    id: 'board_neet_jee',
    category: 'competitive_entrances',
    name: 'Board + NEET/JEE (Dual)',
    shortName: 'BOARD+NEET/JEE',
    badge: '🔀',
    focusEn: 'Appearing students: Board (11–12) + NEET/JEE merged dashboard, syllabus, notes & revision',
    focusHi: 'Appearing students: बोर्ड (11–12) + NEET/JEE संयुक्त dashboard, syllabus, notes व revision',
    recommendedSubjects: ['physics', 'chemistry', 'mathematics', 'biology'],
  },
];

const ABHYAS_TRACK_KEY = 'abhyasos_target_track_v1';

export function loadSelectedTrackId(): string {
  try {
    const saved = (localStorage.getItem(ABHYAS_TRACK_KEY) || '').trim();
    if (saved && ABHYAS_TRACKS.some((t) => t.id === saved)) return saved;
  } catch {
    // ignore storage error
  }
  return 'bseb_science';
}

export function saveSelectedTrackId(trackId: string): string {
  const valid = ABHYAS_TRACKS.some((t) => t.id === trackId) ? trackId : 'bseb_science';
  try {
    localStorage.setItem(ABHYAS_TRACK_KEY, valid);
  } catch {
    // ignore storage error
  }
  return valid;
}

export function getTrackMetaById(trackId: string): AbhyasTrackMeta {
  return ABHYAS_TRACKS.find((t) => t.id === trackId) || ABHYAS_TRACKS.find((t) => t.id === 'bseb_science') || ABHYAS_TRACKS[0];
}
