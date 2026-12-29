#!/usr/bin/env node
/**
 * Generates Class 11 board-wise syllabus data (CBSE11 + BSEB11):
 *  - android assets notes_data/class11/<fileDir>/chNN.json  (chapter notes + MCQ + subjective)
 *      PCMB chapter files are shared (same NCERT content for both boards);
 *      Hindi/English/Urdu files differ per board.
 *  - android assets notes_data/practice_bank/<id>.json      (extra practice MCQs per subject)
 *  - appends 14 subjects (*cb11, *bseb11) to subjects_index.json
 *  - adds class11 keys to official_ebooks.json (NCERT chapter PDFs; BSEB Hindi/English books have no verified per-chapter public PDF URLs, so they emit explicit `mappingStatus: "needs-source"` with `chapters: []`)
 * Run sync afterwards (`npm run sync:android`) to mirror assets -> public/ + OTA manifest.
 * Idempotent: re-running replaces previous class11 (incl. legacy *11) entries/files.
 */
import fs from 'node:fs';
import path from 'node:path';
import { SCIENCE11 } from './lib/class11-science.mjs';
import { BIOLOGY11 } from './lib/class11-biology.mjs';
import { LANGUAGES11 } from './lib/class11-languages.mjs';
import { BSEB_LANG11 } from './lib/class11-bseb-languages.mjs';
import { CBSE_URDU11 } from './lib/class11-cbse-urdu.mjs';

const ROOT = process.cwd();
const ASSETS_NOTES = path.join(ROOT, 'apps', 'android', 'app', 'src', 'main', 'assets', 'notes_data');
const PCMB_BASES = [...SCIENCE11, BIOLOGY11];
const HINDI_CB_RAW = LANGUAGES11.find((s) => s.base === 'hindi');
const ENGLISH_CB_RAW = LANGUAGES11.find((s) => s.base === 'english');
const URDU_BSEB_RAW = LANGUAGES11.find((s) => s.base === 'urdu');

function boardClone(raw, board, opts = {}) {
  const c = structuredClone(raw);
  c.id = raw.base + (board === 'BSEB' ? 'bseb11' : 'cb11');
  c.board = board;
  c.fileDir = opts.fileDir || raw.base;
  const cleanName = (n) => String(n).replace(/\s*·\s*(CBSE|BSEB).*$/, '');
  c.nameHi = `${cleanName(raw.nameHi)} · ${board}`;
  c.nameEn = `${cleanName(raw.nameEn)} · ${board}`;
  c.totalHi = String(raw.totalHi).replace('BSEB/CBSE', board).replace('(BSEB)', `(${board})`);
  if (opts.noEbook) c.noEbook = true;
  return c;
}

const CBSE_SUBJECTS = [
  ...PCMB_BASES.map((s) => boardClone(s, 'CBSE')),
  boardClone(HINDI_CB_RAW, 'CBSE', { fileDir: 'hindi' }),
  boardClone(ENGLISH_CB_RAW, 'CBSE', { fileDir: 'english' }),
  { ...structuredClone(CBSE_URDU11), board: 'CBSE', fileDir: 'cb-urdu' },
];
const BSEB_SUBJECTS = [
  ...PCMB_BASES.map((s) => boardClone(s, 'BSEB')),
  ...BSEB_LANG11.map((s) => ({ ...structuredClone(s), board: 'BSEB' })),
  boardClone(URDU_BSEB_RAW, 'BSEB', { fileDir: 'urdu' }),
];
const ALL_SUBJECTS = [...CBSE_SUBJECTS, ...BSEB_SUBJECTS];
const CLASS11_IDS = new Set([
  ...ALL_SUBJECTS.map((s) => s.id),
  ...['physics', 'chemistry', 'mathematics', 'biology', 'hindi', 'english', 'urdu'].map((b) => `${b}11`),
]);

const escHtml = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pad2 = (n) => String(n).padStart(2, '0');

function fail(msg) { console.error(`[generate-class11] ERROR: ${msg}`); process.exit(1); }

