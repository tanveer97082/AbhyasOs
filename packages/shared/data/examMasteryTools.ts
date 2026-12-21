import { sanitizeHtmlAllowlist } from '../utils/mathSanitizer';

export interface BsebChoiceEvaluation {
  attemptedIndices: number[];
  countedSet: Set<number>;
  ignoredSet: Set<number>;
  rankByIndex: Record<number, number>;
  attemptedCount: number;
  countedCount: number;
  excessCount: number;
}

/**
 * Evaluates official Bihar Board (BSEB) 50% choice rule:
 * Students may mark extra questions on an OMR sheet, but ONLY the first N attempted
 * answers in question-number order (Q1 -> Q70/Q100) are evaluated by the OMR scanner;
 * any extra answers beyond the cap are ignored.
 */
export function evaluateBsebChoiceRule(
  answeredMap: Record<number, unknown>,
  choiceCap: number,
): BsebChoiceEvaluation {
  const attemptedIndices = Object.keys(answeredMap || {})
    .map((k) => Number(k))
    .filter((n) => Number.isFinite(n) && answeredMap[n] !== undefined && answeredMap[n] !== null)
    .sort((a, b) => a - b);

  const countedSet = new Set<number>();
  const ignoredSet = new Set<number>();
  const rankByIndex: Record<number, number> = {};

  attemptedIndices.forEach((qIdx, pos) => {
    rankByIndex[qIdx] = pos + 1;
    if (pos < choiceCap) {
      countedSet.add(qIdx);
    } else {
      ignoredSet.add(qIdx);
    }
  });

  return {
    attemptedIndices,
    countedSet,
    ignoredSet,
    rankByIndex,
    attemptedCount: attemptedIndices.length,
    countedCount: countedSet.size,
    excessCount: ignoredSet.size,
  };
}

// ==================== SPACED REPETITION (1d / 3d / 7d) & DAILY TARGET ====================
export interface SpacedCardRecord {
  status: 'known' | 'revise';
  count: number;
  updatedAt: number;
  intervalDays?: number;
  nextReviewAt?: number;
  subjectId?: string;
  chapterId?: number;
  front?: string;
  back?: string;
  tag?: string;
  topic?: string;
}

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export function getLocalDateKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function scheduleSpacedCard(
  prev: SpacedCardRecord | undefined,
  outcome: 'known' | 'revise',
  meta?: {
    subjectId?: string;
    chapterId?: number;
    front?: string;
    back?: string;
    tag?: string;
    topic?: string;
  },
): SpacedCardRecord {
  const now = Date.now();
  const prevInterval = prev?.intervalDays ?? (prev?.status === 'known' ? 1 : 0);
  let nextIntervalDays = 0;
  let nextReviewAt = now;

  if (outcome === 'revise') {
    nextIntervalDays = 1;
    // Immediately due in the "Due Today" queue until the student recalls it cleanly
    nextReviewAt = now;
  } else {
    // 1-day -> 3-day -> 7-day recall progression
    if (prevInterval < 1) nextIntervalDays = 1;
    else if (prevInterval < 3) nextIntervalDays = 3;
    else nextIntervalDays = 7;
    nextReviewAt = now + nextIntervalDays * ONE_DAY_MS;
  }

  return {
    status: outcome,
    count: (prev?.count || 0) + 1,
    updatedAt: now,
    intervalDays: nextIntervalDays,
    nextReviewAt,
    subjectId: meta?.subjectId ?? prev?.subjectId,
    chapterId: meta?.chapterId ?? prev?.chapterId,
    front: meta?.front ?? prev?.front,
    back: meta?.back ?? prev?.back,
    tag: meta?.tag ?? prev?.tag,
    topic: meta?.topic ?? prev?.topic,
  };
}

export function isSpacedCardDue(entry: SpacedCardRecord | undefined, now = Date.now()): boolean {
  if (!entry) return false;
  if (entry.status === 'revise') return true;
  if (typeof entry.nextReviewAt === 'number') {
    return entry.nextReviewAt <= now;
  }
  // Backward compatibility for legacy records without nextReviewAt
  const ageDays = (now - (entry.updatedAt || 0)) / ONE_DAY_MS;
  return ageDays >= 3;
}

export function getNextReviewBadge(entry: SpacedCardRecord | undefined, isEn: boolean): string {
  if (!entry) return isEn ? 'New' : 'नया';
  if (entry.status === 'revise' || isSpacedCardDue(entry)) {
    return isEn ? '⏰ Due Today' : '⏰ आज दोहराएं';
  }
  const days = entry.intervalDays || 1;
  return isEn ? `✓ Next in ${days}d` : `✓ अगला ${days} दिन में`;
}

// ==================== INTERACTIVE NCERT DIAGRAM LABELLING QUIZ ====================
export interface DiagramQuizEntry {
  id: string;
  subjectId: string;
  chapterId: number;
  title: string;
  titleEn?: string;
  caption?: string;
  svgRaw: string;
  curated?: boolean;
}

export interface DiagramPinLabel {
  num: number;
  text: string;
}

export interface MaskedDiagramQuiz {
  maskedSvg: string;
  labels: DiagramPinLabel[];
}

