// Chapter-tagged PYQ practice sets for NEET (UG) & JEE (Main/Advanced).
//
// These are previous-year-pattern practice questions written for this app,
// tagged by subject + chapter. Each question is automatically classified
// against the CURRENT syllabus (see syllabusScope.ts):
//   - 'current'  -> shown by default
//   - 'extra'    -> deleted chapter/topic in current syllabus -> HIDDEN by
//                   default in the UI (counter + "show hidden" toggle).
// Data is never deleted; hiding is a display filter only.
//
// Real previous-year papers themselves are linked year-wise in the official
// feed cards (JEE: jee_official_feed.json, NEET: neet_official_feed.json).

import {
  classifySyllabusScope,
  type CompetitiveExamId,
  type SyllabusStatus,
} from './syllabusScope';

export interface CompetitivePyq {
  exam: CompetitiveExamId;
  subject: string;
  chapter: string;
  status: SyllabusStatus;
  qtype?: string;
  level?: 'easy' | 'normal' | 'hard';
  qEn: string;
  qHi: string;
  options: string[];
  answer: number;
  explainEn: string;
  explainHi: string;
}

type RawPyq = Omit<CompetitivePyq, 'status'>;

function levelFor(item: RawPyq): 'easy' | 'normal' | 'hard' {
  if (item.subject === 'Biology') return item.chapter.includes('Principles of Inheritance') ? 'normal' : 'easy';
  if (item.subject === 'Mathematics') return item.chapter.includes('Mathematical Reasoning') ? 'hard' : 'normal';
  if (item.subject === 'Physics') return /[0-9]/.test(item.qEn) ? 'normal' : 'easy';
  if (/functional group|Bakelite|Ideal gas equation/i.test(item.qEn)) return 'easy';
  return 'normal';
}

function build(raw: RawPyq[]): CompetitivePyq[] {
  return raw.map((item) => ({
    ...item,
    status: classifySyllabusScope(item.exam, item.subject, item.chapter),
    level: levelFor(item),
  }));
}