// ---------- NCERT PDF mapping (verified codes pattern) ----------
const NCERT_BASE = 'https://ncert.nic.in/textbook/pdf/';
function pdfFor(subject, ch) {
  const en = (code) => `${NCERT_BASE}${code}.pdf`;
  const both = (e, h) => ({ urlEn: en(e), urlHi: en(h || e) });
  const fileDir = subject.fileDir || subject.base;
  if (fileDir === 'bseb-hindi' || fileDir === 'bseb-english') return null;
  if (fileDir === 'cb-urdu') {
    // Nai Awaz (NCERT Urdu Core XI): book files kuna101..kuna120 minus deleted ch14 (Khan Khana ki Farsi) and ch16 (Khwahish)
    const bookNums = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 17, 18, 19, 20];
    const code = `kuna1${pad2(bookNums[ch - 1] || 1)}`;
    return both(code, code);
  }
  switch (subject.base) {
    case 'physics': return ch <= 7 ? both(`keph10${ch}`, `khph10${ch}`) : both(`keph20${ch - 7}`, `khph20${ch - 7}`);
    case 'chemistry': return ch <= 6 ? both(`kech10${ch}`, `khch10${ch}`) : both(`kech20${ch - 6}`, `khch20${ch - 6}`);
    case 'biology': return both(`kebo1${pad2(ch)}`, `khbo1${pad2(ch)}`);
    case 'mathematics': return both(`kemh1${pad2(ch)}`, `khmh1${pad2(ch)}`);
    case 'english': {
      const map = ['kehb101', 'kehb102', 'kehb103', 'kehb104', 'kehb105', 'kehb106',
        'kehb101', 'kehb103', 'kehb103', 'kehb104', 'kehb106',
        'kesp101', 'kesp102', 'kesp103', 'kesp104', 'kesp105', 'kehb111'];
      const code = map[ch - 1] || 'kehb101';
      return both(code, code);
    }
    case 'hindi': return ch <= 16 ? both(`khar1${pad2(ch)}`, `khar1${pad2(ch)}`) : both(`khvt10${ch - 16}`, `khvt10${ch - 16}`);
    case 'urdu': {
      const slugs = [
        'Chapter-1-Khutba-Hindu-aur-Musalman-ek-Qaum-hain.pdf',
        'Chapter-2-Khat-Asadullah-Khan-Ghalib.pdf',
        'Chapter-3-Khat-Ashfaqullah-Khan.pdf',
        'Chapter-4-Afsana-Raushni.pdf',
        'Chapter-5-Afsana-Anokhi-Muskurahat.pdf',
        'Chapter-6-Afsana-Bagh-ka-Darwazah.pdf',
        'Chapter-7-Afsana-Khushboo.pdf',
        'Chapter-8-Afsana-Sailab.pdf',
        'Chapter-9-Mazmoon-Shai-Lateef.pdf',
        'Chapter-10-Novel-Islahun-Nisa.pdf',
        'Chapter-11-Novel-Pani.pdf',
        'Chapter-12-Drama-Anar-Kali.pdf',
      ];
      const url = `https://bepclots.bihar.gov.in/wp-content/uploads/2021/07/${slugs[ch - 1] || slugs[0]}`;
      return { urlEn: url, urlHi: url };
    }
    default: return both('keph101');
  }
}

// ---------- MCQ builders ----------
function pickOptions(targetIdx, facts, keyIdx, seed) {
  // keyIdx: 2=defHi index in fact tuple handled by caller via texts; here facts tuples [tHi,tEn,dHi,dEn]
  const n = facts.length;
  const order = [];
  const pos = (seed + targetIdx) % 4;
  const distractors = [1, 2, 3].map((k) => facts[(targetIdx + k) % n]);
  let d = 0;
  for (let p = 0; p < 4; p++) {
    if (p === pos) order.push(facts[targetIdx]);
    else order.push(distractors[d++]);
  }
  return { order, pos };
}
function mcq(id, ch, factIdx, question, questionEn, opts, optsEn, correctIndex, explanation, explanationEn, extra) {
  return {
    id, chapterId: ch.idNum, chapterTitle: `अध्याय ${ch.idNum}`, chapterTitleEn: `Chapter ${ch.idNum}`,
    topicId: extra.topicId, subTopicId: extra.subTopicId, topicCode: extra.topicCode,
    layer: extra.layer, difficulty: extra.difficulty, source: extra.source, year: extra.year,
    question, questionEn, options: opts, optionsEn: optsEn, correctIndex,
    explanation, explanationEn,
  };
}

