import { esc } from './mathSanitizer';

export interface CoursePillOption {
  id: string;
  labelEn: string;
  labelHi: string;
  classLevel: string;
  board: 'BSEB' | 'CBSE';
  goalCategory: 'board' | 'competitive' | 'foundation';
  targetTrackId: string;
  stream?: 'pcmb' | 'pcm' | 'pcb';
  studyMedium?: 'hi' | 'en';
  activeLanguageSubject?: 'hindi' | 'urdu';
}

export interface CourseCategoryCard {
  id: string;
  titleEn: string;
  titleHi: string;
  icon: string;
  tintBg: string;
  accentColor: string;
  pills: CoursePillOption[];
}

export interface AllCourseAccordionGroup {
  id: string;
  titleEn: string;
  titleHi: string;
  subtitleEn: string;
  subtitleHi: string;
  items: CoursePillOption[];
}

export const COURSE_CATEGORY_CARDS: CourseCategoryCard[] = [
  {
    id: 'school_boards',
    titleEn: 'School Boards',
    titleHi: 'स्कूल बोर्ड (Class 6–12)',
    icon: '🎒',
    tintBg: 'rgba(245, 158, 11, 0.10)',
    accentColor: '#d97706',
    pills: [
      { id: 'c6_bseb', labelEn: 'Class 6', labelHi: 'कक्षा 6', classLevel: '6', board: 'BSEB', goalCategory: 'board', targetTrackId: 'bseb_foundation' },
      { id: 'c7_bseb', labelEn: 'Class 7', labelHi: 'कक्षा 7', classLevel: '7', board: 'BSEB', goalCategory: 'board', targetTrackId: 'bseb_foundation' },
      { id: 'c8_bseb', labelEn: 'Class 8', labelHi: 'कक्षा 8', classLevel: '8', board: 'BSEB', goalCategory: 'board', targetTrackId: 'bseb_foundation' },
      { id: 'c9_bseb', labelEn: 'Class 9', labelHi: 'कक्षा 9', classLevel: '9', board: 'BSEB', goalCategory: 'board', targetTrackId: 'bseb_foundation' },
      { id: 'c10_bseb', labelEn: 'Class 10', labelHi: 'कक्षा 10', classLevel: '10', board: 'BSEB', goalCategory: 'board', targetTrackId: 'bseb_matric' },
      { id: 'c11_bseb', labelEn: 'Class 11', labelHi: 'कक्षा 11', classLevel: '11', board: 'BSEB', goalCategory: 'board', targetTrackId: 'bseb_science' },
      { id: 'c12_bseb', labelEn: 'Class 12', labelHi: 'कक्षा 12', classLevel: '12', board: 'BSEB', goalCategory: 'board', targetTrackId: 'bseb_science' },
    ],
  },
  {
    id: 'class12_boards',
    titleEn: 'Class 12 Science & Boards',
    titleHi: 'कक्षा 12 विज्ञान व बोर्ड',
    icon: '📚',
    tintBg: 'rgba(37, 99, 235, 0.10)',
    accentColor: '#2563eb',
    pills: [
      { id: 'c12_bseb_sci', labelEn: 'BSEB 12th', labelHi: 'BSEB 12वीं', classLevel: '12', board: 'BSEB', goalCategory: 'board', targetTrackId: 'bseb_science', stream: 'pcmb' },
      { id: 'c12_cbse_sci', labelEn: 'CBSE 12th', labelHi: 'CBSE 12वीं', classLevel: '12', board: 'CBSE', goalCategory: 'board', targetTrackId: 'cbse_science', stream: 'pcmb' },
      { id: 'c12_pcm', labelEn: 'PCM', labelHi: 'PCM (गणित)', classLevel: '12', board: 'BSEB', goalCategory: 'board', targetTrackId: 'bseb_science', stream: 'pcm' },
      { id: 'c12_pcb', labelEn: 'PCB', labelHi: 'PCB (जीव विज्ञान)', classLevel: '12', board: 'BSEB', goalCategory: 'board', targetTrackId: 'bseb_science', stream: 'pcb' },
    ],
  },
  {
    id: 'neet_ug',
    titleEn: 'NEET (Medical)',
    titleHi: 'NEET UG (मेडिकल)',
    icon: '🧬',
    tintBg: 'rgba(16, 185, 129, 0.10)',
    accentColor: '#059669',
    pills: [
      { id: 'neet_11', labelEn: 'Class 11', labelHi: 'कक्षा 11', classLevel: '11', board: 'CBSE', goalCategory: 'competitive', targetTrackId: 'neet_ug', stream: 'pcb' },
      { id: 'neet_12', labelEn: 'Class 12', labelHi: 'कक्षा 12', classLevel: '12', board: 'CBSE', goalCategory: 'competitive', targetTrackId: 'neet_ug', stream: 'pcb' },
      { id: 'neet_drop', labelEn: 'Dropper', labelHi: 'ड्रॉपर / टारगेट', classLevel: '12', board: 'BSEB', goalCategory: 'competitive', targetTrackId: 'neet_ug', stream: 'pcb' },
    ],
  },
  {
    id: 'iit_jee',
    titleEn: 'IIT JEE (Main & Adv)',
    titleHi: 'IIT JEE (मेन व एडवांस्ड)',
    icon: '⚛️',
    tintBg: 'rgba(139, 92, 246, 0.10)',
    accentColor: '#7c3aed',
    pills: [
      { id: 'jee_11', labelEn: 'Class 11', labelHi: 'कक्षा 11', classLevel: '11', board: 'CBSE', goalCategory: 'competitive', targetTrackId: 'jee_main', stream: 'pcm' },
      { id: 'jee_12', labelEn: 'Class 12', labelHi: 'कक्षा 12', classLevel: '12', board: 'CBSE', goalCategory: 'competitive', targetTrackId: 'jee_main', stream: 'pcm' },
      { id: 'jee_drop', labelEn: 'Dropper', labelHi: 'ड्रॉपर / टारगेट', classLevel: '12', board: 'BSEB', goalCategory: 'competitive', targetTrackId: 'jee_main', stream: 'pcm' },
    ],
  },
  {
    id: 'class11_boards',
    titleEn: 'Class 11 (CBSE & BSEB)',
    titleHi: 'कक्षा 11 (CBSE व BSEB)',
    icon: '🧪',
    tintBg: 'rgba(14, 165, 233, 0.10)',
    accentColor: '#0284c7',
    pills: [
      { id: 'c11_cbse', labelEn: 'CBSE Class 11', labelHi: 'CBSE कक्षा 11', classLevel: '11', board: 'CBSE', goalCategory: 'board', targetTrackId: 'cbse_science', stream: 'pcmb' },
      { id: 'c11_bseb', labelEn: 'BSEB Class 11', labelHi: 'BSEB कक्षा 11', classLevel: '11', board: 'BSEB', goalCategory: 'board', targetTrackId: 'bseb_science', stream: 'pcmb' },
    ],
  },
  {
    id: 'iat_cuet',
    titleEn: 'IAT / IISER & CUET UG',
    titleHi: 'IAT / IISER व CUET UG',
    icon: '🎓',
    tintBg: 'rgba(236, 72, 153, 0.10)',
    accentColor: '#db2777',
    pills: [
      { id: 'iat_12', labelEn: 'IAT / IISER', labelHi: 'IAT / IISER', classLevel: '12', board: 'CBSE', goalCategory: 'competitive', targetTrackId: 'iat_iiser', stream: 'pcmb' },
      { id: 'cuet_12', labelEn: 'CUET UG', labelHi: 'CUET UG', classLevel: '12', board: 'CBSE', goalCategory: 'competitive', targetTrackId: 'cuet_ug', stream: 'pcmb' },
    ],
  },
  {
    id: 'under10_entrance',
    titleEn: 'Navodaya & Sainik (Under-10)',
    titleHi: 'नवोदय व सैनिक स्कूल',
    icon: '🏫',
    tintBg: 'rgba(20, 184, 166, 0.10)',
    accentColor: '#0d9488',
    pills: [
      { id: 'jnvst', labelEn: 'Navodaya JNVST', labelHi: 'नवोदय JNVST', classLevel: '6', board: 'CBSE', goalCategory: 'foundation', targetTrackId: 'navodaya_jnvst' },
      { id: 'sainik', labelEn: 'Sainik School', labelHi: 'सैनिक स्कूल', classLevel: '6', board: 'CBSE', goalCategory: 'foundation', targetTrackId: 'sainik_school' },
      { id: 'rms_cet', labelEn: 'RMS CET', labelHi: 'RMS CET', classLevel: '6', board: 'CBSE', goalCategory: 'foundation', targetTrackId: 'rms_cet' },
      { id: 'nmms', labelEn: 'NMMS', labelHi: 'NMMS छात्रवृत्ति', classLevel: '8', board: 'BSEB', goalCategory: 'foundation', targetTrackId: 'nmms_scholarship' },
      { id: 'simultala', labelEn: 'Simultala', labelHi: 'सिमुलतला', classLevel: '6', board: 'BSEB', goalCategory: 'foundation', targetTrackId: 'simultala' },
    ],
  },
  {
    id: 'olympiads_talent',
    titleEn: 'Olympiads & Entrance',
    titleHi: 'ओलंपियाड व प्रवेश परीक्षा',
    icon: '🏅',
    tintBg: 'rgba(234, 179, 8, 0.12)',
    accentColor: '#ca8a04',
    pills: [
      { id: 'jr_oly', labelEn: 'Junior Olympiads', labelHi: 'जूनियर ओलंपियाड', classLevel: '8', board: 'CBSE', goalCategory: 'foundation', targetTrackId: 'junior_olympiads' },
      { id: 'ioqm', labelEn: 'IOQM / IMO', labelHi: 'IOQM / IMO', classLevel: '10', board: 'CBSE', goalCategory: 'foundation', targetTrackId: 'ioqm_imo' },
      { id: 'amu', labelEn: 'AMU Entrance', labelHi: 'AMU प्रवेश', classLevel: '9', board: 'CBSE', goalCategory: 'foundation', targetTrackId: 'amu_entrance' },
      { id: 'jmi', labelEn: 'JMI Entrance', labelHi: 'JMI प्रवेश', classLevel: '9', board: 'CBSE', goalCategory: 'foundation', targetTrackId: 'jmi_entrance' },
    ],
  },
];

