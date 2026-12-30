#!/usr/bin/env node
/**
 * audit-content-quality.mjs — read-only content quality gate (Phase 0).
 * Default dir uses $NOTES_DATA_DIR else apps/php/data/notes_data.
 * Per top-level group + totals + plan §1
 * rollups: chapter counts, avg fullNotesHtml(/En) chars, missing HTML/En,
 * diagram (no <svg in HTML and no diagram.svgMarkup), missing
 * expected2027; MCQ/SQ/LQ counts + template ratios; missing canonical
 * explanation/questionEn/optionsEn/explanationEn/answerPoints(/En) counts
 * plus *Semantic alias-aware counts (exp; answer/a; answerEn — legacy
 * root-language & model_paper shapes); practice/neet difficulty/source
 * distributions + MCQ missing-year; thin practice files; neet stem-prefix
 * (120 chars) duplicate clusters; schema sanity (invalid JSON, missing
 * id/mcqs). Template stems (Hindi, verified 2026-12-24): MCQ
 * `से क्या तात्पर्य है` / `कौन-सा पद निम्नलिखित परिभाषा से मेल खाता है`;
 * SQ `क्या है? संक्षेप में` (+En/Ur sub-counts); LQ broad `मुख्य बिंदुओं`+
 * `विस्तृत वर्णन`, narrow `मुख्य बिंदुओं/सूत्रों का विस्तृत वर्णन`.
 * Usage: node scripts/audit-content-quality.mjs --dir "$TMPDIR/notes-publish"
 *   [--out <json>] [--baseline <json>] [--fail-on-regression]
 * JSON default: $TMPDIR/content-audit/baseline-<date>.json. Baseline is
 * loaded before --out is written; --fail-on-regression (baseline defaults
 * to --out) exits 1 if template ratios/missing counts increase.
 * Read-only wrt audited tree; stdlib only.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = process.cwd();
const T_MCQ_T1 = 'से क्या तात्पर्य है';
const T_MCQ_T2 = 'कौन-सा पद निम्नलिखित परिभाषा से मेल खाता है';
const T_SQ = 'क्या है? संक्षेप में';
const T_SQ_EN = 'Explain briefly';
const T_SQ_UR = 'مختصر وضاحت کریں';
const T_LQ_BROAD_A = 'मुख्य बिंदुओं';
const T_LQ_BROAD_B = 'विस्तृत वर्णन';
const T_LQ_NARROW = 'मुख्य बिंदुओं/सूत्रों का विस्तृत वर्णन';
const BANK_GROUPS = new Set(['practice_bank', 'neet_jee_bank']);
const ROOT_PCMB = new Set(['biology', 'chemistry', 'physics', 'mathematics']);
const ROOT_LANG = new Set(['english', 'hindi', 'urdu']);
const CLASS_GROUPS = new Set(['class6', 'class7', 'class8', 'class9', 'class10', 'class11', 'class12']);
const CBSE_PCMB = new Set(['biology', 'chemistry', 'physics', 'mathematics']);
const CBSE_LANG = new Set(['englishcb12', 'hindicb12', 'urducb12']);

function argValue(name) {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : '';
}
function fail(msg) {
  console.error(`[audit-content-quality] ERROR: ${msg}`);
  process.exit(1);
}
if (process.argv.includes('--help') || process.argv.includes('-h')) {
  console.log('Usage: node scripts/audit-content-quality.mjs --dir <notes_data-root> [--out <json>] [--baseline <json>] [--fail-on-regression]');
  process.exit(0);
}
const failOnRegression = process.argv.includes('--fail-on-regression');
const DIR = path.resolve(
  argValue('--dir') ||
    process.env.NOTES_DATA_DIR ||
    path.join(ROOT, 'apps', 'php', 'data', 'notes_data')
);
const OUT = path.resolve(
  argValue('--out') ||
    path.join(process.env.TMPDIR || os.tmpdir(), 'content-audit', `baseline-${new Date().toISOString().slice(0, 10)}.json`)
);
const BASELINE = argValue('--baseline') || (failOnRegression ? OUT : '');
if (!fs.existsSync(DIR)) fail(`notes_data not found at ${DIR}`);

function isPresent(v) {
  if (typeof v === 'string') return v.trim().length > 0;
  if (Array.isArray(v)) return v.length > 0 && v.some((x) => (typeof x === 'string' ? x.trim().length > 0 : x != null));
  return v != null && v !== '';
}
function hasExpected2027(d) {
  const v = d.expected2027;
  if (v == null) return false;
  if (Array.isArray(v)) return v.length > 0;
  if (typeof v === 'object') return Object.keys(v).length > 0;
  return String(v).trim().length > 0;
}
function qText(q) {
  if (!q || typeof q !== 'object') return '';
  if (typeof q.question === 'string') return q.question;
  return typeof q.q === 'string' ? q.q : '';
}
function hasDiagram(d, html, htmlEn) {
  const dg = d.diagram;
  if (dg && typeof dg === 'object' && (isPresent(dg.svgMarkup) || isPresent(dg.svg) || isPresent(dg.markup))) return true;
  if (typeof dg === 'string' && dg.includes('<svg')) return true;
  return html.includes('<svg') || htmlEn.includes('<svg');
}
function bump(map, key) {
  const k = key == null || key === '' ? '(missing)' : String(key);
  map.set(k, (map.get(k) || 0) + 1);
}
function sortedObject(map) {
  return Object.fromEntries([...map.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])));
}
function pct1(a, b) {
  return b ? Math.round((a / b) * 1000) / 10 : 0;
}

function newStats() {
  return {
    files: 0, chapterFiles: 0, bankFiles: 0, modelPaperFiles: 0, modelPapers: 0, otherFiles: 0, invalidJson: 0,
    htmlChars: 0, htmlEnChars: 0, missingHtml: 0, missingHtmlEn: 0, missingDiagram: 0, missingExpected2027: 0,
    missingId: 0, missingMcqsKey: 0,
    mcq: 0, sq: 0, lq: 0,
    templateMcq: 0, templateMcqT1: 0, templateMcqT2: 0,
    templateSq: 0, templateSqEn: 0, templateSqUr: 0,
    templateLq: 0, templateLqNarrow: 0,
    mcqMissing: { explanation: 0, explanationSemantic: 0, explanationAliasOnly: 0, questionEn: 0, optionsEn: 0, explanationEn: 0 },
    sqMissing: { questionEn: 0, answerPoints: 0, answerPointsSemantic: 0, answerPointsEn: 0, answerPointsEnSemantic: 0 },
    lqMissing: { questionEn: 0, answerPoints: 0, answerPointsSemantic: 0, answerPointsEn: 0, answerPointsEnSemantic: 0 },
    difficulty: new Map(), source: new Map(), questionType: new Map(), mcqMissingYear: 0,
    topicIntegrity: { missingTag: 0, invalidTag: 0, chaptersWithTopicDump: 0 },
  };
}
function countMcq(s, q) {
  s.mcq++;
  const t = qText(q);
  const t1 = t.includes(T_MCQ_T1);
  const t2 = t.includes(T_MCQ_T2);
  if (t1) s.templateMcqT1++;
  if (t2) s.templateMcqT2++;
  if (t1 || t2) s.templateMcq++;
  if (!isPresent(q.explanation)) s.mcqMissing.explanation++;
  if (!isPresent(q.explanation) && !isPresent(q.exp)) s.mcqMissing.explanationSemantic++;
  if (!isPresent(q.explanation) && isPresent(q.exp)) s.mcqMissing.explanationAliasOnly++;
  if (!isPresent(q.questionEn)) s.mcqMissing.questionEn++;
  if (!isPresent(q.optionsEn)) s.mcqMissing.optionsEn++;
  if (!isPresent(q.explanationEn)) s.mcqMissing.explanationEn++;
  bump(s.difficulty, q.difficulty);
  bump(s.source, q.source);
  bump(s.questionType, q.questionType);
  if (!isPresent(q.year)) s.mcqMissingYear++;
}
function countSqLq(s, q, kind) {
  const isSq = kind === 'sq';
  if (isSq) s.sq++; else s.lq++;
  const t = qText(q);
  const miss = isSq ? s.sqMissing : s.lqMissing;
  if (isSq) {
    if (t.includes(T_SQ)) s.templateSq++;
    if (t.includes(T_SQ_EN)) s.templateSqEn++;
    if (t.includes(T_SQ_UR)) s.templateSqUr++;
  } else {
    if (t.includes(T_LQ_BROAD_A) && t.includes(T_LQ_BROAD_B)) s.templateLq++;
    if (t.includes(T_LQ_NARROW)) s.templateLqNarrow++;
  }
  if (!isPresent(q.questionEn)) miss.questionEn++;
  if (!isPresent(q.answerPoints)) miss.answerPoints++;
  if (!isPresent(q.answerPoints) && !isPresent(q.answer) && !isPresent(q.a)) miss.answerPointsSemantic++;
  if (!isPresent(q.answerPointsEn)) miss.answerPointsEn++;
  if (!isPresent(q.answerPointsEn) && !isPresent(q.answerEn)) miss.answerPointsEnSemantic++;
}
function serialize(s) {
  return {
    files: s.files, chapterFiles: s.chapterFiles, bankFiles: s.bankFiles,
    modelPaperFiles: s.modelPaperFiles, modelPapers: s.modelPapers, otherFiles: s.otherFiles, invalidJson: s.invalidJson,
    avgHtmlChars: s.chapterFiles ? Math.round(s.htmlChars / s.chapterFiles) : 0,
    avgHtmlEnChars: s.chapterFiles ? Math.round(s.htmlEnChars / s.chapterFiles) : 0,
    missingHtml: s.missingHtml, missingHtmlEn: s.missingHtmlEn,
    missingDiagram: s.missingDiagram, missingExpected2027: s.missingExpected2027,
    missingId: s.missingId, missingMcqsKey: s.missingMcqsKey,
    mcq: s.mcq, sq: s.sq, lq: s.lq,
    templateMcq: s.templateMcq, templateMcqT1: s.templateMcqT1, templateMcqT2: s.templateMcqT2, templateMcqPct: pct1(s.templateMcq, s.mcq),
    templateSq: s.templateSq, templateSqEn: s.templateSqEn, templateSqUr: s.templateSqUr, templateSqPct: pct1(s.templateSq, s.sq),
    templateLq: s.templateLq, templateLqNarrow: s.templateLqNarrow, templateLqPct: pct1(s.templateLq, s.lq),
    mcqMissing: { ...s.mcqMissing }, sqMissing: { ...s.sqMissing }, lqMissing: { ...s.lqMissing },
    difficulty: sortedObject(s.difficulty), source: sortedObject(s.source), questionType: sortedObject(s.questionType), mcqMissingYear: s.mcqMissingYear,
    topicIntegrity: { ...s.topicIntegrity },
  };
}

function walk(dir, base = dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, base, out);
    else if (e.isFile()) out.push(path.relative(base, full).replace(/\\/g, '/'));
  }
  return out;
}

const totals = newStats();
const groups = new Map();
const rollups = new Map();
const bucket = (map, key) => {
  if (!map.has(key)) map.set(key, newStats());
  return map.get(key);
};
const invalidJsonFiles = [];
const missingIdFiles = [];
const missingMcqsKeyFiles = [];
const badQuestionArrays = [];
const thinPractice = [];
const neetStems = new Map();
const neetPerFile = {};

const allFiles = walk(DIR);
const jsonFiles = allFiles.filter((f) => f.endsWith('.json'));

for (const rel of jsonFiles) {
  const seg = rel.split('/');
  const top = seg.length > 1 ? seg[0] : '(root-files)';
  let parsed = null;
  let parseError = '';
  try {
    parsed = JSON.parse(fs.readFileSync(path.join(DIR, rel), 'utf8'));
  } catch (err) {
    parseError = err.message;
  }
  const targets = [totals, bucket(groups, top)];
  if (ROOT_PCMB.has(top)) targets.push(bucket(rollups, 'root-pcmb'));
  if (ROOT_LANG.has(top)) targets.push(bucket(rollups, 'root-languages'));
  if (CLASS_GROUPS.has(top)) targets.push(bucket(rollups, 'class6-12'));
  if (CLASS_GROUPS.has(top) || top === 'class12cbse') targets.push(bucket(rollups, 'class-notes'));
  if (top === 'class12cbse') {
    targets.push(bucket(rollups, 'class12cbse-all'));
    if (CBSE_PCMB.has(seg[1])) targets.push(bucket(rollups, 'class12cbse-pcmb'));
    if (CBSE_LANG.has(seg[1])) targets.push(bucket(rollups, 'class12cbse-languages'));
  }

  if (parseError) {
    invalidJsonFiles.push(`${rel} (${parseError.slice(0, 80)})`);
    for (const s of targets) { s.files++; s.invalidJson++; }
    continue;
  }

  let kind = 'other';
  let mcqs = [], sqs = [], lqs = [];
  if (Array.isArray(parsed)) {
    const papers = parsed.filter((p) => p && typeof p === 'object' && (Array.isArray(p.mcqs) || Array.isArray(p.shortQuestions) || Array.isArray(p.longQuestions)));
    if (papers.length) {
      kind = 'modelPapers';
      for (const p of papers) {
        mcqs.push(...(Array.isArray(p.mcqs) ? p.mcqs : []));
        sqs.push(...(Array.isArray(p.shortQuestions) ? p.shortQuestions : []));
        lqs.push(...(Array.isArray(p.longQuestions) ? p.longQuestions : []));
      }
      for (const s of targets) s.modelPapers += papers.length;
    }
  } else if (parsed && typeof parsed === 'object') {
    const isBank = BANK_GROUPS.has(top) && 'mcqs' in parsed;
    const isChapter = !isBank && ('mcqs' in parsed || 'fullNotesHtml' in parsed || 'fullNotesHtmlEn' in parsed || 'titleHindi' in parsed || 'titleEnglish' in parsed);
    if (isBank || isChapter) {
      kind = isBank ? 'bank' : 'chapter';
      for (const [key, arr] of [['mcqs', mcqs], ['shortQuestions', sqs], ['longQuestions', lqs]]) {
        if (key in parsed && !Array.isArray(parsed[key])) badQuestionArrays.push(`${rel} (${key} is ${parsed[key] === null ? 'null' : typeof parsed[key]}, not array)`);
      }
      mcqs = Array.isArray(parsed.mcqs) ? parsed.mcqs : [];
      sqs = Array.isArray(parsed.shortQuestions) ? parsed.shortQuestions : [];
      lqs = Array.isArray(parsed.longQuestions) ? parsed.longQuestions : [];
      if (isChapter) {
        const html = typeof parsed.fullNotesHtml === 'string' ? parsed.fullNotesHtml : '';
        const htmlEn = typeof parsed.fullNotesHtmlEn === 'string' ? parsed.fullNotesHtmlEn : '';
        const missId = !('id' in parsed) || parsed.id == null || parsed.id === '';
        const missMcqsKey = !('mcqs' in parsed);
        if (missId) missingIdFiles.push(rel);
        if (missMcqsKey) missingMcqsKeyFiles.push(rel);
        for (const s of targets) {
          s.chapterFiles++;
          s.htmlChars += html.length;
          s.htmlEnChars += htmlEn.length;
          if (!html.trim()) s.missingHtml++;
          if (!htmlEn.trim()) s.missingHtmlEn++;
          if (!hasDiagram(parsed, html, htmlEn)) s.missingDiagram++;
          if (!hasExpected2027(parsed)) s.missingExpected2027++;
          if (missId) s.missingId++;
          if (missMcqsKey) s.missingMcqsKey++;
        }
        const ncertTopics = Array.isArray(parsed.ncertTopics) ? parsed.ncertTopics : [];
        if (ncertTopics.length >= 2 && mcqs.length > 0) {
          const validTopicIds = new Set(ncertTopics.map((t) => String(t.id || '').trim()).filter(Boolean));
          const firstTopicId = String(ncertTopics[0].id || '').trim();
          const firstTopicCode = String(ncertTopics[0].code || '').trim();
          let missingTag = 0;
          let invalidTag = 0;
          let firstTopicCount = 0;
          for (const q of mcqs) {
            if (!q || typeof q !== 'object') continue;
            const tid = String(q.topicId || '').trim();
            const tc = String(q.topicCode || '').trim();
            if (!tid && !tc) {
              missingTag++;
            } else if (tid && validTopicIds.size > 0 && !validTopicIds.has(tid)) {
              invalidTag++;
            }
            if ((firstTopicId && tid === firstTopicId) || (firstTopicCode && (tc === firstTopicCode || tc.startsWith(`${firstTopicCode}.`)))) {
              firstTopicCount++;
            }
          }
          const isDump = ncertTopics.length >= 4 && mcqs.length >= 6 && firstTopicCount / mcqs.length >= 0.5;
          for (const s of targets) {
            s.topicIntegrity.missingTag += missingTag;
            s.topicIntegrity.invalidTag += invalidTag;
            if (isDump) s.topicIntegrity.chaptersWithTopicDump += 1;
          }
        }
      }
    }
  }

  for (const s of targets) {
    s.files++;
    if (kind === 'bank') s.bankFiles++;
    else if (kind === 'modelPapers') s.modelPaperFiles++;
    else if (kind === 'other') s.otherFiles++;
    for (const q of mcqs) if (q && typeof q === 'object') countMcq(s, q);
    for (const q of sqs) if (q && typeof q === 'object') countSqLq(s, q, 'sq');
    for (const q of lqs) if (q && typeof q === 'object') countSqLq(s, q, 'lq');
  }

  if (top === 'practice_bank' && kind === 'bank') {
    thinPractice.push({ file: rel, mcqs: mcqs.length, shortQuestions: sqs.length, longQuestions: lqs.length, total: mcqs.length + sqs.length + lqs.length });
  }
  if (top === 'neet_jee_bank' && kind === 'bank') {
    const segs = rel.split('/');
    // Aggregate chapter-split packs (`neet_jee_bank/<packId>/ch-N.json`) under their pack key.
    const packKey = segs.length >= 3 ? `${segs[0]}/${segs[1]}.json` : rel;
    if (!neetPerFile[packKey]) {
      neetPerFile[packKey] = { mcqs: 0, local: new Map() };
    }
    const bucket = neetPerFile[packKey];
    bucket.mcqs += mcqs.length;
    for (const q of mcqs) {
      const prefix = qText(q).trim().slice(0, 120);
      neetStems.set(prefix, (neetStems.get(prefix) || 0) + 1);
      bucket.local.set(prefix, (bucket.local.get(prefix) || 0) + 1);
    }
  }
}

for (const [k, bucket] of Object.entries(neetPerFile)) {
  const inClusters = [...bucket.local.values()].filter((v) => v > 1);
  neetPerFile[k] = {
    mcqs: bucket.mcqs,
    duplicateClusters: inClusters.length,
    questionsInDuplicateClusters: inClusters.reduce((a, b) => a + b, 0),
  };
}

// Load baseline BEFORE writing --out (self-comparison via default out must work).
let baseline = null;
if (BASELINE) {
  if (!fs.existsSync(BASELINE)) fail(`baseline not found at ${BASELINE}`);
  try { baseline = JSON.parse(fs.readFileSync(BASELINE, 'utf8')); } catch (err) { fail(`cannot parse baseline ${BASELINE}: ${err.message}`); }
}

const thinByMcq = thinPractice.filter((f) => f.mcqs < 30).sort((a, b) => a.file.localeCompare(b.file));
const thinByTotal = thinPractice.filter((f) => f.total < 30).sort((a, b) => a.file.localeCompare(b.file));
const neetClusterSizes = [...neetStems.values()].filter((v) => v > 1);
const neetStem = {
  totalMcqs: [...neetStems.values()].reduce((a, b) => a + b, 0),
  distinctStems120: neetStems.size,
  duplicateClusters: neetClusterSizes.length,
  questionsInDuplicateClusters: neetClusterSizes.reduce((a, b) => a + b, 0),
  maxClusterSize: neetStems.size ? Math.max(...neetStems.values()) : 0,
};
neetStem.pctInDuplicateClusters = pct1(neetStem.questionsInDuplicateClusters, neetStem.totalMcqs);

const report = {
  schema: 1,
  tool: 'audit-content-quality.mjs',
  generatedAt: new Date().toISOString(),
  dir: DIR,
  totalJsonFiles: jsonFiles.length,
  nonJsonFiles: allFiles.length - jsonFiles.length,
  definitions: {
    templateMcqT1: T_MCQ_T1, templateMcqT2: T_MCQ_T2, templateSq: T_SQ,
    templateSqEn: T_SQ_EN, templateSqUr: T_SQ_UR,
    templateLqBroad: `${T_LQ_BROAD_A} + ${T_LQ_BROAD_B}`, templateLqNarrow: T_LQ_NARROW,
    missingDiagram: 'no diagram.svgMarkup/svg/markup and no <svg in fullNotesHtml/fullNotesHtmlEn',
    stemPrefixChars: 120,
    thinPracticeBank: 'mcqs < 30 (primary); thinFilesByTotal uses mcq+sq+lq < 30',
  },
  totals: serialize(totals),
  groups: Object.fromEntries([...groups.keys()].sort().map((k) => [k, serialize(groups.get(k))])),
  rollups: Object.fromEntries([...rollups.keys()].sort().map((k) => [k, serialize(rollups.get(k))])),
  invalidJsonFiles, missingIdFiles, missingMcqsKeyFiles, badQuestionArrays,
  practiceBank: { thinFiles: thinByMcq, thinFilesByTotal: thinByTotal },
  neetJeeBank: { stemPrefix120: neetStem, perFile: neetPerFile },
};

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, `${JSON.stringify(report, null, 2)}\n`);

// ---- stdout ----
const pad = (v, n) => String(v).padStart(n);
const lpad = (v, n) => String(v).padEnd(n);
console.log(`[audit-content-quality] dir=${DIR}`);
console.log(`[audit-content-quality] jsonFiles=${jsonFiles.length} nonJson=${allFiles.length - jsonFiles.length} invalidJson=${invalidJsonFiles.length} -> ${OUT}`);
console.log('\nNotes per group (chapter files only for HTML/diagram/expected2027):');
console.log(`${lpad('group', 28)} ${pad('files', 6)} ${pad('ch', 5)} ${pad('avgHtml', 8)} ${pad('avgHtmlEn', 9)} ${pad('missHtml', 8)} ${pad('missEn', 7)} ${pad('missDiag', 8)} ${pad('missExp27', 9)}`);
function printNotesRow(name, s) {
  console.log(`${lpad(name, 28)} ${pad(s.files, 6)} ${pad(s.chapterFiles, 5)} ${pad(s.avgHtmlChars, 8)} ${pad(s.avgHtmlEnChars, 9)} ${pad(s.missingHtml, 8)} ${pad(s.missingHtmlEn, 7)} ${pad(s.missingDiagram, 8)} ${pad(s.missingExpected2027, 9)}`);
}
for (const [name, s] of Object.entries(report.groups)) printNotesRow(name, s);
printNotesRow('TOTAL', report.totals);
console.log('\nRollups (plan §1 comparable):');
for (const [name, s] of Object.entries(report.rollups)) printNotesRow(`rollup:${name}`, s);

console.log('\nQuestions + template ratios (missing = canonical field absent/empty; see JSON for *Semantic alias-aware counts):');
console.log(`${lpad('group', 28)} ${pad('mcq', 7)} ${pad('tmpl%', 6)} ${pad('sq', 6)} ${pad('tmpl%', 6)} ${pad('lq', 5)} ${pad('tmpl%', 6)}  missMcq(expl/qEn/optEn/explEn)  missSq(qEn/apEn)  missLq(qEn/apEn)`);
function printQRow(name, s) {
  console.log(
    `${lpad(name, 28)} ${pad(s.mcq, 7)} ${pad(s.templateMcqPct, 6)} ${pad(s.sq, 6)} ${pad(s.templateSqPct, 6)} ${pad(s.lq, 5)} ${pad(s.templateLqPct, 6)}  ` +
    `${s.mcqMissing.explanation}/${s.mcqMissing.questionEn}/${s.mcqMissing.optionsEn}/${s.mcqMissing.explanationEn}  ` +
    `${s.sqMissing.questionEn}/${s.sqMissing.answerPointsEn}  ${s.lqMissing.questionEn}/${s.lqMissing.answerPointsEn}`
  );
}
for (const [name, s] of Object.entries(report.groups)) printQRow(name, s);
printQRow('TOTAL', report.totals);
for (const [name, s] of Object.entries(report.rollups)) printQRow(`rollup:${name}`, s);

for (const name of ['practice_bank', 'neet_jee_bank']) {
  const s = report.groups[name];
  if (!s) continue;
  console.log(`\n${name}: mcq=${s.mcq} mcqMissingYear=${s.mcqMissingYear}`);
  console.log(`  difficulty: ${JSON.stringify(s.difficulty)}`);
  console.log(`  source: ${JSON.stringify(s.source)}`);
}
console.log(`\npractice_bank thin files (mcq<30): ${thinByMcq.length} [byTotal<30: ${thinByTotal.length}]`);
for (const f of thinByMcq) console.log(`  thin ${f.file} mcq=${f.mcqs} sq=${f.shortQuestions} lq=${f.longQuestions} total=${f.total}`);
console.log(`neet_jee_bank stem-prefix(120): distinct=${neetStem.distinctStems120} duplicateClusters=${neetStem.duplicateClusters} questionsInClusters=${neetStem.questionsInDuplicateClusters}/${neetStem.totalMcqs} (${neetStem.pctInDuplicateClusters}%) maxCluster=${neetStem.maxClusterSize}`);
for (const [file, s] of Object.entries(neetPerFile)) {
  console.log(`  ${file} mcq=${s.mcqs} clusters>1=${s.duplicateClusters} inClusters=${s.questionsInDuplicateClusters} (${pct1(s.questionsInDuplicateClusters, s.mcqs)}%)`);
}
console.log(`\nTopic-tag integrity (chapters with >=2 ncertTopics): missingTag=${report.totals.topicIntegrity.missingTag} invalidTag=${report.totals.topicIntegrity.invalidTag} chaptersWithTopicDump=${report.totals.topicIntegrity.chaptersWithTopicDump}`);
console.log(`questionType distribution: ${JSON.stringify(report.totals.questionType)}`);
console.log(`\nSchema sanity: invalidJson=${invalidJsonFiles.length} missingId=${missingIdFiles.length} missingMcqsKey=${missingMcqsKeyFiles.length} badQuestionArrays=${badQuestionArrays.length}`);
for (const f of invalidJsonFiles.slice(0, 20)) console.log(`  invalid ${f}`);
for (const f of [...missingIdFiles, ...missingMcqsKeyFiles, ...badQuestionArrays].slice(0, 20)) console.log(`  schema ${f}`);

// ---- baseline comparison ----
let regressions = 0;
if (baseline) {
  const metricsOf = (b) => ({
    templateMcqPct: b.templateMcqPct, templateSqPct: b.templateSqPct, templateLqPct: b.templateLqPct,
    missingHtml: b.missingHtml, missingHtmlEn: b.missingHtmlEn,
    mcqMissingExplanation: b.mcqMissing.explanation, mcqMissingQuestionEn: b.mcqMissing.questionEn,
    mcqMissingOptionsEn: b.mcqMissing.optionsEn, mcqMissingExplanationEn: b.mcqMissing.explanationEn,
    sqMissingQuestionEn: b.sqMissing.questionEn, sqMissingAnswerPointsEn: b.sqMissing.answerPointsEn,
    lqMissingQuestionEn: b.lqMissing.questionEn, lqMissingAnswerPointsEn: b.lqMissing.answerPointsEn,
  });
  const scopes = [['TOTAL', report.totals, baseline.totals]];
  for (const [k, v] of Object.entries(report.groups)) scopes.push([`group:${k}`, v, baseline.groups?.[k]]);
  for (const [k, v] of Object.entries(report.rollups)) scopes.push([`rollup:${k}`, v, baseline.rollups?.[k]]);
  const lines = [];
  for (const [label, cur, base] of scopes) {
    if (!base) { lines.push(`  new bucket ${label} (no baseline)`); continue; }
    const cm = metricsOf(cur);
    const bm = metricsOf(base);
    for (const key of Object.keys(cm)) {
      const d = Math.round((cm[key] - bm[key]) * 10) / 10;
      if (d === 0) continue;
      const isRegression = d > 0;
      if (isRegression) regressions++;
      lines.push(`  ${isRegression ? 'REGRESSION' : 'improved  '} ${label}.${key}: ${bm[key]} -> ${cm[key]} (${d > 0 ? '+' : ''}${d})`);
    }
  }
  console.log(`\nBaseline comparison vs ${BASELINE}: ${lines.length ? '' : 'no deltas'}`);
  for (const l of lines) console.log(l);
  if (failOnRegression && regressions > 0) {
    console.error(`[audit-content-quality] FAIL: ${regressions} regression(s) vs baseline ${BASELINE}`);
    process.exit(1);
  }
  console.log(`[audit-content-quality] baseline check ${regressions ? `passed with ${regressions} regression(s) reported (not failing: --fail-on-regression off)` : 'PASSED (no regressions)'}`);
} else if (failOnRegression) {
  console.log('\n[audit-content-quality] --fail-on-regression set but no baseline found at --out path; skipping comparison.');
}
console.log(`[audit-content-quality] wrote ${OUT}`);
