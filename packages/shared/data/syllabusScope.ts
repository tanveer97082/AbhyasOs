// Current-syllabus scope filter for NEET (UG) & JEE (Main/Advanced) PYQs.
//
// Basis (verified against rationalised NCERT syllabus):
//  - NEET (UG) 2024/25: NMC/UGMEB syllabus aligned to rationalised NCERT — several
//    Class 11/12 chapters deleted (see lists below). Source: NMC NEET UG 2024
//    syllabus notification & NTA public notice (14 Dec 2024, for NEET UG 2025).
//  - JEE (Main) 2024: NTA reduced syllabus aligned to rationalised NCERT
//    (continued in 2025/26 bulletins). Source: NTA JEE Main 2024 syllabus.
//
// A question is classified 'extra' when its chapter/topic matches a deleted
// chapter or a deleted topic below. Everything else is 'current'.
// The question data itself is NOT deleted — the UI hides 'extra' questions
// by default (with a counter + "show hidden" toggle).

export type CompetitiveExamId = 'NEET' | 'JEE';
export type SyllabusStatus = 'current' | 'extra';

export interface SyllabusScope {
  exam: CompetitiveExamId;
  /** Full chapters removed from the current syllabus, by subject. */
  deletedChapters: Record<string, string[]>;
  /** Deleted topics (sub-topics inside otherwise retained chapters). */
  deletedTopics: string[];
  sourceNoteEn: string;
  sourceNoteHi: string;
}

export const NEET_SCOPE: SyllabusScope = {
  exam: 'NEET',
  deletedChapters: {
    Chemistry: [
      'States of Matter',
      'Hydrogen',
      's-Block Elements',
      'Environmental Chemistry',
      'Solid State',
      'Surface Chemistry',
      'General Principles and Processes of Isolation of Elements',
      'Polymers',
      'Chemistry in Everyday Life',
    ],
    Biology: [
      'Transport in Plants',
      'Mineral Nutrition',
      'Digestion and Absorption',
      'Reproduction in Organisms',
      'Strategies for Enhancement in Food Production',
      'Environmental Issues',
    ],
    Physics: [],
  },
  deletedTopics: [
    'Communication Systems',
    'Doppler Effect',
    'Heat Engine',
    'Refrigerator',
    'Forced Oscillation',
    'Damped Oscillation',
    'Reynolds Number',
    "Newton's Law of Cooling",
    'Stefan’s Law',
    'Stefan\'s Law',
    'Geostationary Satellite',
    'Potentiometer',
    'Cyclotron',
    'Junction Transistor',
    'Transistor as',
    'Van de Graaff',
    'Davisson',
    'Secondary Growth',
    'Vernalisation',
    'Vernalization',
    'Seed Dormancy',
    'Sense Organs',
    'Reflex Action',
    'Ecological Succession',
    'Thomson Model',
    'Rutherford Model',
  ],
  sourceNoteEn: 'As per NMC NEET (UG) rationalised syllabus (2024/25).',
  sourceNoteHi: 'NMC NEET (UG) rationalised syllabus (2024/25) के अनुसार।',
};

export const JEE_SCOPE: SyllabusScope = {
  exam: 'JEE',
  deletedChapters: {
    Physics: ['Communication Systems'],
    Chemistry: [
      'States of Matter',
      'Solid State',
      'Surface Chemistry',
      'Hydrogen',
      's-Block Elements',
      'Environmental Chemistry',
      'Polymers',
      'Chemistry in Everyday Life',
      'General Principles and Processes of Isolation of Metals',
      'General Principles and Processes of Isolation of Elements',
    ],
    Mathematics: ['Mathematical Induction', 'Mathematical Reasoning'],
  },
  deletedTopics: [
    'Doppler Effect',
    'Carnot Engine',
    'Heat Engine Efficiency',
    'Potentiometer',
    'Transistor',
    'Cyclotron',
    "Newton's Law of Cooling",
    'Reynolds Number',
    'Geostationary Satellite',
    'Rolle’s Theorem',
    "Rolle's Theorem",
    'Lagrange',
    'Bernoulli Trials',
    'Binomial Distribution',
    'Heights and Distance',
    'Heights and Distances',
    'Square Root of a Complex Number',
    'Triangle Inequality',
    'Thomson Model',
    'Rutherford Model',
    'Mathematical Induction',
    'Mathematical Reasoning',
  ],
  sourceNoteEn: 'As per NTA JEE (Main) reduced/rationalised syllabus (2024 onwards).',
  sourceNoteHi: 'NTA JEE (Main) reduced/rationalised syllabus (2024 से) के अनुसार।',
};

const SCOPE_BY_EXAM: Record<CompetitiveExamId, SyllabusScope> = {
  NEET: NEET_SCOPE,
  JEE: JEE_SCOPE,
};

function normalize(v: string): string {
  return v.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
}

/**
 * Classify a PYQ by exam + subject + chapter/topic text.
 * 'extra' = chapter/topic is deleted from the current syllabus.
 */
export function classifySyllabusScope(
  exam: CompetitiveExamId,
  subject: string,
  chapterOrTopic: string,
): SyllabusStatus {
  const scope = SCOPE_BY_EXAM[exam];
  const haystack = normalize(`${subject} ${chapterOrTopic}`);
  const deletedForSubject = scope.deletedChapters[subject] || [];
  for (const ch of deletedForSubject) {
    if (haystack.includes(normalize(ch)) || normalize(chapterOrTopic).includes(normalize(ch))) {
      return 'extra';
    }
  }
  for (const topic of scope.deletedTopics) {
    if (haystack.includes(normalize(topic))) return 'extra';
  }
  return 'current';
}

export function getSyllabusScope(exam: CompetitiveExamId): SyllabusScope {
  return SCOPE_BY_EXAM[exam];
}
