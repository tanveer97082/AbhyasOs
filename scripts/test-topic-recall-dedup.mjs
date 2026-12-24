import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const ch01Path = path.join(ROOT, 'apps/php/data/notes_data/physics/ch01.json');
const ch02Path = path.join(ROOT, 'apps/php/data/notes_data/physics/ch02.json');
const ch01 = JSON.parse(fs.readFileSync(ch01Path, 'utf8'));
const ch02 = JSON.parse(fs.readFileSync(ch02Path, 'utf8'));

const RECALL_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'into', 'that', 'this', 'their', 'about',
  'between', 'based', 'basic', 'part', 'unit', 'units', 'chapter', 'ncert', 'bseb',
  'class', 'topic', 'section', 'overview', 'introduction', 'properties', 'property',
  'formula', 'define', 'state', 'write', 'explain', 'question', 'questions', 'answer',
  'what', 'which', 'when', 'where', 'how', 'why', 'value', 'values', 'electric',
  'charge', 'field', 'effect', 'system', 'multiple', 'uniform', 'external', 'due',
  'एवं', 'और', 'के', 'का', 'की', 'में', 'पर', 'से', 'को', 'द्वारा', 'एक', 'तथा',
  'है', 'हैं', 'क्या', 'कौन', 'कैसे', 'क्यों', 'नियम', 'गुण', 'परिचय', 'भूमिका',
]);

function stripHtml(raw) {
  return String(raw || '').replace(/<[^>]*>/g, ' ').replace(/\\[a-zA-Z]+/g, ' ').replace(/[{}$]/g, ' ').replace(/\s+/g, ' ').trim();
}

function questionKey(m) {
  const s = stripHtml(m && (m.questionEn || m.question || m.q)).toLowerCase();
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36) + ':' + s.length;
}

function tokenize(raw) {
  return stripHtml(raw)
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f\u0600-\u06ff]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !RECALL_STOPWORDS.has(w));
}

function makeStrictPicker(mcqs) {
  const usedQ = new Set();
  return function pickQuestionsForTopic(topicObj) {
    if (!topicObj || topicObj.isPyq) return [];
    const pool = (Array.isArray(mcqs) ? mcqs : []).filter(
      (m) => m && Array.isArray(m.opts) && m.opts.length > 0,
    );
    if (!pool.length) return [];
    const words = Array.from(new Set(tokenize(topicObj.title || '')));
    const tId = String(topicObj.topicId || '').trim();
    const tCode = String(topicObj.topicCode || '').trim();

    const scored = [];
    for (const m of pool) {
      const mId = String(m.topicId || '').trim();
      const mCode = String(m.topicCode || '').trim();
      const exactId = Boolean(tId && mId && tId === mId);
      const exactCode = Boolean(tCode && mCode && (mCode === tCode || mCode.startsWith(`${tCode}.`)));
      const taggedOther = Boolean(
        ((tId && mId && mId !== tId) || (tCode && mCode && mCode !== tCode && !mCode.startsWith(`${tCode}.`))),
      );

      let score = 0;
      if (exactId || exactCode) {
        score += 100;
      } else if (taggedOther) {
        // Never leak an MCQ explicitly tagged to a different topic.
        continue;
      } else {
        const hay = stripHtml(`${m.q || ''} ${m.expl || ''}`).toLowerCase();
        for (const w of words) {
          if (hay.includes(w)) score += 3;
        }
        if (score < 3) continue;
      }

      const qk = questionKey(m);
      scored.push({ m, score, qk, seen: usedQ.has(qk) });
    }

    scored.sort((a, b) => {
      if (a.seen !== b.seen) return a.seen ? 1 : -1;
      return b.score - a.score;
    });

    const picked = [];
    const pickedKeys = new Set();
    for (const entry of scored) {
      if (picked.length >= 3) break;
      if (pickedKeys.has(entry.qk)) continue;
      picked.push(entry);
      pickedKeys.add(entry.qk);
    }

    return picked.map((entry) => {
      usedQ.add(entry.qk);
      const m = entry.m;
      const ansIdx = typeof m.ans === 'number' && Number.isFinite(m.ans) && m.ans >= 0 && m.ans < m.opts.length ? m.ans : 0;
      return { qk: entry.qk, q: m.q, topicId: m.topicId, topicCode: m.topicCode, ans: ansIdx };
    });
  };
}

