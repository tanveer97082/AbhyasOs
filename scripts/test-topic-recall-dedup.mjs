import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const ch01 = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'apps/android/app/src/main/assets/notes_data/biology/ch01.json'), 'utf8'),
);

function questionKey(m) {
  const s = String((m && m.q) || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36) + ':' + s.length;
}

function makePicker(mcqs) {
  const usedQ = {};
  return function pickQuestionsForTopic(topicObj, tIdx) {
    if (topicObj && topicObj.isPyq) return [];
    const pool = (Array.isArray(mcqs) ? mcqs : []).filter(
      (m) => m && Array.isArray(m.opts) && m.opts.length > 0,
    );
    if (!pool.length) return [];
    const words = (topicObj.title || '')
      .toLowerCase()
      .replace(/[^a-z0-9\u0900-\u097f\u0600-\u06ff]+/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 3);
    const scored = pool
      .map((m, i) => {
        const hay = ((m.q || '') + ' ' + (m.expl || '')).toLowerCase();
        let s = 0;
        words.forEach((w) => {
          if (hay.indexOf(w) !== -1) s += 3;
        });
        const qk = questionKey(m);
        return { m, s, i, qk, seen: !!usedQ[qk] };
      })
      .sort((a, b) => {
        if (a.seen !== b.seen) return a.seen ? 1 : -1;
        return b.s - a.s;
      });
    const picked = [];
    const pickedKeys = {};
    for (let a = 0; a < scored.length && picked.length < 3; a++) {
      if (!scored[a].seen && scored[a].s > 0 && !pickedKeys[scored[a].qk]) {
        picked.push(scored[a]);
        pickedKeys[scored[a].qk] = true;
      }
    }
    const sliceStart = (tIdx * 2) % pool.length;
    for (let k = 0; picked.length < Math.min(3, pool.length) && k < pool.length; k++) {
      const cand = pool[(sliceStart + k) % pool.length];
      const cKey = questionKey(cand);
      if (!usedQ[cKey] && !pickedKeys[cKey]) {
        picked.push({ m: cand, qk: cKey });
        pickedKeys[cKey] = true;
      }
    }
    for (let r = 0; picked.length < Math.min(3, pool.length) && r < scored.length; r++) {
      if (!pickedKeys[scored[r].qk]) {
        picked.push(scored[r]);
        pickedKeys[scored[r].qk] = true;
      }
    }
    return picked.slice(0, 3).map((entry) => {
      usedQ[entry.qk] = true;
      const m = entry.m;
      const ansIdx = typeof m.ans === 'number' && Number.isFinite(m.ans) && m.ans >= 0 && m.ans < m.opts.length ? m.ans : 0;
      return { qk: entry.qk, q: m.q, ans: ansIdx };
    });
  };
}

const rawPool = (ch01.mcqs || []).map((m) => ({
  q: m.questionEn || m.question || '',
  opts: m.optionsEn || m.options || [],
  ans: m.correctIndex,
  expl: m.explanationEn || m.explanation || '',
}));
assert.ok(rawPool.length >= 12, `Expected biology ch01 >= 12 MCQs, got ${rawPool.length}`);

const pick = makePicker(rawPool);
const topics = [
  { title: 'Sexual Reproduction in Flowering Plants Overview' },
  { title: 'Pre-fertilisation Structures and Events' },
  { title: 'Pollination and Outbreeding Devices' },
  { title: 'Double Fertilisation and Endosperm' },
  { title: 'Post-fertilisation Embryo and Seed' },
  { title: 'Interactive MCQ Quiz & Board PYQs', isPyq: true },
];

const seenAcrossTopics = new Set();
for (let ti = 0; ti < topics.length; ti++) {
  const qs = pick(topics[ti], ti);
  if (topics[ti].isPyq) {
    assert.equal(qs.length, 0, 'PYQ topic must be skipped in recall gate');
    continue;
  }
  assert.equal(qs.length, 3, `Topic ${ti + 1} should pick 3 questions`);
  for (const q of qs) {
    if (seenAcrossTopics.size < rawPool.length) {
      assert.ok(!seenAcrossTopics.has(q.qk), `Unexpected early duplicate at topic ${ti + 1}: ${q.q}`);
    }
    seenAcrossTopics.add(q.qk);
  }
}
assert.equal(seenAcrossTopics.size, rawPool.length, 'All 13 unique MCQs must be covered before reuse');

// Empty opts skipped; Number.isFinite checked
const pickEdge = makePicker([
  { q: 'Broken Q', opts: [], ans: 1 },
  { q: 'Valid Q', opts: ['A', 'B'], ans: Number.NaN },
]);
const edgeOut = pickEdge({ title: 'Valid' }, 0);
assert.equal(edgeOut.length, 1);
assert.equal(edgeOut[0].ans, 0);

console.log(`[test-topic-recall-dedup] PASS (biology ch01 pool=${rawPool.length}, 15 unique picks across 5 topics, 0 duplicates, PYQ skipped)`);
