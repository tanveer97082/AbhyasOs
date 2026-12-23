// Exam-track content packs for under-10 exam-based tracks (Top Level + Foundation).
// Notes are original exam-pattern study notes mapped to existing class notes in the app.
// PYQ section = previous-year *pattern* practice questions written for this app
// (not a reproduction of any official paper). Mock Test reuses the same pool timed.

import { JNVST_SET_A, JNVST_SET_B, JNVST_SET_9 } from './jnvstPyqSets';
import { UNDER10_PYQ_SETS } from './under10PyqSets';

export interface ExamPackQuestion {
  qEn: string;
  qHi: string;
  options: string[];
  answer: number;
  subject: string;
  explainEn: string;
  explainHi: string;
  /** Level-2 advanced kind; absent => plain MCQ. */
  type?: 'mcq' | 'assertion_reason' | 'match_following' | 'statement_based' | 'case_study';
  assertionEn?: string;
  assertionHi?: string;
  reasonEn?: string;
  reasonHi?: string;
  matchPairs?: Array<{ left: string; leftEn?: string; right: string; rightEn?: string }>;
  caseStudyContextEn?: string;
  caseStudyContextHi?: string;
}

export interface ExamPackNote {
  titleEn: string;
  titleHi: string;
  bulletsEn: string[];
  bulletsHi: string[];
}

export interface ExamPackRevision {
  titleEn: string;
  titleHi: string;
  factEn: string;
  factHi: string;
}

export interface ExamPackPyqSet {
  titleEn: string;
  titleHi: string;
  noteEn?: string;
  noteHi?: string;
  questions: ExamPackQuestion[];
}

/** Lazy PYQ data bundle loaded on demand by the exam-pack UI (never at boot). */
export interface ExamPackPyqDataBundle {
  jnvstA: ExamPackQuestion[];
  jnvstB: ExamPackQuestion[];
  jnvst9: ExamPackQuestion[];
  under10: Record<string, ExamPackPyqSet[]>;
}

export interface ExamTrackPack {
  trackId: string;
  level: 'top' | 'foundation';
  titleEn: string;
  titleHi: string;
  patternEn: string;
  patternHi: string;
  testDurationMinutes: number;
  notes: ExamPackNote[];
  revision: ExamPackRevision[];
  pyq: ExamPackQuestion[];
  /** Extra complete PYQ-pattern sets rendered as their own interactive quizzes below the main PYQ pool. */
  pyqSets?: ExamPackPyqSet[];
}

const q = (
  qEn: string,
  qHi: string,
  options: string[],
  answer: number,
  subject: string,
  explainEn: string,
  explainHi: string,
): ExamPackQuestion => ({ qEn, qHi, options, answer, subject, explainEn, explainHi });

const n = (titleEn: string, titleHi: string, bulletsEn: string[], bulletsHi: string[]): ExamPackNote => ({
  titleEn,
  titleHi,
  bulletsEn,
  bulletsHi,
});

const r = (titleEn: string, titleHi: string, factEn: string, factHi: string): ExamPackRevision => ({
  titleEn,
  titleHi,
  factEn,
  factHi,
});