export const CURATED_NCERT_DIAGRAMS: DiagramQuizEntry[] = [
  {
    id: 'cur_bio_embryo_sac',
    subjectId: 'biology',
    chapterId: 2,
    title: 'परिपक्व भ्रूणकोष (7-कोशिकीय, 8-केंद्रकीय)',
    titleEn: 'Mature Embryo Sac (7-Celled, 8-Nucleate)',
    caption: 'NCERT Biology Ch 2 · Fig 2.8(c)',
    curated: true,
    svgRaw: `<svg viewBox="0 0 600 290" xmlns="http://www.w3.org/2000/svg">
      <rect width="600" height="290" fill="#f8fafc" rx="10"/>
      <text x="300" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="#0f4c5c">Mature Embryo Sac (Monosporic 8-Nucleate)</text>
      <ellipse cx="300" cy="155" rx="92" ry="112" fill="#ecfdf5" stroke="#0f766e" stroke-width="2.5"/>
      <!-- Chalazal end: 3 Antipodals -->
      <circle cx="268" cy="76" r="15" fill="#d1fae5" stroke="#047857" stroke-width="1.6"/>
      <circle cx="300" cy="68" r="15" fill="#d1fae5" stroke="#047857" stroke-width="1.6"/>
      <circle cx="332" cy="76" r="15" fill="#d1fae5" stroke="#047857" stroke-width="1.6"/>
      <line x1="348" y1="74" x2="432" y2="62" stroke="#334155" stroke-width="1.3"/>
      <text x="438" y="66" font-size="12" font-weight="600" fill="#0f172a">Antipodal Cells (3)</text>
      <line x1="208" y1="62" x2="250" y2="68" stroke="#334155" stroke-width="1.3"/>
      <text x="72" y="66" font-size="12" font-weight="600" fill="#0f172a">Chalazal End</text>
      <!-- Central cell + 2 Polar nuclei -->
      <circle cx="288" cy="150" r="11" fill="#fde68a" stroke="#b45309" stroke-width="1.6"/>
      <circle cx="312" cy="150" r="11" fill="#fde68a" stroke="#b45309" stroke-width="1.6"/>
      <line x1="326" y1="150" x2="432" y2="142" stroke="#334155" stroke-width="1.3"/>
      <text x="438" y="146" font-size="12" font-weight="600" fill="#0f172a">Polar Nuclei (2)</text>
      <line x1="208" y1="145" x2="242" y2="145" stroke="#334155" stroke-width="1.3"/>
      <text x="72" y="149" font-size="12" font-weight="600" fill="#0f172a">Central Cell</text>
      <!-- Micropylar end: Egg + 2 Synergids + Filiform Apparatus -->
      <circle cx="300" cy="204" r="17" fill="#fecdd3" stroke="#be123c" stroke-width="1.8"/>
      <ellipse cx="268" cy="226" rx="16" ry="20" fill="#dbeafe" stroke="#1d4ed8" stroke-width="1.6"/>
      <ellipse cx="332" cy="226" rx="16" ry="20" fill="#dbeafe" stroke="#1d4ed8" stroke-width="1.6"/>
      <path d="M262,240 L268,254 L274,240 M326,240 L332,254 L338,240" fill="none" stroke="#1e40af" stroke-width="2"/>
      <line x1="318" y1="204" x2="432" y2="196" stroke="#334155" stroke-width="1.3"/>
      <text x="438" y="200" font-size="12" font-weight="600" fill="#0f172a">Egg Cell (Female Gamete)</text>
      <line x1="348" y1="228" x2="432" y2="236" stroke="#334155" stroke-width="1.3"/>
      <text x="438" y="240" font-size="12" font-weight="600" fill="#0f172a">Synergids (2)</text>
      <line x1="262" y1="250" x2="180" y2="252" stroke="#334155" stroke-width="1.3"/>
      <text x="44" y="256" font-size="12" font-weight="600" fill="#0f172a">Filiform Apparatus</text>
      <line x1="208" y1="215" x2="250" y2="220" stroke="#334155" stroke-width="1.3"/>
      <text x="64" y="218" font-size="12" font-weight="600" fill="#0f172a">Micropylar End</text>
    </svg>`,
  },
  {
    id: 'cur_bio_sperm',
    subjectId: 'biology',
    chapterId: 3,
    title: 'मानव शुक्राणु की संरचना (Human Sperm)',
    titleEn: 'Structure of a Human Sperm',
    caption: 'NCERT Biology Ch 3 · Fig 3.6',
    curated: true,
    svgRaw: `<svg viewBox="0 0 600 240" xmlns="http://www.w3.org/2000/svg">
      <rect width="600" height="240" fill="#f8fafc" rx="10"/>
      <text x="300" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="#0f4c5c">Structure of Human Sperm</text>
      <!-- Head + Acrosome + Nucleus -->
      <path d="M90,120 C90,94 142,88 175,104 L175,136 C142,152 90,146 90,120 Z" fill="#fef3c7" stroke="#0f766e" stroke-width="2.2"/>
      <path d="M90,120 C90,104 108,96 122,98 L122,142 C108,144 90,136 90,120 Z" fill="#fda4af" stroke="#be123c" stroke-width="1.8"/>
      <ellipse cx="148" cy="120" rx="22" ry="15" fill="#93c5fd" stroke="#1d4ed8" stroke-width="1.6"/>
      <!-- Neck -->
      <rect x="175" y="109" width="22" height="22" fill="#e2e8f0" stroke="#475569" stroke-width="1.6"/>
      <!-- Middle piece + Mitochondria -->
      <rect x="197" y="105" width="96" height="30" rx="6" fill="#dcfce7" stroke="#15803d" stroke-width="1.8"/>
      <path d="M206,108 Q216,120 206,132 Q226,120 236,108 Q246,120 236,132 Q256,120 266,108 Q276,120 266,132" fill="none" stroke="#15803d" stroke-width="2.2"/>
      <!-- Tail -->
      <path d="M293,120 Q360,96 420,122 T545,118" fill="none" stroke="#0f766e" stroke-width="4" stroke-linecap="round"/>
      <!-- Callouts -->
      <line x1="104" y1="98" x2="88" y2="62" stroke="#334155" stroke-width="1.3"/>
      <text x="26" y="56" font-size="12" font-weight="600" fill="#0f172a">Acrosome (Enzymes)</text>
      <line x1="148" y1="104" x2="178" y2="62" stroke="#334155" stroke-width="1.3"/>
      <text x="150" y="56" font-size="12" font-weight="600" fill="#0f172a">Haploid Nucleus</text>
      <line x1="186" y1="133" x2="165" y2="184" stroke="#334155" stroke-width="1.3"/>
      <text x="108" y="200" font-size="12" font-weight="600" fill="#0f172a">Neck (Centriole)</text>
      <line x1="245" y1="104" x2="295" y2="62" stroke="#334155" stroke-width="1.3"/>
      <text x="278" y="56" font-size="12" font-weight="600" fill="#0f172a">Middle Piece (Mitochondria)</text>
      <line x1="245" y1="136" x2="280" y2="186" stroke="#334155" stroke-width="1.3"/>
      <text x="242" y="202" font-size="12" font-weight="600" fill="#0f172a">Energy for Motility</text>
      <line x1="440" y1="118" x2="465" y2="176" stroke="#334155" stroke-width="1.3"/>
      <text x="430" y="194" font-size="12" font-weight="600" fill="#0f172a">Tail (Flagellum)</text>
    </svg>`,
  },
  {
    id: 'cur_bio_dna_fork',
    subjectId: 'biology',
    chapterId: 6,
    title: 'DNA प्रतिकृति द्विशाख (DNA Replication Fork)',
    titleEn: 'DNA Replication Fork (Leading & Lagging Strand)',
    caption: 'NCERT Biology Ch 6 · Fig 6.8',
    curated: true,
    svgRaw: `<svg viewBox="0 0 600 265" xmlns="http://www.w3.org/2000/svg">
      <rect width="600" height="265" fill="#f8fafc" rx="10"/>
      <text x="300" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="#0f4c5c">DNA Replication Fork (5' → 3' Polymerisation)</text>
      <!-- Parent double helix stem -->
      <path d="M286,44 L286,115 L175,225" fill="none" stroke="#1d4ed8" stroke-width="4"/>
      <path d="M314,44 L314,115 L425,225" fill="none" stroke="#1d4ed8" stroke-width="4"/>
      <!-- Helicase at fork -->
      <polygon points="300,104 282,128 318,128" fill="#fde047" stroke="#a16207" stroke-width="1.8"/>
      <!-- Leading strand (continuous) -->
      <path d="M276,125 L196,205" fill="none" stroke="#dc2626" stroke-width="3.2" stroke-dasharray="none"/>
      <!-- Lagging strand (Okazaki fragments) -->
      <path d="M324,132 L348,156 M358,166 L382,190 M392,200 L414,222" fill="none" stroke="#dc2626" stroke-width="3.2"/>
      <!-- Labels -->
      <line x1="300" y1="74" x2="418" y2="66" stroke="#334155" stroke-width="1.2"/>
      <text x="424" y="70" font-size="12" font-weight="600" fill="#0f172a">Parental DNA Helix</text>
      <line x1="286" y1="116" x2="185" y2="96" stroke="#334155" stroke-width="1.2"/>
      <text x="38" y="100" font-size="12" font-weight="600" fill="#0f172a">Helicase Enzyme</text>
      <line x1="230" y1="168" x2="145" y2="164" stroke="#334155" stroke-width="1.2"/>
      <text x="18" y="168" font-size="12" font-weight="600" fill="#0f172a">Continuous (Leading)</text>
      <line x1="372" y1="176" x2="440" y2="162" stroke="#334155" stroke-width="1.2"/>
      <text x="444" y="166" font-size="12" font-weight="600" fill="#0f172a">Okazaki Fragments</text>
      <line x1="406" y1="210" x2="444" y2="218" stroke="#334155" stroke-width="1.2"/>
      <text x="448" y="222" font-size="12" font-weight="600" fill="#0f172a">DNA Ligase Joins</text>
      <line x1="196" y1="215" x2="148" y2="235" stroke="#334155" stroke-width="1.2"/>
      <text x="26" y="240" font-size="12" font-weight="600" fill="#0f172a">3' → 5' Template</text>
    </svg>`,
  },
  {
    id: 'cur_phy_pn_junction',
    subjectId: 'physics',
    chapterId: 14,
    title: 'p-n संधि डायोड एवं अवक्षय परत (p-n Junction)',
    titleEn: 'p-n Junction Diode & Depletion Region',
    caption: 'NCERT Physics Ch 14 · Fig 14.11',
    curated: true,
    svgRaw: `<svg viewBox="0 0 600 245" xmlns="http://www.w3.org/2000/svg">
      <rect width="600" height="245" fill="#f8fafc" rx="10"/>
      <text x="300" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="#0f4c5c">p-n Junction Diode &amp; Barrier Potential</text>
      <rect x="85" y="74" width="165" height="96" fill="#dbeafe" stroke="#1d4ed8" stroke-width="2"/>
      <rect x="250" y="74" width="100" height="96" fill="#fef3c7" stroke="#d97706" stroke-width="2" stroke-dasharray="4 3"/>
      <rect x="350" y="74" width="165" height="96" fill="#dcfce7" stroke="#15803d" stroke-width="2"/>
      <line x1="300" y1="68" x2="300" y2="176" stroke="#dc2626" stroke-width="2"/>
      <!-- Labels -->
      <text x="167" y="128" text-anchor="middle" font-size="12" font-weight="600" fill="#1e3a8a">p-Region (Holes)</text>
      <text x="432" y="128" text-anchor="middle" font-size="12" font-weight="600" fill="#14532d">n-Region (Electrons)</text>
      <line x1="300" y1="74" x2="300" y2="52" stroke="#334155" stroke-width="1.3"/>
      <text x="300" y="48" text-anchor="middle" font-size="12" font-weight="600" fill="#b45309">Depletion Layer</text>
      <line x1="275" y1="170" x2="210" y2="208" stroke="#334155" stroke-width="1.3"/>
      <text x="115" y="218" font-size="12" font-weight="600" fill="#0f172a">Immobile Acceptor (-)</text>
      <line x1="325" y1="170" x2="385" y2="208" stroke="#334155" stroke-width="1.3"/>
      <text x="365" y="218" font-size="12" font-weight="600" fill="#0f172a">Immobile Donor (+)</text>
      <line x1="300" y1="172" x2="300" y2="232" stroke="#dc2626" stroke-width="1.2"/>
      <text x="300" y="238" text-anchor="middle" font-size="11.5" font-weight="600" fill="#dc2626">Barrier Field (n → p)</text>
    </svg>`,
  },
  {
    id: 'cur_phy_prism',
    subjectId: 'physics',
    chapterId: 9,
    title: 'प्रिज्म द्वारा प्रकाश का अपवर्तन (Prism Refraction)',
    titleEn: 'Refraction of Light Through a Glass Prism',
    caption: 'NCERT Physics Ch 9 · Fig 9.21',
    curated: true,
    svgRaw: `<svg viewBox="0 0 600 260" xmlns="http://www.w3.org/2000/svg">
      <rect width="600" height="260" fill="#f8fafc" rx="10"/>
      <text x="300" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="#0f4c5c">Refraction Through Prism (δ = i + e − A)</text>
      <polygon points="300,52 190,218 410,218" fill="#e0f2fe" stroke="#0369a1" stroke-width="2.5"/>
      <!-- Incident, refracted, emergent rays -->
      <line x1="95" y1="184" x2="238" y2="146" stroke="#dc2626" stroke-width="2.5"/>
      <line x1="238" y1="146" x2="362" y2="146" stroke="#ea580c" stroke-width="2.5"/>
      <line x1="362" y1="146" x2="505" y2="184" stroke="#dc2626" stroke-width="2.5"/>
      <!-- Extended lines for angle of deviation -->
      <line x1="238" y1="146" x2="352" y2="115" stroke="#64748b" stroke-width="1.4" stroke-dasharray="4 3"/>
      <line x1="362" y1="146" x2="282" y2="124" stroke="#64748b" stroke-width="1.4" stroke-dasharray="4 3"/>
      <!-- Labels -->
      <text x="300" y="46" text-anchor="middle" font-size="12" font-weight="600" fill="#0f172a">Angle of Prism (A)</text>
      <text x="72" y="168" font-size="12" font-weight="600" fill="#dc2626">Incident Ray (i)</text>
      <text x="260" y="168" font-size="12" font-weight="600" fill="#ea580c">Refracted Ray</text>
      <text x="424" y="158" font-size="12" font-weight="600" fill="#dc2626">Emergent Ray (e)</text>
      <text x="300" y="102" text-anchor="middle" font-size="12" font-weight="600" fill="#0f4c5c">Angle of Deviation (δ)</text>
      <text x="300" y="238" text-anchor="middle" font-size="12" font-weight="600" fill="#0369a1">Base of Prism (BC)</text>
    </svg>`,
  },
  {
    id: 'cur_phy_galvanometer',
    subjectId: 'physics',
    chapterId: 4,
    title: 'चल कुंडली गैल्वेनोमीटर (Moving Coil Galvanometer)',
    titleEn: 'Moving Coil Galvanometer (Radial Field)',
    caption: 'NCERT Physics Ch 4 · Fig 4.21',
    curated: true,
    svgRaw: `<svg viewBox="0 0 600 250" xmlns="http://www.w3.org/2000/svg">
      <rect width="600" height="250" fill="#f8fafc" rx="10"/>
      <text x="300" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="#0f4c5c">Moving Coil Galvanometer (τ = NIAB)</text>
      <!-- Concave Poles -->
      <path d="M120,80 L195,80 A55,55 0 0,0 195,180 L120,180 Z" fill="#fee2e2" stroke="#dc2626" stroke-width="2"/>
      <path d="M480,80 L405,80 A55,55 0 0,1 405,180 L480,180 Z" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/>
      <!-- Soft iron core + coil -->
      <circle cx="300" cy="130" r="34" fill="#cbd5e1" stroke="#334155" stroke-width="2"/>
      <rect x="258" y="92" width="84" height="76" rx="6" fill="none" stroke="#b45309" stroke-width="3"/>
      <!-- Pointer & Scale -->
      <line x1="300" y1="130" x2="300" y2="54" stroke="#0f766e" stroke-width="2.5"/>
      <path d="M230,62 A85,85 0 0,1 370,62" fill="none" stroke="#0f172a" stroke-width="2"/>
      <!-- Labels -->
      <text x="148" y="135" text-anchor="middle" font-size="12" font-weight="600" fill="#991b1b">Concave N-Pole</text>
      <text x="452" y="135" text-anchor="middle" font-size="12" font-weight="600" fill="#1e40af">Concave S-Pole</text>
      <text x="300" y="46" text-anchor="middle" font-size="12" font-weight="600" fill="#0f766e">Calibrated Scale &amp; Pointer</text>
      <line x1="300" y1="164" x2="300" y2="210" stroke="#334155" stroke-width="1.3"/>
      <text x="300" y="226" text-anchor="middle" font-size="12" font-weight="600" fill="#0f172a">Soft Iron Core (Radial B)</text>
      <line x1="258" y1="162" x2="180" y2="210" stroke="#334155" stroke-width="1.3"/>
      <text x="115" y="226" font-size="12" font-weight="600" fill="#92400e">Copper Coil (N turns)</text>
      <line x1="342" y1="162" x2="420" y2="210" stroke="#334155" stroke-width="1.3"/>
      <text x="392" y="226" font-size="12" font-weight="600" fill="#0f172a">Phosphor-Bronze Spring</text>
    </svg>`,
  },
  {
    id: 'cur_chem_daniell',
    subjectId: 'chemistry',
    chapterId: 3,
    title: 'डेनियल वैद्युत-रासायनिक सेल (Electrochemical Cell)',
    titleEn: 'Daniell Electrochemical Cell (Zn | Zn²⁺ || Cu²⁺ | Cu)',
    caption: 'NCERT Chemistry Ch 3 · Fig 3.1',
    curated: true,
    svgRaw: `<svg viewBox="0 0 600 255" xmlns="http://www.w3.org/2000/svg">
      <rect width="600" height="255" fill="#f8fafc" rx="10"/>
      <text x="300" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="#0f4c5c">Daniell Electrochemical Cell (E°cell = 1.10 V)</text>
      <!-- Left Beaker (Zn) -->
      <rect x="75" y="110" width="155" height="105" rx="6" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/>
      <rect x="118" y="75" width="24" height="110" fill="#94a3b8" stroke="#334155" stroke-width="1.8"/>
      <!-- Right Beaker (Cu) -->
      <rect x="370" y="110" width="155" height="105" rx="6" fill="#dbeafe" stroke="#1d4ed8" stroke-width="2"/>
      <rect x="458" y="75" width="24" height="110" fill="#f97316" stroke="#9a3412" stroke-width="1.8"/>
      <!-- Salt Bridge -->
      <path d="M195,155 L195,88 Q300,66 405,88 L405,155" fill="none" stroke="#fbbf24" stroke-width="16" stroke-linecap="round"/>
      <path d="M195,155 L195,88 Q300,66 405,88 L405,155" fill="none" stroke="#b45309" stroke-width="2"/>
      <!-- Wire + Voltmeter -->
      <path d="M130,75 L130,44 L470,44 L470,75" fill="none" stroke="#0f172a" stroke-width="2"/>
      <circle cx="300" cy="44" r="16" fill="#ffffff" stroke="#0f766e" stroke-width="2"/>
      <!-- Labels -->
      <text x="300" y="48" text-anchor="middle" font-size="11" font-weight="700" fill="#0f766e">1.1V</text>
      <text x="300" y="92" text-anchor="middle" font-size="12" font-weight="600" fill="#92400e">Salt Bridge (KCl / KNO3)</text>
      <text x="112" y="66" text-anchor="middle" font-size="12" font-weight="600" fill="#334155">Zinc Anode (-)</text>
      <text x="488" y="66" text-anchor="middle" font-size="12" font-weight="600" fill="#9a3412">Copper Cathode (+)</text>
      <text x="152" y="234" text-anchor="middle" font-size="12" font-weight="600" fill="#0369a1">ZnSO4 (Oxidation)</text>
      <text x="448" y="234" text-anchor="middle" font-size="12" font-weight="600" fill="#1d4ed8">CuSO4 (Reduction)</text>
      <text x="300" y="142" text-anchor="middle" font-size="11.5" font-weight="600" fill="#dc2626">e⁻ Flow: Zn → Cu</text>
    </svg>`,
  },
  {
    id: 'cur_bio_flower',
    subjectId: 'biology',
    chapterId: 2,
    title: 'आवृतबीजी पुष्प की अनुदैर्ध्य काट (L.S. of Flower)',
    titleEn: 'L.S. of a Typical Angiosperm Flower',
    caption: 'NCERT Biology Ch 2 · Fig 2.1',
    curated: true,
    svgRaw: `<svg viewBox="0 0 600 270" xmlns="http://www.w3.org/2000/svg">
      <rect width="600" height="270" fill="#f8fafc" rx="10"/>
      <text x="300" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="#0f4c5c">L.S. of a Typical Angiosperm Flower</text>
      <!-- Thalamus & Pedicel -->
      <rect x="292" y="218" width="16" height="36" fill="#15803d" rx="4"/>
      <ellipse cx="300" cy="212" rx="46" ry="16" fill="#86efac" stroke="#15803d" stroke-width="2"/>
      <!-- Sepals -->
      <path d="M256,210 Q218,200 202,226 Q236,226 266,220 Z" fill="#4ade80" stroke="#166534" stroke-width="1.6"/>
      <path d="M344,210 Q382,200 398,226 Q364,226 334,220 Z" fill="#4ade80" stroke="#166534" stroke-width="1.6"/>
      <!-- Petals -->
      <path d="M268,202 Q180,150 205,72 Q256,105 280,192 Z" fill="#fbcfe8" stroke="#be185d" stroke-width="1.8"/>
      <path d="M332,202 Q420,150 395,72 Q344,105 320,192 Z" fill="#fbcfe8" stroke="#be185d" stroke-width="1.8"/>
      <!-- Carpel: Ovary, Style, Stigma -->
      <ellipse cx="300" cy="182" rx="28" ry="26" fill="#fef08a" stroke="#a16207" stroke-width="2"/>
      <circle cx="300" cy="182" r="10" fill="#fde047" stroke="#b45309" stroke-width="1.5"/>
      <rect x="293" y="88" width="14" height="72" fill="#fef08a" stroke="#a16207" stroke-width="1.8"/>
      <ellipse cx="300" cy="82" rx="20" ry="9" fill="#facc15" stroke="#a16207" stroke-width="1.8"/>
      <!-- Stamens: Filaments & Anthers -->
      <line x1="274" y1="196" x2="248" y2="106" stroke="#b45309" stroke-width="2.5"/>
      <ellipse cx="246" cy="98" rx="11" ry="14" fill="#fb923c" stroke="#9a3412" stroke-width="1.8"/>
      <line x1="326" y1="196" x2="352" y2="106" stroke="#b45309" stroke-width="2.5"/>
      <ellipse cx="354" cy="98" rx="11" ry="14" fill="#fb923c" stroke="#9a3412" stroke-width="1.8"/>
      <!-- Labels -->
      <line x1="300" y1="73" x2="300" y2="48" stroke="#334155" stroke-width="1.2"/>
      <text x="300" y="44" text-anchor="middle" font-size="12" font-weight="600" fill="#0f172a">Stigma (Pollen Landing)</text>
      <line x1="235" y1="98" x2="156" y2="80" stroke="#334155" stroke-width="1.2"/>
      <text x="48" y="84" font-size="12" font-weight="600" fill="#9a3412">Anther (Pollen Sacs)</text>
      <line x1="365" y1="98" x2="438" y2="82" stroke="#334155" stroke-width="1.2"/>
      <text x="444" y="86" font-size="12" font-weight="600" fill="#be185d">Petal (Corolla)</text>
      <line x1="262" y1="150" x2="160" y2="146" stroke="#334155" stroke-width="1.2"/>
      <text x="58" y="150" font-size="12" font-weight="600" fill="#0f172a">Filament (Stamen)</text>
      <line x1="328" y1="182" x2="438" y2="176" stroke="#334155" stroke-width="1.2"/>
      <text x="444" y="180" font-size="12" font-weight="600" fill="#854d0e">Ovary &amp; Ovule</text>
      <line x1="382" y1="224" x2="438" y2="232" stroke="#334155" stroke-width="1.2"/>
      <text x="444" y="236" font-size="12" font-weight="600" fill="#166534">Sepal (Calyx)</text>
    </svg>`,
  },
  {
    id: 'cur_math_3d_vector',
    subjectId: 'mathematics',
    chapterId: 10,
    title: '3D सदिश एवं दिक-कोज्याएँ (3D Vector & Direction Cosines)',
    titleEn: '3D Position Vector & Direction Cosines (l, m, n)',
    caption: 'NCERT Maths Ch 10 · Fig 10.6',
    curated: true,
    svgRaw: `<svg viewBox="0 0 600 265" xmlns="http://www.w3.org/2000/svg">
      <rect width="600" height="265" fill="#f8fafc" rx="10"/>
      <text x="300" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="#0f4c5c">3D Position Vector r = xi + yj + zk (l² + m² + n² = 1)</text>
      <!-- 3D Coordinate Axes -->
      <line x1="220" y1="195" x2="470" y2="195" stroke="#334155" stroke-width="2"/>
      <line x1="220" y1="195" x2="220" y2="48" stroke="#334155" stroke-width="2"/>
      <line x1="220" y1="195" x2="115" y2="245" stroke="#334155" stroke-width="2"/>
      <!-- Dashed projection box -->
      <line x1="375" y1="90" x2="375" y2="195" stroke="#94a3b8" stroke-width="1.4" stroke-dasharray="4 3"/>
      <line x1="375" y1="90" x2="220" y2="90" stroke="#94a3b8" stroke-width="1.4" stroke-dasharray="4 3"/>
      <!-- Position Vector OP -->
      <line x1="220" y1="195" x2="375" y2="90" stroke="#0f766e" stroke-width="3.2"/>
      <circle cx="375" cy="90" r="6" fill="#dc2626"/>
      <circle cx="220" cy="195" r="5" fill="#0f172a"/>
      <!-- Angle arcs -->
      <path d="M258,195 A38,38 0 0,0 250,174" fill="none" stroke="#2563eb" stroke-width="2"/>
      <path d="M220,158 A37,37 0 0,1 250,174" fill="none" stroke="#d97706" stroke-width="2"/>
      <!-- Labels -->
      <text x="390" y="84" font-size="12" font-weight="600" fill="#dc2626">Point P(x, y, z)</text>
      <text x="278" y="130" font-size="12" font-weight="600" fill="#0f766e">Position Vector |r|</text>
      <text x="274" y="184" font-size="12" font-weight="600" fill="#2563eb">Direction Angle α (cos α = l)</text>
      <text x="90" y="128" font-size="12" font-weight="600" fill="#d97706">Direction Angle β (cos β = m)</text>
      <text x="435" y="216" font-size="12" font-weight="600" fill="#0f172a">X-Axis (î)</text>
      <text x="150" y="64" font-size="12" font-weight="600" fill="#0f172a">Y-Axis (ĵ)</text>
    </svg>`,
  },
  {
    id: 'cur_math_lpp',
    subjectId: 'mathematics',
    chapterId: 12,
    title: 'रैखिक प्रोग्रामन सुसंगत क्षेत्र (LPP Feasible Region)',
    titleEn: 'Linear Programming Feasible Region & Corner Points',
    caption: 'NCERT Maths Ch 12 · Fig 12.1',
    curated: true,
    svgRaw: `<svg viewBox="0 0 600 265" xmlns="http://www.w3.org/2000/svg">
      <rect width="600" height="265" fill="#f8fafc" rx="10"/>
      <text x="300" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="#0f4c5c">Linear Programming (LPP): Maximize Z = ax + by</text>
      <!-- Axes -->
      <line x1="110" y1="225" x2="500" y2="225" stroke="#0f172a" stroke-width="2"/>
      <line x1="110" y1="225" x2="110" y2="45" stroke="#0f172a" stroke-width="2"/>
      <!-- Feasible Polygon -->
      <polygon points="110,225 110,115 240,145 340,225" fill="#d1fae5" stroke="#047857" stroke-width="2.2"/>
      <!-- Constraint Lines -->
      <line x1="110" y1="70" x2="430" y2="225" stroke="#2563eb" stroke-width="2" stroke-dasharray="5 3"/>
      <line x1="110" y1="115" x2="470" y2="200" stroke="#dc2626" stroke-width="2" stroke-dasharray="5 3"/>
      <!-- Corner Dots -->
      <circle cx="110" cy="115" r="5.5" fill="#0f766e"/>
      <circle cx="240" cy="145" r="6.5" fill="#dc2626"/>
      <circle cx="340" cy="225" r="5.5" fill="#0f766e"/>
      <!-- Labels -->
      <text x="195" y="195" text-anchor="middle" font-size="12" font-weight="700" fill="#065f46">Feasible Region</text>
      <text x="262" y="134" font-size="12" font-weight="600" fill="#dc2626">Optimal Corner Point B</text>
      <text x="25" y="118" font-size="12" font-weight="600" fill="#0f766e">Corner A(0, y)</text>
      <text x="352" y="246" font-size="12" font-weight="600" fill="#0f766e">Corner C(x, 0)</text>
      <text x="368" y="156" font-size="12" font-weight="600" fill="#2563eb">Constraint Line L1</text>
      <text x="20" y="246" font-size="12" font-weight="600" fill="#334155">Non-Negative (x,y ≥ 0)</text>
    </svg>`,
  },
  {
    id: 'cur_phy_wheatstone',
    subjectId: 'physics',
    chapterId: 3,
    title: 'व्हीटस्टोन सेतु (Wheatstone Bridge)',
    titleEn: 'Balanced Wheatstone Bridge',
    caption: 'NCERT Physics Ch 3 · Fig 3.25',
    curated: true,
    svgRaw: `<svg viewBox="0 0 600 265" xmlns="http://www.w3.org/2000/svg">
      <rect width="600" height="265" fill="#f8fafc" rx="10"/>
      <text x="300" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="#0f4c5c">Wheatstone Bridge (Balanced Condition: P/Q = R/S)</text>
      <!-- Diamond Bridge Arms -->
      <line x1="160" y1="125" x2="300" y2="55" stroke="#0f172a" stroke-width="2.2"/>
      <line x1="300" y1="55" x2="440" y2="125" stroke="#0f172a" stroke-width="2.2"/>
      <line x1="160" y1="125" x2="300" y2="195" stroke="#0f172a" stroke-width="2.2"/>
      <line x1="300" y1="195" x2="440" y2="125" stroke="#0f172a" stroke-width="2.2"/>
      <!-- Resistor boxes -->
      <rect x="210" y="76" width="38" height="16" rx="3" transform="rotate(-26 229 84)" fill="#dbeafe" stroke="#1d4ed8" stroke-width="1.6"/>
      <rect x="352" y="76" width="38" height="16" rx="3" transform="rotate(26 371 84)" fill="#dbeafe" stroke="#1d4ed8" stroke-width="1.6"/>
      <rect x="210" y="156" width="38" height="16" rx="3" transform="rotate(26 229 164)" fill="#dcfce7" stroke="#15803d" stroke-width="1.6"/>
      <rect x="352" y="156" width="38" height="16" rx="3" transform="rotate(-26 371 164)" fill="#fef3c7" stroke="#b45309" stroke-width="1.6"/>
      <!-- Galvanometer branch BD -->
      <line x1="300" y1="55" x2="300" y2="195" stroke="#0f172a" stroke-width="2"/>
      <circle cx="300" cy="125" r="18" fill="#fef2f2" stroke="#dc2626" stroke-width="2"/>
      <text x="300" y="130" text-anchor="middle" font-size="13" font-weight="800" fill="#dc2626">G</text>
      <!-- Battery loop -->
      <polyline points="160,125 110,125 110,232 490,232 490,125 440,125" fill="none" stroke="#334155" stroke-width="2"/>
      <rect x="284" y="222" width="32" height="20" fill="#f8fafc"/>
      <line x1="292" y1="220" x2="292" y2="244" stroke="#0f172a" stroke-width="3"/>
      <line x1="308" y1="226" x2="308" y2="238" stroke="#0f172a" stroke-width="2"/>
      <!-- Labels -->
      <text x="155" y="64" font-size="12" font-weight="600" fill="#1d4ed8">Known Resistor P</text>
      <text x="392" y="64" font-size="12" font-weight="600" fill="#1d4ed8">Ratio Arm Q</text>
      <text x="148" y="196" font-size="12" font-weight="600" fill="#15803d">Known Variable R</text>
      <text x="394" y="196" font-size="12" font-weight="600" fill="#b45309">Unknown Resistor S</text>
      <text x="328" y="129" font-size="12" font-weight="600" fill="#dc2626">Galvanometer (Ig=0)</text>
      <text x="330" y="252" font-size="12" font-weight="600" fill="#0f172a">EMF Source (Battery)</text>
    </svg>`,
  },
  {
    id: 'cur_phy_transformer',
    subjectId: 'physics',
    chapterId: 7,
    title: 'ट्रांसफॉर्मर (Step-Up / Step-Down Transformer)',
    titleEn: 'Transformer (Mutual Induction)',
    caption: 'NCERT Physics Ch 7 · Fig 7.20',
    curated: true,
    svgRaw: `<svg viewBox="0 0 600 260" xmlns="http://www.w3.org/2000/svg">
      <rect width="600" height="260" fill="#f8fafc" rx="10"/>
      <text x="300" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="#0f4c5c">AC Transformer (Vs / Vp = Ns / Np)</text>
      <!-- Laminated Core -->
      <rect x="190" y="65" width="220" height="150" rx="8" fill="#cbd5e1" stroke="#334155" stroke-width="2.5"/>
      <rect x="235" y="102" width="130" height="76" rx="4" fill="#f8fafc" stroke="#475569" stroke-width="2"/>
      <!-- Primary Coil -->
      <path d="M168,95 Q208,95 208,108 Q168,108 168,121 Q208,121 208,134 Q168,134 168,147 Q208,147 208,160 Q168,160 168,173" fill="none" stroke="#dc2626" stroke-width="3"/>
      <line x1="115" y1="95" x2="168" y2="95" stroke="#dc2626" stroke-width="2.2"/>
      <line x1="115" y1="173" x2="168" y2="173" stroke="#dc2626" stroke-width="2.2"/>
      <!-- Secondary Coil -->
      <path d="M432,88 Q392,88 392,100 Q432,100 432,112 Q392,112 392,124 Q432,124 432,136 Q392,136 392,148 Q432,148 432,160 Q392,160 392,172 Q432,172 432,184" fill="none" stroke="#2563eb" stroke-width="3"/>
      <line x1="432" y1="88" x2="485" y2="88" stroke="#2563eb" stroke-width="2.2"/>
      <line x1="432" y1="184" x2="485" y2="184" stroke="#2563eb" stroke-width="2.2"/>
      <!-- Flux arrow -->
      <path d="M250,82 L350,82" stroke="#0f766e" stroke-width="2.2" stroke-dasharray="6 4"/>
      <!-- Labels -->
      <text x="20" y="136" font-size="12" font-weight="600" fill="#dc2626">Primary Coil (Np)</text>
      <text x="455" y="138" font-size="12" font-weight="600" fill="#2563eb">Secondary Coil (Ns)</text>
      <text x="300" y="54" text-anchor="middle" font-size="12" font-weight="600" fill="#0f766e">Magnetic Flux (Φ)</text>
      <text x="300" y="144" text-anchor="middle" font-size="12" font-weight="600" fill="#334155">Laminated Iron Core</text>
      <text x="58" y="205" font-size="12" font-weight="600" fill="#0f172a">AC Input (Vp)</text>
      <text x="452" y="212" font-size="12" font-weight="600" fill="#0f172a">Output Load (Vs)</text>
    </svg>`,
  },
  {
    id: 'cur_phy_comm_sys',
    subjectId: 'physics',
    chapterId: 15,
    title: 'संचार तंत्र का ब्लॉक आरेख (Communication System)',
    titleEn: 'Block Diagram of Communication System',
    caption: 'NCERT Physics Ch 15 · Fig 15.1',
    curated: true,
    svgRaw: `<svg viewBox="0 0 600 240" xmlns="http://www.w3.org/2000/svg">
      <rect width="600" height="240" fill="#f8fafc" rx="10"/>
      <text x="300" y="24" text-anchor="middle" font-size="13" font-weight="700" fill="#0f4c5c">Generalized Communication System</text>
      <!-- Blocks -->
      <rect x="20" y="88" width="96" height="48" rx="8" fill="#dbeafe" stroke="#1d4ed8" stroke-width="2"/>
      <rect x="144" y="88" width="98" height="48" rx="8" fill="#dcfce7" stroke="#15803d" stroke-width="2"/>
      <rect x="270" y="88" width="90" height="48" rx="8" fill="#fef3c7" stroke="#b45309" stroke-width="2"/>
      <rect x="388" y="88" width="90" height="48" rx="8" fill="#ede9fe" stroke="#6d28d9" stroke-width="2"/>
      <rect x="504" y="88" width="76" height="48" rx="8" fill="#fce7f3" stroke="#be185d" stroke-width="2"/>
      <!-- Arrows -->
      <line x1="116" y1="112" x2="144" y2="112" stroke="#0f172a" stroke-width="2.2"/>
      <line x1="242" y1="112" x2="270" y2="112" stroke="#0f172a" stroke-width="2.2"/>
      <line x1="360" y1="112" x2="388" y2="112" stroke="#0f172a" stroke-width="2.2"/>
      <line x1="478" y1="112" x2="504" y2="112" stroke="#0f172a" stroke-width="2.2"/>
      <!-- Noise arrow -->
      <line x1="315" y1="184" x2="315" y2="136" stroke="#dc2626" stroke-width="2.2" stroke-dasharray="4 3"/>
      <!-- Labels -->
      <text x="68" y="116" text-anchor="middle" font-size="11.5" font-weight="700" fill="#1e3a8a">Info Source</text>
      <text x="193" y="116" text-anchor="middle" font-size="11.5" font-weight="700" fill="#14532d">Transmitter</text>
      <text x="315" y="116" text-anchor="middle" font-size="11.5" font-weight="700" fill="#78350f">Channel</text>
      <text x="433" y="116" text-anchor="middle" font-size="11.5" font-weight="700" fill="#4c1d95">Receiver</text>
      <text x="542" y="116" text-anchor="middle" font-size="11.5" font-weight="700" fill="#831843">User</text>
      <text x="315" y="204" text-anchor="middle" font-size="12" font-weight="700" fill="#dc2626">Channel Noise</text>
    </svg>`,
  },
  {
    id: 'cur_bio_pbr322',
    subjectId: 'biology',
    chapterId: 11,
    title: 'क्लोनिंग संवाहक pBR322 (Cloning Vector pBR322)',
    titleEn: 'E. coli Cloning Vector pBR322',
    caption: 'NCERT Biology Ch 11 · Fig 11.4',
    curated: true,
    svgRaw: `<svg viewBox="0 0 600 280" xmlns="http://www.w3.org/2000/svg">
      <rect width="600" height="280" fill="#f8fafc" rx="10"/>
      <text x="300" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="#0f4c5c">Cloning Vector pBR322 (4361 bp)</text>
      <circle cx="300" cy="148" r="76" fill="none" stroke="#334155" stroke-width="7"/>
      <path d="M234,110 A76,76 0 0,1 300,72" fill="none" stroke="#2563eb" stroke-width="10"/>
      <path d="M342,84 A76,76 0 0,1 374,166" fill="none" stroke="#dc2626" stroke-width="10"/>
      <path d="M340,214 A76,76 0 0,1 268,218" fill="none" stroke="#16a34a" stroke-width="10"/>
      <path d="M228,172 A76,76 0 0,1 228,124" fill="none" stroke="#d97706" stroke-width="10"/>
      <!-- Callouts -->
      <line x1="258" y1="84" x2="180" y2="56" stroke="#334155" stroke-width="1.3"/>
      <text x="48" y="56" font-size="12" font-weight="600" fill="#1d4ed8">ampR (Selectable Marker)</text>
      <line x1="364" y1="112" x2="432" y2="74" stroke="#334155" stroke-width="1.3"/>
      <text x="438" y="76" font-size="12" font-weight="600" fill="#dc2626">tetR (BamHI / SalI)</text>
      <line x1="300" y1="72" x2="300" y2="48" stroke="#334155" stroke-width="1.3"/>
      <text x="306" y="48" font-size="12" font-weight="600" fill="#0f172a">EcoRI Restriction Site</text>
      <line x1="226" y1="148" x2="150" y2="148" stroke="#334155" stroke-width="1.3"/>
      <text x="36" y="152" font-size="12" font-weight="600" fill="#b45309">ori (Origin of Replication)</text>
      <line x1="304" y1="224" x2="352" y2="250" stroke="#334155" stroke-width="1.3"/>
      <text x="358" y="254" font-size="12" font-weight="600" fill="#15803d">rop (Replication Proteins)</text>
    </svg>`,
  },
  {
    id: 'cur_bio_antibody',
    subjectId: 'biology',
    chapterId: 8,
    title: 'प्रतिरक्षी अणु की संरचना (Antibody H2L2)',
    titleEn: 'Structure of an Antibody Molecule (H2L2)',
    caption: 'NCERT Biology Ch 8 · Fig 8.4',
    curated: true,
    svgRaw: `<svg viewBox="0 0 600 270" xmlns="http://www.w3.org/2000/svg">
      <rect width="600" height="270" fill="#f8fafc" rx="10"/>
      <text x="300" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="#0f4c5c">Antibody Molecule (H2L2 Dimer)</text>
      <!-- Heavy chains -->
      <path d="M286,232 L286,140 L216,74" fill="none" stroke="#1d4ed8" stroke-width="10" stroke-linecap="round"/>
      <path d="M314,232 L314,140 L384,74" fill="none" stroke="#1d4ed8" stroke-width="10" stroke-linecap="round"/>
      <!-- Light chains -->
      <path d="M240,126 L192,82" fill="none" stroke="#10b981" stroke-width="8" stroke-linecap="round"/>
      <path d="M360,126 L408,82" fill="none" stroke="#10b981" stroke-width="8" stroke-linecap="round"/>
      <!-- Disulfide bonds -->
      <line x1="286" y1="158" x2="314" y2="158" stroke="#dc2626" stroke-width="3"/>
      <line x1="286" y1="176" x2="314" y2="176" stroke="#dc2626" stroke-width="3"/>
      <!-- Labels -->
      <line x1="204" y1="76" x2="148" y2="56" stroke="#334155" stroke-width="1.3"/>
      <text x="16" y="56" font-size="12" font-weight="600" fill="#be123c">Antigen Binding Site</text>
      <line x1="204" y1="106" x2="136" y2="128" stroke="#334155" stroke-width="1.3"/>
      <text x="20" y="134" font-size="12" font-weight="600" fill="#047857">Light Chain (L)</text>
      <line x1="354" y1="104" x2="436" y2="80" stroke="#334155" stroke-width="1.3"/>
      <text x="442" y="84" font-size="12" font-weight="600" fill="#1d4ed8">Heavy Chain (H)</text>
      <line x1="316" y1="166" x2="432" y2="166" stroke="#334155" stroke-width="1.3"/>
      <text x="438" y="170" font-size="12" font-weight="600" fill="#dc2626">Disulphide Bonds (-S-S-)</text>
      <line x1="284" y1="210" x2="180" y2="220" stroke="#334155" stroke-width="1.3"/>
      <text x="42" y="224" font-size="12" font-weight="600" fill="#334155">Constant Region (Fc)</text>
    </svg>`,
  },
  {
    id: 'cur_chem_she',
    subjectId: 'chemistry',
    chapterId: 3,
    title: 'मानक हाइड्रोजन इलेक्ट्रोड (SHE)',
    titleEn: 'Standard Hydrogen Electrode (SHE, E° = 0 V)',
    caption: 'NCERT Chemistry Ch 3 · Fig 3.3',
    curated: true,
    svgRaw: `<svg viewBox="0 0 600 265" xmlns="http://www.w3.org/2000/svg">
      <rect width="600" height="265" fill="#f8fafc" rx="10"/>
      <text x="300" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="#0f4c5c">Standard Hydrogen Electrode (E° = 0.00 V at 298 K)</text>
      <!-- Beaker & 1M HCl -->
      <rect x="195" y="96" width="210" height="140" rx="8" fill="#e0f2fe" stroke="#0284c7" stroke-width="2.2"/>
      <!-- Glass jacket -->
      <rect x="278" y="54" width="44" height="144" rx="6" fill="#f8fafc" fill-opacity="0.7" stroke="#475569" stroke-width="1.8"/>
      <line x1="300" y1="42" x2="300" y2="176" stroke="#334155" stroke-width="2.4"/>
      <rect x="288" y="174" width="24" height="22" fill="#334155" stroke="#0f172a" stroke-width="1.5"/>
      <!-- Gas inlet -->
      <polyline points="236,80 278,80" fill="none" stroke="#0f766e" stroke-width="2.4"/>
      <!-- Labels -->
      <line x1="300" y1="54" x2="395" y2="48" stroke="#334155" stroke-width="1.3"/>
      <text x="400" y="52" font-size="12" font-weight="600" fill="#0f172a">Platinum Wire</text>
      <line x1="236" y1="80" x2="170" y2="72" stroke="#334155" stroke-width="1.3"/>
      <text x="26" y="76" font-size="12" font-weight="600" fill="#0f766e">H2 Gas (1 bar)</text>
      <line x1="312" y1="185" x2="412" y2="174" stroke="#334155" stroke-width="1.3"/>
      <text x="418" y="178" font-size="12" font-weight="600" fill="#1e293b">Pt Black Foil</text>
      <line x1="220" y1="204" x2="150" y2="204" stroke="#334155" stroke-width="1.3"/>
      <text x="22" y="208" font-size="12" font-weight="600" fill="#0369a1">1 M HCl (H+ Ions)</text>
    </svg>`,
  },
];