function templatesFor(subject) {
  if (subject.lang === 'rtl') {
    return {
      termQ: (t) => `"${t}" سے کیا مراد ہے؟`,
      defQ: (d) => `درست اصطلاح کون سی ہے؟ — "${d}"`,
      shortQ: (t) => `"${t}" کیا ہے؟ مختصر وضاحت کریں۔`,
      long1: (t) => `"${t}" باب کے اہم نکات تفصیل سے بیان کریں۔`,
      long2: (a, b) => `"${a}" اور "${b}" میں فرق واضح کریں اور مثال دیں۔`,
      stmtQ: (t) => `"${t}" کے بارے میں کون سا بیان درست ہے؟`,
    };
  }
  if (subject.base === 'english') {
    return {
      termQ: (t) => `What is meant by "${t}"?`,
      defQ: (d) => `Which term matches this definition? — "${d}"`,
      shortQ: (t) => `What is "${t}"? Explain briefly.`,
      long1: (t) => `Describe the key points of "${t}" in detail.`,
      long2: (a, b) => `Distinguish between "${a}" and "${b}" with examples.`,
      stmtQ: (t) => `Which statement about "${t}" is correct?`,
    };
  }
  return {
    termQ: (t) => `"${t}" से क्या तात्पर्य है?`,
    defQ: (d) => `कौन-सा पद निम्नलिखित परिभाषा से मेल खाता है? — "${d}"`,
    shortQ: (t) => `"${t}" क्या है? संक्षेप में स्पष्ट कीजिए।`,
    long1: (t) => `"${t}" अध्याय के मुख्य बिंदुओं/सूत्रों का विस्तृत वर्णन कीजिए।`,
    long2: (a, b) => `"${a}" और "${b}" में अंतर स्पष्ट कीजिए तथा उदाहरण दीजिए।`,
    stmtQ: (t) => `"${t}" के बारे में कौन-सा कथन सही है?`,
  };
}

