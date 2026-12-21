#!/usr/bin/env node
/**
 * Generate topic-wise, NCERT line-by-line all-type question banks for PCMB
 * (Class 10, 11 CBSE+BSEB, 12) and merge them into practice_bank files so
 * Fast Revision flashcards/tests get >= TARGET_PER_CHAPTER questions/chapter.
 *
 * Question types: term->definition MCQ, definition->term MCQ, True/False,
 * Fill-in-the-blank, Statement-based (I/II/III), Assertion-Reason, Match.
 * All facts are taken from the app's own NCERT chapter notes
 * (definitions, key-point lines, important facts, note sentences).
 *
 * Usage: node scripts/generate-pcm-alltypes.mjs [--reset]
 *   --reset  remove previously generated '-at-' questions before regenerating
 * Writes both apps/web/public/notes_data/practice_bank/<id>.json and the Android copy.
 *
 * NEET/JEE-only mode (questions live ONLY inside NEET/JEE sections):
 *   node scripts/generate-pcm-alltypes.mjs --neet-jee [--target-subject=3000]
 *   - First strips '-at-' generated questions back out of the shared board
 *     practice_bank files (board banks return to their original authored set).
 *   - Then builds notes_data/neet_jee_bank/<subject><11|12>.json with at
 *     least --target-subject (default 3000) questions per subject-level,
 *     used only by the NEET/JEE chapter-wise practice sections.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, 'apps', 'web', 'public', 'notes_data');
const ANDROID_DIR = path.join(ROOT, 'apps', 'android', 'app', 'src', 'main', 'assets', 'notes_data');
const TARGET_PER_CHAPTER = 105;
const RESET = process.argv.includes('--reset');
const NEETJEE_MODE = process.argv.includes('--neet-jee');
const KEEP_BOARD = process.argv.includes('--keep-board');
const targetSubjectArg = process.argv.find((a) => a.startsWith('--target-subject='));
const TARGET_PER_SUBJECT = targetSubjectArg ? Math.max(500, Number(targetSubjectArg.split('=')[1]) || 3000) : 3000;

// NEET/JEE-only subject levels: indexId (for chapter titles) -> output file stem.
const NEETJEE_SUBJECTS = [
  { indexId: 'physicscb11', out: 'neet-physics11', exam: 'NEET' },
  { indexId: 'physics', out: 'neet-physics12', exam: 'NEET' },
  { indexId: 'chemistrycb11', out: 'neet-chemistry11', exam: 'NEET' },
  { indexId: 'chemistry', out: 'neet-chemistry12', exam: 'NEET' },
  { indexId: 'biologycb11', out: 'neet-biology11', exam: 'NEET' },
  { indexId: 'biology', out: 'neet-biology12', exam: 'NEET' },
  { indexId: 'physicscb11', out: 'jee-physics11', exam: 'JEE' },
  { indexId: 'physics', out: 'jee-physics12', exam: 'JEE' },
  { indexId: 'chemistrycb11', out: 'jee-chemistry11', exam: 'JEE' },
  { indexId: 'chemistry', out: 'jee-chemistry12', exam: 'JEE' },
  { indexId: 'mathematicscb11', out: 'jee-mathematics11', exam: 'JEE' },
  { indexId: 'mathematics', out: 'jee-mathematics12', exam: 'JEE' },
];

function stripGeneratedFromBoardBanks() {
  for (const sid of PCMB_SUBJECTS) {
    for (const dir of [PUBLIC_DIR, ANDROID_DIR]) {
      const p = path.join(dir, 'practice_bank', `${sid}.json`);
      try {
        const bank = loadJson(p);
        const kept = (bank.mcqs || []).filter((m) => !String(m.id || '').includes('-at-'));
        if (kept.length !== (bank.mcqs || []).length) {
          fs.writeFileSync(p, JSON.stringify({ ...bank, totalMcqs: kept.length, mcqs: kept }), 'utf8');
          console.log(`[strip] ${sid}: board bank restored to ${kept.length} questions`);
        }
      } catch {
        /* missing bank: skip */
      }
    }
  }
}

const PCMB_SUBJECTS = [
  'physics10', 'chemistry10', 'mathematics10', 'biology10',
  'physicscb11', 'chemistrycb11', 'mathematicscb11', 'biologycb11',
  'physicsbseb11', 'chemistrybseb11', 'mathematicsbseb11', 'biologybseb11',
  'physics', 'chemistry', 'mathematics', 'biology',
];

// ---------- deterministic RNG ----------
function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function shuffled(arr, rng) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function pick(arr, rng) { return arr[Math.floor(rng() * arr.length)]; }
function sample(arr, n, rng) { return shuffled(arr, rng).slice(0, n); }

function stripHtml(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}
function sentencesFromHtml(html) {
  const text = stripHtml(html);
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 40 && s.length <= 220 && !/https?:|www\./i.test(s) && /[a-zA-Z\u0900-\u097F]/.test(s))
    .slice(0, 40);
}
function normQ(s) {
  return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 220);
}