export interface DiagramPartNote {
  title: string;
  fn: string;
  examTip: string;
}

const DIAGRAM_PART_NOTES: Array<{ match: RegExp; en: { fn: string; tip: string }; hi: { fn: string; tip: string } }> = [
  {
    match: /acrosome/i,
    en: { fn: 'Cap-like anterior structure of sperm head filled with hydrolytic enzymes (hyaluronidase, acrosin) that dissolve egg membranes during fertilization.', tip: 'BSEB VVI: Acrosome is formed from Golgi apparatus.' },
    hi: { fn: 'शुक्राणु के शीर्ष पर टोपी जैसी संरचना जिसमें जल-अपघटनी एंजाइम (हायल्यूरोनिडेज़) होते हैं जो निषेचन के समय अंडाणु झिल्ली को घोलते हैं।', tip: 'BSEB VVI: एक्रोसोम का निर्माण गॉल्जीकाय से होता है।' },
  },
  {
    match: /haploid nucleus|nucleus/i,
    en: { fn: 'Elongated haploid nucleus (n = 23 chromosomes) carrying paternal genetic material (DNA) to fuse with the ovum nucleus.', tip: 'Contains 22 autosomes + X or Y sex chromosome.' },
    hi: { fn: 'अगुणित केंद्रक (n = 23 गुणसूत्र) जो पैतृक आनुवंशिक पदार्थ (DNA) को अंडाणु तक पहुँचाता है।', tip: 'इसमें 22 अलिंगसूत्र + X या Y लिंग गुणसूत्र होता है।' },
  },
  {
    match: /neck|centriole/i,
    en: { fn: 'Short region connecting head to middle piece; contains proximal centriole (needed for first cleavage of zygote) and distal centriole (forms axial filament).', tip: 'Proximal centriole initiates zygote cleavage.' },
    hi: { fn: 'शीर्ष व मध्य भाग को जोड़ने वाला छोटा भाग; समीपस्थ तारककेंद्र युग्मनज के प्रथम विदलन में सहायक है।', tip: 'दूरस्थ तारककेंद्र अक्षीय तंतु (axial filament) बनाता है।' },
  },
  {
    match: /middle piece|mitochondria/i,
    en: { fn: 'Contains spirally coiled mitochondria (Nebenkern) that generate ATP energy required for vigorous tail movement.', tip: 'Called the powerhouse of the sperm.' },
    hi: { fn: 'इसमें सर्पिलाकार माइटोकॉन्ड्रिया होते हैं जो पूँछ की गति के लिए ATP ऊर्जा उत्पन्न करते हैं।', tip: 'इसे शुक्राणु का ऊर्जा-गृह कहा जाता है।' },
  },
  {
    match: /energy for motility|motility/i,
    en: { fn: 'ATP produced by middle-piece mitochondria powers swimming of sperm through the female reproductive tract to reach the ampulla.', tip: 'Essential for fertilization inside the Fallopian tube.' },
    hi: { fn: 'मध्य भाग के माइटोकॉन्ड्रिया द्वारा निर्मित ATP शुक्राणु को अंडवाहिनी तक तैरने की ऊर्जा देता है।', tip: 'निषेचन हेतु गतिशीलता के लिए अनिवार्य।' },
  },
  {
    match: /tail|flagellum/i,
    en: { fn: 'Long whip-like axial filament covered by plasma membrane that propels the sperm forward in a fluid medium.', tip: 'Shows 9 + 2 microtubular arrangement.' },
    hi: { fn: 'लंबी चाबुक जैसी संरचना जो तरल माध्यम में शुक्राणु को आगे की ओर धकेलती है।', tip: 'इसमें 9 + 2 सूक्ष्मनलिका व्यवस्था होती है।' },
  },
  {
    match: /antipodal/i,
    en: { fn: 'Three haploid cells located at the chalazal end of the mature embryo sac; provide nourishment and degenerate after fertilization.', tip: 'Part of the 7-celled, 8-nucleate Polygonum type embryo sac.' },
    hi: { fn: 'निभाग सिरे पर स्थित तीन अगुणित कोशिकाएँ जो भ्रूणकोष को पोषण देती हैं व निषेचन के बाद नष्ट हो जाती हैं।', tip: '7-कोशिकीय, 8-केंद्रकीय भ्रूणकोष का प्रमुख भाग।' },
  },
  {
    match: /chalazal/i,
    en: { fn: 'Basal pole of the ovule opposite to the micropyle where integuments originate and antipodal cells sit.', tip: 'Opposite to Micropylar end.' },
    hi: { fn: 'बीजांड का आधारीय सिरा (बीजांडद्वार के विपरीत) जहाँ प्रतिव्यासांत कोशिकाएँ स्थित होती हैं।', tip: 'बीजांडद्वार सिरे के ठीक विपरीत।' },
  },
  {
    match: /polar nuclei/i,
    en: { fn: 'Two haploid nuclei in the large central cell that fuse with the second male gamete (Triple Fusion) to form triploid Primary Endosperm Nucleus (3n).', tip: 'BSEB VVI: Triple fusion → 3n Endosperm.' },
    hi: { fn: 'केंद्रीय कोशिका के दो अगुणित केंद्रक जो द्वितीय नर युग्मक से मिलकर त्रिगुणित (3n) भ्रूणपोष केंद्रक (त्रिसंलयन) बनाते हैं।', tip: 'BSEB VVI: त्रिसंलयन → 3n भ्रूणपोष।' },
  },
  {
    match: /central cell/i,
    en: { fn: 'Largest cell of the embryo sac containing two polar nuclei; becomes Primary Endosperm Cell (PEC) after triple fusion.', tip: 'Develops into nutritive endosperm.' },
    hi: { fn: 'भ्रूणकोष की सबसे बड़ी कोशिका जिसमें 2 ध्रुवीय केंद्रक होते हैं; त्रिसंलयन के बाद भ्रूणपोष बनाती है।', tip: 'भ्रूण को पोषण देने वाला ऊतक बनता है।' },
  },
  {
    match: /egg cell|female gamete/i,
    en: { fn: 'Haploid female gamete at the micropylar end that fuses with one male gamete (Syngamy) to form a diploid zygote (2n).', tip: 'Egg + 2 Synergids = Egg Apparatus.' },
    hi: { fn: 'बीजांडद्वारी सिरे पर स्थित अगुणित मादा युग्मक जो नर युग्मक से संलयन (युग्मक संलयन) कर द्विगुणित युग्मनज (2n) बनाती है।', tip: 'अंड कोशिका + 2 सहायक कोशिकाएँ = अंड समुच्चय।' },
  },
  {
    match: /synergid/i,
    en: { fn: 'Two specialized cells flanking the egg cell; secrete chemotropic signals and house the filiform apparatus.', tip: 'One synergid degenerates as pollen tube enters.' },
    hi: { fn: 'अंड कोशिका के दोनों ओर स्थित दो सहायक कोशिकाएँ जिनमें तंतुरूप समुच्चय होता है।', tip: 'परागनलिका के प्रवेश में सहायता करती हैं।' },
  },
  {
    match: /filiform/i,
    en: { fn: 'Finger-like thickenings in synergids that chemically guide the entry of the pollen tube into the embryo sac.', tip: 'BSEB 2M VVI: Guides pollen tube entry.' },
    hi: { fn: 'सहायक कोशिकाओं में अंगुली समान उभार जो परागनलिका को भ्रूणकोष में प्रवेश का मार्ग दिखाते हैं।', tip: 'BSEB 2M VVI: परागनलिका का मार्गदर्शन।' },
  },
  {
    match: /micropylar/i,
    en: { fn: 'Small opening at the tip of the ovule where integuments are absent; allows entry of the pollen tube.', tip: 'Houses the Egg Apparatus.' },
    hi: { fn: 'बीजांड का सूक्ष्म छिद्र सिरा जहाँ अध्यावरण नहीं होता; यहीं से परागनलिका प्रवेश करती है।', tip: 'यहाँ अंड समुच्चय स्थित होता है।' },
  },
  {
    match: /helicase/i,
    en: { fn: 'Unwinds the parental double-stranded DNA helix by breaking hydrogen bonds between complementary base pairs.', tip: 'Creates the Y-shaped replication fork.' },
    hi: { fn: 'पूरक क्षार युग्मों के बीच हाइड्रोजन बंध तोड़कर पैतृक DNA द्विकुंडली को खोलने वाला एंजाइम।', tip: 'Y-आकार का प्रतिकृति द्विशाख बनाता है।' },
  },
  {
    match: /continuous|leading/i,
    en: { fn: 'Synthesized continuously in the 5′ → 3′ direction by DNA Polymerase III on the 3′ → 5′ template strand.', tip: 'Requires only a single RNA primer.' },
    hi: { fn: '3′ → 5′ टेम्पलेट रज्जुक पर DNA पॉलीमरेज़ द्वारा 5′ → 3′ दिशा में सतत रूप से निर्मित रज्जुक।', tip: 'केवल एक RNA प्राइमर की आवश्यकता।' },
  },
  {
    match: /okazaki/i,
    en: { fn: 'Short discontinuous DNA fragments synthesized in 5′ → 3′ direction on the lagging (5′ → 3′) template strand.', tip: 'Later joined by DNA Ligase.' },
    hi: { fn: 'पश्चगामी रज्जुक पर असतत रूप से बनने वाले छोटे DNA खंड (5′ → 3′ दिशा में)।', tip: 'इन्हें DNA लाइगेज़ एंजाइम जोड़ता है।' },
  },
  {
    match: /ligase/i,
    en: { fn: 'Molecular glue enzyme that forms phosphodiester bonds to join Okazaki fragments into a continuous DNA strand.', tip: 'Also used in Recombinant DNA technology.' },
    hi: { fn: 'फॉस्फोडाइएस्टर बंध बनाकर ओकाज़ाकी खंडों को जोड़ने वाला एंजाइम (आणविक गोंद)।', tip: 'पुनर्योगज DNA तकनीक में भी प्रयुक्त।' },
  },
  {
    match: /stigma/i,
    en: { fn: 'Receptive sticky platform at the tip of the pistil where pollen grains land and germinate.', tip: 'Controls pollen-pistil compatibility.' },
    hi: { fn: 'स्त्रीकेसर का शीर्ष चिपचिपा भाग जहाँ परागकण उतरते व अंकुरित होते हैं।', tip: 'पराग-स्त्रीकेसर संकर्षण का स्थल।' },
  },
  {
    match: /anther/i,
    en: { fn: 'Bilobed, dithecous fertile part of the stamen containing four microsporangia that produce pollen grains.', tip: 'Tapetum nourishes developing pollen.' },
    hi: { fn: 'पुंकेसर का द्विपालित भाग जिसमें लघुबीजाणुधानियाँ परागकण उत्पन्न करती हैं।', tip: 'टैपीटम परागकणों को पोषण देता है।' },
  },
  {
    match: /ovary|ovule/i,
    en: { fn: 'Swollen basal part of carpel enclosing ovules; post-fertilization, ovary becomes fruit and ovules become seeds.', tip: 'BSEB VVI: Ovary → Fruit, Ovule → Seed.' },
    hi: { fn: 'अंडप का फूला हुआ आधारीय भाग जिसमें बीजांड होते हैं; निषेचन के बाद अंडाशय फल व बीजांड बीज बनते हैं।', tip: 'BSEB VVI: अंडाशय → फल, बीजांड → बीज।' },
  },
  {
    match: /depletion/i,
    en: { fn: 'Charge-carrier-free region at the p-n junction containing immobile donor (+) and acceptor (−) ions; creates barrier potential (~0.7 V for Si).', tip: 'Narrows in forward bias, widens in reverse bias.' },
    hi: { fn: 'p-n संधि पर मुक्त आवेश वाहकों से रहित क्षेत्र जिसमें अचल आयन होते हैं; Si हेतु रोधिका विभव ~0.7 V।', tip: 'अग्र अभिनति में पतली, पश्च अभिनति में चौड़ी होती है।' },
  },
  {
    match: /p-region|n-region/i,
    en: { fn: 'Doped semiconductor region: p-type has majority holes (trivalent dopant), n-type has majority free electrons (pentavalent dopant).', tip: 'Majority carriers diffuse across the junction.' },
    hi: { fn: 'अपमिश्रित अर्धचालक क्षेत्र: p-प्रकार में बहुसंख्यक कोटर (होल), n-प्रकार में बहुसंख्यक मुक्त इलेक्ट्रॉन होते हैं।', tip: 'विसरण धारा बहुसंख्यक वाहकों से होती है।' },
  },
  {
    match: /barrier field/i,
    en: { fn: 'Internal electric field directed from n-side to p-side inside the depletion layer that opposes further majority diffusion.', tip: 'Direction: n → p.' },
    hi: { fn: 'अवक्षय परत के भीतर n से p की ओर निर्देशित आंतरिक विद्युत क्षेत्र जो विसरण का विरोध करता है।', tip: 'दिशा: n → p।' },
  },
  {
    match: /angle of prism|deviation|incident|emergent|refracted/i,
    en: { fn: 'Follows prism relation A + δ = i + e; at minimum deviation (δm), i = e and μ = sin((A + δm)/2) / sin(A/2).', tip: 'BSEB 5M VVI: Prism Formula derivation.' },
    hi: { fn: 'प्रिज्म संबंध A + δ = i + e; न्यूनतम विचलन पर i = e तथा μ = sin((A + δm)/2) / sin(A/2)।', tip: 'BSEB 5M VVI: प्रिज्म सूत्र का निगमन।' },
  },
  {
    match: /soft iron core|concave|phosphor-bronze|copper coil|scale/i,
    en: { fn: 'Together produce a uniform radial magnetic field so torque τ = NIAB stays constant and deflection φ ∝ I (linear scale).', tip: 'Current sensitivity Is = NAB / k.' },
    hi: { fn: 'अवतल ध्रुव व नर्म लोहे का क्रोड त्रिज्यीय चुंबकीय क्षेत्र बनाते हैं जिससे बल-आघूर्ण τ = NIAB और विक्षेप φ ∝ I रहता है।', tip: 'धारा सुग्राहिता Is = NAB / k।' },
  },
  {
    match: /salt bridge/i,
    en: { fn: 'Inverted U-tube filled with inert electrolyte (KCl / KNO3 in agar-agar) that completes the internal circuit and maintains electrical neutrality.', tip: 'BSEB 2M VVI: Prevents liquid junction potential.' },
    hi: { fn: 'अक्रिय वैद्युत-अपघट्य (KCl / KNO3) से भरी उल्टी U-नली जो आंतरिक परिपथ पूर्ण करती है व विद्युत उदासीनता बनाए रखती है।', tip: 'BSEB 2M VVI: द्रव संधि विभव को रोकता है।' },
  },
  {
    match: /galvanometer|unknown resistor|ratio arm|known resistor/i,
    en: { fn: 'In a balanced Wheatstone bridge (Ig = 0), potential at B equals D, giving P/Q = R/S to measure unknown resistance S accurately.', tip: 'BSEB 5M VVI: Meter Bridge works on Wheatstone Bridge principle.' },
    hi: { fn: 'संतुलित व्हीटस्टोन सेतु (Ig = 0) में B व D समान विभव पर होते हैं, जिससे P/Q = R/S प्राप्त होता है।', tip: 'BSEB 5M VVI: मीटर सेतु इसी सिद्धांत पर कार्य करता है।' },
  },
  {
    match: /primary coil|secondary coil|laminated iron|magnetic flux/i,
    en: { fn: 'Works on mutual induction: AC in primary creates alternating flux Φ in laminated soft-iron core (reduces eddy currents), inducing Vs = (Ns/Np)·Vp.', tip: 'BSEB 5M VVI: Lamination reduces eddy current loss.' },
    hi: { fn: 'अन्योन्य प्रेरण पर आधारित: पटलित नर्म लोहे का क्रोड भंवर धारा हानि घटाता है तथा Vs/Vp = Ns/Np होता है।', tip: 'BSEB 5M VVI: केवल AC पर कार्य करता है, DC पर नहीं।' },
  },
  {
    match: /transmitter|channel noise|receiver|info source/i,
    en: { fn: 'Transmitter modulates the message signal for the channel; noise is unwanted interference; receiver demodulates and reconstructs the signal for the user.', tip: 'BSEB VVI: Modulation shifts baseband signal to high frequency.' },
    hi: { fn: 'प्रेषित्र (Transmitter) संदेश को मॉडुलित कर चैनल में भेजता है, शोर (Noise) अवांछित संकेत है, तथा अभिग्राही (Receiver) विमॉडुलन करता है।', tip: 'BSEB VVI: मॉडुलन से एंटीना की लंबाई घटती है।' },
  },
  {
    match: /ampR|tetR|ori|rop|EcoRI/i,
    en: { fn: 'pBR322 features ori (copy number), selectable markers (ampR, tetR for insertional inactivation), and unique restriction sites (EcoRI, BamHI, SalI).', tip: 'BSEB 5M VVI: Insertional inactivation of tetR identifies recombinants.' },
    hi: { fn: 'pBR322 में ori (प्रतिकृति उद्भव), वरणयोग्य चिह्नक (ampR, tetR) तथा प्रतिबंधन स्थल (EcoRI, BamHI) होते हैं।', tip: 'BSEB 5M VVI: tetR का निवेशन निष्क्रियण पुनर्योगज की पहचान करता है।' },
  },
  {
    match: /antigen binding|light chain|heavy chain|disulphide|constant region/i,
    en: { fn: 'Each Ig molecule (H2L2) has 2 light + 2 heavy chains linked by disulphide bonds (-S-S-), with variable N-terminal tips forming the antigen-binding site.', tip: 'BSEB 5M VVI: IgA (colostrum), IgE (allergy), IgG (placenta).' },
    hi: { fn: 'प्रतिरक्षी (H2L2) में 2 लघु व 2 भारी श्रृंखलाएँ डाइसल्फ़ाइड बंधों से जुड़ी होती हैं; परिवर्ती सिरा प्रतिजन से जुड़ता है।', tip: 'BSEB 5M VVI: IgA (कोलोस्ट्रम), IgE (एलर्जी), IgG (अपरा पार)।' },
  },
  {
    match: /platinum wire|h2 gas|pt black|1 m hcl/i,
    en: { fn: 'SHE consists of a Pt-black coated foil dipped in 1 M H+ (HCl) with pure H2 gas bubbled at 1 bar and 298 K; assigned E° = 0.00 V.', tip: 'BSEB 5M VVI: Acts as both anode and cathode reference.' },
    hi: { fn: 'SHE में 1 M HCl विलयन में डूबी Pt-ब्लैक पन्नी पर 298 K व 1 bar पर H2 गैस प्रवाहित होती है; इसका मानक विभव E° = 0.00 V है।', tip: 'BSEB 5M VVI: यह एनोड व कैथोड दोनों की भाँति कार्य कर सकता है।' },
  },
  {
    match: /zinc anode|znso4/i,
    en: { fn: 'Negative electrode (left half-cell) where oxidation occurs: Zn(s) → Zn²⁺(aq) + 2e⁻ (LOAN rule: Left Oxidation Anode Negative).', tip: 'Remember mnemonic: L-O-A-N.' },
    hi: { fn: 'ऋणात्मक इलेक्ट्रोड (बायाँ अर्ध-सेल) जहाँ ऑक्सीकरण होता है: Zn → Zn²⁺ + 2e⁻ (LOAN नियम)।', tip: 'याद रखें: L-O-A-N।' },
  },
  {
    match: /copper cathode|cuso4/i,
    en: { fn: 'Positive electrode (right half-cell) where reduction occurs: Cu²⁺(aq) + 2e⁻ → Cu(s); E°cell = E°Cu − E°Zn = +1.10 V.', tip: 'Copper deposits on cathode, increasing its mass.' },
    hi: { fn: 'धनात्मक इलेक्ट्रोड (दायाँ अर्ध-सेल) जहाँ अपचयन होता है: Cu²⁺ + 2e⁻ → Cu; E°cell = +1.10 V।', tip: 'कैथोड पर कॉपर जमा होता है।' },
  },
  {
    match: /direction angle|position vector|point p|axis/i,
    en: { fn: 'For r = xî + yĵ + zk̂, magnitude |r| = √(x² + y² + z²) and direction cosines satisfy l² + m² + n² = 1 where l = x/|r|, m = y/|r|, n = z/|r|.', tip: 'BSEB VVI: cos²α + cos²β + cos²γ = 1.' },
    hi: { fn: 'सदिश r = xî + yĵ + zk̂ हेतु परिमाण |r| = √(x² + y² + z²) तथा दिक-कोज्याएँ l² + m² + n² = 1 संतुष्ट करती हैं।', tip: 'BSEB VVI: cos²α + cos²β + cos²γ = 1।' },
  },
  {
    match: /feasible region|corner|constraint|non-negative/i,
    en: { fn: 'Fundamental Theorem of LPP: Optimal (maximum/minimum) value of objective function Z = ax + by always occurs at a corner point of the bounded feasible region.', tip: 'BSEB 5M Guaranteed Question every year!' },
    hi: { fn: 'LPP का मूल प्रमेय: उद्देश्य फलन Z = ax + by का इष्टतम (अधिकतम/न्यूनतम) मान सदैव परिबद्ध सुसंगत क्षेत्र के कोनीय बिंदु पर प्राप्त होता है।', tip: 'BSEB 5M का हर वर्ष पूछा जाने वाला प्रश्न!' },
  },
];

