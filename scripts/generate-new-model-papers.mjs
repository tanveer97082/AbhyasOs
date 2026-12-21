#!/usr/bin/env node
/**
 * Generates model paper sets for the NEW subjects (Social Science/Sanskrit 6-10,
 * Humanities 11-12, Class 12 CBSE set) from their own practice banks and
 * chapter files. Existing BSEB Class 12 model papers (the seven core subjects)
 * are never touched.
 *
 * For each subject: 2 sets of 25 MCQs + 5 short + 2 long (50 marks, 90 min).
 * MCQs/shorts come from the practice bank, longs from chapter longQuestions.
 * Writes notes_data/model_papers/<sid>.json and merges index.json entries.
 * Run sync afterwards (`npm run sync:android`). Idempotent per subject id.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const ASSETS_NOTES = path.join(ROOT, 'apps', 'android', 'app', 'src', 'main', 'assets', 'notes_data');
const MP_DIR = path.join(ASSETS_NOTES, 'model_papers');

const TARGET_IDS = [
  'socialscience6', 'socialscience7', 'socialscience8', 'socialscience9', 'socialscience10',
  'sanskrit6', 'sanskrit7', 'sanskrit8', 'sanskrit9', 'sanskrit10',
  'history11', 'politicalscience11', 'economics11',
  'history12', 'politicalscience12', 'economics12',
  'physicscb12', 'chemistrycb12', 'mathematicscb12', 'biologycb12', 'hindicb12', 'englishcb12', 'urducb12',
];

function loadJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}
function classOf(id) {
  const m = String(id).match(/(10|[6-9])(?:$)|(?:cb)?12$/);
  if (m && m[1]) return m[1];
  return /12$/.test(id) ? '12' : '11';
}
function chapterDirOf(id, classLevel) {
  // Where the generator wrote the chapter files for this subject id.
  const dirs = [];
  if (/^socialscience|^sanskrit/.test(id)) dirs.push(path.join(ASSETS_NOTES, `class${classLevel}`, id.replace(/\d+$/, '')));
  if (/^(history|politicalscience|economics)/.test(id)) dirs.push(path.join(ASSETS_NOTES, `class${classLevel}`, id.replace(/\d+$/, '')));
  if (/12$/.test(id) && !/^(history|politicalscience|economics)/.test(id)) dirs.push(path.join(ASSETS_NOTES, 'class12cbse', id.replace(/cb12$|12$/, '')));
  return dirs.find((d) => fs.existsSync(d) && fs.readdirSync(d).some((f) => f.endsWith('.json'))) || null;
}

const index = loadJson(path.join(MP_DIR, 'index.json'));
const subjects = loadJson(path.join(ASSETS_NOTES, 'subjects_index.json'));
const byId = new Map(subjects.map((s) => [s.i, s]));
let made = 0;

for (const sid of TARGET_IDS) {
  const summary = byId.get(sid);
  if (!summary) { console.warn(`[new-model-papers] skip ${sid}: not in subjects_index`); continue; }
  const bankPath = path.join(ASSETS_NOTES, 'practice_bank', `${sid}.json`);
  if (!fs.existsSync(bankPath)) { console.warn(`[new-model-papers] skip ${sid}: no practice bank`); continue; }
  const bank = loadJson(bankPath);
  const cls = classOf(sid);
  const chDir = chapterDirOf(sid, cls);
  const longs = [];
  if (chDir) {
    for (const f of fs.readdirSync(chDir).filter((x) => x.endsWith('.json')).sort()) {
      const ch = loadJson(path.join(chDir, f));
      for (const lq of ch.longQuestions || []) longs.push({ ...lq, chapterId: ch.id });
    }
  }
  const mcqPool = Array.isArray(bank.mcqs) ? bank.mcqs : [];
  const shortPool = Array.isArray(bank.shortQuestions) ? bank.shortQuestions : [];
  if (mcqPool.length < 25 || shortPool.length < 5) {
    console.warn(`[new-model-papers] skip ${sid}: pool too small (mcq=${mcqPool.length}, short=${shortPool.length})`);
    continue;
  }
  const sets = [];
  for (let si = 0; si < 2; si++) {
    const offset = si * 30;
    const mcqs = Array.from({ length: 25 }, (_, i) => mcqPool[(offset + i) % mcqPool.length]);
    const shorts = Array.from({ length: 5 }, (_, i) => shortPool[(offset + i) % shortPool.length]);
    const setLongs = longs.length
      ? Array.from({ length: 2 }, (_, i) => longs[(offset + i) % longs.length])
      : [];
    sets.push({
      id: `model-${sid}-2027-${si + 1}`,
      subjectId: sid,
      subjectHindi: summary.h,
      subjectEnglish: summary.e,
      year: 2027,
      title: `${si === 0 ? 'Model Set 1' : 'Model Set 2'} — ${summary.e}`,
      patternLabel: `Practice Model Set (${cls === '12' && /cb12$/.test(sid) ? 'CBSE' : 'Board'} style): 25 MCQs · 5 Short · 2 Long · 90 min`,
      totalMarks: 50,
      durationMinutes: 90,
      mcqChoiceCap: 25,
      shortChoiceCap: 5,
      longChoiceCap: 2,
      predictedTopics: 0,
      mcqs,
      shortQuestions: shorts,
      longQuestions: setLongs,
    });
  }
  fs.writeFileSync(path.join(MP_DIR, `${sid}.json`), JSON.stringify(sets));
  // merge index entries (drop old ones of this subject first)
  const idxEntries = sets.map((p) => ({
    id: p.id, subjectId: p.subjectId, subjectHindi: p.subjectHindi, subjectEnglish: p.subjectEnglish,
    year: p.year, title: p.title, patternLabel: p.patternLabel, totalMarks: p.totalMarks,
    durationMinutes: p.durationMinutes, mcqChoiceCap: p.mcqChoiceCap, shortChoiceCap: p.shortChoiceCap,
    longChoiceCap: p.longChoiceCap, predictedTopics: p.predictedTopics,
    mcqs: (p.mcqs || []).length, shortQuestions: (p.shortQuestions || []).length, longQuestions: (p.longQuestions || []).length,
  }));
  const kept = index.filter((e) => e.subjectId !== sid);
  index.length = 0;
  index.push(...kept, ...idxEntries);
  made += 1;
  console.log(`[new-model-papers] ${sid}: 2 sets (mcq=${mcqPool.length} pool, short=${shortPool.length}, long=${longs.length})`);
}

fs.writeFileSync(path.join(MP_DIR, 'index.json'), JSON.stringify(index));
console.log(`[new-model-papers] DONE subjects=${made} indexEntries=${index.length}`);