export const EXAM_TRACK_PACKS: ExamTrackPack[] = [
  // ---------------- ⭐ TOP LEVEL ----------------
  {
    trackId: 'navodaya_jnvst',
    level: 'top',
    titleEn: 'Navodaya JNVST',
    titleHi: 'नवोदय JNVST',
    patternEn:
      'Class 6: 80 questions, 100 marks, 2 hours — Mental Ability 40Q/50M, Arithmetic 20Q/25M, Language 20Q/25M. Class 9 lateral-entry pattern is different; always check the latest NVS bulletin.',
    patternHi:
      'कक्षा 6: 80 प्रश्न, 100 अंक, 2 घंटे — मानसिक योग्यता 40 प्रश्न/50 अंक, अंकगणित 20/25, भाषा 20/25। कक्षा 9 का पैटर्न अलग होता है; नवीनतम NVS बुलेटिन ज़रूर देखें।',
    testDurationMinutes: 120,
    notes: [
      n(
        'Mental Ability (biggest section)',
        'मानसिक योग्यता (सबसे बड़ा भाग)',
        [
          'Practice odd-one-out, series, pattern completion, mirror/water image and coding-decoding daily.',
          'For figure questions, eliminate options one by one instead of guessing first.',
          'Number/letter series usually follow +difference, ×n or square/cube patterns.',
          'Use the app Class 5–6 Maths reasoning practice alongside these notes.',
        ],
        [
          'रोज़ odd-one-out, series, pattern completion, mirror/water image और coding-decoding का अभ्यास करें।',
          'आकृति वाले प्रश्नों में पहले अनुमान न लगाएँ, विकल्प एक-एक करके हटाएँ।',
          'संख्या/अक्षर series आमतौर पर +अंतर, ×n या वर्ग/घन पैटर्न पर होते हैं।',
          'इन notes के साथ ऐप की कक्षा 5–6 गणित reasoning practice भी करें।',
        ],
      ),
      n(
        'Arithmetic',
        'अंकगणित',
        [
          'Master fractions, decimals, percentages, LCM-HCF, profit-loss and money calculations.',
          'Speed matters: learn tables up to 20 and squares up to 20 by heart.',
          'For perimeter/area/volume, write the formula first, then substitute values.',
          'Check units before marking the answer (cm, m, litre).',
        ],
        [
          'भिन्न, दशमलव, प्रतिशत, LCM-HCF, लाभ-हानि और पैसे की गणना पक्की करें।',
          'Speed ज़रूरी है: पहाड़े 20 तक और वर्ग 20 तक रट लें।',
          'Perimeter/area/volume में पहले सूत्र लिखें, फिर मान रखें।',
          'उत्तर चुनने से पहले unit (cm, m, litre) ज़रूर जाँचें।',
        ],
      ),
      n(
        'Language',
        'भाषा',
        [
          'Read the passage question first, then scan the passage for the answer line.',
          'Revise synonyms, antonyms, gender, plural, tense and one-word substitutions.',
          'Grammar questions are scoring — a daily 10-minute drill is enough.',
          'Attempt the paper in your school medium language section first if you are comfortable.',
        ],
        [
          'पहले प्रश्न पढ़ें, फिर passage में उत्तर वाली पंक्ति खोजें।',
          'पर्यायवाची, विलोम, लिंग, वचन, tense और one-word substitution दोहराएँ।',
          'Grammar के प्रश्न scoring होते हैं — रोज़ 10 मिनट practice काफी है।',
          'जिस भाषा में आप सहज हों, उसी section से paper शुरू करें।',
        ],
      ),
    ],
    revision: [
      r('Squares 1–20', 'वर्ग 1–20', 'Squares end in 0,1,4,5,6,9 — check the last digit first.', 'वर्गों का अंतिम अंक 0,1,4,5,6,9 होता है — पहले अंतिम अंक जाँचें।'),
      r('Fraction ↔ %', 'भिन्न ↔ %', '1/2 = 50%, 1/4 = 25%, 3/4 = 75%, 1/5 = 20%, 1/10 = 10%.', '1/2 = 50%, 1/4 = 25%, 3/4 = 75%, 1/5 = 20%, 1/10 = 10%।'),
      r('LCM trick', 'LCM ट्रिक', 'LCM × HCF = product of the two numbers.', 'LCM × HCF = दोनों संख्याओं का गुणनफल।'),
      r('Series check', 'Series जाँच', 'In series questions, write differences below the numbers first.', 'Series में संख्याओं के नीचे पहले अंतर लिखें।'),
      r('Odd one out', 'Odd one out', 'Find the one item that differs in kind, not just in looks.', 'वह वस्तु खोजें जो प्रकार में अलग है, सिर्फ़ दिखने में नहीं।'),
      r('Perimeter vs Area', 'Perimeter बनाम Area', 'Perimeter is the boundary length; area is the space inside.', 'Perimeter सीमा की लंबाई है; area अंदर का स्थान है।'),
    ],
    pyq: JNVST_SET_A,
    pyqSets: [
      {
        titleEn: 'JNVST Set B (complete paper)',
        titleHi: 'JNVST सेट B (पूरा प्रश्नपत्र)',
        noteEn: 'Full pattern: Mental Ability 40 + Arithmetic 20 + Language 20. Official model papers: navodaya.gov.in → JNVST → Sample Papers.',
        noteHi: 'पूरा पैटर्न: मानसिक योग्यता 40 + अंकगणित 20 + भाषा 20। आधिकारिक मॉडल पेपर: navodaya.gov.in → JNVST → Sample Papers।',
        questions: JNVST_SET_B,
      },
      {
        titleEn: 'JNVST Class 9 Lateral Entry (complete paper)',
        titleHi: 'JNVST कक्षा 9 लेटरल एंट्री (पूरा प्रश्नपत्र)',
        noteEn: 'Official LEST pattern: 100 questions / 100 marks / 2.5 h, Class-8 level — English 15, Hindi 15, Maths 35, General Science 35. Merit = Maths + Science + better language.',
        noteHi: 'आधिकारिक LEST पैटर्न: 100 प्रश्न / 100 अंक / 2.5 घंटे, कक्षा-8 स्तर — English 15, Hindi 15, Maths 35, General Science 35। मेरिट = Maths + Science + बेहतर भाषा।',
        questions: JNVST_SET_9,
      },
    ],
  },
  {
    trackId: 'sainik_school',
    level: 'top',
    titleEn: 'Sainik School (AISSEE)',
    titleHi: 'सैनिक स्कूल (AISSEE)',
    patternEn:
      'Admission to Class 6 and Class 9 through AISSEE (NTA). Papers cover Maths, Science/General Science, Intelligence/Language and reasoning at the previous-class level. Check the latest NTA bulletin for exact marks and age limits.',
    patternHi:
      'AISSEE (NTA) द्वारा कक्षा 6 और 9 में प्रवेश। पेपर में गणित, विज्ञान, इंटेलिजेंस/भाषा और reasoning पिछली कक्षा के स्तर पर आते हैं। सटीक अंक व आयु सीमा के लिए नवीनतम NTA बुलेटिन देखें।',
    testDurationMinutes: 10,
    notes: [
      n(
        'Mathematics',
        'गणित',
        [
          'Revise fractions, decimals, percentages, ratio, average and simple interest with speed drills.',
          'For Class 9: strengthen linear equations, lines/angles and profit-loss from NCERT Class 8.',
          'Write the formula and rough work — AISSEE has no negative-marking pressure like JEE, accuracy first.',
          'Memorise squares, cubes and tables; they save time in every paper.',
        ],
        [
          'भिन्न, दशमलव, प्रतिशत, अनुपात, औसत और साधारण ब्याज speed practice से पक्का करें।',
          'कक्षा 9 के लिए: NCERT कक्षा 8 के रैखिक समीकरण, रेखा/कोण और लाभ-हानि मज़बूत करें।',
          'सूत्र और rough work लिखें — सटीकता पहले, speed बाद में।',
          'वर्ग, घन और पहाड़े रट लें; हर पेपर में समय बचता है।',
        ],
      ),
      n(
        'Science',
        'विज्ञान',
        [
          'Class 6/8 level: living/non-living, states of matter, light, force and environment.',
          'Learn SI units with instruments: Newton–force, Joule–work, Thermometer–temperature.',
          'Diagrams: label the cell, leaf and water cycle correctly.',
          'One-line facts (formula of water, largest planet) are asked directly.',
        ],
        [
          'कक्षा 6/8 स्तर: सजीव/निर्जीव, पदार्थ की अवस्थाएँ, प्रकाश, बल और पर्यावरण।',
          'SI मात्रक उपकरणों सहित याद करें: Newton–बल, Joule–कार्य, Thermometer–तापमान।',
          'चित्रों में cell, पत्ती और जल चक्र की labeling सही करें।',
          'One-line facts (पानी का सूत्र, सबसे बड़ा ग्रह) सीधे पूछे जाते हैं।',
        ],
      ),
      n(
        'Intelligence & Language',
        'इंटेलिजेंस व भाषा',
        [
          'Series, coding-decoding, blood relations and seating arrangement practice daily.',
          'English: comprehension first, then grammar (tense, articles, prepositions).',
          'Hindi section: पर्यायवाची, विलोम, संधि और मुहावरे habitually revise.',
          'Attempt easy questions first; AISSEE merit is decided by small score differences.',
        ],
        [
          'रोज़ series, coding-decoding, रक्त संबंध और बैठक व्यवस्था का अभ्यास करें।',
          'English: पहले comprehension, फिर grammar (tense, articles, prepositions)।',
          'Hindi भाग: पर्यायवाची, विलोम, संधि और मुहावरे नियमित दोहराएँ।',
          'पहले आसान प्रश्न करें; AISSEE में छोटे अंतर से merit बनती है।',
        ],
      ),
    ],
    revision: [
      r('SI units', 'SI मात्रक', 'Force–Newton, Work–Joule, Power–Watt, Temperature–Kelvin/Celsius.', 'बल–Newton, कार्य–Joule, शक्ति–Watt, तापमान–Kelvin/Celsius।'),
      r('Squares', 'वर्ग', '12²=144, 15²=225, 20²=400, 25²=625.', '12²=144, 15²=225, 20²=400, 25²=625।'),
      r('Water formula', 'पानी का सूत्र', 'Chemical formula of water is H₂O.', 'पानी का रासायनिक सूत्र H₂O है।'),
      r('Angles', 'कोण', 'Complementary angles add to 90°; supplementary add to 180°.', 'पूरक कोणों का योग 90°; संपूरक कोणों का योग 180° होता है।'),
      r('Vocabulary', 'शब्दावली', 'Obscure = unclear; Rapid = fast; Ancient = old.', 'Obscure = अस्पष्ट; Rapid = तेज़; Ancient = प्राचीन।'),
      r('Planets order', 'ग्रहों का क्रम', 'Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus, Neptune.', 'Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus, Neptune।'),
    ],
    pyq: [
      q('Square root of 144 is:', '144 का वर्गमूल है:', ['14', '12', '16', '24'], 1, 'Maths', '12 × 12 = 144.', '12 × 12 = 144।'),
      q('HCF of 24 and 36 is:', '24 और 36 का HCF है:', ['6', '18', '12', '24'], 2, 'Maths', 'Common factors of 24 and 36: 1,2,3,4,6,12 — HCF is 12.', '24 और 36 के उभय गुणनखंड: 1,2,3,4,6,12 — HCF 12 है।'),
      q('Chemical formula of water is:', 'पानी का रासायनिक सूत्र है:', ['CO₂', 'O₂', 'H₂', 'H₂O'], 3, 'Science', 'Water is H₂O — two hydrogen atoms and one oxygen atom.', 'पानी H₂O है — दो हाइड्रोजन और एक ऑक्सीजन परमाणु।'),
      q('SI unit of force is:', 'बल का SI मात्रक है:', ['Joule', 'Newton', 'Watt', 'Pascal'], 1, 'Science', 'Force is measured in Newton (N).', 'बल Newton (N) में मापा जाता है।'),
      q('Largest planet in the Solar System is:', 'सौरमंडल का सबसे बड़ा ग्रह है:', ['Mars', 'Venus', 'Jupiter', 'Saturn'], 2, 'Science', 'Jupiter is the largest planet.', 'Jupiter सबसे बड़ा ग्रह है।'),
      q('The complementary angle of 35° is:', '35° का पूरक कोण है:', ['55°', '65°', '45°', '125°'], 0, 'Maths', 'Complementary angles sum to 90°: 90 − 35 = 55°.', 'पूरक कोणों का योग 90° होता है: 90 − 35 = 55°।'),
      q("Synonym of 'obscure' is:", "'obscure' का पर्यायवाची है:", ['Clear', 'Unclear', 'Bright', 'Simple'], 1, 'English', 'Obscure means unclear or hard to understand.', 'Obscure का अर्थ है अस्पष्ट।'),
      q('Odd one out: Triangle, Square, Rectangle, Circle', 'विषम चुनें: त्रिभुज, वर्ग, आयत, वृत्त', ['Triangle', 'Square', 'Rectangle', 'Circle'], 3, 'Intelligence', 'Circle has no straight sides; the rest are polygons.', 'वृत्त की कोई सीधी भुजा नहीं होती; बाकी बहुभुज हैं।'),
    ],
  },
  {
    trackId: 'rms_cet',
    level: 'top',
    titleEn: 'Rashtriya Military School (RMS CET)',
    titleHi: 'राष्ट्रीय मिलिट्री स्कूल (RMS CET)',
    patternEn:
      'RMS CET for Class 6: English 50, Intelligence 50, Maths 50, GK & Current Affairs 50 (+ interview). Class 9: Paper 1 English/Hindi/Social Science, Paper 2 Maths & Science (+ interview). Written test is at Class 5 (for VI) and Class 8 (for IX) level.',
    patternHi:
      'RMS CET कक्षा 6: English 50, Intelligence 50, Maths 50, GK 50 (+ interview)। कक्षा 9: Paper 1 English/Hindi/Social Science, Paper 2 Maths व Science (+ interview)। लिखित परीक्षा कक्षा 5 / कक्षा 8 स्तर की होती है।',
    testDurationMinutes: 10,
    notes: [
      n(
        'Intelligence Test',
        'इंटेलिजेंस टेस्ट',
        [
          'Daily practice: odd-one-out, cubes/squares series, coding, direction sense.',
          'Check whether the series is based on squares, cubes or differences before jumping.',
          'Blood-relation and seating questions: draw a quick diagram.',
          'Interview stage rewards confidence and spoken English/Hindi — practise speaking answers aloud.',
        ],
        [
          'रोज़ अभ्यास: odd-one-out, वर्ग/घन series, coding, दिशा ज्ञान।',
          'कूदने से पहले देखें कि series वर्ग, घन या अंतर पर आधारित है या नहीं।',
          'रक्त संबंध और बैठक प्रश्नों में छोटा diagram बनाएँ।',
          'Interview में आत्मविश्वास और बोलचाल महत्वपूर्ण है — उत्तर बोलकर अभ्यास करें।',
        ],
      ),
      n(
        'Mathematics',
        'गणित',
        [
          'Class 6: fractions, decimals, percentage, LCM-HCF, measurement and money at Class 5 level.',
          'Class 9: linear equations, squares/cubes, profit-loss, mensuration at Class 8 level.',
          'English (Class 6) is qualifying in nature — do not neglect grammar.',
          'Mental maths: 15% of 200-type questions should take under 10 seconds.',
        ],
        [
          'कक्षा 6: भिन्न, दशमलव, प्रतिशत, LCM-HCF, मापन और पैसे — कक्षा 5 स्तर पर।',
          'कक्षा 9: रैखिक समीकरण, वर्ग/घन, लाभ-हानि, क्षेत्रमिति — कक्षा 8 स्तर पर।',
          'English (कक्षा 6) qualifying प्रकृति का है — grammar न भूलें।',
          'Mental maths: 15% of 200 जैसे प्रश्न 10 सेकंड से कम में होने चाहिए।',
        ],
      ),
      n(
        'GK, Science & English',
        'GK, विज्ञान व English',
        [
          'Capitals, currencies, firsts in India and current-affairs one-liners.',
          'Science: photosynthesis, units, states of matter, simple machines.',
          'Class 9 Social Science: map work and NCERT Class 8 history/civics facts.',
          'Read one GK page daily instead of cramming the night before.',
        ],
        [
          'राजधानियाँ, मुद्राएँ, भारत में प्रथम और current-affairs one-liners।',
          'विज्ञान: प्रकाश संश्लेषण, मात्रक, पदार्थ की अवस्थाएँ, सरल मशीनें।',
          'कक्षा 9 Social Science: map work और NCERT कक्षा 8 इतिहास/नागरिक तथ्य।',
          'आख़िरी रात रटने की बजाय रोज़ एक GK पेज पढ़ें।',
        ],
      ),
    ],
    revision: [
      r('Cubes', 'घन', '2³=8, 3³=27, 4³=64, 5³=125 — 100 is not a cube.', '2³=8, 3³=27, 4³=64, 5³=125 — 100 घन नहीं है।'),
      r('Decimals', 'दशमलव', '7/8 = 0.875 because 7 ÷ 8 = 0.875.', '7/8 = 0.875 क्योंकि 7 ÷ 8 = 0.875।'),
      r('Prime numbers', 'अभाज्य संख्याएँ', 'Prime after 29 is 31; prime after 50 is 53.', '29 के बाद अभाज्य 31 है; 50 के बाद 53।'),
      r('Capitals', 'राजधानियाँ', 'Japan–Tokyo, Canada–Ottawa, Australia–Canberra.', 'Japan–Tokyo, Canada–Ottawa, Australia–Canberra।'),
      r('Photosynthesis', 'प्रकाश संश्लेषण', 'Plants make food using sunlight, water and CO₂.', 'पौधे सूर्य के प्रकाश, पानी और CO₂ से भोजन बनाते हैं।'),
      r('Antonyms', 'विलोम शब्द', 'Ancient ↔ Modern, Permanent ↔ Temporary.', 'Ancient ↔ Modern, Permanent ↔ Temporary।'),
    ],
    pyq: [
      q('Odd one out: 8, 27, 64, 100', 'विषम चुनें: 8, 27, 64, 100', ['8', '27', '64', '100'], 3, 'Intelligence', '8, 27, 64 are cubes (2³, 3³, 4³); 100 is not.', '8, 27, 64 घन हैं (2³, 3³, 4³); 100 नहीं है।'),
      q('15% of 200 is:', '200 का 15% है:', ['25', '30', '35', '40'], 1, 'Maths', '200 × 15/100 = 30.', '200 × 15/100 = 30।'),
      q('Capital of Japan is:', 'Japan की राजधानी है:', ['Seoul', 'Beijing', 'Tokyo', 'Bangkok'], 2, 'GK', 'Tokyo is the capital of Japan.', 'Tokyo Japan की राजधानी है।'),
      q('Plants make food by which process?', 'पौधे किस प्रक्रिया से भोजन बनाते हैं?', ['Respiration', 'Photosynthesis', 'Digestion', 'Evaporation'], 1, 'Science', 'Photosynthesis converts sunlight, water and CO₂ into food.', 'प्रकाश संश्लेषण सूर्य प्रकाश, पानी और CO₂ को भोजन में बदलता है।'),
      q('7/8 as a decimal is:', '7/8 दशमलव में है:', ['0.78', '0.87', '0.875', '0.8'], 2, 'Maths', '7 ÷ 8 = 0.875.', '7 ÷ 8 = 0.875।'),
      q("Antonym of 'ancient' is:", "'ancient' का विलोम है:", ['Old', 'Modern', 'Antique', 'Early'], 1, 'English', 'Ancient means old; its opposite is modern.', 'Ancient का अर्थ प्राचीन; विलोम modern है।'),
      q('First prime number after 29 is:', '29 के बाद पहली अभाज्य संख्या है:', ['30', '31', '37', '39'], 1, 'Maths', '30 is even, 31 is prime.', '30 सम है, 31 अभाज्य है।'),
      q('SI unit of area is:', 'क्षेत्रफल का SI मात्रक है:', ['Metre', 'Square metre', 'Kilogram', 'Second'], 1, 'Science', 'Area is measured in square metre (m²).', 'क्षेत्रफल वर्ग मीटर (m²) में मापा जाता है।'),
    ],
  },
  {
    trackId: 'nmms_scholarship',
    level: 'top',
    titleEn: 'NMMS Scholarship',
    titleHi: 'NMMS छात्रवृत्ति',
    patternEn:
      'Class 8 students of Govt/Govt-aided/local-body schools (family income up to ₹3.5 lakh, 55%+ in Class 7). Two papers: MAT (Mental Ability) and SAT (Maths & Science based on Class 7–8). Selected students get ₹12,000/year from Class 9 to 12. Syllabus is state-conducted.',
    patternHi:
      'कक्षा 8 के Govt/Govt-aided/local-body स्कूल के छात्र (पारिवारिक आय ₹3.5 लाख तक, कक्षा 7 में 55%+)। दो पेपर: MAT (मानसिक योग्यता) और SAT (कक्षा 7–8 गणित व विज्ञान)। चयनित छात्रों को कक्षा 9–12 तक ₹12,000/साल मिलता है।',
    testDurationMinutes: 10,
    notes: [
      n(
        'MAT — Mental Ability',
        'MAT — मानसिक योग्यता',
        [
          'Practice analogy, classification, series, coding and blood relations with a timer.',
          'MAT carries equal importance to SAT — do not prepare only Science/Maths.',
          'For coding questions, write A=1, B=2 … positions quickly on rough sheet.',
          'State NMMS papers follow the NTSE-style MAT/SAT pattern — use old papers for format.',
        ],
        [
          'analogy, classification, series, coding और रक्त संबंध का timer के साथ अभ्यास करें।',
          'MAT का महत्व SAT जितना ही है — सिर्फ़ Science/Maths न पढ़ें।',
          'Coding प्रश्नों में rough sheet पर A=1, B=2 … स्थितियाँ जल्दी लिखें।',
          'राज्य NMMS पेपर NTSE-style MAT/SAT पैटर्न पर होते हैं — format के लिए पुराने पेपर देखें।',
        ],
      ),
      n(
        'SAT — Maths',
        'SAT — गणित',
        [
          'Revise Class 7–8: rational numbers, linear equations, percentage, profit-loss, triangles.',
          'Speed techniques: unit digit, squares/cubes and percentage equivalents memorised.',
          'Work on word problems slowly — NMMS maths questions are usually one-step.',
          'Use the app Class 8 Maths notes and practice bank for drills.',
        ],
        [
          'कक्षा 7–8 दोहराएँ: परिमेय संख्याएँ, रैखिक समीकरण, प्रतिशत, लाभ-हानि, त्रिभुज।',
          'Speed तकनीक: इकाई अंक, वर्ग/घन और प्रतिशत समतुल्य रट लें।',
          'शब्द प्रश्नों पर धीरे काम करें — NMMS गणित प्रश्न आमतौर पर एक चरण के होते हैं।',
          'ऐप के कक्षा 8 Maths notes और practice bank से अभ्यास करें।',
        ],
      ),
      n(
        'SAT — Science & SST',
        'SAT — विज्ञान व सामाजिक',
        [
          'Science: light, force, friction, sound, cell and nutrition at Class 7–8 level.',
          'SST: Indian Constitution basics, maps, resources and freedom movement one-liners.',
          'pH scale, units and simple instruments are repeatedly asked.',
          'Eligibility documents (income certificate, Class 7 marks) keep ready before the form.',
        ],
        [
          'विज्ञान: प्रकाश, बल, घर्षण, ध्वनि, कोशिका और पोषण — कक्षा 7–8 स्तर पर।',
          'SST: संविधान की मूल बातें, मानचित्र, संसाधन और स्वतंत्रता आंदोलन के तथ्य।',
          'pH scale, मात्रक और साधारण उपकरण बार-बार पूछे जाते हैं।',
          'form से पहले eligibility दस्तावेज़ (आय प्रमाण-पत्र, कक्षा 7 अंक) तैयार रखें।',
        ],
      ),
    ],
    revision: [
      r('Coding A=1', 'Coding A=1', 'DOG = 4+15+7 = 26 in the A=1,Z=26 code.', 'DOG = 4+15+7 = 26 (A=1, Z=26 code में)।'),
      r('Speed', 'चाल', 'Speed = Distance ÷ Time. 60 km in 1.5 h = 40 km/h.', 'चाल = दूरी ÷ समय। 60 km / 1.5 h = 40 km/h।'),
      r('pH scale', 'pH पैमाना', 'pH < 7 acidic, pH = 7 neutral, pH > 7 basic.', 'pH < 7 अम्लीय, pH = 7 उदासीन, pH > 7 क्षारीय।'),
      r('Light year', 'प्रकाश वर्ष', 'Light year measures distance, not time.', 'प्रकाश वर्ष दूरी मापता है, समय नहीं।'),
      r('Discount', 'छूट', '20% off ₹500 → pay ₹400 (discount ₹100).', '₹500 पर 20% छूट → ₹400 दें (छूट ₹100)।'),
      r('Median', 'माध्यिका', 'Median of 3,5,7,9,11 (sorted) is the middle value 7.', '3,5,7,9,11 (क्रमित) की माध्यिका बीच का मान 7 है।'),
    ],
    pyq: [
      q("In code A=1, B=2, …, code of 'DOG' is:", "A=1, B=2,… code में 'DOG' का code है:", ['24', '26', '28', '30'], 1, 'MAT', 'D=4, O=15, G=7 → 4+15+7 = 26.', 'D=4, O=15, G=7 → 4+15+7 = 26।'),
      q('A bus covers 60 km in 1.5 hours. Its speed is:', 'बस 60 km दूरी 1.5 घंटे में तय करती है। चाल है:', ['30 km/h', '45 km/h', '40 km/h', '90 km/h'], 2, 'SAT Maths', 'Speed = 60 ÷ 1.5 = 40 km/h.', 'चाल = 60 ÷ 1.5 = 40 km/h।'),
      q('A solution with pH less than 7 is:', 'pH मान 7 से कम वाला विलयन है:', ['Basic', 'Neutral', 'Acidic', 'Pure water'], 2, 'SAT Science', 'pH < 7 means acidic.', 'pH < 7 का अर्थ अम्लीय है।'),
      q('Light year is a unit of:', 'प्रकाश वर्ष किसका मात्रक है?', ['Time', 'Distance', 'Speed', 'Brightness'], 1, 'SAT Science', 'Light year = distance light travels in one year.', 'प्रकाश वर्ष = एक वर्ष में प्रकाश द्वारा तय दूरी।'),
      q('Price after 20% discount on ₹500 is:', '₹500 पर 20% छूट के बाद कीमत है:', ['₹350', '₹400', '₹450', '₹300'], 1, 'SAT Maths', 'Discount = ₹100, so price = ₹400.', 'छूट = ₹100, इसलिए कीमत = ₹400।'),
      q('SI unit of electric current is:', 'विद्युत धारा का SI मात्रक है:', ['Volt', 'Ohm', 'Ampere', 'Watt'], 2, 'SAT Science', 'Current is measured in Ampere (A).', 'धारा Ampere (A) में मापी जाती है।'),
      q('First President of India was:', 'भारत के प्रथम राष्ट्रपति थे:', ['Jawaharlal Nehru', 'Dr. Rajendra Prasad', 'Sardar Patel', 'Subhas Chandra Bose'], 1, 'SAT SST', 'Dr. Rajendra Prasad became the first President in 1950.', 'Dr. राजेंद्र प्रसाद 1950 में प्रथम राष्ट्रपति बने।'),
      q('Median of 3, 5, 9, 11, 7 is:', '3, 5, 9, 11, 7 की माध्यिका है:', ['9', '5', '7', '11'], 2, 'SAT Maths', 'Sorted: 3,5,7,9,11 — middle value is 7.', 'क्रमित: 3,5,7,9,11 — बीच का मान 7 है।'),
    ],
  },
  {
    trackId: 'junior_olympiads',
    level: 'top',
    titleEn: 'NSEJS → IJSO (Junior Science Olympiad)',
    titleHi: 'NSEJS → IJSO (जूनियर साइंस ओलंपियाड)',
    patternEn:
      'NSEJS by IAPT for Class 8, 9, 10 (age window applies each cycle; syllabus at CBSE Class 10 level — Physics, Chemistry, Biology with Maths as tool). Top scorers go to INJSO, then IJSO. This is different from private SOF NSO.',
    patternHi:
      'NSEJS (IAPT) कक्षा 8, 9, 10 के लिए (आयु सीमा हर cycle में लागू होती है; syllabus CBSE कक्षा 10 स्तर — Physics, Chemistry, Biology, Maths सहायक)। Top scorer INJSO → IJSO तक जाते हैं। यह private SOF NSO से अलग है।',
    testDurationMinutes: 15,
    notes: [
      n(
        'Physics — Class 10 concepts, olympiad depth',
        'Physics — कक्षा 10 अवधारणाएँ, olympiad गहराई',
        [
          'Light (lens/mirror), electricity (Ohm law, circuits) and magnetism are the core.',
          'Olympiad questions twist textbook facts into 2-step reasoning — practise derivations.',
          'Units and formulas: V=IR, P=VI, lens formula practice daily.',
          'Use app Class 10 Physics notes, then attempt numericals without seeing solutions.',
        ],
        [
          'प्रकाश (lens/mirror), विद्युत (Ohm नियम, परिपथ) और चुंबकत्व मुख्य भाग हैं।',
          'Olympiad प्रश्न textbook तथ्यों को 2-चरण reasoning में बदलते हैं — derivation अभ्यास करें।',
          'मात्रक व सूत्र: V=IR, P=VI, lens सूत्र रोज़ अभ्यास करें।',
          'ऐप के कक्षा 10 Physics notes पढ़ें, फिर बिना solution देखे numericals करें।',
        ],
      ),
      n(
        'Chemistry',
        'रसायन विज्ञान',
        [
          'Acids-bases-salts, metals/non-metals and carbon compounds at Class 10 level.',
          'pH, reactivity series and balanced equations are favourite olympiad areas.',
          'Learn metal activity order: K Na Ca Mg Al Zn Fe Cu Ag Au.',
          'Every equation must be balanced — count atoms on both sides.',
        ],
        [
          'अम्ल-क्षार-लवण, धातु/अधातु और कार्बन यौगिक — कक्षा 10 स्तर पर।',
          'pH, क्रियाशीलता श्रेणी और संतुलित समीकरण olympiad के पसंदीदा क्षेत्र हैं।',
          'धातु क्रियाशीलता क्रम याद करें: K Na Ca Mg Al Zn Fe Cu Ag Au।',
          'हर समीकरण संतुलित हो — दोनों तरफ परमाणु गिनें।',
        ],
      ),
      n(
        'Biology + Maths tool',
        'जीव विज्ञान + गणित सहायक',
        [
          'Cell, life processes, heredity basics and ecosystem at Class 10 level.',
          'DNA double helix (Watson & Crick) and Mendel experiments are high-value facts.',
          'Maths needed: ratio, percentage, graphs and simple algebra — not Class 11 maths.',
          'Read questions twice: NSEJS options often differ by one word (only/except).',
        ],
        [
          'कोशिका, जीवन प्रक्रियाएँ, आनुवंशिकी की मूल बातें और पारिस्थितिकी — कक्षा 10 स्तर पर।',
          'DNA double helix (Watson व Crick) और Mendel प्रयोग high-value तथ्य हैं।',
          'गणित आवश्यकता: अनुपात, प्रतिशत, ग्राफ़ और साधारण बीजगणित — कक्षा 11 का गणित नहीं।',
          'प्रश्न दो बार पढ़ें: NSEJS विकल्प अक्सर एक शब्द (only/except) से बदलते हैं।',
        ],
      ),
    ],
    revision: [
      r('Ohm law', 'Ohm नियम', 'V = IR. 12 V across 6 Ω gives 2 A current.', 'V = IR। 6 Ω पर 12 V से 2 A धारा मिलती है।'),
      r('Power', 'शक्ति', 'Power = Work ÷ Time. 100 J in 20 s = 5 W.', 'शक्ति = कार्य ÷ समय। 100 J / 20 s = 5 W।'),
      r('pH of dilute HCl', 'तनु HCl का pH', '0.01 M HCl has pH = 2.', '0.01 M HCl का pH = 2 होता है।'),
      r('Litmus test', 'Litmus परीक्षण', 'Acid turns blue litmus red; base turns red litmus blue.', 'अम्ल नीले litmus को लाल करता है; क्षार लाल को नीला।'),
      r('DNA model', 'DNA मॉडल', 'Watson & Crick proposed the double-helix model of DNA.', 'Watson व Crick ने DNA का double-helix मॉडल दिया।'),
      r('Photosynthesis site', 'प्रकाश संश्लेषण स्थान', 'Photosynthesis takes place in chloroplasts.', 'प्रकाश संश्लेषण chloroplast में होता है।'),
    ],
    pyq: [
      q('An object is placed at the focus of a convex lens. The image is formed:', 'उत्तल लेंस के focus पर वस्तु रखी है। प्रतिबिंब बनेगा:', ['At the focus', 'At infinity', 'Halfway between', 'At the same point'], 1, 'Physics', 'Rays become parallel, so the image is at infinity.', 'किरणें समांतर हो जाती हैं, इसलिए प्रतिबिंब अनंत पर बनता है।'),
      q('Current through a 6 Ω resistor connected to 12 V battery is:', '12 V बैटरी से जुड़े 6 Ω प्रतिरोधक में धारा है:', ['1 A', '2 A', '3 A', '6 A'], 1, 'Physics', 'I = V/R = 12/6 = 2 A.', 'I = V/R = 12/6 = 2 A।'),
      q('pH of 0.01 M HCl solution is approximately:', '0.01 M HCl विलयन का pH लगभग है:', ['1', '4', '2', '13'], 2, 'Chemistry', 'pH = −log(0.01) = 2.', 'pH = −log(0.01) = 2।'),
      q('Which metal reacts vigorously with cold water?', 'ठंडे पानी से तेज़ अभिक्रिया कौन-सी धातु करती है?', ['Copper', 'Iron', 'Sodium', 'Gold'], 2, 'Chemistry', 'Sodium reacts vigorously with cold water.', 'Sodium ठंडे पानी से तेज़ अभिक्रिया करता है।'),
      q('100 J of work done in 20 s. Power is:', '20 s में 100 J कार्य हुआ। शक्ति है:', ['2 W', '5 W', '20 W', '100 W'], 1, 'Physics', 'Power = 100/20 = 5 W.', 'शक्ति = 100/20 = 5 W।'),
      q('DNA structure is described as a:', 'DNA संरचना को कहा जाता है:', ['Single helix', 'Double helix', 'Triple helix', 'Flat sheet'], 1, 'Biology', 'Watson & Crick described DNA as a double helix.', 'Watson व Crick ने DNA को double helix बताया।'),
      q('Acid turns blue litmus:', 'अम्ल नीले litmus को करता है:', ['No change', 'Turns red', 'Turns green', 'Turns yellow'], 1, 'Chemistry', 'Acids turn blue litmus red.', 'अम्ल नीले litmus को लाल कर देते हैं।'),
      q('Photosynthesis takes place in:', 'प्रकाश संश्लेषण कहाँ होता है?', ['Mitochondria', 'Nucleus', 'Chloroplast', 'Ribosome'], 2, 'Biology', 'Chloroplasts contain chlorophyll and carry out photosynthesis.', 'Chloroplast में chlorophyll होता है और वही प्रकाश संश्लेषण करता है।'),
    ],
  },
  {
    trackId: 'ioqm_imo',
    level: 'top',
    titleEn: 'IOQM → INMO (Maths Olympiad)',
    titleHi: 'IOQM → INMO (गणित ओलंपियाड)',
    patternEn:
      'IOQM is open to Class 8–12 students (with age/DOB window each cycle). It is the first stage of the Maths Olympiad pathway: IOQM → RMO → INMO → IMO/EGMO/APMO camps. Questions test reasoning and proof-style thinking, not school-board formulas.',
    patternHi:
      'IOQM कक्षा 8–12 के छात्रों के लिए है (हर cycle में आयु/DOB सीमा लागू)। यह Maths Olympiad pathway का पहला चरण है: IOQM → RMO → INMO → IMO/EGMO/APMO camps। प्रश्न reasoning और proof-शैली की सोच परखते हैं, board सूत्रों पर नहीं।',
    testDurationMinutes: 15,
    notes: [
      n(
        'Number theory essentials',
        'संख्या सिद्धांत मूल बातें',
        [
          'Primes, divisibility, GCD/LCM and remainders — the backbone of IOQM.',
          'Trailing zeros in n! = count of factors of 5 (Legendre idea at beginner level).',
          'Modular arithmetic: only the remainder matters; reduce big powers first.',
          'Practice previous IOQM/PRMO style questions with full reasoning, not options guessing.',
        ],
        [
          'अभाज्य, विभाज्यता, GCD/LCM और शेषफल — IOQM की रीढ़ हैं।',
          'n! में trailing zeros = 5 के गुणनखंडों की संख्या (शुरुआती स्तर पर Legendre विचार)।',
          'Modular अंकगणित: सिर्फ़ शेषफल मायने रखता है; बड़ी घातों को पहले घटाएँ।',
          'पुराने IOQM/PRMO-शैली प्रश्न पूर्ण reasoning के साथ हल करें, विकल्प-अनुमान नहीं।',
        ],
      ),
      n(
        'Algebra & series thinking',
        'बीजगणित व series सोच',
        [
          'Sum of first n naturals = n(n+1)/2 — derive it, do not just memorise.',
          'Powers of 2, squares and cubes up to 20 should be instant recall.',
          'Symmetry and pairing tricks solve most summation questions quickly.',
          'When stuck, try small cases (n=1,2,3) and look for the pattern.',
        ],
        [
          'प्रथम n प्राकृत संख्याओं का योग = n(n+1)/2 — रटें नहीं, derive करें।',
          '2 की घातें, वर्ग और घन 20 तक तुरंत याद होने चाहिए।',
          'समरूपता और pairing ट्रिक अधिकांश योग प्रश्न जल्दी हल करती है।',
          'अटकने पर छोटे case (n=1,2,3) आज़माएँ और पैटर्न खोजें।',
        ],
      ),
      n(
        'Geometry & contest habits',
        'ज्यामिति व contest आदतें',
        [
          'Triangle angle sum 180° and basic congruence/similarity ideas are enough to start.',
          'Draw the figure roughly before calculating — olympiad geometry is visual.',
          'Never rush: IOQM ranking is relative; a few correct hard questions beat many rushed ones.',
          'Keep a mistake notebook: record why each wrong attempt failed.',
        ],
        [
          'त्रिभुज कोण योग 180° और congruence/similarity की मूल समझ शुरुआत के लिए काफी है।',
          'गणना से पहले आकृति रफ़ से बनाएँ — olympiad ज्यामिति दृश्य होती है।',
          'जल्दी न करें: IOQM ranking सापेक्ष है; कुछ कठिन सही प्रश्न कई जल्दबाज़ी वाले प्रश्नों से बेहतर हैं।',
          'गलती notebook रखें: हर गलत प्रयास क्यों असफल हुआ, लिखें।',
        ],
      ),
    ],
    revision: [
      r('Sum 1..n', 'योग 1..n', '1+2+…+n = n(n+1)/2. For n=100, sum = 5050.', '1+2+…+n = n(n+1)/2। n=100 पर योग = 5050।'),
      r('Trailing zeros', 'Trailing zeros', 'Zeros in 10! = floor(10/5) = 2.', '10! में zeros = floor(10/5) = 2।'),
      r('Powers of 2', '2 की घातें', '2^10 = 1024 — a number every olympiad student must know.', '2^10 = 1024 — हर olympiad छात्र को यह जानना चाहिए।'),
      r('Remainders', 'शेषफल', '17² = 289, and 289 mod 5 = 4.', '17² = 289, और 289 mod 5 = 4।'),
      r('GCD', 'GCD/HCF', 'GCD(48,180) = 12 by Euclid division.', 'GCD(48,180) = 12 (Euclid division से)।'),
      r('Triangle angles', 'त्रिभुज कोण', 'Angles of a triangle always add up to 180°.', 'त्रिभुज के कोणों का योग हमेशा 180° होता है।'),
    ],
    pyq: [
      q('Sum of first 10 natural numbers is:', 'पहली 10 प्राकृत संख्याओं का योग है:', ['45', '50', '55', '60'], 2, 'Algebra', '10×11/2 = 55.', '10×11/2 = 55।'),
      q('Number of trailing zeros in 10! is:', '10! में trailing zeros की संख्या है:', ['1', '2', '3', '5'], 1, 'Number Theory', 'Zeros = factors of 5 in 10! = 2.', 'Zeros = 10! में 5 के गुणनखंड = 2।'),
      q('Value of 2^10 is:', '2^10 का मान है:', ['512', '1000', '1024', '2048'], 2, 'Number Theory', '2^10 = 1024.', '2^10 = 1024।'),
      q('Sum of first 100 natural numbers is:', 'पहली 100 प्राकृत संख्याओं का योग है:', ['5000', '5050', '5100', '10000'], 1, 'Algebra', '100×101/2 = 5050.', '100×101/2 = 5050।'),
      q('GCD of 48 and 180 is:', '48 और 180 का GCD है:', ['6', '12', '18', '24'], 1, 'Number Theory', '180 = 48×3+36; 48=36+12; 36=12×3 → GCD 12.', '180 = 48×3+36; 48=36+12; 36=12×3 → GCD 12।'),
      q('Remainder when 17² is divided by 5 is:', '17² को 5 से भाग देने पर शेषफल है:', ['1', '2', '3', '4'], 3, 'Number Theory', '17²=289; 289 = 5×57+4, remainder 4.', '17²=289; 289 = 5×57+4, शेषफल 4।'),
      q('Two angles of a triangle are 90° and 45°. The third angle is:', 'त्रिभुज के दो कोण 90° और 45° हैं। तीसरा कोण है:', ['35°', '45°', '55°', '90°'], 1, 'Geometry', '180 − 90 − 45 = 45°.', '180 − 90 − 45 = 45°।'),
      q('Smallest prime number greater than 50 is:', '50 से बड़ी सबसे छोटी अभाज्य संख्या है:', ['51', '52', '53', '59'], 2, 'Number Theory', '51=3×17, 52 even, 53 is prime.', '51=3×17, 52 सम है, 53 अभाज्य है।'),
    ],
  },

  // ---------------- FOUNDATION / STATE / SCHOOL ----------------
  {
    trackId: 'simultala',
    level: 'foundation',
    titleEn: 'Simultala (Bihar)',
    titleHi: 'सिमुलतला (बिहार)',
    patternEn:
      'Entrance for admission to Simultala Awasiya Vidyalaya (Class 6 level, Bihar). Paper broadly tests Maths, Science, English/Hindi language and mental ability/GK at Class 5 level. Check the latest Bihar School Examination Board notice for dates and pattern.',
    patternHi:
      'सिमुलतला आवासीय विद्यालय (कक्षा 6, बिहार) में प्रवेश हेतु entrance। पेपर में मुख्यतः गणित, विज्ञान, English/Hindi भाषा और मानसिक योग्यता/GK कक्षा 5 स्तर पर आते हैं। तिथियों व पैटर्न हेतु नवीनतम BSEB सूचना देखें।',
    testDurationMinutes: 10,
    notes: [
      n(
        'Maths at Class 5 level',
        'कक्षा 5 स्तर का गणित',
        [
          'Number system, fractions/decimals, LCM-HCF, perimeter-area and money.',
          'Word problems: read twice, underline numbers, then calculate.',
          'Tables up to 20 and squares up to 15 for speed.',
          'App Class 6 Maths notes cover the base needed for this entrance.',
        ],
        [
          'संख्या प्रणाली, भिन्न/दशमलव, LCM-HCF, perimeter-area और पैसे।',
          'शब्द प्रश्न: दो बार पढ़ें, संख्याएँ underline करें, फिर गणना करें।',
          'पहाड़े 20 तक और वर्ग 15 तक speed के लिए।',
          'ऐप के कक्षा 6 Maths notes इस entrance के लिए आधार देते हैं।',
        ],
      ),
      n(
        'Science & GK',
        'विज्ञान व GK',
        [
          'Living beings, plants (chlorophyll), water cycle and simple machines.',
          'Earth facts: Moon is the only natural satellite; Earth is the third planet.',
          'Instruments and units one-liners are scoring.',
          'Bihar GK: districts, rivers (Ganga, Kosi) and freedom fighters from state books.',
        ],
        [
          'सजीव, पौधे (chlorophyll), जल चक्र और सरल मशीनें।',
          'पृथ्वी तथ्य: Moon एकमात्र प्राकृतिक उपग्रह है; Earth तीसरा ग्रह है।',
          'उपकरण व मात्रक one-liners scoring होते हैं।',
          'बिहार GK: ज़िले, नदियाँ (गंगा, कोसी) और राज्य पुस्तकों के स्वतंत्रता सेनानी।',
        ],
      ),
      n(
        'Language & Accuracy',
        'भाषा व सटीकता',
        [
          'Hindi: पर्यायवाची, विलोम, मुहावरे, संज्ञा/सर्वनाम पहचान।',
          'English: plural forms (child→children), tense and comprehension.',
          'Practice OMR bubbling at home — filled circles must be complete and dark.',
          'Attempt 100% questions; there is usually no heavy negative marking stress.',
        ],
        [
          'Hindi: पर्यायवाची, विलोम, मुहावरे, संज्ञा/सर्वनाम पहचान।',
          'English: बहुवचन (child→children), tense और comprehension।',
          'घर पर OMR भरने का अभ्यास करें — गोले पूरी तरह काले होने चाहिए।',
          'सभी प्रश्न प्रयास करें; आमतौर पर भारी negative marking का दबाव नहीं होता।',
        ],
      ),
    ],
    revision: [
      r('Largest 3-digit', 'सबसे बड़ी 3-अंकीय', '999 is the largest 3-digit natural number.', '999 सबसे बड़ी 3-अंकीय प्राकृत संख्या है।'),
      r('Decimal to fraction', 'दशमलव से भिन्न', '0.5 = 1/2, 0.25 = 1/4, 0.75 = 3/4.', '0.5 = 1/2, 0.25 = 1/4, 0.75 = 3/4।'),
      r('Chlorophyll', 'Chlorophyll', 'Green pigment in leaves is chlorophyll.', 'पत्तियों का हरा वर्णक chlorophyll है।'),
      r('Plurals', 'बहुवचन', 'Child → Children; Mouse → Mice; Man → Men.', 'Child → Children; Mouse → Mice; Man → Men।'),
      r('Moon', 'चन्द्रमा', 'Moon is Earth’s only natural satellite.', 'Moon पृथ्वी का एकमात्र प्राकृतिक उपग्रह है।'),
      r('Area', 'क्षेत्रफल', 'Area of rectangle = length × breadth (8×5=40).', 'आयत का क्षेत्रफल = लंबाई × चौड़ाई (8×5=40)।'),
    ],
    pyq: [
      q('Largest 3-digit natural number is:', 'सबसे बड़ी 3-अंकीय प्राकृत संख्या है:', ['999', '900', '1000', '990'], 0, 'Maths', '999 is just below 1000.', '1000 से ठीक नीचे 999 है।'),
      q('0.5 as a fraction is:', '0.5 भिन्न में है:', ['1/4', '1/2', '2/3', '3/4'], 1, 'Maths', '0.5 = 5/10 = 1/2.', '0.5 = 5/10 = 1/2।'),
      q('Green pigment in leaves is:', 'पत्तियों का हरा वर्णक है:', ['Chlorophyll', 'Haemoglobin', 'Melanin', 'Carotene'], 0, 'Science', 'Chlorophyll gives leaves their green colour.', 'Chlorophyll पत्तियों को हरा रंग देता है।'),
      q('Odd one out: Iron, Copper, Aluminium, Wood', 'विषम चुनें: लोहा, ताँबा, एल्यूमीनियम, लकड़ी', ['Iron', 'Copper', 'Aluminium', 'Wood'], 3, 'Science', 'Wood is not a metal; the rest are metals.', 'लकड़ी धातु नहीं है; बाकी धातुएँ हैं।'),
      q('Area of a rectangle 8 units × 5 units is:', '8 इकाई × 5 इकाई आयत का क्षेत्रफल है:', ['13 sq units', '40 sq units', '26 sq units', '48 sq units'], 1, 'Maths', 'Area = 8 × 5 = 40 sq units.', 'क्षेत्रफल = 8 × 5 = 40 वर्ग इकाई।'),
      q('Plural of "child" is:', '"child" का बहुवचन है:', ['Childs', 'Childes', 'Children', 'Childrens'], 2, 'English', 'Child → Children (special plural).', 'Child → Children (विशेष बहुवचन)।'),
      q('Next number: 5, 10, 20, 40, ?', 'अगली संख्या: 5, 10, 20, 40, ?', ['60', '50', '80', '100'], 2, 'Mental Ability', 'Each number doubles: 40×2 = 80.', 'हर संख्या दोगुनी होती है: 40×2 = 80।'),
      q('Natural satellite of Earth is:', 'पृथ्वी का प्राकृतिक उपग्रह है:', ['Sun', 'Moon', 'Mars', 'Venus'], 1, 'Science', 'The Moon is Earth’s only natural satellite.', 'Moon पृथ्वी का एकमात्र प्राकृतिक उपग्रह है।'),
    ],
  },
  {
    trackId: 'amu_entrance',
    level: 'foundation',
    titleEn: 'AMU Entrance',
    titleHi: 'AMU प्रवेश परीक्षा',
    patternEn:
      'AMU school entrance for Class 6, 9 and 11 (separate papers per class). Generally English/Urdu/Hindi language, Maths, Science and GK/reasoning at the previous-class level. Always follow the latest AMU admission bulletin for syllabus and dates.',
    patternHi:
      'AMU school entrance कक्षा 6, 9 और 11 के लिए (हर कक्षा का अलग पेपर)। सामान्यतः English/Urdu/Hindi भाषा, गणित, विज्ञान और GK/reasoning पिछली कक्षा के स्तर पर। syllabus व तिथियों हेतु नवीनतम AMU admission bulletin देखें।',
    testDurationMinutes: 10,
    notes: [
      n(
        'Language (English/Urdu/Hindi)',
        'भाषा (English/Urdu/Hindi)',
        [
          'Grammar drills: tense, articles, prepositions, voice and narration basics.',
          'Vocabulary: synonyms/antonyms and one-word substitutions are scoring.',
          'Urdu/Hindi medium candidates: revise कठिन शब्द and मुहावरे list.',
          'Comprehension passage: answer only from the passage, do not use outside knowledge.',
        ],
        [
          'Grammar अभ्यास: tense, articles, prepositions, voice और narration की मूल बातें।',
          'शब्दावली: पर्यायवाची/विलोम और one-word substitution scoring होते हैं।',
          'Urdu/Hindi माध्यम छात्र: कठिन शब्द और मुहावरे सूची दोहराएँ।',
          'Comprehension passage: उत्तर केवल passage से दें, बाहरी ज्ञान न लगाएँ।',
        ],
      ),
      n(
        'Maths & Science',
        'गणित व विज्ञान',
        [
          'Percentages, profit-loss, averages and basic algebra at previous-class level.',
          'Science one-liners: vitamins, acids, instruments and SI units.',
          'Chemical names/formulas: H₂SO₄ sulphuric acid, H₂O water.',
          'Use app Class 6–9 Maths/Science notes for topic revision.',
        ],
        [
          'प्रतिशत, लाभ-हानि, औसत और मूल बीजगणित — पिछली कक्षा के स्तर पर।',
          'विज्ञान one-liners: विटामिन, अम्ल, उपकरण और SI मात्रक।',
          'रासायनिक नाम/सूत्र: H₂SO₄ सल्फ्यूरिक अम्ल, H₂O पानी।',
          'topic revision के लिए ऐप के कक्षा 6–9 Maths/Science notes देखें।',
        ],
      ),
      n(
        'GK & Exam form',
        'GK व परीक्षा स्वरूप',
        [
          'Indian geography/history one-liners and Aligarh/AMU-related general awareness.',
          'Previous years show balanced weightage — do not skip any subject.',
          'Fill the form carefully: class, centre and category errors are common.',
          'Keep admit card and ID ready; reach the centre 30 minutes early.',
        ],
        [
          'भारतीय भूगोल/इतिहास one-liners और अलीगढ़/AMU संबंधित सामान्य जागरूकता।',
          'पिछले वर्षों में संतुलित वज़न दिखता है — कोई विषय न छोड़ें।',
          'form ध्यान से भरें: कक्षा, केंद्र और वर्ग में गलती आम है।',
          'Admit card और ID तैयार रखें; केंद्र पर 30 मिनट पहले पहुँचें।',
        ],
      ),
    ],
    revision: [
      r('Percentages', 'प्रतिशत', '45% of 300 = 135 (300×45/100).', '300 का 45% = 135 (300×45/100)।'),
      r('Vitamin D', 'विटामिन D', 'Vitamin D is formed in skin with sunlight.', 'विटामिन D त्वचा में सूर्य प्रकाश से बनता है।'),
      r('Sulphuric acid', 'सल्फ्यूरिक अम्ल', 'H₂SO₄ is sulphuric acid, used in car batteries.', 'H₂SO₄ सल्फ्यूरिक अम्ल है, car battery में प्रयुक्त।'),
      r('Irregular plurals', 'अनियमित बहुवचन', 'Mouse→Mice, Child→Children, Goose→Geese.', 'Mouse→Mice, Child→Children, Goose→Geese।'),
      r('Thermometer', 'Thermometer', 'Temperature is measured with a thermometer.', 'तापमान thermometer से मापा जाता है।'),
      r('Taj Mahal', 'ताज महल', 'Taj Mahal is in Agra, Uttar Pradesh.', 'ताज महल आगरा, उत्तर प्रदेश में है।'),
    ],
    pyq: [
      q('45% of 300 is:', '300 का 45% है:', ['120', '135', '150', '105'], 1, 'Maths', '300 × 45/100 = 135.', '300 × 45/100 = 135।'),
      q('Which vitamin is formed in the skin by sunlight?', 'सूर्य प्रकाश से त्वचा में कौन-सा विटामिन बनता है?', ['Vitamin A', 'Vitamin C', 'Vitamin D', 'Vitamin B12'], 2, 'Science', 'Sunlight helps the skin make Vitamin D.', 'सूर्य प्रकाश त्वचा से विटामिन D बनवाता है।'),
      q('H₂SO₄ is:', 'H₂SO₄ है:', ['Hydrochloric acid', 'Sulphuric acid', 'Nitric acid', 'Acetic acid'], 1, 'Science', 'H₂SO₄ is sulphuric acid.', 'H₂SO₄ सल्फ्यूरिक अम्ल है।'),
      q('Past tense of "go" is:', '"go" का past tense है:', ['Goes', 'Went', 'Gone', 'Going'], 1, 'English', 'Go → Went → Gone.', 'Go → Went → Gone।'),
      q('Taj Mahal is located in:', 'ताज महल स्थित है:', ['Delhi', 'Jaipur', 'Agra', 'Lucknow'], 2, 'GK', 'Taj Mahal stands in Agra, UP.', 'ताज महल आगरा, UP में है।'),
      q('Square root of 81 is:', '81 का वर्गमूल है:', ['7', '8', '9', '11'], 2, 'Maths', '9 × 9 = 81.', '9 × 9 = 81।'),
      q('Which instrument measures temperature?', 'तापमान कौन-सा उपकरण मापता है?', ['Barometer', 'Thermometer', 'Ammeter', 'Speedometer'], 1, 'Science', 'Thermometer measures temperature.', 'Thermometer तापमान मापता है।'),
      q('Plural of "mouse" is:', '"mouse" का बहुवचन है:', ['Mouses', 'Mice', 'Mousees', 'Mousies'], 1, 'English', 'Mouse → Mice is the correct plural.', 'Mouse → Mice सही बहुवचन है।'),
    ],
  },
  {
    trackId: 'jmi_entrance',
    level: 'foundation',
    titleEn: 'JMI Entrance',
    titleHi: 'JMI प्रवेश परीक्षा',
    patternEn:
      'Jamia Millia Islamia school-level entrance (separate papers by class). Generally language, Maths, Science and GK/reasoning at the previous-class level. Follow the latest JMI admission prospectus for the exact class-wise pattern.',
    patternHi:
      'Jamia Millia Islamia school-level entrance (कक्षा अनुसार अलग पेपर)। सामान्यतः भाषा, गणित, विज्ञान और GK/reasoning पिछली कक्षा के स्तर पर। सटीक कक्षा-वार पैटर्न हेतु नवीनतम JMI admission prospectus देखें।',
    testDurationMinutes: 10,
    notes: [
      n(
        'Maths basics',
        'गणित की मूल बातें',
        [
          'Fractions of quantities (3/5 of 250), percentage and perimeter-area are frequent.',
          'Always convert "of" into multiplication in fraction questions.',
          'Perimeter = 2(length+breath); area = length × breath — do not mix them.',
          'App Class 6–9 Maths notes give complete topic coverage.',
        ],
        [
          'मात्रा के भिन्न (250 का 3/5), प्रतिशत और perimeter-area बार-बार आते हैं।',
          'भिन्न प्रश्नों में "का/of" को हमेशा गुणन में बदलें।',
          'Perimeter = 2(लंबाई+चौड़ाई); area = लंबाई × चौड़ाई — इन्हें न मिलाएँ।',
          'ऐप के कक्षा 6–9 Maths notes पूरा topic coverage देते हैं।',
        ],
      ),
      n(
        'Science & GK',
        'विज्ञान व GK',
        [
          'Energy sources: solar is renewable and pollution-free.',
          'Metals: mercury is liquid at room temperature — a favourite one-liner.',
          'World GK: capitals (Canada–Ottawa) and currencies repeat every year.',
          'State/UT capitals and national symbols revise from one page daily.',
        ],
        [
          'ऊर्जा स्रोत: solar नवीकरणीय और प्रदूषण-मुक्त है।',
          'धातुएँ: mercury कमरे के तापमान पर द्रव है — पसंदीदा one-liner।',
          'विश्व GK: राजधानियाँ (Canada–Ottawa) और मुद्राएँ हर साल दोहराई जाती हैं।',
          'राज्य राजधानियाँ और राष्ट्रीय प्रतीक रोज़ एक पेज से दोहराएँ।',
        ],
      ),
      n(
        'Language',
        'भाषा',
        [
          'Verb identification and sentence correction are regular questions.',
          'Synonyms/antonyms list of 200 common words covers most options.',
          'Hindi/Urdu section: पर्यायवाची, विलोम और मुहावरे नियमित पढ़ें।',
          'Comprehension: underline keywords in the question before reading.',
        ],
        [
          'Verb पहचान और वाक्य शुद्धि नियमित प्रश्न हैं।',
          '200 सामान्य शब्दों की पर्यायवाची/विलोम सूची अधिकांश विकल्प कवर करती है।',
          'Hindi/Urdu भाग: पर्यायवाची, विलोम और मुहावरे नियमित पढ़ें।',
          'Comprehension: पढ़ने से पहले प्रश्न में मुख्य शब्द underline करें।',
        ],
      ),
    ],
    revision: [
      r('"Of" means ×', '"का" मतलब ×', '3/5 of 250 = 3/5 × 250 = 150.', '250 का 3/5 = 3/5 × 250 = 150।'),
      r('Perimeter', 'Perimeter', 'Perimeter of 12×8 rectangle = 2(12+8) = 40 units.', '12×8 आयत का perimeter = 2(12+8) = 40 इकाई।'),
      r('Liquid metal', 'द्रव धातु', 'Mercury is liquid at room temperature.', 'Mercury कमरे के तापमान पर द्रव है।'),
      r('Solar energy', 'सौर ऊर्जा', 'Sunlight gives clean, renewable solar energy.', 'सूर्य प्रकाश स्वच्छ, नवीकरणीय सौर ऊर्जा देता है।'),
      r('Capitals', 'राजधानियाँ', 'Canada–Ottawa, Japan–Tokyo, Australia–Canberra.', 'Canada–Ottawa, Japan–Tokyo, Australia–Canberra।'),
      r('Units', 'मात्रक', '1000 m = 1 km; 100 cm = 1 m; 60 s = 1 min.', '1000 m = 1 km; 100 cm = 1 m; 60 s = 1 min।'),
    ],
    pyq: [
      q('3/5 of 250 is:', '250 का 3/5 है:', ['125', '150', '175', '100'], 1, 'Maths', '250 × 3/5 = 150.', '250 × 3/5 = 150।'),
      q('Capital of Canada is:', 'Canada की राजधानी है:', ['Toronto', 'Ottawa', 'Vancouver', 'Montreal'], 1, 'GK', 'Ottawa is Canada’s capital.', 'Ottawa Canada की राजधानी है।'),
      q('Energy obtained from the Sun is called:', 'सूर्य से प्राप्त ऊर्जा कहलाती है:', ['Solar energy', 'Wind energy', 'Hydro energy', 'Coal energy'], 0, 'Science', 'Energy from the Sun is solar energy.', 'सूर्य से प्राप्त ऊर्जा सौर ऊर्जा है।'),
      q('Verb in the sentence "Ram runs fast" is:', '"Ram runs fast" वाक्य में verb है:', ['Ram', 'runs', 'fast', 'daily'], 1, 'English', '"Runs" shows the action — it is the verb.', '"Runs" क्रिया दिखाता है — यही verb है।'),
      q('Perimeter of a rectangle 12 cm × 8 cm is:', '12 cm × 8 cm आयत का perimeter है:', ['40 cm', '20 cm', '96 cm', '24 cm'], 0, 'Maths', 'Perimeter = 2(12+8) = 40 cm.', 'Perimeter = 2(12+8) = 40 cm।'),
      q('Which metal is liquid at room temperature?', 'कमरे के तापमान पर द्रव धातु कौन-सी है?', ['Iron', 'Mercury', 'Copper', 'Aluminium'], 1, 'Science', 'Mercury is liquid at room temperature.', 'Mercury कमरे के तापमान पर द्रव है।'),
      q("Synonym of 'happy' is:", "'happy' का पर्यायवाची है:", ['Sad', 'Joyful', 'Angry', 'Tired'], 1, 'English', 'Happy means joyful.', 'Happy का अर्थ joyful है।'),
      q('1000 metres is equal to:', '1000 मीटर बराबर है:', ['10 km', '1 km', '100 km', '0.1 km'], 1, 'Maths', '1000 m = 1 km.', '1000 m = 1 km।'),
    ],
  },
  {
    trackId: 'emrs_selection',
    level: 'foundation',
    titleEn: 'EMRS Selection Test',
    titleHi: 'EMRS चयन परीक्षा',
    patternEn:
      'Eklavya Model Residential Schools (EMRS) selection for Class 6, 9 and 11, primarily for ST students. Paper generally covers Maths, Science, English/Hindi language and GK/reasoning at the previous-class level. Check the latest NESTS/EMRS notification for eligibility and pattern.',
    patternHi:
      'एकलव्य मॉडल आवासीय विद्यालय (EMRS) चयन कक्षा 6, 9 और 11 के लिए, मुख्यतः ST छात्रों हेतु। पेपर में सामान्यतः गणित, विज्ञान, English/Hindi भाषा और GK/reasoning पिछली कक्षा के स्तर पर आते हैं। पात्रता व पैटर्न हेतु नवीनतम NESTS/EMRS सूचना देखें।',
    testDurationMinutes: 10,
    notes: [
      n(
        'Maths foundation',
        'गणित आधार',
        [
          'Percentages, HCF-LCM, fractions and averages at Class 5/8 level are the core.',
          'Roman numerals and measurement conversions appear every year.',
          'Word problems on money and measurement need careful unit checks.',
          'App Class 6–9 Maths notes + practice bank cover this syllabus.',
        ],
        [
          'प्रतिशत, HCF-LCM, भिन्न और औसत — कक्षा 5/8 स्तर पर मुख्य भाग हैं।',
          'Roman अंक और मापन रूपांतरण हर साल आते हैं।',
          'पैसे और मापन के शब्द प्रश्नों में unit जाँच ज़रूरी है।',
          'ऐप के कक्षा 6–9 Maths notes + practice bank यह syllabus कवर करते हैं।',
        ],
      ),
      n(
        'Science & Environment',
        'विज्ञान व पर्यावरण',
        [
          'Air, water, living beings and simple machines — NCERT Class 6–8 level.',
          'Oxygen supports burning; CO₂ is used by plants in photosynthesis.',
          'Largest mammal (blue whale) and largest bird facts are frequently asked.',
          'Environment days and sanitation topics are part of EMRS awareness.',
        ],
        [
          'वायु, जल, सजीव और सरल मशीनें — NCERT कक्षा 6–8 स्तर पर।',
          'Oxygen जलने में सहायक है; CO₂ पौधे प्रकाश संश्लेषण में उपयोग करते हैं।',
          'सबसे बड़ा स्तनधारी (blue whale) और सबसे बड़ी चिड़िया के तथ्य अक्सर पूछे जाते हैं।',
          'पर्यावरण दिवस और स्वच्छता विषय EMRS जागरूकता का भाग हैं।',
        ],
      ),
      n(
        'Language & GK',
        'भाषा व GK',
        [
          'Antonyms/synonyms and comprehension in Hindi/English both matter.',
          'Tribal culture, local heroes and state GK appear in EMRS papers.',
          'Continents, oceans and Indian states one-liners revise weekly.',
          'Read the question paper medium carefully — bilingual options are common.',
        ],
        [
          'Hindi/English दोनों में विलोम/पर्यायवाची और comprehension महत्वपूर्ण है।',
          'EMRS पेपर में आदिवासी संस्कृति, स्थानीय नायक और राज्य GK आते हैं।',
          'महाद्वीप, महासागर और भारतीय राज्य one-liners साप्ताहिक दोहराएँ।',
          'प्रश्न-पत्र का माध्यम ध्यान से पढ़ें — द्विभाषी विकल्प आम हैं।',
        ],
      ),
    ],
    revision: [
      r('Percentage', 'प्रतिशत', '25% of 160 = 40 (160/4).', '160 का 25% = 40 (160/4)।'),
      r('Burning needs O₂', 'जलने को O₂ चाहिए', 'Oxygen supports burning; CO₂ extinguishes fire.', 'Oxygen जलने में सहायक है; CO₂ आग बुझाता है।'),
      r('Blue whale', 'Blue whale', 'Blue whale is the largest mammal on Earth.', 'Blue whale पृथ्वी का सबसे बड़ा स्तनधारी है।'),
      r('Barometer', 'Barometer', 'Barometer measures atmospheric pressure.', 'Barometer वायुदाब मापता है।'),
      r('Continents', 'महाद्वीप', 'There are 7 continents on Earth.', 'पृथ्वी पर 7 महाद्वीप हैं।'),
      r('Antonyms', 'विलोम', 'Permanent ↔ Temporary; Ancient ↔ Modern.', 'Permanent ↔ Temporary; Ancient ↔ Modern।'),
    ],
    pyq: [
      q('25% of 160 is:', '160 का 25% है:', ['30', '40', '50', '20'], 1, 'Maths', '25% = 1/4, and 160/4 = 40.', '25% = 1/4, और 160/4 = 40।'),
      q('Which gas is needed for burning?', 'जलने के लिए कौन-सी गैस आवश्यक है?', ['Carbon dioxide', 'Oxygen', 'Nitrogen', 'Hydrogen'], 1, 'Science', 'Oxygen supports burning.', 'Oxygen जलने में सहायक है।'),
      q('Largest mammal in the world is:', 'विश्व का सबसे बड़ा स्तनधारी है:', ['Elephant', 'Blue whale', 'Giraffe', 'Horse'], 1, 'Science', 'The blue whale is the largest mammal.', 'Blue whale सबसे बड़ा स्तनधारी है।'),
      q("Antonym of 'permanent' is:", "'permanent' का विलोम है:", ['Temporary', 'Lasting', 'Stable', 'Fixed'], 0, 'English', 'Permanent means lasting; opposite is temporary.', 'Permanent का अर्थ स्थायी; विलोम temporary है।'),
      q('HCF of 18 and 24 is:', '18 और 24 का HCF है:', ['8', '6', '12', '4'], 1, 'Maths', 'Common factors: 1,2,3,6 — HCF is 6.', 'उभय गुणनखंड: 1,2,3,6 — HCF 6 है।'),
      q('Barometer measures:', 'Barometer मापता है:', ['Temperature', 'Pressure', 'Speed', 'Weight'], 1, 'Science', 'Barometer measures atmospheric pressure.', 'Barometer वायुदाब मापता है।'),
      q('Roman numeral for 5 is:', '5 का Roman अंक है:', ['V', 'X', 'L', 'D'], 0, 'Maths', '5 = V, 10 = X, 50 = L, 500 = D.', '5 = V, 10 = X, 50 = L, 500 = D।'),
      q('Number of continents on Earth is:', 'पृथ्वी पर महाद्वीपों की संख्या है:', ['5', '6', '7', '8'], 2, 'GK', 'There are 7 continents.', '7 महाद्वीप हैं।'),
    ],
  },
  {
    trackId: 'private_school_olympiads',
    level: 'foundation',
    titleEn: 'School Olympiads (SOF, SilverZone, Unified Council, Kangaroo, Bebras)',
    titleHi: 'स्कूल ओलंपियाड (SOF, SilverZone, Unified Council, Kangaroo, Bebras)',
    patternEn:
      'School-level olympiads for Class 1–10 run by private organisers (SOF IMO/NSO/IEO/IGKO, SilverZone iOM/iOS/iOEL, Unified Council NSTSE/UIMO/UIEO/UICO, Math Kangaroo and Bebras Challenge). Registration is through school or the organiser; papers are class-specific MCQ of about 60 minutes.',
    patternHi:
      'कक्षा 1–10 के लिए private organisers द्वारा स्कूल-स्तरीय ओलंपियाड (SOF IMO/NSO/IEO/IGKO, SilverZone iOM/iOS/iOEL, Unified Council NSTSE/UIMO/UIEO/UICO, Math Kangaroo और Bebras Challenge)। पंजीकरण स्कूल/आयोजक द्वारा होता है; पेपर कक्षा-अनुसार MCQ लगभग 60 मिनट के होते हैं।',
    testDurationMinutes: 10,
    notes: [
      n(
        'How school olympiads differ',
        'स्कूल ओलंपियाड कैसे अलग हैं',
        [
          'Questions stay close to the school syllabus plus reasoning/HOTS sections.',
          'IMO/NSO top-performer sections (achievers) need deeper topic clarity.',
          'IEO/IGKO test expression and current awareness, not just grammar rules.',
          'These certificates help in school records — they do not replace JNVST/AISSEE/NSEJS.',
        ],
        [
          'प्रश्न स्कूल syllabus के निकट रहते हैं, साथ में reasoning/HOTS भाग होता है।',
          'IMO/NSO के achievers भाग के लिए topic की गहरी समझ चाहिए।',
          'IEO/IGKO अभिव्यक्ति और जागरूकता परखते हैं, सिर्फ़ grammar नियम नहीं।',
          'ये प्रमाणपत्र स्कूल records में काम आते हैं — JNVST/AISSEE/NSEJS का विकल्प नहीं हैं।',
        ],
      ),
      n(
        'Subject strategy',
        'विषय रणनीति',
        [
          'Maths: squares, tables and mental maths give free marks in IMO/UIMO.',
          'Science: diagrams and one-line facts (boiling point, organ functions).',
          'English: sentence correction and comprehension carry high weightage.',
          'Computer (ICSO/NCO/Bebras): basics of hardware, internet and logical thinking.',
        ],
        [
          'गणित: वर्ग, पहाड़े और mental maths IMO/UIMO में मुफ़्त अंक देते हैं।',
          'विज्ञान: चित्र और one-line facts (क्वथनांक, अंगों के कार्य)।',
          'English: वाक्य शुद्धि और comprehension का वज़न अधिक होता है।',
          'Computer (ICSO/NCO/Bebras): hardware, internet और तार्किक सोच की मूल बातें।',
        ],
      ),
      n(
        'Registration & preparation',
        'पंजीकरण व तैयारी',
        [
          'Register only through your school or the organiser official website.',
          'Download/sample papers of your class from the organiser before the exam.',
          'Revise the full school syllabus first week, then achievers/HOTS in the second.',
          'Keep Olympiad dates in diary — SOF/NSTSE exams usually run Sep–Jan.',
        ],
        [
          'पंजीकरण केवल अपने स्कूल या आयोजक की official website से करें।',
          'परीक्षा से पहले आयोजक से अपनी कक्षा के sample papers लें।',
          'पहले सप्ताह पूरा स्कूल syllabus, दूसरे सप्ताह achievers/HOTS दोहराएँ।',
          'Olympiad तिथियाँ diary में रखें — SOF/NSTSE परीक्षाएँ आमतौर पर Sep–Jan होती हैं।',
        ],
      ),
    ],
    revision: [
      r('Fibonacci', 'Fibonacci', '1, 1, 2, 3, 5, 8, 13 — each term is sum of previous two.', '1, 1, 2, 3, 5, 8, 13 — हर पद पिछले दो का योग है।'),
      r('Boiling point', 'क्वथनांक', 'Water boils at 100°C at sea level.', 'पानी समुद्र तल पर 100°C पर उबलता है।'),
      r('Heart', 'हृदय', 'The heart pumps blood to the whole body.', 'हृदय पूरे शरीर में रक्त पंप करता है।'),
      r('CPU', 'CPU', 'CPU is called the brain of the computer.', 'CPU को कंप्यूटर का मस्तिष्क कहा जाता है।'),
      r('Sahara', 'Sahara', 'Sahara is the largest hot desert of the world.', 'Sahara विश्व का सबसे बड़ा गर्म मरुस्थल है।'),
      r('Yen', 'Yen', 'Currency of Japan is the Yen (¥).', 'Japan की मुद्रा Yen (¥) है।'),
    ],
    pyq: [
      q('Next number in series: 1, 1, 2, 3, 5, 8, ?', 'श्रेणी की अगली संख्या: 1, 1, 2, 3, 5, 8, ?', ['11', '12', '13', '10'], 2, 'Maths (IMO)', 'Fibonacci series: 5+8 = 13.', 'Fibonacci श्रेणी: 5+8 = 13।'),
      q('Which organ pumps blood in the body?', 'शरीर में रक्त पंप करने वाला अंग है:', ['Liver', 'Heart', 'Lung', 'Kidney'], 1, 'Science (NSO)', 'The heart pumps blood through the body.', 'हृदय शरीर में रक्त पंप करता है।'),
      q('Choose the correct sentence:', 'सही वाक्य चुनें:', ['She go to school daily.', 'She goes to school daily.', 'She going school daily.', 'She goes school daily yesterday.'], 1, 'English (IEO)', '"She goes" is correct because the subject is third person singular.', '"She goes" सही है क्योंकि subject third person singular है।'),
      q('Largest hot desert in the world is:', 'विश्व का सबसे बड़ा गर्म मरुस्थल है:', ['Gobi', 'Sahara', 'Thar', 'Kalahari'], 1, 'GK (IGKO)', 'The Sahara is the largest hot desert.', 'Sahara सबसे बड़ा गर्म मरुस्थल है।'),
      q('CPU is called the:', 'CPU को कहा जाता है:', ['Brain of computer', 'Storage of computer', 'Input of computer', 'Output of computer'], 0, 'Computer', 'CPU processes instructions — the brain of the computer.', 'CPU निर्देशों को संसाधित करता है — कंप्यूटर का मस्तिष्क।'),
      q('12 × 12 equals:', '12 × 12 बराबर है:', ['124', '144', '114', '121'], 1, 'Maths', '12 × 12 = 144 (12²).', '12 × 12 = 144 (12²)।'),
      q('Boiling point of water at sea level is:', 'समुद्र तल पर पानी का क्वथनांक है:', ['80°C', '90°C', '100°C', '120°C'], 2, 'Science', 'Water boils at 100°C at sea level.', 'पानी समुद्र तल पर 100°C पर उबलता है।'),
      q('Currency of Japan is:', 'Japan की मुद्रा है:', ['Won', 'Yuan', 'Yen', 'Ringgit'], 2, 'GK', 'Japan uses the Yen.', 'Japan Yen मुद्रा उपयोग करता है।'),
    ],
  },
];

// Attach the generated full-length practice sets to every track that does not
// already carry hand-authored pyqSets (Navodaya keeps its exact-pattern sets).
for (const pack of EXAM_TRACK_PACKS) {
  if (!pack.pyqSets && UNDER10_PYQ_SETS[pack.trackId]) pack.pyqSets = UNDER10_PYQ_SETS[pack.trackId];
}

const packById = new Map(EXAM_TRACK_PACKS.map((p) => [p.trackId, p]));

export function getExamTrackPackById(trackId: string): ExamTrackPack | undefined {
  return packById.get(trackId);
}

export function isExamBasedTrack(trackId: string): boolean {
  return packById.has(trackId);
}
