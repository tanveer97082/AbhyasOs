#!/usr/bin/env node
/**
 * retag-question-topics.mjs — Accurate NCERT topic/sub-topic re-tagging +
 * additive questionType tagging for chapter JSON files.
 *
 * Fixes collapsed legacy tags (e.g. >50% of chapter MCQs dumped into t1/1.1 or
 * dipole questions tagged under Conductors & Insulators) by matching every
 * MCQ, SQ, and LQ (including expected2027) strictly against chapter.ncertTopics
 * using HTML/LaTeX-cleaned bilingual text, domain cue rules, and stopwords.
 *
 * Additive & backward-compatible: never renames/removes existing content keys,
 * never fabricates exam years or citations, idempotent on re-run.
 *
 * Usage:
 *   node scripts/retag-question-topics.mjs --dir <notes_data-root> [--dry-run] [--report <json>]
 */
import fs from 'node:fs';
import path from 'node:path';

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'into', 'that', 'this', 'their', 'about',
  'between', 'based', 'basic', 'part', 'unit', 'units', 'chapter', 'ncert', 'bseb',
  'class', 'what', 'which', 'when', 'where', 'how', 'why', 'who', 'does', 'are',
  'was', 'were', 'has', 'have', 'had', 'will', 'would', 'can', 'could', 'should',
  'following', 'value', 'values', 'find', 'given', 'two', 'three', 'one', 'first',
  'second', 'main', 'formula', 'dimensional', 'dimension', 'define', 'state', 'write',
  'explain', 'type', 'types', 'properties', 'property', 'law', 'introduction',
  'overview', 'example', 'examples', 'solved', 'exercise', 'final', 'summary',
  'topic', 'section', 'question', 'questions', 'answer', 'correct', 'option',
  'ratio', 'equal', 'due', 'body', 'point', 'space', 'free', 'case', 'form',
  'placed', 'taken', 'respectively', 'always', 'never', 'si', 'use', 'using',
  'expression', 'derive', 'describe', 'principle', 'its', 'act', 'acting', 'inside',
  'outside', 'near', 'any', 'uniform', 'short', 'long', 'infinite', 'plane',
  'एवं', 'और', 'के', 'का', 'की', 'में', 'पर', 'से', 'को', 'द्वारा', 'एक', 'तथा',
  'है', 'हैं', 'था', 'थे', 'थी', 'होता', 'होती', 'होते', 'किया', 'जाता', 'क्या',
  'कौन', 'क्यों', 'कब', 'कहाँ', 'कैसे', 'निम्न', 'निम्नलिखित', 'लिए', 'साथ',
  'सभी', 'किसी', 'कोई', 'नहीं', 'मात्रक', 'विमा', 'विमीय', 'सूत्र', 'मान',
  'अध्याय', 'टॉपिक', 'भूमिका', 'परिचय', 'उदाहरण', 'अभ्यास', 'प्रश्न', 'उत्तर',
  'प्रकार', 'गुण', 'नियम', 'परिभाषा', 'सही', 'बीच', 'क्रमशः', 'रूप', 'अंतिम',
  'اور', 'کے', 'کی', 'کا', 'میں', 'پر', 'سے', 'کو', 'ہے', 'ہیں', 'ایک', 'کیا',
]);