export const ALL_COURSES_ACCORDION: AllCourseAccordionGroup[] = [
  {
    id: 'acc_boards',
    titleEn: 'School Boards (Class 6 to 12)',
    titleHi: 'स्कूल बोर्ड (कक्षा 6 से 12)',
    subtitleEn: 'BSEB (Bihar Board), CBSE & NCERT Chapter-Wise Notes + Practice Bank',
    subtitleHi: 'BSEB (बिहार बोर्ड), CBSE व NCERT अध्यायवार नोट्स + प्रैक्टिस बैंक',
    items: COURSE_CATEGORY_CARDS[0].pills.concat(COURSE_CATEGORY_CARDS[1].pills, COURSE_CATEGORY_CARDS[4].pills),
  },
  {
    id: 'acc_competitive',
    titleEn: 'Competitive Exams',
    titleHi: 'प्रतियोगी परीक्षाएँ (NEET / JEE / IAT / CUET)',
    subtitleEn: 'NEET UG, IIT JEE Main & Adv, IAT / IISER, CUET UG',
    subtitleHi: 'NEET UG, IIT JEE मेन, IAT / IISER, CUET UG',
    items: COURSE_CATEGORY_CARDS[2].pills.concat(COURSE_CATEGORY_CARDS[3].pills, COURSE_CATEGORY_CARDS[5].pills),
  },
  {
    id: 'acc_under10',
    titleEn: 'School Preparation & Foundation (Under-10)',
    titleHi: 'फाउंडेशन व स्कूल प्रवेश परीक्षाएँ',
    subtitleEn: 'Navodaya JNVST, Sainik School, RMS CET, NMMS, Simultala, AMU/JMI, Olympiads',
    subtitleHi: 'नवोदय, सैनिक स्कूल, RMS, NMMS, सिमुलतला, AMU/JMI, ओलंपियाड',
    items: COURSE_CATEGORY_CARDS[6].pills.concat(COURSE_CATEGORY_CARDS[7].pills),
  },
  {
    id: 'acc_medium',
    titleEn: 'Language & Medium Tracks',
    titleHi: 'भाषा व माध्यम (हिंदी / English / اردو)',
    subtitleEn: 'Switch study medium or language track (Hindi / Urdu) for your current class',
    subtitleHi: 'अपनी कक्षा के लिए हिंदी, English या उर्दू माध्यम चुनें',
    items: [
      { id: 'med_hi', labelEn: 'Hindi Medium', labelHi: 'हिंदी माध्यम', classLevel: '', board: 'BSEB', goalCategory: 'board', targetTrackId: '', studyMedium: 'hi', activeLanguageSubject: 'hindi' },
      { id: 'med_en', labelEn: 'English Medium', labelHi: 'English Medium', classLevel: '', board: 'CBSE', goalCategory: 'board', targetTrackId: '', studyMedium: 'en', activeLanguageSubject: 'hindi' },
      { id: 'med_ur', labelEn: 'Urdu Track (اردو)', labelHi: 'उर्दू ट्रैक (اردو)', classLevel: '', board: 'BSEB', goalCategory: 'board', targetTrackId: '', studyMedium: 'hi', activeLanguageSubject: 'urdu' },
    ],
  },
];

