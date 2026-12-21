// Multi-exam question bank: schema validation, sample JSON/CSV generation
// tailored to the selected track/subject, CSV <-> JSON conversion, and
// browser downloads. Used by the Admin Workspace Question Manager and the
// Kaggle/Colab AI Generator bridge (paste/upload -> validate -> publish).
// Pure helpers are unit-testable in Node; the download helper no-ops safely
// outside a browser.

export interface BankQuestion {
  question: string;
  options: string[];
  answer: number;
  subject?: string;
  track?: string;
  classLevel?: string;
  chapter?: string;
  explanation?: string;
}

export interface QuestionValidation {
  valid: BankQuestion[];
  errors: string[];
}

export const BANK_TRACKS = [
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12',
  'CBSE',
  'ICSE',
  'BSEB',
  'Navodaya',
  'AISSEE',
  'RMS CET',
  'NMMS',
  'NSEJS',
  'IOQM',
  'EMRS',
  'Simultala',
  'AMU',
  'JMI',
  'NEET',
  'JEE',
  'IISER',
  'Olympiad',
] as const;

export const BANK_SUBJECTS = [
  'Biology',
  'Physics',
  'Chemistry',
  'Mathematics',
  'Hindi',
  'English',
  'Urdu',
  'Social Science',
  'General Knowledge',
] as const;

const SAMPLE_BANK: Record<string, BankQuestion[]> = {
  Biology: [
    {
      question: 'DNA से प्रोटीन बनने की प्रक्रिया का सही क्रम कौन-सा है?',
      options: ['Translation → Transcription', 'Transcription → Translation', 'Replication → Translation', 'Translation → Replication'],
      answer: 1,
      subject: 'Biology',
      chapter: 'Molecular Basis of Inheritance',
      explanation: 'पहले DNA से mRNA बनता है (transcription), फिर mRNA से प्रोटीन बनता है (translation).',
    },
    {
      question: 'Which organelle is known as the powerhouse of the cell?',
      options: ['Nucleus', 'Ribosome', 'Mitochondria', 'Golgi apparatus'],
      answer: 2,
      subject: 'Biology',
      chapter: 'Cell: The Unit of Life',
      explanation: 'Mitochondria ATP ke roop me energy produce karta hai.',
    },
    {
      question: 'Human heart has how many chambers?',
      options: ['2', '3', '4', '5'],
      answer: 2,
      subject: 'Biology',
      chapter: 'Body Fluids and Circulation',
      explanation: 'Human heart: 2 atria + 2 ventricles = 4 chambers.',
    },
  ],
  Mathematics: [
    {
      question: 'What is the derivative of sin(x) with respect to x?',
      options: ['cos(x)', '-cos(x)', 'tan(x)', '1/x'],
      answer: 0,
      subject: 'Mathematics',
      chapter: 'Continuity and Differentiability',
      explanation: 'd/dx sin(x) = cos(x).',
    },
    {
      question: 'If A = {1,2,3} and B = {3,4}, then A ∩ B = ?',
      options: ['{1,2}', '{3}', '{1,2,3,4}', '{ }'],
      answer: 1,
      subject: 'Mathematics',
      chapter: 'Sets',
      explanation: 'Common element is only 3.',
    },
  ],
  Physics: [
    {
      question: "Ohm's Law relates voltage, current and resistance as:",
      options: ['V = I/R', 'V = I × R', 'V = R/I', 'V = I + R'],
      answer: 1,
      subject: 'Physics',
      chapter: 'Current Electricity',
      explanation: 'V = IR at constant temperature.',
    },
  ],
  Chemistry: [
    {
      question: 'What is the pH of a neutral solution at 25°C?',
      options: ['0', '1', '7', '14'],
      answer: 2,
      subject: 'Chemistry',
      chapter: 'Electrochemistry',
      explanation: 'Neutral solution has [H+] = [OH-], pH = 7 at 25°C.',
    },
  ],
};

/** Realistic sample questions tailored to the selected subject. */
export function buildSampleQuestions(subject: string, track?: string, classLevel?: string): BankQuestion[] {
  const base = SAMPLE_BANK[subject] ?? SAMPLE_BANK.Biology;
  return base.map((q) => ({
    ...q,
    subject: q.subject ?? subject,
    track: track ?? q.track ?? 'Class 12',
    classLevel: classLevel ?? q.classLevel ?? '12',
  }));
}

export function questionsToJson(questions: BankQuestion[]): string {
  return JSON.stringify(questions, null, 2);
}