// High-precision domain cues keyed by topic English/Hindi match regex -> question regex
const CONCEPT_CUES = [
  // Class 12 Physics Ch 1 — ordered from most specific application to general
  { topicRe: /dipole in a uniform|एकसमान बाह्य क्षेत्र में द्विध्रुव/i, qRe: /torque|rotating an electric dipole|stable equilibrium.*dipole|dipole.*uniform.*field|τ\s*=|बल-आघूर्ण|बलाघूर्ण|θ\s*=\s*90/i, boost: 95 },
  { topicRe: /electric flux|वैद्युत फ्लक्स/i, qRe: /electric flux|φ_?e|ϕ_?e|वैद्युत फ्लक्स|फ्लक्स|enclosed inside a closed/i, boost: 92 },
  { topicRe: /gauss.?s law|गाउस का नियम/i, qRe: /gauss|गाउस|spherical shell|hollow spherical|infinite.*plane|infinitely long|linear charge.*field|अपरिमित|अनंत.*समतल|खोखले गोलीय/i, boost: 90 },
  { topicRe: /continuous charge distribution|सतत आवेश वितरण/i, qRe: /surface charge density|volume charge density|linear charge density|पृष्ठ आवेश घनत्व|आयतन आवेश घनत्व|रेखीय आवेश घनत्व|\(σ\)|\(λ\)|\(ρ\)/i, boost: 88 },
  { topicRe: /coulomb.?s law|कूलॉम का नियम/i, qRe: /coulomb.?s law|कूलॉम|permittivity|ε₀|\\epsilon_0|वैद्युतशीलता|force between two point charges|replaces air between two point charges/i, boost: 86 },
  { topicRe: /basic properties of electric charge|वैद्युत आवेश के मूल गुण/i, qRe: /quantiz|quantis|quantum of electric charge|क्वांटीकरण|क्वान्टीकरण|conservation of charge|आवेश संरक्षण|how many electrons|stat.?coulomb|e\.s\.u\.|minimum possible free charge/i, boost: 86 },
  { topicRe: /electric field lines|वैद्युत क्षेत्र रेखा/i, qRe: /field lines|क्षेत्र रेखाएँ|बल रेखाएँ|never intersect.*field/i, boost: 86 },
  { topicRe: /electric dipole|वैद्युत द्विध्रुव/i, qRe: /\bdipole\b|द्विध्रुव|axial|equatorial|अक्षीय|निरक्षीय|dipole moment|द्विध्रुव आघूर्ण/i, boost: 72 },
  { topicRe: /charging by induction|प्रेरण द्वारा आवेशन/i, qRe: /charging by induction|प्रेरण द्वारा आवेशन|inducing body/i, boost: 86 },
  { topicRe: /conductors and insulators|चालक तथा विद्युतरोधी/i, qRe: /conductors? and insulators?|dielectric constant.*metal|dielectric constant.*conductor|चालक तथा विद्युतरोधी|धातु.*परावैद्युतांक/i, boost: 82 },
  { topicRe: /electric field(?! lines)|वैद्युत क्षेत्र(?! रेखा)/i, qRe: /electric field intensity|वैद्युत क्षेत्र की तीव्रता|dimension.*electric field|unit.*electric field|electron enters perpendicular.*field/i, boost: 55 },
  { topicRe: /electric charge|वैद्युत आवेश/i, qRe: /glass rod.*silk|काँच की छड़|unit of electric charge|dimensional formula of electric charge|आवेश का.*मात्रक|आवेश की.*विमा/i, boost: 60 },

  // Class 12 Physics Ch 2 — ordered from most specific application to general
  { topicRe: /van de graaff|वान डे ग्राफ/i, qRe: /van de graaff|वान डे ग्राफ/i, boost: 98 },
  { topicRe: /energy stored in a capacitor|संधारित्र में संचित ऊर्जा/i, qRe: /energy density|energy stored|संचित ऊर्जा|ऊर्जा घनत्व|redistribution of charge|loss of energy|common potential|उभयनिष्ठ विभव/i, boost: 92 },
  { topicRe: /combination of capacitors|संधारित्रों का संयोजन/i, qRe: /in series|in parallel|equivalent capacitance|श्रेणीक्रम|समानांतर|समतुल्य धारिता|coalesce|big drop/i, boost: 92 },
  { topicRe: /effect of dielectric on capacitance|संधारित्र.*परावैद्युत का प्रभाव/i, qRe: /dielectric.*parallel plate|dielectric.*capacitor|partially filled.*dielectric|dielectric slab.*capacit|परावैद्युत.*संधारित्र|आंशिक रूप से.*परावैद्युत|disconnected charged capacitor/i, boost: 92 },
  { topicRe: /parallel plate capacitor|समानांतर प्लेट संधारित्र/i, qRe: /factors.*capacitance|capacitance of a parallel plate capacitor depend|समानांतर प्लेट संधारित्र.*निर्भर/i, boost: 82 },
  { topicRe: /capacitors and capacitance|संधारित्र तथा धारिता/i, qRe: /1 farad|capacitance of.*earth|spherical conductor.*radius|unit of.*capacitance|dimensional formula of.*capacitance|पृथ्वी की धारिता|गोलीय चालक.*धारिता|फैराड/i, boost: 80 },
  { topicRe: /dielectrics and polarisation|परावैद्युत तथा ध्रुवण/i, qRe: /dielectric strength|breakdown potential|polar and non-polar|induced charge.*dielectric|परावैद्युत सामर्थ्य|भंजन विभवांतर|ध्रुवीय.*अध्रुवीय|role of a dielectric|dielectric constant.*metal|dielectric constant.*conductor/i, boost: 86 },
  { topicRe: /electrostatics of conductors|चालकों की स्थिरवैद्युतिकी/i, qRe: /electrostatic shielding|स्थिरवैद्युत परिरक्षण|inside a conductor|cavity.*conductor/i, boost: 88 },
  { topicRe: /potential energy in an external field|बाह्य क्षेत्र में स्थितिज ऊर्जा/i, qRe: /potential energy.*dipole|stable equilibrium.*dipole|द्विध्रुव की स्थितिज ऊर्जा|electron enters perpendicular.*electric field|इलेक्ट्रॉन.*वैद्युत क्षेत्र के लम्बवत्/i, boost: 92 },
  { topicRe: /equipotential surfaces|समविभव पृष्ठ/i, qRe: /equipotential|समविभव|angle.*field lines.*equipotential|never intersect.*equipotential/i, boost: 92 },
  { topicRe: /potential due to an electric dipole|द्विध्रुव के कारण विभव/i, qRe: /potential.*dipole|equatorial.*potential|द्विध्रुव.*विभव/i, boost: 92 },
  { topicRe: /potential due to a point charge|बिंदु आवेश के कारण विभव/i, qRe: /potential.*point charge|distance.*μc.*potential|बिंदु आवेश.*विभव/i, boost: 90 },
  { topicRe: /electrostatic potential|स्थिरवैद्युत विभव|वैद्युत विभव/i, qRe: /potential gradient|विभव प्रवणता|electron.?volt|1\s*ev\b|1\s*mev\b|\bmev\b.*joule|unit.*electric potential|dimensional formula.*potential|potential.*earth|dV\/dx|relation between electric field.*potential|relation between electric potential.*electric field/i, boost: 72 },
];

