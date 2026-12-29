#!/usr/bin/env node
/**
 * Generates Class 12 CBSE variants:
 *  - Physics/Chemistry/Maths/Biology: filtered copies of the BSEB Class 12
 *    NCERT chapter files + practice banks, keeping only CBSE-rationalised
 *    retained chapters (Physics: excl. Semiconductor Electronics &
 *    Communication Systems; Chemistry: excl. Solid State, Surface Chemistry,
 *    Polymers, Chemistry in Everyday Life; Biology: excl. Reproduction in
 *    Organisms, Strategies for Enhancement in Food Production, Environmental
 *    Issues; Maths: all 13 retained). IDs/topicIds rewritten to cb12 forms.
 *  - Hindi (Aroh-2 + Vitan-2, rationalised) + English (Flamingo + Vistas):
 *    authored libs built with the shared chapter builder.
 * Run sync afterwards (`npm run sync:android`).
 * Idempotent for the six cb12 subject ids.
 */
import fs from 'node:fs';
import path from 'node:path';
import { HINDI12CBSE } from './lib/class12cb-hindi.mjs';
import { ENGLISH12CBSE } from './lib/class12cb-english.mjs';
import { URDU12CBSE } from './lib/class12cb-urdu.mjs';

const ROOT = process.cwd();
const ASSETS_NOTES = path.join(ROOT, 'apps', 'android', 'app', 'src', 'main', 'assets', 'notes_data');
const escHtml = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pad2 = (n) => String(n).padStart(2, '0');
function fail(msg) { console.error(`[generate-class12-cbse] ERROR: ${msg}`); process.exit(1); }
const NCERT_BASE = 'https://ncert.nic.in/textbook/pdf/';

// ---------- MCQ builders (same pipeline as generate-classes-6to9.mjs) ----------
function pickOptions(targetIdx, facts, keyIdx, seed) {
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
      question: `"${raw.hi}" अध्याय के मुख्य बिंदुओं का विस्तृत वर्णन कीजिए।`,
      questionEn: `Describe the key concepts of the chapter "${raw.en}" in detail.`,
      answerPoints: facts.map((f) => `${f[0]}: ${f[2]}`),
      answerPointsEn: facts.map((f) => `${f[1]}: ${f[3]}`),
    },
    {
      id: `${subject.id}-ch${chNum}-l2`, year: 'NCERT Exemplar', marks: 5,
      question: `"${facts[0][0]}" और "${facts[1][0]}" में अंतर स्पष्ट कीजिए तथा उदाहरण दीजिए।`,
      questionEn: `Distinguish between "${facts[0][1]}" and "${facts[1][1]}" with examples.`,
      answerPoints: [facts[0][2], facts[1][2], `उदाहरण: ${facts[0][2]}`],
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

// ---------- authored Hindi/English PDF codes (best-effort) ----------
function pdfForLang(subject, raw, chNum) {
  const en = (code) => `${NCERT_BASE}${code}.pdf`;
  if (subject.id === 'hindicb12') {
    const u = en(`khhs2${pad2(chNum)}`);
    return { urlEn: u, urlHi: u };
  }
  if (subject.id === 'urducb12') {
    // Nai Awaaz (Urdu Core XII) = luna1 + original lesson number; grammar
    // chapters have no chapter number so they carry no PDF link.
    const bch = Number(raw.bch || 0);
    if (!bch) return null;
    const u = en(`luna1${pad2(bch)}`);
    return { urlEn: u, urlHi: u };
  }
  const code = chNum <= 12 ? `kefl1${pad2(chNum)}` : `kevt1${pad2(chNum - 12)}`;
  return { urlEn: en(code), urlHi: en(code) };
}

// ---------- Part A: PCMB filter-copy from BSEB Class 12 ----------
const PCMB = [
  { base: 'physics', newId: 'physicscb12', prefix: 'phycb12', oldPrefix: 'phy', retained: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], nameHi: 'भौतिकी (कक्षा 12 · CBSE)', nameEn: 'Physics (Class 12 · CBSE)', short: 'PhyCB12' },
  { base: 'chemistry', newId: 'chemistrycb12', prefix: 'chemcb12', oldPrefix: 'chem', retained: [2, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13, 14], nameHi: 'रसायन विज्ञान (कक्षा 12 · CBSE)', nameEn: 'Chemistry (Class 12 · CBSE)', short: 'ChemCB12' },
  { base: 'mathematics', newId: 'mathematicscb12', prefix: 'mathcb12', oldPrefix: 'math', retained: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], nameHi: 'गणित (कक्षा 12 · CBSE)', nameEn: 'Mathematics (Class 12 · CBSE)', short: 'MathsCB12' },
  { base: 'biology', newId: 'biologycb12', prefix: 'biocb12', oldPrefix: 'ch', retained: [2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15], nameHi: 'जीव विज्ञान (कक्षा 12 · CBSE)', nameEn: 'Biology (Class 12 · CBSE)', short: 'BioCB12' },
];