function mapMcqs(doc) {
  return (doc.mcqs || []).map((m) => ({
    q: m.questionEn || m.question || '',
    opts: m.optionsEn || m.options || [],
    ans: m.correctIndex,
    expl: m.explanationEn || m.explanation || '',
    topicId: m.topicId || '',
    topicCode: m.topicCode || '',
  }));
}

// 1. Validate chapter JSON topic-tag integrity for both repo physics chapters
for (const [name, doc] of [['physics/ch01.json', ch01], ['physics/ch02.json', ch02]]) {
  const validIds = new Set((doc.ncertTopics || []).map((t) => t.id));
  const counts = new Map();
  assert.ok((doc.mcqs || []).length >= 30, `${name} should have >=30 MCQs`);
  for (const m of doc.mcqs) {
    assert.ok(m.topicId && validIds.has(m.topicId), `${name} MCQ ${m.id} has invalid topicId: ${m.topicId}`);
    assert.ok(m.questionType, `${name} MCQ ${m.id} missing questionType`);
    counts.set(m.topicId, (counts.get(m.topicId) || 0) + 1);
  }
  const maxPerTopic = Math.max(...counts.values());
  assert.ok(
    maxPerTopic / doc.mcqs.length < 0.5,
    `${name} has collapsed topic dump: ${maxPerTopic}/${doc.mcqs.length} in one topic`,
  );
}

// 2. Strict topic-matched recall picks (never leaks unrelated topics, skips PYQ, returns [] on 0 matches)
const pickCh1 = makeStrictPicker(mapMcqs(ch01));
const gaussPicks = pickCh1({ title: "1.14 Gauss's Law & Applications", topicId: 'physics-1-t14', topicCode: '1.14' });
assert.ok(gaussPicks.length >= 2 && gaussPicks.length <= 3, `Expected 2-3 Gauss MCQs, got ${gaussPicks.length}`);
for (const q of gaussPicks) {
  assert.equal(q.topicId, 'physics-1-t14', `Unexpected non-Gauss MCQ picked: ${q.q} (${q.topicId})`);
}

const dipoleTorquePicks = pickCh1({ title: '1.12 Dipole in a Uniform External Field', topicId: 'physics-1-t12', topicCode: '1.12' });
assert.ok(dipoleTorquePicks.length >= 2, `Expected >=2 torque MCQs, got ${dipoleTorquePicks.length}`);
for (const q of dipoleTorquePicks) {
  assert.equal(q.topicId, 'physics-1-t12', `Unexpected non-torque MCQ picked: ${q.q} (${q.topicId})`);
}

// Unmatched topic returns [] instead of random padding
const emptyPicks = pickCh1({ title: '1.9 Electric Field Lines', topicId: 'physics-1-t9', topicCode: '1.9' });
assert.equal(emptyPicks.length, 0, 'Topic with no tagged MCQs must return [] (no random fill)');

// PYQ section skipped
const pyqPicks = pickCh1({ title: 'Interactive MCQ Quiz & Board PYQs', isPyq: true });
assert.equal(pyqPicks.length, 0, 'PYQ topic must be skipped in recall gate');

// Stopword immunity & broken opts/NaN ans safety
const pickEdge = makeStrictPicker([
  { q: 'Broken Q', opts: [], ans: 1 },
  { q: 'Unrelated electric charge property question', opts: ['A', 'B'], ans: 0 },
  { q: 'Kirchhoff loop law example', opts: ['A', 'B'], ans: Number.NaN },
]);
assert.equal(pickEdge({ title: 'Properties of Electric Charge Overview' }).length, 0, 'Stopwords alone must not match unrelated Qs');
const edgeOut = pickEdge({ title: 'Kirchhoff Loop Law' });
assert.equal(edgeOut.length, 1);
assert.equal(edgeOut[0].ans, 0);

console.log('[test-topic-recall-dedup] PASS (physics ch01 & ch02 tag integrity verified; strict topic-matched recall, 0 random leakage, stopword-safe, PYQ skipped)');