export function getDiagramPartNote(labelText: string, subjectId: string, useEn: boolean): DiagramPartNote {
  const clean = String(labelText || '').trim();
  const hit = DIAGRAM_PART_NOTES.find((entry) => entry.match.test(clean));
  if (hit) {
    const loc = useEn ? hit.en : hit.hi;
    return { title: clean, fn: loc.fn, examTip: loc.tip };
  }
  const subFallback: Record<string, { en: string; hi: string; tipEn: string; tipHi: string }> = {
    biology: {
      en: `Key NCERT biological structure — memorize its exact position, neat labeling, and physiological role for 3M/5M diagram questions.`,
      hi: `प्रमुख NCERT जैविक संरचना — 3M/5M आरेख प्रश्नों के लिए इसकी सटीक स्थिति, नामांकन व कार्य याद रखें।`,
      tipEn: 'Board Tip: Label neatly on the right side with straight parallel arrows.',
      tipHi: 'बोर्ड टिप: सीधी समानांतर रेखाओं से दाईं ओर स्वच्छ नामांकन करें।',
    },
    physics: {
      en: `Essential physical component/ray parameter in the NCERT schematic — know its direction, sign convention, and formula link.`,
      hi: `NCERT आरेख का प्रमुख भौतिक घटक/किरण — इसकी दिशा, चिह्न परिपाटी व सूत्र संबंध याद रखें।`,
      tipEn: 'Board Tip: Always draw arrowheads on rays/field lines.',
      tipHi: 'बोर्ड टिप: किरणों व क्षेत्र रेखाओं पर तीर का चिह्न अवश्य लगाएँ।',
    },
    chemistry: {
      en: `Core apparatus/reaction site in the NCERT chemical setup — recall electrode polarity, ion migration, and balanced half-reaction.`,
      hi: `NCERT रासायनिक आरेख का मुख्य घटक — इलेक्ट्रोड ध्रुवता, आयन गति व संतुलित समीकरण याद रखें।`,
      tipEn: 'Board Tip: Mention state symbols and standard conditions.',
      tipHi: 'बोर्ड टिप: अवस्था प्रतीक व मानक परिस्थितियाँ लिखें।',
    },
    maths: {
      en: `Geometric/graphical element in the NCERT diagram — verify coordinates, intercepts, and governing identity.`,
      hi: `NCERT ज्यामितीय/ग्राफीय घटक — निर्देशांक, अंतःखंड व संबंधित प्रमेय की पुष्टि करें।`,
      tipEn: 'Board Tip: Mark origin O, axes labels, and shaded region clearly.',
      tipHi: 'बोर्ड टिप: मूलबिंदु O, अक्षों के नाम व छायांकित भाग स्पष्ट दिखाएँ।',
    },
  };
  const fbKey = subjectId === 'mathematics' ? 'maths' : subjectId;
  const fb = subFallback[fbKey] || subFallback.biology;
  return {
    title: clean,
    fn: useEn ? fb.en : fb.hi,
    examTip: useEn ? fb.tipEn : fb.tipHi,
  };
}