function rewriteValue(key, val, ctx) {
  if (Array.isArray(val)) return val.map((v) => rewriteValue(key, v, ctx));
  if (val && typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) out[k] = rewriteValue(k, v, ctx);
    return out;
  }
  if (typeof val === 'number') return key === 'chapterId' ? (ctx.map[val] ?? val) : val;
  if (typeof val !== 'string') return val;
  let s = val;
  if (key === 'id') {
    let m;
    if ((m = s.match(new RegExp(`^${ctx.oldBase}-ch(\\d+)-(.+)$`)))) return `${ctx.newId}-ch${ctx.newCh}-${m[2]}`;
    if ((m = s.match(new RegExp(`^${ctx.oldPrefix}(\\d+)(-.+)$`)))) return `${ctx.prefix}${ctx.newCh}${m[2]}`;
    if (s.startsWith(`${ctx.oldBase}-`)) return ctx.newId + s.slice(ctx.oldBase.length);
    return s;
  }
  if (key === 'topicId' || key === 'subTopicId') return s.replace(new RegExp(`^${ctx.oldBase}-\\d+-`), `${ctx.newId}-${ctx.newCh}-`);
  if (key === 'topicCode') return s.replace(/^\d+/, String(ctx.newCh));
  if (key === 'subjectId') return ctx.newId;
  if (key === 'chapterTitle' || key === 'chapterTitleEn') return s.replace(/\d+/, String(ctx.newCh));
  return s;
}

// ---------- main ----------
const indexPath = path.join(ASSETS_NOTES, 'subjects_index.json');
const oldIndex = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
const ebPath = path.join(ASSETS_NOTES, 'official_ebooks.json');
const eb = JSON.parse(fs.readFileSync(ebPath, 'utf8'));
const indexEntries = [];
const ebookSubjects = {};
let totalChapters = 0;

for (const cfg of PCMB) {
  const oldEntry = oldIndex.find((s) => (s.i || s.id) === cfg.base);
  if (!oldEntry) fail(`subjects_index missing ${cfg.base}`);
  const retainedSet = new Set(cfg.retained);
  const map = {};
  cfg.retained.forEach((oldCh, idx) => { map[oldCh] = idx + 1; });
  const dir = path.join(ASSETS_NOTES, 'class12cbse', cfg.base);
  fs.mkdirSync(dir, { recursive: true });
  const summaries = [];
  for (const oldCh of cfg.retained) {
    const newCh = map[oldCh];
    const rawPath = path.join(ASSETS_NOTES, cfg.base, `ch${pad2(oldCh)}.json`);
    const raw = JSON.parse(fs.readFileSync(rawPath, 'utf8'));
    const ctx = { oldBase: cfg.base, newId: cfg.newId, prefix: cfg.prefix, oldPrefix: cfg.oldPrefix, newCh, map };
    const transformed = rewriteValue('', raw, ctx);
    transformed.id = newCh;
    fs.writeFileSync(path.join(dir, `ch${pad2(newCh)}.json`), JSON.stringify(transformed));
    summaries.push({ i: newCh, u: transformed.unitId, l: transformed.unitLabel, h: transformed.titleHindi, e: transformed.titleEnglish, m: transformed.bsebMarksRange, f: `class12cbse/${cfg.base}/ch${pad2(newCh)}.json` });
    totalChapters++;
  }
  // practice bank: filter by retained chapters, rewrite ids per item
  const oldPb = JSON.parse(fs.readFileSync(path.join(ASSETS_NOTES, 'practice_bank', `${cfg.base}.json`), 'utf8'));
  const rewriteItems = (items) => (items || [])
    .filter((it) => retainedSet.has(it.chapterId))
    .map((it) => rewriteValue('', it, { oldBase: cfg.base, newId: cfg.newId, prefix: cfg.prefix, oldPrefix: cfg.oldPrefix, newCh: map[it.chapterId], map }));
  const mcqs = rewriteItems(oldPb.mcqs);
  const newPb = {
    subjectId: cfg.newId,
    totalMcqs: mcqs.length,
    mcqs,
    shortQuestions: rewriteItems(oldPb.shortQuestions),
    longQuestions: rewriteItems(oldPb.longQuestions),
  };
  fs.writeFileSync(path.join(ASSETS_NOTES, 'practice_bank', `${cfg.newId}.json`), JSON.stringify(newPb));
  // units: remap chapter lists, drop empty
  const units = (oldEntry.r || [])
    .map((u) => [u[0], u[1], u[2], u[3], u[4], (u[5] || []).filter((c) => retainedSet.has(c)).map((c) => map[c])])
    .filter((u) => u[5].length > 0);
  indexEntries.push({
    i: cfg.newId, h: cfg.nameHi, e: cfg.nameEn, s: cfg.short,
    t: 'कक्षा 12 · CBSE (Rationalised)', u: `सभी ${cfg.retained.length} NCERT अध्याय (CBSE Rationalised)`,
    r: units, c: summaries,
    ...(cfg.base === 'urdu' ? { l: 'ur' } : {}),
  });
  const oldEb = (eb.subjects || {})[cfg.base];
  if (oldEb && Array.isArray(oldEb.chapters)) {
    ebookSubjects[cfg.newId] = {
      bookTitleHi: `${cfg.nameHi} — NCERT CBSE पाठ्यक्रम`,
      bookTitleEn: `${cfg.nameEn} + CBSE Syllabus PDFs`,
      chapters: oldEb.chapters
        .filter((c) => retainedSet.has(c.ch))
        .map((c) => ({ ...c, ch: map[c.ch] })),
    };
  }
  console.log(`[generate-class12-cbse] ${cfg.newId}: ${cfg.retained.length} chapters, practice=${mcqs.length} mcqs`);
}