function buildChapter(subject, raw, chNum) {
  const T = templatesFor(subject);
  const unit = subject.units[raw.u];
  if (!unit) fail(`${subject.id} ch${chNum}: invalid unit index ${raw.u}`);
  const facts = raw.facts || [];
  if (facts.length < 5) fail(`${subject.id} ch${chNum}: need >=5 facts, got ${facts.length}`);
  const termsHi = facts.map((f) => f[0]);
  const defsHi = facts.map((f) => f[2]);
  if (new Set(termsHi).size !== termsHi.length) fail(`${subject.id} ch${chNum}: duplicate terms`);
  if (new Set(defsHi).size !== defsHi.length) fail(`${subject.id} ch${chNum}: duplicate definitions`);

  const chMeta = { idNum: chNum };
  const mcqs = [];
  facts.forEach((f, i) => {
    const g = i < Math.ceil(facts.length / 2) ? 0 : 1;
    const inGroup = g === 0 ? i : i - Math.ceil(facts.length / 2);
    const meta = {
      topicId: `${subject.id}-${chNum}-t${g + 1}`,
      subTopicId: `${subject.id}-${chNum}-t${g + 1}-s${inGroup + 1}`,
      topicCode: `${chNum}.${g + 1}.${inGroup + 1}`,
    };
    // Type A: term -> definition
    {
      const { order, pos } = pickOptions(i, facts, 2, chNum);
      mcqs.push(mcq(`${subject.id}-ch${chNum}-m${mcqs.length + 1}`, chMeta, i,
        T.termQ(f[0]), `What is meant by "${f[1]}"?`,
        order.map((x) => x[2]), order.map((x) => x[3]), pos,
        f[2], f[3], { ...meta, layer: 2, difficulty: 'ncert', source: 'ncert', year: 'NCERT' }));
    }
    // Type B: definition -> term
    {
      const { order, pos } = pickOptions(i, facts, 0, chNum + 1);
      mcqs.push(mcq(`${subject.id}-ch${chNum}-m${mcqs.length + 1}`, chMeta, i,
        T.defQ(f[2]), `Which term matches this definition? — "${f[3]}"`,
        order.map((x) => x[0]), order.map((x) => x[1]), pos,
        `"${f[0]}" — ${f[2]}`, `"${f[1]}" — ${f[3]}`,
        { ...meta, layer: 2, difficulty: 'ncert', source: 'ncert', year: 'NCERT' }));
    }
  });
  for (const num of raw.nums || []) {
    const [qHi, qEn, opts, ans, expHi, expEn] = num;
    if (!Array.isArray(opts) || opts.length !== 4 || !(ans >= 0 && ans <= 3)) fail(`${subject.id} ch${chNum}: bad num ${qHi}`);
    mcqs.push(mcq(`${subject.id}-ch${chNum}-m${mcqs.length + 1}`, chMeta, 0, qHi, qEn,
      opts, opts, ans, expHi, expEn,
      { topicId: `${subject.id}-${chNum}-t1`, subTopicId: `${subject.id}-${chNum}-t1-s1`, topicCode: `${chNum}.1.1`, layer: 4, difficulty: 'hard', source: 'ncert-exemplar', year: 'NCERT Exemplar' }));
  }

  const groupDefs = (en) => {
    const half = Math.ceil(facts.length / 2);
    const mk = (arr, h, e) => ({ heading: en ? e : h, points: arr.map((f) => en ? `${f[1]}: ${f[3]}` : `${f[0]}: ${f[2]}`) });
    return [
      mk(facts.slice(0, half), `1. ${raw.hi} — मुख्य अवधारणाएँ`, `1. ${raw.en} — Key Concepts`),
      mk(facts.slice(half), `2. ${raw.hi} — प्रमुख तथ्य`, `2. ${raw.en} — Important Facts`),
    ];
  };
  const shorts = [0, 2, 4].filter((i) => facts[i]).map((i, k) => ({
    id: `${subject.id}-ch${chNum}-s${k + 1}`, year: 'NCERT Exemplar', marks: 2,
    question: T.shortQ(facts[i][0]),
    questionEn: `What is "${facts[i][1]}"? Explain briefly.`,
    answerPoints: [facts[i][2], facts[(i + 1) % facts.length][2]],
    answerPointsEn: [facts[i][3], facts[(i + 1) % facts.length][3]],
  }));
  const longs = [
    {
      id: `${subject.id}-ch${chNum}-l1`, year: 'NCERT Exemplar', marks: 5,
      question: T.long1(raw.hi),
      questionEn: `Describe the key concepts/formulae of the chapter "${raw.en}" in detail.`,
      answerPoints: facts.map((f) => `${f[0]}: ${f[2]}`),
      answerPointsEn: facts.map((f) => `${f[1]}: ${f[3]}`),
    },
    {
      id: `${subject.id}-ch${chNum}-l2`, year: 'NCERT Exemplar', marks: 5,
      question: T.long2(facts[0][0], facts[1][0]),
      questionEn: `Distinguish between "${facts[0][1]}" and "${facts[1][1]}" with examples.`,
      answerPoints: [facts[0][2], facts[1][2]],
      answerPointsEn: [facts[0][3], facts[1][3]],
    },
  ];
  const topics = [0, 1].map((g) => {
    const half = Math.ceil(facts.length / 2);
    const arr = g === 0 ? facts.slice(0, half) : facts.slice(half);
    return {
      id: `${subject.id}-${chNum}-t${g + 1}`, code: `${chNum}.${g + 1}`,
      titleHi: g === 0 ? `${raw.hi} — मुख्य अवधारणाएँ` : `${raw.hi} — प्रमुख तथ्य`,
      titleEn: g === 0 ? `${raw.en} — Key Concepts` : `${raw.en} — Important Facts`,
      subTopics: arr.map((f, j) => ({
        id: `${subject.id}-${chNum}-t${g + 1}-s${j + 1}`, code: `${chNum}.${g + 1}.${j + 1}`,
        titleHi: f[0], titleEn: f[1],
      })),
    };
  });
  const notesHtml = (en) => {
    const title = en ? raw.en : raw.hi;
    const ov = en ? raw.ovEn : raw.ovHi;
    const groups = groupDefs(en).map((g) => `<h3>${escHtml(g.heading)}</h3><ul>${g.points.map((p) => `<li>${escHtml(p)}</li>`).join('')}</ul>`).join('');
    return `<h2>${escHtml(title)}</h2><p>${escHtml(ov)}</p>${groups}`;
  };
  return {
    id: chNum, unitId: unit[0], unitLabel: `${unit[1]} · ${unit[2]}`,
    titleHindi: raw.hi, titleEnglish: raw.en, bsebMarksRange: raw.marks,
    overview: raw.ovHi, overviewEn: raw.ovEn,
    keyPointGroups: groupDefs(false), keyPointGroupsEn: groupDefs(true),
    definitions: facts.slice(0, 4).map((f) => ({ term: f[0], englishTerm: f[1], definition: f[2], definitionEn: f[3] })),
    table: { title: `${raw.hi} — मुख्य पद एवं परिभाषाएँ`, headers: ['पद (Term)', 'परिभाषा (Definition)'], rows: facts.map((f) => [f[0], f[2]]) },
    tableEn: { title: `${raw.en} — Key Terms & Definitions`, headers: ['Term', 'Definition'], rows: facts.map((f) => [f[1], f[3]]) },
    importantFacts: facts.map((f) => f[2]), importantFactsEn: facts.map((f) => f[3]),
    mcqs, shortQuestions: shorts, longQuestions: longs,
    fullNotesHtml: notesHtml(false), fullNotesHtmlEn: notesHtml(true),
    unitLabelEn: `${unit[1].replace(/^इकाई/, 'Unit')} · ${unit[3]}`,
    ncertTopics: topics,
    ...(subject.lang === 'rtl' ? { lang: 'ur' } : {}),
  };
}