export interface ChapterLikeForTools {
  id: number;
  titleHindi?: string;
  titleEnglish?: string;
  diagram?: { title?: string; titleEn?: string; caption?: string; svgMarkup?: string } | null;
  fullNotesHtml?: string;
  fullNotesHtmlEn?: string;
  definitions?: Array<{ term: string; englishTerm?: string; definition: string }>;
  importantFacts?: string[];
  importantFactsEn?: string[];
  keyPointGroups?: Array<{ heading: string; points: string[] }>;
  keyPointGroupsEn?: Array<{ heading: string; points: string[] }>;
  table?: { title?: string; headers: string[]; rows: string[][] } | null;
  tableEn?: { title?: string; headers: string[]; rows: string[][] } | null;
}

export function extractChapterSvgDiagrams(
  subjectId: string,
  chapters: ChapterLikeForTools[],
  useEn: boolean,
): DiagramQuizEntry[] {
  const out: DiagramQuizEntry[] = [];
  const seenSvgSig = new Set<string>();

  // 1. Add curated high-yield NCERT board diagrams first for Bio / Phy / Chem / Maths
  const normSub = subjectId === 'maths' ? 'mathematics' : subjectId;
  CURATED_NCERT_DIAGRAMS.filter((d) => d.subjectId === normSub).forEach((d) => {
    out.push(d);
    seenSvgSig.add(d.id);
  });

  // 2. Extract SVG diagrams from chapter.diagram.svgMarkup and inline SVGs inside fullNotesHtml
  chapters.forEach((ch) => {
    const chTitle = (useEn && ch.titleEnglish) || ch.titleHindi || `Ch ${ch.id}`;
    if (ch.diagram && typeof ch.diagram.svgMarkup === 'string' && ch.diagram.svgMarkup.includes('<svg')) {
      const sig = ch.diagram.svgMarkup.slice(0, 120);
      if (!seenSvgSig.has(sig)) {
        seenSvgSig.add(sig);
        out.push({
          id: `ch_${subjectId}_${ch.id}_diag`,
          subjectId,
          chapterId: ch.id,
          title: `Ch ${ch.id}: ${ch.diagram.title || chTitle}`,
          titleEn: `Ch ${ch.id}: ${ch.diagram.titleEn || ch.titleEnglish || ch.diagram.title || chTitle}`,
          caption: ch.diagram.caption || `Ch ${ch.id}`,
          svgRaw: ch.diagram.svgMarkup,
        });
      }
    }

    const htmlSrc = (useEn && ch.fullNotesHtmlEn) || ch.fullNotesHtml || '';
    if (htmlSrc && htmlSrc.includes('<svg')) {
      const svgRegex = /<svg\b[\s\S]*?<\/svg>/gi;
      let match: RegExpExecArray | null;
      let localIdx = 0;
      while ((match = svgRegex.exec(htmlSrc)) !== null) {
        const svgStr = match[0];
        const textMatches = svgStr.match(/<text\b[^>]*>[\s\S]*?<\/text>/gi) || [];
        if (textMatches.length < 3) continue;
        const sig = svgStr.slice(0, 120);
        if (seenSvgSig.has(sig)) continue;
        seenSvgSig.add(sig);
        localIdx++;
        const firstTxt = (textMatches[0] || '').replace(/<[^>]+>/g, '').trim();
        const labelTitle = firstTxt.length >= 4 && firstTxt.length <= 68 ? firstTxt : `${chTitle} · Diagram ${localIdx}`;
        out.push({
          id: `ch_${subjectId}_${ch.id}_html_${localIdx}`,
          subjectId,
          chapterId: ch.id,
          title: `Ch ${ch.id}: ${labelTitle}`,
          titleEn: `Ch ${ch.id}: ${labelTitle}`,
          caption: `NCERT Ch ${ch.id}`,
          svgRaw: svgStr,
        });
      }
    }
  });

  return out;
}