// Part B: authored Hindi + English
for (const subject of [HINDI12CBSE, ENGLISH12CBSE, URDU12CBSE]) {
  const dir = path.join(ASSETS_NOTES, 'class12cbse', subject.base);
  fs.mkdirSync(dir, { recursive: true });
  const built = [];
  const summaries = [];
  subject.chapters.forEach((raw, idx) => {
    const chNum = idx + 1;
    const chapter = buildChapter(subject, raw, chNum);
    chapter._facts = raw.facts;
    built.push(chapter);
    totalChapters++;
    const { _facts, ...clean } = chapter;
    fs.writeFileSync(path.join(dir, `ch${pad2(chNum)}.json`), JSON.stringify(clean));
    const unit = subject.units[raw.u];
    summaries.push({ i: chNum, u: unit[0], l: chapter.unitLabel, h: raw.hi, e: raw.en, m: raw.marks, f: `class12cbse/${subject.base}/ch${pad2(chNum)}.json` });
  });
  fs.writeFileSync(path.join(ASSETS_NOTES, 'practice_bank', `${subject.id}.json`), JSON.stringify(buildPracticeBank(subject, built)));
  indexEntries.push({
    i: subject.id, h: subject.nameHi, e: subject.nameEn, s: subject.short,
    t: subject.totalHi, u: subject.subtitleHi,
    r: subject.units.map((u) => [u[0], u[1], u[2], u[3], u[4], u[5]]),
    c: summaries,
  });
  ebookSubjects[subject.id] = {
    bookTitleHi: `${subject.nameHi} — NCERT CBSE पाठ्यक्रम`,
    bookTitleEn: `${subject.nameEn} + CBSE Syllabus PDFs`,
    chapters: subject.chapters
      .map((raw, idx) => {
        const pdf = pdfForLang(subject, raw, idx + 1);
        return pdf ? { ch: idx + 1, titleHi: raw.hi, titleEn: raw.en, bsebRationalized: true, ...pdf } : null;
      })
      .filter(Boolean),
  };
  console.log(`[generate-class12-cbse] ${subject.id}: ${subject.chapters.length} chapters`);
}

const NEW_IDS = new Set([...PCMB.map((c) => c.newId), HINDI12CBSE.id, ENGLISH12CBSE.id]);
const kept = oldIndex.filter((s) => !NEW_IDS.has(s.i || s.id));
fs.writeFileSync(indexPath, JSON.stringify([...kept, ...indexEntries]));
for (const id of NEW_IDS) delete eb.subjects[id];
eb.subjects = { ...(eb.subjects || {}), ...ebookSubjects };
fs.writeFileSync(ebPath, JSON.stringify(eb, null, 1));

console.log(`[generate-class12-cbse] DONE subjects=${indexEntries.length} chapters=${totalChapters}`);