const NEET_RAW: RawPyq[] = [
  // Physics — current
  {
    exam: 'NEET', subject: 'Physics', chapter: 'Current Electricity',
    qEn: 'A 9 V battery is connected across a 3 Ω resistor. The current is:',
    qHi: '9 V बैटरी 3 Ω प्रतिरोधक से जुड़ी है। धारा है:',
    options: ['1 A', '2 A', '3 A', '6 A'], answer: 2,
    explainEn: 'I = V/R = 9/3 = 3 A.', explainHi: 'I = V/R = 9/3 = 3 A।',
  },
  {
    exam: 'NEET', subject: 'Physics', chapter: 'Ray Optics and Optical Instruments',
    qEn: 'Power of a lens is −2 D. Its focal length is:',
    qHi: 'लेंस की क्षमता −2 D है। उसकी focal length है:',
    options: ['−50 cm', '−20 cm', '+20 cm', '+50 cm'], answer: 0,
    explainEn: 'P = 1/f(m) → f = 1/(−2) = −0.5 m = −50 cm.',
    explainHi: 'P = 1/f(m) → f = 1/(−2) = −0.5 m = −50 cm।',
  },
  {
    exam: 'NEET', subject: 'Physics', chapter: 'Work, Energy and Power',
    qEn: 'If the speed of a body is doubled, its kinetic energy becomes:',
    qHi: 'यदि किसी पिण्ड की चाल दोगुनी कर दी जाए, तो उसकी गतिज ऊर्जा हो जाएगी:',
    options: ['Two times', 'Four times', 'Same', 'Eight times'], answer: 1,
    explainEn: 'KE = ½mv², so v → 2v gives KE → 4×.',
    explainHi: 'KE = ½mv², इसलिए v → 2v पर KE → 4 गुनी।',
  },
  {
    exam: 'NEET', subject: 'Physics', chapter: 'Ray Optics and Optical Instruments',
    qEn: 'Angle of incidence is 30°. The angle of reflection is:',
    qHi: 'आपतन कोण 30° है। परावर्तन कोण है:',
    options: ['30°', '60°', '90°', '15°'], answer: 0,
    explainEn: 'By the laws of reflection, angle of reflection = angle of incidence = 30°.',
    explainHi: 'परावर्तन नियम से परावर्तन कोण = आपतन कोण = 30°।',
  },
  // Chemistry — current
  {
    exam: 'NEET', subject: 'Chemistry', chapter: 'Some Basic Concepts of Chemistry',
    qEn: 'Number of molecules in 2 moles of CO₂ is:',
    qHi: 'CO₂ के 2 mole में अणुओं की संख्या है:',
    options: ['2 × 6.022×10²³', '1.2044×10²⁴', '6.022×10²³', '3.011×10²³'], answer: 1,
    explainEn: '2 mol × 6.022×10²³ = 1.2044×10²⁴ molecules.',
    explainHi: '2 mol × 6.022×10²³ = 1.2044×10²⁴ अणु।',
  },
  {
    exam: 'NEET', subject: 'Chemistry', chapter: 'Ionic Equilibrium',
    qEn: 'pH of 0.001 M HCl solution is approximately:',
    qHi: '0.001 M HCl विलयन का pH लगभग है:',
    options: ['1', '2', '3', '4'], answer: 2,
    explainEn: 'pH = −log(10⁻³) = 3.',
    explainHi: 'pH = −log(10⁻³) = 3।',
  },
  {
    exam: 'NEET', subject: 'Chemistry', chapter: 'Atomic Structure',
    qEn: 'Number of electrons in Ca²⁺ ion (Z = 20) is:',
    qHi: 'Ca²⁺ आयन (Z = 20) में इलेक्ट्रॉनों की संख्या है:',
    options: ['20', '18', '22', '16'], answer: 1,
    explainEn: 'Ca²⁺ has lost 2 electrons: 20 − 2 = 18.',
    explainHi: 'Ca²⁺ ने 2 इलेक्ट्रॉन खोए: 20 − 2 = 18।',
  },
  {
    exam: 'NEET', subject: 'Chemistry', chapter: 'Alcohols, Phenols and Ethers',
    qEn: 'Functional group present in ethanol is:',
    qHi: 'Ethanol में उपस्थित क्रियात्मक समूह है:',
    options: ['−CHO', '−COOH', '−OH', '−NH₂'], answer: 2,
    explainEn: 'Ethanol is an alcohol; its functional group is −OH.',
    explainHi: 'Ethanol एक alcohol है; उसका क्रियात्मक समूह −OH है।',
  },
  // Biology — current
  {
    exam: 'NEET', subject: 'Biology', chapter: 'Cell: The Unit of Life',
    qEn: 'Protein synthesis takes place in:',
    qHi: 'प्रोटीन संश्लेषण कहाँ होता है?',
    options: ['Mitochondria', 'Ribosome', 'Golgi apparatus', 'Nucleus'], answer: 1,
    explainEn: 'Ribosomes are the sites of protein synthesis.',
    explainHi: 'Ribosome प्रोटीन संश्लेषण का स्थान है।',
  },
  {
    exam: 'NEET', subject: 'Biology', chapter: 'Molecular Basis of Inheritance',
    qEn: 'Double-helix model of DNA was proposed by:',
    qHi: 'DNA का double-helix मॉडल किसने प्रस्तावित किया?',
    options: ['Mendel', 'Watson and Crick', 'Lamarck', 'Darwin'], answer: 1,
    explainEn: 'Watson and Crick proposed the double-helix model in 1953.',
    explainHi: 'Watson और Crick ने 1953 में double-helix मॉडल प्रस्तावित किया।',
  },
  {
    exam: 'NEET', subject: 'Biology', chapter: 'Principles of Inheritance and Variation',
    qEn: 'Phenotypic ratio of a dihybrid cross in F₂ generation is:',
    qHi: 'F₂ पीढ़ी में dihybrid cross का phenotypic अनुपात है:',
    options: ['3:1', '1:1', '9:3:3:1', '1:2:1'], answer: 2,
    explainEn: 'Dihybrid F₂ ratio is 9:3:3:1.',
    explainHi: 'Dihybrid F₂ अनुपात 9:3:3:1 है।',
  },
  {
    exam: 'NEET', subject: 'Biology', chapter: 'Ecosystem',
    qEn: 'Producers in an ecosystem are:',
    qHi: 'पारिस्थितिकी तंत्र में उत्पादक हैं:',
    options: ['Decomposers', 'Herbivores', 'Green plants', 'Carnivores'], answer: 2,
    explainEn: 'Green plants produce food by photosynthesis — they are producers.',
    explainHi: 'हरे पौधे प्रकाश संश्लेषण से भोजन बनाते हैं — वे उत्पादक हैं।',
  },
  {
    exam: 'NEET', subject: 'Biology', chapter: 'Human Health and Disease',
    qEn: 'Immunity developed after vaccination is:',
    qHi: 'टीकाकरण (vaccination) के बाद विकसित immunity है:',
    options: ['Passive immunity', 'Active immunity', 'Innate immunity', 'No immunity'], answer: 1,
    explainEn: 'Vaccines produce active immunity by stimulating antibody formation.',
    explainHi: 'टीके antibody निर्माण उत्तेजित करके active immunity देते हैं।',
  },
  // Extra-syllabus (hidden by default in UI)
  {
    exam: 'NEET', subject: 'Chemistry', chapter: 'Polymers',
    qEn: 'Bakelite is a:',
    qHi: 'Bakelite है एक:',
    options: ['Thermoplastic', 'Thermosetting polymer', 'Elastomer', 'Fibre'], answer: 1,
    explainEn: 'Bakelite is a thermosetting polymer that sets permanently on heating.',
    explainHi: 'Bakelite एक thermosetting polymer है जो गर्म करने पर स्थायी रूप से जम जाता है।',
  },
  {
    exam: 'NEET', subject: 'Chemistry', chapter: 'States of Matter',
    qEn: 'Avogadro law states that equal volumes of gases at the same temperature and pressure have:',
    qHi: 'Avogadro नियम कहता है कि समान ताप-दाब पर गैसों के समान आयतन में होते हैं:',
    options: ['Equal masses', 'Equal molecules', 'Equal densities', 'Equal atomic numbers'], answer: 1,
    explainEn: 'Avogadro law: equal volumes have equal number of molecules at same T and P.',
    explainHi: 'Avogadro नियम: समान T,P पर समान आयतन में अणुओं की संख्या समान होती है।',
  },
  {
    exam: 'NEET', subject: 'Biology', chapter: 'Transport in Plants',
    qEn: 'Transpiration pull helps mainly in:',
    qHi: 'Transpiration pull मुख्यतः सहायता करता है:',
    options: ['Ascent of sap', 'Photosynthesis', 'Pollination', 'Seed dispersal'], answer: 0,
    explainEn: 'Transpiration pull drives ascent of sap in xylem. (Transport in Plants is deleted from current NEET syllabus.)',
    explainHi: 'Transpiration pull xylem में रस के आरोहण में सहायता करता है। (Transport in Plants=current NEET syllabus से deleted है।)',
  },
  {
    exam: 'NEET', subject: 'Biology', chapter: 'Digestion and Absorption',
    qEn: 'Pepsin, an enzyme in the stomach, digests:',
    qHi: 'आमाशय का एन्ज़ाइम pepsin पचाता है:',
    options: ['Fats', 'Proteins', 'Starch', 'Nucleic acids'], answer: 1,
    explainEn: 'Pepsin breaks down proteins in the stomach. (Digestion and Absorption is deleted from current NEET syllabus.)',
    explainHi: 'Pepsin आमाशय में प्रोटीन तोड़ता है। (Digestion and Absorption=current NEET syllabus से deleted है।)',
  },
];