export type DiagramLabMode = 'explore' | 'match' | 'label' | 'quiz';

export interface InteractiveDiagramSvgOptions {
  mode: DiagramLabMode;
  diagId?: string;
  activePin?: number | null;
  matchedPins?: Record<number, boolean>;
  wrongPin?: number | null;
  quizTargetPin?: number | null;
  quizResults?: Record<number, 'correct' | 'wrong'>;
  revealedNums?: Record<number, boolean>;
  /** Multi-pin labeling: pin number -> assigned label number */
  assignedLabels?: Record<number, number>;
  /** Multi-pin labeling: per-pin grade after Check Answers */
  labelGrades?: Record<number, 'correct' | 'wrong'>;
}

/**
 * Renders an interactive, 100%-responsive NCERT SVG diagram for Explore Parts, Match Labels, and Diagram Quiz modes.
 * Zero blocked pointer-events, generous touch hit-circles, pulsing target marker in Quiz mode, and semantic Emerald/Crimson highlights.
 */
export function buildInteractiveDiagramSvg(
  svgRaw: string,
  opts: InteractiveDiagramSvgOptions,
): MaskedDiagramQuiz {
  const labels: DiagramPinLabel[] = [];
  // P0-1: diagram SVG comes from (now remote) chapter content — allowlist it
  // before any DOM parsing/serialization, and only ever fall back to the
  // sanitized string (never the raw input).
  const cleanSvgRaw = sanitizeHtmlAllowlist(svgRaw || '');
  if (!cleanSvgRaw || typeof DOMParser === 'undefined') {
    return { maskedSvg: cleanSvgRaw, labels };
  }

  try {
    const safeSvgRaw = cleanSvgRaw.replace(/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/g, '&amp;');
    const parser = new DOMParser();
    const doc = parser.parseFromString(safeSvgRaw, 'image/svg+xml');
    const svgEl = doc.querySelector('svg');
    if (!svgEl || doc.querySelector('parsererror')) return { maskedSvg: cleanSvgRaw, labels };

    svgEl.setAttribute('style', 'width:100%;height:auto;max-height:360px;display:block;pointer-events:auto;user-select:none;touch-action:manipulation;position:relative;z-index:5;');
    const textNodes = Array.from(svgEl.querySelectorAll('text'));
    let pinNum = 0;

    textNodes.forEach((node, idx) => {
      const rawText = (node.textContent || '').replace(/\s+/g, ' ').trim();
      if (!rawText || rawText.length < 2) return;
      const yAttr = parseFloat(node.getAttribute('y') || '100');
      const xAttr = parseFloat(node.getAttribute('x') || '100');
      if (idx === 0 && yAttr <= 32) return;
      if (/^[→←↑↓↔+\-=()[\].,:;/\\•·0-9]+$/.test(rawText) && rawText.length <= 2) return;

      pinNum++;
      const currentPin = pinNum;
      labels.push({ num: currentPin, text: rawText });

      const svgNS = 'http://www.w3.org/2000/svg';
      const anchor = node.getAttribute('text-anchor') || 'start';
      const pinX = Number.isFinite(xAttr) ? (anchor === 'start' ? xAttr + 12 : anchor === 'end' ? xAttr - 12 : xAttr) : 100;
      const pinY = Number.isFinite(yAttr) ? yAttr - 4 : 100;

      const isActive = opts.activePin === currentPin;
      const isMatched = !!opts.matchedPins?.[currentPin];
      const isWrong = opts.wrongPin === currentPin;
      const quizRes = opts.quizResults?.[currentPin];
      const isQuizTarget = opts.mode === 'quiz' && opts.quizTargetPin === currentPin;

      const g = doc.createElementNS(svgNS, 'g');
      g.setAttribute(
        'class',
        `diag-pin-group${isActive ? ' is-selected is-active' : ''}${isMatched || quizRes === 'correct' ? ' is-matched is-correct' : ''}${isWrong || quizRes === 'wrong' ? ' is-wrong is-wrong-shake' : ''}${isQuizTarget ? ' is-target' : ''}`,
      );
      g.setAttribute('data-diagram-pin', String(currentPin));
      g.setAttribute('role', 'button');
      g.setAttribute('tabindex', '0');
      g.setAttribute('aria-label', `Pin ${currentPin}`);
      if (opts.diagId) g.setAttribute('data-diag-id', opts.diagId);
      g.setAttribute('style', 'cursor:pointer;pointer-events:all;touch-action:manipulation;');

      const attachPinMeta = (el: Element) => {
        el.setAttribute('data-diagram-pin', String(currentPin));
        if (opts.diagId) el.setAttribute('data-diag-id', opts.diagId);
      };

      const appendHitArea = (cx: number, cy: number, r = 25) => {
        const hit = doc.createElementNS(svgNS, 'circle');
        hit.setAttribute('class', 'diag-hit-area');
        hit.setAttribute('cx', String(cx));
        hit.setAttribute('cy', String(cy));
        hit.setAttribute('r', String(r));
        hit.setAttribute('fill', 'transparent');
        hit.setAttribute('stroke', 'none');
        hit.setAttribute('pointer-events', 'all');
        hit.setAttribute('style', 'cursor:pointer;pointer-events:all;');
        attachPinMeta(hit);
        g.appendChild(hit);
      };

      if (opts.mode === 'explore') {
        const badgeX = anchor === 'end' ? xAttr + 14 : Math.max(16, xAttr - 14);
        const badgeY = pinY;
        appendHitArea(badgeX, badgeY, 25);

        if (isActive) {
          const halo = doc.createElementNS(svgNS, 'circle');
          halo.setAttribute('cx', String(badgeX));
          halo.setAttribute('cy', String(badgeY));
          halo.setAttribute('r', '16');
          halo.setAttribute('fill', 'rgba(59,130,246,0.22)');
          halo.setAttribute('stroke', '#3b82f6');
          halo.setAttribute('stroke-width', '2');
          halo.setAttribute('class', 'diag-pulse-ring');
          halo.setAttribute('pointer-events', 'none');
          g.appendChild(halo);
        }

        const circle = doc.createElementNS(svgNS, 'circle');
        circle.setAttribute('class', 'diag-pin-circle');
        circle.setAttribute('cx', String(badgeX));
        circle.setAttribute('cy', String(badgeY));
        circle.setAttribute('r', '11');
        circle.setAttribute('fill', isActive ? '#3b82f6' : '#0f4c5c');
        circle.setAttribute('stroke', '#ffffff');
        circle.setAttribute('stroke-width', '1.8');
        circle.setAttribute('pointer-events', 'all');
        attachPinMeta(circle);
        g.appendChild(circle);

        const numTxt = doc.createElementNS(svgNS, 'text');
        numTxt.setAttribute('x', String(badgeX));
        numTxt.setAttribute('y', String(badgeY + 3.5));
        numTxt.setAttribute('text-anchor', 'middle');
        numTxt.setAttribute('font-size', '9.5');
        numTxt.setAttribute('font-weight', '800');
        numTxt.setAttribute('fill', '#ffffff');
        numTxt.setAttribute('pointer-events', 'none');
        numTxt.textContent = String(currentPin);
        g.appendChild(numTxt);

        const lblClone = node.cloneNode(true) as Element;
        lblClone.setAttribute('fill', isActive ? '#1d4ed8' : node.getAttribute('fill') || '#0f172a');
        lblClone.setAttribute('font-weight', isActive ? '800' : '600');
        lblClone.setAttribute('style', 'cursor:pointer;pointer-events:all;');
        attachPinMeta(lblClone);
        if (isActive) {
          lblClone.setAttribute('text-decoration', 'underline');
        }
        g.appendChild(lblClone);
        node.parentNode?.replaceChild(g, node);
      } else if (opts.mode === 'match') {
        if (isMatched) {
          const badgeX = Math.max(15, xAttr - 13);
          const halo = doc.createElementNS(svgNS, 'circle');
          halo.setAttribute('class', 'diag-matched-halo');
          halo.setAttribute('cx', String(badgeX));
          halo.setAttribute('cy', String(pinY));
          halo.setAttribute('r', '13.5');
          halo.setAttribute('fill', 'rgba(16,185,129,0.22)');
          halo.setAttribute('stroke', '#059669');
          halo.setAttribute('stroke-width', '1.5');
          halo.setAttribute('pointer-events', 'none');
          g.appendChild(halo);

          const badge = doc.createElementNS(svgNS, 'circle');
          badge.setAttribute('class', 'diag-pin-circle is-matched');
          badge.setAttribute('cx', String(badgeX));
          badge.setAttribute('cy', String(pinY));
          badge.setAttribute('r', '10.5');
          badge.setAttribute('fill', '#10b981');
          badge.setAttribute('stroke', '#ffffff');
          badge.setAttribute('stroke-width', '2');
          g.appendChild(badge);

          const chk = doc.createElementNS(svgNS, 'text');
          chk.setAttribute('x', String(badgeX));
          chk.setAttribute('y', String(pinY + 3.5));
          chk.setAttribute('text-anchor', 'middle');
          chk.setAttribute('font-size', '10.5');
          chk.setAttribute('font-weight', '900');
          chk.setAttribute('fill', '#ffffff');
          chk.setAttribute('pointer-events', 'none');
          chk.textContent = '✓';
          g.appendChild(chk);

          const lblClone = node.cloneNode(true) as Element;
          lblClone.setAttribute('fill', '#047857');
          lblClone.setAttribute('font-weight', '800');
          g.appendChild(lblClone);
        } else {
          appendHitArea(pinX, pinY, 25);

          if (isActive || isWrong) {
            const ring = doc.createElementNS(svgNS, 'circle');
            ring.setAttribute('cx', String(pinX));
            ring.setAttribute('cy', String(pinY));
            ring.setAttribute('r', '19');
            ring.setAttribute('fill', isWrong ? 'rgba(239,68,68,0.26)' : 'rgba(59,130,246,0.24)');
            ring.setAttribute('stroke', isWrong ? '#ef4444' : '#3b82f6');
            ring.setAttribute('stroke-width', '2.4');
            ring.setAttribute('class', 'diag-pulse-ring');
            ring.setAttribute('pointer-events', 'none');
            g.appendChild(ring);
          }

          const circle = doc.createElementNS(svgNS, 'circle');
          circle.setAttribute('class', 'diag-pin-circle');
          circle.setAttribute('cx', String(pinX));
          circle.setAttribute('cy', String(pinY));
          circle.setAttribute('r', '14');
          circle.setAttribute('fill', isWrong ? '#ef4444' : isActive ? '#3b82f6' : '#0f4c5c');
          circle.setAttribute('stroke', '#ffffff');
          circle.setAttribute('stroke-width', '2.2');
          circle.setAttribute('pointer-events', 'all');
          attachPinMeta(circle);
          g.appendChild(circle);

          const numTxt = doc.createElementNS(svgNS, 'text');
          numTxt.setAttribute('x', String(pinX));
          numTxt.setAttribute('y', String(pinY + 4));
          numTxt.setAttribute('text-anchor', 'middle');
          numTxt.setAttribute('font-size', '11');
          numTxt.setAttribute('font-weight', '800');
          numTxt.setAttribute('fill', '#ffffff');
          numTxt.setAttribute('pointer-events', 'none');
          numTxt.textContent = isWrong ? '✕' : String(currentPin);
          g.appendChild(numTxt);
        }
        node.parentNode?.replaceChild(g, node);
      } else if (opts.mode === 'label') {
        // Multi-pin labeling: every pin is visible at once; assigned labels are violet,
        // graded answers turn Emerald (correct) / Crimson (wrong).
        const assignedTo = opts.assignedLabels?.[currentPin];
        const grade = opts.labelGrades?.[currentPin];
        const isOk = grade === 'correct';
        const isBad = grade === 'wrong';
        appendHitArea(pinX, pinY, 25);

        if (isActive) {
          const ring = doc.createElementNS(svgNS, 'circle');
          ring.setAttribute('cx', String(pinX));
          ring.setAttribute('cy', String(pinY));
          ring.setAttribute('r', '19');
          ring.setAttribute('fill', 'rgba(59,130,246,0.24)');
          ring.setAttribute('stroke', '#3b82f6');
          ring.setAttribute('stroke-width', '2.4');
          ring.setAttribute('class', 'diag-pulse-ring');
          ring.setAttribute('pointer-events', 'none');
          g.appendChild(ring);
        }

        if (isOk || isBad) {
          const halo = doc.createElementNS(svgNS, 'circle');
          halo.setAttribute('class', 'diag-matched-halo');
          halo.setAttribute('cx', String(pinX));
          halo.setAttribute('cy', String(pinY));
          halo.setAttribute('r', '16');
          halo.setAttribute('fill', isOk ? 'rgba(16,185,129,0.22)' : 'rgba(239,68,68,0.22)');
          halo.setAttribute('stroke', isOk ? '#059669' : '#dc2626');
          halo.setAttribute('stroke-width', '1.8');
          halo.setAttribute('pointer-events', 'none');
          g.appendChild(halo);
        }

        const circle = doc.createElementNS(svgNS, 'circle');
        circle.setAttribute('class', 'diag-pin-circle');
        circle.setAttribute('cx', String(pinX));
        circle.setAttribute('cy', String(pinY));
        circle.setAttribute('r', isActive ? '14.5' : '12.5');
        circle.setAttribute(
          'fill',
          isOk ? '#10b981' : isBad ? '#ef4444' : assignedTo ? '#7c3aed' : isActive ? '#3b82f6' : '#0f4c5c',
        );
        circle.setAttribute('stroke', '#ffffff');
        circle.setAttribute('stroke-width', '2.2');
        circle.setAttribute('pointer-events', 'all');
        attachPinMeta(circle);
        g.appendChild(circle);

        const numTxt = doc.createElementNS(svgNS, 'text');
        numTxt.setAttribute('x', String(pinX));
        numTxt.setAttribute('y', String(pinY + 4));
        numTxt.setAttribute('text-anchor', 'middle');
        numTxt.setAttribute('font-size', '11');
        numTxt.setAttribute('font-weight', '900');
        numTxt.setAttribute('fill', '#ffffff');
        numTxt.setAttribute('pointer-events', 'none');
        numTxt.textContent = isOk ? '✓' : isBad ? '✕' : String(currentPin);
        g.appendChild(numTxt);

        if (assignedTo) {
          const tag = doc.createElementNS(svgNS, 'text');
          tag.setAttribute('x', String(pinX));
          tag.setAttribute('y', String(pinY + 21));
          tag.setAttribute('text-anchor', 'middle');
          tag.setAttribute('font-size', '8.5');
          tag.setAttribute('font-weight', '900');
          tag.setAttribute('fill', isBad ? '#dc2626' : isOk ? '#047857' : '#6d28d9');
          tag.setAttribute('pointer-events', 'none');
          tag.textContent = `#${assignedTo}`;
          g.appendChild(tag);
        }

        node.parentNode?.replaceChild(g, node);
      } else {
        // Quiz mode: pulse active target pin with '?', color graded pins Emerald / Crimson
        if (quizRes === 'correct' || quizRes === 'wrong') {
          const isOk = quizRes === 'correct';
          const badge = doc.createElementNS(svgNS, 'circle');
          badge.setAttribute('class', 'diag-pin-circle');
          badge.setAttribute('cx', String(Math.max(15, xAttr - 13)));
          badge.setAttribute('cy', String(pinY));
          badge.setAttribute('r', '10');
          badge.setAttribute('fill', isOk ? '#10b981' : '#ef4444');
          badge.setAttribute('stroke', '#ffffff');
          badge.setAttribute('stroke-width', '1.8');
          g.appendChild(badge);

          const mark = doc.createElementNS(svgNS, 'text');
          mark.setAttribute('x', String(Math.max(15, xAttr - 13)));
          mark.setAttribute('y', String(pinY + 3.5));
          mark.setAttribute('text-anchor', 'middle');
          mark.setAttribute('font-size', '10');
          mark.setAttribute('font-weight', '900');
          mark.setAttribute('fill', '#ffffff');
          mark.setAttribute('pointer-events', 'none');
          mark.textContent = isOk ? '✓' : '✕';
          g.appendChild(mark);

          const lblClone = node.cloneNode(true) as Element;
          lblClone.setAttribute('fill', isOk ? '#047857' : '#dc2626');
          lblClone.setAttribute('font-weight', '800');
          g.appendChild(lblClone);
        } else {
          appendHitArea(pinX, pinY, 22);
          if (isQuizTarget) {
            const pulse = doc.createElementNS(svgNS, 'circle');
            pulse.setAttribute('cx', String(pinX));
            pulse.setAttribute('cy', String(pinY));
            pulse.setAttribute('r', '20');
            pulse.setAttribute('fill', 'rgba(245,158,11,0.28)');
            pulse.setAttribute('stroke', '#f59e0b');
            pulse.setAttribute('stroke-width', '2.5');
            pulse.setAttribute('class', 'diag-pulse-ring');
            pulse.setAttribute('pointer-events', 'none');
            g.appendChild(pulse);
          }

          const circle = doc.createElementNS(svgNS, 'circle');
          circle.setAttribute('class', 'diag-pin-circle');
          circle.setAttribute('cx', String(pinX));
          circle.setAttribute('cy', String(pinY));
          circle.setAttribute('r', isQuizTarget ? '14.5' : '11.5');
          circle.setAttribute('fill', isQuizTarget ? '#f59e0b' : '#64748b');
          circle.setAttribute('stroke', '#ffffff');
          circle.setAttribute('stroke-width', '2.2');
          attachPinMeta(circle);
          g.appendChild(circle);

          const numTxt = doc.createElementNS(svgNS, 'text');
          numTxt.setAttribute('x', String(pinX));
          numTxt.setAttribute('y', String(pinY + 4));
          numTxt.setAttribute('text-anchor', 'middle');
          numTxt.setAttribute('font-size', isQuizTarget ? '13' : '10');
          numTxt.setAttribute('font-weight', '900');
          numTxt.setAttribute('fill', '#ffffff');
          numTxt.setAttribute('pointer-events', 'none');
          numTxt.textContent = isQuizTarget ? '?' : String(currentPin);
          g.appendChild(numTxt);
        }
        node.parentNode?.replaceChild(g, node);
      }
    });

    const serializer = new XMLSerializer();
    return { maskedSvg: serializer.serializeToString(svgEl), labels };
  } catch {
    return { maskedSvg: cleanSvgRaw, labels };
  }
}