// ---------- fact extraction ----------
function extractFacts(chapter) {
  const facts = []; // {termEn, defEn, termHi, defHi}
  const seen = new Set();
  const addFact = (termEn, defEn, termHi, defHi) => {
    const tEn = String(termEn || '').trim();
    const dEn = String(defEn || '').trim();
    if (!tEn || !dEn || dEn.length < 12) return;
    const key = normQ(tEn);
    if (seen.has(key)) return;
    seen.add(key);
    facts.push({
      termEn: tEn,
      defEn: dEn,
      termHi: String(termHi || tEn).trim() || tEn,
      defHi: String(defHi || dEn).trim() || dEn,
    });
  };

  const defs = Array.isArray(chapter.definitions) ? chapter.definitions : [];
  const factsEn = Array.isArray(chapter.importantFactsEn) ? chapter.importantFactsEn : [];
  defs.forEach((d, i) => {
    addFact(d.englishTerm || d.term, factsEn[i] || d.definitionEn || '', d.term, d.definition || '');
  });

  const parsePoints = (groups) => {
    const out = [];
    for (const g of groups || []) {
      for (const p of g.points || []) {
        const m = String(p).match(/^([^:]{2,70}):\s*(.+)$/);
        if (m) out.push({ term: m[1].trim(), def: m[2].trim() });
      }
    }
    return out;
  };
  const enPoints = parsePoints(chapter.keyPointGroupsEn);
  const hiPoints = parsePoints(chapter.keyPointGroups);
  enPoints.forEach((p, i) => {
    const hi = hiPoints[i];
    addFact(p.term, p.def, hi ? hi.term : p.term, hi ? hi.def : p.def);
  });

  const sentenceFacts = [];
  const impEn = Array.isArray(chapter.importantFactsEn) ? chapter.importantFactsEn : [];
  const impHi = Array.isArray(chapter.importantFacts) ? chapter.importantFacts : [];
  impEn.forEach((s, i) => {
    const t = String(s || '').trim();
    if (t.length >= 25) sentenceFacts.push({ en: t, hi: String(impHi[i] || t).trim() });
  });
  const noteEn = sentencesFromHtml(chapter.fullNotesHtmlEn || '');
  const noteHi = sentencesFromHtml(chapter.fullNotesHtml || '');
  const noteSeen = new Set(sentenceFacts.map((s) => normQ(s.en).slice(0, 60)));
  noteEn.forEach((s, i) => {
    const key = normQ(s).slice(0, 60);
    if (noteSeen.has(key)) return;
    noteSeen.add(key);
    sentenceFacts.push({ en: s, hi: noteHi[i] && normQ(noteHi[i]).length > 10 ? noteHi[i] : s });
  });

  return { facts, sentenceFacts: sentenceFacts.slice(0, 45) };
}

// ---------- question builders ----------
function buildOptions(correct, wrongs, rng) {
  const all = [{ en: correct.en, hi: correct.hi, ok: true }, ...wrongs.map((w) => ({ en: w.en, hi: w.hi, ok: false }))];
  const ordered = shuffled(all, rng);
  return {
    optionsEn: ordered.map((o) => o.en),
    options: ordered.map((o) => o.hi),
    correctIndex: ordered.findIndex((o) => o.ok),
  };
}

const TRUE_FALSE_TEXTS = [
  { en: 'True', hi: 'सत्य' },
  { en: 'False', hi: 'असत्य' },
  { en: 'Partially true', hi: 'आंशिक रूप से सत्य' },
  { en: 'Cannot be determined', hi: 'निर्धारित नहीं किया जा सकता' },
];

const AR_OPTIONS = [
  { en: 'Both A and R are true and R correctly explains A', hi: 'A और R दोनों सत्य हैं और R, A की सही व्याख्या करता है' },
  { en: 'Both A and R are true but R does not correctly explain A', hi: 'A और R दोनों सत्य हैं लेकिन R, A की सही व्याख्या नहीं करता' },
  { en: 'A is true but R is false', hi: 'A सत्य है लेकिन R असत्य है' },
  { en: 'A is false but R is true', hi: 'A असत्य है लेकिन R सत्य है' },
];

function statementText(item, isEn) {
  return item.en;
}

