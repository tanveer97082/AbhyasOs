#!/usr/bin/env node
/**
 * Generates complete full-length practice sets for the remaining under-10
 * exam tracks from content that already ships in the app:
 *  - Class 6/8/10 NCERT chapter MCQ banks (Maths, Science, English, Hindi, SST)
 *  - the JNVST Mental-Ability pool (packages/shared/data/jnvstPyqSets.ts)
 *
 * Output: packages/shared/data/under10PyqSets.ts (GENERATED - do not edit by hand)
 * exporting UNDER10_PYQ_SETS: Record<trackId, ExamPackPyqSet[]>; examTrackPacks.ts
 * spreads these into each track pack's optional pyqSets (interactive quizzes).
 *
 * Section counts follow each track's documented pattern where the pack knows
 * it; otherwise a representative full-length composition of that tracks
 * documented subjects is used and labelled pattern-based (official counts can
 * change year to year - the pack note says to check the latest bulletin).
 */
import fs from 'node:fs';
import path from 'node:path';
import { JNVST_SET_A, JNVST_SET_9 } from '../packages/shared/data/jnvstPyqSets.ts';

const ROOT = process.cwd();
const NOTES = path.join(ROOT, 'apps', 'android', 'app', 'src', 'main', 'assets', 'notes_data');
const OUT = path.join(ROOT, 'packages', 'shared', 'data', 'under10PyqSets.ts');

const readChapters = (dirs) => {
  const out = [];
  for (const dir of dirs) {
    const full = path.join(NOTES, dir);
    if (!fs.existsSync(full)) continue;
    for (const f of fs.readdirSync(full).filter((x) => x.endsWith('.json')).sort()) {
      out.push(JSON.parse(fs.readFileSync(path.join(full, f), 'utf8')));
    }
  }
  return out;
};
const mcqsOf = (chapters) => chapters.flatMap((ch) => (Array.isArray(ch.mcqs) ? ch.mcqs : []));

const fromBoardMcq = (m, label) => {
  const opts = Array.isArray(m.optionsEn) && m.optionsEn.length === 4 ? m.optionsEn : m.options;
  if (!Array.isArray(opts) || opts.length !== 4) return null;
  if (!(m.correctIndex >= 0 && m.correctIndex <= 3)) return null;
  return {
    qEn: String(m.questionEn || m.question || ''),
    qHi: String(m.question || m.questionEn || ''),
    options: opts.map(String),
    answer: Number(m.correctIndex),
    subject: label,
    explainEn: String(m.explanationEn || m.explanation || ''),
    explainHi: String(m.explanation || m.explanationEn || ''),
  };
};
const fromJnvst = (j) => ({ ...j });

// ---------- pools ----------
const pools = {
  'MAT': JNVST_SET_A.filter((x) => x.subject.startsWith('MAT')).map(fromJnvst),
  'Language8': JNVST_SET_9.filter((x) => /^(English|Hindi)/.test(x.subject)).map(fromJnvst),
  'Science8': JNVST_SET_9.filter((x) => x.subject.startsWith('Science')).map(fromJnvst),
  'Maths8j': JNVST_SET_9.filter((x) => x.subject.startsWith('Maths')).map(fromJnvst),
  'Maths6': mcqsOf(readChapters(['class6/mathematics'])).map((m) => fromBoardMcq(m, 'Maths · Class 6 NCERT')).filter(Boolean),
  'Science6': mcqsOf(readChapters(['class6/physics', 'class6/chemistry', 'class6/biology'])).map((m) => fromBoardMcq(m, 'Science · Class 6 NCERT')).filter(Boolean),
  'English6': mcqsOf(readChapters(['class6/english'])).map((m) => fromBoardMcq(m, 'English · Class 6 NCERT')).filter(Boolean),
  'Hindi6': mcqsOf(readChapters(['class6/hindi'])).map((m) => fromBoardMcq(m, 'Hindi · Class 6 NCERT')).filter(Boolean),
  'SST6': mcqsOf(readChapters(['class6/socialscience'])).map((m) => fromBoardMcq(m, 'GK / SST · Class 6 NCERT')).filter(Boolean),
  'Maths8': mcqsOf(readChapters(['class8/mathematics'])).map((m) => fromBoardMcq(m, 'Maths · Class 8 NCERT')).filter(Boolean),
  'Science8b': mcqsOf(readChapters(['class8/physics', 'class8/chemistry', 'class8/biology'])).map((m) => fromBoardMcq(m, 'Science · Class 8 NCERT')).filter(Boolean),
  'Maths10': mcqsOf(readChapters(['class10/mathematics'])).map((m) => fromBoardMcq(m, 'Maths · Class 10 NCERT')).filter(Boolean),
  'Physics10': mcqsOf(readChapters(['class10/physics'])).map((m) => fromBoardMcq(m, 'Physics · Class 10 NCERT')).filter(Boolean),
  'Chemistry10': mcqsOf(readChapters(['class10/chemistry'])).map((m) => fromBoardMcq(m, 'Chemistry · Class 10 NCERT')).filter(Boolean),
  'Biology10': mcqsOf(readChapters(['class10/biology'])).map((m) => fromBoardMcq(m, 'Biology · Class 10 NCERT')).filter(Boolean),
};
for (const [k, v] of Object.entries(pools)) console.log(`pool ${k}: ${v.length}`);

