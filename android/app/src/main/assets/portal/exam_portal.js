(function () {
  const params = new URLSearchParams(window.location.search);
  const MODE = params.get('mode') || 'dashboard';
  const STORAGE_KEY = 'bseb_notes_studio_analytics_v2';

  let rawSubjectsIndex = [];
  let subjectsIndex = [];
  let modelPapers = [];
  const practiceExtraBank = new Map();
  const subjectChapterCache = new Map();
  let practiceSetsCatalogCache = null;

  let analytics = loadAnalytics();
  let studyMedium = (window.AndroidBridge && window.AndroidBridge.getStudyMedium && window.AndroidBridge.getStudyMedium() === 'en') ? 'en' : 'hi';
  let activeLanguageSubject = (window.AndroidBridge && window.AndroidBridge.getActiveLanguageSubject && window.AndroidBridge.getActiveLanguageSubject() === 'urdu') ? 'urdu' : 'hindi';
  let enabledSubjectsSet = null;
  try {
    if (window.AndroidBridge && window.AndroidBridge.getEnabledSubjectsJson) {
      const parsedSubs = JSON.parse(window.AndroidBridge.getEnabledSubjectsJson() || '[]');
      if (Array.isArray(parsedSubs) && parsedSubs.length > 0) enabledSubjectsSet = new Set(parsedSubs);
    }
  } catch (e) {}
  const configuredPracticeMode = window.AndroidBridge && window.AndroidBridge.getDefaultPracticeMode
    ? window.AndroidBridge.getDefaultPracticeMode()
    : 'timed';

  function isSubjectEnabled(subjectId) {
    if (enabledSubjectsSet && enabledSubjectsSet.size > 0) {
      return enabledSubjectsSet.has(subjectId);
    }
    if (subjectId === 'hindi') return activeLanguageSubject === 'hindi';
    if (subjectId === 'urdu') return activeLanguageSubject === 'urdu';
    return true;
  }

  function t(en, hi) {
    return studyMedium === 'en' ? en : hi;
  }

  function supportsMediumToggle(subjectId) {
    return subjectId === 'biology' || subjectId === 'physics' || subjectId === 'chemistry' || subjectId === 'mathematics';
  }

  function useEnglishFor(subjectId) {
    return studyMedium === 'en' && supportsMediumToggle(subjectId);
  }

  function formatSubjectName(s) {
    if (!s) return '';
    if (s.id === 'urdu') return studyMedium === 'en' ? 'Urdu' : 'उर्दू';
    if (studyMedium === 'en') return `${s.nameEnglish} (${s.nameHindi})`;
    return `${s.nameHindi} (${s.nameEnglish})`;
  }

  function subjectShortLabel(s) {
    if (!s) return '';
    if (s.id === 'urdu') return studyMedium === 'en' ? 'Urdu' : 'उर्दू';
    return studyMedium === 'en' ? s.nameEnglish : s.nameHindi;
  }

  const BSEB_2027_TIMETABLE = [
    { subjectId: 'biology', labelHi: 'जीव विज्ञान', labelEn: 'Biology', examIso: '2027-02-02T09:30:00+05:30', dateHi: '2 फरवरी 2027 · 09:30 AM', dateEn: 'Feb 2, 2027 · 09:30 AM' },
    { subjectId: 'mathematics', labelHi: 'गणित', labelEn: 'Mathematics', examIso: '2027-02-03T09:30:00+05:30', dateHi: '3 फरवरी 2027 · 09:30 AM', dateEn: 'Feb 3, 2027 · 09:30 AM' },
    { subjectId: 'physics', labelHi: 'भौतिकी', labelEn: 'Physics', examIso: '2027-02-04T09:30:00+05:30', dateHi: '4 फरवरी 2027 · 09:30 AM', dateEn: 'Feb 4, 2027 · 09:30 AM' },
    { subjectId: 'english', labelHi: 'अंग्रेजी', labelEn: 'English', examIso: '2027-02-05T09:30:00+05:30', dateHi: '5 फरवरी 2027 · 09:30 AM', dateEn: 'Feb 5, 2027 · 09:30 AM' },
    { subjectId: 'chemistry', labelHi: 'रसायन विज्ञान', labelEn: 'Chemistry', examIso: '2027-02-06T09:30:00+05:30', dateHi: '6 फरवरी 2027 · 09:30 AM', dateEn: 'Feb 6, 2027 · 09:30 AM' },
    { subjectId: 'hindi', labelHi: 'हिंदी', labelEn: 'Hindi', examIso: '2027-02-08T09:30:00+05:30', dateHi: '8 फरवरी 2027 · 09:30 AM', dateEn: 'Feb 8, 2027 · 09:30 AM' },
    { subjectId: 'urdu', labelHi: 'उर्दू', labelEn: 'Urdu', examIso: '2027-02-09T09:30:00+05:30', dateHi: '9 फरवरी 2027 · 09:30 AM', dateEn: 'Feb 9, 2027 · 09:30 AM' }
  ];
  let countdownSubjectId = 'biology';
  let omrDrawerOpen = false;
  let omrFilterPortal = 'all';
  let qrDiagramIdx = 0;
  let qrDiagramMode = 'explore';
  const qrDiagramRevealed = {};
  const qrDiagramActivePin = {};
  const qrDiagramMatchSelectedPin = {};
  const qrDiagramMatchSelectedLabel = {};
  const qrDiagramMatchLastMatched = {};
  const qrDiagramMatchMatched = {};
  const qrDiagramMatchWrong = {};
  const qrDiagramMatchMistakes = {};
  const qrDiagramQuizState = {};
  let portalQrDelegatedBound = false;
  let portalDiagWrongTimer = null;
  let portalMatchWrongTimer = null;
  let qrDueIdx = 0;
  let qrDueFlipped = false;
  const autoGradeFeedback = {};
  const autoGradeDetails = {};
  const webOcrPreviews = {};
  const ACTIVE_STUDY_DATES_KEY = 'bseb_active_study_dates_v1';

  function evaluateBsebChoicePortal(answeredMap, choiceCap) {
    const attemptedIndices = Object.keys(answeredMap || {})
      .map(Number)
      .filter(n => Number.isFinite(n) && answeredMap[n] !== undefined && answeredMap[n] !== null)
      .sort((a, b) => a - b);
    const countedSet = new Set();
    const ignoredSet = new Set();
    const rankByIndex = {};
    attemptedIndices.forEach((qi, pos) => {
      rankByIndex[qi] = pos + 1;
      if (pos < choiceCap) countedSet.add(qi);
      else ignoredSet.add(qi);
    });
    return {
      attemptedIndices,
      countedSet,
      ignoredSet,
      rankByIndex,
      attemptedCount: attemptedIndices.length,
      countedCount: countedSet.size,
      excessCount: ignoredSet.size
    };
  }

  const ONE_DAY_MS_PORTAL = 24 * 60 * 60 * 1000;
  function scheduleSpacedPortal(prev, outcome, meta) {
    const now = Date.now();
    const prevInt = (prev && typeof prev.intervalDays === 'number') ? prev.intervalDays : ((prev && prev.status === 'known') ? 1 : 0);
    let nextInt = 1;
    let nextAt = now;
    if (outcome === 'revise') {
      nextInt = 1;
      nextAt = now;
    } else {
      nextInt = prevInt < 1 ? 1 : (prevInt < 3 ? 3 : 7);
      nextAt = now + nextInt * ONE_DAY_MS_PORTAL;
    }
    return Object.assign({}, prev || {}, meta || {}, {
      status: outcome,
      count: ((prev && prev.count) || 0) + 1,
      updatedAt: now,
      intervalDays: nextInt,
      nextReviewAt: nextAt
    });
  }

  function isSpacedDuePortal(entry) {
    if (!entry) return false;
    if (entry.status === 'revise') return true;
    if (typeof entry.nextReviewAt === 'number') return entry.nextReviewAt <= Date.now();
    return (Date.now() - (entry.updatedAt || 0)) / ONE_DAY_MS_PORTAL >= 3;
  }

  function getDailyProgressPortal() {
    const todayKey = getTodayLocalIsoPortal();
    if (!quickRev.dailyProgress || quickRev.dailyProgress.date !== todayKey) {
      quickRev.dailyProgress = { date: todayKey, chaptersDone: [], cardsReviewed: 0, testsDone: 0 };
    }
    return quickRev.dailyProgress;
  }

  function buildDueQueuePortal() {
    const out = [];
    const seen = new Set();
    const cm = quickRev.cardMastery || {};
    Object.keys(cm).forEach(cid => {
      const entry = cm[cid];
      if (!isSpacedDuePortal(entry) || seen.has(cid)) return;
      if (entry.front && entry.back) {
        seen.add(cid);
        out.push({
          id: cid,
          kind: 'card',
          subjectId: entry.subjectId || qrSubjectId || 'biology',
          chapterId: entry.chapterId || 1,
          tag: entry.tag || ('Spaced Recall (' + (entry.intervalDays || 1) + 'd)'),
          front: entry.front,
          back: entry.back,
          topic: entry.topic || '',
          intervalDays: entry.intervalDays || 0
        });
      }
    });
    (quickRev.mistakes || []).forEach(mk => {
      const k = 'mk_' + mk.id;
      if (seen.has(k)) return;
      seen.add(k);
      const useEnM = useEnglishFor(mk.subjectId);
      const opts = mcqOptionsList(mk, useEnM);
      out.push({
        id: mk.id,
        kind: 'mistake',
        subjectId: mk.subjectId,
        chapterId: mk.chapterId || 1,
        tag: t('Missed in Test · Ch ' + (mk.chapterId || 1), 'टेस्ट में गलत · Ch ' + (mk.chapterId || 1)),
        front: mcqQuestionText(mk, useEnM),
        back: '✓ ' + (opts[Number(mk.correctIndex) || 0] || '') + (mcqExplanationText(mk, useEnM) ? (' — ' + mcqExplanationText(mk, useEnM)) : ''),
        topic: '',
        intervalDays: 0
      });
    });
    return out;
  }

  const CURATED_DIAGRAMS_PORTAL = [
    { id: 'cur_bio_embryo_sac', subjectId: 'biology', chapterId: 2, title: 'परिपक्व भ्रूणकोष (Embryo Sac)', titleEn: 'Mature Embryo Sac (7-Celled, 8-Nucleate)', curated: true, svgRaw: '<svg viewBox="0 0 600 290" xmlns="http://www.w3.org/2000/svg"><rect width="600" height="290" fill="#f8fafc" rx="10"/><text x="300" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="#0f4c5c">Mature Embryo Sac (Monosporic 8-Nucleate)</text><ellipse cx="300" cy="155" rx="92" ry="112" fill="#ecfdf5" stroke="#0f766e" stroke-width="2.5"/><circle cx="268" cy="76" r="15" fill="#d1fae5" stroke="#047857" stroke-width="1.6"/><circle cx="300" cy="68" r="15" fill="#d1fae5" stroke="#047857" stroke-width="1.6"/><circle cx="332" cy="76" r="15" fill="#d1fae5" stroke="#047857" stroke-width="1.6"/><line x1="348" y1="74" x2="432" y2="62" stroke="#334155" stroke-width="1.3"/><text x="438" y="66" font-size="12" font-weight="600" fill="#0f172a">Antipodal Cells (3)</text><line x1="208" y1="62" x2="250" y2="68" stroke="#334155" stroke-width="1.3"/><text x="72" y="66" font-size="12" font-weight="600" fill="#0f172a">Chalazal End</text><circle cx="288" cy="150" r="11" fill="#fde68a" stroke="#b45309" stroke-width="1.6"/><circle cx="312" cy="150" r="11" fill="#fde68a" stroke="#b45309" stroke-width="1.6"/><line x1="326" y1="150" x2="432" y2="142" stroke="#334155" stroke-width="1.3"/><text x="438" y="146" font-size="12" font-weight="600" fill="#0f172a">Polar Nuclei (2)</text><line x1="208" y1="145" x2="242" y2="145" stroke="#334155" stroke-width="1.3"/><text x="72" y="149" font-size="12" font-weight="600" fill="#0f172a">Central Cell</text><circle cx="300" cy="204" r="17" fill="#fecdd3" stroke="#be123c" stroke-width="1.8"/><ellipse cx="268" cy="226" rx="16" ry="20" fill="#dbeafe" stroke="#1d4ed8" stroke-width="1.6"/><ellipse cx="332" cy="226" rx="16" ry="20" fill="#dbeafe" stroke="#1d4ed8" stroke-width="1.6"/><line x1="318" y1="204" x2="432" y2="196" stroke="#334155" stroke-width="1.3"/><text x="438" y="200" font-size="12" font-weight="600" fill="#0f172a">Egg Cell</text><line x1="348" y1="228" x2="432" y2="236" stroke="#334155" stroke-width="1.3"/><text x="438" y="240" font-size="12" font-weight="600" fill="#0f172a">Synergids (2)</text><line x1="262" y1="250" x2="180" y2="252" stroke="#334155" stroke-width="1.3"/><text x="44" y="256" font-size="12" font-weight="600" fill="#0f172a">Filiform Apparatus</text><line x1="208" y1="215" x2="250" y2="220" stroke="#334155" stroke-width="1.3"/><text x="64" y="218" font-size="12" font-weight="600" fill="#0f172a">Micropylar End</text></svg>' },
    { id: 'cur_bio_sperm', subjectId: 'biology', chapterId: 3, title: 'मानव शुक्राणु (Human Sperm)', titleEn: 'Structure of Human Sperm', curated: true, svgRaw: '<svg viewBox="0 0 600 240" xmlns="http://www.w3.org/2000/svg"><rect width="600" height="240" fill="#f8fafc" rx="10"/><text x="300" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="#0f4c5c">Structure of Human Sperm</text><path d="M90,120 C90,94 142,88 175,104 L175,136 C142,152 90,146 90,120 Z" fill="#fef3c7" stroke="#0f766e" stroke-width="2.2"/><path d="M90,120 C90,104 108,96 122,98 L122,142 C108,144 90,136 90,120 Z" fill="#fda4af" stroke="#be123c" stroke-width="1.8"/><ellipse cx="148" cy="120" rx="22" ry="15" fill="#93c5fd" stroke="#1d4ed8" stroke-width="1.6"/><rect x="175" y="109" width="22" height="22" fill="#e2e8f0" stroke="#475569" stroke-width="1.6"/><rect x="197" y="105" width="96" height="30" rx="6" fill="#dcfce7" stroke="#15803d" stroke-width="1.8"/><path d="M293,120 Q360,96 420,122 T545,118" fill="none" stroke="#0f766e" stroke-width="4" stroke-linecap="round"/><text x="26" y="56" font-size="12" font-weight="600" fill="#0f172a">Acrosome</text><text x="150" y="56" font-size="12" font-weight="600" fill="#0f172a">Haploid Nucleus</text><text x="108" y="200" font-size="12" font-weight="600" fill="#0f172a">Neck (Centriole)</text><text x="278" y="56" font-size="12" font-weight="600" fill="#0f172a">Middle Piece (Mitochondria)</text><text x="430" y="194" font-size="12" font-weight="600" fill="#0f172a">Tail (Flagellum)</text></svg>' },
    { id: 'cur_bio_dna_fork', subjectId: 'biology', chapterId: 6, title: 'DNA प्रतिकृति द्विशाख (DNA Fork)', titleEn: 'DNA Replication Fork', curated: true, svgRaw: '<svg viewBox="0 0 600 265" xmlns="http://www.w3.org/2000/svg"><rect width="600" height="265" fill="#f8fafc" rx="10"/><text x="300" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="#0f4c5c">DNA Replication Fork</text><path d="M286,44 L286,115 L175,225" fill="none" stroke="#1d4ed8" stroke-width="4"/><path d="M314,44 L314,115 L425,225" fill="none" stroke="#1d4ed8" stroke-width="4"/><polygon points="300,104 282,128 318,128" fill="#fde047" stroke="#a16207" stroke-width="1.8"/><path d="M276,125 L196,205" fill="none" stroke="#dc2626" stroke-width="3.2"/><path d="M324,132 L348,156 M358,166 L382,190 M392,200 L414,222" fill="none" stroke="#dc2626" stroke-width="3.2"/><text x="424" y="70" font-size="12" font-weight="600" fill="#0f172a">Parental DNA Helix</text><text x="38" y="100" font-size="12" font-weight="600" fill="#0f172a">Helicase Enzyme</text><text x="18" y="168" font-size="12" font-weight="600" fill="#0f172a">Continuous (Leading)</text><text x="444" y="166" font-size="12" font-weight="600" fill="#0f172a">Okazaki Fragments</text><text x="448" y="222" font-size="12" font-weight="600" fill="#0f172a">DNA Ligase Joins</text></svg>' },
    { id: 'cur_phy_pn_junction', subjectId: 'physics', chapterId: 14, title: 'p-n संधि डायोड (p-n Junction)', titleEn: 'p-n Junction Diode & Depletion Layer', curated: true, svgRaw: '<svg viewBox="0 0 600 245" xmlns="http://www.w3.org/2000/svg"><rect width="600" height="245" fill="#f8fafc" rx="10"/><text x="300" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="#0f4c5c">p-n Junction Diode</text><rect x="85" y="74" width="165" height="96" fill="#dbeafe" stroke="#1d4ed8" stroke-width="2"/><rect x="250" y="74" width="100" height="96" fill="#fef3c7" stroke="#d97706" stroke-width="2" stroke-dasharray="4 3"/><rect x="350" y="74" width="165" height="96" fill="#dcfce7" stroke="#15803d" stroke-width="2"/><text x="167" y="128" text-anchor="middle" font-size="12" font-weight="600" fill="#1e3a8a">p-Region (Holes)</text><text x="432" y="128" text-anchor="middle" font-size="12" font-weight="600" fill="#14532d">n-Region (Electrons)</text><text x="300" y="54" text-anchor="middle" font-size="12" font-weight="600" fill="#b45309">Depletion Layer</text><text x="115" y="218" font-size="12" font-weight="600" fill="#0f172a">Acceptor Ions (-)</text><text x="375" y="218" font-size="12" font-weight="600" fill="#0f172a">Donor Ions (+)</text></svg>' },
    { id: 'cur_phy_prism', subjectId: 'physics', chapterId: 9, title: 'प्रिज्म अपवर्तन (Prism Refraction)', titleEn: 'Refraction Through Glass Prism', curated: true, svgRaw: '<svg viewBox="0 0 600 260" xmlns="http://www.w3.org/2000/svg"><rect width="600" height="260" fill="#f8fafc" rx="10"/><text x="300" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="#0f4c5c">Prism Refraction (δ = i + e - A)</text><polygon points="300,52 190,218 410,218" fill="#e0f2fe" stroke="#0369a1" stroke-width="2.5"/><line x1="95" y1="184" x2="238" y2="146" stroke="#dc2626" stroke-width="2.5"/><line x1="238" y1="146" x2="362" y2="146" stroke="#ea580c" stroke-width="2.5"/><line x1="362" y1="146" x2="505" y2="184" stroke="#dc2626" stroke-width="2.5"/><text x="300" y="46" text-anchor="middle" font-size="12" font-weight="600" fill="#0f172a">Angle of Prism (A)</text><text x="72" y="168" font-size="12" font-weight="600" fill="#dc2626">Incident Ray (i)</text><text x="260" y="168" font-size="12" font-weight="600" fill="#ea580c">Refracted Ray</text><text x="424" y="158" font-size="12" font-weight="600" fill="#dc2626">Emergent Ray (e)</text><text x="300" y="102" text-anchor="middle" font-size="12" font-weight="600" fill="#0f4c5c">Angle of Deviation (δ)</text></svg>' },
    { id: 'cur_phy_galv', subjectId: 'physics', chapterId: 4, title: 'चल कुंडली गैल्वेनोमीटर (Galvanometer)', titleEn: 'Moving Coil Galvanometer', curated: true, svgRaw: '<svg viewBox="0 0 600 250" xmlns="http://www.w3.org/2000/svg"><rect width="600" height="250" fill="#f8fafc" rx="10"/><text x="300" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="#0f4c5c">Moving Coil Galvanometer</text><path d="M120,80 L195,80 A55,55 0 0,0 195,180 L120,180 Z" fill="#fee2e2" stroke="#dc2626" stroke-width="2"/><path d="M480,80 L405,80 A55,55 0 0,1 405,180 L480,180 Z" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><circle cx="300" cy="130" r="34" fill="#cbd5e1" stroke="#334155" stroke-width="2"/><rect x="258" y="92" width="84" height="76" rx="6" fill="none" stroke="#b45309" stroke-width="3"/><text x="148" y="135" text-anchor="middle" font-size="12" font-weight="600" fill="#991b1b">Concave N-Pole</text><text x="452" y="135" text-anchor="middle" font-size="12" font-weight="600" fill="#1e40af">Concave S-Pole</text><text x="300" y="54" text-anchor="middle" font-size="12" font-weight="600" fill="#0f766e">Pointer &amp; Scale</text><text x="300" y="226" text-anchor="middle" font-size="12" font-weight="600" fill="#0f172a">Soft Iron Core (Radial B)</text><text x="115" y="226" font-size="12" font-weight="600" fill="#92400e">Copper Coil (N turns)</text></svg>' },
    { id: 'cur_chem_daniell', subjectId: 'chemistry', chapterId: 3, title: 'डेनियल सेल (Electrochemical Cell)', titleEn: 'Daniell Electrochemical Cell', curated: true, svgRaw: '<svg viewBox="0 0 600 255" xmlns="http://www.w3.org/2000/svg"><rect width="600" height="255" fill="#f8fafc" rx="10"/><text x="300" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="#0f4c5c">Daniell Cell (E° = 1.10 V)</text><rect x="75" y="110" width="155" height="105" rx="6" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/><rect x="118" y="75" width="24" height="110" fill="#94a3b8" stroke="#334155" stroke-width="1.8"/><rect x="370" y="110" width="155" height="105" rx="6" fill="#dbeafe" stroke="#1d4ed8" stroke-width="2"/><rect x="458" y="75" width="24" height="110" fill="#f97316" stroke="#9a3412" stroke-width="1.8"/><path d="M195,155 L195,88 Q300,66 405,88 L405,155" fill="none" stroke="#fbbf24" stroke-width="14" stroke-linecap="round"/><text x="300" y="92" text-anchor="middle" font-size="12" font-weight="600" fill="#92400e">Salt Bridge (KCl)</text><text x="112" y="66" text-anchor="middle" font-size="12" font-weight="600" fill="#334155">Zinc Anode (-)</text><text x="488" y="66" text-anchor="middle" font-size="12" font-weight="600" fill="#9a3412">Copper Cathode (+)</text><text x="152" y="234" text-anchor="middle" font-size="12" font-weight="600" fill="#0369a1">ZnSO4 (Oxidation)</text><text x="448" y="234" text-anchor="middle" font-size="12" font-weight="600" fill="#1d4ed8">CuSO4 (Reduction)</text></svg>' },
    { id: 'cur_bio_flower', subjectId: 'biology', chapterId: 2, title: 'आवृतबीजी पुष्प की काट (L.S. of Flower)', titleEn: 'L.S. of a Typical Angiosperm Flower', curated: true, svgRaw: '<svg viewBox="0 0 600 270" xmlns="http://www.w3.org/2000/svg"><rect width="600" height="270" fill="#f8fafc" rx="10"/><text x="300" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="#0f4c5c">L.S. of a Typical Angiosperm Flower</text><rect x="292" y="218" width="16" height="36" fill="#15803d" rx="4"/><ellipse cx="300" cy="212" rx="46" ry="16" fill="#86efac" stroke="#15803d" stroke-width="2"/><path d="M268,202 Q180,150 205,72 Q256,105 280,192 Z" fill="#fbcfe8" stroke="#be185d" stroke-width="1.8"/><path d="M332,202 Q420,150 395,72 Q344,105 320,192 Z" fill="#fbcfe8" stroke="#be185d" stroke-width="1.8"/><ellipse cx="300" cy="182" rx="28" ry="26" fill="#fef08a" stroke="#a16207" stroke-width="2"/><rect x="293" y="88" width="14" height="72" fill="#fef08a" stroke="#a16207" stroke-width="1.8"/><ellipse cx="300" cy="82" rx="20" ry="9" fill="#facc15" stroke="#a16207" stroke-width="1.8"/><line x1="274" y1="196" x2="248" y2="106" stroke="#b45309" stroke-width="2.5"/><ellipse cx="246" cy="98" rx="11" ry="14" fill="#fb923c" stroke="#9a3412" stroke-width="1.8"/><line x1="326" y1="196" x2="352" y2="106" stroke="#b45309" stroke-width="2.5"/><ellipse cx="354" cy="98" rx="11" ry="14" fill="#fb923c" stroke="#9a3412" stroke-width="1.8"/><text x="300" y="44" text-anchor="middle" font-size="12" font-weight="600" fill="#0f172a">Stigma (Pollen Landing)</text><text x="48" y="84" font-size="12" font-weight="600" fill="#9a3412">Anther (Pollen Sacs)</text><text x="444" y="86" font-size="12" font-weight="600" fill="#be185d">Petal (Corolla)</text><text x="58" y="150" font-size="12" font-weight="600" fill="#0f172a">Filament (Stamen)</text><text x="444" y="180" font-size="12" font-weight="600" fill="#854d0e">Ovary &amp; Ovule</text><text x="444" y="236" font-size="12" font-weight="600" fill="#166534">Sepal (Calyx)</text></svg>' },
    { id: 'cur_math_3d_vector', subjectId: 'mathematics', chapterId: 10, title: '3D सदिश एवं दिक-कोज्याएँ (3D Vector)', titleEn: '3D Position Vector & Direction Cosines', curated: true, svgRaw: '<svg viewBox="0 0 600 265" xmlns="http://www.w3.org/2000/svg"><rect width="600" height="265" fill="#f8fafc" rx="10"/><text x="300" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="#0f4c5c">3D Position Vector (l² + m² + n² = 1)</text><line x1="220" y1="195" x2="470" y2="195" stroke="#334155" stroke-width="2"/><line x1="220" y1="195" x2="220" y2="48" stroke="#334155" stroke-width="2"/><line x1="220" y1="195" x2="115" y2="245" stroke="#334155" stroke-width="2"/><line x1="220" y1="195" x2="375" y2="90" stroke="#0f766e" stroke-width="3.2"/><circle cx="375" cy="90" r="6" fill="#dc2626"/><text x="390" y="84" font-size="12" font-weight="600" fill="#dc2626">Point P(x, y, z)</text><text x="278" y="130" font-size="12" font-weight="600" fill="#0f766e">Position Vector |r|</text><text x="274" y="184" font-size="12" font-weight="600" fill="#2563eb">Direction Angle α (cos α = l)</text><text x="90" y="128" font-size="12" font-weight="600" fill="#d97706">Direction Angle β (cos β = m)</text><text x="435" y="216" font-size="12" font-weight="600" fill="#0f172a">X-Axis (î)</text></svg>' },
    { id: 'cur_math_lpp', subjectId: 'mathematics', chapterId: 12, title: 'रैखिक प्रोग्रामन सुसंगत क्षेत्र (LPP Region)', titleEn: 'LPP Feasible Region & Corner Points', curated: true, svgRaw: '<svg viewBox="0 0 600 265" xmlns="http://www.w3.org/2000/svg"><rect width="600" height="265" fill="#f8fafc" rx="10"/><text x="300" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="#0f4c5c">Linear Programming (Maximize Z = ax + by)</text><line x1="110" y1="225" x2="500" y2="225" stroke="#0f172a" stroke-width="2"/><line x1="110" y1="225" x2="110" y2="45" stroke="#0f172a" stroke-width="2"/><polygon points="110,225 110,115 240,145 340,225" fill="#d1fae5" stroke="#047857" stroke-width="2.2"/><circle cx="240" cy="145" r="6.5" fill="#dc2626"/><text x="195" y="195" text-anchor="middle" font-size="12" font-weight="700" fill="#065f46">Feasible Region</text><text x="262" y="134" font-size="12" font-weight="600" fill="#dc2626">Optimal Corner Point B</text><text x="25" y="118" font-size="12" font-weight="600" fill="#0f766e">Corner A(0, y)</text><text x="352" y="246" font-size="12" font-weight="600" fill="#0f766e">Corner C(x, 0)</text><text x="368" y="156" font-size="12" font-weight="600" fill="#2563eb">Constraint Line L1</text></svg>' }
  ];

  function getDiagramPartNotePortal(labelText, subId, useEn) {
    const clean = String(labelText || '').trim();
    const rules = [
      [/acrosome/i, 'Cap-like anterior part of sperm head containing hydrolytic enzymes (hyaluronidase) that dissolve egg membranes during fertilization.', 'शुक्राणु शीर्ष पर स्थित टोपी जैसी संरचना जिसमें हायल्यूरोनिडेज़ एंजाइम होते हैं जो अंडाणु झिल्ली को घोलते हैं।', 'BSEB VVI: Formed from Golgi apparatus.', 'BSEB VVI: गॉल्जीकाय से निर्मित।'],
      [/haploid nucleus|nucleus/i, 'Haploid nucleus (n = 23 chromosomes) carrying paternal DNA to fuse with the ovum nucleus.', 'अगुणित केंद्रक (n = 23 गुणसूत्र) जो पैतृक आनुवंशिक पदार्थ (DNA) वहन करता है।', 'Contains 22 autosomes + X or Y.', '22 अलिंगसूत्र + X या Y गुणसूत्र।'],
      [/neck|centriole/i, 'Connects head & middle piece; proximal centriole initiates first zygote cleavage.', 'शीर्ष व मध्य भाग को जोड़ता है; समीपस्थ तारककेंद्र प्रथम विदलन में सहायक।', 'Distal centriole forms axial filament.', 'दूरस्थ तारककेंद्र अक्षीय तंतु बनाता है।'],
      [/middle piece|mitochondria/i, 'Packed with spirally coiled mitochondria generating ATP energy for tail movement.', 'सर्पिलाकार माइटोकॉन्ड्रिया जो पूँछ की गति के लिए ATP ऊर्जा देते हैं।', 'Powerhouse of the sperm.', 'शुक्राणु का ऊर्जा-गृह।'],
      [/tail|flagellum/i, 'Whip-like axial filament covered by plasma membrane that propels sperm in fluid.', 'लंबी चाबुक जैसी संरचना जो शुक्राणु को तरल में आगे धकेलती है।', '9 + 2 microtubular arrangement.', '9 + 2 सूक्ष्मनलिका व्यवस्था।'],
      [/antipodal/i, 'Three haploid cells at chalazal end of embryo sac; nourish and degenerate post-fertilization.', 'निभाग सिरे पर स्थित 3 अगुणित कोशिकाएँ जो भ्रूणकोष को पोषण देती हैं।', 'Part of 7-celled, 8-nucleate embryo sac.', '7-कोशिकीय, 8-केंद्रकीय भ्रूणकोष का भाग।'],
      [/polar nuclei|central cell/i, 'Two polar nuclei fuse with 2nd male gamete (Triple Fusion) to form 3n endosperm.', 'दो ध्रुवीय केंद्रक द्वितीय नर युग्मक से मिलकर त्रिगुणित (3n) भ्रूणपोष बनाते हैं।', 'BSEB VVI: Triple fusion → 3n Endosperm.', 'BSEB VVI: त्रिसंलयन → 3n भ्रूणपोष।'],
      [/egg cell|synergid|filiform/i, 'Egg Apparatus at micropylar end: Egg forms zygote (2n); filiform apparatus guides pollen tube.', 'बीजांडद्वारी सिरे पर अंड समुच्चय: अंड कोशिका युग्मनज बनाती है व तंतुरूप परागनलिका का मार्गदर्शन करता है।', 'BSEB 2M VVI: Guides pollen tube entry.', 'BSEB 2M VVI: परागनलिका का मार्गदर्शन।'],
      [/helicase|continuous|okazaki|ligase/i, 'Helicase unwinds DNA; leading strand grows continuously (5′→3′); Okazaki fragments on lagging strand are joined by DNA Ligase.', 'हेलीकेज़ DNA खोलता है; अग्रगामी रज्जुक सतत व ओकाज़ाकी खंड DNA लाइगेज़ से जुड़ते हैं।', 'Polymerisation always runs 5′ → 3′.', 'बहुलकीकरण सदैव 5′ → 3′ दिशा में।'],
      [/stigma|anther|ovary|petal|sepal|filament/i, 'Floral reproductive structure: Anther makes pollen, Stigma receives pollen, Ovary → Fruit, Ovule → Seed.', 'पुष्प जनन भाग: परागकोश परागकण बनाता है, वर्तिकाग्र ग्रहण करता है, अंडाशय → फल व बीजांड → बीज।', 'BSEB VVI: Ovary → Fruit, Ovule → Seed.', 'BSEB VVI: अंडाशय → फल, बीजांड → बीज।'],
      [/depletion|p-region|n-region|acceptor|donor/i, 'Depletion layer at p-n junction contains immobile ions and creates ~0.7 V barrier potential (Si).', 'p-n संधि की अवक्षय परत में अचल आयन होते हैं जो ~0.7 V रोधिका विभव (Si) बनाते हैं।', 'Narrows in forward bias, widens in reverse.', 'अग्र अभिनति में पतली, पश्च में चौड़ी।'],
      [/prism|incident|refracted|emergent|deviation/i, 'Prism relation: A + δ = i + e; at minimum deviation, μ = sin((A + δm)/2) / sin(A/2).', 'प्रिज्म संबंध: A + δ = i + e; न्यूनतम विचलन पर μ = sin((A + δm)/2) / sin(A/2)।', 'BSEB 5M VVI derivation.', 'BSEB 5M VVI निगमन।'],
      [/concave|soft iron|coil|scale|pointer/i, 'Radial magnetic field keeps torque τ = NIAB constant so deflection φ ∝ I (linear scale).', 'त्रिज्यीय चुंबकीय क्षेत्र में बल-आघूर्ण τ = NIAB नियत रहता है जिससे φ ∝ I।', 'Current sensitivity Is = NAB / k.', 'धारा सुग्राहिता Is = NAB / k।'],
      [/salt bridge|zinc|copper|znso4|cuso4/i, 'Daniell Cell (E° = 1.10 V): Oxidation at Zn Anode (−), Reduction at Cu Cathode (+), Salt bridge maintains neutrality.', 'डेनियल सेल (E° = 1.10 V): Zn एनोड पर ऑक्सीकरण, Cu कैथोड पर अपचयन, लवण सेतु उदासीनता बनाए रखता है।', 'Mnemonic: L-O-A-N.', 'सूत्र: L-O-A-N।'],
      [/vector|direction|axis|point p/i, 'Position vector |r| = √(x² + y² + z²) and direction cosines satisfy l² + m² + n² = 1.', 'स्थिति सदिश |r| = √(x² + y² + z²) तथा दिक-कोज्याएँ l² + m² + n² = 1।', 'cos²α + cos²β + cos²γ = 1.', 'cos²α + cos²β + cos²γ = 1।'],
      [/feasible|corner|constraint/i, 'Optimal value of Z = ax + by always occurs at a corner point of the bounded feasible region.', 'Z = ax + by का इष्टतम मान सदैव परिबद्ध सुसंगत क्षेत्र के कोनीय बिंदु पर होता है।', 'BSEB 5M Guaranteed LPP Question.', 'BSEB 5M का सुनिश्चित प्रश्न।']
    ];
    const hit = rules.find(r => r[0].test(clean));
    if (hit) return { title: clean, fn: useEn ? hit[1] : hit[2], examTip: useEn ? hit[3] : hit[4] };
    return {
      title: clean,
      fn: useEn ? 'Key NCERT diagram structure — recall its exact position, clean labeling, and board exam function.' : 'प्रमुख NCERT आरेख संरचना — बोर्ड परीक्षा के लिए इसकी स्थिति, स्वच्छ नामांकन व कार्य याद रखें।',
      examTip: useEn ? 'Board Tip: Label neatly on one side with parallel pointers.' : 'बोर्ड टिप: एक ओर सीधी समानांतर रेखाओं से नामांकन करें।'
    };
  }

  function extractDiagramsPortal(subId, chapters, useEn) {
    const out = [];
    const seen = new Set();
    const normSub = subId === 'maths' ? 'mathematics' : subId;
    CURATED_DIAGRAMS_PORTAL.filter(d => d.subjectId === normSub).forEach(d => { out.push(d); seen.add(d.id); });
    (chapters || []).forEach(ch => {
      const chTitle = chapterDisplayTitle(ch, useEn);
      if (ch.diagram && typeof ch.diagram.svgMarkup === 'string' && ch.diagram.svgMarkup.indexOf('<svg') !== -1) {
        const sig = ch.diagram.svgMarkup.slice(0, 100);
        if (!seen.has(sig)) {
          seen.add(sig);
          out.push({ id: `ch_${subId}_${ch.id}_d`, subjectId: subId, chapterId: ch.id, title: `Ch ${ch.id}: ${ch.diagram.title || chTitle}`, titleEn: `Ch ${ch.id}: ${ch.diagram.titleEn || chTitle}`, svgRaw: ch.diagram.svgMarkup });
        }
      }
      const htmlSrc = (useEn && ch.fullNotesHtmlEn) ? ch.fullNotesHtmlEn : (ch.fullNotesHtml || '');
      if (htmlSrc && htmlSrc.indexOf('<svg') !== -1) {
        const re = /<svg\b[\s\S]*?<\/svg>/gi;
        let m, cnt = 0;
        while ((m = re.exec(htmlSrc)) !== null && cnt < 3) {
          const s = m[0];
          const texts = s.match(/<text\b[^>]*>[\s\S]*?<\/text>/gi) || [];
          if (texts.length < 3) continue;
          const sig = s.slice(0, 100);
          if (seen.has(sig)) continue;
          seen.add(sig);
          cnt++;
          const firstTxt = (texts[0] || '').replace(/<[^>]+>/g, '').trim();
          out.push({ id: `ch_${subId}_${ch.id}_h_${cnt}`, subjectId: subId, chapterId: ch.id, title: `Ch ${ch.id}: ${(firstTxt.length >= 4 && firstTxt.length <= 60) ? firstTxt : (chTitle + ' #' + cnt)}`, titleEn: `Ch ${ch.id}: ${(firstTxt.length >= 4 && firstTxt.length <= 60) ? firstTxt : (chTitle + ' #' + cnt)}`, svgRaw: s });
        }
      }
    });
    return out;
  }

  function buildInteractiveDiagramPortal(svgRaw, opts) {
    const labels = [];
    const o = opts || { mode: 'explore' };
    try {
      const safeXml = String(svgRaw || '').replace(/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/g, '&amp;');
      const doc = new DOMParser().parseFromString(safeXml, 'image/svg+xml');
      const svgEl = doc.querySelector('svg');
      if (!svgEl || doc.querySelector('parsererror')) return { maskedSvg: svgRaw, labels };
      svgEl.setAttribute('style', 'position:relative;z-index:5;width:100%;height:auto;max-height:350px;display:block;pointer-events:auto;user-select:none;touch-action:manipulation;');
      const nodes = Array.from(svgEl.querySelectorAll('text'));
      let pin = 0;
      nodes.forEach((node, idx) => {
        const txt = (node.textContent || '').replace(/\s+/g, ' ').trim();
        if (!txt || txt.length < 2) return;
        const y = parseFloat(node.getAttribute('y') || '100');
        const x = parseFloat(node.getAttribute('x') || '100');
        if (idx === 0 && y <= 32) return;
        if (/^[→←↑↓↔+\-=()[\].,:;/\\•·0-9]+$/.test(txt) && txt.length <= 2) return;
        pin++;
        const curPin = pin;
        labels.push({ num: curPin, text: txt });
        const ns = 'http://www.w3.org/2000/svg';
        const anchor = node.getAttribute('text-anchor') || 'start';
        const px = Number.isFinite(x) ? (anchor === 'start' ? x + 12 : anchor === 'end' ? x - 12 : x) : 100;
        const py = Number.isFinite(y) ? y - 4 : 100;
        const exploreBx = anchor === 'end' ? x + 14 : Math.max(16, x - 14);
        const matchedBx = Math.max(15, x - 13);
        const isAct = o.activePin === curPin;
        const isM = !!(o.matchedPins && o.matchedPins[curPin]);
        const isW = o.wrongPin === curPin;
        const qRes = o.quizResults && o.quizResults[curPin];
        const isTarget = o.mode === 'quiz' && o.quizTargetPin === curPin;

        const g = doc.createElementNS(ns, 'g');
        g.setAttribute('class', `diag-pin-group${isAct ? ' is-selected is-active' : ''}${isM || qRes === 'correct' ? ' is-matched is-correct' : ''}${isW || qRes === 'wrong' ? ' is-wrong is-wrong-shake' : ''}${isTarget ? ' is-target' : ''}`);
        g.setAttribute('data-diagram-pin', String(curPin));
        if (o.diagId) g.setAttribute('data-diag-id', o.diagId);
        g.setAttribute('style', 'cursor:pointer;pointer-events:all;');

        const hitX = o.mode === 'explore'
          ? exploreBx
          : (o.mode === 'match' && isM)
            ? matchedBx
            : (o.mode === 'quiz' && (qRes === 'correct' || qRes === 'wrong'))
              ? matchedBx
              : px;
        const hit = doc.createElementNS(ns, 'circle');
        hit.setAttribute('class', 'diag-hit-area');
        hit.setAttribute('cx', String(hitX)); hit.setAttribute('cy', String(py)); hit.setAttribute('r', '25');
        hit.setAttribute('fill', 'transparent'); hit.setAttribute('stroke', 'none'); hit.setAttribute('pointer-events', 'all');
        hit.setAttribute('data-diagram-pin', String(curPin));
        if (o.diagId) hit.setAttribute('data-diag-id', o.diagId);
        g.appendChild(hit);

        if (o.mode === 'explore') {
          const bx = exploreBx;
          if (isAct) {
            const halo = doc.createElementNS(ns, 'circle');
            halo.setAttribute('cx', String(bx)); halo.setAttribute('cy', String(py)); halo.setAttribute('r', '16');
            halo.setAttribute('fill', 'rgba(59,130,246,0.22)'); halo.setAttribute('stroke', '#3b82f6'); halo.setAttribute('stroke-width', '2'); halo.setAttribute('class', 'diag-pulse-ring');
            halo.setAttribute('pointer-events', 'none');
            g.appendChild(halo);
          }
          const c = doc.createElementNS(ns, 'circle');
          c.setAttribute('class', 'diag-pin-circle');
          c.setAttribute('cx', String(bx)); c.setAttribute('cy', String(py)); c.setAttribute('r', '11');
          c.setAttribute('fill', isAct ? '#3b82f6' : '#0f4c5c'); c.setAttribute('stroke', '#fff'); c.setAttribute('stroke-width', '1.8');
          c.setAttribute('data-diagram-pin', String(curPin));
          if (o.diagId) c.setAttribute('data-diag-id', o.diagId);
          g.appendChild(c);
          const nt = doc.createElementNS(ns, 'text');
          nt.setAttribute('x', String(bx)); nt.setAttribute('y', String(py + 3.5)); nt.setAttribute('text-anchor', 'middle');
          nt.setAttribute('font-size', '9.5'); nt.setAttribute('font-weight', '800'); nt.setAttribute('fill', '#fff'); nt.setAttribute('pointer-events', 'none');
          nt.textContent = String(curPin);
          g.appendChild(nt);
          const cl = node.cloneNode(true);
          cl.setAttribute('fill', isAct ? '#1d4ed8' : (node.getAttribute('fill') || '#0f172a'));
          cl.setAttribute('font-weight', isAct ? '800' : '600');
          cl.setAttribute('data-diagram-pin', String(curPin));
          if (o.diagId) cl.setAttribute('data-diag-id', o.diagId);
          cl.setAttribute('style', 'cursor:pointer;pointer-events:all;');
          g.appendChild(cl);
        } else if (o.mode === 'match') {
          if (isM) {
            const bx = matchedBx;
            const halo = doc.createElementNS(ns, 'circle');
            halo.setAttribute('cx', String(bx)); halo.setAttribute('cy', String(py)); halo.setAttribute('r', '14');
            halo.setAttribute('fill', 'rgba(16,185,129,0.22)'); halo.setAttribute('stroke', '#059669'); halo.setAttribute('stroke-width', '1.5');
            halo.setAttribute('pointer-events', 'none');
            g.appendChild(halo);
            const c = doc.createElementNS(ns, 'circle');
            c.setAttribute('class', 'diag-pin-circle');
            c.setAttribute('cx', String(bx)); c.setAttribute('cy', String(py)); c.setAttribute('r', '10.5');
            c.setAttribute('fill', '#10b981'); c.setAttribute('stroke', '#fff'); c.setAttribute('stroke-width', '2');
            g.appendChild(c);
            const chk = doc.createElementNS(ns, 'text');
            chk.setAttribute('x', String(bx)); chk.setAttribute('y', String(py + 3.5)); chk.setAttribute('text-anchor', 'middle');
            chk.setAttribute('font-size', '10.5'); chk.setAttribute('font-weight', '900'); chk.setAttribute('fill', '#fff'); chk.setAttribute('pointer-events', 'none');
            chk.textContent = '✓';
            g.appendChild(chk);
            const cl = node.cloneNode(true);
            cl.setAttribute('fill', '#047857'); cl.setAttribute('font-weight', '800');
            g.appendChild(cl);
          } else {
            if (isAct || isW) {
              const r = doc.createElementNS(ns, 'circle');
              r.setAttribute('cx', String(px)); r.setAttribute('cy', String(py)); r.setAttribute('r', '19');
              r.setAttribute('fill', isW ? 'rgba(239,68,68,0.26)' : 'rgba(59,130,246,0.24)');
              r.setAttribute('stroke', isW ? '#ef4444' : '#3b82f6'); r.setAttribute('stroke-width', '2.4'); r.setAttribute('class', 'diag-pulse-ring');
              r.setAttribute('pointer-events', 'none');
              g.appendChild(r);
            }
            const c = doc.createElementNS(ns, 'circle');
            c.setAttribute('class', 'diag-pin-circle');
            c.setAttribute('cx', String(px)); c.setAttribute('cy', String(py)); c.setAttribute('r', '14');
            c.setAttribute('fill', isW ? '#ef4444' : (isAct ? '#3b82f6' : '#0f4c5c')); c.setAttribute('stroke', '#fff'); c.setAttribute('stroke-width', '2.2');
            c.setAttribute('data-diagram-pin', String(curPin));
            if (o.diagId) c.setAttribute('data-diag-id', o.diagId);
            g.appendChild(c);
            const nt = doc.createElementNS(ns, 'text');
            nt.setAttribute('x', String(px)); nt.setAttribute('y', String(py + 4)); nt.setAttribute('text-anchor', 'middle');
            nt.setAttribute('font-size', '11'); nt.setAttribute('font-weight', '800'); nt.setAttribute('fill', '#fff'); nt.setAttribute('pointer-events', 'none');
            nt.textContent = isW ? '✕' : String(curPin);
            g.appendChild(nt);
          }
        } else {
          if (qRes === 'correct' || qRes === 'wrong') {
            const ok = qRes === 'correct';
            const bx = matchedBx;
            const c = doc.createElementNS(ns, 'circle');
            c.setAttribute('class', 'diag-pin-circle');
            c.setAttribute('cx', String(bx)); c.setAttribute('cy', String(py)); c.setAttribute('r', '10');
            c.setAttribute('fill', ok ? '#10b981' : '#ef4444'); c.setAttribute('stroke', '#fff'); c.setAttribute('stroke-width', '1.8');
            g.appendChild(c);
            const mk = doc.createElementNS(ns, 'text');
            mk.setAttribute('x', String(bx)); mk.setAttribute('y', String(py + 3.5)); mk.setAttribute('text-anchor', 'middle');
            mk.setAttribute('font-size', '10'); mk.setAttribute('font-weight', '900'); mk.setAttribute('fill', '#fff'); mk.setAttribute('pointer-events', 'none');
            mk.textContent = ok ? '✓' : '✕';
            g.appendChild(mk);
            const cl = node.cloneNode(true);
            cl.setAttribute('fill', ok ? '#047857' : '#dc2626'); cl.setAttribute('font-weight', '800');
            g.appendChild(cl);
          } else {
            if (isTarget) {
              const p = doc.createElementNS(ns, 'circle');
              p.setAttribute('cx', String(px)); p.setAttribute('cy', String(py)); p.setAttribute('r', '20');
              p.setAttribute('fill', 'rgba(245,158,11,0.28)'); p.setAttribute('stroke', '#f59e0b'); p.setAttribute('stroke-width', '2.5'); p.setAttribute('class', 'diag-pulse-ring');
              p.setAttribute('pointer-events', 'none');
              g.appendChild(p);
            }
            const c = doc.createElementNS(ns, 'circle');
            c.setAttribute('class', 'diag-pin-circle');
            c.setAttribute('cx', String(px)); c.setAttribute('cy', String(py)); c.setAttribute('r', isTarget ? '14.5' : '11.5');
            c.setAttribute('fill', isTarget ? '#f59e0b' : '#64748b'); c.setAttribute('stroke', '#fff'); c.setAttribute('stroke-width', '2.2');
            c.setAttribute('data-diagram-pin', String(curPin));
            if (o.diagId) c.setAttribute('data-diag-id', o.diagId);
            g.appendChild(c);
            const nt = doc.createElementNS(ns, 'text');
            nt.setAttribute('x', String(px)); nt.setAttribute('y', String(py + 4)); nt.setAttribute('text-anchor', 'middle');
            nt.setAttribute('font-size', isTarget ? '13' : '10'); nt.setAttribute('font-weight', '900'); nt.setAttribute('fill', '#fff'); nt.setAttribute('pointer-events', 'none');
            nt.textContent = isTarget ? '?' : String(curPin);
            g.appendChild(nt);
          }
        }
        if (node.parentNode) node.parentNode.replaceChild(g, node);
      });
      return { maskedSvg: new XMLSerializer().serializeToString(svgEl), labels };
    } catch (e) {
      return { maskedSvg: svgRaw, labels };
    }
  }

  function buildLastHourDigestPortal(chapters, useEn) {
    const fRe = /=|→|⟶|Δ|λ|μ|Ω|π|∫|∑|°|mol|Hz|m\/s|V|A|N|J|Rule|Law|नियम|सूत्र|अभिक्रिया|Formula|Equation/i;
    return (chapters || []).map(ch => {
      const items = [];
      const seen = new Set();
      const add = (s) => {
        const clean = String(s || '').replace(/\s+/g, ' ').trim();
        if (!clean || clean.length < 4) return;
        const k = clean.toLowerCase().slice(0, 60);
        if (seen.has(k)) return;
        seen.add(k);
        items.push(clean.length > 150 ? clean.slice(0, 147) + '…' : clean);
      };
      const facts = (useEn && Array.isArray(ch.importantFactsEn) && ch.importantFactsEn.length) ? ch.importantFactsEn : (ch.importantFacts || []);
      facts.filter(f => fRe.test(f)).slice(0, 3).forEach(add);
      facts.filter(f => !fRe.test(f)).slice(0, 2).forEach(add);
      (ch.definitions || []).slice(0, 2).forEach(d => add(((useEn && d.englishTerm) ? d.englishTerm : d.term) + ': ' + d.definition));
      if (items.length < 3) {
        const grps = (useEn && Array.isArray(ch.keyPointGroupsEn) && ch.keyPointGroupsEn.length) ? ch.keyPointGroupsEn : (ch.keyPointGroups || []);
        grps.slice(0, 2).forEach(g => { if (g.points && g.points[0]) add(g.heading + ': ' + g.points[0]); });
      }
      return { chapterId: ch.id, title: chapterDisplayTitle(ch, useEn), items: items.slice(0, 4) };
    });
  }

  function getTodayLocalIsoPortal() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function recordTodayStudyDatePortal() {
    try {
      const raw = localStorage.getItem(ACTIVE_STUDY_DATES_KEY);
      const list = raw ? JSON.parse(raw) : [];
      const arr = Array.isArray(list) ? list : [];
      const today = getTodayLocalIsoPortal();
      if (arr.indexOf(today) === -1) arr.push(today);
      localStorage.setItem(ACTIVE_STUDY_DATES_KEY, JSON.stringify(arr.slice(-45)));
      return arr.slice(-45);
    } catch (e) {
      return [getTodayLocalIsoPortal()];
    }
  }

  function computeCountdownPortal(examIso) {
    const diff = Date.parse(examIso) - Date.now();
    if (!Number.isFinite(diff) || diff <= 0) return { days: 0, hours: 0, mins: 0 };
    const totalMins = Math.floor(diff / 60000);
    return { days: Math.floor(totalMins / 1440), hours: Math.floor((totalMins % 1440) / 60), mins: totalMins % 60 };
  }

  function getSevenDayStreakPortal() {
    const dates = recordTodayStudyDatePortal();
    const activeSet = new Set(dates);
    const daysEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const daysHi = ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'];
    const today = new Date();
    const out = [];
    for (let off = 6; off >= 0; off--) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - off);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      out.push({
        iso,
        dayShort: studyMedium === 'en' ? daysEn[d.getDay()] : daysHi[d.getDay()],
        dateNum: d.getDate(),
        active: activeSet.has(iso) || off === 0,
        isToday: off === 0
      });
    }
    return out;
  }

  function autoGradeSubjectivePortal(answerText, modelPoints, maxMarks, questionText) {
    const clean = String(answerText || '').trim();
    const safeMax = Math.max(1, maxMarks);
    const pts = (modelPoints || []).map(p => String(p || '').trim()).filter(Boolean);
    const emptyBreakdown = { concepts: false, definitions: false, equationsUnits: false, diagramsExamples: false };
    if (!clean) {
      return {
        score: 0, maxMarks: safeMax, percentage: 0, matchedPoints: 0, totalPoints: pts.length,
        matchedPointsList: [], missedPoints: pts.slice(), breakdown: emptyBreakdown,
        feedback: 'No answer written or scanned yet.'
      };
    }
    const stop = new Set(['the','and','for','with','that','this','from','into','are','was','were','have','has','not','can','its','which','when','what','where','their','also','such','more','than','only','very','और','तथा','एवं','होता','होती','होते','कहते','एक','यह','वह','में','पर','को','से','के','की','का','है','हैं','कि','जो','इस','उस','या','द्वारा','लिए','किया','जाता','जाती']);
    const tok = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9\u0900-\u097f\u0600-\u06ff=+\-*/^°%μλΩεπ]+/g, ' ').split(/\s+/).filter(w => w.length >= 2 && !stop.has(w));
    const stuTokens = tok(clean);
    const stuSet = new Set(stuTokens);
    const stuArr = Array.from(stuSet);
    if (!stuSet.size) {
      return {
        score: 0, maxMarks: safeMax, percentage: 0, matchedPoints: 0, totalPoints: pts.length,
        matchedPointsList: [], missedPoints: pts.slice(), breakdown: emptyBreakdown,
        feedback: 'Answer is too short to evaluate against NCERT marking points.'
      };
    }
    const combinedModel = (pts.join(' ') + ' ' + String(questionText || '')).toLowerCase();
    const lowAns = clean.toLowerCase();
    const hasFormulaOrUnit = /[=∝→⇌]|(\d+(\.\d+)?\s*(v|a|w|j|n|m|cm|mm|kg|mol|hz|k|°c|pa|ev|ohm|Ω|t|wb|c|f|h|s|nm|μm|mev|atm|bar|ml|l)\b)|(\^[0-9\-])|(sin|cos|tan|log|ln|dx|dy|∫|∑|√)/i.test(clean);
    const modelHasFormula = /[=∝→⇌]|(\d+(\.\d+)?\s*(v|a|w|j|n|m|cm|mm|kg|mol|hz|k|°c|pa|ev|ohm|Ω|t|wb|c|f|h|s|nm|μm|mev|atm|bar|ml|l)\b)|(sin|cos|tan|log|ln|dx|dy|∫|∑|√)/i.test(combinedModel);
    const hasDefinition = /(is defined as|refers to|means|known as|called|process of|law states|according to|कहते हैं|कहलाता|कहलाती|परिभाषा|नियम के अनुसार|सिद्धांत|अर्थ है|تریف|کہلاتا)/i.test(lowAns) || clean.length >= 45;
    const hasDiagramOrExample = /(diagram|figure|fig\.|graph|label|example|e\.g\.|for instance|such as|चित्र|आरेख|उदाहरण|जैसे|مثال|شکل)/i.test(lowAns);

    if (!pts.length) {
      const base = clean.length >= safeMax * 35 ? safeMax : Math.max(1, Math.round((clean.length / (safeMax * 35)) * safeMax));
      const sc = Math.min(safeMax, base);
      return {
        score: sc, maxMarks: safeMax, percentage: Math.round((sc / safeMax) * 100),
        matchedPoints: sc > 0 ? 1 : 0, totalPoints: 1,
        matchedPointsList: sc > 0 ? ['Core answer structure detected'] : [],
        missedPoints: sc < safeMax ? ['Add specific NCERT terms, equations/SI units, or an example.'] : [],
        breakdown: { concepts: stuSet.size >= 4, definitions: hasDefinition, equationsUnits: hasFormulaOrUnit, diagramsExamples: hasDiagramOrExample },
        feedback: `${stuSet.size} key terms evaluated.`
      };
    }

    const matchedPointsList = [];
    const missedPoints = [];
    let totalKw = 0, matchedKw = 0;
    pts.forEach(pt => {
      const kw = Array.from(new Set(tok(pt)));
      if (!kw.length) { matchedPointsList.push(pt); return; }
      totalKw += kw.length;
      let hit = 0;
      kw.forEach(w => {
        if (stuSet.has(w) || stuArr.some(st => st.length >= 4 && w.length >= 4 && (st.indexOf(w) !== -1 || w.indexOf(st) !== -1))) hit++;
      });
      matchedKw += hit;
      const req = kw.length <= 3 ? 0.34 : 0.28;
      if (hit / kw.length >= req || hit >= 2) matchedPointsList.push(pt);
      else missedPoints.push(pt);
    });

    const matchedPts = matchedPointsList.length;
    const ptRatio = matchedPts / Math.max(1, pts.length);
    const kwRatio = matchedKw / Math.max(1, totalKw);
    const formulaBonus = modelHasFormula ? (hasFormulaOrUnit ? 0.1 : -0.04) : (hasFormulaOrUnit ? 0.05 : 0);
    const structBonus = (clean.length >= safeMax * 28 ? 0.08 : 0) + (hasDiagramOrExample ? 0.04 : 0);
    const combined = Math.max(0, Math.min(1, ptRatio * 0.62 + kwRatio * 0.30 + formulaBonus + structBonus));
    const rawScore = Math.round(combined * safeMax * 2) / 2;
    const floorScore = clean.length >= 22 && matchedKw >= 2 ? 0.5 : 0;
    const score = Math.max(floorScore, Math.min(safeMax, rawScore));
    const percentage = Math.round((score / safeMax) * 100);
    const feedback = missedPoints.length === 0
      ? `Excellent! All ${pts.length} NCERT marking points covered (${Math.round(kwRatio * 100)}% concept match).`
      : `${matchedPts}/${pts.length} NCERT marking points covered (${Math.round(kwRatio * 100)}% concepts) · ${missedPoints.length} point(s) missed.`;
    return {
      score, maxMarks: safeMax, percentage, matchedPoints: matchedPts, totalPoints: pts.length,
      matchedPointsList, missedPoints,
      breakdown: { concepts: matchedPts > 0 || kwRatio >= 0.25, definitions: hasDefinition && matchedKw >= 2, equationsUnits: hasFormulaOrUnit, diagramsExamples: hasDiagramOrExample },
      feedback
    };
  }

  function mcqQuestionText(m, useEn) {
    return (useEn && m.questionEn && String(m.questionEn).trim()) ? m.questionEn : (m.question || '');
  }

  function mcqOptionsList(m, useEn) {
    return (useEn && Array.isArray(m.optionsEn) && m.optionsEn.length >= 2) ? m.optionsEn : (m.options || []);
  }

  function mcqExplanationText(m, useEn) {
    return (useEn && m.explanationEn && String(m.explanationEn).trim()) ? m.explanationEn : (m.explanation || '');
  }

  function subjQuestionText(s, useEn) {
    return (useEn && s.questionEn && String(s.questionEn).trim()) ? s.questionEn : (s.question || '');
  }

  function subjPointsList(s, useEn) {
    if (useEn) {
      if (Array.isArray(s.answerPointsEn) && s.answerPointsEn.length > 0) return s.answerPointsEn;
      if (typeof s.answerEn === 'string' && s.answerEn.trim()) {
        return s.answerEn.split(/\r?\n+/).map(x => x.trim()).filter(Boolean);
      }
    }
    if (Array.isArray(s.answerPoints) && s.answerPoints.length > 0) return s.answerPoints;
    if (typeof s.answer === 'string' && s.answer.trim()) {
      return s.answer.split(/\r?\n+/).map(x => x.trim()).filter(Boolean);
    }
    return [];
  }

  function chapterDisplayTitle(ch, useEn) {
    if (!ch) return '';
    if (useEn) {
      const en = ch.titleEnglish || ch.titleEn || '';
      if (String(en).trim()) return en;
    }
    return ch.titleHindi || ch.title || '';
  }

  // ================= SMART QUICK REVISION STUDIO STATE =================
  const QUICK_REV_KEY = 'bseb_quick_revision_v1';
  function defaultQuickRev() {
    return {
      cardMastery: {},
      topicStats: {},
      mistakes: [],
      sprintBestScore: 0,
      sprintsCompleted: 0
    };
  }
  function loadQuickRev() {
    try {
      let raw = '';
      if (window.AndroidBridge && window.AndroidBridge.getQuickRevisionJson) {
        raw = window.AndroidBridge.getQuickRevisionJson() || '';
      } else {
        raw = localStorage.getItem(QUICK_REV_KEY) || '';
      }
      if (!raw) return defaultQuickRev();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return defaultQuickRev();
      return {
        cardMastery: parsed.cardMastery && typeof parsed.cardMastery === 'object' ? parsed.cardMastery : {},
        topicStats: parsed.topicStats && typeof parsed.topicStats === 'object' ? parsed.topicStats : {},
        mistakes: Array.isArray(parsed.mistakes) ? parsed.mistakes.filter(x => x && typeof x === 'object') : [],
        sprintBestScore: Number(parsed.sprintBestScore || 0),
        sprintsCompleted: Number(parsed.sprintsCompleted || 0),
        dailyProgress: parsed.dailyProgress && parsed.dailyProgress.date === getTodayLocalIsoPortal()
          ? parsed.dailyProgress
          : { date: getTodayLocalIsoPortal(), chaptersDone: [], cardsReviewed: 0, testsDone: 0 }
      };
    } catch (e) {
      return defaultQuickRev();
    }
  }
  function persistQuickRev() {
    try {
      const serialized = JSON.stringify(quickRev);
      localStorage.setItem(QUICK_REV_KEY, serialized);
      if (window.AndroidBridge && window.AndroidBridge.saveQuickRevisionJson) {
        window.AndroidBridge.saveQuickRevisionJson(serialized);
      }
    } catch (e) {
      // ignore storage quota errors
    }
  }

  let quickRev = loadQuickRev();
  let qrMode = 'flashcards'; // flashcards | weak_topics | rapid_sheet | sprint | true_false | fill_blank | autoplay | match | mistakes
  let qrSubjectId = 'biology';
  let qrChapterId = 1;
  let qrSelectedChapters = new Set();
  let qrSelectedTopicIds = new Set();
  let qrSelectedSubTopicIds = new Set();
  let qrExpandedUnits = new Set();
  let qrExpandedChapters = new Set();
  let qrExpandedTopics = new Set();
  let qrTopicFilter = '';
  let portalTopicTaxonomy = {};
  const portalChapterTopicsCache = new Map();
  (function preloadPortalTaxonomy() {
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.getTopicTaxonomyJson === 'function') {
        const rawTax = window.AndroidBridge.getTopicTaxonomyJson();
        if (rawTax) {
          const parsed = JSON.parse(rawTax);
          if (parsed && typeof parsed === 'object') {
            portalTopicTaxonomy = parsed;
            return;
          }
        }
      }
      if (typeof fetch === 'function') {
        fetch('./notes_data/topic_taxonomy.json')
          .then(r => (r.ok ? r.json() : {}))
          .then(data => { if (data && typeof data === 'object') portalTopicTaxonomy = data; })
          .catch(() => {});
      }
    } catch (e) {}
  })();
  let qrCardIdx = 0;
  let qrCardFlipped = false;
  let qrDrillRevealed = {};
  let qrSprint = null; // { subjectId, mcqs, idx, answers, remainingSec, finished }
  let qrSprintTimer = null;
  let qrAutoPlayIdx = 0;
  let qrAutoPlayRunning = false;
  let qrAutoPlayAudio = false;
  let qrAutoPlaySpeedMs = 4000;
  let qrAutoPlayTimer = null;
  let qrMatch = null;
  let qrTfIdx = 0;
  let qrTfAnswers = {};
  let qrFillIdx = 0;
  let qrFillAnswers = {};
  let qrFillRevealed = {};
  let qrFillGraded = {};
  let sheetPicker = null;

  function syncIndeterminateCheckboxesPortal() {
    document.querySelectorAll('input[type="checkbox"][data-indeterminate="true"]').forEach(cb => {
      cb.indeterminate = true;
    });
  }

  function renderActivePortalMode() {
    if (MODE === 'tests') {
      if (activeTest) renderLiveCbt();
      else renderTestsView();
    } else if (MODE === 'revision') {
      renderRevisionView();
    } else {
      renderDashboard();
    }
    syncIndeterminateCheckboxesPortal();
  }

  function rerenderPortalPreservingScroll(selector) {
    const el = selector ? document.querySelector(selector) : null;
    const prevTop = el ? el.scrollTop : 0;
    renderActivePortalMode();
    const nextEl = selector ? document.querySelector(selector) : null;
    if (nextEl && prevTop > 0) nextEl.scrollTop = prevTop;
  }

  function stopQrSprintTimer() {
    if (qrSprintTimer) {
      clearInterval(qrSprintTimer);
      qrSprintTimer = null;
    }
  }

  function stopQrAutoPlay() {
    if (qrAutoPlayTimer) {
      clearInterval(qrAutoPlayTimer);
      qrAutoPlayTimer = null;
    }
    qrAutoPlayRunning = false;
  }

  function recordMistakeMcq(subjectId, chapterId, m, meta) {
    if (!m || !m.question) return;
    const cid = chapterId || m.chapterId || 1;
    const id = `${subjectId}_${cid}_${hashStr(String(m.question).slice(0, 80))}`;
    const existingIdx = quickRev.mistakes.findIndex(x => x.id === id);
    const resolved = (meta && meta.subTopicLabel)
      ? meta
      : resolveQuestionSubTopicPortal(subjectId, cid, `${m.question || ''} ${m.questionEn || ''}`, useEnglishFor(subjectId));
    const entry = {
      id: id,
      subjectId: subjectId,
      chapterId: cid,
      kind: 'mcq',
      question: m.question || '',
      questionEn: m.questionEn || '',
      options: Array.isArray(m.options) ? m.options : [],
      optionsEn: Array.isArray(m.optionsEn) ? m.optionsEn : [],
      correctIndex: Number.isInteger(m.correctIndex) ? m.correctIndex : 0,
      explanation: m.explanation || '',
      explanationEn: m.explanationEn || '',
      subTopicId: resolved.subTopicId || '',
      subTopicCode: resolved.subTopicCode || '',
      subTopicLabel: resolved.subTopicLabel || '',
      unitLabel: resolved.unitLabel || '',
      year: m.year || '',
      missedAt: Date.now()
    };
    if (existingIdx >= 0) quickRev.mistakes.splice(existingIdx, 1);
    quickRev.mistakes.unshift(entry);
    quickRev.mistakes = quickRev.mistakes.slice(0, 80);
    persistQuickRev();
  }

  function recordSubjectiveMistakePortal(subjectId, chapterId, q, kind, graded, meta) {
    if (!q || !q.question) return;
    const cid = chapterId || q.chapterId || 1;
    const id = `subj_${kind}_${subjectId}_${cid}_${hashStr(String(q.question).slice(0, 80))}`;
    const existingIdx = quickRev.mistakes.findIndex(x => x.id === id);
    const resolved = (meta && meta.subTopicLabel)
      ? meta
      : resolveQuestionSubTopicPortal(subjectId, cid, `${q.question || ''} ${q.questionEn || ''}`, useEnglishFor(subjectId));
    const entry = {
      id: id,
      subjectId: subjectId,
      chapterId: cid,
      kind: kind,
      question: q.question || '',
      questionEn: q.questionEn || '',
      options: [],
      correctIndex: -1,
      modelPoints: subjPointsList(q, false),
      modelPointsEn: subjPointsList(q, true),
      missedPoints: (graded && Array.isArray(graded.missedPoints)) ? graded.missedPoints.slice(0, 6) : [],
      awardedScore: graded ? graded.score : 0,
      maxMarks: graded ? graded.maxMarks : (kind === 'long' ? 5 : 2),
      subTopicId: resolved.subTopicId || '',
      subTopicCode: resolved.subTopicCode || '',
      subTopicLabel: resolved.subTopicLabel || '',
      unitLabel: resolved.unitLabel || '',
      year: q.year || '',
      missedAt: Date.now()
    };
    if (existingIdx >= 0) quickRev.mistakes.splice(existingIdx, 1);
    quickRev.mistakes.unshift(entry);
    quickRev.mistakes = quickRev.mistakes.slice(0, 80);
    persistQuickRev();
  }

  function clearMistakeById(id) {
    const before = quickRev.mistakes.length;
    quickRev.mistakes = quickRev.mistakes.filter(x => x.id !== id);
    if (quickRev.mistakes.length !== before) persistQuickRev();
  }

  function buildChapterFlashcards(subjectId, chapter) {
    if (!chapter) return [];
    const isUrdu = subjectId === 'urdu';
    const useEn = useEnglishFor(subjectId);
    const cards = [];

    // 1. Definitions (if present)
    if (!useEn && Array.isArray(chapter.definitions)) {
      chapter.definitions.slice(0, 8).forEach((d, i) => {
        if (!d || !d.term || !d.definition) return;
        cards.push({
          id: `${subjectId}_c${chapter.id}_def_${i}`,
          tag: isUrdu ? 'اصطلاح' : 'परिभाषा (Definition)',
          front: d.englishTerm ? `${d.term} (${d.englishTerm})` : d.term,
          back: d.definition
        });
      });
    }

    // 2. Important Facts / Formulas / Exceptions
    const facts = (useEn && Array.isArray(chapter.importantFactsEn) && chapter.importantFactsEn.length)
      ? chapter.importantFactsEn
      : (Array.isArray(chapter.importantFacts) ? chapter.importantFacts : []);
    facts.slice(0, 10).forEach((f, i) => {
      const text = String(f || '').trim();
      if (!text) return;
      const sepIdx = text.indexOf(':') > 2 && text.indexOf(':') < 65 ? text.indexOf(':') : (text.indexOf('—') > 2 && text.indexOf('—') < 65 ? text.indexOf('—') : -1);
      cards.push({
        id: `${subjectId}_c${chapter.id}_fact_${i}`,
        tag: isUrdu ? 'اہم نکتہ' : (useEn ? 'VVI Formula / Fact' : 'VVI सूत्र / तथ्य'),
        front: sepIdx > 0 ? text.slice(0, sepIdx).trim() : (useEn ? `Key Concept #${i + 1} — ${chapterDisplayTitle(chapter, true)}` : `मुख्य तथ्य #${i + 1} — ${chapterDisplayTitle(chapter, false)}`),
        back: sepIdx > 0 ? text.slice(sepIdx + 1).trim() : text
      });
    });

    // 3. Expected 2027 Pointers
    const exp27 = chapter.expected2027;
    if (exp27 && typeof exp27 === 'object') {
      const expMcqs = Array.isArray(exp27.mcqs) ? exp27.mcqs : [];
      expMcqs.slice(0, 5).forEach((m, i) => {
        const opts = mcqOptionsList(m, useEn);
        const ans = opts[Number(m.correctIndex) || 0] || '';
        const expl = mcqExplanationText(m, useEn);
        cards.push({
          id: `${subjectId}_c${chapter.id}_e27_${i}`,
          tag: isUrdu ? '🎯 2027 متوقع' : (useEn ? '🎯 2027 Expected' : '🎯 2027 संभावित'),
          front: mcqQuestionText(m, useEn),
          back: ans + (expl ? ' — ' + expl : '')
        });
      });
    }

    // 4. High-Yield PYQ MCQs
    (chapter.mcqs || []).slice(0, 12).forEach((m, i) => {
      const opts = mcqOptionsList(m, useEn);
      const ans = opts[Number(m.correctIndex) || 0] || '';
      const expl = mcqExplanationText(m, useEn);
      cards.push({
        id: `${subjectId}_c${chapter.id}_mcq_${i}`,
        tag: (m.year ? `[${m.year}] ` : '') + (isUrdu ? 'معروضی PYQ' : (useEn ? 'PYQ Active Recall' : 'PYQ त्वरित अभ्यास')),
        front: mcqQuestionText(m, useEn),
        back: ans + (expl ? ' — ' + expl : '')
      });
    });

    // Spaced-repetition sort: 'revise' first, then unseen, then 'known'
    const priority = (card) => {
      const st = quickRev.cardMastery[card.id];
      if (st && st.status === 'revise') return 0;
      if (!st) return 1;
      return 2;
    };
    return cards.sort((a, b) => priority(a) - priority(b));
  }

  function startRapidFireSprint(subjectId, chapterId) {
    stopQrSprintTimer();
    const sub = getSubjectFull(subjectId, []);
    const allChs = sub.chapters || [];
    const selectedCh = allChs.find(c => c.id === chapterId) || allChs[0];
    const pool = [];
    const seen = new Set();

    const pushQ = (m, cid, tag) => {
      const key = String(m.question || '').trim().slice(0, 75);
      if (!key || seen.has(key)) return;
      seen.add(key);
      pool.push(Object.assign({}, sanitizeMcq(m), { chapterId: cid || m.chapterId || 1, _tag: tag || '' }));
    };

    // 1. Prioritize mistakes from this subject
    quickRev.mistakes.filter(x => x.subjectId === subjectId).slice(0, 4).forEach(m => pushQ(m, m.chapterId, 'Mistake Retry'));
    // 2. Selected chapter 2027 Expected & MCQs
    if (selectedCh) {
      if (selectedCh.expected2027 && Array.isArray(selectedCh.expected2027.mcqs)) {
        selectedCh.expected2027.mcqs.forEach(m => pushQ(m, selectedCh.id, '2027 Expected'));
      }
      (selectedCh.mcqs || []).forEach(m => pushQ(m, selectedCh.id, 'Chapter PYQ'));
    }
    // 3. Top up from other chapters to reach 10
    allChs.forEach(ch => {
      if (pool.length >= 20) return;
      (ch.mcqs || []).slice(0, 4).forEach(m => pushQ(m, ch.id, `Ch ${ch.id}`));
    });

    const chosen = seededShuffle(pool, Date.now()).slice(0, Math.min(10, pool.length));
    qrSprint = {
      subjectId: subjectId,
      chapterId: chapterId,
      mcqs: chosen,
      idx: 0,
      answers: {},
      remainingSec: 300,
      finished: false
    };
    qrSprintTimer = setInterval(function () {
      if (!qrSprint || qrSprint.finished) {
        stopQrSprintTimer();
        return;
      }
      qrSprint.remainingSec = Math.max(0, qrSprint.remainingSec - 1);
      const el = document.getElementById('qrSprintTimerEl');
      if (el) {
        el.textContent = '⏱ ' + formatTime(qrSprint.remainingSec);
        if (qrSprint.remainingSec <= 60) el.classList.add('low');
      }
      if (qrSprint.remainingSec <= 0) {
        finishRapidFireSprint();
      }
    }, 1000);
    renderActivePortalMode();
  }

  function finishRapidFireSprint() {
    stopQrSprintTimer();
    if (!qrSprint || qrSprint.finished) return;
    qrSprint.finished = true;
    let correct = 0;
    qrSprint.mcqs.forEach((m, i) => {
      const picked = qrSprint.answers[i];
      if (picked === Number(m.correctIndex)) {
        correct++;
        clearMistakeById(`${qrSprint.subjectId}_${m.chapterId || 1}_${hashStr(String(m.question).slice(0, 80))}`);
      } else if (picked !== undefined) {
        recordMistakeMcq(qrSprint.subjectId, m.chapterId || qrSprint.chapterId, m);
      }
    });
    const pct = qrSprint.mcqs.length ? Math.round((correct / qrSprint.mcqs.length) * 100) : 0;
    quickRev.sprintsCompleted = (quickRev.sprintsCompleted || 0) + 1;
    if (pct > (quickRev.sprintBestScore || 0)) quickRev.sprintBestScore = pct;
    persistQuickRev();
    if (typeof exitExamLockPortal === 'function') exitExamLockPortal();
    renderActivePortalMode();
  }

  function buildOneLiners(subjectId, chapter) {
    if (!chapter) return [];
    const isUrdu = subjectId === 'urdu';
    const useEn = useEnglishFor(subjectId);
    const items = [];
    const facts = (useEn && Array.isArray(chapter.importantFactsEn) && chapter.importantFactsEn.length)
      ? chapter.importantFactsEn
      : (Array.isArray(chapter.importantFacts) ? chapter.importantFacts : []);
    facts.forEach((f, idx) => {
      const txt = String(f || '').trim();
      if (!txt) return;
      items.push({
        tag: isUrdu ? `اہم نکتہ #${idx + 1}` : (useEn ? `High-Yield Fact #${idx + 1}` : `महत्वपूर्ण तथ्य #${idx + 1}`),
        lead: txt,
        detail: chapterDisplayTitle(chapter, useEn)
      });
    });
    if (!useEn && Array.isArray(chapter.definitions)) {
      chapter.definitions.slice(0, 8).forEach(d => {
        if (!d || !d.term || !d.definition) return;
        items.push({
          tag: isUrdu ? 'اصطلاح' : 'परिभाषा',
          lead: d.englishTerm ? `${d.term} (${d.englishTerm})` : d.term,
          detail: d.definition
        });
      });
    }
    const expMcqs = chapter.expected2027 && Array.isArray(chapter.expected2027.mcqs) ? chapter.expected2027.mcqs : [];
    expMcqs.slice(0, 6).forEach(m => {
      const opts = mcqOptionsList(m, useEn);
      items.push({
        tag: isUrdu ? '🎯 2027 متوقع' : (useEn ? '🎯 2027 Expected' : '🎯 2027 संभावित'),
        lead: mcqQuestionText(m, useEn),
        detail: '✓ ' + (opts[Number(m.correctIndex) || 0] || '')
      });
    });
    (chapter.mcqs || []).slice(0, 10).forEach(m => {
      const opts = mcqOptionsList(m, useEn);
      items.push({
        tag: m.year ? `PYQ [${m.year}]` : 'Board PYQ',
        lead: mcqQuestionText(m, useEn),
        detail: '✓ ' + (opts[Number(m.correctIndex) || 0] || '')
      });
    });
    return items;
  }

  function containsUrduScript(text) {
    return /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/.test(String(text || ''));
  }

  const PORTAL_TTS_SPEEDS = [0.85, 1.0, 1.25];
  let portalTtsRate = (function () {
    try {
      const saved = Number(localStorage.getItem('bseb_portal_tts_rate'));
      if (saved === 0.85 || saved === 1.0 || saved === 1.25) return saved;
    } catch (_e) {}
    return 1.0;
  })();
  let portalTtsPlaying = false;
  let portalTtsSource = '';

  function stopSpeechReadAloud() {
    portalTtsPlaying = false;
    portalTtsSource = '';
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.stopSpeaking === 'function') {
        window.AndroidBridge.stopSpeaking();
      }
    } catch (_e) {}
    try {
      if (typeof window !== 'undefined' && window.speechSynthesis && window.speechSynthesis.cancel) {
        window.speechSynthesis.cancel();
      }
    } catch (e) {}
  }

  function speakPortalOffline(rawText, langHint, sourceId) {
    const clean = String(rawText || '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/[*_`#]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!clean) return;
    const lang = containsUrduScript(clean)
      ? 'ur'
      : (langHint === 'ur' ? 'ur' : (langHint === 'en' ? 'en' : 'hi'));
    stopSpeechReadAloud();
    portalTtsPlaying = true;
    portalTtsSource = sourceId || 'portal';
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.speakText === 'function') {
        window.AndroidBridge.speakText(clean, lang, portalTtsRate);
        return;
      }
    } catch (_e) {}
    try {
      if (typeof window !== 'undefined' && window.speechSynthesis && typeof SpeechSynthesisUtterance !== 'undefined') {
        const u = new SpeechSynthesisUtterance(clean.slice(0, 3200));
        u.lang = lang === 'ur' ? 'ur-PK' : (lang === 'en' ? 'en-IN' : 'hi-IN');
        u.rate = portalTtsRate;
        u.onend = function () {
          portalTtsPlaying = false;
          portalTtsSource = '';
          if (MODE === 'revision') renderRevisionView();
        };
        u.onerror = function () {
          portalTtsPlaying = false;
          portalTtsSource = '';
        };
        window.speechSynthesis.speak(u);
      } else {
        portalTtsPlaying = false;
        portalTtsSource = '';
      }
    } catch (_e) {
      portalTtsPlaying = false;
      portalTtsSource = '';
    }
  }

  function setPortalTtsRate(nextRate) {
    const valid = (nextRate === 0.85 || nextRate === 1.0 || nextRate === 1.25) ? nextRate : 1.0;
    portalTtsRate = valid;
    try { localStorage.setItem('bseb_portal_tts_rate', String(valid)); } catch (_e) {}
  }

  function cyclePortalTtsRate() {
    const idx = PORTAL_TTS_SPEEDS.indexOf(portalTtsRate);
    setPortalTtsRate(PORTAL_TTS_SPEEDS[(idx + 1) % PORTAL_TTS_SPEEDS.length]);
  }

  function speakAutoPlayItem(item, subjectId) {
    if (!qrAutoPlayAudio || !item) return;
    const text = `${item.lead || ''}. ${item.detail || ''}`.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (!text) return;
    const lang = subjectId === 'urdu' ? 'ur' : (useEnglishFor(subjectId) ? 'en' : 'hi');
    speakPortalOffline(text, lang, 'autoplay');
  }

  const PORTAL_CUSTOM_FC_KEY = 'bseb_custom_snap_flashcards_v1';
  function loadCustomFlashcardsPortal() {
    try {
      let raw = '';
      if (window.AndroidBridge && typeof window.AndroidBridge.getCustomFlashcardsJson === 'function') {
        raw = String(window.AndroidBridge.getCustomFlashcardsJson() || '');
      }
      if (!raw) raw = localStorage.getItem(PORTAL_CUSTOM_FC_KEY) || '[]';
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return [];
      return arr.filter(x => x && x.id && x.subjectId && x.front && x.back);
    } catch (_e) {
      return [];
    }
  }

  function saveCustomFlashcardsPortal(list) {
    const trimmed = (Array.isArray(list) ? list : []).slice(0, 120);
    const json = JSON.stringify(trimmed);
    try { localStorage.setItem(PORTAL_CUSTOM_FC_KEY, json); } catch (_e) {}
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.saveCustomFlashcardsJson === 'function') {
        window.AndroidBridge.saveCustomFlashcardsJson(json);
      }
    } catch (_e) {}
  }

  let snapModalOpen = false;
  let snapSubjectId = '';
  let snapChapterId = 1;
  let snapFront = '';
  let snapBack = '';
  let snapStatus = '';

  let formulaSheetOpen = false;
  let formulaSheetSubjectId = 'physics';
  let formulaSheetUnitKey = 'ALL';
  let formulaSheetHideRhs = false;
  let formulaSheetRevealed = {};

  const PORTAL_FP_TABS = [
    { id: 'physics', icon: '⚛️', en: 'Physics', hi: 'भौतिकी' },
    { id: 'chemistry', icon: '🧪', en: 'Chemistry', hi: 'रसायन' },
    { id: 'biology', icon: '🧬', en: 'Biology', hi: 'जीव विज्ञान' },
    { id: 'mathematics', icon: '📐', en: 'Mathematics', hi: 'गणित' }
  ];
  const _fpV = (s) => `<span class="math-vec">${s}</span>`;
  const _fpF = (n, d) => `<span class="math-frac"><span class="math-num">${n}</span><span class="math-den">${d}</span></span>`;
  const PORTAL_CURATED_FORMULAS = {
    physics: [
      { id: 'phy-coulomb', unitId: 'u1', unitEn: 'Unit 1: Electrostatics', unitHi: 'इकाई 1: स्थिरवैद्युतिकी', ch: 'Ch 1', nameEn: "Coulomb's Law & Force", nameHi: 'कूलॉम का नियम', lhs: _fpV('F'), op: '=', rhs: `${_fpF('1', '4πε<sub>0</sub>')} · ${_fpF('q<sub>1</sub>q<sub>2</sub>', 'r<sup>2</sup>')} r̂`, speech: 'Coulomb law F equals 1 over 4 pi epsilon naught q1 q2 by r squared.', si: 'SI: N · 1/(4πε₀) = 9×10⁹ N·m²C⁻² · ε₀ = 8.854×10⁻¹² C²N⁻¹m⁻²', tipEn: 'BSEB VVI: Dimension of ε₀ is [M⁻¹L⁻³T⁴A²]; unit is F·m⁻¹.', tipHi: 'BSEB VVI: ε₀ का विमीय सूत्र [M⁻¹L⁻³T⁴A²] और मात्रक F·m⁻¹ बार-बार पूछा जाता है।' },
      { id: 'phy-dipole', unitId: 'u1', unitEn: 'Unit 1: Electrostatics', unitHi: 'इकाई 1: स्थिरवैद्युतिकी', ch: 'Ch 1', nameEn: 'Dipole Torque & Axial Field', nameHi: 'द्विध्रुव बल-आघूर्ण व अक्षीय क्षेत्र', lhs: `${_fpV('τ')} ; E<sub>axial</sub>`, op: '=', rhs: `${_fpV('p')} × ${_fpV('E')} (pE sinθ) ; ${_fpF('2kp', 'r<sup>3</sup>')}`, speech: 'Dipole torque tau equals p cross E. Axial field equals 2 k p by r cubed.', si: 'p = q·2a (SI: C·m) · E_axial = 2 E_equatorial', tipEn: 'Max torque at θ = 90°; stable equilibrium at θ = 0° (U = −pE cosθ).', tipHi: 'θ = 90° पर बल-आघूर्ण अधिकतम तथा θ = 0° पर स्थायी संतुलन (U = −pE cosθ)।' },
      { id: 'phy-gauss', unitId: 'u1', unitEn: 'Unit 1: Electrostatics', unitHi: 'इकाई 1: स्थिरवैद्युतिकी', ch: 'Ch 1', nameEn: "Gauss's Theorem (Electric Flux)", nameHi: 'गॉस का प्रमेय (विद्युत फ्लक्स)', lhs: `Φ<sub>E</sub> = ∮ ${_fpV('E')} · d${_fpV('S')}`, op: '=', rhs: _fpF('q<sub>in</sub>', 'ε<sub>0</sub>'), speech: 'Gauss theorem: electric flux phi E equals q enclosed divided by epsilon naught.', si: 'SI: N·m²C⁻¹ or V·m (Scalar quantity)', tipEn: 'Inside a hollow charged conductor, E = 0 and V = constant.', tipHi: 'खोखले आवेशित चालक के भीतर E = 0 तथा विभव V नियत रहता है।' },
      { id: 'phy-capacitor', unitId: 'u1', unitEn: 'Unit 1: Electrostatics', unitHi: 'इकाई 1: स्थिरवैद्युतिकी', ch: 'Ch 2', nameEn: 'Parallel Plate Capacitor & Energy', nameHi: 'समांतर प्लेट संधारित्र व ऊर्जा', lhs: 'C ; U', op: '=', rhs: `${_fpF('Kε<sub>0</sub>A', 'd')} ; ½CV<sup>2</sup> = ${_fpF('Q<sup>2</sup>', '2C')}`, speech: 'Capacitance C equals K epsilon naught A by d. Energy U equals half C V squared.', si: 'SI: Farad (F) · Energy density u = ½ε₀E² (J·m⁻³)', tipEn: 'Series: 1/Cₛ = Σ(1/Cᵢ) · Parallel: Cₚ = ΣCᵢ (opposite of resistors!).', tipHi: 'श्रेणीक्रम में 1/Cₛ = Σ(1/Cᵢ) तथा समांतर में Cₚ = ΣCᵢ।' },
      { id: 'phy-drift', unitId: 'u2', unitEn: 'Unit 2: Current Electricity', unitHi: 'इकाई 2: विद्युत धारा', ch: 'Ch 3', nameEn: 'Drift Velocity & Current', nameHi: 'अनुगमन वेग व विद्युत धारा', lhs: 'v<sub>d</sub> ; I', op: '=', rhs: `${_fpF('eEτ', 'm')} ; n e A v<sub>d</sub>`, speech: 'Drift velocity v d equals e E tau by m, current I equals n e A v d.', si: 'Mobility μ = v_d / E · 1 kWh = 3.6×10⁶ J (Energy unit!)', tipEn: 'Kirchhoff 1st Law = Charge conservation · 2nd Law = Energy conservation.', tipHi: 'किरचॉफ प्रथम नियम = आवेश संरक्षण · द्वितीय नियम = ऊर्जा संरक्षण।' },
      { id: 'phy-wheatstone', unitId: 'u2', unitEn: 'Unit 2: Current Electricity', unitHi: 'इकाई 2: विद्युत धारा', ch: 'Ch 3', nameEn: 'Wheatstone Bridge & Cell EMF', nameHi: 'व्हीटस्टोन सेतु व सेल वि.वा.ब.', lhs: 'Balanced Bridge ; V', op: '=', rhs: `${_fpF('P', 'Q')} = ${_fpF('R', 'S')} ; ε − I r`, speech: 'Balanced Wheatstone bridge P by Q equals R by S. Terminal voltage V equals emf minus I r.', si: 'Power P = VI = I²R = V²/R (Watt)', tipEn: '1 kWh is a unit of Electrical Energy (NOT power) — top BSEB MCQ trap!', tipHi: '1 kWh विद्युत ऊर्जा का मात्रक है (शक्ति का नहीं) — BSEB VVI प्रश्न।' },
      { id: 'phy-lorentz', unitId: 'u3', unitEn: 'Unit 3: Magnetism & Matter', unitHi: 'इकाई 3: चुंबकत्व', ch: 'Ch 4', nameEn: 'Lorentz Force & Biot-Savart Law', nameHi: 'लॉरेंट्ज़ बल व बायो-सावर्त नियम', lhs: `${_fpV('F')} ; d${_fpV('B')}`, op: '=', rhs: `q(${_fpV('E')} + ${_fpV('v')} × ${_fpV('B')}) ; ${_fpF('μ<sub>0</sub>', '4π')}·${_fpF('I d' + _fpV('l') + ' × r̂', 'r<sup>2</sup>')}`, speech: 'Lorentz force F equals q times E plus v cross B. Biot Savart law dB equals mu naught by 4 pi I dl cross r hat by r squared.', si: 'SI of B: Tesla (T) = 10⁴ Gauss · μ₀ = 4π×10⁻⁷ T·mA⁻¹', tipEn: 'Solenoid inside field B = μ₀nI · Coil center B = μ₀NI/(2R).', tipHi: 'परिनालिका के भीतर B = μ₀nI · कुंडली केंद्र पर B = μ₀NI/(2R)।' },
      { id: 'phy-emi-ac', unitId: 'u4', unitEn: 'Unit 4: EMI & AC', unitHi: 'इकाई 4: विद्युतचुंबकीय प्रेरण व AC', ch: 'Ch 6–7', nameEn: 'Faraday Law, LCR Impedance & Resonance', nameHi: 'फैराडे नियम, LCR प्रतिबाधा व अनुनाद', lhs: 'ε ; Z ; f<sub>r</sub>', op: '=', rhs: `−N ${_fpF('dΦ<sub>B</sub>', 'dt')} ; √(R<sup>2</sup> + (X<sub>L</sub> − X<sub>C</sub>)<sup>2</sup>) ; ${_fpF('1', '2π√(LC)')}`, speech: 'Faraday emf equals minus N d phi by dt. LCR resonance frequency equals 1 over 2 pi root L C.', si: 'X_L = ωL · X_C = 1/(ωC) · cosφ = R/Z · I_rms = I₀/√2', tipEn: 'Lenz Law obeys Energy Conservation; Transformer works ONLY on AC.', tipHi: 'लेंज नियम ऊर्जा संरक्षण पर आधारित है; ट्रांसफॉर्मर केवल AC पर चलता है।' },
      { id: 'phy-optics', unitId: 'u6', unitEn: 'Unit 6: Ray & Wave Optics', unitHi: 'इकाई 6: प्रकाशिकी', ch: 'Ch 9–10', nameEn: 'Lens Maker & YDSE Fringe Width', nameHi: 'लेंस मेकर सूत्र व YDSE फ्रिंज चौड़ाई', lhs: `${_fpF('1', 'f')} ; β`, op: '=', rhs: `(μ − 1)(${_fpF('1', 'R<sub>1</sub>')} − ${_fpF('1', 'R<sub>2</sub>')}) ; ${_fpF('λD', 'd')}`, speech: 'Lens maker formula 1 by f equals mu minus 1 times 1 by R1 minus 1 by R2. Fringe width beta equals lambda D by d.', si: 'Power P = 1/f(m) Dioptre (D) · Brewster Law: μ = tan i_p', tipEn: 'TIR requires: Denser → Rarer medium & i > i_c (sin i_c = 1/μ).', tipHi: 'पूर्ण आंतरिक परावर्तन: सघन से विरल माध्यम व i > i_c (sin i_c = 1/μ)।' },
      { id: 'phy-modern', unitId: 'u7', unitEn: 'Unit 7–9: Modern Physics & Gates', unitHi: 'इकाई 7–9: आधुनिक भौतिकी व लॉजिक गेट', ch: 'Ch 11–14', nameEn: 'Photoelectric, de Broglie & Half-Life', nameHi: 'प्रकाश-विद्युत, डी-ब्रॉग्ली व अर्द्ध-आयु', lhs: 'K<sub>max</sub> ; λ ; T<sub>1/2</sub>', op: '=', rhs: `hν − φ<sub>0</sub> ; ${_fpF('h', 'mv')} = ${_fpF('12.27', '√V')} Å ; ${_fpF('0.693', 'λ')}`, speech: 'Photoelectric K max equals h nu minus phi naught. de Broglie lambda equals h by m v. Half life equals 0.693 by lambda.', si: 'h = 6.626×10⁻³⁴ J·s · 1 eV = 1.6×10⁻¹⁹ J · Eₙ = −13.6/n² eV', tipEn: 'Universal Gates: NAND & NOR · Truth tables are guaranteed BSEB VVI.', tipHi: 'सार्वत्रिक गेट: NAND व NOR · लॉजिक गेट की सत्यता सारणी VVI है।' }
    ],
    chemistry: [
      { id: 'chem-solutions', unitId: 'u1', unitEn: 'Unit 1: Solutions', unitHi: 'इकाई 1: विलयन', ch: 'Ch 1', nameEn: "Raoult's Law & Colligative Properties", nameHi: 'राउल्ट का नियम व अणुसंख्य गुणधर्म', lhs: 'ΔT<sub>b</sub> ; ΔT<sub>f</sub> ; π', op: '=', rhs: 'i·K<sub>b</sub>·m ; i·K<sub>f</sub>·m ; i·C·R·T', speech: 'Delta T b equals i K b m, Delta T f equals i K f m, osmotic pressure pi equals i C R T.', si: 'R = 0.0821 L·atm·K⁻¹mol⁻¹ · RLVP: (P°−Pₛ)/P° = x_B', tipEn: 'Molality (m) & Mole fraction (x) are temperature-independent.', tipHi: 'मोललता (m) व मोल प्रभाज (x) ताप पर निर्भर नहीं करते।' },
      { id: 'chem-nernst', unitId: 'u2', unitEn: 'Unit 2: Electrochemistry', unitHi: 'इकाई 2: वैद्युत रसायन', ch: 'Ch 2', nameEn: 'Nernst Equation & Faraday Laws', nameHi: 'नर्न्स्ट समीकरण व फैराडे नियम', lhs: 'E<sub>cell</sub> ; ΔG°', op: '=', rhs: `E°<sub>cell</sub> − ${_fpF('0.0591', 'n')} log Q ; −nFE°<sub>cell</sub>`, speech: 'Nernst equation E cell equals E naught minus 0.0591 by n log Q. Delta G naught equals minus n F E naught.', si: '1 Faraday = 96500 C·mol⁻¹ · Λₘ = (κ×1000)/M', tipEn: 'Kohlrausch Law: Λ°ₘ = xλ°₊ + yλ°₋ · Faraday 1st Law: w = Z·I·t.', tipHi: 'कोलराउश नियम: Λ°ₘ = xλ°₊ + yλ°₋ · फैराडे प्रथम नियम: w = Z·I·t।' },
      { id: 'chem-kinetics', unitId: 'u3', unitEn: 'Unit 3: Chemical Kinetics', unitHi: 'इकाई 3: रासायनिक बलगतिकी', ch: 'Ch 3', nameEn: 'First-Order Rate Constant & Half-Life', nameHi: 'प्रथम कोटि वेग स्थिरांक व अर्द्ध-आयु', lhs: 'k<sub>1</sub> ; t<sub>1/2</sub>(1st) ; k', op: '=', rhs: `${_fpF('2.303', 't')} log ${_fpF('[R]<sub>0</sub>', '[R]')} ; ${_fpF('0.693', 'k<sub>1</sub>')} ; A e<sup>−E<sub>a</sub>/RT</sup>`, speech: 'First order k equals 2.303 by t log R naught by R. Half life equals 0.693 by k.', si: 'Unit of k: Zero = mol·L⁻¹s⁻¹ · 1st = s⁻¹ · 2nd = L·mol⁻¹s⁻¹', tipEn: 'First-order t₁/₂ is independent of initial concentration [R]₀!', tipHi: 'प्रथम कोटि की अर्द्ध-आयु t₁/₂ प्रारंभिक सांद्रता [R]₀ पर निर्भर नहीं करती।' },
      { id: 'chem-dblock', unitId: 'u4', unitEn: 'Unit 4: d & f-Block + Coordination', unitHi: 'इकाई 4: d, f-ब्लॉक व उपसहसंयोजन', ch: 'Ch 4–5', nameEn: 'Spin-Only Magnetic Moment & CFSE', nameHi: 'चुंबकीय आघूर्ण (μ) व क्रिस्टल क्षेत्र', lhs: 'μ ; Δ<sub>t</sub>', op: '=', rhs: `√(n(n + 2)) BM ; ${_fpF('4', '9')} Δ<sub>o</sub>`, speech: 'Magnetic moment mu equals root n times n plus 2 Bohr Magneton.', si: 'n = unpaired e⁻ · Strong ligands: CN⁻, CO, en', tipEn: 'Zn, Cd, Hg (d¹⁰) are not true transition metals; Cu²⁺ (n=1) → 1.73 BM.', tipHi: 'Zn, Cd, Hg (d¹⁰) संक्रमण तत्व नहीं हैं; Cu²⁺ (n=1) → 1.73 BM।' },
      { id: 'chem-named-1', unitId: 'u6', unitEn: 'Unit 6–8: Organic Named Reactions', unitHi: 'इकाई 6–8: प्रमुख कार्बनिक अभिक्रियाएँ', ch: 'Ch 6–7', nameEn: 'Sandmeyer & Williamson Synthesis', nameHi: 'सैंडमायर व विलियमसन संश्लेषण', lhs: `ArN<sub>2</sub><sup>+</sup>Cl<sup>−</sup> + CuCl ; R–X + R'ONa`, op: '→', rhs: `Ar–Cl + N<sub>2</sub> ; R–O–R' + NaX (Ether)`, speech: 'Sandmeyer converts diazonium chloride to chlorobenzene. Williamson forms ether.', si: 'Reimer-Tiemann: Phenol + CHCl₃ + NaOH → Salicylaldehyde', tipEn: 'Kolbe Reaction: Phenol + NaOH + CO₂ → Salicylic acid.', tipHi: 'कोल्बे अभिक्रिया: फिनॉल + NaOH + CO₂ → सैलिसिलिक अम्ल।' },
      { id: 'chem-named-2', unitId: 'u6', unitEn: 'Unit 6–8: Organic Named Reactions', unitHi: 'इकाई 6–8: प्रमुख कार्बनिक अभिक्रियाएँ', ch: 'Ch 8', nameEn: 'Aldol, Cannizzaro & Rosenmund', nameHi: 'एल्डोल, कैनिज़ारो व रोज़ेनमुंड', lhs: 'Aldol (α-H) ; Cannizzaro (no α-H)', op: '→', rhs: 'β-hydroxy aldehyde (dil. NaOH) ; Alcohol + Acid salt (conc. NaOH)', speech: 'Aldol needs alpha hydrogen with dilute NaOH. Cannizzaro needs no alpha hydrogen with concentrated NaOH.', si: 'Rosenmund: RCOCl + H₂/(Pd-BaSO₄) → RCHO · Clemmensen: Zn-Hg/HCl', tipEn: 'Tollen (Ag mirror) & Fehling tests distinguish aldehydes from ketones.', tipHi: 'टॉलेन व फेहलिंग परीक्षण एल्डिहाइड व कीटोन में विभेद करते हैं।' },
      { id: 'chem-amines', unitId: 'u9', unitEn: 'Unit 9–10: Amines & Biomolecules', unitHi: 'इकाई 9–10: ऐमीन व जैव-अणु', ch: 'Ch 9–10', nameEn: 'Hofmann Bromamide & Carbylamine', nameHi: 'हॉफमैन ब्रोमामाइड व कार्बिलऐमीन', lhs: 'RCONH<sub>2</sub> + Br<sub>2</sub> + 4NaOH ; RNH<sub>2</sub> + CHCl<sub>3</sub> + 3KOH', op: '→', rhs: 'R–NH<sub>2</sub> (1 C less) ; R–NC (isocyanide)', speech: 'Hofmann bromamide produces primary amine with one less carbon. Carbylamine test is only for primary amines.', si: 'Hinsberg Reagent: C₆H₅SO₂Cl (distinguishes 1°, 2°, 3° amines)', tipEn: 'Aqueous basicity (ethyl): 2° > 3° > 1° > NH₃ · DNA pairing: A=T, G≡C.', tipHi: 'जलीय क्षारीयता (एथिल): 2° > 3° > 1° > NH₃ · कार्बिलऐमीन केवल 1° ऐमीन देते हैं।' }
    ],
    biology: [
      { id: 'bio-repro', unitId: 'u1', unitEn: 'Unit 6: Reproduction', unitHi: 'इकाई 6: जनन', ch: 'Ch 1–3', nameEn: 'Embryo Sac & Double Fertilisation', nameHi: 'भ्रूणकोष व दोहरा निषेचन', lhs: 'Embryo Sac ; Endosperm (PEN)', op: ':', rhs: '7-celled, 8-nucleate (Polygonum) ; Triploid (3n)', speech: 'Embryo sac is 7 celled and 8 nucleate. Endosperm is triploid 3n.', si: 'Ovulation = Day 14 (LH surge) · Gestation ≈ 280 days (9 months)', tipEn: 'Leydig cells secrete Testosterone · Sertoli cells nourish sperms.', tipHi: 'लेडिग कोशिकाएँ टेस्टोस्टेरोन स्रावित करती हैं; सर्टोली शुक्राणुओं को पोषण देती हैं।' },
      { id: 'bio-genetics', unitId: 'u2', unitEn: 'Unit 7: Genetics & Evolution', unitHi: 'इकाई 7: आनुवंशिकी व विकास', ch: 'Ch 4', nameEn: 'Mendelian & Incomplete Dom. Ratios', nameHi: 'मेंडल व अपूर्ण प्रभाविता अनुपात', lhs: 'Monohybrid ; Dihybrid ; Incomplete Dom.', op: ':', rhs: '3:1 (1:2:1) ; 9:3:3:1 ; 1:2:1 (Pheno = Geno)', speech: 'Monohybrid 3 is to 1, Dihybrid 9 is to 3 is to 3 is to 1, Incomplete dominance 1 is to 2 is to 1.', si: 'Down: Trisomy 21 (47) · Klinefelter: XXY (47) · Turner: XO (45)', tipEn: 'Test cross (F₁ × recessive): 1:1 (monohybrid), 1:1:1:1 (dihybrid).', tipHi: 'परीक्षार्थ संकरण अनुपात: एकसंकर 1:1 तथा द्विसंकर 1:1:1:1।' },
      { id: 'bio-dna', unitId: 'u2', unitEn: 'Unit 7: Genetics & Evolution', unitHi: 'इकाई 7: आनुवंशिकी व विकास', ch: 'Ch 5', nameEn: 'B-DNA Pitch, Codons & HGP', nameHi: 'DNA माप, कूट व HGP आँकड़े', lhs: 'DNA Pitch ; Codons ; HGP', op: ':', rhs: '3.4 nm (10 bp, 0.34 nm/bp) ; 64 (3 Stop: UAA, UAG, UGA) ; 3164.7 M bp', speech: 'DNA pitch is 3.4 nanometer, 10 base pairs per turn. 64 codons with 3 stop codons UAA, UAG, UGA.', si: 'Start Codon: AUG (Met) · Chargaff Rule: [A]=[T], [G]=[C]', tipEn: 'DNA replication is semiconservative (5′→3′); DNA Ligase joins Okazaki fragments.', tipHi: 'DNA प्रतिकृति अर्द्ध-संरक्षी (5′→3′) होती है; DNA लाइगेज ओकाज़ाकी खंड जोड़ता है।' },
      { id: 'bio-evolution', unitId: 'u2', unitEn: 'Unit 7: Genetics & Evolution', unitHi: 'इकाई 7: आनुवंशिकी व विकास', ch: 'Ch 6', nameEn: 'Hardy-Weinberg & Miller-Urey', nameHi: 'हार्डी-वीनबर्ग व मिलर-यूरे प्रयोग', lhs: 'Hardy-Weinberg ; Miller Gases', op: ':', rhs: 'p<sup>2</sup> + 2pq + q<sup>2</sup> = 1 ; CH<sub>4</sub>, H<sub>2</sub>, NH<sub>3</sub>, H<sub>2</sub>O (800°C)', speech: 'Hardy Weinberg: p squared plus 2 p q plus q squared equals 1.', si: 'H. habilis: 650–800 cc · H. erectus: 900 cc · Neanderthal: 1400 cc', tipEn: 'Homologous → Divergent evolution · Analogous → Convergent evolution.', tipHi: 'समजात अंग → अपसारी विकास · समवृत्ति अंग → अभिसारी विकास।' },
      { id: 'bio-health', unitId: 'u3', unitEn: 'Unit 8: Health & Microbes', unitHi: 'इकाई 8: मानव स्वास्थ्य व सूक्ष्मजीव', ch: 'Ch 7–8', nameEn: 'Diagnostic Tests & Bioactive Microbes', nameHi: 'रोग परीक्षण व उपयोगी सूक्ष्मजीव', lhs: 'Typhoid / AIDS ; Statins / Cyclosporin-A', op: ':', rhs: 'Widal / ELISA ; Monascus purpureus / Trichoderma polysporum', speech: 'Widal for typhoid, ELISA for AIDS. Statins from Monascus purpureus.', si: 'Antibody: H₂L₂ · Colostrum: IgA · Allergy: IgE · Clot buster: Streptokinase', tipEn: 'Malaria infective stage for human = Sporozoite (female Anopheles).', tipHi: 'मलेरिया की संक्रामक अवस्था स्पोरोज़ोइट है (मादा एनोफिलीज द्वारा)।' },
      { id: 'bio-biotech', unitId: 'u4', unitEn: 'Unit 9: Biotechnology', unitHi: 'इकाई 9: जैव प्रौद्योगिकी', ch: 'Ch 9–10', nameEn: 'EcoRI Site, PCR & Bt Cotton', nameHi: 'EcoRI स्थल, PCR व Bt कॉटन', lhs: 'EcoRI Site ; PCR Steps', op: ':', rhs: '5′-G↓AATTC-3′ ; Denaturation (94°C) → Annealing (55°C) → Extension (72°C)', speech: 'EcoRI cuts 5 prime G A A T T C 3 prime. PCR steps: Denaturation, Annealing, Extension with Taq polymerase.', si: 'Taq pol: Thermus aquaticus · Vector: pBR322 (ampᴿ, tetᴿ)', tipEn: 'cryIAc & cryIIAb control cotton bollworm; 1st transgenic cow: Rosie.', tipHi: 'cryIAc व cryIIAb कपास के मुकुल कृमि को नियंत्रित करते हैं; प्रथम ट्रांसजेनिक गाय: रोज़ी।' },
      { id: 'bio-ecology', unitId: 'u5', unitEn: 'Unit 10: Ecology & Biodiversity', unitHi: 'इकाई 10: पारिस्थितिकी व जैव विविधता', ch: 'Ch 11–13', nameEn: 'Logistic Growth & Species-Area', nameHi: 'समष्टि वृद्धि व जाति-क्षेत्र संबंध', lhs: 'Logistic ; Species-Area', op: ':', rhs: `${_fpF('dN', 'dt')} = rN(${_fpF('K − N', 'K')}) ; log S = log C + Z log A`, speech: 'Logistic growth dN by dt equals r N times K minus N by K. Species area log S equals log C plus Z log A.', si: '10% Law (Lindeman) · Z = 0.1–0.2 · India: 8.1% global biodiversity', tipEn: 'Years: Chipko (1974), EPA (1986), Montreal (1987), Rio Earth Summit (1992).', tipHi: 'प्रमुख वर्ष: चिपको (1974), EPA (1986), मॉन्ट्रियल (1987), रियो सम्मेलन (1992)।' }
    ],
    mathematics: [
      { id: 'math-itf', unitId: 'u1', unitEn: 'Unit 1: Relations & ITF', unitHi: 'इकाई 1: संबंध, फलन व प्रतिलोम त्रिकोणमिति', ch: 'Ch 1–2', nameEn: 'Inverse Trigonometric Identities', nameHi: 'प्रतिलोम त्रिकोणमितीय सर्वसमिकाएँ', lhs: 'sin<sup>−1</sup>x + cos<sup>−1</sup>x ; tan<sup>−1</sup>x + tan<sup>−1</sup>y', op: '=', rhs: `${_fpF('π', '2')} ; tan<sup>−1</sup>(${_fpF('x + y', '1 − xy')})`, speech: 'sin inverse x plus cos inverse x equals pi by 2. tan inverse x plus tan inverse y equals tan inverse x plus y over 1 minus xy.', si: 'Principal branches: sin⁻¹x ∈ [−π/2, π/2], cos⁻¹x ∈ [0, π]', tipEn: '2tan⁻¹x = sin⁻¹(2x/(1+x²)) = cos⁻¹((1−x²)/(1+x²)) — 100% BSEB MCQ!', tipHi: 'sin⁻¹x का मुख्य मान [−π/2, π/2] तथा cos⁻¹x का [0, π] बार-बार पूछा जाता है।' },
      { id: 'math-det', unitId: 'u2', unitEn: 'Unit 2: Matrices & Determinants', unitHi: 'इकाई 2: आव्यूह व सारणिक', ch: 'Ch 3–4', nameEn: 'Inverse, Adjoint & Determinant', nameHi: 'व्युत्क्रम, सहखंडज व सारणिक', lhs: 'A<sup>−1</sup> ; |adj A| ; |kA|', op: '=', rhs: `${_fpF('1', '|A|')} adj(A) ; |A|<sup>n−1</sup> ; k<sup>n</sup>|A|`, speech: 'A inverse equals 1 by determinant A times adjoint A. Determinant of adjoint A equals determinant A power n minus 1.', si: 'A·adj(A) = |A|Iₙ · (AB)⁻¹ = B⁻¹A⁻¹ · (AB)ᵀ = BᵀAᵀ', tipEn: 'Singular matrix iff |A| = 0; Skew-symmetric diagonal entries are 0.', tipHi: 'अव्युत्क्रमणीय आव्यूह में |A| = 0; विषम सममित के विकर्ण अवयव 0 होते हैं।' },
      { id: 'math-diff', unitId: 'u3', unitEn: 'Unit 3: Calculus (Diff. & Int.)', unitHi: 'इकाई 3: कलन (अवकलन व समाकलन)', ch: 'Ch 5–6', nameEn: 'Key Derivatives & Parametric Rule', nameHi: 'मुख्य अवकलज व प्राचलिक नियम', lhs: `${_fpF('d', 'dx')}(tan<sup>−1</sup>x) ; ${_fpF('d', 'dx')}(a<sup>x</sup>)`, op: '=', rhs: `${_fpF('1', '1 + x<sup>2</sup>')} ; a<sup>x</sup> log<sub>e</sub>a`, speech: 'Derivative of tan inverse x is 1 over 1 plus x squared. Derivative of a power x is a power x log a.', si: 'd/dx(sin⁻¹x) = 1/√(1−x²) · dy/dx = (dy/dt)/(dx/dt)', tipEn: 'Maxima: f′(c)=0 & f″(c)<0 · Minima: f′(c)=0 & f″(c)>0.', tipHi: 'उच्चिष्ठ: f′(c)=0, f″(c)<0 · निम्निष्ठ: f′(c)=0, f″(c)>0।' },
      { id: 'math-int', unitId: 'u3', unitEn: 'Unit 3: Calculus (Diff. & Int.)', unitHi: 'इकाई 3: कलन (अवकलन व समाकलन)', ch: 'Ch 7', nameEn: 'Standard Integrals & King Property', nameHi: 'मानक समाकल व निश्चित समाकलन गुण', lhs: '∫ e<sup>x</sup>[f(x)+f′(x)]dx ; ∫<sub>0</sub><sup>a</sup> f(x)dx', op: '=', rhs: 'e<sup>x</sup>f(x) + C ; ∫<sub>0</sub><sup>a</sup> f(a − x)dx', speech: 'Integral e to the x times f x plus f prime x equals e to the x f x plus C.', si: '∫ dx/(x²+a²) = (1/a)tan⁻¹(x/a)+C · ILATE rule for By Parts', tipEn: 'Odd function: ∫₋ₐᵃ f(x)dx = 0; Even function: 2∫₀ᵃ f(x)dx (5M VVI!).', tipHi: 'विषम फलन में ∫₋ₐᵃ f(x)dx = 0 तथा सम में 2∫₀ᵃ f(x)dx (5 अंक VVI)।' },
      { id: 'math-de', unitId: 'u3', unitEn: 'Unit 3: Calculus (Diff. & Int.)', unitHi: 'इकाई 3: कलन (अवकलन व समाकलन)', ch: 'Ch 9', nameEn: 'Linear Differential Equation & IF', nameHi: 'रैखिक अवकल समीकरण व IF', lhs: `${_fpF('dy', 'dx')} + Py = Q ⇒ IF`, op: '=', rhs: 'e<sup>∫P dx</sup> ; y·(IF) = ∫ Q·(IF) dx + C', speech: 'Integrating factor equals e to the integral P dx, solution y times IF equals integral Q times IF dx plus C.', si: 'Order = highest derivative · Degree = power of highest derivative', tipEn: 'Degree is undefined if derivative is inside sin(), log(), or e^().', tipHi: 'sin(dy/dx) या e^(dy/dx) होने पर घात (Degree) परिभाषित नहीं होती।' },
      { id: 'math-vec', unitId: 'u4', unitEn: 'Unit 4: Vectors & 3D Geometry', unitHi: 'इकाई 4: सदिश व त्रिविमीय ज्यामिति', ch: 'Ch 10', nameEn: 'Dot Product, Cross Product & Proj.', nameHi: 'अदिश, सदिश गुणनफल व प्रक्षेप', lhs: `${_fpV('a')}·${_fpV('b')} ; |${_fpV('a')}×${_fpV('b')}| ; Proj<sub>b</sub>(${_fpV('a')})`, op: '=', rhs: `|${_fpV('a')}||${_fpV('b')}|cosθ ; |${_fpV('a')}||${_fpV('b')}|sinθ ; ${_fpF(_fpV('a') + '·' + _fpV('b'), '|' + _fpV('b') + '|')}`, speech: 'a dot b equals mod a mod b cos theta. Mod a cross b equals mod a mod b sin theta.', si: 'î·î = 1 · î×ĵ = k̂ · Area of △ = ½|a×b|', tipEn: 'Perpendicular: a·b = 0 · Parallel/Collinear: a×b = 0.', tipHi: 'लंबवत सदिश: a·b = 0 · समांतर/संरेख सदिश: a×b = 0।' },
      { id: 'math-3d', unitId: 'u4', unitEn: 'Unit 4: Vectors & 3D Geometry', unitHi: 'इकाई 4: सदिश व त्रिविमीय ज्यामिति', ch: 'Ch 11', nameEn: 'Direction Cosines & Skew Lines', nameHi: 'दिक्-कोसाइन व विषमतलीय रेखाएँ', lhs: 'l<sup>2</sup> + m<sup>2</sup> + n<sup>2</sup> ; d', op: '=', rhs: `1 ; ${_fpF('|(' + _fpV('b') + '<sub>1</sub>×' + _fpV('b') + '<sub>2</sub>)·(' + _fpV('a') + '<sub>2</sub>−' + _fpV('a') + '<sub>1</sub>)|', '|' + _fpV('b') + '<sub>1</sub>×' + _fpV('b') + '<sub>2</sub>|')}`, speech: 'l squared plus m squared plus n squared equals 1. Shortest distance between skew lines.', si: 'cosθ = |a₁a₂ + b₁b₂ + c₁c₂| / (√Σa₁²·√Σa₂²)', tipEn: 'Shortest distance between skew lines is a guaranteed 5M BSEB question!', tipHi: 'विषमतलीय रेखाओं की न्यूनतम दूरी BSEB गणित का 5 अंक का VVI प्रश्न है।' },
      { id: 'math-prob', unitId: 'u6', unitEn: 'Unit 6: Probability', unitHi: 'इकाई 6: प्रायिकता', ch: 'Ch 13', nameEn: "Conditional Prob. & Bayes' Theorem", nameHi: 'सप्रतिबंध प्रायिकता व बेज़ प्रमेय', lhs: 'P(A|B) ; P(E<sub>i</sub>|A)', op: '=', rhs: `${_fpF('P(A ∩ B)', 'P(B)')} ; ${_fpF('P(E<sub>i</sub>)·P(A|E<sub>i</sub>)', 'Σ P(E<sub>k</sub>)·P(A|E<sub>k</sub>)')}`, speech: 'Conditional probability P of A given B equals P of A intersection B divided by P of B.', si: 'Independent: P(A∩B) = P(A)·P(B) · Binomial: Mean=np, Var=npq', tipEn: 'Always verify P(A∪B) = P(A) + P(B) − P(A∩B) and ΣP(Xᵢ) = 1.', tipHi: 'स्वतंत्र घटना: P(A∩B) = P(A)·P(B) तथा ΣP(Xᵢ) = 1 अवश्य जाँचें।' }
    ]
  };

  function splitFormulaExprPortal(raw) {
    const clean = String(raw || '').replace(/\s+/g, ' ').trim();
    const am = clean.match(/^(.{2,90}?)\s*(→|⇒|⇌|⟶)\s*(.+)$/);
    if (am) return { lhs: am[1].trim(), op: am[2], rhs: am[3].trim() };
    const em = clean.match(/^(.{1,80}?)\s*(=|∝|≈)\s*(.+)$/);
    if (em) return { lhs: em[1].trim(), op: em[2], rhs: em[3].trim() };
    const cm = clean.match(/^(.{2,80}?)\s*[:：–—-]\s*(.+)$/);
    if (cm) return { lhs: cm[1].trim(), op: ':', rhs: cm[2].trim() };
    const words = clean.split(' ');
    if (words.length > 4) return { lhs: words.slice(0, 3).join(' '), op: '→', rhs: words.slice(3).join(' ') };
    return { lhs: 'Key Fact', op: ':', rhs: clean };
  }

  function extractFormulaItemsForChapterPortal(ch, useEn) {
    const out = [];
    const seen = new Set();
    const push = (txt) => {
      const clean = String(txt || '').replace(/\s+/g, ' ').trim();
      if (clean.length < 4) return;
      const k = clean.toLowerCase().slice(0, 72);
      if (seen.has(k)) return;
      seen.add(k);
      out.push(clean);
    };
    const facts = (useEn && Array.isArray(ch.importantFactsEn) && ch.importantFactsEn.length)
      ? ch.importantFactsEn
      : (Array.isArray(ch.importantFacts) ? ch.importantFacts : []);
    facts.forEach(f => push(f));
    const groups = (useEn && Array.isArray(ch.keyPointGroupsEn) && ch.keyPointGroupsEn.length)
      ? ch.keyPointGroupsEn
      : (Array.isArray(ch.keyPointGroups) ? ch.keyPointGroups : []);
    groups.forEach(g => {
      (g.points || []).forEach(p => {
        if (/[=∝→λμεπΩ∆°²³]|SI|unit|मात्रक|सूत्र|नियम|Law|Formula|Constant|नियतांक|فرمولا/i.test(String(p || ''))) {
          push(`${g.heading ? g.heading + ': ' : ''}${p}`);
        }
      });
    });
    const tbl = (useEn && ch.tableEn) ? ch.tableEn : ch.table;
    if (tbl && Array.isArray(tbl.rows)) {
      tbl.rows.slice(0, 4).forEach(r => {
        if (Array.isArray(r) && r.length >= 2) push(`${r[0]} → ${r.slice(1).join(' | ')}`);
      });
    }
    return out.slice(0, 6);
  }

  function buildFormulaPocketDataPortal(subjectId, unitKey) {
    const safeSub = ['physics', 'chemistry', 'biology', 'mathematics'].includes(subjectId) ? subjectId : 'physics';
    const useEn = useEnglishFor(safeSub);
    const curatedAll = PORTAL_CURATED_FORMULAS[safeSub] || [];
    const units = [];
    const uSet = new Set();
    curatedAll.forEach(item => {
      if (!uSet.has(item.unitId)) {
        uSet.add(item.unitId);
        units.push({ id: item.unitId, label: useEn ? item.unitEn : item.unitHi });
      }
    });
    const activeUnit = (unitKey && unitKey !== 'ALL' && uSet.has(unitKey)) ? unitKey : 'ALL';
    const curated = activeUnit === 'ALL' ? curatedAll : curatedAll.filter(x => x.unitId === activeUnit);

    let cards = [];
    try {
      const subSummary = subjectSummaryById(safeSub);
      const chSums = (subSummary && Array.isArray(subSummary.chapterSummaries)) ? subSummary.chapterSummaries : [];
      const fullSub = getSubjectFull(safeSub, chSums.map(cs => cs.id)) || loadSubjectFull(safeSub) || { chapters: [] };
      cards = (fullSub.chapters || []).map(ch => ({
        chapterId: ch.id,
        title: chapterDisplayTitle(ch, useEn),
        items: extractFormulaItemsForChapterPortal(ch, useEn)
      })).filter(x => x.items.length > 0);
    } catch (_e) {
      cards = [];
    }
    return { subjectId: safeSub, useEn: useEn, units: units, curated: curated, cards: cards };
  }

  window.openFormulaPocketSheet = function (subjectId, unitKey) {
    const candidate = subjectId || qrSubjectId || 'physics';
    formulaSheetSubjectId = ['physics', 'chemistry', 'biology', 'mathematics'].includes(candidate) ? candidate : 'physics';
    formulaSheetUnitKey = unitKey || 'ALL';
    formulaSheetRevealed = {};
    formulaSheetOpen = true;
    renderActivePortalMode();
  };

  function renderPortalExtraModalsHtml() {
    let out = '';
    if (snapModalOpen) {
      const subs = loadSubjectsIndex();
      const activeSub = subjectSummaryById(snapSubjectId || qrSubjectId) || subs[0];
      const subId = activeSub ? activeSub.id : (qrSubjectId || 'biology');
      const chSums = (activeSub && activeSub.chapterSummaries) ? activeSub.chapterSummaries : [];
      if (!chSums.some(c => c.id === snapChapterId) && chSums[0]) snapChapterId = chSums[0].id;
      const isUr = subId === 'urdu' || containsUrduScript(snapFront) || containsUrduScript(snapBack);
      const savedList = loadCustomFlashcardsPortal().filter(c => c.subjectId === subId);
      out += `
        <div class="portal-modal-backdrop" id="portalSnapBackdrop">
          <div class="portal-modal-card">
            <div class="portal-modal-head">
              <div>
                <div style="font-weight:800;font-size:14.2px;color:var(--brand-dark);">📷 ${t('Snap-to-Flashcard (Photo OCR)', 'स्नैप-टू-फ़्लैशकार्ड (फ़ोटो OCR)')}</div>
                <div style="font-size:11.2px;color:var(--muted);">${t('Scan Hindi, English or Urdu notes directly into your personal flashcards.', 'हिंदी, English या उर्दू नोट्स स्कैन कर सीधे पर्सनल फ़्लैशकार्ड बनाएं।')}</div>
              </div>
              <button type="button" class="btn btn-sm" id="btnCloseSnapModal">✕</button>
            </div>
            <input type="file" id="portalSnapWebOcrFile" accept="image/*" capture="environment" style="display:none;" />
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
              <select id="portalSnapSubjectSel" style="flex:1;min-width:130px;padding:6px 8px;border-radius:8px;border:1px solid var(--border);background:var(--bg-soft,#f8fafc);color:var(--ink);">
                ${subs.map(s => `<option value="${esc(s.id)}" ${s.id === subId ? 'selected' : ''}>${esc(formatSubjectName(s))}</option>`).join('')}
              </select>
              <select id="portalSnapChapterSel" style="flex:1.4;min-width:150px;padding:6px 8px;border-radius:8px;border:1px solid var(--border);background:var(--bg-soft,#f8fafc);color:var(--ink);">
                ${chSums.map(c => `<option value="${c.id}" ${c.id === snapChapterId ? 'selected' : ''}>Ch ${c.id}. ${esc(chapterDisplayTitle(c, useEnglishFor(subId)).slice(0, 32))}</option>`).join('')}
              </select>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
              <button type="button" class="btn btn-primary btn-sm" id="btnTriggerSnapOcr">📷 ${t('Scan Photo (Hindi / English / Urdu)', 'फ़ोटो स्कैन करें (हिंदी / English / Urdu)')}</button>
              <button type="button" class="btn btn-sm" id="btnClearSnapFields">↺ ${t('Clear', 'साफ़ करें')}</button>
            </div>
            ${snapStatus ? `<div style="font-size:11.4px;font-weight:700;color:var(--brand);margin-bottom:6px;">${esc(snapStatus)}</div>` : ''}
            <div style="margin-bottom:8px;">
              <div style="font-size:11.4px;font-weight:800;margin-bottom:3px;">${t('Front (Question / Formula Title)', 'फ्रंट (प्रश्न / सूत्र शीर्षक)')}</div>
              <textarea id="portalSnapFront" class="snap-fc-textarea ${isUr ? 'rtl-urdu' : ''}" dir="${isUr ? 'rtl' : 'ltr'}" ${isUr ? 'lang="ur"' : ''} style="min-height:48px;" placeholder="${t('e.g., State Gauss Theorem & SI Unit...', 'जैसे: गॉस प्रमेय का सूत्र और मात्रक...')}">${esc(snapFront)}</textarea>
            </div>
            <div style="margin-bottom:10px;">
              <div style="font-size:11.4px;font-weight:800;margin-bottom:3px;">${t('Back (Scanned Answer / Explanation)', 'बैक (स्कैन किया उत्तर / व्याख्या)')}</div>
              <textarea id="portalSnapBack" class="snap-fc-textarea ${isUr ? 'rtl-urdu' : ''}" dir="${isUr ? 'rtl' : 'ltr'}" ${isUr ? 'lang="ur"' : ''} placeholder="${t('OCR scanned text appears here — edit before saving...', 'OCR से स्कैन किया टेक्स्ट यहाँ दिखेगा — संपादित कर सहेजें...')}">${esc(snapBack)}</textarea>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <span style="font-size:11.2px;color:var(--muted);">${t('Saved in this subject:', 'इस विषय में सहेजे कार्ड:')} <strong>${savedList.length}</strong></span>
              <button type="button" class="btn btn-ok btn-sm" id="btnSaveSnapFlashcard">💾 ${t('Save Custom Flashcard', 'फ़्लैशकार्ड सहेजें')}</button>
            </div>
            ${savedList.length ? `
              <div style="margin-top:10px;padding-top:8px;border-top:1px dashed var(--border);">
                <div style="font-size:11.4px;font-weight:800;margin-bottom:5px;">✨ ${t('Your Personal Snap Cards', 'आपके पर्सनल स्नैप कार्ड')}</div>
                ${savedList.slice(0, 6).map(fc => `
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;padding:6px 8px;border:1px solid var(--border);border-radius:8px;margin-bottom:5px;background:var(--bg-soft,#f8fafc);">
                    <div style="min-width:0;flex:1;" ${containsUrduScript(fc.front + fc.back) ? 'dir="rtl" lang="ur"' : ''}>
                      <div style="font-size:11.8px;font-weight:800;">Ch ${fc.chapterId} · ${esc(fc.front.slice(0, 70))}</div>
                      <div style="font-size:11.2px;color:var(--muted);">${esc(fc.back.slice(0, 96))}</div>
                    </div>
                    <button type="button" class="btn btn-sm" data-del-snap-fc="${esc(fc.id)}">✕</button>
                  </div>`).join('')}
              </div>` : ''}
          </div>
        </div>`;
    }
    if (formulaSheetOpen) {
      const data = buildFormulaPocketDataPortal(formulaSheetSubjectId || qrSubjectId || 'physics', formulaSheetUnitKey);
      const isReadingSheet = portalTtsPlaying && portalTtsSource === 'formula_sheet';
      const hideRhs = formulaSheetHideRhs;
      const extraCards = formulaSheetUnitKey === 'ALL' ? data.cards.slice(0, 6) : [];
      const totalRecallable = data.curated.length + extraCards.reduce((a, c) => a + Math.min(3, c.items.length), 0);
      const revealedCount = Object.keys(formulaSheetRevealed).filter(k => formulaSheetRevealed[k]).length;

      const renderFpRow = (key, lhsHtml, op, rhsHtml) => {
        const isRev = !hideRhs || Boolean(formulaSheetRevealed[key]);
        if (!hideRhs) {
          return `<div class="fp-formula-row"><span class="fp-lhs">${lhsHtml}</span><span class="fp-op">${esc(op)}</span><span class="fp-rhs">${rhsHtml}</span></div>`;
        }
        return `<button type="button" class="fp-formula-row recall-clickable ${isRev ? 'recall-revealed' : ''}" data-fp-reveal-id="${esc(key)}">
          <span class="fp-lhs">${lhsHtml}</span>
          <span class="fp-op">${esc(op)}</span>
          ${isRev ? `<span class="fp-rhs">${rhsHtml}</span>` : `<span class="fp-rhs-hidden-wrap"><span class="fp-rhs">${rhsHtml}</span><span class="fp-rhs-tap-hint">👁 ${t('Tap to Reveal', 'देखने हेतु टैप')}</span></span>`}
        </button>`;
      };

      out += `
        <div class="portal-modal-backdrop" id="portalFormulaBackdrop">
          <div class="portal-modal-card" style="max-width:780px;">
            <div class="portal-modal-head">
              <div>
                <div style="font-weight:900;font-size:14.4px;color:var(--brand-dark);">📐 ${t('All-Formula Pocket Sheet', 'ऑल-फ़ॉर्मूला पॉकेट शीट')}</div>
                <div style="font-size:11.1px;color:var(--muted);">${t('1-Page Exam-Day Cheat Sheet · Formulas, SI Units, Constants & Board VVI Tips', '1-पेज परीक्षा-दिन चीट शीट · सूत्र, SI मात्रक, नियतांक व बोर्ड VVI टिप्स')}</div>
              </div>
              <button type="button" class="btn btn-sm" id="btnCloseFormulaSheet">✕</button>
            </div>
            <div class="fp-subject-pills">
              ${PORTAL_FP_TABS.map(tab => `
                <button type="button" class="fp-subject-pill ${data.subjectId === tab.id ? 'active' : ''}" data-portal-fp-sub="${tab.id}">
                  <span>${tab.icon}</span><span>${data.useEn ? tab.en : tab.hi}</span>
                </button>`).join('')}
            </div>
            <div class="fp-toolbar-row">
              <select id="portalFormulaUnitSel" style="flex:1;min-width:155px;padding:6px 8px;border-radius:8px;border:1px solid var(--border);background:var(--card);color:var(--ink);font-size:11.8px;font-weight:700;">
                <option value="ALL" ${formulaSheetUnitKey === 'ALL' ? 'selected' : ''}>${t('All Units (Complete Sheet)', 'सभी इकाइयाँ (पूर्ण शीट)')}</option>
                ${data.units.map(u => `<option value="${esc(u.id)}" ${formulaSheetUnitKey === u.id ? 'selected' : ''}>${esc(u.label)}</option>`).join('')}
              </select>
              <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                <button type="button" class="btn btn-sm fp-recall-btn ${hideRhs ? 'active' : ''}" id="btnPortalToggleHideRhs">${hideRhs ? `👁 ${t('Show All RHS', 'सभी सूत्र दिखाएँ')}` : `👁 ${t('Hide RHS to Test Memory', 'याददाश्त टेस्ट (RHS छिपाएँ)')}`}</button>
                <button type="button" class="btn btn-sm" id="btnFormulaSheetListen">${isReadingSheet ? `⏹ ${t('Stop', 'रोकें')}` : `🔊 ${t('Listen', 'सुनें')}`}</button>
                <button type="button" class="tts-speed-btn active" id="btnFormulaSheetSpeed">⚡ ${portalTtsRate}x</button>
                <button type="button" class="btn btn-primary btn-sm" id="btnPrintFormulaPocket">📥 ${t('Save 1-Page A4 PDF', '1-पेज A4 PDF सेव')}</button>
              </div>
            </div>
            ${hideRhs ? `
              <div class="fp-recall-banner">
                <span>🧠 ${t(`Memory Test Active · Tap blurred formula to reveal (${revealedCount}/${totalRecallable})`, `मेमोरी टेस्ट चालू · छिपे सूत्र पर टैप करें (${revealedCount}/${totalRecallable})`)}</span>
                <div style="display:flex;gap:6px;">
                  <button type="button" class="btn btn-sm" id="btnPortalFpHideAll">↺ ${t('Hide All', 'सब छिपाएँ')}</button>
                  <button type="button" class="btn btn-sm" id="btnPortalFpRevealAll">✓ ${t('Reveal All', 'सब दिखाएँ')}</button>
                </div>
              </div>` : ''}
            <div class="formula-pocket-grid">
              ${data.curated.map(item => `
                <div class="formula-pocket-card">
                  <div class="formula-pocket-ch"><span>${esc(data.useEn ? item.nameEn : item.nameHi)}</span><span class="fp-ch-badge">${esc(item.ch)}</span></div>
                  ${renderFpRow(item.id, item.lhs, item.op, item.rhs)}
                  <div class="fp-si-meta"><strong>${t('SI Unit & Constants:', 'SI मात्रक व नियतांक:')}</strong> ${escMath(item.si)}</div>
                  <div class="fp-vvi-tip"><strong>⚡ ${t('Board VVI Tip:', 'बोर्ड VVI टिप:')}</strong> ${escMath(data.useEn ? item.tipEn : item.tipHi)}</div>
                </div>`).join('')}
            </div>
            ${extraCards.length ? `
              <div class="fp-section-divider"><span>📚 ${t('NCERT Chapter Quick-Facts & Laws', 'NCERT अध्याय मुख्य सूत्र व नियम')}</span><span>${extraCards.length} ${t('Chapters', 'अध्याय')}</span></div>
              <div class="formula-pocket-grid">
                ${extraCards.map(c => `
                  <div class="formula-pocket-card">
                    <div class="formula-pocket-ch"><span>Ch ${c.chapterId}. ${esc(c.title)}</span><span class="fp-ch-badge">NCERT</span></div>
                    <ul>${c.items.slice(0, 3).map((it, idx) => {
                      const sp = splitFormulaExprPortal(it);
                      return `<li>${renderFpRow('pch-' + data.subjectId + '-' + c.chapterId + '-' + idx, escMath(sp.lhs), sp.op, escMath(sp.rhs))}</li>`;
                    }).join('')}</ul>
                  </div>`).join('')}
              </div>` : ''}
          </div>
        </div>`;
    }
    return out;
  }

  function bindPortalExtraModalEvents() {
    const snapBg = document.getElementById('portalSnapBackdrop');
    if (snapBg) {
      snapBg.onclick = function (e) { if (e.target === snapBg) { snapModalOpen = false; renderActivePortalMode(); } };
    }
    const btnCloseSnap = document.getElementById('btnCloseSnapModal');
    if (btnCloseSnap) btnCloseSnap.onclick = function () { snapModalOpen = false; renderActivePortalMode(); };
    const subSel = document.getElementById('portalSnapSubjectSel');
    if (subSel) {
      subSel.onchange = function () {
        snapSubjectId = subSel.value;
        const s = subjectSummaryById(snapSubjectId);
        snapChapterId = (s && s.chapterSummaries && s.chapterSummaries[0]) ? s.chapterSummaries[0].id : 1;
        renderActivePortalMode();
      };
    }
    const chSel = document.getElementById('portalSnapChapterSel');
    if (chSel) chSel.onchange = function () { snapChapterId = Number(chSel.value || 1); };
    const fInp = document.getElementById('portalSnapFront');
    if (fInp) fInp.oninput = function () { snapFront = fInp.value; };
    const bInp = document.getElementById('portalSnapBack');
    if (bInp) bInp.oninput = function () { snapBack = bInp.value; };
    const btnClrSnap = document.getElementById('btnClearSnapFields');
    if (btnClrSnap) btnClrSnap.onclick = function () { snapFront = ''; snapBack = ''; snapStatus = ''; renderActivePortalMode(); };
    const webSnapFile = document.getElementById('portalSnapWebOcrFile');
    if (webSnapFile) {
      webSnapFile.onchange = async function () {
        const file = webSnapFile.files && webSnapFile.files[0];
        if (!file) return;
        snapStatus = t('Scanning photo...', 'फ़ोटो स्कैन हो रही है...');
        renderActivePortalMode();
        let found = '';
        try {
          if (typeof window.TextDetector === 'function' && typeof createImageBitmap === 'function') {
            const bmp = await createImageBitmap(file);
            const blocks = await new window.TextDetector().detect(bmp);
            found = blocks.map(b => String((b && b.rawValue) || '').trim()).filter(Boolean).join('\n').trim();
          }
        } catch (_e) {}
        if (found) {
          const lines = found.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
          if (!snapFront.trim() && lines.length >= 2) {
            snapFront = lines[0].slice(0, 140);
            snapBack = lines.slice(1).join('\n');
          } else {
            snapBack = snapBack.trim() ? `${snapBack.trim()}\n${found}` : found;
          }
          snapStatus = t('✓ Photo OCR scanned! Review & save.', '✓ फ़ोटो OCR स्कैन पूरा! सहेजें।');
        } else {
          snapStatus = t('📷 Photo loaded. Full Hindi/English/Urdu OCR runs on Android APK.', '📷 फ़ोटो लोड हुई। पूर्ण OCR Android APK में चलता है।');
        }
        renderActivePortalMode();
      };
    }
    const btnScanSnap = document.getElementById('btnTriggerSnapOcr');
    if (btnScanSnap) {
      btnScanSnap.onclick = function () {
        if (window.AndroidBridge && typeof window.AndroidBridge.captureAndRecognizeAnswer === 'function') {
          snapStatus = t('Opening Camera / Gallery OCR (Hindi, English & Urdu)...', 'कैमरा / गैलरी OCR खुल रहा है...');
          renderActivePortalMode();
          try { window.AndroidBridge.captureAndRecognizeAnswer('snap_flashcard'); return; } catch (_e) {}
        }
        if (webSnapFile) { webSnapFile.value = ''; webSnapFile.click(); }
      };
    }
    const btnSaveSnap = document.getElementById('btnSaveSnapFlashcard');
    if (btnSaveSnap) {
      btnSaveSnap.onclick = function () {
        const frontTxt = String(snapFront || '').trim();
        const backTxt = String(snapBack || '').trim();
        if (!frontTxt && !backTxt) {
          snapStatus = t('Please scan a photo or enter text first.', 'कृपया पहले फ़ोटो स्कैन करें या टेक्स्ट लिखें।');
          renderActivePortalMode();
          return;
        }
        const subId = snapSubjectId || qrSubjectId || 'biology';
        const cardFront = frontTxt || backTxt.split(/\r?\n/)[0].slice(0, 110);
        const cardBack = backTxt || frontTxt;
        const list = loadCustomFlashcardsPortal();
        list.unshift({
          id: 'snap_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          subjectId: subId,
          chapterId: Number(snapChapterId || 1),
          front: cardFront,
          back: cardBack,
          tag: '📷 Snap Card',
          createdAt: Date.now(),
          isUrdu: subId === 'urdu' || containsUrduScript(cardFront + ' ' + cardBack)
        });
        saveCustomFlashcardsPortal(list);
        snapFront = '';
        snapBack = '';
        snapStatus = t('✓ Saved to your Flashcards!', '✓ आपके फ़्लैशकार्ड में सहेजा गया!');
        triggerCompletionPop(t('Snap Flashcard Saved!', 'स्नैप फ़्लैशकार्ड सहेजा गया!'));
        qrSubjectId = subId;
        qrChapterId = Number(snapChapterId || 1);
        qrCardIdx = 0;
        qrCardFlipped = false;
        renderActivePortalMode();
      };
    }
    document.querySelectorAll('[data-del-snap-fc]').forEach(btn => {
      btn.onclick = function () {
        const id = this.getAttribute('data-del-snap-fc');
        const next = loadCustomFlashcardsPortal().filter(c => c.id !== id);
        saveCustomFlashcardsPortal(next);
        renderActivePortalMode();
      };
    });

    const formBg = document.getElementById('portalFormulaBackdrop');
    if (formBg) {
      formBg.onclick = function (e) { if (e.target === formBg) { formulaSheetOpen = false; stopSpeechReadAloud(); renderActivePortalMode(); } };
    }
    const btnCloseForm = document.getElementById('btnCloseFormulaSheet');
    if (btnCloseForm) btnCloseForm.onclick = function () { formulaSheetOpen = false; stopSpeechReadAloud(); renderActivePortalMode(); };
    document.querySelectorAll('[data-portal-fp-sub]').forEach(btn => {
      btn.onclick = function () {
        formulaSheetSubjectId = btn.getAttribute('data-portal-fp-sub') || 'physics';
        formulaSheetUnitKey = 'ALL';
        formulaSheetRevealed = {};
        renderActivePortalMode();
      };
    });
    const unitSel = document.getElementById('portalFormulaUnitSel');
    if (unitSel) unitSel.onchange = function () { formulaSheetUnitKey = unitSel.value || 'ALL'; formulaSheetRevealed = {}; renderActivePortalMode(); };
    const btnHideRhs = document.getElementById('btnPortalToggleHideRhs');
    if (btnHideRhs) btnHideRhs.onclick = function () { formulaSheetHideRhs = !formulaSheetHideRhs; formulaSheetRevealed = {}; renderActivePortalMode(); };
    const btnFpHideAll = document.getElementById('btnPortalFpHideAll');
    if (btnFpHideAll) btnFpHideAll.onclick = function () { formulaSheetRevealed = {}; renderActivePortalMode(); };
    const btnFpRevAll = document.getElementById('btnPortalFpRevealAll');
    if (btnFpRevAll) {
      btnFpRevAll.onclick = function () {
        const d = buildFormulaPocketDataPortal(formulaSheetSubjectId || qrSubjectId || 'physics', formulaSheetUnitKey);
        const next = {};
        d.curated.forEach(item => { next[item.id] = true; });
        if (formulaSheetUnitKey === 'ALL') {
          d.cards.slice(0, 6).forEach(c => {
            c.items.slice(0, 3).forEach((_, idx) => { next['pch-' + d.subjectId + '-' + c.chapterId + '-' + idx] = true; });
          });
        }
        formulaSheetRevealed = next;
        renderActivePortalMode();
      };
    }
    document.querySelectorAll('[data-fp-reveal-id]').forEach(btn => {
      btn.onclick = function () {
        const k = btn.getAttribute('data-fp-reveal-id');
        if (!k) return;
        formulaSheetRevealed[k] = !formulaSheetRevealed[k];
        renderActivePortalMode();
      };
    });
    const btnFormListen = document.getElementById('btnFormulaSheetListen');
    if (btnFormListen) {
      btnFormListen.onclick = function () {
        if (portalTtsPlaying && portalTtsSource === 'formula_sheet') {
          stopSpeechReadAloud();
          renderActivePortalMode();
          return;
        }
        const data = buildFormulaPocketDataPortal(formulaSheetSubjectId || qrSubjectId || 'physics', formulaSheetUnitKey);
        const speechTxt = data.curated.map(c => `${data.useEn ? c.nameEn : c.nameHi}. ${c.speech}`).join(' ');
        const lang = data.useEn ? 'en' : 'hi';
        if (speechTxt) speakPortalOffline(speechTxt, lang, 'formula_sheet');
        renderActivePortalMode();
      };
    }
    const btnFormSpd = document.getElementById('btnFormulaSheetSpeed');
    if (btnFormSpd) {
      btnFormSpd.onclick = function () {
        cyclePortalTtsRate();
        renderActivePortalMode();
      };
    }
    const btnPrintForm = document.getElementById('btnPrintFormulaPocket');
    if (btnPrintForm) {
      btnPrintForm.onclick = function () {
        const data = buildFormulaPocketDataPortal(formulaSheetSubjectId || qrSubjectId || 'physics', formulaSheetUnitKey);
        const tabMeta = PORTAL_FP_TABS.find(x => x.id === data.subjectId);
        const subName = tabMeta ? (data.useEn ? tabMeta.en : tabMeta.hi) : data.subjectId;
        const uObj = data.units.find(u => u.id === formulaSheetUnitKey);
        const scopeTitle = uObj ? ` · ${uObj.label}` : '';
        const curatedHtml = data.curated.map(item => `
          <div class="b">
            <div class="t"><span>${esc(data.useEn ? item.nameEn : item.nameHi)}</span><span class="tg">${esc(item.ch)}</span></div>
            <div class="eq"><strong>${item.lhs}</strong> <span class="op">${esc(item.op)}</span> ${item.rhs}</div>
            <div class="si"><strong>SI / Key:</strong> ${escMath(item.si)}</div>
            <div class="tp"><strong>VVI Tip:</strong> ${escMath(data.useEn ? item.tipEn : item.tipHi)}</div>
          </div>`).join('');
        const extraHtml = (formulaSheetUnitKey === 'ALL' ? data.cards.slice(0, 6) : []).map(c => `
          <div class="b"><div class="t">Ch ${c.chapterId}. ${esc(c.title)}</div><ul>${c.items.slice(0, 3).map(it => `<li>${escMath(it)}</li>`).join('')}</ul></div>`).join('');
        const docHtml = `<!DOCTYPE html><html lang="${data.useEn ? 'en' : 'hi'}"><head><meta charset="utf-8"/><style>@page{size:A4 portrait;margin:6.5mm;}*{box-sizing:border-box;}body{background:#FFFFFF;color:#0f172a;font-family:'Noto Sans Devanagari',sans-serif;font-size:8.5pt;line-height:1.28;margin:0;padding:4mm;}.h{border-bottom:2px solid #0f4c5c;padding-bottom:4px;margin-bottom:6px;font-weight:800;font-size:11.2pt;color:#0f4c5c;display:flex;justify-content:space-between;}.c{column-count:2;column-gap:7px;}.b{break-inside:avoid;border:1px solid #cbd5e1;border-radius:5px;padding:5px 6px;margin-bottom:6px;background:#FFFFFF;}.t{display:flex;justify-content:space-between;font-weight:800;color:#0f4c5c;border-bottom:1px solid #e2e8f0;padding-bottom:2px;margin-bottom:3px;}.tg{font-size:7.3pt;color:#475569;background:#f1f5f9;padding:1px 4px;border-radius:3px;}.eq{background:#f8fafc;border:1px solid #e2e8f0;border-radius:4px;padding:3px 5px;margin-bottom:3px;font-size:8.9pt;}.op{color:#0f4c5c;font-weight:900;}.si{font-size:7.8pt;color:#334155;margin-bottom:2px;}.tp{font-size:7.8pt;color:#92400e;background:#fffbeb;border-left:2.5px solid #f59e0b;padding:2px 5px;border-radius:3px;}.math-vec{display:inline-flex;flex-direction:column;align-items:center;justify-content:flex-end;font-style:italic;font-weight:700;padding:0 0.08em;line-height:1;}.math-vec::before{content:"→";display:block;font-style:normal;font-size:0.62em;line-height:0.55;margin-bottom:0.05em;}.math-frac{display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;margin:0 0.14em;line-height:1.05;font-size:0.86em;}.math-frac .math-num{border-bottom:1px solid currentColor;padding:0 0.18em 0.05em;}.math-frac .math-den{padding:0.05em 0.18em 0;}ul{margin:0;padding-left:13px;}li{margin:1.5px 0;}</style></head><body><div class="h"><span>📐 ${esc(subName)}${esc(scopeTitle)} — 1-Page Formula Pocket Sheet</span><span>BSEB Class 12 (2027)</span></div><div class="c">${curatedHtml}${extraHtml}</div></body></html>`;
        if (window.AndroidBridge && typeof window.AndroidBridge.saveSilentPdf === 'function') {
          window.AndroidBridge.saveSilentPdf(docHtml, `BSEB_Formula_Sheet_${data.subjectId}.pdf`);
        } else if (window.AndroidBridge && typeof window.AndroidBridge.printCustomHtmlDocument === 'function') {
          window.AndroidBridge.printCustomHtmlDocument(docHtml, `BSEB_Formula_Pocket_${data.subjectId}`);
        } else if (window.AndroidBridge && typeof window.AndroidBridge.exportPdfReport === 'function') {
          window.AndroidBridge.exportPdfReport(`BSEB_Saarthi_Formula_Sheet_${data.subjectId}`);
        } else {
          window.print();
        }
      };
    }
  }

  let portalChapterQuiz = null;
  const PORTAL_CQ_SCORES_KEY = 'bseb_ncert_chapter_quiz_scores_v1';
  function loadPortalChapterQuizScores() {
    try {
      const raw = localStorage.getItem(PORTAL_CQ_SCORES_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_e) {
      return {};
    }
  }
  function savePortalChapterQuizScore(subjectId, chapterId, score, total) {
    const scores = loadPortalChapterQuizScores();
    const key = `${subjectId}:${chapterId}`;
    const prev = scores[key];
    scores[key] = {
      bestScore: prev ? Math.max(prev.bestScore || 0, score) : score,
      total: total,
      attempts: ((prev && prev.attempts) || 0) + 1,
      lastScore: score,
      lastPlayedAt: Date.now()
    };
    try { localStorage.setItem(PORTAL_CQ_SCORES_KEY, JSON.stringify(scores)); } catch (_e) {}
  }
  function shufflePortalArr(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }
  function buildPortalChapter10Quiz(subjectId, chapter) {
    const isUrdu = subjectId === 'urdu';
    const useEn = useEnglishFor(subjectId);
    const chapterTitle = isUrdu
      ? `سبق ${chapter.id}: ${chapter.titleHindi}`
      : useEn
        ? `Chapter ${chapter.id}: ${chapter.titleEnglish || chapter.titleHindi}`
        : `अध्याय ${chapter.id}: ${chapter.titleHindi}`;
    const rawPool = [];
    const seen = new Set();
    const pushMcq = (m) => {
      const qText = String(mcqQuestionText(m, useEn) || '').trim();
      const opts = mcqOptionsList(m, useEn).map(o => String(o || '').trim()).filter(Boolean);
      if (!qText || opts.length < 2) return;
      const k = qText.toLowerCase().slice(0, 96);
      if (seen.has(k)) return;
      seen.add(k);
      rawPool.push(m);
    };
    (chapter.mcqs || []).forEach(pushMcq);
    if (chapter.expected2027 && Array.isArray(chapter.expected2027.mcqs)) {
      chapter.expected2027.mcqs.forEach(pushMcq);
    }
    if (rawPool.length < 10) {
      const pairs = [];
      const tbl = (useEn && chapter.tableEn) ? chapter.tableEn : chapter.table;
      if (tbl && Array.isArray(tbl.rows)) {
        tbl.rows.forEach(r => {
          if (Array.isArray(r) && r.length >= 2) {
            const l = String(r[0] || '').trim();
            const v = String(r[1] || '').trim();
            if (l.length >= 2 && v.length >= 2 && l !== v) {
              pairs.push({
                prompt: useEn ? `What corresponds to "${l}" in this chapter?` : (isUrdu ? `"${l}" کا درست تعلق کس سے ہے؟` : `इस अध्याय में "${l}" का सही संबंध किससे है?`),
                answer: v,
                detail: `${l}: ${r.slice(1).join(' · ')}`
              });
            }
          }
        });
      }
      const facts = (useEn && Array.isArray(chapter.importantFactsEn) && chapter.importantFactsEn.length)
        ? chapter.importantFactsEn
        : (Array.isArray(chapter.importantFacts) ? chapter.importantFacts : []);
      facts.forEach(f => {
        const clean = String(f || '').replace(/\s+/g, ' ').trim();
        const sep = clean.indexOf(':') > 2 && clean.indexOf(':') < 65 ? clean.indexOf(':') : (clean.indexOf('=') > 1 && clean.indexOf('=') < 45 ? clean.indexOf('=') : -1);
        if (sep > 0) {
          const l = clean.slice(0, sep).trim();
          const v = clean.slice(sep + 1).trim();
          if (l.length >= 3 && v.length >= 2) {
            pairs.push({
              prompt: useEn ? `Which NCERT statement completes "${l}"?` : (isUrdu ? `"${l}" کے لیے درست NCERT بیان کون سا ہے؟` : `"${l}" के लिए सही NCERT तथ्य कौन सा है?`),
              answer: v,
              detail: clean
            });
          }
        }
      });
      const ansPool = Array.from(new Set(pairs.map(p => p.answer).filter(a => a.length >= 2)));
      for (let pi = 0; pi < pairs.length && rawPool.length < 10; pi++) {
        const p = pairs[pi];
        const dists = shufflePortalArr(ansPool.filter(a => a.toLowerCase() !== p.answer.toLowerCase())).slice(0, 3);
        if (dists.length < 3) continue;
        const opts = shufflePortalArr([p.answer].concat(dists));
        pushMcq({
          question: p.prompt,
          questionEn: p.prompt,
          options: opts,
          optionsEn: opts,
          correctIndex: Math.max(0, opts.indexOf(p.answer)),
          explanation: p.detail,
          explanationEn: p.detail,
          chapterId: chapter.id
        });
      }
    }
    const picked = shufflePortalArr(rawPool.slice()).slice(0, 10);
    const questions = picked.map((m, i) => {
      const qText = String(mcqQuestionText(m, useEn) || '').trim();
      const origOpts = mcqOptionsList(m, useEn).map(o => String(o || '').trim());
      const safeCi = Math.max(0, Math.min(origOpts.length - 1, Number(m.correctIndex) || 0));
      const indexed = origOpts.map((text, oi) => ({ text: text, ok: oi === safeCi }));
      shufflePortalArr(indexed);
      const newCi = Math.max(0, indexed.findIndex(x => x.ok));
      const subMeta = resolveQuestionSubTopicPortal(subjectId, chapter.id, `${m.question || ''} ${m.questionEn || ''}`, useEn);
      const expTxt = mcqExplanationText(m, useEn) || (useEn ? `Correct NCERT option: ${(indexed[newCi] && indexed[newCi].text) || ''}.` : `सही NCERT उत्तर: ${(indexed[newCi] && indexed[newCi].text) || ''}।`);
      return {
        id: `pcq_${subjectId}_${chapter.id}_${i}`,
        question: qText,
        options: indexed.map(x => x.text),
        correctIndex: newCi,
        explanation: expTxt,
        subTopicLabel: subMeta.subTopicLabel || inferTopicForText(chapter, qText, useEn),
        subTopicMeta: subMeta,
        year: m.year || '',
        rawMcq: m
      };
    });
    return {
      subjectId: subjectId,
      chapterId: chapter.id,
      chapterTitle: chapterTitle,
      isUrdu: isUrdu,
      questions: questions,
      idx: 0,
      answers: {},
      startedAt: Date.now(),
      finishedAt: null,
      finished: false,
      reviewFilter: 'all'
    };
  }
  function finalizePortalChapterQuiz(session) {
    if (!session || session.finished) return;
    session.finished = true;
    session.finishedAt = Date.now();
    const total = Math.max(1, session.questions.length);
    let score = 0;
    session.questions.forEach((q, i) => { if (session.answers[i] === q.correctIndex) score++; });
    savePortalChapterQuizScore(session.subjectId, session.chapterId, score, total);
    recordTodayStudyDatePortal();
    syncPortalStudyXp();
    const pct = Math.round((score / total) * 100);
    triggerCompletionPop(t(`Chapter Quiz: ${score}/${total} (${pct}%)`, `अध्याय क्विज़: ${score}/${total} (${pct}%)`));
  }
  function evaluatePortalChapterQuizPick(session, qIdx, optIdx) {
    const q = session && session.questions[qIdx];
    if (!q || session.answers[qIdx] !== undefined || session.finished) return;
    session.answers[qIdx] = optIdx;
    const ok = optIdx === q.correctIndex;
    recordTopicAttempt(session.subjectId, session.chapterId, q.subTopicLabel, ok, Object.assign({}, q.subTopicMeta || {}, { lastSource: 'mcq' }));
    const mkId = `${session.subjectId}_${session.chapterId}_${hashStr(String((q.rawMcq && q.rawMcq.question) || q.question).slice(0, 80))}`;
    if (ok) clearMistakeById(mkId);
    else recordMistakeMcq(session.subjectId, session.chapterId, q.rawMcq, q.subTopicMeta);
    if (Object.keys(session.answers).length >= session.questions.length) {
      finalizePortalChapterQuiz(session);
    }
  }
  function renderPortalChapterQuizHtml(session) {
    const total = session.questions.length;
    if (!total) return `<div class="weak-meta">${t('No MCQs available for this chapter yet.', 'इस अध्याय के लिए अभी MCQ उपलब्ध नहीं हैं।')}</div>`;
    const ansKeys = Object.keys(session.answers).map(Number);
    const answeredCount = ansKeys.length;
    let correctCnt = 0;
    ansKeys.forEach(i => { if (session.questions[i] && session.answers[i] === session.questions[i].correctIndex) correctCnt++; });
    const accPct = answeredCount > 0 ? Math.round((correctCnt / answeredCount) * 100) : 0;
    const bestScores = loadPortalChapterQuizScores();
    const bestRec = bestScores[`${session.subjectId}:${session.chapterId}`];
    const letters = ['A', 'B', 'C', 'D'];
    const subObj = subjectSummaryById(session.subjectId);
    const chSums = (subObj && Array.isArray(subObj.chapterSummaries)) ? subObj.chapterSummaries : [];
    const nextCh = chSums.find(c => c.id > session.chapterId);

    const header = `
      <div class="cq-header">
        <div style="min-width:0;flex:1;" ${session.isUrdu ? 'dir="rtl" lang="ur"' : ''}>
          <h3 class="cq-title">${esc(session.chapterTitle)}</h3>
          <div class="cq-meta-line" style="direction:ltr;">
            <span>${t('NCERT 10-Question MCQ Quiz', 'NCERT 10-प्रश्न MCQ क्विज़')}</span>
            <span>·</span>
            <span>${t('Score', 'स्कोर')}: <strong>${correctCnt}/${answeredCount || total}</strong>${answeredCount > 0 ? ` (${accPct}%)` : ''}</span>
            ${bestRec ? `<span>·</span><span>${t('Best', 'सर्वश्रेष्ठ')}: <strong>${bestRec.bestScore}/${bestRec.total}</strong></span>` : ''}
          </div>
        </div>
        <button type="button" class="btn btn-sm" id="btnPortalCqRetake" data-rev-action="cq-retake">↻ ${t('New Shuffle', 'पुनः प्रयास')}</button>
      </div>`;

    if (session.finished) {
      const pct = Math.round((correctCnt / total) * 100);
      const wrongCnt = total - correctCnt;
      const sec = Math.max(1, Math.round(((session.finishedAt || Date.now()) - session.startedAt) / 1000));
      const timeStr = sec >= 60 ? `${Math.floor(sec / 60)}m ${sec % 60}s` : `${sec}s`;
      const standing = pct >= 90 ? t('Board Ready', 'बोर्ड तैयार') : (pct >= 70 ? t('Proficient', 'अच्छा प्रदर्शन') : (pct >= 50 ? t('Developing', 'अभ्यास जारी रखें') : t('Needs Revision', 'पुनरावृत्ति आवश्यक')));
      const reviewRows = session.questions.map((q, i) => ({ q: q, i: i, picked: session.answers[i], ok: session.answers[i] === q.correctIndex })).filter(r => session.reviewFilter === 'missed' ? !r.ok : true);
      return `
        ${header}
        <div class="cq-summary-metrics">
          <div class="cq-metric-cell"><div class="cq-metric-label">${t('Instant Score', 'त्वरित स्कोर')}</div><div class="cq-metric-val" style="color:${pct >= 70 ? 'var(--ok)' : (pct >= 50 ? 'var(--warn)' : 'var(--danger)')};">${correctCnt} / ${total}</div></div>
          <div class="cq-metric-cell"><div class="cq-metric-label">${t('Accuracy', 'सटीकता')}</div><div class="cq-metric-val">${pct}%</div></div>
          <div class="cq-metric-cell"><div class="cq-metric-label">${t('Standing', 'मूल्यांकन')}</div><div class="cq-metric-val" style="font-size:14.5px;padding-top:3px;">${esc(standing)}</div></div>
          <div class="cq-metric-cell"><div class="cq-metric-label">${t('Time', 'समय')}</div><div class="cq-metric-val">${esc(timeStr)}</div></div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <strong style="font-size:12.4px;">${t('Answer Key & Explanations', 'उत्तर कुंजी व व्याख्या')}</strong>
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn btn-sm ${session.reviewFilter === 'all' ? 'btn-primary' : ''}" data-rev-action="cq-filter" data-portal-cq-filter="all">${t(`All (${total})`, `सभी (${total})`)}</button>
            <button type="button" class="btn btn-sm ${session.reviewFilter === 'missed' ? 'btn-primary' : ''}" data-rev-action="cq-filter" data-portal-cq-filter="missed">${t(`Missed (${wrongCnt})`, `गलत (${wrongCnt})`)}</button>
          </div>
        </div>
        <div class="cq-review-list ${session.isUrdu ? 'rtl-urdu' : ''}" ${session.isUrdu ? 'dir="rtl" lang="ur"' : ''}>
          ${reviewRows.length === 0
            ? `<div style="font-size:12.4px;color:var(--ok);font-weight:700;padding:8px 0;">✓ ${t('Perfect score! Zero missed questions.', 'शानदार! कोई भी प्रश्न गलत नहीं हुआ।')}</div>`
            : reviewRows.map(r => {
                const pTxt = typeof r.picked === 'number' && r.q.options[r.picked] ? `${letters[r.picked]}. ${r.q.options[r.picked]}` : t('Skipped', 'छोड़ा गया');
                const cTxt = `${letters[r.q.correctIndex] || 'A'}. ${r.q.options[r.q.correctIndex] || ''}`;
                return `<div class="cq-review-item">
                  <div class="cq-review-head" style="direction:ltr;">
                    <span style="color:var(--muted);">Q${r.i + 1} · ${esc(r.q.subTopicLabel)}</span>
                    <span style="color:${r.ok ? 'var(--ok)' : 'var(--danger)'};">${r.ok ? `✓ ${t('Correct', 'सही')}` : `✕ ${t('Incorrect', 'गलत')}`}</span>
                  </div>
                  <div class="cq-review-q">${escMath(r.q.question)}</div>
                  <div class="cq-review-ans">
                    ${!r.ok ? `<div style="color:var(--danger);"><strong>${t('Your Answer:', 'आपका उत्तर:')}</strong> ${escMath(pTxt)}</div>` : ''}
                    <div style="color:var(--ok);"><strong>${t('Correct NCERT Key:', 'सही NCERT उत्तर:')}</strong> ${escMath(cTxt)}</div>
                    <div>${escMath(r.q.explanation)}</div>
                  </div>
                </div>`;
              }).join('')}
        </div>
        <div class="cq-footer-nav">
          <button type="button" class="btn btn-primary btn-sm" id="btnPortalCqRetakeBottom" data-rev-action="cq-retake">↻ ${t('Retake Quiz', 'फिर से क्विज़ दें')}</button>
          ${nextCh ? `<button type="button" class="btn btn-sm" id="btnPortalCqNextCh" data-rev-action="cq-next-ch" data-next-ch="${nextCh.id}">${t(`Next: Ch ${nextCh.id} Quiz →`, `अगला: अध्याय ${nextCh.id} क्विज़ →`)}</button>` : ''}
        </div>`;
    }

    const curIdx = Math.max(0, Math.min(total - 1, session.idx));
    const curQ = session.questions[curIdx];
    const picked = session.answers[curIdx];
    const isAns = picked !== undefined;
    const isOk = isAns && picked === curQ.correctIndex;
    const ratio = Math.max(0.05, answeredCount / total);
    const isReadingQ = portalTtsPlaying && portalTtsSource === 'portal_cq';
    return `
      ${header}
      <div class="cq-progress-track"><div class="cq-progress-fill" style="transform:scaleX(${ratio});"></div></div>
      <div class="cq-num-strip">
        ${session.questions.map((q, i) => {
          const a = session.answers[i];
          const cls = i === curIdx ? (a === undefined ? 'current' : (a === q.correctIndex ? 'correct current' : 'wrong current')) : (a === undefined ? '' : (a === q.correctIndex ? 'correct' : 'wrong'));
          const mk = a === undefined ? '' : (a === q.correctIndex ? '✓' : '✕');
          return `<button type="button" class="cq-num-btn ${cls}" data-rev-action="cq-jump" data-portal-cq-jump="${i}">${i + 1}${mk ? `<span>${mk}</span>` : ''}</button>`;
        }).join('')}
      </div>
      <div class="cq-question-stage ${session.isUrdu ? 'rtl-urdu' : ''}" ${session.isUrdu ? 'dir="rtl" lang="ur"' : ''}>
        <div class="cq-q-kicker" style="direction:ltr;">
          <span>${t(`Question ${curIdx + 1} of ${total}`, `प्रश्न ${curIdx + 1} / ${total}`)} · ${esc(curQ.subTopicLabel)}${curQ.year ? ` · BSEB ${esc(curQ.year)}` : ''}</span>
          <button type="button" class="btn btn-sm" id="btnPortalCqListen" data-rev-action="cq-listen">${isReadingQ ? `⏹ ${t('Stop', 'रोकें')}` : `🔊 ${t('Listen', 'सुनें')}`}</button>
        </div>
        <div class="cq-q-text">${escMath(curQ.question)}</div>
        <div class="cq-options-list">
          ${curQ.options.map((opt, oi) => {
            let cls = '';
            let badge = '';
            if (isAns) {
              if (oi === curQ.correctIndex) { cls = 'is-correct'; badge = `<span class="cq-opt-state ok">✓ ${t('Correct', 'सही')}</span>`; }
              else if (oi === picked) { cls = 'is-wrong'; badge = `<span class="cq-opt-state err">✕ ${t('Your pick', 'गलत')}</span>`; }
            }
            return `<button type="button" class="cq-opt-btn ${cls}" data-rev-action="cq-pick" data-portal-cq-pick="${oi}" ${isAns ? 'disabled' : ''}>
              <span class="cq-opt-left"><span class="cq-opt-key">${letters[oi] || oi + 1}</span><span>${escMath(opt)}</span></span>
              ${badge}
            </button>`;
          }).join('')}
        </div>
        ${isAns ? `<div class="cq-feedback-box ${isOk ? 'ok' : 'err'}">
          <div class="cq-feedback-head" style="color:${isOk ? 'var(--ok)' : 'var(--danger)'};">
            <span>${isOk ? `✓ ${t('Correct Answer!', 'बिल्कुल सही उत्तर!')}` : `✕ ${t(`Incorrect · Correct Option: ${letters[curQ.correctIndex] || 'A'}`, `गलत · सही विकल्प: ${letters[curQ.correctIndex] || 'A'}`)}`}</span>
            <span style="font-size:11.2px;color:var(--muted);">${t('Running Score', 'स्कोर')}: ${correctCnt}/${answeredCount} (${accPct}%)</span>
          </div>
          <div class="cq-feedback-body">${escMath(curQ.explanation)}</div>
        </div>` : ''}
      </div>
      <div class="cq-footer-nav">
        <button type="button" class="btn btn-sm" id="btnPortalCqPrev" data-rev-action="cq-prev" ${curIdx === 0 ? 'disabled' : ''}>◀ ${t('Previous', 'पिछला')}</button>
        <span style="font-size:11.6px;color:var(--muted);">${answeredCount}/${total} ${t('answered', 'हल किए')}</span>
        <div style="display:flex;gap:6px;">
          ${curIdx < total - 1
            ? `<button type="button" class="btn btn-primary btn-sm" id="btnPortalCqNext" data-rev-action="cq-next">${t('Next Question →', 'अगला प्रश्न →')}</button>`
            : `<button type="button" class="btn btn-primary btn-sm" id="btnPortalCqFinish" data-rev-action="cq-finish">${t('Evaluate Score', 'स्कोर देखें')} ✓</button>`}
          ${answeredCount > 0 && curIdx < total - 1 ? `<button type="button" class="btn btn-sm" id="btnPortalCqFinishEarly" data-rev-action="cq-finish">${t('Finish', 'समाप्त')}</button>` : ''}
        </div>
      </div>`;
  }
  function bindPortalChapterQuizEvents() {
    // Chapter Quiz events (cq-retake, cq-jump, cq-pick, cq-prev, cq-next, cq-finish, cq-filter, cq-listen, cq-next-ch)
    // are handled via the single delegated #app click listener inside bindRevisionEvents().
  }

  /* =====================================================================
     NCERT CHAPTER REVISION COUNTDOWN TIMER & FOCUS SESSION TRACKER
     ===================================================================== */
  const PORTAL_FOCUS_STORAGE_KEY = 'bseb_chapter_focus_sessions_v1';

  function loadPortalFocusStore() {
    try {
      const raw = localStorage.getItem(PORTAL_FOCUS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            byChapter: (parsed.byChapter && typeof parsed.byChapter === 'object') ? parsed.byChapter : {},
            history: Array.isArray(parsed.history) ? parsed.history.slice(0, 50) : [],
          };
        }
      }
    } catch {}
    return { byChapter: {}, history: [] };
  }

  let portalFocusStore = loadPortalFocusStore();

  function savePortalFocusStore() {
    try { localStorage.setItem(PORTAL_FOCUS_STORAGE_KEY, JSON.stringify(portalFocusStore)); } catch {}
  }

  const portalFocusTimer = {
    logOpen: false,
    subjectId: '',
    chapterId: 1,
    chapterTitle: '',
    durationMin: 25,
    remainingSec: 25 * 60,
    elapsedSec: 0,
    running: false,
    handle: null,
    statusMsg: '',
  };

  function getPortalChapterFocusStat(subjectId, chapterId) {
    const key = `${subjectId}_${chapterId}`;
    const existing = portalFocusStore.byChapter[key];
    if (existing) return existing;
    return { totalMinutes: 0, sessionsCount: 0, lastFocusedAt: '' };
  }

  function getPortalTodayFocusMin() {
    const todayPrefix = new Date().toISOString().slice(0, 10);
    return portalFocusStore.history
      .filter(h => h && typeof h.endedAt === 'string' && h.endedAt.startsWith(todayPrefix))
      .reduce((sum, h) => sum + (Number(h.minutes) || 0), 0);
  }

  function formatPortalFocusClock(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function playPortalFocusChime() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.001, now + idx * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.11, now + idx * 0.14 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.34);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.14);
        osc.stop(now + idx * 0.14 + 0.36);
      });
    } catch {}
  }

  function stopPortalFocusInterval() {
    if (portalFocusTimer.handle !== null) {
      clearInterval(portalFocusTimer.handle);
      portalFocusTimer.handle = null;
    }
    portalFocusTimer.running = false;
    try {
      if (window.AndroidBridge && window.AndroidBridge.setFocusTimerActive) {
        window.AndroidBridge.setFocusTimerActive(false);
      }
    } catch (_e) {}
  }

  function updatePortalFocusDomLive() {
    const totalSec = Math.max(60, portalFocusTimer.durationMin * 60);
    const pct = Math.min(100, Math.max(0, Math.round(((totalSec - portalFocusTimer.remainingSec) / totalSec) * 100)));
    const formatted = formatPortalFocusClock(portalFocusTimer.remainingSec);
    document.querySelectorAll('[data-portal-focus-clock]').forEach(el => {
      el.textContent = formatted;
      el.classList.toggle('running', portalFocusTimer.running && portalFocusTimer.remainingSec > 60);
      el.classList.toggle('low', portalFocusTimer.running && portalFocusTimer.remainingSec <= 60);
    });
    document.querySelectorAll('[data-portal-focus-progress]').forEach(el => {
      el.style.width = `${pct}%`;
    });
  }

  function logPortalFocusSession(autoCompleted) {
    const ft = portalFocusTimer;
    const mins = autoCompleted
      ? ft.durationMin
      : Math.max(1, Math.round(ft.elapsedSec / 60));
    if (!ft.subjectId || mins <= 0) return;

    const nowIso = new Date().toISOString();
    const key = `${ft.subjectId}_${ft.chapterId}`;
    const prev = portalFocusStore.byChapter[key] || { totalMinutes: 0, sessionsCount: 0, lastFocusedAt: '' };
    portalFocusStore.byChapter[key] = {
      totalMinutes: (Number(prev.totalMinutes) || 0) + mins,
      sessionsCount: (Number(prev.sessionsCount) || 0) + 1,
      lastFocusedAt: nowIso,
    };
    portalFocusStore.history = [
      {
        id: `pf_${Date.now()}`,
        subjectId: ft.subjectId,
        chapterId: ft.chapterId,
        chapterTitle: ft.chapterTitle || `Ch ${ft.chapterId}`,
        minutes: mins,
        targetMinutes: ft.durationMin,
        completed: !!autoCompleted,
        endedAt: nowIso,
      },
      ...portalFocusStore.history,
    ].slice(0, 50);

    savePortalFocusStore();
    recordTodayStudyDatePortal();
    syncPortalStudyXp();
    stopPortalFocusInterval();
    ft.remainingSec = ft.durationMin * 60;
    ft.elapsedSec = 0;
    ft.statusMsg = autoCompleted
      ? t(`Focus session completed: +${mins} min logged for Ch ${ft.chapterId}`, `फ़ोकस सत्र पूरा: अध्याय ${ft.chapterId} के +${mins} मिनट दर्ज`)
      : t(`Logged ${mins} min focus for Ch ${ft.chapterId}`, `अध्याय ${ft.chapterId} का ${mins} मिनट फ़ोकस दर्ज`);
    if (autoCompleted) playPortalFocusChime();
    renderRevisionView();
  }

  function startPortalFocusCountdown(subjectId, chapterId, chapterTitle) {
    const ft = portalFocusTimer;
    const switched = ft.subjectId !== subjectId || ft.chapterId !== chapterId;
    if (switched) {
      stopPortalFocusInterval();
      ft.subjectId = subjectId;
      ft.chapterId = chapterId;
      ft.chapterTitle = chapterTitle;
      ft.remainingSec = ft.durationMin * 60;
      ft.elapsedSec = 0;
    } else {
      ft.chapterTitle = chapterTitle;
    }
    if (ft.remainingSec <= 0) {
      ft.remainingSec = ft.durationMin * 60;
      ft.elapsedSec = 0;
    }
    ft.statusMsg = '';
    ft.running = true;
    try {
      if (window.AndroidBridge && window.AndroidBridge.setFocusTimerActive) {
        window.AndroidBridge.setFocusTimerActive(true);
      }
    } catch (_e) {}
    if (ft.handle !== null) clearInterval(ft.handle);
    ft.handle = setInterval(function () {
      if (!portalFocusTimer.running) return;
      portalFocusTimer.remainingSec = Math.max(0, portalFocusTimer.remainingSec - 1);
      portalFocusTimer.elapsedSec += 1;
      updatePortalFocusDomLive();
      if (portalFocusTimer.remainingSec <= 0) {
        logPortalFocusSession(true);
      }
    }, 1000);
    renderRevisionView();
  }

  function renderPortalFocusBarHtml(subjectId, chapterId, chapterTitle) {
    const ft = portalFocusTimer;
    const isSameChapter = ft.subjectId === subjectId && ft.chapterId === chapterId;
    const activeDuration = ft.durationMin;
    const displayRemaining = isSameChapter ? ft.remainingSec : activeDuration * 60;
    const totalSec = Math.max(60, activeDuration * 60);
    const pct = isSameChapter ? Math.min(100, Math.max(0, Math.round(((totalSec - displayRemaining) / totalSec) * 100))) : 0;
    const isRunningHere = isSameChapter && ft.running;
    const hasProgressHere = isSameChapter && ft.elapsedSec >= 10;

    const chStat = getPortalChapterFocusStat(subjectId, chapterId);
    const todayMin = getPortalTodayFocusMin();
    const chHistory = portalFocusStore.history.filter(h => h.subjectId === subjectId && Number(h.chapterId) === Number(chapterId)).slice(0, 6);
    const presets = [15, 25, 45, 60];

    return `
      <div class="focus-session-bar" data-portal-focus-bar="1">
        <div class="focus-top-row">
          <div class="focus-left-meta">
            <div class="focus-title">
              <span>⏱ ${t('Chapter Focus Session', 'अध्याय फ़ोकस सत्र')}</span>
              <span style="font-weight:600;color:var(--muted);">· ${esc(chapterTitle)}</span>
            </div>
            <div class="focus-sub-meta">
              ${t('This chapter:', 'इस अध्याय में:')} <strong>${chStat.totalMinutes} ${t('min', 'मिनट')}</strong> (${chStat.sessionsCount} ${t(chStat.sessionsCount === 1 ? 'session' : 'sessions', 'सत्र')}) · ${t('Today:', 'आज:')} <strong>${todayMin} ${t('min', 'मिनट')}</strong>
            </div>
          </div>
          <div class="focus-clock-group">
            <div class="focus-clock-readout ${isRunningHere ? (displayRemaining <= 60 ? 'low' : 'running') : ''}" data-portal-focus-clock>${formatPortalFocusClock(displayRemaining)}</div>
            <button type="button" class="btn ${isRunningHere ? '' : 'btn-primary'} btn-sm" id="btnPortalFocusStartPause" data-sub="${esc(subjectId)}" data-ch="${chapterId}" data-title="${esc(chapterTitle)}">
              ${isRunningHere ? `⏸ ${t('Pause', 'रोकें')}` : (hasProgressHere ? `▶ ${t('Resume', 'जारी रखें')}` : `▶ ${t('Start', 'शुरू करें')}`)}
            </button>
          </div>
        </div>
        <div class="focus-progress-track">
          <div class="focus-progress-fill" data-portal-focus-progress style="width:${pct}%"></div>
        </div>
        ${ft.statusMsg ? `<div class="focus-status-note">✓ ${esc(ft.statusMsg)}</div>` : ''}
        <div class="focus-controls-row">
          <div class="focus-preset-group" role="group" aria-label="${t('Timer duration', 'टाइमर अवधि')}">
            ${presets.map(m => `<button type="button" class="focus-preset-btn ${activeDuration === m ? 'active' : ''}" data-portal-focus-preset="${m}" data-sub="${esc(subjectId)}" data-ch="${chapterId}" data-title="${esc(chapterTitle)}">${m}m</button>`).join('')}
          </div>
          <div class="focus-action-btns">
            ${hasProgressHere ? `<button type="button" class="btn btn-ok btn-sm" id="btnPortalFocusLogNow">✓ ${t('Complete & Log', 'सत्र दर्ज करें')}</button>` : ''}
            ${(hasProgressHere || isRunningHere) ? `<button type="button" class="btn btn-sm" id="btnPortalFocusReset">↺ ${t('Reset', 'रीसेट')}</button>` : ''}
            <button type="button" class="btn btn-sm" id="btnPortalFocusToggleLog">${ft.logOpen ? t('Hide Log', 'लॉग छुपाएं') : `${t('Session Log', 'सत्र लॉग')} (${chStat.sessionsCount})`}</button>
          </div>
        </div>
        ${ft.logOpen ? `
          <div class="focus-log-panel">
            <div class="focus-log-head">
              <span>${t('Recent Sessions · This Chapter', 'हाल के सत्र · यह अध्याय')}</span>
              ${chHistory.length > 0 ? `<button type="button" class="btn btn-sm" id="btnPortalFocusClearLog" data-sub="${esc(subjectId)}" data-ch="${chapterId}">${t('Clear Chapter Log', 'लॉग हटाएं')}</button>` : ''}
            </div>
            ${chHistory.length === 0
              ? `<div style="font-size:11.6px;color:var(--muted);">${t('No focus sessions logged for this chapter yet. Start the countdown to record your first revision block.', 'इस अध्याय के लिए अभी कोई फ़ोकस सत्र दर्ज नहीं है। पहला रिवीज़न ब्लॉक रिकॉर्ड करने के लिए टाइमर शुरू करें।')}</div>`
              : `<div class="focus-log-list">
                  ${chHistory.map(entry => {
                    const dt = new Date(entry.endedAt);
                    const when = isNaN(dt.getTime()) ? '' : dt.toLocaleString(studyMedium !== 'en' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
                    return `
                      <div class="focus-log-row">
                        <span>${entry.completed ? '✓' : '•'} <strong>${entry.minutes} ${t('min', 'मिनट')}</strong> <span style="color:var(--muted);">/ ${entry.targetMinutes}m · ${entry.completed ? t('Completed', 'पूर्ण') : t('Logged', 'दर्ज')}</span></span>
                        <span style="color:var(--muted);">${esc(when)}</span>
                      </div>
                    `;
                  }).join('')}
                </div>`}
          </div>
        ` : ''}
      </div>
    `;
  }

  function bindPortalFocusEvents() {
    const btnStartPause = document.getElementById('btnPortalFocusStartPause');
    if (btnStartPause) {
      btnStartPause.onclick = function () {
        const sub = this.getAttribute('data-sub') || qrSubjectId;
        const ch = Number(this.getAttribute('data-ch') || qrChapterId || 1);
        const title = this.getAttribute('data-title') || `Ch ${ch}`;
        const isSame = portalFocusTimer.subjectId === sub && portalFocusTimer.chapterId === ch;
        if (isSame && portalFocusTimer.running) {
          stopPortalFocusInterval();
          renderRevisionView();
        } else {
          startPortalFocusCountdown(sub, ch, title);
        }
      };
    }

    document.querySelectorAll('[data-portal-focus-preset]').forEach(btn => {
      btn.onclick = function () {
        const mins = Number(this.getAttribute('data-portal-focus-preset') || 25);
        const sub = this.getAttribute('data-sub') || qrSubjectId;
        const ch = Number(this.getAttribute('data-ch') || qrChapterId || 1);
        const title = this.getAttribute('data-title') || `Ch ${ch}`;
        stopPortalFocusInterval();
        portalFocusTimer.subjectId = sub;
        portalFocusTimer.chapterId = ch;
        portalFocusTimer.chapterTitle = title;
        portalFocusTimer.durationMin = mins;
        portalFocusTimer.remainingSec = mins * 60;
        portalFocusTimer.elapsedSec = 0;
        portalFocusTimer.statusMsg = '';
        renderRevisionView();
      };
    });

    const btnReset = document.getElementById('btnPortalFocusReset');
    if (btnReset) {
      btnReset.onclick = function () {
        stopPortalFocusInterval();
        portalFocusTimer.remainingSec = portalFocusTimer.durationMin * 60;
        portalFocusTimer.elapsedSec = 0;
        portalFocusTimer.statusMsg = '';
        renderRevisionView();
      };
    }

    const btnLogNow = document.getElementById('btnPortalFocusLogNow');
    if (btnLogNow) {
      btnLogNow.onclick = function () {
        logPortalFocusSession(false);
      };
    }

    const btnToggleLog = document.getElementById('btnPortalFocusToggleLog');
    if (btnToggleLog) {
      btnToggleLog.onclick = function () {
        portalFocusTimer.logOpen = !portalFocusTimer.logOpen;
        renderRevisionView();
      };
    }

    const btnClearLog = document.getElementById('btnPortalFocusClearLog');
    if (btnClearLog) {
      btnClearLog.onclick = function () {
        const sub = this.getAttribute('data-sub') || qrSubjectId;
        const ch = Number(this.getAttribute('data-ch') || qrChapterId || 1);
        delete portalFocusStore.byChapter[`${sub}_${ch}`];
        portalFocusStore.history = portalFocusStore.history.filter(h => !(h.subjectId === sub && Number(h.chapterId) === ch));
        savePortalFocusStore();
        portalFocusTimer.statusMsg = '';
        renderRevisionView();
      };
    }
  }

  function getQrActiveChapterIds(subSummary) {
    const chSums = (subSummary && subSummary.chapterSummaries) ? subSummary.chapterSummaries : [];
    const validIds = new Set(chSums.map(c => c.id));
    const chosen = Array.from(qrSelectedChapters).filter(id => validIds.has(id));
    if (chosen.length > 0) return chosen.sort((a, b) => a - b);
    const fallback = validIds.has(qrChapterId) ? qrChapterId : (chSums[0] ? chSums[0].id : 1);
    return [fallback];
  }

  function getQrActiveChapters(subjectId, subSummary) {
    const ids = getQrActiveChapterIds(subSummary);
    const fullSub = getSubjectFull(subjectId, ids);
    const chs = (fullSub.chapters || []).filter(c => ids.includes(c.id));
    if (chs.length > 0) return chs;
    return (fullSub.chapters || []).slice(0, 1);
  }

  function getChapterNcertTopicsPortal(subjectId, chapterId, chapterObj) {
    if (chapterObj && Array.isArray(chapterObj.ncertTopics) && chapterObj.ncertTopics.length) {
      portalChapterTopicsCache.set(subjectId + ':' + chapterId, chapterObj.ncertTopics);
      return chapterObj.ncertTopics;
    }
    const cached = portalChapterTopicsCache.get(subjectId + ':' + chapterId);
    if (cached && cached.length) return cached;
    const fromTax = portalTopicTaxonomy && portalTopicTaxonomy[subjectId] && portalTopicTaxonomy[subjectId][String(chapterId)];
    if (Array.isArray(fromTax) && fromTax.length) return fromTax;
    try {
      const chCached = subjectChapterCache.get(subjectId + ':' + chapterId);
      if (chCached && Array.isArray(chCached.ncertTopics) && chCached.ncertTopics.length) {
        portalChapterTopicsCache.set(subjectId + ':' + chapterId, chCached.ncertTopics);
        return chCached.ncertTopics;
      }
    } catch (e) {}
    return [];
  }

  function ensureChapterTopicsLoadedPortal(subjectId, chapterId) {
    const existing = getChapterNcertTopicsPortal(subjectId, chapterId, null);
    if (existing.length) return existing;
    try {
      const full = getSubjectFull(subjectId, [chapterId]);
      const ch = full && full.chapters && full.chapters.find(c => Number(c.id) === Number(chapterId));
      if (ch) return getChapterNcertTopicsPortal(subjectId, chapterId, ch);
    } catch (e) {}
    return [];
  }

  const PORTAL_STOP_WORDS = new Set(['the','and','for','with','from','into','that','this','their','about','between','based','basic','part','unit','chapter','ncert','bseb','class','एवं','और','के','का','की','में','पर','से','को','द्वारा','एक','तथा','व']);

  function tokenizeTopicPortal(raw) {
    return String(raw || '')
      .toLowerCase()
      .replace(/[()[\]{}.,;:!?—–\-/'"+=<>•·|]/g, ' ')
      .split(/\s+/)
      .map(w => w.trim())
      .filter(w => w.length >= 3 && !PORTAL_STOP_WORDS.has(w));
  }

  function buildSelectedTopicBucketsPortal(subjectId, topicIdsSet, subTopicIdsSet) {
    const buckets = new Map();
    if ((!topicIdsSet || topicIdsSet.size === 0) && (!subTopicIdsSet || subTopicIdsSet.size === 0)) return buckets;
    const sub = subjectSummaryById(subjectId);
    const chIds = ((sub && sub.chapterSummaries) || []).map(c => c.id);
    chIds.forEach(chId => {
      const topics = getChapterNcertTopicsPortal(subjectId, chId, null);
      const kws = new Set();
      const phrases = [];
      const matchedTopicIds = new Set();
      const matchedSubTopicIds = new Set();
      topics.forEach(t => {
        const tSel = topicIdsSet && topicIdsSet.has(t.id);
        const subs = Array.isArray(t.subTopics) ? t.subTopics : [];
        const pickedSubs = subs.filter(st => subTopicIdsSet && subTopicIdsSet.has(st.id));
        if (pickedSubs.length > 0) {
          if (subs.length > 0 && pickedSubs.length === subs.length) matchedTopicIds.add(t.id);
          pickedSubs.forEach(st => {
            matchedSubTopicIds.add(st.id);
            if (st.titleEn) phrases.push(st.titleEn.toLowerCase());
            if (st.titleHi) phrases.push(st.titleHi.toLowerCase());
            tokenizeTopicPortal(`${st.titleEn || ''} ${st.titleHi || ''}`).forEach(w => kws.add(w));
          });
          tokenizeTopicPortal(`${t.titleEn || ''} ${t.titleHi || ''}`).forEach(w => kws.add(w));
        } else if (tSel) {
          matchedTopicIds.add(t.id);
          if (t.titleEn) phrases.push(t.titleEn.toLowerCase());
          if (t.titleHi) phrases.push(t.titleHi.toLowerCase());
          tokenizeTopicPortal(`${t.titleEn || ''} ${t.titleHi || ''}`).forEach(w => kws.add(w));
          subs.forEach(st => {
            matchedSubTopicIds.add(st.id);
            tokenizeTopicPortal(`${st.titleEn || ''} ${st.titleHi || ''}`).forEach(w => kws.add(w));
          });
        }
      });
      if (matchedTopicIds.size > 0 || matchedSubTopicIds.size > 0 || kws.size > 0 || phrases.length > 0) {
        buckets.set(chId, { topicIds: matchedTopicIds, subTopicIds: matchedSubTopicIds, keywords: Array.from(kws), phrases: phrases });
      }
    });
    return buckets;
  }

  function scoreTextAgainstTopicBucketsPortal(text, chapterId, buckets, itemTopicId, itemSubTopicId) {
    if (!buckets || buckets.size === 0) return 1;
    const targets = [];
    if (chapterId !== undefined && chapterId !== null && buckets.has(Number(chapterId))) {
      targets.push(buckets.get(Number(chapterId)));
    } else if (chapterId === undefined || chapterId === null) {
      buckets.forEach(b => targets.push(b));
    } else {
      return 1;
    }
    const cleanSubId = String(itemSubTopicId || '').trim();
    const cleanTopId = String(itemTopicId || '').trim();
    if (cleanSubId || cleanTopId) {
      for (let i = 0; i < targets.length; i++) {
        const b = targets[i];
        if (cleanSubId && b.subTopicIds && b.subTopicIds.has(cleanSubId)) return 200;
        if (cleanTopId && b.topicIds && b.topicIds.has(cleanTopId)) return 150;
      }
      if (chapterId !== undefined && chapterId !== null) return 0;
    }
    const hay = String(text || '').toLowerCase();
    if (!hay) return 0;
    let best = 0;
    targets.forEach(b => {
      let sc = 0;
      b.phrases.forEach(ph => { if (ph.length >= 4 && hay.includes(ph)) sc += 6; });
      b.keywords.forEach(kw => { if (hay.includes(kw)) sc += kw.length >= 6 ? 2 : 1; });
      if (sc > best) best = sc;
    });
    return best;
  }

  function filterItemsByTopicScopePortal(items, getText, getChId, subjectId, topicSet, subTopicSet, minFallback) {
    const buckets = buildSelectedTopicBucketsPortal(subjectId, topicSet, subTopicSet);
    if (buckets.size === 0) return items;
    const scored = items.map((item, idx) => ({
      item,
      idx,
      score: scoreTextAgainstTopicBucketsPortal(getText(item), getChId(item), buckets, item && item.topicId, item && item.subTopicId)
    }));
    const matched = scored.filter(s => s.score > 0).sort((a, b) => b.score - a.score || a.idx - b.idx);
    if (matched.length > 0 && matched.length >= (minFallback || 0)) return matched.map(m => m.item);
    if (matched.length > 0 && minFallback > 0) {
      const rest = scored.filter(s => s.score === 0).slice(0, Math.max(0, minFallback - matched.length));
      return matched.concat(rest).map(m => m.item);
    }
    return minFallback > 0 ? items.slice(0, minFallback) : items;
  }

  function prioritizeItemsByTopicScopePortal(items, getText, getChId, subjectId, topicSet, subTopicSet) {
    const buckets = buildSelectedTopicBucketsPortal(subjectId, topicSet, subTopicSet);
    if (buckets.size === 0) return { matched: items, others: [] };
    const matched = [];
    const others = [];
    items.forEach(item => {
      const sc = scoreTextAgainstTopicBucketsPortal(getText(item), getChId(item), buckets, item && item.topicId, item && item.subTopicId);
      if (sc > 0) matched.push({ item, sc });
      else others.push(item);
    });
    matched.sort((a, b) => b.sc - a.sc);
    return { matched: matched.map(m => m.item), others };
  }

  function expandHierarchyDraftPortal(subjectId, chIds, tIds, stIds) {
    const chSet = new Set(Array.from(chIds || []).map(Number).filter(n => n > 0));
    const tSet = new Set(Array.from(tIds || []));
    const sSet = new Set(Array.from(stIds || []));
    const sub = subjectSummaryById(subjectId);
    const allCids = ((sub && sub.chapterSummaries) || []).map(c => c.id);
    chSet.forEach(cid => { if (!allCids.includes(cid)) allCids.push(cid); });
    allCids.forEach(cid => {
      const chTopics = getChapterNcertTopicsPortal(subjectId, cid, null);
      const hasExplicitChild = chTopics.some(tp => tSet.has(tp.id) || (tp.subTopics || []).some(st => sSet.has(st.id)));
      if (hasExplicitChild) {
        chSet.add(cid);
        chTopics.forEach(tp => {
          const subs = tp.subTopics || [];
          if (subs.length > 0) {
            const picked = subs.filter(st => sSet.has(st.id)).length;
            if (tSet.has(tp.id) && picked === 0) subs.forEach(st => sSet.add(st.id));
            else if (picked === subs.length) tSet.add(tp.id);
            else if (picked > 0) tSet.delete(tp.id);
          }
        });
      } else if (chSet.has(cid)) {
        chTopics.forEach(tp => {
          tSet.add(tp.id);
          (tp.subTopics || []).forEach(st => sSet.add(st.id));
        });
      }
    });
    return { chSet, tSet, sSet };
  }

  function computeTreeSelectionStatesPortal(subjectId, units, chIds, tIds, stIds) {
    const chSet = new Set(Array.from(chIds || []).map(Number));
    const tSet = new Set(Array.from(tIds || []));
    const sSet = new Set(Array.from(stIds || []));
    const unitStates = new Map();
    const chapterStates = new Map();
    const topicStates = new Map();
    const allCids = new Set();
    (units || []).forEach(u => (u.chapterIds || []).forEach(cid => allCids.add(cid)));
    chSet.forEach(cid => allCids.add(cid));

    allCids.forEach(cid => {
      const chTopics = getChapterNcertTopicsPortal(subjectId, cid, null);
      if (chTopics.length === 0) {
        const on = chSet.has(cid);
        chapterStates.set(cid, { checked: on, indeterminate: false, selectedCount: on ? 1 : 0, totalCount: 1 });
        return;
      }
      const hasExplicit = chTopics.some(tp => tSet.has(tp.id) || (tp.subTopics || []).some(st => sSet.has(st.id)));
      const fullFallback = chSet.has(cid) && !hasExplicit;
      let selLeaves = 0, totalLeaves = 0;
      chTopics.forEach(tp => {
        const subs = tp.subTopics || [];
        if (subs.length > 0) {
          const picked = fullFallback ? subs.length : subs.filter(st => sSet.has(st.id) || (tSet.has(tp.id) && !subs.some(x => sSet.has(x.id)))).length;
          topicStates.set(tp.id, { checked: picked === subs.length, indeterminate: picked > 0 && picked < subs.length, selectedCount: picked, totalCount: subs.length });
          selLeaves += picked;
          totalLeaves += subs.length;
        } else {
          const on = fullFallback || tSet.has(tp.id);
          topicStates.set(tp.id, { checked: on, indeterminate: false, selectedCount: on ? 1 : 0, totalCount: 1 });
          selLeaves += on ? 1 : 0;
          totalLeaves += 1;
        }
      });
      chapterStates.set(cid, {
        checked: totalLeaves > 0 && selLeaves === totalLeaves,
        indeterminate: selLeaves > 0 && selLeaves < totalLeaves,
        selectedCount: selLeaves,
        totalCount: totalLeaves
      });
    });

    (units || []).forEach(u => {
      const cids = u.chapterIds || [];
      let fullCnt = 0, anyActive = false;
      cids.forEach(cid => {
        const cs = chapterStates.get(cid);
        if (cs && cs.checked) { fullCnt++; anyActive = true; }
        else if (cs && cs.indeterminate) { anyActive = true; }
      });
      const checked = cids.length > 0 && fullCnt === cids.length;
      unitStates.set(u.id, { checked, indeterminate: anyActive && !checked, selectedCount: fullCnt, totalCount: cids.length });
    });
    return { units: unitStates, chapters: chapterStates, topics: topicStates };
  }

  function toggleHierarchyNodePortal(subjectId, units, chSetIn, tSetIn, sSetIn, action) {
    const exp = expandHierarchyDraftPortal(subjectId, chSetIn, tSetIn, sSetIn);
    const { chSet, tSet, sSet } = exp;
    const setChapterAll = (cid, on) => {
      const chTopics = getChapterNcertTopicsPortal(subjectId, cid, null);
      if (on) {
        chSet.add(cid);
        chTopics.forEach(tp => { tSet.add(tp.id); (tp.subTopics || []).forEach(st => sSet.add(st.id)); });
      } else {
        chSet.delete(cid);
        chTopics.forEach(tp => { tSet.delete(tp.id); (tp.subTopics || []).forEach(st => sSet.delete(st.id)); });
      }
    };
    const syncChapterParent = (cid) => {
      const chTopics = getChapterNcertTopicsPortal(subjectId, cid, null);
      const anySel = chTopics.some(tp => tSet.has(tp.id) || (tp.subTopics || []).some(st => sSet.has(st.id)));
      if (anySel) chSet.add(cid);
      else chSet.delete(cid);
    };
    if (action.kind === 'unit') {
      const u = (units || []).find(x => x.id === action.unitId);
      if (u) (u.chapterIds || []).forEach(cid => setChapterAll(cid, action.checked));
    } else if (action.kind === 'chapter') {
      setChapterAll(action.chapterId, action.checked);
    } else if (action.kind === 'topic') {
      const chTopics = ensureChapterTopicsLoadedPortal(subjectId, action.chapterId);
      const tp = chTopics.find(x => x.id === action.topicId);
      if (action.checked) {
        tSet.add(action.topicId);
        if (tp && Array.isArray(tp.subTopics)) tp.subTopics.forEach(st => sSet.add(st.id));
      } else {
        tSet.delete(action.topicId);
        if (tp && Array.isArray(tp.subTopics)) tp.subTopics.forEach(st => sSet.delete(st.id));
      }
      syncChapterParent(action.chapterId);
    } else if (action.kind === 'subtopic') {
      const chTopics = ensureChapterTopicsLoadedPortal(subjectId, action.chapterId);
      const tp = chTopics.find(x => x.id === action.topicId);
      const subs = (tp && Array.isArray(tp.subTopics)) ? tp.subTopics : [];
      if (action.checked) {
        sSet.add(action.subTopicId);
        if (subs.length > 0 && subs.every(st => sSet.has(st.id))) tSet.add(action.topicId);
      } else {
        sSet.delete(action.subTopicId);
        tSet.delete(action.topicId);
      }
      syncChapterParent(action.chapterId);
    }
    return { chSet, tSet, sSet };
  }

  function compactHierarchyForApplyPortal(subjectId, chSetIn, tSetIn, sSetIn) {
    const exp = expandHierarchyDraftPortal(subjectId, chSetIn, tSetIn, sSetIn);
    const outT = new Set();
    const outS = new Set();
    exp.chSet.forEach(cid => {
      const chTopics = getChapterNcertTopicsPortal(subjectId, cid, null);
      if (chTopics.length === 0) return;
      let sel = 0, tot = 0;
      chTopics.forEach(tp => {
        const subs = tp.subTopics || [];
        if (subs.length > 0) { tot += subs.length; sel += subs.filter(st => exp.sSet.has(st.id)).length; }
        else { tot += 1; sel += exp.tSet.has(tp.id) ? 1 : 0; }
      });
      if (sel > 0 && sel < tot) {
        chTopics.forEach(tp => {
          const subs = tp.subTopics || [];
          if (subs.length > 0) {
            const picked = subs.filter(st => exp.sSet.has(st.id));
            if (picked.length === subs.length) { outT.add(tp.id); picked.forEach(st => outS.add(st.id)); }
            else picked.forEach(st => outS.add(st.id));
          } else if (exp.tSet.has(tp.id)) {
            outT.add(tp.id);
          }
        });
      }
    });
    return {
      chapters: Array.from(exp.chSet).sort((a, b) => a - b),
      topics: outT,
      subTopics: outS
    };
  }

  function getSelectedTopicBadgesPortal(subjectId, topicSet, subTopicSet, useEn) {
    if ((!topicSet || topicSet.size === 0) && (!subTopicSet || subTopicSet.size === 0)) return [];
    const sub = subjectSummaryById(subjectId);
    const badges = [];
    ((sub && sub.chapterSummaries) || []).forEach(c => {
      const topics = getChapterNcertTopicsPortal(subjectId, c.id, null);
      topics.forEach(tp => {
        const subs = Array.isArray(tp.subTopics) ? tp.subTopics : [];
        const pickedSubs = subs.filter(st => subTopicSet && subTopicSet.has(st.id));
        if (pickedSubs.length > 0 && pickedSubs.length < subs.length) {
          pickedSubs.forEach(st => badges.push({ id: st.id, code: st.code, chapterId: c.id, label: `${st.code} ${useEn ? st.titleEn : (st.titleHi || st.titleEn)}` }));
        } else if ((topicSet && topicSet.has(tp.id)) || (subs.length > 0 && pickedSubs.length === subs.length)) {
          badges.push({ id: tp.id, code: tp.code, chapterId: c.id, label: `${tp.code} ${useEn ? tp.titleEn : (tp.titleHi || tp.titleEn)}` });
        }
      });
    });
    return badges;
  }

  function getFlatNcertSubTopicsPortal(subjectId, chapterId, useEn, chapterObj) {
    const topics = getChapterNcertTopicsPortal(subjectId, chapterId, chapterObj);
    const out = [];
    topics.forEach(tp => {
      const parentTitle = useEn ? tp.titleEn : (tp.titleHi || tp.titleEn);
      const subs = Array.isArray(tp.subTopics) ? tp.subTopics : [];
      if (subs.length > 0) {
        subs.forEach(st => {
          const title = useEn ? st.titleEn : (st.titleHi || st.titleEn);
          out.push({
            topicId: tp.id,
            topicCode: tp.code,
            topicTitle: parentTitle,
            subTopicId: st.id,
            code: st.code,
            label: title,
            keywords: Array.isArray(st.keywords) ? st.keywords : (Array.isArray(tp.keywords) ? tp.keywords : [])
          });
        });
      } else {
        out.push({
          topicId: tp.id,
          topicCode: tp.code,
          topicTitle: parentTitle,
          subTopicId: tp.id,
          code: tp.code,
          label: parentTitle,
          keywords: Array.isArray(tp.keywords) ? tp.keywords : []
        });
      }
    });
    return out;
  }

  function matchExactNcertSubTopicPortal(subjectId, chapterId, text, useEn, chapterObj) {
    const flat = getFlatNcertSubTopicsPortal(subjectId, chapterId, useEn, chapterObj);
    if (!flat.length) return null;
    const hay = String(text || '').toLowerCase();
    if (!hay.trim()) return flat[0];
    let best = flat[0];
    let bestScore = -1;
    flat.forEach(item => {
      let score = 0;
      (item.keywords || []).forEach(kw => {
        const k = String(kw || '').toLowerCase().trim();
        if (k.length >= 2 && hay.indexOf(k) !== -1) score += k.length >= 5 ? 3 : 2;
      });
      const words = `${item.label} ${item.topicTitle}`.toLowerCase().split(/[\s,:/()\-–—]+/).filter(w => w.length >= 3);
      words.forEach(w => { if (hay.indexOf(w) !== -1) score += 1; });
      if (score > bestScore) { bestScore = score; best = item; }
    });
    return best;
  }

  function resolveQuestionSubTopicPortal(subjectId, chapterId, questionText, useEn) {
    const cid = chapterId || 1;
    const subObj = subjectSummaryById(subjectId);
    const chSum = subObj && Array.isArray(subObj.chapterSummaries)
      ? subObj.chapterSummaries.find(c => Number(c.id) === Number(cid))
      : null;
    const unitLabel = (chSum && chSum.unitLabel) ? chSum.unitLabel : '';
    const chapterTitle = (chSum && (useEn ? (chSum.titleEnglish || chSum.titleHindi) : chSum.titleHindi)) || ('Chapter ' + cid);
    const matched = matchExactNcertSubTopicPortal(subjectId, cid, questionText, useEn, null);
    if (matched) {
      return {
        subTopicId: matched.subTopicId,
        subTopicCode: matched.code,
        subTopicLabel: `${matched.code} ${matched.label}`.trim(),
        unitLabel: unitLabel,
        chapterTitle: chapterTitle
      };
    }
    return {
      subTopicId: `${subjectId}_c${cid}_general`,
      subTopicCode: `${cid}.1`,
      subTopicLabel: `${cid}.1 ${chapterTitle}`,
      unitLabel: unitLabel,
      chapterTitle: chapterTitle
    };
  }

  function getChapterTopicList(chapter, useEn, subjectIdOverride) {
    if (!chapter) return [];
    const sid = subjectIdOverride || qrSubjectId;
    const flat = getFlatNcertSubTopicsPortal(sid, chapter.id, useEn, chapter);
    if (flat.length > 0) {
      return flat.map(st => `${st.code} ${st.label}`.trim());
    }
    const ncertList = getChapterNcertTopicsPortal(sid, chapter.id, chapter);
    if (ncertList.length > 0) {
      return ncertList.map(tp => `${tp.code} ${useEn ? tp.titleEn : (tp.titleHi || tp.titleEn)}`);
    }
    const groups = (useEn && Array.isArray(chapter.keyPointGroupsEn) && chapter.keyPointGroupsEn.length)
      ? chapter.keyPointGroupsEn
      : (Array.isArray(chapter.keyPointGroups) ? chapter.keyPointGroups : []);
    const topics = [];
    const seen = new Set();
    groups.forEach(g => {
      const h = String((g && g.heading) || '').trim();
      if (h && !seen.has(h.toLowerCase())) {
        seen.add(h.toLowerCase());
        topics.push(h);
      }
    });
    if (!topics.length) {
      const title = chapterDisplayTitle(chapter, useEn);
      if (title) topics.push(title);
    }
    return topics;
  }

  function inferTopicForText(chapter, text, useEn, subjectIdOverride) {
    const sid = subjectIdOverride || qrSubjectId;
    if (chapter) {
      const matched = matchExactNcertSubTopicPortal(sid, chapter.id, text, useEn, chapter);
      if (matched) return `${matched.code} ${matched.label}`.trim();
    }
    const topics = getChapterTopicList(chapter, useEn, sid);
    if (!topics.length) return chapterDisplayTitle(chapter, useEn) || 'Core Concept';
    return topics[0];
  }

  function recordTopicAttempt(subjectId, chapterId, topicTitle, isCorrect, meta) {
    const cleanTopic = String(topicTitle || '').trim();
    if (!cleanTopic) return;
    if (!quickRev.topicStats || typeof quickRev.topicStats !== 'object') quickRev.topicStats = {};
    const key = `${subjectId}:${chapterId}:${cleanTopic.slice(0, 80)}`;
    const prev = quickRev.topicStats[key] || {
      subjectId: subjectId,
      chapterId: chapterId,
      topic: cleanTopic,
      subTopicId: (meta && meta.subTopicId) || '',
      subTopicCode: (meta && meta.subTopicCode) || '',
      unitLabel: (meta && meta.unitLabel) || '',
      correct: 0,
      total: 0,
      errors: 0,
      lastSource: (meta && meta.lastSource) || 'rev',
      updatedAt: 0
    };
    prev.total = (prev.total || 0) + 1;
    if (isCorrect) {
      prev.correct = (prev.correct || 0) + 1;
    } else {
      prev.errors = (typeof prev.errors === 'number' ? prev.errors : Math.max(0, prev.total - 1 - (prev.correct || 0))) + 1;
    }
    if (meta && meta.subTopicId) prev.subTopicId = meta.subTopicId;
    if (meta && meta.subTopicCode) prev.subTopicCode = meta.subTopicCode;
    if (meta && meta.unitLabel) prev.unitLabel = meta.unitLabel;
    if (meta && meta.lastSource) prev.lastSource = meta.lastSource;
    prev.updatedAt = Date.now();
    quickRev.topicStats[key] = prev;
    persistQuickRev();
  }

  // ==================== SMART ANTI-REPETITION + TARGET LAYER + ONBOARDING STATE ====================
  const PORTAL_SEEN_KEY = 'bseb_seen_history_v1';
  const PORTAL_OB_KEY = 'bseb_onboarding_done';
  let qrBioDefsOnly = false;
  let qrFcSearch = '';
  let qrFcFilter = 'all';
  let qrFcShuffleSeed = 0;
  let targetLayerMode = 'progressive';
  let targetActiveLayer = 1;
  let targetDailyGoal = (function () {
    try {
      const raw = (window.AndroidBridge && window.AndroidBridge.getDailyTargetGoal)
        ? Number(window.AndroidBridge.getDailyTargetGoal())
        : Number(localStorage.getItem('bseb_daily_target_goal_v1') || 20);
      return [10, 20, 35, 50, 70].includes(raw) ? raw : 20;
    } catch (_e) { return 20; }
  })();
  const targetBlend = { l1: 25, l2: 30, l3: 30, l4: 15 };
  let testHubScopeOpen = false;
  let testBuilderPreset = '';
  let testBuilderFormat = 'mcq';
  let testBuilderGrading = 'instant';
  let testBuilderTimer = 'auto';
  const PORTAL_TARGET_PLAN_KEY = 'bseb_daily_target_plan_v1';
  let portalTargetPlan = (function () {
    const def = { focusSubjectId: 'auto', chaptersGoal: 1, cardsGoal: 10, questionsGoal: targetDailyGoal || 25, practiceLayer: 3, pacePreset: 'standard' };
    try {
      const raw = localStorage.getItem(PORTAL_TARGET_PLAN_KEY);
      if (!raw) return def;
      const p = JSON.parse(raw);
      return {
        focusSubjectId: 'auto',
        chaptersGoal: [1, 2, 3].includes(Number(p && p.chaptersGoal)) ? Number(p.chaptersGoal) : 1,
        cardsGoal: [10, 20, 30].includes(Number(p && p.cardsGoal)) ? Number(p.cardsGoal) : 10,
        questionsGoal: [15, 25, 40, 60].includes(Number(p && p.questionsGoal)) ? Number(p.questionsGoal) : (targetDailyGoal || 25),
        practiceLayer: [0, 1, 2, 3, 4].includes(Number(p && p.practiceLayer)) ? Number(p.practiceLayer) : 3,
        pacePreset: (p && (p.pacePreset === 'sprint' || p.pacePreset === 'topper')) ? p.pacePreset : 'standard'
      };
    } catch (_e) { return def; }
  })();
  function savePortalTargetPlan() {
    portalTargetPlan.focusSubjectId = 'auto';
    try {
      localStorage.setItem(PORTAL_TARGET_PLAN_KEY, JSON.stringify(portalTargetPlan));
      localStorage.setItem('bseb_daily_target_goal_v1', String(portalTargetPlan.questionsGoal || 25));
    } catch (_e) {}
    targetDailyGoal = portalTargetPlan.questionsGoal || 25;
    if (window.AndroidBridge && window.AndroidBridge.setDailyTargetGoal) {
      window.AndroidBridge.setDailyTargetGoal(targetDailyGoal);
    }
  }
  const PORTAL_MIDWAY_NOTES_KEY = 'bseb_in_progress_notes_v1';
  const PORTAL_MIDWAY_REV_KEY = 'bseb_in_progress_rev_v1';
  function loadPortalInProgressNotes() {
    try {
      const raw = localStorage.getItem(PORTAL_MIDWAY_NOTES_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr.slice(0, 4) : [];
    } catch (_e) { return []; }
  }
  function clearPortalInProgressNote(subId, chId) {
    const next = loadPortalInProgressNotes().filter(it => !(it && it.subjectId === subId && Number(it.chapterId) === Number(chId)));
    try { localStorage.setItem(PORTAL_MIDWAY_NOTES_KEY, JSON.stringify(next)); } catch (_e) {}
  }
  function loadPortalInProgressRev() {
    try {
      const raw = localStorage.getItem(PORTAL_MIDWAY_REV_KEY);
      const p = raw ? JSON.parse(raw) : null;
      return (p && p.subjectId && p.total > 1) ? p : null;
    } catch (_e) { return null; }
  }
  function clearPortalInProgressRev() {
    try { localStorage.removeItem(PORTAL_MIDWAY_REV_KEY); } catch (_e) {}
  }
  function getPortalAutoShuffledSubject(subs, completedMap) {
    if (!subs || !subs.length) return null;
    const withUnread = subs.filter(s => (s.chapterSummaries || []).some(c => !completedMap[`${s.id}_${c.id}`]));
    const pool = withUnread.length > 0 ? withUnread : subs;
    const d = new Date();
    const key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    let h = 0;
    for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
    const dp = getDailyProgressPortal();
    const idx = (h + ((dp.chaptersDone && dp.chaptersDone.length) || 0) + (dp.testsDone || 0)) % pool.length;
    return pool[idx] || pool[0];
  }
  function getPortalTargetLayerLabel(l) {
    if (l === 1) return t('L1 Easy', 'L1 आसान');
    if (l === 2) return t('L2 Moderate', 'L2 मध्यम');
    if (l === 3) return t('L3 Board VVI', 'L3 बोर्ड VVI');
    if (l === 4) return t('L4 Hard', 'L4 कठिन');
    return t('Mix L1–L4', 'मिश्रण L1–L4');
  }
  let dashAnalyticsTab = 'mastery';
  let dashExpandedMasterySub = '';
  let portalLiveSyllabusModalOpen = false;
  let portalStreakModalOpen = false;
  let portalTargetModalOpen = false;
  let portalTargetWizardOpen = false;
  let portalOnboardingOpen = (function () {
    if (MODE !== 'dashboard') return false;
    try {
      if (window.AndroidBridge && window.AndroidBridge.isOnboardingDone) {
        return !window.AndroidBridge.isOnboardingDone();
      }
      return localStorage.getItem(PORTAL_OB_KEY) !== '1';
    } catch (_e) { return false; }
  })();
  const PORTAL_AVATARS = [
    { id: 'scholar', labelEn: 'Scholar', labelHi: 'विद्वान', bg: '#0F4C5C', fg: '#E0F2FE', svg: '<path d="M24 10L6 18l18 8 18-8-18-8z" fill="#38BDF8"/><path d="M13 22v9c0 3 5 6 11 6s11-3 11-6v-9l-11 5-11-5z" fill="#E0F2FE"/><path d="M40 20v11" stroke="#FACC15" stroke-width="2.5" stroke-linecap="round"/>' },
    { id: 'bio', labelEn: 'Bio Lab', labelHi: 'जीव विज्ञान', bg: '#065F46', fg: '#D1FAE5', svg: '<path d="M16 10c0 10 16 10 16 20M32 10c0 10-16 10-16 20" stroke="#34D399" stroke-width="3" fill="none" stroke-linecap="round"/><line x1="17" y1="15" x2="31" y2="15" stroke="#A7F3D0" stroke-width="2.2"/><line x1="19" y1="20" x2="29" y2="20" stroke="#A7F3D0" stroke-width="2.2"/><line x1="17" y1="25" x2="31" y2="25" stroke="#A7F3D0" stroke-width="2.2"/><circle cx="24" cy="36" r="3" fill="#6EE7B7"/>' },
    { id: 'physics', labelEn: 'Atom', labelHi: 'भौतिकी', bg: '#1E3A8A', fg: '#DBEAFE', svg: '<ellipse cx="24" cy="24" rx="15" ry="6.5" fill="none" stroke="#60A5FA" stroke-width="2.2" transform="rotate(30 24 24)"/><ellipse cx="24" cy="24" rx="15" ry="6.5" fill="none" stroke="#38BDF8" stroke-width="2.2" transform="rotate(-30 24 24)"/><ellipse cx="24" cy="24" rx="15" ry="6.5" fill="none" stroke="#93C5FD" stroke-width="2.2" transform="rotate(90 24 24)"/><circle cx="24" cy="24" r="3.6" fill="#FACC15"/>' },
    { id: 'chem', labelEn: 'Flask', labelHi: 'रसायन', bg: '#7C2D12', fg: '#FFEDD5', svg: '<path d="M19 10h10M21 10v8l-9 15a3 3 0 0 0 2.6 4.5h18.8A3 3 0 0 0 36 33l-9-15v-8" fill="none" stroke="#FDBA74" stroke-width="2.6" stroke-linejoin="round"/><path d="M15.5 29h17l3.2 5.2a1.8 1.8 0 0 1-1.5 2.8H13.8a1.8 1.8 0 0 1-1.5-2.8L15.5 29z" fill="#FB923C"/><circle cx="22" cy="25" r="1.6" fill="#FEF08A"/><circle cx="27" cy="22" r="1.3" fill="#FEF08A"/>' },
    { id: 'math', labelEn: 'Maths', labelHi: 'गणित', bg: '#4C1D95', fg: '#EDE9FE', svg: '<text x="24" y="31" text-anchor="middle" fill="#C4B5FD" font-size="22" font-weight="900" font-family="serif">&pi;</text><circle cx="13" cy="14" r="2.2" fill="#F472B6"/><circle cx="35" cy="34" r="2.2" fill="#38BDF8"/>' },
    { id: 'rocket', labelEn: 'Topper', labelHi: 'टॉपर', bg: '#9A3412', fg: '#FEF3C7', svg: '<path d="M24 9c6 5 8 12 8 19l-8 4-8-4c0-7 2-14 8-19z" fill="#FEF3C7"/><circle cx="24" cy="20" r="3.2" fill="#0F4C5C"/><path d="M16 25l-5 5 5 1M32 25l5 5-5 1" fill="#FB923C"/><path d="M21 33l3 6 3-6" fill="#FACC15"/>' },
    { id: 'book', labelEn: 'NCERT', labelHi: 'NCERT', bg: '#0E7490', fg: '#CFFAFE', svg: '<path d="M10 14c5-2 10-1 14 2 4-3 9-4 14-2v20c-5-2-10-1-14 2-4-3-9-4-14-2V14z" fill="#ECFEFF"/><line x1="24" y1="16" x2="24" y2="36" stroke="#0E7490" stroke-width="2.2"/>' },
    { id: 'owl', labelEn: 'Night Owl', labelHi: 'रात्रि अध्ययन', bg: '#1F2937', fg: '#FDE68A', svg: '<circle cx="24" cy="25" r="13" fill="#374151"/><circle cx="18.5" cy="23" r="4.5" fill="#FEF3C7"/><circle cx="29.5" cy="23" r="4.5" fill="#FEF3C7"/><circle cx="18.5" cy="23" r="2" fill="#111827"/><circle cx="29.5" cy="23" r="2" fill="#111827"/><path d="M22 28l2 3 2-3z" fill="#F59E0B"/>' }
  ];
  function renderPortalAvatarSvg(avatarId) {
    const av = PORTAL_AVATARS.find(a => a.id === avatarId) || PORTAL_AVATARS[0];
    return `<svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="14" fill="${av.bg}"/>${av.svg}</svg>`;
  }
  function getPortalSubjectAccent(subjectId) {
    const map = { biology: '#059669', physics: '#0284C7', chemistry: '#7C3AED', mathematics: '#D97706', english: '#E11D48', hindi: '#EA580C', urdu: '#0D9488' };
    return map[subjectId] || '#0F4C5C';
  }
  function renderPortalSubjectBadge(subjectId, useEn) {
    const id = String(subjectId || '').toLowerCase();
    const map = {
      physics: { en: 'PHY', hi: 'भौतिकी' },
      chemistry: { en: 'CHEM', hi: 'रसायन' },
      biology: { en: 'BIO', hi: 'जीव' },
      mathematics: { en: 'MATH', hi: 'गणित' },
      english: { en: 'ENG', hi: 'ENG' },
      hindi: { en: 'HIN', hi: 'हिंदी' },
      urdu: { en: 'URD', hi: 'اردو' }
    };
    const info = map[id] || { en: id.slice(0, 4).toUpperCase() || 'SUB', hi: id.slice(0, 4).toUpperCase() || 'विषय' };
    const lbl = id === 'urdu' ? info.hi : (useEn ? info.en : info.hi);
    const cls = map[id] ? `sub-ind-${id}` : '';
    return `<span class="sub-ind-badge ${cls}"><span class="sub-ind-swatch" aria-hidden="true"></span>${esc(lbl)}</span>`;
  }
  function getPortalGreeting(isEn) {
    const hr = new Date().getHours();
    if (hr < 12) return isEn ? 'Good morning' : 'सुप्रभात';
    if (hr < 17) return isEn ? 'Good afternoon' : 'नमस्कार';
    return isEn ? 'Good evening' : 'शुभ संध्या';
  }
  let portalStudentAvatar = (function () {
    try {
      if (window.AndroidBridge && window.AndroidBridge.getStudentAvatar) {
        return window.AndroidBridge.getStudentAvatar() || 'scholar';
      }
      return localStorage.getItem('bseb_student_avatar_v1') || 'scholar';
    } catch (_e) { return 'scholar'; }
  })();
  let portalOnboardingStep = 1;
  let portalOnboardingStepDir = 'next';
  const portalAiModelStatus = {
    state: 'RULE_BASED_ACTIVE',
    statusLabel: 'Not Downloaded',
    progress: 0,
    downloadedMb: 0,
    totalMb: 180,
    modelTier: (function () {
      try {
        if (window.AndroidBridge && window.AndroidBridge.getAiModelTier) {
          return window.AndroidBridge.getAiModelTier() === 'standard' ? 'standard' : 'lite';
        }
      } catch (_e) {}
      return 'lite';
    })()
  };
  function refreshPortalAiModelStatusFromBridge(raw) {
    try {
      const src = raw || (window.AndroidBridge && window.AndroidBridge.getOfflineAiModelStatus ? window.AndroidBridge.getOfflineAiModelStatus() : '');
      if (!src) return;
      const d = typeof src === 'string' ? JSON.parse(src) : src;
      if (!d || typeof d !== 'object') return;
      if (d.state) portalAiModelStatus.state = String(d.state);
      if (d.statusLabel) portalAiModelStatus.statusLabel = String(d.statusLabel);
      if (Number.isFinite(Number(d.progress))) portalAiModelStatus.progress = Math.max(0, Math.min(100, Math.round(Number(d.progress))));
      if (Number.isFinite(Number(d.downloadedMb))) portalAiModelStatus.downloadedMb = Math.max(0, Math.round(Number(d.downloadedMb)));
      if (Number.isFinite(Number(d.totalMb || d.approxMb)) && Number(d.totalMb || d.approxMb) > 0) {
        portalAiModelStatus.totalMb = Math.round(Number(d.totalMb || d.approxMb));
      }
      if (d.modelTier === 'lite' || d.modelTier === 'standard') {
        portalAiModelStatus.modelTier = d.modelTier;
        portalOnboardingDraft.aiModelTier = d.modelTier;
      }
    } catch (_e) {}
  }
  const BIHAR_DISTRICTS_PORTAL = [
    'Patna', 'Gaya', 'Muzaffarpur', 'Bhagalpur', 'Darbhanga', 'Purnia', 'Begusarai',
    'Saran (Chhapra)', 'Nalanda', 'Rohtas', 'Vaishali', 'Samastipur', 'Katihar',
    'East Champaran', 'West Champaran', 'Siwan', 'Gopalganj', 'Madhubani', 'Saharsa',
    'Munger', 'Bhojpur (Ara)', 'Buxar', 'Aurangabad', 'Nawada', 'Jamui', 'Jehanabad',
    'Kaimur (Bhabua)', 'Kishanganj', 'Araria', 'Supaul', 'Madhepura', 'Sitamarhi',
    'Sheohar', 'Lakhisarai', 'Sheikhpura', 'Banka', 'Khagaria', 'Arwal'
  ];
  let portalCommunityState = { activeLiveEvent: null, modularTests: [], broadcastNotice: null, firebaseConfigured: true };
  let portalLeaderboardOpen = false;
  let portalXpModalOpen = false;
  let portalLeaderboardScope = 'all';
  let portalLeaderboardDistrict = 'all';
  let portalLeaderboardEventId = '';
  let portalLeaderboardLoading = false;
  let portalLeaderboardData = { source: 'offline_cache', pendingQueueCount: 0, entries: [], myRank: -1, myEntry: null, myName: 'Student', myDistrict: 'Patna' };
  let portalGoogleAuth = { configured: false, signedIn: false, isAdmin: false, role: 'student', uid: '', email: '', displayName: '', photoUrl: '' };
  let portalAuthModalOpen = false;
  let portalAuthMode = 'signin';
  let portalAuthBusy = false;
  let portalAuthError = '';
  let portalAuthEmailVal = '';
  let portalPhoneStage = 'enter';
  let portalPhoneNumberVal = '';
  let portalAuthNotice = '';
  function refreshPortalGoogleAuthSync() {
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.getGoogleAuthStateJson === 'function') {
        const parsed = JSON.parse(window.AndroidBridge.getGoogleAuthStateJson() || '{}');
        if (parsed && typeof parsed.signedIn === 'boolean') portalGoogleAuth = parsed;
      }
    } catch (e) {}
  }
  // Full-screen isolated auth gate (mirrors src/main.ts renderAuthGateHtml):
  // when the native build has Firebase auth configured and nobody is signed
  // in, the dashboard is covered by the auth sheet with no close affordance.
  // Unconfigured builds (configured !== true) never gate, so offline/browser
  // use stays open exactly as before.
  function isPortalAuthGateRequired() {
    if (MODE !== 'dashboard') return false;
    refreshPortalGoogleAuthSync();
    const a = portalGoogleAuth || {};
    return a.configured === true && !a.signedIn;
  }
  let portalUninstallModalOpen = false;
  let portalUninstallStatus = '';
  let portalPendingSetupExpanded = false;
  let portalRoleViewAs = '';

  function getPortalDeviceOemInfo() {
    try {
      const bridge = window.AndroidBridge || window.NativeBridge;
      if (bridge && typeof bridge.getDeviceOemInfo === 'function') {
        return JSON.parse(bridge.getDeviceOemInfo() || '{}');
      }
    } catch (_e) {}
    return {};
  }

  function getPortalUpdateRouterConfig() {
    try {
      const bridge = window.AndroidBridge || window.NativeBridge;
      if (bridge && typeof bridge.getUpdateRouterConfigJson === 'function') {
        const parsed = JSON.parse(bridge.getUpdateRouterConfigJson() || '{}');
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch (_e) {}
    return { globalOemRouterEnabled: false, stores: {} };
  }

  function resolveVisiblePortalOemStore() {
    const cfg = getPortalUpdateRouterConfig();
    if (!cfg || !cfg.globalOemRouterEnabled) return null;
    const oem = getPortalDeviceOemInfo();
    const key = String(oem.oemKey || 'indus');
    const stores = cfg.stores || {};
    const store = stores[key] || stores.indus;
    if (!store || !store.published) return null;
    const labels = {
      vivo: 'Vivo V-Appstore',
      xiaomi: 'Xiaomi GetApps',
      samsung: 'Samsung Galaxy Store',
      oppo_realme_oneplus: 'Oppo / Realme App Market',
      indus: 'Indus Appstore'
    };
    return {
      key: key,
      label: labels[key] || oem.storeName || 'App Store',
      url: String(store.url || oem.deepLink || 'market://details?id=com.abhyasos.app'),
      packageName: String(store.packageName || oem.storePackage || '')
    };
  }

  function renderPortalOemStoreBannerHtml() {
    const visible = resolveVisiblePortalOemStore();
    if (!visible) return '';
    return `<section class="countdown-card" style="margin-bottom:10px;">
      <div class="countdown-head">
        <div style="min-width:0;">
          <div class="countdown-kicker">🏪 ${esc(visible.label)}</div>
          <div class="countdown-sub">${t('App Store update channel is live for your device.', 'आपके डिवाइस के लिए ऐप स्टोर अपडेट उपलब्ध है।')}</div>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="btnPortalOemStoreUpdate" data-oem-pkg="${esc(visible.packageName)}" data-oem-url="${esc(visible.url)}">📲 ${t('Update', 'अपडेट')}</button>
      </div>
    </section>`;
  }

  function getPortalPhoneFocusState() {
    try {
      const bridge = window.AndroidBridge || window.NativeBridge;
      if (bridge && typeof bridge.getPhoneFocusState === 'function') {
        return JSON.parse(bridge.getPhoneFocusState() || '{}');
      }
    } catch (_e) {}
    return { focusOff: true };
  }

  function isPortalUninstallActive() {
    try {
      const bridge = window.AndroidBridge || window.NativeBridge;
      if (bridge && typeof bridge.isUninstallProtectionActive === 'function') {
        return !!bridge.isUninstallProtectionActive();
      }
    } catch (_e) {}
    return false;
  }

  function sha256HexPortal(str) {
    if (window.crypto && window.crypto.subtle && typeof TextEncoder !== 'undefined') {
      return window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(str)).then(function (buf) {
        return Array.from(new Uint8Array(buf)).map(function (b) {
          return b.toString(16).padStart(2, '0');
        }).join('');
      }).catch(function () { return sha256FallbackPortal(str); });
    }
    return Promise.resolve(sha256FallbackPortal(str));
  }

  function sha256FallbackPortal(ascii) {
    function rightRotate(v, amount) { return (v >>> amount) | (v << (32 - amount)); }
    const mathPow = Math.pow;
    const maxWord = mathPow(2, 32);
    let result = '';
    const words = [];
    const asciiBitLength = ascii.length * 8;
    const hash = [];
    const k = [];
    let primeCounter = 0;
    const isComposite = {};
    for (let candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
        hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
      }
    }
    ascii += '\x80';
    while ((ascii.length % 64) - 56) ascii += '\x00';
    for (let i = 0; i < ascii.length; i++) {
      const j = ascii.charCodeAt(i);
      words[i >> 2] |= j << (((3 - i) % 4) * 8);
    }
    words[words.length] = (asciiBitLength / maxWord) | 0;
    words[words.length] = asciiBitLength;
    for (let j = 0; j < words.length;) {
      const w = words.slice(j, (j += 16));
      const oldHash = hash.slice(0);
      for (let i = 0; i < 64; i++) {
        const w15 = w[i - 15], w2 = w[i - 2];
        const a = hash[0], e = hash[4];
        const temp1 = hash[7] + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) + ((e & hash[5]) ^ ((~e) & hash[6])) + k[i] + (w[i] = i < 16 ? w[i] : (w[i - 16] + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) | 0);
        const temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash.unshift((temp1 + temp2) | 0);
        hash[4] = (hash[4] + temp1) | 0;
        hash.pop();
      }
      for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }
    for (let i = 0; i < 8; i++) {
      for (let j = 3; j + 1; j--) {
        const b = (hash[i] >> (j * 8)) & 255;
        result += (b < 16 ? '0' : '') + b.toString(16);
      }
    }
    return result;
  }

  function renderPortalPendingSetupCardHtml() {
    refreshPortalGoogleAuthSync();
    const a = portalGoogleAuth || {};
    let dist = '';
    try {
      if (window.AndroidBridge && window.AndroidBridge.getStudentIdentityJson) {
        dist = String(JSON.parse(window.AndroidBridge.getStudentIdentityJson() || '{}').district || '').trim();
      }
    } catch (_e) {}
    if (!dist) dist = String((portalOnboardingDraft && portalOnboardingDraft.studentDistrict) || '').trim();
    const focusSt = getPortalPhoneFocusState();
    const guardOn = isPortalUninstallActive();
    const items = [
      {
        icon: '📍',
        label: t('Add District for Rank List', 'रैंक सूची के लिए ज़िला जोड़ें'),
        done: !!dist,
        action: 'open-settings',
        actionLabel: t('Settings', 'सेटिंग्स')
      },
      {
        icon: '🔐',
        label: t('Link Cloud Account / Phone', 'क्लाउड अकाउंट / फ़ोन लिंक करें'),
        done: !!(a.signedIn && (a.email || a.hasPhone)),
        action: 'open-auth',
        actionLabel: t('Account', 'खाता')
      },
      {
        icon: '🎯',
        label: t('Link Phone Focus Mode', 'Phone Focus Mode लिंक करें'),
        done: !!(focusSt && focusSt.focusOff === false),
        action: 'open-focus',
        actionLabel: t('Focus Panel', 'Focus Panel')
      },
      {
        icon: '🔒',
        label: t('Enable Uninstall Guard', 'Uninstall Guard चालू करें'),
        done: guardOn,
        action: 'open-guard',
        actionLabel: t('Set Up Guard', 'Guard सेट करें')
      }
    ];
    const remaining = items.filter(function (it) { return !it.done; }).length;
    if (remaining === 0 && !guardOn) return '';
    return `<section class="countdown-card" style="margin-bottom:10px;">
      <div class="countdown-head" style="cursor:pointer;" id="btnPortalTogglePendingSetup">
        <div style="min-width:0;">
          <div class="countdown-kicker">⏳ ${t('Setup & Protection Checklist', 'सेटअप और सुरक्षा चेकलिस्ट')}</div>
          <div class="countdown-sub">${remaining > 0 ? `${remaining} ${t('step(s) left', 'चरण शेष')}` : t('All setup steps done · Uninstall Guard active', 'सभी सेटअप पूर्ण · Uninstall Guard चालू')}</div>
        </div>
        <button type="button" class="btn btn-sm" id="btnPortalPendingExpandBtn">${portalPendingSetupExpanded ? '▴' : (remaining > 0 ? `${remaining} ▾` : '🛡️ ▾')}</button>
      </div>
      ${portalPendingSetupExpanded ? `<div style="margin-top:8px;display:flex;flex-direction:column;gap:6px;">
        ${items.map(function (it) {
          return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 9px;border-radius:10px;border:1px solid var(--border);background:var(--bg);">
            <span style="font-size:12px;font-weight:700;color:var(--ink);">${it.done ? '✅' : it.icon} ${esc(it.label)}</span>
            ${it.done && it.action !== 'open-guard'
              ? `<span style="font-size:11px;font-weight:800;color:var(--ok);">Done</span>`
              : `<button type="button" class="btn btn-sm" data-portal-pending-action="${esc(it.action)}">${esc(it.done ? t('Manage', 'प्रबंधित करें') : it.actionLabel)}</button>`}
          </div>`;
        }).join('')}
      </div>` : ''}
    </section>`;
  }

  function renderPortalUninstallModalHtml() {
    if (!portalUninstallModalOpen) return '';
    const active = isPortalUninstallActive();
    const inputSm = 'width:100%;padding:9px 11px;border-radius:10px;border:1.5px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:13px;';
    return `<div class="onboarding-backdrop" id="portalUninstallBackdrop" style="z-index:1760;">
      <div class="onboarding-modal" style="max-width:420px;width:100%;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;">
          <div style="font-weight:900;font-size:15px;color:var(--ink);">🔒 ${t('Uninstall Protection (Device Admin)', 'Uninstall सुरक्षा (Device Admin)')}</div>
          <button type="button" class="btn btn-sm" id="btnClosePortalUninstall">✕</button>
        </div>
        <div style="padding:8px 10px;border-radius:10px;border:1px solid var(--border);background:var(--bg);font-size:12px;font-weight:800;margin-bottom:10px;color:${active ? 'var(--ok)' : 'var(--warn)'};">
          ${active ? '🛡️ ' + t('Status: Protected (Admin Approval required to uninstall)', 'स्थिति: सुरक्षित (Uninstall के लिए Admin Approval जरूरी)') : '⚠️ ' + t('Status: Unprotected', 'स्थिति: असुरक्षित')}
        </div>
        <p style="font-size:12px;color:var(--muted);margin:0 0 10px;">${t('Device Admin ON hone par normal uninstall block hoga. Hatane ke liye Parent/Admin PIN ya Owner ka 6-digit approval code lagega.', 'Device Admin चालू होने पर सामान्य uninstall रुकेगा। हटाने के लिए PIN या Owner approval code लगेगा।')}</p>
        ${!active ? `
          <label style="display:block;font-size:11.5px;font-weight:800;color:var(--muted);margin-bottom:4px;">${t('Set Admin/Parent PIN (4+ digits)', 'Admin/Parent PIN सेट करें (4+ अंक)')}</label>
          <input type="password" inputmode="numeric" id="inpPortalUninstallPin" placeholder="1234" style="${inputSm}margin-bottom:8px;" />
          <button type="button" class="btn btn-primary btn-sm" id="btnPortalEnableUninstallGuard" style="width:100%;">🛡️ ${t('Enable Uninstall Protection', 'Uninstall सुरक्षा चालू करें')}</button>
        ` : `
          <label style="display:block;font-size:11.5px;font-weight:800;color:var(--muted);margin-bottom:4px;">${t('Enter Admin PIN or 6-digit Owner Code', 'Admin PIN या 6-अंक का Owner कोड डालें')}</label>
          <input type="text" id="inpPortalUninstallCode" placeholder="${t('PIN or Approval Code', 'PIN या Approval कोड')}" style="${inputSm}margin-bottom:8px;" />
          <button type="button" class="btn btn-primary btn-sm" id="btnPortalUnlockUninstallGuard" style="width:100%;">🔑 ${t('Verify & Remove Protection', 'सत्यापित करें और सुरक्षा हटाएँ')}</button>
        `}
        ${portalUninstallStatus ? `<div style="margin-top:8px;font-size:12px;font-weight:700;color:var(--brand);">${esc(portalUninstallStatus)}</div>` : ''}
      </div>
    </div>`;
  }

  function renderPortalRoleFrontPageHtml() {
    refreshPortalGoogleAuthSync();
    const a = portalGoogleAuth || {};
    if (!a.signedIn) return '';
    const baseRole = a.isAdmin ? 'admin' : String(a.role || 'student');
    if (baseRole === 'student' || baseRole === 'topper') return '';
    const activeRole = portalRoleViewAs || baseRole;
    if (activeRole === 'student') {
      return `<section class="countdown-card" style="margin-bottom:10px;">
        <div class="countdown-head">
          <div style="min-width:0;">
            <div class="countdown-kicker">👁️ ${t('Viewing as Student', 'छात्र व्यू में देख रहे हैं')}</div>
            <div class="countdown-sub">${esc(a.displayName || a.email || '')} · ${esc(baseRole)}</div>
          </div>
          <button type="button" class="btn btn-sm" data-portal-view-as="">↩ ${t('Back to Role', 'Role पर लौटें')}</button>
        </div>
      </section>`;
    }
    const titles = {
      admin: '🛡️ Admin Command Dashboard',
      owner: '👑 Owner Dashboard',
      tutor: '👨‍🏫 Tutor Dashboard',
      mentor: '🧭 Mentor Dashboard',
      tester: '🧪 QA Tester Dashboard'
    };
    const title = titles[activeRole] || (activeRole.indexOf('custom:') === 0 ? '🧩 Custom Role Dashboard' : '📊 Role Dashboard');
    const name = a.displayName || a.email || t('Student', 'छात्र');
    let extraControls = '';
    if (activeRole === 'tutor') {
      extraControls = `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
        <button type="button" class="btn btn-sm" data-portal-tutor-quiz="physics">⚡ Physics Quiz</button>
        <button type="button" class="btn btn-sm" data-portal-tutor-quiz="chemistry">🧪 Chemistry Quiz</button>
        <button type="button" class="btn btn-sm" data-portal-tutor-quiz="biology">🧬 Biology Quiz</button>
        <button type="button" class="btn btn-sm" data-portal-tutor-quiz="mathematics">📐 Maths Quiz</button>
      </div>`;
    } else if (activeRole === 'tester') {
      extraControls = `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
        <button type="button" class="btn btn-sm" id="btnPortalSimulateCrash">🧪 ${t('Simulate Test Crash', 'Test Crash Simulate करें')}</button>
        <button type="button" class="btn btn-sm" data-portal-view-as="student">🎓 ${t('View as Student', 'Student व्यू')}</button>
      </div>`;
    } else if (a.isAdmin || activeRole === 'admin' || activeRole === 'owner') {
      extraControls = `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
        <button type="button" class="btn btn-sm" data-portal-role-admin-tab="users">👥 ${t('Users & Roles', 'यूज़र्स')}</button>
        <button type="button" class="btn btn-sm" data-portal-role-admin-tab="questions">📚 ${t('Questions', 'प्रश्न')}</button>
        <button type="button" class="btn btn-sm" data-portal-role-admin-tab="tests">🔴 ${t('Live Tests', 'लाइव टेस्ट')}</button>
        <button type="button" class="btn btn-sm" data-portal-role-admin-tab="crashes">🔔 ${t('Alerts', 'अलर्ट')}</button>
        <button type="button" class="btn btn-sm" data-portal-view-as="student">🎓 ${t('View as Student', 'Student व्यू')}</button>
      </div>`;
    }
    return `<section class="countdown-card" style="margin-bottom:10px;">
      <div class="countdown-head">
        <div style="min-width:0;">
          <div class="countdown-kicker">${esc(title)}</div>
          <div class="countdown-sub">${esc(name)} · ${esc(activeRole)}</div>
        </div>
        ${a.isAdmin ? `<button type="button" class="btn btn-primary btn-sm" id="btnPortalOpenAdmin">👑 ${t('Admin Panel', 'एडमिन पैनल')}</button>` : ''}
      </div>
      ${extraControls}
    </section>`;
  }
  let portalAdminModalOpen = false;
  let portalAdminTab = 'users';
  let portalAdminLoading = false;
  let portalAdminError = '';
  let portalAdminData = { users: [], crashReports: [], liveTests: [] };
  let portalAdminSearch = '';
  let portalAdminVault = null;
  let portalAdminQSub = 'biology';
  let portalAdminQUnit = 'all';
  let portalAdminQCh = '1';
  let portalAdminQTopic = 'all';
  let portalAdminQSearch = '';
  let portalAdminEditQ = null;

  function getAdminQuestionOverridesMap() {
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.getQuestionOverridesJson === 'function') {
        return JSON.parse(window.AndroidBridge.getQuestionOverridesJson() || '{}') || {};
      }
    } catch (_e) {}
    return {};
  }

  window.onNativeQuestionOverridesUpdated = function () {
    try {
      practiceExtraBank.clear();
      subjectChapterCache.clear();
    } catch (_e) {}
    if (MODE === 'dashboard') renderDashboard();
    else if (MODE === 'tests') renderTestsView();
    else if (MODE === 'revision') renderRevisionView();
  };

  window.onNativeAdminData = function (payloadJson) {
    portalAdminLoading = false;
    try {
      const parsed = JSON.parse(String(payloadJson || '{}'));
      if (parsed && parsed.error) {
        portalAdminError = String(parsed.error);
      } else {
        portalAdminError = '';
        portalAdminData = {
          users: Array.isArray(parsed.users) ? parsed.users : [],
          crashReports: Array.isArray(parsed.crashReports) ? parsed.crashReports : [],
          liveTests: Array.isArray(parsed.liveTests) ? parsed.liveTests : []
        };
      }
    } catch (_e) {
      portalAdminError = 'Admin data parse error';
    }
    if (MODE === 'dashboard') renderDashboard();
  };

  window.onNativeAdminStudentVault = function (payloadJson) {
    try {
      const parsed = JSON.parse(String(payloadJson || '{}'));
      if (parsed && parsed.error) {
        portalAdminError = String(parsed.error);
      } else {
        portalAdminVault = parsed;
      }
    } catch (_e) {}
    if (MODE === 'dashboard') renderDashboard();
  };

  function openPortalAdminPanel() {
    if (!portalGoogleAuth || !portalGoogleAuth.isAdmin) return;
    portalAdminModalOpen = true;
    portalAdminLoading = true;
    portalAdminError = '';
    portalAdminVault = null;
    if (window.AndroidBridge && window.AndroidBridge.adminFetchDashboard) {
      window.AndroidBridge.adminFetchDashboard();
    } else {
      portalAdminLoading = false;
      portalAdminError = 'Admin bridge unavailable';
    }
    if (MODE === 'dashboard') renderDashboard();
  }

  let portalPhoneLinkStage = 'enter';
  let portalCloudSyncTimer = null;

  function collectPortalCloudPayload() {
    const completed = loadCompletedChaptersMap();
    const chapterProgress = {};
    Object.keys(completed || {}).forEach(function (k) {
      chapterProgress[k] = { chapterKey: k, completed: true, updatedAt: Date.now() };
    });
    const hist = (analytics && Array.isArray(analytics.history)) ? analytics.history.slice(0, 50) : [];
    let bookmarks = [];
    try {
      if (window.AndroidBridge && window.AndroidBridge.getBookmarksJson) {
        bookmarks = JSON.parse(window.AndroidBridge.getBookmarksJson() || '[]') || [];
      } else {
        bookmarks = JSON.parse(localStorage.getItem('bseb_notes_studio_bookmarks_v1') || '[]') || [];
      }
    } catch (_e) {}
    return JSON.stringify({
      xp: computePortalStudyXp(),
      streak: Number((analytics && analytics.streak) || 0),
      chapterProgress: chapterProgress,
      testHistory: hist,
      bookmarks: bookmarks.slice(0, 100)
    });
  }

  function triggerCloudVaultSync(immediate) {
    if (!portalGoogleAuth || !portalGoogleAuth.signedIn) return;
    if (!window.AndroidBridge || !window.AndroidBridge.syncCloudVault) return;
    if (portalCloudSyncTimer) clearTimeout(portalCloudSyncTimer);
    portalCloudSyncTimer = setTimeout(function () {
      try {
        window.AndroidBridge.syncCloudVault(collectPortalCloudPayload());
      } catch (_e) {}
    }, immediate ? 150 : 3500);
  }

  window.onNativeCloudVaultSynced = function (mergedJson) {
    try {
      const snap = JSON.parse(String(mergedJson || '{}'));
      if (snap && snap.chapterProgress) {
        const cur = loadCompletedChaptersMap();
        let changed = false;
        Object.keys(snap.chapterProgress).forEach(function (k) {
          if (snap.chapterProgress[k] && snap.chapterProgress[k].completed && !cur[k]) {
            cur[k] = true;
            changed = true;
          }
        });
        if (changed) {
          localStorage.setItem('bseb_completed_chapters_v1', JSON.stringify(cur));
        }
      }
      if (snap && Array.isArray(snap.testHistory) && analytics && Array.isArray(analytics.history)) {
        const seen = new Set(analytics.history.map(function (h) { return h.id || h.timestampIso; }));
        let added = false;
        snap.testHistory.forEach(function (t) {
          const key = t.id || t.timestampIso;
          if (key && !seen.has(key)) {
            analytics.history.push(t);
            seen.add(key);
            added = true;
          }
        });
        if (added) {
          try { localStorage.setItem('bseb_notes_studio_analytics_v1', JSON.stringify(analytics)); } catch (_e) {}
        }
      }
      if (MODE === 'dashboard' && !portalOnboardingOpen && !portalAdminModalOpen && !portalAuthModalOpen) renderDashboard();
    } catch (_e) {}
  };

  window.onNativeGoogleAuthResult = function (payloadJson) {
    const wasSignedIn = !!(portalGoogleAuth && portalGoogleAuth.signedIn);
    try { portalGoogleAuth = JSON.parse(String(payloadJson || '{}')) || portalGoogleAuth; } catch (e) {}
    portalAuthBusy = false;
    if (portalGoogleAuth && portalGoogleAuth.signedIn) {
      if (!wasSignedIn) {
        portalAuthModalOpen = false;
        triggerCloudVaultSync(true);
      }
      if (portalGoogleAuth.phoneLinkStep === 'code_sent') {
        portalPhoneLinkStage = 'code';
        portalAuthNotice = t('OTP bhej diya hai — SMS me code dalen.', 'OTP भेज दिया है — SMS वाला कोड डालें।');
      } else if (portalGoogleAuth.linkedProvider === 'phone') {
        portalPhoneLinkStage = 'enter';
        portalAuthNotice = t('Phone number verify ho gaya!', 'फ़ोन नंबर वेरिफ़ाई हो गया!');
      } else if (portalGoogleAuth.linkedProvider === 'password') {
        portalAuthNotice = t('Email aur password link ho gaya!', 'ईमेल और पासवर्ड लिंक हो गया!');
      } else if (portalGoogleAuth.passwordUpdated) {
        portalAuthNotice = t('Password update ho gaya!', 'पासवर्ड अपडेट हो गया!');
      } else if (!portalGoogleAuth.error) {
        portalAuthNotice = '';
      }
      if (!portalGoogleAuth.error) portalAuthError = '';
      portalPhoneStage = 'enter';
    } else if (portalGoogleAuth && portalGoogleAuth.phoneStep === 'code_sent') {
      portalPhoneStage = 'code';
      portalAuthError = '';
      portalAuthNotice = t('OTP bhej diya hai — SMS me code dalen.', 'OTP भेज दिया है — SMS वाला कोड डालें।');
    } else if (portalGoogleAuth && portalGoogleAuth.emailLinkSent) {
      portalAuthNotice = t('Sign-in link bhej diya hai — apna Gmail kholo, link par tap karke AbhyasOS chuno.', 'Sign-in link भेज दिया है — Gmail खोलो, link पर tap करके AbhyasOS चुनो।');
    } else if (portalGoogleAuth && portalGoogleAuth.error) {
      portalAuthError = String(portalGoogleAuth.error);
      portalAuthNotice = '';
    }
    if (MODE === 'dashboard') renderDashboard();
  };
  window.onNativePasswordResetResult = function (ok, message) {
    portalAuthBusy = false;
    if (ok) {
      portalAuthError = '';
      portalAuthNotice = String(message || t('Password reset email bhej diya — apna inbox check karo.', 'पासवर्ड रीसेट ईमेल भेज दिया — इनबॉक्स चेक करो।'));
    } else {
      portalAuthNotice = '';
      portalAuthError = String(message || t('Password reset email nahi bhej paya. Dobara try karo.', 'पासवर्ड रीसेट ईमेल नहीं भेज पाया। दोबारा कोशिश करो।'));
    }
    if (MODE === 'dashboard') renderDashboard();
  };
  let portalActiveLiveEventId = '';
  let portalLastSubmittedEventId = '';
  let portalLivePopupOpen = false;
  let directExamActivePortal = false;
  let portalDismissedLivePopupId = (function () {
    try { return sessionStorage.getItem('bseb_portal_dismissed_live_popup_id') || ''; } catch (_e) { return ''; }
  })();
  let lastPortalXpSig = '';
  let lastPortalXpAt = 0;

  function computePortalStudyXp() {
    const hist = (analytics && Array.isArray(analytics.history)) ? analytics.history : [];
    const avgScorePct = hist.length
      ? Math.round(hist.reduce((acc, h) => acc + Number(h.accuracyPct != null ? h.accuracyPct : (h.percentage || 0)), 0) / hist.length)
      : 0;
    const quickRevQs = Object.values((quickRev && quickRev.topicStats) || {}).reduce((acc, t) => acc + (t.total || 0), 0);
    const testQs = hist.reduce((acc, h) => acc + (h.questionsAttempted || 0), 0);
    const cardsCount = Object.keys((quickRev && quickRev.cardMastery) || {}).length;
    const practiceQuestions = quickRevQs + testQs + cardsCount;
    const focusMinutes = Object.values((portalFocusStore && portalFocusStore.byChapter) || {}).reduce((acc, f) => acc + Math.max(0, Number(f.totalMinutes || 0)), 0);
    const completedChapters = Object.keys(loadCompletedChaptersMap()).length;
    const streakDays = Math.max(1, (analytics && analytics.streakDays) || 1);

    const testsXp = Math.min(450, hist.length * 35 + (hist.length > 0 ? Math.round(avgScorePct * 1.5) : 0));
    const practiceXp = Math.min(350, practiceQuestions * 3);
    const focusXp = Math.min(250, Math.round(focusMinutes * 1.5));
    const chaptersXp = Math.min(200, completedChapters * 12);
    const streakXp = Math.min(150, streakDays * 10);
    const totalXp = testsXp + practiceXp + focusXp + chaptersXp + streakXp;
    return {
      testsXp,
      practiceXp,
      focusXp,
      chaptersXp,
      streakXp,
      totalXp,
      maxXp: 1400,
      practiceQuestions,
      focusMinutes,
      completedChapters,
      streakDays,
      avgScorePct
    };
  }

  function encodePortalStudyXpTag(xp) {
    return ('xp:' + Math.min(9999, xp.practiceQuestions) + ':' + Math.min(9999, xp.focusMinutes) + ':' + Math.min(999, xp.completedChapters) + ':' + Math.min(999, xp.streakDays)).slice(0, 32);
  }

  function parsePortalStudyXpTag(modeTag) {
    const raw = String(modeTag || '').trim();
    if (!raw.startsWith('xp:')) return { isXp: false, questions: 0, focusMinutes: 0, chapters: 0, streak: 0 };
    const parts = raw.split(':');
    return {
      isXp: true,
      questions: Math.max(0, Number(parts[1] || 0) || 0),
      focusMinutes: Math.max(0, Number(parts[2] || 0) || 0),
      chapters: Math.max(0, Number(parts[3] || 0) || 0),
      streak: Math.max(0, Number(parts[4] || 0) || 0)
    };
  }

  function syncPortalStudyXp(force) {
    const xp = computePortalStudyXp();
    const sig = `${xp.totalXp}|${xp.practiceQuestions}|${xp.focusMinutes}|${xp.completedChapters}|${xp.streakDays}`;
    if (!force && sig === lastPortalXpSig && Date.now() - lastPortalXpAt < 25000) return;
    lastPortalXpSig = sig;
    lastPortalXpAt = Date.now();
    if (window.AndroidBridge && typeof window.AndroidBridge.submitLeaderboardResult === 'function') {
      try {
        const subId = (testHubSubjectId || boardSubId || qrSubjectId || 'biology');
        const acc = xp.avgScorePct > 0 ? xp.avgScorePct : Math.min(100, Math.round((xp.totalXp / Math.max(1, xp.maxXp)) * 100));
        window.AndroidBridge.submitLeaderboardResult(JSON.stringify({
          subjectId: subId,
          modeTag: encodePortalStudyXpTag(xp),
          score: xp.totalXp,
          maxMarks: xp.maxXp,
          accuracyPct: Math.max(0, Math.min(100, acc)),
          durationSec: Math.max(0, xp.focusMinutes * 60)
        }));
      } catch (_e) {}
    }
  }

  function formatPortalLiveRemaining(endsAtIso) {
    const endMs = Date.parse(String(endsAtIso || ''));
    if (!Number.isFinite(endMs)) return '';
    const diffSec = Math.max(0, Math.floor((endMs - Date.now()) / 1000));
    if (diffSec <= 0) return t('Closing soon', 'शीघ्र समाप्त');
    const h = Math.floor(diffSec / 3600);
    const m = Math.floor((diffSec % 3600) / 60);
    const s = diffSec % 60;
    return h > 0 ? `${h}h ${m}m` : `${m}m ${s}s`;
  }

  function dismissPortalLivePopup(eventId) {
    portalLivePopupOpen = false;
    if (eventId) {
      portalDismissedLivePopupId = String(eventId);
      try { sessionStorage.setItem('bseb_portal_dismissed_live_popup_id', portalDismissedLivePopupId); } catch (_e) {}
    }
  }

  function maybeTriggerPortalLivePopup(forceOpen) {
    const ev = portalCommunityState && portalCommunityState.activeLiveEvent;
    if (!ev || !ev.is_active) {
      portalLivePopupOpen = false;
      return;
    }
    const canAuto = MODE === 'dashboard' && !activeTest && !pendingExamPortal && !pendingSprintPortal && !portalOnboardingOpen;
    if (forceOpen || (canAuto && ev.id && String(ev.id) !== portalDismissedLivePopupId)) {
      portalLivePopupOpen = true;
    }
  }

  window.onNativeCommunityStateResult = function (_cbId, payloadJson) {
    try {
      portalCommunityState = JSON.parse(String(payloadJson || '{}')) || portalCommunityState;
      maybeTriggerPortalLivePopup(_cbId === 'section_live');
      if (MODE === 'dashboard' && !portalAuthModalOpen && !portalOnboardingOpen && !portalAdminModalOpen && !portalLivePopupOpen) renderDashboard();
    } catch (_e) {}
  };
  window.onNativeLeaderboardResult = function (_cbId, payloadJson) {
    try {
      portalLeaderboardData = JSON.parse(String(payloadJson || '{}')) || portalLeaderboardData;
      portalLeaderboardLoading = false;
      if (portalLeaderboardOpen) {
        if (MODE === 'dashboard' && !portalAuthModalOpen && !portalOnboardingOpen && !portalAdminModalOpen) renderDashboard();
        else if (activeTest && activeTest.submitted) renderLiveCbt();
      }
    } catch (_e) {
      portalLeaderboardLoading = false;
    }
  };
  window.onNativeLeaderboardSynced = function () {
    if (portalLeaderboardOpen) requestPortalLeaderboard();
  };

  function requestPortalCommunitySync() {
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.fetchLiveCommunityState === 'function') {
        window.AndroidBridge.fetchLiveCommunityState('portal_sync');
      }
    } catch (_e) {}
  }

  function requestPortalLeaderboard() {
    portalLeaderboardLoading = true;
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.fetchLeaderboard === 'function') {
        window.AndroidBridge.fetchLeaderboard('portal_lb', portalLeaderboardScope, portalLeaderboardDistrict === 'all' ? '' : portalLeaderboardDistrict, portalLeaderboardEventId);
      } else {
        portalLeaderboardLoading = false;
      }
    } catch (_e) {
      portalLeaderboardLoading = false;
    }
  }

  function openPortalLeaderboard(scope, eventId) {
    if (scope) portalLeaderboardScope = scope;
    portalLeaderboardEventId = eventId || '';
    portalLeaderboardOpen = true;
    syncPortalStudyXp(false);
    requestPortalLeaderboard();
    if (MODE === 'dashboard') renderDashboard();
    else if (activeTest && activeTest.submitted) renderLiveCbt();
  }
  window.openLeaderboardModal = function () {
    openPortalLeaderboard(portalActiveLiveEventId ? 'mega' : 'all', portalActiveLiveEventId || '');
  };
  window.openXpBreakdownModal = function () {
    portalXpModalOpen = true;
    if (MODE === 'dashboard') renderDashboard();
  };

  function buildPortalLiveEventLaunchPayload(ev) {
    const sid = ev.subject_id || 'biology';
    const pat = String(ev.pattern || '70m').toLowerCase();
    const customMatch = pat.match(/^custom_(\d+)$/);
    const mcqCount = customMatch
      ? Math.max(10, Math.min(100, Number(customMatch[1])))
      : (pat === 'chapter_sprint' ? 25 : (pat === '100m' ? 100 : (pat === '70m' ? 70 : 35)));
    return JSON.stringify({
      type: 'custom',
      eventId: ev.id || 'mega',
      modeTag: 'mega',
      modeLabel: 'Live Mega Test',
      subjectId: sid,
      chapterIds: String(ev.chapters_csv || '').split(',').map(x => Number(x.trim())).filter(n => n > 0),
      mcqCount: mcqCount,
      shortCount: 0,
      longCount: 0,
      durationMin: Number(ev.duration_minutes || 60),
      title: ev.title || 'Live Mega Test',
      pattern: pat,
      officialPattern: pat === '70m' || pat === '100m',
      difficulty: 'board',
      practiceMode: 'timed',
      directExam: true,
      returnToDashboard: true
    });
  }

  function renderPortalLiveTestPopupHtml() {
    if (!portalLivePopupOpen) return '';
    refreshPortalGoogleAuthSync();
    const ev = portalCommunityState && portalCommunityState.activeLiveEvent;
    if (!ev || !ev.is_active) return '';
    const rem = formatPortalLiveRemaining(ev.ends_at);
    const subObj = subjectSummaryById(ev.subject_id || 'biology');
    const subLbl = subObj ? (studyMedium === 'en' ? subObj.nameEnglish : subObj.nameHindi) : String(ev.subject_id || 'biology').toUpperCase();
    const chList = String(ev.chapters_csv || '').split(',').map(x => x.trim()).filter(Boolean);
    const scopeDesc = chList.length > 0 ? `Ch ${chList.join(', ')}` : t('Full Syllabus', 'पूर्ण पाठ्यक्रम');
    return `
      <div class="onboarding-backdrop" id="portalLivePopupBackdrop">
        <div class="onboarding-modal live-test-popup-card">
          <div class="live-mega-head" style="margin-bottom:8px;">
            <span class="live-mega-pulse">🔴 ${t('SECTION LIVE TEST NOW', 'चयनित लाइव टेस्ट चालू')}</span>
            ${rem ? `<span style="font-size:11px;font-weight:800;">⏱ ${esc(rem)} ${t('left', 'शेष')}</span>` : ''}
          </div>
          <div style="font-size:16px;font-weight:900;color:var(--ink);margin-bottom:4px;">${esc(ev.title || 'BSEB Live Test')}</div>
          <div style="font-size:12px;color:var(--muted);margin-bottom:12px;">
            <strong>${esc(subLbl)}</strong> · ${esc(scopeDesc)} · ${Number(ev.duration_minutes || 60)} ${t('min', 'मिनट')}
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary" style="flex:1;min-width:160px;" id="btnPortalLivePopupJoin">🚀 ${t('Join Live Test Now', 'अभी लाइव टेस्ट शुरू करें')}</button>
            <button type="button" class="btn" id="btnPortalLivePopupLater">${t('Later', 'बाद में')}</button>
            ${portalGoogleAuth && portalGoogleAuth.isAdmin ? `<button type="button" class="btn btn-sm" id="btnPortalLivePopupEndLive">⏹ ${t('End Live', 'बंद करें')}</button>` : ''}
          </div>
        </div>
      </div>
    `;
  }

  function renderPortalAuthModalHtml() {
    if (!portalAuthModalOpen) return '';
    refreshPortalGoogleAuthSync();
    const a = portalGoogleAuth || {};
    const isSignup = portalAuthMode === 'signup';
    const busy = portalAuthBusy;
    const inputStyle = 'width:100%;padding:10px 12px;border-radius:10px;border:1.5px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:13.5px;';
    const labelStyle = 'display:block;font-size:11.5px;font-weight:800;color:var(--muted);margin-bottom:5px;';
    let body = '';
    if (a.signedIn) {
      const nm = a.displayName || a.email || t('Student', 'छात्र');
      const hasPwd = !!a.hasPassword;
      const hasPhone = !!a.hasPhone;
      const maskedPhone = a.phoneNumber ? String(a.phoneNumber).replace(/(\+\d{2})\d+(\d{4})/, '$1 •••• $2') : '';
      const canUnlinkPhone = Array.isArray(a.providers) && a.providers.length > 1;
      body = `
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px;">
          <div style="width:46px;height:46px;border-radius:50%;background:#2563EB;color:#fff;display:flex;align-items:center;justify-content:center;font-size:19px;font-weight:900;flex-shrink:0;">${esc((nm.trim().charAt(0) || 'S').toUpperCase())}</div>
          <div style="min-width:0;">
            <div style="font-weight:900;font-size:15px;color:var(--ink);">${esc(nm)}${a.isAdmin ? ` <span style="padding:2px 9px;border-radius:999px;background:#FEF3C7;border:1px solid #FCD34D;color:#92400E;font-size:10px;font-weight:900;vertical-align:middle;">👑 ${t('ADMIN', 'एडमिन')}</span>` : ''}</div>
            <div style="font-size:12px;color:var(--muted);">${esc(a.email || a.phoneNumber || '')}</div>
          </div>
        </div>
        ${portalAuthError ? `<div style="margin-bottom:10px;padding:9px 11px;border-radius:10px;background:rgba(220,38,38,0.10);border:1px solid rgba(220,38,38,0.35);color:#dc2626;font-size:12px;font-weight:700;">${esc(portalAuthError)}</div>` : ''}
        ${portalAuthNotice ? `<div style="margin-bottom:10px;padding:9px 11px;border-radius:10px;background:rgba(22,163,74,0.12);border:1px solid rgba(22,163,74,0.40);color:#16a34a;font-size:12px;font-weight:700;">${esc(portalAuthNotice)}</div>` : ''}
        <div style="padding:12px;border-radius:12px;border:1px solid var(--border);background:var(--surface-2, rgba(148,163,184,0.06));margin-bottom:10px;">
          <div style="font-weight:800;font-size:12.5px;color:var(--ink);margin-bottom:8px;">🔑 ${t('Email + Password Login', 'ईमेल + पासवर्ड लॉगिन')}</div>
          ${hasPwd ? `
            <div style="font-size:12px;color:#16a34a;font-weight:700;margin-bottom:8px;">✓ ${t('Email/Password Linked', 'ईमेल/पासवर्ड लिंक है')}</div>
            <input type="password" id="portalLinkNewPassword" placeholder="${t('New password (min 6 chars)', 'नया पासवर्ड (कम से कम 6 अक्षर)')}" style="${inputStyle}" />
            <button type="button" class="btn btn-sm" id="btnPortalUpdatePassword" style="width:100%;margin-top:8px;" ${busy ? 'disabled' : ''}>${t('Change Password', 'पासवर्ड बदलें')}</button>
          ` : `
            <input type="email" id="portalLinkEmail" value="${esc(a.email || '')}" placeholder="you@example.com" style="${inputStyle}" />
            <input type="password" id="portalLinkPassword" placeholder="${t('Set password (min 6 chars)', 'पासवर्ड सेट करें (कम से कम 6 अक्षर)')}" style="${inputStyle}margin-top:8px;" />
            <button type="button" class="btn btn-primary btn-sm" id="btnPortalLinkEmailPwd" style="width:100%;margin-top:8px;" ${busy ? 'disabled' : ''}>${t('Link Email & Password', 'ईमेल और पासवर्ड जोड़ें')}</button>
          `}
        </div>
        <div style="padding:12px;border-radius:12px;border:1px solid var(--border);background:var(--surface-2, rgba(148,163,184,0.06));margin-bottom:12px;">
          <div style="font-weight:800;font-size:12.5px;color:var(--ink);margin-bottom:8px;">📱 ${t('Phone Verification', 'फ़ोन वेरिफ़िकेशन')}</div>
          ${hasPhone ? `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <span style="font-size:12.5px;color:#16a34a;font-weight:800;">📱 ${esc(maskedPhone || t('Phone', 'फ़ोन'))} Verified ✓</span>
              ${canUnlinkPhone ? `<button type="button" class="btn btn-sm" id="btnPortalUnlinkPhone" ${busy ? 'disabled' : ''}>${t('Unlink', 'हटाएं')}</button>` : ''}
            </div>
          ` : `
            <input type="tel" id="portalLinkPhone" placeholder="+91 98765 43210" style="${inputStyle}" />
            ${portalPhoneLinkStage === 'code' ? `
              <input type="text" inputmode="numeric" id="portalLinkPhoneCode" placeholder="${t('Enter OTP', 'OTP डालें')}" style="${inputStyle}margin-top:8px;" />
              <button type="button" class="btn btn-primary btn-sm" id="btnPortalVerifyPhoneLink" style="width:100%;margin-top:8px;" ${busy ? 'disabled' : ''}>${t('Verify & Link Phone', 'OTP जांचें और जोड़ें')}</button>
            ` : `
              <button type="button" class="btn btn-primary btn-sm" id="btnPortalSendPhoneLink" style="width:100%;margin-top:8px;" ${busy ? 'disabled' : ''}>${t('Send OTP to Verify', 'वेरिफ़ाई करने के लिए OTP भेजें')}</button>
            `}
          `}
        </div>
        <div style="display:flex;gap:8px;">
          <button type="button" class="btn btn-sm" id="btnPortalSyncNow" style="flex:1;">☁️ ${t('Sync Now', 'सिंक करें')}</button>
          <button type="button" class="btn btn-sm" id="btnPortalAuthSignOut" style="flex:1;">${t('Sign Out', 'साइन आउट')}</button>
        </div>
      `;
    } else {
      body = `
        <button type="button" class="btn btn-primary" id="btnPortalAuthGoogle" style="width:100%;margin-bottom:12px;" ${busy ? 'disabled' : ''}>🔐 ${t('Continue with Google', 'Google से जारी रखें')}</button>
        <div style="text-align:center;font-size:11px;color:var(--muted);margin-bottom:12px;">— ${t('or with email', 'या ईमेल से')} —</div>
        <label style="${labelStyle}">${t('Email', 'ईमेल')}</label>
        <input type="email" id="portalAuthEmail" value="${esc(portalAuthEmailVal || '')}" placeholder="you@example.com" autocomplete="email" style="${inputStyle}" />
        <label style="${labelStyle}margin-top:12px;">${t('Password', 'पासवर्ड')}</label>
        <input type="password" id="portalAuthPassword" placeholder="••••••••" autocomplete="${isSignup ? 'new-password' : 'current-password'}" style="${inputStyle}" />
        ${portalAuthError ? `<div style="margin-top:12px;padding:9px 11px;border-radius:10px;background:rgba(220,38,38,0.10);border:1px solid rgba(220,38,38,0.35);color:#dc2626;font-size:12px;font-weight:700;">${esc(portalAuthError)}</div>` : ''}
        <button type="button" class="btn btn-primary" id="btnPortalAuthSubmit" style="width:100%;margin-top:14px;" ${busy ? 'disabled' : ''}>${busy ? t('Please wait…', 'रुकें…') : isSignup ? t('Create Account', 'खाता बनाएं') : t('Sign In with Email', 'ईमेल से साइन इन करें')}</button>
        <button type="button" class="btn btn-sm" id="btnPortalAuthToggleMode" style="width:100%;margin-top:8px;">${isSignup ? t('Already have an account? Sign in', 'खाता है? साइन इन करें') : t('New here? Create account', 'नए हैं? खाता बनाएं')}</button>
        <button type="button" class="btn btn-sm" id="btnPortalAuthForgot" style="width:100%;margin-top:8px;" ${busy ? 'disabled' : ''}>🔑 ${t('Forgot Password?', 'पासवर्ड भूल गए?')}</button>
        ${portalAuthNotice ? `<div style="margin-top:12px;padding:9px 11px;border-radius:10px;background:rgba(22,163,74,0.12);border:1px solid rgba(22,163,74,0.40);color:#16a34a;font-size:12px;font-weight:700;">${esc(portalAuthNotice)}</div>` : ''}
        <div style="text-align:center;font-size:11px;color:var(--muted);margin:14px 0 10px;">— ${t('or mobile OTP', 'या मोबाइल OTP')} —</div>
        <label style="${labelStyle}">${t('Mobile number', 'मोबाइल नंबर')}</label>
        <input type="tel" id="portalAuthPhone" value="${esc(portalPhoneNumberVal || '')}" placeholder="+91 98765 43210" autocomplete="tel" style="${inputStyle}" />
        ${portalPhoneStage === 'code' ? `
        <input type="text" inputmode="numeric" id="portalAuthPhoneCode" placeholder="${t('Enter OTP', 'OTP डालें')}" style="${inputStyle}margin-top:10px;" />
        <button type="button" class="btn btn-primary" id="btnPortalPhoneVerify" style="width:100%;margin-top:10px;" ${busy ? 'disabled' : ''}>${t('Verify OTP', 'OTP जांचें')}</button>
        <button type="button" class="btn btn-sm" id="btnPortalPhoneResend" style="width:100%;margin-top:8px;">${t('Resend OTP on Mobile', 'मोबाइल पर OTP दोबारा भेजें')}</button>
        ` : `
        <button type="button" class="btn btn-primary" id="btnPortalPhoneSend" style="width:100%;margin-top:10px;" ${busy ? 'disabled' : ''}>📱 ${t('Send OTP on Mobile', 'मोबाइल पर OTP भेजें')}</button>
        `}
        <button type="button" class="btn btn-sm" id="btnPortalEmailLink" style="width:100%;margin-top:8px;">📧 ${t('Email me a sign-in link', 'मुझे sign-in link ईमेल करें')}</button>
        <div style="margin-top:10px;font-size:11px;color:var(--muted);text-align:center;">${t('Email login needs Email/Password provider enabled in Firebase Authentication.', 'ईमेल लॉगिन के लिए Firebase Authentication में Email/Password provider चालू होना चाहिए।')}</div>
      `;
    }
    return `
      <div class="onboarding-backdrop" id="portalAuthBackdrop" style="z-index:1700;">
        <div class="onboarding-modal" style="max-width:420px;width:100%;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:14px;">
            <div style="font-weight:900;font-size:15.5px;color:var(--ink);">🔐 ${t('Account', 'खाता')}</div>
            ${isPortalAuthGateRequired() ? '' : '<button type="button" class="btn btn-sm" id="btnClosePortalAuth">✕</button>'}
          </div>
          ${body}
        </div>
      </div>
    `;
  }


  function getAdminQuestionsList(subId, unitId, chId, topicFilter) {
    const summary = loadSubjectsIndex().find(function (s) { return s.id === subId; }) || {};
    const units = Array.isArray(summary.units) ? summary.units : [];
    const chSums = Array.isArray(summary.chapterSummaries) ? summary.chapterSummaries : [];
    const unitChIds = unitId && unitId !== 'all'
      ? ((units.find(function (u) { return u.id === unitId; }) || {}).chapterIds || [])
      : chSums.map(function (c) { return Number(c.id); });
    const targetChIds = chId && chId !== 'all'
      ? [Number(chId)]
      : unitChIds.slice(0, 6);
    const full = getSubjectFull(subId, targetChIds) || { chapters: [] };
    const chapters = Array.isArray(full.chapters) ? full.chapters : [];
    const topicsMap = {};
    const out = [];
    const subPrefix = subId.slice(0, 3).toUpperCase();
    chapters.forEach(function (ch) {
      const chNum = Number(ch.id || 1);
      const unitObj = units.find(function (u) { return (u.chapterIds || []).indexOf(chNum) >= 0; });
      const uLabel = unitObj ? (unitObj.roman || unitObj.id) : (ch.unitLabel || ch.unitId || '');
      (Array.isArray(ch.ncertTopics) ? ch.ncertTopics : []).forEach(function (tp) {
        if (tp && (tp.id || tp.code)) {
          topicsMap[tp.id || tp.code] = (tp.code ? tp.code + ' ' : '') + (tp.titleHindi || tp.titleEnglish || tp.title || tp.id);
        }
      });
      (Array.isArray(ch.mcqs) ? ch.mcqs : []).forEach(function (m, idx) {
        const tKey = m.topicCode || m.topicId || '';
        if (tKey && !topicsMap[tKey]) topicsMap[tKey] = tKey;
        const qid = m.id || (subPrefix + '-CH' + String(chNum).padStart(2, '0') + '-Q' + String(idx + 1).padStart(2, '0'));
        out.push(Object.assign({}, m, {
          id: qid,
          chapterId: chNum,
          _unitLabel: uLabel,
          _topicKey: tKey,
          _topicLabel: topicsMap[tKey] || tKey || 'General'
        }));
      });
    });
    const finalItems = topicFilter && topicFilter !== 'all'
      ? out.filter(function (m) { return m._topicKey === topicFilter || m.topicId === topicFilter || m.topicCode === topicFilter; })
      : out;
    return { summary: summary, units: units, chSums: chSums, unitChIds: unitChIds, topicsMap: topicsMap, items: finalItems };
  }

  function renderPortalAdminModalHtml() {
    if (!portalAdminModalOpen || !portalGoogleAuth || !portalGoogleAuth.isAdmin) return '';
    const users = portalAdminData.users || [];
    const crashes = portalAdminData.crashReports || [];
    const tests = portalAdminData.liveTests || [];
    const q = (portalAdminSearch || '').trim().toLowerCase();
    const filteredUsers = q
      ? users.filter(function (u) {
          return String(u.email || '').toLowerCase().includes(q) ||
            String(u.name || '').toLowerCase().includes(q) ||
            String(u._docId || '').toLowerCase().includes(q);
        })
      : users;

    let tabBody = '';
    if (portalAdminLoading) {
      tabBody = `<div style="padding:24px;text-align:center;color:var(--muted);font-size:13px;">⏳ ${t('Loading Firebase Admin data...', 'Firebase डेटा लोड हो रहा है...')}</div>`;
    } else if (portalAdminTab === 'users') {
      const vaultBox = portalAdminVault
        ? portalAdminVault.loading
          ? `<div style="padding:10px;border-radius:10px;background:var(--surface-2, rgba(148,163,184,0.08));margin-bottom:10px;font-size:12px;">⏳ Loading student vault...</div>`
          : `<div style="padding:12px;border-radius:12px;border:1.5px solid #2563EB;background:rgba(37,99,235,0.06);margin-bottom:10px;">
               <div style="font-weight:900;font-size:12.5px;color:var(--ink);margin-bottom:4px;">📊 Student Vault: ${esc(portalAdminVault.uid || '')}</div>
               <div style="font-size:12px;color:var(--muted);">XP: <b>${esc(String((portalAdminVault.summary && portalAdminVault.summary.xp) || 0))}</b> · Streak: <b>${esc(String((portalAdminVault.summary && portalAdminVault.summary.streak) || 0))}</b> · Chapters: <b>${esc(String(portalAdminVault.completedChaptersCount || 0))}</b> · Bookmarks: <b>${esc(String(portalAdminVault.bookmarksCount || 0))}</b> · Tests: <b>${esc(String((portalAdminVault.testHistory || []).length))}</b></div>
             </div>`
        : '';
      tabBody = `
        <input type="text" id="portalAdminSearchInput" value="${esc(portalAdminSearch || '')}" placeholder="${t('Search by email, name, or UID...', 'ईमेल, नाम या UID से खोजें...')}" style="width:100%;padding:9px 11px;border-radius:10px;border:1.5px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:13px;margin-bottom:10px;" />
        ${vaultBox}
        <div style="font-size:11.5px;color:var(--muted);margin-bottom:8px;">${filteredUsers.length} ${t('users', 'यूज़र')}</div>
        <div style="max-height:320px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;">
          ${filteredUsers.map(function (u) {
            const uid = u._docId || u.uid || '';
            const role = u.role || 'student';
            return `<div style="padding:10px;border-radius:10px;border:1px solid var(--border);background:var(--bg);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <div style="min-width:0;flex:1;">
                <div style="font-weight:800;font-size:12.5px;color:var(--ink);overflow:hidden;text-overflow:ellipsis;">${esc(u.name || 'Student')} <span style="font-size:10.5px;color:var(--muted);">(${esc(role)})</span></div>
                <div style="font-size:11px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;">${esc(u.email || uid)}</div>
              </div>
              <div style="display:flex;gap:6px;align-items:center;">
                <select data-admin-role-uid="${esc(uid)}" style="padding:4px 6px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font-size:11.5px;">
                  ${['student', 'topper', 'mentor', 'admin'].map(function (r) {
                    return `<option value="${r}" ${role === r ? 'selected' : ''}>${r}</option>`;
                  }).join('')}
                </select>
                <button type="button" class="btn btn-sm" data-admin-inspect="${esc(uid)}">🔍</button>
              </div>
            </div>`;
          }).join('') || `<div style="padding:16px;text-align:center;color:var(--muted);font-size:12.5px;">${t('No users found.', 'कोई यूज़र नहीं मिला।')}</div>`}
        </div>
      `;
    } else if (portalAdminTab === 'questions') {
      const inputSm = 'width:100%;padding:7px 9px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:12px;';
      const qData = getAdminQuestionsList(portalAdminQSub, portalAdminQUnit, portalAdminQCh, portalAdminQTopic);
      const visibleChs = qData.chSums.filter(function (c) {
        return portalAdminQUnit === 'all' || qData.unitChIds.indexOf(Number(c.id)) >= 0;
      });
      const topicKeys = Object.keys(qData.topicsMap || {});
      const allMcqs = qData.items || [];
      const qq = (portalAdminQSearch || '').trim().toLowerCase();
      const filteredQs = qq
        ? allMcqs.filter(function (m) {
            return String(m.id || '').toLowerCase().includes(qq) ||
              String(m.question || m.q || '').toLowerCase().includes(qq) ||
              String(m._topicLabel || '').toLowerCase().includes(qq);
          })
        : allMcqs;
      const shownQs = filteredQs.slice(0, 40);
      const editForm = portalAdminEditQ ? `
        <div style="padding:10px;border-radius:12px;border:1.5px solid #2563EB;background:rgba(37,99,235,0.06);margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <span style="font-weight:900;font-size:12px;color:var(--ink);">✏️ ${portalAdminEditQ.isCustom ? t('Add Question', 'नया प्रश्न जोड़ें') : t('Edit Question', 'प्रश्न अपडेट करें')}</span>
            <button type="button" class="btn btn-sm" id="btnAdminCancelQEdit">✕</button>
          </div>
          <div style="display:flex;gap:6px;margin-bottom:6px;">
            <input type="text" id="adminQEditId" value="${esc(portalAdminEditQ.id || '')}" placeholder="Question ID (e.g. ch1-m1)" style="${inputSm}flex:2;" ${portalAdminEditQ.isCustom ? '' : 'readonly'} />
            <input type="number" id="adminQEditCh" value="${esc(String(portalAdminEditQ.chapterId || 1))}" min="1" placeholder="Ch" style="${inputSm}width:60px;" />
          </div>
          <textarea id="adminQEditText" rows="2" placeholder="${t('Question text...', 'प्रश्न लिखें...')}" style="${inputSm}margin-bottom:6px;resize:vertical;">${esc(portalAdminEditQ.question || '')}</textarea>
          ${[0, 1, 2, 3].map(function (idx) {
            const opts = portalAdminEditQ.options || ['', '', '', ''];
            return `<input type="text" id="adminQEditOpt_${idx}" value="${esc(opts[idx] || '')}" placeholder="Option ${String.fromCharCode(65 + idx)}" style="${inputSm}margin-bottom:4px;" />`;
          }).join('')}
          <div style="display:flex;gap:6px;margin-top:4px;margin-bottom:6px;align-items:center;">
            <span style="font-size:11.5px;font-weight:700;color:var(--muted);">Ans:</span>
            <select id="adminQEditAns" style="${inputSm}width:80px;">
              ${[0, 1, 2, 3].map(function (idx) {
                return `<option value="${idx}" ${Number(portalAdminEditQ.correctIndex || 0) === idx ? 'selected' : ''}>${String.fromCharCode(65 + idx)}</option>`;
              }).join('')}
            </select>
            <input type="text" id="adminQEditExp" value="${esc(portalAdminEditQ.explanation || '')}" placeholder="${t('Explanation (optional)', 'व्याख्या (वैकल्पिक)')}" style="${inputSm}flex:1;" />
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="btnAdminSaveQEdit" style="width:100%;">💾 ${t('Save Question Update', 'प्रश्न सेव करें')}</button>
        </div>
      ` : '';
      tabBody = `
        <div style="display:flex;gap:6px;margin-bottom:6px;">
          <select id="adminQSubSelect" style="${inputSm}flex:1;">
            ${['biology', 'physics', 'chemistry', 'mathematics', 'hindi', 'english', 'urdu'].map(function (sid) {
              return `<option value="${sid}" ${portalAdminQSub === sid ? 'selected' : ''}>${sid.toUpperCase()}</option>`;
            }).join('')}
          </select>
          <select id="adminQUnitSelect" style="${inputSm}flex:1;">
            <option value="all">${t('All Units', 'सभी इकाइयाँ')}</option>
            ${qData.units.map(function (u) {
              return `<option value="${esc(u.id)}" ${portalAdminQUnit === u.id ? 'selected' : ''}>${esc((u.roman || u.id) + ' · ' + (u.titleEnglish || u.titleHindi || '').slice(0, 18))}</option>`;
            }).join('')}
          </select>
        </div>
        <div style="display:flex;gap:6px;margin-bottom:6px;">
          <select id="adminQChSelect" style="${inputSm}flex:1;">
            <option value="all">${t('All Chapters', 'सभी अध्याय')}</option>
            ${visibleChs.map(function (c) {
              return `<option value="${esc(String(c.id))}" ${String(portalAdminQCh) === String(c.id) ? 'selected' : ''}>Ch ${esc(String(c.id))}: ${esc((c.titleEnglish || c.titleHindi || '').slice(0, 22))}</option>`;
            }).join('')}
          </select>
          <select id="adminQTopicSelect" style="${inputSm}flex:1;">
            <option value="all">${t('All Topics', 'सभी टॉपिक')}</option>
            ${topicKeys.map(function (tk) {
              return `<option value="${esc(tk)}" ${portalAdminQTopic === tk ? 'selected' : ''}>${esc(String(qData.topicsMap[tk] || tk).slice(0, 26))}</option>`;
            }).join('')}
          </select>
        </div>
        <div style="display:flex;gap:6px;margin-bottom:8px;">
          <input type="text" id="adminQSearchInput" value="${esc(portalAdminQSearch || '')}" placeholder="${t('Search Question ID or text...', 'Question ID या टेक्स्ट खोजें...')}" style="${inputSm}flex:1;" />
          <button type="button" class="btn btn-primary btn-sm" id="btnAdminAddNewQ">➕ ${t('New Q', 'नया')}</button>
        </div>
        ${editForm}
        <div style="font-size:11px;color:var(--muted);margin-bottom:6px;">${filteredQs.length} ${t('questions', 'प्रश्न')} (${t('showing', 'दिख रहे हैं')} ${shownQs.length})</div>
        <div style="max-height:220px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;">
          ${shownQs.map(function (m) {
            const qid = m.id;
            const qTxt = m.question || m.q || '';
            return `<div style="padding:8px 10px;border-radius:10px;border:1px solid var(--border);background:var(--bg);display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
              <div style="min-width:0;flex:1;">
                <div style="display:flex;gap:5px;align-items:center;flex-wrap:wrap;margin-bottom:3px;">
                  <span style="padding:1px 6px;border-radius:6px;background:rgba(37,99,235,0.14);color:#3B82F6;font-size:10px;font-weight:900;">ID: ${esc(qid)}</span>
                  ${m._unitLabel ? `<span style="font-size:10px;color:var(--muted);">${esc(m._unitLabel)}</span>` : ''}
                  <span style="font-size:10px;color:var(--muted);">Ch ${esc(String(m.chapterId))}</span>
                  ${m._topicLabel ? `<span style="font-size:10px;color:var(--brand);font-weight:700;">${esc(String(m._topicLabel).slice(0, 28))}</span>` : ''}
                  ${m._overridden ? `<span style="font-size:10px;color:#16a34a;font-weight:800;">✓ Edited</span>` : ''}
                </div>
                <div style="font-size:11.5px;color:var(--ink);font-weight:600;line-height:1.35;">${esc(qTxt.slice(0, 120))}${qTxt.length > 120 ? '…' : ''}</div>
              </div>
              <button type="button" class="btn btn-sm" data-admin-edit-qid="${esc(qid)}">✏️</button>
            </div>`;
          }).join('') || `<div style="padding:12px;text-align:center;color:var(--muted);font-size:12px;">${t('No questions found.', 'कोई प्रश्न नहीं मिला।')}</div>`}
        </div>
      `;
    } else if (portalAdminTab === 'tests') {
      const inputSm = 'width:100%;padding:7px 9px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:12px;';
      tabBody = `
        <div style="padding:10px;border-radius:12px;border:1px solid var(--border);background:var(--surface-2, rgba(148,163,184,0.06));margin-bottom:10px;">
          <div style="font-weight:900;font-size:12px;color:var(--ink);margin-bottom:6px;">🚀 ${t('Launch Live Mega Test', 'लाइव मेगा टेस्ट शुरू करें')}</div>
          <input type="text" id="adminLiveTestTitle" placeholder="${t('Title (e.g. Sunday All-Bihar Mega Test)', 'शीर्षक')}" style="${inputSm}margin-bottom:6px;" />
          <div style="display:flex;gap:6px;margin-bottom:6px;">
            <select id="adminLiveTestSub" style="${inputSm}flex:1;">
              ${['biology', 'physics', 'chemistry', 'mathematics', 'hindi', 'english', 'urdu'].map(function (sid) {
                return `<option value="${sid}">${sid.toUpperCase()}</option>`;
              }).join('')}
            </select>
            <select id="adminLiveTestPat" style="${inputSm}flex:1;">
              <option value="70m">70M (35 Cap)</option>
              <option value="100m">100M (50 Cap)</option>
              <option value="chapter_sprint">Sprint (25Q)</option>
            </select>
            <input type="number" id="adminLiveTestDur" value="60" min="5" max="195" style="${inputSm}width:64px;" />
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="btnAdminLaunchLive" style="width:100%;">🔴 ${t('Go Live Now', 'अभी लाइव करें')}</button>
        </div>
        <div style="max-height:180px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;">
          ${tests.map(function (lt) {
            const tid = lt._docId || lt.id || '';
            const isActive = lt.active === true || lt.status === 'live' || lt.is_active === true;
            return `<div style="padding:10px;border-radius:10px;border:1px solid var(--border);background:var(--bg);display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <div style="min-width:0;flex:1;">
                <div style="font-weight:800;font-size:12.5px;color:var(--ink);">${isActive ? '🔴 ' : ''}${esc(lt.title || tid)}</div>
                <div style="font-size:11px;color:var(--muted);">${esc(lt.subject_id || lt.subject || '')} · ${esc(lt.status || (isActive ? 'live' : 'ended'))}</div>
              </div>
              ${isActive ? `<button type="button" class="btn btn-sm" data-admin-end-test="${esc(tid)}">⏹ ${t('End', 'रोकें')}</button>` : ''}
            </div>`;
          }).join('') || `<div style="padding:12px;text-align:center;color:var(--muted);font-size:12px;">${t('No live mega tests found.', 'कोई लाइव टेस्ट नहीं मिला।')}</div>`}
        </div>
      `;
    } else {
      const inputSm = 'width:100%;padding:7px 9px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:12px;';
      tabBody = `
        <div style="padding:10px;border-radius:12px;border:1px solid var(--border);background:var(--surface-2, rgba(148,163,184,0.06));margin-bottom:10px;">
          <div style="font-weight:900;font-size:12px;color:var(--ink);margin-bottom:6px;">📢 ${t('Broadcast Announcement', 'सभी यूज़र्स को सूचना भेजें')}</div>
          <input type="text" id="adminBcTitle" placeholder="${t('Title', 'शीर्षक')}" style="${inputSm}margin-bottom:6px;" />
          <textarea id="adminBcMsg" rows="2" placeholder="${t('Message for all students...', 'संदेश...')}" style="${inputSm}margin-bottom:6px;resize:vertical;"></textarea>
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn btn-primary btn-sm" id="btnAdminPushBc" style="flex:1;">📢 ${t('Push Notice', 'सूचना भेजें')}</button>
            <button type="button" class="btn btn-sm" id="btnAdminClearBc">🔕 ${t('Clear', 'हटाएं')}</button>
          </div>
        </div>
        <div style="max-height:190px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;">
          ${crashes.map(function (c) {
            const cid = c._docId || c.id || '';
            const st = c.status || 'open';
            const nextSt = st === 'resolved' ? 'open' : 'resolved';
            return `<div style="padding:10px;border-radius:10px;border:1px solid var(--border);background:var(--bg);">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px;">
                <span style="font-weight:800;font-size:12px;color:var(--ink);">${esc(c.platform || 'android')} · ${esc(st)}</span>
                <button type="button" class="btn btn-sm" data-admin-crash-id="${esc(cid)}" data-admin-crash-next="${nextSt}">${st === 'resolved' ? 'Reopen' : '✓ Resolve'}</button>
              </div>
              <div style="font-size:11.5px;color:var(--muted);word-break:break-word;">${esc(c.message || c.error || cid)}</div>
            </div>`;
          }).join('') || `<div style="padding:12px;text-align:center;color:var(--muted);font-size:12px;">${t('No crash reports.', 'कोई क्रैश रिपोर्ट नहीं।')}</div>`}
        </div>
      `;
    }

    return `
      <div class="onboarding-backdrop" id="portalAdminBackdrop" style="z-index:1750;">
        <div class="onboarding-modal" style="max-width:520px;width:100%;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;">
            <div style="font-weight:900;font-size:15.5px;color:var(--ink);">👑 ${t('Admin Panel', 'एडमिन पैनल')}</div>
            <div style="display:flex;gap:6px;">
              <button type="button" class="btn btn-sm" id="btnPortalAdminRefresh">↻</button>
              <button type="button" class="btn btn-sm" id="btnClosePortalAdmin">✕</button>
            </div>
          </div>
          ${portalAdminError ? `<div style="margin-bottom:10px;padding:8px 10px;border-radius:10px;background:rgba(220,38,38,0.10);color:#dc2626;font-size:12px;font-weight:700;">${esc(portalAdminError)}</div>` : ''}
          <div style="display:flex;gap:5px;margin-bottom:12px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm ${portalAdminTab === 'users' ? 'btn-primary' : ''}" id="btnAdminTab_users" style="flex:1;">👥 ${t('Users', 'यूज़र्स')} (${users.length})</button>
            <button type="button" class="btn btn-sm ${portalAdminTab === 'questions' ? 'btn-primary' : ''}" id="btnAdminTab_questions" style="flex:1;">📚 ${t('Questions', 'प्रश्न')}</button>
            <button type="button" class="btn btn-sm ${portalAdminTab === 'tests' ? 'btn-primary' : ''}" id="btnAdminTab_tests" style="flex:1;">🔴 ${t('Live', 'लाइव')}</button>
            <button type="button" class="btn btn-sm ${portalAdminTab === 'crashes' ? 'btn-primary' : ''}" id="btnAdminTab_crashes" style="flex:1;">🔔 ${t('Alerts', 'अलर्ट')} (${crashes.length})</button>
          </div>
          ${tabBody}
        </div>
      </div>
    `;
  }

  function renderPortalCommunityBannersHtml() {
    const bc = portalCommunityState.broadcastNotice;
    const ev = portalCommunityState.activeLiveEvent;
    const mods = Array.isArray(portalCommunityState.modularTests) ? portalCommunityState.modularTests : [];
    let out = '';
    if (bc && bc.is_active && (bc.title || bc.message)) {
      out += `<section class="community-broadcast-banner"><div style="font-size:18px;">📢</div><div style="flex:1;min-width:0;"><div style="font-weight:900;font-size:12.6px;">${esc(bc.title || 'Notice')}</div>${bc.message ? `<div style="font-size:11.4px;color:var(--muted);margin-top:2px;">${esc(bc.message)}</div>` : ''}</div></section>`;
    }
    const subsAll = loadSubjectsIndex();
    if (ev && ev.is_active) {
      const rem = formatPortalLiveRemaining(ev.ends_at);
      const evSubId = ev.subject_id || 'biology';
      const evSubObj = subsAll.find(s => s.id === evSubId) || subjectSummaryById(evSubId);
      const evSubLbl = evSubObj ? formatSubjectName(evSubObj) : String(evSubId).toUpperCase();
      const rawEvChs = String(ev.chapters_csv || '').split(',').map(x => Number(x.trim())).filter(n => Number.isFinite(n) && n > 0);
      const evTotChs = rawEvChs.length > 0 ? rawEvChs.length : ((evSubObj && evSubObj.chapterSummaries) || []).length;
      out += `
        <section class="live-mega-banner">
          <div class="live-mega-head">
            <span class="live-mega-pulse">🔴 ${t('LIVE TEST NOW', 'अभी लाइव टेस्ट चालू')}</span>
            <span style="font-size:11px;font-weight:800;">⏱ ${Number(ev.duration_minutes || 60)} min${rem ? ` · ${esc(rem)}` : ''}</span>
          </div>
          <div style="font-size:14px;font-weight:900;">${esc(ev.title || 'BSEB Live Test')}</div>
          <div style="font-size:11.2px;color:var(--muted);margin-top:2px;">${esc(evSubLbl)} · ${evTotChs} ${t('Ch', 'अध्याय')} · ${t('All-Bihar Live Ranking', 'अखिल बिहार लाइव रैंक')}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
            <button type="button" class="btn btn-primary btn-sm" id="btnPortalJoinLiveMega">🚀 ${t('Join Live Test Now', 'अभी लाइव टेस्ट शुरू करें')}</button>
            <button type="button" class="btn btn-sm" id="btnPortalMegaOpenSyllabus">📋 ${t('Test Syllabus', 'टेस्ट सिलेबस')}</button>
            <button type="button" class="btn btn-sm sb-live-btn" id="btnPortalReopenLivePopup">🔔 ${t('Live Alert', 'लाइव अलर्ट')}</button>
            ${portalGoogleAuth && portalGoogleAuth.isAdmin ? `<button type="button" class="btn btn-sm" id="btnPortalEndLiveMega">⏹ ${t('End', 'रोकें')}</button>` : ''}
          </div>
        </section>
      `;
    } else {
      const activeSubObj = subsAll.find(s => s.id === (countdownSubjectId || boardSubId)) || subsAll[0];
      const subLbl = activeSubObj ? formatSubjectName(activeSubObj) : 'Biology';
      out += `
        <section class="live-test-dash-card">
          <div class="live-test-dash-top">
            <div style="min-width:0;flex:1 1 200px;">
              <div style="font-size:10.5px;font-weight:900;color:#dc2626;letter-spacing:0.35px;">🔴 ${t('LIVE TEST CENTER', 'लाइव टेस्ट सेंटर')}</div>
              <div style="font-weight:900;font-size:13.4px;margin-top:2px;">${esc(subLbl)} · ${t('BSEB 2027 Pattern Live Test', 'BSEB 2027 पैटर्न लाइव टेस्ट')}</div>
              <div style="font-size:11.2px;color:var(--muted);margin-top:2px;">${t('Start an instant timed live mock test or check the complete syllabus included in this test.', 'तुरंत लाइव मॉक टेस्ट शुरू करें या इस टेस्ट का पूरा सिलेबस देखें।')}</div>
            </div>
            <div style="display:flex;gap:7px;flex-wrap:wrap;flex-shrink:0;">
              <button type="button" class="btn btn-sm" id="btnPortalLiveOpenSyllabus">📋 ${t('Test Syllabus', 'टेस्ट सिलेबस')}</button>
              <button type="button" class="btn btn-primary btn-sm" id="btnPortalQuickLiveTest">🚀 ${t('Start Live Test', 'लाइव टेस्ट शुरू करें')}</button>
            </div>
          </div>
        </section>
      `;
    }
    if (mods.length > 0) {
      out += `<section class="modular-tests-strip"><div style="font-weight:900;font-size:12.4px;">📅 ${t('Scheduled Modular Tests', 'निर्धारित मॉड्यूलर टेस्ट')} (${mods.length})</div>${mods.slice(0, 4).map(m => `<div class="modular-test-card"><div style="min-width:0;flex:1;"><div style="font-weight:800;font-size:12.4px;">${esc(m.title)}</div><div style="font-size:10.8px;color:var(--muted);">${esc(String(m.subject_id || '').toUpperCase())} · ${m.question_count || 35} Qs · ${m.duration_minutes || 45} min</div></div><button type="button" class="btn btn-sm btn-primary" data-p-launch-mod="${esc(m.id)}">▶ ${t('Start', 'शुरू')}</button></div>`).join('')}</section>`;
    }
    return out;
  }

  function renderPortalLiveSyllabusModalHtml() {
    if (!portalLiveSyllabusModalOpen) return '';
    const ev = portalCommunityState && portalCommunityState.activeLiveEvent;
    const isLive = Boolean(ev && ev.is_active);
    const subsAll = loadSubjectsIndex();
    const subId = (isLive && ev.subject_id) || countdownSubjectId || boardSubId || 'biology';
    const subObj = subsAll.find(s => s.id === subId) || subsAll[0];
    const subLbl = subObj ? formatSubjectName(subObj) : String(subId).toUpperCase();
    const rawEvChs = (isLive && ev.chapters_csv)
      ? String(ev.chapters_csv).split(',').map(x => Number(x.trim())).filter(n => Number.isFinite(n) && n > 0)
      : [];
    const allChSums = (subObj && subObj.chapterSummaries) || [];
    const includedSet = new Set(rawEvChs.length > 0 ? rawEvChs : allChSums.map(c => c.id));
    const chDoneMap = loadCompletedChaptersMap();
    const includedCount = includedSet.size;
    const doneCount = Array.from(includedSet).filter(cid => chDoneMap[`${subId}:${cid}`]).length;
    const readyPct = includedCount > 0 ? Math.round((doneCount / includedCount) * 100) : 0;
    const is100 = (subId === 'mathematics' || subId === 'hindi' || subId === 'english' || subId === 'urdu');
    const pat = String((isLive && ev.pattern) || (is100 ? '100m' : '70m')).toLowerCase();
    const patMatch = pat.match(/^custom_(\d+)$/);
    const qCount = patMatch ? Number(patMatch[1]) : (pat === '100m' ? 100 : (pat === 'chapter_sprint' ? 25 : 70));
    const durMin = Number((isLive && ev.duration_minutes) || 195);
    const testTitle = (isLive && ev.title) ? ev.title : `${subLbl} · ${t('BSEB 2027 Live Mock Test', 'BSEB 2027 लाइव मॉक टेस्ट')}`;
    const units = ((subObj && subObj.units) || []).filter(u => (u.chapterIds || []).some(cid => includedSet.has(cid)));
    const chById = new Map(allChSums.map(c => [c.id, c]));

    return `
      <div class="onboarding-backdrop" id="portalLiveSyllabusBackdrop">
        <div class="onboarding-modal live-syl-modal-card">
          <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-bottom:10px;">
            <div>
              <div style="font-size:10.8px;font-weight:900;color:#dc2626;letter-spacing:0.35px;">📋 ${t('TEST SYLLABUS', 'टेस्ट सिलेबस')}</div>
              <div style="font-size:15.5px;font-weight:900;color:var(--ink);margin-top:2px;">${esc(testTitle)}</div>
            </div>
            <button type="button" class="btn btn-sm" id="btnClosePortalLiveSyl">✕</button>
          </div>
          <div class="live-syl-summary-grid">
            <div class="live-syl-stat"><span>${t('Questions', 'प्रश्न')}</span><strong>${qCount} MCQs</strong></div>
            <div class="live-syl-stat"><span>${t('Duration', 'समय')}</span><strong>${durMin} ${t('min', 'मिनट')}</strong></div>
            <div class="live-syl-stat"><span>${t('Chapters', 'अध्याय')}</span><strong>${includedCount} ${t('Ch', 'अध्याय')}</strong></div>
            <div class="live-syl-stat"><span>${t('Prepared', 'तैयारी')}</span><strong>${doneCount}/${includedCount} (${readyPct}%)</strong></div>
          </div>
          <div class="live-syl-units-scroll">
            ${units.length > 0
              ? units.map(u => {
                  const uChs = (u.chapterIds || []).filter(cid => includedSet.has(cid));
                  const uDone = uChs.filter(cid => chDoneMap[`${subId}:${cid}`]).length;
                  const uLbl = useEnglishFor(subId) && u.titleEnglish ? u.titleEnglish : u.titleHindi;
                  return `
                    <div class="live-syl-unit-block">
                      <div class="live-syl-unit-head">
                        <span><strong>${esc(u.roman)}:</strong> ${esc(uLbl)}</span>
                        <span class="live-syl-unit-cnt">${uDone}/${uChs.length} ✓</span>
                      </div>
                      <div class="live-syl-ch-list">
                        ${uChs.map(cid => {
                          const c = chById.get(cid);
                          const cTitle = c ? (useEnglishFor(subId) && c.titleEnglish ? c.titleEnglish : c.titleHindi) : ('Chapter ' + cid);
                          const done = chDoneMap[`${subId}:${cid}`];
                          return `
                            <div class="live-syl-ch-row">
                              <span class="live-syl-ch-name">${done ? '✅' : '▫️'} <strong>Ch ${cid}.</strong> ${esc(cTitle)}</span>
                              <button type="button" class="btn btn-sm live-syl-ch-read" data-p-live-syl-read-sub="${esc(subId)}" data-p-live-syl-read-ch="${cid}">📖 ${t('Read', 'पढ़ें')}</button>
                            </div>
                          `;
                        }).join('')}
                      </div>
                    </div>
                  `;
                }).join('')
              : allChSums.filter(c => includedSet.has(c.id)).map(c => {
                  const cTitle = useEnglishFor(subId) && c.titleEnglish ? c.titleEnglish : c.titleHindi;
                  const done = chDoneMap[`${subId}:${c.id}`];
                  return `
                    <div class="live-syl-ch-row">
                      <span class="live-syl-ch-name">${done ? '✅' : '▫️'} <strong>Ch ${c.id}.</strong> ${esc(cTitle)}</span>
                      <button type="button" class="btn btn-sm live-syl-ch-read" data-p-live-syl-read-sub="${esc(subId)}" data-p-live-syl-read-ch="${c.id}">📖 ${t('Read', 'पढ़ें')}</button>
                    </div>
                  `;
                }).join('')}
          </div>
          <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:12px;">
            <button type="button" class="btn btn-sm" id="btnCancelPortalLiveSyl">${t('Close', 'बंद करें')}</button>
            <button type="button" class="btn btn-primary btn-sm" id="btnStartPortalLiveFromSyl">🚀 ${isLive ? t('Join Live Test Now', 'अभी लाइव टेस्ट शुरू करें') : t('Start Live Test', 'लाइव टेस्ट शुरू करें')}</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderPortalXpBreakdownModalHtml() {
    if (!portalXpModalOpen) return '';
    const xp = computePortalStudyXp();
    const hist = (analytics && Array.isArray(analytics.history)) ? analytics.history : [];
    const quickRevQs = Object.values((quickRev && quickRev.topicStats) || {}).reduce((acc, item) => acc + (item.total || 0), 0);
    const testQs = hist.reduce((acc, h) => acc + (h.questionsAttempted || 0), 0);
    const cardsCount = Object.keys((quickRev && quickRev.cardMastery) || {}).length;
    const pctTotal = Math.min(100, Math.round((xp.totalXp / Math.max(1, xp.maxXp)) * 100));
    const rows = [
      {
        ico: '📝',
        title: t('Mock & Board Tests', 'मॉक व बोर्ड टेस्ट'),
        sub: `${hist.length} ${t('Tests', 'टेस्ट')} · ${xp.avgScorePct}% ${t('Avg Accuracy', 'औसत सटीकता')}`,
        formula: t('35 XP/test + 1.5×accuracy', '35 XP/टेस्ट + 1.5×सटीकता'),
        earned: xp.testsXp,
        cap: 450
      },
      {
        ico: '⚡',
        title: t('Practice Qs & Flashcards', 'अभ्यास प्रश्न व फ़्लैशकार्ड'),
        sub: `${quickRevQs} ${t('QuickRev', 'क्विक-रिवीज़न')} · ${testQs} ${t('Test Qs', 'टेस्ट प्रश्न')} · ${cardsCount} ${t('Cards', 'कार्ड')}`,
        formula: t('3 XP per solved item', 'प्रति प्रश्न/कार्ड 3 XP'),
        earned: xp.practiceXp,
        cap: 350
      },
      {
        ico: '⏱',
        title: t('Reading & Focus Timer', 'अध्ययन व फ़ोकस समय'),
        sub: `${xp.focusMinutes} ${t('min focused study logged', 'मिनट फ़ोकस अध्ययन')}`,
        formula: t('1.5 XP per minute', '1.5 XP प्रति मिनट'),
        earned: xp.focusXp,
        cap: 250
      },
      {
        ico: '📖',
        title: t('Completed Chapters', 'पूर्ण किए गए अध्याय'),
        sub: `${xp.completedChapters} ${t('chapters marked complete', 'अध्याय पूर्ण चिह्नित')}`,
        formula: t('12 XP per chapter', '12 XP प्रति अध्याय'),
        earned: xp.chaptersXp,
        cap: 200
      },
      {
        ico: '🔥',
        title: t('Daily Study Streak', 'लगातार अध्ययन स्ट्रीक'),
        sub: `${xp.streakDays} ${t('day continuous streak', 'दिन की सक्रिय स्ट्रीक')}`,
        formula: t('10 XP per streak day', '10 XP प्रति दिन'),
        earned: xp.streakXp,
        cap: 150
      }
    ];
    return `
      <div class="onboarding-backdrop" id="portalXpBackdrop">
        <div class="onboarding-modal" style="max-width:480px;max-height:86vh;overflow-y:auto;">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
            <div style="font-size:15.5px;font-weight:900;">⭐ ${t('Study XP Breakdown', 'स्टडी XP पॉइंट्स विवरण')}</div>
            <button type="button" class="btn btn-sm" id="btnClosePortalXp">✕</button>
          </div>
          <div class="xp-total-summary-card">
            <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:6px;">
              <span style="font-size:11.6px;font-weight:800;color:var(--muted);">${t('TOTAL STUDY XP EARNED', 'कुल अर्जित स्टडी XP')}</span>
              <span style="font-size:19px;font-weight:900;color:var(--brand);font-variant-numeric:tabular-nums;">⭐ ${xp.totalXp} <span style="font-size:11.5px;color:var(--muted);font-weight:700;">/ ${xp.maxXp} XP</span></span>
            </div>
            <div class="bar-track" style="margin:0;"><div class="bar-fill ${pctTotal >= 70 ? 'high' : 'mid'}" style="width:${pctTotal}%;"></div></div>
          </div>
          <div class="xp-source-list">
            ${rows.map(r => {
              const rPct = Math.min(100, Math.round((r.earned / Math.max(1, r.cap)) * 100));
              return `
                <div class="xp-source-row">
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                    <div style="min-width:0;flex:1;">
                      <div style="font-size:12.6px;font-weight:900;color:var(--ink);">${r.ico} ${esc(r.title)}</div>
                      <div style="font-size:11px;color:var(--muted);margin-top:1px;">${esc(r.sub)}</div>
                      <div style="font-size:10.4px;color:var(--brand);font-weight:700;margin-top:2px;">${esc(r.formula)}</div>
                    </div>
                    <div style="text-align:right;flex-shrink:0;">
                      <span class="xp-source-val">+${r.earned} XP</span>
                      <div style="font-size:10.4px;color:var(--muted);font-variant-numeric:tabular-nums;">/ ${r.cap}</div>
                    </div>
                  </div>
                  <div class="bar-track" style="margin:6px 0 0;height:5px;"><div class="bar-fill ${rPct >= 70 ? 'high' : 'mid'}" style="width:${rPct}%;"></div></div>
                </div>
              `;
            }).join('')}
          </div>
          <div style="display:flex;justify-content:space-between;gap:8px;margin-top:12px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm" id="btnPortalXpSyncNow">🔄 ${t('Sync XP', 'XP सिंक करें')}</button>
            <button type="button" class="btn btn-primary btn-sm" id="btnPortalXpOpenLeaderboard">🏆 ${t('View Leaderboard', 'लीडरबोर्ड देखें')}</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderPortalLeaderboardModalHtml() {
    if (!portalLeaderboardOpen) return '';
    const data = portalLeaderboardData || {};
    const entries = Array.isArray(data.entries) ? data.entries : [];
    const myEntry = data.myEntry;
    const sc = portalLeaderboardScope;
    const myXp = computePortalStudyXp();
    return `
      <div class="onboarding-backdrop" id="portalLbBackdrop">
        <div class="onboarding-modal" style="max-width:540px;max-height:86vh;display:flex;flex-direction:column;">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
            <div style="font-size:15.5px;font-weight:900;">🏆 ${t('Bihar Topper Leaderboard', 'बिहार टॉपर लीडरबोर्ड')}</div>
            <button type="button" class="btn btn-sm" id="btnClosePortalLb">✕</button>
          </div>
          <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
            <div style="display:flex;gap:5px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm ${sc === 'all' ? 'btn-primary' : ''}" data-p-lb-scope="all">${t('All-Bihar XP', 'संपूर्ण बिहार XP')}</button>
              <button type="button" class="btn btn-sm ${sc === 'weekly' ? 'btn-primary' : ''}" data-p-lb-scope="weekly">${t('Weekly XP', 'साप्ताहिक XP')}</button>
              <button type="button" class="btn btn-sm ${sc === 'mega' ? 'btn-primary' : ''}" data-p-lb-scope="mega">${t('Mega Test', 'मेगा टेस्ट')}</button>
            </div>
            <div style="display:flex;gap:5px;align-items:center;">
              <select id="selectPortalLbDistrict" style="min-height:30px;padding:3px 6px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:11.5px;font-weight:700;">
                <option value="all" ${portalLeaderboardDistrict === 'all' ? 'selected' : ''}>${t('All 38 Districts', 'सभी 38 जिले')}</option>
                ${BIHAR_DISTRICTS_PORTAL.map(d => `<option value="${esc(d)}" ${portalLeaderboardDistrict === d ? 'selected' : ''}>${esc(d)}</option>`).join('')}
              </select>
              <button type="button" class="btn btn-sm" id="btnPortalSyncXp" title="${t('Sync your Study XP now', 'अपना Study XP अभी सिंक करें')}">⭐ ${myXp.totalXp}</button>
              <button type="button" class="btn btn-sm" id="btnRefreshPortalLb">🔄</button>
            </div>
          </div>
          <div style="display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap;font-size:11px;color:var(--muted);margin-bottom:6px;">
            <span>${data.source === 'firebase_live' ? '🔥 Live Firebase' : '🟡 Local Offline Cache'} · ${sc === 'mega' ? t('Ranked by Mega Test Score', 'मेगा टेस्ट स्कोर आधारित रैंक') : t('Tests + Practice + Reading/Focus + Chapters + Streak', 'टेस्ट + अभ्यास + पढ़ाई समय + अध्याय + स्ट्रीक')}</span>
            ${data.pendingQueueCount > 0 ? `<span>⏳ ${data.pendingQueueCount} queued</span>` : ''}
          </div>
          <div style="flex:1;overflow-y:auto;min-height:160px;max-height:44vh;">
            ${portalLeaderboardLoading
              ? `<div style="padding:20px;text-align:center;color:var(--muted);">⏳ ${t('Loading rankings...', 'रैंक लोड हो रही है...')}</div>`
              : entries.length === 0
                ? `<div style="padding:20px;text-align:center;color:var(--muted);font-size:12px;">${t('No scores recorded yet. Study, practice, or tap ⭐ Sync XP to claim Rank #1!', 'अभी कोई स्कोर दर्ज नहीं है। अभ्यास करें या ⭐ दबाकर रैंक #1 पाएँ!')}</div>`
                : entries.map(row => {
                    const medal = row.rank === 1 ? '🥇' : row.rank === 2 ? '🥈' : row.rank === 3 ? '🥉' : `#${row.rank}`;
                    const xpTag = parsePortalStudyXpTag(row.mode_tag);
                    const isXpRow = sc !== 'mega';
                    const scoreLabel = isXpRow
                      ? `${Math.round(row.composite_xp != null ? row.composite_xp : (row.score || 0))} XP`
                      : `${formatHalfMarkPortal(row.score)}/${Math.round(row.max_marks || 70)}`;
                    return `<div class="lb-row ${row.isMe ? 'me' : ''}"><div style="width:32px;text-align:center;font-weight:900;">${medal}</div><div style="flex:1;min-width:0;"><div style="font-weight:800;font-size:12.4px;">${esc(row.student_name)} ${row.isMe ? `<span style="font-size:9.5px;padding:1px 5px;border-radius:4px;background:var(--brand);color:#fff;">YOU</span>` : ''}</div><div style="font-size:10.6px;color:var(--muted);">${esc(row.district)} · ${esc(String(row.subject_id || '').toUpperCase())}</div>${isXpRow && xpTag.isXp ? `<div class="lb-xp-breakdown"><span>⚡ ${xpTag.questions} Qs</span><span>⏱ ${xpTag.focusMinutes}m</span><span>📖 ${xpTag.chapters} Ch</span><span>🔥 ${xpTag.streak}d</span></div>` : ''}</div><div style="text-align:right;"><div style="font-weight:900;font-size:12.5px;">${scoreLabel}</div><div style="font-size:10.5px;color:var(--ok);font-weight:700;">${row.accuracy_pct || 0}% acc</div></div></div>`;
                  }).join('')}
          </div>
          <div class="lb-pinned-me">
            <div style="font-size:10.5px;font-weight:800;opacity:0.85;">${t('YOUR PINNED RANK', 'आपकी पिन की गई रैंक')} · ${myXp.totalXp} XP (${myXp.practiceQuestions} Qs · ${myXp.focusMinutes}m · ${myXp.completedChapters} Ch)</div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:2px;">
              <div><strong>${data.myRank > 0 ? `#${data.myRank}` : 'Unranked'}</strong> · ${esc(data.myName || 'Student')} (${esc(data.myDistrict || 'Patna')})</div>
              <div style="font-weight:900;">${myEntry ? (sc !== 'mega' ? `${Math.round(myEntry.composite_xp != null ? myEntry.composite_xp : (myEntry.score || 0))} XP · ${myEntry.accuracy_pct || 0}%` : `${formatHalfMarkPortal(myEntry.score)}/${Math.round(myEntry.max_marks || 70)} · ${myEntry.accuracy_pct || 0}%`) : `${myXp.totalXp} XP`}</div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function bindPortalCommunityEvents() {
    const btnPortalGoogleSignIn = document.getElementById('btnPortalGoogleSignIn');
    if (btnPortalGoogleSignIn) btnPortalGoogleSignIn.onclick = function () {
      if (window.AndroidBridge && window.AndroidBridge.requestGoogleSignIn) window.AndroidBridge.requestGoogleSignIn();
    };
    const btnPortalGoogleSignOut = document.getElementById('btnPortalGoogleSignOut');
    if (btnPortalGoogleSignOut) btnPortalGoogleSignOut.onclick = function () {
      if (window.AndroidBridge && window.AndroidBridge.requestGoogleSignOut) window.AndroidBridge.requestGoogleSignOut();
    };
    const btnPortalOpenAdmin = document.getElementById('btnPortalOpenAdmin');
    if (btnPortalOpenAdmin) btnPortalOpenAdmin.onclick = openPortalAdminPanel;
    document.querySelectorAll('[data-portal-role-admin-tab]').forEach(function (b) {
      b.onclick = function () {
        portalAdminTab = this.getAttribute('data-portal-role-admin-tab') || 'users';
        openPortalAdminPanel();
      };
    });
    document.querySelectorAll('[data-portal-view-as]').forEach(function (b) {
      b.onclick = function () {
        portalRoleViewAs = this.getAttribute('data-portal-view-as') || '';
        if (MODE === 'dashboard') renderDashboard();
      };
    });
    document.querySelectorAll('[data-portal-tutor-quiz]').forEach(function (b) {
      b.onclick = function () {
        const sid = this.getAttribute('data-portal-tutor-quiz') || 'biology';
        launchInTestsTab({ type: 'custom', subjectId: sid, chapterIds: [], mcqCount: 25, shortCount: 0, longCount: 0, durationMin: 25, difficulty: 'board', practiceMode: 'instant' });
      };
    });
    const btnPortalSimulateCrash = document.getElementById('btnPortalSimulateCrash');
    if (btnPortalSimulateCrash) btnPortalSimulateCrash.onclick = function () {
      try {
        if (window.AndroidBridge && window.AndroidBridge.reportWebError) {
          window.AndroidBridge.reportWebError('QA_SIMULATED_CRASH', 'Simulated tester crash log for admin triage verification');
        }
        showActionError(t('Simulated test crash logged.', 'टेस्ट क्रैश लॉग भेजा गया।'));
      } catch (_e) {}
    };
    const btnPortalOemStoreUpdate = document.getElementById('btnPortalOemStoreUpdate');
    if (btnPortalOemStoreUpdate) btnPortalOemStoreUpdate.onclick = function () {
      try {
        const pkg = this.getAttribute('data-oem-pkg') || '';
        const url = this.getAttribute('data-oem-url') || '';
        const bridge = window.AndroidBridge || window.NativeBridge;
        if (bridge && bridge.openOemStoreUpdate) bridge.openOemStoreUpdate(pkg, url);
      } catch (_e) {}
    };
    const btnPortalTogglePendingSetup = document.getElementById('btnPortalTogglePendingSetup');
    if (btnPortalTogglePendingSetup) btnPortalTogglePendingSetup.onclick = function () {
      portalPendingSetupExpanded = !portalPendingSetupExpanded;
      if (MODE === 'dashboard') renderDashboard();
    };
    document.querySelectorAll('[data-portal-pending-action]').forEach(function (b) {
      b.onclick = function () {
        const act = this.getAttribute('data-portal-pending-action');
        if (act === 'open-settings' && window.AndroidBridge && window.AndroidBridge.openSettings) {
          window.AndroidBridge.openSettings();
        } else if (act === 'open-auth') {
          portalAuthModalOpen = true;
          if (MODE === 'dashboard') renderDashboard();
        } else if (act === 'open-focus' && window.AndroidBridge && window.AndroidBridge.openPhoneFocusSettings) {
          window.AndroidBridge.openPhoneFocusSettings();
        } else if (act === 'open-guard') {
          portalUninstallStatus = '';
          portalUninstallModalOpen = true;
          if (MODE === 'dashboard') renderDashboard();
        }
      };
    });
    const btnPortalOpenUninstallGuard = document.getElementById('btnPortalOpenUninstallGuard');
    if (btnPortalOpenUninstallGuard) btnPortalOpenUninstallGuard.onclick = function () {
      portalUninstallStatus = '';
      portalUninstallModalOpen = true;
      if (MODE === 'dashboard') renderDashboard();
    };
    const btnClosePortalUninstall = document.getElementById('btnClosePortalUninstall');
    if (btnClosePortalUninstall) btnClosePortalUninstall.onclick = function () {
      portalUninstallModalOpen = false;
      if (MODE === 'dashboard') renderDashboard();
    };
    const portalUninstallBackdrop = document.getElementById('portalUninstallBackdrop');
    if (portalUninstallBackdrop) portalUninstallBackdrop.onclick = function (e) {
      if (e.target === portalUninstallBackdrop) {
        portalUninstallModalOpen = false;
        if (MODE === 'dashboard') renderDashboard();
      }
    };
    const btnPortalEnableUninstallGuard = document.getElementById('btnPortalEnableUninstallGuard');
    if (btnPortalEnableUninstallGuard) btnPortalEnableUninstallGuard.onclick = function () {
      const pinEl = document.getElementById('inpPortalUninstallPin');
      const pin = pinEl ? String(pinEl.value || '').trim() : '';
      if (!/^\d{4,}$/.test(pin)) {
        portalUninstallStatus = t('Enter a 4+ digit numeric PIN.', 'कम से कम 4 अंक का PIN डालें।');
        if (MODE === 'dashboard') renderDashboard();
        return;
      }
      const bridge = window.AndroidBridge || window.NativeBridge;
      if (!bridge || typeof bridge.enableUninstallProtection !== 'function') {
        portalUninstallStatus = t('Available only in Android app.', 'यह केवल Android ऐप में चलता है।');
        if (MODE === 'dashboard') renderDashboard();
        return;
      }
      sha256HexPortal('pin:abhyasos-deviceadmin-v1:' + pin).then(function (hash) {
        const uid = (portalGoogleAuth && portalGoogleAuth.uid) ? String(portalGoogleAuth.uid) : '';
        bridge.enableUninstallProtection(hash, uid);
        portalUninstallStatus = t('Opening Device Admin consent screen…', 'Device Admin अनुमति स्क्रीन खुल रही है…');
        if (MODE === 'dashboard') renderDashboard();
        window.setTimeout(function () { if (MODE === 'dashboard') renderDashboard(); }, 2500);
      });
    };
    const btnPortalUnlockUninstallGuard = document.getElementById('btnPortalUnlockUninstallGuard');
    if (btnPortalUnlockUninstallGuard) btnPortalUnlockUninstallGuard.onclick = function () {
      const codeEl = document.getElementById('inpPortalUninstallCode');
      const code = codeEl ? String(codeEl.value || '').trim() : '';
      const bridge = window.AndroidBridge || window.NativeBridge;
      let ok = false;
      try {
        if (bridge && typeof bridge.requestAdminUninstallApproval === 'function') {
          ok = !!bridge.requestAdminUninstallApproval(code);
        }
      } catch (_e) { ok = false; }
      if (ok) {
        portalUninstallModalOpen = false;
        portalUninstallStatus = '';
        showActionError(t('Uninstall protection removed.', 'Uninstall सुरक्षा हटा दी गई।'));
      } else {
        portalUninstallStatus = t('Incorrect PIN or approval code.', 'गलत PIN या approval कोड।');
      }
      if (MODE === 'dashboard') renderDashboard();
    };
    const btnPortalOpenPhoneFocusPanel = document.getElementById('btnPortalOpenPhoneFocusPanel');
    if (btnPortalOpenPhoneFocusPanel) btnPortalOpenPhoneFocusPanel.onclick = function () {
      try {
        if (window.AndroidBridge && window.AndroidBridge.openPhoneFocusSettings) window.AndroidBridge.openPhoneFocusSettings();
        else if (window.NativeBridge && window.NativeBridge.openPhoneFocusSettings) window.NativeBridge.openPhoneFocusSettings();
      } catch (_e) {}
    };
    const btnClosePortalAdmin = document.getElementById('btnClosePortalAdmin');
    if (btnClosePortalAdmin) btnClosePortalAdmin.onclick = function () {
      portalAdminModalOpen = false;
      portalAdminVault = null;
      if (MODE === 'dashboard') renderDashboard();
    };
    const portalAdminBackdrop = document.getElementById('portalAdminBackdrop');
    if (portalAdminBackdrop) portalAdminBackdrop.onclick = function (e) {
      if (e.target === portalAdminBackdrop) {
        portalAdminModalOpen = false;
        portalAdminVault = null;
        if (MODE === 'dashboard') renderDashboard();
      }
    };
    const btnPortalAdminRefresh = document.getElementById('btnPortalAdminRefresh');
    if (btnPortalAdminRefresh) btnPortalAdminRefresh.onclick = openPortalAdminPanel;
    ['users', 'questions', 'tests', 'crashes'].forEach(function (tabId) {
      const tabBtn = document.getElementById('btnAdminTab_' + tabId);
      if (tabBtn) tabBtn.onclick = function () {
        portalAdminTab = tabId;
        portalAdminVault = null;
        portalAdminEditQ = null;
        if (MODE === 'dashboard') renderDashboard();
      };
    });
    const adminQSubSelect = document.getElementById('adminQSubSelect');
    if (adminQSubSelect) adminQSubSelect.onchange = function () {
      portalAdminQSub = String(adminQSubSelect.value || 'biology');
      portalAdminQUnit = 'all';
      portalAdminQCh = '1';
      portalAdminQTopic = 'all';
      portalAdminEditQ = null;
      if (MODE === 'dashboard') renderDashboard();
    };
    const adminQUnitSelect = document.getElementById('adminQUnitSelect');
    if (adminQUnitSelect) adminQUnitSelect.onchange = function () {
      portalAdminQUnit = String(adminQUnitSelect.value || 'all');
      portalAdminQCh = 'all';
      portalAdminQTopic = 'all';
      portalAdminEditQ = null;
      if (MODE === 'dashboard') renderDashboard();
    };
    const adminQChSelect = document.getElementById('adminQChSelect');
    if (adminQChSelect) adminQChSelect.onchange = function () {
      portalAdminQCh = String(adminQChSelect.value || 'all');
      portalAdminQTopic = 'all';
      portalAdminEditQ = null;
      if (MODE === 'dashboard') renderDashboard();
    };
    const adminQTopicSelect = document.getElementById('adminQTopicSelect');
    if (adminQTopicSelect) adminQTopicSelect.onchange = function () {
      portalAdminQTopic = String(adminQTopicSelect.value || 'all');
      portalAdminEditQ = null;
      if (MODE === 'dashboard') renderDashboard();
    };
    const adminQSearchInput = document.getElementById('adminQSearchInput');
    if (adminQSearchInput) adminQSearchInput.oninput = function (e) {
      portalAdminQSearch = String(e.target.value || '');
      if (MODE === 'dashboard') renderDashboard();
    };
    const btnAdminAddNewQ = document.getElementById('btnAdminAddNewQ');
    if (btnAdminAddNewQ) btnAdminAddNewQ.onclick = function () {
      const chNum = portalAdminQCh !== 'all' ? Number(portalAdminQCh) : 1;
      const newId = portalAdminQSub.slice(0, 3).toUpperCase() + '-CH' + String(chNum).padStart(2, '0') + '-C' + String(Date.now()).slice(-4);
      portalAdminEditQ = { id: newId, chapterId: chNum, question: '', options: ['', '', '', ''], correctIndex: 0, explanation: '', isCustom: true };
      if (MODE === 'dashboard') renderDashboard();
    };
    const btnAdminCancelQEdit = document.getElementById('btnAdminCancelQEdit');
    if (btnAdminCancelQEdit) btnAdminCancelQEdit.onclick = function () {
      portalAdminEditQ = null;
      if (MODE === 'dashboard') renderDashboard();
    };
    document.querySelectorAll('[data-admin-edit-qid]').forEach(function (btn) {
      btn.onclick = function () {
        const qid = btn.getAttribute('data-admin-edit-qid');
        const qData = getAdminQuestionsList(portalAdminQSub, portalAdminQUnit, portalAdminQCh, portalAdminQTopic);
        const found = (qData.items || []).find(function (m) { return m.id === qid; });
        if (found) {
          portalAdminEditQ = {
            id: qid,
            chapterId: found.chapterId || 1,
            question: found.question || found.q || '',
            options: Array.isArray(found.options) ? found.options.slice(0, 4) : ['', '', '', ''],
            correctIndex: Number(found.correctIndex != null ? found.correctIndex : (found.ans || 0)),
            explanation: found.explanation || found.exp || '',
            isCustom: !!found.isCustom
          };
          if (MODE === 'dashboard') renderDashboard();
        }
      };
    });
    const btnAdminSaveQEdit = document.getElementById('btnAdminSaveQEdit');
    if (btnAdminSaveQEdit) btnAdminSaveQEdit.onclick = function () {
      const qid = (document.getElementById('adminQEditId') && document.getElementById('adminQEditId').value || '').trim();
      const chId = Number(document.getElementById('adminQEditCh') && document.getElementById('adminQEditCh').value || 1);
      const qTxt = (document.getElementById('adminQEditText') && document.getElementById('adminQEditText').value || '').trim();
      const opts = [0, 1, 2, 3].map(function (i) {
        return (document.getElementById('adminQEditOpt_' + i) && document.getElementById('adminQEditOpt_' + i).value || '').trim();
      });
      const ansIdx = Number(document.getElementById('adminQEditAns') && document.getElementById('adminQEditAns').value || 0);
      const exp = (document.getElementById('adminQEditExp') && document.getElementById('adminQEditExp').value || '').trim();
      if (!qid || !qTxt) return;
      if (window.AndroidBridge && window.AndroidBridge.adminSaveQuestionOverride) {
        window.AndroidBridge.adminSaveQuestionOverride(JSON.stringify({
          subjectId: portalAdminQSub,
          questionId: qid,
          chapterId: chId,
          question: qTxt,
          options: opts,
          correctIndex: ansIdx,
          explanation: exp,
          isCustom: !!(portalAdminEditQ && portalAdminEditQ.isCustom)
        }));
        portalAdminEditQ = null;
      }
    };
    const btnAdminLaunchLive = document.getElementById('btnAdminLaunchLive');
    if (btnAdminLaunchLive) btnAdminLaunchLive.onclick = function () {
      const title = (document.getElementById('adminLiveTestTitle') && document.getElementById('adminLiveTestTitle').value || '').trim();
      const sub = (document.getElementById('adminLiveTestSub') && document.getElementById('adminLiveTestSub').value || 'biology');
      const pat = (document.getElementById('adminLiveTestPat') && document.getElementById('adminLiveTestPat').value || '70m');
      const dur = Number(document.getElementById('adminLiveTestDur') && document.getElementById('adminLiveTestDur').value || 60);
      if (window.AndroidBridge && window.AndroidBridge.adminPublishLiveTest) {
        window.AndroidBridge.adminPublishLiveTest(JSON.stringify({ title: title, subjectId: sub, pattern: pat, durationMinutes: dur }));
      }
    };
    const btnAdminPushBc = document.getElementById('btnAdminPushBc');
    if (btnAdminPushBc) btnAdminPushBc.onclick = function () {
      const title = (document.getElementById('adminBcTitle') && document.getElementById('adminBcTitle').value || '').trim();
      const msg = (document.getElementById('adminBcMsg') && document.getElementById('adminBcMsg').value || '').trim();
      if (window.AndroidBridge && window.AndroidBridge.adminPublishBroadcast) {
        window.AndroidBridge.adminPublishBroadcast(JSON.stringify({ title: title, message: msg, active: true }));
      }
    };
    const btnAdminClearBc = document.getElementById('btnAdminClearBc');
    if (btnAdminClearBc) btnAdminClearBc.onclick = function () {
      if (window.AndroidBridge && window.AndroidBridge.adminPublishBroadcast) {
        window.AndroidBridge.adminPublishBroadcast(JSON.stringify({ title: '', message: '', active: false }));
      }
    };
    const adminSearchInput = document.getElementById('portalAdminSearchInput');
    if (adminSearchInput) adminSearchInput.oninput = function (e) {
      portalAdminSearch = String(e.target.value || '');
      if (MODE === 'dashboard') renderDashboard();
    };
    document.querySelectorAll('[data-admin-inspect]').forEach(function (btn) {
      btn.onclick = function () {
        const uid = btn.getAttribute('data-admin-inspect');
        if (uid && window.AndroidBridge && window.AndroidBridge.adminInspectStudent) {
          portalAdminVault = { loading: true, uid: uid };
          if (MODE === 'dashboard') renderDashboard();
          window.AndroidBridge.adminInspectStudent(uid);
        }
      };
    });
    document.querySelectorAll('[data-admin-role-uid]').forEach(function (sel) {
      sel.onchange = function () {
        const uid = sel.getAttribute('data-admin-role-uid');
        const role = sel.value;
        if (uid && role && window.AndroidBridge && window.AndroidBridge.adminUpdateUserRole) {
          window.AndroidBridge.adminUpdateUserRole(uid, role);
        }
      };
    });
    document.querySelectorAll('[data-admin-end-test]').forEach(function (btn) {
      btn.onclick = function () {
        const tid = btn.getAttribute('data-admin-end-test');
        if (tid && window.AndroidBridge && window.AndroidBridge.adminEndLiveTest) {
          window.AndroidBridge.adminEndLiveTest(tid);
        }
      };
    });
    document.querySelectorAll('[data-admin-crash-id]').forEach(function (btn) {
      btn.onclick = function () {
        const cid = btn.getAttribute('data-admin-crash-id');
        const st = btn.getAttribute('data-admin-crash-next') || 'resolved';
        if (cid && window.AndroidBridge && window.AndroidBridge.adminUpdateCrashStatus) {
          window.AndroidBridge.adminUpdateCrashStatus(cid, st);
        }
      };
    });
    const btnPortalOpenAuth = document.getElementById('btnPortalOpenAuth');
    if (btnPortalOpenAuth) btnPortalOpenAuth.onclick = function () {
      portalAuthModalOpen = true; portalAuthError = '';
      if (MODE === 'dashboard') renderDashboard();
    };
    const btnClosePortalAuth = document.getElementById('btnClosePortalAuth');
    if (btnClosePortalAuth) btnClosePortalAuth.onclick = function () {
      portalAuthModalOpen = false; portalAuthBusy = false;
      if (MODE === 'dashboard') renderDashboard();
    };
    const portalAuthBackdrop = document.getElementById('portalAuthBackdrop');
    if (portalAuthBackdrop) portalAuthBackdrop.onclick = function (e) {
      if (e.target === portalAuthBackdrop) { portalAuthModalOpen = false; portalAuthBusy = false; if (MODE === 'dashboard') renderDashboard(); }
    };
    const btnPortalAuthGoogle = document.getElementById('btnPortalAuthGoogle');
    if (btnPortalAuthGoogle) btnPortalAuthGoogle.onclick = function () {
      portalAuthBusy = true; portalAuthError = '';
      if (MODE === 'dashboard') renderDashboard();
      if (window.AndroidBridge && window.AndroidBridge.requestGoogleSignIn) window.AndroidBridge.requestGoogleSignIn();
      else { portalAuthBusy = false; portalAuthError = t('Google sign-in is available inside the Android app.', 'Google साइन इन Android ऐप के अंदर उपलब्ध है।'); if (MODE === 'dashboard') renderDashboard(); }
    };
    const btnPortalAuthSignOut = document.getElementById('btnPortalAuthSignOut');
    if (btnPortalAuthSignOut) btnPortalAuthSignOut.onclick = function () {
      if (window.AndroidBridge && window.AndroidBridge.requestGoogleSignOut) window.AndroidBridge.requestGoogleSignOut();
    };
    const btnPortalSyncNow = document.getElementById('btnPortalSyncNow');
    if (btnPortalSyncNow) btnPortalSyncNow.onclick = function () {
      triggerCloudVaultSync(true);
      portalAuthNotice = t('Cloud sync chal raha hai...', 'क्लाउड सिंक हो रहा है...');
      if (MODE === 'dashboard') renderDashboard();
    };
    const btnPortalLinkEmailPwd = document.getElementById('btnPortalLinkEmailPwd');
    if (btnPortalLinkEmailPwd) btnPortalLinkEmailPwd.onclick = function () {
      const em = (document.getElementById('portalLinkEmail') && document.getElementById('portalLinkEmail').value || '').trim();
      const pw = (document.getElementById('portalLinkPassword') && document.getElementById('portalLinkPassword').value) || '';
      portalAuthBusy = true; portalAuthError = ''; portalAuthNotice = '';
      if (MODE === 'dashboard') renderDashboard();
      if (window.AndroidBridge && window.AndroidBridge.linkEmailPassword) window.AndroidBridge.linkEmailPassword(em, pw);
    };
    const btnPortalUpdatePassword = document.getElementById('btnPortalUpdatePassword');
    if (btnPortalUpdatePassword) btnPortalUpdatePassword.onclick = function () {
      const pw = (document.getElementById('portalLinkNewPassword') && document.getElementById('portalLinkNewPassword').value) || '';
      portalAuthBusy = true; portalAuthError = ''; portalAuthNotice = '';
      if (MODE === 'dashboard') renderDashboard();
      if (window.AndroidBridge && window.AndroidBridge.updatePassword) window.AndroidBridge.updatePassword(pw);
    };
    const btnPortalSendPhoneLink = document.getElementById('btnPortalSendPhoneLink');
    if (btnPortalSendPhoneLink) btnPortalSendPhoneLink.onclick = function () {
      const ph = (document.getElementById('portalLinkPhone') && document.getElementById('portalLinkPhone').value || '').trim();
      portalAuthBusy = true; portalAuthError = ''; portalAuthNotice = '';
      if (MODE === 'dashboard') renderDashboard();
      if (window.AndroidBridge && window.AndroidBridge.sendPhoneLinkCode) window.AndroidBridge.sendPhoneLinkCode(ph);
    };
    const btnPortalVerifyPhoneLink = document.getElementById('btnPortalVerifyPhoneLink');
    if (btnPortalVerifyPhoneLink) btnPortalVerifyPhoneLink.onclick = function () {
      const code = (document.getElementById('portalLinkPhoneCode') && document.getElementById('portalLinkPhoneCode').value || '').trim();
      portalAuthBusy = true; portalAuthError = ''; portalAuthNotice = '';
      if (MODE === 'dashboard') renderDashboard();
      if (window.AndroidBridge && window.AndroidBridge.verifyPhoneLinkCode) window.AndroidBridge.verifyPhoneLinkCode(code);
    };
    const btnPortalUnlinkPhone = document.getElementById('btnPortalUnlinkPhone');
    if (btnPortalUnlinkPhone) btnPortalUnlinkPhone.onclick = function () {
      portalAuthBusy = true; portalAuthError = ''; portalAuthNotice = '';
      if (MODE === 'dashboard') renderDashboard();
      if (window.AndroidBridge && window.AndroidBridge.unlinkProvider) window.AndroidBridge.unlinkProvider('phone');
    };
    const btnPortalAuthToggleMode = document.getElementById('btnPortalAuthToggleMode');
    if (btnPortalAuthToggleMode) btnPortalAuthToggleMode.onclick = function () {
      const em = document.getElementById('portalAuthEmail');
      if (em) portalAuthEmailVal = em.value || '';
      portalAuthMode = portalAuthMode === 'signup' ? 'signin' : 'signup';
      portalAuthError = '';
      if (MODE === 'dashboard') renderDashboard();
    };
    const btnPortalAuthSubmit = document.getElementById('btnPortalAuthSubmit');
    if (btnPortalAuthSubmit) btnPortalAuthSubmit.onclick = function () {
      const emEl = document.getElementById('portalAuthEmail');
      const pwEl = document.getElementById('portalAuthPassword');
      const emailVal = emEl ? String(emEl.value || '').trim() : '';
      const pwVal = pwEl ? String(pwEl.value || '') : '';
      portalAuthEmailVal = emailVal;
      if (!emailVal || emailVal.indexOf('@') < 0 || emailVal.indexOf('.') < 0) { portalAuthError = t('Please enter a valid email address.', 'कृपया सही ईमेल डालें।'); if (MODE === 'dashboard') renderDashboard(); return; }
      if (portalAuthMode === 'signup' && pwVal.length < 6) { portalAuthError = t('Password must be at least 6 characters.', 'पासवर्ड कम से कम 6 अक्षर का होना चाहिए।'); if (MODE === 'dashboard') renderDashboard(); return; }
      if (!pwVal) { portalAuthError = t('Please enter your password.', 'कृपया अपना पासवर्ड डालें।'); if (MODE === 'dashboard') renderDashboard(); return; }
      portalAuthBusy = true; portalAuthError = '';
      if (MODE === 'dashboard') renderDashboard();
      const bridge = window.AndroidBridge || {};
      if (portalAuthMode === 'signup' && bridge.requestEmailPasswordSignUp) bridge.requestEmailPasswordSignUp(emailVal, pwVal);
      else if (bridge.requestEmailPasswordSignIn) bridge.requestEmailPasswordSignIn(emailVal, pwVal);
      else { portalAuthBusy = false; portalAuthError = t('Email sign-in is available inside the Android app.', 'ईमेल साइन इन Android ऐप के अंदर उपलब्ध है।'); if (MODE === 'dashboard') renderDashboard(); }
    };
    const btnPortalAuthForgot = document.getElementById('btnPortalAuthForgot');
    if (btnPortalAuthForgot) btnPortalAuthForgot.onclick = function () {
      const emEl = document.getElementById('portalAuthEmail');
      const emailVal = emEl ? String(emEl.value || '').trim() : '';
      portalAuthEmailVal = emailVal;
      if (!emailVal || emailVal.indexOf('@') < 0 || emailVal.indexOf('.') < 0) { portalAuthError = t('Pehle email address dalo, phir Forgot Password dabao.', 'पहले ईमेल डालो, फिर Forgot Password दबाओ।'); portalAuthNotice = ''; if (MODE === 'dashboard') renderDashboard(); return; }
      portalAuthBusy = true; portalAuthError = ''; portalAuthNotice = '';
      if (MODE === 'dashboard') renderDashboard();
      if (window.AndroidBridge && window.AndroidBridge.sendPasswordResetEmail) window.AndroidBridge.sendPasswordResetEmail(emailVal);
      else { portalAuthBusy = false; portalAuthError = t('Password reset is available inside the Android app.', 'पासवर्ड रीसेट Android ऐप के अंदर उपलब्ध है।'); if (MODE === 'dashboard') renderDashboard(); }
    };
    const portalPhoneSendHandler = function () {
      const phEl = document.getElementById('portalAuthPhone');
      const phoneVal = phEl ? String(phEl.value || '').trim() : '';
      portalPhoneNumberVal = phoneVal;
      const digits = phoneVal.replace(/[^0-9+]/g, '');
      if (digits.length < 10) { portalAuthError = t('Sahi mobile number dalen — jaise +91 98765 43210.', 'सही मोबाइल नंबर डालें — जैसे +91 98765 43210।'); portalAuthNotice = ''; if (MODE === 'dashboard') renderDashboard(); return; }
      portalAuthBusy = true; portalAuthError = ''; portalAuthNotice = '';
      if (MODE === 'dashboard') renderDashboard();
      if (window.AndroidBridge && window.AndroidBridge.requestPhoneSendCode) window.AndroidBridge.requestPhoneSendCode(phoneVal);
      else { portalAuthBusy = false; portalAuthError = t('Mobile OTP is available inside the Android app.', 'मोबाइल OTP Android ऐप के अंदर उपलब्ध है।'); if (MODE === 'dashboard') renderDashboard(); }
    };
    const btnPortalPhoneSend = document.getElementById('btnPortalPhoneSend');
    if (btnPortalPhoneSend) btnPortalPhoneSend.onclick = portalPhoneSendHandler;
    const btnPortalPhoneResend = document.getElementById('btnPortalPhoneResend');
    if (btnPortalPhoneResend) btnPortalPhoneResend.onclick = portalPhoneSendHandler;
    const btnPortalPhoneVerify = document.getElementById('btnPortalPhoneVerify');
    if (btnPortalPhoneVerify) btnPortalPhoneVerify.onclick = function () {
      const codeEl = document.getElementById('portalAuthPhoneCode');
      const codeVal = codeEl ? String(codeEl.value || '').trim() : '';
      if (codeVal.length < 4) { portalAuthError = t('Sahi OTP dalen.', 'सही OTP डालें।'); portalAuthNotice = ''; if (MODE === 'dashboard') renderDashboard(); return; }
      portalAuthBusy = true; portalAuthError = ''; portalAuthNotice = '';
      if (MODE === 'dashboard') renderDashboard();
      if (window.AndroidBridge && window.AndroidBridge.requestPhoneVerifyCode) window.AndroidBridge.requestPhoneVerifyCode(codeVal);
      else { portalAuthBusy = false; portalAuthError = t('Mobile OTP is available inside the Android app.', 'मोबाइल OTP Android ऐप के अंदर उपलब्ध है।'); if (MODE === 'dashboard') renderDashboard(); }
    };
    const btnPortalEmailLink = document.getElementById('btnPortalEmailLink');
    if (btnPortalEmailLink) btnPortalEmailLink.onclick = function () {
      const emEl = document.getElementById('portalAuthEmail');
      const emailVal = emEl ? String(emEl.value || '').trim() : '';
      portalAuthEmailVal = emailVal;
      if (!emailVal || emailVal.indexOf('@') < 0 || emailVal.indexOf('.') < 0) { portalAuthError = t('Please enter a valid email address.', 'कृपया सही ईमेल डालें।'); portalAuthNotice = ''; if (MODE === 'dashboard') renderDashboard(); return; }
      portalAuthBusy = true; portalAuthError = ''; portalAuthNotice = '';
      if (MODE === 'dashboard') renderDashboard();
      if (window.AndroidBridge && window.AndroidBridge.requestEmailLinkSignIn) window.AndroidBridge.requestEmailLinkSignIn(emailVal);
      else { portalAuthBusy = false; portalAuthError = t('Email link is available inside the Android app.', 'ईमेल लिंक Android ऐप के अंदर उपलब्ध है।'); if (MODE === 'dashboard') renderDashboard(); }
    };
    const openPortalLiveSylModal = function () {
      portalLiveSyllabusModalOpen = true;
      if (MODE === 'dashboard') renderDashboard();
    };
    const btnLiveSyl = document.getElementById('btnPortalLiveOpenSyllabus');
    if (btnLiveSyl) btnLiveSyl.onclick = openPortalLiveSylModal;
    const btnMegaSyl = document.getElementById('btnPortalMegaOpenSyllabus');
    if (btnMegaSyl) btnMegaSyl.onclick = openPortalLiveSylModal;
    const closePortalSyl = document.getElementById('btnClosePortalLiveSyl');
    if (closePortalSyl) closePortalSyl.onclick = function () { portalLiveSyllabusModalOpen = false; if (MODE === 'dashboard') renderDashboard(); };
    const cancelPortalSyl = document.getElementById('btnCancelPortalLiveSyl');
    if (cancelPortalSyl) cancelPortalSyl.onclick = function () { portalLiveSyllabusModalOpen = false; if (MODE === 'dashboard') renderDashboard(); };
    const sylBg = document.getElementById('portalLiveSyllabusBackdrop');
    if (sylBg) sylBg.onclick = function (e) { if (e.target === sylBg) { portalLiveSyllabusModalOpen = false; if (MODE === 'dashboard') renderDashboard(); } };
    document.querySelectorAll('[data-p-live-syl-read-sub]').forEach(btn => {
      btn.onclick = function () {
        const sid = this.getAttribute('data-p-live-syl-read-sub') || countdownSubjectId || boardSubId || 'biology';
        const cid = Number(this.getAttribute('data-p-live-syl-read-ch') || 1);
        portalLiveSyllabusModalOpen = false;
        if (window.AndroidBridge && window.AndroidBridge.openChapterNotes) {
          window.AndroidBridge.openChapterNotes(sid, cid);
        }
      };
    });
    const startPortalLiveFromDash = function () {
      portalLiveSyllabusModalOpen = false;
      const ev = portalCommunityState && portalCommunityState.activeLiveEvent;
      let payload;
      if (ev && ev.is_active) {
        dismissPortalLivePopup(ev.id || 'mega');
        portalActiveLiveEventId = ev.id || 'mega';
        payload = buildPortalLiveEventLaunchPayload(ev);
      } else {
        const subId = countdownSubjectId || boardSubId || 'biology';
        const subs = loadSubjectsIndex();
        const subObj = subs.find(s => s.id === subId);
        const subLbl = subObj ? formatSubjectName(subObj) : subId.toUpperCase();
        const is100 = (subId === 'mathematics' || subId === 'hindi' || subId === 'english' || subId === 'urdu');
        const pat = is100 ? '100m' : '70m';
        payload = buildPortalLiveEventLaunchPayload({
          id: 'live-' + subId + '-' + Date.now(),
          title: subLbl + ' Live Mock Test',
          subject_id: subId,
          pattern: pat,
          duration_minutes: 195
        });
      }
      if (window.AndroidBridge && window.AndroidBridge.launchTestFromDashboard) {
        window.AndroidBridge.launchTestFromDashboard(payload);
      } else {
        window.startConfiguredTest(payload);
      }
    };
    const quickLiveBtn = document.getElementById('btnPortalQuickLiveTest');
    if (quickLiveBtn) quickLiveBtn.onclick = startPortalLiveFromDash;
    const startFromSylBtn = document.getElementById('btnStartPortalLiveFromSyl');
    if (startFromSylBtn) startFromSylBtn.onclick = startPortalLiveFromDash;

    const closeXp = document.getElementById('btnClosePortalXp');
    if (closeXp) closeXp.onclick = function () { portalXpModalOpen = false; renderDashboard(); };
    const xpBg = document.getElementById('portalXpBackdrop');
    if (xpBg) xpBg.onclick = function (e) { if (e.target === xpBg) { portalXpModalOpen = false; renderDashboard(); } };
    const xpSyncBtn = document.getElementById('btnPortalXpSyncNow');
    if (xpSyncBtn) xpSyncBtn.onclick = function () {
      syncPortalStudyXp(true);
      triggerCompletionPop(t('⭐ Study XP synced!', '⭐ Study XP सिंक हो गया!'));
      renderDashboard();
    };
    const xpLbBtn = document.getElementById('btnPortalXpOpenLeaderboard');
    if (xpLbBtn) xpLbBtn.onclick = function () {
      portalXpModalOpen = false;
      openPortalLeaderboard('all', '');
    };
    const postLb = document.getElementById('btnPostSubmitOpenLeaderboard');
    if (postLb) postLb.onclick = function () {
      const evId = (activeTest && activeTest.eventId) || portalLastSubmittedEventId || portalActiveLiveEventId || '';
      openPortalLeaderboard(evId ? 'mega' : 'all', evId);
    };
    const closeLb = document.getElementById('btnClosePortalLb');
    if (closeLb) closeLb.onclick = function () { portalLeaderboardOpen = false; if (MODE === 'dashboard') renderDashboard(); else if (activeTest && activeTest.submitted) renderLiveCbt(); };
    const lbBg = document.getElementById('portalLbBackdrop');
    if (lbBg) lbBg.onclick = function (e) { if (e.target === lbBg) { portalLeaderboardOpen = false; if (MODE === 'dashboard') renderDashboard(); else if (activeTest && activeTest.submitted) renderLiveCbt(); } };
    const refLb = document.getElementById('btnRefreshPortalLb');
    if (refLb) refLb.onclick = function () { requestPortalLeaderboard(); if (MODE === 'dashboard') renderDashboard(); else if (activeTest && activeTest.submitted) renderLiveCbt(); };
    const syncXpBtn = document.getElementById('btnPortalSyncXp');
    if (syncXpBtn) syncXpBtn.onclick = function () {
      syncPortalStudyXp(true);
      requestPortalLeaderboard();
      triggerCompletionPop(t('⭐ Study XP synced to leaderboard!', '⭐ आपका Study XP लीडरबोर्ड में सिंक हो गया!'));
      if (MODE === 'dashboard') renderDashboard(); else if (activeTest && activeTest.submitted) renderLiveCbt();
    };
    document.querySelectorAll('[data-p-lb-scope]').forEach(b => {
      b.onclick = function () {
        portalLeaderboardScope = this.getAttribute('data-p-lb-scope') || 'all';
        requestPortalLeaderboard();
        if (MODE === 'dashboard') renderDashboard(); else if (activeTest && activeTest.submitted) renderLiveCbt();
      };
    });
    const distSel = document.getElementById('selectPortalLbDistrict');
    if (distSel) distSel.onchange = function () {
      portalLeaderboardDistrict = this.value || 'all';
      requestPortalLeaderboard();
      if (MODE === 'dashboard') renderDashboard(); else if (activeTest && activeTest.submitted) renderLiveCbt();
    };
    const reopenPopBtn = document.getElementById('btnPortalReopenLivePopup');
    if (reopenPopBtn) reopenPopBtn.onclick = function () { portalLivePopupOpen = true; renderDashboard(); };
    const launchActiveLiveEventDirect = function () {
      const ev = portalCommunityState.activeLiveEvent;
      if (!ev) return;
      dismissPortalLivePopup(ev.id || 'mega');
      portalActiveLiveEventId = ev.id || 'mega';
      const payload = buildPortalLiveEventLaunchPayload(ev);
      if (window.AndroidBridge && window.AndroidBridge.launchTestFromDashboard) {
        window.AndroidBridge.launchTestFromDashboard(payload);
      } else {
        window.startConfiguredTest(payload);
      }
    };
    const joinMega = document.getElementById('btnPortalJoinLiveMega');
    if (joinMega) joinMega.onclick = launchActiveLiveEventDirect;
    const popJoin = document.getElementById('btnPortalLivePopupJoin');
    if (popJoin) popJoin.onclick = launchActiveLiveEventDirect;
    const popLater = document.getElementById('btnPortalLivePopupLater');
    if (popLater) popLater.onclick = function () {
      const ev = portalCommunityState.activeLiveEvent;
      dismissPortalLivePopup(ev && ev.id);
      renderDashboard();
    };
    const popBg = document.getElementById('portalLivePopupBackdrop');
    if (popBg) popBg.onclick = function (e) {
      if (e.target === popBg) {
        const ev = portalCommunityState.activeLiveEvent;
        dismissPortalLivePopup(ev && ev.id);
        renderDashboard();
      }
    };
    const endLiveFn = function () {
      portalLivePopupOpen = false;
      if (portalCommunityState) portalCommunityState.activeLiveEvent = null;
      if (window.AndroidBridge && typeof window.AndroidBridge.closeActiveLiveTest === 'function') {
        window.AndroidBridge.closeActiveLiveTest();
      }
      renderDashboard();
    };
    const popEnd = document.getElementById('btnPortalLivePopupEndLive');
    if (popEnd) popEnd.onclick = endLiveFn;
    const bannerEnd = document.getElementById('btnPortalEndLiveMega');
    if (bannerEnd) bannerEnd.onclick = endLiveFn;
    const liveRank = document.getElementById('btnPortalLiveMegaRank');
    if (liveRank) liveRank.onclick = function () {
      const ev = portalCommunityState.activeLiveEvent;
      openPortalLeaderboard('mega', ev ? ev.id : '');
    };
    document.querySelectorAll('[data-p-launch-mod]').forEach(b => {
      b.onclick = function () {
        const id = this.getAttribute('data-p-launch-mod');
        const mod = (portalCommunityState.modularTests || []).find(m => m.id === id);
        if (!mod) return;
        portalActiveLiveEventId = '';
        const payload = JSON.stringify({
          type: 'custom',
          eventId: '',
          modeTag: 'practice',
          modeLabel: 'Modular Test',
          subjectId: mod.subject_id || 'biology',
          chapterIds: String(mod.chapters_csv || '').split(',').map(x => Number(x.trim())).filter(n => n > 0),
          mcqCount: Number(mod.question_count || 35),
          shortCount: 0,
          longCount: 0,
          durationMin: Number(mod.duration_minutes || 45),
          title: mod.title || 'Modular Test',
          questionCount: Number(mod.question_count || 35),
          officialPattern: false,
          difficulty: 'board',
          practiceMode: 'timed',
          directExam: true,
          returnToDashboard: true
        });
        if (window.AndroidBridge && window.AndroidBridge.launchTestFromDashboard) {
          window.AndroidBridge.launchTestFromDashboard(payload);
        } else {
          window.startConfiguredTest(payload);
        }
      };
    });
  }

  const portalOnboardingDraft = {
    studentName: (function () {
      try {
        if (window.AndroidBridge && window.AndroidBridge.getStudentName) {
          return window.AndroidBridge.getStudentName() || 'Student';
        }
      } catch (_e) {}
      return 'Student';
    })(),
    studentDistrict: (function () {
      try {
        if (window.AndroidBridge && window.AndroidBridge.getStudentIdentityJson) {
          return JSON.parse(window.AndroidBridge.getStudentIdentityJson()).district || 'Patna';
        }
      } catch (_e) {}
      return 'Patna';
    })(),
    studentAvatar: portalStudentAvatar,
    studyMedium: studyMedium === 'en' ? 'en' : 'hi',
    enabledSubjects: ['biology', 'physics', 'chemistry', 'mathematics', 'english', 'hindi'],
    themeMode: document.documentElement.getAttribute('data-theme') || 'light',
    dailyTargetGoal: targetDailyGoal || 10,
    cardsGoal: portalTargetPlan.cardsGoal || 5,
    chaptersGoal: portalTargetPlan.chaptersGoal || 1,
    goalCategory: 'board',
    board: 'BSEB',
    classLevel: '12',
    aiModelTier: portalAiModelStatus.modelTier
  };
  refreshPortalAiModelStatusFromBridge();

  function loadPortalSeenHistory() {
    try {
      const raw = localStorage.getItem(PORTAL_SEEN_KEY);
      const p = raw ? JSON.parse(raw) : {};
      return p && typeof p === 'object' ? p : {};
    } catch (_e) { return {}; }
  }
  let portalSeenHistory = loadPortalSeenHistory();
  function savePortalSeenHistory() {
    try {
      const entries = Object.entries(portalSeenHistory);
      const trimmed = entries.length > 1800
        ? Object.fromEntries(entries.sort((a, b) => b[1] - a[1]).slice(0, 1500))
        : portalSeenHistory;
      localStorage.setItem(PORTAL_SEEN_KEY, JSON.stringify(trimmed));
    } catch (_e) {}
  }
  function recordSeenPortal(scopeKey, itemId) {
    if (!itemId) return;
    portalSeenHistory[`${scopeKey}::${itemId}`] = Date.now();
    savePortalSeenHistory();
  }
  function recordSeenBatchPortal(scopeKey, ids) {
    const now = Date.now();
    (ids || []).forEach((id, i) => {
      if (id) portalSeenHistory[`${scopeKey}::${id}`] = now + i;
    });
    savePortalSeenHistory();
  }
  function getSeenTsPortal(scopeKey, itemId) {
    return Number(portalSeenHistory[`${scopeKey}::${itemId}`] || 0);
  }
  function sortByAntiRepetitionPortal(items, scopeKey, getId, shuffleSeed) {
    const unseen = [];
    const seen = [];
    (items || []).forEach(it => {
      const ts = getSeenTsPortal(scopeKey, getId(it));
      if (ts === 0) unseen.push(it);
      else seen.push({ it, ts });
    });
    const orderedUnseen = shuffleSeed > 0 ? seededShuffle(unseen, shuffleSeed) : unseen;
    seen.sort((a, b) => a.ts - b.ts);
    return { ordered: orderedUnseen.concat(seen.map(s => s.it)), unseenCount: unseen.length };
  }
  function resetSeenHistoryPortal(prefix) {
    Object.keys(portalSeenHistory).forEach(k => {
      if (k.indexOf(prefix) === 0) delete portalSeenHistory[k];
    });
    savePortalSeenHistory();
  }
  function classifyMcqLayerPortal(m) {
    if (m && (m.layer === 1 || m.layer === 2 || m.layer === 3 || m.layer === 4)) return m.layer;
    const src = String((m && (m._source || m.source)) || '').toLowerCase();
    const diff = String((m && (m._difficulty || m.difficulty)) || '').toLowerCase();
    const qText = `${(m && m.question) || ''} ${(m && m.questionEn) || ''}`.toLowerCase();
    const yr = String((m && m.year) || '');
    if (diff.includes('hard') || diff.includes('hots') || src.includes('hots') || /assertion|अभिकथन|calculate|गणना|numerical|evaluate|ज्ञात करें/.test(qText)) return 4;
    if (diff === 'vvi' || src === 'expected2027' || src === 'pyq' || (m && m.variants && m.variants.length > 0) || yr.split(',').length >= 2 || /202[1-7]/.test(yr)) return 3;
    if (diff === 'easy' || diff === 'foundation' || /si\s*(unit|मात्रक)|मात्रक|इकाई|definition|परिभाषा|कहलाता है|is called|formula|सूत्र/.test(qText)) return 1;
    return 2;
  }

  function buildMultiChapterFlashcards(subjectId, chapters, topicFilter) {
    const useEn = useEnglishFor(subjectId);
    const all = [];
    const seenFronts = new Set();
    const pushCard = (c) => {
      const key = `${c.chapterId || 0}::${String(c.front || '').trim().toLowerCase().slice(0, 72)}`;
      if (!c.front || !c.back || seenFronts.has(key)) return;
      seenFronts.add(key);
      all.push(c);
    };

    const activeChIdSet = new Set((chapters || []).map(ch => Number(ch.id)));
    const extraBank = loadPracticeExtraBank(subjectId);

    if (subjectId === 'biology' && qrBioDefsOnly) {
      (Array.isArray(extraBank.bioDefinitions) ? extraBank.bioDefinitions : []).forEach(bd => {
        if (activeChIdSet.size && bd.chapterId && !activeChIdSet.has(Number(bd.chapterId))) return;
        pushCard({
          id: bd.id,
          tag: `🧬 ${useEn ? 'Bio NCERT Term' : 'जीव विज्ञान NCERT परिभाषा'}${bd.chapterId ? ` · Ch ${bd.chapterId}` : ''}${bd.topicCode ? ` (${bd.topicCode})` : ''}`,
          front: useEn && bd.frontEn ? bd.frontEn : bd.frontHi,
          back: useEn && bd.backEn ? bd.backEn : bd.backHi,
          chapterId: Number(bd.chapterId || 1),
          topic: (useEn ? bd.topicEn : bd.topicHi) || bd.topicHi || '',
          isBioDef: true
        });
      });
      (chapters || []).forEach(ch => {
        (ch.definitions || []).forEach((d, i) => {
          if (!d || !d.term || !d.definition) return;
          pushCard({
            id: `bio_def_c${ch.id}_${i}`,
            tag: `🧬 Ch ${ch.id} · ${useEn ? 'NCERT Definition' : 'NCERT परिभाषा'}`,
            front: useEn && d.englishTerm ? `${d.englishTerm} (${d.term})` : (d.englishTerm ? `${d.term} (${d.englishTerm})` : d.term),
            back: d.definition,
            chapterId: ch.id,
            topic: inferTopicForText(ch, `${d.term} ${d.definition}`, useEn),
            isBioDef: true
          });
        });
      });
    } else {
      const customCards = loadCustomFlashcardsPortal().filter(fc => fc.subjectId === subjectId && (!activeChIdSet.size || activeChIdSet.has(Number(fc.chapterId))));
      customCards.forEach(fc => {
        pushCard({
          id: fc.id,
          tag: fc.tag || '📷 Snap Card',
          front: fc.front,
          back: fc.back,
          chapterId: Number(fc.chapterId || 1),
          topic: 'Personal Snap Card',
          isCustomSnap: true
        });
      });
      if (extraBank && Array.isArray(extraBank.flashcards)) {
        extraBank.flashcards.forEach(bf => {
          if (activeChIdSet.size && bf.chapterId && !activeChIdSet.has(Number(bf.chapterId))) return;
          const isDef = bf.kind === 'definition' || bf.kind === 'bio_definition';
          pushCard({
            id: bf.id,
            tag: `${bf.chapterId ? `Ch ${bf.chapterId} · ` : ''}${isDef ? (useEn ? 'NCERT Definition' : 'NCERT परिभाषा') : (useEn ? 'NCERT Concept' : 'NCERT अवधारणा')}${bf.topicCode ? ` (${bf.topicCode})` : ''}`,
            front: useEn && bf.frontEn ? bf.frontEn : bf.frontHi,
            back: useEn && bf.backEn ? bf.backEn : bf.backHi,
            chapterId: Number(bf.chapterId || 1),
            topic: (useEn ? bf.topicEn : bf.topicHi) || bf.topicHi || '',
            isBioDef: subjectId === 'biology' && isDef
          });
        });
      }
      (chapters || []).forEach(ch => {
        const list = buildChapterFlashcards(subjectId, ch);
        list.forEach(card => {
          const topic = inferTopicForText(ch, `${card.front} ${card.back}`, useEn);
          pushCard(Object.assign({}, card, { chapterId: ch.id, topic: topic }));
        });
      });
    }

    const scoped = (qrSelectedTopicIds.size > 0 || qrSelectedSubTopicIds.size > 0)
      ? filterItemsByTopicScopePortal(all, c => `${c.tag || ''} ${c.front || ''} ${c.back || ''} ${c.topic || ''}`, c => c.chapterId, subjectId, qrSelectedTopicIds, qrSelectedSubTopicIds, 3)
      : all;
    const topicFiltered = topicFilter
      ? scoped.filter(c => String(c.topic || '').toLowerCase() === String(topicFilter).toLowerCase())
      : scoped;
    let result = topicFiltered.length ? topicFiltered : scoped;

    const sq = String(qrFcSearch || '').trim().toLowerCase();
    if (sq) {
      result = result.filter(c =>
        String(c.front || '').toLowerCase().includes(sq) ||
        String(c.back || '').toLowerCase().includes(sq) ||
        String(c.tag || '').toLowerCase().includes(sq) ||
        String(c.topic || '').toLowerCase().includes(sq)
      );
    }
    const fcScope = `fc_${subjectId}`;
    if (qrFcFilter === 'unseen') {
      result = result.filter(c => getSeenTsPortal(fcScope, c.id) === 0 && !quickRev.cardMastery[c.id]);
    } else if (qrFcFilter === 'revise') {
      result = result.filter(c => quickRev.cardMastery[c.id] && quickRev.cardMastery[c.id].status === 'revise');
    } else if (qrFcFilter === 'known') {
      result = result.filter(c => quickRev.cardMastery[c.id] && quickRev.cardMastery[c.id].status === 'known');
    }

    const ordered = sortByAntiRepetitionPortal(result, fcScope, c => c.id, qrFcShuffleSeed).ordered;
    const priority = (card) => {
      const st = quickRev.cardMastery[card.id];
      const ts = getSeenTsPortal(fcScope, card.id);
      if (st && st.status === 'revise') return 0;
      if (ts === 0 && !st) return 1;
      if (!st) return 2;
      return 3;
    };
    return ordered.sort((a, b) => priority(a) - priority(b));
  }

  function buildMultiChapterOneLiners(subjectId, chapters) {
    const out = [];
    (chapters || []).forEach(ch => {
      const list = buildOneLiners(subjectId, ch);
      list.forEach(item => out.push(item));
    });
    if (qrSelectedTopicIds.size > 0 || qrSelectedSubTopicIds.size > 0) {
      return filterItemsByTopicScopePortal(out, it => `${it.tag || ''} ${it.lead || ''} ${it.detail || ''}`, () => undefined, subjectId, qrSelectedTopicIds, qrSelectedSubTopicIds, 4);
    }
    return out;
  }

  function buildTrueFalseItems(subjectId, chapters, topicFilter) {
    const useEn = useEnglishFor(subjectId);
    const items = [];
    (chapters || []).forEach(ch => {
      (ch.mcqs || []).slice(0, 10).forEach((m, i) => {
        const q = mcqQuestionText(m, useEn);
        const opts = mcqOptionsList(m, useEn);
        const ci = Number(m.correctIndex) || 0;
        const correctOpt = opts[ci] || '';
        if (!q || !correctOpt) return;
        const makeTrue = (i + ch.id) % 2 === 0;
        const wrongOpt = opts.find((_, idx) => idx !== ci) || correctOpt;
        const shownOpt = makeTrue ? correctOpt : wrongOpt;
        const topic = inferTopicForText(ch, q, useEn);
        items.push({
          id: `tf_${subjectId}_${ch.id}_${i}`,
          chapterId: ch.id,
          topic: topic,
          statement: `${q} → ${shownOpt}`,
          isTrue: makeTrue || shownOpt === correctOpt,
          answerText: correctOpt,
          explanation: mcqExplanationText(m, useEn)
        });
      });
    });
    const scoped = (qrSelectedTopicIds.size > 0 || qrSelectedSubTopicIds.size > 0)
      ? filterItemsByTopicScopePortal(items, x => `${x.topic || ''} ${x.statement || ''} ${x.explanation || ''}`, x => x.chapterId, subjectId, qrSelectedTopicIds, qrSelectedSubTopicIds, 3)
      : items;
    const filtered = topicFilter
      ? scoped.filter(x => String(x.topic || '').toLowerCase() === String(topicFilter).toLowerCase())
      : scoped;
    return filtered.length ? filtered : scoped;
  }

  function buildFillBlankItems(subjectId, chapters, topicFilter) {
    const useEn = useEnglishFor(subjectId);
    const items = [];
    const distractorPool = [];
    (chapters || []).forEach(ch => {
      (ch.mcqs || []).forEach(m => {
        mcqOptionsList(m, useEn).forEach(opt => {
          const c = String(opt || '').trim();
          if (c && c.length >= 2 && c.length <= 72 && !distractorPool.includes(c)) distractorPool.push(c);
        });
      });
      (ch.definitions || []).forEach(d => {
        const tm = String((useEn && d.englishTerm) ? d.englishTerm : d.term || '').trim();
        if (tm && tm.length >= 2 && tm.length <= 60 && !distractorPool.includes(tm)) distractorPool.push(tm);
      });
    });
    const makeChoices = (ans, seedBase, preferredOpts) => {
      const cleanAns = String(ans || '').trim();
      const chosen = [cleanAns];
      const seen = new Set([cleanAns.toLowerCase()]);
      const addCand = (cand) => {
        const s = String(cand || '').trim();
        if (!s || seen.has(s.toLowerCase())) return;
        seen.add(s.toLowerCase());
        chosen.push(s);
      };
      if (Array.isArray(preferredOpts)) {
        preferredOpts.forEach(o => { if (chosen.length < 4) addCand(o); });
      }
      const shuffledPool = seededShuffle(distractorPool, seedBase);
      for (let pi = 0; pi < shuffledPool.length && chosen.length < 4; pi++) {
        addCand(shuffledPool[pi]);
      }
      return seededShuffle(chosen, seedBase + 19);
    };
    (chapters || []).forEach(ch => {
      const facts = (useEn && Array.isArray(ch.importantFactsEn) && ch.importantFactsEn.length)
        ? ch.importantFactsEn
        : (Array.isArray(ch.importantFacts) ? ch.importantFacts : []);
      facts.slice(0, 8).forEach((f, i) => {
        const raw = String(f || '').trim();
        if (raw.length < 12) return;
        const sep = raw.indexOf(':') > 2 && raw.indexOf(':') < 55 ? raw.indexOf(':') : (raw.indexOf('=') > 1 && raw.indexOf('=') < 45 ? raw.indexOf('=') : -1);
        let prompt = '';
        let blank = '';
        if (sep > 0) {
          prompt = raw.slice(0, sep + 1) + ' ________';
          blank = raw.slice(sep + 1).trim();
        } else {
          const words = raw.split(/\s+/);
          if (words.length < 4) return;
          const targetIdx = Math.max(1, Math.min(words.length - 1, Math.floor(words.length * 0.6)));
          blank = words[targetIdx];
          const masked = words.slice();
          masked[targetIdx] = '________';
          prompt = masked.join(' ');
        }
        if (!blank) return;
        const tp = inferTopicForText(ch, raw, useEn);
        items.push({
          id: `fb_${subjectId}_${ch.id}_f${i}`,
          chapterId: ch.id,
          topic: tp,
          prompt: prompt,
          answer: blank,
          choices: makeChoices(blank, ch.id * 97 + i * 31 + 7, null),
          hint: `NCERT Ch ${ch.id} · ${tp}`,
          fullText: raw
        });
      });
      (ch.mcqs || []).slice(0, 6).forEach((m, i) => {
        const q = mcqQuestionText(m, useEn);
        const opts = mcqOptionsList(m, useEn);
        const ans = opts[Number(m.correctIndex) || 0] || '';
        if (!q || !ans) return;
        const tp = inferTopicForText(ch, q, useEn);
        items.push({
          id: `fb_${subjectId}_${ch.id}_m${i}`,
          chapterId: ch.id,
          topic: tp,
          prompt: `${q} → ________`,
          answer: ans,
          choices: makeChoices(ans, ch.id * 113 + i * 29 + 13, opts),
          hint: mcqExplanationText(m, useEn) || `NCERT Ch ${ch.id} · ${tp}`,
          fullText: `${q} → ${ans}`
        });
      });
    });
    const scoped = (qrSelectedTopicIds.size > 0 || qrSelectedSubTopicIds.size > 0)
      ? filterItemsByTopicScopePortal(items, x => `${x.topic || ''} ${x.prompt || ''} ${x.answer || ''} ${x.fullText || ''}`, x => x.chapterId, subjectId, qrSelectedTopicIds, qrSelectedSubTopicIds, 3)
      : items;
    const filtered = topicFilter
      ? scoped.filter(x => String(x.topic || '').toLowerCase() === String(topicFilter).toLowerCase())
      : scoped;
    return filtered.length ? filtered : scoped;
  }

  function startQrAutoPlay(totalItems, streamRef) {
    stopQrAutoPlay();
    if (totalItems <= 1) return;
    qrAutoPlayRunning = true;
    if (qrAutoPlayAudio && streamRef && streamRef[qrAutoPlayIdx]) {
      speakAutoPlayItem(streamRef[qrAutoPlayIdx], qrSubjectId);
    }
    qrAutoPlayTimer = setInterval(function () {
      if (!qrAutoPlayRunning || MODE !== 'revision' || qrMode !== 'autoplay') {
        stopQrAutoPlay();
        stopSpeechReadAloud();
        return;
      }
      qrAutoPlayIdx = (qrAutoPlayIdx + 1) % totalItems;
      renderRevisionView();
      if (qrAutoPlayAudio && streamRef && streamRef[qrAutoPlayIdx]) {
        speakAutoPlayItem(streamRef[qrAutoPlayIdx], qrSubjectId);
      }
    }, qrAutoPlaySpeedMs);
  }

  function buildMatchPairs(subjectId, chaptersOrCh) {
    const chapters = Array.isArray(chaptersOrCh) ? chaptersOrCh : (chaptersOrCh ? [chaptersOrCh] : []);
    if (!chapters.length) return [];
    const useEn = useEnglishFor(subjectId);
    const pairs = [];
    const seen = new Set();
    const addPair = (id, left, right) => {
      const normId = String(id == null ? '' : id).trim();
      const l = String(left || '').trim();
      const r = String(right || '').trim();
      if (!normId || !l || !r || l === r || seen.has(l.toLowerCase())) return;
      seen.add(l.toLowerCase());
      pairs.push({
        id: normId,
        left: l.length > 72 ? l.slice(0, 69) + '…' : l,
        right: r.length > 78 ? r.slice(0, 75) + '…' : r
      });
    };
    chapters.forEach(chapter => {
      if (!useEn && Array.isArray(chapter.definitions)) {
        chapter.definitions.forEach((d, i) => {
          if (d && d.term && d.definition) addPair(`def_${chapter.id}_${i}`, d.term, d.definition);
        });
      }
      const tbl = (useEn && chapter.tableEn) ? chapter.tableEn : chapter.table;
      if (tbl && Array.isArray(tbl.rows)) {
        tbl.rows.forEach((row, i) => {
          if (row && row.length >= 2) addPair(`tbl_${chapter.id}_${i}`, row[0], row[1]);
        });
      }
      const facts = (useEn && Array.isArray(chapter.importantFactsEn) && chapter.importantFactsEn.length)
        ? chapter.importantFactsEn
        : (Array.isArray(chapter.importantFacts) ? chapter.importantFacts : []);
      facts.forEach((f, i) => {
        const txt = String(f || '');
        const sep = txt.indexOf(':') > 2 && txt.indexOf(':') < 55 ? txt.indexOf(':') : txt.indexOf('—');
        if (sep > 2 && sep < 55) addPair(`fact_${chapter.id}_${i}`, txt.slice(0, sep), txt.slice(sep + 1));
      });
      (chapter.mcqs || []).slice(0, 10).forEach((m, i) => {
        const opts = mcqOptionsList(m, useEn);
        const ans = opts[Number(m.correctIndex) || 0] || '';
        if (ans) addPair(`mcq_${chapter.id}_${i}`, mcqQuestionText(m, useEn), ans);
      });
    });
    if (qrSelectedTopicIds.size > 0 || qrSelectedSubTopicIds.size > 0) {
      return filterItemsByTopicScopePortal(pairs, p => `${p.left || ''} ${p.right || ''}`, () => undefined, subjectId, qrSelectedTopicIds, qrSelectedSubTopicIds, 5);
    }
    return pairs;
  }

  function ensureMatchRound(subjectId, chaptersOrCh, forceNew) {
    const chapters = Array.isArray(chaptersOrCh) ? chaptersOrCh : (chaptersOrCh ? [chaptersOrCh] : []);
    const idsKey = chapters.map(c => c.id).join(',') + '_' + Array.from(qrSelectedTopicIds).sort().join('.') + '_' + Array.from(qrSelectedSubTopicIds).sort().join('.');
    const key = `${subjectId}_${idsKey}_${studyMedium}`;
    if (!forceNew && qrMatch && qrMatch.key === key) return qrMatch;
    const allPairs = buildMatchPairs(subjectId, chapters);
    if (allPairs.length < 2) {
      qrMatch = null;
      return null;
    }
    const seed = Date.now();
    const picked = seededShuffle(allPairs, seed).slice(0, Math.min(5, allPairs.length));
    qrMatch = {
      key: key,
      leftItems: picked.map(p => ({ id: String(p.id).trim(), text: p.left })),
      rightItems: seededShuffle(picked.map(p => ({ id: String(p.id).trim(), text: p.right })), seed + 37),
      selectedLeft: null,
      selectedRight: null,
      matchedIds: [],
      wrongPair: null,
      attempts: 0
    };
    return qrMatch;
  }

  // ==================== THEME-AWARE BOTTOM-SHEET PICKER ====================
  function openSheetPicker(target) {
    const subs = loadSubjectsIndex();
    const subOpts = subs.map(s => ({
      value: s.id,
      label: formatSubjectName(s),
      sublabel: `${(s.units || []).length} ${t('Units', 'इकाई')} · ${(s.chapterSummaries || []).length} ${t('Chapters', 'अध्याय')}`
    }));

    if (target === 'dashBoardSubject') {
      sheetPicker = { target, title: t('Select Board Subject', 'बोर्ड विषय चुनें'), searchable: false, searchQuery: '', selectedValue: boardSubId, options: subOpts };
    } else if (target === 'dashBoardYear') {
      const allPapers = loadModelPapers().filter(p => isSubjectEnabled(p.subjectId) && p.subjectId === boardSubId);
      const yrs = allPapers.length ? allPapers.map(p => p.year) : [2027, 2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018];
      sheetPicker = {
        target,
        title: t('Official BSEB Year', 'आधिकारिक BSEB वर्ष'),
        searchable: false,
        searchQuery: '',
        selectedValue: String(boardModelYear),
        options: yrs.map(y => ({ value: String(y), label: `BSEB ${y} ${t('Model Set', 'मॉडल सेट')}` }))
      };
    } else if (target === 'dashBuilderSubject') {
      sheetPicker = { target, title: t('Custom Test Subject', 'कस्टम टेस्ट विषय'), searchable: false, searchQuery: '', selectedValue: builderSubjectId, options: subOpts };
    } else if (target === 'qrSubject') {
      sheetPicker = { target, title: t('Revision Subject', 'रिवीज़न विषय'), searchable: false, searchQuery: '', selectedValue: qrSubjectId, options: subOpts };
    } else if (target === 'qrChapter') {
      const sub = subjectSummaryById(qrSubjectId) || subs[0];
      const sid = sub ? sub.id : qrSubjectId;
      const activeIds = getQrActiveChapterIds(sub);
      const expanded = expandHierarchyDraftPortal(sid, activeIds, qrSelectedTopicIds, qrSelectedSubTopicIds);
      const expUnits = new Set(qrExpandedUnits);
      ((sub && sub.units) || []).forEach(u => {
        if ((u.chapterIds || []).some(cid => expanded.chSet.has(cid))) expUnits.add(u.id);
      });
      if (expUnits.size === 0 && sub && Array.isArray(sub.units) && sub.units[0]) {
        expUnits.add(sub.units[0].id);
      }
      sheetPicker = {
        target: 'qrHierarchy',
        mode: 'hierarchy',
        subjectId: sid,
        title: t('Units · Chapters · Topics · Sub-Topics', 'इकाई · अध्याय · टॉपिक · सब-टॉपिक'),
        searchable: true,
        searchQuery: '',
        draftSelected: expanded.chSet,
        draftTopics: expanded.tSet,
        draftSubTopics: expanded.sSet,
        expandedUnits: expUnits,
        expandedChapters: new Set(qrExpandedChapters.size > 0 ? qrExpandedChapters : Array.from(expanded.chSet).slice(0, 1)),
        expandedTopics: new Set(qrExpandedTopics)
      };
    } else if (target === 'testsHierarchy') {
      const sub = subjectSummaryById(testHubSubjectId) || subs[0];
      const sid = sub ? sub.id : testHubSubjectId;
      const expanded = expandHierarchyDraftPortal(sid, testHubSelectedChapters, testHubSelectedTopicIds, testHubSelectedSubTopicIds);
      const expUnits = new Set(testHubExpandedUnits);
      ((sub && sub.units) || []).forEach(u => {
        if ((u.chapterIds || []).some(cid => expanded.chSet.has(cid))) expUnits.add(u.id);
      });
      if (expUnits.size === 0 && sub && Array.isArray(sub.units) && sub.units[0]) {
        expUnits.add(sub.units[0].id);
      }
      sheetPicker = {
        target: 'testsHierarchy',
        mode: 'hierarchy',
        subjectId: sid,
        title: t('Units · Chapters · Topics · Sub-Topics', 'इकाई · अध्याय · टॉपिक · सब-टॉपिक'),
        searchable: true,
        searchQuery: '',
        draftSelected: expanded.chSet,
        draftTopics: expanded.tSet,
        draftSubTopics: expanded.sSet,
        expandedUnits: expUnits,
        expandedChapters: new Set(Array.from(expanded.chSet).slice(0, 1)),
        expandedTopics: new Set()
      };
    } else if (target === 'filterSubSel') {
      sheetPicker = {
        target,
        title: t('Filter by Subject', 'विषय फ़िल्टर'),
        searchable: false,
        searchQuery: '',
        selectedValue: filterSubject,
        options: [{ value: 'all', label: t('All Active Subjects', 'सभी सक्रिय विषय') }].concat(subOpts)
      };
    } else if (target === 'filterYearSel') {
      sheetPicker = {
        target,
        title: t('Filter by Year', 'वर्ष फ़िल्टर'),
        searchable: false,
        searchQuery: '',
        selectedValue: String(filterYear),
        options: [{ value: 'all', label: t('All Years (2018–2027)', 'सभी वर्ष (2018–2027)') }].concat(
          [2027, 2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018].map(y => ({ value: String(y), label: `BSEB ${y}` }))
        )
      };
    } else if (target === 'launchModeSel') {
      sheetPicker = {
        target,
        title: t('Practice Launch Mode', 'अभ्यास मोड चुनें'),
        searchable: false,
        searchQuery: '',
        selectedValue: launchPracticeMode,
        options: [
          { value: 'timed', label: `⏱ ${t('Timed Exam Mode', 'टाइम्ड परीक्षा मोड')}`, sublabel: t('Real BSEB countdown & final score', 'वास्तविक बोर्ड टाइमर और अंतिम स्कोर') },
          { value: 'instant', label: `⚡ ${t('Instant Feedback Mode', 'तुरंत उत्तर अभ्यास')}`, sublabel: t('Immediate answer & explanation per question', 'प्रत्येक प्रश्न के तुरंत बाद सही उत्तर') }
        ]
      };
    } else if (target === 'pyqSubSel') {
      sheetPicker = { target, title: t('PYQ Test Subject', 'PYQ टेस्ट विषय'), searchable: false, searchQuery: '', selectedValue: pyqSubjectId, options: subOpts };
    } else if (target === 'pyqModeSel') {
      sheetPicker = {
        target,
        title: t('PYQ Scope', 'PYQ दायरा'),
        searchable: false,
        searchQuery: '',
        selectedValue: pyqChapterMode,
        options: [
          { value: 'full', label: t('Full Syllabus 2011–2026 PYQs', 'पूर्ण पाठ्यक्रम 2011–2026 PYQ') },
          { value: 'specific', label: t('Selected Chapters Only', 'केवल चयनित अध्याय') }
        ]
      };
    } else if (target === 'pyqTimerSel') {
      sheetPicker = {
        target,
        title: t('CBT Timer Duration', 'CBT टाइमर अवधि'),
        searchable: false,
        searchQuery: '',
        selectedValue: String(pyqTimerMin),
        options: [
          { value: '30', label: `30 Min (${t('Quick Sprint', 'त्वरित स्प्रिंट')})` },
          { value: '60', label: `60 Min (${t('Chapter Mastery', 'अध्याय अभ्यास')})` },
          { value: '120', label: `120 Min (${t('Half-Syllabus', 'अर्ध-पाठ्यक्रम')})` },
          { value: '195', label: `195 Min (${t('Full Board 3h 15m', 'पूर्ण बोर्ड 3 घंटे 15 मिनट')})` }
        ]
      };
    }
    renderActivePortalMode();
  }

  function applySheetChoice(target, val) {
    sheetPicker = null;
    if (target === 'dashBoardSubject') {
      boardSubId = val;
    } else if (target === 'dashBoardYear') {
      boardModelYear = val;
    } else if (target === 'dashBuilderSubject') {
      builderSubjectId = val;
      builderSelectedChapters.clear();
      builderChapterSearch = '';
      const bp = getBoardBlueprint(builderSubjectId);
      builderMcqCount = bp.mcqTotal;
      builderShortCount = bp.shortTotal;
      builderLongCount = bp.longTotal;
      builderDurationMin = bp.durationMin;
    } else if (target === 'qrSubject') {
      stopQrAutoPlay();
      stopSpeechReadAloud();
      stopQrSprintTimer();
      qrSubjectId = val;
      const sub = subjectSummaryById(qrSubjectId);
      qrChapterId = (sub && sub.chapterSummaries && sub.chapterSummaries[0]) ? sub.chapterSummaries[0].id : 1;
      qrSelectedChapters.clear();
      qrSelectedTopicIds.clear();
      qrSelectedSubTopicIds.clear();
      qrExpandedUnits.clear();
      qrExpandedChapters.clear();
      qrExpandedTopics.clear();
      qrTopicFilter = '';
      qrCardIdx = 0;
      qrCardFlipped = false;
      qrAutoPlayIdx = 0;
      qrTfIdx = 0;
      qrTfAnswers = {};
      qrFillIdx = 0;
      qrFillAnswers = {};
      qrFillRevealed = {};
      qrFillGraded = {};
      qrSprint = null;
      qrMatch = null;
    } else if (target === 'qrChapter') {
      stopQrAutoPlay();
      stopSpeechReadAloud();
      qrChapterId = Number(val || 1);
      qrSelectedChapters = new Set([qrChapterId]);
      qrSelectedTopicIds.clear();
      qrSelectedSubTopicIds.clear();
      qrTopicFilter = '';
      qrCardIdx = 0;
      qrCardFlipped = false;
      qrAutoPlayIdx = 0;
      qrTfIdx = 0;
      qrFillIdx = 0;
      qrMatch = null;
    } else if (target === 'filterSubSel') {
      filterSubject = val;
    } else if (target === 'filterYearSel') {
      filterYear = val;
    } else if (target === 'launchModeSel') {
      launchPracticeMode = val;
    } else if (target === 'pyqSubSel') {
      pyqSubjectId = val;
      pyqSelectedChapters.clear();
    } else if (target === 'pyqModeSel') {
      pyqChapterMode = val;
    } else if (target === 'pyqTimerSel') {
      pyqTimerMin = Number(val || 60);
    }
    renderActivePortalMode();
  }

  function renderBottomSheetHtml() {
    if (!sheetPicker) return '';
    if (sheetPicker.mode === 'hierarchy' && (sheetPicker.target === 'qrHierarchy' || sheetPicker.target === 'testsHierarchy')) {
      const targetSubId = sheetPicker.subjectId || (sheetPicker.target === 'testsHierarchy' ? testHubSubjectId : qrSubjectId);
      const sub = subjectSummaryById(targetSubId) || loadSubjectsIndex()[0];
      const isUr = targetSubId === 'urdu';
      const useEn = useEnglishFor(targetSubId);
      const draft = sheetPicker.draftSelected || new Set();
      const draftTopics = sheetPicker.draftTopics || new Set();
      const draftSubs = sheetPicker.draftSubTopics || new Set();
      const expUnits = sheetPicker.expandedUnits || qrExpandedUnits;
      const expChs = sheetPicker.expandedChapters || new Set();
      const expTopics = sheetPicker.expandedTopics || new Set();
      const units = (sub && sub.units) || [];
      const chSums = (sub && sub.chapterSummaries) || [];
      const sq = (sheetPicker.searchQuery || '').trim().toLowerCase();

      const treeStates = computeTreeSelectionStatesPortal(targetSubId, units, draft, draftTopics, draftSubs);
      let selUnitCount = 0;
      units.forEach(u => {
        const us = treeStates.units.get(u.id);
        if (us && (us.checked || us.indeterminate)) selUnitCount += 1;
      });
      const hasAnySel = draft.size > 0 || draftTopics.size > 0 || draftSubs.size > 0;
      const applyCount = draftSubs.size > 0 ? draftSubs.size : (draftTopics.size > 0 ? draftTopics.size : draft.size);

      return `
        <div class="bs-backdrop" id="bsBackdrop">
          <div class="bs-sheet" role="dialog" aria-label="${esc(sheetPicker.title)}">
            <div class="bs-handle"></div>
            <div class="bs-header">
              <div class="bs-title">${esc(sheetPicker.title)}</div>
              <button type="button" class="btn btn-sm" id="btnCloseBs">✕</button>
            </div>
            <div class="bs-scope-summary">
              <span class="scope-count-badge">${selUnitCount} ${t('Units', 'इकाई')}</span>
              <span class="scope-count-badge">${draft.size} ${t('Ch', 'अध्याय')}</span>
              <span class="scope-count-badge">${draftTopics.size} ${t('Topics', 'टॉपिक')}</span>
              <span class="scope-count-badge">${draftSubs.size} ${t('Sub-Topics', 'सब-टॉपिक')}</span>
            </div>
            <div class="bs-search-wrap">
              <input type="text" class="bs-search-input" id="bsSearchInput" placeholder="${t('Search unit, chapter, topic or sub-topic...', 'इकाई, अध्याय, टॉपिक या सब-टॉपिक खोजें...')}" value="${esc(sheetPicker.searchQuery || '')}" />
            </div>
            <div class="bs-list ${isUr ? 'rtl-urdu urdu-text' : ''}" ${isUr ? 'dir="rtl" lang="ur"' : ''}>
              ${units.map(u => {
                const uChsAll = chSums.filter(c => (u.chapterIds || []).includes(c.id));
                const uTitle = isUr ? `${u.roman} — ${u.titleHindi}` : `${u.roman} · ${useEn && u.titleEnglish ? u.titleEnglish : u.titleHindi}`;
                const unitMatchesSq = !sq || uTitle.toLowerCase().includes(sq) || String(u.titleEnglish || '').toLowerCase().includes(sq) || String(u.titleHindi || '').toLowerCase().includes(sq);

                const renderedChapters = uChsAll.map(ch => {
                  const chLbl = isUr ? `سبق ${ch.id}: ${ch.titleHindi}` : `Ch ${ch.id}. ${chapterDisplayTitle(ch, useEn)}`;
                  const chMatchesSq = !sq || unitMatchesSq || chLbl.toLowerCase().includes(sq) || String(ch.titleEnglish || '').toLowerCase().includes(sq) || String(ch.titleHindi || '').toLowerCase().includes(sq);
                  const isChExp = expChs.has(ch.id) || Boolean(sq);
                  const chTopics = (isChExp || sq) ? ensureChapterTopicsLoadedPortal(targetSubId, ch.id) : getChapterNcertTopicsPortal(targetSubId, ch.id, null);

                  const matchingTopics = chTopics.filter(tp => {
                    if (!sq || chMatchesSq) return true;
                    const tpTxt = `${tp.code || ''} ${tp.titleEn || ''} ${tp.titleHi || ''}`.toLowerCase();
                    if (tpTxt.includes(sq)) return true;
                    return (tp.subTopics || []).some(st => `${st.code || ''} ${st.titleEn || ''} ${st.titleHi || ''}`.toLowerCase().includes(sq));
                  });

                  if (sq && !chMatchesSq && matchingTopics.length === 0) return '';

                  const chSt = treeStates.chapters.get(ch.id);
                  const chChecked = Boolean(chSt && chSt.checked);
                  const chIndet = Boolean(chSt && chSt.indeterminate);
                  const chTopicSelCount = chTopics.filter(tp => {
                    const ts = treeStates.topics.get(tp.id);
                    return Boolean(ts && (ts.checked || ts.indeterminate));
                  }).length;

                  return `
                    <div class="bs-ch-wrap">
                      <div class="bs-ch-head">
                        <input type="checkbox" class="bs-hier-ch-chk" value="${ch.id}" ${chChecked ? 'checked' : ''} ${chIndet ? 'data-indeterminate="true"' : ''} />
                        <button type="button" class="bs-ch-expand-btn" data-bs-toggle-ch="${ch.id}" style="text-align:${isUr ? 'right' : 'left'};">
                          <span style="min-width:0;flex:1;">${esc(chLbl)}${chTopicSelCount > 0 ? ` <span class="bs-topic-code">🎯 ${chTopicSelCount}/${chTopics.length}</span>` : ''}</span>
                          <span style="font-size:11px;color:var(--muted);flex-shrink:0;">${isChExp ? '▾' : '▸'}</span>
                        </button>
                      </div>
                      ${isChExp ? `<div class="bs-topic-list">
                        ${matchingTopics.length === 0
                          ? `<div style="font-size:11px;color:var(--muted);padding:3px 6px;">${t('All core concepts of this chapter included.', 'इस अध्याय के सभी मुख्य टॉपिक शामिल हैं।')}</div>`
                          : matchingTopics.map(tp => {
                              const tpSubs = Array.isArray(tp.subTopics) ? tp.subTopics : [];
                              const filteredSubs = sq && !chMatchesSq && !`${tp.code || ''} ${tp.titleEn || ''} ${tp.titleHi || ''}`.toLowerCase().includes(sq)
                                ? tpSubs.filter(st => `${st.code || ''} ${st.titleEn || ''} ${st.titleHi || ''}`.toLowerCase().includes(sq))
                                : tpSubs;
                              const isTpExp = expTopics.has(tp.id) || (Boolean(sq) && filteredSubs.length > 0);
                              const tpTitle = useEn ? (tp.titleEn || tp.titleHi) : (tp.titleHi || tp.titleEn);
                              const tpSt = treeStates.topics.get(tp.id);
                              const tpChecked = Boolean(tpSt && tpSt.checked);
                              const tpIndet = Boolean(tpSt && tpSt.indeterminate);
                              const pickedSubsCnt = tpSt ? tpSt.selectedCount : 0;
                              return `
                                <div class="bs-topic-wrap">
                                  <div class="bs-topic-head">
                                    <input type="checkbox" class="bs-hier-topic-chk" data-ch-id="${ch.id}" value="${esc(tp.id)}" ${tpChecked ? 'checked' : ''} ${tpIndet ? 'data-indeterminate="true"' : ''} />
                                    <button type="button" class="bs-topic-toggle" data-bs-toggle-topic="${esc(tp.id)}" style="text-align:${isUr ? 'right' : 'left'};">
                                      <span><span class="bs-topic-code">${esc(tp.code || '')}</span> ${esc(tpTitle)}</span>
                                      ${tpSubs.length > 0 ? `<span style="font-size:10.5px;color:${pickedSubsCnt > 0 ? 'var(--brand)' : 'var(--muted)'};flex-shrink:0;">${pickedSubsCnt > 0 ? `${pickedSubsCnt}/${tpSubs.length}` : tpSubs.length} ${isTpExp ? '▾' : '▸'}</span>` : ''}
                                    </button>
                                  </div>
                                  ${isTpExp && filteredSubs.length > 0 ? `<div class="bs-subtopic-list">
                                    ${filteredSubs.map(st => {
                                      const stTitle = useEn ? (st.titleEn || st.titleHi) : (st.titleHi || st.titleEn);
                                      const stChecked = draftSubs.has(st.id) || tpChecked;
                                      return `<label class="bs-subtopic-row"><input type="checkbox" class="bs-hier-subtopic-chk" data-ch-id="${ch.id}" data-topic-id="${esc(tp.id)}" value="${esc(st.id)}" ${stChecked ? 'checked' : ''} /><span><span class="bs-topic-code">${esc(st.code || '')}</span> ${esc(stTitle)}</span></label>`;
                                    }).join('')}
                                  </div>` : ''}
                                </div>`;
                            }).join('')}
                      </div>` : ''}
                    </div>`;
                }).filter(Boolean);

                if (sq && !unitMatchesSq && renderedChapters.length === 0) return '';

                const uSt = treeStates.units.get(u.id);
                const allChecked = Boolean(uSt && uSt.checked);
                const unitIndet = Boolean(uSt && uSt.indeterminate);
                const selCnt = uChsAll.filter(c => {
                  const cs = treeStates.chapters.get(c.id);
                  return Boolean((cs && (cs.checked || cs.indeterminate)) || draft.has(c.id));
                }).length;
                const exp = expUnits.has(u.id) || Boolean(sq);
                return `
                  <div class="bs-hier-unit">
                    <div class="bs-hier-head">
                      <input type="checkbox" class="bs-hier-unit-chk" data-bs-unit="${esc(u.id)}" ${allChecked ? 'checked' : ''} ${unitIndet ? 'data-indeterminate="true"' : ''} />
                      <button type="button" class="unit-expand-btn" data-bs-toggle-unit="${esc(u.id)}" style="flex:1;text-align:${isUr ? 'right' : 'left'};">
                        <div>
                          <div style="font-size:12.8px;font-weight:800;color:var(--ink);">${esc(uTitle)}</div>
                          <div style="font-size:11px;color:var(--muted);">${selCnt}/${uChsAll.length} ${t('chapters selected', 'अध्याय चयनित')}</div>
                        </div>
                        <span style="font-size:11.5px;color:var(--muted);">${exp ? '▲' : '▼'}</span>
                      </button>
                    </div>
                    ${exp ? `<div class="bs-hier-chs">${renderedChapters.join('')}</div>` : ''}
                  </div>`;
              }).join('')}
            </div>
            <div class="bs-footer-actions">
              <button type="button" class="btn btn-sm" id="btnBsSelectAllCh" style="flex:1;">${t('Select All', 'सभी चुनें')}</button>
              <button type="button" class="btn btn-sm" id="btnBsClearAllCh" style="flex:0.8;">${t('Clear', 'साफ करें')}</button>
              <button type="button" class="btn btn-primary btn-sm" id="btnBsApplyHierarchy" style="flex:1.4;">✓ ${t('Apply', 'लागू करें')}${hasAnySel ? ` (${applyCount})` : ''}</button>
            </div>
          </div>
        </div>
      `;
    }
    const q = (sheetPicker.searchQuery || '').trim().toLowerCase();
    const filtered = (sheetPicker.options || []).filter(o =>
      !q ||
      (o.label || '').toLowerCase().includes(q) ||
      (o.sublabel || '').toLowerCase().includes(q)
    );
    return `
      <div class="bs-backdrop" id="bsBackdrop">
        <div class="bs-sheet" role="dialog" aria-label="${esc(sheetPicker.title)}">
          <div class="bs-handle"></div>
          <div class="bs-header">
            <div class="bs-title">${esc(sheetPicker.title)}</div>
            <button type="button" class="btn btn-sm" id="btnCloseBs">✕</button>
          </div>
          ${sheetPicker.searchable ? `<div class="bs-search-wrap"><input type="text" class="bs-search-input" id="bsSearchInput" placeholder="${t('Search...', 'खोजें...')}" value="${esc(sheetPicker.searchQuery)}" /></div>` : ''}
          <div class="bs-list">
            ${filtered.length === 0
              ? `<div style="padding:18px;text-align:center;color:var(--muted);font-size:12.5px;">${t('No matching options.', 'कोई विकल्प नहीं मिला।')}</div>`
              : filtered.map(o => {
                  const sel = String(o.value) === String(sheetPicker.selectedValue);
                  return `
                    <button type="button" class="bs-option ${sel ? 'selected' : ''}" data-bs-opt="${esc(o.value)}">
                      <span style="min-width:0;flex:1;">
                        <span>${esc(o.label)}</span>
                        ${o.sublabel ? `<span class="bs-option-sub">${esc(o.sublabel)}</span>` : ''}
                      </span>
                      <span style="flex-shrink:0;color:var(--brand);font-weight:800;">${sel ? '✓' : ''}</span>
                    </button>`;
                }).join('')}
          </div>
        </div>
      </div>
    `;
  }

  function bindBottomSheetEvents() {
    document.querySelectorAll('[data-open-sheet]').forEach(btn => {
      btn.onclick = function () {
        openSheetPicker(this.getAttribute('data-open-sheet'));
      };
    });
    const closeBs = () => {
      sheetPicker = null;
      renderActivePortalMode();
    };
    const btnClose = document.getElementById('btnCloseBs');
    if (btnClose) btnClose.onclick = closeBs;
    const bd = document.getElementById('bsBackdrop');
    if (bd) bd.onclick = function (e) { if (e.target === bd) closeBs(); };
    const inp = document.getElementById('bsSearchInput');
    if (inp && sheetPicker) {
      inp.oninput = function () {
        const pos = this.selectionStart || this.value.length;
        sheetPicker.searchQuery = this.value;
        renderActivePortalMode();
        const el = document.getElementById('bsSearchInput');
        if (el) { el.focus(); el.setSelectionRange(pos, pos); }
      };
    }
    document.querySelectorAll('[data-bs-opt]').forEach(btn => {
      btn.onclick = function () {
        if (!sheetPicker) return;
        applySheetChoice(sheetPicker.target, this.getAttribute('data-bs-opt'));
      };
    });
    // 4-Level Hierarchy multi-unit / chapter / topic / sub-topic handlers
    const pruneChapterTopicsFromDraft = (subId, cid) => {
      if (!sheetPicker) return;
      const topics = getChapterNcertTopicsPortal(subId, cid, null);
      topics.forEach(tp => {
        if (sheetPicker.draftTopics) sheetPicker.draftTopics.delete(tp.id);
        (tp.subTopics || []).forEach(st => {
          if (sheetPicker.draftSubTopics) sheetPicker.draftSubTopics.delete(st.id);
        });
      });
    };

    document.querySelectorAll('[data-bs-toggle-unit]').forEach(btn => {
      btn.onclick = function () {
        if (!sheetPicker) return;
        const uid = this.getAttribute('data-bs-toggle-unit');
        const set = sheetPicker.expandedUnits || qrExpandedUnits;
        if (set.has(uid)) set.delete(uid);
        else set.add(uid);
        rerenderPortalPreservingScroll('.bs-list');
      };
    });
    document.querySelectorAll('[data-bs-toggle-ch]').forEach(btn => {
      btn.onclick = function () {
        if (!sheetPicker) return;
        const cid = Number(this.getAttribute('data-bs-toggle-ch'));
        if (!sheetPicker.expandedChapters) sheetPicker.expandedChapters = new Set();
        if (sheetPicker.expandedChapters.has(cid)) {
          sheetPicker.expandedChapters.delete(cid);
        } else {
          sheetPicker.expandedChapters.add(cid);
          ensureChapterTopicsLoadedPortal(sheetPicker.subjectId || qrSubjectId, cid);
        }
        rerenderPortalPreservingScroll('.bs-list');
      };
    });
    document.querySelectorAll('[data-bs-toggle-topic]').forEach(btn => {
      btn.onclick = function () {
        if (!sheetPicker) return;
        const tid = this.getAttribute('data-bs-toggle-topic');
        if (!sheetPicker.expandedTopics) sheetPicker.expandedTopics = new Set();
        if (sheetPicker.expandedTopics.has(tid)) sheetPicker.expandedTopics.delete(tid);
        else sheetPicker.expandedTopics.add(tid);
        rerenderPortalPreservingScroll('.bs-list');
      };
    });
    document.querySelectorAll('.bs-hier-unit-chk').forEach(chk => {
      chk.onchange = function () {
        if (!sheetPicker || !sheetPicker.draftSelected) return;
        const uid = this.getAttribute('data-bs-unit');
        const targetSubId = sheetPicker.subjectId || qrSubjectId;
        const sub = subjectSummaryById(targetSubId);
        const next = toggleHierarchyNodePortal(targetSubId, (sub && sub.units) || [], sheetPicker.draftSelected, sheetPicker.draftTopics, sheetPicker.draftSubTopics, { kind: 'unit', unitId: uid, checked: this.checked });
        sheetPicker.draftSelected = next.chSet;
        sheetPicker.draftTopics = next.tSet;
        sheetPicker.draftSubTopics = next.sSet;
        rerenderPortalPreservingScroll('.bs-list');
      };
    });
    document.querySelectorAll('.bs-hier-ch-chk').forEach(chk => {
      chk.onchange = function () {
        if (!sheetPicker || !sheetPicker.draftSelected) return;
        const cid = Number(this.value);
        const targetSubId = sheetPicker.subjectId || qrSubjectId;
        const sub = subjectSummaryById(targetSubId);
        const next = toggleHierarchyNodePortal(targetSubId, (sub && sub.units) || [], sheetPicker.draftSelected, sheetPicker.draftTopics, sheetPicker.draftSubTopics, { kind: 'chapter', chapterId: cid, checked: this.checked });
        sheetPicker.draftSelected = next.chSet;
        sheetPicker.draftTopics = next.tSet;
        sheetPicker.draftSubTopics = next.sSet;
        rerenderPortalPreservingScroll('.bs-list');
      };
    });
    document.querySelectorAll('.bs-hier-topic-chk').forEach(chk => {
      chk.onchange = function () {
        if (!sheetPicker || !sheetPicker.draftSelected) return;
        const tid = this.value;
        const cid = Number(this.getAttribute('data-ch-id') || 0);
        const targetSubId = sheetPicker.subjectId || qrSubjectId;
        const sub = subjectSummaryById(targetSubId);
        const next = toggleHierarchyNodePortal(targetSubId, (sub && sub.units) || [], sheetPicker.draftSelected, sheetPicker.draftTopics, sheetPicker.draftSubTopics, { kind: 'topic', chapterId: cid, topicId: tid, checked: this.checked });
        sheetPicker.draftSelected = next.chSet;
        sheetPicker.draftTopics = next.tSet;
        sheetPicker.draftSubTopics = next.sSet;
        rerenderPortalPreservingScroll('.bs-list');
      };
    });
    document.querySelectorAll('.bs-hier-subtopic-chk').forEach(chk => {
      chk.onchange = function () {
        if (!sheetPicker || !sheetPicker.draftSelected) return;
        const stid = this.value;
        const tid = this.getAttribute('data-topic-id');
        const cid = Number(this.getAttribute('data-ch-id') || 0);
        const targetSubId = sheetPicker.subjectId || qrSubjectId;
        const sub = subjectSummaryById(targetSubId);
        const next = toggleHierarchyNodePortal(targetSubId, (sub && sub.units) || [], sheetPicker.draftSelected, sheetPicker.draftTopics, sheetPicker.draftSubTopics, { kind: 'subtopic', chapterId: cid, topicId: tid, subTopicId: stid, checked: this.checked });
        sheetPicker.draftSelected = next.chSet;
        sheetPicker.draftTopics = next.tSet;
        sheetPicker.draftSubTopics = next.sSet;
        rerenderPortalPreservingScroll('.bs-list');
      };
    });
    const btnAllCh = document.getElementById('btnBsSelectAllCh');
    if (btnAllCh) {
      btnAllCh.onclick = function () {
        if (!sheetPicker || !sheetPicker.draftSelected) return;
        const targetSubId = sheetPicker.subjectId || qrSubjectId;
        const sub = subjectSummaryById(targetSubId);
        const allCids = ((sub && sub.chapterSummaries) || []).map(c => c.id);
        const exp = expandHierarchyDraftPortal(targetSubId, allCids, [], []);
        sheetPicker.draftSelected = exp.chSet;
        sheetPicker.draftTopics = exp.tSet;
        sheetPicker.draftSubTopics = exp.sSet;
        rerenderPortalPreservingScroll('.bs-list');
      };
    }
    const btnClearAllCh = document.getElementById('btnBsClearAllCh');
    if (btnClearAllCh) {
      btnClearAllCh.onclick = function () {
        if (!sheetPicker) return;
        if (sheetPicker.draftSelected) sheetPicker.draftSelected.clear();
        if (sheetPicker.draftTopics) sheetPicker.draftTopics.clear();
        if (sheetPicker.draftSubTopics) sheetPicker.draftSubTopics.clear();
        rerenderPortalPreservingScroll('.bs-list');
      };
    }
    const btnApplyH = document.getElementById('btnBsApplyHierarchy');
    if (btnApplyH) {
      btnApplyH.onclick = function () {
        if (!sheetPicker || !sheetPicker.draftSelected) return;
        const targetSubId = sheetPicker.subjectId || (sheetPicker.target === 'testsHierarchy' ? testHubSubjectId : qrSubjectId);
        const compacted = compactHierarchyForApplyPortal(targetSubId, sheetPicker.draftSelected, sheetPicker.draftTopics, sheetPicker.draftSubTopics);
        const arr = compacted.chapters;
        const tSet = compacted.topics;
        const stSet = compacted.subTopics;
        if (sheetPicker.target === 'testsHierarchy') {
          testHubSelectedChapters = new Set(arr);
          testHubSelectedTopicIds = tSet;
          testHubSelectedSubTopicIds = stSet;
          if (sheetPicker.expandedUnits) testHubExpandedUnits = new Set(sheetPicker.expandedUnits);
          sheetPicker = null;
          renderActivePortalMode();
          return;
        }
        stopQrAutoPlay();
        stopSpeechReadAloud();
        qrSelectedChapters = new Set(arr.length ? arr : [qrChapterId]);
        qrChapterId = arr[0] || qrChapterId;
        qrSelectedTopicIds = tSet;
        qrSelectedSubTopicIds = stSet;
        if (sheetPicker.expandedUnits) qrExpandedUnits = new Set(sheetPicker.expandedUnits);
        if (sheetPicker.expandedChapters) qrExpandedChapters = new Set(sheetPicker.expandedChapters);
        if (sheetPicker.expandedTopics) qrExpandedTopics = new Set(sheetPicker.expandedTopics);
        qrTopicFilter = '';
        qrCardIdx = 0;
        qrCardFlipped = false;
        qrAutoPlayIdx = 0;
        qrTfIdx = 0;
        qrTfAnswers = {};
        qrFillIdx = 0;
        qrFillAnswers = {};
        qrFillRevealed = {};
        qrFillGraded = {};
        qrMatch = null;
        sheetPicker = null;
        renderActivePortalMode();
      };
    }
  }

  let portalPopTimer = null;
  let portalPopRemoveTimer = null;
  function triggerCompletionPop(label) {
    if (portalPopTimer) { clearTimeout(portalPopTimer); portalPopTimer = null; }
    if (portalPopRemoveTimer) { clearTimeout(portalPopRemoveTimer); portalPopRemoveTimer = null; }
    document.querySelectorAll('.completion-pop-toast').forEach(el => el.remove());
    const toast = document.createElement('div');
    toast.className = 'completion-pop-toast';
    toast.setAttribute('role', 'status');
    toast.innerHTML = `
      <span class="completion-pop-icon" aria-hidden="true">
        <span class="completion-pop-ring"></span>
        <span class="completion-pop-circle">
          <svg class="completion-pop-svg" viewBox="0 0 24 24"><path class="completion-pop-path" d="M5 13l4.2 4.2L19 7.5"></path></svg>
        </span>
      </span>
      <span>${esc(label)}</span>`;
    document.body.appendChild(toast);
    portalPopTimer = setTimeout(() => {
      toast.classList.add('exiting');
      portalPopRemoveTimer = setTimeout(() => { toast.remove(); }, 230);
    }, 1000);
  }

  function renderSubHeaderQuickActionsHtml() {
    let unread = 0;
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.getUnreadNoticesCount === 'function') {
        unread = Number(window.AndroidBridge.getUnreadNoticesCount()) || 0;
      }
    } catch (e) {}
    return `
      <div class="subhdr-quick-actions">
        <button type="button" class="subhdr-icon-btn" data-quick-open-drawer="1" aria-label="${t('Open Navigation Menu', 'नेविगेशन मेन्यू खोलें')}">
          ☰${unread > 0 ? `<span class="subhdr-badge">${unread > 9 ? '9+' : unread}</span>` : ''}
        </button>
      </div>`;
  }

  function bindSubHeaderQuickActions() {
    document.querySelectorAll('[data-quick-open-drawer]').forEach(btn => {
      btn.onclick = function () {
        if (window.AndroidBridge && typeof window.AndroidBridge.openNavigationDrawer === 'function') {
          window.AndroidBridge.openNavigationDrawer();
        } else if (window.AndroidBridge && typeof window.AndroidBridge.openSettings === 'function') {
          window.AndroidBridge.openSettings();
        }
      };
    });
    document.querySelectorAll('[data-quick-open-notices]').forEach(btn => {
      btn.onclick = function () {
        if (window.AndroidBridge && typeof window.AndroidBridge.openNotices === 'function') {
          window.AndroidBridge.openNotices();
        }
      };
    });
    document.querySelectorAll('[data-quick-open-settings]').forEach(btn => {
      btn.onclick = function () {
        if (window.AndroidBridge && typeof window.AndroidBridge.openSettings === 'function') {
          window.AndroidBridge.openSettings();
        } else if (window.AndroidBridge && typeof window.AndroidBridge.openSettingsFromWeb === 'function') {
          window.AndroidBridge.openSettingsFromWeb();
        }
      };
    });
  }

  // ==================== DEDICATED 9-MODE QUICK REVISION STUDIO ====================
  function renderRevisionView() {
    const subs = loadSubjectsIndex();
    if ((!qrSubjectId || !isSubjectEnabled(qrSubjectId)) && subs[0]) qrSubjectId = subs[0].id;
    const qrSubSummary = subjectSummaryById(qrSubjectId) || subs[0];
    const chSummaries = (qrSubSummary && qrSubSummary.chapterSummaries) ? qrSubSummary.chapterSummaries : [];
    if (!chSummaries.some(c => c.id === qrChapterId) && chSummaries[0]) qrChapterId = chSummaries[0].id;

    const isUrQr = qrSubjectId === 'urdu';
    const useEnQr = useEnglishFor(qrSubjectId);
    const activeChIds = getQrActiveChapterIds(qrSubSummary);
    const activeChapters = getQrActiveChapters(qrSubjectId, qrSubSummary);
    const activeCh = activeChapters[0];
    const cards = buildMultiChapterFlashcards(qrSubjectId, activeChapters, qrTopicFilter);
    if (qrCardIdx >= cards.length) qrCardIdx = 0;

    const knownCount = cards.filter(c => quickRev.cardMastery[c.id] && quickRev.cardMastery[c.id].status === 'known').length;
    const reviseCount = cards.filter(c => quickRev.cardMastery[c.id] && quickRev.cardMastery[c.id].status === 'revise').length;
    const mistakeCount = quickRev.mistakes.length;
    const dueQueue = buildDueQueuePortal();
    const dueTodayCount = dueQueue.length;

    const activeChSum = chSummaries.find(c => c.id === activeChIds[0]) || chSummaries[0];
    const qrScopeBadges = getSelectedTopicBadgesPortal(qrSubjectId, qrSelectedTopicIds, qrSelectedSubTopicIds, useEnQr);
    const qrTopicCountTag = qrScopeBadges.length > 0 ? ` · 🎯 ${qrScopeBadges.length}` : '';
    const chTriggerLbl = (activeChIds.length > 1
      ? (activeChIds.length >= chSummaries.length && chSummaries.length > 1
          ? t(`All ${chSummaries.length} Chapters`, `सभी ${chSummaries.length} अध्याय`)
          : t(`${activeChIds.length} Chapters Selected`, `${activeChIds.length} अध्याय चयनित`))
      : (activeChSum
          ? (isUrQr ? `سبق ${activeChSum.id}: ${activeChSum.titleHindi}` : `Ch ${activeChSum.id}. ${chapterDisplayTitle(activeChSum, useEnQr)}`)
          : t('Select Unit / Chapter', 'इकाई / अध्याय चुनें'))) + qrTopicCountTag;
    const qrMultiScopeBannerHtml = qrScopeBadges.length > 0 ? `
      <div class="active-scope-banner" style="margin-bottom:10px;">
        <div class="active-scope-pills">
          ${qrScopeBadges.slice(0, 6).map(b => `<span class="scope-chip-pill">🎯 ${esc(b.label)}</span>`).join('')}
          ${qrScopeBadges.length > 6 ? `<span class="scope-chip-pill">+${qrScopeBadges.length - 6} ${t('more', 'और')}</span>` : ''}
        </div>
        <button type="button" class="btn btn-sm" id="btnClearQrMultiTopics" data-rev-action="clear-multi-topics">✕ ${t('All Topics', 'सभी टॉपिक')}</button>
      </div>` : '';

    const topicBannerHtml = qrTopicFilter ? `
      <div class="topic-filter-banner">
        <span>🎯 <strong>${esc(qrTopicFilter)}</strong></span>
        <button type="button" class="btn btn-sm" id="btnClearQrTopicFilter" data-rev-action="clear-topic-filter">✕ ${t('All Topics', 'सभी विषय')}</button>
      </div>` : '';

    let bodyHtml = '';
    if (qrMode === 'chapter_quiz') {
      const activeQuizCh = activeChapters[0];
      if (
        activeQuizCh &&
        (!portalChapterQuiz ||
          portalChapterQuiz.subjectId !== qrSubjectId ||
          portalChapterQuiz.chapterId !== activeQuizCh.id)
      ) {
        portalChapterQuiz = buildPortalChapter10Quiz(qrSubjectId, activeQuizCh);
      }
      bodyHtml = portalChapterQuiz
        ? renderPortalChapterQuizHtml(portalChapterQuiz)
        : `<div class="weak-meta">${t('Select a chapter to start the 10-question NCERT quiz.', '10-प्रश्न NCERT क्विज़ के लिए अध्याय चुनें।')}</div>`;
    } else if (qrMode === 'flashcards') {
      const fcScope = `fc_${qrSubjectId}`;
      const unseenFcCount = cards.filter(c => getSeenTsPortal(fcScope, c.id) === 0).length;
      const masteredPct = cards.length > 0 ? Math.round((knownCount / cards.length) * 100) : 0;
      const bioDeckBar = qrSubjectId === 'biology'
        ? `<div class="bio-fc-deck-bar">
             <button type="button" class="bio-fc-seg ${!qrBioDefsOnly ? 'active' : ''}" data-rev-action="fc-deck" data-qr-deck-mode="all">🃏 ${t('All Cards', 'सभी कार्ड')}</button>
             <button type="button" class="bio-fc-seg ${qrBioDefsOnly ? 'active' : ''}" data-rev-action="fc-deck" data-qr-deck-mode="bio_defs">🧬 ${t('Bio NCERT Terms', 'NCERT परिभाषाएँ')}</button>
           </div>`
        : '';
      const filterBar = `
        <div class="bio-fc-filter-row">
          <input type="search" class="bio-fc-search" id="inputQrFcSearch" value="${esc(qrFcSearch)}" placeholder="${t('Search term or definition…', 'परिभाषा या शब्द खोजें…')}" />
          <button type="button" class="btn btn-sm ${qrFcFilter === 'all' ? 'btn-primary' : ''}" data-rev-action="fc-filter" data-qr-fc-filter="all">${t('All', 'सभी')}</button>
          <button type="button" class="btn btn-sm ${qrFcFilter === 'unseen' ? 'btn-primary' : ''}" data-rev-action="fc-filter" data-qr-fc-filter="unseen">${t('New', 'नए')}</button>
          <button type="button" class="btn btn-sm ${qrFcFilter === 'revise' ? 'btn-primary' : ''}" data-rev-action="fc-filter" data-qr-fc-filter="revise">${t('Revise', 'दोहराएं')}</button>
          <button type="button" class="btn btn-sm ${qrFcFilter === 'known' ? 'btn-primary' : ''}" data-rev-action="fc-filter" data-qr-fc-filter="known">${t('Known', 'याद')}</button>
          <button type="button" class="btn btn-sm" id="btnQrFcShuffle" data-rev-action="fc-shuffle">🔀</button>
        </div>
        <div class="anti-rep-bar">
          <span>🛡️ ${t('Anti-Repeat:', 'एंटी-रिपीट:')} <strong>${unseenFcCount}/${cards.length}</strong> ${t('fresh cards', 'नए कार्ड')}</span>
          ${unseenFcCount < cards.length ? `<button type="button" class="btn btn-sm" id="btnQrResetSeen" data-rev-action="fc-reset-seen" style="padding:2px 8px;min-height:24px;font-size:10.5px;">↺ ${t('Reset', 'रीसेट')}</button>` : ''}
        </div>
        <div class="bio-fc-progress-track"><div class="bio-fc-progress-fill" style="width:${masteredPct}%;"></div></div>
      `;
      if (cards.length === 0) {
        bodyHtml = `${topicBannerHtml}${bioDeckBar}${filterBar}<div class="weak-meta">${t('No flashcards match this filter.', 'इस फ़िल्टर के लिए कोई फ्लैशकार्ड नहीं मिला।')}</div>`;
      } else {
        const card = cards[qrCardIdx] || cards[0];
        const isCardUrdu = isUrQr || containsUrduScript(`${card.front} ${card.back}`);
        const mState = quickRev.cardMastery[card.id];
        const statusLbl = mState
          ? (mState.status === 'known' ? t('✓ Mastered', '✓ याद है') : t('↻ Revise Queue', '↻ दोहराएं'))
          : t('New Card', 'नया कार्ड');
        const isSpeakingCard = portalTtsPlaying && portalTtsSource === 'flashcard';
        bodyHtml = `
          ${topicBannerHtml}
          ${bioDeckBar}
          ${filterBar}
          <div class="qr-stat-strip">
            <span>${t('Card', 'कार्ड')} <strong>${qrCardIdx + 1}/${cards.length}</strong> · ${statusLbl}</span>
            <span>${t('Known', 'याद')}: <strong style="color:var(--ok);">${knownCount}</strong> · ${t('Revise', 'दोहराएं')}: <strong style="color:var(--warn);">${reviseCount}</strong></span>
          </div>
          <div class="fc-swipe-gesture-hint" aria-hidden="true">
            <span class="hint-left">← ${t('Swipe Left: Hard', 'बाएँ स्वाइप: कठिन')}</span>
            <span>${t('Tap Card: Flip', 'टैप: पलटें')}</span>
            <span class="hint-right">${t('Swipe Right: Easy', 'दाएँ स्वाइप: आसान')} →</span>
          </div>
          <div class="fc-swipe-wrap">
            <div class="fc-swipe-card-shell" id="qrSwipeShell">
              <div class="fc-swipe-stamp stamp-right">✓ ${t('Easy', 'आसान')}</div>
              <div class="fc-swipe-stamp stamp-left">↻ ${t('Hard', 'कठिन')}</div>
              <div class="fc-scene ${isCardUrdu ? 'rtl-urdu urdu-text' : ''}" ${isCardUrdu ? 'dir="rtl" lang="ur"' : ''}>
                <div class="fc-card ${qrCardFlipped ? 'flipped' : ''}" id="qrFlipCard" data-rev-action="fc-flip" data-card-id="${esc(card.id)}" role="button" tabindex="0">
                  <div class="fc-face fc-front">
                    <div class="fc-tag">${esc(card.tag)}${card.topic ? ' · ' + esc(card.topic.slice(0, 32)) : ''}</div>
                    <div class="fc-body">${escMath(card.front)}</div>
                    <div class="fc-hint"><span>${isCardUrdu ? 'جواب دیکھنے کے لیے ٹیپ یا سوائپ کریں' : t('Tap to flip · Swipe left/right to rate', 'पलटने हेतु टैप · रेट हेतु स्वाइप करें')}</span><span>↻</span></div>
                  </div>
                  <div class="fc-face fc-back">
                    <div class="fc-tag">${isCardUrdu ? 'درست جواب / وضاحت' : (card.isBioDef ? t('🧬 NCERT Official Definition', '🧬 NCERT आधिकारिक परिभाषा') : t('Answer / Board Key', 'उत्तर / बोर्ड कुंजी'))}</div>
                    <div class="fc-body">${escMath(card.back)}</div>
                    <div class="fc-hint"><span>${isCardUrdu ? 'دائیں سوائپ: یاد · بائیں سوائپ: دوبارہ' : t('Rate below: Hard / Good / Easy', 'नीचे रेट करें: कठिन / ठीक / आसान')}</span><span>✓</span></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div class="tts-audio-bar">
            <button type="button" class="btn btn-sm" id="btnQrListenCard" data-rev-action="fc-listen">${isSpeakingCard ? `⏹ ${t('Stop', 'रोकें')}` : `🔊 ${t('Listen / सुनें', 'सुनें')}`}</button>
            ${PORTAL_TTS_SPEEDS.map(sp => `<button type="button" class="tts-speed-btn ${portalTtsRate === sp ? 'active' : ''}" data-rev-action="tts-rate" data-portal-tts-rate="${sp}">${sp}x</button>`).join('')}
            <button type="button" class="btn btn-sm" data-rev-action="fc-flip" style="margin-left:auto;">↻ ${qrCardFlipped ? t('Question', 'प्रश्न') : t('Show Answer', 'उत्तर देखें')}</button>
          </div>
          <div class="fc-rate-row">
            <button type="button" class="fc-rate-btn is-hard" data-rev-action="fc-rate" data-qr-rate="hard" data-qr-card="${esc(card.id)}" data-qr-ch="${card.chapterId || qrChapterId}" data-qr-topic="${esc(card.topic || '')}">↻ ${t('Hard', 'कठिन')}</button>
            <button type="button" class="fc-rate-btn is-good" data-rev-action="fc-rate" data-qr-rate="good" data-qr-card="${esc(card.id)}" data-qr-ch="${card.chapterId || qrChapterId}" data-qr-topic="${esc(card.topic || '')}">👍 ${t('Good', 'ठीक')}</button>
            <button type="button" class="fc-rate-btn is-easy" data-rev-action="fc-rate" data-qr-rate="easy" data-qr-card="${esc(card.id)}" data-qr-ch="${card.chapterId || qrChapterId}" data-qr-topic="${esc(card.topic || '')}">✓ ${t('Easy', 'आसान')}</button>
          </div>
          <div class="fc-actions" style="margin-top:8px;">
            <button type="button" class="btn btn-sm" data-rev-action="fc-nav" data-qr-nav="-1">◀ ${t('Prev', 'पिछला')}</button>
            <button type="button" class="btn btn-sm" data-rev-action="fc-nav" data-qr-nav="1">${t('Next', 'अगला')} ▶</button>
          </div>
        `;
      }
    } else if (qrMode === 'due_today') {
      if (dueQueue.length === 0) {
        bodyHtml = `
          <div class="rapid-sheet-box" style="text-align:center;padding:16px 10px;">
            <div style="font-size:24px;margin-bottom:4px;">🎉</div>
            <div style="font-weight:800;font-size:13.8px;color:var(--ok);margin-bottom:4px;">${t('All Spaced Repetition Reviews Done Today!', 'आज के सभी स्पेस्ड रिवीज़न कार्ड पूर्ण!')}</div>
            <div class="weak-meta" style="margin-bottom:10px;">${t('Cards marked Hard or missed in tests appear here with 1d → 3d → 7d recall intervals.', '"कठिन" कार्ड या गलत हुए प्रश्न 1-दिन → 3-दिन → 7-दिन अंतराल पर यहाँ स्वतः जुड़ते हैं।')}</div>
            <button type="button" class="btn btn-primary btn-sm" data-qr-tab="flashcards">🃏 ${t('Practice Flashcards', 'फ्लैशकार्ड अभ्यास करें')}</button>
          </div>`;
      } else {
        if (qrDueIdx >= dueQueue.length) qrDueIdx = 0;
        const item = dueQueue[qrDueIdx] || dueQueue[0];
        const isUrDue = item.subjectId === 'urdu';
        const nextDays = item.intervalDays < 1 ? 1 : (item.intervalDays < 3 ? 3 : 7);
        bodyHtml = `
          <div class="qr-stat-strip">
            <span>⏰ ${t('Due Queue', 'आज देय')}: <strong>${qrDueIdx + 1}/${dueQueue.length}</strong> · ${esc(item.tag)}</span>
            <span style="color:var(--brand);font-weight:800;">+${nextDays}d</span>
          </div>
          <div class="fc-swipe-wrap">
            <div class="fc-swipe-card-shell" id="qrDueSwipeShell">
              <div class="fc-swipe-stamp stamp-right">✓ ${t('Easy', 'आसान')}</div>
              <div class="fc-swipe-stamp stamp-left">↻ ${t('Hard', 'कठिन')}</div>
              <div class="fc-scene ${isUrDue ? 'rtl-urdu urdu-text' : ''}" ${isUrDue ? 'dir="rtl" lang="ur"' : ''}>
                <div class="fc-card ${qrDueFlipped ? 'flipped' : ''}" id="qrDueFlipCard" data-rev-action="due-flip" role="button" tabindex="0">
                  <div class="fc-face fc-front">
                    <div class="fc-tag">⏰ ${esc(item.tag)}</div>
                    <div class="fc-body">${escMath(item.front)}</div>
                    <div class="fc-hint"><span>${t('Tap to flip · Swipe to rate', 'पलटने हेतु टैप · रेट हेतु स्वाइप')}</span><span>↻</span></div>
                  </div>
                  <div class="fc-face fc-back">
                    <div class="fc-tag">${t('Spaced Recall Key (1d · 3d · 7d)', 'स्पेस्ड रिकॉल उत्तर (1d · 3d · 7d)')}</div>
                    <div class="fc-body">${escMath(item.back)}</div>
                    <div class="fc-hint"><span>${t(`Good/Easy → next in +${nextDays}d`, `ठीक/आसान → ${nextDays} दिन बाद`)}</span><span>✓</span></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div class="fc-rate-row">
            <button type="button" class="fc-rate-btn is-hard" data-rev-action="due-rate" data-due-rate="hard" data-due-kind="${esc(item.kind)}" data-due-id="${esc(item.id)}" data-due-sub="${esc(item.subjectId)}" data-due-ch="${item.chapterId}" data-due-topic="${esc(item.topic || '')}">↻ ${t('Hard', 'कठिन')}</button>
            <button type="button" class="fc-rate-btn is-good" data-rev-action="due-rate" data-due-rate="good" data-due-kind="${esc(item.kind)}" data-due-id="${esc(item.id)}" data-due-sub="${esc(item.subjectId)}" data-due-ch="${item.chapterId}" data-due-topic="${esc(item.topic || '')}">👍 ${t(`Good (+${nextDays}d)`, `ठीक (+${nextDays}d)`)}</button>
            <button type="button" class="fc-rate-btn is-easy" data-rev-action="due-rate" data-due-rate="easy" data-due-kind="${esc(item.kind)}" data-due-id="${esc(item.id)}" data-due-sub="${esc(item.subjectId)}" data-due-ch="${item.chapterId}" data-due-topic="${esc(item.topic || '')}">✓ ${t('Easy (+7d)', 'आसान (+7d)')}</button>
          </div>
          <div class="fc-actions" style="margin-top:8px;">
            <button type="button" class="btn btn-sm" data-rev-action="due-nav" data-due-nav="-1">◀ ${t('Prev', 'पिछला')}</button>
            <button type="button" class="btn btn-sm" data-rev-action="due-flip">↻ ${qrDueFlipped ? t('Question', 'प्रश्न') : t('Flip', 'पलटें')}</button>
            <button type="button" class="btn btn-sm" data-rev-action="due-nav" data-due-nav="1">${t('Next', 'अगला')} ▶</button>
          </div>`;
      }
    } else if (qrMode === 'diagram_quiz') {
      const allChs = (loadSubjectFull(qrSubjectId) || {}).chapters || activeChapters;
      const diagrams = extractDiagramsPortal(qrSubjectId, allChs, useEnQr);
      if (diagrams.length === 0) {
        bodyHtml = `
          <div class="rapid-sheet-box" style="text-align:center;padding:16px 12px;">
            <div style="font-size:22px;margin-bottom:4px;">🔬</div>
            <div style="font-weight:800;font-size:13.5px;color:var(--ink);margin-bottom:4px;">${t('Interactive NCERT Diagrams Available in Science & Maths', 'इंटरैक्टिव NCERT आरेख विज्ञान व गणित में उपलब्ध हैं')}</div>
            <div class="weak-meta" style="margin-bottom:10px;">${t('Tap a subject below to practice labeled board diagrams:', 'नामांकित बोर्ड आरेख अभ्यास के लिए विषय चुनें:')}</div>
            <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:8px;">
              <button type="button" class="btn btn-primary btn-sm" data-diag-switch-sub="biology">🧬 ${t('Biology', 'जीव विज्ञान')}</button>
              <button type="button" class="btn btn-sm" data-diag-switch-sub="physics">⚡ ${t('Physics', 'भौतिकी')}</button>
              <button type="button" class="btn btn-sm" data-diag-switch-sub="chemistry">🧪 ${t('Chemistry', 'रसायन विज्ञान')}</button>
              <button type="button" class="btn btn-sm" data-diag-switch-sub="mathematics">📐 ${t('Mathematics', 'गणित')}</button>
            </div>
          </div>`;
      } else {
        if (qrDiagramIdx >= diagrams.length) qrDiagramIdx = 0;
        const diag = diagrams[qrDiagramIdx] || diagrams[0];
        const dMode = qrDiagramMode || 'explore';
        const baseLabels = buildInteractiveDiagramPortal(diag.svgRaw, { mode: 'explore', diagId: diag.id }).labels;
        const totalParts = baseLabels.length;
        if (!qrDiagramActivePin[diag.id] && totalParts > 0) qrDiagramActivePin[diag.id] = baseLabels[0].num;
        if (!qrDiagramMatchMatched[diag.id]) qrDiagramMatchMatched[diag.id] = {};
        const matchedMap = qrDiagramMatchMatched[diag.id];
        if (dMode === 'match') {
          const curSelPin = qrDiagramMatchSelectedPin[diag.id];
          const curSelLbl = qrDiagramMatchSelectedLabel[diag.id];
          if (curSelPin && matchedMap[curSelPin]) qrDiagramMatchSelectedPin[diag.id] = null;
          if (curSelLbl && matchedMap[curSelLbl]) qrDiagramMatchSelectedLabel[diag.id] = null;
        }
        let qz = qrDiagramQuizState[diag.id];
        if (!qz || qz.order.length !== totalParts) {
          const seed = diag.id.split('').reduce((a, c) => a + c.charCodeAt(0), 0) + 17;
          qz = { order: seededShuffle(baseLabels.map(l => l.num), seed), idx: 0, results: {}, chosenOpt: null, score: 0 };
          qrDiagramQuizState[diag.id] = qz;
        }
        const activeQTarget = (dMode === 'quiz' && qz.idx < qz.order.length) ? qz.order[qz.idx] : null;
        const wrongInfo = qrDiagramMatchWrong[diag.id] || null;
        const rendered = buildInteractiveDiagramPortal(diag.svgRaw, {
          mode: dMode,
          diagId: diag.id,
          activePin: dMode === 'explore' ? qrDiagramActivePin[diag.id] : (dMode === 'match' ? qrDiagramMatchSelectedPin[diag.id] : null),
          matchedPins: matchedMap,
          wrongPin: (dMode === 'match' && wrongInfo) ? wrongInfo.pin : null,
          quizTargetPin: activeQTarget,
          quizResults: qz.results
        });
        const matchedCnt = baseLabels.filter(l => matchedMap[l.num]).length;
        const qAnsweredCnt = Object.keys(qz.results).length;
        const dTitle = useEnQr && diag.titleEn ? diag.titleEn : diag.title;

        let labHtml = '';
        if (dMode === 'explore') {
          const selPin = qrDiagramActivePin[diag.id] || (baseLabels[0] ? baseLabels[0].num : 1);
          const selLbl = baseLabels.find(l => l.num === selPin) || baseLabels[0];
          const note = selLbl ? getDiagramPartNotePortal(selLbl.text, qrSubjectId, useEnQr) : null;
          labHtml = `
            ${note ? `<div class="diag-inspect-card"><div class="diag-inspect-head"><span class="diag-inspect-badge">${selPin}</span><strong>${esc(note.title)}</strong><span class="diag-inspect-tag">NCERT Ch ${diag.chapterId}</span></div><p class="diag-inspect-fn">${esc(note.fn)}</p><div class="diag-inspect-tip">💡 ${esc(note.examTip)}</div></div>` : ''}
            <div class="diag-part-pills">${baseLabels.map(lbl => `<button type="button" class="diag-pin-chip ${lbl.num === selPin ? 'active-inspect' : ''}" data-diagram-pin="${lbl.num}" data-diag-id="${esc(diag.id)}"><span class="diag-pin-badge">${lbl.num}</span><span>${esc(lbl.text)}</span></button>`).join('')}</div>`;
        } else if (dMode === 'match') {
          const allDone = totalParts > 0 && matchedCnt === totalParts;
          const mistakes = qrDiagramMatchMistakes[diag.id] || 0;
          const acc = totalParts > 0 ? Math.max(0, Math.round((totalParts / Math.max(totalParts, totalParts + mistakes)) * 100)) : 100;
          const selPin = qrDiagramMatchSelectedPin[diag.id] || null;
          const selLblNum = qrDiagramMatchSelectedLabel[diag.id] || null;
          const selLblObj = selLblNum ? baseLabels.find(l => l.num === selLblNum) : null;
          const lastMatched = qrDiagramMatchLastMatched[diag.id] || null;
          const lastMatchedNote = lastMatched ? getDiagramPartNotePortal(lastMatched.text, qrSubjectId, useEnQr) : null;
          const shuffledLbls = seededShuffle(baseLabels, diag.id.split('').reduce((a, c) => a + c.charCodeAt(0), 0) + 53);
          const matchPrompt = selPin
            ? t(`Pin (${selPin}) selected — tap matching NCERT label:`, `पिन (${selPin}) चयनित — सही NCERT लेबल टैप करें:`)
            : (selLblObj
                ? t(`"${selLblObj.text}" selected — tap its Pin on diagram or below:`, `"${selLblObj.text}" चयनित — आरेख या नीचे इसका पिन टैप करें:`)
                : t('Tap any Pin OR any Label first to pair them.', 'पहले किसी भी पिन या लेबल को टैप करके जोड़ी मिलाएँ।'));
          labHtml = allDone
            ? `<div class="diag-complete-banner">
                 <div class="diag-complete-head"><div><div class="diag-complete-title">🎉 ${t(`All ${totalParts}/${totalParts} Parts Matched!`, `सभी ${totalParts}/${totalParts} भाग सही मिले!`)}</div><div class="diag-complete-sub">${t(`Accuracy: ${acc}% · Ready for 5M Board Diagram`, `सटीकता: ${acc}% · 5M बोर्ड आरेख तैयार`)}</div></div><span class="diag-acc-pill">${acc}%</span></div>
                 <div class="diag-complete-badges">${baseLabels.map(l => `<span class="diag-matched-tag">✓ (${l.num}) ${esc(l.text)}</span>`).join('')}</div>
                 <div class="diag-complete-actions"><button type="button" class="btn btn-sm" id="btnPortalDiagReset" data-diag-id="${esc(diag.id)}">↻ ${t('Retry', 'पुनः प्रयास')}</button><button type="button" class="btn btn-primary btn-sm" id="btnPortalDiagNext" data-diag-total="${diagrams.length}">${t('Next Diagram →', 'अगला आरेख →')}</button></div>
               </div>`
            : `<div class="diag-match-instruction"><span>${esc(matchPrompt)}</span><span class="diag-progress-pill">${t('Matched', 'मिले')}: ${matchedCnt} / ${totalParts} ✓</span></div>
               ${lastMatched && lastMatchedNote ? `<div class="diag-match-tooltip"><div class="diag-match-tooltip-title">✓ (${lastMatched.num}) ${esc(lastMatchedNote.title)}</div><div>${esc(lastMatchedNote.fn)}</div><div style="margin-top:3px;font-weight:700;font-size:11.2px;opacity:.92;">💡 ${esc(lastMatchedNote.examTip)}</div></div>` : ''}
               <div class="diag-pin-slot-row">${baseLabels.map(l => {
                 const pinN = Number(l.num);
                 const isM = Boolean(matchedMap[pinN] || matchedMap[String(pinN)]);
                 const isSel = selPin !== null && Number(selPin) === pinN;
                 const isW = Boolean(wrongInfo && Number(wrongInfo.pin) === pinN);
                 const inlineStyle = isM
                   ? 'background:#10b981 !important;border:2px solid #059669 !important;color:#ffffff !important;opacity:1 !important;'
                   : (isW
                       ? 'background:#ef4444 !important;border:2px solid #dc2626 !important;color:#ffffff !important;opacity:1 !important;'
                       : (isSel
                           ? 'background:rgba(59,130,246,0.22) !important;border:2px solid #3b82f6 !important;color:inherit !important;opacity:1 !important;'
                           : ''));
                 return `<button type="button" class="diag-slot-btn ${isM ? 'is-matched' : ''} ${isSel ? 'is-selected' : ''} ${isW ? 'is-wrong-shake' : ''}"${inlineStyle ? ` style="${inlineStyle}"` : ''} data-diagram-pin="${pinN}" data-diag-id="${esc(diag.id)}" ${isM ? 'disabled' : ''}>${isM ? ('✓ ' + pinN) : ('Pin ' + pinN)}</button>`;
               }).join('')}</div>
               <div class="diagram-pins-grid">${shuffledLbls.map(lbl => {
                 const lblN = Number(lbl.num);
                 const isM = Boolean(matchedMap[lblN] || matchedMap[String(lblN)]);
                 const isSel = selLblNum !== null && Number(selLblNum) === lblN;
                 const isW = Boolean(wrongInfo && Number(wrongInfo.labelNum) === lblN);
                 const inlineStyle = isM
                   ? 'background:#10b981 !important;border:2px solid #059669 !important;color:#ffffff !important;opacity:1 !important;'
                   : (isW
                       ? 'background:#ef4444 !important;border:2px solid #dc2626 !important;color:#ffffff !important;opacity:1 !important;'
                       : (isSel
                           ? 'background:rgba(59,130,246,0.22) !important;border:2px solid #3b82f6 !important;color:inherit !important;opacity:1 !important;'
                           : ''));
                 return `<button type="button" class="diag-match-pill ${isM ? 'is-matched' : ''} ${isSel ? 'is-selected' : ''} ${isW ? 'is-wrong-shake' : ''}"${inlineStyle ? ` style="${inlineStyle}"` : ''} data-diagram-label="${lblN}" data-diag-match-label="${lblN}" data-diag-label-text="${esc(lbl.text)}" data-diag-id="${esc(diag.id)}" ${isM ? 'disabled' : ''}><span>${isM ? '✓' : (isW ? '✕' : (isSel ? '●' : '•'))}</span><span>${esc(lbl.text)}</span></button>`;
               }).join('')}</div>`;
        } else {
          const qDone = totalParts > 0 && qAnsweredCnt >= totalParts;
          const qPct = totalParts > 0 ? Math.round((qz.score / totalParts) * 100) : 0;
          if (qDone) {
            const missedCnt = baseLabels.filter(l => qz.results[l.num] === 'wrong').length;
            labHtml = `<div class="diag-complete-banner ${qPct >= 75 ? '' : 'review'}">
              <div class="diag-complete-head"><div><div class="diag-complete-title">🏆 ${t(`Diagram Quiz Complete · ${qz.score}/${totalParts}`, `आरेख क्विज़ पूर्ण · ${qz.score}/${totalParts}`)}</div><div class="diag-complete-sub">${missedCnt ? t(`${missedCnt} missed part(s) logged to Weak Topics.`, `${missedCnt} छूटे भाग Weak Topics में सेव।`) : t('Perfect recall on every NCERT label!', 'हर NCERT लेबल बिल्कुल सही!')}</div></div><span class="diag-acc-pill">${qPct}%</span></div>
              <div class="diag-complete-badges">${baseLabels.map(l => `<span class="${qz.results[l.num] === 'correct' ? 'diag-matched-tag' : 'diag-missed-tag'}">${qz.results[l.num] === 'correct' ? '✓' : '✕'} (${l.num}) ${esc(l.text)}</span>`).join('')}</div>
              <div class="diag-complete-actions"><button type="button" class="btn btn-sm" id="btnPortalDiagReset" data-diag-id="${esc(diag.id)}">↻ ${t('Retry Quiz', 'पुनः क्विज़')}</button><button type="button" class="btn btn-primary btn-sm" id="btnPortalDiagNext" data-diag-total="${diagrams.length}">${t('Next Diagram →', 'अगला आरेख →')}</button></div>
            </div>`;
          } else if (activeQTarget !== null) {
            const tLbl = baseLabels.find(l => l.num === activeQTarget) || baseLabels[0];
            const dists = seededShuffle(baseLabels.filter(l => l.num !== tLbl.num), activeQTarget * 31 + diag.id.length * 13).slice(0, 3);
            const opts = seededShuffle([tLbl].concat(dists), activeQTarget * 17 + 9);
            const ansState = qz.results[tLbl.num] || null;
            const note = getDiagramPartNotePortal(tLbl.text, qrSubjectId, useEnQr);
            labHtml = `<div class="diag-quiz-box">
              <div class="diag-quiz-prompt-row"><span class="diag-quiz-qnum">Q ${qz.idx + 1}/${totalParts}</span><span class="diag-quiz-prompt">${t('Identify the pulsing (?) structure on the diagram:', 'आरेख पर चमकती (?) संरचना पहचानें:')}</span><span class="diag-quiz-score">${t('Score', 'स्कोर')}: <strong>${qz.score}/${qAnsweredCnt}</strong></span></div>
              <div class="diag-quiz-opts">${opts.map(op => {
                let cls = '';
                if (ansState) { if (op.num === tLbl.num) cls = 'is-correct'; else if (qz.chosenOpt === op.num) cls = 'is-wrong'; }
                return `<button type="button" class="diag-quiz-opt ${cls}" data-diag-quiz-opt="${op.num}" data-diag-quiz-target="${tLbl.num}" data-diag-id="${esc(diag.id)}" data-diag-ch="${diag.chapterId}" data-diag-target-text="${esc(tLbl.text)}"><span>${esc(op.text)}</span>${ansState && op.num === tLbl.num ? '<span>✓</span>' : ''}${ansState && qz.chosenOpt === op.num && op.num !== tLbl.num ? '<span>✕</span>' : ''}</button>`;
              }).join('')}</div>
              ${ansState ? `<div class="diag-quiz-feedback ${ansState === 'correct' ? 'is-correct' : 'is-wrong'}"><div style="font-weight:800;margin-bottom:3px;">${ansState === 'correct' ? ('✓ ' + t('Correct!', 'सही!') + ' — ' + esc(tLbl.text)) : ('✕ ' + t('Correct:', 'सही उत्तर:') + ' ' + esc(tLbl.text))}</div><div style="font-size:11.5px;">${esc(note.fn)}</div><div style="margin-top:8px;display:flex;justify-content:flex-end;"><button type="button" class="btn btn-primary btn-sm" id="btnPortalDiagQuizNext" data-diag-id="${esc(diag.id)}">${qz.idx + 1 < totalParts ? t('Next Part →', 'अगला भाग →') : t('View Result →', 'परिणाम देखें →')}</button></div></div>` : ''}
            </div>`;
          }
        }

        bodyHtml = `
          <div class="qr-stat-strip">
            <span>🔬 <strong>${esc(dTitle)}</strong></span>
            <span>${dMode === 'explore' ? `${totalParts} ${t('Parts', 'भाग')}` : (dMode === 'match' ? `${t('Matched', 'मिले')}: <strong style="color:#10b981;">${matchedCnt}/${totalParts}</strong>` : `${t('Score', 'स्कोर')}: <strong style="color:#10b981;">${qz.score}/${totalParts}</strong>`)}</span>
          </div>
          <div class="diagram-picker-strip">
            ${diagrams.slice(0, 14).map((d, di) => `<button type="button" class="d3-filter-chip ${di === qrDiagramIdx ? 'active' : ''}" data-diag-select="${di}">${d.curated ? '⭐ ' : ''}${esc((useEnQr && d.titleEn ? d.titleEn : d.title).slice(0, 26))}</button>`).join('')}
          </div>
          <div class="diag-mode-bar" role="tablist">
            <button type="button" class="diag-mode-btn ${dMode === 'explore' ? 'active' : ''}" data-diag-mode="explore">🔍 ${t('Explore Parts', 'भाग जानें')}</button>
            <button type="button" class="diag-mode-btn ${dMode === 'match' ? 'active' : ''}" data-diag-mode="match">🧩 ${t('Match Labels', 'लेबल मिलाएँ')}</button>
            <button type="button" class="diag-mode-btn ${dMode === 'quiz' ? 'active' : ''}" data-diag-mode="quiz">🎯 ${t('Diagram Quiz', 'आरेख क्विज़')}</button>
            <button type="button" class="diag-mode-reset" id="btnPortalDiagResetTop" data-diag-id="${esc(diag.id)}">↻ ${t('Reset', 'रीसेट')}</button>
          </div>
          <div class="diagram-quiz-stage" data-diag-id="${esc(diag.id)}">${rendered.maskedSvg}</div>
          ${labHtml}`;
      }
    } else if (qrMode === 'last_hour') {
      const fullSubObj = loadSubjectFull(qrSubjectId) || { chapters: activeChapters };
      const digests = buildLastHourDigestPortal(fullSubObj.chapters || activeChapters, useEnQr);
      bodyHtml = `
        <div class="qr-stat-strip" style="align-items:center;">
          <div>
            <strong style="font-size:12.8px;color:var(--brand-dark);">⚡ ${esc(qrSubSummary ? formatSubjectName(qrSubSummary) : qrSubjectId)} — ${t('1-Page Last-Hour Sheet', '1-पेज लास्ट-आवर शीट')}</strong>
            <div style="font-size:11px;color:var(--muted);">${t(`All ${digests.length} chapters in 1 printable A4 pocket sheet.`, `सभी ${digests.length} अध्यायों के सूत्र व नियम 1 प्रिंटेबल A4 शीट में।`)}</div>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="btnPortalPrintLastHour" data-rev-action="print-last-hour">🖨️ ${t('Print 1-Page A4', '1-पेज A4 प्रिंट')}</button>
        </div>
        <div class="last-hour-grid ${isUrQr ? 'rtl-urdu' : ''}" ${isUrQr ? 'dir="rtl" lang="ur"' : ''}>
          ${digests.map(d => `
            <div class="last-hour-card">
              <div class="last-hour-ch-title">Ch ${d.chapterId}. ${esc(d.title)}</div>
              <ul class="last-hour-list">${d.items.map(it => `<li>${escMath(it)}</li>`).join('')}</ul>
            </div>`).join('')}
        </div>`;
    } else if (qrMode === 'weak_topics') {
      const rows = [];
      const subSummariesCh = (qrSubSummary && Array.isArray(qrSubSummary.chapterSummaries)) ? qrSubSummary.chapterSummaries : [];
      activeChapters.forEach(ch => {
        const chSum = subSummariesCh.find(c => Number(c.id) === Number(ch.id));
        const unitLbl = (chSum && chSum.unitLabel) || ch.unitLabel || '';
        const chName = chapterDisplayTitle(ch, useEnQr);
        const topics = getChapterTopicList(ch, useEnQr, qrSubjectId);
        topics.forEach(tp => {
          const key = `${qrSubjectId}:${ch.id}:${tp.slice(0, 80)}`;
          const stat = (quickRev.topicStats && quickRev.topicStats[key]) || null;
          const total = stat ? (stat.total || 0) : 0;
          const correct = stat ? (stat.correct || 0) : 0;
          const errors = stat && typeof stat.errors === 'number' ? stat.errors : Math.max(0, total - correct);
          const pct = total > 0 ? Math.round((correct / total) * 100) : -1;
          const status = pct < 0 ? 'unrevised' : (pct < 70 ? 'weak' : (pct >= 75 ? 'strong' : 'mid'));
          rows.push({
            chId: ch.id,
            chPath: `${unitLbl ? unitLbl + ' → ' : ''}Ch ${ch.id}: ${String(chName || '').slice(0, 26)}`,
            topic: tp, total: total, correct: correct, errors: errors, pct: pct, status: status
          });
        });
      });
      rows.sort((a, b) => {
        const rank = (s) => s === 'weak' ? 0 : s === 'unrevised' ? 1 : s === 'mid' ? 2 : 3;
        if (rank(a.status) !== rank(b.status)) return rank(a.status) - rank(b.status);
        if (a.status === 'weak' && b.status === 'weak' && b.errors !== a.errors) return b.errors - a.errors;
        return a.pct - b.pct;
      });
      const weakCnt = rows.filter(r => r.status === 'weak').length;
      const strongCnt = rows.filter(r => r.status === 'strong').length;
      bodyHtml = `
        <div class="qr-stat-strip">
          <span>🎯 <strong>${t('NCERT Sub-Topic Weakness Tracker', 'NCERT उप-टॉपिक कमज़ोरी ट्रैकर')}</strong> (${rows.length})</span>
          <span>${t('Weak', 'कमज़ोर')}: <strong style="color:var(--danger);">${weakCnt}</strong> · ${t('Strong', 'मज़बूत')}: <strong style="color:var(--ok);">${strongCnt}</strong></span>
        </div>
        <div style="font-size:11.2px;color:var(--muted);margin-bottom:7px;">${t('Auto-updates from wrong MCQs, <60% 2M/5M subjective scores, and Quick Revision drills.', 'गलत MCQ व 60% से कम अंक वाले 2M/5M उत्तरों से संबंधित NCERT उप-टॉपिक स्वतः कमज़ोर चिह्नित होते हैं।')}</div>
        <div class="weak-topic-list ${isUrQr ? 'rtl-urdu' : ''}" ${isUrQr ? 'dir="rtl" lang="ur"' : ''}>
          ${rows.slice(0, 30).map(r => {
            const errStr = r.errors > 0 ? ` · ${r.errors} ${t('err', 'त्रुटि')}` : '';
            const statusTxt = r.pct < 0
              ? t('Unrevised · Practice now', 'अपठित · अभी अभ्यास करें')
              : (r.status === 'weak'
                  ? `${r.pct}% (${r.correct}/${r.total}${errStr}) · ${t('Weak Topic', 'कमज़ोर टॉपिक')}`
                  : (r.status === 'strong' ? `${r.pct}% (${r.correct}/${r.total}) · ${t('Strong', 'मज़बूत')}` : `${r.pct}% (${r.correct}/${r.total})`));
            return `
              <div class="weak-topic-row ${r.status}">
                <div style="min-width:0;flex:1;">
                  <div class="weak-topic-title">${esc(r.topic)}</div>
                  <div class="weak-topic-meta">${esc(r.chPath)} · ${esc(statusTxt)}</div>
                </div>
                <div style="display:flex;gap:6px;direction:ltr;">
                  <button type="button" class="btn btn-sm" data-rev-action="drill-topic-fc" data-drill-topic-fc="${esc(r.topic)}">🃏 ${t('Cards', 'कार्ड')}</button>
                  <button type="button" class="btn btn-primary btn-sm" data-rev-action="drill-topic-tf" data-drill-topic-tf="${esc(r.topic)}">✓/✕ ${t('Drill', 'ड्रिल')}</button>
                </div>
              </div>`;
          }).join('')}
        </div>
      `;
    } else if (qrMode === 'rapid_sheet') {
      bodyHtml = activeChapters.slice(0, 4).map(chItem => {
        const facts = (useEnQr && Array.isArray(chItem.importantFactsEn) && chItem.importantFactsEn.length) ? chItem.importantFactsEn : (chItem.importantFacts || []);
        const keyGroups = (useEnQr && Array.isArray(chItem.keyPointGroupsEn) && chItem.keyPointGroupsEn.length) ? chItem.keyPointGroupsEn : (chItem.keyPointGroups || []);
        const tbl = (useEnQr && chItem.tableEn) ? chItem.tableEn : chItem.table;
        const exp27 = chItem.expected2027 || null;
        const expMcqs = exp27 && Array.isArray(exp27.mcqs) ? exp27.mcqs : [];
        const expShorts = exp27 && Array.isArray(exp27.shortQuestions) ? exp27.shortQuestions : [];
        return `
          <div class="rapid-sheet-box ${isUrQr ? 'rtl-urdu' : ''}" ${isUrQr ? 'dir="rtl" lang="ur"' : ''} style="margin-bottom:10px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
              <strong>⚡ Ch ${chItem.id}. ${esc(chapterDisplayTitle(chItem, useEnQr))}</strong>
              <button type="button" class="btn btn-sm" data-rev-action="open-notes" data-rev-open-notes="${esc(qrSubjectId)}" data-rev-ch="${chItem.id}">📖 ${t('Full A4 Notes', 'पूर्ण A4 नोट्स')}</button>
            </div>
            ${facts.length ? `<h4>${isUrQr ? 'اہم فارمولے اور VVI نکات' : t('Key Formulas, Exceptions & VVI Facts', 'मुख्य सूत्र, अपवाद और VVI तथ्य')}</h4><ul>${facts.slice(0, 6).map(f => `<li>${escMath(f)}</li>`).join('')}</ul>` : ''}
            ${keyGroups.length ? `<h4>${isUrQr ? 'فوری نظرثانی خلاصہ' : t('High-Yield Concept Summary', 'त्वरित अवधारणा सारांश')}</h4><ul>${keyGroups.slice(0, 4).map(g => `<li><strong>${escMath(g.heading)}:</strong> ${escMath((g.points || []).slice(0, 2).join(' · '))}</li>`).join('')}</ul>` : ''}
            ${tbl && Array.isArray(tbl.headers) && tbl.headers.length ? `
              <h4>${escMath(tbl.title || t('Quick Comparison Table', 'त्वरित तुलना तालिका'))}</h4>
              <div style="overflow-x:auto;">
                <table class="rapid-sheet-table">
                  <thead><tr>${tbl.headers.map(h => `<th>${escMath(h)}</th>`).join('')}</tr></thead>
                  <tbody>${(tbl.rows || []).slice(0, 4).map(r => `<tr>${r.map(c => `<td>${escMath(c)}</td>`).join('')}</tr>`).join('')}</tbody>
                </table>
              </div>` : ''}
            ${(expMcqs.length || expShorts.length) ? `
              <h4>🎯 ${isUrQr ? '2027 بورڈ متوقع نکات' : t('2027 Board Expected Pointers', '2027 बोर्ड संभावित बिंदु')}</h4>
              <ul>
                ${expMcqs.slice(0, 3).map(m => {
                  const opts = mcqOptionsList(m, useEnQr);
                  return `<li><strong>${escMath(mcqQuestionText(m, useEnQr))}</strong> → ${escMath(opts[Number(m.correctIndex) || 0] || '')}</li>`;
                }).join('')}
                ${expShorts.slice(0, 2).map(s => `<li><strong>2M:</strong> ${escMath(subjQuestionText(s, useEnQr))}</li>`).join('')}
              </ul>` : ''}
          </div>`;
      }).join('');
    } else if (qrMode === 'sprint') {
      if (!qrSprint) {
        bodyHtml = `
          <div class="rapid-sheet-box">
            <div style="font-weight:800;font-size:13.5px;color:var(--brand-dark);margin-bottom:4px;">🔥 ${t('10-Question Timed Active Recall Sprint', '10-प्रश्न टाइम्ड एक्टिव रिकॉल स्प्रिंट')}</div>
            <div class="weak-meta" style="margin-bottom:10px;">
              ${t('5-minute timer · Prioritizes Mistake Book, 2027 Expected & Selected Chapters VVI PYQs.', '5 मिनट टाइमर · मिस्टेक बुक, 2027 संभावित और चयनित अध्यायों के VVI PYQ को प्राथमिकता।')}
            </div>
            <div class="qr-stat-strip" style="padding-top:0;">
              <span>${t('Sprints Done', 'पूर्ण स्प्रिंट')}: <strong>${quickRev.sprintsCompleted || 0}</strong></span>
              <span>${t('Best Accuracy', 'सर्वश्रेष्ठ सटीकता')}: <strong style="color:var(--ok);">${quickRev.sprintBestScore || 0}%</strong></span>
            </div>
            <button type="button" class="btn btn-primary" style="width:100%;" id="btnStartQrSprint" data-rev-action="sprint-start">⚡ ${t('Start 10Q Sprint (5:00)', '10 प्रश्न स्प्रिंट शुरू करें (5:00)')}</button>
          </div>
        `;
      } else if (qrSprint.finished) {
        let score = 0;
        qrSprint.mcqs.forEach((m, i) => { if (qrSprint.answers[i] === Number(m.correctIndex)) score++; });
        const total = Math.max(1, qrSprint.mcqs.length);
        const pct = Math.round((score / total) * 100);
        bodyHtml = `
          <div class="rapid-sheet-box">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <strong style="font-size:14.5px;color:var(--brand-dark);">🏁 ${t('Sprint Complete!', 'स्प्रिंट पूर्ण!')}</strong>
              <strong style="font-size:18px;color:${pct >= 70 ? 'var(--ok)' : 'var(--warn)'};">${score}/${total} (${pct}%)</strong>
            </div>
            <div class="weak-meta" style="margin-bottom:10px;">
              ${t('Missed questions were automatically added to your Mistake Book & Topic Tracker.', 'गलत हुए प्रश्न स्वतः आपकी मिस्टेक बुक और टॉपिक ट्रैकर में अपडेट कर दिए गए हैं।')}
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-primary btn-sm" id="btnStartQrSprint" data-rev-action="sprint-start">↻ ${t('New 10Q Sprint', 'नया 10Q स्प्रिंट')}</button>
              <button type="button" class="btn btn-sm" data-qr-tab="weak_topics">🎯 ${t('Weak Topics', 'कमज़ोर टॉपिक')}</button>
              <button type="button" class="btn btn-sm" data-qr-tab="mistakes">📕 ${t('Mistakes', 'मिस्टेक')} (${quickRev.mistakes.length})</button>
            </div>
          </div>
        `;
      } else {
        const sp = qrSprint;
        const m = sp.mcqs[sp.idx];
        const isUrSp = sp.subjectId === 'urdu';
        const useEnSp = useEnglishFor(sp.subjectId);
        const opts = mcqOptionsList(m, useEnSp);
        const labels = isUrSp ? ['الف', 'ب', 'ج', 'د'] : ['A', 'B', 'C', 'D'];
        const picked = sp.answers[sp.idx];
        const answered = picked !== undefined;
        const pctProg = Math.round(((sp.idx + (answered ? 1 : 0)) / Math.max(1, sp.mcqs.length)) * 100);
        bodyHtml = `
          <div class="qr-stat-strip">
            <span><strong>Q${sp.idx + 1}/${sp.mcqs.length}</strong> ${m._tag ? '· ' + esc(m._tag) : ''}</span>
            <span id="qrSprintTimerEl" class="timer-box ${sp.remainingSec <= 60 ? 'low' : ''}">⏱ ${formatTime(sp.remainingSec)}</span>
          </div>
          <div class="sprint-progress-track"><div class="sprint-progress-fill" style="width:${pctProg}%;"></div></div>
          <div class="${isUrSp ? 'rtl-urdu' : ''}" ${isUrSp ? 'dir="rtl" lang="ur"' : ''}>
            <div class="q-head" style="margin-bottom:8px;">${escMath(mcqQuestionText(m, useEnSp))}</div>
            <div class="opt-list">
              ${opts.map((opt, oi) => {
                let cls = 'opt-btn';
                let badge = '';
                if (answered) {
                  if (oi === Number(m.correctIndex)) { cls += ' correct'; badge = ' ✓'; }
                  else if (oi === picked) { cls += ' wrong'; badge = ' ✗'; }
                }
                return `<button type="button" class="${cls}" data-rev-action="sprint-opt" data-qr-sprint-opt="${oi}" ${answered ? 'disabled' : ''}><strong>(${labels[oi] || oi})</strong><span>${escMath(opt)}${badge}</span></button>`;
              }).join('')}
            </div>
            ${answered ? `<div class="explain-box"><strong>${isUrSp ? 'درست جواب:' : t('Correct:', 'सही उत्तर:')} (${labels[m.correctIndex] || 'A'}) ${escMath(opts[m.correctIndex] || '')}</strong>${mcqExplanationText(m, useEnSp) ? ' — ' + escMath(mcqExplanationText(m, useEnSp)) : ''}</div>` : ''}
          </div>
          <div style="display:flex;justify-content:space-between;gap:8px;margin-top:10px;">
            <button type="button" class="btn btn-sm" id="btnCancelQrSprint" data-rev-action="sprint-cancel">${t('End Sprint', 'समाप्त करें')}</button>
            ${answered ? `<button type="button" class="btn btn-primary btn-sm" id="btnNextQrSprint" data-rev-action="sprint-next">${sp.idx + 1 < sp.mcqs.length ? t('Next Question →', 'अगला प्रश्न →') : t('View Result →', 'परिणाम देखें →')}</button>` : ''}
          </div>
        `;
      }
    } else if (qrMode === 'true_false') {
      const fullSubChsTf = (loadSubjectFull(qrSubjectId) || {}).chapters || activeChapters;
      const scopedTf = buildTrueFalseItems(qrSubjectId, activeChapters, qrTopicFilter);
      const tfItems = scopedTf.length ? scopedTf : buildTrueFalseItems(qrSubjectId, fullSubChsTf, '');
      if (!tfItems.length) {
        bodyHtml = `${topicBannerHtml}<div class="weak-meta">${t('No True/False statements available for this selection.', 'इस चयन के लिए सत्य/असत्य कथन उपलब्ध नहीं हैं।')}</div>`;
      } else {
        if (qrTfIdx >= tfItems.length) qrTfIdx = 0;
        const curTf = tfItems[qrTfIdx];
        const picked = qrTfAnswers[curTf.id];
        const answered = picked !== undefined;
        const isRight = answered && (picked === curTf.isTrue);
        const pct = Math.round(((qrTfIdx + 1) / tfItems.length) * 100);
        bodyHtml = `
          ${topicBannerHtml}
          <div class="qr-stat-strip">
            <span><strong>${qrTfIdx + 1}/${tfItems.length}</strong> · ${esc(curTf.topic || '')}</span>
            <span>${t('Speed True/False', 'रैपिड सत्य / असत्य')}</span>
          </div>
          <div class="sprint-progress-track"><div class="sprint-progress-fill" style="width:${pct}%;"></div></div>
          <div class="autoplay-card ${isUrQr ? 'rtl-urdu' : ''}" ${isUrQr ? 'dir="rtl" lang="ur"' : ''}>
            <div class="autoplay-text">${escMath(curTf.statement)}</div>
          </div>
          <div class="tf-btn-row">
            <button type="button" class="tf-choice-btn ${answered ? (curTf.isTrue ? 'correct' : (picked === true ? 'wrong' : '')) : ''}" data-rev-action="tf-pick" data-tf-pick="true" data-tf-id="${esc(curTf.id)}" data-tf-ans="${curTf.isTrue}" data-tf-ch="${curTf.chapterId}" data-tf-topic="${esc(curTf.topic || '')}" ${answered ? 'disabled' : ''}>✓ ${t('TRUE', 'सत्य')}</button>
            <button type="button" class="tf-choice-btn ${answered ? (!curTf.isTrue ? 'correct' : (picked === false ? 'wrong' : '')) : ''}" data-rev-action="tf-pick" data-tf-pick="false" data-tf-id="${esc(curTf.id)}" data-tf-ans="${curTf.isTrue}" data-tf-ch="${curTf.chapterId}" data-tf-topic="${esc(curTf.topic || '')}" ${answered ? 'disabled' : ''}>✕ ${t('FALSE', 'असत्य')}</button>
          </div>
          ${answered ? `<div class="explain-box" style="margin-top:10px;"><strong>${isRight ? '✓ ' + t('Correct!', 'बिल्कुल सही!') : '✕ ' + t('Incorrect.', 'गलत।')}</strong> ${t('Correct answer:', 'सही उत्तर:')} <strong>${escMath(curTf.answerText)}</strong>${curTf.explanation ? ' — ' + escMath(curTf.explanation) : ''}</div>` : ''}
          <div style="display:flex;justify-content:space-between;gap:8px;margin-top:10px;">
            <button type="button" class="btn btn-sm" data-rev-action="tf-nav" data-tf-nav="-1">◀ ${t('Prev', 'पिछला')}</button>
            <button type="button" class="btn btn-primary btn-sm" data-rev-action="tf-nav" data-tf-nav="1">${t('Next', 'अगला')} ▶</button>
          </div>
        `;
      }
    } else if (qrMode === 'fill_blank') {
      const fullSubChsFb = (loadSubjectFull(qrSubjectId) || {}).chapters || activeChapters;
      const scopedFb = buildFillBlankItems(qrSubjectId, activeChapters, qrTopicFilter);
      const fbItems = scopedFb.length ? scopedFb : buildFillBlankItems(qrSubjectId, fullSubChsFb, '');
      if (!fbItems.length) {
        bodyHtml = `${topicBannerHtml}<div class="weak-meta">${t('No Fill-in-the-Blank items available for this selection.', 'इस चयन के लिए रिक्त स्थान अभ्यास उपलब्ध नहीं हैं।')}</div>`;
      } else {
        if (qrFillIdx >= fbItems.length) qrFillIdx = 0;
        const curFb = fbItems[qrFillIdx];
        const ansRec = qrFillAnswers[curFb.id] || null;
        const answered = !!ansRec;
        const isCorrect = answered && !!ansRec.ok;
        const pct = Math.round(((qrFillIdx + 1) / fbItems.length) * 100);
        const slotHtml = answered
          ? `<span class="fb-blank-slot ${isCorrect ? 'is-correct' : 'is-wrong'}">${isCorrect ? '✓ ' : '✕ '}${escMath(ansRec.picked)}</span>`
          : `<span class="fb-blank-slot">________</span>`;
        const promptParts = String(curFb.prompt || '').split('________');
        const renderedPrompt = promptParts.length > 1
          ? promptParts.map(p => escMath(p)).join(slotHtml)
          : `${escMath(curFb.prompt)} ${slotHtml}`;
        const choices = Array.isArray(curFb.choices) && curFb.choices.length ? curFb.choices : [curFb.answer];
        const labels = isUrQr ? ['الف', 'ب', 'ج', 'د'] : ['A', 'B', 'C', 'D'];
        bodyHtml = `
          ${topicBannerHtml}
          <div class="qr-stat-strip">
            <span><strong>${qrFillIdx + 1}/${fbItems.length}</strong> · ${esc(curFb.topic || '')}</span>
            <span>${t('Word-Bank & Direct Input', 'शब्द-बैंक व टाइपिंग अभ्यास')}</span>
          </div>
          <div class="sprint-progress-track"><div class="sprint-progress-fill" style="width:${pct}%;"></div></div>
          <div class="autoplay-card ${isUrQr ? 'rtl-urdu' : ''}" ${isUrQr ? 'dir="rtl" lang="ur"' : ''}>
            <div class="autoplay-text" style="line-height:1.65;">${renderedPrompt}</div>
          </div>
          <div class="opt-list" style="margin-top:10px;">
            ${choices.map((chOpt, ci) => {
              let cls = 'opt-btn';
              let badge = '';
              const isExactAns = String(chOpt).trim().toLowerCase() === String(curFb.answer).trim().toLowerCase();
              const isPickedOpt = answered && String(ansRec.picked).trim().toLowerCase() === String(chOpt).trim().toLowerCase();
              if (answered) {
                if (isExactAns) { cls += ' correct'; badge = ' ✓'; }
                else if (isPickedOpt) { cls += ' wrong'; badge = ' ✕'; }
              }
              return `<button type="button" class="${cls}" data-rev-action="fb-pick" data-fb-id="${esc(curFb.id)}" data-fb-choice="${esc(chOpt)}" data-fb-answer="${esc(curFb.answer)}" data-fb-ch="${curFb.chapterId}" data-fb-topic="${esc(curFb.topic || '')}" ${answered ? 'disabled' : ''}><strong>(${labels[ci] || (ci + 1)})</strong><span>${escMath(chOpt)}${badge}</span></button>`;
            }).join('')}
          </div>
          ${!answered ? `
            <div class="fb-text-form">
              <input type="text" class="fb-text-input" id="inputPortalFbAnswer" placeholder="${t('Or type exact answer here…', 'या यहाँ सही उत्तर टाइप करें…')}" data-fb-id="${esc(curFb.id)}" data-fb-answer="${esc(curFb.answer)}" data-fb-ch="${curFb.chapterId}" data-fb-topic="${esc(curFb.topic || '')}" />
              <button type="button" class="btn btn-primary btn-sm" data-rev-action="fb-submit-text" data-fb-id="${esc(curFb.id)}" data-fb-answer="${esc(curFb.answer)}" data-fb-ch="${curFb.chapterId}" data-fb-topic="${esc(curFb.topic || '')}">${t('Check', 'जाँचें')} ✓</button>
            </div>` : ''}
          ${answered ? `<div class="explain-box" style="margin-top:10px;">
            <strong>${isCorrect ? '✓ ' + t('Correct!', 'बिल्कुल सही!') : '✕ ' + t('Incorrect.', 'गलत।')}</strong>
            ${t('Right NCERT Answer:', 'सही NCERT उत्तर:')} <strong>${escMath(curFb.answer)}</strong>
            ${curFb.hint ? `<div style="margin-top:4px;font-size:11.6px;opacity:.92;">💡 ${escMath(curFb.hint)}</div>` : ''}
          </div>` : ''}
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;justify-content:space-between;">
            <button type="button" class="btn btn-sm" data-rev-action="fb-nav" data-fb-nav="-1">◀ ${t('Prev', 'पिछला')}</button>
            ${answered ? `<button type="button" class="btn btn-sm" data-rev-action="fb-reset" data-fb-id="${esc(curFb.id)}">↻ ${t('Retry', 'पुनः प्रयास')}</button>` : ''}
            <button type="button" class="btn btn-primary btn-sm" data-rev-action="fb-nav" data-fb-nav="1">${t('Next', 'अगला')} ▶</button>
          </div>
        `;
      }
    } else if (qrMode === 'autoplay') {
      const fullSubChsAp = (loadSubjectFull(qrSubjectId) || {}).chapters || activeChapters;
      const scopedStream = buildMultiChapterOneLiners(qrSubjectId, activeChapters);
      const stream = scopedStream.length ? scopedStream : buildMultiChapterOneLiners(qrSubjectId, fullSubChsAp);
      if (stream.length === 0) {
        bodyHtml = `<div class="weak-meta">${t('No one-liners available for this selection.', 'इस चयन के लिए वन-लाइनर उपलब्ध नहीं हैं।')}</div>`;
      } else {
        if (qrAutoPlayIdx >= stream.length) qrAutoPlayIdx = 0;
        const item = stream[qrAutoPlayIdx];
        const pct = Math.round(((qrAutoPlayIdx + 1) / stream.length) * 100);
        bodyHtml = `
          <div class="qr-stat-strip">
            <span><strong>${qrAutoPlayIdx + 1} / ${stream.length}</strong> · ${esc(item.tag)}</span>
            <span style="font-size:11.2px;color:var(--brand);font-weight:800;">${qrAutoPlayRunning ? t('▶ Playing', '▶ चालू') : t('⏸ Paused', '⏸ रुका')}</span>
          </div>
          <div class="sprint-progress-track"><div class="sprint-progress-fill" style="width:${pct}%;"></div></div>
          <div class="autoplay-card ${isUrQr ? 'rtl-urdu' : ''}" ${isUrQr ? 'dir="rtl" lang="ur"' : ''}>
            <div class="autoplay-text">${escMath(item.lead)}</div>
            <div class="autoplay-sub">${escMath(item.detail)}</div>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:10px;">
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm" data-rev-action="autoplay-nav" data-autoplay-nav="-1">◀</button>
              <button type="button" class="btn btn-primary btn-sm" id="btnAutoPlayToggle" data-rev-action="autoplay-toggle">${qrAutoPlayRunning ? `⏸ ${t('Pause', 'रोकें')}` : `▶ ${t('Auto-Play', 'ऑटो-प्ले')}`}</button>
              <button type="button" class="btn btn-sm" data-rev-action="autoplay-nav" data-autoplay-nav="1">▶</button>
              <button type="button" class="btn btn-sm ${qrAutoPlayAudio ? 'btn-ok' : ''}" id="btnAutoPlayAudio" data-rev-action="autoplay-audio">${qrAutoPlayAudio ? `🔊 ${t('Audio On', 'ऑडियो चालू')}` : `🔇 ${t('Read Aloud', 'सुनें')}`}</button>
            </div>
            <div class="seg-group" style="max-width:170px;">
              <button type="button" class="seg-btn ${qrAutoPlaySpeedMs === 2500 ? 'active' : ''}" data-rev-action="autoplay-speed" data-autoplay-speed="2500">2.5s</button>
              <button type="button" class="seg-btn ${qrAutoPlaySpeedMs === 4000 ? 'active' : ''}" data-rev-action="autoplay-speed" data-autoplay-speed="4000">4s</button>
              <button type="button" class="seg-btn ${qrAutoPlaySpeedMs === 6000 ? 'active' : ''}" data-rev-action="autoplay-speed" data-autoplay-speed="6000">6s</button>
            </div>
          </div>
        `;
      }
    } else if (qrMode === 'match') {
      const fullSubChsM = (loadSubjectFull(qrSubjectId) || {}).chapters || activeChapters;
      const round = ensureMatchRound(qrSubjectId, activeChapters, false) || ensureMatchRound(qrSubjectId, fullSubChsM, false);
      if (!round) {
        bodyHtml = `<div class="weak-meta">${t('Not enough pairs in this selection for Match-the-Following.', 'इस चयन में मिलान अभ्यास के लिए पर्याप्त जोड़े नहीं हैं।')}</div>`;
      } else {
        const matchedSet = new Set((round.matchedIds || []).map(id => String(id == null ? '' : id).trim()));
        const selLeftId = round.selectedLeft != null ? String(round.selectedLeft).trim() : '';
        const selRightId = round.selectedRight != null ? String(round.selectedRight).trim() : '';
        const wrongLeftId = round.wrongPair ? String(round.wrongPair.left == null ? '' : round.wrongPair.left).trim() : '';
        const wrongRightId = round.wrongPair ? String(round.wrongPair.right == null ? '' : round.wrongPair.right).trim() : '';
        const doneAll = matchedSet.size >= round.leftItems.length;
        bodyHtml = `
          <div class="qr-stat-strip">
            <span>${t('Matched', 'सही मिलान')}: <strong style="color:var(--ok);">${matchedSet.size}/${round.leftItems.length}</strong> · ${t('Tries', 'प्रयास')}: <strong>${round.attempts}</strong></span>
            <button type="button" class="btn btn-sm" id="btnMatchShuffle">↻ ${t('New Round', 'नया सेट')}</button>
          </div>
          ${doneAll
            ? `<div class="explain-box" style="margin-bottom:10px;border-color:var(--ok);background:var(--ok-soft);color:var(--ok);"><strong>🎉 ${t('All pairs matched accurately!', 'सभी जोड़े सही मिलान हो गए!')}</strong></div>`
            : `<div class="weak-meta" style="margin-bottom:8px;">${t('Tap any term on the left, then tap its matching answer on the right (either side works first).', 'बाईं ओर एक विषय चुनें, फिर दाईं ओर उसका सही उत्तर टैप करें।')}</div>`}
          <div class="match-grid ${isUrQr ? 'rtl-urdu' : ''}" ${isUrQr ? 'dir="rtl" lang="ur"' : ''}>
            <div class="match-col">
              ${round.leftItems.map(li => {
                const itemId = String(li.id == null ? '' : li.id).trim();
                const isMatched = matchedSet.has(itemId);
                const isSel = !isMatched && selLeftId === itemId;
                const isWrong = !isMatched && wrongLeftId === itemId;
                const cls = `match-item ${isMatched ? 'matched' : isWrong ? 'wrong' : isSel ? 'selected' : ''}`;
                const inlineStyle = isMatched
                  ? 'background:#10b981 !important;border:2px solid #059669 !important;color:#ffffff !important;opacity:1 !important;'
                  : (isWrong
                      ? 'background:#ef4444 !important;border:2px solid #dc2626 !important;color:#ffffff !important;opacity:1 !important;'
                      : (isSel
                          ? 'background:rgba(59,130,246,0.22) !important;border:2px solid #3b82f6 !important;color:inherit !important;opacity:1 !important;'
                          : ''));
                return `<button type="button" class="${cls}"${inlineStyle ? ` style="${inlineStyle}"` : ''} data-match-left="${esc(itemId)}" ${isMatched ? 'disabled' : ''}>${isMatched ? '✓ ' : ''}${escMath(li.text)}</button>`;
              }).join('')}
            </div>
            <div class="match-col">
              ${round.rightItems.map(ri => {
                const itemId = String(ri.id == null ? '' : ri.id).trim();
                const isMatched = matchedSet.has(itemId);
                const isSel = !isMatched && selRightId === itemId;
                const isWrong = !isMatched && wrongRightId === itemId;
                const cls = `match-item ${isMatched ? 'matched' : isWrong ? 'wrong' : isSel ? 'selected' : ''}`;
                const inlineStyle = isMatched
                  ? 'background:#10b981 !important;border:2px solid #059669 !important;color:#ffffff !important;opacity:1 !important;'
                  : (isWrong
                      ? 'background:#ef4444 !important;border:2px solid #dc2626 !important;color:#ffffff !important;opacity:1 !important;'
                      : (isSel
                          ? 'background:rgba(59,130,246,0.22) !important;border:2px solid #3b82f6 !important;color:inherit !important;opacity:1 !important;'
                          : ''));
                return `<button type="button" class="${cls}"${inlineStyle ? ` style="${inlineStyle}"` : ''} data-match-right="${esc(itemId)}" ${isMatched ? 'disabled' : ''}>${isMatched ? '✓ ' : ''}${escMath(ri.text)}</button>`;
              }).join('')}
            </div>
          </div>
        `;
      }
    } else {
      const tbl = activeCh ? ((useEnQr && activeCh.tableEn) ? activeCh.tableEn : activeCh.table) : null;
      const drillRows = (tbl && Array.isArray(tbl.rows) && tbl.rows.length)
        ? tbl.rows.slice(0, 4).map((r, ri) => ({
            id: `tbl_${qrSubjectId}_${qrChapterId}_${ri}`,
            prompt: `${tbl.headers[0] || t('Topic', 'विषय')}: ${r[0] || ''}`,
            answer: tbl.headers.slice(1).map((h, hi) => `${h}: ${r[hi + 1] || ''}`).join(' | ')
          }))
        : ((useEnQr && activeCh && activeCh.importantFactsEn ? activeCh.importantFactsEn : (activeCh && activeCh.importantFacts) || []).slice(0, 4).map((f, fi) => ({
            id: `fact_${qrSubjectId}_${qrChapterId}_${fi}`,
            prompt: t(`Recall Key Formula / Fact #${fi + 1}`, `मुख्य सूत्र / तथ्य #${fi + 1} याद करें`),
            answer: f
          })));
      bodyHtml = `
        <div style="margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <strong style="font-size:12.6px;color:var(--brand-dark);">📕 ${t('Mistake Book Auto-Queue', 'मिस्टेक बुक ऑटो-क्यू')} (${mistakeCount})</strong>
            ${mistakeCount > 0 ? `<button type="button" class="btn btn-sm" id="btnClearAllMistakes" data-rev-action="mistakes-clear">${t('Clear All', 'सभी साफ करें')}</button>` : ''}
          </div>
          ${mistakeCount === 0
            ? `<div class="weak-meta">${t('No mistakes logged yet! Wrong MCQs or <60% 2M/5M subjective answers appear here automatically.', 'अभी कोई गलती दर्ज नहीं है! गलत MCQ या 60% से कम अंक वाले 2M/5M उत्तर यहाँ स्वतः जुड़ते हैं।')}</div>`
            : quickRev.mistakes.slice(0, 12).map(mk => {
                const isUrM = mk.subjectId === 'urdu';
                const useEnM = useEnglishFor(mk.subjectId);
                const isSubj = mk.kind === 'short' || mk.kind === 'long';
                const opts = mcqOptionsList(mk, useEnM);
                const pts = (useEnM && Array.isArray(mk.modelPointsEn) && mk.modelPointsEn.length) ? mk.modelPointsEn : (mk.modelPoints || []);
                const rev = !!qrDrillRevealed[mk.id];
                const kindBadge = isSubj
                  ? `${mk.kind === 'long' ? '5M' : '2M'} ${t('Subjective', 'सब्जेक्टिव')}${typeof mk.awardedScore === 'number' && mk.maxMarks ? ` · ${mk.awardedScore}/${mk.maxMarks}` : ''}`
                  : 'MCQ';
                const topicTag = mk.subTopicLabel
                  ? `${mk.unitLabel ? mk.unitLabel + ' → ' : ''}Ch ${mk.chapterId || 1} → ${mk.subTopicLabel}`
                  : `Ch ${mk.chapterId || 1}`;
                return `
                  <div class="drill-item ${isUrM ? 'rtl-urdu' : ''}" ${isUrM ? 'dir="rtl" lang="ur"' : ''}>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:4px;direction:ltr;">
                      <span class="rubric-engine-tag" style="${isSubj ? 'background:rgba(220,38,38,.12);color:var(--danger);' : ''}">${esc(kindBadge)}</span>
                      <span style="font-size:10.8px;color:var(--muted);font-weight:700;">🎯 ${esc(topicTag)}</span>
                    </div>
                    <div style="font-weight:700;font-size:12.6px;">${escMath(mcqQuestionText(mk, useEnM))}</div>
                    ${isSubj && Array.isArray(mk.missedPoints) && mk.missedPoints.length ? `<div style="margin-top:4px;font-size:11.3px;color:var(--danger);"><strong>${t('Missed NCERT Points:', 'छूटे NCERT बिंदु:')}</strong> ${escMath(mk.missedPoints.slice(0, 2).join(' · '))}</div>` : ''}
                    ${rev ? (isSubj
                      ? `<div class="drill-ans"><strong>✓ ${t('Official NCERT Marking Key:', 'आधिकारिक NCERT मार्किंग बिंदु:')}</strong><ul style="margin:4px 0 0 16px;padding:0;">${pts.map(p => `<li>${escMath(p)}</li>`).join('')}</ul></div>`
                      : `<div class="drill-ans"><strong>✓ ${escMath(opts[Number(mk.correctIndex) || 0] || '')}</strong>${mcqExplanationText(mk, useEnM) ? ' — ' + escMath(mcqExplanationText(mk, useEnM)) : ''}</div>`) : ''}
                    <div style="display:flex;gap:6px;margin-top:6px;direction:ltr;">
                      <button type="button" class="btn btn-sm" data-rev-action="drill-reveal" data-qr-reveal="${esc(mk.id)}">${rev ? t('Hide', 'छुपाएं') : t('Reveal Answer', 'उत्तर देखें')}</button>
                      <button type="button" class="btn btn-ok btn-sm" data-rev-action="mistake-master" data-qr-master-mistake="${esc(mk.id)}">✓ ${t('Mastered', 'याद हो गया')}</button>
                    </div>
                  </div>`;
              }).join('')}
        </div>
        <div>
          <strong style="font-size:12.6px;color:var(--brand-dark);display:block;margin-bottom:6px;">🧪 ${t('Formula & Table Active-Recall Drill', 'सूत्र एवं तालिका अभ्यास')}</strong>
          ${drillRows.map(dr => {
            const rev = !!qrDrillRevealed[dr.id];
            return `
              <div class="drill-item ${isUrQr ? 'rtl-urdu' : ''}" ${isUrQr ? 'dir="rtl" lang="ur"' : ''}>
                <div style="font-weight:700;font-size:12.4px;">${escMath(dr.prompt)}</div>
                ${rev ? `<div class="drill-ans">${escMath(dr.answer)}</div>` : ''}
                <div style="margin-top:6px;direction:ltr;">
                  <button type="button" class="btn btn-sm" data-rev-action="drill-reveal" data-qr-reveal="${esc(dr.id)}">${rev ? t('Hide Key', 'छुपाएं') : t('Check Answer', 'उत्तर जांचें')}</button>
                </div>
              </div>`;
          }).join('')}
        </div>
      `;
    }

    const html = `
      <div class="subhdr-sticky">
        <div class="subhdr-title-wrap">
          <div class="subhdr-title">⚡ ${t('Quick Revision Studio', 'क्विक रिवीज़न स्टूडियो')}</div>
          <div class="subhdr-sub">${activeChIds.length} ${t('Ch Scope', 'अध्याय')} · ${t('Active Recall Modes', 'एक्टिव रिकॉल मोड')}</div>
        </div>
        ${renderSubHeaderQuickActionsHtml()}
      </div>
      <div class="qr-controls-row" style="margin-bottom:10px;">
        <button type="button" class="picker-trigger" data-open-sheet="qrSubject">
          <span class="picker-trigger-text">${esc(qrSubSummary ? formatSubjectName(qrSubSummary) : '')}</span>
          <span class="picker-trigger-caret">▾</span>
        </button>
        <button type="button" class="picker-trigger ${isUrQr ? 'rtl-urdu' : ''}" data-open-sheet="qrChapter" ${isUrQr ? 'dir="rtl" lang="ur"' : ''}>
          <span class="picker-trigger-text">${esc(chTriggerLbl)}</span>
          <span class="picker-trigger-caret">▾</span>
        </button>
      </div>
      <div class="rev-quick-tools-row">
        <button type="button" class="btn btn-primary btn-sm" id="btnOpenPortalChapterQuiz">✓ ${t('10-Q Chapter Quiz', '10-Q अध्याय क्विज़')}</button>
        <button type="button" class="btn btn-sm" id="btnOpenPortalSnapFc">📷 ${t('Snap-to-Flashcard', 'फ़ोटो से फ़्लैशकार्ड')}</button>
        <button type="button" class="btn btn-sm" id="btnOpenPortalFormulaSheet">📐 ${t('All-Formula Pocket Sheet', 'ऑल-फ़ॉर्मूला शीट')}</button>
      </div>
      ${renderPortalFocusBarHtml(qrSubjectId, activeCh ? activeCh.id : qrChapterId, activeCh ? (isUrQr ? `سبق ${activeCh.id}: ${activeCh.titleHindi}` : `Ch ${activeCh.id}: ${chapterDisplayTitle(activeCh, useEnQr)}`) : `Ch ${qrChapterId}`)}
      ${qrMultiScopeBannerHtml}
      <div class="rev-mode-strip" role="tablist">
        <button type="button" class="rev-mode-btn ${qrMode === 'chapter_quiz' ? 'active' : ''}" data-qr-tab="chapter_quiz"><span>✓</span><span>${t('10-Q Chapter Quiz', '10-Q अध्याय क्विज़')}</span></button>
        <button type="button" class="rev-mode-btn ${qrMode === 'due_today' ? 'active' : ''} ${dueTodayCount > 0 ? 'due-pulse' : ''}" data-qr-tab="due_today"><span>⏰</span><span>${t('Due Today', 'आज देय')}${dueTodayCount ? ` (${dueTodayCount})` : ''}</span></button>
        <button type="button" class="rev-mode-btn ${qrMode === 'flashcards' ? 'active' : ''}" data-qr-tab="flashcards"><span>🃏</span><span>${t('Flashcards', 'फ्लैशकार्ड')}</span></button>
        <button type="button" class="rev-mode-btn ${qrMode === 'diagram_quiz' ? 'active' : ''}" data-qr-tab="diagram_quiz"><span>🔬</span><span>${t('Diagram Quiz', 'आरेख क्विज़')}</span></button>
        <button type="button" class="rev-mode-btn ${qrMode === 'last_hour' ? 'active' : ''}" data-qr-tab="last_hour"><span>⚡</span><span>${t('Last-Hour Sheet', '1-पेज शीट')}</span></button>
        <button type="button" class="rev-mode-btn ${qrMode === 'weak_topics' ? 'active' : ''}" data-qr-tab="weak_topics"><span>🎯</span><span>${t('Weak Topics', 'कमज़ोर टॉपिक')}</span></button>
        <button type="button" class="rev-mode-btn ${qrMode === 'rapid_sheet' ? 'active' : ''}" data-qr-tab="rapid_sheet"><span>📄</span><span>${t('5-Min Sheet', '5-मिनट शीट')}</span></button>
        <button type="button" class="rev-mode-btn ${qrMode === 'sprint' ? 'active' : ''}" data-qr-tab="sprint"><span>🔥</span><span>${t('10-Q Sprint', '10-Q स्प्रिंट')}</span></button>
        <button type="button" class="rev-mode-btn ${qrMode === 'true_false' ? 'active' : ''}" data-qr-tab="true_false"><span>✓/✕</span><span>${t('True/False', 'सत्य/असत्य')}</span></button>
        <button type="button" class="rev-mode-btn ${qrMode === 'fill_blank' ? 'active' : ''}" data-qr-tab="fill_blank"><span>✎</span><span>${t('Fill Blanks', 'रिक्त स्थान')}</span></button>
        <button type="button" class="rev-mode-btn ${qrMode === 'autoplay' ? 'active' : ''}" data-qr-tab="autoplay"><span>▶</span><span>${t('Auto-Play', 'ऑटो-प्ले')}</span></button>
        <button type="button" class="rev-mode-btn ${qrMode === 'match' ? 'active' : ''}" data-qr-tab="match"><span>🔗</span><span>${t('Match Pairs', 'मिलान करें')}</span></button>
        <button type="button" class="rev-mode-btn ${qrMode === 'mistakes' ? 'active' : ''}" data-qr-tab="mistakes"><span>📕</span><span>${t('Mistakes', 'मिस्टेक')} (${mistakeCount})</span></button>
      </div>
      <div class="card">
        ${bodyHtml}
      </div>
      ${renderBottomSheetHtml()}
      ${renderPortalExtraModalsHtml()}
    `;

    document.getElementById('app').innerHTML = html;
    bindRevisionEvents();
    bindBottomSheetEvents();
    bindPortalExtraModalEvents();
  }

  function bindRevisionEvents() {
    bindSubHeaderQuickActions();

    // Single idempotent delegated click + keydown listener on #app for ALL Quick Revision modes:
    // Diagram Quiz (incl. SVG pins & bidirectional label matching), Match Pairs, Chapter Quiz,
    // Flashcards, Due Today, True/False, Fill Blanks, 10-Q Sprint, Weak Topics, Auto-Play, Mistakes, Formula Sheet & Snap-to-Flashcard
    const portalAppRoot = document.getElementById('app');
    if (portalAppRoot && !portalQrDelegatedBound) {
      portalQrDelegatedBound = true;
      const getCurActiveChapters = () => {
        const s = subjectSummaryById(qrSubjectId) || loadSubjectsIndex()[0];
        return getQrActiveChapters(qrSubjectId, s);
      };
      const getCurAutoPlayStream = () => {
        const actChs = getCurActiveChapters();
        const fullSubChs = (loadSubjectFull(qrSubjectId) || {}).chapters || actChs;
        const scoped = buildMultiChapterOneLiners(qrSubjectId, actChs);
        return scoped.length ? scoped : buildMultiChapterOneLiners(qrSubjectId, fullSubChs);
      };
      const resetPortalDiag = (diagId) => {
        if (!diagId) return;
        if (portalDiagWrongTimer) { clearTimeout(portalDiagWrongTimer); portalDiagWrongTimer = null; }
        qrDiagramRevealed[diagId] = {};
        qrDiagramMatchMatched[diagId] = {};
        qrDiagramMatchSelectedPin[diagId] = null;
        qrDiagramMatchSelectedLabel[diagId] = null;
        qrDiagramMatchLastMatched[diagId] = null;
        qrDiagramMatchWrong[diagId] = null;
        qrDiagramMatchMistakes[diagId] = 0;
        delete qrDiagramQuizState[diagId];
        renderRevisionView();
      };
      const evaluatePortalDiagPair = (diagId, pinNum, labelNum, labelTextHint) => {
        const pNum = Number(pinNum);
        const lNum = Number(labelNum);
        if (!diagId || !pNum || !lNum) return;
        if (!qrDiagramMatchMatched[diagId]) qrDiagramMatchMatched[diagId] = {};
        const mm = qrDiagramMatchMatched[diagId];
        if (mm[pNum] || mm[lNum]) return;
        if (portalDiagWrongTimer) { clearTimeout(portalDiagWrongTimer); portalDiagWrongTimer = null; }
        if (pNum === lNum) {
          mm[pNum] = true;
          qrDiagramMatchWrong[diagId] = null;
          qrDiagramMatchSelectedPin[diagId] = null;
          qrDiagramMatchSelectedLabel[diagId] = null;
          let resolvedTxt = labelTextHint || '';
          if (!resolvedTxt) {
            const pillEl = portalAppRoot.querySelector(`[data-diagram-label="${lNum}"][data-diag-id="${diagId}"]`);
            resolvedTxt = pillEl ? (pillEl.getAttribute('data-diag-label-text') || '') : '';
          }
          qrDiagramMatchLastMatched[diagId] = { num: pNum, text: resolvedTxt || ('Part ' + pNum) };
          recordTodayStudyDatePortal();
          triggerCompletionPop(t('Pin Matched!', 'पिन सही मिलान!'));
          renderRevisionView();
        } else {
          qrDiagramMatchWrong[diagId] = { pin: pNum, labelNum: lNum };
          qrDiagramMatchMistakes[diagId] = (qrDiagramMatchMistakes[diagId] || 0) + 1;
          qrDiagramMatchSelectedPin[diagId] = null;
          qrDiagramMatchSelectedLabel[diagId] = null;
          renderRevisionView();
          portalDiagWrongTimer = setTimeout(() => {
            portalDiagWrongTimer = null;
            const cw = qrDiagramMatchWrong[diagId];
            if (cw && Number(cw.pin) === pNum && Number(cw.labelNum) === lNum) {
              qrDiagramMatchWrong[diagId] = null;
              renderRevisionView();
            }
          }, 600);
        }
      };
      const evaluatePortalMatch = (leftId, rightId) => {
        if (!qrMatch) return;
        const normLeft = String(leftId == null ? '' : leftId).trim();
        const normRight = String(rightId == null ? '' : rightId).trim();
        if (!normLeft || !normRight) return;
        if (portalMatchWrongTimer) { clearTimeout(portalMatchWrongTimer); portalMatchWrongTimer = null; }
        qrMatch.attempts += 1;
        if (normLeft === normRight) {
          const existing = new Set((qrMatch.matchedIds || []).map(id => String(id == null ? '' : id).trim()));
          if (!existing.has(normLeft)) {
            qrMatch.matchedIds = (qrMatch.matchedIds || []).map(id => String(id == null ? '' : id).trim()).concat([normLeft]);
          }
          qrMatch.selectedLeft = null;
          qrMatch.selectedRight = null;
          qrMatch.wrongPair = null;
          recordTodayStudyDatePortal();
          const doneAll = qrMatch.matchedIds.length >= qrMatch.leftItems.length;
          triggerCompletionPop(doneAll ? t('All Pairs Matched!', 'सभी जोड़े सही मिलान!') : t('Matched!', 'सही मिलान!'));
          renderRevisionView();
        } else {
          qrMatch.wrongPair = { left: normLeft, right: normRight };
          qrMatch.selectedLeft = null;
          qrMatch.selectedRight = null;
          renderRevisionView();
          portalMatchWrongTimer = setTimeout(() => {
            portalMatchWrongTimer = null;
            if (qrMatch && qrMatch.wrongPair && String(qrMatch.wrongPair.left).trim() === normLeft && String(qrMatch.wrongPair.right).trim() === normRight) {
              qrMatch.wrongPair = null;
              renderRevisionView();
            }
          }, 600);
        }
      };
      const normFbStr = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9\u0900-\u097f\u0600-\u06ff]+/g, ' ').replace(/\s+/g, ' ').trim();
      const gradePortalFillBlank = (id, pickedVal, answerVal, chNum, topic) => {
        if (!id || !String(pickedVal || '').trim()) return;
        const nPick = normFbStr(pickedVal);
        const nAns = normFbStr(answerVal);
        const ok = nPick === nAns || (nPick.length >= 4 && nAns.includes(nPick)) || (nAns.length >= 4 && nPick.includes(nAns));
        qrFillAnswers[id] = { picked: String(pickedVal).trim(), ok: ok };
        qrFillRevealed[id] = true;
        qrFillGraded[id] = ok ? 'ok' : 'miss';
        if (topic) recordTopicAttempt(qrSubjectId, chNum, topic, ok);
        recordTodayStudyDatePortal();
        if (ok) triggerCompletionPop(t('Spot On!', 'बिल्कुल सही!'));
        renderRevisionView();
      };
      const ratePortalFlashcard = (rawRate, cid, chNum, topic) => {
        const status = (rawRate === 'hard' || rawRate === 'revise') ? 'revise' : 'known';
        const actChs = getCurActiveChapters();
        const curCards = buildMultiChapterFlashcards(qrSubjectId, actChs, qrTopicFilter);
        const curC = curCards.find(c => c.id === cid) || curCards[qrCardIdx];
        if (cid) {
          const sched = scheduleSpacedPortal(quickRev.cardMastery[cid], status, {
            subjectId: qrSubjectId,
            chapterId: chNum,
            front: curC ? curC.front : '',
            back: curC ? curC.back : '',
            tag: curC ? curC.tag : '',
            topic: topic
          });
          if (rawRate === 'easy') {
            sched.intervalDays = 7;
            sched.nextReviewAt = Date.now() + 7 * ONE_DAY_MS_PORTAL;
          }
          quickRev.cardMastery[cid] = sched;
          const dp = getDailyProgressPortal();
          dp.cardsReviewed += 1;
          persistQuickRev();
          recordTodayStudyDatePortal();
          if (status === 'known') {
            triggerCompletionPop(dp.cardsReviewed === 10 ? t('Daily 10-Card Goal Done!', 'दैनिक 10 कार्ड लक्ष्य पूर्ण!') : (rawRate === 'easy' ? t('Easy (+7d)!', 'आसान (+7 दिन)!') : t('Card Mastered!', 'कार्ड याद हो गया!')));
          }
        }
        if (topic) recordTopicAttempt(qrSubjectId, chNum, topic, status === 'known');
        qrCardFlipped = false;
        qrCardIdx++;
        renderRevisionView();
      };
      const ratePortalDueCard = (rawRate, kind, id, subId, chNum, topic) => {
        const status = (rawRate === 'hard' || rawRate === 'revise') ? 'revise' : 'known';
        if (kind === 'mistake') {
          if (status === 'known') clearMistakeById(id);
        } else if (id) {
          const sched = scheduleSpacedPortal(quickRev.cardMastery[id], status);
          if (rawRate === 'easy') {
            sched.intervalDays = 7;
            sched.nextReviewAt = Date.now() + 7 * ONE_DAY_MS_PORTAL;
          }
          quickRev.cardMastery[id] = sched;
        }
        const dp = getDailyProgressPortal();
        dp.cardsReviewed += 1;
        persistQuickRev();
        recordTodayStudyDatePortal();
        if (status === 'known') triggerCompletionPop(t('Review Complete!', 'रिवीज़न पूर्ण!'));
        if (topic) recordTopicAttempt(subId, chNum, topic, status === 'known');
        qrDueFlipped = false;
        if (status === 'revise') qrDueIdx++;
        renderRevisionView();
      };

      portalAppRoot.addEventListener('keydown', (ev) => {
        if (ev.key !== 'Enter') return;
        const inp = ev.target && ev.target.closest ? ev.target.closest('#inputPortalFbAnswer') : null;
        if (!inp) return;
        ev.preventDefault();
        gradePortalFillBlank(
          inp.getAttribute('data-fb-id') || '',
          inp.value || '',
          inp.getAttribute('data-fb-answer') || '',
          Number(inp.getAttribute('data-fb-ch') || qrChapterId),
          inp.getAttribute('data-fb-topic') || ''
        );
      });

      portalAppRoot.addEventListener('click', (ev) => {
        const rawTarget = ev.target;
        if (!rawTarget || typeof rawTarget.closest !== 'function') return;

        if (rawTarget.closest('#btnOpenPortalChapterQuiz')) {
          const curActiveChs = getCurActiveChapters();
          qrMode = 'chapter_quiz';
          const firstCh = curActiveChs[0];
          if (firstCh) portalChapterQuiz = buildPortalChapter10Quiz(qrSubjectId, firstCh);
          renderRevisionView();
          return;
        }
        if (rawTarget.closest('#btnOpenPortalSnapFc')) {
          snapSubjectId = qrSubjectId;
          snapChapterId = qrChapterId || 1;
          snapStatus = '';
          snapModalOpen = true;
          renderRevisionView();
          return;
        }
        if (rawTarget.closest('#btnOpenPortalFormulaSheet')) {
          if (typeof window.openFormulaPocketSheet === 'function') {
            window.openFormulaPocketSheet(qrSubjectId, 'ALL');
          }
          return;
        }
        const qrTabBtn = rawTarget.closest('[data-qr-tab]');
        if (qrTabBtn) {
          const nextMode = qrTabBtn.getAttribute('data-qr-tab') || 'flashcards';
          if (qrMode === 'sprint' && nextMode !== 'sprint') stopQrSprintTimer();
          if (qrMode === 'autoplay' && nextMode !== 'autoplay') { stopQrAutoPlay(); stopSpeechReadAloud(); }
          qrMode = nextMode;
          renderRevisionView();
          return;
        }
        const diagSubSwitch = rawTarget.closest('[data-diag-switch-sub]');
        if (diagSubSwitch) {
          qrSubjectId = diagSubSwitch.getAttribute('data-diag-switch-sub') || 'biology';
          qrDiagramIdx = 0;
          qrSelectedChapters.clear();
          qrTopicFilter = '';
          renderRevisionView();
          return;
        }
        const diagSelBtn = rawTarget.closest('[data-diag-select]');
        if (diagSelBtn) {
          qrDiagramIdx = Number(diagSelBtn.getAttribute('data-diag-select') || 0);
          renderRevisionView();
          return;
        }
        const diagModeBtn = rawTarget.closest('[data-diag-mode]');
        if (diagModeBtn) {
          const m = diagModeBtn.getAttribute('data-diag-mode');
          if (m === 'explore' || m === 'match' || m === 'quiz') {
            qrDiagramMode = m;
            renderRevisionView();
          }
          return;
        }
        const diagPinEl = rawTarget.closest('[data-diagram-pin]');
        if (diagPinEl) {
          const pin = Number(diagPinEl.getAttribute('data-diagram-pin') || 0);
          const host = diagPinEl.closest('[data-diag-id]');
          const diagId = diagPinEl.getAttribute('data-diag-id') || (host ? host.getAttribute('data-diag-id') : '');
          if (!pin || !diagId) return;
          if (qrDiagramMode === 'explore') {
            qrDiagramActivePin[diagId] = pin;
            renderRevisionView();
          } else if (qrDiagramMode === 'match') {
            const mm = qrDiagramMatchMatched[diagId] || {};
            if (mm[pin]) return;
            const pendingLabel = qrDiagramMatchSelectedLabel[diagId];
            if (pendingLabel) {
              evaluatePortalDiagPair(diagId, pin, pendingLabel, '');
            } else {
              qrDiagramMatchSelectedPin[diagId] = qrDiagramMatchSelectedPin[diagId] === pin ? null : pin;
              qrDiagramMatchWrong[diagId] = null;
              renderRevisionView();
            }
          }
          return;
        }
        const diagLblBtn = rawTarget.closest('[data-diagram-label], [data-diag-match-label]');
        if (diagLblBtn) {
          const lblNum = Number(diagLblBtn.getAttribute('data-diagram-label') || diagLblBtn.getAttribute('data-diag-match-label') || 0);
          const diagId = diagLblBtn.getAttribute('data-diag-id') || '';
          const lblText = diagLblBtn.getAttribute('data-diag-label-text') || '';
          if (!lblNum || !diagId) return;
          const mm = qrDiagramMatchMatched[diagId] || {};
          if (mm[lblNum]) return;
          const targetPin = qrDiagramMatchSelectedPin[diagId];
          if (targetPin) {
            evaluatePortalDiagPair(diagId, targetPin, lblNum, lblText);
          } else {
            qrDiagramMatchSelectedLabel[diagId] = qrDiagramMatchSelectedLabel[diagId] === lblNum ? null : lblNum;
            qrDiagramMatchWrong[diagId] = null;
            renderRevisionView();
          }
          return;
        }
        const diagQOpt = rawTarget.closest('[data-diag-quiz-opt]');
        if (diagQOpt) {
          const optNum = Number(diagQOpt.getAttribute('data-diag-quiz-opt') || 0);
          const targetNum = Number(diagQOpt.getAttribute('data-diag-quiz-target') || 0);
          const diagId = diagQOpt.getAttribute('data-diag-id') || '';
          const chId = Number(diagQOpt.getAttribute('data-diag-ch') || 1);
          const targetTxt = diagQOpt.getAttribute('data-diag-target-text') || ('Diagram Part ' + targetNum);
          const qz = qrDiagramQuizState[diagId];
          if (!qz || qz.results[targetNum]) return;
          const isOk = optNum === targetNum;
          qz.chosenOpt = optNum;
          qz.results[targetNum] = isOk ? 'correct' : 'wrong';
          if (isOk) {
            qz.score += 1;
            triggerCompletionPop(t('Correct Part!', 'सही भाग!'));
          }
          recordTopicAttempt(qrSubjectId, chId, 'Diagram: ' + targetTxt, isOk, { lastSource: 'rev' });
          recordTodayStudyDatePortal();
          renderRevisionView();
          return;
        }
        const btnDiagQNext = rawTarget.closest('#btnPortalDiagQuizNext');
        if (btnDiagQNext) {
          const diagId = btnDiagQNext.getAttribute('data-diag-id') || '';
          const qz = qrDiagramQuizState[diagId];
          if (!qz) return;
          qz.idx += 1;
          qz.chosenOpt = null;
          renderRevisionView();
          return;
        }
        const btnDiagResetAny = rawTarget.closest('#btnPortalDiagReset, #btnPortalDiagResetTop');
        if (btnDiagResetAny) {
          resetPortalDiag(btnDiagResetAny.getAttribute('data-diag-id') || '');
          return;
        }
        const btnDiagNextAny = rawTarget.closest('#btnPortalDiagNext');
        if (btnDiagNextAny) {
          const total = Number(btnDiagNextAny.getAttribute('data-diag-total') || 1);
          qrDiagramIdx = (qrDiagramIdx + 1) % Math.max(1, total);
          renderRevisionView();
          return;
        }
        if (rawTarget.closest('#btnMatchShuffle')) {
          const curActiveChs = getCurActiveChapters();
          const fullSubChs = (loadSubjectFull(qrSubjectId) || {}).chapters || curActiveChs;
          if (!ensureMatchRound(qrSubjectId, curActiveChs, true)) {
            ensureMatchRound(qrSubjectId, fullSubChs, true);
          }
          renderRevisionView();
          return;
        }
        const mLeft = rawTarget.closest('[data-match-left]');
        if (mLeft) {
          if (!qrMatch) return;
          const lid = String(mLeft.getAttribute('data-match-left') || '').trim();
          if (!lid || (qrMatch.matchedIds || []).some(id => String(id == null ? '' : id).trim() === lid)) return;
          const curRight = qrMatch.selectedRight != null ? String(qrMatch.selectedRight).trim() : '';
          if (curRight) {
            evaluatePortalMatch(lid, curRight);
          } else {
            const curLeft = qrMatch.selectedLeft != null ? String(qrMatch.selectedLeft).trim() : '';
            qrMatch.selectedLeft = curLeft === lid ? null : lid;
            qrMatch.wrongPair = null;
            renderRevisionView();
          }
          return;
        }
        const mRight = rawTarget.closest('[data-match-right]');
        if (mRight) {
          if (!qrMatch) return;
          const rid = String(mRight.getAttribute('data-match-right') || '').trim();
          if (!rid || (qrMatch.matchedIds || []).some(id => String(id == null ? '' : id).trim() === rid)) return;
          const curLeft = qrMatch.selectedLeft != null ? String(qrMatch.selectedLeft).trim() : '';
          if (curLeft) {
            evaluatePortalMatch(curLeft, rid);
          } else {
            const curRight = qrMatch.selectedRight != null ? String(qrMatch.selectedRight).trim() : '';
            qrMatch.selectedRight = curRight === rid ? null : rid;
            qrMatch.wrongPair = null;
            renderRevisionView();
          }
          return;
        }

        // Delegated handler for ALL data-rev-action controls across Quick Revision Studio
        const actEl = rawTarget.closest('[data-rev-action]');
        if (!actEl) return;
        const act = actEl.getAttribute('data-rev-action') || '';
        const actChs = getCurActiveChapters();

        if (act === 'cq-retake') {
          const ch = actChs.find(c => portalChapterQuiz && c.id === portalChapterQuiz.chapterId) || actChs[0];
          if (!ch) return;
          stopSpeechReadAloud();
          portalChapterQuiz = buildPortalChapter10Quiz(qrSubjectId, ch);
          renderRevisionView();
          return;
        }
        if (act === 'cq-next-ch') {
          const nextId = Number(actEl.getAttribute('data-next-ch') || 1);
          qrChapterId = nextId;
          qrSelectedChapters = new Set([nextId]);
          portalChapterQuiz = null;
          renderRevisionView();
          return;
        }
        if (act === 'cq-jump') {
          if (!portalChapterQuiz) return;
          portalChapterQuiz.idx = Number(actEl.getAttribute('data-portal-cq-jump') || 0);
          renderRevisionView();
          return;
        }
        if (act === 'cq-pick') {
          if (!portalChapterQuiz) return;
          const oi = Number(actEl.getAttribute('data-portal-cq-pick'));
          if (!Number.isFinite(oi)) return;
          evaluatePortalChapterQuizPick(portalChapterQuiz, portalChapterQuiz.idx, oi);
          renderRevisionView();
          return;
        }
        if (act === 'cq-prev') {
          if (portalChapterQuiz && portalChapterQuiz.idx > 0) { portalChapterQuiz.idx--; renderRevisionView(); }
          return;
        }
        if (act === 'cq-next') {
          if (portalChapterQuiz && portalChapterQuiz.idx < portalChapterQuiz.questions.length - 1) { portalChapterQuiz.idx++; renderRevisionView(); }
          return;
        }
        if (act === 'cq-finish') {
          if (!portalChapterQuiz) return;
          finalizePortalChapterQuiz(portalChapterQuiz);
          renderRevisionView();
          return;
        }
        if (act === 'cq-filter') {
          if (!portalChapterQuiz) return;
          portalChapterQuiz.reviewFilter = actEl.getAttribute('data-portal-cq-filter') === 'missed' ? 'missed' : 'all';
          renderRevisionView();
          return;
        }
        if (act === 'cq-listen') {
          if (portalTtsPlaying && portalTtsSource === 'portal_cq') { stopSpeechReadAloud(); renderRevisionView(); return; }
          if (!portalChapterQuiz) return;
          const q = portalChapterQuiz.questions[portalChapterQuiz.idx];
          if (!q) return;
          const ans = portalChapterQuiz.answers[portalChapterQuiz.idx] !== undefined;
          const speech = ans ? `${q.question}. ${q.explanation}` : `${q.question}. ${q.options.join('. ')}`;
          const lang = portalChapterQuiz.isUrdu ? 'ur' : (useEnglishFor(portalChapterQuiz.subjectId) ? 'en' : 'hi');
          speakPortalOffline(speech, lang, 'portal_cq');
          renderRevisionView();
          return;
        }
        if (act === 'fc-flip') {
          const shellEl = document.getElementById('qrSwipeShell');
          const lastTs = shellEl ? Number(shellEl.dataset.justHandledAt || 0) : 0;
          if (actEl.id === 'qrFlipCard' && Date.now() - lastTs < 360) return;
          const flipCard = document.getElementById('qrFlipCard');
          if (!flipCard) return;
          qrCardFlipped = !qrCardFlipped;
          flipCard.classList.toggle('flipped', qrCardFlipped);
          const cid = flipCard.getAttribute('data-card-id') || '';
          if (cid && qrCardFlipped) recordSeenPortal(`fc_${qrSubjectId}`, cid);
          return;
        }
        if (act === 'fc-deck') {
          qrBioDefsOnly = actEl.getAttribute('data-qr-deck-mode') === 'bio_defs';
          qrCardIdx = 0; qrCardFlipped = false; renderRevisionView(); return;
        }
        if (act === 'fc-filter') {
          qrFcFilter = actEl.getAttribute('data-qr-fc-filter') || 'all';
          qrCardIdx = 0; qrCardFlipped = false; renderRevisionView(); return;
        }
        if (act === 'fc-shuffle') {
          qrFcShuffleSeed = Date.now(); qrCardIdx = 0; qrCardFlipped = false; renderRevisionView(); return;
        }
        if (act === 'fc-reset-seen') {
          resetSeenHistoryPortal(`fc_${qrSubjectId}::`); qrCardIdx = 0; qrCardFlipped = false; renderRevisionView(); return;
        }
        if (act === 'fc-listen') {
          if (portalTtsPlaying && portalTtsSource === 'flashcard') { stopSpeechReadAloud(); renderRevisionView(); return; }
          const curCards = buildMultiChapterFlashcards(qrSubjectId, actChs, qrTopicFilter);
          const c = curCards[qrCardIdx] || curCards[0];
          if (!c) return;
          const txt = qrCardFlipped ? `${c.back}` : `${c.front}. ${c.back}`;
          const lang = qrSubjectId === 'urdu' || containsUrduScript(txt) ? 'ur' : (useEnglishFor(qrSubjectId) ? 'en' : 'hi');
          speakPortalOffline(txt, lang, 'flashcard');
          renderRevisionView();
          return;
        }
        if (act === 'tts-rate') {
          setPortalTtsRate(Number(actEl.getAttribute('data-portal-tts-rate') || 1.0));
          renderRevisionView();
          return;
        }
        if (act === 'fc-rate') {
          ratePortalFlashcard(
            actEl.getAttribute('data-qr-rate') || 'good',
            actEl.getAttribute('data-qr-card') || '',
            Number(actEl.getAttribute('data-qr-ch') || qrChapterId),
            actEl.getAttribute('data-qr-topic') || ''
          );
          return;
        }
        if (act === 'fc-nav') {
          const delta = Number(actEl.getAttribute('data-qr-nav') || 1);
          const total = Math.max(1, buildMultiChapterFlashcards(qrSubjectId, actChs, qrTopicFilter).length);
          qrCardIdx = (qrCardIdx + delta + total) % total;
          qrCardFlipped = false;
          renderRevisionView();
          return;
        }
        if (act === 'due-flip') {
          const shellEl = document.getElementById('qrDueSwipeShell');
          const lastTs = shellEl ? Number(shellEl.dataset.justHandledAt || 0) : 0;
          if (actEl.id === 'qrDueFlipCard' && Date.now() - lastTs < 360) return;
          const dueFlipCard = document.getElementById('qrDueFlipCard');
          if (!dueFlipCard) return;
          qrDueFlipped = !qrDueFlipped;
          dueFlipCard.classList.toggle('flipped', qrDueFlipped);
          return;
        }
        if (act === 'due-rate') {
          ratePortalDueCard(
            actEl.getAttribute('data-due-rate') || 'good',
            actEl.getAttribute('data-due-kind') || 'card',
            actEl.getAttribute('data-due-id') || '',
            actEl.getAttribute('data-due-sub') || qrSubjectId,
            Number(actEl.getAttribute('data-due-ch') || 1),
            actEl.getAttribute('data-due-topic') || ''
          );
          return;
        }
        if (act === 'due-nav') {
          const delta = Number(actEl.getAttribute('data-due-nav') || 1);
          const total = Math.max(1, buildDueQueuePortal().length);
          qrDueIdx = (qrDueIdx + delta + total) % total;
          qrDueFlipped = false;
          renderRevisionView();
          return;
        }
        if (act === 'tf-pick') {
          const id = actEl.getAttribute('data-tf-id');
          const pick = actEl.getAttribute('data-tf-pick') === 'true';
          const expected = actEl.getAttribute('data-tf-ans') === 'true';
          const chNum = Number(actEl.getAttribute('data-tf-ch') || qrChapterId);
          const topic = actEl.getAttribute('data-tf-topic') || '';
          qrTfAnswers[id] = pick;
          if (topic) recordTopicAttempt(qrSubjectId, chNum, topic, pick === expected);
          recordTodayStudyDatePortal();
          if (pick === expected) triggerCompletionPop(t('Correct Answer!', 'सही उत्तर!'));
          renderRevisionView();
          return;
        }
        if (act === 'tf-nav') {
          const delta = Number(actEl.getAttribute('data-tf-nav') || 1);
          const fullSubChs = (loadSubjectFull(qrSubjectId) || {}).chapters || actChs;
          const scoped = buildTrueFalseItems(qrSubjectId, actChs, qrTopicFilter);
          const pool = scoped.length ? scoped : buildTrueFalseItems(qrSubjectId, fullSubChs, '');
          const total = Math.max(1, pool.length);
          qrTfIdx = (qrTfIdx + delta + total) % total;
          renderRevisionView();
          return;
        }
        if (act === 'fb-pick') {
          gradePortalFillBlank(
            actEl.getAttribute('data-fb-id') || '',
            actEl.getAttribute('data-fb-choice') || '',
            actEl.getAttribute('data-fb-answer') || '',
            Number(actEl.getAttribute('data-fb-ch') || qrChapterId),
            actEl.getAttribute('data-fb-topic') || ''
          );
          return;
        }
        if (act === 'fb-submit-text') {
          const inp = document.getElementById('inputPortalFbAnswer');
          const val = inp ? inp.value : '';
          gradePortalFillBlank(
            actEl.getAttribute('data-fb-id') || '',
            val,
            actEl.getAttribute('data-fb-answer') || '',
            Number(actEl.getAttribute('data-fb-ch') || qrChapterId),
            actEl.getAttribute('data-fb-topic') || ''
          );
          return;
        }
        if (act === 'fb-reset') {
          const id = actEl.getAttribute('data-fb-id') || '';
          if (id) {
            delete qrFillAnswers[id];
            delete qrFillRevealed[id];
            delete qrFillGraded[id];
          }
          renderRevisionView();
          return;
        }
        if (act === 'fb-nav') {
          const delta = Number(actEl.getAttribute('data-fb-nav') || 1);
          const fullSubChs = (loadSubjectFull(qrSubjectId) || {}).chapters || actChs;
          const scoped = buildFillBlankItems(qrSubjectId, actChs, qrTopicFilter);
          const pool = scoped.length ? scoped : buildFillBlankItems(qrSubjectId, fullSubChs, '');
          const total = Math.max(1, pool.length);
          qrFillIdx = (qrFillIdx + delta + total) % total;
          renderRevisionView();
          return;
        }
        if (act === 'sprint-start') {
          if (typeof exitExamLockPortal === 'function' && examLockEnteredPortal) exitExamLockPortal();
          startRapidFireSprint(qrSubjectId, qrChapterId);
          return;
        }
        if (act === 'sprint-cancel') {
          stopQrSprintTimer(); qrSprint = null;
          if (typeof exitExamLockPortal === 'function') exitExamLockPortal();
          renderRevisionView(); return;
        }
        if (act === 'sprint-next') {
          if (!qrSprint) return;
          if (qrSprint.idx + 1 < qrSprint.mcqs.length) { qrSprint.idx++; renderRevisionView(); }
          else finishRapidFireSprint();
          return;
        }
        if (act === 'sprint-opt') {
          if (!qrSprint || qrSprint.finished) return;
          const oi = Number(actEl.getAttribute('data-qr-sprint-opt'));
          if (qrSprint.answers[qrSprint.idx] !== undefined) return;
          qrSprint.answers[qrSprint.idx] = oi;
          const curM = qrSprint.mcqs[qrSprint.idx];
          const isCorrect = oi === Number(curM.correctIndex);
          const chObj = actChs.find(c => c.id === (curM.chapterId || qrSprint.chapterId)) || actChs[0];
          if (chObj) {
            const tp = inferTopicForText(chObj, mcqQuestionText(curM, useEnglishFor(qrSprint.subjectId)), useEnglishFor(qrSprint.subjectId));
            recordTopicAttempt(qrSprint.subjectId, chObj.id, tp, isCorrect);
          }
          if (!isCorrect) recordMistakeMcq(qrSprint.subjectId, curM.chapterId || qrSprint.chapterId, curM);
          else {
            clearMistakeById(`${qrSprint.subjectId}_${curM.chapterId || 1}_${hashStr(String(curM.question).slice(0, 80))}`);
            triggerCompletionPop(t('Correct!', 'सही उत्तर!'));
          }
          recordTodayStudyDatePortal();
          renderRevisionView();
          return;
        }
        if (act === 'clear-topic-filter') {
          qrTopicFilter = ''; qrCardIdx = 0; qrTfIdx = 0; qrFillIdx = 0; renderRevisionView(); return;
        }
        if (act === 'clear-multi-topics') {
          qrSelectedTopicIds.clear(); qrSelectedSubTopicIds.clear();
          qrCardIdx = 0; qrTfIdx = 0; qrFillIdx = 0; qrMatch = null;
          renderRevisionView(); return;
        }
        if (act === 'drill-topic-fc') {
          qrTopicFilter = actEl.getAttribute('data-drill-topic-fc') || '';
          qrCardIdx = 0; qrCardFlipped = false; qrMode = 'flashcards';
          renderRevisionView(); return;
        }
        if (act === 'drill-topic-tf') {
          qrTopicFilter = actEl.getAttribute('data-drill-topic-tf') || '';
          qrTfIdx = 0; qrMode = 'true_false';
          renderRevisionView(); return;
        }
        if (act === 'open-notes') {
          const sub = actEl.getAttribute('data-rev-open-notes');
          const ch = Number(actEl.getAttribute('data-rev-ch') || 1);
          if (window.AndroidBridge && window.AndroidBridge.openChapterNotes) {
            window.AndroidBridge.openChapterNotes(sub, ch);
          }
          return;
        }
        if (act === 'print-last-hour') {
          const fullSub = loadSubjectFull(qrSubjectId) || { chapters: actChs };
          const isUr = qrSubjectId === 'urdu';
          const useEn = useEnglishFor(qrSubjectId);
          const digests = buildLastHourDigestPortal(fullSub.chapters || actChs, useEn);
          const subObj = subjectSummaryById(qrSubjectId);
          const subName = subObj ? formatSubjectName(subObj) : qrSubjectId;
          const docHtml = `<!DOCTYPE html><html lang="${isUr ? 'ur' : 'hi'}" dir="${isUr ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"/><style>@page{size:A4 portrait;margin:7mm;}*{box-sizing:border-box;}body{font-family:sans-serif;font-size:8.6pt;line-height:1.28;color:#0f172a;margin:0;}.h{border-bottom:2px solid #0f4c5c;padding-bottom:4px;margin-bottom:6px;font-weight:800;font-size:11pt;color:#0f4c5c;}.c{column-count:2;column-gap:8px;}.b{break-inside:avoid;border:1px solid #cbd5e1;border-radius:5px;padding:4px 6px;margin-bottom:5px;background:#f8fafc;}.t{font-weight:800;color:#0f4c5c;border-bottom:1px dashed #cbd5e1;padding-bottom:2px;margin-bottom:3px;}ul{margin:0;padding-left:13px;}li{margin:1.5px 0;}</style></head><body><div class="h">⚡ ${esc(subName)} — 1-Page Exam-Morning Last-Hour Sheet (BSEB 2027)</div><div class="c">${digests.map(d => `<div class="b"><div class="t">Ch ${d.chapterId}. ${esc(d.title)}</div><ul>${d.items.map(it => `<li>${esc(it)}</li>`).join('')}</ul></div>`).join('')}</div></body></html>`;
          if (window.AndroidBridge && window.AndroidBridge.printCustomHtmlDocument) {
            window.AndroidBridge.printCustomHtmlDocument(docHtml, `BSEB_2027_LastHour_${qrSubjectId}`);
          } else if (window.AndroidBridge && typeof window.AndroidBridge.exportPdfReport === 'function') {
            window.AndroidBridge.exportPdfReport(`BSEB_Saarthi_LastHour_${qrSubjectId}`);
          } else {
            window.print();
          }
          return;
        }
        if (act === 'drill-reveal') {
          const id = actEl.getAttribute('data-qr-reveal');
          if (id) { qrDrillRevealed[id] = !qrDrillRevealed[id]; renderRevisionView(); }
          return;
        }
        if (act === 'mistake-master') {
          clearMistakeById(actEl.getAttribute('data-qr-master-mistake'));
          triggerCompletionPop(t('Mistake Mastered!', 'त्रुटि सुधार पूर्ण!'));
          renderRevisionView();
          return;
        }
        if (act === 'mistakes-clear') {
          quickRev.mistakes = []; persistQuickRev(); renderRevisionView(); return;
        }
        if (act === 'autoplay-toggle') {
          const stream = getCurAutoPlayStream();
          if (qrAutoPlayRunning) { stopQrAutoPlay(); stopSpeechReadAloud(); }
          else startQrAutoPlay(stream.length, stream);
          renderRevisionView();
          return;
        }
        if (act === 'autoplay-audio') {
          qrAutoPlayAudio = !qrAutoPlayAudio;
          if (!qrAutoPlayAudio) {
            stopSpeechReadAloud();
          } else {
            const stream = getCurAutoPlayStream();
            if (stream[qrAutoPlayIdx]) speakAutoPlayItem(stream[qrAutoPlayIdx], qrSubjectId);
          }
          renderRevisionView();
          return;
        }
        if (act === 'autoplay-nav') {
          const delta = Number(actEl.getAttribute('data-autoplay-nav') || 1);
          const stream = getCurAutoPlayStream();
          const total = Math.max(1, stream.length);
          qrAutoPlayIdx = (qrAutoPlayIdx + delta + total) % total;
          if (qrAutoPlayAudio && stream[qrAutoPlayIdx]) speakAutoPlayItem(stream[qrAutoPlayIdx], qrSubjectId);
          renderRevisionView();
          return;
        }
        if (act === 'autoplay-speed') {
          qrAutoPlaySpeedMs = Number(actEl.getAttribute('data-autoplay-speed') || 4000);
          if (qrAutoPlayRunning) {
            const stream = getCurAutoPlayStream();
            startQrAutoPlay(stream.length, stream);
          }
          renderRevisionView();
          return;
        }
      });
    }

    bindPortalChapterQuizEvents();
    bindPortalFocusEvents();

    const attachPortalSwipeCard = (shellEl, onTapFlip, onSwipeLeft, onSwipeRight) => {
      if (!shellEl) return;
      const stampR = shellEl.querySelector('.stamp-right');
      const stampL = shellEl.querySelector('.stamp-left');
      let pid = null, sx = 0, sy = 0, st = 0, dx = 0, dy = 0, dragging = false, vlock = false, done = false;
      const reset = () => {
        shellEl.classList.remove('is-dragging');
        shellEl.style.transform = '';
        if (stampR) stampR.style.opacity = '0';
        if (stampL) stampL.style.opacity = '0';
      };
      shellEl.addEventListener('pointerdown', (ev) => {
        if (done || ev.button > 0) return;
        pid = ev.pointerId; sx = ev.clientX; sy = ev.clientY; st = Date.now();
        dx = 0; dy = 0; dragging = false; vlock = false;
        try { shellEl.setPointerCapture(ev.pointerId); } catch (_) {}
      });
      shellEl.addEventListener('pointermove', (ev) => {
        if (pid !== ev.pointerId || done) return;
        dx = ev.clientX - sx; dy = ev.clientY - sy;
        if (!dragging && !vlock) {
          if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.1) {
            dragging = true; shellEl.classList.add('is-dragging');
          } else if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) {
            vlock = true; return;
          }
        }
        if (!dragging) return;
        const rot = Math.max(-14, Math.min(14, dx * 0.065));
        shellEl.style.transform = `translate3d(${dx}px, ${dy * 0.14}px, 0) rotate(${rot}deg)`;
        const alpha = Math.min(1, Math.abs(dx) / 90);
        if (dx > 12) { if (stampR) stampR.style.opacity = String(alpha); if (stampL) stampL.style.opacity = '0'; }
        else if (dx < -12) { if (stampL) stampL.style.opacity = String(alpha); if (stampR) stampR.style.opacity = '0'; }
        else { if (stampR) stampR.style.opacity = '0'; if (stampL) stampL.style.opacity = '0'; }
      });
      const endSwipe = (ev, cancelled) => {
        if (pid !== ev.pointerId || done) return;
        pid = null;
        const vel = Math.abs(dx) / Math.max(1, Date.now() - st);
        if (!cancelled && dragging && (Math.abs(dx) >= 76 || (Math.abs(dx) >= 42 && vel >= 0.42))) {
          done = true;
          shellEl.dataset.justHandledAt = String(Date.now());
          shellEl.classList.remove('is-dragging');
          const right = dx > 0;
          shellEl.classList.add(right ? 'fly-right' : 'fly-left');
          setTimeout(() => { if (right) onSwipeRight(); else onSwipeLeft(); }, 180);
          return;
        }
        const wasTap = !cancelled && !dragging && !vlock && Math.abs(dx) < 12 && Math.abs(dy) < 12;
        reset();
        if (wasTap) {
          shellEl.dataset.justHandledAt = String(Date.now());
          onTapFlip();
        }
      };
      shellEl.addEventListener('pointerup', (ev) => endSwipe(ev, false));
      shellEl.addEventListener('pointercancel', (ev) => endSwipe(ev, true));
    };
    attachPortalSwipeCard(
      document.getElementById('qrSwipeShell'),
      () => {
        const flipCard = document.getElementById('qrFlipCard');
        if (!flipCard) return;
        qrCardFlipped = !qrCardFlipped;
        flipCard.classList.toggle('flipped', qrCardFlipped);
        const cid = flipCard.getAttribute('data-card-id') || '';
        if (cid && qrCardFlipped) recordSeenPortal(`fc_${qrSubjectId}`, cid);
      },
      () => { const b = document.querySelector('[data-qr-rate="hard"]'); if (b) b.click(); },
      () => { const b = document.querySelector('[data-qr-rate="easy"]'); if (b) b.click(); }
    );
    const fcSearchEl = document.getElementById('inputQrFcSearch');
    if (fcSearchEl) {
      fcSearchEl.oninput = function () {
        qrFcSearch = this.value;
        qrCardIdx = 0;
        qrCardFlipped = false;
        renderRevisionView();
        const ref = document.getElementById('inputQrFcSearch');
        if (ref) { ref.focus(); ref.setSelectionRange(ref.value.length, ref.value.length); }
      };
    }
    attachPortalSwipeCard(
      document.getElementById('qrDueSwipeShell'),
      () => {
        const dueFlipCard = document.getElementById('qrDueFlipCard');
        if (!dueFlipCard) return;
        qrDueFlipped = !qrDueFlipped;
        dueFlipCard.classList.toggle('flipped', qrDueFlipped);
      },
      () => { const b = document.querySelector('[data-due-rate="hard"]'); if (b) b.click(); },
      () => { const b = document.querySelector('[data-due-rate="easy"]'); if (b) b.click(); }
    );
  }

  // Compact Mobile Dashboard & Custom Builder state
  let dashTab = 'board'; // board | custom
  let dashTrendSubject = 'all';
  let builderExpanded = false;
  let boardSubId = 'biology';
  let boardModelYear = '2027';
  let cbtChoiceNotice = '';

  let builderSubjectId = 'biology';
  let builderSelectedChapters = new Set();
  let builderChapterSearch = '';
  let builderDifficulty = 'board'; // board | ncert | vvi
  let builderPracticeMode = configuredPracticeMode === 'instant' ? 'instant' : 'timed';
  let builderMcqCount = 70;
  let builderShortCount = 20;
  let builderLongCount = 6;
  let builderDurationMin = 195;

  // Live Test & Sets Subject-First Hub state (2 Clean Sub-Panels)
  let testHubSubjectId = null;
  let testHubPanel = 'practice'; // practice | series
  let testHubSubTab = 'setup2027'; // setup2027 | models | sentup | ncert | vvi | saved
  let testHubExpandedUnits = new Set();
  let testHubSelectedChapters = new Set();
  let testHubSelectedTopicIds = new Set();
  let testHubSelectedSubTopicIds = new Set();
  let cbtLangMode = 'both'; // hi | en | both
  let activeCategory = 'all';
  let filterSubject = 'all';
  let filterYear = 'all';
  let launchPracticeMode = configuredPracticeMode === 'instant' ? 'instant' : 'timed';
  let pyqSubjectId = 'biology';
  let pyqChapterMode = 'full';
  let pyqSelectedChapters = new Set();
  let pyqTimerMin = 60;

  // Offline Bookmarked Questions (Save Question for Revision)
  const SAVED_Q_STORAGE_KEY = 'bseb_saved_questions_v1';
  function loadSavedQuestions() {
    try {
      if (window.AndroidBridge && window.AndroidBridge.getSavedQuestionsJson) {
        const nativeRaw = window.AndroidBridge.getSavedQuestionsJson();
        if (nativeRaw && String(nativeRaw).trim().startsWith('[')) {
          const nativeArr = JSON.parse(nativeRaw);
          if (Array.isArray(nativeArr)) {
            try { localStorage.setItem(SAVED_Q_STORAGE_KEY, JSON.stringify(nativeArr)); } catch (e) {}
            return nativeArr;
          }
        }
      }
      const raw = localStorage.getItem(SAVED_Q_STORAGE_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  function persistSavedQuestions() {
    const payload = JSON.stringify(savedQuestions);
    try { localStorage.setItem(SAVED_Q_STORAGE_KEY, payload); } catch (e) {}
    try {
      if (window.AndroidBridge && window.AndroidBridge.saveSavedQuestionsJson) {
        window.AndroidBridge.saveSavedQuestionsJson(payload);
      }
    } catch (e) {}
  }
  let savedQuestions = loadSavedQuestions();

  function savedQuestionKey(subjectId, kind, qText) {
    return subjectId + '|' + kind + '|' + String(qText || '').trim().toLowerCase().slice(0, 96);
  }
  function isQuestionSaved(subjectId, kind, qText) {
    const k = savedQuestionKey(subjectId, kind, qText);
    return savedQuestions.some(x => x.key === k);
  }
  function toggleSavedQuestion(item) {
    const k = savedQuestionKey(item.subjectId, item.kind, item.question);
    const idx = savedQuestions.findIndex(x => x.key === k);
    if (idx >= 0) {
      savedQuestions.splice(idx, 1);
    } else {
      savedQuestions.unshift(Object.assign({ key: k, savedAt: Date.now() }, item));
      if (savedQuestions.length > 300) savedQuestions = savedQuestions.slice(0, 300);
    }
    persistSavedQuestions();
  }
  function getSubjectChapterProgress(sub) {
    const list = (sub && sub.chapterSummaries) || [];
    const totalChapters = Math.max(1, list.length);
    const byChapter = {};
    let sumCorrect = 0;
    let sumTotal = 0;
    Object.values((analytics && analytics.chapterStats) || {}).forEach(st => {
      if (st && st.subjectId === sub.id && st.total > 0) {
        const chPct = Math.round((st.correct / Math.max(1, st.total)) * 100);
        byChapter[st.chapterId] = { correct: st.correct, total: st.total, pct: chPct };
        sumCorrect += st.correct;
        sumTotal += st.total;
      }
    });
    const completedCount = list.filter(c => Boolean(byChapter[c.id])).length;
    const pct = Math.min(100, Math.round((completedCount / totalChapters) * 100));
    const avgAccuracy = sumTotal > 0 ? Math.round((sumCorrect / sumTotal) * 100) : 0;
    return { completedCount, totalChapters, pct, avgAccuracy, byChapter };
  }

  // Live CBT session state
  let activeTest = null;
  let activeSection = 'A';
  let timerInterval = null;
  let analyticsWarningShown = false;
  let cbtPaletteOpen = false;
  let cbtPaletteSec = 'A';
  let cbtSubmitConfirmOpen = false;
  let cbtReviewFilter = 'all';
  let cbtVoiceActiveKey = null;
  let cbtVoiceInterim = '';
  let cbtVoiceStatus = '';
  let cbtVoiceLang = 'auto';
  let portalWebSpeechRec = null;
  let lastPortalExamModeSent = null;
  const CBT_EXAM_THEME_PORTAL_KEY = 'bseb_cbt_exam_theme_v1';
  function loadCbtExamThemePortal() {
    try {
      const saved = localStorage.getItem(CBT_EXAM_THEME_PORTAL_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch (_e) {}
    const dt = document.documentElement.getAttribute('data-theme') || '';
    return ['amoled', 'dark', 'midnight', 'navy', 'forest', 'cyber', 'eye-shield', 'high-contrast'].includes(dt) ? 'dark' : 'light';
  }
  let cbtExamThemePortal = loadCbtExamThemePortal();
  function saveCbtExamThemePortal(mode) {
    try { localStorage.setItem(CBT_EXAM_THEME_PORTAL_KEY, mode); } catch (_e) {}
  }
  function applyCbtExamThemePortalInPlace(mode, notifyNative) {
    cbtExamThemePortal = mode === 'dark' ? 'dark' : 'light';
    const isDark = cbtExamThemePortal === 'dark';
    document.body.setAttribute('data-exam-theme', cbtExamThemePortal);
    const appEl = document.getElementById('app');
    if (appEl) appEl.setAttribute('data-exam-theme', cbtExamThemePortal);
    document.querySelectorAll('.cbt-exam-shell, .cbt-palette-backdrop, .cbt-submit-modal-backdrop').forEach(function (el) {
      el.setAttribute('data-exam-theme', cbtExamThemePortal);
    });
    const btn = document.getElementById('btnToggleCbtExamTheme');
    if (btn) {
      btn.classList.toggle('is-dark', isDark);
      btn.classList.toggle('is-light', !isDark);
      btn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
      btn.setAttribute('title', isDark ? t('Switch to White Exam Paper', 'व्हाइट पेपर मोड पर बदलें') : t('Switch to Dark AMOLED Mode', 'डार्क AMOLED मोड पर बदलें'));
      btn.setAttribute('aria-label', isDark ? t('Switch to White Exam Paper Theme', 'श्वेत परीक्षा पेपर थीम पर बदलें') : t('Switch to Dark AMOLED Exam Theme', 'डार्क AMOLED परीक्षा थीम पर बदलें'));
      const ico = btn.querySelector('.cbt-theme-ico');
      const lbl = btn.querySelector('.cbt-theme-lbl');
      if (ico) ico.textContent = isDark ? '☀️' : '🌙';
      if (lbl) lbl.textContent = isDark ? t('White', 'श्वेत') : t('Dark', 'डार्क');
    }
    if (notifyNative !== false) {
      try {
        if (window.AndroidBridge && typeof window.AndroidBridge.syncAppTheme === 'function') {
          window.AndroidBridge.syncAppTheme('', isDark ? '#000000' : '#FFFFFF', !isDark);
        }
      } catch (_e) {}
    }
  }

  function isPortalExamActive() {
    return Boolean(activeTest && !activeTest.submitted);
  }

  function syncNativeExamModePortal(active) {
    const next = Boolean(active);
    document.body.classList.toggle('cbt-fullscreen-exam', next);
    const appEl = document.getElementById('app');
    if (appEl) appEl.classList.toggle('cbt-fullscreen-exam', next);
    if (next) {
      cbtExamThemePortal = loadCbtExamThemePortal();
      document.body.setAttribute('data-exam-theme', cbtExamThemePortal);
      if (appEl) appEl.setAttribute('data-exam-theme', cbtExamThemePortal);
    } else {
      document.body.removeAttribute('data-exam-theme');
      if (appEl) appEl.removeAttribute('data-exam-theme');
    }
    if (lastPortalExamModeSent !== next) {
      lastPortalExamModeSent = next;
      try {
        if (window.AndroidBridge && typeof window.AndroidBridge.setExamMode === 'function') {
          window.AndroidBridge.setExamMode(next);
        }
        if (next && window.AndroidBridge && typeof window.AndroidBridge.syncAppTheme === 'function') {
          const isDarkExam = cbtExamThemePortal === 'dark';
          window.AndroidBridge.syncAppTheme('', isDarkExam ? '#000000' : '#FFFFFF', !isDarkExam);
        }
      } catch (_e) {}
    }
    if (typeof window.__refreshPortalFai === 'function') {
      try { window.__refreshPortalFai(); } catch (_e) {}
    }
  }

  function formatHalfMarkPortal(v) {
    const n = Number(v || 0);
    return Number.isInteger(n) ? String(n) : n.toFixed(1);
  }

  function formatDurationShortPortal(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    if (h > 0) return `${h}h ${m}m ${r}s`;
    if (m > 0) return `${m}m ${r}s`;
    return `${r}s`;
  }

  function countAnswerWordsPortal(text) {
    const clean = String(text || '').trim();
    return clean ? clean.split(/\s+/).filter(Boolean).length : 0;
  }

  function ensureCbtMetaPortal(session) {
    if (!session) return;
    if (!session.currentIdx || typeof session.currentIdx !== 'object') session.currentIdx = { A: 0, B: 0, C: 0 };
    if (!session.visited || typeof session.visited !== 'object') session.visited = { A: {}, B: {}, C: {} };
    if (!session.markedForReview || typeof session.markedForReview !== 'object') session.markedForReview = { A: {}, B: {}, C: {} };
    if (!session.sectionTimeSec || typeof session.sectionTimeSec !== 'object') session.sectionTimeSec = { A: 0, B: 0, C: 0 };
    if (typeof session.elapsedSec !== 'number') session.elapsedSec = 0;
    ['A', 'B', 'C'].forEach(sec => {
      if (!session.visited[sec]) session.visited[sec] = {};
      if (!session.markedForReview[sec]) session.markedForReview[sec] = {};
      if (typeof session.sectionTimeSec[sec] !== 'number') session.sectionTimeSec[sec] = 0;
      const len = sec === 'A' ? session.mcqs.length : (sec === 'B' ? session.shortQuestions.length : session.longQuestions.length);
      const idx = Number(session.currentIdx[sec] || 0);
      session.currentIdx[sec] = len > 0 ? Math.max(0, Math.min(len - 1, idx)) : 0;
    });
    const curSecLen = activeSection === 'A' ? session.mcqs.length : (activeSection === 'B' ? session.shortQuestions.length : session.longQuestions.length);
    if (curSecLen > 0) {
      session.visited[activeSection][session.currentIdx[activeSection]] = true;
    }
  }

  function isSectionQuestionAnsweredPortal(session, sec, idx) {
    if (!session) return false;
    if (sec === 'A') {
      const v = session.mcqAnswers && session.mcqAnswers[idx];
      return v !== undefined && v !== null;
    }
    if (sec === 'B') {
      return String((session.shortDrafts && session.shortDrafts[idx]) || '').trim().length > 0 || Boolean(webOcrPreviews[`short_${idx}`]);
    }
    return String((session.longDrafts && session.longDrafts[idx]) || '').trim().length > 0 || Boolean(webOcrPreviews[`long_${idx}`]);
  }

  function getCbtTileStatusPortal(session, sec, idx) {
    ensureCbtMetaPortal(session);
    const answered = isSectionQuestionAnsweredPortal(session, sec, idx);
    const marked = Boolean(session.markedForReview[sec] && session.markedForReview[sec][idx]);
    const visited = Boolean(session.visited[sec] && session.visited[sec][idx]);
    if (answered && marked) return 'answered-marked';
    if (marked) return 'marked';
    if (answered) return 'answered';
    if (visited) return 'not-answered';
    return 'not-visited';
  }

  function getCbtSectionCountsPortal(session, sec) {
    ensureCbtMetaPortal(session);
    const list = sec === 'A' ? session.mcqs : (sec === 'B' ? session.shortQuestions : session.longQuestions);
    const cap = sec === 'A' ? (session.mcqChoiceCap || list.length) : (sec === 'B' ? (session.shortChoiceCap || list.length) : (session.longChoiceCap || list.length));
    const c = { total: list.length, cap: cap, answered: 0, notAnswered: 0, marked: 0, answeredMarked: 0, notVisited: 0 };
    for (let i = 0; i < list.length; i++) {
      const st = getCbtTileStatusPortal(session, sec, i);
      if (st === 'answered') c.answered++;
      else if (st === 'answered-marked') c.answeredMarked++;
      else if (st === 'marked') c.marked++;
      else if (st === 'not-answered') c.notAnswered++;
      else c.notVisited++;
    }
    c.totalAttempted = c.answered + c.answeredMarked;
    return c;
  }

  function appendDictatedTranscriptPortal(kind, idx, text) {
    if (!activeTest) return;
    const clean = String(text || '').trim();
    if (!clean) return;
    const map = kind === 'short' ? activeTest.shortDrafts : activeTest.longDrafts;
    const prev = String(map[idx] || '').trim();
    map[idx] = prev ? `${prev} ${clean}` : clean;
    analytics.resumableTest = activeTest;
    persistAnalytics();
  }

  function stopCbtVoiceDictationPortal(silent) {
    if (portalWebSpeechRec) {
      try { portalWebSpeechRec.onresult = null; portalWebSpeechRec.onerror = null; portalWebSpeechRec.onend = null; portalWebSpeechRec.stop(); } catch (_e) {}
      portalWebSpeechRec = null;
    }
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.stopVoiceDictation === 'function') {
        window.AndroidBridge.stopVoiceDictation();
      }
    } catch (_e) {}
    const wasActive = Boolean(cbtVoiceActiveKey);
    cbtVoiceActiveKey = null;
    cbtVoiceInterim = '';
    if (!silent && wasActive && activeTest && !activeTest.submitted) {
      renderLiveCbt();
    }
  }

  function resolveVoiceLocalePortal() {
    if (cbtVoiceLang && cbtVoiceLang !== 'auto') return cbtVoiceLang;
    if (activeTest && activeTest.subjectId === 'urdu') return 'ur-PK';
    if (activeTest && activeTest.subjectId === 'english') return 'en-IN';
    if (activeTest && activeTest.subjectId === 'hindi') return 'hi-IN';
    return (cbtLangMode === 'en' || studyMedium === 'en') ? 'en-IN' : 'hi-IN';
  }

  function startCbtVoiceDictationPortal(kind, idx) {
    if (!activeTest || activeTest.submitted) return;
    const key = `${kind}_${idx}`;
    if (cbtVoiceActiveKey === key) {
      stopCbtVoiceDictationPortal(false);
      return;
    }
    stopCbtVoiceDictationPortal(true);
    const lang = resolveVoiceLocalePortal();
    cbtVoiceActiveKey = key;
    cbtVoiceInterim = '';
    cbtVoiceStatus = t(`Listening (${lang})... Speak clearly`, `सुन रहा है (${lang})... स्पष्ट बोलें`);

    if (window.AndroidBridge && typeof window.AndroidBridge.startVoiceDictation === 'function') {
      try {
        window.AndroidBridge.startVoiceDictation(key, lang);
        renderLiveCbt();
        return;
      } catch (_e) {}
    }

    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      cbtVoiceActiveKey = null;
      cbtVoiceStatus = t('Voice input requires Android mic permission or a SpeechRecognition-enabled browser.', 'वॉइस इनपुट के लिए माइक अनुमति या समर्थित ब्राउज़र आवश्यक है।');
      renderLiveCbt();
      return;
    }
    try {
      const rec = new SR();
      rec.lang = lang;
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = function (ev) {
        let interim = '';
        let finals = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const seg = (ev.results[i][0] && ev.results[i][0].transcript) ? ev.results[i][0].transcript : '';
          if (ev.results[i].isFinal) finals += (finals ? ' ' : '') + seg.trim();
          else interim += (interim ? ' ' : '') + seg.trim();
        }
        cbtVoiceInterim = interim;
        if (finals) {
          appendDictatedTranscriptPortal(kind, idx, finals);
          cbtVoiceStatus = t('✓ Voice text added to your answer.', '✓ बोला गया उत्तर टेक्स्ट में जुड़ गया।');
        }
        renderLiveCbt();
      };
      rec.onerror = function (ev) {
        cbtVoiceActiveKey = null;
        cbtVoiceInterim = '';
        portalWebSpeechRec = null;
        cbtVoiceStatus = t(`Voice stopped (${(ev && ev.error) || 'mic unavailable'}).`, `वॉइस रुकी (${(ev && ev.error) || 'माइक अनुपलब्ध'})।`);
        renderLiveCbt();
      };
      rec.onend = function () {
        if (portalWebSpeechRec === rec) {
          portalWebSpeechRec = null;
          cbtVoiceActiveKey = null;
          cbtVoiceInterim = '';
          renderLiveCbt();
        }
      };
      portalWebSpeechRec = rec;
      rec.start();
    } catch (_e) {
      cbtVoiceActiveKey = null;
      cbtVoiceStatus = t('Could not start voice dictation.', 'वॉइस डिक्टेशन शुरू नहीं हो सका।');
    }
    renderLiveCbt();
  }

  function defaultAnalytics() {
    return {
      history: [],
      streakDays: 1,
      lastPracticeDate: new Date().toISOString().slice(0, 10),
      chapterStats: {},
      subjectStats: {},
      resumableTest: null
    };
  }

  function showActionError(error) {
    const detail = error && error.message ? error.message : String(error || 'Unknown error');
    const notice = document.createElement('div');
    notice.setAttribute('role', 'alert');
    notice.textContent = 'This action could not be completed. ' + detail;
    Object.assign(notice.style, {
      position: 'fixed',
      zIndex: '99999',
      left: '12px',
      right: '12px',
      bottom: '16px',
      padding: '12px 14px',
      borderRadius: '8px',
      background: '#7f1d1d',
      color: '#fff',
      font: '14px system-ui, sans-serif',
      boxShadow: '0 4px 18px rgba(0,0,0,.25)'
    });
    document.body.appendChild(notice);
    window.setTimeout(() => notice.remove(), 6000);
    try {
      if (window.AndroidBridge && window.AndroidBridge.reportWebError) {
        window.AndroidBridge.reportWebError(detail, error && error.stack ? error.stack : '');
      }
    } catch (reportError) {
      console.error('Could not report portal error', reportError);
    }
  }

  function sanitizeMcq(question) {
    const safeQuestion = Object.assign({}, question);
    safeQuestion.question = typeof safeQuestion.question === 'string' ? safeQuestion.question : '';
    safeQuestion.variants = Array.isArray(safeQuestion.variants)
      ? safeQuestion.variants.filter(item => item && typeof item === 'object')
      : [];
    safeQuestion.options = Array.isArray(safeQuestion.options) ? safeQuestion.options : [];
    safeQuestion.correctIndex = Number.isInteger(safeQuestion.correctIndex) ? safeQuestion.correctIndex : 0;
    safeQuestion.explanation = typeof safeQuestion.explanation === 'string' ? safeQuestion.explanation : '';
    return safeQuestion;
  }

  function sanitizeSubjective(question) {
    const safeQuestion = Object.assign({}, question);
    safeQuestion.question = typeof safeQuestion.question === 'string' ? safeQuestion.question : '';
    safeQuestion.variants = Array.isArray(safeQuestion.variants)
      ? safeQuestion.variants.filter(item => item && typeof item === 'object')
      : [];
    safeQuestion.answerPoints = Array.isArray(safeQuestion.answerPoints) ? safeQuestion.answerPoints : [];
    return safeQuestion;
  }

  window.addEventListener('error', event => {
    showActionError(event.error || event.message);
  });
  window.addEventListener('unhandledrejection', event => {
    showActionError(event.reason);
  });

  function loadAnalytics() {
    try {
      let raw = '';
      if (window.AndroidBridge && window.AndroidBridge.getAnalyticsJson) {
        raw = window.AndroidBridge.getAnalyticsJson() || '';
      } else {
        raw = localStorage.getItem(STORAGE_KEY) || '';
      }
      if (!raw) return defaultAnalytics();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return defaultAnalytics();
      const loaded = Object.assign(defaultAnalytics(), parsed);
      loaded.history = Array.isArray(loaded.history) ? loaded.history.filter(entry => entry && typeof entry === 'object') : [];
      loaded.subjectStats = loaded.subjectStats && typeof loaded.subjectStats === 'object' && !Array.isArray(loaded.subjectStats) ? loaded.subjectStats : {};
      loaded.chapterStats = loaded.chapterStats && typeof loaded.chapterStats === 'object' && !Array.isArray(loaded.chapterStats) ? loaded.chapterStats : {};
      const validSubjectIds = new Set(loadSubjectsIndex().map(subject => subject.id));
      loaded.history = loaded.history.filter(entry => validSubjectIds.has(entry.subjectId));
      Object.keys(loaded.subjectStats).forEach(subjectId => {
        if (!validSubjectIds.has(subjectId)) delete loaded.subjectStats[subjectId];
      });
      Object.keys(loaded.chapterStats).forEach(key => {
        const stat = loaded.chapterStats[key];
        if (!stat || !validSubjectIds.has(stat.subjectId)) delete loaded.chapterStats[key];
      });
      const savedTest = loaded.resumableTest;
      if (!savedTest || typeof savedTest !== 'object' || !validSubjectIds.has(savedTest.subjectId)) {
        loaded.resumableTest = null;
      } else {
        savedTest.mcqs = Array.isArray(savedTest.mcqs) ? savedTest.mcqs.filter(item => item && typeof item === 'object').map(sanitizeMcq) : [];
        savedTest.shortQuestions = Array.isArray(savedTest.shortQuestions) ? savedTest.shortQuestions.filter(item => item && typeof item === 'object').map(sanitizeSubjective) : [];
        savedTest.longQuestions = Array.isArray(savedTest.longQuestions) ? savedTest.longQuestions.filter(item => item && typeof item === 'object').map(sanitizeSubjective) : [];
        ['mcqAnswers', 'shortDrafts', 'shortScores', 'shortRevealed', 'longDrafts', 'longScores', 'longRevealed'].forEach(key => {
          if (!savedTest[key] || typeof savedTest[key] !== 'object' || Array.isArray(savedTest[key])) savedTest[key] = {};
        });
        // The wall-clock exam deadline is session-only: it must not be restored
        // from storage, otherwise resuming an exam after the app was closed for
        // longer than the remaining time auto-submits it immediately. Resume
        // re-anchors from the persisted remaining seconds instead.
        delete savedTest.timerEndsAtMs;
        if (!savedTest.mcqs.length && !savedTest.shortQuestions.length && !savedTest.longQuestions.length) {
          loaded.resumableTest = null;
        }
      }
      return loaded;
    } catch (e) {
      console.error('Could not read saved analytics', e);
      return defaultAnalytics();
    }
  }

  function syncNativeCompletedTestsCountPortal() {
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.syncCompletedTestsCount === 'function') {
        window.AndroidBridge.syncCompletedTestsCount((analytics && Array.isArray(analytics.history)) ? analytics.history.length : 0);
      }
    } catch (_e) {}
  }

  function persistAnalytics() {
    if (analytics && Array.isArray(analytics.history)) {
      analytics.history.forEach(function (entry, idx) {
        if (idx >= 25 && entry && entry.reviewSnapshot) delete entry.reviewSnapshot;
      });
    }
    let json = JSON.stringify(analytics);
    try {
      if (window.AndroidBridge && window.AndroidBridge.saveAnalyticsJson) {
        window.AndroidBridge.saveAnalyticsJson(json);
      } else {
        localStorage.setItem(STORAGE_KEY, json);
      }
    } catch (e) {
      // Trim older Q-by-Q snapshots if storage quota is tight
      if (analytics && Array.isArray(analytics.history)) {
        for (let i = analytics.history.length - 1; i >= 0; i--) {
          if (analytics.history[i] && analytics.history[i].reviewSnapshot) {
            delete analytics.history[i].reviewSnapshot;
            try {
              json = JSON.stringify(analytics);
              if (window.AndroidBridge && window.AndroidBridge.saveAnalyticsJson) window.AndroidBridge.saveAnalyticsJson(json);
              else localStorage.setItem(STORAGE_KEY, json);
              break;
            } catch (_err) {}
          }
        }
      }
    }
    syncNativeCompletedTestsCountPortal();
  }

  function loadSubjectsIndex() {
    if (rawSubjectsIndex.length === 0) {
      try {
        const raw = window.AndroidBridge ? window.AndroidBridge.getSubjectsIndexJson() : '[]';
        const parsed = JSON.parse(raw || '[]');
        rawSubjectsIndex = Array.isArray(parsed)
          ? parsed.filter(subject => subject && typeof (subject.id || subject.i) === 'string').map(subject => {
            if (!subject.id) {
              subject = {
                id: subject.i,
                nameHindi: subject.h,
                nameEnglish: subject.e,
                shortCode: subject.s,
                totalMarksLabel: subject.t,
                subtitleHindi: subject.u,
                units: Array.isArray(subject.r) ? subject.r.map(unit => ({
                  id: unit[0], roman: unit[1], titleHindi: unit[2], titleEnglish: unit[3],
                  bsebWeightage: unit[4], chapterIds: unit[5]
                })) : [],
                chapterSummaries: Array.isArray(subject.c) ? subject.c.map(chapter => ({
                  id: chapter.i, unitId: chapter.u, unitLabel: chapter.l,
                  titleHindi: chapter.h, titleEnglish: chapter.e,
                  bsebMarksRange: chapter.m, file: chapter.f
                })) : [],
                dir: subject.d,
                lang: subject.l
              };
            }
            subject.nameHindi = typeof subject.nameHindi === 'string' ? subject.nameHindi : subject.id;
            subject.nameEnglish = typeof subject.nameEnglish === 'string' ? subject.nameEnglish : subject.id;
            subject.chapterSummaries = Array.isArray(subject.chapterSummaries)
              ? subject.chapterSummaries.filter(chapter => chapter && typeof chapter === 'object')
              : [];
            return subject;
          })
          : [];
      } catch (e) {
        console.error('Could not load subjects index', e);
        rawSubjectsIndex = [];
      }
    }
    subjectsIndex = rawSubjectsIndex.filter(subject => isSubjectEnabled(subject.id));
    return subjectsIndex;
  }

  function loadModelPapers() {
    if (modelPapers.length > 0) return modelPapers;
    try {
      const raw = window.AndroidBridge ? window.AndroidBridge.getModelPapersJson() : '[]';
      const validSubjectIds = new Set(loadSubjectsIndex().map(subject => subject.id));
      const parsed = JSON.parse(raw || '[]');
      modelPapers = Array.isArray(parsed)
        ? parsed.filter(paper => paper && typeof paper.id === 'string' && validSubjectIds.has(paper.subjectId)).map(paper => {
          paper.predictedTopics = Array.isArray(paper.predictedTopics) ? paper.predictedTopics.filter(item => typeof item === 'string') : [];
          paper.mcqCount = Number(paper.mcqCount) || 0;
          paper.shortCount = Number(paper.shortCount) || 0;
          paper.longCount = Number(paper.longCount) || 0;
          return paper;
        })
        : [];
    } catch (e) {
      console.error('Could not load model papers', e);
      modelPapers = [];
    }
    return modelPapers;
  }

  function loadPracticeExtraBank(subjectId) {
    if (!subjectId) return { mcqs: [], shortQuestions: [], longQuestions: [] };
    if (practiceExtraBank.has(subjectId)) {
      const cached = practiceExtraBank.get(subjectId);
      practiceExtraBank.delete(subjectId);
      practiceExtraBank.set(subjectId, cached);
      return cached;
    }
    try {
      const raw = window.AndroidBridge && window.AndroidBridge.getPracticeBankJson
        ? window.AndroidBridge.getPracticeBankJson(subjectId)
        : '{}';
      const parsed = JSON.parse(raw || '{}');
      const bank = parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? parsed
        : { mcqs: [], shortQuestions: [], longQuestions: [] };
      const prefix = subjectId.slice(0, 3).toUpperCase() + '-PB-';
      const overridesAll = getAdminQuestionOverridesMap();
      const subOverrides = (overridesAll && overridesAll[subjectId]) || {};
      const seenIds = new Set();
      if (Array.isArray(bank.mcqs)) {
        bank.mcqs = bank.mcqs.map(function (m, idx) {
          const qid = m.id || (prefix + String(idx + 1).padStart(4, '0'));
          seenIds.add(qid);
          const ov = subOverrides[qid];
          if (ov) {
            let ovOpts = m.options;
            try { if (ov.optionsJson) ovOpts = JSON.parse(ov.optionsJson); } catch (_e) {}
            return Object.assign({}, m, {
              id: qid,
              chapterId: ov.chapterId || m.chapterId || 1,
              question: ov.question || m.question,
              options: Array.isArray(ovOpts) && ovOpts.length ? ovOpts : m.options,
              correctIndex: ov.correctIndex != null ? Number(ov.correctIndex) : m.correctIndex,
              explanation: ov.explanation != null ? ov.explanation : m.explanation,
              _overridden: true
            });
          }
          return m.id ? m : Object.assign({}, m, { id: qid });
        });
        Object.keys(subOverrides).forEach(function (qid) {
          if (seenIds.has(qid)) return;
          const ov = subOverrides[qid];
          if (!ov || !ov.question) return;
          let ovOpts = [];
          try { if (ov.optionsJson) ovOpts = JSON.parse(ov.optionsJson); } catch (_e) {}
          bank.mcqs.unshift({
            id: qid,
            chapterId: ov.chapterId || 1,
            question: ov.question,
            options: Array.isArray(ovOpts) ? ovOpts : [],
            correctIndex: Number(ov.correctIndex || 0),
            explanation: ov.explanation || '',
            isCustom: true,
            _overridden: true
          });
        });
      }
      practiceExtraBank.set(subjectId, bank);
      if (practiceExtraBank.size > 5) practiceExtraBank.delete(practiceExtraBank.keys().next().value);
      return bank;
    } catch (e) {
      console.error('Could not load supplementary practice questions', e);
      return { mcqs: [], shortQuestions: [], longQuestions: [] };
    }
  }

  function getSubjectFull(subjectId, requestedChapterIds) {
    try {
      const summary = loadSubjectsIndex().find(subject => subject.id === subjectId);
      if (!summary) {
        throw new Error('Unsupported subject selection');
      }
      const allChapterIds = (summary.chapterSummaries || []).map(chapter => Number(chapter.id)).filter(id => id > 0);
      const chapterIds = Array.isArray(requestedChapterIds) && requestedChapterIds.length
        ? Array.from(new Set(requestedChapterIds.map(Number).filter(id => allChapterIds.includes(id))))
        : allChapterIds;
      const missingIds = chapterIds.filter(id => !subjectChapterCache.has(subjectId + ':' + id));
      const newlyLoaded = new Map();
      if (missingIds.length && !window.AndroidBridge?.getSubjectJson) {
        throw new Error('Chapter data is unavailable');
      }
      if (missingIds.length) {
        const raw = window.AndroidBridge.getSubjectJson(subjectId, JSON.stringify(missingIds));
        const data = JSON.parse(raw || '{}');
        if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Subject data is invalid');
        (Array.isArray(data.chapters) ? data.chapters : []).forEach(chapter => {
          if (!chapter || typeof chapter !== 'object' || !allChapterIds.includes(Number(chapter.id))) return;
          ['mcqs', 'shortQuestions', 'longQuestions', 'importantFacts', 'keyPointGroups', 'definitions'].forEach(key => {
            if (!Array.isArray(chapter[key])) chapter[key] = [];
          });
          chapter.mcqs = chapter.mcqs.filter(item => item && typeof item === 'object').map(sanitizeMcq);
          try {
            const subOv = (getAdminQuestionOverridesMap()[subjectId]) || {};
            const chNum = Number(chapter.id);
            const seenChIds = new Set();
            chapter.mcqs = chapter.mcqs.map((m, idx) => {
              const qid = m.id || (subjectId.slice(0, 3).toUpperCase() + '-CH' + String(chNum).padStart(2, '0') + '-Q' + String(idx + 1).padStart(2, '0'));
              seenChIds.add(qid);
              const ov = subOv[qid];
              if (!ov) return m.id ? m : Object.assign({}, m, { id: qid });
              let ovOpts = m.options;
              try { if (ov.optionsJson) ovOpts = JSON.parse(ov.optionsJson); } catch (_e) {}
              return Object.assign({}, m, {
                id: qid,
                question: ov.question || m.question,
                options: Array.isArray(ovOpts) && ovOpts.length ? ovOpts : m.options,
                correctIndex: ov.correctIndex != null ? Number(ov.correctIndex) : m.correctIndex,
                explanation: ov.explanation != null ? ov.explanation : m.explanation,
                _overridden: true
              });
            });
            Object.keys(subOv).forEach(qid => {
              const ov = subOv[qid];
              if (!ov || !ov.question || seenChIds.has(qid) || Number(ov.chapterId || 1) !== chNum) return;
              let ovOpts = [];
              try { if (ov.optionsJson) ovOpts = JSON.parse(ov.optionsJson); } catch (_e) {}
              chapter.mcqs.unshift(sanitizeMcq({
                id: qid,
                chapterId: chNum,
                question: ov.question,
                options: Array.isArray(ovOpts) ? ovOpts : [],
                correctIndex: Number(ov.correctIndex || 0),
                explanation: ov.explanation || '',
                isCustom: true,
                _overridden: true
              }));
            });
          } catch (_e) {}
          chapter.shortQuestions = chapter.shortQuestions.filter(item => item && typeof item === 'object').map(sanitizeSubjective);
          chapter.longQuestions = chapter.longQuestions.filter(item => item && typeof item === 'object').map(sanitizeSubjective);
          const key = subjectId + ':' + Number(chapter.id);
          newlyLoaded.set(Number(chapter.id), chapter);
          subjectChapterCache.delete(key);
          subjectChapterCache.set(key, chapter);
          if (subjectChapterCache.size > 18) subjectChapterCache.delete(subjectChapterCache.keys().next().value);
        });
      }
      const chapters = chapterIds
        .map(id => newlyLoaded.get(id) || subjectChapterCache.get(subjectId + ':' + id))
        .filter(Boolean);
      return Object.assign({}, summary, { chapters });
    } catch (e) {
      console.error('Could not load subject data for ' + subjectId, e);
      return { id: subjectId, chapterSummaries: [], chapters: [] };
    }
  }

  function loadSubjectFull(subjectId, requestedChapterIds) {
    return getSubjectFull(subjectId, requestedChapterIds);
  }

  function loadModelPaper(paperId) {
    try {
      if (!window.AndroidBridge || !window.AndroidBridge.getModelPaperJson) return null;
      const paper = JSON.parse(window.AndroidBridge.getModelPaperJson(paperId) || '{}');
      if (!paper || paper.id !== paperId) return null;
      paper.mcqs = Array.isArray(paper.mcqs) ? paper.mcqs.filter(item => item && typeof item === 'object').map(sanitizeMcq) : [];
      paper.shortQuestions = Array.isArray(paper.shortQuestions) ? paper.shortQuestions.filter(item => item && typeof item === 'object').map(sanitizeSubjective) : [];
      paper.longQuestions = Array.isArray(paper.longQuestions) ? paper.longQuestions.filter(item => item && typeof item === 'object').map(sanitizeSubjective) : [];
      return paper;
    } catch (e) {
      console.error('Could not load model paper ' + paperId, e);
      return null;
    }
  }

  const _MATH_SUP = {'0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹','+':'⁺','-':'⁻','n':'ⁿ','i':'ⁱ','T':'ᵀ','°':'°'};
  const _MATH_SUB = {'0':'₀','1':'₁','2':'₂','3':'₃','4':'₄','5':'₅','6':'₆','7':'₇','8':'₈','9':'₉','+':'₊','-':'₋','a':'ₐ','e':'ₑ','h':'ₕ','i':'ᵢ','j':'ⱼ','k':'ₖ','l':'ₗ','m':'ₘ','n':'ₙ','o':'ₒ','p':'ₚ','r':'ᵣ','s':'ₛ','t':'ₜ','u':'ᵤ','v':'ᵥ','x':'ₓ'};
  const _RAW_LATEX_RE = /\u20D7|\$[^$\n]{1,260}\$|\\(?:frac|vec|hat|bar|overline|sqrt|text|mathrm|mathbf|operatorname|mathbb|xrightarrow|varepsilon|epsilon|alpha|beta|gamma|Delta|delta|rho|sigma|omega|theta|phi|Phi|lambda|mu|nu|tau|pi|oint|int|sum|infty|times|cdot|pm|leq|le|geq|ge|neq|ne|approx|propto|Rightarrow|rightarrow|to|rightleftharpoons|circ|AA|sin|cos|tan|log|ln)\b|\\%|\*\*[^*\n]{1,220}\*\*|[A-Za-zΦΔεμλσρθωΩαβγτΛχ°]_(?:\{[^{}]{1,16}\}|1\/2|[A-Za-z0-9+-]{1,12}(?![A-Za-z0-9_]))|[A-Za-z0-9)\]]\^(?:\{[^{}]{1,14}\}|[-+]?[A-Za-z0-9]{1,8}(?![A-Za-z0-9]))/;
  const _VEC_COMBINING_RE = /(d[A-Za-z]|[A-Za-z]{1,2}|[τμωαβγΔΦΩρσλ])\u20D7/g;
  function _convMathCore(expr, allowHtml) {
    return expr
      .replace(/\\\u20D7tau/g, allowHtml ? '<span class="math-vec">τ</span>' : 'τ')
      .replace(_VEC_COMBINING_RE, (_, v) => allowHtml ? `<span class="math-vec">${v}</span>` : v)
      .replace(/\u20D7/g, '')
      .replace(/\\%/g, '%')
      .replace(/\\(?:text|mathrm|mathbf|operatorname)\{([^{}]*)\}/g, '$1')
      .replace(/\\mathbb\{([A-Z])\}/g, (_, c) => ({R:'ℝ',N:'ℕ',Z:'ℤ',Q:'ℚ',C:'ℂ'}[c] || c))
      .replace(/\\xrightarrow\{([^{}]*)\}/g, (_, l) => l.trim() ? ' —(' + l.trim() + ')→ ' : ' → ')
      .replace(/\\vec\{([^{}]+)\}/g, (_, v) => allowHtml ? `<span class="math-vec">${v.trim()}</span>` : v.trim())
      .replace(/\\hat\{([^{}]+)\}/g, (_, v) => ({i:'î',j:'ĵ',k:'k̂',n:'n̂',r:'r̂'}[v.trim()] || v.trim() + '\u0302'))
      .replace(/\\(?:bar|overline)\{([^{}]+)\}/g, (_, v) => v.trim() + '\u0304')
      .replace(/\\(?:d|t)?frac\{([^{}]+)\}\{([^{}]+)\}/g, (_, n, d) => {
        const nt = n.trim(), dt = d.trim();
        const k = nt + '/' + dt;
        if (k === '1/2') return '½'; if (k === '1/4') return '¼'; if (k === '3/4') return '¾';
        if (allowHtml) return `<span class="math-frac"><span class="math-num">${nt}</span><span class="math-den">${dt}</span></span>`;
        return (/[+\-\s]/.test(nt) ? '(' + nt + ')' : nt) + '/' + (/[+\-\s/*·×]/.test(dt) ? '(' + dt + ')' : dt);
      })
      .replace(/\\sqrt\{([^{}]+)\}/g, (_, v) => /^[a-zA-Z0-9πλμ]+$/.test(v.trim()) ? '√' + v.trim() : '√(' + v.trim() + ')')
      .replace(/\\rightleftharpoons\b/g, '⇌').replace(/\\Leftrightarrow\b|\\iff\b/g, '⇔').replace(/\\leftrightarrow\b/g, '↔')
      .replace(/\\Rightarrow\b/g, '⇒').replace(/\\rightarrow\b|\\to\b/g, '→').replace(/\\varepsilon\b|\\epsilon\b/g, 'ε')
      .replace(/\\alpha\b/g, 'α').replace(/\\beta\b/g, 'β').replace(/\\gamma\b/g, 'γ').replace(/\\Delta\b/g, 'Δ')
      .replace(/\\delta\b/g, 'δ').replace(/\\rho\b/g, 'ρ').replace(/\\Sigma\b/g, 'Σ').replace(/\\sigma\b/g, 'σ')
      .replace(/\\Omega\b/g, 'Ω').replace(/\\omega\b/g, 'ω').replace(/\\theta\b/g, 'θ').replace(/\\Phi\b/g, 'Φ')
      .replace(/\\phi\b|\\varphi\b/g, 'φ').replace(/\\lambda\b/g, 'λ').replace(/\\mu\b/g, 'μ').replace(/\\nu\b/g, 'ν')
      .replace(/\\tau\b/g, 'τ').replace(/\\eta\b/g, 'η').replace(/\\pi\b/g, 'π').replace(/\\chi\b/g, 'χ')
      .replace(/\\oint\b/g, '∮').replace(/\\int\b/g, '∫').replace(/\\sum\b/g, '∑').replace(/\\infty\b/g, '∞')
      .replace(/\\times\b/g, '×').replace(/\\cdot\b/g, '·').replace(/\\pm\b/g, '±').replace(/\\leq?\b/g, '≤')
      .replace(/\\geq?\b/g, '≥').replace(/\\neq?\b/g, '≠').replace(/\\approx\b/g, '≈').replace(/\\propto\b/g, '∝')
      .replace(/\\circ\b/g, '°').replace(/\\AA\b/g, 'Å').replace(/\\cap\b/g, '∩').replace(/\\cup\b/g, '∪')
      .replace(/\\in\b/g, '∈').replace(/\\(sin|cos|tan|cot|sec|csc|log|ln|lim)\b/g, '$1')
      .replace(/\\(?:left|right)\b/g, '').replace(/\\[,;: ]/g, ' ').replace(/\\!/g, '')
      .replace(/\*\*([^*\n]{1,220}?)\*\*/g, allowHtml ? '<strong>$1</strong>' : '$1')
      .replace(/([A-Za-z0-9)\]])\^(?:\{([^{}]{1,14})\}|([-+]?[A-Za-z0-9°]{1,8})(?![A-Za-z0-9]))/g, (m, base, g, c) => {
        const val = (g || c || '').trim();
        if (val === '°') return base + '°';
        if (allowHtml) return `${base}<sup>${val}</sup>`;
        const chars = [...val];
        return chars.every(ch => _MATH_SUP[ch]) ? base + chars.map(ch => _MATH_SUP[ch]).join('') : base + '^' + val;
      })
      .replace(/([A-Za-zΦΔεμλσρθωΩαβγτΛχ°])_(?:\{([^{}]{1,16})\}|(1\/2|[A-Za-z0-9+-]{1,12})(?![A-Za-z0-9_]))/g, (m, base, g, c) => {
        const val = (g || c || '').trim();
        if (val === '1/2') return allowHtml ? `${base}<sub>1/2</sub>` : base + '₁/₂';
        if (allowHtml) return `${base}<sub>${val}</sub>`;
        const chars = [...val];
        return chars.every(ch => _MATH_SUB[ch]) ? base + chars.map(ch => _MATH_SUB[ch]).join('') : base + '_' + val;
      })
      .replace(/\\([{}])/g, '$1').replace(/\s{2,}/g, ' ').trim();
  }
  function sanitizeMathPlain(raw, allowHtml) {
    if (!raw || !_RAW_LATEX_RE.test(raw)) return raw;
    let out = raw.replace(/\$\$([\s\S]+?)\$\$/g, (_, e) => _convMathCore(e, !!allowHtml)).replace(/\$([^$\n]{1,260}?)\$/g, (_, e) => _convMathCore(e, !!allowHtml));
    return _RAW_LATEX_RE.test(out) ? _convMathCore(out, !!allowHtml) : out;
  }

  function esc(str) {
    return sanitizeMathPlain(String(str == null ? '' : str), false)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escMath(str) {
    const escapedRaw = String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
    return sanitizeMathPlain(escapedRaw, true);
  }

  function sanitizeHttpUrlPortal(raw, fallback) {
    const fb = fallback || 'https://biharboardonline.bihar.gov.in/';
    const txt = String(raw == null ? '' : raw).trim();
    if (!txt) return fb;
    try {
      const u = new URL(txt);
      return (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : fb;
    } catch (_e) {
      return fb;
    }
  }

  function safeStorageGetPortal(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v == null ? (fallback === undefined ? null : fallback) : v;
    } catch (_e) {
      return fallback === undefined ? null : fallback;
    }
  }

  function safeStorageSetPortal(key, val) {
    try { localStorage.setItem(key, String(val)); } catch (_e) {}
  }

  function safeJsonParsePortal(raw, fallback) {
    if (!raw || typeof raw !== 'string') return fallback;
    try {
      const p = JSON.parse(raw);
      return p == null ? fallback : p;
    } catch (_e) {
      return fallback;
    }
  }

  function subjectSummaryById(id) {
    return loadSubjectsIndex().find(s => s.id === id) || loadSubjectsIndex()[0];
  }

  function isHundredMarkSubject(subjectId) {
    return subjectId === 'mathematics' || subjectId === 'hindi' || subjectId === 'english' || subjectId === 'urdu';
  }

  function getBoardBlueprint(subjectId) {
    if (isHundredMarkSubject(subjectId)) {
      return { totalMarks: 100, durationMin: 195, mcqTotal: 100, mcqCap: 50, shortTotal: 30, shortCap: 15, longTotal: 8, longCap: 4 };
    }
    return { totalMarks: 70, durationMin: 195, mcqTotal: 70, mcqCap: 35, shortTotal: 20, shortCap: 10, longTotal: 6, longCap: 3 };
  }

  function seededShuffle(arr, seedNum) {
    const copy = arr.slice();
    let s = (seedNum || 1337) >>> 0;
    for (let i = copy.length - 1; i > 0; i--) {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      const j = s % (i + 1);
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function hashStr(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function gatherSubjectPools(subjectId, chapterIds, difficultyFilter) {
    const sub = getSubjectFull(subjectId, chapterIds);
    const rawExtra = loadPracticeExtraBank(subjectId);
    const extra = rawExtra && typeof rawExtra === 'object' && !Array.isArray(rawExtra)
      ? rawExtra
      : { mcqs: [], shortQuestions: [], longQuestions: [] };
    extra.mcqs = Array.isArray(extra.mcqs) ? extra.mcqs.filter(item => item && typeof item === 'object').map(sanitizeMcq) : [];
    extra.shortQuestions = Array.isArray(extra.shortQuestions) ? extra.shortQuestions.filter(item => item && typeof item === 'object').map(sanitizeSubjective) : [];
    extra.longQuestions = Array.isArray(extra.longQuestions) ? extra.longQuestions.filter(item => item && typeof item === 'object').map(sanitizeSubjective) : [];
    const chapters = (sub.chapters || []).filter(ch => !chapterIds || chapterIds.length === 0 || chapterIds.includes(ch.id));
    const chMap = {};
    (sub.chapters || []).forEach(c => { chMap[c.id] = c.titleHindi; });

    const allMcqs = [];
    const allShorts = [];
    const allLongs = [];
    const seenQ = new Set();
    const seenS = new Set();
    const seenL = new Set();

    function pushMcq(m, cid, ctitle, srcTag, diffTag) {
      const key = (m.question || '').trim().slice(0, 85);
      if (!key || seenQ.has(key)) return;
      seenQ.add(key);
      allMcqs.push(Object.assign({}, m, {
        chapterId: cid || m.chapterId || 1,
        chapterTitle: ctitle || chMap[cid || m.chapterId || 1] || ('Ch ' + (cid || 1)),
        _source: srcTag || m.source || 'board',
        _difficulty: diffTag || m.difficulty || 'board'
      }));
    }
    function pushShort(s, cid, ctitle) {
      const key = (s.question || '').trim().slice(0, 85);
      if (!key || seenS.has(key)) return;
      seenS.add(key);
      allShorts.push(Object.assign({}, s, { chapterId: cid || s.chapterId || 1, chapterTitle: ctitle || chMap[cid || s.chapterId || 1] || '', marks: 2 }));
    }
    function pushLong(l, cid, ctitle) {
      const key = (l.question || '').trim().slice(0, 85);
      if (!key || seenL.has(key)) return;
      seenL.add(key);
      allLongs.push(Object.assign({}, l, { chapterId: cid || l.chapterId || 1, chapterTitle: ctitle || chMap[cid || l.chapterId || 1] || '', marks: 5 }));
    }

    // Extra bank first for NCERT / VVI priority
    (extra.mcqs || []).forEach(m => {
      if (!chapterIds || chapterIds.length === 0 || chapterIds.includes(m.chapterId)) {
        pushMcq(m, m.chapterId, chMap[m.chapterId], m.source, m.difficulty);
      }
    });
    (extra.shortQuestions || []).forEach(s => {
      if (!chapterIds || chapterIds.length === 0 || chapterIds.includes(s.chapterId)) {
        pushShort(s, s.chapterId, chMap[s.chapterId]);
      }
    });
    (extra.longQuestions || []).forEach(l => {
      if (!chapterIds || chapterIds.length === 0 || chapterIds.includes(l.chapterId)) {
        pushLong(l, l.chapterId, chMap[l.chapterId]);
      }
    });

    chapters.forEach(ch => {
      (ch.mcqs || []).forEach(m => {
        const yr = String(m.year || '');
        const isVvi = (m.variants && m.variants.length > 0) || yr.split(',').length >= 2 || yr.includes('2025') || yr.includes('2026');
        pushMcq(m, ch.id, ch.titleHindi, 'pyq', isVvi ? 'vvi' : 'board');
      });
      (ch.shortQuestions || []).forEach(s => pushShort(s, ch.id, ch.titleHindi));
      (ch.longQuestions || []).forEach(l => pushLong(l, ch.id, ch.titleHindi));
      if (ch.expected2027 && typeof ch.expected2027 === 'object') {
        (ch.expected2027.mcqs || []).forEach(m => pushMcq(sanitizeMcq(m), ch.id, ch.titleHindi, 'vvi', 'vvi'));
        (ch.expected2027.shortQuestions || []).forEach(s => pushShort(sanitizeSubjective(s), ch.id, ch.titleHindi));
        (ch.expected2027.longQuestions || []).forEach(l => pushLong(sanitizeSubjective(l), ch.id, ch.titleHindi));
      }
    });

    let rankedMcqs = allMcqs;
    if (difficultyFilter === 'ncert') {
      const pref = allMcqs.filter(m => m._difficulty === 'ncert' || m._source === 'ncert');
      const rest = allMcqs.filter(m => !(m._difficulty === 'ncert' || m._source === 'ncert'));
      rankedMcqs = pref.concat(rest);
    } else if (difficultyFilter === 'vvi') {
      const pref = allMcqs.filter(m => m._difficulty === 'vvi' || m._source === 'vvi');
      const rest = allMcqs.filter(m => !(m._difficulty === 'vvi' || m._source === 'vvi'));
      rankedMcqs = pref.concat(rest);
    }
    return { sub, mcqs: rankedMcqs, shorts: allShorts, longs: allLongs };
  }

  function buildQuestionPool(subjectId, chapterIds, mcqLimit, shortLimit, longLimit, title, durationMin, officialPattern, difficultyFilter, practiceMode, seedVal, selectedTopicIds, selectedSubTopicIds) {
    const pools = gatherSubjectPools(subjectId, chapterIds, difficultyFilter || 'board');
    const tSet = new Set(Array.isArray(selectedTopicIds) ? selectedTopicIds : []);
    const stSet = new Set(Array.isArray(selectedSubTopicIds) ? selectedSubTopicIds : []);
    const hasTopicScope = tSet.size > 0 || stSet.size > 0;

    // Guarantee exact BSEB full board lengths (70/20/6 or 100/30/8) by topping up from official model papers if needed
    if (officialPattern && (!chapterIds || chapterIds.length === 0) && !hasTopicScope) {
      const seenM = new Set(pools.mcqs.map(x => String(x.question || '').trim().toLowerCase().slice(0, 72)));
      const seenS = new Set(pools.shorts.map(x => String(x.question || '').trim().toLowerCase().slice(0, 72)));
      const seenL = new Set(pools.longs.map(x => String(x.question || '').trim().toLowerCase().slice(0, 72)));
      if (pools.mcqs.length < mcqLimit || pools.shorts.length < shortLimit || pools.longs.length < longLimit) {
        const subModels = loadModelPapers().filter(p => p.subjectId === subjectId);
        subModels.forEach(p => {
          (p.mcqs || []).forEach(m => {
            const k = String(m.question || '').trim().toLowerCase().slice(0, 72);
            if (k && !seenM.has(k)) { seenM.add(k); pools.mcqs.push(sanitizeMcq(m)); }
          });
          (p.shortQuestions || []).forEach(s => {
            const k = String(s.question || '').trim().toLowerCase().slice(0, 72);
            if (k && !seenS.has(k)) { seenS.add(k); pools.shorts.push(sanitizeSubjective(s)); }
          });
          (p.longQuestions || []).forEach(l => {
            const k = String(l.question || '').trim().toLowerCase().slice(0, 72);
            if (k && !seenL.has(k)) { seenL.add(k); pools.longs.push(sanitizeSubjective(l)); }
          });
        });
      }
    }

    const pick = (arr, limit, salt) => {
      if (limit <= 0 || arr.length === 0) return [];
      const list = seedVal != null ? seededShuffle(arr, seedVal + salt) : seededShuffle(arr, Date.now() + salt);
      return list.slice(0, Math.min(limit, list.length));
    };

    const pickScoped = (arr, limit, salt, textFn) => {
      if (!hasTopicScope) return pick(arr, limit, salt);
      const { matched, others } = prioritizeItemsByTopicScopePortal(arr, textFn, x => x.chapterId, subjectId, tSet, stSet);
      if (matched.length >= limit) return pick(matched, limit, salt);
      return matched.concat(pick(others, Math.max(0, limit - matched.length), salt + 7));
    };

    let mcqs;
    if (difficultyFilter === 'ncert' || difficultyFilter === 'vvi') {
      const primary = pools.mcqs.filter(m => m._difficulty === difficultyFilter || m._source === difficultyFilter);
      const secondary = pools.mcqs.filter(m => !(m._difficulty === difficultyFilter || m._source === difficultyFilter));
      const combined = pickScoped(primary, mcqLimit, 11, m => `${m.question || ''} ${m.questionEn || ''} ${m.explanation || ''} ${m.explanationEn || ''}`)
        .concat(pickScoped(secondary, Math.max(0, mcqLimit - primary.length), 23, m => `${m.question || ''} ${m.questionEn || ''} ${m.explanation || ''} ${m.explanationEn || ''}`));
      mcqs = combined.slice(0, Math.min(mcqLimit, pools.mcqs.length));
    } else {
      mcqs = pickScoped(pools.mcqs, mcqLimit, 17, m => `${m.question || ''} ${m.questionEn || ''} ${m.explanation || ''} ${m.explanationEn || ''}`);
    }
    const shorts = pickScoped(pools.shorts, shortLimit, 31, s => `${s.question || ''} ${s.questionEn || ''} ${(s.answerPoints || []).join(' ')} ${(s.answerPointsEn || []).join(' ')}`);
    const longs = pickScoped(pools.longs, longLimit, 47, l => `${l.question || ''} ${l.questionEn || ''} ${(l.answerPoints || []).join(' ')} ${(l.answerPointsEn || []).join(' ')}`);

    const is100 = isHundredMarkSubject(subjectId);
    const mcqCap = officialPattern ? Math.min(mcqs.length, is100 ? 50 : 35) : mcqs.length;
    const shortCap = officialPattern ? Math.min(shorts.length, is100 ? 15 : 10) : shorts.length;
    const longCap = officialPattern ? Math.min(longs.length, is100 ? 4 : 3) : longs.length;

    return {
      id: 'test-' + Date.now(),
      subjectId: subjectId,
      subjectHindi: (pools.sub && pools.sub.nameHindi) || subjectId,
      title: title,
      durationMinutes: durationMin,
      remainingSec: durationMin * 60,
      practiceMode: practiceMode || 'timed',
      mcqChoiceCap: Math.max(1, mcqCap),
      shortChoiceCap: Math.max(0, shortCap),
      longChoiceCap: Math.max(0, longCap),
      mcqs: mcqs,
      shortQuestions: shorts,
      longQuestions: longs,
      mcqAnswers: {},
      shortDrafts: {},
      shortScores: {},
      shortRevealed: {},
      longDrafts: {},
      longScores: {},
      longRevealed: {},
      submitted: false,
      resultSummary: null
    };
  }

  // ==================== PURE-WHITE A4 QUESTION PAPER PDF GENERATOR ====================
  function buildPrintableTestPaperHtml(session) {
    if (!session || typeof session !== 'object') throw new Error('The selected practice paper is unavailable');
    session.mcqs = Array.isArray(session.mcqs) ? session.mcqs.map(sanitizeMcq) : [];
    session.shortQuestions = Array.isArray(session.shortQuestions) ? session.shortQuestions.map(sanitizeSubjective) : [];
    session.longQuestions = Array.isArray(session.longQuestions) ? session.longQuestions.map(sanitizeSubjective) : [];
    session.mcqChoiceCap = Number.isFinite(session.mcqChoiceCap) ? session.mcqChoiceCap : session.mcqs.length;
    session.shortChoiceCap = Number.isFinite(session.shortChoiceCap) ? session.shortChoiceCap : session.shortQuestions.length;
    session.longChoiceCap = Number.isFinite(session.longChoiceCap) ? session.longChoiceCap : session.longQuestions.length;
    const isUrdu = session.subjectId === 'urdu';
    const isBilingualSub = !isUrdu && session.subjectId !== 'hindi' && session.subjectId !== 'english';
    const printMode = isBilingualSub ? cbtLangMode : (useEnglishFor(session.subjectId) ? 'en' : 'hi');
    const useEn = printMode === 'en';
    const showBoth = isBilingualSub && printMode === 'both';
    const enPrimary = useEnglishFor(session.subjectId);
    const labels = isUrdu ? ['الف', 'ب', 'ج', 'د'] : ['A', 'B', 'C', 'D'];
    const totalMarks = session.mcqChoiceCap + (session.shortChoiceCap * 2) + (session.longChoiceCap * 5);

    const mcqHtml = (session.mcqs || []).map((m, i) => {
      const qHi = m.question || '';
      const qEn = m.questionEn && m.questionEn !== qHi ? m.questionEn : '';
      const primaryQ = showBoth ? (enPrimary && qEn ? qEn : qHi) : (useEn && qEn ? qEn : qHi);
      const altQ = showBoth ? (enPrimary && qEn ? qHi : qEn) : '';
      const secondaryQ = altQ && altQ !== primaryQ ? `<div class="pq-q-en">${esc(altQ)}</div>` : '';
      const optsHi = mcqOptionsList(m, false);
      const optsEn = mcqOptionsList(m, true);
      const primaryOpts = showBoth ? (enPrimary ? optsEn : optsHi) : (useEn ? optsEn : optsHi);
      const altOpts = showBoth ? (enPrimary ? optsHi : optsEn) : null;
      return `
        <div class="pq-item">
          <div class="pq-q">${isUrdu ? `سوال ${i + 1}. ` : `Q${i + 1}. `}${esc(primaryQ)} ${m.year ? `<span class="pq-yr">[${esc(m.year)}]</span>` : ''}</div>
          ${secondaryQ}
          <div class="pq-opts">
            ${primaryOpts.map((o, oi) => {
              const subOpt = altOpts && altOpts[oi] && altOpts[oi] !== o ? ` / ${esc(altOpts[oi])}` : '';
              return `<div><strong>(${labels[oi] || oi})</strong> ${esc(o)}${subOpt}</div>`;
            }).join('')}
          </div>
        </div>
      `;
    }).join('');

    const shortHtml = (session.shortQuestions || []).map((s, i) => {
      const qHi = s.question || '';
      const qEn = s.questionEn && s.questionEn !== qHi ? s.questionEn : '';
      const primaryQ = showBoth ? (enPrimary && qEn ? qEn : qHi) : (useEn && qEn ? qEn : qHi);
      const altQ = showBoth ? (enPrimary && qEn ? qHi : qEn) : '';
      const secondaryQ = altQ && altQ !== primaryQ ? `<div class="pq-q-en">${esc(altQ)}</div>` : '';
      return `
        <div class="pq-item">
          <div class="pq-q">${isUrdu ? `مختصر ${i + 1}. ` : `S${i + 1}. `}${esc(primaryQ)} <span class="pq-yr">[2 Marks${s.year ? ' · ' + esc(s.year) : ''}]</span></div>
          ${secondaryQ}
        </div>
      `;
    }).join('');

    const longHtml = (session.longQuestions || []).map((l, i) => {
      const qHi = l.question || '';
      const qEn = l.questionEn && l.questionEn !== qHi ? l.questionEn : '';
      const primaryQ = showBoth ? (enPrimary && qEn ? qEn : qHi) : (useEn && qEn ? qEn : qHi);
      const altQ = showBoth ? (enPrimary && qEn ? qHi : qEn) : '';
      const secondaryQ = altQ && altQ !== primaryQ ? `<div class="pq-q-en">${esc(altQ)}</div>` : '';
      return `
        <div class="pq-item">
          <div class="pq-q">${isUrdu ? `طویل ${i + 1}. ` : `L${i + 1}. `}${esc(primaryQ)} <span class="pq-yr">[5 Marks${l.year ? ' · ' + esc(l.year) : ''}]</span></div>
          ${secondaryQ}
        </div>
      `;
    }).join('');

    const ansKeyHtml = (session.mcqs || []).map((m, i) =>
      `<span><strong>${i + 1}:</strong> (${labels[m.correctIndex] || labels[0]})</span>`
    ).join(' · ');

    const keyUseEn = showBoth ? enPrimary : useEn;
    const subjKeyHtml = (session.shortQuestions || []).map((s, i) => {
      const pts = subjPointsList(s, keyUseEn);
      return pts.length ? `<div class="ak-subj"><strong>S${i + 1}:</strong> ${esc(pts.join(' | '))}</div>` : '';
    }).join('') + (session.longQuestions || []).map((l, i) => {
      const pts = subjPointsList(l, keyUseEn);
      return pts.length ? `<div class="ak-subj"><strong>L${i + 1}:</strong> ${esc(pts.join(' | '))}</div>` : '';
    }).join('');

    return `<!DOCTYPE html>
<html lang="${isUrdu ? 'ur' : 'hi'}" ${isUrdu ? 'dir="rtl"' : ''}>
<head>
<meta charset="UTF-8" />
<meta name="color-scheme" content="light only" />
<title>${esc(session.title)} — BSEB Saarthi</title>
<style>
  @font-face {
font-family: 'Noto Nastaliq Urdu';
src: url('file:///android_asset/fonts/NotoNastaliqUrdu.ttf') format('truetype');
  }
  @page { size: A4 portrait; margin: 10mm; }
  body {
margin: 0;
padding: 0;
background: #FFFFFF;
color: #0F172A;
font-family: ${isUrdu ? "'Noto Nastaliq Urdu', 'Noto Naskh Arabic', 'Nafees Web Naskh', serif" : "'Noto Sans Devanagari', system-ui, sans-serif"};
font-size: ${isUrdu ? '17.5px' : '11.2px'};
line-height: ${isUrdu ? '2.2' : '1.44'};
${isUrdu ? 'word-spacing: 2px;' : ''}
direction: ${isUrdu ? 'rtl' : 'ltr'};
  }
  .qp-head { border: 1.5px solid #0F172A; padding: 8px 12px; text-align: center; margin-bottom: 10px; }
  .qp-board { font-size: 12.5px; font-weight: 800; letter-spacing: 0.4px; }
  .qp-title { font-size: 14.5px; font-weight: 800; margin-top: 3px; }
  .qp-instr { font-size: 10.4px; color: #334155; margin-top: 4px; }
  .qp-meta { display: flex; justify-content: space-between; font-size: 11px; font-weight: 700; border-top: 1px solid #94A3B8; margin-top: 6px; padding-top: 5px; }
  .qp-sec { font-weight: 800; font-size: 12px; background: #F1F5F9; border: 1px solid #CBD5E1; padding: 4px 8px; margin: 10px 0 6px; break-after: avoid; }
  .pq-grid { column-count: ${isUrdu ? '1' : '2'}; column-gap: 6mm; }
  .pq-item { padding: 4px 0; border-bottom: 0.5px dotted #CBD5E1; break-inside: avoid; }
  .pq-q { font-weight: 700; }
  .pq-q-en { font-size: 0.92em; color: #334155; margin-top: 1px; }
  .pq-yr { font-size: 0.85em; color: #475569; direction: ltr; unicode-bidi: embed; }
  .pq-opts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2px 8px; margin-top: 3px; font-weight: 600; }
  .ans-key-page { page-break-before: always; break-before: page; padding-top: 6px; }
  .ans-key { margin-top: 8px; padding-top: 8px; border-top: 1.5px solid #0F172A; font-size: 10.8px; }
  .ak-subj { margin-top: 4px; font-size: 10.4px; color: #1E293B; }
  .qp-footer { margin-top: 12px; border-top: 1px solid #CBD5E1; padding-top: 5px; font-size: 10px; color: #475569; display: flex; justify-content: space-between; }
  .math-vec { display: inline-flex; flex-direction: column; align-items: center; justify-content: flex-end; font-style: italic; font-weight: 700; padding: 0 0.08em; line-height: 1; vertical-align: baseline; }
  .math-vec::before { content: "→"; display: block; font-style: normal; font-size: 0.62em; line-height: 0.55; margin-bottom: 0.05em; }
  .math-frac { display: inline-flex; flex-direction: column; align-items: center; vertical-align: middle; margin: 0 0.14em; line-height: 1.08; font-size: 0.88em; }
  .math-frac .math-num { border-bottom: 1px solid currentColor; padding: 0 0.2em 0.06em; }
  .math-frac .math-den { padding: 0.06em 0.2em 0; }
</style>
</head>
<body>
  <div class="qp-head">
<div class="qp-board">BIHAR SCHOOL EXAMINATION BOARD (BSEB) — INTERMEDIATE EXAMINATION (CLASS 12)</div>
<div class="qp-title">${esc(session.title)}</div>
<div class="qp-instr">${isUrdu ? 'ہدایات: امیدوار اپنے الفاظ میں جواب دیں۔ اضافی ۱۵ منٹ سوالنامہ پڑھنے کے لیے ہیں۔' : 'Instructions: Candidates are required to give answers in their own words. Extra 15 minutes are allotted for reading the question paper.'}</div>
<div class="qp-meta">
  <span>Subject: ${esc(session.subjectHindi)}</span>
  <span>Full Marks: ${totalMarks}</span>
  <span>Time: ${session.durationMinutes === 195 ? '3 Hours 15 Minutes' : session.durationMinutes + ' Min'}</span>
</div>
  </div>
  ${session.mcqs.length ? `<div class="qp-sec">${isUrdu ? `حصہ الف — معروضی سوالات (کل ${session.mcqs.length} میں سے ${session.mcqChoiceCap} حل کریں)` : `Section A — Objective MCQs (Attempt any ${session.mcqChoiceCap} out of ${session.mcqs.length} · 1 Mark each)`}</div><div class="pq-grid">${mcqHtml}</div>` : ''}
  ${session.shortQuestions.length ? `<div class="qp-sec">${isUrdu ? `حصہ ب — مختصر سوالات (۲ نمبر — ${session.shortChoiceCap} حل کریں)` : `Section B — Short Answer Questions (Attempt any ${session.shortChoiceCap} out of ${session.shortQuestions.length} · 2 Marks each)`}</div>${shortHtml}` : ''}
  ${session.longQuestions.length ? `<div class="qp-sec">${isUrdu ? `حصہ ج — طویل سوالات (۵ نمبر — ${session.longChoiceCap} حل کریں)` : `Section C — Long Answer Questions (Attempt any ${session.longChoiceCap} out of ${session.longQuestions.length} · 5 Marks each)`}</div>${longHtml}` : ''}
  <div class="ans-key-page">
<div class="qp-sec">${isUrdu ? 'آفیشل جوابی کلید اور اہم نکات (Answer Key)' : 'Official Answer Key & Marking Points — BSEB Saarthi'}</div>
${session.mcqs.length ? `<div class="ans-key"><strong>${isUrdu ? 'معروضی جوابی کلید:' : 'Section A (Objective MCQs):'}</strong> ${ansKeyHtml}</div>` : ''}
${subjKeyHtml ? `<div class="ans-key"><strong>${isUrdu ? 'مختصر اور طویل سوالات کے اہم نکات:' : 'Section B & C Key Marking Points:'}</strong>${subjKeyHtml}</div>` : ''}
<div class="qp-footer"><span>BSEB Saarthi · Class 12 Board Exam Prep</span><span>Pure-White A4 Print Ready</span></div>
  </div>
</body>
</html>`;
  }

  function printSessionAsA4Pdf(session) {
    try {
      const html = buildPrintableTestPaperHtml(session);
      if (!session.mcqs.length && !session.shortQuestions.length && !session.longQuestions.length) {
        showActionError('This practice paper has no questions to print.');
        return;
      }
      const safeName = (session.title || 'BSEB_Question_Paper').replace(/[^a-zA-Z0-9_\u0900-\u097F]+/g, '_').slice(0, 48);
      if (window.AndroidBridge && window.AndroidBridge.printCustomHtmlDocument) {
        window.AndroidBridge.printCustomHtmlDocument(html, safeName);
      } else {
        const iframe = document.createElement('iframe');
        iframe.style.position = 'fixed';
        iframe.style.right = '0';
        iframe.style.bottom = '0';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = '0';
        document.body.appendChild(iframe);
        const doc = iframe.contentDocument || (iframe.contentWindow && iframe.contentWindow.document);
        if (doc) {
          doc.open();
          doc.write(html);
          doc.close();
          setTimeout(() => {
            try { iframe.contentWindow && iframe.contentWindow.focus(); iframe.contentWindow && iframe.contentWindow.print(); } catch (e) {}
            setTimeout(() => { try { iframe.remove(); } catch (e) {} }, 1500);
          }, 250);
        }
      }
    } catch (error) {
      showActionError(error);
    }
  }

  // ==================== MULTI-SOURCE PRACTICE TEST CATALOG (ALL 6 SUBJECTS) ====================
  function getPracticeSetsCatalog() {
    if (practiceSetsCatalogCache) return practiceSetsCatalogCache;
    const subs = loadSubjectsIndex();
    const models = loadModelPapers();
    const catalog = [];

    // 1. Official BSEB Model Sets (2018-2026)
    models.forEach(p => {
      catalog.push({
        id: p.id,
        category: 'models',
        categoryLabel: 'Official BSEB Model Set',
        subjectId: p.subjectId,
        subjectHindi: p.subjectHindi,
        year: p.year,
        title: p.title,
        patternLabel: p.patternLabel,
        totalMarks: p.totalMarks,
        durationMinutes: p.durationMinutes || 195,
        predictedTopics: p.predictedTopics || [],
        mcqCount: p.mcqCount || (p.mcqs || []).length,
        shortCount: p.shortCount || (p.shortQuestions || []).length,
        longCount: p.longCount || (p.longQuestions || []).length,
        sourceType: 'model',
        paperRef: p
      });
    });

    const sentupYears = [2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018];
    const ncertThemes = [
      { key: 'line1', hi: 'NCERT Line-by-Line Master — Part I (Units 1–2)', ur: 'این سی ای آر ٹی مکمل مشق — حصہ اول (نثر و خاکہ)', diff: 'ncert' },
      { key: 'line2', hi: 'NCERT Line-by-Line Master — Part II (Core Chapters)', ur: 'این سی ای آر ٹی مکمل مشق — حصہ دوم (افسانہ و انشائیہ)', diff: 'ncert' },
      { key: 'exemplar', hi: 'NCERT Exemplar Conceptual & Assertion-Reason Set', ur: 'تصوراتی و ادبی تنقید ماسٹر سیٹ (Exemplar)', diff: 'ncert' },
      { key: 'diagram', hi: 'Diagram, Formula & Key-Term Master Drill', ur: 'اردو قواعد، اصنافِ ادب اور شعری اصطلاحات ماسٹر سیٹ', diff: 'ncert' },
      { key: 'full', hi: 'Complete Syllabus NCERT Mastery Paper', ur: 'مکمل نصاب این سی ای آر ٹی ماسٹر پیپر', diff: 'ncert' }
    ];

    subs.forEach(sub => {
      const bp = getBoardBlueprint(sub.id);
      const isUr = sub.id === 'urdu';
      const marks = bp.totalMarks;
      const chCount = (sub.chapterSummaries || []).length;

      // 1b. 2027 Expected Full-Length Board Set (Exact 70/100 Marks · 195 Min)
      catalog.push({
        id: `expected-2027-${sub.id}`,
        category: 'models',
        categoryLabel: '2027 Expected Full Board Set',
        subjectId: sub.id,
        subjectHindi: sub.nameHindi,
        year: 2027,
        title: isUr
          ? `بہار بورڈ 2027 متوقع مکمل پیپر — ${sub.nameHindi}`
          : `BSEB 2027 Expected Full Board Paper — ${sub.nameHindi}`,
        patternLabel: isUr
          ? `بہار بورڈ پیٹرن (۳ گھنٹے ۱۵ منٹ): ${bp.mcqTotal} معروضی (${bp.mcqCap} حل کریں) · ${bp.shortTotal} مختصر (${bp.shortCap}) · ${bp.longTotal} طویل (${bp.longCap})`
          : `Exact ${marks}-Mark Pattern (3h 15m): ${bp.mcqTotal} MCQs (Attempt ${bp.mcqCap}) · ${bp.shortTotal} Short (${bp.shortCap}) · ${bp.longTotal} Long (${bp.longCap})`,
        totalMarks: marks,
        durationMinutes: 195,
        predictedTopics: (sub.chapterSummaries || []).slice(0, 4).map(c => c.titleHindi),
        mcqCount: bp.mcqTotal,
        shortCount: bp.shortTotal,
        longCount: bp.longTotal,
        sourceType: 'generated',
        difficulty: 'vvi',
        officialPattern: true,
        seed: hashStr(`expected-2027-${sub.id}`)
      });

      // 2. BSEB Sent-Up Exam & Compartment Papers (2018-2026) — Exact Board Blueprint
      sentupYears.forEach((yr, idx) => {
        const isComp = idx % 2 === 1;
        const kindLabel = isComp ? 'Compartment Paper' : 'Sent-Up Exam Paper';
        const title = isUr
          ? `بہار بورڈ ${isComp ? 'کمپارٹمنٹل' : 'سینٹ اپ'} امتحان ${yr} — ${sub.nameHindi}`
          : `BSEB ${kindLabel} ${yr} — ${sub.nameHindi}`;
        catalog.push({
          id: `sentup-${sub.id}-${yr}`,
          category: 'sentup',
          categoryLabel: `BSEB ${kindLabel}`,
          subjectId: sub.id,
          subjectHindi: sub.nameHindi,
          year: yr,
          title: title,
          patternLabel: isUr
            ? `پری بورڈ پیٹرن (${marks} نمبر · ۳ گھنٹے ۱۵ منٹ): ${bp.mcqTotal} معروضی (${bp.mcqCap}) · ${bp.shortTotal} مختصر (${bp.shortCap}) · ${bp.longTotal} طویل (${bp.longCap})`
            : `Exact ${marks}-Mark ${kindLabel} · ${bp.mcqTotal}→${bp.mcqCap} MCQs · ${bp.shortTotal}→${bp.shortCap} (2M) · ${bp.longTotal}→${bp.longCap} (5M) · 195 Min`,
          totalMarks: marks,
          durationMinutes: 195,
          predictedTopics: (sub.chapterSummaries || []).slice(idx % Math.max(1, chCount - 2), (idx % Math.max(1, chCount - 2)) + 3).map(c => c.titleHindi),
          mcqCount: bp.mcqTotal,
          shortCount: bp.shortTotal,
          longCount: bp.longTotal,
          sourceType: 'generated',
          difficulty: 'board',
          officialPattern: true,
          seed: hashStr(`sentup-${sub.id}-${yr}`)
        });
      });

      // 3. NCERT Exemplar & Line-by-Line Master Sets (5 per subject)
      ncertThemes.forEach((th, idx) => {
        const half = Math.max(1, Math.ceil(chCount / 2));
        let chSlice = [];
        if (idx === 0) chSlice = (sub.chapterSummaries || []).slice(0, half).map(c => c.id);
        else if (idx === 1) chSlice = (sub.chapterSummaries || []).slice(half).map(c => c.id);
        catalog.push({
          id: `ncert-${sub.id}-${th.key}`,
          category: 'ncert',
          categoryLabel: 'NCERT Exemplar & Master',
          subjectId: sub.id,
          subjectHindi: sub.nameHindi,
          year: 2026,
          title: isUr ? `${th.ur} — ${sub.nameHindi}` : `${th.hi} — ${sub.nameHindi}`,
          patternLabel: isUr
            ? 'تصوراتی اور نصابی معروضی + مختصر سوالات · ۴۵ منٹ'
            : 'Conceptual, Diagram & Assertion-Reason Practice · 45 Min',
          totalMarks: 40,
          durationMinutes: 45,
          predictedTopics: (sub.chapterSummaries || []).slice(0, 3).map(c => c.titleHindi),
          mcqCount: 25,
          shortCount: 5,
          longCount: 1,
          sourceType: 'generated',
          difficulty: 'ncert',
          chapterIds: chSlice,
          officialPattern: false,
          seed: hashStr(`ncert-${sub.id}-${th.key}`)
        });
      });

      // 4. Board VVI Guess & 15-Minute Rapid Drill Sets (Set 1 to Set 10 per subject)
      for (let n = 1; n <= 10; n++) {
        const isRapid = n >= 6;
        const title = isRapid
          ? (isUr ? `۱۵ منٹ تیز رفتار مشق (Rapid Drill) — سیٹ ${n} · ${sub.nameHindi}` : `15-Minute Rapid Drill — Set ${n} (${sub.nameHindi})`)
          : (isUr ? `بورڈ VVI گیس پیپر — سیٹ ${n} · ${sub.nameHindi}` : `Board VVI Guess Paper — Set ${n} (${sub.nameHindi})`);
        catalog.push({
          id: `vvi-${sub.id}-set${n}`,
          category: 'vvi',
          categoryLabel: isRapid ? '15-Min Rapid Drill' : 'Board VVI Guess Set',
          subjectId: sub.id,
          subjectHindi: sub.nameHindi,
          year: 2026,
          title: title,
          patternLabel: isRapid
            ? (isUr ? '۲۰ اہم ترین معروضی سوالات · ۱۵ منٹ اسپیڈ ڈرل' : '20 High-Yield MCQs · 15-Min Speed Drill')
            : (isUr ? `اہم ترین بورڈ گیس پیپر: ۳۵ معروضی + ۸ مختصر + ۳ طویل` : `High-Probability Board Guess: 35 MCQs · 8 Short (2M) · 3 Long (5M)`),
          totalMarks: isRapid ? 20 : 66,
          durationMinutes: isRapid ? 15 : 90,
          predictedTopics: [],
          mcqCount: isRapid ? 20 : 35,
          shortCount: isRapid ? 0 : 8,
          longCount: isRapid ? 0 : 3,
          sourceType: 'generated',
          difficulty: 'vvi',
          officialPattern: false,
          seed: hashStr(`vvi-${sub.id}-set${n}`)
        });
      }
    });

    practiceSetsCatalogCache = catalog;
    return catalog;
  }

  function buildSessionFromCatalogItem(item, modeOverride) {
    if (!item || typeof item !== 'object') return null;
    const mode = modeOverride || launchPracticeMode || 'timed';
    if (item.sourceType === 'model' && item.paperRef) {
      const p = item.paperRef;
      const mcqs = Array.isArray(p.mcqs) ? p.mcqs.filter(question => question && typeof question === 'object').map(sanitizeMcq) : [];
      const shortQuestions = Array.isArray(p.shortQuestions) ? p.shortQuestions.filter(question => question && typeof question === 'object').map(sanitizeSubjective) : [];
      const longQuestions = Array.isArray(p.longQuestions) ? p.longQuestions.filter(question => question && typeof question === 'object').map(sanitizeSubjective) : [];
      return {
        id: p.id + '-' + Date.now(),
        subjectId: p.subjectId,
        subjectHindi: p.subjectHindi,
        title: p.title,
        patternLabel: p.patternLabel,
        durationMinutes: p.durationMinutes || 195,
        remainingSec: (p.durationMinutes || 195) * 60,
        practiceMode: mode,
        mcqChoiceCap: p.mcqChoiceCap || Math.max(1, Math.floor(mcqs.length / 2)),
        shortChoiceCap: p.shortChoiceCap || Math.max(1, Math.floor(shortQuestions.length / 2)),
        longChoiceCap: p.longChoiceCap || Math.max(1, Math.floor(longQuestions.length / 2)),
        mcqs: mcqs,
        shortQuestions: shortQuestions,
        longQuestions: longQuestions,
        mcqAnswers: {},
        shortDrafts: {},
        shortScores: {},
        shortRevealed: {},
        longDrafts: {},
        longScores: {},
        longRevealed: {},
        submitted: false,
        resultSummary: null
      };
    }
    return buildQuestionPool(
      item.subjectId,
      item.chapterIds || [],
      item.mcqCount,
      item.shortCount,
      item.longCount,
      item.title,
      item.durationMinutes,
      !!item.officialPattern,
      item.difficulty || 'board',
      mode,
      item.seed
    );
  }

  // ==================== DASHBOARD COMPUTATIONS & RENDERER ====================
  function computeOverallStats() {
    const hist = analytics.history || [];
    const totalTests = hist.length;
    let totalAccPct = 0;
    let totalScorePct = 0;
    let totalSolved = 0;
    hist.forEach(h => {
      const scorePct = Number(h.percentage || 0);
      const accPct = h.accuracyPct != null ? Number(h.accuracyPct) : scorePct;
      totalAccPct += accPct;
      totalScorePct += scorePct;
      totalSolved += (h.questionsAttempted || 0);
    });
    let mastered = 0;
    Object.values(analytics.chapterStats || {}).forEach(st => {
      mastered += (st.correct || 0);
    });
    const avgAccuracy = totalTests > 0 ? Math.round(totalAccPct / totalTests) : 0;
    const avgScorePct = totalTests > 0 ? Math.round(totalScorePct / totalTests) : 0;
    return {
      totalTests,
      avgAccuracy,
      avgScorePct,
      masteredQ: Math.max(mastered, totalSolved),
      streakDays: analytics.streakDays || 1
    };
  }

  function computeWeakChapters() {
    const subs = loadSubjectsIndex();
    const weak = [];
    const stats = analytics.chapterStats || {};
    const validSubjectIds = new Set(subs.map(subject => subject.id));
    Object.keys(stats).forEach(key => {
      const st = stats[key];
      if (!validSubjectIds.has(st.subjectId)) return;
      if (st.total > 0) {
        const acc = Math.round((st.correct / st.total) * 100);
        if (acc < 75) {
          weak.push({
            subjectId: st.subjectId,
            subjectHindi: st.subjectHindi,
            chapterId: st.chapterId,
            chapterTitle: st.chapterTitle,
            accuracy: acc,
            practiced: st.total
          });
        }
      }
    });
    weak.sort((a, b) => a.accuracy - b.accuracy);
    if (weak.length > 0) return weak.slice(0, 6);

    const recommended = [];
    subs.slice(0, 5).forEach(sub => {
      const ch = (sub.chapterSummaries || [])[0];
      if (ch) {
        recommended.push({
          subjectId: sub.id,
          subjectHindi: sub.nameHindi,
          chapterId: ch.id,
          chapterTitle: ch.titleHindi,
          accuracy: null,
          practiced: 0,
          marksRange: ch.bsebMarksRange || ''
        });
      }
    });
    return recommended;
  }

  function getSubjectMasteredChaptersCount(subjectId) {
    const stats = analytics.chapterStats || {};
    let count = 0;
    Object.values(stats).forEach(st => {
      if (st.subjectId === subjectId && st.total > 0) count++;
    });
    return count;
  }

  const COMPLETED_CHAPTERS_STORAGE_KEY = 'bseb_notes_studio_completed_chapters_v1';

  function loadCompletedChaptersMap() {
    const result = {};
    const absorb = (raw) => {
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          parsed.forEach(k => { if (typeof k === 'string' && k.includes(':')) result[k] = Date.now(); });
        } else if (parsed && typeof parsed === 'object') {
          Object.keys(parsed).forEach(k => {
            if (k.includes(':') && parsed[k]) result[k] = Number(parsed[k]) || Date.now();
          });
        }
      } catch (e) {}
    };
    if (window.AndroidBridge && window.AndroidBridge.getCompletedChaptersJson) {
      try {
        const nativeRaw = window.AndroidBridge.getCompletedChaptersJson() || '{}';
        absorb(nativeRaw);
        try { localStorage.setItem(COMPLETED_CHAPTERS_STORAGE_KEY, JSON.stringify(result)); } catch (e) {}
        return result;
      } catch (e) {}
    }
    try { absorb(localStorage.getItem(COMPLETED_CHAPTERS_STORAGE_KEY)); } catch (e) {}
    return result;
  }

  function getSubjectCompletedNotesCount(completedMap, subjectSummary) {
    if (!subjectSummary || !Array.isArray(subjectSummary.chapterSummaries)) return 0;
    let count = 0;
    subjectSummary.chapterSummaries.forEach(ch => {
      if (completedMap[subjectSummary.id + ':' + ch.id]) count++;
    });
    return count;
  }

  function getOverallCompletedChaptersProgress(completedMap, subs) {
    let total = 0;
    let completed = 0;
    (subs || []).forEach(s => {
      const chs = s.chapterSummaries || [];
      total += chs.length;
      chs.forEach(ch => {
        if (completedMap[s.id + ':' + ch.id]) completed++;
      });
    });
    return {
      completed,
      total,
      pct: total > 0 ? Math.round((completed / total) * 100) : 0
    };
  }

  function getSubjectCompletedChaptersCount(subjectId) {
    const subs = loadSubjectsIndex();
    const sub = subs.find(s => s.id === subjectId);
    if (!sub) return 0;
    return getSubjectCompletedNotesCount(loadCompletedChaptersMap(), sub);
  }

  function getOverallChapterCompletionProgress() {
    return getOverallCompletedChaptersProgress(loadCompletedChaptersMap(), loadSubjectsIndex());
  }

  function renderDashboard() {
    if (isPortalAuthGateRequired()) portalAuthModalOpen = true;
    const subs = loadSubjectsIndex();
    if ((!boardSubId || !isSubjectEnabled(boardSubId)) && subs[0]) {
      boardSubId = subs[0].id;
    }
    if ((!qrSubjectId || !isSubjectEnabled(qrSubjectId)) && subs[0]) {
      qrSubjectId = subs[0].id;
    }
    if (!BSEB_2027_TIMETABLE.some(x => x.subjectId === countdownSubjectId && isSubjectEnabled(x.subjectId))) {
      const firstCd = BSEB_2027_TIMETABLE.find(x => isSubjectEnabled(x.subjectId)) || BSEB_2027_TIMETABLE[0];
      countdownSubjectId = firstCd ? firstCd.subjectId : 'biology';
    }
    const activeCd = BSEB_2027_TIMETABLE.find(x => x.subjectId === countdownSubjectId) || BSEB_2027_TIMETABLE[0];
    const cdParts = computeCountdownPortal(activeCd.examIso);
    const cdPills = BSEB_2027_TIMETABLE.filter(x => isSubjectEnabled(x.subjectId));
    const streakDays7 = getSevenDayStreakPortal();

    const kpi = computeOverallStats();
    const resumable = analytics.resumableTest;
    const completedChaptersMap = loadCompletedChaptersMap();
    const chProg = getOverallCompletedChaptersProgress(completedChaptersMap, subs);
    const dpToday = getDailyProgressPortal();
    const step1Done = (dpToday.chaptersDone && dpToday.chaptersDone.length >= portalTargetPlan.chaptersGoal);
    const step2Done = (dpToday.cardsReviewed || 0) >= portalTargetPlan.cardsGoal;
    const step3Done = (dpToday.testsDone || 0) >= 1;
    const stepsDone = (step1Done ? 1 : 0) + (step2Done ? 1 : 0) + (step3Done ? 1 : 0);
    if (window.AndroidBridge && window.AndroidBridge.updateTopBarTargetBadge) {
      try { window.AndroidBridge.updateTopBarTargetBadge(stepsDone, 3); } catch (_e) {}
    }
    if (window.AndroidBridge && window.AndroidBridge.syncWidgetTargetProgress) {
      try { window.AndroidBridge.syncWidgetTargetProgress(stepsDone); } catch (_e) {}
    }
    const syllabusPct = chProg.total > 0 ? Math.round((chProg.completed / chProg.total) * 100) : 0;
    const ringR = 34;
    const ringCirc = 2 * Math.PI * ringR;
    const ringOffset = ringCirc * (1 - syllabusPct / 100);

    const studentDisplayName = (function () {
      try {
        if (window.AndroidBridge && window.AndroidBridge.getStudentName) {
          return (window.AndroidBridge.getStudentName() || '').trim() || 'Student';
        }
      } catch (_e) {}
      return (portalOnboardingDraft.studentName || 'Student').trim() || 'Student';
    })();
    const streakCount = Math.max(1, kpi.streakDays || 1);
    const portalXp = computePortalStudyXp();
    const bridgeRef = window.AndroidBridge || window.NativeBridge;
    if (bridgeRef && bridgeRef.updateTopBarStreakBadge) {
      try { bridgeRef.updateTopBarStreakBadge(streakCount); } catch (_e) {}
    }
    if (bridgeRef && bridgeRef.updateTopBarXpBadge) {
      try { bridgeRef.updateTopBarXpBadge(portalXp.totalXp); } catch (_e) {}
    }
    if (bridgeRef && bridgeRef.syncCountdownWidget) {
      try { bridgeRef.syncCountdownWidget(JSON.stringify({ stepsDone: stepsDone, studyMedium: studyMedium })); } catch (_e) {}
    }

    let html = '<div class="dash-ambient-canvas">';
    html += renderPortalRoleFrontPageHtml();
    html += renderPortalOemStoreBannerHtml();
    html += renderPortalCommunityBannersHtml();
    html += renderPortalPendingSetupCardHtml();

    // 1. Live Subject-Wise BSEB Class 12 Board Exam 2027 Countdown Card
    html += `
      <section class="countdown-card">
        <div class="countdown-head">
          <div style="min-width:0;">
            <div class="countdown-kicker">🎯 ${t('BSEB Class 12 Board Exam 2027', 'BSEB कक्षा 12 बोर्ड परीक्षा 2027')}</div>
            <div class="countdown-sub">${esc(studyMedium === 'en' ? activeCd.labelEn : activeCd.labelHi)} · ${esc(studyMedium === 'en' ? activeCd.dateEn : activeCd.dateHi)}</div>
          </div>
          <span style="font-size:10.5px;font-weight:800;padding:3px 7px;border-radius:6px;background:rgba(255,255,255,0.16);white-space:nowrap;">${t('Feb 2027', 'फ़रवरी 2027')}</span>
        </div>
        <div class="countdown-grid">
          <div class="countdown-box">
            <div class="countdown-val" id="pCdDays">${cdParts.days}</div>
            <div class="countdown-lbl">${t('DAYS', 'दिन')}</div>
          </div>
          <div class="countdown-box">
            <div class="countdown-val" id="pCdHours">${String(cdParts.hours).padStart(2, '0')}</div>
            <div class="countdown-lbl">${t('HOURS', 'घंटे')}</div>
          </div>
          <div class="countdown-box">
            <div class="countdown-val" id="pCdMins">${String(cdParts.mins).padStart(2, '0')}</div>
            <div class="countdown-lbl">${t('MINS', 'मिनट')}</div>
          </div>
        </div>
        <div class="countdown-pills">
          ${cdPills.map(item => `
            <button type="button" class="countdown-pill ${item.subjectId === countdownSubjectId ? 'active' : ''}" data-cd-sub="${esc(item.subjectId)}">${esc(studyMedium === 'en' ? item.labelEn : item.labelHi)}</button>
          `).join('')}
        </div>
      </section>
    `;

    // Native Android Focus Panel launch (Digital Wellbeing Focus Mode).
    // Custom Reels/Shorts accessibility blocker removed — blocking is
    // handled by Android's built-in Focus, opened via the native bridge.
    const focusStateNow = getPortalPhoneFocusState();
    const uninstallActiveNow = isPortalUninstallActive();
    const focusStatusPill = focusStateNow && focusStateNow.focusOff === false
      ? `<span style="font-size:10.5px;font-weight:800;color:var(--ok);">● ${t('Focus ON', 'Focus चालू')}</span>`
      : `<span style="font-size:10.5px;font-weight:800;color:var(--muted);">○ ${t('Focus OFF', 'Focus बंद')}</span>`;
    html += `
      <section class="countdown-card" style="margin-bottom:10px;">
        <div class="countdown-head">
          <div style="min-width:0;">
            <div class="countdown-kicker">📱 ${t('Phone Focus Mode Sync', 'फ़ोन फ़ोकस मोड सिंक')} · ${focusStatusPill}</div>
            <div class="countdown-sub">${t('Distracting apps block karne ke liye phone ke native Focus panel me Focus ON karo.', 'फ़ोन के नेटिव Focus पैनल में Focus ON करें।')}</div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary btn-sm" id="btnPortalOpenPhoneFocusPanel">⚙️ ${t('Focus Panel', 'Focus Panel')}</button>
            <button type="button" class="btn btn-sm" id="btnPortalOpenUninstallGuard">${uninstallActiveNow ? '🛡️ Guard ON' : '🔒 Guard'}</button>
          </div>
        </div>
      </section>
    `;

    // 3. Glassmorphic Board Readiness Ring + 4-Metric Overview
    html += `
      <div class="dash-hero-overview">
        <div class="dash-hero-grid-inner">
          <div class="dash-readiness-ring-box">
            <svg class="dash-ring-svg" viewBox="0 0 84 84">
              <circle cx="42" cy="42" r="${ringR}" fill="none" stroke="var(--border)" stroke-width="7"></circle>
              <circle cx="42" cy="42" r="${ringR}" fill="none" stroke="var(--brand)" stroke-width="7" stroke-linecap="round"
                stroke-dasharray="${ringCirc.toFixed(1)}" stroke-dashoffset="${ringOffset.toFixed(1)}"
                transform="rotate(-90 42 42)"></circle>
              <text x="42" y="40" text-anchor="middle" fill="var(--ink)" font-size="15" font-weight="900">${syllabusPct}%</text>
              <text x="42" y="53" text-anchor="middle" fill="var(--muted)" font-size="8" font-weight="700">${t('SYLLABUS', 'सिलेबस')}</text>
            </svg>
            <div>
              <div class="dash-ring-title">${t('Board Readiness', 'बोर्ड तैयारी')}</div>
              <div class="dash-ring-sub">${chProg.completed}/${chProg.total} ${t('chapters done', 'अध्याय पूर्ण')}</div>
            </div>
          </div>
          <div class="dash-kpi-grid-4">
            <div class="dash-kpi-cell">
              <div class="dash-kpi-val brand">${kpi.totalTests > 0 ? kpi.avgAccuracy + '%' : '0%'}</div>
              <div class="dash-kpi-lbl">${t('Avg Accuracy', 'औसत सटीकता')}</div>
            </div>
            <div class="dash-kpi-cell">
              <div class="dash-kpi-val">${kpi.totalTests}</div>
              <div class="dash-kpi-lbl">${t('Tests Taken', 'पूर्ण टेस्ट')}</div>
            </div>
            <div class="dash-kpi-cell">
              <div class="dash-kpi-val">${kpi.masteredQ}</div>
              <div class="dash-kpi-lbl">${t('Questions Solved', 'हल प्रश्न')}</div>
            </div>
            <button type="button" class="dash-kpi-cell interactive" id="btnPortalKpiTarget">
              <div class="dash-kpi-val ${stepsDone === 3 ? 'ok' : 'brand'}">${stepsDone}/3</div>
              <div class="dash-kpi-lbl">🎯 ${t("Today's Target", 'आज का लक्ष्य')}</div>
            </button>
          </div>
        </div>
      </div>
    `;

    // 3. Enhanced Visual 4-Method Interactive Dashboard Analytics Hub (Crisp Inline SVG Visuals)
    const topicRows = Object.values((quickRev && quickRev.topicStats) || {}).filter(x => x && isSubjectEnabled(x.subjectId) && x.total > 0);
    const scoredTopics = topicRows.map(x => Object.assign({}, x, { pct: Math.round((x.correct / Math.max(1, x.total)) * 100) }));
    const weakestTopics = scoredTopics.filter(x => x.pct < 75).sort((a, b) => a.pct - b.pct || b.total - a.total).slice(0, 6);
    const strongestTopics = scoredTopics.filter(x => x.pct >= 75).sort((a, b) => b.pct - a.pct || b.total - a.total).slice(0, 6);
    const focusHist = (portalFocusStore && Array.isArray(portalFocusStore.history)) ? portalFocusStore.history : [];
    const focusByDay = streakDays7.map(d => {
      const mins = focusHist
        .filter(e => e && e.endedAt && String(e.endedAt).slice(0, 10) === d.iso)
        .reduce((acc, e) => acc + Math.max(0, Number(e.minutes) || 0), 0);
      return { label: d.dayShort, mins, active: d.active, isToday: d.isToday };
    });
    const totalFocusMinsWeek = focusByDay.reduce((a, b) => a + b.mins, 0);
    const activeDaysWeek = focusByDay.filter(d => d.active || d.mins > 0).length;
    const maxFocusDay = Math.max(30, ...focusByDay.map(d => d.mins));

    let analyticsBody = '';
    if (dashAnalyticsTab === 'mastery') {
      analyticsBody = `
        <div class="dash-mastery-unified-card">
          <div class="dash-mastery-unified-head">
            <div>
              <span class="dash-svg-chart-title">📚 ${t('Subject Progress & Units', 'विषयवार अध्याय व इकाई प्रगति')}</span>
              <div class="dash-mastery-unified-hint">${t('Tap any subject to open unit progress, notes & unit quizzes', 'इकाई प्रगति, नोट्स और क्विज़ के लिए विषय पर टैप करें')}</div>
            </div>
            <span class="dash-mastery-overall-pill">${chProg.completed}/${chProg.total} ${t('Ch', 'अध्याय')} · ${syllabusPct}%</span>
          </div>
          <div class="mastery-subjects-stack">
            ${subs.map(s => {
              const done = getSubjectCompletedChaptersCount(s.id);
              const tot = (s.chapterSummaries || []).length;
              const pct = tot > 0 ? Math.round((done / tot) * 100) : 0;
              const subStat = (analytics && analytics.subjectStats && analytics.subjectStats[s.id]) || null;
              const isExp = dashExpandedMasterySub === s.id;
              const barCls = pct >= 75 ? 'high' : pct >= 40 ? 'mid' : 'low';
              const subCode = String(s.id || '').slice(0, 3).toUpperCase();
              return `
                <div class="mastery-subject-row ${isExp ? 'expanded' : ''}" data-toggle-mastery-sub="${esc(s.id)}" role="button" tabindex="0" aria-expanded="${isExp ? 'true' : 'false'}">
                  <div class="mastery-sub-top">
                    <div class="mastery-sub-left">
                      <span class="mastery-sub-code">${esc(subCode)}</span>
                      <div class="mastery-sub-titles">
                        <span class="mastery-sub-name">${esc(subjectShortLabel(s))}</span>
                        ${subStat ? `<span class="mastery-sub-avg">${t('Test Avg', 'औसत')}: ${subStat.avgPct}%</span>` : ''}
                      </div>
                    </div>
                    <div class="mastery-sub-right">
                      <span class="mastery-sub-chcount">${done}/${tot} ${t('Ch', 'अध्याय')}</span>
                      <span class="mastery-pct-pill ${barCls}">${pct}%</span>
                      <span class="mastery-chevron">${isExp ? '▴' : '▾'}</span>
                    </div>
                  </div>
                  <div class="mastery-bar-track"><div class="mastery-bar-fill ${barCls}" style="width:${pct}%;"></div></div>
                  ${isExp ? `<div class="mastery-unit-list">
                    ${(s.units || []).map(u => {
                      const chIds = u.chapterIds || [];
                      const uDone = chIds.filter(cid => completedChaptersMap[`${s.id}:${cid}`]).length;
                      const uTot = chIds.length;
                      const uPct = uTot > 0 ? Math.round((uDone / uTot) * 100) : 0;
                      const uCls = uPct >= 75 ? 'high' : uPct >= 40 ? 'mid' : 'low';
                      const firstCh = chIds[0] || 1;
                      const chCsv = chIds.join(',');
                      return `
                        <div class="mastery-unit-card ${uPct === 100 && uTot > 0 ? 'complete' : ''}">
                          <div class="mastery-unit-card-head">
                            <span class="mastery-unit-roman">${esc(u.roman)}</span>
                            <span class="mastery-unit-status ${uCls}">${uPct === 100 && uTot > 0 ? `✓ ${uDone}/${uTot}` : `${uDone}/${uTot} (${uPct}%)`}</span>
                          </div>
                          <div class="mastery-unit-title">${esc(useEnglishFor(s.id) && u.titleEnglish ? u.titleEnglish : u.titleHindi)}</div>
                          <div class="mastery-unit-bar-track"><div class="mastery-unit-bar-fill ${uCls}" style="width:${uPct}%;"></div></div>
                          <div class="mastery-unit-actions">
                            <button type="button" class="btn btn-sm mastery-unit-btn" data-portal-unit-study="${esc(s.id)}" data-portal-unit-ch="${firstCh}">📖 ${t('Study', 'पढ़ें')}</button>
                            <button type="button" class="btn btn-sm btn-primary mastery-unit-btn" data-portal-unit-quiz="${esc(s.id)}" data-portal-unit-chs="${esc(chCsv)}">⚡ ${t('Unit Quiz', 'इकाई क्विज़')}</button>
                          </div>
                        </div>
                      `;
                    }).join('')}
                  </div>` : ''}
                </div>`;
            }).join('')}
          </div>
        </div>
      `;
    } else if (dashAnalyticsTab === 'topics') {
      analyticsBody = `
        <div class="weak-strong-grid">
          <div class="topic-rank-col">
            <div class="topic-rank-head weak">⚠ ${t('Weakest NCERT Topics', 'कमजोर NCERT विषय')} (${weakestTopics.length})</div>
            ${weakestTopics.length === 0
              ? `<div style="font-size:11.5px;color:var(--muted);padding:8px 0;">${t('No weak topics yet. Attempt quizzes to detect gaps.', 'अभी कोई कमजोर विषय नहीं। क्विज़ अभ्यास से कमजोर विषय दिखेंगे।')}</div>`
              : weakestTopics.map(x => `
                <div class="topic-rank-item">
                  <div style="min-width:0;flex:1;">
                    <div style="font-weight:700;">${esc(x.topic)}</div>
                    <div style="font-size:10.4px;color:var(--muted);">${esc(x.subjectId.toUpperCase())} · Ch ${x.chapterId} · ${x.correct}/${x.total}</div>
                    <div class="topic-meter-track"><div class="topic-meter-fill ${x.pct < 50 ? 'weak' : 'mid'}" style="width:${Math.max(8, x.pct)}%;"></div></div>
                  </div>
                  <div style="display:flex;align-items:center;gap:5px;flex-shrink:0;">
                    <span style="font-weight:900;color:var(--danger);">${x.pct}%</span>
                    <button type="button" class="btn btn-sm" data-portal-weak-fix-sub="${esc(x.subjectId)}" data-portal-weak-fix-ch="${x.chapterId}" style="padding:3px 7px;font-size:10.4px;">${t('Fix', 'अभ्यास')}</button>
                  </div>
                </div>`).join('')}
          </div>
          <div class="topic-rank-col">
            <div class="topic-rank-head strong">🏆 ${t('Strongest NCERT Topics', 'सबसे मज़बूत NCERT विषय')} (${strongestTopics.length})</div>
            ${strongestTopics.length === 0
              ? `<div style="font-size:11.5px;color:var(--muted);padding:8px 0;">${t('Score 75%+ on topics to build your mastery list.', '75%+ स्कोर करते ही मज़बूत विषय यहाँ जुड़ेंगे।')}</div>`
              : strongestTopics.map(x => `
                <div class="topic-rank-item">
                  <div style="min-width:0;flex:1;">
                    <div style="font-weight:700;">${esc(x.topic)}</div>
                    <div style="font-size:10.4px;color:var(--muted);">${esc(x.subjectId.toUpperCase())} · Ch ${x.chapterId} · ${x.correct}/${x.total}</div>
                    <div class="topic-meter-track"><div class="topic-meter-fill strong" style="width:${x.pct}%;"></div></div>
                  </div>
                  <span style="font-weight:900;color:var(--ok);">${x.pct}%</span>
                </div>`).join('')}
          </div>
        </div>
      `;
    } else if (dashAnalyticsTab === 'trend') {
      const enabledHist = (analytics.history || []).filter(h => h && isSubjectEnabled(h.subjectId));
      const histSubs = [];
      enabledHist.forEach(h => { if (histSubs.indexOf(h.subjectId) === -1) histSubs.push(h.subjectId); });
      const fHist = (dashTrendSubject === 'all' ? enabledHist : enabledHist.filter(h => h.subjectId === dashTrendSubject)).slice(0, 10).reverse();
      let trendSvg = '';
      if (fHist.length === 0) {
        trendSvg = `
          <div class="dash-svg-chart-wrap" style="text-align:center;padding:18px 12px;">
            <div style="font-size:12.8px;font-weight:800;margin-bottom:4px;">${t('No test attempts recorded yet', 'अभी तक कोई टेस्ट दर्ज नहीं है')}</div>
            <div style="font-size:11.2px;color:var(--muted);margin-bottom:9px;">${t('Complete a practice set to chart your score against the 75% board distinction goal.', '75% लक्ष्य के विरुद्ध स्कोर ग्राफ़ देखने के लिए पहला प्रैक्टिस सेट पूरा करें।')}</div>
            <button type="button" class="btn btn-primary btn-sm" id="btnPortalTrendStart">🎯 ${t('Start Target Practice', 'टारगेट अभ्यास शुरू करें')}</button>
          </div>
        `;
      } else {
        const W = 500, H = 165, pL = 32, pR = 16, pT = 18, pB = 26, pW = W - pL - pR, pH = H - pT - pB;
        const pts = fHist.map((h, i) => ({
          x: fHist.length === 1 ? pL + pW / 2 : pL + (i / (fHist.length - 1)) * pW,
          y: pT + pH * (1 - Math.max(0, Math.min(100, Number(h.percentage) || 0)) / 100),
          pct: Math.max(0, Math.min(100, Number(h.percentage) || 0)),
          lbl: `#${i + 1}`
        }));
        const y75 = pT + pH * 0.25;
        const lp = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
        const ap = pts.length > 1 ? `${lp} L ${pts[pts.length - 1].x.toFixed(1)} ${(pT + pH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(pT + pH).toFixed(1)} Z` : '';
        trendSvg = `
          <div class="dash-svg-chart-wrap">
            <div class="dash-svg-chart-head">
              <span class="dash-svg-chart-title">${t('Score Trajectory', 'स्कोर प्रगति ग्राफ़')} (${fHist.length})</span>
              <span class="dash-svg-chart-meta">${t('Latest:', 'नवीनतम:')} <strong style="color:var(--brand);">${pts[pts.length - 1].pct}%</strong> · 75% ${t('Target', 'लक्ष्य')}</span>
            </div>
            <svg viewBox="0 0 ${W} ${H}">
              <defs><linearGradient id="pTrendGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--brand)" stop-opacity="0.28"></stop><stop offset="100%" stop-color="var(--brand)" stop-opacity="0.02"></stop></linearGradient></defs>
              <line x1="${pL}" y1="${y75.toFixed(1)}" x2="${W - pR}" y2="${y75.toFixed(1)}" stroke="var(--ok)" stroke-width="1.2" stroke-dasharray="4 4"></line>
              ${ap ? `<path d="${ap}" fill="url(#pTrendGrad)"></path>` : ''}
              ${pts.length > 1 ? `<path d="${lp}" fill="none" stroke="var(--brand)" stroke-width="2.5" stroke-linecap="round"></path>` : ''}
              ${pts.map(p => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.2" fill="var(--card)" stroke="var(--brand)" stroke-width="2.4"></circle><text x="${p.x.toFixed(1)}" y="${(p.y - 8).toFixed(1)}" text-anchor="middle" fill="var(--ink)" font-size="9.8" font-weight="800">${p.pct}%</text><text x="${p.x.toFixed(1)}" y="${H - 6}" text-anchor="middle" fill="var(--muted)" font-size="9.5" font-weight="700">${p.lbl}</text>`).join('')}
            </svg>
          </div>
        `;
      }
      analyticsBody = `
        ${histSubs.length > 1 ? `<div class="d3-trend-filters" style="margin-bottom:7px;"><button type="button" class="d3-filter-chip ${dashTrendSubject === 'all' ? 'active' : ''}" data-dash-trend-sub="all">${t('All', 'सभी')}</button>${histSubs.map(sid => {
          const sObj = subs.find(x => x.id === sid);
          return `<button type="button" class="d3-filter-chip ${dashTrendSubject === sid ? 'active' : ''}" data-dash-trend-sub="${esc(sid)}">${esc(sObj ? subjectShortLabel(sObj) : sid)}</button>`;
        }).join('')}</div>` : ''}
        ${trendSvg}
      `;
    } else {
      const W = 500, H = 152, pL = 22, pR = 14, pT = 22, pB = 24, pW = W - pL - pR, pH = H - pT - pB, cW = pW / 7;
      const goalY = pT + pH * (1 - Math.min(1, 30 / maxFocusDay));
      analyticsBody = `
        <div class="dash-svg-chart-wrap" style="margin-bottom:0;">
          <div class="dash-svg-chart-head">
            <span class="dash-svg-chart-title">⏱ ${t('7-Day Focus Minutes', '7-दिवसीय फ़ोकस समय')}</span>
            <span class="dash-svg-chart-meta">${totalFocusMinsWeek} ${t('min/wk', 'मिनट/सप्ताह')} · ${activeDaysWeek}/7 ${t('active', 'सक्रिय')}</span>
          </div>
          <svg viewBox="0 0 ${W} ${H}">
            <line x1="${pL}" y1="${goalY.toFixed(1)}" x2="${W - pR}" y2="${goalY.toFixed(1)}" stroke="var(--brand)" stroke-width="1" stroke-dasharray="4 4" opacity="0.55"></line>
            ${focusByDay.map((d, i) => {
              const cx = pL + i * cW + cW / 2;
              const bW = Math.min(32, cW * 0.52);
              const hPx = d.mins > 0 ? Math.max(12, Math.round((d.mins / maxFocusDay) * pH)) : (d.active ? 10 : 4);
              const y = pT + pH - hPx;
              const fill = d.isToday ? 'var(--brand)' : (d.mins > 0 ? 'var(--ok)' : 'var(--border)');
              return `<rect x="${(cx - bW / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${bW.toFixed(1)}" height="${hPx}" rx="5" fill="${fill}" opacity="${d.mins > 0 || d.active ? 1 : 0.45}"></rect><text x="${cx.toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle" fill="var(--ink)" font-size="9.6" font-weight="800">${d.mins > 0 ? `${d.mins}m` : (d.active ? '✓' : '0')}</text><text x="${cx.toFixed(1)}" y="${H - 6}" text-anchor="middle" fill="${d.isToday ? 'var(--brand)' : 'var(--muted)'}" font-size="10" font-weight="${d.isToday ? 900 : 700}">${esc(d.label)}</text>`;
            }).join('')}
          </svg>
        </div>
      `;
    }

    html += `
      <section class="dash-analytics-card">
        <div class="dash-analytics-tabs" role="tablist">
          <button type="button" class="dash-analytics-tab ${dashAnalyticsTab === 'mastery' ? 'active' : ''}" data-dash-analytics-tab="mastery">📊 ${t('Subject Mastery', 'विषय दक्षता')}</button>
          <button type="button" class="dash-analytics-tab ${dashAnalyticsTab === 'topics' ? 'active' : ''}" data-dash-analytics-tab="topics">🎯 ${t('Weak vs Strong', 'कमजोर / मज़बूत')}</button>
          <button type="button" class="dash-analytics-tab ${dashAnalyticsTab === 'trend' ? 'active' : ''}" data-dash-analytics-tab="trend">📈 ${t('Score Trend', 'स्कोर ट्रेंड')}</button>
          <button type="button" class="dash-analytics-tab ${dashAnalyticsTab === 'focus' ? 'active' : ''}" data-dash-analytics-tab="focus">⏱ ${t('Focus Time', 'फ़ोकस समय')}</button>
        </div>
        ${analyticsBody}
      </section>
    `;

    const chDoneToday = (dpToday.chaptersDone && dpToday.chaptersDone.length) || 0;
    const cardsDoneToday = dpToday.cardsReviewed || 0;

    // 4. Continue Where You Left Off — ONLY unfinished / midway reading, revision & practice items
    const midwayNotes = loadPortalInProgressNotes().filter(it => it && isSubjectEnabled(it.subjectId) && !completedChaptersMap[`${it.subjectId}:${it.chapterId}`]);
    const midwayRev = loadPortalInProgressRev();
    const validMidwayRev = (midwayRev && isSubjectEnabled(midwayRev.subjectId)) ? midwayRev : null;
    const continueItems = [];

    if (resumable && !resumable.submitted) {
      const ansCount = Object.keys(resumable.mcqAnswers || {}).length + Object.keys(resumable.shortScores || {}).length + Object.keys(resumable.longScores || {}).length;
      const minsLeft = Math.max(1, Math.ceil((resumable.remainingSec || 600) / 60));
      continueItems.push(`
        <div class="continue-study-item">
          <div style="min-width:0;flex:1;">
            <div class="continue-study-badge">🎯 ${t('Unfinished Practice Test', 'अधूरा प्रैक्टिस टेस्ट')}</div>
            <div style="font-weight:800;font-size:12.6px;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(resumable.title)}</div>
            <div style="font-size:10.8px;color:var(--muted);margin-top:2px;">${esc(resumable.subjectHindi)} · ${ansCount} ${t('answered', 'हल')} · ${minsLeft}m ${t('left', 'शेष')}</div>
          </div>
          <div style="display:flex;gap:6px;flex-shrink:0;">
            <button type="button" class="btn btn-primary btn-sm" data-action="resume-saved">▶ ${t('Resume', 'जारी रखें')}</button>
            <button type="button" class="btn btn-sm" data-action="discard-saved">✕</button>
          </div>
        </div>
      `);
    }

    midwayNotes.slice(0, 3).forEach(it => {
      const isUrN = it.subjectId === 'urdu';
      continueItems.push(`
        <div class="continue-study-item" data-sub-id="${esc(it.subjectId)}">
          <div ${isUrN ? 'class="rtl-urdu" dir="rtl" lang="ur" style="min-width:0;flex:1;"' : 'style="min-width:0;flex:1;"'}>
            <div class="continue-study-badge">${renderPortalSubjectBadge(it.subjectId, useEnglishFor(it.subjectId))} <span>${t('Reading in Progress', 'अधूरा अध्याय पठन')}</span></div>
            <div style="font-weight:800;font-size:12.4px;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${isUrN ? `${esc(it.subjectName || 'उर्दू')} · سبق ${it.chapterId}: ${esc(it.chapterTitle || '')}` : `${esc(it.subjectName || it.subjectId)} · Ch ${it.chapterId}: ${esc(it.chapterTitle || '')}`}</div>
          </div>
          <div style="display:flex;gap:6px;flex-shrink:0;">
            <button type="button" class="btn btn-primary btn-sm" data-action="open-notes" data-sub="${esc(it.subjectId)}" data-ch="${it.chapterId}">▶ ${t('Continue', 'जारी रखें')}</button>
            <button type="button" class="btn btn-sm" data-portal-dismiss-note-sub="${esc(it.subjectId)}" data-portal-dismiss-note-ch="${it.chapterId}">✕</button>
          </div>
        </div>
      `);
    });

    if (validMidwayRev) {
      const revSubObj = subjectSummaryById(validMidwayRev.subjectId);
      continueItems.push(`
        <div class="continue-study-item" data-sub-id="${esc(validMidwayRev.subjectId)}">
          <div style="min-width:0;flex:1;">
            <div class="continue-study-badge">${renderPortalSubjectBadge(validMidwayRev.subjectId, useEnglishFor(validMidwayRev.subjectId))} <span>${t('Unfinished Revision', 'अधूरा रिवीज़न')}</span></div>
            <div style="font-weight:800;font-size:12.4px;color:var(--ink);">${esc(revSubObj ? subjectShortLabel(revSubObj) : validMidwayRev.subjectId)} · Ch ${validMidwayRev.chapterId}</div>
            <div style="font-size:10.8px;color:var(--muted);margin-top:2px;">${t('Card', 'कार्ड')} ${(validMidwayRev.currentIdx || 0) + 1} / ${validMidwayRev.total}</div>
          </div>
          <div style="display:flex;gap:6px;flex-shrink:0;">
            <button type="button" class="btn btn-primary btn-sm" id="btnPortalResumeRev">▶ ${t('Resume', 'जारी रखें')}</button>
            <button type="button" class="btn btn-sm" id="btnPortalDismissRev">✕</button>
          </div>
        </div>
      `);
    }

    html += `
      <section class="continue-study-card">
        <div class="continue-study-head">
          <span class="continue-study-title">⏳ ${t('Continue Where You Left Off', 'अधूरी पढ़ाई व अभ्यास जारी रखें')}</span>
          ${continueItems.length > 0 ? `<span style="font-size:10.8px;font-weight:800;color:var(--brand);">${continueItems.length} ${t('pending', 'शेष')}</span>` : ''}
        </div>
        ${continueItems.length > 0
          ? `<div class="continue-study-list">${continueItems.join('')}</div>`
          : `<div class="continue-study-empty">✨ ${t('No paused reading or unfinished practice right now. Any chapter or test left midway will appear here automatically.', 'अभी कोई अधूरा अध्याय या अभ्यास नहीं है। जो भी पढ़ना या प्रैक्टिस बीच में छूटेगा, वह यहाँ दिखाई देगा।')}</div>`}
      </section>
    `;

    html += '</div>';
    html += renderBottomSheetHtml();
    html += renderPortalStreakModalHtml();
    html += renderPortalXpBreakdownModalHtml();
    html += renderPortalTargetModalHtml(subs, completedChaptersMap, stepsDone, chDoneToday, cardsDoneToday, step1Done, step2Done, step3Done);
    html += renderPortalLeaderboardModalHtml();
    html += renderPortalLiveTestPopupHtml();
    html += renderPortalLiveSyllabusModalHtml();
    html += renderPortalAuthModalHtml();
    html += renderPortalAdminModalHtml();
    html += renderPortalUninstallModalHtml();
    html += renderPortalOnboardingWizardHtml();
    document.getElementById('app').innerHTML = html;
    bindDashboardEvents();
    bindBottomSheetEvents();
  }

  function renderPortalStreakModalHtml() {
    if (!portalStreakModalOpen) return '';
    const kpi = computeOverallStats();
    const dp = getDailyProgressPortal();
    const streak7 = getSevenDayStreakPortal();
    const solvedToday = (dp.cardsReviewed || 0) + (dp.testsDone || 0) * 10;
    const pct = Math.min(100, Math.round((solvedToday / Math.max(1, targetDailyGoal)) * 100));
    return `
      <div class="onboarding-backdrop" id="portalStreakBackdrop">
        <div class="onboarding-modal">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
            <div style="font-size:15.5px;font-weight:900;">🔥 ${Math.max(1, kpi.streakDays)} ${t('Day Study Streak', 'दिन लगातार अध्ययन')}</div>
            <button type="button" class="btn btn-sm" id="btnClosePortalStreak">✕</button>
          </div>
          <div class="streak-days" style="margin-bottom:12px;">
            ${streak7.map(d => `<div class="streak-day ${d.active ? 'active' : ''} ${d.isToday ? 'today' : ''}"><span class="streak-day-lbl">${esc(d.dayShort)}</span><span class="streak-day-dot">${d.active ? '🔥' : d.dateNum}</span></div>`).join('')}
          </div>
          <div style="padding:10px;border-radius:10px;border:1px solid var(--border);background:var(--bg);margin-bottom:10px;">
            <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:800;margin-bottom:5px;">
              <span>🎯 ${t('Daily Goal Progress', 'दैनिक लक्ष्य प्रगति')}</span>
              <span style="color:var(--brand);">${solvedToday}/${targetDailyGoal} (${pct}%)</span>
            </div>
            <div class="bar-track" style="margin:0;"><div class="bar-fill ${pct >= 100 ? 'high' : 'mid'}" style="width:${pct}%;"></div></div>
          </div>
          <div style="display:flex;justify-content:flex-end;">
            <button type="button" class="btn btn-primary btn-sm" id="btnStreakPracticeNow">🚀 ${t('Practice Daily Target', 'दैनिक लक्ष्य अभ्यास')}</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderPortalOnboardingWizardHtml() {
    if (!portalOnboardingOpen) return '';
    if (isPortalAuthGateRequired()) return '';
    const step = portalOnboardingStep;
    const d = portalOnboardingDraft;
    const obT = (en, hi) => (d.studyMedium === 'en' ? en : hi);
    const totalSteps = 3;
    const progressPct = Math.round((step / totalSteps) * 100);
    const subOpts = [
      { id: 'biology', lbl: obT('🧬 Biology', '🧬 जीव विज्ञान') },
      { id: 'mathematics', lbl: obT('📐 Mathematics', '📐 गणित') },
      { id: 'physics', lbl: obT('⚡ Physics', '⚡ भौतिकी') },
      { id: 'chemistry', lbl: obT('🧪 Chemistry', '🧪 रसायन विज्ञान') },
      { id: 'english', lbl: obT('📘 English', '📘 अंग्रेज़ी') },
      { id: 'hindi', lbl: obT('📙 Hindi', '📙 हिंदी') },
      { id: 'urdu', lbl: obT('📗 Urdu (اردو)', '📗 उर्दू (اردو)') }
    ];
    const qGoal = Math.max(10, Math.min(60, Number(d.dailyTargetGoal) || 25));
    const cGoal = Math.max(10, Math.min(40, Number(d.cardsGoal) || 20));
    const chGoal = Math.max(1, Math.min(3, Number(d.chaptersGoal) || 1));
    const estMins = Math.round(qGoal * 1.1 + cGoal * 0.5 + chGoal * 20);
    const tierLbl = qGoal >= 45 ? obT('🏆 Rank-1 Sprint', '🏆 रैंक-1 स्प्रिंट')
      : qGoal >= 30 ? obT('🔥 Topper 90%+', '🔥 टॉपर 90%+')
      : qGoal >= 20 ? obT('🎯 Board 85%+', '🎯 बोर्ड 85%+')
      : obT('🌱 Steady Starter', '🌱 नियमित शुरुआत');

    let body = '';
    if (step === 1) {
      body = `
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:10px;">
          ${renderPortalAvatarSvg(d.studentAvatar || 'scholar')}
          <div style="min-width:0;">
            <div class="onboarding-title" style="margin-bottom:2px;">${obT('Welcome to AbhyasOS! Set up your profile', 'AbhyasOS में स्वागत है! प्रोफ़ाइल बनाएँ')}</div>
            <div class="onboarding-sub" style="margin-bottom:0;">${obT('Enter your name and choose your study medium.', 'अपना नाम लिखें और अध्ययन माध्यम चुनें।')}</div>
          </div>
        </div>
        <label style="display:block;font-size:11px;font-weight:800;color:var(--muted);margin-bottom:5px;">${obT('Full Name', 'पूरा नाम')}</label>
        <input type="text" id="inputPortalObName" maxlength="36" value="${esc(d.studentName)}" placeholder="Your name" style="width:100%;min-height:42px;padding:9px 11px;border-radius:11px;border:1.5px solid var(--brand);background:var(--bg);color:var(--ink);font:inherit;font-size:15px;font-weight:700;" />
        <div style="font-size:11px;font-weight:800;color:var(--muted);margin-top:8px;">${obT('Bihar District (Optional · For Rank List)', 'बिहार जिला (वैकल्पिक · रैंक सूची के लिए)')}</div>
        <select id="selectPortalObDistrict" style="width:100%;min-height:40px;padding:7px 10px;border-radius:10px;border:1px solid var(--border);background:var(--bg);color:var(--ink);font:inherit;font-size:13.5px;font-weight:700;margin-top:4px;">
          ${BIHAR_DISTRICTS_PORTAL.map(dist => `<option value="${esc(dist)}" ${d.studentDistrict === dist ? 'selected' : ''}>${esc(dist)}</option>`).join('')}
        </select>
        <div style="font-size:11px;font-weight:800;color:var(--muted);margin-top:10px;">${obT('Study Medium', 'अध्ययन माध्यम')}</div>
        <div class="onboarding-choice-grid">
          <button type="button" class="onboarding-choice-btn ${d.studyMedium === 'en' ? 'active' : ''}" data-p-ob-med="en"><strong>English Medium</strong><span style="display:block;font-size:10.8px;color:var(--muted);margin-top:2px;">NCERT Science, PYQs & Entrance Notes</span></button>
          <button type="button" class="onboarding-choice-btn ${d.studyMedium === 'hi' ? 'active' : ''}" data-p-ob-med="hi"><strong>हिंदी माध्यम</strong><span style="display:block;font-size:10.8px;color:var(--muted);margin-top:2px;">हिंदी साइंस नोट्स, PYQ व व्याख्या</span></button>
        </div>
      `;
    } else if (step === 2) {
      body = `
        <div class="onboarding-title">📚 ${obT('Goal, Board & Active Subjects', 'लक्ष्य और सक्रिय विषय चुनें')}</div>
        <div class="onboarding-sub">${obT('Choose your Class 12 combination.', 'अपने कक्षा 12 के विषय चुनें।')}</div>
        <div class="onboarding-choice-grid">
          ${subOpts.map(s => `<button type="button" class="onboarding-choice-btn ${d.enabledSubjects.includes(s.id) ? 'active' : ''}" data-p-ob-sub="${s.id}"><strong>${d.enabledSubjects.includes(s.id) ? '✓ ' : ''}${esc(s.lbl)}</strong></button>`).join('')}
        </div>
      `;
    } else {
      body = `
        <div class="onboarding-title">🌱 ${obT('Your Lightweight Starter Goal', 'आपका हल्का स्टार्टर लक्ष्य')}</div>
        <div class="onboarding-sub">${obT('Chhoti shuruaat, roz consistency. Theme abhi System Auto rahega (device dark/light ke hisaab se) — baad me Settings se badal sakte ho.', 'छोटी शुरुआत, रोज़ consistency। Theme अभी System Auto रहेगा — बाद में Settings से बदलें।')}</div>
        <div class="ob-slider-card">
          <div class="ob-slider-header">
            <span class="ob-slider-title">🎯 ${obT('Daily Practice Questions', 'दैनिक अभ्यास प्रश्न')}</span>
            <span class="ob-slider-val" id="pObValQuestions">${qGoal} ${obT('Qs/day', 'प्रश्न/दिन')}</span>
          </div>
          <input type="range" class="ob-range-input" id="sliderPortalObQuestions" min="10" max="60" step="5" value="${qGoal}" />
        </div>
        <div class="ob-slider-card">
          <div class="ob-slider-header">
            <span class="ob-slider-title">⚡ ${obT('Revision Flashcards', 'रिवीजन फ्लैशकार्ड')}</span>
            <span class="ob-slider-val" id="pObValCards">${cGoal} ${obT('cards/day', 'कार्ड/दिन')}</span>
          </div>
          <input type="range" class="ob-range-input" id="sliderPortalObCards" min="10" max="40" step="5" value="${cGoal}" />
        </div>
        <div class="ob-slider-card">
          <div class="ob-slider-header">
            <span class="ob-slider-title">📖 ${obT('Unread Chapters Goal', 'अपठित अध्याय लक्ष्य')}</span>
            <span class="ob-slider-val" id="pObValChapters">${chGoal} ${obT('ch/day', 'अध्याय/दिन')}</span>
          </div>
          <input type="range" class="ob-range-input" id="sliderPortalObChapters" min="1" max="3" step="1" value="${chGoal}" />
        </div>
        <div class="ob-tier-banner">
          <span id="pObTierLabel">${tierLbl}</span>
          <span id="pObEstTime">⏱ ~${estMins} ${obT('min / day', 'मिनट / दिन')}</span>
        </div>
      `;
    }
    return `
      <div class="onboarding-backdrop" id="portalOnboardingBackdrop">
        <div class="onboarding-modal">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <span style="font-size:11px;font-weight:900;color:var(--brand);">${obT(`STEP ${step} OF ${totalSteps}`, `चरण ${step} / ${totalSteps}`)} · ${progressPct}%</span>
            <button type="button" class="btn btn-sm" id="btnPortalObSkip">${obT('Skip', 'छोड़ें')}</button>
          </div>
          <div class="onboarding-progress-track"><div class="onboarding-progress-fill" style="width:${progressPct}%;"></div></div>
          ${step === 1 ? `
            <div style="margin:10px 0 12px;padding:12px;border-radius:12px;border:1.5px solid rgba(37,99,235,0.28);background:rgba(37,99,235,0.06);">
              ${portalGoogleAuth && portalGoogleAuth.signedIn ? `
                <div style="font-size:12.5px;font-weight:800;color:#16a34a;">✓ ${obT('Signed in as', 'लॉगिन है:')} ${esc(portalGoogleAuth.email || portalGoogleAuth.displayName || 'Student')}</div>
              ` : `
                <div style="font-size:12.5px;font-weight:900;color:var(--ink);margin-bottom:4px;">☁️ ${obT('Save your study progress in Cloud', 'अपनी पढ़ाई का प्रोग्रेस क्लाउड में सेव करें')}</div>
                <div style="font-size:11.5px;color:var(--muted);margin-bottom:10px;">${obT('Sign in with Google so your chapters, XP, and tests stay safe across devices.', 'Google से लॉगिन करें ताकि आपके अध्याय, XP और टेस्ट सुरक्षित रहें।')}</div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-primary btn-sm" id="btnPortalObGoogleSignIn" style="flex:1;">🔐 ${obT('Continue with Google', 'Google से लॉगिन करें')}</button>
                  <button type="button" class="btn btn-sm" id="btnPortalObOtherAuth">${obT('Other options', 'अन्य विकल्प')}</button>
                </div>
              `}
            </div>
          ` : ''}
          <div class="onboarding-step-stage dir-${portalOnboardingStepDir}">${body}</div>
          <div class="onboarding-footer">
            ${step > 1 ? `<button type="button" class="btn btn-sm" id="btnPortalObPrev">← ${obT('Back', 'पीछे')}</button>` : '<span></span>'}
            <div style="display:flex;gap:8px;align-items:center;">
              ${step < totalSteps ? `<button type="button" class="btn btn-primary btn-sm" id="btnPortalObNext">${obT('Continue →', 'आगे बढ़ें →')}</button>` : `<button type="button" class="btn btn-primary btn-sm" id="btnPortalObFinish">✓ ${obT('Start Studying', 'शुरू करें')}</button>`}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderPortalTargetWizardControlsHtml(subs, isModal) {
    const p = portalTargetPlan;
    return `
      <div class="target-wizard-panel">
        <div class="target-wizard-step-label">1. ${t('Quick Pace Preset', 'त्वरित अभ्यास गति')}</div>
        <div class="target-wizard-chips">
          <button type="button" class="target-wizard-chip ${p.pacePreset === 'sprint' ? 'active' : ''}" data-ptw-preset="sprint">⚡ ${t('30m Sprint (15Q)', '30m स्प्रिंट (15Q)')}</button>
          <button type="button" class="target-wizard-chip ${p.pacePreset === 'standard' ? 'active' : ''}" data-ptw-preset="standard">🎯 ${t('60m Standard (25Q)', '60m मानक (25Q)')}</button>
          <button type="button" class="target-wizard-chip ${p.pacePreset === 'topper' ? 'active' : ''}" data-ptw-preset="topper">🏆 ${t('90m Topper (40Q)', '90m टॉपर (40Q)')}</button>
        </div>
        <div class="target-wizard-step-label">2. ${t('Focus Subject', 'आज का मुख्य विषय')}</div>
        <div class="target-wizard-chips">
          <button type="button" class="target-wizard-chip ${p.focusSubjectId === 'auto' ? 'active' : ''}" data-ptw-sub="auto">✨ ${t('Auto', 'ऑटो')}</button>
          ${subs.map(s => `<button type="button" class="target-wizard-chip ${p.focusSubjectId === s.id ? 'active' : ''}" data-ptw-sub="${esc(s.id)}">${esc(subjectShortLabel(s))}</button>`).join('')}
        </div>
        <div class="target-wizard-step-label">3. ${t('Daily Volume & Layer', 'दैनिक लक्ष्य व स्तर')}</div>
        <div class="target-wizard-chips">
          ${[1, 2, 3].map(n => `<button type="button" class="target-wizard-chip ${p.chaptersGoal === n ? 'active' : ''}" data-ptw-ch="${n}">${n} Ch</button>`).join('')}
          ${[10, 20, 30].map(n => `<button type="button" class="target-wizard-chip ${p.cardsGoal === n ? 'active' : ''}" data-ptw-cards="${n}">${n} ${t('Cards', 'कार्ड')}</button>`).join('')}
          ${[15, 25, 40, 60].map(n => `<button type="button" class="target-wizard-chip ${p.questionsGoal === n ? 'active' : ''}" data-ptw-qs="${n}">${n} Q</button>`).join('')}
        </div>
        <div class="target-wizard-chips">
          ${[0, 1, 2, 3, 4].map(l => `<button type="button" class="target-wizard-chip ${p.practiceLayer === l ? 'active' : ''}" data-ptw-layer="${l}">${esc(getPortalTargetLayerLabel(l))}</button>`).join('')}
        </div>
        <div style="display:flex;justify-content:flex-end;">
          <button type="button" class="btn btn-primary btn-sm" id="${isModal ? 'btnPortalApplyTargetModal' : 'btnPortalSaveTargetWizard'}">✓ ${t('Apply Target Plan', 'लक्ष्य योजना लागू करें')}</button>
        </div>
      </div>
    `;
  }

  function renderPortalTargetModalHtml(subs, completedMap, stepsDone, chDone, cardsDone, step1Done, step2Done, step3Done) {
    if (!portalTargetModalOpen) return '';
    const p = portalTargetPlan;
    const targetSubObj = getPortalAutoShuffledSubject(subs, completedMap) || subs[0];
    const cdChs = (targetSubObj && targetSubObj.chapterSummaries) ? targetSubObj.chapterSummaries : [];
    const nextUnreadCh = cdChs.find(c => !completedMap[`${targetSubObj.id}_${c.id}`]) || cdChs[0];
    const dueTodayCnt = buildDueQueuePortal().length;
    const step1Pct = Math.min(100, Math.round((chDone / p.chaptersGoal) * 100));
    const step2Pct = Math.min(100, Math.round((cardsDone / p.cardsGoal) * 100));
    return `
      <div class="onboarding-backdrop" id="portalTargetBackdrop">
        <div class="onboarding-modal">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
            <div style="font-size:15px;font-weight:900;">🎯 ${t("Today's 3-Step Target", 'आज का 3-चरणीय लक्ष्य')} (${stepsDone}/3)</div>
            <button type="button" class="btn btn-sm" id="btnClosePortalTarget">✕</button>
          </div>
          <div style="font-size:11.2px;color:var(--muted);margin-bottom:10px;">
            🔀 ${t('Auto-Shuffle Focus:', 'ऑटो-शफ़ल विषय:')} <strong style="color:var(--brand);">${esc(targetSubObj ? subjectShortLabel(targetSubObj) : 'Biology')}</strong>
          </div>
          <div class="target-steps-timeline">
            <div class="target-step-card ${step1Done ? 'done' : ''}">
              <span class="target-step-badge">${step1Done ? '✓' : '1'}</span>
              <div class="target-step-body">
                <div class="target-step-title"><span>${t(`Read ${p.chaptersGoal} Unread Chapter`, `${p.chaptersGoal} अपठित अध्याय पढ़ें`)}</span><span style="font-size:10.8px;color:var(--brand);">${chDone}/${p.chaptersGoal}</span></div>
                <div class="target-step-sub">${esc(nextUnreadCh ? `${targetSubObj ? formatSubjectName(targetSubObj) : ''} · Ch ${nextUnreadCh.id}: ${chapterDisplayTitle(nextUnreadCh, useEnglishFor(targetSubObj ? targetSubObj.id : 'biology'))}` : t('All chapters read!', 'सभी अध्याय पूर्ण!'))}</div>
                <div class="target-step-mini-bar"><div class="target-step-mini-fill" style="width:${step1Pct}%;"></div></div>
              </div>
              <button type="button" class="btn btn-sm" id="btnPortalDaily1" data-dt-sub="${esc(targetSubObj ? targetSubObj.id : 'biology')}" data-dt-ch="${nextUnreadCh ? nextUnreadCh.id : 1}">📖 ${t('Open', 'खोलें')}</button>
            </div>

            <div class="target-step-card ${step2Done ? 'done' : ''}">
              <span class="target-step-badge">${step2Done ? '✓' : '2'}</span>
              <div class="target-step-body">
                <div class="target-step-title"><span>${t(`Revise ${p.cardsGoal} Weak / Due Cards`, `${p.cardsGoal} कमजोर / देय कार्ड`)}</span><span style="font-size:10.8px;color:var(--brand);">${cardsDone}/${p.cardsGoal}</span></div>
                <div class="target-step-sub">${dueTodayCnt > 0 ? `⏰ ${dueTodayCnt} ${t('Due Today', 'आज देय')}` : t('Active recall flashcards & NCERT definitions', 'फ्लैशकार्ड व NCERT परिभाषाएँ')}</div>
                <div class="target-step-mini-bar"><div class="target-step-mini-fill" style="width:${step2Pct}%;"></div></div>
              </div>
              <button type="button" class="btn btn-sm ${dueTodayCnt > 0 && !step2Done ? 'btn-primary' : ''}" id="btnPortalDaily2" data-dt-sub="${esc(targetSubObj ? targetSubObj.id : 'biology')}">⚡ ${dueTodayCnt > 0 ? t('Due', 'देय') : t('Start', 'शुरू')}</button>
            </div>

            <div class="target-step-card ${step3Done ? 'done' : ''}">
              <span class="target-step-badge">${step3Done ? '✓' : '3'}</span>
              <div class="target-step-body">
                <div class="target-step-title"><span>${t(`${p.questionsGoal}-Q Target Practice`, `${p.questionsGoal}-प्रश्न टारगेट अभ्यास`)}</span><span style="font-size:10.8px;color:var(--brand);">${step3Done ? t('Done', 'पूर्ण') : esc(getPortalTargetLayerLabel(p.practiceLayer))}</span></div>
                <div class="target-step-sub">${step3Done ? t('Completed today · launch more anytime', 'आज पूर्ण · और अभ्यास शुरू करें') : t('Anti-repetition NCERT & PYQ drill', 'बिना दोहराव NCERT व PYQ अभ्यास')}</div>
                <div class="target-step-mini-bar"><div class="target-step-mini-fill" style="width:${step3Done ? 100 : 0}%;"></div></div>
              </div>
              <button type="button" class="btn btn-sm btn-primary" id="btnPortalDaily3" data-dt-sub="${esc(targetSubObj ? targetSubObj.id : 'biology')}">🎯 ${t('Launch', 'शुरू')}</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  window.openStreakBreakdownModal = function () {
    portalStreakModalOpen = true;
    if (MODE === 'dashboard') renderDashboard();
  };

  window.openTargetSetupModal = function () {
    portalTargetModalOpen = true;
    if (MODE === 'dashboard') renderDashboard();
  };

  function mountOfflineDashboardCharts() {
    const chHost = document.getElementById('d3ChapterChartHost');
    const trendHost = document.getElementById('d3TrendChartHost');
    if (!chHost && !trendHost) return;
    const activeThemeAttr = normalizePortalThemeId(document.documentElement.getAttribute('data-theme') || 'light');
    const isCyber = activeThemeAttr === 'cyber';
    const isEyeShield = activeThemeAttr === 'eye-shield';
    const isAmoled = activeThemeAttr === 'amoled';
    const isMidnight = activeThemeAttr === 'midnight';
    const pal = isCyber
      ? { ink: '#FFFFFF', muted: '#D4D4D8', grid: '#27272A', track: '#141419', trackStroke: '#FACC15', brand: '#FACC15', ok: '#22D3EE', warn: '#FACC15', danger: '#F43F5E', dotStroke: '#050505' }
      : isEyeShield
        ? { ink: '#F5EFE6', muted: '#C9BDA6', grid: '#262118', track: '#1A1712', trackStroke: '#262118', brand: '#D97706', ok: '#F59E0B', warn: '#F59E0B', danger: '#B91C1C', dotStroke: '#080705' }
        : isAmoled
        ? { ink: '#FFFFFF', muted: '#A1A1AA', grid: '#1F1F23', track: '#14161A', trackStroke: '#1F1F23', brand: '#10B981', ok: '#10B981', warn: '#F59E0B', danger: '#EF4444', dotStroke: '#000000' }
        : isMidnight
          ? { ink: '#F8FAFC', muted: '#94A3B8', grid: '#1E293B', track: '#1B2742', trackStroke: '#1E293B', brand: '#38BDF8', ok: '#34D399', warn: '#FBBF24', danger: '#F87171', dotStroke: '#0B1120' }
          : activeThemeAttr === 'sepia'
            ? { ink: '#3B2F2F', muted: '#6B5748', grid: '#DFD1B4', track: '#EBE0C7', trackStroke: '#DFD1B4', brand: '#B45309', ok: '#15803D', warn: '#D97706', danger: '#B91C1C', dotStroke: '#FBF6EA' }
            : activeThemeAttr === 'editorial'
              ? { ink: '#1C1917', muted: '#57534E', grid: '#E7E5E4', track: '#F3EFE8', trackStroke: '#E7E5E4', brand: '#0F4C5C', ok: '#0F766E', warn: '#B45309', danger: '#B91C1C', dotStroke: '#FFFFFF' }
              : { ink: '#0F172A', muted: '#475569', grid: '#E2E8F0', track: '#F1F5F9', trackStroke: '#E2E8F0', brand: '#2563EB', ok: '#059669', warn: '#D97706', danger: '#DC2626', dotStroke: '#FFFFFF' };
    const scoreCol = (pct) => pct >= 75 ? pal.ok : pct >= 45 ? pal.brand : pct > 0 ? pal.warn : pal.muted;
    const fmtDate = (raw) => {
      if (!raw) return '';
      const parts = String(raw).slice(0, 10).split('-');
      if (parts.length !== 3) return String(raw).slice(0, 10);
      const ms = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return (Number(parts[2]) || 1) + ' ' + ms[Math.max(0, Math.min(11, Number(parts[1]) - 1))];
    };

    const subs = loadSubjectsIndex();
    const chProg = getOverallChapterCompletionProgress();

    if (chHost) {
      const ringSize = 118;
      const r = 48;
      const circ = 2 * Math.PI * r;
      const dashOff = circ * (1 - Math.max(0, Math.min(100, chProg.pct)) / 100);
      const rowH = 29;
      const barW = 280;
      const mLeft = 84;
      const mRight = 48;
      const innerW = barW - mLeft - mRight;
      const svgH = Math.max(118, subs.length * rowH + 8);
      const barsSvg = subs.map((s, idx) => {
        const done = getSubjectCompletedChaptersCount(s.id);
        const tot = (s.chapterSummaries || []).length;
        const pct = tot > 0 ? Math.round((done / tot) * 100) : 0;
        const y = 4 + idx * rowH;
        const lbl = subjectShortLabel(s);
        const shortLbl = lbl.length > 13 ? lbl.slice(0, 12) + '…' : lbl;
        const fillW = pct > 0 ? Math.max(6, (Math.min(100, pct) / 100) * innerW) : 0;
        return `<g class="d3-sub-row" data-chart-open-sub="${esc(s.id)}" style="cursor:pointer;" transform="translate(${mLeft},${y})">` +
          `<text x="-8" y="14" text-anchor="end" fill="${pal.ink}" font-size="11.2" font-weight="700">${esc(shortLbl)}</text>` +
          `<rect x="0" y="5" width="${innerW}" height="12" rx="6" fill="${pal.track}" stroke="${pal.trackStroke}" stroke-width="0.8" />` +
          (fillW > 0 ? `<rect x="0" y="5" width="${fillW.toFixed(1)}" height="12" rx="6" fill="${scoreCol(pct)}" />` : '') +
          `<text x="${innerW + 7}" y="14" text-anchor="start" fill="${done > 0 ? pal.ink : pal.muted}" font-size="10.8" font-weight="800">${done}/${tot}</text>` +
          `</g>`;
      }).join('');

      chHost.innerHTML = `<div class="d3-ch-layout">` +
        `<div class="d3-ring-wrap"><svg viewBox="0 0 ${ringSize} ${ringSize}" width="${ringSize}" height="${ringSize}">` +
        `<circle cx="${ringSize / 2}" cy="${ringSize / 2}" r="${r}" fill="none" stroke="${pal.track}" stroke-width="11" />` +
        (chProg.pct > 0 ? `<circle cx="${ringSize / 2}" cy="${ringSize / 2}" r="${r}" fill="none" stroke="${chProg.pct >= 75 ? pal.ok : pal.brand}" stroke-width="11" stroke-linecap="round" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${dashOff.toFixed(1)}" transform="rotate(-90 ${ringSize / 2} ${ringSize / 2})" />` : '') +
        `<text x="${ringSize / 2}" y="${ringSize / 2 - 2}" text-anchor="middle" fill="${pal.ink}" font-size="20" font-weight="800">${chProg.pct}%</text>` +
        `<text x="${ringSize / 2}" y="${ringSize / 2 + 15}" text-anchor="middle" fill="${pal.muted}" font-size="10.5" font-weight="700">${chProg.completed}/${chProg.total} ${t('Ch', 'अध्याय')}</text>` +
        `</svg></div>` +
        `<div class="d3-bars-wrap"><svg viewBox="0 0 ${barW} ${svgH}" width="100%" height="${svgH}">${barsSvg}</svg></div>` +
        `</div>`;

      chHost.querySelectorAll('[data-chart-open-sub]').forEach(el => {
        el.onclick = function () {
          const sid = this.getAttribute('data-chart-open-sub');
          if (sid && window.AndroidBridge && window.AndroidBridge.openChapterNotes) {
            window.AndroidBridge.openChapterNotes(sid, 1);
          }
        };
      });
    }

    if (trendHost) {
      const hist = (analytics.history || []).filter(h => h && isSubjectEnabled(h.subjectId) && (dashTrendSubject === 'all' || h.subjectId === dashTrendSubject)).slice(0, 18).reverse();
      const W = 340, H = 178, mL = 34, mR = 14, mT = 16, mB = 26;
      const iW = W - mL - mR, iH = H - mT - mB;
      if (!hist.length) {
        const gridLines = [0, 50, 75, 100].map(v => {
          const y = mT + iH * (1 - v / 100);
          return `<line x1="${mL}" x2="${W - mR}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${v === 75 ? pal.ok : pal.grid}" stroke-dasharray="${v === 75 ? '4 4' : '2 3'}" />` +
            `<text x="${mL - 6}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" fill="${pal.muted}" font-size="9.5" font-weight="700">${v}%</text>`;
        }).join('');
        trendHost.innerHTML = `<svg viewBox="0 0 ${W} 130" width="100%" height="130">${gridLines}` +
          `<text x="${mL + iW / 2}" y="68" text-anchor="middle" fill="${pal.muted}" font-size="11.5" font-weight="700">${t('Complete a test to plot your BSEB score trend', 'अपना स्कोर ट्रेंड देखने के लिए पहला टेस्ट दें')}</text></svg>`;
        return;
      }
      const avg = Math.round(hist.reduce((a, x) => a + (Number(x.percentage) || 0), 0) / hist.length);
      const best = Math.max.apply(null, hist.map(x => Number(x.percentage) || 0));
      const last = hist[hist.length - 1];
      const prev = hist.length >= 2 ? hist[hist.length - 2] : null;
      const delta = prev ? (Number(last.percentage) || 0) - (Number(prev.percentage) || 0) : null;
      const xAt = (i) => hist.length === 1 ? mL + iW / 2 : mL + (i / (hist.length - 1)) * iW;
      const yAt = (pct) => mT + iH * (1 - Math.max(0, Math.min(100, Number(pct) || 0)) / 100);

      const ptsCoords = hist.map((h, i) => ({ x: xAt(i), y: yAt(h.percentage), h, i }));
      let pathD = '';
      let areaD = '';
      if (ptsCoords.length >= 2) {
        pathD = 'M' + ptsCoords.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' L');
        areaD = `${pathD} L${ptsCoords[ptsCoords.length - 1].x.toFixed(1)},${(mT + iH).toFixed(1)} L${ptsCoords[0].x.toFixed(1)},${(mT + iH).toFixed(1)} Z`;
      }
      const gridSvg = [0, 25, 50, 75, 100].map(v => {
        const y = yAt(v);
        return `<line x1="${mL}" x2="${W - mR}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${v === 75 ? pal.ok : pal.grid}" stroke-dasharray="${v === 75 ? '4 4' : v === 0 ? '' : '2 3'}" />` +
          `<text x="${mL - 6}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" fill="${v === 75 ? pal.ok : pal.muted}" font-size="9.5" font-weight="${v === 75 ? '800' : '600'}">${v}%</text>`;
      }).join('');
      const step = Math.max(1, Math.ceil((hist.length - 1) / 3));
      const xLbls = ptsCoords.map((p, idx) => {
        if (hist.length > 1 && idx !== 0 && idx !== hist.length - 1 && idx % step !== 0) return '';
        const anc = hist.length === 1 ? 'middle' : idx === 0 ? 'start' : idx === hist.length - 1 ? 'end' : 'middle';
        return `<text x="${p.x.toFixed(1)}" y="${H - 6}" text-anchor="${anc}" fill="${pal.muted}" font-size="9.2" font-weight="700">${esc(fmtDate(p.h.date) || ('#' + (idx + 1)))}</text>`;
      }).join('');
      const dotsSvg = ptsCoords.map(p =>
        `<g data-trend-pt="${p.i}" style="cursor:pointer;"><circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.5" fill="${scoreCol(p.h.percentage)}" stroke="${pal.dotStroke}" stroke-width="1.8" /><circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="14" fill="transparent" /></g>`
      ).join('');
      const deltaHtml = delta !== null
        ? `<span class="d3-delta ${delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat'}">${delta > 0 ? '↗ +' : delta < 0 ? '↘ ' : '→ '}${delta}% ${t('vs prev', 'पिछले से')}</span>`
        : `<span class="d3-delta flat">${t('Latest', 'नवीनतम')}: ${last.percentage}%</span>`;

      trendHost.innerHTML = `<div class="d3-trend-summary"><span>${t('Avg', 'औसत')} <strong>${avg}%</strong> · ${t('Best', 'सर्वश्रेष्ठ')} <strong>${best}%</strong> · ${t('Tests', 'टेस्ट')} <strong>${hist.length}</strong></span>${deltaHtml}</div>` +
        `<div class="d3-trend-detail" id="offlineTrendDetail"></div>` +
        `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}">` +
        `<defs><linearGradient id="offTrendG" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="${pal.brand}" stop-opacity="0.32" /><stop offset="100%" stop-color="${pal.brand}" stop-opacity="0.02" /></linearGradient></defs>` +
        gridSvg +
        `<text x="${W - mR}" y="${(yAt(75) - 4).toFixed(1)}" text-anchor="end" fill="${pal.ok}" font-size="9" font-weight="800">${t('75% Mastery', '75% लक्ष्य')}</text>` +
        (areaD ? `<path d="${areaD}" fill="url(#offTrendG)" /><path d="${pathD}" fill="none" stroke="${pal.brand}" stroke-width="2.3" stroke-linecap="round" />` : `<line x1="${ptsCoords[0].x.toFixed(1)}" x2="${ptsCoords[0].x.toFixed(1)}" y1="${ptsCoords[0].y.toFixed(1)}" y2="${(mT + iH).toFixed(1)}" stroke="${pal.brand}" stroke-width="2" stroke-dasharray="3 3" />`) +
        `<circle id="offlineTrendFocus" cx="${ptsCoords[ptsCoords.length - 1].x.toFixed(1)}" cy="${ptsCoords[ptsCoords.length - 1].y.toFixed(1)}" r="9" fill="${pal.brand}" fill-opacity="0.18" pointer-events="none" />` +
        dotsSvg + xLbls + `</svg>`;

      const detailEl = document.getElementById('offlineTrendDetail');
      const focusEl = document.getElementById('offlineTrendFocus');
      const showPoint = (idx) => {
        const p = ptsCoords[idx];
        if (!p || !detailEl) return;
        const sObj = subs.find(x => x.id === p.h.subjectId);
        const sLbl = sObj ? subjectShortLabel(sObj) : (p.h.subjectHindi || p.h.subjectId);
        detailEl.innerHTML = `<span class="d3-detail-title">#${idx + 1} · ${esc(sLbl)} · ${esc(fmtDate(p.h.date))}</span><strong class="d3-detail-score" style="color:${scoreCol(p.h.percentage)}">${p.h.percentage}%</strong>`;
        if (focusEl) { focusEl.setAttribute('cx', p.x.toFixed(1)); focusEl.setAttribute('cy', p.y.toFixed(1)); }
      };
      showPoint(ptsCoords.length - 1);
      trendHost.querySelectorAll('[data-trend-pt]').forEach(gEl => {
        gEl.onclick = function () { showPoint(Number(this.getAttribute('data-trend-pt'))); };
      });
    }
  }

  function bindDashboardEvents() {
    document.querySelectorAll('[data-cd-sub]').forEach(btn => {
      btn.onclick = function () {
        const sid = this.getAttribute('data-cd-sub');
        if (sid) {
          countdownSubjectId = sid;
          renderDashboard();
        }
      };
    });

    document.querySelectorAll('[data-dash-trend-sub]').forEach(btn => {
      btn.onclick = function () {
        dashTrendSubject = this.getAttribute('data-dash-trend-sub') || 'all';
        renderDashboard();
      };
    });
    document.querySelectorAll('[data-dash-analytics-tab]').forEach(btn => {
      btn.onclick = function () {
        dashAnalyticsTab = this.getAttribute('data-dash-analytics-tab') || 'mastery';
        renderDashboard();
      };
    });
    document.querySelectorAll('[data-toggle-mastery-sub]').forEach(row => {
      row.onclick = function (e) {
        if (e && e.target && e.target.closest && e.target.closest('button, a, select')) return;
        const sid = this.getAttribute('data-toggle-mastery-sub') || '';
        dashExpandedMasterySub = dashExpandedMasterySub === sid ? '' : sid;
        renderDashboard();
      };
    });
    document.querySelectorAll('[data-portal-unit-study]').forEach(btn => {
      btn.onclick = function (e) {
        if (e) e.stopPropagation();
        const sid = this.getAttribute('data-portal-unit-study') || 'biology';
        const cid = Number(this.getAttribute('data-portal-unit-ch') || 1);
        if (window.AndroidBridge && window.AndroidBridge.openChapterNotes) {
          window.AndroidBridge.openChapterNotes(sid, cid);
        }
      };
    });
    document.querySelectorAll('[data-portal-unit-quiz]').forEach(btn => {
      btn.onclick = function (e) {
        if (e) e.stopPropagation();
        const sid = this.getAttribute('data-portal-unit-quiz') || 'biology';
        const chIds = String(this.getAttribute('data-portal-unit-chs') || '').split(',').map(x => Number(x.trim())).filter(n => n > 0);
        const qCnt = Math.min(35, Math.max(15, chIds.length * 6));
        launchInTestsTab({ type: 'custom', subjectId: sid, chapterIds: chIds, mcqCount: qCnt, shortCount: 0, longCount: 0, durationMin: Math.max(15, qCnt), difficulty: 'board', practiceMode: 'instant' });
      };
    });
    const heroStreakBtn = document.getElementById('btnPortalHeroStreak');
    if (heroStreakBtn) heroStreakBtn.onclick = function () { portalStreakModalOpen = true; renderDashboard(); };
    document.querySelectorAll('[data-portal-sub-notes]').forEach(b => {
      b.onclick = function () {
        const sid = this.getAttribute('data-portal-sub-notes') || 'biology';
        const cid = Number(this.getAttribute('data-portal-sub-ch') || 1);
        if (window.AndroidBridge && window.AndroidBridge.openChapterNotes) {
          window.AndroidBridge.openChapterNotes(sid, cid);
        }
      };
    });
    document.querySelectorAll('[data-portal-sub-practice]').forEach(b => {
      b.onclick = function () {
        const sid = this.getAttribute('data-portal-sub-practice') || 'biology';
        launchInTestsTab({ type: 'custom', subjectId: sid, chapterIds: [], mcqCount: portalTargetPlan.questionsGoal || 25, shortCount: 0, longCount: 0, durationMin: Math.max(15, portalTargetPlan.questionsGoal || 25), difficulty: 'board', practiceMode: 'instant' });
      };
    });
    const closeStreakBtn = document.getElementById('btnClosePortalStreak');
    if (closeStreakBtn) closeStreakBtn.onclick = function () { portalStreakModalOpen = false; renderDashboard(); };
    const streakPracticeBtn = document.getElementById('btnStreakPracticeNow');
    if (streakPracticeBtn) {
      streakPracticeBtn.onclick = function () {
        portalStreakModalOpen = false;
        portalTargetModalOpen = true;
        renderDashboard();
      };
    }
    const kpiTargetBtn = document.getElementById('btnPortalKpiTarget');
    if (kpiTargetBtn) kpiTargetBtn.onclick = function () { portalTargetModalOpen = true; renderDashboard(); };
    const closeTargetBtn = document.getElementById('btnClosePortalTarget');
    if (closeTargetBtn) closeTargetBtn.onclick = function () { portalTargetModalOpen = false; renderDashboard(); };
    const toggleWizBtn = document.getElementById('btnPortalToggleTargetWizard');
    if (toggleWizBtn) toggleWizBtn.onclick = function () { portalTargetWizardOpen = !portalTargetWizardOpen; renderDashboard(); };
    document.querySelectorAll('[data-ptw-preset]').forEach(b => {
      b.onclick = function () {
        const p = this.getAttribute('data-ptw-preset');
        if (p === 'sprint') { portalTargetPlan.pacePreset = 'sprint'; portalTargetPlan.chaptersGoal = 1; portalTargetPlan.cardsGoal = 10; portalTargetPlan.questionsGoal = 15; }
        else if (p === 'topper') { portalTargetPlan.pacePreset = 'topper'; portalTargetPlan.chaptersGoal = 2; portalTargetPlan.cardsGoal = 30; portalTargetPlan.questionsGoal = 40; }
        else { portalTargetPlan.pacePreset = 'standard'; portalTargetPlan.chaptersGoal = 1; portalTargetPlan.cardsGoal = 20; portalTargetPlan.questionsGoal = 25; }
        savePortalTargetPlan();
        renderDashboard();
      };
    });
    document.querySelectorAll('[data-ptw-sub]').forEach(b => { b.onclick = function () { portalTargetPlan.focusSubjectId = this.getAttribute('data-ptw-sub') || 'auto'; savePortalTargetPlan(); renderDashboard(); }; });
    document.querySelectorAll('[data-ptw-ch]').forEach(b => { b.onclick = function () { portalTargetPlan.chaptersGoal = Number(this.getAttribute('data-ptw-ch') || 1); savePortalTargetPlan(); renderDashboard(); }; });
    document.querySelectorAll('[data-ptw-cards]').forEach(b => { b.onclick = function () { portalTargetPlan.cardsGoal = Number(this.getAttribute('data-ptw-cards') || 10); savePortalTargetPlan(); renderDashboard(); }; });
    document.querySelectorAll('[data-ptw-qs]').forEach(b => { b.onclick = function () { portalTargetPlan.questionsGoal = Number(this.getAttribute('data-ptw-qs') || 25); savePortalTargetPlan(); renderDashboard(); }; });
    document.querySelectorAll('[data-ptw-layer]').forEach(b => { b.onclick = function () { portalTargetPlan.practiceLayer = Number(this.getAttribute('data-ptw-layer') || 3); savePortalTargetPlan(); renderDashboard(); }; });
    const saveTwBtn = document.getElementById('btnPortalSaveTargetWizard');
    if (saveTwBtn) saveTwBtn.onclick = function () { savePortalTargetPlan(); portalTargetWizardOpen = false; renderDashboard(); };
    const applyTwModal = document.getElementById('btnPortalApplyTargetModal');
    if (applyTwModal) applyTwModal.onclick = function () { savePortalTargetPlan(); portalTargetModalOpen = false; renderDashboard(); };
    const launchTargetModal = document.getElementById('btnPortalTargetLaunchNow');
    if (launchTargetModal) {
      launchTargetModal.onclick = function () {
        portalTargetModalOpen = false;
        const sid = (portalTargetPlan.focusSubjectId && portalTargetPlan.focusSubjectId !== 'auto') ? portalTargetPlan.focusSubjectId : (countdownSubjectId || boardSubId || 'biology');
        const diffMap = { 0: 'board', 1: 'easy', 2: 'moderate', 3: 'board', 4: 'hard' };
        launchInTestsTab({ type: 'custom', subjectId: sid, chapterIds: [], mcqCount: portalTargetPlan.questionsGoal || 25, shortCount: 0, longCount: 0, durationMin: Math.max(15, portalTargetPlan.questionsGoal || 25), difficulty: diffMap[portalTargetPlan.practiceLayer] || 'board', practiceMode: 'instant' });
      };
    }
    const trendStartBtn = document.getElementById('btnPortalTrendStart');
    if (trendStartBtn) {
      trendStartBtn.onclick = function () {
        launchInTestsTab({ type: 'custom', subjectId: countdownSubjectId || boardSubId || 'biology', chapterIds: [], mcqCount: portalTargetPlan.questionsGoal || 25, shortCount: 0, longCount: 0, durationMin: 25, difficulty: 'board', practiceMode: 'instant' });
      };
    }
    document.querySelectorAll('[data-portal-weak-fix-sub]').forEach(b => {
      b.onclick = function () {
        const sid = this.getAttribute('data-portal-weak-fix-sub') || 'biology';
        const cid = Number(this.getAttribute('data-portal-weak-fix-ch') || 0);
        launchInTestsTab({ type: 'custom', subjectId: sid, chapterIds: cid > 0 ? [cid] : [], mcqCount: 15, shortCount: 0, longCount: 0, durationMin: 18, difficulty: 'board', practiceMode: 'instant' });
      };
    });
    const obNameEl = document.getElementById('inputPortalObName');
    if (obNameEl) obNameEl.oninput = function () { portalOnboardingDraft.studentName = this.value.slice(0, 36); };
    const obDistEl = document.getElementById('selectPortalObDistrict');
    if (obDistEl) obDistEl.onchange = function () { portalOnboardingDraft.studentDistrict = this.value || 'Patna'; };
    bindPortalCommunityEvents();
    document.querySelectorAll('[data-p-ob-med]').forEach(b => { b.onclick = function () { portalOnboardingDraft.studyMedium = this.getAttribute('data-p-ob-med') === 'en' ? 'en' : 'hi'; renderDashboard(); }; });
    document.querySelectorAll('[data-p-ob-sub]').forEach(b => {
      b.onclick = function () {
        const sid = this.getAttribute('data-p-ob-sub');
        const set = new Set(portalOnboardingDraft.enabledSubjects);
        if (set.has(sid)) { if (set.size > 1) set.delete(sid); } else { set.add(sid); }
        portalOnboardingDraft.enabledSubjects = Array.from(set);
        renderDashboard();
      };
    });
    const syncPortalObIntensityReadout = function () {
      const isEnOb = portalOnboardingDraft.studyMedium === 'en';
      const qVal = Number(portalOnboardingDraft.dailyTargetGoal) || 25;
      const cVal = Number(portalOnboardingDraft.cardsGoal) || 20;
      const chVal = Number(portalOnboardingDraft.chaptersGoal) || 1;
      const elQ = document.getElementById('pObValQuestions');
      const elC = document.getElementById('pObValCards');
      const elCh = document.getElementById('pObValChapters');
      const elTier = document.getElementById('pObTierLabel');
      const elEst = document.getElementById('pObEstTime');
      if (elQ) elQ.textContent = `${qVal} ${isEnOb ? 'Qs/day' : 'प्रश्न/दिन'}`;
      if (elC) elC.textContent = `${cVal} ${isEnOb ? 'cards/day' : 'कार्ड/दिन'}`;
      if (elCh) elCh.textContent = `${chVal} ${isEnOb ? 'ch/day' : 'अध्याय/दिन'}`;
      const est = Math.round(qVal * 1.1 + cVal * 0.5 + chVal * 20);
      if (elTier) {
        elTier.textContent = qVal >= 45 ? (isEnOb ? '🏆 Rank-1 Sprint' : '🏆 रैंक-1 स्प्रिंट')
          : qVal >= 30 ? (isEnOb ? '🔥 Topper 90%+' : '🔥 टॉपर 90%+')
          : qVal >= 20 ? (isEnOb ? '🎯 Board 85%+' : '🎯 बोर्ड 85%+')
          : (isEnOb ? '🌱 Steady Starter' : '🌱 नियमित शुरुआत');
      }
      if (elEst) elEst.textContent = `⏱ ~${est} ${isEnOb ? 'min / day' : 'मिनट / दिन'}`;
    };
    const slQ = document.getElementById('sliderPortalObQuestions');
    if (slQ) slQ.oninput = function () { portalOnboardingDraft.dailyTargetGoal = Number(this.value) || 25; syncPortalObIntensityReadout(); };
    const slC = document.getElementById('sliderPortalObCards');
    if (slC) slC.oninput = function () { portalOnboardingDraft.cardsGoal = Number(this.value) || 20; syncPortalObIntensityReadout(); };
    const slCh = document.getElementById('sliderPortalObChapters');
    if (slCh) slCh.oninput = function () { portalOnboardingDraft.chaptersGoal = Number(this.value) || 1; syncPortalObIntensityReadout(); };
    const obPrev = document.getElementById('btnPortalObPrev');
    if (obPrev) obPrev.onclick = function () { if (portalOnboardingStep > 1) { portalOnboardingStepDir = 'prev'; portalOnboardingStep--; renderDashboard(); } };
    const obNext = document.getElementById('btnPortalObNext');
    if (obNext) obNext.onclick = function () { if (portalOnboardingStep < 3) { portalOnboardingStepDir = 'next'; portalOnboardingStep++; renderDashboard(); } };
    const obGoogle = document.getElementById('btnPortalObGoogleSignIn');
    if (obGoogle) {
      obGoogle.onclick = function () {
        if (window.AndroidBridge && window.AndroidBridge.requestGoogleSignIn) window.AndroidBridge.requestGoogleSignIn();
      };
    }
    const obOtherAuth = document.getElementById('btnPortalObOtherAuth');
    if (obOtherAuth) {
      obOtherAuth.onclick = function () {
        portalAuthModalOpen = true;
        portalAuthError = '';
        renderDashboard();
      };
    }
    const obSkip = document.getElementById('btnPortalObSkip');
    if (obSkip) {
      obSkip.onclick = function () {
        portalOnboardingOpen = false;
        try { localStorage.setItem(PORTAL_OB_KEY, '1'); } catch (_e) {}
        if (window.AndroidBridge && window.AndroidBridge.setOnboardingDone) window.AndroidBridge.setOnboardingDone(true);
        renderDashboard();
      };
    }
    const finishPortalOnboarding = function () {
      portalOnboardingOpen = false;
      portalStudentAvatar = portalOnboardingDraft.studentAvatar || 'scholar';
      targetDailyGoal = portalOnboardingDraft.dailyTargetGoal || 25;
      portalTargetPlan.questionsGoal = targetDailyGoal;
      portalTargetPlan.cardsGoal = portalOnboardingDraft.cardsGoal || 20;
      portalTargetPlan.chaptersGoal = portalOnboardingDraft.chaptersGoal || 1;
      portalTargetPlan.pacePreset = targetDailyGoal >= 35 ? 'topper' : targetDailyGoal <= 15 ? 'sprint' : 'standard';
      savePortalTargetPlan();
      try {
        localStorage.setItem(PORTAL_OB_KEY, '1');
        localStorage.setItem('bseb_daily_target_goal_v1', String(targetDailyGoal));
        localStorage.setItem('bseb_student_avatar_v1', portalStudentAvatar);
      } catch (_e) {}
      if (window.AndroidBridge && window.AndroidBridge.applyOnboardingWizardJson) {
        window.AndroidBridge.applyOnboardingWizardJson(JSON.stringify(portalOnboardingDraft));
      }
      renderDashboard();
    };
    const obFinish = document.getElementById('btnPortalObFinish');
    if (obFinish) obFinish.onclick = finishPortalOnboarding;
    document.querySelectorAll('[data-portal-dismiss-note-sub]').forEach(b => {
      b.onclick = function () {
        clearPortalInProgressNote(this.getAttribute('data-portal-dismiss-note-sub') || '', Number(this.getAttribute('data-portal-dismiss-note-ch') || 0));
        renderDashboard();
      };
    });
    const btnResumeRev = document.getElementById('btnPortalResumeRev');
    if (btnResumeRev) {
      btnResumeRev.onclick = function () {
        const rev = loadPortalInProgressRev();
        if (rev && window.AndroidBridge && window.AndroidBridge.openRevisionTab) {
          window.AndroidBridge.openRevisionTab(rev.subjectId || 'biology', rev.chapterId || 1);
        }
      };
    }
    const btnDismissRev = document.getElementById('btnPortalDismissRev');
    if (btnDismissRev) {
      btnDismissRev.onclick = function () {
        clearPortalInProgressRev();
        renderDashboard();
      };
    }
    const btnD1 = document.getElementById('btnPortalDaily1');
    if (btnD1) {
      btnD1.onclick = function () {
        portalTargetModalOpen = false;
        const sid = this.getAttribute('data-dt-sub') || 'biology';
        const cid = Number(this.getAttribute('data-dt-ch') || 1);
        if (window.AndroidBridge && window.AndroidBridge.openChapterNotes) {
          window.AndroidBridge.openChapterNotes(sid, cid);
        }
      };
    }
    const btnD2 = document.getElementById('btnPortalDaily2');
    if (btnD2) {
      btnD2.onclick = function () {
        portalTargetModalOpen = false;
        const sid = this.getAttribute('data-dt-sub') || 'biology';
        if (window.AndroidBridge && window.AndroidBridge.openRevisionTab) {
          window.AndroidBridge.openRevisionTab(sid, 1);
        }
      };
    }
    const btnD3 = document.getElementById('btnPortalDaily3');
    if (btnD3) {
      btnD3.onclick = function () {
        portalTargetModalOpen = false;
        const sid = this.getAttribute('data-dt-sub') || 'biology';
        const diffMap = { 0: 'board', 1: 'easy', 2: 'moderate', 3: 'board', 4: 'hard' };
        launchInTestsTab({
          type: 'custom',
          subjectId: sid,
          chapterIds: [],
          mcqCount: portalTargetPlan.questionsGoal || 25,
          shortCount: 0,
          longCount: 0,
          durationMin: Math.max(15, portalTargetPlan.questionsGoal || 25),
          difficulty: diffMap[portalTargetPlan.practiceLayer] || 'board',
          practiceMode: 'instant'
        });
      };
    }

    // Segmented Dashboard Category Tabs
    document.querySelectorAll('[data-dash-tab]').forEach(btn => {
      btn.onclick = function () {
        const next = this.getAttribute('data-dash-tab') || 'board';
        dashTab = next === 'custom' ? 'custom' : 'board';
        renderDashboard();
      };
    });

    const btnToggleBuilder = document.getElementById('btnToggleCustomBuilder');
    if (btnToggleBuilder) {
      btnToggleBuilder.onclick = function () {
        builderExpanded = !builderExpanded;
        renderDashboard();
      };
    }

    document.querySelectorAll('[data-bdiff]').forEach(btn => {
      btn.onclick = function () {
        builderDifficulty = this.getAttribute('data-bdiff');
        renderDashboard();
      };
    });

    document.querySelectorAll('[data-bmode]').forEach(btn => {
      btn.onclick = function () {
        builderPracticeMode = this.getAttribute('data-bmode');
        renderDashboard();
      };
    });

    const chSearch = document.getElementById('dashChSearch');
    if (chSearch) {
      chSearch.oninput = function () {
        const pos = this.selectionStart || this.value.length;
        builderChapterSearch = this.value;
        renderDashboard();
        const el = document.getElementById('dashChSearch');
        if (el) { el.focus(); el.setSelectionRange(pos, pos); }
      };
    }

    document.querySelectorAll('[data-toggle-ch]').forEach(btn => {
      btn.onclick = function () {
        const id = Number(this.getAttribute('data-toggle-ch'));
        if (builderSelectedChapters.has(id)) builderSelectedChapters.delete(id);
        else builderSelectedChapters.add(id);
        renderDashboard();
      };
    });

    document.querySelectorAll('[data-quick-mcq]').forEach(btn => {
      btn.onclick = function () {
        builderMcqCount = Number(this.getAttribute('data-quick-mcq'));
        renderDashboard();
      };
    });

    const sMcq = document.getElementById('sliderMcqCount');
    if (sMcq) sMcq.oninput = function () {
      builderMcqCount = Number(this.value);
      const lbl = document.getElementById('valMcqSlider');
      if (lbl) lbl.textContent = builderMcqCount + ' MCQs';
    };
    const sShort = document.getElementById('sliderShortCount');
    if (sShort) sShort.oninput = function () {
      builderShortCount = Number(this.value);
      const lbl = document.getElementById('valShortSlider');
      if (lbl) lbl.textContent = String(builderShortCount);
    };
    const sLong = document.getElementById('sliderLongCount');
    if (sLong) sLong.oninput = function () {
      builderLongCount = Number(this.value);
      const lbl = document.getElementById('valLongSlider');
      if (lbl) lbl.textContent = String(builderLongCount);
    };
    const sTimer = document.getElementById('sliderTimerMin');
    if (sTimer) sTimer.oninput = function () {
      builderDurationMin = Number(this.value);
      const lbl = document.getElementById('valTimerSlider');
      if (lbl) lbl.textContent = builderDurationMin + ' min';
    };

    document.querySelectorAll('[data-action]').forEach(btn => {
      btn.onclick = function () {
        const act = this.getAttribute('data-action');
        if (act === 'open-notes') {
          const sub = this.getAttribute('data-sub');
          const ch = Number(this.getAttribute('data-ch') || 1);
          if (window.AndroidBridge && window.AndroidBridge.openChapterNotes) {
            window.AndroidBridge.openChapterNotes(sub, ch);
          }
        } else if (act === 'apply-board-preset') {
          const bp = getBoardBlueprint(builderSubjectId);
          builderSelectedChapters.clear();
          builderMcqCount = bp.mcqTotal;
          builderShortCount = bp.shortTotal;
          builderLongCount = bp.longTotal;
          builderDurationMin = bp.durationMin;
          builderDifficulty = 'board';
          builderPracticeMode = 'timed';
          renderDashboard();
        } else if (act === 'ch-select-all') {
          const sub = subjectSummaryById(builderSubjectId);
          builderSelectedChapters = new Set((sub && sub.chapterSummaries ? sub.chapterSummaries : []).map(c => c.id));
          renderDashboard();
        } else if (act === 'ch-weak-only') {
          const stats = analytics.chapterStats || {};
          const weakIds = Object.values(stats)
            .filter(st => st && st.subjectId === builderSubjectId && st.total > 0 && (st.correct / st.total) < 0.75)
            .map(st => st.chapterId);
          if (weakIds.length > 0) {
            builderSelectedChapters = new Set(weakIds);
          } else {
            const sub = subjectSummaryById(builderSubjectId);
            builderSelectedChapters = new Set((sub && sub.chapterSummaries ? sub.chapterSummaries.slice(0, 3) : []).map(c => c.id));
          }
          renderDashboard();
        } else if (act === 'ch-clear') {
          builderSelectedChapters.clear();
          renderDashboard();
        } else if (act === 'launch-custom-test') {
          const bp = getBoardBlueprint(builderSubjectId);
          const isExactBoard = builderSelectedChapters.size === 0 && builderMcqCount >= bp.mcqTotal;
          launchInTestsTab({
            type: 'custom',
            subjectId: builderSubjectId,
            chapterIds: Array.from(builderSelectedChapters),
            mcqCount: builderMcqCount,
            shortCount: builderShortCount,
            longCount: builderLongCount,
            durationMin: builderDurationMin,
            difficulty: builderDifficulty,
            practiceMode: builderPracticeMode,
            officialPattern: isExactBoard
          });
        } else if (act === 'export-custom-pdf') {
          const subObj = subjectSummaryById(builderSubjectId);
          const chIds = Array.from(builderSelectedChapters);
          const bp = getBoardBlueprint(builderSubjectId);
          const isExactBoard = chIds.length === 0 && builderMcqCount >= bp.mcqTotal;
          const title = `Custom Question Paper — ${subObj ? subObj.nameHindi : builderSubjectId}` + (chIds.length ? ` (${chIds.length} Ch)` : ' (Full Syllabus)');
          const session = buildQuestionPool(
            builderSubjectId,
            chIds,
            builderMcqCount,
            builderShortCount,
            builderLongCount,
            title,
            builderDurationMin,
            isExactBoard,
            builderDifficulty,
            'timed'
          );
          printSessionAsA4Pdf(session);
        } else if (act === 'practice-subject') {
          const sub = this.getAttribute('data-sub');
          const bp = getBoardBlueprint(sub);
          launchInTestsTab({
            type: 'custom',
            subjectId: sub,
            chapterIds: [],
            mcqCount: bp.mcqTotal,
            shortCount: bp.shortTotal,
            longCount: bp.longTotal,
            durationMin: bp.durationMin,
            difficulty: 'board',
            practiceMode: 'timed',
            officialPattern: true
          });
        } else if (act === 'launch-official-latest') {
          const paperId = this.getAttribute('data-paper-id') || 'bseb-biology-2026';
          launchInTestsTab({ type: 'model', paperId: paperId });
        } else if (act === 'browse-official-sets') {
          launchInTestsTab({ type: 'browse' });
        } else if (act === 'launch-pyq-vvi') {
          const sub = this.getAttribute('data-sub') || boardSubId || 'biology';
          launchInTestsTab({
            type: 'custom',
            subjectId: sub,
            chapterIds: [],
            mcqCount: 35,
            shortCount: 10,
            longCount: 3,
            durationMin: 60,
            difficulty: 'vvi',
            practiceMode: 'instant',
            officialPattern: false
          });
        } else if (act === 'launch-pyq-unique') {
          const sub = this.getAttribute('data-sub') || boardSubId || 'biology';
          launchInTestsTab({
            type: 'custom',
            subjectId: sub,
            chapterIds: [],
            mcqCount: 35,
            shortCount: 8,
            longCount: 2,
            durationMin: 60,
            difficulty: 'ncert',
            practiceMode: 'instant',
            officialPattern: false
          });
        } else if (act === 'launch-expected-2027') {
          const sub = this.getAttribute('data-sub') || boardSubId || 'biology';
          const bp = getBoardBlueprint(sub);
          launchInTestsTab({
            type: 'custom',
            subjectId: sub,
            chapterIds: [],
            mcqCount: bp.mcqTotal,
            shortCount: bp.shortTotal,
            longCount: bp.longTotal,
            durationMin: bp.durationMin,
            difficulty: 'vvi',
            practiceMode: 'timed',
            officialPattern: true
          });
        } else if (act === 'practice-chapter') {
          const sub = this.getAttribute('data-sub');
          const ch = Number(this.getAttribute('data-ch') || 1);
          launchInTestsTab({
            type: 'custom',
            subjectId: sub,
            chapterIds: [ch],
            mcqCount: 20,
            shortCount: 5,
            longCount: 2,
            durationMin: 35,
            difficulty: 'board',
            practiceMode: 'instant',
            officialPattern: false
          });
        } else if (act === 'resume-saved') {
          launchInTestsTab({ type: 'resume' });
        } else if (act === 'discard-saved') {
          analytics.resumableTest = null;
          persistAnalytics();
          renderDashboard();
        } else if (act === 'remove-bookmark') {
          const sub = this.getAttribute('data-sub');
          const ch = Number(this.getAttribute('data-ch') || 1);
          if (window.AndroidBridge && window.AndroidBridge.removeBookmark) {
            window.AndroidBridge.removeBookmark(sub, ch);
          }
          renderDashboard();
        }
      };
    });
  }

  function launchInTestsTab(payload) {
    if (!payload || typeof payload !== 'object') {
      showActionError('Test configuration is unavailable.');
      return;
    }
    if (window.AndroidBridge && window.AndroidBridge.launchTestFromDashboard) {
      window.AndroidBridge.launchTestFromDashboard(JSON.stringify(payload));
    } else {
      window.startConfiguredTest(JSON.stringify(payload));
    }
  }

  // ================= LIVE TEST & MULTI-SOURCE SETS TAB =================
  function stopTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  }

  function startTimer() {
    stopTimer();
    if (!activeTest || activeTest.submitted) return;
    ensureCbtMetaPortal(activeTest);
    // Anchor timed exams to the wall clock: Android WebViews throttle/pause JS
    // timers while backgrounded, so a plain 1s decrement silently grants the
    // student extra exam time after every app switch.
    if (activeTest.durationMinutes > 0 && !activeTest.timerEndsAtMs) {
      activeTest.timerEndsAtMs = Date.now() + Math.max(0, activeTest.remainingSec || 0) * 1000;
    }
    timerInterval = setInterval(() => {
      if (!activeTest || activeTest.submitted) {
        stopTimer();
        return;
      }
      ensureCbtMetaPortal(activeTest);
      activeTest.elapsedSec = (activeTest.elapsedSec || 0) + 1;
      activeTest.sectionTimeSec[activeSection] = (activeTest.sectionTimeSec[activeSection] || 0) + 1;
      const isTimed = activeTest.durationMinutes > 0;
      if (isTimed) {
        if (activeTest.timerEndsAtMs) {
          activeTest.remainingSec = Math.max(0, Math.round((activeTest.timerEndsAtMs - Date.now()) / 1000));
        } else {
          activeTest.remainingSec = Math.max(0, (activeTest.remainingSec || 0) - 1);
        }
      }
      const el = document.getElementById('liveTimerDisplay');
      if (el) {
        el.textContent = '⏱ ' + formatTime(isTimed ? activeTest.remainingSec : activeTest.elapsedSec);
        if (isTimed && activeTest.remainingSec <= 300) el.classList.add('low');
      }
      if (activeTest.elapsedSec % 15 === 0) {
        analytics.resumableTest = activeTest;
        persistAnalytics();
      }
      if (isTimed && activeTest.remainingSec <= 0) {
        submitActiveTest();
      }
    }, 1000);
  }

  function formatTime(sec) {
    const s = Math.max(0, sec | 0);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    const pad = n => (n < 10 ? '0' + n : '' + n);
    return h > 0 ? `${h}:${pad(m)}:${pad(r)}` : `${pad(m)}:${pad(r)}`;
  }

  // ==================== PRE-EXAM INTEGRITY CHECK, PROCTORING & TEST HISTORY HUB (PORTAL) ====================
  let pendingExamPortal = null;
  let examLockPinningPortal = true;
  let examLockImmersivePortal = true;
  let examLockDndPortal = true;
  let examOfflineHelpPortal = false;
  let examInstructionsAckPortal = true;
  let examEnvPortal = { isOnline: navigator.onLine !== false, networkType: navigator.onLine !== false ? 'Wi-Fi / Mobile Data' : 'Offline', dndGranted: false, dndActive: false, screenPinned: false, fullscreenActive: false, isLocked: false, isNativeAndroid: Boolean(window.AndroidBridge && window.AndroidBridge.enterExamLockMode) };
  let lastExamFocusViolationPortalMs = 0;
  let examLockEnteredPortal = false;

  let testHistoryHubOpenPortal = false;
  let testHistoryTabPortal = 'history';
  let testHistorySubFilterPortal = 'all';
  let testHistorySortPortal = 'latest';
  let reviewingHistoryIdPortal = null;
  let historyReviewFilterPortal = 'all';
  let pendingSprintPortal = null;

  function readExamEnvPortal() {
    const fallbackOnline = navigator.onLine !== false;
    const webFs = Boolean(document.fullscreenElement);
    const fallback = {
      isOnline: fallbackOnline,
      networkType: fallbackOnline ? 'Wi-Fi / Mobile Data' : 'Offline',
      dndGranted: false,
      dndActive: false,
      screenPinned: false,
      fullscreenActive: webFs || examLockEnteredPortal,
      isLocked: examLockEnteredPortal,
      isNativeAndroid: Boolean(window.AndroidBridge && window.AndroidBridge.enterExamLockMode)
    };
    try {
      const bridge = window.AndroidBridge || window.NativeBridge;
      const raw = bridge && typeof bridge.getDeviceProtectionStatus === 'function'
        ? bridge.getDeviceProtectionStatus()
        : (bridge && typeof bridge.getExamEnvironmentStatus === 'function' ? bridge.getExamEnvironmentStatus() : '');
      if (raw) {
        const p = JSON.parse(raw);
        const resolvedOnline = typeof p.isOffline === 'boolean' ? !p.isOffline : (typeof p.isOnline === 'boolean' ? p.isOnline : fallback.isOnline);
        return {
          isOnline: resolvedOnline,
          networkType: p.networkType ? String(p.networkType) : fallback.networkType,
          dndGranted: Boolean(p.dndGranted),
          dndActive: Boolean(p.isDndEnabled != null ? p.isDndEnabled : p.dndActive),
          screenPinned: Boolean(p.isScreenPinned != null ? p.isScreenPinned : p.screenPinned),
          fullscreenActive: Boolean(p.isImmersive || p.fullscreenActive || p.isLocked || webFs),
          isLocked: Boolean(p.isLocked != null ? p.isLocked : p.isImmersive),
          isNativeAndroid: true
        };
      }
    } catch (_e) {}
    return fallback;
  }

  function enterExamLockPortal(enablePinning, enableDnd, enableImmersive) {
    const wantImm = enableImmersive !== false;
    examLockEnteredPortal = true;
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.enterExamLockMode === 'function') {
        window.AndroidBridge.enterExamLockMode(Boolean(enablePinning), Boolean(enableDnd));
      } else if ((wantImm || enablePinning) && document.documentElement && document.documentElement.requestFullscreen && !document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(function () {});
      }
    } catch (_e) {}
  }

  function exitExamLockPortal() {
    examLockEnteredPortal = false;
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.exitExamLockMode === 'function') {
        window.AndroidBridge.exitExamLockMode();
      }
    } catch (_e) {}
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(function () {});
      }
    } catch (_e) {}
  }

  function recordExamFocusViolationPortal(reason) {
    if (!activeTest || activeTest.submitted) return;
    const now = Date.now();
    if (now - lastExamFocusViolationPortalMs < 1800) return;
    lastExamFocusViolationPortalMs = now;
    const maxW = activeTest.maxFocusWarnings || 3;
    const nextCount = (activeTest.focusSwitches || 0) + 1;
    activeTest.focusSwitches = nextCount;
    activeTest.maxFocusWarnings = maxW;
    if (nextCount >= maxW) {
      activeTest.autoSubmittedByProctor = true;
      activeTest.proctorNotice = t(
        `Focus left exam screen ${nextCount}/${maxW} times. Exam auto-submitted by Integrity Shield.`,
        `परीक्षा स्क्रीन से ${nextCount}/${maxW} बार बाहर गए। परीक्षा स्वतः सबमिट हो गई।`
      );
      triggerCompletionPop(t(`🚨 Auto-Submitted · ${nextCount}/${maxW} Focus Switches`, `🚨 स्वतः सबमिट · ${nextCount}/${maxW} फ़ोकस स्विच`));
      submitActiveTest();
      return;
    }
    activeTest.proctorNotice = nextCount === maxW - 1
      ? t(`⚠️ Focus Left Exam Screen — Warning ${nextCount}/${maxW} (Final Warning! Next switch auto-submits exam.)`, `⚠️ परीक्षा स्क्रीन छोड़ी — चेतावनी ${nextCount}/${maxW} (अंतिम चेतावनी! अगली बार परीक्षा स्वतः सबमिट हो जाएगी।)`)
      : t(`⚠️ Focus Left Exam Screen — Warning ${nextCount}/${maxW}. Stay inside the exam screen.`, `⚠️ परीक्षा स्क्रीन छोड़ी — चेतावनी ${nextCount}/${maxW}। परीक्षा स्क्रीन पर बने रहें।`);
    analytics.resumableTest = activeTest;
    persistAnalytics();
    renderLiveCbt();
  }

  function ensurePortalOverlayRoot() {
    let el = document.getElementById('portalFeatureOverlayRoot');
    if (!el) {
      el = document.createElement('div');
      el.id = 'portalFeatureOverlayRoot';
      document.body.appendChild(el);
    }
    return el;
  }

  function requestLaunchExamPortal(session) {
    if (!session || !(session.mcqs.length + session.shortQuestions.length + session.longQuestions.length)) {
      showActionError('This test has no questions available yet.');
      return;
    }
    examEnvPortal = readExamEnvPortal();
    examOfflineHelpPortal = false;
    examInstructionsAckPortal = true;
    pendingSprintPortal = null;
    pendingExamPortal = session;
    testHistoryHubOpenPortal = false;
    reviewingHistoryIdPortal = null;
    renderPortalFeatureOverlays();
  }

  function requestLaunchSprintPortal(subjectId, chapterId) {
    examEnvPortal = readExamEnvPortal();
    examOfflineHelpPortal = false;
    examInstructionsAckPortal = true;
    pendingExamPortal = null;
    const subObj = subjectSummaryById(subjectId);
    const subLbl = subObj ? (studyMedium === 'en' ? subObj.nameEnglish : subObj.nameHindi) : subjectId;
    pendingSprintPortal = {
      subjectId: subjectId,
      chapterId: chapterId,
      title: `⚡ ${t('Quick Revision 10Q Sprint', 'क्विक रिवीज़न 10Q स्प्रिंट')} · ${subLbl}`
    };
    renderPortalFeatureOverlays();
  }

  function confirmLaunchPendingExamPortal(withLock) {
    const useLock = withLock !== false;
    const env = readExamEnvPortal();
    examEnvPortal = env;

    if (pendingSprintPortal) {
      const spReq = pendingSprintPortal;
      pendingSprintPortal = null;
      examOfflineHelpPortal = false;
      renderPortalFeatureOverlays();
      if (useLock) {
        lastExamFocusViolationPortalMs = Date.now();
        enterExamLockPortal(examLockPinningPortal, examLockDndPortal, examLockImmersivePortal);
      } else if (examLockEnteredPortal) {
        exitExamLockPortal();
      }
      startRapidFireSprint(spReq.subjectId, spReq.chapterId);
      return;
    }

    const s = pendingExamPortal;
    if (!s) return;
    const usePin = useLock && Boolean(examLockPinningPortal);
    const useImm = useLock && Boolean(examLockImmersivePortal || examLockPinningPortal);
    const useDnd = useLock && Boolean(examLockDndPortal);
    s.focusSwitches = 0;
    s.maxFocusWarnings = 3;
    s.wasOffline = !env.isOnline;
    s.examLocked = usePin || useImm;
    s.dndEnabled = useDnd;
    s.autoSubmittedByProctor = false;
    s.proctorNotice = '';
    pendingExamPortal = null;
    examOfflineHelpPortal = false;
    renderPortalFeatureOverlays();

    stopCbtVoiceDictationPortal(true);
    activeTest = s;
    activeSection = activeTest.mcqs.length > 0 ? 'A' : (activeTest.shortQuestions.length > 0 ? 'B' : 'C');
    cbtPaletteOpen = false;
    cbtPaletteSec = activeSection;
    cbtSubmitConfirmOpen = false;
    cbtReviewFilter = 'all';
    cbtChoiceNotice = '';
    cbtVoiceStatus = '';
    ensureCbtMetaPortal(activeTest);
    analytics.resumableTest = activeTest;
    persistAnalytics();
    lastExamFocusViolationPortalMs = Date.now();
    if (useLock && (usePin || useImm || useDnd)) {
      enterExamLockPortal(usePin, useDnd, useImm);
    } else if (!useLock && examLockEnteredPortal) {
      exitExamLockPortal();
    }
    startTimer();
    renderTestsView();
  }

  function scoreTierPortal(pct) {
    if (pct >= 80) return { cls: 'high', label: t('Excellent', 'उत्कृष्ट') };
    if (pct >= 60) return { cls: 'mid', label: t('Good', 'अच्छा') };
    return { cls: 'low', label: t('Needs Review', 'सुधार आवश्यक') };
  }

  function formatHistTimePortal(entry) {
    if (entry && entry.timestampIso) {
      try {
        const d = new Date(entry.timestampIso);
        if (!isNaN(d.getTime())) {
          return d.toLocaleDateString(studyMedium === 'en' ? 'en-IN' : 'hi-IN', { day: '2-digit', month: 'short', year: 'numeric' }) + ' · ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        }
      } catch (_e) {}
    }
    return (entry && entry.date) || '';
  }

  function renderScoreTrendSvgPortal(historyDesc) {
    const recent = historyDesc.slice(0, 12).reverse();
    if (!recent.length) return '';
    const w = 520, h = 156, padL = 34, padR = 16, padT = 16, padB = 26;
    const plotW = w - padL - padR, plotH = h - padT - padB;
    const stepX = recent.length > 1 ? plotW / (recent.length - 1) : 0;
    const pts = recent.map((item, i) => {
      const x = recent.length === 1 ? padL + plotW / 2 : padL + i * stepX;
      const pct = Math.max(0, Math.min(100, Math.round(item.percentage || 0)));
      const y = padT + plotH - (pct / 100) * plotH;
      return { x, y, pct, label: item.date ? item.date.slice(5) : `T${i + 1}` };
    });
    const linePts = pts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const areaPts = pts.length > 1 ? `${pts[0].x.toFixed(1)},${(padT + plotH).toFixed(1)} ${linePts} ${pts[pts.length - 1].x.toFixed(1)},${(padT + plotH).toFixed(1)}` : '';
    return `<svg class="th-trend-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Score trend">
      ${[0, 50, 80, 100].map(lv => {
        const gy = padT + plotH - (lv / 100) * plotH;
        return `<line x1="${padL}" y1="${gy.toFixed(1)}" x2="${w - padR}" y2="${gy.toFixed(1)}" class="th-grid-line ${lv === 80 ? 'target' : ''}" /><text x="${padL - 6}" y="${(gy + 3.5).toFixed(1)}" text-anchor="end" class="th-axis-text">${lv}%</text>`;
      }).join('')}
      ${areaPts ? `<polygon points="${areaPts}" class="th-trend-area" />` : ''}
      ${pts.length > 1 ? `<polyline points="${linePts}" fill="none" class="th-trend-line" />` : ''}
      ${pts.map(p => `<g><circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.2" class="th-trend-dot ${p.pct >= 80 ? 'high' : (p.pct >= 60 ? 'mid' : 'low')}" /><text x="${p.x.toFixed(1)}" y="${Math.max(11, p.y - 8).toFixed(1)}" text-anchor="middle" class="th-dot-val">${p.pct}%</text><text x="${p.x.toFixed(1)}" y="${h - 7}" text-anchor="middle" class="th-axis-text">${esc(p.label)}</text></g>`).join('')}
    </svg>`;
  }

  function retryWrongQuestionsPortal(entryId) {
    const entry = (analytics.history || []).find(h => h.id === entryId);
    if (!entry || !entry.reviewSnapshot) {
      triggerCompletionPop(t('Full question snapshot unavailable for this older attempt.', 'इस पुराने प्रयास का प्रश्न स्नैपशॉट उपलब्ध नहीं है।'));
      return;
    }
    const snap = entry.reviewSnapshot;
    const wrongMcqs = (snap.mcqs || []).filter((m, idx) => {
      const picked = snap.mcqAnswers ? snap.mcqAnswers[idx] : undefined;
      return picked === undefined || Number(picked) !== Number(m.correctIndex);
    });
    const weakShorts = (snap.shortQuestions || []).filter((_, idx) => {
      const sc = snap.shortScores ? snap.shortScores[idx] : undefined;
      return sc === undefined || Number(sc) < 1.2;
    });
    const weakLongs = (snap.longQuestions || []).filter((_, idx) => {
      const sc = snap.longScores ? snap.longScores[idx] : undefined;
      return sc === undefined || Number(sc) < 3;
    });
    if (!wrongMcqs.length && !weakShorts.length && !weakLongs.length) {
      triggerCompletionPop(t('🎉 Perfect score! Zero wrong questions to retry.', '🎉 शत-प्रतिशत सही! कोई गलत प्रश्न नहीं।'));
      return;
    }
    const durMin = Math.max(10, Math.round(wrongMcqs.length * 1.2) + weakShorts.length * 4 + weakLongs.length * 8);
    requestLaunchExamPortal({
      id: 'retry-wrong-' + Date.now(),
      subjectId: entry.subjectId,
      subjectHindi: entry.subjectHindi,
      title: `🔁 ${t('Wrong Questions Retry', 'गलत प्रश्न पुनः अभ्यास')} · ${entry.subjectHindi}`,
      modeLabel: 'Wrong-Questions Recovery',
      durationMinutes: durMin,
      remainingSec: durMin * 60,
      practiceMode: 'timed',
      mcqChoiceCap: wrongMcqs.length,
      shortChoiceCap: weakShorts.length,
      longChoiceCap: weakLongs.length,
      mcqs: wrongMcqs,
      shortQuestions: weakShorts,
      longQuestions: weakLongs,
      mcqAnswers: {}, shortDrafts: {}, shortScores: {}, shortRevealed: {},
      longDrafts: {}, longScores: {}, longRevealed: {},
      submitted: false, resultSummary: null
    });
  }

  function practiceWeakChaptersPortal() {
    const weak = Object.values(analytics.chapterStats || {})
      .filter(st => st.total > 0 && isSubjectEnabled(st.subjectId))
      .map(st => Object.assign({}, st, { pct: Math.round((st.correct / Math.max(1, st.total)) * 100) }))
      .filter(st => st.pct < 75)
      .sort((a, b) => a.pct - b.pct);
    if (!weak.length) {
      triggerCompletionPop(t('No weak chapters found yet — complete a test first!', 'अभी कोई कमज़ोर अध्याय नहीं मिला — पहले एक टेस्ट दें।'));
      return;
    }
    const primarySub = weak[0].subjectId;
    const chIds = Array.from(new Set(weak.filter(w => w.subjectId === primarySub).slice(0, 5).map(w => w.chapterId)));
    const subObj = subjectSummaryById(primarySub);
    const sess = buildQuestionPool(primarySub, chIds, 25, 4, 1, `⚡ ${t('Weak Chapters Recovery', 'कमज़ोर अध्याय रिकवरी')} · ${(subObj && subObj.nameHindi) || primarySub}`, 35, false, 'board', 'timed');
    sess.modeLabel = 'Weak Chapters Recovery';
    requestLaunchExamPortal(sess);
  }

  function computeEntryCapStatsPortal(entry) {
    const snap = entry && entry.reviewSnapshot;
    const cC = entry.correctCount != null ? Number(entry.correctCount) : Number(entry.mcqEarned || 0);
    const wC = entry.wrongCount != null ? Number(entry.wrongCount) : Math.max(0, Number(entry.mcqAttempted || 0) - Number(entry.mcqEarned || 0));
    const mcqCap = Number(entry.choiceCapTotal || (snap && snap.mcqChoiceCap) || entry.mcqMax || (cC + wC));
    const shortCapCnt = Math.round(Number((snap && snap.shortChoiceCap) || (entry.shortMax || 0) / 2));
    const longCapCnt = Math.round(Number((snap && snap.longChoiceCap) || (entry.longMax || 0) / 5));
    const capTotal = Math.max(1, mcqCap + shortCapCnt + longCapCnt);
    const poolTotal = Math.max(capTotal, Number(entry.totalQuestions || (snap && ((snap.mcqs || []).length + (snap.shortQuestions || []).length + (snap.longQuestions || []).length)) || capTotal));
    const attemptedItems = snap
      ? (Object.keys(snap.mcqAnswers || {}).length +
         Object.values(snap.shortDrafts || {}).filter(v => String(v || '').trim().length > 0).length +
         Object.values(snap.longDrafts || {}).filter(v => String(v || '').trim().length > 0).length)
      : (entry.questionsAttempted != null ? Number(entry.questionsAttempted) : (cC + wC));
    const mcqAttempted = snap
      ? Object.keys(snap.mcqAnswers || {}).length
      : Math.min(mcqCap, Math.max(0, cC + wC));
    const capLeft = Math.max(0, capTotal - attemptedItems);
    const rawPoolLeft = entry.unattemptedCount != null ? Number(entry.unattemptedCount) : Math.max(0, poolTotal - attemptedItems);
    return { cC, wC, capTotal, poolTotal, mcqCap, mcqAttempted, attemptedItems, capLeft, rawPoolLeft };
  }

  function exportHistoryScorecardPdfPortal(entryId) {
    const entry = (analytics.history || []).find(h => h.id === entryId);
    if (!entry) return;
    const tier = scoreTierPortal(entry.percentage || 0);
    const totalEarned = entry.totalEarned != null ? entry.totalEarned : Math.round(((entry.mcqEarned || 0) + (entry.subjEarned || 0)) * 2) / 2;
    const totalMax = entry.totalMax != null ? entry.totalMax : Math.max(1, (entry.mcqMax || 0) + (entry.subjMax || 0));
    const durStr = entry.durationSec ? formatDurationShortPortal(entry.durationSec) : '—';
    const secT = entry.sectionTimeSec || { A: 0, B: 0, C: 0 };
    const switches = entry.focusSwitches || 0;
    const accPct = entry.accuracyPct != null ? entry.accuracyPct : (entry.percentage || 0);
    const capStats = computeEntryCapStatsPortal(entry);
    const pOk = Math.round((capStats.cC / capStats.capTotal) * 100);
    const pBad = Math.round((capStats.wC / capStats.capTotal) * 100);
    const pLeft = Math.max(0, 100 - pOk - pBad);
    const avgSecMcq = capStats.mcqAttempted > 0 && (secT.A || 0) > 0
      ? Math.round((secT.A || 0) / capStats.mcqAttempted)
      : (capStats.attemptedItems > 0 && entry.durationSec > 0 ? Math.round(entry.durationSec / capStats.attemptedItems) : 0);

    let studentName = 'Student';
    let studentDistrict = 'Patna';
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.getStudentIdentityJson === 'function') {
        const idObj = JSON.parse(window.AndroidBridge.getStudentIdentityJson() || '{}');
        if (idObj.studentName) studentName = idObj.studentName;
        if (idObj.district) studentDistrict = idObj.district;
      } else if (portalOnboardingDraft && portalOnboardingDraft.studentName) {
        studentName = portalOnboardingDraft.studentName;
        studentDistrict = portalOnboardingDraft.studentDistrict || 'Patna';
      }
    } catch (_e) {}

    const shortEarnedVal = entry.shortEarned != null ? entry.shortEarned : (entry.subjEarned || 0);
    const shortMaxVal = entry.shortMax != null ? entry.shortMax : (entry.subjMax || 0);
    const longEarnedVal = entry.longEarned || 0;
    const longMaxVal = entry.longMax || 0;
    const showSecB = shortMaxVal > 0 || shortEarnedVal > 0;
    const showSecC = longMaxVal > 0 || longEarnedVal > 0;

    const intTxt = switches === 0 && !entry.autoSubmittedByProctor
      ? (entry.wasOffline ? '100% Verified Offline · 0 Switches' : 'Exam Integrity Verified · 0 Switches')
      : (entry.autoSubmittedByProctor ? `Auto-Submitted by Proctor (${switches}/3)` : `${switches} Focus Switch(es)`);

    const snap = entry.reviewSnapshot;
    const useEn = useEnglishFor(entry.subjectId);
    const isUr = entry.subjectId === 'urdu';
    const optLbls = isUr ? ['الف', 'ب', 'ج', 'د'] : ['A', 'B', 'C', 'D'];
    const chMap = {};
    const mistakeItems = [];
    if (snap && Array.isArray(snap.mcqs)) {
      snap.mcqs.forEach((m, idx) => {
        const picked = snap.mcqAnswers ? snap.mcqAnswers[idx] : undefined;
        if (picked === undefined || picked === null) return;
        const cid = m.chapterId || 1;
        const cKey = String(cid);
        if (!chMap[cKey]) chMap[cKey] = { chapterId: cid, title: m.chapterTitle || ('Chapter ' + cid), ok: 0, tot: 0 };
        chMap[cKey].tot += 1;
        const isOk = Number(picked) === Number(m.correctIndex);
        if (isOk) chMap[cKey].ok += 1;
        else {
          const opts = mcqOptionsList(m, useEn);
          mistakeItems.push({
            qNum: idx + 1,
            stem: mcqQuestionText(m, useEn),
            pickedTxt: opts[Number(picked)] || optLbls[Number(picked)] || '',
            correctTxt: opts[Number(m.correctIndex)] || optLbls[Number(m.correctIndex)] || '',
            correctOpt: optLbls[Number(m.correctIndex)] || 'A'
          });
        }
      });
    }
    const chRows = Object.values(chMap).map(r => Object.assign({}, r, { pct: Math.round((r.ok / Math.max(1, r.tot)) * 100) })).sort((a, b) => a.pct - b.pct);
    const fallbackWeak = Array.isArray(entry.weakChapters) ? entry.weakChapters : [];
    const chapterCardHtml = chRows.length > 0
      ? `<div style="margin-top:12px;border:1px solid #CBD5E1;border-radius:10px;padding:10px 12px;">
           <div style="font-size:11px;font-weight:800;color:#0F172A;letter-spacing:0.4px;margin-bottom:6px;">CHAPTER-WISE ACCURACY BREAKDOWN</div>
           <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px 14px;">
             ${chRows.slice(0, 8).map(r => `<div style="font-size:10.5px;">
               <div style="display:flex;justify-content:space-between;font-weight:700;margin-bottom:2px;"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:74%;">Ch ${r.chapterId}: ${esc(r.title)}</span><span style="color:${r.pct >= 75 ? '#15803D' : (r.pct >= 50 ? '#B45309' : '#DC2626')};">${r.ok}/${r.tot} (${r.pct}%)</span></div>
               <div style="height:5px;background:#E2E8F0;border-radius:99px;overflow:hidden;"><div style="height:100%;width:${r.pct}%;background:${r.pct >= 75 ? '#10B981' : (r.pct >= 50 ? '#F59E0B' : '#EF4444')};"></div></div>
             </div>`).join('')}
           </div>
         </div>`
      : fallbackWeak.length > 0
        ? `<div style="margin-top:12px;border:1px solid #CBD5E1;border-radius:10px;padding:10px 12px;">
             <div style="font-size:11px;font-weight:800;color:#0F172A;margin-bottom:6px;">CHAPTERS NEEDING REVISION</div>
             ${fallbackWeak.slice(0, 6).map(w => `<div style="display:flex;justify-content:space-between;font-size:10.8px;padding:3px 0;border-bottom:0.5px dotted #CBD5E1;"><span>Ch ${w.chapterId}: ${esc(w.chapterTitle)}</span><strong style="color:${w.pct < 50 ? '#DC2626' : '#B45309'};">${w.pct}%</strong></div>`).join('')}
           </div>`
        : `<div style="margin-top:12px;padding:9px 12px;border:1px solid #BBF7D0;border-radius:8px;background:#F0FDF4;color:#166534;font-size:11px;font-weight:700;">✓ All attempted chapters achieved strong mastery (75%+). Keep revising daily!</div>`;

    const page1Mistakes = mistakeItems.slice(0, 5);
    const page2Mistakes = mistakeItems.slice(5, 17);
    const mistakesHtmlPage1 = page1Mistakes.length > 0
      ? `<div style="margin-top:12px;border:1px solid #FECACA;border-radius:10px;background:#FEF2F2;padding:10px 12px;">
           <div style="font-size:11px;font-weight:800;color:#991B1B;letter-spacing:0.4px;margin-bottom:6px;">KEY MISTAKES & CORRECTION NOTES (${mistakeItems.length} Total Errors)</div>
           ${page1Mistakes.map(m => `<div style="padding:5px 0;border-bottom:0.5px dashed #FECACA;font-size:10.3px;line-height:1.4;">
             <div style="font-weight:700;color:#0F172A;">Q${m.qNum}. ${esc(String(m.stem).slice(0, 145))}${String(m.stem).length > 145 ? '…' : ''}</div>
             <div style="margin-top:2px;"><span style="color:#B91C1C;">✗ Your Pick: ${esc(String(m.pickedTxt).slice(0, 55))}</span> &nbsp;|&nbsp; <strong style="color:#15803D;">✓ Correct (${esc(m.correctOpt)}): ${esc(String(m.correctTxt).slice(0, 65))}</strong></div>
           </div>`).join('')}
         </div>`
      : `<div style="margin-top:12px;padding:10px 12px;border:1px solid #BBF7D0;border-radius:10px;background:#F0FDF4;color:#166534;font-size:11px;font-weight:700;">🎯 Zero wrong answers in this test! Outstanding accuracy — challenge a full 3h 15m BSEB Mock Paper next.</div>`;

    const page2Html = page2Mistakes.length > 0
      ? `<div class="preview-page">
           <div>
             <div style="border-bottom:2px solid #0F172A;padding-bottom:8px;margin-bottom:12px;display:flex;justify-content:space-between;align-items:center;">
               <div><div style="font-size:10px;font-weight:800;color:#475569;">BSEB TOPPER STUDIO · SCORECARD CONTINUATION</div><div style="font-size:14px;font-weight:900;color:#0F172A;">${esc(entry.title)} — Remaining Mistake Review</div></div>
               <div style="font-size:10.5px;font-weight:700;color:#334155;">Page 2 · ${esc(studentName)}</div>
             </div>
             <div style="border:1px solid #CBD5E1;border-radius:10px;padding:10px 12px;">
               ${page2Mistakes.map(m => `<div style="padding:7px 0;border-bottom:0.5px solid #E2E8F0;font-size:10.8px;line-height:1.45;">
                 <div style="font-weight:700;color:#0F172A;">Q${m.qNum}. ${esc(String(m.stem).slice(0, 190))}</div>
                 <div style="margin-top:3px;"><span style="color:#B91C1C;">✗ Your Pick: ${esc(String(m.pickedTxt).slice(0, 75))}</span> &nbsp;|&nbsp; <strong style="color:#15803D;">✓ Correct (${esc(m.correctOpt)}): ${esc(String(m.correctTxt).slice(0, 85))}</strong></div>
               </div>`).join('')}
             </div>
           </div>
           <div style="border-top:1px solid #CBD5E1;padding-top:8px;display:flex;justify-content:space-between;font-size:9.8px;color:#64748B;">
             <span>BSEB Class 12 Topper Studio · Mistake Correction Sheet</span>
             <span>${esc(formatHistTimePortal(entry))}</span>
           </div>
         </div>`
      : '';

    const scorecardPagesHtml = `
      <div class="preview-page">
        <div>
          <div style="border:2px solid #0F172A;border-radius:10px;padding:12px 14px;margin-bottom:12px;background:#F8FAFC;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <div style="font-size:10px;font-weight:900;letter-spacing:0.6px;color:#0F4C5C;">BSEB CLASS 12 TOPPER STUDIO — OFFICIAL PERFORMANCE SCORECARD</div>
              <span style="font-size:9.5px;font-weight:800;padding:2px 8px;border-radius:99px;background:#0F4C5C;color:#FFFFFF;">${esc(entry.modeLabel || 'CBT Exam')}</span>
            </div>
            <div style="font-size:17px;font-weight:900;margin-top:5px;color:#0F172A;">${esc(entry.title)}</div>
            <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:4px 12px;margin-top:8px;padding-top:8px;border-top:1px solid #CBD5E1;font-size:11px;color:#334155;">
              <span><strong>Student:</strong> ${esc(studentName)} (${esc(studentDistrict)})</span>
              <span><strong>Subject:</strong> ${esc(entry.subjectHindi)}</span>
              <span><strong>Attempted On:</strong> ${esc(formatHistTimePortal(entry))}</span>
              <span><strong>Total Duration:</strong> ${esc(durStr)} · <strong>Avg Speed:</strong> ${avgSecMcq > 0 ? avgSecMcq + 's / Q' : '—'}</span>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:12px;">
            <div style="border:1.5px solid #CBD5E1;border-radius:8px;padding:9px 8px;text-align:center;background:#FFFFFF;">
              <div style="font-size:9.5px;font-weight:800;color:#475569;text-transform:uppercase;">Final Score</div>
              <div style="font-size:18px;font-weight:900;color:#0F172A;margin-top:2px;">${formatHalfMarkPortal(totalEarned)}/${totalMax}</div>
              <div style="font-size:9.5px;font-weight:700;color:#64748B;margin-top:1px;">Marks Earned</div>
            </div>
            <div style="border:1.5px solid #CBD5E1;border-radius:8px;padding:9px 8px;text-align:center;background:#FFFFFF;">
              <div style="font-size:9.5px;font-weight:800;color:#475569;text-transform:uppercase;">Board Score %</div>
              <div style="font-size:18px;font-weight:900;color:${(entry.percentage || 0) >= 75 ? '#15803D' : ((entry.percentage || 0) >= 50 ? '#B45309' : '#DC2626')};margin-top:2px;">${entry.percentage || 0}%</div>
              <div style="font-size:9.5px;font-weight:800;color:#334155;margin-top:1px;">${esc(tier.label)}</div>
            </div>
            <div style="border:1.5px solid #CBD5E1;border-radius:8px;padding:9px 8px;text-align:center;background:#FFFFFF;">
              <div style="font-size:9.5px;font-weight:800;color:#475569;text-transform:uppercase;">Attempt Accuracy</div>
              <div style="font-size:18px;font-weight:900;color:#0F4C5C;margin-top:2px;">${accPct}%</div>
              <div style="font-size:9.5px;font-weight:700;color:#64748B;margin-top:1px;">${capStats.cC}/${Math.max(1, capStats.attemptedItems)} attempted</div>
            </div>
            <div style="border:1.5px solid #CBD5E1;border-radius:8px;padding:9px 8px;text-align:center;background:#FFFFFF;">
              <div style="font-size:9.5px;font-weight:800;color:#475569;text-transform:uppercase;">Exam Integrity</div>
              <div style="font-size:10.5px;font-weight:900;margin-top:4px;color:${switches === 0 ? '#15803D' : '#B91C1C'};line-height:1.25;">${esc(intTxt)}</div>
            </div>
          </div>

          <div style="border:1px solid #CBD5E1;border-radius:10px;padding:10px 12px;margin-bottom:12px;">
            <div style="font-size:11px;font-weight:800;color:#0F172A;letter-spacing:0.4px;margin-bottom:6px;">SECTION-WISE SCORE SUMMARY</div>
            <table style="width:100%;border-collapse:collapse;font-size:11px;">
              <thead>
                <tr style="background:#F1F5F9;">
                  <th style="border:1px solid #CBD5E1;padding:6px 8px;text-align:left;">Section</th>
                  <th style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">Attempted</th>
                  <th style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">Earned</th>
                  <th style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">Max Marks</th>
                  <th style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">Time</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style="border:1px solid #CBD5E1;padding:6px 8px;">Section A — Objective MCQ (1M)</td>
                  <td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${capStats.mcqAttempted} / ${capStats.mcqCap}${capStats.poolTotal > capStats.mcqCap ? ` (Pool ${capStats.poolTotal})` : ''}</td>
                  <td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${entry.mcqEarned || 0}</td>
                  <td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${entry.mcqMax || 0}</td>
                  <td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${formatDurationShortPortal(secT.A || 0)}</td>
                </tr>
                ${showSecB ? `<tr><td style="border:1px solid #CBD5E1;padding:6px 8px;">Section B — Short Answer (2M)</td><td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">—</td><td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${formatHalfMarkPortal(shortEarnedVal)}</td><td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${shortMaxVal}</td><td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${formatDurationShortPortal(secT.B || 0)}</td></tr>` : ''}
                ${showSecC ? `<tr><td style="border:1px solid #CBD5E1;padding:6px 8px;">Section C — Long Answer (5M)</td><td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">—</td><td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${formatHalfMarkPortal(longEarnedVal)}</td><td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${longMaxVal}</td><td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${formatDurationShortPortal(secT.C || 0)}</td></tr>` : ''}
                <tr style="font-weight:900;background:#F8FAFC;">
                  <td style="border:1px solid #CBD5E1;padding:6px 8px;">Total</td>
                  <td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${capStats.attemptedItems} / ${capStats.capTotal}</td>
                  <td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${formatHalfMarkPortal(totalEarned)}</td>
                  <td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${totalMax}</td>
                  <td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${esc(durStr)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div style="border:1px solid #CBD5E1;border-radius:10px;padding:10px 12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:800;color:#0F172A;margin-bottom:6px;">
              <span>RESPONSE &amp; ACCURACY RATIO (TARGET CAP: ${capStats.capTotal} Qs)</span>
              <span style="color:#475569;font-weight:700;">Attempted: ${capStats.attemptedItems}/${capStats.capTotal}</span>
            </div>
            <div style="height:12px;border-radius:99px;overflow:hidden;display:flex;background:#E2E8F0;margin-bottom:7px;">
              <div style="width:${pOk}%;background:#10B981;"></div>
              <div style="width:${pBad}%;background:#EF4444;"></div>
              <div style="width:${pLeft}%;background:#94A3B8;"></div>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:14px;font-size:10.8px;font-weight:700;">
              <span style="color:#15803D;">● Correct: ${capStats.cC} (${pOk}%)</span>
              <span style="color:#DC2626;">● Wrong: ${capStats.wC} (${pBad}%)</span>
              <span style="color:#475569;">● Remaining of Cap: ${capStats.capLeft} (${pLeft}%)${capStats.poolTotal > capStats.capTotal ? ` · Optional Pool: ${capStats.poolTotal}` : ''}</span>
            </div>
          </div>

          ${chapterCardHtml}
          ${mistakesHtmlPage1}
        </div>

        <div style="border-top:1px solid #CBD5E1;padding-top:8px;margin-top:12px;display:flex;justify-content:space-between;align-items:center;font-size:9.8px;color:#64748B;">
          <span>BSEB Class 12 Topper Studio · Official Performance Scorecard</span>
          <span>Target 2027 · ${page2Html ? 'Page 1 of 2' : 'Page 1 of 1'} · Verified Offline</span>
        </div>
      </div>
      ${page2Html}
    `;

    const docHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(entry.title)}</title><style>
      @page{size:A4 portrait;margin:0;}
      *{box-sizing:border-box;}
      body{font-family:system-ui,-apple-system,sans-serif;background:#fff;color:#0f172a;margin:0;padding:0;line-height:1.42;}
      .preview-page{width:210mm;min-height:296.5mm;padding:13mm 14mm;background:#fff;display:flex;flex-direction:column;justify-content:space-between;page-break-after:always;}
      .preview-page:last-child{page-break-after:auto;}
    </style></head><body>${scorecardPagesHtml}</body></html>`;
    const fileName = `BSEB_Scorecard_${entry.subjectId}_${entry.date || 'report'}.pdf`;
    if (window.AndroidBridge && typeof window.AndroidBridge.saveSilentPdf === 'function') {
      window.AndroidBridge.saveSilentPdf(docHtml, fileName);
      triggerCompletionPop(t('📥 Saving A4 Scorecard PDF…', '📥 A4 स्कोरकार्ड PDF सहेजा जा रहा है…'));
    } else {
      let printHost = document.getElementById('portalPrintHost');
      if (!printHost) {
        printHost = document.createElement('div');
        printHost.id = 'portalPrintHost';
        document.body.appendChild(printHost);
      }
      printHost.innerHTML = `<style>#portalPrintHost .preview-page{width:210mm;min-height:296.5mm;padding:13mm 14mm;background:#fff;color:#0f172a;display:flex;flex-direction:column;justify-content:space-between;box-sizing:border-box;}</style>${scorecardPagesHtml}`;
      document.body.classList.add('printing-portal-pdf');
      const cleanupPrint = () => {
        document.body.classList.remove('printing-portal-pdf');
        window.removeEventListener('afterprint', cleanupPrint);
      };
      window.addEventListener('afterprint', cleanupPrint);
      setTimeout(() => {
        if (window.AndroidBridge && typeof window.AndroidBridge.exportPdfReport === 'function') {
          window.AndroidBridge.exportPdfReport(`BSEB_Saarthi_Scorecard_${entry.subjectId}`);
        } else {
          window.print();
        }
        setTimeout(cleanupPrint, 1200);
      }, 80);
    }
  }

  function renderPortalFeatureOverlays() {
    const host = ensurePortalOverlayRoot();
    let html = '';

    // 1. Pre-Exam Protection & Lock Shield Dialog (hidden during Quick Revision)
    if (MODE !== 'revision' && (pendingExamPortal || pendingSprintPortal)) {
      const s = pendingExamPortal;
      const sp = pendingSprintPortal;
      const env = examEnvPortal;
      const examTitle = s ? s.title : sp.title;

      const mcqCount = s ? (s.mcqs ? s.mcqs.length : 0) : 10;
      const shortCount = s ? (s.shortQuestions ? s.shortQuestions.length : 0) : 0;
      const longCount = s ? (s.longQuestions ? s.longQuestions.length : 0) : 0;
      const totalQ = mcqCount + shortCount + longCount;
      const mcqCap = s ? Math.min(mcqCount, Math.max(1, s.mcqChoiceCap || mcqCount)) : 10;
      const shortCap = s ? Math.min(shortCount, Math.max(0, s.shortChoiceCap || shortCount)) : 0;
      const longCap = s ? Math.min(longCount, Math.max(0, s.longChoiceCap || longCount)) : 0;
      const totalMarks = mcqCap * 1 + shortCap * 2 + longCap * 5;

      const durLbl = s
        ? (s.durationMinutes > 0
          ? (s.durationMinutes >= 60
            ? `${Math.floor(s.durationMinutes / 60)}h ${s.durationMinutes % 60 ? `${s.durationMinutes % 60}m` : ''}`.trim()
            : `${s.durationMinutes} min`)
          : t('Untimed', 'असीमित'))
        : '5 min';
      const markingLbl = t(`${totalMarks} Marks · No -ve`, `${totalMarks} अंक · कोई -ve नहीं`);

      const sectionPartsEn = [];
      const sectionPartsHi = [];
      if (mcqCount > 0) {
        sectionPartsEn.push(mcqCap < mcqCount ? `Section A: any <strong>${mcqCap} of ${mcqCount} MCQs</strong> (1M)` : `Section A: <strong>${mcqCount} MCQs</strong> (1M)`);
        sectionPartsHi.push(mcqCap < mcqCount ? `खंड A: <strong>${mcqCount} में से कोई ${mcqCap} MCQ</strong> (1M)` : `खंड A: <strong>${mcqCount} MCQ</strong> (1M)`);
      }
      if (shortCount > 0) {
        sectionPartsEn.push(shortCap < shortCount ? `Section B: any <strong>${shortCap} of ${shortCount} Short</strong> (2M)` : `Section B: <strong>${shortCount} Short</strong> (2M)`);
        sectionPartsHi.push(shortCap < shortCount ? `खंड B: <strong>${shortCount} में से ${shortCap} लघु</strong> (2M)` : `खंड B: <strong>${shortCount} लघु</strong> (2M)`);
      }
      if (longCount > 0) {
        sectionPartsEn.push(longCap < longCount ? `Section C: any <strong>${longCap} of ${longCount} Long</strong> (5M)` : `Section C: <strong>${longCount} Long</strong> (5M)`);
        sectionPartsHi.push(longCap < longCount ? `खंड C: <strong>${longCount} में से ${longCap} दीर्घ</strong> (5M)` : `खंड C: <strong>${longCount} दीर्घ</strong> (5M)`);
      }
      const patternCopy = t(
        `${sectionPartsEn.join(' · ')}. Attempt caps are strictly enforced with zero negative marking.`,
        `${sectionPartsHi.join(' · ')}। प्रश्न सीमा सख्ती से लागू रहेगी और कोई ऋणात्मक अंकन नहीं है।`
      );

      const readyLbl = t('✓ Ready', '✓ तैयार');
      const tapLbl = t('Tap to Set', 'सेट करें');

      const offlineReady = !env.isOnline;
      const dndReady = env.dndActive || (examLockDndPortal && (env.dndGranted || !env.isNativeAndroid));
      const pinReady = env.screenPinned || examLockPinningPortal;
      const immReady = env.fullscreenActive || examLockImmersivePortal;
      const ackChecked = examInstructionsAckPortal;

      const shieldSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>';
      const wifiOffSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="2" y1="2" x2="22" y2="22"/><path d="M8.5 16.5a5 5 0 0 1 7 0"/><path d="M2 8.82a15 15 0 0 1 4.17-2.65"/><path d="M10.66 5c4.01-.36 8.14.9 11.34 3.76"/><path d="M16.85 11.25a10 10 0 0 1 2.22 1.68"/><path d="M5 13a10 10 0 0 1 5.24-2.76"/><line x1="12" y1="20" x2="12.01" y2="20"/></svg>';
      const bellOffSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.7 3A6 6 0 0 1 18 8a21.3 21.3 0 0 0 .6 5"/><path d="M17 17H3s3-2 3-9a4.67 4.67 0 0 1 .3-1.7"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><line x1="2" y1="2" x2="22" y2="22"/></svg>';
      const lockSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>';
      const screenSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>';
      const clipboardSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="2" width="8" height="4" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M9 12h6"/><path d="M9 16h6"/></svg>';

      html += `
        <div class="exam-precheck-backdrop" id="portalPreExamBackdrop" role="dialog" aria-modal="true" aria-label="${t('Exam Protection & Lock Shield', 'परीक्षा सुरक्षा व लॉक शील्ड')}">
          <div class="exam-precheck-sheet">
            <div class="precheck-header">
              <div class="precheck-shield-badge" aria-hidden="true">${shieldSvg}</div>
              <div class="precheck-header-copy">
                <h2 class="precheck-title">${t('Exam Protection & Lock Shield', 'परीक्षा सुरक्षा व लॉक शील्ड')}</h2>
                <p class="precheck-subtitle">${esc(examTitle)}</p>
              </div>
              <button type="button" class="precheck-close-btn" id="btnPortalClosePreExam" aria-label="${t('Close', 'बंद करें')}">✕</button>
            </div>

            <div class="precheck-blueprint-strip" aria-label="${t('Exam Blueprint', 'परीक्षा रूपरेखा')}">
              <div class="precheck-bp-pill">
                <span class="precheck-bp-lbl">${t('Total Questions', 'कुल प्रश्न')}</span>
                <span class="precheck-bp-val">${totalQ} ${t('Qs', 'प्रश्न')}</span>
              </div>
              <div class="precheck-bp-pill">
                <span class="precheck-bp-lbl">${t('Duration', 'अवधि')}</span>
                <span class="precheck-bp-val">${durLbl}</span>
              </div>
              <div class="precheck-bp-pill">
                <span class="precheck-bp-lbl">${t('Marking Scheme', 'अंकन योजना')}</span>
                <span class="precheck-bp-val">${markingLbl}</span>
              </div>
            </div>

            <div class="precheck-body">
              <div class="precheck-grid-2x2" role="group" aria-label="${t('Protection Controls', 'सुरक्षा नियंत्रण')}">
                <button type="button" class="precheck-tile-btn ${offlineReady ? 'is-ready' : 'is-pending'}" id="btnPortalTileOffline">
                  <div class="precheck-tile-top">
                    <span class="precheck-tile-ico-badge ${offlineReady ? 'ready' : 'pending'}">${wifiOffSvg}</span>
                    <span class="precheck-tile-state ${offlineReady ? 'ready' : 'pending'}">${offlineReady ? readyLbl : tapLbl}</span>
                  </div>
                  <div class="precheck-tile-title">${t('Offline Mode', 'ऑफ़लाइन मोड')}</div>
                  <div class="precheck-tile-meta">${offlineReady ? t('Airplane / Offline', 'ऑफ़लाइन सुरक्षित') : t('Pause Wi-Fi & Data', 'इंटरनेट बंद करें')}</div>
                </button>

                <button type="button" class="precheck-tile-btn ${dndReady ? 'is-ready' : 'is-pending'}" id="btnPortalTileDnd">
                  <div class="precheck-tile-top">
                    <span class="precheck-tile-ico-badge ${dndReady ? 'ready' : 'pending'}">${bellOffSvg}</span>
                    <span class="precheck-tile-state ${dndReady ? 'ready' : 'pending'}">${dndReady ? readyLbl : tapLbl}</span>
                  </div>
                  <div class="precheck-tile-title">${t('Mute Alerts (DND)', 'अलर्ट म्यूट (DND)')}</div>
                  <div class="precheck-tile-meta">${dndReady ? t('Do Not Disturb On', 'DND सक्रिय') : t('Silence Popups', 'नोटिफिकेशन रोकें')}</div>
                </button>

                <button type="button" class="precheck-tile-btn ${pinReady ? 'is-ready' : 'is-pending'}" id="btnPortalTilePin">
                  <div class="precheck-tile-top">
                    <span class="precheck-tile-ico-badge ${pinReady ? 'ready' : 'pending'}">${lockSvg}</span>
                    <span class="precheck-tile-state ${pinReady ? 'ready' : 'pending'}">${pinReady ? readyLbl : tapLbl}</span>
                  </div>
                  <div class="precheck-tile-title">${t('App Screen Pin', 'ऐप स्क्रीन पिन')}</div>
                  <div class="precheck-tile-meta">${pinReady ? t('Screen Lock Armed', 'स्क्रीन लॉक तैयार') : t('Lock to Exam App', 'ऐप लॉक चालू करें')}</div>
                </button>

                <button type="button" class="precheck-tile-btn ${immReady ? 'is-ready' : 'is-pending'}" id="btnPortalTileImmersive">
                  <div class="precheck-tile-top">
                    <span class="precheck-tile-ico-badge ${immReady ? 'ready' : 'pending'}">${screenSvg}</span>
                    <span class="precheck-tile-state ${immReady ? 'ready' : 'pending'}">${immReady ? readyLbl : tapLbl}</span>
                  </div>
                  <div class="precheck-tile-title">${t('Immersive View', 'फ़ुलस्क्रीन व्यू')}</div>
                  <div class="precheck-tile-meta">${immReady ? t('System Bars Hidden', 'सिस्टम बार छिपे') : t('Hide Status & Nav', 'बार छिपाएँ')}</div>
                </button>
              </div>

              ${examOfflineHelpPortal ? `<div class="precheck-web-guide"><span>${t('Swipe down your status bar to enable Airplane Mode or turn off Wi-Fi/Data. Exams work 100% offline.', 'स्टेटस बार नीचे खींचकर एयरप्लेन मोड या Wi-Fi/डेटा बंद करें। सभी परीक्षाएँ 100% ऑफ़लाइन चलती हैं।')}</span><button type="button" class="precheck-recheck-link" id="btnPortalRecheckNet">↻ ${t('Recheck', 'पुनः जांचें')}</button></div>` : ''}

              <div class="precheck-instructions-card" role="region" aria-label="${t('Official CBT Exam Instructions', 'आधिकारिक CBT परीक्षा निर्देश')}">
                <div class="precheck-instructions-head">
                  <span class="precheck-instructions-title">${clipboardSvg}<span>${t('Exam Mode Instructions', 'परीक्षा मोड निर्देश')}</span></span>
                  <span class="precheck-instructions-hint">${t('Official CBT Rules', 'आधिकारिक CBT नियम')}</span>
                </div>
                <div class="precheck-instructions-scroll">
                  <div class="precheck-rule-row">
                    <span class="precheck-rule-num">1</span>
                    <div class="precheck-rule-copy"><strong>${t('BSEB Pattern & Attempt Cap:', 'BSEB पैटर्न व प्रश्न सीमा:')}</strong> ${patternCopy}</div>
                  </div>
                  <div class="precheck-rule-row">
                    <span class="precheck-rule-num">2</span>
                    <div class="precheck-rule-copy">
                      <strong>${t('CBT Palette Color Guide:', 'CBT पैलेट रंग मार्गदर्शिका:')}</strong>
                      <div class="precheck-palette-guide">
                        <span class="precheck-pal-item"><span class="precheck-pal-dot not-visited"></span>${t('Not Visited', 'अदेखा')}</span>
                        <span class="precheck-pal-item"><span class="precheck-pal-dot unanswered"></span>${t('Unanswered', 'अनुत्तरित')}</span>
                        <span class="precheck-pal-item"><span class="precheck-pal-dot answered"></span>${t('Answered', 'उत्तरित')}</span>
                        <span class="precheck-pal-item"><span class="precheck-pal-dot marked"></span>${t('Marked for Review', 'समीक्षा हेतु')}</span>
                      </div>
                    </div>
                  </div>
                  <div class="precheck-rule-row">
                    <span class="precheck-rule-num">3</span>
                    <div class="precheck-rule-copy"><strong>${t('Subjective Input & AI Grading:', 'सब्जेक्टिव उत्तर व AI मूल्यांकन:')}</strong> ${t('2M/5M answers accept <strong>Photo Scan (OCR)</strong>, <strong>Voice Dictation</strong>, or <strong>Text</strong>. Automated AI evaluation & full analytics appear immediately upon submission.', '2M/5M उत्तरों में <strong>फ़ोटो स्कैन (OCR)</strong>, <strong>वॉइस डिक्टेशन</strong> या <strong>टेक्स्ट</strong> लिखें। सबमिट करते ही स्वचालित AI मूल्यांकन व संपूर्ण विश्लेषण दिखेगा।')}</div>
                  </div>
                  <div class="precheck-rule-row">
                    <span class="precheck-rule-num">4</span>
                    <div class="precheck-rule-copy"><strong>${t('Anti-Cheat Integrity Rule:', 'एंटी-चीट अखंडता नियम:')}</strong> ${t('Screenshots & screen recording are blocked. Leaving the exam screen or opening other apps logs a focus warning and <strong>auto-submits on the 3rd switch</strong>.', 'स्क्रीनशॉट व स्क्रीन रिकॉर्डिंग ब्लॉक रहेंगे। परीक्षा स्क्रीन छोड़ने या अन्य ऐप खोलने पर चेतावनी दर्ज होगी और <strong>तीसरी बार ऐप बदलने पर परीक्षा स्वतः सबमिट</strong> हो जाएगी।')}</div>
                  </div>
                </div>
              </div>
            </div>

            <div class="precheck-footer">
              <label class="precheck-ack-row ${ackChecked ? 'is-checked' : ''}" for="chkPortalPreExamAck">
                <input type="checkbox" class="precheck-ack-input" id="chkPortalPreExamAck" ${ackChecked ? 'checked' : ''} />
                <span>${t('I have read the exam instructions', 'मैंने परीक्षा के सभी निर्देश पढ़ लिए हैं')}</span>
              </label>
              <button type="button" class="precheck-primary-cta" id="btnPortalStartLocked" ${ackChecked ? '' : 'disabled'}>${shieldSvg}<span>${t('Enable Protections & Start Exam', 'सुरक्षा सक्रिय करें व परीक्षा शुरू करें')}</span></button>
              <button type="button" class="precheck-secondary-text-btn" id="btnPortalStartWithoutLock" ${ackChecked ? '' : 'disabled'}>${t('Start Without Lock', 'बिना लॉक शुरू करें')}</button>
            </div>
          </div>
        </div>
      `;
    }

    // 2. Test History & Performance Analytics Fullscreen Single-Page View
    if (testHistoryHubOpenPortal) {
      const allHist = analytics.history || [];
      const reviewing = reviewingHistoryIdPortal ? allHist.find(h => h.id === reviewingHistoryIdPortal) : null;
      const subs = loadSubjectsIndex();
      const chips = [{ id: 'all', label: t('All', 'सभी') }].concat(subs.map(s => ({ id: s.id, label: s.id === 'mathematics' ? 'Maths' : s.nameEnglish })));
      const filteredHist = allHist
        .filter(h => testHistorySubFilterPortal === 'all' || h.subjectId === testHistorySubFilterPortal)
        .slice()
        .sort((a, b) => {
          if (testHistorySortPortal === 'highest') return (b.percentage || 0) - (a.percentage || 0);
          if (testHistorySortPortal === 'review') return (a.percentage || 0) - (b.percentage || 0);
          const ta = a.timestampIso ? Date.parse(a.timestampIso) : (Date.parse(a.date || '') || 0);
          const tb = b.timestampIso ? Date.parse(b.timestampIso) : (Date.parse(b.date || '') || 0);
          return tb - ta;
        });

      let bodyHtml = '';
      if (reviewing) {
        const snap = reviewing.reviewSnapshot;
        const isUr = reviewing.subjectId === 'urdu';
        const useEn = useEnglishFor(reviewing.subjectId);
        const labels = isUr ? ['الف', 'ب', 'ج', 'د'] : ['A', 'B', 'C', 'D'];
        const tier = scoreTierPortal(reviewing.percentage || 0);
        const earned = reviewing.totalEarned != null ? reviewing.totalEarned : Math.round(((reviewing.mcqEarned || 0) + (reviewing.subjEarned || 0)) * 2) / 2;
        const maxM = reviewing.totalMax != null ? reviewing.totalMax : Math.max(1, (reviewing.mcqMax || 0) + (reviewing.subjMax || 0));
        const cards = [];
        if (snap) {
          (snap.mcqs || []).forEach((m, idx) => {
            const picked = snap.mcqAnswers ? snap.mcqAnswers[idx] : undefined;
            const ans = picked !== undefined && picked !== null;
            const ok = ans && Number(picked) === Number(m.correctIndex);
            const bad = ans && Number(picked) !== Number(m.correctIndex);
            if (historyReviewFilterPortal === 'wrong' && !bad) return;
            if (historyReviewFilterPortal === 'correct' && !ok) return;
            if (historyReviewFilterPortal === 'subjective') return;
            if (historyReviewFilterPortal === 'unattempted' && ans) return;
            const opts = mcqOptionsList(m, useEn);
            const expl = mcqExplanationText(m, useEn);
            cards.push(`<div class="cbt-review-q-card ${isUr ? 'rtl-urdu' : ''}" ${isUr ? 'dir="rtl" lang="ur"' : ''}>
              <div style="font-size:11.4px;font-weight:800;margin-bottom:4px;direction:ltr;">Sec A · Q${idx + 1} · <span style="color:${ok ? '#059669' : (bad ? '#dc2626' : 'var(--muted)')};">${ok ? '✓ +1' : (bad ? '✗ 0' : '○ Skipped')}</span></div>
              <div class="q-head">${escMath(mcqQuestionText(m, useEn))}</div>
              ${opts.map((opt, oi) => `<div class="cbt-review-opt ${oi === Number(m.correctIndex) ? 'is-correct' : (ans && Number(picked) === oi ? 'is-wrong' : '')}"><strong>(${labels[oi] || oi})</strong><span>${escMath(opt)}</span></div>`).join('')}
              <div class="explain-box"><strong>${t('Correct:', 'सही:')} (${labels[m.correctIndex] || 'A'})</strong> ${expl ? '— ' + escMath(expl) : ''}</div>
            </div>`);
          });
          ['short', 'long'].forEach(kind => {
            const list = kind === 'short' ? (snap.shortQuestions || []) : (snap.longQuestions || []);
            const drafts = kind === 'short' ? (snap.shortDrafts || {}) : (snap.longDrafts || {});
            const scores = kind === 'short' ? (snap.shortScores || {}) : (snap.longScores || {});
            const maxMarks = kind === 'short' ? 2 : 5;
            list.forEach((q, idx) => {
              const dr = String(drafts[idx] || '').trim();
              const att = dr.length > 0 || scores[idx] !== undefined;
              const sc = typeof scores[idx] === 'number' ? scores[idx] : 0;
              const p = Math.round((sc / maxMarks) * 100);
              if (historyReviewFilterPortal === 'wrong' && !(att && p < 60)) return;
              if (historyReviewFilterPortal === 'correct' && !(att && p >= 60)) return;
              if (historyReviewFilterPortal === 'unattempted' && att) return;
              const aiDet = snap.autoGradeDetails ? snap.autoGradeDetails[`${kind}_${idx}`] : null;
              const pts = subjPointsList(q, useEn);
              cards.push(`<div class="cbt-review-q-card ${isUr ? 'rtl-urdu' : ''}" ${isUr ? 'dir="rtl" lang="ur"' : ''}>
                <div style="font-size:11.4px;font-weight:800;margin-bottom:4px;direction:ltr;">${kind === 'short' ? 'Sec B (2M)' : 'Sec C (5M)'} · Q${idx + 1} · ${att ? `${formatHalfMarkPortal(sc)}/${maxMarks} (${p}%)` : '○ Skipped'}</div>
                <div class="q-head">${escMath(subjQuestionText(q, useEn))}</div>
                ${dr ? `<div style="margin:6px 0;padding:8px 10px;border-radius:8px;border:1px solid var(--border);background:var(--bg);font-size:12.2px;"><strong>${t('Your Answer:', 'आपका उत्तर:')}</strong> ${esc(dr)}</div>` : ''}
                ${aiDet ? `<div style="margin:6px 0;padding:8px 10px;border-radius:8px;background:var(--brand-soft);font-size:12px;"><strong style="display:inline-flex;align-items:center;gap:5px;"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 2.4L14.42 9.08L21.1 11.5L14.42 13.92L12 20.6L9.58 13.92L2.9 11.5L9.58 9.08L12 2.4Z" fill="currentColor"/><path d="M18.9 3.4L19.78 5.62L22 6.5L19.78 7.38L18.9 9.6L18.02 7.38L15.8 6.5L18.02 5.62L18.9 3.4Z" fill="currentColor" opacity="0.88"/></svg> ${esc(aiDet.engine || 'AI Evaluator')}:</strong> ${esc(aiDet.feedback || '')}</div>` : ''}
                <div class="rubric-box"><ul class="rubric-points">${pts.map(pt => `<li>${escMath(pt)}</li>`).join('')}</ul></div>
              </div>`);
            });
          });
        }
        bodyHtml = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm" id="btnPortalBackHistList" style="min-height:40px;">‹ ${t('All Attempts', 'सभी टेस्ट')}</button>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm" data-pth-retry="${esc(reviewing.id)}" style="min-height:40px;">🔁 ${t('Retry Mistakes', 'गलत दोहराएँ')}</button>
              <button type="button" class="btn btn-primary btn-sm" data-pth-pdf="${esc(reviewing.id)}" style="min-height:40px;">📥 ${t('Export PDF', 'PDF एक्सपोर्ट')}</button>
            </div>
          </div>
          <div class="th-attempt-card">
            <div class="th-attempt-top">
              <div class="th-attempt-info"><div class="th-attempt-title">${esc(reviewing.title)}</div><div class="th-attempt-meta"><span>${esc(reviewing.subjectHindi)}</span><span>·</span><span>${esc(formatHistTimePortal(reviewing))}</span></div></div>
              <div class="th-score-chip ${tier.cls}"><span class="th-score-val">${formatHalfMarkPortal(earned)}/${maxM} (${reviewing.percentage || 0}%)</span><span class="th-score-lbl">${tier.label}</span></div>
            </div>
          </div>
          ${snap ? `<div class="th-filter-row">${['all', 'wrong', 'correct', 'subjective', 'unattempted'].map(f => `<button type="button" class="th-seg-btn ${historyReviewFilterPortal === f ? 'active' : ''}" data-pth-rev-f="${f}">${f === 'all' ? t('All', 'सभी') : f === 'wrong' ? t('Wrong', 'गलत') : f === 'correct' ? t('Correct', 'सही') : f === 'subjective' ? '2M/5M' : t('Skipped', 'छोड़े')}</button>`).join('')}</div>${cards.length ? cards.join('') : `<div class="th-empty-box">${t('No questions match this filter.', 'इस फ़िल्टर के लिए कोई प्रश्न नहीं।')}</div>`}` : `<div class="th-empty-box">${t('Summary saved for this older attempt. Newly submitted tests include full Q-by-Q review & AI remarks.', 'इस पुराने प्रयास का सारांश सहेजा गया है। नए टेस्ट में पूरा समाधान समीक्षा सहित मिलता है।')}</div>`}
        `;
      } else if (testHistoryTabPortal === 'history') {
        bodyHtml = `
          <div style="display:flex;flex-direction:column;gap:8px;">
            <div class="th-filter-row">${chips.map(c => `<button type="button" class="th-seg-btn ${testHistorySubFilterPortal === c.id ? 'active' : ''}" data-pth-sub="${esc(c.id)}">${esc(c.label)}</button>`).join('')}</div>
            <div class="th-sort-row">
              <span style="font-size:11.6px;font-weight:800;color:var(--muted);flex-shrink:0;">${t('Sort:', 'क्रम:')}</span>
              <button type="button" class="th-seg-btn ${testHistorySortPortal === 'latest' ? 'active' : ''}" data-pth-sort="latest">${t('Latest', 'नवीनतम')}</button>
              <button type="button" class="th-seg-btn ${testHistorySortPortal === 'highest' ? 'active' : ''}" data-pth-sort="highest">${t('Highest Score', 'सर्वोच्च')}</button>
              <button type="button" class="th-seg-btn ${testHistorySortPortal === 'review' ? 'active' : ''}" data-pth-sort="review">${t('Needs Review', 'सुधार आवश्यक')}</button>
            </div>
          </div>
          ${filteredHist.length === 0 ? `<div class="th-empty-box"><div style="font-size:28px;">📝</div><div style="font-weight:800;margin-top:6px;font-size:15px;">${t('No completed tests yet', 'अभी कोई टेस्ट पूरा नहीं हुआ')}</div><div style="font-size:12.4px;color:var(--muted);margin-top:4px;line-height:1.5;">${t('Finish any test to unlock solution review, wrong-question retry & PDF scorecards.', 'उत्तर समीक्षा, गलत प्रश्न अभ्यास व PDF स्कोरकार्ड के लिए कोई भी टेस्ट पूरा करें।')}</div></div>` : `<div class="th-attempt-list">` + filteredHist.map(item => {
            const tier = scoreTierPortal(item.percentage || 0);
            const earned = item.totalEarned != null ? item.totalEarned : Math.round(((item.mcqEarned || 0) + (item.subjEarned || 0)) * 2) / 2;
            const maxM = item.totalMax != null ? item.totalMax : Math.max(1, (item.mcqMax || 0) + (item.subjMax || 0));
            const dur = item.durationSec ? formatDurationShortPortal(item.durationSec) : '—';
            const capStats = computeEntryCapStatsPortal(item);
            const sw = item.focusSwitches || 0;
            const intTxt = sw === 0 && !item.autoSubmittedByProctor ? (item.wasOffline ? t('🔒 Verified Offline · 0 Switches', '🔒 ऑफ़लाइन सत्यापित · 0 स्विच') : t('🔒 Verified · 0 Switches', '🔒 सत्यापित · 0 स्विच')) : (item.autoSubmittedByProctor ? `🚨 Auto-Submitted (${sw}/3)` : `⚠️ ${sw} Switches`);
            const poolNote = capStats.poolTotal > capStats.capTotal ? ` (${capStats.attemptedItems}/${capStats.capTotal})` : '';
            return `<article class="th-attempt-card">
              <div class="th-attempt-top">
                <div class="th-attempt-info">
                  <div class="th-attempt-title">${esc(item.title)}</div>
                  <div class="th-attempt-meta"><span>${esc(item.subjectHindi)}</span>${item.modeLabel ? `<span>·</span><span>${esc(item.modeLabel)}</span>` : ''}<span>·</span><span>${esc(formatHistTimePortal(item))}</span><span>·</span><span>⏱ ${esc(dur)}</span></div>
                </div>
                <div class="th-score-chip ${tier.cls}"><span class="th-score-val">${item.percentage || 0}%</span><span class="th-score-lbl">${formatHalfMarkPortal(earned)}/${maxM} · ${tier.label}</span></div>
              </div>
              <div class="th-attempt-stats">
                <span style="color:#059669;">✓ ${capStats.cC} ${t('Correct', 'सही')}</span>
                <span style="color:var(--border);">·</span>
                <span style="color:#dc2626;">✗ ${capStats.wC} ${t('Wrong', 'गलत')}</span>
                <span style="color:var(--border);">·</span>
                <span style="color:var(--muted);">○ ${capStats.capLeft} ${t('Left', 'शेष')}${poolNote}</span>
                <span style="color:var(--border);">·</span>
                <span style="color:${sw === 0 ? '#059669' : '#b45309'};">${intTxt}</span>
              </div>
              <div class="th-attempt-actions">
                <button type="button" class="btn btn-sm th-act-btn" data-pth-review="${esc(item.id)}">🔍 ${t('Review Solutions', 'उत्तर समीक्षा')}</button>
                <button type="button" class="btn btn-sm th-act-btn" data-pth-retry="${esc(item.id)}">🔁 ${t('Retry Mistakes', 'गलत दोहराएँ')}</button>
                <button type="button" class="btn btn-sm th-act-btn" data-pth-pdf="${esc(item.id)}">📥 ${t('Export PDF', 'PDF एक्सपोर्ट')}</button>
              </div>
            </article>`;
          }).join('') + `</div>`}
        `;
      } else {
        // Unified Performance Analytics View
        const totalT = allHist.length;
        const overallAcc = totalT ? Math.round(allHist.reduce((s, h) => s + (h.accuracyPct != null ? h.accuracyPct : (h.percentage || 0)), 0) / totalT) : 0;
        const bestSc = totalT ? Math.max.apply(null, allHist.map(h => h.percentage || 0)) : 0;
        let totSec = 0, totQ = 0, cAll = 0, wAll = 0, skAll = 0, mcqT = 0, mcqQ = 0, subT = 0, subQ = 0;
        allHist.forEach(h => {
          const cs = computeEntryCapStatsPortal(h);
          totSec += h.durationSec || 0;
          totQ += Math.max(0, cs.attemptedItems || cs.capTotal || 0);
          cAll += cs.cC;
          wAll += cs.wC;
          skAll += cs.capLeft;
          if (h.sectionTimeSec) {
            mcqT += h.sectionTimeSec.A || 0;
            mcqQ += cs.mcqAttempted;
            subT += (h.sectionTimeSec.B || 0) + (h.sectionTimeSec.C || 0);
            const snapSubjAtt = h.reviewSnapshot
              ? (Object.values(h.reviewSnapshot.shortDrafts || {}).filter(v => String(v || '').trim().length > 0).length +
                 Object.values(h.reviewSnapshot.longDrafts || {}).filter(v => String(v || '').trim().length > 0).length)
              : (Math.round((h.shortMax || 0) / 2) + Math.round((h.longMax || 0) / 5));
            subQ += Math.max(0, snapSubjAtt);
          }
        });
        const avgQ = totQ > 0 && totSec > 0 ? Math.round(totSec / totQ) : 0;
        const avgMcq = mcqQ > 0 && mcqT > 0 ? Math.round(mcqT / mcqQ) : 0;
        const avgSub = subQ > 0 && subT > 0 ? Math.round(subT / subQ) : 0;
        const dTot = Math.max(1, cAll + wAll + skAll);
        const pOk = Math.round((cAll / dTot) * 100), pBad = Math.round((wAll / dTot) * 100), pSk = Math.max(0, 100 - pOk - pBad);
        const subRows = subs.map(s => {
          const items = allHist.filter(h => h.subjectId === s.id);
          const st = (analytics.subjectStats || {})[s.id];
          const att = items.length || (st ? st.attempts : 0);
          const avg = items.length ? Math.round(items.reduce((a, b) => a + (b.percentage || 0), 0) / items.length) : Math.round(st ? st.avgPct : 0);
          return { sub: s, att, avg };
        }).filter(r => r.att > 0).sort((a, b) => b.avg - a.avg);
        const weakRows = Object.values(analytics.chapterStats || {})
          .filter(st => st.total > 0 && isSubjectEnabled(st.subjectId))
          .map(st => Object.assign({}, st, { pct: Math.round((st.correct / Math.max(1, st.total)) * 100) }))
          .sort((a, b) => a.pct - b.pct)
          .slice(0, 6);

        bodyHtml = `
          <div class="th-kpi-grid">
            <div class="th-kpi-card"><div class="th-kpi-label">${t('Tests Taken', 'कुल टेस्ट')}</div><div class="th-kpi-val">${totalT}</div></div>
            <div class="th-kpi-card"><div class="th-kpi-label">${t('Accuracy', 'सटीकता')}</div><div class="th-kpi-val">${overallAcc}%</div></div>
            <div class="th-kpi-card"><div class="th-kpi-label">${t('Avg Time/Q', 'औसत समय')}</div><div class="th-kpi-val">${avgQ > 0 ? avgQ + 's' : '—'}</div></div>
            <div class="th-kpi-card"><div class="th-kpi-label">${t('Best Score', 'सर्वोच्च')}</div><div class="th-kpi-val">${bestSc}%</div></div>
          </div>
          <section class="th-section-card">
            <div class="th-sec-head"><strong>📈 ${t('Score Trend (Recent Tests)', 'स्कोर ट्रेंड')}</strong><span style="font-size:11.6px;color:var(--muted);">${t('Target: 80%+', 'लक्ष्य: 80%+')}</span></div>
            ${totalT > 0 ? renderScoreTrendSvgPortal(allHist) : `<div style="font-size:12.4px;color:var(--muted);">${t('Complete your first test to see your score progression.', 'स्कोर ट्रेंड देखने के लिए पहला टेस्ट दें।')}</div>`}
          </section>
          <div class="th-analytics-cols">
            <section class="th-section-card">
              <div class="th-sec-head"><strong>📚 ${t('Subject Accuracy', 'विषय-वार सटीकता')}</strong></div>
              ${subRows.length ? subRows.map(r => { const tm = scoreTierPortal(r.avg); return `<div><div class="th-mastery-head"><strong>${esc(r.sub.nameHindi)} (${esc(r.sub.nameEnglish)})</strong><span>${r.avg}% · ${r.att} ${t('tests', 'टेस्ट')}</span></div><div class="th-bar-track"><div class="th-bar-fill ${tm.cls}" style="width:${r.avg}%;"></div></div></div>`; }).join('') : `<div style="font-size:12.4px;color:var(--muted);">${t('Subject accuracy bars appear once you complete a test.', 'टेस्ट पूरा करने पर विषय-वार प्रगति दिखेगी।')}</div>`}
            </section>
            <section class="th-section-card">
              <div class="th-sec-head"><strong>⚡ ${t('Time & Error Breakdown', 'समय व त्रुटि विश्लेषण')}</strong></div>
              <div class="th-ratio-bar"><div class="th-ratio-seg ok" style="width:${pOk}%;"></div><div class="th-ratio-seg bad" style="width:${pBad}%;"></div><div class="th-ratio-seg skip" style="width:${pSk}%;"></div></div>
              <div style="display:flex;flex-wrap:wrap;gap:8px 12px;font-size:11.8px;font-weight:700;">
                <span style="color:#059669;">● ${t('Correct', 'सही')}: ${cAll} (${pOk}%)</span>
                <span style="color:#dc2626;">● ${t('Incorrect', 'गलत')}: ${wAll} (${pBad}%)</span>
                <span style="color:var(--muted);">● ${t('Skipped', 'छोड़े')}: ${skAll} (${pSk}%)</span>
              </div>
              <div class="th-speed-row">
                <div class="th-speed-box"><span>${t('Avg Time / MCQ', 'औसत / MCQ')}</span><strong>${avgMcq > 0 ? avgMcq + 's' : '—'}</strong></div>
                <div class="th-speed-box"><span>${t('Avg Time / Subj', 'औसत / दीर्घ')}</span><strong>${avgSub > 0 ? formatDurationShortPortal(avgSub) : '—'}</strong></div>
              </div>
            </section>
          </div>
          <section class="th-section-card">
            <div class="th-sec-head">
              <strong>🎯 ${t('Weak Chapters Radar', 'कमज़ोर अध्याय रडार')}</strong>
              ${weakRows.length ? `<button type="button" class="btn btn-primary btn-sm" id="btnPortalPracticeWeak" style="min-height:40px;">⚡ ${t('Practice Weak Chapters', 'कमज़ोर अध्याय अभ्यास करें')}</button>` : ''}
            </div>
            ${weakRows.length ? weakRows.map(w => `<div><div class="th-mastery-head"><span>${esc(w.subjectHindi)} · Ch ${w.chapterId}: ${esc(w.chapterTitle)}</span><strong>${w.pct}% (${w.correct}/${w.total})</strong></div><div class="th-bar-track"><div class="th-bar-fill ${w.pct < 50 ? 'low' : (w.pct < 75 ? 'mid' : 'high')}" style="width:${w.pct}%;"></div></div></div>`).join('') : `<div style="font-size:12.4px;color:var(--muted);">${t('Complete tests to surface weak chapters for 1-tap practice.', 'कमज़ोर अध्यायों की पहचान के लिए टेस्ट दें।')}</div>`}
          </section>
        `;
      }

      html += `
        <div class="th-fullscreen-page" id="portalHistFullscreenPage" role="region" aria-label="${t('Test History & Analytics', 'टेस्ट इतिहास व विश्लेषण')}">
          <header class="th-fs-header">
            <div class="th-fs-header-inner">
              <div class="th-fs-top-row">
                <button type="button" class="th-fs-back-btn" id="btnPortalCloseHist"><span aria-hidden="true">‹</span><span>${t('Back', 'वापस')}</span></button>
                <div class="th-fs-title-wrap">
                  <h1 class="th-fs-title">📊 ${t('Test History & Analytics', 'टेस्ट इतिहास व विश्लेषण')}</h1>
                  <div class="th-fs-sub">${allHist.length} ${t('Completed Tests · Offline Saved', 'पूर्ण टेस्ट · ऑफ़लाइन सहेजे गए')}</div>
                </div>
              </div>
              ${!reviewing ? `<div class="th-tab-bar" role="tablist">
                <button type="button" class="th-tab-btn ${testHistoryTabPortal === 'history' ? 'active' : ''}" data-pth-tab="history">📋 ${t('Attempt History', 'टेस्ट इतिहास')} (${allHist.length})</button>
                <button type="button" class="th-tab-btn ${testHistoryTabPortal === 'analytics' ? 'active' : ''}" data-pth-tab="analytics">📈 ${t('Performance Analytics', 'प्रदर्शन विश्लेषण')}</button>
              </div>` : ''}
            </div>
          </header>
          <div class="th-fs-scroll">
            <div class="th-fs-container">${bodyHtml}</div>
          </div>
        </div>
      `;
    }

    host.innerHTML = html;

    // Bind Pre-Exam Protection Dialog events
    const closePre = function () {
      pendingExamPortal = null;
      pendingSprintPortal = null;
      examOfflineHelpPortal = false;
      if (!activeTest && !qrSprint && examLockEnteredPortal) {
        exitExamLockPortal();
      }
      renderPortalFeatureOverlays();
      if (directExamActivePortal && !activeTest) {
        directExamActivePortal = false;
        if (window.AndroidBridge && typeof window.AndroidBridge.returnToDashboardFromDirectTest === 'function') {
          window.AndroidBridge.returnToDashboardFromDirectTest();
        }
      }
    };
    const elClosePre = document.getElementById('btnPortalClosePreExam'); if (elClosePre) elClosePre.onclick = closePre;
    const elPreBg = document.getElementById('portalPreExamBackdrop'); if (elPreBg) elPreBg.onclick = function (e) { if (e.target === elPreBg) closePre(); };
    const elRecheck = document.getElementById('btnPortalRecheckNet'); if (elRecheck) elRecheck.onclick = function () { examEnvPortal = readExamEnvPortal(); renderPortalFeatureOverlays(); };
    const elTileOffline = document.getElementById('btnPortalTileOffline');
    if (elTileOffline) elTileOffline.onclick = function () {
      if (examEnvPortal.isOnline) {
        if (window.AndroidBridge && typeof window.AndroidBridge.openInternetConnectivityPanel === 'function') {
          window.AndroidBridge.openInternetConnectivityPanel();
          return;
        }
        if (window.AndroidBridge && typeof window.AndroidBridge.openAirplaneModeSettings === 'function') {
          window.AndroidBridge.openAirplaneModeSettings();
          return;
        }
        examOfflineHelpPortal = !examOfflineHelpPortal;
      } else {
        examOfflineHelpPortal = false;
      }
      examEnvPortal = readExamEnvPortal();
      renderPortalFeatureOverlays();
    };
    const elTileDnd = document.getElementById('btnPortalTileDnd');
    if (elTileDnd) elTileDnd.onclick = function () {
      if (examEnvPortal.isNativeAndroid) {
        if (!examEnvPortal.dndActive && (!examEnvPortal.dndGranted || !examLockDndPortal)) {
          examLockDndPortal = true;
          if (window.AndroidBridge && typeof window.AndroidBridge.enableDndNow === 'function') {
            window.AndroidBridge.enableDndNow();
            examEnvPortal = readExamEnvPortal();
            renderPortalFeatureOverlays();
            return;
          }
          if (window.AndroidBridge && typeof window.AndroidBridge.openDndPermissionSettings === 'function') {
            window.AndroidBridge.openDndPermissionSettings();
            return;
          }
        } else {
          examLockDndPortal = !examLockDndPortal;
        }
      } else {
        examLockDndPortal = !examLockDndPortal;
      }
      renderPortalFeatureOverlays();
    };
    const elTilePin = document.getElementById('btnPortalTilePin');
    if (elTilePin) elTilePin.onclick = function () {
      examLockPinningPortal = !examLockPinningPortal;
      if (window.AndroidBridge && typeof window.AndroidBridge.enterExamLockMode === 'function') {
        try {
          if (examLockPinningPortal) {
            window.AndroidBridge.enterExamLockMode(true, Boolean(examLockDndPortal));
            examLockEnteredPortal = true;
          } else if (examEnvPortal.screenPinned && typeof window.AndroidBridge.exitExamLockMode === 'function') {
            window.AndroidBridge.exitExamLockMode();
            examLockEnteredPortal = false;
          }
        } catch (_e) {}
        examEnvPortal = readExamEnvPortal();
      }
      renderPortalFeatureOverlays();
    };
    const elTileImm = document.getElementById('btnPortalTileImmersive');
    if (elTileImm) elTileImm.onclick = function () {
      examLockImmersivePortal = !examLockImmersivePortal;
      if (window.AndroidBridge && typeof window.AndroidBridge.enterExamLockMode === 'function') {
        try {
          if (examLockImmersivePortal) {
            window.AndroidBridge.enterExamLockMode(Boolean(examLockPinningPortal), Boolean(examLockDndPortal));
            examLockEnteredPortal = true;
          } else if (examEnvPortal.fullscreenActive && typeof window.AndroidBridge.exitExamLockMode === 'function') {
            window.AndroidBridge.exitExamLockMode();
            examLockEnteredPortal = false;
          }
        } catch (_e) {}
        examEnvPortal = readExamEnvPortal();
      } else {
        try {
          if (examLockImmersivePortal && document.documentElement && document.documentElement.requestFullscreen && !document.fullscreenElement) {
            document.documentElement.requestFullscreen().then(function () { examEnvPortal = readExamEnvPortal(); renderPortalFeatureOverlays(); }).catch(function () {});
          } else if (!examLockImmersivePortal && document.fullscreenElement && document.exitFullscreen) {
            document.exitFullscreen().then(function () { examEnvPortal = readExamEnvPortal(); renderPortalFeatureOverlays(); }).catch(function () {});
          }
        } catch (_e) {}
      }
      renderPortalFeatureOverlays();
    };
    const elStartLocked = document.getElementById('btnPortalStartLocked');
    const elStartNoLock = document.getElementById('btnPortalStartWithoutLock');
    const elAck = document.getElementById('chkPortalPreExamAck');
    if (elAck) elAck.onchange = function () {
      examInstructionsAckPortal = Boolean(this.checked);
      const row = this.closest('.precheck-ack-row');
      if (row) row.classList.toggle('is-checked', examInstructionsAckPortal);
      if (elStartLocked) elStartLocked.disabled = !examInstructionsAckPortal;
      if (elStartNoLock) elStartNoLock.disabled = !examInstructionsAckPortal;
    };
    if (elStartLocked) elStartLocked.onclick = function () { if (!examInstructionsAckPortal) return; confirmLaunchPendingExamPortal(true); };
    if (elStartNoLock) elStartNoLock.onclick = function () { if (!examInstructionsAckPortal) return; confirmLaunchPendingExamPortal(false); };

    // Bind Fullscreen Test History Hub events
    const closeHist = function () { testHistoryHubOpenPortal = false; reviewingHistoryIdPortal = null; renderPortalFeatureOverlays(); };
    const elCloseH = document.getElementById('btnPortalCloseHist'); if (elCloseH) elCloseH.onclick = closeHist;
    host.querySelectorAll('[data-pth-tab]').forEach(b => { b.onclick = function () { testHistoryTabPortal = this.getAttribute('data-pth-tab') || 'history'; reviewingHistoryIdPortal = null; renderPortalFeatureOverlays(); }; });
    host.querySelectorAll('[data-pth-sub]').forEach(b => { b.onclick = function () { testHistorySubFilterPortal = this.getAttribute('data-pth-sub') || 'all'; renderPortalFeatureOverlays(); }; });
    host.querySelectorAll('[data-pth-sort]').forEach(b => { b.onclick = function () { testHistorySortPortal = this.getAttribute('data-pth-sort') || 'latest'; renderPortalFeatureOverlays(); }; });
    host.querySelectorAll('[data-pth-review]').forEach(b => { b.onclick = function () { reviewingHistoryIdPortal = this.getAttribute('data-pth-review'); historyReviewFilterPortal = 'all'; renderPortalFeatureOverlays(); }; });
    host.querySelectorAll('[data-pth-rev-f]').forEach(b => { b.onclick = function () { historyReviewFilterPortal = this.getAttribute('data-pth-rev-f') || 'all'; renderPortalFeatureOverlays(); }; });
    const elBackL = document.getElementById('btnPortalBackHistList'); if (elBackL) elBackL.onclick = function () { reviewingHistoryIdPortal = null; renderPortalFeatureOverlays(); };
    host.querySelectorAll('[data-pth-retry]').forEach(b => { b.onclick = function () { retryWrongQuestionsPortal(this.getAttribute('data-pth-retry')); }; });
    host.querySelectorAll('[data-pth-pdf]').forEach(b => { b.onclick = function () { exportHistoryScorecardPdfPortal(this.getAttribute('data-pth-pdf')); }; });
    const elPracWeak = document.getElementById('btnPortalPracticeWeak'); if (elPracWeak) elPracWeak.onclick = practiceWeakChaptersPortal;
  }

  function startCatalogSetById(setId) {
    const catalog = getPracticeSetsCatalog();
    const item = catalog.find(x => x.id === setId);
    if (!item) {
      showActionError(catalog.length ? 'The selected practice set is unavailable.' : 'No practice sets are available.');
      return;
    }
    if (item.sourceType === 'model') {
      item.paperRef = loadModelPaper(item.id);
      if (!item.paperRef) {
        showActionError('The selected model paper could not be loaded.');
        return;
      }
    }
    const sess = buildSessionFromCatalogItem(item, launchPracticeMode);
    if (!sess || !(sess.mcqs.length + sess.shortQuestions.length + sess.longQuestions.length)) {
      showActionError('This set has no questions available yet.');
      return;
    }
    sess.modeLabel = item.categoryLabel || 'BSEB Model Set';
    requestLaunchExamPortal(sess);
  }

  function evaluateSingleSubjectivePortal(kind, idx, useEnSubj, autoRouteWeak) {
    if (!activeTest) return null;
    const q = kind === 'short' ? activeTest.shortQuestions[idx] : activeTest.longQuestions[idx];
    if (!q) return null;
    const maxMarks = kind === 'short' ? 2 : 5;
    const cbId = `${kind}_${idx}`;
    const draft = String(((kind === 'short' ? activeTest.shortDrafts : activeTest.longDrafts) || {})[idx] || '').trim();
    const hasPhoto = Boolean(webOcrPreviews[cbId]);
    const pts = subjPointsList(q, useEnSubj);
    const qText = subjQuestionText(q, useEnSubj);
    const g = autoGradeSubjectivePortal(draft, pts, maxMarks, qText);
    if (!draft && hasPhoto) {
      g.score = Math.min(maxMarks, 0.5);
      g.percentage = Math.round((g.score / maxMarks) * 100);
      g.feedback = t(
        'Handwritten answer photo submitted (no OCR text extracted — base attempt credit awarded; verify against NCERT marking points).',
        'हस्तलिखित उत्तर फ़ोटो सबमिट हुई (OCR टेक्स्ट नहीं निकला — आधार अंक दिए गए; NCERT अंकन बिंदुओं से मिलान करें)।'
      );
    }
    const cid = q.chapterId || 1;
    const subTopic = resolveQuestionSubTopicPortal(activeTest.subjectId, cid, `${q.question || ''} ${q.questionEn || ''}`, useEnSubj);

    let smallAiActive = false;
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.getOfflineAiModelStatus === 'function') {
        const st = JSON.parse(window.AndroidBridge.getOfflineAiModelStatus() || '{}');
        smallAiActive = Boolean(st && (st.state === 'SMALL_MODEL_ACTIVE' || st.smallModelReady));
      }
    } catch (_e) {}
    const engineLabel = smallAiActive ? 'On-Device AI Tutor' : 'Offline NCERT Rubric';

    const scoresMap = kind === 'short' ? activeTest.shortScores : activeTest.longScores;
    const revMap = kind === 'short' ? activeTest.shortRevealed : activeTest.longRevealed;
    const cap = kind === 'short' ? activeTest.shortChoiceCap : activeTest.longChoiceCap;
    const attempted = draft.length > 0 || hasPhoto;
    if (attempted && (activeTest.submitted || scoresMap[idx] !== undefined || Object.keys(scoresMap || {}).length < cap)) {
      scoresMap[idx] = g.score;
    }
    revMap[idx] = true;

    const effScore = typeof scoresMap[idx] === 'number' ? scoresMap[idx] : g.score;
    const effPct = Math.round((effScore / maxMarks) * 100);
    const weakTagged = attempted && effPct < 60;

    autoGradeDetails[cbId] = Object.assign({}, g, {
      score: effScore,
      percentage: effPct,
      engine: engineLabel,
      subTopicLabel: subTopic.subTopicLabel,
      weakTagged: weakTagged
    });
    autoGradeFeedback[cbId] = `[${engineLabel}] ${formatHalfMarkPortal(effScore)}/${maxMarks} (${effPct}%) · ${g.feedback}`;

    if (autoRouteWeak && attempted) {
      const subjMistakeId = `subj_${kind}_${activeTest.subjectId}_${cid}_${hashStr(String(q.question || '').slice(0, 80))}`;
      if (effPct < 60) {
        recordTopicAttempt(activeTest.subjectId, cid, subTopic.subTopicLabel, false, Object.assign({}, subTopic, { lastSource: kind }));
        recordSubjectiveMistakePortal(activeTest.subjectId, cid, q, kind, Object.assign({}, g, { score: effScore, percentage: effPct }), subTopic);
      } else {
        recordTopicAttempt(activeTest.subjectId, cid, subTopic.subTopicLabel, true, Object.assign({}, subTopic, { lastSource: kind }));
        clearMistakeById(subjMistakeId);
      }
    }

    if (smallAiActive && draft.length > 0 && window.AndroidBridge && typeof window.AndroidBridge.evaluateSubjectiveAnswer === 'function') {
      try {
        window.AndroidBridge.evaluateSubjectiveAnswer(cbId, qText, draft, JSON.stringify(pts), maxMarks);
      } catch (_e) {}
    }
    return { graded: Object.assign({}, g, { score: effScore, percentage: effPct }), subTopic: subTopic, weakTagged: weakTagged };
  }

  function recalculateSubmittedSummaryPortal() {
    if (!activeTest || !activeTest.submitted || !activeTest.resultSummary) return;
    const shortCap = activeTest.shortChoiceCap || activeTest.shortQuestions.length;
    const longCap = activeTest.longChoiceCap || activeTest.longQuestions.length;
    const shortEval = evaluateBsebChoicePortal(activeTest.shortScores || {}, shortCap);
    const longEval = evaluateBsebChoicePortal(activeTest.longScores || {}, longCap);
    let shortEarned = 0;
    shortEval.countedSet.forEach(idx => { shortEarned += Number(activeTest.shortScores[idx] || 0); });
    let longEarned = 0;
    longEval.countedSet.forEach(idx => { longEarned += Number(activeTest.longScores[idx] || 0); });
    const rs = activeTest.resultSummary;
    rs.shortEarned = Math.round(shortEarned * 2) / 2;
    rs.longEarned = Math.round(longEarned * 2) / 2;
    rs.totalEarned = Math.round((rs.mcqEarned + rs.shortEarned + rs.longEarned) * 2) / 2;
    rs.percentage = Math.round((rs.totalEarned / Math.max(1, rs.totalMax)) * 100);
    const attemptedMax = (rs.mcqAttempted || 0) + (shortEval.countedSet.size * 2) + (longEval.countedSet.size * 5);
    rs.accuracyPct = attemptedMax > 0 ? Math.min(100, Math.round((rs.totalEarned / attemptedMax) * 100)) : 0;
  }

  function renderPortalAutoGradeCard(cbId) {
    const det = autoGradeDetails[cbId];
    if (!det) {
      return autoGradeFeedback[cbId]
        ? `<div class="auto-grade-feedback" style="direction:ltr;">✨ ${esc(autoGradeFeedback[cbId])}</div>`
        : '';
    }
    const pct = det.percentage;
    const tone = pct >= 80 ? 'var(--ok)' : (pct >= 60 ? 'var(--brand-dark)' : 'var(--danger)');
    const dims = det.breakdown || {};
    return `
      <div class="rubric-eval-card" style="direction:ltr;">
        <div class="rubric-eval-head">
          <span style="font-weight:900;color:${tone};">✨ ${t('AI Graded', 'AI मूल्यांकन')}: ${formatHalfMarkPortal(det.score)}/${det.maxMarks} (${pct}%)</span>
          <span class="rubric-engine-tag">${esc(det.engine || 'Offline NCERT Rubric')}</span>
          ${det.weakTagged ? `<span class="rubric-weak-tag">⚠ ${t('Weak Topic (<60%) · Added to Mistake Book', 'कमज़ोर टॉपिक (<60%) · मिस्टेक बुक में जुड़ा')}</span>` : ''}
        </div>
        <div class="rubric-eval-sub">${esc(det.feedback || '')}${det.subTopicLabel ? ' · 🎯 ' + esc(det.subTopicLabel) : ''}</div>
        <div class="rubric-dim-row">
          <span class="rubric-dim-chip ${dims.concepts ? 'hit' : ''}">${dims.concepts ? '✓' : '○'} ${t('Key Concepts', 'मुख्य अवधारणा')}</span>
          <span class="rubric-dim-chip ${dims.definitions ? 'hit' : ''}">${dims.definitions ? '✓' : '○'} ${t('Definitions', 'परिभाषा')}</span>
          <span class="rubric-dim-chip ${dims.equationsUnits ? 'hit' : ''}">${dims.equationsUnits ? '✓' : '○'} ${t('Equations/Units', 'सूत्र/मात्रक')}</span>
          <span class="rubric-dim-chip ${dims.diagramsExamples ? 'hit' : ''}">${dims.diagramsExamples ? '✓' : '○'} ${t('Diagrams/Examples', 'आरेख/उदाहरण')}</span>
        </div>
        ${Array.isArray(det.missedPoints) && det.missedPoints.length
          ? `<div class="rubric-missed-box"><div class="rubric-missed-title">✗ ${t('Missed NCERT Marking Points:', 'छूटे हुए NCERT अंकन बिंदु:')}</div><ul>${det.missedPoints.slice(0, 4).map(mp => `<li>${escMath(mp)}</li>`).join('')}</ul></div>`
          : `<div style="font-size:11.4px;font-weight:700;color:var(--ok);margin-top:4px;">✓ ${t('All key NCERT marking points covered!', 'सभी प्रमुख NCERT अंकन बिंदु शामिल हैं!')}</div>`}
      </div>`;
  }

  function triggerPortalWebImageOcrFallback(cbId) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.setAttribute('capture', 'environment');
    input.style.display = 'none';
    document.body.appendChild(input);
    const cleanup = () => { try { input.remove(); } catch (_e) {} };
    input.onchange = async function () {
      const file = input.files && input.files[0];
      cleanup();
      if (!file) return;
      const dataUrl = await new Promise(resolve => {
        const reader = new FileReader();
        reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
      });
      if (dataUrl) webOcrPreviews[cbId] = dataUrl;
      let extracted = '';
      try {
        if (typeof window.TextDetector === 'function' && typeof createImageBitmap === 'function') {
          const bitmap = await createImageBitmap(file);
          const detector = new window.TextDetector();
          const blocks = await detector.detect(bitmap);
          extracted = (blocks || []).map(b => String(b.rawValue || '').trim()).filter(Boolean).join('\n').trim();
          if (bitmap && bitmap.close) bitmap.close();
        }
      } catch (_e) { extracted = ''; }
      if (activeTest && (cbId.indexOf('short_') === 0 || cbId.indexOf('long_') === 0)) {
        const kind = cbId.indexOf('short_') === 0 ? 'short' : 'long';
        const idx = Number(cbId.slice(kind === 'short' ? 6 : 5));
        if (extracted) {
          const map = kind === 'short' ? activeTest.shortDrafts : activeTest.longDrafts;
          map[idx] = map[idx] ? (map[idx] + '\n' + extracted) : extracted;
          cbtVoiceStatus = t('✓ Photo scanned & text extracted. Will be auto-graded on Submit.', '✓ फ़ोटो स्कैन होकर टेक्स्ट जुड़ गया। सबमिट पर स्वतः मूल्यांकन होगा।');
        } else {
          cbtVoiceStatus = t('✓ Handwritten answer photo attached. Will be evaluated after Submit.', '✓ हस्तलिखित उत्तर फ़ोटो संलग्न हो गई। सबमिट पर स्वतः मूल्यांकन होगा।');
        }
        if (activeTest.submitted) {
          const useEnSubj = cbtLangMode === 'en' || (cbtLangMode !== 'hi' && useEnglishFor(activeTest.subjectId));
          evaluateSingleSubjectivePortal(kind, idx, useEnSubj, false);
          recalculateSubmittedSummaryPortal();
        }
        analytics.resumableTest = activeTest;
        persistAnalytics();
        renderLiveCbt();
      }
    };
    input.click();
  }

  function submitActiveTest() {
    if (!activeTest || activeTest.submitted) return;
    stopTimer();
    stopCbtVoiceDictationPortal(true);
    cbtPaletteOpen = false;
    cbtSubmitConfirmOpen = false;
    cbtReviewFilter = 'all';
    cbtChoiceNotice = '';
    ensureCbtMetaPortal(activeTest);
    activeTest.submitted = true;
    syncNativeExamModePortal(false);

    const useEnSubj = cbtLangMode === 'en' || (cbtLangMode !== 'hi' && useEnglishFor(activeTest.subjectId));
    const mcqCap = activeTest.mcqChoiceCap || activeTest.mcqs.length;
    const mcqEval = evaluateBsebChoicePortal(activeTest.mcqAnswers, mcqCap);
    let mcqCorrect = 0;
    let mcqWrong = 0;
    let mcqUnattempted = 0;
    let mistakesAddedCount = 0;
    const chapterDelta = {};
    const weakSubTopics = [];
    const seenWeakKeys = new Set();

    const pushWeakSubTopic = (cid, subTopic, source, scoreText) => {
      const wk = `${cid}::${subTopic.subTopicCode}::${source}`;
      if (seenWeakKeys.has(wk)) return;
      seenWeakKeys.add(wk);
      weakSubTopics.push({
        subjectId: activeTest.subjectId,
        chapterId: cid,
        unitLabel: subTopic.unitLabel || '',
        subTopicCode: subTopic.subTopicCode || '',
        subTopicLabel: subTopic.subTopicLabel || '',
        source: source,
        scoreText: scoreText
      });
    };

    activeTest.mcqs.forEach((m, idx) => {
      const picked = activeTest.mcqAnswers[idx];
      if (picked !== undefined && picked !== null) {
        const isCounted = mcqEval.countedSet.has(idx);
        const ok = Number(picked) === Number(m.correctIndex);
        if (isCounted) {
          if (ok) mcqCorrect++;
          else mcqWrong++;
        }
        const cid = m.chapterId || 1;
        const subTopic = resolveQuestionSubTopicPortal(activeTest.subjectId, cid, `${m.question || ''} ${m.questionEn || ''}`, useEnSubj);
        recordTopicAttempt(activeTest.subjectId, cid, subTopic.subTopicLabel, ok, Object.assign({}, subTopic, { lastSource: 'mcq' }));
        if (!ok) {
          recordMistakeMcq(activeTest.subjectId, cid, m, subTopic);
          mistakesAddedCount++;
          pushWeakSubTopic(cid, subTopic, 'mcq', '0/1 MCQ');
        } else {
          clearMistakeById(`${activeTest.subjectId}_${cid}_${hashStr(String(m.question || '').slice(0, 80))}`);
        }
        const chKey = `${activeTest.subjectId}_${cid}`;
        if (!chapterDelta[chKey]) {
          chapterDelta[chKey] = {
            subjectId: activeTest.subjectId,
            subjectHindi: activeTest.subjectHindi,
            chapterId: cid,
            chapterTitle: m.chapterTitle || subTopic.chapterTitle || ('Chapter ' + cid),
            correct: 0,
            total: 0
          };
        }
        chapterDelta[chKey].total += 1;
        if (ok) chapterDelta[chKey].correct += 1;
      } else {
        mcqUnattempted++;
      }
    });

    const shortCap = activeTest.shortChoiceCap || activeTest.shortQuestions.length;
    let shortAttemptedCount = 0;
    activeTest.shortQuestions.forEach((s, idx) => {
      const draft = String((activeTest.shortDrafts && activeTest.shortDrafts[idx]) || '').trim();
      const hasPhoto = Boolean(webOcrPreviews[`short_${idx}`]);
      if (draft.length > 0 || hasPhoto) {
        shortAttemptedCount++;
        const res = evaluateSingleSubjectivePortal('short', idx, useEnSubj, true);
        if (res) {
          const cid = s.chapterId || 1;
          const chKey = `${activeTest.subjectId}_${cid}`;
          if (!chapterDelta[chKey]) {
            chapterDelta[chKey] = {
              subjectId: activeTest.subjectId,
              subjectHindi: activeTest.subjectHindi,
              chapterId: cid,
              chapterTitle: s.chapterTitle || res.subTopic.chapterTitle || ('Chapter ' + cid),
              correct: 0,
              total: 0
            };
          }
          chapterDelta[chKey].total += 1;
          if (res.graded.percentage >= 60) {
            chapterDelta[chKey].correct += 1;
          } else {
            mistakesAddedCount++;
            pushWeakSubTopic(cid, res.subTopic, 'short', `${formatHalfMarkPortal(res.graded.score)}/2 (${res.graded.percentage}%)`);
          }
        }
      }
    });
    const shortEval = evaluateBsebChoicePortal(activeTest.shortScores, shortCap);
    let shortEarned = 0;
    shortEval.countedSet.forEach(idx => { shortEarned += Number(activeTest.shortScores[idx] || 0); });
    shortEarned = Math.round(shortEarned * 2) / 2;

    const longCap = activeTest.longChoiceCap || activeTest.longQuestions.length;
    let longAttemptedCount = 0;
    activeTest.longQuestions.forEach((l, idx) => {
      const draft = String((activeTest.longDrafts && activeTest.longDrafts[idx]) || '').trim();
      const hasPhoto = Boolean(webOcrPreviews[`long_${idx}`]);
      if (draft.length > 0 || hasPhoto) {
        longAttemptedCount++;
        const res = evaluateSingleSubjectivePortal('long', idx, useEnSubj, true);
        if (res) {
          const cid = l.chapterId || 1;
          const chKey = `${activeTest.subjectId}_${cid}`;
          if (!chapterDelta[chKey]) {
            chapterDelta[chKey] = {
              subjectId: activeTest.subjectId,
              subjectHindi: activeTest.subjectHindi,
              chapterId: cid,
              chapterTitle: l.chapterTitle || res.subTopic.chapterTitle || ('Chapter ' + cid),
              correct: 0,
              total: 0
            };
          }
          chapterDelta[chKey].total += 1;
          if (res.graded.percentage >= 60) {
            chapterDelta[chKey].correct += 1;
          } else {
            mistakesAddedCount++;
            pushWeakSubTopic(cid, res.subTopic, 'long', `${formatHalfMarkPortal(res.graded.score)}/5 (${res.graded.percentage}%)`);
          }
        }
      }
    });
    const longEval = evaluateBsebChoicePortal(activeTest.longScores, longCap);
    let longEarned = 0;
    longEval.countedSet.forEach(idx => { longEarned += Number(activeTest.longScores[idx] || 0); });
    longEarned = Math.round(longEarned * 2) / 2;

    recordTodayStudyDatePortal();
    const dpTest = getDailyProgressPortal();
    dpTest.testsDone = (dpTest.testsDone || 0) + 1;
    persistQuickRev();

    const mcqMax = Math.min(mcqCap, activeTest.mcqs.length);
    const shortMax = Math.min(shortCap, activeTest.shortQuestions.length) * 2;
    const longMax = Math.min(longCap, activeTest.longQuestions.length) * 5;
    const totalEarned = Math.round((mcqCorrect + shortEarned + longEarned) * 2) / 2;
    const totalMax = Math.max(1, mcqMax + shortMax + longMax);
    const pct = Math.round((totalEarned / totalMax) * 100);
    const attemptedMax = mcqEval.countedSet.size + (shortEval.countedSet.size * 2) + (longEval.countedSet.size * 5);
    const accuracyPct = attemptedMax > 0 ? Math.min(100, Math.round((totalEarned / attemptedMax) * 100)) : 0;

    activeTest.resultSummary = {
      mcqEarned: mcqCorrect,
      mcqMax: mcqMax,
      mcqAttempted: mcqEval.attemptedCount,
      mcqCorrectCount: mcqCorrect,
      mcqWrongCount: mcqWrong,
      mcqUnattemptedCount: mcqUnattempted,
      mcqIgnoredExtra: mcqEval.excessCount,
      shortEarned: shortEarned,
      shortMax: shortMax,
      shortAttemptedCount: shortAttemptedCount,
      shortIgnoredExtra: shortEval.excessCount,
      longEarned: longEarned,
      longMax: longMax,
      longAttemptedCount: longAttemptedCount,
      longIgnoredExtra: longEval.excessCount,
      totalEarned: totalEarned,
      totalMax: totalMax,
      percentage: pct,
      accuracyPct: accuracyPct,
      totalTimeSec: activeTest.elapsedSec || 0,
      sectionTimeSec: Object.assign({ A: 0, B: 0, C: 0 }, activeTest.sectionTimeSec || {}),
      chapterBreakdown: Object.values(chapterDelta),
      weakSubTopics: weakSubTopics,
      mistakesAddedCount: mistakesAddedCount,
      focusSwitches: activeTest.focusSwitches || 0,
      integrityVerified: (activeTest.focusSwitches || 0) === 0 && !activeTest.autoSubmittedByProctor,
      examLocked: Boolean(activeTest.examLocked),
      wasOffline: Boolean(activeTest.wasOffline),
      autoSubmittedByProctor: Boolean(activeTest.autoSubmittedByProctor)
    };

    const today = new Date().toISOString().slice(0, 10);
    if (analytics.lastPracticeDate !== today) {
      analytics.streakDays = (analytics.streakDays || 1) + 1;
      analytics.lastPracticeDate = today;
    }
    let subjStrongP = 0, subjWeakP = 0;
    shortEval.countedSet.forEach(idx => { if (Number(activeTest.shortScores[idx] || 0) >= 1.2) subjStrongP++; else subjWeakP++; });
    longEval.countedSet.forEach(idx => { if (Number(activeTest.longScores[idx] || 0) >= 3) subjStrongP++; else subjWeakP++; });
    const totQPortal = activeTest.mcqs.length + activeTest.shortQuestions.length + activeTest.longQuestions.length;
    const weakChHist = Object.values(chapterDelta).map(cb => ({ subjectId: cb.subjectId, chapterId: cb.chapterId, chapterTitle: cb.chapterTitle, pct: Math.round((cb.correct / Math.max(1, cb.total)) * 100) })).filter(c => c.pct < 75).sort((a, b) => a.pct - b.pct);

    analytics.history = analytics.history || [];
    analytics.history.unshift({
      id: `${activeTest.id}-${Date.now()}`,
      title: activeTest.title,
      subjectId: activeTest.subjectId,
      subjectHindi: activeTest.subjectHindi,
      modeLabel: activeTest.modeLabel || (activeTest.durationMinutes > 0 ? 'Timed CBT Exam' : 'Practice Test'),
      practiceMode: activeTest.practiceMode || 'timed',
      mcqEarned: mcqCorrect,
      mcqMax: mcqMax,
      shortEarned: shortEarned,
      shortMax: shortMax,
      longEarned: longEarned,
      longMax: longMax,
      subjEarned: Math.round((shortEarned + longEarned) * 2) / 2,
      subjMax: shortMax + longMax,
      totalEarned: totalEarned,
      totalMax: totalMax,
      percentage: pct,
      accuracyPct: accuracyPct,
      questionsAttempted: mcqEval.attemptedCount + shortEval.countedSet.size + longEval.countedSet.size,
      choiceCapTotal: (activeTest.mcqChoiceCap || mcqMax) + (activeTest.shortChoiceCap || Math.round(shortMax / 2)) + (activeTest.longChoiceCap || Math.round(longMax / 5)),
      correctCount: mcqCorrect + subjStrongP,
      wrongCount: mcqWrong + subjWeakP,
      unattemptedCount: Math.max(0, totQPortal - (mcqEval.attemptedCount + shortAttemptedCount + longAttemptedCount)),
      totalQuestions: totQPortal,
      durationSec: activeTest.elapsedSec || 0,
      sectionTimeSec: Object.assign({ A: 0, B: 0, C: 0 }, activeTest.sectionTimeSec || {}),
      date: today,
      timestampIso: new Date().toISOString(),
      focusSwitches: activeTest.focusSwitches || 0,
      integrityVerified: (activeTest.focusSwitches || 0) === 0 && !activeTest.autoSubmittedByProctor,
      examLocked: Boolean(activeTest.examLocked),
      wasOffline: Boolean(activeTest.wasOffline),
      autoSubmittedByProctor: Boolean(activeTest.autoSubmittedByProctor),
      weakChapters: weakChHist,
      reviewSnapshot: {
        mcqs: activeTest.mcqs,
        shortQuestions: activeTest.shortQuestions,
        longQuestions: activeTest.longQuestions,
        mcqAnswers: Object.assign({}, activeTest.mcqAnswers),
        shortDrafts: Object.assign({}, activeTest.shortDrafts),
        longDrafts: Object.assign({}, activeTest.longDrafts),
        shortScores: Object.assign({}, activeTest.shortScores),
        longScores: Object.assign({}, activeTest.longScores),
        mcqChoiceCap: activeTest.mcqChoiceCap,
        shortChoiceCap: activeTest.shortChoiceCap,
        longChoiceCap: activeTest.longChoiceCap,
        autoGradeDetails: Object.assign({}, autoGradeDetails)
      }
    });
    analytics.history = analytics.history.slice(0, 80);

    analytics.subjectStats = analytics.subjectStats || {};
    const prevSub = analytics.subjectStats[activeTest.subjectId] || { attempts: 0, avgPct: 0 };
    const newAttempts = prevSub.attempts + 1;
    analytics.subjectStats[activeTest.subjectId] = {
      attempts: newAttempts,
      avgPct: ((prevSub.avgPct * prevSub.attempts) + pct) / newAttempts
    };

    analytics.chapterStats = analytics.chapterStats || {};
    Object.keys(chapterDelta).forEach(k => {
      const d = chapterDelta[k];
      const prev = analytics.chapterStats[k] || {
        subjectId: d.subjectId,
        subjectHindi: d.subjectHindi,
        chapterId: d.chapterId,
        chapterTitle: d.chapterTitle,
        correct: 0,
        total: 0
      };
      prev.correct += d.correct;
      prev.total += d.total;
      analytics.chapterStats[k] = prev;
    });

    analytics.resumableTest = null;
    const submittedEventId = activeTest.eventId || portalActiveLiveEventId || '';
    const submittedModeTag = activeTest.modeTag || (submittedEventId ? 'mega' : 'practice');
    portalLastSubmittedEventId = submittedEventId;
    if (window.AndroidBridge && typeof window.AndroidBridge.submitLeaderboardResult === 'function') {
      try {
        window.AndroidBridge.submitLeaderboardResult(JSON.stringify({
          subjectId: activeTest.subjectId,
          eventId: submittedEventId,
          modeTag: submittedModeTag,
          score: totalEarned,
          maxMarks: totalMax,
          accuracyPct: Math.max(0, Math.min(100, accuracyPct)),
          durationSec: Number(activeTest.elapsedSec || 0)
        }));
      } catch (_e) {}
    }
    portalActiveLiveEventId = '';
    exitExamLockPortal();
    persistAnalytics();
    syncPortalStudyXp(true);
    triggerCompletionPop(activeTest.autoSubmittedByProctor ? t(`Auto-Submitted · ${pct}%`, `स्वतः सबमिट · ${pct}%`) : t(`Exam Submitted · ${pct}%`, `परीक्षा सबमिट · ${pct}%`));
    renderTestsView();
  }

  function renderTestsView() {
    if (activeTest) {
      renderLiveCbt();
      return;
    }
    syncNativeExamModePortal(false);
    exitExamLockPortal();
    if (directExamActivePortal) {
      document.getElementById('app').innerHTML = `<div style="padding:36px 16px;text-align:center;color:var(--muted);font-weight:700;">⏳ ${t('Preparing live exam...', 'लाइव परीक्षा तैयार हो रही है...')}</div>`;
      return;
    }

    const subs = loadSubjectsIndex();
    const catalog = getPracticeSetsCatalog();

    if (!subs.length || !catalog.length) {
      document.getElementById('app').innerHTML = '<div class="card">Practice sets are temporarily unavailable. Please try again later.</div>';
      return;
    }

    // LEVEL 1: SUBJECT-FIRST LANDING WITH VISUAL CHAPTER COMPLETION PROGRESS BARS (ZERO TOP DROPDOWNS)
    if (!testHubSubjectId || !isSubjectEnabled(testHubSubjectId)) {
      const savedTotal = savedQuestions.filter(q => isSubjectEnabled(q.subjectId)).length;
      const histList = analytics.history || [];
      const avgHist = histList.length ? Math.round(histList.reduce((a, b) => a + (b.percentage || 0), 0) / histList.length) : 0;
      const verHist = histList.filter(h => (h.focusSwitches || 0) === 0 && !h.autoSubmittedByProctor).length;
      let html = `
        <div class="subhdr-sticky">
          <div class="subhdr-title-wrap">
            <div class="subhdr-title">📝 ${t('Live Test & 2027 Exam Sets', 'लाइव टेस्ट व 2027 परीक्षा सेट')}</div>
            <div class="subhdr-sub">${t('Select a Subject to start', 'शुरू करने के लिए विषय चुनें')}</div>
          </div>
          ${renderSubHeaderQuickActionsHtml()}
        </div>
        <button type="button" class="th-shortcut-card" id="btnTestsOpenHistoryHub">
          <div class="th-shortcut-left">
            <span class="th-shortcut-ico">📊</span>
            <div style="min-width:0;">
              <div class="th-shortcut-title">${t('Test History & Performance Analytics', 'टेस्ट इतिहास व प्रदर्शन विश्लेषण')}</div>
              <div class="th-shortcut-sub">${histList.length ? `${histList.length} ${t('Tests Completed', 'टेस्ट पूर्ण')} · ${t('Avg', 'औसत')} ${avgHist}% · 🔒 ${verHist} ${t('Verified', 'सत्यापित')}` : t('Review solutions, retry wrong questions & track score trends', 'पिछले उत्तर देखें, गलत प्रश्न दोहराएँ व स्कोर ट्रेंड ट्रैक करें')}</div>
            </div>
          </div>
          <span class="th-shortcut-cta">${histList.length ? `${histList.length} ${t('Tests', 'टेस्ट')}` : t('Open', 'खोलें')} →</span>
        </button>
        <div class="test-sub-grid">
      `;
      subs.forEach(sub => {
        const isUr = sub.id === 'urdu';
        const bp = getBoardBlueprint(sub.id);
        const subSetsCount = catalog.filter(c => c.subjectId === sub.id).length;
        const subSavedCount = savedQuestions.filter(q => q.subjectId === sub.id).length;
        const prog = getSubjectChapterProgress(sub);
        const displayTitle = isUr ? subjectShortLabel(sub) : `${sub.nameHindi} (${sub.nameEnglish})`;
        html += `
          <button type="button" class="test-sub-card" data-open-test-sub="${esc(sub.id)}">
            <div class="test-sub-title">${esc(displayTitle)}</div>
            <div class="test-sub-blueprint">${bp.totalMarks} ${t('Marks', 'अंक')} · 3h 15m · ${bp.mcqTotal}→${bp.mcqCap} MCQ · ${bp.shortTotal}→${bp.shortCap} (2M) · ${bp.longTotal}→${bp.longCap} (5M)</div>
            <div class="test-sub-meta">${(sub.units || []).length} ${t('Units', 'इकाइयाँ')} · ${(sub.chapterSummaries || []).length} ${t('Chapters', 'अध्याय')} · ${subSetsCount} ${t('Offline Sets', 'ऑफ़लाइन सेट')}${subSavedCount ? ` · ★ ${subSavedCount} ${t('Saved', 'सहेजे')}` : ''}</div>
            <div class="sub-progress-wrap" aria-label="${prog.completedCount} of ${prog.totalChapters} chapters tested">
              <div class="sub-progress-head">
                <span>${t('Chapter Progress', 'अध्याय प्रगति')}: ${prog.completedCount} / ${prog.totalChapters} ${t('Tested', 'पूर्ण')}${prog.avgAccuracy > 0 ? ` · ${prog.avgAccuracy}% ${t('Acc', 'सटीकता')}` : ''}</span>
                <span class="sub-progress-pct">${prog.pct}%</span>
              </div>
              <div class="sub-progress-track">
                <div class="sub-progress-fill ${prog.pct >= 100 ? 'complete' : ''}" style="width:${prog.pct}%;"></div>
              </div>
            </div>
          </button>
        `;
      });
      html += '</div>';

      if (savedTotal > 0) {
        html += `
          <div class="card" style="margin-top:12px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
            <div>
              <div style="font-size:13.6px;font-weight:800;color:var(--ink);">★ ${t('Saved Questions for Revision', 'रिवीज़न के लिए सहेजे गए प्रश्न')} (${savedTotal})</div>
              <div style="font-size:11.6px;color:var(--muted);">${t('Offline bookmarked MCQs, 2M & 5M questions from your tests', 'आपके टेस्ट से ऑफ़लाइन सहेजे गए MCQ, 2M व 5M प्रश्न')}</div>
            </div>
            <button type="button" class="btn btn-primary btn-sm" id="btnPracticeAllSaved">▶ ${t('Practice Saved', 'सहेजे प्रश्नों का अभ्यास')}</button>
          </div>
        `;
      }
      document.getElementById('app').innerHTML = html;
      bindArchiveEvents();
      return;
    }

    // LEVEL 2: PROGRESSIVE SUBJECT HUB (Subject -> Unit -> Multi-Chapter -> Mode)
    const sub = subs.find(s => s.id === testHubSubjectId) || subs[0];
    const isUr = sub.id === 'urdu';
    const useEn = useEnglishFor(sub.id);
    const bp = getBoardBlueprint(sub.id);
    const prog = getSubjectChapterProgress(sub);
    const subCatalog = catalog.filter(c => c.subjectId === sub.id);
    const subSaved = savedQuestions.filter(q => q.subjectId === sub.id);
    const selectedChCount = testHubSelectedChapters.size;
    const testScopeBadges = getSelectedTopicBadgesPortal(sub.id, testHubSelectedTopicIds, testHubSelectedSubTopicIds, useEn);
    const scopeLabel = (selectedChCount === 0
      ? t(`Full Syllabus (${(sub.chapterSummaries || []).length} Chapters)`, `पूर्ण पाठ्यक्रम (${(sub.chapterSummaries || []).length} अध्याय)`)
      : t(`${selectedChCount} Selected Chapter${selectedChCount > 1 ? 's' : ''}`, `${selectedChCount} चयनित अध्याय`))
      + (testScopeBadges.length > 0 ? ` · 🎯 ${testScopeBadges.length} ${t('Topics/Sub-Topics', 'टॉपिक/सब-टॉपिक')}` : '');

    const subTabs = [
      { id: 'setup2027', label: t('2027 Board Setup', '2027 बोर्ड सेटअप') },
      { id: 'models', label: t('Official Models (2018–2027)', 'मॉडल पेपर (2018–2027)') },
      { id: 'sentup', label: t('Sent-Up Papers', 'सेंट-अप पेपर') },
      { id: 'ncert', label: t('NCERT Master', 'NCERT मास्टर') },
      { id: 'vvi', label: t('VVI & Rapid', 'VVI व रैपिड') },
      { id: 'saved', label: `★ ${t('Saved', 'सहेजे')} (${subSaved.length})` }
    ];

    let listHtml = '';
    if (testHubSubTab === 'saved') {
      if (!subSaved.length) {
        listHtml = `<div class="card" style="text-align:center;color:var(--muted);font-size:12.6px;">${t('No questions saved in this subject yet. Tap "Save" on any question during a test to bookmark it offline.', 'इस विषय में अभी कोई प्रश्न सहेजा नहीं गया है। किसी भी टेस्ट के दौरान "Save" टैप करें।')}</div>`;
      } else {
        listHtml = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap;">
            <span style="font-size:12px;color:var(--muted);font-weight:700;">${subSaved.length} ${t('Bookmarked Questions Offline', 'ऑफ़लाइन सहेजे प्रश्न')}</span>
            <button type="button" class="btn btn-primary btn-sm" id="btnPracticeSubSaved">▶ ${t('Start Revision Quiz', 'सहेजे प्रश्नों का टेस्ट दें')}</button>
          </div>
          ${subSaved.map(sq => {
            const qText = useEn && sq.questionEn ? sq.questionEn : sq.question;
            const kindLbl = sq.kind === 'mcq' ? 'MCQ (1M)' : sq.kind === 'short' ? 'Short (2M)' : 'Long (5M)';
            return `
              <div class="q-card ${isUr ? 'rtl-urdu' : ''}" ${isUr ? 'dir="rtl" lang="ur"' : ''}>
                <div class="q-card-top">
                  <div>
                    <div style="font-size:11.2px;color:var(--brand-dark);font-weight:800;">${kindLbl} · Ch ${sq.chapterId || 1}${sq.year ? ` · ${esc(sq.year)}` : ''}</div>
                    <div style="font-weight:700;font-size:13.2px;margin-top:3px;">${esc(qText)}</div>
                  </div>
                  <button type="button" class="btn btn-sm" data-remove-saved-q="${esc(sq.key)}">✕</button>
                </div>
                ${sq.kind === 'mcq' && sq.options && sq.correctIndex !== undefined
                  ? `<div class="explain-box" style="margin-top:7px;"><strong>${t('Answer:', 'उत्तर:')}</strong> ${esc((useEn && sq.optionsEn && sq.optionsEn[sq.correctIndex]) || sq.options[sq.correctIndex] || '')}</div>`
                  : (sq.answerPoints && sq.answerPoints.length)
                    ? `<div class="explain-box" style="margin-top:7px;">${((useEn && sq.answerPointsEn && sq.answerPointsEn.length) ? sq.answerPointsEn : sq.answerPoints).map(pt => `<div>• ${esc(pt)}</div>`).join('')}</div>`
                    : ''}
              </div>
            `;
          }).join('')}
        `;
      }
    } else {
      const filteredSets = subCatalog.filter(item => testHubSubTab === 'setup2027' ? item.year === 2027 : item.category === testHubSubTab);
      const bestForSet = (titleStr) => {
        const needle = String(titleStr || '').toLowerCase().slice(0, 26);
        const ms = (analytics.history || []).filter(h => h.subjectId === sub.id && String(h.title || '').toLowerCase().indexOf(needle) !== -1);
        return ms.length ? Math.max(...ms.map(x => Number(x.percentage || 0))) : null;
      };
      listHtml = `<div class="paper-grid">${filteredSets.map(item => {
        const bestPct = bestForSet(item.title);
        return `
        <div class="paper-card ${isUr ? 'rtl-urdu' : ''}" ${isUr ? 'dir="rtl" lang="ur"' : ''}>
          <div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
              <div class="paper-meta-line">${esc(item.categoryLabel)} · ${item.year} · ${item.totalMarks} ${t('Marks', 'अंक')} · ${item.durationMinutes === 195 ? '3h 15m' : item.durationMinutes + 'm'}</div>
              ${bestPct !== null ? `<span class="best-score-badge">🏆 ${t('Best', 'सर्वश्रेष्ठ')} ${bestPct}%</span>` : ''}
            </div>
            <div class="paper-title">${esc(item.title)}</div>
            <div class="paper-pattern">${esc(item.patternLabel)}</div>
            ${item.predictedTopics && item.predictedTopics.length ? `<div class="predicted-line"><strong>${isUr ? 'اہم عنوانات:' : t('Focus:', 'मुख्य विषय:')}</strong> ${esc(item.predictedTopics.join(' · '))}</div>` : ''}
          </div>
          <div class="row-actions" style="margin-top:4px;direction:ltr;">
            <span class="weak-meta">${item.mcqCount} MCQs${item.shortCount ? ` · ${item.shortCount} (2M)` : ''}${item.longCount ? ` · ${item.longCount} (5M)` : ''}</span>
            <div style="display:flex;gap:6px;">
              <button type="button" class="btn btn-sm" data-print-set="${esc(item.id)}">📄 ${t('Print A4', 'प्रिंट A4')}</button>
              <button type="button" class="btn btn-primary btn-sm" data-start-set="${esc(item.id)}">${isUr ? '▶ شروع کریں' : '▶ ' + t('Start Test', 'टेस्ट शुरू करें')}</button>
            </div>
          </div>
        </div>`;
      }).join('')}</div>`;
    }

    // Compute live available + unseen MCQ counts for exact Unit/Chapter/Topic/Sub-Topic scope
    const previewPool = gatherSubjectPools(sub.id, Array.from(testHubSelectedChapters), 'board');
    const hasHubTopicScope = testHubSelectedTopicIds.size > 0 || testHubSelectedSubTopicIds.size > 0;
    const effectivePreviewMcqs = hasHubTopicScope
      ? prioritizeItemsByTopicScopePortal(
          previewPool.allMcqs || [],
          m => `${m.question || ''} ${m.questionEn || ''} ${(m.options || []).join(' ')} ${m.explanation || ''}`,
          m => m.chapterId,
          sub.id,
          testHubSelectedTopicIds,
          testHubSelectedSubTopicIds
        ).matched
      : (previewPool.allMcqs || []);
    const liveAvailCount = effectivePreviewMcqs.length;
    const mcqScopeKey = `mcq_${sub.id}`;
    const liveUnseenCount = effectivePreviewMcqs.filter(m => getSeenTsPortal(mcqScopeKey, m.id || String(m.question || '').slice(0, 64)) === 0).length;
    const hubTreeStates = computeTreeSelectionStatesPortal(sub.id, sub.units || [], testHubSelectedChapters, testHubSelectedTopicIds, testHubSelectedSubTopicIds);
    const isFullScope = selectedChCount === 0 && testScopeBadges.length === 0;
    const subHist = (analytics.history || []).filter(h => h.subjectId === sub.id);
    const subBestPct = subHist.length ? Math.max(...subHist.map(h => Number(h.percentage || 0))) : null;
    const resumableSub = (analytics.resumableTest && !analytics.resumableTest.submitted && analytics.resumableTest.subjectId === sub.id) ? analytics.resumableTest : null;

    const practicePanelHtml = `
      <div class="test-scope-card">
        <div class="test-scope-toggle-bar">
          <button type="button" class="scope-seg-pill ${isFullScope && !testHubScopeOpen ? 'active' : ''}" id="btnHubSelectAllCh">🌐 ${t(`Full Syllabus (${(sub.chapterSummaries || []).length} Ch)`, `पूर्ण पाठ्यक्रम (${(sub.chapterSummaries || []).length} Ch)`)}</button>
          <button type="button" class="scope-seg-pill ${!isFullScope || testHubScopeOpen ? 'active' : ''}" id="btnPortalToggleScope">🎯 ${isFullScope ? t('Pick Units / Chapters / Sub-Topics', 'इकाई / अध्याय / उप-टॉपिक चुनें') : esc(scopeLabel)} ${testHubScopeOpen ? '▴' : '▾'}</button>
        </div>
        ${testScopeBadges.length > 0 ? `
          <div class="active-scope-banner" style="margin-top:8px;">
            <div class="active-scope-pills">
              ${testScopeBadges.slice(0, 6).map(b => `<span class="scope-chip-pill">🎯 ${esc(b.label)}</span>`).join('')}
              ${testScopeBadges.length > 6 ? `<span class="scope-chip-pill">+${testScopeBadges.length - 6}</span>` : ''}
            </div>
            <button type="button" class="btn btn-sm" id="btnClearTestsMultiTopics">✕</button>
          </div>
        ` : ''}
        ${testHubScopeOpen ? `
          <div class="test-scope-drawer">
            <div class="test-scope-drawer-bar">
              <span style="font-size:11px;font-weight:700;color:var(--muted);">📊 ${liveAvailCount} ${t('Qs available', 'प्रश्न उपलब्ध')}</span>
              <div style="display:flex;gap:5px;flex-wrap:wrap;">
                <button type="button" class="btn btn-sm" data-open-sheet="testsHierarchy">🔬 ${t('Sub-Topics', 'उप-टॉपिक')}</button>
                <button type="button" class="btn btn-sm" id="btnPortalSelectEveryCh">${t('Select All', 'सभी चुनें')}</button>
                ${!isFullScope ? `<button type="button" class="btn btn-sm" id="btnHubClearCh">${t('Clear', 'साफ')}</button>` : ''}
              </div>
            </div>
            <div class="test-scope-scroll ${isUr ? 'rtl-urdu urdu-text' : ''}" ${isUr ? 'dir="rtl" lang="ur"' : ''}>
              ${(sub.units || []).map(unit => {
                const unitChapters = (sub.chapterSummaries || []).filter(c => (unit.chapterIds || []).includes(c.id));
                const expanded = testHubExpandedUnits.has(unit.id);
                const uSt = hubTreeStates.units.get(unit.id);
                const selectedInUnit = unitChapters.filter(c => {
                  const cs = hubTreeStates.chapters.get(c.id);
                  return Boolean((cs && (cs.checked || cs.indeterminate)) || testHubSelectedChapters.has(c.id));
                }).length;
                const allInUnitSelected = Boolean(uSt && uSt.checked);
                const unitIndet = Boolean(uSt && uSt.indeterminate);
                const unitTitle = isUr ? `${unit.roman} — ${unit.titleHindi}` : `${unit.roman} · ${useEn && unit.titleEnglish ? unit.titleEnglish : unit.titleHindi}`;
                return `
                  <div class="unit-accordion">
                    <div class="unit-check-row">
                      <input type="checkbox" class="hub-unit-check" data-hub-unit="${esc(unit.id)}" ${allInUnitSelected ? 'checked' : ''} ${unitIndet ? 'data-indeterminate="true"' : ''} />
                      <button type="button" class="unit-expand-btn" data-toggle-hub-unit="${esc(unit.id)}">
                        <div style="min-width:0;flex:1;">
                          <div style="font-size:12.6px;font-weight:800;color:var(--ink);line-height:1.4;word-break:break-word;">${esc(unitTitle)}</div>
                          <div style="font-size:10.8px;color:var(--muted);margin-top:2px;">${unitChapters.length} Ch · ${esc(unit.bsebWeightage || '')}${selectedInUnit > 0 ? ` · ${selectedInUnit} ${t('selected', 'चयनित')}` : ''}</div>
                        </div>
                        <span style="font-size:11px;color:var(--muted);font-weight:800;flex-shrink:0;margin-top:2px;">${expanded ? '▲' : '▼'}</span>
                      </button>
                    </div>
                    ${expanded ? `<div class="unit-acc-body">
                      ${unitChapters.map(ch => {
                        const chSt = hubTreeStates.chapters.get(ch.id);
                        const checked = Boolean(chSt && chSt.checked);
                        const chIndet = Boolean(chSt && chSt.indeterminate);
                        const chProg = prog.byChapter[ch.id];
                        const chName = isUr ? `سبق ${ch.id}: ${ch.titleHindi}` : `Ch ${ch.id}: ${chapterDisplayTitle(ch, useEn)}`;
                        return `<label class="ch-check-item" data-sub-id="${esc(sub.id)}"><span class="ch-check-main"><input type="checkbox" class="hub-ch-check" value="${ch.id}" ${checked ? 'checked' : ''} ${chIndet ? 'data-indeterminate="true"' : ''} /><span style="min-width:0;flex:1;word-break:break-word;"><strong>${esc(chName)}</strong>${chIndet && chSt ? ` <small style="color:var(--brand);font-weight:700;">(${chSt.selectedCount}/${chSt.totalCount})</small>` : ''}</span></span>${chProg ? `<span class="ch-done-tag ${chProg.pct >= 75 ? 'strong' : chProg.pct >= 50 ? 'practice' : 'weak'}">✓ ${chProg.pct}%</span>` : ''}</label>`;
                      }).join('')}
                    </div>` : ''}
                  </div>`;
              }).join('')}
            </div>
          </div>
        ` : ''}
      </div>

      <section class="smart-builder-card">
        <div class="sb-section-label">${t('1-Tap Smart Presets', '1-टैप स्मार्ट प्रीसेट')}</div>
        <div class="sb-preset-rail">
          <button type="button" class="sb-preset-pill ${testBuilderPreset === 'weak' ? 'active' : ''}" data-p-sb-preset="weak">⚡ ${t('Weak Topics Fix', 'कमज़ोर टॉपिक सुधार')}</button>
          <button type="button" class="sb-preset-pill ${testBuilderPreset === 'unseen' ? 'active' : ''}" data-p-sb-preset="unseen">🆕 ${t('Unseen Only', 'केवल नए प्रश्न')}</button>
          <button type="button" class="sb-preset-pill ${testBuilderPreset === 'board_vvi' ? 'active' : ''}" data-p-sb-preset="board_vvi">🔥 ${t('2011–2026 Board VVI', '2011–2026 बोर्ड VVI')}</button>
          <button type="button" class="sb-preset-pill ${testBuilderPreset === 'blitz' ? 'active' : ''}" data-p-sb-preset="blitz">⏱ ${t('15-Min Blitz', '15-मिनट ब्लिट्ज़')}</button>
        </div>

        <div class="sb-section-label" style="margin-top:10px;">${t('Difficulty Layer', 'कठिनाई स्तर')}</div>
        <div class="sb-layer-pills">
          <button type="button" class="sb-pill ${targetLayerMode === 'progressive' && targetActiveLayer === 1 ? 'active' : ''}" data-p-sb-layer="1">L1 ${t('Easy', 'आसान')}</button>
          <button type="button" class="sb-pill ${targetLayerMode === 'progressive' && targetActiveLayer === 2 ? 'active' : ''}" data-p-sb-layer="2">L2 NCERT</button>
          <button type="button" class="sb-pill ${targetLayerMode === 'progressive' && targetActiveLayer === 3 ? 'active' : ''}" data-p-sb-layer="3">L3 ${t('Board VVI', 'बोर्ड VVI')}</button>
          <button type="button" class="sb-pill ${targetLayerMode === 'progressive' && targetActiveLayer === 4 ? 'active' : ''}" data-p-sb-layer="4">L4 ${t('Hard/HOTS', 'कठिन/HOTS')}</button>
          <button type="button" class="sb-pill ${targetLayerMode === 'blend' ? 'active' : ''}" data-p-sb-layer="blend">⚖️ ${t('Smart Blend', 'स्मार्ट ब्लेंड')}</button>
        </div>

        ${targetLayerMode === 'blend' ? `
          <div class="target-blend-panel" style="margin-top:8px;">
            <div class="target-slider-row"><label>L1 ${t('Easy', 'आसान')}</label><input type="range" min="0" max="100" step="5" value="${targetBlend.l1}" data-p-blend="l1" /><span>${targetBlend.l1}%</span></div>
            <div class="target-slider-row"><label>L2 NCERT</label><input type="range" min="0" max="100" step="5" value="${targetBlend.l2}" data-p-blend="l2" /><span>${targetBlend.l2}%</span></div>
            <div class="target-slider-row"><label>L3 ${t('Board VVI', 'बोर्ड VVI')}</label><input type="range" min="0" max="100" step="5" value="${targetBlend.l3}" data-p-blend="l3" /><span>${targetBlend.l3}%</span></div>
            <div class="target-slider-row"><label>L4 ${t('Hard', 'कठिन')}</label><input type="range" min="0" max="100" step="5" value="${targetBlend.l4}" data-p-blend="l4" /><span>${targetBlend.l4}%</span></div>
          </div>` : ''}

        <div class="sb-config-grid">
          <div>
            <div class="sb-config-lbl">${t('Question Format', 'प्रश्न प्रारूप')}</div>
            <div class="sb-chip-row">
              <button type="button" class="sb-mini-chip ${testBuilderFormat === 'mcq' ? 'active' : ''}" data-p-sb-format="mcq">${t('MCQs Only', 'केवल MCQ')}</button>
              <button type="button" class="sb-mini-chip ${testBuilderFormat === 'mcq_ar' ? 'active' : ''}" data-p-sb-format="mcq_ar">${t('MCQs + A-R', 'MCQ + A-R')}</button>
              <button type="button" class="sb-mini-chip ${testBuilderFormat === 'full_subj' ? 'active' : ''}" data-p-sb-format="full_subj">${t('Full + 2M/5M', 'पूर्ण + 2M/5M')}</button>
            </div>
          </div>
          <div>
            <div class="sb-config-lbl">${t('Grading Mode', 'मूल्यांकन मोड')}</div>
            <div class="sb-chip-row">
              <button type="button" class="sb-mini-chip ${testBuilderGrading === 'instant' ? 'active' : ''}" data-p-sb-grading="instant">⚡ ${t('Instant Feedback', 'तुरंत उत्तर')}</button>
              <button type="button" class="sb-mini-chip ${testBuilderGrading === 'exam' ? 'active' : ''}" data-p-sb-grading="exam">📋 ${t('Exam Simulation', 'परीक्षा मोड')}</button>
            </div>
          </div>
          <div>
            <div class="sb-config-lbl">${t('Question Count', 'प्रश्नों की संख्या')}</div>
            <div class="sb-chip-row">
              ${[10, 20, 35, 50, 70].map(g => `<button type="button" class="sb-mini-chip ${targetDailyGoal === g ? 'active' : ''}" data-p-target-goal="${g}">${g} Q</button>`).join('')}
            </div>
          </div>
          <div>
            <div class="sb-config-lbl">${t('Timer', 'समय सीमा')}</div>
            <div class="sb-chip-row">
              <button type="button" class="sb-mini-chip ${testBuilderTimer === 'auto' ? 'active' : ''}" data-p-sb-timer="auto">${t('Auto Pace', 'ऑटो')}</button>
              <button type="button" class="sb-mini-chip ${testBuilderTimer === 'custom_15' ? 'active' : ''}" data-p-sb-timer="custom_15">15m</button>
              <button type="button" class="sb-mini-chip ${testBuilderTimer === 'custom_30' ? 'active' : ''}" data-p-sb-timer="custom_30">30m</button>
              <button type="button" class="sb-mini-chip ${testBuilderTimer === 'custom_60' ? 'active' : ''}" data-p-sb-timer="custom_60">60m</button>
              <button type="button" class="sb-mini-chip ${testBuilderTimer === 'untimed' ? 'active' : ''}" data-p-sb-timer="untimed">∞ ${t('Untimed', 'असीमित')}</button>
            </div>
          </div>
        </div>

        <div class="sb-launch-footer">
          <span class="sb-unseen-badge">✨ ${liveUnseenCount} ${t('unseen questions ready', 'नए प्रश्न तैयार')}</span>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-left:auto;">
            <button type="button" class="btn sb-live-btn" id="btnPortalGoLiveSection" title="${t('Publish this selected section live with a Dashboard popup alert', 'इस चयनित खंड को डैशबोर्ड पॉपअप के साथ लाइव करें')}">🔴 ${t('Go Live', 'लाइव टेस्ट बनाएँ')}</button>
            <button type="button" class="btn btn-primary sb-start-cta" id="btnPortalLaunchLayeredTarget">🚀 ${t('Start Custom Test', 'कस्टम टेस्ट शुरू करें')}</button>
          </div>
        </div>
      </section>

      <div class="test-mode-grid-2" style="margin-top:10px;">
        <button type="button" class="test-mode-card primary-mode" id="btnHubLaunchBoard">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;width:100%;">
            <span class="test-mode-title">🎯 ${t(`Live ${bp.totalMarks}M Board Exam`, `लाइव ${bp.totalMarks}M बोर्ड परीक्षा`)}</span>
            ${subBestPct !== null ? `<span class="best-score-badge">🏆 ${subBestPct}%</span>` : ''}
          </div>
          <span class="test-mode-sub">3h 15m · ${bp.mcqTotal}→${bp.mcqCap} MCQ · ${bp.shortTotal}→${bp.shortCap} (2M) · ${bp.longTotal}→${bp.longCap} (5M)</span>
        </button>
        <button type="button" class="test-mode-card" data-test-hub-panel="series">
          <span class="test-mode-title">📚 ${t('2018–2027 Official Papers', '2018–2027 मॉडल व बोर्ड पेपर')}</span>
          <span class="test-mode-sub">${subCatalog.length} ${t('Setup, Model & Sent-Up Sets', 'सेटअप, मॉडल व सेंट-अप सेट्स')} →</span>
        </button>
      </div>
    `;

    const seriesPanelHtml = `
      <div class="cat-strip" role="tablist" style="margin-top:2px;">
        ${subTabs.map(st => `<button type="button" class="cat-chip ${testHubSubTab === st.id ? 'active' : ''}" data-hub-subtab="${st.id}">${esc(st.label)}</button>`).join('')}
      </div>
      ${listHtml}
    `;

    const html = `
      <div class="test-hub-compact-hdr">
        <button type="button" class="th-back-btn" id="btnTestBackSubjects" aria-label="${t('Back', 'वापस')}">‹</button>
        <div class="th-title-wrap">
          <div class="th-title-main">${esc(isUr ? subjectShortLabel(sub) : (useEn ? sub.nameEnglish : sub.nameHindi))}</div>
          <span class="th-mastery-pill">${prog.completedCount}/${prog.totalChapters}${prog.avgAccuracy > 0 ? ` · ${prog.avgAccuracy}%` : ''}</span>
        </div>
        <button type="button" class="th-print-btn" id="btnTestHubPrintScope" title="${t('Print A4 Paper', 'A4 पेपर प्रिंट')}">🖨</button>
      </div>

      ${resumableSub ? `
        <div class="th-resume-banner">
          <div style="min-width:0;flex:1;">
            <div style="font-size:12px;font-weight:800;color:var(--brand-dark);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">⏸ ${esc(resumableSub.title)}</div>
            <div style="font-size:11px;color:var(--muted);">${Object.keys(resumableSub.mcqAnswers || {}).length}/${(resumableSub.mcqs || []).length} ${t('answered', 'हल')}${resumableSub.durationMinutes > 0 ? ` · ⏱ ${Math.max(1, Math.ceil((resumableSub.remainingSec || 0) / 60))}m` : ''}</div>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="btnPortalHubResume">▶ ${t('Resume', 'जारी रखें')}</button>
        </div>` : ''}

      <div class="test-panel-seg" role="tablist">
        <button type="button" class="test-panel-btn ${testHubPanel === 'practice' ? 'active' : ''}" data-test-hub-panel="practice">🎯 ${t('Smart Practice & Exam', 'स्मार्ट अभ्यास व परीक्षा')}</button>
        <button type="button" class="test-panel-btn ${testHubPanel === 'series' ? 'active' : ''}" data-test-hub-panel="series">📚 ${t('Test Series & Papers', 'टेस्ट सीरीज़ व मॉडल पेपर')}</button>
      </div>

      ${testHubPanel === 'practice' ? practicePanelHtml : seriesPanelHtml}
      ${renderBottomSheetHtml()}
    `;

    document.getElementById('app').innerHTML = html;
    bindArchiveEvents();
    bindBottomSheetEvents();
  }

  function launchSavedQuestionsQuiz(subjectFilter) {
    const list = savedQuestions.filter(q => isSubjectEnabled(q.subjectId) && (!subjectFilter || q.subjectId === subjectFilter));
    if (!list.length) return;
    const primarySubId = subjectFilter || list[0].subjectId;
    const subObj = subjectSummaryById(primarySubId);
    const mcqs = list.filter(x => x.kind === 'mcq').map(x => sanitizeMcq({
      question: x.question,
      questionEn: x.questionEn,
      options: x.options || ['A', 'B', 'C', 'D'],
      optionsEn: x.optionsEn,
      correctIndex: x.correctIndex || 0,
      explanation: x.explanation || '',
      explanationEn: x.explanationEn || '',
      year: x.year || '',
      chapterId: x.chapterId || 1
    }));
    const shorts = list.filter(x => x.kind === 'short').map(x => sanitizeSubjective({
      question: x.question, questionEn: x.questionEn, answerPoints: x.answerPoints || [], answerPointsEn: x.answerPointsEn || [], year: x.year || '', chapterId: x.chapterId || 1
    }));
    const longs = list.filter(x => x.kind === 'long').map(x => sanitizeSubjective({
      question: x.question, questionEn: x.questionEn, answerPoints: x.answerPoints || [], answerPointsEn: x.answerPointsEn || [], year: x.year || '', chapterId: x.chapterId || 1
    }));
    const savedSess = {
      id: 'saved-' + Date.now(),
      subjectId: primarySubId,
      subjectHindi: (subObj && subObj.nameHindi) || primarySubId,
      title: t('Saved Questions Revision Quiz', 'सहेजे गए प्रश्नों का रिवीज़न टेस्ट') + (subObj ? ' — ' + subObj.nameHindi : ''),
      durationMinutes: Math.max(15, Math.ceil((mcqs.length + shorts.length * 2 + longs.length * 4) * 1.2)),
      remainingSec: Math.max(15, Math.ceil((mcqs.length + shorts.length * 2 + longs.length * 4) * 1.2)) * 60,
      practiceMode: 'instant',
      mcqChoiceCap: Math.max(1, mcqs.length),
      shortChoiceCap: shorts.length,
      longChoiceCap: longs.length,
      mcqs: mcqs,
      shortQuestions: shorts,
      longQuestions: longs,
      mcqAnswers: {}, shortDrafts: {}, shortScores: {}, shortRevealed: {},
      longDrafts: {}, longScores: {}, longRevealed: {},
      submitted: false, resultSummary: null
    };
    requestLaunchExamPortal(savedSess);
  }

  function bindArchiveEvents() {
    bindSubHeaderQuickActions();
    const histShortcut = document.getElementById('btnTestsOpenHistoryHub');
    if (histShortcut) {
      histShortcut.onclick = function () {
        testHistoryHubOpenPortal = true;
        reviewingHistoryIdPortal = null;
        testHistoryTabPortal = 'history';
        renderPortalFeatureOverlays();
      };
    }
    document.querySelectorAll('[data-open-test-sub]').forEach(btn => {
      btn.onclick = function () {
        testHubSubjectId = this.getAttribute('data-open-test-sub');
        testHubSubTab = 'setup2027';
        testHubSelectedChapters.clear();
        testHubSelectedTopicIds.clear();
        testHubSelectedSubTopicIds.clear();
        testHubExpandedUnits.clear();
        renderTestsView();
        window.scrollTo(0, 0);
      };
    });
    const backSubBtn = document.getElementById('btnTestBackSubjects');
    if (backSubBtn) {
      backSubBtn.onclick = function () {
        testHubSubjectId = null;
        testHubSelectedChapters.clear();
        testHubSelectedTopicIds.clear();
        testHubSelectedSubTopicIds.clear();
        renderTestsView();
      };
    }
    const allSavedBtn = document.getElementById('btnPracticeAllSaved');
    if (allSavedBtn) allSavedBtn.onclick = function () { launchSavedQuestionsQuiz(null); };
    const subSavedBtn = document.getElementById('btnPracticeSubSaved');
    if (subSavedBtn) subSavedBtn.onclick = function () { launchSavedQuestionsQuiz(testHubSubjectId); };
    document.querySelectorAll('[data-remove-saved-q]').forEach(btn => {
      btn.onclick = function () {
        const k = this.getAttribute('data-remove-saved-q');
        savedQuestions = savedQuestions.filter(x => x.key !== k);
        persistSavedQuestions();
        renderTestsView();
      };
    });
    syncIndeterminateCheckboxesPortal();
    document.querySelectorAll('[data-toggle-hub-unit]').forEach(btn => {
      btn.onclick = function () {
        const uid = this.getAttribute('data-toggle-hub-unit');
        if (testHubExpandedUnits.has(uid)) testHubExpandedUnits.delete(uid);
        else testHubExpandedUnits.add(uid);
        rerenderPortalPreservingScroll('.test-scope-scroll');
      };
    });
    document.querySelectorAll('.hub-unit-check').forEach(chk => {
      chk.onchange = function () {
        const uid = this.getAttribute('data-hub-unit');
        const sub = subjectSummaryById(testHubSubjectId);
        if (!sub) return;
        const toggled = toggleHierarchyNodePortal(testHubSubjectId, sub.units || [], testHubSelectedChapters, testHubSelectedTopicIds, testHubSelectedSubTopicIds, { kind: 'unit', unitId: uid, checked: this.checked });
        const compacted = compactHierarchyForApplyPortal(testHubSubjectId, toggled.chSet, toggled.tSet, toggled.sSet);
        testHubSelectedChapters = new Set(compacted.chapters);
        testHubSelectedTopicIds = compacted.topics;
        testHubSelectedSubTopicIds = compacted.subTopics;
        rerenderPortalPreservingScroll('.test-scope-scroll');
      };
    });
    document.querySelectorAll('.hub-ch-check').forEach(chk => {
      chk.onchange = function () {
        const cid = Number(this.value);
        const sub = subjectSummaryById(testHubSubjectId);
        if (!sub) return;
        const toggled = toggleHierarchyNodePortal(testHubSubjectId, sub.units || [], testHubSelectedChapters, testHubSelectedTopicIds, testHubSelectedSubTopicIds, { kind: 'chapter', chapterId: cid, checked: this.checked });
        const compacted = compactHierarchyForApplyPortal(testHubSubjectId, toggled.chSet, toggled.tSet, toggled.sSet);
        testHubSelectedChapters = new Set(compacted.chapters);
        testHubSelectedTopicIds = compacted.topics;
        testHubSelectedSubTopicIds = compacted.subTopics;
        rerenderPortalPreservingScroll('.test-scope-scroll');
      };
    });
    const selAllBtn = document.getElementById('btnHubSelectAllCh');
    if (selAllBtn) selAllBtn.onclick = function () {
      testHubSelectedChapters.clear();
      testHubSelectedTopicIds.clear();
      testHubSelectedSubTopicIds.clear();
      testHubScopeOpen = false;
      renderTestsView();
    };
    const toggleScopeBtn = document.getElementById('btnPortalToggleScope');
    if (toggleScopeBtn) toggleScopeBtn.onclick = function () {
      testHubScopeOpen = !testHubScopeOpen;
      renderTestsView();
    };
    const selEveryBtn = document.getElementById('btnPortalSelectEveryCh');
    if (selEveryBtn) selEveryBtn.onclick = function () {
      const sub = subjectSummaryById(testHubSubjectId);
      if (!sub) return;
      (sub.chapterSummaries || []).forEach(c => testHubSelectedChapters.add(c.id));
      renderTestsView();
    };
    const resumeBtn = document.getElementById('btnPortalHubResume');
    if (resumeBtn) resumeBtn.onclick = function () {
      if (!analytics.resumableTest) return;
      activeTest = analytics.resumableTest;
      activeSection = 'A';
      if (activeTest.practiceMode === 'timed' && activeTest.durationMinutes > 0) startTimer();
      renderTestsView();
    };
    const clearChBtn = document.getElementById('btnHubClearCh');
    if (clearChBtn) clearChBtn.onclick = function () {
      testHubSelectedChapters.clear();
      testHubSelectedTopicIds.clear();
      testHubSelectedSubTopicIds.clear();
      renderTestsView();
    };
    const clearTestsMultiTopicsBtn = document.getElementById('btnClearTestsMultiTopics');
    if (clearTestsMultiTopicsBtn) clearTestsMultiTopicsBtn.onclick = function () {
      testHubSelectedTopicIds.clear();
      testHubSelectedSubTopicIds.clear();
      renderTestsView();
    };

    const launchBoard = document.getElementById('btnHubLaunchBoard');
    if (launchBoard) {
      launchBoard.onclick = function () {
        const sub = subjectSummaryById(testHubSubjectId);
        if (!sub) return;
        const bp = getBoardBlueprint(sub.id);
        const chIds = Array.from(testHubSelectedChapters);
        const topicIds = Array.from(testHubSelectedTopicIds);
        const subTopicIds = Array.from(testHubSelectedSubTopicIds);
        const isFull = chIds.length === 0 && topicIds.length === 0 && subTopicIds.length === 0;
        const topicSuffix = (topicIds.length + subTopicIds.length) > 0 ? ` · ${topicIds.length + subTopicIds.length} Topics` : '';
        const title = (isFull ? 'BSEB 2027 Live Board Exam — ' : 'Selected Scope Board Test — ') + sub.nameHindi + (isFull ? '' : ` (${chIds.length || 'All'} Ch${topicSuffix})`);
        const sess = buildQuestionPool(sub.id, chIds, isFull ? bp.mcqTotal : Math.min(bp.mcqTotal, Math.max(20, (chIds.length || 2) * 12)), isFull ? bp.shortTotal : Math.min(bp.shortTotal, Math.max(6, (chIds.length || 2) * 4)), isFull ? bp.longTotal : Math.min(bp.longTotal, Math.max(2, (chIds.length || 1) * 2)), title, isFull ? bp.durationMin : Math.min(180, Math.max(30, (chIds.length || 2) * 25)), isFull, 'board', 'timed', null, topicIds, subTopicIds);
        sess.modeLabel = isFull ? '2027 Live Board Exam' : 'Selected Scope Board Test';
        requestLaunchExamPortal(sess);
      };
    }
    document.querySelectorAll('[data-test-hub-panel]').forEach(btn => {
      btn.onclick = function () {
        const p = this.getAttribute('data-test-hub-panel');
        testHubPanel = p === 'series' ? 'series' : 'practice';
        renderTestsView();
      };
    });
    document.querySelectorAll('[data-p-sb-preset]').forEach(btn => {
      btn.onclick = function () {
        const p = this.getAttribute('data-p-sb-preset') || '';
        testBuilderPreset = (testBuilderPreset === p) ? '' : p;
        if (testBuilderPreset === 'blitz') { testBuilderTimer = 'custom_15'; targetDailyGoal = 20; }
        else if (testBuilderPreset === 'board_vvi') { targetLayerMode = 'progressive'; targetActiveLayer = 3; }
        renderTestsView();
      };
    });
    document.querySelectorAll('[data-p-sb-layer]').forEach(btn => {
      btn.onclick = function () {
        const v = this.getAttribute('data-p-sb-layer') || '1';
        testBuilderPreset = '';
        if (v === 'blend') targetLayerMode = 'blend';
        else { targetLayerMode = 'progressive'; targetActiveLayer = Math.max(1, Math.min(4, Number(v) || 1)); }
        renderTestsView();
      };
    });
    document.querySelectorAll('[data-p-sb-format]').forEach(btn => {
      btn.onclick = function () {
        testBuilderFormat = this.getAttribute('data-p-sb-format') || 'mcq';
        renderTestsView();
      };
    });
    document.querySelectorAll('[data-p-sb-grading]').forEach(btn => {
      btn.onclick = function () {
        testBuilderGrading = this.getAttribute('data-p-sb-grading') === 'exam' ? 'exam' : 'instant';
        renderTestsView();
      };
    });
    document.querySelectorAll('[data-p-sb-timer]').forEach(btn => {
      btn.onclick = function () {
        testBuilderTimer = this.getAttribute('data-p-sb-timer') || 'auto';
        renderTestsView();
      };
    });
    document.querySelectorAll('[data-p-target-goal]').forEach(btn => {
      btn.onclick = function () {
        targetDailyGoal = Number(this.getAttribute('data-p-target-goal') || 20);
        try { localStorage.setItem('bseb_daily_target_goal_v1', String(targetDailyGoal)); } catch (_e) {}
        if (window.AndroidBridge && window.AndroidBridge.setDailyTargetGoal) window.AndroidBridge.setDailyTargetGoal(targetDailyGoal);
        renderTestsView();
      };
    });
    document.querySelectorAll('[data-p-blend]').forEach(inp => {
      inp.oninput = function () {
        const k = this.getAttribute('data-p-blend');
        if (k && k in targetBlend) { targetBlend[k] = Number(this.value || 0); renderTestsView(); }
      };
    });
    const launchLayered = document.getElementById('btnPortalLaunchLayeredTarget');
    if (launchLayered) {
      launchLayered.onclick = function () {
        const sub = subjectSummaryById(testHubSubjectId);
        if (!sub) return;
        const chIds = Array.from(testHubSelectedChapters);
        const pool = gatherSubjectPools(sub.id, chIds, 'board');
        const allMcqs = pool.allMcqs || [];
        const goal = Math.max(10, Math.min(70, targetDailyGoal || 20));
        const mcqScope = `mcq_${sub.id}`;

        let workingPool = allMcqs;
        let presetLabel = '';
        if (testBuilderPreset === 'weak') {
          const weakChs = new Set();
          Object.values((quickRev && quickRev.topicStats) || {}).forEach(st => {
            if (st.subjectId === sub.id && ((st.errors || 0) > 0 || (st.total > 0 && st.correct / st.total < 0.7))) weakChs.add(st.chapterId);
          });
          Object.values((analytics && analytics.chapterStats) || {}).forEach(cs => {
            if (cs.subjectId === sub.id && cs.total > 0 && cs.correct / cs.total < 0.75) weakChs.add(cs.chapterId);
          });
          if (weakChs.size > 0) {
            const wm = allMcqs.filter(m => m.chapterId && weakChs.has(m.chapterId));
            if (wm.length >= Math.min(8, goal)) workingPool = wm;
          }
          presetLabel = t('Weak Topics Fix', 'कमज़ोर टॉपिक सुधार');
        } else if (testBuilderPreset === 'unseen') {
          const uo = allMcqs.filter(m => getSeenTsPortal(mcqScope, m.id || String(m.question || '').slice(0, 64)) === 0);
          if (uo.length > 0) workingPool = uo;
          presetLabel = t('Unseen Only', 'केवल नए प्रश्न');
        } else if (testBuilderPreset === 'board_vvi') {
          const vv = allMcqs.filter(m => classifyMcqLayerPortal(m) === 3 || Boolean(m.year));
          if (vv.length >= Math.min(10, goal)) workingPool = vv;
          presetLabel = t('2011–2026 Board VVI', '2011–2026 बोर्ड VVI');
        } else if (testBuilderPreset === 'blitz') {
          const re = /\d|unit|si|formula|law|value|ratio|नियम|मात्रक|मान|सूत्र|अभिक्रिया/i;
          const bl = allMcqs.filter(m => re.test(`${m.question || ''} ${m.questionEn || ''}`));
          if (bl.length >= Math.min(10, goal)) workingPool = bl;
          presetLabel = t('15-Min Blitz', '15-मिनट ब्लिट्ज़');
        }

        if (testBuilderFormat === 'mcq_ar') {
          const arRe = /assertion|reason|statement|कथन|कारण|अभिकथन|सत्य|असत्य/i;
          workingPool = workingPool.filter(m => arRe.test(`${m.question || ''} ${m.questionEn || ''}`)).concat(workingPool.filter(m => !arRe.test(`${m.question || ''} ${m.questionEn || ''}`)));
        }

        const byLayer = { 1: [], 2: [], 3: [], 4: [] };
        workingPool.forEach(m => { byLayer[classifyMcqLayerPortal(m)].push(m); });
        const pickL = (ln, cnt) => cnt <= 0 ? [] : sortByAntiRepetitionPortal(byLayer[ln], mcqScope, m => m.id || String(m.question || '').slice(0, 64), Date.now() + ln * 73).ordered.slice(0, cnt);
        let picked = [];
        let label = '';
        if (presetLabel) {
          picked = sortByAntiRepetitionPortal(workingPool, mcqScope, m => m.id || String(m.question || '').slice(0, 64), Date.now() + 131).ordered.slice(0, goal);
          if (picked.length < goal) {
            const seenIds = new Set(picked.map(m => m.id || m.question));
            const rest = sortByAntiRepetitionPortal(allMcqs.filter(m => !seenIds.has(m.id || m.question)), mcqScope, m => m.id || String(m.question || '').slice(0, 64), Date.now() + 277).ordered;
            picked = picked.concat(rest.slice(0, goal - picked.length));
          }
          label = presetLabel;
        } else if (targetLayerMode === 'progressive') {
          label = `L${targetActiveLayer} Target`;
          picked = pickL(targetActiveLayer, goal);
          if (picked.length < goal) {
            const seenIds = new Set(picked.map(m => m.id || m.question));
            const rest = sortByAntiRepetitionPortal(allMcqs.filter(m => !seenIds.has(m.id || m.question)), mcqScope, m => m.id || String(m.question || '').slice(0, 64), Date.now() + 211).ordered;
            picked = picked.concat(rest.slice(0, goal - picked.length));
          }
        } else {
          const sum = Math.max(1, targetBlend.l1 + targetBlend.l2 + targetBlend.l3 + targetBlend.l4);
          const c1 = Math.round((goal * targetBlend.l1) / sum);
          const c2 = Math.round((goal * targetBlend.l2) / sum);
          const c3 = Math.round((goal * targetBlend.l3) / sum);
          const c4 = Math.max(0, goal - c1 - c2 - c3);
          label = `Smart Blend (${targetBlend.l1}/${targetBlend.l2}/${targetBlend.l3}/${targetBlend.l4})`;
          picked = pickL(1, c1).concat(pickL(2, c2), pickL(3, c3), pickL(4, c4));
          if (picked.length < goal) {
            const seenIds = new Set(picked.map(m => m.id || m.question));
            const rest = sortByAntiRepetitionPortal(allMcqs.filter(m => !seenIds.has(m.id || m.question)), mcqScope, m => m.id || String(m.question || '').slice(0, 64), Date.now() + 311).ordered;
            picked = picked.concat(rest.slice(0, goal - picked.length));
          }
        }

        let shorts = [];
        let longs = [];
        if (testBuilderFormat === 'full_subj') {
          shorts = seededShuffle(pool.allShorts || [], Date.now() + 55).slice(0, Math.min(8, (pool.allShorts || []).length));
          longs = seededShuffle(pool.allLongs || [], Date.now() + 89).slice(0, Math.min(3, (pool.allLongs || []).length));
        }

        recordSeenBatchPortal(mcqScope, picked.map(m => m.id || String(m.question || '').slice(0, 64)));
        let durMin = Math.max(10, Math.round(picked.length * 1.1) + shorts.length * 3 + longs.length * 7);
        if (testBuilderTimer === 'custom_15' || testBuilderPreset === 'blitz') durMin = 15;
        else if (testBuilderTimer === 'custom_30') durMin = 30;
        else if (testBuilderTimer === 'custom_60') durMin = 60;
        else if (testBuilderTimer === 'untimed') durMin = 0;

        const pMode = testBuilderGrading === 'exam' ? 'timed' : 'instant';
        requestLaunchExamPortal({
          id: `target-${Date.now()}`,
          subjectId: sub.id,
          subjectHindi: sub.nameHindi,
          title: `🎯 ${label} · ${sub.nameHindi} (${picked.length} Q${shorts.length ? ` + ${shorts.length}S/${longs.length}L` : ''})`,
          modeLabel: pMode === 'timed' ? 'Smart Timed Exam' : 'Smart Practice',
          durationMinutes: durMin,
          remainingSec: durMin * 60,
          practiceMode: pMode,
          mcqChoiceCap: picked.length,
          shortChoiceCap: shorts.length,
          longChoiceCap: longs.length,
          mcqs: picked,
          shortQuestions: shorts,
          longQuestions: longs,
          mcqAnswers: {},
          shortDrafts: {},
          shortScores: {},
          shortRevealed: {},
          longDrafts: {},
          longScores: {},
          longRevealed: {},
          submitted: false,
          resultSummary: null
        });
      };
    }
    const goLiveBtn = document.getElementById('btnPortalGoLiveSection');
    if (goLiveBtn) {
      goLiveBtn.onclick = function () {
        const sub = subjectSummaryById(testHubSubjectId);
        if (!sub) return;
        const chIds = Array.from(testHubSelectedChapters);
        const goal = Math.max(10, Math.min(70, targetDailyGoal || 20));
        let durMin = Math.max(15, Math.round(goal * 1.1));
        if (testBuilderTimer === 'custom_15' || testBuilderPreset === 'blitz') durMin = 15;
        else if (testBuilderTimer === 'custom_30') durMin = 30;
        else if (testBuilderTimer === 'custom_60') durMin = 60;
        const subName = studyMedium === 'en' ? sub.nameEnglish : sub.nameHindi;
        const scopeLbl = chIds.length ? `Ch ${chIds.slice(0, 4).join(',')}${chIds.length > 4 ? '…' : ''}` : t('Full Syllabus', 'पूर्ण पाठ्यक्रम');
        const nowMs = Date.now();
        const livePayload = {
          id: `sec_${nowMs}`,
          title: `🔴 Live ${subName} (${scopeLbl} · ${goal} Qs)`,
          subject_id: sub.id,
          pattern: `custom_${goal}`,
          chapters_csv: chIds.join(','),
          duration_minutes: durMin,
          starts_at: new Date(nowMs).toISOString(),
          ends_at: new Date(nowMs + 90 * 60000).toISOString(),
          is_active: true,
          updated_at: new Date(nowMs).toISOString()
        };
        portalDismissedLivePopupId = '';
        try { sessionStorage.removeItem('bseb_portal_dismissed_live_popup_id'); } catch (_e) {}
        if (window.AndroidBridge && typeof window.AndroidBridge.publishSectionLiveTest === 'function') {
          window.AndroidBridge.publishSectionLiveTest(JSON.stringify(livePayload));
        }
        triggerCompletionPop(t('🔴 Selected section is now LIVE! Dashboard popup alert triggered.', '🔴 चयनित खंड अब लाइव है! डैशबोर्ड पर पॉपअप अलर्ट दिखेगा।'));
      };
    }
    const printScopeBtn = document.getElementById('btnTestHubPrintScope');
    if (printScopeBtn) {
      printScopeBtn.onclick = function () {
        const sub = subjectSummaryById(testHubSubjectId);
        if (!sub) return;
        const bp = getBoardBlueprint(sub.id);
        const chIds = Array.from(testHubSelectedChapters);
        const topicIds = Array.from(testHubSelectedTopicIds);
        const subTopicIds = Array.from(testHubSelectedSubTopicIds);
        const isFull = chIds.length === 0 && topicIds.length === 0 && subTopicIds.length === 0;
        const title = `BSEB 2027 Question Paper — ${sub.nameHindi}` + (isFull ? ' (Full Board)' : ` (Ch ${chIds.join(', ') || 'Scoped'})`);
        const sess = buildQuestionPool(sub.id, chIds, isFull ? bp.mcqTotal : Math.min(bp.mcqTotal, Math.max(20, (chIds.length || 2) * 12)), isFull ? bp.shortTotal : Math.min(bp.shortTotal, Math.max(6, (chIds.length || 2) * 3)), isFull ? bp.longTotal : Math.min(bp.longTotal, Math.max(2, (chIds.length || 1))), title, isFull ? bp.durationMin : 90, isFull, 'board', 'timed', null, topicIds, subTopicIds);
        printSessionAsA4Pdf(sess);
      };
    }
    document.querySelectorAll('[data-hub-subtab]').forEach(b => {
      b.onclick = function () {
        testHubSubTab = this.getAttribute('data-hub-subtab');
        renderTestsView();
      };
    });
    document.querySelectorAll('[data-start-set]').forEach(b => {
      b.onclick = function () {
        startCatalogSetById(this.getAttribute('data-start-set'));
      };
    });
    document.querySelectorAll('[data-print-set]').forEach(b => {
      b.onclick = function () {
        const id = this.getAttribute('data-print-set');
        const item = getPracticeSetsCatalog().find(x => x.id === id);
        if (item) {
          const session = buildSessionFromCatalogItem(item, 'timed');
          printSessionAsA4Pdf(session);
        }
      };
    });
  }

  // ================= FULLSCREEN CBT EXAM ENGINE + 5-STATUS PALETTE + POST-SUBMIT ANALYTICS =================
  function renderCbtPaletteDrawerHtmlPortal(cur) {
    if (!cbtPaletteOpen || cur.submitted) return '';
    const secs = [];
    if (cur.mcqs.length) secs.push({ id: 'A', label: t('Sec A · MCQ', 'खंड A · MCQ') });
    if (cur.shortQuestions.length) secs.push({ id: 'B', label: t('Sec B · 2M', 'खंड B · 2M') });
    if (cur.longQuestions.length) secs.push({ id: 'C', label: t('Sec C · 5M', 'खंड C · 5M') });
    const palSec = secs.some(s => s.id === cbtPaletteSec) ? cbtPaletteSec : activeSection;
    const cnt = getCbtSectionCountsPortal(cur, palSec);
    const curIdx = (cur.currentIdx && cur.currentIdx[palSec]) || 0;
    let tiles = '';
    for (let i = 0; i < cnt.total; i++) {
      const st = getCbtTileStatusPortal(cur, palSec, i);
      const isCur = palSec === activeSection && i === curIdx;
      tiles += `<button type="button" class="cbt-tile st-${st} ${isCur ? 'is-current' : ''}" data-pal-jump="${palSec}:${i}" aria-label="Q${i + 1} ${st}">${i + 1}${st === 'answered-marked' ? '<span class="cbt-tile-check">✓</span>' : ''}</button>`;
    }
    return `
      <div class="cbt-palette-backdrop" id="cbtPaletteBackdrop" data-exam-theme="${cbtExamThemePortal}">
        <aside class="cbt-palette-drawer" role="dialog" aria-label="Question Palette">
          <div class="cbt-palette-head">
            <div>
              <div style="font-size:14px;font-weight:900;color:var(--ink);">⊞ ${t('Question Palette', 'प्रश्न पैलेट')}</div>
              <div style="font-size:11.2px;color:var(--muted);">${t(`Attempted ${cnt.totalAttempted}/${cnt.cap} max`, `प्रयास ${cnt.totalAttempted}/${cnt.cap} अधिकतम`)}</div>
            </div>
            <button type="button" class="btn btn-sm" id="btnCloseCbtPalette">✕</button>
          </div>
          <div class="cbt-palette-body">
            <div class="cbt-palette-legend">
              <div class="cbt-legend-item"><span class="cbt-legend-dot st-answered"></span><span>${t('Answered', 'उत्तरित')} (${cnt.answered})</span></div>
              <div class="cbt-legend-item"><span class="cbt-legend-dot st-not-answered"></span><span>${t('Not Answered', 'अनुत्तरित')} (${cnt.notAnswered})</span></div>
              <div class="cbt-legend-item"><span class="cbt-legend-dot st-marked"></span><span>${t('Marked Review', 'समीक्षा चिह्नित')} (${cnt.marked})</span></div>
              <div class="cbt-legend-item"><span class="cbt-legend-dot st-answered-marked">✓</span><span>${t('Ans & Marked', 'उत्तर+समीक्षा')} (${cnt.answeredMarked})</span></div>
              <div class="cbt-legend-item"><span class="cbt-legend-dot st-not-visited"></span><span>${t('Not Visited', 'अदेखा')} (${cnt.notVisited})</span></div>
            </div>
            ${secs.length > 1 ? `<div class="cbt-sec-switcher" style="padding-top:0;margin-bottom:8px;">${secs.map(s => `<button type="button" class="cbt-sec-tab ${s.id === palSec ? 'active' : ''}" data-pal-sec="${s.id}">${s.label}</button>`).join('')}</div>` : ''}
            <div class="cbt-palette-grid">${tiles}</div>
          </div>
          <div class="cbt-palette-foot">
            <button type="button" class="btn btn-sm" style="flex:1;" id="btnPalSaveLater">⏸ ${t('Save & Exit', 'सेव व बाहर')}</button>
            <button type="button" class="cbt-submit-hdr-btn" style="flex:1;justify-content:center;" id="btnPalOpenSubmit">✓ ${t('Submit Exam', 'परीक्षा सबमिट')}</button>
          </div>
        </aside>
      </div>
    `;
  }

  function renderCbtSubmitConfirmModalHtmlPortal(cur) {
    if (!cbtSubmitConfirmOpen || cur.submitted) return '';
    const rows = [];
    if (cur.mcqs.length) rows.push({ label: t('Sec A (Objective MCQ)', 'खंड A (वस्तुनिष्ठ)'), c: getCbtSectionCountsPortal(cur, 'A') });
    if (cur.shortQuestions.length) rows.push({ label: t('Sec B (2M Short)', 'खंड B (2 अंक लघु)'), c: getCbtSectionCountsPortal(cur, 'B') });
    if (cur.longQuestions.length) rows.push({ label: t('Sec C (5M Long)', 'खंड C (5 अंक दीर्घ)'), c: getCbtSectionCountsPortal(cur, 'C') });
    return `
      <div class="cbt-submit-modal-backdrop" id="cbtSubmitBackdrop" data-exam-theme="${cbtExamThemePortal}">
        <div class="cbt-submit-modal" role="dialog" aria-label="Confirm Exam Submission">
          <div style="font-size:15.5px;font-weight:900;">✓ ${t('Submit Exam for AI Evaluation?', 'AI मूल्यांकन के लिए परीक्षा सबमिट करें?')}</div>
          <div style="font-size:12px;color:var(--muted);margin-top:4px;">${t('All MCQ and written/scanned/dictated subjective answers will be automatically graded against NCERT marking keys.', 'सभी वस्तुनिष्ठ और लिखित/स्कैन/बोलकर लिखे दीर्घ उत्तरों का NCERT अंकन कुंजी से स्वतः मूल्यांकन होगा।')}</div>
          <table class="cbt-summary-table">
            <thead>
              <tr>
                <th>${t('Section', 'खंड')}</th>
                <th>${t('Ans', 'उत्तरित')}</th>
                <th>${t('Unans', 'अनुत्तरित')}</th>
                <th>${t('Marked', 'चिह्नित')}</th>
                <th>${t('Not Visited', 'अदेखा')}</th>
              </tr>
            </thead>
            <tbody>
              ${rows.map(r => `<tr><td>${r.label} <span style="color:var(--muted);font-weight:600;">(max ${r.c.cap})</span></td><td style="color:#059669;font-weight:800;">${r.c.totalAttempted}</td><td style="color:#dc2626;font-weight:800;">${r.c.notAnswered}</td><td style="color:#7c3aed;font-weight:800;">${r.c.marked + r.c.answeredMarked}</td><td>${r.c.notVisited}</td></tr>`).join('')}
            </tbody>
          </table>
          <div style="display:flex;flex-direction:column;gap:8px;">
            <button type="button" class="cbt-submit-hdr-btn" style="justify-content:center;min-height:44px;font-size:13.5px;" id="btnConfirmFinalSubmit">✓ ${t('Confirm & Submit Exam Now', 'पुष्टि करें और परीक्षा सबमिट करें')}</button>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-sm" style="flex:1;min-height:42px;" id="btnCancelSubmitModal">← ${t('Return to Exam', 'परीक्षा पर लौटें')}</button>
              <button type="button" class="btn btn-sm" style="flex:1;min-height:42px;" id="btnSaveResumeLater">⏸ ${t('Save & Resume Later', 'सेव करें (बाद में जारी)')}</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderPostSubmitAnalyticsHtmlPortal(cur, useEnCbt, showBothCbt, enPrimary, isUrdu) {
    const r = cur.resultSummary || {};
    const sortedBreakdown = (r.chapterBreakdown || []).slice().sort((a, b) => (a.correct / Math.max(1, a.total)) - (b.correct / Math.max(1, b.total)));
    const weakChapterIds = sortedBreakdown.filter(cb => Math.round((cb.correct / Math.max(1, cb.total)) * 100) < 75).map(cb => cb.chapterId);
    const secTimes = r.sectionTimeSec || { A: 0, B: 0, C: 0 };
    const labels = isUrdu ? ['الف', 'ب', 'ج', 'د'] : ['A', 'B', 'C', 'D'];
    const mcqEvalP = evaluateBsebChoicePortal(cur.mcqAnswers, cur.mcqChoiceCap);

    const reviewItems = [];
    cur.mcqs.forEach((m, idx) => {
      const picked = cur.mcqAnswers[idx];
      const isPicked = picked !== undefined && picked !== null;
      const isCorrect = isPicked && Number(picked) === Number(m.correctIndex);
      const status = !isPicked ? 'unattempted' : (isCorrect ? 'correct' : 'wrong');
      reviewItems.push({ kind: 'mcq', idx, item: m, status, picked, isPicked, isCorrect, isIgnored: mcqEvalP.ignoredSet.has(idx) });
    });
    cur.shortQuestions.forEach((s, idx) => {
      const draft = String((cur.shortDrafts && cur.shortDrafts[idx]) || '').trim();
      const hasPhoto = Boolean(webOcrPreviews[`short_${idx}`]);
      const det = autoGradeDetails[`short_${idx}`];
      const attempted = draft.length > 0 || hasPhoto;
      const status = !attempted ? 'unattempted' : ((det && det.percentage >= 60) ? 'correct' : 'wrong');
      reviewItems.push({ kind: 'short', idx, item: s, status, draft, hasPhoto, det, maxMarks: 2 });
    });
    cur.longQuestions.forEach((l, idx) => {
      const draft = String((cur.longDrafts && cur.longDrafts[idx]) || '').trim();
      const hasPhoto = Boolean(webOcrPreviews[`long_${idx}`]);
      const det = autoGradeDetails[`long_${idx}`];
      const attempted = draft.length > 0 || hasPhoto;
      const status = !attempted ? 'unattempted' : ((det && det.percentage >= 60) ? 'correct' : 'wrong');
      reviewItems.push({ kind: 'long', idx, item: l, status, draft, hasPhoto, det, maxMarks: 5 });
    });

    const countAll = reviewItems.length;
    const countWrong = reviewItems.filter(x => x.status === 'wrong').length;
    const countCorrect = reviewItems.filter(x => x.status === 'correct').length;
    const countSubj = reviewItems.filter(x => x.kind !== 'mcq').length;
    const countUnatt = reviewItems.filter(x => x.status === 'unattempted').length;

    const filtered = reviewItems.filter(x => {
      if (cbtReviewFilter === 'wrong') return x.status === 'wrong';
      if (cbtReviewFilter === 'correct') return x.status === 'correct';
      if (cbtReviewFilter === 'subjective') return x.kind !== 'mcq';
      if (cbtReviewFilter === 'unattempted') return x.status === 'unattempted';
      return true;
    });

    let html = `
      <div class="subhdr-sticky" style="direction:ltr;">
        <div class="subhdr-title-wrap">
          <div class="subhdr-title">📊 ${esc(cur.title)}</div>
          <div class="subhdr-sub">${esc(cur.subjectHindi)} · ${t('Exam Analytics & AI Solution Review', 'परीक्षा विश्लेषण व AI उत्तर समीक्षा')}</div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm" id="btnPostSubmitOpenLeaderboard">🏆 ${t('Bihar Rank', 'बिहार रैंक')}</button>
          <button type="button" class="btn btn-sm" id="btnPostSubmitOpenHistory">📊 ${t('Test History', 'टेस्ट इतिहास')}</button>
          <button type="button" class="btn btn-sm" id="btnPrintActiveTest">📄 ${t('Print A4', 'प्रिंट A4')}</button>
          <button type="button" class="btn btn-primary btn-sm" id="btnBackToArchive">← ${directExamActivePortal ? t('Dashboard', 'डैशबोर्ड') : t('Tests Hub', 'टेस्ट हब')}</button>
        </div>
      </div>

      <div class="cbt-analytics-hero">
        <div class="cbt-analytics-head">
          <div>
            <div style="font-size:15.5px;font-weight:900;">${t('Official Scorecard & Performance', 'आधिकारिक स्कोरकार्ड व प्रदर्शन')}</div>
            <div style="font-size:11.8px;color:var(--muted);margin-top:2px;">${t('MCQ + Automated On-Device Subjective Grading', 'वस्तुनिष्ठ + स्वतः AI दीर्घ मूल्यांकन')}</div>
            <div class="integrity-shield-row">
              ${(r.focusSwitches || 0) === 0 && !r.autoSubmittedByProctor
                ? `<span class="integrity-badge verified">🔒 ${r.wasOffline ? t('100% Verified Offline · 0 Focus Switches', '100% ऑफ़लाइन सत्यापित · 0 स्विच') : t('Exam Integrity Verified · 0 Focus Switches', 'परीक्षा निष्ठा सत्यापित · 0 स्विच')}</span>`
                : (r.autoSubmittedByProctor
                  ? `<span class="integrity-badge danger">🚨 ${t(`Auto-Submitted by Proctor (${r.focusSwitches || 3}/3)`, `प्रॉक्टर द्वारा स्वतः सबमिट (${r.focusSwitches || 3}/3)`)}</span>`
                  : `<span class="integrity-badge warn">⚠️ ${t(`${r.focusSwitches} Focus Switch${(r.focusSwitches || 0) > 1 ? 'es' : ''} Detected`, `${r.focusSwitches} बार स्क्रीन छोड़ी गई`)}</span>`)}
            </div>
          </div>
          <div class="cbt-score-big">${formatHalfMarkPortal(r.totalEarned)} / ${r.totalMax} <span style="font-size:14px;">(${r.percentage || 0}%)</span></div>
        </div>
        <div class="cbt-kpi-grid">
          <div class="cbt-kpi-box"><div class="cbt-kpi-lbl">${t('Overall Score', 'कुल स्कोर')}</div><div class="cbt-kpi-val">${r.percentage || 0}%</div></div>
          <div class="cbt-kpi-box"><div class="cbt-kpi-lbl">${t('Accuracy', 'सटीकता')}</div><div class="cbt-kpi-val">${r.accuracyPct || 0}%</div></div>
          <div class="cbt-kpi-box"><div class="cbt-kpi-lbl">${t('Total Time', 'कुल समय')}</div><div class="cbt-kpi-val">${formatDurationShortPortal(r.totalTimeSec || 0)}</div></div>
          <div class="cbt-kpi-box"><div class="cbt-kpi-lbl">${t('Mistakes Logged', 'मिस्टेक बुक')}</div><div class="cbt-kpi-val" style="color:${(r.mistakesAddedCount || 0) > 0 ? 'var(--danger)' : 'var(--ok)'};">${r.mistakesAddedCount || 0}</div></div>
        </div>
        <div class="cbt-sec-time-grid">
          ${cur.mcqs.length ? `<div class="cbt-sec-time-card"><span><strong>Sec A (MCQ)</strong><br><span style="color:var(--muted);font-size:11px;">✓${r.mcqCorrectCount || 0} · ✗${r.mcqWrongCount || 0} · ⏱ ${formatDurationShortPortal(secTimes.A)}</span></span><strong>${r.mcqEarned}/${r.mcqMax}</strong></div>` : ''}
          ${cur.shortQuestions.length ? `<div class="cbt-sec-time-card"><span><strong>Sec B (2M)</strong><br><span style="color:var(--muted);font-size:11px;">${t('Attempted', 'प्रयास')}: ${r.shortAttemptedCount || 0} · ⏱ ${formatDurationShortPortal(secTimes.B)}</span></span><strong>${formatHalfMarkPortal(r.shortEarned)}/${r.shortMax}</strong></div>` : ''}
          ${cur.longQuestions.length ? `<div class="cbt-sec-time-card"><span><strong>Sec C (5M)</strong><br><span style="color:var(--muted);font-size:11px;">${t('Attempted', 'प्रयास')}: ${r.longAttemptedCount || 0} · ⏱ ${formatDurationShortPortal(secTimes.C)}</span></span><strong>${formatHalfMarkPortal(r.longEarned)}/${r.longMax}</strong></div>` : ''}
        </div>
        ${((r.mcqIgnoredExtra || 0) > 0 || (r.shortIgnoredExtra || 0) > 0 || (r.longIgnoredExtra || 0) > 0) ? `
          <div class="bseb-excess-alert" style="margin-top:8px;">
            <strong>📋 ${t('BSEB 50% Rule Applied:', 'BSEB 50% नियम लागू:')}</strong>
            ${(r.mcqIgnoredExtra || 0) > 0 ? `<span>Sec A: ${r.mcqIgnoredExtra} ${t('extra ignored', 'अतिरिक्त अमान्य')}</span>` : ''}
            ${(r.shortIgnoredExtra || 0) > 0 ? `<span> · Sec B: ${r.shortIgnoredExtra} ${t('extra ignored', 'अतिरिक्त अमान्य')}</span>` : ''}
            ${(r.longIgnoredExtra || 0) > 0 ? `<span> · Sec C: ${r.longIgnoredExtra} ${t('extra ignored', 'अतिरिक्त अमान्य')}</span>` : ''}
          </div>
        ` : ''}
        ${Array.isArray(r.weakSubTopics) && r.weakSubTopics.length ? `
          <div style="margin-top:10px;padding:9px 11px;border-radius:10px;border:1px solid rgba(220,38,38,.28);background:rgba(220,38,38,.06);">
            <div style="font-size:12.2px;font-weight:800;color:var(--danger);margin-bottom:5px;">🎯 ${t('Weak NCERT Sub-Topics Added to Mistake Book', 'कमज़ोर NCERT उप-टॉपिक (मिस्टेक बुक में जुड़े)')} (${r.weakSubTopics.length})</div>
            <div style="display:flex;flex-wrap:wrap;gap:5px;">
              ${r.weakSubTopics.slice(0, 10).map(wt => `<span class="rubric-dim-chip"><strong>${wt.source === 'mcq' ? 'MCQ' : wt.source === 'short' ? '2M' : '5M'}</strong> · Ch ${wt.chapterId}: ${esc(wt.subTopicLabel)} (${esc(wt.scoreText)})</span>`).join('')}
            </div>
          </div>
        ` : ''}
        ${weakChapterIds.length ? `<div style="margin-top:10px;"><button type="button" class="btn btn-primary btn-sm" id="btnRetryWeakTopics" data-weak-chs="${weakChapterIds.join(',')}">🎯 ${t('Retry Weak Chapters Quiz', 'कमज़ोर अध्यायों का पुनः टेस्ट दें')} (${weakChapterIds.length} Ch)</button></div>` : ''}
        ${sortedBreakdown.length ? `
          <div class="diag-list" style="margin-top:10px;">
            ${sortedBreakdown.map(cb => {
              const p = Math.round((cb.correct / Math.max(1, cb.total)) * 100);
              const cls = p < 50 ? 'critical' : p < 75 ? 'needs-practice' : 'strong';
              const lbl = p < 50 ? t('Critical Weak', 'कमज़ोर') : p < 75 ? t('Needs Practice', 'अभ्यास आवश्यक') : t('Strong', 'मजबूत');
              return `
                <div class="diag-row">
                  <div class="diag-row-head">
                    <strong style="font-size:12.6px;">${isUrdu ? `سبق ${cb.chapterId}` : `Ch ${cb.chapterId}`}: ${esc(cb.chapterTitle || '')}</strong>
                    <span class="diag-status ${cls}">${lbl} · ${p}% (${cb.correct}/${cb.total})</span>
                  </div>
                  <div class="diag-actions">
                    <button type="button" class="btn btn-sm" data-open-res-note="${cb.chapterId}">📖 ${t('Revise Notes', 'नोट्स पढ़ें')}</button>
                    <button type="button" class="btn btn-sm" data-open-res-rev="${cb.chapterId}">⚡ ${t('5-Min Revision', '5-मिनट रिवीज़न')}</button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        ` : ''}
      </div>

      <div class="cbt-review-filter-bar">
        <button type="button" class="cbt-review-tab ${cbtReviewFilter === 'all' ? 'active' : ''}" data-rev-filter="all">${t('All', 'सभी')} (${countAll})</button>
        <button type="button" class="cbt-review-tab ${cbtReviewFilter === 'wrong' ? 'active' : ''}" data-rev-filter="wrong">${t('Wrong / Weak', 'गलत / कमज़ोर')} (${countWrong})</button>
        <button type="button" class="cbt-review-tab ${cbtReviewFilter === 'correct' ? 'active' : ''}" data-rev-filter="correct">${t('Correct', 'सही')} (${countCorrect})</button>
        <button type="button" class="cbt-review-tab ${cbtReviewFilter === 'subjective' ? 'active' : ''}" data-rev-filter="subjective">${t('Subjective AI', 'दीर्घ AI')} (${countSubj})</button>
        <button type="button" class="cbt-review-tab ${cbtReviewFilter === 'unattempted' ? 'active' : ''}" data-rev-filter="unattempted">${t('Unattempted', 'छूटे हुए')} (${countUnatt})</button>
      </div>
      <div class="${isUrdu ? 'rtl-urdu' : ''}" ${isUrdu ? 'dir="rtl" lang="ur"' : ''}>
    `;

    if (!filtered.length) {
      html += `<div class="card" style="text-align:center;color:var(--muted);">${t('No questions match this filter.', 'इस फ़िल्टर में कोई प्रश्न नहीं है।')}</div>`;
    } else {
      filtered.forEach(entry => {
        if (entry.kind === 'mcq') {
          const m = entry.item;
          const qHi = m.question || '';
          const qEn = m.questionEn && m.questionEn !== qHi ? m.questionEn : '';
          const qMain = showBothCbt ? (enPrimary && qEn ? qEn : qHi) : mcqQuestionText(m, useEnCbt);
          const qAlt = showBothCbt ? (enPrimary && qEn ? qHi : qEn) : '';
          const optsHi = mcqOptionsList(m, false);
          const optsEn = mcqOptionsList(m, true);
          const opts = showBothCbt ? (enPrimary ? optsEn : optsHi) : (useEnCbt ? optsEn : optsHi);
          const explMain = mcqExplanationText(m, useEnCbt);
          const saved = isQuestionSaved(cur.subjectId, 'mcq', m.question);
          const badge = entry.status === 'correct'
            ? `<span style="color:#059669;font-weight:800;">✓ +1</span>`
            : (entry.status === 'wrong' ? `<span style="color:#dc2626;font-weight:800;">✗ 0/1</span>` : `<span style="color:var(--muted);font-weight:700;">— ${t('Unattempted', 'छूटा')}</span>`);
          html += `
            <div class="cbt-review-q-card">
              <div class="q-card-top">
                <div style="flex:1;min-width:0;">
                  <div class="q-head">${isUrdu ? `سوال ${entry.idx + 1}. ` : `Q${entry.idx + 1}. `}${escMath(qMain)} ${badge} ${entry.isIgnored ? `<span class="omr-tag-extra">⚠️ Extra Ignored</span>` : ''}</div>
                  ${qAlt && qAlt !== qMain ? `<div class="q-bilingual-sub">${escMath(qAlt)}</div>` : ''}
                </div>
                <button type="button" class="btn-save-q ${saved ? 'saved' : ''}" data-save-mcq="${entry.idx}">${saved ? '★' : '🔖'}</button>
              </div>
              ${opts.map((opt, oi) => {
                const isAns = oi === Number(m.correctIndex);
                const isUserWrong = entry.isPicked && Number(entry.picked) === oi && !isAns;
                return `<div class="cbt-review-opt ${isAns ? 'is-correct' : (isUserWrong ? 'is-wrong' : '')}"><strong>(${labels[oi] || oi})</strong><span>${escMath(opt)}${isAns ? ' ✓' : (isUserWrong ? ' ✗' : '')}</span></div>`;
              }).join('')}
              <div class="explain-box"><strong>${t('Correct Answer:', 'सही उत्तर:')} (${labels[m.correctIndex] || 'A'})</strong> ${explMain ? '— ' + escMath(explMain) : ''}</div>
            </div>
          `;
        } else {
          const q = entry.item;
          const cbId = `${entry.kind}_${entry.idx}`;
          const qHi = q.question || '';
          const qEn = q.questionEn && q.questionEn !== qHi ? q.questionEn : '';
          const qMain = showBothCbt ? (enPrimary && qEn ? qEn : qHi) : subjQuestionText(q, useEnCbt);
          const qAlt = showBothCbt ? (enPrimary && qEn ? qHi : qEn) : '';
          const ptsMain = subjPointsList(q, useEnCbt);
          const saved = isQuestionSaved(cur.subjectId, entry.kind, q.question);
          const photoThumb = webOcrPreviews[cbId];
          const isUrDraft = isUrdu || containsUrduScript(entry.draft || '');
          html += `
            <div class="cbt-review-q-card">
              <div class="q-card-top">
                <div style="flex:1;min-width:0;">
                  <div class="q-head">${entry.kind === 'short' ? `S${entry.idx + 1}. ` : `L${entry.idx + 1}. `}${escMath(qMain)} <span class="q-year">[${entry.maxMarks}M]</span></div>
                  ${qAlt && qAlt !== qMain ? `<div class="q-bilingual-sub">${escMath(qAlt)}</div>` : ''}
                </div>
                <button type="button" class="btn-save-q ${saved ? 'saved' : ''}" data-save-${entry.kind}="${entry.idx}">${saved ? '★' : '🔖'}</button>
              </div>
              ${entry.draft ? `<div style="margin-top:8px;padding:9px 10px;border-radius:8px;border:1px solid var(--border);background:var(--bg);font-size:13px;white-space:pre-wrap;" class="${isUrDraft ? 'rtl-urdu' : ''}" dir="${isUrDraft ? 'rtl' : 'ltr'}"><strong style="font-size:11.2px;color:var(--muted);display:block;margin-bottom:3px;direction:ltr;">${t('Your Submitted Answer:', 'आपका उत्तर:')}</strong>${esc(entry.draft)}</div>` : `<div style="margin-top:6px;font-size:12px;color:var(--muted);">${entry.hasPhoto ? t('📷 Handwritten answer photo submitted.', '📷 हस्तलिखित उत्तर फ़ोटो सबमिट की गई।') : t('Unattempted subjective question.', 'यह दीर्घ प्रश्न अनुत्तरित रहा।')}</div>`}
              ${photoThumb ? `<div class="ocr-photo-preview-row" style="direction:ltr;margin-top:6px;"><img src="${esc(photoThumb)}" alt="Submitted handwritten answer" class="ocr-photo-thumb" /></div>` : ''}
              ${renderPortalAutoGradeCard(cbId)}
              <div class="rubric-box" style="margin-top:8px;">
                <div style="font-weight:800;font-size:12.4px;color:var(--brand-dark);">${t(`Official ${entry.maxMarks}-Mark NCERT Marking Key:`, `आधिकारिक ${entry.maxMarks}-अंक NCERT अंकन बिंदु:`)}</div>
                <ul class="rubric-points">${ptsMain.map(pt => `<li>${escMath(pt)}</li>`).join('')}</ul>
              </div>
            </div>
          `;
        }
      });
    }
    html += `</div>`;
    return html;
  }

  function renderLiveCbt() {
    const cur = activeTest;
    if (!cur) {
      syncNativeExamModePortal(false);
      return;
    }
    ensureCbtMetaPortal(cur);
    const isUrdu = cur.subjectId === 'urdu';
    const isBilingualSub = !isUrdu && cur.subjectId !== 'hindi' && cur.subjectId !== 'english';
    const activeLangMode = isBilingualSub ? cbtLangMode : (useEnglishFor(cur.subjectId) ? 'en' : 'hi');
    const useEnCbt = activeLangMode === 'en';
    const showBothCbt = isBilingualSub && activeLangMode === 'both';
    const enPrimary = useEnglishFor(cur.subjectId);

    if (cur.submitted) {
      syncNativeExamModePortal(false);
      document.getElementById('app').innerHTML = renderPostSubmitAnalyticsHtmlPortal(cur, useEnCbt, showBothCbt, enPrimary, isUrdu) + renderPortalLeaderboardModalHtml();
      bindLiveCbtEvents();
      return;
    }

    // ACTIVE FULLSCREEN CBT EXAM MODE (100% distraction-free, 1 question at a time)
    syncNativeExamModePortal(true);
    const availSecs = [];
    if (cur.mcqs.length) availSecs.push('A');
    if (cur.shortQuestions.length) availSecs.push('B');
    if (cur.longQuestions.length) availSecs.push('C');
    if (!availSecs.includes(activeSection)) activeSection = availSecs[0] || 'A';
    ensureCbtMetaPortal(cur);

    const secA = getCbtSectionCountsPortal(cur, 'A');
    const secB = getCbtSectionCountsPortal(cur, 'B');
    const secC = getCbtSectionCountsPortal(cur, 'C');
    const curSecList = activeSection === 'A' ? cur.mcqs : (activeSection === 'B' ? cur.shortQuestions : cur.longQuestions);
    const curIdx = Math.max(0, Math.min(Math.max(0, curSecList.length - 1), cur.currentIdx[activeSection] || 0));
    cur.currentIdx[activeSection] = curIdx;
    cur.visited[activeSection][curIdx] = true;

    const tileStatus = getCbtTileStatusPortal(cur, activeSection, curIdx);
    const statusTextMap = {
      'answered': t('Answered', 'उत्तरित'),
      'not-answered': t('Not Answered', 'अनुत्तरित'),
      'marked': t('Marked for Review', 'समीक्षा चिह्नित'),
      'answered-marked': t('Answered & Marked', 'उत्तरित व समीक्षा'),
      'not-visited': t('Not Visited', 'अदेखा')
    };
    const isTimed = cur.durationMinutes > 0;
    const timerSec = isTimed ? (cur.remainingSec || 0) : (cur.elapsedSec || 0);
    const labels = isUrdu ? ['الف', 'ب', 'ج', 'د'] : ['A', 'B', 'C', 'D'];
    const hasPrev = curIdx > 0 || availSecs.indexOf(activeSection) > 0;
    const isLastOverall = curIdx >= curSecList.length - 1 && availSecs.indexOf(activeSection) === availSecs.length - 1;

    let questionStageHtml = '';
    if (activeSection === 'A' && cur.mcqs[curIdx]) {
      const m = cur.mcqs[curIdx];
      const picked = cur.mcqAnswers[curIdx];
      const isPicked = picked !== undefined && picked !== null;
      const isOmrPortal = Boolean(cur.omrBubbleMode);
      const isOmrLockedPortal = Boolean(isOmrPortal && cur.omrLockedMcqs && cur.omrLockedMcqs[curIdx] && isPicked);
      const omrCircles = isUrdu ? ['الف', 'ب', 'ج', 'د'] : ['Ⓐ', 'Ⓑ', 'Ⓒ', 'Ⓓ'];
      const qHi = m.question || '';
      const qEn = m.questionEn && m.questionEn !== qHi ? m.questionEn : '';
      const qMain = showBothCbt ? (enPrimary && qEn ? qEn : qHi) : mcqQuestionText(m, useEnCbt);
      const qAlt = showBothCbt ? (enPrimary && qEn ? qHi : qEn) : '';
      const optsHi = mcqOptionsList(m, false);
      const optsEn = mcqOptionsList(m, true);
      const opts = showBothCbt ? (enPrimary ? optsEn : optsHi) : (useEnCbt ? optsEn : optsHi);
      const optsAlt = showBothCbt ? (enPrimary ? optsHi : optsEn) : null;
      questionStageHtml = `
        <div class="cbt-q-card ${isUrdu ? 'rtl-urdu' : ''}" ${isUrdu ? 'dir="rtl" lang="ur"' : ''}>
          ${isOmrPortal ? `<div class="omr-portal-bar" style="direction:ltr;">⚫ <strong>${t('BSEB OMR Bubble Mode:', 'BSEB OMR बबल मोड:')}</strong> ${isOmrLockedPortal ? t('🔒 Filled bubble is permanently locked (no erasing).', '🔒 भरा गोला स्थायी रूप से लॉक है (मिटाना मना है)।') : t('Once a bubble is darkened, it locks permanently.', 'एक बार गोला भरने के बाद स्थायी रूप से लॉक हो जाएगा।')}</div>` : ''}
          <div class="cbt-q-stem">${escMath(qMain)}${m.year ? ` <span class="q-year">[${esc(m.year)}]</span>` : ''}</div>
          ${qAlt && qAlt !== qMain ? `<div class="cbt-q-stem-sub">${escMath(qAlt)}</div>` : ''}
          <div class="cbt-radio-list" role="radiogroup" aria-label="Question ${curIdx + 1} Options">
            ${opts.map((opt, oi) => {
              const sel = isPicked && Number(picked) === oi;
              const altHtml = optsAlt && optsAlt[oi] && optsAlt[oi] !== opt ? `<span class="cbt-radio-alt">${escMath(optsAlt[oi])}</span>` : '';
              if (isOmrPortal) {
                return `
                  <button type="button" class="omr-portal-opt ${sel ? 'is-selected' : ''} ${isOmrLockedPortal && !sel ? 'locked-dim' : ''}" data-cbt-opt="${oi}" role="radio" aria-checked="${sel ? 'true' : 'false'}">
                    <span class="omr-portal-circle ${sel ? 'filled' : ''}">${sel ? '●' : (omrCircles[oi] || labels[oi] || oi)}</span>
                    <span class="cbt-radio-text">${escMath(opt)}${altHtml}</span>
                    ${sel && isOmrLockedPortal ? `<span style="margin-left:auto;font-size:12px;">🔒</span>` : ''}
                  </button>
                `;
              }
              return `
                <button type="button" class="cbt-radio-card ${sel ? 'is-selected' : ''}" data-cbt-opt="${oi}" role="radio" aria-checked="${sel ? 'true' : 'false'}">
                  <span class="cbt-radio-dot">${labels[oi] || oi}</span>
                  <span class="cbt-radio-text">${escMath(opt)}${altHtml}</span>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `;
    } else if ((activeSection === 'B' && cur.shortQuestions[curIdx]) || (activeSection === 'C' && cur.longQuestions[curIdx])) {
      const kind = activeSection === 'B' ? 'short' : 'long';
      const q = kind === 'short' ? cur.shortQuestions[curIdx] : cur.longQuestions[curIdx];
      const maxMarks = kind === 'short' ? 2 : 5;
      const cbId = `${kind}_${curIdx}`;
      const draft = String(((kind === 'short' ? cur.shortDrafts : cur.longDrafts) || {})[curIdx] || '');
      const photoThumb = webOcrPreviews[cbId];
      const qHi = q.question || '';
      const qEn = q.questionEn && q.questionEn !== qHi ? q.questionEn : '';
      const qMain = showBothCbt ? (enPrimary && qEn ? qEn : qHi) : subjQuestionText(q, useEnCbt);
      const qAlt = showBothCbt ? (enPrimary && qEn ? qHi : qEn) : '';
      const isUrEditor = isUrdu || containsUrduScript(draft);
      const isListening = cbtVoiceActiveKey === cbId;
      const wordCount = countAnswerWordsPortal(draft);
      const targetWords = kind === 'short' ? '30–50' : '100–150';
      questionStageHtml = `
        <div class="cbt-q-card ${isUrdu ? 'rtl-urdu' : ''}" ${isUrdu ? 'dir="rtl" lang="ur"' : ''}>
          <div class="cbt-q-stem">${escMath(qMain)}${q.year ? ` <span class="q-year">[${esc(q.year)}]</span>` : ''}</div>
          ${qAlt && qAlt !== qMain ? `<div class="cbt-q-stem-sub">${escMath(qAlt)}</div>` : ''}
          <div class="cbt-subj-toolbar">
            <button type="button" class="cbt-tool-btn" data-cbt-photo="${cbId}">📷 ${t('Photo / Scan Answer', 'फ़ोटो / उत्तर स्कैन')}</button>
            <button type="button" class="cbt-tool-btn cbt-voice-btn ${isListening ? 'is-listening' : ''}" data-cbt-voice="${cbId}">
              ${isListening ? `⏹ ${t('Stop Voice', 'वॉइस रोकें')}` : `🎙️ ${t('Voice Input (Bolkar Likhein)', 'बोलकर लिखें')}`}
            </button>
            <select class="cbt-voice-lang-sel" id="cbtVoiceLangSel" aria-label="Voice Language">
              <option value="auto" ${cbtVoiceLang === 'auto' ? 'selected' : ''}>🌐 Auto</option>
              <option value="hi-IN" ${cbtVoiceLang === 'hi-IN' ? 'selected' : ''}>हिंदी (hi-IN)</option>
              <option value="en-IN" ${cbtVoiceLang === 'en-IN' ? 'selected' : ''}>English (en-IN)</option>
              <option value="ur-PK" ${cbtVoiceLang === 'ur-PK' ? 'selected' : ''}>اردو (ur-PK)</option>
            </select>
          </div>
          ${isListening ? `<div class="cbt-voice-live-banner">🔴 ${t('Listening live...', 'लाइव सुन रहा है...')} ${cbtVoiceInterim ? `<em>"${esc(cbtVoiceInterim)}"</em>` : ''}</div>` : ''}
          ${cbtVoiceStatus ? `<div class="cbt-voice-status">${esc(cbtVoiceStatus)}</div>` : ''}
          ${photoThumb ? `<div class="ocr-photo-preview-row" style="direction:ltr;margin-top:8px;"><img src="${esc(photoThumb)}" alt="Scanned handwritten answer" class="ocr-photo-thumb" /><button type="button" class="btn btn-sm" data-cbt-clear-photo="${cbId}">✕ ${t('Remove Photo', 'फ़ोटो हटाएं')}</button></div>` : ''}
          <div class="cbt-editor-wrap">
            <textarea id="cbtSubjEditor" class="cbt-editor-ta ${isUrEditor ? 'rtl-urdu' : ''}" dir="${isUrEditor ? 'rtl' : 'ltr'}" ${isUrEditor ? 'lang="ur"' : ''} data-cbt-subj-kind="${kind}" data-cbt-subj-idx="${curIdx}" placeholder="${isUrdu ? 'اپنا جواب یہاں لکھیں یا 🎙️ بول کر / 📷 فوٹو اسکین کر کے درج کریں...' : t(`Type your ${maxMarks}-mark answer here, or use 🎙️ Voice Input / 📷 Photo Scan. Auto-graded after exam submit.`, `अपना ${maxMarks}-अंक का उत्तर यहाँ लिखें, या 🎙️ बोलकर लिखें / 📷 फ़ोटो स्कैन करें। परीक्षा सबमिट पर AI द्वारा स्वतः मूल्यांकन होगा।`)}">${esc(draft)}</textarea>
            <div class="cbt-editor-meta">
              <span id="cbtWordCount">⌨️ ${wordCount} ${t('words', 'शब्द')} · ${t(`Ideal: ${targetWords} words`, `आदर्श: ${targetWords} शब्द`)}</span>
              <span>🔒 ${t('Evaluated after Submit', 'सबमिट के बाद मूल्यांकन')}</span>
            </div>
          </div>
        </div>
      `;
    }

    const isExamDarkPortal = cbtExamThemePortal === 'dark';
    const html = `
      <div class="cbt-exam-shell" data-exam-theme="${cbtExamThemePortal}">
        <header class="cbt-exam-header">
          <div class="cbt-header-top">
            <div class="cbt-header-title-wrap">
              <div class="cbt-header-title">${esc(cur.title)}</div>
              <div class="cbt-header-sub">${esc(cur.subjectHindi)} · ${cur.examLocked ? `🔒 ${cur.wasOffline ? t('Locked · Offline', 'लॉक्ड · ऑफ़लाइन') : t('Locked Exam', 'लॉक्ड परीक्षा')}` : t('Proctored CBT Mode', 'प्रॉक्टर्ड CBT मोड')} · ${(cur.focusSwitches || 0) === 0 ? t('0 Switches', '0 स्विच') : `⚠️ ${cur.focusSwitches}/${cur.maxFocusWarnings || 3}`}</div>
            </div>
            <div class="cbt-header-actions">
              ${isBilingualSub ? `
                <div class="cbt-lang-toggle" role="group" aria-label="Question Language">
                  <button type="button" class="cbt-lang-btn ${cbtLangMode === 'hi' ? 'active' : ''}" data-cbt-lang="hi">HI</button>
                  <button type="button" class="cbt-lang-btn ${cbtLangMode === 'en' ? 'active' : ''}" data-cbt-lang="en">EN</button>
                  <button type="button" class="cbt-lang-btn ${cbtLangMode === 'both' ? 'active' : ''}" data-cbt-lang="both">HI+EN</button>
                </div>
              ` : ''}
              <span id="liveTimerDisplay" class="cbt-timer-pill ${isTimed && timerSec <= 300 ? 'low' : ''}">⏱ ${formatTime(timerSec)}</span>
              ${cur.mcqs.length ? `<button type="button" class="cbt-omr-toggle-pill ${cur.omrBubbleMode ? 'active' : ''}" id="btnToggleCbtOmrMode" aria-pressed="${cur.omrBubbleMode ? 'true' : 'false'}" title="${t('Toggle Real BSEB OMR Bubble Practice', 'असली BSEB OMR बबल अभ्यास मोड बदलें')}"><span>⚫</span><span>OMR</span></button>` : ''}
              <button type="button" class="cbt-theme-toggle-pill ${isExamDarkPortal ? 'is-dark' : 'is-light'}" id="btnToggleCbtExamTheme" aria-pressed="${isExamDarkPortal ? 'true' : 'false'}" aria-label="${isExamDarkPortal ? t('Switch to White Exam Paper Theme', 'श्वेत परीक्षा पेपर थीम पर बदलें') : t('Switch to Dark AMOLED Exam Theme', 'डार्क AMOLED परीक्षा थीम पर बदलें')}" title="${isExamDarkPortal ? t('Switch to White Exam Paper', 'व्हाइट पेपर मोड पर बदलें') : t('Switch to Dark AMOLED Mode', 'डार्क AMOLED मोड पर बदलें')}"><span class="cbt-theme-ico" aria-hidden="true">${isExamDarkPortal ? '☀️' : '🌙'}</span><span class="cbt-theme-lbl">${isExamDarkPortal ? t('White', 'श्वेत') : t('Dark', 'डार्क')}</span></button>
              <button type="button" class="cbt-palette-btn" id="btnOpenCbtPalette" aria-label="Open Question Palette">⊞ ${t('Palette', 'पैलेट')}</button>
              <button type="button" class="cbt-submit-hdr-btn" id="btnOpenSubmitConfirm">✓ ${t('Submit', 'सबमिट')}</button>
            </div>
          </div>
          <div class="cbt-sec-switcher" role="tablist">
            ${cur.mcqs.length ? `<button type="button" class="cbt-sec-tab ${activeSection === 'A' ? 'active' : ''}" data-sec="A">${t('Section A: MCQs', 'खंड A: वस्तुनिष्ठ')}<span class="cbt-sec-cap ${secA.totalAttempted >= secA.cap ? 'is-capped' : ''}">${secA.totalAttempted}/${secA.cap} max</span></button>` : ''}
            ${cur.shortQuestions.length ? `<button type="button" class="cbt-sec-tab ${activeSection === 'B' ? 'active' : ''}" data-sec="B">${t('Section B: 2M', 'खंड B: 2M')}<span class="cbt-sec-cap ${secB.totalAttempted >= secB.cap ? 'is-capped' : ''}">${secB.totalAttempted}/${secB.cap} max</span></button>` : ''}
            ${cur.longQuestions.length ? `<button type="button" class="cbt-sec-tab ${activeSection === 'C' ? 'active' : ''}" data-sec="C">${t('Section C: 5M', 'खंड C: 5M')}<span class="cbt-sec-cap ${secC.totalAttempted >= secC.cap ? 'is-capped' : ''}">${secC.totalAttempted}/${secC.cap} max</span></button>` : ''}
          </div>
        </header>

        <main class="cbt-q-stage">
          ${(cur.focusSwitches || 0) > 0 && cur.proctorNotice ? `<div class="proctor-warning-banner ${(cur.focusSwitches || 0) >= 2 ? 'critical' : ''}" role="alert"><div><strong>${t(`⚠️ Focus Warning ${cur.focusSwitches}/${cur.maxFocusWarnings || 3}`, `⚠️ फ़ोकस चेतावनी ${cur.focusSwitches}/${cur.maxFocusWarnings || 3}`)}</strong><div>${esc(cur.proctorNotice)}</div></div><button type="button" class="btn btn-sm" id="btnDismissProctorPortal">OK</button></div>` : ''}
          ${cbtChoiceNotice ? `<div class="cbt-limit-banner" role="alert"><span>⚠️ ${esc(cbtChoiceNotice)}</span><button type="button" class="btn btn-sm" id="btnDismissChoiceNotice">✕</button></div>` : ''}
          <div class="cbt-q-meta-bar">
            <span class="cbt-q-num-badge">${activeSection === 'A' ? `Q${curIdx + 1}` : (activeSection === 'B' ? `S${curIdx + 1}` : `L${curIdx + 1}`)} / ${curSecList.length}</span>
            <div style="display:flex;align-items:center;gap:6px;">
              <span class="cbt-q-marks-pill">${activeSection === 'A' ? '1 Mark' : (activeSection === 'B' ? '2 Marks' : '5 Marks')}</span>
              <span class="cbt-q-status-tag st-${tileStatus}">${statusTextMap[tileStatus] || ''}</span>
            </div>
          </div>
          ${questionStageHtml}
        </main>

        <footer class="cbt-bottom-bar">
          <div class="cbt-bottom-inner">
            <button type="button" class="cbt-nav-btn" id="btnCbtPrev" ${!hasPrev ? 'disabled' : ''}>‹ ${t('Prev', 'पिछला')}</button>
            <button type="button" class="cbt-nav-btn" id="btnCbtClear">${t('Clear', 'साफ़ करें')}</button>
            <button type="button" class="cbt-nav-btn is-mark" id="btnCbtMarkNext">⚑ ${t('Mark & Next', 'समीक्षा व अगला')}</button>
            <button type="button" class="cbt-nav-btn is-primary" id="btnCbtSaveNext">${isLastOverall ? t('Review & Submit ✓', 'समीक्षा व सबमिट ✓') : t('Save & Next →', 'सेव व अगला →')}</button>
          </div>
        </footer>
      </div>
      ${renderCbtPaletteDrawerHtmlPortal(cur)}
      ${renderCbtSubmitConfirmModalHtmlPortal(cur)}
    `;
    document.getElementById('app').innerHTML = html;
    bindLiveCbtEvents();
  }

  function moveCbtQuestionPortal(step) {
    if (!activeTest || activeTest.submitted) return;
    stopCbtVoiceDictationPortal(true);
    cbtVoiceStatus = '';
    const availSecs = [];
    if (activeTest.mcqs.length) availSecs.push('A');
    if (activeTest.shortQuestions.length) availSecs.push('B');
    if (activeTest.longQuestions.length) availSecs.push('C');
    const secLen = activeSection === 'A' ? activeTest.mcqs.length : (activeSection === 'B' ? activeTest.shortQuestions.length : activeTest.longQuestions.length);
    const idx = activeTest.currentIdx[activeSection] || 0;
    const nextIdx = idx + step;
    if (nextIdx >= 0 && nextIdx < secLen) {
      activeTest.currentIdx[activeSection] = nextIdx;
    } else if (step > 0) {
      const pos = availSecs.indexOf(activeSection);
      if (pos >= 0 && pos < availSecs.length - 1) {
        activeSection = availSecs[pos + 1];
        activeTest.currentIdx[activeSection] = 0;
      } else {
        cbtSubmitConfirmOpen = true;
      }
    } else if (step < 0) {
      const pos = availSecs.indexOf(activeSection);
      if (pos > 0) {
        activeSection = availSecs[pos - 1];
        const prevLen = activeSection === 'A' ? activeTest.mcqs.length : (activeSection === 'B' ? activeTest.shortQuestions.length : activeTest.longQuestions.length);
        activeTest.currentIdx[activeSection] = Math.max(0, prevLen - 1);
      }
    }
    ensureCbtMetaPortal(activeTest);
    analytics.resumableTest = activeTest;
    persistAnalytics();
    renderLiveCbt();
    window.scrollTo(0, 0);
  }

  function bindLiveCbtEvents() {
    if (!activeTest) return;

    document.querySelectorAll('[data-cbt-lang]').forEach(b => {
      b.onclick = function () {
        cbtLangMode = this.getAttribute('data-cbt-lang') || 'both';
        renderLiveCbt();
      };
    });
    const dismissNotice = document.getElementById('btnDismissChoiceNotice');
    if (dismissNotice) dismissNotice.onclick = function () { cbtChoiceNotice = ''; renderLiveCbt(); };

    // Active CBT handlers
    if (!activeTest.submitted) {
      document.querySelectorAll('[data-sec]').forEach(b => {
        b.onclick = function () {
          stopCbtVoiceDictationPortal(true);
          activeSection = this.getAttribute('data-sec') || 'A';
          cbtPaletteSec = activeSection;
          cbtChoiceNotice = '';
          cbtVoiceStatus = '';
          ensureCbtMetaPortal(activeTest);
          renderLiveCbt();
          window.scrollTo(0, 0);
        };
      });

      const toggleExamTheme = document.getElementById('btnToggleCbtExamTheme');
      if (toggleExamTheme) toggleExamTheme.onclick = function () {
        const nextTheme = cbtExamThemePortal === 'dark' ? 'light' : 'dark';
        saveCbtExamThemePortal(nextTheme);
        applyCbtExamThemePortalInPlace(nextTheme);
      };

      const openPal = document.getElementById('btnOpenCbtPalette');
      if (openPal) openPal.onclick = function () { cbtPaletteSec = activeSection; cbtPaletteOpen = true; renderLiveCbt(); };
      const closePal = document.getElementById('btnCloseCbtPalette');
      if (closePal) closePal.onclick = function () { cbtPaletteOpen = false; renderLiveCbt(); };
      const palBg = document.getElementById('cbtPaletteBackdrop');
      if (palBg) palBg.onclick = function (e) { if (e.target === palBg) { cbtPaletteOpen = false; renderLiveCbt(); } };
      document.querySelectorAll('[data-pal-sec]').forEach(b => {
        b.onclick = function () { cbtPaletteSec = this.getAttribute('data-pal-sec') || 'A'; renderLiveCbt(); };
      });
      document.querySelectorAll('[data-pal-jump]').forEach(b => {
        b.onclick = function () {
          const parts = String(this.getAttribute('data-pal-jump') || '').split(':');
          const sec = parts[0] || activeSection;
          const idx = Number(parts[1] || 0);
          stopCbtVoiceDictationPortal(true);
          activeSection = sec;
          activeTest.currentIdx[sec] = idx;
          cbtPaletteOpen = false;
          cbtVoiceStatus = '';
          ensureCbtMetaPortal(activeTest);
          analytics.resumableTest = activeTest;
          persistAnalytics();
          renderLiveCbt();
          window.scrollTo(0, 0);
        };
      });

      const openSub = document.getElementById('btnOpenSubmitConfirm');
      if (openSub) openSub.onclick = function () { cbtSubmitConfirmOpen = true; renderLiveCbt(); };
      const palOpenSub = document.getElementById('btnPalOpenSubmit');
      if (palOpenSub) palOpenSub.onclick = function () { cbtPaletteOpen = false; cbtSubmitConfirmOpen = true; renderLiveCbt(); };
      const cancelSub = document.getElementById('btnCancelSubmitModal');
      if (cancelSub) cancelSub.onclick = function () { cbtSubmitConfirmOpen = false; renderLiveCbt(); };
      const subBg = document.getElementById('cbtSubmitBackdrop');
      if (subBg) subBg.onclick = function (e) { if (e.target === subBg) { cbtSubmitConfirmOpen = false; renderLiveCbt(); } };
      const confirmSub = document.getElementById('btnConfirmFinalSubmit');
      if (confirmSub) confirmSub.onclick = submitActiveTest;

      const disProctor = document.getElementById('btnDismissProctorPortal');
      if (disProctor) disProctor.onclick = function () { if (activeTest) { activeTest.proctorNotice = ''; renderLiveCbt(); } };

      const doSaveExit = function () {
        stopTimer();
        stopCbtVoiceDictationPortal(true);
        exitExamLockPortal();
        cbtPaletteOpen = false;
        cbtSubmitConfirmOpen = false;
        analytics.resumableTest = activeTest;
        persistAnalytics();
        activeTest = null;
        cbtChoiceNotice = '';
        syncNativeExamModePortal(false);
        if (directExamActivePortal) {
          directExamActivePortal = false;
          if (window.AndroidBridge && typeof window.AndroidBridge.returnToDashboardFromDirectTest === 'function') {
            window.AndroidBridge.returnToDashboardFromDirectTest();
            return;
          }
        }
        renderTestsView();
      };
      const palSave = document.getElementById('btnPalSaveLater');
      if (palSave) palSave.onclick = doSaveExit;
      const modalSave = document.getElementById('btnSaveResumeLater');
      if (modalSave) modalSave.onclick = doSaveExit;

      const omrToggleBtn = document.getElementById('btnToggleCbtOmrMode');
      if (omrToggleBtn) {
        omrToggleBtn.onclick = function () {
          activeTest.omrBubbleMode = !activeTest.omrBubbleMode;
          if (activeTest.omrBubbleMode) {
            activeTest.omrLockedMcqs = activeTest.omrLockedMcqs || {};
            Object.keys(activeTest.mcqAnswers || {}).forEach(k => { activeTest.omrLockedMcqs[Number(k)] = true; });
          }
          cbtChoiceNotice = '';
          analytics.resumableTest = activeTest;
          persistAnalytics();
          renderLiveCbt();
        };
      }

      // 1-by-1 MCQ option cards with BSEB attempt-limit guard & OMR Bubble Lock
      document.querySelectorAll('[data-cbt-opt]').forEach(btn => {
        btn.onclick = function () {
          const oi = Number(this.getAttribute('data-cbt-opt'));
          const qi = activeTest.currentIdx.A || 0;
          const prev = activeTest.mcqAnswers[qi];
          const already = prev !== undefined && prev !== null;
          const cap = activeTest.mcqChoiceCap || activeTest.mcqs.length;
          const attemptedCount = Object.keys(activeTest.mcqAnswers || {}).length;

          if (activeTest.omrBubbleMode && activeTest.omrLockedMcqs && activeTest.omrLockedMcqs[qi] && already) {
            cbtChoiceNotice = t(
              '🔒 BSEB OMR Rule: Filled OMR bubbles lock permanently (erasing or changing is disallowed).',
              '🔒 BSEB OMR नियम: एक बार भरा गया OMR गोला स्थायी रूप से लॉक हो जाता है (बदलना मना है)।'
            );
            renderLiveCbt();
            return;
          }

          if (already && Number(prev) === oi) {
            delete activeTest.mcqAnswers[qi];
            cbtChoiceNotice = '';
          } else if (!already && attemptedCount >= cap) {
            cbtChoiceNotice = t(
              `BSEB Attempt Limit Reached (${cap}/${cap} max). Clear another MCQ response first to attempt Q${qi + 1}.`,
              `BSEB प्रयास सीमा पूर्ण (${cap}/${cap} अधिकतम)। प्रश्न ${qi + 1} भरने के लिए पहले किसी अन्य MCQ का उत्तर साफ़ करें।`
            );
            renderLiveCbt();
            return;
          } else {
            if (window.AndroidBridge && window.AndroidBridge.performOptionHapticFeedback) {
              window.AndroidBridge.performOptionHapticFeedback();
            }
            activeTest.mcqAnswers[qi] = oi;
            if (activeTest.omrBubbleMode) {
              activeTest.omrLockedMcqs = activeTest.omrLockedMcqs || {};
              activeTest.omrLockedMcqs[qi] = true;
            }
            cbtChoiceNotice = '';
          }
          analytics.resumableTest = activeTest;
          persistAnalytics();
          renderLiveCbt();
        };
      });

      // Subjective Photo Scan, Voice Dictation & Clean Editor
      document.querySelectorAll('[data-cbt-photo]').forEach(btn => {
        btn.onclick = function () {
          const cbId = this.getAttribute('data-cbt-photo');
          if (!cbId) return;
          if (window.AndroidBridge && typeof window.AndroidBridge.captureAndRecognizeAnswer === 'function') {
            try { window.AndroidBridge.captureAndRecognizeAnswer(cbId); return; } catch (_e) {}
          }
          triggerPortalWebImageOcrFallback(cbId);
        };
      });
      document.querySelectorAll('[data-cbt-clear-photo]').forEach(btn => {
        btn.onclick = function () {
          const cbId = this.getAttribute('data-cbt-clear-photo');
          if (cbId) delete webOcrPreviews[cbId];
          renderLiveCbt();
        };
      });
      document.querySelectorAll('[data-cbt-voice]').forEach(btn => {
        btn.onclick = function () {
          const cbId = String(this.getAttribute('data-cbt-voice') || '');
          const isShort = cbId.indexOf('short_') === 0;
          const idx = Number(cbId.slice(isShort ? 6 : 5));
          startCbtVoiceDictationPortal(isShort ? 'short' : 'long', idx);
        };
      });
      const langSel = document.getElementById('cbtVoiceLangSel');
      if (langSel) {
        langSel.onchange = function () {
          cbtVoiceLang = this.value || 'auto';
          if (cbtVoiceActiveKey) {
            const isShort = cbtVoiceActiveKey.indexOf('short_') === 0;
            const idx = Number(cbtVoiceActiveKey.slice(isShort ? 6 : 5));
            stopCbtVoiceDictationPortal(true);
            startCbtVoiceDictationPortal(isShort ? 'short' : 'long', idx);
          }
        };
      }
      const editor = document.getElementById('cbtSubjEditor');
      if (editor) {
        editor.oninput = function () {
          const kind = this.getAttribute('data-cbt-subj-kind');
          const idx = Number(this.getAttribute('data-cbt-subj-idx') || 0);
          const val = this.value;
          if (kind === 'short') activeTest.shortDrafts[idx] = val;
          else activeTest.longDrafts[idx] = val;
          const isUr = activeTest.subjectId === 'urdu' || containsUrduScript(val);
          this.dir = isUr ? 'rtl' : 'ltr';
          this.classList.toggle('rtl-urdu', isUr);
          const wcEl = document.getElementById('cbtWordCount');
          if (wcEl) {
            const targetWords = kind === 'short' ? '30–50' : '100–150';
            wcEl.textContent = `⌨️ ${countAnswerWordsPortal(val)} ${t('words', 'शब्द')} · ${t(`Ideal: ${targetWords} words`, `आदर्श: ${targetWords} शब्द`)}`;
          }
          analytics.resumableTest = activeTest;
        };
        editor.onblur = function () { persistAnalytics(); };
      }

      // Sticky bottom CBT navigation buttons
      const btnPrev = document.getElementById('btnCbtPrev');
      if (btnPrev) btnPrev.onclick = function () { moveCbtQuestionPortal(-1); };
      const btnClear = document.getElementById('btnCbtClear');
      if (btnClear) {
        btnClear.onclick = function () {
          const qi = activeTest.currentIdx[activeSection] || 0;
          if (activeSection === 'A') {
            if (activeTest.omrBubbleMode && activeTest.omrLockedMcqs && activeTest.omrLockedMcqs[qi] && activeTest.mcqAnswers[qi] !== undefined) {
              cbtChoiceNotice = t(
                '🔒 BSEB OMR Rule: Filled OMR bubbles cannot be cleared.',
                '🔒 BSEB OMR नियम: भरा गया OMR गोला मिटाया नहीं जा सकता।'
              );
              renderLiveCbt();
              return;
            }
            delete activeTest.mcqAnswers[qi];
          } else if (activeSection === 'B') {
            delete activeTest.shortDrafts[qi];
            delete webOcrPreviews[`short_${qi}`];
          } else {
            delete activeTest.longDrafts[qi];
            delete webOcrPreviews[`long_${qi}`];
          }
          if (activeTest.markedForReview && activeTest.markedForReview[activeSection]) {
            delete activeTest.markedForReview[activeSection][qi];
          }
          cbtChoiceNotice = '';
          analytics.resumableTest = activeTest;
          persistAnalytics();
          renderLiveCbt();
        };
      }
      const btnMarkNext = document.getElementById('btnCbtMarkNext');
      if (btnMarkNext) {
        btnMarkNext.onclick = function () {
          const qi = activeTest.currentIdx[activeSection] || 0;
          activeTest.markedForReview[activeSection][qi] = true;
          moveCbtQuestionPortal(1);
        };
      }
      const btnSaveNext = document.getElementById('btnCbtSaveNext');
      if (btnSaveNext) {
        btnSaveNext.onclick = function () {
          const qi = activeTest.currentIdx[activeSection] || 0;
          if (activeTest.markedForReview && activeTest.markedForReview[activeSection]) {
            delete activeTest.markedForReview[activeSection][qi];
          }
          moveCbtQuestionPortal(1);
        };
      }
      return;
    }

    // Post-Submit Analytics & Solution Review handlers
    document.querySelectorAll('[data-rev-filter]').forEach(btn => {
      btn.onclick = function () {
        cbtReviewFilter = this.getAttribute('data-rev-filter') || 'all';
        renderLiveCbt();
      };
    });
    const openHistPost = document.getElementById('btnPostSubmitOpenHistory');
    if (openHistPost) openHistPost.onclick = function () { testHistoryHubOpenPortal = true; reviewingHistoryIdPortal = null; testHistoryTabPortal = 'history'; renderPortalFeatureOverlays(); };
    bindPortalCommunityEvents();
    const printBtn = document.getElementById('btnPrintActiveTest');
    if (printBtn) printBtn.onclick = function () { if (activeTest) printSessionAsA4Pdf(activeTest); };
    const backBtn = document.getElementById('btnBackToArchive');
    if (backBtn) {
      backBtn.onclick = function () {
        exitExamLockPortal();
        activeTest = null;
        cbtChoiceNotice = '';
        syncNativeExamModePortal(false);
        if (directExamActivePortal) {
          directExamActivePortal = false;
          if (window.AndroidBridge && typeof window.AndroidBridge.returnToDashboardFromDirectTest === 'function') {
            window.AndroidBridge.returnToDashboardFromDirectTest();
            return;
          }
        }
        renderTestsView();
      };
    }
    document.querySelectorAll('[data-save-mcq]').forEach(b => {
      b.onclick = function () {
        const idx = Number(this.getAttribute('data-save-mcq'));
        const m = activeTest && activeTest.mcqs[idx];
        if (!m) return;
        toggleSavedQuestion({
          subjectId: activeTest.subjectId, kind: 'mcq', chapterId: m.chapterId || 1,
          question: m.question, questionEn: m.questionEn, options: m.options, optionsEn: m.optionsEn,
          correctIndex: m.correctIndex, explanation: m.explanation, explanationEn: m.explanationEn, year: m.year
        });
        renderLiveCbt();
      };
    });
    document.querySelectorAll('[data-save-short]').forEach(b => {
      b.onclick = function () {
        const idx = Number(this.getAttribute('data-save-short'));
        const s = activeTest && activeTest.shortQuestions[idx];
        if (!s) return;
        toggleSavedQuestion({
          subjectId: activeTest.subjectId, kind: 'short', chapterId: s.chapterId || 1,
          question: s.question, questionEn: s.questionEn, answerPoints: s.answerPoints, answerPointsEn: s.answerPointsEn, year: s.year
        });
        renderLiveCbt();
      };
    });
    document.querySelectorAll('[data-save-long]').forEach(b => {
      b.onclick = function () {
        const idx = Number(this.getAttribute('data-save-long'));
        const l = activeTest && activeTest.longQuestions[idx];
        if (!l) return;
        toggleSavedQuestion({
          subjectId: activeTest.subjectId, kind: 'long', chapterId: l.chapterId || 1,
          question: l.question, questionEn: l.questionEn, answerPoints: l.answerPoints, answerPointsEn: l.answerPointsEn, year: l.year
        });
        renderLiveCbt();
      };
    });
    const retryWeakBtn = document.getElementById('btnRetryWeakTopics');
    if (retryWeakBtn) {
      retryWeakBtn.onclick = function () {
        const ids = (this.getAttribute('data-weak-chs') || '').split(',').map(Number).filter(Boolean);
        if (!ids.length || !activeTest) return;
        const subId = activeTest.subjectId;
        const subObj = subjectSummaryById(subId);
        const weakSess = buildQuestionPool(subId, ids, Math.min(35, Math.max(15, ids.length * 8)), Math.min(8, Math.max(3, ids.length * 2)), Math.min(3, ids.length), `Weak Topics Drill — ${(subObj && subObj.nameHindi) || subId}`, 35, false, 'vvi', 'timed');
        requestLaunchExamPortal(weakSess);
      };
    }
    document.querySelectorAll('[data-open-res-rev]').forEach(b => {
      b.onclick = function () {
        const chId = Number(this.getAttribute('data-open-res-rev') || 1);
        if (window.AndroidBridge && window.AndroidBridge.openRevisionTab) {
          window.AndroidBridge.openRevisionTab(activeTest.subjectId, chId);
        }
      };
    });
    document.querySelectorAll('[data-open-res-note]').forEach(btn => {
      btn.onclick = function () {
        const chId = Number(this.getAttribute('data-open-res-note') || 1);
        if (window.AndroidBridge && window.AndroidBridge.openChapterNotes) {
          window.AndroidBridge.openChapterNotes(activeTest.subjectId, chId);
        }
      };
    });
  }

  // Hooks callable from MainActivity.kt
  window.refreshDashboard = function () {
    analytics = loadAnalytics();
    quickRev = loadQuickRev();
    portalFocusStore = loadPortalFocusStore();
    if (MODE === 'dashboard') {
      syncPortalStudyXp(false);
      renderDashboard();
      requestPortalCommunitySync();
    } else if (MODE === 'revision') {
      renderRevisionView();
    }
  };

  window.openRevisionContext = function (subjectId, chapterId) {
    if (subjectId && isSubjectEnabled(subjectId)) qrSubjectId = subjectId;
    if (chapterId) qrChapterId = Number(chapterId) || 1;
    qrCardIdx = 0;
    qrCardFlipped = false;
    qrAutoPlayIdx = 0;
    qrMatch = null;
    quickRev = loadQuickRev();
    if (MODE === 'revision') renderRevisionView();
  };

  window.startConfiguredTest = function (jsonStr) {
    try {
      const cfg = JSON.parse(jsonStr);
      if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) throw new Error('Test configuration is invalid');
      directExamActivePortal = Boolean(cfg.directExam || cfg.returnToDashboard);
      analytics = loadAnalytics();
      if (cfg.type === 'resume' && analytics.resumableTest) {
        activeTest = Object.assign({
          mcqs: [],
          shortQuestions: [],
          longQuestions: [],
          mcqAnswers: {},
          shortDrafts: {},
          shortScores: {},
          shortRevealed: {},
          longDrafts: {},
          longScores: {},
          longRevealed: {},
          submitted: false
        }, analytics.resumableTest);
        activeSection = activeTest.mcqs.length ? 'A' : (activeTest.shortQuestions.length ? 'B' : 'C');
        cbtPaletteOpen = false;
        cbtSubmitConfirmOpen = false;
        cbtChoiceNotice = '';
        ensureCbtMetaPortal(activeTest);
        startTimer();
        renderTestsView();
      } else if (cfg.type === 'browse') {
        stopTimer();
        stopCbtVoiceDictationPortal(true);
        activeTest = null;
        directExamActivePortal = false;
        syncNativeExamModePortal(false);
        renderTestsView();
      } else if (cfg.type === 'model') {
        startCatalogSetById(cfg.paperId);
      } else if (cfg.type === 'custom' || (!cfg.type && cfg.subjectId)) {
        const subObj = subjectSummaryById(cfg.subjectId);
        const chIds = Array.isArray(cfg.chapterIds) ? cfg.chapterIds : (Array.isArray(cfg.chapters) ? cfg.chapters : []);
        const pat = String(cfg.pattern || '').toLowerCase();
        const customMatch = pat.match(/^custom_(\d+)$/);
        const inferredMcq = cfg.mcqCount != null
          ? cfg.mcqCount
          : (cfg.questionCount != null
            ? Number(cfg.questionCount)
            : (customMatch
              ? Math.max(10, Math.min(100, Number(customMatch[1])))
              : (pat === 'chapter_sprint' ? 25 : (pat === '100m' ? 100 : (pat === '70m' ? 70 : 35)))));
        const title = (cfg.title && String(cfg.title).trim())
          ? String(cfg.title).trim()
          : (`Custom Test — ${subObj ? subObj.nameHindi : cfg.subjectId}` + (chIds.length ? ` (${chIds.length} Ch)` : ' (Full Syllabus)'));
        const customSess = buildQuestionPool(
          cfg.subjectId,
          chIds,
          inferredMcq,
          cfg.shortCount != null ? cfg.shortCount : (cfg.eventId || cfg.questionCount != null ? 0 : 10),
          cfg.longCount != null ? cfg.longCount : (cfg.eventId || cfg.questionCount != null ? 0 : 3),
          title,
          cfg.durationMin || cfg.durationMinutes || 90,
          cfg.officialPattern != null ? !!cfg.officialPattern : (pat === '70m' || pat === '100m'),
          cfg.difficulty || 'board',
          cfg.practiceMode || 'timed'
        );
        customSess.modeLabel = cfg.modeLabel || (cfg.eventId ? 'Live Mega Test' : 'Custom Exam');
        if (cfg.eventId) customSess.eventId = String(cfg.eventId);
        if (cfg.modeTag) customSess.modeTag = String(cfg.modeTag);
        requestLaunchExamPortal(customSess);
      }
    } catch (e) {
      showActionError(e);
    }
  };

  const PORTAL_THEME_META = {
    'abhyas-dark': { statusBarHex: '#09090B', isLight: false },
    'abhyas-light': { statusBarHex: '#FFFFFF', isLight: true },
    editorial: { statusBarHex: '#FAF8F5', isLight: true },
    sepia: { statusBarHex: '#F4ECD8', isLight: true },
    midnight: { statusBarHex: '#0B1120', isLight: false },
    cyber: { statusBarHex: '#050505', isLight: false },
    'eye-shield': { statusBarHex: '#080705', isLight: false }
  };

  function normalizePortalThemeId(raw) {
    const clean = String(raw || '').trim().toLowerCase();
    if (clean === 'abhyas-dark' || clean === 'amoled' || clean === 'forest' || clean === 'dark' || clean === 'high-contrast') {
      return 'abhyas-dark';
    }
    if (clean === 'cyber') return 'cyber';
    if (clean === 'eye-shield' || clean === 'eye_shield' || clean === 'eyeshield') return 'eye-shield';
    if (clean === 'abhyas-light' || clean === 'light') {
      return 'abhyas-light';
    }
    if (clean === 'navy' || clean === 'midnight') return 'midnight';
    if (clean === 'editorial' || clean === 'sepia') return clean;
    return 'abhyas-dark';
  }

  function applyAppAppearance(themeMode, accentHex, notifyNative) {
    const root = document.documentElement;
    const body = document.body;
    const resolved = themeMode === 'system'
      ? (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'abhyas-dark' : 'abhyas-light')
      : normalizePortalThemeId(themeMode);
    const meta = PORTAL_THEME_META[resolved] || PORTAL_THEME_META['abhyas-dark'];
    root.setAttribute('data-theme', resolved);
    root.style.colorScheme = meta.isLight ? 'light' : 'dark';
    if (body) {
      body.setAttribute('data-theme', resolved);
      ['theme-abhyas-dark', 'theme-abhyas-light', 'theme-editorial', 'theme-light', 'theme-sepia', 'theme-midnight', 'theme-amoled', 'theme-cyber', 'theme-eye-shield', 'dark', 'light'].forEach((cls) => {
        body.classList.remove(cls);
      });
      body.classList.add('theme-' + resolved);
      body.classList.add(meta.isLight ? 'light' : 'dark');
    }
    const cleanHex = String(accentHex || '').trim();
    if (/^#[0-9A-Fa-f]{6}$/.test(cleanHex)) {
      root.style.setProperty('--accent-primary', cleanHex);
      root.style.setProperty('--brand', cleanHex);
      root.style.setProperty('--brand-dark', cleanHex);
      const r = parseInt(cleanHex.slice(1, 3), 16);
      const g = parseInt(cleanHex.slice(3, 5), 16);
      const b = parseInt(cleanHex.slice(5, 7), 16);
      const lum = (0.299 * r + 0.587 * g + 0.114 * b);
      root.style.setProperty('--brand-ink', lum > 165 ? '#0F172A' : '#FFFFFF');
    } else {
      root.style.removeProperty('--accent-primary');
      root.style.removeProperty('--brand');
      root.style.removeProperty('--brand-dark');
      root.style.removeProperty('--brand-ink');
    }
    if (notifyNative === true) {
      try {
        if (window.AndroidBridge && typeof window.AndroidBridge.syncAppTheme === 'function') {
          window.AndroidBridge.syncAppTheme(resolved, meta.statusBarHex, meta.isLight);
        }
      } catch (_e) {}
    }
  }

  window.setAppTheme = function (themeOrDark) {
    const nextMode = typeof themeOrDark === 'string' ? themeOrDark : (themeOrDark ? 'abhyas-dark' : 'abhyas-light');
    applyAppAppearance(nextMode, '', false);
  };

  window.setStudyMedium = function (mediumCode) {
    const next = mediumCode === 'en' ? 'en' : 'hi';
    if (next === studyMedium) return;
    studyMedium = next;
    qrMatch = null;
    renderActivePortalMode();
  };

  window.setActiveLanguageSubject = function (langCode) {
    const next = langCode === 'urdu' ? 'urdu' : 'hindi';
    if (next === activeLanguageSubject) return;
    activeLanguageSubject = next;
    modelPapers = [];
    practiceSetsCatalogCache = null;
    if (builderSubjectId && !isSubjectEnabled(builderSubjectId)) {
      builderSubjectId = next;
      builderSelectedChapters.clear();
    }
    if (qrSubjectId && !isSubjectEnabled(qrSubjectId)) {
      qrSubjectId = next;
      qrChapterId = 1;
      qrSelectedChapters.clear();
      qrMatch = null;
    }
    if (boardSubId && !isSubjectEnabled(boardSubId)) {
      boardSubId = next;
    }
    if (MODE === 'tests') loadModelPapers();
    renderActivePortalMode();
  };

  // Native calls this on resume/start so the dashboard re-evaluates the
  // Phone Focus gate (FOCUS_ACTIVE / FOCUS_OFF) after returning from the
  // system Focus panel.
  window.refreshPhoneFocusGate = function () {
    if (MODE === 'dashboard' && !portalAuthModalOpen && !portalOnboardingOpen) renderDashboard();
  };

  window.syncFromNative = function (payloadJson) {
    try {
      const data = typeof payloadJson === 'string' ? JSON.parse(payloadJson) : (payloadJson || {});
      const nextTheme = data.themeMode || (data.dark ? 'amoled' : 'light');
      const prevThemeAttr = document.documentElement.getAttribute('data-theme') || '';
      applyAppAppearance(nextTheme, data.accentColor || '', false);
      let changed = false;
      if (Array.isArray(data.enabledSubjects) && data.enabledSubjects.length > 0) {
        const nextKey = data.enabledSubjects.slice().sort().join(',');
        const prevKey = enabledSubjectsSet ? Array.from(enabledSubjectsSet).sort().join(',') : '';
        if (nextKey !== prevKey) {
          enabledSubjectsSet = new Set(data.enabledSubjects);
          modelPapers = [];
          practiceSetsCatalogCache = null;
          changed = true;
        }
      }
      if (data.studyMedium) {
        const nextMed = data.studyMedium === 'en' ? 'en' : 'hi';
        if (nextMed !== studyMedium) { studyMedium = nextMed; qrMatch = null; changed = true; }
      }
      if (data.activeLanguageSubject) {
        const nextLang = data.activeLanguageSubject === 'urdu' ? 'urdu' : 'hindi';
        if (nextLang !== activeLanguageSubject) {
          activeLanguageSubject = nextLang;
          modelPapers = [];
          practiceSetsCatalogCache = null;
          changed = true;
        }
      }
      const subs = loadSubjectsIndex();
      const fallbackSub = (subs[0] && subs[0].id) || 'biology';
      if (builderSubjectId && !isSubjectEnabled(builderSubjectId)) {
        builderSubjectId = fallbackSub;
        builderSelectedChapters.clear();
        changed = true;
      }
      if (qrSubjectId && !isSubjectEnabled(qrSubjectId)) {
        qrSubjectId = fallbackSub;
        qrChapterId = 1;
        qrSelectedChapters.clear();
        qrMatch = null;
        changed = true;
      }
      if (boardSubId && !isSubjectEnabled(boardSubId)) {
        boardSubId = fallbackSub;
        changed = true;
      }
      if (testHubSubjectId && !isSubjectEnabled(testHubSubjectId)) {
        testHubSubjectId = null;
        changed = true;
      }
      if (typeof data.floatingAiBubbleEnabled === 'boolean' && typeof window.setPortalFloatingAiEnabled === 'function') {
        window.setPortalFloatingAiEnabled(data.floatingAiBubbleEnabled);
      }
      if (typeof data.ttsSpeechRate === 'number' && (data.ttsSpeechRate === 0.85 || data.ttsSpeechRate === 1.0 || data.ttsSpeechRate === 1.25)) {
        setPortalTtsRate(data.ttsSpeechRate);
      }
      if (changed && prevThemeAttr !== undefined) {
        if (MODE === 'tests') loadModelPapers();
        renderActivePortalMode();
      }
    } catch (e) {
      console.error('syncFromNative failed', e);
    }
  };

  // Global delegated guard: never allow non-submit buttons or empty hash links to reload the page
  document.addEventListener('click', function (ev) {
    const target = ev.target && ev.target.closest ? ev.target.closest('button, a[href="#"]') : null;
    if (!target) return;
    if (target.tagName === 'BUTTON') {
      const typeAttr = (target.getAttribute('type') || '').toLowerCase();
      if (typeAttr !== 'submit') {
        ev.preventDefault();
      }
    } else if (target.tagName === 'A' && target.getAttribute('href') === '#') {
      ev.preventDefault();
    }
  }, false);
  document.addEventListener('submit', function (ev) {
    ev.preventDefault();
  }, false);

  try {
    if (window.AndroidBridge) {
      const initialTheme = window.AndroidBridge.getThemeMode
        ? window.AndroidBridge.getThemeMode()
        : (window.AndroidBridge.isDarkThemeActive && window.AndroidBridge.isDarkThemeActive() ? 'amoled' : 'light');
      const initialAccent = window.AndroidBridge.getCustomAccentHex ? window.AndroidBridge.getCustomAccentHex() : '';
      applyAppAppearance(initialTheme, initialAccent, false);
    }
  } catch (e) {
    console.error('Could not apply saved app theme', e);
  }
  loadSubjectsIndex();
  if (MODE === 'tests') {
    loadModelPapers();
    renderTestsView();
  } else if (MODE === 'revision') {
    renderRevisionView();
  } else {
    renderDashboard();
    const portalCountdownHandle = setInterval(function () {
      if (MODE !== 'dashboard' || document.hidden) return;
      const activeCd = BSEB_2027_TIMETABLE.find(x => x.subjectId === countdownSubjectId) || BSEB_2027_TIMETABLE[0];
      const p = computeCountdownPortal(activeCd.examIso);
      const dEl = document.getElementById('pCdDays') || document.getElementById('cd-days');
      const hEl = document.getElementById('pCdHours') || document.getElementById('cd-hours');
      const mEl = document.getElementById('pCdMins') || document.getElementById('cd-mins');
      if (dEl) dEl.textContent = String(p.days);
      if (hEl) hEl.textContent = String(p.hours).padStart(2, '0');
      if (mEl) mEl.textContent = String(p.mins).padStart(2, '0');
    }, 1000);
    const portalLiveSyncHandle = setInterval(function () {
      if (document.hidden) return;
      const activeEl = document.activeElement;
      const isTyping = activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.tagName === 'SELECT');
      if (MODE === 'dashboard' && !activeTest && !pendingExamPortal && !isTyping) {
        requestPortalCommunitySync();
      }
    }, 45000);
    window.addEventListener('pagehide', function () {
      clearInterval(portalCountdownHandle);
      clearInterval(portalLiveSyncHandle);
    });
  }
  window.addEventListener('pagehide', function () {
    try { stopQrSprintTimer(); } catch (_e) {}
    try { stopQrAutoPlay(); } catch (_e) {}
    try { stopSpeechReadAloud(); } catch (_e) {}
    try { if (typeof timerInterval !== 'undefined' && timerInterval) { clearInterval(timerInterval); timerInterval = null; } } catch (_e) {}
    try { if (typeof portalFocusTimer !== 'undefined' && portalFocusTimer && portalFocusTimer.handle) { clearInterval(portalFocusTimer.handle); portalFocusTimer.handle = null; } } catch (_e) {}
  });

  // ==================== SLEEK EDGE-SNAPPING FLOATING AI TUTOR + CHAT DRAWER ====================
  (function initPortalFloatingAiTutor() {
    let initialOpen = true;
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.isFloatingAiBubbleEnabled === 'function') {
        initialOpen = Boolean(window.AndroidBridge.isFloatingAiBubbleEnabled());
      }
    } catch (_e) {}

    function loadDockPos() {
      try {
        const raw = localStorage.getItem('bseb_floating_ai_dock_v1');
        if (raw) {
          const parsed = JSON.parse(raw);
          return {
            side: parsed && parsed.side === 'left' ? 'left' : 'right',
            y: parsed && typeof parsed.y === 'number' && Number.isFinite(parsed.y) ? parsed.y : null
          };
        }
      } catch (_e) {}
      return { side: 'right', y: null };
    }

    function saveDockPos(dock) {
      try { localStorage.setItem('bseb_floating_ai_dock_v1', JSON.stringify(dock)); } catch (_e) {}
    }

    const fai = {
      open: initialOpen,
      minimized: true,
      fullscreen: false,
      busy: false,
      input: '',
      status: '',
      localModelReady: false,
      modelLabel: 'Fast Offline Smart Engine',
      messages: [],
      dock: loadDockPos(),
      voiceListening: false,
      speechRec: null
    };
    const host = document.createElement('div');
    host.id = 'portalFloatingAiHost';
    document.body.appendChild(host);

    function refreshModelBadge() {
      fai.localModelReady = false;
      fai.modelLabel = studyMedium === 'en' ? 'Fast Offline Smart Engine' : 'तेज़ ऑफ़लाइन स्मार्ट इंजन';
      try {
        if (window.AndroidBridge && typeof window.AndroidBridge.getOfflineAiModelStatus === 'function') {
          const info = JSON.parse(window.AndroidBridge.getOfflineAiModelStatus() || '{}');
          if (info) {
            if (info.state === 'SMALL_MODEL_ACTIVE' || info.isReady || info.ready) {
              fai.localModelReady = true;
            }
            if (info.statusLabel) fai.modelLabel = String(info.statusLabel);
          }
        }
      } catch (_e) {}
    }

    function getPortalAiContext() {
      const isEn = studyMedium === 'en';
      let subId = qrSubjectId || (subjectsIndex[0] && subjectsIndex[0].id) || 'biology';
      let chId = qrChapterId || 1;
      if (MODE === 'tests' && activeTest && activeTest.subjectId) {
        subId = activeTest.subjectId;
      }
      const subSum = subjectsIndex.find(function (s) { return s.id === subId; }) || subjectsIndex[0] || null;
      if (subSum) subId = subSum.id;
      const fullSub = subjectChapterCache.get(subId) || null;
      const chObj = (fullSub && fullSub.chapters && (fullSub.chapters.find(function (c) { return c.id === chId; }) || fullSub.chapters[0])) || null;
      const chSum = (subSum && subSum.chapterSummaries && (subSum.chapterSummaries.find(function (c) { return c.id === chId; }) || subSum.chapterSummaries[0])) || null;
      const isUrdu = subId === 'urdu';
      const subjectName = subSum
        ? (isUrdu ? (subSum.nameHindi || 'اردو') : (isEn ? subSum.nameEnglish : subSum.nameHindi))
        : subId;
      const chapterTitle = chObj
        ? (isUrdu ? (chObj.titleHindi || chObj.titleEnglish) : (isEn ? (chObj.titleEnglish || chObj.titleHindi) : (chObj.titleHindi || chObj.titleEnglish)))
        : (chSum ? (isUrdu ? (chSum.titleHindi || chSum.titleEnglish) : (isEn ? (chSum.titleEnglish || chSum.titleHindi) : (chSum.titleHindi || chSum.titleEnglish))) : '');
      return {
        subjectId: subId,
        subjectName: subjectName,
        chapterId: (chObj && chObj.id) || (chSum && chSum.id) || chId || 1,
        chapterTitle: chapterTitle,
        chapterObj: chObj,
        isUrdu: isUrdu
      };
    }

    function formatPortalInlineMd(raw) {
      const withVec = String(raw || '')
        .replace(/\\vec\{([A-Za-z0-9_']+)\}/g, '@@VEC_S@@$1@@VEC_E@@')
        .replace(/([A-Za-z])\u20D7/g, '@@VEC_S@@$1@@VEC_E@@');
      let html = escMath(withVec);
      html = html.replace(/@@VEC_S@@(.*?)@@VEC_E@@/g, '<span class="math-vec">$1</span>');
      html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
      html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');
      return html;
    }

    function formatPortalChatMd(rawText) {
      const lines = String(rawText || '').replace(/\r\n/g, '\n').split('\n');
      const out = [];
      let inUl = false, inOl = false;
      function closeLists() {
        if (inUl) { out.push('</ul>'); inUl = false; }
        if (inOl) { out.push('</ol>'); inOl = false; }
      }
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) { closeLists(); continue; }
        if (/^#{1,4}\s+/.test(line)) {
          closeLists();
          out.push('<h4>' + formatPortalInlineMd(line.replace(/^#{1,4}\s+/, '')) + '</h4>');
          continue;
        }
        if (/^[-•*]\s+/.test(line)) {
          if (inOl) { out.push('</ol>'); inOl = false; }
          if (!inUl) { out.push('<ul>'); inUl = true; }
          out.push('<li>' + formatPortalInlineMd(line.replace(/^[-•*]\s+/, '')) + '</li>');
          continue;
        }
        if (/^\d+[.)]\s+/.test(line)) {
          if (inUl) { out.push('</ul>'); inUl = false; }
          if (!inOl) { out.push('<ol>'); inOl = true; }
          out.push('<li>' + formatPortalInlineMd(line.replace(/^\d+[.)]\s+/, '')) + '</li>');
          continue;
        }
        closeLists();
        out.push('<p>' + formatPortalInlineMd(line) + '</p>');
      }
      closeLists();
      return out.join('') || '<p>' + escMath(rawText) + '</p>';
    }

    function simplifyOfflinePortal(text, modeTag, ctx) {
      const clean = String(text || '').replace(/\s+/g, ' ').trim();
      const q = clean.toLowerCase();
      const isEn = studyMedium === 'en' && !(ctx && ctx.isUrdu);
      const isUr = (ctx && ctx.isUrdu) || containsUrduScript(clean);
      const ch = ctx && ctx.chapterObj;
      const chLabel = (ctx && (ctx.chapterTitle || ctx.subjectName)) || 'Class 12 BSEB';
      const defs = (ch && ch.definitions) || [];
      const facts = (ch && ((isEn && ch.importantFactsEn && ch.importantFactsEn.length) ? ch.importantFactsEn : ch.importantFacts)) || [];
      const kpGroups = (ch && ((isEn && ch.keyPointGroupsEn && ch.keyPointGroupsEn.length) ? ch.keyPointGroupsEn : ch.keyPointGroups)) || [];
      const flatPts = [];
      for (let g = 0; g < kpGroups.length; g++) {
        const pts = kpGroups[g].points || [];
        for (let p = 0; p < pts.length; p++) if (pts[p]) flatPts.push(pts[p]);
      }
      const shorts = (ch && ch.shortQuestions) || [];
      const longs = (ch && ch.longQuestions) || [];
      const mcqs = (ch && ch.mcqs) || [];

      if (modeTag === 'two_mark') {
        const s = shorts[0];
        if (s) {
          const qTxt = (isEn && s.questionEn) || s.question;
          const pts = (isEn && s.answerPointsEn && s.answerPointsEn.length ? s.answerPointsEn : s.answerPoints) || [];
          const ans = (isEn && s.answerEn) || s.answer || '';
          if (isUr) {
            return '### ✍️ 2 نمبر کا بورڈ جواب (' + chLabel + ')\n**سوال:** ' + qTxt + '\n\n' + (pts.length ? pts.slice(0, 3).map(function (p, i) { return (i + 1) + '. ' + p; }).join('\n') : ans) + '\n\n**🎯 BSEB ٹپ:** 2 نمبر کے سوال میں 2–3 مختصر نکات یا فارمولا ضرور لکھیں۔';
          }
          return isEn
            ? '### ✍️ 2-Mark BSEB Answer — ' + chLabel + '\n**Q:** ' + qTxt + '\n\n' + (pts.length ? pts.slice(0, 3).map(function (p, i) { return (i + 1) + '. ' + p; }).join('\n') : ans) + '\n\n**🎯 Board Tip:** Keep 2-mark answers within 35–45 words with 1 crisp definition + 1 formula/example.'
            : '### ✍️ 2-अंक का BSEB बोर्ड उत्तर — ' + chLabel + '\n**प्रश्न:** ' + qTxt + '\n\n' + (pts.length ? pts.slice(0, 3).map(function (p, i) { return (i + 1) + '. ' + p; }).join('\n') : ans) + '\n\n**🎯 बोर्ड टिप:** 2-अंक उत्तर 35–45 शब्दों में 2–3 बुलेट पॉइंट्स और 1 सूत्र/उदाहरण के साथ लिखें।';
        }
      }

      if (modeTag === 'five_mark') {
        const l = longs[0];
        if (l) {
          const qTxt = (isEn && l.questionEn) || l.question;
          const pts = (isEn && l.answerPointsEn && l.answerPointsEn.length ? l.answerPointsEn : l.answerPoints) || [];
          const ans = (isEn && l.answerEn) || l.answer || '';
          const mid = (pts.slice(1, 4).length ? pts.slice(1, 4) : flatPts.slice(0, 3));
          if (isUr) {
            return '### 📝 5 نمبر کا مکمل بورڈ فارمیٹ (' + chLabel + ')\n**سوال:** ' + qTxt + '\n\n1. **تعارف / اصول:** ' + (pts[0] || ans.slice(0, 140)) + '\n2. **تفصیلی مراحل:**\n' + (mid.length ? mid.map(function (p) { return '- ' + p; }).join('\n') : '- NCERT نکات ترتیب سے لکھیں۔') + '\n3. **نتیجہ:** آخری جواب اور کلیدی الفاظ واضح لکھیں۔';
          }
          return isEn
            ? '### 📝 5-Mark Board Format — ' + chLabel + '\n**Q:** ' + qTxt + '\n\n1. **Introduction & Principle:** ' + (pts[0] || ans.slice(0, 150) || 'Define the core NCERT principle.') + '\n2. **Step-by-Step Derivation / Process:**\n' + (mid.length ? mid.map(function (p) { return '- ' + p; }).join('\n') : '- Write numbered logical steps.') + '\n3. **Diagram:** Draw a neat labelled pencil diagram (1–1.5 marks).\n4. **Conclusion / SI Unit:** Box the final relation.'
            : '### 📝 5-अंक का BSEB बोर्ड उत्तर फॉर्मेट — ' + chLabel + '\n**प्रश्न:** ' + qTxt + '\n\n1. **परिचय व सिद्धांत:** ' + (pts[0] || ans.slice(0, 150) || 'मुख्य NCERT सिद्धांत की परिभाषा लिखें।') + '\n2. **क्रमबद्ध व्याख्या:**\n' + (mid.length ? mid.map(function (p) { return '- ' + p; }).join('\n') : '- मुख्य चरणों को क्रमांकित बिंदुओं में लिखें।') + '\n3. **नामांकित चित्र:** पेंसिल से स्वच्छ नामांकित चित्र बनाएँ (1–1.5 अंक)।\n4. **निष्कर्ष / SI मात्रक:** अंतिम सूत्र को बॉक्स में बंद करें।';
        }
      }

      if (modeTag === 'trick') {
        const picks = (facts.length ? facts : flatPts).slice(0, 3);
        if (isUr) {
          return '### ⚡ یاد رکھنے کی آسان ٹرک (' + chLabel + ')\n' + (picks.length ? picks.map(function (p, i) { return (i + 1) + '. **کلیدی نکتہ:** ' + p; }).join('\n') : '- موضوع کو **سبب → عمل → نتیجہ** میں تقسیم کریں۔') + '\n\n**🧠 میموری ہیک:** کلیدی اصطلاحات کے پہلے حروف سے مختصر کوڈ بنائیں اور سونے سے پہلے 60 سیکنڈ دہرائیں۔';
        }
        return isEn
          ? '### ⚡ Memory Trick — ' + chLabel + '\n' + (picks.length ? picks.map(function (p, i) { return (i + 1) + '. **Anchor:** ' + p; }).join('\n') : '- Split into **Cause → Mechanism → Result**.') + '\n\n**🧠 Quick Recall Hack:** Turn the keywords into a 3-word story hook and recall the formula from units (`Unit → Formula`).'
          : '### ⚡ याद रखने की आसान ट्रिक — ' + chLabel + '\n' + (picks.length ? picks.map(function (p, i) { return (i + 1) + '. **मुख्य तथ्य:** ' + p; }).join('\n') : '- किसी भी कठिन विषय को **कारण → प्रक्रिया → परिणाम** में बाँटकर समझें।') + '\n\n**🧠 मेमोरी हैक:** मुख्य शब्दों के पहले अक्षरों से छोटा कोड बनाएँ और रात में 60 सेकंड आँखें बंद कर दोहराएँ।';
      }

      if (modeTag === 'mcqs') {
        const picked = mcqs.slice(0, 3);
        if (picked.length > 0) {
          const letters = ['A', 'B', 'C', 'D'];
          const blocks = picked.map(function (m, idx) {
            const qTxt = (isEn && m.questionEn) || m.question;
            const opts = (isEn && m.optionsEn && m.optionsEn.length ? m.optionsEn : m.options) || [];
            const ansL = letters[m.correctIndex] || 'A';
            const ansV = opts[m.correctIndex] || '';
            return (idx + 1) + '. **' + qTxt + '**\n   - ' + opts.map(function (o, oi) { return '(' + (letters[oi] || (oi + 1)) + ') ' + o; }).join(' · ') + '\n   - **' + (isUr ? 'جواب' : isEn ? 'Answer' : 'उत्तर') + ':** (' + ansL + ') ' + ansV;
          });
          return '### ❓ 3 Quick Practice MCQs — ' + chLabel + '\n' + blocks.join('\n\n');
        }
        return isEn
          ? '### ❓ 3 Quick Check Questions — ' + chLabel + '\n1. State the core NCERT definition/law of **' + chLabel + '**.\n2. Write the key SI unit and formula from **' + chLabel + '**.\n3. Mention one high-frequency BSEB 2027 board application.'
          : '### ❓ 3 त्वरित अभ्यास प्रश्न — ' + chLabel + '\n1. **' + chLabel + '** का मुख्य NCERT नियम या परिभाषा क्या है?\n2. इस अध्याय से प्रमुख सूत्र और SI मात्रक लिखें।\n3. बिहार बोर्ड 2027 में इसका मुख्य अनुप्रयोग क्या है?';
      }

      if (modeTag === 'explain' && ch) {
        const overview = (isEn && ch.overviewEn) || ch.overview || '';
        const topPts = (flatPts.length ? flatPts : facts).slice(0, 3);
        if (overview || topPts.length) {
          if (isUr) {
            return '### 💡 آسان اردو خلاصہ — ' + chLabel + '\n' + (overview ? overview.slice(0, 260) : '') + '\n\n' + topPts.map(function (p, i) { return (i + 1) + '. ' + p; }).join('\n');
          }
          return isEn
            ? '### 💡 Simple Explanation — ' + chLabel + '\n' + (overview ? overview.slice(0, 280) : '') + '\n\n**🪜 Key Takeaways:**\n' + topPts.map(function (p, i) { return (i + 1) + '. ' + p; }).join('\n')
            : '### 💡 आसान भाषा में समझें — ' + chLabel + '\n' + (overview ? overview.slice(0, 280) : '') + '\n\n**🪜 मुख्य बिंदु:**\n' + topPts.map(function (p, i) { return (i + 1) + '. ' + p; }).join('\n');
        }
      }

      if (isUr) {
        const urPrev = clean.length > 130 ? clean.slice(0, 130) + '…' : clean;
        return '### 💡 آسان اردو وضاحت\n"' + urPrev + '"\n\n1. سوال میں دیے گئے کلیدی نکات یا فارمولا کی علامتیں الگ لکھیں۔\n2. مرکزی NCERT اصول کو 1–2 آسان جملوں میں بیان کریں۔\n3. روزمرہ مثال کے ساتھ آخری نتیجہ نمایاں کریں۔\n\n**🎯 BSEB بورڈ ٹپ:** صاف خط اور کلیدی الفاظ کے نیچے لکیر کھینچیں۔';
      }
      if (q.includes('coulomb') || q.includes('कूलॉम') || q.includes('कूलंब')) {
        return isEn
          ? '### 💡 Coulomb’s Law Made Simple\nTwo point charges attract or repel with **F = (1/4πε₀)(q₁q₂/r²)** (vector form: `\\vec{F}`).\n- Bigger charges → stronger force.\n- Double the distance → 1/4 the force.\n- **🎯 BSEB Tip:** Write ε₀ unit (`C² N⁻¹ m⁻²`) clearly.'
          : '### 💡 कूलॉम का नियम (आसान भाषा में)\nदो बिंदु आवेशों के बीच बल **F = (1/4πε₀)(q₁q₂/r²)** होता है (सदिश रूप: `\\vec{F}`)।\n- आवेश बढ़ने पर बल बढ़ता है।\n- दूरी दोगुनी होने पर बल 1/4 हो जाता है।\n- **🎯 BSEB टिप:** ε₀ का मात्रक (`C² N⁻¹ m⁻²`) ज़रूर लिखें।';
      }
      if (q.includes('ohm') || q.includes('ओम') || q.includes('kirchhoff') || q.includes('किरचॉफ')) {
        return isEn
          ? '### 💡 Ohm & Kirchhoff Laws\n**V = I × R** — Voltage pushes current, Resistance slows it.\n- **KCL:** Conservation of Charge.\n- **KVL:** Conservation of Energy.\n- **🎯 BSEB Tip:** KCL/KVL conservation laws are top 1-mark MCQs.'
          : '### 💡 ओम व किरचॉफ के नियम\n**V = I × R** — वोल्टेज धारा को धक्का देता है और प्रतिरोध रोकता है।\n- **KCL:** आवेश संरक्षण सिद्धांत।\n- **KVL:** ऊर्जा संरक्षण सिद्धांत।\n- **🎯 BSEB टिप:** KCL/KVL संरक्षण नियम हर साल MCQ में आता है।';
      }
      if (q.includes('dna') || q.includes('rna') || q.includes('अनुलेखन') || q.includes('प्रतिकृति')) {
        return isEn
          ? '### 💡 Central Dogma (DNA → RNA → Protein)\n1. **Replication:** Semi-conservative DNA copy (5′→3′).\n2. **Transcription:** DNA → mRNA.\n3. **Translation:** mRNA → Protein (Start codon **AUG**).'
          : '### 💡 सेंट्रल डोग्मा (DNA → RNA → प्रोटीन)\n1. **प्रतिकृति:** DNA की अर्ध-संरक्षी कॉपी (5′→3′)।\n2. **अनुलेखन:** DNA से mRNA बनना।\n3. **अनुवादन:** राइबोसोम पर प्रोटीन बनना (**AUG** प्रारंभ कोडॉन)।';
      }
      if (ch && defs.length) {
        const matched = defs.find(function (d) {
          return (d.term && q.includes(d.term.toLowerCase())) || (d.englishTerm && q.includes(d.englishTerm.toLowerCase()));
        });
        if (matched) {
          return '### 💡 ' + (isEn ? (matched.englishTerm || matched.term) : matched.term) + '\n' + matched.definition + '\n\n**🎯 BSEB Tip:** ' + (isEn ? 'Add 1 formula or example for full marks.' : 'पूर्ण अंकों के लिए 1 उदाहरण या सूत्र जोड़ें।');
        }
      }
      const preview = clean.length > 130 ? clean.slice(0, 130) + '…' : clean;
      return isEn
        ? '### 💡 Simple Explanation\n"' + preview + '"\n\n1. Identify given values and formula symbols with SI units.\n2. State the core NCERT principle in 1–2 crisp lines.\n3. Solve step-by-step and box the final answer.'
        : '### 💡 आसान भाषा में समझें\n"' + preview + '"\n\n1. प्रश्न में दिए मान व सूत्र के प्रतीकों के SI मात्रक लिखें।\n2. मुख्य NCERT सिद्धांत को 1–2 सरल पंक्तियों में लिखें।\n3. चरणबद्ध हल कर अंतिम उत्तर को बॉक्स में लिखें।';
    }

    function scrollFaiFeed() {
      requestAnimationFrame(function () {
        const feed = document.getElementById('faiChatFeed');
        if (feed) feed.scrollTop = feed.scrollHeight;
      });
    }

    function stopPortalVoice(silent) {
      const was = fai.voiceListening;
      fai.voiceListening = false;
      if (fai.speechRec) {
        try { fai.speechRec.onend = null; fai.speechRec.stop(); } catch (_e) {}
        fai.speechRec = null;
      }
      try {
        if (window.AndroidBridge && typeof window.AndroidBridge.stopVoiceDictation === 'function') {
          window.AndroidBridge.stopVoiceDictation();
        }
      } catch (_e) {}
      if (!silent && was) {
        fai.status = '';
        renderFai();
      }
    }

    function togglePortalVoice() {
      if (fai.voiceListening) {
        stopPortalVoice(false);
        return;
      }
      const ctx = getPortalAiContext();
      const isEn = studyMedium === 'en';
      const langCode = ctx.isUrdu ? 'ur-IN' : (isEn ? 'en-IN' : 'hi-IN');
      if (window.AndroidBridge && typeof window.AndroidBridge.startVoiceDictation === 'function') {
        fai.voiceListening = true;
        fai.status = isEn ? '🎙️ Listening… tap 🎙️ again to stop' : '🎙️ सुन रहे हैं… रोकने के लिए 🎙️ दबाएँ';
        renderFai();
        try {
          window.AndroidBridge.startVoiceDictation('floating_tutor', langCode);
          return;
        } catch (_e) { fai.voiceListening = false; }
      }
      const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!Ctor) {
        fai.status = isEn ? 'Voice Ask requires Android mic permission or Chrome.' : 'बोलकर पूछने के लिए माइक अनुमति आवश्यक है।';
        renderFai();
        return;
      }
      try {
        const rec = new Ctor();
        rec.lang = langCode;
        rec.continuous = false;
        rec.interimResults = true;
        rec.onstart = function () {
          fai.voiceListening = true;
          fai.status = isEn ? '🎙️ Listening… speak clearly' : '🎙️ सुन रहे हैं… स्पष्ट बोलें';
          renderFai();
        };
        rec.onresult = function (ev) {
          let fin = '', inter = '';
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            const r = ev.results[i];
            const seg = (r && r[0] && r[0].transcript) || '';
            if (r.isFinal) fin += seg + ' ';
            else inter += seg;
          }
          if (fin.trim()) {
            fai.input = fai.input.trim() ? (fai.input.trim() + ' ' + fin.trim()) : fin.trim();
            const inpEl = document.getElementById('faiInput');
            if (inpEl) inpEl.value = fai.input;
          }
          const stEl = document.getElementById('faiStatusBar');
          if (stEl && inter.trim()) stEl.textContent = '🎙️ ' + inter.trim();
        };
        rec.onerror = function () {
          fai.voiceListening = false;
          fai.speechRec = null;
          fai.status = isEn ? 'Voice paused — tap 🎙️ to retry.' : 'आवाज़ नहीं मिली — पुनः 🎙️ दबाएँ।';
          renderFai();
        };
        rec.onend = function () {
          fai.voiceListening = false;
          fai.speechRec = null;
          fai.status = fai.input.trim() ? (isEn ? '✓ Voice captured! Tap ➤ to ask.' : '✓ प्रश्न लिख लिया गया! भेजने के लिए ➤ दबाएँ।') : '';
          renderFai();
        };
        fai.speechRec = rec;
        rec.start();
      } catch (_e) {
        fai.voiceListening = false;
        renderFai();
      }
    }

    function sendPortalAiMessage(rawQuery, modeTag) {
      const isEn = studyMedium === 'en';
      const ctx = getPortalAiContext();
      const trimmed = String(rawQuery || '').trim();
      const chLabel = ctx.chapterTitle || ctx.subjectName;
      const q = trimmed || (
        modeTag === 'explain' ? (isEn ? 'Explain ' + chLabel + ' simply' : chLabel + ' को आसान भाषा में समझाओ') :
        modeTag === 'two_mark' ? (isEn ? 'Write a 2-mark board answer from ' + chLabel : chLabel + ' से 2-अंक का बोर्ड उत्तर लिखो') :
        modeTag === 'five_mark' ? (isEn ? 'Write a 5-mark board format answer from ' + chLabel : chLabel + ' से 5-अंक का बोर्ड उत्तर फॉर्मेट लिखो') :
        modeTag === 'trick' ? (isEn ? 'Give a memory trick for ' + chLabel : chLabel + ' की याद रखने की ट्रिक बताओ') :
        modeTag === 'mcqs' ? (isEn ? 'Ask 3 practice MCQs on ' + chLabel : chLabel + ' पर 3 अभ्यास MCQ पूछो') : ''
      );
      if (!q) return;

      const isUr = ctx.isUrdu || containsUrduScript(q);
      fai.messages.push({
        id: 'u_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
        role: 'user',
        text: modeTag === 'ocr' ? ('📷 ' + q) : q,
        isUrdu: isUr
      });
      if (fai.messages.length > 40) fai.messages = fai.messages.slice(-40);
      fai.input = '';
      fai.status = '';

      refreshModelBadge();
      const shouldCallLocal = fai.localModelReady && window.AndroidBridge && typeof window.AndroidBridge.explainInAasanBhasha === 'function' && (!modeTag || modeTag === 'ocr' || modeTag === 'explain');
      if (shouldCallLocal) {
        fai.busy = true;
        renderFai();
        scrollFaiFeed();
        try {
          const ctxPrompt = ctx.chapterTitle ? ('[' + ctx.subjectName + ' - ' + ctx.chapterTitle + '] ' + q) : q;
          const res = window.AndroidBridge.explainInAasanBhasha(ctxPrompt, isUr ? 'ur' : studyMedium, 'portal_' + Date.now());
          if (res && res !== 'PENDING') {
            fai.busy = false;
            fai.messages.push({
              id: 'ai_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
              role: 'ai',
              text: sanitizePortalAasanReply(res),
              isUrdu: containsUrduScript(res) || isUr
            });
            renderFai();
            scrollFaiFeed();
          }
          return;
        } catch (_e) { fai.busy = false; }
      }

      const reply = sanitizePortalAasanReply(simplifyOfflinePortal(q, modeTag, ctx));
      fai.busy = false;
      fai.messages.push({
        id: 'ai_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        role: 'ai',
        text: reply,
        isUrdu: containsUrduScript(reply) || isUr
      });
      renderFai();
      scrollFaiFeed();
    }

    function bindEdgeSnapDrag(bubbleEl) {
      if (!bubbleEl) return;
      let dragging = false, moved = false, sx = 0, sy = 0, ox = 0, oy = 0;
      bubbleEl.addEventListener('pointerdown', function (ev) {
        dragging = true; moved = false;
        const r = bubbleEl.getBoundingClientRect();
        sx = ev.clientX; sy = ev.clientY; ox = r.left; oy = r.top;
        bubbleEl.classList.remove('is-snapping');
        try { bubbleEl.setPointerCapture(ev.pointerId); } catch (_e) {}
      });
      bubbleEl.addEventListener('pointermove', function (ev) {
        if (!dragging) return;
        const dx = ev.clientX - sx, dy = ev.clientY - sy;
        if (Math.abs(dx) > 5 || Math.abs(dy) > 5) moved = true;
        if (!moved) return;
        const maxX = Math.max(10, window.innerWidth - bubbleEl.offsetWidth - 10);
        const maxY = Math.max(14, window.innerHeight - bubbleEl.offsetHeight - 84);
        const nx = Math.min(maxX, Math.max(10, ox + dx));
        const ny = Math.min(maxY, Math.max(14, oy + dy));
        bubbleEl.style.left = Math.round(nx) + 'px';
        bubbleEl.style.top = Math.round(ny) + 'px';
        bubbleEl.style.right = 'auto';
        bubbleEl.style.bottom = 'auto';
      });
      const end = function () {
        if (!dragging) return;
        dragging = false;
        if (!moved) {
          fai.minimized = false;
          renderFai();
          scrollFaiFeed();
          return;
        }
        const r = bubbleEl.getBoundingClientRect();
        const side = (r.left + r.width / 2) < (window.innerWidth / 2) ? 'left' : 'right';
        const targetLeft = side === 'left' ? 10 : Math.max(10, window.innerWidth - r.width - 10);
        const clampedY = Math.min(Math.max(14, r.top), Math.max(14, window.innerHeight - r.height - 84));
        bubbleEl.classList.add('is-snapping');
        bubbleEl.classList.toggle('docked-left', side === 'left');
        bubbleEl.classList.toggle('docked-right', side === 'right');
        bubbleEl.style.left = Math.round(targetLeft) + 'px';
        bubbleEl.style.top = Math.round(clampedY) + 'px';
        bubbleEl.style.right = 'auto';
        bubbleEl.style.bottom = 'auto';
        fai.dock = { side: side, y: Math.round(clampedY) };
        saveDockPos(fai.dock);
      };
      bubbleEl.addEventListener('pointerup', end);
      bubbleEl.addEventListener('pointercancel', end);
    }

    function extractPortalRectText(rect) {
      const left = rect.x, top = rect.y, right = rect.x + rect.w, bottom = rect.y + rect.h;
      function hits(r) {
        if (!r || r.width <= 0 || r.height <= 0) return false;
        const ow = Math.min(right, r.right) - Math.max(left, r.left);
        const oh = Math.min(bottom, r.bottom) - Math.max(top, r.top);
        if (ow <= 0 || oh <= 0) return false;
        const minA = Math.max(1, Math.min(r.width * r.height, rect.w * rect.h));
        return (ow * oh >= minA * 0.25) || (ow >= 6 && oh >= 6);
      }
      const frags = [];
      const rootNode = document.getElementById('app') || document.body;
      const walker = document.createTreeWalker(rootNode, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      let node = walker.nextNode();
      while (node) {
        const raw = node.textContent || '';
        if (raw.trim()) {
          const par = node.parentElement;
          if (par && !par.closest('.screen-crop-overlay, .fai-drawer, .fai-backdrop, .fai-bubble, script, style')) {
            const st = window.getComputedStyle(par);
            if (st.display !== 'none' && st.visibility !== 'hidden') {
              range.selectNodeContents(node);
              const fr = range.getBoundingClientRect();
              if (hits(fr)) {
                frags.push({ text: raw.replace(/\s+/g, ' ').trim(), top: fr.top, left: fr.left });
              }
            }
          }
        }
        node = walker.nextNode();
      }
      if (!frags.length) return '';
      const isUr = containsUrduScript(frags.map(function (f) { return f.text; }).join(' '));
      frags.sort(function (a, b) {
        if (Math.abs(a.top - b.top) > 10) return a.top - b.top;
        return isUr ? b.left - a.left : a.left - b.left;
      });
      return frags.map(function (f) { return f.text; }).join(' ').trim().slice(0, 1400);
    }

    function openPortalScreenCropOverlay() {
      const isEn = studyMedium === 'en';
      const existing = document.getElementById('portalScreenCropOverlay');
      if (existing) existing.remove();
      const vw = window.innerWidth || 360;
      const vh = window.innerHeight || 640;
      const crop = {
        w: Math.round(Math.min(Math.max(vw * 0.78, 210), vw - 28)),
        h: Math.round(Math.min(Math.max(vh * 0.28, 124), vh - 150)),
        x: 0,
        y: 0
      };
      crop.x = Math.round((vw - crop.w) / 2);
      crop.y = Math.round(Math.max(64, (vh - crop.h) / 2 - 20));
      const drawerEl = document.getElementById('faiDrawer');
      const bgEl = document.getElementById('faiBackdrop');
      if (drawerEl) drawerEl.style.display = 'none';
      if (bgEl) bgEl.style.display = 'none';

      const ov = document.createElement('div');
      ov.id = 'portalScreenCropOverlay';
      ov.className = 'screen-crop-overlay';
      ov.innerHTML =
        '<div class="screen-crop-shade" data-cs="top"></div>' +
        '<div class="screen-crop-shade" data-cs="bottom"></div>' +
        '<div class="screen-crop-shade" data-cs="left"></div>' +
        '<div class="screen-crop-shade" data-cs="right"></div>' +
        '<div class="screen-crop-hint">✂️ ' + (isEn ? 'Drag box or handles to frame text' : 'टेक्स्ट चुनने के लिए बॉक्स या कोने खींचें') + ' · <span id="pCropDims"></span></div>' +
        '<div class="screen-crop-box" id="pCropBox">' +
          '<div class="screen-crop-grid-h1"></div><div class="screen-crop-grid-h2"></div><div class="screen-crop-grid-v1"></div><div class="screen-crop-grid-v2"></div>' +
          '<div class="screen-crop-handle" data-handle="nw"></div><div class="screen-crop-handle" data-handle="ne"></div>' +
          '<div class="screen-crop-handle" data-handle="sw"></div><div class="screen-crop-handle" data-handle="se"></div>' +
          '<div class="screen-crop-handle" data-handle="n"></div><div class="screen-crop-handle" data-handle="s"></div>' +
          '<div class="screen-crop-handle" data-handle="w"></div><div class="screen-crop-handle" data-handle="e"></div>' +
        '</div>' +
        '<div class="screen-crop-toolbar">' +
          '<button type="button" class="fai-btn" id="pCropCancel">' + (isEn ? 'Cancel' : 'रद्द करें') + '</button>' +
          '<button type="button" class="fai-btn fai-btn-primary" id="pCropConfirm">✓ ' + (isEn ? 'Ask AI About Selection' : 'चयनित भाग AI से पूछें') + '</button>' +
        '</div>';
      document.body.appendChild(ov);

      const box = ov.querySelector('#pCropBox');
      const dims = ov.querySelector('#pCropDims');
      const shT = ov.querySelector('[data-cs="top"]');
      const shB = ov.querySelector('[data-cs="bottom"]');
      const shL = ov.querySelector('[data-cs="left"]');
      const shR = ov.querySelector('[data-cs="right"]');
      function sync() {
        const curVw = window.innerWidth || 360, curVh = window.innerHeight || 640;
        box.style.left = crop.x + 'px'; box.style.top = crop.y + 'px';
        box.style.width = crop.w + 'px'; box.style.height = crop.h + 'px';
        shT.style.cssText = 'left:0;top:0;width:100vw;height:' + Math.max(0, crop.y) + 'px;';
        shB.style.cssText = 'left:0;top:' + Math.min(curVh, crop.y + crop.h) + 'px;width:100vw;height:' + Math.max(0, curVh - (crop.y + crop.h)) + 'px;';
        shL.style.cssText = 'left:0;top:' + crop.y + 'px;width:' + Math.max(0, crop.x) + 'px;height:' + Math.max(0, crop.h) + 'px;';
        shR.style.cssText = 'left:' + Math.min(curVw, crop.x + crop.w) + 'px;top:' + crop.y + 'px;width:' + Math.max(0, curVw - (crop.x + crop.w)) + 'px;height:' + Math.max(0, crop.h) + 'px;';
        dims.textContent = Math.round(crop.w) + ' × ' + Math.round(crop.h) + ' px';
      }
      sync();

      let mode = '', sx = 0, sy = 0, orig = null;
      box.addEventListener('pointerdown', function (ev) {
        const hEl = ev.target && ev.target.closest ? ev.target.closest('[data-handle]') : null;
        mode = (hEl && hEl.getAttribute('data-handle')) || 'move';
        sx = ev.clientX; sy = ev.clientY;
        orig = { x: crop.x, y: crop.y, w: crop.w, h: crop.h };
        try { box.setPointerCapture(ev.pointerId); } catch (_e) {}
        ev.preventDefault();
      });
      box.addEventListener('pointermove', function (ev) {
        if (!mode || !orig) return;
        const dx = ev.clientX - sx, dy = ev.clientY - sy;
        const curVw = window.innerWidth || 360, curVh = window.innerHeight || 640;
        const minW = 70, minH = 42, pad = 8;
        let nx = orig.x, ny = orig.y, nw = orig.w, nh = orig.h;
        if (mode === 'move') {
          nx = Math.max(pad, Math.min(curVw - nw - pad, orig.x + dx));
          ny = Math.max(pad, Math.min(curVh - nh - pad, orig.y + dy));
        } else {
          if (mode.indexOf('e') !== -1) nw = Math.max(minW, Math.min(curVw - orig.x - pad, orig.w + dx));
          if (mode.indexOf('s') !== -1) nh = Math.max(minH, Math.min(curVh - orig.y - pad, orig.h + dy));
          if (mode.indexOf('w') !== -1) { nx = Math.max(pad, Math.min(orig.x + orig.w - minW, orig.x + dx)); nw = orig.x + orig.w - nx; }
          if (mode.indexOf('n') !== -1) { ny = Math.max(pad, Math.min(orig.y + orig.h - minH, orig.y + dy)); nh = orig.y + orig.h - ny; }
        }
        crop.x = Math.round(nx); crop.y = Math.round(ny); crop.w = Math.round(nw); crop.h = Math.round(nh);
        sync();
      });
      box.addEventListener('pointerup', function () { mode = ''; });
      box.addEventListener('pointercancel', function () { mode = ''; });

      ov.querySelector('#pCropCancel').onclick = function () { ov.remove(); renderFai(); };
      ov.querySelector('#pCropConfirm').onclick = function () {
        const curVw = Math.max(1, window.innerWidth || 360);
        const curVh = Math.max(1, window.innerHeight || 640);
        const extracted = extractPortalRectText(crop);
        ov.remove();
        fai.open = true;
        fai.minimized = false;
        if (extracted) {
          sendPortalAiMessage(extracted, 'ocr');
          return;
        }
        if (window.AndroidBridge && typeof window.AndroidBridge.captureScreenAreaOcr === 'function') {
          fai.status = isEn ? '🔍 Running ML Kit / Urdu OCR on selected area...' : '🔍 चयनित भाग पर ML Kit / उर्दू OCR चल रहा है...';
          renderFai();
          try { window.AndroidBridge.captureScreenAreaOcr(crop.x / curVw, crop.y / curVh, crop.w / curVw, crop.h / curVh); return; } catch (_e) {}
        }
        fai.status = isEn ? 'No text found inside selection. Try 📷 Snap Question.' : 'इस भाग में टेक्स्ट नहीं मिला। कृपया 📷 प्रश्न स्कैन उपयोग करें।';
        renderFai();
      };
    }

    function renderFai() {
      refreshModelBadge();
      if (!fai.open || isPortalExamActive()) { host.innerHTML = ''; return; }
      const isEn = studyMedium === 'en';
      if (fai.minimized) {
        const dockClass = fai.dock.side === 'left' ? 'docked-left' : 'docked-right';
        const hStyle = fai.dock.side === 'left' ? 'left:10px;right:auto;' : 'right:10px;left:auto;';
        const vStyle = typeof fai.dock.y === 'number' && Number.isFinite(fai.dock.y)
          ? ('top:' + Math.round(fai.dock.y) + 'px;bottom:auto;')
          : 'bottom:84px;top:auto;';
        host.innerHTML =
          '<button type="button" class="fai-bubble ' + dockClass + '" id="faiBubble" style="' + hStyle + vStyle + '" aria-label="Open BSEB AI Tutor">' +
            '<span class="fai-bubble-emoji" aria-hidden="true">🤖</span>' +
            '<span class="fai-bubble-label">AI</span>' +
            '<span class="fai-status-dot ' + (fai.localModelReady ? 'is-local' : 'is-smart') + '" aria-hidden="true"></span>' +
          '</button>';
        bindEdgeSnapDrag(document.getElementById('faiBubble'));
        return;
      }

      const ctx = getPortalAiContext();
      const ctxLabel = ctx.chapterTitle ? (ctx.subjectName + ' · Ch ' + ctx.chapterId + ': ' + ctx.chapterTitle) : ctx.subjectName;
      const isInpUr = containsUrduScript(fai.input) || ctx.isUrdu;

      const msgsHtml = fai.messages.length
        ? fai.messages.map(function (m) {
            const rtlCls = m.isUrdu ? ' rtl-urdu' : '';
            const rtlAttr = m.isUrdu ? ' dir="rtl" lang="ur"' : '';
            if (m.role === 'user') {
              return '<div class="fai-msg-row user"><div class="fai-msg-bubble' + rtlCls + '"' + rtlAttr + '>' + esc(m.text) + '</div></div>';
            }
            const speakingThis = portalTtsPlaying && portalTtsSource === ('floating_ai_' + m.id);
            return (
              '<div class="fai-msg-row ai">' +
                '<div class="fai-msg-bubble' + rtlCls + '"' + rtlAttr + '>' + formatPortalChatMd(m.text) + '</div>' +
                '<div class="fai-msg-tools">' +
                  '<button type="button" class="fai-tool-btn' + (speakingThis ? ' is-active' : '') + '" data-pfai-speak="' + esc(m.id) + '">' + (speakingThis ? ('⏹ ' + (isEn ? 'Stop' : 'रोकें')) : ('🔊 ' + (isEn ? 'Listen' : 'सुनें'))) + '</button>' +
                  '<button type="button" class="fai-tool-btn' + (m.copied ? ' is-done' : '') + '" data-pfai-copy="' + esc(m.id) + '">' + (m.copied ? ('✓ ' + (isEn ? 'Copied' : 'कॉपी हुआ')) : ('📋 ' + (isEn ? 'Copy' : 'कॉपी'))) + '</button>' +
                  '<button type="button" class="fai-tool-btn' + (m.savedCard ? ' is-done' : '') + '" data-pfai-save="' + esc(m.id) + '">' + (m.savedCard ? ('✓ ' + (isEn ? 'Saved' : 'सहेजा गया')) : ('🃏 ' + (isEn ? 'Save to Flashcards' : 'फ़्लैशकार्ड में सहेजें'))) + '</button>' +
                '</div>' +
              '</div>'
            );
          }).join('')
        : '<div class="fai-welcome-card">' +
            '<div class="fai-welcome-icon" aria-hidden="true">🤖</div>' +
            '<div class="fai-welcome-title">' + (isEn ? 'Ask Anything About Class 12 BSEB' : 'कक्षा 12 BSEB का कोई भी प्रश्न पूछें') + '</div>' +
            '<div class="fai-welcome-sub">' + esc(isEn ? ('Tap a quick chip below for ' + (ctx.chapterTitle || ctx.subjectName) + ', snap a photo with 📷, or speak your doubt with 🎙️.') : ((ctx.chapterTitle || ctx.subjectName) + ' के लिए नीचे दिए गए चिप दबाएँ, 📷 से प्रश्न स्कैन करें या 🎙️ से बोलकर पूछें।')) + '</div>' +
          '</div>';

      const typingHtml = fai.busy
        ? '<div class="fai-msg-row ai"><div class="fai-msg-bubble"><div class="fai-typing-dots"><span></span><span></span><span></span></div></div></div>'
        : '';

      host.innerHTML =
        '<div class="fai-backdrop" id="faiBackdrop"></div>' +
        '<section class="fai-drawer' + (fai.fullscreen ? ' is-fullscreen' : '') + '" id="faiDrawer" role="dialog" aria-modal="true" aria-label="BSEB AI Tutor">' +
          '<div class="fai-sheet-grabber" aria-hidden="true"></div>' +
          '<header class="fai-drawer-head">' +
            '<div class="fai-head-left">' +
              '<div class="fai-head-title-row">' +
                '<span class="fai-head-title">🤖 ' + (isEn ? 'BSEB AI Tutor' : 'BSEB AI ट्यूटर') + '</span>' +
                (fai.localModelReady
                  ? '<span class="fai-model-badge is-local">⚡ Lite AI</span>'
                  : '<button type="button" class="fai-model-badge is-setup" id="faiSetupModel">⚙️ ' + (isEn ? 'Setup Model' : 'मॉडल सेटअप') + '</button>') +
              '</div>' +
              '<div class="fai-context-pill" title="' + esc(ctxLabel) + '"><span class="fai-context-dot"></span><span>' + esc(ctxLabel) + '</span></div>' +
            '</div>' +
            '<div class="fai-head-actions">' +
              '<button type="button" class="fai-icon-btn" id="faiClear" title="' + (isEn ? 'Clear chat' : 'चैट साफ़ करें') + '">🧹</button>' +
              '<button type="button" class="fai-icon-btn" id="faiExpand" title="' + (fai.fullscreen ? 'Exit fullscreen' : 'Fullscreen') + '">' + (fai.fullscreen ? '⤡' : '⤢') + '</button>' +
              '<button type="button" class="fai-icon-btn" id="faiMin" title="' + (isEn ? 'Minimize' : 'बंद करें') + '">✕</button>' +
            '</div>' +
          '</header>' +
          '<div class="fai-chat-feed" id="faiChatFeed">' + msgsHtml + typingHtml + '</div>' +
          (fai.status ? '<div class="fai-status-bar" id="faiStatusBar">' + esc(fai.status) + '</div>' : '') +
          '<div class="fai-prompt-rail">' +
            '<button type="button" class="fai-prompt-chip" data-pfai-chip="explain">💡 ' + (isEn ? 'Explain Simply' : 'आसान भाषा में') + '</button>' +
            '<button type="button" class="fai-prompt-chip" data-pfai-chip="two_mark">✍️ ' + (isEn ? '2-Mark Answer' : '2-अंक उत्तर') + '</button>' +
            '<button type="button" class="fai-prompt-chip" data-pfai-chip="five_mark">📝 ' + (isEn ? '5-Mark Board Format' : '5-अंक बोर्ड फॉर्मेट') + '</button>' +
            '<button type="button" class="fai-prompt-chip" data-pfai-chip="trick">⚡ ' + (isEn ? 'Memory Trick' : 'याद करने की ट्रिक') + '</button>' +
            '<button type="button" class="fai-prompt-chip" data-pfai-chip="mcqs">❓ ' + (isEn ? 'Ask 3 MCQs' : '3 MCQ पूछो') + '</button>' +
          '</div>' +
          '<div class="fai-composer">' +
            '<input type="file" id="faiWebOcrFile" accept="image/*" capture="environment" style="display:none;" />' +
            '<button type="button" class="fai-composer-btn" id="faiOcr" title="' + (isEn ? 'Snap Question (OCR)' : 'प्रश्न स्कैन करें (OCR)') + '">📷</button>' +
            '<button type="button" class="fai-composer-btn" id="faiSelectArea" title="' + (isEn ? 'Crop Screen Area' : 'स्क्रीन भाग चुनें') + '">✂️</button>' +
            '<button type="button" class="fai-composer-btn' + (fai.voiceListening ? ' is-listening' : '') + '" id="faiVoice" title="' + (isEn ? 'Voice Ask' : 'बोलकर पूछें') + '">' + (fai.voiceListening ? '⏹' : '🎙️') + '</button>' +
            '<textarea class="fai-composer-input' + (isInpUr ? ' rtl-urdu' : '') + '" id="faiInput" rows="1"' + (isInpUr ? ' dir="rtl" lang="ur"' : '') + ' placeholder="' + (isEn ? 'Ask any Class 12 doubt, formula, or question...' : 'कक्षा 12 का कोई भी प्रश्न या सूत्र पूछें...') + '">' + esc(fai.input) + '</textarea>' +
            '<button type="button" class="fai-send-btn" id="faiSend"' + (fai.busy ? ' disabled' : '') + ' title="' + (isEn ? 'Send' : 'भेजें') + '">➤</button>' +
          '</div>' +
        '</section>';

      function minimizeDrawer() {
        stopPortalVoice(true);
        fai.minimized = true;
        fai.fullscreen = false;
        renderFai();
      }
      const bd = document.getElementById('faiBackdrop');
      if (bd) bd.addEventListener('click', minimizeDrawer);
      const minBtn = document.getElementById('faiMin');
      if (minBtn) minBtn.addEventListener('click', minimizeDrawer);
      const expToggle = document.getElementById('faiExpand');
      if (expToggle) expToggle.addEventListener('click', function () { fai.fullscreen = !fai.fullscreen; renderFai(); scrollFaiFeed(); });
      const clearBtn = document.getElementById('faiClear');
      if (clearBtn) clearBtn.addEventListener('click', function () {
        stopSpeechReadAloud();
        stopPortalVoice(true);
        fai.messages = [];
        fai.status = '';
        renderFai();
      });
      const setupBtn = document.getElementById('faiSetupModel');
      if (setupBtn) setupBtn.addEventListener('click', function () {
        if (window.AndroidBridge && typeof window.AndroidBridge.openSettings === 'function') {
          window.AndroidBridge.openSettings();
        } else if (window.AndroidBridge && typeof window.AndroidBridge.openSettingsFromWeb === 'function') {
          window.AndroidBridge.openSettingsFromWeb();
        }
      });

      host.querySelectorAll('[data-pfai-chip]').forEach(function (chip) {
        chip.addEventListener('click', function () {
          sendPortalAiMessage(fai.input, chip.getAttribute('data-pfai-chip') || 'explain');
        });
      });
      host.querySelectorAll('[data-pfai-speak]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const id = btn.getAttribute('data-pfai-speak');
          const m = fai.messages.find(function (x) { return x.id === id; });
          if (!m) return;
          const srcKey = 'floating_ai_' + m.id;
          if (portalTtsPlaying && portalTtsSource === srcKey) {
            stopSpeechReadAloud();
            renderFai();
            return;
          }
          const plain = String(m.text || '').replace(/[#*`]/g, '').replace(/\s+/g, ' ').trim();
          if (!plain) return;
          const lang = m.isUrdu ? 'ur' : (isEn ? 'en' : 'hi');
          speakPortalOffline(plain, lang, srcKey);
          renderFai();
        });
      });
      host.querySelectorAll('[data-pfai-copy]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const id = btn.getAttribute('data-pfai-copy');
          const m = fai.messages.find(function (x) { return x.id === id; });
          if (!m) return;
          const plain = String(m.text || '').replace(/^#{1,4}\s+/gm, '').replace(/\*\*/g, '').trim();
          function done() {
            m.copied = true;
            renderFai();
            setTimeout(function () { m.copied = false; if (fai.open && !fai.minimized) renderFai(); }, 1800);
          }
          if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            navigator.clipboard.writeText(plain).then(done).catch(done);
          } else {
            done();
          }
        });
      });
      host.querySelectorAll('[data-pfai-save]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const id = btn.getAttribute('data-pfai-save');
          const idx = fai.messages.findIndex(function (x) { return x.id === id; });
          if (idx < 0) return;
          const aiM = fai.messages[idx];
          let prevU = null;
          for (let k = idx - 1; k >= 0; k--) {
            if (fai.messages[k].role === 'user') { prevU = fai.messages[k]; break; }
          }
          const curCtx = getPortalAiContext();
          const front = String((prevU && prevU.text) || curCtx.chapterTitle || curCtx.subjectName).replace(/^📷\s*/, '').replace(/\s+/g, ' ').trim().slice(0, 140);
          const back = String(aiM.text || '').replace(/[#*`]/g, '').trim().slice(0, 650);
          const list = loadCustomFlashcardsPortal();
          list.unshift({
            id: 'ai_fc_' + Date.now(),
            subjectId: curCtx.subjectId,
            chapterId: curCtx.chapterId,
            front: front || curCtx.subjectName,
            back: back,
            isUrdu: Boolean(aiM.isUrdu || containsUrduScript(front + ' ' + back)),
            createdAt: Date.now()
          });
          saveCustomFlashcardsPortal(list);
          aiM.savedCard = true;
          fai.status = isEn ? ('✓ Saved to Flashcards (' + curCtx.subjectName + ')!') : ('✓ फ़्लैशकार्ड में सहेजा गया (' + curCtx.subjectName + ')!');
          renderFai();
        });
      });

      const inp = document.getElementById('faiInput');
      if (inp) {
        function autoSize() {
          inp.style.height = 'auto';
          inp.style.height = Math.min(112, Math.max(40, inp.scrollHeight)) + 'px';
        }
        autoSize();
        inp.addEventListener('input', function () { fai.input = inp.value; autoSize(); });
        inp.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter' && !ev.shiftKey) {
            ev.preventDefault();
            if (fai.input.trim()) sendPortalAiMessage(fai.input);
          }
        });
      }

      const webOcrFile = document.getElementById('faiWebOcrFile');
      if (webOcrFile) {
        webOcrFile.addEventListener('change', async function () {
          const file = webOcrFile.files && webOcrFile.files[0];
          if (!file) return;
          fai.status = isEn ? '📷 Scanning question photo...' : '📷 प्रश्न की फ़ोटो स्कैन हो रही है...';
          renderFai();
          let found = '';
          try {
            if (typeof window.TextDetector === 'function' && typeof createImageBitmap === 'function') {
              const bmp = await createImageBitmap(file);
              const blocks = await new window.TextDetector().detect(bmp);
              found = blocks.map(function (b) { return String((b && b.rawValue) || '').trim(); }).filter(Boolean).join('\n').trim();
            }
          } catch (_e) {}
          if (found) {
            sendPortalAiMessage(found, 'ocr');
          } else {
            fai.status = isEn ? '📷 Photo loaded. Full ML Kit OCR runs in the Android app.' : '📷 फ़ोटो लोड हुई। पूर्ण ML Kit OCR Android ऐप में चलता है।';
            renderFai();
          }
        });
      }
      const ocrBtn = document.getElementById('faiOcr');
      if (ocrBtn) {
        ocrBtn.addEventListener('click', function () {
          if (window.AndroidBridge && typeof window.AndroidBridge.captureAndRecognizeAnswer === 'function') {
            fai.status = isEn ? '📷 Opening OCR Scanner (Hindi / English / Urdu)...' : '📷 OCR स्कैनर खुल रहा है (हिंदी / English / उर्दू)...';
            renderFai();
            try { window.AndroidBridge.captureAndRecognizeAnswer('floating_tutor'); return; } catch (_e) {}
          }
          if (webOcrFile) { webOcrFile.value = ''; webOcrFile.click(); }
        });
      }
      const selectAreaBtn = document.getElementById('faiSelectArea');
      if (selectAreaBtn) selectAreaBtn.addEventListener('click', openPortalScreenCropOverlay);
      const voiceBtn = document.getElementById('faiVoice');
      if (voiceBtn) voiceBtn.addEventListener('click', togglePortalVoice);
      const sendBtn = document.getElementById('faiSend');
      if (sendBtn) sendBtn.addEventListener('click', function () {
        if (fai.input.trim()) sendPortalAiMessage(fai.input);
        else {
          fai.status = isEn ? 'Type a doubt, snap with 📷, or tap a quick chip.' : 'अपना प्रश्न लिखें, 📷 से स्कैन करें या चिप दबाएँ।';
          renderFai();
        }
      });
      window.__faiExplainNow = function () {
        if (fai.input.trim()) sendPortalAiMessage(fai.input);
      };
    }

    const prevOcrCb = window.onNativeOcrResult;
    window.onNativeOcrResult = function (callbackId, text) {
      const cleaned = String(text || '').trim();
      if (callbackId === 'snap_flashcard') {
        snapModalOpen = true;
        if (cleaned) {
          const lines = cleaned.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
          if (!snapFront.trim() && lines.length >= 2) {
            snapFront = lines[0].slice(0, 140);
            snapBack = lines.slice(1).join('\n');
          } else {
            snapBack = snapBack.trim() ? (snapBack.trim() + '\n' + cleaned) : cleaned;
          }
          snapStatus = containsUrduScript(cleaned)
            ? t('✓ Urdu (RTL) OCR scanned! Edit & save.', '✓ उर्दू (RTL) OCR स्कैन पूरा! संपादित कर सहेजें।')
            : t('✓ Photo OCR scanned! Edit & save.', '✓ फ़ोटो OCR स्कैन पूरा! संपादित कर सहेजें।');
        } else {
          snapStatus = t('No text detected — try clearer lighting.', 'टेक्स्ट नहीं मिला — स्पष्ट फ़ोटो लें।');
        }
        renderActivePortalMode();
        return;
      }
      if (callbackId && (callbackId.indexOf('short_') === 0 || callbackId.indexOf('long_') === 0) && activeTest) {
        const isShort = callbackId.indexOf('short_') === 0;
        const idx = Number(callbackId.slice(isShort ? 6 : 5));
        const list = isShort ? activeTest.shortQuestions : activeTest.longQuestions;
        const drafts = isShort ? activeTest.shortDrafts : activeTest.longDrafts;
        if (Number.isFinite(idx) && list[idx]) {
          if (cleaned) {
            drafts[idx] = drafts[idx] ? (drafts[idx] + '\n' + cleaned) : cleaned;
            cbtVoiceStatus = containsUrduScript(cleaned)
              ? t('✓ Urdu (RTL) handwritten answer scanned! Will be graded on Submit.', '✓ उर्दू (RTL) हस्तलिखित उत्तर स्कैन हुआ! सबमिट पर मूल्यांकन होगा।')
              : t('✓ Handwritten answer scanned & added! Will be graded on Submit.', '✓ हस्तलिखित उत्तर स्कैन होकर जुड़ गया! सबमिट पर मूल्यांकन होगा।');
          } else {
            cbtVoiceStatus = t('No text detected — try clearer lighting or type/dictate your answer.', 'टेक्स्ट नहीं मिला — स्पष्ट प्रकाश में पुनः स्कैन करें या बोलकर लिखें।');
          }
          if (activeTest.submitted) {
            const useEnSubj = cbtLangMode === 'en' || (cbtLangMode !== 'hi' && useEnglishFor(activeTest.subjectId));
            evaluateSingleSubjectivePortal(isShort ? 'short' : 'long', idx, useEnSubj, false);
            recalculateSubmittedSummaryPortal();
          }
          analytics.resumableTest = activeTest;
          persistAnalytics();
          renderLiveCbt();
          return;
        }
      }
      if (callbackId === 'screen_crop_tutor' || callbackId === 'floating_tutor' || !callbackId) {
        fai.open = true;
        fai.minimized = false;
        if (cleaned) {
          fai.input = '';
          fai.status = '';
          sendPortalAiMessage(cleaned, 'ocr');
        } else {
          fai.status = studyMedium === 'en' ? 'No text detected — try clearer lighting.' : 'टेक्स्ट नहीं मिला — कृपया स्पष्ट फ़ोटो लें।';
          renderFai();
        }
        return;
      }
      if (typeof prevOcrCb === 'function') prevOcrCb(callbackId, text);
    };
    window.onNativeVoiceDictationState = function (callbackId, listening, statusText) {
      if (callbackId === 'floating_tutor') {
        const isListeningFai = listening === true || listening === 'listening';
        fai.voiceListening = isListeningFai;
        if (isListeningFai) {
          fai.status = studyMedium === 'en' ? '🎙️ Listening… speak in Hindi, English, or Urdu' : '🎙️ सुन रहे हैं… हिंदी, English या उर्दू में बोलें';
        } else {
          fai.status = statusText ? String(statusText) : '';
        }
        renderFai();
        return;
      }
      const isListening = Boolean(listening);
      if (isListening) {
        cbtVoiceActiveKey = String(callbackId || cbtVoiceActiveKey || '');
        if (statusText) cbtVoiceStatus = String(statusText);
      } else {
        if (!callbackId || cbtVoiceActiveKey === callbackId) {
          cbtVoiceActiveKey = null;
          cbtVoiceInterim = '';
        }
        if (statusText) cbtVoiceStatus = String(statusText);
      }
      if (activeTest && !activeTest.submitted) renderLiveCbt();
    };
    window.onNativeVoiceDictationResult = function (callbackId, transcript, isFinal) {
      const clean = String(transcript || '').trim();
      if (callbackId === 'floating_tutor') {
        if (!clean) return;
        if (isFinal) {
          fai.voiceListening = false;
          fai.input = fai.input.trim() ? (fai.input.trim() + ' ' + clean) : clean;
          fai.status = studyMedium === 'en' ? '✓ Voice captured! Tap ➤ to ask.' : '✓ प्रश्न लिख लिया गया! भेजने के लिए ➤ दबाएँ।';
          renderFai();
        } else {
          const stEl = document.getElementById('faiStatusBar');
          if (stEl) stEl.textContent = '🎙️ ' + clean;
        }
        return;
      }
      if (!activeTest || activeTest.submitted || !callbackId) return;
      const isShort = callbackId.indexOf('short_') === 0;
      const isLong = callbackId.indexOf('long_') === 0;
      if (!isShort && !isLong) return;
      const idx = Number(callbackId.slice(isShort ? 6 : 5));
      if (!isFinal) {
        cbtVoiceInterim = clean;
        renderLiveCbt();
        return;
      }
      cbtVoiceInterim = '';
      cbtVoiceActiveKey = null;
      if (clean) {
        appendDictatedTranscriptPortal(isShort ? 'short' : 'long', idx, clean);
        cbtVoiceStatus = t('✓ Voice answer transcribed! Edit freely or submit when ready.', '✓ बोलकर लिखा उत्तर जुड़ गया! आवश्यकतानुसार संपादित करें।');
      }
      renderLiveCbt();
    };
    window.onNativeExamBackPressed = function () {
      if (!activeTest || activeTest.submitted) return;
      if (cbtPaletteOpen) {
        cbtPaletteOpen = false;
        renderLiveCbt();
        return;
      }
      cbtSubmitConfirmOpen = !cbtSubmitConfirmOpen;
      renderLiveCbt();
    };
    window.onNativeDirectExamExit = function () {
      stopTimer();
      stopCbtVoiceDictationPortal(true);
      exitExamLockPortal();
      directExamActivePortal = false;
      pendingExamPortal = null;
      pendingSprintPortal = null;
      activeTest = null;
      cbtChoiceNotice = '';
      syncNativeExamModePortal(false);
      renderPortalFeatureOverlays();
    };
    window.onNativeExamFocusLost = function (reason) {
      recordExamFocusViolationPortal(reason || 'app_switched');
    };
    window.onNativeExamEnvStatus = function (payloadJson) {
      try {
        const p = JSON.parse(String(payloadJson || '{}'));
        const resolvedOnline = typeof p.isOffline === 'boolean' ? !p.isOffline : (typeof p.isOnline === 'boolean' ? p.isOnline : examEnvPortal.isOnline);
        examEnvPortal = Object.assign({}, examEnvPortal, {
          isOnline: resolvedOnline,
          networkType: p.networkType ? String(p.networkType) : examEnvPortal.networkType,
          dndGranted: typeof p.dndGranted === 'boolean' ? p.dndGranted : examEnvPortal.dndGranted,
          dndActive: typeof p.isDndEnabled === 'boolean' ? p.isDndEnabled : (typeof p.dndActive === 'boolean' ? p.dndActive : examEnvPortal.dndActive),
          screenPinned: typeof p.isScreenPinned === 'boolean' ? p.isScreenPinned : (typeof p.screenPinned === 'boolean' ? p.screenPinned : examEnvPortal.screenPinned),
          fullscreenActive: Boolean(p.isImmersive || p.fullscreenActive || p.isLocked),
          isLocked: typeof p.isLocked === 'boolean' ? p.isLocked : examEnvPortal.isLocked,
          isNativeAndroid: true
        });
        if (pendingExamPortal || pendingSprintPortal) renderPortalFeatureOverlays();
      } catch (_e) {}
    };
    window.onNativeBridgeEvent = function (eventType, payloadJson) {
      const type = String(eventType || '').trim().toUpperCase();
      let p = {};
      try { p = payloadJson ? JSON.parse(String(payloadJson)) : {}; } catch (_e) {}
      if (type === 'VOICE_RESULT' && window.onNativeVoiceDictationResult) {
        window.onNativeVoiceDictationResult(String(p.callbackId || cbtVoiceActiveKey || 'voice_subj'), String(p.transcript || p.text || ''), true);
      } else if (type === 'VOICE_PARTIAL' && window.onNativeVoiceDictationResult) {
        window.onNativeVoiceDictationResult(String(p.callbackId || cbtVoiceActiveKey || 'voice_subj'), String(p.transcript || p.text || ''), false);
      } else if (type === 'OCR_RESULT' && window.onNativeOcrResult) {
        window.onNativeOcrResult(String(p.callbackId || 'floating_tutor'), String(p.text || p.recognizedText || ''));
      } else if (type === 'AI_DOWNLOAD_PROGRESS' && window.onOfflineAiModelStatus) {
        window.onOfflineAiModelStatus(typeof payloadJson === 'string' ? payloadJson : JSON.stringify(p));
      } else if (type === 'EXAM_FOCUS_LOST' && window.onNativeExamFocusLost) {
        window.onNativeExamFocusLost(String(p.reason || 'app_switched'));
      } else if (type === 'PROTECTION_STATE_CHANGED' && window.onNativeExamEnvStatus) {
        window.onNativeExamEnvStatus(typeof payloadJson === 'string' ? payloadJson : JSON.stringify(p));
      } else if (type === 'OTA_UPDATE_RESULT' && window.onNativeOtaResult) {
        window.onNativeOtaResult(typeof payloadJson === 'string' ? payloadJson : JSON.stringify(p));
      }
    };
    window.openTestHistoryHub = function () {
      if (activeTest && !activeTest.submitted) return;
      testHistoryHubOpenPortal = true;
      reviewingHistoryIdPortal = null;
      testHistoryTabPortal = 'history';
      renderPortalFeatureOverlays();
    };
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        recordExamFocusViolationPortal('tab_hidden');
      } else {
        if (pendingExamPortal || pendingSprintPortal) {
          examEnvPortal = readExamEnvPortal();
          renderPortalFeatureOverlays();
        }
        if (MODE === 'dashboard' && !activeTest && !pendingExamPortal) {
          requestPortalCommunitySync();
        }
      }
    });
    window.addEventListener('blur', function () {
      recordExamFocusViolationPortal('window_blur');
    });
    window.addEventListener('online', function () {
      examEnvPortal = readExamEnvPortal();
      if (pendingExamPortal || pendingSprintPortal) renderPortalFeatureOverlays();
    });
    window.addEventListener('offline', function () {
      examEnvPortal = readExamEnvPortal();
      if (pendingExamPortal || pendingSprintPortal) renderPortalFeatureOverlays();
    });
    syncNativeCompletedTestsCountPortal();
    window.onNativeTtsState = function (speaking) {
      portalTtsPlaying = Boolean(speaking);
      if (!speaking) portalTtsSource = '';
      renderFai();
      if (MODE === 'revision') renderRevisionView();
    };
    window.onNativeSubjectiveEvalResult = function (callbackId, payloadJson) {
      if (!activeTest || !callbackId) return;
      try {
        const parsed = typeof payloadJson === 'string' ? JSON.parse(payloadJson) : payloadJson;
        const isShort = callbackId.indexOf('short_') === 0;
        const isLong = callbackId.indexOf('long_') === 0;
        if (!isShort && !isLong) return;
        const idx = Number(callbackId.slice(isShort ? 6 : 5));
        const maxMarks = isShort ? 2 : 5;
        const prevDet = autoGradeDetails[callbackId];
        const rawVal = Number(parsed && parsed.score !== undefined ? parsed.score : (prevDet ? prevDet.score : 0));
        const sc = Math.max(0, Math.min(maxMarks, Math.round(rawVal * 2) / 2));
        const pct = Math.round((sc / maxMarks) * 100);
        if (isShort) activeTest.shortScores[idx] = sc;
        else activeTest.longScores[idx] = sc;
        if (prevDet) {
          autoGradeDetails[callbackId] = Object.assign({}, prevDet, {
            score: sc,
            percentage: pct,
            feedback: (parsed && parsed.feedback) ? String(parsed.feedback) : prevDet.feedback,
            missedPoints: (parsed && Array.isArray(parsed.missedPoints)) ? parsed.missedPoints.map(String) : prevDet.missedPoints,
            engine: (parsed && parsed.engine === 'small_ai') ? 'On-Device AI Tutor' : prevDet.engine,
            weakTagged: pct < 60
          });
        }
        autoGradeFeedback[callbackId] = `[On-Device AI Tutor] ${formatHalfMarkPortal(sc)}/${maxMarks} (${pct}%) · ${(parsed && parsed.feedback) || ''}`;
        if (activeTest.submitted) recalculateSubmittedSummaryPortal();
        analytics.resumableTest = activeTest;
        persistAnalytics();
        renderLiveCbt();
      } catch (_e) {}
    };
    function sanitizePortalAasanReply(raw) {
      var text = String(raw || '');
      var stops = ['<|im_start|>', '<|im_end|>', '</s>', '\nUser:', '\nAssistant:', '\nSystem:', '\nHuman:'];
      var cut = text.length;
      for (var i = 0; i < stops.length; i++) { var idx = text.indexOf(stops[i]); if (idx >= 0 && idx < cut) cut = idx; }
      text = text.slice(0, cut);
      text = text.replace(/<\|im_(start|end)\|>/g, '').replace(/<\/?s>/g, '');
      text = text.replace(/^\s*(user|assistant|system|human)\s*:\s*/i, '');
      return text.replace(/\n{3,}/g, '\n\n').trim();
    }
    window.onAasanBhashaResult = function (_reqId, answer) {
      fai.busy = false;
      const reply = sanitizePortalAasanReply(String(answer || ''));
      if (reply) {
        fai.messages.push({
          id: 'ai_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          role: 'ai',
          text: reply,
          isUrdu: containsUrduScript(reply)
        });
        if (fai.messages.length > 40) fai.messages = fai.messages.slice(-40);
      }
      fai.status = '';
      renderFai();
      scrollFaiFeed();
    };
    window.onOfflineAiModelStatus = function (payload) {
      refreshPortalAiModelStatusFromBridge(payload);
      renderFai();
      if (portalOnboardingOpen) {
        renderDashboard();
      }
    };
    window.setPortalFloatingAiEnabled = function (enabled) {
      const next = Boolean(enabled);
      fai.open = next;
      if (!next) {
        fai.minimized = true;
        fai.fullscreen = false;
        stopPortalVoice(true);
        stopSpeechReadAloud();
      }
      renderFai();
    };
    window.openPortalFloatingAiTutor = function () {
      fai.open = true;
      fai.minimized = false;
      renderFai();
      scrollFaiFeed();
    };

    window.__refreshPortalFai = renderFai;
    renderFai();
    requestPortalCommunitySync();
  })();
})();
