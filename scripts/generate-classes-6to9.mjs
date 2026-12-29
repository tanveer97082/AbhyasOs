#!/usr/bin/env node
/**
 * Generates Class 6-9 (BSEB + CBSE / NCERT) syllabus data for all 4 classes:
 *  - android assets notes_data/class<N>/<base>/chNN.json  (notes + MCQ + subjective)
 *  - android assets notes_data/practice_bank/<id>.json    (extra practice MCQs)
 *  - appends 28 subjects (<base>6..<base>9) to subjects_index.json
 *  - adds class6-9 keys to official_ebooks.json (NCERT chapter PDFs, best-effort codes)
 * Run sync afterwards (`npm run sync:android`) to mirror assets -> public/ + OTA manifest.
 * Idempotent: re-running replaces previous class6-9 entries/files, preserves 10/11/12.
 */
import fs from 'node:fs';
import path from 'node:path';
import { SCIENCE6 } from './lib/class6-science.mjs';
import { BIOLOGY6 } from './lib/class6-biology.mjs';
import { LANGUAGES6 } from './lib/class6-languages.mjs';
import { SCIENCE7 } from './lib/class7-science.mjs';
import { BIOLOGY7 } from './lib/class7-biology.mjs';
import { LANGUAGES7 } from './lib/class7-languages.mjs';
import { SCIENCE8 } from './lib/class8-science.mjs';
import { BIOLOGY8 } from './lib/class8-biology.mjs';
import { LANGUAGES8 } from './lib/class8-languages.mjs';
import { SCIENCE9 } from './lib/class9-science.mjs';
import { BIOLOGY9 } from './lib/class9-biology.mjs';
import { LANGUAGES9 } from './lib/class9-languages.mjs';

const ROOT = process.cwd();
const ASSETS_NOTES = path.join(ROOT, 'apps', 'android', 'app', 'src', 'main', 'assets', 'notes_data');
const BY_CLASS = {
  6: [...SCIENCE6, BIOLOGY6, ...LANGUAGES6],
  7: [...SCIENCE7, BIOLOGY7, ...LANGUAGES7],
  8: [...SCIENCE8, BIOLOGY8, ...LANGUAGES8],
  9: [...SCIENCE9, BIOLOGY9, ...LANGUAGES9],
};
const CLASS69_IDS = new Set(Object.values(BY_CLASS).flat().map((s) => s.id));

const escHtml = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pad2 = (n) => String(n).padStart(2, '0');

function fail(msg) { console.error(`[generate-classes-6to9] ERROR: ${msg}`); process.exit(1); }