/**
 * Backward-compatible wrapper around buildInteractiveDiagramSvg.
 */
export function buildMaskedDiagramQuiz(
  svgRaw: string,
  revealedNums: Record<number, boolean>,
): MaskedDiagramQuiz {
  return buildInteractiveDiagramSvg(svgRaw, {
    mode: 'match',
    matchedPins: revealedNums,
    revealedNums,
  });
}

// ==================== 1-PAGE EXAM-MORNING LAST-HOUR CHEAT SHEET ====================
export interface LastHourChapterDigest {
  chapterId: number;
  title: string;
  items: string[];
}

export function buildLastHourSubjectDigest(
  chapters: ChapterLikeForTools[],
  useEn: boolean,
): LastHourChapterDigest[] {
  return chapters.map((ch) => {
    const title = (useEn && ch.titleEnglish) || ch.titleHindi || `Ch ${ch.id}`;
    const items: string[] = [];
    const seen = new Set<string>();
    const pushUnique = (txt: string) => {
      const clean = String(txt || '').replace(/\s+/g, ' ').trim();
      if (!clean || clean.length < 4) return;
      const key = clean.toLowerCase().slice(0, 60);
      if (seen.has(key)) return;
      seen.add(key);
      items.push(clean.length > 150 ? `${clean.slice(0, 147)}…` : clean);
    };

    const facts = (useEn && ch.importantFactsEn?.length ? ch.importantFactsEn : ch.importantFacts) || [];
    // Prioritize formula / equation / reaction / law / rule lines first
    const formulaRegex = /=|→|⟶|Δ|λ|μ|Ω|π|∫|∑|°|mol|Hz|m\/s|V|A|N|J|Rule|Law|नियम|सूत्र|अभिक्रिया|Formula|Equation/i;
    facts.filter((f) => formulaRegex.test(f)).slice(0, 3).forEach(pushUnique);
    facts.filter((f) => !formulaRegex.test(f)).slice(0, 2).forEach(pushUnique);

    (ch.definitions || []).slice(0, 2).forEach((d) => {
      const label = useEn && d.englishTerm ? d.englishTerm : d.term;
      pushUnique(`${label}: ${d.definition}`);
    });

    if (items.length < 3) {
      const groups = (useEn && ch.keyPointGroupsEn?.length ? ch.keyPointGroupsEn : ch.keyPointGroups) || [];
      groups.slice(0, 2).forEach((g) => {
        if (g.points?.[0]) pushUnique(`${g.heading}: ${g.points[0]}`);
      });
    }

    const tbl = (useEn && ch.tableEn) || ch.table;
    if (items.length < 4 && tbl && tbl.rows?.length) {
      tbl.rows.slice(0, 2).forEach((r) => {
        if (r.length >= 2) pushUnique(`${r[0]} → ${r.slice(1).join(' | ')}`);
      });
    }

    return { chapterId: ch.id, title, items: items.slice(0, 4) };
  });
}