// ---------- per-track composition ----------
// counts marked (*) follow the official pattern; others are a representative
// full-length composition of the tracks documented subjects.
const TRACKS = [
  { id: 'sainik_school', titleEn: 'AISSEE Class 6 full practice set', titleHi: 'AISSEE कक्षा 6 पूरा अभ्यास सेट',
    noteEn: 'AISSEE (Class 6) covers Maths, Intelligence, Language and GK at Class-5 level. Section counts are pattern-based - check the latest NTA bulletin.',
    noteHi: 'AISSEE (कक्षा 6) में कक्षा-5 स्तर पर गणित, बुद्धि-परीक्षा, भाषा और सामान्य ज्ञान आते हैं। विभाग-संख्या पैटर्न-आधारित है — नवीनतम NTA बुलेटिन देखें।',
    sections: [['Maths6', 25, 'Maths'], ['MAT', 25, 'Intelligence'], ['English6', 25, 'Language'], ['SST6', 25, 'GK']] },
  { id: 'rms_cet', titleEn: 'RMS CET Class 6 full practice set', titleHi: 'RMS CET कक्षा 6 पूरा अभ्यास सेट',
    noteEn: 'RMS CET (Class 6) documents English, Intelligence, Maths and GK sections (written test at Class-5 level, then interview). Counts here are a 100-question composition - official CET has 50 per section.',
    noteHi: 'RMS CET (कक्षा 6) में English, Intelligence, Maths और GK खंड हैं (कक्षा-5 स्तर लिखित परीक्षा, फिर साक्षात्कार)। यहाँ 100-प्रश्नों की रचना है — आधिकारिक CET में हर खंड 50 का है।',
    sections: [['English6', 25, 'English'], ['MAT', 25, 'Intelligence'], ['Maths6', 25, 'Maths'], ['SST6', 25, 'GK']] },
  { id: 'nmms_scholarship', titleEn: 'NMMS full practice paper (MAT 90 + SAT 90)', titleHi: 'NMMS पूरा अभ्यास पत्र (MAT 90 + SAT 90)',
    noteEn: 'Official NMMS structure: MAT 90 questions + SAT 90 questions (Class 7-8 level). SAT here is composed from Class-8 Maths & Science NCERT banks.',
    noteHi: 'आधिकारिक NMMS ढाँचा: MAT 90 प्रश्न + SAT 90 प्रश्न (कक्षा 7-8 स्तर)। यहाँ SAT कक्षा-8 गणित व विज्ञान NCERT बैंक से बना है।',
    sections: [['MAT', 90, 'MAT'], ['Maths8', 45, 'SAT · Maths'], ['Science8b', 45, 'SAT · Science']] },
  { id: 'junior_olympiads', titleEn: 'NSEJS-style practice paper (PCMB)', titleHi: 'NSEJS-शैली अभ्यास पत्र (PCMB)',
    noteEn: 'NSEJS tests Physics, Chemistry, Biology at CBSE Class-10 level with Maths as a tool. This set composes Class-10 NCERT banks.',
    noteHi: 'NSEJS में CBSE कक्षा-10 स्तर के भौतिकी, रसायन, जीव विज्ञान और सहायक गणित आते हैं। यह सेट कक्षा-10 NCERT बैंक से बना है।',
    sections: [['Physics10', 15, 'Physics'], ['Chemistry10', 15, 'Chemistry'], ['Biology10', 15, 'Biology'], ['Maths10', 15, 'Maths']] },
  { id: 'ioqm_imo', titleEn: 'Olympiad reasoning set (IOQM-style)', titleHi: 'ओलंपियाड तर्क सेट (IOQM-शैली)',
    noteEn: 'IOQM tests reasoning and proof-style thinking in Mathematics. This reasoning set mixes olympiad-style mental ability with Class-10 maths.',
    noteHi: 'IOQM में गणितीय तर्क और प्रमाण-शैली का चिंतन आता है। यह सेट ओलंपियाड-शैली बुद्धि-परीक्षा और कक्षा-10 गणित मिलाता है।',
    sections: [['MAT', 20, 'Reasoning'], ['Maths10', 10, 'Maths']] },
  { id: 'simultala', titleEn: 'Simultala Class 6 full practice set', titleHi: 'सिमुलतला कक्षा 6 पूरा अभ्यास सेट',
    noteEn: 'Simultala entrance broadly tests Maths, Science, language and mental ability/GK at Class-5 level (BSEB notice governs the pattern).',
    noteHi: 'सिमुलतला प्रवेश-परीक्षा कक्षा-5 स्तर पर गणित, विज्ञान, भाषा और बुद्धि/GK जाँचती है (पैटर्न BSEB अधिसूचना से)।',
    sections: [['Maths6', 25, 'Maths'], ['Science6', 25, 'Science'], ['English6', 25, 'Language'], ['MAT', 25, 'Mental Ability']] },
  { id: 'amu_entrance', titleEn: 'AMU Class 6 entrance practice set', titleHi: 'AMU कक्षा 6 प्रवेश अभ्यास सेट',
    noteEn: 'AMU school entrance papers test language, Maths, Science and GK at the previous-class level. Counts are pattern-based.',
    noteHi: 'AMU स्कूल प्रवेश में पिछली कक्षा स्तर पर भाषा, गणित, विज्ञान और GK आते हैं। संख्या पैटर्न-आधारित है।',
    sections: [['English6', 25, 'Language'], ['Maths6', 25, 'Maths'], ['Science6', 25, 'Science'], ['SST6', 25, 'GK']] },
  { id: 'jmi_entrance', titleEn: 'JMI Class 6 entrance practice set', titleHi: 'JMI कक्षा 6 प्रवेश अभ्यास सेट',
    noteEn: 'JMI school entrance tests language, Maths, Science and GK/reasoning at the previous-class level. Counts are pattern-based.',
    noteHi: 'JMI स्कूल प्रवेश में पिछली कक्षा स्तर पर भाषा, गणित, विज्ञान, GK/तर्क आते हैं। संख्या पैटर्न-आधारित है।',
    sections: [['English6', 25, 'Language'], ['Maths6', 25, 'Maths'], ['Science6', 25, 'Science'], ['MAT', 25, 'Reasoning']] },
  { id: 'emrs_selection', titleEn: 'EMRS Class 6 selection practice set', titleHi: 'EMRS कक्षा 6 चयन अभ्यास सेट',
    noteEn: 'EMRS selection covers Maths, Science, language and GK/reasoning at the previous-class level (NESTS notification governs).',
    noteHi: 'EMRS चयन में पिछली कक्षा स्तर पर गणित, विज्ञान, भाषा, GK/तर्क आते हैं (NESTS अधिसूचना से)।',
    sections: [['Maths6', 25, 'Maths'], ['Science6', 25, 'Science'], ['English6', 25, 'Language'], ['SST6', 25, 'GK']] },
  { id: 'private_school_olympiads', titleEn: 'School olympiad practice set (35 MCQs)', titleHi: 'स्कूल ओलंपियाड अभ्यास सेट (35 MCQ)',
    noteEn: 'SOF/SilverZone/Unified Council style: 35 class-specific MCQs in about 60 minutes spanning Maths, Science, Language and GK.',
    noteHi: 'SOF/SilverZone/Unified Council शैली: लगभग 60 मिनट में 35 कक्षा-विशेष MCQ — गणित, विज्ञान, भाषा और GK।',
    sections: [['Maths6', 12, 'Maths'], ['Science6', 10, 'Science'], ['English6', 8, 'Language'], ['SST6', 5, 'GK']] },
];