function buildPracticeBank(subject, builtChapters) {
  const T = templatesFor(subject);
  const mcqs = [];
  builtChapters.forEach((ch, chIdx) => {
    const facts = ch._facts;
    for (let i = 0; i < Math.min(4, facts.length); i++) {
      const f = facts[i];
      const usedDefs = new Set([f[2]]);
      const others = [];
      for (let k = 1; others.length < 3 && k < 40; k++) {
        const oc = builtChapters[(chIdx + k) % builtChapters.length]._facts;
        const cand = oc[(i + k) % oc.length];
        if (cand && !usedDefs.has(cand[2])) { usedDefs.add(cand[2]); others.push(cand); }
        const cand2 = oc[(i + k + 1) % oc.length];
        if (others.length < 3 && cand2 && !usedDefs.has(cand2[2])) { usedDefs.add(cand2[2]); others.push(cand2); }
      }
      if (others.length < 3) fail(`${subject.id} pb ch${ch.id}: could not find 3 distinct distractors`);
      const pos = (ch.id + i) % 4;
      const order = []; let d = 0;
      for (let p = 0; p < 4; p++) order.push(p === pos ? f : others[d++]);
      mcqs.push({
        id: `${subject.id}-pb${mcqs.length + 1}`, chapterId: ch.id,
        chapterTitle: `अध्याय ${ch.id}`, chapterTitleEn: `Chapter ${ch.id}`,
        topicId: `${subject.id}-${ch.id}-t1`, topicCode: `${ch.id}.1.${i + 1}`,
        layer: 3, difficulty: 'ncert', source: 'ncert-exemplar', year: 'NCERT Exemplar',
        question: T.stmtQ(f[0]), questionEn: `Which statement about "${f[1]}" is correct?`,
        options: order.map((x) => x[2]), optionsEn: order.map((x) => x[3]),
        correctIndex: pos, explanation: f[2], explanationEn: f[3],
      });
    }
  });
  const shorts = builtChapters.map((ch, i) => ({
    id: `${subject.id}-pb-s${i + 1}`, year: 'NCERT Exemplar', marks: 2,
    question: ch.shortQuestions[0].question, questionEn: ch.shortQuestions[0].questionEn,
    answerPoints: ch.shortQuestions[0].answerPoints, answerPointsEn: ch.shortQuestions[0].answerPointsEn,
  }));
  return { subjectId: subject.id, totalMcqs: mcqs.length, mcqs, shortQuestions: shorts, longQuestions: [] };
}

// ---------- main ----------
let totalFileChapters = 0, totalMcqs = 0;
const indexEntries = [];
const ebookSubjects = {};
const builtByFileDir = new Map();

