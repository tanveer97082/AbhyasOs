#!/usr/bin/env node
/**
 * normalize-content-schema.mjs — Phase 1A deterministic schema normalization
 * (docs/NOTES-QUESTION-ENRICHMENT-PLAN.md Phase 1 item 4 + §4 safety rules).
 * Additive/backward-compatible only: never renames/removes existing keys,
 * never fabricates content (missing year/source/difficulty stay missing;
 * unknown difficulty values are left untouched and reported).
 *
 * Scope (by top-level group under --dir):
 *  - practice_bank, neet_jee_bank, model_papers (all question objects under
 *    mcqs/shortQuestions/longQuestions, incl. nested expected2027 arrays):
 *    a. difficulty: trim + lowercase values in the canonical set
 *       {easy, medium, hard, vvi, ncert} (Easy->easy, Medium->medium,
 *       Hard->hard). Unknown values (e.g. "normal") left untouched + reported.
 *       Consumer check (apps/web): DifficultyMode='board'|'ncert'|'vvi' and
 *       classifyMcqLayer() lowercases difficulty/source before matching, and
 *       the only exact-match UI filter compares against lowercase
 *       'ncert'/'vvi'/'pyq'/'expected2027' — lowercase canonical is the
 *       jointly supported case (class-notes banks already lowercase).
 *    b. source: ONLY obvious case/whitespace/punctuation variants of the same
 *       label are merged (explicit map below: "NCERT Exemplar" ->
 *       "ncert-exemplar"); other labels are retained verbatim (provenance
 *       distinctions such as "Board High-Yield" vs "board" preserved) and
 *       listed in the report for an orchestrator decision.
 *    c. questionType (MCQs only, only when absent/empty): conservative stem
 *       detection in order assertion-reason > statement > case-based >
 *       numerical > mcq, over question+questionEn. Existing questionType
 *       never overwritten. (Legacy `qtype` in neet_jee_bank is inventoried
 *       in the report but NOT used — spec mandates stem detection.)
 *    d. model_papers longQuestions only: answerPoints <- answer,
 *       answerPointsEn <- answerEn when canonical absent/empty. String
 *       values are wrapped in a one-element array because the canonical
 *       type is string[] (packages/shared/types/appTypes.ts SubjectiveItem)
 *       and app consumers call .map/.join on it. Legacy keys kept.
 *  - english, hindi, urdu, physics (root legacy migration, additive copy):
 *    e. MCQ: explanation <- exp, explanationEn <- expEn when present and
 *       canonical absent/empty. SQ/LQ: answerPoints <- a|answer,
 *       answerPointsEn <- aEn|answerEn (strings wrapped in [string]).
 *       Legacy keys kept. No other fields touched in these groups.
 *
 * Idempotent: a second non-dry run makes 0 changes.
 * Usage: node scripts/normalize-content-schema.mjs --dir <notes-publish>
 *          [--dry-run] [--report <path>]
 * Default mode without --dry-run APPLIES changes in place. --dry-run prints
 * counts and writes nothing (report file still written if --report given;
 * without --report nothing is written at all). Stdlib only.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const BANK_GROUPS = new Set(['practice_bank', 'neet_jee_bank', 'model_papers']);
const ROOT_LEGACY_GROUPS = new Set(['english', 'hindi', 'urdu', 'physics']);
const CANONICAL_DIFFICULTY = new Set(['easy', 'medium', 'hard', 'vvi', 'ncert']);
// Obvious case/whitespace/punctuation variant of the same label only.
const SOURCE_MERGE_MAP = new Map([['NCERT Exemplar', 'ncert-exemplar']]);
const QUESTION_KINDS = new Set(['mcqs', 'shortQuestions', 'longQuestions']);

function argValue(name) {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : '';
}
function fail(msg) {
  console.error(`[normalize-content-schema] ERROR: ${msg}`);
  process.exit(1);
}
if (process.argv.includes('--help') || process.argv.includes('-h')) {
  console.log('Usage: node scripts/normalize-content-schema.mjs --dir <notes-publish> [--dry-run] [--report <path>]');
  process.exit(0);
}
const dryRun = process.argv.includes('--dry-run');
const DIR = path.resolve(argValue('--dir') || process.env.PUBLISH_SOURCE_DIR || '');
if (!DIR || !fs.existsSync(DIR)) fail(`--dir <notes-publish> required and must exist (got "${argValue('--dir') || DIR}")`);
const REPORT = argValue('--report') ? path.resolve(argValue('--report')) : '';

function isPresent(v) {
  if (typeof v === 'string') return v.trim().length > 0;
  if (Array.isArray(v)) return v.length > 0 && v.some((x) => (typeof x === 'string' ? x.trim().length > 0 : x != null));
  return v != null && v !== '';
}
function toPoints(v) {
  // Canonical answerPoints/answerPointsEn are string[]; wrap legacy strings.
  return typeof v === 'string' ? [v] : Array.isArray(v) ? [...v] : v;
}
function bump(map, key) {
  const k = key == null || key === '' ? '(missing)' : String(key);
  map.set(k, (map.get(k) || 0) + 1);
}
function sortedObject(map) {
  return Object.fromEntries([...map.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])));
}
function newGroupStats() {
  return {
    filesScanned: 0, filesChanged: 0, questions: 0, mcqs: 0,
    difficultyBefore: new Map(), difficultyAfter: new Map(),
    sourceBefore: new Map(), sourceAfter: new Map(),
    qtypeBefore: new Map(), questionTypeExisting: 0,
    difficultyMapped: {}, difficultyUnknown: new Map(),
    sourceMerged: {}, sourceRetained: new Map(),
    questionTypeAdded: {},
    modelLqAnswerPointsAdded: 0, modelLqAnswerPointsEnAdded: 0,
    legacyAdded: { explanation: 0, explanationEn: 0, answerPoints: 0, answerPointsEn: 0 },
  };
}
function valueOf(obj, key) {
  return key in obj && obj[key] != null && obj[key] !== '' ? obj[key] : '(missing)';
}

function detectQuestionType(q) {
  const text = [q.question, q.questionEn, q.q].filter((x) => typeof x === 'string' && x.trim()).join('\n');
  const isAR = [
    /अभिकथन/.test(text),
    /assertion[\s\S]{0,120}reason/i.test(text),
    /both\s+\(?A\)?\s+and\s+\(?R\)?/i.test(text),
    /\(\s*A\s*\)[\s\S]{0,400}\(\s*R\s*\)/.test(text) && /(Assertion|Reason|अभिकथन|कारण)/.test(text),
    (/(Assertion|कथन\s*\(\s*A\s*\)|कथन\s+A\b)/.test(text) && /(Reason|कारण\s*\(\s*R\s*\)|कारण\s+R\b)/.test(text)),
  ].some(Boolean);
  if (isAR) return 'assertion-reason';
  if (
    /कथन\s*[-–:]?\s*(I{1,3}|IV|1|2)\b/.test(text) ||
    /निम्नलिखित कथनों/.test(text) ||
    /कथनों पर विचार/.test(text) ||
    /multi-statement|consider the following statements|which of the following statements/i.test(text)
  ) return 'statement';
  if (/case\s*study|case-based|source-based|passage|अनुच्छेद|गद्यांश/i.test(text)) return 'case-based';
  if (
    /calculate|compute|numeric value|गणना कीजिए|गणना करें|गणना करके/i.test(text) ||
    (/(मान ज्ञात|ज्ञात करें|ज्ञात कीजिए|find\s+the\s+(?:value|magnitude))/i.test(text) && /\d/.test(text))
  ) return 'numerical';
  return 'mcq';
}

function normalizeDifficulty(q, s) {
  if (!('difficulty' in q) || typeof q.difficulty !== 'string') return 0;
  const raw = q.difficulty;
  const lower = raw.trim().toLowerCase();
  if (CANONICAL_DIFFICULTY.has(lower)) {
    if (raw !== lower) {
      q.difficulty = lower;
      const k = `${raw}->${lower}`;
      s.difficultyMapped[k] = (s.difficultyMapped[k] || 0) + 1;
      return 1;
    }
    return 0;
  }
  bump(s.difficultyUnknown, raw);
  return 0;
}
function normalizeSource(q, s) {
  if (!('source' in q) || typeof q.source !== 'string') return 0;
  const raw = q.source;
  const collapsed = raw.trim().replace(/\s+/g, ' ');
  const target = SOURCE_MERGE_MAP.get(collapsed) ?? SOURCE_MERGE_MAP.get(raw) ?? collapsed;
  if (target !== raw) {
    q.source = target;
    const k = `${raw}->${target}`;
    s.sourceMerged[k] = (s.sourceMerged[k] || 0) + 1;
    return 1;
  }
  bump(s.sourceRetained, raw);
  return 0;
}
function fillCanonical(q, canonicalKey, sourceKeys) {
  if (isPresent(q[canonicalKey])) return 0;
  for (const sk of sourceKeys) {
    if (isPresent(q[sk])) {
      q[canonicalKey] = canonicalKey.startsWith('answerPoints') ? toPoints(q[sk]) : q[sk];
      return 1;
    }
  }
  return 0;
}

function inventoryQuestion(q, kind, s, phase) {
  const dMap = phase === 'before' ? s.difficultyBefore : s.difficultyAfter;
  const sMap = phase === 'before' ? s.sourceBefore : s.sourceAfter;
  bump(dMap, valueOf(q, 'difficulty'));
  bump(sMap, valueOf(q, 'source'));
  if (kind === 'mcqs' && phase === 'before') bump(s.qtypeBefore, valueOf(q, 'qtype'));
}

function transformBankQuestion(q, kind, group, s) {
  let changes = 0;
  inventoryQuestion(q, kind, s, 'before');
  s.questions++;
  if (kind === 'mcqs') s.mcqs++;
  changes += normalizeDifficulty(q, s);
  changes += normalizeSource(q, s);
  if (kind === 'mcqs') {
    if (isPresent(q.questionType)) {
      s.questionTypeExisting++;
    } else {
      const qt = detectQuestionType(q);
      q.questionType = qt;
      s.questionTypeAdded[qt] = (s.questionTypeAdded[qt] || 0) + 1;
      changes++;
    }
  }
  if (group === 'model_papers' && kind === 'longQuestions') {
    if (fillCanonical(q, 'answerPoints', ['answer'])) { s.modelLqAnswerPointsAdded++; changes++; }
    if (fillCanonical(q, 'answerPointsEn', ['answerEn'])) { s.modelLqAnswerPointsEnAdded++; changes++; }
  }
  inventoryQuestion(q, kind, s, 'after');
  return changes;
}

function transformLegacyQuestion(q, kind, s) {
  inventoryQuestion(q, kind, s, 'before');
  s.questions++;
  if (kind === 'mcqs') {
    s.mcqs++;
    let c = 0;
    if (fillCanonical(q, 'explanation', ['exp'])) { s.legacyAdded.explanation++; c++; }
    if (fillCanonical(q, 'explanationEn', ['expEn'])) { s.legacyAdded.explanationEn++; c++; }
    inventoryQuestion(q, kind, s, 'after');
    return c;
  }
  let c = 0;
  if (fillCanonical(q, 'answerPoints', ['a', 'answer'])) { s.legacyAdded.answerPoints++; c++; }
  if (fillCanonical(q, 'answerPointsEn', ['aEn', 'answerEn'])) { s.legacyAdded.answerPointsEn++; c++; }
  inventoryQuestion(q, kind, s, 'after');
  return c;
}

// walkQuestionArrays: recurse parsed JSON; transform items under
// mcqs/shortQuestions/longQuestions wherever they appear (handles
// model_papers top-level paper arrays and nested expected2027 objects).
function walk(node, group, s, isBank) {
  let changes = 0;
  if (Array.isArray(node)) {
    for (const child of node) changes += walk(child, group, s, isBank);
  } else if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      if (QUESTION_KINDS.has(k) && Array.isArray(v)) {
        for (const item of v) {
          if (item && typeof item === 'object' && !Array.isArray(item)) {
            changes += isBank ? transformBankQuestion(item, k, group, s) : transformLegacyQuestion(item, k, s);
          }
        }
      } else {
        changes += walk(v, group, s, isBank);
      }
    }
  }
  return changes;
}

function walkFiles(dir, base = dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walkFiles(full, base, out);
    else if (e.isFile() && e.name.endsWith('.json')) out.push(path.relative(base, full).replace(/\\/g, '/'));
  }
  return out;
}

// ---- pass 1: parse everything in scope; abort before writing on any error
const relFiles = walkFiles(DIR).filter((rel) => {
  const top = rel.split('/')[0];
  return BANK_GROUPS.has(top) || ROOT_LEGACY_GROUPS.has(top);
});
const parsedFiles = new Map();
const parseErrors = [];
for (const rel of relFiles) {
  try {
    parsedFiles.set(rel, JSON.parse(fs.readFileSync(path.join(DIR, rel), 'utf8')));
  } catch (err) {
    parseErrors.push(`${rel} (${err.message.slice(0, 120)})`);
  }
}
if (parseErrors.length) fail(`JSON parse errors, aborting without changes: ${parseErrors.slice(0, 10).join('; ')}`);

// ---- pass 2: transform in memory
const groups = new Map();
const bucket = (g) => {
  if (!groups.has(g)) groups.set(g, newGroupStats());
  return groups.get(g);
};
const filesChangedList = [];
const pendingWrites = [];
for (const rel of relFiles) {
  const group = rel.split('/')[0];
  const s = bucket(group);
  s.filesScanned++;
  const parsed = parsedFiles.get(rel);
  const changes = walk(parsed, group, s, BANK_GROUPS.has(group));
  if (changes > 0) {
    s.filesChanged++;
    filesChangedList.push(rel);
    const originalText = fs.readFileSync(path.join(DIR, rel), 'utf8');
    const pretty = /\n\s+"/.test(originalText.slice(0, 2000));
    const out = pretty
      ? `${JSON.stringify(parsed, null, 2)}${originalText.endsWith('\n') ? '\n' : ''}`
      : `${JSON.stringify(parsed)}${originalText.endsWith('\n') ? '\n' : ''}`;
    pendingWrites.push({ rel, out });
  }
}

// ---- write (non-dry only)
if (!dryRun) {
  for (const { rel, out } of pendingWrites) fs.writeFileSync(path.join(DIR, rel), out);
}

function serializeGroup(s) {
  return {
    filesScanned: s.filesScanned, filesChanged: s.filesChanged,
    questions: s.questions, mcqs: s.mcqs,
    difficultyBefore: sortedObject(s.difficultyBefore), difficultyAfter: sortedObject(s.difficultyAfter),
    sourceBefore: sortedObject(s.sourceBefore), sourceAfter: sortedObject(s.sourceAfter),
    qtypeBefore: sortedObject(s.qtypeBefore), questionTypeExisting: s.questionTypeExisting,
    difficultyMapped: s.difficultyMapped, difficultyUnknown: sortedObject(s.difficultyUnknown),
    sourceMerged: s.sourceMerged, sourceRetained: sortedObject(s.sourceRetained),
    questionTypeAdded: s.questionTypeAdded,
    modelLqAnswerPointsAdded: s.modelLqAnswerPointsAdded,
    modelLqAnswerPointsEnAdded: s.modelLqAnswerPointsEnAdded,
    legacyAdded: s.legacyAdded,
  };
}
const totals = {
  filesScanned: 0, filesChanged: 0, questions: 0, mcqs: 0,
  difficultyMapped: {}, sourceMerged: {}, questionTypeAdded: {},
  modelLqAnswerPointsAdded: 0, modelLqAnswerPointsEnAdded: 0,
  legacyAdded: { explanation: 0, explanationEn: 0, answerPoints: 0, answerPointsEn: 0 },
  difficultyUnknown: new Map(),
};
for (const s of groups.values()) {
  totals.filesScanned += s.filesScanned; totals.filesChanged += s.filesChanged;
  totals.questions += s.questions; totals.mcqs += s.mcqs;
  for (const [k, v] of Object.entries(s.difficultyMapped)) totals.difficultyMapped[k] = (totals.difficultyMapped[k] || 0) + v;
  for (const [k, v] of Object.entries(s.sourceMerged)) totals.sourceMerged[k] = (totals.sourceMerged[k] || 0) + v;
  for (const [k, v] of Object.entries(s.questionTypeAdded)) totals.questionTypeAdded[k] = (totals.questionTypeAdded[k] || 0) + v;
  totals.modelLqAnswerPointsAdded += s.modelLqAnswerPointsAdded;
  totals.modelLqAnswerPointsEnAdded += s.modelLqAnswerPointsEnAdded;
  for (const k of Object.keys(totals.legacyAdded)) totals.legacyAdded[k] += s.legacyAdded[k];
  for (const [k, v] of s.difficultyUnknown) totals.difficultyUnknown.set(k, (totals.difficultyUnknown.get(k) || 0) + v);
}
const report = {
  schema: 1, tool: 'normalize-content-schema.mjs',
  generatedAt: new Date().toISOString(), dir: DIR, dryRun,
  totals: { ...totals, difficultyUnknown: sortedObject(totals.difficultyUnknown) },
  groups: Object.fromEntries([...groups.keys()].sort().map((k) => [k, serializeGroup(groups.get(k))])),
  filesChanged: filesChangedList,
  unmapped: {
    difficultyUnknown: sortedObject(totals.difficultyUnknown),
    note: 'Difficulty values outside {easy,medium,hard,vvi,ncert} and retained source labels need an orchestrator decision; nothing was guessed.',
  },
};
if (REPORT) {
  fs.mkdirSync(path.dirname(REPORT), { recursive: true });
  fs.writeFileSync(REPORT, `${JSON.stringify(report, null, 2)}\n`);
}
console.log(`[normalize-content-schema] dir=${DIR} mode=${dryRun ? 'dry-run (no writes)' : 'APPLY'}`);
console.log(`[normalize-content-schema] filesScanned=${totals.filesScanned} files${dryRun ? 'WouldChange' : 'Changed'}=${totals.filesChanged} questions=${totals.questions} mcqs=${totals.mcqs}`);
console.log(`  difficultyMapped=${JSON.stringify(totals.difficultyMapped)} unknown=${JSON.stringify(sortedObject(totals.difficultyUnknown))}`);
console.log(`  sourceMerged=${JSON.stringify(totals.sourceMerged)}`);
console.log(`  questionTypeAdded=${JSON.stringify(totals.questionTypeAdded)}`);
console.log(`  modelLq answerPointsAdded=${totals.modelLqAnswerPointsAdded} answerPointsEnAdded=${totals.modelLqAnswerPointsEnAdded}`);
console.log(`  legacyAdded=${JSON.stringify(totals.legacyAdded)}`);
for (const [g, s] of Object.entries(report.groups)) {
  console.log(`  [${g}] files=${s.filesScanned} changed=${s.filesChanged} diffMapped=${JSON.stringify(s.difficultyMapped)} srcMerged=${JSON.stringify(s.sourceMerged)} qtAdded=${JSON.stringify(s.questionTypeAdded)} qtExisting=${s.questionTypeExisting} legacy=${JSON.stringify(s.legacyAdded)} modelLq=${s.modelLqAnswerPointsAdded}/${s.modelLqAnswerPointsEnAdded}`);
  console.log(`    difficultyAfter=${JSON.stringify(s.difficultyAfter)}`);
  console.log(`    sourceAfter=${JSON.stringify(s.sourceAfter)}`);
}
if (REPORT) console.log(`[normalize-content-schema] report -> ${REPORT}`);