const JEE_RAW: RawPyq[] = [
  // Physics — current
  {
    exam: 'JEE', subject: 'Physics', chapter: 'Laws of Motion',
    qEn: 'Force needed to accelerate a 5 kg body at 2 m/s² is:',
    qHi: '5 kg पिण्ड को 2 m/s² से त्वरित करने के लिए बल है:',
    options: ['2.5 N', '10 N', '7 N', '20 N'], answer: 1,
    explainEn: 'F = ma = 5 × 2 = 10 N.',
    explainHi: 'F = ma = 5 × 2 = 10 N।',
  },
  {
    exam: 'JEE', subject: 'Physics', chapter: 'Rotational Motion',
    qEn: 'Linear momentum of a 2 kg body moving at 10 m/s is:',
    qHi: '10 m/s से गतिमान 2 kg पिण्ड का रैखिक संवेग है:',
    options: ['5 kg m/s', '20 kg m/s', '2 kg m/s', '12 kg m/s'], answer: 1,
    explainEn: 'p = mv = 2 × 10 = 20 kg m/s.',
    explainHi: 'p = mv = 2 × 10 = 20 kg m/s।',
  },
  {
    exam: 'JEE', subject: 'Physics', chapter: 'Oscillations and Waves',
    qEn: 'Length of a simple pendulum is made four times. Its time period becomes:',
    qHi: 'सरल लोलक की लंबाई चार गुनी कर दी जाए, तो उसका आवर्तकाल हो जाएगा:',
    options: ['Same', 'Two times', 'Four times', 'Half'], answer: 1,
    explainEn: 'T ∝ √l, so l → 4l gives T → 2T.',
    explainHi: 'T ∝ √l, इसलिए l → 4l पर T → 2T।',
  },
  {
    exam: 'JEE', subject: 'Physics', chapter: 'Ray Optics and Optical Instruments',
    qEn: 'Power of a convex lens of focal length 20 cm is:',
    qHi: '20 cm focal length वाले उत्तल लेंस की क्षमता है:',
    options: ['+2 D', '+5 D', '−5 D', '+0.5 D'], answer: 1,
    explainEn: 'P = 100/f(cm) = 100/20 = +5 D.',
    explainHi: 'P = 100/f(cm) = 100/20 = +5 D।',
  },
  // Chemistry — current
  {
    exam: 'JEE', subject: 'Chemistry', chapter: 'Chemical Bonding and Molecular Structure',
    qEn: 'Hybridisation of carbon in CH₄ is:',
    qHi: 'CH₄ में कार्बन का hybridisation है:',
    options: ['sp', 'sp²', 'sp³', 'sp³d'], answer: 2,
    explainEn: 'CH₄ has four single bonds — carbon is sp³ hybridised.',
    explainHi: 'CH₄ में चार एकल बंध हैं — कार्बन sp³ hybridised है।',
  },
  {
    exam: 'JEE', subject: 'Chemistry', chapter: 'Ionic Equilibrium',
    qEn: 'pH of 0.01 M HCl solution is approximately:',
    qHi: '0.01 M HCl विलयन का pH लगभग है:',
    options: ['1', '2', '4', '12'], answer: 1,
    explainEn: 'pH = −log(0.01) = 2.',
    explainHi: 'pH = −log(0.01) = 2।',
  },
  {
    exam: 'JEE', subject: 'Chemistry', chapter: 'Some Basic Concepts of Chemistry',
    qEn: 'Number of moles in 44 g of CO₂ (molar mass 44 g/mol) is:',
    qHi: '44 g CO₂ (मोलर द्रव्यमान 44 g/mol) में mole की संख्या है:',
    options: ['0.5 mol', '1 mol', '2 mol', '44 mol'], answer: 1,
    explainEn: 'Moles = 44/44 = 1 mol.',
    explainHi: 'Moles = 44/44 = 1 mol।',
  },
  {
    exam: 'JEE', subject: 'Chemistry', chapter: 'Classification of Elements and Periodicity in Properties',
    qEn: 'On moving down a group in the periodic table, atomic size generally:',
    qHi: 'आवर्त सारणी में समूह में नीचे जाने पर परमाणु आकार सामान्यतः:',
    options: ['Decreases', 'Increases', 'Remains same', 'First increases then decreases'], answer: 1,
    explainEn: 'A new shell is added down a group, so atomic size increases.',
    explainHi: 'समूह में नीचे नया shell जुड़ता है, इसलिए परमाणु आकार बढ़ता है।',
  },
  // Mathematics — current
  {
    exam: 'JEE', subject: 'Mathematics', chapter: 'Quadratic Equations',
    qEn: 'Sum of roots of x² − 5x + 6 = 0 is:',
    qHi: 'x² − 5x + 6 = 0 के मूलों का योग है:',
    options: ['6', '5', '−5', '1'], answer: 1,
    explainEn: 'Sum of roots = −b/a = 5.',
    explainHi: 'मूलों का योग = −b/a = 5।',
  },
  {
    exam: 'JEE', subject: 'Mathematics', chapter: 'Limits and Derivatives',
    qEn: 'Derivative of x³ at x = 2 is:',
    qHi: 'x = 2 पर x³ का derivative है:',
    options: ['6', '8', '12', '24'], answer: 2,
    explainEn: 'd/dx(x³) = 3x²; at x=2 → 3×4 = 12.',
    explainHi: 'd/dx(x³) = 3x²; x=2 पर → 3×4 = 12।',
  },
  {
    exam: 'JEE', subject: 'Mathematics', chapter: 'Integral Calculus',
    qEn: 'Value of ∫₀¹ x dx is:',
    qHi: '∫₀¹ x dx का मान है:',
    options: ['1', '½', '2', '0'], answer: 1,
    explainEn: '∫₀¹ x dx = [x²/2]₀¹ = ½.',
    explainHi: '∫₀¹ x dx = [x²/2]₀¹ = ½।',
  },
  {
    exam: 'JEE', subject: 'Mathematics', chapter: 'Probability',
    qEn: 'A die is thrown once. Probability of getting an even number is:',
    qHi: 'एक पासा एक बार फेंका जाता है। सम संख्या आने की probability है:',
    options: ['1/3', '1/2', '2/3', '1/6'], answer: 1,
    explainEn: 'Even outcomes {2,4,6} out of 6 → 3/6 = ½.',
    explainHi: 'सम परिणाम {2,4,6} कुल 6 में से → 3/6 = ½।',
  },
  // Extra-syllabus (hidden by default in UI)
  {
    exam: 'JEE', subject: 'Physics', chapter: 'Communication Systems',
    qEn: 'Modulation is needed mainly because:',
    qHi: 'Modulation मुख्यतः आवश्यक है क्योंकि:',
    options: ['Low-frequency signals cannot be transmitted efficiently over long distances', 'It increases the speed of light', 'It removes noise completely', 'It converts AC to DC'], answer: 0,
    explainEn: 'Modulation superimposes the message signal on a carrier for efficient long-distance transmission. (Communication Systems is deleted from current JEE Main syllabus.)',
    explainHi: 'Modulation message signal को carrier पर अध्यारोपित करता है ताकि लंबी दूरी तक कुशल संचरण हो सके। (Communication Systems=current JEE Main syllabus से deleted है।)',
  },
  {
    exam: 'JEE', subject: 'Chemistry', chapter: 'Polymers',
    qEn: 'Nylon-6,6 is formed by:',
    qHi: 'Nylon-6,6 बनता है:',
    options: ['Addition polymerisation', 'Condensation polymerisation', 'Copolymerisation of alkenes only', 'Free-radical polymerisation'], answer: 1,
    explainEn: 'Nylon-6,6 forms by condensation polymerisation. (Polymers is deleted from current JEE Main & NEET syllabus.)',
    explainHi: 'Nylon-6,6 condensation polymerisation से बनता है। (Polymers=current JEE Main व NEET syllabus से deleted है।)',
  },
  {
    exam: 'JEE', subject: 'Chemistry', chapter: 'States of Matter',
    qEn: 'Ideal gas equation is:',
    qHi: 'आदर्श गैस समीकरण है:',
    options: ['PV = nRT', 'P = nRT/V²', 'V = nRT/P²', 'PV = RT/n'], answer: 0,
    explainEn: 'Ideal gas equation: PV = nRT. (States of Matter is deleted from current JEE Main & NEET syllabus.)',
    explainHi: 'आदर्श गैस समीकरण: PV = nRT। (States of Matter=current JEE Main व NEET syllabus से deleted है।)',
  },
  {
    exam: 'JEE', subject: 'Mathematics', chapter: 'Mathematical Reasoning',
    qEn: 'Contrapositive of "If p then q" is:',
    qHi: '"If p then q" का contrapositive है:',
    options: ['If q then p', 'If not p then not q', 'If not q then not p', 'If p then not q'], answer: 2,
    explainEn: 'Contrapositive swaps and negates both statements. (Mathematical Reasoning is deleted from current JEE Main syllabus.)',
    explainHi: 'Contrapositive दोनों कथनों को बदलकर negate करता है। (Mathematical Reasoning=current JEE Main syllabus से deleted है।)',
  },
];

export const NEET_PYQ_SET: CompetitivePyq[] = build(NEET_RAW);
export const JEE_PYQ_SET: CompetitivePyq[] = build(JEE_RAW);

export function getCompetitivePyqSet(exam: CompetitiveExamId): CompetitivePyq[] {
  return exam === 'NEET' ? NEET_PYQ_SET : JEE_PYQ_SET;
}

export function countBySyllabusStatus(items: CompetitivePyq[]): { current: number; extra: number } {
  return items.reduce(
    (acc, item) => {
      if (item.status === 'extra') acc.extra += 1;
      else acc.current += 1;
      return acc;
    },
    { current: 0, extra: 0 },
  );
}