export function buildLastHourA4PrintHtml(
  subjectLabel: string,
  digests: LastHourChapterDigest[],
  isEn: boolean,
  isUrdu: boolean,
): string {
  const escHtml = (s: string) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  const titleText = isUrdu
    ? `${subjectLabel} — امتحان سے پہلے 1-صفحہ فوری فارمولا شیٹ (AbhyasOS)`
    : isEn
      ? `${subjectLabel} — 1-Page Exam-Morning Last-Hour Formula & Key-Rules Sheet (AbhyasOS)`
      : `${subjectLabel} — परीक्षा से 10 मिनट पहले 1-पेज फॉर्मूला व मुख्य नियम शीट (AbhyasOS)`;

  return `<!DOCTYPE html>
<html lang="${isUrdu ? 'ur' : isEn ? 'en' : 'hi'}" dir="${isUrdu ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8"/>
<meta name="color-scheme" content="light only"/>
<title>${escHtml(titleText)}</title>
<style>
  :root { color-scheme: light only; }
  @page { size: A4 portrait; margin: 8mm; }
  * { box-sizing: border-box; }
  html, body { font-family: 'Noto Sans Devanagari', 'Segoe UI', Arial, sans-serif; color: #000000 !important; background: #ffffff !important; margin: 0; padding: 0; font-size: 8.6pt; line-height: 1.28; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .sheet-head { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0f4c5c; padding-bottom: 4px; margin-bottom: 6px; }
  .sheet-head h1 { margin: 0; font-size: 11.5pt; color: #0f4c5c; }
  .sheet-meta { font-size: 7.8pt; color: #1e293b; font-weight: 700; }
  .cols { column-count: 2; column-gap: 8px; }
  .ch-box { break-inside: avoid; border: 1px solid #cbd5e1; border-radius: 5px; padding: 4px 6px; margin-bottom: 5px; background: #f8fafc; color: #000000; }
  .ch-title { font-size: 8.8pt; font-weight: 800; color: #0f4c5c; border-bottom: 1px dashed #cbd5e1; padding-bottom: 2px; margin-bottom: 3px; }
  ul { margin: 0; padding-left: 13px; }
  li { margin: 1.5px 0; color: #000000; }
</style>
</head>
<body>
  <div class="sheet-head">
    <h1>⚡ ${escHtml(titleText)}</h1>
    <div class="sheet-meta">BSEB Class 12 · 2027 Exam-Morning Pocket Sheet</div>
  </div>
  <div class="cols">
    ${digests
      .map(
        (d) => `
      <div class="ch-box">
        <div class="ch-title">Ch ${d.chapterId}. ${escHtml(d.title)}</div>
        <ul>${d.items.map((it) => `<li>${escHtml(it)}</li>`).join('')}</ul>
      </div>
    `,
      )
      .join('')}
  </div>
</body>
</html>`;
}