const hash = (s) => { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; };

const serialize = (v) => JSON.stringify(v);


// ---------- Level-2 format practice transforms ----------
// Converts a slice of plain MCQs into Assertion-Reason and Match-the-Following
// items using only data already in the pool item (question + correct option +
// explanation), so no invented facts are introduced.
const AR_OPTIONS = [
  'Both A and R are true and R is the correct explanation of A · दोनों सही हैं और R, A की सही व्याख्या है',
  'Both A and R are true but R is NOT the correct explanation of A · दोनों सही हैं पर R, A की व्याख्या नहीं है',
  'A is true but R is false · A सही है, R गलत है',
  'A is false but R is true · A गलत है, R सही है',
];
function toAdvancedQuestions(questions) {
  const out = [];
  const roman = ['i', 'ii', 'iii', 'iv'];
  const code = (perm) => perm.map((src, idx) => `${'abcd'[idx]}-${roman[src]}`).join(', ');
  for (let i = 0; i < questions.length;) {
    const q = questions[i];
    if (i % 10 === 7 && i + 3 < questions.length && questions.slice(i, i + 4).every((x) => x.subject === q.subject)) {
      const grp = questions.slice(i, i + 4);
      out.push({
        qEn: 'Match Column A with Column B and choose the correct code.',
        qHi: 'स्तंभ A का स्तंभ B से मिलान कीजिए और सही कोड चुनिए।',
        options: [code([0, 1, 2, 3]), code([1, 2, 3, 0]), code([3, 0, 1, 2]), code([2, 3, 0, 1])],
        answer: 0,
        subject: q.subject,
        type: 'match_following',
        matchPairs: grp.map((g) => ({
          left: g.qHi || g.qEn,
          leftEn: g.qEn || g.qHi,
          right: (g.options || [])[g.answer] || '',
          rightEn: (g.options || [])[g.answer] || '',
        })),
        explainEn: 'Correct pairs: ' + grp.map((g, k) => `${'abcd'[k]}-${roman[k]}`).join(', ') + '.',
        explainHi: 'सही मिलान: ' + grp.map((g, k) => `${'abcd'[k]}-${roman[k]}`).join(', ') + '।',
      });
      i += 4;
      continue;
    }
    if (i % 5 === 4) {
      out.push({
        ...q,
        type: 'assertion_reason',
        assertionEn: q.qEn,
        assertionHi: q.qHi,
        reasonEn: q.explainEn,
        reasonHi: q.explainHi,
        qEn: 'Choose the correct Assertion-Reason option.',
        qHi: 'सही अभिकथन-कारण विकल्प चुनिए।',
        options: AR_OPTIONS.slice(),
        answer: 0,
      });
      i += 1;
      continue;
    }
    out.push(q);
    i += 1;
  }
  return out;
}