function argValue(name) {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : '';
}
function fail(msg) {
  console.error(`[retag-question-topics] ERROR: ${msg}`);
  process.exit(1);
}
if (process.argv.includes('--help') || process.argv.includes('-h')) {
  console.log('Usage: node scripts/retag-question-topics.mjs --dir <notes_data-root> [--dry-run] [--report <json>]');
  process.exit(0);
}

const dryRun = process.argv.includes('--dry-run');
const DIR = path.resolve(argValue('--dir') || process.env.PUBLISH_SOURCE_DIR || '');
if (!DIR || !fs.existsSync(DIR)) fail('--dir <notes_data-root> is required and must exist.');
const REPORT = argValue('--report') ? path.resolve(argValue('--report')) : '';

function stripMarkup(raw) {
  return String(raw || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\\[a-zA-Z]+/g, ' ')
    .replace(/[{}$]/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(raw) {
  return stripMarkup(raw)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
}

function detectQuestionType(q) {
  const text = [q.question, q.questionEn, q.q].filter((x) => typeof x === 'string' && x.trim()).join('\n');
  if (/अभिकथन|assertion[\s\S]{0,120}reason|both\s+\(?A\)?\s+and\s+\(?R\)?/i.test(text)) return 'assertion-reason';
  if (/कथन\s*[-–:]?\s*(I{1,3}|IV|1|2)\b|निम्नलिखित कथनों|कथनों पर विचार|consider the following statements|which of the following statements/i.test(text)) return 'statement';
  if (/case\s*study|case-based|source-based|passage|अनुच्छेद|गद्यांश/i.test(text)) return 'case-based';
  if (/calculate|compute|numeric value|गणना कीजिए|गणना करें|find\s+the\s+(?:value|magnitude)|मान ज्ञात/i.test(text) && /\d/.test(text)) return 'numerical';
  return 'mcq';
}

function questionTextForMatch(q) {
  const main = stripMarkup(`${q.question || ''} ${q.questionEn || ''} ${q.q || ''}`);
  const opts = stripMarkup(`${(q.options || []).join(' ')} ${(q.optionsEn || []).join(' ')} ${(q.answerPoints || []).join(' ')} ${(q.answerPointsEn || []).join(' ')}`);
  return { mainLower: main.toLowerCase(), optsLower: opts.toLowerCase() };
}

function chooseBestTopic(q, ncertTopics) {
  const { mainLower, optsLower } = questionTextForMatch(q);
  const both = `${mainLower} ${optsLower}`;
  if (!mainLower && !optsLower) return null;

  let best = null;
  let bestScore = 0;
  let bestSubId = '';

  for (const t of ncertTopics) {
    const tLabel = `${t.titleEn || ''} ${t.titleHi || ''}`;
    const tTokens = Array.from(new Set(tokenize(tLabel)));
    let cueScore = 0;
    let score = 0;

    // 1. Domain concept cues (highest precision; never steal into Introduction/Overview)
    const isIntro = /^\s*(introduction|overview|भूमिका|परिचय)\b/i.test(t.titleEn || '') || /^\s*(भूमिका|परिचय)\b/i.test(t.titleHi || '');
    if (!isIntro) {
      for (const cue of CONCEPT_CUES) {
        if (cue.topicRe.test(tLabel) && cue.qRe.test(mainLower)) {
          cueScore = Math.max(cueScore, cue.boost);
        } else if (cue.topicRe.test(tLabel) && cue.qRe.test(optsLower)) {
          cueScore = Math.max(cueScore, Math.round(cue.boost * 0.45));
        }
      }
    }

    // 2. Direct topic title keyword overlap (tie-breaker & generic fallback)
    for (const w of tTokens) {
      if (mainLower.includes(w)) score += w.length >= 6 ? 6 : 4;
      else if (optsLower.includes(w)) score += w.length >= 6 ? 2 : 1;
    }

    // 3. Exact sub-topic match (additive bonus & subTopicId)
    let topSubId = '';
    let topSubScore = 0;
    for (const st of Array.isArray(t.subTopics) ? t.subTopics : []) {
      const stLabel = `${st.titleEn || ''} ${st.titleHi || ''}`;
      let stScore = 0;
      for (const w of tokenize(stLabel)) {
        if (mainLower.includes(w)) stScore += w.length >= 6 ? 4 : 2;
        else if (optsLower.includes(w)) stScore += 1;
      }
      if (stScore > topSubScore) {
        topSubScore = stScore;
        topSubId = st.id || '';
      }
    }
    if (topSubScore >= 4) score += Math.min(8, topSubScore);

    // 4. Full phrase bonus
    const enTitle = String(t.titleEn || '').trim().toLowerCase();
    const hiTitle = String(t.titleHi || '').trim().toLowerCase();
    if (enTitle.length >= 6 && both.includes(enTitle)) score += 10;
    if (hiTitle.length >= 5 && both.includes(hiTitle)) score += 10;

    const total = cueScore > 0 ? cueScore + Math.min(20, Math.round(score * 0.25)) : score;
    if (total > bestScore) {
      bestScore = total;
      best = t;
      bestSubId = topSubScore >= 4 ? topSubId : '';
    }
  }

  // Only assign/update when we have genuine confidence
  if (!best || bestScore < 6) return null;
  return { topicId: best.id, topicCode: best.code, subTopicId: bestSubId, score: bestScore };
}

function walkJson(dir, base = dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walkJson(full, base, out);
    else if (e.isFile() && e.name.endsWith('.json')) out.push(path.relative(base, full).replace(/\\/g, '/'));
  }
  return out;
}

const stats = {
  filesScanned: 0,
  chapterFilesWithTopics: 0,
  filesChanged: 0,
  questionsRetagged: 0,
  questionsUnchanged: 0,
  questionsSkippedLowConf: 0,
  questionTypeAdded: 0,
  changes: [],
};

for (const rel of walkJson(DIR)) {
  const full = path.join(DIR, rel);
  let doc;
  try {
    doc = JSON.parse(fs.readFileSync(full, 'utf8'));
  } catch {
    continue;
  }
  stats.filesScanned++;
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) continue;
  const topics = Array.isArray(doc.ncertTopics) ? doc.ncertTopics : [];
  if (topics.length < 2) continue;
  stats.chapterFilesWithTopics++;

  let fileChanged = false;
  const arrays = [
    ['mcqs', doc.mcqs, true],
    ['shortQuestions', doc.shortQuestions, false],
    ['longQuestions', doc.longQuestions, false],
    ['expected2027.mcqs', doc.expected2027?.mcqs, true],
    ['expected2027.shortQuestions', doc.expected2027?.shortQuestions, false],
    ['expected2027.longQuestions', doc.expected2027?.longQuestions, false],
  ];

  for (const [label, arr, isMcq] of arrays) {
    if (!Array.isArray(arr)) continue;
    for (const q of arr) {
      if (!q || typeof q !== 'object') continue;
      if (isMcq && !q.questionType) {
        q.questionType = detectQuestionType(q);
        stats.questionTypeAdded++;
        fileChanged = true;
      }
      const match = chooseBestTopic(q, topics);
      if (!match) {
        stats.questionsSkippedLowConf++;
        continue;
      }
      const prevId = String(q.topicId || '');
      const prevCode = String(q.topicCode || '');
      if (prevId !== match.topicId || prevCode !== match.topicCode) {
        q.topicId = match.topicId;
        q.topicCode = match.topicCode;
        if (match.subTopicId) q.subTopicId = match.subTopicId;
        stats.questionsRetagged++;
        fileChanged = true;
        if (stats.changes.length < 300) {
          stats.changes.push({
            file: rel,
            list: label,
            id: q.id || '',
            from: `${prevId || '-'}|${prevCode || '-'}`,
            to: `${match.topicId}|${match.topicCode}`,
            score: match.score,
            q: stripMarkup(q.questionEn || q.question || '').slice(0, 80),
          });
        }
      } else {
        stats.questionsUnchanged++;
      }
    }
  }

  if (fileChanged) {
    stats.filesChanged++;
    if (!dryRun) {
      const orig = fs.readFileSync(full, 'utf8');
      const pretty = /\n\s+"/.test(orig.slice(0, 2000));
      fs.writeFileSync(
        full,
        pretty ? `${JSON.stringify(doc, null, 2)}${orig.endsWith('\n') ? '\n' : ''}` : `${JSON.stringify(doc)}${orig.endsWith('\n') ? '\n' : ''}`,
      );
    }
  }
}

if (REPORT) {
  fs.mkdirSync(path.dirname(REPORT), { recursive: true });
  fs.writeFileSync(REPORT, `${JSON.stringify(stats, null, 2)}\n`);
}

console.log(`[retag-question-topics] dir=${DIR} mode=${dryRun ? 'dry-run' : 'APPLY'}`);
console.log(
  `[retag-question-topics] scanned=${stats.filesScanned} withTopics=${stats.chapterFilesWithTopics} filesChanged=${stats.filesChanged} retagged=${stats.questionsRetagged} unchanged=${stats.questionsUnchanged} lowConfSkipped=${stats.questionsSkippedLowConf} questionTypeAdded=${stats.questionTypeAdded}`,
);
for (const c of stats.changes.slice(0, 30)) {
  console.log(`  ${c.file} ${c.list} ${c.id}: ${c.from} -> ${c.to} (s=${c.score}) | ${c.q}`);
}