// ---------- NCERT PDF mapping (best-effort legacy codes, per class) ----------
// Science is ONE book per class split here into physics/chemistry/biology by
// chapter theme; SCI_BOOK_NUM maps lib chapter index -> book chapter number
// (approx. NCERT rationalised/BSEB order: see lib chapter lists).
const SCI_BOOK_NUM = {
  6: { physics: [10, 11, 12, 13], chemistry: [4, 5, 6, 3, 14, 15], biology: [1, 2, 7, 8, 9] },
  7: { physics: [4, 9, 10, 11], chemistry: [3, 5, 6, 12, 14], biology: [1, 2, 7, 8, 6, 13] },
  8: { physics: [9, 10, 11, 13, 14], chemistry: [3, 4, 5, 6, 12], biology: [1, 2, 7, 8, 15] },
  9: { physics: [8, 9, 10, 11, 12], chemistry: [1, 2, 3, 4], biology: [7, 5, 6, 13, 14] },
};
const NCERT_BASE = 'https://ncert.nic.in/textbook/pdf/';
function pdfFor(cls, base, ch) {
  const en = (code) => `${NCERT_BASE}${code}.pdf`;
  const both = (e, h) => ({ urlEn: en(e), urlHi: en(h || e) });
  if (base === 'physics' || base === 'chemistry' || base === 'biology') {
    const n = (SCI_BOOK_NUM[cls] && SCI_BOOK_NUM[cls][base] && SCI_BOOK_NUM[cls][base][ch - 1]) || ch;
    return both(`lesc${cls}${pad2(n)}`, `lhsc${cls}${pad2(n)}`);
  }
  if (base === 'mathematics') return both(`lemh${cls}${pad2(ch)}`, `lhmh${cls}${pad2(ch)}`);
  if (base === 'english') return both(`lehs${cls}${pad2(ch)}`, `lehs${cls}${pad2(ch)}`);
  if (base === 'hindi') return cls === 9
    ? both(`khsp1${pad2(ch)}`, `khsp1${pad2(ch)}`)
    : both(`khvs${cls}${pad2(ch)}`, `khvs${cls}${pad2(ch)}`);
  if (base === 'urdu') { const u = `${NCERT_BASE}lugr${cls}${pad2(ch)}.pdf`; return { urlEn: u, urlHi: u }; }
  return both(`lesc${cls}${pad2(ch)}`, `lhsc${cls}${pad2(ch)}`);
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

function buildChapter(subject, raw, chNum) {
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
        `"${f[0]}" से क्या तात्पर्य है?`, `What is meant by "${f[1]}"?`,
        order.map((x) => x[2]), order.map((x) => x[3]), pos,
        f[2], f[3], { ...meta, layer: 2, difficulty: 'ncert', source: 'ncert', year: 'NCERT' }));
    }
    // Type B: definition -> term
    {
      const { order, pos } = pickOptions(i, facts, 0, chNum + 1);
      mcqs.push(mcq(`${subject.id}-ch${chNum}-m${mcqs.length + 1}`, chMeta, i,
        `कौन-सा पद निम्नलिखित परिभाषा से मेल खाता है? — "${f[2]}"`, `Which term matches this definition? — "${f[3]}"`,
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
    question: `"${facts[i][0]}" क्या है? संक्षेप में स्पष्ट कीजिए।`,
    questionEn: `What is "${facts[i][1]}"? Explain briefly.`,
    answerPoints: [facts[i][2], facts[(i + 1) % facts.length][2]],
    answerPointsEn: [facts[i][3], facts[(i + 1) % facts.length][3]],
  }));
  const longs = [
    {
      id: `${subject.id}-ch${chNum}-l1`, year: 'NCERT Exemplar', marks: 5,
      question: `"${raw.hi}" अध्याय के मुख्य बिंदुओं/सूत्रों का विस्तृत वर्णन कीजिए।`,
      questionEn: `Describe the key concepts/formulae of the chapter "${raw.en}" in detail.`,
      answerPoints: facts.map((f) => `${f[0]}: ${f[2]}`),
      answerPointsEn: facts.map((f) => `${f[1]}: ${f[3]}`),
    },
    {
      id: `${subject.id}-ch${chNum}-l2`, year: 'NCERT Exemplar', marks: 5,
      question: `"${facts[0][0]}" और "${facts[1][0]}" में अंतर स्पष्ट कीजिए तथा उदाहरण दीजिए।`,
      questionEn: `Distinguish between "${facts[0][1]}" and "${facts[1][1]}" with examples.`,
      answerPoints: [facts[0][2], facts[1][2], `उदाहरण: ${facts[0][2]}`, `Example: ${facts[0][3]}`].slice(0, 3),
      answerPointsEn: [facts[0][3], facts[1][3], `Example: ${facts[1][3]}`],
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
  const mcqs = [];
  builtChapters.forEach((ch, chIdx) => {
    const facts = ch._facts;
    for (let i = 0; i < Math.min(4, facts.length); i++) {
      const f = facts[i];
      const others = [1, 2, 3].map((k) => {
        const oc = builtChapters[(chIdx + k) % builtChapters.length]._facts;
        return oc[(i + k) % oc.length];
      });
      const pos = (ch.id + i) % 4;
      const order = []; let d = 0;
      for (let p = 0; p < 4; p++) order.push(p === pos ? f : others[d++]);
      mcqs.push({
        id: `${subject.id}-pb${mcqs.length + 1}`, chapterId: ch.id,
        chapterTitle: `अध्याय ${ch.id}`, chapterTitleEn: `Chapter ${ch.id}`,
        topicId: `${subject.id}-${ch.id}-t1`, topicCode: `${ch.id}.1.${i + 1}`,
        layer: 3, difficulty: 'ncert', source: 'ncert-exemplar', year: 'NCERT Exemplar',
        question: `"${f[0]}" के बारे में कौन-सा कथन सही है?`, questionEn: `Which statement about "${f[1]}" is correct?`,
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
let totalChapters = 0, totalMcqs = 0;
const indexEntries = [];
const ebookSubjects = {};

for (const cls of [6, 7, 8, 9]) {
  for (const subject of BY_CLASS[cls]) {
    const dir = path.join(ASSETS_NOTES, `class${cls}`, subject.base);
    fs.mkdirSync(dir, { recursive: true });
    const built = [];
    const summaries = [];
    subject.chapters.forEach((raw, idx) => {
      const chNum = idx + 1;
      raw._facts = raw.facts;
      const chapter = buildChapter(subject, raw, chNum);
      chapter._facts = raw.facts;
      built.push(chapter);
      totalChapters++; totalMcqs += chapter.mcqs.length;
      const { _facts, ...clean } = chapter;
      fs.writeFileSync(path.join(dir, `ch${pad2(chNum)}.json`), JSON.stringify(clean));
      const unit = subject.units[raw.u];
      summaries.push({ i: chNum, u: unit[0], l: chapter.unitLabel, h: raw.hi, e: raw.en, m: raw.marks, f: `class${cls}/${subject.base}/ch${pad2(chNum)}.json` });
    });
    fs.writeFileSync(path.join(ASSETS_NOTES, 'practice_bank', `${subject.id}.json`), JSON.stringify(buildPracticeBank(subject, built)));

    indexEntries.push({
      i: subject.id, h: subject.nameHi, e: subject.nameEn, s: subject.short,
      t: subject.totalHi, u: subject.subtitleHi,
      r: subject.units.map((u) => [u[0], u[1], u[2], u[3], u[4], u[5]]),
      c: summaries,
      ...(subject.lang === 'rtl' ? { l: 'ur' } : {}),
    });
    ebookSubjects[subject.id] = {
      bookTitleHi: `NCERT ${subject.nameEn.replace(/ \(Class \d+\)$/, '')} (कक्षा ${cls}) + BSEB/CBSE पाठ्यक्रम`,
      bookTitleEn: `NCERT ${subject.nameEn} + BSEB/CBSE Syllabus`,
      chapters: subject.chapters.map((raw, idx) => ({
        ch: idx + 1, titleHi: raw.hi, titleEn: raw.en, bsebRationalized: true, ...pdfFor(cls, subject.base, idx + 1),
      })),
    };
    console.log(`[generate-classes-6to9] ${subject.id}: ${subject.chapters.length} chapters`);
  }
}

const indexPath = path.join(ASSETS_NOTES, 'subjects_index.json');
const oldIndex = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
const kept = oldIndex.filter((s) => !CLASS69_IDS.has(s.i || s.id));
fs.writeFileSync(indexPath, JSON.stringify([...kept, ...indexEntries]));

const ebPath = path.join(ASSETS_NOTES, 'official_ebooks.json');
const eb = JSON.parse(fs.readFileSync(ebPath, 'utf8'));
eb.subjects = { ...(eb.subjects || {}), ...ebookSubjects };
fs.writeFileSync(ebPath, JSON.stringify(eb, null, 1));

console.log(`[generate-classes-6to9] DONE subjects=28 chapters=${totalChapters} chapterMcqs=${totalMcqs}`);