const outSets = {};
for (const track of TRACKS) {
  const questions = [];
  let offset = hash(track.id);
  for (const [poolName, count, label] of track.sections) {
    const pool = pools[poolName] || [];
    if (!pool.length) { console.warn(`[under10-sets] ${track.id}: empty pool ${poolName}`); continue; }
    for (let i = 0; i < count; i++) {
      const item = pool[(offset + i) % pool.length];
      questions.push({ ...item, subject: `${label} · ${item.subject.split(' · ').slice(-1)[0]}` });
    }
    offset += count + 7;
  }
  const advancedQuestions = toAdvancedQuestions(questions);
  outSets[track.id] = [{
    titleEn: track.titleEn,
    titleHi: track.titleHi,
    noteEn: track.noteEn + ' Includes Level-2 format practice: Assertion-Reason and Match-the-Following questions (built from the same verified pool items; total may be slightly below the headline pattern count after match groups merge).',
    noteHi: track.noteHi + ' इसमें Level-2 प्रारूप अभ्यास भी है: अभिकथन-कारण और मिलान प्रश्न (इन्हीं सत्यापित प्रश्नों से बने हैं; मिलान समूहों के बाद कुल संख्या मुख्य पैटर्न-संख्या से थोड़ी कम हो सकती है)।',
    questions: advancedQuestions,
  }];
  console.log(`[under10-sets] ${track.id}: ${questions.length} questions`);
}

const body = `// GENERATED by scripts/generate-under10-sets.mjs - do not edit by hand.
// Complete full-length practice sets for under-10 tracks, composed from the
// in-app Class 6/8/10 NCERT MCQ banks + the JNVST Mental Ability pool.
// Re-generate: node scripts/generate-under10-sets.mjs
import type { ExamPackPyqSet } from './examTrackPacks';

export const UNDER10_PYQ_SETS: Record<string, ExamPackPyqSet[]> = ${serialize(outSets)};
`;
fs.writeFileSync(OUT, body);
console.log(`[under10-sets] DONE ${Object.keys(outSets).length} tracks -> ${path.relative(ROOT, OUT)} (${(body.length / 1024).toFixed(0)} KB)`);
