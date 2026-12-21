/**
 * Master Question Bank Expansion & Sub-Topic Tagging Orchestrator
 * Expands PCBM subjects to 1,000+ unique MCQs each and Language subjects (Hindi/English/Urdu) to 500+ unique MCQs each,
 * tags every chapter & practice_bank MCQ with exact chapterId/topicId/subTopicId/topicCode/layer/level,
 * sanitizes all math HTML (zero raw LaTeX backslashes), and verifies 100% sub-topic coverage.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { sanitizeMathHtml, layerToMeta } from './lib/mcq-helpers.mjs';
import { generatePhysicsBank } from './lib/physics-bank.mjs';
import { generateChemistryBank } from './lib/chemistry-bank.mjs';
import { generateBiologyBank } from './lib/biology-bank.mjs';
import { generateBiologyBankExt } from './lib/biology-bank-ext.mjs';
import { generateMathsBank } from './lib/maths-bank.mjs';
import { generateMathsBankExt, generateChemistryBankExt, generateLanguageExtraBank } from './lib/maths-chem-ext.mjs';
import { generateHindiBank, generateEnglishBank, generateUrduBank } from './lib/language-banks.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const NOTES_DIR = path.join(ROOT, 'apps', 'android', 'app', 'src', 'main', 'assets', 'notes_data');
const PB_DIR = path.join(NOTES_DIR, 'practice_bank');
const TAXONOMY_PATH = path.join(NOTES_DIR, 'topic_taxonomy.json');

const taxonomy = JSON.parse(fs.readFileSync(TAXONOMY_PATH, 'utf8'));

function normalizeStem(s) {
  return String(s || '')
    .replace(/<[^>]+>/g, ' ')
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f\u0600-\u06ff]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildTaxonomyIndex(subjectId) {
  const bySubTopic = new Map();
  const byChapter = new Map();
  const subObj = taxonomy[subjectId] || {};
  for (const chKey of Object.keys(subObj)) {
    const chNum = Number(chKey);
    const list = [];
    for (const tp of subObj[chKey] || []) {
      for (const st of tp.subTopics || []) {
        const kwText = `${tp.titleEn || ''} ${tp.titleHi || ''} ${st.titleEn || ''} ${st.titleHi || ''}`.toLowerCase();
        const keywords = kwText
          .split(/[^a-z0-9\u0900-\u097f\u0600-\u06ff]+/)
          .filter((w) => w.length >= 3);
        const rec = {
          chapterId: chNum,
          topicId: tp.id,
          topicCode: st.code || tp.code || `${chNum}.1`,
          subTopicId: st.id,
          titleEn: st.titleEn || '',
          titleHi: st.titleHi || '',
          keywords: [...new Set(keywords)]
        };
        bySubTopic.set(st.id, rec);
        list.push(rec);
      }
    }
    byChapter.set(chNum, list);
  }
  return { bySubTopic, byChapter };
}

function matchBestSubTopic(mcq, chNum, taxIdx) {
  if (mcq.subTopicId && taxIdx.bySubTopic.has(mcq.subTopicId)) {
    return taxIdx.bySubTopic.get(mcq.subTopicId);
  }
  const candidates = taxIdx.byChapter.get(chNum) || [];
  if (!candidates.length) return null;
  const hay = `${mcq.question || ''} ${mcq.questionEn || ''} ${mcq.explanation || ''} ${mcq.explanationEn || ''}`.toLowerCase();
  let best = candidates[0];
  let bestScore = -1;
  for (const cand of candidates) {
    let score = 0;
    for (const kw of cand.keywords) {
      if (hay.includes(kw)) score += kw.length >= 6 ? 3 : 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = cand;
    }
  }
  return best;
}

function inferLayer(mcq) {
  if (mcq.layer >= 1 && mcq.layer <= 4) return Number(mcq.layer);
  if (typeof mcq.level === 'string') {
    const m = mcq.level.match(/L([1-4])/i);
    if (m) return Number(m[1]);
  }
  if (mcq.difficulty === 'easy') return 1;
  if (mcq.difficulty === 'hard') return 4;
  if (mcq.difficulty === 'vvi' || mcq.source === 'vvi' || mcq.source === 'board') return 3;
  return 2;
}

function cleanAndTagMcq(raw, subjectId, chNum, chapterTitles, taxIdx, idxSeed) {
  const cid = Number(raw.chapterId || chNum || 1);
  const rec = matchBestSubTopic(raw, cid, taxIdx) || (taxIdx.byChapter.get(cid) || [])[0];
  const layer = inferLayer(raw);
  const meta = layerToMeta(layer);
  const titles = chapterTitles[cid] || { hi: `अध्याय ${cid}`, en: `Chapter ${cid}` };

  const qHi = sanitizeMathHtml(raw.question || raw.questionEn || '');
  const qEn = sanitizeMathHtml(raw.questionEn || raw.question || '');
  const optsHi = (raw.options || raw.optionsEn || []).slice(0, 4).map((o) => sanitizeMathHtml(String(o)));
  const optsEn = (raw.optionsEn || raw.options || []).slice(0, 4).map((o) => sanitizeMathHtml(String(o)));
  while (optsHi.length < 4) optsHi.push(`विकल्प ${optsHi.length + 1}`);
  while (optsEn.length < 4) optsEn.push(optsHi[optsEn.length]);

  const ci = Math.max(0, Math.min(3, Number(raw.correctIndex ?? 0)));

  return {
    id: raw.id || `${subjectId}-ch${cid}-${idxSeed}`,
    chapterId: cid,
    chapterTitle: raw.chapterTitle || titles.hi,
    chapterTitleEn: raw.chapterTitleEn || titles.en,
    topicId: rec ? rec.topicId : (raw.topicId || `${subjectId}-${cid}-t1`),
    subTopicId: rec ? rec.subTopicId : (raw.subTopicId || `${subjectId}-${cid}-t1-s1`),
    topicCode: rec ? rec.topicCode : (raw.topicCode || `${cid}.1.1`),
    layer: meta.layer,
    level: meta.level,
    difficulty: raw.difficulty || meta.difficulty,
    source: raw.source || meta.source,
    ...(raw.year ? { year: raw.year } : {}),
    question: qHi,
    questionEn: qEn,
    options: optsHi,
    optionsEn: optsEn,
    correctIndex: ci,
    explanation: sanitizeMathHtml(raw.explanation || raw.explanationEn || ''),
    explanationEn: sanitizeMathHtml(raw.explanationEn || raw.explanation || '')
  };
}

const langExtras = generateLanguageExtraBank();

const SUBJECTS = ['physics', 'chemistry', 'biology', 'mathematics', 'hindi', 'english', 'urdu'];
const LATEX_RE = /\\(vec|frac|tau|theta|alpha|beta|gamma|Delta|int|oint|sum|sqrt|times|cdot|pm|le|ge|neq|pi|sigma|rho|lambda|mu|omega)\b/;

let totalGrand = 0;
let latexViolations = 0;

for (const sub of SUBJECTS) {
  const taxIdx = buildTaxonomyIndex(sub);
  const subDir = path.join(NOTES_DIR, sub);
  const chapterTitles = {};
  const chFiles = fs.readdirSync(subDir).filter((f) => /^ch\d+\.json$/.test(f)).sort();

  const seenStems = new Set();
  const subTopicCounts = new Map();
  for (const stId of taxIdx.bySubTopic.keys()) subTopicCounts.set(stId, 0);

  let chMcqTotal = 0;

  // 1. Tag and sanitize ALL chapter embedded MCQs in place
  for (const f of chFiles) {
    const chPath = path.join(subDir, f);
    const chObj = JSON.parse(fs.readFileSync(chPath, 'utf8'));
    const cid = Number(chObj.id || parseInt(f.replace(/\D/g, ''), 10));
    chapterTitles[cid] = {
      hi: chObj.title || chObj.titleHi || `अध्याय ${cid}`,
      en: chObj.titleEn || chObj.title || `Chapter ${cid}`
    };

    if (Array.isArray(chObj.mcqs)) {
      chObj.mcqs = chObj.mcqs.map((m, i) => {
        const cleaned = cleanAndTagMcq(m, sub, cid, chapterTitles, taxIdx, `cm${i + 1}`);
        seenStems.add(normalizeStem(cleaned.questionEn || cleaned.question));
        if (subTopicCounts.has(cleaned.subTopicId)) {
          subTopicCounts.set(cleaned.subTopicId, subTopicCounts.get(cleaned.subTopicId) + 1);
        }
        chMcqTotal++;
        return cleaned;
      });
    }
    if (chObj.expected2027 && Array.isArray(chObj.expected2027.mcqs)) {
      chObj.expected2027.mcqs = chObj.expected2027.mcqs.map((m, i) => {
        const cleaned = cleanAndTagMcq(m, sub, cid, chapterTitles, taxIdx, `ex${i + 1}`);
        seenStems.add(normalizeStem(cleaned.questionEn || cleaned.question));
        if (subTopicCounts.has(cleaned.subTopicId)) {
          subTopicCounts.set(cleaned.subTopicId, subTopicCounts.get(cleaned.subTopicId) + 1);
        }
        chMcqTotal++;
        return cleaned;
      });
    }
    fs.writeFileSync(chPath, JSON.stringify(chObj, null, 2), 'utf8');
  }

  // 2. Load existing practice_bank and merge with newly generated subject bank
  const pbPath = path.join(PB_DIR, `${sub}.json`);
  const pbObj = JSON.parse(fs.readFileSync(pbPath, 'utf8'));
  const existingPbMcqs = Array.isArray(pbObj.mcqs) ? pbObj.mcqs : [];

  let generated = [];
  if (sub === 'physics') generated = generatePhysicsBank();
  else if (sub === 'chemistry') generated = [...generateChemistryBank(), ...generateChemistryBankExt()];
  else if (sub === 'biology') generated = [...generateBiologyBank(), ...generateBiologyBankExt()];
  else if (sub === 'mathematics') generated = [...generateMathsBank(), ...generateMathsBankExt()];
  else if (sub === 'hindi') generated = [...generateHindiBank(chapterTitles), ...langExtras.hindi];
  else if (sub === 'english') generated = [...generateEnglishBank(chapterTitles), ...langExtras.english];
  else if (sub === 'urdu') generated = [...generateUrduBank(chapterTitles), ...langExtras.urdu];

  const mergedPb = [];
  let seq = 1;
  const pushUnique = (raw) => {
    const cleaned = cleanAndTagMcq(raw, sub, raw.chapterId || 1, chapterTitles, taxIdx, `pb${seq}`);
    const stem = normalizeStem(cleaned.questionEn || cleaned.question);
    if (!stem || seenStems.has(stem)) return false;
    // Validate 4 distinct options & zero raw LaTeX
    const optSet = new Set(cleaned.optionsEn.map((o) => o.toLowerCase()));
    if (optSet.size < 4) return false;
    const allText = `${cleaned.question} ${cleaned.questionEn} ${cleaned.options.join(' ')} ${cleaned.optionsEn.join(' ')} ${cleaned.explanation} ${cleaned.explanationEn}`;
    if (LATEX_RE.test(allText)) {
      latexViolations++;
      return false;
    }
    seenStems.add(stem);
    mergedPb.push(cleaned);
    seq++;
    if (subTopicCounts.has(cleaned.subTopicId)) {
      subTopicCounts.set(cleaned.subTopicId, subTopicCounts.get(cleaned.subTopicId) + 1);
    }
    return true;
  };

  for (const m of existingPbMcqs) pushUnique(m);
  for (const m of generated) pushUnique(m);

  // Preserve shortQuestions & longQuestions cleanly
  const outPb = {
    subjectId: sub,
    totalMcqs: mergedPb.length,
    mcqs: mergedPb,
    shortQuestions: pbObj.shortQuestions || [],
    longQuestions: pbObj.longQuestions || []
  };
  fs.writeFileSync(pbPath, JSON.stringify(outPb, null, 2), 'utf8');

  const zeroSubTopics = [...subTopicCounts.entries()].filter(([, cnt]) => cnt === 0).map(([id]) => id);
  const layerDist = [1, 2, 3, 4].map((l) => mergedPb.filter((q) => q.layer === l).length);
  const totalForSub = mergedPb.length + chMcqTotal;
  totalGrand += totalForSub;

  console.log(
    `${sub.toUpperCase().padEnd(12)} | practice_bank=${String(mergedPb.length).padStart(4)} | chapterMCQs=${String(chMcqTotal).padStart(3)} | TOTAL=${String(totalForSub).padStart(4)} | subTopics=${taxIdx.bySubTopic.size - zeroSubTopics.length}/${taxIdx.bySubTopic.size} | L1/L2/L3/L4=${layerDist.join('/')}`
  );
  if (zeroSubTopics.length) {
    console.log(`   WARNING zero-coverage subTopics in ${sub}:`, zeroSubTopics);
  }
}

console.log(`\nGRAND TOTAL UNIQUE MCQs (Chapter + Practice Bank): ${totalGrand} | LaTeX violations: ${latexViolations}`);