export function renderCourseProfileChangerHtml(opts: {
  isEn: boolean;
  activeClassLevel: string;
  activeBoard: string;
  activeTrackId: string;
  activeStream?: string;
  showAllCourses?: boolean;
}): string {
  const { isEn, activeClassLevel, activeBoard, activeTrackId, activeStream, showAllCourses } = opts;
  const isPillActive = (p: CoursePillOption): boolean => {
    if (p.studyMedium) return false;
    const sameClass = !p.classLevel || String(p.classLevel) === String(activeClassLevel);
    const sameBoard = !p.board || p.board === activeBoard;
    const sameTrack = !p.targetTrackId || p.targetTrackId === activeTrackId;
    const sameStream = !p.stream || p.stream === activeStream;
    return sameClass && sameBoard && sameTrack && sameStream;
  };

  return `
    <div class="course-changer-wrap">
      <div class="course-changer-head">
        <div>
          <div class="course-changer-title">🎯 ${esc(isEn ? 'Exam Categories & Class Changer' : 'परीक्षा श्रेणी व कक्षा चुनें')}</div>
          <div class="course-changer-sub">${esc(isEn ? 'Pick your exact Class, Board, or Entrance Track to switch notes, mock tests & syllabus' : 'अपनी कक्षा, बोर्ड या प्रवेश परीक्षा चुनें — नोट्स व टेस्ट तुरंत अपडेट होंगे')}</div>
        </div>
        <button type="button" class="btn btn-sm" data-course-toggle-all="1">
          ${showAllCourses ? (isEn ? 'Grid View' : 'ग्रिड व्यू') : (isEn ? 'All Courses ▾' : 'सभी कोर्स ▾')}
        </button>
      </div>
      ${
        showAllCourses
          ? `<div class="course-accordion-list">
              ${ALL_COURSES_ACCORDION.map(
                (grp, idx) => `
                  <details class="course-accordion-item" ${idx === 0 ? 'open' : ''}>
                    <summary class="course-accordion-summary">
                      <div>
                        <div class="course-acc-title">${esc(isEn ? grp.titleEn : grp.titleHi)}</div>
                        <div class="course-acc-sub">${esc(isEn ? grp.subtitleEn : grp.subtitleHi)}</div>
                      </div>
                      <span class="course-acc-chev">▾</span>
                    </summary>
                    <div class="course-pill-row">
                      ${grp.items
                        .map(
                          (p) => `<button type="button" class="course-pill-btn ${isPillActive(p) ? 'active' : ''}"
                            data-course-pick="${esc(p.id)}"
                            data-course-class="${esc(p.classLevel)}"
                            data-course-board="${esc(p.board)}"
                            data-course-goal="${esc(p.goalCategory)}"
                            data-course-track="${esc(p.targetTrackId)}"
                            data-course-stream="${esc(p.stream || '')}"
                            data-course-medium="${esc(p.studyMedium || '')}"
                            data-course-lang="${esc(p.activeLanguageSubject || '')}">
                            ${esc(isEn ? p.labelEn : p.labelHi)}
                          </button>`,
                        )
                        .join('')}
                    </div>
                  </details>
                `,
              ).join('')}
            </div>`
          : `<div class="course-cat-grid">
              ${COURSE_CATEGORY_CARDS.map(
                (cat) => `
                  <div class="course-cat-card" style="--cat-tint:${cat.tintBg};--cat-accent:${cat.accentColor};">
                    <div class="course-cat-top">
                      <div style="min-width:0;flex:1;">
                        <div class="course-cat-title">${esc(isEn ? cat.titleEn : cat.titleHi)}</div>
                        <div class="course-pill-row">
                          ${cat.pills
                            .map(
                              (p) => `<button type="button" class="course-pill-btn ${isPillActive(p) ? 'active' : ''}"
                                data-course-pick="${esc(p.id)}"
                                data-course-class="${esc(p.classLevel)}"
                                data-course-board="${esc(p.board)}"
                                data-course-goal="${esc(p.goalCategory)}"
                                data-course-track="${esc(p.targetTrackId)}"
                                data-course-stream="${esc(p.stream || '')}">
                                ${esc(isEn ? p.labelEn : p.labelHi)}
                              </button>`,
                            )
                            .join('')}
                        </div>
                      </div>
                      <div class="course-cat-ico" aria-hidden="true">${cat.icon}</div>
                    </div>
                  </div>
                `,
              ).join('')}
            </div>`
      }
    </div>
  `;
}