function generators({ facts, sentenceFacts, subjectFacts, rng, examLevel = 'NEET', subject = '', chapterTitle = '' }) {
  const defPool = subjectFacts;
  const wrongDefs = (correctFact, n) => sample(defPool.filter((f) => f.termEn !== correctFact.termEn), n, rng);
  const wrongTerms = (correctFact, n) => sample(defPool.filter((f) => f.termEn !== correctFact.termEn), n, rng);

  const gens = [
    // 1) Term -> definition
    (i) => {
      const f = facts[i % facts.length];
      if (!f) return null;
      const wrongs = wrongDefs(f, 3);
      if (wrongs.length < 3) return null;
      const { optionsEn, options, correctIndex } = buildOptions({ en: f.defEn, hi: f.defHi }, wrongs.map((w) => ({ en: w.defEn, hi: w.defHi })), rng);
      return {
        qtype: 'mcq', level: 'easy',
        questionEn: `What is ${f.termEn}?`,
        question: `${f.termHi} किसे कहते हैं?`,
        optionsEn, options, correctIndex,
        explanationEn: `${f.termEn}: ${f.defEn}`,
        explanation: `${f.termHi}: ${f.defHi}`,
      };
    },
    // 2) Definition -> term
    (i) => {
      const f = facts[i % facts.length];
      if (!f) return null;
      const wrongs = wrongTerms(f, 3);
      if (wrongs.length < 3) return null;
      const { optionsEn, options, correctIndex } = buildOptions({ en: f.termEn, hi: f.termHi }, wrongs.map((w) => ({ en: w.termEn, hi: w.termHi })), rng);
      return {
        qtype: 'mcq', level: 'normal',
        questionEn: `The definition given above describes which term? — “${f.defEn}”`,
        question: `यह परिभाषा किस पद को दर्शाती है? — “${f.defHi}”`,
        optionsEn, options, correctIndex,
        explanationEn: `This is the definition of ${f.termEn}.`,
        explanation: `यह ${f.termHi} की परिभाषा है।`,
      };
    },
    // 3) True / False
    (i) => {
      const f = facts[i % facts.length];
      if (!f) return null;
      const makeTrue = i % 2 === 0;
      let stmtEn; let stmtHi; let correctIdx;
      if (makeTrue) {
        stmtEn = `${f.termEn}: ${f.defEn}`;
        stmtHi = `${f.termHi}: ${f.defHi}`;
        correctIdx = 0;
      } else {
        const other = pick(defPool.filter((x) => x.termEn !== f.termEn), rng);
        if (!other) return null;
        stmtEn = `${f.termEn}: ${other.defEn}`;
        stmtHi = `${f.termHi}: ${other.defHi}`;
        correctIdx = 1;
      }
      const ordered = shuffled(TRUE_FALSE_TEXTS.map((t, ti) => ({ ...t, ok: ti === correctIdx })), rng);
      return {
        qtype: 'true-false', level: makeTrue ? 'easy' : 'normal',
        questionEn: `State whether the following statement is True or False: “${stmtEn}”`,
        question: `बताइए कि निम्नलिखित कथन सत्य है या असत्य: “${stmtHi}”`,
        optionsEn: ordered.map((o) => o.en),
        options: ordered.map((o) => o.hi),
        correctIndex: ordered.findIndex((o) => o.ok),
        explanationEn: makeTrue ? `True — ${f.termEn}: ${f.defEn}` : `False — ${f.termEn} is defined as: ${f.defEn}`,
        explanation: makeTrue ? `सत्य — ${f.termHi}: ${f.defHi}` : `असत्य — ${f.termHi} की सही परिभाषा: ${f.defHi}`,
      };
    },
    // 4) Fill in the blank (term in definition; fallback: key word in an NCERT sentence)
    (i) => {
      const f = facts[i % facts.length];
      if (!f) return null;
      const blank = (text, term) => {
        const idx = text.toLowerCase().indexOf(String(term).toLowerCase());
        if (idx < 0) return null;
        return `${text.slice(0, idx)}____${text.slice(idx + term.length)}`;
      };
      const qEnBlank = blank(f.defEn, f.termEn);
      const qHiBlank = blank(f.defHi, f.termHi);
      if (qEnBlank && qHiBlank) {
        const wrongs = wrongTerms(f, 3);
        if (wrongs.length < 3) return null;
        const built = buildOptions({ en: f.termEn, hi: f.termHi }, wrongs.map((w) => ({ en: w.termEn, hi: w.termHi })), rng);
        return {
          qtype: 'fill-blank', level: 'easy',
          questionEn: `Fill in the blank: “${qEnBlank}”`,
          question: `रिक्त स्थान भरें: “${qHiBlank}”`,
          optionsEn: built.optionsEn, options: built.options, correctIndex: built.correctIndex,
          explanationEn: `The blank is filled by “${f.termEn}”.`,
          explanation: `रिक्त स्थान “${f.termHi}” से भरेगा।`,
        };
      }
      // Fallback: blank the longest content word of an NCERT sentence fact.
      const pool = sentenceFacts.length ? sentenceFacts : facts.map((x) => ({ en: `${x.termEn}: ${x.defEn}`, hi: `${x.termHi}: ${x.defHi}` }));
      const target = pool[i % pool.length];
      const words = [...target.en.matchAll(/[A-Za-z]{6,}/g)].map((m) => m[0]);
      const uniqWords = [...new Set(words)];
      if (uniqWords.length === 0) return null;
      const answerWord = uniqWords.sort((a, b) => b.length - a.length)[0];
      const otherWords = sample(pool.flatMap((s) => [...s.en.matchAll(/[A-Za-z]{6,}/g)].map((m) => m[0])).filter((w) => w.toLowerCase() !== answerWord.toLowerCase()), 3, rng);
      const uniqOthers = [...new Set(otherWords)].slice(0, 3);
      if (uniqOthers.length < 3) return null;
      const blankedEn = target.en.replace(new RegExp(answerWord, 'i'), '____');
      const built = buildOptions(
        { en: answerWord, hi: answerWord },
        uniqOthers.map((w) => ({ en: w, hi: w })),
        rng,
      );
      return {
        qtype: 'fill-blank', level: 'normal',
        questionEn: `Fill in the blank: “${blankedEn}”`,
        question: `रिक्त स्थान भरें: “${target.hi}” (सही शब्द चुनें)`,
        optionsEn: built.optionsEn, options: built.options, correctIndex: built.correctIndex,
        explanationEn: `Correct word: “${answerWord}” — full line: ${target.en}`,
        explanation: `सही शब्द: “${answerWord}” — पूरी पंक्ति: ${target.hi}`,
      };
    },
    // 5) Statement-based I / II / III
    (i) => {
      const pool = [
        ...facts.map((f) => ({ en: `${f.termEn}: ${f.defEn}`, hi: `${f.termHi}: ${f.defHi}`, termEn: f.termEn, termHi: f.termHi, defEn: f.defEn, defHi: f.defHi })),
        ...sentenceFacts.map((s) => ({ en: s.en, hi: s.hi, termEn: '', termHi: '', defEn: s.en, defHi: s.hi })),
      ];
      if (pool.length < 4) return null;
      const chosen = sample(pool, 3, rng);
      const falsePos = i % 4 === 3 ? -1 : Math.floor(rng() * 3); // 25% all-correct
      const stmtEn = [];
      const stmtHi = [];
      const truth = [];
      chosen.forEach((c, pos) => {
        if (pos === falsePos && c.termEn) {
          const other = pick(defPool.filter((x) => x.termEn !== c.termEn), rng);
          if (other) {
            stmtEn.push(`${c.termEn}: ${other.defEn}`);
            stmtHi.push(`${c.termHi || c.termEn}: ${other.defHi}`);
          } else {
            stmtEn.push(statementText(c, true)); stmtHi.push(c.hi);
          }
          truth.push(false);
        } else {
          stmtEn.push(statementText(c, true));
          stmtHi.push(c.hi);
          truth.push(true);
        }
      });
      const comboText = (tEn, tHi) => {
        const labels = ['I', 'II', 'III'];
        const trueLabels = labels.filter((_, k) => truth[k]);
        const mk = (arr) => (arr.length === 3 ? (tEn ? 'All three' : 'तीनों') : arr.join(' & '));
        void tEn; void tHi;
        return trueLabels.length === 3 ? mk(trueLabels) : trueLabels.join(' & ');
      };
      const comboLabel = (pattern) => {
        const en = pattern.length === 3 ? 'All three are correct' : pattern.length === 0 ? 'None is correct' : `${pattern.join(' & ')} ${pattern.length === 1 ? 'is' : 'are'} correct`;
        const hiParts = { I: 'I', II: 'II', III: 'III' };
        const hi = pattern.length === 3 ? 'तीनों सही हैं' : pattern.length === 0 ? 'कोई सही नहीं है' : `${pattern.map((p) => hiParts[p]).join(' & ')} सही ${pattern.length === 1 ? 'है' : 'हैं'}`;
        void hiParts;
        return { en, hi };
      };
      const patterns = [
        ['I', 'II', 'III'],
        ['I', 'II'],
        ['II', 'III'],
        ['I', 'III'],
        ['I'],
        ['II'],
      ];
      const correctPattern = ['I', 'II', 'III'].filter((_, k) => truth[k]);
      const correctCombo = comboLabel(correctPattern);
      const wrongCombos = sample(patterns.filter((p) => p.join() !== correctPattern.join()), 3, rng).map(comboLabel);
      const { optionsEn, options, correctIndex } = buildOptions(correctCombo, wrongCombos, rng);
      const roman = ['I', 'II', 'III'];
      return {
        qtype: 'statement', level: falsePos === -1 ? 'normal' : 'hard',
        questionEn: `Consider the following statements:\n${stmtEn.map((s, k) => `${roman[k]}. ${s}`).join('\n')}\nWhich of the statements given above is/are correct?`,
        question: `निम्नलिखित कथनों पर विचार करें:\n${stmtHi.map((s, k) => `${roman[k]}. ${s}`).join('\n')}\nउपरोक्त कथनों में से कौन-सा/से सही है/हैं?`,
        optionsEn, options, correctIndex,
        explanationEn: `Correct statements: ${correctPattern.length ? correctPattern.join(', ') : 'none'}. ${stmtEn.map((s, k) => `${roman[k]} ${truth[k] ? 'is correct' : 'is incorrect'}`).join('; ')}.`,
        explanation: `सही कथन: ${correctPattern.length ? correctPattern.join(', ') : 'कोई नहीं'}। ${stmtHi.map((s, k) => `${roman[k]} ${truth[k] ? 'सही है' : 'गलत है'}`).join('; ')}।`,
      };
      void comboText;
    },
    // 6) Assertion–Reason
    (i) => {
      if (facts.length < 2) return null;
      const aIdx = i % facts.length;
      const fA = facts[aIdx];
      const makeRFalse = i % 2 === 1;
      let fR = facts[(aIdx + 1 + Math.floor(rng() * (facts.length - 1))) % facts.length];
      if (fR === fA) fR = facts[(aIdx + 1) % facts.length];
      let rEn; let rHi; let correctIdx;
      if (makeRFalse) {
        const other = pick(defPool.filter((x) => x.termEn !== fR.termEn), rng);
        if (!other) return null;
        rEn = `${fR.termEn}: ${other.defEn}`;
        rHi = `${fR.termHi}: ${other.defHi}`;
        correctIdx = 2; // A true, R false
      } else {
        rEn = `${fR.termEn}: ${fR.defEn}`;
        rHi = `${fR.termHi}: ${fR.defHi}`;
        const aText = `${fA.termEn} ${fA.defEn}`.toLowerCase();
        const rTerm = fR.termEn.toLowerCase();
        const explains = aText.includes(rTerm) || fA.termEn.toLowerCase().includes(rTerm);
        correctIdx = explains ? 0 : 1;
      }
      const ordered = AR_OPTIONS.map((o, oi) => ({ ...o, ok: oi === correctIdx }));
      const shuffledOpts = shuffled(ordered, rng);
      return {
        qtype: 'assertion-reason', level: makeRFalse ? 'hard' : correctIdx === 0 ? 'hard' : 'normal',
        questionEn: `Assertion (A): ${fA.termEn} — ${fA.defEn}\nReason (R): ${rEn}`,
        question: `कथन (A): ${fA.termHi} — ${fA.defHi}\nकारण (R): ${rHi}`,
        optionsEn: shuffledOpts.map((o) => o.en),
        options: shuffledOpts.map((o) => o.hi),
        correctIndex: shuffledOpts.findIndex((o) => o.ok),
        explanationEn: makeRFalse
          ? `A is correct as per NCERT notes, but R is incorrect — ${fR.termEn} is actually defined as: ${fR.defEn}`
          : correctIdx === 0
            ? `Both are true and R correctly explains A (same NCERT topic group).`
            : `Both statements are correct individually, but R does not explain A.`,
        explanation: makeRFalse
          ? `A NCERT notes के अनुसार सही है, लेकिन R गलत है — ${fR.termHi} की सही परिभाषा: ${fR.defHi}`
          : correctIdx === 0
            ? `दोनों सत्य हैं और R, A की सही व्याख्या करता है (एक ही NCERT टॉपिक समूह)।`
            : `दोनों कथन अलग-अलग सही हैं, लेकिन R, A की व्याख्या नहीं करता।`,
      };
    },
    // 7) Match the following (4 pairs normally; 3 pairs where a chapter has fewer terms)
    (i) => {
      const pairCount = Math.min(4, facts.length);
      if (pairCount < 3) return null;
      const chosen = sample(facts, pairCount, rng);
      const defOrder = shuffled(chosen.map((_, k) => k), rng);
      const listIEn = chosen.map((f, k) => `${String.fromCharCode(97 + k)}. ${f.termEn}`).join('\n');
      const listIHi = chosen.map((f, k) => `${String.fromCharCode(97 + k)}. ${f.termHi}`).join('\n');
      const roman = ['(i)', '(ii)', '(iii)', '(iv)'];
      const listIIEn = defOrder.map((srcIdx, pos) => `${roman[pos]} ${chosen[srcIdx].defEn}`).join('\n');
      const listIIHi = defOrder.map((srcIdx, pos) => `${roman[pos]} ${chosen[srcIdx].defHi}`).join('\n');
      const correctCode = chosen.map((_, k) => defOrder.indexOf(k) + 1);
      const codeText = (code) => code.map((v, k) => `${String.fromCharCode(97 + k)}-${roman[v - 1]}`).join(', ');
      const wrongCodes = [];
      for (let t = 0; t < 12 && wrongCodes.length < 3; t += 1) {
        const cand = shuffled(correctCode, rng);
        if (cand.join() !== correctCode.join() && !wrongCodes.some((w) => w.join() === cand.join())) wrongCodes.push(cand);
      }
      if (wrongCodes.length < 3) return null;
      const correct = { en: codeText(correctCode), hi: codeText(correctCode) };
      const { optionsEn, options, correctIndex } = buildOptions(correct, wrongCodes.map((w) => ({ en: codeText(w), hi: codeText(w) })), rng);
      void i;
      return {
        qtype: 'match', level: examLevel === 'JEE' ? 'hard' : 'normal',
        questionEn: `Match List I with List II:\nList I\n${listIEn}\nList II\n${listIIEn}`,
        question: `सूची I का सूची II से मिलान करें:\nसूची I\n${listIHi}\nसूची II\n${listIIHi}`,
        optionsEn, options, correctIndex,
        explanationEn: `Correct match: ${codeText(correctCode)} — ${chosen.map((f) => `${f.termEn}: ${f.defEn}`).join(' | ')}`,
        explanation: `सही मिलान: ${codeText(correctCode)} — ${chosen.map((f) => `${f.termHi}: ${f.defHi}`).join(' | ')}`,
      };
    },
    // 8) Sentence-fact MCQ (NCERT line)
    (i) => {
      const pool = sentenceFacts.length ? sentenceFacts : facts.map((f) => ({ en: `${f.termEn}: ${f.defEn}`, hi: `${f.termHi}: ${f.defHi}` }));
      if (pool.length < 4) return null;
      const target = pool[i % pool.length];
      const wrongs = sample(pool.filter((s) => s.en !== target.en), 3, rng);
      if (wrongs.length < 3) return null;
      const { optionsEn, options, correctIndex } = buildOptions({ en: target.en, hi: target.hi }, wrongs, rng);
      return {
        qtype: 'mcq', level: 'easy',
        questionEn: 'According to the NCERT notes, which of the following statements is correct?',
        question: 'NCERT notes के अनुसार, निम्नलिखित में से कौन-सा कथन सही है?',
        optionsEn, options, correctIndex,
        explanationEn: `Correct NCERT line: ${target.en}`,
        explanation: `सही NCERT पंक्ति: ${target.hi}`,
      };
    },
    // 9) Which statement is NOT correct (inverted; JEE-style twist)
    (i) => {
      if (facts.length < 3) return null;
      const chosen = sample(facts, Math.min(4, facts.length), rng);
      const labels = ['A', 'B', 'C', 'D'].slice(0, chosen.length);
      const falseIdx = i % chosen.length;
      const items = chosen.map((f, k) => {
        if (k === falseIdx) {
          const other = pick(defPool.filter((x) => x.termEn !== f.termEn), rng);
          if (!other) return null;
          return { en: `${f.termEn}: ${other.defEn}`, hi: `${f.termHi}: ${other.defHi}`, correct: true };
        }
        return { en: `${f.termEn}: ${f.defEn}`, hi: `${f.termHi}: ${f.defHi}`, correct: false };
      });
      if (items.some((x) => !x)) return null;
      if (!items.some((x) => x.correct)) return null;
      const ordered = shuffled(items, rng);
      return {
        qtype: 'mcq', level: examLevel === 'JEE' ? 'hard' : 'normal',
        questionEn: `Which one of the following statements is NOT correct?\n${ordered.map((o, k) => `${labels[k]}. ${o.en}`).join('\n')}`,
        question: `निम्नलिखित कथनों में से कौन-सा सही नहीं है?\n${ordered.map((o, k) => `${labels[k]}. ${o.hi}`).join('\n')}`,
        optionsEn: ordered.map((o, k) => labels[k]),
        options: ordered.map((o, k) => labels[k]),
        correctIndex: ordered.findIndex((o) => o.correct),
        explanationEn: `The incorrect statement is: ${ordered.find((o) => o.correct).en}`,
        explanation: `गलत कथन है: ${ordered.find((o) => o.correct).hi}`,
      };
    },
    // 10) Chemistry numericals (NEET direct-formula / JEE multi-step level-up)
    (i) => {
      if (subject !== 'Chemistry') return null;
      const ch = String(chapterTitle || '').toLowerCase();
      const fmt = (n) => String(parseFloat(Number(n).toFixed(3)));
      const numQ = (qEn, qHi, correct, wrongs, level, explEn, explHi) => {
        const pool = [correct, ...wrongs].filter((v, idx, arr) => arr.indexOf(v) === idx);
        if (pool.length < 4) return null;
        const built = buildOptions({ en: correct, hi: correct }, pool.slice(0, 4).filter((v) => v !== correct).map((v) => ({ en: v, hi: v })), rng);
        return { qtype: 'numerical', level, questionEn: qEn, question: qHi, optionsEn: built.optionsEn, options: built.options, correctIndex: built.correctIndex, explanationEn: explEn, explanation: explHi };
      };
      const templates = [];
      if (/basic concepts|some basic/.test(ch)) {
        templates.push(() => {
          const compounds = [['CO2', 44], ['H2O', 18], ['CH4', 16], ['NaCl', 58.5], ['H2SO4', 98], ['CaCO3', 100]];
          const [name, mass] = pick(compounds, rng);
          const moles = pick([0.5, 1, 2, 2.5, 4, 5], rng);
          const given = fmt(moles * mass);
          if (rng() < 0.5) {
            return numQ(
              `What is the mass of ${fmt(moles)} mol of ${name}? (Molar mass = ${fmt(mass)} g/mol)`,
              `${name} के ${fmt(moles)} mol का द्रव्यमान क्या है? (मोलर द्रव्यमान = ${fmt(mass)} g/mol)`,
              `${given} g`, [`${fmt(moles * mass * 2)} g`, `${fmt(moles * mass / 2)} g`, `${fmt(moles * mass + mass)} g`],
              'normal',
              `Mass = moles x molar mass = ${fmt(moles)} x ${fmt(mass)} = ${given} g.`,
              `द्रव्यमान = mole x मोलर द्रव्यमान = ${fmt(moles)} x ${fmt(mass)} = ${given} g।`,
            );
          }
          return numQ(
            `How many moles are present in ${given} g of ${name}? (Molar mass = ${fmt(mass)} g/mol)`,
            `${name} के ${given} g में कितने mole हैं? (मोलर द्रव्यमान = ${fmt(mass)} g/mol)`,
            `${fmt(moles)} mol`, [`${fmt(moles * 2)} mol`, `${fmt(moles / 2)} mol`, `${fmt(moles + 1)} mol`],
            'normal',
            `Moles = mass / molar mass = ${given}/${fmt(mass)} = ${fmt(moles)} mol.`,
            `Mole = द्रव्यमान / मोलर द्रव्यमान = ${given}/${fmt(mass)} = ${fmt(moles)} mol।`,
          );
        });
      }
      if (/solution|basic concepts|some basic/.test(ch)) {
        templates.push(() => {
          const pairs = [[0.5, 0.5], [1, 0.5], [0.25, 0.5], [2, 1], [0.2, 0.5], [1, 2], [3, 1.5]];
          const [mol, vol] = pick(pairs, rng);
          const m = mol / vol;
          if (rng() < 0.5) {
            return numQ(
              `How many moles of solute are present in ${fmt(vol)} L of ${fmt(m)} M solution?`,
              `${fmt(m)} M विलयन के ${fmt(vol)} L में कितने mole विलेय हैं?`,
              `${fmt(mol)} mol`, [`${fmt(mol * 2)} mol`, `${fmt(mol / 2)} mol`, `${fmt(mol + 0.5)} mol`],
              'normal',
              `Moles = Molarity x Volume = ${fmt(m)} x ${fmt(vol)} = ${fmt(mol)} mol.`,
              `Mole = Molarity x आयतन = ${fmt(m)} x ${fmt(vol)} = ${fmt(mol)} mol।`,
            );
          }
          return numQ(
            `${fmt(mol)} mol of solute is dissolved in ${fmt(vol)} L of solution. Its molarity is:`,
            `${fmt(mol)} mol विलेय को ${fmt(vol)} L विलयन में घोला गया है। इसकी molarity है:`,
            `${fmt(m)} M`, [`${fmt(m * 2)} M`, `${fmt(m / 2)} M`, `${fmt(m + 0.5)} M`],
            'normal',
            `Molarity = moles/volume = ${fmt(mol)}/${fmt(vol)} = ${fmt(m)} M.`,
            `Molarity = mole/आयतन = ${fmt(mol)}/${fmt(vol)} = ${fmt(m)} M।`,
          );
        });
        templates.push(() => {
          const sets = [[2, 25, 100], [4, 25, 50], [1, 50, 100], [6, 10, 30]];
          const [m1, v1, v2] = pick(sets, rng);
          const m2 = (m1 * v1) / v2;
          return numQ(
            `${fmt(v1)} mL of ${fmt(m1)} M solution is diluted to ${fmt(v2)} mL. The final molarity is:`,
            `${fmt(m1)} M विलयन के ${fmt(v1)} mL को तनु करके ${fmt(v2)} mL किया गया। अंतिम molarity है:`,
            `${fmt(m2)} M`, [`${fmt(m2 * 2)} M`, `${fmt(m2 / 2)} M`, `${fmt(m1)} M`],
            examLevel === 'JEE' ? 'hard' : 'normal',
            `M1V1 = M2V2, so M2 = ${fmt(m1)} x ${fmt(v1)}/${fmt(v2)} = ${fmt(m2)} M.`,
            `M1V1 = M2V2, इसलिए M2 = ${fmt(m1)} x ${fmt(v1)}/${fmt(v2)} = ${fmt(m2)} M।`,
          );
        });
      }
      if (/ionic equilibrium/.test(ch)) {
        templates.push(() => {
          const k = 1 + Math.floor(rng() * 6);
          if (rng() < 0.5) {
            const poh = k;
            const ph = 14 - poh;
            return numQ(
              `What is the pH of a solution with [OH-] = 10^-${poh} M?`,
              `[OH-] = 10^-${poh} M वाले विलयन का pH क्या है?`,
              `${ph}`, [`${poh}`, `${ph + 1}`, `${Math.max(0, ph - 1)}`],
              'normal',
              `pOH = ${poh}, so pH = 14 - pOH = ${ph}.`,
              `pOH = ${poh}, इसलिए pH = 14 - pOH = ${ph}।`,
            );
          }
          const pow = '10^-' + k;
          return numQ(
            `What is the pH of ${pow} M HCl solution?`,
            `${pow} M HCl विलयन का pH क्या है?`,
            `${k}`, [`${k + 1}`, `${Math.max(1, k - 1)}`, `${k + 2}`],
            'normal',
            `[H+] = ${pow} M, so pH = ${k}.`,
            `[H+] = ${pow} M, इसलिए pH = ${k}।`,
          );
        });
      }
      if (/basic concepts|some basic|solution/.test(ch)) {
        templates.push(() => {
          const items = [['oxygen in H2O', '88.9%', 83.9, 93.9], ['carbon in CO2', '27.3%', 22.3, 32.3], ['hydrogen in CH4', '25.0%', 20.0, 30.0], ['sodium in NaCl', '39.3%', 34.3, 44.3], ['chlorine in NaCl', '60.7%', 55.7, 65.7], ['oxygen in CO2', '72.7%', 67.7, 77.7], ['nitrogen in NH3', '82.4%', 77.4, 87.4], ['calcium in CaCO3', '40.0%', 35.0, 45.0]];
          const [label, correct, lo, hi] = pick(items, rng);
          return numQ(
            `Percentage composition: mass percentage of ${label} is closest to:`,
            `प्रतिशत संघटन: ${label} का द्रव्यमान प्रतिशत सबसे निकट है:`,
            correct, [`${fmt(lo)}%`, `${fmt(hi)}%`, `${fmt((lo + hi) / 2)}%`],
            'normal',
            `By mass in the compound, ${label} is about ${correct} (NCERT percentage composition).`,
            `यौगिक में द्रव्यमान के अनुसार, ${label} लगभग ${correct} है (NCERT प्रतिशत संघटन)।`,
          );
        });
      }
      if (/electrochemistry/.test(ch)) {
        templates.push(() => {
          const cells = [
            ['Zn (E0 = -0.76 V) and Cu (E0 = +0.34 V)', 1.10],
            ['Cu (E0 = +0.34 V) and Ag (E0 = +0.80 V)', 0.46],
          ];
          const [cell, emf] = pick(cells, rng);
          return numQ(
            `Standard EMF of the cell (electrodes: ${cell}) is:`,
            `सेल का मानक EMF है (इलेक्ट्रोड: ${cell}):`,
            `${fmt(emf)} V`, [`${fmt(emf + 0.5)} V`, `${fmt(Math.abs(emf - 0.5))} V`, `${fmt(emf * 2)} V`],
            examLevel === 'JEE' ? 'hard' : 'normal',
            `E0cell = E0(cathode) - E0(anode) = ${fmt(emf)} V.`,
            `E0cell = E0(कैथोड) - E0(एनोड) = ${fmt(emf)} V।`,
          );
        });
      }
      if (/chemical kinetics|kinetics/.test(ch)) {
        templates.push(() => numQ(
          'For a reaction, doubling [A] quadruples the rate, while changing [B] has no effect. The rate law is:',
          'एक अभिक्रिया में, [A] दोगुना करने से दर चार गुनी हो जाती है, जबकि [B] बदलने से कोई प्रभाव नहीं पड़ता। दर नियम है:',
          'rate = k[A]^2', ['rate = k[A][B]', 'rate = k[B]^2', 'rate = k[A]'],
          'hard',
          'Rate proportional to [A]^2 (order 2 in A) and independent of B (order 0 in B).',
          'दर [A]^2 के समानुपाती (A में द्वितीय कोटि) और B पर स्वतंत्र (B में शून्य कोटि)।',
        ));
      }
      if ((/equilibrium/.test(ch) && !/ionic/.test(ch)) || /chemical kinetics/.test(ch)) {
        templates.push(() => {
          const sets = [[0.5, 0.5, 2, 1], [1, 1, 2, 2], [0.5, 1, 1, 2]];
          const conc = pick(sets, rng);
          const kc = (conc[2] * conc[3]) / (conc[0] * conc[1]);
          return numQ(
            `For A + B <-> C + D, equilibrium concentrations are [A]=${fmt(conc[0])}, [B]=${fmt(conc[1])}, [C]=${fmt(conc[2])}, [D]=${fmt(conc[3])} (mol/L). Kc is:`,
            `A + B <-> C + D के लिए साम्य सांद्रताएँ [A]=${fmt(conc[0])}, [B]=${fmt(conc[1])}, [C]=${fmt(conc[2])}, [D]=${fmt(conc[3])} (mol/L) हैं। Kc है:`,
            `${fmt(kc)}`, [`${fmt(kc * 2)}`, `${fmt(kc / 2)}`, `${fmt(kc + 2)}`],
            'hard',
            `Kc = [C][D]/[A][B] = (${fmt(conc[2])} x ${fmt(conc[3])})/(${fmt(conc[0])} x ${fmt(conc[1])}) = ${fmt(kc)}.`,
            `Kc = [C][D]/[A][B] = (${fmt(conc[2])} x ${fmt(conc[3])})/(${fmt(conc[0])} x ${fmt(conc[1])}) = ${fmt(kc)}।`,
          );
        });
      }
      if (templates.length === 0) return null;
      return pick(templates, rng)();
    },

  ];

  const [g0, g1, g2, g3, g4, g5, g6, g7, g8, g9] = gens;
  if (examLevel === 'JEE') {
    // JEE level-up cycle: hard types (statement, AR, inverted, match) dominate.
    return [g4, g5, g8, g9, g6, g1, g2, g4, g5, g8, g9, g3, g0, g7];
  }
  return gens;
}

function loadJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

// Level for pre-existing (authored) bank questions, from their difficulty/layer fields.
function legacyLevel(m, exam) {
  const q = String(m.questionEn || m.question || '');
  if (/^which statement about/i.test(q)) return 'easy';
  const d = String(m.difficulty || '').toLowerCase();
  const layer = Number(m.layer || 0);
  if (d === 'easy' || layer === 1) return 'easy';
  if (d === 'hard' || layer === 4) return 'hard';
  if (d === 'vvi' || layer === 3) return exam === 'JEE' ? 'hard' : 'normal';
  const opts = m.optionsEn || m.options || [];
  const numeric = opts.filter((o) => /[0-9]/.test(String(o))).length >= 3;
  return numeric ? (exam === 'JEE' ? 'hard' : 'normal') : 'normal';
}

function main() {
  const index = loadJson(path.join(PUBLIC_DIR, 'subjects_index.json'));
  const subs = Array.isArray(index) ? index : index.subjects || [];
  const byId = new Map(subs.map((s) => [s.i || s.id, s]));

  if (NEETJEE_MODE && !KEEP_BOARD) {
    console.log('[neet-jee] stripping generated questions from shared board banks...');
    stripGeneratedFromBoardBanks();
  }

  const entries = NEETJEE_MODE
    ? NEETJEE_SUBJECTS.map((e) => ({ subjectId: e.indexId, outStem: e.out, exam: e.exam }))
    : PCMB_SUBJECTS.map((id) => ({ subjectId: id, outStem: id, exam: '' }));

  for (const { subjectId, outStem, exam } of entries) {
    const sub = byId.get(subjectId);
    if (!sub) { console.log(`SKIP ${subjectId} (not in index)`); continue; }
    const srcBankPath = path.join(PUBLIC_DIR, 'practice_bank', `${subjectId}.json`);
    const outPaths = NEETJEE_MODE
      ? [path.join(PUBLIC_DIR, 'neet_jee_bank', `${outStem}.json`), path.join(ANDROID_DIR, 'neet_jee_bank', `${outStem}.json`)]
      : [path.join(PUBLIC_DIR, 'practice_bank', `${subjectId}.json`), path.join(ANDROID_DIR, 'practice_bank', `${subjectId}.json`)];
    let bank;
    try { bank = loadJson(srcBankPath); } catch { bank = { subjectId, totalMcqs: 0, mcqs: [] }; }
    // In NEET/JEE mode the base is always the original authored bank (no '-at-' leftovers).
    let existing = Array.isArray(bank.mcqs) ? bank.mcqs : [];
    if (RESET || NEETJEE_MODE) existing = existing.filter((m) => !String(m.id || '').includes('-at-'));
    if (NEETJEE_MODE) {
      existing = existing.map((m) => ({ ...m, level: legacyLevel(m, exam), examLevel: exam }));
    }
    const numChapters = (sub.c || []).length || 1;
    const perChapterTarget = NEETJEE_MODE
      ? Math.ceil(TARGET_PER_SUBJECT / numChapters) + 5
      : TARGET_PER_CHAPTER;
    const existingByChapter = new Map();
    const existingKeys = new Set();
    for (const m of existing) {
      existingByChapter.set(m.chapterId, (existingByChapter.get(m.chapterId) || 0) + 1);
      existingKeys.add(normQ(m.questionEn || m.question || ''));
    }

    // Subject-wide definition pool for distractors
    const subjectFactsAll = [];
    const chapterDataList = [];
    for (const ch of sub.c || []) {
      const file = ch.f;
      let chapter = null;
      try { chapter = loadJson(path.join(PUBLIC_DIR, file)); } catch { chapter = null; }
      if (!chapter) continue;
      const { facts, sentenceFacts } = extractFacts(chapter);
      chapterDataList.push({ meta: ch, chapter, facts, sentenceFacts });
      subjectFactsAll.push(...facts);
    }

    const generated = [];
    const typeCounts = {};
    let minAfter = Infinity;
    for (const { meta, facts, sentenceFacts } of chapterDataList) {
      const chapterId = meta.i;
      const have = existingByChapter.get(chapterId) || 0;
      const need = Math.max(0, perChapterTarget - have);
      if (need === 0) { minAfter = Math.min(minAfter, have); continue; }
      const rng = mulberry32(hashStr(`${subjectId}:${chapterId}`));
      const gens = generators({ facts, sentenceFacts, subjectFacts: subjectFactsAll, rng, examLevel: exam === 'JEE' ? 'JEE' : 'NEET', subject: subjectId.startsWith('physics') ? 'Physics' : subjectId.startsWith('chemistry') ? 'Chemistry' : subjectId.startsWith('mathematics') ? 'Mathematics' : subjectId.startsWith('biology') ? 'Biology' : subjectId, chapterTitle: meta.e || '' });
      const localKeys = new Set();
      let produced = 0;
      let cursor = 0;
      let attempts = 0;
      while (produced < need && attempts < need * 30 + 200) {
        attempts += 1;
        const gen = gens[cursor % gens.length];
        const item = gen(Math.floor(cursor / gens.length) + Math.floor(rng() * 3));
        cursor += 1;
        if (!item) continue;
        const key = normQ(item.questionEn);
        if (!key || existingKeys.has(key) || localKeys.has(key)) continue;
        if (!Array.isArray(item.optionsEn) || item.optionsEn.length !== 4) continue;
        if (item.correctIndex < 0 || item.correctIndex > 3) continue;
        localKeys.add(key);
        existingKeys.add(key);
        generated.push({
          id: `${subjectId}-at-${chapterId}-${produced + 1}`,
          chapterId,
          chapterTitle: meta.h || meta.e || `Chapter ${chapterId}`,
          chapterTitleEn: meta.e || `Chapter ${chapterId}`,
          topicId: `${subjectId}-${chapterId}-at`,
          topicCode: `AT${chapterId}`,
          layer: 3,
          difficulty: 'ncert',
          source: 'NCERT line-by-line (all-types bank)',
          year: 'All-types',
          qtype: item.qtype,
          level: item.level || 'normal',
          examLevel: exam || undefined,
          question: item.question,
          questionEn: item.questionEn,
          options: item.options,
          optionsEn: item.optionsEn,
          correctIndex: item.correctIndex,
          explanation: item.explanation,
          explanationEn: item.explanationEn,
        });
        typeCounts[item.qtype] = (typeCounts[item.qtype] || 0) + 1;
        produced += 1;
      }
      const after = have + produced;
      minAfter = Math.min(minAfter, after);
      if (produced < need) {
        console.log(`  WARN ${subjectId} ch${chapterId} "${meta.e}": only ${after}/${perChapterTarget} (facts=${facts.length}, sentences=${sentenceFacts.length})`);
      }
    }

    const merged = [...existing, ...generated];
    const out = { ...bank, subjectId: NEETJEE_MODE ? outStem : subjectId, totalMcqs: merged.length, mcqs: merged };
    for (const p of outPaths) {
      fs.mkdirSync(path.dirname(p), { recursive: true });
      fs.writeFileSync(p, JSON.stringify(out), 'utf8');
    }
    const perChapter = new Map();
    for (const m of merged) perChapter.set(m.chapterId, (perChapter.get(m.chapterId) || 0) + 1);
    const counts = [...perChapter.values()];
    console.log(
      `${NEETJEE_MODE ? outStem : subjectId}: +${generated.length} generated | total ${merged.length} | chapters ${counts.length} | min/ch ${counts.length ? Math.min(...counts) : 0} | types ${JSON.stringify(typeCounts)}`,
    );
  }
}

main();