function ensureBuilt(subject) {
  const fd = subject.fileDir || subject.base;
  if (builtByFileDir.has(fd)) return builtByFileDir.get(fd);
  const UNIQUE_DIRS = new Set(['cb-urdu', 'bseb-hindi', 'bseb-english']);
  const idSubject = UNIQUE_DIRS.has(fd) ? subject : { ...subject, id: `${subject.base}11` };
  const dir = path.join(ASSETS_NOTES, 'class11', fd);
  fs.mkdirSync(dir, { recursive: true });
  const built = [];
  subject.chapters.forEach((raw, idx) => {
    const chNum = idx + 1;
    const chapter = buildChapter(idSubject, structuredClone(raw), chNum);
    chapter._facts = raw.facts;
    built.push(chapter);
    totalFileChapters++; totalMcqs += chapter.mcqs.length;
    const { _facts, ...clean } = chapter;
    fs.writeFileSync(path.join(dir, `ch${pad2(chNum)}.json`), JSON.stringify(clean));
  });
  builtByFileDir.set(fd, built);
  return built;
}

for (const subject of ALL_SUBJECTS) {
  const built = ensureBuilt(subject);
  const fd = subject.fileDir || subject.base;
  fs.writeFileSync(path.join(ASSETS_NOTES, 'practice_bank', `${subject.id}.json`), JSON.stringify(buildPracticeBank(subject, built)));
  const summaries = subject.chapters.map((raw, idx) => {
    const chNum = idx + 1;
    const unit = subject.units[raw.u];
    return { i: chNum, u: unit[0], l: `${unit[1]} · ${unit[2]}`, h: raw.hi, e: raw.en, m: raw.marks, f: `class11/${fd}/ch${pad2(chNum)}.json` };
  });
  indexEntries.push({
    i: subject.id, h: subject.nameHi, e: subject.nameEn, s: subject.short,
    t: subject.totalHi, u: subject.subtitleHi,
    r: subject.units.map((u) => [u[0], u[1], u[2], u[3], u[4], u[5]]),
    c: summaries,
    ...(subject.lang === 'rtl' ? { l: 'ur' } : {}),
  });
  if (subject.noEbook) {
    ebookSubjects[subject.id] = {
      bookTitleHi: `${subject.nameHi} — ${subject.subtitleHi}`,
      bookTitleEn: `${subject.nameEn} — ${subject.subtitleEn}`,
      mappingStatus: 'needs-source',
      sourceNote: `Official per-chapter static PDFs for BSEB Class 11 (${subject.fileDir === 'bseb-hindi' ? 'Digant Part-1' : 'Rainbow Part-1'}) are pending verification (BSTBPC lists Draft partial/combined files only; BEPC e-LOTS has no static chapter PDFs).`,
      chapters: [],
    };
  } else {
    const chapters = [];
    subject.chapters.forEach((raw, idx) => {
      const pdf = pdfFor(subject, idx + 1);
      if (pdf) chapters.push({ ch: idx + 1, titleHi: raw.hi, titleEn: raw.en, bsebRationalized: true, ...pdf });
    });
    if (chapters.length > 0) {
      ebookSubjects[subject.id] = {
        bookTitleHi: `${subject.nameHi} — NCERT/BSEB पाठ्यक्रम`,
        bookTitleEn: `${subject.nameEn} + Syllabus PDFs`,
        chapters,
      };
    }
  }
  console.log(`[generate-class11] ${subject.id}: ${subject.chapters.length} chapters`);
}

// remove legacy single-set practice banks (physics11.json etc.)
for (const b of ['physics', 'chemistry', 'mathematics', 'biology', 'hindi', 'english', 'urdu']) {
  fs.rmSync(path.join(ASSETS_NOTES, 'practice_bank', `${b}11.json`), { force: true });
}

const indexPath = path.join(ASSETS_NOTES, 'subjects_index.json');
const oldIndex = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
const kept = oldIndex.filter((s) => !CLASS11_IDS.has(s.i || s.id));
fs.writeFileSync(indexPath, JSON.stringify([...kept, ...indexEntries]));

const ebPath = path.join(ASSETS_NOTES, 'official_ebooks.json');
const eb = JSON.parse(fs.readFileSync(ebPath, 'utf8'));
for (const id of CLASS11_IDS) delete eb.subjects[id];
eb.subjects = { ...(eb.subjects || {}), ...ebookSubjects };
fs.writeFileSync(ebPath, JSON.stringify(eb, null, 1));

console.log(`[generate-class11] DONE subjects=${ALL_SUBJECTS.length} fileChapters=${totalFileChapters} chapterMcqs(per-file-set)=${totalMcqs}`);