export type InfoPageId = 'privacy' | 'about' | 'terms' | 'cookies' | 'robots' | 'contact';

export interface InfoPageDef {
  id: InfoPageId;
  labelEn: string;
  labelHi: string;
  icon: string;
  bodyHtmlEn: string;
  bodyHtmlHi: string;
}

export const IN_APP_INFO_PAGES: InfoPageDef[] = [
  {
    id: 'privacy',
    labelEn: 'Privacy Policy',
    labelHi: 'गोपनीयता नीति',
    icon: '🔒',
    bodyHtmlEn: `
      <h3>Privacy Policy — AbhyasOS</h3>
      <p>AbhyasOS is built as an offline-first study operating system. Your chapter progress, bookmarks, flashcards, and analytics stay on your device unless you choose to sign in for cloud sync.</p>
      <ul>
        <li><strong>Account Data:</strong> When you sign in with Google, only your name, email, UID, and selected study profile (class/board/district) are used for vault sync.</li>
        <li><strong>Zero-PII Leaderboard:</strong> The public Topper Showcase displays only display name, district/state, accuracy %, and streak days — never email, phone, or private vault keys.</li>
        <li><strong>Permissions:</strong> Camera/Gallery is used only if you trigger OCR/diagram capture; Accessibility Focus Shield is strictly opt-in.</li>
        <li><strong>Third-Party SDKs (Zero Ads):</strong> Uses Firebase (Auth/Firestore/AppCheck) for cloud sync and on-device ML Kit/Tesseract/Pdfium. No advertising or tracking SDKs.</li>
        <li><strong>Student Age Consent:</strong> Students under 18 should use cloud sync with parent/guardian permission; offline study requires no account.</li>
        <li><strong>Data Deletion:</strong> Request full cloud/account deletion anytime at <a href="mailto:admin.abhyasos@gmail.com">admin.abhyasos@gmail.com</a> or clear local data from Settings.</li>
      </ul>
    `,
    bodyHtmlHi: `
      <h3>गोपनीयता नीति — AbhyasOS</h3>
      <p>AbhyasOS एक ऑफ़लाइन-फ़र्स्ट स्टडी प्लेटफ़ॉर्म है। आपकी प्रगति, बुकमार्क और फ़्लैशकार्ड आपके डिवाइस पर सुरक्षित रहते हैं।</p>
      <ul>
        <li><strong>खाता डेटा:</strong> Google साइन-इन करने पर केवल नाम, ईमेल, UID और चुना गया कोर्स/कक्षा क्लाउड सिंक के लिए उपयोग होता है।</li>
        <li><strong>Zero-PII लीडरबोर्ड:</strong> पब्लिक टॉपर लीडरबोर्ड में केवल नाम, ज़िला/राज्य, प्रतिशत व स्ट्रीक दिखती है — ईमेल या फ़ोन नंबर कभी नहीं।</li>
        <li><strong>आयु सहमति व डेटा विलोपन:</strong> 18 वर्ष से कम उम्र के छात्र अभिभावक की अनुमति से ही क्लाउड सिंक का उपयोग करें। डेटा हटाने के लिए <a href="mailto:admin.abhyasos@gmail.com">admin.abhyasos@gmail.com</a> पर ईमेल करें।</li>
      </ul>
    `,
  },
  {
    id: 'about',
    labelEn: 'About Us',
    labelHi: 'हमारे बारे में',
    icon: 'ℹ️',
    bodyHtmlEn: `
      <h3>About AbhyasOS</h3>
      <p>AbhyasOS (Science &amp; Entrance Operating System) provides bilingual (Hindi, English, Urdu) NCERT &amp; State Board notes, timed CBT mock tests, flashcards, and formula sheets for Class 6–12, NEET, JEE, IAT/IISER, CUET, and Under-10 Foundation exams.</p>
      <ul>
        <li><strong>56+ Subject Banks:</strong> Structured Class 6–12 notes and NCERT line-by-line practice banks.</li>
        <li><strong>Offline-Ready:</strong> Bundled offline assets + verified OTA updates.</li>
      </ul>
    `,
    bodyHtmlHi: `
      <h3>AbhyasOS के बारे में</h3>
      <p>AbhyasOS कक्षा 6 से 12 (BSEB/CBSE), NEET, JEE, IAT/IISER, CUET और नवोदय/सैनिक स्कूल जैसी परीक्षाओं के लिए हिंदी, अंग्रेज़ी और उर्दू में ऑफ़लाइन नोट्स व CBT मॉक टेस्ट प्रदान करता है।</p>
    `,
  },
  {
    id: 'terms',
    labelEn: 'Terms & Disclaimer',
    labelHi: 'नियम व अस्वीकरण',
    icon: '📜',
    bodyHtmlEn: `
      <h3>Terms of Use &amp; Academic Disclaimer</h3>
      <ul>
        <li><strong>Educational Use:</strong> Notes, model papers, and PYQ-pattern practice banks are strictly for personal exam preparation.</li>
        <li><strong>Independent Platform:</strong> AbhyasOS is not officially affiliated with BSEB, CBSE, NTA, or NCERT. Always verify official dates on respective board websites.</li>
        <li><strong>Fair Play:</strong> Automated scraping or score manipulation on leaderboards is prohibited.</li>
      </ul>
    `,
    bodyHtmlHi: `
      <h3>उपयोग की शर्तें व अस्वीकरण</h3>
      <ul>
        <li><strong>शैक्षणिक उपयोग:</strong> सभी नोट्स, मॉडल पेपर व टेस्ट केवल छात्रों की तैयारी के लिए हैं।</li>
        <li><strong>स्वतंत्र प्लेटफ़ॉर्म:</strong> AbhyasOS किसी सरकारी बोर्ड (BSEB/CBSE/NTA/NCERT) से आधिकारिक रूप से संबद्ध नहीं है।</li>
      </ul>
    `,
  },
  {
    id: 'cookies',
    labelEn: 'Cookies & Refund',
    labelHi: 'कुकी व रिफंड',
    icon: '🍪',
    bodyHtmlEn: `
      <h3>Cookie, Storage &amp; Refund Policy</h3>
      <ul>
        <li><strong>Essential Storage Only:</strong> AbhyasOS uses browser <code>localStorage</code> / <code>IndexedDB</code> strictly to save study progress, theme preferences, and sign-in sessions. No ad or cross-site tracking cookies are used.</li>
        <li><strong>100% Free &amp; No Hidden Fees:</strong> AbhyasOS has no paid subscriptions, in-app purchases, or hidden fees, so no payment charges or refunds apply.</li>
        <li><strong>No Marketing Emails:</strong> We do not send promotional newsletters; transactional OTP/auth emails are sent only when requested by you.</li>
      </ul>
    `,
    bodyHtmlHi: `
      <h3>कुकी, स्टोरेज व रिफंड नीति</h3>
      <ul>
        <li><strong>केवल आवश्यक स्टोरेज:</strong> अध्ययन प्रगति और थीम सहेजने के लिए केवल आवश्यक <code>localStorage</code> का उपयोग होता है — कोई विज्ञापन ट्रैकिंग कुकी नहीं।</li>
        <li><strong>100% निःशुल्क:</strong> कोई छिपा शुल्क या पेड सब्सक्रिप्शन नहीं है, इसलिए कोई भुगतान या रिफंड लागू नहीं होता।</li>
      </ul>
    `,
  },
  {
    id: 'robots',
    labelEn: 'robots.txt & Sitemap',
    labelHi: 'robots.txt व नीति',
    icon: '🤖',
    bodyHtmlEn: `
      <h3>Crawler &amp; Indexing Policy (<code>/robots.txt</code>)</h3>
      <pre style="background:rgba(15,23,42,0.75);color:#e2e8f0;padding:12px;border-radius:10px;overflow:auto;font-size:12px;">User-agent: *
Allow: /
Allow: /privacy-policy.html
Allow: /about-us.html
Allow: /terms.html

Disallow: /api/
Disallow: /notes_data/practice_bank/</pre>
    `,
    bodyHtmlHi: `
      <h3>क्रॉलर नीति (<code>/robots.txt</code>)</h3>
      <pre style="background:rgba(15,23,42,0.75);color:#e2e8f0;padding:12px;border-radius:10px;overflow:auto;font-size:12px;">User-agent: *
Allow: /
Allow: /privacy-policy.html
Allow: /about-us.html
Allow: /terms.html

Disallow: /api/
Disallow: /notes_data/practice_bank/</pre>
    `,
  },
  {
    id: 'contact',
    labelEn: 'Contact & Support',
    labelHi: 'संपर्क व सहायता',
    icon: '💬',
    bodyHtmlEn: `
      <h3>Support, Publisher &amp; Data Deletion</h3>
      <p><strong>Publisher:</strong> AbhyasOS Education · Bihar, India</p>
      <p><strong>Email:</strong> <a href="mailto:admin.abhyasos@gmail.com">admin.abhyasos@gmail.com</a></p>
      <p>For syllabus corrections, account/data deletion requests, or bug reports, email us or use the in-app Help / Crash Diagnostics in Settings.</p>
    `,
    bodyHtmlHi: `
      <h3>संपर्क, प्रकाशक व डेटा विलोपन</h3>
      <p><strong>प्रकाशक:</strong> AbhyasOS Education · बिहार, भारत</p>
      <p><strong>ईमेल:</strong> <a href="mailto:admin.abhyasos@gmail.com">admin.abhyasos@gmail.com</a></p>
      <p>नोट्स में सुधार, खाता हटाने या तकनीकी सहायता के लिए ईमेल करें या ऐप सेटिंग्स में मौजूद सहायता विकल्प का उपयोग करें।</p>
    `,
  },
];

export function renderInfoPagesModalHtml(activePageId: InfoPageId, isEn: boolean): string {
  const active = IN_APP_INFO_PAGES.find((p) => p.id === activePageId) || IN_APP_INFO_PAGES[0];
  return `
    <div class="info-pages-tabs" role="tablist">
      ${IN_APP_INFO_PAGES.map(
        (pg) => `<button type="button" role="tab" class="info-page-tab ${pg.id === active.id ? 'active' : ''}" data-info-page-tab="${pg.id}">
          ${pg.icon} ${esc(isEn ? pg.labelEn : pg.labelHi)}
        </button>`,
      ).join('')}
    </div>
    <div class="info-page-body">
      ${isEn ? active.bodyHtmlEn : active.bodyHtmlHi}
    </div>
  `;
}