function csvEscape(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function questionsToCsv(questions: BankQuestion[]): string {
  const header = 'question,option_a,option_b,option_c,option_d,answer,subject,track,class,chapter,explanation';
  const rows = questions.map((q) =>
    [
      q.question,
      q.options[0] ?? '',
      q.options[1] ?? '',
      q.options[2] ?? '',
      q.options[3] ?? '',
      String(q.answer),
      q.subject ?? '',
      q.track ?? '',
      q.classLevel ?? '',
      q.chapter ?? '',
      q.explanation ?? '',
    ]
      .map(csvEscape)
      .join(',')
  );
  return [header, ...rows].join('\n');
}

/** Minimal CSV parser: quoted cells, escaped quotes, CRLF tolerant. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  const src = String(text || '');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"') inQuotes = true;
    else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      cell = '';
      rows.push(row);
      row = [];
    } else if (ch !== '\r') {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  const nonEmpty = rows.filter((r) => r.some((c) => c.trim() !== ''));
  if (nonEmpty.length < 2) return [];
  const headers = nonEmpty[0].map((h) => h.trim().toLowerCase());
  return nonEmpty.slice(1).map((r) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = r[idx] ?? '';
    });
    return obj;
  });
}

function normalizeRawQuestion(raw: unknown, index: number, errors: string[]): BankQuestion | null {
  if (!raw || typeof raw !== 'object') {
    errors.push(`Row ${index + 1}: not an object`);
    return null;
  }
  const r = raw as Record<string, unknown>;
  const question = String(r.question ?? r.q ?? '').trim();
  const rawOptions = Array.isArray(r.options)
    ? r.options
    : [r.option_a, r.option_b, r.option_c, r.option_d];
  const options = rawOptions.map((o) => String(o ?? '').trim());
  let answer = Number(r.answer ?? r.correctIndex ?? -1);
  if (typeof r.answer === 'string' && /^[a-dA-D]$/.test(r.answer.trim())) {
    answer = 'abcd'.indexOf(r.answer.trim().toLowerCase());
  }
  if (!question) {
    errors.push(`Row ${index + 1}: missing question`);
    return null;
  }
  if (options.length !== 4 || options.some((o) => o === '')) {
    errors.push(`Row ${index + 1}: exactly 4 non-empty options required`);
    return null;
  }
  if (!Number.isInteger(answer) || answer < 0 || answer > 3) {
    errors.push(`Row ${index + 1}: answer must be 0-3 (or A-D)`);
    return null;
  }
  return {
    question,
    options,
    answer,
    subject: r.subject ? String(r.subject) : undefined,
    track: r.track ? String(r.track) : undefined,
    classLevel: r.class ? String(r.class) : r.classLevel ? String(r.classLevel) : undefined,
    chapter: r.chapter ? String(r.chapter) : undefined,
    explanation: r.explanation ? String(r.explanation) : undefined,
  };
}

/** Validate a parsed JSON array or CSV row set against the bank schema. */
export function validateQuestions(raw: unknown): QuestionValidation {
  const errors: string[] = [];
  const valid: BankQuestion[] = [];
  let items: unknown[] = [];
  if (Array.isArray(raw)) {
    items = raw;
  } else if (raw && typeof raw === 'object' && Array.isArray((raw as { questions?: unknown }).questions)) {
    items = (raw as { questions: unknown[] }).questions;
  } else {
    return { valid: [], errors: ['Expected a JSON array of questions (or {questions:[...]}).'] };
  }
  items.forEach((item, idx) => {
    const q = normalizeRawQuestion(item, idx, errors);
    if (q) valid.push(q);
  });
  return { valid, errors };
}

export function validateCsvQuestions(csvText: string): QuestionValidation {
  const rows = parseCsv(csvText);
  if (rows.length === 0) return { valid: [], errors: ['CSV has no data rows (header + at least one row required).'] };
  return validateQuestions(rows);
}

/** Download helper (browser only; no-op in Node/SSR). */
export function downloadTextFile(filename: string, content: string, mime: string): boolean {
  try {
    const blob = new Blob([content], { type: `${mime};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}

const IMPORTED_BANK_KEY = 'abhyasos.questionBank.imported.v1';

export function loadImportedQuestions(): BankQuestion[] {
  try {
    const raw = localStorage.getItem(IMPORTED_BANK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return validateQuestions(parsed).valid;
  } catch {
    return [];
  }
}

export function publishImportedQuestions(questions: BankQuestion[]): number {
  const existing = loadImportedQuestions();
  const merged = [...existing, ...questions];
  try {
    localStorage.setItem(IMPORTED_BANK_KEY, JSON.stringify(merged));
  } catch {
    // storage unavailable — caller still sees the validated count
  }
  return merged.length;
}
